/* =========================================================
   獨立道具執行模組 (js/items.js - ITEM_ENGINE)
   負責處理全部 28 種道具的觸發邏輯，與主核心 game.js 完全解耦
   ========================================================= */
window.ITEM_ENGINE = (function () {
  function useItemFlow(ctx, p, slotIdx) {
    const {
      state, customTileImages, addLog, addToVault, calcRent, doRollDice,
      emitFx, endTurn, fmt, openModal, openTimedModal, pickRandomOtherPlayer, pickOtherPlayer, isGroupMonopoly,
      pushBroadcast, renderHUD, syncCloud, sendToJail, giveRandomItem, getNetWorth, resolveLanding, restoreTurnSnapshot, openTilePicker, destroyPrimeTile, teleportPlayerSmooth, swapPlayersSmooth, markFreshBuff, getBaseStartSalary
    } = ctx;

    const itemId = p.items[slotIdx];
    const it = GAME_DATA.ITEMS.find(x => x.id === itemId);
    if (!it) return;
    if (it.id === 'stinky_poop') {
      SFX.alert();
      Board3D.showBanner(`💩 【臭烘烘的翔】無法使用也無法丟棄！還需行走 ${p.poopStepsLeft || 0} 格才會自動消失！`);
      return;
    }
    if (it.id === 'blank_check' || it.id === 'black_card') {
      SFX.click();
      Board3D.showBanner(`🔴 【${it.name}】為被動神話卡：踩到對手地產需付過路費時會自動彈出詢問使用，無需手動發動！`);
      return;
    }

    let hasConsumedThisItem = false;
    const consume = (targetPlayer = null) => {
      if (hasConsumedThisItem) return;
      hasConsumedThisItem = true;
      // 🔒 v12.2.1 精準比對道具 ID 再移除，杜絕雙重扣除或誤刪隔壁道具！
      if (p.items[slotIdx] === itemId) {
        p.items.splice(slotIdx, 1);
      } else {
        const realIdx = p.items.indexOf(itemId);
        if (realIdx !== -1) p.items.splice(realIdx, 1);
      }
      p.stats.itemsUsed++;
      p._activeItemUsedCount = (p._activeItemUsedCount || 0) + 1;
      const briefTxt = (GAME_DATA.getBrief ? GAME_DATA.getBrief('item', it.id) : '') || it.desc;
      const actorTitle = targetPlayer && targetPlayer.id !== p.id
        ? `${p.name} → ${targetPlayer.name}｜使用【${it.name}】`
        : `${p.name} 使用道具【${it.name}】`;
      pushBroadcast(
        '🎒',
        actorTitle,
        targetPlayer && targetPlayer.id !== p.id ? `對 ${targetPlayer.name} 發動道具效果！` : `立即啟動個人策略道具！`,
        'event',
        null,
        false,
        briefTxt
      );
      if (targetPlayer && targetPlayer.id !== p.id && !ctx.isSandbox && Board3D.focusTargetSmooth) {
        Board3D.focusTargetSmooth({ playerId: targetPlayer.id, tileId: targetPlayer.pos, waitMs: 520 });
      }
      emitFx({
        kind: 'item',
        itemId: it.id,
        actorName: p.name,
        targetName: targetPlayer ? targetPlayer.name : '',
        tileId: targetPlayer ? targetPlayer.pos : p.pos
      });
      renderHUD();
      syncCloud();
    };

    openModal(
      `🎒 使用道具：${it.name}`,
      `<div style="display:flex;align-items:center;gap:12px;"><div style="width:52px;height:52px;flex-shrink:0;">${it.svg}</div><div><strong>${it.type}</strong><p style="margin:4px 0 0;">${it.desc}</p></div></div>`,
      [
        {
          text: '⚡ 確認使用',
          cls: 'btn-gold',
          onClick: () => {
            if (it.id === 'glasses') { consume(); p.halfRentTurns = 3; if (markFreshBuff) markFreshBuff(p, 'halfRentTurns'); Board3D.showBanner('👓 過路費對半砍 3 回合！'); addLog(`👓 ${p.name} 戴上【對半的眼鏡】：3 回合付租打 5 折！`); renderHUD(); }
            else if (it.id === 'fingers') { consume(); p.middleFingerShield = true; Board3D.showBanner('🖕 兩根中指護盾啟動！'); addLog(`🖕 ${p.name} 啟動【兩根中指護盾】：下次踩敵地免租並拆 1 級房！`); renderHUD(); }
            else if (it.id === 'chali_shield') { consume(); p.chaliShieldTurns = 2; if (markFreshBuff) markFreshBuff(p, 'chaliShieldTurns'); const healed = (p.legFractureTurns || 0) > 0 || (p.internalInjuryTurns || 0) > 0 || (p.wristSprainTurns || 0) > 0; p.legFractureTurns = 0; p.internalInjuryTurns = 0; p.wristSprainTurns = 0; pushBroadcast('🛡️', `${p.name} 啟動【茶哩王盾牌】！`, `2 回合免過路費＋免道具攻擊${healed ? '，並立即治癒所有角鬥傷勢' : ''}！`, 'gain'); renderHUD(); }
            else if (it.id === 'hotpot') { consume(); p.doubleDiceNext = true; Board3D.showBanner('🍲 臭臭鍋發威！本回合雙倍衝刺！'); addLog(`🍲 ${p.name} 吃下【爆辣三媽臭臭鍋】：本次步數 ×2 並震退附近對手！`); renderHUD(); }
            else if (it.id === 'agenda') {
              openModal('📜 國王議程：請立法 3 回合', '<p>選擇一項全場強制生效的法案：</p>', [
                { text: '🏗️ 全場蓋房半價', cls: 'btn-gold', onClick: () => { consume(); state.kingLaw = 'half_build'; state.kingLawTurns = 3; pushBroadcast('📜', `${p.name} 立法：全場蓋房半價！`, '持續 3 回合', 'event'); addLog('📜 國王立法：全場蓋房半價 3 回合！'); } },
                { text: '💸 全場過路費翻倍', cls: 'btn-danger', onClick: () => { consume(); state.kingLaw = 'double_rent'; state.kingLawTurns = 3; pushBroadcast('📜', `${p.name} 立法：全場過路費翻倍！`, '持續 3 回合', 'event'); addLog('📜 國王立法：全場過路費翻倍 3 回合！'); } },
                { text: '💰 全場發薪日翻倍', cls: 'btn-primary', onClick: () => { consume(); state.kingLaw = 'double_salary'; state.kingLawTurns = 3; pushBroadcast('📜', `${p.name} 立法：全場發薪日翻倍！`, '持續 3 回合，過起點最高領 12,000 翊幣！', 'gain'); addLog('📜 國王立法：全場發薪日翻倍 3 回合！'); } }
              ], true);
            }
            else if (it.id === 'roadblock' || it.id === 'landmine') {
              const mainN = state.tiles.filter(t => !t.isBranch && t.realm !== 'prime' && t.realm !== 'rich' && t.realm !== 'hell' && t.realm !== 'casino' && t.realm !== 'temple' && t.realm !== 'bank' && t.realm !== 'arena').length || (state.opts.boardSize || 32);
              const dir = state.worldline === 'reverse' ? -1 : 1;
              const validIds = [];
              for (let s = 1; s <= 8; s++) validIds.push((p.pos + dir * s + mainN) % mainN);
              openTilePicker({
                title: it.id === 'roadblock' ? '🚧 點擊棋盤發光格擺放路障' : '💣 點擊棋盤發光格埋設地雷',
                subtitle: '可直接點擊前方 1–8 格發光地塊，或點「展開清單」選擇',
                validTileIds: validIds,
                colorHex: it.id === 'landmine' ? 0xef4444 : 0xf59e0b,
                btnCls: it.id === 'landmine' ? 'btn-danger' : 'btn-gold',
                renderLabel: (tid, idx) => `+${idx + 1}格 (#${tid} ${state.tiles[tid].name})`,
                onPick: (tid) => {
                  consume();
                  if (it.id === 'roadblock') {
                    state.roadblocks[tid] = { ownerId: p.id };
                    Board3D.setRoadblock(tid, true);
                    pushBroadcast('🚧', `${p.name} 擺放【三角錐路障】`, `設置於 #${tid} ${state.tiles[tid].name}，下位對手撞上即停步！`, 'event', null, false, '撞上路障強制停在該格（不擋施放者）');
                    addLog(`🚧 ${p.name} 在 #${tid} ${state.tiles[tid].name} 擺下了 3D 三角錐路障！`);
                  } else {
                    state.landmines[tid] = { ownerId: p.id };
                    Board3D.setLandmine(tid, true);
                    pushBroadcast('💣', `${p.name} 埋設【實體地雷】`, `埋藏於 #${tid} ${state.tiles[tid].name}，下位對手踩中即炸飛！`, 'event', null, false, '踩中罰 1,200 翊幣進聚富第並關小黑屋（不炸自己）');
                    addLog(`💣 ${p.name} 在 #${tid} ${state.tiles[tid].name} 埋下了 3D 實體地雷！`);
                  }
                  syncCloud();
                }
              });
            }
            else if (it.id === 'scooter') {
              const mainN = state.tiles.filter(t => !t.isBranch && t.realm !== 'prime' && t.realm !== 'rich' && t.realm !== 'hell' && t.realm !== 'casino' && t.realm !== 'temple' && t.realm !== 'bank' && t.realm !== 'arena').length || (state.opts.boardSize || 32);
              const dir = state.worldline === 'reverse' ? -1 : 1;
              const validIds = [];
              for (let s = 1; s <= 12; s++) validIds.push((p.pos + dir * s + mainN) % mainN);
              openTilePicker({
                title: '🛵 跨殺小歐兜賣：點擊棋盤發光格飆車',
                subtitle: '直接點選前方 1–12 格發光地塊衝刺，或展開清單選步數',
                validTileIds: validIds,
                colorHex: 0xec4899,
                btnCls: 'btn-primary',
                renderLabel: (tid, idx) => `前進 ${idx + 1} 格 (#${tid} ${state.tiles[tid].name})`,
                onPick: (tid) => {
                  const step = validIds.indexOf(tid) + 1;
                  if (step > 0) { consume(); doRollDice(step); }
                }
              });
            }
            else if (it.id === 'pigeon') {
              openModal('🕊️ 蛋黃鴿：選擇使用方式', '<p>選自己原地躺平，或「隨機」放一位其他玩家鴿子（不可指定針對）！</p>', [
                {
                  text: '🛏️ 對自己（領 +450 翊幣＋1 回合免路障/香蕉皮）',
                  cls: 'btn-primary',
                  onClick: () => {
                    consume(null);
                    p.cash += 450;
                    p.trapImmuneTurns = Math.max(p.trapImmuneTurns || 0, 1);
                    if (markFreshBuff) markFreshBuff(p, 'trapImmuneTurns');
                    Board3D.spawnFloatingCash(p.id, 450);
                    pushBroadcast('🕊️', `${p.name} 原地躺平領津貼！`, '領取 +450 翊幣 並獲 1 回合路障／香蕉皮免疫，結束本回合！', 'gain', 450);
                    addLog(`🕊️ ${p.name} 原地躺平領取 450 翊幣 並獲 1 回合免陷阱，結束本回合。`);
                    endTurn();
                  }
                },
                {
                  text: '🎲 隨機放 1 位對手鴿子！',
                  cls: 'btn-gold',
                  onClick: () => {
                    const t = pickRandomOtherPlayer(p);
                    consume(t);
                    if (t && (t.trashShieldTurns > 0 || t.chaliShieldTurns > 0)) {
                      pushBroadcast('🛡️', `${t.name} 的護盾擋下了蛋黃鴿！`, '', 'gain');
                      addLog(`🛡️ ${t.name} 的護盾擋下了 ${p.name} 的蛋黃鴿！`);
                    } else if (t) {
                      t.skipTurns++;
                      const fine = Math.min(500, Math.max(0, t.cash));
                      if (fine > 0) {
                        t.cash -= fine; p.cash += fine;
                        Board3D.spawnFloatingCash(t.id, -fine); Board3D.spawnFloatingCash(p.id, fine);
                      }
                      pushBroadcast('🕊️', `${p.name} 隨機放了 ${t.name} 鴿子！`, `${t.name} 下回合暫停行動，並被順搶 ${fmt(fine)} 違約金！`, 'event', fine);
                      addLog(`🕊️ ${p.name} 隨機放了 ${t.name} 鴿子並搶走 ${fmt(fine)} 違約金！`);
                    }
                  }
                }
              ], true);
            }
            else if (it.id === 'zhewei_fist') {
              const runFistOn = (t) => {
                if (!t) { Board3D.showBanner('場上沒有其他存活目標！'); return; }
                consume(t);
                if (t.trashShieldTurns > 0 || t.chaliShieldTurns > 0) {
                  pushBroadcast('🛡️', `${t.name} 的護盾擋下了喆威鐵拳！`, '', 'gain');
                  addLog(`🛡️ ${t.name} 的護盾擋下了 ${p.name} 的喆威鐵拳！`);
                  return;
                }
                const ownedPrimes = Object.entries(state.boardState).filter(([tid, bs]) => bs && bs.owner === t.id && !bs.destroyed && !(bs.holyShieldTurns > 0) && state.tiles[tid] && state.tiles[tid].type === 'prime_buff');
                const owned = Object.entries(state.boardState).filter(([tid, bs]) => bs.owner === t.id && bs.level > 0 && !(bs.holyShieldTurns > 0) && state.tiles[tid] && state.tiles[tid].type !== 'prime_buff').sort((a, b) => b[1].level - a[1].level);
                if (ownedPrimes.length > 0 && (owned.length === 0 || Math.random() < 0.40)) {
                  const [pTid] = ownedPrimes[Math.floor(Math.random() * ownedPrimes.length)];
                  const loot = 1200;
                  t.cash -= loot; p.cash += loot;
                  Board3D.spawnFloatingCash(t.id, -loot); Board3D.spawnFloatingCash(p.id, loot); if (Board3D.playCoinArc) Board3D.playCoinArc(t.pos, p.pos, loot);
                  if (destroyPrimeTile) destroyPrimeTile(parseInt(pTid, 10), p.name, '👊', `喆威鐵拳（另掠奪 ${fmt(loot)}）`);
                } else if (owned.length > 0) {
                  const [tid, bs] = owned[0];
                  bs.level--;
                  const loot = 1200;
                  t.cash -= loot; p.cash += loot;
                  Board3D.spawnFloatingCash(t.id, -loot); Board3D.spawnFloatingCash(p.id, loot); if (Board3D.playCoinArc) Board3D.playCoinArc(t.pos, p.pos, loot);
                  Board3D.updateHouse(tid, bs.level, t.color, true);
                  Board3D.refreshTile(tid, t.color, customTileImages[tid] || null, t.name, bs.level);
                  SFX.fanfare();
                  pushBroadcast('👊', `${p.name} 喆威鐵拳指定暴擊 ${t.name}！`, `${state.tiles[tid].name} 震掉 1 級並掠奪 ${fmt(loot)}！`, 'gain', loot);
                  addLog(`👊 ${p.name} 用【喆威鐵拳】指定震掉 ${t.name} 的 ${state.tiles[tid].name} 1 級並掠奪 ${fmt(loot)}！`);
                } else {
                  const loot = 1800;
                  t.cash -= loot; p.cash += loot;
                  Board3D.spawnFloatingCash(t.id, -loot); Board3D.spawnFloatingCash(p.id, loot); if (Board3D.playCoinArc) Board3D.playCoinArc(t.pos, p.pos, loot);
                  SFX.fanfare();
                  pushBroadcast('👊', `${p.name} 喆威鐵拳指定暴擊 ${t.name}！`, `無房可拆，直接掠奪 ${fmt(loot)} 進自己口袋！`, 'gain', loot);
                  addLog(`👊 ${p.name} 用【喆威鐵拳】指定重創 ${t.name} 並掠奪 ${fmt(loot)}！`);
                }
                renderHUD(); syncCloud();
              };
              if (pickOtherPlayer) pickOtherPlayer(p, '👊 傳說【喆威鐵拳】：指定 1 位對手重擊', runFistOn);
              else runFistOn(pickRandomOtherPlayer(p));
            }
            else if (it.id === 'time_hourglass') {
              if (!p.turnSnapshot) {
                SFX.alert();
                Board3D.showBanner('⏳ 本回合尚無可讀檔的上回合快照！');
                return;
              }
              consume();
              if (restoreTurnSnapshot) restoreTurnSnapshot(p, '主動發動逆轉時光沙漏');
            }
            else if (it.id === 'iphone6' || it.id === 'haircut' || it.id === 'exam' || it.id === 'bread' || it.id === 'curry_bat') {
              // 僅限純隨機攻擊型道具挑選隨機對手！
              const t = pickRandomOtherPlayer(p);
              if (!t) { Board3D.showBanner('場上沒有其他存活目標！'); return; }
              consume(t);
              if (t.trashShieldTurns > 0 || t.chaliShieldTurns > 0) { pushBroadcast('🛡️', `${t.name} 護盾擋下了【${it.name}】！`, '免疫本次隨機道具攻擊！', 'gain'); addLog(`🛡️ ${t.name} 的護盾擋下了 ${p.name} 的【${it.name}】！`); return; }
              if (it.id === 'iphone6') {
                const isMythicId = (id) => { const d = GAME_DATA.ITEMS.find(x => x.id === id); return d && d.rarity === 'mythic'; };
                let stealIdx = t.items.findIndex(id => id !== 'stinky_poop' && !isMythicId(id));
                if (stealIdx === -1) stealIdx = t.items.findIndex(id => id !== 'stinky_poop');
                if (stealIdx !== -1) {
                  const stolenId = t.items.splice(stealIdx, 1)[0];
                  const stolenDef = GAME_DATA.ITEMS.find(x => x.id === stolenId);
                  if (p.items.length < 4) p.items.push(stolenId);
                  SFX.fanfare();
                  pushBroadcast('📱', `${p.name} 用 iPhone6 順手牽羊！`, `直接從 ${t.name} 偷走了【${stolenDef ? stolenDef.name : '神秘道具'}】！`, 'gain');
                  addLog(`📱 ${p.name} 用 iPhone6 從 ${t.name} 偷走【${stolenDef ? stolenDef.name : '道具'}】！`);
                } else {
                  t.cash -= 1000; p.cash += 1000;
                  Board3D.spawnFloatingCash(t.id, -1000); Board3D.spawnFloatingCash(p.id, 1000);
                  SFX.coin();
                  pushBroadcast('📱', `${p.name} 的 iPhone6 命中 ${t.name}！`, '對方沒道具可偷，直接搶走 1,000 翊幣！', 'gain', 1000);
                  addLog(`📱 ${p.name} 用 iPhone6 從 ${t.name} 搶走 1,000 翊幣！`);
                }
              } else if (it.id === 'haircut') {
                const ownedPrimes = Object.entries(state.boardState).filter(([tid, bs]) => bs && bs.owner === t.id && !bs.destroyed && !(bs.holyShieldTurns > 0) && state.tiles[tid] && state.tiles[tid].type === 'prime_buff');
                const owned = Object.entries(state.boardState).filter(([tid, bs]) => bs.owner === t.id && bs.level > 0 && !(bs.holyShieldTurns > 0) && state.tiles[tid] && state.tiles[tid].type !== 'prime_buff').sort((a, b) => b[1].level - a[1].level);
                if (ownedPrimes.length > 0 && (owned.length === 0 || Math.random() < 0.35)) {
                  const [pTid] = ownedPrimes[Math.floor(Math.random() * ownedPrimes.length)];
                  if (destroyPrimeTile) destroyPrimeTile(parseInt(pTid, 10), p.name, '✂️', '國王理髮卷');
                } else if (owned.length > 0) {
                  const [tid, bs] = owned[0];
                  bs.level--;
                  Board3D.updateHouse(tid, bs.level, t.color, true);
                  Board3D.refreshTile(tid, t.color, customTileImages[tid] || null, t.name, bs.level);
                  pushBroadcast('✂️', `國王理髮卷隨機命中 ${t.name}！`, `${state.tiles[tid].name} 被剪掉 1 級建築！`, 'event');
                  addLog(`✂️ ${p.name} 隨機剪掉了 ${t.name} 的 ${state.tiles[tid].name} 1 級建築！`);
                } else {
                  const cut = Math.round(Math.max(0, t.cash) * 0.15);
                  t.cash -= cut; addToVault(cut, true);
                  pushBroadcast('✂️', `國王理髮卷隨機命中 ${t.name}！`, `沒房子可剪，剪掉 15% 翊幣！`, 'loss', -cut);
                  addLog(`✂️ ${t.name} 沒房子，被剪掉 15% 翊幣 (${fmt(cut)}) 進聚富第！`);
                }
              } else if (it.id === 'exam') {
                t.pendingExam = true;
                pushBroadcast('📝', `爆氣英文考卷隨機砸中 ${t.name}！`, '對方下回合前須強制補考！', 'event');
                addLog(`📝 ${p.name} 隨機丟給 ${t.name} 一張爆氣英文考卷！`);
              } else if (it.id === 'bread') {
                t.oneDieTurns = 1; t.banItemTurns = 1; p.cash += 500; Board3D.spawnFloatingCash(p.id, 500);
                Board3D.showBanner(`🍞 ${t.name} 被硬塞扁麵包！${p.name} 順手拿 500 翊幣 賠償！`);
                pushBroadcast('🍞', `被捶爆的麵包隨機塞進 ${t.name} 嘴裡！`, '對方下回合限單骰＋禁道具！', 'event');
                addLog(`🍞 ${p.name} 隨機把扁麵包硬塞進 ${t.name} 嘴裡！`);
              } else if (it.id === 'curry_bat') {
                if (t.chaliShieldTurns > 0) {
                  pushBroadcast('🛡️', `${t.name} 的茶哩王盾牌擋下了咖哩大棒！`, '', 'gain');
                } else {
                  const mainN = state.tiles.filter(x => !x.isBranch).length || (state.opts.boardSize || 32);
                  const dirSign = Math.random() < 0.5 ? 1 : -1;
                  const curMainT = t.pos < mainN ? t.pos : 0;
                  if (dirSign === -1 && curMainT < 5) t.reverseStartDebt = (t.reverseStartDebt || 0) + 1;
                  const destT = (curMainT + dirSign * 5 + mainN) % mainN;
                  t.oneDieTurns = 1; t.cash -= 1000; p.cash += 1000; Board3D.spawnFloatingCash(t.id, -1000); Board3D.spawnFloatingCash(p.id, 1000);
                  if (teleportPlayerSmooth) teleportPlayerSmooth(t, destT, { colorHex: 0xf59e0b, isSandbox: ctx.isSandbox });
                  else { t.pos = destT; Board3D.syncPlayers(state.players); }
                  pushBroadcast('🏏', `咖哩大棒隨機揮中 ${t.name}！`, `一棒打飛 ${dirSign > 0 ? '前進' : '倒退'} 5 格並限單骰！`, 'event');
                  addLog(`🏏 ${p.name} 用【咖哩大棒】隨機把 ${t.name} 打飛 5 格並限單骰！`);
                }
              }
              renderHUD();
            } else if (it.id === 'remote_dice') {
                if (p.isAI) {
                  consume();
                  doRollDice(Math.floor(Math.random() * 6) + 1);
                  return;
                }
                const mainN = state.tiles.filter(t => !t.isBranch && t.realm !== 'prime' && t.realm !== 'rich' && t.realm !== 'hell' && t.realm !== 'casino' && t.realm !== 'temple' && t.realm !== 'bank' && t.realm !== 'arena').length || (state.opts.boardSize || 32);
                const dir = state.worldline === 'reverse' ? -1 : 1;
                const validIds = [];
                for (let s = 1; s <= 6; s++) validIds.push((p.pos + dir * s + mainN) % mainN);
                openTilePicker({
                  title: '🎲 遙控骰子：直接點擊前方 1–6 格',
                  subtitle: '點擊發光目標格精準降落，或展開清單選步數',
                  validTileIds: validIds,
                  colorHex: 0x38bdf8,
                  btnCls: 'btn-gold',
                  renderLabel: (tid, idx) => `🎯 前進 ${idx + 1} 格 (#${tid} ${state.tiles[tid].name})`,
                  onPick: (tid) => {
                    const step = validIds.indexOf(tid) + 1;
                    if (step > 0) {
                      consume();
                      addLog(`🎲 ${p.name} 使用【遙控骰子】精準前進 ${step} 格！`);
                      doRollDice(step);
                    }
                  }
                });
                return;
              } else if (it.id === 'magnet') {
                const t = pickRandomOtherPlayer(p);
                if (!t) { Board3D.showBanner('場上沒有其他對手可吸引！'); return; }
                consume(t);
                if (t.trashShieldTurns > 0 || t.chaliShieldTurns > 0) {
                  pushBroadcast('🛡️', `${t.name} 護盾擋下了強力磁鐵！`, '', 'gain');
                  addLog(`🛡️ ${t.name} 的護盾擋下了強力磁鐵！`);
                } else {
                  const pullAnim = teleportPlayerSmooth
                    ? teleportPlayerSmooth(t, p.pos, { colorHex: 0x38bdf8, isSandbox: ctx.isSandbox })
                    : (() => { t.pos = p.pos; Board3D.syncPlayers(state.players); return Promise.resolve(); })();
                  pullAnim.then(() => {
                  const curTile = state.tiles[p.pos];
                  const tName = curTile ? curTile.name : `#${p.pos}`;
                  const bs = state.boardState[p.pos];
                  const isMyProp = bs && bs.owner === p.id && curTile && curTile.type !== 'prime_buff';
                  const rentAmt = (isMyProp && calcRent) ? calcRent(p.pos) : 0;
                  if (rentAmt > 0) {
                    t.cash -= rentAmt;
                    p.cash += rentAmt;
                    SFX.fanfare();
                    Board3D.spawnFloatingCash(t.id, -rentAmt);
                    Board3D.spawnFloatingCash(p.id, rentAmt);
                    pushBroadcast('🧲', `${p.name} 磁鐵吸雷成功！`, `把 ${t.name} 吸進【${tName}】當場強收過路費 ${fmt(rentAmt)}！`, 'gain', rentAmt);
                    addLog(`🧲 ${p.name} 用強力磁鐵將 ${t.name} 吸到自家【${tName}】，當場收取過路費 ${fmt(rentAmt)}！`);
                  } else {
                    const fee = 600;
                    t.cash -= fee;
                    p.cash += fee;
                    SFX.coin();
                    Board3D.spawnFloatingCash(t.id, -fee);
                    Board3D.spawnFloatingCash(p.id, fee);
                    pushBroadcast('🧲', `${p.name} 啟動強力磁鐵！`, `把 ${t.name} 吸到【${tName}】並順手吸走 600 翊幣！`, 'gain', fee);
                    addLog(`🧲 ${p.name} 用強力磁鐵把 ${t.name} 吸到 ${tName} 並吸走 600 翊幣！`);
                  }
                  });
                }
              } else if (it.id === 'swap_pos') {
                const t = pickRandomOtherPlayer(p);
                if (!t) { Board3D.showBanner('場上沒有其他對手可互換！'); return; }
                consume(t);
                if (t.trashShieldTurns > 0 || t.chaliShieldTurns > 0) {
                  pushBroadcast('🛡️', `${t.name} 護盾擋下了乾坤大挪移！`, '', 'gain');
                  addLog(`🛡️ ${t.name} 的護盾擋下了乾坤大挪移！`);
                } else {
                  const oldMyPos = p.pos;
                  const oldTargetPos = t.pos;
                  if (swapPlayersSmooth) swapPlayersSmooth(p, t, { colorHex: 0xa855f7, isSandbox: ctx.isSandbox });
                  else { p.pos = oldTargetPos; t.pos = oldMyPos; Board3D.syncPlayers(state.players); }

                  const steal = Math.max(800, Math.round(Math.max(0, t.cash) * 0.10));
                  let totalGain = steal;
                  const bs = state.boardState[t.pos];
                  const landedTile = state.tiles[t.pos];
                  let rentNote = '';
                  if (bs && bs.owner === p.id && landedTile && landedTile.type !== 'prime_buff' && calcRent) {
                    const r = calcRent(t.pos);
                    if (r > 0) {
                      totalGain += r;
                      rentNote = `＋踩中自家【${landedTile.name}】強制收租 ${fmt(r)}`;
                    }
                  }
                  t.cash -= totalGain;
                  p.cash += totalGain;
                  SFX.fanfare();
                  Board3D.spawnFloatingCash(t.id, -totalGain);
                  Board3D.spawnFloatingCash(p.id, totalGain);
                  pushBroadcast('🔄', `${p.name} 發動傳說【乾坤大挪移】！`, `與 ${t.name} 互換位置並洗劫 ${fmt(steal)}${rentNote}！`, 'gain', totalGain);
                  addLog(`🔄 ${p.name} 發動乾坤大挪移與 ${t.name} 互換位置，共奪得 ${fmt(totalGain)}！`);
                }
              } else if (it.id === 'free_pass') {
                consume();
                p.freePassShield = (p.freePassShield || 0) + 1;
                SFX.coin();
                pushBroadcast('🛡️', `${p.name} 啟用【免費通行證】！`, '下次踩到對手地產時將自動免付過路費 1 次！', 'gain');
                addLog(`🛡️ ${p.name} 獲得了 1 次免付過路費護盾！`);
              } else if (it.id === 'credit_card') {
                const others = state.players.filter(o => o.id !== p.id && !o.bankrupt).sort((a, b) => b.cash - a.cash);
                const rich = others[0];
                if (!rich) { Board3D.showBanner('場上沒有可盜刷的對象！'); return; }
                consume(rich);
                if (rich.trashShieldTurns > 0 || rich.chaliShieldTurns > 0) {
                  pushBroadcast('🛡️', `${rich.name} 護盾擋下了信用卡盜刷！`, '', 'gain');
                  addLog(`🛡️ ${rich.name} 的護盾擋下了信用卡盜刷！`);
                } else {
                  const steal = Math.max(500, Math.round(Math.max(0, rich.cash) * 0.15));
                  rich.cash -= steal;
                  p.cash += steal;
                  SFX.coin();
                  Board3D.spawnFloatingCash(rich.id, -steal);
                  Board3D.spawnFloatingCash(p.id, steal);
                  pushBroadcast('💳', `${p.name} 盜刷首富 ${rich.name} 的信用卡！`, '成功轉走翊幣！', 'gain', steal);
                  addLog(`💳 ${p.name} 盜刷 ${rich.name} 獲得 ${fmt(steal)}！`);
                }
              } else if (it.id === 'rent_double') {
                const myProps = Object.entries(state.boardState)
                  .filter(([tid, bs]) => bs && bs.owner === p.id && !bs.mortgaged && !bs.goldenPlot && state.tiles[tid] && state.tiles[tid].type === 'prop')
                  .sort((a, b) => (state.tiles[b[0]].price || 0) - (state.tiles[a[0]].price || 0));
                if (myProps.length === 0) { Board3D.showBanner('你目前名下還沒有地產可以翻倍！'); return; }
                const [tid, bs] = myProps[0];
                consume();
                bs.rentDoubleTurns = Math.max(bs.rentDoubleTurns || 0, 4);
                bs.justRentDoubled = true;
                SFX.fanfare();
                pushBroadcast('📈', `${p.name} 對【${state.tiles[tid].name}】使用租金翻倍券！`, '接下來 4 回合該地過路費直接 ×2 倍！', 'gain');
                addLog(`📈 ${p.name} 的 ${state.tiles[tid].name} 過路費翻倍 4 回合！`);
              } else if (it.id === 'shop_seal') {
                const oppProps = Object.entries(state.boardState)
                  .filter(([tid, bs]) => bs && bs.owner != null && bs.owner !== p.id && !bs.mortgaged && !(bs.holyShieldTurns > 0) && state.tiles[tid] && state.tiles[tid].type === 'prop')
                  .sort((a, b) => (state.tiles[b[0]].price || 0) - (state.tiles[a[0]].price || 0));
                if (oppProps.length === 0) { Board3D.showBanner('對手目前沒有可查封的地產！'); return; }
                const [tid, bs] = oppProps[0];
                const owner = state.players[bs.owner];
                consume(owner);
                if (owner && (owner.chaliShieldTurns > 0 || owner.trashShieldTurns > 0)) {
                  pushBroadcast('🛡️', `${owner.name} 的護盾擋下了強制封店貼條！`, '', 'gain');
                  addLog(`🛡️ ${owner.name} 的護盾擋下了 ${p.name} 的強制封店貼條！`);
                  renderHUD(); syncCloud();
                  return;
                }
                bs.sealedTurns = Math.max(bs.sealedTurns || 0, 3);
                if (owner && !owner.bankrupt) {
                  owner.cash -= 600;
                  addToVault(600, true);
                  Board3D.spawnFloatingCash(owner.id, -600);
                  const vIdxF = Math.max(0, state.tiles.findIndex(x => x.type === 'vault'));
                  if (Board3D.playCoinArc) Board3D.playCoinArc(owner.pos, vIdxF, 600);
                }
                SFX.alert();
                pushBroadcast('🚧', `${p.name} 查封了 ${owner.name} 的【${state.tiles[tid].name}】！`, '查封 3 回合無法收租與蓋房，並對地主開罰 600 翊幣 進聚富第！', 'event', -600);
                addLog(`🚧 ${p.name} 貼條查封了 ${owner.name} 的 ${state.tiles[tid].name}（3 回合）並罰款 600 翊幣！`);
              } else if (it.id === 'free_build') {
                const myUp = Object.entries(state.boardState)
                  .filter(([tid, bs]) => {
                    if (!bs || bs.owner !== p.id || bs.mortgaged || (bs.sealedTurns || 0) > 0) return false;
                    const tObj = state.tiles[tid];
                    if (!tObj || tObj.type !== 'prop') return false;
                    const lv = bs.level || 0;
                    if (lv >= 3) return false;
                    return true;
                  })
                  .sort((a, b) => (state.tiles[b[0]].price || 0) - (state.tiles[a[0]].price || 0));
                if (myUp.length === 0) { Board3D.showBanner('你目前沒有可免費升級的未滿級主圈地產！'); return; }
                const [tidStr, bs] = myUp[0];
                const tid = parseInt(tidStr, 10);
                consume();
                bs.level = (bs.level || 0) + 1;
                SFX.build();
                Board3D.updateHouse(tid, bs.level, p.color);
                Board3D.refreshTile(tid, p.color, customTileImages[tid] || null, p.name, bs.level);
                pushBroadcast('🔨', `${p.name} 使用【免費違建包】！`, `【${state.tiles[tid].name}】免費進化為 Lv.${bs.level} 建築！`, 'gain');
                addLog(`🔨 ${p.name} 免費將 ${state.tiles[tid].name} 升級至 Lv.${bs.level}！`);
              } else if (it.id === 'force_buy') {
                const targets = Object.entries(state.boardState)
                  .filter(([tid, bs]) => bs && bs.owner != null && bs.owner !== p.id && (bs.level || 0) <= 2 && !(bs.holyShieldTurns > 0) && state.tiles[tid] && state.tiles[tid].type === 'prop')
                  .sort((a, b) => (state.tiles[b[0]].price || 0) - (state.tiles[a[0]].price || 0));
                if (targets.length === 0) { Board3D.showBanner('場上沒有 Lv.2 以下的對手地產可徵收！'); return; }
                const [tidStr, bs] = targets[0];
                const tid = parseInt(tidStr, 10);
                const tile = state.tiles[tid];
                const cost = Math.round(tile.price * 0.6);
                if (p.cash < cost) { Board3D.showBanner(`翊幣不足！徵收【${tile.name}】需要 ${fmt(cost)}！`); return; }
                const oldOwner = state.players[bs.owner];
                consume(oldOwner);
                if (oldOwner && (oldOwner.chaliShieldTurns > 0 || oldOwner.trashShieldTurns > 0)) {
                  pushBroadcast('🛡️', `${oldOwner.name} 的護盾擋下了強制徵收令！`, '', 'gain');
                  addLog(`🛡️ ${oldOwner.name} 的護盾擋下了 ${p.name} 的強制徵收令！`);
                  renderHUD(); syncCloud();
                  return;
                }
                p.cash -= cost;
                if (oldOwner) oldOwner.cash += cost;
                bs.owner = p.id;
                bs.mortgaged = false;
                SFX.build();
                Board3D.updateHouse(tid, bs.level || 0, p.color);
                Board3D.refreshTile(tid, p.color, customTileImages[tid] || null, p.name, bs.level || 0);
                Board3D.spawnFloatingCash(p.id, -cost);
                if (oldOwner) Board3D.spawnFloatingCash(oldOwner.id, cost);
                pushBroadcast('📜', `${p.name} 發動【強制徵收令】！`, `以 ${fmt(cost)} 強行收購 ${oldOwner ? oldOwner.name : '對手'} 的【${tile.name}】！`, 'event', -cost);
                addLog(`📜 ${p.name} 以 ${fmt(cost)} 強制徵收了 ${tile.name}！`);
              } else if (it.id === 'banana_peel') {
                const mainN = state.tiles.filter(t => !t.isBranch && t.realm !== 'prime' && t.realm !== 'rich' && t.realm !== 'hell' && t.realm !== 'casino' && t.realm !== 'temple' && t.realm !== 'bank' && t.realm !== 'arena').length || (state.opts.boardSize || 32);
                const dir = state.worldline === 'reverse' ? -1 : 1;
                const validIds = [];
                for (let s = 1; s <= 8; s++) validIds.push((p.pos + dir * s + mainN) % mainN);
                openTilePicker({
                  title: '🍌 點擊棋盤發光格擺放滑溜香蕉皮',
                  subtitle: '可直接點擊前方 1–8 格發光地塊，或點「展開清單」選擇',
                  validTileIds: validIds,
                  colorHex: 0xfacc15,
                  btnCls: 'btn-gold',
                  renderLabel: (tid, idx) => `+${idx + 1}格 (#${tid} ${state.tiles[tid].name})`,
                  onPick: (tid) => {
                    consume();
                    if (!state.droppedBananas) state.droppedBananas = {};
                    state.droppedBananas[tid] = { ownerId: p.id };
                    Board3D.setBananaPeel(tid, true);
                    SFX.click();
                    const tName = state.tiles[tid] ? state.tiles[tid].name : `#${tid}`;
                    pushBroadcast('🍌', `${p.name} 偷偷丟下【滑溜香蕉皮】！`, `已在【${tName}】設下 3D 香蕉皮陷阱，下個路過對手將滑倒衝刺！`, 'event');
                    addLog(`🍌 ${p.name} 在 ${tName} 放下了滑溜香蕉皮！`);
                    syncCloud();
                  }
                });
              } else if (it.id === 'water_meter') {
                const rankedOthers = state.players
                  .filter(o => o.id !== p.id && !o.bankrupt)
                  .sort((a, b) => (getNetWorth ? getNetWorth(b) - getNetWorth(a) : b.cash - a.cash));
                const target = rankedOthers[0];
                if (!target) { Board3D.showBanner('場上沒有其他玩家可查水表！'); return; }
                consume(target);
                if (target.trashShieldTurns > 0 || target.chaliShieldTurns > 0) {
                  pushBroadcast('🛡️', `${target.name} 護盾擋下了查水表通報！`, '', 'gain');
                  addLog(`🛡️ ${target.name} 的護盾擋下了查水表通報！`);
                } else {
                  target.cash -= 1000;
                  addToVault(1000, true);
                  Board3D.spawnFloatingCash(target.id, -1000);
                  sendToJail(target).then(() => { if (target.inJail > 0) target.inJail = 1; });
                  SFX.alert();
                  pushBroadcast('💧', `${p.name} 檢舉【查水表通報】！`, `首富 ${target.name} 遭補稅 1,000 翊幣 進聚富第並進小黑屋 1 回合！`, 'loss', -1000);
                  addLog(`💧 ${p.name} 發動查水表通報，首富 ${target.name} 遭扣 1,000 翊幣 並進小黑屋 1 回合！`);
                }
              } else if (it.id === 'fate_shuffle') {
                consume();
                const pool = [];
                const alive = state.players.filter(o => !o.bankrupt);
                alive.forEach(o => {
                  const kept = [];
                  o.items.forEach(id => {
                    if (id === 'stinky_poop') kept.push(id);
                    else pool.push(id);
                  });
                  o.items = kept;
                });
                const bonusPool = GAME_DATA.ITEMS.filter(x => x.id !== 'bread' && x.id !== 'stinky_poop');
                if (bonusPool.length > 0) pool.push(bonusPool[Math.floor(Math.random() * bonusPool.length)].id);
                for (let i = pool.length - 1; i > 0; i--) {
                  const j = Math.floor(Math.random() * (i + 1));
                  [pool[i], pool[j]] = [pool[j], pool[i]];
                }
                const ordered = [p, ...alive.filter(o => o.id !== p.id)];
                let cursor = 0;
                while (pool.length > 0 && cursor < ordered.length * 5) {
                  const target = ordered[cursor % ordered.length];
                  if (target.items.length < 4) target.items.push(pool.pop());
                  cursor++;
                }
                p.cash += 1000;
                Board3D.spawnFloatingCash(p.id, 1000);
                SFX.fanfare();
                pushBroadcast('🌪️', `${p.name} 發動【命運大洗牌】！`, '全場道具加碼重分配，發動者優先拿取並領 +1,000 翊幣 混亂紅利！', 'gain', 1000);
                addLog(`🌪️ ${p.name} 發動命運大洗牌，全場道具重新洗牌並獲得 1,000 翊幣 紅利！`);
              } else if (it.id === 'triple_dice') {
                consume();
                p.tripleDiceTurns = (p.tripleDiceTurns || 0) + 3;
                SFX.fanfare();
                pushBroadcast('🎲', `${p.name} 啟動【狂飆三骰卡】！`, '接下來 3 回合每次將擲出 3 顆骰子（最高 18 步）！', 'gain');
                addLog(`🎲 ${p.name} 獲得 3 回合三骰狂飆效果！`);
              } else if (it.id === 'double_salary') {
                consume();
                p.doubleSalaryBuff = (p.doubleSalaryBuff || 0) + 1;
                SFX.coin();
                pushBroadcast('💰', `${p.name} 啟用【雙倍發薪券】！`, '下次經過或踩到發薪日時薪水直接 ×2 倍！', 'gain');
                addLog(`💰 ${p.name} 啟用雙倍發薪券！`);
              } else if (it.id === 'gamble_charm') {
                consume();
                p.gambleCharm = (p.gambleCharm || 0) + 1;
                SFX.fanfare();
                pushBroadcast('🍀', `${p.name} 佩戴【賭神護符】！`, '下次賭博事件、蛋黃區入場或聚富第轉盤必勝／直拿 60%！', 'gain');
                addLog(`🍀 ${p.name} 獲得賭神護符必勝加持！`);
              } else if (it.id === 'death_shield') {
                consume();
                p.deathShield = (p.deathShield || 0) + 1;
                SFX.coin();
                pushBroadcast('🛡️', `${p.name} 啟用【免死金牌】！`, '將自動抵擋下一次扣錢事件或進小黑屋／教務處！', 'gain');
                addLog(`🛡️ ${p.name} 獲得 1 層免死金牌護盾！`);
              } else if (it.id === 'wealth_box') {
                consume();
                const bonus = 1000 + Math.floor(Math.random() * 8) * 500;
                p.cash += bonus;
                SFX.fanfare();
                Board3D.spawnFloatingCash(p.id, bonus);
                const extraIt = giveRandomItem ? giveRandomItem(p) : null;
                const extraTxt = extraIt ? `並開出道具【${extraIt.name}】！` : '';
                pushBroadcast('🎁', `${p.name} 開啟【暴富盲盒】！`, `抽中翊幣大獎 ${extraTxt}`, 'gain', bonus);
                addLog(`🎁 ${p.name} 開啟暴富盲盒獲得 ${fmt(bonus)} ${extraTxt}`);
              } else if (it.id === 'vault_siphon') {
                consume();
                const take = Math.max(1800, Math.round((state.vault || 1000) * 0.45));
                p.cash += take;
                state.vault = Math.max(1000, (state.vault || 1000) - take);
                Board3D.updateVaultCounter(state.vault);
                SFX.fanfare();
                Board3D.spawnFloatingCash(p.id, take);
                const vIdxS = Math.max(0, state.tiles.findIndex(x => x.type === 'vault'));
                if (Board3D.playCoinArc) Board3D.playCoinArc(vIdxS, p.pos, take);
                pushBroadcast('🧲', `${p.name} 啟動【聚富第抽水機】！`, `直接從金庫抽走 45% 翊幣（保底 1,800 翊幣）！`, 'gain', take);
                addLog(`🧲 ${p.name} 從聚富第抽走 ${fmt(take)}！`);
              } else if (it.id === 'any_door') {
                const mainTiles = state.tiles.filter(t => !t.isBranch && t.realm !== 'prime' && t.realm !== 'rich' && t.realm !== 'hell' && t.realm !== 'casino' && t.realm !== 'temple' && t.realm !== 'bank' && t.realm !== 'arena');
                const validIds = mainTiles.map(t => t.id);
                openTilePicker({
                  title: '🚪 【🔴神話】任意門：點擊主圈任意發光格傳送',
                  subtitle: '直接點擊棋盤上想去的任意主圈地塊，或展開清單選取',
                  validTileIds: validIds,
                  colorHex: 0xec4899,
                  btnCls: 'btn-danger',
                  renderLabel: (tid) => `#${tid} ${state.tiles[tid].icon || ''} ${state.tiles[tid].name}`,
                  onPick: async (destId) => {
                    consume();
                    p.cash += 1500;
                    Board3D.spawnFloatingCash(p.id, 1500);
                    SFX.fanfare();
                    if (teleportPlayerSmooth) {
                      await teleportPlayerSmooth(p, destId, { colorHex: 0xec4899, isSandbox: ctx.isSandbox });
                      if (!ctx.isSandbox) await new Promise(r => setTimeout(r, 350));
                    }
                    else { p.pos = destId; Board3D.syncPlayers(state.players); }
                    if (destId === 0) {
                      if ((p.reverseStartDebt || 0) > 0) {
                        p.reverseStartDebt--;
                        addLog(`🚪 ${p.name} 用任意門飛到起點，抵銷先前逆行跨越紀錄（不重複領薪）。`);
                      } else {
                        let goSal = (typeof getBaseStartSalary === 'function') ? getBaseStartSalary(true) : 5500;
                        if (state.worldline === 'inflation' || state.isFrenzy) goSal = Math.round(goSal * 1.5);
                        if (state.kingLaw === 'double_salary') goSal *= 2;
                        if (p.doubleSalaryBuff > 0) { p.doubleSalaryBuff--; goSal *= 2; }
                        else if (Array.isArray(p.items) && p.items.includes('double_salary')) {
                          p.items.splice(p.items.indexOf('double_salary'), 1);
                          goSal *= 2;
                        }
                        if (Object.entries(state.boardState || {}).some(([tid, bs]) => bs && bs.owner === p.id && !bs.mortgaged && !bs.destroyed && state.tiles[tid] && state.tiles[tid].buffType === 'salary_up')) goSal += 1500;
                        if (p.stats && (p.stats.angelVisits || 0) > 0 && (p.stats.demonVisits || 0) > 0) goSal += 500;
                        p.cash += goSal;
                        Board3D.spawnFloatingCash(p.id, goSal);
                        pushBroadcast('🚪', `${p.name} 任意門直飛發薪日！`, `精準降落領取 ${fmt(goSal)}（含所有發薪加成）！`, 'gain', goSal);
                        addLog(`🚪 ${p.name} 用任意門直飛發薪日領取 ${fmt(goSal)}！`);
                      }
                    } else {
                      const tObj = state.tiles[destId];
                      pushBroadcast('🚪', `${p.name} 發動神話【任意門】！`, `領取 +1,500 翊幣時空躍遷紅利並傳送至【${tObj ? tObj.name : '#' + destId}】！`, 'gain', 1500);
                      addLog(`🚪 ${p.name} 使用任意門直接傳送至 #${destId} ${tObj ? tObj.name : ''}！`);
                    }
                    syncCloud();
                    if (resolveLanding) resolveLanding(p);
                  }
                });
                return;
              } else if (it.id === 'golden_plot') {
                const alreadyHas = Object.values(state.boardState).some(bs => bs && bs.owner === p.id && bs.goldenPlot);
                if (alreadyHas) {
                  Board3D.showBanner('🌟 你已經擁有 1 塊【黃金地段】了（每人上限 1 塊）！');
                  return;
                }
                const myProps = Object.entries(state.boardState).filter(([tid, bs]) =>
                  bs && bs.owner === p.id && !bs.mortgaged && state.tiles[tid] && state.tiles[tid].type === 'prop'
                );
                if (myProps.length === 0) {
                  Board3D.showBanner('🌟 你名下尚無主圈地產可升級為黃金地段！');
                  return;
                }
                const opts = myProps.map(([tid, bs]) => {
                  const tObj = state.tiles[tid];
                  return `<option value="${tid}">#${tid} ${tObj.name} (Lv.${bs.level || 0})</option>`;
                }).join('');
                openModal(
                  '🌟 【🔴神話】地價暴漲券・黃金地段',
                  `<p style="font-size:13.5px;">選擇你名下 1 塊主圈地產，永久標記為<strong>黃金地段（基礎過路費 ×3 倍）</strong>：</p>
                   <select id="golden-plot-sel" style="width:100%;padding:8px;border-radius:8px;background:var(--input-bg);color:var(--text-main);border:1px solid var(--glass-border);">${opts}</select>`,
                  [
                    {
                      text: '🌟 永久升級為黃金地段 (×3)',
                      cls: 'btn-danger',
                      onClick: () => {
                        const tid = parseInt(document.getElementById('golden-plot-sel').value, 10);
                        const bs = state.boardState[tid];
                        const tObj = state.tiles[tid];
                        if (!bs || !tObj) return;
                        consume();
                        bs.goldenPlot = true;
                        bs.rentDoubleTurns = 0; // 不疊加租金翻倍券
                        Board3D.refreshTile(tid, p.color, customTileImages[tid] || null, `🌟${p.name}(×3)`, bs.level || 0);
                        SFX.fanfare();
                        Board3D.shakeCamera(0.65, 0.3);
                        pushBroadcast('🌟', `${p.name} 打造神話【黃金地段】！`, `【${tObj.name}】基礎過路費永久 ×3 倍！`, 'gain');
                        addLog(`🌟 ${p.name} 將【${tObj.name}】永久升級為黃金地段（基礎過路費 ×3）！`);
                        renderHUD(); syncCloud();
                      }
                    },
                    { text: '取消', cls: 'btn-outline' }
                  ],
                  true
                );
                return;
              }
              renderHUD();
          }
        },
        { text: '取消', cls: 'btn-outline' }
      ],
      true
    );
  }



  return { useItemFlow };
})();
