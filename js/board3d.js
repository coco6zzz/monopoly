/**
 * =========================================================
 * Three.js 3D 立體城鎮引擎（32/40 格彈性棋盤 + 360° 軌道鏡頭）
 * 包含：512x512 大字土地、Lv.1–5 漸進式豪宅、中央發財樹、
 *       聚富第豪門莊園、精準校準 3D 雙骰、扁麵包/柑橘/垃圾桶演出
 * =========================================================
 */
window.Board3D = (function () {
  let scene, camera, renderer, raycaster;
  let boardGroup, fxGroup = null, diceGroup = null, tileMeshes = [], houseMeshes = {}, landmarkMeshes = {}, ownerFlagMeshes = {}, breadMeshes = {}, poopMeshes = {}, bananaMeshes = {}, roadblockMeshes = {}, landmineMeshes = {}, deityMeshes = {};
  let playerMeshes = {};
  let treeGroup, treeCoins = [], mansionGroup, vaultCounterSprite, jailhouseGroup, jailSirenRed, jailSirenBlue, officeGroup;
  let treeVaultSprite = null, treasureBowlState = null, currentVaultTier = 1;
  let primeOwnerGroup = null, lastPrimeOwnerSig = '';
  let eventDeckGroup = null, itemDeckGroup = null;
  let podiumGroup = null, victoryCelebrators = [], victoryTimer = null;
  let dice1, dice2, dice3, neonDice, focusFrame;
  let mapTiles = [];
  let sideCount = 9;
  let mainRingCount = 32;
  let ringRadius = 13.4;
  let arenaCenterPos = { x: 28, z: 28 };
  let islandCenters = {};
  let islandLordActorGroup = null, islandLordWaitSign = null, islandLordVisible = false, lordArrivalGen = 0, boardBuildGen = 0;
  // ⚡ v14.6.0 共用靜態材質快取池（完全不降畫質，降低手機 WebGL 繪製狀態切換與發熱；棋子與瞬態特效仍保持獨立實例！）
  const sharedMatCache = new Map();
  function getSharedStdMat(opts = {}) {
    const key = `std|${opts.color ?? ''}|${opts.roughness ?? 0.5}|${opts.metalness ?? 0}|${opts.emissive ?? ''}|${opts.emissiveIntensity ?? 1}|${opts.transparent ? 1 : 0}|${opts.opacity ?? 1}|${opts.side ?? 0}`;
    if (sharedMatCache.has(key)) return sharedMatCache.get(key);
    const m = new THREE.MeshStandardMaterial(opts);
    sharedMatCache.set(key, m);
    return m;
  }
  function getSharedBasicMat(opts = {}) {
    const key = `bas|${opts.color ?? ''}|${opts.transparent ? 1 : 0}|${opts.opacity ?? 1}|${opts.side ?? 0}`;
    if (sharedMatCache.has(key)) return sharedMatCache.get(key);
    const m = new THREE.MeshBasicMaterial(opts);
    sharedMatCache.set(key, m);
    return m;
  }
  let tileSize = 3.0;
  let viewerPlayerId = 0;
  let myRadarRing = null;
  let darkMode = false;
  let powerSave = false;
  function isTouchMobile() {
    return (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) ||
      /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '') ||
      Math.min(window.innerWidth, window.innerHeight) <= 640;
  }
  let qualityMode = localStorage.getItem('monopoly_gfx_mode') || (isTouchMobile() ? 'balanced' : 'high');
  if (!['eco', 'balanced', 'high'].includes(qualityMode)) qualityMode = isTouchMobile() ? 'balanced' : 'high';
  powerSave = (qualityMode === 'eco');
  let brightnessLevel = localStorage.getItem('monopoly_brightness') || 'bright';
  let ambLightRef = null, dirLightRef = null;
  if (!['soft', 'bright', 'vivid'].includes(brightnessLevel)) brightnessLevel = 'bright';
  let lastRenderTime = 0;
  let pageHidden = document.hidden;
  document.addEventListener('visibilitychange', () => {
    pageHidden = document.hidden;
    if (!pageHidden) lastTime = performance.now();
  });
  let animSpeedMul = 1.25; // 1.25 = 舒適慢速清晰, 1.6 = 超慢清晰, 0.75 = 快速
  let onTileClickCb = null;

  // 360° 球面軌道攝影機參數
  let camAzimuth = 0; // 弧度
  let camPolar = 0.88; // 俯仰角
  let camDist = 26;
  let camTarget = new THREE.Vector3(0, 0, 0);
  let targetGoal = new THREE.Vector3(0, 0, 0);
  let camGoals = null;
  let camPanSens = Math.max(0.4, Math.min(2.2, parseFloat(localStorage.getItem('monopoly_cam_pan_sens') || '1.0') || 1.0));
  let camRotSens = Math.max(0.5, Math.min(2.0, parseFloat(localStorage.getItem('monopoly_cam_rot_sens') || '1.0') || 1.0));
  let joyInputX = 0, joyInputY = 0;
  let joyVelX = 0, joyVelZ = 0;
  let lowPitch = false;
  let cameraMode = 'fixed'; // 'fixed' (鎖定繞轉/跟隨) | 'free' (自由滑動平移)
  let userControllingCam = false;
  let userCameraHoldUntil = 0;
  let followingPlayerId = null;
  let followActiveTurn = false;
  let autoFollowEnabled = false;
  let activeTurnPlayerId = null;
  let realmPortalGates = [];
  let bridgePulses = []; // 使用者手動拖曳/縮放後 8 秒內不被他人移動強行帶離視角
  let angelGuardian = null;
  let demonGuardian = null;

  // 動畫佇列
  let particles = [];
  let runningAnimations = [];
  let clouds = [];
  let portalRings = [];
  let lampLights = [];
  let activeTurnRing = null;
  let treeAuraParticles = [];
  let landmarkAnimItems = [];
  let oceanMesh = null, miniTrain = null, trainAngle = 0, billboardSprite = null, currentMapTheme = 'classic';
  let animClock = 0;
  let tileRefreshCache = {};
  let houseStateCache = {};
  let lastBillboardText = '';
  let lastVaultText = '';
  let sharedParticleGeo = null;
  let oceanTex = null, foamRing = null, starField = null;
  let weatherType = 'clear', weatherGroup = null, weatherParticles = [], lightningCooldown = 0;
  let camShakeTime = 0, camShakeIntensity = 0;
  let previewArcGroup = null;
  let active2DFxCount = 0;
  let mansionGoldEmblem = null;
  let angelSunHalo = null, hellEmbers = [], mansionGoldSparks = [], hellLavaLight = null;

  function init(canvasEl, onTileClick) {
    onTileClickCb = onTileClick;
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf6efe0);

    camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 460);
    const mobileInit = isTouchMobile();
    renderer = new THREE.WebGLRenderer({
      canvas: canvasEl,
      antialias: !mobileInit,
      alpha: false,
      powerPreference: mobileInit ? 'low-power' : 'high-performance'
    });
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.type = THREE.BasicShadowMap;
    applyQualitySettings();

    raycaster = new THREE.Raycaster();

    // 還原鮮豔飽滿的經典雙光源配置（絕不過曝發白、不褪色！）
    const amb = new THREE.AmbientLight(0xfff8eb, 0.78);
    scene.add(amb);
    ambLightRef = amb;
    const dir = new THREE.DirectionalLight(0xfff3dc, 0.88);
    dir.position.set(16, 28, 14);
    dir.castShadow = (qualityMode === 'high');
    dir.shadow.mapSize.width = 512;
    dir.shadow.mapSize.height = 512;
    scene.add(dir);
    dirLightRef = dir;
    applyBrightnessSettings();

    boardGroup = new THREE.Group();
    scene.add(boardGroup);
    fxGroup = new THREE.Group();
    scene.add(fxGroup);
    diceGroup = new THREE.Group();
    scene.add(diceGroup);

    buildDice();
    setupControls(canvasEl);

    function handleViewportResize() {
      const w = (window.visualViewport && window.visualViewport.width) || window.innerWidth;
      const h = (window.visualViewport && window.visualViewport.height) || window.innerHeight;
      if (!w || !h) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      canvasEl.style.width = w + 'px';
      canvasEl.style.height = h + 'px';
      if (mapTiles.length > 0 && cameraMode === 'fixed') {
        camDist = computeFitDist();
        camPolar = getDefaultPolar();
      }
    }
    const delayedResize = () => {
      handleViewportResize();
      setTimeout(handleViewportResize, 120);
      setTimeout(handleViewportResize, 350);
    };
    window.addEventListener('resize', delayedResize);
    window.addEventListener('orientationchange', delayedResize);
    document.addEventListener('fullscreenchange', delayedResize);
    document.addEventListener('webkitfullscreenchange', delayedResize);
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', handleViewportResize);
    }

    animate();
  }

  function isPortraitMobile() {
    return window.innerWidth < window.innerHeight && window.innerWidth <= 768;
  }

  function getDefaultPolar() {
    return isPortraitMobile() ? 0.68 : 0.86;
  }

  // 判斷是否允許自動跟隨角色（只要玩家正在拖曳、剛手動拖曳過 8 秒內、或處於自由視角，絕不強制帶離！）
  function shouldAutoFollow() {
    if (cameraMode === 'free') return false;
    if (userControllingCam) return false;
    if (Date.now() < userCameraHoldUntil) return false;
    return true;
  }

  // 依螢幕寬高比精算完整顯示整張棋盤＋後方地標模型的最佳距離（解決手機直立裁切）
  function computeFitDist() {
    const aspect = Math.max(0.35, window.innerWidth / Math.max(1, window.innerHeight));
    const vFov = (camera ? camera.fov : 45) * Math.PI / 180;
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);
    // 橫向涵蓋外環左右巨型天堂與地獄聖殿，縱向涵蓋完整星環與聚富第！
    const halfSpanX = ringRadius + 36.5;
    const halfSpanZ = ringRadius + 42.5;
    const distH = (halfSpanX / Math.tan(hFov / 2)) * (aspect < 0.75 ? 1.08 : 1.04);
    const distV = (halfSpanZ / Math.tan(vFov / 2)) * (aspect < 0.75 ? 1.22 : 1.06);
    return Math.max(36, Math.min(185, Math.max(distH, distV)));
  }

  function setTheme(isDark) {
    darkMode = Boolean(isDark);
    if (!scene) return;
    scene.background = new THREE.Color(darkMode ? 0x0b152b : 0xf6efe0);
  }

  function setAnimSpeed(mul) { animSpeedMul = Math.max(0.5, Math.min(2.0, Number(mul) || 1.0)); }
  function getAnimSpeed() { return animSpeedMul; }

  function applyQualitySettings() {
    powerSave = (qualityMode === 'eco');
    if (!renderer) return;
    const dpr = window.devicePixelRatio || 1;
    if (qualityMode === 'eco') {
      renderer.setPixelRatio(Math.min(dpr, 1.0));
      renderer.shadowMap.enabled = false;
    } else if (qualityMode === 'balanced') {
      renderer.setPixelRatio(Math.min(dpr, 1.25));
      renderer.shadowMap.enabled = false; // 手機端關閉耗電即時陰影，改靠半球天光維持柔和立體感
    } else {
      renderer.setPixelRatio(Math.min(dpr, 1.75));
      renderer.shadowMap.enabled = true;
    }
    if (dirLightRef) dirLightRef.castShadow = (qualityMode === 'high');
  }

  function setQualityMode(mode) {
    if (!['eco', 'balanced', 'high'].includes(mode)) return;
    qualityMode = mode;
    localStorage.setItem('monopoly_gfx_mode', mode);
    applyQualitySettings();
  }

  function getQualityMode() {
    return qualityMode;
  }

  function applyBrightnessSettings() {
    if (!ambLightRef || !dirLightRef) return;
    if (brightnessLevel === 'soft') {
      ambLightRef.intensity = 0.68;
      dirLightRef.intensity = 0.76;
    } else if (brightnessLevel === 'vivid') {
      ambLightRef.intensity = 0.90;
      dirLightRef.intensity = 1.02;
    } else {
      ambLightRef.intensity = 0.78;
      dirLightRef.intensity = 0.88;
    }
  }

  function setBrightness(level) {
    if (!['soft', 'bright', 'vivid'].includes(level)) return;
    brightnessLevel = level;
    localStorage.setItem('monopoly_brightness', level);
    applyBrightnessSettings();
  }

  function getBrightness() {
    return brightnessLevel;
  }

  function setPowerSave(enabled) {
    setQualityMode(enabled ? 'eco' : (isTouchMobile() ? 'balanced' : 'high'));
  }

  // 換局重建棋盤時安全釋放舊 GPU 幾何與材質，避免長時間遊玩顯存累積卡頓
  function clearBoardGroupSafely() {
    if (!boardGroup) return;
    boardGroup.traverse((child) => {
      if (child.geometry && child.geometry !== sharedParticleGeo) {
        try { child.geometry.dispose(); } catch (_) {}
      }
      if (child.material) {
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        mats.forEach(m => {
          if (!m) return;
          if (m.map && m.map !== oceanTex) { try { m.map.dispose(); } catch (_) {} }
          try { m.dispose(); } catch (_) {}
        });
      }
    });
    while (boardGroup.children.length) boardGroup.remove(boardGroup.children[0]);
    treeVaultSprite = null;
    treasureBowlState = null;
    currentVaultTier = 1;
    primeOwnerGroup = null;
    lastPrimeOwnerSig = '';
    sharedMatCache.forEach(m => { try { m.dispose(); } catch (_) {} });
    sharedMatCache.clear();
    if (fxGroup) {
      while (fxGroup.children.length) fxGroup.remove(fxGroup.children[0]);
    }
  }

  // 計算格號的 3D 座標（優先使用非四方格星環岔路地圖的精準 x/z 座標）
  function getTileCoords(index) {
    const t = mapTiles[index];
    if (t && typeof t.x === 'number' && typeof t.z === 'number') {
      return new THREE.Vector3(t.x, t.isBranch ? 0.25 : 0, t.z);
    }
    const perSide = sideCount - 1;
    const half = (perSide * tileSize) / 2;
    let x = 0, z = 0;
    if (index <= perSide) { x = half - index * tileSize; z = half; }
    else if (index <= perSide * 2) { x = -half; z = half - (index - perSide) * tileSize; }
    else if (index <= perSide * 3) { x = -half + (index - perSide * 2) * tileSize; z = -half; }
    else { x = half; z = -half + (index - perSide * 3) * tileSize; }
    return new THREE.Vector3(x, 0, z);
  }

  // 512x512 清新高對比大字地塊貼圖（溫潤象牙底＋深墨藍粗體字，完全不用白字，遠近都超清晰！）
  function makeTileTexture(tile, ownerColor, customImg, ownerName = '', level = 0) {
    const useLowResTex = (isTouchMobile() && qualityMode !== 'high') || qualityMode === 'eco';
    const texDim = useLowResTex ? 256 : 512;
    const c = document.createElement('canvas');
    c.width = texDim; c.height = texDim;
    const ctx = c.getContext('2d');
    if (useLowResTex) ctx.scale(0.5, 0.5);
    const bandColor = GAME_DATA.GROUP_COLORS[tile.group] || '#f39c12';

    // 1. 清新柔和象牙漸層底色
    const bgGrad = ctx.createLinearGradient(0, 0, 0, 512);
    bgGrad.addColorStop(0, '#fffef9');
    bgGrad.addColorStop(1, '#f3ebd8');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 512, 512);

    if (customImg && customImg.complete) {
      ctx.drawImage(customImg, 0, 0, 512, 512);
      ctx.fillStyle = 'rgba(255,255,255,0.32)';
      ctx.fillRect(0, 0, 512, 512);
    }

    // 2. v8.3.1 超清晰色帶視覺：主圈地產＋事件格(紫紅)＋道具補給格(青綠)全面套用 84px 高辨識色帶＋側邊導軌＋名稱徽章！
    const isPropTile = (tile.type === 'prop');
    const isEventTile = (tile.type === 'event');
    const isSupplyTile = (tile.type === 'supply');
    const isGoTile = (tile.type === 'go');
    const hasRichBand = isPropTile || isEventTile || isSupplyTile || isGoTile;
    const effBandColor = isGoTile ? '#b91c1c' : (isEventTile ? '#9333ea' : (isSupplyTile ? '#0891b2' : bandColor));
    if (hasRichBand) {
      ctx.save();
      ctx.globalAlpha = isGoTile ? 0.22 : (isPropTile ? 0.13 : 0.16);
      ctx.fillStyle = isGoTile ? '#facc15' : effBandColor;
      ctx.fillRect(0, 84, 512, 428);
      ctx.restore();
      ctx.fillStyle = effBandColor;
      ctx.fillRect(0, 0, 512, 84);
      ctx.fillStyle = isGoTile ? '#f59e0b' : effBandColor;
      ctx.fillRect(0, 84, isGoTile ? 24 : 18, 428);
      ctx.fillRect(isGoTile ? 488 : 494, 84, isGoTile ? 24 : 18, 428);
      if (isGoTile) {
        ctx.fillStyle = '#facc15';
        ctx.fillRect(0, 80, 512, 10);
        ctx.fillRect(0, 492, 512, 20);
      }
      const grpName = isGoTile
        ? '🏁 START・發薪起點'
        : (isEventTile
          ? '🎴 命運事件格'
          : (isSupplyTile ? '🛍️ 道具商店' : ((GAME_DATA.GROUP_NAMES && GAME_DATA.GROUP_NAMES[tile.group]) ? GAME_DATA.GROUP_NAMES[tile.group] : (tile.group || '地產'))));
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 34px "Noto Sans TC", "Microsoft JhengHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.strokeStyle = 'rgba(0,0,0,0.45)';
      ctx.lineWidth = 5;
      ctx.strokeText(grpName, 256, 44);
      ctx.fillText(grpName, 256, 44);
    } else {
      ctx.fillStyle = effBandColor;
      ctx.fillRect(0, 0, 512, 46);
    }

    // 3. 標題區：明亮純白圓角卡片＋深墨藍粗體字
    const cardY = hasRichBand ? 94 : 56;
    const cardH = hasRichBand ? 148 : 168;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(24, cardY, 464, cardH, 20);
    ctx.fill();
    ctx.lineWidth = 7;
    ctx.strokeStyle = effBandColor;
    ctx.stroke();

    // 4. 外框（地主買下時顯示超粗代表色外框＋清楚的深字地主條）
    ctx.lineWidth = ownerColor ? 32 : 12;
    ctx.strokeStyle = ownerColor || (tile.realm === 'rich' ? '#e6a800' : (tile.realm === 'hell' ? '#d63031' : '#c99b42'));
    ctx.strokeRect(10, 10, 492, 492);

    // 5. 地名超大深墨藍粗體字 (#101b33)
    ctx.fillStyle = '#101b33';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const name = tile.name || '';
    if (name.length > 5) {
      const mid = Math.ceil(name.length / 2);
      const l1 = name.slice(0, mid);
      const l2 = name.slice(mid);
      const maxLineLen = Math.max(l1.length, l2.length);
      const fs = maxLineLen >= 7 ? 52 : (maxLineLen >= 5 ? 62 : 74);
      ctx.font = `900 ${fs}px "Noto Sans TC", "Microsoft JhengHei", sans-serif`;
      ctx.fillText(l1, 256, hasRichBand ? 136 : 106, 424);
      ctx.fillText(l2, 256, hasRichBand ? 202 : 178, 424);
    } else {
      const fs = name.length <= 3 ? 88 : 76;
      ctx.font = `900 ${fs}px "Noto Sans TC", "Microsoft JhengHei", sans-serif`;
      ctx.fillText(name, 256, 140, 424);
    }

    // 若有地主，印上高對比亮底深字地主條
    if (ownerColor && ownerName) {
      ctx.fillStyle = '#fff5cc';
      ctx.fillRect(28, 228, 456, 48);
      ctx.strokeStyle = ownerColor;
      ctx.lineWidth = 6;
      ctx.strokeRect(28, 228, 456, 48);
      ctx.fillStyle = '#101b33';
      ctx.font = '900 32px "Noto Sans TC", sans-serif';
      const lvTxt = level > 0 ? `・Lv.${level}` : '';
      ctx.fillText(`🚩 ${ownerName}${lvTxt}`, 256, 253);
    }

    // 6. 中央超大圖示
    if (!customImg) {
      const iconY = ownerColor && ownerName ? 334 : 316;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(256, iconY, 64, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.strokeStyle = bandColor;
      ctx.stroke();
      ctx.font = '96px serif';
      ctx.fillText(tile.icon || '🏠', 256, iconY + 6);
    }

    // 7. 底部清新暖金底＋深墨色粗體價格膠囊（不用白字！）
    const tierObj = tile.tier && GAME_DATA.PROPERTY_TIERS ? GAME_DATA.PROPERTY_TIERS[tile.tier] : null;
    const pillBg = tierObj && tierObj.id === 'legendary'
      ? '#ffd966'
      : (tierObj && tierObj.id === 'premium' ? '#d9d2ff' : '#e6f2ff');
    ctx.fillStyle = pillBg;
    ctx.beginPath();
    ctx.roundRect(28, 404, 456, 84, 22);
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#1d2d50';
    ctx.stroke();

    ctx.fillStyle = '#101b33';
    ctx.font = '900 48px "Noto Sans TC", sans-serif';
    const tierPrefix = tierObj ? `[${tierObj.short}] ` : '';
    const label = tile.price > 0
      ? `${tierPrefix}${tile.price.toLocaleString()} 翊幣`
      : (tile.type === 'vault' ? '✨ 超級獎池' : (tile.type === 'go' ? '💰 起點發薪' : (tile.type === 'jail' ? '⛓️ 小黑屋' : '⚡ 特殊格')));
    ctx.fillText(label, 256, 448, 420);

    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = renderer ? Math.min(8, renderer.capabilities.getMaxAnisotropy()) : 4;
    return tex;
  }

  // 中庭深翠鎏金公園羅盤貼圖（徹底修復過曝，字體清晰立體！）
  function makeCenterBoardTexture(theme) {
    const c = document.createElement('canvas');
    c.width = 1024; c.height = 1024;
    const ctx = c.getContext('2d');

    const pal = theme === 'nangong'
      ? { c0: '#24142b', c1: '#160d1f', c2: '#0e0814', line: 'rgba(255, 118, 168, 0.35)', text: '#ffd766' }
      : (theme === 'tropical'
        ? { c0: '#1b4d3e', c1: '#143b30', c2: '#0d2922', line: 'rgba(85, 239, 196, 0.32)', text: '#ffeaa7' }
        : { c0: '#1c2b48', c1: '#142038', c2: '#0d1629', line: 'rgba(247, 201, 87, 0.32)', text: '#ffe07d' });

    const grad = ctx.createRadialGradient(512, 512, 60, 512, 512, 680);
    grad.addColorStop(0, pal.c0);
    grad.addColorStop(0.65, pal.c1);
    grad.addColorStop(1, pal.c2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 1024);

    // 鎏金雙邊框
    ctx.strokeStyle = '#d4a349';
    ctx.lineWidth = 14;
    ctx.strokeRect(32, 32, 960, 960);
    ctx.strokeStyle = pal.line;
    ctx.lineWidth = 5;
    ctx.strokeRect(56, 56, 912, 912);

    // 羅盤放射細線與鐵軌圓環
    ctx.save();
    ctx.translate(512, 512);
    ctx.strokeStyle = pal.line;
    ctx.lineWidth = 4;
    for (let i = 0; i < 16; i++) {
      ctx.rotate(Math.PI / 8);
      ctx.beginPath();
      ctx.moveTo(150, 0);
      ctx.lineTo(430, 0);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, 0, 290, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 415, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // 清晰高對比浮雕金字（不再反光消失！）
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.72)';
    ctx.fillStyle = pal.text;
    ctx.font = '900 76px "Noto Sans TC", "Microsoft JhengHei", sans-serif';
    ctx.strokeText('萬 界 大 富 豪', 512, 148);
    ctx.fillText('萬 界 大 富 豪', 512, 148);

    ctx.font = '900 58px "Noto Sans TC", sans-serif';
    ctx.strokeText('MONOPOLY 3D', 512, 882);
    ctx.fillText('MONOPOLY 3D', 512, 882);

    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 4;
    return tex;
  }

  // 🌀 v9.8.0 動態重建主圈所有區域傳送門 3D 光環與招牌（支援開局隨機與每 4 回合移位刷新！）
  let lastPortalBeaconSig = '';
  function syncPortalBeacons(tiles, force = false) {
    if (!boardGroup || !Array.isArray(tiles)) return;
    const sig = tiles.map(t => {
      if (!t) return '';
      if (t.realmPortal) return `${t.id}:r:${t.realmPortal.realm}`;
      if (t.primePortal) return `${t.id}:p`;
      if (t.casinoPortal) return `${t.id}:c`;
      if (t.templePortal) return `${t.id}:t`;
      if (t.bankPortal) return `${t.id}:b`;
      if (t.arenaPortal) return `${t.id}:a`;
      if (t.workshopPortal) return `${t.id}:w`;
      if (t.hubPortal) return `${t.id}:h`;
      return '';
    }).filter(Boolean).join('|');
    if (!force && sig === lastPortalBeaconSig && realmPortalGates.length > 0) return;
    lastPortalBeaconSig = sig;
    while (realmPortalGates.length > 0) {
      const oldG = realmPortalGates.pop();
      if (oldG && oldG.parent) oldG.parent.remove(oldG);
    }
    const addPortalTileBeacon = (tileObj, primaryHex, accentHex, labelText, bgHex) => {
      if (!tileObj) return;
      const g = new THREE.Group();
      g.position.set(tileObj.x, 0.22, tileObj.z);

      const outerRMesh = new THREE.Mesh(
        new THREE.TorusGeometry(1.75, 0.11, 10, 32),
        new THREE.MeshBasicMaterial({ color: primaryHex })
      );
      outerRMesh.rotation.x = Math.PI / 2;
      g.add(outerRMesh);

      const innerRMesh = new THREE.Mesh(
        new THREE.TorusGeometry(1.38, 0.065, 8, 28),
        new THREE.MeshBasicMaterial({ color: accentHex, transparent: true, opacity: 0.9 })
      );
      innerRMesh.rotation.x = Math.PI / 2;
      innerRMesh.position.y = 0.14;
      g.add(innerRMesh);

      [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]].forEach(([cx, cz]) => {
        const gem = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.18, 0),
          new THREE.MeshBasicMaterial({ color: accentHex })
        );
        gem.position.set(cx, 0.42, cz);
        g.add(gem);
      });

      const sign = makeTextSprite(labelText, '#ffffff', bgHex);
      sign.position.set(0, 2.35, 0);
      sign.scale.set(3.6, 0.86, 1);
      g.add(sign);

      g.userData = { outerRing: outerRMesh, innerRing: innerRMesh };
      boardGroup.add(g);
      realmPortalGates.push(g);
    };

    tiles.forEach(t => {
      if (t.realmPortal && t.realmPortal.realm === 'rift') {
        const g = new THREE.Group();
        g.position.set(t.x, 0.22, t.z);
        g.rotation.y = (typeof t.rotY === 'number') ? t.rotY : 0;

        const goldRing = new THREE.Mesh(
          new THREE.TorusGeometry(1.78, 0.10, 10, 28, Math.PI),
          new THREE.MeshBasicMaterial({ color: 0xfde047 })
        );
        goldRing.rotation.x = Math.PI / 2;
        g.add(goldRing);
        const redRing = new THREE.Mesh(
          new THREE.TorusGeometry(1.78, 0.10, 10, 28, Math.PI),
          new THREE.MeshBasicMaterial({ color: 0xef4444 })
        );
        redRing.rotation.x = Math.PI / 2;
        redRing.rotation.z = Math.PI;
        g.add(redRing);

        const vortexRing = new THREE.Mesh(
          new THREE.TorusGeometry(1.36, 0.065, 8, 28),
          new THREE.MeshBasicMaterial({ color: 0xf472b6, transparent: true, opacity: 0.9 })
        );
        vortexRing.rotation.x = Math.PI / 2;
        vortexRing.position.y = 0.14;
        g.add(vortexRing);

        const pL = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 1.95, 10), new THREE.MeshStandardMaterial({ color: 0xfff8e7, roughness: 0.3 }));
        pL.position.set(-1.38, 0.98, 0); g.add(pL);
        const wL = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.95, 0.55), new THREE.MeshBasicMaterial({ color: 0xfde047 }));
        wL.position.set(-1.62, 1.35, 0); wL.rotation.z = 0.32; g.add(wL);
        const orbL = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
        orbL.position.set(-1.38, 2.15, 0); g.add(orbL);

        const pR = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 1.95, 10), new THREE.MeshStandardMaterial({ color: 0x1c1026, roughness: 0.6 }));
        pR.position.set(1.38, 0.98, 0); g.add(pR);
        const hR = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.72, 6), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
        hR.position.set(1.56, 2.08, 0); hR.rotation.z = -0.35; g.add(hR);
        const orbR = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), new THREE.MeshBasicMaterial({ color: 0xff3b30 }));
        orbR.position.set(1.38, 2.15, 0); g.add(orbR);

        const sign = makeTextSprite('⚖️ 神魔異界裂隙門', '#fef08a', '#7f1d1d');
        sign.position.set(0, 2.85, 0);
        sign.scale.set(4.1, 0.92, 1);
        g.add(sign);

        g.userData = { outerRing: goldRing, outerRing2: redRing, innerRing: vortexRing };
        boardGroup.add(g);
        realmPortalGates.push(g);
      } else if (t.realmPortal && t.realmPortal.realm === 'rich') {
        addPortalTileBeacon(t, 0xfde047, 0xffffff, '👼 天堂必進門', '#d97706');
      } else if (t.realmPortal && t.realmPortal.realm === 'hell') {
        addPortalTileBeacon(t, 0xff3b30, 0xff9f0a, '😈 地獄必進門', '#b91c1c');
      } else if (t.primePortal) {
        addPortalTileBeacon(t, 0xfbbf24, 0x34d399, '👑 蛋黃VIP閘口', '#be123c');
      } else if (t.casinoPortal) {
        addPortalTileBeacon(t, 0xa855f7, 0xfacc15, '🎰 皇家賭場', '#6b21a8');
      } else if (t.templePortal) {
        addPortalTileBeacon(t, 0x00f0ff, 0x3b82f6, '🏛️ 遠古神廟', '#0369a1');
      } else if (t.bankPortal) {
        addPortalTileBeacon(t, 0x10b981, 0xfacc15, '🏦 中央銀行', '#047857');
      } else if (t.arenaPortal) {
        addPortalTileBeacon(t, 0xf97316, 0xef4444, '⚔️ 決鬥競技場', '#b91c1c');
      } else if (t.workshopPortal) {
        addPortalTileBeacon(t, 0x06b6d4, 0xfacc15, '⚒️ 道具工坊', '#0e7490');
      } else if (t.hubPortal) {
        addPortalTileBeacon(t, 0x38bdf8, 0xfacc15, '🌐 萬界浮空樞紐', '#0369a1');
      }
    });
  }

  let activeBoardFeatures = null;
  function isBoardFeatOn(k) {
    if (!activeBoardFeatures) return true;
    return activeBoardFeatures[k] !== false;
  }
  function isRealmVisible3D(realm) {
    if (!realm || realm === 'main') return true;
    if (realm === 'rich' || realm === 'hell') return isBoardFeatOn('rift');
    if (realm === 'prime') return isBoardFeatOn('prime');
    if (realm === 'casino') return isBoardFeatOn('casino');
    if (realm === 'temple') return isBoardFeatOn('temple') && isBoardFeatOn('deities');
    if (realm === 'bank') return isBoardFeatOn('bank');
    if (realm === 'arena') return isBoardFeatOn('arena');
    if (realm === 'vault_island') return isBoardFeatOn('vault_island');
    if (realm === 'workshop') return isBoardFeatOn('workshop');
    return true;
  }

  function buildBoard(tiles, enabledFeatures = null) {
    activeBoardFeatures = enabledFeatures ? { ...enabledFeatures } : null;
    mapTiles = tiles;
    mainRingCount = tiles.filter(t => !t.isBranch).length || tiles.length;
    sideCount = mainRingCount >= 50 ? 15 : (mainRingCount >= 40 ? 11 : 9);
    ringRadius = Math.max(17.5, (mainRingCount * 3.25) / (Math.PI * 2));
    camDist = computeFitDist();
    camPolar = getDefaultPolar();

    // 清除舊棋盤
    clearBoardGroupSafely();
    tileMeshes = [];
    houseMeshes = {};
    landmarkMeshes = {};
    runningAnimations = [];
    active2DFxCount = 0;
    angelSunHalo = null; hellEmbers = []; mansionGoldSparks = []; hellLavaLight = null;
    realmPortalGates = []; bridgePulses = []; lastPortalBeaconSig = '';
    tileRefreshCache = {};
    houseStateCache = {};
    lastBillboardText = '';
    lastVaultText = '';
    ownerFlagMeshes = {};
    breadMeshes = {};
    poopMeshes = {};
    bananaMeshes = {};
    roadblockMeshes = {};
    landmineMeshes = {};
    playerMeshes = {};
    landmarkAnimItems = [];
    islandLordActorGroup = null;
    islandLordWaitSign = null;
    islandLordVisible = false;
    lordArrivalGen++;
    boardBuildGen++;

    const perSide = sideCount - 1;
    const totalSpan = sideCount * tileSize;

    roadblockMeshes = {};
    landmineMeshes = {};
    deityMeshes = {};

    const themeColors = {
      classic:  { grass: 0x2f7d4b, cliff: 0x5c4632, sea: 0x1a759f, skyDay: 0xdff2ff, skyNight: 0x091326 },
      nangong:  { grass: 0x2a2438, cliff: 0x1b1526, sea: 0x141b38, skyDay: 0x1e1a36, skyNight: 0x0a0918 },
      tropical: { grass: 0x45a858, cliff: 0xd4a359, sea: 0x00b4d8, skyDay: 0xcff5ff, skyNight: 0x082032 }
    };
    const tc = themeColors[currentMapTheme] || themeColors.classic;
    const skyC = darkMode ? tc.skyNight : tc.skyDay;
    if (scene) { scene.background = new THREE.Color(skyC); scene.fog = new THREE.FogExp2(skyC, darkMode ? 0.0042 : 0.0026); }

    // 1. 動態波光海面（程式化水波紋理＋UV流動＋島嶼外圍浪花環＋夜景星空）
    const makeOceanTexture = (hex) => {
      const c = document.createElement('canvas');
      c.width = 256; c.height = 256;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#' + hex.toString(16).padStart(6, '0');
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.lineWidth = 4;
      for (let y = 16; y < 256; y += 32) {
        ctx.beginPath();
        for (let x = 0; x <= 256; x += 16) {
          const wy = y + Math.sin((x / 256) * Math.PI * 4 + y) * 6;
          if (x === 0) ctx.moveTo(x, wy); else ctx.lineTo(x, wy);
        }
        ctx.stroke();
      }
      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(16, 16);
      return tex;
    };
    if (oceanTex) oceanTex.dispose();
    oceanTex = makeOceanTexture(tc.sea);

    const oceanGeo = new THREE.PlaneGeometry(ringRadius * 2 + 140, ringRadius * 2 + 140, 18, 18);
    const oceanMat = new THREE.MeshStandardMaterial({
      map: oceanTex, roughness: 0.22, metalness: 0.28, transparent: true, opacity: 0.94
    });
    oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
    oceanMesh.rotation.x = -Math.PI / 2;
    oceanMesh.position.y = -2.2;
    boardGroup.add(oceanMesh);

    // 島嶼外圍呼吸浪花環
    foamRing = new THREE.Mesh(
      new THREE.RingGeometry(ringRadius + 7.2, ringRadius + 8.6, 36),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.36, side: THREE.DoubleSide })
    );
    foamRing.rotation.x = -Math.PI / 2;
    foamRing.position.y = -2.05;
    boardGroup.add(foamRing);

    // 夜景繁星穹頂（深色主題自動顯現）
    const starCount = 160;
    const starPos = new Float32Array(starCount * 3);
    for (let si = 0; si < starCount; si++) {
      const ang = Math.random() * Math.PI * 2;
      const rad = 55 + Math.random() * 85;
      starPos[si * 3] = Math.cos(ang) * rad;
      starPos[si * 3 + 1] = 20 + Math.random() * 55;
      starPos[si * 3 + 2] = Math.sin(ang) * rad;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    starField = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ color: 0xfff8dc, size: 0.9, transparent: true, opacity: darkMode ? 0.85 : 0.0 })
    );
    boardGroup.add(starField);

    // 2. 非四方格「八角星環 3D 浮空群島」主體（草地頂層＋錐形岩壁底層＋鎏金島緣）
    const islandRadius = ringRadius + 7.6;
    const groundGeo = new THREE.CylinderGeometry(islandRadius, islandRadius * 0.96, 0.7, 8);
    const groundMat = new THREE.MeshStandardMaterial({ color: tc.grass, roughness: 0.88 });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.y = Math.PI / 8;
    ground.position.y = -0.52;
    ground.receiveShadow = true;
    boardGroup.add(ground);

    const cliff = new THREE.Mesh(
      new THREE.CylinderGeometry(islandRadius * 0.94, islandRadius * 0.68, 2.5, 8),
      new THREE.MeshStandardMaterial({ color: tc.cliff, roughness: 0.95 })
    );
    cliff.rotation.y = Math.PI / 8;
    cliff.position.y = -2.0;
    boardGroup.add(cliff);

    // 3. 外環西側「👼 巨型天使富豪聖殿」與東側「😈 巨型惡魔地獄魔堡」（面積放大 2.5 倍、氣勢全面升級！）
    const outerR = ringRadius + 23.5;
    angelGuardian = null;
    demonGuardian = null;

    // ========== 西側：👼 v15.0.0 天堂浮空聖城（多層雲玉光瀑＋聖光大教堂穹頂＆飛扶壁＋巨型旋轉聖光日輪＋三重天使聖環＋6根公轉聖羽柱！） ==========
    const angelRealm = new THREE.Group();
    angelRealm.position.set(-outerR, 0, 0);
    islandCenters.rich = { x: -outerR, z: 0 };

    const marbleMat     = getSharedStdMat({ color: 0xfffaf0, roughness: 0.26, metalness: 0.08 });
    const cloudMat      = getSharedStdMat({ color: 0xf8fafc, roughness: 0.65 });
    const angelGoldMat  = getSharedStdMat({ color: 0xfacc15, metalness: 0.86, roughness: 0.16 });
    const holyGlowMat   = getSharedStdMat({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 1.05 });
    const skyCrystalMat = getSharedStdMat({ color: 0x7dd3fc, emissive: 0x0284c7, emissiveIntensity: 0.85, roughness: 0.15, metalness: 0.4 });

    const angelRock = new THREE.Mesh(new THREE.CylinderGeometry(14.8, 7.6, 5.2, 24), getSharedStdMat({ color: 0xe6d8be, roughness: 0.68 }));
    angelRock.position.y = -2.75; angelRealm.add(angelRock);
    for (let ci = 0; ci < 6; ci++) {
      const ca = (ci / 6) * Math.PI * 2;
      const crys = new THREE.Mesh(new THREE.ConeGeometry(0.9, 3.6 + (ci % 2) * 1.2, 6), skyCrystalMat);
      crys.rotation.x = Math.PI;
      crys.position.set(Math.cos(ca) * 9.5, -4.6, Math.sin(ca) * 9.5);
      angelRealm.add(crys);
      const cld = new THREE.Mesh(new THREE.SphereGeometry(2.3, 12, 10), cloudMat);
      cld.scale.set(1.4, 0.55, 1.1);
      cld.position.set(Math.cos(ca + 0.5) * 13.8, -1.2, Math.sin(ca + 0.5) * 13.8);
      angelRealm.add(cld);
    }

    const angelFloor = new THREE.Mesh(new THREE.CylinderGeometry(14.4, 14.6, 0.42, 40), marbleMat);
    angelFloor.position.y = -0.02; angelFloor.receiveShadow = true; angelRealm.add(angelFloor);
    const angelTrim = new THREE.Mesh(new THREE.TorusGeometry(14.35, 0.30, 10, 52), angelGoldMat);
    angelTrim.rotation.x = Math.PI / 2; angelTrim.position.y = 0.18; angelRealm.add(angelTrim);

    const angelWalkway = new THREE.Mesh(
      new THREE.RingGeometry(8.1, 12.2, 44),
      getSharedBasicMat({ color: 0xfef3c7, side: THREE.DoubleSide })
    );
    angelWalkway.rotation.x = -Math.PI / 2; angelWalkway.position.y = 0.20; angelRealm.add(angelWalkway);

    const cathStep1 = new THREE.Mesh(new THREE.CylinderGeometry(6.3, 7.0, 0.52, 16), marbleMat);
    cathStep1.position.y = 0.28; cathStep1.receiveShadow = true; angelRealm.add(cathStep1);
    const cathStep2 = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.7, 0.48, 16), angelGoldMat);
    cathStep2.position.y = 0.76; angelRealm.add(cathStep2);

    for (let pi = 0; pi < 8; pi++) {
      const pa = (pi / 8) * Math.PI * 2;
      const px = Math.cos(pa) * 5.05, pz = Math.sin(pa) * 5.05;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.30, 5.4, 10), marbleMat);
      col.position.set(px, 3.65, pz); col.castShadow = true; angelRealm.add(col);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.28, 0.34, 10), angelGoldMat);
      cap.position.set(px, 6.42, pz); angelRealm.add(cap);
      if (pi % 2 === 0) {
        const buttress = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.8, 1.45), marbleMat);
        buttress.position.set(Math.cos(pa) * 5.85, 2.75, Math.sin(pa) * 5.85);
        buttress.rotation.y = -pa + Math.PI / 2;
        buttress.rotation.x = 0.35;
        angelRealm.add(buttress);
      }
    }

    const cathCrown = new THREE.Mesh(new THREE.TorusGeometry(5.05, 0.24, 10, 40), angelGoldMat);
    cathCrown.rotation.x = Math.PI / 2; cathCrown.position.y = 6.55; angelRealm.add(cathCrown);

    const holyPillar = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 2.4, 12.5, 18, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.16, side: THREE.DoubleSide })
    );
    holyPillar.position.y = 7.2; angelRealm.add(holyPillar);
    landmarkAnimItems.push({ mesh: holyPillar, kind: 'pulse', speed: 1.8, amp: 0.12 });

    angelSunHalo = new THREE.Group();
    angelSunHalo.position.set(0, 7.65, 0);
    const sunRing = new THREE.Mesh(new THREE.TorusGeometry(2.65, 0.15, 10, 36), holyGlowMat);
    angelSunHalo.add(sunRing);
    for (let ri = 0; ri < 12; ri++) {
      const ra = (ri / 12) * Math.PI * 2;
      const ray = new THREE.Mesh(new THREE.ConeGeometry(0.18, 1.25, 6), angelGoldMat);
      ray.position.set(Math.cos(ra) * 3.35, Math.sin(ra) * 3.35, 0);
      ray.rotation.z = ra - Math.PI / 2;
      angelSunHalo.add(ray);
    }
    angelRealm.add(angelSunHalo);

    const aHalo1 = new THREE.Mesh(new THREE.TorusGeometry(3.45, 0.11, 10, 36), skyCrystalMat);
    aHalo1.position.y = 7.65; aHalo1.rotation.x = Math.PI * 0.34; angelRealm.add(aHalo1);
    landmarkAnimItems.push({ mesh: aHalo1, kind: 'spinY', speed: 1.35 });

    const aHalo2 = new THREE.Mesh(new THREE.TorusGeometry(4.05, 0.09, 10, 36), angelGoldMat);
    aHalo2.position.y = 7.65; aHalo2.rotation.z = Math.PI * 0.28; angelRealm.add(aHalo2);
    landmarkAnimItems.push({ mesh: aHalo2, kind: 'spinX', speed: -1.05 });

    for (let fi = 0; fi < 6; fi++) {
      const feather = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), fi % 2 === 0 ? holyGlowMat : skyCrystalMat);
      feather.scale.set(0.55, 1.75, 0.35);
      angelRealm.add(feather);
      landmarkAnimItems.push({ mesh: feather, kind: 'orbit', cx: 0, cy: 5.4, cz: 0, radius: 6.45, speed: 0.72, phase: (fi / 6) * Math.PI * 2, bobAmp: 0.55, bobSpeed: 2.2 });
      landmarkAnimItems.push({ mesh: feather, kind: 'spinY', speed: 2.0 });
    }

    angelGuardian = new THREE.Group();
    const aRobe = new THREE.Mesh(new THREE.ConeGeometry(0.92, 2.35, 14), marbleMat);
    aRobe.position.y = 1.18; aRobe.castShadow = true; angelGuardian.add(aRobe);
    const aArmor = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.58, 0.75, 12), angelGoldMat);
    aArmor.position.y = 1.65; angelGuardian.add(aArmor);
    const aHead = new THREE.Mesh(new THREE.SphereGeometry(0.46, 14, 14), getSharedStdMat({ color: 0xffe4c4, roughness: 0.45 }));
    aHead.position.y = 2.68; angelGuardian.add(aHead);
    const aCrownHalo = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.08, 8, 24), holyGlowMat);
    aCrownHalo.rotation.x = Math.PI / 2; aCrownHalo.position.y = 3.32; angelGuardian.add(aCrownHalo);

    const aWingL = new THREE.Group(); aWingL.position.set(-0.45, 2.05, -0.22);
    const aWL1 = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.72, 0.14), marbleMat); aWL1.position.set(-1.05, 0.25, 0); aWL1.rotation.z = 0.28; aWingL.add(aWL1);
    const aWL2 = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.45, 0.12), angelGoldMat); aWL2.position.set(-0.95, -0.22, 0.04); aWL2.rotation.z = 0.08; aWingL.add(aWL2);
    angelGuardian.add(aWingL);

    const aWingR = new THREE.Group(); aWingR.position.set(0.45, 2.05, -0.22);
    const aWR1 = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.72, 0.14), marbleMat); aWR1.position.set(1.05, 0.25, 0); aWR1.rotation.z = -0.28; aWingR.add(aWR1);
    const aWR2 = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.45, 0.12), angelGoldMat); aWR2.position.set(0.95, -0.22, 0.04); aWR2.rotation.z = -0.08; aWingR.add(aWR2);
    angelGuardian.add(aWingR);

    angelGuardian.userData = { wingL: aWingL, wingR: aWingR, baseY: 1.35 };
    angelGuardian.position.set(0, 1.35, 0);
    angelGuardian.scale.setScalar(1.68);
    angelGuardian.rotation.y = Math.PI / 2;
    angelRealm.add(angelGuardian);

    const richSign = makeTextSprite('👼 天堂浮空聖城・天使聖殿', '#422006', '#fde047');
    richSign.position.set(0, 12.2, 0);
    richSign.scale.set(10.8, 1.82, 1);
    angelRealm.add(richSign);
    if (isRealmVisible3D('rich')) boardGroup.add(angelRealm);

    // ========== 東側：😈 v15.0.0 地獄火山煉獄（黑曜熔岩裂縫盤＋4鎖鏈懸吊赤紅魔核＋旋轉火焰五芒星陣＋4座噴火魔龍尖塔＋公轉碎石！） ==========
    const demonRealm = new THREE.Group();
    demonRealm.position.set(outerR, 0, 0);
    islandCenters.hell = { x: outerR, z: 0 };

    const obsidianMat  = getSharedStdMat({ color: 0x160d1f, roughness: 0.80, metalness: 0.22 });
    const darkRockMat  = getSharedStdMat({ color: 0x261017, roughness: 0.88 });
    const ironChainMat = getSharedStdMat({ color: 0x475569, metalness: 0.82, roughness: 0.34 });
    const lavaMat      = getSharedStdMat({ color: 0xff4500, emissive: 0xff2200, emissiveIntensity: 1.25 });
    const emberMat     = getSharedStdMat({ color: 0xfacc15, emissive: 0xf97316, emissiveIntensity: 1.15 });
    const demonRedMat  = getSharedStdMat({ color: 0xb91c1c, roughness: 0.38, metalness: 0.28 });
    const batWingMat   = getSharedStdMat({ color: 0x3b0724, emissive: 0x7f1d1d, emissiveIntensity: 0.55, side: THREE.DoubleSide });

    const demonRock = new THREE.Mesh(new THREE.CylinderGeometry(14.8, 7.2, 5.4, 16), obsidianMat);
    demonRock.position.y = -2.85; demonRealm.add(demonRock);
    for (let li = 0; li < 6; li++) {
      const la = (li / 6) * Math.PI * 2;
      const stal = new THREE.Mesh(new THREE.ConeGeometry(0.95, 4.0 + (li % 2) * 1.4, 6), li % 2 === 0 ? lavaMat : obsidianMat);
      stal.rotation.x = Math.PI;
      stal.position.set(Math.cos(la) * 9.2, -4.8, Math.sin(la) * 9.2);
      demonRealm.add(stal);
    }

    const demonFloor = new THREE.Mesh(new THREE.CylinderGeometry(14.4, 14.6, 0.42, 24), darkRockMat);
    demonFloor.position.y = -0.02; demonFloor.receiveShadow = true; demonRealm.add(demonFloor);
    const lavaRim = new THREE.Mesh(new THREE.TorusGeometry(14.35, 0.32, 10, 44), lavaMat);
    lavaRim.rotation.x = Math.PI / 2; lavaRim.position.y = 0.18; demonRealm.add(lavaRim);

    const demonWalkway = new THREE.Mesh(
      new THREE.RingGeometry(8.1, 12.2, 36),
      getSharedBasicMat({ color: 0x450a0a, side: THREE.DoubleSide })
    );
    demonWalkway.rotation.x = -Math.PI / 2; demonWalkway.position.y = 0.20; demonRealm.add(demonWalkway);

    const pentagramGrp = new THREE.Group();
    pentagramGrp.position.y = 0.24;
    const pentRing = new THREE.Mesh(new THREE.TorusGeometry(6.8, 0.16, 8, 36), lavaMat);
    pentRing.rotation.x = Math.PI / 2; pentagramGrp.add(pentRing);
    for (let si = 0; si < 5; si++) {
      const a1 = (si / 5) * Math.PI * 2;
      const a2 = ((si + 2) / 5) * Math.PI * 2;
      const x1 = Math.cos(a1) * 6.5, z1 = Math.sin(a1) * 6.5;
      const x2 = Math.cos(a2) * 6.5, z2 = Math.sin(a2) * 6.5;
      const segLen = Math.hypot(x2 - x1, z2 - z1);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, segLen), emberMat);
      bar.position.set((x1 + x2) / 2, 0, (z1 + z2) / 2);
      bar.lookAt(x2, 0, z2);
      pentagramGrp.add(bar);
    }
    landmarkAnimItems.push({ mesh: pentagramGrp, kind: 'spinY', speed: -0.45 });
    demonRealm.add(pentagramGrp);

    const craterWall = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 5.8, 1.35, 12), obsidianMat);
    craterWall.position.y = 0.68; craterWall.castShadow = true; demonRealm.add(craterWall);
    const lavaPool = new THREE.Mesh(new THREE.CylinderGeometry(3.85, 3.85, 0.22, 20), lavaMat);
    lavaPool.position.y = 1.32; demonRealm.add(lavaPool);
    landmarkAnimItems.push({ mesh: lavaPool, kind: 'pulse', speed: 2.6, amp: 0.05 });

    const corePosY = 7.4;
    [[-4.8, -4.8], [4.8, -4.8], [-4.8, 4.8], [4.8, 4.8]].forEach(([px, pz], idxH) => {
      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.95, 7.6, 6), obsidianMat);
      spire.position.set(px, 3.8, pz); spire.castShadow = true; demonRealm.add(spire);
      const hornTrim = new THREE.Mesh(new THREE.TorusGeometry(0.65, 0.10, 8, 14), lavaMat);
      hornTrim.rotation.x = Math.PI / 2; hornTrim.position.set(px, 5.5, pz); demonRealm.add(hornTrim);
      const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 0), idxH % 2 === 0 ? lavaMat : emberMat);
      flame.scale.set(0.85, 1.55, 0.85);
      flame.position.set(px, 8.1, pz); demonRealm.add(flame);
      landmarkAnimItems.push({ mesh: flame, kind: 'bob', baseY: 8.1, amp: 0.35, speed: 3.6, phase: idxH * 1.4 });
      landmarkAnimItems.push({ mesh: flame, kind: 'spinY', speed: 2.4 });

      const chLen = Math.hypot(px, 6.8 - corePosY, pz);
      const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, chLen, 8), ironChainMat);
      chain.position.set(px / 2, (6.8 + corePosY) / 2, pz / 2);
      chain.lookAt(0, corePosY, 0);
      chain.rotateX(Math.PI / 2);
      demonRealm.add(chain);
    });

    const hellCore = new THREE.Mesh(new THREE.OctahedronGeometry(1.45, 1), lavaMat);
    hellCore.position.y = corePosY; demonRealm.add(hellCore);
    landmarkAnimItems.push({ mesh: hellCore, kind: 'pulse', speed: 3.4, amp: 0.16 });
    landmarkAnimItems.push({ mesh: hellCore, kind: 'spinY', speed: 1.6 });

    const hellRing1 = new THREE.Mesh(new THREE.TorusGeometry(2.45, 0.13, 8, 32), emberMat);
    hellRing1.position.y = corePosY; hellRing1.rotation.x = Math.PI * 0.34; demonRealm.add(hellRing1);
    landmarkAnimItems.push({ mesh: hellRing1, kind: 'spinY', speed: -1.8 });

    const hellRing2 = new THREE.Mesh(new THREE.TorusGeometry(3.05, 0.10, 8, 32), lavaMat);
    hellRing2.position.y = corePosY; hellRing2.rotation.z = Math.PI * 0.28; demonRealm.add(hellRing2);
    landmarkAnimItems.push({ mesh: hellRing2, kind: 'spinX', speed: 1.4 });

    for (let si = 0; si < 6; si++) {
      const shard = new THREE.Mesh(new THREE.DodecahedronGeometry(0.46, 0), si % 2 === 0 ? obsidianMat : lavaMat);
      demonRealm.add(shard);
      landmarkAnimItems.push({ mesh: shard, kind: 'orbit', cx: 0, cy: 5.5, cz: 0, radius: 6.45, speed: -0.78, phase: (si / 6) * Math.PI * 2, bobAmp: 0.55, bobSpeed: 2.5 });
      landmarkAnimItems.push({ mesh: shard, kind: 'spinY', speed: 1.9 });
    }

    demonGuardian = new THREE.Group();
    const dTorso = new THREE.Mesh(new THREE.ConeGeometry(0.95, 2.3, 10), demonRedMat);
    dTorso.position.y = 1.15; dTorso.castShadow = true; demonGuardian.add(dTorso);
    const dChest = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.85, 0.62), obsidianMat);
    dChest.position.y = 1.68; demonGuardian.add(dChest);
    const dHead = new THREE.Mesh(new THREE.SphereGeometry(0.48, 12, 12), demonRedMat);
    dHead.position.y = 2.68; demonGuardian.add(dHead);
    [-0.26, 0.26].forEach(hx => {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.78, 8), obsidianMat);
      horn.position.set(hx, 3.22, 0.05); horn.rotation.z = hx < 0 ? 0.42 : -0.42; demonGuardian.add(horn);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), emberMat);
      eye.position.set(hx * 0.68, 2.72, 0.42); demonGuardian.add(eye);
    });

    const dWingL = new THREE.Group(); dWingL.position.set(-0.46, 2.02, -0.22);
    const dWL1 = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.92, 0.12), batWingMat); dWL1.position.set(-1.12, 0.28, 0); dWL1.rotation.z = 0.28; dWingL.add(dWL1);
    const dWL2 = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.35, 5), lavaMat); dWL2.position.set(-2.15, 0.72, 0); dWL2.rotation.z = 0.95; dWingL.add(dWL2);
    demonGuardian.add(dWingL);

    const dWingR = new THREE.Group(); dWingR.position.set(0.46, 2.02, -0.22);
    const dWR1 = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.92, 0.12), batWingMat); dWR1.position.set(1.12, 0.28, 0); dWR1.rotation.z = -0.28; dWingR.add(dWR1);
    const dWR2 = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.35, 5), lavaMat); dWR2.position.set(2.15, 0.72, 0); dWR2.rotation.z = -0.95; dWingR.add(dWR2);
    demonGuardian.add(dWingR);

    demonGuardian.userData = { wingL: dWingL, wingR: dWingR, baseY: 1.55 };
    demonGuardian.position.set(0, 1.55, 0);
    demonGuardian.scale.setScalar(1.68);
    demonGuardian.rotation.y = -Math.PI / 2;
    demonRealm.add(demonGuardian);

    const hellSign = makeTextSprite('😈 地獄火山煉獄・深淵魔堡', '#ffffff', '#991b1b');
    hellSign.position.set(0, 12.2, 0);
    hellSign.scale.set(10.8, 1.82, 1);
    demonRealm.add(hellSign);
    if (isRealmVisible3D('hell')) boardGroup.add(demonRealm);

    // ========== 西北側：🎰 v14.2.0 動態皇家不夜城賭場浮空島（16 閃爍霓虹跑馬燈＋旋轉巨型輪盤＋5層反向籌碼巨塔＋公轉骰子金幣＋搖擺霓虹拱門！） ==========
    const casinoRealm = new THREE.Group();
    const casX = -outerR * 0.78;
    const casZ = -outerR * 0.78;
    islandCenters.casino = { x: casX, z: casZ };
    casinoRealm.position.set(casX, 0, casZ);

    const casDeckMat  = new THREE.MeshStandardMaterial({ color: 0x1e1136, roughness: 0.40, metalness: 0.38 });
    const casVelvet   = new THREE.MeshStandardMaterial({ color: 0x3b0764, roughness: 0.55 });
    const casRimMat   = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.85, roughness: 0.18 });
    const casNeonPink = new THREE.MeshBasicMaterial({ color: 0xf43f5e });
    const casNeonCyan = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const casNeonGold = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    const casWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 });

    const casBase = new THREE.Mesh(new THREE.CylinderGeometry(16.6, 14.8, 1.35, 44), casDeckMat);
    casBase.position.y = -0.68; casBase.receiveShadow = true;
    casinoRealm.add(casBase);

    const casOuterRing = new THREE.Mesh(new THREE.TorusGeometry(16.5, 0.36, 12, 52), casRimMat);
    casOuterRing.rotation.x = Math.PI / 2; casOuterRing.position.y = 0.06;
    casinoRealm.add(casOuterRing);

    // 外緣 16 顆交替閃爍不夜城霓虹跑馬燈球！
    for (let bi = 0; bi < 16; bi++) {
      const ba = (bi / 16) * Math.PI * 2;
      const bulbMat = bi % 3 === 0 ? casNeonGold : (bi % 3 === 1 ? casNeonPink : casNeonCyan);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 10), bulbMat);
      bulb.position.set(Math.cos(ba) * 15.85, 0.42, Math.sin(ba) * 15.85);
      casinoRealm.add(bulb);
      landmarkAnimItems.push({ mesh: bulb, kind: 'blink', speed: 4.2, phase: bi * 0.75, minScale: 0.65, maxScale: 1.38 });
    }

    // 雙層反向旋轉粉／青霓虹內環
    const casInnerRing1 = new THREE.Mesh(new THREE.TorusGeometry(8.35, 0.18, 10, 40), casNeonPink);
    casInnerRing1.rotation.x = Math.PI / 2; casInnerRing1.position.y = 0.08;
    casinoRealm.add(casInnerRing1);
    landmarkAnimItems.push({ mesh: casInnerRing1, kind: 'spinZ', speed: 0.75 });

    const casInnerRing2 = new THREE.Mesh(new THREE.TorusGeometry(6.8, 0.14, 10, 36), casNeonCyan);
    casInnerRing2.rotation.x = Math.PI / 2; casInnerRing2.position.y = 0.10;
    casinoRealm.add(casInnerRing2);
    landmarkAnimItems.push({ mesh: casInnerRing2, kind: 'spinZ', speed: -1.1 });

    // 中央巨型旋轉歐式輪盤轉盤底座
    const rouletteDeck = new THREE.Group();
    rouletteDeck.position.y = 0.22;
    const rDisc = new THREE.Mesh(new THREE.CylinderGeometry(5.3, 5.6, 0.38, 24), casVelvet);
    rouletteDeck.add(rDisc);
    for (let si = 0; si < 12; si++) {
      const sa = (si / 12) * Math.PI * 2;
      const segCol = si === 0 ? 0x10b981 : (si % 2 === 0 ? 0xdc2626 : 0x0f172a);
      const seg = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.12, 2.2), new THREE.MeshStandardMaterial({ color: segCol, roughness: 0.4 }));
      seg.position.set(Math.sin(sa) * 3.7, 0.24, Math.cos(sa) * 3.7);
      seg.rotation.y = sa;
      rouletteDeck.add(seg);
    }
    landmarkAnimItems.push({ mesh: rouletteDeck, kind: 'spinY', speed: 0.95 });
    casinoRealm.add(rouletteDeck);

    // 5 層反向交錯旋轉巨型籌碼塔 ＋ 懸浮旋轉黃金王冠巨鑽！
    const chipTower = new THREE.Group();
    chipTower.position.y = 0.42;
    const chipColors = [0xe11d48, 0xfacc15, 0x2563eb, 0x10b981, 0xf59e0b];
    for (let ci = 0; ci < 5; ci++) {
      const cGrp = new THREE.Group();
      cGrp.position.y = 0.35 + ci * 0.66;
      const rChip = 2.45 - ci * 0.24;
      const chip = new THREE.Mesh(
        new THREE.CylinderGeometry(rChip, rChip, 0.54, 24),
        new THREE.MeshStandardMaterial({ color: chipColors[ci], roughness: 0.26, metalness: 0.58 })
      );
      cGrp.add(chip);
      // 籌碼邊緣 4 塊白金條紋讓旋轉視覺超明顯！
      for (let st = 0; st < 4; st++) {
        const sa = (st / 4) * Math.PI * 2;
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.56, 0.20), casWhiteMat);
        stripe.position.set(Math.cos(sa) * (rChip - 0.04), 0, Math.sin(sa) * (rChip - 0.04));
        stripe.rotation.y = -sa;
        cGrp.add(stripe);
      }
      landmarkAnimItems.push({ mesh: cGrp, kind: 'spinY', speed: (ci % 2 === 0 ? 1 : -1) * (0.9 + ci * 0.25) });
      chipTower.add(cGrp);
    }

    const topDiamond = new THREE.Mesh(new THREE.OctahedronGeometry(1.22, 0), casNeonGold);
    topDiamond.position.y = 4.95;
    chipTower.add(topDiamond);
    landmarkAnimItems.push({ mesh: topDiamond, kind: 'spinY', speed: 2.2 });
    landmarkAnimItems.push({ mesh: topDiamond, kind: 'bob', baseY: 4.95, amp: 0.28, speed: 2.8 });

    // 雙道左右搖擺霓虹探照拱門
    const neonArch1 = new THREE.Mesh(new THREE.TorusGeometry(4.1, 0.18, 10, 36, Math.PI), casNeonCyan);
    neonArch1.position.y = 1.4;
    chipTower.add(neonArch1);
    landmarkAnimItems.push({ mesh: neonArch1, kind: 'swayZ', speed: 1.6, amp: 0.22 });

    const neonArch2 = new THREE.Mesh(new THREE.TorusGeometry(4.65, 0.16, 10, 36, Math.PI), casNeonPink);
    neonArch2.position.y = 1.4; neonArch2.rotation.y = Math.PI / 2;
    chipTower.add(neonArch2);
    landmarkAnimItems.push({ mesh: neonArch2, kind: 'swayX', speed: 1.4, amp: 0.22, phase: 1.2 });

    // 6 顆公轉浮空 3D 幸運巨骰與黃金籌碼！
    for (let oi = 0; oi < 6; oi++) {
      const orbObj = oi % 2 === 0
        ? new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.75, 0.75), casWhiteMat)
        : new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.18, 16), casRimMat);
      if (oi % 2 === 1) orbObj.rotation.x = Math.PI / 2;
      chipTower.add(orbObj);
      landmarkAnimItems.push({ mesh: orbObj, kind: 'orbit', cx: 0, cy: 3.4, cz: 0, radius: 4.35, speed: 1.25, phase: (oi / 6) * Math.PI * 2, bobAmp: 0.55, bobSpeed: 2.6 });
      landmarkAnimItems.push({ mesh: orbObj, kind: 'spinY', speed: 2.8 });
    }
    casinoRealm.add(chipTower);

    // 四角落霓虹幸運燈塔柱
    [[5.5, 5.5], [-5.5, 5.5], [5.5, -5.5], [-5.5, -5.5]].forEach(([px, pz], idxC) => {
      const pPost = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 3.2, 10), casRimMat);
      pPost.position.set(px, 1.65, pz); casinoRealm.add(pPost);
      const pTop = new THREE.Mesh(new THREE.OctahedronGeometry(0.52, 0), idxC % 2 === 0 ? casNeonPink : casNeonCyan);
      pTop.position.set(px, 3.55, pz); casinoRealm.add(pTop);
      landmarkAnimItems.push({ mesh: pTop, kind: 'spinY', speed: 2.4 });
      landmarkAnimItems.push({ mesh: pTop, kind: 'pulse', speed: 3.6, phase: idxC * 1.1, amp: 0.25 });
    });

    const casinoSign = makeTextSprite('🎰 皇家不夜城賭場・霓虹狂歡', '#fef08a', '#7e22ce');
    casinoSign.position.set(0, 9.4, 0);
    casinoSign.scale.set(10.6, 1.8, 1);
    casinoRealm.add(casinoSign);
    if (isRealmVisible3D('casino')) boardGroup.add(casinoRealm);

    // ========== 東北側：🏛️ v14.2.0 遠古神廟（神秘宏偉・太古玄武岩階梯金字塔＋8座巨石陣＋幽光火盆＋三重青銅渾天儀＋浮空符文碎石！） ==========
    const templeRealm = new THREE.Group();
    const temX = outerR * 0.78;
    const temZ = -outerR * 0.78;
    islandCenters.temple = { x: temX, z: temZ };
    templeRealm.position.set(temX, 0, temZ);

    const temBasaltMat = new THREE.MeshStandardMaterial({ color: 0x1c212b, roughness: 0.84, metalness: 0.14 });
    const temObsidian  = new THREE.MeshStandardMaterial({ color: 0x0d111a, roughness: 0.35, metalness: 0.45 });
    const temSandstone = new THREE.MeshStandardMaterial({ color: 0x6b6357, roughness: 0.88, metalness: 0.06 });
    const temMossStone = new THREE.MeshStandardMaterial({ color: 0x4b5749, roughness: 0.90, metalness: 0.05 });
    const temBronzeMat = new THREE.MeshStandardMaterial({ color: 0xb45309, metalness: 0.76, roughness: 0.34 });
    const temOldGold   = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.82, roughness: 0.28 });
    const temMysticTeal = new THREE.MeshStandardMaterial({ color: 0x2dd4bf, emissive: 0x0f766e, emissiveIntensity: 1.15, roughness: 0.25 });
    const temSpiritAmber = new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xb45309, emissiveIntensity: 1.20, roughness: 0.2 });

    // 1. 粗獷太古玄武岩圓盤 ＋ 斑駁青銅古環 ＋ 緩慢旋轉深邃符文陣
    const temBase = new THREE.Mesh(new THREE.CylinderGeometry(16.6, 14.4, 1.55, 24), temBasaltMat);
    temBase.position.y = -0.78; temBase.receiveShadow = true;
    templeRealm.add(temBase);

    const temOuterRing = new THREE.Mesh(new THREE.TorusGeometry(16.45, 0.38, 10, 32), temBronzeMat);
    temOuterRing.rotation.x = Math.PI / 2; temOuterRing.position.y = 0.06;
    templeRealm.add(temOuterRing);

    const temRuneRing = new THREE.Mesh(new THREE.TorusGeometry(8.5, 0.16, 8, 32), temMysticTeal);
    temRuneRing.rotation.x = Math.PI / 2; temRuneRing.position.y = 0.08;
    templeRealm.add(temRuneRing);
    landmarkAnimItems.push({ mesh: temRuneRing, kind: 'spinZ', speed: 0.28 });

    // 2. 外環 6 座太古巨石陣（精準錯開 6 座神殿祭壇各 30° 中點位置，六角對稱且 0% 穿模！）
    for (let mi = 0; mi < 6; mi++) {
      const ma = (mi / 6) * Math.PI * 2;
      const mx = Math.cos(ma) * 14.85;
      const mz = Math.sin(ma) * 14.85;
      const monoGrp = new THREE.Group();
      monoGrp.position.set(mx, 0, mz);
      monoGrp.rotation.y = -ma + Math.PI / 2;
      const hMono = 3.3 + (mi % 2) * 0.85;
      const slab = new THREE.Mesh(new THREE.BoxGeometry(1.18, hMono, 0.72), mi % 2 === 0 ? temSandstone : temMossStone);
      slab.position.y = hMono / 2;
      slab.rotation.z = (mi % 2 === 0 ? 0.05 : -0.05);
      slab.castShadow = true;
      monoGrp.add(slab);
      // 石碑正反面嵌入神秘微光符文線
      const runeSlit = new THREE.Mesh(new THREE.BoxGeometry(0.14, hMono * 0.56, 0.78), mi % 2 === 0 ? temMysticTeal : temSpiritAmber);
      runeSlit.position.y = hMono * 0.52;
      runeSlit.rotation.z = slab.rotation.z;
      monoGrp.add(runeSlit);
      // 偶數石碑頂部加蓋厚重古石門楣
      if (mi % 2 === 0) {
        const cap = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.44, 0.96), temBasaltMat);
        cap.position.y = hMono + 0.16;
        monoGrp.add(cap);
      }
      templeRealm.add(monoGrp);
    }

    // 3. 中央宏偉【三層太古階梯金字塔神殿（Ziggurat）】＋ 四面登頂古石階 ＋ 四角幽火青銅鼎！
    const templeSpire = new THREE.Group();
    const zig1 = new THREE.Mesh(new THREE.BoxGeometry(8.2, 1.25, 8.2), temSandstone);
    zig1.position.y = 0.62; zig1.receiveShadow = true; zig1.castShadow = true; templeSpire.add(zig1);
    const zig1Trim = new THREE.Mesh(new THREE.BoxGeometry(8.45, 0.18, 8.45), temBronzeMat);
    zig1Trim.position.y = 1.26; templeSpire.add(zig1Trim);

    const zig2 = new THREE.Mesh(new THREE.BoxGeometry(6.2, 1.35, 6.2), temMossStone);
    zig2.position.y = 1.92; zig2.castShadow = true; templeSpire.add(zig2);
    const zig2Trim = new THREE.Mesh(new THREE.BoxGeometry(6.45, 0.18, 6.45), temBronzeMat);
    zig2Trim.position.y = 2.62; templeSpire.add(zig2Trim);

    const zig3 = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.35, 4.4), temBasaltMat);
    zig3.position.y = 3.28; zig3.castShadow = true; templeSpire.add(zig3);
    const zig3Trim = new THREE.Mesh(new THREE.BoxGeometry(4.65, 0.20, 4.65), temOldGold);
    zig3Trim.position.y = 3.98; templeSpire.add(zig3Trim);

    // 四面貫穿三層的莊嚴石階
    for (let si = 0; si < 4; si++) {
      const sa = (si / 4) * Math.PI * 2;
      const stair = new THREE.Mesh(new THREE.BoxGeometry(1.75, 4.2, 1.55), temSandstone);
      stair.position.set(Math.sin(sa) * 3.55, 1.75, Math.cos(sa) * 3.55);
      stair.rotation.y = sa;
      stair.rotation.x = -0.58;
      templeSpire.add(stair);
    }

    // 神殿四角刻紋巨柱 ＋ 跳動幽火青銅祭壇鼎
    [[-3.6, -3.6], [3.6, -3.6], [-3.6, 3.6], [3.6, 3.6]].forEach(([px, pz], idxT) => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.48, 3.6, 8), temSandstone);
      col.position.set(px, 1.85, pz); col.castShadow = true; templeSpire.add(col);
      const brazier = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.36, 0.45, 8), temBronzeMat);
      brazier.position.set(px, 3.85, pz); templeSpire.add(brazier);
      const spiritFlame = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), idxT % 2 === 0 ? temMysticTeal : temSpiritAmber);
      spiritFlame.position.set(px, 4.48, pz); templeSpire.add(spiritFlame);
      landmarkAnimItems.push({ mesh: spiritFlame, kind: 'bob', baseY: 4.48, amp: 0.20, speed: 2.6, phase: idxT * 1.4 });
      landmarkAnimItems.push({ mesh: spiritFlame, kind: 'spinY', speed: 2.0 });
    });

    // 4. 頂端敬畏核心：懸浮太古黑曜神碑 ＋ 三重反向旋轉青銅星象渾天儀 ＋ 柔和神秘光柱 ＋ 6 塊公轉符文碎石！
    const sacredBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.75, 1.55, 9.5, 16, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x14b8a6, transparent: true, opacity: 0.18, side: THREE.DoubleSide })
    );
    sacredBeam.position.y = 8.4;
    templeSpire.add(sacredBeam);
    landmarkAnimItems.push({ mesh: sacredBeam, kind: 'pulse', speed: 1.6, amp: 0.14 });

    const relicCore = new THREE.Group();
    relicCore.position.y = 6.75;
    const obsMonolith = new THREE.Mesh(new THREE.OctahedronGeometry(1.28, 0), temObsidian);
    obsMonolith.scale.set(0.72, 1.65, 0.72);
    relicCore.add(obsMonolith);
    const runeCoreBand = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.09, 8, 24), temMysticTeal);
    runeCoreBand.rotation.x = Math.PI / 2;
    relicCore.add(runeCoreBand);
    landmarkAnimItems.push({ mesh: relicCore, kind: 'spinY', speed: 0.85 });
    landmarkAnimItems.push({ mesh: relicCore, kind: 'bob', baseY: 6.75, amp: 0.35, speed: 1.8 });
    templeSpire.add(relicCore);

    // 三重反向旋轉古老青銅星象渾天儀
    const armRing1 = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.12, 10, 36), temBronzeMat);
    armRing1.position.y = 6.75; armRing1.rotation.x = Math.PI * 0.32;
    templeSpire.add(armRing1);
    landmarkAnimItems.push({ mesh: armRing1, kind: 'spinY', speed: 0.95 });

    const armRing2 = new THREE.Mesh(new THREE.TorusGeometry(2.85, 0.10, 10, 36), temOldGold);
    armRing2.position.y = 6.75; armRing2.rotation.z = Math.PI * 0.28;
    templeSpire.add(armRing2);
    landmarkAnimItems.push({ mesh: armRing2, kind: 'spinX', speed: -0.78 });

    const armRing3 = new THREE.Mesh(new THREE.TorusGeometry(3.35, 0.08, 8, 36), temMysticTeal);
    armRing3.position.y = 6.75; armRing3.rotation.y = Math.PI * 0.2;
    templeSpire.add(armRing3);
    landmarkAnimItems.push({ mesh: armRing3, kind: 'spinZ', speed: 0.55 });

    // 6 塊緩慢公轉的懸浮遠古符文石塊
    for (let ri = 0; ri < 6; ri++) {
      const shard = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), ri % 2 === 0 ? temBasaltMat : temBronzeMat);
      templeSpire.add(shard);
      landmarkAnimItems.push({ mesh: shard, kind: 'orbit', cx: 0, cy: 5.8, cz: 0, radius: 4.5, speed: 0.55, phase: (ri / 6) * Math.PI * 2, bobAmp: 0.45, bobSpeed: 1.7 });
      landmarkAnimItems.push({ mesh: shard, kind: 'spinY', speed: 1.3 });
    }
    templeRealm.add(templeSpire);

    const templeSign = makeTextSprite('🏛️ 遠古神廟・太古紀元聖殿', '#fef3c7', '#1e293b');
    templeSign.position.set(0, 11.4, 0);
    templeSign.scale.set(10.8, 1.85, 1);
    templeRealm.add(templeSign);
    if (isRealmVisible3D('temple')) boardGroup.add(templeRealm);

    // ========== 西南側：🏦 v14.2.0 動態皇家中央銀行・金融特區（旋轉金庫大門＋8柱羅馬穹頂＋4座金條塔全息環＋6塊公轉金條＋雙星環巨幣！） ==========
    const bankRealm = new THREE.Group();
    const bnkX = -outerR * 0.78;
    const bnkZ = outerR * 0.78;
    islandCenters.bank = { x: bnkX, z: bnkZ };
    bankRealm.position.set(bnkX, 0, bnkZ);

    const bnkDeckMat    = new THREE.MeshStandardMaterial({ color: 0x0a2e25, roughness: 0.40, metalness: 0.34 });
    const bnkEmeraldMat = new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x059669, emissiveIntensity: 0.85, roughness: 0.22 });
    const bnkEmeraldGlow = new THREE.MeshBasicMaterial({ color: 0x34d399 });
    const bnkGoldMat    = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.84, roughness: 0.18 });
    const bnkMarbleMat  = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.36 });
    const bnkWinGlow    = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 0.95 });

    const bnkBase = new THREE.Mesh(new THREE.CylinderGeometry(16.6, 14.8, 1.35, 44), bnkDeckMat);
    bnkBase.position.y = -0.68; bnkBase.receiveShadow = true;
    bankRealm.add(bnkBase);

    const bnkOuterRing = new THREE.Mesh(new THREE.TorusGeometry(16.5, 0.36, 12, 52), bnkGoldMat);
    bnkOuterRing.rotation.x = Math.PI / 2; bnkOuterRing.position.y = 0.06;
    bankRealm.add(bnkOuterRing);

    // 雙層反向旋轉翡翠金金融資金流環
    const bnkInnerRing1 = new THREE.Mesh(new THREE.TorusGeometry(8.3, 0.18, 10, 40), bnkEmeraldGlow);
    bnkInnerRing1.rotation.x = Math.PI / 2; bnkInnerRing1.position.y = 0.08;
    bankRealm.add(bnkInnerRing1);
    landmarkAnimItems.push({ mesh: bnkInnerRing1, kind: 'spinZ', speed: 0.65 });

    const bnkInnerRing2 = new THREE.Mesh(new THREE.TorusGeometry(6.4, 0.14, 10, 36), bnkGoldMat);
    bnkInnerRing2.rotation.x = Math.PI / 2; bnkInnerRing2.position.y = 0.10;
    bankRealm.add(bnkInnerRing2);
    landmarkAnimItems.push({ mesh: bnkInnerRing2, kind: 'spinZ', speed: -0.95 });

    // 中央宏偉羅馬圓頂央行總部 ＋ 正面旋轉圓形金庫大門轉盤 ＋ 雙星環巨幣 ＋ 6塊公轉金條！
    const bankHall = new THREE.Group();
    const bnkStep1 = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 5.4, 0.55, 16), bnkMarbleMat);
    bnkStep1.position.y = 0.28; bnkStep1.receiveShadow = true; bankHall.add(bnkStep1);
    const bnkStep2 = new THREE.Mesh(new THREE.CylinderGeometry(4.1, 4.5, 0.45, 16), bnkGoldMat);
    bnkStep2.position.y = 0.78; bankHall.add(bnkStep2);

    const bnkCore = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.4, 3.1, 16), bnkMarbleMat);
    bnkCore.position.y = 2.55; bnkCore.castShadow = true; bankHall.add(bnkCore);

    // 8 根帶金頂的羅馬大理石巨柱 ＋ 發光金庫窗
    for (let ci = 0; ci < 8; ci++) {
      const a = (ci / 8) * Math.PI * 2;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 3.3, 12), bnkMarbleMat);
      col.position.set(Math.cos(a) * 3.65, 2.65, Math.sin(a) * 3.65);
      col.castShadow = true;
      bankHall.add(col);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.26, 0.22, 12), bnkGoldMat);
      cap.position.set(Math.cos(a) * 3.65, 4.35, Math.sin(a) * 3.65);
      bankHall.add(cap);
      if (ci % 2 === 1) {
        const win = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.35, 0.22), bnkWinGlow);
        win.position.set(Math.cos(a) * 3.25, 2.65, Math.sin(a) * 3.25);
        win.rotation.y = -a + Math.PI / 2;
        bankHall.add(win);
      }
    }

    // 正面超顯眼【旋轉機械黃金金庫大門輪盤】！
    const vaultDoorRim = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.16, 10, 28), bnkGoldMat);
    vaultDoorRim.position.set(0, 2.35, 3.42); bankHall.add(vaultDoorRim);
    const vaultWheel = new THREE.Group();
    vaultWheel.position.set(0, 2.35, 3.55);
    const vwHub = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 16), bnkEmeraldMat);
    vwHub.rotation.x = Math.PI / 2; vaultWheel.add(vwHub);
    for (let sp = 0; sp < 4; sp++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.15, 0.14), bnkGoldMat);
      spoke.rotation.z = (sp / 4) * Math.PI;
      vaultWheel.add(spoke);
    }
    landmarkAnimItems.push({ mesh: vaultWheel, kind: 'spinZ', speed: 1.45 });
    bankHall.add(vaultWheel);

    // 屋頂翡翠金大穹頂
    const bnkEave = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.0, 0.36, 16), bnkGoldMat);
    bnkEave.position.y = 4.45; bankHall.add(bnkEave);
    const bnkDome = new THREE.Mesh(new THREE.SphereGeometry(2.95, 22, 14, 0, Math.PI * 2, 0, Math.PI / 2), bnkGoldMat);
    bnkDome.position.y = 4.58; bnkDome.castShadow = true; bankHall.add(bnkDome);

    // 穹頂旋轉巨型金幣 ＋ 雙重反向金融星環
    const bnkCoin = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.42, 0.28, 24), bnkGoldMat);
    bnkCoin.rotation.x = Math.PI / 2; bnkCoin.position.y = 8.05;
    bankHall.add(bnkCoin);
    landmarkAnimItems.push({ mesh: bnkCoin, kind: 'spinY', speed: 1.9 });
    landmarkAnimItems.push({ mesh: bnkCoin, kind: 'bob', baseY: 8.05, amp: 0.24, speed: 2.5 });

    const bnkTicker1 = new THREE.Mesh(new THREE.TorusGeometry(2.45, 0.12, 10, 32), bnkEmeraldGlow);
    bnkTicker1.position.y = 8.05; bnkTicker1.rotation.x = Math.PI * 0.34;
    bankHall.add(bnkTicker1);
    landmarkAnimItems.push({ mesh: bnkTicker1, kind: 'spinY', speed: -1.6 });

    const bnkTicker2 = new THREE.Mesh(new THREE.TorusGeometry(3.05, 0.10, 10, 32), bnkGoldMat);
    bnkTicker2.position.y = 8.05; bnkTicker2.rotation.z = Math.PI * 0.26;
    bankHall.add(bnkTicker2);
    landmarkAnimItems.push({ mesh: bnkTicker2, kind: 'spinX', speed: 1.25 });

    // 6 塊公轉發光黃金金條環繞央行穹頂！
    for (let gi = 0; gi < 6; gi++) {
      const ingot = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.34, 0.46), bnkGoldMat);
      bankHall.add(ingot);
      landmarkAnimItems.push({ mesh: ingot, kind: 'orbit', cx: 0, cy: 6.2, cz: 0, radius: 4.45, speed: 1.05, phase: (gi / 6) * Math.PI * 2, bobAmp: 0.42, bobSpeed: 2.2 });
      landmarkAnimItems.push({ mesh: ingot, kind: 'spinY', speed: 2.1 });
    }
    bankRealm.add(bankHall);

    // 4 座角落金條寶庫信標塔（全息翡翠光環旋轉＋閃爍燈塔）
    [[5.8, 5.8], [-5.8, 5.8], [5.8, -5.8], [-5.8, -5.8]].forEach(([px, pz], idxB) => {
      const tGrp = new THREE.Group();
      tGrp.position.set(px, 0.1, pz);
      const tBase = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.95, 1.15, 8), bnkMarbleMat);
      tBase.position.y = 0.58; tGrp.add(tBase);
      const tIngot = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.48, 0.62), bnkGoldMat);
      tIngot.position.y = 1.42; tGrp.add(tIngot);
      const tHalo = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.08, 8, 22), bnkEmeraldGlow);
      tHalo.rotation.x = Math.PI / 2; tHalo.position.y = 2.05; tGrp.add(tHalo);
      landmarkAnimItems.push({ mesh: tHalo, kind: 'spinZ', speed: 1.8 });
      landmarkAnimItems.push({ mesh: tHalo, kind: 'bob', baseY: 2.05, amp: 0.25, speed: 2.4, phase: idxB * 1.2 });
      const tOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), bnkGoldMat);
      tOrb.position.y = 2.68; tGrp.add(tOrb);
      landmarkAnimItems.push({ mesh: tOrb, kind: 'spinY', speed: 2.3 });
      landmarkAnimItems.push({ mesh: tOrb, kind: 'blink', speed: 3.4, phase: idxB * 1.4, minScale: 0.78, maxScale: 1.24 });
      bankRealm.add(tGrp);
    });

    const bankSign = makeTextSprite('🏦 皇家中央銀行・動態金融樞紐', '#fef08a', '#047857');
    bankSign.position.set(0, 10.8, 0);
    bankSign.scale.set(10.8, 1.85, 1);
    bankRealm.add(bankSign);
    if (isRealmVisible3D('bank')) boardGroup.add(bankRealm);

    // ========== 東南側：⚔️ v15.3.0 史詩羅馬大競技場浮空島（黑曜熔岩浮島＋12 拱門雙層圓形鬥獸場看台＋淨空決鬥沙地符陣＋4 聖火台＋8 羅馬軍旗＋高空巨劍戰盾聖環！） ==========
    const arenaRealm = new THREE.Group();
    const arnX = outerR * 0.78;
    const arnZ = outerR * 0.78;
    arenaCenterPos = { x: arnX, z: arnZ };
    islandCenters.arena = { x: arnX, z: arnZ };
    islandCenters.rich = { x: -outerR, z: 0 };
    islandCenters.hell = { x: outerR, z: 0 };
    arenaRealm.position.set(arnX, 0, arnZ);

    const arnObsMat     = getSharedStdMat({ color: 0x1c1210, roughness: 0.78, metalness: 0.25 });
    const arnDeckMat    = getSharedStdMat({ color: 0x2b1610, roughness: 0.55, metalness: 0.28 });
    const arnStoneMat   = getSharedStdMat({ color: 0xe7d6b8, roughness: 0.52, metalness: 0.08 });
    const arnStoneDark  = getSharedStdMat({ color: 0xbda582, roughness: 0.65 });
    const arnSandMat    = getSharedStdMat({ color: 0xdeb887, roughness: 0.85 });
    const arnBronzeMat  = getSharedStdMat({ color: 0x92400e, metalness: 0.76, roughness: 0.28 });
    const arnGoldMat    = getSharedStdMat({ color: 0xfacc15, metalness: 0.86, roughness: 0.16 });
    const arnCrimsonMat = getSharedStdMat({ color: 0xb91c1c, roughness: 0.42 });
    const arnLavaMat    = getSharedStdMat({ color: 0xff4500, emissive: 0xea580c, emissiveIntensity: 1.2 });
    const arnFlameMat   = getSharedStdMat({ color: 0xfde047, emissive: 0xf97316, emissiveIntensity: 1.25 });
    const arnSteelMat   = getSharedStdMat({ color: 0xe2e8f0, metalness: 0.90, roughness: 0.14 });

    const arnRock = new THREE.Mesh(new THREE.CylinderGeometry(16.8, 8.6, 5.4, 20), arnObsMat);
    arnRock.position.y = -3.1; arenaRealm.add(arnRock);
    for (let ri = 0; ri < 6; ri++) {
      const ra = (ri / 6) * Math.PI * 2;
      const spk = new THREE.Mesh(new THREE.ConeGeometry(1.1, 4.0 + (ri % 2) * 1.4, 6), ri % 2 === 0 ? arnObsMat : arnLavaMat);
      spk.rotation.x = Math.PI;
      spk.position.set(Math.cos(ra) * 10.6, -5.2, Math.sin(ra) * 10.6);
      arenaRealm.add(spk);
    }

    const arnBase = new THREE.Mesh(new THREE.CylinderGeometry(16.8, 17.0, 0.56, 48), arnDeckMat);
    arnBase.position.y = -0.26; arnBase.receiveShadow = true; arenaRealm.add(arnBase);

    const arnOuterRing = new THREE.Mesh(new THREE.TorusGeometry(16.75, 0.36, 12, 52), arnLavaMat);
    arnOuterRing.rotation.x = Math.PI / 2; arnOuterRing.position.y = 0.06; arenaRealm.add(arnOuterRing);

    const arnOuterTrack = new THREE.Mesh(
      new THREE.RingGeometry(9.6, 13.8, 48),
      getSharedBasicMat({ color: 0x431407, side: THREE.DoubleSide })
    );
    arnOuterTrack.rotation.x = -Math.PI / 2; arnOuterTrack.position.y = 0.04; arenaRealm.add(arnOuterTrack);

    const sandPit = new THREE.Mesh(new THREE.CylinderGeometry(6.95, 7.15, 0.34, 40), arnSandMat);
    sandPit.position.y = 0.14; sandPit.receiveShadow = true; arenaRealm.add(sandPit);

    const midFightRing = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.09, 8, 32), arnGoldMat);
    midFightRing.rotation.x = Math.PI / 2; midFightRing.position.y = 0.32; arenaRealm.add(midFightRing);
    landmarkAnimItems.push({ mesh: midFightRing, kind: 'spinZ', speed: 0.9 });

    const midFightCross = new THREE.Mesh(new THREE.TorusGeometry(6.65, 0.14, 8, 44), arnCrimsonMat);
    midFightCross.rotation.x = Math.PI / 2; midFightCross.position.y = 0.32; arenaRealm.add(midFightCross);

    [[-5.3, 0x38bdf8], [5.3, 0xef4444]].forEach(([sx, col]) => {
      const standPad = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.09, 8, 24), getSharedBasicMat({ color: col }));
      standPad.rotation.x = Math.PI / 2; standPad.position.set(sx, 0.33, 0);
      arenaRealm.add(standPad);
    });

    const colosseumGrp = new THREE.Group();
    const archN = 12;
    for (let ai = 0; ai < archN; ai++) {
      const a = (ai / archN) * Math.PI * 2;
      const isGateSide = (ai === 0 || ai === 6);
      const px = Math.cos(a) * 8.15;
      const pz = Math.sin(a) * 8.15;
      const segGrp = new THREE.Group();
      segGrp.position.set(px, 0.16, pz);
      segGrp.rotation.y = -a + Math.PI / 2;

      [-1.55, 1.55].forEach(cx => {
        const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, isGateSide ? 4.2 : 3.2, 10), arnStoneMat);
        pil.position.set(cx, isGateSide ? 2.1 : 1.6, 0); pil.castShadow = true; segGrp.add(pil);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.24, 0.84), arnGoldMat);
        cap.position.set(cx, isGateSide ? 4.22 : 3.22, 0); segGrp.add(cap);
      });
      const archTop = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.28, 8, 16, Math.PI), arnStoneMat);
      archTop.position.set(0, isGateSide ? 3.05 : 2.15, 0); segGrp.add(archTop);

      if (!isGateSide) {
        const tier1 = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.72, 1.45), arnStoneDark);
        tier1.position.set(0, 0.36, -0.35); segGrp.add(tier1);
        const tier2 = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.85, 0.95), arnStoneMat);
        tier2.position.set(0, 1.05, 0.15); segGrp.add(tier2);
        const cornice = new THREE.Mesh(new THREE.BoxGeometry(3.85, 0.36, 1.05), arnStoneMat);
        cornice.position.set(0, 3.45, 0); segGrp.add(cornice);
        const upperL = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 1.85, 8), arnStoneMat);
        upperL.position.set(-1.15, 4.5, 0); segGrp.add(upperL);
        const upperR = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 1.85, 8), arnStoneMat);
        upperR.position.set(1.15, 4.5, 0); segGrp.add(upperR);
        const upperTop = new THREE.Mesh(new THREE.BoxGeometry(3.85, 0.34, 0.92), arnStoneDark);
        upperTop.position.set(0, 5.55, 0); segGrp.add(upperTop);
        const goldRail = new THREE.Mesh(new THREE.BoxGeometry(3.85, 0.16, 0.22), arnGoldMat);
        goldRail.position.set(0, 5.82, -0.35); segGrp.add(goldRail);
      } else {
        const gateLintel = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.58, 1.25), arnBronzeMat);
        gateLintel.position.set(0, 4.6, 0); segGrp.add(gateLintel);
        const gateCrown = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.24, 1.35), arnGoldMat);
        gateCrown.position.set(0, 5.02, 0); segGrp.add(gateCrown);
      }
      colosseumGrp.add(segGrp);
    }

    const topColRing = new THREE.Mesh(new THREE.TorusGeometry(8.15, 0.24, 10, 48), arnGoldMat);
    topColRing.rotation.x = Math.PI / 2; topColRing.position.y = 5.95; colosseumGrp.add(topColRing);

    for (let bi = 0; bi < 4; bi++) {
      const ba = (bi / 4) * Math.PI * 2 + Math.PI / 4;
      const bx = Math.cos(ba) * 8.15, bz = Math.sin(ba) * 8.15;
      const brazier = new THREE.Group();
      brazier.position.set(bx, 6.0, bz);
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.45, 0.85, 10), arnBronzeMat);
      cup.position.y = 0.42; brazier.add(cup);
      const fire1 = new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 0), arnLavaMat);
      fire1.scale.set(0.85, 1.65, 0.85); fire1.position.y = 1.45; brazier.add(fire1);
      const fire2 = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), arnFlameMat);
      fire2.scale.set(0.8, 1.5, 0.8); fire2.position.y = 1.75; brazier.add(fire2);
      landmarkAnimItems.push({ mesh: fire1, kind: 'bob', baseY: 1.45, amp: 0.25, speed: 4.2, phase: bi * 1.5 });
      landmarkAnimItems.push({ mesh: fire1, kind: 'spinY', speed: 2.6 });
      landmarkAnimItems.push({ mesh: fire2, kind: 'pulse', speed: 4.8, amp: 0.22 });
      colosseumGrp.add(brazier);
    }

    for (let fi = 0; fi < 8; fi++) {
      const fa = (fi / 8) * Math.PI * 2 + Math.PI / 8;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.6, 6), arnGoldMat);
      pole.position.set(Math.cos(fa) * 8.65, 7.1, Math.sin(fa) * 8.65);
      colosseumGrp.add(pole);
      const flag = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.35, 0.82), fi % 2 === 0 ? arnCrimsonMat : arnGoldMat);
      flag.position.set(Math.cos(fa) * 8.65, 7.65, Math.sin(fa) * 8.65);
      flag.rotation.y = -fa;
      colosseumGrp.add(flag);
      landmarkAnimItems.push({ mesh: flag, kind: 'swayZ', speed: 3.2, amp: 0.16 });
    }
    arenaRealm.add(colosseumGrp);

    const arenaSkyMon = new THREE.Group();
    arenaSkyMon.position.set(0, 8.6, 0);
    [-0.52, 0.52].forEach(ang => {
      const sword = new THREE.Group();
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.34, 4.4, 0.10), arnSteelMat);
      blade.position.y = 0.65; sword.add(blade);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.72, 4), arnSteelMat);
      tip.rotation.y = Math.PI / 4; tip.position.y = 3.20; sword.add(tip);
      const guard = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.22, 0.26), arnGoldMat);
      guard.position.y = -1.55; sword.add(guard);
      const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.95, 8), arnCrimsonMat);
      hilt.position.y = -2.12; sword.add(hilt);
      const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), arnGoldMat);
      pommel.position.y = -2.68; sword.add(pommel);
      sword.rotation.z = ang;
      arenaSkyMon.add(sword);
    });
    const shieldBody = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.42, 0.22, 16), arnCrimsonMat);
    shieldBody.rotation.x = Math.PI / 2; arenaSkyMon.add(shieldBody);
    const shieldRim = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.14, 10, 28), arnGoldMat);
    arenaSkyMon.add(shieldRim);
    const shieldBoss = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 0), arnFlameMat);
    shieldBoss.position.z = 0.22; arenaSkyMon.add(shieldBoss);
    landmarkAnimItems.push({ mesh: arenaSkyMon, kind: 'spinY', speed: 0.75 });
    landmarkAnimItems.push({ mesh: arenaSkyMon, kind: 'bob', baseY: 8.6, amp: 0.35, speed: 2.2 });
    arenaRealm.add(arenaSkyMon);

    const arnSkyR1 = new THREE.Mesh(new THREE.TorusGeometry(3.45, 0.12, 8, 36), arnLavaMat);
    arnSkyR1.position.y = 8.6; arnSkyR1.rotation.x = Math.PI * 0.36; arenaRealm.add(arnSkyR1);
    landmarkAnimItems.push({ mesh: arnSkyR1, kind: 'spinY', speed: 1.6 });
    const arnSkyR2 = new THREE.Mesh(new THREE.TorusGeometry(4.05, 0.09, 8, 36), arnGoldMat);
    arnSkyR2.position.y = 8.6; arnSkyR2.rotation.z = Math.PI * 0.28; arenaRealm.add(arnSkyR2);
    landmarkAnimItems.push({ mesh: arnSkyR2, kind: 'spinX', speed: -1.25 });

    const arenaSign = makeTextSprite('⚔️ 羅馬決鬥大競技場', '#fef08a', '#991b1b');
    arenaSign.position.set(0, 13.6, 0);
    arenaSign.scale.set(10.6, 1.82, 1);
    arenaRealm.add(arenaSign);
    if (isRealmVisible3D('arena')) boardGroup.add(arenaRealm);

    // ========== 正北側：🏯 v15.3.0 聚富第・本島（浮空紫禁鎏金天宮＋4道發光液態金瀑＋飛簷重閣＋帝王牌坊＋九芒金輪王座＆島主翊比丫丫！） ==========
    const northSouthR = outerR + 3.2;
    const vaultRealm = new THREE.Group();
    vaultRealm.position.set(0, 0, -northSouthR);
    islandCenters.vault_island = { x: 0, z: -northSouthR };

    const vDeckMat    = getSharedStdMat({ color: 0x3b1219, roughness: 0.42, metalness: 0.30 });
    const vCliffMat   = getSharedStdMat({ color: 0x451a14, roughness: 0.72 });
    const vIvoryMat   = getSharedStdMat({ color: 0xfff8e7, roughness: 0.26, metalness: 0.08 });
    const vMarbleMat  = getSharedStdMat({ color: 0xfef3c7, roughness: 0.28, metalness: 0.12 });
    const vGoldMat    = getSharedStdMat({ color: 0xffd700, metalness: 0.88, roughness: 0.14 });
    const vGoldRich   = getSharedStdMat({ color: 0xd97706, metalness: 0.78, roughness: 0.22 });
    const vRedMat     = getSharedStdMat({ color: 0xb91c1c, roughness: 0.38, metalness: 0.14 });
    const vCarpetMat  = getSharedStdMat({ color: 0xdc2626, roughness: 0.58 });
    const vJadeMat    = getSharedStdMat({ color: 0x10b981, emissive: 0x047857, emissiveIntensity: 0.55, roughness: 0.22 });
    const vWinGlowMat = getSharedStdMat({ color: 0xfff3b0, emissive: 0xffb703, emissiveIntensity: 1.15 });
    const vGlowMat    = getSharedBasicMat({ color: 0xfde047 });
    const vGemMat     = getSharedStdMat({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.95, metalness: 0.45, roughness: 0.10 });
    const vCloudMat   = getSharedStdMat({ color: 0xf8fafc, roughness: 0.65 });

    const vRock = new THREE.Mesh(new THREE.CylinderGeometry(16.2, 8.2, 5.8, 24), vCliffMat);
    vRock.position.y = -3.4; vaultRealm.add(vRock);
    for (let ci = 0; ci < 8; ci++) {
      const ca = (ci / 8) * Math.PI * 2;
      const crys = new THREE.Mesh(new THREE.ConeGeometry(0.95, 3.8 + (ci % 2) * 1.4, 6), ci % 2 === 0 ? vGoldMat : vGemMat);
      crys.rotation.x = Math.PI;
      crys.position.set(Math.cos(ca) * 10.4, -5.2, Math.sin(ca) * 10.4);
      vaultRealm.add(crys);
      const cld = new THREE.Mesh(new THREE.SphereGeometry(2.2, 12, 10), vCloudMat);
      cld.scale.set(1.45, 0.52, 1.12);
      cld.position.set(Math.cos(ca + 0.35) * 15.6, -1.5, Math.sin(ca + 0.35) * 15.6);
      vaultRealm.add(cld);
    }

    [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5].forEach((wa, wIdx) => {
      const wfGrp = new THREE.Group();
      wfGrp.position.set(Math.cos(wa) * 15.65, -0.1, Math.sin(wa) * 15.65);
      wfGrp.rotation.y = -wa + Math.PI / 2;
      const spout = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.45, 1.2), vGoldMat);
      spout.position.y = 0.25; wfGrp.add(spout);
      const stream = new THREE.Mesh(
        new THREE.BoxGeometry(1.45, 6.2, 0.22),
        getSharedBasicMat({ color: 0xfde047, transparent: true, opacity: 0.78 })
      );
      stream.position.set(0, -3.0, 0.48); wfGrp.add(stream);
      landmarkAnimItems.push({ mesh: stream, kind: 'bob', baseY: -3.0, amp: 0.22, speed: 3.6 + wIdx * 0.35 });
      const mist = new THREE.Mesh(new THREE.SphereGeometry(1.15, 10, 8), vGlowMat);
      mist.scale.set(1.3, 0.45, 0.9); mist.position.set(0, -6.0, 0.48); wfGrp.add(mist);
      vaultRealm.add(wfGrp);
    });

    const vBase = new THREE.Mesh(new THREE.CylinderGeometry(16.0, 15.2, 1.05, 48), vDeckMat);
    vBase.position.y = -0.52; vBase.receiveShadow = true; vaultRealm.add(vBase);
    const vUpperTrim = new THREE.Mesh(new THREE.CylinderGeometry(15.2, 15.5, 0.24, 48), vMarbleMat);
    vUpperTrim.position.y = 0.08; vUpperTrim.receiveShadow = true; vaultRealm.add(vUpperTrim);
    const vOuterRing = new THREE.Mesh(new THREE.TorusGeometry(15.95, 0.38, 12, 56), vGoldMat);
    vOuterRing.rotation.x = Math.PI / 2; vOuterRing.position.y = 0.10; vaultRealm.add(vOuterRing);
    const vInnerRing = new THREE.Mesh(new THREE.TorusGeometry(8.6, 0.20, 10, 48), vGlowMat);
    vInnerRing.rotation.x = Math.PI / 2; vInnerRing.position.y = 0.22; vaultRealm.add(vInnerRing);
    landmarkAnimItems.push({ mesh: vInnerRing, kind: 'spinZ', speed: 0.45 });

    [[-6.3, -4.8], [6.3, -4.8], [-6.5, 3.0], [6.5, 3.0]].forEach(([bx, bz], idxB) => {
      const bGrp = new THREE.Group();
      bGrp.position.set(bx, 0.20, bz);
      const bPed = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.25, 0.85, 8), vIvoryMat);
      bPed.position.y = 0.42; bGrp.add(bPed);
      const bTripod = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 0.78, 0.82, 12), vGoldRich);
      bTripod.position.y = 1.25; bGrp.add(bTripod);
      const bLip = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.14, 8, 20), vGoldMat);
      bLip.rotation.x = Math.PI / 2; bLip.position.y = 1.66; bGrp.add(bLip);
      const bFlame = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 0), vWinGlowMat);
      bFlame.scale.set(0.85, 1.5, 0.85); bFlame.position.y = 2.38; bGrp.add(bFlame);
      landmarkAnimItems.push({ mesh: bFlame, kind: 'bob', baseY: 2.38, amp: 0.24, speed: 3.4, phase: idxB * 1.3 });
      landmarkAnimItems.push({ mesh: bFlame, kind: 'spinY', speed: 2.5 });
      vaultRealm.add(bGrp);
    });

    const archGate = new THREE.Group();
    archGate.position.set(0, 0.20, 8.95);
    [-2.55, -1.15, 1.15, 2.55].forEach((px, pI) => {
      const h = (pI === 1 || pI === 2) ? 3.8 : 2.95;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, h, 10), vRedMat);
      col.position.set(px, h / 2, 0); col.castShadow = true; archGate.add(col);
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.36, 0.58), vIvoryMat);
      base.position.set(px, 0.18, 0); archGate.add(base);
    });
    const midRoof = new THREE.Mesh(new THREE.ConeGeometry(2.15, 0.85, 4), vGoldMat);
    midRoof.rotation.y = Math.PI / 4; midRoof.scale.set(1.25, 1, 0.58); midRoof.position.set(0, 4.18, 0); archGate.add(midRoof);
    [-1.85, 1.85].forEach(sx => {
      const sideRoof = new THREE.Mesh(new THREE.ConeGeometry(1.25, 0.62, 4), vGoldMat);
      sideRoof.rotation.y = Math.PI / 4; sideRoof.scale.set(1.15, 1, 0.58); sideRoof.position.set(sx, 3.25, 0); archGate.add(sideRoof);
    });
    const plaque = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.56, 0.18), vRedMat);
    plaque.position.set(0, 3.38, 0.08); archGate.add(plaque);
    const plaqueFrame = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.66, 0.12), vGoldMat);
    plaqueFrame.position.set(0, 3.38, 0.04); archGate.add(plaqueFrame);
    vaultRealm.add(archGate);

    const vPalace = new THREE.Group();
    vPalace.position.set(0, 0.20, -2.2);

    const st1 = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.36, 8.2), vGoldMat); st1.position.y = 0.18; vPalace.add(st1);
    const st2 = new THREE.Mesh(new THREE.BoxGeometry(11.0, 0.52, 7.6), vIvoryMat); st2.position.y = 0.62; st2.receiveShadow = true; vPalace.add(st2);
    const st3 = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.36, 6.8), vMarbleMat); st3.position.y = 1.06; vPalace.add(st3);

    const vpCarpet = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.58, 10.6), vCarpetMat);
    vpCarpet.position.set(0, 0.30, 5.8); vPalace.add(vpCarpet);
    [-1.42, 1.42].forEach(rx => {
      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.64, 10.6), vGoldMat);
      trim.position.set(rx, 0.32, 5.8); vPalace.add(trim);
    });

    const vpF1 = new THREE.Mesh(new THREE.BoxGeometry(7.0, 2.75, 4.6), vRedMat);
    vpF1.position.y = 2.62; vpF1.castShadow = true; vPalace.add(vpF1);
    const vpF1Band = new THREE.Mesh(new THREE.BoxGeometry(7.24, 0.26, 4.84), vGoldMat);
    vpF1Band.position.y = 1.40; vPalace.add(vpF1Band);

    [-3.15, -2.15, -1.20, 1.20, 2.15, 3.15].forEach(px => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.25, 2.85, 12), vGoldMat);
      col.position.set(px, 2.65, 2.52); col.castShadow = true; vPalace.add(col);
      const colB = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.25, 2.85, 12), vGoldMat);
      colB.position.set(px, 2.65, -2.52); vPalace.add(colB);
    });
    const vpGate = new THREE.Mesh(new THREE.BoxGeometry(1.75, 2.35, 0.36), vGoldRich);
    vpGate.position.set(0, 2.42, 2.32); vPalace.add(vpGate);
    const vpGateGlow = new THREE.Mesh(new THREE.BoxGeometry(1.32, 1.95, 0.42), vWinGlowMat);
    vpGateGlow.position.set(0, 2.38, 2.34); vPalace.add(vpGateGlow);
    [-2.65, -1.68, 1.68, 2.65].forEach(wx => {
      const w1 = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.22, 0.14), vWinGlowMat);
      w1.position.set(wx, 2.68, 2.34); vPalace.add(w1);
      const w1b = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.22, 0.14), vWinGlowMat);
      w1b.position.set(wx, 2.68, -2.34); vPalace.add(w1b);
    });

    const roof1 = new THREE.Mesh(new THREE.ConeGeometry(6.4, 1.45, 4), vGoldMat);
    roof1.rotation.y = Math.PI / 4; roof1.scale.set(1.12, 1, 0.80);
    roof1.position.y = 4.65; roof1.castShadow = true; vPalace.add(roof1);
    const roof1Trim = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.20, 6.6), vJadeMat);
    roof1Trim.position.y = 4.02; vPalace.add(roof1Trim);

    [-4.85, 4.85].forEach((wx, wIdx) => {
      const pav = new THREE.Group();
      pav.position.set(wx, 1.24, -0.15);
      const body = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.54, 2.45, 8), vIvoryMat);
      body.position.y = 1.22; body.castShadow = true; pav.add(body);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(1.56, 1.56, 0.24, 8), vRedMat);
      band.position.y = 0.22; pav.add(band);
      for (let c = 0; c < 4; c++) {
        const a = (c / 4) * Math.PI * 2 + Math.PI / 4;
        const win = new THREE.Mesh(new THREE.BoxGeometry(0.58, 1.05, 0.14), vWinGlowMat);
        win.position.set(Math.cos(a) * 1.42, 1.25, Math.sin(a) * 1.42);
        win.rotation.y = -a + Math.PI / 2; pav.add(win);
      }
      const pRoof1 = new THREE.Mesh(new THREE.ConeGeometry(2.15, 0.95, 8), vGoldMat);
      pRoof1.position.y = 2.85; pav.add(pRoof1);
      const pRoof2 = new THREE.Mesh(new THREE.ConeGeometry(1.55, 0.88, 8), vGoldRich);
      pRoof2.position.y = 3.68; pav.add(pRoof2);
      const pOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), vGlowMat);
      pOrb.position.y = 4.55; pav.add(pOrb);
      landmarkAnimItems.push({ mesh: pOrb, kind: 'spinY', speed: 2.3 });
      landmarkAnimItems.push({ mesh: pOrb, kind: 'bob', baseY: 4.55, amp: 0.18, speed: 2.8, phase: wIdx * 2 });
      vPalace.add(pav);
    });

    const vpF2 = new THREE.Mesh(new THREE.CylinderGeometry(3.25, 3.55, 2.05, 8), vIvoryMat);
    vpF2.position.y = 5.95; vpF2.castShadow = true; vPalace.add(vpF2);
    for (let wi = 0; wi < 8; wi++) {
      const wa = (wi / 8) * Math.PI * 2;
      const w2 = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.05, 0.14), vWinGlowMat);
      w2.position.set(Math.cos(wa) * 3.32, 5.95, Math.sin(wa) * 3.32);
      w2.rotation.y = -wa + Math.PI / 2; vPalace.add(w2);
    }
    const roof2 = new THREE.Mesh(new THREE.ConeGeometry(4.55, 1.35, 8), vGoldMat);
    roof2.position.y = 7.55; roof2.castShadow = true; vPalace.add(roof2);

    const vpF3 = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.35, 1.45, 16), vRedMat);
    vpF3.position.y = 8.65; vPalace.add(vpF3);
    const vpDome = new THREE.Mesh(new THREE.SphereGeometry(2.38, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.56), vGoldMat);
    vpDome.position.y = 9.30; vpDome.castShadow = true; vPalace.add(vpDome);

    const palaceBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 2.5, 13.0, 20, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.14, side: THREE.DoubleSide })
    );
    palaceBeam.position.y = 11.2; vPalace.add(palaceBeam);
    landmarkAnimItems.push({ mesh: palaceBeam, kind: 'pulse', speed: 1.9, amp: 0.10 });

    const vpCrownGrp = new THREE.Group();
    vpCrownGrp.position.y = 11.95;
    vpCrownGrp.add(new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.18, 0.98, 10, 1, true), vGoldMat));
    for (let ci = 0; ci < 8; ci++) {
      const ca = (ci / 8) * Math.PI * 2;
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.70, 4), vGoldMat);
      tip.position.set(Math.cos(ca) * 1.40, 0.76, Math.sin(ca) * 1.40);
      vpCrownGrp.add(tip);
    }
    const crownCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.92, 0), vGemMat);
    crownCore.position.y = 0.45; vpCrownGrp.add(crownCore);
    for (let ii = 0; ii < 8; ii++) {
      const ia = (ii / 8) * Math.PI * 2;
      const ingot = new THREE.Mesh(new THREE.OctahedronGeometry(0.46, 0), vGlowMat);
      ingot.scale.set(1.38, 0.72, 0.88);
      ingot.position.set(Math.cos(ia) * 3.15, 0.15, Math.sin(ia) * 3.15);
      vpCrownGrp.add(ingot);
    }
    landmarkAnimItems.push({ mesh: vpCrownGrp, kind: 'spinY', speed: 1.3 });
    vPalace.add(vpCrownGrp);

    const vpStarR1 = new THREE.Mesh(new THREE.TorusGeometry(3.85, 0.10, 8, 36), vGlowMat);
    vpStarR1.position.y = 12.1; vpStarR1.rotation.x = Math.PI * 0.34; vPalace.add(vpStarR1);
    landmarkAnimItems.push({ mesh: vpStarR1, kind: 'spinY', speed: -1.4 });
    const vpStarR2 = new THREE.Mesh(new THREE.TorusGeometry(4.35, 0.08, 8, 36), vGemMat);
    vpStarR2.position.y = 12.1; vpStarR2.rotation.z = Math.PI * 0.28; vPalace.add(vpStarR2);
    landmarkAnimItems.push({ mesh: vpStarR2, kind: 'spinX', speed: 1.1 });

    vaultRealm.add(vPalace);

    const lordGroup = new THREE.Group();
    lordGroup.position.set(0, 0.22, 5.45);

    const lordDais = new THREE.Mesh(new THREE.CylinderGeometry(2.05, 2.48, 0.68, 32), vGoldMat);
    lordDais.position.y = 0.34; lordDais.receiveShadow = true; lordGroup.add(lordDais);
    const lordCarpetTop = new THREE.Mesh(new THREE.CylinderGeometry(1.78, 1.78, 0.08, 32), vCarpetMat);
    lordCarpetTop.position.y = 0.70; lordGroup.add(lordCarpetTop);
    const lordHaloRing = new THREE.Mesh(new THREE.TorusGeometry(2.58, 0.11, 8, 36), vGlowMat);
    lordHaloRing.rotation.x = Math.PI / 2; lordHaloRing.position.y = 0.14; lordGroup.add(lordHaloRing);
    landmarkAnimItems.push({ mesh: lordHaloRing, kind: 'spinZ', speed: 1.1 });

    const lordBody = new THREE.Group();
    lordBody.position.y = 0.74;

    const lordWheel = new THREE.Group();
    lordWheel.position.set(0, 2.65, -0.82);
    lordWheel.add(new THREE.Mesh(new THREE.TorusGeometry(1.65, 0.09, 8, 28), vGoldMat));
    for (let wi = 0; wi < 9; wi++) {
      const wa = (wi / 9) * Math.PI * 2;
      const ray = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.62, 5), vGlowMat);
      ray.position.set(Math.cos(wa) * 1.98, Math.sin(wa) * 1.98, 0);
      ray.rotation.z = wa - Math.PI / 2;
      lordWheel.add(ray);
    }
    landmarkAnimItems.push({ mesh: lordWheel, kind: 'spinZ', speed: 0.95 });
    lordBody.add(lordWheel);

    const lordSuitMat  = getSharedStdMat({ color: 0x1e293b, roughness: 0.42, metalness: 0.22 });
    const lordWhiteMat = getSharedStdMat({ color: 0xffffff, roughness: 0.32 });
    const lordSkinMat  = getSharedStdMat({ color: 0xf7d2b4, roughness: 0.48 });
    const lordHairMat  = getSharedStdMat({ color: 0x18181b, roughness: 0.65 });

    [-0.36, 0.36].forEach(lx => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.92, 12), lordSuitMat);
      leg.position.set(lx, 0.46, 0); leg.castShadow = true; lordBody.add(leg);
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.28, 0.62), vGoldRich);
      boot.position.set(lx, 0.14, 0.08); lordBody.add(boot);
    });

    const lTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.82, 1.48, 16), lordWhiteMat);
    lTorso.position.y = 1.62; lTorso.castShadow = true; lordBody.add(lTorso);
    const lLapel = new THREE.Mesh(new THREE.BoxGeometry(0.56, 1.18, 0.16), vRedMat);
    lLapel.position.set(0, 1.68, 0.68); lordBody.add(lLapel);
    const lBelt = new THREE.Mesh(new THREE.CylinderGeometry(0.81, 0.83, 0.22, 16), vGoldMat);
    lBelt.position.y = 1.05; lordBody.add(lBelt);
    [-0.82, 0.82].forEach(sx => {
      const paul = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), vGoldMat);
      paul.position.set(sx, 2.28, 0); lordBody.add(paul);
    });
    const lCape = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 1.38, 2.15, 14, 1, true, Math.PI * 0.65, Math.PI * 0.70), getSharedStdMat({ color: 0xb91c1c, roughness: 0.42, side: THREE.DoubleSide }));
    lCape.position.set(0, 1.28, -0.18); lordBody.add(lCape);

    const lArmL = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.17, 1.05, 10), lordWhiteMat);
    lArmL.position.set(-0.95, 1.72, 0.16); lArmL.rotation.z = 0.42; lArmL.rotation.x = -0.35; lordBody.add(lArmL);
    const lHandL = new THREE.Mesh(new THREE.SphereGeometry(0.20, 10, 10), lordSkinMat);
    lHandL.position.set(-1.18, 1.32, 0.42); lordBody.add(lHandL);
    const lHandIngot = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), vGlowMat);
    lHandIngot.scale.set(1.3, 0.72, 0.85); lHandIngot.position.set(-1.18, 1.65, 0.48); lordBody.add(lHandIngot);
    landmarkAnimItems.push({ mesh: lHandIngot, kind: 'spinY', speed: 2.4 });

    const lArmR = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.17, 1.05, 10), lordWhiteMat);
    lArmR.position.set(0.95, 1.78, 0.22); lArmR.rotation.z = -0.35; lArmR.rotation.x = -0.45; lordBody.add(lArmR);
    const lHandR = new THREE.Mesh(new THREE.SphereGeometry(0.20, 10, 10), lordSkinMat);
    lHandR.position.set(1.16, 1.48, 0.56); lordBody.add(lHandR);

    const scepterStaff = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.2, 10), vGoldMat);
    scepterStaff.position.set(1.22, 1.62, 0.62); lordBody.add(scepterStaff);
    const scepterOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), vGemMat);
    scepterOrb.position.set(1.22, 3.38, 0.62); lordBody.add(scepterOrb);
    const scepterRing = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.06, 8, 22), vGlowMat);
    scepterRing.position.set(1.22, 3.38, 0.62); lordBody.add(scepterRing);
    landmarkAnimItems.push({ mesh: scepterOrb, kind: 'spinY', speed: 2.8 });
    landmarkAnimItems.push({ mesh: scepterRing, kind: 'spinZ', speed: 2.2 });

    const lHead = new THREE.Mesh(new THREE.SphereGeometry(0.78, 20, 18), lordHairMat);
    lHead.position.set(0, 3.16, -0.14); lHead.castShadow = true; lordBody.add(lHead);

    const lordFaceCanvas = document.createElement('canvas');
    lordFaceCanvas.width = 256; lordFaceCanvas.height = 256;
    const lfCtx = lordFaceCanvas.getContext('2d');
    const drawLordFace = (imgObj) => {
      lfCtx.clearRect(0, 0, 256, 256);
      lfCtx.save();
      lfCtx.beginPath(); lfCtx.arc(128, 128, 114, 0, Math.PI * 2); lfCtx.closePath(); lfCtx.clip();
      if (imgObj) lfCtx.drawImage(imgObj, 0, 0, 256, 256);
      else { lfCtx.fillStyle = '#fde68a'; lfCtx.fillRect(0, 0, 256, 256); }
      lfCtx.restore();
      lfCtx.beginPath(); lfCtx.arc(128, 128, 116, 0, Math.PI * 2);
      lfCtx.lineWidth = 12; lfCtx.strokeStyle = '#ffd700'; lfCtx.stroke();
      lfCtx.beginPath(); lfCtx.arc(128, 128, 122, 0, Math.PI * 2);
      lfCtx.lineWidth = 4; lfCtx.strokeStyle = '#dc2626'; lfCtx.stroke();
    };
    drawLordFace(null);
    const lordFaceTex = new THREE.CanvasTexture(lordFaceCanvas);
    if (window.GAME_DATA && GAME_DATA.ISLAND_LORD_YIBI_FACE) {
      const yImg = new Image();
      const applyYImg = () => { drawLordFace(yImg); lordFaceTex.needsUpdate = true; };
      yImg.onload = applyYImg;
      yImg.src = GAME_DATA.ISLAND_LORD_YIBI_FACE;
      if (yImg.complete && yImg.naturalWidth > 0) applyYImg();
      else if (typeof yImg.decode === 'function') yImg.decode().then(applyYImg).catch(() => {});
    }
    const lordFaceSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: lordFaceTex, transparent: true }));
    lordFaceSprite.position.set(0, 3.18, 0.72);
    lordFaceSprite.scale.set(2.05, 2.05, 1);
    lordBody.add(lordFaceSprite);

    const lCrown = new THREE.Group();
    lCrown.position.set(0, 4.22, 0);
    lCrown.add(new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.50, 0.42, 8), vGoldMat));
    const lcRuby = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), vRedMat);
    lcRuby.position.set(0, 0.05, 0.54); lCrown.add(lcRuby);
    landmarkAnimItems.push({ mesh: lCrown, kind: 'bob', baseY: 4.22, amp: 0.08, speed: 2.4 });
    lordBody.add(lCrown);

    islandLordActorGroup = new THREE.Group();
    islandLordActorGroup.position.set(0, 0, 0);
    islandLordActorGroup.add(lordBody);

    const lordNameSign = makeTextSprite('👑 聚富第島主・翊比丫丫', '#fef08a', '#991b1b');
    lordNameSign.position.set(0, 6.25, 0);
    lordNameSign.scale.set(6.8, 1.32, 1);
    islandLordActorGroup.add(lordNameSign);
    islandLordActorGroup.visible = Boolean(islandLordVisible);
    lordGroup.add(islandLordActorGroup);

    islandLordWaitSign = makeTextSprite('👑 島主王座・靜候降臨', '#fde68a', '#7c2d12');
    islandLordWaitSign.position.set(0, 2.35, 0);
    islandLordWaitSign.scale.set(5.6, 1.08, 1);
    islandLordWaitSign.visible = !islandLordVisible;
    lordGroup.add(islandLordWaitSign);

    vaultRealm.add(lordGroup);

    const vaultIslandSign = makeTextSprite('🏯 聚富第・本島（浮空紫禁帝王宮）', '#fef08a', '#991b1b');
    vaultIslandSign.position.set(0, 15.2, -2.2);
    vaultIslandSign.scale.set(11.8, 1.95, 1);
    vaultRealm.add(vaultIslandSign);
    if (isRealmVisible3D('vault_island')) boardGroup.add(vaultRealm);

    // ========== 正南側：⚒️ v14.1.0 萬界道具工坊（蒸汽魔導鍛造聖城・雙環實體齒輪＋4 座特斯拉電弧塔＋熾熱高爐鐵砧＋動態神匠戰錘！） ==========
    const wsRealm = new THREE.Group();
    wsRealm.position.set(0, 0, northSouthR);
    islandCenters.workshop = { x: 0, z: northSouthR };

    const wsDeckMat   = new THREE.MeshStandardMaterial({ color: 0x0f2537, roughness: 0.40, metalness: 0.48 });
    const wsSteelMat  = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.34, metalness: 0.72 });
    const wsDarkSteel = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.65 });
    const wsCyanMat   = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
    const wsCyanGlow  = new THREE.MeshStandardMaterial({ color: 0x67e8f9, emissive: 0x06b6d4, emissiveIntensity: 1.05 });
    const wsCopperMat = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.80, roughness: 0.24 });
    const wsGoldMat   = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.86, roughness: 0.18 });
    const wsLavaMat   = new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 1.25 });

    // 1. 雙層精鋼赤銅基盤 ＋ 青藍能量外環 ＋ 雙層反向旋轉實體齒輪環
    const wsBase = new THREE.Mesh(new THREE.CylinderGeometry(15.6, 13.8, 1.35, 48), wsDeckMat);
    wsBase.position.y = -0.68; wsBase.receiveShadow = true;
    wsRealm.add(wsBase);

    const wsTrimDeck = new THREE.Mesh(new THREE.CylinderGeometry(14.7, 15.0, 0.24, 48), wsDarkSteel);
    wsTrimDeck.position.y = 0.08; wsTrimDeck.receiveShadow = true;
    wsRealm.add(wsTrimDeck);

    const wsOuterRing = new THREE.Mesh(new THREE.TorusGeometry(15.55, 0.38, 12, 56), wsCyanMat);
    wsOuterRing.rotation.x = Math.PI / 2; wsOuterRing.position.y = 0.08;
    wsRealm.add(wsOuterRing);

    const wsOuterGear = new THREE.Group();
    wsOuterGear.position.y = 0.22;
    const wogRing = new THREE.Mesh(new THREE.TorusGeometry(8.2, 0.28, 10, 36), wsCopperMat);
    wogRing.rotation.x = Math.PI / 2; wsOuterGear.add(wogRing);
    for (let gi = 0; gi < 16; gi++) {
      const ga = (gi / 16) * Math.PI * 2;
      const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.28, 0.55), wsCopperMat);
      tooth.position.set(Math.cos(ga) * 8.65, 0, Math.sin(ga) * 8.65);
      tooth.rotation.y = -ga;
      wsOuterGear.add(tooth);
    }
    landmarkAnimItems.push({ mesh: wsOuterGear, kind: 'spinY', speed: 0.42 });
    wsRealm.add(wsOuterGear);

    const wsInnerGear = new THREE.Group();
    wsInnerGear.position.y = 0.28;
    const wigRing = new THREE.Mesh(new THREE.TorusGeometry(5.6, 0.22, 8, 28), wsGoldMat);
    wigRing.rotation.x = Math.PI / 2; wsInnerGear.add(wigRing);
    for (let gi = 0; gi < 12; gi++) {
      const ga = (gi / 12) * Math.PI * 2;
      const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.24, 0.42), wsGoldMat);
      tooth.position.set(Math.cos(ga) * 5.98, 0, Math.sin(ga) * 5.98);
      tooth.rotation.y = -ga;
      wsInnerGear.add(tooth);
    }
    landmarkAnimItems.push({ mesh: wsInnerGear, kind: 'spinY', speed: -0.68 });
    wsRealm.add(wsInnerGear);

    // 2. 四方位 4 座特斯拉超頻電弧塔（避開 4 格斜向工作台）
    [[0, -13.6], [0, 13.6], [-13.6, 0], [13.6, 0]].forEach(([px, pz]) => {
      const pylon = new THREE.Group();
      pylon.position.set(px, 0.2, pz);
      const pBase = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.05, 0.85, 8), wsSteelMat);
      pBase.position.y = 0.42; pylon.add(pBase);
      const pShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.36, 3.2, 10), wsCopperMat);
      pShaft.position.y = 2.3; pylon.add(pShaft);
      [1.8, 2.5, 3.2].forEach(ry => {
        const coil = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.08, 8, 18), wsCyanGlow);
        coil.rotation.x = Math.PI / 2; coil.position.y = ry; pylon.add(coil);
      });
      const pOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.52, 0), wsCyanMat);
      pOrb.position.y = 4.25; pylon.add(pOrb);
      landmarkAnimItems.push({ mesh: pOrb, kind: 'spinY', speed: 2.6 });
      wsRealm.add(pylon);
    });

    // 3. 中央超豪華【神話蒸汽鍛造高爐聖殿】＋ 雙煙囪 ＋ 懸浮熔岩星環核 ＋ 巨型神匠鐵砧與戰錘！
    const wsForge = new THREE.Group();
    wsForge.position.y = 0.2;

    const wfStep1 = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 5.2, 0.72, 8), wsSteelMat);
    wfStep1.position.y = 0.36; wfStep1.receiveShadow = true; wsForge.add(wfStep1);
    const wfStep2 = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 4.3, 0.62, 8), wsCopperMat);
    wfStep2.position.y = 1.02; wsForge.add(wfStep2);

    const wfCoreBody = new THREE.Mesh(new THREE.CylinderGeometry(2.85, 3.45, 3.2, 8), wsDarkSteel);
    wfCoreBody.position.y = 2.92; wfCoreBody.castShadow = true; wsForge.add(wfCoreBody);
    for (let fi = 0; fi < 4; fi++) {
      const fa = (fi / 4) * Math.PI * 2;
      const hearth = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.45, 0.35), wsLavaMat);
      hearth.position.set(Math.sin(fa) * 3.05, 2.55, Math.cos(fa) * 3.05);
      hearth.rotation.y = fa;
      wsForge.add(hearth);
      const archFrame = new THREE.Mesh(new THREE.BoxGeometry(1.62, 1.72, 0.22), wsCopperMat);
      archFrame.position.set(Math.sin(fa) * 2.98, 2.55, Math.cos(fa) * 2.98);
      archFrame.rotation.y = fa;
      wsForge.add(archFrame);
    }

    [-2.85, 2.85].forEach(cx => {
      const chim = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.65, 5.6, 12), wsSteelMat);
      chim.position.set(cx, 4.2, -1.25); chim.castShadow = true; wsForge.add(chim);
      const chimLip = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.14, 8, 18), wsCopperMat);
      chimLip.rotation.x = Math.PI / 2; chimLip.position.set(cx, 7.0, -1.25); wsForge.add(chimLip);
      const ember = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 10), wsLavaMat);
      ember.position.set(cx, 7.45, -1.25); wsForge.add(ember);
      landmarkAnimItems.push({ mesh: ember, kind: 'bob', baseY: 7.45, amp: 0.35, speed: 3.1 });
    });

    const wfCrownRing = new THREE.Mesh(new THREE.CylinderGeometry(3.25, 2.95, 0.55, 16), wsCopperMat);
    wfCrownRing.position.y = 4.78; wsForge.add(wfCrownRing);

    const wfCore = new THREE.Mesh(new THREE.OctahedronGeometry(1.55, 1), wsLavaMat);
    wfCore.position.y = 6.95; wsForge.add(wfCore);
    landmarkAnimItems.push({ mesh: wfCore, kind: 'pulse', speed: 3.2 });
    landmarkAnimItems.push({ mesh: wfCore, kind: 'spinY', speed: 1.5 });

    const wfHalo1 = new THREE.Mesh(new THREE.TorusGeometry(2.55, 0.16, 10, 32), wsCyanMat);
    wfHalo1.position.y = 6.95; wfHalo1.rotation.x = Math.PI * 0.32; wsForge.add(wfHalo1);
    landmarkAnimItems.push({ mesh: wfHalo1, kind: 'spinY', speed: 2.2 });

    const wfHalo2 = new THREE.Mesh(new THREE.TorusGeometry(3.15, 0.14, 10, 32), wsGoldMat);
    wfHalo2.position.y = 6.95; wfHalo2.rotation.z = Math.PI * 0.28; wsForge.add(wfHalo2);
    landmarkAnimItems.push({ mesh: wfHalo2, kind: 'spinY', speed: -1.65 });

    // 正前方巨型神匠鐵砧 ＋ 懸浮鍛造戰錘（上下錘擊動畫！）
    const anvilGrp = new THREE.Group();
    anvilGrp.position.set(0, 0.2, 5.25);
    const anvBase = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.65, 1.5), wsDarkSteel);
    anvBase.position.y = 0.32; anvilGrp.add(anvBase);
    const anvWaist = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.72, 1.05), wsSteelMat);
    anvWaist.position.y = 0.96; anvilGrp.add(anvWaist);
    const anvTop = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.62, 1.35), wsSteelMat);
    anvTop.position.y = 1.62; anvilGrp.add(anvTop);
    const anvHorn = new THREE.Mesh(new THREE.ConeGeometry(0.62, 1.35, 8), wsSteelMat);
    anvHorn.rotation.z = -Math.PI / 2; anvHorn.position.set(1.92, 1.62, 0); anvilGrp.add(anvHorn);
    const anvIngot = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.22, 0.46), wsLavaMat);
    anvIngot.position.set(0, 2.02, 0); anvilGrp.add(anvIngot);

    const hammerGrp = new THREE.Group();
    hammerGrp.position.set(0.35, 3.15, 0);
    const hmHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 2.0, 10), wsCopperMat);
    hmHandle.rotation.z = Math.PI * 0.36; hmHandle.position.set(0.75, 0.18, 0); hammerGrp.add(hmHandle);
    const hmHead = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.78, 0.78), wsGoldMat);
    hmHead.position.set(-0.22, 0.05, 0); hammerGrp.add(hmHead);
    const hmGlow = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.18, 0.84), wsCyanGlow);
    hmGlow.position.set(-0.22, 0.05, 0); hammerGrp.add(hmGlow);
    landmarkAnimItems.push({ mesh: hammerGrp, kind: 'bob', baseY: 3.15, amp: 0.42, speed: 4.2 });
    anvilGrp.add(hammerGrp);
    wsForge.add(anvilGrp);

    wsRealm.add(wsForge);

    const wsSign = makeTextSprite('⚒️ 萬界道具工坊・神話鍛造聖城', '#e0f2fe', '#0e7490');
    wsSign.position.set(0, 11.4, 0);
    wsSign.scale.set(11.4, 1.9, 1);
    wsRealm.add(wsSign);
    if (isRealmVisible3D('workshop')) boardGroup.add(wsRealm);

    // 3b. v7.3.0: 移除外島能量橋與強光，改在主圈「天堂／地獄／蛋黃VIP」觸發地塊本身加上高辨識度 3D 特效！
    syncPortalBeacons(tiles);

    clouds = [];
    portalRings = [];
    lampLights = [];
    treeAuraParticles = [];

    // 4. 🧹 v15.2.3 淨空皇家中央公園：移除與外擴蛋黃區重疊的舊庭園建築與重複環道，精準對齊 32/40/60 格蛋黃半徑！
    const travertineMat    = getSharedStdMat({ color: 0xf3ead8, roughness: 0.58, metalness: 0.06 });
    const champagneGoldMat = getSharedStdMat({ color: 0xd9a84e, metalness: 0.72, roughness: 0.25 });
    const parkLawnOuter    = getSharedStdMat({ color: 0x2a945e, roughness: 0.92 });
    const parkLawnInner    = getSharedStdMat({ color: 0x35ab6e, roughness: 0.88 });
    const moatWaterMat     = getSharedStdMat({ color: 0x16b8c4, emissive: 0x0a5e6b, emissiveIntensity: 0.35, roughness: 0.18, metalness: 0.35 });

    const primeTilesList = tiles.filter(t => t && t.realm === 'prime');
    const innerR = primeTilesList.length >= 3
      ? (primeTilesList.reduce((s, t) => s + Math.hypot(t.x || 0, t.z || 0), 0) / primeTilesList.length)
      : (mainRingCount >= 55 ? 19.0 : (mainRingCount >= 38 ? 12.8 : 10.6));

    // 4a. 乾淨雙層草坪（絕無任何突兀建築穿插蛋黃區！）
    if (ringRadius - 2.3 > innerR + 2.1) {
      const outerLawnRing = new THREE.Mesh(
        new THREE.RingGeometry(innerR + 2.0, ringRadius - 2.3, 56),
        parkLawnOuter
      );
      outerLawnRing.rotation.x = -Math.PI / 2;
      outerLawnRing.position.y = -0.15;
      outerLawnRing.receiveShadow = true;
      boardGroup.add(outerLawnRing);
    }
    if (ringRadius - 4.6 > innerR + 4.2) {
      const midLawnRing = new THREE.Mesh(
        new THREE.RingGeometry(innerR + 4.2, ringRadius - 4.6, 56),
        parkLawnInner
      );
      midLawnRing.rotation.x = -Math.PI / 2;
      midLawnRing.position.y = -0.14;
      midLawnRing.receiveShadow = true;
      boardGroup.add(midLawnRing);
    }

    // 4b. 中央聚寶盆發財樹「白玉圓形廣場」(r=5.75) ＋「皇室碧水護城河」(r=5.75~7.05)
    const centerPlaza = new THREE.Mesh(new THREE.CylinderGeometry(5.75, 5.95, 0.22, 44), travertineMat);
    centerPlaza.position.y = -0.08; centerPlaza.receiveShadow = true; boardGroup.add(centerPlaza);

    const plazaGoldRim = new THREE.Mesh(new THREE.TorusGeometry(5.80, 0.12, 8, 44), champagneGoldMat);
    plazaGoldRim.rotation.x = Math.PI / 2; plazaGoldRim.position.y = 0.04; boardGroup.add(plazaGoldRim);

    const moatRing = new THREE.Mesh(new THREE.RingGeometry(5.80, 7.05, 48), moatWaterMat);
    moatRing.rotation.x = -Math.PI / 2; moatRing.position.y = -0.12; boardGroup.add(moatRing);

    const lotusLeafMat = getSharedStdMat({ color: 0x2ecc71, roughness: 0.7 });
    const lotusFlowerMat = getSharedBasicMat({ color: 0xffb8d1 });
    for (let li = 0; li < 8; li++) {
      const la = (li / 8) * Math.PI * 2 + 0.35;
      const lr = 6.22 + (li % 2) * 0.42;
      const leaf = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.30, 0.05, 10), lotusLeafMat);
      leaf.position.set(Math.cos(la) * lr, -0.09, Math.sin(la) * lr);
      boardGroup.add(leaf);
      if (li % 2 === 0) {
        const fl = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.20, 6), lotusFlowerMat);
        fl.position.set(Math.cos(la) * lr, 0.02, Math.sin(la) * lr);
        boardGroup.add(fl);
      }
    }

    // 4c. 100% 零重疊「弧形鎏金銘文石環」（r=7.05~8.15，嚴格位於護城河與最小 32 格蛋黃內緣 r=8.75 之間！）
    const makeCurvedTitleRing = () => {
      const c = document.createElement('canvas');
      c.width = 1024; c.height = 1024;
      const ctx = c.getContext('2d');
      ctx.clearRect(0, 0, 1024, 1024);
      ctx.beginPath();
      ctx.arc(512, 512, 502, 0, Math.PI * 2);
      ctx.arc(512, 512, 424, 0, Math.PI * 2, true);
      ctx.fillStyle = '#14332a';
      ctx.fill();
      ctx.strokeStyle = '#e5b85b';
      ctx.lineWidth = 7;
      ctx.beginPath(); ctx.arc(512, 512, 498, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(512, 512, 428, 0, Math.PI * 2); ctx.stroke();
      const drawArcText = (str, radiusPx, startAng, stepAng, flipBottom = false) => {
        ctx.save();
        ctx.font = '900 44px "Noto Sans TC", "Microsoft JhengHei", sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = '#fef0c7'; ctx.strokeStyle = 'rgba(10, 20, 16, 0.85)'; ctx.lineWidth = 6;
        for (let i = 0; i < str.length; i++) {
          const ch = str[i];
          const a = startAng + i * stepAng;
          ctx.save();
          ctx.translate(512 + Math.cos(a) * radiusPx, 512 + Math.sin(a) * radiusPx);
          ctx.rotate(a + (flipBottom ? -Math.PI / 2 : Math.PI / 2));
          ctx.strokeText(ch, 0, 0); ctx.fillText(ch, 0, 0);
          ctx.restore();
        }
        ctx.restore();
      };
      drawArcText('★ 萬 界 大 富 豪 ★', 463, -Math.PI * 0.78, 0.125, false);
      drawArcText('★ MONOPOLY 3D ★', 463, Math.PI * 0.78, -0.105, true);
      const tex = new THREE.CanvasTexture(c);
      tex.anisotropy = 4;
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(16.3, 16.3),
        new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })
      );
      m.rotation.x = -Math.PI / 2;
      m.position.y = -0.08;
      return m;
    };
    boardGroup.add(makeCurvedTitleRing());

    // 5. 繞行中央發財樹的 3D 迷你小火車
    const track = new THREE.Mesh(
      new THREE.TorusGeometry(5.25, 0.07, 8, 44),
      new THREE.MeshStandardMaterial({ color: 0x8d5524 })
    );
    track.rotation.x = Math.PI / 2;
    track.position.y = 0.08;
    boardGroup.add(track);

    miniTrain = new THREE.Group();
    const loco = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.45, 0.95), new THREE.MeshStandardMaterial({ color: 0xe74c3c }));
    loco.position.y = 0.28;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.35, 0.42), new THREE.MeshStandardMaterial({ color: 0xf1c40f }));
    cabin.position.set(0, 0.58, -0.2);
    const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.3, 8), new THREE.MeshStandardMaterial({ color: 0x2c3e50 }));
    funnel.position.set(0, 0.62, 0.28);
    miniTrain.add(loco, cabin, funnel);
    boardGroup.add(miniTrain);

    // 6. 中庭 3D 即時 LED 動態看板（顯示聚富第獎金與目前首富）
    billboardSprite = makeTextSprite('✨ 聚富第 1,000 翊幣｜🏆 首富爭奪中', '#ffe58f', '#141e38');
    billboardSprite.position.set(0, 11.75, 0);
    billboardSprite.scale.set(7.6, 1.32, 1);
    boardGroup.add(billboardSprite);

    // 建立每塊土地（依所在邊自動旋轉朝外，四條街轉過去都正面好讀！）
    tiles.forEach((tile, idx) => {
      if (!isRealmVisible3D(tile && tile.realm)) { tileMeshes.push(null); return; }
      const pos = getTileCoords(idx);
      const geo = new THREE.BoxGeometry(tileSize - 0.06, 0.36, tileSize - 0.06);
      const tex = makeTileTexture(tile, null, null);
      const sideMat = new THREE.MeshStandardMaterial({ color: 0xdcc59b });
      const topMat = new THREE.MeshBasicMaterial({ map: tex });
      const mesh = new THREE.Mesh(geo, [sideMat, sideMat, topMat, sideMat, sideMat, sideMat]);
      mesh.position.set(pos.x, 0.02, pos.z);

      // 依星環角度自動朝外旋轉（高風險捷徑格加高並配發光金框）
      if (typeof tile.rotY === 'number') {
        mesh.rotation.y = tile.rotY;
      }
      if (tile.isBranch) {
        mesh.position.y = 0.26;
        const rimCol = tile.realm === 'rich' || tile.realm === 'vault_island' ? 0xffd700 : (tile.realm === 'workshop' ? 0x22d3ee : (tile.realm === 'bank' ? 0x10b981 : (tile.realm === 'temple' ? 0x00f0ff : (tile.realm === 'casino' ? 0xa855f7 : 0xff3b30))));
        const glowRim = new THREE.Mesh(
          new THREE.BoxGeometry(tileSize + 0.18, 0.14, tileSize + 0.18),
          new THREE.MeshBasicMaterial({ color: rimCol })
        );
        // 嚴格置於地塊底緣，絕不與頂面重疊閃爍
        glowRim.position.set(pos.x, 0.06, pos.z);
        boardGroup.add(glowRim);
      }
      // 繪製連通道路（嚴格置於 y = -0.14 地塊下方，徹底根除圖層重疊 Z-fighting！）
      if (Array.isArray(tile.next)) {
        tile.next.forEach(nid => {
          const np = getTileCoords(nid);
          const dist = pos.distanceTo(np);
          if (dist > 0.5 && dist < 14) {
            const isRealmEdge = Boolean(tile.isBranch || (mapTiles[nid] && mapTiles[nid].isBranch));
            const bridgeCol = tile.realm === 'rich' ? 0xf7c957 : (tile.realm === 'hell' ? 0xe74c3c : 0xc89d4c);
            const bridgeY = isRealmEdge ? 0.02 : -0.14;
            const bridge = new THREE.Mesh(
              new THREE.BoxGeometry(isRealmEdge ? 0.48 : 0.38, 0.07, Math.max(0.2, dist - 1.5)),
              new THREE.MeshBasicMaterial({ color: bridgeCol })
            );
            bridge.position.set((pos.x + np.x) / 2, bridgeY, (pos.z + np.z) / 2);
            bridge.lookAt(np.x, bridgeY, np.z);
            boardGroup.add(bridge);
          }
        });
      }

      mesh.receiveShadow = true;
      mesh.userData = { tileId: idx };
      boardGroup.add(mesh);
      tileMeshes.push(mesh);

      // 傳送門光環改為「外框光環」置於地塊底部外圍，絕不遮擋字體！
      if (tile.type === 'portal') {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(tileSize * 0.62, 0.055, 8, 28),
          new THREE.MeshBasicMaterial({ color: 0x9b59b6, transparent: true, opacity: 0.72 })
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.set(pos.x, 0.02, pos.z);
        boardGroup.add(ring);
        portalRings.push(ring);
      }
    });

    // 當前回合角色腳下動態發光光圈
    activeTurnRing = new THREE.Mesh(
      new THREE.RingGeometry(0.62, 0.86, 24),
      new THREE.MeshBasicMaterial({ color: 0xffd700, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    activeTurnRing.rotation.x = -Math.PI / 2;
    activeTurnRing.position.y = 0.24;
    activeTurnRing.visible = false;
    boardGroup.add(activeTurnRing);

    buildDynamicScenery(totalSpan);

    // 3D 聚焦金框
    const frameGeo = new THREE.RingGeometry(tileSize * 0.45, tileSize * 0.54, 4);
    const frameMat = new THREE.MeshBasicMaterial({ color: 0xffd700, side: THREE.DoubleSide });
    focusFrame = new THREE.Mesh(frameGeo, frameMat);
    focusFrame.rotation.x = -Math.PI / 2;
    focusFrame.rotation.z = Math.PI / 4;
    focusFrame.position.y = 0.22;
    boardGroup.add(focusFrame);

    buildCenterTree();
    buildCenterDecks();
    buildMansion();
    buildJailhouse();
    buildPaydayBank();
    buildOvertimeTower();
    buildOffice();
    buildAllTileLandmarks(tiles);
    // 👑 v15.1.0 蛋黃區【白玉鎏金浮空雲橋環道】
    const pRingTiles = tiles.filter(t => t && t.realm === 'prime');
    if (isRealmVisible3D('prime') && pRingTiles.length >= 3) {
      const avgPR = pRingTiles.reduce((s, t) => s + Math.hypot(t.x || 0, t.z || 0), 0) / pRingTiles.length;
      const pDeck = new THREE.Mesh(
        new THREE.RingGeometry(Math.max(5.8, avgPR - 1.75), avgPR + 1.85, 48),
        getSharedBasicMat({ color: 0xfef3c7, transparent: true, opacity: 0.30, side: THREE.DoubleSide })
      );
      pDeck.rotation.x = -Math.PI / 2; pDeck.position.y = 0.18; boardGroup.add(pDeck);
      const pRailIn = new THREE.Mesh(new THREE.TorusGeometry(Math.max(5.8, avgPR - 1.75), 0.12, 8, 48), getSharedStdMat({ color: 0xfacc15, metalness: 0.85, roughness: 0.18 }));
      pRailIn.rotation.x = Math.PI / 2; pRailIn.position.y = 0.24; boardGroup.add(pRailIn);
      const pRailOut = new THREE.Mesh(new THREE.TorusGeometry(avgPR + 1.85, 0.14, 8, 48), getSharedStdMat({ color: 0xd97706, metalness: 0.82, roughness: 0.22 }));
      pRailOut.rotation.x = Math.PI / 2; pRailOut.position.y = 0.24; boardGroup.add(pRailOut);
    }
    highlightTile(0);
  }

  function updateOwnerFlag(tileId, ownerColor, ownerName, level = 0) {
    if (ownerFlagMeshes[tileId]) {
      boardGroup.remove(ownerFlagMeshes[tileId]);
      delete ownerFlagMeshes[tileId];
    }
    const mesh = tileMeshes[tileId];
    // 1. 直接把整塊 3D 地塊的四面側牆漆成地主專屬代表色！
    if (mesh && Array.isArray(mesh.material)) {
      const sideCol = ownerColor ? new THREE.Color(ownerColor) : new THREE.Color(0xdcc59b);
      [0, 1, 3, 4, 5].forEach(mi => {
        if (mesh.material[mi] && mesh.material[mi].color) {
          mesh.material[mi].color.copy(sideCol);
        }
      });
    }
    if (!ownerColor || !ownerName) return;
    const tObjFlag = mapTiles[tileId];
    if (tObjFlag && tObjFlag.type === 'prime_buff') return;

    const p = getTileCoords(tileId);
    const g = new THREE.Group();

    // 2. 地塊正下方加上一圈超醒目地主代表色「領地發光底座框」
    const rim = new THREE.Mesh(
      new THREE.BoxGeometry(tileSize + 0.28, 0.16, tileSize + 0.28),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(ownerColor) })
    );
    rim.position.set(p.x, -0.06, p.z);
    if (mesh) rim.rotation.y = mesh.rotation.y;
    g.add(rim);

    // 3. 高聳顯眼的 3D 地主領地旗幟圖騰（一眼辨識誰的地、誰的房！）
    const len = Math.hypot(p.x, p.z) || 1;
    const fx = p.x + (p.x / len) * 1.15;
    const fz = p.z + (p.z / len) * 1.15;

    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.10, 2.7, 10),
      new THREE.MeshStandardMaterial({ color: new THREE.Color(ownerColor), metalness: 0.35 })
    );
    pole.position.set(fx, 1.45, fz);
    g.add(pole);

    const stars = level > 0 ? ' ' + '⭐'.repeat(Math.min(3, level)) : '';
    const sp = makeTextSprite(`👑 ${ownerName}${stars}`, '#ffffff', ownerColor);
    sp.position.set(fx, 3.05, fz);
    sp.scale.set(2.9, 0.72, 1);
    g.add(sp);

    boardGroup.add(g);
    ownerFlagMeshes[tileId] = g;
  }

  function refreshTile(tileId, ownerColor, customImgUrl, ownerName = '', level = 0) {
    const mesh = tileMeshes[tileId];
    const tile = mapTiles[tileId];
    if (!mesh || !tile) return;

    const cacheKey = `${ownerColor || ''}|${ownerName || ''}|${level || 0}|${customImgUrl ? 'img' : ''}`;
    if (tileRefreshCache[tileId] === cacheKey) return;
    tileRefreshCache[tileId] = cacheKey;

    updateOwnerFlag(tileId, ownerColor, ownerName, level);

    const apply = (imgObj) => {
      const oldMap = mesh.material[2].map;
      const tex = makeTileTexture(tile, ownerColor, imgObj, ownerName, level);
      mesh.material[2].map = tex;
      mesh.material[2].needsUpdate = true;
      if (oldMap) oldMap.dispose();
    };

    if (customImgUrl) {
      const img = new Image();
      img.onload = () => apply(img);
      img.src = customImgUrl;
    } else {
      apply(null);
    }
  }

  function highlightTile(tileId) {
    if (!focusFrame || !mapTiles[tileId]) return;
    const p = getTileCoords(tileId);
    focusFrame.position.set(p.x, 0.22, p.z);
  }

  // 動態環境元素：飄動白雲、周圍景觀樹叢、暖金路燈、發財樹飄升金光
  function buildDynamicScenery(totalSpan) {
    const half = totalSpan / 2 + 5.9;

    // 1. 飄動 Low-Poly 白雲
    const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, transparent: true, opacity: 0.55 });
    for (let i = 0; i < 6; i++) {
      const cg = new THREE.Group();
      for (let b = 0; b < 3; b++) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(0.9 + (b === 1 ? 0.4 : 0), 10, 10), cloudMat);
        puff.position.set((b - 1) * 1.0, b === 1 ? 0.3 : 0, 0);
        cg.add(puff);
      }
      cg.position.set((Math.random() - 0.5) * (totalSpan + 28), 18 + Math.random() * 5, (Math.random() - 0.5) * (totalSpan + 24));
      cg.userData.speed = 0.35 + Math.random() * 0.45;
      cg.userData.limit = totalSpan / 2 + 12;
      boardGroup.add(cg);
      clouds.push(cg);
    }

    // 2. 周圍景觀小樹與暖金路燈
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7a4b24 });
    const leafMat1 = new THREE.MeshStandardMaterial({ color: 0x2ecc71 });
    const leafMat2 = new THREE.MeshStandardMaterial({ color: 0x249c64 });
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x2c3e50, metalness: 0.6 });
    const bulbMat = new THREE.MeshStandardMaterial({ color: 0xffe58f, emissive: 0xffb703, emissiveIntensity: 0.9 });

    const outerDecoR = ringRadius + 6.3;
    const decoSpots = [];
    for (let di = 0; di < 12; di++) {
      const a = (di / 12) * Math.PI * 2 + 0.18;
      decoSpots.push([Math.cos(a) * outerDecoR, Math.sin(a) * outerDecoR]);
    }
    decoSpots.forEach(([x, z], idx) => {
      if (idx % 2 === 0) {
        const tree = new THREE.Group();
        const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 0.9, 8), trunkMat);
        tr.position.y = 0.45;
        const lf = new THREE.Mesh(new THREE.ConeGeometry(0.75, 1.8, 8), idx % 4 === 0 ? leafMat1 : leafMat2);
        lf.position.y = 1.5;
        lf.castShadow = true;
        tree.add(tr, lf);
        tree.position.set(x, -0.2, z);
        boardGroup.add(tree);
      } else {
        const lamp = new THREE.Group();
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.2, 8), poleMat);
        pole.position.y = 1.1;
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 10), bulbMat);
        bulb.position.y = 2.25;
        lamp.add(pole, bulb);
        lamp.position.set(x, -0.2, z);
        boardGroup.add(lamp);
        lampLights.push(bulb);
      }
    });

    // 3. 中央發財樹飄升金光粒子
    const auraGeo = new THREE.SphereGeometry(0.11, 6, 6);
    const auraMat = new THREE.MeshBasicMaterial({ color: 0xffd766, transparent: true, opacity: 0.85 });
    for (let i = 0; i < 14; i++) {
      const m = new THREE.Mesh(auraGeo, auraMat);
      const ang = Math.random() * Math.PI * 2;
      const rad = 1.6 + Math.random() * 1.4;
      m.position.set(Math.cos(ang) * rad, 0.4 + Math.random() * 4.5, Math.sin(ang) * rad);
      m.userData = { ang, rad, speed: 0.6 + Math.random() * 0.6 };
      boardGroup.add(m);
      treeAuraParticles.push(m);
    }
  }

  // 中央 3D 發財樹
  // 🌳💰 v15.1.0 中央【八角鎏金聚寶盆 × 黃金招財神樹】（5 階動態水位即時連動當前獎池金額！）
  function buildCenterTree() {
    treeGroup = new THREE.Group();
    const bronzeMat = getSharedStdMat({ color: 0x92400e, metalness: 0.72, roughness: 0.30 });
    const goldMat   = getSharedStdMat({ color: 0xfacc15, metalness: 0.86, roughness: 0.16 });
    const goldRich  = getSharedStdMat({ color: 0xd97706, metalness: 0.78, roughness: 0.24 });
    const jadeMat   = getSharedStdMat({ color: 0x10b981, emissive: 0x047857, emissiveIntensity: 0.35, roughness: 0.35 });
    const redMat    = getSharedStdMat({ color: 0xdc2626, roughness: 0.42 });
    const trunkMat  = getSharedStdMat({ color: 0x78350f, roughness: 0.72 });
    const glowGold  = getSharedStdMat({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 1.05 });
    const gemCyan   = getSharedStdMat({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.9 });
    const gemRuby   = getSharedStdMat({ color: 0xf43f5e, emissive: 0xbe123c, emissiveIntensity: 0.9 });

    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(4.15, 4.55, 0.36, 24), getSharedStdMat({ color: 0xfff8e7, roughness: 0.34 }));
    plinth.position.y = 0.18; plinth.receiveShadow = true; treeGroup.add(plinth);
    const plinthRing = new THREE.Mesh(new THREE.TorusGeometry(4.22, 0.12, 8, 36), goldMat);
    plinthRing.rotation.x = Math.PI / 2; plinthRing.position.y = 0.36; treeGroup.add(plinthRing);

    const bowlBody = new THREE.Mesh(new THREE.CylinderGeometry(3.45, 2.55, 1.48, 12), bronzeMat);
    bowlBody.position.y = 1.10; bowlBody.castShadow = true; bowlBody.receiveShadow = true; treeGroup.add(bowlBody);
    const bowlLip = new THREE.Mesh(new THREE.TorusGeometry(3.46, 0.24, 12, 32), goldMat);
    bowlLip.rotation.x = Math.PI / 2; bowlLip.position.y = 1.84; treeGroup.add(bowlLip);
    const bowlMidBand = new THREE.Mesh(new THREE.TorusGeometry(3.05, 0.14, 10, 28), jadeMat);
    bowlMidBand.rotation.x = Math.PI / 2; bowlMidBand.position.y = 1.15; treeGroup.add(bowlMidBand);
    for (let bi = 0; bi < 6; bi++) {
      const ba = (bi / 6) * Math.PI * 2;
      const boss = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), goldMat);
      boss.position.set(Math.cos(ba) * 3.16, 1.15, Math.sin(ba) * 3.16);
      treeGroup.add(boss);
    }

    const coinMound = new THREE.Mesh(
      new THREE.SphereGeometry(3.05, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
      goldMat
    );
    coinMound.position.y = 1.25;
    coinMound.scale.set(1, 0.28, 1);
    treeGroup.add(coinMound);

    const lv2Grp = new THREE.Group();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.34, 0.44), goldRich);
      bar.position.set(Math.cos(a) * 1.95, 1.88, Math.sin(a) * 1.95);
      bar.rotation.set(0.18, -a, 0.12);
      lv2Grp.add(bar);
    }
    for (let i = 0; i < 3; i++) {
      const oc = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.10, 14), glowGold);
      oc.rotation.x = Math.PI / 2;
      lv2Grp.add(oc);
      landmarkAnimItems.push({ mesh: oc, kind: 'orbit', cx: 0, cy: 3.1, cz: 0, radius: 3.95, speed: 1.2, phase: (i / 3) * Math.PI * 2, bobAmp: 0.28, bobSpeed: 2.6 });
      landmarkAnimItems.push({ mesh: oc, kind: 'spinY', speed: 2.8 });
    }
    lv2Grp.visible = false;
    treeGroup.add(lv2Grp);

    const lv3Grp = new THREE.Group();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), i % 2 === 0 ? gemCyan : gemRuby);
      gem.position.set(Math.cos(a) * 2.55, 2.08 + (i % 2) * 0.18, Math.sin(a) * 2.55);
      lv3Grp.add(gem);
      landmarkAnimItems.push({ mesh: gem, kind: 'spinY', speed: 2.2 });
    }
    const rimRing3 = new THREE.Mesh(new THREE.TorusGeometry(3.85, 0.10, 8, 36), glowGold);
    rimRing3.rotation.x = Math.PI / 2; rimRing3.position.y = 2.05;
    lv3Grp.add(rimRing3);
    landmarkAnimItems.push({ mesh: rimRing3, kind: 'spinZ', speed: 1.4 });
    lv3Grp.visible = false;
    treeGroup.add(lv3Grp);

    const lv4Grp = new THREE.Group();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.18;
      const spill = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.72, 0.42 + (i % 3) * 0.18, 12), i % 2 === 0 ? goldMat : glowGold);
      spill.position.set(Math.cos(a) * 3.72, 0.56, Math.sin(a) * 3.72);
      lv4Grp.add(spill);
    }
    lv4Grp.visible = false;
    treeGroup.add(lv4Grp);

    const lv5Grp = new THREE.Group();
    const skyBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(1.4, 2.9, 13.5, 20, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.16, side: THREE.DoubleSide })
    );
    skyBeam.position.y = 7.4;
    lv5Grp.add(skyBeam);
    landmarkAnimItems.push({ mesh: skyBeam, kind: 'pulse', speed: 2.0, amp: 0.12 });
    const starRingA = new THREE.Mesh(new THREE.TorusGeometry(4.35, 0.11, 8, 36), glowGold);
    starRingA.position.y = 5.4; starRingA.rotation.x = Math.PI * 0.34;
    lv5Grp.add(starRingA);
    landmarkAnimItems.push({ mesh: starRingA, kind: 'spinY', speed: 1.6 });
    const starRingB = new THREE.Mesh(new THREE.TorusGeometry(4.85, 0.09, 8, 36), jadeMat);
    starRingB.position.y = 5.4; starRingB.rotation.z = Math.PI * 0.28;
    lv5Grp.add(starRingB);
    landmarkAnimItems.push({ mesh: starRingB, kind: 'spinX', speed: -1.25 });
    lv5Grp.visible = false;
    treeGroup.add(lv5Grp);

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.78, 3.2, 12), trunkMat);
    trunk.position.y = 3.1; trunk.castShadow = true; treeGroup.add(trunk);
    [2.3, 3.1, 3.9].forEach(ry => {
      const vine = new THREE.Mesh(new THREE.TorusGeometry(0.62 - (ry - 2.3) * 0.08, 0.07, 8, 18), goldMat);
      vine.rotation.x = Math.PI / 2; vine.position.y = ry; treeGroup.add(vine);
    });

    const canopyMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x065f46, emissiveIntensity: 0.20, roughness: 0.48, metalness: 0.15 });
    [
      { r: 2.75, h: 2.3, y: 4.75 },
      { r: 2.15, h: 2.0, y: 6.05 },
      { r: 1.45, h: 1.7, y: 7.20 }
    ].forEach(c => {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(c.r, c.h, 12), canopyMat);
      cone.position.y = c.y; cone.castShadow = true; treeGroup.add(cone);
    });
    const topStar = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 0), glowGold);
    topStar.position.y = 8.45; treeGroup.add(topStar);
    landmarkAnimItems.push({ mesh: topStar, kind: 'spinY', speed: 2.4 });
    landmarkAnimItems.push({ mesh: topStar, kind: 'pulse', speed: 3.0, amp: 0.18 });

    treeCoins = [];
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2;
      const rad = i % 2 === 0 ? 1.85 : 1.35;
      const orn = i % 3 === 0
        ? new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 0.12), redMat)
        : new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), glowGold);
      orn.position.set(Math.cos(ang) * rad, 4.35 + (i % 3) * 1.05, Math.sin(ang) * rad);
      treeGroup.add(orn);
      treeCoins.push(orn);
    }

    treeVaultSprite = makeTextSprite('🌳 聚寶盆獎池：1,000 翊幣', '#fef08a', '#991b1b');
    treeVaultSprite.position.set(0, 10.1, 0);
    treeVaultSprite.scale.set(7.4, 1.50, 1);
    treeGroup.add(treeVaultSprite);

    treasureBowlState = { coinMound, lv2Grp, lv3Grp, lv4Grp, lv5Grp, canopyMat };
    boardGroup.add(treeGroup);
    updateVaultCounter(1000);
  }

  // 第 16 格（或 40 格版的第 20 格）後方：聚富第豪門莊園（豪華多層版）
  // 產生精緻蓋著的 3D 卡背貼圖（事件卡庫／道具卡庫）
  function makeCardBackTexture(kind) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 360;
    const ctx = c.getContext('2d');
    const isEvent = (kind === 'event');

    const grad = ctx.createLinearGradient(0, 0, 256, 360);
    if (isEvent) {
      grad.addColorStop(0, '#5b21b6');
      grad.addColorStop(0.5, '#3b0764');
      grad.addColorStop(1, '#1e1b4b');
    } else {
      grad.addColorStop(0, '#0369a1');
      grad.addColorStop(0.5, '#1e3a8a');
      grad.addColorStop(1, '#0f172a');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 360);

    // 鎏金花紋雙外框
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 12;
    ctx.strokeRect(12, 12, 232, 336);
    ctx.strokeStyle = 'rgba(255, 243, 196, 0.55)';
    ctx.lineWidth = 4;
    ctx.strokeRect(26, 26, 204, 308);

    // 中央菱形魔法紋章
    ctx.fillStyle = 'rgba(251, 191, 36, 0.16)';
    ctx.beginPath();
    ctx.moveTo(128, 66);
    ctx.lineTo(202, 180);
    ctx.lineTo(128, 294);
    ctx.lineTo(54, 180);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '84px serif';
    ctx.fillText(isEvent ? '🎴' : '🎁', 128, 162);

    ctx.fillStyle = '#fde047';
    ctx.font = '900 30px "Noto Sans TC", sans-serif';
    ctx.fillText(isEvent ? '命運事件' : '專屬道具', 128, 252);

    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 4;
    return tex;
  }

  // 在場地正中央（發財樹左右兩側）建立「蓋著的 3D 事件卡庫 & 道具卡庫」
  function buildCenterDecks() {
    const createDeck = (kind, xPos, zPos, labelText, badgeBg) => {
      const g = new THREE.Group();
      g.position.set(xPos, 0.08, zPos);

      // 鎏金卡座底座
      const tray = new THREE.Mesh(
        new THREE.BoxGeometry(2.35, 0.16, 3.15),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.35 })
      );
      tray.position.y = 0.08;
      tray.receiveShadow = true;
      g.add(tray);

      const trim = new THREE.Mesh(
        new THREE.BoxGeometry(2.48, 0.08, 3.28),
        new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.7, roughness: 0.25 })
      );
      trim.position.y = 0.04;
      g.add(trim);

      // 7 張疊放的蓋著 3D 實體卡牌（可於抽卡洗牌時獨立分層移動！）
      const backTex = makeCardBackTexture(kind);
      const topMat = new THREE.MeshBasicMaterial({ map: backTex });
      const edgeMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.5 });
      const cardMats = [edgeMat, edgeMat, topMat, edgeMat, edgeMat, edgeMat];
      const cards = [];

      for (let i = 0; i < 7; i++) {
        const card = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.08, 2.55), cardMats);
        const baseY = 0.21 + i * 0.09;
        card.position.set(0, baseY, 0);
        card.rotation.y = (i % 2 === 0 ? 1 : -1) * 0.025;
        card.castShadow = true;
        card.userData = { baseY, baseRotY: card.rotation.y };
        g.add(card);
        cards.push(card);
      }

      // 牌庫懸浮標籤
      const sp = makeTextSprite(labelText, '#ffffff', badgeBg, false);
      sp.position.set(0, 1.85, 0);
      sp.scale.set(2.8, 0.65, 1);
      g.add(sp);

      g.userData = { kind, cards, cardMats, basePos: new THREE.Vector3(xPos, 0.08, zPos) };
      boardGroup.add(g);
      return g;
    };

    // v8.2.1 效能減負：移除棋盤中央 3D 事件／道具卡庫模型（保留螢幕 2D 翻牌動畫）
    eventDeckGroup = null;
    itemDeckGroup  = null;
  }

  // 🏯 黃金聚富第：極致奢華三層黃金聚寶宮殿＋金磚山＋溢出金幣堆＋屋頂旋轉巨型金幣！
  function buildMansion() {
    const vaultIdx = Math.max(0, mapTiles.findIndex(t => t.type === 'vault'));
    const corner = getTileCoords(vaultIdx);
    const len = Math.hypot(corner.x, corner.z) || 1;
    const nx = corner.x / len;
    const nz = corner.z / len;

    mansionGroup = new THREE.Group();
    mansionGroup.position.set(corner.x + nx * 5.8, 0, corner.z + nz * 5.8);
    mansionGroup.lookAt(0, 0, 0);

    const goldBright = new THREE.MeshStandardMaterial({ color: 0xffd700, metalness: 0.85, roughness: 0.16 });
    const goldRich   = new THREE.MeshStandardMaterial({ color: 0xe6a817, metalness: 0.75, roughness: 0.24 });
    const ivoryMat   = new THREE.MeshStandardMaterial({ color: 0xfff8e7, roughness: 0.35 });
    const redCarpet  = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.65 });
    const glowWinMat = new THREE.MeshStandardMaterial({ color: 0xfff3b0, emissive: 0xffb703, emissiveIntensity: 0.95 });

    // 1. 寬闊白玉鎏金基台＋旋轉黃金聚財法陣環
    const auraRing = new THREE.Mesh(
      new THREE.TorusGeometry(4.8, 0.16, 10, 36),
      new THREE.MeshBasicMaterial({ color: 0xfde047 })
    );
    auraRing.rotation.x = Math.PI / 2;
    auraRing.position.y = 0.08;
    mansionGroup.add(auraRing);

    const plaza = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.42, 6.4), ivoryMat);
    plaza.position.y = 0.21; plaza.receiveShadow = true; mansionGroup.add(plaza);

    const plazaGold = new THREE.Mesh(new THREE.BoxGeometry(7.85, 0.20, 6.65), goldBright);
    plazaGold.position.y = 0.10; mansionGroup.add(plazaGold);

    // 紅毯迎賓階梯
    const carpet = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.48, 2.2), redCarpet);
    carpet.position.set(0, 0.24, 2.35); mansionGroup.add(carpet);

    // 2. 一樓黃金主殿＋左右聚寶閣翼樓
    const floor1 = new THREE.Mesh(new THREE.BoxGeometry(4.8, 2.1, 3.6), ivoryMat);
    floor1.position.y = 1.45; floor1.castShadow = true; mansionGroup.add(floor1);

    [-3.0, 3.0].forEach(wx => {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.65, 2.8), ivoryMat);
      wing.position.set(wx, 1.22, -0.1); wing.castShadow = true; mansionGroup.add(wing);
      const wingDome = new THREE.Mesh(new THREE.SphereGeometry(0.75, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), goldBright);
      wingDome.position.set(wx, 2.05, -0.1); mansionGroup.add(wingDome);
    });

    // 6 根粗壯黃金羅馬柱與黃金大門
    [-2.1, -1.35, -0.65, 0.65, 1.35, 2.1].forEach(px => {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.18, 2.15, 12), goldBright);
      pillar.position.set(px, 1.48, 1.92); pillar.castShadow = true; mansionGroup.add(pillar);
    });
    const gate = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.55, 0.22), goldRich);
    gate.position.set(0, 1.18, 1.82); mansionGroup.add(gate);

    // 3. 二樓與三樓黃金寶閣＋金頂飛簷
    const eave1 = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.26, 4.2), goldBright);
    eave1.position.y = 2.58; mansionGroup.add(eave1);

    const floor2 = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.55, 2.7), ivoryMat);
    floor2.position.y = 3.42; floor2.castShadow = true; mansionGroup.add(floor2);

    [-1.0, 0, 1.0].forEach(wx => {
      const win2 = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.65, 0.08), glowWinMat);
      win2.position.set(wx, 3.45, 1.38); mansionGroup.add(win2);
    });

    const eave2 = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.24, 3.2), goldBright);
    eave2.position.y = 4.25; mansionGroup.add(eave2);

    const mainDome = new THREE.Mesh(
      new THREE.SphereGeometry(1.85, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.55),
      goldBright
    );
    mainDome.position.y = 4.32; mainDome.castShadow = true; mansionGroup.add(mainDome);

    // 4. 屋頂懸浮旋轉「巨型 3D 黃金招財金幣徽章」
    mansionGoldEmblem = new THREE.Group();
    const giantCoin = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.22, 24), goldBright);
    giantCoin.rotation.x = Math.PI / 2;
    mansionGoldEmblem.add(giantCoin);
    const coinHole = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.26), new THREE.MeshStandardMaterial({ color: 0xb91c1c }));
    mansionGoldEmblem.add(coinHole);
    mansionGoldEmblem.position.y = 6.95;
    mansionGroup.add(mansionGoldEmblem);

    // 5. 廣場兩側滿滿「3D 金磚山」＋「溢出金幣堆」，財氣爆棚！
    [-2.6, 2.6].forEach(sideX => {
      // 金磚金字塔（3+2+1 塊純金磚）
      for (let b = 0; b < 3; b++) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.24, 0.85), goldBright);
        bar.position.set(sideX + (b - 1) * 0.5, 0.54, 2.35);
        mansionGroup.add(bar);
      }
      for (let b = 0; b < 2; b++) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.24, 0.85), goldBright);
        bar.position.set(sideX + (b - 0.5) * 0.5, 0.78, 2.35);
        mansionGroup.add(bar);
      }
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.24, 0.85), goldBright);
      topBar.position.set(sideX, 1.02, 2.35);
      mansionGroup.add(topBar);

      // 滿地溢出金幣堆
      for (let c = 0; c < 5; c++) {
        const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.09, 14), goldBright);
        coin.position.set(sideX + (c - 2) * 0.34, 0.47 + (c % 2) * 0.08, 2.95 + (c % 2) * 0.18);
        mansionGroup.add(coin);
      }
    });

    // 6. 高對比招牌＋動態獎池金額牌
    const sprite = makeTextSprite('👑 黃金聚富第・招財金庫 👑', '#422006', '#fde047');
    sprite.position.set(0, 8.35, 0);
    sprite.scale.set(6.4, 1.35, 1);
    mansionGroup.add(sprite);

    vaultCounterSprite = makeTextSprite('💰 當前獎池：1,000 翊幣', '#ffffff', '#dc2626');
    vaultCounterSprite.position.set(0, 9.75, 0);
    vaultCounterSprite.scale.set(6.2, 1.32, 1);
    mansionGroup.add(vaultCounterSprite);

    // 黃金聚富第：招財金光柱＋暖金點光源＋10 顆盤旋上升招財金箔
    const goldBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(2.2, 3.8, 12, 18, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false })
    );
    goldBeam.position.y = 6.2;
    mansionGroup.add(goldBeam);
    if (!powerSave) {
      if (qualityMode === 'high') {
        const mLight = new THREE.PointLight(0xffd700, 1.7, 26);
        mLight.position.set(0, 6.5, 1.5);
        mansionGroup.add(mLight);
      }
      const sparkGeo = new THREE.BoxGeometry(0.24, 0.16, 0.05);
      const sparkMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
      for (let gi = 0; gi < 10; gi++) {
        const spk = new THREE.Mesh(sparkGeo, sparkMat);
        const ang = (gi / 10) * Math.PI * 2;
        spk.position.set(Math.cos(ang) * 3.1, 1.0 + (gi % 5) * 1.3, Math.sin(ang) * 3.1);
        spk.userData = { ang, rad: 2.8 + (gi % 3) * 0.6, speed: 1.1 + (gi % 3) * 0.35 };
        mansionGroup.add(spk);
        mansionGoldSparks.push(spk);
      }
    }

    boardGroup.add(mansionGroup);
  }

  function getJailCellPos() {
    const jailIdx = Math.max(0, mapTiles.findIndex(t => t.type === 'jail'));
    const corner = getTileCoords(jailIdx);
    return new THREE.Vector3(corner.x - 3.85, 0.3, corner.z + 3.85);
  }

  // 第 8 格（或 40 格版的第 10 格）後方：3D 小黑屋實體監獄建築
  function buildJailhouse() {
    const cellPos = getJailCellPos();
    jailhouseGroup = new THREE.Group();
    jailhouseGroup.position.set(cellPos.x, 0, cellPos.z);
    jailhouseGroup.rotation.y = Math.PI * 0.75;

    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x3b4252, roughness: 0.85 });
    const darkStoneMat = new THREE.MeshStandardMaterial({ color: 0x242936, roughness: 0.9 });
    const barMat = new THREE.MeshStandardMaterial({ color: 0xd8dee9, metalness: 0.85, roughness: 0.2 });

    // 地基石板
    const base = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.3, 3.6), darkStoneMat);
    base.position.y = 0.15;
    jailhouseGroup.add(base);

    // 三面石牆（正面留空裝鐵欄杆，讓大家看得到被關在裡面的角色！）
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.3, 0.28), stoneMat);
    backWall.position.set(0, 1.45, -1.45);
    backWall.castShadow = true;
    jailhouseGroup.add(backWall);

    [-1.56, 1.56].forEach(wx => {
      const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.28, 2.3, 3.1), stoneMat);
      sideWall.position.set(wx, 1.45, 0);
      sideWall.castShadow = true;
      jailhouseGroup.add(sideWall);
    });

    // 屋頂石蓋與鐵絲網外框
    const roof = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.32, 3.6), darkStoneMat);
    roof.position.y = 2.75;
    roof.castShadow = true;
    jailhouseGroup.add(roof);

    // 正面 6 根亮銀鐵欄杆
    for (let i = -1.25; i <= 1.26; i += 0.5) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.3, 8), barMat);
      bar.position.set(i, 1.45, 1.45);
      jailhouseGroup.add(bar);
    }
    const crossBar = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.12, 0.12), barMat);
    crossBar.position.set(0, 1.45, 1.45);
    jailhouseGroup.add(crossBar);

    // 屋頂紅藍閃爍警燈
    jailSirenRed = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 12, 12),
      new THREE.MeshBasicMaterial({ color: 0xff3b30 })
    );
    jailSirenRed.position.set(-0.55, 3.15, 0);
    jailhouseGroup.add(jailSirenRed);

    jailSirenBlue = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 12, 12),
      new THREE.MeshBasicMaterial({ color: 0x0a84ff })
    );
    jailSirenBlue.position.set(0.55, 3.15, 0);
    jailhouseGroup.add(jailSirenBlue);

    // 360° 招牌
    const sprite = makeTextSprite('⛓️ 小黑屋 ⛓️', '#ffffff', '#c0392b');
    sprite.position.set(0, 4.1, 0);
    sprite.scale.set(3.4, 0.98, 1);
    jailhouseGroup.add(sprite);

    boardGroup.add(jailhouseGroup);
  }
  function getOfficePos() {
    const r = ringRadius + 5.6;
    return new THREE.Vector3(0, 0.3, -r);
  }

  // 新增 3D 場地建築：🏫 教務處（紅磚校舍＋鐘樓＋禁閉反省室＋大招牌）
  function buildOffice() {
    const pos = getOfficePos();
    officeGroup = new THREE.Group();
    officeGroup.position.set(pos.x, 0, pos.z);

    const brickMat = new THREE.MeshStandardMaterial({ color: 0xc45a47, roughness: 0.75 });
    const creamMat = new THREE.MeshStandardMaterial({ color: 0xfff3db, roughness: 0.55 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x2c3e50, roughness: 0.5 });
    const winMat = new THREE.MeshStandardMaterial({ color: 0xffeaa7, emissive: 0xfdcb6e, emissiveIntensity: 0.55 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x7a4b24, roughness: 0.7 });

    // 地基石台
    const base = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.32, 3.6), creamMat);
    base.position.y = 0.16; officeGroup.add(base);

    // 主校舍本體
    const mainBody = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.2, 2.8), brickMat);
    mainBody.position.y = 1.42; mainBody.castShadow = true; officeGroup.add(mainBody);

    // 雙坡屋頂
    const roof = new THREE.Mesh(new THREE.ConeGeometry(3.4, 1.15, 4), roofMat);
    roof.rotation.y = Math.PI / 4; roof.position.y = 3.05; officeGroup.add(roof);

    // 中央校鐘塔＋時鐘面
    const tower = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.35, 1.15), creamMat);
    tower.position.set(0, 3.35, 0); officeGroup.add(tower);
    const clockFace = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.1, 16), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    clockFace.rotation.x = Math.PI / 2; clockFace.position.set(0, 3.45, 0.58); officeGroup.add(clockFace);

    // 正門與教室窗戶
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.35, 0.15), woodMat);
    door.position.set(0, 1.0, 1.42); officeGroup.add(door);
    [-1.4, 1.4].forEach(wx => {
      const w = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.75, 0.1), winMat);
      w.position.set(wx, 1.55, 1.42); officeGroup.add(w);
    });

    // 360° 教務處大招牌
    const sp = makeTextSprite('🏫 教務處・禁閉反省室 🏫', '#ffffff', '#c0392b');
    sp.position.set(0, 4.95, 0);
    sp.scale.set(5.2, 1.15, 1);
    officeGroup.add(sp);

    boardGroup.add(officeGroup);
  }

  // 真實獨立 3D 綠色大型垃圾桶模型（桶身肋條＋黑緣＋掀開桶蓋＋提把＋雙輪＋環保條紋）
  function createTrashCanModel() {
    const g = new THREE.Group();
    const greenMat = new THREE.MeshStandardMaterial({ color: 0x229954, roughness: 0.45 });
    const darkGreenMat = new THREE.MeshStandardMaterial({ color: 0x196f3d, roughness: 0.55 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0x1e272e, roughness: 0.6 });
    const stripeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

    // 主桶身（上寬下窄）
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.30, 0.88, 12), greenMat);
    body.position.y = 0.52; g.add(body);

    // 桶身加強肋條
    for (let r = 0; r < 6; r++) {
      const ang = (r / 6) * Math.PI * 2;
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.72, 0.06), darkGreenMat);
      rib.position.set(Math.cos(ang) * 0.35, 0.52, Math.sin(ang) * 0.35);
      rib.rotation.y = -ang;
      g.add(rib);
    }

    // 白色環保環帶
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.35, 0.10, 12), stripeMat);
    band.position.y = 0.62; g.add(band);

    // 頂部黑色厚桶緣
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.39, 0.055, 8, 16), rimMat);
    rim.rotation.x = Math.PI / 2; rim.position.y = 0.96; g.add(rim);

    // 微微掀開的立體桶蓋＋頂部提把
    const lidGroup = new THREE.Group();
    lidGroup.position.set(0, 1.0, -0.32);
    lidGroup.rotation.x = -0.38;
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.40, 0.40, 0.08, 12), darkGreenMat);
    lid.position.set(0, 0.04, 0.32);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.09, 0.07), rimMat);
    handle.position.set(0, 0.12, 0.32);
    lidGroup.add(lid, handle);
    g.add(lidGroup);

    // 底部兩個黑色滑輪
    [-0.24, 0.24].forEach(wx => {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 10), rimMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(wx, 0.11, -0.26);
      g.add(wheel);
    });

    return g;
  }

  // 第 0 格（發薪日起點）斜角更後方：發薪日黃金銀行總部
  // 💰 v14.2.0 起點 #0 超高辨識度「🏁 黃金起點凱旋門」＋ 雙層白玉鎏金「💰 豪華發薪銀行總部」！
  function buildPaydayBank() {
    const corner = getTileCoords(0);
    const len = Math.hypot(corner.x, corner.z) || 1;
    const nx = corner.x / len;
    const nz = corner.z / len;

    const marble     = new THREE.MeshStandardMaterial({ color: 0xfff8e8, roughness: 0.30, metalness: 0.08 });
    const goldBright = new THREE.MeshStandardMaterial({ color: 0xffd700, metalness: 0.86, roughness: 0.16 });
    const goldRich   = new THREE.MeshStandardMaterial({ color: 0xe6a817, metalness: 0.76, roughness: 0.24 });
    const redCarpet  = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.58 });
    const emeraldMat = new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x059669, emissiveIntensity: 0.65, roughness: 0.24 });
    const glowWin    = new THREE.MeshStandardMaterial({ color: 0xfff3b0, emissive: 0xffb703, emissiveIntensity: 1.0 });
    const glowGold   = new THREE.MeshBasicMaterial({ color: 0xfde047 });

    // ---------- A. 起點 #0 地塊本體：雙層脈動黃金光圈 ＋ 挑高黃金起點凱旋門（不遮字、不擋角色通過！） ----------
    const startGate = new THREE.Group();
    startGate.position.set(corner.x, 0, corner.z);
    // 旋轉 rotY + Math.PI / 2，讓左右兩根拱門金柱嚴格橫跨賽道內外兩側，玩家棋子可從凱旋門正下方順暢穿過絕不撞柱！
    startGate.rotation.y = ((mapTiles[0] && typeof mapTiles[0].rotY === 'number') ? mapTiles[0].rotY : 0) + Math.PI / 2;

    // 貼地雙層旋轉黃金導引光圈（精準貼合起點方格周圍，不重疊鄰近地塊文字）
    const gRing1 = new THREE.Mesh(new THREE.TorusGeometry(tileSize * 0.58, 0.085, 8, 32), glowGold);
    gRing1.rotation.x = Math.PI / 2; gRing1.position.y = 0.05;
    startGate.add(gRing1);
    landmarkAnimItems.push({ mesh: gRing1, kind: 'pulse', speed: 2.8, amp: 0.07 });

    const gRing2 = new THREE.Mesh(new THREE.TorusGeometry(tileSize * 0.65, 0.055, 8, 32), emeraldMat);
    gRing2.rotation.x = Math.PI / 2; gRing2.position.y = 0.04;
    startGate.add(gRing2);
    landmarkAnimItems.push({ mesh: gRing2, kind: 'spinZ', speed: 1.2 });

    // 挑高黃金起點凱旋拱門（兩柱立於左右外側 x = ±1.72，橫樑高 y = 3.55，玩家棋子輕鬆由門下穿過！）
    [-1.72, 1.72].forEach((px, pidx) => {
      const pBase = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.42, 0.56), goldRich);
      pBase.position.set(px, 0.21, 0); startGate.add(pBase);
      const pCol = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.20, 3.25, 12), goldBright);
      pCol.position.set(px, 1.92, 0); pCol.castShadow = true; startGate.add(pCol);
      const pStar = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), glowGold);
      pStar.position.set(px, 3.92, 0); startGate.add(pStar);
      landmarkAnimItems.push({ mesh: pStar, kind: 'spinY', speed: pidx === 0 ? 2.4 : -2.4 });
    });
    const archBar = new THREE.Mesh(new THREE.BoxGeometry(4.05, 0.44, 0.48), redCarpet);
    archBar.position.set(0, 3.62, 0); archBar.castShadow = true; startGate.add(archBar);
    const archTrimTop = new THREE.Mesh(new THREE.BoxGeometry(4.22, 0.14, 0.56), goldBright);
    archTrimTop.position.set(0, 3.88, 0); startGate.add(archTrimTop);
    const archTrimBot = new THREE.Mesh(new THREE.BoxGeometry(4.15, 0.12, 0.52), goldBright);
    archTrimBot.position.set(0, 3.38, 0); startGate.add(archTrimBot);

    const startBadge = makeTextSprite('🏁 START・起點領薪', '#fef08a', '#b91c1c');
    startBadge.position.set(0, 4.78, 0);
    startBadge.scale.set(4.6, 1.02, 1);
    startGate.add(startBadge);
    boardGroup.add(startGate);

    // ---------- B. 起點外側宏偉地標：【雙層白玉鎏金・豪華發薪銀行總部】（比照聚富第同級氣派！） ----------
    const g = new THREE.Group();
    g.position.set(corner.x + nx * 5.85, 0, corner.z + nz * 5.85);
    g.lookAt(0, 0, 0);

    // 寬闊黃金白玉迎賓廣場 ＋ 旋轉發財光環 ＋ 紅毯迎賓大道
    const bankRing = new THREE.Mesh(new THREE.TorusGeometry(4.6, 0.14, 8, 36), glowGold);
    bankRing.rotation.x = Math.PI / 2; bankRing.position.y = 0.06;
    g.add(bankRing);
    landmarkAnimItems.push({ mesh: bankRing, kind: 'spinZ', speed: 0.7 });

    const plazaGold = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.22, 5.8), goldBright);
    plazaGold.position.y = 0.11; g.add(plazaGold);
    const plaza = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.42, 5.4), marble);
    plaza.position.y = 0.34; plaza.receiveShadow = true; g.add(plaza);
    const carpet = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.48, 2.35), redCarpet);
    carpet.position.set(0, 0.36, 2.15); g.add(carpet);

    // 一樓主殿 ＋ 左右雙座翡翠金圓頂金庫翼樓 ＋ 6 根黃金巨柱
    const f1 = new THREE.Mesh(new THREE.BoxGeometry(4.6, 2.15, 3.4), marble);
    f1.position.y = 1.62; f1.castShadow = true; g.add(f1);

    [-2.9, 2.9].forEach((wx, widx) => {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.72, 2.7), marble);
      wing.position.set(wx, 1.40, -0.1); wing.castShadow = true; g.add(wing);
      const wDome = new THREE.Mesh(new THREE.SphereGeometry(0.76, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), emeraldMat);
      wDome.position.set(wx, 2.26, -0.1); g.add(wDome);
      const wOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), glowGold);
      wOrb.position.set(wx, 3.22, -0.1); g.add(wOrb);
      landmarkAnimItems.push({ mesh: wOrb, kind: 'spinY', speed: 2.2 });
      landmarkAnimItems.push({ mesh: wOrb, kind: 'pulse', speed: 3.0, phase: widx * 1.5, amp: 0.22 });
    });

    [-1.95, -1.25, -0.62, 0.62, 1.25, 1.95].forEach(px => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.18, 2.18, 12), goldBright);
      col.position.set(px, 1.64, 1.82); col.castShadow = true; g.add(col);
    });
    const gateFrame = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.68, 0.24), goldRich);
    gateFrame.position.set(0, 1.38, 1.72); g.add(gateFrame);
    const gateGlow = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.38, 0.28), glowWin);
    gateGlow.position.set(0, 1.35, 1.74); g.add(gateGlow);

    // 二樓黃金儲備閣 ＋ 巨型黃金穹頂
    const eave1 = new THREE.Mesh(new THREE.BoxGeometry(5.3, 0.28, 4.0), goldBright);
    eave1.position.y = 2.82; g.add(eave1);
    const f2 = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.45, 2.5), marble);
    f2.position.y = 3.65; f2.castShadow = true; g.add(f2);
    [-0.95, 0, 0.95].forEach(wx => {
      const win2 = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.68, 0.10), glowWin);
      win2.position.set(wx, 3.68, 1.28); g.add(win2);
    });
    const eave2 = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.24, 3.0), goldBright);
    eave2.position.y = 4.46; g.add(eave2);
    const mainDome = new THREE.Mesh(new THREE.SphereGeometry(1.65, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.52), goldBright);
    mainDome.position.y = 4.54; mainDome.castShadow = true; g.add(mainDome);

    // 屋頂雙環旋轉巨型發薪金幣 ＋ 4 枚公轉小金幣！
    const giantCoin = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 0.24, 24), goldBright);
    giantCoin.rotation.x = Math.PI / 2; giantCoin.position.y = 6.72;
    g.add(giantCoin);
    landmarkAnimItems.push({ mesh: giantCoin, kind: 'spinY', speed: 2.1 });
    landmarkAnimItems.push({ mesh: giantCoin, kind: 'bob', baseY: 6.72, amp: 0.18, speed: 2.6 });

    const coinHalo = new THREE.Mesh(new THREE.TorusGeometry(1.48, 0.10, 8, 28), emeraldMat);
    coinHalo.position.y = 6.72; coinHalo.rotation.x = Math.PI * 0.35;
    g.add(coinHalo);
    landmarkAnimItems.push({ mesh: coinHalo, kind: 'spinY', speed: -1.6 });

    for (let mi = 0; mi < 4; mi++) {
      const mc = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.10, 14), glowGold);
      mc.rotation.x = Math.PI / 2;
      g.add(mc);
      landmarkAnimItems.push({ mesh: mc, kind: 'orbit', cx: 0, cy: 5.55, cz: 0, radius: 2.45, speed: 1.5, phase: (mi / 4) * Math.PI * 2, bobAmp: 0.25, bobSpeed: 2.4 });
      landmarkAnimItems.push({ mesh: mc, kind: 'spinY', speed: 3.0 });
    }

    const sp = makeTextSprite('💰 起點・發薪銀行總部 💰', '#fef08a', '#991b1b');
    sp.position.set(0, 8.85, 0);
    sp.scale.set(6.2, 1.42, 1);
    g.add(sp);

    boardGroup.add(g);
  }

  function getCompanyPos() {
    const idx = Math.max(0, mapTiles.findIndex(t => t.type === 'gotojail'));
    const corner = getTileCoords(idx);
    return new THREE.Vector3(corner.x + 2.65, 0.35, corner.z - 2.65);
  }

  // 第 24 格（或 40 格第 30 格，強制加班）斜角更後方：🏢 血汗加班公司摩天大樓
  function buildOvertimeTower() {
    const idx = Math.max(0, mapTiles.findIndex(t => t.type === 'gotojail'));
    const corner = getTileCoords(idx);
    const g = new THREE.Group();
    g.position.set(corner.x + 3.85, 0, corner.z - 3.85);
    g.rotation.y = -Math.PI * 0.25;

    const steel = new THREE.MeshStandardMaterial({ color: 0x2c3a57, metalness: 0.4, roughness: 0.4 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x182236, roughness: 0.7 });
    const glow = new THREE.MeshStandardMaterial({ color: 0xffeaa7, emissive: 0xfdcb6e, emissiveIntensity: 0.75 });
    const redBeaconMat = new THREE.MeshBasicMaterial({ color: 0xff3b30 });

    const base = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.35, 3.4), dark);
    base.position.y = 0.175; g.add(base);
    const tower = new THREE.Mesh(new THREE.BoxGeometry(2.6, 3.8, 2.4), steel);
    tower.position.y = 2.2; tower.castShadow = true; g.add(tower);

    // 亮燈加班窗戶陣列
    for (let r = 0; r < 4; r++) {
      for (let c = -1; c <= 1; c++) {
        const w = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.38, 0.08), glow);
        w.position.set(c * 0.72, 1.1 + r * 0.75, 1.22);
        g.add(w);
      }
    }
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 1.0, 8), dark);
    spire.position.y = 4.6; g.add(spire);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 10), redBeaconMat);
    beacon.position.y = 5.15; g.add(beacon);
    landmarkAnimItems.push({ mesh: beacon, kind: 'pulse', speed: 6.0 });

    const sp = makeTextSprite('🏢 血汗公司・強制加班 🏢', '#fef08a', '#1e3a8a');
    sp.position.set(0, 6.0, 0); sp.scale.set(3.5, 0.98, 1); g.add(sp);

    boardGroup.add(g);
  }

  // 依據每塊地的名稱／類型建立專屬 Low-Poly 3D 微縮地標模型
  function createTileLandmarkModel(tile) {
    const g = new THREE.Group();
    const n = tile.name || '';
    const col = new THREE.Color(GAME_DATA.GROUP_COLORS[tile.group] || '#f39c12');
    const mainMat = getSharedStdMat({ color: col, roughness: 0.55 });
    const creamMat = getSharedStdMat({ color: 0xfff6e3, roughness: 0.65 });
    const woodMat = getSharedStdMat({ color: 0x8d5524, roughness: 0.75 });
    const darkMat = getSharedStdMat({ color: 0x263248, roughness: 0.5 });
    const goldMat = getSharedStdMat({ color: 0xffd700, metalness: 0.65, roughness: 0.25 });
    const glowMat = getSharedStdMat({ color: 0xffe58f, emissive: 0xffb703, emissiveIntensity: 0.6 });

    // 小底座
    const pad = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.16, 1.55), getSharedStdMat({ color: 0xdfe6d5, roughness: 0.85 }));
    pad.position.y = 0.08; pad.receiveShadow = true; g.add(pad);

    if (n.includes('阿嬤')) {
      // 溫馨紅磚灶腳小屋＋冒煙煙囪
      const house = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.95, 1.05), getSharedStdMat({ color: 0xd98a5b }));
      house.position.y = 0.62; g.add(house);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(1.05, 0.65, 4), woodMat);
      roof.rotation.y = Math.PI / 4; roof.position.y = 1.4; g.add(roof);
      const chim = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.55, 0.24), darkMat);
      chim.position.set(0.38, 1.5, -0.2); g.add(chim);
    } else if (n.includes('早餐')) {
      // 早餐店紅白遮陽棚＋屋頂大冰奶杯
      const shop = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.9, 1.0), creamMat);
      shop.position.y = 0.6; g.add(shop);
      const awning = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.22, 0.45), getSharedStdMat({ color: 0xe74c3c }));
      awning.position.set(0, 1.0, 0.55); awning.rotation.x = 0.3; g.add(awning);
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.2, 0.65, 12), getSharedStdMat({ color: 0xd4a373 }));
      cup.position.set(0, 1.42, 0); g.add(cup);
      const straw = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.35, 6), getSharedStdMat({ color: 0xe84393 }));
      straw.position.set(0.08, 1.85, 0); straw.rotation.z = -0.25; g.add(straw);
    } else if (n.includes('吃土公園')) {
      // 公園樹＋木長椅＋飲水機
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.6, 8), woodMat);
      tr.position.set(-0.45, 0.45, -0.2); g.add(tr);
      const lf = new THREE.Mesh(new THREE.SphereGeometry(0.48, 10, 10), getSharedStdMat({ color: 0x2ecc71 }));
      lf.position.set(-0.45, 1.05, -0.2); g.add(lf);
      const bench = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.22, 0.35), woodMat);
      bench.position.set(0.35, 0.28, 0.25); g.add(bench);
      const fountain = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.55, 10), getSharedStdMat({ color: 0x74b9ff }));
      fountain.position.set(0.45, 0.44, -0.3); g.add(fountain);
    } else if (n.includes('大餅')) {
      // 畫大餅工廠＋屋頂巨大金黃大餅
      const fac = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.0, 1.05), getSharedStdMat({ color: 0x95a5a6 }));
      fac.position.y = 0.65; g.add(fac);
      const pie = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 0.16, 18), getSharedStdMat({ color: 0xf4c430 }));
      pie.position.set(0, 1.38, 0); g.add(pie);
      landmarkAnimItems.push({ mesh: pie, kind: 'spinY', speed: 1.2 });
    } else if (n.includes('會議室')) {
      // 玻璃會議室＋旋轉時鐘
      const box = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.1, 1.05), getSharedStdMat({ color: 0x74b9ff, transparent: true, opacity: 0.78 }));
      box.position.y = 0.7; g.add(box);
      const clock = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.08, 8, 18), goldMat);
      clock.position.set(0, 1.65, 0); g.add(clock);
      landmarkAnimItems.push({ mesh: clock, kind: 'spinY', speed: 1.6 });
    } else if (n.includes('南工街・宵夜')) {
      // 夜市攤位＋兩顆發光紅燈籠
      const stall = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.75, 0.95), woodMat);
      stall.position.y = 0.52; g.add(stall);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.16, 1.15), getSharedStdMat({ color: 0xe84393 }));
      roof.position.y = 1.38; g.add(roof);
      [-0.6, 0.6].forEach(lx => {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.85, 6), woodMat);
        post.position.set(lx, 0.95, 0.42); g.add(post);
        const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), getSharedStdMat({ color: 0xff3b30, emissive: 0xff3b30, emissiveIntensity: 0.7 }));
        lantern.position.set(lx, 1.12, 0.52); g.add(lantern);
      });
    } else if (n.includes('秘密基地')) {
      // 霓虹粉秘密基地＋拱門
      const baseB = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.1, 1.05), darkMat);
      baseB.position.y = 0.7; g.add(baseB);
      const neon = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.07, 8, 16, Math.PI), getSharedBasicMat({ color: 0xff4da6 }));
      neon.position.set(0, 0.65, 0.56); g.add(neon);
    } else if (n.includes('霸主總部')) {
      // 南工街霸主總部＋屋頂旋轉黃金皇冠
      const hq = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.45, 1.1), darkMat);
      hq.position.y = 0.88; g.add(hq);
      const band = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.18, 1.16), getSharedStdMat({ color: 0xe84393 }));
      band.position.y = 1.3; g.add(band);
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.34, 0.42, 6), goldMat);
      crown.position.y = 1.92; g.add(crown);
      landmarkAnimItems.push({ mesh: crown, kind: 'spinY', speed: 1.5 });
    } else if (n.includes('已讀不回')) {
      // 百慕達藍金字塔＋懸浮「...」氣泡
      const pyr = new THREE.Mesh(new THREE.ConeGeometry(0.85, 1.45, 4), getSharedStdMat({ color: 0x0984e3, roughness: 0.3 }));
      pyr.rotation.y = Math.PI / 4; pyr.position.y = 0.88; g.add(pyr);
      [-0.28, 0, 0.28].forEach(dx => {
        const dot = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), glowMat);
        dot.position.set(dx, 1.85, 0); g.add(dot);
      });
    } else if (n.includes('流量密碼')) {
      // 交易所＋三根上漲長條圖
      const bld = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.95, 1.0), darkMat);
      bld.position.y = 0.62; g.add(bld);
      [0.45, 0.78, 1.15].forEach((h, idx) => {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.28, h, 0.28), getSharedStdMat({ color: idx === 2 ? 0x2ecc71 : 0xf39c12 }));
        bar.position.set((idx - 1) * 0.42, 1.1 + h / 2, 0); g.add(bar);
      });
    } else if (n.includes('史萊姆')) {
      // 木柵欄牧場＋三隻 Q 彈果凍史萊姆
      const fenceMat = woodMat;
      [-0.75, 0.75].forEach(fx => {
        const f = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.42, 1.3), fenceMat);
        f.position.set(fx, 0.35, 0); g.add(f);
      });
      const slimeMat = getSharedStdMat({ color: 0x48dbfb, transparent: true, opacity: 0.85, roughness: 0.2 });
      [[-0.3, 0.2], [0.32, -0.15], [0, 0.35]].forEach(([sx, sz], i) => {
        const sl = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), slimeMat);
        sl.scale.set(1.1, 0.82, 1.1);
        sl.position.set(sx, 0.42, sz); g.add(sl);
        landmarkAnimItems.push({ mesh: sl, kind: 'bob', baseY: 0.42, amp: 0.16, speed: 3.2 + i * 0.6 });
      });
    } else if (n.includes('魔王城')) {
      // 暗紫哥德魔王城堡＋雙角＋發光紅眼
      const cas = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.45, 1.1), getSharedStdMat({ color: 0x3c1e5a }));
      cas.position.y = 0.88; g.add(cas);
      [-0.5, 0.5].forEach(hx => {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.9, 6), darkMat);
        horn.position.set(hx, 2.0, 0); g.add(horn);
      });
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), getSharedBasicMat({ color: 0xff3b30 }));
      eye.position.set(0, 1.05, 0.56); g.add(eye);
    } else if (n.includes('酒館')) {
      // 木屋酒館＋屋頂大啤酒桶
      const tav = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.0, 1.05), woodMat);
      tav.position.y = 0.65; g.add(tav);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.72, 12), getSharedStdMat({ color: 0xc87f28 }));
      barrel.rotation.z = Math.PI / 2; barrel.position.set(0, 1.5, 0); g.add(barrel);
    } else if (n.includes('算命')) {
      // 賽博算命亭＋懸浮水晶球
      const pav = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.82, 0.85, 6), darkMat);
      pav.position.y = 0.58; g.add(pav);
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.38, 14, 14), getSharedStdMat({ color: 0xa29bfe, emissive: 0x6c5ce7, emissiveIntensity: 0.7 }));
      orb.position.set(0, 1.55, 0); g.add(orb);
      landmarkAnimItems.push({ mesh: orb, kind: 'bob', baseY: 1.55, amp: 0.18, speed: 2.8 });
    } else if (n.includes('渡劫')) {
      // 修仙寶塔＋避雷金針
      const p1 = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.72, 0.75, 8), creamMat);
      p1.position.y = 0.52; g.add(p1);
      const r1 = new THREE.Mesh(new THREE.ConeGeometry(0.95, 0.5, 8), goldMat);
      r1.position.y = 1.12; g.add(r1);
      const bolt = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.85, 4), getSharedBasicMat({ color: 0xffeaa7 }));
      bolt.position.y = 1.85; g.add(bolt);
      landmarkAnimItems.push({ mesh: bolt, kind: 'pulse', speed: 5.0 });
    } else if (n.includes('韭菜')) {
      // 韭菜農田＋一整排翠綠高聳韭菜！
      const soil = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.22, 1.25), woodMat);
      soil.position.y = 0.25; g.add(soil);
      const leekMat = getSharedStdMat({ color: 0x2ecc71 });
      for (let rx = -0.5; rx <= 0.51; rx += 0.33) {
        for (let rz = -0.35; rz <= 0.36; rz += 0.35) {
          const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.95, 6), leekMat);
          leaf.position.set(rx, 0.82, rz); g.add(leaf);
        }
      }
    } else if (n.includes('元宇宙')) {
      // 懸浮半透明發光全息方塊（空氣屋）
      const cube = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.05, 1.05), getSharedStdMat({ color: 0x00cec9, transparent: true, opacity: 0.45, emissive: 0x00cec9, emissiveIntensity: 0.45 }));
      cube.position.y = 1.25; g.add(cube);
      landmarkAnimItems.push({ mesh: cube, kind: 'spinY', speed: 1.1 });
      landmarkAnimItems.push({ mesh: cube, kind: 'bob', baseY: 1.25, amp: 0.2, speed: 2.2 });
    } else if (n.includes('外星人')) {
      // 停機坪＋懸浮旋轉幽浮 UFO
      const ufo = new THREE.Group();
      const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.18, 16), getSharedStdMat({ color: 0xdfe6e9, metalness: 0.7, roughness: 0.2 }));
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 10, 0, Math.PI * 2, 0, Math.PI / 2), getSharedStdMat({ color: 0x55efc4, emissive: 0x00b894, emissiveIntensity: 0.6 }));
      dome.position.y = 0.08;
      ufo.add(saucer, dome);
      ufo.position.y = 1.45; g.add(ufo);
      landmarkAnimItems.push({ mesh: ufo, kind: 'bob', baseY: 1.45, amp: 0.22, speed: 2.6 });
    } else if (n.includes('自由塔') || n.includes('多元宇宙')) {
      // 超高摩天地王塔＋發光觀景環
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.62, 2.4, 8), creamMat);
      body.position.y = 1.35; g.add(body);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.1, 8, 18), goldMat);
      ring.rotation.x = Math.PI / 2; ring.position.y = 1.95; g.add(ring);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.85, 8), goldMat);
      tip.position.y = 2.95; g.add(tip);
      landmarkAnimItems.push({ mesh: ring, kind: 'spinZ', speed: 1.4 });
    } else if (tile.type === 'portal') {
      if (n.includes('卡車')) {
        // 轉生大卡車
        const cargo = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.78, 0.8), creamMat);
        cargo.position.set(-0.18, 0.65, 0); g.add(cargo);
        const cab = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.62, 0.78), getSharedStdMat({ color: 0x0984e3 }));
        cab.position.set(0.62, 0.56, 0); g.add(cab);
      } else if (n.includes('任意門')) {
        // 經典粉紅任意門框＋紫色漩渦
        const frame = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.55, 0.18), getSharedStdMat({ color: 0xff76a8 }));
        frame.position.y = 0.92; g.add(frame);
        const inner = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.28, 0.22), getSharedStdMat({ color: 0x6c5ce7, emissive: 0x6c5ce7, emissiveIntensity: 0.55 }));
        inner.position.y = 0.92; g.add(inner);
      } else {
        // 公車站牌／星際高鐵拱門
        const arch = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.14, 10, 18, Math.PI), getSharedStdMat({ color: 0x6c5ce7, metalness: 0.5 }));
        arch.position.y = 0.25; g.add(arch);
        const orb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 10), glowMat);
        orb.position.y = 0.9; g.add(orb);
        landmarkAnimItems.push({ mesh: orb, kind: 'bob', baseY: 0.9, amp: 0.15, speed: 3.0 });
      }
    } else if (tile.type === 'event') {
      // 命運／機會金色浮空奇觀柱
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 0.5, 10), darkMat);
      ped.position.y = 0.4; g.add(ped);
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.48), goldMat);
      gem.position.y = 1.38; g.add(gem);
      landmarkAnimItems.push({ mesh: gem, kind: 'spinY', speed: 1.8 });
      landmarkAnimItems.push({ mesh: gem, kind: 'bob', baseY: 1.38, amp: 0.18, speed: 2.5 });
    } else if (tile.type === 'tax') {
      // 稅務金庫＋懸浮鑽石
      const vault = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.0, 1.0), darkMat);
      vault.position.y = 0.65; g.add(vault);
      const dia = new THREE.Mesh(new THREE.OctahedronGeometry(0.42), getSharedStdMat({ color: 0x74b9ff, emissive: 0x0984e3, emissiveIntensity: 0.5 }));
      dia.position.y = 1.65; g.add(dia);
      landmarkAnimItems.push({ mesh: dia, kind: 'spinY', speed: 2.0 });
    } else if (tile.type === 'supply') {
      // 🛍️ v11.7.0 3D 精品道具商店（店面＋遮陽棚＋屋頂旋轉金幣招牌）
      const shopBody = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.96, 1.05), getSharedStdMat({ color: 0x0e7490, roughness: 0.38, metalness: 0.25 }));
      shopBody.position.y = 0.62; g.add(shopBody);
      const awning = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.16, 0.48), getSharedStdMat({ color: 0xf97316, roughness: 0.5 }));
      awning.position.set(0, 1.02, 0.44); awning.rotation.x = 0.35; g.add(awning);
      const winGlass = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.45, 0.08), getSharedBasicMat({ color: 0x67e8f9 }));
      winGlass.position.set(0, 0.56, 0.52); g.add(winGlass);
      const roofCoin = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.10, 16), goldMat);
      roofCoin.rotation.x = Math.PI / 2; roofCoin.position.y = 1.48; g.add(roofCoin);
      landmarkAnimItems.push({ mesh: roofCoin, kind: 'spinY', speed: 2.2 });
    } else if (n.includes('豆漿')) {
      // 巷口豆漿店：暖白小店＋屋頂冒氣大碗公豆漿
      const shop = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.9, 1.05), creamMat);
      shop.position.y = 0.6; g.add(shop);
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.25, 0.35, 14), getSharedStdMat({ color: 0xe67e22 }));
      bowl.position.y = 1.25; g.add(bowl);
      const milk = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.06, 14), creamMat);
      milk.position.y = 1.44; g.add(milk);
    } else if (n.includes('洗衣')) {
      // 自助洗衣坊：淺藍屋身＋滾筒洗衣機圓窗
      const shop = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.05, 1.05), getSharedStdMat({ color: 0x74b9ff }));
      shop.position.y = 0.68; g.add(shop);
      const drum = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.07, 8, 16), creamMat);
      drum.position.set(0, 0.72, 0.56); g.add(drum);
      landmarkAnimItems.push({ mesh: drum, kind: 'spinZ', speed: 3.0 });
    } else if (n.includes('便利商店')) {
      // 社畜便利商店：白底＋經典紅綠橘三色條紋招牌
      const shop = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.05, 1.05), creamMat);
      shop.position.y = 0.68; g.add(shop);
      [0xe74c3c, 0x2ecc71, 0xf39c12].forEach((c, i) => {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.14, 1.1), getSharedStdMat({ color: c }));
        bar.position.y = 1.02 + i * 0.15; g.add(bar);
      });
    } else if (n.includes('夾娃娃')) {
      // 夾娃娃機店：粉紅玻璃櫥窗＋裡面三隻圓球娃娃
      const cab = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.45, 1.05), getSharedStdMat({ color: 0xff76a8, transparent: true, opacity: 0.75 }));
      cab.position.y = 0.88; g.add(cab);
      [-0.3, 0, 0.3].forEach((dx, i) => {
        const plush = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), getSharedStdMat({ color: [0xffeaa7, 0x74b9ff, 0x55efc4][i] }));
        plush.position.set(dx, 0.52, 0); g.add(plush);
      });
    } else if (n.includes('鹽酥雞')) {
      // 南工街鹽酥雞：暖黃攤車＋金黃酥脆雞塊山
      const cart = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.8, 1.0), getSharedStdMat({ color: 0xe67e22 }));
      cart.position.y = 0.55; g.add(cart);
      const pile = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.65, 8), getSharedStdMat({ color: 0xf4c430 }));
      pile.position.y = 1.25; g.add(pile);
    } else if (n.includes('手搖飲')) {
      // 南工街手搖飲：巨型珍奶杯建築＋粗黑吸管
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.42, 1.4, 14), getSharedStdMat({ color: 0xdfb17b }));
      cup.position.y = 0.86; g.add(cup);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), creamMat);
      cap.position.y = 1.55; g.add(cap);
      const straw = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.7, 8), darkMat);
      straw.position.set(0.15, 2.05, 0); straw.rotation.z = -0.2; g.add(straw);
    } else if (n.includes('網咖')) {
      // 網咖包台聖地：黑底霓虹巨型螢幕＋發光鍵盤
      const bld = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.0, 1.05), darkMat);
      bld.position.y = 0.65; g.add(bld);
      const mon = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.7, 0.1), getSharedBasicMat({ color: 0x00d2d3 }));
      mon.position.set(0, 1.5, 0); g.add(mon);
    } else if (n.includes('拉麵')) {
      // 深夜拉麵屋台：日式木棚＋紅暖簾＋屋頂拉麵碗
      const hut = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.95, 1.0), woodMat);
      hut.position.y = 0.62; g.add(hut);
      const curtain = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.35, 0.08), getSharedStdMat({ color: 0xc0392b }));
      curtain.position.set(0, 0.95, 0.54); g.add(curtain);
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.25, 0.35, 12), getSharedStdMat({ color: 0xc0392b }));
      bowl.position.y = 1.32; g.add(bowl);
    } else if (n.includes('套圈圈')) {
      // 夜市套圈圈攤：彩色瓶柱＋懸浮旋轉套環
      const baseT = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.55, 1.1), woodMat);
      baseT.position.y = 0.42; g.add(baseT);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.08, 8, 16), getSharedStdMat({ color: 0x00cec9 }));
      ring.rotation.x = Math.PI / 2; ring.position.y = 1.35; g.add(ring);
      landmarkAnimItems.push({ mesh: ring, kind: 'bob', baseY: 1.35, amp: 0.2, speed: 3.0 });
    } else if (n.includes('貓咪')) {
      // 貓咪中途咖啡廳：溫馨奶油屋＋屋頂立體貓耳
      const cafe = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.0, 1.05), creamMat);
      cafe.position.y = 0.65; g.add(cafe);
      [-0.45, 0.45].forEach(ex => {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.55, 4), getSharedStdMat({ color: 0xf39c12 }));
        ear.position.set(ex, 1.42, 0); g.add(ear);
      });
    } else if (n.includes('水晶')) {
      // 妖精水晶工坊：巨型發光紫水晶簇
      [[-0.35, 1.1, 0.2], [0, 1.65, 0], [0.35, 1.2, -0.15]].forEach(([cx, ch, cz]) => {
        const crys = new THREE.Mesh(new THREE.OctahedronGeometry(0.35), getSharedStdMat({ color: 0xa29bfe, emissive: 0x6c5ce7, emissiveIntensity: 0.55 }));
        crys.scale.set(0.8, ch / 0.7, 0.8); crys.position.set(cx, 0.2 + ch / 2, cz); g.add(crys);
      });
    } else if (n.includes('溫泉')) {
      // 龍族溫泉會館：青石湯池＋發光藍水＋日式屋簷
      const pool = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.85, 0.45, 14), getSharedStdMat({ color: 0x636e72 }));
      pool.position.y = 0.38; g.add(pool);
      const water = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.1, 14), getSharedBasicMat({ color: 0x48dbfb }));
      water.position.y = 0.6; g.add(water);
      const steam = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), getSharedBasicMat({ color: 0xffffff, transparent: true, opacity: 0.55 }));
      steam.position.y = 1.25; g.add(steam);
      landmarkAnimItems.push({ mesh: steam, kind: 'bob', baseY: 1.25, amp: 0.25, speed: 2.0 });
    } else if (n.includes('御劍')) {
      // 御劍飛行駕訓班：發光巨型飛劍懸浮於道場上空
      const dojo = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.85, 0.5, 8), creamMat);
      dojo.position.y = 0.4; g.add(dojo);
      const sword = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 1.55), goldMat);
      sword.position.y = 1.45; g.add(sword);
      landmarkAnimItems.push({ mesh: sword, kind: 'spinY', speed: 2.0 });
    } else if (n.includes('靈石') || n.includes('量子股票')) {
      // 交易所大廳：高聳玻璃大樓＋旋轉金色金字塔標誌
      const hall = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.5, 1.1), getSharedStdMat({ color: 0x2c3e50 }));
      hall.position.y = 0.9; g.add(hall);
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.42), goldMat);
      gem.position.y = 2.05; g.add(gem);
      landmarkAnimItems.push({ mesh: gem, kind: 'spinY', speed: 1.8 });
    } else if (n.includes('算力')) {
      // 雲端算力中心：三座發光藍光伺服器機櫃
      [-0.45, 0, 0.45].forEach(sx => {
        const rack = new THREE.Mesh(new THREE.BoxGeometry(0.36, 1.45, 0.85), darkMat);
        rack.position.set(sx, 0.88, 0); g.add(rack);
        const led = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.12, 0.88), getSharedBasicMat({ color: 0x00cec9 }));
        led.position.set(sx, 1.35, 0); g.add(led);
      });
    } else if (n.includes('夜總會')) {
      // 賽博霓虹夜總會：紫黑舞廳＋屋頂旋轉霓虹迪斯可球
      const club = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.1, 1.1), getSharedStdMat({ color: 0x2d1438 }));
      club.position.y = 0.7; g.add(club);
      const disco = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 10), getSharedStdMat({ color: 0xff4da6, metalness: 0.85, roughness: 0.15 }));
      disco.position.y = 1.7; g.add(disco);
      landmarkAnimItems.push({ mesh: disco, kind: 'spinY', speed: 2.5 });
    } else if (n.includes('遊艇')) {
      // 浮空遊艇俱樂部：雪白豪華遊艇船身
      const hull = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.45, 0.72), creamMat);
      hull.position.y = 0.85; g.add(hull);
      const deck = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.42, 0.56), getSharedStdMat({ color: 0x0984e3 }));
      deck.position.set(-0.1, 1.25, 0); g.add(deck);
      landmarkAnimItems.push({ mesh: hull, kind: 'bob', baseY: 0.85, amp: 0.12, speed: 2.2 });
    } else if (n.includes('熱氣球')) {
      // 秘境熱氣球莊園：懸浮巨型彩色熱氣球
      const basket = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.3, 0.35), woodMat);
      basket.position.y = 0.55; g.add(basket);
      const balloon = new THREE.Mesh(new THREE.SphereGeometry(0.62, 14, 12), getSharedStdMat({ color: 0xe84393 }));
      balloon.position.y = 1.65; g.add(balloon);
      landmarkAnimItems.push({ mesh: balloon, kind: 'bob', baseY: 1.65, amp: 0.22, speed: 2.0 });
    } else if (n.includes('盲盒')) {
      // 黃金盲盒旗艦店：巨型問號金箱
      const cube = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.25, 1.25), goldMat);
      cube.position.y = 0.85; g.add(cube);
      landmarkAnimItems.push({ mesh: cube, kind: 'spinY', speed: 0.9 });
    } else if (n.includes('賭場') || n.includes('歌劇院') || n.includes('亞特蘭提斯') || n.includes('天宮') || n.includes('總壇') || n.includes('創世神殿')) {
      // 傳奇地產專屬：超氣派雙層黃金穹頂帝王宮殿＋浮空寶石！
      const pal1 = new THREE.Mesh(new THREE.BoxGeometry(1.65, 1.2, 1.35), creamMat);
      pal1.position.y = 0.75; g.add(pal1);
      const pal2 = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.95, 1.0), mainMat);
      pal2.position.y = 1.8; g.add(pal2);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.65, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), goldMat);
      dome.position.y = 2.25; g.add(dome);
      const crownGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.36), glowMat);
      crownGem.position.y = 3.25; g.add(crownGem);
      landmarkAnimItems.push({ mesh: crownGem, kind: 'spinY', speed: 2.2 });
    } else {
      // 通用精緻主題小洋房（含 40 格擴充格）
      const b = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.15, 1.0), mainMat);
      b.position.y = 0.72; g.add(b);
      const r = new THREE.Mesh(new THREE.ConeGeometry(1.0, 0.65, 4), goldMat);
      r.rotation.y = Math.PI / 4; r.position.y = 1.62; g.add(r);
    }

    g.traverse(o => { if (o.isMesh) o.castShadow = true; });
    return g;
  }

  // 在每個外圈地塊的正後方沿放射方向放置專屬 3D 主題地標模型
  // 👼😈 v9.5.3 天使聖域＆惡魔地獄全 10 格專屬 3D 立體地標模型
  // 👼😈 v15.0.0 天堂聖域 5 座 ＋ 地獄熔岩 5 座全動態專屬 3D 祭壇模型！
  function createRealmTileModel(tile) {
    const g = new THREE.Group();
    const isRich = tile.realm === 'rich';
    const baseMat  = getSharedStdMat({ color: isRich ? 0xfff8e7 : 0x26121a, roughness: 0.42, metalness: isRich ? 0.18 : 0.35 });
    const goldMat  = getSharedStdMat({ color: 0xfacc15, metalness: 0.84, roughness: 0.18 });
    const whiteMat = getSharedStdMat({ color: 0xf8fafc, roughness: 0.30 });
    const skyMat   = getSharedStdMat({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.85 });
    const obsMat   = getSharedStdMat({ color: 0x1e1b2e, roughness: 0.50, metalness: 0.42 });
    const lavaMat  = getSharedStdMat({ color: 0xff5722, emissive: 0xea580c, emissiveIntensity: 1.1 });
    const redMat   = getSharedStdMat({ color: 0xef4444, emissive: 0xb91c1c, emissiveIntensity: 0.9 });

    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.36, 0.34, 16), baseMat);
    plinth.position.y = 0.17; g.add(plinth);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.065, 8, 24), isRich ? goldMat : lavaMat);
    rim.rotation.x = Math.PI / 2; rim.position.y = 0.34; g.add(rim);

    if (tile.type === 'rich_wings') {
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 1.25, 12), whiteMat);
      core.position.y = 0.96; g.add(core);
      const wingGrp = new THREE.Group(); wingGrp.position.y = 1.65;
      [-0.65, 0.65].forEach(wx => {
        const w = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.42, 0.12), whiteMat);
        w.position.set(wx, 0.12, 0); w.rotation.z = wx < 0 ? 0.35 : -0.35; wingGrp.add(w);
      });
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.06, 8, 20), goldMat);
      halo.rotation.x = Math.PI / 2; halo.position.y = 0.55; wingGrp.add(halo);
      landmarkAnimItems.push({ mesh: wingGrp, kind: 'bob', baseY: 1.65, amp: 0.22, speed: 2.8 });
      landmarkAnimItems.push({ mesh: wingGrp, kind: 'spinY', speed: 1.2 });
      g.add(wingGrp);
    } else if (tile.type === 'rich_miracle') {
      const chest = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.72, 0.85), goldMat);
      chest.position.y = 0.72; g.add(chest);
      for (let i = 0; i < 3; i++) {
        const c = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.08, 14), goldMat);
        c.rotation.x = Math.PI / 2; g.add(c);
        landmarkAnimItems.push({ mesh: c, kind: 'orbit', cx: 0, cy: 1.68, cz: 0, radius: 0.68, speed: 2.0, phase: (i / 3) * Math.PI * 2, bobAmp: 0.20, bobSpeed: 3.0 });
        landmarkAnimItems.push({ mesh: c, kind: 'spinY', speed: 3.2 });
      }
    } else if (tile.type === 'rich_decree') {
      const ped = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.15, 0.75), whiteMat);
      ped.position.y = 0.92; g.add(ped);
      const hammer = new THREE.Group(); hammer.position.y = 1.95;
      const hd = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.44, 0.44), goldMat); hammer.add(hd);
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.85, 8), skyMat); st.position.y = -0.45; hammer.add(st);
      landmarkAnimItems.push({ mesh: hammer, kind: 'bob', baseY: 1.95, amp: 0.24, speed: 3.4 });
      g.add(hammer);
    } else if (tile.type === 'rich_aura') {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.46, 1.25, 12), whiteMat);
      col.position.y = 0.96; g.add(col);
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.40, 0.45, 8), goldMat);
      crown.position.y = 1.95; g.add(crown);
      landmarkAnimItems.push({ mesh: crown, kind: 'spinY', speed: 2.0 });
      landmarkAnimItems.push({ mesh: crown, kind: 'bob', baseY: 1.95, amp: 0.16, speed: 2.6 });
    } else if (tile.type === 'rich_rainbow') {
      const shield = new THREE.Mesh(new THREE.OctahedronGeometry(0.68, 0), skyMat);
      shield.scale.set(0.95, 1.25, 0.38); shield.position.y = 1.48; g.add(shield);
      landmarkAnimItems.push({ mesh: shield, kind: 'spinY', speed: 1.8 });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.065, 8, 24), goldMat);
      ring.position.y = 1.48; g.add(ring);
      landmarkAnimItems.push({ mesh: ring, kind: 'spinZ', speed: 2.2 });
    } else if (tile.type === 'hell_contract') {
      const altar = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.95, 0.85), obsMat);
      altar.position.y = 0.82; g.add(altar);
      const scroll = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 1.15, 12), redMat);
      scroll.rotation.z = Math.PI / 2; scroll.position.y = 1.72; g.add(scroll);
      landmarkAnimItems.push({ mesh: scroll, kind: 'spinY', speed: 1.9 });
      landmarkAnimItems.push({ mesh: scroll, kind: 'bob', baseY: 1.72, amp: 0.18, speed: 2.6 });
    } else if (tile.type === 'hell_fury') {
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.62, 0.65, 10), obsMat);
      bowl.position.y = 0.68; g.add(bowl);
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.58, 1), lavaMat);
      orb.position.y = 1.55; g.add(orb);
      landmarkAnimItems.push({ mesh: orb, kind: 'pulse', speed: 3.6, amp: 0.22 });
      landmarkAnimItems.push({ mesh: orb, kind: 'spinY', speed: 2.5 });
    } else if (tile.type === 'hell_chain') {
      [-0.55, 0.55].forEach(px => {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 1.85, 8), obsMat);
        post.position.set(px, 1.25, 0); g.add(post);
      });
      const chainRing = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.10, 8, 18), lavaMat);
      chainRing.position.y = 1.52; g.add(chainRing);
      landmarkAnimItems.push({ mesh: chainRing, kind: 'swayZ', speed: 2.6, amp: 0.35 });
    } else if (tile.type === 'hell_exchange') {
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.42, 1.25, 10), obsMat);
      stand.position.y = 0.96; g.add(stand);
      const eye = new THREE.Mesh(new THREE.OctahedronGeometry(0.54, 0), redMat);
      eye.position.y = 1.95; g.add(eye);
      landmarkAnimItems.push({ mesh: eye, kind: 'pulse', speed: 3.2, amp: 0.20 });
      landmarkAnimItems.push({ mesh: eye, kind: 'spinY', speed: 2.2 });
    } else {
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.48, 1.15, 10), obsMat);
      ped.position.y = 0.92; g.add(ped);
      const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.12, 8, 18), lavaMat);
      wheel.position.y = 1.78; g.add(wheel);
      landmarkAnimItems.push({ mesh: wheel, kind: 'spinZ', speed: 3.2 });
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), redMat);
      gem.position.y = 1.78; g.add(gem);
      landmarkAnimItems.push({ mesh: gem, kind: 'spinY', speed: -2.4 });
    }

    g.traverse(o => { if (o.isMesh) o.castShadow = true; });
    return g;
  }

  // 🏦 v14.2.0 皇家中央銀行 6 座全動態專屬 3D 金融櫃台模型！
  function createBankTileModel(tile) {
    const g = new THREE.Group();
    const darkMat    = getSharedStdMat({ color: 0x064e3b, roughness: 0.38, metalness: 0.36 });
    const marbleMat  = getSharedStdMat({ color: 0xf8fafc, roughness: 0.36 });
    const goldMat    = getSharedStdMat({ color: 0xfacc15, metalness: 0.84, roughness: 0.18 });
    const emeraldMat = getSharedStdMat({ color: 0x10b981, emissive: 0x059669, emissiveIntensity: 0.85 });
    const emGlow     = getSharedBasicMat({ color: 0x34d399 });

    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.22, 1.38, 0.32, 16), darkMat);
    plinth.position.y = 0.16; g.add(plinth);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1.24, 0.06, 8, 24), goldMat);
    rim.rotation.x = Math.PI / 2; rim.position.y = 0.32; g.add(rim);

    if (tile.type === 'bank_loan') {
      const cardGrp = new THREE.Group();
      cardGrp.position.y = 1.35;
      const card = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.96, 0.16), goldMat);
      cardGrp.add(card);
      const chip = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.28, 0.20), emeraldMat);
      chip.position.set(-0.36, 0.06, 0.02); cardGrp.add(chip);
      landmarkAnimItems.push({ mesh: cardGrp, kind: 'spinY', speed: 1.5 });
      landmarkAnimItems.push({ mesh: cardGrp, kind: 'bob', baseY: 1.35, amp: 0.16, speed: 2.6 });
      g.add(cardGrp);
    } else if (tile.type === 'bank_deposit') {
      for (let i = 0; i < 3; i++) {
        const hBar = 0.72 + i * 0.48;
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.34, hBar, 0.34), emeraldMat);
        bar.position.set(-0.50 + i * 0.50, 0.34 + hBar / 2, 0); g.add(bar);
        landmarkAnimItems.push({ mesh: bar, kind: 'bob', baseY: 0.34 + hBar / 2, amp: 0.12, speed: 2.8, phase: i * 0.9 });
      }
      const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.12, 18), goldMat);
      coin.rotation.x = Math.PI / 2; coin.position.set(0.50, 2.38, 0); g.add(coin);
      landmarkAnimItems.push({ mesh: coin, kind: 'spinY', speed: 2.4 });
    } else if (tile.type === 'bank_insure') {
      const shield = new THREE.Mesh(new THREE.OctahedronGeometry(0.82, 0), goldMat);
      shield.scale.set(0.95, 1.25, 0.35); shield.position.y = 1.42; g.add(shield);
      landmarkAnimItems.push({ mesh: shield, kind: 'spinY', speed: 1.4 });
      const halo = new THREE.Mesh(new THREE.TorusGeometry(1.02, 0.07, 8, 24), emGlow);
      halo.position.y = 1.42; g.add(halo);
      landmarkAnimItems.push({ mesh: halo, kind: 'spinZ', speed: 2.0 });
    } else if (tile.type === 'bank_foreclose') {
      const block = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 0.32, 12), marbleMat);
      block.position.set(0, 0.48, 0); g.add(block);
      const gavel = new THREE.Group();
      gavel.position.set(-0.25, 1.25, 0);
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.45, 8), marbleMat);
      handle.position.set(0.35, 0, 0); handle.rotation.z = -Math.PI / 2; gavel.add(handle);
      const head = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.30, 0.82, 12), goldMat);
      head.position.set(0.92, 0, 0); gavel.add(head);
      landmarkAnimItems.push({ mesh: gavel, kind: 'swayZ', speed: 3.6, amp: 0.45 });
      g.add(gavel);
    } else if (tile.type === 'bank_bond') {
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.76, 0), emeraldMat);
      gem.position.y = 1.55; g.add(gem);
      landmarkAnimItems.push({ mesh: gem, kind: 'spinY', speed: 2.0 });
      landmarkAnimItems.push({ mesh: gem, kind: 'bob', baseY: 1.55, amp: 0.14, speed: 2.5 });
      const ring1 = new THREE.Mesh(new THREE.TorusGeometry(1.04, 0.07, 8, 24), goldMat);
      ring1.rotation.x = Math.PI / 3; ring1.position.y = 1.55; g.add(ring1);
      landmarkAnimItems.push({ mesh: ring1, kind: 'spinY', speed: -1.8 });
      const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.055, 8, 22), emGlow);
      ring2.rotation.z = Math.PI / 4; ring2.position.y = 1.55; g.add(ring2);
      landmarkAnimItems.push({ mesh: ring2, kind: 'spinX', speed: 2.2 });
    } else {
      const hall = new THREE.Mesh(new THREE.BoxGeometry(1.32, 1.05, 0.92), marbleMat);
      hall.position.y = 0.84; g.add(hall);
      const scaleGrp = new THREE.Group();
      scaleGrp.position.y = 1.85;
      const beam = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.12, 0.14), goldMat);
      scaleGrp.add(beam);
      [-0.72, 0.72].forEach(sx => {
        const pan = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.18, 0.14, 12), emeraldMat);
        pan.position.set(sx, -0.32, 0); scaleGrp.add(pan);
      });
      landmarkAnimItems.push({ mesh: scaleGrp, kind: 'swayZ', speed: 2.1, amp: 0.24 });
      g.add(scaleGrp);
    }
    g.traverse(o => { if (o.isMesh) o.castShadow = true; });
    return g;
  }

  // ⚔️ v12.0.0 羅馬決鬥競技場 6 座專屬 3D 擂台模型
  // ⚔️ v15.3.0 羅馬決鬥競技場 6 座全動態專屬 3D 擂台雕塑！
  function createArenaTileModel(tile) {
    const g = new THREE.Group();
    const darkMat  = getSharedStdMat({ color: 0x29130b, roughness: 0.45, metalness: 0.40 });
    const stoneMat = getSharedStdMat({ color: 0xe7d6b8, roughness: 0.55 });
    const flameMat = getSharedStdMat({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 1.15 });
    const redMat   = getSharedStdMat({ color: 0xdc2626, roughness: 0.35 });
    const goldMat  = getSharedStdMat({ color: 0xfacc15, metalness: 0.85, roughness: 0.16 });
    const steelMat = getSharedStdMat({ color: 0xe2e8f0, metalness: 0.90, roughness: 0.15 });

    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.24, 1.42, 0.34, 16), darkMat);
    plinth.position.y = 0.17; g.add(plinth);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1.26, 0.068, 8, 24), flameMat);
    rim.rotation.x = Math.PI / 2; rim.position.y = 0.34; g.add(rim);

    if (tile.type === 'arena_dice') {
      [-0.45, 0.45].forEach(ang => {
        const sw = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.65, 0.06), steelMat);
        sw.position.set(0, 1.15, -0.22); sw.rotation.z = ang; g.add(sw);
      });
      const d1 = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.58, 0.58), goldMat);
      d1.position.set(-0.46, 1.35, 0.28); g.add(d1);
      landmarkAnimItems.push({ mesh: d1, kind: 'spinY', speed: 2.2 });
      const d2 = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.58, 0.58), redMat);
      d2.position.set(0.46, 1.55, 0.28); g.add(d2);
      landmarkAnimItems.push({ mesh: d2, kind: 'spinX', speed: -2.4 });
    } else if (tile.type === 'arena_rps') {
      const fist = new THREE.Mesh(new THREE.DodecahedronGeometry(0.62, 0), redMat);
      fist.position.y = 1.38; g.add(fist);
      landmarkAnimItems.push({ mesh: fist, kind: 'pulse', speed: 3.2, amp: 0.16 });
      const r1 = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.065, 8, 22), goldMat);
      r1.position.y = 1.38; r1.rotation.x = 0.6; g.add(r1);
      landmarkAnimItems.push({ mesh: r1, kind: 'spinY', speed: 2.0 });
      const r2 = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.055, 8, 22), flameMat);
      r2.position.y = 1.38; r2.rotation.z = 0.6; g.add(r2);
      landmarkAnimItems.push({ mesh: r2, kind: 'spinX', speed: -1.8 });
    } else if (tile.type === 'arena_loot') {
      const chest = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.78, 0.82), redMat);
      chest.position.y = 0.74; g.add(chest);
      const band = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.20, 0.88), goldMat);
      band.position.y = 0.92; g.add(band);
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), flameMat);
      gem.position.y = 1.82; g.add(gem);
      landmarkAnimItems.push({ mesh: gem, kind: 'bob', baseY: 1.82, amp: 0.22, speed: 3.0 });
      landmarkAnimItems.push({ mesh: gem, kind: 'spinY', speed: 2.5 });
    } else if (tile.type === 'arena_deed') {
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.62, 0.65, 8), stoneMat);
      ped.position.y = 0.65; g.add(ped);
      const ham = new THREE.Group(); ham.position.y = 1.68;
      ham.add(new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.52, 0.52), steelMat));
      ham.add(new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.14, 0.56), goldMat));
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.95, 8), darkMat);
      handle.position.y = -0.55; ham.add(handle);
      landmarkAnimItems.push({ mesh: ham, kind: 'bob', baseY: 1.68, amp: 0.22, speed: 3.2 });
      landmarkAnimItems.push({ mesh: ham, kind: 'spinY', speed: 1.4 });
      g.add(ham);
    } else if (tile.type === 'arena_bounty') {
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.56, 0.62, 8), goldMat);
      crown.position.y = 1.25; g.add(crown);
      landmarkAnimItems.push({ mesh: crown, kind: 'spinY', speed: 1.8 });
      const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.46, 0), flameMat);
      flame.scale.set(0.85, 1.4, 0.85); flame.position.y = 2.08; g.add(flame);
      landmarkAnimItems.push({ mesh: flame, kind: 'pulse', speed: 3.6, amp: 0.20 });
    } else {
      const miniWall = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.24, 8, 20), stoneMat);
      miniWall.rotation.x = Math.PI / 2; miniWall.position.y = 0.62; g.add(miniWall);
      const miniCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.44, 0), flameMat);
      miniCore.position.y = 1.52; g.add(miniCore);
      landmarkAnimItems.push({ mesh: miniCore, kind: 'spinY', speed: 2.8 });
      const miniRing = new THREE.Mesh(new THREE.TorusGeometry(1.02, 0.06, 8, 22), goldMat);
      miniRing.position.y = 1.52; miniRing.rotation.x = 0.5; g.add(miniRing);
      landmarkAnimItems.push({ mesh: miniRing, kind: 'spinZ', speed: 2.2 });
    }

    g.traverse(o => { if (o.isMesh) o.castShadow = true; });
    return g;
  }

  function createTempleTileModel(tile) {
    const g = new THREE.Group();
    const basaltMat   = getSharedStdMat({ color: 0x1c212b, roughness: 0.85, metalness: 0.15 });
    const sandstoneMat = getSharedStdMat({ color: 0x6b6357, roughness: 0.88 });
    const bronzeMat   = getSharedStdMat({ color: 0xb45309, metalness: 0.76, roughness: 0.34 });
    const oldGoldMat  = getSharedStdMat({ color: 0xd97706, metalness: 0.82, roughness: 0.28 });
    const mysticTeal  = getSharedStdMat({ color: 0x2dd4bf, emissive: 0x0f766e, emissiveIntensity: 1.15 });
    const amberFire   = getSharedStdMat({ color: 0xfbbf24, emissive: 0xb45309, emissiveIntensity: 1.2 });
    const crimsonSeal = getSharedStdMat({ color: 0x991b1b, emissive: 0x7f1d1d, emissiveIntensity: 0.75 });

    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.22, 1.42, 0.34, 8), basaltMat);
    plinth.position.y = 0.17; g.add(plinth);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1.24, 0.065, 8, 24), bronzeMat);
    rim.rotation.x = Math.PI / 2; rim.position.y = 0.34; g.add(rim);

    if (tile.type === 'temple_epoch') {
      const shrine = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.92, 1.38, 6), sandstoneMat);
      shrine.position.y = 1.02; g.add(shrine);
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.56, 0), mysticTeal);
      gem.scale.set(0.8, 1.35, 0.8); gem.position.y = 2.38; g.add(gem);
      landmarkAnimItems.push({ mesh: gem, kind: 'spinY', speed: 1.4 });
      landmarkAnimItems.push({ mesh: gem, kind: 'bob', baseY: 2.38, amp: 0.18, speed: 2.2 });
      const halo1 = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.07, 8, 24), oldGoldMat);
      halo1.position.y = 2.38; halo1.rotation.x = Math.PI * 0.35; g.add(halo1);
      landmarkAnimItems.push({ mesh: halo1, kind: 'spinY', speed: -1.6 });
      const halo2 = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.055, 8, 24), bronzeMat);
      halo2.position.y = 2.38; halo2.rotation.z = Math.PI * 0.3; g.add(halo2);
      landmarkAnimItems.push({ mesh: halo2, kind: 'spinX', speed: 1.2 });
    } else if (tile.type === 'temple_wish') {
      const basin = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 0.78, 0.62, 8), sandstoneMat);
      basin.position.y = 0.64; g.add(basin);
      const water = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.86, 0.12, 16), mysticTeal);
      water.position.y = 0.94; g.add(water);
      landmarkAnimItems.push({ mesh: water, kind: 'pulse', speed: 2.2, amp: 0.06 });
      for (let wi = 0; wi < 3; wi++) {
        const wisp = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), amberFire);
        g.add(wisp);
        landmarkAnimItems.push({ mesh: wisp, kind: 'orbit', cx: 0, cy: 1.68, cz: 0, radius: 0.65, speed: 1.6, phase: (wi / 3) * Math.PI * 2, bobAmp: 0.22, bobSpeed: 2.8 });
      }
    } else if (tile.type === 'temple_resonance') {
      const obelisk = new THREE.Mesh(new THREE.ConeGeometry(0.54, 2.45, 4), basaltMat);
      obelisk.position.y = 1.56; g.add(obelisk);
      const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.065, 8, 22), mysticTeal);
      ring1.rotation.x = Math.PI / 2; ring1.position.y = 1.35; g.add(ring1);
      landmarkAnimItems.push({ mesh: ring1, kind: 'spinZ', speed: 1.5 });
      landmarkAnimItems.push({ mesh: ring1, kind: 'bob', baseY: 1.35, amp: 0.22, speed: 2.1 });
      const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.065, 8, 22), oldGoldMat);
      ring2.rotation.x = Math.PI / 2; ring2.position.y = 2.05; g.add(ring2);
      landmarkAnimItems.push({ mesh: ring2, kind: 'spinZ', speed: -1.9 });
      landmarkAnimItems.push({ mesh: ring2, kind: 'bob', baseY: 2.05, amp: 0.22, speed: 2.1, phase: Math.PI });
    } else if (tile.type === 'temple_swap') {
      const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.38, 2.05, 0.42), sandstoneMat);
      p1.position.set(-0.68, 1.35, 0); g.add(p1);
      const p2 = new THREE.Mesh(new THREE.BoxGeometry(0.38, 2.05, 0.42), sandstoneMat);
      p2.position.set(0.68, 1.35, 0); g.add(p2);
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.34, 0.54), basaltMat);
      lintel.position.set(0, 2.42, 0); g.add(lintel);
      const vortex = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.10, 8, 24), mysticTeal);
      vortex.position.y = 1.42; g.add(vortex);
      landmarkAnimItems.push({ mesh: vortex, kind: 'spinZ', speed: 2.2 });
      landmarkAnimItems.push({ mesh: vortex, kind: 'pulse', speed: 2.8, amp: 0.16 });
    } else if (tile.type === 'temple_shuffle') {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.38, 1.85, 8), bronzeMat);
      pillar.position.y = 1.24; g.add(pillar);
      const scaleGrp = new THREE.Group();
      scaleGrp.position.y = 2.15;
      const beam = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.16, 0.20), oldGoldMat);
      scaleGrp.add(beam);
      const panL = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.20, 0.16, 10), mysticTeal);
      panL.position.set(-0.85, -0.42, 0); scaleGrp.add(panL);
      const panR = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.20, 0.16, 10), crimsonSeal);
      panR.position.set(0.85, -0.42, 0); scaleGrp.add(panR);
      landmarkAnimItems.push({ mesh: scaleGrp, kind: 'swayZ', speed: 1.8, amp: 0.26 });
      g.add(scaleGrp);
    } else {
      const tomb = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.85, 0.88), basaltMat);
      tomb.position.y = 0.76; g.add(tomb);
      const lid = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.24, 0.94), sandstoneMat);
      lid.position.y = 1.30; g.add(lid);
      const chain1 = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.06, 6, 18), bronzeMat);
      chain1.position.set(-0.35, 0.98, 0); chain1.rotation.y = Math.PI / 2; g.add(chain1);
      const chain2 = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.06, 6, 18), bronzeMat);
      chain2.position.set(0.35, 0.98, 0); chain2.rotation.y = Math.PI / 2; g.add(chain2);
      const seal = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), crimsonSeal);
      seal.position.y = 2.02; g.add(seal);
      landmarkAnimItems.push({ mesh: seal, kind: 'spinY', speed: 1.8 });
      landmarkAnimItems.push({ mesh: seal, kind: 'bob', baseY: 2.02, amp: 0.18, speed: 2.4 });
    }
    g.traverse(o => { if (o.isMesh) o.castShadow = true; });
    return g;
  }

  // 🎰 v14.2.0 皇家不夜城賭場 6 座全動態專屬 3D 賭台模型！
  function createCasinoTileModel(tile) {
    const g = new THREE.Group();
    const darkMat   = getSharedStdMat({ color: 0x1e1b2e, roughness: 0.38, metalness: 0.45 });
    const goldMat   = getSharedStdMat({ color: 0xfacc15, metalness: 0.84, roughness: 0.18 });
    const feltGreen = getSharedStdMat({ color: 0x15803d, roughness: 0.72 });
    const feltRed   = getSharedStdMat({ color: 0x991b1b, roughness: 0.68 });
    const whiteMat  = getSharedStdMat({ color: 0xf8fafc, roughness: 0.32 });
    const neonPink  = getSharedBasicMat({ color: 0xf43f5e });
    const neonCyan  = getSharedBasicMat({ color: 0x38bdf8 });
    const neonGold  = getSharedBasicMat({ color: 0xfef08a });

    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.22, 1.38, 0.32, 16), darkMat);
    plinth.position.y = 0.16; g.add(plinth);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1.24, 0.06, 8, 24), goldMat);
    rim.rotation.x = Math.PI / 2; rim.position.y = 0.32; g.add(rim);

    if (tile.type === 'casino_slot') {
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.22, 1.78, 0.92), getSharedStdMat({ color: 0xdc2626, roughness: 0.34, metalness: 0.42 }));
      body.position.y = 1.2; g.add(body);
      const screen = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.62, 0.08), whiteMat);
      screen.position.set(0, 1.45, 0.46); g.add(screen);
      [-0.28, 0, 0.28].forEach((rx, ri) => {
        const reel = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.22, 8), ri === 1 ? neonPink : goldMat);
        reel.rotation.z = Math.PI / 2;
        reel.position.set(rx, 1.45, 0.50); g.add(reel);
        landmarkAnimItems.push({ mesh: reel, kind: 'spinX', speed: 4.5 + ri * 1.4 });
      });
      const leverGrp = new THREE.Group();
      leverGrp.position.set(0.66, 1.15, 0);
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.78, 8), goldMat);
      arm.position.set(0.12, 0.36, 0); arm.rotation.z = -0.32; leverGrp.add(arm);
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), neonPink);
      knob.position.set(0.26, 0.74, 0); leverGrp.add(knob);
      landmarkAnimItems.push({ mesh: leverGrp, kind: 'swayX', speed: 3.0, amp: 0.38 });
      g.add(leverGrp);
      const topLamp = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 10), neonGold);
      topLamp.position.y = 2.24; g.add(topLamp);
      landmarkAnimItems.push({ mesh: topLamp, kind: 'blink', speed: 5.5, minScale: 0.72, maxScale: 1.38 });
    } else if (tile.type === 'casino_bj') {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 0.85, 10), darkMat);
      leg.position.y = 0.75; g.add(leg);
      const table = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.16, 16, 1, false, 0, Math.PI), feltGreen);
      table.position.y = 1.22; table.rotation.y = Math.PI / 2; g.add(table);
      const trim = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.07, 8, 20, Math.PI), goldMat);
      trim.rotation.x = Math.PI / 2; trim.position.y = 1.26; g.add(trim);
      [-0.32, 0.24].forEach((cx, i) => {
        const card = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.50, 0.05), whiteMat);
        card.position.set(cx, 1.72, 0.20); g.add(card);
        landmarkAnimItems.push({ mesh: card, kind: 'bob', baseY: 1.72, amp: 0.14, speed: 2.8, phase: i * 1.4 });
        landmarkAnimItems.push({ mesh: card, kind: 'spinY', speed: i === 0 ? 1.5 : -1.5 });
      });
    } else if (tile.type === 'casino_roulette') {
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.55, 0.9, 12), darkMat);
      ped.position.y = 0.76; g.add(ped);
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(1.04, 0.88, 0.26, 20), feltRed);
      bowl.position.y = 1.3; g.add(bowl);
      const wheelGrp = new THREE.Group();
      wheelGrp.position.y = 1.48;
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.76, 0.12, 16), goldMat);
      wheelGrp.add(wheel);
      for (let rs = 0; rs < 4; rs++) {
        const sp = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.14, 0.09), darkMat);
        sp.rotation.y = (rs / 4) * Math.PI; wheelGrp.add(sp);
      }
      const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.42, 8), goldMat);
      spinner.position.y = 0.24; wheelGrp.add(spinner);
      landmarkAnimItems.push({ mesh: wheelGrp, kind: 'spinY', speed: 3.4 });
      g.add(wheelGrp);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 10), whiteMat);
      g.add(ball);
      landmarkAnimItems.push({ mesh: ball, kind: 'orbit', cx: 0, cy: 1.56, cz: 0, radius: 0.74, speed: -4.2, phase: 0 });
    } else if (tile.type === 'casino_sicbo') {
      const desk = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.85, 1.15), darkMat);
      desk.position.y = 0.74; g.add(desk);
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(0.60, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2),
        getSharedBasicMat({ color: 0x7dd3fc, transparent: true, opacity: 0.36 })
      );
      dome.position.y = 1.18; g.add(dome);
      [[-0.22, 0.12], [0.22, 0.10], [0, -0.20]].forEach(([dx, dz], di) => {
        const die = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.24), whiteMat);
        die.position.set(dx, 1.40, dz); g.add(die);
        landmarkAnimItems.push({ mesh: die, kind: 'spinY', speed: 4.0 + di * 0.9 });
        landmarkAnimItems.push({ mesh: die, kind: 'spinX', speed: 3.2 + di * 0.7 });
        landmarkAnimItems.push({ mesh: die, kind: 'bob', baseY: 1.40, amp: 0.14, speed: 4.5, phase: di * 2.1 });
      });
    } else if (tile.type === 'casino_dragontiger') {
      const desk = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.85, 1.05), feltRed);
      desk.position.y = 0.75; g.add(desk);
      const cardL = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.60, 0.07), neonCyan);
      cardL.position.set(-0.46, 1.56, 0); cardL.rotation.y = 0.28; g.add(cardL);
      landmarkAnimItems.push({ mesh: cardL, kind: 'bob', baseY: 1.56, amp: 0.16, speed: 2.8, phase: 0 });
      const cardR = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.60, 0.07), neonPink);
      cardR.position.set(0.46, 1.56, 0); cardR.rotation.y = -0.28; g.add(cardR);
      landmarkAnimItems.push({ mesh: cardR, kind: 'bob', baseY: 1.56, amp: 0.16, speed: 2.8, phase: Math.PI });
      const clashOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), neonGold);
      clashOrb.position.set(0, 1.56, 0); g.add(clashOrb);
      landmarkAnimItems.push({ mesh: clashOrb, kind: 'pulse', speed: 4.0, amp: 0.30 });
    } else {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.52, 1.1, 12), goldMat);
      pillar.position.y = 0.86; g.add(pillar);
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.58, 0), neonCyan);
      gem.position.y = 1.98; g.add(gem);
      landmarkAnimItems.push({ mesh: gem, kind: 'spinY', speed: 2.3 });
      landmarkAnimItems.push({ mesh: gem, kind: 'bob', baseY: 1.98, amp: 0.15, speed: 2.6 });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.07, 8, 22), goldMat);
      ring.position.y = 1.98; ring.rotation.x = 0.6; g.add(ring);
      landmarkAnimItems.push({ mesh: ring, kind: 'spinY', speed: -2.0 });
      for (let vi = 0; vi < 3; vi++) {
        const vCoin = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.06, 12), neonGold);
        vCoin.rotation.x = Math.PI / 2; g.add(vCoin);
        landmarkAnimItems.push({ mesh: vCoin, kind: 'orbit', cx: 0, cy: 1.98, cz: 0, radius: 1.02, speed: 2.2, phase: (vi / 3) * Math.PI * 2 });
      }
    }
    g.traverse(o => { if (o.isMesh) o.castShadow = true; });
    return g;
  }

  // 👑 v14.1.0 黃金蛋黃區【10 棟奇觀專屬獨立 3D 模型】（每棟造型與動態效果皆獨一無二！）
  function createPrimeWonderModel(tile) {
    const g = new THREE.Group();
    const bt = tile && tile.buffType ? tile.buffType : 'rent_up';
    const goldMat   = getSharedStdMat({ color: 0xffd700, metalness: 0.85, roughness: 0.18 });
    const goldRich  = getSharedStdMat({ color: 0xe6a817, metalness: 0.76, roughness: 0.24 });
    const ivoryMat  = getSharedStdMat({ color: 0xfff8e7, roughness: 0.30, metalness: 0.08 });
    const redMat    = getSharedStdMat({ color: 0xc81e1e, roughness: 0.42 });
    const glassMat  = getSharedStdMat({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.55, metalness: 0.55, roughness: 0.12 });
    const emMat     = getSharedStdMat({ color: 0x10b981, emissive: 0x059669, emissiveIntensity: 0.50, metalness: 0.5, roughness: 0.18 });
    const glowMat   = getSharedStdMat({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 0.95 });
    const darkMat   = getSharedStdMat({ color: 0x1e293b, roughness: 0.38, metalness: 0.52 });
    const purpleMat = getSharedStdMat({ color: 0xa855f7, emissive: 0x7e22ce, emissiveIntensity: 0.65 });

    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.22, 1.38, 0.28, 8), ivoryMat);
    plinth.position.y = 0.14; plinth.receiveShadow = true; g.add(plinth);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.065, 8, 24), goldMat);
    rim.rotation.x = Math.PI / 2; rim.position.y = 0.28; g.add(rim);

    if (bt === 'rent_up') {
      const main = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.75, 1.05), ivoryMat);
      main.position.y = 1.15; g.add(main);
      const glassFront = new THREE.Mesh(new THREE.BoxGeometry(1.02, 1.45, 1.10), emMat);
      glassFront.position.y = 1.18; g.add(glassFront);
      [-0.78, 0.78].forEach(wx => {
        const wing = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.25, 0.82), ivoryMat);
        wing.position.set(wx, 0.90, 0); g.add(wing);
        const wCap = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.12, 0.88), goldMat);
        wCap.position.set(wx, 1.56, 0); g.add(wCap);
      });
      const crown = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.18, 1.22), goldMat);
      crown.position.y = 2.08; g.add(crown);
      const dia = new THREE.Mesh(new THREE.OctahedronGeometry(0.46, 0), glassMat);
      dia.position.y = 2.72; g.add(dia);
      landmarkAnimItems.push({ mesh: dia, kind: 'spinY', speed: 2.2 });
      landmarkAnimItems.push({ mesh: dia, kind: 'bob', baseY: 2.72, amp: 0.12, speed: 2.8 });
    } else if (bt === 'dividend') {
      const hall = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.15, 1.15), ivoryMat);
      hall.position.y = 0.86; g.add(hall);
      [-0.72, -0.36, 0, 0.36, 0.72].forEach(px => {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 1.18, 10), goldMat);
        col.position.set(px, 0.88, 0.64); g.add(col);
      });
      const ped = new THREE.Mesh(new THREE.ConeGeometry(1.38, 0.58, 4), goldRich);
      ped.rotation.y = Math.PI / 4; ped.scale.set(1.05, 1, 0.78); ped.position.y = 1.72; g.add(ped);
      const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.14, 20), glowMat);
      coin.rotation.x = Math.PI / 2; coin.position.y = 2.48; g.add(coin);
      landmarkAnimItems.push({ mesh: coin, kind: 'spinY', speed: 2.1 });
    } else if (bt === 'build_disc') {
      const f1 = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.82, 1.28), redMat);
      f1.position.y = 0.69; g.add(f1);
      const eave1 = new THREE.Mesh(new THREE.ConeGeometry(1.42, 0.42, 4), goldMat);
      eave1.rotation.y = Math.PI / 4; eave1.position.y = 1.28; g.add(eave1);
      const f2 = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.68, 0.88), redMat);
      f2.position.y = 1.72; g.add(f2);
      const eave2 = new THREE.Mesh(new THREE.ConeGeometry(1.02, 0.52, 4), goldMat);
      eave2.rotation.y = Math.PI / 4; eave2.position.y = 2.28; g.add(eave2);
      const spire = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), glowMat);
      spire.position.y = 2.72; g.add(spire);
      landmarkAnimItems.push({ mesh: spire, kind: 'spinY', speed: 2.0 });
    } else if (bt === 'gamble_luck') {
      [-0.64, 0.64].forEach(px => {
        const pil = new THREE.Mesh(new THREE.BoxGeometry(0.54, 1.85, 0.82), ivoryMat);
        pil.position.set(px, 1.20, 0); g.add(pil);
        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.14, 0.86), goldMat);
        strip.position.set(px, 1.88, 0); g.add(strip);
      });
      const topArch = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.52, 0.88), ivoryMat);
      topArch.position.y = 2.28; g.add(topArch);
      const goldRoof = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.18, 0.96), goldMat);
      goldRoof.position.y = 2.60; g.add(goldRoof);
      const keyGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), purpleMat);
      keyGem.position.y = 1.48; g.add(keyGem);
      landmarkAnimItems.push({ mesh: keyGem, kind: 'spinY', speed: 2.4 });
    } else if (bt === 'extra_step') {
      [-0.56, 0.56].forEach(tx => {
        const twr = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 2.35, 10), darkMat);
        twr.position.set(tx, 1.45, 0); g.add(twr);
        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.65, 10), goldMat);
        tip.position.set(tx, 2.95, 0); g.add(tip);
      });
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.24, 0.34), glassMat);
      bridge.position.y = 1.75; g.add(bridge);
      const orbit = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.06, 8, 28), glassMat);
      orbit.position.y = 2.35; orbit.rotation.x = Math.PI * 0.35; g.add(orbit);
      landmarkAnimItems.push({ mesh: orbit, kind: 'spinY', speed: 2.3 });
    } else if (bt === 'rent_down') {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.48, 2.1, 16), ivoryMat);
      shaft.position.y = 1.32; g.add(shaft);
      const deck1 = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.72, 0.38, 18), goldMat);
      deck1.position.y = 2.15; g.add(deck1);
      const deckGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.84, 0.26, 18), glowMat);
      deckGlass.position.y = 2.42; g.add(deckGlass);
      const starGrp = new THREE.Group();
      starGrp.position.y = 2.92;
      for (let si = 0; si < 3; si++) {
        const sa = (si / 3) * Math.PI * 2;
        const st = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), glowMat);
        st.position.set(Math.cos(sa) * 0.62, 0, Math.sin(sa) * 0.62);
        starGrp.add(st);
      }
      landmarkAnimItems.push({ mesh: starGrp, kind: 'spinY', speed: 2.0 });
      g.add(starGrp);
    } else if (bt === 'salary_up') {
      const vault = new THREE.Mesh(new THREE.BoxGeometry(1.62, 1.48, 1.32), darkMat);
      vault.position.y = 1.02; g.add(vault);
      const doorRim = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.09, 10, 22), goldMat);
      doorRim.position.set(0, 1.02, 0.68); g.add(doorRim);
      const wheel = new THREE.Group();
      wheel.position.set(0, 1.02, 0.72);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.12, 12), glowMat);
      hub.rotation.x = Math.PI / 2; wheel.add(hub);
      for (let sp = 0; sp < 4; sp++) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.08, 0.08), goldMat);
        bar.rotation.z = (sp / 4) * Math.PI; wheel.add(bar);
      }
      landmarkAnimItems.push({ mesh: wheel, kind: 'spinZ', speed: 1.5 });
      g.add(wheel);
      [[-0.32, 1.88], [0.32, 1.88], [0, 2.16]].forEach(([bx, by]) => {
        const ing = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.24, 0.85), goldMat);
        ing.position.set(bx, by, 0); g.add(ing);
      });
    } else if (bt === 'all_boost') {
      const step = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.35, 1.35), redMat);
      step.position.y = 0.45; g.add(step);
      const seat = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.58, 0.85), goldRich);
      seat.position.set(0, 0.88, -0.05); g.add(seat);
      const back = new THREE.Mesh(new THREE.BoxGeometry(1.12, 1.65, 0.24), goldMat);
      back.position.set(0, 1.48, -0.45); g.add(back);
      const halo1 = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.07, 8, 28), glowMat);
      halo1.position.set(0, 1.85, 0); g.add(halo1);
      landmarkAnimItems.push({ mesh: halo1, kind: 'spinY', speed: 1.8 });
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), glowMat);
      core.position.set(0, 1.85, 0.12); g.add(core);
      landmarkAnimItems.push({ mesh: core, kind: 'pulse', speed: 3.0 });
    } else if (bt === 'item_gen') {
      const labBase = new THREE.Mesh(new THREE.CylinderGeometry(0.98, 1.12, 0.62, 16), darkMat);
      labBase.position.y = 0.59; g.add(labBase);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.92, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), glassMat);
      dome.position.y = 0.88; g.add(dome);
      [-0.95, 0.95].forEach(cx => {
        const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 1.55, 10), goldMat);
        pil.position.set(cx, 1.05, 0); g.add(pil);
      });
      const gift = new THREE.Group();
      gift.position.y = 2.38;
      const gBox = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.62, 0.62), purpleMat);
      gift.add(gBox);
      const rib1 = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.14, 0.66), goldMat);
      const rib2 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.66, 0.66), goldMat);
      gift.add(rib1); gift.add(rib2);
      landmarkAnimItems.push({ mesh: gift, kind: 'spinY', speed: 2.0 });
      landmarkAnimItems.push({ mesh: gift, kind: 'bob', baseY: 2.38, amp: 0.14, speed: 2.8 });
      g.add(gift);
    } else {
      const keep = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 1.04, 1.55, 8), ivoryMat);
      keep.position.y = 1.05; g.add(keep);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(1.06, 0.72, 8), goldMat);
      roof.position.y = 2.18; g.add(roof);
      const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.34, 0.14, 6), goldMat);
      shield.rotation.x = Math.PI / 2; shield.position.set(0, 1.15, 0.92); g.add(shield);
      const sGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.20, 0), glassMat);
      sGem.position.set(0, 1.15, 1.02); g.add(sGem);
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.065, 8, 28), glowMat);
      halo.rotation.x = Math.PI / 2; halo.position.y = 2.78; g.add(halo);
      landmarkAnimItems.push({ mesh: halo, kind: 'spinZ', speed: 1.9 });
    }

    g.traverse(o => { if (o.isMesh) o.castShadow = true; });
    return g;
  }

  // ⚒️ v14.1.0 正南【萬界道具工坊】4 座工作台專屬獨立 3D 模型！
  function createWorkshopTileModel(tile) {
    const g = new THREE.Group();
    const steelMat  = getSharedStdMat({ color: 0x334155, roughness: 0.36, metalness: 0.72 });
    const darkMat   = getSharedStdMat({ color: 0x0f172a, roughness: 0.45, metalness: 0.55 });
    const copperMat = getSharedStdMat({ color: 0xd97706, metalness: 0.78, roughness: 0.25 });
    const goldMat   = getSharedStdMat({ color: 0xfacc15, metalness: 0.85, roughness: 0.18 });
    const cyanMat   = getSharedStdMat({ color: 0x22d3ee, emissive: 0x06b6d4, emissiveIntensity: 1.0 });
    const lavaMat   = getSharedStdMat({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 1.15 });
    const redMat    = getSharedStdMat({ color: 0xef4444, roughness: 0.35 });

    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.24, 1.40, 0.32, 12), darkMat);
    plinth.position.y = 0.16; g.add(plinth);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1.26, 0.065, 8, 24), cyanMat);
    rim.rotation.x = Math.PI / 2; rim.position.y = 0.32; g.add(rim);

    if (tile.type === 'ws_forge') {
      const fur = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.35, 1.05), steelMat);
      fur.position.set(0, 1.0, -0.22); g.add(fur);
      const fire = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.65, 0.18), lavaMat);
      fire.position.set(0, 0.85, 0.30); g.add(fire);
      const chim = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.32, 1.25, 10), copperMat);
      chim.position.set(-0.35, 2.2, -0.35); g.add(chim);
      const anv = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.42, 0.52), steelMat);
      anv.position.set(0.15, 0.55, 0.68); g.add(anv);
      const ham = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.32, 0.34), goldMat);
      ham.position.set(0.15, 1.35, 0.68); g.add(ham);
      landmarkAnimItems.push({ mesh: ham, kind: 'bob', baseY: 1.35, amp: 0.26, speed: 4.5 });
    } else if (tile.type === 'ws_overclock') {
      [-0.76, 0.76].forEach(cx => {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 1.85, 10), copperMat);
        col.position.set(cx, 1.24, 0); g.add(col);
        [0.95, 1.45, 1.92].forEach(ry => {
          const coil = new THREE.Mesh(new THREE.TorusGeometry(0.30, 0.045, 8, 16), cyanMat);
          coil.rotation.x = Math.PI / 2; coil.position.set(cx, ry, 0); g.add(coil);
        });
      });
      const exCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.46, 0), cyanMat);
      exCore.position.y = 1.45; g.add(exCore);
      const exRing = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.055, 8, 24), goldMat);
      exRing.position.y = 1.45; exRing.rotation.x = Math.PI * 0.35; g.add(exRing);
      landmarkAnimItems.push({ mesh: exCore, kind: 'spinY', speed: 3.0 });
      landmarkAnimItems.push({ mesh: exRing, kind: 'spinY', speed: -2.2 });
    } else if (tile.type === 'ws_lever') {
      const cab = new THREE.Mesh(new THREE.BoxGeometry(1.38, 1.75, 0.92), copperMat);
      cab.position.y = 1.18; g.add(cab);
      const screen = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.58, 0.14), darkMat);
      screen.position.set(0, 1.38, 0.46); g.add(screen);
      [-0.32, 0, 0.32].forEach((rx, ri) => {
        const reel = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.22, 12), ri === 1 ? goldMat : cyanMat);
        reel.rotation.z = Math.PI / 2; reel.position.set(rx, 1.38, 0.52); g.add(reel);
      });
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.95, 8), steelMat);
      arm.position.set(0.84, 1.45, 0.15); arm.rotation.z = -0.32; g.add(arm);
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 12), redMat);
      knob.position.set(1.02, 1.92, 0.15); g.add(knob);
      landmarkAnimItems.push({ mesh: knob, kind: 'bob', baseY: 1.92, amp: 0.18, speed: 3.5 });
      const topGear = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.10, 8, 16), goldMat);
      topGear.position.y = 2.38; g.add(topGear);
      landmarkAnimItems.push({ mesh: topGear, kind: 'spinZ', speed: 2.0 });
    } else {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.16, 1.95, 10), goldMat);
      pole.position.y = 1.28; g.add(pole);
      const beam = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.12, 0.14), goldMat);
      beam.position.y = 2.08; g.add(beam);
      [-0.78, 0.78].forEach(px => {
        const pan = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.22, 0.16, 12), copperMat);
        pan.position.set(px, 1.48, 0); g.add(pan);
        const prism = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), cyanMat);
        prism.position.set(px, 1.78, 0); g.add(prism);
        landmarkAnimItems.push({ mesh: prism, kind: 'spinY', speed: 2.4 });
      });
    }

    g.traverse(o => { if (o.isMesh) o.castShadow = true; });
    return g;
  }

  // 🏯 v14.1.0 正北【聚富第・本島】4 座豪門殿堂專屬獨立 3D 模型！
  // 🏯 v15.3.0 聚富第本島 4 座全動態豪門殿堂專屬 3D 雕塑！
  function createVaultIslandTileModel(tile) {
    const g = new THREE.Group();
    const redMat   = getSharedStdMat({ color: 0x991b1b, roughness: 0.38 });
    const ivoryMat = getSharedStdMat({ color: 0xfff8e7, roughness: 0.28 });
    const goldMat  = getSharedStdMat({ color: 0xffd700, metalness: 0.88, roughness: 0.16 });
    const glowMat  = getSharedStdMat({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 1.0 });
    const cyanMat  = getSharedStdMat({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.95 });

    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.26, 1.44, 0.34, 16), redMat);
    plinth.position.y = 0.17; g.add(plinth);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1.28, 0.07, 8, 24), goldMat);
    rim.rotation.x = Math.PI / 2; rim.position.y = 0.34; g.add(rim);

    if (tile.type === 'vault_jackpot') {
      const stand = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.48, 0.32), goldMat);
      stand.position.set(0, 1.05, -0.32); g.add(stand);
      const wheelGrp = new THREE.Group(); wheelGrp.position.set(0, 1.85, -0.22);
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.92, 0.16, 16), glowMat);
      wheel.rotation.x = Math.PI / 2; wheelGrp.add(wheel);
      wheelGrp.add(new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.08, 8, 24), redMat));
      landmarkAnimItems.push({ mesh: wheelGrp, kind: 'spinZ', speed: 1.8 });
      g.add(wheelGrp);
      const chest = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.58, 0.72), redMat);
      chest.position.set(0, 0.62, 0.45); g.add(chest);
      const pile = new THREE.Mesh(new THREE.SphereGeometry(0.46, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), goldMat);
      pile.position.set(0, 0.90, 0.45); g.add(pile);
    } else if (tile.type === 'vault_auction') {
      const desk = new THREE.Mesh(new THREE.BoxGeometry(1.44, 1.08, 0.92), redMat);
      desk.position.y = 0.86; g.add(desk);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.18, 1.04), goldMat);
      trim.position.y = 1.46; g.add(trim);
      const gavel = new THREE.Group(); gavel.position.set(-0.22, 2.08, 0);
      const gHead = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.78, 12), goldMat);
      gHead.rotation.z = Math.PI / 2; gavel.add(gHead);
      const gStick = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.95, 8), ivoryMat);
      gStick.position.set(0, -0.45, 0); gavel.add(gStick);
      landmarkAnimItems.push({ mesh: gavel, kind: 'swayZ', speed: 3.4, amp: 0.32 });
      g.add(gavel);
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), cyanMat);
      gem.position.set(0.45, 1.98, 0); g.add(gem);
      landmarkAnimItems.push({ mesh: gem, kind: 'spinY', speed: 2.6 });
    } else if (tile.type === 'vault_merger') {
      [-0.56, 0.56].forEach(bx => {
        const b = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.85, 0.72), ivoryMat);
        b.position.set(bx, 1.25, 0); g.add(b);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.52, 4), goldMat);
        cap.rotation.y = Math.PI / 4; cap.position.set(bx, 2.42, 0); g.add(cap);
      });
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.22, 0.34), goldMat);
      bridge.position.y = 1.55; g.add(bridge);
      const seal = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), glowMat);
      seal.position.y = 2.68; g.add(seal);
      landmarkAnimItems.push({ mesh: seal, kind: 'spinY', speed: 2.2 });
      landmarkAnimItems.push({ mesh: seal, kind: 'bob', baseY: 2.68, amp: 0.16, speed: 2.8 });
    } else {
      const baseF = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.92, 0.85, 10), ivoryMat);
      baseF.position.y = 0.76; g.add(baseF);
      const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.66, 0), cyanMat);
      crystal.scale.set(0.85, 1.42, 0.85); crystal.position.y = 1.92; g.add(crystal);
      landmarkAnimItems.push({ mesh: crystal, kind: 'spinY', speed: 2.2 });
      landmarkAnimItems.push({ mesh: crystal, kind: 'pulse', speed: 3.0, amp: 0.14 });
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.96, 0.075, 8, 24), goldMat);
      halo.position.y = 1.92; halo.rotation.x = 0.65; g.add(halo);
      landmarkAnimItems.push({ mesh: halo, kind: 'spinZ', speed: -2.0 });
    }

    g.traverse(o => { if (o.isMesh) o.castShadow = true; });
    return g;
  }

  function buildAllTileLandmarks(tiles) {
    const perSide = sideCount - 1;
    const offset = 3.45;
    tiles.forEach((tile, idx) => {
      if (!isRealmVisible3D(tile && tile.realm)) return;
      if (tile.realm === 'rich' || tile.realm === 'hell' || tile.realm === 'casino' || tile.realm === 'temple' || tile.realm === 'bank' || tile.realm === 'arena' || tile.realm === 'workshop' || tile.realm === 'vault_island') {
        const pos = getTileCoords(idx);
        const centerRef = islandCenters && islandCenters[tile.realm];
        let cx = centerRef ? centerRef.x : 0;
        let cz = centerRef ? centerRef.z : 0;
        if (!centerRef) {
          const realmTiles = tiles.filter(t => t.realm === tile.realm);
          realmTiles.forEach(rt => { cx += (rt.x || 0); cz += (rt.z || 0); });
          if (realmTiles.length > 0) { cx /= realmTiles.length; cz /= realmTiles.length; }
        }
        const dx = pos.x - cx;
        const dz = pos.z - cz;
        const dLen = Math.hypot(dx, dz) || 1;
        const isSixIsland = (tile.realm === 'casino' || tile.realm === 'temple' || tile.realm === 'bank' || tile.realm === 'arena');
        const isNSIsland = (tile.realm === 'workshop' || tile.realm === 'vault_island');
        const distOut = isNSIsland ? 2.65 : (isSixIsland ? 3.1 : 2.75);
        const lx = pos.x + (dx / dLen) * distOut;
        const lz = pos.z + (dz / dLen) * distOut;
        const model = tile.realm === 'casino'
          ? createCasinoTileModel(tile)
          : (tile.realm === 'temple'
              ? createTempleTileModel(tile)
              : (tile.realm === 'bank'
                  ? createBankTileModel(tile)
                  : (tile.realm === 'arena'
                      ? createArenaTileModel(tile)
                      : (tile.realm === 'workshop'
                          ? createWorkshopTileModel(tile)
                          : (tile.realm === 'vault_island'
                              ? createVaultIslandTileModel(tile)
                              : createRealmTileModel(tile))))));
        const sc = isNSIsland ? 0.92 : (isSixIsland ? 0.96 : 0.92);
        model.position.set(lx, 0, lz);
        model.scale.setScalar(sc);
        model.lookAt(cx, 0, cz);
        model.userData.basePos = new THREE.Vector3(lx, 0, lz);
        model.userData.baseRotY = model.rotation.y;
        model.userData.baseScale = sc;
        boardGroup.add(model);
        landmarkMeshes[idx] = model;
        return;
      }
      if (tile.isBranch && tile.realm !== 'prime') return;
      if (tile.realm === 'prime') {
        if (tile.type !== 'prop' && tile.type !== 'prime_buff') return;
        const pos = getTileCoords(idx);
        const model = createPrimeWonderModel(tile);
        const len = Math.hypot(pos.x, pos.z) || 1;
        const nx = pos.x / len;
        const nz = pos.z / len;
        const lx = pos.x + nx * 2.18;
        const lz = pos.z + nz * 2.18;
        model.position.set(lx, 0, lz);
        model.scale.setScalar(0.84);
        model.lookAt(0, 0, 0);
        model.userData.basePos = new THREE.Vector3(lx, 0, lz);
        model.userData.baseRotY = model.rotation.y;
        model.userData.baseScale = 0.84;
        boardGroup.add(model);
        landmarkMeshes[idx] = model;
        return;
      }
      if (tile.type === 'go' || tile.type === 'jail' || tile.type === 'vault' || tile.type === 'gotojail') return;
      const pos = getTileCoords(idx);
      const model = createTileLandmarkModel(tile);
      const len = Math.hypot(pos.x, pos.z) || 1;
      const nx = pos.x / len;
      const nz = pos.z / len;
      const lx = pos.x + nx * offset;
      const lz = pos.z + nz * offset;
      model.position.set(lx, 0, lz);
      model.lookAt(0, 0, 0);
      model.userData.basePos = new THREE.Vector3(lx, 0, lz);
      model.userData.baseRotY = model.rotation.y;
      boardGroup.add(model);
      landmarkMeshes[idx] = model;
    });
  }



  function makeTextSprite(text, fg, bg, alwaysOnTop = true) {
    const c = document.createElement('canvas');
    c.width = 1024; c.height = 192;
    const ctx = c.getContext('2d');
    const str = String(text || '');

    // 自動計算字體大小，確保再長的文字也絕對不會被左右截斷！
    let fontSize = 72;
    ctx.font = `900 ${fontSize}px "Noto Sans TC", "Microsoft JhengHei", sans-serif`;
    let textW = ctx.measureText(str).width;
    while (textW > 880 && fontSize > 34) {
      fontSize -= 4;
      ctx.font = `900 ${fontSize}px "Noto Sans TC", "Microsoft JhengHei", sans-serif`;
      textW = ctx.measureText(str).width;
    }

    // 依文字實際寬度繪製圓角膠囊底框（居中，不浪費空間）
    const padX = 56;
    const pillW = Math.min(984, Math.max(360, textW + padX * 2));
    const pillX = (1024 - pillW) / 2;

    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(pillX, 22, pillW, 148, 52);
    ctx.fill();

    ctx.lineWidth = 10;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();

    // 清晰高對比文字＋微陰影
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 6;
    ctx.fillStyle = fg;
    ctx.fillText(str, 512, 98);

    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 4;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: !alwaysOnTop });
    const sp = new THREE.Sprite(mat);
    if (alwaysOnTop) sp.renderOrder = 18;
    return sp;
  }

  // 真正的 3D 漸進式房屋（Lv.1 平房 -> Lv.5 黃金大豪宅）
  function createHouseModel(level, colorHex) {
    const g = new THREE.Group();
    const wallMat = new THREE.MeshStandardMaterial({ color: level === 5 ? 0xfffbf0 : 0xffffff });
    const accentMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(colorHex || '#f39c12') });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xffd700, metalness: 0.75, roughness: 0.2 });

    if (level === 1) {
      // 平房
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.55, 0.8), wallMat);
      box.position.y = 0.28; g.add(box);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(0.75, 0.45, 4), accentMat);
      roof.rotation.y = Math.PI / 4; roof.position.y = 0.78; g.add(roof);
    } else if (level === 2) {
      // 雙層透天
      const box = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.05, 0.9), wallMat);
      box.position.y = 0.52; g.add(box);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(0.85, 0.5, 4), accentMat);
      roof.rotation.y = Math.PI / 4; roof.position.y = 1.3; g.add(roof);
    } else if (level === 3) {
      // 三層公寓
      const box = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.55, 1.05), wallMat);
      box.position.y = 0.78; g.add(box);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.2, 1.15), accentMat);
      cap.position.y = 1.65; g.add(cap);
    } else if (level === 4) {
      // 四層商業大樓
      const box = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.2, 1.15), accentMat);
      box.position.y = 1.1; g.add(box);
      const top = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.5, 0.9), wallMat);
      top.position.y = 2.45; g.add(top);
    } else {
      // Lv.5 滿等白玉黃金穹頂大豪宅
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.3, 1.35), wallMat);
      base.position.y = 1.15; g.add(base);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.22, 1.45), goldMat);
      trim.position.y = 2.35; g.add(trim);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.65, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), goldMat);
      dome.position.y = 2.45; g.add(dome);
      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.6, 8), goldMat);
      spire.position.y = 3.35; g.add(spire);
    }
    g.traverse(o => { if (o.isMesh) o.castShadow = true; });
    return g;
  }

  // 判斷地塊原模型的建築風格類別（8 大專屬進化路線）
  function getTileArchStyle(tile) {
    const n = (tile && tile.name) || '';
    // 👑 黃金蛋黃區專屬 3 大頂級皇室奇觀建築（徹底告別普通方塊！）
    if (tile && tile.realm === 'prime') {
      if (n.includes('雙子塔') || n.includes('交易所')) return 'prime_twin';
      if (n.includes('凱旋門') || n.includes('三星塔') || n.includes('王座')) return 'prime_crystal';
      return 'prime_palace';
    }
    if (n.includes('阿嬤') || n.includes('早餐') || n.includes('豆漿') || n.includes('鹽酥雞') ||
        n.includes('手搖飲') || n.includes('拉麵') || n.includes('宵夜') || n.includes('酒館') || n.includes('貓咪')) {
      return 'food';       // 🍜 夜市／日式美食燈籠樓
    }
    if (n.includes('公園') || n.includes('史萊姆') || n.includes('韭菜') || n.includes('溫泉') || n.includes('熱氣球')) {
      return 'nature';     // 🌿 空中花園生態溫室塔
    }
    if (n.includes('網咖') || n.includes('算力') || n.includes('量子') || n.includes('夜總會') ||
        n.includes('元宇宙') || n.includes('外星人') || n.includes('秘密基地') || n.includes('霸主')) {
      return 'cyber';      // 🌆 賽博全息霓虹塔
    }
    if (n.includes('魔王') || n.includes('百慕達') || n.includes('水晶')) {
      return 'dark';       // 🏰 哥德暗黑尖塔堡壘
    }
    if (n.includes('渡劫') || n.includes('算命') || n.includes('御劍') || n.includes('靈石') || n.includes('天宮')) {
      return 'xianxia';    // 🏯 多層飛簷修仙寶塔
    }
    if (n.includes('遊艇') || n.includes('亞特蘭提斯')) {
      return 'ocean';      // 🌊 碧海白玉水晶宮
    }
    if (n.includes('賭場') || n.includes('歌劇院') || n.includes('自由塔') || n.includes('創世神殿') || n.includes('總壇')) {
      return 'imperial';   // 👑 黃金穹頂帝王殿
    }
    return 'commercial';   // 🏢 現代玻璃帷幕摩天樓
  }

  // 依照地塊原始主題量身打造高等級進化建築基座（Lv.1 → Lv.5 各風格截然不同！）
  function createThemedEvolutionBase(tile, level, ownerColor) {
    const style = getTileArchStyle(tile);
    const g = new THREE.Group();
    const col = new THREE.Color(ownerColor || '#f7c957');
    const ownerMat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.35, metalness: 0.25 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xffd700, metalness: 0.78, roughness: 0.2 });
    const warmWin = new THREE.MeshStandardMaterial({ color: 0xffeaa7, emissive: 0xfdcb6e, emissiveIntensity: 0.85 });

    const towerH = [0, 0.65, 1.35, 2.1, 2.9, 3.75][Math.min(3, level)] || 0.65;
    const floors = Math.min(3, level);

    // 底部地主代表色發光領地環
    const auraRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.55 + level * 0.08, 0.09, 8, 24),
      new THREE.MeshBasicMaterial({ color: col })
    );
    auraRing.rotation.x = Math.PI / 2;
    auraRing.position.y = 0.08;
    g.add(auraRing);

    if (style === 'prime_palace') {
      // 👑 蛋黃區奇觀 1：白玉鎏金巴洛克皇宮（雙層圓弧玉台＋黃金柱廊＋暖金落地拱窗＋金碧穹頂）
      const whiteMarble = new THREE.MeshStandardMaterial({ color: 0xfffaf0, roughness: 0.25, metalness: 0.1 });
      const roseGold = new THREE.MeshStandardMaterial({ color: 0xf4c469, metalness: 0.82, roughness: 0.18 });
      const stepH = towerH / floors;
      for (let fl = 0; fl < floors; fl++) {
        const r = 1.48 - fl * 0.10;
        const y = fl * stepH + stepH / 2;
        const drum = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.94, r, stepH * 0.85, 16), whiteMarble);
        drum.position.y = y; drum.castShadow = true; g.add(drum);
        const cornice = new THREE.Mesh(new THREE.TorusGeometry(r + 0.04, 0.075, 8, 24), roseGold);
        cornice.rotation.x = Math.PI / 2; cornice.position.y = (fl + 1) * stepH - 0.04; g.add(cornice);
        // 環形暖金玻璃窗＋白玉金柱
        for (let ci = 0; ci < 6; ci++) {
          const ca = (ci / 6) * Math.PI * 2;
          const colMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, stepH * 0.85, 8), roseGold);
          colMesh.position.set(Math.cos(ca) * (r + 0.02), y, Math.sin(ca) * (r + 0.02));
          g.add(colMesh);
        }
      }
      // 頂部鎏金圓拱穹頂與發光寶珠
      const dome = new THREE.Mesh(new THREE.SphereGeometry(1.05 - floors * 0.05, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), goldMat);
      dome.position.y = towerH; g.add(dome);
      const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), warmWin);
      finial.position.y = towerH + 1.2; g.add(finial);
    } else if (style === 'prime_twin') {
      // 🚀 蛋黃區奇觀 2：香檳金水晶雙子摩天塔（對稱雙塔＋高空水晶空橋＋黃金雙尖針）
      const crystalGlass = new THREE.MeshStandardMaterial({ color: 0xdbeafe, emissive: 0x38bdf8, emissiveIntensity: 0.28, metalness: 0.78, roughness: 0.12 });
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.35, 1.9), new THREE.MeshStandardMaterial({ color: 0xfff8e7, roughness: 0.3 }));
      plinth.position.y = 0.18; g.add(plinth);
      [-0.72, 0.72].forEach(tx => {
        const tBody = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.56, towerH, 8), crystalGlass);
        tBody.position.set(tx, towerH / 2 + 0.15, 0); tBody.castShadow = true; g.add(tBody);
        for (let fl = 0; fl < floors; fl++) {
          const ring = new THREE.Mesh(new THREE.TorusGeometry(0.54 - fl * 0.025, 0.055, 8, 16), goldMat);
          ring.rotation.x = Math.PI / 2; ring.position.set(tx, 0.2 + (fl + 1) * (towerH / floors), 0); g.add(ring);
        }
        const spire = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.95, 8), goldMat);
        spire.position.set(tx, towerH + 0.6, 0); g.add(spire);
      });
      if (level >= 2) {
        const skyBridge = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.24, 0.44), goldMat);
        skyBridge.position.set(0, towerH * 0.68, 0); g.add(skyBridge);
      }
    } else if (style === 'prime_crystal') {
      // 💎 蛋黃區奇觀 3：鑽石螺旋水晶巨塔（八角階梯水晶＋鎏金翼片＋懸浮巨型發光鑽石）
      const diamondMat = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, emissive: 0x7dd3fc, emissiveIntensity: 0.38, metalness: 0.85, roughness: 0.1 });
      const ivoryBase = new THREE.MeshStandardMaterial({ color: 0xfffdf5, roughness: 0.3 });
      const stepH = towerH / floors;
      for (let fl = 0; fl < floors; fl++) {
        const r = 1.42 - fl * 0.14;
        const y = fl * stepH + stepH / 2;
        const tier = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.82, r, stepH * 0.88, 8), fl % 2 === 0 ? ivoryBase : diamondMat);
        tier.position.y = y; tier.rotation.y = fl * 0.28; tier.castShadow = true; g.add(tier);
        const trim = new THREE.Mesh(new THREE.TorusGeometry(r * 0.92, 0.065, 8, 8), goldMat);
        trim.rotation.x = Math.PI / 2; trim.position.y = (fl + 1) * stepH - 0.03; trim.rotation.z = fl * 0.28; g.add(trim);
      }
      // 四面黃金飛翼尖肋
      for (let wi = 0; wi < 4; wi++) {
        const wa = (wi / 4) * Math.PI * 2;
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.12, towerH * 0.95, 0.45), goldMat);
        fin.position.set(Math.cos(wa) * 1.15, towerH * 0.48, Math.sin(wa) * 1.15);
        fin.rotation.y = -wa;
        g.add(fin);
      }
      const topGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), diamondMat);
      topGem.position.y = towerH + 0.72; topGem.scale.set(0.85, 1.35, 0.85); g.add(topGem);
    } else if (style === 'food') {
      // 🍜 夜市／日式美食燈籠樓：暖木多層茶樓＋紅色飛簷＋每層垂掛發光紅燈籠
      const woodMat = new THREE.MeshStandardMaterial({ color: 0x8d4e24, roughness: 0.7 });
      const eaveMat = new THREE.MeshStandardMaterial({ color: 0xc0392b, roughness: 0.5 });
      const lanternMat = new THREE.MeshBasicMaterial({ color: 0xff4757 });
      const stepH = towerH / floors;
      for (let fl = 0; fl < floors; fl++) {
        const w = 2.25 - fl * 0.14;
        const d = 1.95 - fl * 0.12;
        const y = fl * stepH + stepH / 2;
        const floorBox = new THREE.Mesh(new THREE.BoxGeometry(w, stepH * 0.86, d), woodMat);
        floorBox.position.y = y; g.add(floorBox);
        const eave = new THREE.Mesh(new THREE.BoxGeometry(w + 0.38, 0.12, d + 0.38), fl === floors - 1 ? goldMat : eaveMat);
        eave.position.y = (fl + 1) * stepH - 0.04; g.add(eave);
        [-w / 2 - 0.1, w / 2 + 0.1].forEach(lx => {
          const lan = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), lanternMat);
          lan.position.set(lx, (fl + 1) * stepH - 0.18, d / 2 + 0.1);
          g.add(lan);
        });
      }
    } else if (style === 'nature') {
      // 🌿 空中花園生態溫室塔：階梯圓弧石台＋翠綠草皮陽台＋發光水晶水瀑
      const stoneMat = new THREE.MeshStandardMaterial({ color: 0xd6cfc2, roughness: 0.8 });
      const grassMat = new THREE.MeshStandardMaterial({ color: 0x2ecc71, roughness: 0.7 });
      const stepH = towerH / floors;
      for (let fl = 0; fl < floors; fl++) {
        const r = 1.38 - fl * 0.1;
        const y = fl * stepH + stepH / 2;
        const tier = new THREE.Mesh(new THREE.CylinderGeometry(r, r + 0.08, stepH * 0.84, 12), stoneMat);
        tier.position.y = y; g.add(tier);
        const lawn = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.14, r + 0.14, 0.11, 12), grassMat);
        lawn.position.y = (fl + 1) * stepH - 0.05; g.add(lawn);
      }
      const waterfall = new THREE.Mesh(
        new THREE.BoxGeometry(0.38, towerH, 0.12),
        new THREE.MeshBasicMaterial({ color: 0x48dbfb, transparent: true, opacity: 0.85 })
      );
      waterfall.position.set(0, towerH / 2, 1.25);
      g.add(waterfall);
    } else if (style === 'cyber') {
      // 🌆 賽博全息霓虹塔：黑曜金屬六角核心＋每層發光青/粉霓虹環＋雷射光柱
      const darkMetal = new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.75, roughness: 0.25 });
      const neonPink = new THREE.MeshBasicMaterial({ color: 0xff4da6 });
      const neonCyan = new THREE.MeshBasicMaterial({ color: 0x00f5d4 });
      const core = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.32, towerH, 6), darkMetal);
      core.position.y = towerH / 2; g.add(core);
      for (let fl = 0; fl < floors; fl++) {
        const ry = (fl + 0.8) * (towerH / floors);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(1.28 - fl * 0.04, 0.07, 8, 6), fl % 2 === 0 ? neonCyan : neonPink);
        ring.rotation.x = Math.PI / 2; ring.position.y = ry; g.add(ring);
      }
      if (level >= 3) {
        [[-1.25, 0], [1.25, 0]].forEach(([px, pz]) => {
          const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, towerH + 0.3, 8), neonCyan);
          pillar.position.set(px, (towerH + 0.3) / 2, pz); g.add(pillar);
        });
      }
    } else if (style === 'dark') {
      // 🏰 哥德暗黑尖塔堡壘：暗紫石牆＋發光紫紅符文窗＋四角黑曜尖塔
      const darkStone = new THREE.MeshStandardMaterial({ color: 0x2c1638, roughness: 0.85 });
      const runeMat = new THREE.MeshBasicMaterial({ color: 0xa29bfe });
      const body = new THREE.Mesh(new THREE.BoxGeometry(2.15, towerH, 1.9), darkStone);
      body.position.y = towerH / 2; g.add(body);
      for (let fl = 0; fl < floors; fl++) {
        const fy = (fl + 0.5) * (towerH / floors);
        [-0.5, 0.5].forEach(wx => {
          const rw = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.32, 0.08), runeMat);
          rw.position.set(wx, fy, 0.97); g.add(rw);
        });
      }
      [[-1.1, -0.95], [1.1, -0.95], [-1.1, 0.95], [1.1, 0.95]].forEach(([sx, sz]) => {
        const spire = new THREE.Mesh(new THREE.ConeGeometry(0.24, towerH + 0.9, 6), darkStone);
        spire.position.set(sx, (towerH + 0.9) / 2, sz); g.add(spire);
      });
    } else if (style === 'xianxia') {
      // 🏯 多層飛簷修仙寶塔：八角朱紅白壁寶塔＋層層鎏金飛簷
      const wallMat = new THREE.MeshStandardMaterial({ color: 0xfff3db, roughness: 0.5 });
      const roofMat = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.55, roughness: 0.3 });
      const stepH = towerH / floors;
      for (let fl = 0; fl < floors; fl++) {
        const r = 1.32 - fl * 0.11;
        const y = fl * stepH + stepH / 2;
        const body = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.88, r, stepH * 0.78, 8), wallMat);
        body.position.y = y; g.add(body);
        const eave = new THREE.Mesh(new THREE.ConeGeometry(r + 0.32, 0.32, 8), fl === floors - 1 ? goldMat : roofMat);
        eave.position.y = (fl + 1) * stepH - 0.06; g.add(eave);
      }
    } else if (style === 'ocean') {
      // 🌊 碧海白玉水晶宮：白玉圓弧露台＋發光碧藍海波環
      const pearlMat = new THREE.MeshStandardMaterial({ color: 0xf0fdfa, roughness: 0.3 });
      const aquaGlow = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
      const stepH = towerH / floors;
      for (let fl = 0; fl < floors; fl++) {
        const r = 1.36 - fl * 0.09;
        const y = fl * stepH + stepH / 2;
        const deck = new THREE.Mesh(new THREE.CylinderGeometry(r, r + 0.06, stepH * 0.84, 16), pearlMat);
        deck.position.y = y; g.add(deck);
        const wave = new THREE.Mesh(new THREE.TorusGeometry(r + 0.06, 0.06, 8, 24), aquaGlow);
        wave.rotation.x = Math.PI / 2; wave.position.y = (fl + 1) * stepH - 0.05; g.add(wave);
      }
    } else if (style === 'imperial') {
      // 👑 黃金穹頂帝王殿：純白大理石＋四面羅馬金柱廊＋純金壓頂
      const marble = new THREE.MeshStandardMaterial({ color: 0xfffdf5, roughness: 0.3 });
      const body = new THREE.Mesh(new THREE.BoxGeometry(2.3, towerH, 2.05), marble);
      body.position.y = towerH / 2; g.add(body);
      const topCornice = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.18, 2.3), goldMat);
      topCornice.position.y = towerH - 0.05; g.add(topCornice);
      [[-1.12, 1.0], [-0.38, 1.0], [0.38, 1.0], [1.12, 1.0], [-1.12, -1.0], [1.12, -1.0]].forEach(([cx, cz]) => {
        const colM = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, towerH, 10), goldMat);
        colM.position.set(cx, towerH / 2, cz); g.add(colM);
      });
    } else {
      // 🏢 精修現代玻璃帷幕摩天樓：亮麗冰藍反光玻璃＋香檳金四面角柱＋暖金落地窗＋Lv.5 屋頂黃金尖塔！
      const bw = 2.1 + level * 0.08;
      const bd = 1.85 + level * 0.06;
      const glassMat = new THREE.MeshStandardMaterial({
        color: level >= 3 ? 0x3b82f6 : 0x2b5876,
        emissive: level >= 3 ? 0x1d4ed8 : 0x0f2942,
        emissiveIntensity: level >= 3 ? 0.32 : 0.16,
        metalness: 0.72,
        roughness: 0.16
      });
      const body = new THREE.Mesh(new THREE.BoxGeometry(bw, towerH, bd), glassMat);
      body.position.y = towerH / 2; body.castShadow = true; g.add(body);

      // 四角香檳金／地主色立體裝飾柱
      const cornerMat = level >= 3 ? goldMat : ownerMat;
      [[-bw / 2, -bd / 2], [bw / 2, -bd / 2], [-bw / 2, bd / 2], [bw / 2, bd / 2]].forEach(([cx, cz]) => {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.14, towerH + 0.15, 0.14), cornerMat);
        pillar.position.set(cx, (towerH + 0.15) / 2, cz); g.add(pillar);
      });

      const stepH = towerH / floors;
      for (let fl = 0; fl < floors; fl++) {
        const fy = fl * stepH + stepH * 0.5;
        const trim = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.14, 0.08, bd + 0.14), fl === floors - 1 ? goldMat : ownerMat);
        trim.position.y = (fl + 1) * stepH - 0.04; g.add(trim);
        [-0.6, 0, 0.6].forEach(wx => {
          const wF = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.26, 0.06), warmWin);
          wF.position.set(wx, fy, bd / 2 + 0.02); g.add(wF);
          const wB = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.26, 0.06), warmWin);
          wB.position.set(wx, fy, -bd / 2 - 0.02); g.add(wB);
        });
      }

      // Lv.5 滿級專屬：階梯式黃金屋頂冠＋玻璃天台尖塔
      if (level >= 3) {
        const crownDeck = new THREE.Mesh(new THREE.BoxGeometry(bw * 0.72, 0.35, bd * 0.72), goldMat);
        crownDeck.position.y = towerH + 0.18; g.add(crownDeck);
        const spire = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.05, 8), goldMat);
        spire.position.y = towerH + 0.85; g.add(spire);
      }
    }

    // Lv.5 滿級專屬：精緻雙層懸浮帝王光環＋屋頂發光角飾
    if (level >= 3) {
      const haloColor = style === 'cyber' ? 0x00f5d4 : (style === 'dark' ? 0xa29bfe : (style === 'ocean' ? 0x22d3ee : 0xfde047));
      const haloGroup = new THREE.Group();
      const outerHalo = new THREE.Mesh(
        new THREE.TorusGeometry(1.58, 0.075, 10, 32),
        new THREE.MeshBasicMaterial({ color: haloColor, transparent: true, opacity: 0.92 })
      );
      outerHalo.rotation.x = Math.PI / 2;
      haloGroup.add(outerHalo);
      const innerHalo = new THREE.Mesh(
        new THREE.TorusGeometry(1.22, 0.045, 8, 28),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.72 })
      );
      innerHalo.rotation.x = Math.PI / 2;
      haloGroup.add(innerHalo);
      haloGroup.position.y = towerH + 2.55;
      g.add(haloGroup);
      g.userData.crownRing = haloGroup;
    }

    g.userData.towerH = towerH;
    return g;
  }

  function updateHouse(tileId, level, ownerColor, isDemolish = false) {
    const cacheKey = `${level || 0}|${ownerColor || ''}`;
    if (!isDemolish && houseStateCache[tileId] === cacheKey) return;
    houseStateCache[tileId] = cacheKey;

    if (houseMeshes[tileId]) {
      boardGroup.remove(houseMeshes[tileId]);
      delete houseMeshes[tileId];
    }

    const lm = landmarkMeshes[tileId];
    const tile = mapTiles[tileId];
    if (!lm) return;

    const basePos = lm.userData.basePos || lm.position.clone();
    if (level <= 0) {
      if (isDemolish) {
        // 💥 v11.9.0 Lv.1 → Lv.0 震碎拆屋演出：劇烈震動下沉 ＋ 碎石粒子飛散 ＋ 煙塵氣浪！
        const fromY0 = lm.position.y;
        const fromS0 = lm.scale.x;
        spawnLandingDust(basePos.x, 0.22, basePos.z);
        if (!powerSave) {
          spawnParticles(new THREE.Vector3(basePos.x, 0.9, basePos.z), 0x94a3b8, 12);
          spawnParticles(new THREE.Vector3(basePos.x, 0.7, basePos.z), 0xef4444, 6);
        }
        runningAnimations.push({
          t: 0, dur: 0.52 * animSpeedMul,
          update(k) {
            const ease = 1 - Math.pow(1 - k, 3);
            const shake = Math.sin(k * 44) * 0.24 * (1 - k);
            const bSc = lm.userData.baseScale || 1;
            lm.position.set(basePos.x + shake, THREE.MathUtils.lerp(fromY0, 0, ease), basePos.z);
            lm.scale.setScalar(THREE.MathUtils.lerp(fromS0, bSc, ease));
          },
          done() {
            const bSc = lm.userData.baseScale || 1;
            lm.position.set(basePos.x, 0, basePos.z);
            lm.scale.setScalar(bSc);
          }
        });
      } else {
        const bSc = lm.userData.baseScale || 1;
        lm.position.set(basePos.x, 0, basePos.z);
        lm.scale.setScalar(bSc);
      }
      return;
    }

    const pedestal = createThemedEvolutionBase(tile, level, ownerColor);
    const towerH = pedestal.userData.towerH || 0.65;
    const bScTarget = lm.userData.baseScale || 1;
    const targetScale = bScTarget * (1 + level * 0.10);

    pedestal.position.set(basePos.x, 0, basePos.z);
    pedestal.rotation.y = lm.userData.baseRotY || 0;
    boardGroup.add(pedestal);
    houseMeshes[tileId] = pedestal;

    const fromY = lm.position.y;
    const fromScale = lm.scale.x;
    if (isDemolish) {
      spawnLandingDust(basePos.x, 0.24, basePos.z);
      if (!powerSave) {
        spawnParticles(new THREE.Vector3(basePos.x, towerH + 0.6, basePos.z), 0x94a3b8, 12);
        spawnParticles(new THREE.Vector3(basePos.x, towerH + 0.4, basePos.z), 0xf97316, 6);
      }
    } else {
      // 🏗️ 蓋房冒煙彈跳升起（Lv.3 傳奇奇觀額外綻放金色沖天光柱！）
      spawnLandingDust(basePos.x, 0.22, basePos.z);
      if (!powerSave) spawnParticles(new THREE.Vector3(basePos.x, 0.55, basePos.z), 0xf8fafc, 10);
      if (level >= 3) {
        playBeam(tileId, 0xfacc15);
        if (!powerSave) spawnParticles(new THREE.Vector3(basePos.x, towerH + 1.1, basePos.z), 0xffd700, 18);
      }
    }

    runningAnimations.push({
      t: 0, dur: (isDemolish ? 0.54 : 0.58) * animSpeedMul,
      update(k) {
        const ease = 1 - Math.pow(1 - k, 3);
        if (isDemolish) {
          const shake = Math.sin(k * 44) * 0.24 * (1 - k);
          pedestal.position.x = basePos.x + shake;
          lm.position.set(basePos.x + shake, THREE.MathUtils.lerp(fromY, towerH, ease), basePos.z);
          lm.scale.setScalar(THREE.MathUtils.lerp(fromScale, targetScale, ease));
        } else {
          // 彈性過衝升起（easeOutBack）
          const c1 = 1.70158, c3 = c1 + 1;
          const back = 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2);
          pedestal.scale.set(1, Math.max(0.08, back), 1);
          const pop = Math.sin(k * Math.PI) * 0.34;
          lm.position.set(basePos.x, THREE.MathUtils.lerp(fromY, towerH, ease) + pop, basePos.z);
          lm.scale.setScalar(THREE.MathUtils.lerp(fromScale, targetScale, ease));
        }
      },
      done() {
        pedestal.position.set(basePos.x, 0, basePos.z);
        pedestal.scale.set(1, 1, 1);
        lm.position.set(basePos.x, towerH, basePos.z);
        lm.scale.setScalar(targetScale);
      }
    });
  }

  function setDroppedBread(tileId, exists) {
    if (breadMeshes[tileId]) {
      boardGroup.remove(breadMeshes[tileId]);
      delete breadMeshes[tileId];
    }
    if (!exists) return;
    const p = getTileCoords(tileId);
    const g = new THREE.Group();
    const bread = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.62, 0.16, 16),
      new THREE.MeshStandardMaterial({ color: 0xe1b12c, roughness: 0.7 })
    );
    bread.scale.set(1.2, 1, 0.75);
    g.add(bread);
    const tag = makeTextSprite('🍞 扁麵包', '#fff', '#b7791f');
    tag.position.y = 0.8;
    tag.scale.set(1.6, 0.48, 1);
    g.add(tag);
    g.position.set(p.x, 0.35, p.z);
    boardGroup.add(g);
    breadMeshes[tileId] = g;
  }
  // 3D 實體「💩 臭烘烘的翔」模型（三層螺旋棕色造型＋漂浮綠色臭氣球＋高對比招牌）
  function setDroppedPoop(tileId, exists) {
    if (poopMeshes[tileId]) {
      boardGroup.remove(poopMeshes[tileId]);
      delete poopMeshes[tileId];
    }
    if (!exists) return;
    const p = getTileCoords(tileId);
    const g = new THREE.Group();
    const brownMat = new THREE.MeshStandardMaterial({ color: 0x7b4b21, roughness: 0.65 });
    const darkBrownMat = new THREE.MeshStandardMaterial({ color: 0x5c3614, roughness: 0.75 });
    const stinkMat = new THREE.MeshBasicMaterial({ color: 0x7bed9f, transparent: true, opacity: 0.72 });

    // 三層經典螺旋造型
    const tier1 = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.16, 10, 18), brownMat);
    tier1.rotation.x = Math.PI / 2;
    tier1.position.y = 0.16;
    g.add(tier1);

    const tier2 = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.13, 10, 16), brownMat);
    tier2.rotation.x = Math.PI / 2;
    tier2.position.y = 0.36;
    g.add(tier2);

    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.20, 0.36, 12), darkBrownMat);
    tip.position.y = 0.62;
    g.add(tip);

    // 漂浮綠色臭氣粒子球
    const fumes = [];
    [[-0.25, 0.95, 0.1], [0.22, 1.12, -0.1], [0, 1.28, 0.15]].forEach(([fx, fy, fz], i) => {
      const f = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), stinkMat);
      f.position.set(fx, fy, fz);
      f.userData = { baseY: fy, phase: i * 1.6 };
      g.add(f);
      fumes.push(f);
    });
    g.userData.fumes = fumes;

    const tag = makeTextSprite('💩 臭烘烘的翔', '#ffffff', '#6d4c23', false);
    tag.position.y = 1.75;
    tag.scale.set(2.0, 0.52, 1);
    g.add(tag);

    const baseY = (mapTiles[tileId] && mapTiles[tileId].isBranch) ? 0.42 : 0.18;
    g.position.set(p.x, baseY, p.z);
    boardGroup.add(g);
    poopMeshes[tileId] = g;
  }

  function setMapTheme(themeId) {
    currentMapTheme = themeId || 'classic';
  }

  function updateBillboard(vaultStr, leaderName) {
    if (billboardSprite) {
      const txt = `🏯 聚富第獎池 ${vaultStr}｜👑 首富：${leaderName || '爭奪中'}`;
      if (txt !== lastBillboardText) {
        lastBillboardText = txt;
        const oldMap = billboardSprite.material.map;
        const sp = makeTextSprite(txt, '#ffe58f', '#141e38');
        billboardSprite.material.map = sp.material.map;
        billboardSprite.material.needsUpdate = true;
        if (oldMap) oldMap.dispose();
      }
    }
    if (vaultCounterSprite) {
      const vTxt = `💰 當前獎池：${vaultStr}`;
      if (vTxt !== lastVaultText) {
        lastVaultText = vTxt;
        const oldV = vaultCounterSprite.material.map;
        const spV = makeTextSprite(vTxt, '#ffe58f', '#b8251e');
        vaultCounterSprite.material.map = spV.material.map;
        vaultCounterSprite.material.needsUpdate = true;
        if (oldV) oldV.dispose();
      }
    }
  }

  function updateVaultCounter(vaultVal) {
    const numVal = typeof vaultVal === 'number'
      ? Math.max(0, Math.round(vaultVal))
      : (parseInt(String(vaultVal || '1000').replace(/[^\d]/g, ''), 10) || 1000);
    const vaultStr = numVal.toLocaleString() + ' 翊幣';
    const tier = numVal >= 20000 ? 5 : (numVal >= 12000 ? 4 : (numVal >= 6000 ? 3 : (numVal >= 2500 ? 2 : 1)));
    const tierLbls = ['', '蓄水', '小康', '豐盈', '滿溢✨', '爆倉🔥'];
    const vTxt = `💰 當前獎池：${vaultStr}`;
    const tTxt = `🌳 聚寶盆(${tierLbls[tier]})：${vaultStr}`;

    if (vTxt !== lastVaultText) {
      lastVaultText = vTxt;
      if (vaultCounterSprite) {
        const oldV = vaultCounterSprite.material.map;
        const spV = makeTextSprite(vTxt, '#ffe58f', '#b8251e');
        vaultCounterSprite.material.map = spV.material.map;
        vaultCounterSprite.material.needsUpdate = true;
        if (oldV) oldV.dispose();
        if (spV.material) spV.material.dispose();
      }
      if (treeVaultSprite) {
        const oldT = treeVaultSprite.material.map;
        const bgT = tier >= 5 ? '#b45309' : (tier >= 4 ? '#991b1b' : '#7f1d1d');
        const spT = makeTextSprite(tTxt, '#fef08a', bgT);
        treeVaultSprite.material.map = spT.material.map;
        treeVaultSprite.material.needsUpdate = true;
        if (oldT) oldT.dispose();
        if (spT.material) spT.material.dispose();
      }
    }

    if (treasureBowlState) {
      currentVaultTier = tier;
      const { coinMound, lv2Grp, lv3Grp, lv4Grp, lv5Grp, canopyMat } = treasureBowlState;
      const fillFrac = Math.min(1, Math.max(0, (numVal - 800) / 19200));
      if (coinMound) {
        coinMound.scale.set(1, 0.24 + fillFrac * 0.72, 1);
        coinMound.position.y = 1.20 + fillFrac * 0.56;
      }
      if (lv2Grp) lv2Grp.visible = tier >= 2;
      if (lv3Grp) lv3Grp.visible = tier >= 3;
      if (lv4Grp) lv4Grp.visible = tier >= 4;
      if (lv5Grp) lv5Grp.visible = tier >= 5;
      if (canopyMat) {
        const cCols = [0x22c55e, 0x22c55e, 0x34d399, 0x84cc16, 0xeab308, 0xfacc15];
        const eCols = [0x065f46, 0x065f46, 0x047857, 0x65a30d, 0xb45309, 0xd97706];
        canopyMat.color.setHex(cCols[tier] || 0x22c55e);
        canopyMat.emissive.setHex(eCols[tier] || 0x065f46);
        canopyMat.emissiveIntensity = 0.18 + (tier - 1) * 0.14;
        canopyMat.metalness = tier >= 4 ? 0.55 : (tier === 3 ? 0.30 : 0.14);
      }
    }
  }

  // 3D 實體三角錐路障

  // 3D 實體「🍌 滑溜香蕉皮」陷阱模型
  function setBananaPeel(tileId, exists) {
    if (bananaMeshes[tileId]) {
      boardGroup.remove(bananaMeshes[tileId]);
      delete bananaMeshes[tileId];
    }
    if (!exists) return;
    const p = getTileCoords(tileId);
    const g = new THREE.Group();
    const peelMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 });
    const stemMat = new THREE.MeshStandardMaterial({ color: 0x713f12, roughness: 0.8 });

    // 三片展開的黃色香蕉皮瓣
    for (let i = 0; i < 3; i++) {
      const ang = (i / 3) * Math.PI * 2;
      const petal = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.62), peelMat);
      petal.position.set(Math.cos(ang) * 0.24, 0.12, Math.sin(ang) * 0.24);
      petal.rotation.y = -ang + Math.PI / 2;
      petal.rotation.x = 0.28;
      g.add(petal);
    }
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.24, 8), stemMat);
    stem.position.y = 0.28;
    g.add(stem);

    const tag = makeTextSprite('🍌 香蕉皮', '#1c1002', '#fde047', false);
    tag.position.y = 1.2;
    tag.scale.set(1.6, 0.44, 1);
    g.add(tag);

    const baseY = (mapTiles[tileId] && mapTiles[tileId].isBranch) ? 0.42 : 0.18;
    g.position.set(p.x, baseY, p.z);
    boardGroup.add(g);
    bananaMeshes[tileId] = g;
  }

  function setRoadblock(tileId, exists) {
    if (roadblockMeshes[tileId]) {
      boardGroup.remove(roadblockMeshes[tileId]);
      delete roadblockMeshes[tileId];
    }
    if (!exists) return;
    const p = getTileCoords(tileId);
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.12, 0.85), new THREE.MeshStandardMaterial({ color: 0x2d3436 }));
    base.position.y = 0.06;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.95, 12), new THREE.MeshStandardMaterial({ color: 0xff7626 }));
    cone.position.y = 0.55;
    const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 0.22, 12), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    stripe.position.y = 0.55;
    const tag = makeTextSprite('🚧 路障', '#fff', '#e67e22');
    tag.position.y = 1.45; tag.scale.set(1.5, 0.45, 1);
    g.add(base, cone, stripe, tag);
    g.position.set(p.x, 0.2, p.z);
    boardGroup.add(g);
    roadblockMeshes[tileId] = g;
  }

  // 3D 實體閃爍地雷
  function setLandmine(tileId, exists) {
    if (landmineMeshes[tileId]) {
      boardGroup.remove(landmineMeshes[tileId]);
      delete landmineMeshes[tileId];
    }
    if (!exists) return;
    const p = getTileCoords(tileId);
    const g = new THREE.Group();
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.18, 16), new THREE.MeshStandardMaterial({ color: 0x2d3436, metalness: 0.6 }));
    disc.position.y = 0.09;
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), new THREE.MeshBasicMaterial({ color: 0xff3b30 }));
    led.position.y = 0.22;
    const tag = makeTextSprite('💣 地雷', '#fff', '#c0392b');
    tag.position.y = 1.15; tag.scale.set(1.5, 0.45, 1);
    g.add(disc, led, tag);
    g.position.set(p.x, 0.2, p.z);
    boardGroup.add(g);
    landmineMeshes[tileId] = g;
  }

  // 真 3D 立體神明模型工廠（財神／窮神／衰神＋超顯眼發光光環）
  // 🧧✨ v15.2.0 全 13 位神明專屬高辨識立體 3D 造型（零通用換色白模！含專屬動態光環、配件與守護靈貼身伴飛！）
  function createDeity3DModel(type, extraTag = '') {
    const g = new THREE.Group();
    const spinParts = [];
    const orbitParts = [];
    const pulseParts = [];
    let wingL = null, wingR = null;

    const std = (opts) => new THREE.MeshStandardMaterial(opts);
    const bas = (opts) => new THREE.MeshBasicMaterial(opts);
    const skinMat = std({ color: 0xffe0bd, roughness: 0.52 });
    const goldMat = std({ color: 0xfacc15, metalness: 0.85, roughness: 0.16 });
    const glowGold = bas({ color: 0xfef08a });

    let labelTxt = '✨ 神明', labelBg = '#1e293b', labelFg = '#ffffff', labelY = 3.0;

    if (type === 'yibi_duck_god') {
      // 🦆 翊幣鴨鴨之神：霓虹藍金皇冠鴨＋動態拍翼＋3 顆公轉霓虹小骰＋雙層星環！
      const duckMat = std({ color: 0x00f0ff, roughness: 0.24, metalness: 0.35, emissive: 0x0284c7, emissiveIntensity: 0.45 });
      const beakMat = std({ color: 0xfacc15, roughness: 0.32 });
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.56, 16, 14), duckMat);
      body.scale.set(1.05, 0.86, 1.24); body.position.y = 0.74; g.add(body);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.41, 14, 14), duckMat);
      head.position.set(0, 1.40, 0.22); g.add(head);
      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.42, 8), beakMat);
      beak.rotation.x = Math.PI / 2; beak.position.set(0, 1.33, 0.68); g.add(beak);
      [-0.16, 0.16].forEach(ex => {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), bas({ color: 0x0f172a }));
        eye.position.set(ex, 1.50, 0.56); g.add(eye);
      });
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.18, 0.28, 6), goldMat);
      crown.position.set(0, 1.92, 0.22); g.add(crown);
      wingL = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.18, 0.38), duckMat);
      wingL.position.set(-0.62, 0.85, 0.05); g.add(wingL);
      wingR = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.18, 0.38), duckMat);
      wingR.position.set(0.62, 0.85, 0.05); g.add(wingR);
      for (let i = 0; i < 3; i++) {
        const dCube = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.22), bas({ color: 0x38bdf8 }));
        g.add(dCube);
        orbitParts.push({ mesh: dCube, r: 0.98, y: 1.35, speed: 2.2, phase: (i / 3) * Math.PI * 2 });
      }
      const h1 = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.075, 8, 26), bas({ color: 0x00f0ff }));
      h1.rotation.x = Math.PI / 2; h1.position.y = 0.14; g.add(h1); spinParts.push({ mesh: h1, axis: 'z', speed: 2.0 });
      labelTxt = '💠 🦆 鴨鴨之神'; labelBg = '#0284c7'; labelFg = '#e0f2fe'; labelY = 3.05;
    } else if (type === 'asura_god') {
      // 👹 修羅神：黑紅修羅鎧＋雙彎霓虹角＋背後 6 瓣浮空修羅火焰輪＋雙手煞氣刀芒！
      const armor = std({ color: 0x0f172a, roughness: 0.3, metalness: 0.72 });
      const crimson = std({ color: 0xb91c1c, emissive: 0x991b1b, emissiveIntensity: 0.5 });
      const neon = bas({ color: 0x00f0ff });
      const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.58, 1.32, 8), armor);
      torso.position.y = 0.76; g.add(torso);
      const chest = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.42, 0.48), crimson);
      chest.position.y = 1.08; g.add(chest);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 14, 14), crimson);
      head.position.y = 1.66; g.add(head);
      [-0.22, 0.22].forEach(hx => {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.52, 6), neon);
        horn.position.set(hx, 2.12, 0); horn.rotation.z = hx < 0 ? 0.38 : -0.38; g.add(horn);
      });
      // 雙手紅藍煞氣刀芒
      const bladeL = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.92, 0.16), neon);
      bladeL.position.set(-0.68, 1.05, 0.28); bladeL.rotation.z = 0.42; g.add(bladeL);
      const bladeR = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.92, 0.16), bas({ color: 0xef4444 }));
      bladeR.position.set(0.68, 1.05, 0.28); bladeR.rotation.z = -0.42; g.add(bladeR);
      // 背後 6 瓣旋轉修羅火焰輪
      const wheel = new THREE.Group(); wheel.position.set(0, 1.42, -0.42);
      const wr = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.06, 8, 24), neon); wheel.add(wr);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const p = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.45, 5), i % 2 === 0 ? bas({ color: 0xef4444 }) : neon);
        p.position.set(Math.cos(a) * 1.02, Math.sin(a) * 1.02, 0);
        p.rotation.z = a - Math.PI / 2; wheel.add(p);
      }
      g.add(wheel); spinParts.push({ mesh: wheel, axis: 'z', speed: -1.8 });
      const br = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.08, 8, 24), bas({ color: 0xef4444 }));
      br.rotation.x = Math.PI / 2; br.position.y = 0.14; g.add(br);
      labelTxt = '💠 👹 修羅神'; labelBg = '#1d4ed8'; labelFg = '#e0f2fe'; labelY = 3.15;
    } else if (type === 'golden_emperor') {
      // ☀️ 黃金天帝：鎏金龍袍＋帝王冕冠＋背後旋轉十二芒黃金太陽輪！
      const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.62, 1.38, 12), std({ color: 0xf59e0b, metalness: 0.65, roughness: 0.25 }));
      robe.position.y = 0.78; g.add(robe);
      const sash = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.25, 0.56), std({ color: 0xb91c1c, roughness: 0.4 }));
      sash.position.y = 0.78; g.add(sash);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.35, 14, 14), skinMat);
      head.position.y = 1.66; g.add(head);
      const mianBoard = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.10, 0.56), goldMat);
      mianBoard.position.y = 2.06; g.add(mianBoard);
      const sunGrp = new THREE.Group(); sunGrp.position.set(0, 1.55, -0.38);
      sunGrp.add(new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.07, 8, 24), glowGold));
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const ray = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.42, 5), goldMat);
        ray.position.set(Math.cos(a) * 1.05, Math.sin(a) * 1.05, 0);
        ray.rotation.z = a - Math.PI / 2; sunGrp.add(ray);
      }
      g.add(sunGrp); spinParts.push({ mesh: sunGrp, axis: 'z', speed: 1.5 });
      const br = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.08, 8, 24), glowGold);
      br.rotation.x = Math.PI / 2; br.position.y = 0.14; g.add(br);
      labelTxt = '🔴 ☀️ 黃金天帝'; labelBg = '#b45309'; labelY = 3.15;
    } else if (type === 'chrono_goddess') {
      // ⏳ 時空命運女神：星紫長裙＋頭頂旋轉雙錐立體沙漏＋雙斜交時空星環！
      const dress = new THREE.Mesh(new THREE.ConeGeometry(0.60, 1.48, 14), std({ color: 0xa21caf, roughness: 0.35, metalness: 0.25 }));
      dress.position.y = 0.80; g.add(dress);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 14), skinMat);
      head.position.y = 1.68; g.add(head);
      const hg = new THREE.Group(); hg.position.y = 2.38;
      const topC = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.38, 10), bas({ color: 0xf0abfc }));
      topC.rotation.x = Math.PI; topC.position.y = 0.18; hg.add(topC);
      const botC = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.38, 10), goldMat);
      botC.position.y = -0.18; hg.add(botC);
      g.add(hg); spinParts.push({ mesh: hg, axis: 'y', speed: 2.4 });
      const r1 = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.055, 8, 24), bas({ color: 0xe879f9 }));
      r1.position.y = 1.25; r1.rotation.x = 0.7; g.add(r1); spinParts.push({ mesh: r1, axis: 'y', speed: 1.8 });
      const r2 = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.055, 8, 24), bas({ color: 0x38bdf8 }));
      r2.position.y = 1.25; r2.rotation.z = 0.7; g.add(r2); spinParts.push({ mesh: r2, axis: 'x', speed: -1.6 });
      labelTxt = '🔴 ⏳ 時空女神'; labelBg = '#86198f'; labelY = 3.25;
    } else if (type === 'underworld_judge') {
      // ⚖️ 審判冥王：暗靛冥府長袍兜帽＋雙手平舉左右發光黃金天秤！
      const cloak = new THREE.Mesh(new THREE.ConeGeometry(0.58, 1.52, 10), std({ color: 0x312e81, roughness: 0.65 }));
      cloak.position.y = 0.82; g.add(cloak);
      const hood = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 12), std({ color: 0x1e1b4b, roughness: 0.7 }));
      hood.position.y = 1.66; g.add(hood);
      [-0.12, 0.12].forEach(ex => {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), bas({ color: 0xa5b4fc }));
        eye.position.set(ex, 1.68, 0.33); g.add(eye);
      });
      // 立體黃金天秤（橫桿＋左右兩只懸掛秤盤）
      const scaleGrp = new THREE.Group(); scaleGrp.position.set(0, 1.32, 0.42);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.09, 0.09), goldMat); scaleGrp.add(bar);
      [-0.66, 0.66].forEach(sx => {
        const pan = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.18, 0.12, 12), goldMat);
        pan.position.set(sx, -0.34, 0); scaleGrp.add(pan);
        const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.34, 6), glowGold);
        rod.position.set(sx, -0.17, 0); scaleGrp.add(rod);
      });
      g.add(scaleGrp); pulseParts.push({ mesh: scaleGrp, mode: 'swayZ', speed: 2.2, amp: 0.18 });
      const br = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.075, 8, 24), bas({ color: 0x818cf8 }));
      br.rotation.x = Math.PI / 2; br.position.y = 0.14; g.add(br);
      labelTxt = '👑 ⚖️ 審判冥王'; labelBg = '#312e81'; labelY = 3.0;
    } else if (type === 'nine_tail_fox') {
      // 🦊 九尾幻狐：緋紅巫女袍＋頭頂立體雙狐耳＋背後扇形展開 5 條發光粉白狐尾＋紅玉狐火！
      const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.56, 1.28, 12), std({ color: 0xe11d48, roughness: 0.4 }));
      robe.position.y = 0.74; g.add(robe);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.35, 14, 14), std({ color: 0xfff1f2, roughness: 0.45 }));
      head.position.y = 1.62; g.add(head);
      [-0.22, 0.22].forEach(ex => {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.42, 6), std({ color: 0xfb7185 }));
        ear.position.set(ex, 2.02, 0); ear.rotation.z = ex < 0 ? 0.25 : -0.25; g.add(ear);
      });
      // 背後扇形展開 5 條立體狐尾！
      const tailGrp = new THREE.Group(); tailGrp.position.set(0, 0.85, -0.32);
      const tailMat = std({ color: 0xfff1f2, emissive: 0xfb7185, emissiveIntensity: 0.42 });
      [-0.9, -0.45, 0, 0.45, 0.9].forEach(ang => {
        const tl = new THREE.Mesh(new THREE.ConeGeometry(0.18, 1.35, 8), tailMat);
        tl.position.set(Math.sin(ang) * 0.62, Math.cos(ang) * 0.52, -0.15);
        tl.rotation.z = -ang; tl.rotation.x = -0.35; tailGrp.add(tl);
      });
      g.add(tailGrp); pulseParts.push({ mesh: tailGrp, mode: 'swayZ', speed: 2.6, amp: 0.10 });
      for (let i = 0; i < 2; i++) {
        const fire = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), bas({ color: 0xfda4af }));
        g.add(fire);
        orbitParts.push({ mesh: fire, r: 0.92, y: 1.45, speed: -2.4, phase: i * Math.PI });
      }
      const br = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.075, 8, 24), bas({ color: 0xfb7185 }));
      br.rotation.x = Math.PI / 2; br.position.y = 0.14; g.add(br);
      labelTxt = '👑 🦊 九尾幻狐'; labelBg = '#9f1239'; labelY = 3.05;
    } else if (type === 'wealth') {
      // 🧧 財神爺：紅金官袍＋金翅烏紗帽＋手捧大金元寶＋旋轉銅錢光環！
      const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.56, 1.28, 12), std({ color: 0xdc2626, roughness: 0.42 }));
      robe.position.y = 0.74; g.add(robe);
      const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.48, 0.16, 12), goldMat);
      belt.position.y = 0.72; g.add(belt);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 14, 14), skinMat);
      head.position.y = 1.62; g.add(head);
      const hatBase = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.36, 0.28, 12), std({ color: 0x991b1b }));
      hatBase.position.y = 1.98; g.add(hatBase);
      const hatWings = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.14, 0.16), goldMat);
      hatWings.position.y = 1.96; g.add(hatWings);
      const ingot = new THREE.Mesh(new THREE.SphereGeometry(0.30, 12, 10), goldMat);
      ingot.scale.set(1.45, 0.72, 0.9); ingot.position.set(0, 0.96, 0.54); g.add(ingot);
      pulseParts.push({ mesh: ingot, mode: 'pulse', speed: 3.0, amp: 0.12 });
      const br = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.09, 10, 24), glowGold);
      br.rotation.x = Math.PI / 2; br.position.y = 0.16; g.add(br);
      labelTxt = '👑 🧧 財神'; labelBg = '#c98a12'; labelY = 3.05;
    } else if (type === 'fortune') {
      // 🍀 福神：翠綠仙袍＋頭頂旋轉立體四葉幸運草＋金葫蘆！
      const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.54, 1.26, 12), std({ color: 0x059669, roughness: 0.42 }));
      robe.position.y = 0.74; g.add(robe);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.35, 14, 14), skinMat);
      head.position.y = 1.62; g.add(head);
      // 頭頂四葉草
      const clover = new THREE.Group(); clover.position.y = 2.25;
      const leafM = std({ color: 0x34d399, emissive: 0x059669, emissiveIntensity: 0.5 });
      [[0.24, 0], [-0.24, 0], [0, 0.24], [0, -0.24]].forEach(([lx, lz]) => {
        const lf = new THREE.Mesh(new THREE.SphereGeometry(0.20, 10, 10), leafM);
        lf.scale.set(1, 0.45, 1); lf.position.set(lx, 0, lz); clover.add(lf);
      });
      g.add(clover); spinParts.push({ mesh: clover, axis: 'y', speed: 2.2 });
      const gourd1 = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), goldMat);
      gourd1.position.set(0.46, 0.78, 0.28); g.add(gourd1);
      const gourd2 = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 10), goldMat);
      gourd2.position.set(0.46, 1.05, 0.28); g.add(gourd2);
      const br = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.08, 8, 24), bas({ color: 0x34d399 }));
      br.rotation.x = Math.PI / 2; br.position.y = 0.14; g.add(br);
      labelTxt = '💜 🍀 福神'; labelBg = '#047857'; labelY = 3.05;
    } else if (type === 'gambler') {
      // 🎰 賭神：紅黑燕尾禮服＋立體黑金大高帽＋左右公轉巨型骰子＆紅心撲克牌！
      const suit = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.52, 1.28, 12), std({ color: 0x1e293b, roughness: 0.35 }));
      suit.position.y = 0.74; g.add(suit);
      const tie = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.46, 4), bas({ color: 0xef4444 }));
      tie.rotation.x = Math.PI; tie.position.set(0, 1.05, 0.38); g.add(tie);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 14), skinMat);
      head.position.y = 1.62; g.add(head);
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 0.08, 16), std({ color: 0x0f172a }));
      brim.position.y = 1.94; g.add(brim);
      const topHat = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.32, 0.54, 14), std({ color: 0x0f172a }));
      topHat.position.y = 2.24; g.add(topHat);
      const hatBand = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.10, 14), goldMat);
      hatBand.position.y = 2.04; g.add(hatBand);
      const diceO = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.32), std({ color: 0xffffff, roughness: 0.25 }));
      g.add(diceO); orbitParts.push({ mesh: diceO, r: 0.92, y: 1.25, speed: 2.1, phase: 0 });
      const cardO = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.48, 0.05), bas({ color: 0xfef08a }));
      g.add(cardO); orbitParts.push({ mesh: cardO, r: 0.92, y: 1.25, speed: 2.1, phase: Math.PI });
      const br = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.08, 8, 24), bas({ color: 0xfbbf24 }));
      br.rotation.x = Math.PI / 2; br.position.y = 0.14; g.add(br);
      labelTxt = '💜 🎰 賭神'; labelBg = '#b45309'; labelY = 3.15;
    } else if (type === 'luban') {
      // 🏗️ 魯班神：深藍工匠服＋亮黃工程帽＋肩扛巨型黃金大鐵鎚＋旋轉齒輪環！
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.52, 1.26, 12), std({ color: 0x1d4ed8, roughness: 0.45 }));
      body.position.y = 0.74; g.add(body);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.35, 14, 14), skinMat);
      head.position.y = 1.62; g.add(head);
      const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.40, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), goldMat);
      helmet.position.y = 1.72; g.add(helmet);
      // 巨型黃金大鐵鎚
      const ham = new THREE.Group(); ham.position.set(0.58, 1.48, 0.12); ham.rotation.z = -0.35;
      ham.add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.25, 8), std({ color: 0x92400e })));
      const hHead = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.34, 0.34), goldMat);
      hHead.position.y = 0.62; ham.add(hHead);
      g.add(ham); pulseParts.push({ mesh: ham, mode: 'swayZ', speed: 2.8, amp: 0.22 });
      const gear = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.09, 6, 12), bas({ color: 0x60a5fa }));
      gear.rotation.x = Math.PI / 2; gear.position.y = 0.14; g.add(gear); spinParts.push({ mesh: gear, axis: 'z', speed: 1.6 });
      labelTxt = '💎 🏗️ 魯班神'; labelBg = '#1d4ed8'; labelY = 3.05;
    } else if (type === 'thunder') {
      // ⚡ 戰神雷公：赤金雷神鎧＋背後 5 面連環雷公鼓＋雙手電錐！
      const armor = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.54, 1.28, 10), std({ color: 0xb45309, metalness: 0.55, roughness: 0.3 }));
      armor.position.y = 0.74; g.add(armor);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.35, 14, 14), std({ color: 0xfde047, roughness: 0.45 }));
      head.position.y = 1.62; g.add(head);
      // 背後 5 面連環雷公鼓
      const drumArc = new THREE.Group(); drumArc.position.set(0, 1.52, -0.36);
      [-1.05, -0.52, 0, 0.52, 1.05].forEach(a => {
        const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.14, 12), std({ color: 0xdc2626 }));
        drum.rotation.x = Math.PI / 2;
        drum.position.set(Math.sin(a) * 0.92, Math.cos(a) * 0.72, 0);
        drumArc.add(drum);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.035, 6, 14), glowGold);
        rim.position.copy(drum.position); drumArc.add(rim);
      });
      g.add(drumArc); pulseParts.push({ mesh: drumArc, mode: 'pulse', speed: 3.4, amp: 0.10 });
      [-0.62, 0.62].forEach(bx => {
        const bolt = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.65, 4), glowGold);
        bolt.position.set(bx, 1.05, 0.25); bolt.rotation.z = bx < 0 ? 0.5 : -0.5; g.add(bolt);
      });
      const br = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.08, 8, 24), glowGold);
      br.rotation.x = Math.PI / 2; br.position.y = 0.14; g.add(br);
      labelTxt = '💎 ⚡ 戰神雷公'; labelBg = '#854d0e'; labelY = 3.1;
    } else if (type === 'poor') {
      // 💀 窮神：破舊暗灰死神斗篷＋蒼白骷髏青眼＋彎月死神鐮刀＋飄動青色鬼火！
      const cloak = new THREE.Mesh(new THREE.ConeGeometry(0.58, 1.48, 10), std({ color: 0x334155, roughness: 0.9 }));
      cloak.position.y = 0.80; g.add(cloak);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 12), std({ color: 0xe2e8f0, roughness: 0.5 }));
      head.position.y = 1.66; g.add(head);
      [-0.12, 0.12].forEach(ex => {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), bas({ color: 0x2dd4bf }));
        eye.position.set(ex, 1.68, 0.30); g.add(eye);
      });
      // 手持彎月死神鐮刀
      const scythe = new THREE.Group(); scythe.position.set(0.56, 1.18, 0.18);
      scythe.add(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.75, 6), std({ color: 0x475569 })));
      const sBlade = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.055, 6, 14, Math.PI * 0.85), std({ color: 0x94a3b8, metalness: 0.85, roughness: 0.2 }));
      sBlade.position.set(-0.32, 0.72, 0); sBlade.rotation.z = 0.4; scythe.add(sBlade);
      g.add(scythe);
      const wisp = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), bas({ color: 0x2dd4bf }));
      g.add(wisp); orbitParts.push({ mesh: wisp, r: 0.88, y: 1.55, speed: -2.0, phase: 0 });
      const br = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.08, 10, 24), bas({ color: 0x14b8a6 }));
      br.rotation.x = Math.PI / 2; br.position.y = 0.16; g.add(br);
      labelTxt = '⚪ 💀 窮神'; labelBg = '#334155'; labelY = 3.05;
    } else {
      // 🌧️ 衰神：深紫身軀＋頭頂 3 團立體滾動黑雲＋閃爍閃電＋垂落藍雨滴！
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.52, 1.22, 10), std({ color: 0x5b21b6, roughness: 0.6 }));
      body.position.y = 0.72; g.add(body);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 12), std({ color: 0xcbd5e1 }));
      head.position.y = 1.58; g.add(head);
      const cloudGrp = new THREE.Group(); cloudGrp.position.y = 2.38;
      const cloudMat = std({ color: 0x1e293b, roughness: 0.9 });
      [[-0.38, 0, 0], [0, 0.14, 0], [0.38, 0, 0]].forEach(([cx, cy, cz]) => {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(0.30, 10, 10), cloudMat);
        puff.position.set(cx, cy, cz); cloudGrp.add(puff);
      });
      const bolt = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.52, 4), bas({ color: 0xfef08a }));
      bolt.rotation.x = Math.PI; bolt.position.set(0, -0.35, 0.15); cloudGrp.add(bolt);
      [-0.32, 0.32].forEach(rx => {
        const drop = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.22, 6), bas({ color: 0x38bdf8 }));
        drop.position.set(rx, -0.36, 0); cloudGrp.add(drop);
      });
      g.add(cloudGrp); pulseParts.push({ mesh: cloudGrp, mode: 'pulse', speed: 3.2, amp: 0.10 });
      const br = new THREE.Mesh(new THREE.TorusGeometry(0.90, 0.085, 10, 24), bas({ color: 0xa78bfa }));
      br.rotation.x = Math.PI / 2; br.position.y = 0.16; g.add(br);
      labelTxt = '💎 🌧️ 衰神'; labelBg = '#5b21b6'; labelY = 3.15;
    }

    const sp = makeTextSprite(labelTxt + (extraTag ? ` ${extraTag}` : ''), labelFg, labelBg);
    sp.position.y = labelY;
    sp.scale.set(2.75, 0.68, 1);
    g.add(sp);
    g.userData = { spinParts, orbitParts, pulseParts, wingL, wingR, baseY: 0.25, ownerId: null };
    return g;
  }

  // 3D 漫遊神明同步顯示（v15.2.0 補齊 GPU 資源釋放 ＋ 標記宿主 ID 讓守護靈每幀平滑貼身伴飛！）
  function syncDeities(deities, players) {
    Object.values(deityMeshes).forEach(m => {
      if (!m) return;
      m.traverse(ch => {
        if (ch.geometry) { try { ch.geometry.dispose(); } catch (_) {} }
        if (ch.material) {
          const ms = Array.isArray(ch.material) ? ch.material : [ch.material];
          ms.forEach(mat => {
            if (!mat) return;
            if (mat.map) { try { mat.map.dispose(); } catch (_) {} }
            try { mat.dispose(); } catch (_) {}
          });
        }
      });
      boardGroup.remove(m);
    });
    deityMeshes = {};
    if (!Array.isArray(deities)) return;

    deities.forEach((d, idx) => {
      const tagTxt = d.ownerId != null ? (d.permanent ? '(∞)' : `(${d.turns || 1}回)`) : (d.ttl != null ? `[駐${d.ttl}回]` : '');
      const g = createDeity3DModel(d.type, tagTxt);
      if (d.ownerId != null && players[d.ownerId] && !players[d.ownerId].bankrupt) {
        const pObj = playerMeshes[d.ownerId];
        g.scale.setScalar(0.76);
        g.userData.ownerId = d.ownerId;
        g.userData.baseY = 0.62;
        if (pObj) {
          g.position.set(pObj.position.x + 1.02, pObj.position.y + 0.62, pObj.position.z - 0.55);
        }
      } else if (d.tileId != null) {
        const pos = getTileCoords(d.tileId);
        g.userData.ownerId = null;
        g.userData.baseY = 0.25;
        if (pos) g.position.set(pos.x, 0.25, pos.z);
      }
      boardGroup.add(g);
      deityMeshes[idx] = g;
    });
  }

  // 玩家 3D 立牌棋子
  function setViewerId(id) {
    viewerPlayerId = id;
  }

  // 動態鎖定跟隨指定玩家（移動中鏡頭即時平滑跟隨！手動拖曳或點全景即自動解除）
  function focusOnPlayer(playerId, autoSwitchOnTurn = false) {
    const obj = playerMeshes[playerId];
    if (!obj || !obj.visible) return;
    followingPlayerId = playerId;
    followActiveTurn = Boolean(autoSwitchOnTurn);
    userCameraHoldUntil = 0;
    targetGoal.set(obj.position.x, Math.max(0.5, obj.position.y * 0.4 + 0.5), obj.position.z);
    camGoals = { azimuth: camAzimuth, polar: 0.74, dist: 20 };

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.85, 28),
      new THREE.MeshBasicMaterial({ color: 0xffd700, side: THREE.DoubleSide, transparent: true, opacity: 0.95 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(obj.position.x, obj.position.y + 0.12, obj.position.z);
    boardGroup.add(ring);
    runningAnimations.push({
      t: 0, dur: 0.75,
      update(k) {
        const s = 1 + k * 3.8;
        ring.scale.set(s, s, 1);
        ring.material.opacity = 1 - k;
      },
      done() { boardGroup.remove(ring); if (ring.geometry) ring.geometry.dispose(); if (ring.material) ring.material.dispose(); }
    });
    spawnParticles(new THREE.Vector3(obj.position.x, obj.position.y + 1.2, obj.position.z), 0xffd700, 14);
  }

  // 🎥 v11.9.0 換人回合前「鏡頭平滑回正」：優雅拉回下一位行動玩家與舒適俯角（不閃屏不突兀！）
  function recenterOnPlayer(playerId) {
    const obj = playerMeshes[playerId];
    if (!obj || !obj.visible) return;
    if (userControllingCam) return;
    followingPlayerId = playerId;
    userCameraHoldUntil = 0;
    targetGoal.set(obj.position.x, Math.max(0.5, obj.position.y * 0.35 + 0.5), obj.position.z);
    // 🎥 v12.6.0 保留玩家手動縮放的舒適遠近距離，不再強制拉回預設焦距！
    const keepDist = (typeof camDist === 'number' && camDist >= 14 && camDist <= 110)
      ? camDist
      : Math.min(27, Math.max(19, computeFitDist() * 0.80));
    camGoals = { azimuth: camAzimuth, polar: camPolar || getDefaultPolar(), dist: keepDist };
  }

  function setAutoFollow(enabled) {
    autoFollowEnabled = Boolean(enabled);
    followActiveTurn = autoFollowEnabled;
    if (autoFollowEnabled && activeTurnPlayerId != null) {
      followingPlayerId = activeTurnPlayerId;
      const obj = playerMeshes[activeTurnPlayerId];
      if (obj && obj.visible) {
        targetGoal.set(obj.position.x, 0.7, obj.position.z);
        camGoals = { azimuth: camAzimuth, polar: 0.74, dist: 21 };
      }
    } else if (!autoFollowEnabled) {
      followingPlayerId = null;
    }
  }

  function isAutoFollow() {
    return autoFollowEnabled;
  }

  function setActiveTurnPlayer(playerId) {
    activeTurnPlayerId = playerId;
    if (followActiveTurn || autoFollowEnabled) {
      followingPlayerId = playerId;
    }
    if (!activeTurnRing) return;
    const obj = playerMeshes[playerId];
    if (obj && obj.visible) {
      activeTurnRing.visible = true;
      activeTurnRing.position.set(obj.position.x, 0.24, obj.position.z);
    } else {
      activeTurnRing.visible = false;
    }
  }

  // 🎨 v14.1.0 高畫質裁切頭像貼圖產生器（支援圓形鎏金徽章 circle 與方塊科技螢幕 rounded，徹底去除生硬白邊與載入失敗！）
  function makePawnAvatarTexture(avatarUrl, borderColor = '#ffd700', shape = 'circle') {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    const drawRoundedPath = (x, y, w, h, r) => {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
    };
    const renderFrame = (imgObj) => {
      ctx.clearRect(0, 0, 256, 256);
      if (shape === 'rounded') {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, 256, 256);
        ctx.save();
        drawRoundedPath(16, 16, 224, 224, 34);
        ctx.clip();
        if (imgObj) {
          const sw = imgObj.naturalWidth || imgObj.width || 256;
          const sh = imgObj.naturalHeight || imgObj.height || 256;
          const minS = Math.min(sw, sh) || 1;
          ctx.drawImage(imgObj, (sw - minS) / 2, (sh - minS) / 2, minS, minS, 16, 16, 224, 224);
        } else {
          ctx.fillStyle = '#334155'; ctx.fillRect(16, 16, 224, 224);
        }
        ctx.restore();
        drawRoundedPath(14, 14, 228, 228, 36);
        ctx.lineWidth = 10; ctx.strokeStyle = borderColor || '#ffd700'; ctx.stroke();
        drawRoundedPath(8, 8, 240, 240, 40);
        ctx.lineWidth = 4; ctx.strokeStyle = '#ffd700'; ctx.stroke();
      } else {
        ctx.save();
        ctx.beginPath(); ctx.arc(128, 128, 112, 0, Math.PI * 2); ctx.closePath(); ctx.clip();
        if (imgObj) {
          const sw = imgObj.naturalWidth || imgObj.width || 256;
          const sh = imgObj.naturalHeight || imgObj.height || 256;
          const minS = Math.min(sw, sh) || 1;
          ctx.drawImage(imgObj, (sw - minS) / 2, (sh - minS) / 2, minS, minS, 16, 16, 224, 224);
        } else {
          ctx.fillStyle = '#fde68a'; ctx.fillRect(0, 0, 256, 256);
        }
        ctx.restore();
        ctx.beginPath(); ctx.arc(128, 128, 114, 0, Math.PI * 2);
        ctx.lineWidth = 12; ctx.strokeStyle = borderColor || '#ffd700'; ctx.stroke();
        ctx.beginPath(); ctx.arc(128, 128, 122, 0, Math.PI * 2);
        ctx.lineWidth = 5; ctx.strokeStyle = '#ffd700'; ctx.stroke();
      }
    };
    renderFrame(null);
    const tex = new THREE.CanvasTexture(c);
    if (avatarUrl) {
      const img = new Image();
      if (!String(avatarUrl).startsWith('data:')) img.crossOrigin = 'anonymous';
      const applyImg = () => { renderFrame(img); tex.needsUpdate = true; };
      img.onload = applyImg;
      img.src = avatarUrl;
      if (img.complete && (img.naturalWidth > 0 || img.width > 0)) applyImg();
      else if (typeof img.decode === 'function') img.decode().then(applyImg).catch(() => {});
    }
    return tex;
  }

  function syncPlayers(players) {
    players.forEach((pl, idx) => {
      const desiredStyle = pl.pawnStyle || 'classic';
      const desiredAvatar = pl.avatar || GAME_DATA.DEFAULT_AVATARS[idx % 10];
      let obj = playerMeshes[pl.id];
      const needRebuild = Boolean(obj && (
        (obj.userData.pawnStyle && obj.userData.pawnStyle !== desiredStyle) ||
        (obj.userData.avatarUrl && obj.userData.avatarUrl !== desiredAvatar)
      ));
      if (needRebuild) {
        cancelPlayerAnims(pl.id);
        obj.traverse((ch) => {
          if (ch.geometry) { try { ch.geometry.dispose(); } catch (_) {} }
          if (ch.material) {
            const ms = Array.isArray(ch.material) ? ch.material : [ch.material];
            ms.forEach(m => {
              if (!m) return;
              if (m.map) { try { m.map.dispose(); } catch (_) {} }
              try { m.dispose(); } catch (_) {}
            });
          }
        });
        boardGroup.remove(obj);
        delete playerMeshes[pl.id];
        obj = null;
      }
      if (!obj) {
        obj = new THREE.Group();
        const pawnStyle = desiredStyle;
        obj.userData.pawnStyle = pawnStyle;
        obj.userData.avatarUrl = desiredAvatar;
        const pawnColor = new THREE.Color(pl.color);
        const bodyMat = new THREE.MeshStandardMaterial({ color: pawnColor, roughness: 0.34, metalness: 0.18, transparent: true, opacity: 1 });
        const goldMat = new THREE.MeshStandardMaterial({ color: 0xffd700, metalness: 0.78, roughness: 0.20, transparent: true, opacity: 1 });
        const darkTrimMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.35, transparent: true, opacity: 1 });

        const baseRing = new THREE.Mesh(
          new THREE.TorusGeometry(0.44, 0.045, 8, 22),
          new THREE.MeshBasicMaterial({ color: 0xffd700 })
        );
        baseRing.rotation.x = Math.PI / 2;
        baseRing.position.y = 0.05;
        obj.add(baseRing);

        if (pawnStyle === 'cube') {
          const screenTex = makePawnAvatarTexture(desiredAvatar, pl.color || '#ffd700', 'rounded');
          const avFaceMat = new THREE.MeshBasicMaterial({ map: screenTex, transparent: true, opacity: 1 });
          const cubeMats = [avFaceMat, avFaceMat, bodyMat, darkTrimMat, avFaceMat, avFaceMat];
          const cube = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.84, 0.84), cubeMats);
          cube.position.y = 0.50;
          cube.castShadow = true;
          obj.add(cube);

          const topCap = new THREE.Mesh(new THREE.BoxGeometry(0.70, 0.10, 0.70), goldMat);
          topCap.position.y = 0.96; obj.add(topCap);
          [-0.46, 0.46].forEach(ex => {
            const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.10, 12), goldMat);
            ear.rotation.z = Math.PI / 2; ear.position.set(ex, 0.56, 0); obj.add(ear);
          });
          const antStem = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.26, 8), goldMat);
          antStem.position.y = 1.13; obj.add(antStem);
          const antBall = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 10), new THREE.MeshBasicMaterial({ color: 0xfde047 }));
          antBall.position.y = 1.30; obj.add(antBall);
        } else if (pawnStyle === 'human') {
          const circleTex = makePawnAvatarTexture(desiredAvatar, pl.color || '#ffd700', 'circle');
          [-0.14, 0.14].forEach(lx => {
            const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.105, 0.30, 10), darkTrimMat);
            leg.position.set(lx, 0.19, 0); obj.add(leg);
            const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.10, 0.28), goldMat);
            shoe.position.set(lx, 0.07, 0.04); obj.add(shoe);
          });
          const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.27, 0.46, 14), bodyMat);
          torso.position.y = 0.54; torso.castShadow = true; obj.add(torso);
          const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.255, 0.265, 0.08, 14), goldMat);
          belt.position.y = 0.38; obj.add(belt);
          const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.34, 8), bodyMat);
          armL.position.set(-0.29, 0.56, 0); armL.rotation.z = 0.34; obj.add(armL);
          const armR = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.34, 8), bodyMat);
          armR.position.set(0.29, 0.56, 0); armR.rotation.z = -0.34; obj.add(armR);

          const head = new THREE.Mesh(
            new THREE.SphereGeometry(0.28, 16, 16),
            new THREE.MeshStandardMaterial({ color: 0xffe4c4, roughness: 0.48, transparent: true, opacity: 1 })
          );
          head.position.y = 1.04; head.castShadow = true; obj.add(head);
          const miniCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.16, 8), goldMat);
          miniCrown.position.y = 1.38; obj.add(miniCrown);

          const faceSp = new THREE.Sprite(new THREE.SpriteMaterial({ map: circleTex, transparent: true }));
          faceSp.position.set(0, 1.04, 0.35);
          faceSp.scale.set(0.72, 0.72, 1);
          obj.add(faceSp);
          obj.userData.avatarSprite = faceSp;
          obj.userData.faceAnchorY = 1.04;
          obj.userData.faceOffsetR = 0.35;
        } else if (pawnStyle === 'chess') {
          const circleTex = makePawnAvatarTexture(desiredAvatar, pl.color || '#ffd700', 'circle');
          const cBase = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.22, 18), bodyMat);
          cBase.position.y = 0.13; obj.add(cBase);
          const cBody = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.28, 0.70, 16), bodyMat);
          cBody.position.y = 0.58; cBody.castShadow = true; obj.add(cBody);
          const cCollar = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.05, 8, 18), goldMat);
          cCollar.rotation.x = Math.PI / 2; cCollar.position.y = 0.94; obj.add(cCollar);
          const cCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.17, 0.26, 8), goldMat);
          cCrown.position.y = 1.12; obj.add(cCrown);
          const cCross = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xb91c1c, emissiveIntensity: 0.5 }));
          cCross.position.y = 1.34; obj.add(cCross);

          const badge = new THREE.Sprite(new THREE.SpriteMaterial({ map: circleTex, transparent: true }));
          badge.position.set(0, 0.64, 0.34);
          badge.scale.set(0.68, 0.68, 1);
          obj.add(badge);
          obj.userData.avatarSprite = badge;
          obj.userData.faceAnchorY = 0.64;
          obj.userData.faceOffsetR = 0.34;
        } else {
          const circleTex = makePawnAvatarTexture(desiredAvatar, pl.color || '#ffd700', 'circle');
          const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.20, 20), bodyMat);
          base.position.y = 0.10; obj.add(base);
          const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.22, 0.28, 14), bodyMat);
          stem.position.y = 0.34; obj.add(stem);
          const collar = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.04, 8, 18), goldMat);
          collar.rotation.x = Math.PI / 2; collar.position.y = 0.50; obj.add(collar);
          const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: circleTex, transparent: true }));
          sp.position.y = 1.06;
          sp.scale.set(0.96, 0.96, 1);
          obj.add(sp);
          obj.userData.avatarSprite = sp;
        }

        // 緊湊玩家名稱牌（開啟深度測試，遠近層次自然不亂飄！）
        const nameSp = makeTextSprite(pl.name || `玩家${idx + 1}`, '#101b33', '#fff8dc', false);
        nameSp.position.y = 1.82;
        nameSp.scale.set(1.75, 0.44, 1);
        obj.add(nameSp);
        obj.userData.nameSprite = nameSp;

        // 專屬「▼ 你」金色小指標（緊貼自己頭頂不擋螢幕）
        const meArrow = makeTextSprite('▼ 你在這裡', '#1c1204', '#ffd700', false);
        meArrow.position.y = 2.34;
        meArrow.scale.set(1.95, 0.48, 1);
        meArrow.visible = false;
        obj.add(meArrow);
        obj.userData.meArrow = meArrow;

        // 狀態牌（平時隱藏）
        const tag = makeTextSprite('', '#ffffff', '#d63031', false);
        tag.position.y = 2.86;
        tag.scale.set(2.1, 0.5, 1);
        tag.visible = false;
        obj.add(tag);
        obj.userData.statusSprite = tag;

        // 頭頂巨大 3D 柑橘（舉柑橘罰站用）
        const orange = new THREE.Mesh(
          new THREE.SphereGeometry(0.45, 14, 14),
          new THREE.MeshStandardMaterial({ color: 0xff8c00 })
        );
        orange.position.y = 1.9;
        orange.visible = false;
        obj.add(orange);
        obj.userData.orangeMesh = orange;

        // 手抱真實獨立建模 3D 綠色垃圾桶
        const bin = createTrashCanModel();
        bin.position.set(0.62, 0.25, 0.32);
        bin.scale.setScalar(1.05);
        bin.visible = false;
        obj.add(bin);
        obj.userData.binMesh = bin;

        // 👼 v15.0.0 永久天使陣營 3D 白金聖環 ＋ Lv.3 覺醒迷你發光雙翼！
        const angelAuraGrp = new THREE.Group();
        const aBaseRing = new THREE.Mesh(
          new THREE.TorusGeometry(0.62, 0.042, 8, 26),
          new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.92 })
        );
        aBaseRing.rotation.x = Math.PI / 2; aBaseRing.position.y = 0.08;
        angelAuraGrp.add(aBaseRing);
        const aMiniWings = new THREE.Group();
        [-0.46, 0.46].forEach(wx => {
          const mw = new THREE.Mesh(
            new THREE.BoxGeometry(0.46, 0.24, 0.06),
            new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.92 })
          );
          mw.position.set(wx, 0.78, -0.26);
          mw.rotation.z = wx < 0 ? 0.35 : -0.35;
          aMiniWings.add(mw);
        });
        aMiniWings.visible = false;
        angelAuraGrp.add(aMiniWings);
        angelAuraGrp.visible = false;
        obj.add(angelAuraGrp);
        obj.userData.angelAuraGrp = angelAuraGrp;
        obj.userData.angelMiniWings = aMiniWings;
        obj.userData.angelBaseRing = aBaseRing;

        // 😈 v15.0.0 永久惡魔陣營 3D 赤紅魔陣 ＋ Lv.3 覺醒迷你暗紅雙角！
        const demonAuraGrp = new THREE.Group();
        const dBaseRing = new THREE.Mesh(
          new THREE.TorusGeometry(0.62, 0.045, 8, 22),
          new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.92 })
        );
        dBaseRing.rotation.x = Math.PI / 2; dBaseRing.position.y = 0.08;
        demonAuraGrp.add(dBaseRing);
        const dMiniHorns = new THREE.Group();
        [-0.22, 0.22].forEach(hx => {
          const mh = new THREE.Mesh(
            new THREE.ConeGeometry(0.085, 0.34, 6),
            new THREE.MeshBasicMaterial({ color: 0xff3b30, transparent: true, opacity: 0.95 })
          );
          mh.position.set(hx, 1.54, 0);
          mh.rotation.z = hx < 0 ? 0.36 : -0.36;
          dMiniHorns.add(mh);
        });
        dMiniHorns.visible = false;
        demonAuraGrp.add(dMiniHorns);
        demonAuraGrp.visible = false;
        obj.add(demonAuraGrp);
        obj.userData.demonAuraGrp = demonAuraGrp;
        obj.userData.demonMiniHorns = dMiniHorns;
        obj.userData.demonBaseRing = dBaseRing;

        boardGroup.add(obj);
        playerMeshes[pl.id] = obj;
      }

      if (!obj.userData.isAnimating) obj.visible = !pl.bankrupt;
      if (obj.userData.meArrow) {
        obj.userData.meArrow.visible = (pl.id === viewerPlayerId && !pl.bankrupt);
      }

      // 更新狀態標籤與 3D 配件
      const statusSprite = obj.userData.statusSprite;
      let statusText = '';
      if (pl._arenaStand) statusText = '⚔️ 競技場決鬥對峙中';
      else if (pl.officeTurns > 0) statusText = '🏫 教務處關禁閉中';
      else if (pl.companyTurns > 0) statusText = '🏢 公司加班休息中';
      else if (pl.inJail > 0) statusText = '⛓️ 小黑屋面壁中';
      else if (pl.hugTreeTurns > 0) statusText = '🌳 抱樹冷靜中';
      else if (pl.orangeTurns > 0) statusText = '🍊 舉柑橘罰站中';
      else if ((pl.legFractureTurns || 0) > 0) statusText = '🤕 腿部骨折中';
      else if ((pl.internalInjuryTurns || 0) > 0) statusText = '🩹 內傷虛弱中';
      else if ((pl.wristSprainTurns || 0) > 0) statusText = '🖐️ 手腕挫傷中';
      else if (pl.noPantsTurns > 0) statusText = '🩲 沒穿褲子';
      else if (pl.trashShieldTurns > 0) statusText = `🗑️ 垃圾桶×${pl.trashShieldTurns}次`;
      else if (pl.chaliShieldTurns > 0) statusText = `🛡️ 茶哩盾×${pl.chaliShieldTurns}次`;

      if (statusText) {
        if (obj.userData._lastStatusText !== statusText) {
          obj.userData._lastStatusText = statusText;
          const oldMap = statusSprite.material.map;
          const spNew = makeTextSprite(statusText, '#fff', '#d63031');
          statusSprite.material.map = spNew.material.map;
          statusSprite.material.needsUpdate = true;
          if (oldMap) oldMap.dispose();
          if (spNew.material) spNew.material.dispose();
        }
        statusSprite.visible = true;
      } else {
        obj.userData._lastStatusText = '';
        statusSprite.visible = false;
      }

      obj.userData.orangeMesh.visible = pl.orangeTurns > 0;
      obj.userData.binMesh.visible = pl.runningTrashCan || pl.trashShieldTurns > 0;
      if (obj.userData.angelAuraGrp) {
        const isAng = (pl.faction === 'angel' && (pl.factionLevel || 0) > 0 && !pl.bankrupt);
        obj.userData.angelAuraGrp.visible = isAng;
        if (obj.userData.angelMiniWings) obj.userData.angelMiniWings.visible = isAng && (pl.factionLevel || 0) >= 3;
      }
      if (obj.userData.demonAuraGrp) {
        const isDem = (pl.faction === 'demon' && (pl.factionLevel || 0) > 0 && !pl.bankrupt);
        obj.userData.demonAuraGrp.visible = isDem;
        if (obj.userData.demonMiniHorns) obj.userData.demonMiniHorns.visible = isDem && (pl.factionLevel || 0) >= 3;
      }

      // 位置：關小黑屋時真的站在 3D 小黑屋鐵欄杆裡面！抱樹/舉柑橘時站在發財樹旁
      if (!obj.userData.isAnimating && pl._arenaStand) {
        const ap = getArenaCenterStandPos(pl._arenaStand);
        obj.position.set(ap.x, ap.y, ap.z);
        obj.rotation.y = pl._arenaStand === 'west' ? Math.PI / 2 : (pl._arenaStand === 'east' ? -Math.PI / 2 : 0);
      } else if (!obj.userData.isAnimating && pl.officeTurns > 0) {
        const op = getOfficePos();
        const offX = ((idx % 3) - 1) * 0.75;
        obj.position.set(op.x + offX, 0.35, op.z + 1.8);
      } else if (!obj.userData.isAnimating && pl.companyTurns > 0) {
        const cop = getCompanyPos();
        const offX = ((idx % 3) - 1) * 0.65;
        obj.position.set(cop.x + offX, 0.35, cop.z);
      } else if (!obj.userData.isAnimating && pl.inJail > 0) {
        const cp = getJailCellPos();
        const offX = ((idx % 3) - 1) * 0.55;
        obj.position.set(cp.x + offX, 0.32, cp.z);
      } else if (!obj.userData.isAnimating && (pl.hugTreeTurns > 0 || pl.orangeTurns > 0)) {
        const ang = (idx / Math.max(1, players.length)) * Math.PI * 2;
        obj.position.set(Math.cos(ang) * 4.68, 0.24, Math.sin(ang) * 4.68);
      } else if (!obj.userData.isAnimating) {
        const p = getTileCoords(pl.pos);
        const baseY = (mapTiles[pl.pos] && mapTiles[pl.pos].isBranch) ? 0.42 : 0.16;
        // 統計目前真正站在同一格的存活自由玩家，自動排成整齊 2x2 方陣或環形，絕不疊成一坨！
        const sameTile = players.filter(o =>
          !o.bankrupt && !o._arenaStand && !(o.officeTurns > 0) && !(o.companyTurns > 0) && !(o.inJail > 0) && !(o.hugTreeTurns > 0) && !(o.orangeTurns > 0) && o.pos === pl.pos
        );
        const slot = sameTile.findIndex(o => o.id === pl.id);
        const count = sameTile.length;
        let ox = 0, oz = 0;
        if (count === 2) {
          ox = slot === 0 ? -0.68 : 0.68;
          oz = 0;
        } else if (count === 3 || count === 4) {
          const grid4 = [[-0.68, -0.62], [0.68, -0.62], [-0.68, 0.62], [0.68, 0.62]];
          [ox, oz] = grid4[slot % 4];
        } else if (count > 4) {
          const ang = (slot / count) * Math.PI * 2;
          ox = Math.cos(ang) * 0.92;
          oz = Math.sin(ang) * 0.92;
        }
        obj.position.set(p.x + ox, baseY, p.z + oz);
      }
    });
  }


  // 依指定格號路徑逐格跳躍（支援岔路捷徑）
  function animatePlayerPath(playerId, pathIds) {
    return new Promise((resolve) => {
      const obj = playerMeshes[playerId];
      if (!obj || !Array.isArray(pathIds) || pathIds.length === 0) { resolve(); return; }
      cancelPlayerAnims(playerId);
      obj.userData.isAnimating = true;
      let i = 0;
      function nextHop() {
        if (i >= pathIds.length) {
          obj.userData.isAnimating = false;
          resolve();
          return;
        }
        const tid = pathIds[i];
        const start = obj.position.clone();
        const end = getTileCoords(tid);
        end.y = (mapTiles[tid] && mapTiles[tid].isBranch) ? 0.44 : 0.16;
        highlightTile(tid);
        if (shouldAutoFollow()) targetGoal.set(end.x * 0.35, 0, end.z * 0.35);
        SFX.step();

        runningAnimations.push({
          t: 0, dur: 0.48 * animSpeedMul,
          update(k) {
            const smooth = k * k * (3 - 2 * k);
            obj.position.lerpVectors(start, end, smooth);
            obj.position.y = end.y + Math.sin(smooth * Math.PI) * 1.18;
            // 蓄力擠壓與空中拉伸（Squash & Stretch）
            let sx = 1, sy = 1;
            if (k < 0.18) {
              const p = Math.sin((k / 0.18) * Math.PI);
              sx = 1 + p * 0.16; sy = 1 - p * 0.18;
            } else if (k > 0.82) {
              const p = Math.sin(((k - 0.82) / 0.18) * Math.PI);
              sx = 1 + p * 0.18; sy = 1 - p * 0.20;
            } else {
              const air = Math.sin(((k - 0.18) / 0.64) * Math.PI);
              sx = 1 - air * 0.10; sy = 1 + air * 0.16;
            }
            obj.scale.set(sx, sy, sx);
          },
          done() {
            obj.position.copy(end);
            obj.scale.set(1, 1, 1);
            spawnLandingDust(end.x, end.y, end.z);
            if (!powerSave) spawnParticles(new THREE.Vector3(end.x, end.y + 0.15, end.z), 0xfef3c7, 5);
            i++;
            nextHop();
          }
        });
      }
      nextHop();
    });
  }

  // ✨ v10.0.0 棋子落地微塵氣浪特效（輕量不吃效能！）
  function spawnLandingDust(x, y, z) {
    if (!fxGroup) return;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.18, 0.36, 16),
      new THREE.MeshBasicMaterial({ color: 0xfffbeb, side: THREE.DoubleSide, transparent: true, opacity: 0.72 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, Math.max(0.20, y + 0.04), z);
    fxGroup.add(ring);
    runningAnimations.push({
      t: 0, dur: 0.32 * animSpeedMul,
      update(k) {
        const s = 1 + k * 2.1;
        ring.scale.set(s, s, 1);
        ring.material.opacity = 0.72 * (1 - k);
      },
      done() {
        fxGroup.remove(ring);
        ring.geometry.dispose();
        ring.material.dispose();
      }
    });
  }

  // 逐格跳躍移動動畫
  function animatePlayerMove(playerId, fromPos, toPos, totalTiles, stepDir = 1) {
    return new Promise((resolve) => {
      const obj = playerMeshes[playerId];
      if (!obj) { resolve(); return; }
      obj.userData.isAnimating = true;
      let cur = fromPos;
      const steps = [];
      let guard = 0;
      while (cur !== toPos && guard < totalTiles + 2) {
        cur = (cur + stepDir + totalTiles) % totalTiles;
        steps.push(cur);
        guard++;
      }
      if (steps.length === 0) { obj.userData.isAnimating = false; resolve(); return; }

      let i = 0;
      function nextHop() {
        if (i >= steps.length) {
          obj.userData.isAnimating = false;
          resolve();
          return;
        }
        const start = obj.position.clone();
        const end = getTileCoords(steps[i]);
        end.y = 0.16;
        highlightTile(steps[i]);
        if (shouldAutoFollow()) targetGoal.set(end.x * 0.35, 0, end.z * 0.35);
        SFX.step();

        runningAnimations.push({
          t: 0, dur: 0.46 * animSpeedMul,
          update(k) {
            const smooth = k * k * (3 - 2 * k);
            obj.position.lerpVectors(start, end, smooth);
            obj.position.y = 0.16 + Math.sin(smooth * Math.PI) * 1.16;
            let sx = 1, sy = 1;
            if (k < 0.18) {
              const p = Math.sin((k / 0.18) * Math.PI);
              sx = 1 + p * 0.22; sy = 1 - p * 0.22;
            } else if (k < 0.82) {
              const p = Math.sin(((k - 0.18) / 0.64) * Math.PI);
              sx = 1 - p * 0.12; sy = 1 + p * 0.18;
            } else {
              const p = Math.sin(((k - 0.82) / 0.18) * Math.PI);
              sx = 1 + p * 0.24; sy = 1 - p * 0.24;
            }
            obj.scale.set(sx, sy, sx);
          },
          done() {
            obj.position.copy(end);
            obj.scale.set(1, 1, 1);
            spawnLandingDust(end.x, end.y, end.z);
            i++;
            nextHop();
          }
        });
      }
      nextHop();
    });
  }


  // ✨ v11.1.1 調整 3D 棋子（含頭像精靈圖與標籤）整體透明度（強制觸發 Three.js 著色器更新，確保模型真正淡出淡入！）
  // ✨ v14.5.0 消除 WebGL 傳送閃爍：棋子材質已預啟 transparent=true，傳送僅平滑調變 opacity 不再觸發著色器重編譯！
  function setPawnOpacity(obj, alpha) {
    if (!obj) return;
    const clamped = Math.max(0, Math.min(1, alpha));
    obj.traverse((child) => {
      if (!child.material) return;
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      mats.forEach((m) => {
        if (m.userData._origOpacity === undefined) {
          m.userData._origOpacity = (typeof m.opacity === 'number') ? m.opacity : 1;
          m.userData._origDepthWrite = (m.depthWrite !== undefined) ? m.depthWrite : true;
        }
        if (!m.transparent && clamped < 0.999) {
          m.transparent = true;
          m.needsUpdate = true;
        }
        if (clamped >= 0.999) {
          m.opacity = m.userData._origOpacity;
          m.depthWrite = m.userData._origDepthWrite;
        } else {
          m.opacity = m.userData._origOpacity * clamped;
          m.depthWrite = clamped >= 0.85 ? m.userData._origDepthWrite : false;
        }
      });
    });
  }

  // 🛡️ v14.5.0 單一角色動畫排他鎖：啟動新傳送／互換／進獄前先清掉同角色的殘留舊動畫與靈球，杜絕雙動畫互搶座標閃爍！
  function cancelPlayerAnims(playerId) {
    for (let i = runningAnimations.length - 1; i >= 0; i--) {
      const a = runningAnimations[i];
      if (a && (a.playerId === playerId || (Array.isArray(a.playerIds) && a.playerIds.includes(playerId)))) {
        runningAnimations.splice(i, 1);
        try { if (typeof a.abort === 'function') a.abort(); } catch (_) {}
      }
    }
  }

  // 🛡️ v15.9.9 強制中止所有進行中的 3D 動畫（供強制喚醒與返回大廳即時清場，杜絕舊動畫回搶角色座標！）
  function cancelAllAnimations() {
    while (runningAnimations.length > 0) {
      const a = runningAnimations.pop();
      try { if (a && typeof a.abort === 'function') a.abort(); } catch (_) {}
    }
    active2DFxCount = 0;
  }

  function spawnTeleportRing(x, y, z, colorHex = 0x38bdf8, rising = true) {
    if (!fxGroup) return;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.32, 0.68, 28),
      new THREE.MeshBasicMaterial({ color: colorHex, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, Math.max(0.24, y + 0.08), z);
    fxGroup.add(ring);
    runningAnimations.push({
      t: 0, dur: 0.68 * animSpeedMul,
      update(k) {
        const s = rising ? (1 + k * 2.4) : (2.8 - k * 1.9);
        ring.scale.set(s, s, 1);
        ring.position.y = Math.max(0.24, y + 0.08) + (rising ? k * 1.8 : (1 - k) * 1.6);
        ring.material.opacity = 0.9 * (1 - k);
      },
      done() {
        fxGroup.remove(ring);
        ring.geometry.dispose();
        ring.material.dispose();
      }
    });
  }

  // 🌀 v11.1.1 中速度三階段 3D 傳送動畫：原地螺旋升空淡化 → 高空流光靈球滑行運鏡 → 目標格降下顯形（絕不瞬移閃現！）
  function animatePlayerTeleport(playerId, fromTileId, toTileId, opts = {}) {
    return new Promise((resolve) => {
      const obj = playerMeshes[playerId];
      if (!obj) { resolve(); return; }
      cancelPlayerAnims(playerId);
      const fromC = fromTileId != null ? getTileCoords(fromTileId) : null;
      const fromCenter = fromC
        ? new THREE.Vector3(fromC.x, (mapTiles[fromTileId] && mapTiles[fromTileId].isBranch) ? 0.42 : 0.16, fromC.z)
        : obj.position.clone();
      const nearStart = Math.hypot(obj.position.x - fromCenter.x, obj.position.z - fromCenter.z) <= 2.25;
      const start = nearStart ? new THREE.Vector3(obj.position.x, fromCenter.y, obj.position.z) : fromCenter;
      const endC = getTileCoords(toTileId);
      if (!endC) { resolve(); return; }
      const endY = (mapTiles[toTileId] && mapTiles[toTileId].isBranch) ? 0.42 : 0.16;
      const end = new THREE.Vector3(endC.x, endY, endC.z);
      const colorHex = opts.colorHex || 0x38bdf8;
      // 中速度節奏：正常 1.65s（升空淡出 0.56s → 高空流光平移 0.53s → 降落漸顯 0.56s），2x 機器人下仍保留 0.78s 清晰過場
      const dur = (opts.fast ? 0.78 : 1.65) * animSpeedMul;

      obj.userData.isAnimating = true;
      obj.visible = true;
      obj.position.copy(start);
      setPawnOpacity(obj, 1);
      spawnTeleportRing(start.x, start.y, start.z, colorHex, true);
      if (!powerSave) spawnParticles(new THREE.Vector3(start.x, start.y + 0.5, start.z), colorHex, 12);

      // 建立高空流光靈球（在角色升空淡化後於高空弧線滑行至目標格上方，讓玩家視覺清楚追蹤去向！）
      let soulOrb = null;
      if (fxGroup) {
        soulOrb = new THREE.Group();
        const core = new THREE.Mesh(
          new THREE.SphereGeometry(0.42, 14, 14),
          new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 })
        );
        const halo = new THREE.Mesh(
          new THREE.SphereGeometry(0.76, 14, 14),
          new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0 })
        );
        soulOrb.add(core);
        soulOrb.add(halo);
        soulOrb.userData = { coreMat: core.material, haloMat: halo.material };
        soulOrb.position.set(start.x, start.y + 4.8, start.z);
        fxGroup.add(soulOrb);
      }

      // 取消強制拉近 camGoals，改由平滑平移 targetGoal 跟隨角色弧線（不拉近不拉遠、不閃跳！）
      camGoals = null;
      const prevFollow = followingPlayerId;
      const tempFollow = shouldAutoFollow() || Boolean(opts.followCamera);
      if (tempFollow) {
        followingPlayerId = playerId;
        userCameraHoldUntil = Date.now() + Math.round(dur * 1000) + 1200;
      }

      let arrivalFxPlayed = false;
      let resolved = false;
      const safeResolve = () => { if (!resolved) { resolved = true; resolve(); } };
      runningAnimations.push({
        t: 0, dur, playerId,
        abort() {
          if (soulOrb && fxGroup) {
            fxGroup.remove(soulOrb);
            soulOrb.children.forEach(c => { try { c.geometry.dispose(); c.material.dispose(); } catch (_) {} });
            soulOrb = null;
          }
          obj.visible = true;
          obj.rotation.y = 0;
          obj.scale.set(1, 1, 1);
          setPawnOpacity(obj, 1);
          obj.userData.isAnimating = false;
          if (tempFollow) followingPlayerId = prevFollow;
          safeResolve();
        },
        update(k) {
          if (k < 0.34) {
            // 第一階段（0%–34%）：原地螺旋升空並平滑淡出（1.0 -> 0.0）
            const p = k / 0.34;
            const ease = p * p * (3 - 2 * p);
            obj.visible = true;
            obj.position.set(start.x, start.y + ease * 4.8, start.z);
            obj.rotation.y = ease * Math.PI * 2.5;
            obj.scale.set(1 - ease * 0.16, 1 + ease * 0.24, 1 - ease * 0.16);
            setPawnOpacity(obj, 1 - ease);
            if (soulOrb) {
              soulOrb.position.set(start.x, start.y + ease * 4.8, start.z);
              soulOrb.userData.coreMat.opacity = ease * 0.95;
              soulOrb.userData.haloMat.opacity = ease * 0.55;
            }
          } else if (k < 0.66) {
            // 第二階段（34%–66%）：角色已完全淡出隱形，高空流光靈球沿平滑弧線滑向目標格上方
            const p = (k - 0.34) / 0.32;
            const ease = p * p * (3 - 2 * p);
            const skyY = Math.max(start.y, end.y) + 4.8 + Math.sin(ease * Math.PI) * 1.4;
            const curX = start.x + (end.x - start.x) * ease;
            const curZ = start.z + (end.z - start.z) * ease;
            obj.position.set(curX, skyY, curZ);
            setPawnOpacity(obj, 0);
            obj.visible = false;
            if (soulOrb) {
              soulOrb.position.set(curX, skyY, curZ);
              soulOrb.userData.coreMat.opacity = 0.95;
              soulOrb.userData.haloMat.opacity = 0.55 + Math.sin(ease * Math.PI) * 0.25;
              soulOrb.scale.setScalar(1 + Math.sin(ease * Math.PI) * 0.35);
            }
            if (!arrivalFxPlayed && p >= 0.55) {
              arrivalFxPlayed = true;
              highlightTile(toTileId);
              spawnTeleportRing(end.x, end.y, end.z, colorHex, false);
            }
          } else {
            // 第三階段（66%–100%）：流光靈球消散，角色於目標格上方螺旋降落並平滑漸顯（0.0 -> 1.0）
            const p = (k - 0.66) / 0.34;
            const ease = 1 - Math.pow(1 - p, 2.2);
            obj.visible = true;
            obj.position.set(end.x, end.y + (1 - ease) * 4.8, end.z);
            obj.rotation.y = (1 - ease) * Math.PI * 2.5;
            obj.scale.set(0.84 + ease * 0.16, 1.24 - ease * 0.24, 0.84 + ease * 0.16);
            setPawnOpacity(obj, ease);
            if (soulOrb) {
              soulOrb.position.set(end.x, end.y + (1 - ease) * 4.8, end.z);
              soulOrb.userData.coreMat.opacity = (1 - ease) * 0.95;
              soulOrb.userData.haloMat.opacity = (1 - ease) * 0.55;
            }
          }
        },
        done() {
          if (soulOrb && fxGroup) {
            fxGroup.remove(soulOrb);
            soulOrb.children.forEach(c => { c.geometry.dispose(); c.material.dispose(); });
          }
          obj.visible = true;
          obj.position.copy(end);
          obj.rotation.y = 0;
          obj.scale.set(1, 1, 1);
          setPawnOpacity(obj, 1);
          obj.userData.isAnimating = false;
          if (tempFollow) followingPlayerId = prevFollow;
          spawnLandingDust(end.x, end.y, end.z);
          if (!powerSave) spawnParticles(new THREE.Vector3(end.x, end.y + 0.35, end.z), colorHex, 12);
          safeResolve();
        }
      });
    });
  }

  // 🔄 v11.1.1 雙人位置互換同步傳送動畫（兩人同時升空淡化 → 高空交錯 → 降下顯形）
  function animatePlayerSwap(p1Id, from1, to1, p2Id, from2, to2, opts = {}) {
    return Promise.all([
      animatePlayerTeleport(p1Id, from1, to1, { colorHex: opts.colorHex || 0xa855f7, fast: opts.fast, followCamera: true }),
      animatePlayerTeleport(p2Id, from2, to2, { colorHex: opts.colorHex || 0xa855f7, fast: opts.fast, followCamera: false })
    ]);
  }

  // 真正飛進 3D 小黑屋鐵欄杆裡的柔和升空淡化→降落顯形動畫（移除全螢幕刺眼閃屏）
  function animateEnterJail(playerId) {
    return new Promise((resolve) => {
      const obj = playerMeshes[playerId];
      if (!obj) { resolve(); return; }
      cancelPlayerAnims(playerId);
      obj.userData.isAnimating = true;
      obj.visible = true;
      const start = obj.position.clone();
      const end = getJailCellPos();
      const dur = 1.45 * animSpeedMul;
      spawnTeleportRing(start.x, start.y, start.z, 0xe74c3c, true);
      if (shouldAutoFollow()) targetGoal.set(end.x * 0.45, 0, end.z * 0.45);
      runningAnimations.push({
        t: 0, dur,
        update(k) {
          if (k < 0.35) {
            const p = k / 0.35;
            obj.visible = true;
            obj.position.set(start.x, start.y + p * 4.6, start.z);
            obj.rotation.y = p * Math.PI * 2;
            setPawnOpacity(obj, 1 - p);
          } else if (k < 0.65) {
            const p = (k - 0.35) / 0.30;
            obj.position.set(start.x + (end.x - start.x) * p, 4.9, start.z + (end.z - start.z) * p);
            setPawnOpacity(obj, 0);
            obj.visible = false;
          } else {
            const p = (k - 0.65) / 0.35;
            const ease = 1 - Math.pow(1 - p, 2);
            obj.visible = true;
            obj.position.set(end.x, 0.32 + (1 - ease) * 4.6, end.z);
            obj.rotation.y = (1 - ease) * Math.PI * 2;
            setPawnOpacity(obj, ease);
          }
        },
        done() {
          obj.visible = true;
          obj.visible = true;
          obj.position.copy(end);
          obj.rotation.y = 0;
          setPawnOpacity(obj, 1);
          obj.userData.isAnimating = false;
          const jIdx = mapTiles.findIndex(t => t.type === 'jail');
          playShockwave(jIdx >= 0 ? jIdx : 8, 0xe74c3c);
          resolve();
        }
      });
    });
  }

  // 3D 實體牌庫抽卡 → 空中翻牌揭曉 → 塞回牌庫中 → 打亂洗牌 完整四階段動畫
  // v8.2.1：完整保留螢幕 2D 翻牌揭曉動畫，移除棋盤中央 3D 卡庫飛牌與洗牌運算
  function playDrawCardAnim(kind, iconHtml, title) {
    return new Promise((resolve) => {
      const layer = document.getElementById('fx-layer');
      const durHold = Math.round(1750 * animSpeedMul);
      if (SFX.shuffle) SFX.shuffle();
      let wrap = null;
      if (layer) {
        const sub = kind === 'item' ? '🎁 獲得專屬道具！' : '🎴 觸發命運事件！';
        const bg = kind === 'item'
          ? 'linear-gradient(145deg, #38bdf8, #1d4ed8)'
          : 'linear-gradient(145deg, #fbbf24, #b45309)';
        wrap = document.createElement('div');
        wrap.className = 'draw-stage';
        wrap.innerHTML = `
          <div class="draw-card-3d" style="background:${bg};">
            <div class="draw-card-icon">${iconHtml}</div>
            <div class="draw-card-title">${title}</div>
          </div>
          <div class="draw-card-sub">${sub}</div>
        `;
        layer.appendChild(wrap);
      }
      setTimeout(() => {
        if (wrap) wrap.remove();
        resolve();
      }, durHold);
    });
  }
  function animateEnterOffice(playerId) {
    return new Promise((resolve) => {
      const obj = playerMeshes[playerId];
      if (!obj) { resolve(); return; }
      obj.userData.isAnimating = true;
      obj.visible = true;
      const start = obj.position.clone();
      const end = getOfficePos();
      end.y = 0.35;
      end.z += 1.8;
      const dur = 1.2 * animSpeedMul;
      spawnTeleportRing(start.x, start.y, start.z, 0xf97316, true);
      if (shouldAutoFollow()) targetGoal.set(end.x * 0.5, 0.5, end.z * 0.5);
      runningAnimations.push({
        t: 0, dur,
        update(k) {
          if (k < 0.35) {
            const p = k / 0.35;
            obj.visible = true;
            obj.position.set(start.x, start.y + p * 4.6, start.z);
            obj.rotation.y = p * Math.PI * 2;
            setPawnOpacity(obj, 1 - p);
          } else if (k < 0.65) {
            const p = (k - 0.35) / 0.30;
            obj.position.set(start.x + (end.x - start.x) * p, 4.9, start.z + (end.z - start.z) * p);
            setPawnOpacity(obj, 0);
            obj.visible = false;
          } else {
            const p = (k - 0.65) / 0.35;
            const ease = 1 - Math.pow(1 - p, 2);
            obj.visible = true;
            obj.position.set(end.x, 0.35 + (1 - ease) * 4.6, end.z);
            obj.rotation.y = (1 - ease) * Math.PI * 2;
            setPawnOpacity(obj, ease);
          }
        },
        done() {
          obj.visible = true;
          obj.position.copy(end);
          obj.rotation.y = 0;
          setPawnOpacity(obj, 1);
          obj.userData.isAnimating = false;
          resolve();
        }
      });
    });
  }

  // 優化版「抱真實 3D 垃圾桶繞主圈狂奔一圈」動畫（鏡頭全程跟隨，清楚看見狂奔整圈！）
  // 🏢 v12.3.0 飛進 3D 血汗公司大樓強制加班動畫（柔和升空淡化 → 降落顯形，不進小黑屋！）
  function animateEnterCompany(playerId) {
    return new Promise((resolve) => {
      const obj = playerMeshes[playerId];
      if (!obj) { resolve(); return; }
      obj.userData.isAnimating = true;
      obj.visible = true;
      const start = obj.position.clone();
      const end = getCompanyPos();
      const dur = 1.2 * animSpeedMul;
      spawnTeleportRing(start.x, start.y, start.z, 0x3b82f6, true);
      if (shouldAutoFollow()) targetGoal.set(end.x * 0.5, 0.5, end.z * 0.5);
      runningAnimations.push({
        t: 0, dur,
        update(k) {
          if (k < 0.35) {
            const p = k / 0.35;
            obj.visible = true;
            obj.position.set(start.x, start.y + p * 4.6, start.z);
            obj.rotation.y = p * Math.PI * 2;
            setPawnOpacity(obj, 1 - p);
          } else if (k < 0.65) {
            const p = (k - 0.35) / 0.30;
            obj.position.set(start.x + (end.x - start.x) * p, 4.9, start.z + (end.z - start.z) * p);
            setPawnOpacity(obj, 0);
            obj.visible = false;
          } else {
            const p = (k - 0.65) / 0.35;
            const ease = 1 - Math.pow(1 - p, 2);
            obj.visible = true;
            obj.position.set(end.x, 0.35 + (1 - ease) * 4.6, end.z);
            obj.rotation.y = (1 - ease) * Math.PI * 2;
            setPawnOpacity(obj, ease);
          }
        },
        done() {
          obj.visible = true;
          obj.position.copy(end);
          obj.rotation.y = 0;
          setPawnOpacity(obj, 1);
          obj.userData.isAnimating = false;
          const otIdx = mapTiles.findIndex(t => t.type === 'gotojail');
          if (otIdx >= 0) playShockwave(otIdx, 0x3b82f6);
          resolve();
        }
      });
    });
  }

  // ⚔️ v12.6.0 羅馬決鬥競技場中央建築旁站位座標（west=發起者｜east=被決鬥者面對面｜ring_i=全場大混戰）
  function getArenaCenterStandPos(side = 'west') {
    const cx = arenaCenterPos ? arenaCenterPos.x : 28;
    const cz = arenaCenterPos ? arenaCenterPos.z : 28;
    if (side === 'west') return new THREE.Vector3(cx - 5.3, 0.35, cz);
    if (side === 'east') return new THREE.Vector3(cx + 5.3, 0.35, cz);
    if (typeof side === 'string' && side.startsWith('ring_')) {
      const parts = side.split('_');
      const idx = parseInt(parts[1], 10) || 0;
      const tot = Math.max(2, parseInt(parts[2], 10) || 4);
      const ang = (idx / tot) * Math.PI * 2;
      return new THREE.Vector3(cx + Math.cos(ang) * 5.6, 0.35, cz + Math.sin(ang) * 5.6);
    }
    return new THREE.Vector3(cx, 0.35, cz + 5.3);
  }

  // ⚔️ v12.6.0 傳送至競技場島中央建築旁並面對面對峙（三階段柔和淡出→流光滑行→降落顯形）
  function animateArenaStand(playerId, side = 'west', focusCam = true) {
    return new Promise((resolve) => {
      const obj = playerMeshes[playerId];
      if (!obj) { resolve(); return; }
      obj.userData.isAnimating = true;
      obj.visible = true;
      const start = obj.position.clone();
      const end = getArenaCenterStandPos(side);
      const dur = 1.25 * animSpeedMul;
      const colHex = side === 'west' ? 0xf97316 : 0xef4444;
      spawnTeleportRing(start.x, start.y, start.z, colHex, true);
      if (focusCam) {
        followingPlayerId = null;
        userCameraHoldUntil = Date.now() + 5000;
        targetGoal.set(arenaCenterPos.x, 1.4, arenaCenterPos.z);
        camGoals = { azimuth: camAzimuth, polar: 0.72, dist: 23 };
      }
      runningAnimations.push({
        t: 0, dur,
        update(k) {
          if (k < 0.32) {
            const p = k / 0.32;
            obj.visible = true;
            obj.position.set(start.x, start.y + p * 5.0, start.z);
            obj.rotation.y = p * Math.PI * 2;
            setPawnOpacity(obj, 1 - p);
          } else if (k < 0.68) {
            const p = (k - 0.32) / 0.36;
            const ease = p * p * (3 - 2 * p);
            obj.position.set(start.x + (end.x - start.x) * ease, 5.2, start.z + (end.z - start.z) * ease);
            setPawnOpacity(obj, 0);
            obj.visible = false;
          } else {
            const p = (k - 0.68) / 0.32;
            const ease = 1 - Math.pow(1 - p, 2);
            obj.visible = true;
            obj.position.set(end.x, end.y + (1 - ease) * 4.8, end.z);
            obj.rotation.y = (1 - ease) * Math.PI * 2;
            setPawnOpacity(obj, ease);
          }
        },
        done() {
          obj.visible = true;
          obj.position.copy(end);
          obj.rotation.y = side === 'west' ? Math.PI / 2 : (side === 'east' ? -Math.PI / 2 : 0);
          setPawnOpacity(obj, 1);
          obj.userData.isAnimating = false;
          spawnTeleportRing(end.x, end.y, end.z, colHex, false);
          if (!powerSave) spawnParticles(new THREE.Vector3(end.x, end.y + 1.0, end.z), colHex, 14);
          resolve();
        }
      });
    });
  }

  // 💥 v12.6.0 羅馬競技場中央 3D 武器交鋒衝撞演出（雙方衝鋒對撞→火花爆裂→勝者耀金躍起／敗者重創擊退！）
  function playArenaClash(challengerId, defenderId, winnerId = null) {
    return new Promise((resolve) => {
      const cObj = playerMeshes[challengerId];
      const dObj = playerMeshes[defenderId];
      if (!cObj || !dObj) { resolve(); return; }
      cObj.userData.isAnimating = true;
      dObj.userData.isAnimating = true;
      const wPos = getArenaCenterStandPos('west');
      const ePos = getArenaCenterStandPos('east');
      const cx = arenaCenterPos.x, cz = arenaCenterPos.z;
      const cMid = new THREE.Vector3(cx - 1.35, 0.85, cz);
      const dMid = new THREE.Vector3(cx + 1.35, 0.85, cz);
      const dur = 1.25 * animSpeedMul;
      let clashed = false;

      targetGoal.set(cx, 1.4, cz);
      runningAnimations.push({
        t: 0, dur,
        update(k) {
          if (k < 0.42) {
            const p = k / 0.42;
            const ease = p * p;
            cObj.position.lerpVectors(wPos, cMid, ease);
            dObj.position.lerpVectors(ePos, dMid, ease);
            cObj.position.y = 0.35 + Math.sin(p * Math.PI) * 1.4;
            dObj.position.y = 0.35 + Math.sin(p * Math.PI) * 1.4;
          } else {
            if (!clashed) {
              clashed = true;
              shakeCamera(0.85, 0.38);
              spawnTeleportRing(cx, 0.4, cz, 0xfacc15, true);
              if (!powerSave) {
                spawnParticles(new THREE.Vector3(cx, 1.8, cz), 0xf97316, 22);
                spawnParticles(new THREE.Vector3(cx, 2.0, cz), 0xfacc15, 16);
              }
              if (SFX.alert) SFX.alert();
            }
            const p = (k - 0.42) / 0.58;
            const ease = 1 - Math.pow(1 - p, 2);
            const cEnd = winnerId === defenderId ? new THREE.Vector3(cx - 7.1, 0.35, cz) : wPos;
            const dEnd = winnerId === challengerId ? new THREE.Vector3(cx + 7.1, 0.35, cz) : ePos;
            cObj.position.lerpVectors(cMid, cEnd, ease);
            dObj.position.lerpVectors(dMid, dEnd, ease);
            if (winnerId === challengerId) {
              cObj.position.y = 0.35 + Math.sin(p * Math.PI) * 2.0;
              dObj.rotation.z = Math.sin(p * Math.PI) * 0.65;
            } else if (winnerId === defenderId) {
              dObj.position.y = 0.35 + Math.sin(p * Math.PI) * 2.0;
              cObj.rotation.z = -Math.sin(p * Math.PI) * 0.65;
            }
          }
        },
        done() {
          cObj.position.copy(wPos); cObj.rotation.set(0, Math.PI / 2, 0);
          dObj.position.copy(ePos); dObj.rotation.set(0, -Math.PI / 2, 0);
          cObj.userData.isAnimating = false;
          dObj.userData.isAnimating = false;
          if (winnerId != null) {
            const winPos = winnerId === challengerId ? wPos : ePos;
            const losePos = winnerId === challengerId ? ePos : wPos;
            if (!powerSave) {
              spawnParticles(new THREE.Vector3(winPos.x, 1.6, winPos.z), 0xfacc15, 16);
              spawnParticles(new THREE.Vector3(losePos.x, 1.2, losePos.z), 0xef4444, 16);
            }
          }
          resolve();
        }
      });
    });
  }

  // 🌀 v12.6.1 競技場決鬥結束後，從中央沙坑柔和升空淡化飛返原主圈地塊（解決 pos 未變導致瞬移回主圈的問題！）
  function animateArenaReturn(playerId, toTileId, focusCam = false) {
    return new Promise((resolve) => {
      const obj = playerMeshes[playerId];
      if (!obj) { resolve(); return; }
      obj.userData.isAnimating = true;
      obj.visible = true;
      const start = obj.position.clone();
      const end = getTileCoords(toTileId || 0);
      end.y = (mapTiles[toTileId] && mapTiles[toTileId].isBranch) ? 0.42 : 0.16;
      const dur = 1.15 * animSpeedMul;
      spawnTeleportRing(start.x, start.y, start.z, 0x38bdf8, true);
      if (focusCam) {
        camGoals = null;
        followingPlayerId = null;
        targetGoal.set(end.x, 0.5, end.z);
      }
      runningAnimations.push({
        t: 0, dur,
        update(k) {
          if (k < 0.32) {
            const p = k / 0.32;
            obj.visible = true;
            obj.position.set(start.x, start.y + p * 4.8, start.z);
            obj.rotation.y = p * Math.PI * 2;
            setPawnOpacity(obj, 1 - p);
          } else if (k < 0.68) {
            const p = (k - 0.32) / 0.36;
            const ease = p * p * (3 - 2 * p);
            obj.position.set(start.x + (end.x - start.x) * ease, 5.1, start.z + (end.z - start.z) * ease);
            setPawnOpacity(obj, 0);
            obj.visible = false;
          } else {
            const p = (k - 0.68) / 0.32;
            const ease = 1 - Math.pow(1 - p, 2);
            obj.visible = true;
            obj.position.set(end.x, end.y + (1 - ease) * 4.6, end.z);
            obj.rotation.y = (1 - ease) * Math.PI * 2;
            setPawnOpacity(obj, ease);
          }
        },
        done() {
          obj.visible = true;
          obj.position.copy(end);
          obj.rotation.set(0, 0, 0);
          setPawnOpacity(obj, 1);
          obj.userData.isAnimating = false;
          spawnTeleportRing(end.x, end.y, end.z, 0x38bdf8, false);
          resolve();
        }
      });
    });
  }

  function animateTrashRun(playerId, startPos, mainRingCount) {
    return new Promise((resolve) => {
      const obj = playerMeshes[playerId];
      if (!obj) { resolve(); return; }
      const ringN = Math.min(mainRingCount || 32, mapTiles.length);
      const startIdx = startPos < ringN ? startPos : 0;
      obj.userData.isAnimating = true;
      obj.userData.binMesh.visible = true;
      let step = 0;

      function hop() {
        if (step >= ringN) {
          obj.userData.isAnimating = false;
          resolve();
          return;
        }
        const nextIdx = (startIdx + step + 1) % ringN;
        const start = obj.position.clone();
        const end = getTileCoords(nextIdx);
        end.y = 0.16;
        highlightTile(nextIdx);
        if (shouldAutoFollow()) targetGoal.set(end.x * 0.45, 0, end.z * 0.45);
        if (step % 2 === 0) SFX.step();

        runningAnimations.push({
          t: 0, dur: 0.15 * animSpeedMul,
          update(k) {
            obj.position.lerpVectors(start, end, k);
            obj.position.y = 0.16 + Math.sin(k * Math.PI) * 0.85;
            // 垃圾桶跟著步伐左右微晃
            if (obj.userData.binMesh) {
              obj.userData.binMesh.rotation.z = Math.sin(k * Math.PI * 2) * 0.22;
            }
          },
          done() {
            step++;
            hop();
          }
        });
      }
      hop();
    });
  }


  // ========== 結束動畫：移到中心發財樹旁的 3D 頒獎台與得名加冕動畫 ==========
  function clearVictoryPodium() {
    if (victoryTimer) { clearInterval(victoryTimer); victoryTimer = null; }
    victoryCelebrators = [];
    camGoals = null;
    if (podiumGroup) {
      boardGroup.remove(podiumGroup);
      podiumGroup = null;
    }
    [dice1, dice2, dice3, neonDice].forEach(m => { if (m) m.visible = false; });
  }

  function playVictoryCeremony(rankedPlayers) {
    return new Promise((resolve) => {
      clearVictoryPodium();
      [dice1, dice2, dice3, neonDice].forEach(m => { if (m) m.visible = false; });

      if (miniTrain) miniTrain.visible = false;
      podiumGroup = new THREE.Group();
      // 放在中央發財樹正前方（緊鄰發財樹）
      const pz = 5.25;
      podiumGroup.position.set(0, 0, pz);

      const goldMat = new THREE.MeshStandardMaterial({ color: 0xffd700, metalness: 0.65, roughness: 0.22 });
      const silverMat = new THREE.MeshStandardMaterial({ color: 0xdce4ec, metalness: 0.6, roughness: 0.25 });
      const bronzeMat = new THREE.MeshStandardMaterial({ color: 0xd68a4c, metalness: 0.55, roughness: 0.3 });
      const baseMat = new THREE.MeshStandardMaterial({ color: 0x16203a, roughness: 0.5 });

      // 頒獎台紅毯底座
      const stageBase = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.25, 2.8), baseMat);
      stageBase.position.y = 0.125;
      stageBase.receiveShadow = true;
      podiumGroup.add(stageBase);

      // 頒獎台金邊
      const stageTrim = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.12, 3.0), goldMat);
      stageTrim.position.y = 0.06;
      podiumGroup.add(stageTrim);

      // 3 個名次台座配置：[rankIndex, xOffset, height, material, label, bgHex]
      const steps = [
        { rank: 0, x: 0,    h: 2.0, mat: goldMat,   label: '🥇 1st', bg: '#ffd700' },
        { rank: 1, x: -2.0, h: 1.3, mat: silverMat, label: '🥈 2nd', bg: '#dce4ec' },
        { rank: 2, x: 2.0,  h: 0.85, mat: bronzeMat, label: '🥉 3rd', bg: '#e59c62' }
      ];

      steps.forEach(st => {
        const block = new THREE.Mesh(new THREE.BoxGeometry(1.75, st.h, 1.85), st.mat);
        block.position.set(st.x, 0.25 + st.h / 2, 0);
        block.castShadow = true;
        block.receiveShadow = true;
        podiumGroup.add(block);

        const badge = makeTextSprite(st.label, '#1c1204', st.bg);
        badge.position.set(st.x, 0.25 + st.h * 0.55, 1.05);
        badge.scale.set(1.55, 0.45, 1);
        podiumGroup.add(badge);
      });

      // 冠軍光柱與頂部祝賀橫幅
      const bannerSp = makeTextSprite('🏆 頒獎典禮・社會底層逆襲成為聚富第上流人士之翊幣吖吖賺麻了版 🏆', '#241302', '#ffe58f');
      bannerSp.position.set(0, 5.2, -0.4);
      bannerSp.scale.set(5.6, 1.25, 1);
      podiumGroup.add(bannerSp);

      // 頒獎台由地下升起
      podiumGroup.position.y = -2.8;
      boardGroup.add(podiumGroup);
      runningAnimations.push({
        t: 0, dur: 0.7,
        update(k) {
          const ease = 1 - Math.pow(1 - k, 3);
          podiumGroup.position.y = -2.8 + ease * 2.8;
        },
        done() { podiumGroup.position.y = 0; }
      });

      // 鏡頭平滑移動並拉近至中心發財樹與頒獎台
      targetGoal.set(0, 1.4, 1.6);
      camGoals = { azimuth: 0, polar: 1.05, dist: 14.5 };

      spawn2DFlash('rgba(255, 215, 0, 0.48)');
      spawn2DRain('🎉', 22);
      spawn2DRain('💰', 14);
      showBanner('🏆 遊戲結束！前往中心發財樹頒獎台！');

      // 讓前三名依序（第3名 -> 第2名 -> 第1名）飛躍登上頒獎台
      const top3 = (rankedPlayers || []).slice(0, 3);
      const revealOrder = [2, 1, 0].filter(r => top3[r]);

      revealOrder.forEach((rankIdx, orderPos) => {
        const pl = top3[rankIdx];
        const st = steps[rankIdx];
        const obj = playerMeshes[pl.id];
        if (!obj) return;
        obj.visible = true;
        obj.userData.isAnimating = true;

        setTimeout(() => {
          const startPos = obj.position.clone();
          const endPos = new THREE.Vector3(st.x, 0.25 + st.h + 0.05, pz);

          runningAnimations.push({
            t: 0, dur: 0.72,
            update(k) {
              obj.position.lerpVectors(startPos, endPos, k);
              obj.position.y = THREE.MathUtils.lerp(startPos.y, endPos.y, k) + Math.sin(k * Math.PI) * 3.8;
              obj.rotation.y = k * Math.PI * 2;
            },
            done() {
              obj.position.copy(endPos);
              obj.rotation.y = 0;
              // 換上名次加冕頭頂牌
              const medal = rankIdx === 0 ? '👑 第1名 冠軍' : (rankIdx === 1 ? '🥈 第2名 亞軍' : '🥉 第3名 季軍');
              const spTag = makeTextSprite(`${medal} ${pl.name}`, '#fff', rankIdx === 0 ? '#d98e1e' : '#34495e');
              obj.userData.statusSprite.material.map = spTag.material.map;
              obj.userData.statusSprite.material.needsUpdate = true;
              obj.userData.statusSprite.visible = true;

              victoryCelebrators.push({ obj, baseY: endPos.y, phase: rankIdx * 1.3 });
              spawnParticles(new THREE.Vector3(endPos.x, endPos.y + 1.5, endPos.z), rankIdx === 0 ? 0xffd700 : 0x74b9ff, 22);
              if (rankIdx === 0) {
                playBeam(0, 0xffd700);
                showBanner(`👑 冠軍誕生：${pl.name}！`);
              }
            }
          });
        }, 450 + orderPos * 520);
      });

      // 持續慶祝煙火粒子
      victoryTimer = setInterval(() => {
        if (!podiumGroup) return;
        const rx = (Math.random() - 0.5) * 6;
        const cols = [0xffd700, 0xff5e5e, 0x2ecc71, 0x74b9ff, 0xe84393];
        spawnParticles(new THREE.Vector3(rx, 3.5 + Math.random() * 1.8, pz), cols[Math.floor(Math.random() * cols.length)], 12);
      }, 900);

      setTimeout(resolve, 2600);
    });
  }

  // ========== 🎲 v11.9.0 精準校準 3D 物理彈跳骰子（1–3 顆象牙金骰 ＋ 遠古神廟霓虹藍發光神骰！） ==========
  function makeDieFace(num, isNeon = false) {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    const ctx = c.getContext('2d');
    if (isNeon) {
      const grad = ctx.createLinearGradient(0, 0, 128, 128);
      grad.addColorStop(0, '#041c32');
      grad.addColorStop(1, '#0c4a6e');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 128, 128);
      ctx.strokeStyle = '#00f0ff';
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, 118, 118);
    } else {
      ctx.fillStyle = '#fffdf5';
      ctx.fillRect(0, 0, 128, 128);
      ctx.strokeStyle = '#d4a349';
      ctx.lineWidth = 8;
      ctx.strokeRect(4, 4, 120, 120);
    }

    const pips = {
      1: [[64, 64]],
      2: [[34, 34], [94, 94]],
      3: [[34, 34], [64, 64], [94, 94]],
      4: [[34, 34], [94, 34], [34, 94], [94, 94]],
      5: [[34, 34], [94, 34], [64, 64], [34, 94], [94, 94]],
      6: [[34, 30], [94, 30], [34, 64], [94, 64], [34, 98], [94, 98]]
    };
    ctx.fillStyle = isNeon ? '#67e8f9' : ((num === 1 || num === 4) ? '#d63031' : '#1e293b');
    (pips[num] || []).forEach(([x, y]) => {
      ctx.beginPath();
      ctx.arc(x, y, num === 1 ? 16 : 11.5, 0, Math.PI * 2);
      ctx.fill();
    });
    const matCfg = { map: new THREE.CanvasTexture(c), roughness: isNeon ? 0.25 : 0.35, metalness: isNeon ? 0.45 : 0.12 };
    if (isNeon) { matCfg.emissive = new THREE.Color(0x0284c7); matCfg.emissiveIntensity = 0.55; }
    return new THREE.MeshStandardMaterial(matCfg);
  }

  // 材質順序對應 [+X, -X, +Y, -Y, +Z, -Z] = [3, 4, 1, 6, 2, 5]
  function buildDice() {
    const mats = [3, 4, 1, 6, 2, 5].map(n => makeDieFace(n, false));
    const neonMats = [3, 4, 1, 6, 2, 5].map(n => makeDieFace(n, true));
    const geo = new THREE.BoxGeometry(1.55, 1.55, 1.55);
    dice1 = new THREE.Mesh(geo, mats);
    dice2 = new THREE.Mesh(geo, mats);
    dice3 = new THREE.Mesh(geo, mats);
    neonDice = new THREE.Mesh(geo, neonMats);
    [dice1, dice2, dice3, neonDice].forEach(dm => {
      dm.castShadow = true;
      dm.visible = false;
      (diceGroup || scene).add(dm);
    });
  }

  // 讓指定點數精準朝上 (+Y) 的歐拉角
  function getDiceEuler(val) {
    switch (val) {
      case 1: return new THREE.Euler(0, 0, 0);
      case 6: return new THREE.Euler(Math.PI, 0, 0);
      case 2: return new THREE.Euler(-Math.PI / 2, 0, 0);
      case 5: return new THREE.Euler(Math.PI / 2, 0, 0);
      case 3: return new THREE.Euler(0, 0, Math.PI / 2);
      case 4: return new THREE.Euler(0, 0, -Math.PI / 2);
      default: return new THREE.Euler(0, 0, 0);
    }
  }

  // 🎲 在 3D 棋盤中央上方拋出真實物理彈跳 3D 骰子（0 閒置效能耗損，擲完自動收起！）
  let diceRollGen = 0;
  function launch3DBouncingDice(values = [1], isNeon = false, durSec = 0.85) {
    if (!boardGroup || powerSave) return;
    const myDiceGen = ++diceRollGen;
    const meshes = isNeon ? [neonDice] : [dice1, dice2, dice3];
    [dice1, dice2, dice3, neonDice].forEach(m => { if (m) m.visible = false; });

    const count = Math.min(meshes.length, values.length);
    // 🎲 v15.10.0 動態鎖定「完全避開中央發財樹 (r<=5.8)、小火車、蛋黃區與主圈」的空曠草坪落點，徹底杜絕骰子穿模！
    const baseZ = mainRingCount >= 50 ? 12.6 : (mainRingCount >= 38 ? 17.6 : 14.6);
    const xOffsets = count === 1 ? [0] : (count === 2 ? [-1.35, 1.35] : [-1.95, 0, 1.95]);

    for (let idx = 0; idx < count; idx++) {
      const dm = meshes[idx];
      if (!dm) continue;
      const val = values[idx] || 1;
      const targetEuler = getDiceEuler(val);
      const landX = xOffsets[idx];
      const landZ = baseZ + (idx % 2 === 0 ? -0.22 : 0.26);
      const startX = landX + (idx - (count - 1) / 2) * 1.65;
      const startZ = landZ + 3.0;
      const startY = 8.2 + idx * 0.7;
      const spinX = targetEuler.x + Math.PI * 2 * (2 + (idx % 2));
      const spinY = targetEuler.y + Math.PI * 2 * 2;
      const spinZ = targetEuler.z + Math.PI * 2 * (2 + ((idx + 1) % 2));

      dm.visible = true;
      dm.position.set(startX, startY, startZ);
      dm.scale.setScalar(1.0);
      let bounced1 = false, bounced2 = false;

      runningAnimations.push({
        t: 0, dur: durSec,
        update(k) {
          const ease = 1 - Math.pow(1 - k, 2.2);
          const x = startX + (landX - startX) * ease;
          const z = startZ + (landZ - startZ) * ease;
          // 三段真實阻尼重力彈跳曲線（落地高度 0.86）
          let y = 0.86;
          if (k < 0.48) {
            const p = k / 0.48;
            y = 0.86 + (1 - p * p) * (startY - 0.86);
          } else if (k < 0.78) {
            if (!bounced1) {
              bounced1 = true;
              spawnLandingDust(x, 0.25, z);
              spawnParticles(new THREE.Vector3(x, 0.8, z), isNeon ? 0x00f0ff : 0xfacc15, 6);
            }
            const p = (k - 0.48) / 0.30;
            y = 0.86 + Math.sin(p * Math.PI) * 2.6;
          } else {
            if (!bounced2) {
              bounced2 = true;
              spawnLandingDust(x, 0.25, z);
            }
            const p = (k - 0.78) / 0.22;
            y = 0.86 + Math.sin(p * Math.PI) * 0.75;
          }
          dm.position.set(x, y, z);
          const rotEase = Math.min(1, k / 0.88);
          const rSmooth = 1 - Math.pow(1 - rotEase, 3);
          dm.rotation.set(
            THREE.MathUtils.lerp(spinX, targetEuler.x, rSmooth),
            THREE.MathUtils.lerp(spinY, targetEuler.y, rSmooth),
            THREE.MathUtils.lerp(spinZ, targetEuler.z, rSmooth)
          );
        },
        done() {
          dm.position.set(landX, 0.86, landZ);
          dm.rotation.copy(targetEuler);
          spawnParticles(new THREE.Vector3(landX, 1.0, landZ), isNeon ? 0x00f0ff : 0xffd700, 8);
          setTimeout(() => { if (myDiceGen === diceRollGen) dm.visible = false; }, Math.round(920 * animSpeedMul));
        }
      });
    }
  }

  const PIP_MAP = {
    1: [4],
    2: [2, 6],
    3: [2, 4, 6],
    4: [0, 2, 6, 8],
    5: [0, 2, 4, 6, 8],
    6: [0, 2, 3, 5, 6, 8]
  };

  function buildDieFaceHtml(val, extraCls = '') {
    const active = PIP_MAP[val] || PIP_MAP[1];
    const isRed = (val === 1 || val === 4);
    let pips = '';
    for (let i = 0; i < 9; i++) {
      const on = active.includes(i);
      pips += `<span class="ds-pip ${on ? 'on' : ''} ${on && isRed ? 'red' : ''}"></span>`;
    }
    return `<div class="ds-die ${extraCls}">${pips}</div>`;
  }

  let diceSpotlightTimer = null;
  let diceRollShuffleIv = null;

  // v11.9.0：3D 物理彈跳骰子 ＋ 螢幕立體擲骰舞台雙重同步演出（支援 1–3 顆與霓虹藍遠古神骰！）
  function rollDiceAnim(d1, d2, actorInfo = null, d3 = 0, opts = {}) {
    return new Promise((resolve) => {
      if (SFX.dice) SFX.dice();
      const single = (d2 === 0);
      const isNeon = Boolean(opts && opts.neonBlue);
      const diceVals = single ? [d1] : (d3 > 0 ? [d1, d2, d3] : [d1, d2]);
      const rollMs = Math.round(920 * animSpeedMul);

      // 啟動棋盤中央 3D 物理彈跳骰子！
      launch3DBouncingDice(diceVals, isNeon, Math.max(0.45, rollMs / 1000));

      const spot = document.getElementById('dice-spotlight');
      if (diceSpotlightTimer) { clearTimeout(diceSpotlightTimer); diceSpotlightTimer = null; }
      if (diceRollShuffleIv) { clearInterval(diceRollShuffleIv); diceRollShuffleIv = null; }

      const actorName = (actorInfo && actorInfo.name) ? actorInfo.name : '玩家';
      const actorAvSafe = (url) => String(url || '').replace(/"/g, '&quot;');
      const actorAv = (actorInfo && actorInfo.avatar) ? `<img class="ds-avatar" src="${actorAvSafe(actorInfo.avatar)}" />` : '';

      if (spot) {
        spot.classList.remove('hidden', 'fade-out');
        spot.innerHTML = `
          <div class="ds-actor">${actorAv}<span>${isNeon ? `🏛️ ${actorName} 投擲遠古神骰...` : `${actorName} 正在擲骰...`}</span></div>
          <div class="ds-dice-row" id="ds-dice-row">
            ${buildDieFaceHtml(1, 'rolling')}
            ${single ? '' : '<span class="ds-plus">+</span>' + buildDieFaceHtml(6, 'rolling')}
            ${d3 > 0 ? '<span class="ds-plus">+</span>' + buildDieFaceHtml(4, 'rolling') : ''}
          </div>
          <div class="ds-result is-rolling" id="ds-result-tag">${isNeon ? '💠 霓虹藍神骰彈跳中...' : '🎲 3D 骰子物理彈跳中...'}</div>
        `;
        diceRollShuffleIv = setInterval(() => {
          const row = document.getElementById('ds-dice-row');
          if (!row) return;
          const r1 = Math.floor(Math.random() * 6) + 1;
          const r2 = Math.floor(Math.random() * 6) + 1;
          const r3 = Math.floor(Math.random() * 6) + 1;
          row.innerHTML = buildDieFaceHtml(r1, 'rolling') + (single ? '' : '<span class="ds-plus">+</span>' + buildDieFaceHtml(r2, 'rolling')) + (d3 > 0 ? '<span class="ds-plus">+</span>' + buildDieFaceHtml(r3, 'rolling') : '');
        }, 90);
      }

      setTimeout(() => {
        if (diceRollShuffleIv) { clearInterval(diceRollShuffleIv); diceRollShuffleIv = null; }
        if (spot) {
          const total = single ? d1 : (d1 + d2 + (d3 || 0));
          const isDouble = (!single && (d1 === d2 || (d3 > 0 && (d2 === d3 || d1 === d3))));
          const row = document.getElementById('ds-dice-row');
          const res = document.getElementById('ds-result-tag');
          const actEl = spot.querySelector('.ds-actor span');
          if (actEl) actEl.textContent = isNeon ? `🏛️ ${actorName} 遠古神骰揭曉！` : `${actorName} 擲出結果！`;
          if (row) {
            row.innerHTML = buildDieFaceHtml(d1, 'landed') + (single ? '' : '<span class="ds-plus">+</span>' + buildDieFaceHtml(d2, 'landed')) + (d3 > 0 ? '<span class="ds-plus">+</span>' + buildDieFaceHtml(d3, 'landed') : '');
          }
          if (res) {
            res.classList.remove('is-rolling');
            res.textContent = isNeon ? `💠 神諭降臨：${total} 點！` : (isDouble ? `🔥 豹子！共 ${total} 點！` : `✨ 共前進 ${total} 步！`);
          }
          diceSpotlightTimer = setTimeout(() => {
            spot.classList.add('fade-out');
            setTimeout(() => spot.classList.add('hidden'), 260);
          }, Math.round(920 * animSpeedMul));
        }
        resolve();
      }, rollMs);
    });
  }

  function playShockwave(tileId, colorHex = 0xffd700) {
    const p = getTileCoords(tileId || 0);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.4, 0.72, 28),
      new THREE.MeshBasicMaterial({ color: colorHex, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(p.x, 0.28, p.z);
    boardGroup.add(ring);
    runningAnimations.push({
      t: 0, dur: 0.75,
      update(k) {
        const s = 1 + k * 4.5;
        ring.scale.set(s, s, 1);
        ring.material.opacity = 0.9 * (1 - k);
      },
      done() { boardGroup.remove(ring); }
    });
  }

  function playBeam(tileId, colorHex = 0x9b59b6) {
    const p = getTileCoords(tileId || 0);
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.75, 0.95, 11, 16, 1, true),
      new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.65, side: THREE.DoubleSide })
    );
    beam.position.set(p.x, 5.5, p.z);
    boardGroup.add(beam);
    runningAnimations.push({
      t: 0, dur: 0.85,
      update(k) {
        const s = 1 - k * 0.55;
        beam.scale.set(s, 1, s);
        beam.rotation.y += 0.15;
        beam.material.opacity = 0.65 * (1 - k);
      },
      done() { boardGroup.remove(beam); if (beam.geometry) beam.geometry.dispose(); if (beam.material) beam.material.dispose(); }
    });
  }

  // 💸 v11.9.0 3D 飛行金幣弧線：依金額縮放 3–8 枚發光金幣拋物線飛向收款方並爆出落點金光（完整釋放 GPU 資源）
  function playCoinArc(fromTileId, toTileId, amount = 1000) {
    const p1 = getTileCoords(fromTileId || 0);
    const p2 = getTileCoords(toTileId || 0);
    if (!p1 || !p2) return;
    const scaled = amount >= 3000 ? 8 : (amount >= 1500 ? 6 : (amount >= 600 ? 5 : 3));
    const count = powerSave ? Math.min(3, scaled) : scaled;
    const myBuildGen = boardBuildGen;
    const coinGeo = new THREE.CylinderGeometry(0.30, 0.30, 0.09, 14);
    const coinMat = new THREE.MeshStandardMaterial({ color: 0xffd700, emissive: 0xd97706, emissiveIntensity: 0.45, metalness: 0.82, roughness: 0.18 });
    let finished = 0;
    let disposed = false;
    const disposeCoinAssets = () => {
      if (disposed) return;
      disposed = true;
      try { coinGeo.dispose(); } catch (_) {}
      try { coinMat.dispose(); } catch (_) {}
    };

    for (let i = 0; i < count; i++) {
      setTimeout(() => {
        if (myBuildGen !== boardBuildGen || !boardGroup) {
          finished++;
          if (finished >= count) disposeCoinAssets();
          return;
        }
        const coin = new THREE.Mesh(coinGeo, coinMat);
        coin.rotation.x = Math.PI / 2;
        coin.position.set(p1.x, 0.9, p1.z);
        boardGroup.add(coin);
        const arcPeak = 3.8 + (i % 3) * 0.75;
        const spreadX = ((i % 3) - 1) * 0.35;
        runningAnimations.push({
          t: 0, dur: 0.68 * animSpeedMul,
          update(k) {
            const ease = k * k * (3 - 2 * k);
            coin.position.x = THREE.MathUtils.lerp(p1.x, p2.x, ease) + Math.sin(k * Math.PI) * spreadX;
            coin.position.z = THREE.MathUtils.lerp(p1.z, p2.z, ease);
            coin.position.y = 0.9 + Math.sin(k * Math.PI) * arcPeak;
            coin.rotation.z += 0.38;
            coin.rotation.y += 0.22;
          },
          done() {
            if (boardGroup) boardGroup.remove(coin);
            finished++;
            if (finished >= count) {
              if (myBuildGen === boardBuildGen && !powerSave) spawnParticles(new THREE.Vector3(p2.x, 1.1, p2.z), 0xffd700, 10);
              disposeCoinAssets();
            }
          }
        });
      }, i * 58);
    }
  }

  // ✨ v11.6.0 柔和四邊光暈取代刺眼全螢幕強光閃屏（中央 3D 棋盤保持清晰不晃眼！）
  function spawn2DFlash(rgba) {
    const layer = document.getElementById('fx-layer');
    if (!layer) return;
    const rawStr = String(rgba || 'rgba(56,189,248,0.22)');
    let softColor = rawStr;
    const lc = rawStr.lastIndexOf(',');
    const rp = rawStr.lastIndexOf(String.fromCharCode(41));
    if (lc !== -1 && rp > lc) {
      const parsedA = parseFloat(rawStr.slice(lc + 1, rp));
      if (Number.isFinite(parsedA)) {
        const capped = Math.min(0.26, Math.max(0.10, parsedA * 0.42));
        softColor = rawStr.slice(0, lc + 1) + ' ' + capped.toFixed(2) + rawStr.slice(rp);
      }
    }
    const el = document.createElement('div');
    el.className = 'fx-flash';
    el.style.background = `radial-gradient(circle at center, transparent 44%, ${softColor} 100%)`;
    layer.appendChild(el);
    setTimeout(() => el.remove(), 700);
  }

  function spawn2DRain(emoji, count = 16) {
    const layer = document.getElementById('fx-layer');
    if (!layer) return;
    const n = powerSave ? Math.min(6, count) : count;
    for (let i = 0; i < n; i++) {
      setTimeout(() => {
        const el = document.createElement('div');
        el.className = 'fx-rain-drop';
        el.style.left = (4 + Math.random() * 92) + '%';
        el.style.animationDuration = (1.2 + Math.random() * 0.9) + 's';
        el.textContent = emoji;
        layer.appendChild(el);
        setTimeout(() => el.remove(), 2200);
      }, i * 55);
    }
  }

  function spawn2DBurst(emoji, count = 10) {
    const layer = document.getElementById('fx-layer');
    if (!layer) return;
    const n = powerSave ? 5 : count;
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * Math.PI * 2 + Math.random() * 0.3;
      const dist = 110 + Math.random() * 110;
      const el = document.createElement('div');
      el.className = 'fx-burst-icon';
      el.style.setProperty('--dx', Math.round(Math.cos(ang) * dist) + 'px');
      el.style.setProperty('--dy', Math.round(Math.sin(ang) * dist) + 'px');
      el.textContent = emoji;
      layer.appendChild(el);
      setTimeout(() => el.remove(), 1200);
    }
  }

  function spawn2DCenterEmblem(innerHtml, caption, bgCss) {
    const layer = document.getElementById('fx-layer');
    if (!layer) return;
    const stage = document.createElement('div');
    stage.className = 'fx-center-stage';
    stage.innerHTML = `<div class="fx-emblem" style="${bgCss ? 'background:' + bgCss : ''}">${innerHtml}</div><div class="fx-caption">${caption}</div>`;
    layer.appendChild(stage);
    setTimeout(() => stage.remove(), 1950);
  }

  // 全 28 種道具專屬 3D+2D 動畫（回傳 Promise，確保動畫播完再交棒，全體玩家同步！）
  function playItemFX(itemId, actorName, targetName, tileId = 0) {
    return new Promise((resolve) => {
      const it = GAME_DATA.ITEMS.find(x => x.id === itemId);
      if (!it) { resolve(); return; }
      active2DFxCount++;
      const cap = targetName ? `${actorName} 對 ${targetName} 使出【${it.name}】！` : `${actorName} 啟動【${it.name}】！`;

      const styleMap = {
        pigeon:       { flash: 'rgba(255,234,167,0.52)', burst: '🕊️', col: 0xffeaa7, mode: 'beam',      shake: 0 },
        glasses:      { flash: 'rgba(116,185,255,0.48)', burst: '👓', col: 0x74b9ff, mode: 'shockwave', shake: 0 },
        agenda:       { flash: 'rgba(241,196,15,0.55)',  burst: '👑', col: 0xf1c40f, mode: 'beam',      shake: 0.45 },
        fingers:      { flash: 'rgba(231,76,60,0.58)',   burst: '🖕', col: 0xe74c3c, mode: 'shockwave', shake: 0.5 },
        iphone6:      { flash: 'rgba(99,110,114,0.52)',  burst: '📱', col: 0x74b9ff, mode: 'rain',      shake: 0 },
        scooter:      { flash: 'rgba(46,204,113,0.48)',  burst: '🛵', col: 0x2ecc71, mode: 'shockwave', shake: 0.35 },
        haircut:      { flash: 'rgba(232,67,147,0.58)',  burst: '✂️', col: 0xe84393, mode: 'beam',      shake: 0.65 },
        exam:         { flash: 'rgba(214,48,49,0.58)',   burst: '📝', col: 0xd63031, mode: 'rain',      shake: 0.45 },
        hotpot:       { flash: 'rgba(255,82,82,0.62)',   burst: '🍲', col: 0xff5252, mode: 'shockwave', shake: 0.7 },
        bread:        { flash: 'rgba(245,176,65,0.52)',  burst: '🍞', col: 0xf5b041, mode: 'shockwave', shake: 0.35 },
        roadblock:    { flash: 'rgba(230,126,34,0.52)',  burst: '🚧', col: 0xe67e22, mode: 'shockwave', shake: 0.35 },
        landmine:     { flash: 'rgba(192,57,43,0.62)',   burst: '💣', col: 0xc0392b, mode: 'shockwave', shake: 0.6 },
        zhewei_fist:  { flash: 'rgba(255,60,40,0.68)',   burst: '👊', col: 0xff3838, mode: 'beam',      shake: 0.85 },
        chali_shield: { flash: 'rgba(46,204,113,0.52)',  burst: '🍵', col: 0x2ecc71, mode: 'beam',      shake: 0 },
        curry_bat:    { flash: 'rgba(243,156,18,0.62)',  burst: '🏏', col: 0xf39c12, mode: 'shockwave', shake: 0.75 },
        stinky_poop:  { flash: 'rgba(123,75,33,0.58)',   burst: '💩', col: 0x7b4b21, mode: 'rain',      shake: 0.4 },
        // v5.2.0 新增 12 種策略道具專屬動畫
        remote_dice:  { flash: 'rgba(37,99,235,0.52)',   burst: '🎲', col: 0x3b82f6, mode: 'beam',      shake: 0 },
        magnet:       { flash: 'rgba(239,68,68,0.58)',   burst: '🧲', col: 0xef4444, mode: 'shockwave', shake: 0.65 },
        swap_pos:     { flash: 'rgba(99,102,241,0.58)',  burst: '🔄', col: 0x6366f1, mode: 'beam',      shake: 0.5 },
        free_pass:    { flash: 'rgba(16,185,129,0.52)',  burst: '🛡️', col: 0x10b981, mode: 'beam',      shake: 0 },
        credit_card:  { flash: 'rgba(251,191,36,0.55)',  burst: '💳', col: 0xfbbf24, mode: 'rain',      shake: 0.4 },
        rent_double:  { flash: 'rgba(245,158,11,0.55)',  burst: '📈', col: 0xf59e0b, mode: 'beam',      shake: 0.4 },
        shop_seal:    { flash: 'rgba(220,38,38,0.58)',   burst: '🚧', col: 0xdc2626, mode: 'shockwave', shake: 0.55 },
        free_build:   { flash: 'rgba(250,204,21,0.55)',  burst: '🔨', col: 0xfacc15, mode: 'beam',      shake: 0.45 },
        force_buy:    { flash: 'rgba(180,83,9,0.62)',    burst: '📜', col: 0xd97706, mode: 'beam',      shake: 0.65 },
        banana_peel:  { flash: 'rgba(250,204,21,0.52)',  burst: '🍌', col: 0xfacc15, mode: 'shockwave', shake: 0.35 },
        water_meter:  { flash: 'rgba(14,165,233,0.58)',  burst: '📢', col: 0x0ea5e9, mode: 'shockwave', shake: 0.6 },
        fate_shuffle: { flash: 'rgba(139,92,246,0.62)',  burst: '🌪️', col: 0x8b5cf6, mode: 'rain',      shake: 0.65 },
        triple_dice:  { flash: 'rgba(245,158,11,0.58)',  burst: '🎲', col: 0xf59e0b, mode: 'beam',      shake: 0.45 },
        double_salary:{ flash: 'rgba(250,204,21,0.55)',  burst: '💰', col: 0xfacc15, mode: 'rain',      shake: 0.3 },
        gamble_charm: { flash: 'rgba(16,185,129,0.58)',  burst: '🍀', col: 0x10b981, mode: 'beam',      shake: 0 },
        death_shield: { flash: 'rgba(251,191,36,0.55)',  burst: '🛡️', col: 0xfbbf24, mode: 'beam',      shake: 0 },
        wealth_box:   { flash: 'rgba(236,72,153,0.58)',  burst: '🎁', col: 0xec4899, mode: 'rain',      shake: 0.4 },
        vault_siphon:   { flash: 'rgba(245,158,11,0.62)',  burst: '🧲', col: 0xf59e0b, mode: 'beam',      shake: 0.55 },
        court_summons:  { flash: 'rgba(220,38,38,0.66)',   burst: '⚖️', col: 0xdc2626, mode: 'beam',      shake: 0.68 },
        portal_pass:    { flash: 'rgba(56,189,248,0.62)',  burst: '🎫', col: 0x38bdf8, mode: 'beam',      shake: 0.35 },
        any_door:       { flash: 'rgba(236,72,153,0.68)',  burst: '🚪', col: 0xec4899, mode: 'beam',      shake: 0.55 },
        blank_check:    { flash: 'rgba(220,38,38,0.68)',   burst: '🧾', col: 0xdc2626, mode: 'shockwave', shake: 0.65 },
        black_card:     { flash: 'rgba(185,28,28,0.68)',   burst: '💳', col: 0xb91c1c, mode: 'beam',      shake: 0.65 },
        time_hourglass: { flash: 'rgba(239,68,68,0.68)',   burst: '⏳', col: 0xef4444, mode: 'rain',      shake: 0.65 },
        golden_plot:    { flash: 'rgba(251,191,36,0.72)',  burst: '🌟', col: 0xfbbf24, mode: 'beam',      shake: 0.65 }
      };
      const st = styleMap[itemId] || { flash: 'rgba(247,201,87,0.48)', burst: '✨', col: 0xf7c957, mode: 'shockwave', shake: 0 };

      spawn2DFlash(st.flash);
      spawn2DCenterEmblem(st.burst, cap);
      if (st.mode === 'rain') spawn2DRain(st.burst, 16);
      else spawn2DBurst(st.burst, 12);

      if (st.mode === 'beam') playBeam(tileId, st.col);
      else playShockwave(tileId, st.col);

      if (st.shake > 0) shakeCamera(st.shake, 0.3);
      const pos = getTileCoords(tileId);
      spawnParticles(new THREE.Vector3(pos.x, 1.3, pos.z), st.col, 18);

      setTimeout(() => { active2DFxCount = Math.max(0, active2DFxCount - 1); resolve(); }, Math.round(1750 * animSpeedMul));
    });
  }

  // 全 30 張事件卡專屬 3D+2D 動畫（回傳 Promise，確保動畫播完再交棒，全體玩家同步！）
  function playEventFX(eventId, actorName, tileId = 0) {
    return new Promise((resolve) => {
      const ev = GAME_DATA.EVENTS.find(x => x.id === eventId);
      if (!ev) { resolve(); return; }
      active2DFxCount++;
      const cap = `${actorName} 觸發事件【${ev.name}】！`;
      spawn2DCenterEmblem(ev.icon || '🎴', cap);

      const evStyles = {
        1:  { flash: 'rgba(255,215,0,0.58)',   icon: '🏯', col: 0xffd700, mode: 'beam',      rain: true,  shake: 0.6 },
        2:  { flash: 'rgba(123,75,33,0.58)',   icon: '💩', col: 0x7b4b21, mode: 'shockwave', rain: false, shake: 0.5 },
        3:  { flash: 'rgba(255,107,129,0.52)', icon: '❤️', col: 0xff6b81, mode: 'shockwave', rain: true,  shake: 0 },
        4:  { flash: 'rgba(243,156,18,0.52)',  icon: '🍢', col: 0xf39c12, mode: 'shockwave', rain: true,  shake: 0 },
        5:  { flash: 'rgba(52,152,219,0.48)',  icon: '💼', col: 0x3498db, mode: 'shockwave', rain: false, shake: 0 },
        6:  { flash: 'rgba(241,196,15,0.58)',  icon: '⚖️', col: 0xf1c40f, mode: 'beam',      rain: true,  shake: 0.45 },
        7:  { flash: 'rgba(231,76,60,0.60)',   icon: '📉', col: 0xe74c3c, mode: 'shockwave', rain: true,  shake: 0.65 },
        8:  { flash: 'rgba(255,215,0,0.55)',   icon: '💰', col: 0xffd700, mode: 'beam',      rain: true,  shake: 0.35 },
        9:  { flash: 'rgba(231,76,60,0.55)',   icon: '🛒', col: 0xe74c3c, mode: 'shockwave', rain: false, shake: 0.45 },
        10: { flash: 'rgba(155,89,182,0.58)',  icon: '🚚', col: 0x9b59b6, mode: 'beam',      rain: false, shake: 0.5 },
        11: { flash: 'rgba(180,225,255,0.58)', icon: '❄️', col: 0x74b9ff, mode: 'shockwave', rain: true,  shake: 0 },
        12: { flash: 'rgba(46,204,113,0.52)',  icon: '🎯', col: 0x2ecc71, mode: 'beam',      rain: false, shake: 0 },
        13: { flash: 'rgba(253,121,168,0.55)', icon: '🎉', col: 0xfd79a8, mode: 'shockwave', rain: true,  shake: 0.4 },
        14: { flash: 'rgba(253,203,110,0.52)', icon: '🦆', col: 0xfdcb6e, mode: 'shockwave', rain: false, shake: 0.35 },
        15: { flash: 'rgba(155,89,182,0.68)',  icon: '⚡', col: 0x9b59b6, mode: 'beam',      rain: false, shake: 0.8 },
        16: { flash: 'rgba(46,204,113,0.52)',  icon: '🌳', col: 0x2ecc71, mode: 'shockwave', rain: true,  shake: 0 },
        17: { flash: 'rgba(231,76,60,0.58)',   icon: '🚽', col: 0xe74c3c, mode: 'shockwave', rain: false, shake: 0.55 },
        18: { flash: 'rgba(241,196,15,0.55)',  icon: '👨‍👦', col: 0xf1c40f, mode: 'beam',      rain: false, shake: 0 },
        19: { flash: 'rgba(255,159,67,0.52)',  icon: '🤡', col: 0xff9f43, mode: 'shockwave', rain: true,  shake: 0 },
        20: { flash: 'rgba(238,82,83,0.60)',   icon: '💢', col: 0xee5253, mode: 'shockwave', rain: false, shake: 0.6 },
        21: { flash: 'rgba(255,215,0,0.55)',   icon: '🎰', col: 0xffd700, mode: 'beam',      rain: true,  shake: 0.4 },
        22: { flash: 'rgba(255,107,107,0.58)', icon: '🥊', col: 0xff6b6b, mode: 'beam',      rain: false, shake: 0.6 },
        23: { flash: 'rgba(232,67,147,0.58)',  icon: '👀', col: 0xe84393, mode: 'shockwave', rain: false, shake: 0.45 },
        24: { flash: 'rgba(245,176,65,0.52)',  icon: '🍞', col: 0xf5b041, mode: 'shockwave', rain: false, shake: 0.35 },
        25: { flash: 'rgba(9,132,227,0.55)',   icon: '👖', col: 0x0984e3, mode: 'shockwave', rain: false, shake: 0.4 },
        26: { flash: 'rgba(255,140,0,0.55)',   icon: '🍊', col: 0xff8c00, mode: 'shockwave', rain: true,  shake: 0.35 },
        27: { flash: 'rgba(46,204,113,0.58)',  icon: '🗑️', col: 0x2ecc71, mode: 'beam',      rain: false, shake: 0.5 },
        28: { flash: 'rgba(231,76,60,0.65)',   icon: '🏫', col: 0xe74c3c, mode: 'beam',      rain: false, shake: 0.7 },
        29: { flash: 'rgba(255,234,167,0.52)', icon: '🙇', col: 0xffeaa7, mode: 'beam',      rain: false, shake: 0 },
        30: { flash: 'rgba(231,76,60,0.60)',   icon: '🎮', col: 0xe74c3c, mode: 'shockwave', rain: false, shake: 0.55 },
        31: { flash: 'rgba(225,29,72,0.58)',   icon: '👑', col: 0xe11d48, mode: 'beam',      rain: true,  shake: 0.55 },
        32: { flash: 'rgba(251,191,36,0.62)',  icon: '🏗️', col: 0xfbbf24, mode: 'beam',      rain: true,  shake: 0.65 },
        33: { flash: 'rgba(14,165,233,0.58)',  icon: '💎', col: 0x0ea5e9, mode: 'shockwave', rain: true,  shake: 0.45 },
        34: { flash: 'rgba(220,38,38,0.58)',   icon: '🎰', col: 0xdc2626, mode: 'beam',      rain: true,  shake: 0.5 },
        35: { flash: 'rgba(245,158,11,0.58)',  icon: '🎲', col: 0xf59e0b, mode: 'shockwave', rain: false, shake: 0.45 },
        36: { flash: 'rgba(16,185,129,0.58)',  icon: '📈', col: 0x10b981, mode: 'beam',      rain: true,  shake: 0.55 },
        37: { flash: 'rgba(139,92,246,0.58)',  icon: '🎡', col: 0x8b5cf6, mode: 'beam',      rain: true,  shake: 0.5 },
        38: { flash: 'rgba(220,38,38,0.82)',   icon: '☢️', col: 0xdc2626, mode: 'shockwave', rain: true,  shake: 0.95 },
        39: { flash: 'rgba(245,158,11,0.72)',  icon: '⏱️', col: 0xf59e0b, mode: 'beam',      rain: true,  shake: 0.65 },
        40: { flash: 'rgba(56,189,248,0.72)',  icon: '🧊', col: 0x38bdf8, mode: 'shockwave', rain: false, shake: 0.65 },
        41: { flash: 'rgba(239,68,68,0.75)',   icon: '🧧', col: 0xef4444, mode: 'beam',      rain: true,  shake: 0.70 },
        42: { flash: 'rgba(34,211,238,0.56)',  icon: '📊', col: 0x22d3ee, mode: 'beam',      rain: false, shake: 0.35 },
        43: { flash: 'rgba(251,146,60,0.62)',  icon: '🐶', col: 0xfb923c, mode: 'shockwave', rain: true,  shake: 0.55 },
        44: { flash: 'rgba(234,179,8,0.62)',   icon: '🦁', col: 0xeab308, mode: 'beam',      rain: false, shake: 0.55 }
      };
      const st = evStyles[eventId] || { flash: 'rgba(247,201,87,0.48)', icon: ev.icon || '✨', col: 0xf7c957, mode: 'shockwave', rain: false, shake: 0 };

      spawn2DFlash(st.flash);
      if (st.rain) spawn2DRain(st.icon, 16);
      else spawn2DBurst(st.icon, 12);

      if (st.mode === 'beam') playBeam(tileId, st.col);
      else playShockwave(tileId, st.col);

      if (st.shake > 0) shakeCamera(st.shake, 0.32);
      const pos = getTileCoords(tileId);
      spawnParticles(new THREE.Vector3(pos.x, 1.4, pos.z), st.col, 20);

      setTimeout(() => { active2DFxCount = Math.max(0, active2DFxCount - 1); resolve(); }, Math.round(1850 * animSpeedMul));
    });
  }

  function playSpecialFX(fxType, label, fromTile = 0, toTile = 0) {
    if (fxType === 'vault') {
      spawn2DFlash('rgba(255,215,0,0.55)');
      spawn2DRain('💰', 24);
      spawn2DCenterEmblem('🏯', label || '✨ 聚富第大爆發！');
      playBeam(fromTile, 0xffd700);
    } else if (fxType === 'company') {
      spawn2DCenterEmblem('🏢', label || '強制加班！進公司休息 1 回合！', 'linear-gradient(135deg,#2563eb,#1e3a8a)');
      shakeCamera(0.45, 0.25);
    } else if (fxType === 'jail') {
      spawn2DFlash('rgba(231,76,60,0.6)');
      spawn2DCenterEmblem('⛓️', label || '送進小黑屋面壁思過！', 'linear-gradient(135deg,#ff5e5e,#c0392b)');
      spawn2DBurst('⛓️', 8);
    } else if (fxType === 'portal') {
      playBeam(fromTile, 0x9b59b6);
      playBeam(toTile, 0x9b59b6);
      spawn2DBurst('🌀', 10);
    } else if (fxType === 'rent') {
      playCoinArc(fromTile, toTile);
      playShockwave(fromTile, 0xe74c3c);
    } else if (fxType === 'buy') {
      playShockwave(fromTile, 0x2ecc71);
      const p = getTileCoords(fromTile);
      spawnParticles(new THREE.Vector3(p.x, 0.9, p.z), 0x2ecc71, 16);
    } else if (fxType === 'realm_rich') {
      playRealmEntryFX('rich', label, fromTile, toTile);
    } else if (fxType === 'realm_hell') {
      playRealmEntryFX('hell', label, fromTile, toTile);
    }
  }

  // 👼😈 天使富豪聖域 / 惡魔地獄熔岩域專屬 3D 雙層光柱進場特效
  function playRealmEntryFX(realm, label, fromTile = 0, toTile = 0) {
    const isAngel = (realm === 'rich');
    const pFrom = getTileCoords(fromTile || 0);
    const pTo = getTileCoords(toTile || 0);

    if (isAngel) {
      SFX.angelEnter();
      spawn2DCenterEmblem('👼', label || '聖光降臨！【天使・富豪聖域】！', 'linear-gradient(135deg,#fff8dc,#f7c957)');
      spawn2DRain('🪶', 16);
      spawn2DRain('✨', 14);
    } else {
      SFX.demonEnter();
      spawn2DCenterEmblem('😈', label || '業火召喚！【惡魔・地獄熔岩域】！', 'linear-gradient(135deg,#c0392b,#1d1324)');
      spawn2DBurst('🔥', 14);
      spawn2DRain('💀', 10);
    }

    // 入口處小光柱
    playBeam(fromTile, isAngel ? 0xffe58f : 0xff3b30);

    // 落點處：超壯觀雙層 3D 沖天光柱＋雙重光環＋粒子
    const outerCol = isAngel ? 0xffd766 : 0xff3b30;
    const innerCol = isAngel ? 0xffffff : 0x5f27cd;

    const pillarGroup = new THREE.Group();
    pillarGroup.position.set(pTo.x, 0, pTo.z);

    const outerBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(1.35, 1.65, 18, 20, 1, true),
      new THREE.MeshBasicMaterial({ color: outerCol, transparent: true, opacity: 0.58, side: THREE.DoubleSide })
    );
    outerBeam.position.y = 9;
    pillarGroup.add(outerBeam);

    const innerBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.75, 18, 16, 1, true),
      new THREE.MeshBasicMaterial({ color: innerCol, transparent: true, opacity: 0.78, side: THREE.DoubleSide })
    );
    innerBeam.position.y = 9;
    pillarGroup.add(innerBeam);

    const ring1 = new THREE.Mesh(
      new THREE.TorusGeometry(1.5, 0.14, 10, 28),
      new THREE.MeshBasicMaterial({ color: outerCol, transparent: true, opacity: 0.9 })
    );
    ring1.rotation.x = Math.PI / 2;
    ring1.position.y = isAngel ? 10 : 0.35;
    pillarGroup.add(ring1);

    const ring2 = new THREE.Mesh(
      new THREE.TorusGeometry(1.1, 0.11, 10, 28),
      new THREE.MeshBasicMaterial({ color: innerCol, transparent: true, opacity: 0.85 })
    );
    ring2.rotation.x = Math.PI / 2;
    ring2.position.y = isAngel ? 6 : 0.8;
    pillarGroup.add(ring2);

    boardGroup.add(pillarGroup);

    runningAnimations.push({
      t: 0, dur: 1.55 * animSpeedMul,
      update(k) {
        const ease = 1 - Math.pow(1 - k, 3);
        pillarGroup.rotation.y += 0.08;
        const fade = k < 0.7 ? 1 : (1 - (k - 0.7) / 0.3);
        outerBeam.material.opacity = 0.58 * fade;
        innerBeam.material.opacity = 0.78 * fade;
        const beamScale = 1.15 - k * 0.45;
        outerBeam.scale.set(beamScale, 1, beamScale);
        innerBeam.scale.set(beamScale * 0.9, 1, beamScale * 0.9);

        // 天使光環由天降下擴散；惡魔火環由地底噴發上升擴散
        ring1.position.y = isAngel ? (10 * (1 - ease) + 0.35) : (0.35 + ease * 8.5);
        ring2.position.y = isAngel ? (6 * (1 - ease) + 0.6) : (0.8 + ease * 5.2);
        const rScale = 1 + ease * 2.2;
        ring1.scale.set(rScale, rScale, 1);
        ring2.scale.set(rScale * 0.85, rScale * 0.85, 1);
        ring1.material.opacity = 0.9 * fade;
        ring2.material.opacity = 0.85 * fade;
      },
      done() {
        boardGroup.remove(pillarGroup);
      }
    });

    playShockwave(toTile, outerCol);
    spawnParticles(new THREE.Vector3(pTo.x, 1.4, pTo.z), outerCol, 24);
    spawnParticles(new THREE.Vector3(pTo.x, 2.2, pTo.z), innerCol, 14);
  }

  // 粒子特效
  function spawnParticles(pos, colorHex, count = 16) {
    const maxP = qualityMode === 'high' ? 120 : (qualityMode === 'balanced' ? 48 : 20);
    if (particles.length >= maxP) return;
    if (qualityMode === 'balanced') count = Math.min(count, 8);
    if (powerSave) count = Math.min(count, 6);
    const geo = new THREE.SphereGeometry(0.14, 6, 6);
    const mat = new THREE.MeshBasicMaterial({ color: colorHex });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.copy(pos);
      const v = new THREE.Vector3(
        (Math.random() - 0.5) * 0.25,
        0.15 + Math.random() * 0.28,
        (Math.random() - 0.5) * 0.25
      );
      scene.add(m);
      particles.push({ mesh: m, vel: v, life: 1.0 });
    }
  }

  function showBanner(text) {
    const layer = document.getElementById('fx-layer');
    if (!layer) return;
    const div = document.createElement('div');
    div.className = 'fx-banner';
    div.textContent = text;
    layer.appendChild(div);
    setTimeout(() => div.remove(), 4200);
  }

  // ========== v5.0.0 精品視覺與打擊感系統 ==========
  // 1. 微幅鏡頭震動 (Camera Shake)
  function shakeCamera(intensity = 0.55, duration = 0.28) {
    if (powerSave) return;
    camShakeIntensity = Math.max(camShakeIntensity, intensity);
    camShakeTime = Math.max(camShakeTime, duration);
  }

  // 2. 3D 飄浮金錢數字 (+1,000 翊幣 / -1,500 翊幣) 直接從角色頭頂彈出！
  function spawnFloatingCash(playerId, amount) {
    if (!amount || amount === 0) return;
    const obj = playerMeshes[playerId];
    if (!obj || !obj.visible) return;
    const isPos = amount > 0;
    const txt = `${isPos ? '+' : '-'}${Math.abs(Math.round(amount)).toLocaleString()} 翊幣`;
    const sp = makeTextSprite(txt, '#ffffff', isPos ? '#10b981' : '#ef4444', true);
    const startX = obj.position.x + (Math.random() - 0.5) * 0.6;
    const startZ = obj.position.z + (Math.random() - 0.5) * 0.6;
    const startY = obj.position.y + 2.5;
    sp.position.set(startX, startY, startZ);
    sp.scale.set(2.5, 0.65, 1);
    boardGroup.add(sp);

    runningAnimations.push({
      t: 0, dur: 1.55,
      update(k) {
        const ease = 1 - Math.pow(1 - k, 3);
        sp.position.y = startY + ease * 3.1;
        sp.material.opacity = k < 0.65 ? 1 : (1 - (k - 0.65) / 0.35);
      },
      done() {
        boardGroup.remove(sp);
        if (sp.material && sp.material.map) sp.material.map.dispose();
        if (sp.material) sp.material.dispose();
      }
    });
  }

  // 3. 3D 角色頭頂即時大表情氣泡
  function showPlayerEmote(playerId, emoji) {
    const obj = playerMeshes[playerId];
    if (!obj || !obj.visible) return;
    const sp = makeTextSprite(emoji, '#101b33', '#ffffff', true);
    const startY = obj.position.y + 2.8;
    sp.position.set(obj.position.x, startY, obj.position.z);
    sp.scale.set(2.1, 1.05, 1);
    boardGroup.add(sp);
    if (SFX.emote) SFX.emote();

    runningAnimations.push({
      t: 0, dur: 3.2,
      update(k) {
        const pObj = playerMeshes[playerId];
        if (pObj) {
          sp.position.x = pObj.position.x;
          sp.position.z = pObj.position.z;
          sp.position.y = pObj.position.y + 2.85 + Math.sin(k * Math.PI * 5) * 0.22;
        }
        const s = k < 0.12 ? (k / 0.12) : (k > 0.85 ? (1 - k) / 0.15 : 1);
        sp.scale.set(2.1 * s, 1.05 * s, 1);
      },
      done() {
        boardGroup.remove(sp);
        if (sp.material && sp.material.map) sp.material.map.dispose();
        if (sp.material) sp.material.dispose();
      }
    });
  }

  // 4. 3D 行動落點預覽發光弧線（起跳前先預告落點！）
  function showMovePreviewArc(fromTileId, toTileId) {
    if (previewArcGroup) {
      boardGroup.remove(previewArcGroup);
      previewArcGroup = null;
    }
    if (fromTileId === toTileId) return;
    const p1 = getTileCoords(fromTileId);
    const p2 = getTileCoords(toTileId);
    const mid = new THREE.Vector3((p1.x + p2.x) / 2, Math.min(8.5, 2.8 + p1.distanceTo(p2) * 0.22), (p1.z + p2.z) / 2);
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(p1.x, p1.y + 0.45, p1.z),
      mid,
      new THREE.Vector3(p2.x, p2.y + 0.45, p2.z)
    );

    const g = new THREE.Group();
    const pts = curve.getPoints(22);
    const dotGeo = new THREE.SphereGeometry(0.14, 6, 6);
    const dotMat = new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.92 });
    pts.forEach((pt, idx) => {
      if (idx % 2 === 0) {
        const d = new THREE.Mesh(dotGeo, dotMat);
        d.position.copy(pt);
        g.add(d);
      }
    });

    // 落點目標閃爍光圈
    const targetRing = new THREE.Mesh(
      new THREE.RingGeometry(0.85, 1.35, 24),
      new THREE.MeshBasicMaterial({ color: 0xfde047, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
    );
    targetRing.rotation.x = -Math.PI / 2;
    targetRing.position.set(p2.x, p2.y + 0.25, p2.z);
    g.add(targetRing);

    boardGroup.add(g);
    previewArcGroup = g;

    runningAnimations.push({
      t: 0, dur: 1.6 * animSpeedMul,
      update(k) {
        const pulse = 1 + Math.sin(k * Math.PI * 6) * 0.16;
        targetRing.scale.set(pulse, pulse, 1);
        const fade = k < 0.75 ? 1 : (1 - (k - 0.75) / 0.25);
        dotMat.opacity = 0.92 * fade;
        targetRing.material.opacity = 0.9 * fade;
      },
      done() {
        boardGroup.remove(g);
        if (previewArcGroup === g) previewArcGroup = null;
      }
    });
  }

  // 5. 全場 3D 動態天氣粒子系統（clear / snow / storm / gold）
  function setWeather(type) {
    weatherType = type || 'clear';
    if (weatherGroup) {
      boardGroup.remove(weatherGroup);
      weatherGroup = null;
    }
    weatherParticles = [];
    if (weatherType === 'clear' || powerSave) return;

    weatherGroup = new THREE.Group();
    const count = weatherType === 'storm' ? 95 : 70;
    const span = ringRadius * 2 + 22;

    const geo = weatherType === 'storm'
      ? new THREE.BoxGeometry(0.06, 0.9, 0.06)
      : (weatherType === 'gold' ? new THREE.BoxGeometry(0.32, 0.18, 0.06) : new THREE.SphereGeometry(0.14, 6, 6));
    const col = weatherType === 'storm' ? 0x7dd3fc : (weatherType === 'gold' ? 0xfbbf24 : 0xffffff);
    const mat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.85 });

    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(
        (Math.random() - 0.5) * span,
        2 + Math.random() * 24,
        (Math.random() - 0.5) * span
      );
      m.userData = {
        vy: weatherType === 'storm' ? (16 + Math.random() * 8) : (2.2 + Math.random() * 2.2),
        vx: weatherType === 'storm' ? -2.2 : (Math.random() - 0.5) * 1.4,
        phase: Math.random() * Math.PI * 2
      };
      weatherGroup.add(m);
      weatherParticles.push(m);
    }
    boardGroup.add(weatherGroup);
  }

  function spawnBarrage(text) {
    const layer = document.getElementById('barrage-layer');
    if (!layer) return;
    const el = document.createElement('div');
    el.className = 'barrage-item';
    el.style.top = (16 + Math.random() * 48) + '%';
    el.textContent = text;
    layer.appendChild(el);
    setTimeout(() => el.remove(), 6600);
  }

  // ========== 自由滑動平移 / 固定 360° 軌道攝影機控制 ==========
  function setPanSensitivity(val) {
    const n = parseFloat(val);
    if (!Number.isFinite(n)) return camPanSens;
    camPanSens = Math.max(0.4, Math.min(2.2, Math.round(n * 10) / 10));
    localStorage.setItem('monopoly_cam_pan_sens', String(camPanSens));
    return camPanSens;
  }
  function getPanSensitivity() { return camPanSens; }

  function setRotSensitivity(val) {
    const n = parseFloat(val);
    if (!Number.isFinite(n)) return camRotSens;
    camRotSens = Math.max(0.5, Math.min(2.0, Math.round(n * 10) / 10));
    localStorage.setItem('monopoly_cam_rot_sens', String(camRotSens));
    return camRotSens;
  }
  function getRotSensitivity() { return camRotSens; }

  // 🕹️ v12.9.0 虛擬輪盤搖桿輸入（nx: 左負右正, ny: 上負下正，對應地面 X/Z 平移軸）
  function setJoystickPan(nx, ny) {
    joyInputX = Math.max(-1, Math.min(1, Number(nx) || 0));
    joyInputY = Math.max(-1, Math.min(1, Number(ny) || 0));
    if (Math.hypot(joyInputX, joyInputY) > 0.12) {
      camGoals = null;
      followingPlayerId = null;
      followActiveTurn = false;
      userControllingCam = true;
      userCameraHoldUntil = Date.now() + 8000;
    } else if (!joyInputX && !joyInputY) {
      userControllingCam = false;
    }
  }

  function panByScreenDelta(dx, dy) {
    const panSpeed = camDist * 0.0018 * camPanSens;
    const sinA = Math.sin(camAzimuth);
    const cosA = Math.cos(camAzimuth);
    // 螢幕右方向量: (cosA, 0, -sinA), 螢幕前方向量: (-sinA, 0, -cosA)
    const moveX = (-dx * cosA - dy * sinA) * panSpeed;
    const moveZ = (dx * sinA - dy * cosA) * panSpeed;
    const panLimit = ringRadius + 44.0;
    targetGoal.x = Math.max(-panLimit, Math.min(panLimit, targetGoal.x + moveX));
    targetGoal.z = Math.max(-panLimit, Math.min(panLimit, targetGoal.z + moveZ));
  }

  function setupControls(canvas) {
    let dragging = false;
    let dragAction = 'orbit'; // 'orbit' | 'pan'
    let moved = false;
    let startX = 0, startY = 0;
    let lastX = 0, lastY = 0;
    let pinchDist = 0;
    let lastMidX = 0, lastMidY = 0;
    let tileLongPressTimer = null;

    function clearTileLongPress() {
      if (tileLongPressTimer) {
        clearTimeout(tileLongPressTimer);
        tileLongPressTimer = null;
      }
    }

    canvas.addEventListener('contextmenu', e => e.preventDefault());

    function onDown(x, y, isSecondary = false) {
      camGoals = null;
      userControllingCam = true;
      dragging = true;
      moved = false;
      startX = x; startY = y;
      lastX = x; lastY = y;
      clearTileLongPress();

      // 遊戲中「長按地塊 450ms」查看該地塊詳細資訊（短按或拖曳不誤觸）
      if (!isSecondary && onTileClickCb) {
        tileLongPressTimer = setTimeout(() => {
          tileLongPressTimer = null;
          if (!dragging || moved) return;
          const rect = canvas.getBoundingClientRect();
          const mouse = new THREE.Vector2(
            ((startX - rect.left) / rect.width) * 2 - 1,
            -((startY - rect.top) / rect.height) * 2 + 1
          );
          raycaster.setFromCamera(mouse, camera);
          const hits = raycaster.intersectObjects(tileMeshes.filter(Boolean));
          if (hits.length > 0) {
            const tid = hits[0].object.userData.tileId;
            dragging = false;
            userControllingCam = false;
            highlightTile(tid);
            onTileClickCb(tid);
          }
        }, 450);
      }

      // 自由模式：左鍵/單指直接自由滑動平移，右鍵旋轉；固定模式：左鍵/單指旋轉，右鍵平移
      if (cameraMode === 'free') {
        dragAction = isSecondary ? 'orbit' : 'pan';
      } else {
        dragAction = isSecondary ? 'pan' : 'orbit';
      }
    }

    function onMove(x, y) {
      if (!dragging) return;
      const dx = x - lastX, dy = y - lastY;
      const moveThreshold = isTouchMobile() ? 12 : 6;
      if (Math.hypot(x - startX, y - startY) > moveThreshold) {
        moved = true;
        followingPlayerId = null;
        followActiveTurn = false;
        clearTileLongPress();
        userCameraHoldUntil = Date.now() + 8000;
      }
      if (dragAction === 'pan') {
        panByScreenDelta(dx, dy);
      } else {
        camAzimuth -= dx * 0.007 * camRotSens;
        camPolar = Math.max(0.32, Math.min(1.32, camPolar - dy * 0.006 * camRotSens));
      }
      lastX = x; lastY = y;
    }

    function onUp(x, y) {
      clearTileLongPress();
      const wasClick = dragging && !moved;
      dragging = false;
      userControllingCam = false;
      if (moved) userCameraHoldUntil = Date.now() + 8000;

      // 🗺️ v9.2.0 3D 棋盤直接選格模式：短按高亮格位立即選取！
      if (wasClick && tilePickState && typeof tilePickState.onPick === 'function') {
        const cx = (typeof x === 'number') ? x : startX;
        const cy = (typeof y === 'number') ? y : startY;
        const rect = canvas.getBoundingClientRect();
        const mouse = new THREE.Vector2(
          ((cx - rect.left) / rect.width) * 2 - 1,
          -((cy - rect.top) / rect.height) * 2 + 1
        );
        raycaster.setFromCamera(mouse, camera);
        const validTileMeshes = tileMeshes.filter(Boolean);
        const pickTargets = tilePickGroup ? [...validTileMeshes, ...tilePickGroup.children] : validTileMeshes;
        const hits = raycaster.intersectObjects(pickTargets);
        const validHit = hits.find(h => h && h.object && h.object.userData && h.object.userData.tileId != null);
        if (validHit) {
          const tid = validHit.object.userData.tileId;
          if (tilePickState.validSet.has(tid)) {
            const cb = tilePickState.onPick;
            stopTilePickMode();
            highlightTile(tid);
            cb(tid);
          }
        }
      }
    }

    canvas.addEventListener('mousedown', e => onDown(e.clientX, e.clientY, e.button === 2 || e.button === 1 || e.shiftKey));
    window.addEventListener('mousemove', e => onMove(e.clientX, e.clientY));
    window.addEventListener('mouseup', e => onUp(e.clientX, e.clientY));
    canvas.addEventListener('wheel', e => {
      camGoals = null;
      userCameraHoldUntil = Date.now() + 8000;
      const maxD = Math.max(68, computeFitDist() * 1.35);
      camDist = Math.max(10, Math.min(maxD, camDist + e.deltaY * 0.025 * camRotSens));
    }, { passive: true });

    let wasPinching = false;
    let twoFingerMode = null; // null | 'zoom' | 'pan'
    let pinchAccum = 0;
    let panAccum = 0;

    canvas.addEventListener('touchstart', e => {
      if (e.touches.length === 1 && !wasPinching) {
        onDown(e.touches[0].clientX, e.touches[0].clientY, false);
      } else if (e.touches.length >= 2) {
        wasPinching = true;
        twoFingerMode = null;
        pinchAccum = 0;
        panAccum = 0;
        clearTileLongPress();
        camGoals = null;
        followingPlayerId = null;
        followActiveTurn = false;
        userControllingCam = true;
        userCameraHoldUntil = Date.now() + 8000;
        dragging = false;
        pinchDist = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
        lastMidX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
        lastMidY = (e.touches[0].clientY + e.touches[1].clientY) / 2;
      }
    }, { passive: true });

    canvas.addEventListener('touchmove', e => {
      if (e.touches.length === 1 && !wasPinching) {
        onMove(e.touches[0].clientX, e.touches[0].clientY);
      } else if (e.touches.length === 2) {
        wasPinching = true;
        const d = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
        const midX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
        const midY = (e.touches[0].clientY + e.touches[1].clientY) / 2;
        const dd = d - pinchDist;
        const mdx = midX - lastMidX;
        const mdy = midY - lastMidY;

        // 🛡️ v12.9.0 雙指防抖分流：先判定玩家意圖是「捏合縮放」還是「雙指平移」，避免畫面一邊縮放一邊亂飄！
        pinchAccum += Math.abs(dd);
        panAccum += Math.hypot(mdx, mdy);
        if (!twoFingerMode && (pinchAccum > 9 || panAccum > 9)) {
          twoFingerMode = (pinchAccum > panAccum * 1.15) ? 'zoom' : 'pan';
        }

        if (twoFingerMode === 'zoom' || (!twoFingerMode && Math.abs(dd) > 2.5)) {
          const maxD = Math.max(68, computeFitDist() * 1.35);
          camDist = Math.max(10, Math.min(maxD, camDist - dd * 0.075 * camRotSens));
        }
        if (twoFingerMode === 'pan' || (!twoFingerMode && Math.hypot(mdx, mdy) > 2.5)) {
          if (cameraMode === 'free') {
            camAzimuth -= mdx * 0.006 * camRotSens;
            camPolar = Math.max(0.32, Math.min(1.32, camPolar - mdy * 0.005 * camRotSens));
          } else {
            panByScreenDelta(mdx, mdy);
          }
        }
        pinchDist = d;
        lastMidX = midX;
        lastMidY = midY;
      }
    }, { passive: true });

    canvas.addEventListener('touchend', e => {
      if (!wasPinching && e.changedTouches.length === 1) {
        onUp(e.changedTouches[0].clientX, e.changedTouches[0].clientY);
      } else {
        clearTileLongPress();
      }
      if (e.touches.length === 0) {
        wasPinching = false;
        twoFingerMode = null;
        dragging = false;
        userControllingCam = false;
      }
    }, { passive: true });
  }

  function setCameraMode(mode) {
    cameraMode = mode === 'free' ? 'free' : 'fixed';
    return cameraMode;
  }
  function toggleCameraMode() {
    cameraMode = cameraMode === 'free' ? 'fixed' : 'free';
    return cameraMode;
  }
  function getCameraMode() { return cameraMode; }

  function rotateStep(deg) {
    camGoals = null;
    camAzimuth += (deg * Math.PI) / 180;
  }
  function togglePitch() {
    camGoals = null;
    lowPitch = !lowPitch;
    camPolar = lowPitch ? 1.18 : getDefaultPolar();
  }
  // 🎬 開局 3D 高空螺旋俯衝運鏡（從正上方高空 180° 螺旋俯衝降落，單機／線上全體玩家同步演出！）
  function playIntroFlyover() {
    return new Promise((resolve) => {
      userCameraHoldUntil = 0;
      userControllingCam = false;
      camGoals = null;
      const fitD = computeFitDist();
      const defP = getDefaultPolar();
      const startAz = -Math.PI;
      const endAz = 0;
      const startPolar = 0.12;
      const startDist = fitD * 1.92;

      camAzimuth = startAz;
      camPolar = startPolar;
      camDist = startDist;
      camTarget.set(0, 18, 0);
      targetGoal.set(0, 18, 0);

      spawn2DCenterEmblem('👑', '社會底層逆襲成為聚富第上流人士之翊幣吖吖賺麻了版・降臨星環！', 'linear-gradient(135deg,#fbbf24,#2563eb)');
      spawnParticles(new THREE.Vector3(0, 4, 0), 0xffd700, 22);

      runningAnimations.push({
        t: 0, dur: 2.25,
        update(k) {
          if (userControllingCam) {
            this.t = this.dur;
            return;
          }
          const ease = 1 - Math.pow(1 - k, 3);
          camAzimuth = startAz + (endAz - startAz) * ease;
          camPolar = startPolar + (defP - startPolar) * ease;
          camDist = startDist + (fitD - startDist) * ease;
          const yOff = (1 - ease) * 18;
          camTarget.set(0, yOff, 0);
          targetGoal.set(0, yOff, 0);
        },
        done() {
          if (!userControllingCam) {
            camAzimuth = endAz;
            camPolar = defP;
            camDist = fitD;
            camTarget.set(0, 0, 0);
            targetGoal.set(0, 0, 0);
          }
          resolve();
        }
      });
    });
  }

  // 嚴格等待場上所有 3D 動畫與 2D 特效完全播完（最多等 maxWaitMs 防卡死）
  function waitForAnimations(maxWaitMs = 3800) {
    return new Promise((resolve) => {
      const start = Date.now();
      const check = () => {
        if ((runningAnimations.length === 0 && active2DFxCount === 0) || Date.now() - start >= maxWaitMs) {
          resolve();
        } else {
          setTimeout(check, 80);
        }
      };
      check();
    });
  }

  // 一鍵將鏡頭飛向指定 3D 地塊並高亮
  function focusOnTile(tileId, preserveFollow = false) {
    if (!preserveFollow) {
      followingPlayerId = null;
      followActiveTurn = false;
    }
    const p = getTileCoords(tileId);
    if (!p) return;
    if (!preserveFollow) userCameraHoldUntil = Date.now() + 8000;
    targetGoal.set(p.x, 0.5, p.z);
    camGoals = { azimuth: camAzimuth, polar: 0.78, dist: 20 };
    highlightTile(tileId);
    playShockwave(tileId, 0xffd700);
  }

  // 🏝️ v12.8.0 平滑移鏡並完整框住指定浮空島（供賭場／中央銀行關閉面板直接點擊 3D 地塊選擇！）
  function focusOnIsland(realmName) {
    let cx = 0, cz = 0;
    if (islandCenters && islandCenters[realmName]) {
      cx = islandCenters[realmName].x;
      cz = islandCenters[realmName].z;
    } else {
      const rTiles = mapTiles.filter(t => t && t.realm === realmName);
      if (rTiles.length === 0) return;
      rTiles.forEach(t => { cx += (t.x || 0); cz += (t.z || 0); });
      cx /= rTiles.length;
      cz /= rTiles.length;
    }
    followingPlayerId = null;
    followActiveTurn = false;
    userCameraHoldUntil = Date.now() + 10000;
    targetGoal.set(cx, 0.8, cz);
    const aspect = Math.max(0.45, window.innerWidth / Math.max(1, window.innerHeight));
    const islandDist = aspect < 0.75 ? 46 : 34;
    camGoals = { azimuth: camAzimuth, polar: 0.62, dist: islandDist };
  }

  // 🎥 v11.4.0 平滑移鏡至指定玩家或地塊並等待到位，供逐一循序演出使用（不刺眼跳鏡！）
  function focusTargetSmooth({ playerId = null, tileId = null, waitMs = 680 } = {}) {
    return new Promise((resolve) => {
      let pt = null;
      if (playerId != null && playerMeshes[playerId] && (playerMeshes[playerId].visible || playerMeshes[playerId].userData.isAnimating)) {
        const pm = playerMeshes[playerId];
        pt = { x: pm.position.x, y: Math.max(0.5, pm.position.y * 0.25 + 0.5), z: pm.position.z };
      } else if (tileId != null) {
        const tc = getTileCoords(tileId);
        if (tc) {
          pt = { x: tc.x, y: 0.5, z: tc.z };
          highlightTile(tileId);
        }
      }
      if (!pt) { resolve(); return; }
      camGoals = null;
      followingPlayerId = null;
      followActiveTurn = false;
      userCameraHoldUntil = Date.now() + Math.max(2500, waitMs + 1200);
      targetGoal.set(pt.x, pt.y, pt.z);
      const dur = Math.max(0.28, Math.min(1.1, (waitMs / 1000) * animSpeedMul));
      runningAnimations.push({
        t: 0, dur,
        update() { targetGoal.set(pt.x, pt.y, pt.z); },
        done() { resolve(); }
      });
    });
  }

  function resetCamera() {
    followingPlayerId = null;
    followActiveTurn = false;
    lowPitch = false;
    userCameraHoldUntil = 0;
    userControllingCam = false;
    targetGoal.set(0, 0, 0);
    camGoals = { azimuth: 0, polar: getDefaultPolar(), dist: computeFitDist() };
  }

  // 主渲染迴圈
  let lastTime = performance.now();
  function animate() {
    requestAnimationFrame(animate);
    if (pageHidden) return; // 切到背景或鎖屏時完全停止渲染，0% 耗電與發熱！

    const now = performance.now();
    // 智慧動態幀率溫控：有動畫／拖曳時流暢運行，靜止等待時自動降頻省電降溫！
    const joyActive = (Math.hypot(joyInputX, joyInputY) > 0.12) || (Math.hypot(joyVelX, joyVelZ) > 0.05);
    const isActiveMotion = runningAnimations.length > 0 || particles.length > 0 ||
      userControllingCam || joyActive || camGoals !== null || followingPlayerId !== null || camShakeTime > 0;
    const targetFps = qualityMode === 'eco'
      ? (isActiveMotion ? 24 : 12)
      : (qualityMode === 'balanced' ? (isActiveMotion ? 36 : 18) : (isActiveMotion ? 60 : 32));
    const minInterval = 1000 / targetFps;
    if (now - lastRenderTime < minInterval) return;
    lastRenderTime = now;

    const dt = Math.min(0.08, (now - lastTime) / 1000);
    lastTime = now;

    // 執行佇列動畫（含防呆捕獲，確保任何特效例外絕不卡死角色移動！）
    for (let i = runningAnimations.length - 1; i >= 0; i--) {
      const a = runningAnimations[i];
      a.t += dt;
      const k = Math.min(1, a.t / Math.max(0.001, a.dur || 0.001));
      try {
        if (a.update) a.update(k);
      } catch (animErr) {
        console.warn('Board3D animation update error:', animErr);
      }
      if (k >= 1) {
        runningAnimations.splice(i, 1);
        try {
          if (a.done) a.done();
        } catch (doneErr) {
          console.warn('Board3D animation done error:', doneErr);
        }
      }
    }

    // 粒子更新
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.vel.y -= 0.012;
      p.mesh.position.add(p.vel);
      p.life -= dt * 1.4;
      p.mesh.scale.setScalar(Math.max(0.01, p.life));
      if (p.life <= 0) {
        scene.remove(p.mesh);
        particles.splice(i, 1);
      }
    }

    animClock += dt;

    // 動態海面波光流動、浪花呼吸與 3D 動態天氣粒子
    if (oceanMesh && !powerSave) {
      oceanMesh.position.y = -2.2 + Math.sin(animClock * 1.4) * 0.14;
      if (oceanTex) {
        oceanTex.offset.x += dt * 0.08;
        oceanTex.offset.y += dt * 0.05;
      }
    }
    if (foamRing && !powerSave) {
      const fScale = 1 + Math.sin(animClock * 2.0) * 0.025;
      foamRing.scale.set(fScale, fScale, 1);
      foamRing.material.opacity = 0.25 + (Math.sin(animClock * 2.0) + 1) * 0.12;
    }
    if (weatherParticles.length > 0 && !powerSave) {
      weatherParticles.forEach(wp => {
        wp.position.y -= wp.userData.vy * dt;
        wp.position.x += (wp.userData.vx + Math.sin(animClock * 2 + wp.userData.phase) * 0.6) * dt;
        if (weatherType === 'gold') wp.rotation.y += dt * 3.5;
        if (wp.position.y < -1) wp.position.y = 24 + Math.random() * 4;
      });
      if (weatherType === 'storm') {
        lightningCooldown -= dt;
        if (lightningCooldown <= 0) {
          lightningCooldown = 4.5 + Math.random() * 5;
          spawn2DFlash('rgba(220, 238, 255, 0.42)');
        }
      }
    }
    // 天使與惡魔 3D 角色展翅懸浮動畫
    if (angelGuardian) {
      angelGuardian.position.y = angelGuardian.userData.baseY + Math.sin(animClock * 2.4) * 0.24;
      const flapA = Math.sin(animClock * 4.5) * 0.24;
      angelGuardian.userData.wingL.rotation.y = flapA;
      angelGuardian.userData.wingR.rotation.y = -flapA;
    }
    if (demonGuardian) {
      demonGuardian.position.y = demonGuardian.userData.baseY + Math.sin(animClock * 2.8 + 1.2) * 0.26;
      const flapD = Math.sin(animClock * 5.2) * 0.28;
      demonGuardian.userData.wingL.rotation.y = flapD;
      demonGuardian.userData.wingR.rotation.y = -flapD;
    }
    if (miniTrain) {
      trainAngle += dt * 0.65;
      miniTrain.position.set(Math.cos(trainAngle) * 5.25, 0.12, Math.sin(trainAngle) * 5.25);
      miniTrain.rotation.y = -trainAngle;
    }
    if (mansionGoldEmblem) mansionGoldEmblem.rotation.y += dt * 1.8;
    if (angelSunHalo && !powerSave) angelSunHalo.rotation.z += dt * 0.7;
    if (realmPortalGates.length > 0 && !powerSave) {
      realmPortalGates.forEach(g => {
        if (g.userData.outerRing) g.userData.outerRing.rotation.z += dt * 1.3;
        if (g.userData.outerRing2) g.userData.outerRing2.rotation.z += dt * 1.3;
        if (g.userData.innerRing) g.userData.innerRing.rotation.z -= dt * 2.1;
      });
    }
    if (bridgePulses.length > 0 && !powerSave) {
      bridgePulses.forEach(pm => {
        pm.userData.t = (pm.userData.t + dt * pm.userData.speed) % 1;
        pm.position.lerpVectors(pm.userData.start, pm.userData.end, pm.userData.t);
        pm.position.y = 0.55 + Math.sin(pm.userData.t * Math.PI) * 0.45;
        pm.rotation.y += dt * 4;
      });
    }
    if (hellLavaLight && !powerSave) hellLavaLight.intensity = 1.65 + Math.sin(animClock * 4.2) * 0.45;
    if (hellEmbers.length > 0 && !powerSave) {
      hellEmbers.forEach(em => {
        em.position.y += em.userData.speed * dt;
        em.rotation.y += dt * 3;
        if (em.position.y > 8.5) em.position.y = 0.6;
      });
    }
    if (mansionGoldSparks.length > 0 && !powerSave) {
      mansionGoldSparks.forEach(spk => {
        spk.userData.ang += dt * 0.9;
        spk.position.x = Math.cos(spk.userData.ang) * spk.userData.rad;
        spk.position.z = Math.sin(spk.userData.ang) * spk.userData.rad;
        spk.position.y += spk.userData.speed * dt;
        spk.rotation.y += dt * 3.5;
        if (spk.position.y > 7.8) spk.position.y = 0.8;
      });
    }
    Object.values(houseMeshes).forEach((hm) => {
      if (hm.userData && hm.userData.crownRing) {
        hm.userData.crownRing.rotation.z += dt * 1.4;
      }
    });
    Object.values(poopMeshes).forEach((pm) => {
      if (pm.userData && pm.userData.fumes) {
        pm.userData.fumes.forEach(f => {
          f.position.y = f.userData.baseY + Math.sin(animClock * 3.2 + f.userData.phase) * 0.14;
        });
      }
    });
    Object.values(deityMeshes).forEach((dm, i) => {
      if (!dm || !dm.userData) return;
      const ud = dm.userData;
      const bob = Math.sin(animClock * 3.2 + i * 1.3) * 0.16;
      if (ud.ownerId != null && playerMeshes[ud.ownerId]) {
        const host = playerMeshes[ud.ownerId];
        dm.visible = host.visible || Boolean(host.userData && host.userData.isAnimating);
        const tx = host.position.x + Math.cos(animClock * 1.1 + i) * 0.98;
        const tz = host.position.z + Math.sin(animClock * 1.1 + i) * 0.98;
        const ty = host.position.y + 0.62 + bob;
        dm.position.x += (tx - dm.position.x) * Math.min(1, dt * 8.5);
        dm.position.z += (tz - dm.position.z) * Math.min(1, dt * 8.5);
        dm.position.y += (ty - dm.position.y) * Math.min(1, dt * 8.5);
      } else {
        dm.position.y = (ud.baseY || 0.25) + bob;
      }
      if (!powerSave) {
        if (Array.isArray(ud.spinParts)) {
          ud.spinParts.forEach(sp => {
            if (sp.axis === 'x') sp.mesh.rotation.x += dt * sp.speed;
            else if (sp.axis === 'y') sp.mesh.rotation.y += dt * sp.speed;
            else sp.mesh.rotation.z += dt * sp.speed;
          });
        }
        if (Array.isArray(ud.orbitParts)) {
          ud.orbitParts.forEach(op => {
            const ang = animClock * op.speed + op.phase;
            op.mesh.position.set(Math.cos(ang) * op.r, op.y + Math.sin(ang * 1.8) * 0.12, Math.sin(ang) * op.r);
            op.mesh.rotation.y += dt * 2.5;
          });
        }
        if (Array.isArray(ud.pulseParts)) {
          ud.pulseParts.forEach(pp => {
            if (pp.mode === 'swayZ') pp.mesh.rotation.z = Math.sin(animClock * pp.speed) * pp.amp;
            else pp.mesh.scale.setScalar(1 + Math.sin(animClock * pp.speed) * pp.amp);
          });
        }
        if (ud.wingL && ud.wingR) {
          const fl = Math.sin(animClock * 6.0) * 0.35;
          ud.wingL.rotation.z = 0.2 + fl;
          ud.wingR.rotation.z = -0.2 - fl;
        }
      }
    });

    // 發財樹微旋轉與金光飄升
    if (treeGroup) treeGroup.rotation.y += dt * 0.3;
    if (!powerSave) {
      treeAuraParticles.forEach(p => {
        p.position.y += dt * p.userData.speed;
        p.userData.ang += dt * 0.5;
        p.position.x = Math.cos(p.userData.ang) * p.userData.rad;
        p.position.z = Math.sin(p.userData.ang) * p.userData.rad;
        if (p.position.y > 5.8) p.position.y = 0.5;
      });
      clouds.forEach(c => {
        c.position.x += dt * c.userData.speed;
        if (c.position.x > c.userData.limit) c.position.x = -c.userData.limit;
      });
      portalRings.forEach(r => {
        r.rotation.z += dt * 1.4;
        const s = 1 + Math.sin(animClock * 3) * 0.08;
        r.scale.set(s, s, 1);
      });
    }
    // 🎬 v14.2.1 地標核心動態演出於省電模式下亦保持運行（僅降幀率，不再靜止凍結賭場／銀行／神廟／起點動畫！）
    landmarkAnimItems.forEach(it => {
      const ph = it.phase || 0;
      if (it.kind === 'spinY') it.mesh.rotation.y += dt * it.speed;
      else if (it.kind === 'spinZ') it.mesh.rotation.z += dt * it.speed;
      else if (it.kind === 'spinX') it.mesh.rotation.x += dt * it.speed;
      else if (it.kind === 'bob') it.mesh.position.y = it.baseY + Math.sin(animClock * it.speed + ph) * it.amp;
      else if (it.kind === 'pulse') {
        if (!it._bs) it._bs = { x: it.mesh.scale.x || 1, y: it.mesh.scale.y || 1, z: it.mesh.scale.z || 1 };
        const mul = 1 + Math.sin(animClock * it.speed + ph) * (it.amp || 0.22);
        it.mesh.scale.set(it._bs.x * mul, it._bs.y * mul, it._bs.z * mul);
      }
      else if (it.kind === 'swayZ') it.mesh.rotation.z = Math.sin(animClock * it.speed + ph) * (it.amp || 0.25);
      else if (it.kind === 'swayX') it.mesh.rotation.x = Math.sin(animClock * it.speed + ph) * (it.amp || 0.25);
      else if (it.kind === 'orbit') {
        const ang = animClock * it.speed + ph;
        const by = it.bobAmp ? Math.sin(animClock * (it.bobSpeed || 2.2) + ph) * it.bobAmp : 0;
        it.mesh.position.set(
          (it.cx || 0) + Math.cos(ang) * (it.radius || 2),
          (it.cy || 0) + by,
          (it.cz || 0) + Math.sin(ang) * (it.radius || 2)
        );
      } else if (it.kind === 'blink') {
        const lo = it.minScale != null ? it.minScale : 0.72;
        const hi = it.maxScale != null ? it.maxScale : 1.32;
        const k = (Math.sin(animClock * it.speed + ph) + 1) * 0.5;
        it.mesh.scale.setScalar(lo + (hi - lo) * k);
      }
    });
    if (focusFrame) {
      const fs = 1 + Math.sin(animClock * 4) * 0.06;
      focusFrame.scale.set(fs, fs, 1);
    }
    if (jailSirenRed && jailSirenBlue) {
      const flash = Math.sin(animClock * 9) > 0;
      jailSirenRed.scale.setScalar(flash ? 1.25 : 0.7);
      jailSirenBlue.scale.setScalar(flash ? 0.7 : 1.25);
    }
    if (activeTurnRing && activeTurnRing.visible) {
      const rs = 1 + Math.sin(animClock * 5) * 0.14;
      activeTurnRing.scale.set(rs, rs, 1);
    }

    // 頒獎台得獎角色歡呼彈跳
    victoryCelebrators.forEach(v => {
      v.obj.position.y = v.baseY + Math.abs(Math.sin(animClock * 4.5 + v.phase)) * 0.42;
    });

    // 🕹️ v12.9.0 虛擬輪盤搖桿：無段變速（內圈微調・外圈高速巡航）＋ 鬆手平順慣性減速！
    const joyMag = Math.hypot(joyInputX, joyInputY);
    if (joyMag > 0.12) {
      const normMag = Math.min(1, (joyMag - 0.12) / 0.88);
      const curve = 0.22 + 0.78 * normMag * normMag;
      const dirX = joyInputX / joyMag;
      const dirY = joyInputY / joyMag;
      const sinA = Math.sin(camAzimuth);
      const cosA = Math.cos(camAzimuth);
      const baseSpd = Math.max(18, camDist * 0.92) * camPanSens * curve;
      // 搖桿向右 (dirX>0) -> 沿螢幕右方 (cosA, -sinA)；搖桿向上 (dirY<0) -> 沿螢幕前方 (-sinA, -cosA)
      joyVelX = (dirX * cosA + dirY * sinA) * baseSpd;
      joyVelZ = (-dirX * sinA + dirY * cosA) * baseSpd;
    } else if (Math.hypot(joyVelX, joyVelZ) > 0.05) {
      const damp = Math.pow(0.015, dt);
      joyVelX *= damp;
      joyVelZ *= damp;
      if (Math.hypot(joyVelX, joyVelZ) <= 0.05) { joyVelX = 0; joyVelZ = 0; }
    }
    if (joyVelX !== 0 || joyVelZ !== 0) {
      const panLimit = ringRadius + 44.0;
      targetGoal.x = Math.max(-panLimit, Math.min(panLimit, targetGoal.x + joyVelX * dt));
      targetGoal.z = Math.max(-panLimit, Math.min(panLimit, targetGoal.z + joyVelZ * dt));
    }

    // 球面攝影機平滑更新
    // 即時動態追蹤：鏡頭鎖定角色時，每幀平滑跟隨移動中的棋子！
    if (followingPlayerId != null && !userControllingCam) {
      const fObj = playerMeshes[followingPlayerId];
      if (fObj && (fObj.visible || fObj.userData.isAnimating)) {
        targetGoal.set(fObj.position.x, Math.max(0.5, fObj.position.y * 0.25 + 0.5), fObj.position.z);
      }
    }
    if (activeTurnRing && activeTurnPlayerId != null) {
      const aObj = playerMeshes[activeTurnPlayerId];
      if (aObj && aObj.visible && !aObj.userData.isAnimating) {
        activeTurnRing.visible = true;
        activeTurnRing.position.set(aObj.position.x, 0.24, aObj.position.z);
      } else {
        activeTurnRing.visible = false;
      }
    }
    camTarget.lerp(targetGoal, followingPlayerId != null ? 0.14 : 0.08);
    if (camGoals) {
      camAzimuth += (camGoals.azimuth - camAzimuth) * 0.07;
      camPolar += (camGoals.polar - camPolar) * 0.07;
      camDist += (camGoals.dist - camDist) * 0.07;
      if (Math.abs(camGoals.dist - camDist) < 0.08 && Math.abs(camGoals.azimuth - camAzimuth) < 0.02) {
        camGoals = null;
      }
    }
    const cx = camTarget.x + camDist * Math.sin(camPolar) * Math.sin(camAzimuth);
    const cy = camTarget.y + camDist * Math.cos(camPolar);
    const cz = camTarget.z + camDist * Math.sin(camPolar) * Math.cos(camAzimuth);
    let sx = 0, sy = 0, sz = 0;
    if (camShakeTime > 0) {
      camShakeTime = Math.max(0, camShakeTime - dt);
      const amt = camShakeIntensity * (camShakeTime > 0 ? 1 : 0);
      sx = (Math.random() - 0.5) * amt;
      sy = (Math.random() - 0.5) * amt;
      sz = (Math.random() - 0.5) * amt;
      if (camShakeTime <= 0) camShakeIntensity = 0;
    }
    camera.position.set(cx + sx, cy + sy, cz + sz);
    camera.lookAt(camTarget);

    // ♟️ v14.1.0 動態 3D 鏡頭法線前移（徹底根除人形／皇冠棋座頭像在任何 360° 視角下穿模，且保留建築遮擋深度！）
    if (camera && playerMeshes) {
      Object.values(playerMeshes).forEach(pm => {
        if (!pm || !pm.visible || !pm.userData) return;
        if (pm.userData.angelAuraGrp && pm.userData.angelAuraGrp.visible && pm.userData.angelBaseRing) {
          pm.userData.angelBaseRing.rotation.z += dt * 1.4;
        }
        if (pm.userData.demonAuraGrp && pm.userData.demonAuraGrp.visible && pm.userData.demonBaseRing) {
          pm.userData.demonBaseRing.rotation.z -= dt * 1.8;
        }
        if (!pm.userData.faceOffsetR || !pm.userData.avatarSprite) return;
        const ay = pm.userData.faceAnchorY || 1.0;
        const rOff = pm.userData.faceOffsetR;
        const dx = camera.position.x - pm.position.x;
        const dy = camera.position.y - (pm.position.y + ay);
        const dz = camera.position.z - pm.position.z;
        const dLen = Math.hypot(dx, dy, dz) || 1;
        const wx = (dx / dLen) * rOff;
        const wy = (dy / dLen) * rOff;
        const wz = (dz / dLen) * rOff;
        const rotY = pm.rotation.y || 0;
        const cosR = Math.cos(-rotY), sinR = Math.sin(-rotY);
        const lx = wx * cosR - wz * sinR;
        const lz = wx * sinR + wz * cosR;
        pm.userData.avatarSprite.position.set(lx, ay + wy, lz);
      });
    }
    renderer.render(scene, camera);
  }

  let tilePickState = null;
  let tilePickGroup = null;

  function stopTilePickMode() {
    tilePickState = null;
    if (tilePickGroup) {
      boardGroup.remove(tilePickGroup);
      tilePickGroup = null;
    }
  }

  function startTilePickMode(validTileIds, colorHex = 0xfbbf24, onPick = null) {
    stopTilePickMode();
    if (!Array.isArray(validTileIds) || validTileIds.length === 0) return;
    tilePickState = {
      validSet: new Set(validTileIds),
      onPick
    };
    tilePickGroup = new THREE.Group();
    const ringGeo = new THREE.RingGeometry(1.15, 1.55, 24);
    const ringMat = new THREE.MeshBasicMaterial({ color: colorHex, side: THREE.DoubleSide, transparent: true, opacity: 0.92 });
    const coneGeo = new THREE.ConeGeometry(0.36, 0.72, 6);
    const coneMat = new THREE.MeshBasicMaterial({ color: colorHex });
    validTileIds.forEach((tid) => {
      const pos = getTileCoords(tid);
      if (!pos) return;
      const isBr = Boolean(mapTiles[tid] && mapTiles[tid].isBranch);
      const ringY = isBr ? 0.48 : 0.24;
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(pos.x, ringY, pos.z);
      ring.userData = { tileId: tid };
      tilePickGroup.add(ring);

      const beacon = new THREE.Mesh(coneGeo, coneMat);
      beacon.rotation.x = Math.PI;
      beacon.position.set(pos.x, ringY + 1.85, pos.z);
      beacon.userData = { tileId: tid };
      tilePickGroup.add(beacon);
    });
    boardGroup.add(tilePickGroup);
  }

  // 👑 v13.8.1 切換聚富第島主・翊比丫丫 3D 模型顯隱狀態（徹底防第 1 回合誤顯示＋取消殘留降臨動畫！）
  function setIslandLordVisible(visible) {
    islandLordVisible = Boolean(visible);
    if (!islandLordVisible) lordArrivalGen++;
    if (islandLordActorGroup) {
      islandLordActorGroup.visible = islandLordVisible;
      islandLordActorGroup.position.set(0, 0, 0);
      islandLordActorGroup.scale.set(1, 1, 1);
      islandLordActorGroup.rotation.set(0, 0, 0);
      islandLordActorGroup.children.forEach(ch => { ch.visible = islandLordVisible; });
    }
    if (islandLordWaitSign) {
      islandLordWaitSign.visible = !islandLordVisible;
    }
  }

  // 👑 v13.8.1 恭迎聚富第島主・翊比丫丫 3D 從天降臨 ＋ 全螢幕紅包雨華麗演出（含世代令牌防跨局殘留！）
  function playIslandLordArrivalAnim(faceUrl, totalPool = 1000) {
    return new Promise((resolve) => {
      const myGen = ++lordArrivalGen;
      islandLordVisible = true;
      if (islandLordWaitSign) islandLordWaitSign.visible = false;

      // 1. 鏡頭平順拉至正北聚富第本島王座前
      const vc = (islandCenters && islandCenters.vault_island) ? islandCenters.vault_island : { x: 0, z: -44 };
      followingPlayerId = null;
      followActiveTurn = false;
      userCameraHoldUntil = Date.now() + 9000;
      targetGoal.set(vc.x, 2.4, vc.z + 3.2);
      const aspect = Math.max(0.45, window.innerWidth / Math.max(1, window.innerHeight));
      camGoals = { azimuth: 0, polar: 0.72, dist: aspect < 0.75 ? 36 : 26 };

      // 2. 黃金天降光柱 ＋ 衝擊波 ＋ 紅包雨 ＋ 全螢幕恭迎島主橫幅
      const daisWorld = new THREE.Vector3(vc.x, 0.5, vc.z + 5.45);
      const skyBeam = new THREE.Mesh(
        new THREE.CylinderGeometry(1.6, 2.4, 26, 20, 1, true),
        new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.72, side: THREE.DoubleSide })
      );
      skyBeam.position.set(daisWorld.x, 13, daisWorld.z);
      boardGroup.add(skyBeam);

      const waveRing = new THREE.Mesh(
        new THREE.RingGeometry(0.8, 1.5, 36),
        new THREE.MeshBasicMaterial({ color: 0xffd700, side: THREE.DoubleSide, transparent: true, opacity: 0.95 })
      );
      waveRing.rotation.x = -Math.PI / 2;
      waveRing.position.set(daisWorld.x, 0.55, daisWorld.z);
      boardGroup.add(waveRing);

      spawn2DFlash('rgba(250, 204, 21, 0.65)');
      spawn2DRain('🧧', 24);
      spawn2DRain('🪙', 16);
      shakeCamera(0.9, 0.5);
      spawnParticles(new THREE.Vector3(daisWorld.x, 2.5, daisWorld.z), 0xffd700, 36);

      const layer = document.getElementById('fx-layer');
      if (layer) {
        const ov = document.createElement('div');
        ov.className = 'fx-lord-arrival';
        const imgHtml = faceUrl
          ? `<img class="fx-lord-portrait" src="${faceUrl}" alt="聚富第島主・翊比丫丫" />`
          : '<div class="fx-lord-portrait" style="display:flex;align-items:center;justify-content:center;font-size:52px;">👑</div>';
        ov.innerHTML = `
          <div class="fx-lord-portrait-wrap">
            <div class="fx-lord-crown">👑</div>
            ${imgHtml}
          </div>
          <div class="fx-lord-banner">👑 恭迎聚富第島主・翊比丫丫 盛大降臨！！</div>
          <div class="fx-lord-sub">🧧 島主自掏腰包狂撒【翊比丫丫紅包】總額 ${Math.round(totalPool).toLocaleString()} 翊幣・全場隨機瓜分！</div>
        `;
        layer.appendChild(ov);
        setTimeout(() => ov.remove(), Math.round(3350 * Math.max(0.65, animSpeedMul)));
      }

      // 3. 3D 島主自高空盤旋降落至紅毯王座
      if (islandLordActorGroup) {
        islandLordActorGroup.visible = true;
        islandLordActorGroup.children.forEach(ch => { ch.visible = true; });
        islandLordActorGroup.position.set(0, 22, 0);
        islandLordActorGroup.scale.set(0.25, 0.25, 0.25);
        islandLordActorGroup.rotation.set(0, Math.PI * 2, 0);
      }

      const descendDur = Math.max(0.95, 1.55 * animSpeedMul);
      let cleanedUp = false;
      const cleanupArrivalVfx = (withImpactFx = true) => {
        if (cleanedUp) return;
        cleanedUp = true;
        if (boardGroup) {
          boardGroup.remove(skyBeam);
          boardGroup.remove(waveRing);
        }
        try { skyBeam.geometry.dispose(); skyBeam.material.dispose(); } catch (_) {}
        try { waveRing.geometry.dispose(); waveRing.material.dispose(); } catch (_) {}
        if (myGen === lordArrivalGen && islandLordActorGroup) {
          islandLordActorGroup.visible = true;
          islandLordActorGroup.children.forEach(ch => { ch.visible = true; });
          islandLordActorGroup.position.set(0, 0, 0);
          islandLordActorGroup.scale.set(1, 1, 1);
          islandLordActorGroup.rotation.set(0, 0, 0);
          if (withImpactFx) {
            shakeCamera(0.55, 0.28);
            spawnParticles(new THREE.Vector3(daisWorld.x, 1.8, daisWorld.z), 0xfde047, 28);
          }
        }
      };

      const animEntry = {
        t: 0,
        dur: descendDur,
        update(k) {
          if (myGen !== lordArrivalGen || cleanedUp) return;
          const ease = 1 - Math.pow(1 - k, 3);
          if (islandLordActorGroup) {
            islandLordActorGroup.position.y = 22 * (1 - ease);
            const sc = 0.25 + 0.75 * ease;
            islandLordActorGroup.scale.set(sc, sc, sc);
            islandLordActorGroup.rotation.y = Math.PI * 2 * (1 - ease);
          }
          skyBeam.rotation.y += 0.14;
          skyBeam.material.opacity = 0.72 * (1 - k * 0.85);
          const ws = 1 + k * 6.5;
          waveRing.scale.set(ws, ws, 1);
          waveRing.material.opacity = 0.95 * (1 - k);
        },
        done() { cleanupArrivalVfx(true); }
      };
      runningAnimations.push(animEntry);

      const totalMs = Math.round(3100 * Math.max(0.65, animSpeedMul));
      setTimeout(() => {
        const idxA = runningAnimations.indexOf(animEntry);
        if (idxA !== -1) runningAnimations.splice(idxA, 1);
        cleanupArrivalVfx(false);
        resolve();
      }, totalMs);
    });
  }

  // 👑 v14.3.0 島主翊比丫丫【迎賓歡呼 3D 動畫】（降臨後進入聚富第本島時於王座舉杖旋轉躍起＋金光環！）
  function playIslandLordGreetAnim() {
    if (!islandLordVisible || !islandLordActorGroup) return;
    const vc = (islandCenters && islandCenters.vault_island) ? islandCenters.vault_island : { x: 0, z: -44 };
    const daisWorld = new THREE.Vector3(vc.x, 0.6, vc.z + 5.45);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.9, 1.55, 32),
      new THREE.MeshBasicMaterial({ color: 0xfde047, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(daisWorld.x, 0.55, daisWorld.z);
    if (boardGroup) boardGroup.add(ring);
    if (!powerSave) spawnParticles(new THREE.Vector3(daisWorld.x, 2.2, daisWorld.z), 0xfde047, 18);

    const dur = Math.max(0.7, 1.05 * animSpeedMul);
    runningAnimations.push({
      t: 0, dur,
      update(k) {
        if (islandLordActorGroup && islandLordVisible) {
          islandLordActorGroup.position.y = Math.sin(k * Math.PI) * 1.45;
          islandLordActorGroup.rotation.y = k * Math.PI * 2;
        }
        const s = 1 + k * 4.2;
        ring.scale.set(s, s, 1);
        ring.material.opacity = 0.9 * (1 - k);
      },
      done() {
        if (boardGroup) boardGroup.remove(ring);
        try { ring.geometry.dispose(); ring.material.dispose(); } catch (_) {}
        if (islandLordActorGroup) {
          islandLordActorGroup.position.y = 0;
          islandLordActorGroup.rotation.y = 0;
        }
      }
    });
  }

  // 🎲 v14.3.0 島主翊比丫丫【隱藏單挑猜拳／比大小 3D＋2D 對決動畫】！
  function playIslandLordDuelAnim({ playerName = '玩家', playerAvatar = '', lordFace = '', myLabel = '✊ 石頭', lordLabel = '✌️ 剪刀', outcome = 'win' } = {}) {
    return new Promise((resolve) => {
      const vc = (islandCenters && islandCenters.vault_island) ? islandCenters.vault_island : { x: 0, z: -44 };
      const daisWorld = new THREE.Vector3(vc.x, 0.6, vc.z + 5.45);
      // 鏡頭拉近正北王座，讓 3D 島主躍起揮杖＋金波四射！
      followingPlayerId = null;
      followActiveTurn = false;
      userCameraHoldUntil = Date.now() + 5000;
      targetGoal.set(vc.x, 2.2, vc.z + 3.4);
      const aspect = Math.max(0.45, window.innerWidth / Math.max(1, window.innerHeight));
      camGoals = { azimuth: 0, polar: 0.72, dist: aspect < 0.75 ? 34 : 24 };

      playIslandLordGreetAnim();
      shakeCamera(outcome === 'win' ? 0.65 : 0.40, 0.30);
      spawn2DFlash(outcome === 'win' ? 'rgba(250, 204, 21, 0.52)' : (outcome === 'draw' ? 'rgba(56, 189, 248, 0.42)' : 'rgba(239, 68, 68, 0.40)'));
      if (outcome === 'win') spawn2DRain('🪙', 16);
      else spawn2DBurst(outcome === 'draw' ? '🤝' : '👑', 12);

      const verdictTxt = outcome === 'win' ? '🏆 單挑大勝・擊敗島主！' : (outcome === 'draw' ? '🤝 勢均力敵・打成平手！' : '👑 島主略勝一籌！');
      const layer = document.getElementById('fx-layer');
      if (layer) {
        const ov = document.createElement('div');
        ov.className = 'fx-lord-duel-ov';
        const pImg = playerAvatar ? `<img class="fx-duel-av" src="${playerAvatar}" alt="${playerName}" />` : '<div class="fx-duel-av" style="display:flex;align-items:center;justify-content:center;font-size:32px;">👤</div>';
        const lImg = lordFace ? `<img class="fx-duel-av" src="${lordFace}" alt="島主翊比丫丫" />` : '<div class="fx-duel-av" style="display:flex;align-items:center;justify-content:center;font-size:32px;">👑</div>';
        ov.innerHTML = `
          <div class="fx-lord-duel-stage">
            <div class="fx-duel-side left">${pImg}<div class="fx-duel-name">${playerName}</div><div class="fx-duel-move">${myLabel}</div></div>
            <div class="fx-duel-vs">VS</div>
            <div class="fx-duel-side right">${lImg}<div class="fx-duel-name">👑 島主・翊比丫丫</div><div class="fx-duel-move">${lordLabel}</div></div>
          </div>
          <div class="fx-duel-verdict">${verdictTxt}</div>
        `;
        layer.appendChild(ov);
        setTimeout(() => ov.remove(), Math.round(2050 * Math.max(0.65, animSpeedMul)));
      }
      if (!powerSave) spawnParticles(new THREE.Vector3(daisWorld.x, 2.5, daisWorld.z), outcome === 'win' ? 0xffd700 : 0x38bdf8, 26);

      setTimeout(() => resolve(), Math.round(1850 * Math.max(0.65, animSpeedMul)));
    });
  }

  // 📜 v14.3.0 島主翊比丫丫【第 15/20/25… 回合治世敕令 3D＋2D 聖諭動畫】！
  function playIslandLordDecreeAnim(faceUrl, headline = '島主頒布治世敕令！', subline = '') {
    return new Promise((resolve) => {
      const vc = (islandCenters && islandCenters.vault_island) ? islandCenters.vault_island : { x: 0, z: -44 };
      const daisWorld = new THREE.Vector3(vc.x, 0.6, vc.z + 5.45);
      followingPlayerId = null;
      followActiveTurn = false;
      userCameraHoldUntil = Date.now() + 6000;
      targetGoal.set(vc.x, 2.5, vc.z + 3.2);
      const aspect = Math.max(0.45, window.innerWidth / Math.max(1, window.innerHeight));
      camGoals = { azimuth: 0, polar: 0.72, dist: aspect < 0.75 ? 36 : 26 };

      playIslandLordGreetAnim();
      spawn2DFlash('rgba(250, 204, 21, 0.50)');
      spawn2DRain('📜', 12);
      spawn2DRain('✨', 14);
      shakeCamera(0.55, 0.32);

      const wave = new THREE.Mesh(
        new THREE.RingGeometry(1.1, 1.9, 36),
        new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.95 })
      );
      wave.rotation.x = -Math.PI / 2;
      wave.position.set(daisWorld.x, 0.6, daisWorld.z);
      if (boardGroup) boardGroup.add(wave);
      runningAnimations.push({
        t: 0, dur: Math.max(0.85, 1.2 * animSpeedMul),
        update(k) {
          const s = 1 + k * 6.0;
          wave.scale.set(s, s, 1);
          wave.material.opacity = 0.95 * (1 - k);
        },
        done() {
          if (boardGroup) boardGroup.remove(wave);
          try { wave.geometry.dispose(); wave.material.dispose(); } catch (_) {}
        }
      });

      const layer = document.getElementById('fx-layer');
      if (layer) {
        const ov = document.createElement('div');
        ov.className = 'fx-lord-decree-ov';
        const imgHtml = faceUrl
          ? `<img class="fx-lord-portrait" src="${faceUrl}" alt="聚富第島主・翊比丫丫" />`
          : '<div class="fx-lord-portrait" style="display:flex;align-items:center;justify-content:center;font-size:48px;">👑</div>';
        ov.innerHTML = `
          <div class="fx-lord-portrait-wrap" style="width:108px;height:108px;">
            <div class="fx-lord-crown" style="font-size:28px;top:-22px;">👑</div>
            ${imgHtml}
          </div>
          <div class="fx-lord-banner" style="font-size:19px;">📜 ${headline}</div>
          ${subline ? `<div class="fx-lord-sub">${subline}</div>` : ''}
        `;
        layer.appendChild(ov);
        setTimeout(() => ov.remove(), Math.round(2550 * Math.max(0.65, animSpeedMul)));
      }
      setTimeout(() => resolve(), Math.round(2300 * Math.max(0.65, animSpeedMul)));
    });
  }

  // 👑 v15.1.0 蛋黃奇觀 3D 持有者領主顯示（代表色光環＋光幕柱＋圓形頭像領主浮牌＋≥2 棟財閥共鳴金色弧線！）
  function makePrimeOwnerBadgeTexture(avatarUrl, ownerName, ownerColor, statusIcon = '') {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 176;
    const ctx = c.getContext('2d');
    const drawBadge = (imgObj) => {
      ctx.clearRect(0, 0, 512, 176);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
      ctx.beginPath();
      if (typeof ctx.roundRect === 'function') {
        ctx.roundRect(12, 18, 488, 140, 70);
      } else {
        const x = 12, y = 18, w = 488, h = 140, r = 70;
        ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
        ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
        ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
        ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
      }
      ctx.fill();
      ctx.lineWidth = 8; ctx.strokeStyle = ownerColor || '#facc15'; ctx.stroke();
      ctx.save();
      ctx.beginPath(); ctx.arc(84, 88, 56, 0, Math.PI * 2); ctx.closePath(); ctx.clip();
      if (imgObj) {
        const sw = imgObj.naturalWidth || imgObj.width || 128;
        const sh = imgObj.naturalHeight || imgObj.height || 128;
        const minS = Math.min(sw, sh) || 1;
        ctx.drawImage(imgObj, (sw - minS) / 2, (sh - minS) / 2, minS, minS, 28, 32, 112, 112);
      } else {
        ctx.fillStyle = ownerColor || '#facc15'; ctx.fillRect(28, 32, 112, 112);
      }
      ctx.restore();
      ctx.beginPath(); ctx.arc(84, 88, 57, 0, Math.PI * 2);
      ctx.lineWidth = 7; ctx.strokeStyle = '#fde047'; ctx.stroke();
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fef08a';
      ctx.font = '900 44px "Noto Sans TC", "Microsoft JhengHei", sans-serif';
      const titleStr = `${statusIcon ? statusIcon + ' ' : ''}${String(ownerName || '地主').slice(0, 7)}`;
      ctx.fillText(titleStr, 158, 72, 325);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '800 28px "Noto Sans TC", "Microsoft JhengHei", sans-serif';
      ctx.fillText('👑 蛋黃奇觀領主', 160, 120, 320);
    };
    drawBadge(null);
    const tex = new THREE.CanvasTexture(c);
    if (avatarUrl) {
      const img = new Image();
      if (!String(avatarUrl).startsWith('data:')) img.crossOrigin = 'anonymous';
      const onReady = () => { drawBadge(img); tex.needsUpdate = true; };
      img.onload = onReady;
      img.src = avatarUrl;
      if (img.complete && (img.naturalWidth > 0 || img.width > 0)) onReady();
    }
    return tex;
  }

  function syncPrimeOwners(boardState, players) {
    if (!boardGroup || !Array.isArray(mapTiles) || !boardState || !Array.isArray(players) || !isRealmVisible3D('prime')) return;
    const pTiles = mapTiles.filter(t => t && t.type === 'prime_buff');
    const sig = pTiles.map(t => {
      const bs = boardState[t.id];
      if (!bs || bs.owner == null || bs.destroyed) return `${t.id}:-`;
      const ow = players[bs.owner];
      return `${t.id}:${bs.owner}:${bs.mortgaged ? 1 : 0}:${bs.armorBroken ? 1 : 0}:${ow ? ow.name : ''}:${ow ? ow.color : ''}`;
    }).join('|');
    if (sig === lastPrimeOwnerSig && primeOwnerGroup) return;
    lastPrimeOwnerSig = sig;

    if (primeOwnerGroup) {
      primeOwnerGroup.traverse(ch => {
        if (ch.geometry) { try { ch.geometry.dispose(); } catch (_) {} }
        if (ch.material) {
          const ms = Array.isArray(ch.material) ? ch.material : [ch.material];
          ms.forEach(m => {
            if (!m) return;
            if (m.map) { try { m.map.dispose(); } catch (_) {} }
            try { m.dispose(); } catch (_) {}
          });
        }
      });
      boardGroup.remove(primeOwnerGroup);
      primeOwnerGroup = null;
    }

    primeOwnerGroup = new THREE.Group();
    const byOwner = {};
    const hasVaultArmor = (ownerId) => pTiles.some(t => t.buffType === 'tax_free' && boardState[t.id] && boardState[t.id].owner === ownerId && !boardState[t.id].destroyed && !boardState[t.id].mortgaged);

    pTiles.forEach(t => {
      const bs = boardState[t.id];
      if (!bs || bs.owner == null || bs.destroyed) return;
      const ow = players[bs.owner];
      if (!ow) return;
      const lm = landmarkMeshes[t.id];
      const basePos = (lm && lm.userData && lm.userData.basePos) ? lm.userData.basePos : getTileCoords(t.id);
      if (!basePos) return;
      byOwner[ow.id] = byOwner[ow.id] || [];
      byOwner[ow.id].push(basePos);

      const owCol = new THREE.Color(ow.color || '#facc15');
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.55, 0.11, 8, 28),
        new THREE.MeshBasicMaterial({ color: owCol })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.set(basePos.x, 0.30, basePos.z);
      primeOwnerGroup.add(ring);

      const pillar = new THREE.Mesh(
        new THREE.CylinderGeometry(1.18, 1.48, 3.8, 16, 1, true),
        new THREE.MeshBasicMaterial({ color: owCol, transparent: true, opacity: bs.mortgaged ? 0.08 : 0.16, side: THREE.DoubleSide })
      );
      pillar.position.set(basePos.x, 2.05, basePos.z);
      primeOwnerGroup.add(pillar);

      const stIcon = bs.mortgaged ? '🏦' : (hasVaultArmor(ow.id) ? (bs.armorBroken ? '💔' : '🛡️') : '');
      const bTex = makePrimeOwnerBadgeTexture(ow.avatar, ow.name, ow.color, stIcon);
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: bTex, transparent: true, depthTest: false }));
      sp.position.set(basePos.x, 4.45, basePos.z);
      sp.scale.set(3.25, 1.12, 1);
      primeOwnerGroup.add(sp);
    });

    Object.entries(byOwner).forEach(([oidStr, pts]) => {
      if (pts.length < 2) return;
      const ow = players[parseInt(oidStr, 10)];
      const arcCol = new THREE.Color((ow && ow.color) || '#fde047');
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i];
        const b = pts[(i + 1) % pts.length];
        if (pts.length === 2 && i > 0) break;
        const mid = new THREE.Vector3((a.x + b.x) / 2, 3.85, (a.z + b.z) / 2);
        const curve = new THREE.QuadraticBezierCurve3(
          new THREE.Vector3(a.x, 1.65, a.z),
          mid,
          new THREE.Vector3(b.x, 1.65, b.z)
        );
        const tube = new THREE.Mesh(
          new THREE.TubeGeometry(curve, 18, 0.09, 6, false),
          new THREE.MeshBasicMaterial({ color: arcCol, transparent: true, opacity: 0.72 })
        );
        primeOwnerGroup.add(tube);
      }
    });

    boardGroup.add(primeOwnerGroup);
  }

  // 👼😈 v15.5.0 天堂／地獄劇院級入場儀式動畫（通天光柱＋衝擊波＋粒子雨＋專屬音效！）
  function playRealmCeremony(realm, playerId, opts = {}) {
    return new Promise((resolve) => {
      const pObj = playerMeshes[playerId];
      const cx = pObj ? pObj.position.x : (islandCenters[realm] ? islandCenters[realm].x : 0);
      const cz = pObj ? pObj.position.z : (islandCenters[realm] ? islandCenters[realm].z : 0);
      const isRich = (realm === 'rich');
      const dur = 1.15 * animSpeedMul;

      if (opts.isClash) {
        if (SFX.riftClash) SFX.riftClash();
        shakeCamera(0.75, 0.35);
        spawn2DFlash('rgba(168, 85, 247, 0.42)');
        spawn2DRain('⚡', 14);
      } else if (isRich) {
        if (opts.isUpgrade && SFX.angelBlessing) SFX.angelBlessing();
        else if (SFX.angelEnter) SFX.angelEnter();
        spawn2DFlash('rgba(254, 240, 138, 0.38)');
        spawn2DRain('🪶', 12);
        spawn2DRain('✨', 12);
      } else {
        if (opts.isUpgrade && SFX.demonCurse) SFX.demonCurse();
        else if (SFX.demonEnter) SFX.demonEnter();
        shakeCamera(0.65, 0.32);
        spawn2DFlash('rgba(239, 68, 68, 0.36)');
        spawn2DRain('🔥', 14);
      }

      const colHex = opts.isClash ? 0xc084fc : (isRich ? 0xfde047 : 0xef4444);
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(1.1, 2.2, 16, 18, 1, true),
        new THREE.MeshBasicMaterial({ color: colHex, transparent: true, opacity: 0.58, side: THREE.DoubleSide })
      );
      beam.position.set(cx, 8, cz);
      boardGroup.add(beam);

      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.6, 1.3, 32),
        new THREE.MeshBasicMaterial({ color: colHex, transparent: true, opacity: 0.92, side: THREE.DoubleSide })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(cx, 0.45, cz);
      boardGroup.add(ring);

      if (!powerSave) spawnParticles(new THREE.Vector3(cx, 1.6, cz), colHex, 18);

      runningAnimations.push({
        t: 0, dur,
        update(k) {
          beam.material.opacity = Math.max(0, 0.58 * (1 - k));
          beam.scale.set(1 + k * 0.45, 1, 1 + k * 0.45);
          ring.scale.setScalar(1 + k * 4.5);
          ring.material.opacity = Math.max(0, 0.92 * (1 - k));
        },
        done() {
          boardGroup.remove(beam); boardGroup.remove(ring);
          if (beam.geometry) beam.geometry.dispose();
          if (beam.material) beam.material.dispose();
          if (ring.geometry) ring.geometry.dispose();
          if (ring.material) ring.material.dispose();
          resolve();
        }
      });
    });
  }

  // 🛡️ v15.5.0 護盾格擋 3D 能量光罩動畫
  function playShieldFX(playerId) {
    if (SFX.shieldBlock) SFX.shieldBlock();
    const pObj = playerMeshes[playerId];
    if (!pObj || !boardGroup) return;
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(1.15, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.55, wireframe: false })
    );
    dome.position.set(pObj.position.x, pObj.position.y + 0.9, pObj.position.z);
    boardGroup.add(dome);
    runningAnimations.push({
      t: 0, dur: 0.55 * animSpeedMul,
      update(k) {
        dome.scale.setScalar(0.8 + k * 1.45);
        dome.material.opacity = Math.max(0, 0.55 * (1 - k));
      },
      done() {
        boardGroup.remove(dome);
        if (dome.geometry) dome.geometry.dispose();
        if (dome.material) dome.material.dispose();
      }
    });
  }

  // ⚡ v15.5.0 天雷／爆破落雷 3D 光束特效
  function playLightningStrike(tileId, isExplosion = false) {
    if (isExplosion) { if (SFX.explosion) SFX.explosion(); }
    else { if (SFX.thunder) SFX.thunder(); }
    shakeCamera(0.62, 0.28);
    const pos = getTileCoords(tileId);
    if (!pos || !boardGroup) return;
    const colHex = isExplosion ? 0xf97316 : 0xfef08a;
    const bolt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.42, 18, 8),
      new THREE.MeshBasicMaterial({ color: colHex, transparent: true, opacity: 0.92 })
    );
    bolt.position.set(pos.x, 9.2, pos.z);
    boardGroup.add(bolt);
    if (!powerSave) spawnParticles(new THREE.Vector3(pos.x, 1.2, pos.z), colHex, 16);
    runningAnimations.push({
      t: 0, dur: 0.48 * animSpeedMul,
      update(k) {
        bolt.material.opacity = Math.max(0, 0.92 * (1 - k));
        bolt.scale.set(1 + k * 1.5, 1, 1 + k * 1.5);
      },
      done() {
        boardGroup.remove(bolt);
        if (bolt.geometry) bolt.geometry.dispose();
        if (bolt.material) bolt.material.dispose();
      }
    });
  }

  return {
    setIslandLordVisible, syncPrimeOwners, playRealmCeremony, playShieldFX, playLightningStrike, playIslandLordArrivalAnim, playIslandLordGreetAnim, playIslandLordDuelAnim, playIslandLordDecreeAnim,
    init, buildBoard, refreshTile, highlightTile, startTilePickMode, stopTilePickMode, cancelAllAnimations,
    updateHouse, setDroppedBread, setDroppedPoop, setBananaPeel, setRoadblock, setLandmine, syncDeities, syncPortalBeacons, updateBillboard, updateVaultCounter, setMapTheme, syncPlayers, setActiveTurnPlayer, setViewerId, focusOnPlayer, recenterOnPlayer, focusOnTile, focusOnIsland, setAutoFollow, isAutoFollow,
    animatePlayerMove, animatePlayerPath, animatePlayerTeleport, animatePlayerSwap, animateEnterJail, animateEnterOffice, animateEnterCompany, animateArenaStand, playArenaClash, animateArenaReturn, animateTrashRun, focusTargetSmooth, playIntroFlyover, waitForAnimations, rollDiceAnim, playDrawCardAnim, playVictoryCeremony, clearVictoryPodium,
    spawnParticles, showBanner, spawnBarrage, spawnFloatingCash, shakeCamera, showPlayerEmote, showMovePreviewArc, setWeather, playItemFX, playEventFX, playSpecialFX, playCoinArc, playShockwave, playBeam,
    setTheme, setPowerSave, setQualityMode, getQualityMode, setBrightness, getBrightness, setAnimSpeed, getAnimSpeed, setCameraMode, toggleCameraMode, getCameraMode, setJoystickPan, setPanSensitivity, getPanSensitivity, setRotSensitivity, getRotSensitivity, rotateStep, togglePitch, resetCamera
  };
})();
