/**
 * =========================================================
 * Firebase Realtime Database 連線同步模組
 * 支援：匿名登入、建立/加入房間、?room= 邀請連結、
 *       onDisconnect 斷線偵測、10 秒自動託管、房主自動移交
 * =========================================================
 */
window.Network = (function () {
  let fb = null; // { auth, db, ref, set, get, update, onValue, onDisconnect, push }
  let myUid = null;
  let roomCode = null;
  let isOnline = false;
  let isHost = false;
  let unsubRoom = null;
  let unsubBarrage = null;
  let hostCheckTimer = null;
  let onStateCb = null;
  let onBarrageCb = null;
  let lastPushAt = 0;

  async function init() {
    if (!window.isFirebaseConfigured()) {
      return { ok: false, reason: '尚未填入 js/config.js 的 Firebase 金鑰，目前可使用單機／同機模式。' };
    }
    try {
      const appMod = await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js');
      const authMod = await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js');
      const dbMod = await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js');

      const app = appMod.initializeApp(window.FIREBASE_CONFIG);
      const auth = authMod.getAuth(app);
      const db = dbMod.getDatabase(app);

      const cred = await authMod.signInAnonymously(auth);
      myUid = cred.user.uid;
      fb = {
        auth, db,
        ref: dbMod.ref, set: dbMod.set, get: dbMod.get, update: dbMod.update,
        onValue: dbMod.onValue, onDisconnect: dbMod.onDisconnect, push: dbMod.push
      };
      return { ok: true, uid: myUid };
    } catch (err) {
      console.error('Firebase init failed:', err);
      return { ok: false, reason: 'Firebase 連線失敗：' + (err.message || err) };
    }
  }

  function genCode() {
    return String(Math.floor(1000 + Math.random() * 9000));
  }

  async function createRoom(hostName, avatar, settings) {
    if (!fb) throw new Error('Firebase 尚未初始化');
    roomCode = genCode();
    isOnline = true;
    isHost = true;
    const roomRef = fb.ref(fb.db, `rooms/${roomCode}`);
    const payload = {
      meta: {
        code: roomCode,
        hostUid: myUid,
        status: 'lobby',
        createdAt: Date.now(),
        settings
      },
      members: {
        [myUid]: {
          uid: myUid,
          name: hostName || '房主',
          avatar: avatar || '',
          online: true,
          joinedAt: Date.now()
        }
      }
    };
    await fb.set(roomRef, payload);
    setupPresence();
    listenRoom();
    return roomCode;
  }

  async function joinRoom(code, playerName, avatar) {
    if (!fb) throw new Error('Firebase 尚未初始化');
    const clean = String(code || '').trim();
    const roomRef = fb.ref(fb.db, `rooms/${clean}`);
    const snap = await fb.get(roomRef);
    if (!snap.exists()) throw new Error(`找不到房號 ${clean}`);
    roomCode = clean;
    isOnline = true;
    const data = snap.val();
    isHost = data.meta && data.meta.hostUid === myUid;

    await fb.update(fb.ref(fb.db, `rooms/${roomCode}/members/${myUid}`), {
      uid: myUid,
      name: playerName || '旅人',
      avatar: avatar || '',
      online: true,
      joinedAt: Date.now()
    });
    setupPresence();
    listenRoom();
    return data;
  }

  function setupPresence() {
    if (!fb || !roomCode || !myUid) return;
    const myOnlineRef = fb.ref(fb.db, `rooms/${roomCode}/members/${myUid}/online`);
    fb.set(myOnlineRef, true);
    fb.onDisconnect(myOnlineRef).set(false);
  }

  function listenRoom() {
    if (!fb || !roomCode) return;
    if (unsubRoom) unsubRoom();
    if (unsubBarrage) unsubBarrage();

    const roomRef = fb.ref(fb.db, `rooms/${roomCode}`);
    unsubRoom = fb.onValue(roomRef, (snap) => {
      const data = snap.val();
      if (!data) return;
      // 房主自動移交偵測
      const hostUid = data.meta && data.meta.hostUid;
      const members = data.members || {};
      isHost = (hostUid === myUid);

      if (hostUid && members[hostUid] && members[hostUid].online === false) {
        if (!hostCheckTimer) {
          hostCheckTimer = setTimeout(() => {
            hostCheckTimer = null;
            const onlineUids = Object.keys(members).filter(u => members[u].online).sort();
            if (onlineUids[0] === myUid) {
              fb.update(fb.ref(fb.db, `rooms/${roomCode}/meta`), { hostUid: myUid });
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
      const list = Object.values(val);
      const latest = list[list.length - 1];
      if (latest && Date.now() - latest.ts < 5000) {
        onBarrageCb(latest);
      }
    });
  }

  async function pushGameState(stateObj) {
    if (!fb || !isOnline || !roomCode) return;
    const now = Date.now();
    lastPushAt = now;
    await fb.update(fb.ref(fb.db, `rooms/${roomCode}`), {
      'meta/status': stateObj.finished ? 'finished' : 'playing',
      gameState: JSON.parse(JSON.stringify(stateObj)),
      updatedAt: now
    });
  }

  async function sendBarrage(sender, text) {
    if (!fb || !isOnline || !roomCode) return;
    await fb.push(fb.ref(fb.db, `rooms/${roomCode}/barrage`), {
      sender, text, ts: Date.now()
    });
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

  async function updateMyName(newName) {
    if (!fb || !isOnline || !roomCode || !myUid) return;
    const clean = String(newName || '').trim() || '旅人';
    await fb.update(fb.ref(fb.db, `rooms/${roomCode}/members/${myUid}`), {
      name: clean
    });
  }

  return {
    init, createRoom, joinRoom, updateMyName, pushGameState, sendBarrage,
    getInviteUrl, getUrlRoomCode,
    onRoomUpdate(cb) { onStateCb = cb; },
    onBarrage(cb) { onBarrageCb = cb; },
    isOnline() { return isOnline; },
    isHost() { return isHost; },
    getUid() { return myUid; },
    getRoomCode() { return roomCode; }
  };
})();
