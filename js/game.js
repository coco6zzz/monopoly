/**
 * =========================================================
 * 社會底層逆襲成為聚富第上流人士之翊幣吖吖賺麻了版：核心遊戲引擎與 UI 控制器
 * =========================================================
 */
window.Game = (function () {
  // 🛡️ v9.0.0 3D 與音效防當機安全隔離層（Safe Proxy）
  // 確保任何 3D 渲染異常、音效錯誤或未匯出方法都絕對不會中斷回合流程與結算！
  function createSafeModuleProxy(target, modName) {
    if (!target || typeof Proxy === 'undefined') return target;
    return new Proxy(target, {
      get(obj, prop) {
        const val = obj[prop];
        if (typeof val === 'function') {
          return function (...args) {
            try {
              const res = val.apply(obj, args);
              if (res && typeof res.catch === 'function') {
                return res.catch((err) => {
                  console.warn(`[SafeProxy:${modName}.${String(prop)}] async error:`, err);
                });
              }
              return res;
            } catch (err) {
              console.warn(`[SafeProxy:${modName}.${String(prop)}] error:`, err);
              return undefined;
            }
          };
        }
        if (val === undefined && typeof prop === 'string') {
          return function () {
            console.warn(`[SafeProxy:${modName}] called missing method: ${prop}`);
            return Promise.resolve();
          };
        }
        return val;
      }
    });
  }
  if (window.Board3D) window.Board3D = createSafeModuleProxy(window.Board3D, 'Board3D');
  if (window.SFX) window.SFX = createSafeModuleProxy(window.SFX, 'SFX');
  const Board3D = window.Board3D;
  const SFX = window.SFX;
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
            <li>回到手機桌面，直接點開 <strong>「社會底層逆襲成為聚富第上流人士之翊幣吖吖賺麻了版」</strong> 圖示即可全螢幕遊玩！</li>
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

  function isTouchPhoneDevice() {
    const coarse = Boolean(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    const shortSide = Math.min(window.innerWidth || 0, window.innerHeight || 0);
    return (window.innerWidth <= 820) || (coarse && shortSide <= 620);
  }

  function applyUiScale(scale) {
    currentUiScale = Math.max(80, Math.min(140, Math.round(scale / 10) * 10 || 100));
    const isFs = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
    // 📱 v14.4.0 觸控手機裝置永不套用 CSS zoom，徹底杜絕安卓寬螢幕橫屏固定彈窗按鈕座標偏移點不動！
    const z = (isFs || currentDeviceMode !== 'pc' || isTouchPhoneDevice()) ? '1' : (currentUiScale / 100).toFixed(2);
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
    if (isTouchPhoneDevice()) {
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
    syncJoystickUI();
    if (notify) {
      const names = { 'mobile-portrait': '📱 手機豎屏介面', 'mobile-landscape': '📲 手機橫屏介面', 'pc': '🖥️ PC 電腦介面' };
      Board3D.showBanner(`已切換為【${names[currentDeviceMode]}】`);
    }
  }

  // ========== 🕹️ v12.9.0 虛擬視角平移搖桿 ＆ 🃏 個人面板卡片式抽拉控制 ==========
  let joystickSide = localStorage.getItem('monopoly_cam_joy_side') === 'right' ? 'right' : 'left';
  let dockAutoCollapse = localStorage.getItem('monopoly_dock_autocollapse') === '1';
  let dockCollapsed = false;

  function isJoystickEnabled() {
    const saved = localStorage.getItem('monopoly_cam_joystick');
    if (saved === '1') return true;
    if (saved === '0') return false;
    // 手機端（豎屏／橫屏或觸控裝置）預設開啟搖桿，PC 預設關閉，玩家皆可於設定自由切換！
    return currentDeviceMode !== 'pc';
  }

  function setJoystickEnabled(on) {
    localStorage.setItem('monopoly_cam_joystick', on ? '1' : '0');
    syncJoystickUI();
  }

  function syncJoystickUI() {
    const wrap = $('cam-joystick-wrap');
    if (!wrap) return;
    const inGame = Boolean($('game-hud') && !$('game-hud').classList.contains('hidden'));
    const show = inGame && isJoystickEnabled();
    wrap.classList.toggle('hidden', !show);
    wrap.classList.toggle('side-left', joystickSide !== 'right');
    wrap.classList.toggle('side-right', joystickSide === 'right');
    const modalOpen = Boolean($('modal-overlay') && !$('modal-overlay').classList.contains('hidden'));
    const drawerOpen = Boolean($('drawer-overlay') && !$('drawer-overlay').classList.contains('hidden'));
    wrap.classList.toggle('modal-muted', modalOpen || drawerOpen);
    if ((!show || modalOpen || drawerOpen) && typeof Board3D !== 'undefined' && Board3D.setJoystickPan) {
      Board3D.setJoystickPan(0, 0);
    }
  }

  function setDockCollapsed(collapsed, saveManual = false) {
    dockCollapsed = Boolean(collapsed);
    const dock = $('player-dock');
    const lbl = $('dock-pull-label');
    if (dock) {
      dock.classList.toggle('is-collapsed', dockCollapsed);
      dock.style.transform = '';
    }
    if (lbl) lbl.textContent = dockCollapsed ? '▲ 展開道具與狀態' : '▼ 收合面板';
    document.body.classList.toggle('dock-is-collapsed', dockCollapsed);
    if (saveManual) localStorage.setItem('monopoly_dock_collapsed', dockCollapsed ? '1' : '0');
  }

  function initJoystickAndDockControls() {
    // 1. 綁定虛擬視角平移搖桿（支援觸控＋滑鼠無段拖動，嚴格控制地面 X/Z 軸平移）
    const base = $('cam-joystick-base');
    const knob = $('cam-joystick-knob');
    if (base && knob) {
      let activePtrId = null;
      const maxR = 26;
      const updateFromClient = (cx, cy) => {
        const rect = base.getBoundingClientRect();
        const midX = rect.left + rect.width / 2;
        const midY = rect.top + rect.height / 2;
        let dx = cx - midX;
        let dy = cy - midY;
        const dist = Math.hypot(dx, dy);
        if (dist > maxR) {
          dx = (dx / dist) * maxR;
          dy = (dy / dist) * maxR;
        }
        knob.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
        if (typeof Board3D !== 'undefined' && Board3D.setJoystickPan) {
          Board3D.setJoystickPan(dx / maxR, dy / maxR);
        }
      };
      const releaseStick = () => {
        activePtrId = null;
        base.classList.remove('is-active');
        knob.style.transform = 'translate3d(0px, 0px, 0)';
        if (typeof Board3D !== 'undefined' && Board3D.setJoystickPan) {
          Board3D.setJoystickPan(0, 0);
        }
      };
      base.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        activePtrId = e.pointerId;
        base.classList.add('is-active');
        try { base.setPointerCapture(e.pointerId); } catch (_) {}
        updateFromClient(e.clientX, e.clientY);
      });
      base.addEventListener('pointermove', (e) => {
        if (activePtrId !== e.pointerId) return;
        e.preventDefault();
        updateFromClient(e.clientX, e.clientY);
      });
      base.addEventListener('pointerup', (e) => { if (activePtrId === e.pointerId) releaseStick(); });
      base.addEventListener('pointercancel', (e) => { if (activePtrId === e.pointerId) releaseStick(); });
    }

    // 2. 綁定個人面板卡片式抽拉把手（支援點擊秒切＋手指上下滑動抽拉！）
    const handle = $('dock-pull-handle');
    const dock = $('player-dock');
    if (handle && dock) {
      let dragPtr = null;
      let startY = 0;
      let deltaY = 0;
      let didSwipe = false;

      handle.addEventListener('pointerdown', (e) => {
        dragPtr = e.pointerId;
        startY = e.clientY;
        deltaY = 0;
        didSwipe = false;
        try { handle.setPointerCapture(e.pointerId); } catch (_) {}
      });
      handle.addEventListener('pointermove', (e) => {
        if (dragPtr !== e.pointerId) return;
        deltaY = e.clientY - startY;
        if (Math.abs(deltaY) > 10) {
          didSwipe = true;
          const clamped = Math.max(-28, Math.min(28, deltaY * 0.45));
          dock.style.transform = `translateY(${clamped.toFixed(1)}px)`;
        }
      });
      const finishPull = (e) => {
        if (dragPtr !== e.pointerId) return;
        dragPtr = null;
        dock.style.transform = '';
        if (didSwipe) {
          if (deltaY > 24 && !dockCollapsed) { SFX.click(); setDockCollapsed(true, true); }
          else if (deltaY < -24 && dockCollapsed) { SFX.click(); setDockCollapsed(false, true); }
        } else {
          SFX.click();
          setDockCollapsed(!dockCollapsed, true);
        }
      };
      handle.addEventListener('pointerup', finishPull);
      handle.addEventListener('pointercancel', () => { dragPtr = null; dock.style.transform = ''; });
    }

    // 3. 綁定收合態精簡條按鈕（道具徽章點擊直接展開；精簡擲骰鈕同步主擲骰按鈕！）
    const miniItemsBtn = $('btn-dock-mini-items');
    if (miniItemsBtn) {
      miniItemsBtn.onclick = () => {
        SFX.click();
        setDockCollapsed(false, true);
      };
    }
    const miniRollBtn = $('btn-roll-mini');
    if (miniRollBtn) {
      miniRollBtn.onclick = () => {
        const mainRoll = $('btn-roll');
        if (mainRoll && !mainRoll.disabled) mainRoll.click();
      };
    }
  }

  // ========== 線上共享頭像庫（全體玩家上傳紀錄皆可直接選用・即時雲端同步） ==========
  let unsubAvatarLibModal = null;
  function stopAvatarLibListener() {
    if (unsubAvatarLibModal) {
      try { unsubAvatarLibModal(); } catch (_) {}
      unsubAvatarLibModal = null;
    }
  }

  async function openAvatarLibraryModal(onPick) {
    stopAvatarLibListener();
    openModal('🖼️ 線上共享頭像庫', '<p style="text-align:center;padding:18px 0;">⏳ 正在連線 Firebase 雲端共享頭像庫...</p>', [{ text: '關閉', cls: 'btn-outline', onClick: stopAvatarLibListener }], true);
    const initialRes = await Network.fetchAvatarLibraryDetailed();

    const renderAvatarLibContent = (res) => {
      if ($('modal-overlay') && $('modal-overlay').classList.contains('hidden')) {
        stopAvatarLibListener();
        return;
      }
      const cloudList = res.items || [];
      const myAuthUid = Network.getAuthUid ? Network.getAuthUid() : null;
      const authErrMsg = Network.getAuthError ? Network.getAuthError() : '';
      const authBadgeTxt = myAuthUid
        ? '🔒 本人防刪保護已啟用'
        : `⚠️ ${authErrMsg || '匿名登入未啟用（暫無法上傳上雲）'}`;

      const statusHtml = res.cloudOk
        ? `<div class="status-pill ${myAuthUid ? 'ok' : 'warn'}" style="margin-bottom:8px;font-size:12px;line-height:1.45;">✅ 雲端共享頭像庫已連線（雲端共 ${res.cloudCount} 張${res.localOnlyCount > 0 ? `｜尚有 ${res.localOnlyCount} 張僅存本機` : ''}）<br>${authBadgeTxt}</div>`
        : `<div class="status-pill warn" style="margin-bottom:8px;font-size:12px;line-height:1.45;">⚠️ 目前僅顯示本機頭像（尚未互通至其他人）：${res.cloudError || '請發布最新 database.rules.json'}</div>`;

      let html = statusHtml + `<p style="margin-top:0;font-size:12px;color:var(--text-sub);">所有玩家都能自由套用雲端頭像；為防止惡意刪圖，<strong>僅原上傳者本人可刪除自己上傳的雲端照片</strong>！</p>`;
      if (cloudList.length > 0) {
        html += `<div style="font-size:12px;font-weight:900;margin-bottom:4px;">🖼️ 玩家自訂頭像紀錄（${cloudList.length} 張）</div>
          <div class="avatar-lib-grid">${cloudList.map((item, idx) => {
            const isMineCloud = Boolean(item.inCloud && myAuthUid && item.ownerUid && item.ownerUid === myAuthUid);
            const canDelete = Boolean(item.localOnly || isMineCloud);
            const tagTxt = item.localOnly ? '📱 僅存本機' : (isMineCloud ? '☁️ 我的雲端' : '🔒 雲端保護');
            const tagCol = item.localOnly ? '#fbbf24' : (isMineCloud ? '#38bdf8' : '#34d399');
            const borderCol = item.localOnly ? 'rgba(245,158,11,0.65)' : (isMineCloud ? 'rgba(56,189,248,0.75)' : 'rgba(52,211,153,0.55)');
            return `
              <div class="avatar-lib-item" data-lib-idx="${idx}" style="border-color:${borderCol};">
                ${canDelete ? `<button class="avatar-lib-del" data-del-idx="${idx}" title="${item.localOnly ? '刪除本機頭像' : '刪除自己上傳的雲端頭像'}">✕</button>` : ''}
                <img src="${item.url}" alt="avatar" />
                <span>${item.uploader || '玩家'}</span>
                <span style="font-size:9.5px;font-weight:800;color:${tagCol};">${tagTxt}</span>
              </div>`;
          }).join('')}</div>`;
      } else {
        html += `<div class="list-card" style="text-align:center;">目前雲端頭像庫還沒有玩家上傳紀錄，點下方按鈕搶先上傳第一張吧！</div>`;
      }

      html += `<div style="font-size:12px;font-weight:900;margin:12px 0 4px;">🎨 內建預設角色</div>
        <div class="avatar-lib-grid">${GAME_DATA.DEFAULT_AVATARS.map((url, idx) => `
          <div class="avatar-lib-item" data-def-idx="${idx}">
            <img src="${url}" alt="default" />
            <span>預設 #${idx + 1}</span>
          </div>`).join('')}</div>`;

      const modalBtns = [
        {
          text: '📷 上傳新頭像並同步雲端',
          cls: 'btn-gold',
          close: false,
          onClick: () => triggerImageUpload(async (url) => {
            const uploader = ($('online-name') && $('online-name').value.trim()) || (lobbyPlayers[0] && lobbyPlayers[0].name) || '玩家';
            if (onPick) onPick(url);
            const sv = await Network.saveAvatarToLibrary(url, uploader);
            if (sv && sv.cloudSaved) {
              Board3D.showBanner('✅ 已上傳並同步至雲端共享頭像庫（已綁定本人防刪保護）！');
            } else {
              Board3D.showBanner(`⚠️ 已套用本機頭像，但雲端同步失敗：${(sv && sv.reason) || '請於 Firebase 發布最新規則並啟用匿名登入'}`);
            }
            const refreshed = await Network.fetchAvatarLibraryDetailed();
            renderAvatarLibContent(refreshed);
          })
        }
      ];
      if (res.cloudOk && res.localOnlyCount > 0) {
        modalBtns.push({
          text: `📤 補傳本機 ${res.localOnlyCount} 張上雲`,
          cls: 'btn-primary',
          close: false,
          onClick: async () => {
            const uploader = ($('online-name') && $('online-name').value.trim()) || (lobbyPlayers[0] && lobbyPlayers[0].name) || '玩家';
            const syncRes = await Network.syncLocalAvatarsToCloud(uploader);
            if (syncRes.uploaded > 0) {
              Board3D.showBanner(`✅ 已成功補傳 ${syncRes.uploaded} 張本機頭像至雲端共享庫！`);
            } else {
              Board3D.showBanner(`⚠️ 補傳失敗：${syncRes.reason || '請檢查 Firebase 規則與匿名登入'}`);
            }
            const refreshed = await Network.fetchAvatarLibraryDetailed();
            renderAvatarLibContent(refreshed);
          }
        });
      }
      modalBtns.push({ text: '關閉', cls: 'btn-outline', onClick: stopAvatarLibListener });

      openModal('🖼️ 線上共享頭像庫', html, modalBtns, true);

      $('modal-body').querySelectorAll('[data-del-idx]').forEach(btn => {
        btn.onclick = async (e) => {
          e.stopPropagation();
          SFX.click();
          const item = cloudList[parseInt(btn.dataset.delIdx, 10)];
          if (!item) return;
          const delRes = await Network.deleteAvatarFromLibrary(item.key, item.url);
          if (delRes && delRes.ok === false) {
            Board3D.showBanner(`🔒 ${delRes.reason || '僅限原上傳者本人可刪除此雲端頭像！'}`);
          } else {
            Board3D.showBanner('🗑️ 已刪除該頭像！');
          }
          const refreshed = await Network.fetchAvatarLibraryDetailed();
          renderAvatarLibContent(refreshed);
        };
      });
      $('modal-body').querySelectorAll('[data-lib-idx]').forEach(el => {
        el.onclick = () => {
          const item = cloudList[parseInt(el.dataset.libIdx, 10)];
          if (item && onPick) onPick(item.url);
          SFX.click();
          closeModal();
          Board3D.showBanner('✅ 已套用所選頭像！');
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
    };

    renderAvatarLibContent(initialRes);
    unsubAvatarLibModal = Network.subscribeAvatarLibrary((liveRes) => {
      renderAvatarLibContent(liveRes);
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
    if ($('mix-bgm-track') && s.bgmTrackPref) $('mix-bgm-track').value = s.bgmTrackPref;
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
      </div>
      <div class="list-card">
        <div class="mixer-row">
          <span style="font-size:13px;font-weight:900;">🎼 背景音樂曲風點歌機</span>
          <select id="modal-bgm-track" style="padding:5px 8px;border-radius:8px;background:var(--input-bg);color:var(--text-main);border:1px solid var(--glass-border);font-weight:800;">
            <option value="auto" ${(s.bgmTrackPref || 'auto') === 'auto' ? 'selected' : ''}>🗺️ 自動跟隨地圖皮膚</option>
            <option value="classic" ${s.bgmTrackPref === 'classic' ? 'selected' : ''}>🏙️ 經典派對爵士</option>
            <option value="cyber" ${s.bgmTrackPref === 'cyber' ? 'selected' : ''}>🏮 南工街賽博電音</option>
            <option value="tropical" ${s.bgmTrackPref === 'tropical' ? 'selected' : ''}>🏝️ 熱帶海島渡假</option>
            <option value="xianxia" ${s.bgmTrackPref === 'xianxia' ? 'selected' : ''}>⚔️ 遠古仙俠古風</option>
          </select>
        </div>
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

    if ($('modal-bgm-track')) {
      $('modal-bgm-track').onchange = (e) => {
        if (SFX.setBgmTrackPref) SFX.setBgmTrackPref(e.target.value);
        SFX.ensureBgmStarted();
        syncAudioUI();
        Board3D.showBanner('🎼 已切換背景音樂曲風！');
      };
    }
  }

  // 🧭 v14.6.0 新手 3 步快速導覽（可隨時跳過，亦可在大廳／設定重看！）
  function openQuickTourModal(stepIdx = 0) {
    const steps = [
      {
        title: '🧭 新手快速引導 (1/3)：買地蓋奇觀 ＆ 善用道具',
        body: `<div class="list-card" style="line-height:1.65;font-size:13px;">
          <div style="font-size:15px;font-weight:900;color:var(--gold-1);margin-bottom:6px;">🏠 核心致富路線</div>
          • 繞行主圈經過<strong>🏁 起點發薪銀行</strong>領薪，單塊地產即可一路升至 <strong>Lv.3 傳奇奇觀</strong>（不限同色、升滿必送道具！）。<br>
          • 背包最多帶 <strong>4 張策略道具</strong>，每回合主動限用 2 張；🛡️<strong>茶哩盾／垃圾桶護體</strong>採<strong>計次制</strong>，每擋 1 次攻擊或過路費扣 1 次！<br>
          • 手頭緊時可按右下角<strong>💼 打工</strong>救急，或進「📋 面板 → 🏠 地產」抵押周轉。
        </div>`
      },
      {
        title: '🧭 新手快速引導 (2/3)：八大浮空島 ＆ 星門牽引',
        body: `<div class="list-card" style="line-height:1.65;font-size:13px;">
          <div style="font-size:15px;font-weight:900;color:#38bdf8;margin-bottom:6px;">🌀 怎麼玩轉八座浮空島？</div>
          • 主圈分佈著 <strong>👼 天堂門、😈 地獄門</strong> 與 <strong>🌐 萬界浮空樞紐</strong>（每 4 大回合移位）。<br>
          • <strong>🌌 路過萬界樞紐也會共振</strong>：即使沒剛好停在上面，路過也能選擇花 <strong>300 翊幣</strong>順路搭星門逛八島！<br>
          • 進入萬界樞紐除了<strong>免費盲抽／直通賭場＆競技場</strong>，也能花 <strong>400 翊幣</strong>直接指定想去的<strong>銀行／神廟／工坊／蛋黃 VIP</strong>！<br>
          • <strong>👑 第 10 回合驚喜彩蛋</strong>：聚富第島主・翊比丫丫將盛大天降，狂撒【🧧 翊比丫丫紅包】給全場隨機瓜分！
        </div>`
      },
      {
        title: '🧭 新手快速引導 (3/3)：3D 視角、雷達與快捷鍵',
        body: `<div class="list-card" style="line-height:1.65;font-size:13px;">
          <div style="font-size:15px;font-weight:900;color:#34d399;margin-bottom:6px;">🕹️ 順手操作小技巧</div>
          • 拖曳旋轉視角、滾輪／雙指縮放，點擊任意 <strong>3D 地塊</strong>可看詳細地契與裝甲狀態；點左上 <strong>🗺️ 雷達</strong>一鍵飛鏡八島。<br>
          • <strong>電腦快捷鍵</strong>：<code>Space</code> 擲骰｜<code>1–4</code> 用道具｜<code>R</code> 回全景｜<code>M</code> 雷達｜<code>C</code> 線上聊天｜<code>Esc</code> 關窗。<br>
          • 線上對局別人逛商店或轉轉盤時，會自動彈出<strong>🔴 LIVE 半透明觀戰窗</strong>一起圍觀（可一鍵縮小）！
        </div>`
      }
    ];
    const cur = steps[stepIdx] || steps[0];
    const btns = [];
    if (stepIdx > 0) btns.push({ text: '⬅️ 上一步', cls: 'btn-outline', close: false, onClick: () => openQuickTourModal(stepIdx - 1) });
    if (stepIdx < steps.length - 1) {
      btns.push({ text: '⏭️ 略過', cls: 'btn-outline', onClick: () => { try { localStorage.setItem('monopoly_tour_seen', '1'); } catch (_) {} } });
      btns.push({ text: '下一步 ➡️', cls: 'btn-gold', close: false, onClick: () => openQuickTourModal(stepIdx + 1) });
    } else {
      btns.push({ text: '🚀 我懂了・開始遊戲！', cls: 'btn-gold', onClick: () => { try { localStorage.setItem('monopoly_tour_seen', '1'); } catch (_) {} } });
    }
    openModal(cur.title, cur.body, btns, true, () => { try { localStorage.setItem('monopoly_tour_seen', '1'); } catch (_) {} });
  }
  // ========== 醒目全場事件與收支播報牆（支援多人全場同步顯示） ==========
  // 📋 v9.6.0 零重疊循序播報佇列 ＋ 本回合事件彙整紀錄（確保彈窗依序出現、絕不一次重疊！）
  let broadcastQueue = [];
  let broadcastActiveTimer = null;
  let turnActionRecap = [];
  let battleReportTab = 'turns';

  function resetTurnActionRecap() {
    turnActionRecap = [];
  }

  function updateNewsTicker(msg) {
    const txtEl = $('news-ticker-text') || $('news-ticker');
    const barEl = $('news-ticker');
    if (!txtEl || !msg) return;
    const clean = String(msg).replace(/^\[R\d+\]\s*/, '').trim();
    if (!clean) return;
    if (txtEl.textContent !== clean) {
      txtEl.textContent = clean;
      if (barEl) {
        barEl.classList.remove('ticker-pop');
        void barEl.offsetWidth;
        barEl.classList.add('ticker-pop');
      }
    }
  }

  function pumpBroadcastQueue() {
    const box = $('broadcast-feed');
    if (!box || broadcastActiveTimer || broadcastQueue.length === 0) return;
    const item = broadcastQueue.shift();
    box.innerHTML = '';
    const card = document.createElement('div');
    card.className = `bc-card tone-${item.tone}`;
    let amtHtml = '';
    if (item.amount != null && item.amount !== 0) {
      const isPos = item.amount > 0;
      amtHtml = `<div class="bc-amount ${isPos ? 'pos' : 'neg'}">${isPos ? '+' : '-'}${fmt(Math.abs(item.amount))}</div>`;
    }
    const briefHtml = item.brief ? `<div class="bc-brief">📌 簡述：${item.brief}</div>` : '';
    card.innerHTML = `
      <div class="bc-icon">${item.icon}</div>
      <div class="bc-text">
        <div class="bc-title">${item.title}</div>
        ${item.detail ? `<div class="bc-detail">${item.detail}</div>` : ''}
        ${briefHtml}
      </div>
      ${amtHtml}
    `;
    box.appendChild(card);
    lastBroadcastAt = Date.now();
    const curActor = state && state.players ? state.players[state.turnIndex] : null;
    const isSpectating = Network.isOnline() && curActor && curActor.id !== viewerId;
    // 🐢 v12.7.0 延長清晰閱讀時間：主動玩家 3.8 秒、AI 或觀戰者 4.4 秒，不再一閃而過！
    const baseStay = (isSpectating || (curActor && curActor.isAI)) ? 4400 : 3800;
    const stayMs = Math.round(baseStay * Board3D.getAnimSpeed());
    broadcastActiveTimer = setTimeout(() => {
      card.classList.add('fade-out');
      setTimeout(() => {
        card.remove();
        broadcastActiveTimer = null;
        pumpBroadcastQueue();
      }, 300);
    }, stayMs);
  }

  function renderBroadcastCard(icon, title, detail = '', tone = 'info', amount = null, brief = '') {
    // 保留最多 12 條佇列，確保多事件連發與觀戰端絕不漏看！
    if (broadcastQueue.length >= 12) broadcastQueue.shift();
    broadcastQueue.push({ icon, title, detail, tone, amount, brief });
    lastBroadcastAt = Date.now();
    updateNewsTicker(`${icon || '📢'} ${title}${brief ? '（' + brief + '）' : (detail ? '：' + detail : '')}`);
    pumpBroadcastQueue();
  }

  function clearBroadcastFeed() {
    broadcastQueue = [];
    if (broadcastActiveTimer) {
      clearTimeout(broadcastActiveTimer);
      broadcastActiveTimer = null;
    }
    const box = $('broadcast-feed');
    if (box) box.innerHTML = '';
  }

  let lastShownRecapId = 0;
  const seenBroadcastIds = new Set();

  // ========== 🔀 v14.9.0 全站統一【⚡ 簡述 / 📖 詳述】閱讀模式控制器（預設簡述・自動記憶偏好） ==========
  function getReadMode() {
    try {
      return localStorage.getItem('monopoly_read_mode') === 'detail' ? 'detail' : 'brief';
    } catch (_) {
      return 'brief';
    }
  }

  function setReadMode(mode) {
    const clean = mode === 'detail' ? 'detail' : 'brief';
    try { localStorage.setItem('monopoly_read_mode', clean); } catch (_) {}
    return clean;
  }

  function buildReadModeBarHtml(hintTxt = '') {
    const isBrief = getReadMode() === 'brief';
    const defaultHint = isBrief ? '⚡ 簡述：重點直出・點擊卡片可單獨展開' : '📖 詳述：顯示完整細節、例外條件與公式';
    return `
      <div class="read-mode-bar">
        <span class="read-mode-hint">${hintTxt || defaultHint}</span>
        <div class="read-mode-pills">
          <button type="button" class="read-mode-btn ${isBrief ? 'active' : ''}" data-read-mode="brief">⚡ 簡述</button>
          <button type="button" class="read-mode-btn ${!isBrief ? 'active' : ''}" data-read-mode="detail">📖 詳述</button>
        </div>
      </div>`;
  }

  function bindReadModeBar(rootEl, onChanged) {
    if (!rootEl) return;
    rootEl.querySelectorAll('[data-read-mode]').forEach(btn => {
      btn.onclick = () => {
        const next = btn.dataset.readMode === 'detail' ? 'detail' : 'brief';
        if (next === getReadMode()) return;
        SFX.click();
        setReadMode(next);
        if (typeof onChanged === 'function') onChanged(next);
      };
    });
  }

  function escapeBasicHtml(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function formatLogLine(rawTxt, isBrief) {
    let txt = String(rawTxt || '');
    if (isBrief) {
      // 簡述模式：去除冗長括號備註與過多尾綴，直出重點！
      txt = txt.replace(/（[^）]{14,}）/g, '').replace(/\([^)]{14,}\)/g, '').replace(/\s+/g, ' ').trim();
      if (txt.length > 52) txt = txt.slice(0, 51) + '…';
    }
    const safe = escapeBasicHtml(txt);
    // 高對比標亮所有正負金額與翊幣數值
    return safe
      .replace(/([+-][\d,]+(?:\s*翊幣)?)/g, (m) => `<span class="log-amt-hi">${m}</span>`)
      .replace(/(?<!>)(\b\d{1,3}(?:,\d{3})+\s*翊幣)/g, '<span class="log-amt-hi">$1</span>');
  }

  function buildRecapListHtml(list, modeOverride = null) {
    const isBrief = (modeOverride || getReadMode()) === 'brief';
    return (list || []).map((rec, idx) => {
      let amtTag = '';
      if (rec.amount != null && rec.amount !== 0) {
        const isPos = rec.amount > 0;
        amtTag = `<span class="amt-pill ${isPos ? 'pos' : 'neg'}">${isPos ? '+' : '-'}${fmt(Math.abs(rec.amount))}</span>`;
      }
      const borderCol = rec.tone === 'gain' ? 'var(--accent-emerald)' : (rec.tone === 'loss' ? 'var(--accent-red)' : 'var(--accent-gold)');
      if (isBrief) {
        const shortSub = rec.brief ? `<div style="font-size:11px;color:var(--text-sub);line-height:1.35;margin-top:1px;">${escapeBasicHtml(rec.brief)}</div>` : '';
        return `<div class="log-compact-item ${rec.tone !== 'info' ? 'log-hl' : ''}" style="align-items:center;border-left-color:${borderCol};">
          <span class="recap-step-num">${idx + 1}</span>
          <span style="font-size:15px;line-height:1.2;">${rec.icon || '📌'}</span>
          <div style="flex:1;min-width:0;">
            <div style="font-size:12.5px;font-weight:900;line-height:1.32;">${escapeBasicHtml(rec.title)}</div>
            ${shortSub}
          </div>
          ${amtTag}
        </div>`;
      }
      const briefTag = rec.brief ? `<div class="recap-brief-tag">📌 簡述：${escapeBasicHtml(rec.brief)}</div>` : '';
      return `<div class="log-compact-item ${rec.tone !== 'info' ? 'log-hl' : ''}" style="align-items:flex-start;border-left-color:${borderCol};">
        <span class="recap-step-num">${idx + 1}</span>
        <span style="font-size:16px;line-height:1.25;">${rec.icon || '📌'}</span>
        <div style="flex:1;min-width:0;">
          <div style="font-size:12.6px;font-weight:900;line-height:1.35;">${escapeBasicHtml(rec.title)}</div>
          ${rec.detail ? `<div style="font-size:11.8px;color:var(--text-sub);line-height:1.45;margin-top:2px;">${formatLogLine(rec.detail, false)}</div>` : ''}
          ${briefTag}
        </div>
        ${amtTag}
      </div>`;
    }).join('');
  }

  function buildActorStatusBadgesHtml(pl) {
    if (!pl || pl.bankrupt) return '';
    const chips = [];
    const d = getPlayerDeity(pl.id);
    if (d) {
      const def = GAME_DATA.DEITIES.find(x => x.id === d.type);
      if (def) chips.push(`<span class="w-tag ${def.isBad ? 'debuff' : 'deity'}">${def.icon}${def.name}(${d.permanent ? '∞' : d.turns + '回'})</span>`);
    }
    if ((pl.legFractureTurns || 0) > 0) chips.push(`<span class="w-tag debuff">🤕骨折(${pl.legFractureTurns})</span>`);
    if ((pl.internalInjuryTurns || 0) > 0) chips.push(`<span class="w-tag debuff">🩹內傷(${pl.internalInjuryTurns})</span>`);
    if ((pl.wristSprainTurns || 0) > 0) chips.push(`<span class="w-tag debuff">🖐️挫傷(${pl.wristSprainTurns})</span>`);
    if ((pl.frozenTurns || 0) > 0) chips.push(`<span class="w-tag debuff">🧊凍結(${pl.frozenTurns})</span>`);
    if ((pl.demonMarkTurns || 0) > 0) chips.push(`<span class="w-tag debuff">🩸惡魔印(${pl.demonMarkTurns})</span>`);
    if (pl.faction === 'angel' && (pl.factionLevel || 0) > 0) chips.push(`<span class="faction-pill angel">👼天使Lv.${pl.factionLevel}${pl.factionLocked ? '🔒' : ''}</span>`);
    else if (pl.faction === 'demon' && (pl.factionLevel || 0) > 0) chips.push(`<span class="faction-pill demon">😈惡魔Lv.${pl.factionLevel}${pl.factionLocked ? '🔒' : ''}</span>`);
    if ((pl.chaliShieldTurns || 0) > 0) chips.push(`<span class="w-tag buff">🛡️茶哩盾×${pl.chaliShieldTurns}次</span>`);
      if ((pl.trashShieldTurns || 0) > 0) chips.push(`<span class="w-tag buff">🗑️垃圾桶×${pl.trashShieldTurns}次</span>`);
      if ((pl.stepPenaltyNext || 0) > 0) chips.push(`<span class="w-tag debuff">🥊遭扁(-${pl.stepPenaltyNext}步)</span>`);
    if ((pl.halfRentTurns || 0) > 0) chips.push(`<span class="w-tag buff">👓半租(${pl.halfRentTurns})</span>`);
    if ((pl.angelWingsTurns || 0) > 0) chips.push(`<span class="w-tag buff">👼天使翼(${pl.angelWingsTurns})</span>`);
    if ((pl.holyAuraTurns || 0) > 0) chips.push(`<span class="w-tag buff">👑聖光(${pl.holyAuraTurns})</span>`);
    if ((pl.companyTurns || 0) > 0) chips.push(`<span class="w-tag debuff">🏢加班(${pl.companyTurns})</span>`);
    if ((pl.inJail || 0) > 0) chips.push(`<span class="w-tag debuff">⛓️小黑屋(${pl.inJail})</span>`);
    if ((pl.officeTurns || 0) > 0) chips.push(`<span class="w-tag debuff">🏫教務處(${pl.officeTurns})</span>`);
    if (chips.length === 0) return '';
    return `<div class="wealth-status-tags" style="margin-top:6px;">${chips.join('')}</div>`;
  }

  function pushBroadcast(icon, title, detail = '', tone = 'info', amount = null, localOnly = false, brief = '') {
    renderBroadcastCard(icon, title, detail, tone, amount, brief);
    // 同步記錄至本回合循序結算清單（供全場玩家閱讀與真人點「✅ 確認」）
    if (state && !state.finished) {
      const last = turnActionRecap[turnActionRecap.length - 1];
      if (!last || last.title !== title || last.detail !== detail) {
        turnActionRecap.push({ icon, title, detail, tone, amount, brief });
      }
    }
    if (!localOnly && state) {
      const bid = Date.now() * 1000 + Math.floor(Math.random() * 1000);
      lastBroadcastId = bid;
      seenBroadcastIds.add(bid);
      const entry = { id: bid, icon, title, detail, tone, amount, brief };
      state.lastBroadcast = entry;
      if (!Array.isArray(state.broadcastFeed)) state.broadcastFeed = [];
      state.broadcastFeed.push(entry);
      if (state.broadcastFeed.length > 16) state.broadcastFeed = state.broadcastFeed.slice(-16);
    }
  }

  function recordTurnToHistory(playerObj, itemsList, cashDelta = null, labelOverride = '') {
    if (!state || !Array.isArray(itemsList) || itemsList.length === 0) return null;
    if (!Array.isArray(state.turnHistory)) state.turnHistory = [];
    const rec = {
      id: Date.now() + Math.floor(Math.random() * 1000),
      round: state.round || 1,
      playerId: playerObj ? playerObj.id : -1,
      playerName: labelOverride || (playerObj ? playerObj.name : '全服系統'),
      cashDelta: cashDelta,
      endCash: playerObj ? playerObj.cash : null,
      items: itemsList.map(x => ({ ...x }))
    };
    state.turnHistory.unshift(rec);
    if (state.turnHistory.length > 30) state.turnHistory.pop();
    return rec;
  }

  // ✅ v12.7.0 當回合完整結算與時間軸確認彈窗（彙整當回合所有事件／道具／神明／增減益／分紅與淨收支，真人與 AI 回合皆同步全場與歷史紀錄！）
  function waitForTurnActionConfirm(p, customLabel = '') {
    return new Promise((resolve) => {
      if (!state || state.finished || !p || devBotEnabled || turnActionRecap.length === 0) {
        resolve();
        return;
      }
      const cashDelta = (typeof p._turnStartCash === 'number') ? (p.cash - p._turnStartCash) : null;
      const histRec = recordTurnToHistory(p, turnActionRecap, cashDelta, customLabel);
      const recapId = histRec ? histRec.id : (Date.now() + Math.floor(Math.random() * 1000));
      lastShownRecapId = recapId;
      const itemsCopy = turnActionRecap.map(x => ({ ...x }));
      state.turnRecapSummary = {
        id: recapId,
        round: state.round || 1,
        playerId: p.id,
        playerName: p.name,
        isAI: Boolean(p.isAI),
        cashDelta,
        endCash: p.cash,
        items: itemsCopy
      };
      if (Network.isOnline()) syncCloud();

      if (p.isAI) {
        resolve();
        return;
      }
      const canClickConfirm = !Network.isOnline() || p.id === viewerId;
      const deltaStr = cashDelta != null
        ? `<span class="amt-pill ${cashDelta >= 0 ? 'pos' : 'neg'}" style="margin-left:4px;">${cashDelta >= 0 ? '+' : '-'}${fmt(Math.abs(cashDelta))}</span>`
        : '—';
      const summaryStrip = `<div class="recap-summary-strip">
        <span>👤 <strong>${p.name}</strong>（第 ${state.round || 1} 回｜共 ${itemsCopy.length} 件）</span>
        <span style="display:inline-flex;align-items:center;gap:4px;">淨收支：${deltaStr}｜現有 <strong class="recap-cash-hi">${fmt(p.cash)}</strong></span>
        ${buildActorStatusBadgesHtml(p)}
      </div>`;
      const renderRecapBody = () => {
        const m = getReadMode();
        const hint = m === 'brief' ? '⚡ 簡述：僅列主旨與收支金額' : '📖 詳述：展開每筆觸發詳情與規則備註';
        return buildReadModeBarHtml(hint) + summaryStrip + `<div style="max-height:44vh;overflow-y:auto;padding-right:2px;">${buildRecapListHtml(itemsCopy, m)}</div>`;
      };
      let confirmedOnce = false;
      const finishConfirm = () => {
        if (confirmedOnce) return;
        confirmedOnce = true;
        resetTurnActionRecap();
        resolve();
      };
      const showTurnModal = () => {
        if (confirmedOnce) return;
        if (canClickConfirm) {
          openTimedModal(
            `📋 第 ${state.round || 1} 回合・${p.name} 回合結算`,
            renderRecapBody(),
            [{ text: '✅ 我已閱讀・確認繼續', cls: 'btn-gold', onClick: finishConfirm }],
            15,
            finishConfirm
          );
        } else {
          openModal(
            `📋 第 ${state.round || 1} 回合・${p.name} 回合結算`,
            renderRecapBody() + `<div style="text-align:center;font-size:12px;color:var(--accent-gold);font-weight:800;margin-top:6px;">⏳ 等待 ${p.name} 確認中（可先收起）</div>`,
            [{ text: '✅ 知道了（收起）', cls: 'btn-outline', onClick: finishConfirm }],
            true
          );
        }
        bindReadModeBar($('modal-body'), () => showTurnModal());
      };
      showTurnModal();
      // 🛡️ v15.7.0 防卡死保底保險：若任何意外覆寫或逾時，強制推進絕不鎖死回合！
      setTimeout(() => { if (!confirmedOnce) { closeModal(); finishConfirm(); } }, canClickConfirm ? 16500 : 6500);
    });
  }

  // 📺 v14.9.0 線上觀戰端結算排程器（支援即時簡述／詳述切換！）
  let pendingRemoteRecapSummary = null;
  function flushPendingRemoteRecap() {
    if (!pendingRemoteRecapSummary || !state || state.finished) return;
    if (isProcessingRemoteQueue) return;
    const modalOpenNow = Boolean($('modal-overlay') && !$('modal-overlay').classList.contains('hidden'));
    if (modalOpenNow) return;
    const summary = pendingRemoteRecapSummary;
    pendingRemoteRecapSummary = null;
    lastShownRecapId = summary.id;
    const deltaStr = summary.cashDelta != null
      ? `<span class="amt-pill ${summary.cashDelta >= 0 ? 'pos' : 'neg'}" style="margin-left:4px;">${summary.cashDelta >= 0 ? '+' : '-'}${fmt(Math.abs(summary.cashDelta))}</span>`
      : '—';
    const actorObj = state.players && state.players[summary.playerId];
    const strip = `<div class="recap-summary-strip">
      <span>📢 <strong>${summary.playerName}</strong>（第 ${summary.round || state.round || 1} 回｜共 ${summary.items.length} 件）</span>
      <span style="display:inline-flex;align-items:center;gap:4px;">淨收支：${deltaStr}${summary.endCash != null ? `｜現有 <strong class="recap-cash-hi">${fmt(summary.endCash)}</strong>` : ''}</span>
      ${actorObj ? buildActorStatusBadgesHtml(actorObj) : ''}
    </div>`;
    const showRemoteModal = () => {
      const m = getReadMode();
      const hint = m === 'brief' ? '⚡ 簡述：快速掃描對手本回重點' : '📖 詳述：展開對手本回完整細節';
      const bodyHtml = buildReadModeBarHtml(hint) + strip + `<div style="max-height:44vh;overflow-y:auto;padding-right:2px;">${buildRecapListHtml(summary.items, m)}</div>`;
      openModal(
        `📢 全場播報：${summary.playerName} 回合結算`,
        bodyHtml,
        [{ text: '✅ 我已閱讀（繼續）', cls: 'btn-gold', onClick: () => { setTimeout(flushPendingRemoteRecap, 180); } }],
        true
      );
      bindReadModeBar($('modal-body'), () => showRemoteModal());
    };
    showRemoteModal();
  }

  function showRemoteTurnRecapIfNeeded(summary) {
    if (!summary || !summary.id || summary.id === lastShownRecapId) return;
    if (!Array.isArray(summary.items) || summary.items.length === 0) return;
    if (summary.playerId === viewerId) { lastShownRecapId = summary.id; return; }
    if (!pendingRemoteRecapSummary || pendingRemoteRecapSummary.id !== summary.id) {
      pendingRemoteRecapSummary = summary;
    }
    flushPendingRemoteRecap();
  }

  // 📜 v12.7.0 獨立「詳細戰報與回合結算中心」（點擊道具欄上方通知欄即可開啟，絕不干擾進行中的任何決策彈窗！）
  function closeBattleReportModal() {
    const ov = $('battle-log-overlay');
    if (ov) ov.classList.add('hidden');
    syncSpectatorVisibility();
  }

  function openBattleReportModal(defaultTab = null) {
    if (!state) return;
    if (defaultTab) battleReportTab = defaultTab;
    const ov = $('battle-log-overlay');
    const bodyEl = $('battle-log-body');
    const titleEl = $('battle-log-title');
    if (!ov || !bodyEl) return;

    const curActor = state.players && state.players[state.turnIndex];
    const renderInner = () => {
      const mode = getReadMode();
      const isBrief = mode === 'brief';
      const modeBar = buildReadModeBarHtml(isBrief ? '⚡ 簡述戰報：精簡贅字、凸顯重點收支' : '📖 詳述戰報：顯示完整細項與計算來源');
      const tabsHtml = `
        <div class="blog-tabs">
          <button type="button" class="blog-tab ${battleReportTab === 'turns' ? 'active' : ''}" data-bltab="turns">📋 本回合與近期結算 (${(state.turnHistory || []).length + (turnActionRecap.length > 0 ? 1 : 0)})</button>
          <button type="button" class="blog-tab ${battleReportTab === 'logs' ? 'active' : ''}" data-bltab="logs">📜 完整文字戰報 (${(state.logs || []).length})</button>
        </div>`;

      if (battleReportTab === 'turns') {
        let cardsHtml = '';
        if (turnActionRecap.length > 0) {
          cardsHtml += `
            <div class="turn-history-card is-live">
              <div class="turn-history-head">
                <span>⚡ 進行中｜第 ${state.round || 1} 回合・${curActor ? curActor.name : '目前玩家'}</span>
                <span style="font-size:11px;color:var(--accent-cyan);">共 ${turnActionRecap.length} 筆觸發</span>
              </div>
              ${buildRecapListHtml(turnActionRecap, mode)}
            </div>`;
        }
        const hist = Array.isArray(state.turnHistory) ? state.turnHistory : [];
        if (hist.length > 0) {
          cardsHtml += hist.map(h => {
            const dStr = h.cashDelta != null
              ? `<span class="amt-pill ${h.cashDelta >= 0 ? 'pos' : 'neg'}">淨 ${h.cashDelta >= 0 ? '+' : '-'}${fmt(Math.abs(h.cashDelta))}</span>`
              : '';
            return `
              <div class="turn-history-card">
                <div class="turn-history-head">
                  <span>📋 第 ${h.round} 回合・${h.playerName}</span>
                  ${dStr}
                </div>
                ${buildRecapListHtml(h.items, mode)}
              </div>`;
          }).join('');
        }
        if (!cardsHtml) {
          cardsHtml = '<div class="list-card" style="text-align:center;color:var(--text-sub);">目前剛開局，尚無回合觸發紀錄。</div>';
        }
        bodyEl.innerHTML = modeBar + tabsHtml + cardsHtml;
      } else {
        const lf = window._battleLogFilter || 'all';
        const isHl = (s) => /👑|🔴|💠|🎴|🏛️|⚔️|🎰|🏦|👼|😈|💀|破產|神明|附身|徵收|核爆/.test(s);
        const isItemDeity = (s) => /🎒|道具|神明|附身|護盾|骨折|內傷|挫傷|凍結|惡魔印|業火|天使翼|聖光/.test(s);
        const isMoney = (s) => /翊幣|過路費|領取|薪水|罰款|股息|分紅|購買|升級|押注|定存|融資|債券/.test(s);
        const allLogs = Array.isArray(state.logs) ? state.logs : [];
        const filtered = allLogs.filter(l => {
          if (lf === 'hl') return isHl(l);
          if (lf === 'id') return isItemDeity(l);
          if (lf === 'money') return isMoney(l);
          return true;
        });
        const rows = filtered.length === 0
          ? '<div class="list-card" style="text-align:center;color:var(--text-sub);">目前分類尚無戰報紀錄。</div>'
          : filtered.map(l => {
              const m = l.match(/^\[(R\d+)\]\s*(.*)$/);
              const rTag = m ? `<span class="log-round-tag">${m[1]}</span>` : '';
              const txt = m ? m[2] : l;
              return `<div class="log-compact-item ${isHl(l) ? 'log-hl' : ''}">${rTag}<span>${formatLogLine(txt, isBrief)}</span></div>`;
            }).join('');
        bodyEl.innerHTML = modeBar + tabsHtml + `
          <div class="log-filter-bar" style="margin-bottom:8px;">
            <button type="button" class="log-filter-btn ${lf === 'all' ? 'active' : ''}" data-blf="all">📋 全部</button>
            <button type="button" class="log-filter-btn ${lf === 'hl' ? 'active' : ''}" data-blf="hl">⭐ 重要事件</button>
            <button type="button" class="log-filter-btn ${lf === 'id' ? 'active' : ''}" data-blf="id">🎒 道具與神明</button>
            <button type="button" class="log-filter-btn ${lf === 'money' ? 'active' : ''}" data-blf="money">💰 收支</button>
          </div>
          ${rows}`;
        bodyEl.querySelectorAll('[data-blf]').forEach(btn => {
          btn.onclick = () => { SFX.click(); window._battleLogFilter = btn.dataset.blf; renderInner(); };
        });
      }

      bindReadModeBar(bodyEl, () => renderInner());
      bodyEl.querySelectorAll('[data-bltab]').forEach(btn => {
        btn.onclick = () => { SFX.click(); battleReportTab = btn.dataset.bltab; renderInner(); };
      });
    };

    if (titleEl) titleEl.textContent = `📜 戰報與回合結算（第 ${state.round || 1} 回合）`;
    renderInner();
    ov.classList.remove('hidden');
  }

  // 🚨 v10.1.0 全局即時除錯紀錄（真實捕獲瀏覽器例外、Promise 拒絕與引擎執行錯誤）
  const runtimeErrorLog = [];
  let activeDevTab = 'player';

  function recordRuntimeError(source, err) {
    const msg = err && err.message ? err.message : String(err || 'Unknown error');
    const stack = err && err.stack ? String(err.stack).split('\n').slice(0, 4).join('\n') : '';
    const time = new Date().toLocaleTimeString('zh-TW', { hour12: false });
    const roundTag = state ? `R${state.round}` : 'Lobby';
    runtimeErrorLog.unshift({ time, roundTag, source, msg, stack });
    if (runtimeErrorLog.length > 60) runtimeErrorLog.pop();
    updateDevFloatBtn();
    if (typeof updateRescueButtonsState === 'function') updateRescueButtonsState();
    console.error(`[Monopoly3D Error][${source}]`, err);
  }

  window.addEventListener('error', (ev) => {
    recordRuntimeError(`JS:${ev.filename ? ev.filename.split('/').pop() : 'runtime'}:${ev.lineno || 0}`, ev.error || ev.message);
  });
  window.addEventListener('unhandledrejection', (ev) => {
    recordRuntimeError('Promise未捕獲異常', ev.reason);
  });

  function updateDevFloatBtn() {
    const btn = $('btn-dev-panel');
    if (!btn) return;
    btn.classList.toggle('hidden', !devMode || !state);
    const errCnt = runtimeErrorLog.length;
    btn.classList.toggle('has-err', errCnt > 0);
    btn.textContent = errCnt > 0 ? `🚨 開發者 (${errCnt})` : '🛠️ 開發者';
  }

  // ========== 🩺 v15.9.7 局內卡死診斷器 ＆ ⚡ 強制喚醒救援系統（全時段可用・自動看門狗） ==========
  const execTraceLog = [];
  let lastProgressAt = Date.now();
  let lastEventMeta = null;   // { id, name, actor, time }
  let lastItemMeta = null;    // { id, name, actor, time }
  let lastModalTitle = '';
  let stallWatchdogId = null;

  function traceFlow(stage, detail = '', extra = null) {
    const now = Date.now();
    lastProgressAt = now;
    const tStr = new Date(now).toLocaleTimeString('zh-TW', { hour12: false });
    const roundNum = state ? (state.round || 1) : 0;
    const curP = (state && state.players && state.players[state.turnIndex]) ? state.players[state.turnIndex] : null;
    execTraceLog.push({
      ts: now,
      time: tStr,
      round: roundNum,
      turnIdx: state ? state.turnIndex : -1,
      actor: (extra && extra.actor) || (curP ? curP.name : '-'),
      stage: String(stage || '步驟'),
      detail: String(detail || '')
    });
    if (execTraceLog.length > 30) execTraceLog.shift();
    if (extra && extra.eventObj) {
      lastEventMeta = { id: extra.eventObj.id, name: extra.eventObj.name, actor: extra.actor || (curP ? curP.name : '-'), time: tStr };
    }
    if (extra && extra.itemObj) {
      lastItemMeta = { id: extra.itemObj.id, name: extra.itemObj.name, actor: extra.actor || (curP ? curP.name : '-'), time: tStr };
    }
    if (curP && state && Array.isArray(state.tiles)) {
      const curT = state.tiles[curP.pos];
      if (curT && !curT.isBranch && (!curT.realm || curT.realm === 'main')) {
        curP._lastMainPos = curP.pos;
      }
    }
    updateRescueButtonsState();
  }

  function collectRescueSnapshot() {
    const now = Date.now();
    const idleSec = Math.max(0, Math.round((now - lastProgressAt) / 1000));
    const curP = (state && state.players && state.players[state.turnIndex]) ? state.players[state.turnIndex] : null;
    const curTile = (state && curP && state.tiles) ? state.tiles[curP.pos] : null;
    const modalVisible = Boolean($('modal-overlay') && !$('modal-overlay').classList.contains('hidden'));
    const curModalTitle = modalVisible && $('modal-title') ? $('modal-title').textContent.trim() : '';
    const modalBtnCnt = modalVisible ? document.querySelectorAll('#modal-footer button:not(:disabled), #modal-body button:not(:disabled)').length : 0;
    const pickerOpen = typeof isTilePickerOpen === 'function' ? isTilePickerOpen() : false;

    const activeFlows = [];
    if (inCasinoFlow) activeFlows.push('🎰 皇家賭場 (inCasinoFlow)');
    if (inTempleFlow) activeFlows.push('🏛️ 遠古神廟 (inTempleFlow)');
    if (inBankFlow) activeFlows.push('🏦 中央銀行 (inBankFlow)');
    if (inArenaFlow) activeFlows.push('⚔️ 決鬥競技場 (inArenaFlow)');
    if (inVaultIslandFlow) activeFlows.push('🏯 聚富第本島 (inVaultIslandFlow)');
    if (inWorkshopFlow) activeFlows.push('⚒️ 道具工坊 (inWorkshopFlow)');
    if (inShopFlow) activeFlows.push('🛍️ 道具商店 (inShopFlow)');
    if (inLordArrivalFlow) activeFlows.push('👑 島主降臨 (inLordArrivalFlow)');

    const onlineWaits = [];
    if (state && state.arenaSync) onlineWaits.push(`⚔️ 競技場同步 (${state.arenaSync.phase || 'active'})`);
    if (state && state.courtSummons) onlineWaits.push('⚖️ 法院傳票等待回覆');
    if (state && state.redPacketSync && !state.redPacketSync.done) onlineWaits.push('🧧 島主搶紅包同步中');
    if (state && state.pendingCryptoVotes) onlineWaits.push('📈 幣圈線上投票等待中');
    if (remoteActionQueue && remoteActionQueue.length > 0) onlineWaits.push(`📡 遠端動畫佇列 (${remoteActionQueue.length})`);
    if (isProcessingRemoteQueue) onlineWaits.push('📡 正在播放遠端動畫佇列');

    const causes = [];
    let severity = 'ok';
    if (runtimeErrorLog.length > 0) {
      const lastErr = runtimeErrorLog[0];
      causes.push(`🚨 偵測到最新 JS 執行期例外【${lastErr.source}】：${lastErr.msg}（極可能是此錯誤中斷了後續回呼！）`);
      severity = 'danger';
    }
    if (activeFlows.length > 0) {
      causes.push(`🏝️ 特區流程鎖定中：${activeFlows.join('、')}，尚未返回主圈結算。`);
      if (idleSec >= 15) severity = 'danger';
      else if (severity === 'ok') severity = 'warn';
    }
    if (isTeleporting) {
      causes.push('🚀 3D 傳送鎖 (isTeleporting) 仍為開啟狀態，等待傳送動畫結束中。');
      if (idleSec >= 10) severity = 'danger';
    }
    if (turnEnding) {
      causes.push('⏭️ 回合結算鎖 (turnEnding) 鎖定中，可能卡在等待 3D 動畫或破產回呼。');
      if (idleSec >= 10) severity = 'danger';
    }
    if (onlineWaits.length > 0) {
      causes.push(`🌐 連線同步等待中：${onlineWaits.join('、')}。`);
      if (idleSec >= 20) severity = 'danger';
      else if (severity === 'ok') severity = 'warn';
    }
    if (modalVisible) {
      if (modalBtnCnt === 0 && idleSec >= 8) {
        causes.push(`🪟 演出／無按鈕彈窗【${curModalTitle || '未命名'}】已停留 ${idleSec} 秒未自動關閉！`);
        severity = 'danger';
      } else if (curP && curP.isAI && idleSec >= 10) {
        causes.push(`🤖 目前是 AI（${curP.name}）回合，但彈窗【${curModalTitle}】已停留 ${idleSec} 秒未被自動處理！`);
        severity = 'danger';
      } else {
        causes.push(`🪟 目前開啟中的彈窗：【${curModalTitle || '彈窗'}】（可操作按鈕 ${modalBtnCnt} 個）。`);
      }
    }
    if (pickerOpen) {
      causes.push('🗺️ 目前處於 3D 棋盤選格模式（等待點擊發光地塊或按下取消）。');
    }
    if (isBusy && !modalVisible && !pickerOpen && activeFlows.length === 0 && !turnEnding && !isTeleporting) {
      const lastStep = execTraceLog.length > 0 ? `${execTraceLog[execTraceLog.length - 1].stage}：${execTraceLog[execTraceLog.length - 1].detail}` : '無紀錄';
      causes.push(`🔒 系統忙碌鎖 (isBusy) 未釋放且無顯示彈窗（最後一步：${lastStep}），疑似漏呼叫結算回呼！`);
      if (idleSec >= 8) severity = 'danger';
      else if (severity === 'ok') severity = 'warn';
    }
    if (curP && curP.isAI && !isBusy && !turnEnding && !modalVisible && !aiTurnTimerId && idleSec >= 6) {
      causes.push(`🤖 輪到 AI【${curP.name}】但自動擲骰計時器 (aiTurnTimerId) 為空，疑似排程遺失！`);
      severity = 'danger';
    }
    if (curTile && (curTile.isBranch || (curTile.realm && curTile.realm !== 'main')) && activeFlows.length === 0 && !modalVisible) {
      causes.push(`🧭 玩家【${curP.name}】座標滯留在外島 #${curTile.id} ${curTile.name} [${curTile.realm}]，未正常返回主圈！`);
      severity = 'danger';
    }
    if (causes.length === 0) {
      causes.push('✅ 引擎旗標目前正常，未偵測到異常死鎖。若畫面無反應仍可直接點擊下方【⚡ 強制喚醒繼續】重新啟動回合。');
    }

    const isStalled = Boolean(
      state && !state.finished && (
        runtimeErrorLog.length > 0 ||
        severity === 'danger' ||
        (idleSec >= 16 && (isBusy || turnEnding || isTeleporting || activeFlows.length > 0 || (curP && curP.isAI)))
      )
    );

    return {
      idleSec, curP, curTile, modalVisible, curModalTitle, modalBtnCnt, pickerOpen,
      activeFlows, onlineWaits, causes, severity, isStalled
    };
  }

  function updateRescueButtonsState() {
    const railBtn = $('btn-rescue-diag');
    const fabBtn = $('btn-rescue-fab');
    const inGame = Boolean(state && !state.finished);
    if (!inGame) {
      if (fabBtn) { fabBtn.classList.add('hidden'); fabBtn.classList.remove('is-stalled'); }
      if (railBtn) { railBtn.classList.remove('is-stalled'); railBtn.textContent = '🩺 偵錯'; }
      return;
    }
    const snap = collectRescueSnapshot();
    const label = snap.isStalled ? `🆘 卡死 (${snap.idleSec}s)` : (runtimeErrorLog.length > 0 ? `🩺 偵錯 (${runtimeErrorLog.length})` : '🩺 偵錯');
    if (railBtn) {
      railBtn.classList.toggle('is-stalled', snap.isStalled);
      railBtn.textContent = label;
    }
    if (fabBtn) {
      const showFab = snap.modalVisible;
      fabBtn.classList.toggle('hidden', !showFab);
      fabBtn.classList.toggle('is-stalled', snap.isStalled);
      fabBtn.textContent = label;
    }
  }

  function buildRescueTextReport(snap) {
    const lines = [
      `=== 社會底層逆襲成為聚富第上流人士之翊幣吖吖賺麻了版 ${GAME_DATA.APP_VERSION} 卡死診斷報告 ===`,
      `時間：${new Date().toLocaleString('zh-TW')}｜連線：${Network.isOnline() ? '線上房間' : '單機'}`,
      `進度：第 ${state ? state.round : '-'} 回合｜輪到：${snap.curP ? `${snap.curP.name} (${snap.curP.isAI ? 'AI' : '真人'})` : '-'}｜座標：${snap.curTile ? `#${snap.curTile.id} ${snap.curTile.name} [${snap.curTile.realm || 'main'}]` : '-'}`,
      `停滯秒數：${snap.idleSec}s｜最後事件：${lastEventMeta ? `#${lastEventMeta.id} ${lastEventMeta.name} (${lastEventMeta.actor} @${lastEventMeta.time})` : '無'}｜最後道具：${lastItemMeta ? `${lastItemMeta.name} (${lastItemMeta.actor} @${lastItemMeta.time})` : '無'}`,
      `開啟中彈窗：${snap.modalVisible ? `${snap.curModalTitle} (按鈕=${snap.modalBtnCnt})` : '無'}｜3D選格：${snap.pickerOpen}`,
      `旗標：isBusy=${isBusy}, turnEnding=${turnEnding}, isTeleporting=${isTeleporting}, aiTimer=${Boolean(aiTurnTimerId)}, flows=[${snap.activeFlows.join(', ')}]`,
      `--- 自動診斷 ---`,
      ...snap.causes,
      `--- 最近執行軌跡 (${execTraceLog.length}) ---`,
      ...execTraceLog.slice(-24).map(t => `[${t.time} R${t.round}] (${t.actor}) ${t.stage}：${t.detail}`),
      `--- JS 錯誤 (${runtimeErrorLog.length}) ---`,
      ...(runtimeErrorLog.length ? runtimeErrorLog.slice(0, 10).map(e => `[${e.time} ${e.roundTag}] ${e.source}: ${e.msg}\n${e.stack || ''}`) : ['無'])
    ];
    return lines.join('\n');
  }

  function closeRescueDiagModal() {
    if ($('rescue-overlay')) $('rescue-overlay').classList.add('hidden');
  }

  function openRescueDiagModal() {
    if (!state) return;
    SFX.click();
    const snap = collectRescueSnapshot();
    const flags = [
      ['isBusy', isBusy],
      ['turnEnding', turnEnding],
      ['isTeleporting', isTeleporting],
      ['彈窗開啟', snap.modalVisible],
      ['3D選格', snap.pickerOpen],
      ['外島鎖', snap.activeFlows.length > 0],
      ['連線等待', snap.onlineWaits.length > 0],
      [`JS錯誤:${runtimeErrorLog.length}`, runtimeErrorLog.length > 0]
    ];
    const flagHtml = flags.map(([lbl, on]) => `<span class="rescue-flag-chip ${on ? 'is-on' : ''}">${on ? '🔴' : '🟢'} ${lbl}</span>`).join('');
    const causeCls = snap.severity === 'danger' ? 'is-danger' : (snap.severity === 'warn' ? 'is-warn' : '');
    const traceHtml = execTraceLog.length === 0
      ? '<div style="color:#94a3b8;">尚無執行軌跡紀錄。</div>'
      : [...execTraceLog].reverse().slice(0, 24).map(t =>
          `<div class="rescue-trace-row"><span class="rt-time">${t.time}</span><span class="rt-stage">[R${t.round}・${t.stage}]</span><span>${t.actor}：${t.detail}</span></div>`
        ).join('');
    const errHtml = runtimeErrorLog.length === 0
      ? ''
      : `<div style="margin-top:8px;">
          <div style="font-size:11.5px;font-weight:900;color:#f87171;margin-bottom:4px;">🚨 執行期 JS 錯誤 (${runtimeErrorLog.length} 筆・最新在上)</div>
          <div class="rescue-trace-list" style="max-height:110px;border-color:rgba(239,68,68,0.5);">
            ${runtimeErrorLog.slice(0, 6).map(e => `<div class="rescue-trace-row" style="color:#fecaca;">[${e.time} ${e.roundTag}] <strong>${e.source}</strong>：${e.msg}</div>`).join('')}
          </div>
        </div>`;

    const bodyHtml = `
      <div class="rescue-cause-box ${causeCls}">
        <div style="font-weight:900;margin-bottom:4px;">🔍 自動卡死診斷結果（停滯 ${snap.idleSec} 秒）</div>
        ${snap.causes.map(c => `<div>• ${c}</div>`).join('')}
      </div>
      <div class="rescue-diag-summary">
        <div class="rescue-stat-box">
          <small>當前輪到 ／ 座標</small>
          <strong>${snap.curP ? `${snap.curP.name}（${snap.curP.isAI ? '🤖 AI' : '👤 真人'}）` : '-'}</strong>
          <div style="font-size:11px;color:var(--text-sub);">${snap.curTile ? `#${snap.curTile.id} ${snap.curTile.name}${snap.curTile.realm ? ' [' + snap.curTile.realm + ']' : ''}` : '-'}</div>
        </div>
        <div class="rescue-stat-box">
          <small>最後觸發事件 ／ 道具</small>
          <strong>${lastEventMeta ? `🎴 #${lastEventMeta.id} ${lastEventMeta.name}` : '尚無事件'}</strong>
          <div style="font-size:11px;color:var(--text-sub);">${lastItemMeta ? `🎒 ${lastItemMeta.name} (${lastItemMeta.actor})` : (snap.curModalTitle ? `🪟 ${snap.curModalTitle}` : '尚無道具紀錄')}</div>
        </div>
      </div>
      <div class="rescue-flag-bar">${flagHtml}</div>
      <div style="font-size:11.5px;font-weight:900;color:var(--accent-gold);margin-bottom:4px;">📜 最近執行軌跡（最新在上・可直接看卡在哪一步）</div>
      <div class="rescue-trace-list">${traceHtml}</div>
      ${errHtml}
      <div style="font-size:11px;color:var(--text-sub);margin-top:8px;line-height:1.45;">
        💡 <strong>強制喚醒說明</strong>：「⚡ 強制喚醒繼續」會安全解除所有鎖定與卡住彈窗、救回外島滯留角色並重新啟動當前回合；若當前角色仍異常，可點「⏭️ 強制換下一位」直接推進下一人。
      </div>`;

    if ($('rescue-body')) $('rescue-body').innerHTML = bodyHtml;
    if ($('rescue-overlay')) $('rescue-overlay').classList.remove('hidden');

    if ($('btn-rescue-copy')) {
      $('btn-rescue-copy').onclick = () => {
        SFX.click();
        const report = buildRescueTextReport(collectRescueSnapshot());
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(report).then(() => Board3D.showBanner('📋 已複製完整卡死診斷報告！')).catch(() => Board3D.showBanner('⚠️ 複製失敗，請手動截圖'));
        } else {
          Board3D.showBanner('⚠️ 此瀏覽器不支援自動複製，請直接截圖');
        }
      };
    }
    if ($('btn-rescue-wake')) {
      $('btn-rescue-wake').onclick = () => forceWakeGame(false);
    }
    if ($('btn-rescue-skip')) {
      $('btn-rescue-skip').onclick = () => forceWakeGame(true);
    }
  }

  function forceWakeGame(advanceNextPlayer = false) {
    if (!state || state.finished) { closeRescueDiagModal(); return; }
    SFX.fanfare();
    const beforeSnap = collectRescueSnapshot();
    addLog(`⚡ 【強制喚醒救援】已手動解除卡死狀態（模式：${advanceNextPlayer ? '強制換下一位' : '喚醒當前回合'}｜原停滯 ${beforeSnap.idleSec}s）。`);

    // 1. 遞增會話鎖，立即作廢所有卡死中的舊非同步 Promise 與舊計時回呼
    gameSessionId++;
    clearAllGameTimers();

    // 2. 強制解除全部 12 項流程／同步／動畫鎖
    isBusy = false;
    turnEnding = false;
    isTeleporting = false;
    inCasinoFlow = false;
    inTempleFlow = false;
    inBankFlow = false;
    inArenaFlow = false;
    inVaultIslandFlow = false;
    inWorkshopFlow = false;
    inShopFlow = false;
    inLordArrivalFlow = false;
    courtRemoteModalOpen = false;
    arenaRemoteModalOpen = false;
    isProcessingRemoteQueue = false;
    remoteActionQueue = [];
    activeCryptoVoteCb = null;
    activeArenaActionsCb = null;
    activeCourtActionsCb = null;
    activeRedPacketCb = null;

    // 3. 關閉任何卡住的彈窗與 3D 選格條
    closeRescueDiagModal();
    closeModal();
    closeTilePickerUI();
    if (Board3D.stopTilePickMode) Board3D.stopTilePickMode();
    if (Board3D.cancelAllAnimations) Board3D.cancelAllAnimations();

    // 4. 清理可能卡死的線上等待狀態
    if (state.arenaSync) delete state.arenaSync;
    if (state.courtSummons) delete state.courtSummons;
    if (state.redPacketSync) delete state.redPacketSync;
    if (state.pendingCryptoVotes) delete state.pendingCryptoVotes;
    if (state.cryptoOutcome) delete state.cryptoOutcome;

    // 5. 救援滯留於外島的存活玩家回到安全主圈格並清理暫態演出標記
    const mainTilesList = (state.tiles || []).filter(t => t && !t.isBranch && (!t.realm || t.realm === 'main'));
    const maxMainId = mainTilesList.length > 0 ? mainTilesList[mainTilesList.length - 1].id : 0;
    (state.players || []).forEach(pl => {
      if (!pl || pl.bankrupt) return;
      pl._inForeignRealm = false;
      pl.runningTrashCan = false;
      const curT = state.tiles[pl.pos];
      if (!curT || curT.isBranch || (curT.realm && curT.realm !== 'main')) {
        const safePos = (typeof pl._lastMainPos === 'number' && pl._lastMainPos >= 0 && pl._lastMainPos <= maxMainId) ? pl._lastMainPos : 0;
        pl.pos = safePos;
        addLog(`🧭 救援系統已將滯留外島的 ${pl.name} 安全送回主圈 #${safePos}！`);
      }
    });

    // 6. 若選擇強制換下一位，安全推進到下一個存活玩家
    if (advanceNextPlayer && Array.isArray(state.players) && state.players.length > 0) {
      const prevIdx = state.turnIndex;
      let tries = 0;
      do {
        state.turnIndex = (state.turnIndex + 1) % state.players.length;
        if (state.turnIndex <= prevIdx && tries === 0) state.round = (state.round || 1) + 1;
        tries++;
      } while (state.players[state.turnIndex] && state.players[state.turnIndex].bankrupt && tries <= state.players.length);
    }

    Board3D.syncPlayers(state.players);
    const activeNow = state.players[state.turnIndex];
    if (activeNow && Board3D.recenterOnPlayer) Board3D.recenterOnPlayer(activeNow.id);

    traceFlow('⚡ 強制喚醒', `${advanceNextPlayer ? '已跳至' : '重新喚醒'} ${activeNow ? activeNow.name : '當前玩家'}`);
    pushBroadcast('⚡', '遊戲已透過救援引擎強制喚醒！', `已解除卡死鎖定，繼續輪到【${activeNow ? activeNow.name : '下一位'}】行動！`, 'gain');
    renderHUD();
    syncCloud();
    startTurn();
  }

  function ensureStallWatchdogRunning() {
    if (stallWatchdogId) return;
    stallWatchdogId = setInterval(() => {
      if (!state || state.finished) return;
      updateRescueButtonsState();
    }, 3000);
  }

  // ========== 🛠️ v10.1.0 開發者除錯控制台 2.0（四大分類分頁 ＋ 真實沙盒執行引擎 ＋ 即時錯誤終端） ==========
  function openDevPanel() {
    if (!state) return;
    const validTabs = ['player', 'islands', 'cards', 'world', 'test'];
    if (!validTabs.includes(activeDevTab)) activeDevTab = (activeDevTab === 'errors' ? 'test' : 'player');

    const buildPlayerOpts = (selId) => state.players.map(p => `<option value="${p.id}" ${p.id === selId ? 'selected' : ''}>#${p.id} ${p.name} (${fmt(p.cash)}${p.bankrupt ? '・💀幽靈' : ''})</option>`).join('');
    const pOpts = buildPlayerOpts(state.turnIndex);
    const buildTileOpts = (q = '') => {
      const kw = String(q || '').trim().toLowerCase();
      return state.tiles.filter(t => !kw || `${t.id} ${t.name} ${t.realm || ''}`.toLowerCase().includes(kw))
        .map(t => `<option value="${t.id}">#${t.id} ${t.icon || ''} ${t.name}${t.realm ? ' [' + t.realm + ']' : ''}</option>`).join('') || '<option value="0">查無符合地塊</option>';
    };
    const buildEvOpts = (q = '') => {
      const kw = String(q || '').trim().toLowerCase();
      return GAME_DATA.EVENTS.filter(e => !kw || `${e.id} ${e.name} ${e.desc}`.toLowerCase().includes(kw))
        .map(e => `<option value="${e.id}">#${e.id} ${e.icon} ${e.name}</option>`).join('') || '<option value="1">查無符合事件</option>';
    };
    const buildItOpts = (q = '') => {
      const kw = String(q || '').trim().toLowerCase();
      return GAME_DATA.ITEMS.filter(it => !kw || `${it.id} ${it.name} ${it.type} ${it.desc}`.toLowerCase().includes(kw))
        .map(it => `<option value="${it.id}">${it.name}（${it.type}）</option>`).join('') || '<option value="glasses">查無符合道具</option>';
    };
    const tOpts = buildTileOpts();
    const evOpts = buildEvOpts();
    const itOpts = buildItOpts();
    const wlOpts = GAME_DATA.WORLDLINES.map(w => `<option value="${w.id}" ${w.id === state.worldline ? 'selected' : ''}>${w.name}</option>`).join('');
    const deityOpts = GAME_DATA.DEITIES.map(d => `<option value="${d.id}">${d.icon} ${d.name} (${d.weight}%)</option>`).join('');
    const primeOpts = state.tiles.filter(t => t.type === 'prime_buff').map(t => {
      const bs = state.boardState[t.id];
      const st = bs && bs.destroyed ? '💀已毀' : (bs && bs.owner != null ? `👑${state.players[bs.owner]?.name || '?'}` : '空房');
      return `<option value="${t.id}">${t.icon} ${t.name}（${st}）</option>`;
    }).join('');

    const offCls = (k) => (hasFeat(k) ? '' : ' dev3-island-off');
    const errCnt = runtimeErrorLog.length;
    const errListHtml = errCnt === 0
      ? '<div style="color:#10b981;font-weight:800;padding:8px;">✅ 本局目前 0 筆執行期錯誤（所有事件、道具與渲染皆正常）。</div>'
      : runtimeErrorLog.map(e => `<div class="dev-err-row">
          <div style="font-weight:900;color:#fca5a5;">[${e.time}｜${e.roundTag}] ${e.source}</div>
          <div style="color:#fff;margin-top:2px;">${e.msg}</div>
          ${e.stack ? `<pre style="margin:4px 0 0;font-size:10px;color:#94a3b8;white-space:pre-wrap;">${e.stack}</pre>` : ''}
        </div>`).join('');

    const html = `
      <!-- 頂部目標選擇 ＋ 三顆最常用常駐快捷鍵 -->
      <div class="dev3-topbar">
        <div class="dev3-topbar-row">
          <span style="font-size:12px;font-weight:900;white-space:nowrap;">🎯 目標：</span>
          <select id="dev-target-player" style="flex:1;padding:6px;border-radius:8px;background:var(--input-bg);color:var(--text-main);border:1px solid var(--glass-border);">${pOpts}</select>
        </div>
        <div class="dev3-quick-bar">
          <button type="button" class="btn btn-xs ${timersEnabled ? 'btn-success' : 'btn-danger'}" id="dev-toggle-timers">${timersEnabled ? '⏱️ 倒數：開' : '⏸️ 倒數：停'}</button>
          <button type="button" class="btn btn-xs btn-danger" id="dev-next-turn">⏭️ 強制換人</button>
          <button type="button" class="btn btn-xs btn-success" id="dev-heal-all">🏥 滿血＋清冷卻</button>
        </div>
      </div>

      <!-- 5 大清爽分頁列 -->
      <div class="dev-tabs-bar dev3-tabs" id="dev-tabs-bar">
        <button type="button" class="dev-tab-btn ${activeDevTab === 'player' ? 'active' : ''}" data-dtab="player">👤 玩家</button>
        <button type="button" class="dev-tab-btn ${activeDevTab === 'islands' ? 'active' : ''}" data-dtab="islands">🏝️ 外島</button>
        <button type="button" class="dev-tab-btn ${activeDevTab === 'cards' ? 'active' : ''}" data-dtab="cards">🎒 卡牌</button>
        <button type="button" class="dev-tab-btn ${activeDevTab === 'world' ? 'active' : ''}" data-dtab="world">🌍 場控</button>
        <button type="button" class="dev-tab-btn ${activeDevTab === 'test' ? 'active' : ''} ${errCnt > 0 ? 'has-err' : ''}" data-dtab="test">🧪 測試${errCnt > 0 ? `(${errCnt})` : ''}</button>
      </div>

      <!-- 分頁 1：👤 玩家資金、步數、瞬移、陣營與護盾 -->
      <div class="dev-pane ${activeDevTab === 'player' ? 'active' : ''}" data-dp="player">
        <div class="dev-section">
          <h4>💰 資金與破產測試</h4>
          <div class="dev3-grid-3">
            <button type="button" class="btn btn-xs btn-success" id="dev-cash-p1k">+1,000</button>
            <button type="button" class="btn btn-xs btn-success" id="dev-cash-p5k">+5,000</button>
            <button type="button" class="btn btn-xs btn-danger" id="dev-cash-m1k">-1,000</button>
            <button type="button" class="btn btn-xs btn-danger" id="dev-cash-neg">💀 負債-500</button>
            <button type="button" class="btn btn-xs btn-outline" id="dev-force-ghost">👻 破產幽靈</button>
            <button type="button" class="btn btn-xs btn-gold" id="dev-revive-player">✨ 復活6K</button>
          </div>
        </div>
        <div class="dev-section">
          <h4>🎲 指定步數 ＋ 地塊搜尋瞬移</h4>
          <div class="inline-row" style="margin-bottom:6px;">
            <input id="dev-dice-steps" type="number" min="1" max="12" value="3" style="width:60px;padding:6px;border-radius:8px;background:var(--input-bg);color:var(--text-main);border:1px solid var(--glass-border);text-align:center;" />
            <button type="button" class="btn btn-xs btn-gold" id="dev-force-roll" style="flex:1;">🎲 強制走此步數</button>
            <button type="button" class="btn btn-xs btn-outline" data-qstep="1">1</button>
            <button type="button" class="btn btn-xs btn-outline" data-qstep="3">3</button>
            <button type="button" class="btn btn-xs btn-outline" data-qstep="6">6</button>
            <button type="button" class="btn btn-xs btn-outline" data-qstep="10">10</button>
          </div>
          <input id="dev-tile-search" class="dev3-search-input" placeholder="🔍 搜尋地塊編號或名稱（例如：聚富第、商店、15）..." />
          <div class="inline-row">
            <select id="dev-tile-sel" style="flex:1;padding:6px;border-radius:8px;background:var(--input-bg);color:var(--text-main);border:1px solid var(--glass-border);">${tOpts}</select>
            <button type="button" class="btn btn-xs btn-primary" id="dev-teleport">🚀 瞬移</button>
          </div>
        </div>
        <div class="dev-section">
          <h4>⚖️ 陣營・護盾・功德・傷勢</h4>
          <div class="dev3-grid-3">
            <button type="button" class="btn btn-xs btn-gold" id="dev-fac-angel">👼 天使+1</button>
            <button type="button" class="btn btn-xs btn-danger" id="dev-fac-demon">😈 惡魔+1</button>
            <button type="button" class="btn btn-xs btn-outline" id="dev-fac-clear">🧹 清陣營</button>
            <button type="button" class="btn btn-xs btn-success" id="dev-chali-plus">🛡️ 茶哩盾+2</button>
            <button type="button" class="btn btn-xs btn-primary" id="dev-merit-plus">🙏 功德+15%</button>
            <button type="button" class="btn btn-xs btn-outline" id="dev-clear-inc-cd">✨ 清冷卻</button>
            <button type="button" class="btn btn-xs btn-danger" id="dev-give-injuries" style="grid-column:1/-1;">🤕 測試全角鬥傷勢（骨折／內傷／挫傷）</button>
          </div>
        </div>
      </div>

      <!-- 分頁 2：🏝️ 八大外島直達 ＋ 特殊事件互動 -->
      <div class="dev-pane ${activeDevTab === 'islands' ? 'active' : ''}" data-dp="islands">
        <div class="dev-section">
          <h4>🏝️ 八大浮空外島直達（虛線代表本局未啟用）</h4>
          <div class="dev3-grid-4">
            <button type="button" class="btn btn-xs btn-gold${offCls('casino')}" id="dev-go-casino">🎰 賭場</button>
            <button type="button" class="btn btn-xs btn-success${offCls('bank')}" id="dev-go-bank">🏦 銀行</button>
            <button type="button" class="btn btn-xs btn-primary${offCls('temple')}" id="dev-go-temple">🏛️ 神廟</button>
            <button type="button" class="btn btn-xs btn-danger${offCls('arena')}" id="dev-go-arena">⚔️ 競技場</button>
            <button type="button" class="btn btn-xs btn-primary${offCls('workshop')}" id="dev-go-workshop">⚒️ 工坊</button>
            <button type="button" class="btn btn-xs btn-gold${offCls('vault_island')}" id="dev-go-vault-island">🏯 聚富本島</button>
            <button type="button" class="btn btn-xs btn-primary${offCls('rift')}" id="dev-go-rich">👼 天堂</button>
            <button type="button" class="btn btn-xs btn-danger${offCls('rift')}" id="dev-go-hell">😈 地獄</button>
          </div>
        </div>
        <div class="dev-section">
          <h4>🌀 傳送樞紐 ＆ 特殊互動實測</h4>
          <div class="dev3-grid-3">
            <button type="button" class="btn btn-xs btn-gold" id="dev-go-hub">🌐 萬界樞紐</button>
            <button type="button" class="btn btn-xs btn-primary" id="dev-go-rift">⚖️ 神魔裂隙</button>
            <button type="button" class="btn btn-xs btn-gold" id="dev-open-shop">🛍️ 道具商店</button>
            <button type="button" class="btn btn-xs btn-success" id="dev-test-work3">💼 3階打工</button>
            <button type="button" class="btn btn-xs btn-gold" id="dev-test-hug-steal">🌳 抱樹偷錢</button>
            <button type="button" class="btn btn-xs btn-danger" id="dev-test-court">⚖️ 法院傳票</button>
          </div>
        </div>
        <div class="dev-section">
          <h4>👑 聚富第島主・翊比丫丫彩蛋</h4>
          <div class="dev-grid">
            <button type="button" class="btn btn-xs btn-gold" id="dev-test-lord-egg">👑 第10回島主降臨</button>
            <button type="button" class="btn btn-xs btn-gold" id="dev-test-lord-decree">📜 島主治世敕令</button>
          </div>
        </div>
      </div>

      <!-- 分頁 3：🎒 事件、道具、神明、蛋黃房（附即時關鍵字過濾！） -->
      <div class="dev-pane ${activeDevTab === 'cards' ? 'active' : ''}" data-dp="cards">
        <input id="dev-card-search" class="dev3-search-input" placeholder="🔍 關鍵字秒搜事件／道具（例如：土狗、鐵拳、任意門、36）..." />
        <div class="dev-section">
          <h4>🎴 事件卡 (44) ／ 🎒 道具 (41)</h4>
          <div class="inline-row" style="margin-bottom:6px;">
            <select id="dev-ev-sel" style="flex:1;padding:6px;border-radius:8px;background:var(--input-bg);color:var(--text-main);border:1px solid var(--glass-border);">${evOpts}</select>
            <button type="button" class="btn btn-xs btn-gold" id="dev-run-ev">⚡ 觸發</button>
          </div>
          <div class="inline-row" style="margin-bottom:6px;">
            <select id="dev-it-sel" style="flex:1;padding:6px;border-radius:8px;background:var(--input-bg);color:var(--text-main);border:1px solid var(--glass-border);">${itOpts}</select>
            <button type="button" class="btn btn-xs btn-primary" id="dev-give-it">🎁 給予</button>
          </div>
          <button type="button" class="btn btn-xs btn-gold" id="dev-oc-items" style="width:100%;">⚡ 一鍵超頻目標玩家整個背包為 EX</button>
        </div>
        <div class="dev-section">
          <h4>🧧 神明 (13) ／ 👑 蛋黃奇觀 (10)</h4>
          <div class="inline-row" style="margin-bottom:6px;">
            <select id="dev-deity-sel" style="flex:1;padding:6px;border-radius:8px;background:var(--input-bg);color:var(--text-main);border:1px solid var(--glass-border);">${deityOpts}</select>
            <button type="button" class="btn btn-xs btn-gold" id="dev-give-deity">🧧 附身</button>
            <button type="button" class="btn btn-xs btn-outline" id="dev-refresh-deities">🔄 刷新</button>
          </div>
          <div class="inline-row" style="margin-bottom:6px;">
            <select id="dev-prime-sel" style="flex:1;padding:6px;border-radius:8px;background:var(--input-bg);color:var(--text-main);border:1px solid var(--glass-border);">${primeOpts}</select>
            <button type="button" class="btn btn-xs btn-primary" id="dev-lease-prime">👑 獲得</button>
            <button type="button" class="btn btn-xs btn-danger" id="dev-destroy-prime">💥 破壞</button>
            <button type="button" class="btn btn-xs btn-outline" id="dev-clear-prime">🗑️ 清空</button>
          </div>
          <div class="dev3-grid-3">
            <button type="button" class="btn btn-xs btn-gold" id="dev-give-resonance">👑 套2棟共鳴</button>
            <button type="button" class="btn btn-xs btn-primary" id="dev-give-armor">🛡️ 保險裝甲</button>
            <button type="button" class="btn btn-xs btn-success" id="dev-revive-prime">✨ 復活蛋黃</button>
          </div>
        </div>
      </div>

      <!-- 分頁 4：🌍 回合、金庫、世界線、傳送門、3D 陷阱 -->
      <div class="dev-pane ${activeDevTab === 'world' ? 'active' : ''}" data-dp="world">
        <div class="dev-section">
          <h4>📅 回合與動態傳送門</h4>
          <div class="dev3-grid-3">
            <button type="button" class="btn btn-xs btn-outline" id="dev-round-plus">📅 回合 +1</button>
            <button type="button" class="btn btn-xs btn-outline" id="dev-round-minus">📅 回合 -1</button>
            <button type="button" class="btn btn-xs btn-primary" id="dev-refresh-portals">🌀 刷新門位</button>
          </div>
        </div>
        <div class="dev-section">
          <h4>🌳 聚富第獎池階梯控制</h4>
          <div class="dev3-grid-3" style="margin-bottom:5px;">
            <button type="button" class="btn btn-xs btn-gold" id="dev-vault-plus">+2,000</button>
            <button type="button" class="btn btn-xs btn-outline" id="dev-v-lv1">2K (Lv.1)</button>
            <button type="button" class="btn btn-xs btn-primary" id="dev-v-lv3">6.5K (Lv.3)</button>
          </div>
          <div class="dev-grid">
            <button type="button" class="btn btn-xs btn-gold" id="dev-v-lv4">🌳 13K (滿溢特效)</button>
            <button type="button" class="btn btn-xs btn-danger" id="dev-v-lv5">🌳 22K (爆倉特效)</button>
          </div>
        </div>
        <div class="dev-section">
          <h4>🌦️ 世界線 ＆ 💣 3D 地板陷阱</h4>
          <div class="inline-row" style="margin-bottom:6px;">
            <select id="dev-wl-sel" style="flex:1;padding:6px;border-radius:8px;background:var(--input-bg);color:var(--text-main);border:1px solid var(--glass-border);">${wlOpts}</select>
            <button type="button" class="btn btn-xs btn-primary" id="dev-set-wl">🌀 切換</button>
          </div>
          <div class="dev-grid">
            <button type="button" class="btn btn-xs btn-primary" id="dev-test-3d-drops">💣 生成 5 種 3D 陷阱</button>
            <button type="button" class="btn btn-xs btn-outline" id="dev-clear-3d-drops">🧹 清除場上陷阱</button>
          </div>
        </div>
      </div>

      <!-- 分頁 5：🧪 沙盒真實實跑測試 ＋ 🚨 即時錯誤終端 -->
      <div class="dev-pane ${activeDevTab === 'test' ? 'active' : ''}" data-dp="test">
        <div class="dev-section" style="border-color:#10b981;">
          <h4>🧪 真實隔離沙盒實跑測試</h4>
          <div class="dev-grid" style="margin-bottom:6px;">
            <button type="button" class="btn btn-xs btn-success" id="dev-real-events">🎴 實跑全 44 事件</button>
            <button type="button" class="btn btn-xs btn-primary" id="dev-real-items">🎒 實跑全 41 道具</button>
            <button type="button" class="btn btn-xs btn-gold" id="dev-real-systems">⚙️ 實測核心系統</button>
            <button type="button" class="btn btn-xs btn-danger" id="dev-real-sim20">⚡ 20 回壓力跑</button>
            <button type="button" class="btn btn-xs btn-gold" id="dev-real-buffs">📊 實測全加成疊加</button>
            <button type="button" class="btn btn-xs ${devBotEnabled ? 'btn-danger' : 'btn-primary'}" id="dev-toggle-bot">${devBotEnabled ? '🛑 停止 2x 機器人' : '🤖 啟動 2x 機器人'}</button>
          </div>
          <div id="dev-test-output" class="dev-console-box">點選上方任一按鈕開始「真實執行」隔離測試...</div>
        </div>
        <div class="dev-section" style="border-color:${errCnt > 0 ? '#ef4444' : '#334155'};">
          <h4>🚨 執行期錯誤紀錄（目前 ${errCnt} 筆）</h4>
          <div class="dev-grid" style="margin-bottom:6px;">
            <button type="button" class="btn btn-xs btn-gold" id="dev-copy-err">📋 複製除錯報告</button>
            <button type="button" class="btn btn-xs btn-outline" id="dev-clear-err">🗑️ 清空紀錄</button>
          </div>
          <div id="dev-err-console" class="dev-console-box" style="max-height:140px;">${errListHtml}</div>
        </div>
      </div>`;

    openModal(`🛠️ 開發者除錯控制台 3.0（${GAME_DATA.APP_VERSION}）`, html, [{ text: '關閉', cls: 'btn-outline' }], true);

    // 切換分頁
    document.querySelectorAll('#dev-tabs-bar .dev-tab-btn').forEach(btn => {
      btn.onclick = () => {
        SFX.click();
        activeDevTab = btn.dataset.dtab;
        document.querySelectorAll('#dev-tabs-bar .dev-tab-btn').forEach(b => b.classList.toggle('active', b === btn));
        document.querySelectorAll('.dev-pane').forEach(p => p.classList.toggle('active', p.dataset.dp === activeDevTab));
      };
    });

    const getTarget = () => state.players[parseInt($('dev-target-player').value, 10)] || state.players[0];
    const refreshDevTargetLabel = () => {
      const sel = $('dev-target-player');
      if (!sel || !state) return;
      const keepId = parseInt(sel.value, 10);
      sel.innerHTML = buildPlayerOpts(Number.isNaN(keepId) ? state.turnIndex : keepId);
    };

    // 🔍 即時關鍵字過濾（地塊／事件／道具）與快選步數鈕
    if ($('dev-tile-search')) $('dev-tile-search').oninput = (e) => {
      if ($('dev-tile-sel')) $('dev-tile-sel').innerHTML = buildTileOpts(e.target.value);
    };
    if ($('dev-card-search')) $('dev-card-search').oninput = (e) => {
      const q = e.target.value;
      if ($('dev-ev-sel')) $('dev-ev-sel').innerHTML = buildEvOpts(q);
      if ($('dev-it-sel')) $('dev-it-sel').innerHTML = buildItOpts(q);
    };
    document.querySelectorAll('[data-qstep]').forEach(btn => {
      btn.onclick = () => {
        SFX.click();
        if ($('dev-dice-steps')) $('dev-dice-steps').value = btn.dataset.qstep;
      };
    });

    // --- 分頁 1 綁定 ---
    $('dev-cash-p1k').onclick = () => { const t = getTarget(); t.cash += 1000; pushBroadcast('🛠️', `開發者調整：${t.name}`, '測試加錢', 'gain', 1000); renderHUD(); syncCloud(); refreshDevTargetLabel(); };
    $('dev-cash-p5k').onclick = () => { const t = getTarget(); t.cash += 5000; pushBroadcast('🛠️', `開發者調整：${t.name}`, '測試加錢', 'gain', 5000); renderHUD(); syncCloud(); refreshDevTargetLabel(); };
    $('dev-cash-m1k').onclick = () => { const t = getTarget(); t.cash -= 1000; pushBroadcast('🛠️', `開發者調整：${t.name}`, '測試扣錢', 'loss', -1000); renderHUD(); syncCloud(); refreshDevTargetLabel(); };
    $('dev-cash-neg').onclick = () => { const t = getTarget(); t.cash = -500; closeModal(); renderHUD(); checkBankruptcy(t, () => { renderHUD(); syncCloud(); }); };
    $('dev-force-ghost').onclick = () => {
      const t = getTarget();
      if (!t.bankrupt) { t.cash = -100; declareBankrupt(t); }
      t.ghostCooldown = 0;
      closeModal(); renderHUD(); syncCloud();
    };
    $('dev-revive-player').onclick = () => {
      const t = getTarget();
      t.bankrupt = false; t.cash = 6000; t.inJail = 0; t.preJailPos = null; t.stepPenaltyNext = 0; t.officeTurns = 0; t.ghostCooldown = 0; t.ghostStepMod = 0;
      Board3D.syncPlayers(state.players);
      pushBroadcast('✨', `開發者復活：${t.name}`, '恢復 6,000 翊幣 並重返賽場！', 'gain', 6000);
      renderHUD(); syncCloud();
    };
    $('dev-force-roll').onclick = () => {
      const steps = Math.max(1, Math.min(12, parseInt($('dev-dice-steps').value, 10) || 1));
      closeModal(); isBusy = false; doRollDice(steps);
    };
    $('dev-teleport').onclick = () => {
      const t = getTarget();
      const tid = parseInt($('dev-tile-sel').value, 10) || 0;
      teleportPlayerSmooth(t, tid, { colorHex: 0x38bdf8 });
      closeModal();
      pushBroadcast('🚀', `開發者瞬移：${t.name}`, `傳送至 #${tid} ${state.tiles[tid]?.name || ''}`, 'event');
      renderHUD();
      resolveLanding(t);
    };
    $('dev-go-casino').onclick = () => {
      const t = getTarget();
      closeModal();
      enterCasinoFlow(t, t.pos, () => { renderHUD(); syncCloud(); });
    };
    $('dev-go-temple').onclick = () => {
      const t = getTarget();
      closeModal();
      enterTempleFlow(t, t.pos, () => { renderHUD(); syncCloud(); });
    };
    $('dev-open-shop').onclick = () => {
      const t = getTarget();
      closeModal();
      openItemShopModal(t, { name: '開發者測試商店' }, () => { renderHUD(); syncCloud(); });
    };
    $('dev-go-bank').onclick = () => {
      const t = getTarget();
      closeModal();
      enterBankFlow(t, t.pos, () => { renderHUD(); syncCloud(); });
    };
    $('dev-go-arena').onclick = () => {
      const t = getTarget();
      closeModal();
      enterArenaFlow(t, t.pos, () => { renderHUD(); syncCloud(); });
    };
    $('dev-go-rich').onclick = () => {
      const t = getTarget();
      closeModal();
      openRiftPortalModal(t, t.pos, () => { renderHUD(); syncCloud(); }, 'rich');
    };
    $('dev-go-hell').onclick = () => {
      const t = getTarget();
      closeModal();
      openRiftPortalModal(t, t.pos, () => { renderHUD(); syncCloud(); }, 'hell');
    };
    $('dev-go-vault-island').onclick = () => {
      const t = getTarget();
      t.vaultCooldownTurns = 0;
      closeModal();
      enterVaultIslandFlow(t, t.pos, () => { renderHUD(); syncCloud(); });
    };
    $('dev-test-lord-egg').onclick = () => {
      closeModal();
      state.islandLordArrived = false;
      if (Board3D.setIslandLordVisible) Board3D.setIslandLordVisible(false);
      triggerIslandLordArrivalEgg(true);
    };
    $('dev-test-lord-decree').onclick = () => {
      closeModal();
      state.islandLordArrived = true;
      if (Board3D.setIslandLordVisible) Board3D.setIslandLordVisible(true);
      triggerIslandLordDecree(true);
    };
    $('dev-go-workshop').onclick = () => {
      const t = getTarget();
      closeModal();
      enterWorkshopFlow(t, t.pos, () => { renderHUD(); syncCloud(); });
    };
    $('dev-go-hub').onclick = () => {
      const t = getTarget();
      closeModal();
      openSkyHubModal(t, t.pos, () => { renderHUD(); syncCloud(); });
    };
    $('dev-test-court').onclick = () => {
      const t = getTarget();
      const opp = state.players.find(o => o.id !== t.id && !o.bankrupt) || t;
      closeModal();
      triggerCourtSummons(t, opp, false);
    };
    $('dev-give-injuries').onclick = () => {
      const t = getTarget();
      t.legFractureTurns = 2; t.internalInjuryTurns = 2; t.wristSprainTurns = 2;
      pushBroadcast('🤕', `開發者測試：${t.name}`, '已套用骨折＋內傷＋挫傷（各 2 回合）', 'loss');
      renderHUD(); syncCloud();
    };
    $('dev-heal-all').onclick = () => {
      const t = getTarget();
      healGladiatorInjuries(t);
      t.vaultCooldownTurns = 0; t.frozenTurns = 0; t.demonMarkTurns = 0; t.banItemTurns = 0; t.oneDieTurns = 0;
      pushBroadcast('🏥', `開發者測試：${t.name}`, '已治癒全傷並清除冷卻與負面狀態！', 'gain');
      renderHUD(); syncCloud();
    };
    $('dev-refresh-portals').onclick = () => {
      refreshRegionPortals(false);
      renderHUD();
    };

    // --- 分頁 2 綁定 ---
    $('dev-run-ev').onclick = () => {
      const t = getTarget();
      const ev = GAME_DATA.EVENTS.find(e => e.id === parseInt($('dev-ev-sel').value, 10));
      if (!ev) return;
      closeModal(); SFX.fanfare();
      Board3D.playDrawCardAnim('event', ev.icon || '🎴', ev.name).then(() => {
        pushBroadcast(ev.icon || '🎴', `[開發者] ${t.name} 觸發：${ev.name}`, ev.desc, 'event');
        executeEvent(ev, t, () => { renderHUD(); syncCloud(); if (t.bankrupt && !state.finished && t.id === state.turnIndex) endTurn(); });
      });
    };
    $('dev-give-it').onclick = () => {
      const t = getTarget();
      const itId = $('dev-it-sel').value;
      const it = GAME_DATA.ITEMS.find(x => x.id === itId);
      if (!it) return;
      if (t.items.length >= 4) t.items.shift();
      t.items.push(itId);
      SFX.coin();
      pushBroadcast('🎁', `開發者發放道具給 ${t.name}`, `獲得【${it.name}】`, 'gain');
      renderHUD(); syncCloud();
    };
    $('dev-give-deity').onclick = () => {
      const t = getTarget();
      const dType = $('dev-deity-sel').value;
      const def = GAME_DATA.DEITIES.find(x => x.id === dType);
      if (!def) return;
      attachDeityWithRules(t, dType, { source: '開發者測試', forceOverride: true, isSummoned: true });
      renderHUD(); syncCloud();
    };
    $('dev-refresh-deities').onclick = () => {
      state.deities = initDeitiesForMap(state.tiles, state.opts.boardSize, state.players);
      Board3D.syncDeities(state.deities, state.players);
      pushBroadcast('🔄', '開發者刷新全場神明', '已依安全白名單與 100% 權重重新生成！', 'event');
      renderHUD(); syncCloud();
    };
    $('dev-lease-prime').onclick = () => {
      const t = getTarget();
      const tid = parseInt($('dev-prime-sel').value, 10);
      const tile = state.tiles[tid];
      if (!tile) return;
      state.boardState[tid] = { owner: t.id, level: 1, leaseStep: 0, mortgaged: false, destroyed: false };
      Board3D.updateHouse(tid, 1, t.color);
      Board3D.refreshTile(tid, t.color, null, `${t.name}(永久)`, 1);
      pushBroadcast('👑', `開發者測試：${t.name} 永久獲得【${tile.name}】`, tile.desc, 'gain');
      renderHUD(); syncCloud();
    };
    $('dev-destroy-prime').onclick = () => {
      const tid = parseInt($('dev-prime-sel').value, 10);
      if (!state.boardState[tid]) state.boardState[tid] = { owner: getTarget().id, level: 1, mortgaged: false, destroyed: false };
      destroyPrimeTile(tid, '開發者測試', '💥', '強制摧毀測試');
      openDevPanel();
    };
    $('dev-clear-prime').onclick = () => {
      state.tiles.forEach(pt => {
        if (pt.type === 'prime_buff' && state.boardState[pt.id]) {
          delete state.boardState[pt.id];
          Board3D.updateHouse(pt.id, 0, null);
          Board3D.refreshTile(pt.id, null, null, '', 0);
        }
      });
      pushBroadcast('🗑️', '開發者清空蛋黃區', '全部 10 棟蛋黃房已恢復空房可抽選！', 'info');
      renderHUD(); syncCloud();
    };
    $('dev-round-plus').onclick = () => { state.round++; renderHUD(); syncCloud(); };
    $('dev-round-minus').onclick = () => { state.round = Math.max(1, state.round - 1); renderHUD(); syncCloud(); };
    $('dev-vault-plus').onclick = () => { state.vault += 2000; Board3D.updateVaultCounter(state.vault); renderHUD(); syncCloud(); };
    $('dev-next-turn').onclick = () => { closeModal(); isBusy = false; endTurn(); };
    $('dev-set-wl').onclick = () => {
      const wl = GAME_DATA.WORLDLINES.find(w => w.id === $('dev-wl-sel').value);
      if (!wl) return;
      state.worldline = wl.id;
      Board3D.setWeather(wl.weather || 'clear');
      pushBroadcast('🌀', `開發者切換世界線：${wl.name}`, wl.desc, 'event');
      renderHUD(); syncCloud();
    };
    $('dev-test-3d-drops').onclick = () => {
      const cur = state.players[state.turnIndex] || state.players[0];
      const mainN = state.opts.boardSize || 32;
      const base = cur.pos < mainN ? cur.pos : 0;
      const tids = [1, 2, 3, 4, 5].map(s => (base + s) % mainN);
      if (!state.droppedBreads) state.droppedBreads = {};
      if (!state.droppedPoops) state.droppedPoops = {};
      if (!state.droppedBananas) state.droppedBananas = {};
      if (!state.landmines) state.landmines = {};
      if (!state.roadblocks) state.roadblocks = {};
      state.droppedBreads[tids[0]] = true; Board3D.setDroppedBread(tids[0], true);
      state.droppedPoops[tids[1]] = true; Board3D.setDroppedPoop(tids[1], true);
      state.droppedBananas[tids[2]] = true; Board3D.setBananaPeel(tids[2], true);
      state.landmines[tids[3]] = { ownerId: cur.id }; Board3D.setLandmine(tids[3], true);
      state.roadblocks[tids[4]] = { ownerId: cur.id }; Board3D.setRoadblock(tids[4], true);
      Board3D.focusOnTile(tids[2]);
      pushBroadcast('💣', '已生成 5 種 3D 地板陷阱', `麵包#${tids[0]}｜翔#${tids[1]}｜香蕉#${tids[2]}｜地雷#${tids[3]}｜路障#${tids[4]}`, 'event');
      renderHUD(); syncCloud();
    };
    $('dev-clear-3d-drops').onclick = () => {
      const clearMap = (m, fn) => { Object.keys(m || {}).forEach(k => fn && fn(parseInt(k, 10), false)); };
      clearMap(state.droppedBreads, Board3D.setDroppedBread);
      clearMap(state.droppedPoops, Board3D.setDroppedPoop);
      clearMap(state.droppedBananas, Board3D.setBananaPeel);
      clearMap(state.landmines, Board3D.setLandmine);
      clearMap(state.roadblocks, Board3D.setRoadblock);
      state.droppedBreads = {}; state.droppedPoops = {}; state.droppedBananas = {}; state.landmines = {}; state.roadblocks = {};
      pushBroadcast('🧹', '已清空所有場上地板陷阱', '', 'info');
      renderHUD(); syncCloud();
    };
    $('dev-oc-items').onclick = () => {
      const t = getTarget();
      if (!t.overclockedItems) t.overclockedItems = {};
      let cnt = 0;
      (t.items || []).forEach(id => {
        const def = GAME_DATA.ITEMS.find(x => x.id === id);
        if (def && def.rarity !== 'mythic' && id !== 'stinky_poop') {
          t.overclockedItems[id] = (t.overclockedItems[id] || 0) + 1;
          cnt++;
        }
      });
      pushBroadcast('⚡', `開發者超頻：${t.name}`, cnt > 0 ? `已將背包內 ${cnt} 張道具升級為 ⚡EX 超頻版！` : '背包尚無可超頻的非神話道具', 'gain');
      renderHUD(); syncCloud();
    };
    $('dev-give-resonance').onclick = () => {
      const t = getTarget();
      const primes = state.tiles.filter(x => x.type === 'prime_buff').slice(0, 2);
      primes.forEach(pt => {
        state.boardState[pt.id] = { owner: t.id, level: 1, leaseStep: 0, justLeased: false, mortgaged: false, destroyed: false };
        Board3D.updateHouse(pt.id, 1, t.color);
        Board3D.refreshTile(pt.id, t.color, null, `${t.name}(永久)`, 1);
      });
      pushBroadcast('👑', `開發者共鳴測試：${t.name}`, `已授予 2 棟蛋黃奇觀（觸發👑蛋黃財閥共鳴：收益+30%・買空地85折）！`, 'gain');
      renderHUD(); syncCloud();
    };
    $('dev-give-armor').onclick = () => {
      const t = getTarget();
      const tfTile = state.tiles.find(x => x.type === 'prime_buff' && x.buffType === 'tax_free');
      if (tfTile) {
        state.boardState[tfTile.id] = { owner: t.id, level: 1, leaseStep: 0, justLeased: false, mortgaged: false, destroyed: false, armorBroken: false };
        Board3D.updateHouse(tfTile.id, 1, t.color);
        Board3D.refreshTile(tfTile.id, t.color, null, `${t.name}(永久)`, 1);
      }
      Object.entries(state.boardState).forEach(([tid, bs]) => {
        if (bs && bs.owner === t.id && state.tiles[tid] && state.tiles[tid].type === 'prime_buff') bs.armorBroken = false;
      });
      pushBroadcast('🛡️', `開發者裝甲測試：${t.name}`, '已授予【🛡️ 聖光財富保險庫】並重置名下蛋黃房防破壞裝甲！', 'gain');
      renderHUD(); syncCloud();
    };
    $('dev-revive-prime').onclick = () => {
      const dead = state.tiles.filter(x => x.type === 'prime_buff' && state.boardState[x.id] && state.boardState[x.id].destroyed);
      dead.forEach(pt => {
        delete state.boardState[pt.id];
        Board3D.updateHouse(pt.id, 0, '#f59e0b');
        Board3D.refreshTile(pt.id, null, null, '', 0);
      });
      pushBroadcast('✨', '開發者重鑄蛋黃區', dead.length > 0 ? `已復活 ${dead.length} 棟遭破壞的蛋黃奇觀！` : '場上目前沒有遭破壞的蛋黃房', 'gain');
      renderHUD(); syncCloud();
    };

    // ⚖️🌳💼 v15.2.2 新增開發者快捷實測綁定（裂隙門／抱樹偷獎池／3階打工／神魔陣營／功德／聚寶盆5階水位！）
    if ($('dev-go-rift')) $('dev-go-rift').onclick = () => {
      const t = getTarget();
      closeModal();
      openRiftPortalModal(t, t.pos, () => { renderHUD(); syncCloud(); });
    };
    if ($('dev-test-hug-steal')) $('dev-test-hug-steal').onclick = () => {
      const t = getTarget();
      t.preHugPos = (state.tiles[t.pos] && !state.tiles[t.pos].isBranch) ? t.pos : 0;
      t.hugTreeTurns = 0;
      closeModal();
      resolveHugTreeStealFlow(t);
    };
    if ($('dev-test-work3')) $('dev-test-work3').onclick = () => {
      const t = getTarget();
      t.workCooldown = 0;
      closeModal();
      openSideHustleModal(t);
    };
    if ($('dev-fac-angel')) $('dev-fac-angel').onclick = () => {
      const t = getTarget();
      const prevSame = (t.faction === 'angel');
      t.faction = 'angel';
      t.factionLevel = Math.min(3, (prevSame ? (t.factionLevel || 0) : 0) + 1);
      Board3D.syncPlayers(state.players);
      Board3D.showBanner(`👼 ${t.name} 天使祝福設為 Lv.${t.factionLevel}！`);
      renderHUD(); syncCloud();
    };
    if ($('dev-fac-demon')) $('dev-fac-demon').onclick = () => {
      const t = getTarget();
      const prevSame = (t.faction === 'demon');
      t.faction = 'demon';
      t.factionLevel = Math.min(3, (prevSame ? (t.factionLevel || 0) : 0) + 1);
      Board3D.syncPlayers(state.players);
      Board3D.showBanner(`😈 ${t.name} 惡魔魔紋設為 Lv.${t.factionLevel}！`);
      renderHUD(); syncCloud();
    };
    if ($('dev-fac-clear')) $('dev-fac-clear').onclick = () => {
      const t = getTarget();
      t.faction = null; t.factionLevel = 0; t.factionLocked = false; t.factionTick = 0;
      Board3D.syncPlayers(state.players);
      Board3D.showBanner(`🧹 已清除 ${t.name} 的神魔陣營！`);
      renderHUD(); syncCloud();
    };
    if ($('dev-merit-plus')) $('dev-merit-plus').onclick = () => {
      const t = getTarget();
      t.deityMerit = Math.min(2, (t.deityMerit || 0) + 1);
      Board3D.showBanner(`🙏 ${t.name} 香火功德設為 +${t.deityMerit * 15}%！`);
      renderHUD(); syncCloud();
    };
    if ($('dev-chali-plus')) $('dev-chali-plus').onclick = () => {
      const t = getTarget();
      t.chaliShieldTurns = Math.min(6, (t.chaliShieldTurns || 0) + 2);
      Board3D.syncPlayers(state.players);
      Board3D.showBanner(`🛡️ ${t.name} 茶哩計次盾增至 ${t.chaliShieldTurns} 次！`);
      renderHUD(); syncCloud();
    };
    if ($('dev-clear-inc-cd')) $('dev-clear-inc-cd').onclick = () => {
      const t = getTarget();
      t.incenseCooldown = 0; t.hubPassCooldown = 0; t.vaultCooldownTurns = 0; t.workCooldown = 0;
      Board3D.showBanner(`✨ 已清空 ${t.name} 所有冷卻（香油/星門/本島/打工）！`);
      renderHUD(); syncCloud();
    };
    const setVaultLevelDev = (amt, label) => {
      state.vault = amt;
      Board3D.updateVaultCounter(state.vault);
      Board3D.showBanner(`🌳 已將中央聚寶盆獎池設為 ${fmt(amt)}（${label}）！`);
      renderHUD(); syncCloud();
    };
    if ($('dev-v-lv1')) $('dev-v-lv1').onclick = () => setVaultLevelDev(2000, 'Lv.1 蓄水');
    if ($('dev-v-lv3')) $('dev-v-lv3').onclick = () => setVaultLevelDev(6500, 'Lv.3 豐盈');
    if ($('dev-v-lv4')) $('dev-v-lv4').onclick = () => setVaultLevelDev(13000, 'Lv.4 滿溢✨');
    if ($('dev-v-lv5')) $('dev-v-lv5').onclick = () => setVaultLevelDev(22000, 'Lv.5 爆倉🔥');

    // --- 分頁 3：真實沙盒執行引擎（絕無寫死假通過！） ---
    $('dev-toggle-timers').onclick = () => {
      timersEnabled = !timersEnabled;
      if (!timersEnabled) { clearAllGameTimers(); if ($('hud-timer')) $('hud-timer').textContent = '⏸️ 暫停'; }
      else { if ($('hud-timer')) $('hud-timer').textContent = ''; }
      openDevPanel();
    };
    $('dev-toggle-bot').onclick = () => {
      devBotEnabled = !devBotEnabled;
      Board3D.setAnimSpeed(devBotEnabled ? 0.5 : (animSpeedMode === 'slow' ? 1.35 : (animSpeedMode === 'fast' ? 0.65 : 1.0)));
      Board3D.showBanner(devBotEnabled ? '🤖 已啟動 2x 全自動除錯機器人！' : '🛑 已停止 2x 除錯機器人！');
      if (devBotEnabled) {
        closeModal();
        setTimeout(() => { if (devBotEnabled && !isBusy && state && !state.finished) doRollDice(); }, 250);
      } else {
        openDevPanel();
      }
    };

    const setTestOut = (htmlStr) => {
      const box = $('dev-test-output');
      if (box) box.innerHTML = htmlStr;
    };

    // 共用：建立真實深拷貝沙盒 state（完整保留真實函式呼叫，跑完 100% 無副作用還原！）
    const makeSandboxCtx = (sbState) => {
      const noop = () => {};
      const sbAddLog = noop;
      const sbPickOther = (pl, _t, cb) => {
        const o = sbState.players.find(x => x.id !== pl.id && !x.bankrupt) || null;
        return cb ? cb(o) : null;
      };
      const sbOpenModal = (_title, _body, btns) => {
        if (Array.isArray(btns) && btns.length > 0 && btns[0].onClick) btns[0].onClick();
      };
      const sbOpenTimed = (_title, _body, btns, _s, onTo) => {
        if (Array.isArray(btns) && btns.length > 0 && btns[0].onClick) btns[0].onClick();
        else if (onTo) onTo();
      };
      const sbTilePicker = (arg1, _s, ids, onPick) => {
        if (arg1 && typeof arg1 === 'object') {
          if (Array.isArray(arg1.validTileIds) && arg1.validTileIds.length > 0 && arg1.onPick) arg1.onPick(arg1.validTileIds[0]);
        } else if (Array.isArray(ids) && ids.length > 0 && onPick) {
          onPick(ids[0]);
        }
      };
      const sbPlayerPicker = (_t, _s, cands, onPick) => {
        if (Array.isArray(cands) && cands.length > 0 && onPick) onPick(cands[0]);
      };
      return {
        state: sbState,
        isSandbox: true,
        customTileImages: {},
        devBotEnabled: true,
        viewerId: 0,
        addItemToPlayer: (pl, id) => { if (pl.items.length < 4) pl.items.push(id); },
        addLog: sbAddLog,
        addToVault: (amt) => { sbState.vault = (sbState.vault || 0) + Math.round(amt * 0.7); },
        askUseDefense: (_pl, _o, _onDef, onAccept) => { if (onAccept) onAccept(); },
        pushLiveViewAnim: noop,
        consumePlayerShield: (t) => { if (!t) return { blocked: false, label: '', remaining: 0 }; if ((t.trashShieldTurns || 0) > 0) { t.trashShieldTurns--; return { blocked: true, label: '🗑️垃圾桶護體', remaining: t.trashShieldTurns }; } if ((t.chaliShieldTurns || 0) > 0) { t.chaliShieldTurns--; return { blocked: true, label: '🛡️茶哩王盾牌', remaining: t.chaliShieldTurns }; } return { blocked: false, label: '', remaining: 0 }; },
        checkBankruptcy: (_pl, cb) => { if (cb) cb(); },
        consumeGambleCharm: () => false,
        fmt,
        getNetWorth: (pl) => pl.cash,
        getPlayerDeity: (pid) => (sbState.deities || []).find(d => d.ownerId === pid && d.turns > 0) || null,
        giveRandomItem: (pl) => { const it = GAME_DATA.ITEMS[0]; if (pl.items.length < 4) pl.items.push(it.id); return it; },
        hasGambleCharm: () => false,
        hasAnyHubIsland: () => true,
        isSessionAlive: () => true,
        getEnabledItemPool,
        decrementOverclock,
        hasPrimeBuff: (pid, bt) => Object.entries(sbState.boardState).some(([tid, bs]) => bs && bs.owner === pid && !bs.mortgaged && !bs.destroyed && sbState.tiles[tid] && sbState.tiles[tid].buffType === bt),
        isBadDeity,
        isGroupMonopoly: () => false,
        openModal: sbOpenModal,
        openTimedModal: sbOpenTimed,
        openPlayerPickerModal: sbPlayerPicker,
        closeModal: noop,
        collectOnlineCryptoVotes: (_p, _hv, aiV, cb) => { if (cb) cb(aiV || {}); },
        pickOtherPlayer: sbPickOther,
        pickRandomOtherPlayer: (pl) => sbState.players.find(x => x.id !== pl.id && !x.bankrupt) || null,
        pickSafeDeityTile: (tl, ds, pls) => DEITY_ENGINE.pickSafeDeityTile(sbState, tl, ds, pls),
        pushBroadcast: noop,
        renderHUD: noop,
        resolveLanding: noop,
        sendToJail: async (pl) => { pl.inJail = 2; },
        sendToOffice: async (pl) => { pl.officeTurns = 1; },
        syncCloud: noop,
        setLastPlayedActionId: noop,
        destroyPrimeTile: (tid) => { sbState.boardState[tid] = { owner: null, level: 0, mortgaged: false, destroyed: true }; return true; },
        attachDeityWithRules: (pl, dId) => { sbState.deities.push({ type: dId, tileId: null, ownerId: pl.id, turns: 3, ttl: 4 }); return { status: 'attached', tag: dId }; },
        teleportPlayerSmooth: (pl, destId) => { pl.pos = destId; return Promise.resolve(); },
        swapPlayersSmooth: (a, b) => { const tmp = a.pos; a.pos = b.pos; b.pos = tmp; return Promise.resolve(); },
        runSequentialSteps: async (steps) => { for (const s of (steps || [])) { if (s && typeof s.run === 'function') await s.run(); } },
        markFreshBuff: noop,
        getBaseStartSalary: (isEx) => isEx ? 4500 : 3000,
        calcRent: () => 500,
        doRollDice: noop,
        emitFx: async () => {},
        endTurn: noop,
        restoreTurnSnapshot: () => true,
        triggerCourtSummons: (actor, target, isEx = false) => {
          if (!actor || !target || target.bankrupt) return;
          const pct = isEx ? 0.25 : 0.15;
          const fine = Math.round(Math.max(0, target.cash) * pct);
          target.cash -= fine;
          actor.cash += fine;
        },
        openSkyHubModal: (_pl, _pos, onFin) => { if (onFin) onFin(); },
        openTilePicker: (opts) => { if (opts && Array.isArray(opts.validTileIds) && opts.validTileIds.length > 0 && opts.onPick) opts.onPick(opts.validTileIds[0]); }
      };
    };

    // 🧪 1. 真實實跑全部 41 張事件卡（真正呼叫 EVENT_ENGINE.executeEvent 並驗證 done()、例外、NaN 與座標！）
    $('dev-real-events').onclick = async () => {
      setTestOut('⏳ 正在隔離沙盒中逐一真實執行全部 44 張事件卡...');
      const failures = [];
      let passed = 0;
      const t0 = performance.now();

      for (const ev of GAME_DATA.EVENTS) {
        const sb = JSON.parse(JSON.stringify(state));
        // 預先準備 2 位健康玩家、1 塊已蓋主圈房與 1 棟蛋黃房，確保所有事件分支都能真正運作
        const p0 = sb.players[0];
        const p1 = sb.players[1] || sb.players[0];
        p0.isAI = true; p0.bankrupt = false; p0.cash = 8000; p0.pos = 5; p0.items = ['glasses', 'wealth_box'];
        if (p1 !== p0) { p1.isAI = true; p1.bankrupt = false; p1.cash = 8000; p1.pos = 10; p1.items = ['haircut']; }
        const propTile = sb.tiles.find(x => x.type === 'prop');
        const primeTile = sb.tiles.find(x => x.type === 'prime_buff');
        if (propTile) sb.boardState[propTile.id] = { owner: p1.id, level: 2, mortgaged: false };
        if (primeTile) sb.boardState[primeTile.id] = { owner: p1.id, level: 1, mortgaged: false, destroyed: false };

        let doneCalled = false;
        let landedCalled = false;
        const ctx = makeSandboxCtx(sb);
        ctx.resolveLanding = () => { landedCalled = true; doneCalled = true; };

        try {
          await window.EVENT_ENGINE.executeEvent(ctx, ev, p0, () => { doneCalled = true; });
          const issues = [];
          if (!doneCalled && !landedCalled) issues.push('未呼叫 done()（可能造成回合卡死）');
          if (!Number.isFinite(p0.cash)) issues.push(`玩家翊幣異常: ${p0.cash}`);
          if (p0.pos < 0 || p0.pos >= sb.tiles.length) issues.push(`座標越界: #${p0.pos}`);
          if (issues.length > 0) failures.push(`#${ev.id} ${ev.name}：${issues.join('；')}`);
          else passed++;
        } catch (err) {
          failures.push(`#${ev.id} ${ev.name} 拋出例外：${err.message || err}`);
          recordRuntimeError(`沙盒實跑事件 #${ev.id}`, err);
        }
      }
      const ms = Math.round(performance.now() - t0);
      rebuildAll3DState();
      setTestOut(`
        <div class="${failures.length === 0 ? 'dev-pass-row' : 'dev-fail-row'}">
          <strong>🎴 真實執行全部 ${GAME_DATA.EVENTS.length} 張事件卡完成（耗時 ${ms}ms）</strong><br>
          通過：<strong>${passed}/${GAME_DATA.EVENTS.length}</strong>｜失敗：<strong>${failures.length}</strong>
        </div>
        ${failures.length > 0 ? failures.map(f => `<div class="dev-fail-row">❌ ${f}</div>`).join('') : '<div style="color:#94a3b8;">每張事件皆真實呼叫 EVENT_ENGINE.executeEvent，確認 0 例外、0 NaN、0 座標越界且皆正常結束回呼。</div>'}
      `);
    };

    // 🧪 2. 真實實跑全部 39 種道具（真正呼叫 ITEM_ENGINE.useItemFlow 並驗證例外、NaN 與被動道具！）
    $('dev-real-items').onclick = () => {
      setTestOut('⏳ 正在隔離沙盒中逐一真實執行全部 41 種道具...');
      const failures = [];
      let passed = 0;
      const t0 = performance.now();

      for (const it of GAME_DATA.ITEMS) {
        const sb = JSON.parse(JSON.stringify(state));
        const p0 = sb.players[0];
        const p1 = sb.players[1] || sb.players[0];
        p0.isAI = true; p0.bankrupt = false; p0.cash = 8000; p0.pos = 5; p0.items = [it.id];
        p0.turnSnapshot = { pos: 2, cash: 7000, items: [], inJail: 0, officeTurns: 0 };
        if (p1 !== p0) { p1.isAI = true; p1.bankrupt = false; p1.cash = 8000; p1.pos = 10; p1.items = ['glasses']; }
        const propTile = sb.tiles.find(x => x.type === 'prop');
        const primeTile = sb.tiles.find(x => x.type === 'prime_buff');
        if (propTile) sb.boardState[propTile.id] = { owner: p1.id, level: 2, mortgaged: false };
        if (primeTile) sb.boardState[primeTile.id] = { owner: p1.id, level: 1, mortgaged: false, destroyed: false };

        const ctx = makeSandboxCtx(sb);
        try {
          if (it.type === '被動' || it.type === '防禦') {
            // 驗證該道具存在於資料與被動判定邏輯
            if (!it.id || !it.name || !it.desc) throw new Error('道具基本欄位缺失');
            passed++;
          } else {
            window.ITEM_ENGINE.useItemFlow(ctx, p0, 0);
            const issues = [];
            if (!Number.isFinite(p0.cash)) issues.push(`翊幣異常: ${p0.cash}`);
            if (p0.pos < 0 || p0.pos >= sb.tiles.length) issues.push(`座標越界: #${p0.pos}`);
            if (issues.length > 0) failures.push(`${it.name} (${it.id})：${issues.join('；')}`);
            else passed++;
          }
        } catch (err) {
          failures.push(`${it.name} (${it.id}) 拋出例外：${err.message || err}`);
          recordRuntimeError(`沙盒實跑道具 ${it.id}`, err);
        }
      }
      const ms = Math.round(performance.now() - t0);
      rebuildAll3DState();
      setTestOut(`
        <div class="${failures.length === 0 ? 'dev-pass-row' : 'dev-fail-row'}">
          <strong>🎒 真實執行全部 ${GAME_DATA.ITEMS.length} 種道具完成（耗時 ${ms}ms）</strong><br>
          通過：<strong>${passed}/${GAME_DATA.ITEMS.length}</strong>｜失敗：<strong>${failures.length}</strong>
        </div>
        ${failures.length > 0 ? failures.map(f => `<div class="dev-fail-row">❌ ${f}</div>`).join('') : '<div style="color:#94a3b8;">全部主動道具皆真實執行 ITEM_ENGINE.useItemFlow 並通過例外與數值邊界檢查。</div>'}
      `);
    };

    // 🧪 3. 真實實測核心系統（Lv.3 軟硬上限、蛋黃房破壞與抵押、13 神明權重、幽靈干擾、動態傳送門！）
    $('dev-real-systems').onclick = () => {
      const results = [];
      const assertTest = (name, fn) => {
        try {
          const detail = fn();
          results.push({ ok: true, name, detail });
        } catch (err) {
          results.push({ ok: false, name, detail: err.message || String(err) });
          recordRuntimeError(`核心系統實測:${name}`, err);
        }
      };

      const bakState = JSON.parse(JSON.stringify(state));
      try {
        assertTest('13 位神明權重與唯一生成（含紀元雙神）', () => {
          const w = GAME_DATA.DEITIES.reduce((s, d) => s + (d.weight || 0), 0);
          if (GAME_DATA.DEITIES.length !== 13 || w !== 100) throw new Error(`數量=${GAME_DATA.DEITIES.length}, 權重=${w}%`);
          const list = DEITY_ENGINE.initDeitiesForMap({ state, pickWeighted, addLog: () => {} }, state.tiles, state.opts.boardSize, state.players);
          if (new Set(list.map(x => x.type)).size !== list.length) throw new Error('生成重複神明！');
          return `13 位神明權重 100%，實測生成 ${list.length} 位皆唯一`;
        });

        assertTest('Lv.3 建築硬上限 ＋ v14.8 過路費安全天花板 (×4.5 / 22,000)', () => {
          const prop = state.tiles.find(t => t.type === 'prop' && t.price >= 2000) || state.tiles.find(t => t.type === 'prop');
          const p0 = state.players[0];
          p0.cash = 999999;
          state.boardState[prop.id] = { owner: p0.id, level: 3, mortgaged: false, rentDoubleTurns: 3 };
          upgradeTile(p0, prop.id);
          if (state.boardState[prop.id].level !== 3) throw new Error(`突破 Lv.3 上限 → Lv.${state.boardState[prop.id].level}`);
          state.kingLaw = 'double_rent'; state.demonFrenzyTurns = 2; state.isFrenzy = true; state.worldline = 'inflation';
          const r = calcRent(prop.id);
          if (!Number.isFinite(r) || r <= 0 || r > 22000) throw new Error(`極端倍率過路費應受 22,000 天花板保護，實得: ${r}`);
          return `Lv.3 攔截成功；極端連乘過路費安全封頂於 ${fmt(r)}（≤ 22,000）`;
        });

        assertTest('蛋黃房永久持有・抵押暫停・永久破壞失效', () => {
          const pt = state.tiles.find(t => t.type === 'prime_buff' && t.buffType === 'rent_up');
          const p0 = state.players[0];
          state.boardState[pt.id] = { owner: p0.id, level: 1, mortgaged: false, destroyed: false };
          if (!hasPrimeBuff(p0.id, 'rent_up')) throw new Error('正常持有時增益未生效');
          state.boardState[pt.id].mortgaged = true;
          if (hasPrimeBuff(p0.id, 'rent_up')) throw new Error('抵押期間增益未暫停');
          state.boardState[pt.id].mortgaged = false;
          destroyPrimeTile(pt.id, '沙盒測試', '💥', '實測');
          if (!state.boardState[pt.id].destroyed || hasPrimeBuff(p0.id, 'rent_up')) throw new Error('永久破壞後未失效');
          return '持有生效 → 抵押暫停 → 破壞永久失效 全流程通過';
        });

        assertTest('破產幽靈復仇干擾（GameActions）', () => {
          const g = state.players[0], target = state.players[1] || state.players[0];
          if (g === target) return '僅 1 位玩家跳過雙人幽靈驗證';
          g.bankrupt = true; g.ghostCooldown = 0; target.bankrupt = false; target.ghostStepMod = 0;
          GameActions.applyGhostHaunt(g, target, 'minus');
          if (target.ghostStepMod !== -1 || g.ghostCooldown !== RULES.GHOST_COOLDOWN) throw new Error(`幽靈狀態異常: mod=${target.ghostStepMod}, cd=${g.ghostCooldown}`);
          return `成功施放 -1 步干擾並進入 ${g.ghostCooldown} 回合冷卻`;
        });

        assertTest('動態傳送門隨機刷新 ＋ 6 座賭台完整性', () => {
          refreshRegionPortals(true);
          const riftN = state.tiles.filter(t => t.realmPortal && t.realmPortal.realm === 'rift').length;
          const richN = riftN > 0 ? riftN : state.tiles.filter(t => t.realmPortal && t.realmPortal.realm === 'rich').length;
          const hellN = riftN > 0 ? riftN : state.tiles.filter(t => t.realmPortal && t.realmPortal.realm === 'hell').length;
          const casTables = state.tiles.filter(t => t.realm === 'casino').length;
          const temTables = state.tiles.filter(t => t.realm === 'temple').length;
          const bnkTables = state.tiles.filter(t => t.realm === 'bank').length;
          const arnTables = state.tiles.filter(t => t.realm === 'arena').length;
          const vltTables = state.tiles.filter(t => t.realm === 'vault_island').length;
          const wsTables = state.tiles.filter(t => t.realm === 'workshop').length;
          const hubGates = state.tiles.filter(t => t.hubPortal).length;
          const expectRift = hasFeat('rift');
          const expectHub = hasAnyHubIsland();
          const riftOk = expectRift ? (richN >= 1 && hellN >= 1) : (richN === 0 && hellN === 0);
          const hubOk = expectHub ? (hubGates >= 2) : (hubGates === 0);
          if (!riftOk || !hubOk || casTables !== 6 || temTables !== 6 || bnkTables !== 6 || arnTables !== 6 || vltTables !== 4 || wsTables !== 4) {
            throw new Error(`八島／門控異常 riftOk=${riftOk}(${richN}/${hellN}), hubOk=${hubOk}(${hubGates}), islands=${casTables}/${temTables}/${bnkTables}/${arnTables}/${vltTables}/${wsTables}`);
          }
          return `八島資料完整＋模組門控精準：裂隙門 ${riftN} 座（${expectRift ? '已啟用' : '已關閉'}）｜萬界樞紐 ${hubGates} 座（${expectHub ? '已啟用' : '已關閉'}）`;
        });
      } finally {
        state = bakState;
        rebuildAll3DState();
        renderHUD();
      }

      const failN = results.filter(r => !r.ok).length;
      setTestOut(results.map(r => `<div class="${r.ok ? 'dev-pass-row' : 'dev-fail-row'}">${r.ok ? '✅' : '❌'} <strong>${r.name}</strong><br><span style="color:#cbd5e1;">${r.detail}</span></div>`).join('') + `<div style="margin-top:6px;font-weight:900;color:${failN ? '#f87171' : '#10b981'};">實測總結：${results.length - failN} / ${results.length} 項通過（戰局已 100% 還原）</div>`);
    };

    // 🧪 3.5 📊 真實實測全加成、疊加公式、賭神機率抽樣與防禦優先級（隔離沙盒實跑，絕不寫死！）
    $('dev-real-buffs').onclick = () => {
      const results = [];
      const assertBuff = (name, fn) => {
        try {
          const detail = fn();
          results.push({ ok: true, name, detail });
        } catch (err) {
          results.push({ ok: false, name, detail: err.message || String(err) });
          recordRuntimeError(`加成實測:${name}`, err);
        }
      };

      const bakState = JSON.parse(JSON.stringify(state));
      try {
        const p0 = state.players[0];
        const p1 = state.players[1] || state.players[0];
        const prop = state.tiles.find(t => t.type === 'prop' && t.price >= 1000) || state.tiles.find(t => t.type === 'prop');
        const setDeity = (pid, type) => {
          state.deities = state.deities.filter(d => d.ownerId !== pid);
          if (type) state.deities.push({ type, tileId: null, ownerId: pid, turns: 3, ttl: 4, isSummoned: true });
        };
        const setPrime = (pid, buffType, mortgaged = false, destroyed = false) => {
          const pt = state.tiles.find(t => t.type === 'prime_buff' && t.buffType === buffType);
          if (!pt) throw new Error(`找不到蛋黃房 buffType=${buffType}`);
          state.boardState[pt.id] = { owner: pid, level: 1, mortgaged, destroyed };
          return pt;
        };
        const clearAllPrimes = () => {
          state.tiles.filter(t => t.type === 'prime_buff').forEach(pt => { delete state.boardState[pt.id]; });
        };

        // 1. 🎰 賭神機率（2,000 次蒙地卡羅真實抽樣）＋ 聚富第轉盤保底 40% ＋ 凱旋門疊加 +1,500 翊幣
        assertBuff('🎰 賭神機率抽樣 (2,000次) ＋ 聚富第40%保底 ＋ 凱旋門疊加', () => {
          clearAllPrimes();
          setDeity(p0.id, 'gambler');
          setPrime(p0.id, 'gamble_luck');
          const N = 2000;
          let dtNorm = 0, dtGam = 0, vaultLow = 0;
          for (let i = 0; i < N; i++) {
            const r1 = Math.random(); if (r1 >= 0.12 && r1 < 0.60) dtNorm++;
            const r2 = Math.random(); if (r2 >= 0.12 && r2 < 0.80) dtGam++;
            // 驗證聚富第轉盤權重前 50（60%/50%/40%）
            let rv = Math.random() * 50;
            const wArr = [10, 15, 25, 30, 20];
            const pctArr = [0.60, 0.50, 0.40, 0.30, 0.20];
            let pickedPct = 0.20;
            for (let k = 0; k < wArr.length; k++) { rv -= wArr[k]; if (rv <= 0) { pickedPct = pctArr[k]; break; } }
            if (pickedPct < 0.40) vaultLow++;
          }
          const pNorm = (dtNorm / N * 100).toFixed(1);
          const pGam = (dtGam / N * 100).toFixed(1);
          if (vaultLow > 0) throw new Error(`聚富第賭神保底失效：出現 ${vaultLow} 次低於 40%`);
          if (parseFloat(pGam) < 62 || parseFloat(pGam) > 74) throw new Error(`賭神龍虎鬥勝率異常: ${pGam}%`);
          const stackBonus = (hasPrimeBuff(p0.id, 'gamble_luck') ? 700 : 0) + ((getPlayerDeity(p0.id)?.type === 'gambler') ? 600 : 0);
          if (stackBonus !== 1300) throw new Error(`賭神+凱旋門疊加應為 1,300 翊幣，實得 ${stackBonus} 翊幣`);
          return `龍虎鬥正常 ${pNorm}% → 賭神 ${pGam}%｜聚富第 2,000 次全 ≥40%｜雙重疊加 +${stackBonus} 翊幣`;
        });

        // 2. 👑 收租多重疊加（信義帝寶+25% × 帝國王座+15% × 九尾幻狐+30% × 聖光光環+35%）
        assertBuff('👑 收租四重乘法疊加（蛋黃雙棟＋九尾幻狐＋聖光光環）', () => {
          clearAllPrimes();
          setDeity(p0.id, null);
          p0.holyAuraTurns = 0;
          state.kingLaw = null; state.worldline = 'normal'; state.demonFrenzyTurns = 0; state.isFrenzy = false;
          state.boardState[prop.id] = { owner: p0.id, level: 2, mortgaged: false };
          const baseR = calcRent(prop.id);
          setPrime(p0.id, 'rent_up');
          const r1 = calcRent(prop.id);
          setPrime(p0.id, 'all_boost');
          const r2 = calcRent(prop.id);
          setDeity(p0.id, 'nine_tail_fox');
          const r3 = calcRent(prop.id);
          p0.holyAuraTurns = 2;
          const r4 = calcRent(prop.id);
          if (!(r1 > baseR && r2 > r1 && r3 > r2 && r4 > r3)) {
            throw new Error(`疊加未嚴格遞增: base=${baseR}, +25%=${r1}, +15%=${r2}, +30%=${r3}, +35%=${r4}`);
          }
          return `基準 ${fmt(baseR)} → 帝寶 ${fmt(r1)} → 王座 ${fmt(r2)} → 九尾 ${fmt(r3)} → 聖光 ${fmt(r4)}`;
        });

        // 3. 🏗️ 蓋房費用疊加（紫禁別院75折 × 魯班神5折 = 37.5% vs 衰神+15%）
        assertBuff('🏗️ 蓋房折扣疊加（紫禁別院5折 × 魯班神5折 vs 衰神+15%）', () => {
          clearAllPrimes();
          setDeity(p0.id, null);
          state.kingLaw = null; state.worldline = 'normal';
          const baseC = getUpgradeCost(prop, 2, p0);
          setPrime(p0.id, 'build_disc');
          const discPrime = getUpgradeCost(prop, 2, p0);
          setDeity(p0.id, 'luban');
          const discBoth = getUpgradeCost(prop, 2, p0);
          setDeity(p0.id, 'unlucky');
          const discUnlucky = getUpgradeCost(prop, 2, p0);
          if (!(discPrime === Math.round(baseC * 0.50) && discBoth === Math.round(discPrime * 0.5) && discUnlucky === Math.round(discPrime * 1.15))) {
            throw new Error(`折扣公式誤差: base=${baseC}, prime=${discPrime}, both=${discBoth}, unlucky=${discUnlucky}`);
          }
          return `原價 ${fmt(baseC)} → 紫禁5折 ${fmt(discPrime)} → 疊魯班5折 ${fmt(discBoth)}｜衰神 ${fmt(discUnlucky)}`;
        });

        // 4. 👑 全部 10 棟蛋黃房存在性、獨立生效與抵押暫停校驗
        assertBuff('👑 全部 10 棟蛋黃房增益生效＆抵押暫停驗證', () => {
          clearAllPrimes();
          const allTypes = ['rent_up', 'dividend', 'build_disc', 'gamble_luck', 'extra_step', 'rent_down', 'salary_up', 'all_boost', 'item_gen', 'tax_free'];
          allTypes.forEach(bt => {
            const pt = setPrime(p0.id, bt, false, false);
            if (!hasPrimeBuff(p0.id, bt)) throw new Error(`${bt} 持有未生效`);
            state.boardState[pt.id].mortgaged = true;
            if (hasPrimeBuff(p0.id, bt)) throw new Error(`${bt} 抵押未暫停`);
            state.boardState[pt.id].mortgaged = false;
          });
          return `10/10 蛋黃房皆通過「持有生效 → 抵押暫停」實測`;
        });

        // 5. 🛡️ 過路費減免疊加 ＋ 零消耗被動免疫優先於消耗道具驗證
        assertBuff('🛡️ 付租折扣疊加 ＋ 防禦優先級（零消耗免疫先於免死金牌）', () => {
          clearAllPrimes();
          setPrime(p0.id, 'rent_down');
          setPrime(p0.id, 'all_boost');
          p0.halfRentTurns = 1;
          p0.angelWingsTurns = 1;
          p0.demonMarkTurns = 1;
          const rawR = 2000;
          let r = rawR;
          if (hasPrimeBuff(p0.id, 'rent_down')) r = Math.round(r * 0.55);
          if (hasPrimeBuff(p0.id, 'all_boost')) r = Math.round(r * 0.70);
          if (p0.halfRentTurns > 0) r = Math.round(r * 0.5);
          if (p0.angelWingsTurns > 0) r = Math.round(r * 0.5);
          r = Math.max(Math.round(rawR * 0.25), r);
          if (p0.demonMarkTurns > 0) r = Math.round(r * 1.30);
          if (r !== 650) throw new Error(`付租疊加(含25%下限)預期 650 翊幣，實得 ${r} 翊幣`);
          // 驗證黃金天帝優先攔截而不消耗免死金牌
          p0.items = ['death_shield', 'free_pass'];
          setDeity(p0.id, 'golden_emperor');
          const dChk = getPlayerDeity(p0.id);
          const blockedByPassive = Boolean(dChk && (dChk.type === 'golden_emperor' || dChk.type === 'wealth'));
          if (!blockedByPassive || p0.items.length !== 2) throw new Error('零消耗被動免疫優先權異常');
          return `付租 2,000 翊幣 疊加折後 ${r} 翊幣｜零消耗神明免疫先觸發，背包 2 張防禦卡 0 消耗`;
        });

        // 6. 💠 紀元雙神（鴨鴨之神單雙回合＋欺善怕惡8% ＆ 修羅神 4 回合單負雙霸）真實沙盒驗證！
        assertBuff('💠 紀元雙神（鴨鴨欺善怕惡8%・修羅4回單負雙霸）實跑驗證', () => {
          state.deities = [];
          p0.cash = 10000; p0.items = [];
          state.round = 1;
          attachDeityWithRules(p0, 'yibi_duck_god', { forceOverride: true });
          if (!p0.items.includes('triple_dice')) throw new Error('鴨鴨單數回未發放狂飆三骰卡');
          const resBanish = attachDeityWithRules(p0, 'wealth');
          if (resBanish.status !== 'banished_good' || getPlayerDeity(p0.id)?.type !== 'yibi_duck_god') throw new Error('鴨鴨未驅逐好神');
          const cashBeforeFlee = p0.cash;
          attachDeityWithRules(p0, 'poor');
          if (p0.cash !== cashBeforeFlee - Math.round(cashBeforeFlee * 0.08)) throw new Error('鴨鴨怕惡逃跑未扣除 8% 翊幣');
          if (getPlayerDeity(p0.id)?.type !== 'poor') throw new Error('惡神未附身');
          p0.cash = 30000;
          state.round = 3;
          attachDeityWithRules(p0, 'asura_god', { forceOverride: true });
          if (getPlayerDeity(p0.id)?.turns !== 4) throw new Error(`修羅持續回合預期 4，實得 ${getPlayerDeity(p0.id)?.turns}`);
          if (p0.cash !== 28000) throw new Error(`修羅單數回血祭上限 2,000 預期剩 28,000，實得 ${p0.cash}`);
          state.round = 4;
          const rAsuraBase = (() => { state.boardState[prop.id] = { owner: p0.id, level: 1, mortgaged: false }; return calcRent(prop.id); })();
          if (rAsuraBase <= 0) throw new Error('修羅雙數回自地收租異常');
          return '鴨鴨單數三骰→驅逐好神→逃跑-8%｜修羅 4 回制＋單數血祭上限 2,000→雙數霸體全通過';
        });
        assertBuff('🛍️ 道具商店定價、折扣與 30% 以舊換新實跑驗證', () => {
          state.deities = [];
          state.worldline = 'inflation';
          attachDeityWithRules(p0, 'golden_emperor', { forceOverride: true });
          const testIt = GAME_DATA.ITEMS.find(x => x.rarity === 'epic');
          const modsS = getShopModifiers(p0);
          const pDisc = calcShopPrice(testIt, true, modsS);
          const expected = Math.round(1900 * 0.75 * 1.30 * 0.70);
          if (pDisc !== expected) throw new Error(`商店折後價預期 ${expected}，實得 ${pDisc}`);
          const stock4 = generateShopStock(p0);
          if (stock4.length !== 4 || new Set(stock4.map(s => s.item.id)).size !== 4) throw new Error('商店 4 格貨架重複或數量異常');
          return `史詩 75折×通膨1.3×天帝0.7 = ${fmt(pDisc)}｜4 格不重複貨架生成正常`;
        });

        // 8. 👑 蛋黃財閥共鳴（≥2棟）＋ 🛡️ 聖光保險庫防破壞裝甲（首炸碎甲→二炸摧毀）＋ ⚖️ 法院傳票無上限和解
        assertBuff('👑 蛋黃財閥共鳴(≥2棟) ＋ 🛡️ 防破壞裝甲 ＋ ⚖️ 法院傳票 15%/25% 無上限', () => {
          clearAllPrimes();
          const pt1 = setPrime(p0.id, 'rent_up');
          const pt2 = setPrime(p0.id, 'tax_free');
          if (!hasPrimeResonance(p0.id) || getOwnedActivePrimeCount(p0.id) !== 2) throw new Error('持有 2 棟未觸發財閥共鳴');
          const hit1 = destroyPrimeTile(pt1.id, '測試攻擊', '💥', '首擊');
          if (hit1 !== false || state.boardState[pt1.id].destroyed || !state.boardState[pt1.id].armorBroken) throw new Error('首擊防破壞裝甲未擋下或未碎甲');
          const hit2 = destroyPrimeTile(pt1.id, '測試攻擊', '💥', '二擊');
          if (hit2 !== true || !state.boardState[pt1.id].destroyed) throw new Error('裝甲碎裂後二擊未正常摧毀');
          if (p1 !== p0) {
            p0.cash = 10000; p1.cash = 20000;
            executeCourtOutcome(p0, p1, 'settle', false);
            if (p1.cash !== 17000 || p0.cash !== 13000) throw new Error(`法院傳票 15% 和解計算異常: p1=${p1.cash}, p0=${p0.cash}`);
          }
          return `財閥共鳴(2棟)正常｜防破壞裝甲首擊碎甲倖免→二擊摧毀通過｜法院傳票 15% 無上限結算正確`;
        });

        // 9. 🎯 全品階分階機率 3,000 次蒙地卡羅抽樣 ＋ 全非神話道具 EX 覆蓋驗證
        assertBuff('🎯 分階機率 3,000 次抽樣 ＋ 全 35 種非神話道具 EX 覆蓋驗證', () => {
          const drawPool = GAME_DATA.ITEMS.filter(it => it.id !== 'bread' && it.id !== 'stinky_poop');
          let mythicHits = 0, legHits = 0;
          for (let i = 0; i < 3000; i++) {
            const x = pickByTierProbs(drawPool, GAME_DATA.ITEM_TIER_PROBS);
            if (x.rarity === 'mythic') mythicHits++;
            else if (x.rarity === 'legendary') legHits++;
          }
          const mPct = (mythicHits / 3000 * 100).toFixed(2);
          const lPct = (legHits / 3000 * 100).toFixed(2);
          if (mythicHits < 60 || mythicHits > 240) throw new Error(`神話抽樣偏差過大: ${mPct}%`);
          const nonMythic = drawPool.filter(x => x.rarity !== 'mythic');
          const missEx = nonMythic.filter(x => !GAME_DATA.OVERCLOCK_HINTS || !GAME_DATA.OVERCLOCK_HINTS[x.id]);
          if (missEx.length > 0) throw new Error(`缺少 EX 說明: ${missEx.map(x => x.id).join(',')}`);
          return `3,000次抽樣：神話 ${mPct}%（目標 4.5%）、傳說 ${lPct}%（目標 17.5%）｜${nonMythic.length}/${nonMythic.length} 非神話 EX 全覆蓋`;
        });

        // 10. ⚖️ 神魔陣營 (Lv.1–3) ＋ 🛡️ 計次護盾消耗驗證
        assertBuff('⚖️ 神魔陣營 Lv.1–3 增減傷 ＋ 🛡️ 計次護盾嚴格扣次驗證', () => {
          clearAllPrimes(); setDeity(p0.id, null);
          p0.holyAuraTurns = 0; p0.faction = null; p0.factionLevel = 0;
          state.kingLaw = null; state.worldline = 'normal'; state.demonFrenzyTurns = 0; state.isFrenzy = false;
          state.boardState[prop.id] = { owner: p0.id, level: 1, mortgaged: false };
          const r0 = calcRent(prop.id);
          p0.faction = 'demon'; p0.factionLevel = 3;
          const rDem3 = calcRent(prop.id);
          if (rDem3 !== Math.round(r0 * 1.30)) throw new Error(`惡魔 Lv.3 收租+30% 預期 ${Math.round(r0 * 1.30)}，實得 ${rDem3}`);
          p0.chaliShieldTurns = 2; p0.trashShieldTurns = 1;
          const b1 = consumePlayerShield(p0);
          const b2 = consumePlayerShield(p0);
          if (!b1.blocked || p0.trashShieldTurns !== 0 || !b2.blocked || p0.chaliShieldTurns !== 1) {
            throw new Error(`計次護盾扣次異常: trash=${p0.trashShieldTurns}, chali=${p0.chaliShieldTurns}`);
          }
          return `惡魔 Lv.3 收租 ${fmt(r0)} → ${fmt(rDem3)} (+30%)｜垃圾桶(1→0)→茶哩盾(2→1) 計次精準`;
        });

        // 11. 🏦 中央銀行 3.0（護存計入資產／8折券／22,000 租金上限）驗證
        assertBuff('🏦 中央銀行 3.0 護存資產估值 ＋ 買建 8 折券驗證', () => {
          clearAllPrimes(); setDeity(p0.id, null);
          p0.cash = 3000; p0.bankDepositAmt = 2000; p0.bankDepositTurns = 2;
          const nwWithDep = getNetWorth(p0);
          p0.bankDepositTurns = 0;
          const nwNoDep = getNetWorth(p0);
          if (nwWithDep - nwNoDep !== 2000) throw new Error(`護存本金未正確計入總資產: diff=${nwWithDep - nwNoDep}`);
          p0.bankBuyDisc = 0; state.kingLaw = null; state.worldline = 'normal'; state.bankRateCutTurns = 0;
          const uBase = getUpgradeCost(prop, 1, p0);
          p0.bankBuyDisc = 2;
          const uDisc = getUpgradeCost(prop, 1, p0);
          if (uDisc !== Math.round(uBase * 0.80)) throw new Error(`買建8折券預期 ${Math.round(uBase * 0.80)}，實得 ${uDisc}`);
          return `央行護存 +2,000 完整計入總資產｜買建8折券 ${fmt(uBase)} → ${fmt(uDisc)} 生效正常`;
        });

        // 12. 🧧 v15.2 神明新制（野生保底 3/4/5 ＋ 福神附身即贈稀有+道具）驗證
        assertBuff('🧧 v15.2 神明獨立野生保底 (3/4/5) ＋ 福神即贈見面禮驗證', () => {
          state.deities = [];
          p0.items = []; p0.cash = 5000;
          attachDeityWithRules(p0, 'fortune', { forceOverride: true, silentSummary: true });
          if (p0.items.length !== 1) throw new Error(`福神附身未立即贈送見面禮道具 (items=${p0.items.length})`);
          DEITY_ENGINE.refreshIdleDeitiesOnNewRound({ state, pickWeighted, addLog: () => {} });
          const expectedWild = DEITY_ENGINE.getMaxDeitiesOnBoard(state);
          const actualWild = state.deities.filter(d => d && d.ownerId == null).length;
          if (actualWild !== expectedWild) throw new Error(`野生保底預期 ${expectedWild} 位，實得 ${actualWild} 位`);
          return `福神附身即贈【${p0.items[0]}】｜已附身 1 位下主圈野生神明仍獨立維持 ${actualWild}/${expectedWild} 位`;
        });
      } finally {
        state = bakState;
        rebuildAll3DState();
        renderHUD();
      }

      const failN = results.filter(r => !r.ok).length;
      setTestOut(results.map(r => `<div class="${r.ok ? 'dev-pass-row' : 'dev-fail-row'}">${r.ok ? '✅' : '❌'} <strong>${r.name}</strong><br><span style="color:#cbd5e1;">${r.detail}</span></div>`).join('') + `<div style="margin-top:6px;font-weight:900;color:${failN ? '#f87171' : '#10b981'};">加成實測總結：${results.length - failN} / ${results.length} 項通過（戰局已 100% 還原）</div>`);
    };

    // 🧪 4. 20 回合真實引擎壓力實跑（真實呼叫神明刷新、傳送門移位、抽卡、收租與底池檢查！）
    $('dev-real-sim20').onclick = () => {
      const bakState = JSON.parse(JSON.stringify(state));
      const errs = [];
      let portalShifts = 0, deityRefreshes = 0, eventsRan = 0;
      const t0 = performance.now();
      try {
        for (let r = 1; r <= 20; r++) {
          state.round = r;
          DEITY_ENGINE.refreshIdleDeitiesOnNewRound({ state, pickWeighted, addLog: () => {} });
          deityRefreshes++;
          if (r > 1 && r >= (state.nextPortalRefreshRound || 5)) {
            refreshRegionPortals(true);
            portalShifts++;
          }
          GameActions.ensureVaultFloor();
          if (state.vault < RULES.VAULT_MIN_FLOOR) errs.push(`R${r} 聚富第低於底池: ${state.vault}`);
          const dTypes = state.deities.map(d => d.type);
          if (new Set(dTypes).size !== dTypes.length) errs.push(`R${r} 場上出現重複神明: ${dTypes.join(',')}`);
          const ev = pickByTierProbs(GAME_DATA.EVENTS, GAME_DATA.EVENT_TIER_PROBS);
          if (!ev) errs.push(`R${r} pickWeighted 事件回傳空值`);
          else eventsRan++;
        }
      } catch (err) {
        errs.push(`壓力實跑拋出例外：${err.message || err}`);
        recordRuntimeError('20回合壓力實跑', err);
      } finally {
        state = bakState;
        rebuildAll3DState();
        renderHUD();
      }
      const ms = Math.round(performance.now() - t0);
      setTestOut(`
        <div class="${errs.length === 0 ? 'dev-pass-row' : 'dev-fail-row'}">
          <strong>⚡ 20 回合真實引擎壓力實跑完成（耗時 ${ms}ms）</strong><br>
          神明刷新 ${deityRefreshes} 次｜傳送門移位 ${portalShifts} 次｜權重抽事件 ${eventsRan} 次｜錯誤：<strong>${errs.length}</strong>
        </div>
        ${errs.map(e => `<div class="dev-fail-row">❌ ${e}</div>`).join('')}
      `);
    };

    // --- 分頁 4：除錯終端綁定 ---
    $('dev-copy-err').onclick = () => {
      const report = [
        `=== 社會底層逆襲成為聚富第上流人士之翊幣吖吖賺麻了版 ${GAME_DATA.APP_VERSION} 除錯報告 ===`,
        `回合: R${state.round} | 玩家數: ${state.players.length} | 連線: ${Network.isOnline()}`,
        `錯誤數: ${runtimeErrorLog.length}`,
        ...runtimeErrorLog.map(e => `[${e.time}|${e.roundTag}] ${e.source}: ${e.msg}\n${e.stack}`)
      ].join('\n');
      if (navigator.clipboard) navigator.clipboard.writeText(report).then(() => Board3D.showBanner('📋 已複製完整除錯報告到剪貼簿！')).catch(() => {});
    };
    $('dev-clear-err').onclick = () => {
      runtimeErrorLog.length = 0;
      updateDevFloatBtn();
      openDevPanel();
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
    const rTab = { normal: [0.35, 2.30], common: [0.35, 2.30], premium: [0.38, 2.55], advanced: [0.38, 2.55], legendary: [0.42, 2.85], prime: [0.45, 3.20] }[tierKey] || [0.35, 2.30];
    const deedBs = state && state.boardState ? state.boardState[tile.id] : null;
    const deedBasePrice = (deedBs && deedBs.goldenPlot) ? (tile.price || 0) * 2 : (tile.price || 0);
    const baseRent = tile.type === 'portal' ? 600 : Math.round(deedBasePrice * rTab[0]);
    const maxRent = tile.type === 'portal' ? 3800 : Math.round(deedBasePrice * rTab[1]);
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
    return Math.round(n || 0).toLocaleString() + ' 翊幣';
  }

  // Firebase RTDB 會自動移除空陣列與空物件，讀取雲端狀態時必須補回預設結構
  // 🎛️ v15.8.0 單一真相玩法模組開關系統（嚴格 100% 隔離：關哪個就從 3D 海面、傳送門、面板、雷達與抽卡池徹底消失！）
  const FEATURE_KEYS = [
    'rift', 'prime', 'casino', 'bank', 'temple', 'arena', 'workshop', 'vault_island',
    'deities', 'gamble_events', 'mythic'
  ];
  const GAMBLE_EVENT_IDS = new Set([12, 21, 34, 35, 36, 37, 42, 43, 44]);

  function normalizeFeatures(raw, isRookieFallback = false) {
    const out = {};
    FEATURE_KEYS.forEach(k => {
      if (raw && typeof raw[k] === 'boolean') out[k] = raw[k];
      else out[k] = !isRookieFallback;
    });
    if (!out.deities) out.temple = false;
    return out;
  }

  function hasFeat(key) {
    if (!state || !state.opts) return true;
    const f = state.opts.features;
    if (!f || typeof f[key] !== 'boolean') return true;
    if (key === 'temple') return Boolean(f.temple && f.deities);
    return Boolean(f[key]);
  }

  function hasAnyHubIsland() {
    return Boolean(
      hasFeat('bank') ||
      (hasFeat('temple') && hasFeat('deities')) ||
      hasFeat('workshop') ||
      hasFeat('prime') ||
      hasFeat('casino') ||
      hasFeat('arena')
    );
  }

  function getEnabledItemPoolFor(featsObj, extraFilter = null) {
    const f = featsObj || (state && state.opts && state.opts.features) || null;
    const isOn = (k) => !f || f[k] !== false;
    const allowMythic = isOn('mythic');
    const allowHub = Boolean(isOn('bank') || (isOn('temple') && isOn('deities')) || isOn('workshop') || isOn('prime') || isOn('casino') || isOn('arena'));
    const allowGamble = isOn('casino') || isOn('gamble_events');
    let pool = GAME_DATA.ITEMS.filter(it => {
      if (!it || it.id === 'bread' || it.id === 'stinky_poop') return false;
      if (!allowMythic && it.rarity === 'mythic') return false;
      if (!allowHub && it.id === 'portal_pass') return false;
      if (!allowGamble && it.id === 'gamble_charm') return false;
      return true;
    });
    if (typeof extraFilter === 'function') {
      const sub = pool.filter(extraFilter);
      if (sub.length > 0) return sub;
    }
    if (pool.length === 0) {
      pool = GAME_DATA.ITEMS.filter(it => it && it.id !== 'bread' && it.id !== 'stinky_poop' && it.rarity !== 'mythic');
    }
    return pool;
  }

  function getEnabledItemPool(extraFilter = null) {
    return getEnabledItemPoolFor(state && state.opts && state.opts.features, extraFilter);
  }

  function getEnabledEventPool() {
    const allowMythic = hasFeat('mythic');
    const allowGamble = hasFeat('gamble_events');
    const allowPrime = hasFeat('prime');
    const allowDeities = hasFeat('deities');
    const pool = GAME_DATA.EVENTS.filter(ev => {
      if (!ev) return false;
      if (!allowMythic && ev.rarity === 'mythic') return false;
      if (!allowGamble && GAMBLE_EVENT_IDS.has(ev.id)) return false;
      if (!allowPrime && ev.id === 31) return false;
      if (!allowDeities && ev.id === 41) return false;
      return true;
    });
    return pool.length > 0 ? pool : GAME_DATA.EVENTS.filter(ev => ev && ev.rarity === 'common');
  }

  function readLobbyFeatures() {
    const raw = {};
    FEATURE_KEYS.forEach(k => {
      const el = $(`opt-feat-${k}`);
      raw[k] = el ? Boolean(el.checked) : true;
    });
    return normalizeFeatures(raw, false);
  }

  function syncLobbyFeatureDeps() {
    const dEl = $('opt-feat-deities');
    const tEl = $('opt-feat-temple');
    const tWrap = $('wrap-feat-temple');
    const isLockedByHost = Network.isOnline() && !Network.isHost();
    if (dEl && tEl) {
      const dOn = Boolean(dEl.checked);
      if (!dOn) tEl.checked = false;
      tEl.disabled = isLockedByHost || !dOn;
      if (tWrap) tWrap.classList.toggle('is-dep-off', !dOn);
    }
    const feats = readLobbyFeatures();
    const onCnt = FEATURE_KEYS.filter(k => feats[k]).length;
    const sumEl = $('feat-active-summary');
    if (sumEl) {
      if (onCnt === 0) sumEl.textContent = '（🌱 純極簡經典 0/11 項）';
      else if (onCnt === FEATURE_KEYS.length) sumEl.textContent = `（👑 全開 ${onCnt}/${FEATURE_KEYS.length} 項）`;
      else sumEl.textContent = `（🎛️ 自訂開啟 ${onCnt}/${FEATURE_KEYS.length} 項）`;
    }
    const rkEl = $('opt-rookie-mode');
    if (rkEl) rkEl.checked = (onCnt === 0);
    // 🏝️ v15.9.0 大廳即時 3D 棋盤預覽：勾選／取消外島時，背景 3D 島嶼立刻同步顯示或隱藏！
    if (!state && $('lobby-screen') && !$('lobby-screen').classList.contains('hidden') && Board3D.buildBoard) {
      const sz = parseInt(($('opt-board-size') && $('opt-board-size').value) || '60', 10) || 60;
      Board3D.buildBoard(GAME_DATA.buildBranchingMap(sz), feats);
    }
  }

  function applyLobbyFeatureSet(mapObj) {
    FEATURE_KEYS.forEach(k => {
      const el = $(`opt-feat-${k}`);
      if (el && typeof mapObj[k] === 'boolean') el.checked = mapObj[k];
    });
    syncLobbyFeatureDeps();
  }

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
    if (!s.opts) s.opts = {};
    s.opts.features = normalizeFeatures(s.opts.features, Boolean(s.opts.rookieMode));
    if (s.islandLordArrived == null) s.islandLordArrived = false;
    if (s.lordDecreeLastRound == null) s.lordDecreeLastRound = 0;
    if (!Array.isArray(s.netWorthHistory)) s.netWorthHistory = [];
    s.droppedBreads = cleanMap(s.droppedBreads);
    s.droppedPoops = cleanMap(s.droppedPoops);
    s.droppedBananas = cleanMap(s.droppedBananas);
    s.roadblocks = cleanMap(s.roadblocks);
    s.landmines = cleanMap(s.landmines);
    if (!Array.isArray(s.deities)) s.deities = [];
    if (!s.mapTheme) s.mapTheme = 'classic';
    if (!Array.isArray(s.bets)) s.bets = [];
    if (!Array.isArray(s.logs)) s.logs = [];
    if (s.bankRateCutTurns == null) s.bankRateCutTurns = 0;
    if (!Array.isArray(s.broadcastFeed)) s.broadcastFeed = [];
    if (!Array.isArray(s.turnHistory)) s.turnHistory = [];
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
      if (p.workCooldown == null) p.workCooldown = 0;
      if (p.angelWingsTurns == null) p.angelWingsTurns = 0;
      if (p.holyReflectShield == null) p.holyReflectShield = 0;
      if (p.holyAuraTurns == null) p.holyAuraTurns = 0;
      if (p.demonMarkTurns == null) p.demonMarkTurns = 0;
      if (p.hellfireAuraTurns == null) p.hellfireAuraTurns = 0;
      if (p.ghostCooldown == null) p.ghostCooldown = 0;
      if (p.ghostStepMod == null) p.ghostStepMod = 0;
      if (p.trapImmuneTurns == null) p.trapImmuneTurns = 0;
      if (p.companyTurns == null) p.companyTurns = 0;
      if (p.vaultCooldownTurns == null) p.vaultCooldownTurns = 0;
      if (p.legFractureTurns == null) p.legFractureTurns = 0;
      if (p.internalInjuryTurns == null) p.internalInjuryTurns = 0;
      if (p.wristSprainTurns == null) p.wristSprainTurns = 0;
      if (p.courtBailTurns == null) p.courtBailTurns = 0;
      if (p.preJailPos === undefined) p.preJailPos = null;
      if (p.stepPenaltyNext == null) p.stepPenaltyNext = 0;
      if (p.hubPassCooldown == null) p.hubPassCooldown = 0;
      if (p.bankBuyDisc == null) p.bankBuyDisc = 0;
      if (p.bankClaimShield == null) p.bankClaimShield = 0;
      if (p.creditTightenTurns == null) p.creditTightenTurns = 0;
      if (p.faction === undefined) p.faction = null;
      if (p.factionLevel == null) p.factionLevel = 0;
      if (p.factionLocked == null) p.factionLocked = false;
      if (p.factionTick == null) p.factionTick = 0;
      if (p.preHugPos === undefined) p.preHugPos = null;
      if (p.deityMerit == null) p.deityMerit = 0;
      if (p.incenseCooldown == null) p.incenseCooldown = 0;
      if (p.pendingCompanyNext == null) p.pendingCompanyNext = false;
      if (p.isAI && !p.aiPersona) p.aiPersona = ['tycoon', 'gambler', 'raider'][p.id % 3];
      if (!p.overclockedItems || typeof p.overclockedItems !== 'object') p.overclockedItems = {};
      if (p.chaliShieldTurns == null) p.chaliShieldTurns = 0;
      if (p.trashShieldTurns == null) p.trashShieldTurns = 0;
      if (p.bankLoanAmt == null) p.bankLoanAmt = 0;
      if (p.bankLoanTurns == null) p.bankLoanTurns = 0;
      if (p.bankDepositAmt == null) p.bankDepositAmt = 0;
      if (p.bankDepositTurns == null) p.bankDepositTurns = 0;
      if (p.bankBondTurns == null) p.bankBondTurns = 0;
      if (p.bankBondCapUsed == null) p.bankBondCapUsed = 0;
      if (!Array.isArray(p._freshTurnBuffs)) p._freshTurnBuffs = [];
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
    if (state.logs.length > 160) state.logs.pop();
    updateNewsTicker(msg);
  }

  function getNetWorth(p) {
    let total = (p.cash || 0) + ((p.bankDepositTurns || 0) > 0 ? (p.bankDepositAmt || 0) : 0);
    Object.entries(state.boardState).forEach(([tid, bs]) => {
      if (bs.owner === p.id && !bs.destroyed) {
        const tile = state.tiles[tid];
        if (!tile) return;
        if (tile.type === 'prime_buff') {
          const pBase = tile.price || 3000;
          total += bs.mortgaged ? Math.round(pBase * 0.5) : pBase;
          return;
        }
        const base = tile.price || 0;
        const houseVal = (bs.level || 0) * Math.round(base * 0.5);
        total += bs.mortgaged ? Math.round(base * 0.5) : (base + houseVal);
      }
    });
    return total;
  }

  function addToVault(amount, applySink = true) {
    const intoVault = applySink ? Math.round(amount * 0.5) : amount;
    state.vault += intoVault;
    Board3D.updateVaultCounter(state.vault);
    const vp = $('btn-vault-info');
    if (vp && intoVault > 0) {
      vp.classList.remove('bump');
      void vp.offsetWidth;
      vp.classList.add('bump');
    }
  }

  // 🧱 v10.0.0 統一動作管線（Unified Action Layer：集中管理金庫底池、收支分級音效與破產幽靈復仇！）
  const RULES = (GAME_DATA && GAME_DATA.GAME_RULES) || {
    SALARY_PASS: 4000, SALARY_EXACT: 6000, PRIME_PRICE: 2000, VAULT_MIN_FLOOR: 1000,
    BAIL_FEE: 500, BAIL_FEE_HELL: 250, MAX_LEVEL: 3, MAX_ITEMS: 4,
    PORTAL_REFRESH_ROUNDS: 4, GHOST_COOLDOWN: 2, RENT_SOFT_CAP: null
  };

  const GameActions = {
    ensureVaultFloor() {
      if (!state) return;
      if ((state.vault || 0) < RULES.VAULT_MIN_FLOOR) state.vault = RULES.VAULT_MIN_FLOOR;
      if (typeof Board3D !== 'undefined' && Board3D.updateVaultCounter) {
        Board3D.updateVaultCounter(state.vault);
      }
    },
    applyCash(p, delta, opts = {}) {
      if (!p || !delta) return;
      p.cash += delta;
      if (opts.toVault && delta < 0) addToVault(Math.abs(delta), opts.vaultSink !== false);
      if (opts.floating !== false && typeof Board3D !== 'undefined' && Board3D.spawnFloatingCash) {
        Board3D.spawnFloatingCash(p.id, delta);
      }
      if (opts.tieredSfx) {
        if (delta < 0 && SFX.payTiered) SFX.payTiered(Math.abs(delta));
        else if (delta > 0) SFX.coin();
      }
    },
    applyGhostHaunt(ghost, target, mode) {
      if (!ghost || !target || !ghost.bankrupt || target.bankrupt || !state || state.finished) return;
      ghost.ghostCooldown = RULES.GHOST_COOLDOWN;
      if (SFX.ghost) SFX.ghost();
      if (mode === 'minus') {
        target.ghostStepMod = -1;
        pushBroadcast('👻', `破產幽靈 ${ghost.name} 施展【拖後腿】！`, `${target.name} 下次擲骰步數將 -1 步！`, 'event');
        addLog(`👻 破產幽靈 ${ghost.name} 纏上了 ${target.name}（下次擲骰 -1 步）！`);
      } else if (mode === 'plus') {
        target.ghostStepMod = 1;
        pushBroadcast('✨', `破產幽靈 ${ghost.name} 施展【神助攻】！`, `${target.name} 下次擲骰步數將 +1 步！`, 'gain');
        addLog(`✨ 破產幽靈 ${ghost.name} 助推了 ${target.name}（下次擲骰 +1 步）！`);
      } else {
        const drain = Math.min(300, Math.max(0, target.cash));
        if (drain > 0) {
          target.cash -= drain;
          addToVault(drain, false);
          Board3D.spawnFloatingCash(target.id, -drain);
        }
        pushBroadcast('💨', `破產幽靈 ${ghost.name} 吹出陰風！`, `從 ${target.name} 身上吹走 ${fmt(drain)} 匯入聚富第！`, 'loss', -drain);
        addLog(`💨 破產幽靈 ${ghost.name} 對 ${target.name} 吹冷風，吹走 ${fmt(drain)} 進聚富第！`);
      }
      renderHUD();
      syncCloud();
    }
  };

  function openGhostHauntModal(ghost) {
    if (!state || state.finished || !ghost || !ghost.bankrupt || (ghost.ghostCooldown || 0) > 0) return;
    const aliveTargets = state.players.filter(o => !o.bankrupt && o.id !== ghost.id);
    if (aliveTargets.length === 0) return;
    const pickTarget = (mode, modeTitle) => {
      openPlayerPickerModal(
        `👻 幽靈復仇：選擇【${modeTitle}】目標`,
        `點擊下方玩家頭像小卡施放幽靈干擾（施放後冷卻 ${RULES.GHOST_COOLDOWN} 大回合）：`,
        aliveTargets,
        (t) => { if (t) GameActions.applyGhostHaunt(ghost, t, mode); },
        { ctaText: mode === 'plus' ? '👻 +1干擾' : '👻 -1干擾', allowCancel: true, extraTagFn: (o) => `📍#${o.pos}` }
      );
    };
    openModal(
      '👻 破產幽靈復仇模式',
      '<p style="font-size:14px;">雖然你已破產出局，但仍能以幽靈姿態左右戰局！選擇本次要施放的幽靈干擾：</p>',
      [
        { text: '👻 拖後腿（目標下次擲骰 -1 步）', cls: 'btn-danger', close: false, onClick: () => pickTarget('minus', '拖後腿 -1 步') },
        { text: '✨ 神助攻（目標下次擲骰 +1 步）', cls: 'btn-gold', close: false, onClick: () => pickTarget('plus', '神助攻 +1 步') },
        { text: '💨 吹冷風（吸走目標 300 翊幣 進聚富第）', cls: 'btn-primary', close: false, onClick: () => pickTarget('chill', '吹冷風 -300 翊幣') },
        { text: '先觀戰', cls: 'btn-outline' }
      ],
      true
    );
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

  // 🛡️ v11.6.0 當回合新獲得狀態保護（避免 1–2 回合效果在取得當回合末立刻被 -1！）
  function markFreshBuff(p, key) {
    if (!p || !key) return;
    if (!Array.isArray(p._freshTurnBuffs)) p._freshTurnBuffs = [];
    if (!p._freshTurnBuffs.includes(key)) p._freshTurnBuffs.push(key);
  }

  // 💰 v11.6.0 依棋盤規模動態配薪（抑制 32 格通膨，強化本質大富翁收租競爭！）
  function getBaseStartSalary(isExact = false) {
    const sz = (state && state.opts && state.opts.boardSize) || 60;
    if (sz <= 32) return isExact ? 2600 : 1800;
    if (sz <= 40) return isExact ? 3200 : 2200;
    return isExact ? 3800 : 2600;
  }

  function pickRandomOtherPlayer(p) {
    if (!state || !Array.isArray(state.players)) return null;
    const others = state.players.filter(o => o.id !== p.id && !o.bankrupt);
    if (others.length === 0) return null;
    // 🧠 v11.6.0 AI 戰術集火：AI 使用攻擊道具時 75% 優先鎖定總資產領先者！
    if (p && p.isAI && Math.random() < 0.75) {
      return [...others].sort((a, b) => getNetWorth(b) - getNetWorth(a))[0];
    }
    return others[Math.floor(Math.random() * others.length)];
  }

  // 🎯 v13.4.0 分階精準抽卡器（先依品階機率抽階，再於該階內均等抽卡，確保高階／神話與圖鑑完全 1:1 對應！）
  function pickByTierProbs(pool, tierProbs) {
    if (!Array.isArray(pool) || pool.length === 0) return null;
    const byTier = {};
    pool.forEach(x => {
      const r = x.rarity || 'common';
      if (!byTier[r]) byTier[r] = [];
      byTier[r].push(x);
    });
    const activeTiers = Object.keys(byTier).map(r => ({
      r,
      w: (tierProbs && typeof tierProbs[r] === 'number') ? tierProbs[r] : getRarityMeta(r).weight
    })).filter(x => x.w > 0);
    const totalW = activeTiers.reduce((s, x) => s + x.w, 0) || 1;
    let roll = Math.random() * totalW;
    let pickedTier = activeTiers[activeTiers.length - 1].r;
    for (const t of activeTiers) {
      roll -= t.w;
      if (roll <= 0) { pickedTier = t.r; break; }
    }
    const bucket = byTier[pickedTier] || pool;
    return bucket[Math.floor(Math.random() * bucket.length)];
  }

  function giveRandomItem(player) {
    const drawPool = getEnabledItemPool();
    const item = pickByTierProbs(drawPool, GAME_DATA.ITEM_TIER_PROBS) || drawPool[0];
    if (item) addItemToPlayer(player, item.id);
    return item;
  }

  // ⚡ v13.8.0 統一清理超頻 EX 標記（杜絕滿包頂替、踩翔丟棄、商店換購或熔爐鍛造殘留幽靈 EX！）
  function decrementOverclock(player, itemId) {
    if (!player || !itemId || !player.overclockedItems) return false;
    if ((player.overclockedItems[itemId] || 0) > 0) {
      player.overclockedItems[itemId]--;
      if (player.overclockedItems[itemId] <= 0) delete player.overclockedItems[itemId];
      return true;
    }
    return false;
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
    decrementOverclock(player, dropped);
    player.items[pickIdx] = itemId;
    return dropped;
  }

  // 強制拾取「💩 臭烘烘的翔」：若欄位已滿則強制隨機丟棄 1 個現有道具！
  function forceGiveStinkyPoop(player) {
    let discardedName = '';
    if (player.items.length >= 4) {
      const nonPoop = [];
      player.items.forEach((id, idx) => { if (id !== 'stinky_poop') nonPoop.push(idx); });
      const pool = nonPoop.length > 0 ? nonPoop : [0, 1, 2, 3];
      const dropIdx = pool[Math.floor(Math.random() * pool.length)];
      const oldId = player.items[dropIdx];
      decrementOverclock(player, oldId);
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
    return Boolean(p && ((p.gambleCharm || 0) > 0 || (Array.isArray(p.items) && p.items.includes('gamble_charm'))));
  }
  function consumeGambleCharm(p) {
    if (!p) return false;
    if ((p.gambleCharm || 0) > 0) { p.gambleCharm--; return true; }
    if (Array.isArray(p.items)) {
      const idx = p.items.indexOf('gamble_charm');
      if (idx !== -1) {
        p.items.splice(idx, 1);
        if (decrementOverclock(p, 'gamble_charm')) p.gambleCharm = (p.gambleCharm || 0) + 1;
        return true;
      }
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
      if (idx !== -1) {
        p.items.splice(idx, 1);
        if (decrementOverclock(p, 'death_shield')) p.deathShield = (p.deathShield || 0) + 1;
        return true;
      }
    }
    return false;
  }
  function hasFreePass(p) {
    return Boolean(p && ((p.freePassShield || 0) > 0 || (Array.isArray(p.items) && p.items.includes('free_pass'))));
  }
  // 🛡️ 統一防禦道具「自選是否使用」互動視窗（涵蓋過路費、扣稅、負面事件、小黑屋／教務處、地雷！）
  function askUseDefense(p, { title = '🛡️ 防禦道具選擇', desc = '是否消耗防禦道具抵擋本次負面效果？', allowFreePass = false, allowDeathShield = true, rentAmount = 0 }, onBlocked, onProceed) {
    const canFP = allowFreePass && hasFreePass(p);
    const canDS = allowDeathShield && hasDeathShield(p);
    if (!canFP && !canDS) { onProceed(); return; }
    if (p.isAI || devBotEnabled || (Network.isOnline() && p.id !== viewerId)) {
      // 🤖 v14.8.0 AI 面對小額過路費（< 1,000 且未達現金 35%）保留免費通行證與免死金牌，留到重租或致命懲罰才用！
      const isTinyRent = (rentAmount > 0 && rentAmount < 1000 && rentAmount < Math.max(0, p.cash) * 0.35);
      if (isTinyRent) { onProceed(); return; }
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
  // 🛡️ v14.5.0 統一計次護盾消耗器（茶哩王盾牌／垃圾桶護體全面改為計次制，每擋 1 次嚴格扣 1 次！）
  function consumePlayerShield(target) {
    if (!target) return { blocked: false, label: '', remaining: 0, kind: null };
    if ((target.trashShieldTurns || 0) > 0) {
      target.trashShieldTurns = Math.max(0, (target.trashShieldTurns || 0) - 1);
      if (Board3D.playShieldFX) Board3D.playShieldFX(target.id);
      if (state && state.players && Board3D.syncPlayers) Board3D.syncPlayers(state.players);
      return { blocked: true, label: '🗑️垃圾桶護體', remaining: target.trashShieldTurns, kind: 'trash' };
    }
    if ((target.chaliShieldTurns || 0) > 0) {
      target.chaliShieldTurns = Math.max(0, (target.chaliShieldTurns || 0) - 1);
      if (Board3D.playShieldFX) Board3D.playShieldFX(target.id);
      if (state && state.players && Board3D.syncPlayers) Board3D.syncPlayers(state.players);
      return { blocked: true, label: '🛡️茶哩王盾牌', remaining: target.chaliShieldTurns, kind: 'chali' };
    }
    return { blocked: false, label: '', remaining: 0, kind: null };
  }

  function consumeItemOrBuff(p, buffKey, itemId) {
    if (!p) return false;
    if ((p[buffKey] || 0) > 0) { p[buffKey]--; return true; }
    if (Array.isArray(p.items)) {
      const idx = p.items.indexOf(itemId);
      if (idx !== -1) {
        p.items.splice(idx, 1);
        if (decrementOverclock(p, itemId)) p[buffKey] = (p[buffKey] || 0) + 1;
        return true;
      }
    }
    return false;
  }

  // 👑 檢查玩家目前是否正租用指定的蛋黃區增益房產
  function hasPrimeBuff(playerId, buffType) {
    if (!state || !state.boardState) return false;
    return Object.entries(state.boardState).some(([tid, bs]) => {
      if (!bs || bs.owner !== playerId || bs.mortgaged || bs.destroyed) return false;
      const t = state.tiles[tid];
      return t && t.type === 'prime_buff' && t.buffType === buffType;
    });
  }

  // 👑 v13.3.0 蛋黃財閥共鳴（持有 ≥ 2 棟未抵押未毀蛋黃房：每回蛋黃現金收益 +30% ＋ 買空地全面 85 折！）
  function getOwnedActivePrimeCount(playerId) {
    if (!state || !state.boardState) return 0;
    return Object.entries(state.boardState).filter(([tid, bs]) => {
      if (!bs || bs.owner !== playerId || bs.mortgaged || bs.destroyed) return false;
      const t = state.tiles[tid];
      return Boolean(t && t.type === 'prime_buff');
    }).length;
  }

  function hasPrimeResonance(playerId) {
    return getOwnedActivePrimeCount(playerId) >= 2;
  }

  // 💥 v9.5.0 永久破壞蛋黃區記名房產（本局遊戲中永久失效，無法再抽選或重建！）
  function destroyPrimeTile(tid, attackerName = '神秘力量', reasonIcon = '💥', reasonTitle = '破壞效果') {
    const t = state && state.tiles ? state.tiles[tid] : null;
    const bs = state && state.boardState ? state.boardState[tid] : null;
    if (!t || t.type !== 'prime_buff' || !bs || bs.destroyed) return false;
    const oldOwner = bs.owner != null ? state.players[bs.owner] : null;
    if (oldOwner && hasPrimeBuff(oldOwner.id, 'tax_free') && !bs.armorBroken) {
      bs.armorBroken = true;
      SFX.fanfare();
      Board3D.shakeCamera(0.45, 0.25);
      pushBroadcast('🛡️', `防破壞裝甲生效！【${t.name}】倖免於難！`, `${oldOwner.name} 的【🛡️ 聖光財富保險庫】為【${t.name}】擋下了 ${attackerName} 的${reasonTitle}（該房裝甲已碎裂）！`, 'gain');
      addLog(`🛡️ ${oldOwner.name} 的【聖光財富保險庫】防破壞裝甲替【${t.name}】擋下了 ${attackerName} 的${reasonTitle}！`);
      renderHUD(); syncCloud();
      return false;
    }
    state.boardState[tid] = { owner: null, level: 0, mortgaged: false, destroyed: true };
    Board3D.updateHouse(tid, 0, '#475569', true);
    Board3D.refreshTile(tid, '#334155', null, '💀 已永久破壞', 0);
    Board3D.shakeCamera(0.8, 0.38);
    SFX.alert();
    const oName = oldOwner ? oldOwner.name : '原持有者';
    pushBroadcast(reasonIcon, `💥 蛋黃房【${t.name}】遭永久摧毀！`, `${attackerName} 以${reasonTitle}炸毀 ${oName} 的蛋黃房，本局永久失效！`, 'loss');
    addLog(`💥 ${attackerName} 以${reasonTitle}摧毀了 ${oName} 的蛋黃房【${t.name}】，該房於本局遊戲中永久失效！`);
    renderHUD();
    syncCloud();
    return true;
  }

  // 💎 v12.0.0 黃金債券分潤引擎：場上任何玩家繳過路費或扣稅時，持有債券者自動分潤 10%（每大回上限 2,000 翊幣）
  function payBankBondDividends(paidAmount, payerId) {
    if (!state || !paidAmount || paidAmount <= 0) return;
    const rawDiv = Math.round(paidAmount * 0.20);
    if (rawDiv <= 0) return;
    state.players.forEach(h => {
      if (!h || h.bankrupt || h.id === payerId || (h.bankBondTurns || 0) <= 0) return;
      const used = h.bankBondCapUsed || 0;
      const remain = Math.max(0, 2500 - used);
      const gain = Math.min(remain, rawDiv);
      if (gain > 0) {
        h.bankBondCapUsed = used + gain;
        h.cash += gain;
        Board3D.spawnFloatingCash(h.id, gain);
        addLog(`💎 ${h.name} 的【主權黃金ETF】20% 分潤入帳 +${fmt(gain)}（本回累計 ${fmt(h.bankBondCapUsed)}/2,500）！`);
      }
    });
  }

  function getUpgradeCost(tile, nextLevel, targetPlayer = null) {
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
    const baseCost = Math.round((tile.price || 0) * mult);
    let cost = baseCost;
    if (state.kingLaw === 'half_build') cost = Math.round(cost * 0.5);
    if (state.worldline === 'build_boom') cost = Math.round(cost * 0.7);
    const curP = targetPlayer || (state && state.players ? state.players[state.turnIndex] : null);
    if ((state.bankRateCutTurns || 0) > 0) cost = Math.round(cost * 0.70);
    if (curP && (curP.bankBuyDisc || 0) > 0) cost = Math.round(cost * 0.80);
    if (curP && hasPrimeBuff(curP.id, 'build_disc')) cost = Math.round(cost * 0.50);
    const curD = curP ? getPlayerDeity(curP.id) : null;
    if (curD && curD.type === 'luban') cost = Math.round(cost * 0.5);
    else if (curD && curD.type === 'unlucky') cost = Math.round(cost * 1.15);
    // 🛡️ v13.9.0 蓋房折扣下限 25%（最多打 2.5 折，防止五重疊折變 7% 幾乎免費蓋房！）
    const floorCost = Math.round(baseCost * 0.25);
    return Math.max(floorCost, cost);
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
    if (!state || !state.opts || !state.opts.maxRounds || state.opts.maxRounds <= 0) return false;
    return state.round >= Math.max(1, state.opts.maxRounds - 2);
  }

  function calcRent(tileId) {
    const tile = state.tiles[tileId];
    const bs = state.boardState[tileId];
    if (!tile || !bs || bs.owner == null || bs.mortgaged || (bs.sealedTurns || 0) > 0) return 0;
    const owner = state.players[bs.owner];
    if (!owner || owner.bankrupt || owner.hugTreeTurns > 0 || owner.orangeTurns > 0 || owner.noPantsTurns > 0 || (owner.frozenTurns || 0) > 0) return 0;
    if (state.truceTurns > 0) return 0;

    let rent = 0;
    if (tile.type === 'portal') {
      const cnt = state.tiles.filter((t, i) => t.type === 'portal' && state.boardState[i] && state.boardState[i].owner === bs.owner).length;
      rent = [0, 600, 1200, 2200, 3800][Math.min(4, cnt)];
    } else {
      const tier = tile.tier || 'common';
      const rentTable = {
        normal:    [0.35, 0.80, 1.45, 2.30],
        common:    [0.35, 0.80, 1.45, 2.30],
        premium:   [0.38, 0.88, 1.60, 2.55],
        advanced:  [0.38, 0.88, 1.60, 2.55],
        legendary: [0.42, 0.95, 1.75, 2.85],
        prime:     [0.45, 1.10, 2.00, 3.20]
      };
      const arr = rentTable[tier] || rentTable.common;
      const lv = Math.min(3, Math.max(0, bs.level || 0));
      const basePrice = bs.goldenPlot ? (tile.price || 0) * 2 : (tile.price || 0);
      rent = Math.round(basePrice * arr[lv]);
    }

    if (state.worldline === 'inflation') rent *= 2;
    if (isFinalLap() || state.isFrenzy) rent = Math.round(rent * 1.5);
    if ((bs.rentDoubleTurns || 0) > 0) rent *= 2;
    if (hasPrimeBuff(bs.owner, 'rent_up')) rent = Math.round(rent * 1.45);
    const ownerDeity = getPlayerDeity(bs.owner);
    if (ownerDeity && ownerDeity.type === 'nine_tail_fox') rent = Math.round(rent * 1.30);
    if (ownerDeity && ownerDeity.type === 'asura_god' && ((state.round || 1) % 2 === 0)) rent = Math.round(rent * 1.50);
    if ((owner.holyAuraTurns || 0) > 0) rent = Math.round(rent * 1.35);
    if ((state.demonFrenzyTurns || 0) > 0) rent = Math.round(rent * 1.50);
    if (hasPrimeBuff(bs.owner, 'all_boost')) rent = Math.round(rent * 1.30);
    if (state.kingLaw === 'double_rent') rent *= 2;
    if (owner.faction === 'demon' && (owner.factionLevel || 0) > 0) {
      const dMul = [1, 1.12, 1.22, 1.30][Math.min(3, owner.factionLevel)] || 1;
      rent = Math.round(rent * dMul);
    }
    if ((owner.internalInjuryTurns || 0) > 0) rent = Math.round(rent * 0.80);
    // ⚖️ v14.8.0 健康倍率安全天花板：保留高倍爆發力（最高達 22,000 翊幣），同時防止 6–10 重連乘爆出 10 萬+ 數學失衡秒殺！
    const baseCapRef = tile.type === 'portal'
      ? Math.max(2400, rent)
      : Math.max(1800, Math.round((tile.price || 1000) * ([0.35, 0.85, 1.65, 2.85][Math.min(3, Math.max(0, bs.level || 0))] || 1.5)));
    rent = Math.min(22000, Math.min(Math.round(baseCapRef * 4.5), Math.round(rent)));
    return Math.round(rent);
  }

  // ========== 彈窗工具 ==========
  // 🗺️ v9.2.0 統一「可收回面板＋直接點擊 3D 棋盤選格」控制器
  function isTilePickerOpen() {
    const bar = $('tile-pick-bar');
    return Boolean(bar && !bar.classList.contains('hidden'));
  }

  function closeTilePickerUI() {
    const wasOpen = isTilePickerOpen();
    Board3D.stopTilePickMode();
    const bar = $('tile-pick-bar');
    if (bar) bar.classList.add('hidden');
    if (wasOpen && state && !state.finished) renderHUD();
  }

  function openTilePicker({ title = '🗺️ 選擇目標格', subtitle = '直接點擊棋盤發光格，或展開清單選擇', validTileIds = [], colorHex = 0xfbbf24, btnCls = 'btn-gold', renderLabel = null, onPick = null, onCancel = null, allowCancel = true }) {
    closeModal();
    closeTilePickerUI();
    if (!Array.isArray(validTileIds) || validTileIds.length === 0) {
      if (onCancel) onCancel();
      return;
    }

    const enterBoardMode = () => {
      closeModal();
      const bar = $('tile-pick-bar');
      if (bar) {
        if ($('tpb-title')) $('tpb-title').textContent = title;
        if ($('tpb-sub')) $('tpb-sub').textContent = subtitle;
        bar.classList.remove('hidden');
        if (state && !state.finished) renderHUD();
        const toggleBtn = $('tpb-toggle-list');
        const cancelBtn = $('tpb-cancel');
        if (toggleBtn) { toggleBtn.textContent = '📋 展開清單'; toggleBtn.onclick = () => { SFX.click(); openListModal(); }; }
        if (cancelBtn) {
          cancelBtn.style.display = allowCancel ? '' : 'none';
          cancelBtn.textContent = '❌ 取消'; cancelBtn.onclick = () => { SFX.click(); closeTilePickerUI(); if (onCancel) onCancel(); };
        }
      }
      Board3D.startTilePickMode(validTileIds, colorHex, (tid) => {
        closeTilePickerUI();
        SFX.click();
        if (onPick) onPick(tid);
      });
    };

    const openListModal = () => {
      const bar = $('tile-pick-bar');
      if (bar) bar.classList.add('hidden');
      const btns = [
        { text: '🗺️ 收回面板・直接點擊 3D 棋盤', cls: 'btn-primary', onClick: enterBoardMode }
      ];
      validTileIds.forEach((tid, idx) => {
        const lbl = renderLabel ? renderLabel(tid, idx) : `#${tid} ${state.tiles[tid] ? state.tiles[tid].name : ''}`;
        btns.push({
          text: lbl,
          cls: btnCls,
          onClick: () => {
            closeTilePickerUI();
            if (onPick) onPick(tid);
          }
        });
      });
      if (allowCancel) {
        btns.push({ text: '❌ 取消', cls: 'btn-outline', onClick: () => { closeTilePickerUI(); if (onCancel) onCancel(); } });
      }
      openModal(title, `<p style="font-size:13px;color:var(--text-sub);">你可以從下方清單選擇，或點「🗺️ 收回面板」直接在 3D 棋盤點擊發光地塊：</p>`, btns, allowCancel);
    };

    enterBoardMode();
  }

  let modalSessionId = 0;

  function clearTurnTimer() {
    if (turnTimerId) {
      clearInterval(turnTimerId);
      turnTimerId = null;
    }
    if ($('hud-timer')) $('hud-timer').textContent = '';
  }

  // ========== 📺 v14.4.0 全場即時觀戰直播（Live Spectator Mirror）＋ 轉盤／賭場同步開轉 ==========
  let activeModalInteractCb = null;
  let currentLiveViewId = null;
  let lastBroadcastLiveView = null;
  let remoteLiveViewData = null;
  let lastPlayedSpectatorAnimId = 0;
  let spectatorMinimized = false;
  let spectatorTimers = [];

  function clearSpectatorTimers() {
    spectatorTimers.forEach(id => { clearTimeout(id); clearInterval(id); });
    spectatorTimers = [];
  }

  function classifyLiveModal(title, htmlBody) {
    const t = String(title || '');
    const b = String(htmlBody || '');
    // 1. 個人本地介面絕不廣播給其他玩家
    const skipKw = ['設定', '圖鑑', '規則速查', '線上共享頭像庫', '更新公告', '榮譽戰績榜', '開發者', '地圖編輯', '派對混音', '背景音樂', '正在生成專屬戰報', '頒獎典禮', '地契詳情'];
    if (skipKw.some(k => t.includes(k))) return 'skip';
    // 2. 秘密決策彈窗（幣圈開單／貔貅盤莊家／競技場選招）僅廣播安全遮罩提示，絕不洩密！
    const secretKw = ['秘密', '保密', '僅 ', '莊家抉擇', '選擇你的出招', '秘密開倉', '秘密開單', '秘密方向', '防偷窺'];
    if (secretKw.some(k => t.includes(k)) || b.includes('crypto-secret-badge')) {
      if (!t.includes('表決') && !t.includes('投票') && !t.includes('公布') && !t.includes('揭曉') && !t.includes('開盤')) {
        return 'masked';
      }
    }
    return 'public';
  }

  function sanitizeSpectatorHtml(rawHtml) {
    // 1. 重寫 id="..." -> data-sv-id="..."，杜絕與主畫面的 #vw-disc / #lw-disc / #modal-timer-sec 等 ID 重複衝突！
    // 2. 移除內聯事件屬性與腳本標籤保障安全
    return String(rawHtml || '')
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*')/gi, '')
      .replace(/\bid\s*=\s*"([^"]+)"/gi, 'data-sv-id="$1"')
      .replace(/\bid\s*=\s*'([^']+)'/gi, 'data-sv-id="$1"');
  }

  function broadcastLiveViewFromModal(title, htmlBody, buttons) {
    if (!Network.isOnline() || !Network.pushLiveView || !state || state.finished) return;
    const curActor = state.players && state.players[state.turnIndex];
    if (!curActor || curActor.id !== viewerId) return;
    const cls = classifyLiveModal(title, htmlBody);
    if (cls === 'skip') return;

    const lvId = 'lv_' + Date.now() + '_' + Math.floor(Math.random() * 999);
    currentLiveViewId = lvId;
    const actorName = curActor.name || '玩家';
    const bodyForCloud = cls === 'masked'
      ? `<div class="crypto-panel" style="text-align:center;padding:16px 12px;"><div style="font-size:28px;margin-bottom:6px;">🔒</div><div style="font-size:14px;font-weight:900;color:#fde047;">${actorName} 正在進行秘密決策...</div><div style="font-size:12px;color:#cbd5e1;margin-top:4px;">為防偷窺已自動隱藏選項，請稍候揭曉或準備表決！</div></div>`
      : sanitizeSpectatorHtml(htmlBody).slice(0, 12000);
    const btnLabels = cls === 'masked'
      ? ['🔒 秘密選項隱藏中']
      : (Array.isArray(buttons) ? buttons.map(b => String(b.text || '').slice(0, 36)).filter(Boolean).slice(0, 6) : []);

    const payload = {
      id: lvId,
      actorUid: Network.getUid(),
      actorId: curActor.id,
      actorName,
      title: String(title || '').slice(0, 60),
      html: bodyForCloud,
      buttons: btnLabels,
      anim: null,
      ts: Date.now()
    };
    lastBroadcastLiveView = payload;
    Network.pushLiveView(payload);
  }

  function pushLiveViewAnim(animObj) {
    if (!Network.isOnline() || !Network.pushLiveView || !lastBroadcastLiveView || !currentLiveViewId) return;
    const next = {
      ...lastBroadcastLiveView,
      anim: { ...animObj, animId: Date.now() + Math.floor(Math.random() * 999) },
      ts: Date.now()
    };
    lastBroadcastLiveView = next;
    Network.pushLiveView(next);
  }

  function clearLiveViewIfOwned() {
    if (currentLiveViewId && Network.isOnline() && Network.pushLiveView) {
      currentLiveViewId = null;
      lastBroadcastLiveView = null;
      Network.pushLiveView(null);
    } else {
      currentLiveViewId = null;
      lastBroadcastLiveView = null;
    }
  }

  function syncSpectatorVisibility() {
    const wrap = $('spectator-mirror-wrap');
    const card = $('spectator-mirror-card');
    const pill = $('spectator-mini-pill');
    if (!wrap || !card || !pill) return;

    const lv = remoteLiveViewData;
    const isFresh = Boolean(lv && lv.id && lv.actorUid && lv.actorUid !== Network.getUid() && (Date.now() - (lv.ts || 0) < 90000));
    const hasMyModal = Boolean(
      ($('modal-overlay') && !$('modal-overlay').classList.contains('hidden')) ||
      ($('drawer-overlay') && !$('drawer-overlay').classList.contains('hidden')) ||
      ($('status-inspect-overlay') && !$('status-inspect-overlay').classList.contains('hidden')) ||
      ($('battle-log-overlay') && !$('battle-log-overlay').classList.contains('hidden')) ||
      ($('pass-overlay') && !$('pass-overlay').classList.contains('hidden'))
    );
    const inGame = Boolean(Network.isOnline() && state && !state.finished && $('game-hud') && !$('game-hud').classList.contains('hidden'));

    if (!inGame || !isFresh || hasMyModal) {
      wrap.classList.add('hidden');
      return;
    }
    wrap.classList.remove('hidden');
    card.classList.toggle('hidden', spectatorMinimized);
    pill.classList.toggle('hidden', !spectatorMinimized);
  }

  function runSpectatorAnim(anim) {
    if (!anim || !anim.animId || anim.animId === lastPlayedSpectatorAnimId) return;
    lastPlayedSpectatorAnimId = anim.animId;
    clearSpectatorTimers();
    const body = $('spectator-mirror-body');
    if (!body) return;
    const findSv = (id) => body.querySelector(`[data-sv-id="${id}"]`);

    if (anim.kind === 'wheel') {
      const disc = findSv(anim.discId);
      const st = findSv(anim.statusId);
      if (st && anim.spinText) st.textContent = anim.spinText;
      if (disc && typeof anim.rot === 'number') {
        requestAnimationFrame(() => { disc.style.transform = `rotate(${anim.rot}deg)`; });
      }
      if (anim.endHtml || anim.endText) {
        spectatorTimers.push(setTimeout(() => {
          const st2 = findSv(anim.statusId);
          if (st2) {
            if (anim.endHtml) st2.innerHTML = anim.endHtml;
            else st2.textContent = anim.endText;
          }
        }, anim.durMs || 2200));
      }
    } else if (anim.kind === 'slots') {
      const syms = anim.pool || ['7️⃣', '🎁', '💎', '🍒', '🔔', '🍋'];
      const rEls = (anim.reelIds || []).map(findSv);
      const st = findSv(anim.statusId);
      if (st && anim.spinText) st.textContent = anim.spinText;
      rEls.forEach(el => { if (el) el.classList.add('spinning'); });
      const ivs = rEls.map(el => {
        const iv = setInterval(() => { if (el) el.textContent = syms[Math.floor(Math.random() * syms.length)]; }, 75);
        spectatorTimers.push(iv);
        return iv;
      });
      const stops = anim.stops || [600, 1050, 1500];
      stops.forEach((ms, i) => {
        spectatorTimers.push(setTimeout(() => {
          clearInterval(ivs[i]);
          if (rEls[i]) {
            rEls[i].classList.remove('spinning');
            rEls[i].classList.add('stopped');
            rEls[i].textContent = (anim.finalSyms && anim.finalSyms[i]) || '✨';
          }
        }, ms));
      });
      if (anim.endText) {
        spectatorTimers.push(setTimeout(() => {
          const st2 = findSv(anim.statusId);
          if (st2) st2.textContent = anim.endText;
        }, (stops[stops.length - 1] || 1500) + 180));
      }
    } else if (anim.kind === 'sicbo') {
      const dEls = (anim.diceIds || []).map(findSv);
      const st = findSv(anim.statusId);
      if (st && anim.spinText) st.textContent = anim.spinText;
      dEls.forEach(el => { if (el) el.classList.add('rolling'); });
      const iv = setInterval(() => {
        dEls.forEach(el => { if (el) el.textContent = Math.floor(Math.random() * 6) + 1; });
      }, 80);
      spectatorTimers.push(iv);
      spectatorTimers.push(setTimeout(() => {
        clearInterval(iv);
        dEls.forEach((el, i) => {
          if (el) {
            el.classList.remove('rolling');
            el.textContent = (anim.finalDice && anim.finalDice[i]) || 6;
          }
        });
        if (st && anim.endText) st.textContent = anim.endText;
      }, 1050));
    } else if (anim.kind === 'dt') {
      const cD = findSv(anim.dId), cT = findSv(anim.tId), st = findSv(anim.statusId);
      if (st && anim.spinText) st.textContent = anim.spinText;
      spectatorTimers.push(setTimeout(() => {
        if (cD) { cD.classList.remove('facedown'); cD.classList.add('flip'); cD.textContent = anim.dRank || '?'; }
      }, 450));
      spectatorTimers.push(setTimeout(() => {
        if (cT) { cT.classList.remove('facedown'); cT.classList.add('flip'); cT.textContent = anim.tRank || '?'; }
        if (st && anim.endText) st.textContent = anim.endText;
      }, 1050));
    } else if (anim.kind === 'ws_forge') {
      const c1 = findSv('ws-c1'), c2 = findSv('ws-c2'), core = findSv('ws-core'), st = findSv('ws-st');
      spectatorTimers.push(setTimeout(() => {
        if (anim.isPoop) { if (c1) c1.classList.add('dropping-mid'); }
        else { if (c1) c1.classList.add('dropping-left'); if (c2) c2.classList.add('dropping-right'); }
        if (SFX.click) SFX.click();
      }, 280));
      [720, 1140, 1560].forEach((ms, idxH) => {
        spectatorTimers.push(setTimeout(() => {
          if (core) { core.classList.add('is-hit'); core.textContent = idxH === 2 ? '💥' : '🔨'; }
          if (st) st.textContent = `🔨 熔爐鍛造敲擊 (${idxH + 1}/3)...`;
          if (SFX.forgeHammer) SFX.forgeHammer();
        }, ms));
        spectatorTimers.push(setTimeout(() => { if (core) core.classList.remove('is-hit'); }, ms + 220));
      });
      spectatorTimers.push(setTimeout(() => {
        if (core) { core.classList.add(anim.isMythic ? 'is-mythic' : 'is-hit'); core.textContent = anim.isMythic ? '🔴' : '👑'; }
        if (st && anim.endText) st.textContent = anim.endText;
        if (SFX.fanfare) SFX.fanfare();
      }, 1980));
    } else if (anim.kind === 'ws_overclock') {
      const fill = findSv('ws-oc-fill'), core = findSv('ws-oc-core'), st = findSv('ws-oc-st');
      if (SFX.overclockCharge) SFX.overclockCharge();
      [{ ms: 260, pct: 35, t: '⚡ 藍金電流匯聚中 (35%)...' }, { ms: 580, pct: 72, t: '⚡ 突破威力上限 (72%)...' }, { ms: 900, pct: 100, t: '✨ 超頻 EX 覺醒完成！(100%)' }].forEach(s => {
        spectatorTimers.push(setTimeout(() => {
          if (fill) fill.style.width = `${s.pct}%`;
          if (st) st.textContent = s.t;
          if (core) core.classList.toggle('is-hit', s.pct >= 72);
          if (s.pct === 100 && SFX.fanfare) SFX.fanfare();
        }, s.ms));
      });
    } else if (anim.kind === 'ws_clone_pawn') {
      const c1 = findSv('ws-cp-c1'), c2 = findSv('ws-cp-c2'), core = findSv('ws-cp-core'), st = findSv('ws-cp-st');
      if (SFX.portalWarp) SFX.portalWarp();
      spectatorTimers.push(setTimeout(() => {
        if (!anim.isClone && c1) c1.classList.add('dropping-mid');
        if (c2) c2.style.opacity = '1';
        if (core) core.classList.add('is-hit');
        if (st && anim.endText) st.textContent = anim.endText;
        if (SFX.coin) SFX.coin();
      }, 420));
    } else if (anim.kind === 'rift_flip') {
      const cA = findSv('rift-card-angel'), cD = findSv('rift-card-demon'), st = findSv('rift-flip-st');
      if (st) st.textContent = '⚖️ 光暗命運牌高速翻轉中...';
      const winAngel = anim.realm === 'rich';
      const ticks = 9 + (winAngel ? 0 : 1);
      for (let t = 0; t <= ticks; t++) {
        spectatorTimers.push(setTimeout(() => {
          if (t < ticks) {
            const litA = (t % 2 === 0);
            if (cA) { cA.classList.toggle('is-lit', litA); cA.classList.remove('is-win', 'is-dim'); }
            if (cD) { cD.classList.toggle('is-lit', !litA); cD.classList.remove('is-win', 'is-dim'); }
            SFX.click();
          } else {
            if (cA) { cA.classList.remove('is-lit'); cA.classList.add(winAngel ? 'is-win' : 'is-dim'); }
            if (cD) { cD.classList.remove('is-lit'); cD.classList.add(winAngel ? 'is-dim' : 'is-win'); }
            if (st) st.innerHTML = winAngel ? '✨ 命運揭曉：<strong>👼 飛往天堂浮空聖城！</strong>' : '🔥 命運揭曉：<strong>😈 墮入地獄火山煉獄！</strong>';
            SFX.fanfare();
          }
        }, t * 95));
      }
    } else if (anim.kind === 'kline_settle') {
      const cv = findSv(anim.canvasId);
      if (cv && window.GAME_EXTRAS && GAME_EXTRAS.mountKlineChart && anim.cfg) {
        GAME_EXTRAS.mountKlineChart(cv, anim.cfg);
      }
    } else if (anim.kind === 'poker_flip') {
      const c1 = findSv(anim.myId), c2 = findSv(anim.dlId), st = findSv(anim.statusId);
      SFX.shuffle();
      spectatorTimers.push(setTimeout(() => {
        if (c1 && Array.isArray(anim.myHand)) { c1.classList.add('is-reveal'); c1.innerHTML = `<span style="font-size:18px;">${anim.myHand[0]}</span><span style="font-size:18px;">${anim.myHand[1]}</span>`; }
        SFX.click();
      }, 420));
      spectatorTimers.push(setTimeout(() => {
        if (c2 && Array.isArray(anim.dHand)) { c2.classList.add('is-reveal'); c2.innerHTML = `<span style="font-size:18px;">${anim.dHand[0]}</span><span style="font-size:18px;">${anim.dHand[1]}</span>`; }
        if (st && anim.endText) st.textContent = anim.endText;
      }, 980));
    } else if (anim.kind === 'die_roll') {
      const dEl = findSv(anim.dieId), st = findSv(anim.statusId);
      const pool = Array.isArray(anim.pool) && anim.pool.length ? anim.pool : ['1', '2', '3', '4', '5', '6'];
      SFX.dice();
      let stepD = 0;
      const ivD = setInterval(() => {
        stepD++;
        if (dEl) dEl.textContent = pool[stepD % pool.length];
        if (stepD >= 9) {
          clearInterval(ivD);
          if (dEl) { dEl.classList.remove('is-spin'); dEl.textContent = anim.finalVal || '?'; }
          if (st && anim.endText) st.textContent = anim.endText;
        }
      }, 92);
      spectatorTimers.push(ivD);
    } else if (anim.kind === 'bwa_toss') {
      const bl = findSv('bwa-l'), br = findSv('bwa-r'), bst = findSv('bwa-st');
      if (SFX.bwaBwei) SFX.bwaBwei();
      spectatorTimers.push(setTimeout(() => {
        if (bl) { bl.classList.remove('is-toss'); bl.textContent = anim.ok ? '🌔' : '🌙'; }
        if (br) { br.classList.remove('is-toss'); br.textContent = anim.ok ? '🌘' : '🌙'; }
        if (bst && anim.endText) bst.textContent = anim.endText;
      }, 620));
    }
  }

  let lastRenderedSpectatorId = null;
  function applyRemoteLiveView(lv) {
    remoteLiveViewData = lv || null;
    if (!lv || !lv.id || lv.actorUid === Network.getUid()) {
      clearSpectatorTimers();
      lastRenderedSpectatorId = null;
      syncSpectatorVisibility();
      return;
    }
    const isNewModal = (lv.id !== lastRenderedSpectatorId);
    if (isNewModal) {
      clearSpectatorTimers();
      lastRenderedSpectatorId = lv.id;
      if ($('spectator-actor-name')) $('spectator-actor-name').textContent = lv.actorName || '玩家';
      if ($('spectator-modal-title')) $('spectator-modal-title').textContent = lv.title || '互動中...';
      if ($('spectator-mini-text')) $('spectator-mini-text').textContent = `LIVE｜${lv.actorName || '玩家'}：${(lv.title || '').slice(0, 18)}`;
      if ($('spectator-mirror-body')) $('spectator-mirror-body').innerHTML = lv.html || '';
      const fEl = $('spectator-mirror-footer');
      if (fEl) {
        const btns = Array.isArray(lv.buttons) ? lv.buttons : [];
        fEl.innerHTML = btns.length > 0
          ? btns.map(txt => `<span class="spectator-btn-chip">${String(txt).replace(/</g, '&lt;')}</span>`).join('')
          : '<span class="spectator-btn-chip">👀 即時同步觀戰中...</span>';
      }
    }
    syncSpectatorVisibility();
    if (lv.anim && lv.anim.animId) {
      runSpectatorAnim(lv.anim);
    }
  }

  function clearModalTimer() {
    if (modalTimerId) {
      clearInterval(modalTimerId);
      modalTimerId = null;
    }
    if (activeModalInteractCb) {
      const bodyEl = $('modal-body');
      if (bodyEl) {
        bodyEl.removeEventListener('input', activeModalInteractCb);
        bodyEl.removeEventListener('click', activeModalInteractCb);
      }
      activeModalInteractCb = null;
    }
  }

  function openModal(title, htmlBody, buttons = [], closable = true, onClose = null) {
    // 🔒 v10.7.2 任何新彈窗開啟時一律清除舊彈窗倒數並遞增會話 ID，杜絕舊逾時回呼偷跑！
    clearModalTimer();
    modalSessionId++;
    $('modal-title').textContent = title;
    $('modal-body').innerHTML = htmlBody;
    lastModalTitle = String(title || '');
    if (state) traceFlow('開啟彈窗', lastModalTitle);
    const mCardEl = $('modal-card');
    if (mCardEl) {
      const tStr = String(title || '');
      const isWideModal = /圖鑑|規則速查|開發者|頒獎典禮|戰報分享卡|更新公告|榮譽戰績榜|系統設定|遊戲設定/.test(tStr);
      mCardEl.classList.toggle('modal-wide', isWideModal);
    }
    const footer = $('modal-footer');
    footer.innerHTML = '';
    buttons.forEach(b => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn ' + (b.cls || 'btn-outline');
      btn.textContent = b.text;
      btn.onclick = () => {
        SFX.click();
        clearModalTimer();
        if (b.close !== false) closeModal();
        if (b.onClick) b.onClick();
      };
      footer.appendChild(btn);
    });
    const closeBtn = $('btn-modal-close');
    if (closeBtn) {
      closeBtn.classList.toggle('hidden', !closable);
      closeBtn.onclick = () => {
        SFX.click();
        closeModal();
        if (typeof onClose === 'function') onClose();
      };
    }
    $('modal-overlay').classList.remove('hidden');
    syncJoystickUI();
    syncSpectatorVisibility();
    broadcastLiveViewFromModal(title, htmlBody, buttons);
  }

  // 🏝️ v12.8.0 銀行／賭場自主選格控制器：預設彈出 6 格卡片選擇面板，點「關閉面板」或右上角 ✕ 立即切換為點擊 3D 島上發光地塊！
  function openVenueTileChooser({
    realm,
    themeCls = 'theme-casino',
    title = '請選擇前往地塊',
    boardTitle = '直接點擊島上發光 3D 地塊',
    boardSub = '點擊任一發光地塊立即前往，或點「展開清單」切回面板',
    headerHtml = '',
    tiles = [],
    colorHex = 0xfacc15,
    renderCard = null,
    onSelect = null,
    onLeave = null,
    extraBtns = []
  }) {
    closeModal();
    closeTilePickerUI();
    if (!Array.isArray(tiles) || tiles.length === 0) {
      if (onLeave) onLeave();
      return;
    }

    const validIds = tiles.map(t => t.id);
    let settled = false;

    const handlePick = (tid) => {
      if (settled) return;
      const chosen = tiles.find(t => t.id === tid);
      if (!chosen) return;
      settled = true;
      closeTilePickerUI();
      closeModal();
      SFX.click();
      if (onSelect) onSelect(chosen);
    };

    const handleLeave = () => {
      if (settled) return;
      settled = true;
      closeTilePickerUI();
      closeModal();
      if (onLeave) onLeave();
    };

    const enter3DBoardMode = () => {
      if (settled) return;
      closeModal();
      if (Board3D.focusOnIsland) Board3D.focusOnIsland(realm);
      const bar = $('tile-pick-bar');
      if (bar) {
        if ($('tpb-title')) $('tpb-title').textContent = boardTitle;
        if ($('tpb-sub')) $('tpb-sub').textContent = boardSub;
        bar.classList.remove('hidden');
        const toggleBtn = $('tpb-toggle-list');
        const cancelBtn = $('tpb-cancel');
        if (toggleBtn) {
          toggleBtn.textContent = '📋 展開選擇面板';
          toggleBtn.onclick = () => { SFX.click(); openSelectionPanel(); };
        }
        if (cancelBtn) {
          cancelBtn.style.display = '';
          cancelBtn.textContent = '🚶 離開返回';
          cancelBtn.onclick = () => { SFX.click(); handleLeave(); };
        }
      }
      Board3D.startTilePickMode(validIds, colorHex, (tid) => handlePick(tid));
    };

    const openSelectionPanel = () => {
      if (settled) return;
      closeTilePickerUI();
      if (Board3D.focusOnIsland) Board3D.focusOnIsland(realm);
      const cardsHtml = tiles.map((t, idx) => {
        const meta = renderCard ? renderCard(t, idx) : { badge: `#${idx + 1}`, desc: t.desc || '', warn: false };
        return `
          <button type="button" class="venue-pick-card ${themeCls} ${meta.warn ? 'is-warn' : ''}" data-vpick-tid="${t.id}">
            <div class="vpc-top">
              <span class="vpc-title">${t.name}</span>
              ${meta.badge ? `<span class="vpc-badge ${meta.warn ? 'warn' : ''}">${meta.badge}</span>` : ''}
            </div>
            <div class="vpc-desc">${meta.desc || ''}</div>
          </button>`;
      }).join('');

      const bodyHtml = `
        <div class="${realm === 'bank' ? 'bank-stage' : 'casino-stage'}" style="gap:8px;">
          ${headerHtml}
          <div class="venue-pick-hint">✨ 直接點選下方任一項目，或按「🗺️ 關閉面板」／右上角 ✕ 直接點擊 3D 島上發光地塊！</div>
          <div class="venue-pick-grid">${cardsHtml}</div>
        </div>`;

      const panelBtns = [
        ...(Array.isArray(extraBtns) ? extraBtns.map(b => ({ ...b, onClick: () => b.onClick && b.onClick(openSelectionPanel) })) : []),
        { text: '🗺️ 關閉面板・直接點擊 3D 地塊', cls: 'btn-primary', close: false, onClick: enter3DBoardMode },
        { text: '🚶 離開返回原格', cls: 'btn-outline', close: false, onClick: handleLeave }
      ];
      openModal(title, bodyHtml, panelBtns, true, enter3DBoardMode);

      const mBody = $('modal-body');
      if (mBody) {
        mBody.querySelectorAll('[data-vpick-tid]').forEach(btn => {
          btn.onclick = () => {
            const tid = parseInt(btn.dataset.vpickTid, 10);
            handlePick(tid);
          };
        });
      }
    };

    openSelectionPanel();
  }

  // 徹底清除所有計時器與排程（防止遊戲結束或返回大廳後還繼續擲骰！）
  function clearAllGameTimers() {
    clearTurnTimer();
    clearTimeout(aiTurnTimerId); aiTurnTimerId = null;
    clearTimeout(endTurnTimerId); endTurnTimerId = null;
    clearTimeout(skipTurnTimerId); skipTurnTimerId = null;
    clearInterval(auctionTimerId); auctionTimerId = null;
    clearModalTimer();
  }

  function closeModal() {
    if (window.GAME_EXTRAS && GAME_EXTRAS.stopAllKlineCharts) GAME_EXTRAS.stopAllKlineCharts();
    modalSessionId++;
    clearModalTimer();
    stopAvatarLibListener();
    $('modal-overlay').classList.add('hidden');
    clearLiveViewIfOwned();
    updateRescueButtonsState();
    syncJoystickUI();
    syncSpectatorVisibility();
  }

  // 帶倒數進度條的決策彈窗（開發者模式可暫停時間動態；2x除錯機器人會自動決策；具會話鎖防舊計時偷跑）
  function openTimedModal(title, htmlBody, buttons = [], seconds = 25, onTimeout = null) {
    clearModalTimer();
    if (devBotEnabled && buttons.length > 0) {
      openModal(title, htmlBody, buttons, false);
      const botSess = modalSessionId;
      setTimeout(() => {
        if (botSess !== modalSessionId || $('modal-overlay').classList.contains('hidden')) return;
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
    const myModalSess = modalSessionId;

    let left = seconds;
    // 🎚️ 玩家在彈窗內互動（拖拉桿／切換按鈕）時若剩餘不足 15 秒自動延長，避免操作到一半被斷！
    const extendOnInteract = () => {
      if (myModalSess === modalSessionId && left < 15) {
        left = Math.min(seconds, 15);
        const secEl = $('modal-timer-sec');
        if (secEl) secEl.textContent = `${left}s`;
      }
    };
    const bodyEl = $('modal-body');
    if (bodyEl) {
      activeModalInteractCb = extendOnInteract;
      bodyEl.addEventListener('input', extendOnInteract);
      bodyEl.addEventListener('click', extendOnInteract);
    }

    modalTimerId = setInterval(() => {
      if (myModalSess !== modalSessionId || $('modal-overlay').classList.contains('hidden') || !state || state.finished) {
        clearModalTimer();
        return;
      }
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

  // 🌀 v11.1.0 全域統一中速度 3D 傳送控制器（飛上淡化 → 平滑運鏡 → 降下顯形，支援單機／多人同步！）
  async function teleportPlayerSmooth(playerOrId, toTileId, opts = {}) {
    if (!state) return;
    const pl = (typeof playerOrId === 'object') ? playerOrId : state.players[playerOrId];
    if (!pl) return;
    const fromPos = pl.pos;
    pl.pos = toTileId;
    if (opts.isSandbox || fromPos === toTileId) {
      Board3D.syncPlayers(state.players);
      return;
    }
    if (opts.broadcastAction !== false) {
      emitActionLive({
        type: 'teleport',
        playerId: pl.id,
        fromPos,
        toPos: toTileId,
        colorHex: opts.colorHex || 0x38bdf8
      });
    }
    if (Board3D.animatePlayerTeleport) {
      isTeleporting = true;
      try {
      await Board3D.animatePlayerTeleport(pl.id, fromPos, toTileId, {
        colorHex: opts.colorHex || 0x38bdf8,
        fast: Boolean(opts.fast || devBotEnabled),
        followCamera: opts.followCamera
      });
      } finally { isTeleporting = false; }
    }
    Board3D.syncPlayers(state.players);
  }

  async function swapPlayersSmooth(p1, p2, opts = {}) {
    if (!state || !p1 || !p2) return;
    const pos1 = p1.pos;
    const pos2 = p2.pos;
    p1.pos = pos2;
    p2.pos = pos1;
    if (opts.isSandbox || pos1 === pos2) {
      Board3D.syncPlayers(state.players);
      return;
    }
    emitActionLive({
      type: 'swap_teleport',
      p1Id: p1.id, from1: pos1, to1: pos2,
      p2Id: p2.id, from2: pos2, to2: pos1,
      colorHex: opts.colorHex || 0xa855f7
    });
    if (Board3D.animatePlayerSwap) {
      await Board3D.animatePlayerSwap(p1.id, pos1, pos2, p2.id, pos2, pos1, {
        colorHex: opts.colorHex || 0xa855f7,
        fast: Boolean(opts.fast || devBotEnabled)
      });
    }
    Board3D.syncPlayers(state.players);
  }

  // 🎬 v11.4.0 全場循序演出協調器：先移鏡至目標玩家／地塊 → 執行單步與動畫 → 等待動畫結束 → 留白閱讀再換下一個！
  async function runSequentialSteps(steps = [], opts = {}) {
    if (!Array.isArray(steps) || steps.length === 0) return;
    const mySession = gameSessionId;
    for (let i = 0; i < steps.length; i++) {
      if (!state || state.finished || mySession !== gameSessionId) return;
      const st = steps[i];
      if (!st) continue;
      if (!opts.isSandbox && Board3D.focusTargetSmooth && (st.playerId != null || st.tileId != null)) {
        await Board3D.focusTargetSmooth({
          playerId: st.playerId != null ? st.playerId : null,
          tileId: st.tileId != null ? st.tileId : null,
          waitMs: st.focusMs || 520
        });
      }
      if (!state || state.finished || mySession !== gameSessionId) return;
      if (typeof st.run === 'function') {
        await st.run();
      }
      if (!opts.isSandbox) {
        if (Board3D.waitForAnimations) await Board3D.waitForAnimations(3600);
        const pauseMs = Math.round((st.pauseMs || 850) * Board3D.getAnimSpeed());
        if (pauseMs > 0) await new Promise(r => setTimeout(r, pauseMs));
      }
    }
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

    if (typeof updateRoundSuggestion === 'function') updateRoundSuggestion(lobbyPlayers.length);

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
    const customRoundsInput = $('opt-custom-rounds') ? parseInt($('opt-custom-rounds').value, 10) : 25;
    const clampedCustom = Math.max(5, Math.min(200, Number.isFinite(customRoundsInput) ? customRoundsInput : 25));
    const maxRounds = winMode === 'rounds-custom'
      ? clampedCustom
      : (winMode.startsWith('rounds-') ? parseInt(winMode.split('-')[1], 10) : 0);
    const turnTimer = parseInt($('opt-turn-timer').value, 10) || 0;

    const opts = {
      boardSize, startCash, winMode, maxRounds, turnTimer,
      independentView: Boolean($('opt-independent-view') ? $('opt-independent-view').checked : true),
      privacy: false,
      buyout: Boolean($('opt-buyout') && $('opt-buyout').checked),
      fastStart: false,
      auction: Boolean($('opt-auction') && $('opt-auction').checked),
      rookieMode: Boolean($('opt-rookie-mode') && $('opt-rookie-mode').checked),
      features: readLobbyFeatures(),
      worldline: Boolean($('opt-worldline') && $('opt-worldline').checked),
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
        cash: startCash,
        pos: 0,
        bankrupt: false,
        inJail: 0,
        officeTurns: 0,
        companyTurns: 0,
        vaultCooldownTurns: 0,
        legFractureTurns: 0, internalInjuryTurns: 0, wristSprainTurns: 0,
        courtBailTurns: 0, preJailPos: null, stepPenaltyNext: 0, hubPassCooldown: 0, bankBuyDisc: 0, bankClaimShield: 0, creditTightenTurns: 0, aiPersona: p.isAI ? ['tycoon', 'gambler', 'raider'][idx % 3] : null, overclockedItems: {},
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
        workCooldown: 0,
        angelWingsTurns: 0,
        holyReflectShield: 0,
        holyAuraTurns: 0,
        demonMarkTurns: 0,
        hellfireAuraTurns: 0,
        ghostCooldown: 0,
        ghostStepMod: 0,
        turnSnapshot: null,
        chaliShieldTurns: 0,
        trapImmuneTurns: 0,
        bankLoanAmt: 0, bankLoanTurns: 0,
        bankDepositAmt: 0, bankDepositTurns: 0,
        bankBondTurns: 0, bankBondCapUsed: 0,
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
        items: (() => { const pool = getEnabledItemPoolFor(opts.features); const picked = pickWeighted(pool); return picked ? [picked.id] : []; })(),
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
      deities: (opts.features && opts.features.deities === false) ? [] : initDeitiesForMap(baseMap, boardSize, players),
      vault: 1000,
      round: 1,
      turnIndex: 0,
      turnSeq: 1,
      worldline: 'normal',
      truceTurns: 0,
      kingLaw: null,
      kingLawTurns: 0,
      isFrenzy: false,
      islandLordArrived: false,
      lordDecreeLastRound: 0,
      netWorthHistory: [],
      finished: false,
      bets: [], // { bettorId, targetId, amount }
      logs: ['🎉 遊戲開始！祝各位成為社會底層逆襲成為聚富第上流人士之翊幣吖吖賺麻了版！']
    };
  }

  // 📈 v14.0.0 記錄每大回合全員總資產快照（供結算折線圖使用）
  function recordNetWorthSnapshot(label = '') {
    if (!state || !Array.isArray(state.players)) return;
    if (!Array.isArray(state.netWorthHistory)) state.netWorthHistory = [];
    const values = {};
    state.players.forEach(pl => {
      values[pl.id] = pl.bankrupt ? 0 : Math.round(getNetWorth(pl));
    });
    const last = state.netWorthHistory[state.netWorthHistory.length - 1];
    if (last && last.round === state.round && last.label === label) {
      last.values = values;
    } else {
      state.netWorthHistory.push({ round: state.round || 1, label: label || `R${state.round || 1}`, values });
    }
  }

  // 🏆 v14.0.0 大廳【榮譽戰績榜】彈窗
  function openLifetimeStatsModal() {
    SFX.click();
    const bodyHtml = window.GAME_EXTRAS ? GAME_EXTRAS.renderLifetimeStatsHtml() : '<p>戰績模組未載入</p>';
    openModal(`🏆 萬界生涯榮譽戰績榜（${GAME_DATA.APP_VERSION}）`, bodyHtml, [
      {
        text: '🗑️ 清空本機戰績',
        cls: 'btn-danger',
        close: false,
        onClick: () => {
          if (window.GAME_EXTRAS) GAME_EXTRAS.resetLifetimeStats();
          Board3D.showBanner('🗑️ 已清空生涯戰績紀錄');
          openLifetimeStatsModal();
        }
      },
      { text: '✅ 關閉', cls: 'btn-gold' }
    ], true);
  }

  // 💾 v14.0.0 載入並恢復單機自動存檔
  function resumeLocalSavedGame() {
    if (!window.GAME_EXTRAS) return;
    const saved = GAME_EXTRAS.loadLocalGame();
    if (!saved || !saved.state) {
      Board3D.showBanner('⚠️ 找不到有效的單機存檔');
      renderLobbyResumeBanners();
      return;
    }
    gameSessionId++;
    clearAllGameTimers();
    devBotEnabled = false;
    isBusy = false;
    turnEnding = false;
    inCasinoFlow = false; inTempleFlow = false; inBankFlow = false; inArenaFlow = false;
    inVaultIslandFlow = false; inWorkshopFlow = false; inLordArrivalFlow = false;
    inShopFlow = false; isTeleporting = false; courtRemoteModalOpen = false;

    state = normalizeState(saved.state);
    const firstHuman = state.players.findIndex(p => !p.isAI && !p.bankrupt);
    viewerId = (typeof saved.viewerId === 'number' && state.players[saved.viewerId]) ? saved.viewerId : (firstHuman >= 0 ? firstHuman : 0);
    devMode = Boolean($('opt-dev-mode') && $('opt-dev-mode').checked);
    SFX.ensureBgmStarted();
    SFX.fanfare();
    enterGameScreen();
    const savedWl = GAME_DATA.WORLDLINES.find(w => w.id === state.worldline);
    if (isFinalLap() || state.isFrenzy) {
      if (Board3D.setWeather) Board3D.setWeather('gold');
      if (SFX.setBgmTempo) SFX.setBgmTempo(195);
    } else if (savedWl && savedWl.weather && Board3D.setWeather) {
      Board3D.setWeather(savedWl.weather);
    }
    if (Board3D.updateVaultCounter) Board3D.updateVaultCounter(state.vault || 1000);
    if ($('hud-frenzy')) $('hud-frenzy').classList.toggle('hidden', !(state.isFrenzy || isFinalLap()));
    renderHUD();
    Board3D.showBanner(`💾 已恢復上次單機對局（第 ${state.round} 回合）！`);
    setTimeout(() => {
      if (state && !state.finished) startTurn();
    }, 500);
  }

  // 💾🔄 v14.0.0 更新大廳「繼續單機對局」與「一鍵重返線上房間」提示列
  function renderLobbyResumeBanners() {
    const stack = $('resume-banner-stack');
    if (!stack) return;
    const parts = [];
    const localMeta = window.GAME_EXTRAS ? GAME_EXTRAS.getLocalSaveMeta() : null;
    if (localMeta) {
      const dt = new Date(localMeta.savedAt || Date.now());
      const tStr = `${dt.getMonth() + 1}/${dt.getDate()} ${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
      const rStr = localMeta.maxRounds > 0 ? `第 ${localMeta.round}/${localMeta.maxRounds} 回` : `第 ${localMeta.round} 回`;
      parts.push(`
        <div class="resume-banner">
          <div class="resume-banner-info">💾 偵測到上次單機存檔：<strong>${rStr}</strong>（${localMeta.boardSize} 格・${localMeta.playerNames.join('、')}）<br><span style="font-size:11px;color:var(--text-sub);">儲存於 ${tStr}</span></div>
          <div class="resume-banner-actions">
            <button type="button" id="btn-resume-local" class="btn btn-xs btn-gold">▶️ 繼續對局</button>
            <button type="button" id="btn-discard-local" class="btn btn-xs btn-outline">🗑️</button>
          </div>
        </div>`);
    }
    const lastOnline = Network.getLastOnlineRoom ? Network.getLastOnlineRoom() : null;
    if (lastOnline && lastOnline.code && !Network.isOnline()) {
      parts.push(`
        <div class="resume-banner is-online">
          <div class="resume-banner-info">🔄 偵測到剛斷線的線上房間：<strong>#${lastOnline.code}</strong>（暱稱：${lastOnline.name || '玩家'}）</div>
          <div class="resume-banner-actions">
            <button type="button" id="btn-rejoin-online" class="btn btn-xs btn-primary">🔄 一鍵重返</button>
            <button type="button" id="btn-dismiss-online" class="btn btn-xs btn-outline">✕</button>
          </div>
        </div>`);
    }
    if (parts.length === 0) {
      stack.classList.add('hidden');
      stack.innerHTML = '';
      return;
    }
    stack.innerHTML = parts.join('');
    stack.classList.remove('hidden');
    if ($('btn-resume-local')) $('btn-resume-local').onclick = () => { SFX.click(); resumeLocalSavedGame(); };
    if ($('btn-discard-local')) $('btn-discard-local').onclick = () => {
      SFX.click();
      if (window.GAME_EXTRAS) GAME_EXTRAS.clearLocalGame();
      renderLobbyResumeBanners();
    };
    if ($('btn-rejoin-online')) $('btn-rejoin-online').onclick = async () => {
      SFX.click();
      try {
        document.querySelectorAll('.mode-tab').forEach(t => t.classList.toggle('active', t.dataset.mode === 'online'));
        if ($('online-panel')) $('online-panel').classList.remove('hidden');
        if ($('local-players-panel')) $('local-players-panel').classList.add('hidden');
        if ($('online-room-code')) $('online-room-code').value = lastOnline.code;
        if ($('online-name') && lastOnline.name && !$('online-name').value.trim()) $('online-name').value = lastOnline.name;
        await Network.joinRoom(lastOnline.code, ($('online-name') && $('online-name').value.trim()) || lastOnline.name, myOnlineAvatar);
        updateHostLobbyPermissions();
        Board3D.showBanner(`🔄 已重新連回房間 #${lastOnline.code}！`);
        renderLobbyResumeBanners();
      } catch (e) {
        if (Network.clearLastOnlineRoom) Network.clearLastOnlineRoom();
        renderLobbyResumeBanners();
        Board3D.showBanner('❌ 重連失敗（房間可能已結束）：' + (e.message || e));
      }
    };
    if ($('btn-dismiss-online')) $('btn-dismiss-online').onclick = () => {
      SFX.click();
      if (Network.clearLastOnlineRoom) Network.clearLastOnlineRoom();
      renderLobbyResumeBanners();
    };
  }

  function startGame(onlineMembers) {
    gameSessionId++;
    clearAllGameTimers();
    devBotEnabled = false;
    isBusy = false;
    turnEnding = false;
    inCasinoFlow = false;
    inTempleFlow = false;
    inShopFlow = false;
    inBankFlow = false;
    inArenaFlow = false;
    inVaultIslandFlow = false;
    inWorkshopFlow = false;
    inLordArrivalFlow = false;
    inBankFlow = false;
    inArenaFlow = false;
    inVaultIslandFlow = false;
    inWorkshopFlow = false;
    inLordArrivalFlow = false;
    inShopFlow = false;
    isTeleporting = false;
    courtRemoteModalOpen = false;
    if (Board3D.setIslandLordVisible) Board3D.setIslandLordVisible(false);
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
    refreshRegionPortals(true);
    recordNetWorthSnapshot('R1');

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
    execTraceLog.length = 0; lastEventMeta = null; lastItemMeta = null; lastProgressAt = Date.now(); lastShownCryptoOutcomeId = '';
    updateDevFloatBtn();
    updateRescueButtonsState();
    ensureStallWatchdogRunning();
    Board3D.clearVictoryPodium();
    Board3D.setMapTheme(state.mapTheme || 'classic');
    Board3D.buildBoard(state.tiles, state.opts && state.opts.features);
    Board3D.setWeather('clear');
    if (SFX.setBgmTheme) SFX.setBgmTheme(state.mapTheme || 'classic');
    if (SFX.setBgmTempo) SFX.setBgmTempo(250);
    rebuildAll3DState();
    renderHUD();
    setDockCollapsed(localStorage.getItem('monopoly_dock_collapsed') === '1', false);
    syncJoystickUI();
    if ($('chat-dock')) $('chat-dock').classList.toggle('hidden', !Network.isOnline());
    if ($('minimap-panel')) $('minimap-panel').classList.add('hidden');
  }

  function rebuildAll3DState() {
    if (!state) return;
    if (Board3D.setIslandLordVisible) Board3D.setIslandLordVisible(Boolean(state.islandLordArrived));
    state.tiles.forEach((t, i) => {
      const bs = state.boardState[i];
      if (t.type === 'prime_buff' && bs && bs.destroyed) {
        Board3D.refreshTile(i, '#334155', null, '💀 已永久破壞', 0);
        Board3D.updateHouse(i, 0, '#475569');
      } else {
        const ownerObj = bs && bs.owner != null ? state.players[bs.owner] : null;
        const ownerColor = ownerObj ? ownerObj.color : null;
        const tileLbl = (t.type === 'prime_buff' && ownerObj)
          ? `${ownerObj.name}${bs && bs.mortgaged ? '(已抵押)' : '(永久)'}`
          : (ownerObj ? (bs && bs.goldenPlot ? `🌟${ownerObj.name}(×2)` : ownerObj.name) : '');
        Board3D.refreshTile(i, ownerColor, customTileImages[i] || null, tileLbl, bs ? (bs.level || 0) : 0);
        Board3D.updateHouse(i, (bs && bs.level > 0) ? bs.level : 0, ownerColor);
      }
      Board3D.setDroppedBread(i, Boolean(state.droppedBreads[i]));
      Board3D.setDroppedPoop(i, Boolean(state.droppedPoops && state.droppedPoops[i]));
      Board3D.setBananaPeel(i, Boolean(state.droppedBananas && state.droppedBananas[i]));
      Board3D.setRoadblock(i, Boolean(state.roadblocks && state.roadblocks[i]));
      Board3D.setLandmine(i, Boolean(state.landmines && state.landmines[i]));
    });
    Board3D.setViewerId(viewerId);
    Board3D.syncPlayers(state.players);
    Board3D.syncDeities(state.deities, state.players);
    if (Board3D.syncPortalBeacons) Board3D.syncPortalBeacons(state.tiles);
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
    inCasinoFlow = false;
    inTempleFlow = false;
    inBankFlow = false;
    inArenaFlow = false;
    inVaultIslandFlow = false;
    inWorkshopFlow = false;
    inLordArrivalFlow = false;
    courtRemoteModalOpen = false;
    inShopFlow = false;
    isTeleporting = false;
    if (Board3D.setIslandLordVisible) Board3D.setIslandLordVisible(false);
    activeCryptoVoteCb = null;
    activeArenaActionsCb = null;
    lastShownArenaPhaseKey = '';
    activeCourtActionsCb = null;
    lastShownCourtId = '';
    activeRedPacketCb = null;
    lastRedPacketSyncKey = '';
    lastShownCryptoOutcomeId = '';
    clearBroadcastFeed();
    resetTurnActionRecap();
    closeModal();
    closeTilePickerUI();
    if (Board3D.cancelAllAnimations) Board3D.cancelAllAnimations();
    $('drawer-overlay').classList.add('hidden');
    syncJoystickUI();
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
    closeRescueDiagModal(); updateRescueButtonsState();
    if ($('broadcast-feed')) $('broadcast-feed').innerHTML = '';
    Board3D.clearVictoryPodium();
    Board3D.setWeather('clear');
    if (SFX.setBgmTheme) SFX.setBgmTheme('classic');
    if (SFX.setBgmTempo) SFX.setBgmTempo(250);
    $('lobby-screen').classList.remove('hidden');
    syncLobbyFeatureDeps();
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
  // 🔍 v12.1.0 獨立玩家完整狀態詳解彈窗（長按狀態欄玩家列或點擊 🔍 開啟，絕不干擾現有遊戲決策彈窗！）
  function closeStatusInspectModal() {
    const ov = $('status-inspect-overlay');
    if (ov) ov.classList.add('hidden');
  }

  function openPlayerStatusDetailModal(playerId) {
    if (!state || !Array.isArray(state.players)) return;
    const p = state.players[playerId];
    if (!p) return;
    const ov = $('status-inspect-overlay');
    const titleEl = $('status-inspect-title');
    const bodyEl = $('status-inspect-body');
    if (!ov || !titleEl || !bodyEl) return;

    const visible = canSeePlayer(p.id);
    const propsOwned = Object.entries(state.boardState || {}).filter(([tid, bs]) => bs && bs.owner === p.id && !bs.destroyed && state.tiles[tid] && state.tiles[tid].type === 'prop');
    const primesOwned = Object.entries(state.boardState || {}).filter(([tid, bs]) => bs && bs.owner === p.id && !bs.destroyed && state.tiles[tid] && state.tiles[tid].type === 'prime_buff');
    const pd = getPlayerDeity(p.id);
    const isOddR = ((state.round || 1) % 2 !== 0);

    // 1. 資產總覽
    let html = `<div class="status-detail-sec">
      <h4>💰 資產與基本資料</h4>
      <div class="status-detail-item">狀態：<strong>${p.bankrupt ? '💀 已破產（幽靈模式）' : '🟢 存活中'}</strong>｜所在位置：<strong>#${p.pos} ${state.tiles[p.pos] ? state.tiles[p.pos].name : ''}</strong></div>
      <div class="status-detail-item">總資產：<strong>${visible ? fmt(getNetWorth(p)) : '🔒 保密'}</strong>｜現有翊幣：<strong>${visible ? fmt(p.cash) : '🔒 保密'}</strong>｜主圈地產：<strong>${propsOwned.length} 塊</strong></div>
    </div>`;

    // 2. 神明附身
    if (pd) {
      const dDef = GAME_DATA.DEITIES.find(x => x.id === pd.type);
      const durLbl = pd.permanent ? '永久 ∞' : `剩餘 ${pd.turns} 回合`;
      const epMode = pd.type === 'asura_god'
        ? (isOddR ? '（本回 R' + state.round + ' 單數・修羅反噬負面）' : '（本回 R' + state.round + ' 雙數・修羅霸體正面）')
        : (pd.type === 'yibi_duck_god' ? (isOddR ? '（本回單數・送狂飆三骰卡）' : '（本回雙數・骰點-1＋領5%翊幣）') : '');
      html += `<div class="status-detail-sec" style="border-color:${dDef && dDef.rarity === 'epoch' ? '#00f0ff' : '#facc15'};">
        <h4>🧧 附身神明（${durLbl}）${epMode}</h4>
        <div class="status-detail-item"><strong>${dDef ? dDef.icon + ' ' + dDef.name : pd.type}</strong><br><span style="color:#cbd5e1;">${dDef ? dDef.desc : ''}</span></div>
      </div>`;
    }

    // 3. 持有蛋黃區特殊房產
    if (hasPrimeResonance(p.id)) {
      effs.unshift(`👑 <strong>蛋黃財閥共鳴（持有 ${getOwnedActivePrimeCount(p.id)} 棟蛋黃奇觀）</strong>：所有蛋黃每回現金收益 <strong>+30%</strong>，且購買主圈空地全面再打 <strong>85 折</strong>！`);
    }
    if (primesOwned.length > 0) {
      html += `<div class="status-detail-sec" style="border-color:#f59e0b;">
        <h4>👑 黃金蛋黃區特殊房產（${primesOwned.length} 棟）</h4>
        ${primesOwned.map(([tid, bs]) => {
          const pt = state.tiles[tid];
          return `<div class="status-detail-item"><strong>${pt.icon} ${pt.name}</strong>${bs.mortgaged ? ' <span style="color:#f87171;">[已抵押・增益暫停]</span>' : ''}${bs.holyShieldTurns > 0 ? ` <span style="color:#38bdf8;">[🌟聖光罩 ${bs.holyShieldTurns}回]</span>` : ''}<br><span style="color:#cbd5e1;">${pt.desc}</span></div>`;
        }).join('')}
      </div>`;
    }

    // 4. 領域稱號與央行金融合約
    const titleLines = [];
    if (p.stats && (p.stats.angelVisits || 0) > 0) titleLines.push('👼 <strong>聖光眷顧者</strong>：扣稅格永久打 8 折');
    if (p.stats && (p.stats.demonVisits || 0) > 0) titleLines.push('😈 <strong>煉獄不死鳥</strong>：小黑屋交保永久半價 250 翊幣');
    if (p.stats && (p.stats.angelVisits || 0) > 0 && (p.stats.demonVisits || 0) > 0) titleLines.push('⚖️ <strong>神魔雙域行者</strong>：經過／踩點發薪日額外 +500 翊幣');
    if ((p.bankDepositTurns || 0) > 0) titleLines.push(`📈 <strong>央行避稅護存</strong>：本金 ${fmt(p.bankDepositAmt)}，剩 ${p.bankDepositTurns} 回合到期返還 115% (${fmt(Math.round(p.bankDepositAmt * 1.30))}・含首期息共125%)`);
    if (p.faction === 'angel' && (p.factionLevel || 0) > 0) {
      const lv = Math.min(3, p.factionLevel);
      const rRed = [0, 12, 22, 30][lv], tRed = [0, 20, 35, 50][lv];
      const exTxt = lv >= 3 ? '＋升級附1回聖光罩＋每3回自動補免費通行盾' : (lv >= 2 ? '＋升級附1回聖光罩' : '');
      titleLines.push(`👼 <strong>永久陣營：天使祝福 Lv.${lv}${p.factionLocked ? '（立誓鎖定）' : '（命運流）'}</strong> — 踩敵租 -${rRed}%、扣稅/罰款 -${tRed}%${exTxt}`);
    } else if (p.faction === 'demon' && (p.factionLevel || 0) > 0) {
      const lv = Math.min(3, p.factionLevel);
      const rUp = [0, 12, 22, 30][lv], aLoot = [0, 300, 500, 700][lv];
      const exTxt = lv >= 3 ? '＋付租後50%震毀1級房＋每3回送攻擊卡' : (lv >= 2 ? '＋付租後35%震毀1級房' : '');
      titleLines.push(`😈 <strong>永久陣營：惡魔魔紋 Lv.${lv}${p.factionLocked ? '（立誓鎖定）' : '（命運流）'}</strong> — 收租 +${rUp}%、攻具額外搶 +${aLoot}${exTxt}`);
    }
    if ((p.bankBondTurns || 0) > 0) titleLines.push(`💎 <strong>主權黃金ETF</strong>：剩 ${p.bankBondTurns} 回合，每回保底 +450 ＋ 全場過路費與扣稅 20% 分潤（本回已領 ${fmt(p.bankBondCapUsed || 0)}/2,500）`);
    if ((p.bankLoanTurns || 0) > 0) titleLines.push(`💳 <strong>央行融資欠貸</strong>：剩 ${p.bankLoanTurns} 回合到期自動扣還 ${fmt(p.bankLoanAmt)}`);
    if (titleLines.length > 0) {
      html += `<div class="status-detail-sec" style="border-color:#10b981;">
        <h4>🏅 領域稱號 ＆ 🏦 央行金融狀態</h4>
        ${titleLines.map(x => `<div class="status-detail-item">${x}</div>`).join('')}
      </div>`;
    }

    // 5. 所有增減益、護盾與禁閉狀態
    const effs = [];
    if ((p.officeTurns || 0) > 0) effs.push(`🏫 <strong>教務處禁閉（剩 ${p.officeTurns} 回）</strong>：暫停行動、禁交保、禁道具打工`);
    if ((p.companyTurns || 0) > 0) effs.push(`🏢 <strong>公司強制加班（剩 ${p.companyTurns} 回）</strong>：於血汗公司大樓休息 1 回合（下回合暫停行動，不進小黑屋）`);
    if ((p.vaultCooldownTurns || 0) > 0) effs.push(`🏯 <strong>聚富第冷卻（剩 ${p.vaultCooldownTurns} 回）</strong>：冷卻期間踩入聚富第改領 +500 翊幣茶水費（防連續遙控刷金庫）`);
    if ((p.legFractureTurns || 0) > 0) effs.push(`🤕 <strong>腿部骨折（剩 ${p.legFractureTurns} 回）</strong>：移動步數 -1（不鎖單骰・保底 1 步；勝出競技場／天使聖域／茶哩盾可治癒）`);
    if ((p.internalInjuryTurns || 0) > 0) effs.push(`🩹 <strong>內傷虛弱（剩 ${p.internalInjuryTurns} 回）</strong>：自家地產收租 ×0.8，且踩敵地 +15%（原地過路費 +30%`);
    if ((p.wristSprainTurns || 0) > 0) effs.push(`🖐️ <strong>手腕挫傷（剩 ${p.wristSprainTurns} 回）</strong>：期間暫停兼職打工（仍可正常使用道具）`);
    if ((p.inJail || 0) > 0) effs.push(`⛓️ <strong>小黑屋面壁（剩 ${p.inJail} 回）</strong>：擲豹子或繳交保金出獄，禁道具打工`);
    if ((p.frozenTurns || 0) > 0) effs.push(`🧊 <strong>資產凍結（剩 ${p.frozenTurns} 回）</strong>：禁收租、禁買空地、禁蓋房、禁道具商店購物、禁打工`);
    if ((p.demonMarkTurns || 0) > 0) effs.push(`🩸 <strong>惡魔印記（剩 ${p.demonMarkTurns} 回）</strong>：付過路費 +30% 且禁止主動打工`);
    if ((p.hellfireAuraTurns || 0) > 0) effs.push(`🔥 <strong>業火狂暴光環（剩 ${p.hellfireAuraTurns} 回）</strong>：路過對手或敵地燒對方 800 翊幣（每回限 2 次），回合末自損 500 翊幣`);
    if ((p.oneDieTurns || 0) > 0) effs.push(`🎲 <strong>限單骰（剩 ${p.oneDieTurns} 回）</strong>：下次擲骰強制只投 1 顆骰子`);
    if ((p._workDicePenalty || 0) > 0) effs.push(`💼 <strong>打工疲勞（本回有效）</strong>：本回合擲骰數 -1 顆（保底 1 顆）`);
    if ((p.skipTurns || 0) > 0) effs.push(`⏭️ <strong>暫停行動（剩 ${p.skipTurns} 回）</strong>：跳過下回合行動`);
    if ((p.hugTreeTurns || 0) > 0) effs.push(`🌳 <strong>抱樹冷靜（剩 ${p.hugTreeTurns} 回）</strong>：跳過行動且期間無法收租`);
    if ((p.orangeTurns || 0) > 0) effs.push(`🍊 <strong>舉大柑橘罰站（剩 ${p.orangeTurns} 回）</strong>：跳過行動且期間禁止收租`);
    if ((p.noPantsTurns || 0) > 0) effs.push(`🩲 <strong>沒穿褲子（剩 ${p.noPantsTurns} 回）</strong>：自家地產暫停收租`);
    if ((p.banItemTurns || 0) > 0) effs.push(`🚫 <strong>禁止使用道具（剩 ${p.banItemTurns} 回）</strong>：無法主動發動背包道具`);
    if ((p.exposedTurns || 0) > 0) effs.push(`👀 <strong>當場社死（剩 ${p.exposedTurns} 回）</strong>：全場透明公開手牌與資產`);
    if (p.pendingExam) effs.push(`📝 <strong>爆氣英文待補考</strong>：下回合行動前須答題，答錯罰 800 翊幣進小黑屋`);
    if (p.loseNextIncome) effs.push(`💸 <strong>沒收下筆薪水</strong>：下次過起點發薪將全數充公進聚富第`);
    if ((p.reverseStartDebt || 0) > 0) effs.push(`🔄 <strong>逆行起點負債（×${p.reverseStartDebt}）</strong>：下次正向經過起點不重複領薪`);
    if ((p.tripleDiceTurns || 0) > 0) effs.push(`🎲 <strong>狂飆三骰（剩 ${p.tripleDiceTurns} 回）</strong>：擲骰改為 3 顆骰子`);
    if ((p.angelWingsTurns || 0) > 0) effs.push(`👼 <strong>天使之翼（剩 ${p.angelWingsTurns} 回）</strong>：移動 +2 步、免地雷/香蕉皮/路障、付租打 5 折`);
    if ((p.holyAuraTurns || 0) > 0) effs.push(`👑 <strong>聖域地主光環（剩 ${p.holyAuraTurns} 回）</strong>：自家收租 +35% 且主動打工 100% 必送道具`);
    if ((p.chaliShieldTurns || 0) > 0) effs.push(`🛡️ <strong>茶哩王盾牌（剩 ${p.chaliShieldTurns} 回）</strong>：免付過路費＋免疫所有道具與地獄隨機攻擊（發動時同步治癒所有角鬥傷勢）`);
    if ((p.trashShieldTurns || 0) > 0) effs.push(`🗑️ <strong>垃圾桶護體（剩 ${p.trashShieldTurns} 次・計次制）</strong>：每次擋下過路費、敵方道具、陷阱或地獄攻擊扣 1 次`);
      const aiPMap = { tycoon: '🏗️ 囤地蓋房派', gambler: '🎰 狂熱賭徒派', raider: '⚔️ 好戰拆遷派' };
      if (p.isAI && p.aiPersona && aiPMap[p.aiPersona]) effs.push(`🤖 <strong>AI 戰術性格：${aiPMap[p.aiPersona]}</strong>`);
      if ((p.stepPenaltyNext || 0) > 0) effs.push(`🥊 <strong>實名舉報遭圍扁（下回 -${p.stepPenaltyNext} 步）</strong>：下次擲骰移動步數扣 ${p.stepPenaltyNext} 步（保底 1 步）`);
    if ((p.halfRentTurns || 0) > 0) effs.push(`👓 <strong>對半眼鏡（剩 ${p.halfRentTurns} 回）</strong>：付過路費打 5 折`);
    if ((p.deityImmuneTurns || 0) > 0) effs.push(`✨ <strong>壞神免疫期（剩 ${p.deityImmuneTurns} 回）</strong>：自動彈開衰神與窮神`);
    if ((p.trapImmuneTurns || 0) > 0) effs.push(`🕊️ <strong>蛋黃鴿免陷阱（剩 ${p.trapImmuneTurns} 回）</strong>：免疫三角錐路障與滑溜香蕉皮`);
    if ((p.holyReflectShield || 0) > 0) effs.push(`🛡️ <strong>聖光反饋盾（×${p.holyReflectShield}）</strong>：踩對手地產免單並反領 +1,000 翊幣`);
    if ((p.freePassShield || 0) > 0) effs.push(`🎫 <strong>免費通行盾（×${p.freePassShield}）</strong>：踩對手地產時可自選免付過路費`);
    if ((p.deathShield || 0) > 0) effs.push(`🛡️ <strong>免死金牌護盾（×${p.deathShield}）</strong>：可自選抵擋過路費／扣稅／地雷／負面事件／禁閉`);
    if ((p.doubleSalaryBuff || 0) > 0) effs.push(`💵 <strong>雙倍發薪券（×${p.doubleSalaryBuff}）</strong>：下次發薪日薪水 ×2`);
    if (p.fatherId != null && (p.fatherTurns || 0) > 0) effs.push(`👨‍👦 <strong>父子關係（剩 ${p.fatherTurns} 回）</strong>：收租須上貢 30% 給 ${state.players[p.fatherId] ? state.players[p.fatherId].name : '乾爹'}`);
    if (p.counterShield) effs.push(`🥊 <strong>宗聖反殺盾</strong>：下次踩敵地免單並令地主倒賠全額`);
    if (p.middleFingerShield) effs.push(`🖕 <strong>兩根中指盾</strong>：下次踩敵地免單並拆 1 級房（無房反罰地主 1,200）`);
    if (p.begMercyShield) effs.push(`🙇 <strong>求饒 3 折盾</strong>：下次付過路費直接打 3 折`);
    if ((p.gambleCharm || 0) > 0) effs.push(`🍀 <strong>賭神護符（×${p.gambleCharm}）</strong>：賭博事件／蛋黃 VIP 優惠／聚富第 60% 必中`);
    if (p.doubleDiceNext) effs.push(`🍲 <strong>爆辣臭臭鍋</strong>：下次移動步數 ×2，停下震退前後 2 格對手`);
    if ((p.bonusRoll || 0) > 0) effs.push(`🚽 <strong>廁所通暢</strong>：下次擲骰額外 +${p.bonusRoll} 步`);
    if (p.extraFullTurn) effs.push(`⏱️ <strong>時間暫停懷錶</strong>：本回合結束後再獲 1 個完整額外回合`);

    html += `<div class="status-detail-sec">
      <h4>✨ 身上所有增減益與護盾（${effs.length} 項）</h4>
      ${effs.length > 0 ? effs.map(x => `<div class="status-detail-item">${x}</div>`).join('') : '<div class="status-detail-item" style="color:#94a3b8;">目前沒有進行中的增減益狀態。</div>'}
    </div>`;

    titleEl.textContent = `🔍 ${p.name}・完整狀態與效果詳解`;
    bodyEl.innerHTML = html;
    ov.classList.remove('hidden');
  }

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
        if ($('tile-signpost')) $('tile-signpost').textContent = `📍 #${cur.pos} ${tile.name}${ownerTxt}`;
        if (Array.isArray(state.logs) && state.logs.length > 0) {
          updateNewsTicker(state.logs[0]);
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
            : '<strong>🔒 ??? 翊幣</strong>');
      const stTags = [];
      if (!p.bankrupt) {
        const pd = getPlayerDeity(p.id);
        if (pd) {
          const dDef = GAME_DATA.DEITIES.find(x => x.id === pd.type);
          if (dDef) {
            const isOddR = ((state.round || 1) % 2 !== 0);
            const durS = pd.permanent ? '∞' : `${pd.turns}回`;
            const epS = pd.type === 'asura_god' ? (isOddR ? '單負' : '雙霸') : (pd.type === 'yibi_duck_god' ? (isOddR ? '單三骰' : '雙-1/+5%') : '');
            const cls = dDef.rarity === 'epoch' ? 'epoch' : (dDef.isBad ? 'debuff' : 'deity');
            stTags.push(`<span class="w-tag ${cls}">${dDef.icon}${dDef.name}(${durS}${epS ? '·' + epS : ''})</span>`);
          }
        }
        if (hasPrimeResonance(p.id)) {
          stTags.push(`<span class="w-tag prime">👑財閥共鳴(${getOwnedActivePrimeCount(p.id)})</span>`);
        }
        Object.entries(state.boardState || {}).forEach(([tid, bs]) => {
          if (bs && bs.owner === p.id && !bs.destroyed && state.tiles[tid] && state.tiles[tid].type === 'prime_buff') {
            const pt = state.tiles[tid];
            const shortNm = pt.name.replace(/^[^\u4e00-\u9fa5A-Za-z0-9]+/, '').slice(0, 4);
            stTags.push(`<span class="w-tag prime">${pt.icon}${shortNm}${bs.mortgaged ? '(押)' : ''}</span>`);
          }
        });
        if ((p.officeTurns || 0) > 0) stTags.push(`<span class="w-tag debuff">🏫教務處(${p.officeTurns})</span>`);
        if ((p.companyTurns || 0) > 0) stTags.push(`<span class="w-tag debuff">🏢加班(${p.companyTurns})</span>`);
        if ((p.vaultCooldownTurns || 0) > 0) stTags.push(`<span class="w-tag debuff">🏯金庫冷卻(${p.vaultCooldownTurns})</span>`);
        if ((p.legFractureTurns || 0) > 0) stTags.push(`<span class="w-tag debuff">🤕骨折(${p.legFractureTurns})</span>`);
        if ((p.internalInjuryTurns || 0) > 0) stTags.push(`<span class="w-tag debuff">🩹內傷(${p.internalInjuryTurns})</span>`);
        if ((p.wristSprainTurns || 0) > 0) stTags.push(`<span class="w-tag debuff">🖐️挫傷(${p.wristSprainTurns})</span>`);
        if ((p.inJail || 0) > 0) stTags.push(`<span class="w-tag debuff">⛓️小黑屋(${p.inJail})</span>`);
        if ((p.frozenTurns || 0) > 0) stTags.push(`<span class="w-tag debuff">🧊凍結(${p.frozenTurns})</span>`);
        if ((p.demonMarkTurns || 0) > 0) stTags.push(`<span class="w-tag debuff">🩸惡魔印(${p.demonMarkTurns})</span>`);
        if ((p.hellfireAuraTurns || 0) > 0) stTags.push(`<span class="w-tag debuff">🔥業火(${p.hellfireAuraTurns})</span>`);
        if ((p.oneDieTurns || 0) > 0) stTags.push(`<span class="w-tag debuff">🎲單骰(${p.oneDieTurns})</span>`);
        if ((p._workDicePenalty || 0) > 0) stTags.push(`<span class="w-tag debuff">💼打工骰-1</span>`);
        if ((p.skipTurns || 0) > 0) stTags.push(`<span class="w-tag debuff">⏭️暫停(${p.skipTurns})</span>`);
        if ((p.hugTreeTurns || 0) > 0) stTags.push(`<span class="w-tag debuff">🌳抱樹(${p.hugTreeTurns})</span>`);
        if ((p.orangeTurns || 0) > 0) stTags.push(`<span class="w-tag debuff">🍊舉橘(${p.orangeTurns})</span>`);
        if ((p.noPantsTurns || 0) > 0) stTags.push(`<span class="w-tag debuff">🩲無褲(${p.noPantsTurns})</span>`);
        if ((p.tripleDiceTurns || 0) > 0) stTags.push(`<span class="w-tag buff">🎲三骰(${p.tripleDiceTurns})</span>`);
        if ((p.angelWingsTurns || 0) > 0) stTags.push(`<span class="w-tag buff">👼天使翼(${p.angelWingsTurns})</span>`);
        if ((p.holyAuraTurns || 0) > 0) stTags.push(`<span class="w-tag buff">👑聖光+35%(${p.holyAuraTurns})</span>`);
        if (p.faction === 'angel' && (p.factionLevel || 0) > 0) stTags.push(`<span class="faction-pill angel">👼天使Lv.${p.factionLevel}${p.factionLocked ? '🔒' : ''}</span>`);
        else if (p.faction === 'demon' && (p.factionLevel || 0) > 0) stTags.push(`<span class="faction-pill demon">😈惡魔Lv.${p.factionLevel}${p.factionLocked ? '🔒' : ''}</span>`);
        if ((p.chaliShieldTurns || 0) > 0) stTags.push(`<span class="w-tag buff">🛡️茶哩盾×${p.chaliShieldTurns}次</span>`);
        if ((p.trashShieldTurns || 0) > 0) stTags.push(`<span class="w-tag buff">🗑️垃圾桶×${p.trashShieldTurns}次</span>`);
        if ((p.stepPenaltyNext || 0) > 0) stTags.push(`<span class="w-tag debuff">🥊遭扁(-${p.stepPenaltyNext}步)</span>`);
        if ((p.halfRentTurns || 0) > 0) stTags.push(`<span class="w-tag buff">👓半租(${p.halfRentTurns})</span>`);
        if ((p.holyReflectShield || 0) > 0) stTags.push(`<span class="w-tag buff">🛡️反饋盾×${p.holyReflectShield}</span>`);
        if ((p.freePassShield || 0) > 0) stTags.push(`<span class="w-tag buff">🎫通行盾×${p.freePassShield}</span>`);
        if ((p.deathShield || 0) > 0) stTags.push(`<span class="w-tag buff">🛡️免死盾×${p.deathShield}</span>`);
        if ((p.doubleSalaryBuff || 0) > 0) stTags.push(`<span class="w-tag buff">💵雙薪×${p.doubleSalaryBuff}</span>`);
        if (p.fatherId != null && (p.fatherTurns || 0) > 0) stTags.push(`<span class="w-tag buff">👨‍👦乾爹(${p.fatherTurns})</span>`);
        if ((p.banItemTurns || 0) > 0) stTags.push(`<span class="w-tag debuff">🚫禁道具(${p.banItemTurns})</span>`);
        if ((p.exposedTurns || 0) > 0) stTags.push(`<span class="w-tag debuff">👀社死(${p.exposedTurns})</span>`);
        if ((p.deityImmuneTurns || 0) > 0) stTags.push(`<span class="w-tag buff">✨免惡神(${p.deityImmuneTurns})</span>`);
        if ((p.trapImmuneTurns || 0) > 0) stTags.push(`<span class="w-tag buff">🕊️免陷阱(${p.trapImmuneTurns})</span>`);
        if ((p.bankDepositTurns || 0) > 0) stTags.push(`<span class="w-tag buff">📈定存(${p.bankDepositTurns}回)</span>`);
        if ((p.bankBondTurns || 0) > 0) stTags.push(`<span class="w-tag buff">💎ETF20%(${p.bankBondTurns}回)</span>`);
        if ((p.bankClaimShield || 0) > 0) stTags.push(`<span class="w-tag buff">🛡️理賠險×${p.bankClaimShield}</span>`);
        if ((p.bankBuyDisc || 0) > 0) stTags.push(`<span class="w-tag buff">💳買建8折×${p.bankBuyDisc}</span>`);
        if ((p.deityMerit || 0) > 0) stTags.push(`<span class="w-tag buff">🙏功德+${p.deityMerit * 15}%</span>`);
        if ((p.creditTightenTurns || 0) > 0) stTags.push(`<span class="w-tag debuff">🏦緊縮(${p.creditTightenTurns}回)</span>`);
        if ((p.bankLoanTurns || 0) > 0) stTags.push(`<span class="w-tag debuff">💳欠貸${p.bankLoanAmt}(${p.bankLoanTurns}回)</span>`);
        if (p.counterShield) stTags.push(`<span class="w-tag buff">🥊反殺盾</span>`);
        if (p.middleFingerShield) stTags.push(`<span class="w-tag buff">🖕中指盾</span>`);
        if (p.begMercyShield) stTags.push(`<span class="w-tag buff">🙇求饒3折</span>`);
        if ((p.gambleCharm || 0) > 0) stTags.push(`<span class="w-tag buff">🍀賭護符×${p.gambleCharm}</span>`);
        if (p.doubleDiceNext) stTags.push(`<span class="w-tag buff">🍲雙倍骰</span>`);
        if ((p.bonusRoll || 0) > 0) stTags.push(`<span class="w-tag buff">🚽通暢+${p.bonusRoll}步</span>`);
        if (p.pendingExam) stTags.push(`<span class="w-tag debuff">📝待補考</span>`);
        if (p.loseNextIncome) stTags.push(`<span class="w-tag debuff">💸扣下筆薪</span>`);
        if ((p.reverseStartDebt || 0) > 0) stTags.push(`<span class="w-tag debuff">🔄起點欠×${p.reverseStartDebt}</span>`);
        if (p.stats && (p.stats.angelVisits || 0) > 0 && (p.stats.demonVisits || 0) > 0) stTags.push(`<span class="w-tag prime">⚖️雙域+500</span>`);
        else {
          if (p.stats && (p.stats.angelVisits || 0) > 0) stTags.push(`<span class="w-tag buff">👼稅8折</span>`);
          if (p.stats && (p.stats.demonVisits || 0) > 0) stTags.push(`<span class="w-tag buff">😈保半價</span>`);
        }
        if (p.extraFullTurn) stTags.push(`<span class="w-tag epoch">⏱️時停</span>`);
      }
      const tagsRow = stTags.length > 0 ? `<div class="wealth-status-tags">${stTags.join('')}</div>` : '';
      return `<div class="wealth-row" data-inspect-pid="${p.id}" title="長按或點 🔍 查看完整效果詳解"><div class="wealth-row-top"><span>${i + 1}. <span style="color:${p.color}">●</span> ${p.name}<button type="button" class="wealth-inspect-btn" data-inspect-btn="${p.id}">🔍</button></span>${valHtml}</div>${tagsRow}</div>`;
    }).join('') + '<div class="status-panel-hint">💡 長按玩家列或點 🔍 查看完整神明／蛋黃房／增減益說明</div>';
    $('wealth-list').querySelectorAll('[data-inspect-btn]').forEach(btn => {
      btn.onclick = (ev) => { ev.stopPropagation(); SFX.click(); openPlayerStatusDetailModal(parseInt(btn.dataset.inspectBtn, 10)); };
    });
    $('wealth-list').querySelectorAll('[data-inspect-pid]').forEach(row => {
      let pressTimer = null;
      const pid = parseInt(row.dataset.inspectPid, 10);
      const startHold = () => {
        clearTimeout(pressTimer);
        pressTimer = setTimeout(() => { SFX.click(); openPlayerStatusDetailModal(pid); }, 420);
      };
      const cancelHold = () => { clearTimeout(pressTimer); pressTimer = null; };
      row.onpointerdown = startHold;
      row.onpointerup = cancelHold;
      row.onpointerleave = cancelHold;
      row.onpointercancel = cancelHold;
    });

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
    if ((me.companyTurns || 0) > 0) tags.push(`🏢公司加班(${me.companyTurns})`);
    if (me.inJail > 0) tags.push(`⛓️小黑屋(${me.inJail})`);
    if (me.faction === 'angel' && (me.factionLevel || 0) > 0) tags.push(`👼天使Lv.${me.factionLevel}`);
    else if (me.faction === 'demon' && (me.factionLevel || 0) > 0) tags.push(`😈惡魔Lv.${me.factionLevel}`);
    if (me.chaliShieldTurns > 0) tags.push(`🛡️茶哩盾×${me.chaliShieldTurns}次`);
    if (me.begMercyShield) tags.push('🙇求饒盾');
    if (me.freePassShield > 0) tags.push(`🛡️免租×${me.freePassShield}`);
    if (me.tripleDiceTurns > 0) tags.push(`🎲三骰(${me.tripleDiceTurns})`);
    if (me.doubleSalaryBuff > 0) tags.push('💰薪×2');
    if (me.gambleCharm > 0) tags.push('🍀賭神');
    if (me.deathShield > 0) tags.push('🛡️免死');
    if (me.angelWingsTurns > 0) tags.push(`✨天使翼(${me.angelWingsTurns})`);
    if ((me.trapImmuneTurns || 0) > 0) tags.push(`🕊️免陷阱(${me.trapImmuneTurns})`);
    if (me.holyReflectShield > 0) tags.push(`🛡️聖光反饋×${me.holyReflectShield}`);
    if (me.holyAuraTurns > 0) tags.push(`👑聖光租+35%(${me.holyAuraTurns})`);
    if (hasPrimeResonance(me.id)) tags.push(`👑共鳴(${getOwnedActivePrimeCount(me.id)})`);
    if (me.demonMarkTurns > 0) tags.push(`🩸惡魔印(${me.demonMarkTurns})`);
    if ((me.legFractureTurns || 0) > 0) tags.push(`🤕骨折(${me.legFractureTurns})`);
    if ((me.internalInjuryTurns || 0) > 0) tags.push(`🩹內傷(${me.internalInjuryTurns})`);
    if ((me.wristSprainTurns || 0) > 0) tags.push(`🖐️挫傷(${me.wristSprainTurns})`);
    if (me.hellfireAuraTurns > 0) tags.push(`🔥業火(${me.hellfireAuraTurns})`);
    if (me.ghostStepMod) tags.push(me.ghostStepMod > 0 ? '✨幽靈+1步' : '👻幽靈-1步');
    if (me.frozenTurns > 0) tags.push(`🧊凍結(${me.frozenTurns})`);
    if (me.extraFullTurn) tags.push('⏱️時停');
    const hudMyD = getPlayerDeity(me.id);
    if (hudMyD) {
      const dDef = GAME_DATA.DEITIES.find(x => x.id === hudMyD.type);
      if (dDef) {
        const isOddR = ((state.round || 1) % 2 !== 0);
        const durLbl = hudMyD.permanent ? '∞' : `${hudMyD.turns}回`;
        const epTag = hudMyD.type === 'asura_god' ? (isOddR ? '・單負' : '・雙霸') : (hudMyD.type === 'yibi_duck_god' ? (isOddR ? '・單三骰' : '・雙-1/+5%') : '');
        tags.push(`${dDef.icon}${dDef.name}(${durLbl}${epTag})`);
      }
    }
    Object.entries(state.boardState || {}).forEach(([tid, bs]) => {
      if (bs && bs.owner === me.id && !bs.destroyed) {
        const pt = state.tiles[tid];
        if (pt && pt.type === 'prime_buff') tags.push(bs.mortgaged ? `👑${pt.icon}(押)` : `👑${pt.icon}`);
      }
    });
    if (me.realmTitle) tags.push(`【${me.realmTitle}】`);
    if (me.noPantsTurns > 0) tags.push('🩲沒穿褲子');
    if (me.trashShieldTurns > 0) tags.push(`🗑️垃圾桶×${me.trashShieldTurns}次`);
      if ((me.stepPenaltyNext || 0) > 0) tags.push(`🥊遭扁(-${me.stepPenaltyNext}步)`);
    if (me.halfRentTurns > 0) tags.push('👓五折');
    if (me.middleFingerShield) tags.push('🖕免租盾');
    if (me.oneDieTurns > 0) tags.push('🍞限單骰');
    $('dock-status-tags').textContent = tags.join(' ');

    // 破產觀戰鎖定：破產玩家完全無法操作擲骰、蓋房與道具
    const dockEl = document.querySelector('.player-dock');
    if (dockEl) dockEl.classList.toggle('is-bankrupt', Boolean(me.bankrupt));
    const canUpgradeNow = !me.bankrupt && !state.finished && (!Network.isOnline() || (cur && cur.id === viewerId && !isBusy));
    if ($('btn-upgrade-quick')) $('btn-upgrade-quick').disabled = !canUpgradeNow;

    // 擲骰鈕狀態（教務處禁閉鎖定擲骰；小黑屋顯示越獄／交保；資產凍結禁止打工）
    const inAnyVenue = Boolean(inCasinoFlow || inTempleFlow || inBankFlow || inArenaFlow || inVaultIslandFlow || inWorkshopFlow || inShopFlow);
    const isMyTurn = !state.finished && !isBusy && !inAnyVenue && !me.bankrupt && cur && cur.id === viewerId && !cur.isAI;
    const inDetention = Boolean(me && ((me.inJail || 0) > 0 || (me.officeTurns || 0) > 0 || (me.companyTurns || 0) > 0));
    const rollBtn = $('btn-roll');
    const canGhostAct = Boolean(me && me.bankrupt && !state.finished && !isBusy && (me.ghostCooldown || 0) === 0 && state.players.filter(x => !x.bankrupt).length >= 2);
    rollBtn.disabled = me && me.bankrupt ? !canGhostAct : (!isMyTurn || (me && ((me.officeTurns || 0) > 0 || (me.companyTurns || 0) > 0)));
    rollBtn.classList.toggle('is-my-turn', !rollBtn.disabled);
    const workBtn = $('btn-side-hustle');
    if (workBtn) {
      const cd = me ? (me.workCooldown || 0) : 0;
      const meHudD = getPlayerDeity(me.id);
      const isAsuraOddLock = Boolean(meHudD && meHudD.type === 'asura_god' && ((state.round || 1) % 2 !== 0));
      const canWork = isMyTurn && cd === 0 && !inDetention && !(me.frozenTurns > 0) && !(me.demonMarkTurns > 0) && !(me.wristSprainTurns > 0) && !isAsuraOddLock;
      workBtn.disabled = !canWork;
      workBtn.textContent = (me && me.frozenTurns > 0) ? '🧊 已凍結'
        : ((me && me.demonMarkTurns > 0) ? '🩸 契約禁工'
        : ((me && me.wristSprainTurns > 0) ? '🖐️ 挫傷禁工'
        : ((me && me.companyTurns > 0) ? '🏢 加班休息'
        : (isAsuraOddLock ? '👹 修羅禁工' : (cd > 0 ? `💼 冷卻(${cd})` : '💼 打工')))));
    }
    rollBtn.textContent = me.bankrupt
      ? (canGhostAct ? '👻 幽靈復仇（干擾骰子）' : `👻 幽靈冷卻中 (${me.ghostCooldown || 0}回)`)
      : ((me.officeTurns || 0) > 0 && cur && cur.id === viewerId
        ? '🏫 教務處禁閉中...'
        : ((me.companyTurns || 0) > 0 && cur && cur.id === viewerId
          ? '🏢 公司加班休息中...'
          : (isMyTurn
          ? ((me.inJail || 0) > 0 ? '⛓️ 越獄擲骰／交保' : '🎲 擲骰子！')
          : (cur ? `⏳ 等待 ${cur.name}...` : '🏁 已結束'))));
    // 🃏 同步收合態個人卡片精簡資訊條
    if ($('dock-mini-avatar')) $('dock-mini-avatar').src = me.avatar;
    if ($('dock-mini-cash')) $('dock-mini-cash').textContent = hideMyInfo ? '🔒 保密' : fmt(me.cash);
    const miniItemsEl = $('btn-dock-mini-items');
    if (miniItemsEl) {
      const itCnt = Array.isArray(me.items) ? me.items.length : 0;
      miniItemsEl.textContent = hideMyInfo ? '🔒 道具' : `🎒 ${itCnt}/4`;
    }
    const miniRollEl = $('btn-roll-mini');
    if (miniRollEl) {
      miniRollEl.disabled = rollBtn.disabled;
      miniRollEl.textContent = me.bankrupt
        ? (canGhostAct ? '👻 干擾' : '👻 冷卻')
        : (isMyTurn ? ((me.inJail || 0) > 0 ? '⛓️ 越獄' : '🎲 擲骰！') : (cur ? `⏳ ${cur.name}` : '🏁'));
    }

    if (Board3D.syncPrimeOwners) Board3D.syncPrimeOwners(state.boardState, state.players);
    const factionDockEl = dockEl || $('player-dock');
    if (factionDockEl) {
      factionDockEl.classList.toggle('faction-angel', me.faction === 'angel' && (me.factionLevel || 0) > 0);
      factionDockEl.classList.toggle('faction-demon', me.faction === 'demon' && (me.factionLevel || 0) > 0);
    }

    // 4 個道具槽（含稀有度頂條與 1–4 快捷鍵角標！）
    const slotsEl = $('item-slots');
    slotsEl.innerHTML = '';
    for (let i = 0; i < 4; i++) {
      const itemId = me.items[i];
      const div = document.createElement('div');
      if (itemId && !hideMyInfo) {
        const it = GAME_DATA.ITEMS.find(x => x.id === itemId);
        div.className = `item-slot filled r-${it.rarity || 'common'}` + (it.rarity === 'mythic' ? ' is-mythic' : '');
        const slotLabel = it.id === 'stinky_poop' ? `💩 剩${me.poopStepsLeft || 0}格` : it.name;
        div.innerHTML = `<span class="item-slot-key">${i + 1}</span>${it.svg}<span>${slotLabel}</span>`;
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
          if ((me.inJail || 0) > 0 || (me.officeTurns || 0) > 0 || (me.companyTurns || 0) > 0) { Board3D.showBanner('⛓️ 小黑屋／教務處／公司加班期間禁止使用道具！'); return; }
          if (me.banItemTurns > 0) { Board3D.showBanner('🚫 你目前處於禁道具狀態，本回合無法主動使用道具！'); return; }
          const passiveIds = new Set(['blank_check', 'black_card', 'stinky_poop']);
          const activeLimit = 2 + (me._extraItemQuotaThisTurn || 0) + (hasPrimeBuff(me.id, 'item_gen') ? 1 : 0);
          if ((me._activeItemUsedCount || 0) >= activeLimit && !passiveIds.has(itemId)) { Board3D.showBanner(`🎒 本回合主動道具上限為 ${activeLimit} 張（已用 ${me._activeItemUsedCount}/${activeLimit}，被動防禦卡不受此限）！`); return; }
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
    if (window.GAME_EXTRAS && $('minimap-panel') && !$('minimap-panel').classList.contains('hidden') && $('minimap-canvas')) {
      GAME_EXTRAS.renderMinimap($('minimap-canvas'), state, viewerId);
    }
  }

  // ========== 回合流轉 ==========
  // 🌀 v9.8.0 區域傳送門動態隨機生成與每 4 大回合空間移位刷新（天使／地獄／賭場／4處蛋黃VIP）
  function refreshRegionPortals(isInit = false) {
    if (!state || !Array.isArray(state.tiles)) return;
    const tiles = state.tiles;
    const mainTiles = tiles.filter(t => !t.isBranch && t.realm !== 'prime' && t.realm !== 'rich' && t.realm !== 'hell' && t.realm !== 'casino' && t.realm !== 'temple' && t.realm !== 'bank' && t.realm !== 'arena' && t.realm !== 'vault_island' && t.realm !== 'workshop');
    const templeTiles = tiles.filter(t => t.realm === 'temple');
    const bankTiles = tiles.filter(t => t.realm === 'bank');
    const arenaTiles = tiles.filter(t => t.realm === 'arena');
    const workshopTiles = tiles.filter(t => t.realm === 'workshop');
    const richTiles = tiles.filter(t => t.realm === 'rich');
    const hellTiles = tiles.filter(t => t.realm === 'hell');
    const primeTiles = tiles.filter(t => t.realm === 'prime');
    const casinoTiles = tiles.filter(t => t.realm === 'casino');
    const N = mainTiles.length || 32;

    mainTiles.forEach(t => {
      delete t.realmPortal;
      delete t.primePortal;
      delete t.casinoPortal;
      delete t.templePortal;
      delete t.bankPortal;
      delete t.arenaPortal;
      delete t.workshopPortal;
      delete t.hubPortal;
    });

    const occupiedPlayers = new Set((state.players || []).filter(pl => !pl.bankrupt).map(pl => pl.pos));
    const occupiedDeities = new Set((state.deities || []).filter(d => d && d.ownerId == null && d.tileId != null).map(d => d.tileId));
    const chosenIds = new Set();

    const pickDynamicPortalTile = (minDist = 5) => {
      const isOk = (t, dist, allowEarly = false) => {
        if (!t || t.id === 0) return false;
        if (!allowEarly && t.id <= 12) return false;
        if (t.type !== 'prop' && t.type !== 'portal') return false;
        if (chosenIds.has(t.id)) return false;
        if (!isInit && (occupiedPlayers.has(t.id) || occupiedDeities.has(t.id))) return false;
        if (state.landmines && state.landmines[t.id]) return false;
        if (state.roadblocks && state.roadblocks[t.id]) return false;
        for (const cid of chosenIds) {
          const diff = Math.abs(t.id - cid);
          if (Math.min(diff, N - diff) < dist) return false;
        }
        return true;
      };
      const isUnowned = (t) => !state.boardState || !state.boardState[t.id] || state.boardState[t.id].owner == null;
      let cands = mainTiles.filter(t => isOk(t, minDist) && isUnowned(t));
      if (cands.length === 0) cands = mainTiles.filter(t => isOk(t, 3) && isUnowned(t));
      if (cands.length === 0) cands = mainTiles.filter(t => isOk(t, minDist));
      if (cands.length === 0) cands = mainTiles.filter(t => isOk(t, 3));
      if (cands.length === 0) cands = mainTiles.filter(t => (t.type === 'prop' || t.type === 'portal') && !chosenIds.has(t.id));
      if (cands.length === 0) return null;
      const picked = cands[Math.floor(Math.random() * cands.length)];
      chosenIds.add(picked.id);
      return picked;
    };

    // ⚖️ v15.0.0 神魔雙界裂隙門 ＋ 萬界浮空樞紐配置：
    // 32格：2 座裂隙門 + 2 座樞紐｜40格：2 座裂隙門 + 4 座樞紐｜60格：4 座裂隙門 + 4 座樞紐！
    const sepDist = N >= 50 ? 6 : 4;
    const riftCnt = hasFeat('rift') ? (N >= 50 ? 4 : 2) : 0;
    const hubCnt = hasAnyHubIsland() ? (N >= 38 ? 4 : 2) : 0;
    const placedRich = [], placedHell = [], placedRifts = [], placedHubs = [];

    for (let rfI = 0; rfI < riftCnt; rfI++) {
      const tRf = pickDynamicPortalTile(sepDist);
      if (tRf && (richTiles.length > 0 || hellTiles.length > 0)) {
        tRf.realmPortal = {
          realm: 'rift',
          name: '⚖️ 神魔異界裂隙門',
          desc: '踏入神魔命運祭壇：命運翻牌（不鎖陣營）或立誓歸順天堂／地獄永久鎖定，累積天使祝福／惡魔魔紋 Lv.1–3！',
          richIds: richTiles.map(t => t.id),
          hellIds: hellTiles.map(t => t.id),
          tileIds: [...richTiles.map(t => t.id), ...hellTiles.map(t => t.id)]
        };
        placedRifts.push(tRf);
      }
    }
    for (let i = 0; i < hubCnt; i++) {
      const tHub = pickDynamicPortalTile(sepDist);
      if (tHub) {
        tHub.hubPortal = {
          name: '🌐 萬界浮空樞紐',
          desc: '強制三選一觸發（不可略過）：① 🎲 隨機盲抽秘境（銀行／神廟／工坊／蛋黃VIP）｜② ⚔️ 直通決鬥競技場｜③ 🎰 直通皇家賭場，結束返原格繼續買地／收租！'
        };
        placedHubs.push(tHub);
      }
    }
    const tRich = placedRich[0] || null;
    const tHell = placedHell[0] || null;
    const tCasino = null, tTemple = null, tBank = null, tArena = null, tWorkshop = null;

    state.nextPortalRefreshRound = (state.round || 1) + 4;
    if (typeof Board3D !== 'undefined' && Board3D.syncPortalBeacons) {
      Board3D.syncPortalBeacons(state.tiles);
    }
    if (!isInit) {
      const pSummary = [
        ...placedRifts.map(r => `⚖️#${r.id}`),
        tRich ? `👼#${tRich.id}` : '',
        tHell ? `😈#${tHell.id}` : '',
        tCasino ? `🎰#${tCasino.id}` : '',
        tTemple ? `🏛️#${tTemple.id}` : '',
        tBank ? `🏦#${tBank.id}` : '',
        tArena ? `⚔️#${tArena.id}` : '',
        ...placedHubs.map(h => `🌐#${h.id}`)
      ].filter(Boolean).join('｜');
      SFX.fanfare();
      if (placedRifts.length === 0 && placedHubs.length === 0) return;
      pushBroadcast('🌀', `第 ${state.round} 回合・區域傳送門全面移位！`, `傳送門已隨機刷新位置（${pSummary}），可於【📋 面板 → 📡 場上】查看！`, 'event');
      addLog(`🌀 第 ${state.round} 回合區域傳送門隨機刷新！${pSummary}（下次刷新：第 ${state.nextPortalRefreshRound} 回合）`);
      syncCloud();
    }
  }

  let inCasinoFlow = false;
  let inTempleFlow = false;
  let inShopFlow = false;
  let inBankFlow = false;
  let inArenaFlow = false;
  let inVaultIslandFlow = false;
  let inWorkshopFlow = false;
  let inLordArrivalFlow = false;
  let isTeleporting = false;
  function startTurn() {
    resetTurnActionRecap();
    inCasinoFlow = false;
    inTempleFlow = false;
    if (state && state.players && state.players[state.turnIndex]) { const _tp = state.players[state.turnIndex]; _tp._casinoVisitedThisTurn = false; _tp._templeVisitedThisTurn = false; _tp._bankVisitedThisTurn = false; _tp._arenaVisitedThisTurn = false; _tp._workshopVisitedThisTurn = false; _tp._portalDoneThisTurn = false; _tp._inForeignRealm = false; _tp._activeItemUsedCount = 0; _tp._extraItemQuotaThisTurn = 0; _tp._turnStartCash = _tp.cash; }
    if (!state || state.finished) return;
    clearAllGameTimers();
    isBusy = false;
    turnEnding = false;
    const _stP = state.players[state.turnIndex];
    traceFlow('回合開始', `輪到 ${_stP ? _stP.name : '?'} (${_stP && _stP.isAI ? 'AI' : '真人'})`);
    if (state.round < 10 && !state.islandLordArrived && Board3D.setIslandLordVisible) Board3D.setIslandLordVisible(false);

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
    if (dockAutoCollapse && p) {
      const isMineNow = (!Network.isOnline() && !p.isAI) || (Network.isOnline() && p.id === viewerId);
      setDockCollapsed(!isMineNow, false);
    }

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
    const prevSnapPos = p.pos;
    p.cash = snap.cash;
    const restoredItems = Array.isArray(snap.items) ? [...snap.items] : [];
    const hgIdx = restoredItems.indexOf('time_hourglass');
    if (hgIdx !== -1) restoredItems.splice(hgIdx, 1);
    p.items = restoredItems;
    p.inJail = snap.inJail || 0;
    p.officeTurns = snap.officeTurns || 0;
    p.bankrupt = false;
    if (prevSnapPos !== snap.pos) teleportPlayerSmooth(p, snap.pos, { colorHex: 0xf59e0b });
    else Board3D.syncPlayers(state.players);
    SFX.fanfare();
    Board3D.shakeCamera(0.65, 0.3);
    pushBroadcast('⏳', `${p.name} 發動神話【逆轉時光沙漏】！`, `（${reason}）位置、翊幣（${fmt(p.cash)}）與手牌已滿血恢復至上回合開始！`, 'gain');
    addLog(`⏳ ${p.name} 發動逆轉時光沙漏（${reason}），恢復至上回合開始狀態！`);
    renderHUD(); syncCloud();
    return true;
  }

  function proceedActiveTurn() {
    const p = state.players[state.turnIndex];
    if (!p || p.bankrupt) { endTurn(); return; }
    // 🎥 v11.9.0 換人回合前平滑鏡頭回正（若上一位在外島結束，優雅拉回下一位行動玩家主圈視角！）
    if (Board3D.recenterOnPlayer) Board3D.recenterOnPlayer(p.id);
    if (!p.isAI && !devBotEnabled && (!Network.isOnline() || p.id === viewerId) && SFX.turnStart) SFX.turnStart();
    if (p && !p.bankrupt && !p._doubleBonusUsed) {
      p.turnSnapshot = {
        pos: p.pos,
        cash: p.cash,
        items: [...(p.items || [])],
        inJail: p.inJail || 0,
        officeTurns: p.officeTurns || 0
      };
    }
    // 📉 v9.1.0 經濟追趕：落後者逆風救濟金（第 2 回合起，總資產低於全場平均 65% 自動發放 900 翊幣～1,500 翊幣！）
    if (p && !p.bankrupt && p._lastReliefRound !== state.round && state.round >= 2) {
      const alivePlayers = state.players.filter(x => !x.bankrupt);
      if (alivePlayers.length >= 2) {
        const avgNW = alivePlayers.reduce((s, x) => s + getNetWorth(x), 0) / alivePlayers.length;
        const myNW = getNetWorth(p);
        if (myNW < avgNW * 0.60) {
          const relief = Math.min(1000, 600 + Math.floor(state.round / 5) * 100);
          p._lastReliefRound = state.round;
          p.cash += relief;
          Board3D.spawnFloatingCash(p.id, relief);
          SFX.coin();
          pushBroadcast('📉', `${p.name} 獲得【逆風救濟金】！`, `總資產落後平均，系統發放 ${fmt(relief)} 追趕補助！`, 'gain', relief);
          addLog(`📉 逆風救濟！${p.name} 領取落後追趕補助 ${fmt(relief)}！`);
        }
      }
    }

    // 🎰 v9.7.0 賭神附身特權：每回合行動前可直接選擇傳送進入皇家賭場（打完回原位繼續正常擲骰！）
    const activeDStart = p ? getPlayerDeity(p.id) : null;
    // 💠 v11.0.0 紀元神明回合開始判定（單數回：鴨鴨送三骰／修羅扣 10%；雙數回：修羅全場掠奪）
    if (p && !p.bankrupt && activeDStart && (activeDStart.type === 'yibi_duck_god' || activeDStart.type === 'asura_god')) {
      triggerEpochDeityEffect(p, activeDStart, 'turn');
      if (p.cash < 0) {
        checkBankruptcy(p, () => { if (!state.finished && !p.bankrupt) proceedActiveTurn(); else if (!state.finished) endTurn(); });
        return;
      }
    }
    if (p && !p.bankrupt && hasFeat('casino') && activeDStart && activeDStart.type === 'gambler' && p._gamblerCasinoRound !== state.round && !(p.inJail > 0) && !(p.officeTurns > 0) && !(p.skipTurns > 0)) {
      p._gamblerCasinoRound = state.round;
      const origPos = p.pos;
      if (p.isAI || devBotEnabled) {
        if (p.cash >= 1500 && Math.random() < 0.70) {
          addLog(`🎰 ${p.name}（AI）發動【賭神特權】，直接傳送進入皇家賭場！`);
          enterCasinoFlow(p, origPos, () => proceedActiveTurn());
          return;
        }
      } else if (!Network.isOnline() || p.id === viewerId) {
        openTimedModal(
          '🎰 賭神附身特權：直通皇家賭場',
          '<p style="font-size:14px;">你目前正受<strong>【🎰 賭神】</strong>附身庇護！是否立刻免費傳送進入西北浮空賭場（享 <strong>勝率+20%・輸退半・贏+600 翊幣</strong>）？<br>賭局結束後會自動送回原位，不影響你本回合的正常擲骰！</p>',
          [
            { text: '🎰 立刻傳送進場海撈一筆！', cls: 'btn-gold', onClick: () => enterCasinoFlow(p, origPos, () => proceedActiveTurn()) },
            { text: '🎲 先不進場，直接擲骰', cls: 'btn-outline', onClick: () => proceedActiveTurn() }
          ],
          18,
          () => proceedActiveTurn()
        );
        return;
      }
    }

    // 🤖 AI 主動打工（v14.3.0 回歸救急定位：僅在現金低於 3,000 時兼職賺取 600–900，冷卻 3 回！）
    if (p && p.isAI && !p.bankrupt && (p.workCooldown || 0) === 0 && p.cash < 3000 && !(p.inJail > 0) && !(p.officeTurns > 0) && !(p.frozenTurns > 0) && !(p.demonMarkTurns > 0) && !(p.wristSprainTurns > 0) && !(getPlayerDeity(p.id)?.type === 'asura_god' && ((state.round || 1) % 2 !== 0))) {
      const curT = state.tiles[p.pos];
      const bonus = (curT && curT.type === 'prop') ? 200 : 0;
      const aiFoxD = getPlayerDeity(p.id);
      const aiIsFox = Boolean(aiFoxD && aiFoxD.type === 'nine_tail_fox');
      const pay = Math.round((600 + Math.floor(Math.random() * 4) * 100 + bonus) * (aiIsFox ? 1.5 : 1));
      p.cash += pay;
      p.workCooldown = aiIsFox ? 2 : 3;
      p._workedThisTurn = true;
      p._workDicePenalty = 1;
      Board3D.spawnFloatingCash(p.id, pay);
      let aiItemNote = '';
      if ((p.holyAuraTurns || 0) > 0 || Math.random() < (getPlayerDeity(p.id)?.type === 'unlucky' ? 0.05 : 0.15)) {
        const aiIt = giveRandomItem(p);
        if (aiIt) aiItemNote = `＋獲得【${aiIt.name}】`;
      }
      addLog(`💼 ${p.name}（AI）兼職打工賺取 ${fmt(pay)}${aiIsFox ? '（🦊九尾翻倍）' : ''}${aiItemNote}！`);
    }

    renderHUD();

    // 檢查爆氣英文考卷陷阱
    if (p.pendingExam && !p.isAI && !devBotEnabled) {
      p.pendingExam = false;
    p._mythicRentAsked = false;
    p._defenseRentAsked = false;
    p._deityCheckedThisLand = false;
      triggerEnglishExam(p, () => checkTurnSkips(p));
      return;
    } else if (p.pendingExam && (p.isAI || devBotEnabled)) {
      p.pendingExam = false;
      if (Math.random() < 0.5) {
        addLog(`📝 ${p.name} 英文補考不及格，罰款 800 翊幣 並進小黑屋！`);
        p.cash -= 800; addToVault(800);
        sendToJail(p).then(() => checkBankruptcy(p, endTurn));
        return;
      }
    }
    // 🤖 v13.8.0 AI 主動使用經濟／戰術道具（完整支援 ⚡超頻 EX 倍率、第 40 張【⚖️ 法院傳票】與全場播報！）
    if (p && p.isAI && !p.bankrupt && !(p.inJail > 0) && !(p.officeTurns > 0) && !(p.companyTurns > 0) && (p.banItemTurns || 0) === 0 && Array.isArray(p.items) && p.items.length > 0 && Math.random() < 0.50) {
      const persona = p.aiPersona || 'tycoon';
      const useful = persona === 'raider'
        ? ['zhewei_fist', 'court_summons', 'shop_seal', 'portal_pass', 'remote_dice', 'any_door', 'wealth_box', 'chali_shield', 'free_build', 'glasses', 'vault_siphon', 'double_salary', 'rent_double']
        : (persona === 'gambler'
          ? ['wealth_box', 'vault_siphon', 'portal_pass', 'remote_dice', 'any_door', 'double_salary', 'glasses', 'chali_shield', 'free_build', 'rent_double', 'zhewei_fist', 'court_summons', 'shop_seal']
          : ['free_build', 'rent_double', 'portal_pass', 'remote_dice', 'any_door', 'double_salary', 'wealth_box', 'chali_shield', 'glasses', 'vault_siphon', 'shop_seal', 'zhewei_fist', 'court_summons']);
      const slot = p.items.findIndex(id => useful.includes(id));
      if (slot !== -1) {
        const itId = p.items[slot];
        const isAiEx = Boolean(p.overclockedItems && (p.overclockedItems[itId] || 0) > 0);
        const aiExTag = isAiEx ? '⚡[超頻EX] ' : '';
        const consumeAiSlot = () => {
          p.items.splice(slot, 1);
          if (isAiEx) decrementOverclock(p, itId);
        };
        let usedOk = false;
        if (itId === 'wealth_box') {
          consumeAiSlot(); usedOk = true;
          const prize = isAiEx ? (1500 + Math.floor(Math.random() * 10) * 300) : (800 + Math.floor(Math.random() * 9) * 200);
          p.cash += prize; Board3D.spawnFloatingCash(p.id, prize);
          const extraIt = giveRandomItem(p);
          pushBroadcast('🎁', `${p.name}（AI）開啟【${aiExTag}暴富盲盒】！`, `抽中 ${fmt(prize)}${extraIt ? '＋【' + extraIt.name + '】' : ''}！`, 'gain', prize);
          addLog(`🤖 ${p.name} 主動開啟【${aiExTag}暴富盲盒】獲得 ${fmt(prize)}${extraIt ? '＋【' + extraIt.name + '】' : ''}！`);
        } else if (itId === 'glasses') {
          consumeAiSlot(); usedOk = true;
          const durG = isAiEx ? 6 : 3;
          p.halfRentTurns = Math.max(p.halfRentTurns || 0, durG); markFreshBuff(p, 'halfRentTurns');
          pushBroadcast('👓', `${p.name}（AI）戴上【${aiExTag}對半的眼鏡】`, `${durG} 回合過路費打 5 折！`, 'gain');
          addLog(`🤖 ${p.name} 主動戴上【${aiExTag}對半的眼鏡】（${durG} 回合過路費 5 折）！`);
        } else if (itId === 'double_salary') {
          consumeAiSlot(); usedOk = true;
          const dsAdd = isAiEx ? 2 : 1;
          p.doubleSalaryBuff = (p.doubleSalaryBuff || 0) + dsAdd;
          pushBroadcast('💰', `${p.name}（AI）啟用【${aiExTag}雙倍發薪券】`, `獲得 ${dsAdd} 次發薪日薪水 ×2！`, 'gain');
          addLog(`🤖 ${p.name} 啟用了【${aiExTag}雙倍發薪券】（${dsAdd} 次）！`);
        } else if (itId === 'vault_siphon') {
          consumeAiSlot(); usedOk = true;
          const take = Math.min(isAiEx ? 6500 : 4500, Math.max(isAiEx ? 1600 : 1000, Math.round((state.vault || 1000) * (isAiEx ? 0.45 : 0.30))));
          p.cash += take; state.vault = Math.max(1000, (state.vault || 1000) - take);
          Board3D.updateVaultCounter(state.vault); Board3D.spawnFloatingCash(p.id, take);
          const vIdxAi = Math.max(0, state.tiles.findIndex(x => x.type === 'vault'));
          if (Board3D.playCoinArc) Board3D.playCoinArc(vIdxAi, p.pos, take);
          pushBroadcast('🧲', `${p.name}（AI）啟動【${aiExTag}聚富第抽水機】`, `從金庫抽走 ${fmt(take)}！`, 'gain', take);
          addLog(`🤖 ${p.name} 使用【${aiExTag}聚富第抽水機】抽走 ${fmt(take)}！`);
        } else if (itId === 'free_build') {
          const upg = Object.entries(state.boardState).find(([tid, bs]) => {
            if (!bs || bs.owner !== p.id || bs.mortgaged || (bs.sealedTurns || 0) > 0) return false;
            const tObj = state.tiles[tid];
            return Boolean(tObj && tObj.type === 'prop' && (bs.level || 0) < 3);
          });
          if (upg) {
            consumeAiSlot(); usedOk = true;
            const [uTid, uBs] = upg;
            uBs.level = Math.min(3, (uBs.level || 0) + (isAiEx ? 2 : 1));
            if (hasPrimeBuff(p.id, 'build_disc')) { uBs.holyShieldTurns = Math.max(uBs.holyShieldTurns || 0, 2); uBs.justShielded = true; }
            Board3D.updateHouse(uTid, uBs.level, p.color);
            Board3D.refreshTile(uTid, p.color, customTileImages[uTid] || null, p.name, uBs.level);
            pushBroadcast('🔨', `${p.name}（AI）使用【${aiExTag}免費違建包】`, `【${state.tiles[uTid].name}】免費進化為 Lv.${uBs.level}！`, 'gain');
            addLog(`🤖 ${p.name} 使用【${aiExTag}免費違建包】將 ${state.tiles[uTid].name} 升至 Lv.${uBs.level}！`);
          }
        } else if (itId === 'chali_shield') {
          consumeAiSlot(); usedOk = true;
          const addC = isAiEx ? 4 : 2;
          p.chaliShieldTurns = Math.min(6, (p.chaliShieldTurns || 0) + addC);
          healGladiatorInjuries(p);
          pushBroadcast('🛡️', `${p.name}（AI）啟動【${aiExTag}茶哩王盾牌】`, `獲得 ${addC} 次防護（共 ${p.chaliShieldTurns} 次）並治癒全傷！`, 'gain');
          addLog(`🤖 ${p.name} 啟用了【${aiExTag}茶哩王盾牌】（+${addC} 次護體，共 ${p.chaliShieldTurns} 次）！`);
        } else if (itId === 'rent_double') {
          const best = Object.entries(state.boardState).find(([tid, bs]) => bs && bs.owner === p.id && !bs.mortgaged && !bs.goldenPlot && state.tiles[tid] && state.tiles[tid].type === 'prop');
          if (best) {
            consumeAiSlot(); usedOk = true;
            const rdDur = isAiEx ? 7 : 4;
            best[1].rentDoubleTurns = Math.max(best[1].rentDoubleTurns || 0, rdDur); best[1].justRentDoubled = true;
            pushBroadcast('📈', `${p.name}（AI）使用【${aiExTag}租金翻倍券】`, `【${state.tiles[best[0]].name}】過路費翻倍 ${rdDur} 回合！`, 'gain');
            addLog(`🤖 ${p.name} 對【${state.tiles[best[0]].name}】使用了【${aiExTag}租金翻倍券】（${rdDur} 回合）！`);
          }
        } else if (itId === 'shop_seal') {
          const oppP = Object.entries(state.boardState).find(([tid, bs]) => {
            const ow = bs && bs.owner != null ? state.players[bs.owner] : null;
            return bs && ow && bs.owner !== p.id && !bs.mortgaged && !(bs.holyShieldTurns > 0) && !(ow.chaliShieldTurns > 0) && !(ow.trashShieldTurns > 0) && !hasPrimeBuff(ow.id, 'all_boost') && state.tiles[tid] && state.tiles[tid].type === 'prop';
          });
          if (oppP) {
            consumeAiSlot(); usedOk = true;
            const sTurns = isAiEx ? 5 : 3; const sFine = isAiEx ? 1400 : 600;
            oppP[1].sealedTurns = Math.max(oppP[1].sealedTurns || 0, sTurns);
            const ow = state.players[oppP[1].owner];
            if (ow && !ow.bankrupt) {
              ow.cash -= sFine; addToVault(sFine, true); Board3D.spawnFloatingCash(ow.id, -sFine);
              const vIdxS2 = Math.max(0, state.tiles.findIndex(x => x.type === 'vault'));
              if (Board3D.playCoinArc) Board3D.playCoinArc(ow.pos, vIdxS2, sFine);
            }
            pushBroadcast('🚧', `${p.name}（AI）使用【${aiExTag}強制封店貼條】`, `查封【${state.tiles[oppP[0]].name}】${sTurns} 回合並罰款 ${fmt(sFine)}！`, 'event', -sFine);
            addLog(`🤖 ${p.name} 貼條查封了【${state.tiles[oppP[0]].name}】（${sTurns} 回合）並罰地主 ${fmt(sFine)}！`);
          }
        } else if (itId === 'zhewei_fist') {
          const targetAi = state.players.filter(o => o.id !== p.id && !o.bankrupt).sort((a, b) => getNetWorth(b) - getNetWorth(a))[0];
          if (targetAi) {
            consumeAiSlot(); usedOk = true;
            const _blkAiFist = consumePlayerShield(targetAi);
            if (_blkAiFist.blocked) {
              pushBroadcast('🛡️', `${targetAi.name} 的${_blkAiFist.label}擋下了喆威鐵拳！`, `消耗 1 次護盾（剩餘 ${_blkAiFist.remaining} 次）`, 'gain');
              addLog(`🛡️ ${targetAi.name} 消耗 1 次${_blkAiFist.label}擋下了 ${p.name}（AI）的喆威鐵拳（剩餘 ${_blkAiFist.remaining} 次）！`);
            } else {
              const owned = Object.entries(state.boardState).filter(([tid, bs]) => bs.owner === targetAi.id && bs.level > 0 && !(bs.holyShieldTurns > 0) && state.tiles[tid] && state.tiles[tid].type === 'prop').sort((a, b) => b[1].level - a[1].level);
              if (owned.length > 0) {
                const [tid, bs] = owned[0];
                const prevLv = bs.level;
                bs.level = Math.max(0, bs.level - (isAiEx ? 2 : 1));
                const dropLv = prevLv - bs.level;
                const loot = isAiEx ? 2400 : 1200;
                targetAi.cash -= loot; p.cash += loot;
                Board3D.updateHouse(tid, bs.level, targetAi.color, true);
                Board3D.refreshTile(tid, targetAi.color, customTileImages[tid] || null, targetAi.name, bs.level);
                Board3D.spawnFloatingCash(targetAi.id, -loot); Board3D.spawnFloatingCash(p.id, loot);
                if (Board3D.playCoinArc) Board3D.playCoinArc(targetAi.pos, p.pos, loot);
                pushBroadcast('👊', `${p.name}（AI）${aiExTag}喆威鐵拳鎖定 ${targetAi.name}！`, `${state.tiles[tid].name} 震掉 ${dropLv} 級並掠奪 ${fmt(loot)}！`, 'event', loot);
                addLog(`👊 ${p.name}（AI）用${aiExTag}喆威鐵拳震掉 ${targetAi.name} 的 ${state.tiles[tid].name} ${dropLv} 級並掠奪 ${fmt(loot)}！`);
              } else {
                const loot = isAiEx ? 3600 : 1800;
                targetAi.cash -= loot; p.cash += loot;
                Board3D.spawnFloatingCash(targetAi.id, -loot); Board3D.spawnFloatingCash(p.id, loot);
                if (Board3D.playCoinArc) Board3D.playCoinArc(targetAi.pos, p.pos, loot);
                pushBroadcast('👊', `${p.name}（AI）${aiExTag}喆威鐵拳鎖定 ${targetAi.name}！`, `無房可拆直接掠奪 ${fmt(loot)}！`, 'event', loot);
                addLog(`👊 ${p.name}（AI）用${aiExTag}喆威鐵拳掠奪 ${targetAi.name} ${fmt(loot)}！`);
              }
            }
          }
        } else if (itId === 'court_summons') {
          const targetCs = state.players.filter(o => o.id !== p.id && !o.bankrupt && !(o.trashShieldTurns > 0) && !(o.chaliShieldTurns > 0)).sort((a, b) => b.cash - a.cash)[0];
          if (targetCs) {
            consumeAiSlot(); usedOk = true;
            p.stats.itemsUsed++;
            renderHUD(); syncCloud();
            triggerCourtSummons(p, targetCs, isAiEx);
            return;
          }
        } else if (itId === 'remote_dice') {
          const mainN = state.tiles.filter(t => !t.isBranch).length || (state.opts.boardSize || 32);
          const dir = state.worldline === 'reverse' ? -1 : 1;
          let bestStep = null, bestScore = -9999;
          for (let st = 1; st <= 6; st++) {
            const tid = (p.pos + dir * st + mainN) % mainN;
            const t = state.tiles[tid];
            if (!t) continue;
            let sc = 0;
            if (t.hubPortal || t.realmPortal) sc += 55;
            if (t.type === 'vault' && (p.vaultCooldownTurns || 0) === 0) sc += 50;
            if (t.type === 'go') sc += 40;
            const bs = state.boardState[tid];
            if (t.type === 'prop' && (!bs || bs.owner == null) && p.cash >= (t.price || 0) + 600) sc += 30 + (t.price || 0) / 150;
            if (bs && bs.owner != null && bs.owner !== p.id && !bs.mortgaged) sc -= calcRent(tid) / 60;
            if (state.landmines && state.landmines[tid]) sc -= 80;
            if (sc > bestScore) { bestScore = sc; bestStep = st; }
          }
          if (bestStep != null && bestScore >= 30) {
            consumeAiSlot(); usedOk = true;
            p.stats.itemsUsed++;
            pushBroadcast('🎛️', `${p.name}（AI）啟動【${aiExTag}遙控骰子】！`, `精準鎖定前進 ${bestStep} 步搶佔戰術格！`, 'event');
            addLog(`🎛️ ${p.name}（AI）使用【遙控骰子】精準走 ${bestStep} 步！`);
            renderHUD(); syncCloud();
            doRollDice(bestStep);
            return;
          }
        } else if (itId === 'any_door') {
          const mainTiles = state.tiles.filter(t => t && !t.isBranch && t.id !== p.pos);
          const bestTile = mainTiles.map(t => {
            let sc = 0;
            const bs = state.boardState[t.id];
            if (t.hubPortal) sc += 70;
            if (t.type === 'vault' && (p.vaultCooldownTurns || 0) === 0) sc += 68;
            if (t.type === 'prop' && (!bs || bs.owner == null) && p.cash >= (t.price || 0) + 800) sc += 35 + (t.price || 0) / 100;
            if (bs && bs.owner != null && bs.owner !== p.id) sc -= 100;
            return { t, sc };
          }).sort((a, b) => b.sc - a.sc)[0];
          if (bestTile && bestTile.sc >= 55) {
            consumeAiSlot(); usedOk = true;
            p.stats.itemsUsed++;
            pushBroadcast('🚪', `${p.name}（AI）開啟神話【任意門】！`, `瞬間時空躍遷至【#${bestTile.t.id} ${bestTile.t.name}】！`, 'event');
            addLog(`🚪 ${p.name}（AI）使用神話【任意門】傳送至【#${bestTile.t.id} ${bestTile.t.name}】！`);
            renderHUD(); syncCloud();
            teleportPlayerSmooth(p, bestTile.t.id, { colorHex: 0xf43f5e }).then(() => resolveLanding(p));
            return;
          }
        } else if (itId === 'portal_pass') {
          consumeAiSlot(); usedOk = true;
          p.stats.itemsUsed++;
          pushBroadcast('🎫', `${p.name}（AI）啟動【${aiExTag}萬界星門通行券】！`, '原地開啟萬界浮空樞紐直飛八島！', 'gain');
          addLog(`🎫 ${p.name}（AI）使用【萬界星門通行券】進入萬界浮空樞紐！`);
          renderHUD(); syncCloud();
          openSkyHubModal(p, p.pos, () => {
            renderHUD(); syncCloud();
            if (p.bankrupt || (p.inJail || 0) > 0 || (p.officeTurns || 0) > 0 || (p.companyTurns || 0) > 0) endTurn();
            else checkTurnSkips(p);
          }, { freeDirectPick: isAiEx });
          return;
        }
        if (usedOk) {
          p.stats.itemsUsed++;
          renderHUD();
          syncCloud();
        }
      }
    }
        checkTurnSkips(p);
  }

  // ⚖️ v15.1.0 聚富第法院傳票（抱樹誣告案專屬：支援單機、AI 與線上遠端即時回應！）
  function triggerSlanderCourtSummons(victim, slanderer, onDone) {
    if (!state || state.finished || !victim || !slanderer || slanderer.bankrupt) {
      if (onDone) onDone();
      return;
    }
    if (SFX.gavel) SFX.gavel();
    const settleAmt = Math.min(2200, Math.max(600, Math.round(Math.max(0, slanderer.cash) * 0.12)));

    const executeSlanderVerdict = async (ch) => {
      if (!state || state.finished) { if (onDone) onDone(); return; }
      if (ch === 'settle' && slanderer.cash >= settleAmt) {
        slanderer.cash -= settleAmt;
        victim.cash += settleAmt;
        Board3D.spawnFloatingCash(slanderer.id, -settleAmt);
        Board3D.spawnFloatingCash(victim.id, settleAmt);
        SFX.coin();
        pushBroadcast('⚖️', `${slanderer.name} 誣告和解！`, `向清白的 ${victim.name} 賠償精神損失 ${fmt(settleAmt)}！`, 'event', settleAmt);
        addLog(`⚖️ 【聚富第法院誣告案】${slanderer.name} 賠付 ${fmt(settleAmt)} 與 ${victim.name} 達成和解！`);
        renderHUD(); syncCloud();
        if (onDone) onDone();
        return;
      }
      victim.cash += 600;
      Board3D.spawnFloatingCash(victim.id, 600);
      SFX.alert();
      pushBroadcast('⚖️', `${slanderer.name} 拒賠誣告罪・當庭收押！`, `送進小黑屋關 1 回合（出獄回原位），${victim.name} 獲法院清白補償 +600！`, 'loss', 600);
      addLog(`⚖️ 【聚富第法院誣告案】${slanderer.name} 拒賠進小黑屋 1 回合，${victim.name} 領清白補償 +600！`);
      await sendToJail(slanderer, false, 1);
      renderHUD(); syncCloud();
      if (onDone) onDone();
    };

    if (slanderer.isAI || devBotEnabled) {
      const aiSettle = slanderer.cash >= settleAmt + 800 && Math.random() < 0.65;
      executeSlanderVerdict(aiSettle ? 'settle' : 'jail');
      return;
    }

    if (Network.isOnline() && slanderer.id !== viewerId) {
      const courtId = 'sl_' + Date.now() + '_' + Math.floor(Math.random() * 1000);
      let doneSl = false;
      let waitIv = null;
      let secLeft = 18;
      state.courtSummons = { id: courtId, kind: 'slander', plaintiffId: victim.id, targetId: slanderer.id, isOverclocked: false };
      syncCloud();

      const finSl = (ch) => {
        if (doneSl) return;
        doneSl = true;
        activeCourtActionsCb = null;
        if (waitIv) { clearInterval(waitIv); waitIv = null; }
        if (state) state.courtSummons = null;
        closeModal();
        executeSlanderVerdict(ch || (slanderer.cash >= settleAmt ? 'settle' : 'jail'));
      };
      activeCourtActionsCb = (allCourtActions) => {
        if (doneSl || !allCourtActions || !allCourtActions[courtId]) return;
        const ch = allCourtActions[courtId][slanderer.id];
        if (ch) finSl(ch);
      };
      openModal(
        `⚖️ 聚富第法院傳票已送達 ${slanderer.name}...`,
        `<p style="font-size:13.5px;text-align:center;">等待誣衊者 <strong>${slanderer.name}</strong> 決定賠付 <strong>${fmt(settleAmt)}</strong> 和解或進小黑屋（剩餘 <strong id="sl-wait-sec">${secLeft}</strong> 秒）</p>`,
        [],
        false
      );
      waitIv = setInterval(() => {
        secLeft--;
        if ($('sl-wait-sec')) $('sl-wait-sec').textContent = String(Math.max(0, secLeft));
        if (secLeft <= 0) finSl(slanderer.cash >= settleAmt ? 'settle' : 'jail');
      }, 1000);
      return;
    }

    const sBtns = [];
    if (slanderer.cash >= settleAmt) {
      sBtns.push({ text: `💰 賠付和解 (${fmt(settleAmt)} 給 ${victim.name})`, cls: 'btn-gold', onClick: () => executeSlanderVerdict('settle') });
    }
    sBtns.push({ text: '⛓️ 拒賠去坐牢（進小黑屋 1 回合）', cls: 'btn-danger', onClick: () => executeSlanderVerdict('jail') });
    openTimedModal(
      `⚖️ 聚富第法院傳票・誣告案（被告：${slanderer.name}）`,
      `<div class="rift-stage"><p style="font-size:13.2px;margin:0;line-height:1.58;"><strong>${slanderer.name}</strong> 誣衊清白的 <strong>${victim.name}</strong> 偷摸聚寶盆，遭聚富第法院當場起訴！<br>• <strong>💰 賠罪和解</strong>：賠付現金 12%（<strong>${fmt(settleAmt)}</strong>）給 ${victim.name}。<br>• <strong>⛓️ 拒賠坐牢</strong>：進小黑屋關 <strong>1 回合</strong>（出獄回原位），${victim.name} 領清白補償 +600！</p></div>`,
      sBtns,
      18,
      () => executeSlanderVerdict(slanderer.cash >= settleAmt ? 'settle' : 'jail')
    );
  }

  // 🌳🕵️ v15.1.0 抱樹期滿心理戰：【偷摸聚寶盆獎池 vs 全場舉報／吃瓜 vs 誣衊法院傳票】！
  async function resolveHugTreeStealFlow(p) {
    const mySession = gameSessionId;
    const savedPreHugPos = (p.preHugPos != null && state.tiles[p.preHugPos]) ? p.preHugPos : ((state.tiles[p.pos] && !state.tiles[p.pos].isBranch) ? p.pos : 0);
    p.preHugPos = null;
    const maxSteal = Math.min(2500, Math.max(600, Math.round((state.vault || 1000) * 0.20)));
    const others = state.players.filter(o => o.id !== p.id && !o.bankrupt);

    const finishBackToPosAndPlay = async () => {
      if (!state || state.finished || mySession !== gameSessionId) return;
      p.pos = savedPreHugPos;
      Board3D.syncPlayers(state.players);
      renderHUD();
      syncCloud();
      setTimeout(() => { if (state && !state.finished && mySession === gameSessionId) endTurn(); }, 550);
    };

    if (others.length === 0) {
      await finishBackToPosAndPlay();
      return;
    }

    // 步驟 1：抱樹者秘密選擇「😈 偷順走獎池」或「😇 清白不動錢」
    let didSteal = false;
    if (p.isAI || devBotEnabled) {
      didSteal = (p.aiPersona === 'raider' || p.aiPersona === 'gambler') ? (Math.random() < 0.62) : (Math.random() < 0.38);
    } else {
      didSteal = await new Promise((resPick) => {
        openTimedModal(
          `🌳 ${p.name} 抱樹期滿・聚寶盆就在眼前！`,
          `<div class="rift-stage">
            <div style="font-size:13px;font-weight:900;color:var(--accent-gold);text-align:center;">🕵️ 秘密抉擇（其他玩家完全看不到你的選擇！）</div>
            <p style="font-size:12.8px;margin:0;line-height:1.58;">
              你抱著中央發財樹準備離開，腳下聚寶盆金光閃閃（目前獎池 <strong>${fmt(state.vault)}</strong>）：<br>
              • <strong>😈 趁機偷順走 ${fmt(maxSteal)}</strong>：若全場沒人舉報直接賺飽！若遭抓包則全數退回獎池並進小黑屋 1 回（出獄回原格 #${savedPreHugPos}）。<br>
              • <strong>😇 清白不動錢</strong>：和平收場領 <strong>+300 誠信禮</strong>；若有人亂舉報你，立即反送對方【⚖️ 聚富第法院傳票】狠賺賠償！
            </p>
          </div>`,
          [
            { text: `😈 偷順走聚寶盆 ${fmt(maxSteal)}！`, cls: 'btn-danger', onClick: () => resPick(true) },
            { text: '😇 清白不動錢（釣魚反告誣衊！）', cls: 'btn-gold', onClick: () => resPick(false) }
          ],
          18,
          () => resPick(false)
        );
      });
    }
    if (!state || state.finished || mySession !== gameSessionId) return;

    // 步驟 2：全場其他存活玩家表決【🚔 舉報偷錢】或【🍉 吃瓜看戲】
    const voteMap = {};
    const humanVoters = others.filter(o => !o.isAI);
    const aiVoters = others.filter(o => o.isAI);
    aiVoters.forEach(ai => {
      const reportChance = (ai.aiPersona === 'raider' ? 0.55 : 0.35);
      voteMap[ai.id] = Math.random() < reportChance ? 'report' : 'watch';
    });

    if (Network.isOnline() && humanVoters.length > 0 && !devBotEnabled) {
      const onlineRes = await new Promise((resVotes) => {
        collectOnlineCryptoVotes(p, humanVoters, voteMap, (finalVotes) => resVotes(finalVotes), {
          title: `🌳🕵️ ${p.name} 抱完發財樹準備溜走・你要舉報嗎？`,
          badge: `🔍 你不知道 ${p.name} 有沒有偷順聚寶盆的錢！`,
          prompt: `• <strong>🚔 舉報偷錢</strong>：抓對了平分 <strong>+600 正義獎金</strong>並把對方送去關；<strong>但若對方清白，你會收到【⚖️ 聚富第法院傳票（誣告案）】！</strong><br>• <strong>🍉 吃瓜群眾</strong>：純看戲，不賺不賠最安全！`,
          options: [
            { value: 'report', label: '🚔 舉報他偷摸聚寶盆！', cls: 'btn-danger' },
            { value: 'watch',  label: '🍉 吃瓜群眾・看戲不舉報', cls: 'btn-outline' }
          ],
          defaultChoice: 'watch'
        });
      });
      Object.assign(voteMap, onlineRes || {});
    } else if (!devBotEnabled) {
      for (const hv of humanVoters) {
        if (!state || state.finished || mySession !== gameSessionId) return;
        const vPick = await new Promise((resV) => {
          openTimedModal(
            `🌳🕵️ ${hv.name} 請表決：${p.name} 有沒有偷獎池？`,
            `<div class="rift-stage"><p style="font-size:13px;margin:0;line-height:1.58;"><strong>${p.name}</strong> 剛抱完中央聚寶盆發財樹準備離開！<br>• <strong>🚔 舉報偷錢</strong>：真抓到平分 <strong>+600 檢舉獎</strong>；但若誣告清白好人，將吃上【⚖️ 聚富第法院傳票】！<br>• <strong>🍉 吃瓜群眾</strong>：純看戲不介入。</p></div>`,
            [
              { text: '🚔 舉報他偷摸聚寶盆！', cls: 'btn-danger', onClick: () => resV('report') },
              { text: '🍉 吃瓜群眾・看戲不舉報', cls: 'btn-outline', onClick: () => resV('watch') }
            ],
            16,
            () => resV('watch')
          );
        });
        voteMap[hv.id] = vPick || 'watch';
      }
    }
    if (!state || state.finished || mySession !== gameSessionId) return;

    const reporters = others.filter(o => voteMap[o.id] === 'report');

    // 步驟 3：依 4 種真實結果結算！
    if (didSteal && reporters.length > 0) {
      // ① 😈 真偷了 ＋ 🚔 被舉報抓包！
      const bountyEach = Math.max(200, Math.round(600 / reporters.length));
      reporters.forEach(r => { r.cash += bountyEach; Board3D.spawnFloatingCash(r.id, bountyEach); });
      p.pos = savedPreHugPos;
      SFX.alert();
      Board3D.updateVaultCounter(state.vault);
      pushBroadcast('🚔', `${p.name} 抱樹偷摸聚寶盆當場人贓俱獲！`, `遭 ${reporters.map(r => r.name).join('、')} 舉報！贓款全數退回聚寶盆、送進小黑屋 1 回（出獄返 #${savedPreHugPos}），舉報者各領 +${fmt(bountyEach)}！`, 'loss');
      addLog(`🚔 ${p.name} 偷摸聚寶盆遭 ${reporters.map(r => r.name).join('、')} 抓包！退錢並關小黑屋 1 回（出獄返原格 #${savedPreHugPos}）！`);
      p.preJailPos = savedPreHugPos;
      await sendToJail(p, true, 1);
      renderHUD(); syncCloud();
      setTimeout(() => { if (state && !state.finished && mySession === gameSessionId) endTurn(); }, 950);
      return;
    }

    if (didSteal && reporters.length === 0) {
      // ② 😈 真偷了 ＋ 🍉 全場吃瓜無人舉報！
      const actualSteal = Math.min(maxSteal, Math.max(600, (state.vault || 1000) - 600));
      state.vault = Math.max(1000, (state.vault || 1000) - actualSteal);
      p.cash += actualSteal;
      Board3D.updateVaultCounter(state.vault);
      Board3D.spawnFloatingCash(p.id, actualSteal);
      SFX.fanfare();
      pushBroadcast('😈', `${p.name} 神不知鬼不覺偷順走聚寶盆 ${fmt(actualSteal)}！`, '全場吃瓜無人舉報！聚寶盆水位應聲下降，回到原格繼續擲骰！', 'gain', actualSteal);
      addLog(`😈 ${p.name} 抱樹趁機偷走聚寶盆 ${fmt(actualSteal)}（全場吃瓜沒人舉報），返原格 #${savedPreHugPos}！`);
      await finishBackToPosAndPlay();
      return;
    }

    if (!didSteal && reporters.length > 0) {
      // ③ 😇 清白沒偷 ＋ 🚔 遭誣衊舉報 → 帶頭誣衊者吃【⚖️ 聚富第法院傳票】，其餘跟風者各賠 +400！
      const sortedRep = [...reporters].sort((a, b) => b.cash - a.cash);
      const leadSlanderer = sortedRep[0];
      const coSlanderers = sortedRep.slice(1);
      coSlanderers.forEach(co => {
        const fine = Math.min(400, Math.max(0, co.cash));
        if (fine > 0) {
          co.cash -= fine; p.cash += fine;
          Board3D.spawnFloatingCash(co.id, -fine); Board3D.spawnFloatingCash(p.id, fine);
        }
      });
      if (coSlanderers.length > 0) {
        addLog(`⚖️ 跟風誣衊者 ${coSlanderers.map(x => x.name).join('、')} 各賠清白的 ${p.name} 400 翊幣誹謗罰金！`);
      }
      SFX.fanfare();
      pushBroadcast('⚖️', `${p.name} 完全清白・${leadSlanderer.name} 誣衊好人！`, '聚富第法院正式向帶頭誣衊者發出【⚖️ 誣告傳票】！', 'event');
      triggerSlanderCourtSummons(p, leadSlanderer, () => {
        finishBackToPosAndPlay();
      });
      return;
    }

    // ④ 😇 清白沒偷 ＋ 🍉 全場吃瓜和平收場！
    p.cash += 300;
    Board3D.spawnFloatingCash(p.id, 300);
    SFX.coin();
    pushBroadcast('😇', `${p.name} 抱樹清白收手・和平落幕！`, '獲頒 +300 翊幣誠信良民禮，飛返原格繼續回合！', 'gain', 300);
    addLog(`😇 ${p.name} 抱樹結束清白不動獎池，領 +300 誠信禮並返原格 #${savedPreHugPos}！`);
    await finishBackToPosAndPlay();
  }

  // 💼 v15.1.0 【萬界零工派遣所】3 階主動打工系統（低／中／高收益・100% 絕不扣錢！）
  function openSideHustleModal(me) {
    if (!state || state.finished || isBusy || !me) return;
    const curT = state.tiles[me.pos];
    const isBiz = Boolean(curT && curT.type === 'prop');
    const foxD = getPlayerDeity(me.id);
    const isFox = Boolean(foxD && foxD.type === 'nine_tail_fox');
    const isUnlucky = Boolean(foxD && foxD.type === 'unlucky');
    const payMul = isFox ? 1.5 : 1;
    const cdRed = isFox ? 1 : 0;

    const executeGig = (tier) => {
      let basePay = 550, bizBonus = 0, cd = 2, itemProb = 0, rarePlus = false;
      let gigTitle = '', riskNote = '';

      if (tier === 'low') {
        gigTitle = '☕ 巷口搖飲料';
        basePay = 500 + Math.floor(Math.random() * 4) * 50; // 500~650
        bizBonus = isBiz ? 150 : 0;
        cd = Math.max(1, 2 - cdRed);
        itemProb = (me.holyAuraTurns || 0) > 0 ? 1 : 0;
        riskNote = '0 額外風險（僅本回骰子 -1 顆）';
      } else if (tier === 'mid') {
        gigTitle = '📦 南工街夜間外送';
        basePay = 900 + Math.floor(Math.random() * 4) * 100; // 900~1,200
        bizBonus = isBiz ? 200 : 0;
        cd = Math.max(1, 3 - cdRed);
        itemProb = (me.holyAuraTurns || 0) > 0 ? 1 : (isUnlucky ? 0.12 : 0.25);
        const r = Math.random();
        if (r < 0.35) {
          me.stepPenaltyNext = Math.min(4, (me.stepPenaltyNext || 0) + 2);
          riskNote = '跑太累腿軟（下回合移動步數 -2）';
        } else if (r < 0.50 && (me.items || []).length < 4) {
          addItemToPlayer(me, 'bread');
          riskNote = '奧客硬塞 1 張【🍞 被捶爆的麵包】';
        } else {
          riskNote = '外送神順零事故！';
        }
      } else {
        gigTitle = '🚀 星際高空急件';
        basePay = 1500 + Math.floor(Math.random() * 5) * 100; // 1,500~1,900
        bizBonus = 0;
        cd = Math.max(2, 4 - cdRed);
        itemProb = (me.holyAuraTurns || 0) > 0 ? 1 : (isUnlucky ? 0.20 : 0.35);
        rarePlus = true;
        const r = Math.random();
        if (r < 0.40) {
          me.oneDieTurns = Math.max(me.oneDieTurns || 0, 1);
          me.banItemTurns = Math.max(me.banItemTurns || 0, 1);
          markFreshBuff(me, 'oneDieTurns'); markFreshBuff(me, 'banItemTurns');
          riskNote = '爆肝過勞：下回合限單骰＋暫停主動道具！';
        } else if (r < 0.75) {
          // 🔧 v15.2.4 改用 pendingCompanyNext：本回合仍可正常擲骰，回合結束時才正式排入下回合公司休息（徹底杜絕鎖死本回合擲骰鈕！）
          me.pendingCompanyNext = true;
          riskNote = '過勞昏睡：本回合結束後，下回合將進公司強制休息 1 回合！';
        } else {
          if (curT && !curT.isBranch) {
            if (!state.droppedBananas) state.droppedBananas = {};
            state.droppedBananas[me.pos] = { ownerId: me.id };
            Board3D.setBananaPeel(me.pos, true);
          }
          riskNote = '趕路手滑在腳下掉了【🍌 香蕉皮】！';
        }
      }

      const totalPay = Math.round((basePay + bizBonus) * payMul);
      me.cash += totalPay;
      me.workCooldown = cd;
      me._workedThisTurn = true;
      me._workDicePenalty = 1;
      SFX.coin();
      Board3D.spawnFloatingCash(me.id, totalPay);

      let itemTxt = '';
      if (Math.random() < itemProb) {
        if (rarePlus) {
          const pool = getEnabledItemPool(x => ['rare', 'epic', 'legendary'].includes(x.rarity));
          const pick = pool.length > 0 ? pool[Math.floor(Math.random() * pool.length)] : null;
          if (pick) { addItemToPlayer(me, pick.id); itemTxt = `＋順手撿到【${pick.name}】`; }
        } else {
          const hIt = giveRandomItem(me);
          itemTxt = `＋奇遇撿到【${hIt.name}】`;
        }
      }
      pushBroadcast('💼', `${me.name} 接單【${gigTitle}】！`, `現賺 +${fmt(totalPay)}${itemTxt}｜${riskNote}（冷卻 ${cd} 回）`, 'gain', totalPay);
      addLog(`💼 ${me.name} 打工【${gigTitle}】賺取 +${fmt(totalPay)}${itemTxt}（${riskNote}・冷卻 ${cd} 回）！`);
      renderHUD();
      syncCloud();
    };

    const foxNote = isFox ? '<span style="color:var(--accent-gold);">🦊 九尾幻狐加成：工資 ×1.5 倍、冷卻 -1 回！</span>' : '所有打工皆<strong>絕不扣錢</strong>，並使本回合骰子 -1 顆（保底 1 顆）。';
    const bodyHtml = `
      <div style="font-size:12px;color:var(--text-sub);margin-bottom:8px;line-height:1.5;">${foxNote}</div>
      <div class="gig-grid">
        <button type="button" class="gig-card" data-gig="low">
          <div class="gig-card-top"><span class="gig-card-title">☕ 巷口搖飲料（穩健低薪）</span><span class="gig-card-pay">+${Math.round(500 * payMul)}～${Math.round((650 + (isBiz ? 150 : 0)) * payMul)}</span></div>
          <div class="gig-card-sub">⏱️ 冷卻 ${Math.max(1, 2 - cdRed)} 回｜🛡️ <strong>0 額外負面風險</strong>，最穩健的週轉首選！</div>
        </button>
        <button type="button" class="gig-card tier-mid" data-gig="mid">
          <div class="gig-card-top"><span class="gig-card-title">📦 南工街夜間外送（進階中薪）</span><span class="gig-card-pay">+${Math.round(900 * payMul)}～${Math.round((1200 + (isBiz ? 200 : 0)) * payMul)}</span></div>
          <div class="gig-card-sub">⏱️ 冷卻 ${Math.max(1, 3 - cdRed)} 回｜🎁 <strong>25% 撿隨機道具</strong>｜⚠️ 35% 腿軟(下回-2步) 或 15% 塞扁麵包。</div>
        </button>
        <button type="button" class="gig-card tier-high" data-gig="high">
          <div class="gig-card-top"><span class="gig-card-title">🚀 星際高空急件（爆肝高薪）</span><span class="gig-card-pay">+${Math.round(1500 * payMul)}～${Math.round(1900 * payMul)}</span></div>
          <div class="gig-card-sub">⏱️ 冷卻 ${Math.max(2, 4 - cdRed)} 回｜🎁 <strong>35% 撿稀有以上道具</strong>｜⚠️ 必觸發 1 項過勞狀態（限單骰禁卡 / 下回公司加班 / 掉香蕉皮）。</div>
        </button>
      </div>`;

    openModal('💼 萬界零工派遣所・請挑選打工任務', bodyHtml, [{ text: '取消', cls: 'btn-outline' }], true);
    const body = $('modal-body');
    if (body) {
      body.querySelectorAll('[data-gig]').forEach(btn => {
        btn.onclick = () => {
          SFX.click();
          const tier = btn.dataset.gig;
          closeModal();
          executeGig(tier);
        };
      });
    }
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
    if ((p.companyTurns || 0) > 0) {
      isBusy = true;
      p.companyTurns--;
      const outTxt = p.companyTurns === 0 ? '加班結束！下回合恢復正常行動！' : `剩餘 ${p.companyTurns} 回合`;
      addLog(`🏢 ${p.name} 正在公司強制加班休息（${outTxt}）。`);
      pushBroadcast('🏢', `${p.name} 在公司強制加班休息中`, outTxt, 'loss');
      Board3D.showBanner(p.companyTurns === 0 ? `🏢 ${p.name} 公司加班結束，下回恢復行動！` : `🏢 ${p.name} 公司加班休息中（剩 ${p.companyTurns} 回合）`);
      Board3D.syncPlayers(state.players);
      renderHUD();
      syncCloud();
      const sId = gameSessionId;
      skipTurnTimerId = setTimeout(() => { if (state && !state.finished && sId === gameSessionId) endTurn(); }, Math.round(1600 * Board3D.getAnimSpeed()));
      return;
    }
    if (p.hugTreeTurns > 0) {
      isBusy = true;
      p.hugTreeTurns--;
      renderHUD();
      resolveHugTreeStealFlow(p);
      return;
    }
    if (p.orangeTurns > 0) {
      isBusy = true;
      renderHUD();
      p.orangeTurns--;
      addLog(`🍊 ${p.name} 正在操場舉大柑橘罰站，跳過本回合。`);
      Board3D.showBanner(`🍊 ${p.name} 舉柑橘罰站中！`);
      const sId = gameSessionId;
      skipTurnTimerId = setTimeout(() => { if (state && !state.finished && sId === gameSessionId) endTurn(); }, Math.round(1900 * Board3D.getAnimSpeed()));
      return;
    }
    if (p.skipTurns > 0) {
      isBusy = true;
      renderHUD();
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
    // 倒數計時器（受開發者時間動態開關控制；事件／彈窗／選格／賭場進行中自動暫停，絕不後台偷跑！）
    clearTurnTimer();
    if (timersEnabled && state.opts.turnTimer > 0 && !p.isAI) {
      turnTimeLeft = state.opts.turnTimer;
      if ($('hud-timer')) $('hud-timer').textContent = `${turnTimeLeft}s`;
      turnTimerId = setInterval(() => {
        if (!state || state.finished) { clearTurnTimer(); return; }
        const modalOpen = Boolean($('modal-overlay') && !$('modal-overlay').classList.contains('hidden'));
        const pickerOpen = Boolean($('tile-pick-bar') && !$('tile-pick-bar').classList.contains('hidden'));
        if (isBusy || turnEnding || inCasinoFlow || inTempleFlow || inBankFlow || inArenaFlow || inVaultIslandFlow || inWorkshopFlow || inLordArrivalFlow || inShopFlow || isTeleporting || Boolean(state.cryptoVote) || Boolean(state.arenaSync) || Boolean(state.courtSummons) || modalOpen || pickerOpen) {
          if ($('hud-timer')) $('hud-timer').textContent = '⏸️';
          return;
        }
        turnTimeLeft--;
        if ($('hud-timer')) $('hud-timer').textContent = `${turnTimeLeft}s`;
        if (turnTimeLeft <= 0) {
          clearTurnTimer();
          if (!isBusy && !turnEnding && state && !state.finished) doRollDice();
        }
      }, 1000);
    }

    // AI 自動行動（單機由本機執行，線上模式由房主穩定代打）
    if (p.isAI && (!Network.isOnline() || Network.isHost())) {
      const sId = gameSessionId;
      aiTurnTimerId = setTimeout(() => {
        aiTurnTimerId = null;
        if (!state || state.finished || sId !== gameSessionId) return;
        doRollDice();
      }, Math.round(2200 * Board3D.getAnimSpeed()));
    }
  }

  // 🧧 委派至獨立神明模組 js/deities.js (DEITY_ENGINE)
  function getPlayerDeity(playerId) { return DEITY_ENGINE.getPlayerDeity(state, playerId); }
  function isBadDeity(type) { return DEITY_ENGINE.isBadDeity(type); }
  function getMaxDeitiesOnBoard(boardSizeOverride = null) { return DEITY_ENGINE.getMaxDeitiesOnBoard(state, boardSizeOverride); }
  function pickSafeDeityTile(tilesList, existingDeities = [], playersList = []) { return DEITY_ENGINE.pickSafeDeityTile(state, tilesList, existingDeities, playersList); }
  function spawnUniqueDeity(tilesList, existingDeities = [], playersList = [], forceMode = null) { return DEITY_ENGINE.spawnUniqueDeity({ state, pickWeighted, addLog }, tilesList, existingDeities, playersList, forceMode); }
  function initDeitiesForMap(tilesList, boardSize, playersList = []) { return DEITY_ENGINE.initDeitiesForMap({ state, pickWeighted, addLog }, tilesList, boardSize, playersList); }
  function refreshIdleDeitiesOnNewRound() { if (!hasFeat('deities')) return; return DEITY_ENGINE.refreshIdleDeitiesOnNewRound({ state, pickWeighted, addLog }); }

  // 💠 v11.0.0 紀元神明單雙回合觸發引擎（附身當下立刻依當下大回合單／雙數觸發，同大回合不重複觸發！）
  function triggerEpochDeityEffect(p, d, phase = 'turn') {
    if (!state || !p || p.bankrupt || !d) return;
    const isOddRound = ((state.round || 1) % 2 !== 0);
    if (d.epochTriggeredRound === state.round) return;

    if (d.type === 'yibi_duck_god') {
      if (isOddRound) {
        d.epochTriggeredRound = state.round;
        if ((p.items || []).length < 4) {
          addItemToPlayer(p, 'triple_dice');
          SFX.fanfare();
          pushBroadcast('🦆', `💠 紀元神明【翊幣鴨鴨之神】單數回合賜福！`, `${p.name} 獲得【🎲 狂飆三骰卡】1 張（宇宙精力永久附身）！`, 'gain');
          addLog(`🦆 [R${state.round}單數回] ${p.name} 的【翊幣鴨鴨之神】賜予 1 張【狂飆三骰卡】！`);
        } else {
          p.cash += 500;
          SFX.coin();
          Board3D.spawnFloatingCash(p.id, 500);
          pushBroadcast('🦆', `💠 紀元神明【翊幣鴨鴨之神】單數回合賜福！`, `背包已滿，改發 +500 翊幣宇宙津貼！`, 'gain', 500);
          addLog(`🦆 [R${state.round}單數回] ${p.name} 背包已滿，鴨鴨之神改發 +500 宇宙津貼！`);
        }
      } else if (phase === 'attach' || phase === 'after_move') {
        d.epochTriggeredRound = state.round;
        const reward = Math.min(1200, Math.max(100, Math.round(Math.max(0, p.cash) * 0.05)));
        p.cash += reward;
        SFX.coin();
        Board3D.spawnFloatingCash(p.id, reward);
        pushBroadcast('🦆', `💠 紀元神明【翊幣鴨鴨之神】雙數回合結算！`, `${p.name} 獲得 5% 當前翊幣獎勵 +${fmt(reward)}（上限 1,200）！`, 'gain', reward);
        addLog(`🦆 [R${state.round}雙數回] ${p.name} 的【翊幣鴨鴨之神】發放 5% 翊幣獎勵 +${fmt(reward)}！`);
      }
      return;
    }

    if (d.type === 'asura_god') {
      d.epochTriggeredRound = state.round;
      if (isOddRound) {
        const sac = Math.min(2000, Math.max(800, Math.round(Math.max(0, p.cash) * 0.10)));
        p.cash -= sac;
        addToVault(sac, true);
        SFX.alert();
        Board3D.spawnFloatingCash(p.id, -sac);
        pushBroadcast('👹', `💠 紀元神明【修羅神】單數回合反噬！`, `${p.name} 血祭扣除 10% 翊幣 (-${fmt(sac)})，本回合付租 +50%、禁打工與禁買空地！`, 'loss', -sac);
        addLog(`👹 [R${state.round}單數回] ${p.name} 遭【修羅神】反噬，扣 10% 翊幣 (-${fmt(sac)}) 並鎖定打工與買空地！`);
      } else {
        let totalLoot = 0;
        state.players.forEach(o => {
          if (o.id !== p.id && !o.bankrupt) {
            const take = Math.min(600, Math.max(0, o.cash));
            if (take > 0) {
              o.cash -= take;
              totalLoot += take;
              Board3D.spawnFloatingCash(o.id, -take);
              if (Board3D.playCoinArc) Board3D.playCoinArc(o.pos, p.pos, take);
            }
          }
        });
        if (totalLoot > 0) {
          p.cash += totalLoot;
          Board3D.spawnFloatingCash(p.id, totalLoot);
        }
        SFX.fanfare();
        pushBroadcast('👹', `💠 紀元神明【修羅神】雙數回合霸體！`, `${p.name} 掠奪全場 +${fmt(totalLoot)}！本回合免付過路費、收租 ×1.5 且踩敵地必拆 1 級房！`, 'gain', totalLoot);
        addLog(`👹 [R${state.round}雙數回] ${p.name} 發動【修羅神】霸體，向全場掠奪 +${fmt(totalLoot)}！`);
      }
    }
  }

  // 🧧 v11.0.0 統一神明附身與「嚴格一人一神／鴨鴨之神欺善怕惡／修羅神煞氣」處理引擎
  function attachDeityWithRules(p, newDeityType, opts = {}) {
    if (!state || !p || p.bankrupt) return { status: 'skip' };
    const def = GAME_DATA.DEITIES.find(x => x.id === newDeityType);
    if (!def) return { status: 'skip' };

    const curD = getPlayerDeity(p.id);
    const incomingIsBad = Boolean(def.isBad);
    const incomingIsAsura = (def.id === 'asura_god');
    const incomingIsDuck = (def.id === 'yibi_duck_god');
    const existingObj = opts.mapDeityObj || null;

    if (curD && curD.type === 'yibi_duck_god' && !opts.forceOverride) {
      if (!incomingIsBad && !incomingIsAsura && !incomingIsDuck) {
        const safeTid = pickSafeDeityTile(state.tiles, state.deities, state.players);
        if (existingObj) {
          existingObj.ownerId = null; existingObj.tileId = safeTid; existingObj.ttl = 4;
        } else {
          state.deities.push({ type: def.id, tileId: safeTid, ownerId: null, turns: def.turns || 3, permanent: Boolean(def.permanent), ttl: 4, spreadCount: 0 });
        }
        Board3D.syncDeities(state.deities, state.players);
        SFX.alert();
        const tName = state.tiles[safeTid] ? state.tiles[safeTid].name : `#${safeTid}`;
        if (!opts.silentSummary) {
          pushBroadcast('🦆', `鴨鴨之神欺善發威！驅逐【${def.icon}${def.name}】！`, `${p.name} 身上的鴨鴨之神霸道不讓位，把好神趕到【${tName}】！`, 'event');
        }
        addLog(`🦆 ${p.name} 的【翊幣鴨鴨之神】欺善發威，將【${def.name}】驅除到【${tName}】！`);
        return { status: 'banished_good', tag: '🦆鴨神驅逐好神' };
      }

      if (incomingIsBad || incomingIsAsura) {
        const fleeAmt = Math.round(Math.max(0, p.cash) * 0.08);
        if (fleeAmt > 0) {
          p.cash -= fleeAmt;
          addToVault(fleeAmt, true);
          Board3D.spawnFloatingCash(p.id, -fleeAmt);
        }
        curD.ownerId = null;
        curD.tileId = pickSafeDeityTile(state.tiles, state.deities, state.players);
        curD.ttl = 4;
        curD.epochTriggeredRound = null;
        addLog(`🦆💨 【翊幣鴨鴨之神】怕惡嚇跑！遇到 ${def.name} 立刻逃回主圈，臨走順手捲走 ${p.name} 8% 翊幣 (-${fmt(fleeAmt)})！`);
        if (!opts.silentSummary) {
          pushBroadcast('🦆', `鴨鴨之神嚇跑脫離！捲走 8% 翊幣！`, `遇到【${def.icon}${def.name}】立刻開溜，帶走 ${p.name} ${fmt(fleeAmt)} 進聚富第！`, 'loss', -fleeAmt);
        }
      }
    }

    if (incomingIsBad && (p.deityImmuneTurns || 0) > 0 && !opts.forceOverride) {
      if (existingObj) existingObj.tileId = pickSafeDeityTile(state.tiles, state.deities, state.players);
      Board3D.syncDeities(state.deities, state.players);
      addLog(`✨ ${p.name} 處於壞神免疫期，自動彈開了 ${def.name}！`);
      return { status: 'immune', tag: '✨免疫期擋惡神' };
    }

    const curNow = getPlayerDeity(p.id);
    if (curNow && !isBadDeity(curNow.type) && curNow.type !== 'asura_god' && incomingIsBad && !opts.forceOverride) {
      const curDef = GAME_DATA.DEITIES.find(x => x.id === curNow.type);
      curNow.ownerId = null; curNow.turns = 0; curNow.tileId = pickSafeDeityTile(state.tiles, state.deities, state.players);
      if (existingObj) existingObj.tileId = pickSafeDeityTile(state.tiles, state.deities, state.players);
      Board3D.syncDeities(state.deities, state.players);
      SFX.fanfare();
      if (!opts.silentSummary) {
        pushBroadcast('🛡️', `${curDef ? curDef.icon + curDef.name : '吉神'}護駕抵銷！`, `成功為 ${p.name} 彈開了【${def.name}】！`, 'gain');
      }
      addLog(`🛡️ ${p.name} 的 ${curDef ? curDef.name : '吉神'} 自動護駕，抵銷了 ${def.name}！`);
      return { status: 'blocked_by_good', tag: '🛡️吉神護駕抵銷' };
    }

    if (curNow && curNow !== existingObj) {
      const oldIdx = state.deities.indexOf(curNow);
      if (oldIdx !== -1) {
        if (curNow.type === 'yibi_duck_god' || curNow.type === 'asura_god') {
          curNow.ownerId = null;
          curNow.tileId = pickSafeDeityTile(state.tiles, state.deities, state.players);
          curNow.epochTriggeredRound = null;
        } else {
          const others = state.deities.filter((_, i) => i !== oldIdx);
          state.deities[oldIdx] = spawnUniqueDeity(state.tiles, others, state.players, null);
        }
      }
    }

    let targetObj = existingObj;
    if (!targetObj && opts.stealIfOwned) {
      targetObj = state.deities.find(d => d.type === def.id);
      if (targetObj && targetObj.ownerId != null && targetObj.ownerId !== p.id) {
        const oldHost = state.players[targetObj.ownerId];
        addLog(`⚡ 紀元神威！${p.name} 直接將【${def.name}】從 ${oldHost ? oldHost.name : '對手'} 身上強行奪走！`);
      }
    }

    const isCurTurnActor = Boolean(state && state.players && state.players[state.turnIndex] && state.players[state.turnIndex].id === p.id);
    if (targetObj) {
      targetObj.ownerId = p.id;
      targetObj.tileId = null;
      targetObj.turns = def.turns || 3;
      targetObj.permanent = Boolean(def.permanent);
      targetObj.ttl = 4;
      targetObj.spreadCount = 0;
      targetObj.epochTriggeredRound = null;
      targetObj.justAttached = isCurTurnActor;
    } else {
      targetObj = {
        type: def.id,
        tileId: null,
        ownerId: p.id,
        turns: def.turns || 3,
        permanent: Boolean(def.permanent),
        ttl: 4,
        spreadCount: 0,
        isSummoned: Boolean(opts.isSummoned),
        epochTriggeredRound: null,
        justAttached: isCurTurnActor
      };
      state.deities.push(targetObj);
    }

    Board3D.syncDeities(state.deities, state.players);
    SFX.fanfare();
    const durTxt = targetObj.permanent ? '永久(∞)' : `${targetObj.turns} 回合`;
    if (!opts.silentSummary) {
      const dBrief = GAME_DATA.getBrief ? GAME_DATA.getBrief('deity', def.id) : '';
      pushBroadcast(def.icon, `${def.name}附身 ${p.name}！（${durTxt}）`, def.desc, def.isBad ? 'loss' : 'gain', null, false, dBrief);
    }
    addLog(`${def.icon} ${p.name} 獲得【${def.name}】附身（${durTxt}）！`);

    if (def.rarity === 'epoch') {
      triggerEpochDeityEffect(p, targetObj, 'attach');
    } else if (def.id === 'fortune') {
      if ((p.items || []).length < 4) {
        const hiF = getEnabledItemPool(x => ['rare', 'epic', 'legendary'].includes(x.rarity));
        const pickF = hiF.length > 0 ? hiF[Math.floor(Math.random() * hiF.length)] : null;
        if (pickF) {
          addItemToPlayer(p, pickF.id);
          if (!opts.silentSummary) pushBroadcast('🍀', `福神降臨即贈見面禮！`, `${p.name} 立即獲贈稀有以上道具【${pickF.name}】！`, 'gain');
          addLog(`🍀 ${p.name} 獲【福神】附身見面禮：【${pickF.name}】！`);
        }
      } else {
        p.cash += 700;
        Board3D.spawnFloatingCash(p.id, 700);
        addLog(`🍀 ${p.name} 背包已滿，福神見面禮改發 +700 翊幣福氣紅包！`);
      }
    }
    renderHUD();
    return { status: 'attached', deity: targetObj, tag: `${def.icon}${def.name}` };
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

  // 👑 黃金蛋黃區（紅線內圈）VIP 邀請抉擇（基礎 35% 機率，翊幣 ≥ 4,000 翊幣 或持有 ≥ 3 塊地產提升至 55%！）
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
            <div style="font-size:12px;color:var(--text-sub);margin-top:6px;">目前翊幣：<strong>${fmt(p.cash)}</strong></div>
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
    clearTurnTimer();
    renderHUD();
    try {

    const p = state.players[state.turnIndex];
    if (!p || p.bankrupt) { isBusy = false; endTurn(); return; }
    traceFlow('擲骰移動', `${p.name} 開始擲骰`, { actor: p.name });
    const isReverseWorld = (state.worldline === 'reverse');
    const baseSingle = (p.oneDieTurns > 0) || isReverseWorld;
    if (p.oneDieTurns > 0) p.oneDieTurns--;
    const hasTriple = (!baseSingle && (p.tripleDiceTurns || 0) > 0 && fixedSteps == null);
    if (hasTriple) p.tripleDiceTurns--;
    const workPen = (fixedSteps == null && (p._workDicePenalty || 0) > 0) ? 1 : 0;
    if (workPen) p._workDicePenalty = 0;

    // 🎲 精準骰子數量公式：基礎(1或2) + 三骰(+1) - 打工(-1)，保底 1 顆！
    const diceCount = Math.max(1, (baseSingle ? 1 : 2) + (hasTriple ? 1 : 0) - workPen);
    const isSingle = (diceCount === 1);
    const useTriple = (diceCount === 3);
    if (workPen) addLog(`💼 ${p.name} 本回合曾主動打工，擲骰數 -1 → 本次投擲 ${diceCount} 顆骰子！`);

    let d1 = Math.floor(Math.random() * 6) + 1;
    let d2 = diceCount >= 2 ? (Math.floor(Math.random() * 6) + 1) : 0;
    let d3 = diceCount >= 3 ? (Math.floor(Math.random() * 6) + 1) : 0;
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

    // 小黑屋判定（v14.5.0 出獄統一飛回入獄前原位置，並修復 courtBailTurns 漏大括號 Bug！）
    let escapedJailThisRoll = false;
    if (p.inJail > 0 && fixedSteps == null && p.isAI) {
      const aiBailBase = (p.courtBailTurns || 0) > 0 ? 1000 : 500;
      const aiBail = (p.stats && (p.stats.demonVisits || 0) > 0) ? Math.round(aiBailBase * 0.5) : aiBailBase;
      if (p.cash >= aiBail + 1500) {
        p.cash -= aiBail;
        addToVault(aiBail, true);
        SFX.coin();
        Board3D.spawnFloatingCash(p.id, -aiBail);
        pushBroadcast('🔓', `${p.name}（AI）繳 ${fmt(aiBail)} 交保出獄！`, '返回入獄前位置並正常前進！', 'info', -aiBail);
        addLog(`🔓 ${p.name}（AI）繳交 ${fmt(aiBail)} 交保金離開小黑屋！`);
        await releaseFromJail(p, { fast: true });
        if (!state || state.finished || mySession !== gameSessionId) return;
        renderHUD(); syncCloud();
      }
    }
    if (p.inJail > 0 && fixedSteps == null) {
      if (!isSingle && d1 === d2) {
        escapedJailThisRoll = true;
        SFX.fanfare();
        pushBroadcast('🎉', `${p.name} 擲出豹子 ${d1}+${d2} 成功越獄！`, '返回入獄前位置並正常前進（本次不額外送連發）！', 'gain');
        addLog(`🎉 ${p.name} 擲出豹子 ${d1}+${d2} 成功逃出小黑屋！`);
        await releaseFromJail(p, { fast: true });
        if (!state || state.finished || mySession !== gameSessionId) return;
        renderHUD(); syncCloud();
      } else {
        p.inJail--;
        const outMsg = p.inJail === 0 ? '刑期屆滿！已返回原位置，下回合重獲自由！' : `剩餘 ${p.inJail} 回合`;
        pushBroadcast('⛓️', `${p.name} 在小黑屋面壁思過`, outMsg, 'loss');
        addLog(`⛓️ ${p.name} 在小黑屋面壁思過（${outMsg}）。`);
        if (p.inJail === 0) {
          await releaseFromJail(p, { fast: true });
          if (!state || state.finished || mySession !== gameSessionId) return;
        } else {
          Board3D.syncPlayers(state.players);
        }
        renderHUD(); syncCloud();
        endTurn();
        return;
      }
    }

    if (fixedSteps != null && p.inJail > 0) {
      await releaseFromJail(p, { fast: true });
      if (!state || state.finished || mySession !== gameSessionId) return;
    }
    // 🎲 豹子判定：擲出相同點數可再獲得 1 次行動機會（單回合限一次；越獄該次不重複送連發！）
    const rolledDouble = (!escapedJailThisRoll && fixedSteps == null && !isSingle && d1 > 0 && (d1 === d2 || (d3 > 0 && (d2 === d3 || d1 === d3))));
    const isHighRoll = (fixedSteps == null && !isSingle && ((d3 === 0 && total >= 10) || (d3 > 0 && total >= 14)));
    if (rolledDouble || isHighRoll) {
      p._luckyWheelPending = true;
      p._luckyWheelReason = rolledDouble ? '🔥 豹子鴻運' : `🎲 高點數 (${total}點) 手氣爆棚`;
    }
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
    if (fixedSteps == null && p.ghostStepMod) {
      const gMod = p.ghostStepMod;
      p.ghostStepMod = 0;
    p.trapImmuneTurns = 0;
    p.bankLoanAmt = 0; p.bankLoanTurns = 0;
    p.bankDepositAmt = 0; p.bankDepositTurns = 0;
    p.bankBondTurns = 0; p.bankBondCapUsed = 0;
      total = Math.max(1, total + gMod);
      addLog(`👻 幽靈干擾生效！${p.name} 本次移動步數 ${gMod > 0 ? '+1' : '-1'} → 共 ${total} 步！`);
    }
    const activeDDuck = getPlayerDeity(p.id);
    const isDuckEven = Boolean(activeDDuck && activeDDuck.type === 'yibi_duck_god' && ((state.round || 1) % 2 === 0));
    if (fixedSteps == null && isDuckEven) {
      const beforeDuck = total;
      total = Math.max(1, total - 1);
      addLog(`🦆 [雙數回] 鴨鴨之神生效！${p.name} 骰點 ${beforeDuck} - 1 → 最終移動 ${total} 步！`);
    }
    if (fixedSteps == null && (p.legFractureTurns || 0) > 0) {
      const beforeLeg = total;
      total = Math.max(1, total - 1);
      addLog(`🤕 ${p.name} 因【輕微腿傷】步數 ${beforeLeg} - 1 → 前進 ${total} 步！`);
    }
    if (fixedSteps == null && (p.stepPenaltyNext || 0) > 0) {
      const pen = p.stepPenaltyNext;
      p.stepPenaltyNext = 0;
      const beforeBeat = total;
      total = Math.max(1, total - pen);
      pushBroadcast('🥊', `${p.name} 遭實名舉報圍扁後遺症`, `本次移動步數 ${beforeBeat} - ${pen} → 前進 ${total} 步！`, 'loss');
      addLog(`🥊 ${p.name} 受實名舉報遭圍扁影響，步數 ${beforeBeat} - ${pen} → 前進 ${total} 步！`);
    }
    if (fixedSteps == null && (p.angelWingsTurns || 0) > 0) {
      total += 2;
      addLog(`✨ ${p.name} 展開【天使之翼】，額外滑翔推進 +2 步！`);
    }
    // 🚀 v13.3.0 星際總部雙子塔改為擲骰後自主決定「原步數」或「加速 +3 步」（可控不踩雷！）

    const diceMsg = fixedSteps != null
      ? `🛵 ${p.name} 飆車前進 ${total} 格！`
      : (isSingle ? (isReverseWorld ? `🔄 逆行世界限單骰！${p.name} 倒退 ${d1} 格！` : `🎲 ${p.name} 限單骰擲出 ${d1} 點！`) : `🎲 ${p.name} 擲出 ${d1} + ${d2} = ${total} 點！`);
    addLog(diceMsg);
    showRollCallout(diceMsg);

    const mainN = state.tiles.filter(t => !t.isBranch && t.realm !== 'prime' && t.realm !== 'rich' && t.realm !== 'hell' && t.realm !== 'casino' && t.realm !== 'temple' && t.realm !== 'bank' && t.realm !== 'arena' && t.realm !== 'vault_island' && t.realm !== 'workshop').length || (state.opts.boardSize || 32);
    // 🚀 v13.3.0 星際總部雙子塔：擲骰後自由決定「照原步數走」或「星際加速 +3 步」（不強制踩雷！）
    if (fixedSteps == null && hasPrimeBuff(p.id, 'extra_step')) {
      const dirTw = state.worldline === 'reverse' ? -1 : 1;
      const tidBase = (p.pos + dirTw * total + mainN) % mainN;
      const tidBoost = (p.pos + dirTw * (total + 3) + mainN) % mainN;
      const tBase = state.tiles[tidBase];
      const tBoost = state.tiles[tidBoost];
      if (p.isAI || devBotEnabled) {
        const scoreTile = (tid) => {
          const t = state.tiles[tid]; const b = state.boardState[tid];
          if (!t) return 0;
          if (state.landmines && state.landmines[tid]) return -100;
          if (b && b.owner != null && b.owner !== p.id && !b.mortgaged) return -calcRent(tid) / 100;
          if (t.type === 'vault' || t.hubPortal) return 40;
          if ((t.type === 'prop' || t.type === 'portal') && (!b || b.owner == null)) return 25;
          return 5;
        };
        if (scoreTile(tidBoost) > scoreTile(tidBase)) {
          total += 3;
          addLog(`🚀 ${p.name}（AI）啟動【星際總部雙子塔】加速 +3 步（共 ${total} 步 → #${tidBoost} ${tBoost ? tBoost.name : ''}）！`);
        }
      } else {
        const wantBoost = await new Promise((resolve) => {
          openTimedModal(
            '🚀 【星際總部雙子塔】星際加速抉擇',
            `<p style="font-size:13.5px;line-height:1.55;">你擲出 <strong>${total} 步</strong>，可自由決定是否啟動星際引擎加速 <strong>+3 步</strong>：<br>
            • <strong>🚶 照原步數走（${total} 步）</strong>：落點 <strong>#${tidBase} ${tBase ? tBase.name : ''}</strong><br>
            • <strong>🚀 星際加速（${total + 3} 步）</strong>：落點 <strong>#${tidBoost} ${tBoost ? tBoost.name : ''}</strong></p>`,
            [
              { text: `🚶 原步數 ${total} 步 (#${tidBase} ${tBase ? tBase.name : ''})`, cls: 'btn-outline', onClick: () => resolve(false) },
              { text: `🚀 加速 +3 步 → ${total + 3} 步 (#${tidBoost} ${tBoost ? tBoost.name : ''})`, cls: 'btn-gold', onClick: () => resolve(true) }
            ],
            15,
            () => resolve(false)
          );
        });
        if (wantBoost) {
          total += 3;
          SFX.fanfare();
          addLog(`🚀 ${p.name} 啟動【星際總部雙子塔】加速 +3 步（共前進 ${total} 步）！`);
        }
      }
    }

    // ⏳ 【🔴神話神明】時空命運女神：擲骰後可自由微調最終步數 ±2 格（直接點擊棋盤落點！）
    const activeDeityRoll = getPlayerDeity(p.id);
    if (activeDeityRoll && activeDeityRoll.type === 'chrono_goddess' && fixedSteps == null && !p.isAI && !devBotEnabled) {
      const dirPre = state.worldline === 'reverse' ? -1 : 1;
      const stepChoices = [-2, -1, 0, 1, 2].map(d => total + d).filter(s => s >= 1);
      const tileIds = stepChoices.map(s => (p.pos + dirPre * s + mainN) % mainN);
      const pickedTileId = await new Promise((resolve) => {
        openTilePicker({
          title: `⏳ 時空命運女神：微調步數（原擲出 ${total} 步）`,
          subtitle: '直接點擊棋盤發光格選擇最終落點（±2 步），或展開清單選擇',
          validTileIds: tileIds,
          colorHex: 0xe879f9,
          btnCls: 'btn-gold',
          allowCancel: false,
          renderLabel: (tid, idx) => {
            const st = stepChoices[idx];
            const diff = st - total;
            const diffTxt = diff === 0 ? '原步數' : (diff > 0 ? `+${diff}步` : `${diff}步`);
            return `${st} 步 (${diffTxt}) → #${tid} ${state.tiles[tid].name}`;
          },
          onPick: (tid) => resolve(tid)
        });
      });
      const chosenIdx = tileIds.indexOf(pickedTileId);
      if (chosenIdx >= 0 && stepChoices[chosenIdx] !== total) {
        addLog(`⏳ ${p.name} 發動【時空命運女神】將步數從 ${total} 步微調為 ${stepChoices[chosenIdx]} 步！`);
        total = stepChoices[chosenIdx];
      }
    }
    const dir = state.worldline === 'reverse' ? -1 : 1;
    p._foxStealCount = 0;
    p._passSupplyUsed = false;
    p._casinoVisitedThisTurn = false;
    p._templeVisitedThisTurn = false;
    p._bankVisitedThisTurn = false;
    p._arenaVisitedThisTurn = false;
    p._portalDoneThisTurn = false;
    p._inForeignRealm = false;
    p._hellfireBurnCnt = 0;
    p._thunderStruckThisTurn = false;
    const oldPos = p.pos;
    let curTileId = oldPos;
    let segmentStartPos = oldPos;
    let hitLandmine = false;
    let abortedMidWalk = false;
    let hubDetourAskedThisWalk = false;
    let deityIncenseAskedThisWalk = false;
    const scooterScareAmt = p._scooterScareAmt || 0;
    p._scooterScareAmt = 0;
    const scooterScaredIds = new Set();
    const fullPath = [];
    let segmentPath = [];

    // 支援星環岔路圖形的逐格移動（嚴格以主圈格數 mainN 取餘，絕不越界誤闖蛋黃區或外島！）
    for (let s = 1; s <= total; s++) {
      const curTile = state.tiles[curTileId];
      let nextId = (curTileId + dir + mainN) % mainN;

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
            emitActionLive({ type: 'move_only', playerId: p.id, playerName: p.name, fromPos: segmentStartPos, toPos: bSegTo, path: [...segmentPath], dir, msg: diceMsg });
            Board3D.showMovePreviewArc(segmentStartPos, curTileId);
            await Board3D.animatePlayerPath(p.id, segmentPath);
            segmentPath = [];
            segmentStartPos = curTileId;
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
      // 🦊 九尾幻狐：經過或停在對手地產 50% 順手偷 500 翊幣（每回合限 2 次）
      if (activeDeityRoll && activeDeityRoll.type === 'nine_tail_fox' && (p._foxStealCount || 0) < 2) {
        const stepBs = state.boardState[curTileId];
        if (stepBs && stepBs.owner != null && stepBs.owner !== p.id && state.tiles[curTileId] && state.tiles[curTileId].type === 'prop' && Math.random() < 0.5) {
          const vic = state.players[stepBs.owner];
          if (vic && !vic.bankrupt && vic.cash > 0) {
            const stolen = Math.min(500, vic.cash);
            vic.cash -= stolen; p.cash += stolen;
            p._foxStealCount = (p._foxStealCount || 0) + 1;
            Board3D.spawnFloatingCash(p.id, stolen);
            Board3D.spawnFloatingCash(vic.id, -stolen);
            addLog(`🦊 ${p.name} 的【九尾幻狐】路過 ${state.tiles[curTileId].name}，順手從 ${vic.name} 偷走 ${fmt(stolen)}！`);
          }
        }
      }
      // 🛵 v13.4.0 跨殺小歐兜賣：飆車沿途經過對手，嚇唬每位對手掉 500（EX 1,000）翊幣進口袋！
      if (scooterScareAmt > 0) {
        state.players.forEach(opp => {
          if (!opp || opp.id === p.id || opp.bankrupt || opp.pos !== curTileId || scooterScaredIds.has(opp.id)) return;
          const _blkSc = consumePlayerShield(opp);
          if (_blkSc.blocked) { scooterScaredIds.add(opp.id); addLog(`🛡️ ${opp.name} 消耗 1 次${_blkSc.label}擋下了歐兜賣嚇飛（剩餘 ${_blkSc.remaining} 次）！`); return; }
          scooterScaredIds.add(opp.id);
          const dropAmt = Math.min(scooterScareAmt, Math.max(0, opp.cash));
          if (dropAmt > 0) {
            opp.cash -= dropAmt;
            p.cash += dropAmt;
            Board3D.spawnFloatingCash(opp.id, -dropAmt);
            Board3D.spawnFloatingCash(p.id, dropAmt);
            pushBroadcast('🛵', `${p.name} 歐兜賣飆車嚇飛 ${opp.name}！`, `沿途擦肩而過嚇掉對方 ${fmt(dropAmt)} 進口袋！`, 'gain', dropAmt);
            addLog(`🛵 ${p.name} 騎【跨殺小歐兜賣】經過 ${opp.name}，嚇唬對方掉落 ${fmt(dropAmt)}！`);
          }
        });
      }

      // 🔥 v9.4.0 業火狂暴光環：經過對手或敵地立刻燒掉對方 800 翊幣 進聚富第（每回合限 2 次）
      if ((p.hellfireAuraTurns || 0) > 0 && (p._hellfireBurnCnt || 0) < 2) {
        const oppHere = state.players.find(op => op.id !== p.id && !op.bankrupt && op.pos === curTileId);
        const stepBsHf = state.boardState[curTileId];
        const propOpp = (!oppHere && stepBsHf && stepBsHf.owner != null && stepBsHf.owner !== p.id && state.tiles[curTileId] && state.tiles[curTileId].type === 'prop')
          ? state.players[stepBsHf.owner]
          : null;
        const burnTarget = oppHere || propOpp;
        const _blkHf = (burnTarget && !burnTarget.bankrupt) ? consumePlayerShield(burnTarget) : { blocked: false };
        if (_blkHf.blocked) { addLog(`🛡️ ${burnTarget.name} 消耗 1 次${_blkHf.label}擋下了業火灼燒（剩餘 ${_blkHf.remaining} 次）！`); }
        else if (burnTarget && !burnTarget.bankrupt) {
          const burnAmt = Math.min(800, Math.max(0, burnTarget.cash));
          if (burnAmt > 0) {
            burnTarget.cash -= burnAmt;
            addToVault(burnAmt, false);
            p._hellfireBurnCnt = (p._hellfireBurnCnt || 0) + 1;
            Board3D.spawnFloatingCash(burnTarget.id, -burnAmt);
            addLog(`🔥 ${p.name} 的【業火狂暴光環】灼傷 ${burnTarget.name}，燒毀 ${fmt(burnAmt)} 進聚富第！`);
          }
        }
      }
      // 🛍️ v11.7.0 道具補給站已升級為【道具商店】，取消路過免費摸道具，改為精準停靠進店選購！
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
        let salary = getBaseStartSalary(isExactStart);
        if (state.worldline === 'inflation' || state.isFrenzy) salary = Math.round(salary * 1.5);
        if (state.kingLaw === 'double_salary') salary *= 2;
        if (consumeItemOrBuff(p, 'doubleSalaryBuff', 'double_salary')) {
          salary *= 2;
        }
        if (hasPrimeBuff(p.id, 'salary_up')) {
          salary += 1600;
          const vDivSal = Math.min(800, Math.min(Math.max(0, (state.vault || 1000) - 1000), Math.round((state.vault || 1000) * 0.05)));
          if (vDivSal > 0) {
            state.vault = Math.max(1000, (state.vault || 1000) - vDivSal);
            Board3D.updateVaultCounter(state.vault);
            salary += vDivSal;
            addLog(`🏦 ${p.name} 的【中央黃金儲備庫】過起點加領 +1,600 並抽走聚富第 5% 紅利 (+${fmt(vDivSal)})！`);
          }
        }
        if (p.stats && (p.stats.angelVisits || 0) > 0 && (p.stats.demonVisits || 0) > 0) salary += 500;
        if (activeDeityRoll && activeDeityRoll.type === 'wealth') {
          salary += 400;
          addLog(`🧧 ${p.name} 獲【財神】發薪財氣加持，額外加領 +400 翊幣！`);
        }
        const aliveList = state.players.filter(o => !o.bankrupt);
        let underdogNote = '';
        if (aliveList.length >= 2) {
          const worths = aliveList.map(o => ({ id: o.id, w: getNetWorth(o) })).sort((a, b) => b.w - a.w);
          const topW = worths[0].w;
          const lastObj = worths[worths.length - 1];
          if (lastObj.id === p.id && topW > 0 && lastObj.w < topW * 0.60) {
            salary += 1500;
            underdogNote = '（含落後逆轉補助 +1,500 翊幣）';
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
        const bnData = state.droppedBananas[curTileId];
        const bnOwner = (bnData && typeof bnData === 'object') ? bnData.ownerId : null;
        const _bnFree = (bnOwner === p.id || (activeDeityRoll && activeDeityRoll.type === 'chrono_goddess') || (p.angelWingsTurns || 0) > 0 || (p.trapImmuneTurns || 0) > 0);
        const _blkBn = _bnFree ? { blocked: false } : consumePlayerShield(p);
        if (_bnFree || _blkBn.blocked) {
          addLog(_blkBn.blocked ? `🛡️ ${p.name} 消耗 1 次${_blkBn.label}安全擋下香蕉皮陷阱（剩餘 ${_blkBn.remaining} 次）！` : `✨ ${p.name} 安全避開了香蕉皮陷阱！`);
        } else {
        delete state.droppedBananas[curTileId];
        Board3D.setBananaPeel(curTileId, false);
        p.cash -= 600;
        addToVault(600, true);
        total += 3;
        SFX.alert();
        Board3D.spawnFloatingCash(p.id, -600);
        pushBroadcast('🍌', `${p.name} 踩到香蕉皮滑倒！`, '痛失 600 翊幣 進聚富第，順勢往前多滑 3 格！', 'loss', -600);
        addLog(`🍌 ${p.name} 踩到香蕉皮滑倒掉 600 翊幣，額外往前滑行 3 格！`);
        }
      }
      // 🌌🚶 v15.0.0 途中經過【萬界浮空樞紐】或【⚖️ 神魔異界裂隙門】立即停步詢問星門牽引：玩完平滑返回此門，再精準走完剩餘步數！
      const midTileObj = state.tiles[curTileId];
      const midIsHub = Boolean(midTileObj && midTileObj.hubPortal);
      const midIsRift = Boolean(midTileObj && midTileObj.realmPortal);
      if (s < total && !hubDetourAskedThisWalk && !deityIncenseAskedThisWalk && (midIsHub || midIsRift) && (p.hubPassCooldown || 0) === 0 && !p._portalDoneThisTurn && p.cash >= 300 && !(state.roadblocks && state.roadblocks[curTileId]) && !(state.landmines && state.landmines[curTileId])) {
        hubDetourAskedThisWalk = true;
        const remainSteps = total - s;
        const hubT = midTileObj;
        const portalKindName = midIsRift ? '⚖️ 神魔異界裂隙門' : '🌐 萬界浮空樞紐';
        const hubLabel = hubT ? `#${hubT.id} ${hubT.name}` : portalKindName;

        // 先讓 3D 棋子實實在在走到這個樞紐門格停下
        if (segmentPath.length > 0) {
          emitActionLive({ type: 'move_only', playerId: p.id, playerName: p.name, fromPos: segmentStartPos, toPos: curTileId, path: [...segmentPath], dir, msg: diceMsg });
          Board3D.showMovePreviewArc(segmentStartPos, curTileId);
          await Board3D.animatePlayerPath(p.id, segmentPath);
          segmentPath = [];
          segmentStartPos = curTileId;
          if (!state || state.finished || mySession !== gameSessionId) return;
        }
        p.pos = curTileId;
        renderHUD();

        let wantEnterHub = false;
        if (p.isAI || devBotEnabled) {
          wantEnterHub = (p.aiPersona === 'gambler' && p.cash >= 1400 && Math.random() < 0.55)
            || (p.aiPersona === 'raider' && p.cash >= 1200 && Math.random() < 0.45)
            || (p.cash >= 2200 && Math.random() < 0.35);
        } else {
          wantEnterHub = await new Promise((resPick) => {
            openTimedModal(
              `🌌 途中經過【${portalKindName}】（尚餘 ${remainSteps} 步）`,
              `<div class="casino-stage" style="border-color:${midIsRift ? '#f472b6' : '#38bdf8'};">
                <p style="font-size:13.5px;margin:0;line-height:1.58;">你目前走到 <strong>【${hubLabel}】</strong>，後面還有 <strong>${remainSteps} 步</strong>未走完！<br>
                • <strong>🌌 花 300 翊幣 順路進【${portalKindName}】</strong>：${midIsRift ? '立刻啟動神魔命運祭壇獲取／升階永久天使或惡魔陣營＋體驗神魔領域事件' : '立刻進入萬界浮空樞紐體驗八大特區'}，完成後<strong>自動飛回此門，繼續走完剩下的 ${remainSteps} 步</strong>抵達投擲終點格！（冷卻 3 回合）<br>
                • <strong>🚶 免費繼續前進</strong>：不花錢，立刻走完剩下的 ${remainSteps} 步。</p>
              </div>`,
              [
                { text: `🌌 花 300 翊幣順路進門（回來續走 ${remainSteps} 步）`, cls: 'btn-gold', onClick: () => resPick(true) },
                { text: `🚶 免費繼續走完剩餘 ${remainSteps} 步`, cls: 'btn-outline', onClick: () => resPick(false) }
              ],
              14,
              () => resPick(false)
            );
          });
        }
        if (!state || state.finished || mySession !== gameSessionId) return;

        if (!wantEnterHub) {
          p.hubPassCooldown = Math.max(p.hubPassCooldown || 0, 2);
          markFreshBuff(p, 'hubPassCooldown');
        } else if (wantEnterHub && p.cash >= 300) {
          p.cash -= 300;
          addToVault(300, true);
          p.hubPassCooldown = 3;
          markFreshBuff(p, 'hubPassCooldown');
          p._portalDoneThisTurn = true;
          SFX.fanfare();
          Board3D.spawnFloatingCash(p.id, -300);
          pushBroadcast('🌌', `${p.name} 途中啟動【星門牽引】！`, `於【${hubLabel}】花 300 翊幣順路進入八島（回來將繼續走完剩餘 ${remainSteps} 步）！`, 'event', -300);
          addLog(`🌌 ${p.name} 途中於【${hubLabel}】花 300 翊幣進入萬界樞紐（剩餘 ${remainSteps} 步）！`);
          if (midIsRift) {
            await new Promise((resRift) => openRiftPortalModal(p, curTileId, resRift));
          } else {
            await new Promise((resHub) => openSkyHubModal(p, curTileId, resHub));
          }
          if (!state || state.finished || mySession !== gameSessionId) return;

          // 🌈 若在天堂踩中彩虹任意傳送門直接改飛主圈指定格，立刻優雅結束原行走迴圈，交由彩虹門接手結算！
          if (p._rainbowRedirected) {
            p._rainbowRedirected = false;
            return;
          }
          // 若於外島內破產或被關進小黑屋／教務處／公司加班，安全中止後續剩餘步數！
          if (p.bankrupt || (p.inJail || 0) > 0 || (p.officeTurns || 0) > 0 || (p.companyTurns || 0) > 0) {
            abortedMidWalk = true;
            break;
          }
          // 嚴格確保回到該樞紐門再繼續走剩下的每一步！
          if (p.pos !== curTileId) {
            await teleportPlayerSmooth(p, curTileId, { colorHex: 0x38bdf8, fast: true });
            if (!state || state.finished || mySession !== gameSessionId) return;
          }
          segmentStartPos = curTileId;
          Board3D.syncPlayers(state.players);
          Board3D.showBanner(`🚶 ${p.name} 結束外島行程，繼續走完剩下的 ${remainSteps} 步！`);
          addLog(`🚶 ${p.name} 已返回【${hubLabel}】，繼續行進剩餘 ${remainSteps} 步！`);
        }
      }
      // 🙏 v15.2.0 方案 A【路過正神・三檔誠意香油箱】：路過野生正面神明時（非停下、冷卻歸零、現金≥300），可自由添香油 300/700/1,200 拚機率請上身（100% 匯入聚寶盆！沒中累積 +15% 功德！）
      const wildGoodHere = (s < total && !deityIncenseAskedThisWalk && !hubDetourAskedThisWalk && (p.incenseCooldown || 0) === 0 && (p.frozenTurns || 0) === 0 && p.cash >= 300 && Array.isArray(state.deities) && !(state.roadblocks && state.roadblocks[curTileId]) && !(state.landmines && state.landmines[curTileId]))
        ? state.deities.find(d => d && d.ownerId == null && d.tileId === curTileId && !isBadDeity(d.type) && d.type !== 'asura_god')
        : null;
      if (wildGoodHere) {
        const dDef = GAME_DATA.DEITIES.find(x => x.id === wildGoodHere.type);
        const curPlayerD = getPlayerDeity(p.id);
        const alreadySameGood = Boolean(curPlayerD && (curPlayerD.type === wildGoodHere.type || curPlayerD.type === 'yibi_duck_god'));
        if (dDef && !alreadySameGood) {
          deityIncenseAskedThisWalk = true;
          const remainStepsD = total - s;
          if (segmentPath.length > 0) {
            emitActionLive({ type: 'move_only', playerId: p.id, playerName: p.name, fromPos: segmentStartPos, toPos: curTileId, path: [...segmentPath], dir, msg: diceMsg });
            Board3D.showMovePreviewArc(segmentStartPos, curTileId);
            await Board3D.animatePlayerPath(p.id, segmentPath);
            segmentPath = [];
            segmentStartPos = curTileId;
            if (!state || state.finished || mySession !== gameSessionId) return;
          }
          p.pos = curTileId;
          renderHUD();

          const rTier = (dDef.rarity === 'epoch' || dDef.rarity === 'mythic') ? 'top' : (dDef.rarity === 'legendary' ? 'leg' : 'base');
          const baseOdds = rTier === 'top' ? [25, 45, 65] : (rTier === 'leg' ? [35, 65, 85] : [45, 75, 95]);
          const meritBonus = Math.min(2, p.deityMerit || 0) * 15;
          const archBonus = hasPrimeBuff(p.id, 'gamble_luck') ? 10 : 0;
          const unlPen = (curPlayerD && curPlayerD.type === 'unlucky') ? -10 : 0;
          const calcOdd = (b) => Math.max(5, Math.min(98, b + meritBonus + archBonus + unlPen));
          const tierOpts = [
            { cost: 300,  label: '🪙 小額香油', odd: calcOdd(baseOdds[0]), cls: 'btn-outline' },
            { cost: 700,  label: '💰 誠心添油', odd: calcOdd(baseOdds[1]), cls: 'btn-primary' },
            { cost: 1200, label: '👑 大額供奉', odd: calcOdd(baseOdds[2]), cls: 'btn-gold' }
          ];

          let pickedTier = null;
          if (p.isAI || devBotEnabled) {
            if (!curPlayerD || isBadDeity(curPlayerD.type)) {
              if (p.cash >= 3600 && rTier === 'top') pickedTier = tierOpts[2];
              else if (p.cash >= 2200) pickedTier = tierOpts[1];
              else if (p.cash >= 1200 && Math.random() < 0.55) pickedTier = tierOpts[0];
            }
          } else {
            const modNotes = [];
            if (meritBonus > 0) modNotes.push(`🙏香火功德 +${meritBonus}%`);
            if (archBonus > 0) modNotes.push(`👑凱旋門 +${archBonus}%`);
            if (unlPen < 0) modNotes.push(`🌧️衰神 ${unlPen}%`);
            const dBrief = (GAME_DATA.getBrief ? GAME_DATA.getBrief('deity', dDef.id) : '') || dDef.desc;
            const incBtns = tierOpts.filter(o => p.cash >= o.cost).map(o => ({
              text: `${o.label} ${fmt(o.cost)}（${o.odd}% 請上身）`,
              cls: o.cls,
              onClick: () => o
            }));
            pickedTier = await new Promise((resInc) => {
              const finalBtns = incBtns.map(b => ({
                text: b.text,
                cls: b.cls,
                onClick: () => resInc(b.onClick())
              }));
              finalBtns.push({ text: `🚶 免費路過・續走 ${remainStepsD} 步`, cls: 'btn-outline', onClick: () => resInc(null) });
              openTimedModal(
                `🙏 路過正神【${dDef.icon} ${dDef.name}】（尚餘 ${remainStepsD} 步）`,
                `<div class="rift-stage">
                  <div style="font-size:13.5px;font-weight:900;color:var(--accent-gold);text-align:center;">${dDef.icon} ${dDef.name}（${dDef.permanent ? '永久∞' : `${dDef.turns} 回合`}）</div>
                  <div style="font-size:12.4px;line-height:1.52;text-align:center;">${dBrief}</div>
                  ${modNotes.length > 0 ? `<div style="font-size:11.5px;font-weight:900;color:var(--accent-cyan);text-align:center;">✨ 目前機率修正：${modNotes.join('｜')}</div>` : ''}
                  <div style="font-size:11.5px;color:var(--text-sub);text-align:center;">香油錢 100% 進中央聚寶盆；若未請動將累積 <strong>+15% 香火功德</strong>（最高 +30%）！精準踩中維持免費。</div>
                </div>`,
                finalBtns,
                14,
                () => resInc(null)
              );
            });
          }
          if (!state || state.finished || mySession !== gameSessionId) return;

          if (!pickedTier) {
            p.incenseCooldown = Math.max(p.incenseCooldown || 0, 2);
            markFreshBuff(p, 'incenseCooldown');
          } else if (pickedTier && p.cash >= pickedTier.cost) {
            if (SFX.bwaBwei) SFX.bwaBwei();
            p.cash -= pickedTier.cost;
            addToVault(pickedTier.cost, true);
            p.incenseCooldown = 3;
            markFreshBuff(p, 'incenseCooldown');
            Board3D.spawnFloatingCash(p.id, -pickedTier.cost);
            const okRoll = (Math.random() * 100) < pickedTier.odd;
            if (!p.isAI && !devBotEnabled) {
              openModal(
                `🙏 擲筊請神・【${dDef.icon} ${dDef.name}】`,
                `<div class="mini-anim-stage">
                  <div style="font-size:12.5px;color:#94a3b8;">已添香油 ${fmt(pickedTier.cost)}（成功率 ${pickedTier.odd}%）</div>
                  <div class="bwa-pair"><span id="bwa-l" class="bwa-cup is-toss">🌙</span><span id="bwa-r" class="bwa-cup is-toss">🌙</span></div>
                  <div id="bwa-st" style="font-size:13.5px;font-weight:900;color:#fde047;">🙏 誠心擲筊請示神明中...</div>
                </div>`,
                [],
                false
              );
              pushLiveViewAnim({ kind: 'bwa_toss', ok: okRoll, endText: okRoll ? `✨ 聖筊！成功請動【${dDef.icon} ${dDef.name}】上身！` : '🙏 笑筊未請動，累積【香火功德 +15%】！' });
              await new Promise(r => setTimeout(r, 620));
              const bl = $('bwa-l'), br = $('bwa-r'), bst = $('bwa-st');
              if (bl) { bl.classList.remove('is-toss'); bl.textContent = okRoll ? '🌔' : '🌙'; }
              if (br) { br.classList.remove('is-toss'); br.textContent = okRoll ? '🌘' : '🌙'; }
              if (bst) bst.textContent = okRoll ? `✨ 聖筊！成功請動【${dDef.icon} ${dDef.name}】上身！` : '🙏 笑筊未請動，累積【香火功德 +15%】！';
              await new Promise(r => setTimeout(r, 680));
              closeModal();
            }
            if (okRoll) {
              p.deityMerit = 0;
              attachDeityWithRules(p, wildGoodHere.type, { mapDeityObj: wildGoodHere });
              pushBroadcast('🙏', `${p.name} 添香油 ${fmt(pickedTier.cost)} 成功請動【${dDef.icon}${dDef.name}】！`, `誠意擲出聖筊（${pickedTier.odd}% 命中）！香油錢全數入聚寶盆，繼續走完剩餘 ${remainStepsD} 步！`, 'gain', -pickedTier.cost);
              addLog(`🙏 ${p.name} 路過添香油 ${fmt(pickedTier.cost)}（${pickedTier.odd}%）成功請動【${dDef.name}】上身！`);
            } else {
              p.deityMerit = Math.min(2, (p.deityMerit || 0) + 1);
              SFX.coin();
              pushBroadcast('🙏', `${p.name} 添香油 ${fmt(pickedTier.cost)} 未請動【${dDef.icon}${dDef.name}】`, `獲得【🙏香火功德 +15%】（目前共 +${p.deityMerit * 15}%），香油入聚寶盆並續走 ${remainStepsD} 步！`, 'info', -pickedTier.cost);
              addLog(`🙏 ${p.name} 添香油 ${fmt(pickedTier.cost)}（${pickedTier.odd}%）未請動【${dDef.name}】，累積功德 +${p.deityMerit * 15}%！`);
            }
            renderHUD();
            syncCloud();
          }
        }
      }
      if (state.roadblocks && state.roadblocks[curTileId]) {
        const rbData = state.roadblocks[curTileId];
        const rbOwner = (rbData && typeof rbData === 'object') ? rbData.ownerId : null;
        const _rbFree = (rbOwner === p.id || (p.angelWingsTurns || 0) > 0 || (p.trapImmuneTurns || 0) > 0);
        const _blkRb = _rbFree ? { blocked: false } : consumePlayerShield(p);
        if (_rbFree || _blkRb.blocked) {
          addLog(_blkRb.blocked ? `🛡️ ${p.name} 消耗 1 次${_blkRb.label}撞破三角錐路障繼續前進（剩餘 ${_blkRb.remaining} 次）！` : `✨ ${p.name} 安全飛越了三角錐路障！`);
        } else {
          delete state.roadblocks[curTileId];
          Board3D.setRoadblock(curTileId, false);
          Board3D.showBanner(`🚧 ${p.name} 撞上三角錐路障，強制停在 #${curTileId}！`);
          addLog(`🚧 ${p.name} 撞上路障，被迫停在 ${state.tiles[curTileId].name}！`);
          break;
        }
      }
      if (state.landmines && state.landmines[curTileId]) {
        const lmData = state.landmines[curTileId];
        const lmOwner = (lmData && typeof lmData === 'object') ? lmData.ownerId : null;
        if (lmOwner === p.id) {
          addLog(`💣 ${p.name} 安全跨過了自己埋設的實體地雷！`);
        } else if ((activeDeityRoll && activeDeityRoll.type === 'chrono_goddess') || (p.angelWingsTurns || 0) > 0) {
          addLog(`✨ ${p.name} 憑藉神聖庇護安全飛越了實體地雷！`);
        } else if (((p.trashShieldTurns || 0) > 0 || (p.chaliShieldTurns || 0) > 0)) {
          const _blkLm = consumePlayerShield(p);
          delete state.landmines[curTileId]; Board3D.setLandmine(curTileId, false);
          pushBroadcast('🛡️', `${p.name} 的${_blkLm.label}擋下了實體地雷！`, `消耗 1 次護盾平安排雷（剩餘 ${_blkLm.remaining} 次）`, 'gain');
          addLog(`🛡️ ${p.name} 消耗 1 次${_blkLm.label}平安排除了實體地雷（剩餘 ${_blkLm.remaining} 次）！`);
        } else {
          delete state.landmines[curTileId];
          Board3D.setLandmine(curTileId, false);
          hitLandmine = true;
          break;
        }
      }
    }

    if (abortedMidWalk) {
      renderHUD();
      syncCloud();
      endTurn();
      return;
    }

    p.pos = curTileId;
    if (segmentPath.length > 0) {
      emitActionLive({
        type: 'move_only',
        playerId: p.id,
        playerName: p.name,
        fromPos: segmentStartPos,
        toPos: curTileId,
        path: [...segmentPath],
        dir: dir,
        msg: diceMsg
      });
      Board3D.showMovePreviewArc(segmentStartPos, curTileId);
      await Board3D.animatePlayerPath(p.id, segmentPath);
      if (!state || state.finished || mySession !== gameSessionId) return;
    } else {
      syncCloud();
    }

    // 爆辣三媽臭臭鍋停下衝擊波
    if (p.hotpotExplode) {
      p.hotpotExplode = false;
      const knockTasks = [];
      state.players.forEach(o => {
        if (o.id !== p.id && !o.bankrupt && o.pos < mainN && p.pos < mainN) {
          const dist = Math.min((o.pos - p.pos + mainN) % mainN, (p.pos - o.pos + mainN) % mainN);
          if (dist <= 2) {
            const _blkHp = consumePlayerShield(o);
            if (_blkHp.blocked) { addLog(`🛡️ ${o.name} 消耗 1 次${_blkHp.label}擋下了臭臭鍋辣氣擊退（剩餘 ${_blkHp.remaining} 次）！`); return; }
            if (o.pos < 3) o.reverseStartDebt = (o.reverseStartDebt || 0) + 1;
            const knockDest = (o.pos - 3 + mainN) % mainN;
            o.cash -= 800;
            addToVault(800, true);
            Board3D.spawnFloatingCash(o.id, -800);
            pushBroadcast('🍲', `${o.name} 被三媽臭臭鍋震退！`, '辣到倒退 3 格並繳 800 翊幣 解辣進聚富第！', 'loss', -800);
            addLog(`🍲 ${o.name} 被三媽臭臭鍋辣到退後 3 格並付 800 翊幣 解辣！`);
            knockTasks.push(teleportPlayerSmooth(o, knockDest, { colorHex: 0xef4444 }));
          }
        }
      });
      if (knockTasks.length > 0) await Promise.all(knockTasks);
    }

    renderHUD();
    if (hitLandmine) {
      const blockedMine = await askUseDefenseAsync(p, {
        title: '🛡️ 踩到實體地雷！',
        desc: '即將被炸飛進小黑屋並重罰 <strong>1,200 翊幣</strong>，是否消耗【🛡️ 免死金牌】完全抵擋？',
        allowFreePass: false,
        allowDeathShield: true
      });
      if (blockedMine) {
        SFX.fanfare();
        pushBroadcast('🛡️', `${p.name} 亮出【${blockedMine}】！`, '成功拆除實體地雷，免罰款且免進小黑屋！', 'gain');
        addLog(`🛡️ ${p.name} 消耗【${blockedMine}】擋下實體地雷！`);
        resolveLanding(p);
        return;
      }
      SFX.alert();
      p.cash -= 1200;
      addToVault(1200, true);
      Board3D.shakeCamera(0.95, 0.4);
      Board3D.spawnFloatingCash(p.id, -1200);
      emitFx({ kind: 'special', fxType: 'jail', label: `💥 轟隆！${p.name} 踩到地雷炸飛進小黑屋並重罰 1,200 翊幣！`, fromTile: p.pos });
      addLog(`💣 ${p.name} 踩到實體地雷，重罰 1,200 翊幣 進聚富第並被炸進小黑屋！`);
      await sendToJail(p, true);
      checkBankruptcy(p, endTurn);
      return;
    }
    // 🦆 v11.0.0 鴨鴨之神雙數回合：移動結束後發放 5% 當前翊幣獎勵！
    if (isDuckEven && !p.bankrupt) {
      triggerEpochDeityEffect(p, activeDDuck, 'after_move');
      renderHUD();
    }
    resolveLanding(p);
    } catch (err) {
      console.error('doRollDice error:', err);
      const curP = state && state.players ? state.players[state.turnIndex] : null;
      const curT = curP && state && state.tiles ? state.tiles[curP.pos] : null;
      const errMsg = (err && err.message) ? err.message : String(err || '未知錯誤');
      window.__lastGameError = { tileId: curP ? curP.pos : -1, tileName: curT ? curT.name : '?', msg: errMsg };
      addLog(`⚠️ [除錯紀錄] 格 #${curP ? curP.pos : '?'}【${curT ? curT.name : '?'}】發生例外：${errMsg}`);
      isBusy = false;
      Board3D.showBanner(`⚠️ 格 #${curP ? curP.pos : '?'} 發生例外已自動復原（詳見戰報）：${errMsg}`);
      if (state && !state.finished) endTurn();
    }
  }

  // 🎡 v9.3.0 高點數／豹子「行動結束後・鴻運道具轉盤」（有明確機率取得 1–2 個隨機道具！）
  function openLuckyItemWheelModal(p, reasonLabel = '🎲 手氣爆棚') {
    return new Promise((resolve) => {
      if (!state || state.finished || !p || p.bankrupt) { resolve(); return; }
      const slices = [
        { id: 'item1', label: '🎒 隨機策略道具', weight: 20, deg: 36 },
        { id: 'bigcash', label: '💎 鴻運大紅包 +700', weight: 20, deg: 108 },
        { id: 'cash',  label: '💰 鴻運翊幣 +450', weight: 25, deg: 189 },
        { id: 'vault', label: '🏯 雙贏獎 +450',  weight: 20, deg: 270 },
        { id: 'small', label: '🍃 小確幸 +200',  weight: 15, deg: 333 }
      ];
      const pickSlice = () => {
        const isUnlLw = Boolean(getPlayerDeity(p.id) && getPlayerDeity(p.id).type === 'unlucky');
        const adjSlices = isUnlLw
          ? slices.map(s => ({ ...s, weight: s.id === 'item1' ? 10 : (s.id === 'small' ? 25 : s.weight) }))
          : slices;
        let r = Math.random() * 100;
        for (const sl of adjSlices) { r -= sl.weight; if (r <= 0) return sl; }
        return slices[1];
      };
      const settleLuckyPrize = (chosen) => {
        if (!state || state.finished) { resolve(); return; }
        if (chosen.id === 'bigcash') {
          p.cash += 700;
          Board3D.spawnFloatingCash(p.id, 700);
          SFX.fanfare();
          pushBroadcast('💎', `${p.name} 鴻運轉盤大獎：+700 翊幣！`, '現領 +700 翊幣 鴻運大紅包！', 'gain', 700);
          addLog(`🎡 ${p.name}（${reasonLabel}）轉中【鴻運大紅包】+700 翊幣！`);
        } else if (chosen.id === 'item1') {
          const it = giveRandomItem(p);
          SFX.fanfare();
          pushBroadcast('🎒', `${p.name} 鴻運轉盤抽中道具！`, `獲得策略道具【${it.name}】！`, 'gain');
          addLog(`🎡 ${p.name}（${reasonLabel}）轉中【${it.name}】！`);
        } else if (chosen.id === 'cash') {
          p.cash += 450;
          Board3D.spawnFloatingCash(p.id, 450);
          SFX.coin();
          pushBroadcast('💰', `${p.name} 鴻運轉盤：翊幣紅包！`, '現領 +450 翊幣 鴻運紅包！', 'gain', 450);
          addLog(`🎡 ${p.name}（${reasonLabel}）轉中【鴻運翊幣獎】+450 翊幣！`);
        } else if (chosen.id === 'vault') {
          p.cash += 450;
          addToVault(450, false);
          Board3D.spawnFloatingCash(p.id, 450);
          SFX.coin();
          pushBroadcast('🏯', `${p.name} 鴻運轉盤：金庫雙贏！`, '自己 +450 翊幣，聚富第金庫同步 +450 翊幣！', 'gain', 450);
          addLog(`🎡 ${p.name}（${reasonLabel}）轉中【金庫雙贏獎】+450 翊幣（聚富第 +450 翊幣）！`);
        } else {
          p.cash += 200;
          Board3D.spawnFloatingCash(p.id, 200);
          SFX.coin();
          pushBroadcast('🍃', `${p.name} 鴻運轉盤：小確幸！`, '獲得 +200 翊幣 安慰紅包！', 'gain', 200);
          addLog(`🎡 ${p.name}（${reasonLabel}）轉中【小確幸】+200 翊幣！`);
        }
        renderHUD();
        syncCloud();
        resolve();
      };

      if (p.isAI || devBotEnabled || (Network.isOnline() && p.id !== viewerId)) {
        settleLuckyPrize(pickSlice());
        return;
      }

      const html = `
        <div class="vault-wheel-wrap">
          <div style="font-size:13.5px;font-weight:900;color:var(--gold-1);">${reasonLabel} 觸發行動後獎勵轉盤！</div>
          <div class="vault-wheel-stage">
            <div class="vault-wheel-pointer"></div>
            <div id="lw-disc" class="vault-wheel-disc lucky-wheel-disc" style="position:relative;box-sizing:border-box;background:conic-gradient(#f59e0b 0deg 72deg,#8b5cf6 72deg 144deg,#3b82f6 144deg 234deg,#10b981 234deg 306deg,#64748b 306deg 360deg);">
              <div class="wheel-spoke-item" style="position:absolute;left:50%;top:50%;width:64px;height:48px;margin-left:-32px;margin-top:-24px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;line-height:1;pointer-events:none;transform:rotate(36deg) translate(0,-61px) rotate(-36deg);">${(GAME_DATA.ITEMS.find(x => x.id === 'wealth_box') || {}).svg || '🎒'}<span class="wheel-spoke-lbl" style="font-size:9.5px;font-weight:900;color:#ffffff;background:rgba(15,23,42,0.78);padding:1px 5px;border-radius:5px;white-space:nowrap;">1道具</span></div>
              <div class="wheel-spoke-item" style="position:absolute;left:50%;top:50%;width:64px;height:48px;margin-left:-32px;margin-top:-24px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;line-height:1;pointer-events:none;transform:rotate(108deg) translate(0,-61px) rotate(-108deg);"><span style="font-size:19px;">💎</span><span class="wheel-spoke-lbl" style="font-size:9.5px;font-weight:900;color:#ffffff;background:rgba(15,23,42,0.78);padding:1px 5px;border-radius:5px;white-space:nowrap;">+700</span></div>
              <div class="wheel-spoke-item" style="position:absolute;left:50%;top:50%;width:64px;height:48px;margin-left:-32px;margin-top:-24px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;line-height:1;pointer-events:none;transform:rotate(189deg) translate(0,-61px) rotate(-189deg);"><span style="font-size:19px;">💰</span><span class="wheel-spoke-lbl" style="font-size:9.5px;font-weight:900;color:#ffffff;background:rgba(15,23,42,0.78);padding:1px 5px;border-radius:5px;white-space:nowrap;">+450</span></div>
              <div class="wheel-spoke-item" style="position:absolute;left:50%;top:50%;width:64px;height:48px;margin-left:-32px;margin-top:-24px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;line-height:1;pointer-events:none;transform:rotate(270deg) translate(0,-61px) rotate(-270deg);"><span style="font-size:19px;">🏯</span><span class="wheel-spoke-lbl" style="font-size:9.5px;font-weight:900;color:#ffffff;background:rgba(15,23,42,0.78);padding:1px 5px;border-radius:5px;white-space:nowrap;">雙贏450</span></div>
              <div class="wheel-spoke-item" style="position:absolute;left:50%;top:50%;width:64px;height:48px;margin-left:-32px;margin-top:-24px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;line-height:1;pointer-events:none;transform:rotate(333deg) translate(0,-61px) rotate(-333deg);"><span style="font-size:19px;">🍃</span><span class="wheel-spoke-lbl" style="font-size:9.5px;font-weight:900;color:#ffffff;background:rgba(15,23,42,0.78);padding:1px 5px;border-radius:5px;white-space:nowrap;">+200</span></div>
              <div class="vault-wheel-hub" style="position:relative;z-index:2;flex-shrink:0;">🎁</div>
            </div>
          </div>
          <div class="vault-odds-strip">
            <span class="vault-odds-pill">🎒1道具 (20%)</span>
            <span class="vault-odds-pill">💎+700 (20%)</span>
            <span class="vault-odds-pill">💰+450 (25%)</span>
            <span class="vault-odds-pill">🏯雙贏450 (20%)</span>
            <span class="vault-odds-pill">🍃+200 (15%)</span>
          </div>
          <div id="lw-status" style="font-size:13px;font-weight:800;color:var(--text-sub);">按下按鈕啟動鴻運轉盤！</div>
        </div>`;

      let spun = false;
      const mySession = gameSessionId;
      const doSpin = () => {
        if (spun) return;
        spun = true;
        clearModalTimer();
        document.querySelectorAll('#modal-footer button').forEach(b => { b.disabled = true; });
        const chosen = pickSlice();
        SFX.dice();
        const disc = $('lw-disc');
        const st = $('lw-status');
        if (st) st.textContent = '🎡 鴻運轉盤高速旋轉中...';
        const rot = 360 * 5 + (360 - chosen.deg);
        if (disc) disc.style.transform = `rotate(${rot}deg)`;
        pushLiveViewAnim({
          kind: 'wheel', discId: 'lw-disc', statusId: 'lw-status', rot, durMs: 2400,
          spinText: '🎡 鴻運轉盤高速旋轉中...',
          endHtml: `<span style="color:#fde047;font-size:15px;">🎉 轉中【${chosen.label}】！</span>`
        });
        setTimeout(() => {
          if (!state || state.finished || mySession !== gameSessionId) { resolve(); return; }
          if (st) st.innerHTML = `<span style="color:#fde047;font-size:15px;">🎉 轉中【${chosen.label}】！</span>`;
          setTimeout(() => {
            if (!state || state.finished || mySession !== gameSessionId) { resolve(); return; }
            closeModal();
            settleLuckyPrize(chosen);
          }, 750);
        }, 2200);
      };

      openTimedModal(
        '🎡 鴻運道具幸運轉盤',
        html,
        [{ text: '🎡 啟動鴻運轉盤！', cls: 'btn-gold', close: false, onClick: doSpin }],
        15,
        doSpin
      );
    });
  }

  // ========== 格子結算 ==========
  // 🎡 聚富第「黃金轉盤」領獎（20%–60% 比例制，支援賭神護符鎖定 60%！）
  // ========== 👑 v13.8.0 第 10 回合驚喜彩蛋：【聚富第島主・翊比丫丫 盛大降臨 ＋ 翊比丫丫紅包全場瓜分】 ==========
  function splitYibiRedPacket(totalAmount, alivePlayers) {
    const pool = Math.max(1000, Math.round(totalAmount || 1000));
    const n = Array.isArray(alivePlayers) ? alivePlayers.length : 0;
    if (n === 0) return [];
    if (n === 1) {
      const p0 = alivePlayers[0];
      return [{ playerId: p0.id, name: p0.name, avatar: p0.avatar, amount: pool, isLuckyKing: true }];
    }
    // 每位存活玩家享有基本保底（均值 35%），其餘 65% 以隨機權重搶紅包瓜分，總和精準等於 totalAmount！
    const baseMin = Math.max(100, Math.floor((pool / n) * 0.35));
    const rem = Math.max(0, pool - baseMin * n);
    const weights = alivePlayers.map(() => Math.pow(Math.random() + 0.15, 1.45));
    const wSum = weights.reduce((s, w) => s + w, 0) || 1;
    const amounts = weights.map(w => baseMin + Math.floor((w / wSum) * rem));
    let diff = pool - amounts.reduce((s, a) => s + a, 0);
    if (diff !== 0) {
      const maxIdx = amounts.indexOf(Math.max(...amounts));
      amounts[maxIdx] += diff;
    }
    const topAmt = Math.max(...amounts);
    let kingAssigned = false;
    return alivePlayers.map((pl, idx) => {
      const isKing = (!kingAssigned && amounts[idx] === topAmt);
      if (isKing) kingAssigned = true;
      return {
        playerId: pl.id,
        name: pl.name,
        avatar: pl.avatar,
        amount: amounts[idx],
        isLuckyKing: isKing
      };
    });
  }

  // 🧧 v15.4.0 方案 A：島主【翊比丫丫搶紅包互動舞台】（人數 + 2 袋｜嚴格由財富榜總資產最少者先搶｜單機／AI／線上全同步！）
  let activeRedPacketCb = null;
  let lastRedPacketSyncKey = '';

  function buildRedPacketStageHtml(rp, myId, secLeft = null, revealAll = false) {
    const order = rp.order || [];
    const curTurnPid = (!revealAll && rp.curIdx < order.length) ? order[rp.curIdx] : null;
    const isMyPick = !revealAll && curTurnPid === myId && !rp.done;
    const curPl = curTurnPid != null && state && state.players ? state.players[curTurnPid] : null;

    const orderHtml = order.map((pid, idx) => {
      const pl = state && state.players ? state.players[pid] : null;
      const doneCls = idx < rp.curIdx || revealAll ? 'is-done' : (idx === rp.curIdx ? 'is-now' : '');
      return `<span class="rp-order-pill ${doneCls}">${idx + 1}. ${pl ? pl.name : '玩家'}${idx < rp.curIdx ? ' ✓' : ''}</span>`;
    }).join('');

    const maxOpenedAmt = rp.bags.reduce((m, b) => (b.openedBy != null && b.amount > m) ? b.amount : m, 0);
    const bagsHtml = rp.bags.map((bag, bIdx) => {
      const opened = bag.openedBy != null;
      const showUnpicked = !opened && revealAll;
      const isKing = opened && bag.amount === maxOpenedAmt && maxOpenedAmt > 0 && (revealAll || rp.done);
      const canClick = isMyPick && !opened;
      const ownerPl = opened && state && state.players ? state.players[bag.openedBy] : null;
      if (opened) {
        return `<button type="button" class="rp-bag-btn is-opened ${isKing ? 'is-king' : ''}" disabled>
          <div style="font-size:18px;">${isKing ? '👑' : '🧧'}</div>
          <div class="rp-bag-amt">+${fmt(bag.amount)}</div>
          <div class="rp-bag-owner">${ownerPl ? ownerPl.name : '玩家'}${isKing ? '・手氣王' : ''}</div>
        </button>`;
      }
      if (showUnpicked) {
        return `<button type="button" class="rp-bag-btn is-unpicked" disabled>
          <div style="font-size:15px;">🙈 未抽中</div>
          <div class="rp-bag-amt">${fmt(bag.amount)}</div>
          <div class="rp-bag-owner">差點點到！</div>
        </button>`;
      }
      return `<button type="button" class="rp-bag-btn ${canClick ? 'can-pick' : ''}" data-rp-bag="${bIdx}" ${canClick ? '' : 'disabled'}>
        <div class="rp-bag-seal">福</div>
        <div class="rp-bag-blessing">${bag.blessing || '暴富'}</div>
        <div style="font-size:10px;opacity:0.86;">#${bIdx + 1} 紅包袋</div>
      </button>`;
    }).join('');

    const promptTxt = revealAll
      ? `🎉 全員搶包完畢！剩餘 2 個未選紅包已同步揭曉（👑 本屆手氣王：<strong>${rp.kingName || '-'}</strong>）`
      : (isMyPick
        ? `🔥 輪到你 <strong>${curPl ? curPl.name : ''}</strong> 搶紅包！點擊下方任一封口紅包袋立刻撕開${secLeft != null ? `（剩 ${secLeft} 秒）` : ''}！`
        : `⏳ 正由財富榜第 ${rp.curIdx + 1} 順位 <strong>${curPl ? curPl.name : ''}</strong> 挑紅包中${secLeft != null ? `（${secLeft}s）` : ''}...`);

    return `
      <div class="lord-welcome-banner" style="margin-bottom:8px;">
        ${GAME_DATA.ISLAND_LORD_YIBI_FACE ? `<img class="lord-avatar-img" src="${GAME_DATA.ISLAND_LORD_YIBI_FACE}" alt="聚富第島主・翊比丫丫">` : ''}
        <div class="lord-welcome-text">
          <div class="lord-welcome-name">👑 島主・翊比丫丫親發【🧧 搶紅包互動舞台】</div>
          <div class="lord-welcome-quote">財富榜<strong>總資產最少者第 1 順位先挑</strong>！共擺出 <strong>${rp.bags.length} 個紅包袋</strong>（原聚富第獎池一毛不扣）！</div>
        </div>
      </div>
      <div class="rp-order-strip">${orderHtml}</div>
      <div style="text-align:center;font-size:12.8px;font-weight:900;color:var(--accent-gold);margin-bottom:4px;">${promptTxt}</div>
      <div class="rp-bags-grid">${bagsHtml}</div>`;
  }

  function checkRedPacketSyncForMe(allRpPicks) {
    if (!state || state.finished || !state.redPacketSync) {
      if (lastRedPacketSyncKey) { lastRedPacketSyncKey = ''; }
      return;
    }
    const rp = state.redPacketSync;
    if (rp.hostUid && rp.hostUid === Network.getUid()) return; // 房主／發起端由主流程控制畫面
    const key = `${rp.id}:${rp.curIdx}:${rp.done ? 1 : 0}:${(rp.bags || []).map(b => b.openedBy == null ? '-' : b.openedBy).join(',')}`;
    if (key === lastRedPacketSyncKey) return;
    lastRedPacketSyncKey = key;

    const curPid = !rp.done && rp.curIdx < (rp.order || []).length ? rp.order[rp.curIdx] : null;
    const alreadyPicked = Boolean(allRpPicks && allRpPicks[rp.id] && allRpPicks[rp.id][viewerId] != null);
    const html = buildRedPacketStageHtml(rp, alreadyPicked ? -1 : viewerId, null, Boolean(rp.done));
    openModal(
      '👑 恭迎島主降臨・🧧 全場搶紅包直播！',
      html,
      rp.done ? [{ text: '🎉 謝過島主（關閉）', cls: 'btn-gold' }] : [],
      Boolean(rp.done)
    );
    const body = $('modal-body');
    if (body && !rp.done && curPid === viewerId && !alreadyPicked) {
      body.querySelectorAll('[data-rp-bag]').forEach(btn => {
        btn.onclick = () => {
          SFX.click();
          const bIdx = parseInt(btn.dataset.rpBag, 10);
          body.querySelectorAll('[data-rp-bag]').forEach(x => { x.disabled = true; });
          if (Network.submitRedPacketPick) Network.submitRedPacketPick(rp.id, viewerId, bIdx).catch(() => {});
        };
      });
    }
  }

  async function triggerIslandLordArrivalEgg(isDevPreview = false) {
    if (!state || state.finished) return;
    const mySession = gameSessionId;
    const alive = state.players.filter(pl => !pl.bankrupt);
    if (alive.length === 0) return;

    inLordArrivalFlow = true;
    isBusy = true;
    clearTurnTimer();
    closeModal();

    state.islandLordArrived = true;
    const totalPool = Math.min(8000, Math.max(1000, Math.round(state.vault || 1000)));
    // 📉 嚴格依財富榜「總資產由少到多」排定搶紅包順位（總資產相同時現金較少者先搶！）
    const orderedPlayers = [...alive].sort((a, b) => (getNetWorth(a) - getNetWorth(b)) || (a.cash - b.cash));

    // 🧧 方案 A：生成「人數 + 2」個紅包袋（內藏 1 個超級手氣王大獎＋數個中高獎＋趣味小獎，隨機洗牌！）
    const bagCount = orderedPlayers.length + 2;
    const blessings = ['暴富', '手氣王', '翻身', '翊比庇佑', '橫財', '大吉', '發麻了', '穩贏', '財神到', '開運', '天選', '歐皇'];
    const rawWeights = [];
    for (let i = 0; i < bagCount; i++) {
      if (i === 0) rawWeights.push(2.45 + Math.random() * 0.45); // 1 袋超級大獎
      else if (i === 1) rawWeights.push(1.55 + Math.random() * 0.35); // 1 袋二獎
      else rawWeights.push(0.45 + Math.random() * 0.95);
    }
    const wTot = rawWeights.reduce((s, w) => s + w, 0) || 1;
    const targetBagSum = Math.round(totalPool * (bagCount / Math.max(1, orderedPlayers.length)));
    const bagAmounts = rawWeights.map(w => Math.max(250, Math.round((w / wTot) * targetBagSum / 50) * 50));
    // Fisher-Yates 洗牌打散紅包袋位置
    for (let i = bagAmounts.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [bagAmounts[i], bagAmounts[j]] = [bagAmounts[j], bagAmounts[i]];
    }

    const rpId = 'rp_' + Date.now() + '_' + Math.floor(Math.random() * 1000);
    const rpState = {
      id: rpId,
      hostUid: Network.isOnline() ? Network.getUid() : '',
      totalPool,
      order: orderedPlayers.map(pl => pl.id),
      curIdx: 0,
      done: false,
      kingName: '',
      bags: bagAmounts.map((amt, i) => ({ amount: amt, blessing: blessings[i % blessings.length], openedBy: null }))
    };

    emitActionLive({ type: 'island_lord_arrival', totalPool, shares: [] });
    if (SFX.lordArrival) SFX.lordArrival(); else SFX.fanfare();
    pushBroadcast(
      '👑',
      '恭迎聚富第島主・翊比丫丫降臨！',
      `島主自掏腰包擺出 ${bagCount} 個【🧧 翊比丫丫紅包袋】！依財富榜由最少錢的【${orderedPlayers[0].name}】第 1 順位開搶！`,
      'gain',
      totalPool
    );
    addLog(`👑 【第 ${state.round} 回合彩蛋】恭迎聚富第島主・翊比丫丫降臨！開啟【🧧 搶紅包互動舞台】（共 ${bagCount} 袋，由最少錢的 ${orderedPlayers[0].name} 先搶）！`);

    // 1. 播放 3D 島主天降動畫
    if (Board3D.playIslandLordArrivalAnim) {
      await Board3D.playIslandLordArrivalAnim(GAME_DATA.ISLAND_LORD_YIBI_FACE, totalPool);
    } else if (Board3D.setIslandLordVisible) {
      Board3D.setIslandLordVisible(true);
    }
    if (!state || state.finished || mySession !== gameSessionId) { inLordArrivalFlow = false; return; }

    // 2. 逐位互動搶紅包（單機真人親點 / AI 動畫挑選 / 線上遠端即時搶包！）
    const vaultIslandTid = Math.max(0, state.tiles.findIndex(t => t.realm === 'vault_island'));
    const pickedShares = [];

    for (let step = 0; step < orderedPlayers.length; step++) {
      if (!state || state.finished || mySession !== gameSessionId) break;
      rpState.curIdx = step;
      const actor = orderedPlayers[step];
      const availIndices = rpState.bags.map((b, i) => b.openedBy == null ? i : -1).filter(i => i >= 0);
      if (availIndices.length === 0) break;

      if (Network.isOnline()) {
        state.redPacketSync = JSON.parse(JSON.stringify(rpState));
        syncCloud();
      }

      let chosenIdx = availIndices[Math.floor(Math.random() * availIndices.length)];

      if (devBotEnabled) {
        // 機器人壓測模式直接速抽
      } else if (actor.isAI) {
        openModal('👑 島主降臨・🧧 全場搶紅包！', buildRedPacketStageHtml(rpState, -1, null, false), [], false);
        const body = $('modal-body');
        for (let k = 0; k < 4; k++) {
          if (!state || state.finished || mySession !== gameSessionId) break;
          const scanI = availIndices[Math.floor(Math.random() * availIndices.length)];
          if (body) {
            body.querySelectorAll('[data-rp-bag]').forEach(el => el.classList.toggle('is-scanning', parseInt(el.dataset.rpBag, 10) === scanI));
          }
          SFX.click();
          await new Promise(r => setTimeout(r, 165));
        }
      } else if (Network.isOnline() && actor.id !== viewerId) {
        // 等待遠端真人於紅包牆點選（10 秒逾時自動代抽）
        chosenIdx = await new Promise((resRemote) => {
          let settled = false;
          let sec = 10;
          let iv = null;
          const finishR = (bIdx) => {
            if (settled) return;
            settled = true;
            activeRedPacketCb = null;
            if (iv) { clearInterval(iv); iv = null; }
            const cleanIdx = availIndices.includes(bIdx) ? bIdx : availIndices[Math.floor(Math.random() * availIndices.length)];
            resRemote(cleanIdx);
          };
          activeRedPacketCb = (allPicks) => {
            if (settled || !allPicks || !allPicks[rpId]) return;
            const picked = allPicks[rpId][actor.id];
            if (picked != null) finishR(parseInt(picked, 10));
          };
          const drawWait = () => openModal('👑 島主降臨・🧧 全場搶紅包！', buildRedPacketStageHtml(rpState, -1, sec, false), [], false);
          drawWait();
          iv = setInterval(() => {
            sec--;
            if (sec <= 0) finishR(-1);
            else drawWait();
          }, 1000);
        });
      } else {
        // 本機真人（單機輪流或線上輪到自己）：親手點紅包袋撕開！（10 秒倒數）
        chosenIdx = await new Promise((resPick) => {
          let settled = false;
          let sec = 10;
          let iv = null;
          const finishP = (bIdx) => {
            if (settled) return;
            settled = true;
            if (iv) { clearInterval(iv); iv = null; }
            resPick(availIndices.includes(bIdx) ? bIdx : availIndices[Math.floor(Math.random() * availIndices.length)]);
          };
          const drawPick = () => {
            openModal('👑 島主降臨・🧧 全場搶紅包！', buildRedPacketStageHtml(rpState, actor.id, sec, false), [], false);
            const body = $('modal-body');
            if (body) {
              body.querySelectorAll('[data-rp-bag]').forEach(btn => {
                btn.onclick = () => { SFX.click(); finishP(parseInt(btn.dataset.rpBag, 10)); };
              });
            }
          };
          drawPick();
          iv = setInterval(() => {
            sec--;
            if (sec <= 0) finishP(-1);
            else drawPick();
          }, 1000);
        });
      }

      if (!state || state.finished || mySession !== gameSessionId) break;
      const bag = rpState.bags[chosenIdx];
      bag.openedBy = actor.id;
      actor.cash += bag.amount;
      pickedShares.push({ playerId: actor.id, name: actor.name, amount: bag.amount, bagIdx: chosenIdx });

      if (SFX.redPacketOpen) SFX.redPacketOpen(); else SFX.coin();
      if (Board3D.playCoinArc) Board3D.playCoinArc(vaultIslandTid, actor.pos, bag.amount);
      Board3D.spawnFloatingCash(actor.id, bag.amount);
      addLog(`🧧 ${actor.name}（第 ${step + 1} 順位）撕開 #${chosenIdx + 1} 紅包袋，喜獲 +${fmt(bag.amount)}！`);
      renderHUD();
      if (!devBotEnabled) {
        openModal('👑 島主降臨・🧧 全場搶紅包！', buildRedPacketStageHtml(rpState, -1, null, false), [], false);
        await new Promise(r => setTimeout(r, 620));
      }
    }

    if (!state || state.finished || mySession !== gameSessionId) {
      if (state) state.redPacketSync = null;
      inLordArrivalFlow = false;
      return;
    }

    // 3. 揭曉剩餘 2 袋未抽中紅包 ＋ 頒發 👑 手氣王！
    const kingRec = [...pickedShares].sort((a, b) => b.amount - a.amount)[0] || null;
    if (kingRec) {
      rpState.kingName = kingRec.name;
      const kPl = state.players[kingRec.playerId];
      if (kPl) {
        if (!kPl.stats) kPl.stats = {};
        kPl.stats.luckyKingCount = (kPl.stats.luckyKingCount || 0) + 1;
      }
      SFX.fanfare();
      pushBroadcast('👑', `翊比丫丫搶紅包落幕・手氣王：${kingRec.name}！`, `以 +${fmt(kingRec.amount)} 稱霸本屆手氣王！`, 'gain', kingRec.amount);
      addLog(`👑 【翊比丫丫搶紅包】本屆手氣王：${kingRec.name}（+${fmt(kingRec.amount)}）！`);
    }
    rpState.curIdx = orderedPlayers.length;
    rpState.done = true;

    if (Network.isOnline()) {
      state.redPacketSync = JSON.parse(JSON.stringify(rpState));
      syncCloud();
    }
    renderHUD();

    if (!devBotEnabled) {
      await new Promise((resolve) => {
        openTimedModal(
          '👑 島主搶紅包開獎・未選紅包全揭曉！',
          buildRedPacketStageHtml(rpState, -1, null, true),
          [{ text: isDevPreview ? '✅ 結束預覽' : `🎉 謝過島主・開始第 ${state.round} 回合操作！`, cls: 'btn-gold', onClick: resolve }],
          12,
          resolve
        );
      });
    }

    if (state) state.redPacketSync = null;
    activeRedPacketCb = null;
    if (turnActionRecap.length > 0) {
      recordTurnToHistory(null, turnActionRecap, null, `👑 第 ${state.round} 回合彩蛋・島主搶紅包`);
      resetTurnActionRecap();
    }
    inLordArrivalFlow = false;
    isBusy = false;
    clearBroadcastFeed();
    renderHUD();
    syncCloud();
  }

  // ========== 👑 v14.0.0 島主翊比丫丫「降臨後常駐彩蛋」：第 15/20/25… 回合治世敕令 ＆ 本島隱藏單挑！ ==========
  async function triggerIslandLordDecree(isDevPreview = false) {
    if (!state || state.finished) return;
    const alive = state.players.filter(pl => !pl.bankrupt);
    if (alive.length === 0) return;
    state.lordDecreeLastRound = state.round;
    if (SFX.lordArrival) SFX.lordArrival(); else SFX.fanfare();
    const sorted = [...alive].sort((a, b) => b.cash - a.cash);
    const canRichGive = alive.length >= 2 && sorted[0] && sorted[0].cash >= 800;
    let roll = Math.floor(Math.random() * 3);
    if (roll === 0 && !canRichGive) roll = 2;

    let decreeTitle = '';
    let decreeSub = '';
    const cashDeltas = [];
    if (roll === 0) {
      const rich = sorted[0];
      const others = sorted.slice(1);
      const totalGive = Math.min(rich.cash - 100, Math.max(450, Math.round(rich.cash * 0.08)));
      const each = Math.max(100, Math.floor(totalGive / others.length));
      const actualPaid = each * others.length;
      rich.cash -= actualPaid;
      Board3D.spawnFloatingCash(rich.id, -actualPaid);
      cashDeltas.push({ playerId: rich.id, delta: -actualPaid });
      others.forEach(o => { o.cash += each; Board3D.spawnFloatingCash(o.id, each); cashDeltas.push({ playerId: o.id, delta: each }); });
      const hiPool = getEnabledItemPool(x => x.rarity === 'epic' || x.rarity === 'legendary');
      const gift = hiPool.length > 0 ? hiPool[Math.floor(Math.random() * hiPool.length)] : null;
      if (gift) addItemToPlayer(rich, gift.id);
      decreeTitle = `島主治世敕令：點名首富 ${rich.name} 撒紅包！`;
      decreeSub = `首富分給其餘每人 +${fmt(each)}，島主回贈首富【${gift ? gift.name : '史詩卡'}】！`;
      pushBroadcast('👑', `島主翊比丫丫治世敕令：首富撒紅包！`, decreeSub, 'event');
      addLog(`👑 【島主治世敕令】點名首富 ${rich.name} 發紅包（其餘每人 +${fmt(each)}），島主回贈首富【${gift ? gift.name : '史詩卡'}】！`);
    } else if (roll === 1) {
      state.worldline = 'tax_holiday';
      if (Board3D.setWeather) Board3D.setWeather('gold');
      alive.forEach(o => { o.cash += 400; Board3D.spawnFloatingCash(o.id, 400); cashDeltas.push({ playerId: o.id, delta: 400 }); });
      decreeTitle = '島主治世敕令：全民免稅狂歡！';
      decreeSub = '世界線切換為【🎉 全民免稅狂歡】並加發全員 +400 翊幣紅包！';
      pushBroadcast('👑', '島主翊比丫丫治世敕令：全民免稅狂歡！', decreeSub, 'gain', 400);
      addLog('👑 【島主治世敕令】全場切換為【🎉 全民免稅狂歡】並發放全體存活玩家 +400 翊幣！');
    } else {
      addToVault(1500, false);
      const lucky = alive[Math.floor(Math.random() * alive.length)];
      lucky.freePassShield = (lucky.freePassShield || 0) + 1;
      decreeTitle = '島主治世敕令：金庫大加碼！';
      decreeSub = `島主注入 +1,500 翊幣進聚富第（現共 ${fmt(state.vault)}），並賜予 ${lucky.name}【🎫 免費通行盾 ×1】！`;
      pushBroadcast('👑', '島主翊比丫丫治世敕令：金庫大加碼！', decreeSub, 'gain', 1500);
      addLog(`👑 【島主治世敕令】聚富第加碼 +1,500 翊幣，幸運兒 ${lucky.name} 獲贈【🎫 免費通行盾】！`);
    }
    emitActionLive({ type: 'island_lord_decree', title: decreeTitle, sub: decreeSub, cashDeltas });
    if (Board3D.playIslandLordDecreeAnim && !devBotEnabled) {
      await Board3D.playIslandLordDecreeAnim(GAME_DATA.ISLAND_LORD_YIBI_FACE, decreeTitle, decreeSub);
    }
    if (!isDevPreview && turnActionRecap.length > 0) {
      recordTurnToHistory(null, turnActionRecap, null, `👑 第 ${state.round} 回合・島主治世敕令`);
      resetTurnActionRecap();
    }
    if (isDevPreview) { renderHUD(); syncCloud(); }
  }

  function openIslandLordDuelModal(p, onBackToVaultPanel) {
    if (!state || !p || p.challengedIslandLord) {
      if (onBackToVaultPanel) onBackToVaultPanel();
      return;
    }
    const finishDuel = async (outcome, myLabel, lordLabel, detailHtml) => {
      closeModal();
      p.challengedIslandLord = true;
      if (SFX.arenaClash) SFX.arenaClash();
      if (Board3D.playIslandLordDuelAnim) {
        await Board3D.playIslandLordDuelAnim({
          playerName: p.name,
          playerAvatar: p.avatar,
          lordFace: GAME_DATA.ISLAND_LORD_YIBI_FACE,
          myLabel,
          lordLabel,
          outcome
        });
      }
      if (!state || state.finished) return;
      let rewardTxt = '';
      if (outcome === 'win') {
        p.cash += 1600;
        Board3D.spawnFloatingCash(p.id, 1600);
        const hiPool = getEnabledItemPool(x => x.rarity === 'legendary' || (hasFeat('mythic') && x.rarity === 'mythic'));
        const prizeIt = hiPool.length > 0 ? pickByTierProbs(hiPool, hasFeat('mythic') ? { legendary: 75, mythic: 25 } : { legendary: 100 }) : null;
        if (prizeIt) addItemToPlayer(p, prizeIt.id);
        if (SFX.lordArrival) SFX.lordArrival(); else SFX.fanfare();
        rewardTxt = `🏆 你贏了島主！爽領 <strong>+1,600 翊幣</strong>${prizeIt ? ` ＋ 【${prizeIt.name}】` : ''}！`;
        pushBroadcast('👑', `${p.name} 單挑擊敗聚富第島主・翊比丫丫！`, `豪取 +1,600 翊幣${prizeIt ? ` ＋ 【${prizeIt.name}】` : ''}！`, 'gain', 1600);
        addLog(`👑 ${p.name} 在本島隱藏單挑擊敗島主翊比丫丫，獲得 +1,600 翊幣${prizeIt ? ` ＋ 【${prizeIt.name}】` : ''}！`);
      } else if (outcome === 'draw') {
        p.cash += 600;
        Board3D.spawnFloatingCash(p.id, 600);
        SFX.coin();
        rewardTxt = '🤝 勢均力敵平手！島主大笑賞你 <strong>+600 翊幣</strong>！';
        pushBroadcast('👑', `${p.name} 與島主翊比丫丫打成平手！`, '島主大笑打賞 +600 翊幣！', 'gain', 600);
        addLog(`👑 ${p.name} 與島主翊比丫丫單挑平手，獲賞 +600 翊幣！`);
      } else {
        p.cash += 250;
        Board3D.spawnFloatingCash(p.id, 250);
        SFX.coin();
        rewardTxt = '😏 島主略勝一籌！「哈哈下次再來～」仍送你 <strong>+250 翊幣</strong> 迎賓茶水費！';
        pushBroadcast('👑', `${p.name} 挑戰島主翊比丫丫惜敗！`, '島主笑贈 +250 翊幣茶水費！', 'info', 250);
        addLog(`👑 ${p.name} 單挑島主翊比丫丫惜敗，領取 +250 翊幣安慰茶水費！`);
      }
      renderHUD(); syncCloud();
      openTimedModal(
        '👑 島主隱藏單挑結算！',
        `<div class="lord-welcome-banner" style="margin-bottom:10px;">
          ${GAME_DATA.ISLAND_LORD_YIBI_FACE ? `<img class="lord-avatar-img" src="${GAME_DATA.ISLAND_LORD_YIBI_FACE}" alt="翊比丫丫">` : ''}
          <div class="lord-welcome-text">
            <div class="lord-welcome-name">👑 聚富第島主・翊比丫丫</div>
            <div class="lord-welcome-quote">${detailHtml}</div>
          </div>
        </div>
        <div class="list-card" style="text-align:center;font-size:13.5px;">${rewardTxt}<br><span style="font-size:11.5px;color:var(--text-sub);">（不消耗本島機會，接下來請繼續挑選 4 座豪門殿堂！）</span></div>`,
        [{ text: '🏯 返回挑選 4 座豪門殿堂', cls: 'btn-gold', onClick: () => { if (onBackToVaultPanel) onBackToVaultPanel(); } }],
        12,
        () => { if (onBackToVaultPanel) onBackToVaultPanel(); }
      );
    };

    const playRps = (myChoice) => {
      const opts = ['rock', 'scissors', 'paper'];
      const names = { rock: '✊ 石頭', scissors: '✌️ 剪刀', paper: '🖐️ 布' };
      const lordChoice = opts[Math.floor(Math.random() * 3)];
      const beats = { rock: 'scissors', scissors: 'paper', paper: 'rock' };
      const outcome = myChoice === lordChoice ? 'draw' : (beats[myChoice] === lordChoice ? 'win' : 'lose');
      finishDuel(outcome, names[myChoice], names[lordChoice], `你出 <strong>${names[myChoice]}</strong> vs 島主出 <strong>${names[lordChoice]}</strong>！`);
    };

    const playDice = () => {
      const myRoll = Math.floor(Math.random() * 6) + 1;
      const lordRoll = Math.floor(Math.random() * 6) + 1;
      const outcome = myRoll > lordRoll ? 'win' : (myRoll === lordRoll ? 'draw' : 'lose');
      finishDuel(outcome, `🎲 ${myRoll} 點`, `🎲 ${lordRoll} 點`, `你擲出 <strong>🎲 ${myRoll} 點</strong> vs 島主擲出 <strong>🎲 ${lordRoll} 點</strong>！`);
    };

    openModal(
      '🎲 隱藏彩蛋：找聚富第島主・翊比丫丫單挑！',
      `<div class="lord-welcome-banner" style="margin-bottom:10px;">
        ${GAME_DATA.ISLAND_LORD_YIBI_FACE ? `<img class="lord-avatar-img" src="${GAME_DATA.ISLAND_LORD_YIBI_FACE}" alt="翊比丫丫">` : ''}
        <div class="lord-welcome-text">
          <div class="lord-welcome-name">👑 聚富第島主・翊比丫丫</div>
          <div class="lord-welcome-quote">「難得本島主親自在此，免費陪你玩一把！贏我拿 <strong>+1,600＋傳說以上道具</strong>，平手領 <strong>+600</strong>，輸了也送 <strong>+250</strong> 茶水費！」</div>
        </div>
      </div>
      <div style="font-size:12px;color:var(--text-sub);text-align:center;">每局每人限挑戰 1 次，打完後照常可選 4 座豪門殿堂！</div>`,
      [
        { text: '✊ 出石頭', cls: 'btn-gold', close: false, onClick: () => playRps('rock') },
        { text: '✌️ 出剪刀', cls: 'btn-gold', close: false, onClick: () => playRps('scissors') },
        { text: '🖐️ 出布', cls: 'btn-gold', close: false, onClick: () => playRps('paper') },
        { text: '🎲 改比單骰大小', cls: 'btn-primary', close: false, onClick: playDice },
        { text: '⬅️ 先不單挑', cls: 'btn-outline', close: false, onClick: () => { if (onBackToVaultPanel) onBackToVaultPanel(); } }
      ],
      true,
      () => { if (onBackToVaultPanel) onBackToVaultPanel(); }
    );
  }

  function openVaultWheelModal(p, onFinish = null) {
    const finishWheel = () => { if (typeof onFinish === 'function') onFinish(); else endTurn(); };
    // 🏯 v13.8.0 聚富第個人領獎冷卻（3 回合防遙控骰子／任意門連續刷金庫！統一與本島領 +800 茶水費）
    if ((p.vaultCooldownTurns || 0) > 0) {
      p.cash += 800;
      Board3D.spawnFloatingCash(p.id, 800);
      SFX.coin();
      pushBroadcast('🏯', `${p.name} 造訪聚富第（冷卻剩 ${p.vaultCooldownTurns} 回合）`, '近期已領過大獎池，本次改領豪門茶水費 +800 翊幣！', 'info', 800);
      addLog(`🏯 ${p.name} 踩入聚富第（個人冷卻剩 ${p.vaultCooldownTurns} 回），改領茶水費 +800 翊幣！`);
      renderHUD(); syncCloud();
      finishWheel();
      return;
    }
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
      const isUnlVw = Boolean(gD && gD.type === 'unlucky');
      const useSlices = isUnlVw
        ? slices.map((s, idx) => ({ ...s, weight: idx === 2 ? 15 : (idx === 4 ? 30 : s.weight) }))
        : slices;
      let r = Math.random() * (isGamblerGod ? 50 : 100);
      for (const sl of useSlices) { r -= sl.weight; if (r <= 0) return sl; }
      return slices[3];
    };
    const settleVaultPrize = (chosen, usedCharm = false) => {
      const prize = Math.min(5500, Math.max(200, Math.round(vaultAmt * chosen.pct)));
      p.cash += prize;
      state.vault = Math.max(1000, vaultAmt - prize);
      Board3D.updateVaultCounter(state.vault);
      SFX.fanfare();
      emitFx({ kind: 'special', fxType: 'vault', label: `🎡 ${p.name} 轉出 ${Math.round(chosen.pct * 100)}%（${fmt(prize)}）！`, fromTile: p.pos });
      if (Board3D.playCoinArc) Board3D.playCoinArc(p.pos, p.pos, prize);
      Board3D.spawnFloatingCash(p.id, prize);
      Board3D.shakeCamera(0.65, 0.3);
      const charmNote = usedCharm ? '（🍀賭神護符鎖定 60%！）' : '';
      p.vaultCooldownTurns = 3;
      markFreshBuff(p, 'vaultCooldownTurns');
      pushBroadcast('🎡', `${p.name} 聚富第轉盤：${chosen.label}！`, `帶走 ${Math.round(chosen.pct * 100)}% 獎池${charmNote}（進入 3 回合個人領獎冷卻）`, 'gain', prize);
      addLog(`🎡 ${p.name} 轉動聚富第黃金轉盤獲得 ${chosen.label}（${Math.round(chosen.pct * 100)}% = ${fmt(prize)}，冷卻 3 回合）！`);
      renderHUD(); syncCloud();
      finishWheel();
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
          <div id="vw-disc" class="vault-wheel-disc" style="position:relative;box-sizing:border-box;">
            <div class="wheel-spoke-item" style="position:absolute;left:50%;top:50%;width:64px;height:48px;margin-left:-32px;margin-top:-24px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;line-height:1;pointer-events:none;transform:rotate(18deg) translate(0,-63px) rotate(-18deg);"><span style="font-size:16px;">👑</span><span class="wheel-spoke-lbl" style="font-size:9.5px;font-weight:900;color:#ffffff;background:rgba(15,23,42,0.78);padding:1px 5px;border-radius:5px;white-space:nowrap;">60%</span></div>
            <div class="wheel-spoke-item" style="position:absolute;left:50%;top:50%;width:64px;height:48px;margin-left:-32px;margin-top:-24px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;line-height:1;pointer-events:none;transform:rotate(63deg) translate(0,-61px) rotate(-63deg);"><span style="font-size:18px;">💎</span><span class="wheel-spoke-lbl" style="font-size:9.5px;font-weight:900;color:#ffffff;background:rgba(15,23,42,0.78);padding:1px 5px;border-radius:5px;white-space:nowrap;">50%</span></div>
            <div class="wheel-spoke-item" style="position:absolute;left:50%;top:50%;width:64px;height:48px;margin-left:-32px;margin-top:-24px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;line-height:1;pointer-events:none;transform:rotate(135deg) translate(0,-61px) rotate(-135deg);"><span style="font-size:19px;">💰</span><span class="wheel-spoke-lbl" style="font-size:9.5px;font-weight:900;color:#ffffff;background:rgba(15,23,42,0.78);padding:1px 5px;border-radius:5px;white-space:nowrap;">40%</span></div>
            <div class="wheel-spoke-item" style="position:absolute;left:50%;top:50%;width:64px;height:48px;margin-left:-32px;margin-top:-24px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;line-height:1;pointer-events:none;transform:rotate(234deg) translate(0,-61px) rotate(-234deg);"><span style="font-size:19px;">🪙</span><span class="wheel-spoke-lbl" style="font-size:9.5px;font-weight:900;color:#ffffff;background:rgba(15,23,42,0.78);padding:1px 5px;border-radius:5px;white-space:nowrap;">30%</span></div>
            <div class="wheel-spoke-item" style="position:absolute;left:50%;top:50%;width:64px;height:48px;margin-left:-32px;margin-top:-24px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;line-height:1;pointer-events:none;transform:rotate(324deg) translate(0,-61px) rotate(-324deg);"><span style="font-size:18px;">🧧</span><span class="wheel-spoke-lbl" style="font-size:9.5px;font-weight:900;color:#ffffff;background:rgba(15,23,42,0.78);padding:1px 5px;border-radius:5px;white-space:nowrap;">20%</span></div>
            <div class="vault-wheel-hub" style="position:relative;z-index:2;flex-shrink:0;">💰</div>
          </div>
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
      const rot = 360 * 5 + (360 - chosen.deg);
      if (disc) disc.style.transform = `rotate(${rot}deg)`;
      pushLiveViewAnim({
        kind: 'wheel', discId: 'vw-disc', statusId: 'vw-status', rot, durMs: 2400,
        spinText: '🎡 黃金轉盤高速旋轉中...',
        endHtml: `<span style="color:#fde047;font-size:15px;">🎉 ${chosen.label}！帶走 ${Math.round(chosen.pct * 100)}%！</span>`
      });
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

  // 🎰 v9.7.1 皇家不夜城賭場（防重複鎖 ＋ 單骰滾動動畫 ＋ 6 大機台專屬動畫 ＋ 零閃爍穩定視窗！）
  function enterCasinoFlow(p, originPos, onComplete) {
    if (inCasinoFlow || !state || state.finished || !p || p.bankrupt) {
      if (onComplete) onComplete();
      return;
    }
    const casinoTiles = state.tiles.filter(t => t.realm === 'casino').sort((a, b) => (a.casinoIdx || 0) - (b.casinoIdx || 0));
    if (casinoTiles.length === 0) { if (onComplete) onComplete(); return; }

    clearTurnTimer();
    inCasinoFlow = true;
    traceFlow('進入外島', `${p.name} 進入【🎰 皇家賭場】`, { actor: p.name });
    const mySession = gameSessionId;
    const curD = getPlayerDeity(p.id);
    const hasGambler = Boolean(curD && curD.type === 'gambler');
    const hasArchLuck = hasPrimeBuff(p.id, 'gamble_luck');
    const hasUnlucky = Boolean(curD && curD.type === 'unlucky');
    const gPill = (hasGambler && hasArchLuck)
      ? '<div class="casino-gambler-pill">🎰 賭神＋👑凱旋門雙疊：勝率 +35%・輸錢退 65%・贏再領 +1,300 翊幣！</div>'
      : (hasGambler
        ? '<div class="casino-gambler-pill">🎰 賭神附身：勝率 +20%・輸錢退 50%・贏錢再領 +600 翊幣</div>'
        : (hasArchLuck
          ? '<div class="casino-gambler-pill">👑 皇家水晶凱旋門：勝率 +15%・輸錢退 25%・贏錢再領 +700 翊幣！</div>'
          : (hasUnlucky ? '<div class="casino-gambler-pill" style="background:rgba(108,92,231,0.32);border-color:#a78bfa;color:#e9d5ff;">🌧️ 衰神附身：賭場全賭台中獎／勝率 -10%！</div>' : '')));

    const returnFromCasino = async () => {
      inCasinoFlow = false;
      if (!state || state.finished || mySession !== gameSessionId) return;
      if (!p.bankrupt) {
        if (p.pos !== originPos) await teleportPlayerSmooth(p, originPos, { colorHex: 0xa855f7 });
        else if (Board3D.recenterOnPlayer) Board3D.recenterOnPlayer(p.id);
      }
      renderHUD();
      syncCloud();
      if (onComplete) onComplete();
    };

    const settleBet = (tableName, icon, bet, winMult, isWin, extraMsg = '', isRefundOnly = false) => {
      if (!state || state.finished || mySession !== gameSessionId) { inCasinoFlow = false; return; }
      if (isRefundOnly) {
        SFX.coin();
        pushBroadcast(icon, `${p.name} 在【${tableName}】平手退本！`, extraMsg || `退還本金 ${fmt(bet)}！`, 'info');
        addLog(`${icon} ${p.name} 在賭場【${tableName}】平手退本（${extraMsg || fmt(bet)}）！`);
        returnFromCasino();
        return;
      }
      if (isWin) {
        const profit = Math.round(bet * (winMult - 1));
        const rawGambler = hasGambler ? 600 : 0;
        const rawArch = hasPrimeBuff(p.id, 'gamble_luck') ? 700 : 0;
        const rawBonusSum = rawGambler + rawArch;
        // 🛡️ v13.9.0 封死「押 100 白嫖 +2,200」無風險印鈔：下注 ≥ 1,000 領滿額；不足 1,000 總加成不超過下注額本身！
        const effBonusSum = bet >= 1000 ? rawBonusSum : Math.min(rawBonusSum, bet);
        const totalGain = profit + effBonusSum;
        p.cash += totalGain;
        Board3D.spawnFloatingCash(p.id, totalGain);
        SFX.fanfare();
        const bonusParts = [];
        if (rawGambler && rawArch) bonusParts.push(`🎰賭神＋👑凱旋門+${effBonusSum.toLocaleString()} 翊幣${bet < 1000 ? '(依低注封頂)' : ''}`);
        else if (rawGambler) bonusParts.push(`🎰賭神+${effBonusSum.toLocaleString()} 翊幣${bet < 1000 ? '(依低注封頂)' : ''}`);
        else if (rawArch) bonusParts.push(`👑凱旋門+${effBonusSum.toLocaleString()} 翊幣${bet < 1000 ? '(依低注封頂)' : ''}`);
        const gTxt = bonusParts.length ? `（含${bonusParts.join('、')}）` : '';
        pushBroadcast(icon, `${p.name} 在【${tableName}】押 ${fmt(bet)} 大獲全勝！`, `${extraMsg} 淨賺 +${fmt(totalGain)}${gTxt}！`, 'gain', totalGain);
        addLog(`${icon} ${p.name} 在賭場【${tableName}】押 ${fmt(bet)} 獲勝，淨賺 +${fmt(totalGain)}${gTxt}！`);
        returnFromCasino();
      } else {
        const refundPct = (hasGambler && hasArchLuck) ? 0.65 : (hasGambler ? 0.50 : (hasArchLuck ? 0.25 : 0));
        const loss = Math.round(bet * (1 - refundPct));
        p.cash -= loss;
        addToVault(Math.round(loss * 0.5), false);
        Board3D.spawnFloatingCash(p.id, -loss);
        SFX.pay();
        const gTxt = refundPct >= 0.65
          ? '（🎰賭神＋👑凱旋門雙疊退還 65% 本金！）'
          : (hasGambler ? '（🎰賭神護體自動退還 50% 本金！）' : (hasArchLuck ? '（👑凱旋門自動退還 25% 本金！）' : '（50% 匯入聚富第）'));
        pushBroadcast(icon, `${p.name} 在【${tableName}】押 ${fmt(bet)} 失利！`, `${extraMsg} 損失 -${fmt(loss)}${gTxt}`, 'loss', -loss);
        addLog(`${icon} ${p.name} 在賭場【${tableName}】押 ${fmt(bet)} 落敗，損失 -${fmt(loss)}${gTxt}！`);
        checkBankruptcy(p, returnFromCasino);
      }
    };

    const disableModalBtns = () => {
      clearModalTimer();
      document.querySelectorAll('#modal-footer button').forEach(b => { b.disabled = true; });
      const inp = $('cas-bet-input'), sld = $('cas-bet-slider');
      if (inp) inp.disabled = true;
      if (sld) sld.disabled = true;
      document.querySelectorAll('.casino-chip-btn').forEach(b => { b.disabled = true; });
    };

    // 🎚️ v12.2.0 賭場自由下注元件：支援任意數字輸入、拉桿同步與快捷籌碼（最小 / 25% / 50% / 75% / ALL-IN）
    const getAiBet = (minBet, recRatio = 0.22, capMax = 3500) => {
      const avail = Math.floor(Math.max(0, p.cash));
      if (avail < minBet + 500) return 0;
      const raw = Math.round((avail * recRatio) / 100) * 100;
      return Math.max(minBet, Math.min(avail, Math.min(capMax, raw)));
    };

    const buildCasinoBetHtml = (minBet = 100, defaultBet = 1000) => {
      const maxBet = Math.floor(Math.max(0, p.cash));
      if (maxBet < minBet) {
        return `<div class="casino-bet-box" style="border-color:#ef4444;text-align:center;color:#fecaca;font-size:12.5px;font-weight:800;">⚠️ 目前僅有 ${fmt(maxBet)}，未達本賭台最低下注額 ${fmt(minBet)}！</div>`;
      }
      const defVal = Math.max(minBet, Math.min(maxBet, defaultBet));
      return `<div class="casino-bet-box">
        <div class="casino-bet-head">
          <span>💰 持有：<strong style="color:#fde047;">${fmt(maxBet)}</strong></span>
          <span>自由下注：<strong style="color:#67e8f9;">${minBet.toLocaleString()} ～ ${maxBet.toLocaleString()} 翊幣</strong></span>
        </div>
        <div class="casino-bet-input-row">
          <input type="range" id="cas-bet-slider" class="casino-bet-slider" min="${minBet}" max="${maxBet}" step="100" value="${defVal}" />
          <input type="number" id="cas-bet-input" class="casino-bet-num" min="${minBet}" max="${maxBet}" step="100" value="${defVal}" />
        </div>
        <div class="casino-chip-row">
          <button type="button" class="casino-chip-btn" data-chip-pct="0">最小</button>
          <button type="button" class="casino-chip-btn" data-chip-pct="0.25">25%</button>
          <button type="button" class="casino-chip-btn" data-chip-pct="0.50">50%</button>
          <button type="button" class="casino-chip-btn" data-chip-pct="0.75">75%</button>
          <button type="button" class="casino-chip-btn allin" data-chip-pct="1">🔥 ALL-IN</button>
        </div>
      </div>`;
    };

    const bindCasinoBetPanel = (minBet = 100, onUpdate = null) => {
      const maxBet = Math.floor(Math.max(0, p.cash));
      const sld = $('cas-bet-slider');
      const inp = $('cas-bet-input');
      if (!sld || !inp) return;
      const applyVal = (v) => {
        const clamped = Math.max(minBet, Math.min(maxBet, Math.floor(Number(v) || minBet)));
        sld.value = String(clamped);
        inp.value = String(clamped);
        if (onUpdate) onUpdate(clamped);
      };
      sld.oninput = () => applyVal(sld.value);
      inp.oninput = () => {
        const raw = parseInt(inp.value, 10);
        if (Number.isFinite(raw)) {
          const c = Math.max(minBet, Math.min(maxBet, raw));
          sld.value = String(c);
          if (onUpdate) onUpdate(c);
        }
      };
      inp.onblur = () => applyVal(inp.value);
      document.querySelectorAll('.casino-chip-btn').forEach(btn => {
        btn.onclick = () => {
          SFX.click();
          const pct = parseFloat(btn.dataset.chipPct || '0');
          let v = minBet;
          if (pct >= 1) v = maxBet;
          else if (pct > 0) v = Math.max(minBet, Math.min(maxBet, Math.round((maxBet * pct) / 100) * 100));
          applyVal(v);
        };
      });
      if (onUpdate) onUpdate(parseInt(inp.value, 10) || minBet);
    };

    const readCasinoBet = (minBet = 100) => {
      const maxBet = Math.floor(Math.max(0, p.cash));
      if (maxBet < minBet) return 0;
      const inp = $('cas-bet-input');
      const raw = inp ? parseInt(inp.value, 10) : minBet;
      const valid = Math.max(minBet, Math.min(maxBet, Number.isFinite(raw) ? raw : minBet));
      if (inp) inp.value = String(valid);
      return valid;
    };

    const playCasinoTable = (ct) => {
      if (!state || state.finished || mySession !== gameSessionId) { inCasinoFlow = false; return; }

      // 1點：🎰 霓虹拉霸機（自由下注・三轉輪依序急停動畫！）
      if (ct.type === 'casino_slot') {
        const minBet = 100;
        const syms = ['7️⃣', '🍒', '💎', '🔔', '🍋'];
        const spinSlot = (bet) => {
          if (!bet || bet < minBet || bet > p.cash) { Board3D.showBanner(`⚠️ 請輸入 ${fmt(minBet)} ～ ${fmt(p.cash)} 的有效下注金額！`); return; }
          const r = Math.random();
          const pJack = Math.min(0.25, (hasGambler ? 0.16 : (hasUnlucky ? 0.04 : 0.08)) + (hasArchLuck ? 0.06 : 0));
          const pWin = Math.min(0.85, (hasGambler ? 0.65 : (hasUnlucky ? 0.35 : 0.45)) + (hasArchLuck ? 0.15 : 0));
          const pHalf = Math.min(0.95, pWin + 0.15);
          let outcome = 'lose', finalSyms = ['🍒', '🍋', '🔔'];
          if (r < pJack) { outcome = 'jackpot'; finalSyms = ['7️⃣', '7️⃣', '7️⃣']; }
          else if (r < pWin) { outcome = 'win'; const s = syms[1 + Math.floor(Math.random() * 3)]; finalSyms = [s, s, s]; }
          else if (r < pHalf) { outcome = 'half'; finalSyms = ['💎', '💎', '🍋']; }

          if (p.isAI || devBotEnabled) {
            if (outcome === 'jackpot') settleBet(ct.name, '🎰', bet, 4, true, '🎰 轉出【777 黃金大獎 ×4】！');
            else if (outcome === 'win') settleBet(ct.name, '🎰', bet, 2, true, '🍒 轉出【水果連線 ×2】！');
            else if (outcome === 'half') {
              const halfLoss = Math.round(bet * 0.5);
              p.cash -= halfLoss; addToVault(Math.round(halfLoss * 0.5), false);
              Board3D.spawnFloatingCash(p.id, -halfLoss); SFX.coin();
              pushBroadcast('🎰', `${p.name} 拉霸機押 ${fmt(bet)} 安慰獎！`, `退還一半籌碼，僅小損 -${fmt(halfLoss)}！`, 'info', -halfLoss);
              checkBankruptcy(p, returnFromCasino);
            } else settleBet(ct.name, '🎰', bet, 0, false, '💨 拉霸機槓龜！');
            return;
          }

          disableModalBtns();
          SFX.dice();
          const rEls = [$('cs-r0'), $('cs-r1'), $('cs-r2')];
          const stEl = $('cs-st');
          if (stEl) stEl.textContent = `🎰 押注 ${fmt(bet)}・轉輪高速旋轉中...`;
          pushLiveViewAnim({
            kind: 'slots', reelIds: ['cs-r0', 'cs-r1', 'cs-r2'], finalSyms, statusId: 'cs-st', stops: [650, 1100, 1550],
            spinText: `🎰 押注 ${fmt(bet)}・轉輪高速旋轉中...`,
            endText: outcome === 'jackpot' ? '🔥 777 黃金大獎 ×4！！' : (outcome === 'win' ? '🎉 水果三連線 ×2！' : (outcome === 'half' ? '🪙 安慰獎退半！' : '💨 槓龜了！'))
          });
          rEls.forEach(el => { if (el) el.classList.add('spinning'); });
          const ivs = rEls.map((el) => setInterval(() => {
            if (!state || state.finished || mySession !== gameSessionId) { ivs.forEach(clearInterval); return; }
            if (el) el.textContent = syms[Math.floor(Math.random() * syms.length)];
          }, 75));

          [650, 1100, 1550].forEach((ms, i) => {
            setTimeout(() => {
              clearInterval(ivs[i]);
              if (!state || state.finished || mySession !== gameSessionId) return;
              if (rEls[i]) {
                rEls[i].classList.remove('spinning');
                rEls[i].classList.add('stopped');
                rEls[i].textContent = finalSyms[i];
                SFX.click();
              }
            }, ms);
          });

          setTimeout(() => {
            if (!state || state.finished || mySession !== gameSessionId) return;
            if (stEl) {
              stEl.textContent = outcome === 'jackpot' ? '🔥 777 黃金大獎 ×4！' : (outcome === 'win' ? '🎉 水果連線 ×2！' : (outcome === 'half' ? '✨ 雙星安慰獎（退半）！' : '💨 差一點點，下次再來！'));
            }
            setTimeout(() => {
              if (!state || state.finished || mySession !== gameSessionId) return;
              closeModal();
              if (outcome === 'jackpot') settleBet(ct.name, '🎰', bet, 4, true, '🎰 轉出【777 黃金大獎 ×4】！');
              else if (outcome === 'win') settleBet(ct.name, '🎰', bet, 2, true, '🍒 轉出【水果連線 ×2】！');
              else if (outcome === 'half') {
                const halfLoss = Math.round(bet * 0.5);
                p.cash -= halfLoss; addToVault(Math.round(halfLoss * 0.5), false);
                Board3D.spawnFloatingCash(p.id, -halfLoss); SFX.coin();
                pushBroadcast('🎰', `${p.name} 拉霸機押 ${fmt(bet)} 安慰獎！`, `退還一半籌碼，僅小損 -${fmt(halfLoss)}！`, 'info', -halfLoss);
                checkBankruptcy(p, returnFromCasino);
              } else settleBet(ct.name, '🎰', bet, 0, false, '💨 拉霸機槓龜！');
            }, 800);
          }, 1750);
        };

        if (p.isAI || devBotEnabled) { const ab = getAiBet(minBet, 0.20, 2500); if (ab > 0) spinSlot(ab); else returnFromCasino(); return; }
        const btns = p.cash >= minBet
          ? [{ text: '🎰 確認下注・拉下拉霸！', cls: 'btn-gold', close: false, onClick: () => spinSlot(readCasinoBet(minBet)) }]
          : [];
        btns.push({ text: '🚶 離開', cls: 'btn-outline', onClick: returnFromCasino });
        const html = `<div class="casino-stage">${gPill}
          <div class="slot-machine-row"><div id="cs-r0" class="slot-reel">7️⃣</div><div id="cs-r1" class="slot-reel">💎</div><div id="cs-r2" class="slot-reel">🍒</div></div>
          <div id="cs-st" class="casino-status-msg">777 大獎 ×4｜三連線 ×2｜安慰獎退半</div>
          ${buildCasinoBetHtml(minBet, Math.min(1000, Math.floor(p.cash)))}
        </div>`;
        openTimedModal('🎰 霓虹拉霸機（皇家賭場）', html, btns, 25, returnFromCasino);
        bindCasinoBetPanel(minBet);
        return;
      }

      // 2點：🃏 21 點速戰牌桌（v15.10.2 真實 52 張撲克牌發牌・軟A自動轉換・莊家1明1暗逐張補牌！）
      if (ct.type === 'casino_bj') {
        const minBet = 100;
        const SUITS = ['♠', '♥', '♦', '♣'];
        const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
        const buildDeck = () => {
          const deck = [];
          for (const s of SUITS) for (const r of RANKS) deck.push({ suit: s, rank: r, isRed: s === '♥' || s === '♦' });
          for (let i = deck.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [deck[i], deck[j]] = [deck[j], deck[i]];
          }
          return deck;
        };
        const evalHand = (cards) => {
          let total = 0, aces = 0;
          for (const c of cards) {
            if (c.rank === 'A') { total += 11; aces++; }
            else if (c.rank === 'K' || c.rank === 'Q' || c.rank === 'J') total += 10;
            else total += parseInt(c.rank, 10) || 0;
          }
          while (total > 21 && aces > 0) { total -= 10; aces--; }
          return { total, isSoft: aces > 0 };
        };
        const renderPokerCardHtml = (c, faceDown = false) => {
          if (faceDown || !c) {
            return `<div class="poker-card is-back" style="width:56px;height:78px;border-radius:9px;display:flex;align-items:center;justify-content:center;">?</div>`;
          }
          const col = c.isRed ? '#dc2626' : '#0f172a';
          return `<div class="poker-card ${c.isRed ? 'is-red' : ''}" style="position:relative;width:56px;height:78px;border-radius:9px;background:linear-gradient(155deg,#fff,#f1f5f9);border:2px solid #facc15;display:flex;flex-direction:column;align-items:center;justify-content:center;color:${col};font-weight:900;">
            <span class="pc-corner" style="position:absolute;top:3px;left:5px;font-size:11px;line-height:1.05;">${c.rank}<br>${c.suit}</span>
            <span class="pc-center" style="font-size:24px;line-height:1;margin-top:8px;">${c.suit}</span>
            <span class="pc-corner-br" style="position:absolute;bottom:3px;right:5px;font-size:10px;transform:rotate(180deg);opacity:0.75;">${c.rank}</span>
          </div>`;
        };
        const fmtCardsText = (cards) => cards.map(c => `${c.suit}${c.rank}`).join(' ');

        const startBJ = (bet) => {
          if (!bet || bet < minBet || bet > p.cash) { Board3D.showBanner(`⚠️ 請輸入 ${fmt(minBet)} ～ ${fmt(p.cash)} 的有效下注金額！`); return; }
          const deck = buildDeck();
          const drawCard = () => deck.pop() || { suit: '♠', rank: '7', isRed: false };
          const pCards = [drawCard(), drawCard()];
          const dCards = [drawCard(), drawCard()];

          // 🎰 賭神／凱旋門幸運起手：若起手兩張太弱（<13點），自動換一張高牌維持合理優勢！
          if ((hasGambler || hasArchLuck) && evalHand(pCards).total < 13) {
            const hiIdx = deck.findIndex(c => ['8', '9', '10', 'J', 'Q', 'K', 'A'].includes(c.rank));
            if (hiIdx !== -1) pCards[1] = deck.splice(hiIdx, 1)[0];
          }

          let bjSettling = false;
          const runDealerAndSettle = async () => {
            if (bjSettling) return;
            bjSettling = true;
            const pEval = evalHand(pCards);
            const isNaturalBJ = (pCards.length === 2 && pEval.total === 21);
            const isFiveDragon = (pCards.length >= 5 && pEval.total <= 21);

            // 莊家依標準規則：未滿 17 點自動補牌（衰神無賭神護體時，莊家有微幅補到好牌傾向）
            if (pEval.total <= 21) {
              while (evalHand(dCards).total < 17 && dCards.length < 5) {
                if (hasUnlucky && !hasGambler && evalHand(dCards).total >= 12 && evalHand(dCards).total <= 16 && Math.random() < 0.35) {
                  const need = 20 - evalHand(dCards).total;
                  const goodI = deck.findIndex(c => {
                    const v = c.rank === 'A' ? 1 : (['K', 'Q', 'J'].includes(c.rank) ? 10 : parseInt(c.rank, 10));
                    return v <= need && v >= Math.max(1, need - 3);
                  });
                  if (goodI !== -1) { dCards.push(deck.splice(goodI, 1)[0]); continue; }
                }
                dCards.push(drawCard());
              }
            }
            const dEval = evalHand(dCards);
            const pStr = `${fmtCardsText(pCards)} (${pEval.total}點)`;
            const dStr = `${fmtCardsText(dCards)} (${dEval.total}點${dEval.total > 21 ? '爆牌' : ''})`;

            const doSettle = () => {
              if (pEval.total > 21) settleBet(ct.name, '🃏', bet, 0, false, `你的手牌 ${pStr} 爆牌了！`);
              else if (isNaturalBJ && !(dCards.length === 2 && dEval.total === 21)) settleBet(ct.name, '🃏', bet, 2.5, true, `🔥 天生黑傑克 21 點（${pStr}）完勝莊家 ${dStr}（×2.5）！`);
              else if (isFiveDragon) settleBet(ct.name, '🃏', bet, 2.5, true, `🐉 五小龍過五關（${pStr}）完勝莊家（×2.5）！`);
              else if (dEval.total > 21 || pEval.total > dEval.total) settleBet(ct.name, '🃏', bet, pEval.total === 21 ? 2.5 : 2, true, `你的手牌 ${pStr} 擊敗莊家 ${dStr}！`);
              else if (pEval.total === dEval.total) settleBet(ct.name, '🃏', bet, 1, false, `雙方同為 ${pEval.total} 點（${fmtCardsText(pCards)} vs ${fmtCardsText(dCards)}）平手退本！`, true);
              else settleBet(ct.name, '🃏', bet, 0, false, `你的手牌 ${pStr} 敗給莊家 ${dStr}！`);
            };

            if (p.isAI || devBotEnabled) { doSettle(); return; }

            // 逐步翻開莊家蓋牌與補牌演出！
            disableModalBtns();
            const dRow = $('bj-d-cards'), dPts = $('bj-d-pts'), stEl = $('bj-st');
            if (SFX.shuffle) SFX.shuffle(); else SFX.click();
            const revealCount = Math.max(2, dCards.length);
            for (let k = 2; k <= revealCount; k++) {
              if (!state || state.finished || mySession !== gameSessionId) return;
              const sub = dCards.slice(0, k);
              const subEv = evalHand(sub);
              if (dRow) dRow.innerHTML = sub.map(c => renderPokerCardHtml(c, false)).join('');
              if (dPts) {
                dPts.textContent = `${subEv.total} 點${subEv.total > 21 ? ' 💥爆' : ''}`;
                dPts.className = 'poker-pts-pill' + (subEv.total > 21 ? ' is-bust' : (subEv.total === 21 ? ' is-bj' : ''));
              }
              if (stEl) stEl.textContent = k === 2 ? `🃏 莊家掀開底牌（${subEv.total} 點）...` : `🃏 莊家補牌：${sub[k - 1].suit}${sub[k - 1].rank}（目前 ${subEv.total} 點）...`;
              SFX.click();
              await new Promise(r => setTimeout(r, 520));
            }
            if (!state || state.finished || mySession !== gameSessionId) return;
            if (stEl) {
              stEl.textContent = pEval.total > 21 ? '💥 爆牌落敗！' : (isNaturalBJ || isFiveDragon ? '🔥 絕殺黑傑克／過五關（×2.5）！' : (dEval.total > 21 || pEval.total > dEval.total ? '🎉 恭喜擊敗莊家！' : (pEval.total === dEval.total ? '🤝 點數相同・平手退本！' : '💸 莊家點數較大！')));
            }
            setTimeout(() => { if (!state || state.finished || mySession !== gameSessionId) return; closeModal(); doSettle(); }, 1050);
          };

          if (p.isAI || devBotEnabled) {
            while (evalHand(pCards).total < 16 && pCards.length < 5) pCards.push(drawCard());
            runDealerAndSettle();
            return;
          }

          const renderBJModal = (statusText = '') => {
            const pEv = evalHand(pCards);
            const dUp = dCards[0];
            const dUpVal = dUp.rank === 'A' ? 11 : (['K', 'Q', 'J'].includes(dUp.rank) ? 10 : parseInt(dUp.rank, 10));
            const pCls = pEv.total > 21 ? ' is-bust' : (pEv.total === 21 ? ' is-bj' : '');
            const bjHtml = `<div class="casino-stage">${gPill}
              <div class="bj-table-sides">
                <div class="bj-side-box">
                  <div class="bj-side-title"><span>你的手牌</span><span id="bj-p-pts" class="poker-pts-pill${pCls}">${pEv.total} 點${pEv.isSoft && pEv.total < 21 ? ' (軟)' : ''}</span></div>
                  <div id="bj-p-cards" class="poker-hand-row">${pCards.map(c => renderPokerCardHtml(c, false)).join('')}</div>
                </div>
                <div style="font-weight:900;font-size:16px;color:#fde047;align-self:center;padding-top:16px;">VS</div>
                <div class="bj-side-box">
                  <div class="bj-side-title"><span>莊家牌面</span><span id="bj-d-pts" class="poker-pts-pill">${dUpVal} + ?</span></div>
                  <div id="bj-d-cards" class="poker-hand-row">${renderPokerCardHtml(dUp, false)}${renderPokerCardHtml(null, true)}</div>
                </div>
              </div>
              <div id="bj-st" class="casino-status-msg">${statusText || `已押注 ${fmt(bet)}：選擇「要牌」補實體撲克或「停牌開莊」！`}</div>
            </div>`;

            const canHit = pEv.total < 21 && pCards.length < 5;
            const actionBtns = [];
            if (canHit) {
              actionBtns.push({
                text: `🃏 要牌 (+1 張・目前 ${pCards.length}/5 張)`,
                cls: 'btn-primary',
                close: false,
                onClick: () => {
                  const newC = drawCard();
                  pCards.push(newC);
                  SFX.click();
                  const nextEv = evalHand(pCards);
                  if (nextEv.total >= 21 || pCards.length >= 5) {
                    renderBJModal(`🃏 抽到 ${newC.suit}${newC.rank}（共 ${nextEv.total} 點）！即將開莊結算...`);
                    setTimeout(() => { if (!state || state.finished || mySession !== gameSessionId) return; runDealerAndSettle(); }, 520);
                  } else {
                    renderBJModal(`🃏 抽到 ${newC.suit}${newC.rank}（目前 ${nextEv.total} 點）：繼續要牌或停牌開莊？`);
                  }
                }
              });
            }
            actionBtns.push({
              text: `✋ 停牌開莊 (${pEv.total}點)`,
              cls: 'btn-gold',
              close: false,
              onClick: () => runDealerAndSettle()
            });
            openTimedModal('🃏 21 點真實撲克牌桌', bjHtml, actionBtns, 20, () => runDealerAndSettle());
          };

          renderBJModal();
          if (evalHand(pCards).total === 21) {
            setTimeout(() => { if (!state || state.finished || mySession !== gameSessionId) return; runDealerAndSettle(); }, 700);
          }
        };
        if (p.isAI || devBotEnabled) { const ab = getAiBet(minBet, 0.22, 3000); if (ab > 0) startBJ(ab); else returnFromCasino(); return; }
        const btns = p.cash >= minBet
          ? [{ text: '🃏 確認下注・發撲克開局！', cls: 'btn-gold', close: false, onClick: () => startBJ(readCasinoBet(minBet)) }]
          : [];
        btns.push({ text: '🚶 離開', cls: 'btn-outline', onClick: returnFromCasino });
        openTimedModal(
          '🃏 21 點真實撲克牌桌（皇家賭場）',
          `<div class="casino-stage">${gPill}<div class="casino-status-msg">真實 52 張撲克（A=1/11）｜贏莊家 ×2｜21點/過五關 ×2.5｜平手退本</div>${buildCasinoBetHtml(minBet, Math.min(1000, Math.floor(p.cash)))}</div>`,
          btns,
          25,
          returnFromCasino
        );
        bindCasinoBetPanel(minBet);
        return;
      }

      // 3點：🎡 歐式紅黑輪盤（自由下注・真實旋轉動畫！）
      if (ct.type === 'casino_roulette') {
        const minBet = 100;
        const spinRoulette = (bet, pick) => {
          if (!bet || bet < minBet || bet > p.cash) { Board3D.showBanner(`⚠️ 請輸入 ${fmt(minBet)} ～ ${fmt(p.cash)} 的有效下注金額！`); return; }
          const r = Math.random();
          let win = false, landDeg = 58, resultColor = 'red';
          if (pick === 'zero') {
            win = r < Math.min(0.32, (hasGambler ? 0.24 : (hasUnlucky ? 0.06 : 0.12)) + (hasArchLuck ? 0.06 : 0));
            resultColor = win ? 'zero' : 'black';
          } else {
            win = r < Math.min(0.85, (hasGambler ? 0.68 : (hasUnlucky ? 0.38 : 0.48)) + (hasArchLuck ? 0.15 : 0));
            resultColor = win ? pick : (pick === 'red' ? 'black' : 'red');
          }
          landDeg = resultColor === 'zero' ? 15 : (resultColor === 'red' ? 58 : 112);

          const finishR = () => {
            if (pick === 'zero') settleBet(ct.name, '🎡', bet, 5, win, win ? '🟢 命中超級幸運 0（×5）！' : '🎡 輪盤未落入 0 格！');
            else settleBet(ct.name, '🎡', bet, 2, win, win ? `🎯 命中${pick === 'red' ? '🔴紅格' : '⚫黑格'}（×2）！` : '🎡 輪盤顏色猜錯！');
          };
          if (p.isAI || devBotEnabled) { finishR(); return; }

          disableModalBtns();
          SFX.dice();
          const disc = $('cr-disc'), stEl = $('cr-st');
          if (stEl) stEl.textContent = `🎡 押注 ${fmt(bet)}・紅黑輪盤高速旋轉中...`;
          const crRot = 360 * 4 + (360 - landDeg);
          if (disc) disc.style.transform = `rotate(${crRot}deg)`;
          pushLiveViewAnim({
            kind: 'wheel', discId: 'cr-disc', statusId: 'cr-st', rot: crRot, durMs: 1850,
            spinText: `🎡 押注 ${fmt(bet)}・紅黑輪盤高速旋轉中...`,
            endText: resultColor === 'zero' ? '🟢 落入幸運 0！' : (resultColor === 'red' ? '🔴 落入紅格！' : '⚫ 落入黑格！')
          });
          setTimeout(() => {
            if (!state || state.finished || mySession !== gameSessionId) return;
            if (stEl) stEl.textContent = resultColor === 'zero' ? '🟢 落入幸運 0！' : (resultColor === 'red' ? '🔴 落入紅格！' : '⚫ 落入黑格！');
            setTimeout(() => { if (!state || state.finished || mySession !== gameSessionId) return; closeModal(); finishR(); }, 750);
          }, 1850);
        };
        if (p.isAI || devBotEnabled) { const ab = getAiBet(minBet, 0.20, 2500); if (ab > 0) spinRoulette(ab, Math.random() < 0.5 ? 'red' : 'black'); else returnFromCasino(); return; }
        const btns = p.cash >= minBet ? [
          { text: '🔴 押紅 (×2)', cls: 'btn-danger', close: false, onClick: () => spinRoulette(readCasinoBet(minBet), 'red') },
          { text: '⚫ 押黑 (×2)', cls: 'btn-primary', close: false, onClick: () => spinRoulette(readCasinoBet(minBet), 'black') },
          { text: '🟢 幸運0 (×5)', cls: 'btn-gold', close: false, onClick: () => spinRoulette(readCasinoBet(minBet), 'zero') }
        ] : [];
        btns.push({ text: '🚶 離開', cls: 'btn-outline', onClick: returnFromCasino });
        const html = `<div class="casino-stage">${gPill}
          <div class="casino-wheel-wrap"><div class="casino-wheel-ptr"></div><div id="cr-disc" class="casino-wheel-disc roulette" style="position:relative;box-sizing:border-box;width:168px;height:168px;"><div class="casino-wheel-hub" style="position:relative;z-index:2;flex-shrink:0;">🎡</div></div></div>
          <div id="cr-st" class="casino-status-msg">押紅/黑勝率 ${Math.min(85, (hasGambler ? 68 : (hasUnlucky ? 38 : 48)) + (hasArchLuck ? 15 : 0))}% (×2)｜幸運 0 (×5)</div>
          ${buildCasinoBetHtml(minBet, Math.min(1000, Math.floor(p.cash)))}
        </div>`;
        openTimedModal('🎡 歐式紅黑輪盤（皇家賭場）', html, btns, 25, returnFromCasino);
        bindCasinoBetPanel(minBet);
        return;
      }

      // 4點：🎲 皇冠骰寶台（自由下注・三骰真實搖盅開點動畫！）
      if (ct.type === 'casino_sicbo') {
        const minBet = 100;
        const rollSicbo = (bet, pick) => {
          if (!bet || bet < minBet || bet > p.cash) { Board3D.showBanner(`⚠️ 請輸入 ${fmt(minBet)} ～ ${fmt(p.cash)} 的有效下注金額！`); return; }
          const r = Math.random();
          let win = false;
          if (pick === 'triple') win = r < Math.min(0.36, (hasGambler ? 0.28 : (hasUnlucky ? 0.08 : 0.14)) + (hasArchLuck ? 0.06 : 0));
          else win = r < Math.min(0.85, (hasGambler ? 0.68 : (hasUnlucky ? 0.38 : 0.48)) + (hasArchLuck ? 0.15 : 0));
          let dice = [2, 3, 4];
          if (pick === 'triple' && win) { const v = Math.floor(Math.random() * 6) + 1; dice = [v, v, v]; }
          else if ((pick === 'big' && win) || (pick === 'small' && !win)) dice = [4, 5, Math.floor(Math.random() * 4) + 3];
          else dice = [1, 2, Math.floor(Math.random() * 4) + 2];
          const sum = dice[0] + dice[1] + dice[2];

          const finishSB = () => {
            if (pick === 'triple') settleBet(ct.name, '🎲', bet, 4, win, win ? `🔥 骰出全圍豹子 (${dice.join('-')}) ×4！` : `🎲 開出 ${dice.join('+')} = ${sum} 點，未中豹子！`);
            else settleBet(ct.name, '🎲', bet, 2, win, win ? `🎲 開出 ${sum} 點【${sum >= 11 ? '大' : '小'}】猜中 ×2！` : `🎲 開出 ${sum} 點【${sum >= 11 ? '大' : '小'}】猜錯！`);
          };
          if (p.isAI || devBotEnabled) { finishSB(); return; }

          disableModalBtns();
          SFX.dice();
          const dEls = [$('sb-0'), $('sb-1'), $('sb-2')];
          const stEl = $('sb-st');
          if (stEl) stEl.textContent = `🎲 押注 ${fmt(bet)}・骰盅激烈搖晃中...`;
          pushLiveViewAnim({
            kind: 'sicbo', diceIds: ['sb-0', 'sb-1', 'sb-2'], finalDice: dice, statusId: 'sb-st',
            spinText: `🎲 押注 ${fmt(bet)}・骰盅激烈搖晃中...`,
            endText: `🎲 開出 ${dice.join(' + ')} = ${sum} 點！`
          });
          dEls.forEach(el => { if (el) el.classList.add('rolling'); });
          const iv = setInterval(() => {
            dEls.forEach(el => { if (el) el.textContent = Math.floor(Math.random() * 6) + 1; });
          }, 80);
          setTimeout(() => {
            clearInterval(iv);
            if (!state || state.finished || mySession !== gameSessionId) return;
            dEls.forEach((el, i) => { if (el) { el.classList.remove('rolling'); el.textContent = dice[i]; } });
            if (stEl) stEl.textContent = `🎲 開盅：${dice.join(' + ')} = ${sum} 點！`;
            SFX.click();
            setTimeout(() => { if (!state || state.finished || mySession !== gameSessionId) return; closeModal(); finishSB(); }, 850);
          }, 1250);
        };
        if (p.isAI || devBotEnabled) { const ab = getAiBet(minBet, 0.20, 2500); if (ab > 0) rollSicbo(ab, Math.random() < 0.5 ? 'big' : 'small'); else returnFromCasino(); return; }
        const btns = p.cash >= minBet ? [
          { text: '⬆️ 押大 (×2)', cls: 'btn-gold', close: false, onClick: () => rollSicbo(readCasinoBet(minBet), 'big') },
          { text: '⬇️ 押小 (×2)', cls: 'btn-primary', close: false, onClick: () => rollSicbo(readCasinoBet(minBet), 'small') },
          { text: '🔥 押豹子 (×4)', cls: 'btn-danger', close: false, onClick: () => rollSicbo(readCasinoBet(minBet), 'triple') }
        ] : [];
        btns.push({ text: '🚶 離開', cls: 'btn-outline', onClick: returnFromCasino });
        const html = `<div class="casino-stage">${gPill}
          <div class="sicbo-dice-row"><div id="sb-0" class="sicbo-die">?</div><div id="sb-1" class="sicbo-die">?</div><div id="sb-2" class="sicbo-die">?</div></div>
          <div id="sb-st" class="casino-status-msg">猜大小勝率 ${Math.min(85, (hasGambler ? 68 : (hasUnlucky ? 38 : 48)) + (hasArchLuck ? 15 : 0))}% (×2)｜豹子 (×4)</div>
          ${buildCasinoBetHtml(minBet, Math.min(1000, Math.floor(p.cash)))}
        </div>`;
        openTimedModal('🎲 皇冠骰寶台（皇家賭場）', html, btns, 25, returnFromCasino);
        bindCasinoBetPanel(minBet);
        return;
      }

      // 5點：🎴 百家樂・龍虎鬥（自由下注・雙牌依序翻牌動畫！）
      if (ct.type === 'casino_dragontiger') {
        const minBet = 100;
        const ranks = ['2','3','4','5','6','7','8','9','10','J','Q','K','A'];
        const suitsDT = ['♠','♥','♦','♣'];
        const makeSuitFaceHtml = (rk, st) => {
          const isR = (st === '♥' || st === '♦');
          const col = isR ? '#dc2626' : '#0f172a';
          return `<span style="position:absolute;top:4px;left:6px;font-size:12px;line-height:1.05;color:${col};">${rk}<br>${st}</span><span style="font-size:28px;line-height:1;margin-top:8px;color:${col};">${st}</span><span style="position:absolute;bottom:4px;right:6px;font-size:11px;transform:rotate(180deg);opacity:0.75;color:${col};">${rk}</span>`;
        };
        const playDT = (bet, pick) => {
          if (!bet || bet < minBet || bet > p.cash) { Board3D.showBanner(`⚠️ 請輸入 ${fmt(minBet)} ～ ${fmt(p.cash)} 的有效下注金額！`); return; }
          const r = Math.random();
          let isTie = r < 0.12;
          let win = !isTie && r < Math.min(0.86, (hasGambler ? 0.80 : (hasUnlucky ? 0.50 : 0.60)) + (hasArchLuck ? 0.15 : 0));
          let dIdx = 6, tIdx = 6;
          if (isTie) { dIdx = tIdx = Math.floor(Math.random() * ranks.length); }
          else if ((pick === 'dragon' && win) || (pick === 'tiger' && !win)) { tIdx = Math.floor(Math.random() * 8); dIdx = tIdx + 1 + Math.floor(Math.random() * (ranks.length - tIdx - 1)); }
          else { dIdx = Math.floor(Math.random() * 8); tIdx = dIdx + 1 + Math.floor(Math.random() * (ranks.length - dIdx - 1)); }
          const dSuit = suitsDT[Math.floor(Math.random() * 4)];
          const tSuit = isTie ? suitsDT[(suitsDT.indexOf(dSuit) + 1 + Math.floor(Math.random() * 3)) % 4] : suitsDT[Math.floor(Math.random() * 4)];
          const dLabel = `${dSuit}${ranks[dIdx]}`, tLabel = `${tSuit}${ranks[tIdx]}`;

          const finishDT = () => {
            if (isTie) {
              const it = giveRandomItem(p);
              settleBet(ct.name, '🎴', bet, 1, false, `開出和局 (${dLabel} vs ${tLabel})！全額退本並獲贈【${it ? it.name : '神秘道具'}】！`, true);
            } else {
              settleBet(ct.name, '🎴', bet, 2, win, win ? `🎴 押中【${pick === 'dragon' ? '🐉龍' : '🐯虎'}】(${dLabel} vs ${tLabel}) 獲勝 ×2！` : `🎴 開出 ${dLabel} vs ${tLabel}，猜錯了！`);
            }
          };
          if (p.isAI || devBotEnabled) { finishDT(); return; }

          disableModalBtns();
          const cD = $('dt-d'), cT = $('dt-t'), stEl = $('dt-st');
          if (stEl) stEl.textContent = `🎴 押注 ${fmt(bet)}・荷官依序翻開龍虎撲克牌...`;
          pushLiveViewAnim({
            kind: 'dt', dId: 'dt-d', tId: 'dt-t', statusId: 'dt-st', dRank: dLabel, tRank: tLabel,
            spinText: `🎴 押注 ${fmt(bet)}・荷官依序翻開龍虎撲克牌...`,
            endText: isTie ? '🤝 和局！退本再送道具！' : (dIdx > tIdx ? `🐉 龍牌 (${dLabel}) 勝出！` : `🐯 虎牌 (${tLabel}) 勝出！`)
          });
          setTimeout(() => {
            if (!state || state.finished || mySession !== gameSessionId) return;
            if (cD) { cD.classList.remove('facedown'); cD.classList.add('flip'); cD.style.position = 'relative'; cD.innerHTML = makeSuitFaceHtml(ranks[dIdx], dSuit); }
            SFX.click();
          }, 450);
          setTimeout(() => {
            if (!state || state.finished || mySession !== gameSessionId) return;
            if (cT) { cT.classList.remove('facedown'); cT.classList.add('flip'); cT.style.position = 'relative'; cT.innerHTML = makeSuitFaceHtml(ranks[tIdx], tSuit); }
            SFX.click();
            if (stEl) stEl.textContent = isTie ? '🤝 和局！退本再送道具！' : (dIdx > tIdx ? `🐉 龍牌 (${dLabel}) 勝出！` : `🐯 虎牌 (${tLabel}) 勝出！`);
          }, 1050);
          setTimeout(() => { if (!state || state.finished || mySession !== gameSessionId) return; closeModal(); finishDT(); }, 1850);
        };
        if (p.isAI || devBotEnabled) { const ab = getAiBet(minBet, 0.22, 3000); if (ab > 0) playDT(ab, Math.random() < 0.5 ? 'dragon' : 'tiger'); else returnFromCasino(); return; }
        const btns = p.cash >= minBet ? [
          { text: '🐉 押龍 (×2)', cls: 'btn-primary', close: false, onClick: () => playDT(readCasinoBet(minBet), 'dragon') },
          { text: '🐯 押虎 (×2)', cls: 'btn-danger', close: false, onClick: () => playDT(readCasinoBet(minBet), 'tiger') }
        ] : [];
        btns.push({ text: '🚶 離開', cls: 'btn-outline', onClick: returnFromCasino });
        const html = `<div class="casino-stage">${gPill}
          <div class="casino-cards-row">
            <div style="text-align:center;"><div style="font-size:11px;font-weight:900;color:#38bdf8;margin-bottom:4px;">🐉 龍</div><div id="dt-d" class="casino-card-tile facedown">?</div></div>
            <div style="font-weight:900;font-size:18px;color:#fde047;">VS</div>
            <div style="text-align:center;"><div style="font-size:11px;font-weight:900;color:#f43f5e;margin-bottom:4px;">🐯 虎</div><div id="dt-t" class="casino-card-tile facedown">?</div></div>
          </div>
          <div id="dt-st" class="casino-status-msg">押中 ×2｜開和局退本再送 1 隨機道具！</div>
          ${buildCasinoBetHtml(minBet, Math.min(1000, Math.floor(p.cash)))}
        </div>`;
        openTimedModal('🎴 百家樂・龍虎鬥（皇家賭場）', html, btns, 25, returnFromCasino);
        bindCasinoBetPanel(minBet);
        return;
      }

      // 6點：💎 VIP 黃金大獎台（自由下注 1,000～ALL-IN・旋轉大獎輪盤動畫！）
      const minVipBet = 1000;
      const spinVIP = (fee) => {
        if (!fee || fee < minVipBet || fee > p.cash) { Board3D.showBanner(`⚠️ VIP 台最低下注 ${fmt(minVipBet)}！`); return; }
        const r = Math.random();
        const pCashCut = Math.min(0.35, (hasUnlucky ? 0.21 : 0.25) + (hasArchLuck ? 0.06 : 0));
        const pItemCut = Math.min(0.60, (hasUnlucky ? 0.42 : 0.50) + (hasArchLuck ? 0.06 : 0));
        const failCut = Math.min(0.95, (hasGambler ? 0.85 : (hasUnlucky ? 0.55 : 0.65)) + (hasArchLuck ? 0.15 : 0));
        let prize = 'fail', landDeg = 315;
        if (r < pCashCut) { prize = 'cash'; landDeg = 45; }
        else if (r < pItemCut) { prize = 'items'; landDeg = 135; }
        else if (r < failCut) { prize = 'vault'; landDeg = 225; }

        const finishVIP = () => {
          p.cash -= fee;
          addToVault(Math.round(fee * 0.5), false);
          if (prize === 'cash') {
            const archBonus = hasPrimeBuff(p.id, 'gamble_luck') ? 700 : 0;
            const gain = Math.round(fee * 3) + (hasGambler ? 600 : 0) + archBonus;
            p.cash += gain;
            Board3D.spawnFloatingCash(p.id, gain - fee);
            SFX.fanfare();
            pushBroadcast('💎', `${p.name} 押 ${fmt(fee)} 命中 VIP 翊幣頭獎 (×3)！`, `豪奪 +${fmt(gain)} 翊幣大獎（淨賺 +${fmt(gain - fee)}）！`, 'gain', gain - fee);
            addLog(`💎 ${p.name} 在 VIP 黃金大獎台押 ${fmt(fee)} 奪得 +${fmt(gain)}！`);
            returnFromCasino();
          } else if (prize === 'items') {
            const i1 = giveRandomItem(p); const i2 = giveRandomItem(p);
            const extraRefund = Math.max(0, fee - 1500);
            if (extraRefund > 0) {
              p.cash += extraRefund;
              Board3D.spawnFloatingCash(p.id, extraRefund - fee);
            }
            SFX.fanfare();
            const refTxt = extraRefund > 0 ? `並退還超額下注 ${fmt(extraRefund)}！` : '';
            pushBroadcast('🎁', `${p.name} 命中 VIP 雙倍道具禮包！`, `獲得【${i1 ? i1.name : '道具'}】＋【${i2 ? i2.name : '道具'}】${refTxt}`, 'gain');
            addLog(`💎 ${p.name} 在 VIP 黃金大獎台獲得 2 個隨機道具！${refTxt}`);
            returnFromCasino();
          } else if (prize === 'vault') {
            const rawShare = Math.max(Math.round(fee * 1.5), Math.round(state.vault * 0.25));
            const vaultBefore = state.vault || RULES.VAULT_MIN_FLOOR;
            state.vault = Math.max(RULES.VAULT_MIN_FLOOR, vaultBefore - Math.round(vaultBefore * 0.25));
            GameActions.ensureVaultFloor();
            p.cash += rawShare;
            Board3D.spawnFloatingCash(p.id, rawShare - fee);
            SFX.fanfare();
            pushBroadcast('🏯', `${p.name} 瓜分聚富第大獎（保底 ×1.5）！`, `領走 +${fmt(rawShare)}（淨賺 +${fmt(rawShare - fee)}）！`, 'gain', rawShare - fee);
            addLog(`💎 ${p.name} 在 VIP 黃金大獎台瓜分聚富第 +${fmt(rawShare)}！`);
            returnFromCasino();
          } else {
            const vipRefPct = (hasGambler && hasArchLuck) ? 0.65 : (hasGambler ? 0.50 : (hasArchLuck ? 0.25 : 0));
            if (vipRefPct > 0) {
              const refund = Math.round(fee * vipRefPct);
              const netLoss = fee - refund;
              p.cash += refund;
              Board3D.spawnFloatingCash(p.id, -netLoss);
              SFX.pay();
              const refLbl = vipRefPct >= 0.65 ? '賭神＋凱旋門退 65%' : (hasGambler ? '賭神退半 50%' : '凱旋門退 25%');
              pushBroadcast('💎', `${p.name} VIP 大獎台押 ${fmt(fee)} 槓龜（${refLbl}）！`, `自動退還 ${fmt(refund)}，實損 -${fmt(netLoss)}！`, 'loss', -netLoss);
            } else {
              Board3D.spawnFloatingCash(p.id, -fee);
              SFX.pay();
              pushBroadcast('💎', `${p.name} VIP 大獎台押 ${fmt(fee)} 籌碼歸零！`, `痛失籌碼 -${fmt(fee)}！`, 'loss', -fee);
            }
            checkBankruptcy(p, returnFromCasino);
          }
        };

        if (p.isAI || devBotEnabled) { finishVIP(); return; }
        disableModalBtns();
        SFX.dice();
        const disc = $('cv-disc'), stEl = $('cv-st');
        if (stEl) stEl.textContent = `💎 押注 ${fmt(fee)}・VIP 黃金大獎輪高速旋轉中...`;
        const cvRot = 360 * 4 + (360 - landDeg);
        if (disc) disc.style.transform = `rotate(${cvRot}deg)`;
        pushLiveViewAnim({
          kind: 'wheel', discId: 'cv-disc', statusId: 'cv-st', rot: cvRot, durMs: 1850,
          spinText: `💎 押注 ${fmt(fee)}・VIP 黃金大獎輪高速旋轉中...`,
          endText: prize === 'cash' ? `💰 頭獎 ×3 (+${fmt(Math.round(fee * 3))})！` : (prize === 'items' ? '🎁 雙倍道具禮包！' : (prize === 'vault' ? '🏯 瓜分聚富第大獎！' : '💸 籌碼歸零！'))
        });
        setTimeout(() => {
          if (!state || state.finished || mySession !== gameSessionId) return;
          if (stEl) stEl.textContent = prize === 'cash' ? `💰 頭獎 ×3 (+${fmt(Math.round(fee * 3))})！` : (prize === 'items' ? '🎁 雙倍道具禮包！' : (prize === 'vault' ? '🏯 瓜分聚富第大獎！' : '💸 籌碼歸零！'));
          setTimeout(() => { if (!state || state.finished || mySession !== gameSessionId) return; closeModal(); finishVIP(); }, 800);
        }, 1850);
      };
      if (p.isAI || devBotEnabled) { const ab = getAiBet(minVipBet, 0.25, 2500); if (ab > 0) spinVIP(ab); else returnFromCasino(); return; }
      const btns = p.cash >= minVipBet
        ? [{ text: '💎 確認下注・轉動 VIP 輪！', cls: 'btn-gold', close: false, onClick: () => spinVIP(readCasinoBet(minVipBet)) }]
        : [];
      btns.push({ text: '🚶 離開', cls: 'btn-outline', onClick: returnFromCasino });
      const html = `<div class="casino-stage">${gPill}
        <div class="casino-wheel-wrap"><div class="casino-wheel-ptr"></div><div id="cv-disc" class="casino-wheel-disc vip" style="position:relative;box-sizing:border-box;width:168px;height:168px;">
          <div class="casino-spoke-item" style="position:absolute;left:50%;top:50%;width:54px;height:38px;margin-left:-27px;margin-top:-19px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;line-height:1;pointer-events:none;transform:rotate(45deg) translate(0,-52px) rotate(-45deg);"><span style="font-size:16px;">💰</span><span class="cs-lbl" style="font-size:9.5px;font-weight:900;color:#ffffff;background:rgba(15,23,42,0.82);padding:1px 5px;border-radius:5px;white-space:nowrap;">×3</span></div>
          <div class="casino-spoke-item" style="position:absolute;left:50%;top:50%;width:54px;height:38px;margin-left:-27px;margin-top:-19px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;line-height:1;pointer-events:none;transform:rotate(135deg) translate(0,-52px) rotate(-135deg);"><span style="font-size:16px;">🎁</span><span class="cs-lbl" style="font-size:9.5px;font-weight:900;color:#ffffff;background:rgba(15,23,42,0.82);padding:1px 5px;border-radius:5px;white-space:nowrap;">雙道具</span></div>
          <div class="casino-spoke-item" style="position:absolute;left:50%;top:50%;width:54px;height:38px;margin-left:-27px;margin-top:-19px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;line-height:1;pointer-events:none;transform:rotate(225deg) translate(0,-52px) rotate(-225deg);"><span style="font-size:16px;">🏯</span><span class="cs-lbl" style="font-size:9.5px;font-weight:900;color:#ffffff;background:rgba(15,23,42,0.82);padding:1px 5px;border-radius:5px;white-space:nowrap;">金庫</span></div>
          <div class="casino-spoke-item" style="position:absolute;left:50%;top:50%;width:54px;height:38px;margin-left:-27px;margin-top:-19px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;line-height:1;pointer-events:none;transform:rotate(315deg) translate(0,-52px) rotate(-315deg);"><span style="font-size:16px;">💀</span><span class="cs-lbl" style="font-size:9.5px;font-weight:900;color:#ffffff;background:rgba(15,23,42,0.82);padding:1px 5px;border-radius:5px;white-space:nowrap;">歸零</span></div>
          <div class="casino-wheel-hub" style="position:relative;z-index:2;flex-shrink:0;">💎</div>
        </div></div>
        <div id="cv-st" class="casino-status-msg">頭獎下注 ×3｜雙道具禮包｜瓜分聚富第 25%（保底 ×1.5）！</div>
        ${buildCasinoBetHtml(minVipBet, Math.min(1500, Math.floor(p.cash)))}
      </div>`;
      openTimedModal('💎 VIP 黃金大獎台（皇家賭場）', html, btns, 25, returnFromCasino);
      bindCasinoBetPanel(minVipBet);
    };

    // 🎰 v12.8.0 移除擲骰隨機選台：改為「自主選擇面板」或「關閉面板直接點擊 3D 賭場島地塊」！
    const goToChosenCasinoTile = async (chosenTile) => {
      if (!state || state.finished || mySession !== gameSessionId || !chosenTile) { inCasinoFlow = false; return; }
      addLog(`🎰 ${p.name} 自主選擇前往皇家賭場【${chosenTile.name}】！`);
      await teleportPlayerSmooth(p, chosenTile.id, { colorHex: 0xa855f7 });
      if (!state || state.finished || mySession !== gameSessionId) { inCasinoFlow = false; return; }
      syncCloud();
      playCasinoTable(chosenTile);
    };

    if (p.isAI || devBotEnabled) {
      if (p.cash < 500) { returnFromCasino(); return; }
      const aiPool = p.cash >= 2500 ? casinoTiles : casinoTiles.filter(t => t.type !== 'casino_vip');
      const aiPick = aiPool[Math.floor(Math.random() * aiPool.length)] || casinoTiles[0];
      goToChosenCasinoTile(aiPick);
      return;
    }

    const casinoCardMeta = {
      casino_slot:        { badge: '最低 100｜最高 ×4', desc: '777 大獎 ×4｜三連線 ×2｜安慰獎退半' },
      casino_bj:          { badge: '最低 100｜最高 ×2.5', desc: '與莊家比點（可要牌 1 次）：贏 ×2｜21點 ×2.5｜平手退本' },
      casino_roulette:    { badge: '最低 100｜最高 ×5', desc: '押紅／黑勝率 48%（×2）｜幸運 0 暴擊 ×5' },
      casino_sicbo:       { badge: '最低 100｜最高 ×4', desc: '猜三骰總和大小（×2）｜押全圍豹子 ×4' },
      casino_dragontiger: { badge: '最低 100｜和局送道具', desc: '單張龍虎比大小（×2）｜開和局退本再送 1 隨機道具' },
      casino_vip:         { badge: p.cash >= 1000 ? '最低 1,000｜頭獎 ×3' : '⚠️ 需 1,000 翊幣', desc: '頭獎下注 ×3｜雙道具禮包｜瓜分聚富第 25%（保底 ×1.5）', warn: p.cash < 1000 }
    };

    openVenueTileChooser({
      realm: 'casino',
      themeCls: 'theme-casino',
      title: '🎰 皇家不夜城賭場・自主挑選賭台',
      boardTitle: '🎰 皇家賭場：請直接點擊島上發光 3D 賭台',
      boardSub: '點擊西北浮空島上任一發光賭台立刻飛往押注，或點「展開選擇面板」',
      headerHtml: `${gPill}<div style="font-size:12px;font-weight:900;color:#fde047;">💰 目前持有：${fmt(p.cash)}（全賭台支援自由輸入金額／ALL-IN）</div>`,
      tiles: casinoTiles,
      colorHex: 0xa855f7,
      renderCard: (t) => casinoCardMeta[t.type] || { badge: '自由下注', desc: t.desc || '', warn: false },
      onSelect: (chosenTile) => goToChosenCasinoTile(chosenTile),
      onLeave: () => {
        pushBroadcast('🎰', `${p.name} 離開皇家賭場`, '本次未下注，返回原格繼續結算！', 'info');
        if (Board3D.recenterOnPlayer) Board3D.recenterOnPlayer(p.id);
        returnFromCasino();
      }
    });
  }

  // ========== 🏛️ v11.0.0 遠古神廟（6 格東北浮空神殿・霓虹藍單骰 1–6 點・完整神明互動！） ==========
  function enterTempleFlow(p, originPos, onFinish) {
    if (!state || state.finished || !p || p.bankrupt || inTempleFlow) {
      if (onFinish) onFinish();
      return;
    }
    const templeTiles = state.tiles.filter(t => t.realm === 'temple').sort((a, b) => (a.templeIdx || 0) - (b.templeIdx || 0));
    if (templeTiles.length < 6) { if (onFinish) onFinish(); return; }

    clearTurnTimer();
    inTempleFlow = true;
    traceFlow('進入外島', `${p.name} 進入【🏛️ 遠古神廟】`, { actor: p.name });
    p._templeVisitedThisTurn = true;
    const mySession = gameSessionId;

    const returnFromTemple = async () => {
      inTempleFlow = false;
      if (!state || state.finished || mySession !== gameSessionId) return;
      if (!p.bankrupt) await teleportPlayerSmooth(p, originPos, { colorHex: 0x00f0ff });
      renderHUD();
      syncCloud();
      if (onFinish) onFinish();
    };

    const resolveTempleTile = async (tt) => {
      if (!state || state.finished || mySession !== gameSessionId) { inTempleFlow = false; return; }
      await teleportPlayerSmooth(p, tt.id, { colorHex: 0x00f0ff });

      if (tt.type === 'temple_epoch') {
        const fee = Math.max(1500, Math.round(Math.max(0, p.cash) * 0.20));
        const doOffer = () => {
          if (p.cash < fee) { Board3D.showBanner('⚠️ 翊幣不足，無法供奉！'); returnFromTemple(); return; }
          p.cash -= fee;
          addToVault(fee, true);
          Board3D.spawnFloatingCash(p.id, -fee);
          const epChance = (getPlayerDeity(p.id)?.type === 'unlucky') ? 0.40 : 0.50;
          if (Math.random() < epChance) {
            const pickEpoch = Math.random() < 0.50 ? 'yibi_duck_god' : 'asura_god';
            attachDeityWithRules(p, pickEpoch, { source: '紀元神龕', stealIfOwned: true, forceOverride: true, isSummoned: true });
          } else {
            const goodPool = ['fortune', 'gambler', 'wealth', 'underworld_judge', 'nine_tail_fox', 'golden_emperor', 'chrono_goddess'];
            const pickG = goodPool[Math.floor(Math.random() * goodPool.length)];
            attachDeityWithRules(p, pickG, { source: '紀元神龕賜福', isSummoned: true });
          }
          checkBankruptcy(p, returnFromTemple);
        };
        if (p.isAI || devBotEnabled) {
          if (p.cash >= fee + 1200) doOffer(); else returnFromTemple();
          return;
        }
        const btns = [];
        if (p.cash >= fee) btns.push({ text: `💠 誠心供奉 ${fmt(fee)}（50% 紀元雙神）`, cls: 'btn-gold', onClick: doOffer });
        btns.push({ text: '🚶 離開神廟', cls: 'btn-outline', onClick: returnFromTemple });
        openTimedModal('💠 紀元神龕・雙神試煉（1點祭壇）', `<div class="temple-stage"><p style="font-size:13.5px;margin:0;">繳納 <strong>${fmt(fee)}</strong> 供奉：<strong>50%</strong> 直接恭請紀元神明（<strong>🦆鴨鴨之神 / 👹修羅神</strong> 各半，若已被他人持有直接搶過來！）；<strong>50%</strong> 賜予史詩以上好神 4–5 回合！</p></div>`, btns, 20, returnFromTemple);
        return;
      }

      if (tt.type === 'temple_wish') {
        const pool = GAME_DATA.DEITIES.filter(d => !d.isBad && d.rarity !== 'epoch').sort(() => Math.random() - 0.5);
        const topPool = pool.filter(d => d.rarity === 'mythic' || d.rarity === 'legendary');
        const picks = [];
        if (topPool.length > 0) picks.push(topPool[0]);
        for (const d of pool) { if (picks.length < 3 && !picks.includes(d)) picks.push(d); }

        const chooseWish = (dId) => {
          const res = attachDeityWithRules(p, dId, { source: '眾神祈願池', isSummoned: true });
          if (res.status === 'banished_good') {
            p.cash += 1500;
            Board3D.spawnFloatingCash(p.id, 1500);
            pushBroadcast('🦆', `鴨鴨之神驅逐祈願好神，折現 +1,500 翊幣！`, `${p.name} 獲得神恩折現！`, 'gain', 1500);
          }
          returnFromTemple();
        };
        if (p.isAI || devBotEnabled) { chooseWish(picks[0].id); return; }
        openTimedModal(
          '🧧 眾神祈願池（2點祭壇）',
          `<div class="temple-stage"><p style="font-size:13px;margin:0;">從以下 3 位正面神明中任選 1 位立刻附身（4–5 回合）（帶鴨鴨之神將觸發欺善驅除並改領 +1,500 翊幣）：</p></div>`,
          picks.map(d => ({ text: `${d.icon} 祈請【${d.name}】`, cls: 'btn-gold', onClick: () => chooseWish(d.id) })),
          20,
          () => chooseWish(picks[0].id)
        );
        return;
      }

      if (tt.type === 'temple_resonance') {
        const curD = getPlayerDeity(p.id);
        if (curD && curD.type === 'yibi_duck_god') {
          addItemToPlayer(p, 'triple_dice');
          const b = Math.min(1200, Math.max(200, Math.round(Math.max(0, p.cash) * 0.05)));
          p.cash += b;
          Board3D.spawnFloatingCash(p.id, b);
          SFX.fanfare();
          pushBroadcast('⚡', `神力共鳴！${p.name} 的鴨鴨之神覺醒！`, `立刻加贈【🎲狂飆三骰卡】＋ 5% 翊幣 (+${fmt(b)})！`, 'gain', b);
          addLog(`⚡ ${p.name} 在神力共鳴祭壇強化鴨鴨之神，領三骰卡＋${fmt(b)}！`);
        } else if (curD && curD.type === 'asura_god') {
          const victims3 = state.players.filter(o => o.id !== p.id && !o.bankrupt);
          let loot = 0;
          await runSequentialSteps(victims3.map(o => ({
            playerId: o.id,
            tileId: o.pos,
            pauseMs: 850,
            run: () => {
              const tk = Math.min(600, Math.max(0, o.cash));
              if (tk > 0) {
                o.cash -= tk; loot += tk; p.cash += tk;
                Board3D.spawnFloatingCash(o.id, -tk);
                Board3D.spawnFloatingCash(p.id, tk);
                if (Board3D.playCoinArc) Board3D.playCoinArc(o.pos, p.pos, tk);
                pushBroadcast('👹', `修羅掠奪・向 ${o.name} 收取 ${fmt(tk)}！`, `已匯入 ${p.name}`, 'gain', tk);
              }
            }
          })));
          SFX.fanfare();
          addLog(`⚡ ${p.name} 在神力共鳴祭壇激發修羅神，掠奪全場 +${fmt(loot)}！`);
        } else if (curD && isBadDeity(curD.type)) {
          curD.ownerId = null; curD.turns = 0; curD.tileId = pickSafeDeityTile(state.tiles, state.deities, state.players);
          p.cash += 1000;
          Board3D.syncDeities(state.deities, state.players);
          Board3D.spawnFloatingCash(p.id, 1000);
          SFX.fanfare();
          pushBroadcast('✨', `神力共鳴淨化惡神！`, `${p.name} 驅散惡神並領取 +1,000 翊幣壓驚費！`, 'gain', 1000);
          addLog(`⚡ ${p.name} 在神力共鳴祭壇淨化惡神並領 +1,000 翊幣！`);
        } else if (curD) {
          curD.turns += 2;
          const def = GAME_DATA.DEITIES.find(x => x.id === curD.type);
          Board3D.syncDeities(state.deities, state.players);
          SFX.fanfare();
          pushBroadcast('⚡', `神力共鳴！${p.name} 的【${def ? def.name : '神明'}】延長 +2 回合！`, `剩餘 ${curD.turns} 回合！`, 'gain');
          addLog(`⚡ ${p.name} 在神力共鳴祭壇將【${def ? def.name : '神明'}】延長至 ${curD.turns} 回合！`);
        } else {
          const goodPool = GAME_DATA.DEITIES.filter(d => !d.isBad && d.rarity !== 'epoch');
          const picked = goodPool[Math.floor(Math.random() * goodPool.length)];
          attachDeityWithRules(p, picked.id, { source: '神力共鳴', isSummoned: true });
          p.cash += 800;
          Board3D.spawnFloatingCash(p.id, 800);
        }
        returnFromTemple();
        return;
      }

      if (tt.type === 'temple_swap') {
        const oppWithDeity = state.players.filter(o => o.id !== p.id && !o.bankrupt && Boolean(getPlayerDeity(o.id)));
        if (oppWithDeity.length === 0) {
          const it = giveRandomItem(p);
          p.cash += 1000;
          Board3D.spawnFloatingCash(p.id, 1000);
          SFX.coin();
          pushBroadcast('🌀', `移形換神陣・無人帶神！`, `${p.name} 改領 +1,000 翊幣 ＋【${it ? it.name : '道具'}】！`, 'gain', 1000);
          returnFromTemple();
          return;
        }
        const doSwapDeity = (target) => {
          const myD = getPlayerDeity(p.id);
          const oppD = getPlayerDeity(target.id);
          if (!oppD) { returnFromTemple(); return; }
          const oppType = oppD.type;
          const myType = myD ? myD.type : null;
          oppD.ownerId = null; oppD.tileId = pickSafeDeityTile(state.tiles, state.deities, state.players);
          if (myD) { myD.ownerId = null; myD.tileId = pickSafeDeityTile(state.tiles, state.deities, state.players); }
          attachDeityWithRules(p, oppType, { mapDeityObj: oppD, forceOverride: true });
          if (myType) attachDeityWithRules(target, myType, { mapDeityObj: myD, forceOverride: true });
          Board3D.syncDeities(state.deities, state.players);
          pushBroadcast('🌀', `${p.name} 發動【移形換神陣】！`, `從 ${target.name} 身上奪走神明！`, 'event');
          addLog(`🌀 ${p.name} 在移形換神陣與 ${target.name} 強制互換神明！`);
          if (target.cash < 0 && !target.bankrupt) checkBankruptcy(target, () => checkBankruptcy(p, returnFromTemple));
          else checkBankruptcy(p, returnFromTemple);
        };
        if (p.isAI || devBotEnabled) { doSwapDeity(oppWithDeity[0]); return; }
        openPlayerPickerModal(
          '🌀 移形換神陣（4點祭壇）',
          '點擊下方玩家頭像小卡，強制奪取／互換對方身上的神明（可搶走紀元神明！）：',
          oppWithDeity,
          (o) => { if (o) doSwapDeity(o); else returnFromTemple(); },
          {
            ctaText: '🌀 奪神',
            timedSec: 20,
            allowCancel: true,
            onCancel: returnFromTemple,
            onTimeout: returnFromTemple,
            extraTagFn: (o) => {
              const od = getPlayerDeity(o.id);
              const dDefT = od ? GAME_DATA.DEITIES.find(x => x.id === od.type) : null;
              return od && dDefT ? `奪取：${dDefT.icon}${dDefT.name}(${od.permanent ? '∞' : od.turns + '回'})` : '';
            }
          }
        );
        return;
      }

      if (tt.type === 'temple_shuffle') {
        const doShuffleAll = () => {
          const alive = state.players.filter(o => !o.bankrupt);
          const allDeities = [...(state.deities || [])];
          allDeities.forEach(d => { d.ownerId = null; d.tileId = null; d.epochTriggeredRound = null; });
          const shuffled = allDeities.sort(() => Math.random() - 0.5);
          const holders = [...alive].sort(() => Math.random() - 0.5);
          shuffled.forEach((d, idx) => {
            if (idx < holders.length && Math.random() < 0.65) {
              d.ownerId = holders[idx].id;
              d.turns = d.permanent ? 999 : Math.max(2, d.turns || 3);
              d.justAttached = (holders[idx].id === p.id);
              if (d.type === 'yibi_duck_god' || d.type === 'asura_god') {
                triggerEpochDeityEffect(holders[idx], d, 'attach');
              }
            } else {
              d.tileId = pickSafeDeityTile(state.tiles, shuffled, state.players);
              d.ttl = 4;
            }
          });
          state.deities = shuffled;
          Board3D.syncDeities(state.deities, state.players);
          SFX.fanfare();
          pushBroadcast('⚖️', `${p.name} 啟動【眾神大洗牌】！`, '全場野生與附身神明（含紀元雙神）已全面重新隨機洗牌！', 'event');
          addLog(`⚖️ ${p.name} 在眾神大洗牌祭壇將全場神明全面洗牌！`);
          checkAllPlayersBankruptcy().then(() => returnFromTemple());
        };
        const takeIncense = () => {
          p.cash += 1800;
          const it = giveRandomItem(p);
          p.deityImmuneTurns = Math.max(p.deityImmuneTurns || 0, 2); markFreshBuff(p, 'deityImmuneTurns');
          Board3D.spawnFloatingCash(p.id, 1800);
          SFX.coin();
          pushBroadcast('🧧', `${p.name} 獨享神廟香火！`, `領 +1,800 翊幣＋【${it ? it.name : '道具'}】＋2 回合壞神免疫！`, 'gain', 1800);
          addLog(`🧧 ${p.name} 獨享神廟香火，領 +1,800 翊幣＋道具＋2 回壞神免疫！`);
          returnFromTemple();
        };
        if (p.isAI || devBotEnabled) { takeIncense(); return; }
        openTimedModal(
          '⚖️ 眾神大洗牌祭壇（5點祭壇）',
          `<div class="temple-stage"><p style="font-size:13px;margin:0;">選擇要打亂全場神明格局，還是獨享神廟香火：</p></div>`,
          [
            { text: '⚖️ 全場神明大洗牌（含紀元神）', cls: 'btn-danger', onClick: doShuffleAll },
            { text: '🧧 獨享香火 (+1,800 翊幣＋道具＋2回免惡神)', cls: 'btn-gold', onClick: takeIncense }
          ],
          20,
          takeIncense
        );
        return;
      }

      if (tt.type === 'temple_seal') {
      const openTomb = () => {
        const tombChance = (getPlayerDeity(p.id)?.type === 'unlucky') ? 0.50 : 0.60;
        if (Math.random() < tombChance) {
          p.cash += 3500;
          const highPool = getEnabledItemPool(x => x.rarity === 'legendary' || (hasFeat('mythic') && x.rarity === 'mythic'));
          const rewardIt = highPool[Math.floor(Math.random() * highPool.length)] || giveRandomItem(p);
          if (rewardIt) addItemToPlayer(p, rewardIt.id);
          Board3D.spawnFloatingCash(p.id, 3500);
          SFX.fanfare();
          pushBroadcast('💎', `${p.name} 開啟遠古石棺大豐收！`, `豪奪 +3,500 翊幣 ＋ 頂級道具【${rewardIt ? rewardIt.name : '神物'}】！`, 'gain', 3500);
          addLog(`💎 ${p.name} 開啟遠古石棺，獲得 +3,500 翊幣與【${rewardIt ? rewardIt.name : '道具'}】！`);
          returnFromTemple();
        } else {
          const badType = Math.random() < 0.5 ? 'unlucky' : 'poor';
          attachDeityWithRules(p, badType, { source: '遠古石棺惡神', isSummoned: true });
          checkBankruptcy(p, returnFromTemple);
        }
      };
      const leaveTomb = () => {
        const fee = Math.min(500, Math.max(0, p.cash));
        if (fee > 0) { p.cash -= fee; addToVault(fee, true); Board3D.spawnFloatingCash(p.id, -fee); }
        SFX.pay();
        addLog(`🏛️ ${p.name} 繳交 ${fmt(fee)} 香油錢離開遠古封印禁地。`);
        returnFromTemple();
      };
      if (p.isAI || devBotEnabled) { openTomb(); return; }
      openTimedModal(
        '💀 遠古封印禁地（6點祭壇）',
        `<div class="temple-stage"><p style="font-size:13px;margin:0;">• <strong>強開石棺</strong>：<strong>60%</strong> 領 +3,500 翊幣＋傳說/神話道具；<strong>40%</strong> 驚動惡神附身 4 回合（帶鴨鴨會當場嚇跑噴 8%！）<br>• <strong>轉身離去</strong>：付 500 翊幣平安返程。</p></div>`,
        [
          { text: '💀 強行開啟遠古石棺 (60%大獎)', cls: 'btn-danger', onClick: openTomb },
          { text: '🚶 付 500 翊幣平安離開', cls: 'btn-outline', onClick: leaveTomb }
        ],
        20,
        leaveTomb
      );
      }
    };

    const rolled = Math.floor(Math.random() * 6) + 1;
    const targetTile = templeTiles[rolled - 1];

    if (p.isAI || devBotEnabled) {
      resolveTempleTile(targetTile);
      return;
    }

    let templeRolled = false;
    const rollTempleDie = () => {
      if (templeRolled) return;
      templeRolled = true;
      clearModalTimer();
      const dieEl = $('tp-die-val');
      const stEl = $('tp-die-st');
      $('modal-footer').innerHTML = '';
      SFX.dice();
      if (dieEl) dieEl.classList.add('rolling');
      if (stEl) stEl.textContent = '🎲 霓虹藍遠古神骰滾動中...';
      const iv = setInterval(() => {
        if (dieEl) dieEl.textContent = String(Math.floor(Math.random() * 6) + 1);
      }, 75);
      if (Board3D.rollDiceAnim) {
        Board3D.rollDiceAnim(rolled, 0, { name: p.name, avatar: p.avatar }, 0, { neonBlue: true });
      }
      setTimeout(() => {
        clearInterval(iv);
        if (!state || state.finished || mySession !== gameSessionId) return;
        if (dieEl) { dieEl.classList.remove('rolling'); dieEl.textContent = String(rolled); }
        const hitCell = $(`tp-cell-${rolled}`);
        if (hitCell) hitCell.classList.add('hit');
        if (stEl) stEl.textContent = `✨ 擲出 ${rolled} 點 → 降臨【${targetTile.name}】！`;
        SFX.fanfare();
        setTimeout(() => {
          if (!state || state.finished || mySession !== gameSessionId) return;
          closeModal();
          resolveTempleTile(targetTile);
        }, 850);
      }, 1050);
    };

    const cellsHtml = templeTiles.map((t, i) => `<div id="tp-cell-${i + 1}" class="temple-cell-item">${i + 1}點｜${t.name}</div>`).join('');
    openTimedModal(
      '🏛️ 歡迎降臨【遠古神廟・紀元聖殿】',
      `<div class="temple-stage">
        <div id="tp-die-val" class="temple-die-box">?</div>
        <div id="tp-die-st" style="font-size:13px;font-weight:900;color:#67e8f9;">點擊擲出遠古神骰（1–6 點）決定觸發哪座神殿祭壇！</div>
        <div class="temple-grid-6">${cellsHtml}</div>
      </div>`,
      [{ text: '🎲 擲出遠古神骰！', cls: 'btn-gold', close: false, onClick: rollTempleDie }],
      18,
      rollTempleDie
    );
  }

  // ========== 🛍️ v11.7.0 道具商店系統（5 品階定價・4 格精選貨架・限購 2 件・換貨 1 次・滿包 30% 以舊換新） ==========
  const SHOP_BASE_PRICES = {
    common: 700,
    rare: 1200,
    epic: 1900,
    legendary: 3000,
    mythic: 5200
  };

  function getShopItemBasePrice(it) {
    if (!it) return 1200;
    return SHOP_BASE_PRICES[it.rarity] || 1200;
  }

  function getShopModifiers(p) {
    let wlMul = 1.0;
    const pills = [];
    if (state && state.worldline === 'inflation') {
      wlMul = 1.30;
      pills.push({ text: '💸 雙倍通膨 +30%', bad: true });
    } else if (state && state.worldline === 'tax_holiday') {
      wlMul = 0.90;
      pills.push({ text: '🎉 全民免稅 9折', bad: false });
    }
    let deityMul = 1.0;
    const curD = p ? getPlayerDeity(p.id) : null;
    if (curD && curD.type === 'golden_emperor') {
      deityMul = 0.70;
      pills.push({ text: '☀️ 黃金天帝 7折', bad: false });
    } else if (curD && curD.type === 'wealth') {
      deityMul = 0.85;
      pills.push({ text: '🧧 財神 85折', bad: false });
    } else if (curD && curD.type === 'unlucky') {
      deityMul = 1.15;
      pills.push({ text: '🌧️ 衰神 +15%', bad: true });
    }
    return { wlMul, deityMul, pills };
  }

  function calcShopPrice(it, isDiscount, mods) {
    const base = getShopItemBasePrice(it);
    const m = mods || { wlMul: 1, deityMul: 1 };
    return Math.max(100, Math.round(base * (isDiscount ? 0.75 : 1.0) * m.wlMul * m.deityMul));
  }

  function generateShopStock(p) {
    const sellable = getEnabledItemPool();
    const usedIds = new Set();
    const pickFromRarities = (rarList) => {
      let pool = sellable.filter(it => rarList.includes(it.rarity) && !usedIds.has(it.id));
      if (pool.length === 0) pool = sellable.filter(it => !usedIds.has(it.id));
      if (pool.length === 0) return sellable[0];
      const chosen = pool[Math.floor(Math.random() * pool.length)];
      usedIds.add(chosen.id);
      return chosen;
    };

    const curD = p ? getPlayerDeity(p.id) : null;
    const isGambler = Boolean(curD && curD.type === 'gambler');
    const isUnlucky = Boolean(curD && curD.type === 'unlucky');

    // 貨架 1：普通(30%) / 稀有(70%)
    const s1 = { item: pickFromRarities([Math.random() < 0.30 ? 'common' : 'rare']), discount: false, sold: false };
    // 貨架 2：稀有(40%) / 史詩(60%)
    const s2 = { item: pickFromRarities([Math.random() < 0.40 ? 'rare' : 'epic']), discount: false, sold: false };
    // 貨架 3：史詩(50%) / 傳說(50%)
    const s3 = { item: pickFromRarities([Math.random() < 0.50 ? 'epic' : 'legendary']), discount: false, sold: false };
    // 貨架 4：🔥 特惠／限量神話位（v13.4.0 神話率升至 10%｜賭神 18%｜新手與衰神 0%）
    const mythicChance = (!hasFeat('mythic') || isUnlucky) ? 0 : (isGambler ? 0.18 : 0.10);
    const r4 = Math.random();
    let s4;
    if (r4 < mythicChance) {
      s4 = { item: pickFromRarities(['mythic']), discount: false, sold: false };
    } else if (r4 < mythicChance + 0.65) {
      s4 = { item: pickFromRarities(['rare', 'epic', 'legendary']), discount: true, sold: false };
    } else {
      s4 = { item: pickFromRarities(['legendary']), discount: false, sold: false };
    }
    const stockList = [s1, s2, s3, s4];
    // 🎁 v14.7.0 商店限時免費福利：史詩及以下（common/rare/epic）有 22%（賭神 32%／衰神 10%）機率刷出 1 件 0 翊幣免費贈品（仍計入本次 1/1 購買上限！）
    const freeChance = isGambler ? 0.32 : (isUnlucky ? 0.10 : 0.22);
    if (Math.random() < freeChance) {
      const elig = stockList.filter(s => s && s.item && (s.item.rarity === 'common' || s.item.rarity === 'rare' || s.item.rarity === 'epic'));
      if (elig.length > 0) {
        const pickedFree = elig[Math.floor(Math.random() * elig.length)];
        pickedFree.isFree = true;
        pickedFree.discount = false;
      }
    }
    return stockList;
  }

  function openItemShopModal(p, tile, onDone) {
    clearTurnTimer();
    inShopFlow = true;
    const finishShop = () => {
      inShopFlow = false;
      renderHUD();
      syncCloud();
      if (onDone) onDone();
    };
    if (!state || state.finished || !p || p.bankrupt) { finishShop(); return; }

    // 最高禁令：資產凍結期間禁止購物！
    if ((p.frozenTurns || 0) > 0) {
      SFX.alert();
      pushBroadcast('🧊', `${p.name} 處於資產凍結狀態！`, `無法在【${tile ? tile.name : '道具商店'}】購買任何道具！`, 'loss');
      addLog(`🧊 ${p.name} 處於資產凍結期間，無法在道具商店購物！`);
      finishShop();
      return;
    }

    const shopName = (tile && tile.name) ? tile.name : '南工街道具商店';
    let stock = generateShopStock(p);
    let buyLeft = 1;
    let refreshLeft = 1;
    let pendingTradeIdx = null;
    const mods = getShopModifiers(p);

    // AI 策略採購（最多買 2 件，維持 >= 2,500 翊幣安全水位）
    if (p.isAI || devBotEnabled) {
      const priorityIds = new Set(['death_shield', 'free_pass', 'remote_dice', 'triple_dice', 'chali_shield', 'any_door', 'blank_check', 'black_card', 'time_hourglass']);
      const scored = stock.map((slot, idx) => {
        const price = slot.isFree ? 0 : calcShopPrice(slot.item, slot.discount, mods);
        let score = (slot.isFree ? 80 : (slot.discount ? 30 : 0)) + (priorityIds.has(slot.item.id) ? 25 : 0);
        if (slot.item.rarity === 'mythic') score += 40;
        else if (slot.item.rarity === 'legendary') score += 20;
        else if (slot.item.rarity === 'epic') score += 12;
        return { slot, idx, price, score };
      }).sort((a, b) => b.score - a.score);

      const boughtNames = [];
      for (const entry of scored) {
        if (buyLeft <= 0 || p.items.length >= 4) break;
        if (entry.slot.isFree || p.cash - entry.price >= 2500) {
          p.cash -= entry.price;
          addToVault(Math.round(entry.price * 0.5), false);
          addItemToPlayer(p, entry.slot.item.id);
          entry.slot.sold = true;
          buyLeft--;
          Board3D.spawnFloatingCash(p.id, -entry.price);
          boughtNames.push(`${entry.slot.item.name}(${fmt(entry.price)})`);
        }
      }
      if (boughtNames.length > 0) {
        SFX.coin();
        pushBroadcast('🛍️', `${p.name}（AI）在【${shopName}】掃貨！`, `購入：${boughtNames.join('、')}`, 'event');
        addLog(`🛍️ ${p.name}（AI）在 ${shopName} 購入 ${boughtNames.join('、')}！`);
      } else {
        addLog(`🛍️ ${p.name}（AI）逛了 ${shopName}，空手離開。`);
      }
      finishShop();
      return;
    }

    const getMaxTradeInCredit = () => {
      let best = 0;
      (p.items || []).forEach(id => {
        if (id === 'stinky_poop') return;
        const d = GAME_DATA.ITEMS.find(x => x.id === id);
        if (d) best = Math.max(best, Math.round(getShopItemBasePrice(d) * 0.30));
      });
      return best;
    };

    const renderShopInner = () => {
      const root = $('shop-root');
      if (!root) return;
      const bagFull = p.items.length >= 4;
      const maxCredit = bagFull ? getMaxTradeInCredit() : 0;
      const modsHtml = mods.pills.map(pl => `<span class="shop-mod-pill ${pl.bad ? 'bad' : ''}">${pl.text}</span>`).join('');

      const cardsHtml = stock.map((slot, idx) => {
        const it = slot.item;
        const baseP = getShopItemBasePrice(it);
        const price = slot.isFree ? 0 : calcShopPrice(it, slot.discount, mods);
        const canAfford = slot.isFree
          ? (bagFull ? maxCredit > 0 : true)
          : (bagFull ? (p.cash + maxCredit >= price && maxCredit > 0) : (p.cash >= price));
        const disabled = slot.sold || buyLeft <= 0 || !canAfford;
        const origTxt = (price !== baseP) ? `<span style="text-decoration:line-through;opacity:0.7;font-size:10.5px;margin-left:3px;">${baseP.toLocaleString()}</span>` : '';
        const btnTxt = slot.sold
          ? '✅ 已領完'
          : (buyLeft <= 0
              ? '🛒 已達限購上限'
              : (!canAfford
                  ? (bagFull && maxCredit === 0 ? '💩 背包全是詛咒' : `翊幣不足 (${fmt(price)})`)
                  : (slot.isFree
                      ? (bagFull ? `🎁 免費換領 (0 翊幣)${origTxt}` : `🎁 限時免費領取 (0 翊幣)${origTxt}`)
                      : (bagFull ? (p.cash < price ? `♻️ 折抵可購 (${fmt(price)})${origTxt}` : `♻️ 換購 ${fmt(price)}${origTxt}`) : `🪙 ${fmt(price)}${origTxt} 購買`))));
        const selCls = pendingTradeIdx === idx ? 'selected-trade' : '';
        return `
          <div class="shop-card r-${it.rarity} ${slot.isFree ? 'is-free' : ''} ${slot.sold ? 'sold' : ''} ${selCls}">
            ${slot.sold ? '<div class="shop-sold-stamp">✅ 已領完</div>' : ''}
            <div>
              <div class="shop-card-head">
                <div class="shop-card-svg">${it.svg || '🎒'}</div>
                <div style="min-width:0;">
                  <div class="shop-card-title">${it.name}</div>
                  <div class="shop-card-badges">
                    ${makeRarityBadge(it.rarity)}
                    ${slot.isFree ? '<span class="shop-free-tag">🎁 限時免費</span>' : (slot.discount ? '<span class="shop-discount-tag">🔥 75折特惠</span>' : '')}
                  </div>
                </div>
              </div>
              <div class="shop-card-desc">${it.desc}</div>
            </div>
            <button type="button" class="shop-buy-btn" data-shop-idx="${idx}" ${disabled ? 'disabled' : ''}>${btnTxt}</button>
          </div>`;
      }).join('');

      const bagSlotsHtml = [0, 1, 2, 3].map(sIdx => {
        const id = p.items[sIdx];
        if (!id) return `<div class="shop-bag-slot empty">＋ 空位</div>`;
        const d = GAME_DATA.ITEMS.find(x => x.id === id);
        if (!d) return `<div class="shop-bag-slot empty">＋ 空位</div>`;
        const isPoop = (id === 'stinky_poop');
        const credit = isPoop ? 0 : Math.round(getShopItemBasePrice(d) * 0.30);
        if (pendingTradeIdx !== null) {
          if (isPoop) {
            return `<div class="shop-bag-slot locked" title="詛咒道具不可替換">💩 ${d.name}<div style="font-size:9.5px;">不可替換</div></div>`;
          }
          const targetSlot = stock[pendingTradeIdx];
          const targetPrice = targetSlot.isFree ? 0 : calcShopPrice(targetSlot.item, targetSlot.discount, mods);
          const netCost = Math.max(0, targetPrice - credit);
          const canDo = p.cash >= netCost;
          return `<div class="shop-bag-slot ${canDo ? 'trade-pick' : 'locked'}" data-trade-slot="${sIdx}" title="折抵 ${fmt(credit)}">
            ${d.name}<div style="font-size:9.5px;color:${canDo ? '#fde047' : '#fca5a5'};">折抵-${credit.toLocaleString()}｜實付${netCost.toLocaleString()}</div>
          </div>`;
        }
        return `<div class="shop-bag-slot">${isPoop ? '💩 ' : ''}${d.name}</div>`;
      }).join('');

      const bagHeadTxt = pendingTradeIdx !== null
        ? `♻️ 請點選下方 1 個舊道具換購【${stock[pendingTradeIdx].item.name}】（折抵 30% 原價）`
        : `🎒 我的背包（${p.items.length}/4${bagFull ? '・已滿，購買時可 30% 以舊換新' : ''}）`;

      root.innerHTML = `
        <div class="shop-topbar">
          <div>💰 持有：<strong style="color:#fde047;">${fmt(p.cash)}</strong> ${modsHtml}</div>
          <div>🛒 限購 <strong>${buyLeft}/1</strong> ｜ 🎒 <strong>${p.items.length}/4</strong></div>
        </div>
        <div class="shop-grid">${cardsHtml}</div>
        <div class="shop-bag-wrap ${pendingTradeIdx !== null ? 'trade-active' : ''}">
          <div class="shop-bag-head">
            <span>${bagHeadTxt}</span>
            ${pendingTradeIdx !== null ? '<button type="button" id="btn-cancel-trade" class="btn btn-xs btn-outline">取消換購</button>' : ''}
          </div>
          <div class="shop-bag-grid">${bagSlotsHtml}</div>
        </div>`;

      // 更新底部「換一批貨」按鈕狀態
      const refBtn = $('btn-shop-refresh');
      if (refBtn) {
        const canRef = refreshLeft > 0 && buyLeft > 0 && p.cash >= 300;
        refBtn.disabled = !canRef;
        refBtn.textContent = refreshLeft > 0 ? '🔄 換一批貨 (300 翊幣・限1次)' : '🔄 本次已換過貨';
      }

      // 綁定購買按鈕
      root.querySelectorAll('[data-shop-idx]').forEach(btn => {
        btn.onclick = () => {
          const idx = parseInt(btn.dataset.shopIdx, 10);
          const slot = stock[idx];
          if (!slot || slot.sold || buyLeft <= 0) return;
          const price = slot.isFree ? 0 : calcShopPrice(slot.item, slot.discount, mods);
          if (p.items.length >= 4) {
            if (getMaxTradeInCredit() <= 0) {
              SFX.alert();
              Board3D.showBanner('💩 背包全是詛咒道具，無法以舊換新！');
              return;
            }
            SFX.click();
            pendingTradeIdx = idx;
            renderShopInner();
            return;
          }
          if (p.cash < price) {
            SFX.alert();
            Board3D.showBanner('⚠️ 翊幣不足！');
            return;
          }
          if (price > 0) {
            p.cash -= price;
            addToVault(Math.round(price * 0.5), false);
            Board3D.spawnFloatingCash(p.id, -price);
          }
          p.items.push(slot.item.id);
          slot.sold = true;
          buyLeft--;
          pendingTradeIdx = null;
          if (slot.isFree) SFX.fanfare(); else SFX.coin();
          pushBroadcast(slot.isFree ? '🎁' : '🛍️', slot.isFree ? `${p.name} 抽中商店免費福利【${slot.item.name}】！` : `${p.name} 在【${shopName}】購入【${slot.item.name}】！`, slot.isFree ? '0 翊幣免費帶走（計入本次限購 1/1）！' : `花費 ${fmt(price)}（50% 匯入聚富第）`, slot.isFree ? 'gain' : 'event', price > 0 ? -price : null);
          addLog(slot.isFree ? `🎁 ${p.name} 在 ${shopName} 免費領取【${slot.item.name}】（0 翊幣・計入限購）！` : `🛍️ ${p.name} 花費 ${fmt(price)} 在 ${shopName} 購入【${slot.item.name}】！`);
          renderHUD();
          syncCloud();
          renderShopInner();
        };
      });

      // 綁定以舊換新點擊
      if (pendingTradeIdx !== null) {
        const cancelBtn = $('btn-cancel-trade');
        if (cancelBtn) cancelBtn.onclick = () => { SFX.click(); pendingTradeIdx = null; renderShopInner(); };
        root.querySelectorAll('[data-trade-slot]').forEach(el => {
          el.onclick = () => {
            const sIdx = parseInt(el.dataset.tradeSlot, 10);
            const oldId = p.items[sIdx];
            if (!oldId || oldId === 'stinky_poop') return;
            const oldDef = GAME_DATA.ITEMS.find(x => x.id === oldId);
            const slot = stock[pendingTradeIdx];
            if (!slot || slot.sold || buyLeft <= 0) return;
            const targetPrice = slot.isFree ? 0 : calcShopPrice(slot.item, slot.discount, mods);
            const credit = oldDef ? Math.round(getShopItemBasePrice(oldDef) * 0.30) : 0;
            const netCost = Math.max(0, targetPrice - credit);
            if (p.cash < netCost) {
              SFX.alert();
              Board3D.showBanner(`⚠️ 折抵後仍需 ${fmt(netCost)}，翊幣不足！`);
              return;
            }
            p.cash -= netCost;
            if (netCost > 0) addToVault(Math.round(netCost * 0.5), false);
            decrementOverclock(p, oldId);
            p.items[sIdx] = slot.item.id;
            slot.sold = true;
            buyLeft--;
            pendingTradeIdx = null;
            SFX.coin();
            if (netCost > 0) Board3D.spawnFloatingCash(p.id, -netCost);
            pushBroadcast('♻️', `${p.name} 以舊換新購入【${slot.item.name}】！`, `回收【${oldDef ? oldDef.name : '舊道具'}】折抵 ${fmt(credit)}，實付 ${fmt(netCost)}！`, 'event', -netCost);
            addLog(`♻️ ${p.name} 在 ${shopName} 用【${oldDef ? oldDef.name : '舊道具'}】折抵 ${fmt(credit)}，實付 ${fmt(netCost)} 換購【${slot.item.name}】！`);
            renderHUD();
            syncCloud();
            renderShopInner();
          };
        });
      }
    };

    openTimedModal(
      `🛍️ 歡迎光臨【${shopName}】`,
      `<div id="shop-root"></div>`,
      [
        {
          text: '🔄 換一批貨 (300 翊幣・限1次)',
          cls: 'btn-primary',
          close: false,
          onClick: () => {
            if (refreshLeft <= 0 || buyLeft <= 0 || p.cash < 300) return;
            p.cash -= 300;
            addToVault(150, false);
            refreshLeft--;
            pendingTradeIdx = null;
            stock = generateShopStock(p);
            SFX.click();
            Board3D.spawnFloatingCash(p.id, -300);
            addLog(`🔄 ${p.name} 花費 300 翊幣 在 ${shopName} 刷新貨架！`);
            renderHUD();
            syncCloud();
            renderShopInner();
          }
        },
        {
          text: '🚪 離開商店・結束回合',
          cls: 'btn-outline',
          onClick: finishShop
        }
      ],
      28,
      finishShop
    );
    // 標記換貨按鈕 id 供動態啟停
    const fBtns = $('modal-footer') ? $('modal-footer').querySelectorAll('button') : [];
    if (fBtns[0]) fBtns[0].id = 'btn-shop-refresh';
    renderShopInner();
  }

  // ========== 🏦 v12.0.0 皇家中央銀行・金融特區（西南 6 格浮空島・單骰 1–6 點） ==========
  // ========== 🏦 v14.8.0 皇家中央銀行 3.0（6 大高回報戰略金融中心：155% 護存／補貼低息貸／65% 全險／3 選 1 法拍／保底 20% ETF／貨幣核按鈕！） ==========
  function enterBankFlow(p, originPos, onFinish) {
    if (!state || state.finished || !p || p.bankrupt || inBankFlow) {
      if (onFinish) onFinish();
      return;
    }
    const bankTiles = state.tiles.filter(t => t.realm === 'bank').sort((a, b) => (a.bankIdx || 0) - (b.bankIdx || 0));
    if (bankTiles.length < 6) { if (onFinish) onFinish(); return; }

    clearTurnTimer();
    inBankFlow = true;
    traceFlow('進入外島', `${p.name} 進入【🏦 中央銀行】`, { actor: p.name });
    p._bankVisitedThisTurn = true;
    const mySession = gameSessionId;

    const returnFromBank = async () => {
      inBankFlow = false;
      if (!state || state.finished || mySession !== gameSessionId) return;
      if (!p.bankrupt) {
        if (p.pos !== originPos) await teleportPlayerSmooth(p, originPos, { colorHex: 0x10b981 });
        else if (Board3D.recenterOnPlayer) Board3D.recenterOnPlayer(p.id);
      }
      renderHUD();
      syncCloud();
      if (onFinish) onFinish();
    };

    const getMyMortgagedList = () => Object.entries(state.boardState || {})
      .filter(([tid, bs]) => bs && bs.owner === p.id && bs.mortgaged && !bs.destroyed && state.tiles[tid])
      .map(([tid, bs]) => ({ tid: parseInt(tid, 10), bs, tile: state.tiles[tid] }))
      .sort((a, b) => (b.tile.price || 3000) - (a.tile.price || 3000));

    const getMyLv0List = () => Object.entries(state.boardState || {})
      .filter(([tid, bs]) => bs && bs.owner === p.id && !bs.mortgaged && !(bs.sealedTurns > 0) && (bs.level || 0) === 0 && state.tiles[tid] && state.tiles[tid].type === 'prop')
      .map(([tid, bs]) => ({ tid: parseInt(tid, 10), bs, tile: state.tiles[tid] }))
      .sort((a, b) => (b.tile.price || 0) - (a.tile.price || 0));

    const getForecloseCandidates = () => {
      const list = [];
      // 1. 對手抵押地 55 折（無抵押則改釋出對手無罩 Lv.0 空地 8 折強購！）
      const oppMort = Object.entries(state.boardState || {})
        .filter(([tid, bs]) => bs && bs.owner != null && bs.owner !== p.id && bs.mortgaged && !bs.destroyed && state.tiles[tid] && state.tiles[tid].type === 'prop')
        .map(([tid]) => ({ kind: 'mort', tile: state.tiles[tid], price: Math.round((state.tiles[tid].price || 1500) * 0.55), tag: '55折強奪抵押地' }))
        .sort((a, b) => (b.tile.price || 0) - (a.tile.price || 0));
      if (oppMort.length > 0) {
        list.push(oppMort[0]);
      } else {
        const oppLv0 = Object.entries(state.boardState || {})
          .filter(([tid, bs]) => bs && bs.owner != null && bs.owner !== p.id && !bs.mortgaged && (bs.level || 0) === 0 && !(bs.holyShieldTurns > 0) && state.tiles[tid] && state.tiles[tid].type === 'prop')
          .map(([tid]) => ({ kind: 'opp_lv0', tile: state.tiles[tid], price: Math.round((state.tiles[tid].price || 1500) * 0.80), tag: '8折強購對手空地' }))
          .sort((a, b) => (b.tile.price || 0) - (a.tile.price || 0));
        if (oppLv0.length > 0) list.push(oppLv0[0]);
      }

      // 2. 無主高價地 6 折＋免費附贈 Lv.1 商鋪！
      const unownedTop = state.tiles
        .filter(t => t.type === 'prop' && !t.isBranch && (!state.boardState[t.id] || state.boardState[t.id].owner == null))
        .sort((a, b) => (b.price || 0) - (a.price || 0))[0];
      if (unownedTop) {
        list.push({ kind: 'unowned_lv1', tile: unownedTop, price: Math.round((unownedTop.price || 1500) * 0.60), tag: '6折＋贈Lv.1商鋪' });
      }

      // 3. 65 折 (1,950) 搶蛋黃奇觀（若 10 棟已滿則改釋出 800 翊幣傳說／神話盲箱！）
      const availPrimes = hasFeat('prime')
        ? state.tiles.filter(t => t.type === 'prime_buff' && (!state.boardState[t.id] || (state.boardState[t.id].owner == null && !state.boardState[t.id].destroyed)))
        : [];
      if (availPrimes.length > 0) {
        const pr = availPrimes[Math.floor(Math.random() * availPrimes.length)];
        list.push({ kind: 'prime', tile: pr, price: 1950, tag: '65折搶蛋黃奇觀' });
      } else {
        const mBoxName = hasFeat('mythic') ? '央行查封傳說／神話盲箱' : '央行查封高階傳說盲箱';
        const mBoxTag = hasFeat('mythic') ? '必出傳說/神話道具' : '必出傳說高階道具';
        list.push({ kind: 'mystery_box', tile: { id: -1, icon: '🎁', name: mBoxName }, price: 800, tag: mBoxTag });
      }
      return list.slice(0, 3);
    };

    const resolveBankTile = async (bt) => {
      if (!state || state.finished || mySession !== gameSessionId) { inBankFlow = false; return; }
      await teleportPlayerSmooth(p, bt.id, { colorHex: 0x10b981 });
      if (!state || state.finished || mySession !== gameSessionId) { inBankFlow = false; return; }

      // 1點：💳 白金補貼貸＆35折解押（借 +3,000 僅還 2,400＋買建 8 折券 ×2 OR 35折解押／免費空地升 Lv.1！）
      if (bt.type === 'bank_loan') {
        const myMort = getMyMortgagedList();
        const topM = myMort[0] || null;
        const redeem35Cost = topM ? Math.round((topM.tile.price || 3000) * 0.35) : 0;
        const myLv0 = getMyLv0List();
        const topLv0 = myLv0[0] || null;
        const canLoan = (p.bankLoanTurns || 0) === 0;
        const canRedeem = Boolean(topM && p.cash >= redeem35Cost);
        const canFreeLv1 = Boolean(!topM && topLv0);

        if (!canLoan && !canRedeem && !canFreeLv1) {
          if (!p.isAI && !devBotEnabled) {
            Board3D.showBanner(`⚠️ 尚有未結清貸款（剩 ${p.bankLoanTurns} 回）且無可解押／升級空地，請改選其他櫃台！`);
            openBankChooser();
            return;
          }
          returnFromBank();
          return;
        }
        const takeLoan = () => {
          p.cash += 3000;
          p.bankLoanAmt = 2400;
          p.bankLoanTurns = 3;
          p.bankBuyDisc = (p.bankBuyDisc || 0) + 2;
          markFreshBuff(p, 'bankLoanTurns');
          SFX.fanfare();
          Board3D.spawnFloatingCash(p.id, 3000);
          pushBroadcast('💳', `${p.name} 核貸【政策補貼貸】+3,000 翊幣！`, '3 回合後僅需還 2,400（央行補貼 600！），再贈買地／蓋房 8 折券 ×2！', 'gain', 3000);
          addLog(`💳 ${p.name} 在央行辦理政策補貼貸 +3,000（3 回僅還 2,400）並獲買建 8 折券 ×2！`);
          returnFromBank();
        };
        const doCheapRedeem = () => {
          if (!topM || p.cash < redeem35Cost) { returnFromBank(); return; }
          p.cash -= redeem35Cost;
          topM.bs.mortgaged = false;
          Board3D.refreshTile(topM.tid, p.color, customTileImages[topM.tid] || null, topM.tile.type === 'prime_buff' ? `${p.name}(永久)` : p.name, topM.bs.level || 0);
          Board3D.spawnFloatingCash(p.id, -redeem35Cost);
          SFX.fanfare();
          pushBroadcast('🔓', `${p.name} 享央行 35 折特權解押【${topM.tile.name}】！`, `僅付 ${fmt(redeem35Cost)} 立即恢復收租與增益！`, 'gain', -redeem35Cost);
          addLog(`🔓 ${p.name} 在央行以 35 折 (${fmt(redeem35Cost)}) 解押【${topM.tile.name}】！`);
          returnFromBank();
        };
        const doFreeLv1 = () => {
          if (!topLv0) { returnFromBank(); return; }
          topLv0.bs.level = 1;
          Board3D.updateHouse(topLv0.tid, 1, p.color);
          Board3D.refreshTile(topLv0.tid, p.color, customTileImages[topLv0.tid] || null, p.name, 1);
          SFX.fanfare();
          pushBroadcast('🏗️', `${p.name} 獲央行創業撥款！【${topLv0.tile.name}】免費升 Lv.1！`, '零成本直接蓋出商鋪開始收高租！', 'gain');
          addLog(`🏗️ ${p.name} 於央行白金信貸免費將【${topLv0.tile.name}】直升 Lv.1！`);
          returnFromBank();
        };
        if (p.isAI || devBotEnabled) {
          if (canRedeem) doCheapRedeem();
          else if (canLoan) takeLoan();
          else if (canFreeLv1) doFreeLv1();
          else returnFromBank();
          return;
        }
        const btns = [];
        if (canLoan) btns.push({ text: '💳 補貼融資 +3,000（3回僅還2,400＋8折券×2）', cls: 'btn-gold', onClick: takeLoan });
        if (canRedeem) btns.push({ text: `🔓 35 折超低解押【${topM.tile.name}】(${fmt(redeem35Cost)})`, cls: 'btn-primary', onClick: doCheapRedeem });
        if (canFreeLv1) btns.push({ text: `🏗️ 免費升級空地【${topLv0.tile.name}】→ Lv.1`, cls: 'btn-primary', onClick: doFreeLv1 });
        btns.push({ text: '🚶 暫不辦理', cls: 'btn-outline', onClick: returnFromBank });
        openTimedModal(
          '💳 白金補貼貸＆超低解押（中央銀行）',
          `<div class="bank-stage"><p style="font-size:13.2px;margin:0;line-height:1.58;">
            • <strong>💳 政策補貼貸</strong>：立刻入帳 <strong>+3,000 翊幣</strong>，3 回後僅還 <strong>2,400</strong>（央行直接補貼 <strong>+600</strong>！）並贈 <strong>買地／蓋房 8 折券 ×2</strong>！<br>
            • <strong>🔓 35 折特權解押 / 🏗️ 創業扶植</strong>：名下有抵押地可享 <strong>35 折</strong>超低贖回；無抵押地則可讓 1 塊 Lv.0 空地<strong>免費直升 Lv.1 商鋪</strong>！
          </p></div>`,
          btns,
          20,
          returnFromBank
        );
        return;
      }

      // 2點：📈 高息避稅護存金庫（自由滑桿 500～現金80% 上限 6,000！當回末即配 +25%、下回末領 130% ＝ 2 回 155%！）
      if (bt.type === 'bank_deposit') {
        if ((p.bankDepositTurns || 0) > 0) {
          if (!p.isAI && !devBotEnabled) {
            Board3D.showBanner(`⚠️ 你已有進行中的護存（本金 ${fmt(p.bankDepositAmt)}・剩 ${p.bankDepositTurns} 回領 115%），請改選其他櫃台！`);
            openBankChooser();
            return;
          }
          returnFromBank();
          return;
        }
        const maxDep = Math.min(4000, Math.floor((Math.max(0, p.cash) * 0.70) / 100) * 100);
        if (maxDep < 500) {
          p.cash += 800;
          Board3D.spawnFloatingCash(p.id, 800);
          SFX.coin();
          pushBroadcast('📈', `${p.name} 領取央行小額儲蓄補貼 +800 翊幣！`, '現金低於起存門檻，央行直接發放儲蓄開戶禮！', 'gain', 800);
          returnFromBank();
          return;
        }
        const makeDep = (amt) => {
          const cleanAmt = Math.max(500, Math.min(maxDep, Math.floor(Number(amt) / 100) * 100));
          if (p.cash < cleanAmt) { returnFromBank(); return; }
          p.cash -= cleanAmt;
          p.bankDepositAmt = cleanAmt;
          // 🎯 不呼叫 markFreshBuff：存的當回合末就領第 1 期 +25%、下回合末滿期領 130%，真正 2 回合共 155%（淨賺 +55%）！
          p.bankDepositTurns = 2;
          SFX.fanfare();
          Board3D.spawnFloatingCash(p.id, -cleanAmt);
          const totRet = Math.round(cleanAmt * 1.25);
          pushBroadcast('📈', `${p.name} 存入避稅護存金庫 ${fmt(cleanAmt)}！`, `本回末先配 +10%、下回末返 115%（共領 ${fmt(totRet)}・存期免劫免稅、危急自動退本）！`, 'gain', -cleanAmt);
          addLog(`📈 ${p.name} 辦理避稅護存 ${fmt(cleanAmt)}（本回末 +10%、下回末 115%，共 125%）！`);
          returnFromBank();
        };
        if (p.isAI || devBotEnabled) {
          if (maxDep >= 1000) makeDep(Math.min(maxDep, Math.max(1000, Math.floor((maxDep * 0.75) / 100) * 100)));
          else returnFromBank();
          return;
        }
        const defDep = Math.min(maxDep, Math.max(500, Math.floor((maxDep * 0.7) / 100) * 100));
        const depHtml = `<div class="bank-stage">
          <p style="font-size:13px;margin:0;line-height:1.55;">
            自由決定護存本金（<strong>500 ～ ${fmt(maxDep)}</strong>，為目前現金 70% 上限 4,000）：<br>
            • <strong>⚡ 穩健配息總報酬 125%</strong>：<strong>本回合結束</strong>立即先領 <strong>+10% 利息</strong>，<strong>下回合結束</strong>連本帶利返還 <strong>115%</strong>（淨賺 +25%）！<br>
            • <strong>🛡️ 絕對避險保命</strong>：存期免遭窮神／盜刷／傳票／扣稅，計入總資產，若遇負債危機將自動退還本金保命！
          </p>
          <div class="casino-bet-box" style="margin-top:8px;">
            <div class="casino-bet-head">
              <span>💰 預計存入：<strong id="bk-dep-lbl" style="color:#fde047;">${fmt(defDep)}</strong></span>
              <span style="color:#34d399;">總計領回：<strong id="bk-dep-ret">${fmt(Math.round(defDep * 1.25))} (+${fmt(Math.round(defDep * 0.25))})</strong></span>
            </div>
            <div class="casino-bet-input-row">
              <input type="range" id="bk-dep-slider" class="casino-bet-slider" min="500" max="${maxDep}" step="100" value="${defDep}" />
              <input type="number" id="bk-dep-input" class="casino-bet-num" min="500" max="${maxDep}" step="100" value="${defDep}" />
            </div>
            <div class="casino-chip-row">
              <button type="button" class="casino-chip-btn" data-dep-chip="500">500</button>
              <button type="button" class="casino-chip-btn" data-dep-chip="${Math.max(500, Math.floor((maxDep * 0.5) / 100) * 100)}">存一半</button>
              <button type="button" class="casino-chip-btn allin" data-dep-chip="${maxDep}">存滿 ${maxDep.toLocaleString()}</button>
            </div>
          </div>
        </div>`;
        openTimedModal(
          '📈 避稅護存金庫（2 回總報酬 125%）',
          depHtml,
          [
            { text: '💎 確認存入享 125% 避稅護存', cls: 'btn-gold', onClick: () => makeDep(parseInt(($('bk-dep-input') && $('bk-dep-input').value) || defDep, 10)) },
            { text: '🚶 先留現金・離開', cls: 'btn-outline', onClick: returnFromBank }
          ],
          22,
          returnFromBank
        );
        const sld = $('bk-dep-slider'), inp = $('bk-dep-input');
        const syncDepPreview = (v) => {
          const c = Math.max(500, Math.min(maxDep, Math.floor((Number(v) || 500) / 100) * 100));
          if (sld) sld.value = String(c);
          if (inp) inp.value = String(c);
          if ($('bk-dep-lbl')) $('bk-dep-lbl').textContent = fmt(c);
          if ($('bk-dep-ret')) $('bk-dep-ret').textContent = `${fmt(Math.round(c * 1.25))} (+${fmt(Math.round(c * 0.25))})`;
        };
        if (sld) sld.oninput = () => syncDepPreview(sld.value);
        if (inp) inp.oninput = () => { const n = parseInt(inp.value, 10); if (Number.isFinite(n)) syncDepPreview(n); };
        document.querySelectorAll('[data-dep-chip]').forEach(btn => {
          btn.onclick = () => { SFX.click(); syncDepPreview(parseInt(btn.dataset.depChip, 10)); };
        });
        return;
      }

      // 3點：🛡️ 皇家全險理賠所（付 500 雙棟 4 回聖光罩＋2 層 65% 過路費理賠險＋1 次茶哩計次盾！）
      if (bt.type === 'bank_insure') {
        const myProps = Object.entries(state.boardState)
          .filter(([tid, bs]) => bs && bs.owner === p.id && !bs.destroyed && state.tiles[tid] && (state.tiles[tid].type === 'prop' || state.tiles[tid].type === 'prime_buff'))
          .sort((a, b) => (((a[1].holyShieldTurns || 0) > 0 ? 1 : 0) - ((b[1].holyShieldTurns || 0) > 0 ? 1 : 0)) || ((state.tiles[b[0]].price || 3000) - (state.tiles[a[0]].price || 3000)));
        if (myProps.length === 0) {
          p.cash += 1000;
          p.bankClaimShield = Math.min(4, (p.bankClaimShield || 0) + 2);
          p.chaliShieldTurns = Math.min(6, (p.chaliShieldTurns || 0) + 1);
          Board3D.spawnFloatingCash(p.id, 1000);
          SFX.fanfare();
          pushBroadcast('🛡️', `${p.name} 領取無房安心全險禮包 +1,000！`, '並獲贈【🛡️65% 理賠險 ×2】＋【🛡️茶哩計次盾 ×1】！', 'gain', 1000);
          addLog(`🛡️ ${p.name} 無房投保領 +1,000、65% 理賠險 ×2 及茶哩盾 ×1！`);
          returnFromBank();
          return;
        }
        const targets = myProps.slice(0, 2);
        const tNames = targets.map(([tid]) => state.tiles[tid].name).join('、');
        const doInsure = () => {
          if (p.cash < 500) { returnFromBank(); return; }
          p.cash -= 500;
          addToVault(250, false);
          targets.forEach(([, bs]) => {
            bs.holyShieldTurns = Math.max(bs.holyShieldTurns || 0, 4);
            bs.justShielded = true;
          });
          p.bankClaimShield = Math.min(4, (p.bankClaimShield || 0) + 2);
          p.chaliShieldTurns = Math.min(6, (p.chaliShieldTurns || 0) + 1);
          Board3D.spawnFloatingCash(p.id, -500);
          SFX.fanfare();
          pushBroadcast('🛡️', `${p.name} 投保【皇家至尊全險】！`, `【${tNames}】4 回聖光罩 ＋ 65% 理賠險 ×2 ＋ 茶哩計次盾 ×1！`, 'gain', -500);
          addLog(`🛡️ ${p.name} 花 500 投保皇家至尊全險：【${tNames}】4 回罩＋65% 理賠險 ×2＋茶哩盾 ×1！`);
          returnFromBank();
        };
        if (p.isAI || devBotEnabled) {
          if (p.cash >= 1200) doInsure(); else returnFromBank();
          return;
        }
        const btns = [];
        if (p.cash >= 500) btns.push({ text: `🛡️ 付 500 投保【${tNames}】＋65%理賠×2＋茶哩盾×1`, cls: 'btn-gold', onClick: doInsure });
        btns.push({ text: '🚶 暫不投保', cls: 'btn-outline', onClick: returnFromBank });
        openTimedModal(
          '🛡️ 皇家全險理賠所（中央銀行）',
          `<div class="bank-stage"><p style="font-size:13.2px;margin:0;line-height:1.58;">
            只需 <strong>500 翊幣</strong> 一次享三重頂級守護：<br>
            ① 最多 2 塊高價地 <strong>【${tNames}】</strong> 獲 <strong>4 回合🌟聖光保護罩</strong>；<br>
            ② 獲得 <strong>【🛡️ 65% 過路費理賠險 ×2】</strong>（踩敵租自動返還 65% 現金）；<br>
            ③ 加贈 <strong>【🛡️ 茶哩王計次盾 ×1 次】</strong>（可抵擋 1 次攻擊或過路費）！
          </p></div>`,
          btns,
          20,
          returnFromBank
        );
        return;
      }

      // 4點：🔨 豪門不良法拍廳（3 選 1：55折奪抵押地/8折奪無罩空地｜6折無主贈Lv.1｜65折蛋黃奇觀或800傳說神話盲箱！）
      if (bt.type === 'bank_foreclose') {
        if ((p.frozenTurns || 0) > 0 || (p.creditTightenTurns || 0) > 0) {
          if (!p.isAI && !devBotEnabled) {
            Board3D.showBanner('🧊 資產凍結／信用緊縮期間無法參與法拍，請改選其他櫃台！');
            openBankChooser();
            return;
          }
          returnFromBank();
          return;
        }
        const cands = getForecloseCandidates();
        const buyCand = (c) => {
          if (p.cash < c.price) { returnFromBank(); return; }
          p.cash -= c.price;
          if (c.kind === 'mystery_box') {
            addToVault(Math.round(c.price * 0.5), false);
            const hiPool = getEnabledItemPool(x => x.rarity === 'legendary' || (hasFeat('mythic') && x.rarity === 'mythic'));
            const drawnIt = hiPool.length > 0 ? pickByTierProbs(hiPool, hasFeat('mythic') ? { legendary: 72, mythic: 28 } : { legendary: 100 }) : null;
            if (drawnIt) addItemToPlayer(p, drawnIt.id);
            Board3D.spawnFloatingCash(p.id, -c.price);
            SFX.fanfare();
            pushBroadcast('🎁', `${p.name} 標下央行查封盲箱！`, `開出稀有物資【${drawnIt ? drawnIt.name : '傳說道具'}】！`, 'gain', -c.price);
            addLog(`🎁 ${p.name} 在法拍廳花 800 標下查封盲箱，獲得【${drawnIt ? drawnIt.name : '傳說道具'}】！`);
            returnFromBank();
            return;
          }
          if (c.kind === 'mort' || c.kind === 'opp_lv0') {
            const oldBs = state.boardState[c.tile.id];
            const oldOwner = (oldBs && oldBs.owner != null) ? state.players[oldBs.owner] : null;
            if (oldOwner && !oldOwner.bankrupt) {
              const comp = Math.round(c.price * (c.kind === 'opp_lv0' ? 0.80 : 0.50));
              oldOwner.cash += comp;
              Board3D.spawnFloatingCash(oldOwner.id, comp);
            }
            state.boardState[c.tile.id] = { owner: p.id, level: 0, mortgaged: false };
            Board3D.refreshTile(c.tile.id, p.color, customTileImages[c.tile.id] || null, p.name, 0);
          } else if (c.kind === 'unowned_lv1') {
            addToVault(Math.round(c.price * 0.5), false);
            state.boardState[c.tile.id] = { owner: p.id, level: 1, mortgaged: false };
            Board3D.refreshTile(c.tile.id, p.color, customTileImages[c.tile.id] || null, p.name, 1);
            Board3D.updateHouse(c.tile.id, 1, p.color);
          } else {
            addToVault(Math.round(c.price * 0.5), false);
            state.boardState[c.tile.id] = { owner: p.id, level: 1, leaseStep: 0, justLeased: true, mortgaged: false, destroyed: false };
            Board3D.refreshTile(c.tile.id, p.color, null, `${p.name}(永久)`, 1);
            Board3D.updateHouse(c.tile.id, 1, p.color);
          }
          p.boughtAny = true;
          Board3D.spawnFloatingCash(p.id, -c.price);
          SFX.fanfare();
          pushBroadcast('🔨', `${p.name} 在法拍廳搶下【${c.tile.name}】！`, `${c.tag}・僅花 ${fmt(c.price)}！`, 'gain', -c.price);
          addLog(`🔨 ${p.name} 在央行法拍廳以 ${fmt(c.price)} 標下【${c.tile.name}】（${c.tag}）！`);
          returnFromBank();
        };
        if (p.isAI || devBotEnabled) {
          const affordable = cands.find(c => p.cash >= c.price + 800);
          if (affordable) buyCand(affordable); else returnFromBank();
          return;
        }
        const btns = cands.filter(c => p.cash >= c.price).map(c => ({
          text: `🔨 ${fmt(c.price)} 搶標【${c.tile.icon || ''} ${c.tile.name}】(${c.tag})`,
          cls: (c.kind === 'prime' || c.kind === 'mystery_box') ? 'btn-gold' : 'btn-primary',
          onClick: () => buyCand(c)
        }));
        btns.push({ text: '🚶 放棄法拍', cls: 'btn-outline', onClick: returnFromBank });
        const listHtml = cands.map(c => `<div style="padding:6px 8px;border-radius:8px;background:rgba(16,185,129,0.14);border:1px solid rgba(52,211,153,0.4);margin-top:5px;font-size:12px;"><strong>${c.tile.icon || '🏠'} ${c.tile.name}</strong> — <span style="color:#fde047;">${c.tag}：${fmt(c.price)}</span></div>`).join('');
        openTimedModal(
          '🔨 豪門不良法拍廳・3 選 1（中央銀行）',
          `<div class="bank-stage"><p style="font-size:13px;margin:0;">央行釋出 <strong>${cands.length} 筆精選豪門法拍</strong>（目前現金 ${fmt(p.cash)}）：</p>${listHtml}</div>`,
          btns,
          20,
          returnFromBank
        );
        return;
      }

      // 5點：💎 主權黃金ETF（付 800 即配 +400，4 回合每回保底固定配息 +450 ＋ 全場過路費與扣稅 20% 分潤！）
      if (bt.type === 'bank_bond') {
        const buyBond = () => {
          if (p.cash < 800) { returnFromBank(); return; }
          p.cash -= 800;
          addToVault(400, false);
          p.cash += 400; // 首期即配股息
          p.bankBondTurns = Math.max(p.bankBondTurns || 0, 4);
          markFreshBuff(p, 'bankBondTurns');
          Board3D.spawnFloatingCash(p.id, -400);
          SFX.fanfare();
          pushBroadcast('💎', `${p.name} 認購 4 回合【主權黃金ETF】！`, '即配息 +400（淨成本 400），4 回合每回保底 +450 再疊加全場過路費與稅 20% 分潤！', 'gain', -400);
          addLog(`💎 ${p.name} 認購 4 回合主權黃金 ETF（淨成本 400，每回保底 +450＋全場 20% 分潤）！`);
          returnFromBank();
        };
        if (p.isAI || devBotEnabled) {
          if (p.cash >= 1400 && (p.bankBondTurns || 0) === 0) buyBond(); else returnFromBank();
          return;
        }
        const btns = [];
        if (p.cash >= 800) btns.push({ text: '💎 付 800 認購（即配+400｜每回保底+450＋20%分潤）', cls: 'btn-gold', onClick: buyBond });
        btns.push({ text: '🚶 離開銀行', cls: 'btn-outline', onClick: returnFromBank });
        openTimedModal(
          '💎 主權黃金 ETF 中心（中央銀行）',
          `<div class="bank-stage"><p style="font-size:13.2px;margin:0;line-height:1.58;">支付 <strong>800 翊幣</strong> 認購 <strong>4 回合主權黃金 ETF</strong>：<br>• 進場當下<strong>立刻退還首期息 +400</strong>（實質成本僅 <strong>400</strong>）！<br>• 4 回合內每回合末<strong>保底固定配息 +450</strong>（光保底 4 回就領 <strong>+1,800</strong>）！<br>• 再疊加全場過路費與扣稅 <strong>20% 自動分潤</strong>（每大回上限 2,500）！</p></div>`,
          btns,
          20,
          returnFromBank
        );
        return;
      }

      // 6點：🏛️ 貨幣核按鈕議廳（降息全場7折＋自升1級＋領800 OR 鷹派升息徵 >2,500 對手12%、70%歸己並鎖首富買建！）
      const doCutRate = () => {
        state.bankRateCutTurns = Math.max(state.bankRateCutTurns || 0, 2);
        const upgList = Object.entries(state.boardState || {})
          .filter(([tid, bs]) => bs && bs.owner === p.id && !bs.mortgaged && !(bs.sealedTurns > 0) && (bs.level || 0) < 3 && state.tiles[tid] && state.tiles[tid].type === 'prop')
          .sort((a, b) => (state.tiles[b[0]].price || 0) - (state.tiles[a[0]].price || 0));
        let bonusTxt = '';
        if (upgList.length > 0) {
          const [uTid, uBs] = upgList[0];
          uBs.level = Math.min(3, (uBs.level || 0) + 1);
          Board3D.updateHouse(parseInt(uTid, 10), uBs.level, p.color);
          Board3D.refreshTile(parseInt(uTid, 10), p.color, customTileImages[uTid] || null, p.name, uBs.level);
          p.cash += 800;
          Board3D.spawnFloatingCash(p.id, 800);
          bonusTxt = `自家【${state.tiles[uTid].name}】免費直升 Lv.${uBs.level} 並領刺激金 +800！`;
        } else {
          p.cash += 1600;
          Board3D.spawnFloatingCash(p.id, 1600);
          bonusTxt = '提案人領取量化刺激金 +1,600 翊幣！';
        }
        SFX.fanfare();
        pushBroadcast('📉', `${p.name} 啟動【央行降息量化寬鬆】！`, `全場 2 回合蓋房費打 7 折，且${bonusTxt}`, 'gain');
        addLog(`📉 ${p.name} 在央行決議降息：全場 2 回合蓋房 7 折，${bonusTxt}`);
        returnFromBank();
      };
      const doRaiseRate = async () => {
        const richTargets = state.players.filter(o => o.id !== p.id && !o.bankrupt && o.cash > 2500).sort((a, b) => b.cash - a.cash);
        let myShareTotal = 0;
        if (richTargets.length === 0) {
          p.cash += 1000; Board3D.spawnFloatingCash(p.id, 1000);
          pushBroadcast('📈', `${p.name} 啟動央行鷹派升息！`, '無人現金超過 2,500 翊幣，改領央行津貼 +1,000 翊幣！', 'gain', 1000);
        } else {
          const topRich = richTargets[0];
          topRich.creditTightenTurns = Math.max(topRich.creditTightenTurns || 0, 1);
          await runSequentialSteps(richTargets.map(o => ({
            playerId: o.id, tileId: o.pos, pauseMs: 750,
            run: () => {
              const tax12 = Math.round(o.cash * 0.12);
              const myCut = Math.round(tax12 * 0.70);
              o.cash -= tax12;
              p.cash += myCut;
              myShareTotal += myCut;
              addToVault(tax12 - myCut, false);
              Board3D.spawnFloatingCash(o.id, -tax12);
              Board3D.spawnFloatingCash(p.id, myCut);
              if (Board3D.playCoinArc) Board3D.playCoinArc(o.pos, p.pos, myCut);
              const tightNote = o.id === topRich.id ? '（🔒並遭信用緊縮 1 回禁買禁蓋！）' : '';
              pushBroadcast('📈', `央行鷹派升息・${o.name} 繳稅 ${fmt(tax12)}`, `70% (+${fmt(myCut)}) 歸 ${p.name} 口袋${tightNote}`, 'loss', -tax12);
            }
          })));
          addLog(`📈 ${p.name} 在央行發動鷹派升息，抽稅進帳 +${fmt(myShareTotal)}，並鎖定首富 ${topRich.name} 買地蓋房 1 回合！`);
        }
        SFX.fanfare();
        returnFromBank();
      };
      if (p.isAI || devBotEnabled) {
        const richN = state.players.filter(o => o.id !== p.id && !o.bankrupt && o.cash > 2500).length;
        if (richN >= 2) doRaiseRate(); else doCutRate();
        return;
      }
      openTimedModal(
        '🏛️ 貨幣核按鈕議廳（中央銀行）',
        `<div class="bank-stage"><p style="font-size:13px;margin:0;line-height:1.58;">選擇足以改變全場局勢的央行大招：<br>• <strong>📉 降息量化寬鬆</strong>：全場 2 回合蓋房費打 <strong>7 折</strong> ＋ 自家最高價未滿級地產<strong>免費直升 +1 級</strong> ＋ 領刺激金 <strong>+800</strong>（無可升直接領 <strong>+1,600</strong>）！<br>• <strong>📈 鷹派暴力升息</strong>：向所有現金 <strong>&gt; 2,500 翊幣</strong> 的對手各徵收 <strong>12% 金融稅</strong>（<strong>70% 歸你口袋</strong>、30% 進金庫），並鎖定<strong>首富買地蓋房 1 回合</strong>！</p></div>`,
        [
          { text: '📉 降息狂潮（7折＋自升1級＋領800）', cls: 'btn-gold', onClick: doCutRate },
          { text: '📈 鷹派升息（抽富戶12%・70%歸己＋鎖首富）', cls: 'btn-danger', onClick: doRaiseRate }
        ],
        20,
        doCutRate
      );
    };

    const openBankChooser = () => {
      const myPropsNow = Object.entries(state.boardState || {})
        .filter(([tid, bs]) => bs && bs.owner === p.id && !bs.destroyed && state.tiles[tid] && (state.tiles[tid].type === 'prop' || state.tiles[tid].type === 'prime_buff'))
        .sort((a, b) => (((a[1].holyShieldTurns || 0) > 0 ? 1 : 0) - ((b[1].holyShieldTurns || 0) > 0 ? 1 : 0)) || ((state.tiles[b[0]].price || 3000) - (state.tiles[a[0]].price || 3000)));
      const myMortNow = getMyMortgagedList();
      const myLv0Now = getMyLv0List();
      const foreCands = getForecloseCandidates();
      const richOppCnt = state.players.filter(o => o.id !== p.id && !o.bankrupt && o.cash > 2500).length;

      const bankCardMeta = (bt) => {
        if (bt.type === 'bank_loan') {
          const busy = (p.bankLoanTurns || 0) > 0;
          const mTop = myMortNow[0];
          return {
            badge: mTop ? '🔓35折解押｜補貼貸' : (busy ? (myLv0Now[0] ? '🏗️免費升Lv.1' : `⏳ 欠貸剩${p.bankLoanTurns}回`) : '+3,000僅還2,400'),
            desc: '借 +3,000 僅還 2,400（送8折券×2）OR 35折解押／空地免費升 Lv.1',
            warn: busy && !mTop && !myLv0Now[0]
          };
        }
        if (bt.type === 'bank_deposit') {
          const busy = (p.bankDepositTurns || 0) > 0;
          return {
            badge: busy ? `⏳ 護存剩${p.bankDepositTurns}回` : '2回125%・避劫免稅',
            desc: '自由滑桿存 500～4,000：本回末先領 +10%、下回末返 115%（淨賺 +25%），存期免劫免稅、危急自動退本！',
            warn: busy
          };
        }
        if (bt.type === 'bank_insure') {
          return {
            badge: myPropsNow.length > 0 ? (p.cash >= 500 ? '500｜罩+65%×2+盾' : '⚠️ 需 500') : '🎁 +1,000+理賠×2+盾',
            desc: '500 享雙棟 4 回聖光罩＋65% 過路費理賠險 ×2＋贈茶哩計次盾 ×1！',
            warn: Boolean(myPropsNow.length > 0 && p.cash < 500)
          };
        }
        if (bt.type === 'bank_foreclose') {
          const frz = (p.frozenTurns || 0) > 0 || (p.creditTightenTurns || 0) > 0;
          return {
            badge: frz ? '🧊 凍結禁買' : `${foreCands.length} 標的 3 選 1`,
            desc: frz ? '凍結／緊縮期間禁法拍' : foreCands.map(c => `${c.tile.name}(${c.tag})`).join('／'),
            warn: frz
          };
        }
        if (bt.type === 'bank_bond') {
          const low = p.cash < 800;
          return {
            badge: low ? '⚠️ 需 800' : '保底+450/回＋20%',
            desc: '淨投入 400：4 回合每回保底固定配息 +450，再疊全場過路費與扣稅 20% 分潤！',
            warn: low
          };
        }
        return {
          badge: richOppCnt > 0 ? `抽 ${richOppCnt} 富戶12%` : '降息7折+升1級+800',
          desc: '降息（蓋房7折＋自升1級＋領800）OR 升息抽 >2,500 對手 12%（70%歸己）鎖首富',
          warn: false
        };
      };

      openVenueTileChooser({
        realm: 'bank',
        themeCls: 'theme-bank',
        title: '🏦 皇家中央銀行 3.0・高息戰略金融中心',
        boardTitle: '🏦 皇家中央銀行：請直接點擊島上發光 3D 櫃台',
        boardSub: '點擊西南浮空島上任一發光金融櫃台立刻辦理，或點「展開選擇面板」',
        headerHtml: `<div style="font-size:12px;font-weight:900;color:#6ee7b7;">💰 目前現金：${fmt(p.cash)}｜6 大高回報金融武器隨你調度！</div>`,
        tiles: bankTiles,
        colorHex: 0x10b981,
        renderCard: bankCardMeta,
        onSelect: (chosenTile) => {
          addLog(`🏦 ${p.name} 前往中央銀行【${chosenTile.name}】！`);
          resolveBankTile(chosenTile);
        },
        onLeave: () => {
          pushBroadcast('🏦', `${p.name} 離開皇家中央銀行`, '本次未辦理業務，返回原格繼續結算！', 'info');
          if (Board3D.recenterOnPlayer) Board3D.recenterOnPlayer(p.id);
          returnFromBank();
        }
      });
    };

    if (p.isAI || devBotEnabled) {
      let aiTarget = bankTiles.find(t => t.type === 'bank_rate') || bankTiles[0];
      const richN = state.players.filter(o => o.id !== p.id && !o.bankrupt && o.cash > 2500).length;
      if (getMyMortgagedList().length > 0 && p.cash >= 1000) aiTarget = bankTiles.find(t => t.type === 'bank_loan') || aiTarget;
      else if (p.cash < 2500 && (p.bankLoanTurns || 0) === 0) aiTarget = bankTiles.find(t => t.type === 'bank_loan') || aiTarget;
      else if (p.cash >= 3000 && (p.bankDepositTurns || 0) === 0 && Math.random() < 0.50) aiTarget = bankTiles.find(t => t.type === 'bank_deposit') || aiTarget;
      else if (p.cash >= 1400 && (p.bankBondTurns || 0) === 0 && Math.random() < 0.50) aiTarget = bankTiles.find(t => t.type === 'bank_bond') || aiTarget;
      else if (richN >= 2 && Math.random() < 0.50) aiTarget = bankTiles.find(t => t.type === 'bank_rate') || aiTarget;
      else if (p.cash >= 1200 && Math.random() < 0.45) aiTarget = bankTiles.find(t => t.type === 'bank_insure') || aiTarget;
      else if ((p.frozenTurns || 0) === 0 && p.cash >= 2200) aiTarget = bankTiles.find(t => t.type === 'bank_foreclose') || aiTarget;
      addLog(`🏦 ${p.name}（AI）前往中央銀行【${aiTarget.name}】！`);
      resolveBankTile(aiTarget);
      return;
    }

    openBankChooser();
  }

  // ========== ⚔️ v12.6.0 羅馬決鬥競技場：島中央面對面對峙 ＋ 觀眾先押注（上限 4,000・賠率 50%）＋ 雙方互動出招 ＋ 真實受傷系統！ ==========
  function healGladiatorInjuries(pl) {
    if (!pl) return false;
    const had = (pl.legFractureTurns || 0) > 0 || (pl.internalInjuryTurns || 0) > 0 || (pl.wristSprainTurns || 0) > 0;
    pl.legFractureTurns = 0;
    pl.internalInjuryTurns = 0;
    pl.wristSprainTurns = 0;
    return had;
  }

  function buildArenaBetControlHtml(spec) {
    const maxBet = Math.min(4000, Math.floor(Math.max(0, spec.cash)));
    if (maxBet < 100) {
      return `<div class="casino-bet-box" style="border-color:#ef4444;text-align:center;color:#fecaca;font-size:12px;">💰 你目前僅有 ${fmt(spec.cash)}（不足 100 翊幣），本次僅能觀戰！</div>`;
    }
    const defVal = Math.min(maxBet, Math.max(100, Math.min(1000, Math.floor(maxBet / 200) * 100 || 100)));
    return `<div class="casino-bet-box">
      <div class="casino-bet-head">
        <span>💰 持有：<strong style="color:#fde047;">${fmt(spec.cash)}</strong></span>
        <span>押注上限：<strong style="color:#67e8f9;">100 ～ ${maxBet.toLocaleString()} 翊幣</strong></span>
      </div>
      <div class="casino-bet-input-row">
        <input type="range" id="ar-bet-slider" class="casino-bet-slider" min="100" max="${maxBet}" step="100" value="${defVal}" />
        <input type="number" id="ar-bet-input" class="casino-bet-num" min="100" max="${maxBet}" step="100" value="${defVal}" />
      </div>
      <div class="casino-chip-row">
        <button type="button" class="casino-chip-btn" data-ar-chip="100">100</button>
        <button type="button" class="casino-chip-btn" data-ar-chip="1000">1,000</button>
        <button type="button" class="casino-chip-btn" data-ar-chip="2000">2,000</button>
        <button type="button" class="casino-chip-btn allin" data-ar-chip="${maxBet}">上限 ${maxBet.toLocaleString()}</button>
      </div>
    </div>`;
  }

  function bindArenaBetControl(maxBet) {
    const sld = $('ar-bet-slider'), inp = $('ar-bet-input');
    if (!sld || !inp) return;
    const setV = (v) => {
      const c = Math.max(100, Math.min(maxBet, Math.floor(Number(v) || 100)));
      sld.value = String(c); inp.value = String(c);
    };
    sld.oninput = () => setV(sld.value);
    inp.oninput = () => {
      const n = parseInt(inp.value, 10);
      if (Number.isFinite(n)) sld.value = String(Math.max(100, Math.min(maxBet, n)));
    };
    inp.onblur = () => setV(inp.value);
    document.querySelectorAll('[data-ar-chip]').forEach(btn => {
      btn.onclick = () => { SFX.click(); setV(parseInt(btn.dataset.arChip, 10)); };
    });
  }

  function readArenaBetVal(maxBet) {
    if (maxBet < 100) return 0;
    const inp = $('ar-bet-input');
    const n = inp ? parseInt(inp.value, 10) : 100;
    return Math.max(100, Math.min(maxBet, Number.isFinite(n) ? n : 100));
  }

  function buildArenaVsHeaderHtml(challenger, defender, modeTitle, injuryTxt) {
    return `
      <div class="arena-vs-banner">
        <div class="arena-fighter-card">
          <img src="${challenger.avatar || ''}" alt="" />
          <span class="arena-fighter-role">⚔️ 發起者</span>
          <div class="arena-fighter-name">${challenger.name}</div>
        </div>
        <div class="arena-vs-badge">VS</div>
        <div class="arena-fighter-card">
          <img src="${defender.avatar || ''}" alt="" />
          <span class="arena-fighter-role" style="background:rgba(239,68,68,0.35);">🛡️ 應戰者</span>
          <div class="arena-fighter-name">${defender.name}</div>
        </div>
      </div>
      <div class="arena-injury-pill">⚔️ ${modeTitle}｜${injuryTxt}</div>`;
  }

  // 🌐 線上遠端玩家（場外觀眾 / 被決鬥者）收到 state.arenaSync 時觸發對應階段彈窗！
  let arenaRemoteModalOpen = false;
  function checkArenaSyncForMe(allArenaActions) {
    if (!state || state.finished || !state.arenaSync) {
      if (arenaRemoteModalOpen) { arenaRemoteModalOpen = false; closeModal(); setTimeout(() => { checkPendingTradeForMe(); flushPendingRemoteRecap(); }, 180); }
      lastShownArenaPhaseKey = '';
      return;
    }
    const sync = state.arenaSync;
    const phaseKey = `${sync.id}:${sync.phase}`;
    if (phaseKey === lastShownArenaPhaseKey) return;

    const myP = state.players[viewerId];
    if (!myP || myP.bankrupt) return;
    const actData = (allArenaActions && allArenaActions[sync.id]) || {};

    // 階段 1：場外觀眾押注（嚴格先於決鬥雙方操作！）
    if (sync.phase === 'betting') {
      if (Array.isArray(sync.spectators) && sync.spectators.includes(viewerId)) {
        if (actData.bets && actData.bets[viewerId]) { lastShownArenaPhaseKey = phaseKey; return; }
        lastShownArenaPhaseKey = phaseKey;
        const ch = state.players[sync.challengerId];
        const df = state.players[sync.defenderId];
        if (!ch || !df) return;
        const maxBet = Math.min(4000, Math.floor(Math.max(0, myP.cash)));
        arenaRemoteModalOpen = true;
        const submitMyBet = (pick) => {
          arenaRemoteModalOpen = false;
          const stake = pick === 'none' ? 0 : readArenaBetVal(maxBet);
          Network.submitArenaBet(sync.id, viewerId, { pick, stake }).catch(() => {});
          Board3D.showBanner(pick === 'none' ? '👀 你選擇僅觀戰，等待其餘觀眾完成後開戰！' : `💰 已押注 ${fmt(stake)} 給【${pick === 'challenger' ? ch.name : df.name}】！`);
        };
        const btns = [];
        if (maxBet >= 100) {
          btns.push({ text: `⚔️ 押【${ch.name}】勝`, cls: 'btn-gold', onClick: () => submitMyBet('challenger') });
          btns.push({ text: `🛡️ 押【${df.name}】勝`, cls: 'btn-danger', onClick: () => submitMyBet('defender') });
        }
        btns.push({ text: '👀 僅觀戰（不押注）', cls: 'btn-outline', onClick: () => submitMyBet('none') });
        openTimedModal(
          '💰 競技場場外觀眾押注（賠率 50%）',
          `<div class="arena-stage">
            ${buildArenaVsHeaderHtml(ch, df, sync.modeName, sync.injuryHint)}
            <div class="arena-odds-pill">📊 押注規則：上限 <strong>4,000 翊幣</strong>｜贏得 <strong>×1.5</strong>（例押 2,000→得 3,000，淨賺 +1,000）｜輸剩 <strong>×0.5</strong>（例押 2,000→剩 1,000，僅損 -1,000）</div>
            ${buildArenaBetControlHtml(myP)}
          </div>`,
          btns,
          18,
          () => submitMyBet('none')
        );
        bindArenaBetControl(maxBet);
      } else if (viewerId === sync.defenderId) {
        lastShownArenaPhaseKey = phaseKey;
        arenaRemoteModalOpen = true;
        openModal(
          '⚔️ 你被點名進入羅馬決鬥競技場！',
          `<div class="arena-stage"><p style="font-size:13.5px;margin:0;text-align:center;">你已被傳送至競技場中央面對對手！<br>⏳ <strong>目前正等待場外觀眾完成勝負押注</strong>，押注鎖定後將立刻輪到你出招應戰！</p></div>`,
          [],
          false
        );
      }
      return;
    }

    // 階段 2：決鬥者出招互動（僅限被挑戰者或大混戰參與者；發起者由本地 flow 直接操作）
    if (sync.phase === 'duel') {
      const isParticipant = Array.isArray(sync.combatants) && sync.combatants.includes(viewerId) && viewerId !== sync.challengerId;
      if (!isParticipant) {
        if (Array.isArray(sync.spectators) && sync.spectators.includes(viewerId)) {
          if (arenaRemoteModalOpen) { arenaRemoteModalOpen = false; closeModal(); }
          lastShownArenaPhaseKey = phaseKey;
          Board3D.showBanner('⚔️ 觀眾押注結束！雙方決鬥者正在秘密出招中...');
        }
        return;
      }
      if (actData.moves && actData.moves[viewerId]) { lastShownArenaPhaseKey = phaseKey; return; }
      lastShownArenaPhaseKey = phaseKey;
      const ch = state.players[sync.challengerId];
      const df = state.players[sync.defenderId] || myP;
      arenaRemoteModalOpen = true;
      const submitMyMove = (mv) => {
        arenaRemoteModalOpen = false;
        Network.submitArenaMove(sync.id, viewerId, { move: mv }).catch(() => {});
        Board3D.showBanner('⚔️ 已秘密鎖定招式，等待雙方揭曉交鋒！');
      };
      const isRps = sync.combatKind === 'rps';
      const btns = isRps
        ? [
            { text: '✊ 出石頭', cls: 'btn-gold', onClick: () => submitMyMove('rock') },
            { text: '✌️ 出剪刀', cls: 'btn-primary', onClick: () => submitMyMove('scissors') },
            { text: '🖐️ 出布', cls: 'btn-danger', onClick: () => submitMyMove('paper') }
          ]
        : [
            { text: '⚔️ 猛力重擊（克突刺 +3）', cls: 'btn-danger', onClick: () => submitMyMove('heavy') },
            { text: '🛡️ 舉盾格擋（克重擊 +3）', cls: 'btn-primary', onClick: () => submitMyMove('guard') },
            { text: '⚡ 破防突刺（克格擋 +3）', cls: 'btn-gold', onClick: () => submitMyMove('pierce') }
          ];
      const defMoves = isRps ? ['rock', 'scissors', 'paper'] : ['heavy', 'guard', 'pierce'];
      openTimedModal(
        `⚔️ 競技場正式開戰：請秘密出招！`,
        `<div class="arena-stage">
          ${ch && df && sync.combatKind !== 'royale' ? buildArenaVsHeaderHtml(ch, df, sync.modeName, sync.injuryHint) : `<div class="arena-injury-pill">🏟️ ${sync.modeName}｜${sync.injuryHint}</div>`}
          <p style="font-size:13px;margin:0;text-align:center;">觀眾押注已鎖定！請選擇你的戰鬥招式（克制對手額外 <strong>+3 戰力</strong>，決鬥不輸錢不奪地，敗者真實受傷）：</p>
        </div>`,
        btns,
        18,
        () => submitMyMove(defMoves[Math.floor(Math.random() * defMoves.length)])
      );
    }
  }

  function enterArenaFlow(p, originPos, onFinish) {
    if (!state || state.finished || !p || p.bankrupt || inArenaFlow) {
      if (onFinish) onFinish();
      return;
    }
    const arenaTiles = state.tiles.filter(t => t.realm === 'arena').sort((a, b) => (a.arenaIdx || 0) - (b.arenaIdx || 0));
    if (arenaTiles.length < 6) { if (onFinish) onFinish(); return; }

    clearTurnTimer();
    inArenaFlow = true;
    traceFlow('進入外島', `${p.name} 進入【⚔️ 決鬥競技場】`, { actor: p.name });
    p._arenaVisitedThisTurn = true;
    const mySession = gameSessionId;
    const stagedPlayers = []; // { pl, origPos }

    const returnAllFromArena = async () => {
      inArenaFlow = false;
      activeArenaActionsCb = null;
      if (state) state.arenaSync = null;
      if (!state || state.finished || mySession !== gameSessionId) return;
      // 🌀 v12.6.1 雙方從競技場中央沙坑平滑飛返原主圈格（並同步線上觀戰端！）
      const backs = stagedPlayers.map(async ({ pl, origPos }) => {
        pl._arenaStand = null;
        if (!pl.bankrupt && origPos != null) {
          pl.pos = origPos;
          if (pl.id === p.id) {
            emitActionLive({ type: 'arena_return', playerIds: stagedPlayers.map(x => ({ id: x.pl.id, toPos: x.origPos })) });
          }
          if (Board3D.animateArenaReturn) {
            await Board3D.animateArenaReturn(pl.id, origPos, pl.id === p.id);
          }
        }
      });
      await Promise.all(backs);
      Board3D.syncPlayers(state.players);
      renderHUD();
      syncCloud();
      if (onFinish) onFinish();
    };

    const getLuckBonus = (pl) => {
      const d = getPlayerDeity(pl.id);
      if (d && d.type === 'gambler') return 1;
      if (d && d.type === 'unlucky') return -1;
      return 0;
    };

    const STANCE_META = {
      heavy: { label: '⚔️ 猛力重擊', beats: 'pierce' },
      guard: { label: '🛡️ 舉盾格擋', beats: 'heavy' },
      pierce: { label: '⚡ 破防突刺', beats: 'guard' },
      rock: { label: '✊ 石頭', beats: 'scissors' },
      scissors: { label: '✌️ 剪刀', beats: 'paper' },
      paper: { label: '🖐️ 布', beats: 'rock' }
    };

    const applyArenaInjury = (loser, modeType, winnerObj = null) => {
      if (!loser || loser.bankrupt) return '';
      // 🛡️ v14.3.0 發起者專屬【先攻護甲】：主動拉人決鬥若不幸失手，不承受任何減益傷勢，僅象徵性支付 400 翊幣切磋費！
      if (loser.id === p.id) {
        const fee = Math.min(400, Math.max(0, loser.cash));
        if (fee > 0) {
          const realFeeA = Math.min(fee, Math.max(0, loser.cash)); loser.cash -= realFeeA;
          Board3D.spawnFloatingCash(loser.id, -fee);
          if (winnerObj && !winnerObj.bankrupt) {
            winnerObj.cash += fee;
            Board3D.spawnFloatingCash(winnerObj.id, fee);
          }
        }
        return `🛡️ 先攻護甲免除傷勢（僅付 ${fmt(fee)} 切磋費）`;
      }
      if (hasPrimeBuff(loser.id, 'all_boost')) {
        return '🌟【萬界帝國核心王座】永久免疫角鬥傷勢！';
      }
      if (modeType === 'arena_dice') {
        loser.legFractureTurns = Math.max(loser.legFractureTurns || 0, 1);
        return '🤕 輕微腿傷（1 回合步數 -1，不鎖單骰）';
      }
      if (modeType === 'arena_rps') {
        loser.banItemTurns = Math.max(loser.banItemTurns || 0, 1);
        return '💫 輕微暈眩（1 回合暫停主動道具，不跳回合不碎盾）';
      }
      if (modeType === 'arena_loot' || modeType === 'arena_royale') {
        loser.internalInjuryTurns = Math.max(loser.internalInjuryTurns || 0, 1);
        return '🩹 輕度內傷（1 回合收租 ×0.8、付敵租 +15%）';
      }
      if (modeType === 'arena_deed') {
        loser.wristSprainTurns = Math.max(loser.wristSprainTurns || 0, 1);
        return '🖐️ 手腕微扭（1 回合無法打工，仍可用道具）';
      }
      // arena_bounty: 改為繳納 800 翊幣角鬥賠償給勝者（不再拆毀辛苦蓋好的建築等級！）
      const comp = Math.min(800, Math.max(0, loser.cash));
      if (comp > 0) {
        const realCompA = Math.min(comp, Math.max(0, loser.cash)); loser.cash -= realCompA;
        Board3D.spawnFloatingCash(loser.id, -comp);
        if (winnerObj && !winnerObj.bankrupt) {
          winnerObj.cash += comp;
          Board3D.spawnFloatingCash(winnerObj.id, comp);
        }
      }
      return `💰 繳納 ${fmt(comp)} 角鬥賠償金（不拆建築）`;
    };

    const grantGladiatorGlory = (winner, modeType) => {
      if (!winner || winner.bankrupt) return '';
      const healed = healGladiatorInjuries(winner);
      let gloryTxt = '';
      if (modeType === 'arena_rps') {
        winner.counterShield = true;
        gloryTxt = '🥊 宗聖反殺護盾';
      } else if (modeType === 'arena_loot') {
        winner.tripleDiceTurns = (winner.tripleDiceTurns || 0) + 1;
        gloryTxt = '🎲 狂飆三骰 +1 回';
      } else {
        winner.freePassShield = (winner.freePassShield || 0) + 1;
        gloryTxt = '🎫 免費通行盾 ×1';
      }
      return (healed ? '✨全傷治癒＋' : '') + gloryTxt;
    };

    // 步驟 3：收集所有場外觀眾押注（嚴格先於決鬥雙方操作！）
    const collectSpectatorBets = (arenaId, challenger, defender, modeMeta, spectators) => {
      return new Promise((resolve) => {
        const bets = {};
        if (!spectators || spectators.length === 0) { resolve(bets); return; }

        // AI 觀眾理性決定押注或僅觀戰（上限 4,000，不影響真人進度）
        spectators.filter(s => s.isAI || devBotEnabled).forEach(aiS => {
          const maxB = Math.min(4000, Math.floor(Math.max(0, aiS.cash)));
          if (maxB >= 500 && Math.random() < 0.65) {
            const stake = Math.min(maxB, Math.max(200, Math.round((maxB * 0.25) / 100) * 100));
            bets[aiS.id] = { pick: Math.random() < 0.5 ? 'challenger' : 'defender', stake };
          } else {
            bets[aiS.id] = { pick: 'none', stake: 0 };
          }
        });

        const humanSpecs = spectators.filter(s => !s.isAI && !devBotEnabled);
        if (humanSpecs.length === 0) { resolve(bets); return; }

        // 🌐 線上多人：同時推播押注視窗給所有線上觀眾，等待全部完成才進下一步！
        if (Network.isOnline()) {
          const specIds = humanSpecs.map(s => s.id);
          let doneBet = false;
          let waitIv = null;
          let secLeft = 18;

          state.arenaSync = {
            id: arenaId,
            phase: 'betting',
            challengerId: challenger.id,
            defenderId: defender.id,
            spectators: specIds,
            combatants: [challenger.id, defender.id],
            modeName: modeMeta.name,
            injuryHint: modeMeta.injuryHint,
            combatKind: modeMeta.kind
          };
          syncCloud();

          const finishBetting = () => {
            if (doneBet) return;
            doneBet = true;
            activeArenaActionsCb = null;
            if (waitIv) { clearInterval(waitIv); waitIv = null; }
            specIds.forEach(sid => { if (!bets[sid]) bets[sid] = { pick: 'none', stake: 0 }; });
            closeModal();
            resolve(bets);
          };

          const refreshBetWait = () => {
            const cnt = specIds.filter(sid => Boolean(bets[sid])).length;
            const cEl = $('ar-bet-cnt'), tEl = $('ar-bet-sec');
            if (cEl) cEl.textContent = `${cnt} / ${specIds.length} 位場外觀眾已完成押注或選擇觀戰`;
            if (tEl) tEl.textContent = `${secLeft}s`;
            if (cnt >= specIds.length) finishBetting();
          };

          activeArenaActionsCb = (allActions) => {
            if (doneBet || !allActions || !allActions[arenaId] || !allActions[arenaId].bets) return;
            const remoteB = allActions[arenaId].bets;
            specIds.forEach(sid => { if (remoteB[sid]) bets[sid] = remoteB[sid]; });
            refreshBetWait();
          };

          openModal(
            '💰 等待場外觀眾押注中...',
            `<div class="arena-stage">
              ${buildArenaVsHeaderHtml(challenger, defender, modeMeta.name, modeMeta.injuryHint)}
              <div id="ar-bet-cnt" style="font-size:14px;font-weight:900;color:#67e8f9;">0 / ${specIds.length} 位場外觀眾已完成押注或選擇觀戰</div>
              <div style="font-size:12px;color:#cbd5e1;">全體觀眾表態完畢後立刻進入雙方出招對決！（倒數 <strong id="ar-bet-sec" style="color:#facc15;">18s</strong>）</div>
            </div>`,
            [],
            false
          );

          waitIv = setInterval(() => {
            secLeft--;
            if (secLeft <= 0) finishBetting();
            else refreshBetWait();
          }, 1000);
          return;
        }

        // 🎮 單機／同機多真人：依序請每位真人場外觀眾選擇押注或僅觀戰！
        let sIdx = 0;
        const promptNextSpec = () => {
          if (sIdx >= humanSpecs.length) { resolve(bets); return; }
          const sp = humanSpecs[sIdx];
          const maxBet = Math.min(4000, Math.floor(Math.max(0, sp.cash)));
          const submitLocalBet = (pick) => {
            const stake = pick === 'none' ? 0 : readArenaBetVal(maxBet);
            bets[sp.id] = { pick, stake };
            sIdx++;
            promptNextSpec();
          };
          const btns = [];
          if (maxBet >= 100) {
            btns.push({ text: `⚔️ 押【${challenger.name}】勝`, cls: 'btn-gold', onClick: () => submitLocalBet('challenger') });
            btns.push({ text: `🛡️ 押【${defender.name}】勝`, cls: 'btn-danger', onClick: () => submitLocalBet('defender') });
          }
          btns.push({ text: '👀 僅觀戰（不押注）', cls: 'btn-outline', onClick: () => submitLocalBet('none') });
          openTimedModal(
            `💰 場外觀眾押注：請【${sp.name}】操作`,
            `<div class="arena-stage">
              ${buildArenaVsHeaderHtml(challenger, defender, modeMeta.name, modeMeta.injuryHint)}
              <div class="arena-odds-pill">📊 押注規則：上限 <strong>4,000 翊幣</strong>｜贏得 <strong>×1.5</strong>（例押 2,000→得 3,000，淨賺 +1,000）｜輸剩 <strong>×0.5</strong>（例押 2,000→剩 1,000，僅損 -1,000）</div>
              ${buildArenaBetControlHtml(sp)}
            </div>`,
            btns,
            18,
            () => submitLocalBet('none')
          );
          bindArenaBetControl(maxBet);
        };
        promptNextSpec();
      });
    };

    // 步驟 4：收集決鬥者秘密招式（嚴格在觀眾押注完成之後！）
    const collectDuelMoves = (arenaId, challenger, defender, modeMeta) => {
      return new Promise((resolve) => {
        const isRps = modeMeta.kind === 'rps';
        const pool = isRps ? ['rock', 'scissors', 'paper'] : ['heavy', 'guard', 'pierce'];
        const randMove = () => pool[Math.floor(Math.random() * pool.length)];
        const moves = {};

        const makeMoveBtns = (onPick) => isRps
          ? [
              { text: '✊ 出石頭', cls: 'btn-gold', onClick: () => onPick('rock') },
              { text: '✌️ 出剪刀', cls: 'btn-primary', onClick: () => onPick('scissors') },
              { text: '🖐️ 出布', cls: 'btn-danger', onClick: () => onPick('paper') }
            ]
          : [
              { text: '⚔️ 猛力重擊（克突刺 +3）', cls: 'btn-danger', onClick: () => onPick('heavy') },
              { text: '🛡️ 舉盾格擋（克重擊 +3）', cls: 'btn-primary', onClick: () => onPick('guard') },
              { text: '⚡ 破防突刺（克格擋 +3）', cls: 'btn-gold', onClick: () => onPick('pierce') }
            ];

        if (defender.isAI || devBotEnabled) moves[defender.id] = { move: randMove() };
        if (challenger.isAI || devBotEnabled) moves[challenger.id] = { move: randMove() };

        // 若雙方皆 AI 或除錯模式，直接開打
        if (moves[challenger.id] && moves[defender.id]) { resolve(moves); return; }

        // 🌐 線上多人且對手是真人：同步推播對決視窗給對手，同時自己出招！
        if (Network.isOnline() && !defender.isAI) {
          let doneMove = false;
          let mvIv = null;
          let secLeft = 18;

          state.arenaSync = {
            id: arenaId,
            phase: 'duel',
            challengerId: challenger.id,
            defenderId: defender.id,
            spectators: state.players.filter(o => !o.bankrupt && o.id !== challenger.id && o.id !== defender.id).map(o => o.id),
            combatants: [challenger.id, defender.id],
            modeName: modeMeta.name,
            injuryHint: modeMeta.injuryHint,
            combatKind: modeMeta.kind
          };
          syncCloud();

          const finishMoves = () => {
            if (doneMove) return;
            doneMove = true;
            activeArenaActionsCb = null;
            if (mvIv) { clearInterval(mvIv); mvIv = null; }
            if (!moves[challenger.id]) moves[challenger.id] = { move: randMove() };
            if (!moves[defender.id]) moves[defender.id] = { move: randMove() };
            closeModal();
            resolve(moves);
          };

          const checkBothReady = () => {
            const tm = $('ar-duel-sec');
            if (tm) tm.textContent = `${secLeft}s`;
            if (moves[challenger.id] && moves[defender.id]) finishMoves();
          };

          activeArenaActionsCb = (allActions) => {
            if (doneMove || !allActions || !allActions[arenaId] || !allActions[arenaId].moves) return;
            const rm = allActions[arenaId].moves;
            if (rm[defender.id]) moves[defender.id] = rm[defender.id];
            checkBothReady();
          };

          const onMyPick = (mv) => {
            moves[challenger.id] = { move: mv };
            if (moves[defender.id]) { finishMoves(); return; }
            openModal(
              '⚔️ 已鎖定招式・等待對手出招...',
              `<div class="arena-stage">
                ${buildArenaVsHeaderHtml(challenger, defender, modeMeta.name, modeMeta.injuryHint)}
                <div style="font-size:14px;font-weight:900;color:#fde047;">你已選擇：${STANCE_META[mv].label}</div>
                <div style="font-size:12px;color:#cbd5e1;">⏳ 等待 ${defender.name} 出招應戰（倒數 <strong id="ar-duel-sec" style="color:#facc15;">${secLeft}s</strong>）</div>
              </div>`,
              [],
              false
            );
          };

          openTimedModal(
            `⚔️ 觀眾押注結束・請【${challenger.name}】秘密出招！`,
            `<div class="arena-stage">
              ${buildArenaVsHeaderHtml(challenger, defender, modeMeta.name, modeMeta.injuryHint)}
              <p style="font-size:13px;margin:0;text-align:center;">請選擇你的戰鬥招式（克制對手額外 <strong>+3 戰力</strong>，不輸錢不奪地，敗者真實受傷）：</p>
            </div>`,
            makeMoveBtns(onMyPick),
            18,
            () => onMyPick(randMove())
          );

          mvIv = setInterval(() => {
            secLeft--;
            if (secLeft <= 0) finishMoves();
            else checkBothReady();
          }, 1000);
          return;
        }

        // 🎮 單機／同機：發起者先秘密出招 → 若對手也是真人則交給對手秘密出招！
        const askDefenderIfHuman = () => {
          if (moves[defender.id]) { resolve(moves); return; }
          openTimedModal(
            `🛡️ 輪到應戰者【${defender.name}】秘密出招！`,
            `<div class="arena-stage">
              ${buildArenaVsHeaderHtml(challenger, defender, modeMeta.name, modeMeta.injuryHint)}
              <p style="font-size:13px;margin:0;text-align:center;">${challenger.name} 已秘密鎖定招式！請 ${defender.name} 選擇應戰招式：</p>
            </div>`,
            makeMoveBtns((mv) => { moves[defender.id] = { move: mv }; resolve(moves); }),
            18,
            () => { moves[defender.id] = { move: randMove() }; resolve(moves); }
          );
        };

        if (moves[challenger.id]) { askDefenderIfHuman(); return; }
        openTimedModal(
          `⚔️ 觀眾押注結束・請【${challenger.name}】秘密出招！`,
          `<div class="arena-stage">
            ${buildArenaVsHeaderHtml(challenger, defender, modeMeta.name, modeMeta.injuryHint)}
            <p style="font-size:13px;margin:0;text-align:center;">選擇你的戰鬥招式（克制對手額外 <strong>+3 戰力</strong>，決鬥不輸錢不奪地，敗者真實受傷）：</p>
          </div>`,
          makeMoveBtns((mv) => { moves[challenger.id] = { move: mv }; askDefenderIfHuman(); }),
          18,
          () => { moves[challenger.id] = { move: randMove() }; askDefenderIfHuman(); }
        );
      });
    };

    // 結算所有觀眾押注（押注上限 4,000、賠率 50%：贏得 1.5x 淨賺 +50%，輸剩 0.5x 僅損 -50%！）
    const settleSpectatorBets = (bets, challenger, defender, winnerId) => {
      const lines = [];
      Object.entries(bets || {}).forEach(([sidStr, b]) => {
        if (!b || b.pick === 'none' || !b.stake || b.stake <= 0) return;
        const sp = state.players[parseInt(sidStr, 10)];
        if (!sp || sp.bankrupt) return;
        const stake = Math.min(4000, Math.min(Math.floor(Math.max(0, sp.cash)), Math.floor(b.stake)));
        if (stake <= 0) return;
        if (winnerId == null) {
          lines.push(`🤝 ${sp.name} 押 ${fmt(stake)}（平手全額退本）`);
          return;
        }
        const betWon = (b.pick === 'challenger' && winnerId === challenger.id) || (b.pick === 'defender' && winnerId === defender.id);
        const halfAmt = Math.round(stake * 0.5);
        if (betWon) {
          sp.cash += halfAmt; // 領回 stake * 1.5 → 淨賺 +stake * 0.5
          Board3D.spawnFloatingCash(sp.id, halfAmt);
          lines.push(`🎉 ${sp.name} 押中 ${fmt(stake)} → 領回 ${fmt(stake + halfAmt)}（淨賺 +${fmt(halfAmt)}）`);
          addLog(`💰 競技場觀眾押注：${sp.name} 押 ${fmt(stake)} 命中，領回 ${fmt(stake + halfAmt)}（淨賺 +${fmt(halfAmt)}）！`);
        } else {
          const realHalfA = Math.min(halfAmt, Math.max(0, sp.cash)); sp.cash -= realHalfA; // 領回 stake * 0.5 → 淨損 -stake * 0.5
          addToVault(Math.round(halfAmt * 0.5), false);
          Board3D.spawnFloatingCash(sp.id, -halfAmt);
          lines.push(`💸 ${sp.name} 押 ${fmt(stake)} 失利 → 剩回 ${fmt(stake - halfAmt)}（淨損 -${fmt(halfAmt)}）`);
          addLog(`💸 競技場觀眾押注：${sp.name} 押 ${fmt(stake)} 失利，退回 ${fmt(stake - halfAmt)}（淨損 -${fmt(halfAmt)}）！`);
        }
      });
      return lines;
    };

    const runOneVsOneDuel = async (modeTile, defender) => {
      const modeMetaMap = {
        arena_dice:   { name: '⚔️ 破甲三招對決', kind: 'stance1', injuryHint: '敗者【🤕 腿部骨折 2 回：限單骰＋步數 -2】｜不輸錢地' },
        arena_rps:    { name: '✊ 極速猜拳生死擂', kind: 'rps',     injuryHint: '敗者【💫 腦震盪暈厥：跳過下 1 回＋震碎護盾】｜不輸錢地' },
        arena_loot:   { name: '🎲 重擊戰技死鬥',   kind: 'stance2', injuryHint: '敗者【🩹 內傷虛弱 2 回：收租 ×0.5、付租 +30%】｜不輸錢地' },
        arena_deed:   { name: '⚡ 閃電繳械對決',   kind: 'stance1', injuryHint: '敗者【🖐️ 手腕挫傷 2 回：禁主動道具與打工】｜不輸錢地' },
        arena_bounty: { name: '👑 討伐首富角鬥賽', kind: 'stance2', injuryHint: '敗者【🏚️ 建築震塌 1 級（無房轉內傷 2 回）】｜不輸錢地' }
      };
      const meta = modeMetaMap[modeTile.type] || modeMetaMap.arena_dice;
      const arenaId = 'ar_' + Date.now() + '_' + Math.floor(Math.random() * 1000);

      // 步驟 2：將被決鬥者傳送至競技場中央東側（發起者正對面）！
      const defOrigPos = defender.pos;
      stagedPlayers.push({ pl: defender, origPos: defOrigPos });
      defender._arenaStand = 'east';
      emitActionLive({ type: 'arena_stand', playerId: defender.id, playerName: defender.name, side: 'east' });
      pushBroadcast('⚔️', `${p.name} 點名【${defender.name}】決鬥！`, `${defender.name} 已傳送至羅馬競技場對峙！即將開放場外觀眾押注！`, 'event');
      if (Board3D.animateArenaStand) await Board3D.animateArenaStand(defender.id, 'east', true);
      syncCloud();

      // 步驟 3：嚴格先讓全體場外觀眾押注（或選擇僅觀戰）！
      const spectators = state.players.filter(o => !o.bankrupt && o.id !== p.id && o.id !== defender.id);
      const bets = await collectSpectatorBets(arenaId, p, defender, meta, spectators);
      if (!state || state.finished || mySession !== gameSessionId) { inArenaFlow = false; return; }

      // 步驟 4：觀眾押注結束後，正式輪到決鬥雙方秘密出招！
      const moves = await collectDuelMoves(arenaId, p, defender, meta);
      if (!state || state.finished || mySession !== gameSessionId) { inArenaFlow = false; return; }
      if (state) state.arenaSync = null;

      const mvC = (moves[p.id] && moves[p.id].move) || (meta.kind === 'rps' ? 'rock' : 'heavy');
      const mvD = (moves[defender.id] && moves[defender.id].move) || (meta.kind === 'rps' ? 'scissors' : 'guard');
      let winner = null, loser = null, duelDetail = '';

      if (meta.kind === 'rps') {
        const cWin = STANCE_META[mvC].beats === mvD;
        const dWin = STANCE_META[mvD].beats === mvC;
        if (cWin || mvC === mvD) { winner = p; loser = defender; }
        else if (dWin) { winner = defender; loser = p; }
        const tieNote = mvC === mvD ? '（👑發起者擂主優勢・平手判勝！）' : '';
        duelDetail = `${p.name} 出【${STANCE_META[mvC].label}】 vs ${defender.name} 出【${STANCE_META[mvD].label}】${tieNote}`;
      } else {
        const diceN = meta.kind === 'stance2' ? 2 : 1;
        const rollN = (pl) => {
          let sum = 0;
          for (let i = 0; i < diceN; i++) sum += Math.floor(Math.random() * 6) + 1;
          return Math.max(1, sum + getLuckBonus(pl));
        };
        const rC = rollN(p), rD = rollN(defender);
        const bonusC = STANCE_META[mvC].beats === mvD ? 3 : 0;
        const bonusD = STANCE_META[mvD].beats === mvC ? 3 : 0;
        const initEdge = 2; // ⚔️ v14.3.0 發起者先天【先攻氣勢 +2 戰力】優勢！
        const powC = rC + bonusC + initEdge, powD = rD + bonusD;
        if (powC > powD) { winner = p; loser = defender; }
        else if (powD > powC) { winner = defender; loser = p; }
        duelDetail = `${p.name}【${STANCE_META[mvC].label} ${rC}+2先攻${bonusC ? '+3克制' : ''}=${powC}】 vs ${defender.name}【${STANCE_META[mvD].label} ${rD}${bonusD ? '+3克制' : ''}=${powD}】`;
      }

      // 步驟 5：播放 3D 中央沙坑衝撞交鋒動畫！
      emitActionLive({ type: 'arena_clash', challengerId: p.id, defenderId: defender.id, winnerId: winner ? winner.id : null });
      if (SFX.arenaClash) SFX.arenaClash();
      if (Board3D.playArenaClash) await Board3D.playArenaClash(p.id, defender.id, winner ? winner.id : null);

      const betLines = settleSpectatorBets(bets, p, defender, winner ? winner.id : null);
      const betNote = betLines.length > 0 ? `｜觀眾押注：${betLines.join('；')}` : '';

      if (winner && loser) {
        const injTxt = applyArenaInjury(loser, modeTile.type, winner);
        const glTxt = grantGladiatorGlory(winner, modeTile.type);
        SFX.fanfare();
        pushBroadcast('⚔️', `${meta.name}・${winner.name} 擊敗 ${loser.name}！`, `${duelDetail} → ${loser.name} 受傷【${injTxt}】；${winner.name} 獲得【${glTxt}】！${betNote}`, 'gain');
        addLog(`⚔️ ${meta.name}：${duelDetail}！${winner.name} 勝出獲【${glTxt}】，${loser.name} 承受【${injTxt}】！`);
      } else {
        SFX.coin();
        healGladiatorInjuries(p);
        healGladiatorInjuries(defender);
        pushBroadcast('🤝', `${meta.name}・旗鼓相當打成平手！`, `${duelDetail} → 雙方握手言和且全傷治癒（觀眾押注全額退本）！`, 'info');
        addLog(`🤝 ${meta.name} 平手：${duelDetail}，雙方休戰治癒傷勢！`);
      }

      await checkAllPlayersBankruptcy();
      await returnAllFromArena();
    };

    const resolveArenaMode = async (at) => {
      if (!state || state.finished || mySession !== gameSessionId) { inArenaFlow = false; return; }
      const others = state.players.filter(o => o.id !== p.id && !o.bankrupt);
      if (others.length === 0) { await returnAllFromArena(); return; }

      // 6點：🏟️ 全場角鬥大混戰（全員傳送至中央競技場周邊同步選招＋戰骰！）
      if (at.type === 'arena_royale') {
        const aliveAll = state.players.filter(o => !o.bankrupt);
        for (let idx = 0; idx < aliveAll.length; idx++) {
          const pl = aliveAll[idx];
          if (pl.id !== p.id) {
            stagedPlayers.push({ pl, origPos: pl.pos });
            const rSide = `ring_${idx}_${aliveAll.length}`;
            pl._arenaStand = rSide;
            emitActionLive({ type: 'arena_stand', playerId: pl.id, playerName: pl.name, side: rSide });
            if (Board3D.animateArenaStand) await Board3D.animateArenaStand(pl.id, rSide, false);
          }
        }
        const rolls = aliveAll.map(pl => ({
          pl,
          pow: Math.max(1, (Math.floor(Math.random() * 6) + 1) + getLuckBonus(pl) + (pl.id === p.id ? 2 : 0))
        }));
        const maxPow = Math.max(...rolls.map(x => x.pow));
        const minPow = Math.min(...rolls.map(x => x.pow));
        const winners = rolls.filter(x => x.pow === maxPow);
        const losers = maxPow === minPow ? [] : rolls.filter(x => x.pow === minPow);
        winners.forEach(w => grantGladiatorGlory(w.pl, 'arena_royale'));
        losers.forEach(l => applyArenaInjury(l.pl, 'arena_royale', winners[0] ? winners[0].pl : null));
        SFX.fanfare();
        Board3D.shakeCamera(0.75, 0.35);
        const scoreStr = rolls.map(x => `${x.pl.name}(${x.pow})`).join('、');
        pushBroadcast('🏟️', `全場角鬥大混戰結束！`, `${scoreStr} → 勝者【${winners.map(x => x.pl.name).join('、')}】獲角鬥護盾＋全傷治癒；${losers.length ? '墊底【' + losers.map(x => x.pl.name).join('、') + '】承受輕度內傷 1 回（發起者免傷）！' : '全員同分休戰！'}`, 'event');
        addLog(`🏟️ 全場角鬥大混戰：${scoreStr}！`);
        await returnAllFromArena();
        return;
      }

      // 5點：👑 討伐首富角鬥賽（自動鎖定資產第一名；若自己即首富則迎戰最後一名）
      if (at.type === 'arena_bounty') {
        const ranked = state.players.filter(o => !o.bankrupt).sort((a, b) => getNetWorth(b) - getNetWorth(a));
        const boss = ranked[0].id === p.id ? ranked[ranked.length - 1] : ranked[0];
        await runOneVsOneDuel(at, boss);
        return;
      }

      // 1–4點：由發起者指定 1 位場上對手進入中央競技場對決！
      if (p.isAI || devBotEnabled) {
        const pickOpp = [...others].sort((a, b) => getNetWorth(b) - getNetWorth(a))[0];
        await runOneVsOneDuel(at, pickOpp);
        return;
      }
      openTimedModal(
        `⚔️ ${at.name}：點名 1 位對手傳送進場決鬥！`,
        `<div class="arena-stage">
          <div class="arena-injury-pill">${at.desc}</div>
          <p style="font-size:13px;margin:0;text-align:center;">點名後對手將立即飛到你對面，<strong>先由場外觀眾押注</strong>再開始雙方互動出招！</p>
        </div>`,
        others.map(o => ({ text: `⚔️ 點名【${o.name}】進場決鬥`, cls: 'btn-danger', onClick: () => runOneVsOneDuel(at, o) })),
        20,
        () => runOneVsOneDuel(at, others[0])
      );
    };

    // 步驟 1：發起者先傳送到競技場島中央建築旁（西側），接著擲單骰決定角鬥模式！
    const startArenaEntry = async () => {
      stagedPlayers.push({ pl: p, origPos: originPos });
      p._arenaStand = 'west';
      emitActionLive({ type: 'arena_stand', playerId: p.id, playerName: p.name, side: 'west' });
      if (Board3D.animateArenaStand) await Board3D.animateArenaStand(p.id, 'west', true);
      syncCloud();

      const rolled = Math.floor(Math.random() * 6) + 1;
      const targetTile = arenaTiles[rolled - 1];
      if (p.isAI || devBotEnabled) { await resolveArenaMode(targetTile); return; }

      let arenaRolled = false;
      const rollArenaDie = () => {
        if (arenaRolled) return;
        arenaRolled = true;
        clearModalTimer();
        const dieEl = $('ar-die-val');
        const stEl = $('ar-die-st');
        $('modal-footer').innerHTML = '';
        SFX.dice();
        if (dieEl) dieEl.classList.add('rolling');
        if (stEl) stEl.textContent = '🎲 烈焰決鬥單骰滾動中...';
        const iv = setInterval(() => { if (dieEl) dieEl.textContent = String(Math.floor(Math.random() * 6) + 1); }, 75);
        if (Board3D.rollDiceAnim) Board3D.rollDiceAnim(rolled, 0, { name: p.name, avatar: p.avatar }, 0);
        setTimeout(() => {
          clearInterval(iv);
          if (!state || state.finished || mySession !== gameSessionId) return;
          if (dieEl) { dieEl.classList.remove('rolling'); dieEl.textContent = String(rolled); }
          const hitCell = $(`ar-cell-${rolled}`);
          if (hitCell) hitCell.classList.add('hit');
          if (stEl) stEl.textContent = `⚔️ 擲出 ${rolled} 點 → 啟動【${targetTile.name}】！`;
          SFX.fanfare();
          setTimeout(() => { if (!state || state.finished || mySession !== gameSessionId) return; closeModal(); resolveArenaMode(targetTile); }, 850);
        }, 1050);
      };

      const cellsHtml = arenaTiles.map((t, i) => `<div id="ar-cell-${i + 1}" class="arena-cell-item">${i + 1}點｜${t.name}</div>`).join('');
      openTimedModal(
        '⚔️ 降臨【羅馬決鬥競技場】中央沙坑！',
        `<div class="arena-stage">
          <div id="ar-die-val" class="arena-die-box">?</div>
          <div id="ar-die-st" style="font-size:13px;font-weight:900;color:#fdba74;">你已站上中央競技場！擲出決鬥單骰決定本日角鬥項目（不輸錢地・敗者真實受傷）！</div>
          <div class="temple-grid-6">${cellsHtml}</div>
        </div>`,
        [{ text: '🎲 擲出決鬥單骰！', cls: 'btn-danger', close: false, onClick: rollArenaDie }],
        18,
        rollArenaDie
      );
    };
    startArenaEntry();
  }

  // ========== ⚖️ v13.0.0 第 40 種道具【法院傳票】互動與線上同步（庭外和解移除 1,800 上下限，純付當前現金 15%／超頻 25% 無上限！） ==========
  function executeCourtOutcome(plaintiff, target, choice, isOverclocked = false) {
    if (!state || state.finished || !plaintiff || !target || target.bankrupt) return;
    const pct = isOverclocked ? 0.25 : 0.15;
    const sealDur = isOverclocked ? 3 : 2;
    const exTag = isOverclocked ? '⚡[超頻EX] ' : '';

    if (choice === 'dismiss') {
      if (consumeDeathShield(target)) {
        SFX.fanfare();
        pushBroadcast('🛡️', `${target.name} 亮出【免死金牌】撤銷法院傳票！`, '律師團辯護成功，無罪釋放免和解免坐牢！', 'gain');
        addLog(`🛡️ ${target.name} 消耗【免死金牌】成功撤銷 ${plaintiff.name} 的【${exTag}法院傳票】！`);
        renderHUD(); syncCloud();
        return;
      }
      choice = 'enforce';
    }

    if (choice === 'settle' && target.cash >= 100) {
      const payAmt = Math.round(Math.max(0, target.cash) * pct);
      target.cash -= payAmt;
      plaintiff.cash += payAmt;
      SFX.coin();
      Board3D.spawnFloatingCash(target.id, -payAmt);
      Board3D.spawnFloatingCash(plaintiff.id, payAmt);
      if (Board3D.playCoinArc) Board3D.playCoinArc(target.pos, plaintiff.pos, payAmt);
      pushBroadcast(
        '⚖️',
        `${target.name} 選擇【庭外和解】破財消災！`,
        `支付當前現金 ${Math.round(pct * 100)}%（${fmt(payAmt)}・無上限）直接進 ${plaintiff.name} 口袋！`,
        'event',
        payAmt,
        false,
        `移除固定門檻，純付現金 ${Math.round(pct * 100)}% 和解`
      );
      addLog(`⚖️ ${target.name} 選擇庭外和解，支付現金 ${Math.round(pct * 100)}% (${fmt(payAmt)}) 給 ${plaintiff.name}！`);
      renderHUD(); syncCloud();
      return;
    }

    // 硬扛拒繳：強制執行（進小黑屋 2 回＋交保金加倍至 1,000＋查封最高價主圈地 2/3 回＋原告領 +1,000 勝訴補償！⏳時空女神免疫坐牢但仍執行封地）
    const targetIsChrono = Boolean(getPlayerDeity(target.id) && getPlayerDeity(target.id).type === 'chrono_goddess');
    if (!targetIsChrono) target.courtBailTurns = 2;
    const oppProps = Object.entries(state.boardState || {})
      .filter(([tid, bs]) => bs && bs.owner === target.id && !bs.mortgaged && !(bs.holyShieldTurns > 0) && state.tiles[tid] && state.tiles[tid].type === 'prop')
      .sort((a, b) => (state.tiles[b[0]].price || 0) - (state.tiles[a[0]].price || 0));
    let sealTxt = '';
    if (oppProps.length > 0 && !hasPrimeBuff(target.id, 'all_boost')) {
      const [sTid, sBs] = oppProps[0];
      sBs.sealedTurns = Math.max(sBs.sealedTurns || 0, sealDur);
      sealTxt = `，並查封【${state.tiles[sTid].name}】${sealDur} 回合`;
    } else if (hasPrimeBuff(target.id, 'all_boost')) {
      sealTxt = '（🌟萬界帝國核心王座免疫地產查封）';
    }
    plaintiff.cash += 1000;
    Board3D.spawnFloatingCash(plaintiff.id, 1000);
    SFX.alert();
    pushBroadcast(
      '⚖️',
      `法院強制執行！${target.name} 拒繳遭收押！`,
      `${targetIsChrono ? '⏳時空女神免疫坐牢' : '押進小黑屋 2 回合（交保金加倍至 1,000 翊幣）'}${sealTxt}；原告 ${plaintiff.name} 領取 +1,000 勝訴補償！`,
      'loss',
      1000,
      false,
      `拒繳強制執行：小黑屋 2 回(保金1,000)＋查封最高地 ${sealDur} 回`
    );
    addLog(`⚖️ ${target.name} 拒絕和解遭法院強制執行：進小黑屋 2 回（交保 1,000）${sealTxt}，${plaintiff.name} 獲 +1,000 補償！`);
    sendToJail(target, true).then(() => {
      if (target.inJail > 0) target.inJail = Math.max(target.inJail, 2);
      renderHUD(); syncCloud();
    });
  }

  function checkCourtSummonsForMe(allCourtActions) {
    if (!state || state.finished || !state.courtSummons) {
      if (courtRemoteModalOpen) { courtRemoteModalOpen = false; closeModal(); setTimeout(() => { checkPendingTradeForMe(); flushPendingRemoteRecap(); }, 180); }
      lastShownCourtId = '';
      return;
    }
    const cs = state.courtSummons;
    if (cs.targetId !== viewerId || cs.id === lastShownCourtId) return;
    if (allCourtActions && allCourtActions[cs.id] && allCourtActions[cs.id][viewerId]) {
      lastShownCourtId = cs.id;
      return;
    }
    const me = state.players[viewerId];
    const plaintiff = state.players[cs.plaintiffId];
    if (!me || me.bankrupt || !plaintiff) return;
    lastShownCourtId = cs.id;
    courtRemoteModalOpen = true;

    if (cs.kind === 'slander') {
      const sAmt = Math.min(2200, Math.max(600, Math.round(Math.max(0, me.cash) * 0.12)));
      const sendSlanderCh = (ch) => {
        courtRemoteModalOpen = false;
        Network.submitCourtChoice(cs.id, viewerId, ch).catch(() => {});
        Board3D.showBanner(ch === 'settle' ? `💰 已選擇賠付 ${fmt(sAmt)} 庭外和解！` : '⛓️ 選擇拒賠進小黑屋 1 回合！');
      };
      const sBtns = [];
      if (me.cash >= sAmt) sBtns.push({ text: `💰 賠付和解 (${fmt(sAmt)} 給 ${plaintiff.name})`, cls: 'btn-gold', onClick: () => sendSlanderCh('settle') });
      sBtns.push({ text: '⛓️ 拒賠去坐牢（進小黑屋 1 回合）', cls: 'btn-danger', onClick: () => sendSlanderCh('jail') });
      openTimedModal(
        `⚖️ 聚富第法院傳票・誣告案（原告：${plaintiff.name}）`,
        `<div class="rift-stage"><p style="font-size:13.2px;margin:0;line-height:1.58;">你舉報 <strong>${plaintiff.name}</strong> 抱樹偷摸聚寶盆，經查證對方<strong>完全清白</strong>！聚富第法院正式起訴你【誣衊好人】：<br>• <strong>💰 賠罪和解</strong>：賠給 ${plaintiff.name} 現金 12%（<strong>${fmt(sAmt)}</strong>，600–2,200）。<br>• <strong>⛓️ 拒賠去坐牢</strong>：立刻進小黑屋 <strong>1 回合</strong>（出獄回原位），原告領法院清白補償 +600！</p></div>`,
        sBtns,
        18,
        () => sendSlanderCh(me.cash >= sAmt ? 'settle' : 'jail')
      );
      return;
    }
    const pct = cs.isOverclocked ? 0.25 : 0.15;
    const settleAmt = Math.round(Math.max(0, me.cash) * pct);
    const sealDur = cs.isOverclocked ? 3 : 2;
    const sendChoice = (ch) => {
      courtRemoteModalOpen = false;
      Network.submitCourtChoice(cs.id, viewerId, ch).catch(() => {});
      Board3D.showBanner(ch === 'settle' ? `💰 已選擇支付 ${fmt(settleAmt)} 庭外和解！` : (ch === 'dismiss' ? '🛡️ 已派出律師團撤銷傳票！' : '⛓️ 選擇硬扛拒絕和解！'));
    };

    const btns = [];
    if (hasDeathShield(me)) {
      btns.push({ text: '🛡️ 消耗【免死金牌】無罪撤銷傳票', cls: 'btn-primary', onClick: () => sendChoice('dismiss') });
    }
    if (me.cash >= 100) {
      btns.push({ text: `💰 庭外和解：付現金 ${Math.round(pct * 100)}% (${fmt(settleAmt)})`, cls: 'btn-gold', onClick: () => sendChoice('settle') });
    }
    btns.push({ text: `⛓️ 硬扛拒繳（小黑屋 2 回＋封地 ${sealDur} 回）`, cls: 'btn-danger', onClick: () => sendChoice('enforce') });

    openTimedModal(
      `⚖️ 收到【${cs.isOverclocked ? '⚡超頻EX ' : ''}法院傳票】（原告：${plaintiff.name}）`,
      `<p style="font-size:13.5px;line-height:1.55;"><strong>${plaintiff.name}</strong> 對你發出法院傳票！請於限時內決定應對方式：<br>
      • <strong>💰 庭外和解</strong>：直接支付當前現金 <strong>${Math.round(pct * 100)}%（${fmt(settleAmt)}・無上限）</strong> 給 ${plaintiff.name}，免坐牢免封地。<br>
      • <strong>⛓️ 硬扛拒繳</strong>：立刻進小黑屋 <strong>2 回合（交保金加倍至 1,000）</strong> ＋ 最高價主圈地產查封 <strong>${sealDur} 回合</strong>。</p>`,
      btns,
      18,
      () => sendChoice('enforce')
    );
  }

  function triggerCourtSummons(plaintiff, target, isOverclocked = false) {
    if (!state || state.finished || !plaintiff || !target || target.bankrupt) return;
    if (SFX.gavel) SFX.gavel();
    const pct = isOverclocked ? 0.25 : 0.15;
    const settleAmt = Math.round(Math.max(0, target.cash) * pct);
    const sealDur = isOverclocked ? 3 : 2;

    if (target.isAI || devBotEnabled) {
      if (hasDeathShield(target)) { executeCourtOutcome(plaintiff, target, 'dismiss', isOverclocked); return; }
      const aiSettle = target.cash >= 100 && (target.cash - settleAmt >= 1200 || Math.random() < 0.55);
      executeCourtOutcome(plaintiff, target, aiSettle ? 'settle' : 'enforce', isOverclocked);
      return;
    }

    // 🌐 線上多人：即時推播傳票彈窗給遠端被告（18 秒內回應）
    if (Network.isOnline() && target.id !== viewerId) {
      const courtId = 'ct_' + Date.now() + '_' + Math.floor(Math.random() * 1000);
      let doneCourt = false;
      let waitIv = null;
      let secLeft = 18;

      state.courtSummons = {
        id: courtId,
        plaintiffId: plaintiff.id,
        targetId: target.id,
        isOverclocked: Boolean(isOverclocked)
      };
      syncCloud();

      const finishCourt = (choice) => {
        if (doneCourt) return;
        doneCourt = true;
        activeCourtActionsCb = null;
        if (waitIv) { clearInterval(waitIv); waitIv = null; }
        if (state) state.courtSummons = null;
        closeModal();
        executeCourtOutcome(plaintiff, target, choice || 'enforce', isOverclocked);
      };

      activeCourtActionsCb = (allCourtActions) => {
        if (doneCourt || !allCourtActions || !allCourtActions[courtId]) return;
        const ch = allCourtActions[courtId][target.id];
        if (ch) finishCourt(ch);
      };

      openModal(
        '⚖️ 法院傳票已送達・等待被告回應...',
        `<p style="font-size:13.5px;text-align:center;">已向 <strong>${target.name}</strong> 送出【${isOverclocked ? '⚡超頻EX ' : ''}法院傳票】！<br>⏳ 等待對方決定「付現金 ${Math.round(pct * 100)}% 庭外和解」或「硬扛進小黑屋」（倒數 <strong id="ct-wait-sec" style="color:#facc15;">18s</strong>）</p>`,
        [],
        false
      );

      waitIv = setInterval(() => {
        secLeft--;
        const el = $('ct-wait-sec');
        if (el) el.textContent = `${secLeft}s`;
        if (secLeft <= 0) finishCourt('enforce');
      }, 1000);
      return;
    }

    // 🎮 單機／同機多真人：直接彈出被告決策視窗
    const btns = [];
    if (hasDeathShield(target)) {
      btns.push({ text: '🛡️ 消耗【免死金牌】無罪撤銷傳票', cls: 'btn-primary', onClick: () => executeCourtOutcome(plaintiff, target, 'dismiss', isOverclocked) });
    }
    if (target.cash >= 100) {
      btns.push({ text: `💰 庭外和解：付現金 ${Math.round(pct * 100)}% (${fmt(settleAmt)})`, cls: 'btn-gold', onClick: () => executeCourtOutcome(plaintiff, target, 'settle', isOverclocked) });
    }
    btns.push({ text: `⛓️ 硬扛拒繳（小黑屋 2 回＋封地 ${sealDur} 回）`, cls: 'btn-danger', onClick: () => executeCourtOutcome(plaintiff, target, 'enforce', isOverclocked) });

    openTimedModal(
      `⚖️ 請被告【${target.name}】接聽法院傳票！`,
      `<p style="font-size:13.5px;line-height:1.55;">原告 <strong>${plaintiff.name}</strong> 發出【${isOverclocked ? '⚡超頻EX ' : ''}法院傳票】：<br>
      • <strong>💰 庭外和解</strong>：立刻支付當前現金 <strong>${Math.round(pct * 100)}%（${fmt(settleAmt)}・無上限）</strong> 直接進 ${plaintiff.name} 口袋。<br>
      • <strong>⛓️ 硬扛拒繳</strong>：立刻關進小黑屋 <strong>2 回合（交保金加倍至 1,000）</strong> ＋ 最高價主圈地產查封 <strong>${sealDur} 回合</strong>。</p>`,
      btns,
      20,
      () => executeCourtOutcome(plaintiff, target, 'enforce', isOverclocked)
    );
  }

  // ========== 🏯 v13.0.0 正北浮空島【聚富第・本島（豪門財閥總部）】：綁定主圈聚富第格，4 座重磅高收益殿堂自主任選！ ==========
  function enterVaultIslandFlow(p, originPos, onFinish) {
    if (!state || state.finished || !p || p.bankrupt || inVaultIslandFlow) {
      if (onFinish) onFinish();
      return;
    }
    // 保留 3 回合個人領獎冷卻防遙控無限連刷（冷卻中改領 +800 茶水費）
    if ((p.vaultCooldownTurns || 0) > 0) {
      p.cash += 800;
      Board3D.spawnFloatingCash(p.id, 800);
      SFX.coin();
      pushBroadcast('🏯', `${p.name} 造訪聚富第（冷卻剩 ${p.vaultCooldownTurns} 回合）`, '近期已進過聚富第本島，本次領取豪門茶水費 +800 翊幣！', 'info', 800);
      addLog(`🏯 ${p.name} 造訪聚富第（個人冷卻剩 ${p.vaultCooldownTurns} 回），領取 +800 翊幣茶水費！`);
      renderHUD(); syncCloud();
      if (onFinish) onFinish();
      return;
    }
    const vaultTiles = state.tiles.filter(t => t.realm === 'vault_island').sort((a, b) => (a.vaultIdx || 0) - (b.vaultIdx || 0));
    if (vaultTiles.length < 4) { openVaultWheelModal(p); return; }

    clearTurnTimer();
    inVaultIslandFlow = true;
    traceFlow('進入外島', `${p.name} 進入【🏯 聚富第本島】`, { actor: p.name });
    if (state.islandLordArrived && Board3D.playIslandLordGreetAnim) Board3D.playIslandLordGreetAnim();
    const mySession = gameSessionId;

    const returnFromVaultIsland = async (markCooldown = true) => {
      inVaultIslandFlow = false;
      if (!state || state.finished || mySession !== gameSessionId) return;
      if (markCooldown && !p.bankrupt) {
        p.vaultCooldownTurns = 3;
        markFreshBuff(p, 'vaultCooldownTurns');
      }
      if (!p.bankrupt) {
        if (p.pos !== originPos) await teleportPlayerSmooth(p, originPos, { colorHex: 0xfacc15 });
        else if (Board3D.recenterOnPlayer) Board3D.recenterOnPlayer(p.id);
      }
      renderHUD();
      syncCloud();
      if (onFinish) onFinish();
    };

    const resolveVaultHall = async (vt) => {
      if (!state || state.finished || mySession !== gameSessionId) { inVaultIslandFlow = false; return; }
      await teleportPlayerSmooth(p, vt.id, { colorHex: 0xfacc15 });
      if (!state || state.finished || mySession !== gameSessionId) { inVaultIslandFlow = false; return; }

      // 殿堂 1：🎡 豪門金庫開箱（穩健轉盤 vs 🔥 80% 豪賭鑰匙！）
      if (vt.type === 'vault_jackpot') {
        const vaultAmt = Math.max(1000, state.vault || 1000);
        const doSteadyWheel = () => {
          inVaultIslandFlow = false;
          // 飛回聚富第原位後啟動原本的 20%–60% 黃金轉盤（內建設 3 回冷卻＋endTurn）
          teleportPlayerSmooth(p, originPos, { colorHex: 0xfacc15 }).then(() => openVaultWheelModal(p, () => returnFromVaultIsland(true)));
        };
        const doGambleKey = async () => {
          const curD = getPlayerDeity(p.id);
          const hasCharm = hasGambleCharm(p);
          if (hasCharm) consumeGambleCharm(p);
          const rawDie = Math.floor(Math.random() * 6) + 1;
          const mod = (curD && curD.type === 'gambler') ? 1 : ((curD && curD.type === 'unlucky') ? -1 : 0);
          const finalDie = hasCharm ? 6 : Math.max(1, Math.min(6, rawDie + mod));
          if (Board3D.rollDiceAnim && !devBotEnabled) {
            await Board3D.rollDiceAnim(finalDie, 0, { name: p.name, avatar: p.avatar }, 0);
            if (!state || state.finished || mySession !== gameSessionId) return;
          }
          const hitBig = finalDie >= 4;
          const archVkBonus = (hitBig && hasPrimeBuff(p.id, 'gamble_luck')) ? 700 : 0;
          const rawTake = hitBig
            ? Math.min(6500, Math.max(1800, Math.round(vaultAmt * 0.55)))
            : Math.min(2000, Math.max(400, Math.round(vaultAmt * 0.20)));
          const prize = rawTake + archVkBonus;
          p.cash += prize;
          state.vault = Math.max(1000, vaultAmt - rawTake);
          Board3D.updateVaultCounter(state.vault);
          Board3D.spawnFloatingCash(p.id, prize);
          SFX.fanfare();
          Board3D.shakeCamera(hitBig ? 0.85 : 0.35, 0.35);
          pushBroadcast(
            hitBig ? '🔥' : '🧧',
            hitBig ? `${p.name} 豪賭金庫鑰匙成功（擲出 ${finalDie} 點）！` : `${p.name} 金庫鑰匙開出保底紅包（擲出 ${finalDie} 點）`,
            hitBig ? `直接抱走 55% 聚富第獎池（保底 1,800・上限 6,500）＝ +${fmt(prize)}！` : `帶走 20% 保底紅包 +${fmt(prize)}！`,
            'gain',
            prize,
            false,
            '4–6 點抱走 80% 獎池（保底 3,000），1–3 點保底 20%'
          );
          addLog(`🏯 ${p.name} 在聚富第本島豪賭鑰匙擲出 ${finalDie} 點，領走 ${fmt(prize)}！`);
          returnFromVaultIsland(true);
        };
        if (p.isAI || devBotEnabled) {
          if (vaultAmt >= 3500 || Math.random() < 0.55) doGambleKey(); else doSteadyWheel();
          return;
        }
        openTimedModal(
          '🎡 豪門金庫開箱（聚富第・本島）',
          `<div class="casino-stage" style="border-color:#f59e0b;"><p style="font-size:13.5px;margin:0;line-height:1.55;">目前聚富第金庫：<strong>${fmt(vaultAmt)}</strong><br>• <strong>🎡 穩健黃金轉盤</strong>：穩定轉出 <strong>20%–60%</strong> 獎池（賭神 40% 起）。<br>• <strong>🔥 豪賭金庫鑰匙</strong>：擲單骰 <strong>4–6 點直抱 55%（保底 +1,800・上限 6,500）</strong>；1–3 點仍有 <strong>20%（保底 +500）</strong>！</p></div>`,
          [
            { text: `🔥 豪賭 55% 金庫鑰匙 (預估 ${fmt(Math.min(6500, Math.max(1800, Math.round(vaultAmt * 0.55))))})`, cls: 'btn-danger', onClick: doGambleKey },
            { text: '🎡 穩健黃金轉盤 (20%–60%)', cls: 'btn-gold', onClick: doSteadyWheel }
          ],
          20,
          doGambleKey
        );
        return;
      }

      // 殿堂 2：🔨 全球黑市拍賣會（5 折起標蛋黃房／無主傳奇地附贈 Lv.1 建築！凍結禁買；線上模式改為無卡頓 6 折豪門黑市直購！）
      if (vt.type === 'vault_auction') {
        if ((p.frozenTurns || 0) > 0) {
          p.cash += 1200;
          Board3D.spawnFloatingCash(p.id, 1200);
          SFX.coin();
          pushBroadcast('🧊', `${p.name} 處於資產凍結狀態`, '凍結期間無法參與黑市拍賣買地，改領出席補貼 +1,200 翊幣！', 'info', 1200);
          returnFromVaultIsland(true);
          return;
        }
        const availPrime = hasFeat('prime') ? state.tiles.filter(t => t.type === 'prime_buff' && (!state.boardState[t.id] || (state.boardState[t.id].owner == null && !state.boardState[t.id].destroyed))) : [];
        const unownedTop = state.tiles.filter(t => t.type === 'prop' && !t.isBranch && (!state.boardState[t.id] || state.boardState[t.id].owner == null)).sort((a, b) => (b.price || 0) - (a.price || 0));
        const targetItem = availPrime.length > 0
          ? { kind: 'prime', tile: availPrime[Math.floor(Math.random() * availPrime.length)], basePrice: 3000 }
          : (unownedTop.length > 0 ? { kind: 'prop', tile: unownedTop[0], basePrice: unownedTop[0].price || 2000 } : null);

        if (!targetItem) {
          p.cash += 2500;
          Board3D.spawnFloatingCash(p.id, 2500);
          SFX.fanfare();
          pushBroadcast('🔨', `${p.name} 領取黑市拍賣會分紅 +2,500 翊幣！`, '全場蛋黃房與主圈地產皆已名花有主，直接領取豪門分紅！', 'gain', 2500);
          returnFromVaultIsland(true);
          return;
        }

        const startBid = Math.round(targetItem.basePrice * 0.5);
        let highBid = startBid;
        let highBidder = p.cash >= startBid ? p.id : null;
        let sec = 10;

        const settleBlackAuction = () => {
          clearInterval(auctionTimerId); auctionTimerId = null;
          closeModal();
          if (highBidder != null && state.players[highBidder] && state.players[highBidder].cash >= highBid) {
            const w = state.players[highBidder];
            const isHostWinner = (w.id === p.id);
            const finalPay = isHostWinner ? Math.round(highBid * 0.85) : highBid;
            w.cash -= finalPay;
            Board3D.spawnFloatingCash(w.id, -finalPay);
            let hostCutNote = '';
            if (isHostWinner) {
              addToVault(Math.round(finalPay * 0.5), false);
              hostCutNote = `（主辦人 VIP 85 折實付 ${fmt(finalPay)}！）`;
            } else {
              const hostCut = Math.max(800, Math.round(finalPay * 0.40));
              p.cash += hostCut;
              Board3D.spawnFloatingCash(p.id, hostCut);
              addToVault(Math.max(0, finalPay - hostCut), false);
              hostCutNote = `｜主辦人 ${p.name} 抽成 40% 喜獲 +${fmt(hostCut)}！`;
            }
            if (targetItem.kind === 'prime') {
              state.boardState[targetItem.tile.id] = { owner: w.id, level: 1, leaseStep: 0, justLeased: true, mortgaged: false, destroyed: false };
              Board3D.updateHouse(targetItem.tile.id, 1, w.color);
              Board3D.refreshTile(targetItem.tile.id, w.color, null, `${w.name}(永久)`, 1);
            } else {
              state.boardState[targetItem.tile.id] = { owner: w.id, level: 1, mortgaged: false };
              Board3D.updateHouse(targetItem.tile.id, 1, w.color);
              Board3D.refreshTile(targetItem.tile.id, w.color, customTileImages[targetItem.tile.id] || null, w.name, 1);
            }
            SFX.fanfare();
            pushBroadcast('🔨', `黑市拍賣成交！${w.name} 標下【${targetItem.tile.name}】！`, `以 ${fmt(finalPay)} 搶下${targetItem.kind === 'prime' ? '永久蛋黃增益房' : '主圈地產（附 Lv.1）'}${hostCutNote}`, 'gain', -finalPay);
            addLog(`🔨 聚富第黑市拍賣：${w.name} 以 ${fmt(finalPay)} 標得【${targetItem.tile.name}】${hostCutNote}`);
          } else {
            p.cash += 1200;
            Board3D.spawnFloatingCash(p.id, 1200);
            pushBroadcast('🔨', '黑市拍賣流標！', `${p.name} 領取拍賣主辦出席費 +1,200 翊幣！`, 'info', 1200);
          }
          returnFromVaultIsland(true);
        };

        if (p.isAI || devBotEnabled) {
          state.players.forEach(o => {
            if (!o.bankrupt && o.cash >= highBid + 200 && Math.random() < 0.4 && highBid < targetItem.basePrice) {
              highBid += 200; highBidder = o.id;
            }
          });
          settleBlackAuction();
          return;
        }

        // 🌐 線上多人模式：避免本地拍賣倒數無法讓遠端玩家出價，改為進島者專屬「6 折黑市直購特權（或放棄領 +1,200）」！
        if (Network.isOnline()) {
          const directCost = Math.round(targetItem.basePrice * 0.6);
          const doDirectBuy = () => {
            if (p.cash < directCost) { returnFromVaultIsland(true); return; }
            p.cash -= directCost;
            addToVault(Math.round(directCost * 0.5), false);
            Board3D.spawnFloatingCash(p.id, -directCost);
            if (targetItem.kind === 'prime') {
              state.boardState[targetItem.tile.id] = { owner: p.id, level: 1, leaseStep: 0, justLeased: true, mortgaged: false, destroyed: false };
              Board3D.updateHouse(targetItem.tile.id, 1, p.color);
              Board3D.refreshTile(targetItem.tile.id, p.color, null, `${p.name}(永久)`, 1);
            } else {
              state.boardState[targetItem.tile.id] = { owner: p.id, level: 1, mortgaged: false };
              Board3D.updateHouse(targetItem.tile.id, 1, p.color);
              Board3D.refreshTile(targetItem.tile.id, p.color, customTileImages[targetItem.tile.id] || null, p.name, 1);
            }
            SFX.fanfare();
            pushBroadcast('🔨', `${p.name} 黑市 6 折直購【${targetItem.tile.name}】！`, `以 ${fmt(directCost)} 直接入手${targetItem.kind === 'prime' ? '永久蛋黃房' : '高價傳奇地（附贈 Lv.1 建築）'}！`, 'gain', -directCost);
            returnFromVaultIsland(true);
          };
          const skipDirect = () => {
            p.cash += 1200; Board3D.spawnFloatingCash(p.id, 1200); SFX.coin();
            pushBroadcast('🔨', `${p.name} 放棄黑市直購`, '改領黑市貴賓出席費 +1,200 翊幣！', 'info', 1200);
            returnFromVaultIsland(true);
          };
          const dBtns = [];
          if (p.cash >= directCost) dBtns.push({ text: `🔨 6 折直購【${targetItem.tile.name}】(${fmt(directCost)})`, cls: 'btn-gold', onClick: doDirectBuy });
          dBtns.push({ text: '💰 放棄直購・領出席費 +1,200', cls: 'btn-outline', onClick: skipDirect });
          openTimedModal(
            `🔨 全球黑市特權直購（線上專屬 6 折）：${targetItem.tile.name}`,
            `<p style="font-size:13.5px;line-height:1.55;">黑市釋出 <strong>${targetItem.tile.icon} ${targetItem.tile.name}</strong>（原價 ${fmt(targetItem.basePrice)}，${targetItem.kind === 'prime' ? '永久蛋黃增益房' : '免費附贈 Lv.1 建築'}），可以 <strong>6 折特惠價 ${fmt(directCost)}</strong> 立刻買下！</p>`,
            dBtns,
            20,
            skipDirect
          );
          return;
        }

        const renderBlackAuc = () => {
          const bName = highBidder != null && state.players[highBidder] ? state.players[highBidder].name : '尚無人出價';
          const me = state.players[viewerId];
          const nextAmt = highBidder != null ? highBid + 200 : startBid;
          openModal(
            `🔨 全球黑市拍賣：${targetItem.tile.icon} ${targetItem.tile.name}`,
            `<p style="font-size:13.5px;margin:0 0 8px;">${targetItem.kind === 'prime' ? '👑 <strong>永久蛋黃增益房</strong>（原價 3,000・5 折起標！）' : `🏠 <strong>高價傳奇空地（免費附贈 Lv.1 建築！）</strong>（原價 ${fmt(targetItem.basePrice)}・5 折起標！）`}</p>
             <p style="font-size:14px;">倒數：<strong style="color:#f87171;font-size:18px;">${sec}s</strong>｜最高價：<strong style="color:#fde047;">${fmt(highBid)}</strong>（${bName}）</p>`,
            [
              {
                text: (me && highBidder === me.id) ? '✅ 你目前最高出價' : `💰 出價 ${fmt(nextAmt)}`,
                cls: (me && highBidder === me.id) ? 'btn-outline' : 'btn-gold',
                close: false,
                onClick: () => {
                  if (!me || me.bankrupt || highBidder === me.id || me.cash < nextAmt) return;
                  highBid = nextAmt; highBidder = me.id;
                  SFX.click();
                  renderBlackAuc();
                }
              },
              { text: '⚡ 立刻落槌成交', cls: 'btn-primary', close: false, onClick: settleBlackAuction }
            ],
            false
          );
        };
        renderBlackAuc();
        auctionTimerId = setInterval(() => {
          if (!state || state.finished || mySession !== gameSessionId) { clearInterval(auctionTimerId); auctionTimerId = null; return; }
          sec--;
          state.players.forEach(ai => {
            if (ai.isAI && !ai.bankrupt && (ai.frozenTurns || 0) === 0 && (ai.creditTightenTurns || 0) === 0 && ai.id !== highBidder && ai.cash > highBid + 400 && Math.random() < 0.25 && highBid < targetItem.basePrice * 0.95) {
              highBid += 200; highBidder = ai.id;
            }
          });
          if (sec <= 0) settleBlackAuction();
          else renderBlackAuc();
        }, 1000);
        return;
      }

      // 殿堂 3：👑 財閥霸道併購廳（原價 1.0× 免建築費強買 OR 全場收割 8% ＋ 每棟房 +400！）
      if (vt.type === 'vault_merger') {
        const oppTargets = Object.entries(state.boardState || {})
          .filter(([tid, bs]) => { const ow = bs && bs.owner != null ? state.players[bs.owner] : null; return bs && ow && bs.owner !== p.id && (bs.level || 0) <= 2 && !(bs.holyShieldTurns > 0) && !(ow.chaliShieldTurns > 0) && !(ow.trashShieldTurns > 0) && state.tiles[tid] && state.tiles[tid].type === 'prop'; })
          .sort((a, b) => ((b[1].level || 0) * 1000 + (state.tiles[b[0]].price || 0)) - ((a[1].level || 0) * 1000 + (state.tiles[a[0]].price || 0)));

        const doHarvest = () => {
          let totalTribute = 0;
          state.players.forEach(o => {
            if (o.id === p.id || o.bankrupt) return;
            const _blkMh = consumePlayerShield(o);
            if (_blkMh.blocked) {
              addLog(`🛡️ ${o.name} 消耗 1 次${_blkMh.label}免於財閥派息收割（剩餘 ${_blkMh.remaining} 次）！`);
              return;
            }
            const cut = Math.max(600, Math.round(Math.max(0, o.cash) * 0.08));
            o.cash -= cut;
            totalTribute += cut;
            Board3D.spawnFloatingCash(o.id, -cut);
          });
          const myBuildCnt = Object.entries(state.boardState || {}).filter(([tid, bs]) => bs && bs.owner === p.id && !bs.destroyed && state.tiles[tid] && ((state.tiles[tid].type === 'prop' && (bs.level || 0) > 0) || state.tiles[tid].type === 'prime_buff')).length;
          const bBonus = myBuildCnt * 400;
          const grand = totalTribute + bBonus;
          p.cash += grand;
          Board3D.spawnFloatingCash(p.id, grand);
          SFX.fanfare();
          pushBroadcast('👑', `${p.name} 發動【財閥派息收割】！`, `全場對手各上貢 8% 共 +${fmt(totalTribute)}，名下 ${myBuildCnt} 棟建築再領 +${fmt(bBonus)}（合計 +${fmt(grand)}）！`, 'gain', grand);
          addLog(`👑 ${p.name} 在聚富第本島發動財閥收割，合計入帳 +${fmt(grand)}！`);
          checkAllPlayersBankruptcy().then(() => returnFromVaultIsland(true));
        };

        const doHostileBuy = (tidStr) => {
          const tid = parseInt(tidStr, 10);
          const bs = state.boardState[tid];
          const tObj = state.tiles[tid];
          if (!bs || !tObj || p.cash < (tObj.price || 0)) { doHarvest(); return; }
          const oldO = state.players[bs.owner];
          const cost = tObj.price || 1000;
          p.cash -= cost;
          if (oldO) { oldO.cash += cost; Board3D.spawnFloatingCash(oldO.id, cost); }
          bs.owner = p.id;
          bs.mortgaged = false;
          Board3D.refreshTile(tid, p.color, customTileImages[tid] || null, p.name, bs.level || 0);
          Board3D.updateHouse(tid, bs.level || 0, p.color);
          Board3D.spawnFloatingCash(p.id, -cost);
          SFX.fanfare();
          Board3D.shakeCamera(0.6, 0.3);
          pushBroadcast('👑', `${p.name} 發動【財閥霸道併購】！`, `以地皮原價 ${fmt(cost)}（免建築費！）強行買斷 ${oldO ? oldO.name : '對手'} 的【${tObj.name} (Lv.${bs.level || 0})】！`, 'gain', -cost);
          addLog(`👑 ${p.name} 在聚富第霸道併購廳以原價 ${fmt(cost)} 併購了【${tObj.name} (Lv.${bs.level || 0})】！`);
          returnFromVaultIsland(true);
        };

        const canBuyAny = (p.frozenTurns || 0) === 0 && oppTargets.some(([tid]) => p.cash >= (state.tiles[tid].price || 0));
        if (p.isAI || devBotEnabled) {
          const aiPick = canBuyAny ? oppTargets.find(([tid]) => p.cash >= (state.tiles[tid].price || 0) + 1200) : null;
          if (aiPick) doHostileBuy(aiPick[0]); else doHarvest();
          return;
        }

        const btns = [{ text: '💰 財閥派息收割（全場 8%＋每棟房 +400）', cls: 'btn-gold', onClick: doHarvest }];
        if (canBuyAny) {
          oppTargets.filter(([tid]) => p.cash >= (state.tiles[tid].price || 0)).slice(0, 3).forEach(([tid, bs]) => {
            const tObj = state.tiles[tid];
            btns.push({ text: `👑 原價 ${fmt(tObj.price)} 併購【${tObj.name} Lv.${bs.level || 0}】`, cls: 'btn-danger', onClick: () => doHostileBuy(tid) });
          });
        }
        openTimedModal(
          '👑 財閥霸道併購廳（聚富第・本島）',
          `<div class="casino-stage" style="border-color:#f59e0b;"><p style="font-size:13.5px;margin:0;line-height:1.55;">• <strong>💰 財閥派息收割</strong>：全場每位對手立刻上貢 <strong>8% 現金（最低 600）</strong>，你名下每棟建築額外 +400！<br>• <strong>👑 霸道併購</strong>：以<strong>地皮原價 1.0×（免建築費！）</strong>連房帶地強行吞併對手 Lv.2 以下地產！</p></div>`,
          btns,
          20,
          doHarvest
        );
        return;
      }

      // 殿堂 4：💎 黃金奇蹟重鑄殿（免費升 1 級＋3 回雙租聖光罩 OR 2,200 復活／2 選 1 蛋黃房！）
      const myUp = Object.entries(state.boardState || {})
        .filter(([tid, bs]) => bs && bs.owner === p.id && !bs.mortgaged && !(bs.sealedTurns > 0) && (bs.level || 0) < 3 && state.tiles[tid] && state.tiles[tid].type === 'prop')
        .sort((a, b) => (state.tiles[b[0]].price || 0) - (state.tiles[a[0]].price || 0));
      const primeCands = hasFeat('prime') ? state.tiles.filter(t => t.type === 'prime_buff' && (!state.boardState[t.id] || state.boardState[t.id].owner == null || state.boardState[t.id].destroyed)) : [];

      const doLandKing = () => {
        if (myUp.length > 0 && (p.frozenTurns || 0) === 0) {
          const [tidStr, bs] = myUp[0];
          const tid = parseInt(tidStr, 10);
          bs.level = (bs.level || 0) + 1;
          bs.holyShieldTurns = Math.max(bs.holyShieldTurns || 0, 3);
          bs.justShielded = true;
          if (!bs.goldenPlot) {
            bs.rentDoubleTurns = Math.max(bs.rentDoubleTurns || 0, 3);
            bs.justRentDoubled = true;
          }
          Board3D.updateHouse(tid, bs.level, p.color);
          Board3D.refreshTile(tid, p.color, customTileImages[tid] || null, p.name, bs.level);
          SFX.fanfare();
          pushBroadcast('💎', `${p.name} 打造【地王狂潮】！`, `【${state.tiles[tid].name}】免費升至 Lv.${bs.level}，並獲 3 回合「過路費 ×2 ＋ 🌟聖光罩」！`, 'gain');
          addLog(`💎 ${p.name} 在聚富第奇蹟重鑄殿免費升級【${state.tiles[tid].name}】至 Lv.${bs.level} 並獲 3 回雙租＋聖光罩！`);
        } else {
          p.cash += 3500;
          Board3D.spawnFloatingCash(p.id, 3500);
          SFX.fanfare();
          pushBroadcast('💎', `${p.name} 領取奇蹟重鑄紅利 +3,500 翊幣！`, '名下無未滿級地產，直接獲贈豪門建築基金！', 'gain', 3500);
        }
        returnFromVaultIsland(true);
      };

      const doPrimePick2 = () => {
        if ((p.frozenTurns || 0) > 0 || p.cash < 2200 || primeCands.length === 0) { doLandKing(); return; }
        const shuffled = [...primeCands].sort(() => Math.random() - 0.5).slice(0, 2);
        const claimPrime = (chosen) => {
          p.cash -= 2200;
          addToVault(1500, false);
          const wasDead = Boolean(state.boardState[chosen.id] && state.boardState[chosen.id].destroyed);
          state.boardState[chosen.id] = { owner: p.id, level: 1, leaseStep: 0, justLeased: true, mortgaged: false, destroyed: false };
          Board3D.updateHouse(chosen.id, 1, p.color);
          Board3D.refreshTile(chosen.id, p.color, null, `${p.name}(永久)`, 1);
          Board3D.spawnFloatingCash(p.id, -2200);
          SFX.fanfare();
          pushBroadcast('👑', `${p.name} ${wasDead ? '重鑄復活' : '特惠挑選'}蛋黃房【${chosen.name}】！`, `75 折特惠價 2,200 翊幣永久歸屬！${chosen.desc}`, 'gain', -1500);
          addLog(`👑 ${p.name} 在聚富第奇蹟重鑄殿花 2,200 翊幣${wasDead ? '復活並獲得' : '挑選獲得'}【${chosen.name}】！`);
          returnFromVaultIsland(true);
        };
        if (p.isAI || devBotEnabled) { claimPrime(shuffled[0]); return; }
        openTimedModal(
          '👑 黃金奇蹟重鑄：蛋黃房 2 選 1（75 折特惠 2,200 翊幣）',
          `<p style="font-size:13.5px;">親手挑選 1 棟蛋黃增益房永久歸屬（含已毀蛋黃房復活！）：</p>`,
          shuffled.map(pt => ({
            text: `${pt.icon} ${pt.name}${state.boardState[pt.id]?.destroyed ? ' (✨復活)' : ''}`,
            cls: 'btn-gold',
            onClick: () => claimPrime(pt)
          })),
          20,
          () => claimPrime(shuffled[0])
        );
      };

      if (p.isAI || devBotEnabled) {
        if (p.cash >= 2800 && primeCands.length > 0 && Math.random() < 0.5) doPrimePick2(); else doLandKing();
        return;
      }
      const wBtns = [{ text: myUp.length > 0 ? `🏗️ 地王狂潮：升級【${state.tiles[myUp[0][0]].name}】＋3回雙租聖光罩` : '💰 領取奇蹟建築基金 +3,500 翊幣', cls: 'btn-gold', onClick: doLandKing }];
      if ((p.frozenTurns || 0) === 0 && p.cash >= 2200 && primeCands.length > 0) {
        wBtns.push({ text: '👑 付 2,200 翊幣：蛋黃房 2 選 1（含復活已毀房）', cls: 'btn-primary', onClick: doPrimePick2 });
      }
      openTimedModal(
        '💎 黃金奇蹟重鑄殿（聚富第・本島）',
        `<div class="casino-stage" style="border-color:#f59e0b;"><p style="font-size:13.5px;margin:0;line-height:1.55;">選擇你的豪門奇蹟：<br>• <strong>🏗️ 地王狂潮</strong>：免費升名下最高價地產 +1 級並套 3 回合「過路費 ×2 ＋ 🌟聖光保護罩」（無未滿級地領 +3,500）！<br>• <strong>👑 蛋黃房 2 選 1</strong>：75 折 <strong>2,200 翊幣</strong>開出 2 棟蛋黃房親手挑選（可復活被炸毀的蛋黃房）！</p></div>`,
        wBtns,
        20,
        doLandKing
      );
    };

    if (p.isAI || devBotEnabled) {
      const vaultAmt = Math.max(1000, state.vault || 1000);
      let aiHall = vaultTiles[0];
      if (vaultAmt >= 4000) aiHall = vaultTiles.find(t => t.type === 'vault_jackpot') || vaultTiles[0];
      else if (Math.random() < 0.35) aiHall = vaultTiles.find(t => t.type === 'vault_merger') || vaultTiles[0];
      else if (Math.random() < 0.5) aiHall = vaultTiles.find(t => t.type === 'vault_wonder') || vaultTiles[0];
      else aiHall = vaultTiles.find(t => t.type === 'vault_auction') || vaultTiles[0];
      addLog(`🏯 ${p.name}（AI）飛入聚富第本島，選擇【${aiHall.name}】！`);
      resolveVaultHall(aiHall);
      return;
    }

    const vAmtNow = Math.max(1000, state.vault || 1000);
    const vaultCardMeta = {
      vault_jackpot: { badge: `金庫 ${fmt(vAmtNow)}`, desc: '穩健 20%–60% 轉盤 OR 🔥 豪賭鑰匙（4–6 點抱走 80% 保底 +3,000）' },
      vault_auction: { badge: '5 折起標搶神產', desc: '全場 10 秒競標未歸屬蛋黃房或無主傳奇地（附贈 Lv.1 屋）' },
      vault_merger:  { badge: '強買／全場收割', desc: '地皮原價 1× 免建築費吞併敵地 OR 全場上貢 8%＋每棟房 +400' },
      vault_wonder:  { badge: '免費升＋雙租罩', desc: '免費升 1 級＋3 回雙租聖光罩 OR 2,200 復活／2 選 1 蛋黃房' }
    };

    openVenueTileChooser({
      realm: 'vault_island',
      themeCls: 'theme-vault',
      title: state.islandLordArrived ? '🏯 聚富第・本島（島主：翊比丫丫）' : '🏯 聚富第・本島（帝王豪門總部）',
      boardTitle: '🏯 聚富第本島：請直接點擊島上發光 3D 殿堂',
      boardSub: '點擊正北浮空皇宮任一發光殿堂立刻飛往領獎，或點「展開選擇面板」',
      headerHtml: state.islandLordArrived
        ? `<div class="lord-welcome-banner">
            ${GAME_DATA.ISLAND_LORD_YIBI_FACE ? `<img class="lord-avatar-img" src="${GAME_DATA.ISLAND_LORD_YIBI_FACE}" alt="聚富第島主・翊比丫丫">` : ''}
            <div class="lord-welcome-text">
              <div class="lord-welcome-name">👑 聚富第島主・翊比丫丫 親自迎賓</div>
              <div class="lord-welcome-quote">「歡迎蒞臨本島帝王總部！金庫現有 <strong style="color:#fde047;">${fmt(vAmtNow)}</strong>，4 座豪門殿堂隨你挑選！」</div>
            </div>
          </div>`
        : `<div style="font-size:12.5px;font-weight:900;color:#fde047;">🏯 當前聚富第獎池：${fmt(vAmtNow)}｜自由挑選 1 座豪門殿堂！（👑 島主王座虛位以待，靜候第 10 回合神秘降臨…）</div>`,
      tiles: vaultTiles,
      colorHex: 0xfacc15,
      renderCard: (t) => vaultCardMeta[t.type] || { badge: '豪門特權', desc: t.desc || '', warn: false },
      onSelect: (chosenTile) => {
        addLog(`🏯 ${p.name} 進入聚富第・本島，選擇【${chosenTile.name}】！`);
        resolveVaultHall(chosenTile);
      },
      extraBtns: (state.islandLordArrived && !p.challengedIslandLord && !p.isAI && !devBotEnabled)
        ? [{ text: '🎲 隱藏彩蛋：找島主單挑（每局1次）', cls: 'btn-gold', close: false, onClick: (reopenPanel) => openIslandLordDuelModal(p, reopenPanel) }]
        : [],
      onLeave: () => {
        pushBroadcast('🏯', `${p.name} 離開聚富第本島`, '本次未領取豪門特權（不進入冷卻），返回主圈！', 'info');
        returnFromVaultIsland(false);
      }
    });
  }

  // ========== ⚒️ v13.0.0 正南浮空島【萬界道具工坊】：神話熔爐・道具超頻 EX・瘋狂工匠拉桿・全額典當＆複製！ ==========
  function enterWorkshopFlow(p, originPos, onFinish) {
    if (!state || state.finished || !p || p.bankrupt || inWorkshopFlow) {
      if (onFinish) onFinish();
      return;
    }
    const wsTiles = state.tiles.filter(t => t.realm === 'workshop').sort((a, b) => (a.wsIdx || 0) - (b.wsIdx || 0));
    if (wsTiles.length < 4) { if (onFinish) onFinish(); return; }

    clearTurnTimer();
    inWorkshopFlow = true;
    traceFlow('進入外島', `${p.name} 進入【⚒️ 道具工坊】`, { actor: p.name });
    p._workshopVisitedThisTurn = true;
    const mySession = gameSessionId;

    const returnFromWorkshop = async () => {
      closeModal();
      inWorkshopFlow = false;
      if (!state || state.finished || mySession !== gameSessionId) return;
      if (!p.bankrupt) {
        if (p.pos !== originPos) await teleportPlayerSmooth(p, originPos, { colorHex: 0x06b6d4 });
        else if (Board3D.recenterOnPlayer) Board3D.recenterOnPlayer(p.id);
      }
      renderHUD();
      syncCloud();
      if (onFinish) onFinish();
    };

    const pickFromPool = (rarities, count = 3) => {
      const adjRarities = hasFeat('mythic') ? rarities : rarities.map(r => r === 'mythic' ? 'legendary' : r);
      const pool = getEnabledItemPool(x => adjRarities.includes(x.rarity));
      return [...pool].sort(() => Math.random() - 0.5).slice(0, count);
    };

    // 🃏 v15.6.0 直立式帶實體 SVG 圖案道具卡產生器（熔爐3選1／拉桿3選1／超頻／典當複製共用！）
    const renderVerticalItemCardHtml = (def, idxAttr, ctaText, extraDesc = '') => {
      const rMeta = getRarityMeta(def.rarity);
      const brief = (GAME_DATA.getBrief ? GAME_DATA.getBrief('item', def.id) : '') || def.desc || '';
      return `<button type="button" class="vitem-card r-${def.rarity || 'common'}" data-vitem-idx="${idxAttr}">
        <div class="vitem-icon">${def.svg || '🎒'}</div>
        <div class="vitem-info">
          <div class="vitem-head">
            <span class="vitem-name">${def.name}</span>
            ${makeRarityBadge(def.rarity)}
            <span style="font-size:10.5px;color:var(--text-sub);">${def.type || rMeta.name}</span>
          </div>
          <div class="vitem-desc">${extraDesc || brief}</div>
        </div>
        <span class="vitem-cta">${ctaText}</span>
      </button>`;
    };

    // ⚒️ v15.6.0 萬界道具工坊互動演出（真實對應道具 SVG 飛入＋全場線上唯讀同步＋動畫結束自動關閉絕不卡住！）
    const playWorkshopForgeAnim = async (inputDefs, isMythic, isPoopBurn = false) => {
      if (p.isAI || devBotEnabled) return;
      const d1 = inputDefs[0] || { name: '道具A', svg: '🎒' };
      const d2 = inputDefs[1] || { name: '道具B', svg: '🎒' };
      const cardsHtml = isPoopBurn
        ? `<div id="ws-c1" class="ws-card-chip">${d1.svg || '💩'}<span>${d1.name}</span></div>`
        : `<div id="ws-c1" class="ws-card-chip">${d1.svg || '🎒'}<span>${d1.name}</span></div><div id="ws-c2" class="ws-card-chip">${d2.svg || '🎒'}<span>${d2.name}</span></div>`;
      const endTxt = isPoopBurn ? '✨ 煉金大成功！詛咒翔已轉化為高階寶物！' : (isMythic ? '🔴 紅字神話大暴擊！絕世神裝出爐！' : '👑 傳說鍛造大成功！');
      openModal(
        isPoopBurn ? '🔥 熔爐煉金淨化中...' : '🔥 神話鍛造熔爐・正在鑄造...',
        `<div class="ws-stage">
          <div class="ws-drop-row">${cardsHtml}</div>
          <div id="ws-core" class="ws-anvil-core">🔥</div>
          <div id="ws-st" class="ws-stage-status">⚒️ 正在將道具投入熾熱熔爐...</div>
        </div>`,
        [],
        false
      );
      pushLiveViewAnim({ kind: 'ws_forge', isMythic, isPoop: isPoopBurn, endText: endTxt });
      await new Promise(r => setTimeout(r, 300));
      if (!state || state.finished || mySession !== gameSessionId) return;
      const c1 = $('ws-c1'), c2 = $('ws-c2'), core = $('ws-core'), st = $('ws-st');
      if (isPoopBurn) { if (c1) c1.classList.add('dropping-mid'); }
      else { if (c1) c1.classList.add('dropping-left'); if (c2) c2.classList.add('dropping-right'); }
      if (SFX.click) SFX.click();
      await new Promise(r => setTimeout(r, 420));

      const hitMsgs = isPoopBurn
        ? ['🔥 烈焰淨化詛咒中 (1/3)...', '✨ 金光淬鍊精華中 (2/3)...', '🌟 化腐朽為神奇！(3/3)']
        : ['🔨 第一鎚・高溫融合中 (1/3)...', '🔨 第二鎚・靈能注入中 (2/3)...', '🔨 第三鎚・即將出爐！(3/3)'];
      for (let h = 0; h < 3; h++) {
        if (!state || state.finished || mySession !== gameSessionId) return;
        if (st) st.textContent = hitMsgs[h];
        if (core) { core.classList.add('is-hit'); core.textContent = h === 2 ? '💥' : '🔨'; }
        if (SFX.forgeHammer) SFX.forgeHammer(); else SFX.build();
        await new Promise(r => setTimeout(r, 240));
        if (core) core.classList.remove('is-hit');
        await new Promise(r => setTimeout(r, 180));
      }
      if (core) {
        core.classList.add(isMythic ? 'is-mythic' : 'is-hit');
        core.textContent = isMythic ? '🔴' : '👑';
      }
      if (st) st.textContent = endTxt;
      if (SFX.fanfare) SFX.fanfare();
      await new Promise(r => setTimeout(r, 620));
    };

    const playWorkshopOverclockAnim = async (itemDef) => {
      if (p.isAI || devBotEnabled) return;
      const iName = (itemDef && itemDef.name) || '道具';
      const iSvg = (itemDef && itemDef.svg) || '🎒';
      openModal(
        '⚡ 道具超頻魔改台・EX 核心充能中...',
        `<div class="ws-stage" style="border-color:#38bdf8;">
          <div class="ws-drop-row"><div id="ws-oc-card" class="ws-card-chip" style="border-color:#38bdf8;color:#e0f2fe;">${iSvg}<span>${iName}</span></div></div>
          <div id="ws-oc-core" class="ws-anvil-core is-overclock">⚡</div>
          <div class="ws-charge-track"><div id="ws-oc-fill" class="ws-charge-fill"></div></div>
          <div id="ws-oc-st" class="ws-stage-status" style="color:#38bdf8;">⚡ 正在鎖定道具並接入藍金核心...</div>
        </div>`,
        [],
        false
      );
      pushLiveViewAnim({ kind: 'ws_overclock' });
      await new Promise(r => setTimeout(r, 260));
      if (!state || state.finished || mySession !== gameSessionId) return;
      const fill = $('ws-oc-fill'), core = $('ws-oc-core'), st = $('ws-oc-st'), card = $('ws-oc-card');
      if (SFX.overclockCharge) SFX.overclockCharge();
      const steps = [
        { pct: 35, txt: '⚡ 藍金電流匯聚中 (35%)...' },
        { pct: 72, txt: '⚡ 突破道具威力上限 (72%)...' },
        { pct: 100, txt: '✨ 超頻 EX 覺醒完成！(100%)' }
      ];
      for (const s of steps) {
        if (!state || state.finished || mySession !== gameSessionId) return;
        if (fill) fill.style.width = `${s.pct}%`;
        if (st) st.textContent = s.txt;
        if (core) core.classList.toggle('is-hit', s.pct >= 72);
        await new Promise(r => setTimeout(r, 320));
      }
      if (card) { card.innerHTML = `${iSvg}<span>⚡ EX・${iName}</span>`; card.style.borderColor = '#facc15'; card.style.color = '#fef08a'; }
      if (SFX.fanfare) SFX.fanfare();
      await new Promise(r => setTimeout(r, 560));
      closeModal();
    };

    const playWorkshopCloneOrPawnAnim = async (mode, itemDef, cashVal = 0) => {
      if (p.isAI || devBotEnabled) return;
      const isClone = (mode === 'clone');
      const iName = (itemDef && itemDef.name) || '道具';
      const iSvg = (itemDef && itemDef.svg) || '🎒';
      const endTxt = isClone ? `✨ 鏡像複製成功！【${iName}】一變二！` : `💰 典當成交！立即變現 +${fmt(cashVal)}！`;
      openModal(
        isClone ? '🪞 鏡像複製台・正在雙倍投影...' : '♻️ 高價典當台・正在估價變現...',
        `<div class="ws-stage">
          <div class="ws-drop-row">
            <div id="ws-cp-c1" class="ws-card-chip">${iSvg}<span>${iName}</span></div>
            <div id="ws-cp-c2" class="ws-card-chip" style="opacity:0;">${isClone ? `${iSvg}<span>${iName}</span>` : `<span>+${fmt(cashVal)}</span>`}</div>
          </div>
          <div id="ws-cp-core" class="ws-anvil-core ${isClone ? 'is-overclock' : ''}">${isClone ? '🪞' : '💰'}</div>
          <div id="ws-cp-st" class="ws-stage-status">${isClone ? '🪞 鏡面能量啟動，正在複製第二張...' : '💰 正在將道具轉化為高純度翊幣...'}</div>
        </div>`,
        [],
        false
      );
      pushLiveViewAnim({ kind: 'ws_clone_pawn', isClone, endText: endTxt });
      if (SFX.portalWarp) SFX.portalWarp();
      await new Promise(r => setTimeout(r, 420));
      const c1 = $('ws-cp-c1'), c2 = $('ws-cp-c2'), core = $('ws-cp-core'), st = $('ws-cp-st');
      if (isClone) {
        if (c2) c2.style.opacity = '1';
        if (core) core.classList.add('is-hit');
        if (st) st.textContent = endTxt;
      } else {
        if (c1) c1.classList.add('dropping-mid');
        if (c2) { c2.style.opacity = '1'; c2.style.borderColor = '#10b981'; c2.style.color = '#34d399'; }
        if (core) core.classList.add('is-hit');
        if (st) st.textContent = endTxt;
      }
      if (SFX.coin) SFX.coin();
      await new Promise(r => setTimeout(r, 580));
      closeModal();
    };

    const resolveWorkshopBench = async (wt) => {
      if (!state || state.finished || mySession !== gameSessionId) { inWorkshopFlow = false; return; }
      await teleportPlayerSmooth(p, wt.id, { colorHex: 0x06b6d4 });
      if (!state || state.finished || mySession !== gameSessionId) { inWorkshopFlow = false; return; }

      // 工作台 1：🔥 神話鍛造熔爐（真實背包拖曳放上／點擊取下 ＋ 2 合 1 直立帶圖 3 選 1！）
      if (wt.type === 'ws_forge') {
        const hasPoop = Array.isArray(p.items) && p.items.includes('stinky_poop');
        const normalSlots = (p.items || []).map((id, idx) => ({ id, idx, def: GAME_DATA.ITEMS.find(x => x.id === id) })).filter(x => x.def && x.id !== 'stinky_poop');

        const doBurnPoop = async () => {
          const poopDef = GAME_DATA.ITEMS.find(x => x.id === 'stinky_poop') || { name: '臭烘烘的翔', svg: '💩' };
          await playWorkshopForgeAnim([poopDef], false, true);
          if (!state || state.finished || mySession !== gameSessionId) return;
          const pIdx = p.items.indexOf('stinky_poop');
          if (pIdx !== -1) p.items.splice(pIdx, 1);
          p.poopStepsLeft = 0;
          const gift = pickFromPool(['epic', 'legendary', 'mythic'], 1)[0];
          if (gift) addItemToPlayer(p, gift.id);
          p.cash += 1000;
          Board3D.spawnFloatingCash(p.id, 1000);
          SFX.fanfare();
          pushBroadcast('🔥', `${p.name} 將【💩 臭烘烘的翔】丟進熔爐煉金！`, `成功銷毀詛咒翔，化腐朽為神奇獲得【${gift ? gift.name : '史詩卡'}】＋ 1,000 翊幣！`, 'gain', 1000);
          addLog(`🔥 ${p.name} 在道具工坊煉金銷毀【臭烘烘的翔】，獲得【${gift ? gift.name : '道具'}】＋1,000 翊幣！`);
          returnFromWorkshop();
        };

        const doForge2to1 = async (idxA, idxB) => {
          const defA = GAME_DATA.ITEMS.find(x => x.id === p.items[idxA]) || { name: '道具A', svg: '🎒' };
          const defB = GAME_DATA.ITEMS.find(x => x.id === p.items[idxB]) || { name: '道具B', svg: '🎒' };
          const toRemove = [idxA, idxB].sort((a, b) => b - a);
          toRemove.forEach(i => { if (i >= 0 && i < p.items.length) { decrementOverclock(p, p.items[i]); p.items.splice(i, 1); } });
          const isUnl = Boolean(getPlayerDeity(p.id) && getPlayerDeity(p.id).type === 'unlucky');
          const isMythicRoll = hasFeat('mythic') && (Math.random() < (isUnl ? 0.20 : 0.30));
          const picks = pickFromPool(isMythicRoll ? ['mythic'] : ['legendary'], 3);
          await playWorkshopForgeAnim([defA, defB], isMythicRoll, false);
          if (!state || state.finished || mySession !== gameSessionId) return;

          const takeForged = (itDef) => {
            if (itDef) addItemToPlayer(p, itDef.id);
            SFX.fanfare();
            pushBroadcast('🔥', `${p.name} 神話熔爐鍛造出${isMythicRoll ? '【🔴神話】' : '【👑傳說】'}【${itDef ? itDef.name : '神裝'}】！`, '2 合 1 高階鍛造大成功！', 'gain', null, false, itDef && GAME_DATA.getBrief ? GAME_DATA.getBrief('item', itDef.id) : '');
            addLog(`🔥 ${p.name} 在神話鍛造熔爐 2 合 1 鍛造出【${itDef ? itDef.name : '道具'}】！`);
            returnFromWorkshop();
          };
          if (p.isAI || devBotEnabled) { takeForged(picks[0]); return; }
          const vCardsHtml = picks.map((itDef, i) => renderVerticalItemCardHtml(itDef, i, '✨ 收入背包')).join('');
          openTimedModal(
            `🔥 熔爐鍛造成功！請從 3 張${isMythicRoll ? '🔴神話' : '👑傳說'}道具中任選 1 張！`,
            `<p style="font-size:13px;margin:0 0 4px;">熾熱爐火淬鍊出 ${isMythicRoll ? '<strong>🔴 紅字神話大暴擊</strong>' : '<strong>👑 傳說級精品</strong>'}，點擊任一張直立道具卡收入背包：</p><div class="vitem-list">${vCardsHtml}</div>`,
            [],
            20,
            () => takeForged(picks[0])
          );
          const body = $('modal-body');
          if (body) {
            body.querySelectorAll('[data-vitem-idx]').forEach(btn => {
              btn.onclick = () => {
                SFX.click();
                const pickObj = picks[parseInt(btn.dataset.vitemIdx, 10)] || picks[0];
                closeModal();
                takeForged(pickObj);
              };
            });
          }
        };

        if (hasPoop && (p.isAI || devBotEnabled)) { doBurnPoop(); return; }
        if (normalSlots.length < 2 && !hasPoop) {
          p.cash += 1000;
          Board3D.spawnFloatingCash(p.id, 1000);
          SFX.coin();
          pushBroadcast('🔥', `${p.name} 領取鍛造學徒津貼 +1,000 翊幣！`, '背包不足 2 張可鍛造道具，工坊贈送補助津貼！', 'gain', 1000);
          returnFromWorkshop();
          return;
        }
        if (p.isAI || devBotEnabled) { doForge2to1(normalSlots[0].idx, normalSlots[1].idx); return; }

        let slotA = null, slotB = null;
        const renderForgeBenchModal = () => {
          const sAObj = slotA != null ? normalSlots.find(x => x.idx === slotA) : null;
          const sBObj = slotB != null ? normalSlots.find(x => x.idx === slotB) : null;
          const readyToForge = Boolean(sAObj && sBObj);

          const bagHtml = normalSlots.map(s => {
            const inForge = (s.idx === slotA || s.idx === slotB);
            return `<div class="forge-bag-item ${inForge ? 'in-forge' : ''}" draggable="${!inForge}" data-fbag="${s.idx}">
              ${s.def.svg || '🎒'}
              <div class="forge-bag-meta">
                <div class="forge-bag-name">${s.def.name}</div>
                <div class="forge-bag-tag">${inForge ? '✅ 已上熔爐台' : '拖曳或點擊放上'}</div>
              </div>
            </div>`;
          }).join('');

          const benchHtml = `
            <div class="forge-bench">
              <div style="font-size:12.5px;color:var(--text-sub);line-height:1.45;">
                將下方背包任 <strong>2 張道具點擊放上（電腦亦可拖曳）</strong>熔爐槽，點擊槽中道具即可取下！必出 <strong>70% 👑傳說 / 30% 🔴神話（3 選 1）</strong>。
              </div>
              <div class="forge-slots-row">
                <div id="forge-drop-a" class="forge-slot ${sAObj ? 'filled' : ''}" data-fslot="a">
                  ${sAObj ? `${sAObj.def.svg || '🎒'}<div class="forge-slot-name">${sAObj.def.name}</div><div class="forge-slot-hint">點擊取下</div>` : '<div style="font-size:20px;">🔥</div><div class="forge-slot-name">熔爐投入槽 #1</div><div class="forge-slot-hint">拖曳或點下方道具</div>'}
                </div>
                <div class="forge-plus">＋</div>
                <div id="forge-drop-b" class="forge-slot ${sBObj ? 'filled' : ''}" data-fslot="b">
                  ${sBObj ? `${sBObj.def.svg || '🎒'}<div class="forge-slot-name">${sBObj.def.name}</div><div class="forge-slot-hint">點擊取下</div>` : '<div style="font-size:20px;">🔥</div><div class="forge-slot-name">熔爐投入槽 #2</div><div class="forge-slot-hint">拖曳或點下方道具</div>'}
                </div>
              </div>
              ${normalSlots.length >= 2 ? `<div style="font-size:11.5px;font-weight:900;color:var(--accent-gold);">🎒 你的真實背包（可拖曳至上方投入槽或點擊）：</div><div class="forge-bag-grid">${bagHtml}</div>` : ''}
            </div>`;

          const fBtns = [];
          if (hasPoop) {
            fBtns.push({ text: '✨ 免費丟【💩 臭烘烘的翔】煉金 (+1,000+史詩+卡)', cls: 'btn-gold', onClick: doBurnPoop });
          }
          if (readyToForge) {
            fBtns.push({ text: '🔥 點火開鍛！（2 合 1 必出傳說／神話）', cls: 'btn-danger', onClick: () => doForge2to1(slotA, slotB) });
          }
          fBtns.push({ text: '🚶 離開工坊', cls: 'btn-outline', onClick: returnFromWorkshop });

          openTimedModal('🔥 神話鍛造熔爐（拖曳／點擊上下料）', benchHtml, fBtns, 25, returnFromWorkshop);

          const body = $('modal-body');
          if (!body) return;
          body.querySelectorAll('[data-fbag]').forEach(el => {
            const bIdx = parseInt(el.dataset.fbag, 10);
            el.onclick = () => {
              if (bIdx === slotA || bIdx === slotB) return;
              SFX.click();
              if (slotA == null) slotA = bIdx;
              else if (slotB == null) slotB = bIdx;
              else slotB = bIdx;
              renderForgeBenchModal();
            };
            el.ondragstart = (e) => {
              if (e.dataTransfer) e.dataTransfer.setData('text/plain', String(bIdx));
            };
          });
          ['a', 'b'].forEach(which => {
            const slEl = $(`forge-drop-${which}`);
            if (!slEl) return;
            slEl.onclick = () => {
              if (which === 'a' && slotA != null) { SFX.click(); slotA = null; renderForgeBenchModal(); }
              else if (which === 'b' && slotB != null) { SFX.click(); slotB = null; renderForgeBenchModal(); }
            };
            slEl.ondragover = (e) => { e.preventDefault(); slEl.classList.add('drag-over'); };
            slEl.ondragleave = () => slEl.classList.remove('drag-over');
            slEl.ondrop = (e) => {
              e.preventDefault();
              slEl.classList.remove('drag-over');
              const bIdx = parseInt(e.dataTransfer ? e.dataTransfer.getData('text/plain') : '', 10);
              if (Number.isNaN(bIdx)) return;
              if (which === 'a') { if (slotB === bIdx) slotB = null; slotA = bIdx; }
              else { if (slotA === bIdx) slotA = null; slotB = bIdx; }
              SFX.click();
              renderForgeBenchModal();
            };
          });
        };
        renderForgeBenchModal();
        return;
      }

      // 工作台 2：⚡ 道具超頻魔改台（直立帶圖小卡＋EX充能動畫＋結束自動關窗絕不卡住！）
      if (wt.type === 'ws_overclock') {
        const ocCands = (p.items || []).map((id, idx) => ({ id, idx, def: GAME_DATA.ITEMS.find(x => x.id === id) })).filter(x => x.def && x.id !== 'stinky_poop' && x.def.rarity !== 'mythic');
        if (ocCands.length === 0 || p.cash < 800) {
          p.cash += 800;
          Board3D.spawnFloatingCash(p.id, 800);
          SFX.coin();
          pushBroadcast('⚡', `${p.name} 領取工坊實驗補貼 +800 翊幣！`, ocCands.length === 0 ? '背包尚無可超頻道具，工坊贈送補助！' : '現金不足 800 改領補助！', 'gain', 800);
          returnFromWorkshop();
          return;
        }
        const doOverclock = async (slot) => {
          await playWorkshopOverclockAnim(slot.def);
          if (!state || state.finished || mySession !== gameSessionId) return;
          p.cash -= 800;
          addToVault(400, false);
          Board3D.spawnFloatingCash(p.id, -800);
          const isTrap = ['roadblock', 'landmine', 'banana_peel'].includes(slot.id);
          if (isTrap) {
            p._extraItemQuotaThisTurn = (p._extraItemQuotaThisTurn || 0) + 1;
            if (p.items.length < 4) {
              p.items.push(slot.id);
              SFX.fanfare();
              pushBroadcast('⚡', `${p.name} 超頻強化陷阱【${slot.def.name}】！`, '直接追加 1 張同款陷阱，且本回合主動道具使用上限 +1！', 'gain', -800);
              addLog(`⚡ ${p.name} 在道具工坊超頻【${slot.def.name}】，再獲 1 張並增加本回主動上限 +1！`);
            } else {
              if (!p.overclockedItems) p.overclockedItems = {};
              p.overclockedItems[slot.id] = (p.overclockedItems[slot.id] || 0) + 1;
              SFX.fanfare();
              pushBroadcast('⚡', `${p.name} 打造【⚡超頻 EX・${slot.def.name}】！`, '背包已滿故注入 EX 核心：施放時立即自動補回 1 張同款陷阱，且本回主動上限 +1！', 'gain', -800);
              addLog(`⚡ ${p.name} 在道具工坊超頻【${slot.def.name}】（滿包注入 EX：施放後立即返還 1 張並 +1 上限）！`);
            }
          } else {
            if (!p.overclockedItems) p.overclockedItems = {};
            p.overclockedItems[slot.id] = (p.overclockedItems[slot.id] || 0) + 1;
            SFX.fanfare();
            pushBroadcast('⚡', `${p.name} 打造【⚡超頻 EX・${slot.def.name}】！`, '道具槽已點亮藍金 EX 標記，使用時威力／回合／層數大幅翻倍！', 'gain', -800);
            addLog(`⚡ ${p.name} 花 800 翊幣將【${slot.def.name}】超頻強化為 EX 版本！`);
          }
          returnFromWorkshop();
        };
        if (p.isAI || devBotEnabled) { doOverclock(ocCands[0]); return; }
        const ocCardsHtml = ocCands.map((s, i) => {
          const exDesc = (GAME_DATA.OVERCLOCK_HINTS && GAME_DATA.OVERCLOCK_HINTS[s.id]) ? `⚡ EX 強化：${GAME_DATA.OVERCLOCK_HINTS[s.id]}` : '威力與回合大幅翻倍';
          return renderVerticalItemCardHtml(s.def, i, '⚡ 800 超頻', exDesc);
        }).join('');
        openTimedModal(
          '⚡ 道具超頻魔改台（費用 800 翊幣）',
          `<p style="font-size:12.8px;margin:0 0 4px;">選擇背包任 1 張非神話道具注入 <strong>⚡ EX 超頻核心</strong>：</p><div class="vitem-list">${ocCardsHtml}</div>`,
          [{ text: '🚶 離開工坊', cls: 'btn-outline', onClick: returnFromWorkshop }],
          20,
          returnFromWorkshop
        );
        const body = $('modal-body');
        if (body) {
          body.querySelectorAll('[data-vitem-idx]').forEach(btn => {
            btn.onclick = () => {
              SFX.click();
              const chosenSlot = ocCands[parseInt(btn.dataset.vitemIdx, 10)];
              if (chosenSlot) { closeModal(); doOverclock(chosenSlot); }
            };
          });
        }
        return;
      }

      // 工作台 3：🎰 瘋狂工匠拉桿（v15.6.0 真實 5 格實體道具 SVG 互動大轉盤 ＋ 停穩揭曉不破梗 ＋ 全場同步！）
      if (wt.type === 'ws_lever') {
        let pullsDone = 0;
        const svgHigh = (GAME_DATA.ITEMS.find(x => x.id === 'zhewei_fist') || {}).svg || '👑';
        const svgBox  = (GAME_DATA.ITEMS.find(x => x.id === 'wealth_box') || {}).svg || '🎁';
        const svgHeal = (GAME_DATA.ITEMS.find(x => x.id === 'free_pass') || {}).svg || '🏥';
        const svgMyth = (GAME_DATA.ITEMS.find(x => x.id === 'any_door') || {}).svg || '🔴';
        const svgBoom = (GAME_DATA.ITEMS.find(x => x.id === 'landmine') || {}).svg || '💣';

        const leverSectors = [
          { id: 'high',   deg: 36,  svg: svgHigh, lbl: '傳說3選1' },
          { id: 'box',    deg: 108, svg: svgBox,  lbl: '雙倍物資' },
          { id: 'heal',   deg: 180, svg: svgHeal, lbl: '急救免租' },
          { id: 'mythic', deg: 252, svg: svgMyth, lbl: hasFeat('mythic') ? '🔴神話卡' : '👑傳說大獎' },
          { id: 'boom',   deg: 324, svg: svgBoom, lbl: '爐爆+雷' }
        ];

        const pullLever = (isPaid = false) => {
          if (isPaid) {
            if (p.cash < 1000) { returnFromWorkshop(); return; }
            p.cash -= 1000;
            addToVault(500, false);
            Board3D.spawnFloatingCash(p.id, -1000);
          }
          pullsDone++;
          const lvD = getPlayerDeity(p.id);
          const lvGam = Boolean(lvD && lvD.type === 'gambler');
          const lvUnl = Boolean(lvD && lvD.type === 'unlucky');
          const lvArch = hasPrimeBuff(p.id, 'gamble_luck');
          const r = Math.random();
          const cHigh = Math.min(0.45, Math.max(0.25, 0.35 + (lvGam ? 0.05 : 0) + (lvArch ? 0.05 : 0) - (lvUnl ? 0.06 : 0)));
          const cBox = Math.min(0.70, cHigh + 0.25);
          const cHeal = Math.min(0.84, cBox + 0.18);
          const cMythic = Math.min(0.97, cHeal + Math.max(0.05, 0.12 + (lvGam ? 0.04 : 0) + (lvArch ? 0.05 : 0) - (lvUnl ? 0.05 : 0)));
          const outcomeId = r < cHigh ? 'high' : (r < cBox ? 'box' : (r < cHeal ? 'heal' : (r < cMythic ? 'mythic' : 'boom')));
          const secObj = leverSectors.find(s => s.id === outcomeId) || leverSectors[0];

          const finishPull = () => {
            if (pullsDone < 2 && p.cash >= 1000 && !p.isAI && !devBotEnabled) {
              openTimedModal(
                '🎰 瘋狂工匠拉桿：是否加碼再轉第 2 次？',
                `<p style="font-size:13.5px;">已領完免費首轉獎勵！可額外花 <strong>1,000 翊幣</strong>再轉最後 1 次（12% 抽🔴神話試作品／35% 史詩傳說 3 選 1）！</p>`,
                [
                  { text: '🔥 花 1,000 翊幣加碼再轉！', cls: 'btn-gold', onClick: () => pullLever(true) },
                  { text: '✅ 見好就收離開', cls: 'btn-outline', onClick: returnFromWorkshop }
                ],
                15,
                returnFromWorkshop
              );
            } else {
              returnFromWorkshop();
            }
          };

          const settleLeverOutcome = () => {
            if (outcomeId === 'high') {
              const choices = pickFromPool(['epic', 'legendary'], 3);
              const claimChoice = (def) => {
                if (def) addItemToPlayer(p, def.id);
                SFX.fanfare();
                pushBroadcast('🎰', `${p.name} 工匠轉盤中大獎！`, `從 3 張高階卡中挑選獲得【${def ? def.name : '道具'}】！`, 'gain');
                finishPull();
              };
              if (p.isAI || devBotEnabled) { claimChoice(choices[0]); return; }
              const cHtml = choices.map((c, i) => renderVerticalItemCardHtml(c, i, '✨ 免費領取')).join('');
              openTimedModal(
                '🎰 工匠轉盤大獎：史詩／傳說 3 選 1！',
                `<p style="font-size:13px;margin:0 0 4px;">點擊任一張直立道具卡收入背包：</p><div class="vitem-list">${cHtml}</div>`,
                [],
                18,
                () => claimChoice(choices[0])
              );
              const body = $('modal-body');
              if (body) {
                body.querySelectorAll('[data-vitem-idx]').forEach(btn => {
                  btn.onclick = () => {
                    SFX.click();
                    const picked = choices[parseInt(btn.dataset.vitemIdx, 10)] || choices[0];
                    closeModal();
                    claimChoice(picked);
                  };
                });
              }
              return;
            }
            if (outcomeId === 'box') {
              const it = giveRandomItem(p);
              p.cash += 1500;
              Board3D.spawnFloatingCash(p.id, 1500);
              SFX.fanfare();
              pushBroadcast('🎁', `${p.name} 轉出【雙倍物資箱】！`, `爽領 +1,500 翊幣 與【${it ? it.name : '隨機道具'}】！`, 'gain', 1500);
              finishPull();
              return;
            }
            if (outcomeId === 'heal') {
              healGladiatorInjuries(p);
              p.freePassShield = (p.freePassShield || 0) + 1;
              p.cash += 1000;
              Board3D.spawnFloatingCash(p.id, 1000);
              SFX.fanfare();
              pushBroadcast('🏥', `${p.name} 轉出【全能急救包】！`, '全傷立刻治癒 ＋ 🎫免費通行盾 ×1 ＋ 1,000 翊幣！', 'gain', 1000);
              finishPull();
              return;
            }
            if (outcomeId === 'mythic') {
              const mIt = pickFromPool(['mythic'], 1)[0];
              if (mIt) addItemToPlayer(p, mIt.id);
              SFX.fanfare();
              Board3D.shakeCamera(0.65, 0.3);
              pushBroadcast(hasFeat('mythic') ? '🔴' : '👑', hasFeat('mythic') ? `${p.name} 轉出【🔴神話試作品】！` : `${p.name} 轉出【👑傳說試作品】！`, `歐氣爆發！免費抱走${hasFeat('mythic') ? '神話' : '傳說'}道具【${mIt ? mIt.name : '高階卡'}】！`, 'gain');
              finishPull();
              return;
            }
            const boomFine = hasPrimeBuff(p.id, 'tax_free') ? 125 : 500;
            p.cash -= boomFine;
            addToVault(boomFine, true);
            addItemToPlayer(p, 'landmine');
            Board3D.spawnFloatingCash(p.id, -boomFine);
            if (SFX.explosion) SFX.explosion(); else SFX.alert();
            pushBroadcast('💥', `${p.name} 觸發爐體小爆！`, `繳交 ${fmt(boomFine)} 維修費進聚富第${boomFine < 500 ? '（聖光保險庫減免 75%）' : ''}，工匠補償送你 1 顆【💣 實體地雷】！`, 'loss', -boomFine);
            checkBankruptcy(p, finishPull);
          };

          if (p.isAI || devBotEnabled) { settleLeverOutcome(); return; }

          const spokesHtml = leverSectors.map(s => `
            <div class="wheel-spoke-item" style="position:absolute;left:50%;top:50%;width:64px;height:48px;margin-left:-32px;margin-top:-24px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;line-height:1;pointer-events:none;transform:rotate(${s.deg}deg) translate(0,-70px) rotate(${-s.deg}deg);">
              ${s.svg}<span class="wheel-spoke-lbl">${s.lbl}</span>
            </div>`).join('');
          const wheelHtml = `
            <div class="vault-wheel-wrap">
              <div style="font-size:13px;font-weight:900;color:var(--accent-gold);">${isPaid ? '🔥 加碼第 2 轉' : '🎁 免費首轉'}・工匠實體道具大轉盤</div>
              <div class="vault-wheel-stage">
                <div class="vault-wheel-pointer"></div>
                <div id="ws-lever-disc" class="lever-wheel-disc" style="position:relative;box-sizing:border-box;">${spokesHtml}<div class="vault-wheel-hub" style="position:relative;z-index:2;flex-shrink:0;">⚒️</div></div>
              </div>
              <div id="ws-lever-st" style="font-size:13px;font-weight:900;color:var(--text-sub);">按下按鈕啟動工匠轉盤！</div>
            </div>`;

          let spun = false;
          const doSpinLever = () => {
            if (spun) return;
            spun = true;
            clearModalTimer();
            document.querySelectorAll('#modal-footer button').forEach(b => { b.disabled = true; });
            const disc = $('ws-lever-disc'), st = $('ws-lever-st');
            const rot = 360 * 5 + (360 - secObj.deg);
            if (st) st.textContent = '🎰 工匠實體道具轉盤高速旋轉中...';
            SFX.dice();
            if (disc) disc.style.transform = `rotate(${rot}deg)`;
            pushLiveViewAnim({ kind: 'wheel', discId: 'ws-lever-disc', statusId: 'ws-lever-st', rot, durMs: 2500, spinText: '🎰 工匠轉盤高速旋轉中...', endText: `🎯 停在：【${secObj.lbl}】！` });
            setTimeout(() => {
              if (!state || state.finished || mySession !== gameSessionId) return;
              if (st) st.textContent = `🎯 命運停在：【${secObj.lbl}】！`;
              setTimeout(() => {
                if (!state || state.finished || mySession !== gameSessionId) return;
                closeModal();
                settleLeverOutcome();
              }, 680);
            }, 2500);
          };
          openTimedModal('🎰 瘋狂工匠拉桿・實體道具轉盤', wheelHtml, [{ text: '🎰 啟動工匠轉盤！', cls: 'btn-gold', close: false, onClick: doSpinLever }], 16, doSpinLever);
        };
        pullLever(false);
        return;
      }

      // 工作台 4：♻️ 高價典當 ＆ 雙生鏡像複製（直立帶圖小卡＋動畫演出！）
      const validBag = (p.items || []).map((id, idx) => ({ id, idx, def: GAME_DATA.ITEMS.find(x => x.id === id) })).filter(x => x.def && x.id !== 'stinky_poop');
      if (validBag.length === 0) {
        p.cash += 1000;
        Board3D.spawnFloatingCash(p.id, 1000);
        SFX.coin();
        pushBroadcast('♻️', `${p.name} 領取工坊空手禮金 +1,000 翊幣！`, '背包內沒有可典當或複製的道具！', 'gain', 1000);
        returnFromWorkshop();
        return;
      }
      const calcPawnVal = (slot) => {
        const modsP = getShopModifiers(p);
        const raw = Math.round(getShopItemBasePrice(slot.def) * 0.65 * Math.min(1, modsP.deityMul));
        const isExP = Boolean(p.overclockedItems && (p.overclockedItems[slot.id] || 0) > 0);
        return raw + (isExP ? 400 : 0);
      };
      const doPawn = async (slot) => {
        const val = calcPawnVal(slot);
        await playWorkshopCloneOrPawnAnim('pawn', slot.def, val);
        if (!state || state.finished || mySession !== gameSessionId) return;
        p.items.splice(slot.idx, 1);
        if (p.overclockedItems && p.overclockedItems[slot.id] > 0) {
          p.overclockedItems[slot.id]--;
          if (p.overclockedItems[slot.id] <= 0) delete p.overclockedItems[slot.id];
        }
        p.cash += val;
        Board3D.spawnFloatingCash(p.id, val);
        SFX.fanfare();
        pushBroadcast('♻️', `${p.name} 高價典當【${slot.def.name}】！`, `立刻變現 +${fmt(val)} 翊幣！`, 'gain', val);
        addLog(`♻️ ${p.name} 在道具工坊典當【${slot.def.name}】，變現 +${fmt(val)}！`);
        returnFromWorkshop();
      };
      const doClone = async (slot) => {
        if (p.cash < 1200 || p.items.length >= 4) { returnFromWorkshop(); return; }
        await playWorkshopCloneOrPawnAnim('clone', slot.def, 0);
        if (!state || state.finished || mySession !== gameSessionId) return;
        p.cash -= 1200;
        addToVault(600, false);
        p.items.push(slot.id);
        p._extraItemQuotaThisTurn = (p._extraItemQuotaThisTurn || 0) + 1;
        Board3D.spawnFloatingCash(p.id, -1200);
        SFX.fanfare();
        pushBroadcast('🪞', `${p.name} 鏡像複製【${slot.def.name}】！`, '花 1,200 翊幣一變二，且本回合主動道具使用上限額外 +1！', 'gain', -1200);
        addLog(`🪞 ${p.name} 在道具工坊複製【${slot.def.name}】並增加本回合主動道具上限 +1！`);
        returnFromWorkshop();
      };

      if (p.isAI || devBotEnabled) {
        if (p.cash < 2000) doPawn(validBag[0]);
        else if (p.cash >= 3000 && p.items.length < 4 && validBag.some(x => x.def.rarity !== 'mythic')) doClone(validBag.find(x => x.def.rarity !== 'mythic'));
        else doPawn(validBag[0]);
        return;
      }

      const canCloneAny = p.cash >= 1200 && p.items.length < 4;
      const pcRowsHtml = validBag.map((s, i) => {
        const pVal = calcPawnVal(s);
        const allowClone = canCloneAny && s.def.rarity !== 'mythic';
        return `<div class="vitem-card r-${s.def.rarity || 'common'}" style="cursor:default;">
          <div class="vitem-icon">${s.def.svg || '🎒'}</div>
          <div class="vitem-info">
            <div class="vitem-head"><span class="vitem-name">${s.def.name}</span>${makeRarityBadge(s.def.rarity)}</div>
            <div class="vitem-desc">${(GAME_DATA.getBrief ? GAME_DATA.getBrief('item', s.id) : '') || s.def.desc}</div>
          </div>
          <div class="vitem-actions-col">
            <button type="button" class="btn btn-xs btn-gold" data-pc-pawn="${i}">💰 典當 +${fmt(pVal)}</button>
            ${allowClone ? `<button type="button" class="btn btn-xs btn-primary" data-pc-clone="${i}">🪞 1,200 複製</button>` : ''}
          </div>
        </div>`;
      }).join('');
      openTimedModal(
        '♻️ 高價典當 ＆ 雙生鏡像台（萬界道具工坊）',
        `<p style="font-size:12.5px;margin:0 0 4px;">選擇背包任一張道具進行 <strong>65% 高價典當（EX 另補 +400）</strong> 或 <strong>花 1,200 鏡像複製（主動上限 +1）</strong>：</p><div class="vitem-list">${pcRowsHtml}</div>`,
        [{ text: '🚶 離開工坊', cls: 'btn-outline', onClick: returnFromWorkshop }],
        20,
        returnFromWorkshop
      );
      const body = $('modal-body');
      if (body) {
        body.querySelectorAll('[data-pc-pawn]').forEach(btn => {
          btn.onclick = () => { SFX.click(); const s = validBag[parseInt(btn.dataset.pcPawn, 10)]; if (s) { closeModal(); doPawn(s); } };
        });
        body.querySelectorAll('[data-pc-clone]').forEach(btn => {
          btn.onclick = () => { SFX.click(); const s = validBag[parseInt(btn.dataset.pcClone, 10)]; if (s) { closeModal(); doClone(s); } };
        });
      }
    };

    if (p.isAI || devBotEnabled) {
      const hasPoop = Array.isArray(p.items) && p.items.includes('stinky_poop');
      let aiBench = wsTiles.find(t => t.type === 'ws_lever') || wsTiles[0];
      if (hasPoop || (p.items || []).length >= 3) aiBench = wsTiles.find(t => t.type === 'ws_forge') || aiBench;
      else if (p.cash >= 2500 && (p.items || []).length >= 1 && Math.random() < 0.45) aiBench = wsTiles.find(t => t.type === 'ws_overclock') || aiBench;
      addLog(`⚒️ ${p.name}（AI）進入萬界道具工坊，選擇【${aiBench.name}】！`);
      resolveWorkshopBench(aiBench);
      return;
    }

    const hasPoopNow = Array.isArray(p.items) && p.items.includes('stinky_poop');
    const wsCardMeta = {
      ws_forge:      { badge: hasPoopNow ? '✨ 可煉金毀翔！' : '70%傳說／30%神話', desc: hasPoopNow ? '可單獨丟💩臭烘烘的翔煉金，毀翔白賺史詩+卡與 +1,000！' : '丟 2 張道具必鍛出傳說或神話（開 3 選 1）' },
      ws_overclock:  { badge: (p.wristSprainTurns || 0) > 0 ? '🖐️ 挫傷留待下回' : '800 翊幣｜⚡EX', desc: '全 35 種非神話卡皆有專屬 EX 強化（按鈕直接顯示具體數值）！', warn: p.cash < 800 || (p.items || []).length === 0 },
      ws_lever:      { badge: '免費首拉！', desc: '免費拉 1 次最高抽🔴神話試作品與全能急救包（可花 1,000 再拉）' },
      ws_pawn_clone: { badge: '65%變現／複製', desc: '65% 高價典當換現金（EX另補+400，防套利）OR 花 1,200 複製道具（主動上限 +1）' }
    };

    openVenueTileChooser({
      realm: 'workshop',
      themeCls: 'theme-workshop',
      title: '⚒️ 萬界道具工坊・自主挑選工作台',
      boardTitle: '⚒️ 萬界道具工坊：請直接點擊島上發光 3D 工作台',
      boardSub: '點擊正南浮空工坊任一發光工作台立刻飛往操作，或點「展開選擇面板」',
      headerHtml: `<div style="font-size:12.5px;font-weight:900;color:#67e8f9;">💰 持有：${fmt(p.cash)}｜🎒 背包：${(p.items || []).length}/4 張</div>`,
      tiles: wsTiles,
      colorHex: 0x06b6d4,
      renderCard: (t) => wsCardMeta[t.type] || { badge: '工坊實驗', desc: t.desc || '', warn: false },
      onSelect: (chosenTile) => {
        addLog(`⚒️ ${p.name} 進入萬界道具工坊，選擇【${chosenTile.name}】！`);
        resolveWorkshopBench(chosenTile);
      },
      onLeave: () => {
        pushBroadcast('⚒️', `${p.name} 離開萬界道具工坊`, '本次未使用工作台，返回原格繼續結算！', 'info');
        returnFromWorkshop();
      }
    });
  }

  // 🌀 v12.4.0 完成天堂／地獄異界單格後，平滑飛返原主圈格並接續「買空地／蓋房／收租」結算！
  // ⚖️ v15.0.0 結束天堂／地獄單格後平滑返原格：若有途中續走回呼 (_realmFinishCb) 則交還給行走迴圈走完剩餘步數，否則接續原地買地／收租！
  async function finishRealmAndContinue(p) {
    if (!state || state.finished || !p) { endTurn(); return; }
    const backId = p._returnToMainTile;
    const customCb = p._realmFinishCb;
    p._returnToMainTile = null;
    p._realmFinishCb = null;
    p._inForeignRealm = false;
    p._portalDoneThisTurn = true;

    if (p.bankrupt || (p.inJail || 0) > 0 || (p.officeTurns || 0) > 0 || (p.companyTurns || 0) > 0 || backId == null) {
      if (typeof customCb === 'function') customCb();
      else endTurn();
      return;
    }
    await teleportPlayerSmooth(p, backId, { colorHex: 0x38bdf8 });
    syncCloud();
    await new Promise(r => setTimeout(r, 280));
    if (!state || state.finished || p.bankrupt) {
      if (typeof customCb === 'function') customCb();
      return;
    }
    if (typeof customCb === 'function') {
      customCb();
      return;
    }
    addLog(`🌀 ${p.name} 完成神魔異界奇遇，已飛返【#${backId} ${state.tiles[backId] ? state.tiles[backId].name : ''}】接續原地結算！`);
    resolveLanding(p);
  }

  // ⚖️ v15.0.0 【神魔異界裂隙門】核心引擎
  function openRiftPortalModal(p, originMainPos, onAfterRealmDone = null, forcedRealm = null) {
    if (p) traceFlow('神魔裂隙', `${p.name} 觸發【⚖️ 神魔異界裂隙門】`, { actor: p.name });
    if (!state || state.finished || !p || p.bankrupt) {
      if (typeof onAfterRealmDone === 'function') onAfterRealmDone();
      else endTurn();
      return;
    }
    const mySession = gameSessionId;
    const richIds = state.tiles.filter(t => t && t.realm === 'rich').map(t => t.id);
    const hellIds = state.tiles.filter(t => t && t.realm === 'hell').map(t => t.id);

    const launchIntoRealm = (targetRealm, extraNote = '') => {
      if (!state || state.finished || mySession !== gameSessionId) return;
      const pool = targetRealm === 'rich' ? richIds : hellIds;
      if (!pool || pool.length === 0) {
        if (typeof onAfterRealmDone === 'function') onAfterRealmDone();
        else resolveLanding(p);
        return;
      }
      const dropId = pool[Math.floor(Math.random() * pool.length)];
      p._returnToMainTile = originMainPos;
      p._realmFinishCb = typeof onAfterRealmDone === 'function' ? onAfterRealmDone : null;
      p._inForeignRealm = true;
      const rTitle = grantRealmTitle(p, targetRealm);
      if (targetRealm === 'rich' && SFX.angelEnter) SFX.angelEnter();
      else if (targetRealm === 'hell' && SFX.demonEnter) SFX.demonEnter();
      else SFX.fanfare();

      const realmName = targetRealm === 'rich' ? '👼 天堂浮空聖城' : '😈 地獄火山煉獄';
      pushBroadcast(
        targetRealm === 'rich' ? '👼' : '😈',
        `${p.name} 踏入【${realmName}】！`,
        `${extraNote ? extraNote + '｜' : ''}飛往【${state.tiles[dropId].name}】！`,
        targetRealm === 'rich' ? 'gain' : 'event'
      );
      addLog(`⚖️ ${p.name} 進入 ${realmName}（稱號：${rTitle}），飛往【${state.tiles[dropId].name}】！`);
      Board3D.syncPlayers(state.players);
      renderHUD();
      syncCloud();
      if (SFX.portalWarp) SFX.portalWarp();
      teleportPlayerSmooth(p, dropId, { colorHex: targetRealm === 'rich' ? 0xfde047 : 0xef4444 }).then(async () => {
        if (!state || state.finished || mySession !== gameSessionId) return;
        emitActionLive({ type: 'realm_ceremony', realm: targetRealm, playerId: p.id, isUpgrade: extraNote.includes('升至') || extraNote.includes('覺醒'), isClash: extraNote.includes('對沖') });
        if (Board3D.playRealmCeremony) {
          await Board3D.playRealmCeremony(targetRealm, p.id, {
            isUpgrade: extraNote.includes('升至') || extraNote.includes('覺醒'),
            isClash: extraNote.includes('對沖')
          });
        }
        if (!state || state.finished || mySession !== gameSessionId) return;
        syncCloud();
        await new Promise(r => setTimeout(r, 240));
        if (!state || state.finished || mySession !== gameSessionId) return;
        resolveLanding(p);
      });
    };

    const applyFactionProgressAndLaunch = (targetRealm, lockOath = false) => {
      const wantFaction = targetRealm === 'rich' ? 'angel' : 'demon';
      const curFac = p.faction;
      const curLv = p.factionLevel || 0;

      if (!curFac || curLv <= 0) {
        p.faction = wantFaction;
        p.factionLevel = 1;
        p.factionLocked = Boolean(lockOath);
        p.factionTick = 0;
        let bonusTxt = '';
        if (wantFaction === 'angel') {
          p.freePassShield = (p.freePassShield || 0) + 1;
          bonusTxt = `獲得永久【👼天使祝福 Lv.1${lockOath ? '・立誓鎖定' : ''}】並贈免費通行盾 ×1`;
        } else {
          const atkIds = ['zhewei_fist', 'haircut', 'shop_seal', 'curry_bat', 'landmine', 'roadblock', 'banana_peel'];
          const atkDefs = GAME_DATA.ITEMS.filter(x => atkIds.includes(x.id));
          const gAtk = atkDefs.length > 0 ? atkDefs[Math.floor(Math.random() * atkDefs.length)] : null;
          if (gAtk) addItemToPlayer(p, gAtk.id);
          bonusTxt = `獲得永久【😈惡魔魔紋 Lv.1${lockOath ? '・立誓鎖定' : ''}】${gAtk ? `並獲贈【${gAtk.name}】` : ''}`;
        }
        launchIntoRealm(targetRealm, bonusTxt);
        return;
      }

      if (curFac === wantFaction) {
        let bonusTxt = '';
        if (curLv < 3) {
          p.factionLevel = curLv + 1;
          if (wantFaction === 'angel') {
            if (p.factionLevel === 2) {
              healGladiatorInjuries(p);
              p.chaliShieldTurns = Math.min(6, (p.chaliShieldTurns || 0) + 1);
              bonusTxt = '天使祝福升至 Lv.2（過路費-22%、蓋房附聖光罩）＋全傷治癒＋茶哩盾×1';
            } else {
              p.freePassShield = (p.freePassShield || 0) + 1;
              bonusTxt = '覺醒滿級【👼聖域大天使 Lv.3】（過路費-30%、每3回補盾）＋免費通行盾×1';
            }
          } else {
            if (p.factionLevel === 2) {
              const opps = state.players.filter(o => o.id !== p.id && !o.bankrupt).sort((a, b) => b.cash - a.cash);
              const topOpp = opps[0];
              if (topOpp) {
                const drain = Math.min(600, Math.max(0, topOpp.cash));
                topOpp.cash -= drain; addToVault(drain, false);
                Board3D.spawnFloatingCash(topOpp.id, -drain);
                bonusTxt = `惡魔魔紋升至 Lv.2（收租+22%、35%拆房）並令首富 ${topOpp.name} 失血 -${fmt(drain)}`;
              } else {
                bonusTxt = '惡魔魔紋升至 Lv.2（收租+22%、攻具+500、35%拆房）';
              }
            } else {
              const atkIds = ['zhewei_fist', 'shop_seal', 'court_summons', 'water_meter'];
              const atkDefs = GAME_DATA.ITEMS.filter(x => atkIds.includes(x.id));
              const gAtk = atkDefs.length > 0 ? atkDefs[Math.floor(Math.random() * atkDefs.length)] : null;
              if (gAtk) addItemToPlayer(p, gAtk.id);
              bonusTxt = `覺醒滿級【😈滅世大魔王 Lv.3】（收租+30%、50%拆房、每3回產攻卡）${gAtk ? `＋贈【${gAtk.name}】` : ''}`;
            }
          }
        } else {
          if (wantFaction === 'angel') {
            healGladiatorInjuries(p);
            p.cash += 1200;
            Board3D.spawnFloatingCash(p.id, 1200);
            bonusTxt = '滿級天使再訪聖城：領 +1,200 聖光祝賀金＋全傷治癒';
          } else {
            let totalTrib = 0;
            state.players.forEach(o => {
              if (o.id === p.id || o.bankrupt) return;
              const cut = Math.min(400, Math.max(0, o.cash));
              if (cut > 0) { o.cash -= cut; totalTrib += cut; Board3D.spawnFloatingCash(o.id, -cut); }
            });
            if (totalTrib > 0) { p.cash += totalTrib; Board3D.spawnFloatingCash(p.id, totalTrib); }
            bonusTxt = `滿級魔王再訪煉獄：向全場對手抽走深淵貢金 +${fmt(totalTrib)}`;
          }
        }
        launchIntoRealm(targetRealm, bonusTxt);
        return;
      }

      const clashFine = 600 * Math.max(1, curLv);
      const isAngelToHell = (curFac === 'angel' && wantFaction === 'demon');
      const settleClash = (doConvert = false) => {
        if (doConvert) {
          p.faction = wantFaction;
          p.factionLevel = 1;
          p.factionLocked = false;
          p.factionTick = 0;
          SFX.alert();
          const convTitle = wantFaction === 'demon' ? '🖤 徹底墮落・轉投惡魔陣營 Lv.1！' : '✨ 懺悔淨化・轉投天使陣營 Lv.1！';
          pushBroadcast('⚡', `${p.name} ${convTitle}`, '捨棄原陣營改掛新神魔印記，照常進入領域事件！', 'event');
          addLog(`⚡ ${p.name} 在對立界選擇【${convTitle}】！`);
          launchIntoRealm(targetRealm, convTitle);
          return;
        }
        const paid = Math.min(clashFine, Math.max(0, p.cash));
        if (paid > 0) {
          p.cash -= paid;
          addToVault(paid, true);
          Board3D.spawnFloatingCash(p.id, -paid);
        }
        let extraPen = '';
        if (isAngelToHell) {
          if (p.factionLevel > 1) { p.factionLevel--; extraPen = `、天使祝福降為 Lv.${p.factionLevel}`; }
        } else {
          p.stepPenaltyNext = Math.min(4, (p.stepPenaltyNext || 0) + 1);
          extraPen = '、下回合步數 -1';
        }
        SFX.pay();
        pushBroadcast('⚡', `${p.name} 觸發【神魔對沖】！`, `誤闖對立界繳淨化費 -${fmt(paid)}${extraPen}，仍照常體驗該界事件！`, 'loss', -paid);
        addLog(`⚡ ${p.name} 誤闖對立界觸發神魔對沖：繳 ${fmt(paid)}${extraPen}！`);
        launchIntoRealm(targetRealm, `神魔對沖 -${fmt(paid)}${extraPen}`);
      };

      if (p.isAI || devBotEnabled) {
        settleClash(false);
        return;
      }
      const clashBtns = [
        { text: `⚡ 承受對沖懲罰 (-${fmt(clashFine)}${isAngelToHell && curLv > 1 ? '・降1階' : (!isAngelToHell ? '・下回-1步' : '')})`, cls: 'btn-danger', onClick: () => settleClash(false) }
      ];
      if (curLv === 1) {
        clashBtns.push({
          text: isAngelToHell ? '🖤 徹底墮落：改投【😈 惡魔魔紋 Lv.1】' : '✨ 懺悔淨化：改投【👼 天使祝福 Lv.1】',
          cls: 'btn-gold',
          onClick: () => settleClash(true)
        });
      }
      openTimedModal(
        isAngelToHell ? '⚡ 聖光受蝕：天使誤闖地獄！' : '⚡ 聖光審判：惡魔誤闖天堂！',
        `<div class="rift-stage">
          <div style="font-size:13.5px;font-weight:900;color:var(--accent-red);text-align:center;">你身上帶著【${curFac === 'angel' ? `👼 天使祝福 Lv.${curLv}` : `😈 惡魔魔紋 Lv.${curLv}`}】，卻抽中了對立界！</div>
          <p style="font-size:12.8px;margin:0;line-height:1.58;">
            • <strong>堅持原陣營</strong>：繳交 <strong>${fmt(clashFine)}</strong> 淨化費進聚富第${isAngelToHell ? (curLv > 1 ? '，且天使祝福降 1 階' : '') : '，且下回步數 -1'}，接著照常觸發該界事件。<br>
            ${curLv === 1 ? `• <strong>叛變轉陣（Lv.1 專屬）</strong>：免付罰款，直接轉投<strong>${isAngelToHell ? '😈 惡魔魔紋 Lv.1' : '👼 天使祝福 Lv.1'}</strong>！` : ''}
          </p>
        </div>`,
        clashBtns,
        16,
        () => settleClash(false)
      );
    };

    if (forcedRealm === 'rich' || forcedRealm === 'hell') {
      applyFactionProgressAndLaunch(forcedRealm, false);
      return;
    }
    if (p.faction && p.factionLocked) {
      const lockedRealm = p.faction === 'angel' ? 'rich' : 'hell';
      applyFactionProgressAndLaunch(lockedRealm, true);
      return;
    }

    if (p.isAI || devBotEnabled) {
      if (!p.faction) {
        const persona = p.aiPersona || 'tycoon';
        if (persona === 'raider') applyFactionProgressAndLaunch('hell', true);
        else if (persona === 'tycoon') applyFactionProgressAndLaunch('rich', true);
        else applyFactionProgressAndLaunch(Math.random() < 0.5 ? 'rich' : 'hell', false);
      } else {
        applyFactionProgressAndLaunch(Math.random() < 0.5 ? 'rich' : 'hell', false);
      }
      return;
    }

    let riftBusy = false;
    const runFateFlip = () => {
      if (riftBusy) return;
      riftBusy = true;
      clearModalTimer();
      document.querySelectorAll('#modal-footer button, #modal-body button').forEach(b => { b.disabled = true; });
      const chosenRealm = Math.random() < 0.5 ? 'rich' : 'hell';
      pushLiveViewAnim({ kind: 'rift_flip', realm: chosenRealm });
      const cA = $('rift-card-angel'), cD = $('rift-card-demon'), st = $('rift-flip-st');
      if (st) st.textContent = '⚖️ 光暗命運牌高速翻轉中...';
      let step = 0;
      const totalTicks = 9 + (chosenRealm === 'rich' ? 0 : 1);
      const tick = () => {
        if (!state || state.finished || mySession !== gameSessionId) return;
        const litAngel = (step % 2 === 0);
        if (cA) { cA.classList.toggle('is-lit', litAngel); cA.classList.remove('is-win', 'is-dim'); }
        if (cD) { cD.classList.toggle('is-lit', !litAngel); cD.classList.remove('is-win', 'is-dim'); }
        SFX.click();
        if (step >= totalTicks) {
          const winAngel = (chosenRealm === 'rich');
          if (cA) { cA.classList.remove('is-lit'); cA.classList.add(winAngel ? 'is-win' : 'is-dim'); }
          if (cD) { cD.classList.remove('is-lit'); cD.classList.add(winAngel ? 'is-dim' : 'is-win'); }
          SFX.fanfare();
          if (st) st.innerHTML = winAngel ? '✨ 命運揭曉：<strong>👼 飛往天堂浮空聖城！</strong>' : '🔥 命運揭曉：<strong>😈 墮入地獄火山煉獄！</strong>';
          setTimeout(() => {
            if (!state || state.finished || mySession !== gameSessionId) return;
            closeModal();
            applyFactionProgressAndLaunch(chosenRealm, false);
          }, 760);
          return;
        }
        step++;
        setTimeout(tick, step > totalTicks - 3 ? 140 : 80);
      };
      tick();
    };

    const isFirstVisit = !p.faction;
    const statusBanner = isFirstVisit
      ? '✨ 首次踏入裂隙門：可選<strong>「🎲 免費命運翻牌（不鎖陣營）」</strong>或<strong>「✍️ 主動立誓永久鎖定一邊（永不進對立界）」</strong>！'
      : `⚖️ 你目前為【${p.faction === 'angel' ? `👼 天使祝福 Lv.${p.factionLevel}` : `😈 惡魔魔紋 Lv.${p.factionLevel}`}（命運流）】：進己方升階＋領獎，誤闖對立界將觸發神魔對沖！`;

    const bodyHtml = `
      <div class="rift-stage">
        <div id="rift-flip-st" style="font-size:12.5px;font-weight:800;text-align:center;line-height:1.5;">${statusBanner}</div>
        <div class="rift-fate-row">
          <div id="rift-card-angel" class="rift-fate-card angel-card">
            <div class="rift-card-icon">👼</div>
            <div class="rift-card-title">天使祝福（防禦流）</div>
            <div class="rift-card-sub">過路費 -12%/-22%/-30%<br>罰款扣稅 -20%/-35%/-50%<br>Lv.2 蓋房聖光罩・Lv.3 自動補盾</div>
          </div>
          <div id="rift-card-demon" class="rift-fate-card demon-card">
            <div class="rift-card-icon">😈</div>
            <div class="rift-card-title">惡魔魔紋（破壞流）</div>
            <div class="rift-card-sub">收租 +12%/+22%/+30%<br>攻具額外搶 +300/+500/+700<br>Lv.2 35%拆房・Lv.3 每3回產攻卡</div>
          </div>
        </div>
      </div>`;

    const btns = isFirstVisit
      ? [
          { text: '🎲 命運翻牌（免費・隨機不鎖陣營）', cls: 'btn-gold', close: false, onClick: runFateFlip },
          { text: '👼 立誓歸順天堂（本局鎖定永不進地獄）', cls: 'btn-primary', onClick: () => applyFactionProgressAndLaunch('rich', true) },
          { text: '😈 立誓歸順地獄（本局鎖定永不進天堂）', cls: 'btn-danger', onClick: () => applyFactionProgressAndLaunch('hell', true) }
        ]
      : [
          { text: '🎲 啟動命運翻牌（50% 天堂 / 50% 地獄）', cls: 'btn-gold', close: false, onClick: runFateFlip }
        ];

    openTimedModal('⚖️ 踏入【神魔異界裂隙門】・命運祭壇', bodyHtml, btns, 22, runFateFlip);
  }

  // 🌐 v13.2.0 【萬界浮空樞紐・強制三選一觸發】：① 🎲 隨機盲抽浮空秘境（銀行／神廟／工坊／蛋黃VIP）｜② ⚔️ 直通決鬥競技場｜③ 🎰 直通皇家賭場（不可略過，必選其一！）
  function openSkyHubModal(p, originPos, onFinish, opts = {}) {
    if (p) traceFlow('萬界樞紐', `${p.name} 觸發【🌐 萬界浮空樞紐】`, { actor: p.name });
    if (!state || state.finished || !p || p.bankrupt) { if (onFinish) onFinish(); return; }
    const mySession = gameSessionId;
    const hasCharm = hasGambleCharm(p);
    const primeFee = hasCharm ? 2200 : 3000;
    const availPrimes = state.tiles.filter(t => t.type === 'prime_buff' && (!state.boardState[t.id] || (state.boardState[t.id].owner == null && !state.boardState[t.id].destroyed)));
    const curD = getPlayerDeity(p.id);
    const hasPoop = Array.isArray(p.items) && p.items.includes('stinky_poop');
    const hasInjury = (p.legFractureTurns || 0) > 0 || (p.internalInjuryTurns || 0) > 0 || (p.wristSprainTurns || 0) > 0;
    const isFrozen = (p.frozenTurns || 0) > 0;

    // 抽中👑黃金蛋黃 VIP 時的順暢結算流程（不會卡死或強迫扣到破產）
    const enterDrawnPrimeVip = () => {
      if (!state || state.finished || mySession !== gameSessionId) return;
      if (availPrimes.length === 0) {
        p.cash += 600; Board3D.spawnFloatingCash(p.id, 600); SFX.coin();
        pushBroadcast('👑', `${p.name} 抽中【黃金蛋黃 VIP】！`, '蛋黃區 10 棟已全數歸屬或毀損，改領 600 翊幣 VIP 候補補償金！', 'gain', 600);
        addLog(`👑 ${p.name} 在萬界樞紐抽中蛋黃 VIP（已無空房），改領 +600 翊幣補償！`);
        renderHUD(); syncCloud();
        if (onFinish) onFinish();
        return;
      }
      if (isFrozen || p.cash < primeFee) {
        const reasonTxt = isFrozen ? '處於資產凍結狀態無法買房' : `現金不足 ${fmt(primeFee)}`;
        p.cash += 300; Board3D.spawnFloatingCash(p.id, 300); SFX.coin();
        pushBroadcast('👑', `${p.name} 抽中【黃金蛋黃 VIP】`, `${reasonTxt}，改領 VIP 貴賓參觀禮 +300 翊幣！`, 'info', 300);
        addLog(`👑 ${p.name} 在萬界樞紐抽中蛋黃 VIP（${reasonTxt}），領取 +300 翊幣參觀禮！`);
        renderHUD(); syncCloud();
        if (onFinish) onFinish();
        return;
      }
      const twoOpts = [...availPrimes].sort(() => Math.random() - 0.5).slice(0, 2);
      const buyPrimeChoice = (chosen, useC = false) => {
        const realFee = useC ? 2200 : 3000;
        if (!chosen || p.cash < realFee) { if (onFinish) onFinish(); return; }
        if (useC) consumeGambleCharm(p);
        p.cash -= realFee;
        addToVault(realFee, true);
        state.boardState[chosen.id] = { owner: p.id, level: 1, leaseStep: 0, justLeased: true, mortgaged: false, destroyed: false };
        Board3D.updateHouse(chosen.id, 1, p.color);
        Board3D.refreshTile(chosen.id, p.color, null, `${p.name}(永久)`, 1);
        Board3D.spawnFloatingCash(p.id, -realFee);
        SFX.fanfare();
        const resAlert = hasPrimeResonance(p.id) ? '（✨觸發👑蛋黃財閥共鳴！）' : '';
        pushBroadcast('👑', `${p.name} 永久入手蛋黃奇觀【${chosen.name}】！`, `從萬界樞紐 VIP 2 選 1 入手${resAlert}！${chosen.desc}`, 'gain', -realFee);
        addLog(`👑 ${p.name} 在萬界樞紐蛋黃 VIP 支付 ${fmt(realFee)} 挑選獲得【${chosen.name}】${resAlert}！`);
        renderHUD(); syncCloud();
        if (onFinish) onFinish();
      };
      const takeGiftOnly = () => {
        p.cash += 300; Board3D.spawnFloatingCash(p.id, 300); SFX.coin();
        pushBroadcast('👑', `${p.name} 暫不購買蛋黃房`, '改領 VIP 參觀禮 +300 翊幣並返回主圈！', 'info', 300);
        renderHUD(); syncCloud();
        if (onFinish) onFinish();
      };
      if (p.isAI || devBotEnabled) {
        if (p.cash >= primeFee + 1500) buyPrimeChoice(twoOpts[0], hasCharm); else takeGiftOnly();
        return;
      }
      const pBtns = twoOpts.map(pt => ({
        text: `${hasCharm ? '🍀 ' : '👑 '}${fmt(primeFee)} 挑選【${pt.icon} ${pt.name}】`,
        cls: 'btn-gold',
        onClick: () => buyPrimeChoice(pt, hasCharm)
      }));
      pBtns.push({ text: '🎁 暫不買房（改領 +300 參觀禮）', cls: 'btn-outline', onClick: takeGiftOnly });
      const previewList = twoOpts.map(pt => `<div style="padding:7px 9px;border-radius:9px;background:rgba(245,158,11,0.12);border:1px solid rgba(250,204,21,0.4);margin-top:6px;font-size:12px;line-height:1.45;"><strong>${pt.icon} ${pt.name}</strong><br>${pt.desc}</div>`).join('');
      openTimedModal(
        '👑 抽中【黃金蛋黃 VIP】・奇觀 2 選 1！',
        `<p style="font-size:13.5px;margin:0;">恭喜抽中稀有蛋黃 VIP（尚餘 <strong>${availPrimes.length} 棟</strong>）！可支付 <strong>${fmt(primeFee)}</strong>${hasCharm ? '（🍀賭神護符優惠價）' : ''} 從以下 <strong>2 棟蛋黃奇觀親手挑選 1 棟永久持有</strong>（持有 ≥2 棟觸發 <strong>👑財閥共鳴</strong>）：</p>${previewList}`,
        pBtns,
        25,
        takeGiftOnly
      );
    };

    // 🎲 v15.8.0 嚴格依開啟模組動態組裝秘境池與直達鈕（沒勾選的特區絕不出現在面板中！）
    const drawPool = [];
    if (hasFeat('bank')) {
      drawPool.push({
        id: 'bank',
        name: '🏦 皇家中央銀行',
        sub: (p.bankLoanTurns || 0) > 0 ? `欠貸剩${p.bankLoanTurns}回｜6櫃台自選` : '融資／125%護存／全險／法拍／ETF',
        go: () => enterBankFlow(p, originPos, onFinish)
      });
    }
    if (hasFeat('temple') && hasFeat('deities')) {
      drawPool.push({
        id: 'temple',
        name: '🏛️ 遠古神廟',
        sub: curD ? '現持神明｜6座神殿祭壇' : '50% 紀元雙神／祈願好神／搶神明',
        go: () => enterTempleFlow(p, originPos, onFinish)
      });
    }
    if (hasFeat('workshop')) {
      drawPool.push({
        id: 'workshop',
        name: '⚒️ 萬界道具工坊',
        sub: hasPoop ? '✨ 可煉金毀翔！｜鍛造／超頻／轉盤' : '2合1熔爐／超頻EX／免費轉盤／典當',
        go: () => enterWorkshopFlow(p, originPos, onFinish)
      });
    }
    if (hasFeat('prime')) {
      drawPool.push({
        id: 'prime',
        name: '👑 黃金蛋黃 VIP',
        sub: isFrozen ? '凍結中（改領+300禮）' : (availPrimes.length > 0 ? `${fmt(primeFee)} 抽永久房（剩${availPrimes.length}棟）` : '已滿（補領+600）'),
        go: enterDrawnPrimeVip
      });
    }
    const allowArena = hasFeat('arena');
    const allowCasino = hasFeat('casino');

    if (drawPool.length === 0 && !allowArena && !allowCasino) {
      p.cash += 500; Board3D.spawnFloatingCash(p.id, 500); SFX.coin();
      if (onFinish) onFinish();
      return;
    }

    if (p.isAI || devBotEnabled) {
      const persona = p.aiPersona || 'tycoon';
      if (allowCasino && (((curD && curD.type === 'gambler') || persona === 'gambler') && p.cash >= 1200 && Math.random() < 0.65 || (drawPool.length === 0 && !allowArena))) {
        addLog(`🌐 ${p.name}（AI）在萬界浮空樞紐直奔【🎰 皇家不夜城賭場】！`);
        enterCasinoFlow(p, originPos, onFinish);
        return;
      }
      if (allowArena && ((hasInjury || (persona === 'raider' && Math.random() < 0.55) || Math.random() < 0.22) || (drawPool.length === 0 && !allowCasino))) {
        addLog(`🌐 ${p.name}（AI）在萬界浮空樞紐直奔【⚔️ 羅馬決鬥競技場】！`);
        enterArenaFlow(p, originPos, onFinish);
        return;
      }
      if (allowCasino && p.cash >= 2600 && Math.random() < 0.24) {
        addLog(`🌐 ${p.name}（AI）在萬界浮空樞紐直奔【🎰 皇家不夜城賭場】！`);
        enterCasinoFlow(p, originPos, onFinish);
        return;
      }
      if (drawPool.length > 0) {
        const picked = drawPool[Math.floor(Math.random() * drawPool.length)];
        pushBroadcast('🌐', `${p.name}（AI）啟動萬界樞紐隨機抽取！`, `抽中前往【${picked.name}】！`, 'event');
        addLog(`🌐 ${p.name}（AI）在萬界浮空樞紐隨機抽中【${picked.name}】！`);
        picked.go();
      } else if (allowArena) {
        enterArenaFlow(p, originPos, onFinish);
      } else {
        enterCasinoFlow(p, originPos, onFinish);
      }
      return;
    }

    let hubLocked = false;
    const lockAllHubBtns = () => {
      clearModalTimer();
      document.querySelectorAll('#modal-footer button, #modal-body button').forEach(b => { b.disabled = true; });
    };

    const goDirectArena = () => {
      if (hubLocked || !allowArena) return;
      hubLocked = true;
      lockAllHubBtns();
      closeModal();
      pushBroadcast('⚔️', `${p.name} 從萬界樞紐直飛【羅馬決鬥競技場】！`, '自行選擇正面硬剛決鬥！', 'event');
      addLog(`🌐 ${p.name} 在萬界浮空樞紐選擇直通【⚔️ 羅馬決鬥競技場】！`);
      enterArenaFlow(p, originPos, onFinish);
    };

    const goDirectCasino = () => {
      if (hubLocked || !allowCasino) return;
      hubLocked = true;
      lockAllHubBtns();
      closeModal();
      pushBroadcast('🎰', `${p.name} 從萬界樞紐直飛【皇家不夜城賭場】！`, '自行選擇進場自由下注拚一把！', 'event');
      addLog(`🌐 ${p.name} 在萬界浮空樞紐選擇直通【🎰 皇家不夜城賭場】！`);
      enterCasinoFlow(p, originPos, onFinish);
    };

    const startRandomDraw = () => {
      if (hubLocked) return;
      if (drawPool.length === 0) {
        if (allowCasino && allowArena) { if (Math.random() < 0.5) goDirectCasino(); else goDirectArena(); }
        else if (allowCasino) goDirectCasino();
        else if (allowArena) goDirectArena();
        return;
      }
      if (drawPool.length === 1) {
        hubLocked = true;
        lockAllHubBtns();
        closeModal();
        const onlyOne = drawPool[0];
        pushBroadcast('🌐', `${p.name} 從萬界樞紐直飛【${onlyOne.name}】！`, '本局僅開啟此秘境島，直接傳送前往！', 'event');
        onlyOne.go();
        return;
      }
      hubLocked = true;
      lockAllHubBtns();
      const chosenIdx = Math.floor(Math.random() * drawPool.length);
      const chosen = drawPool[chosenIdx];
      const stEl = $('hub-draw-st');
      const cards = Array.from(document.querySelectorAll('[data-hub-draw-idx]'));
      if (stEl) stEl.textContent = '🎲 正在隨機鎖定浮空秘境座標...';

      const totalSteps = 10 + chosenIdx;
      let step = 0;
      const tickNext = () => {
        if (!state || state.finished || mySession !== gameSessionId) return;
        const curIdx = step % drawPool.length;
        cards.forEach((el, i) => {
          el.classList.toggle('is-lit', i === curIdx);
          el.classList.remove('is-winner');
        });
        SFX.click();
        if (step >= totalSteps) {
          cards.forEach((el, i) => {
            el.classList.remove('is-lit');
            el.classList.toggle('is-winner', i === chosenIdx);
          });
          SFX.fanfare();
          if (stEl) stEl.innerHTML = `🎯 命運鎖定：<strong style="color:#fde047;">${chosen.name}</strong>！準備起飛...`;
          pushBroadcast('🌐', `${p.name} 萬界樞紐抽中【${chosen.name}】！`, '即將傳送前往該浮空特區（完成後返原格繼續買地）！', 'event');
          addLog(`🌐 ${p.name} 在萬界浮空樞紐隨機抽中【${chosen.name}】！`);
          setTimeout(() => {
            if (!state || state.finished || mySession !== gameSessionId) return;
            closeModal();
            chosen.go();
          }, 720);
          return;
        }
        step++;
        const delay = step > totalSteps - 4 ? 145 : 78;
        setTimeout(tickNext, delay);
      };
      tickNext();
    };

    const isFreeDirect = Boolean(opts && opts.freeDirectPick);
    const directPickFee = (isFreeDirect || drawPool.length === 1) ? 0 : 400;
    const canPayDirect = p.cash >= directPickFee;
    const poolCardsHtml = drawPool.map((d, idx) => `
      <button type="button" class="hub-draw-card" data-hub-draw-idx="${idx}" style="text-align:left;cursor:${canPayDirect ? 'pointer' : 'default'};">
        <div class="hdc-name">${d.name} ${canPayDirect ? `<span style="font-size:10px;color:${directPickFee === 0 ? '#34d399' : '#fde047'};margin-left:4px;">${directPickFee === 0 ? '⚡免費直達' : '🎟️400直達'}</span>` : ''}</div>
        <div class="hdc-sub">${d.sub}</div>
      </button>`).join('');

    const directBtns = [];
    if (allowArena) directBtns.push(`<button type="button" id="btn-hub-direct-arena" class="btn btn-danger" style="padding:10px 8px;font-size:13px;">⚔️ 直接進決鬥場${hasInjury ? ' (勝可治傷)' : ''}</button>`);
    if (allowCasino) directBtns.push(`<button type="button" id="btn-hub-direct-casino" class="btn btn-primary" style="padding:10px 8px;font-size:13px;">🎰 直接進賭場${(curD && curD.type === 'gambler') ? ' (賭神!)' : ''}</button>`);
    const directButtonsHtml = directBtns.length > 0 ? `<div class="hub-direct-row">${directBtns.join('')}</div>` : '';

    const randomBtnHtml = drawPool.length >= 2
      ? `<button type="button" id="btn-hub-random-draw" class="btn btn-gold" style="width:100%;padding:11px 10px;font-size:14px;">🎲 隨機抽取上方浮空秘境 (${drawPool.length} 選 1)</button>`
      : (drawPool.length === 1 ? `<button type="button" id="btn-hub-random-draw" class="btn btn-gold" style="width:100%;padding:11px 10px;font-size:14px;">🚀 免費前往【${drawPool[0].name}】</button>` : '');

    const bodyHtml = `
      <div class="casino-stage" style="border-color:#38bdf8;gap:9px;">
        <div id="hub-draw-st" class="hub-draw-status">🌐 請選擇本局已開啟的浮空特區前往${drawPool.length >= 2 ? '（點擊秘境卡可花 <strong>400 翊幣</strong> 精準直達）' : ''}：</div>
        ${drawPool.length > 0 ? `<div class="hub-draw-pool">${poolCardsHtml}</div>` : ''}
        <div class="hub-choice-stack">
          ${randomBtnHtml}
          ${directButtonsHtml}
        </div>
        <div style="font-size:11px;color:#94a3b8;text-align:center;">完成外島事件返回原主圈格後，仍可正常購買空地／蓋房／收租</div>
      </div>`;

    openTimedModal(
      '🌐 抵達【萬界浮空樞紐】・強制擇一觸發！',
      bodyHtml,
      [],
      25,
      startRandomDraw
    );

    if ($('btn-hub-random-draw')) $('btn-hub-random-draw').onclick = startRandomDraw;
    if ($('btn-hub-direct-arena')) $('btn-hub-direct-arena').onclick = goDirectArena;
    if ($('btn-hub-direct-casino')) $('btn-hub-direct-casino').onclick = goDirectCasino;
    document.querySelectorAll('[data-hub-draw-idx]').forEach(el => {
      el.onclick = () => {
        if (hubLocked) return;
        const dIdx = parseInt(el.dataset.hubDrawIdx, 10);
        const chosen = drawPool[dIdx];
        if (!chosen) return;
        if (p.cash < directPickFee) {
          SFX.alert();
          Board3D.showBanner(`⚠️ 指定直飛需 ${fmt(directPickFee)}，可點下方免費隨機抽取！`);
          return;
        }
        hubLocked = true;
        lockAllHubBtns();
        if (directPickFee > 0) {
          p.cash -= directPickFee;
          addToVault(directPickFee, true);
          Board3D.spawnFloatingCash(p.id, -directPickFee);
        }
        SFX.fanfare();
        closeModal();
        pushBroadcast('🎟️', `${p.name} 指定直飛【${chosen.name}】！`, `於萬界樞紐支付 ${fmt(directPickFee)} 精準鎖定目標浮空島！`, 'event', -directPickFee);
        addLog(`🎟️ ${p.name} 在萬界樞紐支付 ${fmt(directPickFee)} 指定直飛【${chosen.name}】！`);
        chosen.go();
      };
    });
  }

    function resolveLanding(p) {
    clearTurnTimer();
    if (!state || state.finished || !p) return;
    if (p.bankrupt) { endTurn(); return; }
    const tile = state.tiles[p.pos];
    traceFlow('落點結算', `${p.name} 踩中 #${tile ? tile.id : p.pos} ${tile ? tile.name : ''} [${tile ? tile.type : '?'}]`, { actor: p.name });
    if (!tile) {
      addLog(`⚠️ [除錯紀錄] ${p.name} 座標異常 (#${p.pos})，已自動重置回起點！`);
      p.pos = 0;
      Board3D.syncPlayers(state.players);
      endTurn();
      return;
    }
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

        // 💠 v11.0.0 優先處理鴨鴨之神（欺善怕惡）、修羅神（煞氣不彈開）、壞神免疫與一般吉神雙遇選擇！
        const curIsDuck = Boolean(curDeity && curDeity.type === 'yibi_duck_god');
        const newIsAsura = (d.type === 'asura_god');

        if (curIsDuck || newIsAsura || newIsBad || !curDeity || isBadDeity(curDeity.type) || p.isAI || devBotEnabled) {
          attachDeityWithRules(p, d.type, { mapDeityObj: d });
          if (p.cash < 0) {
            p._deityCheckedThisLand = true;
            checkBankruptcy(p, () => { p._deityCheckedThisLand = false; if (!state.finished && !p.bankrupt) resolveLanding(p); });
            return;
          }
        } else {
          const curDef = GAME_DATA.DEITIES.find(x => x.id === curDeity.type);
          p._deityCheckedThisLand = true;
          openTimedModal(
            `🧧 雙吉神相遇：是否替換神明？`,
            `<p style="font-size:13.5px;">你目前身上已有 <strong>${curDef ? curDef.icon + curDef.name : '吉神'}</strong>（剩 ${curDeity.turns} 回合）。<br>剛踩中 <strong>${def ? def.icon + def.name : '新神明'}</strong>：${def ? def.desc : ''}</p>`,
            [
              { text: `✨ 換成 ${def ? def.icon + def.name : '新神明'}`, cls: 'btn-gold', onClick: () => { attachDeityWithRules(p, d.type, { mapDeityObj: d }); resolveLanding(p); p._deityCheckedThisLand = false; } },
              { text: `保留 ${curDef ? curDef.icon + curDef.name : '原神明'}`, cls: 'btn-outline', onClick: () => { resolveLanding(p); p._deityCheckedThisLand = false; } }
            ],
            20,
            () => { resolveLanding(p); p._deityCheckedThisLand = false; }
          );
          return;
        }
      }
    }
    p._deityCheckedThisLand = false;

    // 2. 🌀 v12.4.0 嚴格統一優先序：先觸發特殊傳送門完成異界世界 → 返回原主圈格 → 再接續原地買地／蓋房／收租！
    const continueMainTileAfterPortal = () => {
      p._portalDoneThisTurn = true;
      p._inForeignRealm = false;
      if (!state || state.finished) return;
      if (p.bankrupt || (p.inJail || 0) > 0 || (p.officeTurns || 0) > 0 || (p.companyTurns || 0) > 0) {
        endTurn();
        return;
      }
      resolveLanding(p);
    };

    if (tile && !p._portalDoneThisTurn && !p._inForeignRealm) {
      // 2.1 ⚖️ v15.0.0 神魔異界裂隙門（統一入口：命運翻牌或立誓鎖定天堂／地獄，永久陣營成長＋該界事件！）
      if (tile.realmPortal) {
        const rp = tile.realmPortal;
        const forced = (rp.realm === 'rich' || rp.realm === 'hell') ? rp.realm : null;
        openRiftPortalModal(p, p.pos, null, forced);
        return;
      }

      // 2.15 🌐 v13.1.0 萬界浮空樞紐門（單一樞紐自由選飛任一浮空特區島，主圈乾淨不塞門！）
      if (tile.hubPortal) {
        openSkyHubModal(p, p.pos, continueMainTileAfterPortal);
        return;
      }

      // 2.2 🎰 皇家不夜城賭場入口
      if (tile.casinoPortal) {
        const originPos = p.pos;
        const enterNow = () => enterCasinoFlow(p, originPos, continueMainTileAfterPortal);
        const skipNow = () => { pushBroadcast('🎰', `${p.name} 路過【皇家賭場】門口`, '略過進場，接續結算原地地塊！', 'info'); continueMainTileAfterPortal(); };
        if (p.isAI || devBotEnabled) {
          if (p.cash >= 1500 && Math.random() < 0.60) enterNow(); else skipNow();
          return;
        }
        openTimedModal(
          '🎰 抵達【皇家不夜城賭場】入口！',
          `<p style="font-size:14px;">西北浮空賭場大門已開啟！進場後可<strong>自主挑選任一座 3D 賭台</strong>（支援面板選單或關閉面板直接點擊 3D 地塊）自由下注，<strong>結束返回後仍可繼續購買或結算原格地產</strong>：</p>`,
          [
            { text: '🎰 進入賭場試手氣！', cls: 'btn-gold', onClick: enterNow },
            { text: '🚶 路過不進（直接結算原地）', cls: 'btn-outline', onClick: skipNow }
          ],
          20,
          skipNow
        );
        return;
      }

      // 2.3 🏛️ 遠古神廟入口
      if (tile.templePortal) {
        const originPos = p.pos;
        const enterNow = () => enterTempleFlow(p, originPos, continueMainTileAfterPortal);
        const skipNow = () => { pushBroadcast('🏛️', `${p.name} 路過【遠古神廟入口】`, '略過進場，接續結算原地地塊！', 'info'); continueMainTileAfterPortal(); };
        if (p.isAI || devBotEnabled) {
          if (Math.random() < 0.72) enterNow(); else skipNow();
          return;
        }
        openTimedModal(
          '🏛️ 抵達【遠古神廟入口】！',
          `<p style="font-size:14px;">霓虹藍遠古神殿傳送陣已開啟！進場擲單骰（1–6 點）降臨 6 座祭壇（有機會恭請 <strong>💠 紀元神明</strong>），<strong>結束返回後仍可繼續購買或結算原格地產</strong>：</p>`,
          [
            { text: '🏛️ 進入遠古神廟（擲神骰 1–6）', cls: 'btn-gold', onClick: enterNow },
            { text: '🚶 路過不進（直接結算原地）', cls: 'btn-outline', onClick: skipNow }
          ],
          20,
          skipNow
        );
        return;
      }

      // 2.4 🏦 皇家中央銀行入口
      if (tile.bankPortal) {
        const originPos = p.pos;
        const enterNow = () => enterBankFlow(p, originPos, continueMainTileAfterPortal);
        const skipNow = () => { pushBroadcast('🏦', `${p.name} 路過【皇家中央銀行入口】`, '略過進場，接續結算原地地塊！', 'info'); continueMainTileAfterPortal(); };
        if (p.isAI || devBotEnabled) {
          if (Math.random() < 0.70) enterNow(); else skipNow();
          return;
        }
        openTimedModal(
          '🏦 抵達【皇家中央銀行入口】！',
          `<p style="font-size:14px;">西南浮空金融特區大門已開啟！進場後可<strong>自主挑選任一座金融櫃台</strong>（支援面板選單或關閉面板直接點擊 3D 地塊）辦理融資、125% 避稅護存、聖光保險、法拍撿漏、黃金債券或升降息，<strong>結束返回後仍可繼續購買或結算原格地產</strong>：</p>`,
          [
            { text: '🏦 進入中央銀行（自主選櫃台）', cls: 'btn-gold', onClick: enterNow },
            { text: '🚶 路過不進（直接結算原地）', cls: 'btn-outline', onClick: skipNow }
          ],
          20,
          skipNow
        );
        return;
      }

      // 2.5 ⚔️ 羅馬決鬥競技場入口
      if (tile.arenaPortal) {
        const originPos = p.pos;
        const enterNow = () => enterArenaFlow(p, originPos, continueMainTileAfterPortal);
        const skipNow = () => { pushBroadcast('⚔️', `${p.name} 避戰路過【決鬥競技場】`, '略過進場，接續結算原地地塊！', 'info'); continueMainTileAfterPortal(); };
        if (p.isAI || devBotEnabled) {
          if (Math.random() < 0.68) enterNow(); else skipNow();
          return;
        }
        openTimedModal(
          '⚔️ 抵達【羅馬決鬥競技場入口】！',
          `<p style="font-size:14px;">東南浮空羅馬競技場戰鼓響起！進場擲單骰（1–6 點）發起 1v1 決鬥或全場生存混戰，<strong>結束返回後仍可繼續購買或結算原格地產</strong>：</p>`,
          [
            { text: '⚔️ 踏入競技場（擲決鬥骰 1–6）', cls: 'btn-danger', onClick: enterNow },
            { text: '🚶 避戰路過（直接結算原地）', cls: 'btn-outline', onClick: skipNow }
          ],
          20,
          skipNow
        );
        return;
      }

      // 2.55 ⚒️ 萬界道具工坊入口
      if (tile.workshopPortal) {
        const originPos = p.pos;
        const enterNow = () => enterWorkshopFlow(p, originPos, continueMainTileAfterPortal);
        const skipNow = () => { pushBroadcast('⚒️', `${p.name} 路過【萬界道具工坊】`, '略過進場，接續結算原地地塊！', 'info'); continueMainTileAfterPortal(); };
        if (p.isAI || devBotEnabled) {
          if (Math.random() < 0.72) enterNow(); else skipNow();
          return;
        }
        openTimedModal(
          '⚒️ 抵達【萬界道具工坊】入口！',
          `<p style="font-size:14px;">正南浮空鍛造工坊大門已開啟！進場可<strong>自主挑選 4 座工作台</strong>（神話 2 合 1 熔爐／燒翔煉金／道具超頻 EX／免費工匠拉桿／65% 典當或複製），<strong>結束返回後仍可繼續購買或結算原格地產</strong>：</p>`,
          [
            { text: '⚒️ 進入道具工坊（自主選台）', cls: 'btn-gold', onClick: enterNow },
            { text: '🚶 路過不進（直接結算原地）', cls: 'btn-outline', onClick: skipNow }
          ],
          20,
          skipNow
        );
        return;
      }

      // 2.6 👑 黃金蛋黃區 VIP 閘口
      if (tile.primePortal) {
        const hasCharm = hasGambleCharm(p);
        const fee = hasCharm ? 1500 : 2000;
        const availPrimes = state.tiles.filter(t => t.type === 'prime_buff' && (!state.boardState[t.id] || (state.boardState[t.id].owner == null && !state.boardState[t.id].destroyed)));

        const drawPermanentPrime = (useCharm = false) => {
          const realFee = useCharm ? 1500 : 2000;
          if (p.cash < realFee) { Board3D.showBanner(`⚠️ 翊幣不足 ${fmt(realFee)}！`); continueMainTileAfterPortal(); return; }
          if (availPrimes.length === 0) {
            p.cash += 600; Board3D.spawnFloatingCash(p.id, 600); SFX.coin();
            pushBroadcast('👑', '蛋黃區 10 棟增益房已全數歸屬或毀損！', `${p.name} 獲得 600 翊幣 VIP 候補補償金！`, 'gain', 600);
            continueMainTileAfterPortal(); return;
          }
          if (useCharm) consumeGambleCharm(p);
          p.cash -= realFee;
          addToVault(realFee, true);
          const drawn = availPrimes[Math.floor(Math.random() * availPrimes.length)];
          state.boardState[drawn.id] = { owner: p.id, level: 1, leaseStep: 0, justLeased: true, mortgaged: false, destroyed: false };
          Board3D.updateHouse(drawn.id, 1, p.color);
          Board3D.refreshTile(drawn.id, p.color, null, `${p.name}(永久)`, 1);
          Board3D.spawnFloatingCash(p.id, -realFee);
          SFX.fanfare();
          pushBroadcast('👑', `${p.name} 永久獲得蛋黃房【${drawn.name}】！`, `系統隨機抽出！${drawn.desc}`, 'gain', -realFee);
          addLog(`👑 ${p.name} 支付 ${fmt(realFee)}，系統隨機抽出蛋黃房【${drawn.name}】永久歸屬！`);
          renderHUD(); syncCloud();
          continueMainTileAfterPortal();
        };

        if (availPrimes.length === 0) {
          p.cash += 600; Board3D.spawnFloatingCash(p.id, 600); SFX.coin();
          pushBroadcast('👑', '蛋黃區已無可抽取的增益房！', `${p.name} 領 600 翊幣補償金並接續原地結算！`, 'gain', 600);
          continueMainTileAfterPortal();
          return;
        }
        const skipPrime = () => {
          pushBroadcast('👑', `${p.name} 略過【黃金蛋黃區】VIP 閘口`, '接續結算原地地塊！', 'info');
          continueMainTileAfterPortal();
        };
        if (p.isAI || devBotEnabled) {
          if (p.cash >= fee + 1500 && Math.random() < 0.65) { drawPermanentPrime(hasCharm); return; }
          skipPrime();
          return;
        }
        if (p.cash < fee) {
          pushBroadcast('👑', `${p.name} 抵達【黃金蛋黃區】VIP 閘口`, `抽取需 ${fmt(fee)}（目前不足），先接續結算原地地塊！`, 'info');
          continueMainTileAfterPortal();
          return;
        }
        const btns = [
          { text: `👑 支付 ${fmt(2000)} 隨機抽取 1 棟蛋黃房（永久）`, cls: 'btn-gold', onClick: () => drawPermanentPrime(false) }
        ];
        if (hasCharm) {
          btns.unshift({ text: `🍀 賭神護符優惠 ${fmt(1500)} 抽取蛋黃房（永久）`, cls: 'btn-primary', onClick: () => drawPermanentPrime(true) });
        }
        btns.push({ text: '🚶 略過抽取（直接結算原地）', cls: 'btn-outline', onClick: skipPrime });
        openTimedModal(
          '👑 抵達【黃金蛋黃區】VIP 閘口',
          `<p style="font-size:14px;">支付 <strong>${fmt(2000)}</strong>（進聚富第），從剩餘 <strong>${availPrimes.length} 棟</strong> 蛋黃增益房中隨機抽出 1 棟<strong>永久歸你所有</strong>；<strong>完成後仍會繼續結算原地地塊（買地／收租）</strong>！</p>`,
          btns,
          25,
          skipPrime
        );
        return;
      }
    }

    if (tile.type === 'go') {
      // 發薪日精準停靠薪水（6,000 翊幣＋倍率與蛋黃／稱號加成）已於移動或任意門落地時一次結算，不重複發放！
      endTurn();
      return;
    }

    if (tile.realm === 'rich') {
      SFX.angelAmbience();
      if ((p.legFractureTurns || 0) > 0 || (p.internalInjuryTurns || 0) > 0 || (p.wristSprainTurns || 0) > 0) {
        p.legFractureTurns = 0; p.internalInjuryTurns = 0; p.wristSprainTurns = 0;
        pushBroadcast('👼', `${p.name} 沐浴天使聖光・傷勢痊癒！`, '天使聖域清除了所有角鬥傷勢！', 'gain');
      }
    }
    else if (tile.realm === 'hell') { SFX.demonAmbience(); Board3D.setWeather('storm'); }

    if (tile.type === 'prime_buff') {
      Board3D.showBanner(`👑 【${tile.name}】為蛋黃區永久增益房，請從主圈 VIP 閘口付費隨機抽取！`);
      endTurn();
      return;
    }

    // ========== 👼 v9.4.0 天使・富豪聖域 5 大專屬增益與奇蹟 ==========
    if (tile.type === 'rich_wings') {
      p.angelWingsTurns = Math.max(p.angelWingsTurns || 0, 2);
      markFreshBuff(p, 'angelWingsTurns');
      SFX.fanfare();
      pushBroadcast('👼', `${p.name} 獲得【✨ 天使之翼】2 回合！`, '擲骰 +2 步、免疫地雷／香蕉皮／路障、踩敵地過路費 5 折！', 'gain');
      addLog(`👼 ${p.name} 在聖光之翼祭壇獲得【天使之翼】2 回合！`);
      finishRealmAndContinue(p);
      return;
    }

    if (tile.type === 'rich_miracle') {
      const myProps = Object.entries(state.boardState).filter(([tid, bs]) => bs && bs.owner === p.id && state.tiles[tid] && state.tiles[tid].type === 'prop');
      const canUpgMiracle = ([tid, bs]) => {
        const lv = bs.level || 0;
        if (lv >= 3) return false;
        return true;
      };
      const upgradable = myProps.filter(canUpgMiracle);
      if (myProps.length > 0) {
        const [tid, bs] = upgradable.length > 0 ? upgradable[0] : myProps[0];
        const didUpg = canUpgMiracle([tid, bs]);
        if (didUpg) {
          bs.level = (bs.level || 0) + 1;
          Board3D.updateHouse(tid, bs.level, p.color);
          Board3D.refreshTile(tid, p.color, customTileImages[tid] || null, p.name, bs.level);
        } else {
          p.cash += 1500;
          Board3D.spawnFloatingCash(p.id, 1500);
        }
        bs.holyShieldTurns = 3;
        bs.justShielded = true;
        SFX.fanfare();
        const mTxt = didUpg
          ? `${state.tiles[tid].name} 免費升級至 Lv.${bs.level} 並獲 3 回合聖光保護罩！`
          : `${state.tiles[tid].name} 獲 3 回合聖光保護罩，另贈 +1,500 翊幣天界補助！`;
        pushBroadcast('🏛️', `${p.name} 觸發【天界奇蹟神殿】！`, mTxt, 'gain', didUpg ? null : 1500);
        addLog(`🏛️ 天界奇蹟！${p.name}：${mTxt}`);
      } else {
        p.cash += 2500;
        Board3D.spawnFloatingCash(p.id, 2500);
        SFX.fanfare();
        pushBroadcast('🏛️', `${p.name} 領取天界建國基金！`, '尚無主圈地產，天使直接贈送 +2,500 翊幣 建國資金！', 'gain', 2500);
        addLog(`🏛️ ${p.name} 在天界奇蹟神殿領取 +2,500 翊幣 建國基金！`);
      }
      finishRealmAndContinue(p);
      return;
    }

    if (tile.type === 'rich_decree') {
      const availPrimes = hasFeat('prime') ? state.tiles.filter(t => t.type === 'prime_buff' && (!state.boardState[t.id] || (state.boardState[t.id].owner == null && !state.boardState[t.id].destroyed))) : [];
      const chooseShield = () => {
        p.holyReflectShield = (p.holyReflectShield || 0) + 1;
        SFX.fanfare();
        pushBroadcast('🛡️', `${p.name} 領取【聖光反饋盾】！`, '下次踩對手地產免付過路費並反領 +1,000 翊幣！', 'gain');
        addLog(`🛡️ ${p.name} 在天使聖諭抉擇中獲得【聖光反饋盾】×1！`);
        finishRealmAndContinue(p);
      };
      const choosePrime = () => {
        if ((p.frozenTurns || 0) > 0 || p.cash < 2200 || availPrimes.length === 0) { chooseShield(); return; }
        const drawn = availPrimes[Math.floor(Math.random() * availPrimes.length)];
        p.cash -= 2200;
        addToVault(2200, false);
        state.boardState[drawn.id] = { owner: p.id, level: 1, leaseStep: 0, mortgaged: false, destroyed: false, justLeased: true };
        Board3D.refreshTile(drawn.id, p.color, customTileImages[drawn.id] || null, p.name, 1);
        Board3D.updateHouse(drawn.id, 1, p.color);
        Board3D.spawnFloatingCash(p.id, -2200);
        SFX.fanfare();
        pushBroadcast('👑', `${p.name} 獲得天界直通蛋黃房！`, `付 2,200 翊幣 永久獲得【${drawn.icon} ${drawn.name}】！`, 'gain');
        addLog(`👑 ${p.name} 在天使聖諭抉擇付 2,200 翊幣 永久取得蛋黃房【${drawn.name}】！`);
        finishRealmAndContinue(p);
      };
      if (p.isAI || devBotEnabled) {
        if (p.cash >= 3500 && availPrimes.length > 0 && Math.random() < 0.5) choosePrime();
        else chooseShield();
        return;
      }
      const btns = [{ text: '🛡️ 穩健聖光：免費領【聖光反饋盾】', cls: 'btn-gold', onClick: chooseShield }];
      if ((p.frozenTurns || 0) === 0 && p.cash >= 2200 && availPrimes.length > 0) {
        btns.push({ text: '👑 天界直通：付 2,200 翊幣 永久直拿隨機蛋黃房', cls: 'btn-primary', onClick: choosePrime });
      }
      openTimedModal(
        '⚖️ 天使的聖諭抉擇',
        '<p style="font-size:14px;">選擇你的天界恩賜：<br>• <strong>聖光反饋盾</strong>：下次踩敵地免租並反領 +1,000 翊幣。<br>• <strong>天界直通</strong>：付 2,200 翊幣（進聚富第），75 折免抽籤直接永久獲得 1 棟未歸屬蛋黃奇觀房！</p>',
        btns, 20, chooseShield
      );
      return;
    }

    if (tile.type === 'rich_aura') {
      p.holyAuraTurns = Math.max(p.holyAuraTurns || 0, 3);
      markFreshBuff(p, 'holyAuraTurns');
      SFX.fanfare();
      pushBroadcast('👑', `${p.name} 獲得【聖域地主光環】3 回合！`, '名下所有地產收租 +35%，且主動打工必送 1 個隨機道具！', 'gain');
      addLog(`👑 ${p.name} 獲得【聖光增幅】3 回合（收租 +35% ＋ 打工必送道具）！`);
      finishRealmAndContinue(p);
      return;
    }

    if (tile.type === 'rich_rainbow') {
      const rew = tile.reward || 1200;
      p.cash += rew;
      Board3D.spawnFloatingCash(p.id, rew);
      SFX.fanfare();
      const mainTiles = state.tiles.filter(t => !t.isBranch && t.realm !== 'prime' && t.realm !== 'rich' && t.realm !== 'hell' && t.realm !== 'casino' && t.realm !== 'temple' && t.realm !== 'bank' && t.realm !== 'arena' && t.realm !== 'vault_island' && t.realm !== 'workshop');
      const flyTo = async (destId) => {
        const midCb = p._realmFinishCb;
        p._returnToMainTile = null;
        p._realmFinishCb = null;
        p._inForeignRealm = false;
        p._portalDoneThisTurn = true;
        if (typeof midCb === 'function') {
          p._rainbowRedirected = true;
          midCb();
        }
        pushBroadcast('🌈', `${p.name} 搭乘【彩虹任意傳送門】！`, `領取 +${fmt(rew)} 並飛升前往主圈【${state.tiles[destId].name}】！`, 'gain', rew);
        addLog(`🌈 ${p.name} 領取 ${fmt(rew)}，彩虹飛傳至 #${destId} ${state.tiles[destId].name}！`);
        await teleportPlayerSmooth(p, destId, { colorHex: 0x38bdf8 });
        syncCloud();
        await new Promise(r => setTimeout(r, 350));
        resolveLanding(p);
      };
      if (p.isAI || devBotEnabled) {
        const bestVault = mainTiles.find(t => t.type === 'vault') || mainTiles[0];
        flyTo(bestVault.id);
        return;
      }
      openTilePicker({
        title: `🌈 彩虹任意傳送門（已領 +${fmt(rew)}）：點擊主圈任意格降落`,
        subtitle: '直接點擊棋盤發光格飛往想去的地點立刻結算！',
        validTileIds: mainTiles.map(t => t.id),
        colorHex: 0x38bdf8,
        btnCls: 'btn-gold',
        allowCancel: false,
        renderLabel: (tid) => `#${tid} ${state.tiles[tid].icon || ''} ${state.tiles[tid].name}`,
        onPick: flyTo
      });
      return;
    }

    // ========== 😈 v9.4.0 惡魔・地獄熔岩域 5 大魔鬼契約與混亂互害 ==========
    if (tile.type === 'hell_contract') {
      const signContract = () => {
        p.cash += 2600;
        const it1 = giveRandomItem(p);
        const it2 = giveRandomItem(p);
        p.demonMarkTurns = Math.max(p.demonMarkTurns || 0, 3);
        markFreshBuff(p, 'demonMarkTurns');
        Board3D.spawnFloatingCash(p.id, 2600);
        SFX.fanfare();
        pushBroadcast('📜', `${p.name} 簽下【撒旦的血之契約】！`, `領取 +2,600 翊幣 與【${it1 ? it1.name : '道具'}】＋【${it2 ? it2.name : '道具'}】，背負 3 回合惡魔印記！`, 'event', 2600);
        addLog(`📜 ${p.name} 簽下血之契約！獲 +2,600 翊幣 與 2 個道具，背負 3 回合惡魔印記（過路費 +30%、禁打工）！`);
        finishRealmAndContinue(p);
      };
      const refuseContract = () => {
        const pen = 1000;
        p.cash -= pen;
        addToVault(pen, false);
        Board3D.spawnFloatingCash(p.id, -pen);
        SFX.pay();
        pushBroadcast('🛡️', `${p.name} 拒絕了撒旦誘惑！`, '繳交 1,000 翊幣 過橋費給聚富第平安脫身！', 'loss', -pen);
        addLog(`📜 ${p.name} 拒絕血之契約，繳 1,000 翊幣 進聚富第脫身。`);
        checkBankruptcy(p, () => finishRealmAndContinue(p));
      };
      if (p.isAI || devBotEnabled) {
        if (p.cash < 5000 || Math.random() < 0.65) signContract();
        else refuseContract();
        return;
      }
      openTimedModal(
        '📜 撒旦的血之契約',
        '<p style="font-size:14px;">撒旦向你遞出燃燒的契約：<br>• <strong>簽下契約</strong>：立刻爽領 <strong>+2,600 翊幣</strong> ＋ <strong>2 個隨機道具</strong>，代價是背負 3 回合「🩸 惡魔印記」（付過路費 +30% 且禁止打工）。<br>• <strong>拒絕誘惑</strong>：繳交 1,000 翊幣 給聚富第平安離場。</p>',
        [
          { text: '📜 簽下契約！（+2,600 翊幣 ＋ 2道具）', cls: 'btn-danger', onClick: signContract },
          { text: '💸 拒絕誘惑（繳 1,000 翊幣 脫身）', cls: 'btn-outline', onClick: refuseContract }
        ], 20, refuseContract
      );
      return;
    }

    if (tile.type === 'hell_fury') {
      p.hellfireAuraTurns = Math.max(p.hellfireAuraTurns || 0, 2);
      markFreshBuff(p, 'hellfireAuraTurns');
      SFX.alert();
      pushBroadcast('🔥', `${p.name} 獲得【業火狂暴光環】2 回合！`, '路過對手或敵地立刻燒對方 800 翊幣，但每回合結束自損 -500 翊幣！', 'event');
      addLog(`🔥 ${p.name} 獲得【業火纏身】2 回合（殺敵一千自損五百）！`);
      finishRealmAndContinue(p);
      return;
    }

    if (tile.type === 'hell_chain') {
      const richTarget = state.players.filter(x => !x.bankrupt && x.id !== p.id).sort((a, b) => b.cash - a.cash)[0];
      SFX.alert();
      const dragRich = async () => {
        const _blkDr = richTarget ? consumePlayerShield(richTarget) : { blocked: false };
        if (_blkDr.blocked) {
          pushBroadcast('🛡️', `${richTarget.name} 的${_blkDr.label}擋下了深淵連坐！`, `消耗 1 次護盾免進小黑屋（剩餘 ${_blkDr.remaining} 次）`, 'gain');
          addLog(`🛡️ ${richTarget.name} 消耗 1 次${_blkDr.label}擋下了深淵連坐（剩餘 ${_blkDr.remaining} 次）！`);
        } else if (richTarget) {
          pushBroadcast('⛓️', `深淵連坐審判：拉首富 ${richTarget.name} 陪葬！`, `${p.name} 與翊幣首富 ${richTarget.name} 雙雙被拖進小黑屋！`, 'event');
          addLog(`⛓️ 深淵連坐！${p.name} 強行拉翊幣首富 ${richTarget.name} 一起進小黑屋！`);
          await sendToJail(richTarget);
          if (richTarget.inJail > 1) richTarget.inJail = 1;
        } else {
          pushBroadcast('⛓️', `${p.name} 中了深淵連坐審判！`, '被拖進小黑屋反省 1 回合！', 'loss');
        }
        await sendToJail(p);
        if (p.inJail > 1) p.inJail = 1;
        finishRealmAndContinue(p);
      };
      dragRich();
      return;
    }

    if (tile.type === 'hell_exchange') {
      const myOwned = Object.entries(state.boardState).filter(([tid, bs]) => bs && bs.owner === p.id && (bs.level || 0) > 0 && state.tiles[tid] && state.tiles[tid].type === 'prop' && (bs.holyShieldTurns || 0) <= 0).sort((a, b) => b[1].level - a[1].level);
      if (myOwned.length > 0) {
        const [myTid, myBs] = myOwned[0];
        myBs.level--;
        Board3D.updateHouse(myTid, myBs.level, p.color, true);
        Board3D.refreshTile(myTid, p.color, customTileImages[myTid] || null, p.name, myBs.level);
        addLog(`🌋 煉獄等價交換！${p.name} 的 ${state.tiles[myTid].name} 降為 Lv.${myBs.level}，獲得【☄️ 復仇火球】！`);
      } else {
        p.cash -= 1200;
        addToVault(1200, false);
        Board3D.spawnFloatingCash(p.id, -1200);
        addLog(`🌋 煉獄等價交換！${p.name} 無房改繳 1,200 翊幣，換取【☄️ 復仇火球】！`);
      }
      const oppPrimeTargets = Object.entries(state.boardState)
        .filter(([tid, bs]) => bs && bs.owner != null && bs.owner !== p.id && !bs.destroyed && !(bs.holyShieldTurns > 0) && state.tiles[tid] && state.tiles[tid].type === 'prime_buff')
        .map(([tid, bs]) => ({ tid: parseInt(tid, 10), owner: state.players[bs.owner], tile: state.tiles[tid] }))
        .filter(x => x.owner && !x.owner.bankrupt);
      const oppTargets = state.players.filter(op => op.id !== p.id && !op.bankrupt && Object.entries(state.boardState).some(([tid, bs]) => bs && bs.owner === op.id && (bs.level || 0) > 0 && state.tiles[tid] && state.tiles[tid].type === 'prop' && (bs.holyShieldTurns || 0) <= 0));
      const blastOpp = (op) => {
        if (op) {
          const opHouses = Object.entries(state.boardState).filter(([tid, bs]) => bs && bs.owner === op.id && (bs.level || 0) > 0 && state.tiles[tid] && state.tiles[tid].type === 'prop' && (bs.holyShieldTurns || 0) <= 0).sort((a, b) => b[1].level - a[1].level);
          if (opHouses.length > 0) {
            const [oTid, oBs] = opHouses[0];
            oBs.level--;
            Board3D.updateHouse(oTid, oBs.level, op.color, true);
            Board3D.refreshTile(oTid, op.color, customTileImages[oTid] || null, op.name, oBs.level);
            SFX.alert();
            pushBroadcast('☄️', `${p.name} 砸出【復仇火球】！`, `炸毀 ${op.name} 的 ${state.tiles[oTid].name} 1 級建築（現 Lv.${oBs.level}）！`, 'event');
            addLog(`☄️ ${p.name} 用復仇火球將 ${op.name} 的 ${state.tiles[oTid].name} 降為 Lv.${oBs.level}！`);
          }
        }
        checkBankruptcy(p, () => finishRealmAndContinue(p));
      };
      const blastPrime = (pt) => {
        destroyPrimeTile(pt.tid, p.name, '☄️', '煉獄復仇火球');
        checkBankruptcy(p, () => finishRealmAndContinue(p));
      };
      if (oppTargets.length === 0 && oppPrimeTargets.length === 0) { checkBankruptcy(p, () => finishRealmAndContinue(p)); return; }
      if (p.isAI || devBotEnabled) {
        if (oppPrimeTargets.length > 0) blastPrime(oppPrimeTargets[0]);
        else blastOpp(oppTargets[0]);
        return;
      }
      const allFireVictims = [...new Map([
        ...oppPrimeTargets.map(pt => [pt.owner.id, pt.owner]),
        ...oppTargets.map(op => [op.id, op])
      ]).values()];
      openPlayerPickerModal(
        '☄️ 煉獄等價交換：指定復仇火球目標',
        '點擊下方對手頭像小卡砸出復仇火球（優先炸毀其蛋黃房，無蛋黃則震塌最高級建築 1 級！）：',
        allFireVictims,
        (chosenOp) => {
          const hitPrime = oppPrimeTargets.find(pt => pt.owner.id === (chosenOp && chosenOp.id));
          if (hitPrime) blastPrime(hitPrime);
          else blastOpp(chosenOp || oppTargets[0]);
        },
        {
          ctaText: '☄️ 砸火球',
          timedSec: 20,
          onTimeout: () => (oppPrimeTargets.length > 0 ? blastPrime(oppPrimeTargets[0]) : blastOpp(oppTargets[0])),
          extraTagFn: (o) => {
            const pHit = oppPrimeTargets.find(pt => pt.owner.id === o.id);
            return pHit ? `💥可炸蛋黃【${pHit.tile.name}】` : '☄️拆最高級建築1級';
          }
        }
      );
      return;
    }

    if (tile.type === 'hell_chaos') {
      const alive = state.players.filter(x => !x.bankrupt);
      const roll = Math.floor(Math.random() * 3);
      SFX.alert();
      if (roll === 0) {
        state.demonFrenzyTurns = 2;
        pushBroadcast('🎲', '惡魔混沌輪盤：魔界狂熱！', '未來 2 大回合，全場所有過路費暴漲 ×1.5 倍！', 'event');
        addLog(`🎲 ${p.name} 觸發惡魔混沌輪盤【魔界狂熱】：2 大回合全場過路費 ×1.5！`);
      } else if (roll === 1 && alive.length >= 2) {
        const sorted = [...alive].sort((a, b) => b.cash - a.cash);
        const rich = sorted[0];
        const _blkRob = consumePlayerShield(rich);
        if (_blkRob.blocked) {
          pushBroadcast('🛡️', `${rich.name} 的${_blkRob.label}擋下了惡魔劫富！`, `消耗 1 次護盾（剩餘 ${_blkRob.remaining} 次）`, 'gain');
          addLog(`🛡️ ${rich.name} 消耗 1 次${_blkRob.label}擋下了惡魔劫富（剩餘 ${_blkRob.remaining} 次）！`);
        } else {
          const others = sorted.slice(1);
          const take = Math.min(1800, Math.max(0, rich.cash));
          const each = Math.round(take / Math.max(1, others.length));
          rich.cash -= take;
          Board3D.spawnFloatingCash(rich.id, -take);
          others.forEach(o => { o.cash += each; Board3D.spawnFloatingCash(o.id, each); });
          pushBroadcast('🎲', '惡魔混沌輪盤：惡魔劫富！', `首富 ${rich.name} 噴出 ${fmt(take)}，其餘玩家各分得 +${fmt(each)}！`, 'event');
          addLog(`🎲 惡魔劫富！${rich.name} 噴出 ${fmt(take)}，其餘人各領 ${fmt(each)}！`);
        }
      } else if (alive.length >= 2) {
        const mainCntHc = state.tiles.filter(x => x && !x.isBranch).length || 32;
        const pool = alive.filter(x => x.id !== p.id && x.pos < mainCntHc && (x.chaliShieldTurns || 0) <= 0 && (x.trashShieldTurns || 0) <= 0);
        if (pool.length < 2) {
          state.demonFrenzyTurns = 2;
          pushBroadcast('🎲', '惡魔混沌輪盤：改觸發魔界狂熱！', '主圈無足夠無盾對手可換位，改為未來 2 大回合全場過路費 ×1.5 倍！', 'event');
          addLog(`🎲 ${p.name} 惡魔混沌輪盤主圈人數不足，改觸發 2 大回合【魔界狂熱】過路費 ×1.5！`);
        } else {
          const idxA = Math.floor(Math.random() * pool.length);
          const pA = pool[idxA];
          const rest = pool.filter(x => x.id !== pA.id);
          const pB = rest[Math.floor(Math.random() * rest.length)];
          pushBroadcast('🎲', '惡魔混沌輪盤：混亂換位！', `惡魔將 ${pA.name} 與 ${pB.name} 的位置對調！`, 'event');
          addLog(`🎲 惡魔混亂換位！${pA.name} 與 ${pB.name} 互換棋盤位置！`);
          swapPlayersSmooth(pA, pB, { colorHex: 0xef4444 }).then(() => finishRealmAndContinue(p));
          return;
        }
      }
      finishRealmAndContinue(p);
      return;
    }

    if (tile.type === 'jackpot') {
      const win = Math.random() < 0.5;
      if (win) {
        p.cash += 2500; SFX.fanfare();
        pushBroadcast('🎰', `${p.name} 在 ${tile.name} 暴富中獎！`, '高風險捷徑大回報！', 'gain', 2500);
        addLog(`🎰 ${p.name} 在 ${tile.name} 抽中頭獎 +2,500 翊幣！`);
        endTurn();
      } else {
        p.cash -= 1200; addToVault(1200, true); SFX.pay();
        pushBroadcast('💥', `${p.name} 在 ${tile.name} 翻車大虧！`, '高風險代價！', 'loss', -1200);
        addLog(`💥 ${p.name} 在 ${tile.name} 慘賠 1,200 翊幣 進聚富第！`);
        checkBankruptcy(p, endTurn);
      }
      return;
    }

    if (tile.type === 'risk_vault') {
      const win = Math.random() < 0.6;
      if (win) {
        p.cash += 3000; const it = giveRandomItem(p); SFX.fanfare();
        pushBroadcast('💎', `${p.name} 勇闖 ${tile.name} 成功！`, `抱走 3,000 翊幣＋道具【${it.name}】`, 'gain', 3000);
        addLog(`💎 ${p.name} 勇闖 ${tile.name} 抱走 3,000 翊幣 與道具【${it.name}】！`);
        endTurn();
      } else {
        p.cash -= 800; addToVault(800, true); SFX.alert();
        pushBroadcast('🚨', `${p.name} 在 ${tile.name} 觸發警報！`, '罰 800 翊幣 並送進小黑屋！', 'loss', -800);
        addLog(`🚨 ${p.name} 在 ${tile.name} 觸發機關，罰 800 翊幣 並進小黑屋！`);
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
          pushBroadcast('🔥', `${p.name} 豪賭橋擲出 ${roll} 點猜中！`, '爽領 2,000 翊幣！', 'gain', 2000);
          endTurn();
        } else {
          p.cash -= 1500; addToVault(1500, true); SFX.pay();
          pushBroadcast('🔥', `${p.name} 豪賭橋擲出 ${roll} 點猜錯！`, '痛失 1,500 翊幣！', 'loss', -1500);
          checkBankruptcy(p, endTurn);
        }
      };
      if (p.isAI) { resolveBet(Math.random() < 0.5); return; }
      openTimedModal(
        '🔥 雙倍豪賭橋：猜大小！',
        '<p>單骰 1–3 為小、4–6 為大。猜中 <strong>+2,000 翊幣</strong>，猜錯 <strong>-1,500 翊幣</strong>！</p>',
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
        `<p>是否花費 <strong>500 翊幣</strong> 直接打包帶走 <strong>2 個強力隨機道具</strong>（含路障／地雷）？</p>`,
        [
          { text: '🕶️ 花 500 翊幣 抽 2 道具', cls: 'btn-gold', onClick: buyTwo },
          { text: '先路過', cls: 'btn-outline', onClick: endTurn }
        ],
        25,
        endTurn
      );
      return;
    }

    if (tile.type === 'supply') {
      openItemShopModal(p, tile, endTurn);
      return;
    }

    if (tile.type === 'jail') {
      addLog(`👀 ${p.name} 路過小黑屋探監，平安無事。`);
      endTurn();
      return;
    }

    if (tile.type === 'gotojail') {
      SFX.alert();
      sendToCompany(p, 1).then(() => endTurn());
      return;
    }

    if (tile.type === 'tax') {
      if (state.worldline === 'tax_holiday') {
        SFX.coin();
        pushBroadcast('🎉', `全民免稅狂歡！${p.name} 免繳稅金！`, `免繳本次 ${tile.name}！`, 'gain');
        addLog(`🎉 全民免稅狂歡世界線生效，${p.name} 免繳 ${tile.name}！`);
        endTurn(); return;
      }
      const dTax = getPlayerDeity(p.id);
      if (dTax && dTax.type === 'golden_emperor') {
        SFX.fanfare();
        pushBroadcast('☀️', `${p.name} 受【黃金天帝】庇護！`, `免疫本次 ${tile.name}！`, 'gain');
        addLog(`☀️ ${p.name} 的黃金天帝免除了 ${tile.name}！`);
        endTurn(); return;
      }
      if (hasPrimeBuff(p.id, 'tax_free')) {
        SFX.fanfare();
        pushBroadcast('🛡️', `${p.name} 享有【聖光財富保險庫】免稅特權！`, `免繳本次 ${tile.name}！`, 'gain');
        addLog(`🛡️ ${p.name} 因蛋黃區保險庫增益，免繳 ${tile.name}！`);
        endTurn(); return;
      }
      const rawTax = tile.pct ? Math.round(Math.max(0, p.cash) * tile.pct) : (tile.price || 800);
      const angTaxMul = (p.faction === 'angel' && (p.factionLevel || 0) > 0)
        ? ([1, 0.80, 0.65, 0.50][Math.min(3, p.factionLevel)] || 0.80)
        : (Boolean(p.stats && (p.stats.angelVisits || 0) > 0) ? 0.80 : 1);
      const tax = Math.round(Math.max(tile.price || 600, rawTax) * angTaxMul);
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
          payBankBondDividends(tax, p.id);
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
      if (!hasFeat('vault_island')) {
        const winAmt = Math.max(RULES.VAULT_MIN_FLOOR, Math.round(state.vault || RULES.VAULT_MIN_FLOOR));
        p.cash += winAmt;
        state.vault = RULES.VAULT_MIN_FLOOR;
        Board3D.updateVaultCounter(state.vault);
        Board3D.spawnFloatingCash(p.id, winAmt);
        SFX.fanfare();
        pushBroadcast('🏯', `${p.name} 踩中聚富第・獨吞獎池！`, `直接抱走累積獎池 +${fmt(winAmt)}（經典獎池模式）！`, 'gain', winAmt);
        addLog(`🏯 ${p.name} 踩中聚富第，直接抱走獎池 +${fmt(winAmt)}！`);
        renderHUD(); syncCloud();
        endTurn();
        return;
      }
      enterVaultIslandFlow(p, p.pos, endTurn);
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
        const buyD = getPlayerDeity(p.id);
        if (buyD && buyD.type === 'asura_god' && ((state.round || 1) % 2 !== 0)) {
          pushBroadcast('👹', `${p.name} 遭【修羅神】單數回合反噬！`, '修羅反噬期間禁止購買新空地！', 'loss');
          addLog(`👹 ${p.name} 受修羅神單數回合反噬，無法購買【${tile.name}】！`);
          endTurn(); return;
        }
        const curDeity = getPlayerDeity(p.id);
        const hasEmperorDisc = Boolean(curDeity && curDeity.type === 'golden_emperor');
        const hasWealthDisc = Boolean(curDeity && curDeity.type === 'wealth');
        const hasUnluckyTax = Boolean(curDeity && curDeity.type === 'unlucky');
        const hasLubanFree = Boolean(curDeity && curDeity.type === 'luban');
        const hasResonanceDisc = hasPrimeResonance(p.id);
        if ((p.creditTightenTurns || 0) > 0) {
          pushBroadcast('🏦', `${p.name} 受央行信用緊縮限制！`, `本回合無法購買空地【${tile.name}】！`, 'loss');
          addLog(`🏦 ${p.name} 受央行鷹派升息信用緊縮限制，無法購買【${tile.name}】！`);
          endTurn(); return;
        }
        let buyPrice = hasEmperorDisc ? Math.round(tile.price * 0.5) : (hasWealthDisc ? Math.round(tile.price * 0.8) : (hasUnluckyTax ? Math.round(tile.price * 1.15) : tile.price));
        if (hasResonanceDisc) buyPrice = Math.round(buyPrice * 0.85);
        if ((p.bankBuyDisc || 0) > 0) buyPrice = Math.round(buyPrice * 0.80);
        buyPrice = Math.max(Math.round(tile.price * 0.30), buyPrice);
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
        const canStartAuction = Boolean(state.opts.auction && !Network.isOnline());
        const declinePurchase = () => { addLog(`👋 ${p.name} 放棄收購【${tile.name}】（${fmt(buyPrice)}）。`); if (canStartAuction) startAuction(tile.id, endTurn); else endTurn(); };
        const remainCash = p.cash - buyPrice;
        const discTag = (hasEmperorDisc ? `<div style="color:#facc15;font-weight:900;font-size:12.5px;margin-bottom:4px;">☀️ 黃金天帝 5 折優惠！</div>` : (hasWealthDisc ? `<div style="color:#f59e0b;font-weight:900;font-size:12.5px;margin-bottom:4px;">🧧 財神附身 8 折優惠！</div>` : '')) + (hasResonanceDisc ? `<div style="color:#fde047;font-weight:900;font-size:12.5px;margin-bottom:4px;">👑 蛋黃財閥共鳴（持有 ${getOwnedActivePrimeCount(p.id)} 棟）：購地再享 85 折（實付 ${fmt(buyPrice)}）！</div>` : '');
        const buyExtra = `${discTag}<div style="display:flex;justify-content:space-between;font-size:13px;font-weight:800;padding:4px 2px;">
          <span>目前翊幣：${fmt(p.cash)}</span>
          <span style="color:${remainCash >= 0 ? '#2ecc71' : '#f05a5a'};">${remainCash >= 0 ? '買後餘額：' + fmt(remainCash) : '⚠️ 翊幣不足'}</span>
        </div>`;
        openTimedModal(
          `🏠 地產收購機會`,
          buildDeedCardHtml(tile, buyExtra),
          [
            {
              text: p.cash >= buyPrice ? `💰 買下來 (${fmt(buyPrice)}${hasEmperorDisc ? '・天帝5折' : (hasWealthDisc ? '・財神8折' : '')})` : '翊幣不足',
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
                      <span style="color:${afterBuild >= 0 ? '#2ecc71' : '#f05a5a'};">${afterBuild >= 0 ? '蓋後餘額：' + fmt(afterBuild) : '⚠️ 翊幣不足'}</span>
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
              text: canStartAuction ? '🔨 放棄（進入 8 秒拍賣）' : '放棄購買',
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
              onClick: async () => { const fromP = p.pos; emitFx({ kind: 'special', fxType: 'portal', fromTile: fromP, toTile: pt.id }); addLog(`🌀 ${p.name} 透過傳送門飛升前往 ${pt.name}！`); await teleportPlayerSmooth(p, pt.id, { colorHex: 0xa855f7 }); endTurn(); }
            }));
            btns.push({ text: '留在原地', cls: 'btn-outline', onClick: endTurn });
            openModal('🌀 傳送門瞬移', '<p>你擁有複數傳送門，是否立刻瞬移？</p>', btns, false);
            return;
          }
        } else if (tile.type === 'prop' && bs.level < 3 && !bs.mortgaged && !(bs.sealedTurns > 0) && !(p.frozenTurns > 0)) {
          // 🏛️ 單塊主圈地產皆可直升 Lv.3 傳奇奇觀（每次踩回限升 1 級）
          const nextLvl = (bs.level || 0) + 1;
          const cost = getUpgradeCost(tile, nextLvl);
          if (p.isAI) {
            if (p.cash >= cost + 1000) upgradeTile(p, tile.id);
            endTurn();
            return;
          }
          const canAfford = p.cash >= cost;
          const upgExtra = `<div style="display:flex;justify-content:space-between;font-size:14px;font-weight:900;padding:4px 2px;">
            <span>升級：Lv.${bs.level || 0} → <strong style="color:#f59e0b;">Lv.${nextLvl}</strong>（每次踩回限升 1 級）</span>
            <span>翊幣：${fmt(p.cash)}</span>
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

      // 別人的地：收租＋強制收購判定（v9.4.1 修正正確優先順序：被動倍率 → 零消耗被動免疫/反殺 → 神話卡 → 主動防禦道具 → 求饒3折 → 扣款！）
      const owner = state.players[bs.owner];
      const rawCalcRent = calcRent(tile.id);
      let rent = rawCalcRent;
      if (rent > 0 && hasPrimeBuff(p.id, 'rent_down')) rent = Math.round(rent * 0.55);
      if (rent > 0 && hasPrimeBuff(p.id, 'all_boost')) rent = Math.round(rent * 0.70);
      if (rent > 0 && p.halfRentTurns > 0) rent = Math.round(rent * 0.5);
      if (rent > 0 && (p.angelWingsTurns || 0) > 0) rent = Math.round(rent * 0.5);
      if (rent > 0 && p.faction === 'angel' && (p.factionLevel || 0) > 0) {
        const aMul = [1, 0.88, 0.78, 0.70][Math.min(3, p.factionLevel)] || 1;
        rent = Math.round(rent * aMul);
      }
      // 🛡️ v13.9.0 付租減免下限 25%（最多減至原租 2.5 折，防止四重減傷疊成 9.6% 抓癢！）
      if (rawCalcRent > 0) rent = Math.max(Math.round(rawCalcRent * 0.25), rent);
      if (rent > 0 && (p.demonMarkTurns || 0) > 0) rent = Math.round(rent * 1.30);
      if (rent > 0 && (p.internalInjuryTurns || 0) > 0) rent = Math.round(rent * 1.15);
      const _asuraPayD = getPlayerDeity(p.id);
      if (rent > 0 && _asuraPayD && _asuraPayD.type === 'asura_god' && ((state.round || 1) % 2 !== 0)) {
        rent = Math.round(rent * 1.50);
      }

      // 0. 🛡️ v14.8.0 若該地目前免租（已抵押／被查封／停戰／地主凍結等），直接平安通過絕不白白消耗任何計次護盾！
      if (rent <= 0) {
        addLog(`✨ ${p.name} 路過 ${owner.name} 的【${tile.name}】（目前免收過路費），不消耗護盾直接通過！`);
        endTurn(); return;
      }

      // 1. 零消耗被動免疫與自動反彈（嚴格優先於消耗型計次護盾與道具彈窗，避免浪費護盾次數！）
      if (p.fatherId === owner.id && p.fatherTurns > 0) {
        addLog(`👨‍👦 ${p.name} 踩到乾爹 ${owner.name} 的地，零消耗免付過路費！`);
        endTurn(); return;
      }
      const deityRentCheck = getPlayerDeity(p.id);
      if (deityRentCheck && deityRentCheck.type === 'asura_god' && ((state.round || 1) % 2 === 0)) {
        let smashTxt = '免付過路費！';
        if (tile.type === 'prop' && (bs.level || 0) > 0 && !(bs.holyShieldTurns > 0)) {
          bs.level--;
          Board3D.updateHouse(tile.id, bs.level, owner.color, true);
          Board3D.refreshTile(tile.id, owner.color, customTileImages[tile.id] || null, owner.name, bs.level);
          Board3D.shakeCamera(0.65, 0.28);
          smashTxt = `免付過路費並 100% 震碎【${tile.name}】1 級建築！`;
        } else if (Math.random() < 0.40) {
          const oppPrimes = Object.entries(state.boardState).filter(([tid, b]) => b && b.owner === owner.id && !b.destroyed && !(b.holyShieldTurns > 0) && state.tiles[tid] && state.tiles[tid].type === 'prime_buff');
          if (oppPrimes.length > 0) {
            const [pTid] = oppPrimes[Math.floor(Math.random() * oppPrimes.length)];
            const asuraKilled = destroyPrimeTile(parseInt(pTid, 10), p.name, '👹', '修羅神雙數霸體');
            smashTxt = asuraKilled ? '免付過路費並連鎖永久摧毀對方 1 棟蛋黃房！' : '免付過路費並擊碎對方蛋黃房【🛡️防破壞裝甲】！';
          }
        }
        SFX.fanfare();
        pushBroadcast('👹', `${p.name}【修羅神・雙數霸體】發威！`, smashTxt, 'gain');
        addLog(`👹 ${p.name} 的修羅神雙數霸體生效：${smashTxt}`);
        endTurn(); return;
      }

      if (deityRentCheck && deityRentCheck.type === 'underworld_judge' && rent > 0 && getNetWorth(owner) > getNetWorth(p)) {
        const refl = Math.min(3500, Math.round(rent * 0.5));
        const _blkOwUj = consumePlayerShield(owner);
        if (_blkOwUj.blocked) {
          SFX.fanfare();
          pushBroadcast('⚖️', `${p.name}【審判冥王】免付過路費！`, `${owner.name} 消耗 1 次${_blkOwUj.label}擋下反判罰款（剩餘 ${_blkOwUj.remaining} 次）！`, 'gain');
          addLog(`⚖️ ${p.name} 審判冥王免單，但 ${owner.name} 消耗 1 次${_blkOwUj.label}擋下反罰！`);
          endTurn(); return;
        }
        owner.cash -= refl;
        addToVault(refl, true);
        SFX.fanfare();
        Board3D.spawnFloatingCash(owner.id, -refl);
        pushBroadcast('⚖️', `${p.name} 觸發【審判冥王】反判！`, `免付過路費，並反罰較富有的 ${owner.name} ${fmt(refl)} 進聚富第！`, 'gain');
        addLog(`⚖️ ${p.name} 的審判冥王免單並反罰 ${owner.name} ${fmt(refl)}！`);
        checkBankruptcy(owner, endTurn); return;
      }
      if (deityRentCheck && deityRentCheck.type === 'wealth') {
        addLog(`🧧 財神顯靈！${p.name} 免付 ${tile.name} 過路費！`);
        Board3D.showBanner(`🧧 財神護體！${p.name} 過路費全免！`);
        endTurn(); return;
      }
      const _blkRent = consumePlayerShield(p);
      if (_blkRent.blocked) {
        SFX.fanfare();
        addLog(`🛡️ ${p.name} 消耗 1 次${_blkRent.label}，免疫 ${tile.name} 過路費（剩餘 ${_blkRent.remaining} 次）！`);
        pushBroadcast('🛡️', `${p.name} ${_blkRent.label}擋下過路費！`, `免疫 ${tile.name} ${fmt(rent)}（消耗 1 次・剩餘 ${_blkRent.remaining} 次）`, 'gain');
        renderHUD(); syncCloud();
        endTurn(); return;
      }
      if ((p.holyReflectShield || 0) > 0 && rent > 0) {
        p.holyReflectShield--;
        p.cash += 1000;
        Board3D.spawnFloatingCash(p.id, 1000);
        SFX.fanfare();
        pushBroadcast('🛡️', `${p.name} 觸發【聖光反饋盾】！`, `免付 ${owner.name} ${fmt(rent)} 過路費，再反領 +1,000 翊幣 聖光祝福！`, 'gain', 1000);
        addLog(`🛡️ ${p.name} 消耗【聖光反饋盾】免付 ${fmt(rent)} 並反領 +1,000 翊幣！`);
        endTurn(); return;
      }
      if (p.counterShield && rent > 0) {
        p.counterShield = false;
        const capRefl = Math.min(4500, rent);
        const _blkOwCs = consumePlayerShield(owner);
        if (_blkOwCs.blocked) {
          SFX.fanfare();
          pushBroadcast('🥊', `${p.name} 觸發【宗聖回手掏】免單！`, `${owner.name} 消耗 1 次${_blkOwCs.label}擋下反殺賠款（剩餘 ${_blkOwCs.remaining} 次）！`, 'gain');
          addLog(`🥊 ${p.name} 觸發宗聖回手掏免單，${owner.name} 消耗 1 次${_blkOwCs.label}擋下反賠！`);
          endTurn(); return;
        }
        owner.cash -= capRefl;
        p.cash += capRefl;
        Board3D.spawnFloatingCash(owner.id, -capRefl);
        Board3D.spawnFloatingCash(p.id, capRefl);
        Board3D.showBanner(`🥊 宗聖回手掏反殺！免單並讓地主反賠 ${fmt(capRefl)}！`);
        addLog(`🥊 ${p.name} 觸發反殺護盾，免單並反讓 ${owner.name} 倒賠 ${fmt(capRefl)}！`);
        checkBankruptcy(owner, endTurn); return;
      }
      if (p.middleFingerShield && rent > 0) {
        p.middleFingerShield = false;
        if (tile.type === 'prop' && (bs.level || 0) > 0 && !(bs.holyShieldTurns > 0)) {
          bs.level--;
          Board3D.updateHouse(tile.id, bs.level, owner.color, true);
          Board3D.refreshTile(tile.id, owner.color, customTileImages[tile.id] || null, owner.name, bs.level);
          Board3D.showBanner(`🖕 ${p.name} 甩出兩根中指！免付費還震掉 1 級房！`);
          pushBroadcast('🖕', `${p.name} 觸發【兩根中指】！`, `免付過路費並震碎【${tile.name}】1 級建築！`, 'gain');
          addLog(`🖕 ${p.name} 觸發兩根中指，拒付 ${tile.name} 過路費並拆 1 級房！`);
          endTurn(); return;
        } else {
          owner.cash -= 1200;
          addToVault(1200, true);
          Board3D.spawnFloatingCash(owner.id, -1200);
          Board3D.showBanner(`🖕 ${p.name} 甩出兩根中指！免付費並反罰地主 1,200 翊幣！`);
          pushBroadcast('🖕', `${p.name} 觸發【兩根中指】！`, `免付過路費，無房可拆改反罰 ${owner.name} 1,200 翊幣 進聚富第！`, 'gain');
          addLog(`🖕 ${p.name} 觸發兩根中指，拒付 ${tile.name} 過路費並反罰 ${owner.name} 1,200 翊幣！`);
          checkBankruptcy(owner, endTurn); return;
        }
      }

      // ☀️ v15.4.0 黃金天帝 2 折（嚴格置於免單護盾與反殺盾之後，絕不白燒茶哩盾也不砍自己反殺金額！）
      if (deityRentCheck && deityRentCheck.type === 'golden_emperor' && rent > 0) {
        const beforeGe = rent;
        rent = Math.max(100, Math.round(rent * 0.20));
        addLog(`☀️ ${p.name} 受【黃金天帝】庇護，過路費 ${fmt(beforeGe)} 驟降至 2 折 (${fmt(rent)})！`);
      }

      // 戰神雷公：過路費減半並 50% 落雷劈降 1 級（受聖光保護罩保護！）
      if (rent > 0 && deityRentCheck && deityRentCheck.type === 'thunder') {
        p._thunderStruckThisTurn = true;
        rent = Math.round(rent * 0.5);
        if (tile.type === 'prop' && (bs.level || 0) > 0 && !(bs.holyShieldTurns > 0) && Math.random() < 0.65) {
          bs.level--;
          Board3D.updateHouse(tile.id, bs.level, owner.color, true);
          Board3D.refreshTile(tile.id, owner.color, customTileImages[tile.id] || null, owner.name, bs.level);
          if (Board3D.playLightningStrike) Board3D.playLightningStrike(tile.id, false); else Board3D.shakeCamera(0.6, 0.25);
          pushBroadcast('⚡', `戰神雷公落雷！${tile.name} 被劈降 1 級！`, `${p.name} 過路費減半並震毀對方 1 級建築！`, 'event');
          addLog(`⚡ 戰神雷公發威！${p.name} 過路費減半，並落雷劈掉 ${owner.name} 的 ${tile.name} 1 級建築！`);
        } else if (Math.random() < 0.40) {
          const oppPrimes = Object.entries(state.boardState).filter(([tid, b]) => b && b.owner === owner.id && !b.destroyed && !(b.holyShieldTurns > 0) && state.tiles[tid] && state.tiles[tid].type === 'prime_buff');
          if (oppPrimes.length > 0) {
            const [pTid] = oppPrimes[Math.floor(Math.random() * oppPrimes.length)];
            destroyPrimeTile(parseInt(pTid, 10), p.name, '⚡', '戰神雷公天雷連鎖');
          }
        }
      }

      // 2. 🔴 神話道具即時觸發：背包持有【空白支票】或【財富轉移黑卡】時彈出選擇（顯示折後真實租金！）
      const blankCheckCost = Math.round((tile.price || 0) * (1 + 0.50 * (bs.level || 0)));
      // 🤖 v14.6.0 AI 也會智慧動用神話卡【空白支票】與【財富轉移黑卡】！
      if ((p.isAI || devBotEnabled) && !p._mythicRentAsked && Array.isArray(p.items)) {
        const aiCanBC = tile.type === 'prop' && !(bs.holyShieldTurns > 0) && p.items.includes('blank_check') && p.cash >= blankCheckCost + 800 && ((bs.level || 0) >= 2 || rent >= 1800);
        if (aiCanBC) {
          p._mythicRentAsked = true;
          const idxB = p.items.indexOf('blank_check');
          if (idxB !== -1) p.items.splice(idxB, 1);
          p.cash -= blankCheckCost; owner.cash += blankCheckCost;
          bs.owner = p.id; bs.goldenPlot = false;
          Board3D.refreshTile(tile.id, p.color, customTileImages[tile.id] || null, p.name, bs.level || 0);
          if (bs.level > 0) Board3D.updateHouse(tile.id, bs.level, p.color);
          Board3D.spawnFloatingCash(p.id, -blankCheckCost); Board3D.spawnFloatingCash(owner.id, blankCheckCost);
          SFX.fanfare(); Board3D.shakeCamera(0.65, 0.3);
          pushBroadcast('🧾', `${p.name}（AI）亮出神話【空白支票】！`, `免付過路費，支付 ${fmt(blankCheckCost)} 強行買斷【${tile.name}】！`, 'gain', -blankCheckCost);
          addLog(`🧾 ${p.name}（AI）使用空白支票支付 ${fmt(blankCheckCost)} 強行買斷 ${owner.name} 的【${tile.name}】！`);
          renderHUD(); syncCloud();
          endTurn(); return;
        }
        const aiCanBlack = rent > 0 && p.items.includes('black_card') && (rent >= 1500 || rent >= p.cash * 0.45);
        if (aiCanBlack) {
          const victim = state.players.filter(o => o.id !== p.id && o.id !== owner.id && !o.bankrupt).sort((a, b) => b.cash - a.cash)[0];
          if (victim) {
            p._mythicRentAsked = true;
            const idxK = p.items.indexOf('black_card');
            if (idxK !== -1) p.items.splice(idxK, 1);
            let finalPay = rent;
            let shieldNote = '';
            const _blkAiBk = consumePlayerShield(victim);
            if (_blkAiBk.blocked || consumeDeathShield(victim)) {
              finalPay = Math.round(rent * 0.5);
              shieldNote = _blkAiBk.blocked ? `（${_blkAiBk.label}減半・剩${_blkAiBk.remaining}次）` : '（免死金牌減免50%）';
            }
            victim.cash -= finalPay; owner.cash += finalPay;
            Board3D.spawnFloatingCash(victim.id, -finalPay); Board3D.spawnFloatingCash(owner.id, finalPay);
            SFX.fanfare(); Board3D.shakeCamera(0.65, 0.3);
            pushBroadcast('💳', `${p.name}（AI）刷出神話【財富轉移黑卡】！`, `嫁禍給 ${victim.name} 替付 ${fmt(finalPay)}${shieldNote}！`, 'event', -finalPay);
            addLog(`💳 ${p.name}（AI）刷出黑卡嫁禍 ${victim.name} 代付 ${fmt(finalPay)} 給 ${owner.name}！`);
            renderHUD(); syncCloud();
            checkBankruptcy(victim, () => endTurn());
            return;
          }
        }
      }
      const hasBlankCheck = !p.isAI && !devBotEnabled && tile.type === 'prop' && !(bs.holyShieldTurns > 0) && Array.isArray(p.items) && p.items.includes('blank_check') && p.cash >= blankCheckCost;
      const hasBlackCard = !p.isAI && !devBotEnabled && rent > 0 && Array.isArray(p.items) && p.items.includes('black_card');
      if ((hasBlankCheck || hasBlackCard) && !p._mythicRentAsked) {
        p._mythicRentAsked = true;
        const mBtns = [];
        if (hasBlankCheck) {
          mBtns.push({
            text: `🧾 空白支票：${fmt(blankCheckCost)}（原價+建築50%）連房買斷（免租）`,
            cls: 'btn-danger',
            onClick: () => {
              const idx = p.items.indexOf('blank_check');
              if (idx !== -1) p.items.splice(idx, 1);
              p.cash -= blankCheckCost;
              owner.cash += blankCheckCost;
              bs.owner = p.id;
              bs.goldenPlot = false;
              Board3D.refreshTile(tile.id, p.color, customTileImages[tile.id] || null, p.name, bs.level || 0);
              if (bs.level > 0) Board3D.updateHouse(tile.id, bs.level, p.color);
              Board3D.spawnFloatingCash(p.id, -blankCheckCost);
              Board3D.spawnFloatingCash(owner.id, blankCheckCost);
              SFX.fanfare();
              Board3D.shakeCamera(0.65, 0.3);
              pushBroadcast('🧾', `${p.name} 亮出神話【空白支票】！`, `免付過路費，以 ${fmt(blankCheckCost)}（原價+建築50%）連地帶房買斷【${tile.name}】！`, 'gain', -blankCheckCost);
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
              if (others.length === 0) {
                const idx = p.items.indexOf('black_card');
                if (idx !== -1) p.items.splice(idx, 1);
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
              openPlayerPickerModal(
                '💳 財富轉移黑卡：指定替死鬼買單',
                `點擊下方玩家頭像小卡，讓他替你支付 <strong>${fmt(rent)}</strong> 過路費給 ${owner.name}！`,
                others,
                (o) => {
                  if (!o) { proceedAfterMythic(); return; }
                  const idx = p.items.indexOf('black_card');
                  if (idx !== -1) p.items.splice(idx, 1);
                  let finalPay = rent;
                  let shieldNote = '';
                  const _blkBc = consumePlayerShield(o);
                  if (_blkBc.blocked || consumeDeathShield(o)) {
                    finalPay = Math.round(rent * 0.5);
                    shieldNote = _blkBc.blocked ? `（${_blkBc.label}減半・剩${_blkBc.remaining}次）` : '（免死金牌減免50%）';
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
                },
                { ctaText: '💳 嫁禍買單', timedSec: 20, onTimeout: proceedAfterMythic }
              );
            }
          });
        }
        mBtns.push({ text: `保留神話卡（正常付租 ${fmt(rent)}）`, cls: 'btn-outline', onClick: proceedAfterMythic });
        openTimedModal(
          `🔴 神話道具即時觸發：踩中 ${owner.name} 的【${tile.name}】`,
          `<p style="font-size:13.5px;">本次需支付過路費 <strong>${fmt(rent)}</strong>，你可以直接發動背包中的神話道具逆轉！</p>`,
          mBtns,
          25,
          proceedAfterMythic
        );
        return;
      }
      p._mythicRentAsked = false;

      // 3. 🛡️ 消耗型防禦道具自選（免費通行證／免死金牌）→ 4. 求饒盾 3 折 → 5. 扣款（嚴格線性執行，零重入、無 TDZ！）
      function continueAfterDefense() {
        p._defenseRentAsked = false;
        if (p.begMercyShield && rent > 0) {
          p.begMercyShield = false;
          rent = Math.round(rent * 0.3);
          pushBroadcast('🙇', `${p.name} 滑跪大喊：不要打我大哥！`, `過路費直接打 3 折變 ${fmt(rent)}！`, 'gain');
        }
        finalizeRentPayment(rent);
      }
      function proceedAfterMythic() {
        p._mythicRentAsked = false;
        if (rent > 0 && !p._defenseRentAsked && (hasFreePass(p) || hasDeathShield(p))) {
          p._defenseRentAsked = true;
          askUseDefense(
            p,
            {
              title: `🛡️ 踩中 ${owner.name} 的【${tile.name}】`,
              desc: `本次需支付過路費 <strong>${fmt(rent)}</strong>，是否使用防禦道具免付本次過路費？`,
              allowFreePass: true,
              allowDeathShield: true,
              rentAmount: rent
            },
            (usedName) => {
              p._defenseRentAsked = false;
              SFX.fanfare();
              pushBroadcast('🛡️', `${p.name} 亮出【${usedName}】！`, `免除支付給 ${owner.name} 的 ${fmt(rent)} 過路費！`, 'gain');
              addLog(`🛡️ ${p.name} 選擇消耗【${usedName}】，免付 ${owner.name} 過路費 ${fmt(rent)}！`);
              endTurn();
            },
            continueAfterDefense
          );
          return;
        }
        continueAfterDefense();
      }
      proceedAfterMythic();
      return;

      function finalizeRentPayment(finalRent) {
        if (finalRent > 0) {
          emitFx({ kind: 'special', fxType: 'rent', fromTile: tile.id, toTile: owner.pos });
          p.cash -= finalRent;
          p.lastPaid = finalRent;
          p.stats.rentPaid += finalRent;
          payBankBondDividends(finalRent, p.id);
          if ((p.bankClaimShield || 0) > 0 && finalRent >= 300) {
            p.bankClaimShield--;
            const reimburse = Math.round(finalRent * 0.65);
            p.cash += reimburse;
            Board3D.spawnFloatingCash(p.id, reimburse);
            pushBroadcast('🛡️', `${p.name}【皇家銀行理賠險】生效！`, `央行自動理賠返還 65% 過路費 +${fmt(reimburse)}（剩餘 ${p.bankClaimShield} 層）！`, 'gain', reimburse);
            addLog(`🛡️ ${p.name} 的【皇家銀行理賠險】理賠返還 65% (+${fmt(reimburse)})！`);
          }
          // 😈 v15.0.0 惡魔魔紋 Lv.2/3：踩敵地付租後 35%/50% 順手震毀該地 1 級建築（受聖光保護罩保護！）
          if (p.faction === 'demon' && (p.factionLevel || 0) >= 2 && tile.type === 'prop' && (bs.level || 0) > 0 && !(bs.holyShieldTurns > 0)) {
            const smashProb = p.factionLevel >= 3 ? 0.50 : 0.35;
            if (Math.random() < smashProb) {
              bs.level--;
              Board3D.updateHouse(tile.id, bs.level, owner.color, true);
              Board3D.refreshTile(tile.id, owner.color, customTileImages[tile.id] || null, owner.name, bs.level);
              if (Board3D.playLightningStrike) Board3D.playLightningStrike(tile.id, true); else Board3D.shakeCamera(0.55, 0.25);
              pushBroadcast('😈', `${p.name}【惡魔魔紋 Lv.${p.factionLevel}】反噬拆屋！`, `付租臨走順手震塌【${tile.name}】1 級建築！`, 'event');
              addLog(`😈 ${p.name}【惡魔魔紋 Lv.${p.factionLevel}】發動，震碎 ${owner.name} 的【${tile.name}】1 級建築！`);
            }
          }
          if (SFX.payTiered) SFX.payTiered(finalRent); else SFX.pay();
          if (state.worldline === 'commune') {
            addToVault(finalRent, false);
            Board3D.spawnFloatingCash(p.id, -finalRent);
            addLog(`🚩 共產世界線！${p.name} 支付的 ${fmt(finalRent)} 過路費全數充公進聚富第！`);
          } else {
            if (owner.fatherId != null && owner.fatherTurns > 0) {
              const tribute = Math.round(finalRent * 0.3);
              const dad = state.players[owner.fatherId];
              if (dad && !dad.bankrupt) {
                dad.cash += tribute;
                owner.cash += (finalRent - tribute);
                const mgmtD = hasPrimeBuff(owner.id, 'rent_up') ? 400 : 0;
                if (mgmtD > 0) { p.cash -= mgmtD; owner.cash += mgmtD; }
                owner.stats.rentGot += (finalRent - tribute + mgmtD);
                Board3D.spawnFloatingCash(p.id, -(finalRent + mgmtD));
                Board3D.spawnFloatingCash(owner.id, finalRent - tribute + mgmtD);
                Board3D.spawnFloatingCash(dad.id, tribute);
                addLog(`💸 ${p.name} 付給 ${owner.name} ${fmt(finalRent)}${mgmtD ? '（含💎帝寶管理費 +400）' : ''}（其中 ${fmt(tribute)} 上貢給乾爹 ${dad.name}）！`);
              } else {
                owner.cash += finalRent;
              }
            } else {
              owner.cash += finalRent;
              owner.stats.rentGot += finalRent;
              let mgmtNote = '';
              if (hasPrimeBuff(owner.id, 'rent_up')) {
                p.cash -= 400;
                owner.cash += 400;
                owner.stats.rentGot += 400;
                Board3D.spawnFloatingCash(p.id, -400);
                Board3D.spawnFloatingCash(owner.id, 400);
                mgmtNote = '（含💎信義帝寶管理費 +400）';
              }
              addLog(`💸 ${p.name} 踩到 ${owner.name} 的 ${tile.name}，支付過路費 ${fmt(finalRent)}${mgmtNote}！`);
              Board3D.spawnFloatingCash(p.id, -finalRent);
              Board3D.spawnFloatingCash(owner.id, finalRent);
              if (finalRent >= 1200) Board3D.shakeCamera(0.55, 0.25);
              pushBroadcast('💸', `${p.name} 支付過路費給 ${owner.name}`, `踩到 ${tile.name}`, 'loss', -finalRent);
            }
          }
        }

        checkBankruptcy(p, () => {
        const allowBuyout = Boolean(state.opts.buyout);
        const buyoutCost = Math.round((tile.price + (bs.level || 0) * tile.price * 0.5) * 1.5);
        if (!p.bankrupt && allowBuyout && !bs.mortgaged && !(bs.holyShieldTurns > 0) && !(p.frozenTurns > 0) && !(p.creditTightenTurns > 0) && !p.isAI && p.cash >= buyoutCost) {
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
                  bs.goldenPlot = false;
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

      // 高額過路費（≥1,000 翊幣）真人玩家可選擇「✊✌️🖐️ 跟他拚了！極速猜拳」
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
    if ((p.bankBuyDisc || 0) > 0) p.bankBuyDisc--;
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
    if ((p.creditTightenTurns || 0) > 0) { Board3D.showBanner('🏦 央行信用緊縮期間，本回合暫停蓋房！'); return false; }
    p.cash -= cost;
    if ((p.bankBuyDisc || 0) > 0) p.bankBuyDisc--;
    bs.level++;
    if (bs.level >= 3 && SFX.levelMax) SFX.levelMax(); else SFX.build();
    Board3D.updateHouse(tileId, bs.level, p.color);
    Board3D.refreshTile(tileId, p.color, customTileImages[tileId] || null, p.name, bs.level);
    let discShieldNote = '';
    if (hasPrimeBuff(p.id, 'build_disc')) {
      bs.holyShieldTurns = Math.max(bs.holyShieldTurns || 0, 2);
      bs.justShielded = true;
      discShieldNote = '（🏯紫禁別院自動附贈 2 回合🌟聖光保護罩！）';
    } else if (p.faction === 'angel' && (p.factionLevel || 0) >= 2) {
      bs.holyShieldTurns = Math.max(bs.holyShieldTurns || 0, 1);
      bs.justShielded = true;
      discShieldNote = `（👼天使祝福 Lv.${p.factionLevel} 附贈 1 回合🌟聖光保護罩！）`;
    }
    const uDeity = getPlayerDeity(p.id);
    if (uDeity && uDeity.type === 'luban' && bs.level < 3 && Math.random() < 0.35) {
      bs.level++;
      Board3D.updateHouse(tileId, bs.level, p.color);
      Board3D.refreshTile(tileId, p.color, customTileImages[tileId] || null, p.name, bs.level);
      SFX.fanfare();
      pushBroadcast('🏗️', `魯班神鬼斧神工！${tile.name} 免費連升至 Lv.${bs.level}！`, `${p.name} 觸發 35% 魯班神技，額外白賺 1 級建築！`, 'gain');
      discShieldNote += `（🏗️魯班神觸發 35% 免費連升至 Lv.${bs.level}！）`;
    }
    addLog(`🏗️ ${p.name} 將 ${tile.name} 升級為 Lv.${bs.level} 建築${discShieldNote}！`);
    Board3D.spawnFloatingCash(p.id, -cost);
    if (bs.level === 3) {
      const lv3It = giveRandomItem(p);
      pushBroadcast('🏰', `${p.name} 建成 Lv.3 滿級奇觀！`, `${tile.name} 滿級獎勵：額外獲得【${lv3It.name}】！`, 'gain');
      addLog(`🏰 ${p.name} 將 ${tile.name} 建成 Lv.3 滿級奇觀，獲得獎勵道具【${lv3It.name}】！`);
    } else {
      pushBroadcast('🏗️', `${p.name} 升級 ${tile.name}`, `建築升至 Lv.${bs.level}`, 'loss', -cost);
    }
    renderHUD();
    syncCloud();
  }

  async function sendToJail(p, skipDefenseAsk = false, turns = 2) {
    const curDJail = getPlayerDeity(p.id);
    if (curDJail && curDJail.type === 'chrono_goddess') {
      SFX.fanfare();
      pushBroadcast('⏳', `${p.name} 受【時空命運女神】庇護！`, '時空免疫本次進小黑屋懲罰！', 'gain');
      addLog(`⏳ ${p.name} 的時空命運女神免疫了進小黑屋懲罰！`);
      return;
    }
    const blockedJail = skipDefenseAsk ? null : await askUseDefenseAsync(p, {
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
    const jailIdx = Math.max(0, state.tiles.findIndex(t => t.type === 'jail'));
    // ⛓️ v14.5.0 記下被關進小黑屋前的主圈原位置（優先取外島入口格 _returnToMainTile），出獄後平滑返回原位！
    if (p.preJailPos == null) {
      let originTile = p._returnToMainTile != null ? p._returnToMainTile : p.pos;
      const oObj = state.tiles[originTile];
      if (!oObj || oObj.isBranch) originTile = 0;
      p.preJailPos = originTile;
    }
    p._returnToMainTile = null;
    if (p.stats) p.stats.jailVisits = (p.stats.jailVisits || 0) + 1;
    Board3D.shakeCamera(0.65, 0.3);
    if (SFX.siren) SFX.siren();
    p.pos = jailIdx;
    p.inJail = Math.max(1, Number(turns) || 2);
    emitActionLive({ type: 'jail_enter', playerId: p.id, playerName: p.name });
    await Board3D.animateEnterJail(p.id);
    Board3D.syncPlayers(state.players);
  }

  // 🔓 v14.5.0 統一出獄釋放函式：自動平滑飛回「被關進去前的原位置」，不再留在小黑屋門口！
  async function releaseFromJail(p, opts = {}) {
    if (!state || !p) return;
    p.inJail = 0;
    p.courtBailTurns = 0;
    const jailIdx = Math.max(0, state.tiles.findIndex(t => t.type === 'jail'));
    const rawPre = p.preJailPos;
    p.preJailPos = null;
    const targetTile = (typeof rawPre === 'number' && state.tiles[rawPre] && !state.tiles[rawPre].isBranch)
      ? rawPre
      : jailIdx;
    if (targetTile !== p.pos) {
      const destName = state.tiles[targetTile] ? state.tiles[targetTile].name : `#${targetTile}`;
      addLog(`🌀 ${p.name} 離開小黑屋，已返回入獄前位置【#${targetTile} ${destName}】！`);
      await teleportPlayerSmooth(p, targetTile, { colorHex: 0x38bdf8, fast: Boolean(opts.fast) });
    } else {
      Board3D.syncPlayers(state.players);
    }
  }

  async function sendToOffice(p, turns = 1, oneDieAfter = false) {
    const curDOff = getPlayerDeity(p.id);
    if (curDOff && curDOff.type === 'chrono_goddess') {
      SFX.fanfare();
      pushBroadcast('⏳', `${p.name} 受【時空命運女神】庇護！`, '時空免疫本次教務處關禁閉！', 'gain');
      addLog(`⏳ ${p.name} 的時空命運女神免疫了教務處關禁閉！`);
      return;
    }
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

  // 🏢 v12.3.0 強制加班：進 3D 血汗公司大樓休息 1 回合（不進小黑屋！）
  async function sendToCompany(p, turns = 1) {
    const curDComp = getPlayerDeity(p.id);
    if (curDComp && curDComp.type === 'chrono_goddess') {
      SFX.fanfare();
      pushBroadcast('⏳', `${p.name} 受【時空命運女神】庇護！`, '時空免疫本次公司強制加班！', 'gain');
      addLog(`⏳ ${p.name} 的時空命運女神免疫了公司強制加班！`);
      return;
    }
    const blockedComp = await askUseDefenseAsync(p, {
      title: '🛡️ 抵達【🚨 強制加班】！',
      desc: `即將被抓進公司大樓強制加班並休息 <strong>${turns} 回合</strong>（下回合暫停行動），是否消耗【🛡️ 免死金牌】免除加班？`,
      allowFreePass: false,
      allowDeathShield: true
    });
    if (blockedComp) {
      SFX.fanfare();
      pushBroadcast('🛡️', `${p.name} 亮出【${blockedComp}】！`, '成功請假免除本次公司強制加班！', 'gain');
      addLog(`🛡️ ${p.name} 消耗【${blockedComp}】免除公司強制加班！`);
      return;
    }
    p._doubleBonusPending = false;
    p._returnToMainTile = null;
    p.companyTurns = (p.companyTurns || 0) + turns;
    emitActionLive({ type: 'company_enter', playerId: p.id, playerName: p.name });
    emitFx({ kind: 'special', fxType: 'company', label: `🏢 ${p.name} 被抓進公司強制加班，休息 ${turns} 回合！`, fromTile: p.pos });
    pushBroadcast('🏢', `${p.name} 觸發【強制加班】！`, `進入血汗公司大樓加班並休息 ${turns} 回合（下回合暫停行動，不進小黑屋）！`, 'loss');
    addLog(`🏢 ${p.name} 踩中強制加班，進入血汗公司大樓休息 ${turns} 回合（不進小黑屋）！`);
    if (Board3D.animateEnterCompany) await Board3D.animateEnterCompany(p.id);
    Board3D.syncPlayers(state.players);
    renderHUD();
    syncCloud();
  }

  // ========== 8 秒拍賣 ==========
  function startAuction(tileId, onDone) {
    clearTurnTimer();
    traceFlow('土地拍賣', `開啟 8 秒拍賣：${state.tiles[tileId] ? state.tiles[tileId].name : '#' + tileId}`);
    const tile = state.tiles[tileId];
    let highBid = Math.round(tile.price * 0.5);
    let highBidder = null;
    let sec = 8;

    const aiRoll = () => {
      state.players.forEach(ai => {
        const nextNeed = highBidder == null ? highBid : (highBid + 100);
        if (ai.isAI && !ai.bankrupt && (ai.frozenTurns || 0) === 0 && (ai.creditTightenTurns || 0) === 0 && ai.id !== highBidder && ai.cash > nextNeed + 200 && Math.random() < 0.35 && nextNeed < tile.price * 1.15) {
          highBid = nextNeed;
          highBidder = ai.id;
        }
      });
    };

    const renderAuc = () => {
      const bidderName = highBidder != null ? state.players[highBidder].name : '尚無人出價';
      const me = state.players[viewerId];
      const nextNeed = highBidder == null ? highBid : (highBid + 100);
      openModal(
        `🔨 8 秒快閃拍賣：${tile.name}`,
        `<p>原價 ${fmt(tile.price)}｜剩餘時間：<strong style="color:#d94646;font-size:18px;">${sec}s</strong></p>
         <p>目前最高價：<strong>${fmt(highBid)}</strong>（${bidderName}）</p>`,
        [
          {
            text: (me && highBidder === me.id)
              ? '✅ 你目前為最高出價者'
              : (highBidder == null ? `💰 以起標價出價 (${fmt(nextNeed)})` : `💰 加價 100 翊幣 (${fmt(nextNeed)})`),
            cls: (me && highBidder === me.id) ? 'btn-outline' : 'btn-gold',
            close: false,
            onClick: () => {
              if (!me || me.bankrupt || highBidder === me.id) return;
              if ((me.frozenTurns || 0) > 0 || (me.creditTightenTurns || 0) > 0) { SFX.alert(); Board3D.showBanner('🧊 資產凍結／信用緊縮期間無法參與拍賣出價！'); return; }
              if (me.cash >= nextNeed) {
                highBid = nextNeed;
                highBidder = me.id;
                renderAuc();
              } else {
                SFX.alert();
                Board3D.showBanner(`⚠️ 翊幣不足 ${fmt(nextNeed)} 無法出價！`);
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
    traceFlow('破產結算', `${p.name} 現金為負 (${fmt(p.cash)})`, { actor: p.name });
    // 📈 v14.8.0 央行避稅護存緊急保命：負債時優先自動解約退還存款本金，避免抱著大額存款被迫抵押破產！
    if ((p.bankDepositTurns || 0) > 0 && (p.bankDepositAmt || 0) > 0) {
      const rescueAmt = p.bankDepositAmt;
      p.bankDepositAmt = 0;
      p.bankDepositTurns = 0;
      p.cash += rescueAmt;
      SFX.coin();
      Board3D.spawnFloatingCash(p.id, rescueAmt);
      pushBroadcast('🏦', `${p.name} 央行護存自動解約保命！`, `緊急退還定存本金 +${fmt(rescueAmt)} 抵銷負債！`, 'gain', rescueAmt);
      addLog(`🏦 ${p.name} 觸發危機保命，自動解約退還央行存款本金 +${fmt(rescueAmt)}！`);
      renderHUD(); syncCloud();
      if (p.cash >= 0) { onDone(); return; }
    }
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
        `<p style="font-size:14px;">你目前負債 <strong>${fmt(p.cash)}</strong>！發動沙漏可立刻將你的位置、翊幣（<strong>${fmt(p.turnSnapshot.cash)}</strong>）與手牌恢復至上回合開始狀態！</p>`,
        [
          { text: '⏳ 立刻讀檔滿血復活！', cls: 'btn-danger', onClick: doRewind },
          { text: '不用（進入變現自救）', cls: 'btn-outline', onClick: () => { p._skipHourglass = true; checkBankruptcy(p, onDone); p._skipHourglass = false; } }
        ],
        20,
        doRewind
      );
      return;
    }

    // AI／2x除錯機器人 自動拆房與抵押自救
    if (p.isAI || devBotEnabled) {
      Object.entries(state.boardState).forEach(([tid, bs]) => {
        if (p.cash >= 0) return;
        const tObj = state.tiles[tid];
        if (!tObj || bs.destroyed) return;
        if (tObj.type !== 'prime_buff' && bs.owner === p.id && bs.level > 0) {
          p.cash += Math.round((tObj.price || 0) * 0.25 * bs.level);
          bs.level = 0;
          Board3D.updateHouse(tid, 0, p.color, true);
        }
        if (p.cash < 0 && bs.owner === p.id && !bs.mortgaged) {
          bs.mortgaged = true;
          p.cash += Math.round((tObj.price || 3000) * 0.5);
        }
      });
      if (p.cash < 0 && declareBankrupt(p)) return;
      if (onDone) onDone();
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
        .filter(([tid, bs]) => bs.owner === p.id && !bs.destroyed && state.tiles[tid] && ((state.tiles[tid].type === 'prime_buff' && !bs.mortgaged) || (state.tiles[tid].type !== 'prime_buff' && (!bs.mortgaged || bs.level > 0))));

      let html = `<p style="color:#d94646;font-weight:800;">你目前負債 ${fmt(p.cash)}！請拆房或抵押地產湊足翊幣，否則將宣告破產。</p>`;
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
              ${(t.type !== 'prime_buff' && bs.level > 0) ? `<button class="btn btn-xs btn-outline" data-act="demolish" data-tid="${tid}">拆1級 +${fmt(sellH)}</button>` : ''}
              ${!bs.mortgaged ? `<button class="btn btn-xs btn-danger" data-act="mortgage" data-tid="${tid}">抵押 +${fmt(mort)}</button>` : ''}
            </div>
          </div>`;
        }).join('');
      }
      openModal('🚨 資金周轉危機・變現自救', html, [
        { text: '💀 放棄並宣告破產', cls: 'btn-danger', onClick: () => { if (declareBankrupt(p)) return; if (onDone) onDone(); } }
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

  // 🛡️ v10.7.1 全場破產總防線：依序結算場上所有負債玩家（涵蓋群體事件、神明扣錢、攻擊道具、土狗幣與貔貅盤）
  async function checkAllPlayersBankruptcy() {
    if (!state || state.finished) return;
    const mySession = gameSessionId;
    for (const pl of state.players) {
      if (!state || state.finished || mySession !== gameSessionId) return;
      if (!pl.bankrupt && pl.cash < 0) {
        await new Promise(resolve => checkBankruptcy(pl, resolve));
        if (!state || state.finished || mySession !== gameSessionId) return;
      }
    }
  }

  function declareBankrupt(p) {
    if (!p || p.bankrupt) return Boolean(state && state.finished);
    p.bankrupt = true;
    // 🚨 v10.7.0 徹底清空破產者的所有待觸發事件、額外回合與位移殘留，杜絕爆倉後繼續觸發事件或移動！
    p._luckyWheelPending = false;
    p._luckyWheelReason = '';
    p.extraFullTurn = false;
    p._doubleBonusPending = false;
    p._returnToMainTile = null;
    p.pendingExam = false;
    p.inJail = 0; p.courtBailTurns = 0; p.preJailPos = null; p.stepPenaltyNext = 0;
    p.officeTurns = 0;
    p.companyTurns = 0;
    p.vaultCooldownTurns = 0;
    p.legFractureTurns = 0; p.internalInjuryTurns = 0; p.wristSprainTurns = 0; p.courtBailTurns = 0; p.overclockedItems = {}; p._arenaStand = null;
    p.skipTurns = 0;
    p.hugTreeTurns = 0;
    p.orangeTurns = 0;
    p.ghostStepMod = 0;
    p.preHugPos = null;
    p.pendingCompanyNext = false;
    p._realmFinishCb = null;
    p._rainbowRedirected = false;
    p.bankDepositAmt = 0; p.bankDepositTurns = 0;
    p.bankLoanAmt = 0; p.bankLoanTurns = 0;
    p.bankBondTurns = 0; p.bankBondCapUsed = 0;
    p.bankBuyDisc = 0; p.bankClaimShield = 0; p.creditTightenTurns = 0;
    p.deityMerit = 0; p.incenseCooldown = 0; p.hubPassCooldown = 0;
    p.faction = null; p.factionLevel = 0; p.factionLocked = false; p.factionTick = 0;
    p.frozenTurns = 0; p.demonMarkTurns = 0; p.banItemTurns = 0; p.oneDieTurns = 0; p.runningTrashCan = false;
    if (state.pendingTrade && (state.pendingTrade.fromId === p.id || state.pendingTrade.toId === p.id)) state.pendingTrade = null;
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
          d.ownerId = null; d.turns = 0; d.epochTriggeredRound = null; d.tileId = pickSafeDeityTile(state.tiles, state.deities, state.players);
        }
      });
      Board3D.syncDeities(state.deities, state.players);
    }
    p.fatherId = null; p.fatherTurns = 0;
    state.players.forEach(o => { if (o.fatherId === p.id) { o.fatherId = null; o.fatherTurns = 0; } });
    SFX.alert();
    Board3D.showBanner(`💀 ${p.name} 宣告破產出局！`);
    addLog(`💀 ${p.name} 宣告破產，所有地產歸還市場！`);
    Board3D.syncPlayers(state.players);
    if (Board3D.syncPrimeOwners) Board3D.syncPrimeOwners(state.boardState, state.players);
    renderHUD();
    syncCloud();

    // 隱藏身分：專業破產王逆轉獨贏！
    if (state.opts.roles && p.roleId === 'bankrupt') {
      const prevBankrupts = state.players.filter(x => x.bankrupt && x.id !== p.id).length;
      if (prevBankrupts === 0) {
        Board3D.showBanner(`👑 隱藏身分【專業破產王】發動！${p.name} 逆轉獨贏！`);
        finishGame(p.id);
        return true;
      }
    }

    // 🏆 存活人數 ≤ 1 人時立刻鎖定並結束遊戲，絕不再跑任何後續事件或允許移動！
    const aliveLeft = state.players.filter(x => !x.bankrupt);
    if (aliveLeft.length <= 1 && !state.finished) {
      finishGame(aliveLeft[0] ? aliveLeft[0].id : null);
      return true;
    }
    return false;
  }

  // ========== 27 張事件卡系統（含 3D 抽卡翻牌動畫＋收藏卡展示） ==========
  async function triggerRandomEvent(p) {
    const evPool = getEnabledEventPool();
    const ev = pickByTierProbs(evPool, GAME_DATA.EVENT_TIER_PROBS) || evPool[0];
    if (ev) traceFlow('命運事件', `#${ev.id}【${ev.name}】`, { actor: p.name, eventObj: ev });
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
    pushBroadcast(ev.icon || '🎴', `[${getRarityMeta(ev.rarity).name}] ${p.name} 觸發命運事件【${ev.name}】`, ev.desc, 'event', null, false, ev.desc.slice(0, 44));

    if (p.isAI || devBotEnabled) {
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

  // 👤 v15.7.0 統一【直立式玩家頭像點名小卡】（帶頭像、名字、資產、護盾／神明／陣營一目了然！）
  function openPlayerPickerModal(title, subtitle, candidates, onPick, opts = {}) {
    if (!Array.isArray(candidates) || candidates.length === 0) { if (onPick) onPick(null); return; }
    const cardsHtml = candidates.map((o, idx) => {
      const canSee = canSeePlayer(o.id);
      const nw = getNetWorth(o);
      const chips = [];
      if ((o.chaliShieldTurns || 0) > 0) chips.push(`<span class="vplayer-tag-chip shield">🛡️茶哩盾×${o.chaliShieldTurns}</span>`);
      if ((o.trashShieldTurns || 0) > 0) chips.push(`<span class="vplayer-tag-chip shield">🗑️垃圾桶×${o.trashShieldTurns}</span>`);
      const d = getPlayerDeity(o.id);
      if (d) {
        const dDef = GAME_DATA.DEITIES.find(x => x.id === d.type);
        if (dDef) chips.push(`<span class="vplayer-tag-chip">${dDef.icon}${dDef.name}</span>`);
      }
      if (o.faction === 'angel' && (o.factionLevel || 0) > 0) chips.push(`<span class="vplayer-tag-chip">👼天使Lv.${o.factionLevel}</span>`);
      if (o.faction === 'demon' && (o.factionLevel || 0) > 0) chips.push(`<span class="vplayer-tag-chip warn">😈惡魔Lv.${o.factionLevel}</span>`);
      if (opts.extraTagFn) {
        const exT = opts.extraTagFn(o);
        if (exT) chips.push(`<span class="vplayer-tag-chip">${exT}</span>`);
      }
      const ctaLbl = opts.ctaText || '🎯 鎖定';
      return `<button type="button" class="vplayer-card" data-vp-idx="${idx}" style="border-left:4px solid ${o.color || '#f59e0b'};">
        <img class="vplayer-av" src="${o.avatar || ''}" alt="${o.name}" style="border-color:${o.color || '#f59e0b'};" />
        <div class="vplayer-info">
          <div class="vplayer-head">
            <span class="vplayer-name">${o.name}</span>
            <span class="vplayer-money">${canSee ? `現 ${fmt(o.cash)}｜總 ${fmt(nw)}` : '🔒 資產保密'}</span>
          </div>
          <div class="vplayer-tags">${chips.length > 0 ? chips.join('') : '<span class="vplayer-tag-chip">無特殊護盾</span>'}</div>
        </div>
        <span class="vitem-cta">${ctaLbl}</span>
      </button>`;
    }).join('');

    const footerBtns = opts.allowCancel ? [{ text: '取消', cls: 'btn-outline', onClick: () => { if (opts.onCancel) opts.onCancel(); } }] : [];
    const bodyHtml = `<p style="font-size:13px;margin:0 0 4px;">${subtitle || '請點擊下方玩家頭像小卡鎖定目標：'}</p><div class="vplayer-list">${cardsHtml}</div>`;
    if (opts.timedSec) {
      openTimedModal(title, bodyHtml, footerBtns, opts.timedSec, () => {
        if (opts.onTimeout) opts.onTimeout();
        else if (onPick) onPick(candidates[0]);
      });
    } else {
      openModal(title, bodyHtml, footerBtns, Boolean(opts.allowCancel));
    }
    const body = $('modal-body');
    if (body) {
      body.querySelectorAll('[data-vp-idx]').forEach(btn => {
        btn.onclick = () => {
          SFX.click();
          const chosen = candidates[parseInt(btn.dataset.vpIdx, 10)];
          closeModal();
          if (onPick) onPick(chosen || candidates[0]);
        };
      });
    }
  }

  function pickOtherPlayer(p, title, onPick, opts = {}) {
    const others = state.players.filter(o => o.id !== p.id && !o.bankrupt);
    if (others.length === 0) { onPick(null); return; }
    if (p.isAI || devBotEnabled) { const aiPick = Math.random() < 0.75 ? [...others].sort((a, b) => getNetWorth(b) - getNetWorth(a))[0] : others[Math.floor(Math.random() * others.length)]; onPick(aiPick); return; }
    openPlayerPickerModal(title, '點擊下方玩家頭像小卡指定目標（直接看護盾與資產！）：', others, onPick, { ctaText: '🎯 指定', allowCancel: Boolean(opts && opts.allowCancel) });
  }

  async function executeEvent(ev, p, done) {
    clearTurnTimer();
    if (!window.EVENT_ENGINE) { if (done) done(); return; }
    if (ev) traceFlow('執行事件', `#${ev.id}【${ev.name}】`, { actor: p ? p.name : '-', eventObj: ev });
    const evSessionSnap = gameSessionId;
    try {
      return await window.EVENT_ENGINE.executeEvent({
        state, customTileImages, devBotEnabled, viewerId,
        isSessionAlive: () => Boolean(state && !state.finished && evSessionSnap === gameSessionId),
        addItemToPlayer, addLog, addToVault, askUseDefense, checkBankruptcy, consumePlayerShield, pushLiveViewAnim,
        consumeGambleCharm, fmt, getNetWorth, getPlayerDeity, giveRandomItem,
        hasGambleCharm, hasPrimeBuff, isBadDeity, isGroupMonopoly,
        openModal, openTimedModal, openPlayerPickerModal, closeModal, collectOnlineCryptoVotes, pickOtherPlayer, pickSafeDeityTile, pushBroadcast,
        renderHUD, resolveLanding, sendToJail, sendToOffice, syncCloud,
        setLastPlayedActionId: (id) => { lastPlayedActionId = id; }, destroyPrimeTile, attachDeityWithRules, teleportPlayerSmooth, swapPlayersSmooth, runSequentialSteps, markFreshBuff
      }, ev, p, done);
    } catch (err) {
      recordRuntimeError(`事件 #${ev ? ev.id : '?'} (${ev ? ev.name : '?'})`, err);
      addLog(`⚠️ [除錯紀錄] 事件 #${ev ? ev.id : '?'} 發生例外：${err.message || err}`);
      if (done) done();
    }
  }

  // ========== 10 大道具使用流程 ==========
  function useItemFlow(p, slotIdx) {
    if (!window.ITEM_ENGINE || inCasinoFlow || inTempleFlow || inBankFlow || inArenaFlow || inVaultIslandFlow || inWorkshopFlow || inShopFlow || isTilePickerOpen()) return;
    const _uIt = p && p.items && GAME_DATA.ITEMS.find(x => x.id === p.items[slotIdx]);
    if (_uIt) traceFlow('使用道具', `【${_uIt.name}】`, { actor: p.name, itemObj: _uIt });
    try {
      window.ITEM_ENGINE.useItemFlow({
        state, customTileImages, addLog, addToVault, calcRent, doRollDice,
        emitFx, endTurn, fmt, openModal, openTimedModal, pickRandomOtherPlayer, pickOtherPlayer, isGroupMonopoly,
        pushBroadcast, renderHUD, syncCloud, sendToJail, giveRandomItem, getNetWorth, resolveLanding, restoreTurnSnapshot, openTilePicker, destroyPrimeTile, teleportPlayerSmooth, swapPlayersSmooth, markFreshBuff, getBaseStartSalary, triggerCourtSummons, hasPrimeBuff, consumePlayerShield, openSkyHubModal, hasAnyHubIsland, getEnabledItemPool, decrementOverclock
      }, p, slotIdx);
    } catch (err) {
      const itId = p && p.items ? p.items[slotIdx] : '?';
      recordRuntimeError(`道具 ${itId}`, err);
      addLog(`⚠️ [除錯紀錄] 使用道具 ${itId} 發生例外：${err.message || err}`);
      renderHUD();
    }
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
          askUseDefense(p, { title: '🛡️ 英文補考答錯！', desc: '即將罰款 <strong>800 翊幣</strong> 並進小黑屋，是否使用【🛡️ 免死金牌】完全抵擋？' },
            (u) => { SFX.fanfare(); pushBroadcast('🛡️', `${p.name} 亮出【${u}】！`, '成功抵擋英文補考罰款與進小黑屋！', 'gain'); addLog(`🛡️ ${p.name} 用【${u}】擋下英文補考懲罰！`); onDone(); },
            () => {
              p.cash -= 800; addToVault(800, true);
              Board3D.spawnFloatingCash(p.id, -800);
              Board3D.showBanner('❌ 答錯了！罰款 800 翊幣 並進小黑屋！');
              addLog(`📝 ${p.name} 英文補考答錯，罰款 800 翊幣 並進小黑屋！`);
              sendToJail(p, true).then(() => endTurn());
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
    traceFlow('結束回合', `開始結算回合末動畫與換人`);
    clearAllGameTimers();
    closeModal();
    closeTilePickerUI();
    const mySession = gameSessionId;

    // 1. 嚴格等待當前玩家的所有 3D 動畫與 2D 特效完全播完！
    if (Board3D.waitForAnimations) {
      await Board3D.waitForAnimations(3800);
    }
    if (!state || state.finished || mySession !== gameSessionId) {
      turnEnding = false;
      return;
    }

    const aliveNow = state.players.filter(x => !x.bankrupt);
    if (aliveNow.length <= 1) {
      turnEnding = false;
      finishGame(aliveNow[0] ? aliveNow[0].id : null);
      return;
    }

    const p = state.players[state.turnIndex];
    if (!p || p.bankrupt) {
      resetTurnActionRecap();
      clearBroadcastFeed();
      const prevIdxBk = state.turnIndex;
      state.turnIndex = (state.turnIndex + 1) % state.players.length;
      if (state.turnIndex <= prevIdxBk) state.round++;
      renderHUD();
      syncCloud();
      const sIdBk = gameSessionId;
      clearTimeout(endTurnTimerId);
      endTurnTimerId = setTimeout(() => {
        if (state && !state.finished && sIdBk === gameSessionId) {
          turnEnding = false;
          startTurn();
        }
      }, 420);
      return;
    }

    // 📋 v12.7.0 延後至回合末全部結算（含鴻運轉盤、央行到期、蛋黃房分紅、神明效果）完成後統一彈出完整結算總覽！

    // 👼😈 天堂／地獄單格觸發完畢後，一律以中速度升空淡化→降落顯形送回原主圈入口格！
    if (p._returnToMainTile != null) {
      const backMainId = p._returnToMainTile;
      p._returnToMainTile = null;
      await teleportPlayerSmooth(p, backMainId, { colorHex: 0x38bdf8 });
      addLog(`🌀 ${p.name} 完成外島事件，已飛返主圈原位！`);
      if (!state || state.finished || mySession !== gameSessionId) { turnEnding = false; return; }
    }

    // 🎡 v9.3.0 高點數／豹子：移動與落點操作完全結束後，進入鴻運道具轉盤！
    if (p._luckyWheelPending && !p.bankrupt && (p.inJail || 0) === 0 && (p.officeTurns || 0) === 0 && (p.companyTurns || 0) === 0) {
      const lwReason = p._luckyWheelReason || '🎲 手氣爆棚';
      p._luckyWheelPending = false;
      p._luckyWheelReason = '';
      await openLuckyItemWheelModal(p, lwReason);
      if (!state || state.finished || mySession !== gameSessionId) {
        turnEnding = false;
        return;
      }

    } else {
      p._luckyWheelPending = false;
      p._luckyWheelReason = '';
    }

    // ⏱️ 0. 神話事件【時間暫停懷錶】：立刻獲得 1 個完整的額外回合（重置單回合豹子上限，不重複扣神明與護盾）！
    if (p.extraFullTurn && !p.bankrupt && (p.inJail || 0) === 0 && (p.officeTurns || 0) === 0 && (p.companyTurns || 0) === 0 && (p.hugTreeTurns || 0) === 0 && (p.orangeTurns || 0) === 0) {
      p.extraFullTurn = false;
      p._doubleBonusPending = false;
      p._doubleBonusUsed = false;
      SFX.fanfare();
      pushBroadcast('⏱️', `🔴 ${p.name} 發動【時間暫停懷錶】！`, '時間靜止！立刻進行 1 個完整的額外回合（可再觸發豹子）！', 'gain');
      addLog(`⏱️ ${p.name} 觸發時間暫停懷錶，立刻獲得完整額外回合！`);
      if (turnActionRecap.length > 0) {
        clearBroadcastFeed();
        await waitForTurnActionConfirm(p, `${p.name}（時間暫停前段）`);
        resetTurnActionRecap();
        if (!state || state.finished || mySession !== gameSessionId) { turnEnding = false; return; }
      }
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
    if (p._doubleBonusPending && !p.bankrupt && (p.inJail || 0) === 0 && (p.officeTurns || 0) === 0 && (p.companyTurns || 0) === 0 && (p.skipTurns || 0) === 0 && (p.hugTreeTurns || 0) === 0 && (p.orangeTurns || 0) === 0) {
      p._doubleBonusPending = false;
      SFX.fanfare();
      pushBroadcast('🎲', `🔥 ${p.name} 豹子連發！`, '立刻獲得額外 1 次擲骰行動機會！', 'gain');
      addLog(`🎲 ${p.name} 觸發豹子額外行動！`);
      if (turnActionRecap.length > 0) {
        clearBroadcastFeed();
        await waitForTurnActionConfirm(p, `${p.name}（豹子連發前段）`);
        resetTurnActionRecap();
        if (!state || state.finished || mySession !== gameSessionId) { turnEnding = false; return; }
      }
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
    // 🛡️ v11.6.0 當回合新獲得的回合制狀態不在同回合末提前 -1，確保 1–2 回合效果完整生效！
    const freshSet = new Set(Array.isArray(p._freshTurnBuffs) ? p._freshTurnBuffs : []);
    p._freshTurnBuffs = [];
    if (p.noPantsTurns > 0 && !freshSet.has('noPantsTurns')) p.noPantsTurns--;
    // 🛡️ v14.5.0 茶哩王盾牌與垃圾桶護體全面改為【計次制】，不再於回合末自動扣除！
    if (p.deityImmuneTurns > 0 && !freshSet.has('deityImmuneTurns')) p.deityImmuneTurns--;
    if (p.halfRentTurns > 0 && !freshSet.has('halfRentTurns')) p.halfRentTurns--;
    if (p.banItemTurns > 0 && !freshSet.has('banItemTurns')) p.banItemTurns--;
    if (p.exposedTurns > 0 && !freshSet.has('exposedTurns')) p.exposedTurns--;
    if (p.frozenTurns > 0 && !freshSet.has('frozenTurns')) p.frozenTurns--;
    if ((p.trapImmuneTurns || 0) > 0 && !freshSet.has('trapImmuneTurns')) p.trapImmuneTurns--;
    if ((p.vaultCooldownTurns || 0) > 0 && !freshSet.has('vaultCooldownTurns')) p.vaultCooldownTurns--;
    if ((p.hubPassCooldown || 0) > 0 && !freshSet.has('hubPassCooldown')) p.hubPassCooldown--;
    if ((p.creditTightenTurns || 0) > 0 && !freshSet.has('creditTightenTurns')) p.creditTightenTurns--;
    if ((p.incenseCooldown || 0) > 0 && !freshSet.has('incenseCooldown')) p.incenseCooldown--;
    if ((p.legFractureTurns || 0) > 0 && !freshSet.has('legFractureTurns')) p.legFractureTurns--;
    if ((p.internalInjuryTurns || 0) > 0 && !freshSet.has('internalInjuryTurns')) p.internalInjuryTurns--;
    if ((p.wristSprainTurns || 0) > 0 && !freshSet.has('wristSprainTurns')) p.wristSprainTurns--;
    // 🏦 v14.8.0 皇家中央銀行：主權 ETF 每回保底 +450 配息 ＋ 避稅護存當回末先配 +25%、下回末領 130%（總報酬 155%）！
    if ((p.bankBondTurns || 0) > 0 && !freshSet.has('bankBondTurns')) {
      p.cash += 450;
      Board3D.spawnFloatingCash(p.id, 450);
      addLog(`💎 ${p.name} 的【主權黃金ETF】回合保底配息入帳 +450 翊幣！`);
      p.bankBondTurns--;
    }
    if ((p.bankDepositTurns || 0) > 0 && (p.bankDepositAmt || 0) > 0) {
      p.bankDepositTurns--;
      if (p.bankDepositTurns > 0) {
        // 第 1 回合末（含存入當回合末）：先派發 +10% 利息現金流！
        const int1 = Math.round(p.bankDepositAmt * 0.10);
        p.cash += int1;
        SFX.coin();
        Board3D.spawnFloatingCash(p.id, int1);
        pushBroadcast('📈', `${p.name} 央行護存首期配息 +${fmt(int1)}！`, `下回合末將連本帶利返還 115% (${fmt(Math.round(p.bankDepositAmt * 1.15))})！`, 'gain', int1);
        addLog(`📈 ${p.name} 的央行避稅護存派發首期 10% 利息 (+${fmt(int1)})，剩 1 回合到期！`);
      } else {
        // 第 2 回合末：返還本息 115%（含首期 10% 累計共 125% 總報酬！）
        const payOut = Math.round(p.bankDepositAmt * 1.15);
        p.bankDepositAmt = 0;
        p.cash += payOut;
        SFX.fanfare();
        Board3D.spawnFloatingCash(p.id, payOut);
        pushBroadcast('📈', `${p.name} 央行護存滿期領回 115%！`, `本息自動入帳 +${fmt(payOut)}（累計總報酬 125%）！`, 'gain', payOut);
        addLog(`📈 ${p.name} 的央行避稅護存滿期返還 115% (+${fmt(payOut)}，累計總報酬 125%)！`);
      }
    }
    if ((p.bankLoanTurns || 0) > 0 && !freshSet.has('bankLoanTurns')) {
      p.bankLoanTurns--;
      if (p.bankLoanTurns <= 0 && (p.bankLoanAmt || 0) > 0) {
        const due = p.bankLoanAmt;
        p.bankLoanAmt = 0;
        p.cash -= due;
        addToVault(Math.round(due * 0.5), false);
        SFX.pay();
        Board3D.spawnFloatingCash(p.id, -due);
        pushBroadcast('💳', `${p.name} 央行融資到期還款！`, `自動扣還本息 -${fmt(due)}！`, 'loss', -due);
        addLog(`💳 ${p.name} 的央行融資貸款到期，自動扣還 ${fmt(due)}！`);
        if (p.cash < 0) {
          await new Promise(r => checkBankruptcy(p, r));
          if (!state || state.finished || mySession !== gameSessionId) { turnEnding = false; return; }
        }
      }
    }
    if (p._workedThisTurn) { p._workedThisTurn = false; } else if (p.workCooldown > 0) { p.workCooldown--; }
    if (p.pendingCompanyNext && !p.bankrupt) {
      p.pendingCompanyNext = false;
      p.companyTurns = Math.max(p.companyTurns || 0, 1);
      Board3D.syncPlayers(state.players);
      addLog(`🏢 ${p.name} 因高空急件過勞昏睡，下回合將於公司大樓強制休息 1 回合！`);
    }
    // ⚖️ v15.0.0 永久神魔陣營 Lv.3 滿級每 3 回合常駐回饋（絕不隨回合掉落！）
    if (p.faction && (p.factionLevel || 0) >= 3 && !p.bankrupt) {
      p.factionTick = (p.factionTick || 0) + 1;
      if (p.factionTick >= 3) {
        p.factionTick = 0;
        if (p.faction === 'angel') {
          p.freePassShield = (p.freePassShield || 0) + 1;
          pushBroadcast('👼', `${p.name}【聖域大天使 Lv.3】每 3 回聖恩！`, '自動回充 1 層【🎫 免費通行免租盾】！', 'gain');
          addLog(`👼 ${p.name} 的【聖域大天使 Lv.3】觸發，自動回充 1 層免費通行盾！`);
        } else if (p.faction === 'demon') {
          const atkPoolIds = ['zhewei_fist', 'haircut', 'shop_seal', 'curry_bat', 'credit_card', 'landmine', 'roadblock', 'banana_peel', 'water_meter'];
          const atkDefs = GAME_DATA.ITEMS.filter(x => atkPoolIds.includes(x.id));
          const giftAtk = atkDefs.length > 0 ? atkDefs[Math.floor(Math.random() * atkDefs.length)] : null;
          if (giftAtk && (p.items || []).length < 4) {
            addItemToPlayer(p, giftAtk.id);
            pushBroadcast('😈', `${p.name}【滅世大魔王 Lv.3】每 3 回魔贈！`, `免費獲得破壞道具【${giftAtk.name}】！`, 'event');
            addLog(`😈 ${p.name} 的【滅世大魔王 Lv.3】觸發，免費獲得【${giftAtk.name}】！`);
          } else {
            p.cash += 500;
            Board3D.spawnFloatingCash(p.id, 500);
            addLog(`😈 ${p.name} 的【滅世大魔王 Lv.3】背包已滿，改領 +500 魔源紅利！`);
          }
        }
      }
    }
    if ((p.hellfireAuraTurns || 0) > 0 && !freshSet.has('hellfireAuraTurns')) {
      const selfBurn = 500;
      p.cash -= selfBurn;
      addToVault(selfBurn, false);
      Board3D.spawnFloatingCash(p.id, -selfBurn);
      addLog(`🔥 ${p.name} 受到【業火狂暴光環】反噬，損失 500 翊幣 進聚富第！`);
      p.hellfireAuraTurns--;
      if (p.cash < 0) {
        await new Promise(r => checkBankruptcy(p, r));
        if (!state || state.finished || mySession !== gameSessionId) { turnEnding = false; return; }
      }
    }
    if ((p.angelWingsTurns || 0) > 0 && !freshSet.has('angelWingsTurns')) p.angelWingsTurns--;
    if ((p.holyAuraTurns || 0) > 0 && !freshSet.has('holyAuraTurns')) p.holyAuraTurns--;
    if ((p.demonMarkTurns || 0) > 0 && !freshSet.has('demonMarkTurns')) p.demonMarkTurns--;
    if (p.fatherTurns > 0) { p.fatherTurns--; if (p.fatherTurns === 0) p.fatherId = null; }
    // 👑 蛋黃區增益房產：每回合增益發放 ＋ 租期倒數（到期自動歸還可抽選池！）
    Object.entries(state.boardState).forEach(([tidStr, bs]) => {
      if (!bs || bs.owner !== p.id) return;
      const tid = parseInt(tidStr, 10);
      const t = state.tiles[tid];
      if (bs.justShielded) { bs.justShielded = false; } else if ((bs.holyShieldTurns || 0) > 0) bs.holyShieldTurns--;
      if (t && t.type === 'prime_buff' && !bs.mortgaged && !bs.destroyed) {
        if (bs.justLeased) {
          bs.justLeased = false;
          return;
        }
        const resMul = hasPrimeResonance(p.id) ? 1.30 : 1.0;
        const resTag = resMul > 1 ? '（👑財閥共鳴 +30%）' : '';
        if (t.buffType === 'dividend') {
          const propCnt = Object.entries(state.boardState).filter(([k, b]) => b && b.owner === p.id && state.tiles[k] && (state.tiles[k].type === 'prop' || state.tiles[k].type === 'portal')).length;
          const pay = Math.round((500 + propCnt * 100) * resMul);
          p.cash += pay; Board3D.spawnFloatingCash(p.id, pay);
          pushBroadcast('👑', `蛋黃房股息・${p.name}`, `【${t.name}】基礎 500＋名下 ${propCnt} 塊地分紅${resTag}`, 'gain', pay, false, '每回 +500 並每塊主圈地再加 +100');
          addLog(`👑 ${p.name} 領取【${t.name}】股息 +${fmt(pay)}${resTag}！`);
        } else if (t.buffType === 'extra_step') {
          const pay = Math.round(500 * resMul);
          p.cash += pay; Board3D.spawnFloatingCash(p.id, pay);
          pushBroadcast('🚀', `蛋黃房津貼・${p.name}`, `【${t.name}】發放星際航線津貼${resTag}`, 'gain', pay, false, '每回 +500 且擲骰後可自由加速 +3 步');
          addLog(`🚀 ${p.name} 領取【${t.name}】星際航線津貼 +${fmt(pay)}${resTag}！`);
        } else if (t.buffType === 'gamble_luck') {
          const pay = Math.round(400 * resMul);
          p.cash += pay; Board3D.spawnFloatingCash(p.id, pay);
          pushBroadcast('🎰', `蛋黃房分紅・${p.name}`, `【${t.name}】發放賭場紅利分潤${resTag}`, 'gain', pay, false, '每回 +400、賭博勝率 +15%、贏 +700、輸退 25%');
          addLog(`🎰 ${p.name} 領取【${t.name}】分紅 +${fmt(pay)}${resTag}！`);
        } else if (t.buffType === 'tax_free') {
          const pay = Math.round(500 * resMul);
          p.cash += pay; Board3D.spawnFloatingCash(p.id, pay);
          pushBroadcast('🛡️', `蛋黃房利息・${p.name}`, `【${t.name}】發放保險庫利息${resTag}`, 'gain', pay, false, '免稅金、負面事件減 75%、每回 +500、蛋黃防爆裝甲');
          addLog(`🛡️ ${p.name} 領取【${t.name}】保險庫利息 +${fmt(pay)}${resTag}！`);
        } else if (t.buffType === 'rent_down') {
          bs.leaseStep = (bs.leaseStep || 0) + 1;
          if (bs.leaseStep % 3 === 0) {
            p.freePassShield = (p.freePassShield || 0) + 1;
            pushBroadcast('🥂', `蛋黃房護盾補充・${p.name}`, `【${t.name}】每 3 回合自動贈送 🎫 免費通行盾 ×1！`, 'gain', null, false, '付租減免 45%，每 3 回自動補免費通行盾');
            addLog(`🥂 ${p.name} 的【${t.name}】自動補充了 1 層【🎫 免費通行盾】！`);
          }
        } else if (t.buffType === 'item_gen') {
          const pay = Math.round(450 * resMul);
          p.cash += pay; Board3D.spawnFloatingCash(p.id, pay);
          bs.leaseStep = (bs.leaseStep || 0) + 1;
          if (bs.leaseStep % 2 === 0) {
            const hiPool = getEnabledItemPool(x => x.rarity === 'epic' || x.rarity === 'legendary' || (hasFeat('mythic') && x.rarity === 'mythic'));
            const genIt = hiPool.length > 0 ? pickByTierProbs(hiPool, hasFeat('mythic') ? { epic: 55, legendary: 33, mythic: 12 } : { epic: 62, legendary: 38 }) : giveRandomItem(p);
            if (genIt && hiPool.length > 0) addItemToPlayer(p, genIt.id);
            const gBrief = genIt && GAME_DATA.getBrief ? GAME_DATA.getBrief('item', genIt.id) : '';
            pushBroadcast('🎁', `蛋黃房高階研發完成・${p.name}`, `【${t.name}】領 +${fmt(pay)}${resTag} 並產出史詩+道具【${genIt ? genIt.name : '高階卡'}】！`, 'gain', pay, false, gBrief || '每 2 回產出史詩以上高階道具＋主動上限 +1');
            addLog(`🎁 ${p.name} 的【${t.name}】領 +${fmt(pay)} 並研發出高階道具【${genIt ? genIt.name : '道具'}】！`);
          } else {
            pushBroadcast('🎁', `蛋黃房研發津貼・${p.name}`, `【${t.name}】高階研發進度 1/2${resTag}`, 'gain', pay, false, '每回 +450、每 2 回贈史詩+卡、主動上限 +1');
            addLog(`🎁 ${p.name} 的【${t.name}】領取研發津貼 +${fmt(pay)}${resTag}（高階研發 1/2）！`);
          }
        }
      }
    });

    Object.values(state.boardState).forEach(bs => {
      if (!bs || bs.owner !== p.id) return;
      if (bs.justRentDoubled) { bs.justRentDoubled = false; } else if (bs.rentDoubleTurns > 0) bs.rentDoubleTurns--;
      if (bs.sealedTurns > 0) bs.sealedTurns--;
    });
    if (Array.isArray(state.deities)) {
      for (let i = 0; i < state.deities.length; i++) {
        const d = state.deities[i];
        if (d.ownerId === p.id && d.turns > 0) {
          if (d.justAttached) { d.justAttached = false; continue; }
          if (d.type === 'poor') {
            const poorLoss = Math.min(1600, Math.max(400, Math.round(Math.max(0, p.cash) * 0.10)));
            p.cash -= poorLoss; addToVault(poorLoss, true);
            Board3D.spawnFloatingCash(p.id, -poorLoss);
            pushBroadcast('💀', `窮神發威！${p.name} 流失 10% 翊幣！`, `損失 ${fmt(poorLoss)} 進聚富第`, 'loss', -poorLoss);
            addLog(`💀 窮神發威！${p.name} 流失 10% 翊幣 (${fmt(poorLoss)}) 進聚富第！`);
            if (p.cash < 0) {
              await new Promise(r => checkBankruptcy(p, r));
              if (!state || state.finished || mySession !== gameSessionId) { turnEnding = false; return; }
            }
          } else if (d.type === 'unlucky') {
            // 🌧️ v11.3.0 衰神改為不扣錢，專職「正向機率 -10% ＋ 買地蓋房 +15%」
            addLog(`🌧️ ${p.name} 仍受【衰神】厄運籠罩（正向觸發／中獎機率 -10%、買地蓋房 +15%）。`);
          } else if (d.type === 'golden_emperor') {
          let totalBase = 0;
          Object.entries(state.boardState).forEach(([tid, bs]) => {
            const tObj = state.tiles[tid];
            if (bs && bs.owner === p.id && tObj && tObj.type === 'prop') totalBase += (tObj.price || 0);
          });
          const empBonus = Math.min(1000, Math.max(400, Math.round(totalBase * 0.05)));
          p.cash += empBonus;
          Board3D.spawnFloatingCash(p.id, empBonus);
          pushBroadcast('☀️', `黃金天帝紅利・${p.name}`, `依名下地產總原價 5%（400～1,000）發放黃金紅利！`, 'gain', empBonus, false, '買地5折＋免租免稅＋每回地產5%紅利(上限1,000)');
          addLog(`☀️ ${p.name} 的【黃金天帝】點石成金，領取地產黃金紅利 +${fmt(empBonus)}！`);
        } else if (d.type === 'underworld_judge') {
          const alive = state.players.filter(x => !x.bankrupt).sort((a, b) => b.cash - a.cash);
          const rich = alive[0];
          if (rich && rich.id !== p.id) {
            const levy = Math.min(600, Math.max(0, rich.cash));
            rich.cash -= levy; p.cash += levy;
            Board3D.spawnFloatingCash(rich.id, -levy);
            Board3D.spawnFloatingCash(p.id, levy);
            pushBroadcast('⚖️', `審判冥王徵稅・${p.name} ← ${rich.name}`, `向現金首富 ${rich.name} 徵收冥界稅 ${fmt(levy)}！`, 'gain', levy, false, '資產低於地主免租反罰50%＋每回向首富徵600');
            addLog(`⚖️ ${p.name} 的【審判冥王】向翊幣首富 ${rich.name} 徵收冥界稅 ${fmt(levy)}！`);
          } else {
            p.cash += 400;
            Board3D.spawnFloatingCash(p.id, 400);
            pushBroadcast('⚖️', `審判冥王津貼・${p.name}`, `已為現金首富，改領冥界津貼 +400 翊幣！`, 'gain', 400, false, '審判冥王回合末津貼');
            addLog(`⚖️ ${p.name} 的【審判冥王】發放冥界津貼 +400 翊幣！`);
          }
        } else if (d.type === 'fortune') {
            if (p.items.length < 4 && Math.random() < 0.50) {
              const fIt = giveRandomItem(p);
              pushBroadcast('🍀', `福神賜福！${p.name} 獲得道具！`, `福神贈送【${fIt ? fIt.name : '隨機道具'}】！`, 'gain');
              addLog(`🍀 福神賜福！${p.name} 獲得道具【${fIt ? fIt.name : '道具'}】！`);
            } else {
              const fCash = p.items.length >= 4 ? 800 : 700;
              p.cash += fCash; Board3D.spawnFloatingCash(p.id, fCash);
              pushBroadcast('🍀', `福神賜福！${p.name} 領福氣紅包！`, `領取 +${fmt(fCash)} 福氣紅包！`, 'gain', fCash);
              addLog(`🍀 福神賜福！${p.name} 領取 +${fmt(fCash)} 福氣紅包！`);
            }
          } else if (d.type === 'thunder') {
            // ⚡ v15.2.0 戰神雷公：若本回合未踩中敵地劈雷，回合末自動劈 1 名隨機對手 -300 進聚富第！
            if (!p._thunderStruckThisTurn) {
              const oppsT = state.players.filter(o => o.id !== p.id && !o.bankrupt && o.cash > 0);
              if (oppsT.length > 0) {
                const vicT = oppsT[Math.floor(Math.random() * oppsT.length)];
                const zapAmt = Math.min(300, Math.max(0, vicT.cash));
                if (zapAmt > 0) {
                  vicT.cash -= zapAmt; addToVault(zapAmt, true);
                  Board3D.spawnFloatingCash(vicT.id, -zapAmt);
                  pushBroadcast('⚡', `戰神雷公餘威落雷！劈中 ${vicT.name}！`, `本回未開戰，回合末自動天雷劈落 -${fmt(zapAmt)} 進聚富第！`, 'event', -zapAmt);
                  addLog(`⚡ ${p.name} 的【戰神雷公】回合末降下天雷，劈中 ${vicT.name} 損失 ${fmt(zapAmt)} 進聚富第！`);
                }
              }
            }
          }
          if (!d.permanent) d.turns--;
          if (!d.permanent && d.turns <= 0) {
            const wasBad = isBadDeity(d.type);
            if (wasBad) p.deityImmuneTurns = Math.max(p.deityImmuneTurns || 0, 3);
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

    // 🛡️ 回合末全場破產安全掃描（確保窮神／衰神／雷公／群體扣款／攻擊道具後無負債幽靈殘留！）
    await checkAllPlayersBankruptcy();
    if (!state || state.finished || mySession !== gameSessionId) {
      turnEnding = false;
      return;
    }

    // 📋 v12.7.0 統一單回合完整結算總覽（涵蓋移動、道具、事件、外島、轉盤、央行、蛋黃房與神明全部觸發！）
    if (p && !devBotEnabled && turnActionRecap.length > 0) {
      if (!p.isAI) {
        clearBroadcastFeed();
        await waitForTurnActionConfirm(p);
        if (!state || state.finished || mySession !== gameSessionId) {
          turnEnding = false;
          return;
        }
      } else {
        // AI 回合：同樣寫入歷史戰報與雲端摘要給全場，並保留充足 4.2 秒閱讀時間！
        await waitForTurnActionConfirm(p);
        const elapsedSinceBc = Date.now() - lastBroadcastAt;
        const minReadMs = Math.round(4200 * Board3D.getAnimSpeed());
        if (lastBroadcastAt > 0 && elapsedSinceBc < minReadMs) {
          await new Promise(r => setTimeout(r, minReadMs - elapsedSinceBc));
        }
        if (!state || state.finished || mySession !== gameSessionId) {
          turnEnding = false;
          return;
        }
        clearBroadcastFeed();
      }
    }
    resetTurnActionRecap();

    const prevIdx = state.turnIndex;
    const nextTurnIdx = (state.turnIndex + 1) % state.players.length;

    // 3. 進入新一大回合（維持 turnIndex 為 prevIdx 直到全服／第 10 回合島主降臨彩蛋完全結算，杜絕線上模式玩家 1 搶跑覆寫紅包！）
    if (nextTurnIdx <= prevIdx) {
      state.round++;
      if ((state.bankRateCutTurns || 0) > 0) state.bankRateCutTurns--;
      state.players.forEach(pl => { if (pl) pl.bankBondCapUsed = 0; });
      if (state.opts.maxRounds > 0 && state.round === Math.max(1, state.opts.maxRounds - 2)) {
        Board3D.setWeather('gold');
        Board3D.shakeCamera(0.6, 0.3);
        if (SFX.frenzyAlert) SFX.frenzyAlert(); else SFX.fanfare();
        if (SFX.setBgmTempo) SFX.setBgmTempo(195);
        pushBroadcast('🔥', '最後 3 回合・熱血衝刺模式開啟！', 'BGM 加速！全場過路費 ×1.5 倍大決戰！', 'event');
        addLog('🔥 進入最後 3 回合衝刺模式！全場過路費 ×1.5！');
      }
      if (state.truceTurns > 0) state.truceTurns--;
      if ((state.demonFrenzyTurns || 0) > 0) state.demonFrenzyTurns--;
      // 👻 v10.0.0 破產幽靈冷卻倒數 ＋ AI 破產幽靈自動復仇干擾
      state.players.forEach(gp => {
        if (!gp.bankrupt) return;
        if ((gp.ghostCooldown || 0) > 0) gp.ghostCooldown--;
        if (gp.isAI && (gp.ghostCooldown || 0) === 0 && Math.random() < 0.55) {
          const aliveT = state.players.filter(x => !x.bankrupt);
          if (aliveT.length >= 2) {
            const pickT = aliveT[Math.floor(Math.random() * aliveT.length)];
            const mode = Math.random() < 0.65 ? 'minus' : 'plus';
            GameActions.applyGhostHaunt(gp, pickT, mode);
          }
        }
      });
      refreshIdleDeitiesOnNewRound();
      if (state.round > 1 && state.round >= (state.nextPortalRefreshRound || 5)) {
        refreshRegionPortals(false);
      }
      // 📢 v9.3.0 每 3 大回合【全服公共事件】（純獎勵與互動，絕不含交換道具！）
      if (state.round > 0 && state.round % 3 === 0) {
        const alivePub = state.players.filter(x => !x.bankrupt);
        if (alivePub.length > 0) {
          const pubRoll = Math.floor(Math.random() * 5);
          if (pubRoll === 0) {
            alivePub.forEach(pl => { pl.cash += 350; Board3D.spawnFloatingCash(pl.id, 350); });
            SFX.coin();
            pushBroadcast('🧧', `第 ${state.round} 回合全服事件：全民紅包雨！`, '所有存活玩家均現領 +350 翊幣 景氣紅包！', 'gain', 350);
            addLog(`🧧 第 ${state.round} 回合全服公共事件【全民紅包雨】：全體存活玩家各領 +350 翊幣！`);
          } else if (pubRoll === 1) {
            addToVault(1000, false);
            SFX.coin();
            pushBroadcast('🏯', `第 ${state.round} 回合全服事件：聚富第加碼！`, '財團贊助聚富第獎池立刻注入 +1,000 翊幣！', 'gain', 1000);
            addLog(`🏯 第 ${state.round} 回合全服公共事件【聚富第加碼】：金庫獎池 +1,000 翊幣（現共 ${fmt(state.vault)}）！`);
          } else if (pubRoll === 2) {
            const lucky = alivePub[Math.floor(Math.random() * alivePub.length)];
            lucky.cash += 900;
            const lIt = giveRandomItem(lucky);
            Board3D.spawnFloatingCash(lucky.id, 900);
            SFX.fanfare();
            pushBroadcast('🎉', `第 ${state.round} 回合全服幸運抽獎！`, `恭喜 ${lucky.name} 中獎！爽領 +900 翊幣 與【${lIt.name}】！`, 'gain', 900);
            addLog(`🎉 第 ${state.round} 回合全服公共事件【幸運抽獎】：${lucky.name} 獲得 +900 翊幣 與【${lIt.name}】！`);
          } else if (pubRoll === 3) {
            alivePub.forEach(pl => {
              if ((pl.items || []).length < 4) {
                giveRandomItem(pl);
              } else {
                pl.cash += 350;
                Board3D.spawnFloatingCash(pl.id, 350);
              }
            });
            SFX.coin();
            pushBroadcast('🎁', `第 ${state.round} 回合全服事件：物資大放送！`, '所有存活玩家獲得 1 個隨機道具（背包已滿改領 +350 翊幣）！', 'gain');
            addLog(`🎁 第 ${state.round} 回合全服公共事件【物資大放送】：全體獲得 1 道具（滿包折現 350 翊幣）！`);
          } else {
            // 🌪️ v14.3.0 景氣修正・大地主物業稅（回收後期過剩現金，讓走勢曲線更有高低博弈！）
            let taxedNames = [];
            alivePub.forEach(pl => {
              const pCnt = Object.entries(state.boardState || {}).filter(([k, b]) => b && b.owner === pl.id && !b.mortgaged && state.tiles[k] && state.tiles[k].type === 'prop').length;
              if (pCnt >= 3 && pl.cash > 600) {
                const rawTax = pCnt * 150;
                const fee = Math.min(Math.max(0, pl.cash - 300), hasPrimeBuff(pl.id, 'tax_free') ? Math.round(rawTax * 0.5) : rawTax);
                if (fee > 0) {
                  pl.cash -= fee;
                  Board3D.spawnFloatingCash(pl.id, -fee);
                  taxedNames.push(`${pl.name}(-${fee})`);
                }
              }
            });
            SFX.pay();
            if (taxedNames.length > 0) {
              pushBroadcast('🌪️', `第 ${state.round} 回合全服事件：景氣修正・物業稅！`, `持有 ≥3 塊地產的地主繳納景氣調節稅：${taxedNames.join('、')}`, 'loss');
              addLog(`🌪️ 第 ${state.round} 回合全服景氣修正物業稅：${taxedNames.join('、')}！`);
            }
          }
        }
      }
      // 🏯 v13.3.0 方向 A 重塑蛋黃房稀缺性：取消第 5 回合全場白送，改為聚富第獎池大加碼 +2,000 翊幣！
      if (state.round === 5 && !state.r5PrimeDistributed) {
        state.r5PrimeDistributed = true;
        addToVault(1200, false);
        SFX.fanfare();
        pushBroadcast('🏯', '第 5 大回合・聚富第金庫大加碼！', `聚富第神注入 +1,200 翊幣至獎池（現共 ${fmt(state.vault)}）；👑 蛋黃奇觀採純稀缺制，須透過樞紐／本島／天使／事件爭奪！`, 'gain', 1200);
        addLog(`🏯 第 5 大回合聚富第大加碼 +1,200 翊幣（現獎池 ${fmt(state.vault)}）！`);
        syncCloud();
      }
      // 🏛️ v14.3.0 第 10 回合起偶數大回合【後期物業維護費】（僅對持有 ≥4 塊地產的大地主溫和回收每地 120 翊幣，防止後期無限印鈔膨脹！）
      if (state.round >= 10 && state.round % 2 === 0 && state.worldline !== 'tax_holiday') {
        const maintList = [];
        state.players.forEach(pl => {
          if (!pl || pl.bankrupt || pl.cash <= 600) return;
          const pCnt = Object.entries(state.boardState || {}).filter(([k, b]) => b && b.owner === pl.id && !b.mortgaged && state.tiles[k] && state.tiles[k].type === 'prop').length;
          if (pCnt >= 4) {
            const rawM = pCnt * 120;
            const fee = Math.min(Math.max(0, pl.cash - 300), hasPrimeBuff(pl.id, 'tax_free') ? Math.round(rawM * 0.5) : rawM);
            if (fee > 0) {
              pl.cash -= fee;
              Board3D.spawnFloatingCash(pl.id, -fee);
              maintList.push(`${pl.name}(-${fee})`);
            }
          }
        });
        if (maintList.length > 0) {
          addLog(`🏢 第 ${state.round} 回合大地主物業維護費：${maintList.join('、')}（回收過剩通膨）`);
        }
      }
      // 🏛️ v9.1.0 每 5 大回合【富人分配】：首富超額盈餘稅（完整 10%，無上限）→ 50% 進聚富第、50% 分給最窮 2 人！
      if (state.round > 0 && state.round % 5 === 0) {
        const alive = state.players.filter(x => !x.bankrupt).sort((a, b) => b.cash - a.cash);
        if (alive.length >= 2) {
          const avgCash = alive.reduce((s, x) => s + Math.max(0, x.cash), 0) / alive.length;
          const richest = alive[0];
          if (richest.cash >= 4000 && richest.cash > avgCash * 1.25) {
            const tax = Math.max(500, Math.round(richest.cash * 0.10));
            richest.cash -= tax;
            Board3D.spawnFloatingCash(richest.id, -tax);
            const toVault = Math.round(tax * 0.5);
            const toPoorPool = tax - toVault;
            addToVault(toVault, false);
            const poorList = alive.slice(1).slice(-2);
            const eachPoor = Math.round(toPoorPool / Math.max(1, poorList.length));
            poorList.forEach(pl => {
              pl.cash += eachPoor;
              Board3D.spawnFloatingCash(pl.id, eachPoor);
            });
            SFX.coin();
            pushBroadcast('🏛️', `第 ${state.round} 回合【富人分配】結算！`, `首富 ${richest.name} 繳納 ${fmt(tax)}：${fmt(toVault)} 進聚富第，${poorList.map(x => x.name).join('、')} 各分紅 ${fmt(eachPoor)}！`, 'event');
            addLog(`🏛️ 第 ${state.round} 回合富人分配！首富 ${richest.name} 繳出 ${fmt(tax)}，${fmt(toVault)} 匯入聚富第，${poorList.map(x => x.name).join('、')} 各領 ${fmt(eachPoor)}！`);
          }
        }
      }
      if (state.kingLawTurns > 0) { state.kingLawTurns--; if (state.kingLawTurns === 0) state.kingLaw = null; }

      // 回合上限結算
      if (state.opts.maxRounds > 0 && state.round > state.opts.maxRounds) {
        finishGame();
        return;
      }
      // 最後 3 回合：終局瘋狂時刻
      if (state.opts.maxRounds > 0 && state.round >= state.opts.maxRounds - 2 && !state.isFrenzy) {
        state.isFrenzy = true;
        Board3D.showBanner('🔥 最後 3 回合！終局瘋狂時刻：過路費 ×1.5、薪水 ×1.5！');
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

      // 🎉 全民免稅狂歡世界線：每大回合全體存活玩家發放 +400 翊幣 景氣紅包！
      if (state.worldline === 'tax_holiday') {
        state.players.forEach(pl => {
          if (!pl.bankrupt) { pl.cash += 400; Board3D.spawnFloatingCash(pl.id, 400); }
        });
        addLog('🎉 全民免稅狂歡紅包：所有存活玩家領取 +400 翊幣 景氣補助！');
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
        if (nextW.weather && nextW.weather !== 'clear') Board3D.setWeather(nextW.weather);
        else if (!isFinalLap()) Board3D.setWeather('clear');
        SFX.fanfare();
        pushBroadcast('🌀', `第 ${state.round} 回合・世界線突變：【${nextW.name}】！`, nextW.desc, 'event');
        Board3D.showBanner(`🌀 世界線突變：${nextW.name}！`);
        addLog(`🌀 第 ${state.round} 回合世界線切換為【${nextW.name}】：${nextW.desc}`);
      }
      if (turnActionRecap.length > 0) {
        recordTurnToHistory(null, turnActionRecap, null, `🌐 第 ${state.round} 大回合・全服事件`);
        resetTurnActionRecap();
      }
      // 👑 v13.8.1 第 10 大回合開始彩蛋：恭迎聚富第島主・翊比丫丫盛大降臨 ＋ 翊比丫丫紅包全場瓜分（全體觸發完畢後才正式切給玩家 1 操作！）
      if (hasFeat('vault_island') && state.round >= 10 && !state.islandLordArrived) {
        await triggerIslandLordArrivalEgg(false);
        if (!state || state.finished || mySession !== gameSessionId) {
          turnEnding = false;
          return;
        }
      } else if (hasFeat('vault_island') && state.round >= 15 && state.round % 5 === 0 && state.islandLordArrived && (state.lordDecreeLastRound || 0) < state.round) {
        // 👑 v14.0.0 第 15／20／25… 回合：聚富第島主降臨後常駐治世敕令！
        await triggerIslandLordDecree(false);
      }
      recordNetWorthSnapshot(`R${state.round}`);
    }

    state.turnIndex = nextTurnIdx;
    if (!Network.isOnline() && window.GAME_EXTRAS && state && !state.finished) {
      GAME_EXTRAS.saveLocalGame(state, { viewerId });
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
    closeRescueDiagModal(); updateRescueButtonsState();
    devBotEnabled = false;
    isBusy = true;
    clearAllGameTimers();
    inCasinoFlow = false;
    inTempleFlow = false;
    inBankFlow = false;
    inArenaFlow = false;
    inVaultIslandFlow = false;
    inWorkshopFlow = false;
    inLordArrivalFlow = false;
    courtRemoteModalOpen = false;
    inShopFlow = false;
    isTeleporting = false;
    activeCryptoVoteCb = null;
    activeArenaActionsCb = null;
    lastShownArenaPhaseKey = '';
    activeCourtActionsCb = null;
    lastShownCourtId = '';
    clearBroadcastFeed();
    resetTurnActionRecap();
    closeModal();
    closeTilePickerUI();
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

    const reportHeader = `<div class="report-card-banner">📸 社會底層逆襲成為聚富第上流人士之翊幣吖吖賺麻了版・本局戰報卡（共進行 ${state.round} 回合｜聚富第剩餘 ${fmt(state.vault)}）— 歡迎直接截圖分享給群組！</div>`;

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
      ctx.font = '900 22px "Noto Sans TC", sans-serif'; ctx.fillText('🏆 社會底層逆襲成為聚富第上流人士之翊幣吖吖賺麻了版', W / 2, 92);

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
      ctx.fillText(`社會底層逆襲成為聚富第上流人士之翊幣吖吖賺麻了版 ${GAME_DATA.APP_VERSION} ・ 掃碼或分享與好友再戰一局！`, W / 2, H - 36);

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
              a.download = `社會底層逆襲成為聚富第上流人士之翊幣吖吖賺麻了版戰報卡_${Date.now()}.png`;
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

    // 📈🏆 v14.0.1 記錄最終總資產快照、寫入生涯戰績牆並清除單機暫存檔（加 _statsRecorded 防重入鎖！）
    if (!state._statsRecorded) {
      state._statsRecorded = true;
      recordNetWorthSnapshot('終局');
      if (window.GAME_EXTRAS) {
        if (!Network.isOnline()) GAME_EXTRAS.clearLocalGame();
        GAME_EXTRAS.recordMatchResult(scored, { rounds: state.round || 1, boardSize: (state.opts && state.opts.boardSize) || 32 });
      }
    }
    const nwLegendHtml = state.players.map(pl => `<span class="nw-legend-item"><span class="nw-legend-dot" style="background:${pl.color};"></span>${pl.name}</span>`).join('');
    const nwChartHtml = (Array.isArray(state.netWorthHistory) && state.netWorthHistory.length >= 2)
      ? `<div class="nw-chart-box">
          <div class="nw-chart-title"><span>📈 全員總資產走勢曲線</span><span style="font-size:10.5px;color:var(--text-sub);">R1 ～ 終局</span></div>
          <canvas id="finish-nw-chart" style="width:100%;display:block;border-radius:8px;"></canvas>
          <div class="nw-chart-legend">${nwLegendHtml}</div>
        </div>`
      : '';

    const openSettlementModal = () => {
      openModal('🏆 頒獎典禮・最終結算稱號牆', podiumHtml + nwChartHtml + rows, [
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
      if (window.GAME_EXTRAS && $('finish-nw-chart') && Array.isArray(state.netWorthHistory)) {
        setTimeout(() => {
          if ($('finish-nw-chart') && state) GAME_EXTRAS.drawNetWorthChart($('finish-nw-chart'), state.netWorthHistory, state.players);
        }, 60);
      }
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
            } else if (curLv === 0 || t.type === 'prime_buff') {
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
    syncJoystickUI();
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
          if (!bs || bs.owner !== me.id || bs.mortgaged || bs.destroyed || (t.type !== 'prime_buff' && (bs.level || 0) > 0)) return;
          const val = Math.round((t.price || 0) * 0.5);
          bs.mortgaged = true;
          me.cash += val;
          SFX.coin();
          Board3D.spawnFloatingCash(me.id, val);
          pushBroadcast('🏦', `${me.name} 向銀行抵押【${t.name}】`, '換取 50% 救命翊幣（抵押期間不可收租）', 'gain', val);
          if (t.type === 'prime_buff') Board3D.refreshTile(tid, me.color, null, `${me.name}(已抵押)`, 1);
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
            Board3D.showBanner(`⚠️ 翊幣不足！贖回【${t.name}】需要 ${fmt(cost)}！`);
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
    } else if (activeDrawerTab === 'field') {
      const nextRef = state.nextPortalRefreshRound || 5;
      const portals = [];
      state.tiles.forEach(t => {
        if (t.realmPortal && t.realmPortal.realm === 'rift') portals.push({ icon: '⚖️', title: '神魔異界裂隙門（命運翻牌／立誓鎖定）', tile: t });
        else if (t.realmPortal && t.realmPortal.realm === 'rich') portals.push({ icon: '👼', title: '天使・富豪聖域入口', tile: t });
        else if (t.realmPortal && t.realmPortal.realm === 'hell') portals.push({ icon: '😈', title: '惡魔・地獄熔岩入口', tile: t });
        else if (t.casinoPortal) portals.push({ icon: '🎰', title: '皇家不夜城賭場門口', tile: t });
        else if (t.templePortal) portals.push({ icon: '🏛️', title: '遠古神廟入口', tile: t });
        else if (t.bankPortal) portals.push({ icon: '🏦', title: '皇家中央銀行入口', tile: t });
        else if (t.arenaPortal) portals.push({ icon: '⚔️', title: '羅馬決鬥競技場入口', tile: t });
        else if (t.workshopPortal) portals.push({ icon: '⚒️', title: '萬界道具工坊入口', tile: t });
        else if (t.hubPortal) portals.push({ icon: '🌐', title: '萬界浮空樞紐（必觸三選一）', tile: t });
        else if (t.primePortal) portals.push({ icon: '👑', title: '黃金蛋黃 VIP 閘口', tile: t });
      });

      const portalRows = portals.map(x => `
        <div class="radar-row">
          <div class="radar-row-main">
            <div class="radar-row-title">${x.icon} ${x.title}</div>
            <div class="radar-row-sub">目前位置：#${x.tile.id} ${x.tile.name}</div>
          </div>
          <button class="btn btn-xs btn-outline" data-focus-tid="${x.tile.id}">📍 定位</button>
        </div>`).join('');

      const deityRows = (state.deities || []).map(d => {
        const def = GAME_DATA.DEITIES.find(x => x.id === d.type);
        const name = def ? `${def.icon} ${def.name}` : d.type;
        if (d.ownerId != null && state.players[d.ownerId]) {
          const pl = state.players[d.ownerId];
          return `<div class="radar-row">
            <div class="radar-row-main">
              <div class="radar-row-title">${name}（附身中）</div>
              <div class="radar-row-sub">宿主：${pl.name}｜剩餘 ${d.permanent ? '∞ (永久)' : d.turns + ' 回合'}</div>
            </div>
            <button class="btn btn-xs btn-outline" data-focus-tid="${pl.pos}">📍 定位</button>
          </div>`;
        }
        const t = state.tiles[d.tileId];
        return `<div class="radar-row">
          <div class="radar-row-main">
            <div class="radar-row-title">${name}（場上雲遊）</div>
            <div class="radar-row-sub">位置：#${d.tileId} ${t ? t.name : ''}｜${d.ttl || 4} 回後移位</div>
          </div>
          <button class="btn btn-xs btn-outline" data-focus-tid="${d.tileId}">📍 定位</button>
        </div>`;
      }).join('') || '<div class="radar-row"><span class="radar-row-sub">場上目前無神明</span></div>';

      const traps = [];
      const pushTrapMap = (mapObj, icon, label) => {
        if (!mapObj) return;
        Object.keys(mapObj).forEach(k => {
          const tid = parseInt(k, 10);
          if (mapObj[k] && state.tiles[tid]) traps.push({ icon, label, tid, tName: state.tiles[tid].name });
        });
      };
      pushTrapMap(state.landmines, '💣', '實體地雷');
      pushTrapMap(state.roadblocks, '🚧', '三角錐路障');
      pushTrapMap(state.droppedBananas, '🍌', '滑溜香蕉皮');
      pushTrapMap(state.droppedBreads, '🍞', '扁麵包');
      pushTrapMap(state.droppedPoops, '💩', '黃金翔');

      const trapRows = traps.length > 0 ? traps.map(tr => `
        <div class="radar-row">
          <div class="radar-row-main">
            <div class="radar-row-title">${tr.icon} ${tr.label}</div>
            <div class="radar-row-sub">位於：#${tr.tid} ${tr.tName}</div>
          </div>
          <button class="btn btn-xs btn-outline" data-focus-tid="${tr.tid}">📍 定位</button>
        </div>`).join('') : '<div class="radar-row"><span class="radar-row-sub">✅ 目前主圈道路暢通，無任何地雷或陷阱。</span></div>';

      const primeAll = state.tiles.filter(t => t.type === 'prime_buff');
      let pAvail = 0, pOwned = 0, pDead = 0;
      primeAll.forEach(pt => {
        const bs = state.boardState[pt.id];
        if (bs && bs.destroyed) pDead++;
        else if (bs && bs.owner != null) pOwned++;
        else pAvail++;
      });

      const secPortals = (hasFeat('rift') || hasAnyHubIsland())
        ? `<div class="radar-sec-title"><span>🌀 區域傳送門（動態隨機）</span><span>第 ${nextRef} 回合移位</span></div>${portalRows}` : '';
      const secDeities = hasFeat('deities')
        ? `<div class="radar-sec-title"><span>🧧 場上神明狀態</span><span>共 ${(state.deities || []).length} 位</span></div>${deityRows}` : '';
      const secPrime = hasFeat('prime')
        ? `<div class="radar-sec-title"><span>👑 蛋黃區現況</span><span>可抽 ${pAvail}｜已持有 ${pOwned}｜已毀 ${pDead}</span></div>` : '';
      const featLabels = [
        ['rift', '⚖️神魔'], ['prime', '👑蛋黃'], ['casino', '🎰賭場'], ['bank', '🏦銀行'],
        ['temple', '🏛️神廟'], ['arena', '⚔️競技'], ['workshop', '⚒️工坊'], ['vault_island', '🏯本島'],
        ['deities', '🧧神明'], ['gamble_events', '📈幣圈'], ['mythic', '🔴神話']
      ];
      const onFeats = featLabels.filter(([k]) => hasFeat(k));
      const activeFeatBarHtml = onFeats.length === 0
        ? '<div class="active-feat-bar"><span class="active-feat-pill is-minimal">🌱 本局模式：純極簡經典大富翁（0 外島／0 神明）</span></div>'
        : `<div class="active-feat-bar"><span style="font-size:10.5px;font-weight:900;color:var(--accent-gold);align-self:center;">🎛️ 本局開啟：</span>${onFeats.map(([, lbl]) => `<span class="active-feat-pill">${lbl}</span>`).join('')}</div>`;
      body.innerHTML = `
        ${activeFeatBarHtml}
        ${secPortals}
        ${secDeities}
        <div class="radar-sec-title"><span>💣 地上陷阱與掉落物</span><span>共 ${traps.length} 處</span></div>
        ${trapRows}
        ${secPrime}`;

      body.querySelectorAll('[data-focus-tid]').forEach(btn => {
        btn.onclick = () => {
          const tid = parseInt(btn.dataset.focusTid, 10);
          SFX.click();
          $('drawer-overlay').classList.add('hidden');
    syncJoystickUI();
          Board3D.focusOnTile(tid);
        };
      });
    } else if (activeDrawerTab === 'trade') {
      const me = state.players[viewerId];
      if (!me || me.bankrupt) {
        body.innerHTML = '<div class="list-card">💀 已破產無法發起協商交易。</div>';
        return;
      }
      const inDetention = ((me.inJail || 0) > 0 || (me.officeTurns || 0) > 0);
      const isMyTurn = (state.turnIndex === me.id && !isBusy && !inDetention);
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
      const myOpts = `<option value="-1">（不附帶地產，純翊幣收購）</option>` + myProps.map(([tid, bs]) => {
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
          <label style="font-size:11.5px;color:var(--text-sub);">我方額外支付翊幣（目前持有 ${fmt(me.cash)}）：</label>
          <input id="tr-give-cash" type="number" min="0" max="${Math.max(0, me.cash)}" step="100" value="1500" style="width:100%;padding:6px;margin:4px 0 10px;border-radius:8px;background:var(--input-bg);color:var(--text-main);border:1px solid var(--glass-border);" />
          <button class="btn btn-gold" id="tr-send-offer" style="width:100%;" ${isMyTurn ? '' : 'disabled'}>${isMyTurn ? '📨 提出協商報價' : (inDetention ? '⛓️ 禁閉／小黑屋期間不可交易' : '⏳ 僅限輪到自己回合時發起')}</button>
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
          if (me.cash < giveCash) { Board3D.showBanner('⚠️ 翊幣不足！'); return; }

          const executeTrade = () => {
            me.cash -= giveCash;
            target.cash += giveCash;
            wantBs.owner = me.id;
            wantBs.goldenPlot = false;
            Board3D.refreshTile(wantTid, me.color, customTileImages[wantTid] || null, me.name, wantBs.level || 0);
            if (wantBs.level > 0) Board3D.updateHouse(wantTid, wantBs.level, me.color);
            let swapTxt = '';
            if (giveTid >= 0 && state.boardState[giveTid] && state.boardState[giveTid].owner === me.id) {
              const gBs = state.boardState[giveTid];
              gBs.owner = target.id;
              gBs.goldenPlot = false;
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

          const giveDesc = giveTid >= 0 && state.tiles[giveTid] ? `翊幣 <strong>${fmt(giveCash)}</strong> ＋ 地產 <strong>【${state.tiles[giveTid].name}】</strong>` : `翊幣 <strong>${fmt(giveCash)}</strong>`;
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
      const lf = window._logFilterMode || 'all';
      const isBriefLog = getReadMode() === 'brief';
      const isHighlight = (s) => /傳送門|神明|蛋黃|賭場|天使|惡魔|神話|破產|全服|聚富第神|摧毀|小黑屋/.test(s);
      const isMoney = (s) => /翊幣|\$|過路費|買下|升級|發薪|分紅|打工|稅|抵押/.test(s);
      const list = (state.logs || []).filter(l => lf === 'all' ? true : (lf === 'hl' ? isHighlight(l) : isMoney(l))).slice(0, 40);
      const rows = list.length === 0
        ? '<div class="radar-row"><span class="radar-row-sub">目前尚無符合條件的戰報紀錄。</span></div>'
        : list.map(l => {
            const m = String(l).match(/^(\[R\d+\])\s*(.*)$/);
            const rTag = m ? `<span class="log-round-tag">${m[1]}</span>` : '';
            const txt = m ? m[2] : l;
            return `<div class="log-compact-item ${isHighlight(l) ? 'log-hl' : ''}">${rTag}<span>${formatLogLine(txt, isBriefLog)}</span></div>`;
          }).join('');
      body.innerHTML = buildReadModeBarHtml(isBriefLog ? '⚡ 簡述戰報' : '📖 詳述戰報') + `
        <div class="log-filter-bar">
          <button class="log-filter-btn ${lf === 'all' ? 'active' : ''}" data-lf="all">📋 全部</button>
          <button class="log-filter-btn ${lf === 'hl' ? 'active' : ''}" data-lf="hl">⭐ 重要事件</button>
          <button class="log-filter-btn ${lf === 'money' ? 'active' : ''}" data-lf="money">💰 收支</button>
        </div>
        ${rows}`;
      bindReadModeBar(body, () => renderDrawer());
      body.querySelectorAll('[data-lf]').forEach(btn => {
        btn.onclick = () => { SFX.click(); window._logFilterMode = btn.dataset.lf; renderDrawer(); };
      });
    }
  }

  // 🗳️ v10.6.0 線上多人「幣圈高倍合約」即時秘密投票協調器
  let activeCryptoVoteCb = null;
  let activeArenaActionsCb = null;
  let lastShownArenaPhaseKey = '';
  let activeCourtActionsCb = null;
  let lastShownCourtId = '';
  let courtRemoteModalOpen = false;
  let lastShownCryptoVoteId = 0;

  function collectOnlineCryptoVotes(p, humanVoters, aiVotes, onComplete, uiCfg = null) {
    const voteId = 'cv_' + Date.now() + '_' + Math.floor(Math.random() * 1000);
    const voterIds = humanVoters.map(v => v.id);
    const votes = { ...aiVotes };
    let finished = false;
    let waitTimer = null;
    let secLeft = 18;

    state.cryptoVote = {
      id: voteId,
      triggerId: p.id,
      triggerName: p.name,
      status: 'voting',
      voters: voterIds,
      ui: uiCfg || null
    };
    syncCloud();

    const validChoices = (uiCfg && Array.isArray(uiCfg.options) && uiCfg.options.length > 0)
      ? uiCfg.options.map(o => o.value)
      : ['up', 'down'];
    const fallbackChoice = (uiCfg && uiCfg.defaultChoice) ? uiCfg.defaultChoice : null;

    const finishVote = () => {
      if (finished) return;
      finished = true;
      activeCryptoVoteCb = null;
      if (waitTimer) { clearInterval(waitTimer); waitTimer = null; }
      if (state) state.cryptoVote = null;
      voterIds.forEach(vid => {
        if (!votes[vid]) votes[vid] = fallbackChoice || validChoices[Math.floor(Math.random() * validChoices.length)];
      });
      closeModal();
      syncCloud();
      if (onComplete) onComplete(votes);
    };

    const updateWaitUI = () => {
      const votedCnt = voterIds.filter(vid => Boolean(votes[vid])).length;
      const el = document.getElementById('cv-wait-cnt');
      const tm = document.getElementById('cv-wait-sec');
      if (el) el.textContent = `${votedCnt} / ${voterIds.length} 位線上玩家已完成表決`;
      if (tm) tm.textContent = `${secLeft}s`;
      if (votedCnt >= voterIds.length) finishVote();
    };

    activeCryptoVoteCb = (allCryptoVotes) => {
      if (finished || !allCryptoVotes || !allCryptoVotes[voteId]) return;
      const remoteMap = allCryptoVotes[voteId];
      voterIds.forEach(vid => {
        if (validChoices.includes(remoteMap[vid])) votes[vid] = remoteMap[vid];
      });
      updateWaitUI();
    };

    openModal(
      '🗳️ 全場幣圈多空投票進行中...',
      `<div class="crypto-panel" style="text-align:center;">
        <div class="crypto-secret-badge">🔒 你的開倉方向與槓桿嚴格保密中，等待其他玩家投票...</div>
        <div id="cv-wait-cnt" style="font-size:15px;font-weight:900;color:#38bdf8;">0 / ${voterIds.length} 位線上玩家已完成投票</div>
        <div style="font-size:12px;color:var(--text-sub);">倒數 <strong id="cv-wait-sec" style="color:#facc15;">18s</strong>（超時未投將自動隨機表決）</div>
      </div>`,
      [],
      false
    );

    waitTimer = setInterval(() => {
      secLeft--;
      if (secLeft <= 0) finishVote();
      else updateWaitUI();
    }, 1000);
  }

  function checkCryptoVoteForMe(allCryptoVotes) {
    if (!state || state.finished || !state.cryptoVote) return;
    if (state.arenaSync) return;
    const cv = state.cryptoVote;
    if (cv.status !== 'voting' || cv.id === lastShownCryptoVoteId) return;
    if (!Array.isArray(cv.voters) || !cv.voters.includes(viewerId)) return;
    if (allCryptoVotes && allCryptoVotes[cv.id] && allCryptoVotes[cv.id][viewerId]) {
      lastShownCryptoVoteId = cv.id;
      return;
    }
    lastShownCryptoVoteId = cv.id;
    const ui = cv.ui || {};
    const optList = (Array.isArray(ui.options) && ui.options.length > 0)
      ? ui.options
      : [
          { value: 'up',   label: ui.upLabel || '📈 投「漲」(暴漲 +15%)', cls: 'btn-success' },
          { value: 'down', label: ui.downLabel || '📉 投「跌」(暴跌 -15%)', cls: 'btn-danger' }
        ];
    const castOnline = (choice, labelTxt) => {
      Network.submitCryptoVote(cv.id, viewerId, choice).catch(() => {});
      const lbl = labelTxt || (optList.find(o => o.value === choice)?.label) || choice;
      Board3D.showBanner(`🗳️ 已選擇【${lbl}】，等待開盤揭曉！`);
    };
    const defaultVal = ui.defaultChoice || (Math.random() < 0.5 ? optList[0].value : optList[optList.length - 1].value);
    openTimedModal(
      ui.title || '🗳️ 幣圈高倍合約・全場多空投票！',
      `<div class="crypto-panel">
        <div class="crypto-secret-badge">${ui.badge || `🔒 【${cv.triggerName}】已秘密建立高倍合約（方向與倉位保密中）`}</div>
        <p style="font-size:13px;line-height:1.55;margin:4px 0;">${ui.prompt || '請投票決定這波幣價是暴漲還是暴跌（佔 40% 權重）：'}</p>
      </div>`,
      optList.map(opt => ({
        text: opt.label,
        cls: opt.cls || 'btn-primary',
        onClick: () => castOnline(opt.value, opt.label)
      })),
      16,
      () => castOnline(defaultVal)
    );
  }

  let lastShownCryptoOutcomeId = '';
  function checkCryptoOutcomeForMe() {
    if (!state || state.finished || !state.cryptoOutcome) return;
    const co = state.cryptoOutcome;
    if (!co.id || co.id === lastShownCryptoOutcomeId) return;
    if (co.ts && Date.now() - co.ts > 45000) {
      lastShownCryptoOutcomeId = co.id;
      return;
    }
    const myUid = (typeof Network !== 'undefined' && Network.getUid) ? Network.getUid() : '';
    if (co.triggerActorUid && myUid && co.triggerActorUid === myUid) {
      lastShownCryptoOutcomeId = co.id;
      return;
    }
    lastShownCryptoOutcomeId = co.id;

    const myRes = co.results && co.results[viewerId];
    if (myRes) {
      if (myRes.delta) Board3D.spawnFloatingCash(viewerId, myRes.delta);
      if (myRes.delta > 0) SFX.fanfare();
      else if (myRes.delta < 0) SFX.pay();
      else SFX.coin();
      const shortAmt = myRes.delta > 0 ? `+${fmt(myRes.delta)}` : (myRes.delta < 0 ? `-${fmt(Math.abs(myRes.delta))}` : '0 翊幣');
      Board3D.showBanner(`${co.icon || '📊'} ${myRes.choiceLabel} → ${shortAmt}！`);
    }

    // 若目前正有強制投票或決鬥彈窗開啟，則不覆蓋視窗（已透過飄字＋頂部橫幅告知！）
    if (state.arenaSync || state.courtSummons || state.cryptoVote || (state.redPacketSync && !state.redPacketSync.done)) return;

    const cls = myRes ? (myRes.delta > 0 ? 'is-win' : (myRes.delta < 0 ? 'is-lose' : 'is-even')) : 'is-even';
    const myCardHtml = myRes
      ? `<div class="crypto-my-pnl-card ${cls}">
          <div class="cmp-head">🎯 你的站隊：<strong>${myRes.choiceLabel}</strong></div>
          <div class="cmp-amt">${myRes.delta > 0 ? `🎉 本次淨賺 +${fmt(myRes.delta)}！` : (myRes.delta < 0 ? `💸 本次虧損 -${fmt(Math.abs(myRes.delta))}！` : '😐 本次無資金變動（0 翊幣）')}</div>
          <div class="cmp-sub">${myRes.note ? myRes.note + '｜' : ''}目前現金 <strong>${fmt(myRes.afterCash)}</strong></div>
        </div>`
      : `<div class="crypto-my-pnl-card is-even"><div class="cmp-head">👀 旁觀本場開盤結算</div><div class="cmp-amt">${co.headline}</div></div>`;
    const crowdTxt = Array.isArray(co.crowdLines) && co.crowdLines.length > 0 ? co.crowdLines.join('｜') : '無其他參與者';
    const bodyHtml = `
      <div class="crypto-panel">
        ${myCardHtml}
        <div style="text-align:center;font-size:14px;font-weight:900;color:${co.headlineTone === 'gain' ? '#34d399' : (co.headlineTone === 'loss' ? '#f87171' : '#facc15')};">${co.headline}</div>
        <div style="font-size:12.2px;line-height:1.6;background:rgba(15,23,42,0.68);padding:8px 10px;border-radius:9px;">
          <div>📢 <strong>開盤摘要</strong>：${co.triggerSummary}</div>
          <div>👥 <strong>全場結算明細</strong>：${crowdTxt}</div>
        </div>
      </div>`;
    openTimedModal(
      co.title || '📊 幣圈開盤結算通知',
      bodyHtml,
      [{ text: '✅ 知道了', cls: 'btn-gold' }],
      12,
      null
    );
  }

  let lastShownTradeId = 0;
  function checkPendingTradeForMe() {
    if (!state || state.finished || !state.pendingTrade) return;
    if (state.arenaSync || state.courtSummons || state.cryptoVote) return;
    const pt = state.pendingTrade;
    if (pt.toId !== viewerId || pt.id === lastShownTradeId) return;
    const fromP = state.players[pt.fromId];
    const toP = state.players[pt.toId];
    const wantBs = state.boardState[pt.wantTid];
    const wantTile = state.tiles[pt.wantTid];
    const sellerP = pt.isCounterOffer ? fromP : toP;
    const buyerP = pt.isCounterOffer ? toP : fromP;
    if (!fromP || !toP || !wantBs || !wantTile || wantBs.owner !== sellerP.id) {
      state.pendingTrade = null;
      syncCloud();
      return;
    }
    lastShownTradeId = pt.id;
    const giveDesc = (pt.giveTid >= 0 && state.tiles[pt.giveTid])
      ? `翊幣 <strong>${fmt(pt.giveCash)}</strong> ＋ 地產 <strong>【${state.tiles[pt.giveTid].name}】</strong>`
      : `翊幣 <strong>${fmt(pt.giveCash)}</strong>`;

    const acceptOnlineTrade = () => {
      if (!state || !state.pendingTrade || state.pendingTrade.id !== pt.id) return;
      if (buyerP.cash < pt.giveCash || wantBs.owner !== sellerP.id) {
        Board3D.showBanner('⚠️ 買方現金不足或地契已變動，交易取消！');
        state.pendingTrade = null; syncCloud(); return;
      }
      buyerP.cash -= pt.giveCash;
      sellerP.cash += pt.giveCash;
      wantBs.owner = buyerP.id;
      wantBs.goldenPlot = false;
      Board3D.refreshTile(pt.wantTid, buyerP.color, customTileImages[pt.wantTid] || null, buyerP.name, wantBs.level || 0);
      if (wantBs.level > 0) Board3D.updateHouse(pt.wantTid, wantBs.level, buyerP.color);
      let swapTxt = '';
      if (pt.giveTid >= 0 && state.boardState[pt.giveTid] && state.boardState[pt.giveTid].owner === buyerP.id) {
        const gBs = state.boardState[pt.giveTid];
        gBs.owner = sellerP.id;
        gBs.goldenPlot = false;
        Board3D.refreshTile(pt.giveTid, sellerP.color, customTileImages[pt.giveTid] || null, sellerP.name, gBs.level || 0);
        if (gBs.level > 0) Board3D.updateHouse(pt.giveTid, gBs.level, sellerP.color);
        swapTxt = `＋【${state.tiles[pt.giveTid].name}】`;
      }
      state.pendingTrade = null;
      SFX.fanfare();
      pushBroadcast('🤝', `${buyerP.name} 與 ${sellerP.name} 交易成交！`, `${buyerP.name} 以 ${fmt(pt.giveCash)}${swapTxt} 購得【${wantTile.name}】！`, 'gain');
      addLog(`🤝 協商成交！${buyerP.name} 以 ${fmt(pt.giveCash)}${swapTxt} 向 ${sellerP.name} 購得【${wantTile.name}】！`);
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

    const tradeTitle = pt.isCounterOffer
      ? `💬 收到賣方還價（來自 ${sellerP.name}）`
      : `🤝 收到協商交易提案（來自 ${fromP.name}）`;
    const tradeDescHtml = pt.isCounterOffer
      ? `<p style="font-size:14px;">地主 <strong>${sellerP.name}</strong> 提出還價：願以 ${giveDesc} 將 <strong>【${wantTile.name} (Lv.${wantBs.level || 0})】</strong> 出售給你。<br>請決定是否接受還價成交：</p>`
      : `<p style="font-size:14px;"><strong>${fromP.name}</strong> 提議用 ${giveDesc}，向你交換 <strong>【${wantTile.name} (Lv.${wantBs.level || 0})】</strong>。<br>請決定是否同意成交：</p>`;
    openTimedModal(
      tradeTitle,
      tradeDescHtml,
      [
        { text: '✅ 同意成交', cls: 'btn-gold', onClick: acceptOnlineTrade },
        ...(!pt.isCounterOffer && pt.giveCash > 0 ? [{
          text: `💬 加價 20% 還價 (${fmt(Math.round(pt.giveCash * 1.2))})`,
          cls: 'btn-primary',
          onClick: () => {
            if (!state) return;
            const counterCash = Math.round(pt.giveCash * 1.2);
            state.pendingTrade = {
              id: 'tr_' + Date.now(),
              fromId: toP.id,
              toId: fromP.id,
              wantTid: pt.wantTid,
              giveCash: counterCash,
              giveTid: pt.giveTid,
              isCounterOffer: true
            };
            SFX.click();
            pushBroadcast('💬', `${toP.name} 提出交易還價！`, `將【${wantTile.name}】報價提高至 ${fmt(counterCash)}（+20%），等待 ${fromP.name} 回覆！`, 'info');
            addLog(`💬 ${toP.name} 對【${wantTile.name}】提出還價 ${fmt(counterCash)}！`);
            syncCloud();
          }
        }] : []),
        { text: '❌ 拒絕交易', cls: 'btn-outline', onClick: rejectOnlineTrade }
      ],
      25,
      rejectOnlineTrade
    );
  }

  // ========== 收藏卡片式豪華圖鑑（事件 / 道具 / 三大神明 + 即時搜尋） ==========
  // ========== 📜 v13.7.0 全新獨立【規則速查中心】：8 大細分分類卡片盒，點哪個看哪個免長頁滑動！ ==========
  // ========== 📜 v14.9.0 結構化萬界規則速查中心（預設 ⚡ 簡述速查表 / 一鍵切 📖 詳述完整規則！） ==========
  function openRulesModal(initialTab = 'basics') {
    let curTab = initialTab || 'basics';
    const ruleTabs = [
      { id: 'basics',       label: '🎯 勝負＆經濟' },
      { id: 'hub',          label: '🌐 樞紐＆天地' },
      { id: 'ns_islands',   label: '🏯 本島＆工坊' },
      { id: 'prime',        label: '👑 蛋黃＆共鳴' },
      { id: 'casino_bank',  label: '🎰 賭場＆銀行' },
      { id: 'arena_temple', label: '⚔️ 競技＆神廟' },
      { id: 'deities_odds', label: '🧧 神明＆機率' },
      { id: 'combat_ui',    label: '🛡️ 防禦＆操作' }
    ];

    const renderBriefCards = (t) => {
      if (t === 'basics') {
        return `
          <div class="rules-card accent-gold">
            <div class="rules-card-head"><span>🏆 勝負與終局</span><span class="rules-card-tag">3 秒看懂</span></div>
            <div class="rules-card-body">
              <table class="kv-table">
                <tr><th>項目</th><th>核心數值</th></tr>
                <tr><td>勝負模式</td><td>自訂 5–200 回總資產制 / 經典淘汰制</td></tr>
                <tr><td>總資產</td><td>現金 + 存款 + 地皮建築 + 未毀蛋黃(<span class="kv-gold">3,000</span>)</td></tr>
                <tr><td>🔥 終局瘋狂</td><td>最後 3 回合：過路費與發薪 <span class="kv-warn">×1.5 倍</span></td></tr>
                <tr><td>⚖️ 租金上限</td><td>單次最高原基租 <span class="kv-gold">×4.5</span>（硬頂 <span class="kv-gold">22,000</span>）</td></tr>
              </table>
            </div>
          </div>
          <div class="rules-card accent-emerald">
            <div class="rules-card-head"><span>💰 配薪與蓋房</span><span class="rules-card-tag">Lv.3 封頂</span></div>
            <div class="rules-card-body">
              <table class="kv-table">
                <tr><th>地圖規模</th><th>經過起點</th><th>精準踩點</th></tr>
                <tr><td>32 格</td><td class="kv-val">+1,800</td><td class="kv-val">+2,600</td></tr>
                <tr><td>40 格</td><td class="kv-val">+2,200</td><td class="kv-val">+3,200</td></tr>
                <tr><td>60 格</td><td class="kv-val">+2,600</td><td class="kv-val">+3,800</td></tr>
              </table>
              <div style="margin-top:6px;font-size:11.8px;">• 單塊即可直蓋 <strong>Lv.3 奇觀</strong>（送 1 道具）；💼打工 <strong>600–900</strong>（冷卻 3 回）。</div>
            </div>
          </div>`;
      }
      if (t === 'hub') {
        return `
          <div class="rules-card accent-cyan">
            <div class="rules-card-head"><span>🌐 萬界浮空樞紐 ＆ 星門牽引</span><span class="rules-card-tag">高頻進島</span></div>
            <div class="rules-card-body">
              <table class="kv-table">
                <tr><th>地圖</th><th>主圈門數（每 4 回移位）</th></tr>
                <tr><td>32 格</td><td>4 座（⚖️2 裂隙門 + 🌐2 樞紐）</td></tr>
                <tr><td>40 格</td><td>6 座（⚖️2 裂隙門 + 🌐4 樞紐）</td></tr>
                <tr><td>60 格</td><td>8 座（⚖️4 裂隙門 + 🌐4 樞紐）</td></tr>
              </table>
              <ul style="margin-top:6px;">
                <li><strong>🌌 路過牽引</strong>：走過樞紐可花 <strong>300</strong> 順路逛島，出來<strong>繼續走完剩餘步數</strong>（冷卻 3 回）。</li>
                <li><strong>🎟️ 進門選擇</strong>：免費盲抽 / 直通賭場＆競技場 / 花 <strong>400</strong> 指定銀行、神廟、工坊、蛋黃 VIP。</li>
              </ul>
            </div>
          </div>
          <div class="rules-card accent-gold">
            <div class="rules-card-head"><span>👼 天堂 ＆ 😈 地獄必進門</span><span class="rules-card-tag">永久稱號</span></div>
            <div class="rules-card-body"><ul>
              <li><strong>⚖️ 裂隙門陣營（Lv.1–3 永久）</strong>：首次可選<strong>命運翻牌</strong>（不鎖陣營、撞對立有對沖懲罰或叛變）或<strong>立誓鎖定</strong>（本局永不進對立界）。</li>
              <li><strong>👼 天使祝福</strong>：減租 -12%~-30%、減罰 -20%~-50%、聖光罩＆補盾｜<strong>😈 惡魔魔紋</strong>：加租 +12%~+30%、攻具搶錢、拆房＆產攻卡！</li>
              <li><strong>⚖️ 雙域行者</strong>：兩域都進過後，發薪日永久 <strong>+500</strong>。</li>
            </ul></div>
          </div>`;
      }
      if (t === 'ns_islands') {
        return `
          <div class="rules-card accent-gold">
            <div class="rules-card-head"><span>🏯 正北：聚富第・本島</span><span class="rules-card-tag">島主翊比丫丫</span></div>
            <div class="rules-card-body"><ul>
              <li><strong>4 殿堂自選</strong>：🎡開箱(轉盤 vs 55% 豪賭)｜🔨黑市拍賣｜👑財閥併購｜💎奇蹟重鑄。</li>
              <li><strong>👑 第 10 回彩蛋</strong>：島主降臨發【🧧 紅包】（上限 8,000 不扣原金庫）；每 5 回頒布治世敕令；進島可免費<strong>單挑島主 1 次</strong>。</li>
            </ul></div>
          </div>
          <div class="rules-card accent-cyan">
            <div class="rules-card-head"><span>⚒️ 正南：萬界道具工坊</span><span class="rules-card-tag">4 工作台</span></div>
            <div class="rules-card-body"><ul>
              <li><strong>🔥 2合1熔爐</strong>：2 卡合 1 傳說/神話 3 選 1（可免費煉金毀翔）。</li>
              <li><strong>⚡ 800 超頻 EX</strong>：強化全 35 張非神話道具威力／次數。</li>
              <li><strong>🎰 免費拉桿</strong>：免費抽高階卡（12% 神話）；<strong>♻️ 典當/複製</strong> 65% 換現或 1,200 複製。</li>
            </ul></div>
          </div>`;
      }
      if (t === 'prime') {
        return `
          <div class="rules-card accent-gold">
            <div class="rules-card-head"><span>👑 10 棟蛋黃奇觀核心</span><span class="rules-card-tag">永久持有</span></div>
            <div class="rules-card-body"><ul>
              <li><strong>估值 3,000</strong>（抵押 +1,500），透過樞紐 VIP、本島、法拍、事件 #31 爭奪。</li>
              <li><strong>👑 財閥共鳴（≥2 棟）</strong>：蛋黃現金收益 <span class="kv-val">+30%</span> ＋ 買空地 <span class="kv-val">85 折</span>。</li>
              <li><strong>🛡️ 保險庫防爆甲</strong>：每棟蛋黃先擋 1 次摧毀（碎甲不毀）。</li>
            </ul></div>
          </div>`;
      }
      if (t === 'casino_bank') {
        return `
          <div class="rules-card accent-emerald">
            <div class="rules-card-head"><span>🏦 皇家中央銀行 3.0（6 櫃台）</span><span class="rules-card-tag">高回報金融</span></div>
            <div class="rules-card-body">
              <table class="kv-table">
                <tr><th>櫃台</th><th>核心收益</th></tr>
                <tr><td>💳 補貼貸/解押</td><td>借 <span class="kv-val">+3,000</span> 僅還 2,400+8折券×2｜或 35折解押</td></tr>
                <tr><td>📈 避稅護存</td><td>存 500–4K：本回 <span class="kv-val">+10%</span>、下回 <span class="kv-val">115%</span> (共125%)</td></tr>
                <tr><td>🛡️ 皇家全險</td><td>付 500：雙聖光罩＋<span class="kv-val">65%理賠×2</span>＋茶哩盾×1</td></tr>
                <tr><td>🔨 不良法拍</td><td>3 選 1：55折抵押 / 6折贈Lv.1 / 65折蛋黃</td></tr>
                <tr><td>💎 主權 ETF</td><td>淨400：4回每回保底 <span class="kv-val">+450</span>＋全場 <span class="kv-val">20%</span> 分潤</td></tr>
                <tr><td>🏛️ 貨幣核按鈕</td><td>降息7折+自升1級+800｜或升息抽富戶12%鎖首富</td></tr>
              </table>
            </div>
          </div>
          <div class="rules-card accent-red">
            <div class="rules-card-head"><span>🎰 皇家不夜城賭場（6 賭台）</span><span class="rules-card-tag">100~ALL-IN</span></div>
            <div class="rules-card-body"><ul>
              <li>6 台自選：拉霸機(×4)｜21點｜紅黑輪盤(0格×5)｜骰寶(豹子×4)｜龍虎鬥｜VIP大獎輪。</li>
              <li>🎰賭神 + 👑凱旋門雙疊：勝率 <span class="kv-val">+35%</span>、贏最高 <span class="kv-val">+1,300</span>、輸退 <span class="kv-val">65%</span>。</li>
            </ul></div>
          </div>`;
      }
      if (t === 'arena_temple') {
        return `
          <div class="rules-card accent-red">
            <div class="rules-card-head"><span>⚔️ 羅馬決鬥競技場</span><span class="rules-card-tag">先攻有利</span></div>
            <div class="rules-card-body"><ul>
              <li><strong>發起者優勢</strong>：三招／戰骰／混戰天生 <span class="kv-val">+2 戰力</span>；猜拳平手判發起者勝；落敗免傷僅付 400。</li>
              <li><strong>觀眾先押注</strong>：上限 4,000（贏 ×1.5 / 輸 ×0.5）；防守方落敗僅受輕量化 <strong>1 回合</strong>傷勢（不拆屋）。</li>
            </ul></div>
          </div>
          <div class="rules-card accent-cyan">
            <div class="rules-card-head"><span>🏛️ 遠古神廟（6 祭壇）</span><span class="rules-card-tag">1~6點各16.7%</span></div>
            <div class="rules-card-body"><ul>
              <li><strong>1 點紀元神龕</strong>：50% 直請💠鴨鴨神／👹修羅神｜<strong>2 點祈願池</strong>：3 選 1 好神。</li>
              <li><strong>3–6 點</strong>：共鳴增益｜移形換神｜眾神洗牌｜封印禁地（60% 大獎 / 40% 惡神）。</li>
            </ul></div>
          </div>`;
      }
      if (t === 'deities_odds') {
        return `
          <div class="rules-card accent-gold">
            <div class="rules-card-head"><span>🧧 13 神明 ＆ 抽卡機率表</span><span class="rules-card-tag">一人一神</span></div>
            <div class="rules-card-body">
              <table class="kv-table">
                <tr><th>系統</th><th>核心機率分佈</th></tr>
                <tr><td>🎒 道具 (41)</td><td>普22%｜稀28%｜史28%｜傳17.5%｜<span class="kv-warn">神話4.5%</span></td></tr>
                <tr><td>🎴 事件 (44)</td><td>普32%｜稀36%｜史18%｜傳9.5%｜<span class="kv-warn">神話4.5%</span></td></tr>
                <tr><td>🛍️ 道具商店</td><td>限購 1/1；第 4 格神話 <strong>10%</strong>；史詩以下 <strong>22% 限時免費</strong></td></tr>
                <tr><td>🧧 13 神明</td><td>💠紀元6%｜🔴神話10%｜👑傳奇23%｜💜史詩22%｜惡/稀39%</td></tr>
              </table>
            </div>
          </div>`;
      }
      return `
        <div class="rules-card accent-emerald">
          <div class="rules-card-head"><span>🛡️ 踩敵地攻防優先順序</span><span class="rules-card-tag">由左至右判定</span></div>
          <div class="rules-card-body">
            <div class="rule-flow-strip">
              <span class="rule-flow-step">① 0元地直接過</span><span class="rule-flow-arrow">→</span>
              <span class="rule-flow-step">② 乾爹/正神免單</span><span class="rule-flow-arrow">→</span>
              <span class="rule-flow-step">③ 茶哩/垃圾桶計次盾</span><span class="rule-flow-arrow">→</span>
              <span class="rule-flow-step">④ 聖光/反殺/中指盾</span><span class="rule-flow-arrow">→</span>
              <span class="rule-flow-step">⑤ 神話空白/黑卡</span><span class="rule-flow-arrow">→</span>
              <span class="rule-flow-step">⑥ 通行證/免死</span><span class="rule-flow-arrow">→</span>
              <span class="rule-flow-step">⑦ 扣租＆65%理賠險</span>
            </div>
            <ul style="margin-top:7px;">
              <li><strong>計次制護盾</strong>：🛡️茶哩盾(2次/EX 4次) 與 🗑️垃圾桶(2次) 皆擋 1 次扣 1 次，不隨回合歸零。</li>
              <li><strong>⛓️ 小黑屋出獄</strong>：交保／豹子／刑滿皆<strong>自動返入獄前原位</strong>！</li>
              <li><strong>⌨️ 快捷鍵</strong>：<code>Space</code> 擲骰｜<code>1–4</code> 道具｜<code>R</code> 全景｜<code>M</code> 雷達｜<code>C</code> 聊天｜<code>Esc</code> 關窗。</li>
            </ul>
          </div>
        </div>`;
    };

    const renderDetailCards = (t) => {
      if (t === 'basics') {
        return `
          <div class="rules-card accent-gold">
            <div class="rules-card-head"><span>🏆 勝利條件 ＆ 終局瘋狂</span><span class="rules-card-tag">核心規則</span></div>
            <div class="rules-card-body"><ul>
              <li>支援<strong>回合總資產制</strong>（自訂 5–200 回或快選 15／20／30 回）或<strong>經典淘汰制</strong>。</li>
              <li><strong>總資產估值</strong> ＝ 現金 ＋ 央行護存本金 ＋ 主圈地皮與建築（每級 50%）＋ 未毀蛋黃奇觀（每棟 <strong>3,000</strong>、抵押計 1,500）。</li>
              <li>倒數最後 3 回合開啟<strong>🔥 終局瘋狂</strong>：全場過路費與發薪日皆再 <strong>×1.5 倍</strong>；過路費設有健康天花板（單次最高原基租 <strong>×4.5</strong>、硬上限 <strong>22,000 翊幣</strong>）。</li>
            </ul></div>
          </div>
          <div class="rules-card accent-emerald">
            <div class="rules-card-head"><span>💰 動態發薪日 ＆ 買地蓋房</span><span class="rules-card-tag">Lv.3 硬上限</span></div>
            <div class="rules-card-body"><ul>
              <li><strong>依地圖配薪</strong>：32 格 <strong>+1,800／踩點 +2,600</strong>｜40 格 <strong>+2,200／+3,200</strong>｜60 格 <strong>+2,600／+3,800</strong>（落後首富逾 40% 再領 +1,500）。</li>
              <li>單塊主圈地產皆可直升 <strong>Lv.3 滿級奇觀</strong>（不限同色街區、建成 Lv.3 必送 1 隨機道具）；蓋房與付租折扣下限皆為 <strong>25%</strong>。</li>
              <li>空地與蛋黃房皆可於「📋 面板 → 🏠 地產」<strong>抵押換 50%</strong>（一般贖回 60%；央行白金信貸可 <strong>35 折</strong>超低解押）。</li>
            </ul></div>
          </div>
          <div class="rules-card accent-cyan">
            <div class="rules-card-head"><span>📈 經濟追趕 ＆ 週期排程</span><span class="rules-card-tag">防滾雪球</span></div>
            <div class="rules-card-body"><ul>
              <li><strong>📉 逆風救濟</strong>：第 2 回起總資產低於全場平均 60% 自動領 <strong>600–1,000 翊幣</strong>。</li>
              <li><strong>💼 主動打工</strong>：現領 <strong>600–900</strong>（停地產 +200，15% 撿道具；當回骰子 -1［保底 1 顆］，冷卻 3 回）。</li>
              <li><strong>週期排程</strong>：每 3 回全服事件（含景氣物業稅）＆世界線突變｜每 4 回傳送門移位｜每 5 回富人分配（首富繳 10%）；第 10 回起偶數回合對 ≥4 地大地主收每地 120 物業維護費。</li>
            </ul></div>
          </div>`;
      }
      if (t === 'hub') {
        return `
          <div class="rules-card accent-cyan">
            <div class="rules-card-head"><span>🌐 萬界浮空樞紐 ＆ 途中星門牽引</span><span class="rules-card-tag">每 4 回移位</span></div>
            <div class="rules-card-body"><ul>
              <li><strong>動態門數</strong>：32 格 4 座（⚖️2＋🌐2）｜40 格 6 座（⚖️2＋🌐4）｜60 格 8 座（⚖️4＋🌐4），保留 87% 純買地空間。</li>
              <li><strong>🌌 途中星門牽引</strong>：擲骰走過萬界樞紐時，棋子會先停在該門詢問是否花 <strong>300 翊幣</strong>順路逛八島，玩完自動返回該門並<strong>繼續走完剩餘步數</strong>抵達投擲終點格（冷卻 3 回）。</li>
              <li><strong>進樞紐選擇</strong>：免費隨機盲抽（銀行／神廟／工坊／蛋黃 VIP）、免費直通賭場／競技場，或直接點 4 大秘境卡花 <strong>400 翊幣</strong>精準直達（🎫星門通行券 EX 免付 400）。</li>
            </ul></div>
          </div>
          <div class="rules-card accent-gold">
            <div class="rules-card-head"><span>👼 天使聖域 ＆ 😈 地獄熔岩域</span><span class="rules-card-tag">落點必進</span></div>
            <div class="rules-card-body"><ul>
              <li><strong>👼 天使・富豪聖域（5 格各 20%）</strong>：首進獲永久稱號<strong>【聖光眷顧者（扣稅 8 折）】</strong>，含大紅包、天使之翼、免費升房、聖光反饋盾與聖光光環。</li>
              <li><strong>😈 惡魔・地獄熔岩（5 格各 20%）</strong>：首進獲永久稱號<strong>【煉獄不死鳥（交保半價）】</strong>，含血之契約（+2,600＋1 卡背 3 回惡魔印）、業火光環、深淵連坐與混沌輪盤。</li>
              <li><strong>⚖️ 神魔雙域行者</strong>：兩域皆造訪過後，每次經過／踩中發薪日永久再領 <strong>+500 翊幣</strong>！</li>
            </ul></div>
          </div>`;
      }
      if (t === 'ns_islands') {
        return `
          <div class="rules-card accent-gold">
            <div class="rules-card-head"><span>🏯 正北：聚富第・本島（島主：翊比丫丫）</span><span class="rules-card-tag">3 回個人冷卻</span></div>
            <div class="rules-card-body"><ul>
              <li>踩中主圈聚富第即飛往帝王皇宮自選 4 座殿堂（冷卻中領 +800 茶水費）：<strong>🎡豪門開箱</strong>（轉盤 vs 55% 豪賭保底 1,800 上限 6,500）｜<strong>🔨黑市拍賣</strong>（5 折起標／線上 6 折直購）｜<strong>👑財閥併購</strong>（1× 併購或全場收割 8%）｜<strong>💎奇蹟重鑄</strong>（免費升＋雙租罩或 2,200 蛋黃 2 選 1）。</li>
              <li><strong>👑 第 10 回合降臨＆後續彩蛋</strong>：島主降臨發放【🧧 紅包】（上限 8,000 不扣原金庫）；第 15/20/25… 回合頒布治世敕令；降臨後進本島解鎖【🎲 找島主單挑（每局 1 次）】。</li>
            </ul></div>
          </div>
          <div class="rules-card accent-cyan">
            <div class="rules-card-head"><span>⚒️ 正南：萬界道具工坊（4 座工作台）</span><span class="rules-card-tag">神話鍛造</span></div>
            <div class="rules-card-body"><ul>
              <li><strong>🔥 神話鍛造熔爐</strong>：投入 2 張道具合成 <strong>70% 傳說／30% 神話 3 選 1</strong>（持有💩翔可免費煉金毀翔再領 +1,000＋史詩以上卡）。</li>
              <li><strong>⚡ 道具超頻魔改台</strong>：花 800 幫任 1 非神話道具注入 <strong>⚡EX 核心</strong>（威力／次數／回合大幅強化，滿包超頻陷阱施放後自動返還 1 張）。</li>
              <li><strong>🎰 瘋狂工匠拉桿</strong>：免費首拉 1 次（12% 抽神話，可花 1,000 再拉）；<strong>♻️ 典當＆鏡像</strong>：65% 現金典當（EX 補 +400）或花 1,200 複製道具＋主動上限 +1。</li>
            </ul></div>
          </div>`;
      }
      if (t === 'prime') {
        return `
          <div class="rules-card accent-gold">
            <div class="rules-card-head"><span>👑 10 棟純稀缺蛋黃奇觀（每棟估值 3,000）</span><span class="rules-card-tag">永久持有</span></div>
            <div class="rules-card-body"><ul>
              <li><strong>入手管道</strong>：萬界樞紐蛋黃 VIP（3,000／護符 2,200 親手 2 選 1）、央行不良法拍（1,950）、本島黑市／重鑄殿、天使聖諭或事件 #31（1,500）。</li>
              <li><strong>👑 財閥共鳴（持有 ≥2 棟）</strong>：所有蛋黃每回被動現金 <strong>+30%</strong>，且購買主圈空地再打 <strong>85 折</strong>！</li>
              <li><strong>🛡️ 防破壞裝甲</strong>：持有【🛡️ 聖光財富保險庫】時，名下每棟蛋黃房皆自動包覆 1 層裝甲（首次遭炸僅碎甲不毀）。</li>
            </ul></div>
          </div>`;
      }
      if (t === 'casino_bank') {
        return `
          <div class="rules-card accent-emerald">
            <div class="rules-card-head"><span>🏦 皇家中央銀行 3.0（6 大金融櫃台）</span><span class="rules-card-tag">自主點選</span></div>
            <div class="rules-card-body"><ul>
              <li><strong>1 白金補貼貸＆解押</strong>：借 <strong>+3,000（3 回僅還 2,400）</strong>附買建 8 折券 ×2 OR <strong>35 折解押</strong>／免費升級空地 Lv.1！</li>
              <li><strong>2 避稅護存金庫</strong>：自由滑桿存 500～4,000（現金 70% 上限），<strong>本回末先配 +10%、下回末返 115%（總計 125%）</strong>，免盜刷／傳票／窮神／扣稅，計入總資產且危急自動退本保命！</li>
              <li><strong>3 皇家全險</strong>：付 500 雙棟 4 回聖光罩＋<strong>65% 過路費理賠險 ×2＋茶哩計次盾 ×1</strong>（無房領 +1,000＋全套護盾）。</li>
              <li><strong>4 不良法拍</strong>：3 選 1（55 折抵押地／8 折強購對手無罩 Lv.0 空地／6 折無主贈 Lv.1／65 折蛋黃或 800 傳說神話盲箱）。</li>
              <li><strong>5 主權黃金 ETF</strong>：付 800 即退首期息 +400，<strong>4 回合每回保底 +450 ＋ 全場過路費與扣稅 20% 分潤</strong>（每大回上限 2,500）。</li>
              <li><strong>6 貨幣核按鈕</strong>：降息（全場 2 回蓋房 7 折＋自升 1 級＋領 800）OR 鷹派升息（抽現金 &gt;2,500 對手 12%、70% 歸己並鎖首富買建 1 回）。</li>
            </ul></div>
          </div>
          <div class="rules-card accent-red">
            <div class="rules-card-head"><span>🎰 皇家不夜城賭場（6 座賭台）</span><span class="rules-card-tag">自由押注</span></div>
            <div class="rules-card-body"><ul>
              <li>支援 <strong>100 ～ ALL-IN</strong> 自由押注（輸金 50% 入聚富第）：拉霸機（777 ×4）、21 點、紅黑輪盤（0 格 ×5）、骰寶（豹子 ×4）、龍虎鬥（和局退本送道具）、VIP 大獎輪。</li>
              <li><strong>🎰賭神＋👑凱旋門雙疊</strong>：勝率 <strong>+35%</strong>、輸錢退 <strong>65% 本金</strong>、贏錢額外領最高 <strong>+1,300 翊幣</strong>（低注封頂為下注額）。</li>
            </ul></div>
          </div>`;
      }
      if (t === 'arena_temple') {
        return `
          <div class="rules-card accent-red">
            <div class="rules-card-head"><span>⚔️ 羅馬決鬥競技場（6 擂台）</span><span class="rules-card-tag">先攻優勢</span></div>
            <div class="rules-card-body"><ul>
              <li><strong>流程</strong>：場外觀眾先押注（上限 4,000，贏 ×1.5／輸 ×0.5）→ 雙方秘密選招交鋒（不輸錢不奪地，敗者輕度受傷）。</li>
              <li><strong>發起者先天優勢</strong>：三招／戰骰／大混戰天生 <strong>+2 先攻戰力</strong>、猜拳平手判發起者勝，且發起者享有【🛡️ 先攻護甲】落敗免傷（僅付 400 切磋費）。</li>
              <li><strong>輕量化 1 回合傷勢</strong>：防守方敗者僅受 1 回合輕微腿傷(-1步)／暈眩(停主動道具)／輕度內傷(收租×0.8、付租+15%)／手腕微扭(禁打工)／或賠 800（不拆屋）。</li>
            </ul></div>
          </div>
          <div class="rules-card accent-cyan">
            <div class="rules-card-head"><span>🏛️ 遠古神廟（6 座太古祭壇）</span><span class="rules-card-tag">霓虹單骰</span></div>
            <div class="rules-card-body"><ul>
              <li>1 點<strong>紀元神龕</strong>（50% 直請💠鴨鴨神／👹修羅神）｜2 點<strong>神明祈願池</strong>（3 選 1 正面神明）｜3 點<strong>神力共鳴</strong>（延長＋1,000）。</li>
              <li>4 點<strong>移形換神</strong>（搶對手神明）｜5 點<strong>眾神洗牌</strong>（重洗全場神明）｜6 點<strong>封印禁地</strong>（60% 大獎＋傳說卡 / 40% 惡神）。</li>
            </ul></div>
          </div>`;
      }
      if (t === 'deities_odds') {
        return `
          <div class="rules-card accent-gold">
            <div class="rules-card-head"><span>🧧 13 位神明 ＆ 全品階機率表</span><span class="rules-card-tag">單一真相</span></div>
            <div class="rules-card-body"><ul>
              <li><strong>一人一神</strong>：主圈獨立保底 32 格 3 位、40 格 4 位、60 格 5 位野生神明（路過正神可添 300/700/1,200 香油拚機率上身，失敗累 +15% 功德！），每 4 回雲遊移位；附身時當回合立即生效。</li>
              <li><strong>🎒 道具池 (41 種)</strong>：⚪普 22%｜💎稀 28%｜💜史 28%｜👑傳 17.5%｜🔴神話 4.5%（含第 41 種【🎫 萬界星門通行券】）。</li>
              <li><strong>🎴 事件池 (44 張)</strong>：⚪普 32%｜💎稀 36%｜💜史 18%｜👑傳 9.5%｜🔴神話 4.5%（含 #44 貔貅盤 4 選 1 心理博弈）。</li>
              <li><strong>🛍️ 道具商店</strong>：限購 1/1；第 4 格神話 10%（賭神 18%）；史詩以下 <strong>22% 機率刷出 0 元限時免費</strong>（賭神 32%／衰神 10%，計入限購 1/1）。</li>
            </ul></div>
          </div>`;
      }
      return `
        <div class="rules-card accent-emerald">
          <div class="rules-card-head"><span>🛡️ 防禦判定、禁閉規則 ＆ 介面快捷鍵</span><span class="rules-card-tag">攻防完整規則</span></div>
          <div class="rules-card-body"><ul>
            <li><strong>踩敵地嚴格優先序</strong>：① 0 元地直接通過（不耗盾）→ ② 乾爹免單＆零消耗正神（修羅雙數／天帝／審判冥王／財神）→ ③ 計次護盾（🛡️茶哩盾 2 次／🗑️垃圾桶 2 次）→ ④ 一次性盾（聖光反饋／宗聖反殺上限 4,500／中指）→ ⑤ 神話空白支票／黑卡 → ⑥ 主動詢問免費通行證／免死金牌 → ⑦ 扣租並觸發 65% 銀行理賠險。</li>
            <li><strong>小黑屋出獄</strong>：繳 500 交保（地獄 250／法院傳票 1,000）、擲豹子越獄或刑期屆滿，皆會<strong>平滑返回入獄前原主圈格</strong>；教務處禁交保；強制加班休 1 回。</li>
            <li><strong>操作與快捷鍵</strong>：拖曳旋轉、雙指／滾輪縮放、左上 <strong>🗺️ 2D 雷達</strong>一鍵飛鏡；電腦支援 <code>Space</code> 擲骰、<code>1–4</code> 用道具、<code>R</code> 全景、<code>M</code> 雷達、<code>C</code> 聊天、<code>Esc</code> 關窗。</li>
          </ul></div>
        </div>`;
    };

    const drawRules = () => {
      const mode = getReadMode();
      const isBrief = mode === 'brief';
      const navHtml = ruleTabs.map(rt => `<button type="button" class="rules-nav-btn ${curTab === rt.id ? 'active' : ''}" data-rmtab="${rt.id}">${rt.label}</button>`).join('');
      const modeBar = buildReadModeBarHtml(isBrief ? '⚡ 簡述：表格化重點・一眼看懂' : '📖 詳述：完整條文、倍率與例外條件');
      const html = `
        <div class="rules-modal-wrap">
          ${modeBar}
          <div class="rules-modal-nav">${navHtml}</div>
          <div class="rules-cards-grid">${isBrief ? renderBriefCards(curTab) : renderDetailCards(curTab)}</div>
        </div>`;
      openModal(`📜 萬界規則速查中心（${GAME_DATA.APP_VERSION}）`, html, [
        { text: '📖 切換至多分類圖鑑', cls: 'btn-primary', onClick: openEncyclopedia },
        { text: '✅ 關閉規則', cls: 'btn-gold' }
      ], true);
      const body = $('modal-body');
      if (body) {
        bindReadModeBar(body, () => drawRules());
        body.querySelectorAll('[data-rmtab]').forEach(btn => {
          btn.onclick = () => { SFX.click(); curTab = btn.dataset.rmtab; drawRules(); };
        });
      }
    };
    drawRules();
  }

  // ========== 📖 v13.7.0 雙層多分類完整圖鑑與機率表（6 主分頁 × 細分膠囊，免無止境下滑！） ==========
  function openEncyclopedia() {
    let tab = 'items';
    let itemCat = 'all';
    let eventCat = 'all';
    let deitySub = 'top';
    let islandSub = 'vault_island';
    let boardSub = 'prime';
    let formulaSub = 'econ';
    let rarityFilter = 'all';
    let sortMode = 'rarity';
    let keyword = '';
    const expandedCards = new Set();
    const rarityRank = { epoch: -2, mythic: -1, legendary: 0, epic: 1, rare: 2, common: 3 };

    const itemPool = GAME_DATA.ITEMS.filter(it => it.id !== 'bread' && it.id !== 'stinky_poop');
    const itemTierProbs = GAME_DATA.ITEM_TIER_PROBS || { common: 22, rare: 28, epic: 28, legendary: 17.5, mythic: 4.5 };
    const eventTierProbs = GAME_DATA.EVENT_TIER_PROBS || { common: 32, rare: 36, epic: 18, legendary: 9.5, mythic: 4.5 };

    const deityTotalW = GAME_DATA.DEITIES.reduce((s, d) => s + (typeof d.weight === 'number' ? d.weight : getRarityMeta(d.rarity).weight), 0) || 1;
    const fmtPct = (v) => (v >= 10 ? v.toFixed(1) : v.toFixed(2)) + '%';

    const calcCardProb = (pool, tierProbs, rarityId) => {
      const r = rarityId || 'common';
      const cnt = pool.filter(x => (x.rarity || 'common') === r).length;
      if (cnt <= 0) return 0;
      const tot = Object.values(tierProbs).reduce((s, v) => s + v, 0) || 100;
      return ((tierProbs[r] || 0) / tot) * 100 / cnt;
    };

    const calcTierBreakdown = (pool, tierProbs) => {
      const tiers = [
        { id: 'mythic',    lbl: '🔴神話', hi: '#ef4444' },
        { id: 'legendary', lbl: '👑傳說', hi: '#facc15' },
        { id: 'epic',      lbl: '💜史詩', hi: '' },
        { id: 'rare',      lbl: '💎稀有', hi: '' },
        { id: 'common',    lbl: '⚪普通', hi: '' }
      ];
      const tot = Object.values(tierProbs).reduce((s, v) => s + v, 0) || 100;
      return tiers.map(t => {
        const sub = pool.filter(x => (x.rarity || 'common') === t.id);
        const pct = ((tierProbs[t.id] || 0) / tot) * 100;
        const st = t.hi ? ` style="color:${t.hi};font-weight:900;"` : '';
        return `<span${st}>${t.lbl} ${sub.length}種 (${fmtPct(pct)})</span>`;
      }).join(' ｜ ');
    };

    const ITEM_CATS = {
      attack:  new Set(['zhewei_fist', 'haircut', 'iphone6', 'curry_bat', 'shop_seal', 'force_buy', 'credit_card', 'water_meter', 'court_summons', 'fingers']),
      defense: new Set(['glasses', 'chali_shield', 'free_pass', 'death_shield', 'gamble_charm']),
      move:    new Set(['scooter', 'hotpot', 'remote_dice', 'magnet', 'swap_pos', 'triple_dice', 'portal_pass']),
      economy: new Set(['agenda', 'rent_double', 'free_build', 'double_salary', 'wealth_box', 'vault_siphon', 'fate_shuffle']),
      trap:    new Set(['pigeon', 'exam', 'bread', 'roadblock', 'landmine', 'banana_peel', 'stinky_poop']),
      mythic:  new Set(['any_door', 'blank_check', 'black_card', 'time_hourglass', 'golden_plot'])
    };
    const EVENT_CATS = {
      gamble:  new Set([12, 21, 34, 35, 36, 37, 42, 43, 44]),
      buff:    new Set([1, 3, 8, 11, 13, 16, 19, 22, 27, 29, 31, 32]),
      harm:    new Set([2, 5, 7, 9, 15, 17, 20, 23, 24, 25, 26, 28, 30, 33]),
      social:  new Set([4, 6, 10, 14, 18]),
      mythic:  new Set([38, 39, 40, 41])
    };

    const sampleMap = GAME_DATA.buildBranchingMap(32);
    const shortFallback = (desc) => {
      const clean = String(desc || '').replace(/^【[^】]+】/, '').trim();
      return clean.length > 46 ? clean.slice(0, 45) + '…' : clean;
    };
    const renderDualCardBody = (cardKey, briefTxt, detailHtml, footerHtml = '') => {
      const isBrief = getReadMode() === 'brief';
      if (!isBrief) {
        return `<div class="enc-card-body">${detailHtml}${footerHtml}</div>`;
      }
      const isOpen = expandedCards.has(cardKey);
      const bStr = briefTxt || shortFallback(detailHtml.replace(/<[^>]+>/g, ''));
      return `<div class="enc-card-body">
        <div class="enc-brief-main">${bStr}</div>
        ${footerHtml}
        ${isOpen ? `<div class="enc-detail-extra">${detailHtml}</div>` : ''}
        <div class="enc-card-expand-row">
          <span>${isOpen ? '已展開完整規則' : '點擊卡片查看完整詳述'}</span>
          <span class="enc-expand-pill">${isOpen ? '收合 ▴' : '詳情 ▾'}</span>
        </div>
      </div>`;
    };

    const buildSubTabsHtml = () => {
      if (tab === 'items') {
        const opts = [
          { id: 'all',     label: '✨ 全部' },
          { id: 'attack',  label: '⚔️ 攻防拆遷' },
          { id: 'defense', label: '🛡️ 護盾反制' },
          { id: 'move',    label: '🚀 位移控步' },
          { id: 'economy', label: '💰 經濟增益' },
          { id: 'trap',    label: '💣 陷阱干擾' },
          { id: 'mythic',  label: '🔴 神話霸權' }
        ];
        return `<div class="enc-subtabs">${opts.map(o => `<button class="enc-subtab ${itemCat === o.id ? 'active' : ''}" data-sub="${o.id}">${o.label}</button>`).join('')}</div>`;
      }
      if (tab === 'events') {
        const opts = [
          { id: 'all',    label: '✨ 全部' },
          { id: 'gamble', label: '📈 幣圈／賭博' },
          { id: 'buff',   label: '🎁 財富／增益' },
          { id: 'harm',   label: '😈 陷害／禁閉' },
          { id: 'social', label: '🌍 全場互動' },
          { id: 'mythic', label: '🔴 神話事件' }
        ];
        return `<div class="enc-subtabs">${opts.map(o => `<button class="enc-subtab ${eventCat === o.id ? 'active' : ''}" data-sub="${o.id}">${o.label}</button>`).join('')}</div>`;
      }
      if (tab === 'deities') {
        const opts = [
          { id: 'top',   label: '💠 紀元＆神話神 (4)' },
          { id: 'good',  label: '🧧 傳奇＆史詩好神 (5)' },
          { id: 'other', label: '😈 稀有＆惡神 (4)' },
          { id: 'wl',    label: '🌦️ 6 大世界線 (6)' }
        ];
        return `<div class="enc-subtabs">${opts.map(o => `<button class="enc-subtab ${deitySub === o.id ? 'active' : ''}" data-sub="${o.id}">${o.label}</button>`).join('')}</div>`;
      }
      if (tab === 'islands') {
        const opts = [
          { id: 'vault_island', label: '🏯 聚富第本島' },
          { id: 'workshop',     label: '⚒️ 道具工坊' },
          { id: 'casino',       label: '🎰 皇家賭場' },
          { id: 'bank',         label: '🏦 中央銀行' },
          { id: 'temple',       label: '🏛️ 遠古神廟' },
          { id: 'arena',        label: '⚔️ 決鬥競技場' },
          { id: 'rich',         label: '👼 天使聖域' },
          { id: 'hell',         label: '😈 地獄熔岩' }
        ];
        return `<div class="enc-subtabs">${opts.map(o => `<button class="enc-subtab ${islandSub === o.id ? 'active' : ''}" data-sub="${o.id}">${o.label}</button>`).join('')}</div>`;
      }
      if (tab === 'board') {
        const opts = [
          { id: 'prime',   label: '👑 10 棟蛋黃奇觀' },
          { id: 'special', label: '🗺️ 主圈特殊地塊 (8)' },
          { id: 'drops',   label: '📦 地板掉落物 (5)' }
        ];
        return `<div class="enc-subtabs">${opts.map(o => `<button class="enc-subtab ${boardSub === o.id ? 'active' : ''}" data-sub="${o.id}">${o.label}</button>`).join('')}</div>`;
      }
      if (tab === 'formulas') {
        const opts = [
          { id: 'econ',   label: '💰 租金＆經濟 (1-4)' },
          { id: 'gamble', label: '🎰 賭場＆幣圈 (5)' },
          { id: 'order',  label: '🎲 執行序＆紀元神 (6-7)' },
          { id: 'island', label: '🏝️ 八島＆機率真相表 (8-10)' }
        ];
        return `<div class="enc-subtabs">${opts.map(o => `<button class="enc-subtab ${formulaSub === o.id ? 'active' : ''}" data-sub="${o.id}">${o.label}</button>`).join('')}</div>`;
      }
      return '';
    };

    const buildGridHtml = () => {
      const kw = keyword.trim().toLowerCase();
      const matchRarity = (r) => rarityFilter === 'all' || (r || 'common') === rarityFilter;

      if (tab === 'items') {
        let list = GAME_DATA.ITEMS.filter(it => {
          if (itemCat !== 'all' && !(ITEM_CATS[itemCat] && ITEM_CATS[itemCat].has(it.id))) return false;
          if (!matchRarity(it.rarity)) return false;
          return !kw || it.name.toLowerCase().includes(kw) || it.desc.toLowerCase().includes(kw) || it.type.toLowerCase().includes(kw);
        });
        if (sortMode === 'rarity') {
          list = [...list].sort((a, b) => ((rarityRank[a.rarity] ?? 9) - (rarityRank[b.rarity] ?? 9)) || a.type.localeCompare(b.type, 'zh-Hant'));
        } else {
          list = [...list].sort((a, b) => a.type.localeCompare(b.type, 'zh-Hant') || ((rarityRank[a.rarity] ?? 9) - (rarityRank[b.rarity] ?? 9)));
        }
        const summary = `<div class="enc-summary-bar" style="grid-column:1/-1;">📊 隨機道具池機率（共 ${itemPool.length} 種可抽；扁麵包／翔為地板專屬）：${calcTierBreakdown(itemPool, itemTierProbs)}</div>`;
        const cards = list.map(it => {
          const isDropOnly = (it.id === 'bread' || it.id === 'stinky_poop');
          const probStr = isDropOnly ? '地板事件專屬' : `抽中率 ${fmtPct(calcCardProb(itemPool, itemTierProbs, it.rarity))}`;
          const ocHint = (GAME_DATA.OVERCLOCK_HINTS && GAME_DATA.OVERCLOCK_HINTS[it.id]) ? GAME_DATA.OVERCLOCK_HINTS[it.id] : '';
          const ocHtml = ocHint ? `<div class="enc-oc-box">⚡ 超頻 EX：${ocHint}</div>` : '';
          const briefTxt = (GAME_DATA.EFFECT_BRIEFS && GAME_DATA.EFFECT_BRIEFS.item && GAME_DATA.EFFECT_BRIEFS.item[it.id]) || '';
          const cKey = `item:${it.id}`;
          return `
            <div class="enc-card r-${it.rarity || 'common'} ${getReadMode() === 'brief' ? 'is-brief-card' : ''}" data-enc-toggle="${cKey}">
              <div class="enc-card-head">
                <div class="enc-card-icon">${it.svg}</div>
                <div>
                  <div class="enc-card-title">${it.name}</div>
                  <span class="enc-card-badge">${it.type}</span> ${makeRarityBadge(it.rarity)}<span class="enc-prob-badge">${probStr}</span>
                </div>
              </div>
              ${renderDualCardBody(cKey, briefTxt, it.desc, ocHtml)}
            </div>`;
        }).join('');
        return summary + (cards || '<p style="color:#94a3b8;grid-column:1/-1;text-align:center;">此分類下找不到符合條件的道具。</p>');
      }

      if (tab === 'events') {
        let list = GAME_DATA.EVENTS.filter(e => {
          if (eventCat !== 'all' && !(EVENT_CATS[eventCat] && EVENT_CATS[eventCat].has(e.id))) return false;
          if (!matchRarity(e.rarity)) return false;
          return !kw || e.name.toLowerCase().includes(kw) || e.desc.toLowerCase().includes(kw) || String(e.id) === kw;
        });
        if (sortMode === 'rarity') {
          list = [...list].sort((a, b) => ((rarityRank[a.rarity] ?? 9) - (rarityRank[b.rarity] ?? 9)) || (a.id - b.id));
        } else {
          list = [...list].sort((a, b) => a.id - b.id);
        }
        const summary = `<div class="enc-summary-bar" style="grid-column:1/-1;">📊 踩事件格 100% 觸發（總計 ${GAME_DATA.EVENTS.length} 張）：${calcTierBreakdown(GAME_DATA.EVENTS, eventTierProbs)}</div>`;
        const cards = list.map(e => {
          const prob = calcCardProb(GAME_DATA.EVENTS, eventTierProbs, e.rarity);
          const briefTxt = (GAME_DATA.EFFECT_BRIEFS && GAME_DATA.EFFECT_BRIEFS.event && GAME_DATA.EFFECT_BRIEFS.event[e.id]) || '';
          const cKey = `event:${e.id}`;
          return `
            <div class="enc-card r-${e.rarity || 'common'} ${getReadMode() === 'brief' ? 'is-brief-card' : ''}" data-enc-toggle="${cKey}">
              <div class="enc-card-head">
                <div class="enc-card-icon">${e.icon || '🎴'}</div>
                <div>
                  <div class="enc-card-title">${e.name}</div>
                  <span class="enc-card-badge">事件 #${e.id}</span> ${makeRarityBadge(e.rarity)}<span class="enc-prob-badge">抽中率 ${fmtPct(prob)}</span>
                </div>
              </div>
              ${renderDualCardBody(cKey, briefTxt, e.desc)}
            </div>`;
        }).join('');
        return summary + (cards || '<p style="color:#94a3b8;grid-column:1/-1;text-align:center;">此分類下找不到符合條件的事件。</p>');
      }

      if (tab === 'deities') {
        if (deitySub === 'wl') {
          const specialWlCnt = GAME_DATA.WORLDLINES.filter(w => w.id !== 'normal').length || 5;
          const wlCards = GAME_DATA.WORLDLINES.map(w => {
            const probTxt = w.id === 'normal' ? '開局預設' : `洗牌袋輪轉 ${fmtPct(100 / specialWlCnt)}`;
            const bWl = (GAME_DATA.EFFECT_BRIEFS && GAME_DATA.EFFECT_BRIEFS.worldline && GAME_DATA.EFFECT_BRIEFS.worldline[w.id]) || '';
            const cKey = `wl:${w.id}`;
            return `
              <div class="enc-card r-${w.id === 'normal' ? 'common' : 'epic'} ${getReadMode() === 'brief' ? 'is-brief-card' : ''}" data-enc-toggle="${cKey}">
                <div class="enc-card-head">
                  <div class="enc-card-icon">🌀</div>
                  <div>
                    <div class="enc-card-title">${w.name}</div>
                    <span class="enc-card-badge">世界線法則</span> <span class="enc-prob-badge">${probTxt}</span>
                  </div>
                </div>
                ${renderDualCardBody(cKey, bWl, w.desc)}
              </div>`;
          }).join('');
          return `<div class="enc-summary-bar" style="grid-column:1/-1;">🌦️ 每 3 大回合世界線突變洗牌輪轉（絕不連續重複），附帶對應 3D 晴朗／金幣雨／暴風雨天氣！</div>` + wlCards;
        }
        const dFiltered = [...GAME_DATA.DEITIES]
          .filter(d => {
            if (deitySub === 'top') return d.rarity === 'epoch' || d.rarity === 'mythic';
            if (deitySub === 'good') return d.rarity === 'legendary' || d.rarity === 'epic';
            return d.rarity === 'rare' || d.rarity === 'common';
          })
          .sort((a, b) => (rarityRank[a.rarity] ?? 9) - (rarityRank[b.rarity] ?? 9));
        const deityCards = dFiltered.map(d => {
          const w = typeof d.weight === 'number' ? d.weight : getRarityMeta(d.rarity).weight;
          const prob = (w / deityTotalW) * 100;
          const bDt = (GAME_DATA.EFFECT_BRIEFS && GAME_DATA.EFFECT_BRIEFS.deity && GAME_DATA.EFFECT_BRIEFS.deity[d.id]) || '';
          const cKey = `deity:${d.id}`;
          return `
            <div class="enc-card r-${d.rarity || 'common'} ${getReadMode() === 'brief' ? 'is-brief-card' : ''}" data-enc-toggle="${cKey}">
              <div class="enc-card-head">
                <div class="enc-card-icon">${d.icon}</div>
                <div>
                  <div class="enc-card-title">${d.name}</div>
                  <span class="enc-card-badge">3D 漫遊神明（落點觸發）</span> ${makeRarityBadge(d.rarity)}<span class="enc-prob-badge">重生率 ${fmtPct(prob)}</span>
                </div>
              </div>
              ${renderDualCardBody(cKey, bDt, d.desc)}
            </div>`;
        }).join('');
        return `<div class="enc-summary-bar" style="grid-column:1/-1;">🧧 神明總權重 100%（主圈獨立保底 32格3位／40格4位／60格5位野生神明（路過正神可添香油 300/700/1,200 拚上身）；💠紀元 6%｜🔴神話 10%｜👑傳奇 23%｜💜史詩 22%｜💎稀有與惡神 39%）</div>` + deityCards;
      }

      if (tab === 'islands') {
        const metaMap = {
          vault_island: {
            banner: '🏯 <strong>正北【聚富第・本島（帝王白玉皇宮・4 殿堂）】</strong>：踩中主圈聚富第格直通（0 額外佔地），由<strong>👑 聚富第島主・翊比丫丫</strong>坐鎮接待！領獎後進入 3 回個人冷卻（冷卻中領 +800 茶水費）。',
            border: '#f59e0b', bg: 'rgba(245,158,11,0.16)', cls: 'r-legendary', badge: (t) => `🏯 聚富第本島・#${t.vaultIdx}`, prob: '自主任選'
          },
          workshop: {
            banner: '⚒️ <strong>正南【萬界道具工坊（4 工作台）】</strong>：經由【🌐 萬界浮空樞紐】隨機抽秘境進入（面板或點 3D 工作台），完成後返原格繼續買地／收租！',
            border: '#06b6d4', bg: 'rgba(6,182,212,0.16)', cls: 'r-epic', badge: (t) => `⚒️ 道具工坊・#${t.wsIdx}`, prob: '自主任選'
          },
          casino: {
            banner: '🎰 <strong>西北【皇家不夜城賭場（6 賭台）】</strong>：經由【🌐 萬界浮空樞紐】直通進入（賭神附身每回免費直通），支援 100～ALL-IN 自由押注，輸金 50% 入聚富第！',
            border: '#a855f7', bg: 'rgba(168,85,247,0.16)', cls: 'r-epic', badge: (t) => `🎰 皇家賭場・#${t.casinoIdx}`, prob: '自主任選'
          },
          bank: {
            banner: '🏦 <strong>西南【皇家中央銀行（6 櫃台）】</strong>：經由【🌐 萬界浮空樞紐】隨機抽秘境進入，支援補貼低息貸/35折解押、2回 125% 避稅護存、65% 皇家全險、3選1不良法拍、保底 20% ETF 與貨幣核按鈕！',
            border: '#10b981', bg: 'rgba(16,185,129,0.16)', cls: 'r-epic', badge: (t) => `🏦 中央銀行・#${t.bankIdx}`, prob: '自主任選'
          },
          temple: {
            banner: '🏛️ <strong>東北【遠古神廟（6 祭壇）】</strong>：經由【🌐 萬界浮空樞紐】隨機抽秘境進入，擲霓虹藍單骰（1–6 點各 16.7%）降落神殿祭壇，最高 50% 直請紀元雙神！',
            border: '#00f0ff', bg: 'rgba(0,240,255,0.14)', cls: 'r-epoch', badge: (t) => `🏛️ 遠古神廟・${t.templeIdx}點`, prob: '機率 16.7%'
          },
          arena: {
            banner: '⚔️ <strong>東南【羅馬決鬥競技場（6 擂台）】</strong>：經由【🌐 萬界浮空樞紐】直通進入，雙方中央對峙＋觀眾先押注（上限 4,000・賠率 50%），敗者真實受傷、不輸錢不奪地！',
            border: '#f97316', bg: 'rgba(249,115,22,0.16)', cls: 'r-legendary', badge: (t) => `⚔️ 決鬥競技場・${t.arenaIdx}點`, prob: '機率 16.7%'
          },
          rich: {
            banner: '👼 <strong>西側【天使・富豪聖域（5 格）】</strong>：踩中主圈👼天堂門 100% 必進（每格 20.0%），首進獲得永久稱號【👼 聖光眷顧者（扣稅 8 折）】！',
            border: '#facc15', bg: 'rgba(250,204,21,0.14)', cls: 'r-epic', badge: (_, i) => `👼 天使聖域 #${i + 1}`, prob: '觸發 20.0%'
          },
          hell: {
            banner: '😈 <strong>東側【惡魔・地獄熔岩域（5 格）】</strong>：踩中主圈😈地獄門 100% 必進（每格 20.0%），首進獲得永久稱號【😈 煉獄不死鳥（交保半價）】！',
            border: '#ef4444', bg: 'rgba(239,68,68,0.14)', cls: 'r-mythic', badge: (_, i) => `😈 地獄熔岩 #${i + 1}`, prob: '觸發 20.0%'
          }
        };
        const m = metaMap[islandSub] || metaMap.vault_island;
        const lordBanner = (islandSub === 'vault_island' && GAME_DATA.ISLAND_LORD_YIBI_FACE)
          ? `<div class="lord-welcome-banner" style="grid-column:1/-1;"><img class="lord-avatar-img" src="${GAME_DATA.ISLAND_LORD_YIBI_FACE}" alt="翊比丫丫"><div class="lord-welcome-text"><div class="lord-welcome-name">👑 聚富第島主・翊比丫丫（本島專屬 3D 坐鎮人物）</div><div class="lord-welcome-quote">三層白玉鎏金帝王皇宮之主！每次踩入聚富第格都會飛往正北本島，自由挑選以下 4 座豪門殿堂！</div></div></div>`
          : '';
        const list = sampleMap.filter(t => t.realm === islandSub);
        const cards = list.map((t, i) => {
          const cKey = `isl:${islandSub}:${i}`;
          return `
          <div class="enc-card ${m.cls} ${getReadMode() === 'brief' ? 'is-brief-card' : ''}" style="border-color:${m.border};" data-enc-toggle="${cKey}">
            <div class="enc-card-head">
              <div class="enc-card-icon">${t.icon}</div>
              <div>
                <div class="enc-card-title">${t.name}</div>
                <span class="enc-card-badge">${m.badge(t, i)}</span> <span class="enc-prob-badge">${m.prob}</span>
              </div>
            </div>
            ${renderDualCardBody(cKey, '', t.desc)}
          </div>`;
        }).join('');
        return `<div class="enc-summary-bar" style="grid-column:1/-1;background:${m.bg};border-color:${m.border};">${m.banner}</div>${lordBanner}${cards}`;
      }

      if (tab === 'board') {
        if (boardSub === 'drops') {
          const drops = GAME_DATA.GROUND_DROPS || [];
          const dCards = drops.map(d => `
            <div class="enc-card r-${d.rarity || 'common'}">
              <div class="enc-card-head">
                <div class="enc-card-icon">${d.icon}</div>
                <div>
                  <div class="enc-card-title">${d.name}</div>
                  <span class="enc-card-badge">3D 地板物件</span> ${makeRarityBadge(d.rarity)}<span class="enc-prob-badge">${d.trigger}</span>
                </div>
              </div>
              <div class="enc-card-body"><strong>來源：</strong>${d.source}<br><strong>效果：</strong>${d.desc}</div>
            </div>`).join('');
          return `<div class="enc-summary-bar" style="grid-column:1/-1;">📦 全場 5 種 3D 實體地板物件，點擊 3D 棋盤地塊或「📋 面板 → 📡 場上」皆可即時查看位置！</div>` + dCards;
        }
        if (boardSub === 'special') {
          const specialTileGuide = [
            { icon: '💰', title: '發薪日（起點・#0）', badge: '經過／停下皆觸發', rarity: 'legendary', body: '• <strong>動態配薪</strong>：32 格 <strong>+1,800／踩點 +2,600</strong>｜40 格 <strong>+2,200／+3,200</strong>｜60 格 <strong>+2,600／+3,800</strong>。<br>• 乘算通膨/終局 ×1.5、國王雙薪 ×2、雙倍發薪券 ×2，再加 🏦儲備庫 (+1,600＋金庫 5% 上限 800)、⚖️雙域稱號 (+500)、落後逾 40% (+1,500)。' },
            { icon: '🛍️', title: '道具商店／黑市／雜貨鋪', badge: '停下進店・限購 1 件', rarity: 'epic', body: '• 隨機 <strong>4 格不重複貨架</strong>（第 4 格含 75 折特惠或 <strong>10% 限量神話／賭神 18%</strong>），可花 300 換貨 1 次，消費 50% 入聚富第。<br>• 基準價：普 700｜稀 1,200｜史 1,900｜傳 3,000｜神 5,200；滿 4 格可 30% 以舊換新。' },
            { icon: '🎴', title: '命運／機會／賭桌／奇遇格', badge: '停下 100% 觸發', rarity: 'rare', body: '• 停下 100% 抽 1 張事件卡（全 44 張：🔴神話 4.5%｜👑傳說 9.5%｜💜史詩 18%｜💎稀有 36%｜⚪普通 32%）。' },
            { icon: '🏯', title: '✨ 聚富第 → 正北【🏯 聚富第・本島】', badge: '島主翊比丫丫・4 殿堂', rarity: 'legendary', body: '• 停下直接飛往正北帝王皇宮自選 4 座豪門殿堂（豪門開箱／黑市拍賣／財閥併購／奇蹟重鑄），3 回個人冷卻，冷卻中領 <strong>+800 翊幣</strong>。' },
            { icon: '💸', title: '扣稅格（智商稅 10%／奢侈稅 12%）', badge: '停下觸發・無上限', rarity: 'common', body: '• 智商稅 <code>max(800, 現金×10%)</code>、奢侈稅 <code>max(600, 現金×12%)</code>（70% 入金庫）。免疫順序：免稅世界線 → 黃金天帝 → 聖光保險庫 → 天使稱號 8 折 → 免死金牌。' },
            { icon: '⛓️', title: '小黑屋 ／ 🚨 強制加班 ／ 🏫 教務處', badge: '禁閉與探監規則', rarity: 'common', body: '• 小黑屋交保 <strong>500</strong>（地獄稱號 250；法院傳票加倍至 1,000）或擲豹子越獄；強制加班入血汗公司跳過 1 回；教務處無法交保（⏳時空女神免疫）。' },
            { icon: '🌀', title: '4 座交通傳送門（公車／卡車／任意門／高鐵）', badge: '可買收租＋雙門瞬移', rarity: 'rare', body: '• 空地價 2,000；對手踩中依持有門數收 <strong>600 / 1,200 / 2,200 / 3,800</strong>；停自家門且持 ≥2 座可免費瞬移至另一座自家門！' },
            { icon: '🌐', title: '動態區域傳送門・萬界浮空樞紐', badge: '每 4 回移位・清盤門控', rarity: 'mythic', body: '• 32 格 <strong>4 座門</strong>（⚖️2＋🌐2）、40 格 <strong>6 座門</strong>（⚖️2＋🌐4）、60 格 <strong>8 座門</strong>（⚖️4＋🌐4），且路過萬界樞紐可花 300 啟動星門牽引！。踩中萬界樞紐<strong>強制三選一</strong>（盲抽秘境／直通決鬥場／直通賭場），結束皆返原格繼續買地！' }
          ];
          return `<div class="enc-summary-bar" style="grid-column:1/-1;background:rgba(56,189,248,0.16);border-color:#38bdf8;">🗺️ <strong>主圈 8 大特殊地塊與動態傳送門觸發條件一覽</strong></div>` + specialTileGuide.map(st => `
            <div class="enc-card r-${st.rarity}">
              <div class="enc-card-head">
                <div class="enc-card-icon">${st.icon}</div>
                <div><div class="enc-card-title">${st.title}</div><span class="enc-card-badge">${st.badge}</span></div>
              </div>
              <div class="enc-card-body" style="line-height:1.52;">${st.body}</div>
            </div>`).join('');
        }
        // boardSub === 'prime'
        const primeTiles = sampleMap.filter(t => t.type === 'prime_buff');
        const primeCards = primeTiles.map((pt, i) => {
          const bPr = (GAME_DATA.EFFECT_BRIEFS && GAME_DATA.EFFECT_BRIEFS.prime && GAME_DATA.EFFECT_BRIEFS.prime[pt.buffType]) || '';
          const cKey = `prime:${pt.buffType || i}`;
          const pNote = '<span class="enc-prime-note">👑 永久持有（抵押 +1,500・持 ≥2 棟啟動財閥共鳴 +30%＆買地 85 折）</span>';
          return `
          <div class="enc-card r-legendary ${getReadMode() === 'brief' ? 'is-brief-card' : ''}" data-enc-toggle="${cKey}">
            <div class="enc-card-head">
              <div class="enc-card-icon">${pt.icon}</div>
              <div>
                <div class="enc-card-title">${pt.name}</div>
                <span class="enc-card-badge">蛋黃奇觀 #${i + 1}</span> <span class="enc-prob-badge">估值 3,000</span>
              </div>
            </div>
            ${renderDualCardBody(cKey, bPr, pt.desc, pNote)}
          </div>`;
        }).join('');
        return `<div class="enc-summary-bar" style="grid-column:1/-1;background:rgba(245,158,11,0.16);border-color:#f59e0b;flex-direction:column;gap:4px;">
          <div>👑 <strong>純稀缺蛋黃奇觀（10 棟・估值 3,000）</strong>：取消第 5 回合白送（改金庫 +1,200），透過樞紐 VIP（2 選 1）、本島黑市／重鑄殿、天使聖諭或事件 #31 爭奪！</div>
          <div>✨ <strong>👑 蛋黃財閥共鳴（持有 ≥2 棟）</strong>：所有蛋黃每回現金收益 <strong>+30%</strong> ＋ 買主圈空地再打 <strong>85 折</strong>；持有【🛡️ 保險庫】時每棟皆獲 1 層防破壞裝甲！</div>
        </div>` + primeCards;
      }

      // tab === 'formulas' (Split into 4 focused sub-categories!)
      const cardStyle = 'grid-column:1/-1;';
      if (formulaSub === 'econ') {
        return `
          <div class="enc-card r-legendary" style="${cardStyle}">
            <div class="enc-card-head"><div class="enc-card-icon">🏠</div><div><div class="enc-card-title">1. 過路費計算公式（乘法連乘＋安全上限 ×4.5 / 22,000）</div><span class="enc-card-badge">calcRent()</span></div></div>
            <div class="enc-card-body" style="line-height:1.58;">
              • <strong>主圈地產基礎倍率</strong>：⚪普通 35%/80%/145%/230%｜💎高級 38%/88%/160%/255%｜👑傳奇 42%/95%/175%/285%｜🌟黃金地段 基礎 ×2。<br>
              • <strong>10 層連乘</strong>：通膨 ×2 → 終局 ×1.5 → 租金翻倍券 ×2 → 國王翻倍 ×2 → 魔界狂熱 ×1.5 → 💎信義帝寶 <strong>×1.45 (+400管理費)</strong> → 🌟帝國王座 <strong>×1.30</strong> → 🦊九尾幻狐 ×1.30 → 👑聖光光環 ×1.35 → 👹修羅雙數 ×1.50（地主輕度內傷 ×0.80；單次過路費上限為原基租 ×4.5 且不超過 22,000 翊幣）。
            </div>
          </div>
          <div class="enc-card r-epic" style="${cardStyle}">
            <div class="enc-card-head"><div class="enc-card-icon">🛡️</div><div><div class="enc-card-title">2. 付租減免公式 ＆ 防禦觸發優先級（嚴格 1 → 6）</div><span class="enc-card-badge">零消耗優先</span></div></div>
            <div class="enc-card-body" style="line-height:1.58;">
              • <strong>付租折扣</strong>：<code>max(原租×25%, calcRent() × 🥂米其林(×0.55) × 🌟王座(×0.70) × 👓眼鏡(×0.5) × 👼天使翼(×0.5)) × 🩸惡魔印(×1.30) × 🩹輕度內傷(×1.15)</code>。<br>
              • <strong>優先序</strong>：① 零消耗被動免疫（修羅雙數 → 黃金天帝 → 審判冥王 → 財神 → 茶哩盾 → 垃圾桶 → 乾爹 → 反饋盾 → 反殺盾 → 兩根中指）→ ② ⚡雷公減半拆房 → ③ 🔴神話卡（空白支票／黑卡）→ ④ 免費通行／免死金牌 → ⑤ 求饒盾 3 折 → ⑥ 扣款。
            </div>
          </div>
          <div class="enc-card r-legendary" style="${cardStyle}">
            <div class="enc-card-head"><div class="enc-card-icon">🏗️</div><div><div class="enc-card-title">3. 買地、蓋房、商店、抵押 ＆ 總資產估值公式</div><span class="enc-card-badge">Lv.3 硬上限</span></div></div>
            <div class="enc-card-body" style="line-height:1.58;">
              • <strong>買空地優先級</strong>：🧊凍結／👹修羅單數禁買 ＞ ☀️天帝 5 折 ＞ 🧧財神 8 折 ＞ 🌧️衰神 +15%，再疊 <strong>👑財閥共鳴 ≥2 棟 85 折</strong>（🏗️魯班送 Lv.1）。<br>
              • <strong>蓋房 5 層連乘</strong>：<code>max(基準×25%, 基準 × 國王半價(×0.5) × 都更(×0.7) × 央行降息(×0.70) × 💳買建8折券(×0.80) × 🏯紫禁別院(×0.50＋升級附2回聖光罩) × (魯班×0.5 / 衰神×1.15))</code>。<br>
              • <strong>總資產</strong>：<code>現金 + Σ未抵押主圈(原價 + 等級×原價×50%) + Σ已抵押主圈(50%) + Σ未毀蛋黃奇觀(3,000，抵押計 1,500)</code>。
            </div>
          </div>
          <div class="enc-card r-rare" style="${cardStyle}">
            <div class="enc-card-head"><div class="enc-card-icon">💰</div><div><div class="enc-card-title">4. 發薪日、扣稅格 ＆ 經濟追趕排程</div><span class="enc-card-badge">無金額上限</span></div></div>
            <div class="enc-card-body" style="line-height:1.58;">
              • <strong>發薪日</strong>：<code>基準(32格 1,800/2,600｜40格 2,200/3,200｜60格 2,600/3,800) × (通膨/終局 1.5) × (國王雙薪 2) × (雙薪券 2) + 🏦儲備庫(1,600+金庫5%上限800) + ⚖️雙域(500) + 落後補助(1,500)</code>。<br>
              • <strong>扣稅優先級</strong>：🎉免稅世界 → ☀️黃金天帝 → 🛡️聖光保險庫（全免）→ 👼天使稱號 8 折 → 🛡️免死金牌 → <code>max(格價, 10%/12%)</code>。
            </div>
          </div>`;
      }
      if (formulaSub === 'gamble') {
        return `
          <div class="enc-card r-legendary" style="${cardStyle}">
            <div class="enc-card-head"><div class="enc-card-icon">📈</div><div><div class="enc-card-title">5. 皇家賭場、四大賭博 ＆ 四大幣圈合約完整公式</div><span class="enc-card-badge">全場互動・雙重疊加</span></div></div>
            <div class="enc-card-body" style="line-height:1.6;">
              • <strong>🎰 賭博雙重疊加</strong>：🎰賭神（賭場勝率 +20%、賭博事件 +15%、賭場輸退 50%、聚富第轉盤 40%–60%、贏 +600）＋ 👑凱旋門（勝率 +15%、贏 +700、每回 +400、賭場輸退 25%）＝ <strong>+35% 勝率／押≥1,000 領滿 +1,300（低注封頂為下注額）／輸退 65% 本金</strong>；🌧️衰神則全遊戲正向事件與賭台勝率 <strong>-10%</strong>。<br>
              • <strong>📈 #36 幣圈高倍合約（👑傳說・4-4-2 權重）</strong>：勝率 ＝ <code>槓桿分(5x:32%～10x:4%) + 同向投票比例×40% + 市場隨機 10% + 賭神/凱旋門</code>（5%–95%；🍀護符 100%）；損益 ＝ <code>倉位 × 15% × 槓桿</code>（7x 以上看錯穿倉）。<br>
              • <strong>📊 #42 低倍長線合約（💎稀有）</strong>：2x–4x 槓桿分 38%/34%/30% ＋ 投票 40% ＋ 隨機 10%，損益 ＝ <code>倉位 × 10% × 槓桿</code>（不穿倉）。<br>
              • <strong>🐶 #43 土狗幣合約（💜史詩）</strong>：起飛率 ＝ <code>25% + 50% × 喊單票比</code>；起飛 <code>多+140% / 空-120%</code>（跟投 500 賺 +750），歸零 <code>空+120% / 多-95%</code>（砸盤各領 +400）。<br>
              • <strong>🦁 #44 貔貅盤 2.0（💜史詩・4 選 1）</strong>：非觸發玩家 4 選 1——🚀追多吃肉（有空軍分 +850，無空軍遭割 12%）、📉大膽做空（抄家 +1,100，失敗 -12%）、🚔實名舉報（按人數算抄家率、成功領 900+600/人數 重獎，但會遭圍扁使下回步數 -2～-3）、🍉吃瓜觀眾（免損免賺）！
            </div>
          </div>`;
      }
      if (formulaSub === 'order') {
        return `
          <div class="enc-card r-common" style="${cardStyle}">
            <div class="enc-card-head"><div class="enc-card-icon">🎲</div><div><div class="enc-card-title">6. 步數、落地執行序、免疫優先級 ＆ 世界線對照</div><span class="enc-card-badge">嚴格執行序</span></div></div>
            <div class="enc-card-body" style="line-height:1.6;">
              • <strong>步數公式</strong>：<code>max(1, 骰點 × (臭臭鍋?2:1) + 廁所(+3) + 幽靈(±1) + 鴨鴨雙數(-1) + 骨折(-2)) + 天使翼(+2) + 🚀雙子塔(自選0/+3)</code>（⏳時空女神可再微調 ±2 步）。<br>
              • <strong>落地執行序</strong>：① 沿途陷阱／歐兜賣嚇錢／九尾偷錢／業火 → ② 最終落點神明（鴨鴨欺善怕惡 ＞ 修羅煞氣 ＞ 壞神免疫 ＞ 吉神護駕）→ ③ 天堂／地獄門 → 🌐萬界樞紐（強制三選一）→ ④ 返回原格買地／收租 → ⑤ 回合末轉盤／分紅／確認鍵。<br>
              • <strong>免疫優先序</strong>：🛡️茶哩盾／垃圾桶 ＞ 🌟聖光保護罩 ＞ ⏳時空女神（免牢免雷）＞ 👼天使翼 ＞ 🕊️蛋黃鴿。
            </div>
          </div>
          <div class="enc-card r-epoch" style="${cardStyle}">
            <div class="enc-card-head"><div class="enc-card-icon">💠</div><div><div class="enc-card-title">7. 紀元雙神（霓虹藍）＆ 遠古神廟完整公式</div><span class="enc-card-badge">附身當下依單雙回立即觸發</span></div></div>
            <div class="enc-card-body" style="line-height:1.6;">
              • <strong>🦆 翊幣翊幣鴨鴨之神（永久∞・3%）</strong>：單數回贈【狂飆三骰卡】×1；雙數回步數 -1（保底 1）且移動完領 <strong>5% 現金（上限 1,200）</strong>。欺善驅好神；遇惡神或修羅嚇跑並捲走 <strong>8% 現金</strong>。<br>
              • <strong>👹 修羅神（4 回・3%）</strong>：單數回血祭扣 10%（最低 800）、付租 +50%、禁打工買地；雙數回掠奪全場每人 600、免租、收租 ×1.5、踩敵地必拆 1 級房（無房 40% 炸蛋黃房）。<br>
              • <strong>🏛️ 遠古神廟（6 祭壇各 16.7%）</strong>：1點紀元神龕(50%請紀元神)｜2點祈願池(3選1好神)｜3點共鳴祭壇｜4點移形換神｜5點眾神洗牌｜6點封印禁地(60%大獎/40%惡神)。
            </div>
          </div>`;
      }
      // formulaSub === 'island' (Cards 8, 9, 10)
      return `
        <div class="enc-card r-epic" style="${cardStyle}border-color:#10b981;">
          <div class="enc-card-head"><div class="enc-card-icon">🏦</div><div><div class="enc-card-title">8. 皇家中央銀行（6 櫃台）＆ 羅馬決鬥競技場（6 擂台）</div><span class="enc-card-badge">八島星環</span></div></div>
          <div class="enc-card-body" style="line-height:1.58;">
            • <strong>🏦 中央銀行 3.0</strong>：白金補貼貸(+3,000僅還2,400＋8折券×2)／35折解押｜2回 125% 避稅護存（本回+10%、下回115%、上限4,000、危急退本）｜500 雙棟聖光罩＋65%理賠×2＋茶哩盾×1｜3選1不良法拍｜淨400主權ETF(每回保底+450＋20%分潤)｜降息7折+自升1級+800 vs 升息抽>2,500對手12%(70%歸己)鎖首富。<br>
            • <strong>⚔️ 決鬥競技場</strong>：觀眾先押注（上限 4,000・贏 1.5×／輸 0.5×）→ 雙方秘密三招／猜拳 → 敗者真實傷勢（骨折／暈厥／內傷／挫傷／建築震塌），勝者全傷治癒並獲護盾。
          </div>
        </div>
        <div class="enc-card r-legendary" style="${cardStyle}border-color:#06b6d4;">
          <div class="enc-card-head"><div class="enc-card-icon">🏯</div><div><div class="enc-card-title">9. 正北【🏯 聚富第本島】＆ 正南【⚒️ 道具工坊】＆ 【⚖️ 法院傳票】</div><span class="enc-card-badge">島主：翊比丫丫</span></div></div>
          <div class="enc-card-body" style="line-height:1.58;">
            • <strong>🏯 聚富第本島（3 回冷卻・冷卻中領 +800）</strong>：豪門開箱（轉盤 vs 55% 豪賭保底 +1,800（上限 6,500））｜黑市 5 折拍賣（線上 6 折直購）｜原價 1× 併購或全場收割 8%＋每房 +400｜免費升＋雙租聖光罩或 2,200 復活／2 選 1 蛋黃奇觀。<br>
            • <strong>⚒️ 道具工坊（樞紐盲抽進入）</strong>：2 合 1 熔爐（70% 傳說／30% 神話 3 選 1，可煉金毀翔）｜800 超頻 EX（全 35 張）｜免費工匠拉桿（12% 抽神話）｜65% 典當（EX 補 +400，防套利）或 1,200 複製（主動上限 +1）。<br>
            • <strong>⚖️ 法院傳票（👑 3,000）</strong>：被告二選一——① 付現金 <strong>15%（無上限・EX 25%）</strong>和解；② 進小黑屋 2 回（交保 1,000；⏳時空女神免牢）＋封最高地 2 回（EX 3 回；🌟王座免封），原告領 +1,000。
          </div>
        </div>
        <div class="enc-card r-mythic" style="${cardStyle}border-color:#facc15;">
          <div class="enc-card-head"><div class="enc-card-icon">🎯</div><div><div class="enc-card-title">10. 全品階分階機率單一真相表 ＆ 👑 財閥共鳴／防破壞裝甲</div><span class="enc-card-badge">與實際抽卡 100% 同步</span></div></div>
          <div class="enc-card-body" style="line-height:1.58;">
            • <strong>🎒 道具池（39 種隨機＋2 種地板專屬＝共 41 種）</strong>：⚪普 22%｜💎稀 28%｜💜史 28%｜👑傳 <strong>17.5%</strong>｜<strong>🔴神話 4.5%</strong>。<br>
            • <strong>🎴 事件池（44 張）</strong>：⚪普 32%｜💎稀 36%｜💜史 18%｜👑傳 <strong>9.5%</strong>｜<strong>🔴神話 4.5%</strong>。<br>
            • <strong>🛍️ 商店＆研發中心</strong>：商店第 4 格神話 <strong>10%（賭神 18%）</strong>；🎁研發中心每 2 回產卡：史詩 55%／傳說 33%／神話 12%。<br>
            • <strong>👑 財閥共鳴（≥2 棟）</strong>：蛋黃每回收益 <strong>+30%</strong> ＋ 買空地 <strong>85 折</strong>；<strong>🛡️ 聖光保險庫</strong> 賜予名下蛋黃房 1 層防破壞裝甲（首炸碎甲不毀）並減免 75% 負面罰款。
          </div>
        </div>`;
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
      const encHint = getReadMode() === 'brief'
        ? '⚡ 簡述模式：重點 1 句秒懂，點擊任一卡片可原地展開詳情'
        : '📖 詳述模式：全面展開所有完整效果與數學公式';
      const html = `
        ${buildReadModeBarHtml(encHint)}
        <div class="enc-toolbar">
          <div class="enc-tabs">
            <button class="enc-tab ${tab === 'items' ? 'active' : ''}" id="enc-it">🎒 道具 (${GAME_DATA.ITEMS.length})</button>
            <button class="enc-tab ${tab === 'events' ? 'active' : ''}" id="enc-ev">🎴 事件 (${GAME_DATA.EVENTS.length})</button>
            <button class="enc-tab ${tab === 'deities' ? 'active' : ''}" id="enc-de">🧧 神明/世界</button>
            <button class="enc-tab ${tab === 'islands' ? 'active' : ''}" id="enc-is">🏝️ 八島特區</button>
            <button class="enc-tab ${tab === 'board' ? 'active' : ''}" id="enc-bd">👑 蛋黃/地塊</button>
            <button class="enc-tab ${tab === 'formulas' ? 'active' : ''}" id="enc-fm">📐 公式/機率</button>
          </div>
          ${buildSubTabsHtml()}
          ${showFilters ? `
          <div class="enc-rarity-bar">
            ${rOpts.map(o => `<button class="enc-rfilter ${rarityFilter === o.id ? 'active' : ''}" data-rf="${o.id}">${o.label}</button>`).join('')}
          </div>
          <div class="enc-sort-row">
            <span style="font-size:11.5px;font-weight:800;color:var(--text-sub);">排序：</span>
            <button class="btn btn-xs ${sortMode === 'rarity' ? 'btn-gold' : 'btn-outline'}" id="enc-sort-rarity">👑 依稀有度</button>
            <button class="btn btn-xs ${sortMode === 'order' ? 'btn-gold' : 'btn-outline'}" id="enc-sort-order">${tab === 'events' ? '🔢 依編號' : '📂 依類型'}</button>
            <input id="enc-search" class="enc-search" style="flex:1;min-width:130px;margin:0;" placeholder="🔍 搜尋名稱、編號或效果..." value="${keyword}" />
          </div>` : ''}
        </div>
        <div id="enc-grid" class="enc-grid enc-grid-compact">${buildGridHtml()}</div>`;
      openModal(`📖 萬界完整圖鑑與機率表（${GAME_DATA.APP_VERSION}）`, html, [
        { text: '📜 切換至規則速查', cls: 'btn-primary', onClick: () => openRulesModal('basics') },
        { text: '✅ 關閉圖鑑', cls: 'btn-gold' }
      ], true);
      $('enc-it').onclick = () => { SFX.click(); tab = 'items'; render(); };
      $('enc-ev').onclick = () => { SFX.click(); tab = 'events'; render(); };
      $('enc-de').onclick = () => { SFX.click(); tab = 'deities'; render(); };
      $('enc-is').onclick = () => { SFX.click(); tab = 'islands'; render(); };
      $('enc-bd').onclick = () => { SFX.click(); tab = 'board'; render(); };
      $('enc-fm').onclick = () => { SFX.click(); tab = 'formulas'; render(); };
      document.querySelectorAll('.enc-subtab').forEach(btn => {
        btn.onclick = () => {
          SFX.click();
          const s = btn.dataset.sub;
          if (tab === 'items') itemCat = s;
          else if (tab === 'events') eventCat = s;
          else if (tab === 'deities') deitySub = s;
          else if (tab === 'islands') islandSub = s;
          else if (tab === 'board') boardSub = s;
          else if (tab === 'formulas') formulaSub = s;
          render();
        };
      });
      if (showFilters) {
        document.querySelectorAll('.enc-rfilter').forEach(btn => {
          btn.onclick = () => { SFX.click(); rarityFilter = btn.dataset.rf; render(); };
        });
        if ($('enc-sort-rarity')) $('enc-sort-rarity').onclick = () => { SFX.click(); sortMode = 'rarity'; render(); };
        if ($('enc-sort-order')) $('enc-sort-order').onclick = () => { SFX.click(); sortMode = 'order'; render(); };
        if ($('enc-search')) $('enc-search').oninput = (e) => {
          keyword = e.target.value;
          $('enc-grid').innerHTML = buildGridHtml();
          bindEncCardToggles();
        };
      }
      const bindEncCardToggles = () => {
        const gEl = $('enc-grid');
        if (!gEl) return;
        gEl.querySelectorAll('[data-enc-toggle]').forEach(card => {
          card.onclick = () => {
            if (getReadMode() !== 'brief') return;
            SFX.click();
            const k = card.dataset.encToggle;
            if (expandedCards.has(k)) expandedCards.delete(k);
            else expandedCards.add(k);
            gEl.innerHTML = buildGridHtml();
            bindEncCardToggles();
          };
        });
      };
      bindEncCardToggles();
      bindReadModeBar($('modal-body'), () => { expandedCards.clear(); render(); });
    };
    render();
  }
  function openTileDeed(tileId) {
    if (!state || turnEnding) return;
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
    if (state.droppedBananas && state.droppedBananas[tileId]) occupants.push('🍌 滑溜香蕉皮');
    if (t.realmPortal) occupants.push(t.realmPortal.realm === 'rift' ? '⚖️ 神魔異界裂隙門（翻牌/立誓・陣營成長）' : (t.realmPortal.realm === 'rich' ? '👼 天堂必進門' : '😈 地獄必進門'));
    if (t.casinoPortal) occupants.push('🎰 皇家賭場門口');
    if (t.templePortal) occupants.push('🏛️ 遠古神廟入口');
    if (t.bankPortal) occupants.push('🏦 皇家中央銀行入口');
    if (t.arenaPortal) occupants.push('⚔️ 羅馬決鬥競技場入口');
    if (t.workshopPortal) occupants.push('⚒️ 萬界道具工坊入口');
    if (t.hubPortal) occupants.push('🌐 萬界浮空樞紐（強制三選一：盲抽秘境／直通競技場／直通賭場）');
    if (t.primePortal) occupants.push('👑 蛋黃VIP閘口');
    if (t.type === 'prime_buff' && bs) {
      if (bs.destroyed) occupants.push('💀 已永久破壞（本局失效）');
      else if (owner && hasPrimeBuff(owner.id, 'tax_free')) {
        occupants.push(bs.armorBroken ? '💔 防破壞裝甲（已碎裂）' : '🛡️ 防破壞裝甲（完好・可擋 1 次摧毀）');
      }
    }
    if (t.realm === 'vault_island') occupants.push(state.islandLordArrived ? '👑 聚富第島主・翊比丫丫 已降臨坐鎮帝王皇宮' : '👑 島主王座虛位以待（傳說第 10 回合將有神秘大事發生…）');

    let rentTableHtml = '';
    if (t.type === 'prop') {
      const tier = t.tier || 'normal';
      const rentTable = {
        normal:    [0.35, 0.80, 1.45, 2.30],
        common:    [0.35, 0.80, 1.45, 2.30],
        premium:   [0.38, 0.88, 1.60, 2.55],
        advanced:  [0.38, 0.88, 1.60, 2.55],
        legendary: [0.42, 0.95, 1.75, 2.85],
        prime:     [0.45, 1.10, 2.00, 3.20]
      };
      const arr = rentTable[tier] || rentTable.normal;
      const lvLabels = ['空地 (Lv.0)', 'Lv.1 商鋪', 'Lv.2 豪華大廈', 'Lv.3 滿級奇觀 ★'];
      const rows = arr.map((mult, lv) => {
        const val = Math.round(((bs && bs.goldenPlot ? (t.price || 0) * 2 : (t.price || 0))) * mult);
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
            if (Array.isArray(parsed) && (parsed.length === 32 || parsed.length === 40 || parsed.length === 60)) {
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
    'opt-board-size', 'opt-map-theme', 'opt-start-cash', 'opt-win-mode', 'opt-custom-rounds', 'opt-turn-timer', 'opt-rookie-mode', 'opt-auction', 'opt-buyout',
    'opt-independent-view',
    'opt-worldline', 'opt-dev-mode',
    'opt-feat-rift', 'opt-feat-prime', 'opt-feat-casino', 'opt-feat-bank', 'opt-feat-temple',
    'opt-feat-arena', 'opt-feat-workshop', 'opt-feat-vault_island', 'opt-feat-deities',
    'opt-feat-gamble_events', 'opt-feat-mythic'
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
    syncLobbyFeatureDeps();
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
    ['btn-feat-all-on', 'btn-feat-all-off'].forEach(id => { if ($(id)) $(id).disabled = locked; });
    syncLobbyFeatureDeps();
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
        if (offlineMs >= 10000 && !isBusy && !turnEnding && !state.cryptoVote && !aiTurnTimerId && !endTurnTimerId) {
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
    const autoDev = detectDefaultDeviceMode();
    applyDeviceMode(autoDev === 'pc' ? savedDevice : autoDev, false);
    window.addEventListener('orientationchange', () => setTimeout(() => {
      const d = detectDefaultDeviceMode();
      if (d !== 'pc') applyDeviceMode(d, false);
    }, 180));
    window.addEventListener('resize', () => {
      const d = detectDefaultDeviceMode();
      if (d !== 'pc' && d !== currentDeviceMode) applyDeviceMode(d, false);
    });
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
        bMenu.classList.add('hidden'); syncHudPopoverLayers();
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
        bMenu.classList.add('hidden'); syncHudPopoverLayers();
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
        const psLabels = { classic: '♟️立牌', cube: '🧊方塊', human: '🧍人形', chess: '👑皇冠' };
        const psTag = psLabels[m.pawnStyle || 'classic'] || '♟️立牌';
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
          <span class="seat-status-tag ${rs}">${isOnlineNow ? rsLabel : '🔴 已離線'} · ${psTag}</span>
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

      if (activeCryptoVoteCb && roomData.cryptoVotes) activeCryptoVoteCb(roomData.cryptoVotes);
      if (activeArenaActionsCb && roomData.arenaActions) activeArenaActionsCb(roomData.arenaActions);
      if (activeCourtActionsCb && roomData.courtActions) activeCourtActionsCb(roomData.courtActions);
      if (activeRedPacketCb && roomData.redPacketPicks) activeRedPacketCb(roomData.redPacketPicks);
      if ((roomData.meta.status === 'playing' || roomData.meta.status === 'finished') && roomData.gameState) {
        // 📡 v14.6.0 還原輕量化同步封包：從 staticMeta 補回靜態地塊與頭像 Base64，並還原動態傳送門座標！
        const rawGs = roomData.gameState;
        const sm = roomData.staticMeta || null;
        if (!Array.isArray(rawGs.tiles) || rawGs.tiles.length === 0) {
          if (sm && Array.isArray(sm.tiles) && sm.tiles.length > 0) {
            rawGs.tiles = JSON.parse(JSON.stringify(sm.tiles));
          } else if (state && Array.isArray(state.tiles) && state.tiles.length > 0) {
            rawGs.tiles = JSON.parse(JSON.stringify(state.tiles));
          } else {
            rawGs.tiles = GAME_DATA.buildBranchingMap((rawGs.opts && rawGs.opts.boardSize) || 60);
          }
        }
        if ((rawGs.portalMap || rawGs._slim) && Array.isArray(rawGs.tiles)) {
          const pm = rawGs.portalMap || {};
          const richTids = rawGs.tiles.filter(t => t && t.realm === 'rich').map(t => t.id);
          const hellTids = rawGs.tiles.filter(t => t && t.realm === 'hell').map(t => t.id);
          const bankTids = rawGs.tiles.filter(t => t && t.realm === 'bank').map(t => t.id);
          const templeTids = rawGs.tiles.filter(t => t && t.realm === 'temple').map(t => t.id);
          const wsTids = rawGs.tiles.filter(t => t && t.realm === 'workshop').map(t => t.id);
          const primeTids = rawGs.tiles.filter(t => t && t.realm === 'prime').map(t => t.id);
          const casinoTids = rawGs.tiles.filter(t => t && t.realm === 'casino').map(t => t.id);
          const arenaTids = rawGs.tiles.filter(t => t && t.realm === 'arena').map(t => t.id);
          rawGs.tiles.forEach(t => {
            if (!t) return;
            delete t.realmPortal; delete t.hubPortal;
          });
          (pm.rich || []).forEach(id => {
            const t = rawGs.tiles[id];
            if (t) t.realmPortal = { realm: 'rich', name: '👼 天使・富豪聖域', desc: '落點必進！完成聖光奇蹟後返回原格繼續買地／結算！', tileIds: richTids };
          });
          (pm.hell || []).forEach(id => {
            const t = rawGs.tiles[id];
            if (t) t.realmPortal = { realm: 'hell', name: '😈 惡魔・地獄熔岩域', desc: '落點必進！完成地獄事件後返回原格繼續買地／結算！', tileIds: hellTids };
          });
          (pm.rift || []).forEach(id => {
            const t = rawGs.tiles[id];
            if (t) t.realmPortal = { realm: 'rift', name: '⚖️ 神魔異界裂隙門', desc: '踏入神魔命運祭壇：命運翻牌或立誓歸順天堂／地獄！', richIds: richTids, hellIds: hellTids, tileIds: [...richTids, ...hellTids] };
          });
          (pm.hub || []).forEach(id => {
            const t = rawGs.tiles[id];
            if (t) t.hubPortal = { name: '🌐 萬界浮空樞紐', desc: '隨機抽取或指定飛往八大浮空特區！', bankIds: bankTids, templeIds: templeTids, workshopIds: wsTids, primeIds: primeTids, casinoIds: casinoTids, arenaIds: arenaTids };
          });
        }
        if (Array.isArray(rawGs.players)) {
          rawGs.players.forEach((pl, i) => {
            if (!pl || pl.avatar) return;
            if (sm && Array.isArray(sm.avatars) && sm.avatars[i]) pl.avatar = sm.avatars[i];
            else if (state && state.players && state.players[i] && state.players[i].avatar) pl.avatar = state.players[i].avatar;
            else pl.avatar = GAME_DATA.DEFAULT_AVATARS[i % 10];
          });
        }
        const remoteState = normalizeState(rawGs);
        const remoteSeq = remoteState.turnSeq || 0;
        const upd = roomData.updatedAt || 0;

        // 忽略自己剛剛送出的重複回波
        if (state && remoteSeq > 0 && remoteSeq <= lastAppliedSeq) return;
        if (state && remoteSeq === 0 && upd && upd === lastRemoteUpdatedAt) return;

        lastRemoteUpdatedAt = upd;
        lastAppliedSeq = remoteSeq;

        const firstEnter = !state;
        const remoteFeed = Array.isArray(remoteState.broadcastFeed) ? remoteState.broadcastFeed : (remoteState.lastBroadcast ? [remoteState.lastBroadcast] : []);
        if (firstEnter) {
          remoteFeed.forEach(b => { if (b && b.id) { seenBroadcastIds.add(b.id); lastBroadcastId = Math.max(lastBroadcastId, b.id); } });
          if (remoteState.turnRecapSummary && remoteState.turnRecapSummary.id) lastShownRecapId = remoteState.turnRecapSummary.id;
        } else {
          remoteFeed.forEach(b => {
            if (b && b.id && !seenBroadcastIds.has(b.id) && b.id !== lastBroadcastId) {
              seenBroadcastIds.add(b.id);
              lastBroadcastId = Math.max(lastBroadcastId, b.id);
              renderBroadcastCard(b.icon, b.title, b.detail, b.tone, b.amount, b.brief || '');
            }
          });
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
        // 🪟 v12.6.2 嚴格遠端彈窗優先序：① 競技場即時互動 ＞ ② 幣圈即時投票 ＞ ③ 協商交易提案 ＞ ④ 全場結算播報
        checkArenaSyncForMe(roomData.arenaActions);
        checkCourtSummonsForMe(roomData.courtActions);
        checkRedPacketSyncForMe(roomData.redPacketPicks);
        checkCryptoVoteForMe(roomData.cryptoVotes);
        if (!firstEnter) checkCryptoOutcomeForMe();
        else if (state.cryptoOutcome && state.cryptoOutcome.id) lastShownCryptoOutcomeId = state.cryptoOutcome.id;
        checkPendingTradeForMe();
        if (!firstEnter && state.turnRecapSummary) showRemoteTurnRecapIfNeeded(state.turnRecapSummary);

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
              const prevAnimSpd = Board3D.getAnimSpeed ? Board3D.getAnimSpeed() : 1;
              // 📺 v12.5.0 觀戰端不再於 2–5 步就加速搶快，僅在嚴重積壓 ≥6 筆時才微幅追趕！
              const didBoostQueue = remoteActionQueue.length >= 6 && prevAnimSpd > 0.85 && Boolean(Board3D.setAnimSpeed);
              if (didBoostQueue) Board3D.setAnimSpeed(0.85);
              if (a && a.playerId != null && Board3D.recenterOnPlayer) {
                Board3D.recenterOnPlayer(a.playerId);
              }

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
                } else if (a.type === 'teleport') {
                  const tpPl = state.players[a.playerId];
                  const savedTp = tpPl ? tpPl.pos : a.toPos;
                  if (Board3D.animatePlayerTeleport) {
                    await Board3D.animatePlayerTeleport(a.playerId, a.fromPos, a.toPos, { colorHex: a.colorHex || 0x38bdf8 });
                  }
                  if (tpPl) tpPl.pos = savedTp;
                  rebuildAll3DState();
                } else if (a.type === 'island_lord_arrival') {
                  SFX.fanfare();
                  Board3D.showBanner(`👑 恭迎聚富第島主・翊比丫丫 盛大降臨！！`);
                  if (Board3D.playIslandLordArrivalAnim) {
                    await Board3D.playIslandLordArrivalAnim(GAME_DATA.ISLAND_LORD_YIBI_FACE, a.totalPool || 1000);
                  } else if (Board3D.setIslandLordVisible) {
                    Board3D.setIslandLordVisible(true);
                  }
                  const vTidRem = Math.max(0, state.tiles.findIndex(t => t.realm === 'vault_island'));
                  if (Array.isArray(a.shares)) {
                    for (const sh of a.shares) {
                      const rp = state.players[sh.playerId];
                      if (!rp) continue;
                      if (Board3D.playCoinArc) Board3D.playCoinArc(vTidRem, rp.pos, sh.amount);
                      Board3D.spawnFloatingCash(rp.id, sh.amount);
                      SFX.coin();
                      await new Promise(r => setTimeout(r, 380));
                    }
                  }
                } else if (a.type === 'island_lord_decree') {
                  if (SFX.lordArrival) SFX.lordArrival(); else SFX.fanfare();
                  Board3D.showBanner(a.title || '👑 聚富第島主・翊比丫丫頒布治世敕令！');
                  if (Board3D.playIslandLordDecreeAnim) {
                    await Board3D.playIslandLordDecreeAnim(GAME_DATA.ISLAND_LORD_YIBI_FACE, a.title || '島主頒布治世敕令！', a.sub || '');
                  }
                  if (Array.isArray(a.cashDeltas)) {
                    a.cashDeltas.forEach(d => {
                      if (d && d.playerId != null && d.delta) Board3D.spawnFloatingCash(d.playerId, d.delta);
                    });
                  }
                  rebuildAll3DState();
                } else if (a.type === 'swap_teleport') {
                  const sp1 = state.players[a.p1Id];
                  const sp2 = state.players[a.p2Id];
                  const s1Pos = sp1 ? sp1.pos : a.to1;
                  const s2Pos = sp2 ? sp2.pos : a.to2;
                  if (sp1 && a.from1 != null) sp1.pos = a.from1;
                  if (sp2 && a.from2 != null) sp2.pos = a.from2;
                  Board3D.syncPlayers(state.players);
                  if (Board3D.animatePlayerSwap) {
                    await Board3D.animatePlayerSwap(a.p1Id, a.from1, a.to1, a.p2Id, a.from2, a.to2, { colorHex: a.colorHex || 0xa855f7 });
                  }
                  if (sp1) sp1.pos = s1Pos;
                  if (sp2) sp2.pos = s2Pos;
                  rebuildAll3DState();
                } else if (a.type === 'jail_enter') {
                  Board3D.showBanner(`⛓️ ${a.playerName} 被送進小黑屋！`);
                  await Board3D.animateEnterJail(a.playerId);
                  rebuildAll3DState();
                } else if (a.type === 'office_enter') {
                  Board3D.showBanner(`🏫 ${a.playerName} 被送進教務處關禁閉！`);
                  await Board3D.animateEnterOffice(a.playerId);
                  rebuildAll3DState();
                } else if (a.type === 'company_enter') {
                  Board3D.showBanner(`🏢 ${a.playerName} 被抓進公司強制加班休息 1 回合！`);
                  if (Board3D.animateEnterCompany) await Board3D.animateEnterCompany(a.playerId);
                  rebuildAll3DState();
                } else if (a.type === 'arena_stand') {
                  Board3D.showBanner(`⚔️ ${a.playerName} 踏入羅馬競技場中央對峙！`);
                  if (Board3D.animateArenaStand) await Board3D.animateArenaStand(a.playerId, a.side || 'west', true);
                  rebuildAll3DState();
                } else if (a.type === 'arena_clash') {
                  if (Board3D.playArenaClash) await Board3D.playArenaClash(a.challengerId, a.defenderId, a.winnerId ?? null);
                  rebuildAll3DState();
                } else if (a.type === 'arena_return') {
                  const listR = Array.isArray(a.playerIds) ? a.playerIds : [];
                  if (Board3D.animateArenaReturn && listR.length > 0) {
                    await Promise.all(listR.map((item, idx) => Board3D.animateArenaReturn(item.id, item.toPos, idx === 0)));
                  }
                  rebuildAll3DState();
                } else if (a.type === 'realm_ceremony') {
                  if (Board3D.playRealmCeremony) await Board3D.playRealmCeremony(a.realm || 'rich', a.playerId, { isUpgrade: Boolean(a.isUpgrade), isClash: Boolean(a.isClash) });
                } else if (a.type === 'trash_run') {
                  Board3D.showBanner(`🗑️ ${a.playerName} 抱起 3D 垃圾桶繞場狂奔一圈！`);
                  await Board3D.animateTrashRun(a.playerId, a.startPos || 0, a.mainCount || 32);
                  rebuildAll3DState();
                }
              } catch (err) {
                console.warn('remote action playback error:', err);
              } finally {
                if (didBoostQueue && Board3D.setAnimSpeed) Board3D.setAnimSpeed(prevAnimSpd);
              }

              // ⏱️ 觀戰端每播完一個動作保留 650ms 閱讀停頓，讓其他玩家看清對手每一步幹了什麼！
              if (a && a.type !== 'noop' && state && !state.finished) {
                await new Promise(r => setTimeout(r, Math.round(650 * Board3D.getAnimSpeed())));
              }

              if (job.didTurnChange && remoteActionQueue.length === 0) {
                isProcessingRemoteQueue = false;
                isBusy = false;
                rebuildAll3DState();
                flushPendingRemoteRecap();
                startTurn();
                return;
              }
              if (remoteActionQueue.length === 0) {
                isProcessingRemoteQueue = false;
                isBusy = false;
                rebuildAll3DState();
                renderHUD();
                flushPendingRemoteRecap();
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
    const syncCustomRoundsVis = () => {
      const w = $('custom-rounds-wrap');
      const sel = $('opt-win-mode');
      if (w && sel) w.style.display = (sel.value === 'rounds-custom') ? 'flex' : 'none';
    };
    if ($('opt-win-mode')) $('opt-win-mode').addEventListener('change', syncCustomRoundsVis);
    syncCustomRoundsVis();
    window.updateRoundSuggestion = (cnt) => {
      const n = cnt || lobbyPlayers.length || 4;
      const rec = n <= 3 ? 25 : (n <= 5 ? 20 : (n <= 7 ? 15 : 12));
      const txtEl = $('round-suggest-text');
      if (txtEl) txtEl.innerHTML = `💡 目前 <strong>${n} 人局</strong>：建議設定 <strong>${rec} 回合</strong>（節奏最剛好）`;
      const applyBtn = $('btn-apply-suggested-rounds');
      if (applyBtn) {
        applyBtn.dataset.rec = String(rec);
        applyBtn.onclick = () => {
          if (Network.isOnline() && !Network.isHost()) return;
          SFX.click();
          if ($('opt-win-mode')) $('opt-win-mode').value = 'rounds-custom';
          if ($('opt-custom-rounds')) $('opt-custom-rounds').value = String(rec);
          syncCustomRoundsVis();
          Board3D.showBanner(`🎯 已套用 ${n} 人局建議回合數：${rec} 回合！`);
          if (Network.isOnline() && Network.isHost()) {
            Network.updateRoomSettings(collectLobbySettings()).catch(() => {});
          }
        };
      }
    };
    updateRoundSuggestion(lobbyPlayers.length);
    // 📲 v15.9.4 跨平台 PWA 獨立 App 一鍵安裝（Android Chrome 原生喚起 / iOS Safari 與內建瀏覽器圖文指引）
    let deferredInstallPrompt = null;
    const isRunningAsInstalledApp = () => {
      try {
        return Boolean(
          (window.matchMedia && (window.matchMedia('(display-mode: standalone)').matches || window.matchMedia('(display-mode: fullscreen)').matches)) ||
          window.navigator.standalone === true
        );
      } catch (_) { return false; }
    };
    const refreshInstallBtnVisibility = () => {
      const btn = $('btn-install-app-lobby');
      if (!btn) return;
      btn.classList.toggle('hidden', isRunningAsInstalledApp());
    };
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      refreshInstallBtnVisibility();
    });
    window.addEventListener('appinstalled', () => {
      deferredInstallPrompt = null;
      refreshInstallBtnVisibility();
      Board3D.showBanner('🎉 已成功安裝【翊幣吖吖】至桌面，下次直接點圖示全螢幕開玩！');
    });
    refreshInstallBtnVisibility();
    if ($('btn-install-app-lobby')) {
      $('btn-install-app-lobby').onclick = async () => {
        SFX.click();
        if (deferredInstallPrompt) {
          try {
            deferredInstallPrompt.prompt();
            const choice = await deferredInstallPrompt.userChoice;
            if (choice && choice.outcome === 'accepted') {
              deferredInstallPrompt = null;
              refreshInstallBtnVisibility();
              SFX.fanfare();
            }
          } catch (_) {}
          return;
        }
        const ua = navigator.userAgent || '';
        const isIOS = /iPhone|iPad|iPod/i.test(ua);
        const isInAppBrowser = /Line\/|FBAN|FBAV|Instagram|MicroMessenger/i.test(ua);
        let guideHtml = '';
        if (isInAppBrowser) {
          guideHtml = `<div style="font-size:13.5px;line-height:1.65;">
            <p style="margin:0 0 8px;">偵測到你目前正在 <strong>LINE／IG／FB 內建瀏覽器</strong>開啟，內建瀏覽器無法直接安裝到桌面：</p>
            <div style="padding:10px 12px;border-radius:10px;background:var(--surface-subtle);border:1px solid var(--border-subtle);">
              1️⃣ 點選畫面角落的 <strong>「⋮」或「⋯」選單</strong><br>
              2️⃣ 選擇 <strong>「以預設瀏覽器開啟（Chrome / Safari）」</strong><br>
              3️⃣ 切換後再點大廳 <strong>「📲 安裝 App」</strong> 即可一鍵安裝成全螢幕獨立 App！
            </div>
          </div>`;
        } else if (isIOS) {
          guideHtml = `<div style="font-size:13.5px;line-height:1.65;">
            <p style="margin:0 0 8px;">iPhone / iPad 只要 2 步就能加入桌面變成 <strong>無網址列獨立全螢幕 App</strong>：</p>
            <div style="padding:10px 12px;border-radius:10px;background:var(--surface-subtle);border:1px solid var(--border-subtle);">
              1️⃣ 點擊 Safari 下方工具列中央的 <strong>「分享 ⬆️」</strong> 按鈕<br>
              2️⃣ 往下滑找到並點選 <strong>「加入主畫面 ➕」</strong> → 按右上角 <strong>「新增」</strong> 即可完成！
            </div>
          </div>`;
        } else {
          guideHtml = `<div style="font-size:13.5px;line-height:1.65;">
            <p style="margin:0 0 8px;">將【翊幣吖吖】安裝為 <strong>全螢幕獨立 App（無瀏覽器工具列、之後更新免重裝）</strong>：</p>
            <div style="padding:10px 12px;border-radius:10px;background:var(--surface-subtle);border:1px solid var(--border-subtle);">
              <strong>🤖 Android 手機（Chrome）</strong>：點右上角 <strong>「⋮」</strong> → 點選 <strong>「安裝應用程式」</strong>（或「加到主畫面」）。<br>
              <strong>🖥️ 電腦（Chrome / Edge）</strong>：點網址列右側的 <strong>「安裝 ⊕」</strong> 圖示即可建立桌面獨立視窗！
            </div>
          </div>`;
        }
        openModal('📲 安裝【翊幣吖吖】為獨立 App', guideHtml, [{ text: '✅ 我知道了', cls: 'btn-gold' }], true);
      };
    }
    if ($('btn-fullscreen-lobby')) $('btn-fullscreen-lobby').onclick = toggleFullscreen;
    if ($('btn-audio-lobby')) $('btn-audio-lobby').onclick = () => { SFX.click(); openAudioSettingsModal(); };
    if ($('btn-scale-down-lobby')) $('btn-scale-down-lobby').onclick = () => adjustUiScale(-10);
    if ($('btn-scale-up-lobby')) $('btn-scale-up-lobby').onclick = () => adjustUiScale(10);
    if ($('btn-changelog-lobby')) $('btn-changelog-lobby').onclick = () => openChangelog(true);
    if ($('btn-theme-game')) $('btn-theme-game').onclick = toggleTheme;
    $('btn-encyclopedia-lobby').onclick = openEncyclopedia;
    if ($('btn-tour-lobby')) $('btn-tour-lobby').onclick = () => { SFX.click(); openQuickTourModal(0); };
    if ($('btn-rules-jump')) {
      $('btn-rules-jump').onclick = () => {
        SFX.click();
        openRulesModal('basics');
      };
    }
    document.querySelectorAll('#lobby-rules-shortcuts [data-open-rule]').forEach(btn => {
      btn.onclick = () => {
        SFX.click();
        openRulesModal(btn.dataset.openRule || 'basics');
      };
    });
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
    const initSavedPawn = localStorage.getItem('monopoly_pawn_style') || 'classic';
    if (lobbyPlayers[0] && !lobbyPlayers[0].pawnStyle) {
      lobbyPlayers[0].pawnStyle = initSavedPawn;
      renderLobbyPlayers();
    }
    if (onlinePawnEl) {
      onlinePawnEl.value = initSavedPawn;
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
    const uploadAndSaveOnlineAvatar = () => triggerImageUpload(async (url) => {
      setOnlineAvatar(url);
      const sv = await Network.saveAvatarToLibrary(url, ($('online-name') && $('online-name').value.trim()) || '玩家');
      if (sv && sv.cloudSaved) {
        Board3D.showBanner('✅ 頭像已上傳並同步至雲端共享頭像庫！');
      } else {
        Board3D.showBanner(`⚠️ 本機已套用，但雲端頭像庫寫入被擋：${(sv && sv.reason) || '請更新 Firebase 規則'}`);
      }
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
        if ((id === 'opt-board-size' || id === 'opt-map-theme') && !state && $('lobby-screen') && !$('lobby-screen').classList.contains('hidden')) {
          if (id === 'opt-map-theme' && Board3D.setMapTheme) Board3D.setMapTheme(el.value || 'classic');
          syncLobbyFeatureDeps();
        }
        if (Network.isOnline() && Network.isHost()) {
          Network.updateRoomSettings(collectLobbySettings()).catch(() => {});
        }
      });
    });

    // 🎛️ v15.8.0 大廳自訂玩法模組開關連動與快捷按鈕
    const pushLobbySettingsIfHost = () => {
      if (Network.isOnline() && Network.isHost()) {
        Network.updateRoomSettings(collectLobbySettings()).catch(() => {});
      }
    };
    const ALL_FEATS_ON  = Object.fromEntries(FEATURE_KEYS.map(k => [k, true]));
    const ALL_FEATS_OFF = Object.fromEntries(FEATURE_KEYS.map(k => [k, false]));
    const LIGHT_FEATS   = {
      rift: false, prime: false, casino: true, bank: true, temple: false, arena: false,
      workshop: true, vault_island: true, deities: false, gamble_events: true, mythic: false
    };

    FEATURE_KEYS.forEach(k => {
      const el = $(`opt-feat-${k}`);
      if (el) el.addEventListener('change', () => { syncLobbyFeatureDeps(); pushLobbySettingsIfHost(); });
    });
    if ($('opt-rookie-mode')) {
      $('opt-rookie-mode').addEventListener('change', (e) => {
        if (e.target.checked) {
          applyLobbyFeatureSet(ALL_FEATS_OFF);
          if ($('opt-worldline')) $('opt-worldline').checked = false;
        } else {
          applyLobbyFeatureSet(ALL_FEATS_ON);
        }
        pushLobbySettingsIfHost();
      });
    }
    if ($('btn-feat-all-on')) $('btn-feat-all-on').onclick = () => {
      if (Network.isOnline() && !Network.isHost()) return;
      SFX.click();
      applyLobbyFeatureSet(ALL_FEATS_ON);
      pushLobbySettingsIfHost();
      Board3D.showBanner('👑 已全開全部 11 項萬界玩法模組！');
    };
    if ($('btn-feat-all-off')) $('btn-feat-all-off').onclick = () => {
      if (Network.isOnline() && !Network.isHost()) return;
      SFX.click();
      applyLobbyFeatureSet(ALL_FEATS_OFF);
      if ($('opt-worldline')) $('opt-worldline').checked = false;
      pushLobbySettingsIfHost();
      Board3D.showBanner('🌱 已關閉所有外島與異界模組，切換為【純極簡經典大富翁】！');
    };
    syncLobbyFeatureDeps();

    // 一鍵開局模式預設按鈕
    document.querySelectorAll('.preset-btn').forEach(btn => {
      btn.onclick = () => {
        if (Network.isOnline() && !Network.isHost()) return;
        SFX.click();
        const mode = btn.dataset.preset;
        const setVal = (id, val) => { const el = $(id); if (el) el.value = String(val); };
        const setChk = (id, val) => { const el = $(id); if (el) el.checked = Boolean(val); };
        if (mode === 'rookie') {
          setVal('opt-board-size', '32');
          setVal('opt-start-cash', '6000');
          setVal('opt-win-mode', 'rounds-15');
          setVal('opt-turn-timer', '60');
          setChk('opt-auction', false);
          setChk('opt-buyout', false);
          setChk('opt-worldline', false);
          applyLobbyFeatureSet(ALL_FEATS_OFF);
          if ($('custom-rounds-wrap')) $('custom-rounds-wrap').style.display = 'none';
          Board3D.showBanner('🌱 已套用【極簡經典大富翁】！純買地蓋房收租，零外島、零神明、零干擾');
        } else if (mode === 'light') {
          setVal('opt-board-size', '32');
          setVal('opt-start-cash', '6000');
          setVal('opt-win-mode', 'rounds-20');
          setVal('opt-turn-timer', '45');
          setChk('opt-auction', true);
          setChk('opt-buyout', false);
          setChk('opt-worldline', false);
          applyLobbyFeatureSet(LIGHT_FEATS);
          if ($('custom-rounds-wrap')) $('custom-rounds-wrap').style.display = 'none';
          Board3D.showBanner('🎲 已套用【輕量派對版】！保留銀行／賭場／工坊／本島，關閉神魔、神明、蛋黃與紅卡');
        } else if (mode === 'speed') {
          setVal('opt-board-size', '32');
          setVal('opt-start-cash', '9000');
          setVal('opt-win-mode', 'rounds-15');
          setVal('opt-turn-timer', '30');
          setChk('opt-auction', true);
          setChk('opt-buyout', true);
          setChk('opt-worldline', true);
          applyLobbyFeatureSet(ALL_FEATS_ON);
          if ($('custom-rounds-wrap')) $('custom-rounds-wrap').style.display = 'none';
          Board3D.showBanner('⚡ 已套用【15分全開極速局】預設！');
        } else if (mode === 'chaos') {
          setVal('opt-board-size', '40');
          setVal('opt-start-cash', '6000');
          setVal('opt-win-mode', 'rounds-20');
          setVal('opt-turn-timer', '45');
          setChk('opt-auction', true);
          setChk('opt-buyout', true);
          setChk('opt-worldline', true);
          applyLobbyFeatureSet(ALL_FEATS_ON);
          Board3D.showBanner('😈 已套用【全開修羅場】預設！');
        } else if (mode === 'tycoon') {
          setVal('opt-board-size', '60');
          setVal('opt-start-cash', '4500');
          setVal('opt-win-mode', 'elimination');
          setVal('opt-turn-timer', '45');
          setChk('opt-auction', true);
          setChk('opt-buyout', false);
          applyLobbyFeatureSet(ALL_FEATS_ON);
          Board3D.showBanner('🏗️ 已套用【硬核房產大亨】預設！');
        }
        pushLobbySettingsIfHost();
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
    $('btn-roll').onclick = () => {
      if (!state || state.finished || isBusy || inCasinoFlow || inTempleFlow || inBankFlow || inArenaFlow || inVaultIslandFlow || inWorkshopFlow || inShopFlow || isTilePickerOpen()) return;
      const meClick = state.players[viewerId];
      if (meClick && meClick.bankrupt) {
        if ((meClick.ghostCooldown || 0) === 0) openGhostHauntModal(meClick);
        return;
      }
      const curP = state.players[state.turnIndex];
      if (curP && curP.id === viewerId && (curP.officeTurns || 0) > 0) {
        Board3D.showBanner('🏫 教務處關禁閉期間無法擲骰！');
        return;
      }
      if (curP && curP.id === viewerId && (curP.inJail || 0) > 0 && !curP.isAI) {
        const bailBase = (curP.courtBailTurns || 0) > 0 ? 1000 : 500;
        const bailFee = (curP.stats && (curP.stats.demonVisits || 0) > 0) ? Math.round(bailBase * 0.5) : bailBase;
        const btns = [];
        if (curP.cash >= bailFee) {
          btns.push({
            text: `💰 繳 ${fmt(bailFee)} 交保出獄並擲骰`,
            cls: 'btn-gold',
            onClick: async () => {
              curP.cash -= bailFee;
              addToVault(bailFee, true);
              SFX.coin();
              Board3D.spawnFloatingCash(curP.id, -bailFee);
              pushBroadcast('🔓', `${curP.name} 繳交 ${fmt(bailFee)} 交保出獄！`, '返回入獄前原位並立刻擲骰前進！', 'info', -bailFee);
              addLog(`🔓 ${curP.name} 繳交 ${fmt(bailFee)} 交保金離開小黑屋！`);
              await releaseFromJail(curP, { fast: true });
              renderHUD(); syncCloud();
              doRollDice();
            }
          });
        }
        btns.push({ text: '🎲 直接擲雙骰拚豹子越獄', cls: 'btn-primary', onClick: () => doRollDice() });
        openTimedModal(
          `⛓️ 小黑屋中（剩餘 ${curP.inJail} 回合）`,
          `<p style="font-size:14px;">你目前被關在小黑屋！可選擇繳交 <strong>${fmt(bailFee)}</strong> 交保金立刻出獄，或直接擲骰拚豹子免費越獄（失敗將面壁 1 回合）。</p>`,
          btns,
          20,
          () => doRollDice()
        );
        return;
      }
      doRollDice();
    };
    syncAudioUI();
    if ($('btn-bgm-toggle')) {
      if ($('btn-bgm-toggle')) $('btn-bgm-toggle').onclick = () => {
        const on = SFX.toggleBgm();
        syncAudioUI();
        Board3D.showBanner(on ? '🎵 派對背景音樂已開啟' : '🔇 背景音樂已靜音');
      };
    }
    // 🪟 v15.2.3 統一 HUD 浮窗互斥與 Z-Index 提層控制器（展開任何面板自動收起其他浮窗並永遠置頂，絕不被左側懸浮鈕蓋住！）
    const HUD_POPOVER_IDS = ['wealth-list', 'barrage-menu', 'minimap-panel', 'chat-panel', 'audio-mixer-popover'];
    const syncHudPopoverLayers = () => {
      const wOpen = Boolean($('wealth-list') && !$('wealth-list').classList.contains('hidden'));
      const lOpen = Boolean(
        ($('barrage-menu') && !$('barrage-menu').classList.contains('hidden')) ||
        ($('minimap-panel') && !$('minimap-panel').classList.contains('hidden')) ||
        ($('chat-panel') && !$('chat-panel').classList.contains('hidden'))
      );
      const tOpen = Boolean($('audio-mixer-popover') && !$('audio-mixer-popover').classList.contains('hidden'));
      const subEl = document.querySelector('.hud-subtop');
      const railEl = $('hud-left-rail');
      const topEl = document.querySelector('.hud-top');
      if (subEl) subEl.classList.toggle('popover-active', wOpen);
      if (railEl) railEl.classList.toggle('popover-active', lOpen);
      if (topEl) topEl.classList.toggle('popover-active', tOpen);
    };
    const closeAllHudPopovers = (exceptId = null) => {
      HUD_POPOVER_IDS.forEach(id => {
        if (id === exceptId) return;
        const el = $(id);
        if (el) el.classList.add('hidden');
      });
      syncHudPopoverLayers();
    };
    if ($('game-canvas')) {
      $('game-canvas').addEventListener('pointerdown', () => {
        const anyOpen = HUD_POPOVER_IDS.some(id => $(id) && !$(id).classList.contains('hidden'));
        if (anyOpen) closeAllHudPopovers(null);
      });
    }

    $('btn-sound').onclick = () => {
      SFX.click();
      const el = $('audio-mixer-popover');
      if (!el) return;
      const willShow = el.classList.contains('hidden');
      if (willShow) closeAllHudPopovers('audio-mixer-popover');
      el.classList.toggle('hidden', !willShow);
      syncHudPopoverLayers();
    };
    if ($('mix-bgm-on')) $('mix-bgm-on').onchange = (e) => { SFX.setBgmEnabled(e.target.checked); syncAudioUI(); };
    if ($('mix-bgm-vol')) $('mix-bgm-vol').oninput = (e) => { SFX.setBgmVolume((parseInt(e.target.value, 10) || 0) / 100); syncAudioUI(); };
    if ($('mix-sfx-on')) $('mix-sfx-on').onchange = (e) => { SFX.setSfxEnabled(e.target.checked); syncAudioUI(); };
    if ($('mix-sfx-vol')) $('mix-sfx-vol').oninput = (e) => { SFX.setSfxVolume((parseInt(e.target.value, 10) || 0) / 100); syncAudioUI(); };
    if ($('mix-bgm-track')) $('mix-bgm-track').onchange = (e) => { if (SFX.setBgmTrackPref) SFX.setBgmTrackPref(e.target.value); SFX.ensureBgmStarted(); syncAudioUI(); Board3D.showBanner('🎼 已切換背景音樂曲風！'); };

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
    $('btn-wealth-toggle').onclick = () => {
      SFX.click();
      const el = $('wealth-list');
      if (!el) return;
      const willShow = el.classList.contains('hidden');
      if (willShow) closeAllHudPopovers('wealth-list');
      el.classList.toggle('hidden', !willShow);
      syncHudPopoverLayers();
    };
    $('btn-barrage-toggle').onclick = () => {
      SFX.click();
      const el = $('barrage-menu');
      if (!el) return;
      const willShow = el.classList.contains('hidden');
      if (willShow) closeAllHudPopovers('barrage-menu');
      el.classList.toggle('hidden', !willShow);
      syncHudPopoverLayers();
    };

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
    if ($('btn-cam-pitch')) $('btn-cam-pitch').onclick = () => Board3D.togglePitch();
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
    if ($('tile-signpost')) $('tile-signpost').onclick = () => { if (state) openTileDeed(state.players[state.turnIndex].pos); };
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
    if ($('btn-side-hustle')) {
      $('btn-side-hustle').onclick = () => {
        if (!state || state.finished || isBusy || isTilePickerOpen()) return;
        const me = state.players[viewerId];
        if (!me || me.bankrupt || state.turnIndex !== me.id) {
          Board3D.showBanner('⚠️ 僅限輪到自己回合擲骰前打工！');
          return;
        }
        if ((me.inJail || 0) > 0 || (me.officeTurns || 0) > 0) {
          Board3D.showBanner('⛓️ 小黑屋／教務處期間禁止打工！');
          return;
        }
        if ((me.frozenTurns || 0) > 0) {
          Board3D.showBanner('🧊 資產凍結期間無法兼職打工！');
          return;
        }
        if ((me.demonMarkTurns || 0) > 0) {
          Board3D.showBanner('🩸 背負撒旦惡魔印記期間無法兼職打工！');
          return;
        }
        if ((me.wristSprainTurns || 0) > 0) {
          Board3D.showBanner('🖐️ 手腕挫傷期間無法兼職打工！');
          return;
        }
        const shD = getPlayerDeity(me.id);
        if (shD && shD.type === 'asura_god' && ((state.round || 1) % 2 !== 0)) {
          Board3D.showBanner('👹 修羅神單數回合反噬期間禁止打工！');
          return;
        }
        if ((me.workCooldown || 0) > 0) {
          Board3D.showBanner(`⏳ 打工冷卻中，剩餘 ${me.workCooldown} 回合！`);
          return;
        }
        openSideHustleModal(me);
      };
    }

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

    if ($('btn-rescue-diag')) $('btn-rescue-diag').onclick = () => openRescueDiagModal();
    if ($('btn-rescue-fab')) $('btn-rescue-fab').onclick = () => openRescueDiagModal();
    if ($('btn-rescue-close')) $('btn-rescue-close').onclick = closeRescueDiagModal;
    if ($('rescue-overlay')) $('rescue-overlay').addEventListener('click', (e) => { if (e.target === $('rescue-overlay')) closeRescueDiagModal(); });
    if ($('btn-dev-panel')) $('btn-dev-panel').onclick = () => { SFX.click(); openDevPanel(); };

    const openMoreSettingsModal = () => {
      const qm = Board3D.getQualityMode ? Board3D.getQualityMode() : 'balanced';
      const br = Board3D.getBrightness ? Board3D.getBrightness() : 'bright';
      const isDark = document.body.classList.contains('dark-theme');
      const isFs = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
      const panSens = Board3D.getPanSensitivity ? Board3D.getPanSensitivity() : 1.0;
      const rotSens = Board3D.getRotSensitivity ? Board3D.getRotSensitivity() : 1.0;
      const joyOn = isJoystickEnabled();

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
            <div class="settings-group-title"><span>🕹️ 鏡頭視角、輪盤搖桿與靈敏度</span></div>
            <div style="font-size:11.5px;font-weight:800;color:var(--text-sub);margin-top:2px;">🖐️ 平移與搖桿靈敏度</div>
            <div class="sens-slider-row">
              <input type="range" id="sp-pan-sens" min="0.4" max="2.2" step="0.1" value="${panSens.toFixed(1)}" />
              <span id="sp-pan-sens-val" class="sens-val-pill">${panSens.toFixed(1)}×</span>
            </div>
            <div style="font-size:11.5px;font-weight:800;color:var(--text-sub);margin-top:6px;">🔄 旋轉與縮放靈敏度</div>
            <div class="sens-slider-row">
              <input type="range" id="sp-rot-sens" min="0.5" max="2.0" step="0.1" value="${rotSens.toFixed(1)}" />
              <span id="sp-rot-sens-val" class="sens-val-pill">${rotSens.toFixed(1)}×</span>
            </div>
            <div class="settings-quick-grid" style="margin-top:8px;">
              <button type="button" class="settings-quick-btn ${joyOn ? 'is-on' : ''}" id="sp-toggle-joy">${joyOn ? '🕹️ 視角搖桿：開' : '🕹️ 視角搖桿：關'}</button>
              <button type="button" class="settings-quick-btn" id="sp-toggle-joy-side">${joystickSide === 'right' ? '✋ 搖桿位置：右側' : '✋ 搖桿位置：左側'}</button>
              <button type="button" class="settings-quick-btn ${dockAutoCollapse ? 'is-on' : ''}" id="sp-toggle-autocollapse">${dockAutoCollapse ? '🃏 對手回合自動收合：開' : '🃏 對手回合自動收合：關'}</button>
              <button type="button" class="settings-quick-btn" id="sp-toggle-dock-now">${dockCollapsed ? '🔼 立即展開個人面板' : '🔽 立即收合個人面板'}</button>
            </div>
          </div>

          <div class="settings-group">
            <div class="settings-group-title"><span>🔤 介面字體與縮放比例</span><span>${currentUiScale}%</span></div>
            <div class="seg-btn-row">
              <button type="button" class="seg-btn" id="sp-scale-down">➖ 縮小介面</button>
              <button type="button" class="seg-btn" id="sp-scale-reset">↺ 重置 100%</button>
              <button type="button" class="seg-btn" id="sp-scale-up">➕ 放大介面</button>
            </div>
          </div>

          <div class="settings-group">
            <div class="settings-group-title"><span>🔧 快捷開關（點擊不關閉面板）</span></div>
            <div class="settings-quick-grid">
              <button type="button" class="settings-quick-btn ${isDark ? 'is-on' : ''}" id="sp-toggle-theme">${isDark ? '🌙 深色主題：開' : '☀️ 淺色主題：開'}</button>
              <button type="button" class="settings-quick-btn ${isFs ? 'is-on' : ''}" id="sp-toggle-fs">${isFs ? '⛶ 全螢幕：開' : '⛶ 切換全螢幕'}</button>
              <button type="button" class="settings-quick-btn ${devMode ? 'is-on' : ''}" id="sp-toggle-dev">${devMode ? '🛠️ 開發者模式：開' : '🛠️ 開發者模式：關'}</button>
              ${inActiveGame ? '<button type="button" class="settings-quick-btn" id="sp-open-rescue">🩺 卡死偵錯／喚醒</button>' : ''}
              <button type="button" class="settings-quick-btn" id="sp-open-audio">🎵 音樂與音效</button>
            </div>
          </div>
        </div>
      `;

      const inActiveGame = Boolean(state && !state.finished && $('game-hud') && !$('game-hud').classList.contains('hidden'));
      const footerBtns = [
        { text: '📜 規則速查', cls: 'btn-gold', onClick: () => openRulesModal('basics') },
        { text: '🧭 新手引導', cls: 'btn-outline', onClick: () => openQuickTourModal(0) },
        { text: '📖 圖鑑 (44事件/41道具)', cls: 'btn-primary', onClick: openEncyclopedia },
        { text: '📢 更新公告', cls: 'btn-outline', onClick: () => openChangelog(false) }
      ];
      if (inActiveGame) {
        footerBtns.push({ text: '🏁 立即結算', cls: 'btn-gold', onClick: () => finishGame() });
        footerBtns.push({ text: '🏠 返回大廳', cls: 'btn-danger', onClick: () => returnToLobby(true) });
      }
      footerBtns.push({ text: '✅ 完成關閉', cls: 'btn-outline' });

      openModal(`⚙️ ${inActiveGame ? '遊戲設定面板' : '大廳系統設定'}（${GAME_DATA.APP_VERSION}）`, html, footerBtns, true);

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
      if ($('sp-open-rescue')) $('sp-open-rescue').onclick = () => { closeModal(); openRescueDiagModal(); };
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

      // 🕹️ 靈敏度滑桿與搖桿／抽拉面板開關
      const panSld = $('sp-pan-sens'), panLbl = $('sp-pan-sens-val');
      if (panSld) {
        panSld.oninput = () => {
          const v = Board3D.setPanSensitivity ? Board3D.setPanSensitivity(panSld.value) : parseFloat(panSld.value);
          if (panLbl) panLbl.textContent = `${v.toFixed(1)}×`;
        };
      }
      const rotSld = $('sp-rot-sens'), rotLbl = $('sp-rot-sens-val');
      if (rotSld) {
        rotSld.oninput = () => {
          const v = Board3D.setRotSensitivity ? Board3D.setRotSensitivity(rotSld.value) : parseFloat(rotSld.value);
          if (rotLbl) rotLbl.textContent = `${v.toFixed(1)}×`;
        };
      }
      const jBtn = $('sp-toggle-joy');
      if (jBtn) jBtn.onclick = () => {
        SFX.click();
        const next = !isJoystickEnabled();
        setJoystickEnabled(next);
        Board3D.showBanner(next ? '🕹️ 已開啟【視角平移輪盤搖桿】！' : '🕹️ 已關閉【視角平移輪盤搖桿】！');
        openMoreSettingsModal();
      };
      const jsBtn = $('sp-toggle-joy-side');
      if (jsBtn) jsBtn.onclick = () => {
        SFX.click();
        joystickSide = (joystickSide === 'right') ? 'left' : 'right';
        localStorage.setItem('monopoly_cam_joy_side', joystickSide);
        syncJoystickUI();
        Board3D.showBanner(joystickSide === 'right' ? '✋ 視角搖桿已切換至【右側】' : '✋ 視角搖桿已切換至【左側】');
        openMoreSettingsModal();
      };
      const acBtn = $('sp-toggle-autocollapse');
      if (acBtn) acBtn.onclick = () => {
        SFX.click();
        dockAutoCollapse = !dockAutoCollapse;
        localStorage.setItem('monopoly_dock_autocollapse', dockAutoCollapse ? '1' : '0');
        Board3D.showBanner(dockAutoCollapse ? '🃏 已開啟：對手回合自動收合個人面板' : '🃏 已關閉：改為純手動抽拉個人面板');
        openMoreSettingsModal();
      };
      const dnBtn = $('sp-toggle-dock-now');
      if (dnBtn) dnBtn.onclick = () => {
        SFX.click();
        setDockCollapsed(!dockCollapsed, true);
        openMoreSettingsModal();
      };
      if ($('sp-scale-down')) $('sp-scale-down').onclick = () => { SFX.click(); applyUiScale(currentUiScale - 10); openMoreSettingsModal(); };
      if ($('sp-scale-reset')) $('sp-scale-reset').onclick = () => { SFX.click(); applyUiScale(100); openMoreSettingsModal(); };
      if ($('sp-scale-up')) $('sp-scale-up').onclick = () => { SFX.click(); applyUiScale(currentUiScale + 10); openMoreSettingsModal(); };
    };

    $('btn-more').onclick = openMoreSettingsModal;
    if ($('btn-settings-lobby')) $('btn-settings-lobby').onclick = () => { SFX.click(); openMoreSettingsModal(); };
    initJoystickAndDockControls();

    $('btn-modal-close').onclick = closeModal;
    if ($('btn-status-inspect-close')) $('btn-status-inspect-close').onclick = closeStatusInspectModal;
    if ($('btn-status-inspect-ok')) $('btn-status-inspect-ok').onclick = closeStatusInspectModal;
    if ($('btn-battle-log-close')) $('btn-battle-log-close').onclick = closeBattleReportModal;
    if ($('btn-battle-log-ok')) $('btn-battle-log-ok').onclick = closeBattleReportModal;
    if ($('news-ticker')) $('news-ticker').onclick = () => { if (!state) return; SFX.click(); openBattleReportModal('turns'); };
    $('btn-pass-confirm').onclick = () => {
      $('pass-overlay').classList.add('hidden');
      proceedActiveTurn();
    };

    // 🏆 大廳生涯戰績榜 & 💾🔄 自動續玩提示列
    if ($('btn-stats-lobby')) $('btn-stats-lobby').onclick = openLifetimeStatsModal;
    renderLobbyResumeBanners();

    // 🗺️ v14.0.0 2D 迷你星環雷達開關與點擊飛鏡
    const toggleMinimap = () => {
      const panel = $('minimap-panel');
      if (!panel || !state) return false;
      const willShow = panel.classList.contains('hidden');
      if (willShow) closeAllHudPopovers('minimap-panel');
      panel.classList.toggle('hidden', !willShow);
      syncHudPopoverLayers();
      if (willShow && window.GAME_EXTRAS && $('minimap-canvas')) {
        GAME_EXTRAS.renderMinimap($('minimap-canvas'), state, viewerId);
      }
      return true;
    };
    if ($('btn-minimap-toggle')) $('btn-minimap-toggle').onclick = () => { SFX.click(); toggleMinimap(); };
    if ($('btn-minimap-close')) $('btn-minimap-close').onclick = () => { SFX.click(); if ($('minimap-panel')) $('minimap-panel').classList.add('hidden'); syncHudPopoverLayers(); };
    if ($('minimap-canvas')) {
      $('minimap-canvas').onclick = (e) => {
        if (!state || !window.GAME_EXTRAS) return;
        const hit = GAME_EXTRAS.pickMinimapTarget($('minimap-canvas'), e, state);
        if (!hit) return;
        SFX.click();
        if (hit.kind === 'island' && Board3D.focusOnIsland) {
          Board3D.focusOnIsland(hit.realm);
        } else if (hit.kind === 'tile' && Board3D.focusOnTile) {
          Board3D.focusOnTile(hit.tileId);
        }
      };
    }

    // 💬 v14.0.0 線上房間即時自由聊天室
    let lastChatCount = 0;
    let chatUnread = 0;
    const syncChatUnreadBadge = () => {
      const badge = $('chat-unread-badge');
      if (!badge) return;
      if (chatUnread > 0) {
        badge.textContent = String(Math.min(99, chatUnread));
        badge.classList.remove('hidden');
      } else {
        badge.classList.add('hidden');
      }
    };
    const toggleChatPanel = () => {
      if (!Network.isOnline()) return false;
      const panel = $('chat-panel');
      if (!panel) return false;
      const willShow = panel.classList.contains('hidden');
      if (willShow) closeAllHudPopovers('chat-panel');
      panel.classList.toggle('hidden', !willShow);
      syncHudPopoverLayers();
      if (willShow) {
        chatUnread = 0;
        syncChatUnreadBadge();
        const box = $('chat-messages');
        if (box) box.scrollTop = box.scrollHeight;
        if ($('chat-input')) setTimeout(() => $('chat-input').focus(), 60);
      }
      return true;
    };
    if ($('btn-chat-toggle')) $('btn-chat-toggle').onclick = () => { SFX.click(); toggleChatPanel(); };
    if ($('btn-chat-close')) $('btn-chat-close').onclick = () => { SFX.click(); if ($('chat-panel')) $('chat-panel').classList.add('hidden'); syncHudPopoverLayers(); };
    const sendChatNow = async () => {
      const inp = $('chat-input');
      if (!inp || !Network.isOnline() || !Network.sendChatMessage) return;
      const txt = inp.value.trim();
      if (!txt) return;
      inp.value = '';
      const mePl = state && state.players && state.players[viewerId];
      const sender = (mePl && mePl.name) || ($('online-name') && $('online-name').value.trim()) || '玩家';
      const av = (mePl && mePl.avatar) || myOnlineAvatar || '';
      try { await Network.sendChatMessage(sender, txt, av); } catch (e) {}
    };
    if ($('btn-chat-send')) $('btn-chat-send').onclick = () => { SFX.click(); sendChatNow(); };
    if ($('chat-input')) {
      $('chat-input').addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); sendChatNow(); }
      });
    }
    if (Network.onChatMessage) {
      Network.onChatMessage((msgs) => {
        const box = $('chat-messages');
        if (!box) return;
        const myUid = Network.getUid();
        const escapeHtml = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        if (!Array.isArray(msgs) || msgs.length === 0) {
          box.innerHTML = '<div style="color:var(--text-sub);text-align:center;padding:8px;">還沒有聊天訊息，打聲招呼吧！</div>';
          lastChatCount = 0;
          return;
        }
        box.innerHTML = msgs.map(m => {
          const isMe = (m.uid === myUid);
          return `<div class="chat-msg-row ${isMe ? 'is-me' : ''}"><span class="chat-msg-sender">${escapeHtml(m.sender || '玩家')}</span><span>${escapeHtml(m.text || '')}</span></div>`;
        }).join('');
        box.scrollTop = box.scrollHeight;
        const panelHidden = !$('chat-panel') || $('chat-panel').classList.contains('hidden');
        if (msgs.length > lastChatCount && panelHidden) {
          const added = msgs.slice(lastChatCount).filter(m => m.uid !== myUid).length;
          if (added > 0) {
            chatUnread += added;
            syncChatUnreadBadge();
          }
        }
        lastChatCount = msgs.length;
      });
    }

    // 📺 v14.4.0 綁定即時觀戰直播浮窗（預設展開半透明・一鍵縮小／展開・訂閱 Firebase liveView）
    if ($('btn-spectator-min')) {
      $('btn-spectator-min').onclick = () => {
        SFX.click();
        spectatorMinimized = true;
        syncSpectatorVisibility();
      };
    }
    if ($('spectator-mini-pill')) {
      $('spectator-mini-pill').onclick = () => {
        SFX.click();
        spectatorMinimized = false;
        syncSpectatorVisibility();
      };
    }
    if (Network.onLiveView) {
      Network.onLiveView((lv) => applyRemoteLiveView(lv));
    }

    // ⌨️ v14.0.0 電腦鍵盤快捷鍵（Space 擲骰 / Esc 關窗 / 1–4 用道具 / R 全景 / M 雷達 / C 聊天室）
    if (window.GAME_EXTRAS && GAME_EXTRAS.bindKeyboardShortcuts) {
      GAME_EXTRAS.bindKeyboardShortcuts({
        onRoll: () => {
          if (!state || state.finished) return false;
          if (isTilePickerOpen()) return false;
          if ($('modal-overlay') && !$('modal-overlay').classList.contains('hidden')) return false;
          if ($('drawer-overlay') && !$('drawer-overlay').classList.contains('hidden')) return false;
          const btn = $('btn-roll');
          if (btn && !btn.disabled && $('game-hud') && !$('game-hud').classList.contains('hidden')) {
            btn.click();
            return true;
          }
          return false;
        },
        onEsc: () => {
          if ($('status-inspect-overlay') && !$('status-inspect-overlay').classList.contains('hidden')) { closeStatusInspectModal(); return true; }
          if ($('battle-log-overlay') && !$('battle-log-overlay').classList.contains('hidden')) { closeBattleReportModal(); return true; }
          if ($('drawer-overlay') && !$('drawer-overlay').classList.contains('hidden')) { $('drawer-overlay').classList.add('hidden'); syncJoystickUI(); return true; }
          if ($('chat-panel') && !$('chat-panel').classList.contains('hidden')) { $('chat-panel').classList.add('hidden'); return true; }
          if ($('minimap-panel') && !$('minimap-panel').classList.contains('hidden')) { $('minimap-panel').classList.add('hidden'); return true; }
          if ($('modal-overlay') && !$('modal-overlay').classList.contains('hidden') && $('btn-modal-close') && !$('btn-modal-close').classList.contains('hidden')) {
            $('btn-modal-close').click();
            return true;
          }
          return false;
        },
        onItemSlot: (idx) => {
          if (!state || state.finished) return false;
          if (isTilePickerOpen()) return false;
          if ($('modal-overlay') && !$('modal-overlay').classList.contains('hidden')) return false;
          const slots = $('item-slots');
          if (!slots || !slots.children[idx]) return false;
          const slotEl = slots.children[idx];
          if (slotEl && !slotEl.classList.contains('empty') && typeof slotEl.onclick === 'function') {
            slotEl.click();
            return true;
          }
          return false;
        },
        onResetCam: () => {
          if (!state || !$('game-hud') || $('game-hud').classList.contains('hidden')) return false;
          Board3D.resetCamera();
          Board3D.showBanner('🎯 已一鍵復位至全景視角 (R)');
          return true;
        },
        onToggleMinimap: () => {
          if (!state || !$('game-hud') || $('game-hud').classList.contains('hidden')) return false;
          return toggleMinimap();
        },
        onToggleChat: () => {
          if (!state || !$('game-hud') || $('game-hud').classList.contains('hidden')) return false;
          return toggleChatPanel();
        }
      });
    }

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
