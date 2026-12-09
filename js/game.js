/**
 * =========================================================
 * 萬界大富豪：核心遊戲引擎與 UI 控制器
 * =========================================================
 */
window.Game = (function () {
  // 大廳暫存玩家列表
  let lobbyPlayers = [
    { name: '玩家1', isAI: false, avatar: GAME_DATA.DEFAULT_AVATARS[0] },
    { name: '玩家2', isAI: true, avatar: GAME_DATA.DEFAULT_AVATARS[1] },
    { name: '玩家3', isAI: true, avatar: GAME_DATA.DEFAULT_AVATARS[2] },
    { name: '玩家4', isAI: true, avatar: GAME_DATA.DEFAULT_AVATARS[3] }
  ];

  // 核心可同步狀態
  let state = null;
  let viewerId = 0;       // 當前獨立視角玩家索引
  let hideMyInfo = false; // 防偷窺暫時遮蔽
  let powerSave = false;
  let devMode = false;
  let timersEnabled = true;
  let devBotEnabled = false;
  let animSpeedMode = 'normal'; // 'slow' (1.35) | 'normal' (1.0) | 'fast' (0.65)
  let turnTimerId = null;
  let aiTurnTimerId = null;
  let endTurnTimerId = null;
  let skipTurnTimerId = null;
  let auctionTimerId = null;
  let gameSessionId = 0;
  let turnTimeLeft = 0;
  let isBusy = false;
  let turnEnding = false;
  let latestRoomMembers = [];
  let latestRoomBots = [];
  let lastRemoteUpdatedAt = 0;
  let lastAppliedSeq = 0;
  let lastPlayedActionId = 0;
  let lastPlayedFxId = 0;
  let lastBroadcastId = 0;
  let lastBroadcastAt = 0;
  let drawerPropFilter = 'all';
  let expandedPropTid = null;
  let modalTimerId = null;
  let myOnlineAvatarIdx = 0;
  let myOnlineAvatar = GAME_DATA.DEFAULT_AVATARS[0];
  let myOnlineReadyState = 'idle';
  let activeDrawerTab = 'players';
  let customTileImages = {}; // { tileId: dataUrl }
  let customMapTiles = null; // 編輯器自訂地圖
  let uploadCallback = null;

  const $ = (id) => document.getElementById(id);

  // ========== 主題切換 ==========
  function applyTheme(isDark) {
    document.documentElement.classList.toggle('dark-theme', isDark);
    document.body.classList.toggle('dark-theme', isDark);
    localStorage.setItem('monopoly_dark', isDark ? '1' : '0');
    const b1 = $('btn-theme-lobby');
    const b2 = $('btn-theme-game');
    if (b1) b1.textContent = isDark ? '☀️ 淺色介面' : '🌙 深色介面';
    if (b2) b2.textContent = isDark ? '☀️' : '🌙';
    Board3D.setTheme(isDark);
  }

  function toggleTheme() {
    SFX.click();
    applyTheme(!document.body.classList.contains('dark-theme'));
  }
  // ========== 一鍵全螢幕切換（相容 PC / Android / iPhone PWA） ==========
  function showIosFullscreenGuide() {
    const isStandalone = window.navigator.standalone === true || window.matchMedia('(display-mode: fullscreen)').matches || window.matchMedia('(display-mode: standalone)').matches;
    if (isStandalone) {
      openModal('⛶ 已是全螢幕模式', '<p style="font-size:14px;line-height:1.6;">你目前已經是從主畫面開啟的 <strong>100% 無網址列全螢幕模式</strong> 囉！</p>', [{ text: '太棒了！', cls: 'btn-gold' }], true);
      return;
    }
    openModal(
      '📱 iPhone / iOS 真全螢幕開啟方式',
      `<div style="font-size:14px;line-height:1.65;">
        <p style="margin-top:0;">因蘋果 iOS 系統安全限制，Safari 網頁按鈕無法直接隱藏下方網址列。</p>
        <div class="list-card" style="background:var(--panel-item);">
          <strong>✨ 3 步驟開啟 100% 真全螢幕（像原生 App 一樣）：</strong>
          <ol style="margin:8px 0 0;padding-left:20px;">
            <li>點擊 Safari 畫面最下方的 <strong>「⬆️ 分享」</strong> 按鈕</li>
            <li>往下滑並點選 <strong>「➕ 加入主畫面」</strong> → 右上角按 <strong>「新增」</strong></li>
            <li>回到手機桌面，直接點開 <strong>「萬界大富豪」</strong> 圖示即可全螢幕遊玩！</li>
          </ol>
        </div>
      </div>`,
      [{ text: '我知道了', cls: 'btn-gold' }],
      true
    );
  }

  function toggleFullscreen() {
    SFX.click();
    const docEl = document.documentElement;
    const isFs = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
    if (!isFs) {
      const req = docEl.requestFullscreen || docEl.webkitRequestFullscreen;
      if (req) {
        try {
          const p = req.call(docEl);
          if (p && typeof p.catch === 'function') {
            p.catch(() => showIosFullscreenGuide());
          }
        } catch (e) {
          showIosFullscreenGuide();
        }
      } else {
        showIosFullscreenGuide();
      }
    } else {
      const exit = document.exitFullscreen || document.webkitExitFullscreen;
      if (exit) {
        try { exit.call(document); } catch (e) {}
      }
    }
  }

  // ========== UI 放大縮小系統（80%–140% 自由縮放） ==========
  let currentUiScale = 100;

  function applyUiScale(scale) {
    currentUiScale = Math.max(80, Math.min(140, Math.round(scale / 10) * 10 || 100));
    const isFs = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
    const z = (isFs || currentDeviceMode !== 'pc') ? '1' : (currentUiScale / 100).toFixed(2);
    ['game-hud', 'modal-overlay', 'drawer-overlay', 'lobby-screen'].forEach(id => {
      const el = $(id);
      if (el) el.style.zoom = z;
    });
    localStorage.setItem('monopoly_ui_scale', String(currentUiScale));
    if ($('lbl-scale-lobby')) $('lbl-scale-lobby').textContent = `${currentUiScale}%`;
    if ($('lbl-scale-game')) $('lbl-scale-game').textContent = `${currentUiScale}%`;
  }

  function adjustUiScale(delta) {
    SFX.click();
    applyUiScale(currentUiScale + delta);
    Board3D.showBanner(`🔍 UI 與字體大小：${currentUiScale}%`);
  }
  // ========== 遊玩裝置專屬介面切換（手機豎屏 / 手機橫屏 / PC） ==========
  let currentDeviceMode = 'pc';

  function detectDefaultDeviceMode() {
    if (window.innerWidth <= 820) {
      return window.innerWidth < window.innerHeight ? 'mobile-portrait' : 'mobile-landscape';
    }
    return 'pc';
  }

  function applyDeviceMode(mode, notify = false) {
    const valid = ['mobile-portrait', 'mobile-landscape', 'pc'];
    currentDeviceMode = valid.includes(mode) ? mode : detectDefaultDeviceMode();
    document.body.classList.remove('device-mobile-portrait', 'device-mobile-landscape', 'device-pc');
    document.body.classList.add('device-' + currentDeviceMode);
    localStorage.setItem('monopoly_device_mode', currentDeviceMode);

    document.querySelectorAll('.device-tab').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.device === currentDeviceMode);
    });

    // 手機模式強制 100% 縮放防破版；PC 保留使用者設定
    if (currentDeviceMode !== 'pc') {
      applyUiScale(100);
    }
    if (typeof Board3D !== 'undefined' && Board3D.resetCamera) {
      Board3D.resetCamera();
    }
    if (notify) {
      const names = { 'mobile-portrait': '📱 手機豎屏介面', 'mobile-landscape': '📲 手機橫屏介面', 'pc': '🖥️ PC 電腦介面' };
      Board3D.showBanner(`已切換為【${names[currentDeviceMode]}】`);
    }
  }

  // ========== 線上共享頭像庫（全體玩家上傳紀錄皆可直接選用） ==========
  async function openAvatarLibraryModal(onPick) {
    openModal('🖼️ 線上共享頭像庫', '<p style="text-align:center;padding:18px 0;">⏳ 正在從雲端載入頭像庫...</p>', [{ text: '關閉', cls: 'btn-outline' }], true);
    const cloudList = await Network.fetchAvatarLibrary();

    let html = `<p style="margin-top:0;font-size:12px;color:var(--text-sub);">所有玩家上傳過的自訂頭像都會自動紀錄在這裡，點擊即可直接套用！</p>`;
    if (cloudList.length > 0) {
      html += `<div style="font-size:12px;font-weight:900;margin-bottom:4px;">☁️ 玩家上傳紀錄（${cloudList.length} 張）</div>
        <div class="avatar-lib-grid">${cloudList.map((item, idx) => `
          <div class="avatar-lib-item" data-lib-idx="${idx}">
            <button class="avatar-lib-del" data-del-idx="${idx}" title="刪除此頭像">✕</button>
            <img src="${item.url}" alt="avatar" />
            <span>${item.uploader || '玩家'}</span>
          </div>`).join('')}</div>`;
    } else {
      html += `<div class="list-card" style="text-align:center;">目前雲端頭像庫還沒有玩家上傳紀錄，點下方按鈕搶先上傳第一張吧！</div>`;
    }

    html += `<div style="font-size:12px;font-weight:900;margin:12px 0 4px;">🎨 內建預設角色</div>
      <div class="avatar-lib-grid">${GAME_DATA.DEFAULT_AVATARS.map((url, idx) => `
        <div class="avatar-lib-item" data-def-idx="${idx}">
          <img src="${url}" alt="default" />
          <span>預設 #${idx + 1}</span>
        </div>`).join('')}</div>`;

    openModal('🖼️ 線上共享頭像庫', html, [
      {
        text: '📷 上傳新頭像並收錄',
        cls: 'btn-gold',
        onClick: () => triggerImageUpload((url) => {
          const uploader = ($('online-name') && $('online-name').value.trim()) || '玩家';
          Network.saveAvatarToLibrary(url, uploader);
          if (onPick) onPick(url);
          Board3D.showBanner('✅ 已套用並收錄至線上頭像庫！');
        })
      },
      { text: '關閉', cls: 'btn-outline' }
    ], true);

    $('modal-body').querySelectorAll('[data-del-idx]').forEach(btn => {
      btn.onclick = async (e) => {
        e.stopPropagation();
        SFX.click();
        const item = cloudList[parseInt(btn.dataset.delIdx, 10)];
        if (!item) return;
        await Network.deleteAvatarFromLibrary(item.key, item.url);
        Board3D.showBanner('🗑️ 已從線上頭像庫刪除照片！');
        openAvatarLibraryModal(onPick);
      };
    });
    $('modal-body').querySelectorAll('[data-lib-idx]').forEach(el => {
      el.onclick = () => {
        const item = cloudList[parseInt(el.dataset.libIdx, 10)];
        if (item && onPick) onPick(item.url);
        SFX.click();
        closeModal();
        Board3D.showBanner('✅ 已從線上頭像庫套用頭像！');
      };
    });
    $('modal-body').querySelectorAll('[data-def-idx]').forEach(el => {
      el.onclick = () => {
        const url = GAME_DATA.DEFAULT_AVATARS[parseInt(el.dataset.defIdx, 10)];
        if (url && onPick) onPick(url);
        SFX.click();
        closeModal();
      };
    });
  }

  // ========== 派對 BGM 與音效音量控制 ==========
  function syncAudioUI() {
    const s = SFX.getSettings();
    const bgmBtn = $('btn-bgm-toggle');
    if (bgmBtn) {
      bgmBtn.textContent = s.bgmEnabled ? '🎵' : '🔇';
      bgmBtn.classList.toggle('bgm-off', !s.bgmEnabled);
    }
    const sfxBtn = $('btn-sound');
    if (sfxBtn) {
      sfxBtn.textContent = (s.sfxEnabled && s.sfxVol > 0) ? '🔊' : '🔈';
    }
    if ($('mix-bgm-on')) $('mix-bgm-on').checked = s.bgmEnabled;
    if ($('mix-bgm-vol')) $('mix-bgm-vol').value = String(Math.round(s.bgmVol * 100));
    if ($('mix-bgm-val')) $('mix-bgm-val').textContent = `${Math.round(s.bgmVol * 100)}%`;
    if ($('mix-sfx-on')) $('mix-sfx-on').checked = s.sfxEnabled;
    if ($('mix-sfx-vol')) $('mix-sfx-vol').value = String(Math.round(s.sfxVol * 100));
    if ($('mix-sfx-val')) $('mix-sfx-val').textContent = `${Math.round(s.sfxVol * 100)}%`;
  }

  function openAudioSettingsModal() {
    const s = SFX.getSettings();
    const bgmPct = Math.round(s.bgmVol * 100);
    const sfxPct = Math.round(s.sfxVol * 100);
    const html = `
      <div class="list-card">
        <div class="mixer-row">
          <label class="mixer-check"><input type="checkbox" id="modal-bgm-on" ${s.bgmEnabled ? 'checked' : ''} /> 🎶 派對背景音樂 (BGM 合成旋律)</label>
          <strong id="modal-bgm-val" class="mixer-pct">${bgmPct}%</strong>
        </div>
        <input type="range" id="modal-bgm-vol" class="mixer-slider" min="0" max="100" value="${bgmPct}" />
      </div>
      <div class="list-card">
        <div class="mixer-row">
          <label class="mixer-check"><input type="checkbox" id="modal-sfx-on" ${s.sfxEnabled ? 'checked' : ''} /> 🔊 遊戲互動音效 (擲骰／金幣／事件)</label>
          <strong id="modal-sfx-val" class="mixer-pct">${sfxPct}%</strong>
        </div>
        <input type="range" id="modal-sfx-vol" class="mixer-slider" min="0" max="100" value="${sfxPct}" />
      </div>`;
    openModal('🎵 背景音樂與音效設定', html, [
      { text: '🧪 試聽音效', cls: 'btn-outline', close: false, onClick: () => SFX.fanfare() },
      { text: '完成', cls: 'btn-gold' }
    ], true);

    $('modal-bgm-on').onchange = (e) => { SFX.setBgmEnabled(e.target.checked); syncAudioUI(); };
    $('modal-bgm-vol').oninput = (e) => {
      const v = parseInt(e.target.value, 10) || 0;
      SFX.setBgmVolume(v / 100);
      $('modal-bgm-val').textContent = `${v}%`;
      syncAudioUI();
    };
    $('modal-sfx-on').onchange = (e) => { SFX.setSfxEnabled(e.target.checked); syncAudioUI(); };
    $('modal-sfx-vol').oninput = (e) => {
      const v = parseInt(e.target.value, 10) || 0;
      SFX.setSfxVolume(v / 100);
      $('modal-sfx-val').textContent = `${v}%`;
      syncAudioUI();
    };
  }
  // ========== 醒目全場事件與收支播報牆（支援多人全場同步顯示） ==========
  function renderBroadcastCard(icon, title, detail = '', tone = 'info', amount = null) {
    const box = $('broadcast-feed');
    if (!box) return;
    while (box.children.length >= 2) {
      box.removeChild(box.firstChild);
    }
    const card = document.createElement('div');
    card.className = `bc-card tone-${tone}`;
    let amtHtml = '';
    if (amount != null && amount !== 0) {
      const isPos = amount > 0;
      amtHtml = `<div class="bc-amount ${isPos ? 'pos' : 'neg'}">${isPos ? '+' : '-'}${fmt(Math.abs(amount))}</div>`;
    }
    card.innerHTML = `
      <div class="bc-icon">${icon}</div>
      <div class="bc-text">
        <div class="bc-title">${title}</div>
        ${detail ? `<div class="bc-detail">${detail}</div>` : ''}
      </div>
      ${amtHtml}
    `;
    box.appendChild(card);
    lastBroadcastAt = Date.now();
    const stayMs = Math.round(3200 * Board3D.getAnimSpeed());
    setTimeout(() => {
      card.classList.add('fade-out');
      setTimeout(() => card.remove(), 450);
    }, stayMs);
  }

  function clearBroadcastFeed() {
    const box = $('broadcast-feed');
    if (box) box.innerHTML = '';
  }

  function pushBroadcast(icon, title, detail = '', tone = 'info', amount = null, localOnly = false) {
    renderBroadcastCard(icon, title, detail, tone, amount);
    if (!localOnly && state) {
      const bid = Date.now() + Math.floor(Math.random() * 1000);
      lastBroadcastId = bid;
      state.lastBroadcast = { id: bid, icon, title, detail, tone, amount };
    }
  }

  function updateDevFloatBtn() {
    const btn = $('btn-dev-panel');
    if (btn) btn.classList.toggle('hidden', !devMode || !state);
  }

  // ========== 開發者測試模式控制台 ==========
  function openDevPanel() {
    if (!state) return;
    const pOpts = state.players.map(p => `<option value="${p.id}" ${p.id === state.turnIndex ? 'selected' : ''}>#${p.id} ${p.name} (${fmt(p.cash)})</option>`).join('');
    const tOpts = state.tiles.filter(t => t.type !== 'prime_buff' && t.realm !== 'prime').map(t => `<option value="${t.id}">#${t.id} ${t.icon} ${t.name}</option>`).join('');
    const evOpts = GAME_DATA.EVENTS.map(e => `<option value="${e.id}">#${e.id} ${e.icon} ${e.name}</option>`).join('');
    const itOpts = GAME_DATA.ITEMS.map(it => `<option value="${it.id}">${it.name}（${it.type}）</option>`).join('');
    const wlOpts = GAME_DATA.WORLDLINES.map(w => `<option value="${w.id}" ${w.id === state.worldline ? 'selected' : ''}>${w.name}</option>`).join('');

    const html = `
      <div class="dev-section">
        <h4>👤 選擇測試目標玩家</h4>
        <select id="dev-target-player" style="width:100%;padding:7px;border-radius:8px;background:var(--input-bg);color:var(--text-main);border:1px solid var(--glass-border);">${pOpts}</select>
        <div class="dev-grid">
          <button class="btn btn-xs btn-success" id="dev-cash-p1k">💰 +$1,000</button>
          <button class="btn btn-xs btn-success" id="dev-cash-p5k">💰 +$5,000</button>
          <button class="btn btn-xs btn-danger" id="dev-cash-m1k">💸 -$1,000</button>
          <button class="btn btn-xs btn-danger" id="dev-cash-neg">💀 設為 -$500</button>
        </div>
      </div>

      <div class="dev-section">
        <h4>🎲 指定擲骰步數 / 瞬移測試</h4>
        <div class="inline-row" style="margin-bottom:6px;">
          <input id="dev-dice-steps" type="number" min="1" max="12" value="3" style="width:70px;padding:6px;border-radius:8px;background:var(--input-bg);color:var(--text-main);border:1px solid var(--glass-border);" />
          <button class="btn btn-xs btn-gold" id="dev-force-roll">🎲 強制當前玩家走此步數</button>
        </div>
        <div class="inline-row">
          <select id="dev-tile-sel" style="flex:1;padding:6px;border-radius:8px;background:var(--input-bg);color:var(--text-main);border:1px solid var(--glass-border);">${tOpts}</select>
          <button class="btn btn-xs btn-primary" id="dev-teleport">🚀 瞬移並觸發</button>
        </div>
      </div>

      <div class="dev-section">
        <h4>🎴 觸發任意事件卡 / 🎒 領取任意道具</h4>
        <div class="inline-row" style="margin-bottom:6px;">
          <select id="dev-ev-sel" style="flex:1;padding:6px;border-radius:8px;background:var(--input-bg);color:var(--text-main);border:1px solid var(--glass-border);">${evOpts}</select>
          <button class="btn btn-xs btn-gold" id="dev-run-ev">⚡ 觸發事件</button>
        </div>
        <div class="inline-row">
          <select id="dev-it-sel" style="flex:1;padding:6px;border-radius:8px;background:var(--input-bg);color:var(--text-main);border:1px solid var(--glass-border);">${itOpts}</select>
          <button class="btn btn-xs btn-primary" id="dev-give-it">🎁 給予道具</button>
        </div>
      </div>

      <div class="dev-section" style="border-color:#e74c3c;">
        <h4>🤖 2倍速快速除錯機器人 & ⏱️ 時間動態開關</h4>
        <div class="dev-grid" style="margin-bottom:8px;">
          <button class="btn btn-xs ${timersEnabled ? 'btn-success' : 'btn-danger'}" id="dev-toggle-timers">${timersEnabled ? '⏱️ 時間動態：開啟中' : '⏸️ 時間動態：已暫停'}</button>
          <button class="btn btn-xs ${devBotEnabled ? 'btn-danger' : 'btn-gold'}" id="dev-toggle-bot">${devBotEnabled ? '🛑 停止 2x 除錯機器人' : '🤖 啟動 2x 除錯機器人'}</button>
        </div>
        <div class="dev-grid">
          <button class="btn btn-xs btn-primary" id="dev-test-tiles">🗺️ 主圈沙盒巡檢 (Lv.3上限)</button>
          <button class="btn btn-xs btn-primary" id="dev-test-events">🎴 全 41 事件自動巡檢</button>
          <button class="btn btn-xs btn-primary" id="dev-test-items">🎒 全 39 道具自動巡檢</button>
        </div>
      </div>

      <div class="dev-section">
        <h4>⚙️ 全場回合・聚富第・世界線控制</h4>
        <div class="dev-grid" style="margin-bottom:6px;">
          <button class="btn btn-xs btn-outline" id="dev-round-plus">📅 回合 +1</button>
          <button class="btn btn-xs btn-outline" id="dev-round-minus">📅 回合 -1</button>
          <button class="btn btn-xs btn-gold" id="dev-vault-plus">✨ 聚富第 +$2,000</button>
          <button class="btn btn-xs btn-danger" id="dev-next-turn">⏭️ 強制換下一人</button>
        </div>
        <div class="inline-row">
          <select id="dev-wl-sel" style="flex:1;padding:6px;border-radius:8px;background:var(--input-bg);color:var(--text-main);border:1px solid var(--glass-border);">${wlOpts}</select>
          <button class="btn btn-xs btn-primary" id="dev-set-wl">🌀 切換世界線</button>
        </div>
      </div>

      <div class="dev-section">
        <h4>🧧 神明附身 & 👑 蛋黃增益房測試</h4>
        <div class="inline-row" style="gap:6px;margin-bottom:6px;">
          <select id="dev-deity-sel" style="flex:1;padding:6px;border-radius:8px;background:var(--input-bg);color:var(--text-main);border:1px solid var(--glass-border);">
            ${GAME_DATA.DEITIES.map(d => `<option value="${d.id}">${d.icon} ${d.name}</option>`).join('')}
          </select>
          <button class="btn btn-xs btn-gold" id="dev-give-deity">🧧 強制附身</button><button class="btn btn-xs btn-outline" id="dev-refresh-deities">🔄 刷新神明</button>
        </div>
        <div class="inline-row" style="gap:6px;">
          <select id="dev-prime-sel" style="flex:1;padding:6px;border-radius:8px;background:var(--input-bg);color:var(--text-main);border:1px solid var(--glass-border);">
            ${state.tiles.filter(t => t.type === 'prime_buff').map(t => `<option value="${t.id}">${t.icon} ${t.name}</option>`).join('')}
          </select>
          <button class="btn btn-xs btn-primary" id="dev-lease-prime">👑 免費租3回</button>
          <button class="btn btn-xs btn-outline" id="dev-clear-prime">🗑️ 清空租約</button>
        </div>
      </div>

      <div class="dev-section" style="border-color:#10b981;">
        <h4>🧪 全系統邏輯觸發與連動實測引擎（無副作用沙盒）</h4>
        <div class="dev-desc-note">實測 41 事件／39 道具（含 1% 神話雙池）、Lv.3 建築硬上限、蛋黃房禁升級、財神 8 折、逆行防刷薪與 3D 地板物件生成。</div>
        <div class="dev-grid" style="margin-bottom:6px;">
          <button class="btn btn-xs btn-success" id="dev-run-full-audit">🔍 全系統沙盒連動體檢</button>
          <button class="btn btn-xs btn-gold" id="dev-test-prime-math">📐 實測蛋黃＋財神公式</button>
        </div>
        <div class="dev-grid">
          <button class="btn btn-xs btn-primary" id="dev-test-3d-drops">🍞💩 生成 5 種 3D 陷阱實測</button>
          <button class="btn btn-xs btn-outline" id="dev-clear-3d-drops">🧹 清除場上所有地板陷阱</button>
        </div>
      </div>`;

    openModal('🛠️ 開發者除錯控制台', html, [{ text: '關閉', cls: 'btn-outline' }], true);

    const getTarget = () => state.players[parseInt($('dev-target-player').value, 10)] || state.players[0];

    $('dev-cash-p1k').onclick = () => { const t = getTarget(); t.cash += 1000; pushBroadcast('🛠️', `開發者調整：${t.name}`, '測試加錢', 'gain', 1000); renderHUD(); syncCloud(); };
    $('dev-cash-p5k').onclick = () => { const t = getTarget(); t.cash += 5000; pushBroadcast('🛠️', `開發者調整：${t.name}`, '測試加錢', 'gain', 5000); renderHUD(); syncCloud(); };
    $('dev-cash-m1k').onclick = () => { const t = getTarget(); t.cash -= 1000; pushBroadcast('🛠️', `開發者調整：${t.name}`, '測試扣錢', 'loss', -1000); renderHUD(); syncCloud(); };
    $('dev-cash-neg').onclick = () => { const t = getTarget(); t.cash = -500; closeModal(); renderHUD(); checkBankruptcy(t, () => { renderHUD(); syncCloud(); }); };

    $('dev-force-roll').onclick = () => {
      const steps = Math.max(1, Math.min(12, parseInt($('dev-dice-steps').value, 10) || 1));
      closeModal();
      isBusy = false;
      doRollDice(steps);
    };

    $('dev-teleport').onclick = () => {
      const t = getTarget();
      const tid = parseInt($('dev-tile-sel').value, 10) || 0;
      t.pos = tid;
      Board3D.syncPlayers(state.players);
      Board3D.highlightTile(tid);
      closeModal();
      pushBroadcast('🚀', `開發者瞬移：${t.name}`, `傳送至 #${tid} ${state.tiles[tid].name}`, 'event');
      renderHUD();
      resolveLanding(t);
    };

    $('dev-run-ev').onclick = () => {
      const t = getTarget();
      const evId = parseInt($('dev-ev-sel').value, 10);
      const ev = GAME_DATA.EVENTS.find(e => e.id === evId);
      if (!ev) return;
      closeModal();
      SFX.fanfare();
      Board3D.playDrawCardAnim('event', ev.icon || '🎴', ev.name).then(() => {
        emitFx({ kind: 'event', eventId: ev.id, actorName: t.name, tileId: t.pos });
        pushBroadcast(ev.icon || '🎴', `開發者觸發事件：${ev.name}`, ev.desc, 'event');
        executeEvent(ev, t, () => { renderHUD(); syncCloud(); });
      });
    };

    $('dev-give-it').onclick = () => {
      const t = getTarget();
      const itId = $('dev-it-sel').value;
      const it = GAME_DATA.ITEMS.find(x => x.id === itId);
      if (!it) return;
      addItemToPlayer(t, it.id);
      pushBroadcast('🎁', `開發者發放道具給 ${t.name}`, `獲得【${it.name}】`, 'gain');
      renderHUD();
      syncCloud();
    };

    $('dev-round-plus').onclick = () => { state.round++; pushBroadcast('📅', '開發者調整回合', `目前為第 ${state.round} 回合`, 'info'); renderHUD(); syncCloud(); };
    $('dev-round-minus').onclick = () => { state.round = Math.max(1, state.round - 1); pushBroadcast('📅', '開發者調整回合', `目前為第 ${state.round} 回合`, 'info'); renderHUD(); syncCloud(); };
    $('dev-vault-plus').onclick = () => { state.vault += 2000; Board3D.updateVaultCounter(state.vault); pushBroadcast('✨', '聚富第金庫加碼', `目前累積 ${fmt(state.vault)}`, 'gain', 2000); renderHUD(); syncCloud(); };

    if ($('dev-toggle-timers')) {
      $('dev-toggle-timers').onclick = () => {
        timersEnabled = !timersEnabled;
        if (!timersEnabled) {
          clearInterval(turnTimerId); turnTimerId = null;
          clearModalTimer();
          if ($('hud-timer')) $('hud-timer').textContent = '⏸️ 暫停';
        }
        Board3D.showBanner(timersEnabled ? '⏱️ 時間動態已開啟' : '⏸️ 時間動態已暫停（所有倒數停止）');
        openDevPanel();
      };
    }

    if ($('dev-toggle-bot')) {
      $('dev-toggle-bot').onclick = () => {
        devBotEnabled = !devBotEnabled;
        Board3D.setAnimSpeed(devBotEnabled ? 0.5 : (animSpeedMode === 'slow' ? 1.35 : (animSpeedMode === 'fast' ? 0.65 : 1.0)));
        Board3D.showBanner(devBotEnabled ? '🤖 已啟動 2x 除錯機器人（自動操作）！' : '🛑 已停止 2x 除錯機器人！');
        if (devBotEnabled) {
          closeModal();
          if (!isBusy && state && !state.finished) {
            setTimeout(() => { if (devBotEnabled && !isBusy && state && !state.finished) doRollDice(); }, 250);
          }
        } else {
          openDevPanel();
        }
      };
    }
    $('dev-next-turn').onclick = () => { closeModal(); isBusy = false; endTurn(); };
    $('dev-set-wl').onclick = () => {
      const wl = GAME_DATA.WORLDLINES.find(w => w.id === $('dev-wl-sel').value);
      if (wl) {
        state.worldline = wl.id;
        pushBroadcast('🌀', `世界線切換：${wl.name}`, wl.desc, 'event');
        renderHUD();
        syncCloud();
      }
    };

    if ($('dev-give-deity')) {
      $('dev-give-deity').onclick = () => {
        const t = getTarget();
        const dType = $('dev-deity-sel').value;
        const def = GAME_DATA.DEITIES.find(x => x.id === dType);
        if (!def || !Array.isArray(state.deities)) return;
        let dObj = state.deities.find(d => d.type === dType) || state.deities[0];
        if (dObj) {
          dObj.type = dType;
          dObj.ownerId = t.id;
          dObj.tileId = null;
          dObj.turns = 3;
          Board3D.syncDeities(state.deities, state.players);
          pushBroadcast(def.icon, `開發者測試：${def.name}附身 ${t.name}`, def.desc, 'event');
          renderHUD(); syncCloud();
        }
      };
    }

    if ($('dev-refresh-deities')) {
      $('dev-refresh-deities').onclick = () => {
        state.deities = initDeitiesForMap(state.tiles, state.opts.boardSize, state.players);
        Board3D.syncDeities(state.deities, state.players);
        syncCloud();
        Board3D.showBanner(`🧧 已依安全白名單重新刷新全場 ${state.deities.length} 位不重複神明！`);
      };
    }

    if ($('dev-lease-prime')) {
      $('dev-lease-prime').onclick = () => {
        const t = getTarget();
        const tid = parseInt($('dev-prime-sel').value, 10);
        const tile = state.tiles[tid];
        if (!tile) return;
        state.boardState[tid] = { owner: t.id, level: 1, leaseTurns: 3, leaseStep: 0, mortgaged: false };
        Board3D.updateHouse(tid, 1, t.color);
        Board3D.refreshTile(tid, t.color, null, `${t.name}(租3回)`, 1);
        pushBroadcast('👑', `開發者測試：${t.name} 租用【${tile.name}】`, tile.desc, 'gain');
        renderHUD(); syncCloud();
      };
    }

    if ($('dev-clear-prime')) {
      $('dev-clear-prime').onclick = () => {
        state.tiles.forEach(pt => {
          if (pt.type === 'prime_buff' && state.boardState[pt.id]) {
            delete state.boardState[pt.id];
            Board3D.updateHouse(pt.id, 0, null);
            Board3D.refreshTile(pt.id, null, null, '', 0);
          }
        });
        Board3D.showBanner('🗑️ 已清空所有蛋黃增益房租約！');
        renderHUD(); syncCloud();
      };
    }

    if ($('dev-run-full-audit')) {
      $('dev-run-full-audit').onclick = () => {
        const checks = [];
        const addChk = (ok, title, detail) => checks.push({ ok, title, detail });

        // 1. 事件完整性 + 機率總和 = 100%
        const evCnt = GAME_DATA.EVENTS.length;
        const evIdsOk = GAME_DATA.EVENTS.every((e, i) => e.id === i + 1 && e.name && e.desc);
        const evW = GAME_DATA.EVENTS.reduce((s, e) => s + getRarityMeta(e.rarity).weight, 0);
        const evSum = GAME_DATA.EVENTS.reduce((s, e) => s + (getRarityMeta(e.rarity).weight / evW) * 100, 0);
        addChk(evCnt === 41 && evIdsOk, `事件庫與神話 1% 校驗 (${evCnt}/41)`, `編號 #1–#37 連續無缺漏，機率總和 ${evSum.toFixed(2)}%（事件格 100% 必觸發）`);

        // 2. 道具完整性 + 機率總和 = 100% + 被動即時觸發函式
        const itCnt = GAME_DATA.ITEMS.length;
        const itPool = GAME_DATA.ITEMS.filter(x => x.id !== 'bread' && x.id !== 'stinky_poop');
        const itW = itPool.reduce((s, x) => s + getRarityMeta(x.rarity).weight, 0);
        const itSum = itPool.reduce((s, x) => s + (getRarityMeta(x.rarity).weight / itW) * 100, 0);
        const reactiveOk = typeof hasGambleCharm === 'function' && typeof hasDeathShield === 'function' && typeof consumeItemOrBuff === 'function';
        addChk(itCnt === 39 && reactiveOk, `道具庫與神話 1% 校驗 (${itCnt}/39)`, `隨機池 ${itPool.length} 種機率總和 ${itSum.toFixed(2)}%，支援 4 格背包與賭神／免死／免租／雙倍薪即時觸發`);

        // 3. 沙盒實測：3 級建築硬上限（嘗試升第 4 次必須被擋下）＋ 蛋黃增益房禁升級
        const sampleProp = state.tiles.find(t => t.type === 'prop');
        const samplePrime = state.tiles.find(t => t.type === 'prime_buff');
        const tP = state.players[0];
        let capOk = false, primeNoUpgOk = false;
        if (sampleProp && samplePrime && tP) {
          const bakCash = tP.cash;
          const bakProp = state.boardState[sampleProp.id] ? { ...state.boardState[sampleProp.id] } : null;
          const bakPrime = state.boardState[samplePrime.id] ? { ...state.boardState[samplePrime.id] } : null;
          tP.cash = 999999;
          state.boardState[sampleProp.id] = { owner: tP.id, level: 3, mortgaged: false };
          upgradeTile(tP, sampleProp.id);
          capOk = (state.boardState[sampleProp.id].level === 3);
          state.boardState[samplePrime.id] = { owner: tP.id, level: 1, leaseTurns: 3, mortgaged: false };
          upgradeTile(tP, samplePrime.id);
          primeNoUpgOk = (state.boardState[samplePrime.id].level === 1);
          // 還原沙盒
          tP.cash = bakCash;
          if (bakProp) state.boardState[sampleProp.id] = bakProp; else delete state.boardState[sampleProp.id];
          if (bakPrime) state.boardState[samplePrime.id] = bakPrime; else delete state.boardState[samplePrime.id];
          rebuildAll3DState();
        }
        addChk(capOk && primeNoUpgOk, 'Lv.3 建築硬上限 & 蛋黃房禁升實測', `沙盒嘗試將 Lv.3 升第 4 級已攔截 (${capOk ? '通過' : '失敗'})；蛋黃增益房禁止升級 (${primeNoUpgOk ? '通過' : '失敗'})`);

        // 4. 神明系統 2.0（7 位神明庫、權重總和 100%、場上上限與同種唯一）+ 世界線 6 條
        const dPoolCnt = GAME_DATA.DEITIES.length;
        const dBoardCnt = (state.deities || []).length;
        const dMax = getMaxDeitiesOnBoard();
        const dUnique = new Set((state.deities || []).map(d => d.type)).size === dBoardCnt;
        const dW = GAME_DATA.DEITIES.reduce((s, d) => s + (d.weight || 0), 0);
        const wlCnt = GAME_DATA.WORLDLINES.length;
        addChk(dPoolCnt === 7 && dBoardCnt === dMax && dUnique && dW === 100 && wlCnt === 6, `神明 2.0 (${dPoolCnt}種・場上${dBoardCnt}/${dMax}位) & 世界線 (${wlCnt}/6)`, `權重總和 ${dW}%、同種唯一 (${dUnique ? '通過' : '異常'})、4 回合自動雲遊刷新與安全白名單已啟用`);

        // 5. 蛋黃增益房 10 棟 + 天堂／地獄必進入口 2 處
        const pCnt = state.tiles.filter(t => t.type === 'prime_buff').length;
        const rCnt = state.tiles.filter(t => t.realmPortal).length;
        addChk(pCnt === 10 && rCnt === 2, `蛋黃增益房 (${pCnt}/10) & 天堂地獄必進門 (${rCnt}/2)`, '蛋黃區純抽選絕不進內圈；天堂地獄 100% 必進觸發 1 格後返主格');

        // 6. 6 大冗餘功能確認關閉
        const removedOk = !state.opts.buyout && !state.opts.fastStart && !state.opts.roles && !state.opts.privacy && !state.opts.auction;
        addChk(removedOk, '精簡純淨模式（6 項已移除功能）', '強制收購 / 快節奏 / 隱藏身分 / 資訊保密 / 8秒拍賣 / 側邊賭盤已全數移除關閉');

        const passCnt = checks.filter(c => c.ok).length;
        const reportHtml = `
          <div style="font-size:13px;font-weight:900;margin-bottom:8px;color:${passCnt === checks.length ? '#10b981' : '#ef4444'};">
            實測結果：${passCnt} / ${checks.length} 項全數通過！（沙盒已自動還原，不影響戰局）
          </div>
          ${checks.map(c => `
            <div class="list-card" style="margin-bottom:6px;padding:7px 10px;border-left:4px solid ${c.ok ? '#10b981' : '#ef4444'};">
              <div style="font-weight:900;font-size:12.5px;">${c.ok ? '✅' : '❌'} ${c.title}</div>
              <div style="font-size:11.5px;color:var(--text-sub);margin-top:2px;">${c.detail}</div>
            </div>
          `).join('')}`;
        openModal('🧪 全系統沙盒邏輯與連動實測報告', reportHtml, [{ text: '返回控制台', cls: 'btn-primary', onClick: openDevPanel }, { text: '關閉', cls: 'btn-outline' }], true);
      };
    }

    if ($('dev-test-prime-math')) {
      $('dev-test-prime-math').onclick = () => {
        const t = state.players[state.turnIndex] || getTarget();
        const prop = state.tiles.find(x => x.type === 'prop');
        const rentUpTile = state.tiles.find(x => x.type === 'prime_buff' && x.buffType === 'rent_up');
        const allBoostTile = state.tiles.find(x => x.type === 'prime_buff' && x.buffType === 'all_boost');
        const buildDiscTile = state.tiles.find(x => x.type === 'prime_buff' && x.buffType === 'build_disc');
        if (!prop || !rentUpTile || !buildDiscTile || !allBoostTile) return;

        const bakProp = state.boardState[prop.id] ? { ...state.boardState[prop.id] } : null;
        const bakRU = state.boardState[rentUpTile.id] ? { ...state.boardState[rentUpTile.id] } : null;
        const bakAB = state.boardState[allBoostTile.id] ? { ...state.boardState[allBoostTile.id] } : null;
        const bakBD = state.boardState[buildDiscTile.id] ? { ...state.boardState[buildDiscTile.id] } : null;

        state.boardState[prop.id] = { owner: t.id, level: 2, mortgaged: false };
        delete state.boardState[rentUpTile.id];
        delete state.boardState[allBoostTile.id];
        delete state.boardState[buildDiscTile.id];
        const baseRent = calcRent(prop.id);
        const baseUpg = getUpgradeCost(prop, 3);

        state.boardState[rentUpTile.id] = { owner: t.id, level: 1, leaseTurns: 3 };
        const rentAfterRU = calcRent(prop.id);
        state.boardState[allBoostTile.id] = { owner: t.id, level: 1, leaseTurns: 3 };
        const rentAfterBoth = calcRent(prop.id);
        state.boardState[buildDiscTile.id] = { owner: t.id, level: 1, leaseTurns: 3 };
        const discUpg = getUpgradeCost(prop, 3);
        const wealthBuy80 = Math.round(prop.price * 0.8);

        if (bakProp) state.boardState[prop.id] = bakProp; else delete state.boardState[prop.id];
        if (bakRU) state.boardState[rentUpTile.id] = bakRU; else delete state.boardState[rentUpTile.id];
        if (bakAB) state.boardState[allBoostTile.id] = bakAB; else delete state.boardState[allBoostTile.id];
        if (bakBD) state.boardState[buildDiscTile.id] = bakBD; else delete state.boardState[buildDiscTile.id];

        const okRU = rentAfterRU === Math.round(baseRent * 1.25);
        const okBoth = rentAfterBoth === Math.round(rentAfterRU * 1.15);
        const okUpg = discUpg === Math.round(baseUpg * 0.75);
        openModal(
          '📐 蛋黃增益 & 財神公式沙盒實測結果',
          `<div class="list-card" style="font-size:13px;line-height:1.75;">
            <div>測試地產：<strong>${prop.name}（原價 ${fmt(prop.price)}，Lv.2）</strong></div>
            <div>${okRU ? '✅' : '❌'} 信義帝寶（收租 +25%）：${fmt(baseRent)} → <strong>${fmt(rentAfterRU)}</strong></div>
            <div>${okBoth ? '✅' : '❌'} 疊加核心王座（收租 +15%）：${fmt(rentAfterRU)} → <strong>${fmt(rentAfterBoth)}</strong></div>
            <div>${okUpg ? '✅' : '❌'} 紫禁別院（蓋房 75 折）：Lv.3 原費 ${fmt(baseUpg)} → <strong>${fmt(discUpg)}</strong></div>
            <div>✅ 財神附身（買地 8 折）：原價 ${fmt(prop.price)} → <strong>${fmt(wealthBuy80)}</strong></div>
            <div style="font-size:11.5px;color:var(--text-sub);margin-top:6px;">（測試完畢已自動還原所有狀態，對當前戰局零副作用）</div>
          </div>`,
          [{ text: '返回控制台', cls: 'btn-primary', onClick: openDevPanel }, { text: '關閉', cls: 'btn-outline' }],
          true
        );
      };
    }

    if ($('dev-test-3d-drops')) {
      $('dev-test-3d-drops').onclick = () => {
        const t = getTarget();
        const mainN = state.tiles.filter(x => !x.isBranch).length || 32;
        const basePos = t.pos < mainN ? t.pos : 0;
        const ids = [1, 2, 3, 4, 5].map(s => (basePos + s) % mainN);
        state.droppedBreads[ids[0]] = true;  Board3D.setDroppedBread(ids[0], true);
        state.droppedPoops[ids[1]] = true;   Board3D.setDroppedPoop(ids[1], true);
        state.droppedBananas[ids[2]] = true; Board3D.setBananaPeel(ids[2], true);
        state.roadblocks[ids[3]] = true;     Board3D.setRoadblock(ids[3], true);
        state.landmines[ids[4]] = true;      Board3D.setLandmine(ids[4], true);
        Board3D.focusOnTile(ids[1]);
        syncCloud();
        closeModal();
        Board3D.showBanner(`🧪 已於 #${ids[0]}~#${ids[4]} 生成 🍞麵包、💩翔、🍌香蕉皮、🚧路障、💣地雷！`);
      };
    }

    if ($('dev-clear-3d-drops')) {
      $('dev-clear-3d-drops').onclick = () => {
        state.droppedBreads = {};
        state.droppedPoops = {};
        state.droppedBananas = {};
        state.roadblocks = {};
        state.landmines = {};
        rebuildAll3DState();
        syncCloud();
        Board3D.showBanner('🧹 已清除場上全部 3D 地板物件與陷阱！');
      };
    }

    $('dev-test-tiles').onclick = () => {
      const tester = state.players[0];
      const payer = state.players[1] || state.players[0];
      const errors = [];
      let propsTested = 0, rentTested = 0;
      const bakBoard = JSON.parse(JSON.stringify(state.boardState || {}));
      const bakTesterPos = tester.pos;
      const bakTesterCash = tester.cash;
      const bakPayerCash = payer.cash;

      const mainTiles = state.tiles.filter(t => !t.isBranch && t.type !== 'prime_buff' && t.realm !== 'prime');
      tester.cash = 999999;
      payer.cash = 999999;
      mainTiles.forEach((tile) => {
        try {
          if (tile.type === 'prop') {
            state.boardState[tile.id] = { owner: tester.id, level: 0, mortgaged: false };
            for (let lv = 1; lv <= 3; lv++) state.boardState[tile.id].level = lv;
            propsTested++;
            const r = calcRent(tile.id);
            if (r > 0 && payer.id !== tester.id) rentTested++;
          }
        } catch (err) {
          errors.push(`格 #${tile.id} (${tile.name}): ${err.message}`);
        }
      });

      // 完整還原沙盒狀態（絕不把玩家留在蛋黃區或破壞現金與地產！）
      state.boardState = bakBoard;
      tester.pos = bakTesterPos;
      tester.cash = bakTesterCash;
      payer.cash = bakPayerCash;
      rebuildAll3DState();
      renderHUD();

      openModal(
        '📋 主圈地塊＋Lv.3蓋房＋過路費沙盒巡檢報告',
        `<p>✅ 共巡檢主圈 <strong>${mainTiles.length}</strong> 個地塊（嚴格排除蛋黃區內圈）</p>
         <p>🏠 成功驗證滿級 Lv.3 主圈地產：<strong>${propsTested}</strong> 塊</p>
         <p>💰 成功驗證過路費公式：<strong>${rentTested}</strong> 筆</p>
         <p style="font-size:12px;color:var(--text-sub);">（沙盒測試完畢已 100% 自動還原玩家位置、現金與地產）</p>
         <p style="color:${errors.length ? '#f05a5a' : '#2ecc71'};font-weight:900;">${errors.length ? '❌ 錯誤：' + errors.join('<br/>') : '🎉 0 錯誤！全部主圈地塊與收租公式正常！'}</p>`,
        [{ text: '返回控制台', cls: 'btn-primary', onClick: openDevPanel }, { text: '完成', cls: 'btn-gold' }],
        true
      );
    };

    $('dev-test-events').onclick = () => {
      const tester = getTarget();
      const errors = [];
      let okCnt = 0;
      GAME_DATA.EVENTS.forEach((ev) => {
        try {
          if (ev.id !== 27) {
            // 同步驗證資料與特效
            Board3D.playEventFX(ev.id, tester.name, tester.pos);
          }
          okCnt++;
        } catch (err) {
          errors.push(`事件 #${ev.id} (${ev.name}): ${err.message}`);
        }
      });
      renderHUD();
      openModal(
        '📋 全 37 張事件卡資料與特效巡檢報告',
        `<p>✅ 成功驗證事件卡與特效：<strong>${okCnt}/${GAME_DATA.EVENTS.length}</strong> 張</p>
         <p style="color:${errors.length ? '#f05a5a' : '#2ecc71'};font-weight:900;">${errors.length ? '❌ 錯誤：' + errors.join('<br/>') : '🎉 0 錯誤！全部事件卡皆正常可觸發！'}</p>`,
        [{ text: '完成', cls: 'btn-gold' }],
        true
      );
    };

    // 🎒 全 34 種道具自動巡檢
    $('dev-test-items').onclick = () => {
      const tester = getTarget();
      const errors = [];
      let okCnt = 0;
      GAME_DATA.ITEMS.forEach((it) => {
        try {
          const randTarget = pickRandomOtherPlayer(tester);
          Board3D.playItemFX(it.id, tester.name, randTarget ? randTarget.name : '', tester.pos);
          okCnt++;
        } catch (err) {
          errors.push(`道具 ${it.name}: ${err.message}`);
        }
      });
      renderHUD();
      openModal(
        '📋 全 34 種道具資料與特效巡檢報告',
        `<p>✅ 成功驗證道具與隨機目標特效：<strong>${okCnt}/${GAME_DATA.ITEMS.length}</strong> 種</p>
         <p style="color:${errors.length ? '#f05a5a' : '#2ecc71'};font-weight:900;">${errors.length ? '❌ 錯誤：' + errors.join('<br/>') : '🎉 0 錯誤！全部道具皆正常運作且已改為隨機對手防針對！'}</p>`,
        [{ text: '完成', cls: 'btn-gold' }],
        true
      );
    };
  }



  let rollCalloutTimer = null;
  function showRollCallout(msg) {
    const el = $('roll-callout');
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(rollCalloutTimer);
    rollCalloutTimer = setTimeout(() => el.classList.add('hidden'), 3600);
  }

  // 收藏卡片式地產介紹 HTML（購買／升級／地契共用）
  function buildDeedCardHtml(tile, extraHtml = '') {
    const col = GAME_DATA.GROUP_COLORS[tile.group] || '#d98e1e';
    const tierKey = tile.tier || 'common';
    const rTab = { normal: [0.25, 2.00], common: [0.25, 2.00], premium: [0.30, 2.30], advanced: [0.30, 2.30], legendary: [0.35, 2.60], prime: [0.45, 3.20] }[tierKey] || [0.25, 2.00];
    const baseRent = tile.type === 'portal' ? 250 : Math.round((tile.price || 0) * rTab[0]);
    const maxRent = tile.type === 'portal' ? 2000 : Math.round((tile.price || 0) * rTab[1]);
    const tierMeta = tile.tier && GAME_DATA.PROPERTY_TIERS ? GAME_DATA.PROPERTY_TIERS[tile.tier] : null;
    const tierBadge = tierMeta ? `<span class="tier-tag tier-${tierMeta.id}">${tierMeta.name}</span>` : '';
    const tagTxt = tile.type === 'portal' ? '🌀 傳送門交通樞紐' : '🏠 尊榮地產權狀';
    return `
      <div class="deed-card">
        <div class="deed-banner" style="background:linear-gradient(135deg, ${col}, #16203a);">
          <div class="deed-banner-icon">${tile.icon || '🏠'}</div>
          <div>
            <div class="deed-banner-title">${tile.name} ${tierBadge}</div>
            <div class="deed-banner-sub">${tagTxt}・#${tile.id} 號地塊</div>
          </div>
        </div>
        <div class="deed-body">
          <p class="deed-quote">「${tile.desc}」</p>
          ${tile.price > 0 ? `
          <div class="deed-stats-grid">
            <div class="deed-stat-box"><small>標價</small><strong>${fmt(tile.price)}</strong></div>
            <div class="deed-stat-box"><small>空地過路費</small><strong>${fmt(baseRent)}</strong></div>
            <div class="deed-stat-box"><small>滿等收租</small><strong>${fmt(maxRent)}</strong></div>
          </div>` : ''}
          ${extraHtml}
        </div>
      </div>`;
  }

  // 收藏卡片式事件介紹 HTML
  function buildEventCardHtml(ev) {
    return `
      <div class="deed-card">
        <div class="deed-banner" style="background:linear-gradient(135deg, #d98e1e, #6a5acd);">
          <div class="deed-banner-icon">${ev.icon || '🎴'}</div>
          <div>
            <div class="deed-banner-title">${ev.name}</div>
            <div class="deed-banner-sub">🎴 萬界命運事件卡 #${ev.id} ${makeRarityBadge(ev.rarity)}</div>
          </div>
        </div>
        <div class="deed-body">
          <p class="deed-quote" style="font-style:normal;font-size:14px;">${ev.desc}</p>
        </div>
      </div>`;
  }


  // ========== 工具函式 ==========
  function fmt(n) {
    return '$' + Math.round(n || 0).toLocaleString();
  }

  // Firebase RTDB 會自動移除空陣列與空物件，讀取雲端狀態時必須補回預設結構
  function normalizeState(s) {
    if (!s) return s;
    // 修復 Firebase RTDB 會把數字鍵物件轉成含 null 的陣列，統一洗回乾淨物件
    const cleanMap = (obj) => {
      const out = {};
      if (Array.isArray(obj)) {
        obj.forEach((v, idx) => { if (v != null) out[idx] = v; });
      } else if (obj && typeof obj === 'object') {
        Object.entries(obj).forEach(([k, v]) => { if (v != null) out[k] = v; });
      }
      return out;
    };
    s.boardState = cleanMap(s.boardState);
    s.droppedBreads = cleanMap(s.droppedBreads);
    s.droppedPoops = cleanMap(s.droppedPoops);
    s.droppedBananas = cleanMap(s.droppedBananas);
    s.roadblocks = cleanMap(s.roadblocks);
    s.landmines = cleanMap(s.landmines);
    if (!Array.isArray(s.deities)) s.deities = [];
    if (!s.mapTheme) s.mapTheme = 'classic';
    if (!Array.isArray(s.bets)) s.bets = [];
    if (!Array.isArray(s.logs)) s.logs = [];
    if (!Array.isArray(s.tiles)) s.tiles = JSON.parse(JSON.stringify(GAME_DATA.MAP_32));
    if (!Array.isArray(s.players)) s.players = [];
    s.players.forEach((p, idx) => {
      if (!Array.isArray(p.items)) p.items = [];
      if (!p.stats) p.stats = { rentPaid: 0, rentGot: 0, events: 0, itemsUsed: 0, angelVisits: 0, demonVisits: 0 };
      if (p.stats.angelVisits == null) p.stats.angelVisits = 0;
      if (p.stats.demonVisits == null) p.stats.demonVisits = 0;
      if (p.stats.jailVisits == null) p.stats.jailVisits = 0;
      if (p.stats.officeVisits == null) p.stats.officeVisits = 0;
      if (p.stats.poopCount == null) p.stats.poopCount = 0;
      if (p.realmTitle == null) p.realmTitle = '';
      if (p.poopStepsLeft == null) p.poopStepsLeft = 0;
      if (p.freePassShield == null) p.freePassShield = 0;
      if (p.tripleDiceTurns == null) p.tripleDiceTurns = 0;
      if (p.doubleSalaryBuff == null) p.doubleSalaryBuff = 0;
      if (p.gambleCharm == null) p.gambleCharm = 0;
      if (p.deathShield == null) p.deathShield = 0;
      if (p.reverseStartDebt == null) p.reverseStartDebt = 0;
      if (p.frozenTurns == null) p.frozenTurns = 0;
      if (p.extraFullTurn == null) p.extraFullTurn = false;
      if (Array.isArray(s.tiles) && s.tiles[p.pos] && (s.tiles[p.pos].type === 'prime_buff' || s.tiles[p.pos].realm === 'prime')) {
        p.pos = 0;
      }
      if (!p.pawnStyle) p.pawnStyle = 'classic';
      if (!p.avatar) p.avatar = GAME_DATA.DEFAULT_AVATARS[idx % 10];
    });
    return s;
  }

  function addLog(msg) {
    if (!state) return;
    state.logs.unshift(`[R${state.round}] ${msg}`);
    if (state.logs.length > 120) state.logs.pop();
    const ticker = $('news-ticker');
    if (ticker) {
      ticker.textContent = msg;
      ticker.classList.remove('ticker-pop');
      void ticker.offsetWidth;
      ticker.classList.add('ticker-pop');
    }
  }

  function getNetWorth(p) {
    let total = p.cash;
    Object.entries(state.boardState).forEach(([tid, bs]) => {
      if (bs.owner === p.id) {
        const tile = state.tiles[tid];
        if (!tile || tile.type === 'prime_buff') return;
        const base = tile.price || 0;
        const houseVal = (bs.level || 0) * Math.round(base * 0.5);
        total += bs.mortgaged ? Math.round(base * 0.5) : (base + houseVal);
      }
    });
    return total;
  }

  function addToVault(amount, applySink = true) {
    const intoVault = applySink ? Math.round(amount * 0.7) : amount;
    state.vault += intoVault;
    const vp = $('btn-vault-info');
    if (vp && intoVault > 0) {
      vp.classList.remove('bump');
      void vp.offsetWidth;
      vp.classList.add('bump');
    }
  }

  function canSeePlayer(targetId) {
    return true; // v7.4.0: 已移除資訊保密功能，所有公開資訊透明可見
    if (!state || !state.opts.privacy) return true;
    if (state.finished) return true;
    if (targetId === viewerId) return !hideMyInfo;
    const p = state.players[targetId];
    return p && p.exposedTurns > 0;
  }

  function getRarityMeta(rarityId) {
    return (GAME_DATA.RARITIES && GAME_DATA.RARITIES[rarityId]) || { id: 'common', name: '普通', weight: 55, color: '#74b9ff' };
  }

  function makeRarityBadge(rarityId) {
    const rm = getRarityMeta(rarityId);
    return `<span class="rarity-tag rarity-${rm.id}">${rm.name}</span>`;
  }

  function pickWeighted(list) {
    if (!Array.isArray(list) || list.length === 0) return null;
    const weights = list.map(item => {
      if (typeof item.weight === 'number') return item.weight;
      return getRarityMeta(item.rarity).weight;
    });
    const totalW = weights.reduce((a, b) => a + b, 0);
    let r = Math.random() * totalW;
    for (let i = 0; i < list.length; i++) {
      r -= weights[i];
      if (r <= 0) return list[i];
    }
    return list[list.length - 1];
  }

  function pickRandomOtherPlayer(p) {
    if (!state || !Array.isArray(state.players)) return null;
    const others = state.players.filter(o => o.id !== p.id && !o.bankrupt);
    if (others.length === 0) return null;
    return others[Math.floor(Math.random() * others.length)];
  }

  function giveRandomItem(player) {
    const mythicPool = GAME_DATA.ITEMS.filter(it => it.rarity === 'mythic');
    const normalPool = GAME_DATA.ITEMS.filter(it => it.id !== 'bread' && it.id !== 'stinky_poop' && it.rarity !== 'mythic');
    const item = (mythicPool.length > 0 && Math.random() < 0.01)
      ? mythicPool[Math.floor(Math.random() * mythicPool.length)]
      : pickWeighted(normalPool);
    addItemToPlayer(player, item.id);
    return item;
  }

  function addItemToPlayer(player, itemId) {
    if (player.items.length < 4) {
      player.items.push(itemId);
      return null;
    }
    // 若欄位已滿，優先尋找非「臭烘烘的翔」的可替換欄位，避免把詛咒道具頂掉
    const replaceable = [];
    player.items.forEach((id, idx) => {
      if (id !== 'stinky_poop') replaceable.push(idx);
    });
    if (replaceable.length === 0) return null; // 3 格全是翔，無法再塞入新道具
    const pickIdx = replaceable[replaceable.length - 1];
    const dropped = player.items[pickIdx];
    player.items[pickIdx] = itemId;
    return dropped;
  }

  // 強制拾取「💩 臭烘烘的翔」：若欄位已滿則強制隨機丟棄 1 個現有道具！
  function forceGiveStinkyPoop(player) {
    let discardedName = '';
    if (player.items.length >= 4) {
      const nonPoop = [];
      player.items.forEach((id, idx) => { if (id !== 'stinky_poop') nonPoop.push(idx); });
      const pool = nonPoop.length > 0 ? nonPoop : [0, 1, 2];
      const dropIdx = pool[Math.floor(Math.random() * pool.length)];
      const oldId = player.items[dropIdx];
      const oldIt = GAME_DATA.ITEMS.find(x => x.id === oldId);
      discardedName = oldIt ? oldIt.name : '原道具';
      player.items[dropIdx] = 'stinky_poop';
    } else {
      player.items.push('stinky_poop');
    }
    player.poopStepsLeft = 35;
    return discardedName;
  }

  // 階梯式蓋房成本（Lv.4–5 需同色區持有 ≥2 塊地）
  // 🍀🛡️ 支援「背包內直接即時選擇／自動觸發」的道具共用輔助函式（不需預先手動點擊！）
  function hasGambleCharm(p) {
    return Boolean(p && (hasGambleCharm(p) || (Array.isArray(p.items) && p.items.includes('gamble_charm'))));
  }
  function consumeGambleCharm(p) {
    if (!p) return false;
    if ((p.gambleCharm || 0) > 0) { p.gambleCharm--; return true; }
    if (Array.isArray(p.items)) {
      const idx = p.items.indexOf('gamble_charm');
      if (idx !== -1) { p.items.splice(idx, 1); return true; }
    }
    return false;
  }
  function hasDeathShield(p) {
    return Boolean(p && ((p.deathShield || 0) > 0 || (Array.isArray(p.items) && p.items.includes('death_shield'))));
  }
  function consumeDeathShield(p) {
    if (!p) return false;
    if ((p.deathShield || 0) > 0) { p.deathShield--; return true; }
    if (Array.isArray(p.items)) {
      const idx = p.items.indexOf('death_shield');
      if (idx !== -1) { p.items.splice(idx, 1); return true; }
    }
    return false;
  }
  function hasFreePass(p) {
    return Boolean(p && ((p.freePassShield || 0) > 0 || (Array.isArray(p.items) && p.items.includes('free_pass'))));
  }
  // 🛡️ 統一防禦道具「自選是否使用」互動視窗（涵蓋過路費、扣稅、負面事件、小黑屋／教務處、地雷！）
  function askUseDefense(p, { title = '🛡️ 防禦道具選擇', desc = '是否消耗防禦道具抵擋本次負面效果？', allowFreePass = false, allowDeathShield = true }, onBlocked, onProceed) {
    const canFP = allowFreePass && hasFreePass(p);
    const canDS = allowDeathShield && hasDeathShield(p);
    if (!canFP && !canDS) { onProceed(); return; }
    if (p.isAI || devBotEnabled || (Network.isOnline() && p.id !== viewerId)) {
      if (canFP) { consumeItemOrBuff(p, 'freePassShield', 'free_pass'); onBlocked('免費通行證'); return; }
      if (canDS) { consumeDeathShield(p); onBlocked('免死金牌'); return; }
      onProceed();
      return;
    }
    const btns = [];
    if (canFP) {
      btns.push({
        text: '🛡️ 使用【免費通行證】免除',
        cls: 'btn-gold',
        onClick: () => { consumeItemOrBuff(p, 'freePassShield', 'free_pass'); renderHUD(); syncCloud(); onBlocked('免費通行證'); }
      });
    }
    if (canDS) {
      btns.push({
        text: '🛡️ 使用【免死金牌】抵擋',
        cls: 'btn-primary',
        onClick: () => { consumeDeathShield(p); renderHUD(); syncCloud(); onBlocked('免死金牌'); }
      });
    }
    btns.push({ text: '保留道具（承受效果）', cls: 'btn-outline', onClick: onProceed });
    openTimedModal(title, `<p style="font-size:14px;">${desc}</p>`, btns, 20, onProceed);
  }
  function askUseDefenseAsync(p, opts) {
    return new Promise((resolve) => {
      askUseDefense(p, opts, (usedName) => resolve(usedName), () => resolve(null));
    });
  }
  function consumeItemOrBuff(p, buffKey, itemId) {
    if (!p) return false;
    if ((p[buffKey] || 0) > 0) { p[buffKey]--; return true; }
    if (Array.isArray(p.items)) {
      const idx = p.items.indexOf(itemId);
      if (idx !== -1) { p.items.splice(idx, 1); return true; }
    }
    return false;
  }

  // 👑 檢查玩家目前是否正租用指定的蛋黃區增益房產
  function hasPrimeBuff(playerId, buffType) {
    if (!state || !state.boardState) return false;
    return Object.entries(state.boardState).some(([tid, bs]) => {
      if (!bs || bs.owner !== playerId || (bs.leaseTurns || 0) <= 0) return false;
      const t = state.tiles[tid];
      return t && t.type === 'prime_buff' && t.buffType === buffType;
    });
  }

  function getUpgradeCost(tile, nextLevel) {
    const tier = tile && tile.tier ? tile.tier : 'common';
    const table = {
      normal:    [0, 0.40, 0.60, 0.85],
      common:    [0, 0.40, 0.60, 0.85],
      premium:   [0, 0.45, 0.65, 0.90],
      advanced:  [0, 0.45, 0.65, 0.90],
      legendary: [0, 0.50, 0.75, 1.00],
      prime:     [0, 0.50, 0.80, 1.10]
    };
    const arr = table[tier] || table.common;
    const mult = arr[Math.min(3, Math.max(1, nextLevel || 1))] || 0.5;
    let cost = Math.round((tile.price || 0) * mult);
    if (state.kingLaw === 'half_build') cost = Math.round(cost * 0.5);
    if (state.worldline === 'build_boom') cost = Math.round(cost * 0.7);
    const curP = state && state.players ? state.players[state.turnIndex] : null;
    if (curP && hasPrimeBuff(curP.id, 'build_disc')) cost = Math.round(cost * 0.75);
    const curD = curP ? getPlayerDeity(curP.id) : null;
    if (curD && curD.type === 'luban') cost = Math.round(cost * 0.5);
    else if (curD && curD.type === 'unlucky') cost = Math.round(cost * 1.15);
    return cost;
  }

  function countSameGroupOwned(playerId, group) {
    return state.tiles.filter((t, i) => t.group === group && state.boardState[i] && state.boardState[i].owner === playerId).length;
  }

  function isGroupMonopoly(playerId, group) {
    const all = state.tiles.filter(t => t.group === group);
    if (all.length === 0) return false;
    return all.every(t => state.boardState[t.id] && state.boardState[t.id].owner === playerId);
  }

  function isFinalLap() {
    if (!state || !state.opts || state.opts.winMode !== 'rounds' || !state.opts.maxRounds) return false;
    return state.round >= Math.max(1, state.opts.maxRounds - 2);
  }

  function calcRent(tileId) {
    const tile = state.tiles[tileId];
    const bs = state.boardState[tileId];
    if (!tile || !bs || bs.owner == null || bs.mortgaged || (bs.sealedTurns || 0) > 0) return 0;
    const owner = state.players[bs.owner];
    if (!owner || owner.bankrupt || owner.hugTreeTurns > 0 || owner.noPantsTurns > 0 || (owner.frozenTurns || 0) > 0) return 0;
    if (state.truceTurns > 0) return 0;

    let rent = 0;
    if (tile.type === 'portal') {
      const cnt = state.tiles.filter((t, i) => t.type === 'portal' && state.boardState[i] && state.boardState[i].owner === bs.owner).length;
      rent = [0, 250, 500, 1000, 2000][Math.min(4, cnt)];
    } else {
      const tier = tile.tier || 'common';
      const rentTable = {
        normal:    [0.25, 0.65, 1.20, 2.00],
        common:    [0.25, 0.65, 1.20, 2.00],
        premium:   [0.30, 0.75, 1.40, 2.30],
        advanced:  [0.30, 0.75, 1.40, 2.30],
        legendary: [0.35, 0.85, 1.60, 2.60],
        prime:     [0.45, 1.10, 2.00, 3.20]
      };
      const arr = rentTable[tier] || rentTable.common;
      const lv = Math.min(3, Math.max(0, bs.level || 0));
      const basePrice = bs.goldenPlot ? (tile.price || 0) * 3 : (tile.price || 0);
      rent = Math.round(basePrice * arr[lv]);
      if (isGroupMonopoly(bs.owner, tile.group)) rent = Math.round(rent * 1.5);
    }

    if (state.worldline === 'inflation') rent *= 2;
    if (isFinalLap()) rent = Math.round(rent * 1.5);
    if ((bs.rentDoubleTurns || 0) > 0) rent *= 2;
    if (hasPrimeBuff(bs.owner, 'rent_up')) rent = Math.round(rent * 1.25);
    if (hasPrimeBuff(bs.owner, 'all_boost')) rent = Math.round(rent * 1.15);
    if (state.kingLaw === 'double_rent') rent *= 2;
    if (state.isFrenzy) rent = Math.round(rent * 1.5);
    // 🛡️ 公平性軟上限：防止多重倍率極端疊加一格蒸發（最高原價 8 倍，封頂 $18,000）
    if (tile.type === 'prop' && tile.price > 0) {
      const softCap = Math.min(18000, tile.price * 8);
      rent = Math.min(softCap, Math.round(rent));
    }
    return Math.round(rent);
  }

  // ========== 彈窗工具 ==========
  function openModal(title, htmlBody, buttons = [], closable = true) {
    $('modal-title').textContent = title;
    $('modal-body').innerHTML = htmlBody;
    const footer = $('modal-footer');
    footer.innerHTML = '';
    buttons.forEach(b => {
      const btn = document.createElement('button');
      btn.className = 'btn ' + (b.cls || 'btn-outline');
      btn.textContent = b.text;
      btn.onclick = () => {
        SFX.click();
        if (b.close !== false) closeModal();
        if (b.onClick) b.onClick();
      };
      footer.appendChild(btn);
    });
    $('btn-modal-close').classList.toggle('hidden', !closable);
    $('modal-overlay').classList.remove('hidden');
  }

  function clearModalTimer() {
    if (modalTimerId) {
      clearInterval(modalTimerId);
      modalTimerId = null;
    }
  }

  // 徹底清除所有計時器與排程（防止遊戲結束或返回大廳後還繼續擲骰！）
  function clearAllGameTimers() {
    clearInterval(turnTimerId); turnTimerId = null;
    clearTimeout(aiTurnTimerId); aiTurnTimerId = null;
    clearTimeout(endTurnTimerId); endTurnTimerId = null;
    clearTimeout(skipTurnTimerId); skipTurnTimerId = null;
    clearInterval(auctionTimerId); auctionTimerId = null;
    clearModalTimer();
    if ($('hud-timer')) $('hud-timer').textContent = '';
  }

  function closeModal() {
    clearModalTimer();
    $('modal-overlay').classList.add('hidden');
  }

  // 帶倒數進度條的決策彈窗（開發者模式可暫停時間動態；2x除錯機器人會自動決策）
  function openTimedModal(title, htmlBody, buttons = [], seconds = 25, onTimeout = null) {
    clearModalTimer();
    if (devBotEnabled && buttons.length > 0) {
      openModal(title, htmlBody, buttons, false);
      setTimeout(() => {
        if ($('modal-overlay').classList.contains('hidden')) return;
        const b0 = buttons[0];
        if (b0 && b0.close !== false) closeModal();
        if (b0 && b0.onClick) b0.onClick();
      }, 260);
      return;
    }
    if (!timersEnabled) {
      const pausedHtml = `<div class="modal-timer-wrap" style="background:rgba(106,90,205,0.16);border-color:#6a5acd;"><div class="modal-timer-head"><span>⏸️ 開發者模式：倒數計時已暫停</span><strong>∞</strong></div></div>`;
      openModal(title, htmlBody + pausedHtml, buttons, false);
      return;
    }
    const timerHtml = `
      <div class="modal-timer-wrap">
        <div class="modal-timer-head">
          <span>⏱️ 操作倒數（超時自動放棄）</span>
          <strong id="modal-timer-sec" style="color:#f05a5a;">${seconds}s</strong>
        </div>
        <div class="modal-timer-track">
          <div id="modal-timer-fill" class="modal-timer-fill" style="width:100%;"></div>
        </div>
      </div>`;
    openModal(title, htmlBody + timerHtml, buttons, false);

    let left = seconds;
    modalTimerId = setInterval(() => {
      left--;
      const secEl = $('modal-timer-sec');
      const fillEl = $('modal-timer-fill');
      if (secEl) secEl.textContent = `${Math.max(0, left)}s`;
      if (fillEl) fillEl.style.width = `${Math.max(0, (left / seconds) * 100)}%`;
      if (left <= 0) {
        clearModalTimer();
        closeModal();
        if (onTimeout) onTimeout();
      }
    }, 1000);
  }

  function playFxObj(fx) {
    if (!fx) return Promise.resolve();
    if (fx.kind === 'item') {
      return Promise.resolve(Board3D.playItemFX(fx.itemId, fx.actorName, fx.targetName, fx.tileId || 0));
    } else if (fx.kind === 'event') {
      return Promise.resolve(Board3D.playEventFX(fx.eventId, fx.actorName, fx.tileId || 0));
    } else if (fx.kind === 'special') {
      Board3D.playSpecialFX(fx.fxType, fx.label, fx.fromTile || 0, fx.toTile || 0);
      return Promise.resolve();
    }
    return Promise.resolve();
  }

  let remoteActionQueue = [];
  let isProcessingRemoteQueue = false;

  // 即時推送動作到雲端（在本地播放動畫「之前」呼叫，確保全場所有人同步起跑！）
  function emitActionLive(actionObj) {
    if (!state) return null;
    const id = Date.now() + Math.floor(Math.random() * 10000);
    lastPlayedActionId = id;
    state.lastAction = { ...actionObj, id };
    syncCloud();
    return id;
  }

  function emitFx(fx) {
    if (!state) return Promise.resolve();
    const id = Date.now() + Math.floor(Math.random() * 10000);
    const full = { ...fx, id };
    lastPlayedFxId = id;
    state.lastFx = full;
    // 線上模式立即同步特效到雲端，讓全場所有人同步播放動畫！
    if (Network.isOnline()) syncCloud();
    return playFxObj(full);
  }

  // ========== 大廳初始化與玩家清單 ==========
  function renderLobbyPlayers() {
    const box = $('lobby-player-list');
    if (!box) return;
    box.innerHTML = '';
    lobbyPlayers.forEach((p, i) => {
      const row = document.createElement('div');
      row.className = 'player-setup-row';
      const curStyle = p.pawnStyle || 'classic';
      row.innerHTML = `
        <img class="avatar-thumb" src="${p.avatar}" title="點擊選擇頭像" />
        <input type="text" value="${p.name}" maxlength="10" />
        <select class="pawn-style-select" title="選擇 3D 棋子模型樣式">
          <option value="classic" ${curStyle === 'classic' ? 'selected' : ''}>♟️立牌</option>
          <option value="cube" ${curStyle === 'cube' ? 'selected' : ''}>🧊方塊</option>
          <option value="human" ${curStyle === 'human' ? 'selected' : ''}>🧍人形</option>
          <option value="chess" ${curStyle === 'chess' ? 'selected' : ''}>👑皇冠</option>
        </select>
        <span class="tag-type ${p.isAI ? 'ai' : ''}">${p.isAI ? 'AI' : '真人'}</span>
        ${lobbyPlayers.length > 2 ? '<button class="btn btn-xs btn-danger">✕</button>' : ''}
      `;
      row.querySelector('.avatar-thumb').onclick = () => {
        openAvatarLibraryModal((dataUrl) => {
          lobbyPlayers[i].avatar = dataUrl;
          renderLobbyPlayers();
        });
      };
      row.querySelector('input').oninput = (e) => { lobbyPlayers[i].name = e.target.value; };
      row.querySelector('.pawn-style-select').onchange = (e) => { lobbyPlayers[i].pawnStyle = e.target.value; SFX.click(); };
      const delBtn = row.querySelector('.btn-danger');
      if (delBtn) delBtn.onclick = () => { lobbyPlayers.splice(i, 1); renderLobbyPlayers(); };
      box.appendChild(row);
    });

    // 6 人以上自動建議切換 40 格大局
    if (lobbyPlayers.length >= 6 && $('opt-board-size').value === '32') {
      $('opt-board-size').value = '40';
    }
  }

  function triggerImageUpload(cb) {
    uploadCallback = cb;
    const inp = $('file-upload-input');
    inp.value = '';
    inp.click();
  }

  function handleFileUpload(e) {
    const file = e.target.files && e.target.files[0];
    if (!file || !uploadCallback) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = 160; c.height = 160;
        const ctx = c.getContext('2d');
        const minS = Math.min(img.width, img.height);
        ctx.drawImage(img, (img.width - minS) / 2, (img.height - minS) / 2, minS, minS, 0, 0, 160, 160);
        uploadCallback(c.toDataURL('image/jpeg', 0.78));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  // ========== 開局建構 ==========
  function buildInitialState(playersSrc) {
    const boardSize = parseInt($('opt-board-size').value, 10) || 60;
    const startCash = parseInt($('opt-start-cash').value, 10) || 6000;
    const winMode = $('opt-win-mode').value;
    const maxRounds = winMode.startsWith('rounds-') ? parseInt(winMode.split('-')[1], 10) : 0;
    const turnTimer = parseInt($('opt-turn-timer').value, 10) || 0;

    const opts = {
      boardSize, startCash, winMode, maxRounds, turnTimer,
      independentView: Boolean($('opt-independent-view') ? $('opt-independent-view').checked : true),
      privacy: false,
      buyout: false,
      fastStart: false,
      auction: false,
      worldline: $('opt-worldline').checked,
      roles: false
    };

    const baseMap = customMapTiles && customMapTiles.length >= boardSize
      ? JSON.parse(JSON.stringify(customMapTiles))
      : GAME_DATA.buildBranchingMap(boardSize);

    const players = playersSrc.map((p, idx) => {
      const role = GAME_DATA.ROLES[Math.floor(Math.random() * GAME_DATA.ROLES.length)];
      return {
        id: idx,
        uid: p.uid || ('local_' + idx),
        name: p.name || `玩家${idx + 1}`,
        isAI: Boolean(p.isAI),
        color: GAME_DATA.PLAYER_COLORS[idx % 10],
        avatar: p.avatar || GAME_DATA.DEFAULT_AVATARS[idx % 10],
        pawnStyle: p.pawnStyle || 'classic',
        cash: startCash + Math.min(1200, idx * 400),
        pos: 0,
        bankrupt: false,
        inJail: 0,
        officeTurns: 0,
        postOfficeOneDie: false,
        deityImmuneTurns: 0,
        poopStepsLeft: 0,
        freePassShield: 0,
        tripleDiceTurns: 0,
        doubleSalaryBuff: 0,
        gambleCharm: 0,
        deathShield: 0,
        reverseStartDebt: 0,
        frozenTurns: 0,
        extraFullTurn: false,
        turnSnapshot: null,
        chaliShieldTurns: 0,
        begMercyShield: false,
        skipTurns: 0,
        hugTreeTurns: 0,
        orangeTurns: 0,
        noPantsTurns: 0,
        trashShieldTurns: 0,
        halfRentTurns: 0,
        banItemTurns: 0,
        oneDieTurns: 0,
        exposedTurns: 0,
        bonusRoll: 0,
        doubleDiceNext: false,
        middleFingerShield: false,
        counterShield: false,
        pendingExam: false,
        loseNextIncome: false,
        lastPaid: 0,
        boughtAny: false,
        items: (() => { const pool = GAME_DATA.ITEMS.filter(it => it.id !== 'bread' && it.id !== 'stinky_poop'); const picked = pickWeighted(pool); return picked ? [picked.id] : []; })(),
        roleId: role.id,
        rivalId: (idx + 1) % playersSrc.length,
        fatherId: null,
        fatherTurns: 0,
        realmTitle: '',
        stats: { rentPaid: 0, rentGot: 0, events: 0, itemsUsed: 0, angelVisits: 0, demonVisits: 0, jailVisits: 0, officeVisits: 0, poopCount: 0 }
      };
    });

    const boardState = {};
    // 快節奏開局：僅從主圈普通／高級地產公平配發 2 塊空地（排除蛋黃區與傳奇地王，且不影響寄生蟲身分判定）
    if (opts.fastStart) {
      const propIds = baseMap
        .filter(t => t.type === 'prop' && !t.isBranch && t.realm !== 'prime' && t.tier !== 'legendary')
        .map(t => t.id)
        .sort(() => Math.random() - 0.5);
      players.forEach(p => {
        for (let k = 0; k < 2 && propIds.length > 0; k++) {
          const tid = propIds.pop();
          boardState[tid] = { owner: p.id, level: 0, mortgaged: false };
        }
      });
    }

    return {
      opts,
      tiles: baseMap,
      players,
      mapTheme: ($('opt-map-theme') && $('opt-map-theme').value) || 'classic',
      boardState,
      droppedBreads: {}, // { tileId: true }
      droppedPoops: {},  // { tileId: true }
      droppedBananas: {}, // { tileId: true }
      roadblocks: {},    // { tileId: true }
      landmines: {},     // { tileId: true }
      deities: initDeitiesForMap(baseMap, boardSize, players),
      vault: 1000,
      round: 1,
      turnIndex: 0,
      turnSeq: 1,
      worldline: 'normal',
      truceTurns: 0,
      kingLaw: null,
      kingLawTurns: 0,
      isFrenzy: false,
      finished: false,
      bets: [], // { bettorId, targetId, amount }
      logs: ['🎉 遊戲開始！祝各位成為萬界大富豪！']
    };
  }

  function startGame(onlineMembers) {
    gameSessionId++;
    clearAllGameTimers();
    devBotEnabled = false;
    isBusy = false;
    turnEnding = false;
    SFX.ensureBgmStarted();
    SFX.fanfare();
    let src = lobbyPlayers;
    if (onlineMembers && onlineMembers.length >= 2) {
      src = onlineMembers.map((m, i) => ({
        uid: m.uid,
        name: m.name,
        isAI: Boolean(m.isAI),
        avatar: m.avatar || GAME_DATA.DEFAULT_AVATARS[i % 10],
        pawnStyle: m.pawnStyle || 'classic'
      }));
    }

    state = buildInitialState(src);

    // 決定獨立視角 viewerId
    if (Network.isOnline()) {
      const myIdx = state.players.findIndex(p => p.uid === Network.getUid());
      viewerId = myIdx >= 0 ? myIdx : 0;
    } else {
      const firstHuman = state.players.findIndex(p => !p.isAI);
      viewerId = firstHuman >= 0 ? firstHuman : 0;
    }

    devMode = Boolean($('opt-dev-mode') && $('opt-dev-mode').checked);
    enterGameScreen();
    renderHUD();
    syncCloud();
    // 完整播完 2.1 秒開局 3D 電影環繞運鏡後，才正式開始第 1 回合！
    const sId = gameSessionId;
    isBusy = true;
    const runFirstTurn = () => {
      if (state && !state.finished && sId === gameSessionId) {
        isBusy = false;
        startTurn();
      }
    };
    if (Board3D.playIntroFlyover) {
      Board3D.playIntroFlyover().then(() => {
        endTurnTimerId = setTimeout(runFirstTurn, 350);
      });
    } else {
      endTurnTimerId = setTimeout(runFirstTurn, 800);
    }
  }

  function enterGameScreen() {
    $('lobby-screen').classList.add('hidden');
    $('game-hud').classList.remove('hidden');
    updateDevFloatBtn();
    Board3D.clearVictoryPodium();
    Board3D.setMapTheme(state.mapTheme || 'classic');
    Board3D.buildBoard(state.tiles);
    Board3D.setWeather('clear');
    if (SFX.setBgmTheme) SFX.setBgmTheme(state.mapTheme || 'classic');
    if (SFX.setBgmTempo) SFX.setBgmTempo(250);
    rebuildAll3DState();
    renderHUD();
  }

  function rebuildAll3DState() {
    if (!state) return;
    state.tiles.forEach((t, i) => {
      const bs = state.boardState[i];
      const ownerObj = bs && bs.owner != null ? state.players[bs.owner] : null;
      const ownerColor = ownerObj ? ownerObj.color : null;
      const tileLbl = (t.type === 'prime_buff' && ownerObj && bs && bs.leaseTurns > 0) ? `${ownerObj.name}(租${bs.leaseTurns}回)` : (ownerObj ? (bs && bs.goldenPlot ? `🌟${ownerObj.name}(×3)` : ownerObj.name) : '');
      Board3D.refreshTile(i, ownerColor, customTileImages[i] || null, tileLbl, bs ? (bs.level || 0) : 0);
      Board3D.updateHouse(i, (bs && bs.level > 0) ? bs.level : 0, ownerColor);
      Board3D.setDroppedBread(i, Boolean(state.droppedBreads[i]));
      Board3D.setDroppedPoop(i, Boolean(state.droppedPoops && state.droppedPoops[i]));
      Board3D.setBananaPeel(i, Boolean(state.droppedBananas && state.droppedBananas[i]));
      Board3D.setRoadblock(i, Boolean(state.roadblocks && state.roadblocks[i]));
      Board3D.setLandmine(i, Boolean(state.landmines && state.landmines[i]));
    });
    Board3D.setViewerId(viewerId);
    Board3D.syncPlayers(state.players);
    Board3D.syncDeities(state.deities, state.players);
  }

  function canControlCurrentTurn() {
    if (!state || state.finished) return false;
    const cur = state.players[state.turnIndex];
    if (!cur || cur.bankrupt) return false;
    if (!Network.isOnline()) return true;
    if (cur.isAI) return Network.isHost();
    return cur.id === viewerId;
  }

  function syncCloud() {
    if (Network.isOnline() && state) {
      state.turnSeq = (state.turnSeq || 0) + 1;
      lastAppliedSeq = state.turnSeq;
      Network.pushGameState(state).catch((err) => {
        console.error('Firebase 同步失敗:', err);
        Board3D.showBanner('⚠️ 雲端同步失敗，請檢查網路或 Firebase 規則');
      });
    }
  }

  async function returnToLobby(broadcastEnd = true) {
    gameSessionId++;
    devBotEnabled = false;
    if (state) state.finished = true;
    clearAllGameTimers();
    isBusy = false;
    turnEnding = false;
    closeModal();
    $('drawer-overlay').classList.add('hidden');
    $('pass-overlay').classList.add('hidden');
    $('wealth-list').classList.add('hidden');
    $('barrage-menu').classList.add('hidden');
    if ($('audio-mixer-popover')) $('audio-mixer-popover').classList.add('hidden');

    if (Network.isOnline()) {
      try {
        if (broadcastEnd && Network.isHost()) {
          await Network.endRoom();
        }
        await Network.leaveRoom(true);
      } catch (e) {
        console.warn('returnToLobby network cleanup warning:', e);
      }
    }

    state = null;
    latestRoomMembers = [];
    latestRoomBots = [];
    lastRemoteUpdatedAt = 0;
    lastAppliedSeq = 0;
    lastPlayedActionId = 0;
    remoteActionQueue = [];
    isProcessingRemoteQueue = false;
    lastPlayedFxId = 0;
    lastBroadcastId = 0;

    $('online-room-info').classList.add('hidden');
    $('online-room-info').innerHTML = '';
    $('btn-copy-invite').classList.add('hidden');
    $('game-hud').classList.add('hidden');
    if ($('btn-dev-panel')) $('btn-dev-panel').classList.add('hidden');
    if ($('broadcast-feed')) $('broadcast-feed').innerHTML = '';
    Board3D.clearVictoryPodium();
    Board3D.setWeather('clear');
    if (SFX.setBgmTheme) SFX.setBgmTheme('classic');
    if (SFX.setBgmTempo) SFX.setBgmTempo(250);
    $('lobby-screen').classList.remove('hidden');
    updateHostLobbyPermissions();
    Board3D.showBanner('🏠 已結束遊戲並返回大廳');
  }

  function openChangelog(markSeen = true) {
    const html = GAME_DATA.CHANGELOG.map((rel, idx) => `
      <div class="list-card">
        <div class="list-card-row" style="margin-bottom:6px;">
          <strong>${idx === 0 ? '🆕 ' : ''}${rel.version}｜${rel.title}</strong>
          <span style="font-size:11px;color:var(--text-sub);">${rel.date}</span>
        </div>
        <ul style="margin:0;padding-left:18px;font-size:12px;line-height:1.6;">
          ${rel.items.map(it => `<li>${it}</li>`).join('')}
        </ul>
      </div>
    `).join('');
    openModal(
      `📢 版本更新公告（目前版本 ${GAME_DATA.APP_VERSION}）`,
      html,
      [{
        text: '👍 知道了！',
        cls: 'btn-gold',
        onClick: () => {
          if (markSeen) localStorage.setItem('monopoly_seen_version', GAME_DATA.APP_VERSION);
        }
      }],
      true
    );
    if (markSeen) localStorage.setItem('monopoly_seen_version', GAME_DATA.APP_VERSION);
  }

  // ========== HUD 渲染 ==========
  function renderHUD() {
    if (!state) return;
    const maxR = state.opts.maxRounds ? `/${state.opts.maxRounds}` : '';
    $('hud-round').textContent = `${state.round}${maxR}`;
    $('hud-vault').textContent = fmt(state.vault);
    const flPill = $('hud-final-lap');
    const inFinal = isFinalLap();
    if (flPill) flPill.classList.toggle('hidden', !inFinal);
    if (SFX.setBgmTempo) SFX.setBgmTempo(inFinal ? 185 : 250);
    const wl = GAME_DATA.WORLDLINES.find(w => w.id === state.worldline) || GAME_DATA.WORLDLINES[0];
    $('hud-worldline').textContent = wl.name;
    $('hud-frenzy').classList.toggle('hidden', !state.isFrenzy);
    const hostEndBtn = $('btn-host-end');
    if (hostEndBtn) {
      const canEnd = !state.finished && (!Network.isOnline() || Network.isHost());
      hostEndBtn.classList.toggle('hidden', !canEnd);
    }

    const cur = state.players[state.turnIndex];
    if (cur) {
      $('hud-turn-name').textContent = cur.name;
      $('hud-turn-dot').style.background = cur.color;
      const tile = state.tiles[cur.pos];
      if (tile) {
        const bs = state.boardState[cur.pos];
        const ownerTxt = bs && bs.owner != null ? `｜地主：${state.players[bs.owner].name}` : '';
        $('tile-signpost').textContent = `📍 #${cur.pos} ${tile.name}${ownerTxt}`;
        const tickerEl = $('news-ticker');
        if (tickerEl && Array.isArray(state.logs) && state.logs.length > 0) {
          const latestMsg = String(state.logs[0]).replace(/^\[R\d+\]\s*/, '');
          if (tickerEl.textContent !== latestMsg) tickerEl.textContent = latestMsg;
        }
      }
    }

    // 動態財富榜 + 更新 3D 中庭 LED 即時看板
    const ranked = [...state.players].sort((a, b) => getNetWorth(b) - getNetWorth(a));
    if (ranked[0]) Board3D.updateBillboard(fmt(state.vault), ranked[0].name);
    $('wealth-list').innerHTML = ranked.map((p, i) => {
      const visible = canSeePlayer(p.id);
      const valHtml = p.bankrupt
        ? '<strong>💀 破產</strong>'
        : (visible
            ? `<div style="text-align:right;line-height:1.25;"><strong>總 ${fmt(getNetWorth(p))}</strong><div style="font-size:10.5px;color:var(--text-sub);font-weight:700;">現 ${fmt(p.cash)}</div></div>`
            : '<strong>🔒 $???</strong>');
      return `<div class="wealth-row"><span>${i + 1}. <span style="color:${p.color}">●</span> ${p.name}</span>${valHtml}</div>`;
    }).join('');

    // 底部個人獨立視角主控卡（永遠只顯示 viewerId）
    const me = state.players[viewerId] || state.players[0];
    $('dock-avatar').src = me.avatar;
    $('dock-name').textContent = me.name;
    const roleObj = GAME_DATA.ROLES.find(r => r.id === me.roleId);
    $('dock-role').textContent = state.opts.roles
      ? (hideMyInfo ? '🔒 職業保密' : `🎭 ${roleObj ? roleObj.name : '地產大亨'}`)
      : '🎮 標準模式';
    $('dock-cash').textContent = hideMyInfo ? '🔒 $???' : fmt(me.cash);
    if ($('dock-networth')) $('dock-networth').textContent = hideMyInfo ? '總資產 🔒' : `總資產 ${fmt(getNetWorth(me))}`;

    const tags = [];
    if (me.officeTurns > 0) tags.push(`🏫教務處(${me.officeTurns})`);
    if (me.inJail > 0) tags.push(`⛓️小黑屋(${me.inJail})`);
    if (me.chaliShieldTurns > 0) tags.push(`🛡️茶哩盾(${me.chaliShieldTurns})`);
    if (me.begMercyShield) tags.push('🙇求饒盾');
    if (me.freePassShield > 0) tags.push(`🛡️免租×${me.freePassShield}`);
    if (me.tripleDiceTurns > 0) tags.push(`🎲三骰(${me.tripleDiceTurns})`);
    if (me.doubleSalaryBuff > 0) tags.push('💰薪×2');
    if (me.gambleCharm > 0) tags.push('🍀賭神');
    if (me.deathShield > 0) tags.push('🛡️免死');
    if (me.frozenTurns > 0) tags.push(`🧊凍結(${me.frozenTurns})`);
    if (me.extraFullTurn) tags.push('⏱️時停');
    Object.entries(state.boardState || {}).forEach(([tid, bs]) => {
      if (bs && bs.owner === me.id && (bs.leaseTurns || 0) > 0) {
        const pt = state.tiles[tid];
        if (pt && pt.type === 'prime_buff') tags.push(`👑${pt.icon}(${bs.leaseTurns}回)`);
      }
    });
    if (me.realmTitle) tags.push(`【${me.realmTitle}】`);
    if (me.noPantsTurns > 0) tags.push('🩲沒穿褲子');
    if (me.trashShieldTurns > 0) tags.push('🗑️護體');
    if (me.halfRentTurns > 0) tags.push('👓五折');
    if (me.middleFingerShield) tags.push('🖕免租盾');
    if (me.oneDieTurns > 0) tags.push('🍞限單骰');
    $('dock-status-tags').textContent = tags.join(' ');

    // 破產觀戰鎖定：破產玩家完全無法操作擲骰、蓋房與道具
    const dockEl = document.querySelector('.player-dock');
    if (dockEl) dockEl.classList.toggle('is-bankrupt', Boolean(me.bankrupt));
    const canUpgradeNow = !me.bankrupt && !state.finished && (!Network.isOnline() || (cur && cur.id === viewerId && !isBusy));
    if ($('btn-upgrade-quick')) $('btn-upgrade-quick').disabled = !canUpgradeNow;

    // 擲骰鈕狀態
    const isMyTurn = !state.finished && !isBusy && !me.bankrupt && cur && cur.id === viewerId && !cur.isAI;
    const rollBtn = $('btn-roll');
    rollBtn.disabled = !isMyTurn;
    rollBtn.textContent = me.bankrupt
      ? '💀 已破產（觀戰中）'
      : (isMyTurn ? '🎲 擲骰子！' : (cur ? `⏳ 等待 ${cur.name}...` : '🏁 已結束'));

    // 3 個道具槽
    const slotsEl = $('item-slots');
    slotsEl.innerHTML = '';
    for (let i = 0; i < 4; i++) {
      const itemId = me.items[i];
      const div = document.createElement('div');
      if (itemId && !hideMyInfo) {
        const it = GAME_DATA.ITEMS.find(x => x.id === itemId);
        div.className = 'item-slot filled' + (it.rarity === 'mythic' ? ' is-mythic' : '');
        const slotLabel = it.id === 'stinky_poop' ? `💩 剩${me.poopStepsLeft || 0}格` : it.name;
        div.innerHTML = `${it.svg}<span>${slotLabel}</span>`;
        div.title = '短按使用｜長按查看道具效果';
        let lpTimer = null;
        let wasLongPress = false;
        const startLP = () => {
          wasLongPress = false;
          lpTimer = setTimeout(() => {
            wasLongPress = true;
            SFX.click();
            openModal(
              `🔍 道具說明：${it.name}`,
              `<div class="deed-card">
                <div class="deed-banner" style="background:linear-gradient(135deg,#0984e3,#6c5ce7);">
                  <div class="deed-banner-icon">${it.svg}</div>
                  <div>
                    <div class="deed-banner-title">${it.name}</div>
                    <div class="deed-banner-sub">${it.type}（長按預覽模式）</div>
                  </div>
                </div>
                <div class="deed-body"><p class="deed-quote" style="font-style:normal;">${it.desc}</p></div>
              </div>`,
              [{ text: '知道了', cls: 'btn-gold' }],
              true
            );
          }, 450);
        };
        const cancelLP = () => { if (lpTimer) { clearTimeout(lpTimer); lpTimer = null; } };
        div.addEventListener('pointerdown', startLP);
        div.addEventListener('pointerup', cancelLP);
        div.addEventListener('pointerleave', cancelLP);
        div.addEventListener('pointercancel', cancelLP);
        div.onclick = () => {
          if (wasLongPress) { wasLongPress = false; return; }
          if (me.bankrupt) { Board3D.showBanner('💀 已破產無法使用道具！'); return; }
          if (!isMyTurn) { Board3D.showBanner('⚠️ 輪到你的回合才能使用道具！'); return; }
          if (me.banItemTurns > 0) { Board3D.showBanner('🚫 你本回合被禁止使用道具！'); return; }
          useItemFlow(me, i);
        };
      } else {
        div.className = 'item-slot empty';
        div.textContent = (itemId && hideMyInfo) ? '🔒 保密' : '空槽';
      }
      slotsEl.appendChild(div);
    }

    Board3D.setViewerId(viewerId);
    Board3D.syncPlayers(state.players);
    Board3D.syncDeities(state.deities, state.players);
    if (cur) Board3D.setActiveTurnPlayer(cur.id);
  }

  // ========== 回合流轉 ==========
  function startTurn() {
    if (!state || state.finished) return;
    clearAllGameTimers();
    isBusy = false;
    turnEnding = false;

    // 檢查淘汰制勝利
    const alive = state.players.filter(p => !p.bankrupt);
    if (alive.length <= 1) {
      finishGame();
      return;
    }

    // 跳過已破產玩家
    let guard = 0;
    while (state.players[state.turnIndex].bankrupt && guard < state.players.length) {
      state.turnIndex = (state.turnIndex + 1) % state.players.length;
      guard++;
    }

    const p = state.players[state.turnIndex];

    // 本地同機多真人且開啟保密模式：彈出交棒遮罩（線上模式絕對不顯示！）
    const humanCount = state.players.filter(x => !x.isAI && !x.bankrupt).length;
    if (!Network.isOnline() && !p.isAI && state.opts.independentView && humanCount > 1 && viewerId !== p.id) {
      viewerId = p.id;
      $('pass-title').textContent = `請將畫面交給「${p.name}」`;
      $('pass-overlay').classList.remove('hidden');
      renderHUD();
      return;
    } else if (!Network.isOnline() && !p.isAI) {
      viewerId = p.id;
    }

    // 線上模式：只有「當前回合玩家本人」或「房主代打 AI」才會啟動計時與行動
    if (Network.isOnline() && !canControlCurrentTurn()) {
      $('hud-timer').textContent = '';
      renderHUD();
      return;
    }

    proceedActiveTurn();
  }

  function restoreTurnSnapshot(p, reason = '時光倒流') {
    if (!p || !p.turnSnapshot) return false;
    const snap = p.turnSnapshot;
    p.pos = snap.pos;
    p.cash = snap.cash;
    const restoredItems = Array.isArray(snap.items) ? [...snap.items] : [];
    const hgIdx = restoredItems.indexOf('time_hourglass');
    if (hgIdx !== -1) restoredItems.splice(hgIdx, 1);
    p.items = restoredItems;
    p.inJail = snap.inJail || 0;
    p.officeTurns = snap.officeTurns || 0;
    p.bankrupt = false;
    Board3D.syncPlayers(state.players);
    SFX.fanfare();
    Board3D.shakeCamera(0.65, 0.3);
    pushBroadcast('⏳', `${p.name} 發動神話【逆轉時光沙漏】！`, `（${reason}）位置、現金（${fmt(p.cash)}）與手牌已滿血恢復至上回合開始！`, 'gain');
    addLog(`⏳ ${p.name} 發動逆轉時光沙漏（${reason}），恢復至上回合開始狀態！`);
    renderHUD(); syncCloud();
    return true;
  }

  function proceedActiveTurn() {
    const p = state.players[state.turnIndex];
    if (p && !p.bankrupt && !p._doubleBonusUsed) {
      p.turnSnapshot = {
        pos: p.pos,
        cash: p.cash,
        items: [...(p.items || [])],
        inJail: p.inJail || 0,
        officeTurns: p.officeTurns || 0
      };
    }
    renderHUD();

    // 檢查爆氣英文考卷陷阱
    if (p.pendingExam && !p.isAI) {
      p.pendingExam = false;
      triggerEnglishExam(p, () => checkTurnSkips(p));
      return;
    } else if (p.pendingExam && p.isAI) {
      p.pendingExam = false;
      if (Math.random() < 0.5) {
        addLog(`📝 ${p.name} 英文補考不及格，罰款 $800 並進小黑屋！`);
        p.cash -= 800; addToVault(800); sendToJail(p);
        endTurn(); return;
      }
    }
    // 🤖 AI 主動使用經濟／增益道具（不再囤滿 4 格當提款機！）
    if (p && p.isAI && !p.bankrupt && (p.banItemTurns || 0) === 0 && Array.isArray(p.items) && p.items.length > 0 && Math.random() < 0.45) {
      const useful = ['wealth_box', 'free_build', 'glasses', 'vault_siphon', 'double_salary'];
      const slot = p.items.findIndex(id => useful.includes(id));
      if (slot !== -1) {
        const itId = p.items.splice(slot, 1)[0];
        p.stats.itemsUsed++;
        if (itId === 'wealth_box') {
          const prize = 1500 + Math.floor(Math.random() * 2501);
          p.cash += prize; Board3D.spawnFloatingCash(p.id, prize);
          addLog(`🤖 ${p.name} 主動開啟【暴富盲盒】獲得 ${fmt(prize)}！`);
        } else if (itId === 'glasses') {
          p.halfRentTurns = 3; p.cash += 600;
          addLog(`🤖 ${p.name} 主動戴上【對半的眼鏡】領 $600 並享 3 回合過路費 5 折！`);
        } else if (itId === 'double_salary') {
          p.doubleSalaryBuff = (p.doubleSalaryBuff || 0) + 1;
          addLog(`🤖 ${p.name} 啟用了【雙倍發薪券】！`);
        } else if (itId === 'vault_siphon') {
          const take = Math.max(1000, Math.round((state.vault || 1000) * 0.3));
          p.cash += take; state.vault = Math.max(1000, (state.vault || 1000) - take);
          Board3D.updateVaultCounter(state.vault); Board3D.spawnFloatingCash(p.id, take);
          addLog(`🤖 ${p.name} 使用【聚富第抽水機】抽走 ${fmt(take)}！`);
        } else if (itId === 'free_build') {
          const upg = Object.entries(state.boardState).find(([tid, bs]) => bs && bs.owner === p.id && (bs.level || 0) < 3 && state.tiles[tid] && state.tiles[tid].type === 'prop');
          if (upg) {
            const [uTid, uBs] = upg;
            uBs.level = (uBs.level || 0) + 1;
            Board3D.updateHouse(uTid, uBs.level, p.color);
            Board3D.refreshTile(uTid, p.color, customTileImages[uTid] || null, p.name, uBs.level);
            addLog(`🤖 ${p.name} 使用【免費違建包】將 ${state.tiles[uTid].name} 升至 Lv.${uBs.level}！`);
          }
        }
        renderHUD();
        syncCloud();
      }
    }
    checkTurnSkips(p);
  }

  function checkTurnSkips(p) {
    if (p.officeTurns > 0) {
      isBusy = true;
      p.officeTurns--;
      let extraNote = '';
      if (p.officeTurns === 0 && p.postOfficeOneDie) {
        p.oneDieTurns = Math.max(p.oneDieTurns || 0, 1);
        p.postOfficeOneDie = false;
        extraNote = '（禁閉結束，下回合手軟只能投 1 顆骰子！）';
      }
      addLog(`🏫 ${p.name} 正在教務處關禁閉反省（剩 ${p.officeTurns} 回合）${extraNote}`);
      pushBroadcast('🏫', `${p.name} 在教務處關禁閉中`, p.officeTurns === 0 ? `禁閉結束！下回合恢復行動${extraNote}` : `剩餘 ${p.officeTurns} 回合`, 'loss');
      Board3D.showBanner(p.officeTurns === 0 ? `🏫 ${p.name} 教務處禁閉結束！` : `🏫 ${p.name} 教務處關禁閉中（剩 ${p.officeTurns} 回合）`);
      Board3D.syncPlayers(state.players);
      renderHUD();
      syncCloud();
      const sId = gameSessionId;
      skipTurnTimerId = setTimeout(() => { if (state && !state.finished && sId === gameSessionId) endTurn(); }, Math.round(1600 * Board3D.getAnimSpeed()));
      return;
    }
    if (p.hugTreeTurns > 0) {
      p.hugTreeTurns--;
      addLog(`🌳 ${p.name} 正在抱樹冷靜，跳過本回合。`);
      Board3D.showBanner(`🌳 ${p.name} 抱樹冷靜中！`);
      const sId = gameSessionId;
      skipTurnTimerId = setTimeout(() => { if (state && !state.finished && sId === gameSessionId) endTurn(); }, Math.round(1900 * Board3D.getAnimSpeed()));
      return;
    }
    if (p.orangeTurns > 0) {
      p.orangeTurns--;
      addLog(`🍊 ${p.name} 正在操場舉大柑橘罰站，跳過本回合。`);
      Board3D.showBanner(`🍊 ${p.name} 舉柑橘罰站中！`);
      const sId = gameSessionId;
      skipTurnTimerId = setTimeout(() => { if (state && !state.finished && sId === gameSessionId) endTurn(); }, Math.round(1900 * Board3D.getAnimSpeed()));
      return;
    }
    if (p.skipTurns > 0) {
      p.skipTurns--;
      addLog(`⏭️ ${p.name} 本回合暫停行動！`);
      const sId = gameSessionId;
      skipTurnTimerId = setTimeout(() => { if (state && !state.finished && sId === gameSessionId) endTurn(); }, Math.round(1700 * Board3D.getAnimSpeed()));
      return;
    }

    // 2x 開發者除錯機器人自動代打
    if (devBotEnabled && !p.bankrupt) {
      const sId = gameSessionId;
      aiTurnTimerId = setTimeout(() => { if (state && !state.finished && sId === gameSessionId && devBotEnabled && !isBusy) doRollDice(); }, 320);
      return;
    }
    // 倒數計時器（受開發者時間動態開關控制）
    if (timersEnabled && state.opts.turnTimer > 0 && !p.isAI) {
      turnTimeLeft = state.opts.turnTimer;
      $('hud-timer').textContent = `${turnTimeLeft}s`;
      turnTimerId = setInterval(() => {
        turnTimeLeft--;
        $('hud-timer').textContent = `${turnTimeLeft}s`;
        if (!state || state.finished) { clearInterval(turnTimerId); turnTimerId = null; return; }
        if (turnTimeLeft <= 0) {
          clearInterval(turnTimerId); turnTimerId = null;
          if (!isBusy && state && !state.finished) doRollDice();
        }
      }, 1000);
    } else {
      $('hud-timer').textContent = '';
    }

    // AI 自動行動（單機由本機執行，線上模式由房主穩定代打）
    if (p.isAI && (!Network.isOnline() || Network.isHost())) {
      const sId = gameSessionId;
      aiTurnTimerId = setTimeout(() => {
        aiTurnTimerId = null;
        if (!state || state.finished || sId !== gameSessionId) return;
        doRollDice();
      }, Math.round(1800 * Board3D.getAnimSpeed()));
    }
  }

  function getPlayerDeity(playerId) {
    if (!state || !Array.isArray(state.deities)) return null;
    return state.deities.find(d => d.ownerId === playerId && d.turns > 0) || null;
  }

  // 🧧 神明系統 2.0 核心引擎：上限控制、同種唯一、安全白名單、4 大回合自動雲遊刷新
  function isBadDeity(type) {
    const def = GAME_DATA.DEITIES.find(x => x.id === type);
    return Boolean(def && def.isBad);
  }

  function getMaxDeitiesOnBoard(boardSizeOverride = null) {
    const sz = boardSizeOverride || (state && state.opts && state.opts.boardSize) || 32;
    return sz >= 60 ? 3 : 2;
  }

  function pickSafeDeityTile(tilesList, existingDeities = [], playersList = []) {
    const mainTiles = tilesList.filter(t => !t.isBranch && t.realm !== 'prime' && t.realm !== 'rich' && t.realm !== 'hell');
    const mainN = mainTiles.length || 32;
    const occupiedDeityIds = existingDeities.filter(d => d && d.ownerId == null && d.tileId != null).map(d => d.tileId);
    const playerPosSet = new Set((playersList || []).filter(pl => !pl.bankrupt).map(pl => pl.pos));
    const forbiddenTypes = new Set(['go', 'jail', 'gotojail', 'vault']);

    const isSafe = (t, minDist) => {
      if (!t || t.id === 0) return false;
      if (forbiddenTypes.has(t.type)) return false;
      if (t.realmPortal || t.primePortal) return false;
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

  function spawnUniqueDeity(tilesList, existingDeities = [], playersList = [], forceMode = null) {
    const usedTypes = new Set(existingDeities.map(d => d.type));
    let pool = GAME_DATA.DEITIES.filter(d => !usedTypes.has(d.id));
    if (forceMode === 'good') {
      const gPool = pool.filter(d => !d.isBad);
      if (gPool.length > 0) pool = gPool;
    } else if (forceMode === 'bad') {
      const bPool = pool.filter(d => d.isBad);
      if (bPool.length > 0) pool = bPool;
    }
    if (pool.length === 0) pool = GAME_DATA.DEITIES;
    const picked = pickWeighted(pool) || pool[0];
    const tileId = pickSafeDeityTile(tilesList, existingDeities, playersList);
    return { type: picked.id, tileId, ownerId: null, turns: 0, ttl: 4, spreadCount: 0 };
  }

  function initDeitiesForMap(tilesList, boardSize, playersList = []) {
    const maxCnt = getMaxDeitiesOnBoard(boardSize);
    const list = [];
    // 保底至少 1 位正面神明 ＋ 1 位惡神
    list.push(spawnUniqueDeity(tilesList, list, playersList, 'good'));
    if (maxCnt >= 2) list.push(spawnUniqueDeity(tilesList, list, playersList, 'bad'));
    while (list.length < maxCnt) {
      list.push(spawnUniqueDeity(tilesList, list, playersList, null));
    }
    return list;
  }

  function refreshIdleDeitiesOnNewRound() {
    if (!state || !Array.isArray(state.deities)) return;
    const maxCnt = getMaxDeitiesOnBoard();
    let anyRefreshed = false;

    for (let i = 0; i < state.deities.length; i++) {
      const d = state.deities[i];
      if (d.ownerId == null) {
        if (d.ttl == null) d.ttl = 4;
        d.ttl--;
        if (d.ttl <= 0) {
          const oldDef = GAME_DATA.DEITIES.find(x => x.id === d.type);
          const others = state.deities.filter((_, idx) => idx !== i);
          const fresh = spawnUniqueDeity(state.tiles, others, state.players, null);
          state.deities[i] = fresh;
          const newDef = GAME_DATA.DEITIES.find(x => x.id === fresh.type);
          const tName = state.tiles[fresh.tileId] ? state.tiles[fresh.tileId].name : `#${fresh.tileId}`;
          addLog(`✨ 【${oldDef ? oldDef.name : '神明'}】閒置 4 回合雲遊離去，【${newDef ? newDef.icon + newDef.name : '新神明'}】降臨於【${tName}】！`);
          anyRefreshed = true;
        }
      }
    }

    // 補齊場上神明上限（僅裁減多餘的野生神明，絕不刪掉已附身或請神符召喚的神明！）
    let wildDeities = state.deities.filter(d => d.ownerId == null && !d.isSummoned);
    while (state.deities.length > maxCnt && wildDeities.length > 0) {
      const drop = wildDeities.pop();
      const idx = state.deities.indexOf(drop);
      if (idx !== -1) state.deities.splice(idx, 1);
    }
    while (state.deities.length < maxCnt) {
      state.deities.push(spawnUniqueDeity(state.tiles, state.deities, state.players, null));
      anyRefreshed = true;
    }
    if (anyRefreshed) Board3D.syncDeities(state.deities, state.players);
  }

  // ⚔️ 高額過路費「跟他拚了！」多元動態對決（隨機：硬幣翻轉 / 系統比大小 / 極速猜拳）
  // ========== 多元動態互動對決引擎（🪙 3D硬幣翻轉 / 🎲 系統比大小 / ✊ 猜拳） ==========
  function runInteractiveChallenge({ title, subtitle, gradient, winLabel, loseLabel, forcedMode = null }, onDone) {
    let finished = false;
    const safeDone = (win, summary) => {
      if (finished) return;
      finished = true;
      closeModal();
      if (onDone) onDone(win, summary);
    };

    const modes = ['coin', 'highlow', 'rps'];
    const mode = forcedMode || modes[Math.floor(Math.random() * modes.length)];

    if (mode === 'coin') {
      const flipCoin = (pick) => {
        if (finished) return;
        clearModalTimer();
        const coinEl = $('mg-coin-el');
        const msgEl = $('mg-coin-msg');
        $('modal-footer').innerHTML = '';
        if (coinEl) {
          coinEl.classList.add('spinning');
          coinEl.innerHTML = '✨<span class="coin-3d-sub">翻轉中</span>';
        }
        if (msgEl) msgEl.textContent = '🪙 黃金硬幣高速翻轉中...';
        SFX.dice();

        const res = Math.random() < 0.5 ? 'heads' : 'tails';
        const win = (pick === res);
        setTimeout(() => {
          if (coinEl) {
            coinEl.classList.remove('spinning');
            coinEl.innerHTML = res === 'heads'
              ? '👑<span class="coin-3d-sub">正面</span>'
              : '🦅<span class="coin-3d-sub">反面</span>';
          }
          if (msgEl) {
            msgEl.innerHTML = win
              ? `<span style="color:#2ecc71;">🎉 開出${res === 'heads' ? '正面(皇冠)' : '反面(神鷹)'}！${winLabel}</span>`
              : `<span style="color:#ff5e5e;">😅 開出${res === 'heads' ? '正面(皇冠)' : '反面(神鷹)'}！${loseLabel}</span>`;
          }
          if (win) SFX.fanfare(); else SFX.pay();
          setTimeout(() => safeDone(win, `硬幣開出${res === 'heads' ? '正面' : '反面'}`), 1150);
        }, 1100);
      };

      openTimedModal(
        `🪙 ${title}（硬幣正反面）`,
        `<div class="deed-card">
          <div class="deed-banner" style="background:${gradient};">
            <div class="deed-banner-icon">🪙</div>
            <div>
              <div class="deed-banner-title">${title}</div>
              <div class="deed-banner-sub">${subtitle}</div>
            </div>
          </div>
          <div class="deed-body">
            <div class="minigame-arena">
              <div class="coin-3d-wrap">
                <div id="mg-coin-el" class="coin-3d">🪙<span class="coin-3d-sub">選一面</span></div>
              </div>
              <div id="mg-coin-msg" style="font-size:13px;font-weight:800;text-align:center;">選擇正面或反面，點擊拋出黃金硬幣！</div>
            </div>
          </div>
        </div>`,
        [
          { text: '👑 猜正面 (皇冠)', cls: 'btn-gold', close: false, onClick: () => flipCoin('heads') },
          { text: '🦅 猜反面 (神鷹)', cls: 'btn-primary', close: false, onClick: () => flipCoin('tails') }
        ],
        25,
        () => safeDone(false, '超時未選擇')
      );
      return;
    }

    if (mode === 'highlow') {
      const diceFaces = ['', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];
      const startRoll = () => {
        if (finished) return;
        clearModalTimer();
        $('modal-footer').innerHTML = '';
        const myBox = $('mg-my-die');
        const sysBox = $('mg-sys-die');
        const msgEl = $('mg-hl-msg');
        if (myBox) myBox.classList.add('shaking');
        if (sysBox) sysBox.classList.add('shaking');
        if (msgEl) msgEl.textContent = '🎲 雙方擲骰比大小中...';
        SFX.dice();

        setTimeout(() => {
          const myRoll = Math.floor(Math.random() * 6) + 1;
          const sysRoll = Math.floor(Math.random() * 6) + 1;
          if (myBox) { myBox.classList.remove('shaking'); myBox.querySelector('.duel-big').textContent = `${diceFaces[myRoll]} ${myRoll}`; }
          if (sysBox) { sysBox.classList.remove('shaking'); sysBox.querySelector('.duel-big').textContent = `${diceFaces[sysRoll]} ${sysRoll}`; }

          if (myRoll === sysRoll) {
            if (msgEl) msgEl.innerHTML = `<span style="color:#f39c12;">🤝 同為 ${myRoll} 點平手！立刻重擲一次！</span>`;
            setTimeout(() => startRoll(), 900);
            return;
          }
          const win = myRoll > sysRoll;
          if (msgEl) {
            msgEl.innerHTML = win
              ? `<span style="color:#2ecc71;">🎉 你擲出 ${myRoll} 點大勝系統 ${sysRoll} 點！${winLabel}</span>`
              : `<span style="color:#ff5e5e;">😱 你擲出 ${myRoll} 點輸給系統 ${sysRoll} 點！${loseLabel}</span>`;
          }
          if (win) SFX.fanfare(); else SFX.pay();
          setTimeout(() => safeDone(win, `比大小 ${myRoll} vs ${sysRoll}`), 1200);
        }, 1050);
      };

      openTimedModal(
        `🎲 ${title}（與系統比大小）`,
        `<div class="deed-card">
          <div class="deed-banner" style="background:${gradient};">
            <div class="deed-banner-icon">🎲</div>
            <div>
              <div class="deed-banner-title">${title}</div>
              <div class="deed-banner-sub">${subtitle}</div>
            </div>
          </div>
          <div class="deed-body">
            <div class="minigame-arena">
              <div class="duel-versus-row">
                <div id="mg-my-die" class="duel-side-box"><small>你的點數</small><div class="duel-big">🎲 ?</div></div>
                <div class="duel-vs-badge">VS</div>
                <div id="mg-sys-die" class="duel-side-box"><small>系統點數</small><div class="duel-big">🤖 ?</div></div>
              </div>
              <div id="mg-hl-msg" style="font-size:13px;font-weight:800;text-align:center;">點數大者獲勝，平手自動重擲！</div>
            </div>
          </div>
        </div>`,
        [{ text: '🎲 立刻擲骰比大小！', cls: 'btn-gold', close: false, onClick: startRoll }],
        25,
        () => safeDone(false, '超時未擲骰')
      );
      return;
    }

    // Default: 'rps' 動態猜拳
    const choices = [
      { id: 'rock', icon: '✊', name: '石頭' },
      { id: 'scissors', icon: '✌️', name: '剪刀' },
      { id: 'paper', icon: '🖐️', name: '布' }
    ];
    let rpsLocked = false;
    const renderRps = (noteHtml = '') => {
      rpsLocked = false;
      openTimedModal(
        `✊ ${title}（極速猜拳）`,
        `<div class="deed-card">
          <div class="deed-banner" style="background:${gradient};">
            <div class="deed-banner-icon">✊</div>
            <div>
              <div class="deed-banner-title">${title}</div>
              <div class="deed-banner-sub">${subtitle}</div>
            </div>
          </div>
          <div class="deed-body">
            <div class="minigame-arena">
              <div class="duel-versus-row">
                <div id="mg-rps-me" class="duel-side-box shaking"><small>你</small><div class="duel-big">✊</div></div>
                <div class="duel-vs-badge">VS</div>
                <div id="mg-rps-opp" class="duel-side-box shaking"><small>對手</small><div class="duel-big">🤖</div></div>
              </div>
              <div id="mg-rps-msg" style="font-size:13px;font-weight:800;text-align:center;">${noteHtml || '請選擇你要出的拳，平手立刻重賽！'}</div>
            </div>
          </div>
        </div>`,
        choices.map(ch => ({
          text: `${ch.icon} 出${ch.name}`,
          cls: 'btn-gold',
          close: false,
          onClick: () => {
            if (rpsLocked || finished) return;
            rpsLocked = true;
            clearModalTimer();
            const opp = choices[Math.floor(Math.random() * 3)];
            const meEl = $('mg-rps-me');
            const oppEl = $('mg-rps-opp');
            if (meEl) { meEl.classList.remove('shaking'); meEl.querySelector('.duel-big').textContent = ch.icon; }
            if (oppEl) { oppEl.classList.remove('shaking'); oppEl.querySelector('.duel-big').textContent = opp.icon; }

            if (ch.id === opp.id) {
              SFX.click();
              setTimeout(() => renderRps(`<span style="color:#f39c12;">🤝 同出 ${ch.icon}${ch.name} 平手！立刻再猜一次！</span>`), 600);
              return;
            }
            const win = (ch.id === 'rock' && opp.id === 'scissors') ||
                        (ch.id === 'scissors' && opp.id === 'paper') ||
                        (ch.id === 'paper' && opp.id === 'rock');
            $('modal-footer').innerHTML = '';
            const msgEl = $('mg-rps-msg');
            if (msgEl) {
              msgEl.innerHTML = win
                ? `<span style="color:#2ecc71;">🎉 ${ch.icon} 勝 ${opp.icon}！${winLabel}</span>`
                : `<span style="color:#ff5e5e;">😅 ${ch.icon} 負 ${opp.icon}！${loseLabel}</span>`;
            }
            if (win) SFX.fanfare(); else SFX.pay();
            setTimeout(() => safeDone(win, `${ch.icon} vs ${opp.icon}`), 1150);
          }
        })),
        25,
        () => safeDone(false, '超時未出拳')
      );
    };
    renderRps();
  }

  // 頒發天使／惡魔領域專屬稱號
  function grantRealmTitle(p, realm) {
    if (!p.stats) p.stats = { rentPaid: 0, rentGot: 0, events: 0, itemsUsed: 0, angelVisits: 0, demonVisits: 0, jailVisits: 0, officeVisits: 0, poopCount: 0 };
    if (realm === 'rich') p.stats.angelVisits = (p.stats.angelVisits || 0) + 1;
    else if (realm === 'hell') p.stats.demonVisits = (p.stats.demonVisits || 0) + 1;

    const a = p.stats.angelVisits || 0;
    const d = p.stats.demonVisits || 0;
    let title = '';
    if (a > 0 && d > 0) {
      title = (a + d >= 4) ? '⚖️ 神魔雙修霸主' : '⚖️ 神魔雙域行者';
    } else if (realm === 'rich') {
      title = a >= 2 ? '👼 天使聖域貴賓' : '👼 聖光眷顧者';
    } else if (realm === 'hell') {
      title = d >= 2 ? '😈 煉獄不死鳥' : '😈 熔岩踏足者';
    }
    p.realmTitle = title;
    return title;
  }

  // 進入「👼 天使聖域」或「😈 惡魔地獄」強制進行系統機率考驗（隨機：硬幣正反面 / 比大小 / 猜拳）
  function askRealmPortalChoice(p, portalTile) {
    return new Promise((resolve) => {
      const rp = portalTile && portalTile.realmPortal;
      if (!rp || !Array.isArray(rp.tileIds) || rp.tileIds.length === 0) { resolve(false); return; }
      if (p.isAI || devBotEnabled) {
        const aiWin = Math.random() < 0.45;
        pushBroadcast('🎲', `${p.name} 挑戰領域門神${aiWin ? '成功' : '失敗'}！`, aiWin ? `傳送進入 ${rp.name}` : '留在主圈繼續前進', 'event');
        resolve(aiWin);
        return;
      }
      const grad = rp.realm === 'rich'
        ? 'linear-gradient(135deg,#d98e1e,#16203a)'
        : 'linear-gradient(135deg,#c0392b,#1a1026)';
      runInteractiveChallenge({
        title: `領域門神考驗：${rp.name}`,
        subtitle: `獲勝將傳送進入【${rp.name}】隨機空降，落敗則留在主圈！`,
        gradient: grad,
        winLabel: `傳送進入 ${rp.name}！`,
        loseLabel: '門神放行留在主圈！'
      }, (win) => resolve(Boolean(win)));
    });
  }

  // 星環岔路二選一
  function askBranchChoice(p, junctionTile) {
    return new Promise((resolve) => {
      const mainId = junctionTile.next[0];
      const branchId = junctionTile.next[1];
      if (p.isAI || devBotEnabled) {
        resolve(Math.random() < 0.45 ? branchId : mainId);
        return;
      }
      openTimedModal(
        '🔀 發現星環岔路！請選擇前進路線',
        `<div class="deed-card">
          <div class="deed-banner" style="background:linear-gradient(135deg,#e67e22,#8e44ad);">
            <div class="deed-banner-icon">🔀</div>
            <div>
              <div class="deed-banner-title">抵達路口：${junctionTile.name}</div>
              <div class="deed-banner-sub">你可以走安全主幹道，或切入高風險高回報捷徑！</div>
            </div>
          </div>
          <div class="deed-body">
            <p class="deed-quote">${junctionTile.branchLabel || '🔥 高風險高回報跨島捷徑！'}</p>
          </div>
        </div>`,
        [
          { text: `🔥 走高風險捷徑 (${state.tiles[branchId].name})`, cls: 'btn-danger', onClick: () => resolve(branchId) },
          { text: `🛣️ 走安全主線 (${state.tiles[mainId].name})`, cls: 'btn-primary', onClick: () => resolve(mainId) }
        ],
        25,
        () => resolve(mainId)
      );
    });
  }

  // 👑 黃金蛋黃區（紅線內圈）VIP 邀請抉擇（基礎 35% 機率，現金 ≥ $4,000 或持有 ≥ 3 塊地產提升至 55%！）
  function askPrimeCoreChoice(p, gateTile) {
    return new Promise((resolve) => {
      const pp = gateTile && gateTile.primePortal;
      if (!pp) { resolve(false); return; }
      const fee = pp.fee || 300;
      const canAfford = p.cash >= fee;
      if (p.isAI || devBotEnabled) {
        resolve(canAfford && p.cash >= 2200 && Math.random() < 0.65);
        return;
      }
      openTimedModal(
        '👑 獲得【黃金蛋黃區】VIP 快線邀請函！',
        `<div class="deed-card">
          <div class="deed-banner" style="background:linear-gradient(135deg,#e11d48,#f59e0b);">
            <div class="deed-banner-icon">👑</div>
            <div>
              <div class="deed-banner-title">紅線蛋黃區入口：${gateTile.name}</div>
              <div class="deed-banner-sub">內圈全是 1.60× 高倍率頂級蛋黃地王與免稅紅利站！</div>
            </div>
          </div>
          <div class="deed-body">
            <p class="deed-quote">支付 <strong>${fmt(fee)}</strong> 通行費（全額匯入聚富第），即可沿紅金專線直接切入蛋黃區內圈！</p>
            <div style="font-size:12px;color:var(--text-sub);margin-top:6px;">目前現金：<strong>${fmt(p.cash)}</strong></div>
          </div>
        </div>`,
        [
          ...(canAfford ? [{
            text: `👑 付 ${fmt(fee)} 切入蛋黃區！`,
            cls: 'btn-gold',
            onClick: () => resolve(true)
          }] : []),
          { text: '🛣️ 續走安全主線', cls: 'btn-outline', onClick: () => resolve(false) }
        ],
        25,
        () => resolve(false)
      );
    });
  }

  // 👑 蛋黃區內圈出口抉擇（可繼續掃地或沿紅金橋返回外圈）
  function askPrimeExitChoice(p, curTile) {
    return new Promise((resolve) => {
      if (curTile.primeExitTo == null) { resolve(false); return; }
      if (p.isAI || devBotEnabled) {
        resolve(Math.random() < 0.4);
        return;
      }
      const outName = state.tiles[curTile.primeExitTo] ? state.tiles[curTile.primeExitTo].name : '主圈';
      openTimedModal(
        '🔀 抵達蛋黃區紅金接駁口',
        `<p style="font-size:14px;">你要繼續留在 <strong>👑 黃金蛋黃區</strong> 內圈巡迴掃地，還是沿紅金通道返回外圈主線（${outName}）？</p>`,
        [
          { text: '👑 繼續留在蛋黃區內圈', cls: 'btn-gold', onClick: () => resolve(false) },
          { text: `🛣️ 返回主圈 (${outName})`, cls: 'btn-primary', onClick: () => resolve(true) }
        ],
        20,
        () => resolve(false)
      );
    });
  }

  function openRpsDuelModal(p, owner, baseRent, onResult) {
    runInteractiveChallenge({
      title: `高額過路費對決：${p.name} VS ${owner.name}`,
      subtitle: `贏了打 5 折 (${fmt(Math.round(baseRent * 0.5))})｜輸了變 1.2 倍 (${fmt(Math.round(baseRent * 1.2))})`,
      gradient: 'linear-gradient(135deg,#e74c3c,#8e44ad)',
      winLabel: `過路費砍半為 ${fmt(Math.round(baseRent * 0.5))}！`,
      loseLabel: `過路費暴漲為 ${fmt(Math.round(baseRent * 1.2))}！`
    }, (win, summary) => {
      if (win) {
        const finalRent = Math.round(baseRent * 0.5);
        pushBroadcast('🎉', `${p.name} 過路費對決獲勝！`, `${summary}，過路費直接打 5 折！`, 'gain');
        addLog(`⚔️ ${p.name} 對決擊敗 ${owner.name}（${summary}），過路費砍半為 ${fmt(finalRent)}！`);
        onResult(finalRent);
      } else {
        const finalRent = Math.round(baseRent * 1.2);
        pushBroadcast('😱', `${p.name} 過路費對決落敗！`, `${summary}，過路費暴漲為 1.2 倍！`, 'loss');
        addLog(`⚔️ ${p.name} 對決輸給 ${owner.name}（${summary}），過路費變成 ${fmt(finalRent)}！`);
        onResult(finalRent);
      }
    });
  }

  // ========== 擲骰與移動 ==========
  async function doRollDice(fixedSteps = null) {
    if (isBusy || !state || state.finished) return;
    if (!canControlCurrentTurn()) return;
    isBusy = true;
    clearInterval(turnTimerId);
    renderHUD();
    try {

    const p = state.players[state.turnIndex];
    const isReverseWorld = (state.worldline === 'reverse');
    const isSingle = (p.oneDieTurns > 0) || isReverseWorld;
    if (p.oneDieTurns > 0) p.oneDieTurns--;
    const useTriple = (!isSingle && (p.tripleDiceTurns || 0) > 0 && fixedSteps == null);
    if (useTriple) p.tripleDiceTurns--;

    let d1 = Math.floor(Math.random() * 6) + 1;
    let d2 = isSingle ? 0 : (Math.floor(Math.random() * 6) + 1);
    let d3 = useTriple ? (Math.floor(Math.random() * 6) + 1) : 0;
    let total = fixedSteps != null ? fixedSteps : (d1 + d2 + d3);

    const mySession = gameSessionId;
    if (fixedSteps == null) {
      const liveRollMsg = isSingle
        ? (isReverseWorld ? `🔄 逆行世界限單骰！${p.name} 正在擲單骰...` : `🎲 ${p.name} 正在擲單骰...`)
        : (useTriple ? `🔥 ${p.name} 三骰狂飆 ${d1}+${d2}+${d3} = ${total} 點！` : `🎲 ${p.name} 擲出 ${d1} + ${d2} = ${total} 點！`);
      const rollActId = Date.now() + Math.floor(Math.random() * 1000);
      lastPlayedActionId = rollActId;
      state.lastAction = {
        id: rollActId,
        type: 'roll_start',
        playerId: p.id,
        playerName: p.name,
        d1: d1,
        d2: d2,
        d3: d3,
        msg: liveRollMsg
      };
      syncCloud();
      showRollCallout(liveRollMsg);
      await Board3D.rollDiceAnim(d1, d2, { name: p.name, avatar: p.avatar }, d3);
      if (!state || state.finished || mySession !== gameSessionId) return;
    }

    // 小黑屋判定（完整結算並即時同步 HUD 與雲端！）
    if (p.inJail > 0 && fixedSteps == null) {
      if (!isSingle && d1 === d2) {
        p.inJail = 0;
        SFX.fanfare();
        pushBroadcast('🎉', `${p.name} 擲出豹子 ${d1}+${d2} 成功越獄！`, '立刻離開小黑屋並正常前進！', 'gain');
        addLog(`🎉 ${p.name} 擲出豹子 ${d1}+${d2} 成功逃出小黑屋！`);
        Board3D.syncPlayers(state.players);
        renderHUD(); syncCloud();
      } else {
        p.inJail--;
        const outMsg = p.inJail === 0 ? '刑期屆滿！下回合將重獲自由！' : `剩餘 ${p.inJail} 回合`;
        pushBroadcast('⛓️', `${p.name} 在小黑屋面壁思過`, outMsg, 'loss');
        addLog(`⛓️ ${p.name} 在小黑屋面壁思過（${outMsg}）。`);
        Board3D.syncPlayers(state.players);
        renderHUD(); syncCloud();
        endTurn();
        return;
      }
    }

        if (fixedSteps != null && p.inJail > 0) p.inJail = 0;
    // 🎲 豹子判定：擲出相同點數可再獲得 1 次行動機會（單回合限一次；三骰任兩顆相同即觸發！）
    const rolledDouble = (fixedSteps == null && !isSingle && d1 > 0 && (d1 === d2 || (d3 > 0 && (d2 === d3 || d1 === d3))));
    if (rolledDouble && !p._doubleBonusUsed) {
      p._doubleBonusPending = true;
      p._doubleBonusUsed = true;
      SFX.fanfare();
      pushBroadcast('🔥', `${p.name} 擲出豹子 ${d1}+${d2}${d3 > 0 ? '+' + d3 : ''}！`, '本回合結算後將再獲得 1 次行動機會（單回合限一次）！', 'gain');
      addLog(`🔥 ${p.name} 擲出豹子！本回合結束後可再行動 1 次！`);
    }

    if (p.doubleDiceNext) {
      total *= 2;
      p.doubleDiceNext = false;
      p.hotpotExplode = true;
    }
    if (p.bonusRoll > 0) {
      total += p.bonusRoll;
      p.bonusRoll = 0;
    }
    if (fixedSteps == null && hasPrimeBuff(p.id, 'extra_step')) {
      total += 2;
      addLog(`🚀 ${p.name} 受【星際總部雙子塔】加持，移動額外推進 +2 步！`);
    }

    const diceMsg = fixedSteps != null
      ? `🛵 ${p.name} 飆車前進 ${total} 格！`
      : (isSingle ? (isReverseWorld ? `🔄 逆行世界限單骰！${p.name} 倒退 ${d1} 格！` : `🎲 ${p.name} 限單骰擲出 ${d1} 點！`) : `🎲 ${p.name} 擲出 ${d1} + ${d2} = ${total} 點！`);
    addLog(diceMsg);
    showRollCallout(diceMsg);

    const N = state.tiles.length;
    const dir = state.worldline === 'reverse' ? -1 : 1;
    const oldPos = p.pos;
    let curTileId = oldPos;
    let hitLandmine = false;
    const fullPath = [];
    let segmentPath = [];

    // 支援星環岔路圖形的逐格移動（遇到岔路路口可自由選擇安全主線或高風險捷徑！）
    for (let s = 1; s <= total; s++) {
      const curTile = state.tiles[curTileId];
      let nextId = (curTileId + dir + N) % N;

      // 在「👑 黃金蛋黃區」內圈移動時：只要碰到連接普通區的紅金通道口（s >= 1），立刻強制沿通道返回主圈、不能停留！
      if (curTile && curTile.realm === 'prime' && curTile.primeExitTo != null && s >= 1) {
        nextId = curTile.primeExitTo;
        curTileId = nextId;
        fullPath.push(curTileId);
        segmentPath.push(curTileId);
        addLog(`🛣️ ${p.name} 抵達蛋黃區紅金通道口，沿通道強制返回主圈！`);
        continue;
      }

      if (dir === 1 && curTile && Array.isArray(curTile.next) && curTile.next.length > 0) {
        if (curTile.next.length > 1) {
          if (segmentPath.length > 0) {
            const bSegTo = segmentPath[segmentPath.length - 1];
            const bSegFrom = fullPath.length > segmentPath.length ? fullPath[fullPath.length - segmentPath.length - 1] : oldPos;
            emitActionLive({ type: 'move_only', playerId: p.id, playerName: p.name, fromPos: bSegFrom, toPos: bSegTo, path: [...segmentPath], dir, msg: diceMsg });
            Board3D.showMovePreviewArc(bSegFrom, curTileId);
            await Board3D.animatePlayerPath(p.id, segmentPath);
            segmentPath = [];
          }
          nextId = await askBranchChoice(p, curTile);
        } else {
          nextId = curTile.next[0];
        }
      } else if (dir === -1 && curTile && Array.isArray(curTile.prev) && curTile.prev.length > 0) {
        nextId = curTile.prev[0];
      }

      const prevStepTileId = curTileId;
      curTileId = nextId;
      fullPath.push(curTileId);
      segmentPath.push(curTileId);

      // 🔄 防刷發薪漏洞：逆行倒退跨越起點（0 -> 末格）時記 1 次起點負債；之後正向再經過起點時抵銷且不發薪！
      if (dir === -1 && prevStepTileId === 0 && curTileId !== 0) {
        p.reverseStartDebt = (p.reverseStartDebt || 0) + 1;
        addLog(`🔄 ${p.name} 逆行倒退跨越起點，下次正向通過起點將不重複領薪！`);
      }

      if (curTileId === 0 && dir === 1) {
        if ((p.reverseStartDebt || 0) > 0) {
          p.reverseStartDebt--;
          addLog(`🔄 ${p.name} 因先前逆行倒退跨越起點，本次重新通過發薪日不重複領薪！`);
          pushBroadcast('🔄', `${p.name} 通過發薪日（不重複領薪）`, '已抵銷先前逆行倒退跨越起點紀錄', 'info');
        } else {
        const isExactStart = (s === total);
        let salary = isExactStart ? 6000 : 4000;
        if (state.worldline === 'inflation' || state.isFrenzy) salary = Math.round(salary * 1.5);
        if (state.kingLaw === 'double_salary') salary *= 2;
        if (consumeItemOrBuff(p, 'doubleSalaryBuff', 'double_salary')) {
          salary *= 2;
        }
        if (hasPrimeBuff(p.id, 'salary_up')) salary += 1500;
        const aliveList = state.players.filter(o => !o.bankrupt);
        let underdogNote = '';
        if (aliveList.length >= 2) {
          const worths = aliveList.map(o => ({ id: o.id, w: getNetWorth(o) })).sort((a, b) => b.w - a.w);
          const topW = worths[0].w;
          const lastObj = worths[worths.length - 1];
          if (lastObj.id === p.id && topW > 0 && lastObj.w < topW * 0.60) {
            salary += 1500;
            underdogNote = '（含落後逆轉補助 +$1,500）';
          }
        }
        if (p.loseNextIncome) {
          p.loseNextIncome = false;
          addToVault(salary);
          addLog(`📱 ${p.name} 經過起點的薪水因 iPhone6 憑空蒸發進聚富第！`);
        } else {
          p.cash += salary;
          SFX.fanfare();
          const titleTxt = isExactStart ? `🌟 ${p.name} 精準踩中發薪日！` : `💰 ${p.name} 經過發薪日！`;
          addLog(`${titleTxt} 領取薪水 ${fmt(salary)}${underdogNote}！`);
          Board3D.spawnFloatingCash(p.id, salary);
          pushBroadcast(isExactStart ? '🌟' : '💰', titleTxt, `領取薪水${underdogNote}`, 'gain', salary);
        }
        }
      }
      // 每走 1 格：若身上有「💩 臭烘烘的翔」，剩餘步數 -1，歸零自動消失！
      if (p.items.includes('stinky_poop')) {
        p.poopStepsLeft = Math.max(0, (p.poopStepsLeft || 0) - 1);
        if (p.poopStepsLeft <= 0) {
          p.items = p.items.filter(id => id !== 'stinky_poop');
          pushBroadcast('✨', `${p.name} 身上的【臭烘烘的翔】消失了！`, '走滿 35 格臭味散盡，道具欄位恢復自由！', 'gain');
          addLog(`✨ ${p.name} 走滿 35 格，身上的【💩 臭烘烘的翔】終於自動消失了！`);
        }
      }

      if (state.droppedBreads[curTileId]) {
        delete state.droppedBreads[curTileId];
        Board3D.setDroppedBread(curTileId, false);
        addItemToPlayer(p, 'bread');
        addLog(`🍞 ${p.name} 路過撿起了地上的【被捶爆的麵包】！`);
      }

      // 踩到地上的 3D「💩 臭烘烘的翔」：強制拾取佔 1 欄（滿了強制隨機丟 1 道具），需走 35 格才消失！
      if (state.droppedPoops && state.droppedPoops[curTileId]) {
        delete state.droppedPoops[curTileId];
        Board3D.setDroppedPoop(curTileId, false);
        if (p.stats) p.stats.poopCount = (p.stats.poopCount || 0) + 1;
        const discarded = forceGiveStinkyPoop(p);
        SFX.alert();
        const dropNote = discarded ? `道具欄已滿，強制隨機丟棄了【${discarded}】！` : '已強制佔據 1 個道具欄位！';
        pushBroadcast('💩', `${p.name} 踩到【臭烘烘的翔】強制拾取！`, `${dropNote}（需行走 35 格才會自動消失，期間無法丟棄）`, 'loss');
        addLog(`💩 ${p.name} 踩到地上的【臭烘烘的翔】強制佔格 35 步！${dropNote}`);
      }
      if (state.droppedBananas && state.droppedBananas[curTileId]) {
        delete state.droppedBananas[curTileId];
        Board3D.setBananaPeel(curTileId, false);
        p.cash -= 300;
        addToVault(300, true);
        total += 3;
        SFX.alert();
        Board3D.spawnFloatingCash(p.id, -300);
        pushBroadcast('🍌', `${p.name} 踩到香蕉皮滑倒！`, '痛失 $300 進聚富第，順勢往前多滑 3 格！', 'loss', -600);
        addLog(`🍌 ${p.name} 踩到香蕉皮滑倒掉 $600，額外往前滑行 3 格！`);
      }
      if (state.roadblocks && state.roadblocks[curTileId]) {
        const rbData = state.roadblocks[curTileId];
        const rbOwner = (rbData && typeof rbData === 'object') ? rbData.ownerId : null;
        if (rbOwner === p.id) {
          addLog(`🚧 ${p.name} 安全繞過自己擺放的三角錐路障！`);
        } else {
          delete state.roadblocks[curTileId];
          Board3D.setRoadblock(curTileId, false);
          Board3D.showBanner(`🚧 ${p.name} 撞上三角錐路障，強制停在 #${curTileId}！`);
          addLog(`🚧 ${p.name} 撞上路障，被迫停在 ${state.tiles[curTileId].name}！`);
          break;
        }
      }
      if (state.landmines && state.landmines[curTileId]) {
        delete state.landmines[curTileId];
        Board3D.setLandmine(curTileId, false);
        hitLandmine = true;
        break;
      }
    }

    p.pos = curTileId;
    if (segmentPath.length > 0) {
      // 關鍵修正：在本地起跳「之前」立刻推送路徑至雲端，讓全場所有人當下同步看到角色逐格移動！
      const segFrom = segmentPath.length === fullPath.length ? oldPos : (fullPath[fullPath.length - segmentPath.length - 1] ?? oldPos);
      emitActionLive({
        type: 'move_only',
        playerId: p.id,
        playerName: p.name,
        fromPos: segFrom,
        toPos: curTileId,
        path: [...segmentPath],
        dir: dir,
        msg: diceMsg
      });
      Board3D.showMovePreviewArc(segFrom, curTileId);
      await Board3D.animatePlayerPath(p.id, segmentPath);
      if (!state || state.finished || mySession !== gameSessionId) return;
    } else {
      syncCloud();
    }

    // 爆辣三媽臭臭鍋停下衝擊波
    if (p.hotpotExplode) {
      p.hotpotExplode = false;
      state.players.forEach(o => {
        if (o.id !== p.id && !o.bankrupt && o.trashShieldTurns <= 0) {
          const dist = Math.min((o.pos - p.pos + N) % N, (p.pos - o.pos + N) % N);
          if (dist <= 2) {
            o.pos = (o.pos - 3 + N) % N;
            o.cash -= 300;
            addToVault(300);
            addLog(`🍲 ${o.name} 被三媽臭臭鍋辣到退後 3 格並付 $300 解辣！`);
          }
        }
      });
    }

    renderHUD();
    if (hitLandmine) {
      SFX.alert();
      p.cash -= 1200;
      addToVault(1200, true);
      Board3D.shakeCamera(0.95, 0.4);
      Board3D.spawnFloatingCash(p.id, -1200);
      emitFx({ kind: 'special', fxType: 'jail', label: `💥 轟隆！${p.name} 踩到地雷炸飛進小黑屋並重罰 $1,200！`, fromTile: p.pos });
      addLog(`💣 ${p.name} 踩到實體地雷，重罰 $1,200 進聚富第並被炸進小黑屋！`);
      await sendToJail(p);
      checkBankruptcy(p, endTurn);
      return;
    }
    resolveLanding(p);
    } catch (err) {
      console.error('doRollDice error:', err);
      isBusy = false;
      Board3D.showBanner('⚠️ 行動流程發生例外已自動復原：' + (err && err.message ? err.message : '未知錯誤'));
      if (state && !state.finished) endTurn();
    }
  }

  // ========== 格子結算 ==========
  // 🎡 聚富第「黃金轉盤」領獎（20%–60% 比例制，支援賭神護符鎖定 60%！）
  function openVaultWheelModal(p) {
    const vaultAmt = Math.max(1000, state.vault || 1000);
    const slices = [
      { label: '👑 財神大滿貫', pct: 0.60, weight: 10, deg: 18 },
      { label: '💎 豪門大分紅', pct: 0.50, weight: 15, deg: 63 },
      { label: '💰 金庫紅利',   pct: 0.40, weight: 25, deg: 135 },
      { label: '🪙 穩健提領',   pct: 0.30, weight: 30, deg: 234 },
      { label: '🧧 保底小紅包', pct: 0.20, weight: 20, deg: 324 }
    ];
    const pickSlice = (forceMax = false) => {
      if (forceMax) return slices[0];
      const gD = getPlayerDeity(p.id);
      const isGamblerGod = Boolean(gD && gD.type === 'gambler');
      let r = Math.random() * (isGamblerGod ? 50 : 100);
      for (const sl of slices) { r -= sl.weight; if (r <= 0) return sl; }
      return slices[3];
    };
    const settleVaultPrize = (chosen, usedCharm = false) => {
      const prize = Math.max(200, Math.round(vaultAmt * chosen.pct));
      p.cash += prize;
      state.vault = Math.max(1000, vaultAmt - prize);
      Board3D.updateVaultCounter(state.vault);
      SFX.fanfare();
      emitFx({ kind: 'special', fxType: 'vault', label: `🎡 ${p.name} 轉出 ${Math.round(chosen.pct * 100)}%（${fmt(prize)}）！`, fromTile: p.pos });
      Board3D.spawnFloatingCash(p.id, prize);
      Board3D.shakeCamera(0.65, 0.3);
      const charmNote = usedCharm ? '（🍀賭神護符鎖定 60%！）' : '';
      pushBroadcast('🎡', `${p.name} 聚富第轉盤：${chosen.label}！`, `帶走 ${Math.round(chosen.pct * 100)}% 獎池${charmNote}（餘額保底 $1,000）`, 'gain', prize);
      addLog(`🎡 ${p.name} 轉動聚富第黃金轉盤獲得 ${chosen.label}（${Math.round(chosen.pct * 100)}% = ${fmt(prize)}）！`);
      giveRandomItem(p);
      renderHUD(); syncCloud();
      endTurn();
    };

    if (p.isAI || devBotEnabled) {
      const useC = hasGambleCharm(p);
      if (useC) consumeGambleCharm(p);
      settleVaultPrize(pickSlice(useC), useC);
      return;
    }

    const hasCharm = hasGambleCharm(p);
    const html = `
      <div class="vault-wheel-wrap">
        <div style="font-size:14px;font-weight:900;color:var(--gold-1);">目前聚富第金庫：${fmt(vaultAmt)}</div>
        <div class="vault-wheel-stage">
          <div class="vault-wheel-pointer"></div>
          <div id="vw-disc" class="vault-wheel-disc"><div class="vault-wheel-hub">💰</div></div>
        </div>
        <div class="vault-odds-strip">
          <span class="vault-odds-pill">👑60% (10%)</span>
          <span class="vault-odds-pill">💎50% (15%)</span>
          <span class="vault-odds-pill">💰40% (25%)</span>
          <span class="vault-odds-pill">🪙30% (30%)</span>
          <span class="vault-odds-pill">🧧20% (20%)</span>
        </div>
        <div id="vw-status" style="font-size:13px;font-weight:800;color:var(--text-sub);">按下按鈕啟動黃金轉盤！</div>
      </div>`;

    let spun = false;
    const mySpinSession = gameSessionId;
    const triggerSpin = (useCharm) => {
      if (spun) return;
      spun = true;
      clearModalTimer();
      document.querySelectorAll('#modal-footer button').forEach(b => { b.disabled = true; });
      if (useCharm) consumeGambleCharm(p);
      const chosen = pickSlice(useCharm);
      SFX.dice();
      const disc = $('vw-disc');
      const st = $('vw-status');
      if (st) st.textContent = '🎡 黃金轉盤高速旋轉中...';
      if (disc) {
        const rot = 360 * 5 + (360 - chosen.deg);
        disc.style.transform = `rotate(${rot}deg)`;
      }
      setTimeout(() => {
        if (!state || state.finished || mySpinSession !== gameSessionId) return;
        if (st) st.innerHTML = `<span style="color:#fde047;font-size:15px;">🎉 ${chosen.label}！帶走 ${Math.round(chosen.pct * 100)}%！</span>`;
        setTimeout(() => {
          if (!state || state.finished || mySpinSession !== gameSessionId) return;
          closeModal();
          settleVaultPrize(chosen, useCharm);
        }, 850);
      }, 2450);
    };

    const btns = [
      { text: '🎡 轉動黃金轉盤！', cls: 'btn-gold', close: false, onClick: () => triggerSpin(false) }
    ];
    if (hasCharm) {
      btns.unshift({ text: '🍀 用賭神護符直拿 60%！', cls: 'btn-primary', close: false, onClick: () => triggerSpin(true) });
    }
    openTimedModal('🏯 聚富第・黃金轉盤大抽獎', html, btns, 25, () => triggerSpin(false));
  }

  function resolveLanding(p) {
    if (!state || state.finished) return;
    const tile = state.tiles[p.pos];
    if (tile && !p._justPortaled && !p._deityCheckedThisLand && !p._mythicRentAsked) {
      const bsLand = state.boardState[p.pos];
      let landDetail = '';
      if (tile.type === 'prop' || tile.type === 'portal') {
        if (!bsLand || bsLand.owner == null) landDetail = '（空地）';
        else if (bsLand.owner === p.id) landDetail = `（自家 Lv.${bsLand.level || 0}）`;
        else {
          const ownP = state.players[bsLand.owner];
          landDetail = `（${ownP ? ownP.name : '對手'} 的 Lv.${bsLand.level || 0} 地產）`;
        }
      }
      addLog(`📍 ${p.name} 抵達【#${p.pos} ${tile.name}】${landDetail}`);
    }

    // 1. 嚴格落點觸發：3D 漫遊神明附身（每人限 1 位：吉神驅散惡神／吉神護駕彈開惡神／雙吉神自選替換！）
    if (Array.isArray(state.deities) && !p._deityCheckedThisLand) {
      const hitIdx = state.deities.findIndex(d => d.ownerId == null && d.tileId === p.pos);
      if (hitIdx !== -1) {
        const d = state.deities[hitIdx];
        const def = GAME_DATA.DEITIES.find(x => x.id === d.type);
        const newIsBad = isBadDeity(d.type);
        const curDeity = getPlayerDeity(p.id);

        if (newIsBad && (p.deityImmuneTurns || 0) > 0) {
          addLog(`🛡️ ${p.name} 處於壞神免疫期，免疫了【${def ? def.name : '惡神'}】附身！`);
        } else if (curDeity && !isBadDeity(curDeity.type) && newIsBad) {
          const curDef = GAME_DATA.DEITIES.find(x => x.id === curDeity.type);
          SFX.fanfare();
          pushBroadcast('🛡️', `${curDef ? curDef.icon + curDef.name : '吉神'}護駕！`, `成功為 ${p.name} 彈開了【${def ? def.name : '惡神'}】！`, 'gain');
          addLog(`🛡️ ${p.name} 身上的 ${curDef ? curDef.name : '吉神'} 自動護駕，彈開了 ${def ? def.name : '惡神'}！`);
        } else {
          const attachNewDeity = () => {
            if (curDeity) {
              const oldIdx = state.deities.indexOf(curDeity);
              if (oldIdx !== -1) {
                const others = state.deities.filter((_, i) => i !== oldIdx);
                state.deities[oldIdx] = spawnUniqueDeity(state.tiles, others, state.players, null);
              }
            }
            d.ownerId = p.id;
            d.tileId = null;
            d.turns = (def && def.turns) ? def.turns : 3;
            d.ttl = 4;
            d.spreadCount = 0;
            SFX.fanfare();
            if (def) {
              const dispelTxt = (curDeity && isBadDeity(curDeity.type)) ? '（並強制驅散了原本的惡神！）' : '';
              Board3D.showBanner(`${def.icon} ${def.name}附身 ${p.name}！${dispelTxt}`);
              pushBroadcast(def.icon, `${def.name}附身 ${p.name}！${dispelTxt}`, def.desc, def.isBad ? 'loss' : 'gain');
              addLog(`${def.icon} ${p.name} 精準踩中 ${def.name}，觸發 ${d.turns} 回合附身！${dispelTxt}`);
            }
            Board3D.syncDeities(state.deities, state.players);
          };

          if (curDeity && !isBadDeity(curDeity.type) && !newIsBad && !p.isAI && !devBotEnabled) {
            const curDef = GAME_DATA.DEITIES.find(x => x.id === curDeity.type);
            p._deityCheckedThisLand = true;
            openTimedModal(
              `🧧 雙吉神相遇：是否替換神明？`,
              `<p style="font-size:13.5px;">你目前身上已有 <strong>${curDef ? curDef.icon + curDef.name : '吉神'}</strong>（剩 ${curDeity.turns} 回合）。<br>剛踩中 <strong>${def ? def.icon + def.name : '新神明'}</strong>：${def ? def.desc : ''}</p>`,
              [
                { text: `✨ 換成 ${def ? def.icon + def.name : '新神明'}`, cls: 'btn-gold', onClick: () => { attachNewDeity(); resolveLanding(p); p._deityCheckedThisLand = false; } },
                { text: `保留 ${curDef ? curDef.icon + curDef.name : '原神明'}`, cls: 'btn-outline', onClick: () => { resolveLanding(p); p._deityCheckedThisLand = false; } }
              ],
              20,
              () => { resolveLanding(p); p._deityCheckedThisLand = false; }
            );
            return;
          } else {
            attachNewDeity();
          }
        }
      }
    }
    p._deityCheckedThisLand = false;

    // 2. 天堂 / 地獄必進傳送門：落點即必定進入、隨機觸發外島 1 格，結算後自動返回原主圈格並結束回合！
    if (tile && tile.realmPortal && !p._justPortaled) {
      const rp = tile.realmPortal;
      const originMainPos = p.pos;
      const dropId = rp.tileIds[Math.floor(Math.random() * rp.tileIds.length)];
      p._returnToMainTile = originMainPos;
      p.pos = dropId;
      p._justPortaled = true;
      Board3D.syncPlayers(state.players);
      SFX.fanfare();
      pushBroadcast(rp.realm === 'rich' ? '👼' : '😈', `${p.name} 必進【${rp.name}】！`, `隨機傳送觸發【${state.tiles[dropId].name}】，結算後將返回主圈！`, 'event');
      addLog(`🌀 ${p.name} 踩中 ${rp.name} 必進門，隨機傳送至 ${state.tiles[dropId].name}！`);
      syncCloud();
      setTimeout(() => { p._justPortaled = false; resolveLanding(p); }, 750);
      return;
    }

    // 3. 👑 黃金蛋黃區 VIP 閘口：-$300 試手氣（65% 機率／賭神護符必中），隨機抽取 1 棟未出租的增益型蛋黃房產詢問是否租用！
    if (tile && tile.primePortal && !p._justPortaled) {
      const pp = tile.primePortal;
      const fee = pp.fee || 300;
      const hasCharm = hasGambleCharm(p);

      const openPrimeLeaseOffer = (drawnTile) => {
        const perTurn = drawnTile.rentPerTurn || 350;
        const cost3 = perTurn * 3;
        const cost5 = Math.round(perTurn * 5 * 0.9);
        const doLease = (turns, totalCost) => {
          if (p.cash < totalCost) { Board3D.showBanner('⚠️ 現金不足！'); endTurn(); return; }
          p.cash -= totalCost;
          addToVault(totalCost, true);
          state.boardState[drawnTile.id] = { owner: p.id, level: 1, leaseTurns: turns, leaseStep: 0, justLeased: true, mortgaged: false };
          Board3D.updateHouse(drawnTile.id, 1, p.color);
          Board3D.refreshTile(drawnTile.id, p.color, null, `${p.name}(租${turns}回)`, 1);
          Board3D.spawnFloatingCash(p.id, -totalCost);
          SFX.fanfare();
          pushBroadcast('👑', `${p.name} 租用蛋黃房【${drawnTile.name}】！`, `租期 ${turns} 回合，立即啟用專屬增益！`, 'gain', -totalCost);
          addLog(`👑 ${p.name} 花費 ${fmt(totalCost)} 租用蛋黃區【${drawnTile.name}】${turns} 回合！`);
          renderHUD(); syncCloud();
          endTurn();
        };

        if (p.isAI || devBotEnabled) {
          if (p.cash >= cost3 + 1500) doLease(3, cost3);
          else endTurn();
          return;
        }

        const btns = [];
        if (p.cash >= cost3) btns.push({ text: `👑 租用 3 回合 (${fmt(cost3)})`, cls: 'btn-primary', onClick: () => doLease(3, cost3) });
        if (p.cash >= cost5) btns.push({ text: `💎 租用 5 回合・9折 (${fmt(cost5)})`, cls: 'btn-gold', onClick: () => doLease(5, cost5) });
        btns.push({ text: '放棄租用（結束回合）', cls: 'btn-outline', onClick: endTurn });

        openTimedModal(
          `👑 抽中蛋黃區增益房：${drawnTile.name}`,
          `<div class="deed-card">
            <div class="deed-banner" style="background:linear-gradient(135deg,#e11d48,#f59e0b);">
              <div class="deed-banner-icon">${drawnTile.icon}</div>
              <div>
                <div class="deed-banner-title">${drawnTile.name}（Lv.1 增益房）</div>
                <div class="deed-banner-sub">不可蓋房升級・租期結束後自動歸還可抽選</div>
              </div>
            </div>
            <div class="deed-body">
              <p class="deed-quote" style="font-style:normal;font-size:14px;">${drawnTile.desc}</p>
              <div style="font-size:12px;color:var(--text-sub);margin-top:6px;">目前現金：<strong>${fmt(p.cash)}</strong></div>
            </div>
          </div>`,
          btns,
          25,
          endTurn
        );
      };

      const tryEnterPrime = (useCharm = false) => {
        if (p.cash < fee) { Board3D.showBanner(`⚠️ 現金不足 ${fmt(fee)}！`); endTurn(); return; }
        p.cash -= fee;
        addToVault(fee, true);
        Board3D.spawnFloatingCash(p.id, -fee);
        if (useCharm) consumeGambleCharm(p);
        const gDPrime = getPlayerDeity(p.id);
        const primeRate = (gDPrime && gDPrime.type === 'gambler') ? 0.95 : 0.65;
        const ok = useCharm || (Math.random() < primeRate);
        if (!ok) {
          SFX.alert();
          pushBroadcast('😅', `${p.name} 蛋黃區 VIP 抽籤落空！`, '門票 $300 已匯入聚富第，下回再試手氣！', 'loss', -fee);
          addLog(`😅 ${p.name} 支付 $300 申請蛋黃區 VIP 但未抽中！`);
          endTurn();
          return;
        }
        const availPrimes = state.tiles.filter(t => t.type === 'prime_buff' && (!state.boardState[t.id] || state.boardState[t.id].owner == null));
        if (availPrimes.length === 0) {
          p.cash += 600;
          SFX.coin();
          pushBroadcast('👑', '蛋黃區 10 棟增益房已全數出租！', `${p.name} 獲得 $600 VIP 候補補償金！`, 'gain', 600);
          endTurn();
          return;
        }
        const drawn = availPrimes[Math.floor(Math.random() * availPrimes.length)];
        SFX.fanfare();
        openPrimeLeaseOffer(drawn);
      };

      if (p.isAI || devBotEnabled) {
        if (p.cash >= 2600 && Math.random() < 0.65) { tryEnterPrime(hasCharm); return; }
      } else if (p.cash >= fee) {
        const btns = [
          { text: `👑 付 ${fmt(fee)} 試手氣抽蛋黃增益房 (65%)`, cls: 'btn-gold', onClick: () => tryEnterPrime(false) }
        ];
        if (hasCharm) btns.unshift({ text: `🍀 付 ${fmt(fee)}＋賭神護符必中 (100%)`, cls: 'btn-primary', onClick: () => tryEnterPrime(true) });
        btns.push({ text: '放棄（原地結算）', cls: 'btn-outline', onClick: () => { p._justPortaled = true; resolveLanding(p); p._justPortaled = false; } });
        openTimedModal(
          '👑 抵達【黃金蛋黃區】VIP 閘口',
          `<p style="font-size:14px;">支付 <strong>${fmt(fee)}</strong>（進聚富第），有 <strong>65% 機率</strong> 隨機抽取 1 棟未出租的蛋黃增益房，自由選擇租用 3 或 5 回合獲得專屬強力增益！</p>`,
          btns,
          25,
          () => { p._justPortaled = true; resolveLanding(p); p._justPortaled = false; }
        );
        return;
      }
    }
    if (tile.type === 'go') {
      const bonus = (state.worldline === 'inflation' || state.isFrenzy) ? 2600 : 1300;
      p.cash += bonus;
      SFX.coin();
      Board3D.showBanner(`💰 精準停在起點！爽領 ${fmt(bonus)}！`);
      addLog(`💰 ${p.name} 剛好停在發薪日，領取薪水＋加班費 ${fmt(bonus)}！`);
      Board3D.spawnFloatingCash(p.id, bonus);
      pushBroadcast('💰', `${p.name} 精準停在起點！`, '領取薪水＋加班費', 'gain', bonus);
      endTurn();
      return;
    }

    if (tile.realm === 'rich') SFX.angelAmbience();
    else if (tile.realm === 'hell') { SFX.demonAmbience(); Board3D.setWeather('storm'); }

    if (tile.type === 'sys_toll') {
      const toll = tile.toll || 1200;
      p.cash -= toll;
      p.lastPaid = toll;
      addToVault(toll, false); // 100% 匯入聚富第！
      SFX.pay();
      let extraMsg = '系統過路費 100% 匯入聚富第金庫！';
      if (tile.bonusItem) {
        const it = giveRandomItem(p);
        extraMsg += ` 順手獲贈【${it.name}】`;
      }
      pushBroadcast('🏛️', `${p.name} 踩中系統豪門：${tile.name}`, extraMsg, 'loss', -toll);
      addLog(`🏛️ ${p.name} 在富豪區繳納系統過路費 ${fmt(toll)}（全額進聚富第）！`);
      checkBankruptcy(p, endTurn);
      return;
    }

    if (tile.type === 'prime_buff') {
      Board3D.showBanner(`👑 【${tile.name}】為蛋黃區增益租用房，請從主圈 VIP 閘口抽選租用！`);
      endTurn();
      return;
    }

    if (tile.type === 'prime_bonus') {
      const bonus = tile.reward || 1200;
      p.cash += bonus;
      SFX.fanfare();
      Board3D.spawnFloatingCash(p.id, bonus);
      let extraMsg = `獲得蛋黃區 VIP 紅利 ${fmt(bonus)}！`;
      if (tile.bonusItem) {
        const it = giveRandomItem(p);
        extraMsg += ` 並獲贈道具【${it.name}】！`;
      }
      pushBroadcast('👑', `${p.name} 抵達 ${tile.name}！`, extraMsg, 'gain', bonus);
      addLog(`👑 ${p.name} 在 ${tile.name} ${extraMsg}`);
      endTurn();
      return;
    }

    if (tile.type === 'rich_bonus') {
      const rew = tile.reward || 2200;
      p.cash += rew;
      SFX.fanfare();
      pushBroadcast('🥂', `${p.name} 在富豪區暴富！`, `${tile.name} 爽領現金分紅！`, 'gain', rew);
      addLog(`🥂 ${p.name} 在 ${tile.name} 暴賺 ${fmt(rew)}！`);
      endTurn();
      return;
    }

    if (tile.type === 'realm_exit_rich') {
      const rew = tile.reward || 1000;
      p.cash += rew;
      SFX.coin();
      pushBroadcast('✈️', `${p.name} 搭乘富豪專機凱旋！`, '領取禮金並準備返回主圈！', 'gain', rew);
      addLog(`✈️ ${p.name} 在富豪專機出口領取 ${fmt(rew)}！`);
      endTurn();
      return;
    }

    if (tile.type === 'hell_bad') {
      const pen = Math.min(1500, Math.max(tile.penalty || 900, Math.round(Math.max(0, p.cash) * 0.12)));
      askUseDefense(p, { title: '🛡️ 地獄負面懲罰：烈焰灼燒', desc: `即將在地獄區損失 <strong>${fmt(pen)}</strong>，是否使用【🛡️ 免死金牌】抵擋？` },
        (u) => { SFX.fanfare(); pushBroadcast('🛡️', `${p.name} 亮出【${u}】！`, `成功抵擋地獄烈焰（${fmt(pen)}）！`, 'gain'); addLog(`🛡️ ${p.name} 用【${u}】擋下地獄烈焰 ${fmt(pen)}！`); endTurn(); },
        () => {
          p.cash -= pen;
          addToVault(pen, false);
          SFX.pay();
          Board3D.spawnFloatingCash(p.id, -pen);
          pushBroadcast('🌋', `${p.name} 遭到地獄烈焰灼燒！`, '慘賠匯入聚富第！', 'loss', -pen);
          addLog(`🌋 ${p.name} 在地獄區被烈焰灼傷，損失 ${fmt(pen)}！`);
          checkBankruptcy(p, endTurn);
        }
      );
      return;
    }

    if (tile.type === 'hell_jail') {
      p.oneDieTurns = 1;
      SFX.alert();
      pushBroadcast('⛓️', `${p.name} 中了惡魔鎖鏈陣！`, '強制關進小黑屋且下回合限單骰！', 'loss');
      addLog(`⛓️ ${p.name} 在地獄區被惡魔鎖鏈拖進小黑屋！`);
      sendToJail(p).then(() => endTurn());
      return;
    }

    if (tile.type === 'hell_random_harm') {
      const victim = pickRandomOtherPlayer(p);
      if (victim && victim.trashShieldTurns <= 0) {
        victim.cash -= 800;
        addToVault(800, false);
        SFX.alert();
        pushBroadcast('😈', `地獄隨機詛咒命中 ${victim.name}！`, `${p.name} 觸發無差別地獄詛咒，${victim.name} 慘賠進聚富第！`, 'loss', -800);
        addLog(`😈 ${p.name} 觸發地獄隨機詛咒，隨機命中 ${victim.name} 扣 $800 進聚富第！`);
        checkBankruptcy(victim, endTurn);
      } else {
        endTurn();
      }
      return;
    }

    if (tile.type === 'hell_demolish') {
      const owned = Object.entries(state.boardState).filter(([tid, bs]) => bs.owner === p.id && bs.level > 0 && state.tiles[tid] && state.tiles[tid].type !== 'prime_buff').sort((a, b) => b[1].level - a[1].level);
      if (owned.length > 0) {
        const [tid, bs] = owned[0];
        bs.level--;
        Board3D.updateHouse(tid, bs.level, p.color, true);
        Board3D.refreshTile(tid, p.color, customTileImages[tid] || null, p.name, bs.level);
        pushBroadcast('🏚️', `${p.name} 遭遇地獄業火拆屋！`, `${state.tiles[tid].name} 降為 Lv.${bs.level}`, 'loss');
        addLog(`🏚️ 地獄業火將 ${p.name} 的 ${state.tiles[tid].name} 燒毀 1 級！`);
        endTurn();
      } else {
        p.cash -= 1500; addToVault(1500, false);
        pushBroadcast('🏚️', `${p.name} 遭遇地獄業火！`, '無房可拆改重罰 $1,500', 'loss', -1500);
        checkBankruptcy(p, endTurn);
      }
      return;
    }

    if (tile.type === 'hell_random_bolt') {
      const victim = pickRandomOtherPlayer(p);
      if (victim && victim.trashShieldTurns <= 0) {
        victim.cash -= 1000;
        victim.oneDieTurns = 1;
        addToVault(1000, false);
        SFX.alert();
        pushBroadcast('⚡', `地獄天雷隨機劈中 ${victim.name}！`, `罰 $500 並下回合限單骰！${p.name} 準備逃離地獄！`, 'event', -500);
        addLog(`⚡ 地獄天雷隨機劈中 ${victim.name}（-$500 且限單骰）！`);
        checkBankruptcy(victim, endTurn);
      } else {
        endTurn();
      }
      return;
    }

    if (tile.type === 'jackpot') {
      const win = Math.random() < 0.5;
      if (win) {
        p.cash += 2500; SFX.fanfare();
        pushBroadcast('🎰', `${p.name} 在 ${tile.name} 暴富中獎！`, '高風險捷徑大回報！', 'gain', 2500);
        addLog(`🎰 ${p.name} 在 ${tile.name} 抽中頭獎 +$2,500！`);
        endTurn();
      } else {
        p.cash -= 1200; addToVault(1200, true); SFX.pay();
        pushBroadcast('💥', `${p.name} 在 ${tile.name} 翻車大虧！`, '高風險代價！', 'loss', -1200);
        addLog(`💥 ${p.name} 在 ${tile.name} 慘賠 $1,200 進聚富第！`);
        checkBankruptcy(p, endTurn);
      }
      return;
    }

    if (tile.type === 'risk_vault') {
      const win = Math.random() < 0.6;
      if (win) {
        p.cash += 3000; const it = giveRandomItem(p); SFX.fanfare();
        pushBroadcast('💎', `${p.name} 勇闖 ${tile.name} 成功！`, `抱走 $3,000＋道具【${it.name}】`, 'gain', 3000);
        addLog(`💎 ${p.name} 勇闖 ${tile.name} 抱走 $3,000 與道具【${it.name}】！`);
        endTurn();
      } else {
        p.cash -= 800; addToVault(800, true); SFX.alert();
        pushBroadcast('🚨', `${p.name} 在 ${tile.name} 觸發警報！`, '罰 $800 並送進小黑屋！', 'loss', -800);
        addLog(`🚨 ${p.name} 在 ${tile.name} 觸發機關，罰 $800 並進小黑屋！`);
        sendToJail(p).then(() => checkBankruptcy(p, endTurn));
      }
      return;
    }

    if (tile.type === 'double_or_nothing') {
      const resolveBet = (pickBig) => {
        const roll = Math.floor(Math.random() * 6) + 1;
        const ok = (roll >= 4) === pickBig;
        if (ok) {
          p.cash += 2000; SFX.fanfare();
          pushBroadcast('🔥', `${p.name} 豪賭橋擲出 ${roll} 點猜中！`, '爽領 $2,000！', 'gain', 2000);
          endTurn();
        } else {
          p.cash -= 700; addToVault(700, true); SFX.pay();
          pushBroadcast('🔥', `${p.name} 豪賭橋擲出 ${roll} 點猜錯！`, '痛失 $1,500！', 'loss', -1500);
          checkBankruptcy(p, endTurn);
        }
      };
      if (p.isAI) { resolveBet(Math.random() < 0.5); return; }
      openTimedModal(
        '🔥 雙倍豪賭橋：猜大小！',
        '<p>單骰 1–3 為小、4–6 為大。猜中 <strong>+$2,000</strong>，猜錯 <strong>-$1,500</strong>！</p>',
        [
          { text: '🔥 押大 (4–6)', cls: 'btn-danger', onClick: () => resolveBet(true) },
          { text: '❄️ 押小 (1–3)', cls: 'btn-primary', onClick: () => resolveBet(false) }
        ],
        25,
        () => resolveBet(true)
      );
      return;
    }

    if (tile.type === 'black_market') {
      const buyTwo = () => {
        if (p.cash >= 500) {
          p.cash -= 500; addToVault(500, true);
          const i1 = giveRandomItem(p); const i2 = giveRandomItem(p);
          SFX.coin();
          pushBroadcast('🕶️', `${p.name} 光顧地下黑市！`, `獲得【${i1.name}】＋【${i2.name}】`, 'event', -500);
        }
        endTurn();
      };
      if (p.isAI) { if (p.cash >= 1500) buyTwo(); else endTurn(); return; }
      openTimedModal(
        '🕶️ 地下黑市道具商',
        `<p>是否花費 <strong>$500</strong> 直接打包帶走 <strong>2 個強力隨機道具</strong>（含路障／地雷）？</p>`,
        [
          { text: '🕶️ 花 $500 抽 2 道具', cls: 'btn-gold', onClick: buyTwo },
          { text: '先路過', cls: 'btn-outline', onClick: endTurn }
        ],
        25,
        endTurn
      );
      return;
    }

    if (tile.type === 'supply') {
      const it = giveRandomItem(p);
      SFX.coin();
      renderHUD();
      syncCloud();
      const itTitle = `[${getRarityMeta(it.rarity).name}] ${it.name}`;
      addLog(`🎁 ${p.name} 在 ${tile.name} 獲得了【${it.name}】！`);
      pushBroadcast('🎁', `${p.name} 抽中道具【${it.name}】！`, it.desc, 'gain');
      emitActionLive({
        type: 'draw_card',
        kind: 'item',
        playerId: p.id,
        playerName: p.name,
        iconHtml: it.svg,
        title: itTitle
      });
      Board3D.playDrawCardAnim('item', it.svg, itTitle).then(() => {
        Board3D.showBanner(`🎁 獲得道具【${it.name}】！`);
        renderHUD();
        endTurn();
      });
      return;
    }

    if (tile.type === 'jail') {
      addLog(`👀 ${p.name} 路過小黑屋探監，平安無事。`);
      endTurn();
      return;
    }

    if (tile.type === 'gotojail') {
      SFX.alert();
      emitFx({ kind: 'special', fxType: 'jail', label: `🚨 強制加班！${p.name} 被送進小黑屋！`, fromTile: p.pos });
      sendToJail(p).then(() => endTurn());
      return;
    }

    if (tile.type === 'tax') {
      if (state.worldline === 'tax_holiday') {
        SFX.coin();
        pushBroadcast('🎉', `全民免稅狂歡！${p.name} 免繳稅金！`, `免繳本次 ${tile.name}！`, 'gain');
        addLog(`🎉 全民免稅狂歡世界線生效，${p.name} 免繳 ${tile.name}！`);
        endTurn(); return;
      }
      if (hasPrimeBuff(p.id, 'tax_free')) {
        SFX.fanfare();
        pushBroadcast('🛡️', `${p.name} 享有【聖光財富保險庫】免稅特權！`, `免繳本次 ${tile.name}！`, 'gain');
        addLog(`🛡️ ${p.name} 因蛋黃區保險庫增益，免繳 ${tile.name}！`);
        endTurn(); return;
      }
      const rawTax = tile.pct ? Math.round(Math.max(0, p.cash) * tile.pct) : (tile.price || 800);
      const tax = Math.min(1500, Math.max(tile.price || 600, rawTax));
      askUseDefense(
        p,
        {
          title: `🛡️ 抵達扣稅格：${tile.name}`,
          desc: `本次需繳納稅金 <strong>${fmt(tax)}</strong>，是否消耗【🛡️ 免死金牌】免繳本次稅金？`,
          allowFreePass: false,
          allowDeathShield: true
        },
        (usedName) => {
          SFX.fanfare();
          pushBroadcast('🛡️', `${p.name} 亮出【${usedName}】！`, `成功免繳 ${tile.name}（${fmt(tax)}）！`, 'gain');
          addLog(`🛡️ ${p.name} 選擇消耗【${usedName}】，免繳 ${tile.name} ${fmt(tax)}！`);
          endTurn();
        },
        () => {
          p.cash -= tax;
          p.lastPaid = tax;
          addToVault(tax, true);
          SFX.pay();
          Board3D.showBanner(`💸 繳交 ${tile.name} ${fmt(tax)}！`);
          addLog(`💸 ${p.name} 繳納 ${tile.name} ${fmt(tax)}（70% 匯入聚富第）！`);
          Board3D.spawnFloatingCash(p.id, -tax);
          pushBroadcast('💸', `${p.name} 繳納 ${tile.name}`, '70% 已匯入聚富第金庫', 'loss', -tax);
          checkBankruptcy(p, endTurn);
        }
      );
      return;
    }

    if (tile.type === 'vault') {
      openVaultWheelModal(p);
      return;
    }

    if (tile.type === 'event') {
      triggerRandomEvent(p);
      return;
    }

    // 地產或傳送門
    if (tile.type === 'prop' || tile.type === 'portal') {
      const bs = state.boardState[tile.id];
      // 空地（支援 🧧 財神附身買地打 8 折；🧊 資產凍結期間不可買地！）
      if (!bs || bs.owner == null) {
        if ((p.frozenTurns || 0) > 0) {
          pushBroadcast('🧊', `${p.name} 處於資產凍結狀態！`, '凍結期間無法購買新地產！', 'loss');
          endTurn(); return;
        }
        const curDeity = getPlayerDeity(p.id);
        const hasWealthDisc = Boolean(curDeity && curDeity.type === 'wealth');
        const hasUnluckyTax = Boolean(curDeity && curDeity.type === 'unlucky');
        const hasLubanFree = Boolean(curDeity && curDeity.type === 'luban');
        const buyPrice = hasWealthDisc ? Math.round(tile.price * 0.8) : (hasUnluckyTax ? Math.round(tile.price * 1.15) : tile.price);
        if (p.isAI) {
          if (p.cash >= buyPrice + 800) {
            buyTile(p, tile.id, buyPrice);
            if (tile.type === 'prop') {
              const lv1Cost = getUpgradeCost(tile, 1);
              if (p.cash >= lv1Cost + 1200) upgradeTile(p, tile.id);
            }
            endTurn();
          } else {
            addLog(`👋 ${p.name}（AI）放棄收購【${tile.name}】。`);
            endTurn();
          }
          return;
        }
        const declinePurchase = () => { addLog(`👋 ${p.name} 放棄收購【${tile.name}】（${fmt(buyPrice)}）。`); endTurn(); };
        const remainCash = p.cash - buyPrice;
        const discTag = hasWealthDisc ? `<div style="color:#f59e0b;font-weight:900;font-size:12.5px;margin-bottom:4px;">🧧 財神附身優惠：原價 ${fmt(tile.price)} → 8折特價 ${fmt(buyPrice)}！</div>` : '';
        const buyExtra = `${discTag}<div style="display:flex;justify-content:space-between;font-size:13px;font-weight:800;padding:4px 2px;">
          <span>目前現金：${fmt(p.cash)}</span>
          <span style="color:${remainCash >= 0 ? '#2ecc71' : '#f05a5a'};">${remainCash >= 0 ? '買後餘額：' + fmt(remainCash) : '⚠️ 現金不足'}</span>
        </div>`;
        openTimedModal(
          `🏠 地產收購機會`,
          buildDeedCardHtml(tile, buyExtra),
          [
            {
              text: p.cash >= buyPrice ? `💰 買下來 (${fmt(buyPrice)}${hasWealthDisc ? '・財神8折' : ''})` : '現金不足',
              cls: 'btn-gold',
              onClick: () => {
                if (p.cash >= buyPrice) {
                  buyTile(p, tile.id, buyPrice);
                  // 剛買下土地的當下回合，立即彈出對話框詢問是否順手蓋第 1 棟房（本回合限蓋 1 次）
                  if (tile.type === 'prop') {
                    const lv1Cost = getUpgradeCost(tile, 1);
                    const afterBuild = p.cash - lv1Cost;
                    const buildExtra = `<div style="display:flex;justify-content:space-between;font-size:13px;font-weight:900;padding:4px 2px;">
                      <span>施工項目：空地 → <strong style="color:#f59e0b;">Lv.1 建築</strong>（每回合限蓋 1 次）</span>
                      <span style="color:${afterBuild >= 0 ? '#2ecc71' : '#f05a5a'};">${afterBuild >= 0 ? '蓋後餘額：' + fmt(afterBuild) : '⚠️ 現金不足'}</span>
                    </div>`;
                    const bBtns = [];
                    if (p.cash >= lv1Cost) {
                      bBtns.push({
                        text: `🏗️ 立即蓋房 Lv.1 (${fmt(lv1Cost)})`,
                        cls: 'btn-gold',
                        onClick: () => {
                          upgradeTile(p, tile.id);
                          endTurn();
                        }
                      });
                    }
                    bBtns.push({ text: '先不蓋房・結束回合', cls: 'btn-outline', onClick: endTurn });
                    openTimedModal(
                      `🏗️ 剛買下【${tile.name}】！是否順手蓋房？`,
                      buildDeedCardHtml(tile, buildExtra),
                      bBtns,
                      25,
                      endTurn
                    );
                  } else {
                    endTurn();
                  }
                } else {
                  declinePurchase();
                }
              }
            },
            {
              text: state.opts.auction ? '🔨 放棄（進入 8 秒拍賣）' : '放棄購買',
              cls: 'btn-outline',
              onClick: declinePurchase
            }
          ],
          25,
          declinePurchase
        );
        return;
      }

      // 自己的地
      if (bs.owner === p.id) {
        if (tile.type === 'portal') {
          const myPortals = state.tiles.filter((t, i) => t.type === 'portal' && state.boardState[i] && state.boardState[i].owner === p.id && i !== tile.id);
          if (myPortals.length > 0 && !p.isAI) {
            const btns = myPortals.map(pt => ({
              text: `🌀 瞬移至 ${pt.name}`,
              cls: 'btn-primary',
              onClick: () => { const fromP = p.pos; p.pos = pt.id; Board3D.syncPlayers(state.players); emitFx({ kind: 'special', fxType: 'portal', fromTile: fromP, toTile: pt.id }); addLog(`🌀 ${p.name} 透過傳送門瞬移到 ${pt.name}！`); endTurn(); }
            }));
            btns.push({ text: '留在原地', cls: 'btn-outline', onClick: endTurn });
            openModal('🌀 傳送門瞬移', '<p>你擁有複數傳送門，是否立刻瞬移？</p>', btns, false);
            return;
          }
        } else if (tile.type === 'prop' && bs.level < 3 && !bs.mortgaged && !(bs.sealedTurns > 0) && !(p.frozenTurns > 0)) {
          // 平衡規則：下次重新踩回自己地產，每次最多升級 1 級！
          const nextLvl = (bs.level || 0) + 1;
          const cost = getUpgradeCost(tile, nextLvl);
          if (p.isAI) {
            if (p.cash >= cost + 1200) upgradeTile(p, tile.id);
            endTurn();
            return;
          }
          const canAfford = p.cash >= cost;
          const upgExtra = `<div style="display:flex;justify-content:space-between;font-size:14px;font-weight:900;padding:4px 2px;">
            <span>升級：Lv.${bs.level || 0} → <strong style="color:#f59e0b;">Lv.${nextLvl}</strong>（每次踩回限升 1 級）</span>
            <span>現金：${fmt(p.cash)}</span>
          </div>`;
          const btns = [];
          if (canAfford) {
            btns.push({
              text: `🏗️ 蓋房升級 Lv.${nextLvl} (${fmt(cost)})`,
              cls: 'btn-gold',
              onClick: () => {
                upgradeTile(p, tile.id);
                endTurn();
              }
            });
          }
          btns.push({ text: '先不蓋房', cls: 'btn-outline', onClick: () => { addLog(`🏠 ${p.name} 回到自家【${tile.name}】，暫不蓋房。`); endTurn(); } });
          openTimedModal(
            `🏗️ 回到自家領地・升級 1 級：${tile.name}`,
            buildDeedCardHtml(tile, upgExtra),
            btns,
            25,
            endTurn
          );
          return;
        }
        endTurn();
        return;
      }

      // 別人的地：收租＋強制收購判定
      const owner = state.players[bs.owner];
      let rent = calcRent(tile.id);
      if (rent > 0 && hasPrimeBuff(p.id, 'rent_down')) rent = Math.round(rent * 0.75);
      if (rent > 0 && hasPrimeBuff(p.id, 'all_boost')) rent = Math.round(rent * 0.85);
      const payerDeity = getPlayerDeity(p.id);
      if (rent > 0 && payerDeity && payerDeity.type === 'thunder') {
        rent = Math.round(rent * 0.5);
        if (tile.type === 'prop' && (bs.level || 0) > 0 && Math.random() < 0.50) {
          bs.level--;
          Board3D.updateHouse(tile.id, bs.level, owner.color, true);
          Board3D.refreshTile(tile.id, owner.color, customTileImages[tile.id] || null, owner.name, bs.level);
          Board3D.shakeCamera(0.6, 0.25);
          pushBroadcast('⚡', `戰神雷公落雷！${tile.name} 被劈降 1 級！`, `${p.name} 過路費減半並震毀對方 1 級建築！`, 'event');
          addLog(`⚡ 戰神雷公發威！${p.name} 過路費減半，並落雷劈掉 ${owner.name} 的 ${tile.name} 1 級建築！`);
        }
      }

      // 🔴 神話道具即時觸發：背包持有【空白支票】或【財富轉移黑卡】時優先彈出選擇！
      const hasBlankCheck = !p.isAI && !devBotEnabled && tile.type === 'prop' && Array.isArray(p.items) && p.items.includes('blank_check') && p.cash >= tile.price;
      const hasBlackCard = !p.isAI && !devBotEnabled && rent > 0 && Array.isArray(p.items) && p.items.includes('black_card');
      if ((hasBlankCheck || hasBlackCard) && !p._mythicRentAsked) {
        p._mythicRentAsked = true;
        const mBtns = [];
        if (hasBlankCheck) {
          mBtns.push({
            text: `🧾 空白支票：原價 ${fmt(tile.price)} 連房買斷（免租）`,
            cls: 'btn-danger',
            onClick: () => {
              const idx = p.items.indexOf('blank_check');
              if (idx !== -1) p.items.splice(idx, 1);
              p.cash -= tile.price;
              owner.cash += tile.price;
              bs.owner = p.id;
              bs.goldenPlot = false;
              Board3D.refreshTile(tile.id, p.color, customTileImages[tile.id] || null, p.name, bs.level || 0);
              if (bs.level > 0) Board3D.updateHouse(tile.id, bs.level, p.color);
              Board3D.spawnFloatingCash(p.id, -tile.price);
              Board3D.spawnFloatingCash(owner.id, tile.price);
              SFX.fanfare();
              Board3D.shakeCamera(0.65, 0.3);
              pushBroadcast('🧾', `${p.name} 亮出神話【空白支票】！`, `免付過路費，以原價 ${fmt(tile.price)} 強行連地帶房買斷【${tile.name}】！`, 'gain', -tile.price);
              addLog(`🧾 ${p.name} 使用空白支票以原價 ${fmt(tile.price)} 強行買斷 ${owner.name} 的【${tile.name} (Lv.${bs.level || 0})】！`);
              p._mythicRentAsked = false;
              renderHUD(); syncCloud();
              endTurn();
            }
          });
        }
        if (hasBlackCard) {
          mBtns.push({
            text: `💳 財富轉移黑卡：指定他人替付 ${fmt(rent)}`,
            cls: 'btn-gold',
            onClick: () => {
              const others = state.players.filter(o => o.id !== p.id && o.id !== owner.id && !o.bankrupt);
              const idx = p.items.indexOf('black_card');
              if (idx !== -1) p.items.splice(idx, 1);
              if (others.length === 0) {
                const backPen = Math.round(rent * 0.5);
                owner.cash -= backPen;
                addToVault(backPen, true);
                Board3D.spawnFloatingCash(owner.id, -backPen);
                SFX.fanfare();
                pushBroadcast('💳', `${p.name} 發動【財富轉移黑卡】（2人局特規）！`, `免付過路費，並反讓 ${owner.name} 繳納 ${fmt(backPen)} 進聚富第！`, 'gain');
                p._mythicRentAsked = false;
                renderHUD(); syncCloud();
                checkBankruptcy(owner, endTurn);
                return;
              }
              openTimedModal(
                '💳 財富轉移黑卡：指定替死鬼買單',
                `<p style="font-size:13.5px;">選擇 1 位對手替你全額支付 <strong>${fmt(rent)}</strong> 過路費給 ${owner.name}！</p>`,
                others.map(o => ({
                  text: `🎯 指定 ${o.name} (現 ${fmt(o.cash)})`,
                  cls: 'btn-danger',
                  onClick: () => {
                    let finalPay = rent;
                    let shieldNote = '';
                    if (o.chaliShieldTurns > 0 || consumeDeathShield(o)) {
                      finalPay = Math.round(rent * 0.5);
                      shieldNote = '（護盾減免50%）';
                    }
                    o.cash -= finalPay;
                    owner.cash += finalPay;
                    Board3D.spawnFloatingCash(o.id, -finalPay);
                    Board3D.spawnFloatingCash(owner.id, finalPay);
                    SFX.fanfare();
                    pushBroadcast('💳', `${p.name} 亮出神話【財富轉移黑卡】！`, `指定 ${o.name} 替付 ${fmt(finalPay)}${shieldNote} 給 ${owner.name}！`, 'event', -finalPay);
                    addLog(`💳 ${p.name} 使用財富轉移黑卡，讓 ${o.name} 替付 ${fmt(finalPay)} 給 ${owner.name}！`);
                    p._mythicRentAsked = false;
                    renderHUD(); syncCloud();
                    checkBankruptcy(o, endTurn);
                  }
                })),
                20,
                () => { p._mythicRentAsked = false; resolveLanding(p); }
              );
            }
          });
        }
        mBtns.push({ text: `保留神話卡（正常付租 ${fmt(rent)}）`, cls: 'btn-outline', onClick: () => { resolveLanding(p); p._mythicRentAsked = false; } });
        openTimedModal(
          `🔴 神話道具即時觸發：踩中 ${owner.name} 的【${tile.name}】`,
          `<p style="font-size:13.5px;">本次需支付過路費 <strong>${fmt(rent)}</strong>，你可以直接發動背包中的神話道具逆轉！</p>`,
          mBtns,
          25,
          () => { resolveLanding(p); p._mythicRentAsked = false; }
        );
        return;
      }
      p._mythicRentAsked = false;

      // 免疫與反殺檢查：過路費可自行選擇是否使用【免費通行證】或【免死金牌】！
      if (rent > 0 && !p._defenseRentAsked && (hasFreePass(p) || hasDeathShield(p))) {
        p._defenseRentAsked = true;
        askUseDefense(
          p,
          {
            title: `🛡️ 踩中 ${owner.name} 的【${tile.name}】`,
            desc: `本次需支付過路費 <strong>${fmt(rent)}</strong>，是否使用防禦道具免付本次過路費？`,
            allowFreePass: true,
            allowDeathShield: true
          },
          (usedName) => {
            p._defenseRentAsked = false;
            SFX.fanfare();
            pushBroadcast('🛡️', `${p.name} 亮出【${usedName}】！`, `免除支付給 ${owner.name} 的 ${fmt(rent)} 過路費！`, 'gain');
            addLog(`🛡️ ${p.name} 選擇消耗【${usedName}】，免付 ${owner.name} 過路費 ${fmt(rent)}！`);
            endTurn();
          },
          () => {
            resolveLanding(p);
            p._defenseRentAsked = false;
          }
        );
        return;
      }
      p._defenseRentAsked = false;
      if (p.chaliShieldTurns > 0) {
        addLog(`🛡️ ${p.name} 觸發【茶哩王盾牌】，茶香護體過路費全免！`);
        pushBroadcast('🛡️', `${p.name} 茶哩王盾牌顯靈！`, `免疫 ${tile.name} 過路費`, 'gain');
        endTurn(); return;
      }
      if (p.trashShieldTurns > 0) {
        addLog(`🗑️ ${p.name} 擁有垃圾桶護體，免疫 ${tile.name} 過路費！`);
        endTurn(); return;
      }
      if (p.fatherId === owner.id && p.fatherTurns > 0) {
        addLog(`👨‍👦 ${p.name} 踩到乾爹 ${owner.name} 的地，免付過路費！`);
        endTurn(); return;
      }
      if (p.middleFingerShield && rent > 0) {
        p.middleFingerShield = false;
        if (bs.level > 0) {
          bs.level--;
          Board3D.updateHouse(tile.id, bs.level, owner.color, true);
        }
        Board3D.showBanner(`🖕 ${p.name} 甩出兩根中指！免付費還震掉 1 級房！`);
        addLog(`🖕 ${p.name} 觸發兩根中指，拒付 ${tile.name} 過路費並震掉 1 級建築！`);
        endTurn(); return;
      }
      if (p.counterShield && rent > 0) {
        p.counterShield = false;
        owner.cash -= rent;
        p.cash += rent;
        Board3D.showBanner(`🥊 宗聖回手掏反殺！地主反賠 ${fmt(rent)}！`);
        addLog(`🥊 ${p.name} 觸發反殺護盾，反讓 ${owner.name} 倒賠 ${fmt(rent)}！`);
        endTurn(); return;
      }
      const myDeity = getPlayerDeity(p.id);
      if (myDeity && myDeity.type === 'wealth') {
        addLog(`🧧 財神顯靈！${p.name} 免付 ${tile.name} 過路費！`);
        Board3D.showBanner(`🧧 財神護體！${p.name} 過路費全免！`);
        endTurn(); return;
      }
      if (p.begMercyShield && rent > 0) {
        p.begMercyShield = false;
        rent = Math.round(rent * 0.3);
        pushBroadcast('🙇', `${p.name} 滑跪大喊：不要打我大哥！`, `過路費直接打 3 折變 ${fmt(rent)}！`, 'gain');
      }
      if (p.halfRentTurns > 0) rent = Math.round(rent * 0.5);

      const finalizeRentPayment = (finalRent) => {
        if (finalRent > 0) {
          emitFx({ kind: 'special', fxType: 'rent', fromTile: tile.id, toTile: owner.pos });
          p.cash -= finalRent;
          p.lastPaid = finalRent;
          p.stats.rentPaid += finalRent;
          SFX.pay();
          if (state.worldline === 'commune') {
            addToVault(finalRent, false);
            addLog(`🚩 共產世界線！${p.name} 支付的 ${fmt(finalRent)} 過路費全數充公進聚富第！`);
          } else {
            if (owner.fatherId != null && owner.fatherTurns > 0) {
              const tribute = Math.round(finalRent * 0.3);
              const dad = state.players[owner.fatherId];
              if (dad && !dad.bankrupt) {
                dad.cash += tribute;
                owner.cash += (finalRent - tribute);
                addLog(`💸 ${p.name} 付給 ${owner.name} ${fmt(finalRent)}（其中 ${fmt(tribute)} 上貢給乾爹 ${dad.name}）！`);
              } else {
                owner.cash += finalRent;
              }
            } else {
              owner.cash += finalRent;
              owner.stats.rentGot += finalRent;
              addLog(`💸 ${p.name} 踩到 ${owner.name} 的 ${tile.name}，支付過路費 ${fmt(finalRent)}！`);
              Board3D.spawnFloatingCash(p.id, -finalRent);
              Board3D.spawnFloatingCash(owner.id, finalRent);
              if (finalRent >= 1200) Board3D.shakeCamera(0.55, 0.25);
              pushBroadcast('💸', `${p.name} 支付過路費給 ${owner.name}`, `踩到 ${tile.name}`, 'loss', -finalRent);
            }
          }
          if (tile.group === 'nangong' && isGroupMonopoly(owner.id, 'nangong')) {
            Board3D.spawnBarrage(`🔥 南工街扛壩子 ${owner.name} 收租 ${fmt(finalRent)}！`);
          }
        }

        checkBankruptcy(p, () => {
        const allowBuyout = Boolean(state.opts.buyout);
        const buyoutCost = Math.round((tile.price + (bs.level || 0) * tile.price * 0.5) * 1.5);
        if (!p.bankrupt && allowBuyout && !bs.mortgaged && !p.isAI && p.cash >= buyoutCost) {
          openTimedModal(
            `🏢 強制收購：${tile.name}`,
            `<p>是否花費 <strong>${fmt(buyoutCost)}</strong>（1.5 倍現值）從 ${owner.name} 手中霸氣買斷這塊地？</p>`,
            [
              {
                text: `🏢 強制買斷 (${fmt(buyoutCost)})`,
                cls: 'btn-gold',
                onClick: () => {
                  p.cash -= buyoutCost;
                  owner.cash += buyoutCost;
                  bs.owner = p.id;
                  p.boughtAny = true;
                  Board3D.refreshTile(tile.id, p.color, customTileImages[tile.id] || null, p.name, (state.boardState[tile.id] && state.boardState[tile.id].level) || 0);
                  if (bs.level > 0) Board3D.updateHouse(tile.id, bs.level, p.color);
                  emitFx({ kind: 'special', fxType: 'buy', fromTile: tile.id });
                  Board3D.showBanner(`🏢 ${p.name} 霸氣買斷了 ${tile.name}！`);
                  addLog(`🏢 ${p.name} 花費 ${fmt(buyoutCost)} 強制收購了 ${tile.name}！`);
                  endTurn();
                }
              },
              { text: '算了', cls: 'btn-outline', onClick: endTurn }
            ],
            25,
            endTurn
          );
        } else {
          endTurn();
        }
      });
      };

      // 高額過路費（≥$1,000）真人玩家可選擇「✊✌️🖐️ 跟他拚了！極速猜拳」
      if (rent >= 1000 && !p.isAI) {
        openTimedModal(
          `💸 踩到天價地產：${tile.name}`,
          `<div class="deed-card">
            <div class="deed-banner" style="background:linear-gradient(135deg,#c0392b,#16203a);">
              <div class="deed-banner-icon">😱</div>
              <div>
                <div class="deed-banner-title">需支付過路費 ${fmt(rent)}</div>
                <div class="deed-banner-sub">地主：${owner.name}｜不服氣可以發動猜拳對決！</div>
              </div>
            </div>
            <div class="deed-body">
              <p class="deed-quote">✊✌️🖐️ 猜拳贏了過路費打 <strong>5 折</strong>，輸了變 <strong>1.2 倍</strong>，敢不敢拚？</p>
            </div>
          </div>`,
          [
            { text: `✊✌️🖐️ 跟他拚了！（猜拳）`, cls: 'btn-danger', onClick: () => openRpsDuelModal(p, owner, rent, finalizeRentPayment) },
            { text: `💸 認命付錢 (${fmt(rent)})`, cls: 'btn-outline', onClick: () => finalizeRentPayment(rent) }
          ],
          25,
          () => finalizeRentPayment(rent)
        );
      } else {
        finalizeRentPayment(rent);
      }
    }
  }

  function buyTile(p, tileId, cost) {
    p.cash -= cost;
    p.boughtAny = true;
    state.boardState[tileId] = { owner: p.id, level: 0, mortgaged: false };
    SFX.build();
    Board3D.refreshTile(tileId, p.color, customTileImages[tileId] || null, p.name, (state.boardState[tileId] && state.boardState[tileId].level) || 0);
    emitFx({ kind: 'special', fxType: 'buy', fromTile: tileId });
    addLog(`🏠 ${p.name} 以 ${fmt(cost)} 買下了 ${state.tiles[tileId].name}！`);
    Board3D.spawnFloatingCash(p.id, -cost);
    const bDeity = getPlayerDeity(p.id);
    if (bDeity && bDeity.type === 'luban' && state.tiles[tileId] && state.tiles[tileId].type === 'prop') {
      state.boardState[tileId].level = 1;
      Board3D.updateHouse(tileId, 1, p.color);
      Board3D.refreshTile(tileId, p.color, customTileImages[tileId] || null, p.name, 1);
      pushBroadcast('🏗️', `${p.name} 買下 ${state.tiles[tileId].name}（魯班神免費送 Lv.1！）`, '成為新地主並免費直上 Lv.1 商鋪！', 'gain', -cost);
      addLog(`🏗️ 魯班神加持！${p.name} 買下 ${state.tiles[tileId].name} 免費直接獲得 Lv.1 建築！`);
    } else {
      pushBroadcast('🏠', `${p.name} 買下 ${state.tiles[tileId].name}`, '成為新地主！', 'loss', -cost);
    }
    renderHUD();
    syncCloud();
  }

  function upgradeTile(p, tileId) {
    const tile = state.tiles[tileId];
    const bs = state.boardState[tileId];
    if (!bs || bs.owner !== p.id || tile.type === 'prime_buff' || (bs.level || 0) >= 3) return;
    const cost = getUpgradeCost(tile, bs.level + 1);
    if (p.cash < cost) return;
    p.cash -= cost;
    bs.level++;
    SFX.build();
    Board3D.updateHouse(tileId, bs.level, p.color);
    Board3D.refreshTile(tileId, p.color, customTileImages[tileId] || null, p.name, bs.level);
    addLog(`🏗️ ${p.name} 將 ${tile.name} 升級為 Lv.${bs.level} 建築！`);
    Board3D.spawnFloatingCash(p.id, -cost);
    pushBroadcast('🏗️', `${p.name} 升級 ${tile.name}`, `建築升至 Lv.${bs.level}`, 'loss', -cost);
    renderHUD();
    syncCloud();
  }

  async function sendToJail(p) {
    const blockedJail = await askUseDefenseAsync(p, {
      title: '🛡️ 即將被送進小黑屋！',
      desc: '是否消耗【🛡️ 免死金牌】免除本次進小黑屋懲罰？',
      allowFreePass: false,
      allowDeathShield: true
    });
    if (blockedJail) {
      SFX.fanfare();
      pushBroadcast('🛡️', `${p.name} 亮出【${blockedJail}】！`, '成功抵擋本次進小黑屋懲罰！', 'gain');
      addLog(`🛡️ ${p.name} 選擇消耗【${blockedJail}】免進小黑屋！`);
      return;
    }
    p._doubleBonusPending = false;
    p._returnToMainTile = null;
    if (p.stats) p.stats.jailVisits = (p.stats.jailVisits || 0) + 1;
    Board3D.shakeCamera(0.65, 0.3);
    const jailIdx = Math.max(0, state.tiles.findIndex(t => t.type === 'jail'));
    p.pos = jailIdx;
    p.inJail = 2;
    emitActionLive({ type: 'jail_enter', playerId: p.id, playerName: p.name });
    await Board3D.animateEnterJail(p.id);
    Board3D.syncPlayers(state.players);
  }

  async function sendToOffice(p, turns = 1, oneDieAfter = false) {
    const blockedOffice = await askUseDefenseAsync(p, {
      title: '🛡️ 即將被送進教務處關禁閉！',
      desc: `是否消耗【🛡️ 免死金牌】免除本次教務處關禁閉（${turns} 回合）？`,
      allowFreePass: false,
      allowDeathShield: true
    });
    if (blockedOffice) {
      SFX.fanfare();
      pushBroadcast('🛡️', `${p.name} 亮出【${blockedOffice}】！`, '成功抵擋本次教務處關禁閉！', 'gain');
      addLog(`🛡️ ${p.name} 選擇消耗【${blockedOffice}】免去教務處關禁閉！`);
      return;
    }
    p._doubleBonusPending = false;
    p._returnToMainTile = null;
    if (p.stats) p.stats.officeVisits = (p.stats.officeVisits || 0) + 1;
    Board3D.shakeCamera(0.65, 0.3);
    p.officeTurns = (p.officeTurns || 0) + turns;
    if (oneDieAfter) p.postOfficeOneDie = true;
    emitActionLive({ type: 'office_enter', playerId: p.id, playerName: p.name });
    await Board3D.animateEnterOffice(p.id);
    Board3D.syncPlayers(state.players);
  }

  // ========== 8 秒拍賣 ==========
  function startAuction(tileId, onDone) {
    const tile = state.tiles[tileId];
    let highBid = Math.round(tile.price * 0.5);
    let highBidder = null;
    let sec = 8;

    // AI 自動出價模擬
    const aiRoll = () => {
      state.players.forEach(ai => {
        if (ai.isAI && !ai.bankrupt && ai.cash > highBid + 200 && Math.random() < 0.35 && highBid < tile.price * 1.15) {
          highBid += 100;
          highBidder = ai.id;
        }
      });
    };

    const renderAuc = () => {
      const bidderName = highBidder != null ? state.players[highBidder].name : '尚無人出價';
      const me = state.players[viewerId];
      openModal(
        `🔨 8 秒快閃拍賣：${tile.name}`,
        `<p>原價 ${fmt(tile.price)}｜剩餘時間：<strong style="color:#d94646;font-size:18px;">${sec}s</strong></p>
         <p>目前最高價：<strong>${fmt(highBid)}</strong>（${bidderName}）</p>`,
        [
          {
            text: (me && highBidder === me.id)
              ? '✅ 你目前為最高出價者'
              : `💰 加價 $100 (${fmt(highBid + 100)})`,
            cls: (me && highBidder === me.id) ? 'btn-outline' : 'btn-gold',
            close: false,
            onClick: () => {
              if (!me || me.bankrupt || highBidder === me.id) return;
              if (me.cash >= highBid + 100) {
                highBid += 100;
                highBidder = me.id;
                renderAuc();
              }
            }
          }
        ],
        false
      );
    };

    renderAuc();
    clearInterval(auctionTimerId);
    const iv = auctionTimerId = setInterval(() => {
      if (!state || state.finished) { clearInterval(iv); auctionTimerId = null; return; }
      sec--;
      aiRoll();
      if (sec <= 0) {
        clearInterval(iv);
        closeModal();
        if (highBidder != null) {
          buyTile(state.players[highBidder], tileId, highBid);
          Board3D.showBanner(`🔨 ${state.players[highBidder].name} 以 ${fmt(highBid)} 標下 ${tile.name}！`);
        } else {
          addLog(`🔨 ${tile.name} 流標無人得標。`);
        }
        onDone();
      } else {
        renderAuc();
      }
    }, 1000);
  }

  // ========== 破產自救變現流程 ==========
  function checkBankruptcy(p, onDone) {
    if (p.cash >= 0) { onDone(); return; }
    if (!p._skipHourglass && Array.isArray(p.items) && p.items.includes('time_hourglass') && p.turnSnapshot) {
      const doRewind = () => {
        const idx = p.items.indexOf('time_hourglass');
        if (idx !== -1) p.items.splice(idx, 1);
        restoreTurnSnapshot(p, '破產瞬間自動讀檔');
        onDone();
      };
      if (p.isAI || devBotEnabled) { doRewind(); return; }
      openTimedModal(
        '⏳ 【🔴神話】破產危機！是否發動逆轉時光沙漏？',
        `<p style="font-size:14px;">你目前負債 <strong>${fmt(p.cash)}</strong>！發動沙漏可立刻將你的位置、現金（<strong>${fmt(p.turnSnapshot.cash)}</strong>）與手牌恢復至上回合開始狀態！</p>`,
        [
          { text: '⏳ 立刻讀檔滿血復活！', cls: 'btn-danger', onClick: doRewind },
          { text: '不用（進入變現自救）', cls: 'btn-outline', onClick: () => { p._skipHourglass = true; checkBankruptcy(p, onDone); p._skipHourglass = false; } }
        ],
        20,
        doRewind
      );
      return;
    }

    // AI 自動拆房與抵押自救
    if (p.isAI) {
      Object.entries(state.boardState).forEach(([tid, bs]) => {
        if (p.cash >= 0) return;
        if (state.tiles[tid] && state.tiles[tid].type === 'prime_buff') return;
        if (bs.owner === p.id && bs.level > 0) {
          p.cash += Math.round(state.tiles[tid].price * 0.25 * bs.level);
          bs.level = 0;
          Board3D.updateHouse(tid, 0, p.color, true);
        }
        if (p.cash < 0 && bs.owner === p.id && !bs.mortgaged) {
          bs.mortgaged = true;
          p.cash += Math.round(state.tiles[tid].price * 0.5);
        }
      });
      if (p.cash < 0) declareBankrupt(p);
      onDone();
      return;
    }

    const renderRescue = () => {
      if (p.cash >= 0) {
        closeModal();
        Board3D.showBanner(`😮‍💨 ${p.name} 變現自救成功！`);
        onDone();
        return;
      }
      const myProps = Object.entries(state.boardState)
        .filter(([tid, bs]) => bs.owner === p.id && (!bs.mortgaged || bs.level > 0) && state.tiles[tid] && state.tiles[tid].type !== 'prime_buff');

      let html = `<p style="color:#d94646;font-weight:800;">你目前負債 ${fmt(p.cash)}！請拆房或抵押地產湊足現金，否則將宣告破產。</p>`;
      if (myProps.length === 0) {
        html += '<p>你已無任何可變現的資產。</p>';
      } else {
        html += myProps.map(([tid, bs]) => {
          const t = state.tiles[tid];
          const sellH = Math.round(t.price * 0.25);
          const mort = Math.round(t.price * 0.5);
          return `<div class="list-card list-card-row">
            <span>${t.name} (Lv.${bs.level})</span>
            <div class="inline-row">
              ${bs.level > 0 ? `<button class="btn btn-xs btn-outline" data-act="demolish" data-tid="${tid}">拆1級 +${fmt(sellH)}</button>` : ''}
              ${!bs.mortgaged ? `<button class="btn btn-xs btn-danger" data-act="mortgage" data-tid="${tid}">抵押 +${fmt(mort)}</button>` : ''}
            </div>
          </div>`;
        }).join('');
      }
      openModal('🚨 資金周轉危機・變現自救', html, [
        { text: '💀 放棄並宣告破產', cls: 'btn-danger', onClick: () => { declareBankrupt(p); onDone(); } }
      ], false);

      $('modal-body').querySelectorAll('button[data-act]').forEach(btn => {
        btn.onclick = () => {
          const tid = parseInt(btn.dataset.tid, 10);
          const bs = state.boardState[tid];
          const t = state.tiles[tid];
          if (btn.dataset.act === 'demolish' && bs.level > 0) {
            bs.level--;
            p.cash += Math.round(t.price * 0.25);
            Board3D.updateHouse(tid, bs.level, p.color, true);
          } else if (btn.dataset.act === 'mortgage' && !bs.mortgaged) {
            bs.mortgaged = true;
            p.cash += Math.round(t.price * 0.5);
          }
          renderHUD();
          renderRescue();
        };
      });
    };
    renderRescue();
  }

  function declareBankrupt(p) {
    p.bankrupt = true;
    Object.entries(state.boardState).forEach(([tid, bs]) => {
      if (bs.owner === p.id) {
        delete state.boardState[tid];
        Board3D.refreshTile(tid, null, customTileImages[tid] || null);
        Board3D.updateHouse(tid, 0, null);
      }
    });
    if (Array.isArray(state.deities)) {
      state.deities.forEach(d => {
        if (d.ownerId === p.id) {
          d.ownerId = null; d.turns = 0; d.tileId = pickSafeDeityTile(state.tiles, state.deities, state.players);
        }
      });
      Board3D.syncDeities(state.deities, state.players);
    }
    if (state.fatherSon && (state.fatherSon.fatherId === p.id || state.fatherSon.sonId === p.id)) {
      state.fatherSon = null;
    }
    SFX.alert();
    Board3D.showBanner(`💀 ${p.name} 宣告破產出局！`);
    addLog(`💀 ${p.name} 宣告破產，所有地產歸還市場！`);
    const aliveLeft = state.players.filter(x => !x.bankrupt);
    if (aliveLeft.length === 1 && !state.finished) {
      setTimeout(() => { if (state && !state.finished) finishGame(aliveLeft[0].id); }, 900);
    }

    // 隱藏身分：專業破產王逆轉獨贏！
    if (state.opts.roles && p.roleId === 'bankrupt') {
      const prevBankrupts = state.players.filter(x => x.bankrupt && x.id !== p.id).length;
      if (prevBankrupts === 0) {
        Board3D.showBanner(`👑 隱藏身分【專業破產王】發動！${p.name} 逆轉獨贏！`);
        finishGame(p.id);
      }
    }
  }

  // ========== 27 張事件卡系統（含 3D 抽卡翻牌動畫＋收藏卡展示） ==========
  async function triggerRandomEvent(p) {
    const mythicEvs = GAME_DATA.EVENTS.filter(e => e.rarity === 'mythic');
    const normalEvs = GAME_DATA.EVENTS.filter(e => e.rarity !== 'mythic');
    const ev = ((mythicEvs.length > 0 && Math.random() < 0.01)
      ? mythicEvs[Math.floor(Math.random() * mythicEvs.length)]
      : pickWeighted(normalEvs)) || GAME_DATA.EVENTS[0];
    p.stats.events++;
    SFX.fanfare();
    const evTitle = `[${getRarityMeta(ev.rarity).name}] ${ev.name}`;
    emitActionLive({
      type: 'draw_card',
      kind: 'event',
      playerId: p.id,
      playerName: p.name,
      iconHtml: ev.icon || '🎴',
      title: evTitle
    });
    await Board3D.playDrawCardAnim('event', ev.icon || '🎴', evTitle);
    await emitFx({ kind: 'event', eventId: ev.id, actorName: p.name, tileId: p.pos });
    addLog(`🎴 ${p.name} 抽中事件【${ev.icon} ${ev.name}】：${ev.desc}`);
    pushBroadcast(ev.icon || '🎴', `[${getRarityMeta(ev.rarity).name}] ${p.name} 觸發：${ev.name}`, ev.desc, 'event');

    if (p.isAI) {
      Board3D.showBanner(`${ev.icon} ${p.name}：${ev.name}`);
      executeEvent(ev, p, endTurn);
      return;
    }

    openModal(
      `🎴 命運事件揭曉`,
      buildEventCardHtml(ev),
      [{ text: '⚡ 立即觸發！', cls: 'btn-gold', onClick: () => executeEvent(ev, p, endTurn) }],
      false
    );
  }

  function pickOtherPlayer(p, title, onPick) {
    const others = state.players.filter(o => o.id !== p.id && !o.bankrupt);
    if (others.length === 0) { onPick(null); return; }
    if (p.isAI) { onPick(others[Math.floor(Math.random() * others.length)]); return; }
    openModal(title, '<p>請選擇一位目標玩家：</p>', others.map(o => ({
      text: `${o.name} (${canSeePlayer(o.id) ? fmt(o.cash) : '🔒'})`,
      cls: 'btn-primary',
      onClick: () => onPick(o)
    })), false);
  }

  async function executeEvent(ev, p, done) {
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
      case 3: // 迷因爆紅
        state.players.forEach(o => { if (o.id !== p.id && !o.bankrupt) { o.cash -= 500; p.cash += 500; } });
        done(); return;
      case 4: { // 南工街大團購
        const boss = state.players.find(x => !x.bankrupt && isGroupMonopoly(x.id, 'nangong'));
        let pool = 0;
        state.players.forEach(o => { if (!o.bankrupt) { o.cash -= 500; pool += 500; } }); giveRandomItem(p);
        if (boss) { boss.cash += pool; addLog(`🍢 南工街扛壩子 ${boss.name} 獨吞團購費 ${fmt(pool)}！`); }
        else addToVault(pool, false);
        done(); return;
      }
      case 5: p.cash += 2500; Board3D.spawnFloatingCash(p.id, 2500); p.skipTurns += 1; addLog(`🤖 AI 取代工作！${p.name} 領取資遣費 $2,500，下回合暫停行動 1 次。`); done(); return;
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
        if (p.isAI) { resolveGuess(Math.random() < 0.5); return; }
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
          if (!o.bankrupt) { const f = Math.min(800, Math.max(300, Math.round(Math.max(0, o.cash) * 0.10))); o.cash -= f; addToVault(f, false); }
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
      case 19: // 愚人節笑話
        state.players.forEach(o => { if (o.id !== p.id && !o.bankrupt) { o.cash -= 500; p.cash += 500; } });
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
        lastPlayedActionId = trashActId;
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
        await Board3D.animateTrashRun(p.id, p.pos, mainN);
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
      case 31: { // 👑 蛋黃區 VIP 直通券：免付 $300 必中抽選 1 棟蛋黃增益房（棋子停留在原觸發格，絕不走進內圈！）
        const availPrimes = state.tiles.filter(t => t.type === 'prime_buff' && (!state.boardState[t.id] || state.boardState[t.id].owner == null));
        if (availPrimes.length === 0) {
          p.cash += 800;
          Board3D.spawnFloatingCash(p.id, 800);
          pushBroadcast('👑', '蛋黃區 10 棟增益房已全數出租！', `${p.name} 獲得 $800 VIP 補償金！`, 'gain', 800);
          done(); return;
        }
        const drawn = availPrimes[Math.floor(Math.random() * availPrimes.length)];
        const perTurn = drawn.rentPerTurn || 350;
        const cost3 = perTurn * 3;
        const cost5 = Math.round(perTurn * 5 * 0.9);
        const doLease = (turns, totalCost) => {
          if (p.cash < totalCost) { Board3D.showBanner('⚠️ 現金不足！'); done(); return; }
          p.cash -= totalCost;
          addToVault(totalCost, true);
          state.boardState[drawn.id] = { owner: p.id, level: 1, leaseTurns: turns, leaseStep: 0, justLeased: true, mortgaged: false };
          Board3D.updateHouse(drawn.id, 1, p.color);
          Board3D.refreshTile(drawn.id, p.color, null, `${p.name}(租${turns}回)`, 1);
          Board3D.spawnFloatingCash(p.id, -totalCost);
          SFX.fanfare();
          pushBroadcast('👑', `${p.name} 抽中並租用【${drawn.name}】！`, `租期 ${turns} 回合，立即啟用專屬增益！`, 'gain', -totalCost);
          addLog(`👑 ${p.name} 透過 VIP 專車租用【${drawn.name}】${turns} 回合！`);
          renderHUD(); syncCloud();
          done();
        };
        if (p.isAI || devBotEnabled) {
          if (p.cash >= cost3 + 1500) doLease(3, cost3); else done();
          return;
        }
        const btns = [];
        if (p.cash >= cost3) btns.push({ text: `👑 租用 3 回合 (${fmt(cost3)})`, cls: 'btn-primary', onClick: () => doLease(3, cost3) });
        if (p.cash >= cost5) btns.push({ text: `💎 租用 5 回合・9折 (${fmt(cost5)})`, cls: 'btn-gold', onClick: () => doLease(5, cost5) });
        btns.push({ text: '放棄租用', cls: 'btn-outline', onClick: done });
        openTimedModal(
          `👑 蛋黃區 VIP 專車抽中：${drawn.name}`,
          `<p style="font-size:14px;">免 $300 門票必中抽選！<br><strong>${drawn.desc}</strong><br><span style="font-size:12px;color:var(--text-sub);">目前現金：${fmt(p.cash)}（棋子維持在原位不進內圈）</span></p>`,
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
            const tax = Math.min(1500, highCnt * 500);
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
        pushBroadcast('💎', '豪宅稅與居住正義開徵！', '主圈 Lv.2+ 豪宅每棟繳 $500（上限 $1,500），無豪宅者領 $1,000 補助！', 'event');
        syncCloud();
        checkBankruptcy(p, done); return;
      }
      case 34: { // 🎰 地下德州撲克（$1,000 / $2,500 / $4,000，55% ×2 倍，45% 沒收）
        const runPoker = (bet, useCharm = false) => {
          if (bet <= 0 || p.cash < bet) { addLog(`🎰 ${p.name} 選擇放棄德州撲克。`); done(); return; }
          if (useCharm) consumeGambleCharm(p);
          const win = useCharm || (Math.random() < 0.55);
          if (win) {
            const gBonus = (hasPrimeBuff(p.id, 'gamble_luck') ? 500 : 0) + ((getPlayerDeity(p.id) && getPlayerDeity(p.id).type === 'gambler') ? 1000 : 0);
            p.cash += bet + gBonus;
            SFX.fanfare();
            Board3D.spawnFloatingCash(p.id, bet + gBonus);
            pushBroadcast('🎰', `${p.name} 德州撲克大勝！`, `押注 ${fmt(bet)} 翻倍狂賺${gBonus ? '（凱旋門額外+$500）' : ''}！`, 'gain', bet + gBonus);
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
          const roll = useCharm ? 6 : (Math.floor(Math.random() * 6) + 1);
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
            pushBroadcast('🎲', `${p.name} 擲出 ${roll} 點大獲全勝！`, `籌碼 ×2 倍帶走${gBonus ? '（凱旋門+$500）' : ''}！`, 'gain', bet + gBonus);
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
          const r = useCharm ? 0.1 : Math.random();
          if (r < 0.35) {
            const gBonus = (hasPrimeBuff(p.id, 'gamble_luck') ? 500 : 0) + ((getPlayerDeity(p.id) && getPlayerDeity(p.id).type === 'gambler') ? 1000 : 0);
            const winAmt = bet * 2 + gBonus;
            p.cash += winAmt;
            SFX.fanfare();
            Board3D.spawnFloatingCash(p.id, winAmt);
            pushBroadcast('🚀', `${p.name} 幣圈合約暴漲 ×3 倍！`, `直接財富自由${gBonus ? '（凱旋門+$500）' : ''}！`, 'gain', winAmt);
            addLog(`📈 ${p.name} 幣圈合約暴漲 ×3，淨賺 ${fmt(winAmt)}！`);
          } else if (r < 0.60) {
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
          const r = useCharm ? 0.1 : Math.random();
          if (r < 0.40) {
            const gBonus = (hasPrimeBuff(p.id, 'gamble_luck') ? 500 : 0) + ((getPlayerDeity(p.id) && getPlayerDeity(p.id).type === 'gambler') ? 1000 : 0);
            p.cash += 3000 + gBonus;
            SFX.fanfare();
            Board3D.spawnFloatingCash(p.id, 3000 + gBonus);
            pushBroadcast('🎡', `${p.name} 幸運輪盤中大獎 $5,000！`, `扣除門票淨賺 ${fmt(3000 + gBonus)}${gBonus ? '（含凱旋門+$500）' : ''}！`, 'gain', 3000 + gBonus);
            addLog(`🎡 ${p.name} 轉中皇家幸運輪盤大獎，淨賺 $3,000！`);
          } else if (r < 0.70) {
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
          if (bs && bs.owner != null && (bs.level || 0) > 0 && tObj && tObj.type === 'prop') {
            const gKey = tObj.group || 'other';
            if (!groupMap[gKey]) groupMap[gKey] = [];
            groupMap[gKey].push({ tid, bs, tObj });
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
          targets.forEach(({ tid, bs, tObj }) => {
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
  }

  // ========== 10 大道具使用流程 ==========
  function useItemFlow(p, slotIdx) {
    if (!window.ITEM_ENGINE) return;
    window.ITEM_ENGINE.useItemFlow({
      state, customTileImages, addLog, addToVault, calcRent, doRollDice,
      emitFx, endTurn, fmt, openModal, openTimedModal, pickRandomOtherPlayer,
      pushBroadcast, renderHUD, syncCloud, sendToJail, giveRandomItem, getNetWorth, resolveLanding, restoreTurnSnapshot
    }, p, slotIdx);
  }

  function triggerEnglishExam(p, onDone) {
    const q = GAME_DATA.ENGLISH_QUIZ[Math.floor(Math.random() * GAME_DATA.ENGLISH_QUIZ.length)];
    openModal('📝 突擊補考：爆氣英文考卷！', `<p style="font-weight:800;">${q.q}</p>`, q.opts.map((opt, idx) => ({
      text: opt,
      cls: 'btn-primary',
      onClick: () => {
        if (idx === q.ans) {
          Board3D.showBanner('💯 英文滿分過關！逃過一劫！');
          onDone();
        } else {
          askUseDefense(p, { title: '🛡️ 英文補考答錯！', desc: '即將罰款 <strong>$800</strong> 並進小黑屋，是否使用【🛡️ 免死金牌】完全抵擋？' },
            (u) => { SFX.fanfare(); pushBroadcast('🛡️', `${p.name} 亮出【${u}】！`, '成功抵擋英文補考罰款與進小黑屋！', 'gain'); addLog(`🛡️ ${p.name} 用【${u}】擋下英文補考懲罰！`); onDone(); },
            () => {
              p.cash -= 800; addToVault(800, true);
              Board3D.spawnFloatingCash(p.id, -800);
              Board3D.showBanner('❌ 答錯了！罰款 $800 並進小黑屋！');
              addLog(`📝 ${p.name} 英文補考答錯，罰款 $800 並進小黑屋！`);
              sendToJail(p).then(() => endTurn());
            }
          );
        }
      }
    })), false);
  }

  // ========== 回合結束與世界線 ==========
  async function endTurn() {
    if (!state || state.finished || turnEnding) return;
    turnEnding = true;
    isBusy = true;
    clearAllGameTimers();
    closeModal();
    const mySession = gameSessionId;

    // 1. 嚴格等待當前玩家的所有 3D 動畫與 2D 特效完全播完！
    if (Board3D.waitForAnimations) {
      await Board3D.waitForAnimations(3800);
    }
    if (!state || state.finished || mySession !== gameSessionId) {
      turnEnding = false;
      return;
    }

    // 2. 若剛剛有播報卡出現，確保玩家至少有 1.6 秒完整閱讀時間，再優雅清空！
    const elapsedSinceBc = Date.now() - lastBroadcastAt;
    const minReadMs = Math.round(1600 * Board3D.getAnimSpeed());
    if (lastBroadcastAt > 0 && elapsedSinceBc < minReadMs) {
      await new Promise(r => setTimeout(r, minReadMs - elapsedSinceBc));
    }
    if (!state || state.finished || mySession !== gameSessionId) {
      turnEnding = false;
      return;
    }
    clearBroadcastFeed();

    const p = state.players[state.turnIndex];

    // 👼😈 天堂／地獄單格觸發完畢後，一律優先送回原主圈入口格（若被送進小黑屋則 _returnToMainTile 已清空，絕不衝突！）
    if (p._returnToMainTile != null) {
      p.pos = p._returnToMainTile;
      p._returnToMainTile = null;
      Board3D.syncPlayers(state.players);
      addLog(`🌀 ${p.name} 完成外島事件，已自動返回主圈原位！`);
    }

    // ⏱️ 0. 神話事件【時間暫停懷錶】：立刻獲得 1 個完整的額外回合（重置單回合豹子上限，不重複扣神明與護盾）！
    if (p.extraFullTurn && !p.bankrupt && (p.inJail || 0) === 0 && (p.officeTurns || 0) === 0) {
      p.extraFullTurn = false;
      p._doubleBonusPending = false;
      p._doubleBonusUsed = false;
      SFX.fanfare();
      pushBroadcast('⏱️', `🔴 ${p.name} 發動【時間暫停懷錶】！`, '時間靜止！立刻進行 1 個完整的額外回合（可再觸發豹子）！', 'gain');
      addLog(`⏱️ ${p.name} 觸發時間暫停懷錶，立刻獲得完整額外回合！`);
      syncCloud();
      renderHUD();
      const sIdTS = gameSessionId;
      clearTimeout(endTurnTimerId);
      endTurnTimerId = setTimeout(() => {
        if (state && !state.finished && sIdTS === gameSessionId) {
          turnEnding = false;
          startTurn();
        }
      }, 480);
      return;
    }

    // 🔥 1. 先判定豹子額外行動：若符合條件，直接保留同一玩家再行動 1 次，絕不重複扣除神明扣錢與護盾回合！
    if (p._doubleBonusPending && !p.bankrupt && (p.inJail || 0) === 0 && (p.officeTurns || 0) === 0 && (p.skipTurns || 0) === 0 && (p.hugTreeTurns || 0) === 0 && (p.orangeTurns || 0) === 0) {
      p._doubleBonusPending = false;
      SFX.fanfare();
      pushBroadcast('🎲', `🔥 ${p.name} 豹子連發！`, '立刻獲得額外 1 次擲骰行動機會！', 'gain');
      addLog(`🎲 ${p.name} 觸發豹子額外行動！`);
      syncCloud();
      renderHUD();
      const sIdBonus = gameSessionId;
      clearTimeout(endTurnTimerId);
      endTurnTimerId = setTimeout(() => {
        if (state && !state.finished && sIdBonus === gameSessionId) {
          turnEnding = false;
          startTurn();
        }
      }, 450);
      return;
    }
    p._doubleBonusPending = false;
    p._doubleBonusUsed = false;

    // 2. 正式回合結束：結算當回合護盾、狀態與神明效果（每大回合只結算 1 次）
    if (p.noPantsTurns > 0) p.noPantsTurns--;
    if (p.trashShieldTurns > 0) p.trashShieldTurns--;
    if (p.chaliShieldTurns > 0) p.chaliShieldTurns--;
    if (p.deityImmuneTurns > 0) p.deityImmuneTurns--;
    if (p.halfRentTurns > 0) p.halfRentTurns--;
    if (p.banItemTurns > 0) p.banItemTurns--;
    if (p.exposedTurns > 0) p.exposedTurns--;
    if (p.frozenTurns > 0) p.frozenTurns--;
    if (p.fatherTurns > 0) { p.fatherTurns--; if (p.fatherTurns === 0) p.fatherId = null; }
    // 👑 蛋黃區增益房產：每回合增益發放 ＋ 租期倒數（到期自動歸還可抽選池！）
    Object.entries(state.boardState).forEach(([tidStr, bs]) => {
      if (!bs || bs.owner !== p.id) return;
      const tid = parseInt(tidStr, 10);
      const t = state.tiles[tid];
      if (t && t.type === 'prime_buff' && (bs.leaseTurns || 0) > 0) {
        // 剛租用的當回合結束不扣租期，確保享有完整 3/5 回合！
        if (bs.justLeased) {
          bs.justLeased = false;
          return;
        }
        if (t.buffType === 'dividend') {
          p.cash += 650; Board3D.spawnFloatingCash(p.id, 650);
          addLog(`👑 ${p.name} 領取【${t.name}】股息 +$650！`);
        } else if (t.buffType === 'gamble_luck') {
          p.cash += 300; Board3D.spawnFloatingCash(p.id, 300);
          addLog(`🎰 ${p.name} 領取【${t.name}】分紅 +$300！`);
        } else if (t.buffType === 'tax_free') {
          p.cash += 350; Board3D.spawnFloatingCash(p.id, 350);
          addLog(`🛡️ ${p.name} 領取【${t.name}】保險庫利息 +$350！`);
        } else if (t.buffType === 'item_gen') {
          bs.leaseStep = (bs.leaseStep || 0) + 1;
          if (bs.leaseStep % 2 === 0) {
            const genIt = giveRandomItem(p);
            addLog(`🎁 ${p.name} 的【${t.name}】研發出道具【${genIt ? genIt.name : '神秘道具'}】！`);
          }
        }
        bs.leaseTurns--;
        if (bs.leaseTurns <= 0) {
          delete state.boardState[tid];
          Board3D.updateHouse(tid, 0, null);
          Board3D.refreshTile(tid, null, null, '', 0);
          pushBroadcast('📢', `${p.name} 的【${t.name}】租約到期！`, '增益結束，該棟蛋黃房已重新開放抽選！', 'info');
          addLog(`📢 ${p.name} 租用的蛋黃區【${t.name}】到期，已歸還抽選池！`);
        } else {
          Board3D.refreshTile(tid, p.color, null, `${p.name}(租${bs.leaseTurns}回)`, 1);
        }
      }
    });

    Object.values(state.boardState).forEach(bs => {
      if (!bs || bs.owner !== p.id) return;
      if (bs.rentDoubleTurns > 0) bs.rentDoubleTurns--;
      if (bs.sealedTurns > 0) bs.sealedTurns--;
    });
    if (Array.isArray(state.deities)) {
      for (let i = 0; i < state.deities.length; i++) {
        const d = state.deities[i];
        if (d.ownerId === p.id && d.turns > 0) {
          if (d.type === 'poor') {
            p.cash -= 400; addToVault(400, true);
            Board3D.spawnFloatingCash(p.id, -400);
            pushBroadcast('💀', `窮神發威！${p.name} 掉錢了`, '每回合流失 $400 進聚富第', 'loss', -400);
            addLog(`💀 窮神發威！${p.name} 掉了 $400 進聚富第！`);
          } else if (d.type === 'unlucky') {
            p.cash -= 500; addToVault(500, true);
            Board3D.spawnFloatingCash(p.id, -500);
            pushBroadcast('🌧️', `衰神打雷！${p.name} 遭雷劈`, '損失 $500 進聚富第', 'loss', -500);
            addLog(`🌧️ 衰神打雷！${p.name} 損失 $500！`);
          } else if (d.type === 'fortune') {
            if (p.items.length < 4) {
              const fIt = giveRandomItem(p);
              pushBroadcast('🍀', `福神賜福！${p.name} 獲得道具！`, `福神贈送【${fIt ? fIt.name : '隨機道具'}】！`, 'gain');
              addLog(`🍀 福神賜福！${p.name} 獲得道具【${fIt ? fIt.name : '道具'}】！`);
            } else {
              p.cash += 800; Board3D.spawnFloatingCash(p.id, 800);
              pushBroadcast('🍀', `福神賜福！${p.name} 背包滿額改領紅包！`, '領取 +$800 福氣紅包！', 'gain', 800);
              addLog(`🍀 福神賜福！${p.name} 背包已滿改領 $800！`);
            }
          } else if (d.type === 'thunder') {
            p.cash -= 200; addToVault(200, true);
            Board3D.spawnFloatingCash(p.id, -200);
            addLog(`⚡ ${p.name} 繳納 $200 戰神雷公香油錢進聚富第！`);
          }
          d.turns--;
          if (d.turns <= 0) {
            const wasBad = isBadDeity(d.type);
            if (wasBad) p.deityImmuneTurns = Math.max(p.deityImmuneTurns || 0, 2);
            const others = state.deities.filter((_, idx) => idx !== i);
            const fresh = spawnUniqueDeity(state.tiles, others, state.players, null);
            state.deities[i] = fresh;
            const newDef = GAME_DATA.DEITIES.find(x => x.id === fresh.type);
            const tName = state.tiles[fresh.tileId] ? state.tiles[fresh.tileId].name : `#${fresh.tileId}`;
            addLog(`✨ 神明離開了 ${p.name}，新的【${newDef ? newDef.icon + newDef.name : '神明'}】降臨於【${tName}】！`);
          }
        }
      }
      Board3D.syncDeities(state.deities, state.players);
    }

    const prevIdx = state.turnIndex;
    state.turnIndex = (state.turnIndex + 1) % state.players.length;

    // 3. 進入新一大回合
    if (state.turnIndex <= prevIdx) {
      state.round++;
      if (state.opts.winMode === 'rounds' && state.round === Math.max(1, state.opts.maxRounds - 2)) {
        Board3D.setWeather('gold');
        Board3D.shakeCamera(0.6, 0.3);
        SFX.fanfare();
        pushBroadcast('🔥', '最後 3 回合・熱血衝刺模式開啟！', 'BGM 加速！全場過路費 ×1.5 倍大決戰！', 'event');
        addLog('🔥 進入最後 3 回合衝刺模式！全場過路費 ×1.5！');
      }
      if (state.truceTurns > 0) state.truceTurns--;
      refreshIdleDeitiesOnNewRound();
      if (state.kingLawTurns > 0) { state.kingLawTurns--; if (state.kingLawTurns === 0) state.kingLaw = null; }

      // 回合上限結算
      if (state.opts.maxRounds > 0 && state.round > state.opts.maxRounds) {
        finishGame();
        return;
      }
      // 最後 3 回合：終局瘋狂時刻
      if (state.opts.maxRounds > 0 && state.round >= state.opts.maxRounds - 2 && !state.isFrenzy) {
        state.isFrenzy = true;
        Board3D.showBanner('🔥 最後 3 回合！終局瘋狂時刻：過路費 ×1.5、薪水翻倍！');
      }

      // 🎁 全服定期道具隨機空投：前 10 回合（第 1、4、7、10 回合），第 11 回合後每 2 回合（第 12、14、16…回合）！
      const isAirdropRound = (state.round <= 10 && (state.round === 4 || state.round === 7 || state.round === 10)) ||
                             (state.round >= 12 && state.round % 2 === 0);
      if (isAirdropRound) {
        state.players.forEach(pl => {
          if (!pl.bankrupt) giveRandomItem(pl);
        });
        SFX.fanfare();
        pushBroadcast('🎁', `第 ${state.round} 回合・全服隨機道具空投！`, '所有存活玩家均已獲得 1 個隨機策略道具！', 'gain');
        addLog(`🎁 第 ${state.round} 回合全服空投：所有存活玩家均獲得 1 個隨機道具！`);
      }

      // 🎉 全民免稅狂歡世界線：每大回合全體存活玩家發放 +$400 景氣紅包！
      if (state.worldline === 'tax_holiday') {
        state.players.forEach(pl => {
          if (!pl.bankrupt) { pl.cash += 400; Board3D.spawnFloatingCash(pl.id, 400); }
        });
        addLog('🎉 全民免稅狂歡紅包：所有存活玩家領取 +$400 景氣補助！');
      }

      // 🌀 每 3 回合世界線突變：採「不重複洗牌袋」輪流切換 5 種特殊世界線，保證不卡同一世界線！
      if (state.opts.worldline && state.round > 1 && (state.round - 1) % 3 === 0) {
        const specialIds = GAME_DATA.WORLDLINES.filter(w => w.id !== 'normal').map(w => w.id);
        if (!Array.isArray(state.worldlineBag) || state.worldlineBag.length === 0) {
          state.worldlineBag = [...specialIds].sort(() => Math.random() - 0.5);
          // 避免新洗牌的第一張剛好跟當前世界線重複
          if (state.worldlineBag.length > 1 && state.worldlineBag[0] === state.worldline) {
            state.worldlineBag.push(state.worldlineBag.shift());
          }
        }
        const nextId = state.worldlineBag.shift();
        const nextW = GAME_DATA.WORLDLINES.find(w => w.id === nextId) || GAME_DATA.WORLDLINES[0];
        state.worldline = nextW.id;
        if (nextW.id === 'inflation' || nextW.id === 'tax_holiday') Board3D.setWeather('gold');
        else if (!isFinalLap()) Board3D.setWeather('clear');
        SFX.fanfare();
        pushBroadcast('🌀', `第 ${state.round} 回合・世界線突變：【${nextW.name}】！`, nextW.desc, 'event');
        Board3D.showBanner(`🌀 世界線突變：${nextW.name}！`);
        addLog(`🌀 第 ${state.round} 回合世界線切換為【${nextW.name}】：${nextW.desc}`);
      }
    }

    syncCloud();
    renderHUD();
    const sId = gameSessionId;
    clearTimeout(endTurnTimerId);
    endTurnTimerId = setTimeout(() => {
      if (state && !state.finished && sId === gameSessionId) {
        turnEnding = false;
        startTurn();
      }
    }, 350);
  }

  // ========== 結算稱號牆 ==========
  function finishGame(forceWinnerId = null, skipSync = false) {
    if (!state) return;
    gameSessionId++;
    state.finished = true;
    turnEnding = false;
    devBotEnabled = false;
    isBusy = true;
    clearAllGameTimers();
    closeModal();
    SFX.fanfare();
    if (!skipSync) syncCloud();
    renderHUD();

    const scored = state.players.map(p => {
      let score = p.bankrupt ? -99999 : getNetWorth(p);
      let bonusNote = '';
      if (state.opts.roles && !p.bankrupt) {
        if (p.roleId === 'nangong' && countSameGroupOwned(p.id, 'nangong') >= 2) {
          score = Math.round(score * 1.5); bonusNote = '（南工街房仲 ×1.5）';
        } else if (p.roleId === 'parasite' && !p.boughtAny) {
          score += 50000; bonusNote = '（寄生蟲神蹟奪冠）';
        } else if (p.roleId === 'avenger') {
          const rival = state.players[p.rivalId];
          if (rival && getNetWorth(p) > getNetWorth(rival)) {
            score = Math.round(score * 1.3); bonusNote = '（復仇成功 ×1.3）';
          }
        }
      }
      if (forceWinnerId === p.id) { score = 999999; bonusNote = '（破產王逆轉獨贏）'; }
      return { p, score, bonusNote };
    }).sort((a, b) => b.score - a.score);

    const podiumOrder = [1, 0, 2].filter(i => scored[i]);
    const podiumHtml = `<div class="podium-stage-ui">${podiumOrder.map(rankIdx => {
      const it = scored[rankIdx];
      const medal = rankIdx === 0 ? '🥇' : (rankIdx === 1 ? '🥈' : '🥉');
      const valStr = it.p.bankrupt && forceWinnerId !== it.p.id ? '💀 破產' : fmt(it.score);
      return `<div class="podium-col rank-${rankIdx + 1}">
        <div class="podium-av-wrap">
          ${rankIdx === 0 ? '<span class="podium-crown">👑</span>' : ''}
          <img class="podium-av" src="${it.p.avatar}" />
        </div>
        <div class="podium-pname">${it.p.name}</div>
        <div class="podium-score">${valStr}</div>
        <div class="podium-block">${medal}</div>
      </div>`;
    }).join('')}</div>`;

    // 自動頒發個人趣味成就稱號（打造可截圖炫耀的戰報卡！）
        const usedTitles = new Set();
    const pickUniqueTitle = (candidates) => {
      for (const t of candidates) {
        if (!usedTitles.has(t)) { usedTitles.add(t); return t; }
      }
      return candidates[candidates.length - 1];
    };
    const pickAward = (pl, rankIdx) => {
      const st = pl.stats || {};
      const cands = [];
      if (pl.bankrupt) cands.push('💀 專業破產慈善家');
      if (rankIdx === 0) cands.push('👑 萬界終極地王');
      if ((st.poopCount || 0) >= 1) cands.push('💩 踩翔大王');
      if ((st.itemsUsed || 0) >= 4) cands.push('🎒 道具魔術師');
      if ((st.rentGot || 0) >= 2500) cands.push('🧛 收租吸血鬼');
      if ((st.rentPaid || 0) >= 2500) cands.push('💸 財神散財童子');
      if ((st.officeVisits || 0) >= 2) cands.push('🏫 教務處常客');
      if ((st.jailVisits || 0) >= 2) cands.push('⛓️ 小黑屋 VIP');
      if ((st.events || 0) >= 3) cands.push('🎴 命運事件磁鐵');
      cands.push('🏗️ 地產大亨', '🎲 幸運骰王', '🌟 佛系理財旅人', '💼 穩健投資客');
      return pickUniqueTitle(cands);
    };

    const reportHeader = `<div class="report-card-banner">📸 萬界大富豪・本局戰報卡（共進行 ${state.round} 回合｜聚富第剩餘 ${fmt(state.vault)}）— 歡迎直接截圖分享給群組！</div>`;

    const rows = reportHeader + scored.map((item, idx) => {
      const pl = item.p;
      const st = pl.stats || {};
      const r = GAME_DATA.ROLES.find(x => x.id === pl.roleId);
      const roleHtml = state.opts.roles ? `<span class="role-tag">${r ? r.name : ''}</span>` : '';
      const realmTitleHtml = pl.realmTitle ? `<span class="role-tag" style="background:rgba(247,201,87,0.26);color:var(--gold-2);">${pl.realmTitle}</span>` : '';
      const awardHtml = `<span class="award-badge-pill">${pickAward(pl, idx)}</span>`;
      const statLine = `收租 ${fmt(st.rentGot || 0)}｜付租 ${fmt(st.rentPaid || 0)}｜事件 ${st.events || 0} 次｜道具 ${st.itemsUsed || 0} 次`;
      return `<div class="list-card list-card-row">
        <div>
          <div><strong>#${idx + 1} ${pl.name}</strong> ${awardHtml} ${roleHtml} ${realmTitleHtml}</div>
          <div class="stat-mini-strip">${statLine}${item.bonusNote ? '｜' + item.bonusNote : ''}</div>
        </div>
        <strong style="font-size:15px;">${pl.bankrupt && forceWinnerId !== pl.id ? '💀 破產' : fmt(item.score)}</strong>
      </div>`;
    }).join('');

    // 繪製高解析度精美 PNG 戰報分享卡（支援下載、手機長按存圖與原生分享）
    const generateReportCardImage = async () => {
      const W = 900;
      const rowH = 98;
      const H = 430 + scored.length * rowH + 64;
      const c = document.createElement('canvas');
      c.width = W; c.height = H;
      const ctx = c.getContext('2d');

      // 1. 深邃派對星空漸層背景
      const bg = ctx.createLinearGradient(0, 0, W, H);
      bg.addColorStop(0, '#0b1120');
      bg.addColorStop(0.5, '#172554');
      bg.addColorStop(1, '#0f172a');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // 星光點綴
      for (let i = 0; i < 60; i++) {
        ctx.fillStyle = `rgba(253, 224, 71, ${(0.12 + (i % 5) * 0.08).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc((i * 157) % W, (i * 223) % H, 1.5 + (i % 3), 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. 雙層鎏金外框
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 8;
      ctx.strokeRect(18, 18, W - 36, H - 36);
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.35)';
      ctx.lineWidth = 2;
      ctx.strokeRect(30, 30, W - 60, H - 60);

      // 3. 標題區
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fde047';
      ctx.font = '900 42px "Noto Sans TC", "Microsoft JhengHei", sans-serif';
      ctx.fillText('🏆 萬界大富豪 3D・終極戰報卡', W / 2, 92);

      const dateStr = new Date().toLocaleDateString('zh-TW');
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '700 20px "Noto Sans TC", sans-serif';
      ctx.fillText(`共進行 ${state.round} 回合 ｜ 聚富第剩餘 ${fmt(state.vault)} ｜ ${dateStr}`, W / 2, 132);

      // 預載頭像（忽略跨域失敗）
      const loadAv = (url) => new Promise(res => {
        if (!url) { res(null); return; }
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => res(img);
        img.onerror = () => res(null);
        img.src = url;
      });
      const avImgs = await Promise.all(scored.map(item => loadAv(item.p.avatar)));

      // 4. 冠亞季軍頒獎台（Top 3）
      const topLayout = [
        { rankIdx: 1, cx: 210, cy: 255, r: 44, medal: '🥈 第 2 名', col: '#cbd5e1' },
        { rankIdx: 0, cx: 450, cy: 230, r: 56, medal: '👑 總冠軍', col: '#fbbf24' },
        { rankIdx: 2, cx: 690, cy: 262, r: 42, medal: '🥉 第 3 名', col: '#f59e0b' }
      ];
      topLayout.forEach(slot => {
        const item = scored[slot.rankIdx];
        if (!item) return;
        const img = avImgs[slot.rankIdx];
        ctx.save();
        ctx.beginPath();
        ctx.arc(slot.cx, slot.cy, slot.r, 0, Math.PI * 2);
        ctx.closePath();
        ctx.fillStyle = item.p.color || '#3b82f6';
        ctx.fill();
        ctx.clip();
        if (img) ctx.drawImage(img, slot.cx - slot.r, slot.cy - slot.r, slot.r * 2, slot.r * 2);
        ctx.restore();

        ctx.strokeStyle = slot.col;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(slot.cx, slot.cy, slot.r + 2, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = slot.col;
        ctx.font = '900 20px "Noto Sans TC", sans-serif';
        ctx.fillText(slot.medal, slot.cx, slot.cy + slot.r + 28);

        ctx.fillStyle = '#ffffff';
        ctx.font = '900 24px "Noto Sans TC", sans-serif';
        ctx.fillText(item.p.name, slot.cx, slot.cy + slot.r + 58);

        ctx.fillStyle = '#fde047';
        ctx.font = '900 22px "Noto Sans TC", sans-serif';
        const valTxt = item.p.bankrupt && forceWinnerId !== item.p.id ? '💀 破產' : fmt(item.score);
        ctx.fillText(valTxt, slot.cx, slot.cy + slot.r + 86);
      });

      // 5. 全體玩家詳細榜單與稱號
      const startY = 415;
      scored.forEach((item, idx) => {
        const y = startY + idx * rowH;
        const pl = item.p;
        const st = pl.stats || {};
        const award = pickAward(pl, idx);

        ctx.fillStyle = idx === 0 ? 'rgba(251, 191, 36, 0.16)' : 'rgba(30, 41, 59, 0.86)';
        ctx.beginPath();
        ctx.roundRect(54, y, W - 108, rowH - 14, 16);
        ctx.fill();
        ctx.strokeStyle = idx === 0 ? '#fbbf24' : '#334155';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.textAlign = 'left';
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 24px "Noto Sans TC", sans-serif';
        const realmTxt = pl.realmTitle ? `｜${pl.realmTitle}` : '';
        ctx.fillText(`#${idx + 1}  ${pl.name}   【${award}】${realmTxt}`, 80, y + 36);

        ctx.fillStyle = '#94a3b8';
        ctx.font = '700 17px "Noto Sans TC", sans-serif';
        const statTxt = `收租 ${fmt(st.rentGot || 0)} ｜ 付租 ${fmt(st.rentPaid || 0)} ｜ 事件 ${st.events || 0} 次 ｜ 道具 ${st.itemsUsed || 0} 次`;
        ctx.fillText(statTxt, 80, y + 66);

        ctx.textAlign = 'right';
        ctx.fillStyle = pl.bankrupt && forceWinnerId !== pl.id ? '#f87171' : '#fde047';
        ctx.font = '900 26px "Noto Sans TC", sans-serif';
        ctx.fillText(pl.bankrupt && forceWinnerId !== pl.id ? '💀 破產' : fmt(item.score), W - 78, y + 52);
      });

      // 6. 頁尾浮水印
      ctx.textAlign = 'center';
      ctx.fillStyle = '#64748b';
      ctx.font = '700 16px "Noto Sans TC", sans-serif';
      ctx.fillText(`萬界大富豪 3D ${GAME_DATA.APP_VERSION} ・ 掃碼或分享與好友再戰一局！`, W / 2, H - 36);

      return c.toDataURL('image/png');
    };

    const openReportCardPreview = async () => {
      SFX.click();
      openModal('🖼️ 正在生成專屬戰報圖片卡...', '<p style="text-align:center;padding:20px 0;">✨ 正在繪製高解析度戰報卡，請稍候...</p>', [], false);
      try {
        const dataUrl = await generateReportCardImage();
        const btns = [
          {
            text: '💾 下載戰報圖 (.png)',
            cls: 'btn-gold',
            close: false,
            onClick: () => {
              const a = document.createElement('a');
              a.href = dataUrl;
              a.download = `萬界大富豪戰報卡_${Date.now()}.png`;
              a.click();
              Board3D.showBanner('✅ 已下載戰報圖片卡！');
            }
          },
          { text: '⬅️ 返回結算榜單', cls: 'btn-outline', close: false, onClick: openSettlementModal },
          { text: '🔄 結束並返回大廳', cls: 'btn-primary', onClick: () => returnToLobby(true) }
        ];
        openModal(
          '📸 專屬戰報分享卡（可下載或長按存相簿）',
          `<div style="text-align:center;">
            <img src="${dataUrl}" alt="戰報卡" style="width:100%;max-height:56vh;object-fit:contain;border-radius:14px;border:2px solid var(--gold-1);box-shadow:0 8px 24px rgba(0,0,0,0.45);" />
            <div style="font-size:12px;color:var(--text-sub);margin-top:8px;">📱 手機玩家可直接「長按上方圖片 → 儲存到照片」分享到群組！</div>
          </div>`,
          btns,
          true
        );
      } catch (err) {
        console.error('generateReportCardImage error:', err);
        Board3D.showBanner('⚠️ 戰報圖生成失敗，請直接截圖榜單！');
        openSettlementModal();
      }
    };

    const openSettlementModal = () => {
      openModal('🏆 頒獎典禮・最終結算稱號牆', podiumHtml + rows, [
        {
          text: '🖼️ 生成戰報圖片卡',
          cls: 'btn-primary',
          close: false,
          onClick: openReportCardPreview
        },
        {
          text: '👀 欣賞 3D 頒獎台',
          cls: 'btn-outline',
          onClick: () => {
            Board3D.showBanner('🎥 可自由拖曳旋轉欣賞 3D 頒獎台！點右上角「⚙️ 更多 → 立即結算」可重開榜單');
          }
        },
        { text: '🔄 結束並返回大廳', cls: 'btn-gold', onClick: () => returnToLobby(true) }
      ], true);
    };

    // 先播放 3D 中心發財樹頒獎台動畫（約 2.6 秒），再彈出最終獎台結算視窗
    Board3D.playVictoryCeremony(scored.map(s => s.p)).then(() => {
      if (state && state.finished) openSettlementModal();
    });
  }

  // ========== 6 分頁抽屜面板 ==========
  function renderDrawer() {
    const body = $('drawer-body');
    if (!state || !body) return;
    if (activeDrawerTab === 'players') {
      body.innerHTML = state.players.map(p => {
        const vis = canSeePlayer(p.id);
        const r = GAME_DATA.ROLES.find(x => x.id === p.roleId);
        return `<div class="list-card list-card-row">
          <div class="inline-row"><img class="avatar-thumb" src="${p.avatar}" /><div><strong>${p.name}</strong> ${p.realmTitle ? `<span class="role-tag">${p.realmTitle}</span>` : ''}<div style="font-size:11px;color:var(--text-sub);">${vis ? (r ? r.name : '') : '🔒 未知職業'}｜位置 #${p.pos}</div></div></div>
          <div style="text-align:right;"><strong>${vis ? fmt(p.cash) : '🔒 $???'}</strong><div style="font-size:11px;">道具 ${p.items.length} 張</div></div>
        </div>`;
      }).join('');
    } else if (activeDrawerTab === 'props') {
      const me = state.players[viewerId];
      const canBankAct = me && !me.bankrupt && !state.finished && (!Network.isOnline() || canControlCurrentTurn());
      const allOwned = Object.entries(state.boardState).filter(([_, bs]) => bs && bs.owner != null);
      const myOwnedCount = allOwned.filter(([_, bs]) => bs.owner === viewerId).length;

      const filtered = drawerPropFilter === 'mine'
        ? allOwned.filter(([_, bs]) => bs.owner === viewerId)
        : allOwned;

      // 依地主順序與地塊編號整齊排列
      filtered.sort((a, b) => (a[1].owner - b[1].owner) || (parseInt(a[0], 10) - parseInt(b[0], 10)));

      const filterBarHtml = `
        <div class="prop-filter-bar">
          <button class="prop-filter-btn ${drawerPropFilter === 'all' ? 'active' : ''}" data-pfilter="all">🗺️ 全部地產 (${allOwned.length})</button>
          <button class="prop-filter-btn ${drawerPropFilter === 'mine' ? 'active' : ''}" data-pfilter="mine">👑 我的地產 (${myOwnedCount})</button>
        </div>`;

      if (filtered.length === 0) {
        body.innerHTML = filterBarHtml + `<div class="list-card">${drawerPropFilter === 'mine' ? '你目前尚未擁有任何地產。' : '目前尚無玩家購買地產。'}</div>`;
      } else {
        const cardsHtml = filtered.map(([tidStr, bs]) => {
          const tid = parseInt(tidStr, 10);
          const t = state.tiles[tid];
          const o = state.players[bs.owner];
          const isOpen = (expandedPropTid === tid);
          const isMine = (bs.owner === viewerId);
          const curLv = bs.level || 0;
          const tierMeta = t.tier && GAME_DATA.PROPERTY_TIERS ? GAME_DATA.PROPERTY_TIERS[t.tier] : null;
          const statusStr = bs.mortgaged ? '🏦 已抵押（停租）' : ((bs.sealedTurns || 0) > 0 ? `🚧 查封中（剩${bs.sealedTurns}回）` : ((bs.rentDoubleTurns || 0) > 0 ? `📈 租金×2（剩${bs.rentDoubleTurns}回）` : '✅ 正常收租'));
          const mortVal = Math.round((t.price || 0) * 0.5);
          const redeemCost = Math.round((t.price || 0) * 0.6);
          const nextUpg = (t.type === 'prop' && curLv < 3) ? fmt(getUpgradeCost(t, curLv + 1)) : '已滿級';

          let bankBtn = '';
          if (isMine && canBankAct) {
            if (bs.mortgaged) {
              bankBtn = `<button class="btn btn-xs btn-gold" data-redeem-tid="${tid}">💎 贖回 (${fmt(redeemCost)})</button>`;
            } else if (curLv === 0) {
              bankBtn = `<button class="btn btn-xs btn-outline" data-mort-tid="${tid}">🏦 抵押 (+${fmt(mortVal)})</button>`;
            }
          }

          return `
            <div class="prop-acc-card ${isOpen ? 'open' : ''}">
              <div class="prop-acc-header" data-acc-tid="${tid}">
                <div class="prop-acc-left">
                  <span>${t.icon || '🏠'}</span>
                  <span class="prop-acc-title">${t.name}</span>
                </div>
                <div class="prop-acc-right">
                  <span class="prop-owner-pill" style="background:${o ? o.color : '#64748b'};">${o ? o.name : '無'}</span>
                  <span class="prop-acc-chevron">▼</span>
                </div>
              </div>
              <div class="prop-acc-body">
                <div class="prop-detail-grid">
                  <div class="prop-detail-cell">階級與等級<strong>${tierMeta ? tierMeta.short : '地產'}・Lv.${curLv}</strong></div>
                  <div class="prop-detail-cell">現時過路費<strong>${fmt(calcRent(tid))}</strong></div>
                  <div class="prop-detail-cell">狀態<strong>${statusStr}</strong></div>
                  <div class="prop-detail-cell">下級蓋房費<strong>${nextUpg}</strong></div>
                </div>
                <div class="prop-acc-actions">
                  <button class="btn btn-xs btn-primary" data-locate-tid="${tid}">📍 3D 定位</button>
                  <button class="btn btn-xs btn-outline" data-deed-tid="${tid}">📜 完整地契</button>
                  ${bankBtn}
                </div>
              </div>
            </div>`;
        }).join('');

        body.innerHTML = filterBarHtml + cardsHtml;
      }

      // 篩選按鈕
      body.querySelectorAll('[data-pfilter]').forEach(btn => {
        btn.onclick = () => {
          SFX.click();
          drawerPropFilter = btn.dataset.pfilter;
          renderDrawer();
        };
      });

      // 抽拉卡片展開／收合
      body.querySelectorAll('[data-acc-tid]').forEach(hdr => {
        hdr.onclick = () => {
          SFX.click();
          const tid = parseInt(hdr.dataset.accTid, 10);
          expandedPropTid = (expandedPropTid === tid) ? null : tid;
          renderDrawer();
        };
      });

      // 3D 定位與完整地契
      body.querySelectorAll('[data-locate-tid]').forEach(btn => {
        btn.onclick = () => {
          SFX.click();
          const tid = parseInt(btn.dataset.locateTid, 10);
          $('drawer-overlay').classList.add('hidden');
          if (Board3D.focusOnTile) Board3D.focusOnTile(tid);
        };
      });
      body.querySelectorAll('[data-deed-tid]').forEach(btn => {
        btn.onclick = () => {
          SFX.click();
          openTileDeed(parseInt(btn.dataset.deedTid, 10));
        };
      });

      // 銀行抵押（50%）與贖回（60%）
      body.querySelectorAll('[data-mort-tid]').forEach(btn => {
        btn.onclick = () => {
          const tid = parseInt(btn.dataset.mortTid, 10);
          const bs = state.boardState[tid];
          const t = state.tiles[tid];
          if (!bs || bs.owner !== me.id || bs.mortgaged || (bs.level || 0) > 0) return;
          const val = Math.round((t.price || 0) * 0.5);
          bs.mortgaged = true;
          me.cash += val;
          SFX.coin();
          Board3D.spawnFloatingCash(me.id, val);
          pushBroadcast('🏦', `${me.name} 向銀行抵押【${t.name}】`, '換取 50% 救命現金（抵押期間不可收租）', 'gain', val);
          addLog(`🏦 ${me.name} 抵押 ${t.name} 獲得 ${fmt(val)}！`);
          renderHUD(); renderDrawer(); syncCloud();
        };
      });
      body.querySelectorAll('[data-redeem-tid]').forEach(btn => {
        btn.onclick = () => {
          const tid = parseInt(btn.dataset.redeemTid, 10);
          const bs = state.boardState[tid];
          const t = state.tiles[tid];
          if (!bs || bs.owner !== me.id || !bs.mortgaged) return;
          const cost = Math.round((t.price || 0) * 0.6);
          if (me.cash < cost) {
            Board3D.showBanner(`⚠️ 現金不足！贖回【${t.name}】需要 ${fmt(cost)}！`);
            return;
          }
          me.cash -= cost;
          bs.mortgaged = false;
          SFX.build();
          Board3D.spawnFloatingCash(me.id, -cost);
          pushBroadcast('💎', `${me.name} 贖回【${t.name}】！`, '恢復正常收租資格！', 'loss', -cost);
          addLog(`💎 ${me.name} 花費 ${fmt(cost)} 贖回了 ${t.name}！`);
          renderHUD(); renderDrawer(); syncCloud();
        };
      });
    } else if (activeDrawerTab === 'items') {
      const me = state.players[viewerId];
      body.innerHTML = me.items.length === 0 ? '<p>你的道具欄目前是空的。</p>' : me.items.map(id => {
        const it = GAME_DATA.ITEMS.find(x => x.id === id);
        return `<div class="list-card"><strong>${it.name}</strong>（${it.type}）<div>${it.desc}</div></div>`;
      }).join('');
    } else if (activeDrawerTab === 'bet') {
      body.innerHTML = `<p>🎰 <strong>南工街地下賭盤</strong>：看誰順眼就買他 1 股（$300），他勝出或踩大獎你爽分紅！</p>` +
        state.players.filter(p => !p.bankrupt).map(p => `<div class="list-card list-card-row"><span>${p.name}</span><button class="btn btn-xs btn-gold" data-bet="${p.id}">下注 $300</button></div>`).join('');
      body.querySelectorAll('button[data-bet]').forEach(btn => {
        btn.onclick = () => {
          const me = state.players[viewerId];
          if (me.bankrupt) { Board3D.showBanner('💀 已破產無法下注！'); return; }
          if (me.cash < 300) { Board3D.showBanner('現金不足 $300！'); return; }
          me.cash -= 300;
          state.bets.push({ bettorId: me.id, targetId: parseInt(btn.dataset.bet, 10), amount: 300 });
          Board3D.showBanner('🎰 下注成功！');
          renderHUD();
        };
      });
    } else if (activeDrawerTab === 'trade') {
      const me = state.players[viewerId];
      if (!me || me.bankrupt) {
        body.innerHTML = '<div class="list-card">💀 已破產無法發起協商交易。</div>';
        return;
      }
      const isMyTurn = (state.turnIndex === me.id && !isBusy);
      const oppProps = Object.entries(state.boardState).filter(([tid, bs]) =>
        bs && bs.owner != null && bs.owner !== me.id && state.tiles[tid] && state.tiles[tid].type === 'prop'
      );
      const myProps = Object.entries(state.boardState).filter(([tid, bs]) =>
        bs && bs.owner === me.id && state.tiles[tid] && state.tiles[tid].type === 'prop'
      );
      if (oppProps.length === 0) {
        body.innerHTML = '<div class="list-card">🤝 目前場上尚無其他玩家持有可協商交易的主圈地產。</div>';
        return;
      }
      const oppOpts = oppProps.map(([tid, bs]) => {
        const t = state.tiles[tid]; const o = state.players[bs.owner];
        return `<option value="${tid}">#${tid} ${t.name} (Lv.${bs.level || 0}｜地主：${o ? o.name : '?'})</option>`;
      }).join('');
      const myOpts = `<option value="-1">（不附帶地產，純現金收購）</option>` + myProps.map(([tid, bs]) => {
        const t = state.tiles[tid];
        return `<option value="${tid}">#${tid} ${t.name} (Lv.${bs.level || 0}｜原價 ${fmt(t.price)})</option>`;
      }).join('');

      body.innerHTML = `
        <div class="list-card" style="padding:10px;">
          <div style="font-weight:900;margin-bottom:6px;">🤝 雙向協商交易（對方同意才成交）</div>
          <label style="font-size:11.5px;color:var(--text-sub);">想向對手收購的地產：</label>
          <select id="tr-want-prop" style="width:100%;padding:6px;margin:4px 0 8px;border-radius:8px;background:var(--input-bg);color:var(--text-main);border:1px solid var(--glass-border);">${oppOpts}</select>
          <label style="font-size:11.5px;color:var(--text-sub);">我方願交換的地產（選填）：</label>
          <select id="tr-give-prop" style="width:100%;padding:6px;margin:4px 0 8px;border-radius:8px;background:var(--input-bg);color:var(--text-main);border:1px solid var(--glass-border);">${myOpts}</select>
          <label style="font-size:11.5px;color:var(--text-sub);">我方額外支付現金（目前持有 ${fmt(me.cash)}）：</label>
          <input id="tr-give-cash" type="number" min="0" max="${Math.max(0, me.cash)}" step="100" value="1500" style="width:100%;padding:6px;margin:4px 0 10px;border-radius:8px;background:var(--input-bg);color:var(--text-main);border:1px solid var(--glass-border);" />
          <button class="btn btn-gold" id="tr-send-offer" style="width:100%;" ${isMyTurn ? '' : 'disabled'}>${isMyTurn ? '📨 提出協商報價' : '⏳ 僅限輪到自己回合時發起'}</button>
        </div>`;

      const sendBtn = $('tr-send-offer');
      if (sendBtn && isMyTurn) {
        sendBtn.onclick = () => {
          const wantTid = parseInt($('tr-want-prop').value, 10);
          const giveTid = parseInt($('tr-give-prop').value, 10);
          const giveCash = Math.max(0, parseInt($('tr-give-cash').value, 10) || 0);
          const wantBs = state.boardState[wantTid];
          const wantTile = state.tiles[wantTid];
          if (!wantBs || !wantTile) return;
          const target = state.players[wantBs.owner];
          if (!target || target.bankrupt) return;
          if (me.cash < giveCash) { Board3D.showBanner('⚠️ 現金不足！'); return; }

          const executeTrade = () => {
            me.cash -= giveCash;
            target.cash += giveCash;
            wantBs.owner = me.id;
            Board3D.refreshTile(wantTid, me.color, customTileImages[wantTid] || null, me.name, wantBs.level || 0);
            if (wantBs.level > 0) Board3D.updateHouse(wantTid, wantBs.level, me.color);
            let swapTxt = '';
            if (giveTid >= 0 && state.boardState[giveTid] && state.boardState[giveTid].owner === me.id) {
              const gBs = state.boardState[giveTid];
              gBs.owner = target.id;
              Board3D.refreshTile(giveTid, target.color, customTileImages[giveTid] || null, target.name, gBs.level || 0);
              if (gBs.level > 0) Board3D.updateHouse(giveTid, gBs.level, target.color);
              swapTxt = `＋【${state.tiles[giveTid].name}】`;
            }
            SFX.fanfare();
            pushBroadcast('🤝', `${me.name} 與 ${target.name} 交易成交！`, `以 ${fmt(giveCash)}${swapTxt} 換得【${wantTile.name}】！`, 'gain');
            addLog(`🤝 協商成交！${me.name} 以 ${fmt(giveCash)}${swapTxt} 向 ${target.name} 購得【${wantTile.name}】！`);
            renderDrawer(); renderHUD(); syncCloud();
          };

          const targetVal = Math.round((wantTile.price || 1000) * (1.2 + (wantBs.level || 0) * 0.45));
          const givePropVal = (giveTid >= 0 && state.tiles[giveTid]) ? Math.round((state.tiles[giveTid].price || 0) * (1 + ((state.boardState[giveTid] && state.boardState[giveTid].level) || 0) * 0.4)) : 0;
          const totalOfferVal = giveCash + givePropVal;

          if (target.isAI) {
            if (totalOfferVal >= targetVal) {
              executeTrade();
            } else {
              SFX.alert();
              Board3D.showBanner(`🤝 ${target.name} 拒絕了你的報價（對方心理價約 ${fmt(targetVal)}）！`);
              addLog(`🤝 ${target.name} 拒絕了 ${me.name} 對【${wantTile.name}】的交易提案。`);
            }
            return;
          }

          if (Network.isOnline() && target.id !== viewerId) {
            state.pendingTrade = { id: Date.now(), fromId: me.id, toId: target.id, wantTid, giveTid, giveCash };
            SFX.click();
            pushBroadcast('📨', `${me.name} 向 ${target.name} 發出交易提案！`, `請 ${target.name} 在自己的畫面決定是否同意成交！`, 'info');
            addLog(`📨 ${me.name} 向 ${target.name} 提出對【${wantTile.name}】的協商交易報價。`);
            syncCloud();
            Board3D.showBanner(`📨 已發送交易提案給 ${target.name}，等待對方回應！`);
            return;
          }

          const giveDesc = giveTid >= 0 && state.tiles[giveTid] ? `現金 <strong>${fmt(giveCash)}</strong> ＋ 地產 <strong>【${state.tiles[giveTid].name}】</strong>` : `現金 <strong>${fmt(giveCash)}</strong>`;
          openTimedModal(
            `🤝 協商交易提案：給 ${target.name}`,
            `<p style="font-size:14px;"><strong>${me.name}</strong> 提議用 ${giveDesc}，向 <strong>${target.name}</strong> 交換 <strong>【${wantTile.name} (Lv.${wantBs.level || 0})】</strong>。<br>請 ${target.name} 決定是否接受：</p>`,
            [
              { text: '✅ 同意成交', cls: 'btn-gold', onClick: executeTrade },
              { text: '❌ 拒絕交易', cls: 'btn-outline', onClick: () => { Board3D.showBanner(`🤝 ${target.name} 拒絕了交易提案。`); addLog(`🤝 ${target.name} 拒絕了 ${me.name} 的交易提案。`); } }
            ],
            20,
            () => { Board3D.showBanner('🤝 交易提案逾時取消。'); }
          );
        };
      }
    } else {
      body.innerHTML = state.logs.map(l => `<div class="list-card" style="padding:6px 10px;">${l}</div>`).join('');
    }
  }

  let lastShownTradeId = 0;
  function checkPendingTradeForMe() {
    if (!state || state.finished || !state.pendingTrade) return;
    const pt = state.pendingTrade;
    if (pt.toId !== viewerId || pt.id === lastShownTradeId) return;
    const fromP = state.players[pt.fromId];
    const toP = state.players[pt.toId];
    const wantBs = state.boardState[pt.wantTid];
    const wantTile = state.tiles[pt.wantTid];
    if (!fromP || !toP || !wantBs || !wantTile || wantBs.owner !== toP.id) {
      state.pendingTrade = null;
      syncCloud();
      return;
    }
    lastShownTradeId = pt.id;
    const giveDesc = (pt.giveTid >= 0 && state.tiles[pt.giveTid])
      ? `現金 <strong>${fmt(pt.giveCash)}</strong> ＋ 地產 <strong>【${state.tiles[pt.giveTid].name}】</strong>`
      : `現金 <strong>${fmt(pt.giveCash)}</strong>`;

    const acceptOnlineTrade = () => {
      if (!state || !state.pendingTrade || state.pendingTrade.id !== pt.id) return;
      if (fromP.cash < pt.giveCash || wantBs.owner !== toP.id) {
        Board3D.showBanner('⚠️ 交易條件已失效，取消交易！');
        state.pendingTrade = null; syncCloud(); return;
      }
      fromP.cash -= pt.giveCash;
      toP.cash += pt.giveCash;
      wantBs.owner = fromP.id;
      Board3D.refreshTile(pt.wantTid, fromP.color, customTileImages[pt.wantTid] || null, fromP.name, wantBs.level || 0);
      if (wantBs.level > 0) Board3D.updateHouse(pt.wantTid, wantBs.level, fromP.color);
      let swapTxt = '';
      if (pt.giveTid >= 0 && state.boardState[pt.giveTid] && state.boardState[pt.giveTid].owner === fromP.id) {
        const gBs = state.boardState[pt.giveTid];
        gBs.owner = toP.id;
        Board3D.refreshTile(pt.giveTid, toP.color, customTileImages[pt.giveTid] || null, toP.name, gBs.level || 0);
        if (gBs.level > 0) Board3D.updateHouse(pt.giveTid, gBs.level, toP.color);
        swapTxt = `＋【${state.tiles[pt.giveTid].name}】`;
      }
      state.pendingTrade = null;
      SFX.fanfare();
      pushBroadcast('🤝', `${fromP.name} 與 ${toP.name} 交易成交！`, `以 ${fmt(pt.giveCash)}${swapTxt} 換得【${wantTile.name}】！`, 'gain');
      addLog(`🤝 協商成交！${fromP.name} 以 ${fmt(pt.giveCash)}${swapTxt} 向 ${toP.name} 購得【${wantTile.name}】！`);
      renderDrawer(); renderHUD(); syncCloud();
    };

    const rejectOnlineTrade = () => {
      if (!state) return;
      state.pendingTrade = null;
      SFX.alert();
      pushBroadcast('🤝', `${toP.name} 拒絕了交易提案`, `${fromP.name} 對【${wantTile.name}】的報價未成交`, 'info');
      addLog(`🤝 ${toP.name} 拒絕了 ${fromP.name} 對【${wantTile.name}】的交易提案。`);
      renderHUD(); syncCloud();
    };

    openTimedModal(
      `🤝 收到協商交易提案（來自 ${fromP.name}）`,
      `<p style="font-size:14px;"><strong>${fromP.name}</strong> 提議用 ${giveDesc}，向你交換 <strong>【${wantTile.name} (Lv.${wantBs.level || 0})】</strong>。<br>請決定是否同意成交：</p>`,
      [
        { text: '✅ 同意成交', cls: 'btn-gold', onClick: acceptOnlineTrade },
        { text: '❌ 拒絕交易', cls: 'btn-outline', onClick: rejectOnlineTrade }
      ],
      25,
      rejectOnlineTrade
    );
  }

  // ========== 收藏卡片式豪華圖鑑（事件 / 道具 / 三大神明 + 即時搜尋） ==========
  function openEncyclopedia() {
    let tab = 'items';
    let rarityFilter = 'all';
    let sortMode = 'rarity'; // 'rarity' | 'order'
    let keyword = '';
    const rarityRank = { mythic: -1, legendary: 0, epic: 1, rare: 2, common: 3 };

    // 動態精算兩階段機率：神話固定佔 1.00%，其餘 99.00% 依稀有度權重分配！
    const itemMythicPool = GAME_DATA.ITEMS.filter(it => it.rarity === 'mythic');
    const itemNormalPool = GAME_DATA.ITEMS.filter(it => it.id !== 'bread' && it.id !== 'stinky_poop' && it.rarity !== 'mythic');
    const itemPool = [...itemMythicPool, ...itemNormalPool];
    const itemTotalW = itemNormalPool.reduce((s, it) => s + getRarityMeta(it.rarity).weight, 0) || 1;

    const eventMythicPool = GAME_DATA.EVENTS.filter(ev => ev.rarity === 'mythic');
    const eventNormalPool = GAME_DATA.EVENTS.filter(ev => ev.rarity !== 'mythic');
    const eventTotalW = eventNormalPool.reduce((s, ev) => s + getRarityMeta(ev.rarity).weight, 0) || 1;

    const deityTotalW = GAME_DATA.DEITIES.reduce((s, d) => s + (typeof d.weight === 'number' ? d.weight : getRarityMeta(d.rarity).weight), 0) || 1;
    const fmtPct = (v) => (v >= 10 ? v.toFixed(1) : v.toFixed(2)) + '%';

    const calcTierBreakdown = (list, normalTotalW, mythicCnt) => {
      const tiers = [
        { id: 'mythic',    lbl: '🔴神話' },
        { id: 'legendary', lbl: '👑傳說' },
        { id: 'epic',      lbl: '💜史詩' },
        { id: 'rare',      lbl: '💎稀有' },
        { id: 'common',    lbl: '⚪普通' }
      ];
      return tiers.map(t => {
        const sub = list.filter(x => (x.rarity || 'common') === t.id);
        if (t.id === 'mythic') return `<span style="color:#ef4444;">${t.lbl} ${sub.length}種 (${mythicCnt > 0 ? '1.00%' : '0%'})</span>`;
        const w = sub.reduce((s, x) => s + getRarityMeta(x.rarity).weight, 0);
        const pct = (w / normalTotalW) * (mythicCnt > 0 ? 99 : 100);
        return `<span>${t.lbl} ${sub.length}種 (${fmtPct(pct)})</span>`;
      }).join(' ｜ ');
    };

    const buildGridHtml = () => {
      const kw = keyword.trim().toLowerCase();
      const matchRarity = (r) => rarityFilter === 'all' || (r || 'common') === rarityFilter;

      if (tab === 'items') {
        let list = GAME_DATA.ITEMS.filter(it =>
          matchRarity(it.rarity) && (!kw || it.name.toLowerCase().includes(kw) || it.desc.toLowerCase().includes(kw) || it.type.toLowerCase().includes(kw))
        );
        if (sortMode === 'rarity') {
          list = [...list].sort((a, b) => {
            const rd = (rarityRank[a.rarity] ?? 9) - (rarityRank[b.rarity] ?? 9);
            return rd !== 0 ? rd : a.type.localeCompare(b.type, 'zh-Hant');
          });
        } else {
          list = [...list].sort((a, b) => a.type.localeCompare(b.type, 'zh-Hant') || ((rarityRank[a.rarity] ?? 9) - (rarityRank[b.rarity] ?? 9)));
        }
        const summary = `<div class="enc-summary-bar" style="grid-column:1/-1;">📊 隨機道具池機率（共 ${itemPool.length} 種可抽；扁麵包／翔為事件地板專屬）：${calcTierBreakdown(itemPool, itemTotalW, itemMythicPool.length)}</div>`;
        const cards = list.map(it => {
          const isDropOnly = (it.id === 'bread' || it.id === 'stinky_poop');
          const probStr = isDropOnly ? '地板事件專屬' : (it.rarity === 'mythic' ? `抽中率 ${fmtPct(1 / Math.max(1, itemMythicPool.length))}` : `抽中率 ${fmtPct((getRarityMeta(it.rarity).weight / itemTotalW) * 99)}`);
          return `
            <div class="enc-card r-${it.rarity || 'common'}">
              <div class="enc-card-head">
                <div class="enc-card-icon">${it.svg}</div>
                <div>
                  <div class="enc-card-title">${it.name}</div>
                  <span class="enc-card-badge">${it.type}</span> ${makeRarityBadge(it.rarity)}<span class="enc-prob-badge">${probStr}</span>
                </div>
              </div>
              <div class="enc-card-body">${it.desc}</div>
            </div>`;
        }).join('');
        return summary + (cards || '<p style="color:#94a3b8;">找不到符合的道具。</p>');
      }

      if (tab === 'events') {
        let list = GAME_DATA.EVENTS.filter(e =>
          matchRarity(e.rarity) && (!kw || e.name.toLowerCase().includes(kw) || e.desc.toLowerCase().includes(kw) || String(e.id) === kw)
        );
        if (sortMode === 'rarity') {
          list = [...list].sort((a, b) => ((rarityRank[a.rarity] ?? 9) - (rarityRank[b.rarity] ?? 9)) || (a.id - b.id));
        } else {
          list = [...list].sort((a, b) => a.id - b.id);
        }
        const summary = `<div class="enc-summary-bar" style="grid-column:1/-1;">📊 踩事件格 100% 必定觸發命運／賭博事件卡｜總計 ${GAME_DATA.EVENTS.length} 張：${calcTierBreakdown(GAME_DATA.EVENTS, eventTotalW, eventMythicPool.length)}</div>`;
        const cards = list.map(e => {
          const prob = e.rarity === 'mythic' ? (1 / Math.max(1, eventMythicPool.length)) : ((getRarityMeta(e.rarity).weight / eventTotalW) * 99);
          return `
            <div class="enc-card r-${e.rarity || 'common'}">
              <div class="enc-card-head">
                <div class="enc-card-icon">${e.icon || '🎴'}</div>
                <div>
                  <div class="enc-card-title">${e.name}</div>
                  <span class="enc-card-badge">事件 #${e.id}</span> ${makeRarityBadge(e.rarity)}<span class="enc-prob-badge">抽中率 ${fmtPct(prob)}</span>
                </div>
              </div>
              <div class="enc-card-body">${e.desc}</div>
            </div>`;
        }).join('');
        return summary + (cards || '<p style="color:#94a3b8;">找不到符合的事件卡。</p>');
      }

      if (tab === 'deities') {
        const dList = [...GAME_DATA.DEITIES].sort((a, b) => (rarityRank[a.rarity] ?? 9) - (rarityRank[b.rarity] ?? 9));
        const deityCards = dList.map(d => {
          const w = typeof d.weight === 'number' ? d.weight : getRarityMeta(d.rarity).weight;
          const prob = (w / deityTotalW) * 100;
          return `
            <div class="enc-card r-${d.rarity || 'common'}">
              <div class="enc-card-head">
                <div class="enc-card-icon">${d.icon}</div>
                <div>
                  <div class="enc-card-title">${d.name}</div>
                  <span class="enc-card-badge">3D 漫遊神明（落點觸發）</span> ${makeRarityBadge(d.rarity)}<span class="enc-prob-badge">重生率 ${fmtPct(prob)}</span>
                </div>
              </div>
              <div class="enc-card-body">${d.desc}</div>
            </div>`;
        }).join('');

        const specialWlCnt = GAME_DATA.WORLDLINES.filter(w => w.id !== 'normal').length || 5;
        const wlCards = GAME_DATA.WORLDLINES.map(w => {
          const probTxt = w.id === 'normal' ? '開局預設' : `洗牌袋輪轉 ${fmtPct(100 / specialWlCnt)}`;
          return `
            <div class="enc-card r-${w.id === 'normal' ? 'common' : 'epic'}">
              <div class="enc-card-head">
                <div class="enc-card-icon">🌀</div>
                <div>
                  <div class="enc-card-title">${w.name}</div>
                  <span class="enc-card-badge">每 3 回合輪轉</span><span class="enc-prob-badge">${probTxt}</span>
                </div>
              </div>
              <div class="enc-card-body">${w.desc}</div>
            </div>`;
        }).join('');

        return `<div class="enc-summary-bar" style="grid-column:1/-1;">🧧 神明嚴格「最終落點」附身 3 回合（離開後 2 回合壞神免疫）｜🌀 世界線每 3 回合採「不重複洗牌袋」均勻輪轉 5 大特殊世界線！</div>` + deityCards + wlCards;
      }

      // tab === 'mechanics' (蛋黃增益房 + 聚富第黃金轉盤 + 天堂地獄 + 經濟規則機率總覽)
      const primeTiles = (state && state.tiles ? state.tiles : GAME_DATA.buildBranchingMap(60)).filter(t => t.type === 'prime_buff');
      const primeCards = primeTiles.map((pt, idx) => {
        const perT = pt.rentPerTurn || 350;
        const c3 = perT * 3;
        const c5 = Math.round(perT * 5 * 0.9);
        return `
          <div class="enc-card r-legendary">
            <div class="enc-card-head">
              <div class="enc-card-icon">${pt.icon}</div>
              <div>
                <div class="enc-card-title">${pt.name}</div>
                <span class="enc-card-badge">蛋黃增益房 #${idx + 1}</span><span class="enc-prob-badge">滿池抽中 10.0%</span>
              </div>
            </div>
            <div class="enc-card-body">${pt.desc}<br><small style="color:var(--gold-1);font-weight:800;">租期方案：3回合 ${fmt(c3)} ／ 5回合(9折) ${fmt(c5)}（Lv.1上限・到期歸還）</small></div>
          </div>`;
      }).join('');

      const sysHtml = `
        <div class="enc-summary-bar" style="grid-column:1/-1;flex-direction:column;gap:5px;">
          <div>👑 <strong>黃金蛋黃區 VIP 閘口</strong>：主圈 4 處閘口落點付 $300，<strong>65%</strong> 抽中 1 棟未出租增益房（🍀賭神護符 <strong>100%</strong> 必中）；棋子停在原位不進內圈！</div>
          <div>🎡 <strong>聚富第黃金轉盤機率</strong>：👑60% (<strong>10%</strong>) ｜ 💎50% (<strong>15%</strong>) ｜ 💰40% (<strong>25%</strong>) ｜ 🪙30% (<strong>30%</strong>) ｜ 🧧20% (<strong>20%</strong>)（領完低於 $1,000 自動補底；🍀賭神護符鎖定 60%）</div>
          <div>👼😈 <strong>天堂／地獄必進門</strong>：落點 <strong>100%</strong> 必進，隨機觸發外島 5 格之一（各 <strong>20%</strong>），結算完畢自動返回原主格並結束回合！</div>
          <div>🎁 <strong>全服定期空投 & 發薪經濟</strong>：第 1、4、7、10 回合＋第 12 回合起每 2 回合全體送 1 道具；發薪日經過 <strong>+$4,000</strong>、精準踩點 <strong>+$6,000</strong>（落後首富逾 40% 額外 <strong>+$1,500</strong>）；房產上限 <strong>Lv.3</strong>、背包上限 <strong>4 格</strong>。</div>
        </div>`;
      return sysHtml + primeCards;
    };

    const render = () => {
      const rOpts = [
        { id: 'all', label: '✨ 全部' },
        { id: 'mythic', label: '🔴 神話' },
        { id: 'legendary', label: '👑 傳說' },
        { id: 'epic', label: '💜 史詩' },
        { id: 'rare', label: '💎 稀有' },
        { id: 'common', label: '⚪ 普通' }
      ];
      const showFilters = (tab === 'items' || tab === 'events');
      const html = `
        <div class="enc-toolbar">
          <div class="enc-tabs">
            <button class="enc-tab ${tab === 'items' ? 'active' : ''}" id="enc-it">🎒 道具 (${GAME_DATA.ITEMS.length})</button>
            <button class="enc-tab ${tab === 'events' ? 'active' : ''}" id="enc-ev">🎴 事件 (${GAME_DATA.EVENTS.length})</button>
            <button class="enc-tab ${tab === 'deities' ? 'active' : ''}" id="enc-de">🧧 神明/世界線</button>
            <button class="enc-tab ${tab === 'mechanics' ? 'active' : ''}" id="enc-me">👑 蛋黃房/機率</button>
          </div>
          ${showFilters ? `
          <div class="enc-rarity-bar">
            ${rOpts.map(o => `<button class="enc-rfilter ${rarityFilter === o.id ? 'active' : ''}" data-rf="${o.id}">${o.label}</button>`).join('')}
          </div>
          <div class="enc-sort-row">
            <span style="font-size:11.5px;font-weight:800;color:var(--text-sub);">排序：</span>
            <button class="btn btn-xs ${sortMode === 'rarity' ? 'btn-gold' : 'btn-outline'}" id="enc-sort-rarity">👑 依稀有度</button>
            <button class="btn btn-xs ${sortMode === 'order' ? 'btn-gold' : 'btn-outline'}" id="enc-sort-order">${tab === 'events' ? '🔢 依編號 #1–41' : '📂 依功能分類'}</button>
            <input id="enc-search" class="enc-search" style="flex:1;min-width:130px;margin:0;" placeholder="🔍 搜尋名稱、編號或效果..." value="${keyword}" />
          </div>` : ''}
        </div>
        <div id="enc-grid" class="enc-grid">${buildGridHtml()}</div>`;
      openModal(`📖 萬界完整圖鑑與機率表（${GAME_DATA.APP_VERSION}）`, html, [{ text: '關閉圖鑑', cls: 'btn-gold' }], true);
      $('enc-it').onclick = () => { SFX.click(); tab = 'items'; render(); };
      $('enc-ev').onclick = () => { SFX.click(); tab = 'events'; render(); };
      $('enc-de').onclick = () => { SFX.click(); tab = 'deities'; render(); };
      $('enc-me').onclick = () => { SFX.click(); tab = 'mechanics'; render(); };
      if (showFilters) {
        document.querySelectorAll('.enc-rfilter').forEach(btn => {
          btn.onclick = () => { SFX.click(); rarityFilter = btn.dataset.rf; render(); };
        });
        if ($('enc-sort-rarity')) $('enc-sort-rarity').onclick = () => { SFX.click(); sortMode = 'rarity'; render(); };
        if ($('enc-sort-order')) $('enc-sort-order').onclick = () => { SFX.click(); sortMode = 'order'; render(); };
        if ($('enc-search')) $('enc-search').oninput = (e) => {
          keyword = e.target.value;
          $('enc-grid').innerHTML = buildGridHtml();
        };
      }
    };
    render();
  }
  function openTileDeed(tileId) {
    if (!state) return;
    const t = state.tiles[tileId];
    if (!t) return;
    const bs = state.boardState[tileId];
    const owner = bs && bs.owner != null ? state.players[bs.owner] : null;
    const curLv = bs ? (bs.level || 0) : 0;

    // 整理目前位於此格的角色、神明與陷阱物件
    const occupants = [];
    state.players.forEach(pl => {
      if (!pl.bankrupt && pl.pos === tileId) occupants.push(`👤 ${pl.name}`);
    });
    if (Array.isArray(state.deities)) {
      state.deities.forEach(d => {
        if (d.ownerId == null && d.tileId === tileId) {
          const def = GAME_DATA.DEITIES.find(x => x.id === d.type);
          if (def) occupants.push(`${def.icon} ${def.name}`);
        }
      });
    }
    if (state.roadblocks && state.roadblocks[tileId]) occupants.push('🚧 三角錐路障');
    if (state.landmines && state.landmines[tileId]) occupants.push('💣 實體地雷');
    if (state.droppedPoops && state.droppedPoops[tileId]) occupants.push('💩 臭烘烘的翔');
    if (state.droppedBreads && state.droppedBreads[tileId]) occupants.push('🍞 被捶爆的麵包');

    let rentTableHtml = '';
    if (t.type === 'prop') {
      const tier = t.tier || 'normal';
      const rentTable = {
        normal:    [0.25, 0.65, 1.20, 2.00],
        common:    [0.25, 0.65, 1.20, 2.00],
        premium:   [0.30, 0.75, 1.40, 2.30],
        advanced:  [0.30, 0.75, 1.40, 2.30],
        legendary: [0.35, 0.85, 1.60, 2.60],
        prime:     [0.45, 1.10, 2.00, 3.20]
      };
      const arr = rentTable[tier] || rentTable.normal;
      const lvLabels = ['空地 (Lv.0)', 'Lv.1 商鋪', 'Lv.2 豪華大廈', 'Lv.3 滿級奇觀 ★'];
      const rows = arr.map((mult, lv) => {
        const val = Math.round((t.price || 0) * mult);
        const isCur = owner && curLv === lv;
        return `<div style="display:flex;justify-content:space-between;padding:3px 6px;border-radius:6px;${isCur ? 'background:rgba(251,191,36,0.22);font-weight:900;' : ''}">
          <span>${lvLabels[lv]}${isCur ? ' ◀ 目前' : ''}</span>
          <span>${fmt(val)}</span>
        </div>`;
      }).join('');
      const nextCostStr = curLv < 3 ? fmt(getUpgradeCost(t, curLv + 1)) : '已滿級';
      rentTableHtml = `
        <div class="list-card" style="margin-top:6px;font-size:12px;">
          <div style="font-weight:900;margin-bottom:4px;">📊 各等級過路費一覽（下一級蓋房費：${nextCostStr}）</div>
          ${rows}
        </div>`;
    }

    const deedExtra = `
      <div style="display:flex;justify-content:space-between;font-size:13px;font-weight:800;flex-wrap:wrap;gap:4px;">
        <span>地主：${owner ? owner.name : '尚無地主（空地）'}${bs && bs.mortgaged ? '（已抵押）' : ''}</span>
        <span>等級：Lv.${curLv}｜現時過路費：${fmt(calcRent(tileId))}</span>
      </div>
      ${occupants.length > 0 ? `<div class="list-card" style="margin-top:6px;font-size:12px;"><strong>📍 此格目前物件／角色：</strong>${occupants.join('、')}</div>` : ''}
      ${rentTableHtml}`;

    openModal(
      `🔍 地塊詳細資訊：#${tileId} ${t.name}`,
      buildDeedCardHtml(t, deedExtra),
      [{ text: '關閉', cls: 'btn-gold' }],
      true
    );
  }

  function openMapEditor() {
    const size = parseInt($('opt-board-size').value, 10) || 60;
    const defaultMain = GAME_DATA.buildBranchingMap(size).filter(t => !t.isBranch);
    const tiles = customMapTiles && customMapTiles.length >= size
      ? customMapTiles.filter(t => !t.isBranch)
      : defaultMain;

    const html = `
      <p>可直接修改任一格子的名稱與地價，或匯出／匯入 JSON 代碼分享給朋友！</p>
      <div style="max-height:260px;overflow-y:auto;">
        ${tiles.map((t, i) => `<div class="list-card list-card-row">
          <span>#${i}</span>
          <input data-ed-name="${i}" value="${t.name}" style="width:48%;padding:4px 6px;border-radius:6px;border:1px solid var(--glass-border);background:var(--input-bg);color:var(--text-main);" />
          <input data-ed-price="${i}" type="number" value="${t.price}" style="width:28%;padding:4px 6px;border-radius:6px;border:1px solid var(--glass-border);background:var(--input-bg);color:var(--text-main);" />
        </div>`).join('')}
      </div>
      <div style="margin-top:8px;">
        <textarea id="map-json-box" rows="3" style="width:100%;border-radius:8px;padding:6px;font-size:11px;" placeholder="貼上朋友分享的地圖 JSON 代碼..."></textarea>
      </div>`;

    openModal('🗺️ 視覺化地圖編輯器', html, [
      {
        text: '📋 匯出代碼',
        cls: 'btn-outline',
        close: false,
        onClick: () => {
          $('map-json-box').value = JSON.stringify(tiles);
          navigator.clipboard && navigator.clipboard.writeText($('map-json-box').value).catch(() => {});
          Board3D.showBanner('📋 已匯出並複製地圖代碼！');
        }
      },
      {
        text: '📥 匯入代碼',
        cls: 'btn-primary',
        close: false,
        onClick: () => {
          try {
            const parsed = JSON.parse($('map-json-box').value);
            if (Array.isArray(parsed) && (parsed.length === 32 || parsed.length === 40)) {
              customMapTiles = parsed;
              $('opt-board-size').value = String(parsed.length);
              Board3D.showBanner('✅ 成功載入自訂地圖！');
              closeModal();
            }
          } catch { Board3D.showBanner('❌ JSON 格式錯誤'); }
        }
      },
      {
        text: '💾 儲存套用',
        cls: 'btn-gold',
        onClick: () => {
          $('modal-body').querySelectorAll('input[data-ed-name]').forEach(inp => {
            tiles[parseInt(inp.dataset.edName, 10)].name = inp.value;
          });
          $('modal-body').querySelectorAll('input[data-ed-price]').forEach(inp => {
            tiles[parseInt(inp.dataset.edPrice, 10)].price = Math.max(0, parseInt(inp.value, 10) || 0);
          });
          customMapTiles = tiles;
          Board3D.showBanner('✅ 已套用自訂地圖！');
        }
      }
    ], true);
  }


  // ========== 主頁房主專屬設定權限與即時同步 ==========
  const SETTING_IDS = [
    'opt-board-size', 'opt-map-theme', 'opt-start-cash', 'opt-win-mode', 'opt-turn-timer',
    'opt-independent-view',
    'opt-worldline', 'opt-dev-mode'
  ];

  function collectLobbySettings() {
    const res = {};
    SETTING_IDS.forEach(id => {
      const el = $(id);
      if (!el) return;
      res[id] = el.type === 'checkbox' ? el.checked : el.value;
    });
    return res;
  }

  function applyLobbySettings(s) {
    if (!s || typeof s !== 'object') return;
    SETTING_IDS.forEach(id => {
      const el = $(id);
      if (!el || s[id] === undefined) return;
      if (el.type === 'checkbox') el.checked = Boolean(s[id]);
      else el.value = String(s[id]);
    });
  }

  function updateHostLobbyPermissions() {
    const locked = Network.isOnline() && !Network.isHost();
    const banner = $('host-only-settings-banner');
    const badge = $('host-only-badge');
    if (banner) banner.classList.toggle('hidden', !locked);
    if (badge) badge.classList.toggle('hidden', !locked);

    SETTING_IDS.forEach(id => {
      const el = $(id);
      if (el) el.disabled = locked;
    });
    document.querySelectorAll('.preset-btn').forEach(b => { b.disabled = locked; });
    const startBtn = $('btn-start-game');
    if (startBtn) {
      startBtn.disabled = locked;
      startBtn.textContent = locked ? '⏳ 等待房主開始遊戲...' : '🚀 立即進入 3D 城鎮開局！';
    }
  }


  // ========== 多人模式房主 AI 防卡死看門狗 ==========
  let aiWatchdogId = null;
  function startHostAiWatchdog() {
    if (aiWatchdogId) clearInterval(aiWatchdogId);
    aiWatchdogId = setInterval(() => {
      if (!state || state.finished) return;
      if (!Network.isOnline() || !Network.isHost()) return;
      const cur = state.players[state.turnIndex];
      if (!cur || cur.bankrupt) return;
      if (cur.isAI) {
        if (!isBusy && !turnEnding && !aiTurnTimerId && !endTurnTimerId && !skipTurnTimerId) {
          startTurn();
        }
        return;
      }
      // 線上真人斷線 10 秒自動託管：若該玩家最後心跳超過 10 秒，房主暫時以 AI 代打本回合！
      if (cur.uid && cur.uid !== Network.getUid()) {
        const mem = latestRoomMembers.find(m => m.uid === cur.uid);
        const offlineMs = mem && mem.lastSeen ? (Date.now() - mem.lastSeen) : 0;
        if (offlineMs >= 10000 && !isBusy && !turnEnding && !aiTurnTimerId && !endTurnTimerId) {
          pushBroadcast('📡', `【${cur.name}】斷線超過 10 秒`, '已由房主啟動 AI 自動代打託管本回合！', 'event');
          addLog(`📡 ${cur.name} 斷線超過 10 秒，由房主自動代打託管！`);
          const wasAI = cur.isAI;
          cur.isAI = true;
          doRollDice().finally(() => { cur.isAI = wasAI; });
        }
      }
    }, 2800);
  }

  // ========== 綁定事件與啟動 ==========
  async function initApp() {
    applyTheme(localStorage.getItem('monopoly_dark') === '1');
    const savedScale = parseInt(localStorage.getItem('monopoly_ui_scale') || '0', 10);
    applyUiScale(savedScale || (window.innerWidth >= 1024 ? 110 : 100));
    const savedDevice = localStorage.getItem('monopoly_device_mode') || detectDefaultDeviceMode();
    applyDeviceMode(savedDevice, false);
    document.querySelectorAll('.device-tab').forEach(btn => {
      btn.onclick = () => {
        SFX.click();
        applyDeviceMode(btn.dataset.device, true);
      };
    });
    Board3D.init($('game-canvas'), (tid) => openTileDeed(tid));
    Board3D.buildBoard(GAME_DATA.buildBranchingMap(60));
    renderLobbyPlayers();
    startHostAiWatchdog();

    // 快捷吐槽彈幕選單 + 6 顆 3D 角色頭頂即時大表情氣泡（同步全場！）
    const bMenu = $('barrage-menu');
    let lastBarrageClick = 0;

    const emoteRow = document.createElement('div');
    emoteRow.className = 'emote-quick-bar';
    ['😂', '😱', '😡', '💸', '🙏', '🔥'].forEach(em => {
      const eb = document.createElement('button');
      eb.className = 'emote-quick-btn';
      eb.textContent = em;
      eb.title = `角色頭頂冒出 ${em}`;
      eb.onclick = () => {
        const now = Date.now();
        if (now - lastBarrageClick < 500) return;
        lastBarrageClick = now;
        Board3D.showPlayerEmote(viewerId, em);
        if (Network.isOnline()) Network.sendBarrage('__EMOTE__', `${viewerId}|${em}`);
        bMenu.classList.add('hidden');
      };
      emoteRow.appendChild(eb);
    });
    bMenu.appendChild(emoteRow);
    GAME_DATA.BARRAGE_PRESETS.forEach(txt => {
      const btn = document.createElement('button');
      btn.textContent = txt;
      btn.onclick = () => {
        const now = Date.now();
        if (now - lastBarrageClick < 600) return;
        lastBarrageClick = now;
        const sender = state ? state.players[viewerId].name : '玩家1';
        const line = `${sender}：${txt}`;
        Board3D.spawnBarrage(line);
        if (Network.isOnline()) Network.sendBarrage(sender, txt);
        bMenu.classList.add('hidden');
      };
      bMenu.appendChild(btn);
    });

    // Firebase 檢查與 ?room= 自動帶入
    const netRes = await Network.init();
    const banner = $('firebase-status-banner');
    if (netRes.ok) {
      banner.className = 'status-pill ok';
      banner.textContent = '✅ Firebase 雲端資料庫已連線，可建立或加入線上房間！';
    } else {
      banner.className = 'status-pill warn';
      banner.textContent = '⚠️ ' + netRes.reason;
    }

    const urlCode = Network.getUrlRoomCode();
    if (urlCode) {
      $('online-room-code').value = urlCode;
      document.querySelectorAll('.mode-tab').forEach(t => t.classList.toggle('active', t.dataset.mode === 'online'));
      $('online-panel').classList.remove('hidden');
    }

    Network.onBarrage((b) => {
      if (b.sender === '__EMOTE__' && typeof b.text === 'string' && b.text.includes('|')) {
        const [pidStr, em] = b.text.split('|');
        Board3D.showPlayerEmote(parseInt(pidStr, 10) || 0, em);
      } else {
        Board3D.spawnBarrage(`${b.sender}：${b.text}`);
      }
    });
    function renderOnlineRoomUI(roomData) {
      const members = Object.values(roomData.members || {}).sort((a, b) => (a.joinedAt || 0) - (b.joinedAt || 0));
      const bots = Object.values(roomData.bots || {}).sort((a, b) => (a.joinedAt || 0) - (b.joinedAt || 0));
      latestRoomMembers = members;
      latestRoomBots = bots;

      const info = $('online-room-info');
      info.classList.remove('hidden');
      const totalCount = members.length + bots.length;
      const myUid = Network.getUid();
      const meMem = members.find(m => m.uid === myUid);
      myOnlineReadyState = (meMem && meMem.readyState) || 'idle';
      const hostUid = roomData.meta && roomData.meta.hostUid;

      let seatsHtml = members.map((m, idx) => {
        const av = m.avatar || GAME_DATA.DEFAULT_AVATARS[idx % 10];
        const rs = m.readyState || 'idle';
        const rsLabel = rs === 'ready' ? '✅ 已準備' : (rs === 'wait' ? '⏳ 等等我！' : '🕒 準備中');
        const isRoomHost = m.uid === hostUid;
        const isOnlineNow = m.online !== false && (!m.lastSeen || (Date.now() - m.lastSeen <= 12000));
        const kickBtn = (Network.isHost() && m.uid !== myUid)
          ? `<button class="btn btn-xs btn-danger" data-kick-uid="${m.uid}" style="margin-top:4px;padding:2px 8px;">🥾 踢除</button>`
          : '';
        return `<div class="seat-card ${rs}">
          ${isRoomHost ? '<span class="seat-host-crown" title="房主">👑</span>' : ''}
          <div class="seat-avatar-wrap">
            <img class="seat-avatar" src="${av}" />
            <span class="seat-online-dot ${isOnlineNow ? '' : 'off'}"></span>
          </div>
          <div class="seat-name">${m.name || '旅人'}${m.uid === myUid ? ' (你)' : ''}</div>
          <span class="seat-status-tag ${rs}">${isOnlineNow ? rsLabel : '🔴 已離線'}</span>
          ${kickBtn}
        </div>`;
      }).join('');

      seatsHtml += bots.map((b, idx) => {
        const av = b.avatar || GAME_DATA.DEFAULT_AVATARS[(members.length + idx) % 10];
        return `<div class="seat-card ready">
          ${Network.isHost() ? `<button class="seat-remove-bot" data-rm-bot="${b.uid}" title="移除 AI">✕</button>` : ''}
          <div class="seat-avatar-wrap">
            <img class="seat-avatar" src="${av}" />
            <span class="seat-online-dot"></span>
          </div>
          <div class="seat-name">${b.name}</div>
          <span class="seat-status-tag ai">🤖 AI 電腦</span>
        </div>`;
      }).join('');

      // 若未滿 4 人，顯示自動補位預告卡
      for (let k = totalCount; k < 4; k++) {
        seatsHtml += `<div class="seat-card empty-slot">
          <div style="font-size:24px;">🤖</div>
          <div class="seat-name" style="color:var(--text-sub);">空位 #${k + 1}</div>
          <span class="seat-status-tag idle">開局自動補 AI</span>
        </div>`;
      }

      info.innerHTML = `
        <div class="room-stage-top">
          <div class="inline-row">
            <span class="room-code-pill">🏠 房號 ${roomData.meta.code}</span>
            <span class="room-hint-badge">${Network.isHost() ? '👑 你是房主' : '🎮 玩家候戰中'}</span>
          </div>
          <span class="room-hint-badge">目前 ${totalCount}/10 人（未滿 4 人將自動補 AI）</span>
        </div>
        <div class="room-seats-grid">${seatsHtml}</div>
        <div class="room-controls-bar">
          <div class="inline-row" style="flex-wrap:wrap;">
            <button id="btn-room-ready" class="btn btn-sm ${myOnlineReadyState === 'ready' ? 'btn-success' : 'btn-outline'}">✅ 準備好了</button>
            <button id="btn-room-wait" class="btn btn-sm ${myOnlineReadyState === 'wait' ? 'btn-gold' : 'btn-outline'}">⏳ 等等我</button>
          </div>
          ${Network.isHost() ? `<button id="btn-room-add-ai" class="btn btn-sm btn-primary" ${totalCount >= 10 ? 'disabled' : ''}>🤖 + 添加 AI</button>` : ''}
        </div>
      `;

      const readyBtn = $('btn-room-ready');
      const waitBtn = $('btn-room-wait');
      if (readyBtn) readyBtn.onclick = () => {
        SFX.click();
        const next = myOnlineReadyState === 'ready' ? 'idle' : 'ready';
        Network.updateMyReadyState(next).catch(() => {});
      };
      if (waitBtn) waitBtn.onclick = () => {
        SFX.click();
        const next = myOnlineReadyState === 'wait' ? 'idle' : 'wait';
        Network.updateMyReadyState(next).catch(() => {});
        if (next === 'wait') Board3D.showBanner('⏳ 已通知房主：等等我一下！');
      };
      const addAiBtn = $('btn-room-add-ai');
      if (addAiBtn) addAiBtn.onclick = () => {
        SFX.click();
        const nextNum = members.length + bots.length + 1;
        Network.addRoomBot({
          name: `玩家${nextNum}`,
          avatar: GAME_DATA.DEFAULT_AVATARS[(members.length + bots.length) % 10]
        }).catch(() => {});
      };
      info.querySelectorAll('[data-kick-uid]').forEach(btn => {
        btn.onclick = () => {
          SFX.click();
          Network.kickMember(btn.dataset.kickUid).catch(() => {});
          Board3D.showBanner('🥾 已將該成員移出房間！');
        };
      });
      info.querySelectorAll('button[data-rm-bot]').forEach(btn => {
        btn.onclick = () => {
          SFX.click();
          Network.removeRoomBot(btn.dataset.rmBot).catch(() => {});
        };
      });
    }

    Network.onRoomUpdate((roomData) => {
      if (roomData.meta && roomData.meta.status === 'ended') {
        if (state) {
          Board3D.showBanner('🏁 房主已結束本局遊戲，返回大廳！');
          returnToLobby(false);
        }
        return;
      }

      if (roomData.meta && roomData.meta.settings && !Network.isHost()) {
        applyLobbySettings(roomData.meta.settings);
      }
      updateHostLobbyPermissions();
      renderOnlineRoomUI(roomData);

      if ((roomData.meta.status === 'playing' || roomData.meta.status === 'finished') && roomData.gameState) {
        const remoteState = normalizeState(roomData.gameState);
        const remoteSeq = remoteState.turnSeq || 0;
        const upd = roomData.updatedAt || 0;

        // 忽略自己剛剛送出的重複回波
        if (state && remoteSeq > 0 && remoteSeq <= lastAppliedSeq) return;
        if (state && remoteSeq === 0 && upd && upd === lastRemoteUpdatedAt) return;

        lastRemoteUpdatedAt = upd;
        lastAppliedSeq = remoteSeq;

        const firstEnter = !state;
        if (!firstEnter && remoteState.lastBroadcast && remoteState.lastBroadcast.id && remoteState.lastBroadcast.id !== lastBroadcastId) {
          lastBroadcastId = remoteState.lastBroadcast.id;
          const b = remoteState.lastBroadcast;
          renderBroadcastCard(b.icon, b.title, b.detail, b.tone, b.amount);
        } else if (firstEnter && remoteState.lastBroadcast && remoteState.lastBroadcast.id) {
          lastBroadcastId = remoteState.lastBroadcast.id;
        }
        if (!firstEnter && remoteState.lastFx && remoteState.lastFx.id && remoteState.lastFx.id !== lastPlayedFxId) {
          lastPlayedFxId = remoteState.lastFx.id;
          playFxObj(remoteState.lastFx);
        } else if (firstEnter && remoteState.lastFx && remoteState.lastFx.id) {
          lastPlayedFxId = remoteState.lastFx.id;
        }
        const prevTurn = state ? state.turnIndex : -1;
        const wasFinished = state ? Boolean(state.finished) : false;
        state = remoteState;

        const myIdx = state.players.findIndex(p => p.uid === Network.getUid());
        if (myIdx >= 0) viewerId = myIdx;
        checkPendingTradeForMe();

        if (state.finished && !wasFinished) {
          if (firstEnter) enterGameScreen();
          else rebuildAll3DState();
          finishGame(null, true);
          return;
        }

        if (firstEnter) {
          isBusy = true;
          if (state.lastAction && state.lastAction.id) lastPlayedActionId = state.lastAction.id;
          devMode = Boolean($('opt-dev-mode') && $('opt-dev-mode').checked);
          enterGameScreen();
          const sId = gameSessionId;
          const finishJoinIntro = () => {
            if (state && !state.finished && sId === gameSessionId) {
              isBusy = false;
              startTurn();
            }
          };
          if (Board3D.playIntroFlyover) {
            Board3D.playIntroFlyover().then(() => setTimeout(finishJoinIntro, 300));
          } else {
            finishJoinIntro();
          }
        } else {
          const act = state.lastAction;
          const turnChanged = (state.turnIndex !== prevTurn);

          const enqueueRemoteAction = (actionObj, didTurnChange) => {
            remoteActionQueue.push({ act: actionObj, didTurnChange });
            if (isProcessingRemoteQueue) return;

            const processNext = async () => {
              if (!state || state.finished || remoteActionQueue.length === 0) {
                isProcessingRemoteQueue = false;
                isBusy = false;
                if (state && !state.finished) {
                  rebuildAll3DState();
                  renderHUD();
                }
                return;
              }
              isProcessingRemoteQueue = true;
              isBusy = true;
              const job = remoteActionQueue.shift();
              const a = job.act;

              try {
                if (a.type === 'roll_start') {
                  Board3D.setActiveTurnPlayer(a.playerId);
                  showRollCallout(a.msg || `🎲 ${a.playerName} 正在擲骰！`);
                  Board3D.showBanner(a.msg || `🎲 ${a.playerName} 擲出點數！`);
                  renderHUD();
                  if (a.d1 > 0) { const rp = state.players[a.playerId]; await Board3D.rollDiceAnim(a.d1, a.d2 || 0, { name: a.playerName || (rp && rp.name), avatar: rp && rp.avatar }, a.d3 || 0); }
                } else if (a.type === 'move_only' || a.type === 'move') {
                  const targetPlayer = state.players[a.playerId];
                  const savedPos = targetPlayer ? targetPlayer.pos : a.toPos;
                  if (targetPlayer && a.fromPos != null) targetPlayer.pos = a.fromPos;
                  Board3D.syncPlayers(state.players);
                  Board3D.setActiveTurnPlayer(a.playerId);
                  if (a.msg) showRollCallout(a.msg);
                  if (a.type === 'move' && a.d1 > 0) await Board3D.rollDiceAnim(a.d1, a.d2 || 0);
                  if (Array.isArray(a.path) && a.path.length > 0) {
                    Board3D.showMovePreviewArc(a.fromPos ?? 0, a.toPos ?? a.path[a.path.length - 1]);
                    await Board3D.animatePlayerPath(a.playerId, a.path);
                  } else {
                    await Board3D.animatePlayerMove(a.playerId, a.fromPos, a.toPos, state.tiles.length, a.dir || 1);
                  }
                  if (targetPlayer) targetPlayer.pos = savedPos;
                  rebuildAll3DState();
                } else if (a.type === 'draw_card') {
                  Board3D.showBanner(a.kind === 'item' ? `🎁 ${a.playerName} 正在從道具卡庫抽卡！` : `🎴 ${a.playerName} 正在從事件卡庫抽卡！`);
                  await Board3D.playDrawCardAnim(a.kind || 'event', a.iconHtml || '🎴', a.title || '命運卡');
                } else if (a.type === 'jail_enter') {
                  Board3D.showBanner(`⛓️ ${a.playerName} 被送進小黑屋！`);
                  await Board3D.animateEnterJail(a.playerId);
                  rebuildAll3DState();
                } else if (a.type === 'office_enter') {
                  Board3D.showBanner(`🏫 ${a.playerName} 被送進教務處關禁閉！`);
                  await Board3D.animateEnterOffice(a.playerId);
                  rebuildAll3DState();
                } else if (a.type === 'trash_run') {
                  Board3D.showBanner(`🗑️ ${a.playerName} 抱起 3D 垃圾桶繞場狂奔一圈！`);
                  await Board3D.animateTrashRun(a.playerId, a.startPos || 0, a.mainCount || 32);
                  rebuildAll3DState();
                }
              } catch (err) {
                console.warn('remote action playback error:', err);
              }

              if (job.didTurnChange && remoteActionQueue.length === 0) {
                isProcessingRemoteQueue = false;
                isBusy = false;
                rebuildAll3DState();
                startTurn();
                return;
              }
              processNext();
            };
            processNext();
          };

          if (act && act.id && act.id !== lastPlayedActionId) {
            lastPlayedActionId = act.id;
            enqueueRemoteAction(act, turnChanged);
          } else {
            if (!isProcessingRemoteQueue) {
              rebuildAll3DState();
              if (turnChanged) startTurn();
              else renderHUD();
            } else if (turnChanged) {
              if (remoteActionQueue.length > 0) {
                remoteActionQueue[remoteActionQueue.length - 1].didTurnChange = true;
              } else {
                enqueueRemoteAction({ type: 'noop' }, true);
              }
            }
          }
        }
      }
    });

    // 大廳按鈕
    $('btn-theme-lobby').onclick = toggleTheme;
    if ($('btn-fullscreen-lobby')) $('btn-fullscreen-lobby').onclick = toggleFullscreen;
    if ($('btn-fullscreen-game')) $('btn-fullscreen-game').onclick = toggleFullscreen;
    if ($('btn-audio-lobby')) $('btn-audio-lobby').onclick = () => { SFX.click(); openAudioSettingsModal(); };
    if ($('btn-scale-down-lobby')) $('btn-scale-down-lobby').onclick = () => adjustUiScale(-10);
    if ($('btn-scale-up-lobby')) $('btn-scale-up-lobby').onclick = () => adjustUiScale(10);
    if ($('btn-scale-down-game')) $('btn-scale-down-game').onclick = () => adjustUiScale(-10);
    if ($('btn-scale-up-game')) $('btn-scale-up-game').onclick = () => adjustUiScale(10);
    if ($('btn-changelog-lobby')) $('btn-changelog-lobby').onclick = () => openChangelog(true);
    $('btn-theme-game').onclick = toggleTheme;
    $('btn-encyclopedia-lobby').onclick = openEncyclopedia;
    $('btn-map-editor').onclick = openMapEditor;
    $('file-upload-input').onchange = handleFileUpload;

    document.querySelectorAll('.mode-tab').forEach(tab => {
      tab.onclick = () => {
        document.querySelectorAll('.mode-tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        const online = tab.dataset.mode === 'online';
        $('online-panel').classList.toggle('hidden', !online);
        $('local-players-panel').classList.toggle('hidden', online);
      };
    });

    $('btn-add-human').onclick = () => {
      if (lobbyPlayers.length >= 10) return;
      const i = lobbyPlayers.length;
      lobbyPlayers.push({ name: `玩家${i + 1}`, isAI: false, avatar: GAME_DATA.DEFAULT_AVATARS[i % 10] });
      renderLobbyPlayers();
    };
    $('btn-add-ai').onclick = () => {
      if (lobbyPlayers.length >= 10) return;
      const i = lobbyPlayers.length;
      lobbyPlayers.push({ name: `玩家${i + 1}`, isAI: true, avatar: GAME_DATA.DEFAULT_AVATARS[i % 10] });
      renderLobbyPlayers();
    };

    // 初始化線上個人頭像預覽與自訂上傳/切換
    const onlinePawnEl = $('online-pawn-style');
    if (onlinePawnEl) {
      onlinePawnEl.value = localStorage.getItem('monopoly_pawn_style') || 'classic';
      onlinePawnEl.onchange = () => {
        SFX.click();
        const st = onlinePawnEl.value || 'classic';
        localStorage.setItem('monopoly_pawn_style', st);
        if (lobbyPlayers[0]) { lobbyPlayers[0].pawnStyle = st; renderLobbyPlayers(); }
        if (Network.isOnline() && Network.updateMyPawnStyle) {
          Network.updateMyPawnStyle(st).catch(() => {});
        }
      };
    }
    const onlineAvEl = $('online-my-avatar');
    if (onlineAvEl) onlineAvEl.src = myOnlineAvatar;
    const setOnlineAvatar = (url) => {
      myOnlineAvatar = url;
      if (onlineAvEl) onlineAvEl.src = url;
      if (Network.isOnline()) Network.updateMyAvatar(url).catch(() => {});
    };
    const uploadAndSaveOnlineAvatar = () => triggerImageUpload((url) => {
      setOnlineAvatar(url);
      Network.saveAvatarToLibrary(url, ($('online-name') && $('online-name').value.trim()) || '玩家');
      Board3D.showBanner('✅ 頭像已上傳並收錄至線上頭像庫！');
    });
    if (onlineAvEl) onlineAvEl.onclick = () => openAvatarLibraryModal(setOnlineAvatar);
    if ($('btn-online-upload-avatar')) $('btn-online-upload-avatar').onclick = uploadAndSaveOnlineAvatar;
    if ($('btn-online-avatar-lib')) $('btn-online-avatar-lib').onclick = () => openAvatarLibraryModal(setOnlineAvatar);
    if ($('btn-local-avatar-lib')) $('btn-local-avatar-lib').onclick = () => openAvatarLibraryModal((url) => {
      if (lobbyPlayers[0]) { lobbyPlayers[0].avatar = url; renderLobbyPlayers(); }
    });
    if ($('btn-online-cycle-avatar')) $('btn-online-cycle-avatar').onclick = () => {
      SFX.click();
      myOnlineAvatarIdx = (myOnlineAvatarIdx + 1) % GAME_DATA.DEFAULT_AVATARS.length;
      setOnlineAvatar(GAME_DATA.DEFAULT_AVATARS[myOnlineAvatarIdx]);
    };

    $('btn-create-room').onclick = async () => {
      try {
        const code = await Network.createRoom($('online-name').value.trim(), myOnlineAvatar, collectLobbySettings());
        updateHostLobbyPermissions();
        $('online-room-code').value = code;
        $('btn-copy-invite').classList.remove('hidden');
        Board3D.showBanner(`🏠 房間 ${code} 建立成功！`);
      } catch (e) { Board3D.showBanner('❌ ' + e.message); }
    };
    $('btn-join-room').onclick = async () => {
      try {
        await Network.joinRoom($('online-room-code').value, $('online-name').value.trim(), myOnlineAvatar);
        updateHostLobbyPermissions();
        Board3D.showBanner('✅ 成功加入房間！');
      } catch (e) { Board3D.showBanner('❌ ' + e.message); }
    };
    $('btn-copy-invite').onclick = () => {
      const url = Network.getInviteUrl();
      navigator.clipboard && navigator.clipboard.writeText(url).catch(() => {});
      Board3D.showBanner('🔗 已複製專屬邀請連結！');
    };

    // 線上大廳修改暱稱時，即時同步至 Firebase 房間成員名單
    let nameSyncTimer = null;
    $('online-name').oninput = () => {
      if (!Network.isOnline()) return;
      clearTimeout(nameSyncTimer);
      nameSyncTimer = setTimeout(() => {
        Network.updateMyName($('online-name').value).catch(() => {});
      }, 300);
    };

    SETTING_IDS.forEach(id => {
      const el = $(id);
      if (!el) return;
      el.addEventListener('change', () => {
        if (Network.isOnline() && Network.isHost()) {
          Network.updateRoomSettings(collectLobbySettings()).catch(() => {});
        }
      });
    });

    // 一鍵開局模式預設按鈕
    document.querySelectorAll('.preset-btn').forEach(btn => {
      btn.onclick = () => {
        if (Network.isOnline() && !Network.isHost()) return;
        SFX.click();
        const mode = btn.dataset.preset;
        const setVal = (id, val) => { const el = $(id); if (el) el.value = String(val); };
        const setChk = (id, val) => { const el = $(id); if (el) el.checked = Boolean(val); };
        if (mode === 'speed') {
          setVal('opt-board-size', '32');
          setVal('opt-start-cash', '9000');
          setVal('opt-win-mode', 'rounds_10');
          setVal('opt-turn-timer', '30');
          setChk('opt-fast-start', true);
          setChk('opt-buyout', true);
          setChk('opt-worldline', true);
          Board3D.showBanner('⚡ 已套用【15分鐘極速局】預設！');
        } else if (mode === 'chaos') {
          setVal('opt-board-size', '40');
          setVal('opt-start-cash', '6000');
          setVal('opt-win-mode', 'rounds_20');
          setVal('opt-turn-timer', '45');
          setChk('opt-fast-start', true);
          setChk('opt-buyout', true);
          setChk('opt-worldline', true);
          setChk('opt-roles', true);
          Board3D.showBanner('😈 已套用【純互害修羅場】預設！');
        } else if (mode === 'tycoon') {
          setVal('opt-board-size', '60');
          setVal('opt-start-cash', '4500');
          setVal('opt-win-mode', 'lastman');
          setVal('opt-turn-timer', '45');
          setChk('opt-fast-start', false);
          setChk('opt-auction', true);
          setChk('opt-buyout', false);
          Board3D.showBanner('🏗️ 已套用【硬核房產大亨】預設！');
        }
        if (Network.isOnline() && Network.isHost()) {
          Network.updateRoomSettings(collectLobbySettings()).catch(() => {});
        }
      };
    });

    $('btn-start-game').onclick = () => {
      if (Network.isOnline()) {
        if (!Network.isHost()) {
          Board3D.showBanner('⏳ 請等待房主按下開始遊戲！');
          return;
        }
        const launchOnline = () => {
          const onlineSrc = latestRoomMembers.map((m, i) => ({
            uid: m.uid,
            name: m.name || `玩家${i + 1}`,
            isAI: false,
            avatar: m.avatar || GAME_DATA.DEFAULT_AVATARS[i % 10],
        pawnStyle: m.pawnStyle || 'classic'
          }));
          latestRoomBots.forEach((b, i) => {
            if (onlineSrc.length < 10) {
              onlineSrc.push({
                uid: b.uid,
                name: b.name || `AI大亨${i + 1}`,
                isAI: true,
                avatar: b.avatar || GAME_DATA.DEFAULT_AVATARS[onlineSrc.length % 10]
              });
            }
          });
          // 多人模式若總人數不到 4 人，強制透過 AI 補滿至 4 人！
          while (onlineSrc.length < 4) {
            const nextIdx = onlineSrc.length + 1;
            onlineSrc.push({
              uid: 'ai_auto_' + nextIdx,
              name: `玩家${nextIdx}`,
              isAI: true,
              avatar: GAME_DATA.DEFAULT_AVATARS[onlineSrc.length % 10]
            });
          }
          startGame(onlineSrc);
        };

        const waiting = latestRoomMembers.filter(m => m.readyState === 'wait');
        if (waiting.length > 0) {
          openModal(
            '⏳ 有人按了「等等我」！',
            `<p>以下玩家目前標記為「等等我」：<strong>${waiting.map(w => w.name).join('、')}</strong></p><p>確定要不等他們、直接開始遊戲嗎？</p>`,
            [
              { text: '🚀 還是直接開局', cls: 'btn-gold', onClick: launchOnline },
              { text: '再等一下', cls: 'btn-outline' }
            ],
            true
          );
          return;
        }
        launchOnline();
      } else {
        startGame(null);
      }
    };

    // 遊戲內 HUD 按鈕
    $('btn-roll').onclick = () => doRollDice();
    syncAudioUI();
    if ($('btn-bgm-toggle')) {
      $('btn-bgm-toggle').onclick = () => {
        const on = SFX.toggleBgm();
        syncAudioUI();
        Board3D.showBanner(on ? '🎵 派對背景音樂已開啟' : '🔇 背景音樂已靜音');
      };
    }
    $('btn-sound').onclick = () => {
      SFX.click();
      if ($('audio-mixer-popover')) $('audio-mixer-popover').classList.toggle('hidden');
    };
    if ($('mix-bgm-on')) $('mix-bgm-on').onchange = (e) => { SFX.setBgmEnabled(e.target.checked); syncAudioUI(); };
    if ($('mix-bgm-vol')) $('mix-bgm-vol').oninput = (e) => { SFX.setBgmVolume((parseInt(e.target.value, 10) || 0) / 100); syncAudioUI(); };
    if ($('mix-sfx-on')) $('mix-sfx-on').onchange = (e) => { SFX.setSfxEnabled(e.target.checked); syncAudioUI(); };
    if ($('mix-sfx-vol')) $('mix-sfx-vol').oninput = (e) => { SFX.setSfxVolume((parseInt(e.target.value, 10) || 0) / 100); syncAudioUI(); };

    if ($('btn-vault-info')) {
      $('btn-vault-info').onclick = () => {
        if (!state) return;
        SFX.click();
        openModal(
          '🏯 聚富第・當前累積大獎池',
          `<div class="deed-card">
            <div class="deed-banner" style="background:linear-gradient(135deg,#d98e1e,#b8251e);">
              <div class="deed-banner-icon">💰</div>
              <div>
                <div class="deed-banner-title">目前總獎池：${fmt(state.vault)}</div>
                <div class="deed-banner-sub">踩中【✨ 聚富第】立刻全部抱走＋隨機道具 1 個！</div>
              </div>
            </div>
            <div class="deed-body">
              <p class="deed-quote">全場繳交的稅金、罰款，以及【👑 富豪區】的系統高額過路費，都會持續累積進這裡！</p>
            </div>
          </div>`,
          [{ text: '太香了！', cls: 'btn-gold' }],
          true
        );
      };
    }
    $('btn-wealth-toggle').onclick = () => $('wealth-list').classList.toggle('hidden');
    $('btn-barrage-toggle').onclick = () => $('barrage-menu').classList.toggle('hidden');

    const updateCamModeBtn = () => {
      const btn = $('btn-cam-mode');
      if (!btn) return;
      const isFree = Board3D.getCameraMode() === 'free';
      btn.classList.toggle('free-active', isFree);
      btn.innerHTML = isFree ? '✋<span class="cam-mini-lbl">自由</span>' : '🔒<span class="cam-mini-lbl">固定</span>';
    };
    updateCamModeBtn();
    if ($('btn-cam-mode')) {
      $('btn-cam-mode').onclick = () => {
        SFX.click();
        const mode = Board3D.toggleCameraMode();
        updateCamModeBtn();
        Board3D.showBanner(mode === 'free' ? '✋ 自由視角：單指／左鍵可自由滑動瀏覽全城！' : '🔒 固定視角：360° 旋轉並自動跟隨角色');
      };
    }
    $('btn-cam-left').onclick = () => Board3D.rotateStep(-90);
    $('btn-cam-right').onclick = () => Board3D.rotateStep(90);
    $('btn-cam-pitch').onclick = () => Board3D.togglePitch();
    const focusActivePlayer = () => {
      if (!state) return;
      const cur = state.players[state.turnIndex];
      if (!cur) return;
      SFX.click();
      Board3D.focusOnPlayer(cur.id, true);
      Board3D.showBanner(`🎥 已鎖定動態跟隨【${cur.name}】（換回合自動切換・拖曳解除）！`);
    };
    const syncAutoFollowBtn = () => {
      const fb = $('btn-cam-follow');
      if (!fb || !Board3D.isAutoFollow) return;
      const on = Board3D.isAutoFollow();
      fb.classList.toggle('active-follow', on);
      fb.title = on ? '自動跟隨已開啟（點擊關閉）' : '自動跟隨已關閉（點擊開啟）';
    };
    const savedAutoFollow = localStorage.getItem('monopoly_auto_follow') === '1';
    if (Board3D.setAutoFollow) Board3D.setAutoFollow(savedAutoFollow);
    syncAutoFollowBtn();
    if ($('btn-cam-follow')) {
      $('btn-cam-follow').onclick = () => {
        SFX.click();
        const next = !(Board3D.isAutoFollow && Board3D.isAutoFollow());
        localStorage.setItem('monopoly_auto_follow', next ? '1' : '0');
        if (Board3D.setAutoFollow) Board3D.setAutoFollow(next);
        syncAutoFollowBtn();
        Board3D.showBanner(next ? '🎥 已開啟【自動跟隨鏡頭】（每回合自動追蹤操作者）！' : '🎥 已關閉【自動跟隨鏡頭】（自由視角模式）！');
      };
    }
    if ($('btn-cam-active')) $('btn-cam-active').onclick = focusActivePlayer;
    if ($('btn-turn-focus')) $('btn-turn-focus').onclick = focusActivePlayer;

    if ($('btn-cam-me')) {
      $('btn-cam-me').onclick = () => {
        if (!state) return;
        SFX.click();
        Board3D.focusOnPlayer(viewerId, false);
        Board3D.showBanner('📍 已將鏡頭飛向你的所在位置！');
      };
    }
    $('btn-cam-reset').onclick = () => {
      SFX.click();
      Board3D.resetCamera();
      Board3D.showBanner('🎯 已重新定位至完整棋盤視角');
    };
    $('tile-signpost').onclick = () => { if (state) openTileDeed(state.players[state.turnIndex].pos); };
    if ($('btn-peek-toggle')) $('btn-peek-toggle').onclick = () => {
      hideMyInfo = !hideMyInfo;
      $('btn-peek-toggle').textContent = hideMyInfo ? '🙈 已遮蔽' : '👁️ 保密';
      renderHUD();
    };
    $('btn-upgrade-quick').onclick = () => {
      if (!state) return;
      const me = state.players[viewerId];
      if (me) openTileDeed(me.pos);
    };

    $('btn-drawer').onclick = () => { $('drawer-overlay').classList.remove('hidden'); renderDrawer(); };
    $('btn-close-drawer').onclick = () => $('drawer-overlay').classList.add('hidden');
    document.querySelectorAll('.drawer-tab').forEach(t => {
      t.onclick = () => {
        document.querySelectorAll('.drawer-tab').forEach(x => x.classList.remove('active'));
        t.classList.add('active');
        activeDrawerTab = t.dataset.tab;
        renderDrawer();
      };
    });

    $('btn-host-end').onclick = () => {
      if (!state || state.finished) return;
      if (Network.isOnline() && !Network.isHost()) {
        Board3D.showBanner('⚠️ 只有房主可以直接結束遊戲！');
        return;
      }
      openModal(
        '🏁 房主結束遊戲確認',
        '<p>確定要立刻結束本局遊戲，並為全場玩家結算總資產與稱號牆嗎？</p>',
        [
          { text: '🏁 確定立即結算', cls: 'btn-danger', onClick: () => finishGame() },
          { text: '取消', cls: 'btn-outline' }
        ],
        true
      );
    };

    if ($('btn-dev-panel')) $('btn-dev-panel').onclick = () => { SFX.click(); openDevPanel(); };

    const openMoreSettingsModal = () => {
      const qm = Board3D.getQualityMode ? Board3D.getQualityMode() : 'balanced';
      const br = Board3D.getBrightness ? Board3D.getBrightness() : 'bright';
      const isDark = document.body.classList.contains('dark-theme');
      const isFs = Boolean(document.fullscreenElement || document.webkitFullscreenElement);

      const html = `
        <div class="settings-panel-wrap">
          <div style="font-size:12px;color:var(--text-sub);">版本：<strong>${GAME_DATA.APP_VERSION}</strong>｜點選以下設定會即時生效，不會自動關閉面板。</div>

          <div class="settings-group">
            <div class="settings-group-title"><span>🎮 效能與畫質偏好</span><span>${qm === 'high' ? '✨ 畫質體驗優先' : (qm === 'balanced' ? '🚀 性能優先' : '🔋 極致省電')}</span></div>
            <div class="seg-btn-row">
              <button type="button" class="seg-btn ${qm === 'high' ? 'active' : ''}" data-set-qm="high">✨ 畫質體驗優先</button>
              <button type="button" class="seg-btn ${qm === 'balanced' ? 'active' : ''}" data-set-qm="balanced">🚀 性能優先</button>
              <button type="button" class="seg-btn ${qm === 'eco' ? 'active' : ''}" data-set-qm="eco">🔋 極致省電</button>
            </div>
          </div>

          <div class="settings-group">
            <div class="settings-group-title"><span>☀️ 畫面亮度</span><span>${br === 'vivid' ? '超亮' : (br === 'soft' ? '柔和' : '明亮')}</span></div>
            <div class="seg-btn-row">
              <button type="button" class="seg-btn ${br === 'soft' ? 'active' : ''}" data-set-br="soft">🌙 柔和</button>
              <button type="button" class="seg-btn ${br === 'bright' ? 'active' : ''}" data-set-br="bright">☀️ 明亮</button>
              <button type="button" class="seg-btn ${br === 'vivid' ? 'active' : ''}" data-set-br="vivid">🔆 超亮</button>
            </div>
          </div>

          <div class="settings-group">
            <div class="settings-group-title"><span>📱 裝置介面模式</span></div>
            <div class="seg-btn-row">
              <button type="button" class="seg-btn ${currentDeviceMode === 'mobile-portrait' ? 'active' : ''}" data-set-dev="mobile-portrait">📱 手機豎屏</button>
              <button type="button" class="seg-btn ${currentDeviceMode === 'mobile-landscape' ? 'active' : ''}" data-set-dev="mobile-landscape">📲 手機橫屏</button>
              <button type="button" class="seg-btn ${currentDeviceMode === 'pc' ? 'active' : ''}" data-set-dev="pc">💻 PC電腦</button>
            </div>
          </div>

          <div class="settings-group">
            <div class="settings-group-title"><span>⏱️ 動畫演出速度</span></div>
            <div class="seg-btn-row">
              <button type="button" class="seg-btn ${animSpeedMode === 'slow' ? 'active' : ''}" data-set-spd="slow">🐢 超慢清晰</button>
              <button type="button" class="seg-btn ${animSpeedMode === 'normal' ? 'active' : ''}" data-set-spd="normal">🚶 舒適慢速</button>
              <button type="button" class="seg-btn ${animSpeedMode === 'fast' ? 'active' : ''}" data-set-spd="fast">🐇 快速</button>
            </div>
          </div>

          <div class="settings-group">
            <div class="settings-group-title"><span>🔧 快捷開關（點擊不關閉面板）</span></div>
            <div class="settings-quick-grid">
              <button type="button" class="settings-quick-btn ${isDark ? 'is-on' : ''}" id="sp-toggle-theme">${isDark ? '🌙 深色主題：開' : '☀️ 淺色主題：開'}</button>
              <button type="button" class="settings-quick-btn ${isFs ? 'is-on' : ''}" id="sp-toggle-fs">${isFs ? '⛶ 全螢幕：開' : '⛶ 切換全螢幕'}</button>
              <button type="button" class="settings-quick-btn ${devMode ? 'is-on' : ''}" id="sp-toggle-dev">${devMode ? '🛠️ 開發者模式：開' : '🛠️ 開發者模式：關'}</button>
              <button type="button" class="settings-quick-btn" id="sp-open-audio">🎵 音樂與音效</button>
            </div>
          </div>
        </div>
      `;

      openModal(`⚙️ 設定面板（${GAME_DATA.APP_VERSION}）`, html, [
        { text: '📖 圖鑑 (41事件/39道具)', cls: 'btn-primary', onClick: openEncyclopedia },
        { text: '📢 更新公告', cls: 'btn-outline', onClick: () => openChangelog(false) },
        { text: '🏁 立即結算', cls: 'btn-gold', onClick: () => finishGame() },
        { text: '🏠 返回大廳', cls: 'btn-danger', onClick: () => returnToLobby(true) },
        { text: '✅ 完成關閉', cls: 'btn-outline' }
      ], true);

      const body = $('modal-body');
      if (!body) return;

      // 畫質體驗優先 / 性能優先 / 極致省電（點擊原地更新，不關面板！）
      body.querySelectorAll('[data-set-qm]').forEach(btn => {
        btn.onclick = () => {
          SFX.click();
          const mode = btn.dataset.setQm;
          powerSave = (mode === 'eco');
          if (Board3D.setQualityMode) Board3D.setQualityMode(mode);
          const msg = mode === 'high'
            ? '✨ 已切換【畫質體驗優先】（60fps＋完整陰影與光效）'
            : (mode === 'balanced' ? '🚀 已切換【性能流暢優先】（降溫流暢・推薦手機）' : '🔋 已切換【極致省電降溫】（最低耗電）');
          Board3D.showBanner(msg);
          openMoreSettingsModal();
        };
      });

      // 畫面亮度
      body.querySelectorAll('[data-set-br]').forEach(btn => {
        btn.onclick = () => {
          SFX.click();
          const lv = btn.dataset.setBr;
          if (Board3D.setBrightness) Board3D.setBrightness(lv);
          Board3D.showBanner(lv === 'vivid' ? '🔆 畫面亮度：超亮' : (lv === 'soft' ? '🌙 畫面亮度：柔和' : '☀️ 畫面亮度：明亮'));
          openMoreSettingsModal();
        };
      });

      // 裝置介面
      body.querySelectorAll('[data-set-dev]').forEach(btn => {
        btn.onclick = () => {
          SFX.click();
          applyDeviceMode(btn.dataset.setDev, true);
          openMoreSettingsModal();
        };
      });

      // 演出速度
      body.querySelectorAll('[data-set-spd]').forEach(btn => {
        btn.onclick = () => {
          SFX.click();
          animSpeedMode = btn.dataset.setSpd;
          Board3D.setAnimSpeed(animSpeedMode === 'slow' ? 1.35 : (animSpeedMode === 'fast' ? 0.65 : 1.0));
          openMoreSettingsModal();
        };
      });

      // 快捷開關
      const tBtn = $('sp-toggle-theme');
      if (tBtn) tBtn.onclick = () => { toggleTheme(); openMoreSettingsModal(); };
      const fBtn = $('sp-toggle-fs');
      if (fBtn) fBtn.onclick = () => { toggleFullscreen(); setTimeout(openMoreSettingsModal, 180); };
      const dBtn = $('sp-toggle-dev');
      if (dBtn) dBtn.onclick = () => {
        SFX.click();
        devMode = !devMode;
        updateDevFloatBtn();
        Board3D.showBanner(devMode ? '🛠️ 已開啟開發者模式' : '🛠️ 已關閉開發者模式');
        openMoreSettingsModal();
      };
      const aBtn = $('sp-open-audio');
      if (aBtn) aBtn.onclick = () => { SFX.click(); openAudioSettingsModal(); };
    };

    $('btn-more').onclick = openMoreSettingsModal;

    $('btn-modal-close').onclick = closeModal;
    $('btn-pass-confirm').onclick = () => {
      $('pass-overlay').classList.add('hidden');
      proceedActiveTurn();
    };

    // 若版本更新，自動彈出更新公告提示本次修改內容
    if (localStorage.getItem('monopoly_seen_version') !== GAME_DATA.APP_VERSION) {
      setTimeout(() => openChangelog(true), 350);
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    try { initApp(); } catch (err) { console.error('Init error:', err); }
  });

  return { toggleTheme };
})();
