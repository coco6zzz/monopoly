/**
 * =========================================================
 * 萬界大富豪擴充引擎模組 (v14.0.0)
 * 獨立封裝五大擴充系統，保持主引擎乾淨易維護：
 * 1. 💾 單機對局自動存檔與一鍵續玩 (localStorage)
 * 2. 🏆 跨局生涯戰績牆 (localStorage)
 * 3. 📈 結算畫面「全員總資產走勢折線圖」Canvas 繪製
 * 4. 🗺️ 可收合 2D 迷你星環雷達（含點擊飛鏡定位）
 * 5. ⌨️ 電腦鍵盤快捷鍵綁定 (Space / Esc / 1-4 / R / M / C)
 * =========================================================
 */
window.GAME_EXTRAS = (function () {
  const SAVE_KEY = 'monopoly_local_autosave_v14';
  const STATS_KEY = 'monopoly_lifetime_stats_v14';

  // ---------------- 1. 💾 單機對局自動存檔 ----------------
  function saveLocalGame(stateObj, metaExtra = {}) {
    if (!stateObj || stateObj.finished) return false;
    try {
      const payload = {
        version: (window.GAME_DATA && GAME_DATA.APP_VERSION) || 'v14.0.0',
        savedAt: Date.now(),
        round: stateObj.round || 1,
        maxRounds: (stateObj.opts && stateObj.opts.maxRounds) || 0,
        boardSize: (stateObj.opts && stateObj.opts.boardSize) || 32,
        playerNames: (stateObj.players || []).map(p => p.name),
        viewerId: metaExtra.viewerId || 0,
        state: JSON.parse(JSON.stringify(stateObj))
      };
      // 清除不需持久化的暫存大欄位
      if (payload.state && payload.state.lastAction) payload.state.lastAction = null;
      localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
      return true;
    } catch (e) {
      console.warn('saveLocalGame failed (storage quota):', e);
      return false;
    }
  }

  function loadLocalGame() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !parsed.state || !Array.isArray(parsed.state.players) || !Array.isArray(parsed.state.tiles)) {
        return null;
      }
      if (parsed.state.finished) return null;
      return parsed;
    } catch (e) {
      return null;
    }
  }

  function getLocalSaveMeta() {
    const data = loadLocalGame();
    if (!data) return null;
    return {
      savedAt: data.savedAt || Date.now(),
      round: data.round || 1,
      maxRounds: data.maxRounds || 0,
      boardSize: data.boardSize || 32,
      playerNames: data.playerNames || []
    };
  }

  function clearLocalGame() {
    try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
  }

  // ---------------- 2. 🏆 生涯戰績牆 ----------------
  function loadLifetimeStats() {
    try {
      const raw = localStorage.getItem(STATS_KEY);
      if (!raw) return { totalGames: 0, players: {}, recentMatches: [] };
      const parsed = JSON.parse(raw);
      return {
        totalGames: parsed.totalGames || 0,
        players: parsed.players && typeof parsed.players === 'object' ? parsed.players : {},
        recentMatches: Array.isArray(parsed.recentMatches) ? parsed.recentMatches : []
      };
    } catch (e) {
      return { totalGames: 0, players: {}, recentMatches: [] };
    }
  }

  function recordMatchResult(scoredList, meta = {}) {
    if (!Array.isArray(scoredList) || scoredList.length === 0) return;
    try {
      const stats = loadLifetimeStats();
      stats.totalGames = (stats.totalGames || 0) + 1;

      scoredList.forEach((entry, rankIdx) => {
        const pl = entry && entry.p;
        if (!pl) return;
        const key = String(pl.name || `玩家${pl.id + 1}`).trim().slice(0, 12);
        if (!stats.players[key]) {
          stats.players[key] = {
            name: key,
            isAI: Boolean(pl.isAI),
            games: 0,
            wins: 0,
            bestNetWorth: 0,
            poopCount: 0,
            luckyKingCount: 0,
            totalRentGot: 0
          };
        }
        const rec = stats.players[key];
        rec.games += 1;
        if (rankIdx === 0) rec.wins += 1;
        const nw = Math.round(entry.score || 0);
        if (nw > rec.bestNetWorth && nw < 900000) rec.bestNetWorth = nw;
        rec.poopCount += ((pl.stats && pl.stats.poopCount) || 0);
        rec.luckyKingCount += ((pl.stats && pl.stats.luckyKingCount) || 0);
        rec.totalRentGot += Math.round((pl.stats && pl.stats.rentGot) || 0);
        rec.isAI = Boolean(pl.isAI);
      });

      const winner = scoredList[0];
      stats.recentMatches.unshift({
        ts: Date.now(),
        rounds: meta.rounds || 1,
        boardSize: meta.boardSize || 32,
        winnerName: winner && winner.p ? winner.p.name : '未知',
        winnerScore: winner ? Math.round(winner.score || 0) : 0,
        playerCount: scoredList.length
      });
      stats.recentMatches = stats.recentMatches.slice(0, 15);
      localStorage.setItem(STATS_KEY, JSON.stringify(stats));
    } catch (e) {
      console.warn('recordMatchResult failed:', e);
    }
  }

  function resetLifetimeStats() {
    try { localStorage.removeItem(STATS_KEY); } catch (e) {}
  }

  function renderLifetimeStatsHtml() {
    const stats = loadLifetimeStats();
    const list = Object.values(stats.players || {}).sort((a, b) => (b.wins - a.wins) || (b.bestNetWorth - a.bestNetWorth));
    if (stats.totalGames === 0 || list.length === 0) {
      return '<div class="list-card" style="text-align:center;padding:22px 12px;">🏆 尚無完賽紀錄！完成一局大富翁後，這裡就會自動記錄勝場排行、歷史最高總資產、踩翔大王與紅包手氣王次數！</div>';
    }
    const topPoop = [...list].sort((a, b) => b.poopCount - a.poopCount)[0];
    const topRich = [...list].sort((a, b) => b.bestNetWorth - a.bestNetWorth)[0];
    const topLucky = [...list].sort((a, b) => b.luckyKingCount - a.luckyKingCount)[0];

    const summaryHtml = `
      <div class="stats-kpi-grid">
        <div class="stats-kpi-card"><div class="stats-kpi-lbl">🎮 累計完賽</div><div class="stats-kpi-val">${stats.totalGames} 局</div></div>
        <div class="stats-kpi-card"><div class="stats-kpi-lbl">💎 歷史首富紀錄</div><div class="stats-kpi-val">${topRich ? `${topRich.name} (${topRich.bestNetWorth.toLocaleString()})` : '-'}</div></div>
        <div class="stats-kpi-card"><div class="stats-kpi-lbl">💩 生涯踩翔王</div><div class="stats-kpi-val">${topPoop && topPoop.poopCount > 0 ? `${topPoop.name} (${topPoop.poopCount}次)` : '尚無'}</div></div>
        <div class="stats-kpi-card"><div class="stats-kpi-lbl">🧧 島主紅包手氣王</div><div class="stats-kpi-val">${topLucky && topLucky.luckyKingCount > 0 ? `${topLucky.name} (${topLucky.luckyKingCount}次)` : '尚無'}</div></div>
      </div>`;

    const rowsHtml = list.slice(0, 12).map((r, i) => {
      const rate = r.games > 0 ? Math.round((r.wins / r.games) * 100) : 0;
      const medal = i === 0 ? '🥇' : (i === 1 ? '🥈' : (i === 2 ? '🥉' : `#${i + 1}`));
      return `<div class="list-card list-card-row" style="padding:7px 10px;">
        <div><strong>${medal} ${r.name}</strong> ${r.isAI ? '<span class="tag-type ai">AI</span>' : ''}
          <div style="font-size:11px;color:var(--text-sub);">最高資產 ${r.bestNetWorth.toLocaleString()} 翊幣｜累計收租 ${r.totalRentGot.toLocaleString()}｜💩${r.poopCount}｜🧧${r.luckyKingCount}</div>
        </div>
        <div style="text-align:right;white-space:nowrap;">
          <strong style="color:var(--gold-1);">${r.wins} 勝 / ${r.games} 局</strong>
          <div style="font-size:11px;color:#38bdf8;">勝率 ${rate}%</div>
        </div>
      </div>`;
    }).join('');

    const recentHtml = stats.recentMatches.slice(0, 6).map(m => {
      const dt = new Date(m.ts || Date.now());
      const dateStr = `${dt.getMonth() + 1}/${dt.getDate()} ${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
      return `<div style="display:flex;justify-content:space-between;font-size:11.5px;padding:4px 6px;border-bottom:1px solid rgba(148,163,184,0.16);">
        <span>📅 ${dateStr}（${m.boardSize}格・${m.rounds}回・${m.playerCount}人）</span>
        <strong style="color:#fde047;">👑 ${m.winnerName}（${m.winnerScore >= 900000 ? '獨贏' : m.winnerScore.toLocaleString()}）</strong>
      </div>`;
    }).join('');

    return `${summaryHtml}
      <div style="font-size:12.5px;font-weight:900;margin:10px 0 5px;">🏅 生涯總排行榜</div>
      <div style="max-height:220px;overflow-y:auto;">${rowsHtml}</div>
      <div style="font-size:12.5px;font-weight:900;margin:10px 0 5px;">🕒 最近對局紀錄</div>
      <div class="list-card" style="padding:6px 8px;">${recentHtml}</div>`;
  }

  // ---------------- 3. 📈 結算畫面「全員總資產走勢折線圖」 ----------------
  function drawNetWorthChart(canvas, history, players) {
    if (!canvas || !Array.isArray(history) || history.length === 0 || !Array.isArray(players)) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = Math.max(300, canvas.clientWidth || 460);
    const H = 190;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.height = H + 'px';

    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);

    // 深藍鎏金底板
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0f172a');
    bg.addColorStop(1, '#1e293b');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const padL = 48, padR = 14, padT = 18, padB = 28;
    const plotW = Math.max(40, W - padL - padR);
    const plotH = Math.max(40, H - padT - padB);

    let minV = 0, maxV = 6000;
    history.forEach(pt => {
      players.forEach(pl => {
        const v = (pt.values && typeof pt.values[pl.id] === 'number') ? pt.values[pl.id] : 0;
        if (v > maxV) maxV = v;
        if (v < minV) minV = v;
      });
    });
    const spanV = Math.max(1000, maxV - minV);
    const toX = (idx) => history.length <= 1 ? padL + plotW / 2 : padL + (idx / (history.length - 1)) * plotW;
    const toY = (v) => padT + plotH - ((v - minV) / spanV) * plotH;

    // 水平參考網格與 Y 軸數字
    ctx.font = '700 10px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (let g = 0; g <= 4; g++) {
      const val = minV + (spanV * g) / 4;
      const y = toY(val);
      ctx.strokeStyle = 'rgba(148,163,184,0.18)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(W - padR, y); ctx.stroke();
      ctx.fillStyle = '#94a3b8';
      const lbl = Math.abs(val) >= 1000 ? (val / 1000).toFixed(val % 1000 === 0 ? 0 : 1) + 'k' : String(Math.round(val));
      ctx.fillText(lbl, padL - 6, y);
    }

    // 第 10 回合島主降臨垂直金線標記
    const r10Idx = history.findIndex(pt => pt.round === 10);
    if (r10Idx >= 0) {
      const rx = toX(r10Idx);
      ctx.save();
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = 'rgba(250,204,21,0.72)';
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(rx, padT); ctx.lineTo(rx, H - padB); ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#fde047';
      ctx.textAlign = 'center';
      ctx.fillText('👑R10', rx, padT - 7);
    }

    // X 軸回合標籤
    ctx.fillStyle = '#94a3b8';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const stepLbl = Math.max(1, Math.ceil(history.length / 6));
    history.forEach((pt, idx) => {
      if (idx === 0 || idx === history.length - 1 || idx % stepLbl === 0) {
        ctx.fillText(pt.label || `R${pt.round}`, toX(idx), H - padB + 6);
      }
    });

    // 繪製每位玩家資產折線
    players.forEach(pl => {
      ctx.strokeStyle = pl.color || '#38bdf8';
      ctx.lineWidth = 2.2;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      history.forEach((pt, idx) => {
        const v = (pt.values && typeof pt.values[pl.id] === 'number') ? pt.values[pl.id] : 0;
        const x = toX(idx), y = toY(v);
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();

      // 終點圓點
      const last = history[history.length - 1];
      const lv = (last.values && typeof last.values[pl.id] === 'number') ? last.values[pl.id] : 0;
      ctx.fillStyle = pl.color || '#38bdf8';
      ctx.beginPath(); ctx.arc(toX(history.length - 1), toY(lv), 3.4, 0, Math.PI * 2); ctx.fill();
    });
  }

  // ---------------- 4. 🗺️ 可收合 2D 迷你星環雷達 ----------------
  function isMinimapRealmOn(stateObj, realm) {
    if (!realm || realm === 'main') return true;
    const f = stateObj && stateObj.opts && stateObj.opts.features;
    if (!f) return true;
    if (realm === 'rich' || realm === 'hell') return f.rift !== false;
    if (realm === 'prime') return f.prime !== false;
    if (realm === 'temple') return f.temple !== false && f.deities !== false;
    return f[realm] !== false;
  }

  function getRadarTransform(canvas, tiles, stateObj = null) {
    const w = canvas.width, h = canvas.height;
    let maxAbs = 24;
    (tiles || []).forEach(t => {
      if (t && isMinimapRealmOn(stateObj, t.realm) && typeof t.x === 'number' && typeof t.z === 'number') {
        maxAbs = Math.max(maxAbs, Math.abs(t.x) + 6, Math.abs(t.z) + 6);
      }
    });
    const scale = (Math.min(w, h) * 0.46) / maxAbs;
    return { cx: w / 2, cy: h / 2, scale };
  }

  function renderMinimap(canvas, stateObj, viewerId = 0) {
    if (!canvas || !stateObj || !Array.isArray(stateObj.tiles)) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // 圓形雷達底盤
    const bg = ctx.createRadialGradient(w / 2, h / 2, 12, w / 2, h / 2, w / 2);
    bg.addColorStop(0, '#132440');
    bg.addColorStop(1, '#091122');
    ctx.fillStyle = bg;
    ctx.beginPath(); ctx.arc(w / 2, h / 2, w / 2 - 2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(250,204,21,0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();

    const { cx, cy, scale } = getRadarTransform(canvas, stateObj.tiles, stateObj);
    const toPx = (x, z) => [cx + x * scale, cy + z * scale];

    // 八座外島底盤標示
    const realms = [
      { id: 'vault_island', col: 'rgba(250,204,21,0.28)', border: '#facc15', icon: '🏯' },
      { id: 'workshop',     col: 'rgba(6,182,212,0.28)',  border: '#22d3ee', icon: '⚒️' },
      { id: 'rich',         col: 'rgba(253,224,71,0.26)', border: '#fde047', icon: '👼' },
      { id: 'hell',         col: 'rgba(239,68,68,0.26)',  border: '#ef4444', icon: '😈' },
      { id: 'casino',       col: 'rgba(168,85,247,0.28)', border: '#c084fc', icon: '🎰' },
      { id: 'temple',       col: 'rgba(56,189,248,0.28)', border: '#38bdf8', icon: '🏛️' },
      { id: 'bank',         col: 'rgba(16,185,129,0.28)', border: '#34d399', icon: '🏦' },
      { id: 'arena',        col: 'rgba(249,115,22,0.28)', border: '#fb923c', icon: '⚔️' }
    ];
    realms.forEach(rm => {
      if (!isMinimapRealmOn(stateObj, rm.id)) return;
      const rt = stateObj.tiles.filter(t => t && t.realm === rm.id);
      if (rt.length === 0) return;
      const ax = rt.reduce((s, t) => s + (t.x || 0), 0) / rt.length;
      const az = rt.reduce((s, t) => s + (t.z || 0), 0) / rt.length;
      const [px, py] = toPx(ax, az);
      ctx.fillStyle = rm.col;
      ctx.strokeStyle = rm.border;
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(px, py, Math.max(10, 13.5 * scale), 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.font = '11px sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(rm.icon, px, py);
    });

    // 主圈與內圈蛋黃地塊
    stateObj.tiles.forEach((t, idx) => {
      if (!t || !isMinimapRealmOn(stateObj, t.realm) || typeof t.x !== 'number' || typeof t.z !== 'number') return;
      if (t.realm !== 'main' && t.realm !== 'prime') return;
      if (!isMinimapRealmOn(stateObj, t.realm)) return;
      const [px, py] = toPx(t.x, t.z);
      const bs = stateObj.boardState && stateObj.boardState[idx];
      let fill = t.realm === 'prime' ? '#f59e0b' : 'rgba(226,232,240,0.45)';
      if (bs && bs.destroyed) fill = '#475569';
      else if (bs && bs.owner != null && stateObj.players[bs.owner]) {
        fill = stateObj.players[bs.owner].color || '#38bdf8';
      } else if (t.type === 'go') fill = '#fde047';
      else if (t.type === 'vault') fill = '#f59e0b';
      else if (t.type === 'event') fill = '#c084fc';
      else if (t.type === 'supply') fill = '#22d3ee';

      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.arc(px, py, t.realm === 'prime' ? 2.8 : 3.2, 0, Math.PI * 2);
      ctx.fill();

      // 動態傳送門高亮外框
      if (t.hubPortal || t.realmPortal) {
        ctx.strokeStyle = t.hubPortal ? '#38bdf8' : (t.realmPortal.realm === 'rift' ? '#f472b6' : (t.realmPortal.realm === 'rich' ? '#fde047' : '#ef4444'));
        ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.arc(px, py, 5.2, 0, Math.PI * 2); ctx.stroke();
      }
    });

    // 野生漫遊神明閃點
    (stateObj.deities || []).forEach(d => {
      if (!d || d.ownerId != null || d.tileId == null) return;
      const t = stateObj.tiles[d.tileId];
      if (!t) return;
      const [px, py] = toPx(t.x || 0, t.z || 0);
      ctx.fillStyle = (d.type === 'yibi_duck_god' || d.type === 'asura_god') ? '#00f0ff' : '#fde047';
      ctx.beginPath(); ctx.arc(px, py, 4.2, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1; ctx.stroke();
    });

    // 玩家座標（當前操作者與自己外圈加強顯示）
    (stateObj.players || []).forEach(pl => {
      if (!pl || pl.bankrupt) return;
      const t = stateObj.tiles[pl.pos];
      if (!t) return;
      const [px, py] = toPx(t.x || 0, t.z || 0);
      const isTurn = (pl.id === stateObj.turnIndex);
      const isMe = (pl.id === viewerId);
      if (isTurn) {
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(px, py, 7.2, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.fillStyle = pl.color || '#ffffff';
      ctx.beginPath(); ctx.arc(px, py, isMe ? 4.8 : 4.1, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.4; ctx.stroke();
    });
  }

  function pickMinimapTarget(canvas, evt, stateObj) {
    if (!canvas || !stateObj || !Array.isArray(stateObj.tiles)) return null;
    const rect = canvas.getBoundingClientRect();
    const rx = ((evt.clientX - rect.left) / Math.max(1, rect.width)) * canvas.width;
    const ry = ((evt.clientY - rect.top) / Math.max(1, rect.height)) * canvas.height;
    const { cx, cy, scale } = getRadarTransform(canvas, stateObj.tiles, stateObj);
    const wx = (rx - cx) / scale;
    const wz = (ry - cy) / scale;

    // 優先檢測是否點中八座外島中心
    const realmList = ['vault_island', 'workshop', 'rich', 'hell', 'casino', 'temple', 'bank', 'arena'];
    for (const rid of realmList) {
      if (!isMinimapRealmOn(stateObj, rid)) continue;
      const rt = stateObj.tiles.filter(t => t && t.realm === rid);
      if (rt.length === 0) continue;
      const ax = rt.reduce((s, t) => s + (t.x || 0), 0) / rt.length;
      const az = rt.reduce((s, t) => s + (t.z || 0), 0) / rt.length;
      if (Math.hypot(wx - ax, wz - az) <= 15) {
        return { kind: 'island', realm: rid };
      }
    }
    // 否則尋找最近地塊
    let bestTid = null, bestDist = 14;
    stateObj.tiles.forEach((t, idx) => {
      if (!t || typeof t.x !== 'number' || typeof t.z !== 'number') return;
      const d = Math.hypot(wx - t.x, wz - t.z);
      if (d < bestDist) { bestDist = d; bestTid = idx; }
    });
    return bestTid != null ? { kind: 'tile', tileId: bestTid } : null;
  }

  // ---------------- 5. ⌨️ 電腦鍵盤快捷鍵 ----------------
  let keyBound = false;
  function bindKeyboardShortcuts(handlers) {
    if (keyBound) return;
    keyBound = true;
    document.addEventListener('keydown', (e) => {
      const tag = (e.target && e.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || (e.target && e.target.isContentEditable)) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.code === 'Space') {
        if (handlers.onRoll && handlers.onRoll()) e.preventDefault();
      } else if (e.key === 'Escape') {
        if (handlers.onEsc && handlers.onEsc()) e.preventDefault();
      } else if (e.key >= '1' && e.key <= '4') {
        if (handlers.onItemSlot && handlers.onItemSlot(parseInt(e.key, 10) - 1)) e.preventDefault();
      } else if (e.key === 'r' || e.key === 'R') {
        if (handlers.onResetCam && handlers.onResetCam()) e.preventDefault();
      } else if (e.key === 'm' || e.key === 'M') {
        if (handlers.onToggleMinimap && handlers.onToggleMinimap()) e.preventDefault();
      } else if (e.key === 'c' || e.key === 'C') {
        if (handlers.onToggleChat && handlers.onToggleChat()) e.preventDefault();
      }
    });
  }

  // ========== 📈 v15.4.0 真實金融蠟燭圖 K 線互動引擎（開單即時跳動＆止盈爆倉線連動 ＋ 結算真實走勢動畫！） ==========
  let activeKlineTimers = [];
  function stopAllKlineCharts() {
    while (activeKlineTimers.length > 0) {
      const id = activeKlineTimers.pop();
      clearInterval(id);
    }
  }

  function mountKlineChart(canvasOrId, opts = {}) {
    const canvas = typeof canvasOrId === 'string' ? document.getElementById(canvasOrId) : canvasOrId;
    if (!canvas || !canvas.getContext) return null;
    const ctx = canvas.getContext('2d');
    const symbol = opts.symbol || 'YIBI/USDT';
    const mode = opts.mode || 'live'; // 'live' | 'settle'
    const basePrice = Number(opts.basePrice || 100);
    const volScale = Number(opts.volatility || 0.025);
    const maxVisible = 34;

    // 狀態物件（支援開單面板切換多空／槓桿即時更新參考線！）
    const cfg = {
      dir: opts.dir || 'long',
      lev: Number(opts.lev || 5),
      pctMove: Number(opts.pctMove || 0.15),
      outcome: opts.outcome || 'bull', // 'bull' | 'bear' | 'moon' | 'rug' | 'busted' | 'flat'
      bannerText: opts.bannerText || ''
    };

    // 先產生 20 根歷史 K 棒（帶微趨勢與真實上下影線、成交量）
    const bars = [];
    let pCur = basePrice * (0.94 + Math.random() * 0.08);
    for (let i = 0; i < 20; i++) {
      const drift = (basePrice - pCur) * 0.22;
      const open = pCur;
      const delta = drift + (Math.random() - 0.49) * basePrice * volScale;
      const close = Math.max(basePrice * 0.2, open + delta);
      const wickHi = Math.max(open, close) + Math.random() * basePrice * volScale * 0.75;
      const wickLo = Math.max(basePrice * 0.1, Math.min(open, close) - Math.random() * basePrice * volScale * 0.75);
      const vol = 20 + Math.abs(close - open) / Math.max(0.001, basePrice * volScale) * 55 + Math.random() * 25;
      bars.push({ o: open, h: wickHi, l: wickLo, c: close, v: vol });
      pCur = close;
    }
    const entryPrice = bars[bars.length - 1].c;

    // 結算走勢腳本：先 3 根盤整試探，接著 11 根放量突破／暴跌／歸零／抄家！
    const settleScript = [];
    if (mode === 'settle') {
      const steps = 14;
      let targetMult = 1.0;
      if (cfg.outcome === 'moon') targetMult = 2.45;
      else if (cfg.outcome === 'bull') targetMult = 1.18 + Math.min(0.45, Math.abs(cfg.pctMove) * 0.6);
      else if (cfg.outcome === 'bear') targetMult = Math.max(0.42, 0.82 - Math.min(0.35, Math.abs(cfg.pctMove) * 0.5));
      else if (cfg.outcome === 'rug') targetMult = 0.08;
      else if (cfg.outcome === 'busted') targetMult = 0.14;
      else targetMult = 1.01;

      const targetPrice = entryPrice * targetMult;
      let simP = entryPrice;
      for (let s = 0; s < steps; s++) {
        const prog = (s + 1) / steps;
        let nextC = simP;
        if (s < 3) {
          // 誘多／誘空假動作！
          const fakeDir = (cfg.outcome === 'bear' || cfg.outcome === 'rug' || cfg.outcome === 'busted') ? 1 : -1;
          nextC = simP * (1 + fakeDir * (0.015 + Math.random() * 0.025));
        } else {
          const remSteps = Math.max(1, steps - s);
          const pull = (targetPrice - simP) / remSteps;
          const jitter = (Math.random() - 0.5) * Math.abs(targetPrice - entryPrice) * (prog > 0.75 ? 0.06 : 0.14);
          nextC = Math.max(entryPrice * 0.03, simP + pull * (prog > 0.55 ? 1.22 : 0.92) + jitter);
        }
        if (s === steps - 1) nextC = targetPrice;
        const bodyAmp = Math.abs(nextC - simP);
        const hi = Math.max(simP, nextC) + bodyAmp * (0.2 + Math.random() * 0.45) + entryPrice * 0.008;
        const lo = Math.max(entryPrice * 0.02, Math.min(simP, nextC) - bodyAmp * (0.2 + Math.random() * 0.45) - entryPrice * 0.008);
        const vol = 35 + (s >= 3 ? 65 * prog : 20) + Math.random() * 30;
        settleScript.push({ o: simP, h: hi, l: lo, c: nextC, v: vol });
        simP = nextC;
      }
    }

    const fmtPrice = (v) => {
      if (basePrice < 1) return '$' + v.toFixed(4);
      if (basePrice < 100) return '$' + v.toFixed(2);
      return '$' + Math.round(v).toLocaleString();
    };

    const draw = (revealDone = false) => {
      if (!document.body.contains(canvas)) return false;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const cssW = canvas.clientWidth || 340;
      const cssH = canvas.clientHeight || 156;
      if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
        canvas.width = Math.round(cssW * dpr);
        canvas.height = Math.round(cssH * dpr);
      }
      ctx.save();
      ctx.scale(dpr, dpr);
      const W = cssW, H = cssH;
      const padL = 8, padR = 58, padT = 22, padB = 18;
      const chartW = Math.max(80, W - padL - padR);
      const chartH = Math.max(60, H - padT - padB);
      const volH = Math.round(chartH * 0.22);
      const priceH = chartH - volH - 6;

      // 專業交易所深邃背景 + 細緻網格
      const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
      bgGrad.addColorStop(0, '#0a1020');
      bgGrad.addColorStop(1, '#111a30');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, W, H);

      const vis = bars.slice(-maxVisible);
      let minP = Infinity, maxP = -Infinity, maxV = 1;
      vis.forEach(b => {
        if (b.l < minP) minP = b.l;
        if (b.h > maxP) maxP = b.h;
        if (b.v > maxV) maxV = b.v;
      });
      // 把開倉線／爆倉線納入視窗範圍（live 模式）
      const liqDist = cfg.lev >= 7 ? Math.min(0.14, 0.9 / Math.max(1, cfg.lev)) : Math.min(0.18, 1.0 / Math.max(1, cfg.lev));
      const tpPrice = cfg.dir === 'long' ? entryPrice * (1 + liqDist * 1.1) : entryPrice * (1 - liqDist * 1.1);
      const liqPrice = cfg.dir === 'long' ? entryPrice * (1 - liqDist) : entryPrice * (1 + liqDist);
      if (mode === 'live' && opts.showLevels !== false) {
        minP = Math.min(minP, tpPrice, liqPrice, entryPrice);
        maxP = Math.max(maxP, tpPrice, liqPrice, entryPrice);
      } else {
        minP = Math.min(minP, entryPrice);
        maxP = Math.max(maxP, entryPrice);
      }
      const span = Math.max(entryPrice * 0.04, maxP - minP);
      minP -= span * 0.10;
      maxP += span * 0.10;
      const yOf = (val) => padT + priceH - ((val - minP) / (maxP - minP)) * priceH;

      // 水平價格網格 ＋ 右側價軸刻度
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
      ctx.lineWidth = 1;
      ctx.font = '700 9.5px ui-monospace, monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      for (let g = 0; g <= 4; g++) {
        const gy = padT + (priceH / 4) * g;
        const gVal = maxP - ((maxP - minP) / 4) * g;
        ctx.beginPath(); ctx.moveTo(padL, gy); ctx.lineTo(padL + chartW, gy); ctx.stroke();
        ctx.fillStyle = '#94a3b8';
        ctx.fillText(fmtPrice(gVal), padL + chartW + 4, gy);
      }

      // 繪製成交量柱 ＋ K 棒蠟燭
      const stepX = chartW / Math.max(12, maxVisible);
      const bodyW = Math.max(3, Math.min(9, stepX * 0.64));
      vis.forEach((b, idx) => {
        const cx = padL + (idx + 0.5) * stepX;
        const isUp = b.c >= b.o;
        const col = isUp ? '#10b981' : '#ef4444';
        // 成交量柱
        const vh = (b.v / maxV) * volH;
        ctx.fillStyle = isUp ? 'rgba(16, 185, 129, 0.28)' : 'rgba(239, 68, 68, 0.28)';
        ctx.fillRect(cx - bodyW / 2, padT + chartH - vh, bodyW, vh);
        // 上下影線
        ctx.strokeStyle = col;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(cx, yOf(b.h));
        ctx.lineTo(cx, yOf(b.l));
        ctx.stroke();
        // 實體燭身
        const yO = yOf(b.o), yC = yOf(b.c);
        const topY = Math.min(yO, yC);
        const bh = Math.max(1.8, Math.abs(yC - yO));
        ctx.fillStyle = col;
        ctx.fillRect(cx - bodyW / 2, topY, bodyW, bh);
      });

      // MA5（金線）＆ MA10（青線）移動平均線
      const drawMA = (period, strokeCol) => {
        ctx.strokeStyle = strokeCol;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        let started = false;
        for (let i = 0; i < vis.length; i++) {
          if (i < period - 1) continue;
          let sum = 0;
          for (let k = i - period + 1; k <= i; k++) sum += vis[k].c;
          const cx = padL + (i + 0.5) * stepX;
          const cy = yOf(sum / period);
          if (!started) { ctx.moveTo(cx, cy); started = true; } else ctx.lineTo(cx, cy);
        }
        ctx.stroke();
      };
      drawMA(5, 'rgba(250, 204, 21, 0.85)');
      drawMA(10, 'rgba(56, 189, 248, 0.78)');

      // 輔助虛線：開倉價 / 止盈線 / 爆倉線
      const drawHLine = (priceVal, col, tagTxt) => {
        const y = yOf(priceVal);
        if (y < padT - 4 || y > padT + priceH + 4) return;
        ctx.save();
        ctx.setLineDash([4, 3]);
        ctx.strokeStyle = col;
        ctx.lineWidth = 1.1;
        ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(padL + chartW, y); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = col;
        ctx.font = '900 9px "Noto Sans TC", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(tagTxt, padL + 4, y - 6);
        ctx.restore();
      };
      drawHLine(entryPrice, 'rgba(250, 204, 21, 0.75)', '開倉線');
      if (mode === 'live' && opts.showLevels !== false) {
        drawHLine(tpPrice, 'rgba(16, 185, 129, 0.80)', cfg.dir === 'long' ? '🎯多單止盈' : '🎯空單止盈');
        drawHLine(liqPrice, 'rgba(248, 113, 113, 0.85)', cfg.lev >= 7 ? `⚠️${cfg.lev}x強平線` : `🛑${cfg.lev}x止損線`);
      }

      // 最新價格浮動膠囊 ＋ 頂部交易所行情標題列
      const lastBar = vis[vis.length - 1];
      const chgPct = ((lastBar.c - entryPrice) / Math.max(0.0001, entryPrice)) * 100;
      const isUpNow = chgPct >= 0;
      const lastY = yOf(lastBar.c);
      ctx.fillStyle = isUpNow ? '#10b981' : '#ef4444';
      ctx.fillRect(padL + chartW + 2, lastY - 8, padR - 4, 16);
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 9px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(fmtPrice(lastBar.c), padL + chartW + padR / 2, lastY + 0.5);

      // 頂部即時資訊條
      ctx.textAlign = 'left';
      ctx.fillStyle = '#fde047';
      ctx.font = '900 10.5px "Noto Sans TC", ui-monospace, sans-serif';
      ctx.fillText(`${symbol}`, padL + 2, 11);
      ctx.fillStyle = isUpNow ? '#34d399' : '#f87171';
      ctx.font = '900 10.5px ui-monospace, monospace';
      ctx.fillText(`${fmtPrice(lastBar.c)} (${isUpNow ? '+' : ''}${chgPct.toFixed(1)}%)`, padL + 92, 11);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#94a3b8';
      ctx.font = '700 9px ui-monospace, monospace';
      ctx.fillText('MA5 金 · MA10 青', padL + chartW, 11);

      if (revealDone && cfg.bannerText) {
        ctx.fillStyle = 'rgba(10, 16, 32, 0.78)';
        ctx.fillRect(padL + 16, padT + priceH * 0.34, chartW - 32, 28);
        ctx.strokeStyle = (cfg.outcome === 'moon' || cfg.outcome === 'bull') ? '#34d399' : '#f87171';
        ctx.lineWidth = 1.6;
        ctx.strokeRect(padL + 16, padT + priceH * 0.34, chartW - 32, 28);
        ctx.fillStyle = '#fef08a';
        ctx.font = '900 12px "Noto Sans TC", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(cfg.bannerText, padL + chartW / 2, padT + priceH * 0.34 + 14.5);
      }

      ctx.restore();
      return true;
    };

    draw(false);
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => draw(false));

    if (mode === 'live') {
      let tickCnt = 0;
      const iv = setInterval(() => {
        if (!document.body.contains(canvas)) { clearInterval(iv); return; }
        tickCnt++;
        const last = bars[bars.length - 1];
        if (tickCnt % 3 === 0) {
          const open = last.c;
          const pull = (entryPrice - open) * 0.18;
          const close = Math.max(basePrice * 0.25, open + pull + (Math.random() - 0.5) * basePrice * volScale);
          bars.push({
            o: open,
            h: Math.max(open, close) + Math.random() * basePrice * volScale * 0.55,
            l: Math.max(basePrice * 0.1, Math.min(open, close) - Math.random() * basePrice * volScale * 0.55),
            c: close,
            v: 22 + Math.random() * 52
          });
          if (bars.length > 48) bars.shift();
        } else {
          // 當前最後一根 K 棒即時跳動拉扯！
          const jitter = (Math.random() - 0.5) * basePrice * volScale * 0.6;
          last.c = Math.max(basePrice * 0.25, last.c + jitter);
          if (last.c > last.h) last.h = last.c;
          if (last.c < last.l) last.l = last.c;
          last.v = Math.min(120, last.v + Math.random() * 8);
        }
        draw(false);
      }, 280);
      activeKlineTimers.push(iv);
    } else if (mode === 'settle') {
      let idxS = 0;
      const iv = setInterval(() => {
        if (!document.body.contains(canvas)) { clearInterval(iv); return; }
        if (idxS < settleScript.length) {
          bars.push(settleScript[idxS]);
          idxS++;
          const doneNow = idxS >= settleScript.length;
          draw(doneNow);
          if (doneNow) {
            clearInterval(iv);
            if (typeof opts.onDone === 'function') opts.onDone();
          }
        } else {
          clearInterval(iv);
        }
      }, 145);
      activeKlineTimers.push(iv);
    }

    return {
      update(next) {
        Object.assign(cfg, next || {});
        draw(false);
      }
    };
  }


  return {
    saveLocalGame, loadLocalGame, getLocalSaveMeta, clearLocalGame,
    loadLifetimeStats, recordMatchResult, resetLifetimeStats, renderLifetimeStatsHtml,
    drawNetWorthChart, renderMinimap, pickMinimapTarget, bindKeyboardShortcuts, mountKlineChart, stopAllKlineCharts
  };
})();
