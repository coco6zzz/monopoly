/* =========================================================
   獨立神明系統 2.0 模組 (js/deities.js - DEITY_ENGINE)
   專責管理 7 位特色神明、上限控制、同種唯一、安全白名單與 4 大回合雲遊刷新
   ========================================================= */
window.DEITY_ENGINE = (function () {
  function getPlayerDeity(state, playerId) {
    if (!state || !Array.isArray(state.deities)) return null;
    return state.deities.find(d => d.ownerId === playerId && (d.permanent || d.turns > 0)) || null;
  }

  function isBadDeity(type) {
    const def = GAME_DATA.DEITIES.find(x => x.id === type);
    return Boolean(def && def.isBad);
  }

  function getMaxDeitiesOnBoard(state, boardSizeOverride = null) {
    const sz = boardSizeOverride || (state && state.opts && state.opts.boardSize) || 32;
    return sz >= 60 ? 3 : 2;
  }

  function pickSafeDeityTile(state, tilesList, existingDeities = [], playersList = []) {
    const mainTiles = tilesList.filter(t => !t.isBranch && t.realm !== 'prime' && t.realm !== 'rich' && t.realm !== 'hell' && t.realm !== 'casino' && t.realm !== 'temple' && t.realm !== 'bank' && t.realm !== 'arena' && t.realm !== 'vault_island' && t.realm !== 'workshop');
    const mainN = mainTiles.length || 32;
    const occupiedDeityIds = existingDeities.filter(d => d && d.ownerId == null && d.tileId != null).map(d => d.tileId);
    const playerPosSet = new Set((playersList || []).filter(pl => !pl.bankrupt).map(pl => pl.pos));
    const forbiddenTypes = new Set(['go', 'jail', 'gotojail', 'vault']);

    const isSafe = (t, minDist) => {
      if (!t || t.id === 0) return false;
      if (forbiddenTypes.has(t.type)) return false;
      if (t.realmPortal || t.primePortal || t.casinoPortal || t.templePortal || t.bankPortal || t.arenaPortal || t.workshopPortal || t.hubPortal) return false;
      if (playerPosSet.has(t.id)) return false;
      if (state && ((state.landmines && state.landmines[t.id]) || (state.roadblocks && state.roadblocks[t.id]))) return false;
      for (const oid of occupiedDeityIds) {
        const diff = Math.abs(t.id - oid);
        const circDist = Math.min(diff, mainN - diff);
        if (circDist < minDist) return false;
      }
      return true;
    };

    let candidates = mainTiles.filter(t => isSafe(t, 6));
    if (candidates.length === 0) candidates = mainTiles.filter(t => isSafe(t, 3));
    if (candidates.length === 0) candidates = mainTiles.filter(t => t.id !== 0 && !forbiddenTypes.has(t.type));
    if (candidates.length === 0) return 1;
    return candidates[Math.floor(Math.random() * candidates.length)].id;
  }

  function spawnUniqueDeity(ctx, tilesList, existingDeities = [], playersList = [], forceMode = null) {
    const { state, pickWeighted } = ctx;
    const usedTypes = new Set(existingDeities.map(d => d.type));
    const isRookie = Boolean(state && state.opts && state.opts.rookieMode);
    let pool = GAME_DATA.DEITIES.filter(d => !usedTypes.has(d.id) && (!isRookie || d.rarity !== 'epoch'));
    if (forceMode === 'good') {
      const gPool = pool.filter(d => !d.isBad);
      if (gPool.length > 0) pool = gPool;
    } else if (forceMode === 'bad') {
      const bPool = pool.filter(d => d.isBad);
      if (bPool.length > 0) pool = bPool;
    }
    if (pool.length === 0) pool = GAME_DATA.DEITIES;
    const picked = (pickWeighted ? pickWeighted(pool) : pool[0]) || pool[0];
    const tileId = pickSafeDeityTile(state, tilesList, existingDeities, playersList);
    return { type: picked.id, tileId, ownerId: null, turns: 0, ttl: 4, spreadCount: 0 };
  }

  function initDeitiesForMap(ctx, tilesList, boardSize, playersList = []) {
    const maxCnt = getMaxDeitiesOnBoard(ctx.state, boardSize);
    const list = [];
    list.push(spawnUniqueDeity(ctx, tilesList, list, playersList, 'good'));
    if (maxCnt >= 2) list.push(spawnUniqueDeity(ctx, tilesList, list, playersList, 'bad'));
    while (list.length < maxCnt) {
      list.push(spawnUniqueDeity(ctx, tilesList, list, playersList, null));
    }
    return list;
  }

  function refreshIdleDeitiesOnNewRound(ctx) {
    const { state, addLog } = ctx;
    if (!state || !Array.isArray(state.deities)) return;
    const maxCnt = getMaxDeitiesOnBoard(state);
    let anyRefreshed = false;

    for (let i = 0; i < state.deities.length; i++) {
      const d = state.deities[i];
      if (d.ownerId == null) {
        if (d.ttl == null) d.ttl = 4;
        d.ttl--;
        if (d.ttl <= 0) {
          const oldDef = GAME_DATA.DEITIES.find(x => x.id === d.type);
          const others = state.deities.filter((_, idx) => idx !== i);
          const fresh = spawnUniqueDeity(ctx, state.tiles, others, state.players, null);
          state.deities[i] = fresh;
          const newDef = GAME_DATA.DEITIES.find(x => x.id === fresh.type);
          const tName = state.tiles[fresh.tileId] ? state.tiles[fresh.tileId].name : `#${fresh.tileId}`;
          if (addLog) addLog(`✨ 【${oldDef ? oldDef.name : '神明'}】閒置 4 回合雲遊離去，【${newDef ? newDef.icon + newDef.name : '新神明'}】降臨於【${tName}】！`);
          anyRefreshed = true;
        }
      }
    }

    let wildDeities = state.deities.filter(d => d.ownerId == null && !d.isSummoned);
    while (state.deities.length > maxCnt && wildDeities.length > 0) {
      const drop = wildDeities.pop();
      const idx = state.deities.indexOf(drop);
      if (idx !== -1) state.deities.splice(idx, 1);
    }
    while (state.deities.length < maxCnt) {
      state.deities.push(spawnUniqueDeity(ctx, state.tiles, state.deities, state.players, null));
      anyRefreshed = true;
    }
    if (anyRefreshed && window.Board3D) Board3D.syncDeities(state.deities, state.players);
  }

  return {
    getPlayerDeity,
    isBadDeity,
    getMaxDeitiesOnBoard,
    pickSafeDeityTile,
    spawnUniqueDeity,
    initDeitiesForMap,
    refreshIdleDeitiesOnNewRound
  };
})();
