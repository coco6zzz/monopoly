/* =========================================================
   獨立事件執行模組 (js/events.js - EVENT_ENGINE)
   專責處理全部 44 張事件卡（含 4 張 🔴 1% 神話事件），內建防崩潰安全護欄
   ========================================================= */
window.EVENT_ENGINE = (function () {
  async function executeEvent(ctx, ev, p, done) {
    const {
      state, customTileImages, devBotEnabled, viewerId,
      addItemToPlayer, addLog, addToVault, askUseDefense, checkBankruptcy, consumePlayerShield, pushLiveViewAnim,
      consumeGambleCharm, fmt, getNetWorth, getPlayerDeity, giveRandomItem,
      hasGambleCharm, hasPrimeBuff, isBadDeity, isGroupMonopoly,
      openModal, openTimedModal, openPlayerPickerModal, closeModal, collectOnlineCryptoVotes, pickOtherPlayer, pickSafeDeityTile, pushBroadcast,
      renderHUD, resolveLanding, sendToJail, sendToOffice, syncCloud,
      setLastPlayedActionId, destroyPrimeTile, attachDeityWithRules, teleportPlayerSmooth, swapPlayersSmooth, runSequentialSteps, markFreshBuff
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
    const isAliveEv = () => (typeof ctx.isSessionAlive === 'function') ? ctx.isSessionAlive() : Boolean(state && !state.finished);
    const localViewerId = (typeof viewerId === 'number') ? viewerId : 0;
    const renderMyCryptoBadge = (resMap, actorId) => {
      if (!resMap || localViewerId === actorId) return '';
      const mine = resMap[localViewerId];
      if (!mine) return '';
      const cls = mine.delta > 0 ? 'is-win' : (mine.delta < 0 ? 'is-lose' : 'is-even');
      const amtTxt = mine.delta > 0
        ? `🎉 你的本次獲利：+${fmt(mine.delta)}`
        : (mine.delta < 0 ? `💸 你的本次虧損：-${fmt(Math.abs(mine.delta))}` : '😐 本次無資金變動（0 翊幣）');
      return `<div class="crypto-my-pnl-card ${cls}">
        <div class="cmp-head">🎯 你的站隊：<strong>${mine.choiceLabel}</strong></div>
        <div class="cmp-amt">${amtTxt}</div>
        <div class="cmp-sub">${mine.note ? mine.note + '｜' : ''}目前現金 <strong>${fmt(mine.afterCash)}</strong></div>
      </div>`;
    };
    const isUnluckyEv = Boolean(getPlayerDeity(p.id) && getPlayerDeity(p.id).type === 'unlucky');

    // 👼🛡️ v15.4.0 統一負面事件罰款減免器（整合【🛡️聖光財富保險庫 -75%】與【👼天使祝福 Lv.1/2/3 -20%/-35%/-50%】，下限 15%）
    const applyEventFineDiscount = (pl, rawFine) => {
      if (!pl || rawFine <= 0) return { fine: 0, note: '' };
      let f = rawFine;
      const tags = [];
      if (hasPrimeBuff && hasPrimeBuff(pl.id, 'tax_free')) {
        f = Math.round(f * 0.25);
        tags.push('🛡️保險庫-75%');
      }
      if (pl.faction === 'angel' && (pl.factionLevel || 0) > 0) {
        const aLv = Math.min(3, pl.factionLevel);
        const aMul = [1, 0.80, 0.65, 0.50][aLv] || 0.80;
        f = Math.round(f * aMul);
        tags.push(`👼天使Lv.${aLv}-${Math.round((1 - aMul) * 100)}%`);
      }
      f = Math.max(Math.round(rawFine * 0.15), f);
      return { fine: f, note: tags.length > 0 ? `（${tags.join('・')}）` : '' };
    };

    switch (ev.id) {
      case 1: // 直達聚富第（中速度升空淡化→降落顯形傳送）
        const ev1HasVaultIsland = !(state && state.opts && state.opts.features && state.opts.features.vault_island === false);
        pushBroadcast('🏯', `${p.name} 觸發【直達聚富第】！`, ev1HasVaultIsland ? '立即飛升前往正北【🏯 聚富第・本島】，由島主翊比丫丫接待自選 4 座豪門殿堂！' : '立即傳送至聚富第格，直接獨吞累積獎池現金！', 'gain');
        if (teleportPlayerSmooth && !ctx.isSandbox) {
          await teleportPlayerSmooth(p, vaultIdx, { colorHex: 0xfacc15 });
          resolveLanding(p);
        } else {
          p.pos = vaultIdx; Board3D.syncPlayers(state.players); resolveLanding(p);
        }
        return;
      case 2: { // 大冰奶退 3 格並在該格留下 3D「臭烘烘的翔」
        const mainN = state.opts.boardSize || 32;
        const curMain = p.pos < mainN ? p.pos : 0;
        if (curMain < 3) p.reverseStartDebt = (p.reverseStartDebt || 0) + 1;
        const backTid = (curMain - 3 + mainN) % mainN;
        if (!state.droppedPoops) state.droppedPoops = {};
        state.droppedPoops[backTid] = true;
        Board3D.setDroppedPoop(backTid, true);
        if (teleportPlayerSmooth && !ctx.isSandbox) await teleportPlayerSmooth(p, backTid, { colorHex: 0xa16207 });
        else if (teleportPlayerSmooth) { p.pos = backTid; }
        else { p.pos = backTid; Board3D.syncPlayers(state.players); }
        SFX.alert();
        const tileName = state.tiles[p.pos] ? state.tiles[p.pos].name : `#${p.pos}`;
        pushBroadcast('💩', `${p.name} 大冰奶發威！退 3 格拉出一坨翔！`, `已在【${tileName}】留下 3D 臭烘烘的翔，下個路過者將強制拾取並佔格 35 步！`, 'event');
        addLog(`💩 ${p.name} 大冰奶發威退後 3 格至 ${tileName}，並留下了一坨【臭烘烘的翔】！`);
        syncCloud();
        done(); return;
      }
      case 3: { // 迷因爆紅（逐位向每位對手收取 600 翊幣）
        const targets3 = state.players.filter(o => o.id !== p.id && !o.bankrupt);
        await runSequentialSteps(targets3.map(o => ({
          playerId: o.id,
          tileId: o.pos,
          pauseMs: 850,
          run: () => {
            const tip3 = Math.min(600, Math.max(0, o.cash)); o.cash -= tip3; p.cash += tip3;
            Board3D.spawnFloatingCash(o.id, -600);
            Board3D.spawnFloatingCash(p.id, 600);
            pushBroadcast('😂', `${o.name} 被迷因笑到打賞 ${p.name}！`, `打賞 600 翊幣`, 'event', -600);
          }
        })), { isSandbox: ctx.isSandbox });
        done(); return;
      }
      case 4: { // 南工街大團購（v12.4.0 移除同色全集齊限制：改由持有最多南工街地產者領半數、半數進聚富第，抽卡者領 +800 紅利！）
        const nangongCounts = {};
        Object.entries(state.boardState || {}).forEach(([tid, bs]) => {
          if (bs && bs.owner != null && state.tiles[tid] && state.tiles[tid].group === 'nangong') {
            nangongCounts[bs.owner] = (nangongCounts[bs.owner] || 0) + 1;
          }
        });
        let topOwnerId = null, topCnt = 0;
        Object.entries(nangongCounts).forEach(([pid, cnt]) => {
          const pl = state.players[pid];
          if (pl && !pl.bankrupt && cnt > topCnt) { topCnt = cnt; topOwnerId = pl.id; }
        });
        const boss = topOwnerId != null ? state.players[topOwnerId] : null;
        const targets4 = state.players.filter(o => !o.bankrupt);
        await runSequentialSteps(targets4.map(o => ({
          playerId: o.id,
          tileId: o.pos,
          pauseMs: 800,
          run: () => {
            const fee4 = Math.min(500, Math.max(0, o.cash)); o.cash -= fee4;
            Board3D.spawnFloatingCash(o.id, -500);
            if (boss) {
              boss.cash += 250; Board3D.spawnFloatingCash(boss.id, 250);
              addToVault(250, false);
            } else {
              addToVault(500, false);
            }
            pushBroadcast('🍢', `南工街團購・${o.name} 付款 500 翊幣`, boss ? `半數分潤南工街大戶 ${boss.name}、半數進聚富第` : '全額匯入聚富第', 'event', -500);
          }
        })), { isSandbox: ctx.isSandbox });
        if (boss) addLog(`🍢 南工街最大地主 ${boss.name}（持有 ${topCnt} 塊）分得團購費半數！`);
        p.cash += 800; Board3D.spawnFloatingCash(p.id, 800);
        pushBroadcast('🍢', `${p.name} 領取南工街團購主紅利！`, '獲得 +800 翊幣 團購回扣！', 'gain', 800);
        done(); return;
      }
      case 5: p.cash += 1100; Board3D.spawnFloatingCash(p.id, 1100); p.skipTurns += 1; pushBroadcast('🤖', `${p.name} 被 AI 取代工作！`, '領取資遣費 +1,100 翊幣，下回合暫停行動 1 次！', 'event', 1800); addLog(`🤖 AI 取代工作！${p.name} 領取資遣費 1,100 翊幣，下回合暫停行動 1 次。`); done(); return;
      case 6: { // 均富卡（先移鏡首富扣 20%，再逐位發給最窮者）
        const alive = state.players.filter(x => !x.bankrupt).sort((a, b) => b.cash - a.cash);
        if (alive.length >= 2) {
          const rich = alive[0];
          const take = Math.round(Math.max(0, rich.cash) * 0.2);
          const poor = alive.slice(-2);
          const each = Math.round(take / Math.max(1, poor.length));
          const steps6 = [{
            playerId: rich.id,
            tileId: rich.pos,
            pauseMs: 950,
            run: () => {
              const realTake6 = Math.min(take, Math.max(0, rich.cash)); rich.cash -= realTake6;
              Board3D.spawnFloatingCash(rich.id, -take);
              pushBroadcast('⚖️', `劫富濟貧・首富 ${rich.name} 分出 20%！`, `釋出 ${fmt(take)} 均分給最窮者`, 'loss', -take);
            }
          }];
          poor.forEach(pr => {
            steps6.push({
              playerId: pr.id,
              tileId: pr.pos,
              pauseMs: 900,
              run: () => {
                pr.cash += each;
                Board3D.spawnFloatingCash(pr.id, each);
                pushBroadcast('🍀', `劫富濟貧・${pr.name} 領取均富紅包！`, `獲得 +${fmt(each)}`, 'gain', each);
              }
            });
          });
          await runSequentialSteps(steps6, { isSandbox: ctx.isSandbox });
        }
        done(); return;
      }
      case 7: { // 房市泡沫（逐位移鏡結算名下主圈建築維修稅）
        let totalBubble = 0;
        const targets7 = state.players.filter(o => !o.bankrupt);
        await runSequentialSteps(targets7.map(o => ({
          playerId: o.id,
          tileId: o.pos,
          pauseMs: 850,
          run: () => {
            let myFee = 0;
            Object.entries(state.boardState).forEach(([tid, bs]) => {
              const tObj = state.tiles[tid];
              if (bs && bs.level > 0 && bs.owner === o.id && tObj && tObj.type === 'prop') {
                myFee += bs.level * 350;
              }
            });
            if (myFee > 0) {
              const d7 = applyEventFineDiscount(o, myFee);
              const hasTf7 = d7.fine < myFee;
              const realFee7 = Math.min(d7.fine, Math.max(0, o.cash));
              o.cash -= realFee7;
              addToVault(realFee7, true);
              Board3D.spawnFloatingCash(o.id, -realFee7);
              totalBubble += realFee7;
              pushBroadcast('🏚️', `房市泡沫・${o.name} 繳維修稅 ${fmt(realFee7)}`, hasTf7 ? '🛡️聖光保險庫減免 75%（原 ' + fmt(myFee) + '）' : '70% 匯入聚富第', 'loss', -realFee7);
            } else {
              pushBroadcast('😌', `房市泡沫・${o.name} 無主圈建築免稅`, '', 'info');
            }
          }
        })), { isSandbox: ctx.isSandbox });
        addLog(`🏚️ 房市泡沫預警！全場主圈建築共繳交 ${fmt(totalBubble)} 維修稅（70% 匯入聚富第）！`);
        done(); return;
      }
      case 8: p.cash += 1400; Board3D.spawnFloatingCash(p.id, 1400); SFX.fanfare(); pushBroadcast('🫓', `${p.name} 老闆大餅兌現！`, '意外爽領年終大獎 +1,400 翊幣！', 'gain', 2500); addLog(`🫓 老闆大餅兌現！${p.name} 爽領獎金 1,400 翊幣！`); done(); return;
      case 9: {
        const d9 = applyEventFineDiscount(p, 800);
        const fine9 = d9.fine;
        askUseDefense(p, { title: '🛡️ 負面事件：手滑清空購物車', desc: `即將損失 <strong>${fmt(fine9)}</strong>${d9.note} 進聚富第，是否使用【🛡️ 免死金牌】抵擋？` },
          (u) => { SFX.fanfare(); pushBroadcast('🛡️', `${p.name} 亮出【${u}】！`, '成功抵擋購物車清空罰款！', 'gain'); addLog(`🛡️ ${p.name} 用【${u}】擋下 ${fmt(fine9)} 購物車清空罰款！`); done(); },
          () => { p.cash -= fine9; addToVault(fine9, true); Board3D.spawnFloatingCash(p.id, -fine9); pushBroadcast('🛒', `${p.name} 手滑清空購物車！`, `損失 ${fmt(fine9)} 進聚富第`, 'loss', -fine9); addLog(`🛒 手滑清空購物車！${p.name} 損失 ${fmt(fine9)} 進聚富第！`); checkBankruptcy(p, done); }
        );
        return;
      }
      case 10: // 交換位置
        pickOtherPlayer(p, '🚚 轉生卡車：與誰交換位置？', async (t) => {
          p.cash += 1000; Board3D.spawnFloatingCash(p.id, 1000); SFX.coin();
          pushBroadcast('🚚', `${p.name} 召喚【轉生卡車】！`, `${t ? '與 ' + t.name + ' 互換棋盤位置並' : ''}領取轉生補助 +1,000 翊幣！`, 'event', 1000);
          if (t && swapPlayersSmooth) await swapPlayersSmooth(p, t, { colorHex: 0x9b59b6, isSandbox: ctx.isSandbox });
          else if (t) { const tmp = p.pos; p.pos = t.pos; t.pos = tmp; Board3D.syncPlayers(state.players); }
          done();
        });
        return;
      case 11: state.truceTurns = 1; p.cash += 900; Board3D.spawnFloatingCash(p.id, 900); SFX.coin(); pushBroadcast('❄️', `${p.name} 觸發【寒冬送暖】！`, '全場休戰免過路費 1 回合，觸發者領暖冬津貼 +900 翊幣！', 'gain', 1500); addLog(`❄️ 寒冬送暖！全場休戰免租 1 回合，${p.name} 領取 1,500 翊幣 暖冬津貼！`); done(); return;
      case 12: { // 🎯 v15.9.0 bingo答對了（霓虹數字球開獎動畫＋線上旁觀同步＋賭神／凱旋門／衰神連動！）
        const resolveGuess = (wantOdd) => {
          const isGam12 = Boolean(getPlayerDeity(p.id) && getPlayerDeity(p.id).type === 'gambler');
          const hasArch12 = hasPrimeBuff(p.id, 'gamble_luck');
          const winProb = Math.max(0.20, Math.min(0.85, (isGam12 ? 0.65 : (isUnluckyEv ? 0.40 : 0.50)) + (hasArch12 ? 0.15 : 0)));
          const ok = Math.random() < winProb;
          const oddRolls = [3, 5, 7, 9, 11];
          const evenRolls = [2, 4, 6, 8, 10, 12];
          const rollPool = (ok ? wantOdd : !wantOdd) ? oddRolls : evenRolls;
          const roll = rollPool[Math.floor(Math.random() * rollPool.length)];

          const finish12 = () => {
            if (ok) {
              const gBonus12 = (hasArch12 ? 700 : 0) + (isGam12 ? 600 : 0);
              const totalWin12 = 1200 + gBonus12;
              p.cash += totalWin12;
              Board3D.spawnFloatingCash(p.id, totalWin12);
              const it12 = giveRandomItem(p);
              SFX.fanfare();
              const bNote12 = gBonus12 ? `（含賭博加成 +${fmt(gBonus12)}）` : '';
              Board3D.showBanner(`🎯 開出 ${roll} 號球猜中！爽領 ${fmt(totalWin12)}＋道具！`);
              pushBroadcast('🎯', `${p.name} Bingo 猜中（${roll} 號）！`, `爽領 +${fmt(totalWin12)}${bNote12} 與【${it12 ? it12.name : '隨機道具'}】！`, 'gain', totalWin12);
              addLog(`🎯 ${p.name} 在 Bingo 開出 ${roll} 號猜中，領取 ${fmt(totalWin12)}＋道具【${it12 ? it12.name : '道具'}】！`);
            } else {
              p.cash -= 600;
              addToVault(600, true);
              Board3D.spawnFloatingCash(p.id, -600);
              SFX.pay();
              Board3D.showBanner(`😅 開出 ${roll} 號球猜錯！罰款 600 翊幣 進聚富第！`);
              pushBroadcast('🎯', `${p.name} Bingo 猜錯（${roll} 號）！`, '繳交 600 翊幣 進聚富第！', 'loss', -600);
              addLog(`🎯 ${p.name} 在 Bingo 開出 ${roll} 號猜錯，損失 600 翊幣進聚富第。`);
            }
            renderHUD(); syncCloud();
            checkBankruptcy(p, done);
          };

          if (p.isAI || devBotEnabled || ctx.isSandbox) { finish12(); return; }
          const endTxt12 = ok ? `🎉 開出 ${roll} 號（${roll % 2 ? '單數' : '雙數'}）Bingo 猜中！` : `😅 開出 ${roll} 號（${roll % 2 ? '單數' : '雙數'}）差一點！`;
          openModal(
            '🎯 Bingo 霓虹球開獎中！',
            `<div class="mini-anim-stage">
              <div style="font-size:12px;color:#94a3b8;">你的預測：<strong>${wantOdd ? '🔴 單數 (3/5/7/9/11)' : '🔵 雙數 (2/4/6/8/10/12)'}</strong></div>
              <div id="ev12-ball" class="mini-anim-die is-spin" style="border-radius:50%;">?</div>
              <div id="ev12-st" style="font-size:13px;font-weight:900;color:#fde047;">🎯 霓虹開獎球高速轉動中...</div>
            </div>`,
            [],
            false
          );
          if (pushLiveViewAnim) pushLiveViewAnim({ kind: 'die_roll', dieId: 'ev12-ball', statusId: 'ev12-st', finalVal: String(roll), pool: ['2','3','4','5','6','7','8','9','10','11','12'], endText: endTxt12 });
          SFX.dice();
          let tCnt = 0;
          const iv = setInterval(() => {
            if (!isAliveEv()) { clearInterval(iv); return; }
            tCnt++;
            const bEl = document.getElementById('ev12-ball');
            if (bEl) bEl.textContent = String((tCnt % 11) + 2);
            if (tCnt >= 9) {
              clearInterval(iv);
              const st = document.getElementById('ev12-st');
              if (bEl) { bEl.classList.remove('is-spin'); bEl.textContent = String(roll); }
              if (st) st.textContent = endTxt12;
              setTimeout(() => { if (!isAliveEv()) return; closeModal(); finish12(); }, 650);
            }
          }, 90);
        };
        if (p.isAI || devBotEnabled || ctx.isSandbox) { resolveGuess(Math.random() < 0.5); return; }
        openTimedModal(
          '🎯 Bingo 答對了！猜單數還是雙數？',
          '<p style="font-size:13.5px;">預測下一顆開獎球為單數或雙數！猜中領 <strong>+1,200 翊幣 ＋ 1 個隨機道具</strong>，猜錯罰 <strong>600 翊幣</strong> 進聚富第！</p>',
          [
            { text: '🔴 猜單數 (3,5,7,9,11)', cls: 'btn-danger', onClick: () => resolveGuess(true) },
            { text: '🔵 猜雙數 (2,4,6,8,10,12)', cls: 'btn-primary', onClick: () => resolveGuess(false) }
          ],
          20,
          () => resolveGuess(Math.random() < 0.5)
        );
        return;
      }
      case 13: { // 翊起來嗨（安全限制於主圈・逐位飛升前進並發紅包，一個完再換下一個）
        const mainN13 = state.tiles.filter(t => !t.isBranch).length || 32;
        const targets13 = state.players.filter(o => !o.bankrupt);
        await runSequentialSteps(targets13.map(o => ({
          playerId: o.id,
          tileId: o.pos,
          pauseMs: 850,
          run: async () => {
            const dest = ((o.pos < mainN13 ? o.pos : 0) + Math.floor(Math.random() * 6) + 1) % mainN13;
            const b = o.id === p.id ? 900 : 450;
            o.cash += b; Board3D.spawnFloatingCash(o.id, b);
            pushBroadcast('🎉', `翊起來嗨・${o.name} 衝刺至 #${dest}！`, `領取派對紅包 +${fmt(b)}`, 'gain', b);
            if (teleportPlayerSmooth && !ctx.isSandbox) await teleportPlayerSmooth(o, dest, { colorHex: 0xfd79a8, broadcastAction: false });
            else o.pos = dest;
          }
        })), { isSandbox: ctx.isSandbox });
        if (ctx.isSandbox) Board3D.syncPlayers(state.players);
        done();
        return;
      }
      case 14: { // 翊逼翊逼鴨鴨（安全限制於主圈）
        const mainN14 = state.tiles.filter(t => !t.isBranch).length || 32;
        return pickOtherPlayer(p, '🦆 選 1 人陪你倒退 3 格', async (t) => {
          const tasks = [];
          if (p.pos < 3) p.reverseStartDebt = (p.reverseStartDebt || 0) + 1;
          const pDest = ((p.pos < mainN14 ? p.pos : 0) - 3 + mainN14) % mainN14;
          p.halfRentTurns = Math.max(p.halfRentTurns, 2); if (markFreshBuff) markFreshBuff(p, 'halfRentTurns'); p.cash += 600; Board3D.spawnFloatingCash(p.id, 600);
          if (teleportPlayerSmooth && !ctx.isSandbox) tasks.push(teleportPlayerSmooth(p, pDest, { colorHex: 0xfdcb6e }));
          else p.pos = pDest;
          if (t) {
            if (t.pos < 3) t.reverseStartDebt = (t.reverseStartDebt || 0) + 1;
            const tDest = ((t.pos < mainN14 ? t.pos : 0) - 3 + mainN14) % mainN14;
            t.halfRentTurns = Math.max(t.halfRentTurns, 2); t.cash += 600; Board3D.spawnFloatingCash(t.id, 600);
            if (teleportPlayerSmooth && !ctx.isSandbox) tasks.push(teleportPlayerSmooth(t, tDest, { colorHex: 0xfdcb6e }));
            else t.pos = tDest;
          }
          pushBroadcast('🦆', `${p.name} 觸發【翊逼翊逼鴨鴨】！`, `${t ? '拉著 ' + t.name + ' 一起' : ''}倒退 3 格，雙方各獲 +600 翊幣與 2 回合過路費 5 折！`, 'event', 600);
          if (tasks.length > 0) await Promise.all(tasks);
          else Board3D.syncPlayers(state.players);
          done();
        });
        return;
      }
      case 15: { // 雅玲的威壓 -> 全場暴雨閃電（逐位扣 10% 翊幣並播報）
        Board3D.setWeather('storm'); Board3D.shakeCamera(0.75, 0.35);
        const targets15 = state.players.filter(o => !o.bankrupt);
        await runSequentialSteps(targets15.map(o => ({
          playerId: o.id,
          tileId: o.pos,
          pauseMs: 900,
          run: () => {
            const rawF15 = Math.max(300, Math.round(Math.max(0, o.cash) * 0.10));
            const d15 = applyEventFineDiscount(o, rawF15);
            const hasTf15 = d15.fine < rawF15;
            const f = Math.min(d15.fine, Math.max(0, o.cash));
            o.cash -= f;
            Board3D.spawnFloatingCash(o.id, -f);
            addToVault(f, false);
            pushBroadcast('⚡', `雅玲威壓・${o.name} 上繳 ${fmt(f)}！`, hasTf15 ? '🛡️聖光保險庫減免 75%（原 ' + fmt(rawF15) + '）' : '10% 翊幣匯入聚富第', 'loss', -f);
          }
        })), { isSandbox: ctx.isSandbox });
        p.banItemTurns = 1; if (markFreshBuff) markFreshBuff(p, 'banItemTurns'); done(); return;
      }
      case 16: { // 🌳 v15.1.0 抱樹冷靜（記錄原主圈位置，期滿觸發「偷順聚寶盆 vs 舉報／誣衊法院傳票」心理博弈！）
        const hugOriginObj = state.tiles[p.pos];
        p.preHugPos = (hugOriginObj && !hugOriginObj.isBranch) ? p.pos : (p._returnToMainTile != null ? p._returnToMainTile : 0);
        p.hugTreeTurns = 1;
        p.cash += 1000;
        p.freePassShield = (p.freePassShield || 0) + 1;
        Board3D.spawnFloatingCash(p.id, 1000);
        Board3D.syncPlayers(state.players);
        pushBroadcast('🌳', `${p.name} 前往中央【聚寶盆發財樹】抱樹冷靜！`, '領療癒金 +1,000＋免費通行盾 ×1；下回合抱樹期滿將開啟「偷摸獎池 vs 舉報」心理戰！', 'event', 1000);
        addLog(`🌳 ${p.name} 去中央聚寶盆發財樹抱樹 1 回合（原格 #${p.preHugPos}），領 +1,000 與免費通行盾 ×1！`);
        done(); return;
      }
      case 17: // 廁所是你的歸宿
        pushBroadcast('🚽', `${p.name} 觸發【廁所是你的歸宿】！`, '進小黑屋蹲 1 回合，出獄後下次擲骰額外 +3 步！', 'loss');
        await sendToJail(p); if (p.inJail > 0) p.inJail = 1; p.bonusRoll = 3; done(); return;
      case 18: // 父與子
        pickOtherPlayer(p, '👨‍👦 選 1 位玩家當你的兒子（3回合上貢30%）', (t) => {
          if (t) { t.fatherId = p.id; t.fatherTurns = 3; pushBroadcast('👨‍👦', `${p.name} 與 ${t.name} 結為【父與子】！`, `${t.name} 未來 3 回合收租須上貢 30% 給乾爹 ${p.name}，且 ${p.name} 踩其地免單！`, 'event'); addLog(`👨‍👦 ${p.name} 與 ${t.name} 結為父子 3 回合！`); }
          done();
        });
        return;
      case 19: { // 愚人節笑話（逐位打賞 500 翊幣 ＋ 立即獲得 1 層免死金牌護盾！）
        const targets19 = state.players.filter(o => o.id !== p.id && !o.bankrupt);
        await runSequentialSteps(targets19.map(o => ({
          playerId: o.id,
          tileId: o.pos,
          pauseMs: 800,
          run: () => {
            const tip19 = Math.min(500, Math.max(0, o.cash)); o.cash -= tip19; p.cash += tip19;
            Board3D.spawnFloatingCash(o.id, -500);
            Board3D.spawnFloatingCash(p.id, 500);
            pushBroadcast('🤡', `${o.name} 打賞 ${p.name} 500 翊幣同情費！`, '', 'event', -500);
          }
        })), { isSandbox: ctx.isSandbox });
        p.deathShield = (p.deathShield || 0) + 1;
        addLog(`🤡 ${p.name} 獲得全場打賞同情費與 1 層【免死金牌】護盾！`);
        done(); return;
      }
      case 20: // 你啦你啦我生氣
        pickOtherPlayer(p, '💢 選 1 人當出氣筒', (t) => {
          const _blk20 = (t && typeof consumePlayerShield === 'function') ? consumePlayerShield(t) : { blocked: false };
          if (_blk20.blocked) {
            pushBroadcast('🛡️', `${t.name} 的${_blk20.label}擋下了出氣筒攻擊！`, `消耗 1 次護盾（剩餘 ${_blk20.remaining} 次）`, 'gain');
            addLog(`🛡️ ${t.name} 消耗 1 次${_blk20.label}擋下了 ${p.name} 的出氣筒攻擊（剩餘 ${_blk20.remaining} 次）！`);
          } else if (t) {
            if (t.items.length > 0) {
              const sn = t.items.pop(); addItemToPlayer(p, sn);
              const sDef = GAME_DATA.ITEMS.find(x => x.id === sn);
              pushBroadcast('💢', `${p.name} 拿 ${t.name} 當出氣筒！`, `搶走【${sDef ? sDef.name : '道具'}】並使對方下回合限單骰！`, 'event');
            } else {
              const rob20 = Math.min(1200, Math.max(0, t.cash)); t.cash -= rob20; p.cash += rob20;
              Board3D.spawnFloatingCash(t.id, -1200); Board3D.spawnFloatingCash(p.id, 1200);
              pushBroadcast('💢', `${p.name} 拿 ${t.name} 當出氣筒！`, `搶走 1,200 翊幣並使對方下回合限單骰！`, 'gain', 1200);
            }
            t.oneDieTurns = 1;
          } else if (t) {
            pushBroadcast('🛡️', `${t.name} 護盾擋下了出氣筒攻擊！`, '', 'gain');
          }
          done();
        });
        return;
      case 21: { // 🎰 v12.2.1 嚕一發？（3 轉輪霓虹拉霸機動畫＋支援 🎰賭神 +15% ／ 🌧️衰神 -10% 機率連動！）
        const isGam21 = Boolean(getPlayerDeity(p.id) && getPlayerDeity(p.id).type === 'gambler');
        const hasArch21 = hasPrimeBuff(p.id, 'gamble_luck');
        const pBig = Math.min(0.70, (isGam21 ? 0.50 : (isUnluckyEv ? 0.30 : 0.40)) + (hasArch21 ? 0.15 : 0));
        const pMid = Math.min(0.96, (isGam21 ? 0.90 : (isUnluckyEv ? 0.65 : 0.75)) + (hasArch21 ? 0.08 : 0));
        const r = Math.random();
        const outcome = r < pBig ? 'big' : (r < pMid ? 'mid' : 'bad');
        const finalSyms = outcome === 'big' ? ['7️⃣', '7️⃣', '7️⃣'] : (outcome === 'mid' ? ['🎁', '🎁', '🎁'] : ['💣', '💨', '💣']);

        const settleLu = () => {
          if (outcome === 'big') {
            const bonus21 = (isGam21 ? 600 : 0) + (hasPrimeBuff(p.id, 'gamble_luck') ? 700 : 0);
            const amt = 1600 + bonus21;
            p.cash += amt; Board3D.spawnFloatingCash(p.id, amt); SFX.fanfare();
            Board3D.showBanner(`🎰 大吉！爽領 ${fmt(amt)}！`);
            pushBroadcast('🎰', `${p.name} 嚕一發拉出【777 大吉】！`, `爽領 +${fmt(amt)}${bonus21 ? '（含賭博加成 +' + fmt(bonus21) + '）' : ''}！`, 'gain', amt);
            addLog(`🎰 ${p.name} 嚕一發轉出大吉，爽領 ${fmt(amt)}！`);
            done();
          } else if (outcome === 'mid') {
            const i1 = giveRandomItem(p);
            const i2 = giveRandomItem(p);
            p.cash += 600; Board3D.spawnFloatingCash(p.id, 600); SFX.coin();
            Board3D.showBanner('🎰 中吉！獲得 2 個道具＋600 翊幣！');
            pushBroadcast('🎰', `${p.name} 嚕一發拉出【中吉禮包】！`, `獲得【${i1 ? i1.name : '道具'}】＋【${i2 ? i2.name : '道具'}】與 +600 翊幣！`, 'gain', 600);
            addLog(`🎰 ${p.name} 嚕一發轉出中吉，獲得 2 個道具＋600 翊幣！`);
            done();
          } else {
            p.cash -= 500; addToVault(500, true); Board3D.spawnFloatingCash(p.id, -500); SFX.pay();
            Board3D.showBanner('🎰 小凶！罰款 500 翊幣 進聚富第！');
            pushBroadcast('🎰', `${p.name} 嚕一發拉出【小凶槓龜】！`, '繳交 500 翊幣 進聚富第！', 'loss', -500);
            addLog(`🎰 ${p.name} 嚕一發轉出小凶，罰款 500 翊幣 進聚富第！`);
            checkBankruptcy(p, done);
          }
        };

        if (ctx.isSandbox || p.isAI || devBotEnabled) {
          settleLu();
          return;
        }

        const syms21 = ['7️⃣', '🎁', '💎', '🍒', '💣', '🔔'];
        const luckPill = (isGam21 && hasArch21)
          ? '<div class="casino-gambler-pill">🎰 賭神＋👑凱旋門雙疊：大吉 65%（大吉額外 +1,300 翊幣）！</div>'
          : (isGam21
            ? '<div class="casino-gambler-pill">🎰 賭神加持：大吉 50%（贏 +600）・小凶僅 10%！</div>'
            : (hasArch21
              ? '<div class="casino-gambler-pill">👑 凱旋門加持：大吉機率 +15%（贏額外 +700 翊幣）！</div>'
              : (isUnluckyEv ? '<div class="casino-gambler-pill" style="background:rgba(108,92,231,0.32);border-color:#a78bfa;color:#e9d5ff;">🌧️ 衰神影響：大吉／中吉機率 -10%！</div>' : '')));
        const slotHtml = `<div class="casino-stage">${luckPill}
          <div class="slot-machine-row">
            <div id="ev21-r0" class="slot-reel">7️⃣</div>
            <div id="ev21-r1" class="slot-reel">🎁</div>
            <div id="ev21-r2" class="slot-reel">💎</div>
          </div>
          <div id="ev21-st" class="casino-status-msg">免費命運拉霸！7️⃣7️⃣7️⃣ 大吉 +1,600｜🎁🎁🎁 中吉 2 道具+600｜💣 小凶 -500</div>
        </div>`;

        let spun = false;
        const startSpin21 = () => {
          if (spun) return;
          spun = true;
          document.querySelectorAll('#modal-footer button').forEach(b => { b.disabled = true; });
          SFX.dice();
          if (typeof pushLiveViewAnim === 'function') {
            pushLiveViewAnim({
              kind: 'slots',
              reelIds: ['ev21-r0', 'ev21-r1', 'ev21-r2'],
              finalSyms,
              statusId: 'ev21-st',
              spinText: '🎰 命運拉霸轉輪高速旋轉中...',
              endText: outcome === 'big' ? '🔥 7️⃣7️⃣7️⃣ 大吉降臨！' : (outcome === 'mid' ? '🎁 🎁🎁🎁 中吉雙道具禮包！' : '💨 💣💨💣 小凶槓龜 -500 翊幣！')
            });
          }
          const rEls = [document.getElementById('ev21-r0'), document.getElementById('ev21-r1'), document.getElementById('ev21-r2')];
          const stEl = document.getElementById('ev21-st');
          if (stEl) stEl.textContent = '🎰 命運拉霸轉輪高速旋轉中...';
          rEls.forEach(el => { if (el) el.classList.add('spinning'); });
          const ivs = rEls.map(el => setInterval(() => {
            if (!isAliveEv()) { ivs.forEach(clearInterval); return; }
            if (el) el.textContent = syms21[Math.floor(Math.random() * syms21.length)];
          }, 70));
          [600, 1050, 1500].forEach((ms, i) => {
            setTimeout(() => {
              clearInterval(ivs[i]);
              if (rEls[i]) {
                rEls[i].classList.remove('spinning');
                rEls[i].classList.add('stopped');
                rEls[i].textContent = finalSyms[i];
                SFX.click();
              }
            }, ms);
          });
          setTimeout(() => {
            if (stEl) {
              stEl.textContent = outcome === 'big' ? '🔥 7️⃣7️⃣7️⃣ 大吉降臨！' : (outcome === 'mid' ? '🎁 🎁🎁🎁 中吉雙道具禮包！' : '💨 💣💨💣 小凶槓龜 -500 翊幣！');
            }
            setTimeout(() => {
              if (!isAliveEv()) return;
              if (closeModal) closeModal();
              settleLu();
            }, 820);
          }, 1700);
        };

        openTimedModal(
          '🎰 命運事件：嚕一發？（免費拉霸機）',
          slotHtml,
          [{ text: '🎰 免費拉下拉霸！', cls: 'btn-gold', close: false, onClick: startSpin21 }],
          20,
          startSpin21
        );
        return;
      }
      case 22: // 宗聖回手掏
        if (p.lastPaid > 0) { const bk = p.lastPaid; p.cash += bk; Board3D.spawnFloatingCash(p.id, bk); pushBroadcast('🥊', `${p.name} 發動【宗聖回手掏】！`, `直接討回上次付出的 ${fmt(bk)}！`, 'gain', bk); addLog(`🥊 ${p.name} 討回上次付出的 ${fmt(bk)}！`); p.lastPaid = 0; }
        else { p.counterShield = true; p.cash += 500; Board3D.spawnFloatingCash(p.id, 500); pushBroadcast('🥊', `${p.name} 獲得【宗聖反殺護盾】＋500 翊幣！`, '領取 +500 翊幣氣勢紅包，且下次踩敵地免單並令地主倒賠全額！', 'gain', 500); addLog(`🥊 ${p.name} 獲得反殺地主護盾與 +500 翊幣！`); }
        done(); return;
      case 23: { // 你手放在下面幹什麼
        const d23 = applyEventFineDiscount(p, 600);
        const fine23 = d23.fine;
        askUseDefense(p, { title: '🛡️ 負面事件：當場社死', desc: `即將繳交 <strong>${fmt(fine23)}</strong>${d23.note} 封口費進聚富第，是否使用【🛡️ 免死金牌】抵擋？` },
          (u) => { SFX.fanfare(); pushBroadcast('🛡️', `${p.name} 亮出【${u}】！`, '成功抵擋封口費！', 'gain'); addLog(`🛡️ ${p.name} 用【${u}】擋下 ${fmt(fine23)} 封口費！`); done(); },
          () => { p.exposedTurns = 2; if (markFreshBuff) markFreshBuff(p, 'exposedTurns'); p.cash -= fine23; addToVault(fine23, true); Board3D.spawnFloatingCash(p.id, -fine23); pushBroadcast('👀', `${p.name} 當場社死！`, `繳交 ${fmt(fine23)} 封口費進聚富第`, 'loss', -fine23); addLog(`👀 當場社死！${p.name} 繳交 ${fmt(fine23)} 封口費進聚富第！`); checkBankruptcy(p, done); }
        );
        return;
      }
      case 24: { // 捶爆你的麵包
        state.droppedBreads[p.pos] = true;
        Board3D.setDroppedBread(p.pos, true);
        const bTileName = state.tiles[p.pos] ? state.tiles[p.pos].name : `#${p.pos}`;
        pushBroadcast('🍞', `${p.name} 捶爆了麵包！`, `已在【${bTileName}】生成 3D 扁麵包，下個路過者將拾取！`, 'event');
        Board3D.showBanner(`🍞 麵包被捶扁掉在【${bTileName}】了！`);
        syncCloud();
        done(); return;
      }
      case 25: { // 你不該有褲子
        const d25 = applyEventFineDiscount(p, 700); const pantsFee = d25.fine;
        if (p.isAI) {
          if (p.cash >= 2200) { p.cash -= pantsFee; addToVault(pantsFee, true); } else { p.noPantsTurns = 2; if (markFreshBuff) markFreshBuff(p, 'noPantsTurns'); p.cash += 300; }
          done(); return;
        }
        openTimedModal('👖 你不該有褲子', `<p>你要急花 <strong>${fmt(pantsFee)}</strong>${d25.note} 買新褲，還是光腿省錢領 <strong>+300 翊幣</strong> 通風補貼（2 回合無法收租）？</p>`, [
          { text: `👖 花 ${fmt(pantsFee)} 買新褲`, cls: 'btn-gold', onClick: () => { p.cash -= pantsFee; addToVault(pantsFee, true); checkBankruptcy(p, done); } },
          { text: '🩲 光腿省錢（領 +300 翊幣補貼）', cls: 'btn-outline', onClick: () => { p.noPantsTurns = 2; if (markFreshBuff) markFreshBuff(p, 'noPantsTurns'); p.cash += 300; Board3D.spawnFloatingCash(p.id, 300); Board3D.syncPlayers(state.players); done(); } }
        ], 25, () => { p.noPantsTurns = 2; if (markFreshBuff) markFreshBuff(p, 'noPantsTurns'); p.cash += 300; Board3D.spawnFloatingCash(p.id, 300); Board3D.syncPlayers(state.players); done(); });
        return;
      }
      case 26: // 去操場舉柑橘
        pickOtherPlayer(p, '🍊 選 1 位玩家陪你去中央舉大柑橘！', (t) => {
          p.orangeTurns = 1;
          if (t) {
            t.orangeTurns = 1;
            const richest = [...state.players].filter(x => !x.bankrupt).sort((a, b) => getNetWorth(b) - getNetWorth(a))[0];
            if (richest && richest.id === t.id) {
              const d26 = applyEventFineDiscount(t, 400);
              const f26 = Math.min(d26.fine, Math.max(0, t.cash));
              t.cash -= f26; addToVault(f26, true);
              Board3D.spawnFloatingCash(t.id, -f26);
              addLog(`🍊 首富 ${t.name} 被點名舉柑橘，額外繳 ${fmt(f26)}${f26 < 400 ? '（聖光保險庫減免 75%）' : ''} 柑橘採購費！`);
            }
          }
          pushBroadcast('🍊', `${p.name} 揪 ${t ? t.name : '自己'} 去操場【舉大柑橘】！`, '下回合暫停行動並禁止收租（首富額外繳 400 翊幣）！', 'event');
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
        p.trashShieldTurns = Math.min(5, (p.trashShieldTurns || 0) + 2);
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
        pushBroadcast('🙇', `${p.name}：不要打我大哥！`, '滑跪成功！免費獲得 3 折過路費護盾＋大哥賞 400 翊幣 紅包！', 'gain', 400);
        addLog(`🙇 ${p.name} 滑跪求饒成功，免費獲得 3 折過路費護盾＋400 翊幣 紅包！`);
        done(); return;
      case 30: // 上課打遊戲被抓到 -> 教務處 1 回合
        SFX.alert();
        pushBroadcast('🎮', `${p.name} 上課打遊戲被抓到！`, '手機沒收！送教務處關禁閉 1 回合！', 'loss');
        addLog(`🎮 ${p.name} 上課打遊戲被沒收手機，送教務處關禁閉 1 回合！`);
        await sendToOffice(p, 1, false);
        done(); return;
      case 31: { // 👑 v9.9.0 蛋黃區 VIP 直通抽獎：特價 1,000 翊幣 隨機抽出 1 棟未持有且未破壞的蛋黃增益房【永久持有】！
        const ev31HasPrime = !(state && state.opts && state.opts.features && state.opts.features.prime === false);
        const availPrimes = ev31HasPrime ? state.tiles.filter(t => t.type === 'prime_buff' && (!state.boardState[t.id] || (state.boardState[t.id].owner == null && !state.boardState[t.id].destroyed))) : [];
        if (availPrimes.length === 0) {
          p.cash += 1000;
          Board3D.spawnFloatingCash(p.id, 1000);
          SFX.coin();
          pushBroadcast('👑', '蛋黃區 10 棟增益房已全數歸屬或毀損！', `${p.name} 獲得 1,000 翊幣 VIP 補償金！`, 'gain', 1000);
          done(); return;
        }
        const vipPrice = 1500;
        if ((p.frozenTurns || 0) > 0) {
          p.cash += 800; Board3D.spawnFloatingCash(p.id, 800); SFX.coin();
          pushBroadcast('🧊', `${p.name} 處於資產凍結狀態`, '無法參與蛋黃區 VIP 抽獎，改領 +800 翊幣補償！', 'info', 800);
          done(); return;
        }
        const doClaimPermanent = () => {
          if (p.cash < vipPrice) { Board3D.showBanner('⚠️ 翊幣不足 1,500 翊幣！'); done(); return; }
          const drawn = availPrimes[Math.floor(Math.random() * availPrimes.length)];
          p.cash -= vipPrice;
          addToVault(vipPrice, true);
          state.boardState[drawn.id] = { owner: p.id, level: 1, leaseStep: 0, justLeased: true, mortgaged: false, destroyed: false };
          Board3D.updateHouse(drawn.id, 1, p.color);
          Board3D.refreshTile(drawn.id, p.color, null, `${p.name}(永久)`, 1);
          Board3D.spawnFloatingCash(p.id, -vipPrice);
          SFX.fanfare();
          pushBroadcast('👑', `${p.name} VIP 直通永久獲得【${drawn.name}】！`, `半價 1,500 翊幣 入手！${drawn.desc}`, 'gain', -vipPrice);
          addLog(`👑 ${p.name} 透過 VIP 直通抽獎花費 1,500 翊幣 永久獲得蛋黃房【${drawn.name}】！`);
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
          `<p style="font-size:14px;">享有 VIP 半價特權！只需 <strong>1,500 翊幣</strong>（原價 3,000 翊幣）即可從剩餘 <strong>${availPrimes.length} 棟</strong>蛋黃增益房中隨機抽出 1 棟<strong>永久歸屬</strong>（可抵押 +1,500 翊幣，若遭破壞將本局永久失效）！<br><span style="font-size:12px;color:var(--text-sub);">目前翊幣：${fmt(p.cash)}</span></p>`,
          btns,
          25,
          done
        );
        return;
      }
      case 32: { // 🏗️ 全城都更狂潮（重製版）：抽卡者免費升級名下 1 棟未滿級主圈地產＋每塊自有地產領 400 翊幣 補助！
        const myProps = Object.entries(state.boardState).filter(([tid, bs]) =>
          bs && bs.owner === p.id && state.tiles[tid] && state.tiles[tid].type === 'prop'
        );
        const upgList = myProps.filter(([_, bs]) => (bs.level || 0) < 3 && !bs.mortgaged && !(bs.sealedTurns > 0));
        if (upgList.length > 0) {
          // 優先免費升級最高價的未滿級主圈地產
          upgList.sort((a, b) => (state.tiles[b[0]].price || 0) - (state.tiles[a[0]].price || 0));
          const [uTidStr, uBs] = upgList[0];
          const uTid = parseInt(uTidStr, 10);
          uBs.level = (uBs.level || 0) + 1;
          if (hasPrimeBuff(p.id, 'build_disc')) { uBs.holyShieldTurns = Math.max(uBs.holyShieldTurns || 0, 2); uBs.justShielded = true; }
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
          pushBroadcast('🏗️', `${p.name} 觸發【全城都更狂潮】！`, `無可升級地產，改領 1,800 翊幣 建商啟動金＋道具【${bonusIt.name}】！`, 'gain', grant);
          addLog(`🏗️ 全城都更狂潮！${p.name} 領取 1,800 翊幣 啟動金與道具【${bonusIt.name}】！`);
        }
        syncCloud();
        done(); return;
      }
      case 33: { // 💎 豪宅稅與居住正義（逐位移鏡結算豪宅稅或補助）
        const targets33 = state.players.filter(pl => !pl.bankrupt);
        await runSequentialSteps(targets33.map(pl => ({
          playerId: pl.id,
          tileId: pl.pos,
          pauseMs: 850,
          run: () => {
            const highCnt = Object.entries(state.boardState).filter(([tid, bs]) =>
              bs && bs.owner === pl.id && (bs.level || 0) >= 2 && state.tiles[tid] && state.tiles[tid].type === 'prop'
            ).length;
            if (highCnt > 0) {
              const rawTax33 = highCnt * 500;
              const d33 = applyEventFineDiscount(pl, rawTax33);
              const hasTf33 = d33.fine < rawTax33;
              const tax = Math.min(d33.fine, Math.max(0, pl.cash));
              pl.cash -= tax; addToVault(tax, true); Board3D.spawnFloatingCash(pl.id, -tax);
              pushBroadcast('💎', `豪宅稅・${pl.name} 繳交 ${fmt(tax)}`, hasTf33 ? `🛡️聖光保險庫減免 75%（原 ${fmt(rawTax33)}）` : `${highCnt} 棟 Lv.2+ 建築（每棟 500 翊幣）`, 'loss', -tax);
              addLog(`💎 ${pl.name} 擁有 ${highCnt} 棟 Lv.2+ 豪宅，繳交豪宅稅 ${fmt(tax)}${hasTf33 ? '（聖光保險庫減免 75%）' : ''}進聚富第！`);
            } else {
              pl.cash += 1000; Board3D.spawnFloatingCash(pl.id, 1000);
              pushBroadcast('🏠', `居住正義・${pl.name} 領 +1,000 翊幣`, `無 Lv.2+ 豪宅補助`, 'gain', 1000);
              addLog(`🏠 ${pl.name} 無 Lv.2+ 豪宅，領取居住正義補助 +1,000 翊幣！`);
            }
          }
        })), { isSandbox: ctx.isSandbox });
        done(); return;
      }

      case 34: { // 🎰 v15.7.0 地下德州撲克（雙牌蓋牌翻牌對決動畫！）
        if (p.cash < 1000) { pushBroadcast('🃏', `${p.name} 現金不足 1,000`, '無法上桌地下德州撲克！', 'info'); done(); return; }
        const playPoker = (stake, useCharm = false) => {
          if (useCharm) consumeGambleCharm(p);
          p.cash -= stake;
          Board3D.spawnFloatingCash(p.id, -stake);
          const isGam = Boolean(getPlayerDeity(p.id) && getPlayerDeity(p.id).type === 'gambler');
          const isUnl = Boolean(getPlayerDeity(p.id) && getPlayerDeity(p.id).type === 'unlucky');
          const hasArch = hasPrimeBuff(p.id, 'gamble_luck');
          const winP = useCharm ? 1.0 : Math.min(0.92, Math.max(0.25, 0.55 + (isGam ? 0.15 : 0) + (hasArch ? 0.15 : 0) - (isUnl ? 0.10 : 0)));
          const win = Math.random() < winP;
          const finish34 = () => {
            if (win) {
              const gBonus = (hasArch ? 700 : 0) + (isGam ? 600 : 0);
              const gain = stake * 2 + gBonus;
              p.cash += gain;
              Board3D.spawnFloatingCash(p.id, gain);
              SFX.fanfare();
              pushBroadcast('🃏', `${p.name} 德州撲克通殺全桌！`, `押 ${fmt(stake)} 贏得 +${fmt(gain)}！`, 'gain', gain);
              addLog(`🃏 ${p.name} 在地下德州撲克押 ${fmt(stake)} 勝出，贏得 +${fmt(gain)}！`);
            } else {
              addToVault(stake, true);
              SFX.pay();
              pushBroadcast('🃏', `${p.name} 德州撲克慘遭反殺！`, `押注 ${fmt(stake)} 全數沒收進聚富第！`, 'loss', -stake);
              addLog(`🃏 ${p.name} 在地下德州撲克押 ${fmt(stake)} 落敗。`);
            }
            renderHUD(); syncCloud();
            checkBankruptcy(p, done);
          };
          if (p.isAI || devBotEnabled || ctx.isSandbox) { finish34(); return; }
          const myHand = win ? ['♠️A', '♥️A'] : ['♣️7', '♦️2'];
          const dHand = win ? ['♦️K', '♣️Q'] : ['♠️A', '♦️K'];
          openModal(
            '🃏 地下德州撲克・攤牌對決！',
            `<div class="mini-anim-stage">
              <div style="font-size:12px;color:#94a3b8;">底池下注：${fmt(stake)}</div>
              <div class="mini-anim-row">
                <div style="text-align:center;"><div style="font-size:11px;margin-bottom:4px;">你的底牌</div><div id="pk-my" class="mini-anim-card">🂠</div></div>
                <div style="font-size:20px;font-weight:900;color:#facc15;">VS</div>
                <div style="text-align:center;"><div style="font-size:11px;margin-bottom:4px;">莊家底牌</div><div id="pk-dl" class="mini-anim-card">🂠</div></div>
              </div>
              <div id="pk-st" style="font-size:13px;font-weight:900;color:#fde047;">🃏 正在掀開雙方底牌...</div>
            </div>`,
            [],
            false
          );
          if (pushLiveViewAnim) pushLiveViewAnim({ kind: 'poker_flip', myId: 'pk-my', dlId: 'pk-dl', statusId: 'pk-st', myHand, dHand, endText: win ? '🎉 口袋對 A 完勝！收割底池！' : '💥 莊家 AK 壓制！底池遭沒收！' });
          SFX.shuffle();
          setTimeout(() => {
            if (!isAliveEv()) return;
            const c1 = document.getElementById('pk-my');
            if (c1) { c1.classList.add('is-reveal'); c1.innerHTML = `<span style="font-size:18px;">${myHand[0]}</span><span style="font-size:18px;">${myHand[1]}</span>`; }
            SFX.click();
          }, 420);
          setTimeout(() => {
            const c2 = document.getElementById('pk-dl'), st = document.getElementById('pk-st');
            if (c2) { c2.classList.add('is-reveal'); c2.innerHTML = `<span style="font-size:18px;">${dHand[0]}</span><span style="font-size:18px;">${dHand[1]}</span>`; }
            if (st) st.textContent = win ? '🎉 口袋對 A 完勝！收割底池！' : '💥 莊家 AK 壓制！底池遭沒收！';
            setTimeout(() => { if (!isAliveEv()) return; closeModal(); finish34(); }, 650);
          }, 980);
        };
        if (p.isAI || devBotEnabled || ctx.isSandbox) { if (p.cash >= 2200) playPoker(1000, hasGambleCharm(p)); else done(); return; }
        const pBtns = [1000, 1800, 4000].filter(v => p.cash >= v).map(v => ({ text: `🃏 下注 ${fmt(v)}（贏翻倍）`, cls: v >= 4000 ? 'btn-danger' : 'btn-gold', onClick: () => playPoker(v, false) }));
        if (hasGambleCharm(p) && p.cash >= 1000) pBtns.unshift({ text: `🍀 賭神護符必贏（押 ${fmt(Math.min(4000, p.cash >= 4000 ? 4000 : (p.cash >= 1800 ? 1800 : 1000)))}）`, cls: 'btn-primary', onClick: () => playPoker(p.cash >= 4000 ? 4000 : (p.cash >= 1800 ? 1800 : 1000), true) });
        pBtns.push({ text: '🚶 棄牌離開', cls: 'btn-outline', onClick: done });
        openTimedModal('🃏 地下德州撲克（55% 翻倍 ×2）', '<p style="font-size:13.5px;">選擇上桌籌碼與莊家攤牌比大小（勝率 55%，吃賭神與凱旋門加成）：</p>', pBtns, 20, done);
        return;
      }
      case 35: { // 🎲 v15.7.0 莊家比大小（立體骰子高速滾動停格動畫！）
        if (p.cash < 1500) { pushBroadcast('🎲', `${p.name} 現金不足 1,500`, '無法參與莊家比大小！', 'info'); done(); return; }
        const playHighLow = (stake, useCharm = false) => {
          if (useCharm) consumeGambleCharm(p);
          p.cash -= stake;
          Board3D.spawnFloatingCash(p.id, -stake);
          const isGam = Boolean(getPlayerDeity(p.id) && getPlayerDeity(p.id).type === 'gambler');
          const isUnl = Boolean(getPlayerDeity(p.id) && getPlayerDeity(p.id).type === 'unlucky');
          const hasArch = hasPrimeBuff(p.id, 'gamble_luck');
          const roll = useCharm ? 6 : (Math.random() < (0.50 + (isGam ? 0.15 : 0) + (hasArch ? 0.15 : 0) - (isUnl ? 0.10 : 0)) ? (Math.random() < 0.34 ? 6 : (Math.random() < 0.5 ? 5 : 4)) : (Math.floor(Math.random() * 3) + 1));
          const finish35 = () => {
            if (roll === 6) {
              const gBonus = (hasArch ? 700 : 0) + (isGam ? 600 : 0);
              const gain = stake * 3 + gBonus;
              p.cash += gain;
              const gift = giveRandomItem(p);
              Board3D.spawnFloatingCash(p.id, gain);
              SFX.fanfare();
              pushBroadcast('🎲', `${p.name} 擲出 6 點豹皇！`, `獲得 3 倍獎金 +${fmt(gain)} ＋【${gift ? gift.name : '道具'}】！`, 'gain', gain);
              addLog(`🎲 ${p.name} 莊家比大小擲出 6 點，抱走 +${fmt(gain)} 與【${gift ? gift.name : '道具'}】！`);
            } else if (roll >= 4) {
              const gBonus = (hasArch ? 700 : 0) + (isGam ? 600 : 0);
              const gain = stake * 2 + gBonus;
              p.cash += gain;
              Board3D.spawnFloatingCash(p.id, gain);
              SFX.fanfare();
              pushBroadcast('🎲', `${p.name} 擲出 ${roll} 點大勝！`, `獲得 2 倍獎金 +${fmt(gain)}！`, 'gain', gain);
              addLog(`🎲 ${p.name} 莊家比大小擲出 ${roll} 點，贏得 +${fmt(gain)}！`);
            } else {
              addToVault(stake, true);
              SFX.pay();
              pushBroadcast('🎲', `${p.name} 擲出 ${roll} 點落敗！`, `押注 ${fmt(stake)} 沒收進聚富第！`, 'loss', -stake);
              addLog(`🎲 ${p.name} 莊家比大小擲出 ${roll} 點落敗，損失 ${fmt(stake)}。`);
            }
            renderHUD(); syncCloud();
            checkBankruptcy(p, done);
          };
          if (p.isAI || devBotEnabled || ctx.isSandbox) { finish35(); return; }
          openModal(
            '🎲 莊家比大小・擲骰開獎！',
            `<div class="mini-anim-stage">
              <div style="font-size:12px;color:#94a3b8;">押注：${fmt(stake)}（4–5點 ×2｜6點 ×3+道具｜1–3點沒收）</div>
              <div id="ev35-die" class="mini-anim-die is-spin">🎲</div>
              <div id="ev35-st" style="font-size:13px;font-weight:900;color:#fde047;">🎲 骰盅高速搖晃中...</div>
            </div>`,
            [],
            false
          );
          if (pushLiveViewAnim) pushLiveViewAnim({ kind: 'die_roll', dieId: 'ev35-die', statusId: 'ev35-st', finalVal: String(roll), pool: ['1','2','3','4','5','6'], endText: roll === 6 ? '🔥 6 點豹皇大爆發（×3＋道具）！' : (roll >= 4 ? `🎉 開出 ${roll} 點大勝（×2）！` : `💥 開出 ${roll} 點小！押注沒收！`) });
          SFX.dice();
          let tCnt = 0;
          const iv = setInterval(() => {
            if (!isAliveEv()) { clearInterval(iv); return; }
            tCnt++;
            const dEl = document.getElementById('ev35-die');
            if (dEl) dEl.textContent = String((tCnt % 6) + 1);
            if (tCnt >= 9) {
              clearInterval(iv);
              const st = document.getElementById('ev35-st');
              if (dEl) { dEl.classList.remove('is-spin'); dEl.textContent = String(roll); }
              if (st) st.textContent = roll === 6 ? '🔥 6 點豹皇大爆發（×3＋道具）！' : (roll >= 4 ? `🎉 開出 ${roll} 點大勝（×2）！` : `💥 開出 ${roll} 點小！押注沒收！`);
              setTimeout(() => { if (!isAliveEv()) return; closeModal(); finish35(); }, 650);
            }
          }, 95);
        };
        if (p.isAI || devBotEnabled || ctx.isSandbox) { if (p.cash >= 2800) playHighLow(1500, hasGambleCharm(p)); else done(); return; }
        const b35 = [1500, 3000].filter(v => p.cash >= v).map(v => ({ text: `🎲 押 ${fmt(v)} 擲骰比大小`, cls: v >= 3000 ? 'btn-danger' : 'btn-gold', onClick: () => playHighLow(v, false) }));
        if (hasGambleCharm(p) && p.cash >= 1500) b35.unshift({ text: `🍀 賭神護符必出 6 點（押 ${fmt(p.cash >= 3000 ? 3000 : 1500)}）`, cls: 'btn-primary', onClick: () => playHighLow(p.cash >= 3000 ? 3000 : 1500, true) });
        b35.push({ text: '🚶 放棄離開', cls: 'btn-outline', onClick: done });
        openTimedModal('🎲 莊家比大小（6點 ×3＋道具）', '<p style="font-size:13.5px;">擲 1 顆單骰：<strong>4–5 點贏 ×2</strong>、<strong>6 點贏 ×3＋隨機道具</strong>、<strong>1–3 點沒收</strong>！</p>', b35, 20, done);
        return;
      }
      case 36: { // 📈 v10.6.0 幣圈高倍合約 2.0：秘密開單（不開單／做多／做空＋5-10x槓桿＋翊幣%倉位拖拉條）→ 全場其他玩家＆AI投票漲跌（平票隨機）→ 全場公布損益！
        if (p.cash < 100) {
          pushBroadcast('📈', `${p.name} 翊幣不足 100 翊幣`, '無法開設幣圈高倍合約，錯過本次行情！', 'info');
          addLog(`📈 ${p.name} 翊幣不足，無法開設幣圈合約。`);
          done(); return;
        }

        const LEV_WEIGHT_MAP = { 5: 32, 6: 26, 7: 20, 8: 14, 9: 8, 10: 4 };

        const settleCryptoContract = (dir, lev, pct, margin, useCharm, voteMap) => {
          if (useCharm) consumeGambleCharm(p);
          let upVotes = 0, downVotes = 0;
          const voterLines = [];
          const voterEntries36 = [];
          Object.entries(voteMap || {}).forEach(([pidStr, choice]) => {
            const vp = state.players[parseInt(pidStr, 10)];
            if (choice === 'up') upVotes++; else downVotes++;
            if (vp) {
              voterLines.push(`${vp.name}:${choice === 'up' ? '📈漲' : '📉跌'}`);
              voterEntries36.push({ vp, choice });
            }
          });

          // 🧠 v10.6.1 4-4-2 動態權重模型：
          // 4 成由槓桿決定（5x:+32% → 10x:+4%）＋ 4 成由非觸發玩家投票決定（同向票比例 × 40%）＋ 2 成市場隨機（+10% 基準）
          const levScore = LEV_WEIGHT_MAP[lev] != null ? LEV_WEIGHT_MAP[lev] : 14;
          const totalVotes = upVotes + downVotes;
          const sameDirVotes = (dir === 'long') ? upVotes : downVotes;
          const voteScore = totalVotes > 0 ? Math.round((sameDirVotes / totalVotes) * 40) : 20;
          const marketBase = 10; // 20% 權重進行 50/50 隨機之基準分
          const isGamblerEv = Boolean(getPlayerDeity(p.id) && getPlayerDeity(p.id).type === 'gambler');
          const archProb36 = hasPrimeBuff(p.id, 'gamble_luck') ? 15 : 0;
          const deityProb36 = isGamblerEv ? 15 : (isUnluckyEv ? -10 : 0);
          const finalWinProb = useCharm ? 100 : Math.max(5, Math.min(95, levScore + voteScore + marketBase + deityProb36 + archProb36));

          const rollPct = Number((Math.random() * 100).toFixed(1));
          const isWin = useCharm ? true : (rollPct < finalWinProb);
          const marketDir = isWin ? (dir === 'long' ? 'up' : 'down') : (dir === 'long' ? 'down' : 'up');
          const deityReasonTag36 = isGamblerEv ? '｜賭神+15%' : (isUnluckyEv ? '｜衰神-10%' : '');
          const archReasonTag36 = archProb36 ? '｜凱旋門+15%' : '';
          const marketReason = useCharm
            ? '🍀 賭神護符發動・莊家控盤 100%'
            : `4-4-2 勝率 ${finalWinProb}%（槓桿+${levScore}%｜投票+${voteScore}%｜隨機+10%${deityReasonTag36}${archReasonTag36}），開盤點數 ${rollPct}%`;

          const dirLbl = dir === 'long' ? '📈 做多(看漲)' : '📉 做空(看跌)';
          const mktLbl = marketDir === 'up' ? '🚀 暴漲 (+15%)' : '💥 暴跌 (-15%)';
          const basePnl = Math.max(100, Math.round(margin * 0.12 * lev));
          const gBonus = isWin ? ((hasPrimeBuff(p.id, 'gamble_luck') ? 700 : 0) + (isGamblerEv ? 600 : 0)) : 0;
          const finalAmt = isWin ? (basePnl + gBonus) : basePnl;

          if (isWin) {
            p.cash += finalAmt;
            SFX.fanfare();
            Board3D.spawnFloatingCash(p.id, finalAmt);
            const bNote = gBonus ? `（含賭博加成 +${fmt(gBonus)}）` : '';
            pushBroadcast('🚀', `幣圈開盤公布！${p.name}【${dirLbl} ${lev}x】大賺 +${fmt(finalAmt)}！`, `${marketReason}｜倉位 ${pct}% (${fmt(margin)}) ${bNote}`, 'gain', finalAmt);
            addLog(`🚀 幣圈合約揭曉：${p.name} 秘密開【${dirLbl} ${lev}x・${pct}% (${fmt(margin)})】，${marketReason} → ${mktLbl}，狂賺 +${fmt(finalAmt)}${bNote}！`);
          } else {
            p.cash -= finalAmt;
            addToVault(finalAmt, true);
            SFX.alert();
            Board3D.spawnFloatingCash(p.id, -finalAmt);
            const liqTxt = lev >= 7 ? '穿倉爆倉' : '停損虧損';
            pushBroadcast('💥', `幣圈開盤公布！${p.name}【${dirLbl} ${lev}x】${liqTxt} -${fmt(finalAmt)}！`, `${marketReason}｜倉位 ${pct}% (${fmt(margin)})，虧損匯入聚富第！`, 'loss', -finalAmt);
            addLog(`💥 幣圈合約揭曉：${p.name} 秘密開【${dirLbl} ${lev}x・${pct}% (${fmt(margin)})】，${marketReason} → ${mktLbl}，${liqTxt} -${fmt(finalAmt)}！`);
          }
          const outcomeResults36 = {};
          voterEntries36.forEach(({ vp, choice }) => {
            const hit = (choice === marketDir);
            outcomeResults36[vp.id] = {
              choiceLabel: choice === 'up' ? '📈 投「漲」' : '📉 投「跌」',
              delta: 0,
              note: hit ? '🎯 投票方向與大盤一致（本事件僅影響開盤機率）' : '💨 投票方向與大盤相反（無額外扣錢）',
              afterCash: vp.cash
            };
          });
          if (!ctx.isSandbox) {
            state.cryptoOutcome = {
              id: 'co36_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
              eventId: 36,
              icon: isWin ? '🚀' : '💥',
              title: '📈 幣圈高倍合約・開盤結算通知',
              headline: `${mktLbl}｜${p.name} ${isWin ? '暴賺 +' + fmt(finalAmt) : '虧損 -' + fmt(finalAmt)}`,
              headlineTone: isWin ? 'gain' : 'loss',
              triggerId: p.id,
              triggerName: p.name,
              triggerActorUid: (typeof Network !== 'undefined' && Network.getUid) ? Network.getUid() : '',
              triggerSummary: `${p.name} 秘密開【${dirLbl}・${lev}x 槓桿・倉位 ${pct}%】，${marketReason}`,
              crowdLines: voterLines,
              results: outcomeResults36,
              ts: Date.now()
            };
          }
          renderHUD();
          syncCloud();

          if (ctx.isSandbox || devBotEnabled) {
            checkBankruptcy(p, done);
            return;
          }

          const totV = Math.max(1, totalVotes);
          const upPct = Math.round((upVotes / totV) * 100);
          const downPct = 100 - upPct;
          const myPnl36Html = renderMyCryptoBadge(outcomeResults36, p.id);
          const revealHtml = `
            <div class="crypto-panel">
              <div class="kline-box"><canvas id="kline-settle-36" class="kline-canvas"></canvas></div>
              ${myPnl36Html}
              <div style="text-align:center;font-size:15px;font-weight:900;color:${isWin ? '#34d399' : '#f87171'};">
                ${isWin ? `🎉 ${p.name} 方向猜中・暴賺 +${fmt(finalAmt)}！` : `💥 ${p.name} 方向看反・${lev >= 7 ? '穿倉爆倉' : '虧損'} -${fmt(finalAmt)}！`}
              </div>
              <div style="font-size:12.5px;line-height:1.6;background:rgba(15,23,42,0.65);padding:8px 10px;border-radius:9px;">
                <div>🔒 <strong>秘密合約揭曉</strong>：${p.name} 開了 <strong>${dirLbl}・${lev}x 槓桿</strong></div>
                <div>💰 <strong>開倉保證金</strong>：當前翊幣 ${pct}%（<strong>${fmt(margin)}</strong>）</div>
                <div>⚖️ <strong>4-4-2 權重結算</strong>：槓桿 <strong>+${levScore}%</strong> ＋ 投票 <strong>+${voteScore}%</strong> ＋ 市場隨機 <strong>+10%</strong>${isGamblerEv ? ' ＋ 🎰賭神 <strong>+15%</strong>' : (isUnluckyEv ? ' ＋ 🌧️衰神 <strong>-10%</strong>' : '')}${archProb36 ? ' ＋ 👑凱旋門 <strong>+15%</strong>' : ''} ＝ 最終勝率 <strong>${finalWinProb}%</strong></div>
                <div>📊 <strong>最終開盤走勢</strong>：<strong>${mktLbl}</strong>（系統開盤點數 ${rollPct}%）</div>
                ${gBonus ? `<div style="color:#facc15;">🎰 <strong>額外賭博加成</strong>：+${fmt(gBonus)}</div>` : ''}
                <div>💵 <strong>${p.name} 結算後翊幣</strong>：<strong>${fmt(p.cash)}</strong></div>
              </div>
              <div>
                <div style="font-size:11.5px;color:var(--text-sub);margin-bottom:4px;">🗳️ 全場投票分佈（${voterLines.join('｜') || '無其他投票者'}）</div>
                <div class="crypto-vote-bar">
                  <div class="crypto-vote-up" style="width:${Math.max(18, upPct)}%;">📈 漲 ${upVotes}</div>
                  <div class="crypto-vote-down" style="width:${Math.max(18, downPct)}%;">📉 跌 ${downVotes}</div>
                </div>
              </div>
            </div>`;
          openTimedModal(
            '📢 幣圈高倍合約・全場開盤公布（4-4-2 權重）',
            revealHtml,
            [{ text: '✅ 確認結算', cls: 'btn-gold', onClick: () => checkBankruptcy(p, done) }],
            14,
            () => checkBankruptcy(p, done)
          );
          if (window.GAME_EXTRAS && GAME_EXTRAS.mountKlineChart) {
            const klCfg36 = { symbol: `YIBI-PERP ${lev}x`, mode: 'settle', basePrice: 68400, volatility: 0.025, dir, lev, pctMove: 0.15 * lev * 0.25, outcome: marketDir === 'up' ? 'bull' : 'bear', bannerText: isWin ? `🚀 ${mktLbl}・${p.name} 狂賺 +${fmt(finalAmt)}！` : `💥 ${mktLbl}・${lev >= 7 ? '爆倉穿倉' : '觸發止損'} -${fmt(finalAmt)}` };
            if (pushLiveViewAnim) pushLiveViewAnim({ kind: 'kline_settle', canvasId: 'kline-settle-36', cfg: klCfg36 });
            GAME_EXTRAS.mountKlineChart('kline-settle-36', {
              symbol: `YIBI-PERP ${lev}x`,
              mode: 'settle',
              basePrice: 68400,
              volatility: 0.025,
              dir,
              lev,
              pctMove: 0.15 * lev * 0.25,
              outcome: marketDir === 'up' ? 'bull' : 'bear',
              bannerText: isWin ? `🚀 ${mktLbl}・${p.name} 狂賺 +${fmt(finalAmt)}！` : `💥 ${mktLbl}・${lev >= 7 ? '爆倉穿倉' : '觸發止損'} -${fmt(finalAmt)}`,
              onDone: () => { if (isWin) { if (SFX.klineMoon) SFX.klineMoon(); } else { if (SFX.klineCrash) SFX.klineCrash(); Board3D.shakeCamera(0.55, 0.28); } }
            });
          }
        };

        const startVotingPhase = (dir, lev, pct, margin, useCharm) => {
          const others = state.players.filter(o => o.id !== p.id && !o.bankrupt);
          const aiVotes = {};
          const humanVoters = [];
          others.forEach(o => {
            if (o.isAI || ctx.isSandbox || devBotEnabled) {
              aiVotes[o.id] = Math.random() < 0.5 ? 'up' : 'down';
            } else {
              humanVoters.push(o);
            }
          });

          // 無需等待真人投票（純 AI 對手、沙盒或 2x 機器人）
          if (humanVoters.length === 0) {
            settleCryptoContract(dir, lev, pct, margin, useCharm, aiVotes);
            return;
          }

          // 線上多人模式：交由 Firebase 即時同步收集所有線上玩家投票
          if (typeof Network !== 'undefined' && Network.isOnline && Network.isOnline() && typeof collectOnlineCryptoVotes === 'function') {
            collectOnlineCryptoVotes(p, humanVoters, aiVotes, (finalVotes) => {
              settleCryptoContract(dir, lev, pct, margin, useCharm, finalVotes);
            });
            return;
          }

          // 單機／同機多人模式：依序邀請其他真人玩家投票（嚴格保密開倉狀態！）
          const votes = { ...aiVotes };
          let vIdx = 0;
          const askNextLocalVoter = () => {
            if (vIdx >= humanVoters.length) {
              settleCryptoContract(dir, lev, pct, margin, useCharm, votes);
              return;
            }
            const voter = humanVoters[vIdx++];
            const cast = (choice) => {
              votes[voter.id] = choice;
              askNextLocalVoter();
            };
            openTimedModal(
              `🗳️ 幣圈多空投票：請【${voter.name}】表決`,
              `<div class="crypto-panel">
                <div class="crypto-secret-badge">🔒 ${p.name} 已秘密完成高倍開倉（方向與倉位嚴格保密中）</div>
                <p style="font-size:13.5px;margin:4px 0;">請 <strong>${voter.name}</strong> 投票決定這波幣價走勢！多數決決定漲跌，若平票將由系統隨機開盤：</p>
              </div>`,
              [
                { text: '📈 投「漲」(暴漲 +15%)', cls: 'btn-success', onClick: () => cast('up') },
                { text: '📉 投「跌」(暴跌 -15%)', cls: 'btn-danger', onClick: () => cast('down') }
              ],
              15,
              () => cast(Math.random() < 0.5 ? 'up' : 'down')
            );
          };
          askNextLocalVoter();
        };

        // AI／沙盒／2x 機器人自動秘密開單
        if (p.isAI || devBotEnabled || ctx.isSandbox) {
          if (p.cash < 1000) {
            addLog(`📈 ${p.name} 決定觀望不開幣圈合約。`);
            done(); return;
          }
          const aiDir = Math.random() < 0.5 ? 'long' : 'short';
          const aiLev = 5 + Math.floor(Math.random() * 6);
          const aiPct = 20 + Math.floor(Math.random() * 4) * 10;
          const aiMargin = Math.max(100, Math.round(p.cash * (aiPct / 100)));
          startVotingPhase(aiDir, aiLev, aiPct, aiMargin, hasGambleCharm(p));
          return;
        }

        // 真人秘密開倉控制台（僅觸發玩家可見）
        let pickedDir = 'long';
        let pickedLev = 5;
        let pickedPct = 30;
        const hasC = hasGambleCharm(p);

        const openContractHtml = `
          <div class="crypto-panel">
            <div class="kline-box"><canvas id="kline-open-36" class="kline-canvas"></canvas></div>
            <div class="crypto-secret-badge">🔒 開倉方向、槓桿與倉位僅你可見！切換多空／拖拉槓桿可即時預覽止盈＆強平線</div>
            <div class="crypto-dir-row">
              <button type="button" id="cf-btn-long" class="crypto-dir-btn active-long">📈 做多（看漲）</button>
              <button type="button" id="cf-btn-short" class="crypto-dir-btn">📉 做空（看跌）</button>
            </div>
            <div class="crypto-slider-box">
              <div class="crypto-slider-head"><span>⚡ 槓桿倍數（5x – 10x）</span><strong id="cf-lev-lbl" style="color:#facc15;">5x 槓桿</strong></div>
              <input id="cf-lev-range" class="crypto-range" type="range" min="5" max="10" step="1" value="5" />
            </div>
            <div class="crypto-slider-box">
              <div class="crypto-slider-head"><span>💰 開倉比例（目前翊幣 ${fmt(p.cash)}）</span><strong id="cf-pct-lbl" style="color:#38bdf8;">30%（${fmt(Math.round(p.cash * 0.3))}）</strong></div>
              <input id="cf-pct-range" class="crypto-range" type="range" min="10" max="100" step="5" value="30" />
            </div>
            <div class="crypto-preview-grid">
              <div class="crypto-preview-item win"><div>猜對預估淨賺</div><strong id="cf-est-win">+0 翊幣</strong></div>
              <div class="crypto-preview-item lose"><div>猜錯預估虧損</div><strong id="cf-est-lose">-0 翊幣</strong></div>
            </div>
            <div id="cf-risk-note" style="font-size:11.5px;color:var(--text-sub);text-align:center;">市場波動 ±12% × 槓桿；7x 以上看錯方向將穿倉超過本金！</div>
          </div>`;

        const confirmOpen = (useCharm = false) => {
          const margin = Math.max(100, Math.min(p.cash, Math.round(p.cash * (pickedPct / 100))));
          startVotingPhase(pickedDir, pickedLev, pickedPct, margin, useCharm);
        };

        const modalBtns = [
          { text: '🚀 確認秘密開倉！', cls: 'btn-gold', onClick: () => confirmOpen(false) },
          { text: '🚶 不開單（放棄）', cls: 'btn-outline', onClick: () => { addLog(`📈 ${p.name} 觀望市場，選擇不開幣圈合約。`); done(); } }
        ];
        if (hasC) {
          modalBtns.splice(1, 0, { text: '🍀 賭神護符控盤開倉', cls: 'btn-primary', onClick: () => confirmOpen(true) });
        }

        openTimedModal(
          `📈 幣圈高倍合約・秘密開倉（僅 ${p.name} 可見）`,
          openContractHtml,
          modalBtns,
          30,
          () => { addLog(`📈 ${p.name} 超時未開單，放棄幣圈合約。`); done(); }
        );

        const refreshPreview = () => {
          const margin = Math.max(100, Math.min(p.cash, Math.round(p.cash * (pickedPct / 100))));
          const pnl = Math.max(100, Math.round(margin * 0.12 * pickedLev));
          const roi = Math.round(15 * pickedLev);
          const lLbl = document.getElementById('cf-lev-lbl');
          const pLbl = document.getElementById('cf-pct-lbl');
          const wEl = document.getElementById('cf-est-win');
          const loEl = document.getElementById('cf-est-lose');
          const rNote = document.getElementById('cf-risk-note');
          if (lLbl) lLbl.textContent = `${pickedLev}x 槓桿（±${roi}%）`;
          if (pLbl) pLbl.textContent = `${pickedPct}%（${fmt(margin)}）`;
          if (wEl) wEl.textContent = `+${fmt(pnl)} (+${roi}%)`;
          if (loEl) loEl.textContent = `-${fmt(pnl)} (-${roi}%)`;
          if (rNote) {
            rNote.style.color = pickedLev >= 7 ? '#fca5a5' : 'var(--text-sub)';
            const curLevScore = LEV_WEIGHT_MAP[pickedLev] || 14;
            rNote.textContent = pickedLev >= 7
              ? `⚠️ 高風險：${pickedLev}x 槓桿分僅 +${curLevScore}%（50/50投票勝率 ${curLevScore + 30}%），看錯虧 ${roi}% 穿倉！`
              : `⚖️ 4-4-2 權重：${pickedLev}x 槓桿分 +${curLevScore}%（50/50投票勝率 ${curLevScore + 30}%），波動 ±${roi}%！`;
          }
        };
        const bLong = document.getElementById('cf-btn-long');
        const bShort = document.getElementById('cf-btn-short');
        const rLev = document.getElementById('cf-lev-range');
        const rPct = document.getElementById('cf-pct-range');
        const kl36 = (!ctx.isSandbox && window.GAME_EXTRAS && GAME_EXTRAS.mountKlineChart)
          ? GAME_EXTRAS.mountKlineChart('kline-open-36', { symbol: 'YIBI-PERP (高倍)', mode: 'live', basePrice: 68400, volatility: 0.022, dir: pickedDir, lev: pickedLev })
          : null;
        if (bLong && bShort) {
          bLong.onclick = () => { SFX.click(); pickedDir = 'long'; bLong.className = 'crypto-dir-btn active-long'; bShort.className = 'crypto-dir-btn'; if (kl36) kl36.update({ dir: pickedDir, lev: pickedLev }); };
          bShort.onclick = () => { SFX.click(); pickedDir = 'short'; bShort.className = 'crypto-dir-btn active-short'; bLong.className = 'crypto-dir-btn'; if (kl36) kl36.update({ dir: pickedDir, lev: pickedLev }); };
        }
        if (rLev) rLev.oninput = (e) => { pickedLev = parseInt(e.target.value, 10) || 5; refreshPreview(); if (kl36) kl36.update({ dir: pickedDir, lev: pickedLev }); };
        if (rPct) rPct.oninput = (e) => { pickedPct = parseInt(e.target.value, 10) || 30; refreshPreview(); };
        refreshPreview();
        return;
      }
      case 37: { // 🎡 v15.7.0 皇家幸運輪盤（實體 3 扇區旋轉大輪盤＋線上唯讀同步！）
        if (p.cash < 2000) {
          pushBroadcast('🎡', `${p.name} 現金不足 2,000 翊幣`, '無法參與皇家幸運輪盤！', 'info');
          done(); return;
        }
        const runRoyalWheel = (useCharm = false) => {
          if (useCharm) consumeGambleCharm(p);
          p.cash -= 2000;
          Board3D.spawnFloatingCash(p.id, -2000);
          const isGam = Boolean(getPlayerDeity(p.id) && getPlayerDeity(p.id).type === 'gambler');
          const isUnl = Boolean(getPlayerDeity(p.id) && getPlayerDeity(p.id).type === 'unlucky');
          const hasArch = hasPrimeBuff(p.id, 'gamble_luck');
          const winCut = useCharm ? 1.0 : Math.min(0.85, Math.max(0.20, 0.40 + (isGam ? 0.15 : 0) + (hasArch ? 0.15 : 0) - (isUnl ? 0.10 : 0)));
          const r = Math.random();
          const tier = r < winCut ? 'jackpot' : (r < Math.min(0.95, winCut + 0.30) ? 'mid' : 'zero');
          const degMap = { jackpot: 72, mid: 198, zero: 306 };
          const lblMap = { jackpot: '💎 頭獎 +3,200', mid: '💰 回本 +1,800', zero: '💀 歸零沒收' };

          const finish37 = () => {
            if (tier === 'jackpot') {
              const gBonus = (hasArch ? 700 : 0) + (isGam ? 600 : 0);
              const gain = 3200 + gBonus;
              p.cash += gain;
              Board3D.spawnFloatingCash(p.id, gain);
              SFX.fanfare();
              pushBroadcast('🎡', `${p.name} 皇家幸運輪盤中頭獎！`, `爽領 +${fmt(gain)}（淨賺 +${fmt(gain - 2000)}）！`, 'gain', gain);
              addLog(`🎡 ${p.name} 皇家幸運輪盤轉中頭獎 +${fmt(gain)}！`);
            } else if (tier === 'mid') {
              p.cash += 1800;
              Board3D.spawnFloatingCash(p.id, 1800);
              SFX.coin();
              pushBroadcast('🎡', `${p.name} 皇家幸運輪盤小回本！`, '領回 +1,800 翊幣（淨虧 200）！', 'info', 1800);
              addLog(`🎡 ${p.name} 皇家幸運輪盤轉中小獎，領回 +1,800 翊幣。`);
            } else {
              addToVault(2000, true);
              SFX.alert();
              pushBroadcast('🎡', `${p.name} 皇家幸運輪盤歸零！`, '投入的 2,000 翊幣全數匯入聚富第！', 'loss', -2000);
              addLog(`🎡 ${p.name} 皇家幸運輪盤轉中歸零，損失 2,000 翊幣進聚富第！`);
            }
            renderHUD(); syncCloud();
            checkBankruptcy(p, done);
          };

          if (p.isAI || devBotEnabled || ctx.isSandbox) { finish37(); return; }

          const wHtml = `
            <div class="vault-wheel-wrap">
              <div class="vault-wheel-stage">
                <div class="vault-wheel-pointer"></div>
                <div id="ev37-disc" class="royal-wheel-disc" style="position:relative;box-sizing:border-box;">
                  <div class="wheel-spoke-item" style="position:absolute;left:50%;top:50%;width:64px;height:48px;margin-left:-32px;margin-top:-24px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;line-height:1;pointer-events:none;transform:rotate(72deg) translate(0,-66px) rotate(-72deg);"><span style="font-size:20px;">💎</span><span class="wheel-spoke-lbl" style="font-size:9.5px;font-weight:900;color:#ffffff;background:rgba(15,23,42,0.78);padding:1px 5px;border-radius:5px;white-space:nowrap;">+3,200</span></div>
                  <div class="wheel-spoke-item" style="position:absolute;left:50%;top:50%;width:64px;height:48px;margin-left:-32px;margin-top:-24px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;line-height:1;pointer-events:none;transform:rotate(198deg) translate(0,-66px) rotate(-198deg);"><span style="font-size:20px;">💰</span><span class="wheel-spoke-lbl" style="font-size:9.5px;font-weight:900;color:#ffffff;background:rgba(15,23,42,0.78);padding:1px 5px;border-radius:5px;white-space:nowrap;">+1,800</span></div>
                  <div class="wheel-spoke-item" style="position:absolute;left:50%;top:50%;width:64px;height:48px;margin-left:-32px;margin-top:-24px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;line-height:1;pointer-events:none;transform:rotate(306deg) translate(0,-66px) rotate(-306deg);"><span style="font-size:20px;">💀</span><span class="wheel-spoke-lbl" style="font-size:9.5px;font-weight:900;color:#ffffff;background:rgba(15,23,42,0.78);padding:1px 5px;border-radius:5px;white-space:nowrap;">歸零</span></div>
                  <div class="vault-wheel-hub" style="position:relative;z-index:2;flex-shrink:0;">🎡</div>
                </div>
              </div>
              <div id="ev37-st" style="font-size:13px;font-weight:900;color:var(--accent-gold);">🎡 皇家幸運輪盤高速旋轉中...</div>
            </div>`;
          openModal('🎡 皇家幸運輪盤・開獎中！', wHtml, [], false);
          const rot = 360 * 5 + (360 - degMap[tier]);
          SFX.dice();
          setTimeout(() => {
            const disc = document.getElementById('ev37-disc');
            if (disc) disc.style.transform = `rotate(${rot}deg)`;
          }, 40);
          if (pushLiveViewAnim) pushLiveViewAnim({ kind: 'wheel', discId: 'ev37-disc', statusId: 'ev37-st', rot, durMs: 2200, spinText: '🎡 皇家幸運輪盤高速旋轉中...', endText: `🎯 停在：【${lblMap[tier]}】！` });
          setTimeout(() => {
            if (!isAliveEv()) return;
            const st = document.getElementById('ev37-st');
            if (st) st.textContent = `🎯 停在：【${lblMap[tier]}】！`;
            setTimeout(() => { if (!isAliveEv()) return; closeModal(); finish37(); }, 650);
          }, 2250);
        };
        if (p.isAI || devBotEnabled || ctx.isSandbox) { if (p.cash >= 3500) runRoyalWheel(hasGambleCharm(p)); else done(); return; }
        const b37 = [{ text: '🎡 投入 2,000 翊幣 啟動皇家輪盤！', cls: 'btn-gold', onClick: () => runRoyalWheel(false) }];
        if (hasGambleCharm(p)) b37.unshift({ text: '🍀 消耗賭神護符必中頭獎 (+3,200)！', cls: 'btn-primary', onClick: () => runRoyalWheel(true) });
        b37.push({ text: '🚶 放棄不轉', cls: 'btn-outline', onClick: done });
        openTimedModal('🎡 皇家幸運輪盤（入場費 2,000 翊幣）', '<p style="font-size:13.5px;">投入 <strong>2,000 翊幣</strong> 轉動皇家大輪盤：<strong>40% 中頭獎 +3,200</strong>｜<strong>30% 拿回 +1,800</strong>｜<strong>30% 歸零</strong>！</p>', b37, 20, done);
        return;
      }
      case 38: { // ☢️ 【🔴神話】小男孩：指定任 1 位對手，夷平其最多 3 塊最高等級主圈地產（或永久炸毀 2 棟蛋黃房）！
        const targetOpps = state.players.filter(o => o.id !== p.id && !o.bankrupt).map(o => {
          const houses = Object.entries(state.boardState)
            .filter(([tid, bs]) => bs && bs.owner === o.id && (bs.level || 0) > 0 && state.tiles[tid] && state.tiles[tid].type === 'prop')
            .map(([tid, bs]) => ({ tid: parseInt(tid, 10), bs, tObj: state.tiles[tid] }))
            .sort((a, b) => (b.bs.level || 0) - (a.bs.level || 0));
          const primes = Object.entries(state.boardState)
            .filter(([tid, bs]) => bs && bs.owner === o.id && !bs.destroyed && state.tiles[tid] && state.tiles[tid].type === 'prime_buff')
            .map(([tid, bs]) => ({ tid: parseInt(tid, 10), bs, tObj: state.tiles[tid] }));
          return { opp: o, houses, primes };
        }).filter(x => x.houses.length > 0 || x.primes.length > 0);

        if (targetOpps.length === 0) {
          p.cash += 3000;
          Board3D.spawnFloatingCash(p.id, 3000);
          SFX.fanfare();
          pushBroadcast('☢️', '神話【小男孩】場上無建築可炸！', `${p.name} 改領 3,000 翊幣 軍備補償金！`, 'gain', 3000);
          done(); return;
        }

        const nukeRival = (entry) => {
          const { opp, houses, primes } = entry;
          const names = [];
          if (houses.length > 0) {
            houses.slice(0, 3).forEach(({ tid, bs, tObj }) => {
              if ((bs.holyShieldTurns || 0) > 0) {
                addLog(`🌟 【${tObj.name}】受聖光保護罩庇護，免疫了小男孩核爆！`);
                return;
              }
              bs.level = 0;
              Board3D.updateHouse(tid, 0, opp.color, true);
              Board3D.refreshTile(tid, opp.color, customTileImages[tid] || null, opp.name, 0);
              names.push(tObj.name);
            });
          } else {
            primes.slice(0, 2).forEach(({ tid, bs, tObj }) => {
              if ((bs.holyShieldTurns || 0) > 0) {
                addLog(`🌟 【${tObj.name}】受聖光保護罩庇護，免疫了小男孩核爆！`);
                return;
              }
              const reallyDestroyed = destroyPrimeTile ? destroyPrimeTile(tid, p.name, '☢️', '神話【小男孩】核爆') : false;
              names.push(reallyDestroyed ? `${tObj.name}(永久破壞)` : `${tObj.name}(🛡️裝甲碎裂倖免)`);
            });
          }
          if (SFX.explosion) SFX.explosion(); else SFX.alert();
          Board3D.shakeCamera(0.95, 0.5);
          pushBroadcast('☢️', `${p.name} 對 ${opp.name} 投下神話【小男孩】！`, names.length > 0 ? `【${names.join('、')}】建築全數夷為平地！` : '目標建築受聖光罩保護倖免！', 'loss');
          addLog(`☢️ ${p.name} 引爆小男孩轟炸 ${opp.name}：${names.join('、') || '全數受聖光罩保護'}！`);
          syncCloud();
          done();
        };

        if (p.isAI || devBotEnabled) { nukeRival(targetOpps[0]); return; }
        if (openPlayerPickerModal) {
          openPlayerPickerModal(
            '☢️ 【🔴神話】小男孩：選擇戰術核爆目標',
            '點擊下方玩家頭像小卡，夷平其最多 3 塊最高等級主圈建築（若無主圈房則永久炸毀最多 2 棟蛋黃房）！',
            targetOpps.map(x => x.opp),
            (chosenOpp) => {
              const entry = targetOpps.find(x => x.opp.id === (chosenOpp && chosenOpp.id)) || targetOpps[0];
              nukeRival(entry);
            },
            {
              ctaText: '☢️ 投彈核爆',
              timedSec: 25,
              onTimeout: () => nukeRival(targetOpps[0]),
              extraTagFn: (o) => {
                const ent = targetOpps.find(x => x.opp.id === o.id);
                if (!ent) return '';
                return `🏠${ent.houses.length}棟高樓｜👑${ent.primes.length}蛋黃`;
              }
            }
          );
        } else {
          nukeRival(targetOpps[0]);
        }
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
          const _blk40 = (typeof consumePlayerShield === 'function') ? consumePlayerShield(t) : { blocked: false };
          const dur = _blk40.blocked ? 1 : 2;
          if (_blk40.blocked) addLog(`🛡️ ${t.name} 消耗 1 次${_blk40.label}將凍結縮短為 1 回合（剩餘 ${_blk40.remaining} 次）！`);
          t.frozenTurns = Math.max(t.frozenTurns || 0, dur);
          SFX.alert();
          pushBroadcast('🧊', `${p.name} 簽發神話【資產凍結令】！`, `${t.name} 遭凍結 ${dur} 回合：禁收租、禁買地、禁蓋房、禁購物與打工！`, 'loss');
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
          if (typeof attachDeityWithRules === 'function') {
            attachDeityWithRules(p, def.id, { source: '請神符', isSummoned: true });
          } else {
            const curD = getPlayerDeity(p.id);
            if (curD) { curD.ownerId = null; curD.turns = 0; curD.tileId = pickSafeDeityTile(state.tiles, state.deities, state.players); }
            state.deities.push({ type: def.id, tileId: null, ownerId: p.id, turns: def.turns || 3, permanent: Boolean(def.permanent), ttl: 4, spreadCount: 0, isSummoned: true });
            Board3D.syncDeities(state.deities, state.players);
          }
          syncCloud();
          checkBankruptcy(p, done);
        };
        const summonDoubleBad = () => {
          const others = state.players.filter(o => o.id !== p.id && !o.bankrupt).sort(() => Math.random() - 0.5).slice(0, 2);
          const badPool = GAME_DATA.DEITIES.filter(x => x.isBad);
          const hits = [];
          others.forEach(o => {
            const badDef = badPool[Math.floor(Math.random() * badPool.length)];
            if (typeof attachDeityWithRules === 'function') {
              const res = attachDeityWithRules(o, badDef.id, { source: '請神符天降惡神', isSummoned: true, silentSummary: true });
              hits.push(`${o.name}(${res.tag || (badDef.icon + badDef.name)})`);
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
        const goodBtns = GAME_DATA.DEITIES.filter(x => !x.isBad && x.rarity !== 'epoch').map(d => ({
          text: `${d.icon} 請【${d.name}】上身`,
          cls: 'btn-gold',
          onClick: () => summonGood(d.id)
        }));
        goodBtns.push({ text: '💀 天降雙惡神（隨機砸 2 位對手）', cls: 'btn-danger', onClick: summonDoubleBad });
        openTimedModal('🧧 【🔴神話】請神符・天界降臨', '<p style="font-size:13.5px;">選擇恭請 1 位正面神明降臨附身自己，或對隨機 2 位對手降下惡神！</p>', goodBtns, 25, () => summonGood('wealth'));
        return;
      }
      case 42: { // 📊 v10.7.0 幣圈低倍長線合約（💎稀有：2x–4x 穩健 4-4-2 權重，波動 ±10%×槓桿，不穿倉！）
        if (p.cash < 100) {
          pushBroadcast('📊', `${p.name} 翊幣不足 100 翊幣`, '無法開設幣圈低倍長線合約！', 'info');
          addLog(`📊 ${p.name} 翊幣不足，無法開設低倍長線合約。`);
          done(); return;
        }
        const LONG_LEV_MAP = { 2: 38, 3: 34, 4: 30 };

        const settleLongTerm = (dir, lev, pct, margin, useCharm, voteMap) => {
          if (useCharm) consumeGambleCharm(p);
          let upVotes = 0, downVotes = 0;
          const voterLines = [];
          Object.entries(voteMap || {}).forEach(([pidStr, choice]) => {
            const vp = state.players[parseInt(pidStr, 10)];
            if (choice === 'up') upVotes++; else downVotes++;
            if (vp) voterLines.push(`${vp.name}:${choice === 'up' ? '📈牛市' : '📉熊市'}`);
          });

          const levScore = LONG_LEV_MAP[lev] != null ? LONG_LEV_MAP[lev] : 34;
          const totalVotes = upVotes + downVotes;
          const sameDirVotes = (dir === 'long') ? upVotes : downVotes;
          const voteScore = totalVotes > 0 ? Math.round((sameDirVotes / totalVotes) * 40) : 20;
          const isGamblerEv = Boolean(getPlayerDeity(p.id) && getPlayerDeity(p.id).type === 'gambler');
          const archProb42 = hasPrimeBuff(p.id, 'gamble_luck') ? 15 : 0;
          const deityProb42 = isGamblerEv ? 15 : (isUnluckyEv ? -10 : 0);
          const finalWinProb = useCharm ? 100 : Math.max(5, Math.min(95, levScore + voteScore + 10 + deityProb42 + archProb42));

          const rollPct = Number((Math.random() * 100).toFixed(1));
          const isWin = useCharm ? true : (rollPct < finalWinProb);
          const marketDir = isWin ? (dir === 'long' ? 'up' : 'down') : (dir === 'long' ? 'down' : 'up');
          const deityReasonTag42 = isGamblerEv ? '｜賭神+15%' : (isUnluckyEv ? '｜衰神-10%' : '');
          const archReasonTag42 = archProb42 ? '｜凱旋門+15%' : '';
          const marketReason = useCharm
            ? '🍀 賭神護符控盤 100%'
            : `長線 4-4-2 勝率 ${finalWinProb}%（槓桿+${levScore}%｜投票+${voteScore}%｜隨機+10%${deityReasonTag42}${archReasonTag42}），開盤 ${rollPct}%`;

          const dirLbl = dir === 'long' ? '📈 長線做多' : '📉 長線做空';
          const mktLbl = marketDir === 'up' ? '🐂 多頭慢牛 (+10%)' : '🐻 空頭緩跌 (-10%)';
          const basePnl = Math.max(50, Math.round(margin * 0.10 * lev));
          const gBonus = isWin ? ((hasPrimeBuff(p.id, 'gamble_luck') ? 700 : 0) + (isGamblerEv ? 600 : 0)) : 0;
          const finalAmt = isWin ? (basePnl + gBonus) : basePnl;

          if (isWin) {
            p.cash += finalAmt;
            SFX.fanfare();
            Board3D.spawnFloatingCash(p.id, finalAmt);
            const bNote = gBonus ? `（含賭博加成 +${fmt(gBonus)}）` : '';
            pushBroadcast('📊', `長線合約結算！${p.name}【${dirLbl} ${lev}x】穩健獲利 +${fmt(finalAmt)}！`, `${marketReason} ${bNote}`, 'gain', finalAmt);
            addLog(`📊 長線合約揭曉：${p.name} 秘密開【${dirLbl} ${lev}x・${pct}% (${fmt(margin)})】，${marketReason} → ${mktLbl}，穩賺 +${fmt(finalAmt)}${bNote}！`);
          } else {
            p.cash -= finalAmt;
            addToVault(finalAmt, true);
            SFX.pay();
            Board3D.spawnFloatingCash(p.id, -finalAmt);
            pushBroadcast('📊', `長線合約止損！${p.name}【${dirLbl} ${lev}x】回撤 -${fmt(finalAmt)}！`, `${marketReason}，虧損匯入聚富第！`, 'loss', -finalAmt);
            addLog(`📊 長線合約揭曉：${p.name} 秘密開【${dirLbl} ${lev}x・${pct}% (${fmt(margin)})】，${marketReason} → ${mktLbl}，止損 -${fmt(finalAmt)}！`);
          }
          renderHUD(); syncCloud();

          if (ctx.isSandbox || devBotEnabled) { checkBankruptcy(p, done); return; }

          const totV = Math.max(1, totalVotes);
          const upPct = Math.round((upVotes / totV) * 100);
          const revealHtml = `
            <div class="crypto-panel">
              <div class="kline-box"><canvas id="kline-settle-42" class="kline-canvas"></canvas></div>
              <div style="text-align:center;font-size:15px;font-weight:900;color:${isWin ? '#34d399' : '#f87171'};">
                ${isWin ? `🎉 ${p.name} 長線趨勢看準・穩賺 +${fmt(finalAmt)}！` : `📉 ${p.name} 長線止損・小幅虧損 -${fmt(finalAmt)}！`}
              </div>
              <div style="font-size:12.5px;line-height:1.6;background:rgba(15,23,42,0.65);padding:8px 10px;border-radius:9px;">
                <div>🔒 <strong>秘密合約揭曉</strong>：${p.name} 開了 <strong>${dirLbl}・${lev}x 槓桿</strong>（倉位 ${pct}% = ${fmt(margin)}）</div>
                <div>⚖️ <strong>4-4-2 穩健權重</strong>：槓桿 <strong>+${levScore}%</strong> ＋ 投票 <strong>+${voteScore}%</strong> ＋ 隨機 <strong>+10%</strong>${isGamblerEv ? ' ＋ 🎰賭神 <strong>+15%</strong>' : (isUnluckyEv ? ' ＋ 🌧️衰神 <strong>-10%</strong>' : '')}${archProb42 ? ' ＋ 👑凱旋門 <strong>+15%</strong>' : ''} ＝ <strong>${finalWinProb}%</strong></div>
                <div>📊 <strong>最終宏觀走勢</strong>：<strong>${mktLbl}</strong>（點數 ${rollPct}%）</div>
                <div>💵 <strong>${p.name} 結算後翊幣</strong>：<strong>${fmt(p.cash)}</strong></div>
              </div>
              <div>
                <div style="font-size:11.5px;color:var(--text-sub);margin-bottom:4px;">🗳️ 全場牛熊投票（${voterLines.join('｜') || '無其他投票者'}）</div>
                <div class="crypto-vote-bar">
                  <div class="crypto-vote-up" style="width:${Math.max(18, upPct)}%;">🐂 牛市 ${upVotes}</div>
                  <div class="crypto-vote-down" style="width:${Math.max(18, 100 - upPct)}%;">🐻 熊市 ${downVotes}</div>
                </div>
              </div>
            </div>`;
          openTimedModal('📢 幣圈低倍長線合約・全場公布', revealHtml, [{ text: '✅ 確認結算', cls: 'btn-gold', onClick: () => checkBankruptcy(p, done) }], 14, () => checkBankruptcy(p, done));
          if (window.GAME_EXTRAS && GAME_EXTRAS.mountKlineChart) {
            const klCfg42 = { symbol: `ETH/USDT ${lev}x`, mode: 'settle', basePrice: 3680, volatility: 0.016, dir, lev, pctMove: 0.10 * lev * 0.25, outcome: marketDir === 'up' ? 'bull' : 'bear', bannerText: isWin ? `📈 ${mktLbl}・穩賺 +${fmt(finalAmt)}` : `📉 ${mktLbl}・長線止損 -${fmt(finalAmt)}` };
            if (pushLiveViewAnim) pushLiveViewAnim({ kind: 'kline_settle', canvasId: 'kline-settle-42', cfg: klCfg42 });
            GAME_EXTRAS.mountKlineChart('kline-settle-42', {
              symbol: `ETH/USDT ${lev}x`,
              mode: 'settle',
              basePrice: 3680,
              volatility: 0.016,
              dir,
              lev,
              pctMove: 0.10 * lev * 0.25,
              outcome: marketDir === 'up' ? 'bull' : 'bear',
              bannerText: isWin ? `📈 ${mktLbl}・穩賺 +${fmt(finalAmt)}` : `📉 ${mktLbl}・長線止損 -${fmt(finalAmt)}`,
              onDone: () => { if (isWin) { if (SFX.klineMoon) SFX.klineMoon(); } else { if (SFX.klineCrash) SFX.klineCrash(); } }
            });
          }
        };

        const runLongVote = (dir, lev, pct, margin, useCharm) => {
          const others = state.players.filter(o => o.id !== p.id && !o.bankrupt);
          const aiVotes = {}, humanVoters = [];
          others.forEach(o => {
            if (o.isAI || ctx.isSandbox || devBotEnabled) aiVotes[o.id] = Math.random() < 0.55 ? 'up' : 'down';
            else humanVoters.push(o);
          });
          if (humanVoters.length === 0) { settleLongTerm(dir, lev, pct, margin, useCharm, aiVotes); return; }
          if (typeof Network !== 'undefined' && Network.isOnline && Network.isOnline() && typeof collectOnlineCryptoVotes === 'function') {
            collectOnlineCryptoVotes(p, humanVoters, aiVotes, (v) => settleLongTerm(dir, lev, pct, margin, useCharm, v), {
              title: '🗳️ 低倍長線合約・全場牛熊投票！',
              badge: `🔒 【${p.name}】已秘密建立低倍長線合約（方向與倉位保密中）`,
              prompt: '投票決定本波宏觀走勢是「多頭牛市」還是「空頭熊市」（佔 40% 權重）：',
              upLabel: '🐂 投「多頭牛市」(+10%)',
              downLabel: '🐻 投「空頭熊市」(-10%)'
            });
            return;
          }
          const votes = { ...aiVotes };
          let idx = 0;
          const nextV = () => {
            if (idx >= humanVoters.length) { settleLongTerm(dir, lev, pct, margin, useCharm, votes); return; }
            const voter = humanVoters[idx++];
            openTimedModal(
              `🗳️ 低倍長線牛熊投票：請【${voter.name}】表決`,
              `<div class="crypto-panel"><div class="crypto-secret-badge">🔒 ${p.name} 已秘密完成低倍長線開倉</div><p style="font-size:13.5px;margin:4px 0;">請 <strong>${voter.name}</strong> 投票決定宏觀牛熊走勢（佔 40% 權重）：</p></div>`,
              [
                { text: '🐂 投「多頭牛市」(+10%)', cls: 'btn-success', onClick: () => { votes[voter.id] = 'up'; nextV(); } },
                { text: '🐻 投「空頭熊市」(-10%)', cls: 'btn-danger', onClick: () => { votes[voter.id] = 'down'; nextV(); } }
              ],
              15,
              () => { votes[voter.id] = Math.random() < 0.5 ? 'up' : 'down'; nextV(); }
            );
          };
          nextV();
        };

        if (p.isAI || devBotEnabled || ctx.isSandbox) {
          if (p.cash < 800) { done(); return; }
          const d = Math.random() < 0.6 ? 'long' : 'short';
          const lv = 2 + Math.floor(Math.random() * 3);
          const pc = 30 + Math.floor(Math.random() * 4) * 10;
          runLongVote(d, lv, pc, Math.max(100, Math.round(p.cash * pc / 100)), hasGambleCharm(p));
          return;
        }

        let pickedDir = 'long', pickedLev = 2, pickedPct = 40;
        const hasC = hasGambleCharm(p);
        const openHtml = `
          <div class="crypto-panel">
            <div class="kline-box"><canvas id="kline-open-42" class="kline-canvas"></canvas></div>
            <div class="crypto-secret-badge">🔒 穩健長線秘密開單（僅你可見）：2x–4x 槓桿不穿倉，即時預覽止盈＆止損線！</div>
            <div class="crypto-dir-row">
              <button type="button" id="cf2-long" class="crypto-dir-btn active-long">📈 長線做多（看牛）</button>
              <button type="button" id="cf2-short" class="crypto-dir-btn">📉 長線做空（看熊）</button>
            </div>
            <div class="crypto-slider-box">
              <div class="crypto-slider-head"><span>⚡ 低倍槓桿（2x – 4x）</span><strong id="cf2-lev-lbl" style="color:#facc15;">2x 槓桿 (±20%)</strong></div>
              <input id="cf2-lev-range" class="crypto-range" type="range" min="2" max="4" step="1" value="2" />
            </div>
            <div class="crypto-slider-box">
              <div class="crypto-slider-head"><span>💰 倉位比例（翊幣 ${fmt(p.cash)}）</span><strong id="cf2-pct-lbl" style="color:#38bdf8;">40%</strong></div>
              <input id="cf2-pct-range" class="crypto-range" type="range" min="10" max="100" step="5" value="40" />
            </div>
            <div class="crypto-preview-grid">
              <div class="crypto-preview-item win"><div>猜對穩健淨賺</div><strong id="cf2-win">+0 翊幣</strong></div>
              <div class="crypto-preview-item lose"><div>猜錯溫和止損</div><strong id="cf2-lose">-0 翊幣</strong></div>
            </div>
            <div id="cf2-note" style="font-size:11.5px;color:#86efac;text-align:center;">⚖️ 4-4-2 穩健權重：2x 槓桿分 +38%（50/50投票勝率 68%）</div>
          </div>`;

        const goOpen = (useC = false) => {
          const m = Math.max(100, Math.min(p.cash, Math.round(p.cash * pickedPct / 100)));
          runLongVote(pickedDir, pickedLev, pickedPct, m, useC);
        };
        const btns = [
          { text: '🚀 確認秘密開倉！', cls: 'btn-gold', onClick: () => goOpen(false) },
          { text: '🚶 不開單（放棄）', cls: 'btn-outline', onClick: () => { addLog(`📊 ${p.name} 放棄低倍長線合約。`); done(); } }
        ];
        if (hasC) btns.splice(1, 0, { text: '🍀 賭神護符必勝開倉', cls: 'btn-primary', onClick: () => goOpen(true) });
        openTimedModal(`📊 幣圈低倍長線合約・秘密開倉（僅 ${p.name} 可見）`, openHtml, btns, 30, () => done());

        const upd2 = () => {
          const m = Math.max(100, Math.min(p.cash, Math.round(p.cash * pickedPct / 100)));
          const pnl = Math.max(50, Math.round(m * 0.10 * pickedLev));
          const roi = pickedLev * 10;
          const ls = LONG_LEV_MAP[pickedLev] || 34;
          const elL = document.getElementById('cf2-lev-lbl'), elP = document.getElementById('cf2-pct-lbl');
          const elW = document.getElementById('cf2-win'), elLo = document.getElementById('cf2-lose'), elN = document.getElementById('cf2-note');
          if (elL) elL.textContent = `${pickedLev}x 槓桿（±${roi}%）`;
          if (elP) elP.textContent = `${pickedPct}%（${fmt(m)}）`;
          if (elW) elW.textContent = `+${fmt(pnl)} (+${roi}%)`;
          if (elLo) elLo.textContent = `-${fmt(pnl)} (-${roi}%)`;
          if (elN) elN.textContent = `⚖️ 4-4-2 穩健權重：${pickedLev}x 槓桿分 +${ls}%（50/50投票勝率 ${ls + 30}%），絕不穿倉！`;
        };
        const bL = document.getElementById('cf2-long'), bS = document.getElementById('cf2-short');
        const rL = document.getElementById('cf2-lev-range'), rP = document.getElementById('cf2-pct-range');
        const kl42 = (!ctx.isSandbox && window.GAME_EXTRAS && GAME_EXTRAS.mountKlineChart)
          ? GAME_EXTRAS.mountKlineChart('kline-open-42', { symbol: 'ETH/USDT (長線)', mode: 'live', basePrice: 3680, volatility: 0.015, dir: pickedDir, lev: pickedLev })
          : null;
        if (bL && bS) {
          bL.onclick = () => { SFX.click(); pickedDir = 'long'; bL.className = 'crypto-dir-btn active-long'; bS.className = 'crypto-dir-btn'; if (kl42) kl42.update({ dir: pickedDir, lev: pickedLev }); };
          bS.onclick = () => { SFX.click(); pickedDir = 'short'; bS.className = 'crypto-dir-btn active-short'; bL.className = 'crypto-dir-btn'; if (kl42) kl42.update({ dir: pickedDir, lev: pickedLev }); };
        }
        if (rL) rL.oninput = (e) => { pickedLev = parseInt(e.target.value, 10) || 2; upd2(); if (kl42) kl42.update({ dir: pickedDir, lev: pickedLev }); };
        if (rP) rP.oninput = (e) => { pickedPct = parseInt(e.target.value, 10) || 40; upd2(); };
        upd2();
        return;
      }

      case 43: { // 🐶 v10.7.0 土狗幣合約（💜史詩：極端暴漲 +200%／歸零 -95% ＋ 全場喊單拉盤跟投 500 翊幣 vs 砸盤分紅 400 翊幣！）
        if (p.cash < 100) {
          pushBroadcast('🐶', `${p.name} 翊幣不足 100 翊幣`, '無法參與本次土狗幣合約狂潮！', 'info');
          addLog(`🐶 ${p.name} 翊幣不足，錯過土狗幣狂潮。`);
          done(); return;
        }

        const settleMemeCoin = (dir, pct, margin, useCharm, voteMap) => {
          if (useCharm) consumeGambleCharm(p);
          let pumpVotes = 0, dumpVotes = 0;
          const pumpers = [], dumpers = [];
          Object.entries(voteMap || {}).forEach(([pidStr, choice]) => {
            const vp = state.players[parseInt(pidStr, 10)];
            if (!vp || vp.bankrupt) return;
            if (choice === 'up') { pumpVotes++; pumpers.push(vp); }
            else { dumpVotes++; dumpers.push(vp); }
          });

          const totalV = pumpVotes + dumpVotes;
          // 基礎起飛率 25% + 群體喊單占比 × 50%（全喊單最高 75%，全砸盤最低 25%）
          let moonProb = totalV > 0 ? Math.round(25 + (pumpVotes / totalV) * 50) : 50;
          const isGamblerEv = Boolean(getPlayerDeity(p.id) && getPlayerDeity(p.id).type === 'gambler');
          if (isGamblerEv) {
            moonProb = dir === 'long' ? Math.min(92, moonProb + 15) : Math.max(8, moonProb - 15);
          } else if (isUnluckyEv) {
            moonProb = dir === 'long' ? Math.max(10, moonProb - 10) : Math.min(90, moonProb + 10);
          }
          if (hasPrimeBuff(p.id, 'gamble_luck')) {
            moonProb = dir === 'long' ? Math.min(95, moonProb + 15) : Math.max(5, moonProb - 15);
          }

          const roll = Number((Math.random() * 100).toFixed(1));
          const isMoon = useCharm ? (dir === 'long') : (roll < moonProb);
          const isWin = (dir === 'long' && isMoon) || (dir === 'short' && !isMoon);
          const gBonus = isWin ? ((hasPrimeBuff(p.id, 'gamble_luck') ? 700 : 0) + (isGamblerEv ? 600 : 0)) : 0;

          // 觸發者損益：起飛（做多 +200% / 做空 -120% 穿倉）；歸零（做空 +150% / 做多 -95%）
          let delta = 0;
          if (isMoon) {
            delta = dir === 'long' ? (Math.round(margin * 1.4) + gBonus) : -Math.round(margin * 1.2);
          } else {
            delta = dir === 'short' ? (Math.round(margin * 1.2) + gBonus) : -Math.round(margin * 0.95);
          }
          p.cash += delta;
          if (delta < 0) addToVault(Math.abs(delta), true);
          Board3D.spawnFloatingCash(p.id, delta);

          // 全場參與者共玩結算！
          const crowdSummary = [];
          const outcomeResults43 = {};
          if (isMoon) {
            pumpers.forEach(vp => {
              if (vp.cash >= 500) {
                vp.cash += 750;
                Board3D.spawnFloatingCash(vp.id, 750);
                crowdSummary.push(`🚀${vp.name}(+750 翊幣)`);
                outcomeResults43[vp.id] = { choiceLabel: '🚀 喊單拉盤跟投', delta: 750, note: '土狗起飛跟投大賺！', afterCash: vp.cash };
              } else {
                vp.cash += 200;
                Board3D.spawnFloatingCash(vp.id, 200);
                crowdSummary.push(`🚀${vp.name}(喊單+200 翊幣)`);
                outcomeResults43[vp.id] = { choiceLabel: '🚀 喊單拉盤', delta: 200, note: '現金未滿 500 改領喊單分紅！', afterCash: vp.cash };
              }
            });
            dumpers.forEach(vp => {
              crowdSummary.push(`📉${vp.name}(砸盤失敗)`);
              outcomeResults43[vp.id] = { choiceLabel: '📉 倒貨砸盤', delta: 0, note: '未能阻止起飛，本次無收益', afterCash: vp.cash };
            });
          } else {
            pumpers.forEach(vp => {
              const loseStake = Math.min(500, Math.max(0, vp.cash));
              if (loseStake > 0) {
                vp.cash -= loseStake;
                addToVault(loseStake, false);
                Board3D.spawnFloatingCash(vp.id, -loseStake);
                crowdSummary.push(`🚀${vp.name}(被埋-${fmt(loseStake)})`);
                outcomeResults43[vp.id] = { choiceLabel: '🚀 喊單拉盤跟投', delta: -loseStake, note: '土狗歸零跟投資金被埋進聚富第！', afterCash: vp.cash };
              } else {
                crowdSummary.push(`🚀${vp.name}(喊單落空)`);
                outcomeResults43[vp.id] = { choiceLabel: '🚀 喊單拉盤', delta: 0, note: '土狗歸零（身上無跟投本金可扣）', afterCash: vp.cash };
              }
            });
            dumpers.forEach(vp => {
              vp.cash += 400;
              Board3D.spawnFloatingCash(vp.id, 400);
              crowdSummary.push(`📉${vp.name}(砸盤+400 翊幣)`);
              outcomeResults43[vp.id] = { choiceLabel: '📉 倒貨砸盤', delta: 400, note: '成功砸盤領取分紅！', afterCash: vp.cash };
            });
          }

          if (isWin) SFX.fanfare(); else SFX.alert();
          const dirLbl = dir === 'long' ? '🚀 衝土狗做多' : '📉 空土狗砸盤';
          const outcomeLbl = isMoon ? '🚀 百倍土狗起飛 (+140%)' : '💀 土狗項目歸零 (-95%)';
          if (!ctx.isSandbox) {
            state.cryptoOutcome = {
              id: 'co43_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
              eventId: 43,
              icon: '🐶',
              title: '🐶 土狗幣合約・開盤結算通知',
              headline: outcomeLbl,
              headlineTone: isMoon ? 'gain' : 'loss',
              triggerId: p.id,
              triggerName: p.name,
              triggerActorUid: (typeof Network !== 'undefined' && Network.getUid) ? Network.getUid() : '',
              triggerSummary: `${p.name}【${dirLbl} ${pct}%】${delta >= 0 ? '狂賺 +' + fmt(delta) : '慘虧 -' + fmt(Math.abs(delta))}（起飛率 ${moonProb}%｜${pumpVotes}拉盤 vs ${dumpVotes}砸盤）`,
              crowdLines: crowdSummary,
              results: outcomeResults43,
              ts: Date.now()
            };
          }
          const crowdNote43 = crowdSummary.length > 0 ? `｜戰況：${crowdSummary.join('、')}` : '';
          pushBroadcast('🐶', `土狗幣開盤！${outcomeLbl}`, `${p.name}【${dirLbl}】${delta >= 0 ? '狂賺 +' + fmt(delta) : '慘虧 -' + fmt(Math.abs(delta))}${crowdNote43}`, delta >= 0 ? 'gain' : 'loss', delta);
          addLog(`🐶 土狗幣揭曉：${p.name} 秘密【${dirLbl} ${pct}% (${fmt(margin)})】，${pumpVotes}人拉盤 vs ${dumpVotes}人砸盤（起飛率 ${moonProb}%）→ ${outcomeLbl}，損益 ${delta >= 0 ? '+' : '-'}${fmt(Math.abs(delta))}${crowdNote43}！`);
          renderHUD(); syncCloud();

          if (ctx.isSandbox || devBotEnabled) { checkBankruptcy(p, done); return; }

          const totV = Math.max(1, totalV);
          const upPct = Math.round((pumpVotes / totV) * 100);
          const myPnl43Html = renderMyCryptoBadge(outcomeResults43, p.id);
          const revealHtml = `
            <div class="crypto-panel">
              <div class="kline-box"><canvas id="kline-settle-43" class="kline-canvas"></canvas></div>
              ${myPnl43Html}
              <div style="text-align:center;font-size:15px;font-weight:900;color:${isMoon ? '#34d399' : '#f87171'};">${outcomeLbl}</div>
              <div style="font-size:12.5px;line-height:1.6;background:rgba(15,23,42,0.65);padding:8px 10px;border-radius:9px;">
                <div>🔒 <strong>${p.name} 秘密合約</strong>：${dirLbl}・倉位 ${pct}%（${fmt(margin)}）</div>
                <div>💰 <strong>${p.name} 最終損益</strong>：<strong style="color:${delta >= 0 ? '#34d399' : '#f87171'};">${delta >= 0 ? '+' + fmt(delta) : '-' + fmt(Math.abs(delta))}</strong>（結餘 ${fmt(p.cash)}）</div>
                <div>📊 <strong>群體 FOMO 起飛率</strong>：${moonProb}%（開盤點數 ${roll}%）</div>
                <div>👥 <strong>全場跟單／砸盤戰況</strong>：${crowdSummary.join('｜') || '無其他參與者'}</div>
              </div>
              <div class="crypto-vote-bar">
                <div class="crypto-vote-up" style="width:${Math.max(18, upPct)}%;">🚀 拉盤 ${pumpVotes}</div>
                <div class="crypto-vote-down" style="width:${Math.max(18, 100 - upPct)}%;">📉 砸盤 ${dumpVotes}</div>
              </div>
            </div>`;
          openTimedModal('🐶 土狗幣合約・全場瘋狂開盤', revealHtml, [{ text: '✅ 確認結算', cls: 'btn-gold', onClick: () => checkBankruptcy(p, done) }], 14, () => checkBankruptcy(p, done));
          if (window.GAME_EXTRAS && GAME_EXTRAS.mountKlineChart) {
            const klCfg43 = { symbol: 'DOGE999/USDT', mode: 'settle', basePrice: 0.042, volatility: 0.06, dir, lev: 8, outcome: isMoon ? 'moon' : 'rug', bannerText: isMoon ? '🚀 百倍土狗沖天起飛 (+140%)！' : '💀 土狗項目原地歸零 (-95%)！' };
            if (pushLiveViewAnim) pushLiveViewAnim({ kind: 'kline_settle', canvasId: 'kline-settle-43', cfg: klCfg43 });
            GAME_EXTRAS.mountKlineChart('kline-settle-43', {
              symbol: 'DOGE999/USDT',
              mode: 'settle',
              basePrice: 0.042,
              volatility: 0.06,
              dir,
              lev: 8,
              outcome: isMoon ? 'moon' : 'rug',
              bannerText: isMoon ? '🚀 百倍土狗沖天起飛 (+140%)！' : '💀 土狗項目原地歸零 (-95%)！',
              onDone: () => { if (isMoon) { if (SFX.klineMoon) SFX.klineMoon(); } else { if (SFX.klineCrash) SFX.klineCrash(); Board3D.shakeCamera(0.65, 0.30); } }
            });
          }
        };

        const runMemeVote = (dir, pct, margin, useCharm) => {
          const others = state.players.filter(o => o.id !== p.id && !o.bankrupt);
          const aiVotes = {}, humanVoters = [];
          others.forEach(o => {
            if (o.isAI || ctx.isSandbox || devBotEnabled) aiVotes[o.id] = Math.random() < 0.5 ? 'up' : 'down';
            else humanVoters.push(o);
          });
          if (humanVoters.length === 0) { settleMemeCoin(dir, pct, margin, useCharm, aiVotes); return; }
          if (typeof Network !== 'undefined' && Network.isOnline && Network.isOnline() && typeof collectOnlineCryptoVotes === 'function') {
            collectOnlineCryptoVotes(p, humanVoters, aiVotes, (v) => settleMemeCoin(dir, pct, margin, useCharm, v), {
              title: '🐶 土狗幣全場表決：拉盤跟單 or 砸盤空投！',
              badge: `🔒 【${p.name}】已秘密開土狗幣合約（多空保密中）`,
              prompt: '選「🚀 喊單拉盤」順手跟投 500 翊幣（起飛爽賺 +750 翊幣，歸零賠 500 翊幣）；選「📉 倒貨砸盤」拉低起飛率，歸零分紅 +400 翊幣！',
              upLabel: '🚀 喊單拉盤（跟投 500 翊幣）',
              downLabel: '📉 倒貨砸盤（歸零賺 400 翊幣）'
            });
            return;
          }
          const votes = { ...aiVotes };
          let idx = 0;
          const nextV = () => {
            if (idx >= humanVoters.length) { settleMemeCoin(dir, pct, margin, useCharm, votes); return; }
            const voter = humanVoters[idx++];
            openTimedModal(
              `🐶 土狗幣全場表決：請【${voter.name}】站隊`,
              `<div class="crypto-panel"><div class="crypto-secret-badge">🔒 ${p.name} 已秘密開土狗幣合約（多空保密）</div><p style="font-size:13px;margin:4px 0;"><strong>${voter.name}</strong>：要喊單拉盤跟投 500 翊幣（起飛賺 +750 翊幣），還是趁機倒貨砸盤（歸零賺 +400 翊幣）？</p></div>`,
              [
                { text: '🚀 喊單拉盤（跟投 500 翊幣）', cls: 'btn-success', onClick: () => { votes[voter.id] = 'up'; nextV(); } },
                { text: '📉 倒貨砸盤（歸零 +400 翊幣）', cls: 'btn-danger', onClick: () => { votes[voter.id] = 'down'; nextV(); } }
              ],
              15,
              () => { votes[voter.id] = Math.random() < 0.5 ? 'up' : 'down'; nextV(); }
            );
          };
          nextV();
        };

        if (p.isAI || devBotEnabled || ctx.isSandbox) {
          if (p.cash < 800) { done(); return; }
          const d = Math.random() < 0.5 ? 'long' : 'short';
          const pc = 20 + Math.floor(Math.random() * 4) * 10;
          runMemeVote(d, pc, Math.max(100, Math.round(p.cash * pc / 100)), hasGambleCharm(p));
          return;
        }

        let pickedDir = 'long', pickedPct = 30;
        const hasC = hasGambleCharm(p);
        const openHtml = `
          <div class="crypto-panel">
            <div class="kline-box"><canvas id="kline-open-43" class="kline-canvas"></canvas></div>
            <div class="crypto-secret-badge">🔒 土狗幣極端波動（僅你可見）：開倉後全場玩家可跟著喊單拉盤或砸盤！</div>
            <div class="crypto-dir-row">
              <button type="button" id="cf3-long" class="crypto-dir-btn active-long">🚀 衝土狗做多 (+140% / -95%)</button>
              <button type="button" id="cf3-short" class="crypto-dir-btn">📉 空土狗做空 (+120% / -120%)</button>
            </div>
            <div class="crypto-slider-box">
              <div class="crypto-slider-head"><span>💰 投入倉位（翊幣 ${fmt(p.cash)}）</span><strong id="cf3-pct-lbl" style="color:#38bdf8;">30%</strong></div>
              <input id="cf3-pct-range" class="crypto-range" type="range" min="10" max="100" step="5" value="30" />
            </div>
            <div class="crypto-preview-grid">
              <div class="crypto-preview-item win"><div>猜對暴富淨賺</div><strong id="cf3-win">+0 翊幣</strong></div>
              <div class="crypto-preview-item lose"><div>猜錯慘烈虧損</div><strong id="cf3-lose">-0 翊幣</strong></div>
            </div>
            <div id="cf3-note" style="font-size:11.5px;color:#fde047;text-align:center;">全場喊單越多起飛率越高（25%～75%）；做空遇起飛將 -120% 穿倉！</div>
          </div>`;

        const goMeme = (useC = false) => {
          const m = Math.max(100, Math.min(p.cash, Math.round(p.cash * pickedPct / 100)));
          runMemeVote(pickedDir, pickedPct, m, useC);
        };
        const btns = [
          { text: '🐶 確認秘密開土狗單！', cls: 'btn-gold', onClick: () => goMeme(false) },
          { text: '🚶 觀望不衝', cls: 'btn-outline', onClick: () => { addLog(`🐶 ${p.name} 放棄土狗幣合約。`); done(); } }
        ];
        if (hasC) btns.splice(1, 0, { text: '🍀 賭神護符必勝衝土狗', cls: 'btn-primary', onClick: () => goMeme(true) });
        openTimedModal(`🐶 土狗幣合約・秘密開倉（僅 ${p.name} 可見）`, openHtml, btns, 30, () => done());

        const upd3 = () => {
          const m = Math.max(100, Math.min(p.cash, Math.round(p.cash * pickedPct / 100)));
          const w = pickedDir === 'long' ? Math.round(m * 1.4) : Math.round(m * 1.2);
          const l = pickedDir === 'long' ? Math.round(m * 0.95) : Math.round(m * 1.2);
          const elP = document.getElementById('cf3-pct-lbl'), elW = document.getElementById('cf3-win'), elL = document.getElementById('cf3-lose');
          if (elP) elP.textContent = `${pickedPct}%（${fmt(m)}）`;
          if (elW) elW.textContent = `+${fmt(w)} (${pickedDir === 'long' ? '+140%' : '+120%'})`;
          if (elL) elL.textContent = `-${fmt(l)} (${pickedDir === 'long' ? '-95%' : '-120%'})`;
        };
        const bL3 = document.getElementById('cf3-long'), bS3 = document.getElementById('cf3-short'), rP3 = document.getElementById('cf3-pct-range');
        const kl43 = (!ctx.isSandbox && window.GAME_EXTRAS && GAME_EXTRAS.mountKlineChart)
          ? GAME_EXTRAS.mountKlineChart('kline-open-43', { symbol: 'DOGE999/USDT', mode: 'live', basePrice: 0.042, volatility: 0.055, dir: pickedDir, lev: 8 })
          : null;
        if (bL3 && bS3) {
          bL3.onclick = () => { SFX.click(); pickedDir = 'long'; bL3.className = 'crypto-dir-btn active-long'; bS3.className = 'crypto-dir-btn'; upd3(); if (kl43) kl43.update({ dir: pickedDir }); };
          bS3.onclick = () => { SFX.click(); pickedDir = 'short'; bS3.className = 'crypto-dir-btn active-short'; bL3.className = 'crypto-dir-btn'; upd3(); if (kl43) kl43.update({ dir: pickedDir }); };
        }
        if (rP3) rP3.oninput = (e) => { pickedPct = parseInt(e.target.value, 10) || 30; upd3(); };
        upd3();
        return;
      }

      case 44: { // 🦁 v14.5.0 貔貅盤 2.0（四方心理博弈）：追多吃肉 vs 大膽做空 vs 實名舉報（按舉報人數算成功率＋被扁步數扣減＋重獎）vs 吃瓜觀眾！
        const others = state.players.filter(o => o.id !== p.id && !o.bankrupt);
        if (others.length === 0) {
          p.cash += 800; Board3D.spawnFloatingCash(p.id, 800);
          done(); return;
        }

        const settleHoneypot = async (voteMap) => {
          const setupCost = 800;
          p.cash -= setupCost;
          addToVault(setupCost, true);
          Board3D.spawnFloatingCash(p.id, -setupCost);

          const longs = [], shorts = [], reporters = [], watchers = [];
          Object.entries(voteMap || {}).forEach(([pidStr, choice]) => {
            const vp = state.players[parseInt(pidStr, 10)];
            if (!vp || vp.bankrupt || vp.id === p.id) return;
            if (choice === 'long') longs.push(vp);
            else if (choice === 'short') shorts.push(vp);
            else if (choice === 'report') reporters.push(vp);
            else watchers.push(vp);
          });

          const activeN = longs.length + shorts.length + reporters.length;
          if (activeN === 0) {
            p.cash += 400;
            Board3D.spawnFloatingCash(p.id, 400);
            SFX.coin();
            const watchRes44 = {};
            watchers.forEach(vp => {
              watchRes44[vp.id] = { choiceLabel: '🍉 吃瓜觀望', delta: 0, note: '全場皆吃瓜，莊家流局退半宣發費', afterCash: vp.cash };
            });
            if (!ctx.isSandbox) {
              state.cryptoOutcome = {
                id: 'co44_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
                eventId: 44,
                icon: '🍉',
                title: '🦁 貔貅盤・開盤結算通知',
                headline: '🍉 全場吃瓜・貔貅盤流局！',
                headlineTone: 'info',
                triggerId: p.id,
                triggerName: p.name,
                triggerActorUid: (typeof Network !== 'undefined' && Network.getUid) ? Network.getUid() : '',
                triggerSummary: `${p.name} 設局無人上鉤，退還一半宣發費（淨虧 400 翊幣）`,
                crowdLines: watchers.map(vp => `🍉${vp.name}(吃瓜+0)`),
                results: watchRes44,
                ts: Date.now()
              };
            }
            pushBroadcast('🍉', `貔貅盤流局！全場都是吃瓜觀眾！`, `${p.name} 設局無人上鉤，退還一半宣發費 +400 翊幣（淨虧 400）！`, 'info', 400);
            addLog(`🍉 ${p.name} 設貔貅盤但全員吃瓜無人參與，退半宣發費 400 翊幣！`);
            renderHUD(); syncCloud();
            checkBankruptcy(p, done);
            return;
          }

          const reportCnt = reporters.length;
          const bustProb = reportCnt > 0
            ? Math.min(0.95, reportCnt * 0.30 + (reportCnt / activeN) * 0.35)
            : 0;
          const bustPct = Math.round(bustProb * 100);
          const busted = reportCnt > 0 && (Math.random() < bustProb);
          const lines = [];
          const outcomeResults44 = {};
          const reporterBeatNoteMap = {};

          // 🤕 實名舉報會被莊家／多軍圍扁：下回步數 -2（≥2 多軍群毆則 -3 步；有計次護盾可擋下並消耗 1 次！）
          const beatPen = longs.length >= 2 ? 3 : 2;
          const beatNotes = [];
          reporters.forEach(vp => {
            const blkBeat = (typeof consumePlayerShield === 'function') ? consumePlayerShield(vp) : { blocked: false };
            if (blkBeat.blocked) {
              beatNotes.push(`🛡️${vp.name}(${blkBeat.label}擋下圍扁・剩${blkBeat.remaining}次)`);
              reporterBeatNoteMap[vp.id] = `🛡️ ${blkBeat.label}擋下圍扁`;
            } else {
              vp.stepPenaltyNext = Math.min(4, (vp.stepPenaltyNext || 0) + beatPen);
              beatNotes.push(`🤕${vp.name}(實名遭扁下回-${beatPen}步)`);
              reporterBeatNoteMap[vp.id] = `🤕 實名遭圍扁下回 -${beatPen} 步`;
            }
          });

          let summaryHeadline44 = '';
          let triggerSummary44 = '';
          if (busted) {
            const fine = 1500;
            p.cash -= fine;
            addToVault(fine, true);
            Board3D.spawnFloatingCash(p.id, -fine);

            const bountyEach = Math.round(900 + 600 / Math.max(1, reportCnt));
            reporters.forEach(vp => {
              vp.cash += bountyEach;
              Board3D.spawnFloatingCash(vp.id, bountyEach);
              lines.push(`🚔${vp.name}(舉報獎金+${fmt(bountyEach)})`);
              outcomeResults44[vp.id] = { choiceLabel: '🚔 實名舉報', delta: bountyEach, note: `抄家成功領檢舉獎金（${reporterBeatNoteMap[vp.id] || ''}）`, afterCash: vp.cash };
            });
            shorts.forEach(vp => {
              vp.cash += 1100;
              Board3D.spawnFloatingCash(vp.id, 1100);
              lines.push(`📉${vp.name}(做空大賺+1,100)`);
              outcomeResults44[vp.id] = { choiceLabel: '📉 做空貔貅', delta: 1100, note: '莊家遭抄家停牌，空軍暴賺！', afterCash: vp.cash };
            });
            longs.forEach(vp => {
              const loss = Math.min(1200, Math.max(400, Math.round(Math.max(0, vp.cash) * 0.10)));
              vp.cash -= loss;
              addToVault(loss, true);
              Board3D.spawnFloatingCash(vp.id, -loss);
              lines.push(`🚀${vp.name}(追多踩雷-${fmt(loss)})`);
              outcomeResults44[vp.id] = { choiceLabel: '🚀 追多衝盤', delta: -loss, note: '盤口遭查封停牌，追多踩雷虧損！', afterCash: vp.cash };
            });
            watchers.forEach(vp => {
              lines.push(`🍉${vp.name}(吃瓜+0)`);
              outcomeResults44[vp.id] = { choiceLabel: '🍉 吃瓜觀望', delta: 0, note: '安全吃瓜看戲，無盈虧', afterCash: vp.cash };
            });

            summaryHeadline44 = `🚔 鏈上警察抄家！莊家 ${p.name} 入獄！`;
            triggerSummary44 = `實名舉報 ${reportCnt}/${activeN} 人（抄家率 ${bustPct}%）成功，莊家罰 -1,500 並進小黑屋 1 回`;
            SFX.alert();
            pushBroadcast('🚔', `貔貅盤被抄家！莊家 ${p.name} 鋃鐺入獄！`, `實名舉報 ${reportCnt}/${activeN} 人（抄家率 ${bustPct}%）成功！罰莊家 -1,500 並進小黑屋 1 回；${lines.join('、')}`, 'loss', -fine);
            addLog(`🚔 ${p.name} 的貔貅盤被抄家（${reportCnt}/${activeN} 舉報=${bustPct}%），罰 1,500 並進小黑屋 1 回！${lines.join('｜')}`);
            if (!ctx.isSandbox) {
              await sendToJail(p);
              if (p.inJail > 0) p.inJail = 1;
            }
          } else {
            let dealerGain = 0;
            if (shorts.length > 0) {
              let shortPool = 0;
              shorts.forEach(vp => {
                const cut = Math.min(1600, Math.max(600, Math.round(Math.max(0, vp.cash) * 0.12)));
                vp.cash -= cut;
                shortPool += cut;
                Board3D.spawnFloatingCash(vp.id, -cut);
                lines.push(`📉${vp.name}(軋空爆倉-${fmt(cut)})`);
                outcomeResults44[vp.id] = { choiceLabel: '📉 做空貔貅', delta: -cut, note: '莊家暴力拉盤軋空爆倉！', afterCash: vp.cash };
              });
              longs.forEach(vp => {
                vp.cash += 850;
                Board3D.spawnFloatingCash(vp.id, 850);
                lines.push(`🚀${vp.name}(追多吃肉+850)`);
                outcomeResults44[vp.id] = { choiceLabel: '🚀 追多衝盤', delta: 850, note: '與莊家聯手軋爆空軍吃肉！', afterCash: vp.cash };
              });
              dealerGain = Math.max(1000, Math.round(shortPool * 0.65));
            } else {
              longs.forEach(vp => {
                const cut = Math.min(1500, Math.max(500, Math.round(Math.max(0, vp.cash) * 0.12)));
                vp.cash -= cut;
                dealerGain += cut;
                Board3D.spawnFloatingCash(vp.id, -cut);
                lines.push(`🚀${vp.name}(關門割韭-${fmt(cut)})`);
                outcomeResults44[vp.id] = { choiceLabel: '🚀 追多衝盤', delta: -cut, note: '無空軍可軋，莊家關門放狗割韭菜！', afterCash: vp.cash };
              });
              if (dealerGain === 0 && reporters.length > 0) {
                dealerGain = 900;
              }
            }
            reporters.forEach(vp => {
              lines.push(`🚔${vp.name}(舉報落空)`);
              outcomeResults44[vp.id] = { choiceLabel: '🚔 實名舉報', delta: 0, note: `舉報未命中（${reporterBeatNoteMap[vp.id] || ''}）`, afterCash: vp.cash };
            });
            watchers.forEach(vp => {
              lines.push(`🍉${vp.name}(吃瓜+0)`);
              outcomeResults44[vp.id] = { choiceLabel: '🍉 吃瓜觀望', delta: 0, note: '明哲保身吃瓜觀望，無盈虧', afterCash: vp.cash };
            });

            if (dealerGain > 0) {
              p.cash += dealerGain;
              Board3D.spawnFloatingCash(p.id, dealerGain);
            }
            SFX.fanfare();
            const modeNote = shorts.length > 0 ? '空軍遭軋爆，多軍與莊家分食吃肉' : '無空軍可軋，莊家關門放狗割爆多軍';
            summaryHeadline44 = `🦁 貔貅盤收網！${shorts.length > 0 ? '空軍爆倉・多軍吃肉！' : '關門放狗割韭菜！'}`;
            triggerSummary44 = `莊家 ${p.name} 進帳 +${fmt(dealerGain)}（${modeNote}｜舉報 ${reportCnt}/${activeN} 未命中）`;
            pushBroadcast('🦁', `貔貅盤暴拉收網！莊家 ${p.name} 進帳 +${fmt(dealerGain)}！`, `${modeNote}｜${lines.join('、')}`, 'gain', dealerGain);
            addLog(`🦁 ${p.name} 的貔貅盤收割成功（+${fmt(dealerGain)}｜抄家率 ${bustPct}% 未中）：${lines.join('｜')}`);
          }
          if (!ctx.isSandbox) {
            state.cryptoOutcome = {
              id: 'co44_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
              eventId: 44,
              icon: busted ? '🚔' : '🦁',
              title: '🦁 貔貅盤・四方博弈結算通知',
              headline: summaryHeadline44,
              headlineTone: busted ? 'loss' : 'gain',
              triggerId: p.id,
              triggerName: p.name,
              triggerActorUid: (typeof Network !== 'undefined' && Network.getUid) ? Network.getUid() : '',
              triggerSummary: triggerSummary44,
              crowdLines: lines,
              results: outcomeResults44,
              ts: Date.now()
            };
          }
          renderHUD(); syncCloud();

          [...longs, ...shorts].forEach(vp => {
            if (vp.cash < 0 && (vp.isAI || devBotEnabled || ctx.isSandbox)) {
              checkBankruptcy(vp, () => {});
            }
          });

          if (ctx.isSandbox || devBotEnabled) { checkBankruptcy(p, done); return; }

          const myPnl44Html = renderMyCryptoBadge(outcomeResults44, p.id);
          const revealHtml = `
            <div class="crypto-panel">
              <div class="kline-box"><canvas id="kline-settle-44" class="kline-canvas"></canvas></div>
              ${myPnl44Html}
              <div style="text-align:center;font-size:15px;font-weight:900;color:${busted ? '#f87171' : '#facc15'};">
                ${busted ? `🚔 鏈上警察抄家！莊家 ${p.name} 進小黑屋！` : `🦁 貔貅盤暴拉收網！${shorts.length > 0 ? '空軍爆倉・多軍吃肉！' : '關門放狗割韭菜！'}`}
              </div>
              <div style="font-size:12.2px;line-height:1.62;background:rgba(15,23,42,0.68);padding:9px 10px;border-radius:9px;">
                <div>🎭 <strong>幕後莊家</strong>：${p.name}（宣發成本 -800 翊幣）</div>
                <div>📊 <strong>四方站隊</strong>：🚀追多 ${longs.length} ｜ 📉做空 ${shorts.length} ｜ 🚔實名舉報 ${reportCnt} ｜ 🍉吃瓜 ${watchers.length}</div>
                <div>⚖️ <strong>舉報抄家率</strong>：<strong>${bustPct}%</strong> → ${busted ? '<strong style="color:#34d399;">抄家成功！</strong>' : '<strong style="color:#f87171;">舉報失敗！</strong>'}</div>
                ${beatNotes.length > 0 ? `<div>🥊 <strong>實名圍扁結算</strong>：${beatNotes.join('｜')}</div>` : ''}
                <div>👥 <strong>資金結算明細</strong>：${lines.join('｜')}</div>
                <div>💵 <strong>${p.name} 結算後現金</strong>：<strong>${fmt(p.cash)}</strong></div>
              </div>
            </div>`;
          openTimedModal('🦁 貔貅盤・四方博弈收網揭曉', revealHtml, [{ text: '✅ 確認結算', cls: 'btn-gold', onClick: () => checkBankruptcy(p, done) }], 14, () => checkBankruptcy(p, done));
          if (window.GAME_EXTRAS && GAME_EXTRAS.mountKlineChart) {
            const klCfg44 = { symbol: 'PIXIU/USDT', mode: 'settle', basePrice: 1.28, volatility: 0.05, showLevels: false, outcome: busted ? 'busted' : (shorts.length > 0 ? 'moon' : 'rug'), bannerText: busted ? '🚔 鏈上警察查封停牌！莊家落網！' : (shorts.length > 0 ? '🚀 暴拉軋空！空軍全面爆倉！' : '🦁 關門放狗抽池子！多軍遭收割！') };
            if (pushLiveViewAnim) pushLiveViewAnim({ kind: 'kline_settle', canvasId: 'kline-settle-44', cfg: klCfg44 });
            GAME_EXTRAS.mountKlineChart('kline-settle-44', {
              symbol: 'PIXIU/USDT',
              mode: 'settle',
              basePrice: 1.28,
              volatility: 0.05,
              showLevels: false,
              outcome: busted ? 'busted' : (shorts.length > 0 ? 'moon' : 'rug'),
              bannerText: busted ? '🚔 鏈上警察查封停牌！莊家落網！' : (shorts.length > 0 ? '🚀 暴拉軋空！空軍全面爆倉！' : '🦁 關門放狗抽池子！多軍遭收割！'),
              onDone: () => { if (busted) { if (SFX.siren) SFX.siren(); Board3D.shakeCamera(0.65, 0.30); } else if (shorts.length > 0) { if (SFX.klineMoon) SFX.klineMoon(); } else { if (SFX.klineCrash) SFX.klineCrash(); } }
            });
          }
        };

        const hpVoteOptions = [
          { value: 'long',   label: '🚀 追多吃肉', cls: 'btn-gold' },
          { value: 'short',  label: '📉 大膽做空', cls: 'btn-primary' },
          { value: 'report', label: '🚔 實名舉報（會被扁）', cls: 'btn-danger' },
          { value: 'watch',  label: '🍉 吃瓜觀眾（不參與）', cls: 'btn-outline' }
        ];

        const runHoneypotVote = () => {
          const aiVotes = {}, humanVoters = [];
          others.forEach(o => {
            if (o.isAI || ctx.isSandbox || devBotEnabled) {
              const r = Math.random();
              aiVotes[o.id] = r < 0.35 ? 'long' : (r < 0.60 ? 'short' : (r < 0.85 ? 'report' : 'watch'));
            } else {
              humanVoters.push(o);
            }
          });
          if (humanVoters.length === 0) { settleHoneypot(aiVotes); return; }
          if (typeof Network !== 'undefined' && Network.isOnline && Network.isOnline() && typeof collectOnlineCryptoVotes === 'function') {
            collectOnlineCryptoVotes(p, humanVoters, aiVotes, (v) => settleHoneypot(v), {
              title: '🦁 神秘新幣開盤（疑似貔貅盤！請 4 選 1）',
              badge: `⚠️ 【${p.name}】發起神秘百倍新幣：你要追多、做空、實名舉報還是吃瓜？`,
              prompt: '• 🚀 追多吃肉：有空軍時同分爆倉紅利 +850，無空軍則遭莊家關門割 12%！<br>• 📉 大膽做空：抄家成功爽賺 +1,100，失敗遭軋空 -12%！<br>• 🚔 實名舉報：依舉報人數計抄家率（成功領 900+600/人數 重獎，但實名會被圍扁使下回步數 -2～-3！）<br>• 🍉 吃瓜觀眾：不參與事件，安全旁觀！',
              options: hpVoteOptions,
              defaultChoice: 'watch'
            });
            return;
          }
          const votes = { ...aiVotes };
          let idx = 0;
          const nextV = () => {
            if (idx >= humanVoters.length) { settleHoneypot(votes); return; }
            const voter = humanVoters[idx++];
            openTimedModal(
              `🦁 神秘新幣表決：請【${voter.name}】4 選 1`,
              `<div class="crypto-panel">
                <div class="crypto-secret-badge">⚠️ ${p.name} 發起神秘百倍新幣（疑似只進不出貔貅盤！）</div>
                <p style="font-size:12.5px;line-height:1.55;margin:4px 0;">
                  • <strong>🚀 追多吃肉</strong>：有空軍時分食爆倉紅利 <strong>+850</strong>；無空軍則遭莊家關門割 <strong>12%</strong>。<br>
                  • <strong>📉 大膽做空</strong>：抄家成功賺 <strong>+1,100</strong>；抄家失敗遭軋空 <strong>-12%</strong>。<br>
                  • <strong>🚔 實名舉報</strong>：舉報人數越多抄家率越高，成功領 <strong>900+600/人數</strong> 重獎，但會被莊家／多軍圍扁使<strong>下回步數 -2～-3 步</strong>！<br>
                  • <strong>🍉 吃瓜觀眾</strong>：安全旁觀，免損免賺！
                </p>
              </div>`,
              hpVoteOptions.map(opt => ({
                text: opt.label,
                cls: opt.cls,
                onClick: () => { votes[voter.id] = opt.value; nextV(); }
              })),
              18,
              () => { votes[voter.id] = 'watch'; nextV(); }
            );
          };
          nextV();
        };

        const chooseHonest = () => {
          p.cash += 800;
          SFX.coin();
          Board3D.spawnFloatingCash(p.id, 800);
          pushBroadcast('😇', `${p.name} 良心發幣不作惡！`, '拒絕設貔貅盤，獲頒 +800 翊幣 區塊鏈誠信補助！', 'gain', 800);
          addLog(`😇 ${p.name} 拒絕設貔貅盤，領取 +800 翊幣 誠信補助！`);
          renderHUD(); syncCloud();
          done();
        };

        if (p.isAI || devBotEnabled || ctx.isSandbox) {
          if (p.cash >= 1600 && Math.random() < 0.65) runHoneypotVote();
          else chooseHonest();
          return;
        }

        const hpBtns = [];
        if (p.cash >= 800) hpBtns.push({ text: '🦁 花 800 翊幣 設貔貅盤開割！', cls: 'btn-danger', onClick: runHoneypotVote });
        hpBtns.push({ text: '😇 良心發幣不作惡 (+800 翊幣)', cls: 'btn-success', onClick: chooseHonest });
        openTimedModal(
          `🦁 貔貅盤（四方心理博弈）・莊家抉擇（僅 ${p.name} 可見）`,
          `<div class="crypto-panel">
            <div class="kline-box"><canvas id="kline-open-44" class="kline-canvas"></canvas></div>
            <div class="crypto-secret-badge">🔒 設局割韭菜（四方心理戰）或 良心發幣穩領 800 翊幣</div>
            <p style="font-size:12.8px;line-height:1.58;margin:4px 0;">
              • <strong>🦁 設貔貅盤（花 800 翊幣宣發）</strong>：其餘玩家將 4 選 1（🚀追多／📉做空／🚔實名舉報／🍉吃瓜）！<br>
              • <strong>💰 收割回報</strong>：舉報失敗時，有空軍就軋爆空軍（抽成 65% 保底 +1,000），無空軍則關門放狗全割多軍 12%！<br>
              • <strong>🚔 翻車風險</strong>：實名舉報人數越多抄家率越高，一旦被抄將罰 <strong>-1,500 翊幣</strong>並進小黑屋 1 回（但舉報者也會被圍扁扣下回步數！）。
            </p>
          </div>`,
          hpBtns,
          25,
          chooseHonest
        );
        if (!ctx.isSandbox && window.GAME_EXTRAS && GAME_EXTRAS.mountKlineChart) {
          GAME_EXTRAS.mountKlineChart('kline-open-44', { symbol: 'PIXIU/USDT (疑似貔貅)', mode: 'live', basePrice: 1.28, volatility: 0.045, showLevels: false });
        }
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
