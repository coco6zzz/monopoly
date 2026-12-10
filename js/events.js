/* =========================================================
   獨立事件執行模組 (js/events.js - EVENT_ENGINE)
   專責處理全部 41 張事件卡（含 4 張 🔴 1% 神話事件），內建防崩潰安全護欄
   ========================================================= */
window.EVENT_ENGINE = (function () {
  async function executeEvent(ctx, ev, p, done) {
    const {
      state, customTileImages, devBotEnabled,
      addItemToPlayer, addLog, addToVault, askUseDefense, checkBankruptcy,
      consumeGambleCharm, fmt, getNetWorth, getPlayerDeity, giveRandomItem,
      hasGambleCharm, hasPrimeBuff, isBadDeity, isGroupMonopoly,
      openTimedModal, pickOtherPlayer, pickSafeDeityTile, pushBroadcast,
      renderHUD, resolveLanding, sendToJail, sendToOffice, syncCloud,
      setLastPlayedActionId, destroyPrimeTile
    } = ctx;
    const origDone = done;
    let _doneCalled = false;
    const safeDone = () => {
      if (_doneCalled) return;
      _doneCalled = true;
      if (typeof origDone === 'function') origDone();
    };
    done = safeDone;
    try {
    const N = state.tiles.length;
    const vaultIdx = Math.max(0, state.tiles.findIndex(t => t.type === 'vault'));

    switch (ev.id) {
      case 1: // 直達聚富第
        p.pos = vaultIdx; Board3D.syncPlayers(state.players); resolveLanding(p); return;
      case 2: { // 大冰奶退 3 格並在該格留下 3D「臭烘烘的翔」
        const mainN = state.opts.boardSize || 32;
        const curMain = p.pos < mainN ? p.pos : 0;
        if (curMain < 3) p.reverseStartDebt = (p.reverseStartDebt || 0) + 1;
        p.pos = (curMain - 3 + mainN) % mainN;
        if (!state.droppedPoops) state.droppedPoops = {};
        state.droppedPoops[p.pos] = true;
        Board3D.setDroppedPoop(p.pos, true);
        Board3D.syncPlayers(state.players);
        SFX.alert();
        const tileName = state.tiles[p.pos] ? state.tiles[p.pos].name : `#${p.pos}`;
        pushBroadcast('💩', `${p.name} 大冰奶發威！退 3 格拉出一坨翔！`, `已在【${tileName}】留下 3D 臭烘烘的翔，下個路過者將強制拾取並佔格 35 步！`, 'event');
        addLog(`💩 ${p.name} 大冰奶發威退後 3 格至 ${tileName}，並留下了一坨【臭烘烘的翔】！`);
        syncCloud();
        done(); return;
      }
      case 3: // 迷因爆紅（與圖鑑 $600 一致）
        state.players.forEach(o => { if (o.id !== p.id && !o.bankrupt) { o.cash -= 600; p.cash += 600; } });
        done(); return;
      case 4: { // 南工街大團購
        const boss = state.players.find(x => !x.bankrupt && isGroupMonopoly(x.id, 'nangong'));
        let pool = 0;
        state.players.forEach(o => { if (!o.bankrupt) { o.cash -= 500; pool += 500; } }); giveRandomItem(p);
        if (boss) { boss.cash += pool; addLog(`🍢 南工街扛壩子 ${boss.name} 獨吞團購費 ${fmt(pool)}！`); }
        else addToVault(pool, false);
        done(); return;
      }
      case 5: p.cash += 1800; Board3D.spawnFloatingCash(p.id, 1800); p.skipTurns += 1; addLog(`🤖 AI 取代工作！${p.name} 領取資遣費 $1,800，下回合暫停行動 1 次。`); done(); return;
      case 6: { // 均富卡
        const alive = state.players.filter(x => !x.bankrupt).sort((a, b) => b.cash - a.cash);
        if (alive.length >= 2) {
          const take = Math.round(Math.max(0, alive[0].cash) * 0.2);
          alive[0].cash -= take;
          const poor = alive.slice(-2);
          poor.forEach(x => x.cash += Math.round(take / poor.length));
        }
        done(); return;
      }
      case 7: { // 房市泡沫（排除蛋黃區租用增益房 prime_buff！）
        let totalBubble = 0;
        Object.entries(state.boardState).forEach(([tid, bs]) => {
          const tObj = state.tiles[tid];
          if (bs && bs.level > 0 && bs.owner != null && tObj && tObj.type === 'prop') {
            const fee = bs.level * 350;
            state.players[bs.owner].cash -= fee;
            addToVault(fee, true);
            Board3D.spawnFloatingCash(bs.owner, -fee);
            totalBubble += fee;
          }
        });
        addLog(`🏚️ 房市泡沫預警！全場主圈建築共繳交 ${fmt(totalBubble)} 維修稅（70% 匯入聚富第）！`);
        done(); return;
      }
      case 8: p.cash += 2500; Board3D.spawnFloatingCash(p.id, 2500); SFX.fanfare(); addLog(`🫓 老闆大餅兌現！${p.name} 爽領獎金 $2,500！`); done(); return;
      case 9:
        askUseDefense(p, { title: '🛡️ 負面事件：手滑清空購物車', desc: '即將損失 <strong>$800</strong> 進聚富第，是否使用【🛡️ 免死金牌】抵擋？' },
          (u) => { SFX.fanfare(); pushBroadcast('🛡️', `${p.name} 亮出【${u}】！`, '成功抵擋購物車清空罰款！', 'gain'); addLog(`🛡️ ${p.name} 用【${u}】擋下 $800 購物車清空罰款！`); done(); },
          () => { p.cash -= 800; addToVault(800, true); Board3D.spawnFloatingCash(p.id, -800); addLog(`🛒 手滑清空購物車！${p.name} 損失 $800 進聚富第！`); checkBankruptcy(p, done); }
        );
        return;
      case 10: // 交換位置
        pickOtherPlayer(p, '🚚 轉生卡車：與誰交換位置？', (t) => {
          if (t) { const tmp = p.pos; p.pos = t.pos; t.pos = tmp; Board3D.syncPlayers(state.players); }
          p.cash += 1000; Board3D.spawnFloatingCash(p.id, 1000); SFX.coin();
          done();
        });
        return;
      case 11: state.truceTurns = 1; p.cash += 1500; Board3D.spawnFloatingCash(p.id, 1500); SFX.coin(); addLog(`❄️ 寒冬送暖！全場休戰免租 1 回合，${p.name} 領取 $1,500 暖冬津貼！`); done(); return;
      case 12: { // bingo答對了
        const resolveGuess = (wantOdd) => {
          const roll = Math.floor(Math.random() * 11) + 2;
          const ok = (roll % 2 === 1) === wantOdd;
          if (ok) { p.cash += 2000; Board3D.spawnFloatingCash(p.id, 2000); giveRandomItem(p); SFX.fanfare(); Board3D.showBanner(`🎯 擲出 ${roll} 猜中！爽領 $2,000＋道具！`); }
          else { p.cash -= 600; addToVault(600, true); Board3D.spawnFloatingCash(p.id, -600); Board3D.showBanner(`😅 擲出 ${roll} 猜錯！罰款 $600 進聚富第！`); }
          done();
        };
        if (p.isAI || devBotEnabled) { resolveGuess(Math.random() < 0.5); return; }
        openTimedModal('🎯 bingo答對了', '<p>猜下一擲點數總和是單數還是雙數？</p>', [
          { text: '猜單數', cls: 'btn-gold', onClick: () => resolveGuess(true) },
          { text: '猜雙數', cls: 'btn-primary', onClick: () => resolveGuess(false) }
        ], 25, () => resolveGuess(true));
        return;
      }
      case 13: { // 翊起來嗨（安全限制於主圈）
        const mainN13 = state.tiles.filter(t => !t.isBranch).length || 32;
        state.players.forEach(o => { if (!o.bankrupt) { o.pos = ((o.pos < mainN13 ? o.pos : 0) + Math.floor(Math.random() * 6) + 1) % mainN13; const b = o.id === p.id ? 1500 : 800; o.cash += b; Board3D.spawnFloatingCash(o.id, b); } });
        Board3D.syncPlayers(state.players); done(); return;
      }
      case 14: { // 翊逼翊逼鴨鴨（安全限制於主圈）
        const mainN14 = state.tiles.filter(t => !t.isBranch).length || 32;
        pickOtherPlayer(p, '🦆 選 1 人陪你倒退 3 格', (t) => {
          if (p.pos < 3) p.reverseStartDebt = (p.reverseStartDebt || 0) + 1;
          p.pos = ((p.pos < mainN14 ? p.pos : 0) - 3 + mainN14) % mainN14; p.halfRentTurns = Math.max(p.halfRentTurns, 2); p.cash += 600; Board3D.spawnFloatingCash(p.id, 600);
          if (t) { if (t.pos < 3) t.reverseStartDebt = (t.reverseStartDebt || 0) + 1; t.pos = ((t.pos < mainN14 ? t.pos : 0) - 3 + mainN14) % mainN14; t.halfRentTurns = Math.max(t.halfRentTurns, 2); t.cash += 600; Board3D.spawnFloatingCash(t.id, 600); }
          Board3D.syncPlayers(state.players); done();
        });
        return;
      }
      case 15: // 雅玲的威壓 -> 全場暴雨閃電！
        Board3D.setWeather('storm'); Board3D.shakeCamera(0.75, 0.35);
        state.players.forEach(o => {
          if (!o.bankrupt) { const f = Math.max(300, Math.round(Math.max(0, o.cash) * 0.10)); o.cash -= f; Board3D.spawnFloatingCash(o.id, -f); addToVault(f, false); }
        });
        p.banItemTurns = 1; done(); return;
      case 16: // 抱樹吧你
        p.hugTreeTurns = 1; p.cash += 1000; p.freePassShield = (p.freePassShield || 0) + 1; Board3D.spawnFloatingCash(p.id, 1000); Board3D.syncPlayers(state.players); addLog(`🌳 ${p.name} 去抱樹冷靜 1 回合，領取 $1,000 療癒金＋免租通行證 1 次！`); done(); return;
      case 17: // 廁所是你的歸宿
        await sendToJail(p); if (p.inJail > 0) p.inJail = 1; p.bonusRoll = 3; done(); return;
      case 18: // 父與子
        pickOtherPlayer(p, '👨‍👦 選 1 位玩家當你的兒子（3回合上貢30%）', (t) => {
          if (t) { t.fatherId = p.id; t.fatherTurns = 3; addLog(`👨‍👦 ${p.name} 與 ${t.name} 結為父子 3 回合！`); }
          done();
        });
        return;
      case 19: // 愚人節笑話（全場每人打賞 $500 ＋ 立即獲得 1 層免死金牌護盾！）
        state.players.forEach(o => { if (o.id !== p.id && !o.bankrupt) { o.cash -= 500; p.cash += 500; Board3D.spawnFloatingCash(o.id, -500); } });
        p.deathShield = (p.deathShield || 0) + 1;
        addLog(`🤡 ${p.name} 獲得全場打賞同情費與 1 層【免死金牌】護盾！`);
        done(); return;
      case 20: // 你啦你啦我生氣
        pickOtherPlayer(p, '💢 選 1 人當出氣筒', (t) => {
          if (t && t.trashShieldTurns <= 0) {
            if (t.items.length > 0) { addItemToPlayer(p, t.items.pop()); }
            else { t.cash -= 1200; p.cash += 1200; }
            t.oneDieTurns = 1;
          }
          done();
        });
        return;
      case 21: { // 嚕一發？
        const r = Math.random();
        if (r < 0.40) { p.cash += 2800; Board3D.spawnFloatingCash(p.id, 2800); SFX.fanfare(); Board3D.showBanner('🎰 大吉！爽領 $2,800！'); }
        else if (r < 0.75) { giveRandomItem(p); giveRandomItem(p); p.cash += 600; Board3D.spawnFloatingCash(p.id, 600); SFX.coin(); Board3D.showBanner('🎰 中吉！獲得 2 個道具＋$600！'); }
        else { p.cash -= 500; addToVault(500, true); Board3D.spawnFloatingCash(p.id, -500); Board3D.showBanner('🎰 小凶！罰款 $500 進聚富第！'); }
        done(); return;
      }
      case 22: // 宗聖回手掏
        if (p.lastPaid > 0) { p.cash += p.lastPaid; addLog(`🥊 ${p.name} 討回上次付出的 ${fmt(p.lastPaid)}！`); p.lastPaid = 0; }
        else { p.counterShield = true; addLog(`🥊 ${p.name} 獲得反殺地主護盾！`); }
        done(); return;
      case 23: // 你手放在下面幹什麼
        askUseDefense(p, { title: '🛡️ 負面事件：當場社死', desc: '即將繳交 <strong>$600</strong> 封口費進聚富第，是否使用【🛡️ 免死金牌】抵擋？' },
          (u) => { SFX.fanfare(); pushBroadcast('🛡️', `${p.name} 亮出【${u}】！`, '成功抵擋 $600 封口費！', 'gain'); addLog(`🛡️ ${p.name} 用【${u}】擋下 $600 封口費！`); done(); },
          () => { p.exposedTurns = 2; p.cash -= 600; addToVault(600, true); Board3D.spawnFloatingCash(p.id, -600); addLog(`👀 當場社死！${p.name} 繳交 $600 封口費進聚富第！`); checkBankruptcy(p, done); }
        );
        return;
      case 24: { // 捶爆你的麵包
        state.droppedBreads[p.pos] = true;
        Board3D.setDroppedBread(p.pos, true);
        const bTileName = state.tiles[p.pos] ? state.tiles[p.pos].name : `#${p.pos}`;
        pushBroadcast('🍞', `${p.name} 捶爆了麵包！`, `已在【${bTileName}】生成 3D 扁麵包，下個路過者將拾取！`, 'event');
        Board3D.showBanner(`🍞 麵包被捶扁掉在【${bTileName}】了！`);
        syncCloud();
        done(); return;
      }
      case 25: // 你不該有褲子
        if (p.isAI) {
          if (p.cash >= 2200) { p.cash -= 700; addToVault(700, true); } else { p.noPantsTurns = 2; }
          done(); return;
        }
        openTimedModal('👖 你不該有褲子', '<p>你要急花 $700 買新褲，還是光腿省錢（2 回合無法收租）？</p>', [
          { text: '👖 花 $700 買新褲', cls: 'btn-gold', onClick: () => { p.cash -= 700; addToVault(700, true); checkBankruptcy(p, done); } },
          { text: '🩲 我不在乎（光腿省錢）', cls: 'btn-outline', onClick: () => { p.noPantsTurns = 2; Board3D.syncPlayers(state.players); done(); } }
        ], 25, () => { p.noPantsTurns = 2; Board3D.syncPlayers(state.players); done(); });
        return;
      case 26: // 去操場舉柑橘
        pickOtherPlayer(p, '🍊 選 1 位玩家陪你去中央舉大柑橘！', (t) => {
          p.orangeTurns = 1;
          if (t) {
            t.orangeTurns = 1;
            const richest = [...state.players].filter(x => !x.bankrupt).sort((a, b) => getNetWorth(b) - getNetWorth(a))[0];
            if (richest && richest.id === t.id) {
              t.cash -= 400; addToVault(400, true);
              addLog(`🍊 首富 ${t.name} 被點名舉柑橘，額外繳 $400 柑橘採購費！`);
            }
          }
          Board3D.syncPlayers(state.players); done();
        });
        return;
      case 27: { // 抱真實 3D 垃圾桶繞主圈跑一圈（同步多人觀看）
        const mainN = state.opts.boardSize || 32;
        p.runningTrashCan = true;
        const trashActId = Date.now() + Math.floor(Math.random() * 1000);
        setLastPlayedActionId(trashActId);
        state.lastAction = {
          id: trashActId,
          type: 'trash_run',
          playerId: p.id,
          playerName: p.name,
          startPos: p.pos,
          mainCount: mainN
        };
        syncCloud();
        pushBroadcast('🗑️', `${p.name} 抱起 3D 垃圾桶繞場狂奔！`, '全程直播跑完一整圈，沿途灑錢並獲得護體！', 'event');
        Board3D.showBanner(`🗑️ ${p.name} 抱起 3D 垃圾桶繞場狂奔一圈！`);
        if (!ctx.isSandbox) await Board3D.animateTrashRun(p.id, p.pos, mainN);
        p.runningTrashCan = false;
        const share = Math.round(Math.max(0, p.cash) * 0.1);
        const others = state.players.filter(o => o.id !== p.id && !o.bankrupt);
        if (share > 0 && others.length > 0) {
          p.cash -= share;
          const each = Math.round(share / others.length);
          others.forEach(o => o.cash += each);
          addLog(`🗑️ ${p.name} 狂奔灑出 ${fmt(share)}（每人分得 ${fmt(each)}），獲得 1 回合垃圾桶護體！`);
        }
        p.trashShieldTurns = 1;
        Board3D.syncPlayers(state.players);
        done(); return;
      }
      case 28: // 上課打手槍被抓到 -> 教務處 2 回合 + 出獄第一回合限 1 骰
        SFX.alert();
        pushBroadcast('🏫', `${p.name} 上課打手槍被抓到！`, '送教務處關禁閉 2 回合，結束後首回合限投 1 骰！', 'loss');
        addLog(`🏫 ${p.name} 被教官抓包，送教務處關禁閉 2 回合（出獄首回合限單骰）！`);
        await sendToOffice(p, 2, true);
        done(); return;
      case 29: // 不要打我大哥
        p.cash += 400;
        p.begMercyShield = true;
        Board3D.spawnFloatingCash(p.id, 400);
        SFX.coin();
        pushBroadcast('🙇', `${p.name}：不要打我大哥！`, '滑跪成功！免費獲得 3 折過路費護盾＋大哥賞 $400 紅包！', 'gain', 400);
        addLog(`🙇 ${p.name} 滑跪求饒成功，免費獲得 3 折過路費護盾＋$400 紅包！`);
        done(); return;
      case 30: // 上課打遊戲被抓到 -> 教務處 1 回合
        SFX.alert();
        pushBroadcast('🎮', `${p.name} 上課打遊戲被抓到！`, '手機沒收！送教務處關禁閉 1 回合！', 'loss');
        addLog(`🎮 ${p.name} 上課打遊戲被沒收手機，送教務處關禁閉 1 回合！`);
        await sendToOffice(p, 1, false);
        done(); return;
      case 31: { // 👑 v9.9.0 蛋黃區 VIP 直通抽獎：特價 $1,000 隨機抽出 1 棟未持有且未破壞的蛋黃增益房【永久持有】！
        const availPrimes = state.tiles.filter(t => t.type === 'prime_buff' && (!state.boardState[t.id] || (state.boardState[t.id].owner == null && !state.boardState[t.id].destroyed)));
        if (availPrimes.length === 0) {
          p.cash += 1000;
          Board3D.spawnFloatingCash(p.id, 1000);
          SFX.coin();
          pushBroadcast('👑', '蛋黃區 10 棟增益房已全數歸屬或毀損！', `${p.name} 獲得 $1,000 VIP 補償金！`, 'gain', 1000);
          done(); return;
        }
        const vipPrice = 1000;
        const doClaimPermanent = () => {
          if (p.cash < vipPrice) { Board3D.showBanner('⚠️ 現金不足 $1,000！'); done(); return; }
          const drawn = availPrimes[Math.floor(Math.random() * availPrimes.length)];
          p.cash -= vipPrice;
          addToVault(vipPrice, true);
          state.boardState[drawn.id] = { owner: p.id, level: 1, leaseStep: 0, justLeased: true, mortgaged: false, destroyed: false };
          Board3D.updateHouse(drawn.id, 1, p.color);
          Board3D.refreshTile(drawn.id, p.color, null, `${p.name}(永久)`, 1);
          Board3D.spawnFloatingCash(p.id, -vipPrice);
          SFX.fanfare();
          pushBroadcast('👑', `${p.name} VIP 直通永久獲得【${drawn.name}】！`, `半價 $1,000 入手！${drawn.desc}`, 'gain', -vipPrice);
          addLog(`👑 ${p.name} 透過 VIP 直通抽獎花費 $1,000 永久獲得蛋黃房【${drawn.name}】！`);
          renderHUD(); syncCloud();
          done();
        };
        if (p.isAI || devBotEnabled) {
          if (p.cash >= vipPrice + 1000) doClaimPermanent(); else done();
          return;
        }
        const btns = [];
        if (p.cash >= vipPrice) btns.push({ text: `👑 半價 ${fmt(vipPrice)} 隨機抽取蛋黃房（永久持有）`, cls: 'btn-gold', onClick: doClaimPermanent });
        btns.push({ text: '放棄抽獎', cls: 'btn-outline', onClick: done });
        openTimedModal(
          '👑 蛋黃區 VIP 直通抽獎（半價特惠！）',
          `<p style="font-size:14px;">享有 VIP 半價特權！只需 <strong>$1,000</strong>（原價 $2,000）即可從剩餘 <strong>${availPrimes.length} 棟</strong>蛋黃增益房中隨機抽出 1 棟<strong>永久歸屬</strong>（可抵押 +$1,000，若遭破壞將本局永久失效）！<br><span style="font-size:12px;color:var(--text-sub);">目前現金：${fmt(p.cash)}</span></p>`,
          btns,
          25,
          done
        );
        return;
      }
      case 32: { // 🏗️ 全城都更狂潮（重製版）：抽卡者免費升級名下 1 棟未滿級主圈地產＋每塊自有地產領 $400 補助！
        const myProps = Object.entries(state.boardState).filter(([tid, bs]) =>
          bs && bs.owner === p.id && state.tiles[tid] && state.tiles[tid].type === 'prop'
        );
        const upgList = myProps.filter(([_, bs]) => (bs.level || 0) < 3 && !bs.mortgaged);
        if (upgList.length > 0) {
          // 優先免費升級最高價的未滿級主圈地產
          upgList.sort((a, b) => (state.tiles[b[0]].price || 0) - (state.tiles[a[0]].price || 0));
          const [uTidStr, uBs] = upgList[0];
          const uTid = parseInt(uTidStr, 10);
          uBs.level = (uBs.level || 0) + 1;
          Board3D.updateHouse(uTid, uBs.level, p.color);
          Board3D.refreshTile(uTid, p.color, customTileImages[uTid] || null, p.name, uBs.level);
          const grant = myProps.length * 400;
          p.cash += grant;
          Board3D.spawnFloatingCash(p.id, grant);
          SFX.fanfare();
          pushBroadcast('🏗️', `${p.name} 觸發【全城都更狂潮】！`, `【${state.tiles[uTid].name}】免費進化至 Lv.${uBs.level}，再領 ${fmt(grant)} 都更補助！`, 'gain', grant);
          addLog(`🏗️ 全城都更狂潮！${p.name} 的【${state.tiles[uTid].name}】免費升至 Lv.${uBs.level}，並領取 ${fmt(grant)} 補助！`);
        } else {
          const grant = 2500;
          p.cash += grant;
          const bonusIt = giveRandomItem(p);
          Board3D.spawnFloatingCash(p.id, grant);
          SFX.fanfare();
          pushBroadcast('🏗️', `${p.name} 觸發【全城都更狂潮】！`, `無可升級地產，改領 $2,500 建商啟動金＋道具【${bonusIt.name}】！`, 'gain', grant);
          addLog(`🏗️ 全城都更狂潮！${p.name} 領取 $2,500 啟動金與道具【${bonusIt.name}】！`);
        }
        syncCloud();
        done(); return;
      }
      case 33: { // 💎 豪宅稅與居住正義：主圈每棟 Lv.2 以上建築繳 $500（上限 $1,500），無者反領 $1,000 補助！
        state.players.forEach(pl => {
          if (pl.bankrupt) return;
          const highCnt = Object.entries(state.boardState).filter(([tid, bs]) =>
            bs && bs.owner === pl.id && (bs.level || 0) >= 2 && state.tiles[tid] && state.tiles[tid].type === 'prop'
          ).length;
          if (highCnt > 0) {
            const tax = highCnt * 500;
            pl.cash -= tax;
            addToVault(tax, true);
            Board3D.spawnFloatingCash(pl.id, -tax);
            addLog(`💎 ${pl.name} 擁有 ${highCnt} 棟 Lv.2+ 豪宅，繳納豪宅稅 ${fmt(tax)} 進聚富第！`);
          } else {
            pl.cash += 1000;
            Board3D.spawnFloatingCash(pl.id, 1000);
            addLog(`🏠 ${pl.name} 無 Lv.2+ 豪宅，獲得 $1,000 居住正義補助！`);
          }
        });
        SFX.coin();
        pushBroadcast('💎', '豪宅稅與居住正義開徵！', '主圈 Lv.2+ 豪宅每棟繳 $500（無上限），無豪宅者領 $1,000 補助！', 'event');
        syncCloud();
        checkBankruptcy(p, done); return;
      }
      case 34: { // 🎰 地下德州撲克（$1,000 / $2,500 / $4,000，55% ×2 倍，45% 沒收）
        const runPoker = (bet, useCharm = false) => {
          if (bet <= 0 || p.cash < bet) { addLog(`🎰 ${p.name} 選擇放棄德州撲克。`); done(); return; }
          if (useCharm) consumeGambleCharm(p);
          const isGamblerEv = Boolean(getPlayerDeity(p.id) && getPlayerDeity(p.id).type === 'gambler');
          const win = useCharm || (Math.random() < (isGamblerEv ? 0.70 : 0.55));
          if (win) {
            const gBonus = (hasPrimeBuff(p.id, 'gamble_luck') ? 500 : 0) + ((getPlayerDeity(p.id) && getPlayerDeity(p.id).type === 'gambler') ? 1000 : 0);
            p.cash += bet + gBonus;
            SFX.fanfare();
            Board3D.spawnFloatingCash(p.id, bet + gBonus);
            pushBroadcast('🎰', `${p.name} 德州撲克大勝！`, `押注 ${fmt(bet)} 翻倍狂賺${gBonus ? '（含賭博加成 +' + fmt(gBonus) + '）' : ''}！`, 'gain', bet + gBonus);
            addLog(`🎰 ${p.name} 德州撲克獲勝，淨賺 ${fmt(bet)}！`);
          } else {
            p.cash -= bet;
            addToVault(bet, true);
            SFX.alert();
            Board3D.spawnFloatingCash(p.id, -bet);
            pushBroadcast('💸', `${p.name} 德州撲克翻車！`, `籌碼全數匯入聚富第！`, 'loss', -bet);
            addLog(`🎰 ${p.name} 德州撲克落敗，痛失 ${fmt(bet)}！`);
          }
          syncCloud();
          checkBankruptcy(p, done);
        };
        if (p.isAI || devBotEnabled) {
          runPoker(p.cash >= 2500 ? 1000 : 0, hasGambleCharm(p));
          return;
        }
        const hasC = hasGambleCharm(p);
        const bets = [1000, 2500, 4000].filter(b => p.cash >= b);
        const btns = bets.map(b => ({ text: `💰 下注 ${fmt(b)}`, cls: 'btn-gold', onClick: () => runPoker(b, false) }));
        if (hasC && bets.length > 0) btns.unshift({ text: `🍀 賭神護符必勝 (${fmt(bets[bets.length - 1])})`, cls: 'btn-primary', onClick: () => runPoker(bets[bets.length - 1], true) });
        btns.push({ text: '見好就收（放棄）', cls: 'btn-outline', onClick: () => runPoker(0) });
        openTimedModal('🎰 地下德州撲克（55% 翻倍）', '<p style="font-size:14px;">選擇你的下注籌碼：贏了直接 <strong>×2 倍</strong>，輸了籌碼全進聚富第！</p>', btns, 25, () => runPoker(0));
        return;
      }
      case 35: { // 🎲 莊家比大小（$1,500 / $3,000，4-5點 ×2、6點 ×3+道具、1-3點沒收）
        const runHiLo = (bet, useCharm = false) => {
          if (bet <= 0 || p.cash < bet) { addLog(`🎲 ${p.name} 放棄莊家比大小。`); done(); return; }
          if (useCharm) consumeGambleCharm(p);
          const isGamblerEv = Boolean(getPlayerDeity(p.id) && getPlayerDeity(p.id).type === 'gambler');
          const roll = useCharm ? 6 : Math.min(6, Math.floor(Math.random() * 6) + 1 + (isGamblerEv ? 1 : 0));
          if (roll === 6) {
            const gBonus = (hasPrimeBuff(p.id, 'gamble_luck') ? 500 : 0) + ((getPlayerDeity(p.id) && getPlayerDeity(p.id).type === 'gambler') ? 1000 : 0);
            const winAmt = bet * 2 + gBonus;
            p.cash += winAmt;
            const it = giveRandomItem(p);
            SFX.fanfare();
            Board3D.spawnFloatingCash(p.id, winAmt);
            pushBroadcast('🎲', `${p.name} 擲出 6 點大暴擊！`, `×3 倍抱走並獲贈【${it.name}】！`, 'gain', winAmt);
            addLog(`🎲 ${p.name} 比大小擲出 6 點，淨賺 ${fmt(winAmt)}＋道具【${it.name}】！`);
          } else if (roll >= 4) {
            const gBonus = (hasPrimeBuff(p.id, 'gamble_luck') ? 500 : 0) + ((getPlayerDeity(p.id) && getPlayerDeity(p.id).type === 'gambler') ? 1000 : 0);
            p.cash += bet + gBonus;
            SFX.coin();
            Board3D.spawnFloatingCash(p.id, bet + gBonus);
            pushBroadcast('🎲', `${p.name} 擲出 ${roll} 點大獲全勝！`, `籌碼 ×2 倍帶走${gBonus ? '（含賭博加成 +' + fmt(gBonus) + '）' : ''}！`, 'gain', bet + gBonus);
            addLog(`🎲 ${p.name} 比大小擲出 ${roll} 點，淨賺 ${fmt(bet)}！`);
          } else {
            p.cash -= bet;
            addToVault(bet, true);
            SFX.alert();
            Board3D.spawnFloatingCash(p.id, -bet);
            pushBroadcast('🎲', `${p.name} 只擲出 ${roll} 點！`, `籌碼被莊家沒收進聚富第！`, 'loss', -bet);
            addLog(`🎲 ${p.name} 比大小擲出 ${roll} 點，痛失 ${fmt(bet)}！`);
          }
          syncCloud();
          checkBankruptcy(p, done);
        };
        if (p.isAI || devBotEnabled) { runHiLo(p.cash >= 2500 ? 1500 : 0, hasGambleCharm(p)); return; }
        const hasC = hasGambleCharm(p);
        const bets = [1500, 3000].filter(b => p.cash >= b);
        const btns = bets.map(b => ({ text: `🎲 下注 ${fmt(b)}`, cls: 'btn-gold', onClick: () => runHiLo(b, false) }));
        if (hasC && bets.length > 0) btns.unshift({ text: `🍀 賭神護符必出 6 點 (${fmt(bets[bets.length - 1])})`, cls: 'btn-primary', onClick: () => runHiLo(bets[bets.length - 1], true) });
        btns.push({ text: '不賭（放棄）', cls: 'btn-outline', onClick: () => runHiLo(0) });
        openTimedModal('🎲 莊家比大小', '<p style="font-size:14px;">擲出 <strong>4–5 點</strong> 贏 ×2 倍、<strong>6 點</strong> 暴擊 ×3 倍＋送道具、<strong>1–3 點</strong> 籌碼沒收！</p>', btns, 25, () => runHiLo(0));
        return;
      }
      case 36: { // 📈 幣圈高倍合約（$2,000 / $4,000，35% ×3、25% ×1.5、40% 爆倉）
        const runCrypto = (bet, useCharm = false) => {
          if (bet <= 0 || p.cash < bet) { addLog(`📈 ${p.name} 放棄幣圈合約。`); done(); return; }
          if (useCharm) consumeGambleCharm(p);
          const isGamblerEv = Boolean(getPlayerDeity(p.id) && getPlayerDeity(p.id).type === 'gambler');
          const r = useCharm ? 0.1 : Math.random();
          if (r < (isGamblerEv ? 0.50 : 0.35)) {
            const gBonus = (hasPrimeBuff(p.id, 'gamble_luck') ? 500 : 0) + ((getPlayerDeity(p.id) && getPlayerDeity(p.id).type === 'gambler') ? 1000 : 0);
            const winAmt = bet * 2 + gBonus;
            p.cash += winAmt;
            SFX.fanfare();
            Board3D.spawnFloatingCash(p.id, winAmt);
            pushBroadcast('🚀', `${p.name} 幣圈合約暴漲 ×3 倍！`, `直接財富自由${gBonus ? '（含賭博加成 +' + fmt(gBonus) + '）' : ''}！`, 'gain', winAmt);
            addLog(`📈 ${p.name} 幣圈合約暴漲 ×3，淨賺 ${fmt(winAmt)}！`);
          } else if (r < (isGamblerEv ? 0.75 : 0.60)) {
            const winAmt = Math.round(bet * 0.5);
            p.cash += winAmt;
            SFX.coin();
            Board3D.spawnFloatingCash(p.id, winAmt);
            pushBroadcast('📈', `${p.name} 幣圈合約小賺 ×1.5 倍！`, '穩健落袋為安！', 'gain', winAmt);
            addLog(`📈 ${p.name} 幣圈合約小賺 ${fmt(winAmt)}！`);
          } else {
            p.cash -= bet;
            addToVault(bet, true);
            SFX.alert();
            Board3D.spawnFloatingCash(p.id, -bet);
            pushBroadcast('📉', `${p.name} 幣圈高倍合約爆倉歸零！`, '保證金全數匯入聚富第！', 'loss', -bet);
            addLog(`📉 ${p.name} 幣圈合約爆倉，痛失 ${fmt(bet)}！`);
          }
          syncCloud();
          checkBankruptcy(p, done);
        };
        if (p.isAI || devBotEnabled) { runCrypto(p.cash >= 3500 ? 2000 : 0, hasGambleCharm(p)); return; }
        const hasC = hasGambleCharm(p);
        const bets = [2000, 4000].filter(b => p.cash >= b);
        const btns = bets.map(b => ({ text: `📈 開倉 ${fmt(b)}`, cls: 'btn-gold', onClick: () => runCrypto(b, false) }));
        if (hasC && bets.length > 0) btns.unshift({ text: `🍀 賭神護符必暴漲 ×3 (${fmt(bets[bets.length - 1])})`, cls: 'btn-primary', onClick: () => runCrypto(bets[bets.length - 1], true) });
        btns.push({ text: '觀望（放棄）', cls: 'btn-outline', onClick: () => runCrypto(0) });
        openTimedModal('📈 幣圈高倍合約', '<p style="font-size:14px;"><strong>35%</strong> 暴漲 ×3 倍、<strong>25%</strong> 小賺 ×1.5 倍、<strong>40%</strong> 爆倉歸零！</p>', btns, 25, () => runCrypto(0));
        return;
      }
      case 37: { // 🎡 皇家幸運輪盤（$2,000，40% 拿 $5,000、30% 拿 $2,500、30% 歸零）
        const runRoulette = (play, useCharm = false) => {
          const cost = 2000;
          if (!play || p.cash < cost) { addLog(`🎡 ${p.name} 放棄皇家幸運輪盤。`); done(); return; }
          if (useCharm) consumeGambleCharm(p);
          const isGamblerEv = Boolean(getPlayerDeity(p.id) && getPlayerDeity(p.id).type === 'gambler');
          const r = useCharm ? 0.1 : Math.random();
          if (r < (isGamblerEv ? 0.55 : 0.40)) {
            const gBonus = (hasPrimeBuff(p.id, 'gamble_luck') ? 500 : 0) + ((getPlayerDeity(p.id) && getPlayerDeity(p.id).type === 'gambler') ? 1000 : 0);
            p.cash += 3000 + gBonus;
            SFX.fanfare();
            Board3D.spawnFloatingCash(p.id, 3000 + gBonus);
            pushBroadcast('🎡', `${p.name} 幸運輪盤中大獎 $5,000！`, `扣除門票淨賺 ${fmt(3000 + gBonus)}${gBonus ? '（含賭博加成 +' + fmt(gBonus) + '）' : ''}！`, 'gain', 3000 + gBonus);
            addLog(`🎡 ${p.name} 轉中皇家幸運輪盤大獎，淨賺 $3,000！`);
          } else if (r < (isGamblerEv ? 0.85 : 0.70)) {
            p.cash += 500;
            SFX.coin();
            Board3D.spawnFloatingCash(p.id, 500);
            pushBroadcast('🎡', `${p.name} 幸運輪盤保底領 $2,500！`, '小賺 $500！', 'gain', 500);
            addLog(`🎡 ${p.name} 轉中幸運輪盤保底獎，淨賺 $500！`);
          } else {
            p.cash -= cost;
            addToVault(cost, true);
            SFX.alert();
            Board3D.spawnFloatingCash(p.id, -cost);
            pushBroadcast('🎡', `${p.name} 幸運輪盤銘謝惠顧！`, '$2,000 門票匯入聚富第！', 'loss', -cost);
            addLog(`🎡 ${p.name} 幸運輪盤槓龜，損失 $2,000！`);
          }
          syncCloud();
          checkBankruptcy(p, done);
        };
        if (p.isAI || devBotEnabled) { runRoulette(p.cash >= 3000, hasGambleCharm(p)); return; }
        const hasC = hasGambleCharm(p);
        const btns = [];
        if (p.cash >= 2000) {
          if (hasC) btns.push({ text: '🍀 賭神護符必中 $5,000！', cls: 'btn-primary', onClick: () => runRoulette(true, true) });
          btns.push({ text: '🎡 花 $2,000 轉一次！', cls: 'btn-gold', onClick: () => runRoulette(true, false) });
        }
        btns.push({ text: '離開（放棄）', cls: 'btn-outline', onClick: () => runRoulette(false) });
        openTimedModal('🎡 皇家幸運輪盤', '<p style="font-size:14px;">門票 <strong>$2,000</strong>：<strong>40%</strong> 抱走 $5,000、<strong>30%</strong> 保底領 $2,500、<strong>30%</strong> 槓龜！</p>', btns, 25, () => runRoulette(false));
        return;
      }
      case 38: { // ☢️ 【🔴神話】小男孩：指定一條有建築的同色街道（最多 3 塊最高等級主圈地產），建築全數夷為 Lv.0！
        const groupMap = {};
        Object.entries(state.boardState).forEach(([tidStr, bs]) => {
          const tid = parseInt(tidStr, 10);
          const tObj = state.tiles[tid];
          if (bs && bs.owner != null && !bs.destroyed && tObj) {
            if (tObj.type === 'prime_buff') {
              if (!groupMap['prime']) groupMap['prime'] = [];
              groupMap['prime'].push({ tid, bs, tObj });
            } else if ((bs.level || 0) > 0 && tObj.type === 'prop') {
              const gKey = tObj.group || 'other';
              if (!groupMap[gKey]) groupMap[gKey] = [];
              groupMap[gKey].push({ tid, bs, tObj });
            }
          }
        });
        const activeGroups = Object.entries(groupMap);
        if (activeGroups.length === 0) {
          p.cash += 3000;
          Board3D.spawnFloatingCash(p.id, 3000);
          SFX.fanfare();
          pushBroadcast('☢️', '神話【小男孩】無建築可炸！', `${p.name} 改領 $3,000 軍備補償金！`, 'gain', 3000);
          done(); return;
        }
        const nukeGroup = (gKey) => {
          const targets = (groupMap[gKey] || []).sort((a, b) => (b.bs.level || 0) - (a.bs.level || 0)).slice(0, 3);
          const names = [];
          const maxHits = gKey === 'prime' ? 2 : 3;
          targets.slice(0, maxHits).forEach(({ tid, bs, tObj }) => {
            if ((bs.holyShieldTurns || 0) > 0) {
              addLog(`🌟 【${tObj.name}】受聖光保護罩庇護，免疫了小男孩核爆！`);
              return;
            }
            if (tObj.type === 'prime_buff') {
              if (destroyPrimeTile) destroyPrimeTile(tid, p.name, '☢️', '神話【小男孩】核爆');
              names.push(`${tObj.name}(永久破壞)`);
              return;
            }
            const o = state.players[bs.owner];
            bs.level = 0;
            Board3D.updateHouse(tid, 0, o ? o.color : null, true);
            Board3D.refreshTile(tid, o ? o.color : null, customTileImages[tid] || null, o ? o.name : '', 0);
            names.push(tObj.name);
          });
          SFX.alert();
          Board3D.shakeCamera(0.95, 0.5);
          pushBroadcast('☢️', `${p.name} 投下神話【小男孩】！`, `【${names.join('、')}】建築全數夷為平地！`, 'loss');
          addLog(`☢️ ${p.name} 引爆小男孩，將 ${names.join('、')} 全部夷為 Lv.0 空地！`);
          syncCloud();
          done();
        };
        if (p.isAI || devBotEnabled) { nukeGroup(activeGroups[0][0]); return; }
        const btns = activeGroups.map(([gKey, arr]) => ({
          text: `☢️ 夷平【${gKey}】街道（${arr.slice(0, 3).map(x => x.tObj.name).join('、')}）`,
          cls: 'btn-danger',
          onClick: () => nukeGroup(gKey)
        }));
        openTimedModal('☢️ 【🔴神話】小男孩：選擇轟炸街道', '<p style="font-size:13.5px;">指定任一條已有建築的同色系街道（最多鎖定等級最高的 3 塊），建築瞬間全數夷為 Lv.0！</p>', btns, 25, () => nukeGroup(activeGroups[0][0]));
        return;
      }
      case 39: { // ⏱️ 【🔴神話】時間暫停懷錶：立刻獲得 1 個完整的額外回合！
        p.extraFullTurn = true;
        SFX.fanfare();
        pushBroadcast('⏱️', `${p.name} 觸發神話【時間暫停懷錶】！`, '本回合結束後將立刻再進行 1 個完整額外回合！', 'gain');
        addLog(`⏱️ ${p.name} 獲得時間暫停懷錶，本回合結束後再進行 1 個完整回合！`);
        syncCloud();
        done(); return;
      }
      case 40: { // 🧊 【🔴神話】資產凍結令：指定 1 名對手凍結 2 回合（茶哩盾縮短為 1 回合）！
        const freezeTarget = (t) => {
          if (!t) { done(); return; }
          const dur = (t.chaliShieldTurns || 0) > 0 ? 1 : 2;
          t.frozenTurns = Math.max(t.frozenTurns || 0, dur);
          SFX.alert();
          pushBroadcast('🧊', `${p.name} 簽發神話【資產凍結令】！`, `${t.name} 遭凍結 ${dur} 回合：禁收租、禁買地、禁蓋房！`, 'loss');
          addLog(`🧊 ${p.name} 對 ${t.name} 簽發資產凍結令（${dur} 回合）！`);
          syncCloud();
          done();
        };
        pickOtherPlayer(p, '🧊 【🔴神話】資產凍結令：指定要凍結 2 回合的對手', freezeTarget);
        return;
      }
      case 41: { // 🧧 【🔴神話】請神符・天界降臨：自選正面神明附身 OR 隨機降雙惡神給 2 位對手！
        const summonGood = (dId) => {
          const def = GAME_DATA.DEITIES.find(x => x.id === dId);
          if (!def) { done(); return; }
          const curD = getPlayerDeity(p.id);
          if (curD) { curD.ownerId = null; curD.turns = 0; curD.tileId = pickSafeDeityTile(state.tiles, state.deities, state.players); }
          state.deities.push({ type: def.id, tileId: null, ownerId: p.id, turns: def.turns || 3, ttl: 4, spreadCount: 0, isSummoned: true });
          Board3D.syncDeities(state.deities, state.players);
          SFX.fanfare();
          pushBroadcast(def.icon, `${p.name} 施展神話【請神符】！`, `恭請【${def.name}】降臨附身 ${def.turns || 3} 回合！`, 'gain');
          addLog(`🧧 ${p.name} 使用請神符，恭請【${def.name}】附身 ${def.turns || 3} 回合！`);
          syncCloud();
          done();
        };
        const summonDoubleBad = () => {
          const others = state.players.filter(o => o.id !== p.id && !o.bankrupt).sort(() => Math.random() - 0.5).slice(0, 2);
          const badPool = GAME_DATA.DEITIES.filter(x => x.isBad);
          const hits = [];
          others.forEach(o => {
            const badDef = badPool[Math.floor(Math.random() * badPool.length)];
            const curD = getPlayerDeity(o.id);
            if (curD && !isBadDeity(curD.type)) {
              curD.ownerId = null; curD.turns = 0; curD.tileId = pickSafeDeityTile(state.tiles, state.deities, state.players);
              hits.push(`${o.name}(吉神護駕抵銷)`);
            } else {
              state.deities.push({ type: badDef.id, tileId: null, ownerId: o.id, turns: 3, ttl: 4, spreadCount: 0, isSummoned: true });
              hits.push(`${o.name}(${badDef.icon}${badDef.name})`);
            }
          });
          Board3D.syncDeities(state.deities, state.players);
          SFX.alert();
          pushBroadcast('💀', `${p.name} 施展【請神符・天降雙惡神】！`, `命中：${hits.join('、') || '無目標'}！`, 'event');
          addLog(`💀 ${p.name} 發動請神符天降雙惡神：${hits.join('、')}！`);
          syncCloud();
          done();
        };
        if (p.isAI || devBotEnabled) { summonGood('wealth'); return; }
        const goodBtns = GAME_DATA.DEITIES.filter(x => !x.isBad).map(d => ({
          text: `${d.icon} 請【${d.name}】上身`,
          cls: 'btn-gold',
          onClick: () => summonGood(d.id)
        }));
        goodBtns.push({ text: '💀 天降雙惡神（隨機砸 2 位對手）', cls: 'btn-danger', onClick: summonDoubleBad });
        openTimedModal('🧧 【🔴神話】請神符・天界降臨', '<p style="font-size:13.5px;">選擇恭請 1 位正面神明降臨附身自己，或對隨機 2 位對手降下惡神！</p>', goodBtns, 25, () => summonGood('wealth'));
        return;
      }
      default: done();
    }
      } catch (err) {
      console.error('[EVENT_ENGINE] Event #' + (ev && ev.id) + ' failed:', err);
      if (addLog) addLog(`⚠️ 事件 #${ev ? ev.id : '?'} 執行發生例外已安全恢復！`);
      safeDone();
    }
  }

  return { executeEvent };
})();
