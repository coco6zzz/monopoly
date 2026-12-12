/* =========================================================
   獨立道具執行模組 (js/items.js - ITEM_ENGINE)
   負責處理全部 28 種道具的觸發邏輯，與主核心 game.js 完全解耦
   ========================================================= */
window.ITEM_ENGINE = (function () {
  function useItemFlow(ctx, p, slotIdx) {
    const {
      state, customTileImages, addLog, addToVault, calcRent, doRollDice,
      emitFx, endTurn, fmt, openModal, openTimedModal, pickRandomOtherPlayer, pickOtherPlayer, isGroupMonopoly,
      pushBroadcast, renderHUD, syncCloud, sendToJail, giveRandomItem, getNetWorth, resolveLanding, restoreTurnSnapshot, openTilePicker, destroyPrimeTile, teleportPlayerSmooth, swapPlayersSmooth, markFreshBuff, getBaseStartSalary, triggerCourtSummons, hasPrimeBuff, consumePlayerShield, openSkyHubModal, getEnabledItemPool, decrementOverclock
    } = ctx;

    const blockByShield = (target) => {
      if (!target) return { blocked: false, label: '', remaining: 0 };
      if (typeof consumePlayerShield === 'function') return consumePlayerShield(target);
      if ((target.trashShieldTurns || 0) > 0) { target.trashShieldTurns--; return { blocked: true, label: '🗑️垃圾桶護體', remaining: target.trashShieldTurns }; }
      if ((target.chaliShieldTurns || 0) > 0) { target.chaliShieldTurns--; return { blocked: true, label: '🛡️茶哩王盾牌', remaining: target.chaliShieldTurns }; }
      return { blocked: false, label: '', remaining: 0 };
    };
    // 😈 v15.8.2 惡魔陣營額外掠奪（嚴格置於 useItemFlow 頂層，且僅於確認攻擊真正命中未被護盾擋下後才發動！）
    const applyDemonLoot = (targetPlayer) => {
      if (!targetPlayer || targetPlayer.id === p.id || targetPlayer.bankrupt) return;
      if (p.faction !== 'demon' || (p.factionLevel || 0) <= 0) return;
      const atkBonus = [0, 300, 500, 700][Math.min(3, p.factionLevel)] || 300;
      const stealAmt = Math.min(atkBonus, Math.max(0, targetPlayer.cash));
      if (stealAmt > 0) {
        targetPlayer.cash -= stealAmt;
        p.cash += stealAmt;
        Board3D.spawnFloatingCash(targetPlayer.id, -stealAmt);
        Board3D.spawnFloatingCash(p.id, stealAmt);
        addLog(`😈 ${p.name}【惡魔魔紋 Lv.${p.factionLevel}】命中發動！額外掠奪 ${targetPlayer.name} +${fmt(stealAmt)}！`);
      }
    };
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

    const isOverclocked = Boolean(p.overclockedItems && (p.overclockedItems[itemId] || 0) > 0);
    const exTag = isOverclocked ? '⚡[超頻EX] ' : '';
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
      if (isOverclocked && p.overclockedItems && p.overclockedItems[itemId] > 0) {
        p.overclockedItems[itemId]--;
        if (p.overclockedItems[itemId] <= 0) delete p.overclockedItems[itemId];
      }
      const briefTxt = (GAME_DATA.getBrief ? GAME_DATA.getBrief('item', it.id) : '') || it.desc;
      const actorTitle = targetPlayer && targetPlayer.id !== p.id
        ? `${p.name} → ${targetPlayer.name}｜使用【${exTag}${it.name}】`
        : `${p.name} 使用道具【${exTag}${it.name}】`;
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
      `🎒 使用道具：${exTag}${it.name}`,
      `<div style="display:flex;align-items:center;gap:12px;"><div style="width:52px;height:52px;flex-shrink:0;">${it.svg}</div><div><strong>${it.type}</strong><p style="margin:4px 0 0;">${it.desc}</p></div></div>`,
      [
        {
          text: '⚡ 確認使用',
          cls: 'btn-gold',
          onClick: () => {
            if (it.id === 'glasses') { consume(); const durG = isOverclocked ? 6 : 3; p.halfRentTurns = Math.max(p.halfRentTurns || 0, durG); if (markFreshBuff) markFreshBuff(p, 'halfRentTurns'); Board3D.showBanner(`👓 ${exTag}過路費對半砍 ${durG} 回合！`); addLog(`👓 ${p.name} 戴上【${exTag}對半的眼鏡】：${durG} 回合付租打 5 折！`); renderHUD(); }
            else if (it.id === 'fingers') { consume(); p.middleFingerShield = true; if (isOverclocked) { p.cash += 800; p.freePassShield = (p.freePassShield || 0) + 1; Board3D.spawnFloatingCash(p.id, 800); } Board3D.showBanner(`🖕 ${exTag}兩根中指護盾啟動！`); addLog(`🖕 ${p.name} 啟動【${exTag}兩根中指護盾】${isOverclocked ? '並額外獲 +800 翊幣與免費通行盾 ×1' : ''}！`); renderHUD(); }
            else if (it.id === 'chali_shield') { consume(); const addC = isOverclocked ? 4 : 2; p.chaliShieldTurns = Math.min(6, (p.chaliShieldTurns || 0) + addC); const healed = (p.legFractureTurns || 0) > 0 || (p.internalInjuryTurns || 0) > 0 || (p.wristSprainTurns || 0) > 0; p.legFractureTurns = 0; p.internalInjuryTurns = 0; p.wristSprainTurns = 0; pushBroadcast('🛡️', `${p.name} 啟動【${exTag}茶哩王盾牌】！`, `獲得 ${addC} 次防護（目前共 ${p.chaliShieldTurns} 次・計次消耗）${healed ? '，並立即治癒所有角鬥傷勢' : ''}！`, 'gain'); renderHUD(); }
            else if (it.id === 'hotpot') { consume(); p.doubleDiceNext = true; if (isOverclocked) { p.cash += 600; Board3D.spawnFloatingCash(p.id, 600); } Board3D.showBanner(`🍲 ${exTag}臭臭鍋發威！本回合雙倍衝刺！`); addLog(`🍲 ${p.name} 吃下【${exTag}爆辣三媽臭臭鍋】：本次步數 ×2${isOverclocked ? '＋領 600 補貼' : ''}！`); renderHUD(); }
            else if (it.id === 'agenda') {
              const lawDur = isOverclocked ? 5 : 3;
              openModal(`📜 ${exTag}國王議程：請立法 ${lawDur} 回合`, '<p>選擇一項全場強制生效的法案：</p>', [
                { text: '🏗️ 全場蓋房半價', cls: 'btn-gold', onClick: () => { consume(); state.kingLaw = 'half_build'; state.kingLawTurns = lawDur; pushBroadcast('📜', `${p.name} 立法：全場蓋房半價！`, `持續 ${lawDur} 回合`, 'event'); addLog(`📜 國王立法：全場蓋房半價 ${lawDur} 回合！`); } },
                { text: '💸 全場過路費翻倍', cls: 'btn-danger', onClick: () => { consume(); state.kingLaw = 'double_rent'; state.kingLawTurns = lawDur; pushBroadcast('📜', `${p.name} 立法：全場過路費翻倍！`, `持續 ${lawDur} 回合`, 'event'); addLog(`📜 國王立法：全場過路費翻倍 ${lawDur} 回合！`); } },
                { text: '💰 全場發薪日翻倍', cls: 'btn-primary', onClick: () => { consume(); state.kingLaw = 'double_salary'; state.kingLawTurns = lawDur; pushBroadcast('📜', `${p.name} 立法：全場發薪日翻倍！`, `持續 ${lawDur} 回合！`, 'gain'); addLog(`📜 國王立法：全場發薪日翻倍 ${lawDur} 回合！`); } }
              ], true);
            }
            else if (it.id === 'roadblock' || it.id === 'landmine') {
              const mainN = state.tiles.filter(t => !t.isBranch && t.realm !== 'prime' && t.realm !== 'rich' && t.realm !== 'hell' && t.realm !== 'casino' && t.realm !== 'temple' && t.realm !== 'bank' && t.realm !== 'arena' && t.realm !== 'vault_island' && t.realm !== 'workshop').length || (state.opts.boardSize || 32);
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
                  if (isOverclocked && p.items.length < 4) {
                    p.items.push(it.id);
                    p._extraItemQuotaThisTurn = (p._extraItemQuotaThisTurn || 0) + 1;
                  }
                  const exTrapNote = isOverclocked ? '（⚡超頻EX：立即補回 1 張同款陷阱且本回上限 +1！）' : '';
                  if (it.id === 'roadblock') {
                    state.roadblocks[tid] = { ownerId: p.id };
                    Board3D.setRoadblock(tid, true);
                    pushBroadcast('🚧', `${p.name} 擺放【${exTag}三角錐路障】`, `設置於 #${tid} ${state.tiles[tid].name}，下位對手撞上即停步！${exTrapNote}`, 'event', null, false, '撞上路障強制停在該格（不擋施放者）');
                    addLog(`🚧 ${p.name} 在 #${tid} ${state.tiles[tid].name} 擺下了 3D 三角錐路障！${exTrapNote}`);
                  } else {
                    state.landmines[tid] = { ownerId: p.id };
                    Board3D.setLandmine(tid, true);
                    pushBroadcast('💣', `${p.name} 埋設【${exTag}實體地雷】`, `埋藏於 #${tid} ${state.tiles[tid].name}，下位對手踩中即炸飛！${exTrapNote}`, 'event', null, false, '踩中罰 1,200 翊幣進聚富第並關小黑屋（不炸自己）');
                    addLog(`💣 ${p.name} 在 #${tid} ${state.tiles[tid].name} 埋下了 3D 實體地雷！${exTrapNote}`);
                  }
                  renderHUD();
                  syncCloud();
                }
              });
            }
            else if (it.id === 'scooter') {
              const mainN = state.tiles.filter(t => !t.isBranch && t.realm !== 'prime' && t.realm !== 'rich' && t.realm !== 'hell' && t.realm !== 'casino' && t.realm !== 'temple' && t.realm !== 'bank' && t.realm !== 'arena' && t.realm !== 'vault_island' && t.realm !== 'workshop').length || (state.opts.boardSize || 32);
              const dir = state.worldline === 'reverse' ? -1 : 1;
              const validIds = [];
              const maxSc = isOverclocked ? 18 : 12;
              for (let s = 1; s <= maxSc; s++) validIds.push((p.pos + dir * s + mainN) % mainN);
              openTilePicker({
                title: '🛵 跨殺小歐兜賣：點擊棋盤發光格飆車',
                subtitle: `直接點選前方 1–${maxSc} 格發光地塊衝刺，或展開清單選步數`,
                validTileIds: validIds,
                colorHex: 0xec4899,
                btnCls: 'btn-primary',
                renderLabel: (tid, idx) => `前進 ${idx + 1} 格 (#${tid} ${state.tiles[tid].name})`,
                onPick: (tid) => {
                  const step = validIds.indexOf(tid) + 1;
                  if (step > 0) { consume(); p._scooterScareAmt = isOverclocked ? 1000 : 500; doRollDice(step); }
                }
              });
            }
            else if (it.id === 'pigeon') {
              openModal('🕊️ 蛋黃鴿：選擇使用方式', '<p>選自己原地躺平，或直接指定一位其他玩家放鴿子！</p>', [
                {
                  text: '🛏️ 對自己（領 +450 翊幣＋1 回合免路障/香蕉皮）',
                  cls: 'btn-primary',
                  onClick: () => {
                    consume(null);
                    const selfG = isOverclocked ? 1000 : 450; const tImm = isOverclocked ? 2 : 1;
                    p.cash += selfG;
                    p.trapImmuneTurns = Math.max(p.trapImmuneTurns || 0, tImm);
                    if (markFreshBuff) markFreshBuff(p, 'trapImmuneTurns');
                    Board3D.spawnFloatingCash(p.id, selfG);
                    pushBroadcast('🕊️', `${p.name} 原地躺平領津貼！`, `領取 +${fmt(selfG)} 並獲 ${tImm} 回合路障／香蕉皮免疫，結束本回合！`, 'gain', selfG);
                    addLog(`🕊️ ${p.name} 原地躺平領取 ${fmt(selfG)} 並獲 ${tImm} 回合免陷阱，結束本回合。`);
                    endTurn();
                  }
                },
                {
                  text: '🎯 指定 1 位對手放鴿子！',
                  cls: 'btn-gold',
                  onClick: () => {
                    const runPigeonOn = (t) => {
                      if (!t) { Board3D.showBanner('場上沒有其他存活目標！'); return; }
                      consume(t);
                      const _blkPg = blockByShield(t);
                      if (_blkPg.blocked) {
                        pushBroadcast('🛡️', `${t.name} 的${_blkPg.label}擋下了蛋黃鴿！`, `消耗 1 次護盾（剩餘 ${_blkPg.remaining} 次）`, 'gain');
                        addLog(`🛡️ ${t.name} 消耗 1 次${_blkPg.label}擋下了 ${p.name} 的蛋黃鴿（剩餘 ${_blkPg.remaining} 次）！`);
                      } else {
                        t.skipTurns++;
                        const fine = Math.min(isOverclocked ? 1200 : 500, Math.max(0, t.cash));
                        if (fine > 0) {
                          t.cash -= fine; p.cash += fine; applyDemonLoot(t);
                          Board3D.spawnFloatingCash(t.id, -fine); Board3D.spawnFloatingCash(p.id, fine);
                        }
                        pushBroadcast('🕊️', `${p.name} 指定放了 ${t.name} 鴿子！`, `${t.name} 下回合暫停行動，並被順搶 ${fmt(fine)} 違約金！`, 'event', fine);
                        addLog(`🕊️ ${p.name} 指定放了 ${t.name} 鴿子並搶走 ${fmt(fine)} 違約金！`);
                      }
                      renderHUD(); syncCloud();
                    };
                    if (pickOtherPlayer) pickOtherPlayer(p, '🕊️ 蛋黃鴿：指定 1 位對手放鴿子', runPigeonOn, { allowCancel: true });
                    else runPigeonOn(pickRandomOtherPlayer(p));
                  }
                }
              ], true);
            }
            else if (it.id === 'zhewei_fist') {
              const runFistOn = (t) => {
                if (!t) { Board3D.showBanner('場上沒有其他存活目標！'); return; }
                consume(t);
                const _blkZf = blockByShield(t);
                if (_blkZf.blocked) {
                  pushBroadcast('🛡️', `${t.name} 的${_blkZf.label}擋下了喆威鐵拳！`, `消耗 1 次護盾（剩餘 ${_blkZf.remaining} 次）`, 'gain');
                  addLog(`🛡️ ${t.name} 消耗 1 次${_blkZf.label}擋下了 ${p.name} 的喆威鐵拳（剩餘 ${_blkZf.remaining} 次）！`);
                  renderHUD(); syncCloud();
                  return;
                }
                const ownedPrimes = Object.entries(state.boardState).filter(([tid, bs]) => bs && bs.owner === t.id && !bs.destroyed && !(bs.holyShieldTurns > 0) && state.tiles[tid] && state.tiles[tid].type === 'prime_buff');
                const owned = Object.entries(state.boardState).filter(([tid, bs]) => bs.owner === t.id && bs.level > 0 && !(bs.holyShieldTurns > 0) && state.tiles[tid] && state.tiles[tid].type !== 'prime_buff').sort((a, b) => b[1].level - a[1].level);
                if (ownedPrimes.length > 0 && (owned.length === 0 || Math.random() < 0.40)) {
                  const [pTid] = ownedPrimes[Math.floor(Math.random() * ownedPrimes.length)];
                  const loot = Math.min(isOverclocked ? 2400 : 1200, Math.max(0, t.cash));
                  t.cash -= loot; p.cash += loot; applyDemonLoot(t);
                  Board3D.spawnFloatingCash(t.id, -loot); Board3D.spawnFloatingCash(p.id, loot); if (Board3D.playCoinArc) Board3D.playCoinArc(t.pos, p.pos, loot);
                  if (destroyPrimeTile) destroyPrimeTile(parseInt(pTid, 10), p.name, '👊', `喆威鐵拳（另掠奪 ${fmt(loot)}）`);
                } else if (owned.length > 0) {
                  const [tid, bs] = owned[0];
                  bs.level = Math.max(0, bs.level - (isOverclocked ? 2 : 1));
                  const loot = Math.min(isOverclocked ? 2400 : 1200, Math.max(0, t.cash));
                  t.cash -= loot; p.cash += loot; applyDemonLoot(t);
                  Board3D.spawnFloatingCash(t.id, -loot); Board3D.spawnFloatingCash(p.id, loot); if (Board3D.playCoinArc) Board3D.playCoinArc(t.pos, p.pos, loot);
                  Board3D.updateHouse(tid, bs.level, t.color, true);
                  Board3D.refreshTile(tid, t.color, customTileImages[tid] || null, t.name, bs.level);
                  SFX.fanfare();
                  pushBroadcast('👊', `${p.name} 喆威鐵拳指定暴擊 ${t.name}！`, `${state.tiles[tid].name} 震掉 1 級並掠奪 ${fmt(loot)}！`, 'gain', loot);
                  addLog(`👊 ${p.name} 用【喆威鐵拳】指定震掉 ${t.name} 的 ${state.tiles[tid].name} 1 級並掠奪 ${fmt(loot)}！`);
                } else {
                  const loot = Math.min(isOverclocked ? 3600 : 1800, Math.max(0, t.cash));
                  t.cash -= loot; p.cash += loot; applyDemonLoot(t);
                  Board3D.spawnFloatingCash(t.id, -loot); Board3D.spawnFloatingCash(p.id, loot); if (Board3D.playCoinArc) Board3D.playCoinArc(t.pos, p.pos, loot);
                  SFX.fanfare();
                  pushBroadcast('👊', `${p.name} 喆威鐵拳指定暴擊 ${t.name}！`, `無房可拆，直接掠奪 ${fmt(loot)} 進自己口袋！`, 'gain', loot);
                  addLog(`👊 ${p.name} 用【喆威鐵拳】指定重創 ${t.name} 並掠奪 ${fmt(loot)}！`);
                }
                renderHUD(); syncCloud();
              };
              if (pickOtherPlayer) pickOtherPlayer(p, '👊 傳說【喆威鐵拳】：指定 1 位對手重擊', runFistOn, { allowCancel: true });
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
              // 🎯 v15.9.0 全面開放玩家透過【直立式頭像點名小卡】指定目標對手！
              const runTargetedItemOn = (t) => {
                if (!t) { Board3D.showBanner('場上沒有其他存活目標！'); return; }
                consume(t);
                const _blkRnd = blockByShield(t);
                if (_blkRnd.blocked) {
                  pushBroadcast('🛡️', `${t.name} 的${_blkRnd.label}擋下了【${it.name}】！`, `消耗 1 次護盾（剩餘 ${_blkRnd.remaining} 次）`, 'gain');
                  addLog(`🛡️ ${t.name} 消耗 1 次${_blkRnd.label}擋下了 ${p.name} 的【${it.name}】（剩餘 ${_blkRnd.remaining} 次）！`);
                  renderHUD(); syncCloud();
                  return;
                }
                applyDemonLoot(t);
                if (it.id === 'iphone6') {
                  const isMythicId = (id) => { const d = GAME_DATA.ITEMS.find(x => x.id === id); return d && d.rarity === 'mythic'; };
                  let stealIdx = t.items.findIndex(id => id !== 'stinky_poop' && !isMythicId(id));
                  if (stealIdx === -1) stealIdx = t.items.findIndex(id => id !== 'stinky_poop');
                  if (stealIdx !== -1) {
                    const stolenId = t.items.splice(stealIdx, 1)[0];
                    if (typeof decrementOverclock === 'function') decrementOverclock(t, stolenId);
                    const stolenDef = GAME_DATA.ITEMS.find(x => x.id === stolenId);
                    if (p.items.length < 4) p.items.push(stolenId);
                    if (isOverclocked) { const exGrab = Math.min(1000, Math.max(0, t.cash)); if (exGrab > 0) { t.cash -= exGrab; p.cash += exGrab; Board3D.spawnFloatingCash(t.id, -exGrab); Board3D.spawnFloatingCash(p.id, exGrab); } }
                    SFX.fanfare();
                    pushBroadcast('📱', `${p.name} 用 iPhone6 鎖定 ${t.name} 順手牽羊！`, `直接偷走了【${stolenDef ? stolenDef.name : '神秘道具'}】！`, 'gain');
                    addLog(`📱 ${p.name} 用 iPhone6 指定從 ${t.name} 偷走【${stolenDef ? stolenDef.name : '道具'}】！`);
                  } else {
                    const ipGrab = Math.min(isOverclocked ? 2000 : 1000, Math.max(0, t.cash)); t.cash -= ipGrab; p.cash += ipGrab;
                    Board3D.spawnFloatingCash(t.id, -ipGrab); Board3D.spawnFloatingCash(p.id, ipGrab);
                    SFX.coin();
                    pushBroadcast('📱', `${p.name} 的 ${exTag}iPhone6 命中 ${t.name}！`, `對方沒道具可偷，直接搶走 ${fmt(ipGrab)}！`, 'gain', ipGrab);
                    addLog(`📱 ${p.name} 用 ${exTag}iPhone6 指定從 ${t.name} 搶走 ${fmt(ipGrab)}！`);
                  }
                } else if (it.id === 'haircut') {
                  const ownedPrimes = Object.entries(state.boardState).filter(([tid, bs]) => bs && bs.owner === t.id && !bs.destroyed && !(bs.holyShieldTurns > 0) && state.tiles[tid] && state.tiles[tid].type === 'prime_buff');
                  const owned = Object.entries(state.boardState).filter(([tid, bs]) => bs.owner === t.id && bs.level > 0 && !(bs.holyShieldTurns > 0) && state.tiles[tid] && state.tiles[tid].type !== 'prime_buff').sort((a, b) => b[1].level - a[1].level);
                  if (ownedPrimes.length > 0 && (owned.length === 0 || Math.random() < 0.35)) {
                    const [pTid] = ownedPrimes[Math.floor(Math.random() * ownedPrimes.length)];
                    if (destroyPrimeTile) destroyPrimeTile(parseInt(pTid, 10), p.name, '✂️', '國王理髮卷');
                  } else if (owned.length > 0) {
                    const [tid, bs] = owned[0];
                    const prevLvH = bs.level; bs.level = Math.max(0, bs.level - (isOverclocked ? 2 : 1)); const dropLvH = prevLvH - bs.level;
                    Board3D.updateHouse(tid, bs.level, t.color, true);
                    Board3D.refreshTile(tid, t.color, customTileImages[tid] || null, t.name, bs.level);
                    pushBroadcast('✂️', `${exTag}國王理髮卷指定命中 ${t.name}！`, `${state.tiles[tid].name} 被剪掉 ${dropLvH} 級建築！`, 'event');
                    addLog(`✂️ ${p.name} 用 ${exTag}理髮卷指定剪掉了 ${t.name} 的 ${state.tiles[tid].name} ${dropLvH} 級建築！`);
                  } else {
                    const cut = Math.round(Math.max(0, t.cash) * (isOverclocked ? 0.25 : 0.15));
                    const realCut = Math.min(cut, Math.max(0, t.cash)); t.cash -= realCut; addToVault(realCut, true);
                    const hPct = isOverclocked ? 25 : 15;
                    pushBroadcast('✂️', `${exTag}國王理髮卷指定命中 ${t.name}！`, `沒房子可剪，剪掉 ${hPct}% 翊幣！`, 'loss', -realCut);
                    addLog(`✂️ ${t.name} 沒房子，被剪掉 ${hPct}% 翊幣 (${fmt(realCut)}) 進聚富第！`);
                  }
                } else if (it.id === 'exam') {
                  t.pendingExam = true; if (isOverclocked) t.oneDieTurns = Math.max(t.oneDieTurns || 0, 1);
                  pushBroadcast('📝', `爆氣英文考卷指定砸中 ${t.name}！`, '對方下回合前須強制補考！', 'event');
                  addLog(`📝 ${p.name} 指定丟給 ${t.name} 一張爆氣英文考卷！`);
                } else if (it.id === 'bread') {
                  const bDur = isOverclocked ? 2 : 1; const bPay = isOverclocked ? 1000 : 500;
                  t.oneDieTurns = Math.max(t.oneDieTurns || 0, bDur); t.banItemTurns = Math.max(t.banItemTurns || 0, bDur); p.cash += bPay; Board3D.spawnFloatingCash(p.id, bPay);
                  Board3D.showBanner(`🍞 ${t.name} 被硬塞${exTag}扁麵包！${p.name} 順手拿 ${fmt(bPay)} 賠償！`);
                  pushBroadcast('🍞', `${exTag}被捶爆的麵包指定塞進 ${t.name} 嘴裡！`, `對方 ${bDur} 回合限單骰＋禁道具，施放者領 +${fmt(bPay)}！`, 'event', bPay);
                  addLog(`🍞 ${p.name} 指定把扁麵包硬塞進 ${t.name} 嘴裡！`);
                } else if (it.id === 'curry_bat') {
                  const mainN = state.tiles.filter(x => !x.isBranch).length || (state.opts.boardSize || 32);
                  const dirSign = Math.random() < 0.5 ? 1 : -1;
                  const curMainT = t.pos < mainN ? t.pos : 0;
                  const batDist = isOverclocked ? 8 : 5; const batPay = isOverclocked ? 2000 : 1000;
                  if (dirSign === -1 && curMainT < batDist) t.reverseStartDebt = (t.reverseStartDebt || 0) + 1;
                  const isDetainedCb = Boolean((t.inJail || 0) > 0 || (t.officeTurns || 0) > 0 || (t.companyTurns || 0) > 0 || (t.hugTreeTurns || 0) > 0);
                  const destT = (curMainT + dirSign * batDist + mainN) % mainN;
                  t.oneDieTurns = Math.max(t.oneDieTurns || 0, isOverclocked ? 2 : 1);
                  const realBat = Math.min(batPay, Math.max(0, t.cash));
                  t.cash -= realBat; p.cash += realBat;
                  Board3D.spawnFloatingCash(t.id, -realBat); Board3D.spawnFloatingCash(p.id, realBat);
                  if (!isDetainedCb) {
                    if (teleportPlayerSmooth) teleportPlayerSmooth(t, destT, { colorHex: 0xf59e0b, isSandbox: ctx.isSandbox });
                    else { t.pos = destT; Board3D.syncPlayers(state.players); }
                  }
                  const moveTxtCb = isDetainedCb ? '對方禁閉／抱樹中免疫位移，改直接限單骰並搶' : `一棒打飛 ${dirSign > 0 ? '前進' : '倒退'} ${batDist} 格、限單骰並搶`;
                  pushBroadcast('🏏', `${exTag}咖哩大棒指定揮中 ${t.name}！`, `${moveTxtCb} ${fmt(realBat)}！`, 'event', realBat);
                  addLog(`🏏 ${p.name} 用【${exTag}咖哩大棒】指定把 ${t.name} 打飛 ${batDist} 格並搶走 ${fmt(realBat)}！`);
                }
                renderHUD(); syncCloud();
              };
              const pickTitleMap = {
                iphone6: `📱 ${exTag}iPhone6：指定 1 位對手偷道具／搶錢`,
                haircut: `✂️ ${exTag}國王理髮卷：指定 1 位對手拆房／剪錢`,
                exam: `📝 ${exTag}爆氣英文考卷：指定 1 位對手下回補考`,
                bread: `🍞 ${exTag}被捶爆的麵包：指定 1 位對手限單骰禁道具`,
                curry_bat: `🏏 ${exTag}咖哩大棒：指定 1 位對手一棒打飛`
              };
              if (pickOtherPlayer) pickOtherPlayer(p, pickTitleMap[it.id] || `🎯 指定【${it.name}】目標`, runTargetedItemOn, { allowCancel: true });
              else runTargetedItemOn(pickRandomOtherPlayer(p));
            } else if (it.id === 'remote_dice') {
                if (p.isAI) {
                  consume();
                  doRollDice(Math.floor(Math.random() * 6) + 1);
                  return;
                }
                const mainN = state.tiles.filter(t => !t.isBranch && t.realm !== 'prime' && t.realm !== 'rich' && t.realm !== 'hell' && t.realm !== 'casino' && t.realm !== 'temple' && t.realm !== 'bank' && t.realm !== 'arena' && t.realm !== 'vault_island' && t.realm !== 'workshop').length || (state.opts.boardSize || 32);
                const dir = state.worldline === 'reverse' ? -1 : 1;
                const validIds = [];
                const maxRd = isOverclocked ? 10 : 6;
                for (let s = 1; s <= maxRd; s++) validIds.push((p.pos + dir * s + mainN) % mainN);
                openTilePicker({
                  title: `🎲 ${exTag}遙控骰子：直接點擊前方 1–${maxRd} 格`,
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
                const runMagnetOn = (t) => {
                  if (!t) { Board3D.showBanner('場上沒有其他對手可吸引！'); return; }
                  consume(t);
                  const _blkMg = blockByShield(t);
                  if (_blkMg.blocked) {
                    pushBroadcast('🛡️', `${t.name} 的${_blkMg.label}擋下了強力磁鐵！`, `消耗 1 次護盾（剩餘 ${_blkMg.remaining} 次）`, 'gain');
                    addLog(`🛡️ ${t.name} 消耗 1 次${_blkMg.label}擋下了強力磁鐵（剩餘 ${_blkMg.remaining} 次）！`);
                    renderHUD(); syncCloud();
                    return;
                  }
                  const isDetainedMg = Boolean((t.inJail || 0) > 0 || (t.officeTurns || 0) > 0 || (t.companyTurns || 0) > 0 || (t.hugTreeTurns || 0) > 0);
                  const pullAnim = isDetainedMg
                    ? Promise.resolve()
                    : (teleportPlayerSmooth
                      ? teleportPlayerSmooth(t, p.pos, { colorHex: 0x38bdf8, isSandbox: ctx.isSandbox })
                      : (() => { t.pos = p.pos; Board3D.syncPlayers(state.players); return Promise.resolve(); })());
                  pullAnim.then(() => {
                    const curTile = state.tiles[p.pos];
                    const tName = curTile ? curTile.name : `#${p.pos}`;
                    const bs = state.boardState[p.pos];
                    const isMyProp = bs && bs.owner === p.id && curTile && curTile.type !== 'prime_buff';
                    const rawRentM = (isMyProp && calcRent) ? calcRent(p.pos) : 0;
                    const rentAmt = isOverclocked ? Math.round(rawRentM * 1.5) : rawRentM;
                    if (rentAmt > 0) {
                      const realMagR = Math.min(rentAmt, Math.max(0, t.cash)); t.cash -= realMagR; p.cash += realMagR; applyDemonLoot(t);
                      SFX.fanfare();
                      Board3D.spawnFloatingCash(t.id, -realMagR);
                      Board3D.spawnFloatingCash(p.id, realMagR);
                      pushBroadcast('🧲', `${p.name} 磁鐵吸雷成功！`, `把 ${t.name} 吸進【${tName}】當場強收過路費 ${fmt(realMagR)}！`, 'gain', realMagR);
                      addLog(`🧲 ${p.name} 用強力磁鐵指定將 ${t.name} 吸到自家【${tName}】，當場收取過路費 ${fmt(realMagR)}！`);
                    } else {
                      const fee = isOverclocked ? 1500 : 600;
                      const realMagF = Math.min(fee, Math.max(0, t.cash)); t.cash -= realMagF; p.cash += realMagF; applyDemonLoot(t);
                      SFX.coin();
                      Board3D.spawnFloatingCash(t.id, -realMagF);
                      Board3D.spawnFloatingCash(p.id, realMagF);
                      pushBroadcast('🧲', `${p.name} 啟動${exTag}強力磁鐵！`, `把 ${t.name} 吸到【${tName}】並順手吸走 ${fmt(realMagF)}！`, 'gain', realMagF);
                      addLog(`🧲 ${p.name} 用${exTag}強力磁鐵指定把 ${t.name} 吸到 ${tName} 並吸走 ${fmt(realMagF)}！`);
                    }
                    renderHUD(); syncCloud();
                  });
                };
                if (pickOtherPlayer) pickOtherPlayer(p, `🧲 ${exTag}強力磁鐵：指定 1 位對手吸到你面前`, runMagnetOn, { allowCancel: true });
                else runMagnetOn(pickRandomOtherPlayer(p));
              } else if (it.id === 'swap_pos') {
                const runSwapOn = (t) => {
                  if (!t) { Board3D.showBanner('場上沒有其他對手可互換！'); return; }
                  consume(t);
                  const _blkSw = blockByShield(t);
                  if (_blkSw.blocked) {
                    pushBroadcast('🛡️', `${t.name} 的${_blkSw.label}擋下了乾坤大挪移！`, `消耗 1 次護盾（剩餘 ${_blkSw.remaining} 次）`, 'gain');
                    addLog(`🛡️ ${t.name} 消耗 1 次${_blkSw.label}擋下了乾坤大挪移（剩餘 ${_blkSw.remaining} 次）！`);
                    renderHUD(); syncCloud();
                    return;
                  }
                  const isDetainedSw = Boolean((t.inJail || 0) > 0 || (t.officeTurns || 0) > 0 || (t.companyTurns || 0) > 0 || (t.hugTreeTurns || 0) > 0);
                  const oldMyPos = p.pos;
                  const oldTargetPos = t.pos;
                  if (!isDetainedSw) {
                    if (swapPlayersSmooth) swapPlayersSmooth(p, t, { colorHex: 0xa855f7, isSandbox: ctx.isSandbox });
                    else { p.pos = oldTargetPos; t.pos = oldMyPos; Board3D.syncPlayers(state.players); }
                  }

                  const steal = Math.max(isOverclocked ? 1600 : 800, Math.round(Math.max(0, t.cash) * (isOverclocked ? 0.20 : 0.10)));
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
                  const realSw = Math.min(totalGain, Math.max(0, t.cash)); t.cash -= realSw; p.cash += realSw; applyDemonLoot(t);
                  SFX.fanfare();
                  Board3D.spawnFloatingCash(t.id, -realSw);
                  Board3D.spawnFloatingCash(p.id, realSw);
                  pushBroadcast('🔄', `${p.name} 發動傳說【${exTag}乾坤大挪移】！`, `指定與 ${t.name} 互換位置並洗劫 ${fmt(realSw)}${rentNote}！`, 'gain', realSw);
                  addLog(`🔄 ${p.name} 發動乾坤大挪移指定與 ${t.name} 互換位置，共奪得 ${fmt(realSw)}！`);
                  renderHUD(); syncCloud();
                };
                if (pickOtherPlayer) pickOtherPlayer(p, `🔄 ${exTag}乾坤大挪移：指定 1 位對手互換位置並洗劫`, runSwapOn, { allowCancel: true });
                else runSwapOn(pickRandomOtherPlayer(p));
              } else if (it.id === 'free_pass') {
                consume();
                p.freePassShield = (p.freePassShield || 0) + (isOverclocked ? 2 : 1);
                SFX.coin();
                const fpCnt = isOverclocked ? 2 : 1;
                pushBroadcast('🛡️', `${p.name} 啟用【${exTag}免費通行證】！`, `獲得 ${fpCnt} 層免付過路費護盾！`, 'gain');
                addLog(`🛡️ ${p.name} 獲得了 ${fpCnt} 次免付過路費護盾！`);
              } else if (it.id === 'credit_card') {
                const runCardOn = (rich) => {
                  if (!rich) { Board3D.showBanner('場上沒有可盜刷的對象！'); return; }
                  consume(rich);
                  const _blkCc = blockByShield(rich);
                  if (_blkCc.blocked) {
                    pushBroadcast('🛡️', `${rich.name} 的${_blkCc.label}擋下了信用卡盜刷！`, `消耗 1 次護盾（剩餘 ${_blkCc.remaining} 次）`, 'gain');
                    addLog(`🛡️ ${rich.name} 消耗 1 次${_blkCc.label}擋下了信用卡盜刷（剩餘 ${_blkCc.remaining} 次）！`);
                  } else {
                    const steal = Math.min(Math.max(0, rich.cash), Math.max(isOverclocked ? 900 : 500, Math.round(Math.max(0, rich.cash) * (isOverclocked ? 0.20 : 0.12))));
                    rich.cash -= steal;
                    p.cash += steal; applyDemonLoot(rich);
                    SFX.coin();
                    Board3D.spawnFloatingCash(rich.id, -steal);
                    Board3D.spawnFloatingCash(p.id, steal);
                    pushBroadcast('💳', `${p.name} 指定盜刷 ${rich.name} 的信用卡！`, '成功轉走翊幣！', 'gain', steal);
                    addLog(`💳 ${p.name} 指定盜刷 ${rich.name} 獲得 ${fmt(steal)}！`);
                  }
                  renderHUD(); syncCloud();
                };
                if (pickOtherPlayer) pickOtherPlayer(p, `💳 ${exTag}信用卡盜刷：指定 1 位對手盜刷轉帳`, runCardOn, { allowCancel: true });
                else {
                  const othersCc = state.players.filter(o => o.id !== p.id && !o.bankrupt).sort((a, b) => b.cash - a.cash);
                  runCardOn(othersCc[0] || null);
                }
              } else if (it.id === 'rent_double') {
                const myProps = Object.entries(state.boardState)
                  .filter(([tid, bs]) => bs && bs.owner === p.id && !bs.mortgaged && !bs.goldenPlot && state.tiles[tid] && state.tiles[tid].type === 'prop')
                  .sort((a, b) => (state.tiles[b[0]].price || 0) - (state.tiles[a[0]].price || 0));
                if (myProps.length === 0) { Board3D.showBanner('你目前名下還沒有地產可以翻倍！'); return; }
                const applyRentDouble = (tid) => {
                  const bs = state.boardState[tid];
                  if (!bs) return;
                  consume();
                  const rdDur = isOverclocked ? 7 : 4;
                  bs.rentDoubleTurns = Math.max(bs.rentDoubleTurns || 0, rdDur);
                  bs.justRentDoubled = true;
                  SFX.fanfare();
                  pushBroadcast('📈', `${p.name} 對【${state.tiles[tid].name}】使用${exTag}租金翻倍券！`, `接下來 ${rdDur} 回合該地過路費直接 ×2 倍！`, 'gain');
                  addLog(`📈 ${p.name} 的 ${state.tiles[tid].name} 過路費翻倍 ${rdDur} 回合！`);
                  renderHUD(); syncCloud();
                };
                if (p.isAI || ctx.isSandbox || myProps.length === 1 || !openTilePicker) {
                  applyRentDouble(parseInt(myProps[0][0], 10));
                } else {
                  openTilePicker({
                    title: `📈 ${exTag}租金翻倍券：點選你要翻倍的自家地產`,
                    subtitle: '點擊 3D 發光格或展開清單挑選目標地產',
                    validTileIds: myProps.map(([k]) => parseInt(k, 10)),
                    colorHex: 0xfacc15,
                    btnCls: 'btn-gold',
                    renderLabel: (tid) => `#${tid} ${state.tiles[tid].name} (Lv.${(state.boardState[tid] && state.boardState[tid].level) || 0}｜原價 ${fmt(state.tiles[tid].price)})`,
                    onPick: applyRentDouble
                  });
                }
              } else if (it.id === 'shop_seal') {
                const oppProps = Object.entries(state.boardState)
                  .filter(([tid, bs]) => bs && bs.owner != null && bs.owner !== p.id && !bs.mortgaged && !(bs.holyShieldTurns > 0) && state.tiles[tid] && state.tiles[tid].type === 'prop')
                  .sort((a, b) => (state.tiles[b[0]].price || 0) - (state.tiles[a[0]].price || 0));
                if (oppProps.length === 0) { Board3D.showBanner('對手目前沒有可查封的地產！'); return; }
                const applyShopSeal = (tid) => {
                  const bs = state.boardState[tid];
                  if (!bs) return;
                  const owner = state.players[bs.owner];
                  consume(owner);
                  const _sealPassive = Boolean(owner && hasPrimeBuff && hasPrimeBuff(owner.id, 'all_boost'));
                  const _blkSeal = _sealPassive ? { blocked: true, label: '🌟萬界帝國核心王座', remaining: '∞' } : blockByShield(owner);
                  if (owner && _blkSeal.blocked) {
                    const sealBlkWhy = _sealPassive ? '🌟萬界帝國核心王座永久免疫查封' : `${_blkSeal.label}擋下（剩餘 ${_blkSeal.remaining} 次）`;
                    pushBroadcast('🛡️', `${owner.name} 擋下了強制封店貼條！`, sealBlkWhy, 'gain');
                    addLog(`🛡️ ${owner.name}（${sealBlkWhy}）擋下了 ${p.name} 的強制封店貼條！`);
                    renderHUD(); syncCloud();
                    return;
                  }
                  const sealT = isOverclocked ? 5 : 3; const rawSealFine = isOverclocked ? 1400 : 600;
                  bs.sealedTurns = Math.max(bs.sealedTurns || 0, sealT);
                  const sealFine = owner ? Math.min(rawSealFine, Math.max(0, owner.cash)) : 0;
                  if (owner && !owner.bankrupt) {
                    owner.cash -= sealFine; applyDemonLoot(owner);
                    addToVault(sealFine, true);
                    Board3D.spawnFloatingCash(owner.id, -sealFine);
                    const vIdxF = Math.max(0, state.tiles.findIndex(x => x.type === 'vault'));
                    if (Board3D.playCoinArc) Board3D.playCoinArc(owner.pos, vIdxF, sealFine);
                  }
                  SFX.alert();
                  pushBroadcast('🚧', `${p.name} ${exTag}查封了 ${owner.name} 的【${state.tiles[tid].name}】！`, `查封 ${sealT} 回合無法收租與蓋房，並對地主開罰 ${fmt(sealFine)} 進聚富第！`, 'event', -sealFine);
                  addLog(`🚧 ${p.name} 用${exTag}貼條指定查封了 ${owner.name} 的 ${state.tiles[tid].name}（${sealT} 回合）並罰款 ${fmt(sealFine)}！`);
                  renderHUD(); syncCloud();
                };
                if (p.isAI || ctx.isSandbox || oppProps.length === 1 || !openTilePicker) {
                  applyShopSeal(parseInt(oppProps[0][0], 10));
                } else {
                  openTilePicker({
                    title: `🚧 ${exTag}強制封店貼條：點選要查封的對手地產`,
                    subtitle: '點擊 3D 發光格或展開清單指定要封店的地產',
                    validTileIds: oppProps.map(([k]) => parseInt(k, 10)),
                    colorHex: 0xef4444,
                    btnCls: 'btn-danger',
                    renderLabel: (tid) => {
                      const ow = state.players[state.boardState[tid].owner];
                      return `#${tid} ${state.tiles[tid].name} (Lv.${state.boardState[tid].level || 0}｜地主：${ow ? ow.name : '?'})`;
                    },
                    onPick: applyShopSeal
                  });
                }
              } else if (it.id === 'free_build') {
                if ((p.frozenTurns || 0) > 0) { Board3D.showBanner('🧊 資產凍結期間禁止蓋房升級！'); return; }
                if ((p.creditTightenTurns || 0) > 0) { Board3D.showBanner('🏦 央行信用緊縮期間，本回合暫停蓋房！'); return; }
                const myUp = Object.entries(state.boardState)
                  .filter(([tid, bs]) => {
                    if (!bs || bs.owner !== p.id || bs.mortgaged || (bs.sealedTurns || 0) > 0) return false;
                    const tObj = state.tiles[tid];
                    if (!tObj || tObj.type !== 'prop') return false;
                    return (bs.level || 0) < 3;
                  })
                  .sort((a, b) => (state.tiles[b[0]].price || 0) - (state.tiles[a[0]].price || 0));
                if (myUp.length === 0) { Board3D.showBanner('你目前沒有可免費升級的未滿級主圈地產！'); return; }
                const applyFreeBuild = (tid) => {
                  const bs = state.boardState[tid];
                  if (!bs) return;
                  consume();
                  bs.level = Math.min(3, (bs.level || 0) + (isOverclocked ? 2 : 1));
                  if (hasPrimeBuff && hasPrimeBuff(p.id, 'build_disc')) { bs.holyShieldTurns = Math.max(bs.holyShieldTurns || 0, 2); bs.justShielded = true; }
                  SFX.build();
                  Board3D.updateHouse(tid, bs.level, p.color);
                  Board3D.refreshTile(tid, p.color, customTileImages[tid] || null, p.name, bs.level);
                  pushBroadcast('🔨', `${p.name} 使用【${exTag}免費違建包】！`, `【${state.tiles[tid].name}】免費進化為 Lv.${bs.level} 建築！`, 'gain');
                  addLog(`🔨 ${p.name} 指定將 ${state.tiles[tid].name} 免費升級至 Lv.${bs.level}！`);
                  renderHUD(); syncCloud();
                };
                if (p.isAI || ctx.isSandbox || myUp.length === 1 || !openTilePicker) {
                  applyFreeBuild(parseInt(myUp[0][0], 10));
                } else {
                  openTilePicker({
                    title: `🔨 ${exTag}免費違建包：點選要免費升級的自家地產`,
                    subtitle: '點擊 3D 發光格或展開清單指定要加蓋的地產',
                    validTileIds: myUp.map(([k]) => parseInt(k, 10)),
                    colorHex: 0x10b981,
                    btnCls: 'btn-gold',
                    renderLabel: (tid) => `#${tid} ${state.tiles[tid].name} (現 Lv.${state.boardState[tid].level || 0} → Lv.${Math.min(3, (state.boardState[tid].level || 0) + (isOverclocked ? 2 : 1))})`,
                    onPick: applyFreeBuild
                  });
                }
              } else if (it.id === 'force_buy') {
                if ((p.frozenTurns || 0) > 0) { Board3D.showBanner('🧊 資產凍結期間禁止買地或徵收地產！'); return; }
                if ((p.creditTightenTurns || 0) > 0) { Board3D.showBanner('🏦 央行信用緊縮期間，本回合暫停購地與徵收！'); return; }
                const targets = Object.entries(state.boardState)
                  .filter(([tid, bs]) => bs && bs.owner != null && bs.owner !== p.id && (bs.level || 0) <= 2 && !(bs.holyShieldTurns > 0) && state.tiles[tid] && state.tiles[tid].type === 'prop')
                  .sort((a, b) => (state.tiles[b[0]].price || 0) - (state.tiles[a[0]].price || 0));
                if (targets.length === 0) { Board3D.showBanner('場上沒有 Lv.2 以下的對手地產可徵收！'); return; }
                const applyForceBuy = (tid) => {
                  const bs = state.boardState[tid];
                  const tile = state.tiles[tid];
                  if (!bs || !tile) return;
                  const cost = Math.round(tile.price * (isOverclocked ? 0.3 : 0.6));
                  if (p.cash < cost) { Board3D.showBanner(`翊幣不足！徵收【${tile.name}】需要 ${fmt(cost)}！`); return; }
                  const oldOwner = state.players[bs.owner];
                  consume(oldOwner);
                  const _blkFb = blockByShield(oldOwner);
                  if (oldOwner && _blkFb.blocked) {
                    pushBroadcast('🛡️', `${oldOwner.name} 的${_blkFb.label}擋下了強制徵收令！`, `消耗 1 次護盾（剩餘 ${_blkFb.remaining} 次）`, 'gain');
                    addLog(`🛡️ ${oldOwner.name} 消耗 1 次${_blkFb.label}擋下了 ${p.name} 的強制徵收令（剩餘 ${_blkFb.remaining} 次）！`);
                    renderHUD(); syncCloud();
                    return;
                  }
                  p.cash -= cost;
                  if (oldOwner) { oldOwner.cash += cost; applyDemonLoot(oldOwner); }
                  bs.owner = p.id;
                  bs.mortgaged = false;
                  bs.goldenPlot = false;
                  SFX.build();
                  Board3D.updateHouse(tid, bs.level || 0, p.color);
                  Board3D.refreshTile(tid, p.color, customTileImages[tid] || null, p.name, bs.level || 0);
                  Board3D.spawnFloatingCash(p.id, -cost);
                  if (oldOwner) Board3D.spawnFloatingCash(oldOwner.id, cost);
                  pushBroadcast('📜', `${p.name} 發動【${exTag}強制徵收令】！`, `以 ${fmt(cost)} 強行收購 ${oldOwner ? oldOwner.name : '對手'} 的【${tile.name}】！`, 'event', -cost);
                  addLog(`📜 ${p.name} 指定以 ${fmt(cost)} 強制徵收了 ${tile.name}！`);
                  renderHUD(); syncCloud();
                };
                const affordableTargets = targets.filter(([tidStr]) => p.cash >= Math.round((state.tiles[tidStr].price || 0) * (isOverclocked ? 0.3 : 0.6)));
                if (affordableTargets.length === 0) {
                  const minCost = Math.min(...targets.map(([tidStr]) => Math.round((state.tiles[tidStr].price || 0) * (isOverclocked ? 0.3 : 0.6))));
                  Board3D.showBanner(`翊幣不足！目前最低徵收價需要 ${fmt(minCost)}！`);
                  return;
                }
                if (p.isAI || ctx.isSandbox || affordableTargets.length === 1 || !openTilePicker) {
                  applyForceBuy(parseInt(affordableTargets[0][0], 10));
                } else {
                  openTilePicker({
                    title: `📜 ${exTag}強制徵收令：點選要強行收購的對手地產`,
                    subtitle: `點擊 3D 發光格或展開清單選擇目標地產（${isOverclocked ? 'EX 3折' : '6折'}收購）`,
                    validTileIds: affordableTargets.map(([k]) => parseInt(k, 10)),
                    colorHex: 0xf59e0b,
                    btnCls: 'btn-gold',
                    renderLabel: (tid) => {
                      const ow = state.players[state.boardState[tid].owner];
                      const c = Math.round(state.tiles[tid].price * (isOverclocked ? 0.3 : 0.6));
                      return `#${tid} ${state.tiles[tid].name} (Lv.${state.boardState[tid].level || 0}｜${ow ? ow.name : '?'}｜徵收 ${fmt(c)})`;
                    },
                    onPick: applyForceBuy
                  });
                }
              } else if (it.id === 'banana_peel') {
                const mainN = state.tiles.filter(t => !t.isBranch && t.realm !== 'prime' && t.realm !== 'rich' && t.realm !== 'hell' && t.realm !== 'casino' && t.realm !== 'temple' && t.realm !== 'bank' && t.realm !== 'arena' && t.realm !== 'vault_island' && t.realm !== 'workshop').length || (state.opts.boardSize || 32);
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
                    if (isOverclocked && p.items.length < 4) {
                      p.items.push(it.id);
                      p._extraItemQuotaThisTurn = (p._extraItemQuotaThisTurn || 0) + 1;
                    }
                    const exBpNote = isOverclocked ? '（⚡超頻EX：立即補回 1 張香蕉皮且本回上限 +1！）' : '';
                    if (!state.droppedBananas) state.droppedBananas = {};
                    state.droppedBananas[tid] = { ownerId: p.id };
                    Board3D.setBananaPeel(tid, true);
                    SFX.click();
                    const tName = state.tiles[tid] ? state.tiles[tid].name : `#${tid}`;
                    pushBroadcast('🍌', `${p.name} 偷偷丟下【${exTag}滑溜香蕉皮】！`, `已在【${tName}】設下 3D 香蕉皮陷阱，下個路過對手將滑倒衝刺！${exBpNote}`, 'event');
                    addLog(`🍌 ${p.name} 在 ${tName} 放下了滑溜香蕉皮！`);
                    syncCloud();
                  }
                });
              } else if (it.id === 'water_meter') {
                const runWaterMeterOn = (target) => {
                  if (!target) { Board3D.showBanner('場上沒有其他玩家可查水表！'); return; }
                  consume(target);
                  const _blkWm = blockByShield(target);
                  if (_blkWm.blocked) {
                    pushBroadcast('🛡️', `${target.name} 的${_blkWm.label}擋下了查水表通報！`, `消耗 1 次護盾（剩餘 ${_blkWm.remaining} 次）`, 'gain');
                    addLog(`🛡️ ${target.name} 消耗 1 次${_blkWm.label}擋下了查水表通報（剩餘 ${_blkWm.remaining} 次）！`);
                  } else {
                    const wmFine = Math.min(isOverclocked ? 2000 : 1000, Math.max(0, target.cash));
                    target.cash -= wmFine; applyDemonLoot(target);
                    addToVault(wmFine, true);
                    Board3D.spawnFloatingCash(target.id, -wmFine);
                    sendToJail(target).then(() => { if (target.inJail > 0) target.inJail = isOverclocked ? 2 : 1; });
                    SFX.alert();
                    const wmJ = isOverclocked ? 2 : 1;
                    pushBroadcast('💧', `${p.name} 指定檢舉【${exTag}查水表通報】！`, `${target.name} 遭補稅 ${fmt(wmFine)} 進聚富第並進小黑屋 ${wmJ} 回合！`, 'loss', -wmFine);
                    addLog(`💧 ${p.name} 發動${exTag}查水表通報，指定讓 ${target.name} 遭扣 ${fmt(wmFine)} 並進小黑屋 ${wmJ} 回合！`);
                  }
                  renderHUD(); syncCloud();
                };
                if (pickOtherPlayer) pickOtherPlayer(p, `💧 ${exTag}查水表通報：指定 1 位對手補稅進小黑屋`, runWaterMeterOn, { allowCancel: true });
                else {
                  const rankedOthers = state.players.filter(o => o.id !== p.id && !o.bankrupt).sort((a, b) => (getNetWorth ? getNetWorth(b) - getNetWorth(a) : b.cash - a.cash));
                  runWaterMeterOn(rankedOthers[0] || null);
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
                  o.overclockedItems = {};
                });
                const bonusPool = (typeof getEnabledItemPool === 'function') ? getEnabledItemPool() : GAME_DATA.ITEMS.filter(x => x.id !== 'bread' && x.id !== 'stinky_poop');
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
                const fsBonus = isOverclocked ? 2200 : 1000; p.cash += fsBonus;
                Board3D.spawnFloatingCash(p.id, fsBonus);
                SFX.fanfare();
                pushBroadcast('🌪️', `${p.name} 發動【${exTag}命運大洗牌】！`, `全場道具加碼重分配，發動者優先拿取並領 +${fmt(fsBonus)} 混亂紅利！`, 'gain', fsBonus);
                addLog(`🌪️ ${p.name} 發動${exTag}命運大洗牌，全場道具重新洗牌並獲得 ${fmt(fsBonus)} 紅利！`);
              } else if (it.id === 'triple_dice') {
                consume();
                p.tripleDiceTurns = (p.tripleDiceTurns || 0) + (isOverclocked ? 6 : 3);
                SFX.fanfare();
                const tdDur = isOverclocked ? 6 : 3;
                pushBroadcast('🎲', `${p.name} 啟動【${exTag}狂飆三骰卡】！`, `接下來 ${tdDur} 回合每次將擲出 3 顆骰子（最高 18 步）！`, 'gain');
                addLog(`🎲 ${p.name} 獲得 ${tdDur} 回合三骰狂飆效果！`);
              } else if (it.id === 'double_salary') {
                consume();
                p.doubleSalaryBuff = (p.doubleSalaryBuff || 0) + (isOverclocked ? 2 : 1);
                SFX.coin();
                pushBroadcast('💰', `${p.name} 啟用【${exTag}雙倍發薪券】！`, `獲得 ${isOverclocked ? 2 : 1} 次經過或踩到發薪日薪水 ×2 倍！`, 'gain');
                addLog(`💰 ${p.name} 啟用雙倍發薪券！`);
              } else if (it.id === 'gamble_charm') {
                consume();
                p.gambleCharm = (p.gambleCharm || 0) + (isOverclocked ? 2 : 1);
                SFX.fanfare();
                pushBroadcast('🍀', `${p.name} 佩戴【${exTag}賭神護符】！`, `獲得 ${isOverclocked ? 2 : 1} 層必勝／VIP 優惠／金庫 60% 護符！`, 'gain');
                addLog(`🍀 ${p.name} 獲得賭神護符必勝加持！`);
              } else if (it.id === 'death_shield') {
                consume();
                p.deathShield = (p.deathShield || 0) + (isOverclocked ? 2 : 1);
                SFX.coin();
                const dsCnt = isOverclocked ? 2 : 1;
                pushBroadcast('🛡️', `${p.name} 啟用【${exTag}免死金牌】！`, `獲得 ${dsCnt} 層免死金牌護盾！`, 'gain');
                addLog(`🛡️ ${p.name} 獲得 ${dsCnt} 層免死金牌護盾！`);
              } else if (it.id === 'wealth_box') {
                consume();
                const bonus = isOverclocked ? (1500 + Math.floor(Math.random() * 10) * 300) : (800 + Math.floor(Math.random() * 9) * 200);
                p.cash += bonus;
                SFX.fanfare();
                Board3D.spawnFloatingCash(p.id, bonus);
                const extraIt = giveRandomItem ? giveRandomItem(p) : null;
                const extraTxt = extraIt ? `並開出道具【${extraIt.name}】！` : '';
                pushBroadcast('🎁', `${p.name} 開啟【暴富盲盒】！`, `抽中翊幣大獎 ${extraTxt}`, 'gain', bonus);
                addLog(`🎁 ${p.name} 開啟暴富盲盒獲得 ${fmt(bonus)} ${extraTxt}`);
              } else if (it.id === 'vault_siphon') {
                consume();
                const take = Math.min(isOverclocked ? 6500 : 4500, Math.max(isOverclocked ? 1600 : 1000, Math.round((state.vault || 1000) * (isOverclocked ? 0.45 : 0.30))));
                p.cash += take;
                state.vault = Math.max(1000, (state.vault || 1000) - take);
                Board3D.updateVaultCounter(state.vault);
                SFX.fanfare();
                Board3D.spawnFloatingCash(p.id, take);
                const vIdxS = Math.max(0, state.tiles.findIndex(x => x.type === 'vault'));
                if (Board3D.playCoinArc) Board3D.playCoinArc(vIdxS, p.pos, take);
                pushBroadcast('🧲', `${p.name} 啟動【${exTag}聚富第抽水機】！`, `直接從金庫抽走 ${isOverclocked ? '45%（保底 1,600・上限 6,500）' : '30%（保底 1,000・上限 4,500）'}＝ ${fmt(take)}！`, 'gain', take);
                addLog(`🧲 ${p.name} 從聚富第抽走 ${fmt(take)}！`);
              } else if (it.id === 'court_summons') {
                const runSummonsOn = (t) => {
                  if (!t || t.bankrupt) { Board3D.showBanner('場上沒有其他存活目標可提告！'); return; }
                  consume(t);
                  const _blkCs = blockByShield(t);
                  if (_blkCs.blocked) {
                    pushBroadcast('🛡️', `${t.name} 的${_blkCs.label}擋下了【${exTag}法院傳票】！`, `消耗 1 次護盾撤銷傳票（剩餘 ${_blkCs.remaining} 次）`, 'gain');
                    addLog(`🛡️ ${t.name} 消耗 1 次${_blkCs.label}擋下了 ${p.name} 的【${exTag}法院傳票】（剩餘 ${_blkCs.remaining} 次）！`);
                    renderHUD(); syncCloud();
                    return;
                  }
                  applyDemonLoot(t);
                  if (triggerCourtSummons) {
                    triggerCourtSummons(p, t, isOverclocked);
                  }
                };
                if (pickOtherPlayer) pickOtherPlayer(p, `⚖️ 傳說【${exTag}法院傳票】：指定 1 位對手提告`, runSummonsOn, { allowCancel: true });
                else runSummonsOn(pickRandomOtherPlayer(p));
                return;
              } else if (it.id === 'portal_pass') {
                consume();
                if (isOverclocked) p._extraItemQuotaThisTurn = (p._extraItemQuotaThisTurn || 0) + 1;
                SFX.fanfare();
                pushBroadcast(
                  '🎫',
                  `${p.name} 啟動【${exTag}萬界星門通行券】！`,
                  isOverclocked ? '開啟萬界浮空樞紐（⚡EX 免費自選指定 4 大秘境，且本回主動上限 +1）！' : '原地開啟萬界浮空樞紐前往八大浮空島（完成後返原格照常擲骰）！',
                  'gain'
                );
                addLog(`🎫 ${p.name} 使用【${exTag}萬界星門通行券】原地開啟萬界浮空樞紐！`);
                if (typeof openSkyHubModal === 'function' && !ctx.isSandbox) {
                  if (ctx.hasAnyHubIsland && !ctx.hasAnyHubIsland()) {
                    p.cash += 1200;
                    Board3D.spawnFloatingCash(p.id, 1200);
                    pushBroadcast('🎫', `${p.name} 兌換【萬界星門通行券】！`, '本局未開啟外島樞紐，自動兌換現金 +1,200 翊幣！', 'gain', 1200);
                    renderHUD(); syncCloud();
                    return;
                  }
                  openSkyHubModal(p, p.pos, () => {
                    renderHUD();
                    syncCloud();
                    if (p.bankrupt || (p.inJail || 0) > 0 || (p.officeTurns || 0) > 0 || (p.companyTurns || 0) > 0) {
                      endTurn();
                    }
                  }, { freeDirectPick: isOverclocked });
                }
              } else if (it.id === 'any_door') {
                const mainTiles = state.tiles.filter(t => !t.isBranch && t.realm !== 'prime' && t.realm !== 'rich' && t.realm !== 'hell' && t.realm !== 'casino' && t.realm !== 'temple' && t.realm !== 'bank' && t.realm !== 'arena' && t.realm !== 'vault_island' && t.realm !== 'workshop');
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
                          if (typeof decrementOverclock === 'function') decrementOverclock(p, 'double_salary');
                          goSal *= 2;
                        }
                        if (hasPrimeBuff && hasPrimeBuff(p.id, 'salary_up')) {
                          goSal += 1600;
                          const vDivAd = Math.min(800, Math.min(Math.max(0, (state.vault || 1000) - 1000), Math.round((state.vault || 1000) * 0.05)));
                          if (vDivAd > 0) { state.vault = Math.max(1000, (state.vault || 1000) - vDivAd); Board3D.updateVaultCounter(state.vault); goSal += vDivAd; }
                        }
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
                if ((p.frozenTurns || 0) > 0) { Board3D.showBanner('🧊 資產凍結期間禁止操作地產升級！'); return; }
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
                  `<p style="font-size:13.5px;">選擇你名下 1 塊主圈地產，永久標記為<strong>黃金地段（基礎過路費 ×2 倍）</strong>：</p>
                   <select id="golden-plot-sel" style="width:100%;padding:8px;border-radius:8px;background:var(--input-bg);color:var(--text-main);border:1px solid var(--glass-border);">${opts}</select>`,
                  [
                    {
                      text: '🌟 永久升級為黃金地段 (×2)',
                      cls: 'btn-danger',
                      onClick: () => {
                        const selEl = document.getElementById('golden-plot-sel');
                        const tid = selEl ? parseInt(selEl.value, 10) : parseInt(myProps[0][0], 10);
                        const bs = state.boardState[tid];
                        const tObj = state.tiles[tid];
                        if (!bs || !tObj) return;
                        consume();
                        bs.goldenPlot = true;
                        bs.rentDoubleTurns = 0; // 不疊加租金翻倍券
                        Board3D.refreshTile(tid, p.color, customTileImages[tid] || null, `🌟${p.name}(×2)`, bs.level || 0);
                        SFX.fanfare();
                        Board3D.shakeCamera(0.65, 0.3);
                        pushBroadcast('🌟', `${p.name} 打造神話【黃金地段】！`, `【${tObj.name}】基礎過路費永久 ×2 倍！`, 'gain');
                        addLog(`🌟 ${p.name} 將【${tObj.name}】永久升級為黃金地段（基礎過路費 ×2）！`);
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
