/**
 * =========================================================
 * Firebase Realtime Database 連線同步模組 (v1.4.0)
 * 修正重點：
 * 1. 使用 sessionStorage 獨立分頁 clientId，解決同瀏覽器雙分頁測試互蓋 UID 的問題，
 *    同時保留單分頁重整斷線重連能力。
 * 2. 新增 leaveRoom() 與 endRoom()，返回大廳時徹底解除監聽並結束對局。
 * 3. 強化寫入錯誤回報，方便快速確認 Firebase 安全規則狀態。
 * =========================================================
 */
window.Network = (function () {
  let fb = null;
  let authUid = null;
  let clientId = null;
  let roomCode = null;
  let isOnline = false;
  let isHost = false;
  let unsubRoom = null;
  let unsubBarrage = null;
  let unsubChat = null;
  let unsubLiveView = null;
  let lastStaticMetaSig = '';
  let hostCheckTimer = null;
  let onStateCb = null;
  let onBarrageCb = null;
  let onChatCb = null;
  let onLiveViewCb = null;
  const seenBarrageIds = new Set();
  const LAST_ROOM_KEY = 'monopoly_last_online_room';

  function getOrCreateClientId() {
    let cid = sessionStorage.getItem('monopoly_client_id');
    if (!cid) {
      cid = 'p_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
      sessionStorage.setItem('monopoly_client_id', cid);
    }
    return cid;
  }

  let initPromise = null;
  let authError = '';

  async function init() {
    clientId = getOrCreateClientId();
    if (fb) return { ok: true, uid: clientId, authUid, authError };
    if (initPromise) return initPromise;
    if (!window.isFirebaseConfigured()) {
      return { ok: false, reason: '尚未填入 js/config.js 的 Firebase 金鑰，目前可使用單機／同機模式。' };
    }
    initPromise = (async () => {
      try {
        const appMod = await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js');
        const authMod = await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js');
        const dbMod = await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js');

        const existingApps = appMod.getApps ? appMod.getApps() : [];
        const app = existingApps.length > 0 ? existingApps[0] : appMod.initializeApp(window.FIREBASE_CONFIG);
        const auth = authMod.getAuth(app);
        const db = dbMod.getDatabase(app);

        try {
          if (auth.currentUser && auth.currentUser.uid) {
            authUid = auth.currentUser.uid;
            authError = '';
          } else {
            const cred = await authMod.signInAnonymously(auth);
            authUid = cred && cred.user ? cred.user.uid : null;
            authError = authUid ? '' : '匿名登入未取得 UID';
          }
        } catch (authErr) {
          console.warn('Anonymous auth failed:', authErr);
          const code = (authErr && authErr.code) || '';
          authError = code.includes('operation-not-allowed') || code.includes('admin-restricted-operation')
            ? '請至 Firebase Console → Authentication → Sign-in method 啟用「匿名（Anonymous）」登入！'
            : ((authErr && authErr.message) || 'Firebase 匿名登入失敗');
        }
        fb = {
          auth, db,
          ref: dbMod.ref, set: dbMod.set, get: dbMod.get, update: dbMod.update,
          onValue: dbMod.onValue, onDisconnect: dbMod.onDisconnect, push: dbMod.push
        };
        return { ok: true, uid: clientId, authUid, authError };
      } catch (err) {
        console.error('Firebase init failed:', err);
        return { ok: false, reason: 'Firebase 連線失敗：' + (err.message || err) };
      } finally {
        initPromise = null;
      }
    })();
    return initPromise;
  }

  function genCode() {
    return String(Math.floor(1000 + Math.random() * 9000));
  }

  async function createRoom(hostName, avatar, settings) {
    if (!fb) throw new Error('Firebase 尚未初始化');
    await leaveRoom(false);
    roomCode = genCode();
    isOnline = true;
    isHost = true;
    const roomRef = fb.ref(fb.db, `rooms/${roomCode}`);
    const payload = {
      meta: {
        code: roomCode,
        hostUid: clientId,
        status: 'lobby',
        createdAt: Date.now(),
        settings: settings || {}
      },
      members: {
        [clientId]: {
          uid: clientId,
          name: (hostName || '').trim() || '房主',
          avatar: avatar || '',
          pawnStyle: localStorage.getItem('monopoly_pawn_style') || 'classic',
          online: true,
          readyState: 'ready',
          joinedAt: Date.now()
        }
      }
    };
    await fb.set(roomRef, payload);
    saveLastOnlineRoom(roomCode, (hostName || '').trim() || '房主');
    pruneStaleRooms().catch(() => {});
    setupPresence();
    listenRoom();
    return roomCode;
  }

  async function joinRoom(code, playerName, avatar) {
    if (!fb) throw new Error('Firebase 尚未初始化');
    const clean = String(code || '').trim();
    if (!clean) throw new Error('請輸入房號');
    await leaveRoom(false);
    const roomRef = fb.ref(fb.db, `rooms/${clean}`);
    const snap = await fb.get(roomRef);
    if (!snap.exists()) throw new Error(`找不到房號 ${clean}`);
    const data = snap.val();
    if (data.meta && data.meta.status === 'ended') {
      throw new Error(`房間 ${clean} 已經結束了，請建立新房間`);
    }

    roomCode = clean;
    isOnline = true;
    isHost = Boolean(data.meta && data.meta.hostUid === clientId);

    const existing = data.members && data.members[clientId];
    const myPawnStyle = localStorage.getItem('monopoly_pawn_style') || (existing && existing.pawnStyle) || 'classic';
    await fb.update(fb.ref(fb.db, `rooms/${roomCode}/members/${clientId}`), {
      uid: clientId,
      name: (playerName || '').trim() || (existing && existing.name) || '旅人',
      avatar: avatar || (existing && existing.avatar) || '',
      pawnStyle: myPawnStyle,
      online: true,
      readyState: (existing && existing.readyState) || 'idle',
      joinedAt: (existing && existing.joinedAt) || Date.now()
    });
    saveLastOnlineRoom(roomCode, (playerName || '').trim() || (existing && existing.name) || '旅人');
    setupPresence();
    listenRoom();
    return data;
  }

  function setupPresence() {
    if (!fb || !roomCode || !clientId) return;
    const myOnlineRef = fb.ref(fb.db, `rooms/${roomCode}/members/${clientId}/online`);
    fb.set(myOnlineRef, true);
    fb.onDisconnect(myOnlineRef).set(false);
  }

  function listenRoom() {
    if (!fb || !roomCode) return;
    if (unsubRoom) { unsubRoom(); unsubRoom = null; }
    if (unsubBarrage) { unsubBarrage(); unsubBarrage = null; }
    if (unsubChat) { unsubChat(); unsubChat = null; }
    if (unsubLiveView) { unsubLiveView(); unsubLiveView = null; }

    const roomRef = fb.ref(fb.db, `rooms/${roomCode}`);
    unsubRoom = fb.onValue(roomRef, (snap) => {
      const data = snap.val();
      if (!data) return;
      const hostUid = data.meta && data.meta.hostUid;
      const members = data.members || {};
      isHost = (hostUid === clientId);

      const hostStale = Boolean(hostUid && members[hostUid] && (members[hostUid].online === false || (members[hostUid].lastSeen && (Date.now() - members[hostUid].lastSeen > 25000))));
      if (hostStale) {
        if (!hostCheckTimer) {
          hostCheckTimer = setTimeout(() => {
            hostCheckTimer = null;
            const onlineUids = Object.keys(members).filter(u => members[u].online).sort();
            if (onlineUids[0] === clientId && roomCode) {
              fb.update(fb.ref(fb.db, `rooms/${roomCode}/meta`), { hostUid: clientId }).catch(() => {});
            }
          }, 5000);
        }
      } else if (hostCheckTimer) {
        clearTimeout(hostCheckTimer);
        hostCheckTimer = null;
      }

      if (onStateCb) onStateCb(data);
    });

    const barRef = fb.ref(fb.db, `rooms/${roomCode}/barrage`);
    unsubBarrage = fb.onValue(barRef, (snap) => {
      const val = snap.val();
      if (!val || !onBarrageCb) return;
      const entries = Object.entries(val);
      const [key, latest] = entries[entries.length - 1];
      if (!latest) return;
      const bid = latest.id || key;
      if (seenBarrageIds.has(bid)) return;
      seenBarrageIds.add(bid);
      if (Date.now() - (latest.ts || 0) < 6000) {
        onBarrageCb(latest);
      }
    });

    const chatRef = fb.ref(fb.db, `rooms/${roomCode}/chat`);
    unsubChat = fb.onValue(chatRef, (snap) => {
      if (!onChatCb) return;
      const val = snap.val();
      if (!val) { onChatCb([]); return; }
      const list = Object.entries(val)
        .map(([k, v]) => ({ ...(v || {}), id: k }))
        .sort((a, b) => (a.ts || 0) - (b.ts || 0))
        .slice(-40);
      onChatCb(list);
    });

    const lvRef = fb.ref(fb.db, `rooms/${roomCode}/liveView`);
    unsubLiveView = fb.onValue(lvRef, (snap) => {
      if (!onLiveViewCb) return;
      onLiveViewCb(snap.exists() ? snap.val() : null);
    });
  }

  // 📡 v14.6.0 線上同步流量大瘦身：靜態地塊陣列與頭像 Base64 抽出存於 staticMeta（僅寫一次），每回合僅推精簡動態狀態（縮小 80%–90% 流量！）
  async function pushGameState(stateObj) {
    if (!fb || !isOnline || !roomCode) return;
    const now = Date.now();
    const tilesArr = Array.isArray(stateObj.tiles) ? stateObj.tiles : [];
    const playersArr = Array.isArray(stateObj.players) ? stateObj.players : [];

    // 1. 提取動態傳送門座標索引（體積僅 ~60 bytes！）
    const portalMap = { _v: 1, rich: [], hell: [], rift: [], hub: [] };
    tilesArr.forEach(t => {
      if (!t) return;
      if (t.realmPortal && t.realmPortal.realm === 'rift') portalMap.rift.push(t.id);
      else if (t.realmPortal && t.realmPortal.realm === 'rich') portalMap.rich.push(t.id);
      else if (t.realmPortal && t.realmPortal.realm === 'hell') portalMap.hell.push(t.id);
      if (t.hubPortal) portalMap.hub.push(t.id);
    });

    // 2. 靜態資料簽章（開局或頭像／地圖變更時才重寫 staticMeta，平時完全不重傳！）
    const avatarsArr = playersArr.map(pl => (pl && pl.avatar) || '');
    const sig = `${roomCode}|${tilesArr.length}|${stateObj.mapTheme || 'classic'}|${avatarsArr.map(a => a.length + ':' + a.slice(-12)).join(',')}`;
    const updates = {
      'meta/status': stateObj.finished ? 'finished' : 'playing',
      updatedAt: now
    };
    if (sig !== lastStaticMetaSig && tilesArr.length > 0) {
      lastStaticMetaSig = sig;
      const staticTiles = tilesArr.map(t => {
        if (!t) return t;
        const c = { ...t };
        delete c.realmPortal; delete c.hubPortal; delete c.primePortal;
        delete c.casinoPortal; delete c.templePortal; delete c.bankPortal;
        delete c.arenaPortal; delete c.workshopPortal;
        return c;
      });
      updates.staticMeta = {
        sig,
        tiles: JSON.parse(JSON.stringify(staticTiles)),
        avatars: avatarsArr
      };
    }

    // 3. 產出超輕量動態 gameState（移除重複 tiles 與大張 avatar Base64）
    const slimState = JSON.parse(JSON.stringify(stateObj));
    delete slimState.tiles;
    slimState._slim = true;
    slimState.portalMap = portalMap;
    if (Array.isArray(slimState.players)) {
      slimState.players.forEach(pl => { if (pl) delete pl.avatar; });
    }
    updates.gameState = slimState;
    await fb.update(fb.ref(fb.db, `rooms/${roomCode}`), updates);
  }

  async function endRoom() {
    if (!fb || !isOnline || !roomCode) return;
    try {
      clearLastOnlineRoom();
      await fb.update(fb.ref(fb.db, `rooms/${roomCode}/meta`), {
        status: 'ended',
        endedAt: Date.now()
      });
    } catch (e) {
      console.warn('endRoom failed:', e);
    }
  }

  async function leaveRoom(markOffline = true) {
    if (hostCheckTimer) { clearTimeout(hostCheckTimer); hostCheckTimer = null; }
    if (unsubRoom) { unsubRoom(); unsubRoom = null; }
    if (unsubBarrage) { unsubBarrage(); unsubBarrage = null; }
    if (unsubChat) { unsubChat(); unsubChat = null; }
    if (unsubLiveView) { unsubLiveView(); unsubLiveView = null; }
    if (markOffline) clearLastOnlineRoom();
    if (markOffline && fb && roomCode && clientId) {
      try {
        await fb.set(fb.ref(fb.db, `rooms/${roomCode}/members/${clientId}/online`), false);
      } catch (e) {}
    }
    seenBarrageIds.clear();
    lastStaticMetaSig = '';
    roomCode = null;
    isOnline = false;
    isHost = false;
  }

  async function submitCryptoVote(voteId, playerId, choice) {
    if (!fb || !isOnline || !roomCode || !voteId) return;
    await fb.set(fb.ref(fb.db, `rooms/${roomCode}/cryptoVotes/${voteId}/${playerId}`), choice);
  }

  async function submitArenaBet(arenaId, playerId, betObj) {
    if (!fb || !isOnline || !roomCode || !arenaId) return;
    await fb.set(fb.ref(fb.db, `rooms/${roomCode}/arenaActions/${arenaId}/bets/${playerId}`), betObj);
  }

  async function submitArenaMove(arenaId, playerId, moveObj) {
    if (!fb || !isOnline || !roomCode || !arenaId) return;
    await fb.set(fb.ref(fb.db, `rooms/${roomCode}/arenaActions/${arenaId}/moves/${playerId}`), moveObj);
  }

  async function submitCourtChoice(courtId, playerId, choice) {
    if (!fb || !isOnline || !roomCode || !courtId) return;
    await fb.set(fb.ref(fb.db, `rooms/${roomCode}/courtActions/${courtId}/${playerId}`), choice);
  }

  async function submitRedPacketPick(rpId, playerId, bagIdx) {
    if (!fb || !isOnline || !roomCode || !rpId) return;
    await fb.set(fb.ref(fb.db, `rooms/${roomCode}/redPacketPicks/${rpId}/${playerId}`), bagIdx);
  }

  async function sendBarrage(sender, text) {
    if (!fb || !isOnline || !roomCode) return;
    const bid = `${clientId}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    seenBarrageIds.add(bid);
    await fb.push(fb.ref(fb.db, `rooms/${roomCode}/barrage`), {
      id: bid, sender, text, ts: Date.now()
    });
  }

  function saveLastOnlineRoom(code, name) {
    try {
      sessionStorage.setItem(LAST_ROOM_KEY, JSON.stringify({ code: String(code || ''), name: String(name || ''), ts: Date.now() }));
    } catch (e) {}
  }

  function getLastOnlineRoom() {
    try {
      const raw = sessionStorage.getItem(LAST_ROOM_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !parsed.code || (Date.now() - (parsed.ts || 0) > 6 * 3600 * 1000)) return null;
      return parsed;
    } catch (e) { return null; }
  }

  function clearLastOnlineRoom() {
    try { sessionStorage.removeItem(LAST_ROOM_KEY); } catch (e) {}
  }

  async function pushLiveView(viewObj) {
    if (!fb || !isOnline || !roomCode) return;
    try {
      await fb.set(fb.ref(fb.db, `rooms/${roomCode}/liveView`), viewObj || null);
    } catch (e) {}
  }

  async function sendChatMessage(sender, text, avatar = '') {
    if (!fb || !isOnline || !roomCode) return;
    const clean = String(text || '').trim().slice(0, 120);
    if (!clean) return;
    await fb.push(fb.ref(fb.db, `rooms/${roomCode}/chat`), {
      uid: clientId,
      sender: String(sender || '玩家').trim().slice(0, 12),
      text: clean,
      avatar: avatar || '',
      ts: Date.now()
    });
  }

  // 🧹 v14.0.0 自動清理超過 24 小時未更新或已結束的廢棄房間（背景非阻塞執行）
  async function pruneStaleRooms() {
    if (!fb) return 0;
    try {
      const snap = await fb.get(fb.ref(fb.db, 'rooms'));
      if (!snap.exists()) return 0;
      const now = Date.now();
      const maxAge = 24 * 3600 * 1000;
      const entries = Object.entries(snap.val() || {});
      let removed = 0;
      for (const [code, r] of entries) {
        if (code === roomCode) continue;
        const lastTs = (r && r.updatedAt) || (r && r.meta && (r.meta.endedAt || r.meta.createdAt)) || 0;
        const endedOld = Boolean(r && r.meta && r.meta.status === 'ended' && (now - lastTs > 2 * 3600 * 1000));
        if (endedOld || (lastTs > 0 && now - lastTs > maxAge)) {
          await fb.set(fb.ref(fb.db, `rooms/${code}`), null).catch(() => {});
          removed++;
          if (removed >= 12) break;
        }
      }
      return removed;
    } catch (e) {
      return 0;
    }
  }

  function getInviteUrl() {
    if (!roomCode) return location.href;
    const url = new URL(location.href);
    url.searchParams.set('room', roomCode);
    return url.toString();
  }

  function getUrlRoomCode() {
    const p = new URLSearchParams(location.search);
    return p.get('room') || '';
  }

  async function updateMyProfile(patch) {
    if (!fb || !isOnline || !roomCode || !clientId) return;
    await fb.update(fb.ref(fb.db, `rooms/${roomCode}/members/${clientId}`), patch);
  }

  async function updateRoomSettings(settingsObj) {
    if (!fb || !isOnline || !roomCode || !isHost) return;
    await fb.update(fb.ref(fb.db, `rooms/${roomCode}/meta`), {
      settings: settingsObj || {}
    });
  }

  async function ensureFirebaseReady() {
    if (fb) return true;
    if (window.isFirebaseConfigured && window.isFirebaseConfigured()) {
      const res = await init();
      return Boolean(res && res.ok && fb);
    }
    return false;
  }

  function formatFirebaseRuleHint(err) {
    const msg = String((err && err.message) || err || '');
    if (msg.toLowerCase().includes('permission_denied') || msg.toLowerCase().includes('permission denied')) {
      return 'Firebase 資料庫安全規則尚未更新（請將 database.rules.json 貼入 Firebase Console → Realtime Database → 規則並按「發布」）';
    }
    return msg || 'Firebase 連線異常';
  }

  async function saveAvatarToLibrary(dataUrl, uploaderName) {
    if (!dataUrl || typeof dataUrl !== 'string') return { ok: false, cloudSaved: false };
    const cleanUploader = (uploaderName || '玩家').trim().slice(0, 10) || '玩家';
    // 1. 本機備份
    try {
      const localList = JSON.parse(localStorage.getItem('monopoly_avatar_lib') || '[]');
      if (!localList.some(x => x.url === dataUrl)) {
        localList.unshift({ url: dataUrl, uploader: cleanUploader, ts: Date.now() });
        localStorage.setItem('monopoly_avatar_lib', JSON.stringify(localList.slice(0, 30)));
      }
    } catch (e) {}
    // 2. 自動初始化並雲端同步至 Firebase 共享頭像庫（綁定 ownerUid，僅限上傳者本人可刪除！）
    const ready = await ensureFirebaseReady();
    if (!ready || !fb) return { ok: true, cloudSaved: false, reason: 'Firebase 尚未連線' };
    if (!authUid) {
      return {
        ok: true,
        cloudSaved: false,
        reason: authError || 'Firebase 匿名登入未啟用（請到 Firebase Console → Authentication → 啟用 Anonymous 匿名登入）'
      };
    }
    try {
      await fb.push(fb.ref(fb.db, 'avatarLibrary'), {
        url: dataUrl,
        uploader: cleanUploader,
        ownerUid: authUid,
        ts: Date.now()
      });
      return { ok: true, cloudSaved: true };
    } catch (e) {
      console.warn('saveAvatarToLibrary failed:', e);
      return { ok: true, cloudSaved: false, reason: formatFirebaseRuleHint(e) };
    }
  }

  async function deleteAvatarFromLibrary(key, url) {
    // 1. 若為雲端頭像，嚴格透過 Firebase 驗證 ownerUid === auth.uid 刪除
    if (key) {
      await ensureFirebaseReady();
      if (!fb || !authUid) {
        return { ok: false, cloudDeleted: false, reason: authError || '未登入無法刪除雲端頭像' };
      }
      try {
        await fb.set(fb.ref(fb.db, `avatarLibrary/${key}`), null);
      } catch (e) {
        console.warn('deleteAvatarFromLibrary failed:', e);
        return { ok: false, cloudDeleted: false, reason: '僅限原上傳者本人可刪除此雲端頭像！' };
      }
    }
    // 2. 移除本機備份
    try {
      const localList = JSON.parse(localStorage.getItem('monopoly_avatar_lib') || '[]');
      const filtered = localList.filter(x => x && x.url !== url);
      localStorage.setItem('monopoly_avatar_lib', JSON.stringify(filtered));
    } catch (e) {}
    return { ok: true, cloudDeleted: Boolean(key) };
  }

  function mergeCloudAndLocalAvatars(cloudEntries) {
    const merged = [];
    const seen = new Set();
    (cloudEntries || []).forEach(item => {
      if (!item || !item.url || seen.has(item.url)) return;
      seen.add(item.url);
      merged.push({ ...item, inCloud: true, localOnly: false });
    });
    let localOnlyCount = 0;
    try {
      const localList = JSON.parse(localStorage.getItem('monopoly_avatar_lib') || '[]');
      localList.forEach(item => {
        if (!item || !item.url || seen.has(item.url)) return;
        seen.add(item.url);
        localOnlyCount++;
        merged.push({ ...item, inCloud: false, localOnly: true });
      });
    } catch (e) {}
    return { items: merged.slice(0, 48), localOnlyCount };
  }

  async function fetchAvatarLibraryDetailed() {
    let cloudOk = false;
    let cloudError = '';
    let cloudEntries = [];
    const ready = await ensureFirebaseReady();
    if (ready && fb) {
      try {
        const snap = await fb.get(fb.ref(fb.db, 'avatarLibrary'));
        cloudOk = true;
        if (snap.exists()) {
          cloudEntries = Object.entries(snap.val() || {})
            .map(([k, v]) => ({ ...(v || {}), key: k }))
            .sort((a, b) => (b.ts || 0) - (a.ts || 0));
        }
      } catch (e) {
        console.warn('fetchAvatarLibraryDetailed failed:', e);
        cloudError = formatFirebaseRuleHint(e);
      }
    } else {
      cloudError = 'Firebase 尚未連線';
    }
    const { items, localOnlyCount } = mergeCloudAndLocalAvatars(cloudEntries);
    return { items, cloudOk, cloudError, cloudCount: cloudEntries.length, localOnlyCount };
  }

  async function fetchAvatarLibrary() {
    const res = await fetchAvatarLibraryDetailed();
    return res.items;
  }

  async function syncLocalAvatarsToCloud(defaultUploader) {
    const res = await fetchAvatarLibraryDetailed();
    if (!res.cloudOk || !fb) {
      return { uploaded: 0, reason: res.cloudError || 'Firebase 尚未連線' };
    }
    if (!authUid) {
      return { uploaded: 0, reason: authError || '請先至 Firebase Console → Authentication 啟用「匿名（Anonymous）」登入' };
    }
    const localItems = res.items.filter(x => x.localOnly && x.url);
    let uploaded = 0;
    for (const item of localItems) {
      try {
        await fb.push(fb.ref(fb.db, 'avatarLibrary'), {
          url: item.url,
          uploader: (item.uploader || defaultUploader || '玩家').slice(0, 10),
          ownerUid: authUid,
          ts: item.ts || Date.now()
        });
        uploaded++;
      } catch (e) {
        return { uploaded, reason: formatFirebaseRuleHint(e) };
      }
    }
    return { uploaded, reason: '' };
  }

  function subscribeAvatarLibrary(onUpdate) {
    if (!fb || typeof onUpdate !== 'function') return null;
    const libRef = fb.ref(fb.db, 'avatarLibrary');
    return fb.onValue(libRef, (snap) => {
      const cloudEntries = snap.exists()
        ? Object.entries(snap.val() || {})
            .map(([k, v]) => ({ ...(v || {}), key: k }))
            .sort((a, b) => (b.ts || 0) - (a.ts || 0))
        : [];
      const { items, localOnlyCount } = mergeCloudAndLocalAvatars(cloudEntries);
      onUpdate({ items, cloudOk: true, cloudError: '', cloudCount: cloudEntries.length, localOnlyCount });
    }, (err) => {
      const { items, localOnlyCount } = mergeCloudAndLocalAvatars([]);
      onUpdate({ items, cloudOk: false, cloudError: formatFirebaseRuleHint(err), cloudCount: 0, localOnlyCount });
    });
  }

  let heartbeatTimer = null;

  function startPresenceHeartbeat() {
    if (heartbeatTimer) clearInterval(heartbeatTimer);
    const beat = () => {
      if (!fb || !isOnline || !roomCode || !clientId) return;
      fb.update(fb.ref(fb.db, `rooms/${roomCode}/members/${clientId}`), {
        lastSeen: Date.now()
      }).catch(() => {});
    };
    beat();
    heartbeatTimer = setInterval(beat, 5000);
  }

  function stopPresenceHeartbeat() {
    if (heartbeatTimer) { clearInterval(heartbeatTimer); heartbeatTimer = null; }
  }

  async function kickMember(targetUid) {
    if (!fb || !isOnline || !roomCode || !isHost || !targetUid || targetUid === clientId) return;
    await fb.set(fb.ref(fb.db, `rooms/${roomCode}/members/${targetUid}`), null);
  }

  async function updateMyName(newName) {
    const clean = String(newName || '').trim() || '旅人';
    return updateMyProfile({ name: clean });
  }

  async function updateMyAvatar(avatarDataUrl) {
    return updateMyProfile({ avatar: avatarDataUrl || '' });
  }

  async function updateMyPawnStyle(pawnStyle) {
    return updateMyProfile({ pawnStyle: pawnStyle || 'classic' });
  }

  async function updateMyReadyState(readyState) {
    return updateMyProfile({ readyState: readyState || 'idle' });
  }

  async function addRoomBot(botObj) {
    if (!fb || !isOnline || !roomCode || !isHost) return;
    const botId = botObj.uid || ('ai_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 5));
    await fb.set(fb.ref(fb.db, `rooms/${roomCode}/bots/${botId}`), {
      uid: botId,
      name: botObj.name || 'AI大亨',
      avatar: botObj.avatar || '',
      isAI: true,
      joinedAt: Date.now()
    });
  }

  async function removeRoomBot(botId) {
    if (!fb || !isOnline || !roomCode || !isHost || !botId) return;
    await fb.set(fb.ref(fb.db, `rooms/${roomCode}/bots/${botId}`), null);
  }

  return {
    init, createRoom, joinRoom, updateMyProfile, updateMyName, updateMyAvatar, updateMyPawnStyle, updateMyReadyState,
    addRoomBot, removeRoomBot, kickMember, updateRoomSettings, saveAvatarToLibrary, fetchAvatarLibrary, fetchAvatarLibraryDetailed, syncLocalAvatarsToCloud, subscribeAvatarLibrary, deleteAvatarFromLibrary, pushGameState, endRoom, leaveRoom, sendBarrage, submitCryptoVote, submitArenaBet, submitArenaMove, submitCourtChoice, submitRedPacketPick,
    getInviteUrl, getUrlRoomCode,
    onRoomUpdate(cb) { onStateCb = cb; },
    onBarrage(cb) { onBarrageCb = cb; },
    onChatMessage(cb) { onChatCb = cb; },
    onLiveView(cb) { onLiveViewCb = cb; },
    pushLiveView, sendChatMessage, getLastOnlineRoom, clearLastOnlineRoom, pruneStaleRooms,
    isOnline() { return isOnline; },
    isHost() { return isHost; },
    getUid() { return clientId; },
    getAuthUid() { return authUid; },
    getAuthError() { return authError; },
    getRoomCode() { return roomCode; }
  };
})();
