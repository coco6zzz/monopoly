/**
 * =========================================================
 * Three.js 3D 立體城鎮引擎（32/40 格彈性棋盤 + 360° 軌道鏡頭）
 * 包含：512x512 大字土地、Lv.1–5 漸進式豪宅、中央發財樹、
 *       聚富第豪門莊園、精準校準 3D 雙骰、扁麵包/柑橘/垃圾桶演出
 * =========================================================
 */
window.Board3D = (function () {
  let scene, camera, renderer, raycaster;
  let boardGroup, tileMeshes = [], houseMeshes = {}, breadMeshes = {};
  let playerMeshes = {};
  let treeGroup, treeCoins = [], mansionGroup, jailhouseGroup, jailSirenRed, jailSirenBlue;
  let podiumGroup = null, victoryCelebrators = [], victoryTimer = null;
  let dice1, dice2, focusFrame;
  let mapTiles = [];
  let sideCount = 9; // 9 for 32 tiles, 11 for 40 tiles
  let tileSize = 2.2;
  let darkMode = false;
  let powerSave = false;
  let onTileClickCb = null;

  // 360° 球面軌道攝影機參數
  let camAzimuth = 0; // 弧度
  let camPolar = 0.88; // 俯仰角
  let camDist = 26;
  let camTarget = new THREE.Vector3(0, 0, 0);
  let targetGoal = new THREE.Vector3(0, 0, 0);
  let camGoals = null;
  let lowPitch = false;

  // 動畫佇列
  let particles = [];
  let runningAnimations = [];
  let clouds = [];
  let portalRings = [];
  let lampLights = [];
  let activeTurnRing = null;
  let treeAuraParticles = [];
  let animClock = 0;

  function init(canvasEl, onTileClick) {
    onTileClickCb = onTileClick;
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf6efe0);

    camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 200);
    renderer = new THREE.WebGLRenderer({ canvas: canvasEl, antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    raycaster = new THREE.Raycaster();

    // 燈光
    const amb = new THREE.AmbientLight(0xfff8eb, 0.78);
    scene.add(amb);
    const dir = new THREE.DirectionalLight(0xfff1d6, 0.85);
    dir.position.set(16, 28, 14);
    dir.castShadow = true;
    dir.shadow.mapSize.width = 1024;
    dir.shadow.mapSize.height = 1024;
    scene.add(dir);

    boardGroup = new THREE.Group();
    scene.add(boardGroup);

    buildDice();
    setupControls(canvasEl);

    window.addEventListener('resize', () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });

    animate();
  }

  function setTheme(isDark) {
    darkMode = Boolean(isDark);
    if (!scene) return;
    scene.background = new THREE.Color(darkMode ? 0x0b152b : 0xf6efe0);
  }

  function setPowerSave(enabled) {
    powerSave = Boolean(enabled);
    if (!renderer) return;
    renderer.setPixelRatio(powerSave ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !powerSave;
  }

  // 計算格號 (0..N-1) 的 3D 座標（順時針：右下為 0 -> 左下 -> 左上 -> 右上）
  function getTileCoords(index) {
    const perSide = sideCount - 1; // 8 for 32, 10 for 40
    const half = (perSide * tileSize) / 2;
    let x = 0, z = 0;
    if (index <= perSide) {
      x = half - index * tileSize;
      z = half;
    } else if (index <= perSide * 2) {
      x = -half;
      z = half - (index - perSide) * tileSize;
    } else if (index <= perSide * 3) {
      x = -half + (index - perSide * 2) * tileSize;
      z = -half;
    } else {
      x = half;
      z = -half + (index - perSide * 3) * tileSize;
    }
    return new THREE.Vector3(x, 0, z);
  }

  // 512x512 超高對比不反光土地貼圖（深色標題膠囊＋超大亮白/金字，遠近都一清二楚）
  function makeTileTexture(tile, ownerColor, customImg) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const ctx = c.getContext('2d');
    const bandColor = GAME_DATA.GROUP_COLORS[tile.group] || '#f39c12';

    // 1. 溫潤低反光底色
    ctx.fillStyle = '#f8f0dc';
    ctx.fillRect(0, 0, 512, 512);

    if (customImg && customImg.complete) {
      ctx.drawImage(customImg, 0, 0, 512, 512);
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(0, 0, 512, 512);
    }

    // 2. 頂部高飽和色帶 (46% 高度)
    ctx.fillStyle = bandColor;
    ctx.fillRect(0, 0, 512, 232);

    // 3. 深邃黑藍圓角標題膠囊（徹底解決白字反光看不清的問題！）
    ctx.fillStyle = 'rgba(13, 19, 34, 0.90)';
    ctx.beginPath();
    ctx.roundRect(24, 24, 464, 186, 26);
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#ffd766';
    ctx.stroke();

    // 4. 外框（地主買下時顯示超粗彩色邊框）
    ctx.lineWidth = ownerColor ? 32 : 12;
    ctx.strokeStyle = ownerColor || '#b8862b';
    ctx.strokeRect(10, 10, 492, 492);

    // 5. 標題超大粗體純白字
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const name = tile.name || '';
    if (name.length > 5) {
      const mid = Math.ceil(name.length / 2);
      const l1 = name.slice(0, mid);
      const l2 = name.slice(mid);
      const fs = Math.max(l1.length, l2.length) >= 5 ? 62 : 72;
      ctx.font = `900 ${fs}px "Noto Sans TC", "Microsoft JhengHei", sans-serif`;
      ctx.fillText(l1, 256, 82);
      ctx.fillText(l2, 256, 156);
    } else {
      const fs = name.length <= 3 ? 86 : 74;
      ctx.font = `900 ${fs}px "Noto Sans TC", "Microsoft JhengHei", sans-serif`;
      ctx.fillText(name, 256, 118);
    }

    // 6. 中央高對比圖示
    if (!customImg) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(256, 316, 66, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.strokeStyle = bandColor;
      ctx.stroke();
      ctx.font = '100px serif';
      ctx.fillText(tile.icon || '🏠', 256, 322);
    }

    // 7. 底部深黑金字價格條
    ctx.fillStyle = '#0d1322';
    ctx.beginPath();
    ctx.roundRect(32, 398, 448, 90, 24);
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#ffd766';
    ctx.stroke();

    ctx.fillStyle = '#ffe58f';
    ctx.font = '900 54px "Noto Sans TC", sans-serif';
    const label = tile.price > 0
      ? `$${tile.price.toLocaleString()}`
      : (tile.type === 'vault' ? '✨ 超級獎池' : (tile.type === 'go' ? '💰 起點發薪' : (tile.type === 'jail' ? '⛓️ 小黑屋' : '⚡ 特殊格')));
    ctx.fillText(label, 256, 445);

    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = renderer ? Math.min(8, renderer.capabilities.getMaxAnisotropy()) : 4;
    return tex;
  }

  // 中庭暖金羅盤紋路貼圖（告別空白地板）
  function makeCenterBoardTexture() {
    const c = document.createElement('canvas');
    c.width = 1024; c.height = 1024;
    const ctx = c.getContext('2d');
    const grad = ctx.createRadialGradient(512, 512, 80, 512, 512, 650);
    grad.addColorStop(0, '#fffbf0');
    grad.addColorStop(0.6, '#f6ebd4');
    grad.addColorStop(1, '#e6d3ad');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 1024);

    // 裝飾雙金框
    ctx.strokeStyle = 'rgba(212, 163, 73, 0.55)';
    ctx.lineWidth = 14;
    ctx.strokeRect(36, 36, 952, 952);
    ctx.lineWidth = 5;
    ctx.strokeRect(58, 58, 908, 908);

    // 羅盤放射細線
    ctx.save();
    ctx.translate(512, 512);
    ctx.strokeStyle = 'rgba(212, 163, 73, 0.25)';
    ctx.lineWidth = 4;
    for (let i = 0; i < 16; i++) {
      ctx.rotate(Math.PI / 8);
      ctx.beginPath();
      ctx.moveTo(140, 0);
      ctx.lineTo(430, 0);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, 0, 320, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 420, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // 浮水印字樣
    ctx.fillStyle = 'rgba(181, 124, 22, 0.22)';
    ctx.font = '900 72px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('萬 界 大 富 豪', 512, 200);
    ctx.fillText('MONOPOLY 3D', 512, 860);

    return new THREE.CanvasTexture(c);
  }

  function buildBoard(tiles) {
    mapTiles = tiles;
    sideCount = tiles.length === 40 ? 11 : 9;
    camDist = tiles.length === 40 ? 32 : 26;

    // 清除舊棋盤
    while (boardGroup.children.length) boardGroup.remove(boardGroup.children[0]);
    tileMeshes = [];
    houseMeshes = {};
    breadMeshes = {};
    playerMeshes = {};

    const perSide = sideCount - 1;
    const totalSpan = sideCount * tileSize;

    // 綠色大草地底板
    const groundGeo = new THREE.BoxGeometry(totalSpan + 14, 0.6, totalSpan + 14);
    const groundMat = new THREE.MeshStandardMaterial({ color: 0x3b8c52, roughness: 0.9 });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.position.y = -0.5;
    ground.receiveShadow = true;
    boardGroup.add(ground);

    clouds = [];
    portalRings = [];
    lampLights = [];
    treeAuraParticles = [];

    // 棋盤中央暖金羅盤中庭底板
    const innerSize = (perSide - 1) * tileSize;
    const centerGeo = new THREE.BoxGeometry(innerSize, 0.26, innerSize);
    const centerMat = new THREE.MeshStandardMaterial({ map: makeCenterBoardTexture(), roughness: 0.75 });
    const centerBoard = new THREE.Mesh(centerGeo, centerMat);
    centerBoard.position.y = -0.1;
    centerBoard.receiveShadow = true;
    boardGroup.add(centerBoard);

    // 建立每塊土地（依所在邊自動旋轉朝外，四條街轉過去都正面好讀！）
    tiles.forEach((tile, idx) => {
      const pos = getTileCoords(idx);
      const geo = new THREE.BoxGeometry(tileSize - 0.06, 0.36, tileSize - 0.06);
      const tex = makeTileTexture(tile, null, null);
      const sideMat = new THREE.MeshStandardMaterial({ color: 0xdcc59b });
      const topMat = new THREE.MeshBasicMaterial({ map: tex });
      const mesh = new THREE.Mesh(geo, [sideMat, sideMat, topMat, sideMat, sideMat, sideMat]);
      mesh.position.set(pos.x, 0.02, pos.z);

      // 依四邊方向自動旋轉
      if (idx > 0 && idx < perSide) mesh.rotation.y = 0;
      else if (idx > perSide && idx < perSide * 2) mesh.rotation.y = -Math.PI / 2;
      else if (idx > perSide * 2 && idx < perSide * 3) mesh.rotation.y = Math.PI;
      else if (idx > perSide * 3) mesh.rotation.y = Math.PI / 2;

      mesh.receiveShadow = true;
      mesh.userData = { tileId: idx };
      boardGroup.add(mesh);
      tileMeshes.push(mesh);

      // 傳送門加上旋轉發光魔法環
      if (tile.type === 'portal') {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(tileSize * 0.42, 0.06, 8, 24),
          new THREE.MeshBasicMaterial({ color: 0x9b59b6, transparent: true, opacity: 0.78 })
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.set(pos.x, 0.24, pos.z);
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
    buildMansion();
    buildJailhouse();
    highlightTile(0);
  }

  function refreshTile(tileId, ownerColor, customImgUrl) {
    const mesh = tileMeshes[tileId];
    const tile = mapTiles[tileId];
    if (!mesh || !tile) return;

    const apply = (imgObj) => {
      const tex = makeTileTexture(tile, ownerColor, imgObj);
      mesh.material[2].map = tex;
      mesh.material[2].needsUpdate = true;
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
    const half = totalSpan / 2 + 2.2;

    // 1. 飄動 Low-Poly 白雲
    const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, transparent: true, opacity: 0.88 });
    for (let i = 0; i < 6; i++) {
      const cg = new THREE.Group();
      for (let b = 0; b < 3; b++) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(0.9 + (b === 1 ? 0.4 : 0), 10, 10), cloudMat);
        puff.position.set((b - 1) * 1.0, b === 1 ? 0.3 : 0, 0);
        cg.add(puff);
      }
      cg.position.set((Math.random() - 0.5) * (totalSpan + 16), 9 + Math.random() * 4, (Math.random() - 0.5) * (totalSpan + 16));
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

    const decoSpots = [
      [-half, -half + 4], [-half, 0], [-half, half - 4],
      [half, -half + 4], [half, 0], [half, half - 4],
      [-half + 4, half], [0, half], [half - 4, half],
      [-half + 4, -half], [0, -half], [half - 4, -half]
    ];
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
  function buildCenterTree() {
    treeGroup = new THREE.Group();
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(2.8, 3.2, 0.35, 32),
      new THREE.MeshStandardMaterial({ color: 0x2ecc71 })
    );
    base.position.y = 0.2;
    treeGroup.add(base);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(3.0, 0.18, 12, 32),
      new THREE.MeshStandardMaterial({ color: 0xf39c12, metalness: 0.5, roughness: 0.3 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.28;
    treeGroup.add(ring);

    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.62, 2.2, 12),
      new THREE.MeshStandardMaterial({ color: 0x8d5524 })
    );
    trunk.position.y = 1.3;
    trunk.castShadow = true;
    treeGroup.add(trunk);

    const leafMat = new THREE.MeshStandardMaterial({ color: 0x27ae60, roughness: 0.6 });
    [
      { r: 2.3, h: 2.2, y: 2.7 },
      { r: 1.8, h: 2.0, y: 3.9 },
      { r: 1.2, h: 1.7, y: 5.0 }
    ].forEach(c => {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(c.r, c.h, 12), leafMat);
      cone.position.y = c.y;
      cone.castShadow = true;
      treeGroup.add(cone);
    });

    treeCoins = [];
    const coinMat = new THREE.MeshStandardMaterial({ color: 0xffd700, metalness: 0.7, roughness: 0.2 });
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2;
      const coin = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), coinMat);
      coin.position.set(Math.cos(ang) * 1.4, 2.5 + (i % 3) * 0.9, Math.sin(ang) * 1.4);
      treeGroup.add(coin);
      treeCoins.push(coin);
    }

    boardGroup.add(treeGroup);
  }

  // 第 16 格（或 40 格版的第 20 格）後方：聚富第豪門莊園（豪華多層版）
  function buildMansion() {
    const vaultIdx = mapTiles.length === 40 ? 20 : 16;
    const corner = getTileCoords(vaultIdx);
    mansionGroup = new THREE.Group();
    mansionGroup.position.set(corner.x - 3.0, 0, corner.z - 3.0);

    const ivoryMat = new THREE.MeshStandardMaterial({ color: 0xfff7e2, roughness: 0.45 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xe8b538, metalness: 0.65, roughness: 0.25 });
    const darkGoldMat = new THREE.MeshStandardMaterial({ color: 0xb57c16, metalness: 0.55, roughness: 0.35 });
    const glowWinMat = new THREE.MeshStandardMaterial({ color: 0xffe58f, emissive: 0xffb703, emissiveIntensity: 0.65 });
    const doorMat = new THREE.MeshStandardMaterial({ color: 0x7a3e10, roughness: 0.6 });

    // 1. 大理石階梯廣場底座 + 鎏金邊框
    const plaza = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.3, 4.4), ivoryMat);
    plaza.position.y = 0.15;
    plaza.receiveShadow = true;
    mansionGroup.add(plaza);

    const plazaTrim = new THREE.Mesh(new THREE.BoxGeometry(5.36, 0.14, 4.56), goldMat);
    plazaTrim.position.y = 0.08;
    mansionGroup.add(plazaTrim);

    // 2. 一樓主體大廳 + 左右側翼
    const floor1 = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.6, 2.8), ivoryMat);
    floor1.position.y = 1.1;
    floor1.castShadow = true;
    mansionGroup.add(floor1);

    [-2.1, 2.1].forEach(wx => {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.25, 2.2), ivoryMat);
      wing.position.set(wx, 0.92, 0);
      wing.castShadow = true;
      mansionGroup.add(wing);
      const wingRoof = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.16, 2.35), goldMat);
      wingRoof.position.set(wx, 1.6, 0);
      mansionGroup.add(wingRoof);
    });

    // 3. 豪門金門與四根羅馬金柱
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.2, 0.18), doorMat);
    door.position.set(0, 0.9, 1.42);
    mansionGroup.add(door);

    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.32, 0.12), goldMat);
    doorFrame.position.set(0, 0.95, 1.39);
    mansionGroup.add(doorFrame);

    [-1.4, -0.75, 0.75, 1.4].forEach(px => {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.6, 12), goldMat);
      pillar.position.set(px, 1.1, 1.55);
      pillar.castShadow = true;
      mansionGroup.add(pillar);
    });

    // 4. 暖金發光窗戶
    [-1.2, 1.2].forEach(wx => {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 0.08), glowWinMat);
      win.position.set(wx, 1.15, 1.42);
      mansionGroup.add(win);
    });

    // 5. 二樓閣樓與雙層飛簷金頂
    const floor2 = new THREE.Mesh(new THREE.BoxGeometry(2.7, 1.15, 2.0), ivoryMat);
    floor2.position.y = 2.45;
    floor2.castShadow = true;
    mansionGroup.add(floor2);

    [-0.7, 0, 0.7].forEach(wx => {
      const win2 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.48, 0.08), glowWinMat);
      win2.position.set(wx, 2.48, 1.02);
      mansionGroup.add(win2);
    });

    const eave1 = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.22, 3.2), darkGoldMat);
    eave1.position.y = 1.95;
    mansionGroup.add(eave1);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.35, 1.25, 4), goldMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 3.65;
    roof.castShadow = true;
    mansionGroup.add(roof);

    const spire = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 12), goldMat);
    spire.position.y = 4.35;
    mansionGroup.add(spire);

    // 6. 庭院兩側景觀小樹
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x27ae60 });
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7a4b24 });
    [-2.2, 2.2].forEach(tx => {
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.5, 8), trunkMat);
      tr.position.set(tx, 0.55, 1.75);
      mansionGroup.add(tr);
      const lf = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.9, 10), leafMat);
      lf.position.set(tx, 1.15, 1.75);
      mansionGroup.add(lf);
    });

    // 7. 360° 正面朝向鏡頭的「✨ 聚富第 ✨」招牌
    const sprite = makeTextSprite('✨ 聚富第 ✨', '#2b1a04', '#ffd766');
    sprite.position.set(0, 5.25, 0);
    sprite.scale.set(4.0, 1.15, 1);
    mansionGroup.add(sprite);

    boardGroup.add(mansionGroup);
  }
  function getJailCellPos() {
    const jailIdx = mapTiles.length === 40 ? 10 : 8;
    const corner = getTileCoords(jailIdx);
    return new THREE.Vector3(corner.x - 2.9, 0.3, corner.z + 2.9);
  }

  // 第 8 格（或 40 格版的第 10 格）後方：3D 小黑屋實體監獄建築
  function buildJailhouse() {
    const cellPos = getJailCellPos();
    jailhouseGroup = new THREE.Group();
    jailhouseGroup.position.set(cellPos.x, 0, cellPos.z);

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


  function makeTextSprite(text, fg, bg) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(10, 14, 492, 100, 40);
    ctx.fill();
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
    ctx.fillStyle = fg;
    ctx.font = '900 56px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 256, 66);
    const mat = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true });
    return new THREE.Sprite(mat);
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

  function updateHouse(tileId, level, ownerColor, isDemolish = false) {
    if (houseMeshes[tileId]) {
      boardGroup.remove(houseMeshes[tileId]);
      delete houseMeshes[tileId];
    }
    if (level <= 0) return;
    const model = createHouseModel(level, ownerColor);
    const p = getTileCoords(tileId);
    model.position.set(p.x, 0.16, p.z);
    boardGroup.add(model);
    houseMeshes[tileId] = model;

    // 彈跳建造動畫
    const startY = isDemolish ? 0.16 : 2.6;
    model.position.y = startY;
    runningAnimations.push({
      t: 0, dur: 0.45,
      update(k) {
        if (isDemolish) {
          model.position.x = p.x + Math.sin(k * 35) * 0.15 * (1 - k);
        } else {
          model.position.y = 0.16 + (1 - k) * (1 - k) * 2.4;
          const s = 1 + Math.sin(k * Math.PI) * 0.15;
          model.scale.set(s, 2 - s, s);
        }
      },
      done() { model.position.set(p.x, 0.16, p.z); model.scale.set(1, 1, 1); }
    });
    spawnParticles(new THREE.Vector3(p.x, 0.8, p.z), isDemolish ? 0xe74c3c : 0xffd700, 14);
  }

  // 掉落 3D 扁麵包道具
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

  // 玩家 3D 立牌棋子
  function setActiveTurnPlayer(playerId) {
    if (!activeTurnRing) return;
    const obj = playerMeshes[playerId];
    if (obj && obj.visible) {
      activeTurnRing.visible = true;
      activeTurnRing.position.set(obj.position.x, 0.24, obj.position.z);
    } else {
      activeTurnRing.visible = false;
    }
  }

  function syncPlayers(players) {
    players.forEach((pl, idx) => {
      let obj = playerMeshes[pl.id];
      if (!obj) {
        obj = new THREE.Group();
        const base = new THREE.Mesh(
          new THREE.CylinderGeometry(0.48, 0.55, 0.22, 20),
          new THREE.MeshStandardMaterial({ color: new THREE.Color(pl.color) })
        );
        base.position.y = 0.11;
        obj.add(base);

        // 頭像 Sprite
        const tex = new THREE.TextureLoader().load(pl.avatar || GAME_DATA.DEFAULT_AVATARS[idx % 10]);
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
        sp.position.y = 1.05;
        sp.scale.set(1.35, 1.35, 1);
        obj.add(sp);
        obj.userData.avatarSprite = sp;

        // 狀態牌（平時隱藏）
        const tag = makeTextSprite('', '#fff', '#e84393');
        tag.position.y = 2.15;
        tag.scale.set(2.3, 0.6, 1);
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

        // 手抱立體綠色垃圾桶
        const bin = new THREE.Mesh(
          new THREE.CylinderGeometry(0.32, 0.26, 0.72, 12),
          new THREE.MeshStandardMaterial({ color: 0x2ecc71 })
        );
        bin.position.set(0.48, 0.65, 0.2);
        bin.visible = false;
        obj.add(bin);
        obj.userData.binMesh = bin;

        boardGroup.add(obj);
        playerMeshes[pl.id] = obj;
      }

      obj.visible = !pl.bankrupt;

      // 更新狀態標籤與 3D 配件
      const statusSprite = obj.userData.statusSprite;
      let statusText = '';
      if (pl.inJail > 0) statusText = '⛓️ 小黑屋面壁中';
      else if (pl.hugTreeTurns > 0) statusText = '🌳 抱樹冷靜中';
      else if (pl.orangeTurns > 0) statusText = '🍊 舉柑橘罰站中';
      else if (pl.noPantsTurns > 0) statusText = '🩲 沒穿褲子';
      else if (pl.trashShieldTurns > 0) statusText = '🗑️ 垃圾桶護體';

      if (statusText) {
        const spNew = makeTextSprite(statusText, '#fff', '#d63031');
        statusSprite.material.map = spNew.material.map;
        statusSprite.material.needsUpdate = true;
        statusSprite.visible = true;
      } else {
        statusSprite.visible = false;
      }

      obj.userData.orangeMesh.visible = pl.orangeTurns > 0;
      obj.userData.binMesh.visible = pl.runningTrashCan || pl.trashShieldTurns > 0;

      // 位置：關小黑屋時真的站在 3D 小黑屋鐵欄杆裡面！抱樹/舉柑橘時站在發財樹旁
      if (!obj.userData.isAnimating && pl.inJail > 0) {
        const cp = getJailCellPos();
        const offX = ((idx % 3) - 1) * 0.55;
        obj.position.set(cp.x + offX, 0.32, cp.z);
      } else if (!obj.userData.isAnimating && (pl.hugTreeTurns > 0 || pl.orangeTurns > 0)) {
        const ang = (idx / Math.max(1, players.length)) * Math.PI * 2;
        obj.position.set(Math.cos(ang) * 2.2, 0.35, Math.sin(ang) * 2.2);
      } else if (!obj.userData.isAnimating) {
        const p = getTileCoords(pl.pos);
        const offsetAng = (idx / Math.max(1, players.length)) * Math.PI * 2;
        const r = players.length > 1 ? 0.45 : 0;
        obj.position.set(p.x + Math.cos(offsetAng) * r, 0.16, p.z + Math.sin(offsetAng) * r);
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
        targetGoal.set(end.x * 0.35, 0, end.z * 0.35);
        SFX.step();

        runningAnimations.push({
          t: 0, dur: 0.22,
          update(k) {
            obj.position.lerpVectors(start, end, k);
            obj.position.y = 0.16 + Math.sin(k * Math.PI) * 1.1;
          },
          done() {
            obj.position.copy(end);
            i++;
            nextHop();
          }
        });
      }
      nextHop();
    });
  }


  // 真正飛進 3D 小黑屋鐵欄杆裡的動畫
  function animateEnterJail(playerId) {
    return new Promise((resolve) => {
      const obj = playerMeshes[playerId];
      if (!obj) { resolve(); return; }
      obj.userData.isAnimating = true;
      const start = obj.position.clone();
      const end = getJailCellPos();
      targetGoal.set(end.x * 0.45, 0, end.z * 0.45);
      spawn2DFlash('rgba(231,76,60,0.55)');
      runningAnimations.push({
        t: 0, dur: 0.78,
        update(k) {
          obj.position.lerpVectors(start, end, k);
          obj.position.y = 0.32 + Math.sin(k * Math.PI) * 5.2;
          obj.rotation.y = k * Math.PI * 4;
        },
        done() {
          obj.position.copy(end);
          obj.rotation.y = 0;
          obj.userData.isAnimating = false;
          playShockwave(mapTiles.length === 40 ? 10 : 8, 0xe74c3c);
          resolve();
        }
      });
    });
  }

  // 抽事件 / 抽道具 3D 翻牌演出動畫
  function playDrawCardAnim(kind, iconHtml, title) {
    return new Promise((resolve) => {
      const layer = document.getElementById('fx-layer');
      if (!layer) { resolve(); return; }
      const sub = kind === 'item' ? '🎁 抽取專屬道具中...' : '🎴 命運事件翻牌揭曉！';
      const bg = kind === 'item'
        ? 'linear-gradient(145deg, #74b9ff, #0984e3)'
        : 'linear-gradient(145deg, #ffd766, #d98e1e)';
      const wrap = document.createElement('div');
      wrap.className = 'draw-stage';
      wrap.innerHTML = `
        <div class="draw-card-3d" style="background:${bg};">
          <div class="draw-card-icon">${iconHtml}</div>
          <div class="draw-card-title">${title}</div>
        </div>
        <div class="draw-card-sub">${sub}</div>
      `;
      layer.appendChild(wrap);
      setTimeout(() => {
        wrap.remove();
        resolve();
      }, 1200);
    });
  }

  // 抱垃圾桶繞場狂奔一圈動畫
  function animateTrashRun(playerId, startPos, totalTiles) {
    return new Promise((resolve) => {
      const obj = playerMeshes[playerId];
      if (!obj) { resolve(); return; }
      obj.userData.isAnimating = true;
      obj.userData.binMesh.visible = true;
      let step = 0;
      function hop() {
        if (step >= totalTiles) {
          obj.userData.isAnimating = false;
          resolve();
          return;
        }
        const nextIdx = (startPos + step + 1) % totalTiles;
        const start = obj.position.clone();
        const end = getTileCoords(nextIdx);
        end.y = 0.16;
        runningAnimations.push({
          t: 0, dur: 0.055,
          update(k) {
            obj.position.lerpVectors(start, end, k);
            obj.position.y = 0.16 + Math.sin(k * Math.PI) * 0.65;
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
    if (dice1) dice1.visible = true;
    if (dice2) dice2.visible = true;
  }

  function playVictoryCeremony(rankedPlayers) {
    return new Promise((resolve) => {
      clearVictoryPodium();
      if (dice1) dice1.visible = false;
      if (dice2) dice2.visible = false;

      podiumGroup = new THREE.Group();
      // 放在中央發財樹正前方（緊鄰發財樹）
      const pz = 3.55;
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
      const bannerSp = makeTextSprite('🏆 頒獎典禮・萬界大富豪 🏆', '#241302', '#ffe58f');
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

  // ========== 精準校準 3D 雙骰 ==========
  function makeDieFace(num) {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fffdf5';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = '#d4a349';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, 120, 120);

    const pips = {
      1: [[64, 64]],
      2: [[34, 34], [94, 94]],
      3: [[34, 34], [64, 64], [94, 94]],
      4: [[34, 34], [94, 34], [34, 94], [94, 94]],
      5: [[34, 34], [94, 34], [64, 64], [34, 94], [94, 94]],
      6: [[34, 30], [94, 30], [34, 64], [94, 64], [34, 98], [94, 98]]
    };
    ctx.fillStyle = (num === 1 || num === 4) ? '#d63031' : '#2d3436';
    (pips[num] || []).forEach(([x, y]) => {
      ctx.beginPath();
      ctx.arc(x, y, num === 1 ? 15 : 11, 0, Math.PI * 2);
      ctx.fill();
    });
    return new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(c) });
  }

  // 材質順序對應 [+X, -X, +Y, -Y, +Z, -Z] = [3, 4, 1, 6, 2, 5]
  function buildDice() {
    const mats = [3, 4, 1, 6, 2, 5].map(makeDieFace);
    const geo = new THREE.BoxGeometry(1.4, 1.4, 1.4);
    dice1 = new THREE.Mesh(geo, mats);
    dice2 = new THREE.Mesh(geo, mats);
    dice1.castShadow = true;
    dice2.castShadow = true;
    dice1.position.set(-1.1, 1.1, 4.2);
    dice2.position.set(1.1, 1.1, 4.2);
    scene.add(dice1);
    scene.add(dice2);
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

  function rollDiceAnim(d1, d2) {
    return new Promise((resolve) => {
      SFX.dice();
      const single = (d2 === 0);
      dice2.visible = !single;
      dice1.position.x = single ? 0 : -1.1;
      const e1 = getDiceEuler(d1);
      const e2 = getDiceEuler(d2 || 1);

      runningAnimations.push({
        t: 0, dur: 0.72,
        update(k) {
          const spin = (1 - k) * Math.PI * 6;
          const bounce = Math.abs(Math.sin(k * Math.PI * 2.5)) * (1 - k) * 3.4;
          dice1.position.y = 0.8 + bounce;
          dice1.rotation.set(e1.x + spin, e1.y + spin * 0.7, e1.z + spin);
          if (!single) {
            dice2.position.y = 0.8 + bounce;
            dice2.rotation.set(e2.x + spin * 0.9, e2.y + spin, e2.z + spin * 0.8);
          }
        },
        done() {
          dice1.position.y = 0.8;
          dice1.rotation.copy(e1);
          if (!single) {
            dice2.position.y = 0.8;
            dice2.rotation.copy(e2);
          }
          resolve();
        }
      });
    });
  }

  // ========== 全方位 3D + 2D 道具與事件動畫引擎 ==========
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
      done() { boardGroup.remove(beam); }
    });
  }

  function playCoinArc(fromTileId, toTileId) {
    const p1 = getTileCoords(fromTileId || 0);
    const p2 = getTileCoords(toTileId || 0);
    const count = powerSave ? 3 : 7;
    const coinGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.08, 12);
    const coinMat = new THREE.MeshStandardMaterial({ color: 0xffd700, metalness: 0.8, roughness: 0.2 });

    for (let i = 0; i < count; i++) {
      setTimeout(() => {
        const coin = new THREE.Mesh(coinGeo, coinMat);
        coin.rotation.x = Math.PI / 2;
        coin.position.set(p1.x, 0.8, p1.z);
        boardGroup.add(coin);
        runningAnimations.push({
          t: 0, dur: 0.65,
          update(k) {
            coin.position.lerpVectors(p1, p2, k);
            coin.position.y = 0.8 + Math.sin(k * Math.PI) * 4.2;
            coin.rotation.z += 0.35;
          },
          done() { boardGroup.remove(coin); }
        });
      }, i * 65);
    }
  }

  function spawn2DFlash(rgba) {
    const layer = document.getElementById('fx-layer');
    if (!layer) return;
    const el = document.createElement('div');
    el.className = 'fx-flash';
    el.style.background = rgba;
    layer.appendChild(el);
    setTimeout(() => el.remove(), 800);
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

  function playItemFX(itemId, actorName, targetName, tileId = 0) {
    const it = GAME_DATA.ITEMS.find(x => x.id === itemId);
    if (!it) return;
    const cap = targetName ? `${actorName} 對 ${targetName} 使出【${it.name}】！` : `${actorName} 啟動【${it.name}】！`;
    const styleMap = {
      pigeon:   { flash: 'rgba(255,234,167,0.5)', burst: '🕊️', col: 0xffeaa7 },
      glasses:  { flash: 'rgba(116,185,255,0.45)', burst: '👓', col: 0x74b9ff },
      agenda:   { flash: 'rgba(241,196,15,0.5)', burst: '👑', col: 0xf1c40f },
      fingers:  { flash: 'rgba(231,76,60,0.55)', burst: '💥', col: 0xe74c3c },
      iphone6:  { flash: 'rgba(99,110,114,0.5)', burst: '📱', col: 0x74b9ff },
      scooter:  { flash: 'rgba(232,67,147,0.45)', burst: '💨', col: 0xe84393 },
      haircut:  { flash: 'rgba(225,112,85,0.5)', burst: '✂️', col: 0xe17055 },
      exam:     { flash: 'rgba(214,48,49,0.55)', burst: '📝', col: 0xd63031 },
      hotpot:   { flash: 'rgba(255,94,94,0.6)', burst: '🔥', col: 0xff5e5e },
      bread:    { flash: 'rgba(225,177,44,0.55)', burst: '🍞', col: 0xe1b12c }
    };
    const cfg = styleMap[itemId] || { flash: 'rgba(247,201,87,0.4)', burst: '✨', col: 0xffd700 };
    spawn2DFlash(cfg.flash);
    spawn2DCenterEmblem(it.svg, cap);
    spawn2DBurst(cfg.burst, 10);
    playShockwave(tileId, cfg.col);
    const p = getTileCoords(tileId || 0);
    spawnParticles(new THREE.Vector3(p.x, 1.0, p.z), cfg.col, 18);
  }

  function playEventFX(eventId, actorName, tileId = 0) {
    const ev = GAME_DATA.EVENTS.find(x => x.id === eventId);
    if (!ev) return;
    const cap = `${actorName} 觸發事件【${ev.name}】！`;
    spawn2DCenterEmblem(ev.icon || '🎴', cap);

    if (eventId === 11) { // 又是一年冬
      spawn2DFlash('rgba(180,225,255,0.55)');
      spawn2DRain('❄️', 22);
    } else if (eventId === 15) { // 雅玲的威壓
      spawn2DFlash('rgba(155,89,182,0.65)');
      spawn2DBurst('⚡', 14);
      playShockwave(tileId, 0x9b59b6);
    } else if (eventId === 1 || eventId === 8 || eventId === 21) { // 聚富第 / 大餅兌現 / 嚕一發
      spawn2DFlash('rgba(255,215,0,0.5)');
      spawn2DRain('💰', 18);
      playBeam(tileId, 0xffd700);
    } else if (eventId === 13) { // 翊起來嗨
      spawn2DFlash('rgba(232,67,147,0.45)');
      spawn2DRain('🎉', 20);
    } else if (eventId === 17) { // 廁所是你的歸宿
      spawn2DFlash('rgba(231,76,60,0.55)');
      spawn2DBurst('🚨', 10);
    } else if (eventId === 19) { // 愚人節笑話
      spawn2DRain('😂', 18);
    } else if (eventId === 24) { // 捶爆你的麵包
      spawn2DFlash('rgba(225,177,44,0.55)');
      spawn2DBurst('👊', 10);
      playShockwave(tileId, 0xe1b12c);
    } else if (eventId === 25) { // 你不該有褲子
      spawn2DRain('👖', 14);
    } else if (eventId === 26) { // 去操場舉柑橘
      spawn2DRain('🍊', 16);
      playBeam(tileId, 0xff8c00);
    } else if (eventId === 27) { // 抱垃圾桶跑一圈
      spawn2DBurst('🗑️', 12);
    } else {
      spawn2DBurst(ev.icon || '✨', 10);
      playShockwave(tileId, 0xf39c12);
    }

    const p = getTileCoords(tileId || 0);
    spawnParticles(new THREE.Vector3(p.x, 1.1, p.z), 0xffd700, 18);
  }

  function playSpecialFX(fxType, label, fromTile = 0, toTile = 0) {
    if (fxType === 'vault') {
      spawn2DFlash('rgba(255,215,0,0.55)');
      spawn2DRain('💰', 24);
      spawn2DCenterEmblem('🏯', label || '✨ 聚富第大爆發！');
      playBeam(fromTile, 0xffd700);
    } else if (fxType === 'jail') {
      spawn2DFlash('rgba(231,76,60,0.6)');
      spawn2DCenterEmblem('🚨', label || '強制加班！送進小黑屋！', 'linear-gradient(135deg,#ff5e5e,#c0392b)');
      spawn2DBurst('⛓️', 8);
    } else if (fxType === 'portal') {
      spawn2DFlash('rgba(155,89,182,0.5)');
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
    }
  }

  // 粒子特效
  function spawnParticles(pos, colorHex, count = 16) {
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
    setTimeout(() => div.remove(), 2300);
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

  // ========== 360° 球面軌道攝影機觸控與滑鼠控制 ==========
  function setupControls(canvas) {
    let dragging = false;
    let moved = false;
    let lastX = 0, lastY = 0;
    let pinchDist = 0;

    function onDown(x, y) {
      camGoals = null;
      dragging = true; moved = false; lastX = x; lastY = y;
    }
    function onMove(x, y) {
      if (!dragging) return;
      const dx = x - lastX, dy = y - lastY;
      if (Math.abs(dx) + Math.abs(dy) > 3) moved = true;
      camAzimuth -= dx * 0.007;
      camPolar = Math.max(0.32, Math.min(1.32, camPolar - dy * 0.006));
      lastX = x; lastY = y;
    }
    function onUp(x, y) {
      if (dragging && !moved && onTileClickCb) {
        const rect = canvas.getBoundingClientRect();
        const mouse = new THREE.Vector2(
          ((x - rect.left) / rect.width) * 2 - 1,
          -((y - rect.top) / rect.height) * 2 + 1
        );
        raycaster.setFromCamera(mouse, camera);
        const hits = raycaster.intersectObjects(tileMeshes);
        if (hits.length > 0) {
          const tid = hits[0].object.userData.tileId;
          highlightTile(tid);
          onTileClickCb(tid);
        }
      }
      dragging = false;
    }

    canvas.addEventListener('mousedown', e => onDown(e.clientX, e.clientY));
    window.addEventListener('mousemove', e => onMove(e.clientX, e.clientY));
    window.addEventListener('mouseup', e => onUp(e.clientX, e.clientY));
    canvas.addEventListener('wheel', e => {
      camDist = Math.max(12, Math.min(46, camDist + e.deltaY * 0.02));
    }, { passive: true });

    canvas.addEventListener('touchstart', e => {
      if (e.touches.length === 1) {
        onDown(e.touches[0].clientX, e.touches[0].clientY);
      } else if (e.touches.length === 2) {
        dragging = false;
        pinchDist = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
      }
    }, { passive: true });

    canvas.addEventListener('touchmove', e => {
      if (e.touches.length === 1) {
        onMove(e.touches[0].clientX, e.touches[0].clientY);
      } else if (e.touches.length === 2) {
        const d = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
        camDist = Math.max(12, Math.min(46, camDist - (d - pinchDist) * 0.06));
        pinchDist = d;
      }
    }, { passive: true });

    canvas.addEventListener('touchend', e => {
      if (e.changedTouches.length === 1) {
        onUp(e.changedTouches[0].clientX, e.changedTouches[0].clientY);
      }
      dragging = false;
    }, { passive: true });
  }

  function rotateStep(deg) {
    camAzimuth += (deg * Math.PI) / 180;
  }
  function togglePitch() {
    lowPitch = !lowPitch;
    camPolar = lowPitch ? 1.18 : 0.72;
  }
  function resetCamera() {
    camAzimuth = 0;
    camPolar = 0.88;
    camDist = mapTiles.length === 40 ? 32 : 26;
    targetGoal.set(0, 0, 0);
  }

  // 主渲染迴圈
  let lastTime = performance.now();
  function animate() {
    requestAnimationFrame(animate);
    const now = performance.now();
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    // 執行佇列動畫
    for (let i = runningAnimations.length - 1; i >= 0; i--) {
      const a = runningAnimations[i];
      a.t += dt;
      const k = Math.min(1, a.t / a.dur);
      a.update(k);
      if (k >= 1) {
        runningAnimations.splice(i, 1);
        if (a.done) a.done();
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

    // 球面攝影機平滑更新
    camTarget.lerp(targetGoal, 0.08);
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
    camera.position.set(cx, cy, cz);
    camera.lookAt(camTarget);

    renderer.render(scene, camera);
  }

  return {
    init, buildBoard, refreshTile, highlightTile,
    updateHouse, setDroppedBread, syncPlayers, setActiveTurnPlayer,
    animatePlayerMove, animateEnterJail, animateTrashRun, rollDiceAnim, playDrawCardAnim, playVictoryCeremony, clearVictoryPodium,
    spawnParticles, showBanner, spawnBarrage, playItemFX, playEventFX, playSpecialFX, playCoinArc, playShockwave, playBeam,
    setTheme, setPowerSave, rotateStep, togglePitch, resetCamera
  };
})();
