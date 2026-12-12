/**
 * =========================================================
 * 遊戲靜態資料庫：32/40 格地圖、27 事件卡、10 道具、隱藏身分與世界線
 * =========================================================
 */
window.GAME_DATA = (function () {
  const PLAYER_COLORS = [
    '#e74c3c', '#3498db', '#2ecc71', '#f39c12', '#9b59b6',
    '#1abc9c', '#e84393', '#fd79a8', '#00cec9', '#6c5ce7'
  ];

  const GROUP_COLORS = {
    brown: '#8d5524',
    cyan: '#00a8cc',
    nangong: '#e84393',
    orange: '#e67e22',
    red: '#d63031',
    yellow: '#f1c40f',
    green: '#27ae60',
    blue: '#2980b9',
    indigo: '#6c5ce7',
    teal: '#00b894',
    portal: '#5f27cd',
    special: '#f39c12',
    vault_island: '#f59e0b',
    workshop: '#06b6d4'
  };

  const GROUP_NAMES = {
    brown: '🤎 底層起步街',
    cyan: '🩵 河畔輕旅區',
    nangong: '🏮 南工街商圈',
    orange: '🧡 鬧區美食街',
    red: '❤️ 都會核心區',
    yellow: '💛 黃金商業區',
    green: '💚 翡翠豪宅區',
    blue: '💙 頂級地王區',
    indigo: '💜 科技新貴區',
    teal: '💎 濱海度假區',
    portal: '🌀 交通傳送門',
    special: '✨ 特殊功能格',
    prime: '👑 黃金蛋黃區',
    casino: '🎰 皇家賭場',
    temple: '🏛️ 遠古神廟',
    bank: '🏦 皇家中央銀行',
    arena: '⚔️ 決鬥競技場',
    vault_island: '🏯 聚富第本島',
    workshop: '⚒️ 萬界道具工坊'
  };

  function makeAvatarSvg(color, emoji) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128">
      <defs><radialGradient id="g" cx="35%" cy="30%" r="70%">
        <stop offset="0%" stop-color="#ffffff" stop-opacity="0.7"/>
        <stop offset="100%" stop-color="${color}"/>
      </radialGradient></defs>
      <circle cx="64" cy="64" r="60" fill="url(#g)" stroke="#fff3c4" stroke-width="6"/>
      <text x="64" y="80" text-anchor="middle" font-size="56">${emoji}</text>
    </svg>`;
    return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
  }

  const DEFAULT_EMOJIS = ['😎', '🦊', '🐱', '🐼', '🐸', '🦄', '🐙', '🦁', '🦖', '🤖'];
  const DEFAULT_AVATARS = DEFAULT_EMOJIS.map((em, i) => makeAvatarSvg(PLAYER_COLORS[i], em));

  // 32 格標準地圖（9×9）
  const MAP_32 = [
    { id: 0, type: 'go', name: '發薪日（起點）', group: 'special', price: 0, icon: '💰', desc: '【動態發薪】32格 1,800/2,600｜40格 2,200/3,200｜60格 2,600/3,800 翊幣（套用通膨/終局×1.5、雙倍薪×2、中央儲備庫+1,500、雙域+500、落後首富逾40%補助+1,500；逆行跨過記起點負債防刷薪）。' },
    { id: 1, type: 'prop', name: '阿嬤的廚房', group: 'brown', price: 900, icon: '🍲', desc: '永遠覺得你沒吃飽，過路費便宜但溫馨。' },
    { id: 2, type: 'event', name: '命運（網路風向）', group: 'special', price: 0, icon: '❓', desc: '抽取一張命運事件卡。' },
    { id: 3, type: 'prop', name: '巷口早餐店', group: 'brown', price: 900, icon: '🥪', desc: '帥哥美女早安，附贈一杯必拉大冰奶。' },
    { id: 4, type: 'portal', name: '11號公車', group: 'portal', price: 2000, icon: '🌀', desc: '最原始的雙腳移動方式。擁有 2 座以上傳送門可瞬移！' },
    { id: 5, type: 'prop', name: '月底吃土公園', group: 'cyan', price: 1000, icon: '🌿', desc: '附設免費飲水機，月底聚會首選。' },
    { id: 6, type: 'prop', name: '老闆畫大餅廠', group: 'cyan', price: 1000, icon: '🫓', desc: '明年一定加薪，產值無限大。' },
    { id: 7, type: 'supply', name: '街角道具商店', group: 'special', price: 0, icon: '🛍️', desc: '【停下進店】精選 4 格貨架（含 75 折特惠／限量神話）自由購買，每次限購 1 件、可花 300 翊幣換貨 1 次，滿 4 格可 30% 以舊換新！' },
    { id: 8, type: 'jail', name: '小黑屋', group: 'special', price: 0, icon: '⛓️', desc: '【路過／停下】探監平安無事；【被關入】鎖定道具／打工／交易，須擲豹子越獄或繳 500 翊幣 交保（😈地獄稱號半價 250 翊幣），⏳時空女神免疫。' },
    { id: 9, type: 'prop', name: '南工街・宵夜攤', group: 'nangong', price: 1400, icon: '🍢', desc: '深夜邪惡的起點，九層塔加爆，單塊就能一路蓋到 Lv.3 傳奇奇觀！' },
    { id: 10, type: 'prop', name: '南工街・秘密基地', group: 'nangong', price: 1400, icon: '🏮', desc: '只有內行人才知道的神秘據點。' },
    { id: 11, type: 'prop', name: '南工街・霸主總部', group: 'nangong', price: 1600, icon: '👑', desc: '稱霸南工街的終極門票。' },
    { id: 12, type: 'portal', name: '轉生大卡車', group: 'portal', price: 2000, icon: '🚚', desc: '異世界唯一指定特快車。' },
    { id: 13, type: 'prop', name: '百慕達海景別墅', group: 'orange', price: 1800, icon: '🏖️', desc: '無敵海景第一排，走過路過別錯過這塊熱門可買地！' },
    { id: 14, type: 'event', name: '機會（迷因爆發）', group: 'special', price: 0, icon: '❗', desc: '抽取一張機會事件卡。' },
    { id: 15, type: 'prop', name: '流量密碼交易所', group: 'orange', price: 2000, icon: '📈', desc: '只要夠荒謬，就能變現。' },
    { id: 16, type: 'vault', name: '✨ 聚富第', group: 'special', price: 0, icon: '🏯', desc: '【停下直通北側🏯聚富第・本島】進島自選 4 座豪門殿堂（豪門開箱 80% 豪賭／黑市 5 折拍賣／財閥霸道併購或收割／地王狂潮或復活蛋黃房二選一；3 回合個人冷卻，冷卻中改領 +800 翊幣）！' },
    { id: 17, type: 'prop', name: '史萊姆牧場', group: 'red', price: 2200, icon: '💧', desc: '合法壓榨最低階魔物的血汗工廠。' },
    { id: 18, type: 'prop', name: '魔王城收租處', group: 'red', price: 2200, icon: '🏰', desc: '勇者打完魔王後，發現房貸還是要繳。' },
    { id: 19, type: 'event', name: '酒館命運賭桌', group: 'special', price: 0, icon: '🎴', desc: '100% 觸發命運或高回報賭博事件卡！' },
    { id: 20, type: 'portal', name: '故障的任意門', group: 'portal', price: 2000, icon: '🚪', desc: '90% 準確，偶爾會把你送到浴室。' },
    { id: 21, type: 'prop', name: '賽博算命攤', group: 'yellow', price: 2600, icon: '🔮', desc: '用 AI 算紫微斗數，不準退幣。' },
    { id: 22, type: 'tax', name: '智商稅徵收處', group: 'special', price: 800, pct: 0.10, icon: '💸', desc: '【停下觸發】繳交 800 翊幣 或翊幣 10%（取較高值・無上限，70% 進聚富第；免稅世界線／黃金天帝／聖光保險庫全免，天使稱號 8 折，免死金牌可擋）。' },
    { id: 23, type: 'prop', name: '星光文創夜市', group: 'yellow', price: 2800, icon: '🏮', desc: '人潮爆滿的黃金商圈夜市，收租潛力十足！' },
    { id: 24, type: 'gotojail', name: '強制加班', group: 'special', price: 0, icon: '🚨', desc: '【停下觸發】被抓進【🏢 血汗公司大樓】強制加班並休息 1 回合（不進小黑屋，下回合暫停行動；⏳時空女神／🛡️免死金牌可免疫）！' },
    { id: 25, type: 'prop', name: '韭菜收割農場', group: 'green', price: 3000, icon: '🌱', desc: '春風吹又生，自動化收割中。' },
    { id: 26, type: 'supply', name: '元宇宙道具商店', group: 'special', price: 0, icon: '🛍️', desc: '【停下進店】精選 4 格貨架（含 75 折特惠／限量神話）自由購買，每次限購 1 件、可花 300 翊幣換貨 1 次，滿 4 格可 30% 以舊換新！' },
    { id: 27, type: 'event', name: '機會（全服事件）', group: 'special', price: 0, icon: '🎲', desc: '抽取一張影響全場的瘋狂事件卡。' },
    { id: 28, type: 'portal', name: '星際高鐵', group: 'portal', price: 2000, icon: '🚀', desc: '跨星系通勤，絕不誤點。' },
    { id: 29, type: 'prop', name: '外星人停機坪', group: 'blue', price: 3500, icon: '🛸', desc: '幽浮違停拖吊費極高。' },
    { id: 30, type: 'tax', name: '財富自由奢侈稅', group: 'special', price: 600, pct: 0.12, icon: '💎', desc: '【停下觸發】繳交 600 翊幣 或翊幣 12%（取較高值・無上限，70% 進聚富第；免稅世界線／黃金天帝／聖光保險庫全免，天使稱號 8 折，免死金牌可擋）。' },
    { id: 31, type: 'prop', name: '宇宙中心自由塔', group: 'blue', price: 4000, icon: '🗼', desc: '全場最貴地王，蓋滿豪宅踩一次直接破產。' }
  ];

  // 40 格豪華大局地圖（11×11，專為 6–10 人打造）
  const MAP_40 = [
    ...MAP_32.slice(0, 8),
    { id: 8, type: 'prop', name: '巷口精品咖啡廳', group: 'cyan', price: 1100, icon: '☕', desc: '手沖咖啡香氣四溢，小資族最愛打卡地產！' },
    { id: 9, type: 'prop', name: '加班膠囊旅館', group: 'cyan', price: 1200, icon: '🛏️', desc: '躺下 5 分鐘天就亮了。' },
    // 角位 10: 小黑屋
    { ...MAP_32[8], id: 10 },
    ...MAP_32.slice(9, 16).map((t, i) => ({ ...t, id: 11 + i })),
    { id: 18, type: 'prop', name: '廢片剪輯工作室', group: 'orange', price: 2000, icon: '🎬', desc: '三秒鐘一個反轉，流量保證。' },
    { id: 19, type: 'supply', name: '南工街黑市', group: 'special', price: 0, icon: '🛍️', desc: '【停下進店】精選 4 格貨架（含 75 折特惠／限量神話）自由購買，每次限購 1 件、可花 300 翊幣換貨 1 次，滿 4 格可 30% 以舊換新！' },
    // 角位 20: 聚富第
    { ...MAP_32[16], id: 20 },
    ...MAP_32.slice(17, 24).map((t, i) => ({ ...t, id: 21 + i })),
    { id: 28, type: 'prop', name: '飛升丹藥批發部', group: 'yellow', price: 2800, icon: '🧪', desc: '買十送一，吃壞不管。' },
    { id: 29, type: 'event', name: '命運（八卦風暴）', group: 'special', price: 0, icon: '❓', desc: '抽取一張瘋狂事件卡。' },
    // 角位 30: 強制加班
    { ...MAP_32[24], id: 30 },
    ...MAP_32.slice(25, 32).map((t, i) => ({ ...t, id: 31 + i })),
    { id: 38, type: 'prop', name: '星際加密礦場', group: 'indigo', price: 3600, icon: '⛏️', desc: '顯卡全速運轉，電費貴到炸。' },
    { id: 39, type: 'prop', name: '多元宇宙總部', group: 'blue', price: 4200, icon: '🌌', desc: '終極隱藏地王，收租天花板。' }
  ];


  // 稀有度與觸發權重設定
  const RARITIES = {
    common:    { id: 'common',    name: '普通', weight: 55, color: '#74b9ff' },
    rare:      { id: 'rare',      name: '稀有', weight: 28, color: '#a29bfe' },
    epic:      { id: 'epic',      name: '史詩', weight: 12, color: '#fd79a8' },
    legendary: { id: 'legendary', name: '傳說', weight: 5,  color: '#ffd700' },
    mythic:    { id: 'mythic',    name: '神話', weight: 1,  color: '#ef4444' },
    epoch:     { id: 'epoch',     name: '紀元', weight: 3,  color: '#00f0ff' }
  };

  // 🎯 v13.4.0 分階機率單一真相表（抽卡引擎與圖鑑共用，確保高稀有度看得到、抽得到且完全透明！）
  const ITEM_TIER_PROBS = { common: 22, rare: 28, epic: 28, legendary: 17.5, mythic: 4.5 };
  const EVENT_TIER_PROBS = { common: 32, rare: 36, epic: 18, legendary: 9.5, mythic: 4.5 };

  // 地產階級設定（普通 / 高級 / 傳奇）
  const PROPERTY_TIERS = {
    normal:    { id: 'normal',    name: '普通地產', short: '普通', color: '#74b9ff', rentMul: 1.0 },
    premium:   { id: 'premium',   name: '高級地產', short: '高級', color: '#a29bfe', rentMul: 1.18 },
    legendary: { id: 'legendary', name: '傳奇地產', short: '傳奇', color: '#ffd700', rentMul: 1.38 }
  };

  // 自動依地價補上既有地產的 tier 階級
  function attachTiers(list) {
    return list.map(t => {
      if (t.type !== 'prop' || t.tier) return t;
      const tier = t.price >= 3400 ? 'legendary' : (t.price >= 2000 ? 'premium' : 'normal');
      return { ...t, tier };
    });
  }

  // 全新 26 塊「普通 / 高級 / 傳奇」可買賣蓋房地產
  const EXTRA_26_PROPS = [
    // 普通地產 (10塊)
    { type: 'prop', tier: 'normal', group: 'brown',   name: '巷口豆漿店',     price: 950,  icon: '🥛', desc: '【普通地產】凌晨四點還在營業，燒餅油條配冰豆漿。' },
    { type: 'prop', tier: 'normal', group: 'brown',   name: '自助洗衣坊',     price: 1000,  icon: '🧺', desc: '【普通地產】雨天必爆滿，烘衣機永遠少一台。' },
    { type: 'prop', tier: 'normal', group: 'cyan',    name: '社畜便利商店',   price: 950,  icon: '🏪', desc: '【普通地產】珍食 65 折戰場，八點準時開搶。' },
    { type: 'prop', tier: 'normal', group: 'cyan',    name: '平價夾娃娃機店', price: 1100, icon: '🧸', desc: '【普通地產】保夾金額比買新的還貴。' },
    { type: 'prop', tier: 'normal', group: 'nangong', name: '南工街・鹽酥雞', price: 1300, icon: '🍗', desc: '【普通地產】蒜片九層塔免費加爆，整條街都聞得到。' },
    { type: 'prop', tier: 'normal', group: 'nangong', name: '南工街・手搖飲', price: 1450, icon: '🧋', desc: '【普通地產】微糖微冰是底線，珍珠永遠 Q 彈。' },
    { type: 'prop', tier: 'normal', group: 'orange',  name: '網咖包台聖地',   price: 1500, icon: '🖥️', desc: '【普通地產】泡麵加蛋比電競椅還讓人上癮。' },
    { type: 'prop', tier: 'normal', group: 'orange',  name: '深夜拉麵屋台',   price: 1650, icon: '🍜', desc: '【普通地產】加班完唯一能撫慰靈魂的豚骨湯頭。' },
    { type: 'prop', tier: 'normal', group: 'teal',    name: '夜市套圈圈攤',   price: 1200, icon: '⭕', desc: '【普通地產】一百元一桶，卻永遠只套中塑膠小鴨。' },
    { type: 'prop', tier: 'normal', group: 'teal',    name: '貓咪中途咖啡廳', price: 1550, icon: '🐈', desc: '【普通地產】主子心情好才讓你摸一下。' },
    // 高級地產 (10塊)
    { type: 'prop', tier: 'premium', group: 'red',    name: '妖精水晶工坊',   price: 2100, icon: '🔮', desc: '【高級地產】手工打磨高階魔晶，回本速度驚人。' },
    { type: 'prop', tier: 'premium', group: 'red',    name: '龍族溫泉會館',   price: 2350, icon: '♨️', desc: '【高級地產】龍息加熱天然硫磺泉，泡完精神百倍。' },
    { type: 'prop', tier: 'premium', group: 'yellow', name: '御劍飛行駕訓班', price: 2500, icon: '⚔️', desc: '【高級地產】保證考取仙界飛劍駕照，絕不墜機。' },
    { type: 'prop', tier: 'premium', group: 'yellow', name: '靈石期貨交易所', price: 2700, icon: '💹', desc: '【高級地產】修仙界華爾街，漲停板天天見。' },
    { type: 'prop', tier: 'premium', group: 'green',  name: '雲端算力中心',   price: 2900, icon: '🖧', desc: '【高級地產】上萬張顯卡日夜轟鳴印鈔中。' },
    { type: 'prop', tier: 'premium', group: 'green',  name: '量子股票大廳',   price: 3100, icon: '📊', desc: '【高級地產】在打開 App 前，你的股票同時處於漲停與跌停。' },
    { type: 'prop', tier: 'premium', group: 'indigo', name: '賽博霓虹夜總會', price: 3200, icon: '🌃', desc: '【高級地產】全息 DJ 徹夜狂歡，消費驚人。' },
    { type: 'prop', tier: 'premium', group: 'indigo', name: '浮空遊艇俱樂部', price: 3350, icon: '🛥️', desc: '【高級地產】停泊在雲層之上的富豪專屬碼頭。' },
    { type: 'prop', tier: 'premium', group: 'teal',   name: '秘境熱氣球莊園', price: 2400, icon: '🎈', desc: '【高級地產】俯瞰整座星環群島的網美打卡勝地。' },
    { type: 'prop', tier: 'premium', group: 'orange', name: '黃金盲盒旗艦店', price: 2250, icon: '🎁', desc: '【高級地產】抽到隱藏版立刻翻十倍身價。' },
    // 傳奇地產 (6塊)
    { type: 'prop', tier: 'legendary', group: 'blue',   name: '🌌 銀河星環賭場',   price: 4200, icon: '🎰', desc: '【傳奇地產】全星系最奢華不夜城，踩中過路費直衝天際！' },
    { type: 'prop', tier: 'legendary', group: 'blue',   name: '👑 黃金帝王歌劇院', price: 4600, icon: '🎭', desc: '【傳奇地產】純金穹頂打造，門票一張抵半年薪水！' },
    { type: 'prop', tier: 'legendary', group: 'indigo', name: '⚡ 雷神亞特蘭提斯', price: 4800, icon: '🔱', desc: '【傳奇地產】沉沒千年的黃金海底帝國，收租威力驚人！' },
    { type: 'prop', tier: 'legendary', group: 'yellow', name: '🐉 九天真龍天宮',   price: 5200, icon: '🐉', desc: '【傳奇地產】雲端仙界至高聖地，蓋滿豪宅無人能敵！' },
    { type: 'prop', tier: 'legendary', group: 'nangong',name: '🔥 南工街・傳奇總壇',price: 5500, icon: '🏮', desc: '【傳奇地產】南工街終極地王，集齊整條街直接制霸全服！' },
    { type: 'prop', tier: 'legendary', group: 'blue',   name: '💎 萬界創世神殿',   price: 6000, icon: '💎', desc: '【傳奇地產】宇宙最高價終極奇觀，踏入者非富即破產！' }
  ];

  // 60 格「萬界帝國超大星環」主圈地圖（融合原本 34 格核心格＋26 塊全新普通/高級/傳奇地產）
  function buildMap60() {
    const base = attachTiers(JSON.parse(JSON.stringify(MAP_32)));
    // 均勻穿插新地產，並額外配置多格「🎴 命運事件」與「🎁 道具補給站」（60 格共 8 事件＋6 補給站！）
    const seg0 = [
      ...base.slice(0, 4),
      { type: 'event', name: '命運轉折點', group: 'special', price: 0, icon: '🎴', desc: '觸發 1 張隨機事件（含高回報賭博局）！' },
      ...base.slice(4, 8),
      ...EXTRA_26_PROPS.slice(0, 5),
      { type: 'supply', name: '早市道具雜貨鋪', group: 'special', price: 0, icon: '🛍️', desc: '【停下進店】精選 4 格貨架（含 75 折特惠／限量神話）自由購買，每次限購 1 件、可花 300 翊幣換貨 1 次，滿 4 格可 30% 以舊換新！' }
    ];
    const seg1 = [
      ...base.slice(8, 12),
      { type: 'supply', name: '南工街道具屋', group: 'special', price: 0, icon: '🛍️', desc: '【停下進店】精選 4 格貨架（含 75 折特惠／限量神話）自由購買，每次限購 1 件、可花 300 翊幣換貨 1 次，滿 4 格可 30% 以舊換新！' },
      ...base.slice(12, 16),
      ...EXTRA_26_PROPS.slice(7, 12),
      { type: 'event', name: '街頭奇遇命運站', group: 'special', price: 0, icon: '🎴', desc: '100% 觸發命運或賭博事件卡！' }
    ];
    const seg2 = [
      ...base.slice(16, 20),
      { type: 'event', name: '奇遇命運祭壇', group: 'special', price: 0, icon: '🎴', desc: '觸發 1 張隨機事件（含高回報賭博局）！' },
      ...base.slice(20, 24),
      ...EXTRA_26_PROPS.slice(14, 19),
      { type: 'supply', name: '星環道具商店', group: 'special', price: 0, icon: '🛍️', desc: '【停下進店】精選 4 格貨架（含 75 折特惠／限量神話）自由購買，每次限購 1 件、可花 300 翊幣換貨 1 次，滿 4 格可 30% 以舊換新！' }
    ];
    const seg3 = [
      ...base.slice(24, 28),
      { type: 'event', name: '星際賭場命運站', group: 'special', price: 0, icon: '🎰', desc: '觸發 1 張隨機事件（含高回報賭博局）！' },
      ...base.slice(28, 32),
      ...EXTRA_26_PROPS.slice(21, 26),
      { type: 'supply', name: '傳奇黑市道具商店', group: 'special', price: 0, icon: '🛍️', desc: '【停下進店】精選 4 格貨架（含 75 折特惠／限量神話）自由購買，每次限購 1 件、可花 300 翊幣換貨 1 次，滿 4 格可 30% 以舊換新！' }
    ];
    return [...seg0, ...seg1, ...seg2, ...seg3].map((t, idx) => ({ ...t, id: idx }));
  }

  // 15 大專屬道具（含內聯 SVG 圖示）
  const ITEMS = [
    {
      id: 'pigeon', rarity: 'common', name: '蛋黃鴿', type: '干擾/防禦', target: 'any_or_self',
      desc: '對自己用：原地躺平領 +450 翊幣 並獲 1 回合「路障／香蕉皮免疫」（防白嫖套利）；對敵人用：指定放 1 位對手鴿子跳過下回合並順搶 500 翊幣 違約金！',
      svg: '<svg viewBox="0 0 64 64"><circle cx="32" cy="36" r="20" fill="#ffeaa7" stroke="#d35400" stroke-width="3"/><circle cx="32" cy="24" r="10" fill="#fdcb6e"/><polygon points="40,24 52,27 40,30" fill="#e17055"/><circle cx="35" cy="22" r="2.5" fill="#2d3436"/></svg>'
    },
    {
      id: 'glasses', rarity: 'common', name: '對半的眼鏡', type: '減傷', target: 'self',
      desc: '戴上破眼鏡！接下來 3 回合你付的過路費直接打 5 折！',
      svg: '<svg viewBox="0 0 64 64"><rect x="6" y="22" width="22" height="18" rx="4" fill="#74b9ff" stroke="#2d3436" stroke-width="3"/><rect x="36" y="22" width="22" height="18" rx="4" fill="#dfe6e9" stroke="#2d3436" stroke-width="3" stroke-dasharray="4 3"/><line x1="28" y1="30" x2="36" y2="30" stroke="#e17055" stroke-width="4"/></svg>'
    },
    {
      id: 'agenda', rarity: 'legendary', name: '國王議程', type: '全場改規', target: 'self',
      desc: '強制立法 3 回合：從「蓋房半價／過路費翻倍／發薪日翻倍」中選一項！',
      svg: '<svg viewBox="0 0 64 64"><rect x="12" y="10" width="40" height="46" rx="5" fill="#fff3c4" stroke="#b7791f" stroke-width="3"/><polygon points="20,26 26,18 32,24 38,18 44,26" fill="#f1c40f" stroke="#b7791f" stroke-width="2"/><line x1="20" y1="36" x2="44" y2="36" stroke="#b7791f" stroke-width="3"/><line x1="20" y1="44" x2="38" y2="44" stroke="#b7791f" stroke-width="3"/></svg>'
    },
    {
      id: 'fingers', rarity: 'legendary', name: '兩根中指', type: '終極反擊', target: 'self',
      desc: '啟動霸氣護盾：下一次踩到他人地產時過路費歸零並震掉該地 1 級建築（若無房可拆或受聖光罩保護，改反罰地主 1,200 翊幣 進聚富第）！',
      svg: '<svg viewBox="0 0 64 64"><rect x="16" y="10" width="10" height="32" rx="5" fill="#ffbe76" stroke="#2d3436" stroke-width="3"/><rect x="38" y="10" width="10" height="32" rx="5" fill="#ffbe76" stroke="#2d3436" stroke-width="3"/><rect x="10" y="34" width="44" height="20" rx="8" fill="#f0932b" stroke="#2d3436" stroke-width="3"/></svg>'
    },
    {
      id: 'iphone6', rarity: 'rare', name: '消失的iphone6', type: '破壞', target: 'other',
      desc: '指定「偷取」1 位對手身上的 1 個非詛咒道具進自己背包；若對方無道具，直接搶走 1,000 翊幣！',
      svg: '<svg viewBox="0 0 64 64"><rect x="18" y="8" width="28" height="48" rx="5" fill="#636e72" stroke="#2d3436" stroke-width="3"/><rect x="22" y="15" width="20" height="32" fill="#74b9ff" opacity="0.5"/><circle cx="32" cy="51" r="2.5" fill="#dfe6e9"/><line x1="14" y1="50" x2="50" y2="14" stroke="#ff7675" stroke-width="4"/></svg>'
    },
    {
      id: 'scooter', rarity: 'epic', name: '跨殺小歐兜賣', type: '機動/搶劫', target: 'self',
      desc: '台味飆車！自選前進 1～12 格，沿途經過的每位玩家都會嚇到掉 500 翊幣 進你口袋！',
      svg: '<svg viewBox="0 0 64 64"><circle cx="18" cy="46" r="9" fill="#2d3436"/><circle cx="48" cy="46" r="9" fill="#2d3436"/><path d="M18 46 L28 28 L44 28 L48 46" fill="none" stroke="#e84393" stroke-width="6" stroke-linecap="round"/><line x1="42" y1="18" x2="50" y2="28" stroke="#f1c40f" stroke-width="5"/></svg>'
    },
    {
      id: 'haircut', rarity: 'rare', name: '國王理髮卷', type: '拆遷', target: 'other',
      desc: '強制剃頭！指定挑選 1 位其他玩家，將他最高等級建築剪掉 1 級（有蛋黃房時 35% 機率改炸毀 1 棟蛋黃房）；若無房則剪掉 15% 翊幣進聚富第。',
      svg: '<svg viewBox="0 0 64 64"><circle cx="20" cy="44" r="8" fill="none" stroke="#e17055" stroke-width="4"/><circle cx="44" cy="44" r="8" fill="none" stroke="#e17055" stroke-width="4"/><line x1="24" y1="38" x2="46" y2="12" stroke="#636e72" stroke-width="4"/><line x1="40" y1="38" x2="18" y2="12" stroke="#636e72" stroke-width="4"/></svg>'
    },
    {
      id: 'exam', rarity: 'rare', name: '爆氣英文考卷', type: '互動陷阱', target: 'other',
      desc: '指定丟給 1 位其他玩家！他下回合前須答爆笑英文題，答錯罰 800 翊幣 並進小黑屋！',
      svg: '<svg viewBox="0 0 64 64"><rect x="12" y="8" width="40" height="48" rx="4" fill="#fff" stroke="#d63031" stroke-width="3"/><text x="32" y="34" text-anchor="middle" font-size="22" font-weight="900" fill="#d63031">F-</text><line x1="18" y1="44" x2="46" y2="44" stroke="#b2bec3" stroke-width="3"/></svg>'
    },
    {
      id: 'hotpot', rarity: 'epic', name: '爆辣三媽臭臭鍋', type: '衝刺/範圍', target: 'self',
      desc: '辣到起飛！本回合擲骰點數 ×2 衝刺，停下後前後 2 格內玩家退後 3 格並付 800 翊幣 解辣！',
      svg: '<svg viewBox="0 0 64 64"><ellipse cx="32" cy="36" rx="22" ry="12" fill="#d63031" stroke="#2d3436" stroke-width="3"/><path d="M10 36 Q10 54 32 54 Q54 54 54 36 Z" fill="#636e72" stroke="#2d3436" stroke-width="3"/><path d="M24 22 Q26 12 22 8 M34 20 Q38 10 34 6 M42 22 Q46 14 42 10" stroke="#fdcb6e" stroke-width="3" fill="none"/></svg>'
    },
    {
      id: 'bread', rarity: 'common', name: '被捶爆的麵包', type: '干擾控制', target: 'other',
      desc: '指定硬塞進 1 位對手嘴裡！對方下回合限單骰＋禁道具，且你順手獲得 500 翊幣 賠償費！',
      svg: '<svg viewBox="0 0 64 64"><ellipse cx="32" cy="38" rx="26" ry="11" fill="#e1b12c" stroke="#8c5a11" stroke-width="3"/><path d="M16 35 L24 41 L32 33 L42 42 L49 36" fill="none" stroke="#8c5a11" stroke-width="3"/><text x="32" y="24" text-anchor="middle" font-size="16">💥</text></svg>'
    },
    {
      id: 'roadblock', rarity: 'rare', name: '三角錐路障', type: '地圖陷阱', target: 'self',
      desc: '經典神技！在前方 1–8 格任選一格擺放 3D 路障，下一個經過的對手會強制停在該格（不會攔停自己）！',
      svg: '<svg viewBox="0 0 64 64"><polygon points="32,8 52,54 12,54" fill="#ff7626" stroke="#2d3436" stroke-width="3"/><rect x="18" y="30" width="28" height="8" fill="#ffffff"/><rect x="8" y="52" width="48" height="6" rx="2" fill="#2d3436"/></svg>'
    },
    {
      id: 'landmine', rarity: 'epic', name: '實體地雷', type: '地圖陷阱', target: 'self',
      desc: '在前方 1–8 格埋下 3D 閃爍地雷！下一個踩到或經過的對手被炸飛，罰 1,200 翊幣 進聚富第並關進小黑屋（不會炸到自己）！',
      svg: '<svg viewBox="0 0 64 64"><circle cx="32" cy="36" r="18" fill="#2d3436" stroke="#636e72" stroke-width="3"/><circle cx="32" cy="36" r="6" fill="#ff3b30"/><line x1="32" y1="10" x2="32" y2="18" stroke="#ff3b30" stroke-width="4"/><line x1="12" y1="36" x2="18" y2="36" stroke="#ff3b30" stroke-width="4"/><line x1="46" y1="36" x2="52" y2="36" stroke="#ff3b30" stroke-width="4"/></svg>'
    },
    {
      id: 'zhewei_fist', rarity: 'legendary', name: '喆威鐵拳', type: '強力破壞', target: 'other',
      desc: '自選 1 位對手揮出霸氣鐵拳！震掉最高級建築 1 級（或 40% 炸毀蛋黃房）並直接掠奪 1,200 翊幣 進自己口袋（無房改掠奪 1,800 翊幣）！',
      svg: '<svg viewBox="0 0 64 64"><rect x="14" y="20" width="36" height="28" rx="8" fill="#e17055" stroke="#2d3436" stroke-width="3"/><rect x="14" y="14" width="9" height="14" rx="4" fill="#fab1a0" stroke="#2d3436" stroke-width="2.5"/><rect x="23" y="12" width="9" height="16" rx="4" fill="#fab1a0" stroke="#2d3436" stroke-width="2.5"/><rect x="32" y="12" width="9" height="16" rx="4" fill="#fab1a0" stroke="#2d3436" stroke-width="2.5"/><rect x="41" y="14" width="9" height="14" rx="4" fill="#fab1a0" stroke="#2d3436" stroke-width="2.5"/><path d="M8 10 L16 18 M56 10 L48 18" stroke="#ffd700" stroke-width="4" stroke-linecap="round"/></svg>'
    },
    {
      id: 'chali_shield', rarity: 'legendary', name: '茶哩王盾牌', type: '絕對防禦', target: 'self',
      desc: '回甘就像現泡！啟動 2 回合茶香金盾：期間免疫所有過路費、道具與地獄隨機攻擊，並立即治癒身上所有角鬥傷勢（骨折／內傷／挫傷）！',
      svg: '<svg viewBox="0 0 64 64"><path d="M32 6 L54 16 V34 C54 47 44 55 32 59 C20 55 10 47 10 34 V16 Z" fill="#2ecc71" stroke="#ffd700" stroke-width="4"/><path d="M24 34 Q32 18 42 26 Q38 42 24 34 Z" fill="#ffeaa7" stroke="#1e8449" stroke-width="2"/></svg>'
    },
    {
      id: 'curry_bat', rarity: 'epic', name: '咖哩大棒', type: '擊飛控制', target: 'other',
      desc: '濃郁咖哩重擊！指定將 1 位對手一棒打飛 5 格、下回合限單骰，再把對方打掉 1,000 翊幣 進你口袋！',
      svg: '<svg viewBox="0 0 64 64"><line x1="14" y1="50" x2="48" y2="16" stroke="#d35400" stroke-width="11" stroke-linecap="round"/><line x1="14" y1="50" x2="22" y2="42" stroke="#2d3436" stroke-width="9" stroke-linecap="round"/><circle cx="48" cy="16" r="7" fill="#f39c12" stroke="#b7791f" stroke-width="2.5"/></svg>'
    },
    {
      id: 'stinky_poop', rarity: 'common', name: '臭烘烘的翔', type: '詛咒佔格', target: 'self', unremovable: true,
      desc: '踩到大冰奶遺留物強制拾取！死死佔據 1 個道具欄位，期間無法使用也無法丟棄，必須累積行走滿 35 格才會自動消失！',
      svg: '<svg viewBox="0 0 64 64"><path d="M16 50 C10 50 10 38 20 38 C16 32 20 24 28 24 C26 16 34 10 36 16 C40 16 44 22 40 26 C48 26 50 36 44 38 C54 38 54 50 48 50 Z" fill="#8b5a2b" stroke="#4a2c11" stroke-width="3"/><circle cx="26" cy="40" r="2.5" fill="#fff"/><circle cx="38" cy="40" r="2.5" fill="#fff"/><path d="M20 14 Q18 8 22 4 M32 10 Q30 5 34 2 M44 14 Q42 8 46 4" stroke="#7bed9f" stroke-width="3" fill="none" stroke-linecap="round"/></svg>'
    },
    {
      id: 'remote_dice', rarity: 'epic', name: '遙控骰子', type: '控步位移', target: 'self',
      desc: '精準遙控骰子點數（1～6 任選），立刻前進指定步數，搶地避雷必備！',
      svg: '<svg viewBox="0 0 64 64"><rect x="12" y="12" width="40" height="40" rx="8" fill="#fffdf5" stroke="#2563eb" stroke-width="4"/><circle cx="24" cy="24" r="4" fill="#ef4444"/><circle cx="40" cy="40" r="4" fill="#ef4444"/><circle cx="32" cy="32" r="4" fill="#2563eb"/></svg>'
    },
    {
      id: 'magnet', rarity: 'epic', name: '強力磁鐵', type: '控步位移', target: 'other',
      desc: '將 1 位對手直接吸到你目前所在的格子：若為你的地產立刻強制收租，否則順手吸走對方 600 翊幣 磁力費！',
      svg: '<svg viewBox="0 0 64 64"><path d="M16 14 V34 A16 16 0 0 0 48 34 V14 H38 V34 A6 6 0 0 1 26 34 V14 Z" fill="#ef4444" stroke="#7f1d1d" stroke-width="3"/><rect x="16" y="14" width="10" height="9" fill="#cbd5e1"/><rect x="38" y="14" width="10" height="9" fill="#cbd5e1"/></svg>'
    },
    {
      id: 'swap_pos', rarity: 'legendary', name: '乾坤大挪移', type: '控步位移', target: 'other',
      desc: '與對手互換棋盤位置，順手洗劫對方完整 10% 翊幣（最低 800 翊幣・無上限），若對方被換到你的地產上更會立刻強制收租！',
      svg: '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="22" fill="#4f46e5" stroke="#fde047" stroke-width="3"/><path d="M20 26 H44 L38 20 M44 38 H20 L26 44" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>'
    },
    {
      id: 'free_pass', rarity: 'epic', name: '免費通行證', type: '防禦反制', target: 'self',
      desc: '留在背包或預先啟用皆可！踩到對手地產需付過路費時，可當下自由選擇是否亮證免單！',
      svg: '<svg viewBox="0 0 64 64"><rect x="10" y="16" width="44" height="32" rx="6" fill="#10b981" stroke="#064e3b" stroke-width="3"/><path d="M22 32 L29 39 L43 24" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>'
    },
    {
      id: 'credit_card', rarity: 'epic', name: '信用卡盜刷', type: '經濟反制', target: 'other',
      desc: '指定 1 位對手盜刷完整 12% 翊幣（最低 500 翊幣・無上限）匯入自己口袋！',
      svg: '<svg viewBox="0 0 64 64"><rect x="8" y="16" width="48" height="32" rx="5" fill="#1e293b" stroke="#fbbf24" stroke-width="3"/><rect x="8" y="24" width="48" height="7" fill="#fbbf24"/><rect x="15" y="36" width="14" height="5" rx="2" fill="#38bdf8"/></svg>'
    },
    {
      id: 'rent_double', rarity: 'rare', name: '租金翻倍券', type: '地產增益', target: 'self',
      desc: '點選你名下任一地產，接下來 4 回合該地過路費直接 ×2 倍！',
      svg: '<svg viewBox="0 0 64 64"><rect x="10" y="12" width="44" height="40" rx="8" fill="#fef08a" stroke="#d97706" stroke-width="3"/><text x="32" y="40" text-anchor="middle" font-size="24" font-weight="900" fill="#b45309">×2</text></svg>'
    },
    {
      id: 'shop_seal', rarity: 'rare', name: '強制封店貼條', type: '地產攻防', target: 'other',
      desc: '點選對手任一地產查封 3 回合（無法收租與蓋房），並對地主開出 600 翊幣 違規罰單進聚富第！',
      svg: '<svg viewBox="0 0 64 64"><rect x="10" y="22" width="44" height="20" rx="3" fill="#ef4444" stroke="#7f1d1d" stroke-width="3" transform="rotate(-14 32 32)"/><text x="32" y="37" text-anchor="middle" font-size="14" font-weight="900" fill="#fff" transform="rotate(-14 32 32)">封條</text></svg>'
    },
    {
      id: 'free_build', rarity: 'legendary', name: '免費違建包', type: '地產增益', target: 'self',
      desc: '立刻將你名下 1 塊未滿級主圈地產免費升級 +1 級（最高直達 Lv.3 傳奇奇觀，不限同色街區）！',
      svg: '<svg viewBox="0 0 64 64"><path d="M18 46 L42 22 L48 28 L24 52 Z" fill="#b45309"/><rect x="34" y="12" width="18" height="10" rx="2" fill="#64748b" transform="rotate(45 43 17)"/></svg>'
    },
    {
      id: 'force_buy', rarity: 'legendary', name: '強制徵收令', type: '地產攻防', target: 'other',
      desc: '以「地皮原價 6 折（0.6×）」霸氣徵收對手名下 1 塊 Lv.2 以下的高價地產，強勢搶奪核心地段！',
      svg: '<svg viewBox="0 0 64 64"><rect x="14" y="10" width="36" height="44" rx="4" fill="#fff8dc" stroke="#b45309" stroke-width="3"/><circle cx="40" cy="42" r="8" fill="#dc2626"/><path d="M22 22 H42 M22 30 H36" stroke="#78350f" stroke-width="3"/></svg>'
    },
    {
      id: 'banana_peel', rarity: 'common', name: '滑溜香蕉皮', type: '實體陷阱', target: 'self',
      desc: '在前方 1–8 格任選一格擺放 3D 香蕉皮，下個路過的對手滑倒多衝 3 格並掉 600 翊幣 進聚富第（不會滑倒自己）！',
      svg: '<svg viewBox="0 0 64 64"><path d="M32 14 C36 28 50 38 54 44 C44 46 36 42 32 34 C28 42 20 46 10 44 C14 38 28 28 32 14 Z" fill="#facc15" stroke="#a16207" stroke-width="3"/></svg>'
    },
    {
      id: 'water_meter', rarity: 'epic', name: '查水表通報', type: '派對搞怪', target: 'other',
      desc: '指定 1 位對手送進小黑屋配合調查 1 回合，並強制查扣 1,000 翊幣 進聚富第！',
      svg: '<svg viewBox="0 0 64 64"><circle cx="32" cy="34" r="20" fill="#38bdf8" stroke="#0369a1" stroke-width="4"/><path d="M32 34 L42 24" stroke="#ef4444" stroke-width="4" stroke-linecap="round"/><circle cx="32" cy="34" r="3" fill="#0f172a"/></svg>'
    },
    {
      id: 'fate_shuffle', rarity: 'epic', name: '命運大洗牌', type: '派對搞怪', target: 'self',
      desc: '打亂全場非詛咒道具並免費加碼 1 張新道具重新分配（發動者優先拿取），再領 +1,000 翊幣 混亂紅利！',
      svg: '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="22" fill="#8b5cf6" stroke="#fde047" stroke-width="3"/><path d="M22 22 C32 16 44 24 42 34 C40 44 24 46 20 36" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round"/></svg>'
    },
    {
      id: 'triple_dice', rarity: 'epic', name: '狂飆三骰卡', type: '控步位移', target: 'self',
      desc: '接下來 3 回合內，每次擲骰額外多 1 顆骰子（共 3 顆，最高直衝 18 步！受限單骰時不扣次數）。',
      svg: '<svg viewBox="0 0 64 64"><rect x="8" y="24" width="22" height="22" rx="4" fill="#fffbeb" stroke="#f59e0b" stroke-width="3"/><rect x="21" y="10" width="22" height="22" rx="4" fill="#fffbeb" stroke="#ef4444" stroke-width="3"/><rect x="34" y="26" width="22" height="22" rx="4" fill="#fffbeb" stroke="#3b82f6" stroke-width="3"/><circle cx="32" cy="21" r="3" fill="#ef4444"/></svg>'
    },
    {
      id: 'double_salary', rarity: 'legendary', name: '雙倍發薪券', type: '經濟增益', target: 'self',
      desc: '留在背包或預先啟用皆可！下次經過或精準踩到發薪日時自動觸發，薪水直接 ×2 倍（依地圖動態發薪基準倍增）！',
      svg: '<svg viewBox="0 0 64 64"><rect x="10" y="16" width="44" height="32" rx="6" fill="#fde047" stroke="#b45309" stroke-width="3"/><text x="32" y="39" text-anchor="middle" font-size="20" font-weight="900" fill="#92400e">薪×2</text></svg>'
    },
    {
      id: 'gamble_charm', rarity: 'legendary', name: '賭神護符', type: '命運必勝', target: 'self',
      desc: '留在背包或預先啟用皆可！觸發賭博事件、蛋黃 VIP 閘口或聚富第轉盤時，可當下自由選擇消耗並 100% 必勝／直拿 60%！',
      svg: '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="22" fill="#10b981" stroke="#fde047" stroke-width="4"/><text x="32" y="40" text-anchor="middle" font-size="26">🍀</text></svg>'
    },
    {
      id: 'death_shield', rarity: 'legendary', name: '免死金牌', type: '防禦反制', target: 'self',
      desc: '留在背包或預先啟用皆可！遇到過路費、扣稅格、負面事件、地雷或進小黑屋／教務處時，皆可當下自由選擇是否消耗抵擋！',
      svg: '<svg viewBox="0 0 64 64"><path d="M32 8 L52 16 V34 C52 46 42 54 32 58 C22 54 12 46 12 34 V16 Z" fill="#fbbf24" stroke="#92400e" stroke-width="3"/><text x="32" y="40" text-anchor="middle" font-size="20" font-weight="900" fill="#78350f">免</text></svg>'
    },
    {
      id: 'wealth_box', rarity: 'legendary', name: '暴富盲盒', type: '經濟增益', target: 'self',
      desc: '立刻開出 1,000 翊幣 ～ 2,600 翊幣 隨機翊幣大獎（以小博大），並額外附贈 1 張隨機道具！',
      svg: '<svg viewBox="0 0 64 64"><rect x="12" y="22" width="40" height="30" rx="5" fill="#ec4899" stroke="#831843" stroke-width="3"/><rect x="10" y="16" width="44" height="10" rx="3" fill="#f472b6" stroke="#831843" stroke-width="3"/><rect x="28" y="16" width="8" height="36" fill="#fde047"/></svg>'
    },
    {
      id: 'vault_siphon', rarity: 'legendary', name: '聚富第抽水機', type: '經濟增益', target: 'self',
      desc: '直接從聚富第獎池抽走 30% 翊幣進自己口袋（保底 1,000・上限 4,500 翊幣，金庫低於底池將自動補滿）。',
      svg: '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="22" fill="#f59e0b" stroke="#78350f" stroke-width="3"/><text x="32" y="40" text-anchor="middle" font-size="24">🧲</text></svg>'
    },
    {
      id: 'court_summons', rarity: 'legendary', name: '法院傳票', type: '律政強制', target: 'other',
      desc: '【👑傳說・指定對手】向任 1 位對手發出法院傳票（茶哩盾／垃圾桶護體可擋），對方須二選一：① 庭外和解：立刻支付「當前現金 15%（無上限・超頻 25%）」直接進你口袋；② 硬扛拒繳：關小黑屋 2 回（交保加倍至 1,000）＋最高價主圈地查封 2 回（超頻 3 回），你另領 +1,000 勝訴補償！（被告免死金牌可撤銷）',
      svg: '<svg viewBox="0 0 64 64"><rect x="12" y="8" width="40" height="48" rx="6" fill="#fef3c7" stroke="#d97706" stroke-width="3.5"/><path d="M22 22h20M22 31h20M22 40h13" stroke="#92400e" stroke-width="3" stroke-linecap="round"/><circle cx="43" cy="44" r="9" fill="#dc2626" stroke="#fde047" stroke-width="2"/><text x="43" y="48" text-anchor="middle" font-size="11" font-weight="900" fill="#fff">法</text></svg>'
    },
    {
      id: 'portal_pass', rarity: 'rare', name: '萬界星門通行券', type: '空間躍遷', target: 'self',
      desc: '【💎稀有】原地立即開啟【🌐 萬界浮空樞紐】前往八大浮空島（免費隨機抽／直通賭場＆競技場／付 400 自選銀行、神廟、工坊、蛋黃 VIP），完成後平滑返原格且不影響本回合擲骰！',
      svg: '<svg viewBox="0 0 64 64"><rect x="6" y="14" width="52" height="36" rx="8" fill="#0c4a6e" stroke="#38bdf8" stroke-width="3.5"/><circle cx="6" cy="32" r="6" fill="#0f172a"/><circle cx="58" cy="32" r="6" fill="#0f172a"/><circle cx="32" cy="32" r="11" fill="none" stroke="#fde047" stroke-width="3"/><circle cx="32" cy="32" r="5" fill="#38bdf8"/><path d="M18 22h6M40 22h6M18 42h6M40 42h6" stroke="#7dd3fc" stroke-width="2.5" stroke-linecap="round"/></svg>'
    },
    {
      id: 'any_door', rarity: 'mythic', name: '任意門・時空躍遷', type: '空間支配', target: 'self',
      desc: '【🔴神話】行動前使用：立刻獲得 +1,500 翊幣 時空躍遷紅利，並傳送到主圈任意指定格位立即結算（取代本次擲骰，飛起點可直領動態踩點發薪！）',
      svg: '<svg viewBox="0 0 64 64"><rect x="14" y="8" width="36" height="48" rx="4" fill="#ec4899" stroke="#fde047" stroke-width="3"/><rect x="20" y="14" width="24" height="36" fill="#be185d"/><circle cx="39" cy="32" r="3" fill="#fde047"/></svg>'
    },
    {
      id: 'blank_check', rarity: 'mythic', name: '強制徵收令・空白支票', type: '資產掠奪', target: 'self',
      desc: '【🔴神話・背包即時觸發】踩到對手任意等級地產（含 Lv.3 滿級奇觀）時選用：免付過路費，直接以「地皮原價 ＋ 建築估值 50%」連地帶房買斷！',
      svg: '<svg viewBox="0 0 64 64"><rect x="8" y="16" width="48" height="32" rx="5" fill="#991b1b" stroke="#fde047" stroke-width="3"/><text x="32" y="38" text-anchor="middle" font-size="16" font-weight="900" fill="#fef08a">空白支票</text></svg>'
    },
    {
      id: 'black_card', rarity: 'mythic', name: '財富轉移黑卡', type: '借刀殺人', target: 'self',
      desc: '【🔴神話・背包即時觸發】踩到對手地產需付過路費時選用：指定場上另一名存活玩家替你全額買單（2人局改為免單＋地主反繳50%進聚富第）！',
      svg: '<svg viewBox="0 0 64 64"><rect x="8" y="16" width="48" height="32" rx="5" fill="#0f172a" stroke="#ef4444" stroke-width="3"/><rect x="8" y="24" width="48" height="6" fill="#ef4444"/><text x="32" y="42" text-anchor="middle" font-size="11" font-weight="900" fill="#fde047">BLACK CARD</text></svg>'
    },
    {
      id: 'time_hourglass', rarity: 'mythic', name: '逆轉時光沙漏', type: '時光讀檔', target: 'self',
      desc: '【🔴神話・隨時／破產自動彈出】將你的位置、翊幣與手牌完整恢復至「上回合開始時」狀態滿血復活（其他玩家不變，消耗後自動移除防無限複製）！',
      svg: '<svg viewBox="0 0 64 64"><polygon points="16,10 48,10 34,32 48,54 16,54 30,32" fill="#dc2626" stroke="#fde047" stroke-width="3"/><circle cx="32" cy="32" r="4" fill="#fef08a"/></svg>'
    },
    {
      id: 'golden_plot', rarity: 'mythic', name: '地價暴漲券・黃金地段', type: '霸權奇觀', target: 'self',
      desc: '【🔴神話】永久標記你名下 1 塊主圈地產為「🌟黃金地段」，基礎過路費永久 ×2 倍（再疊加建築倍率！每人限 1 塊，不可疊加租金翻倍券）！',
      svg: '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="22" fill="#b91c1c" stroke="#fde047" stroke-width="4"/><text x="32" y="40" text-anchor="middle" font-size="22" font-weight="900" fill="#fef08a">×3</text></svg>'
    }
  ];

  // 30 張完整事件卡（已移除任何「【方案X】」前綴）
  const EVENTS = [
    { id: 1, rarity: 'legendary', icon: '🌟', name: '天選之人：直達聚富第', desc: '財神爺點名！立刻瞬移到【聚富第】直通正北【🏯 聚富第・本島】自選 4 座豪門殿堂大獎！' },
    { id: 2, rarity: 'common', icon: '🧋', name: '大冰奶發威', desc: '早餐店大冰奶起效，肚子劇痛！立刻退後 3 格並在落點遺留 1 坨 3D【💩 臭烘烘的翔】（踩中者強制佔格 35 步）！' },
    { id: 3, rarity: 'common', icon: '📱', name: '迷因廢片爆紅', desc: '隨手拍的梗圖破百萬點閱，全場每位玩家各打賞你 600 翊幣！' },
    { id: 4, rarity: 'common', icon: '🍢', name: '南工街大團購', desc: '宵夜太香！全場各付 500 翊幣 團購費（由持有最多南工街地產者領走半數、半數進聚富第；無人持有則全進聚富第），抽卡者另領 +800 翊幣 團購主紅利！' },
    { id: 5, rarity: 'common', icon: '🤖', name: 'AI 取代了你的工作', desc: '獲得資遣費 1,100 翊幣，下一回合暫停行動去進修下指令！' },
    { id: 6, rarity: 'legendary', icon: '⚖️', name: '劫富濟貧（均富卡）', desc: '全場翊幣最多者分出 20% 翊幣，平均發給翊幣最少的 2 位玩家！' },
    { id: 7, rarity: 'rare', icon: '🏚️', name: '房市泡沫預警', desc: '全場玩家名下每棟房屋繳交 350 翊幣 維修稅（70% 匯入聚富第）。' },
    { id: 8, rarity: 'rare', icon: '🫓', name: '老闆畫的大餅兌現了', desc: '奇蹟發生！老闆真的發錢了，立刻獲得 1,400 翊幣 獎金！' },
    { id: 9, rarity: 'common', icon: '🛒', name: '手滑按到全部清空', desc: '不小心把購物車結帳了，損失 800 翊幣（免死金牌可抵擋，70% 匯入聚富第）！' },
    { id: 10, rarity: 'rare', icon: '🚚', name: '轉生卡車失控', desc: '指定任一位玩家互換位置，並獲得 +1,000 翊幣 異世界轉生津貼！' },
    { id: 11, rarity: 'rare', icon: '❄️', name: '又是一年冬別來無恙', desc: '寒冬送暖！全場休戰 1 回合互免過路費，抽卡者爽領 900 翊幣 暖冬津貼！' },
    { id: 12, rarity: 'rare', icon: '🎯', name: 'bingo答對了', desc: '猜單雙數！猜中爽領 1,200 翊幣＋隨機道具 1 個；猜錯僅罰 600 翊幣 進聚富第！' },
    { id: 13, rarity: 'epic', icon: '🎉', name: '翊起來嗨', desc: '派對開始！全場衝刺 1–6 格，所有玩家領 450 翊幣 派對紅包（抽卡者領 900 翊幣）！' },
    { id: 14, rarity: 'common', icon: '🦆', name: '翊逼翊逼鴨鴨', desc: '指定 1 位玩家陪你倒退 3 格，兩人獲得 2 回合過路費 5 折並各領 +600 翊幣 補貼！' },
    { id: 15, rarity: 'legendary', icon: '⚡', name: '雅玲的威壓', desc: '強大氣場降臨！全場上繳完整 10% 翊幣（最低 300 翊幣・無上限）進聚富第，抽卡者下回合禁用道具！' },
    { id: 16, rarity: 'common', icon: '🌳', name: '抱樹吧你', desc: '飛往中央【聚寶盆發財樹】抱樹冷靜 1 回（領 +1,000＋免費通行盾 ×1）！下回合結束抱樹時觸發心理戰：可秘密選擇「😈 偷順走聚寶盆 20%（600–2,500）」或「😇 清白收手」，其餘玩家表決舉報或吃瓜——真偷被抓退錢進小黑屋 1 回（出獄回原位），沒偷被舉報則對誣衊者簽發【⚖️ 聚富第法院傳票】！' },
    { id: 17, rarity: 'rare', icon: '🚽', name: '廁所是你的歸宿', desc: '強制傳送進小黑屋蹲 1 回合，但出來時獲得通體舒暢（下次擲骰 +3）。' },
    { id: 18, rarity: 'epic', icon: '👨‍👦', name: '父與子', desc: '指定 1 位玩家結為父子 3 回合：兒子過路費上貢 30%，但踩爸爸地免費！' },
    { id: 19, rarity: 'rare', icon: '🤡', name: '當你的人生是個笑話誰還需要過愚人節', desc: '全場大笑並每人打賞你 500 翊幣 同情費，且立即獲得 1 層【免死金牌】護盾！' },
    { id: 20, rarity: 'rare', icon: '💢', name: '你啦你啦我生氣', desc: '指定 1 位玩家出氣，隨機搶走他 1 個道具（若無道具直接搶 1,200 翊幣），並讓他下回合限單骰！' },
    { id: 21, rarity: 'rare', icon: '🎰', name: '嚕一發？', desc: '免費命運拉霸！大吉 +1,600 翊幣、中吉 2 道具＋600 翊幣、小凶僅罰 500 翊幣（不再罰站）！' },
    { id: 22, rarity: 'epic', icon: '🥊', name: '宗聖回手掏', desc: '討回你最近一次付出的過路費；若尚未付過，獲得 1 次反殺地主護盾（下次踩敵地免單並令地主倒賠全額）並領 +500 翊幣 氣勢紅包！' },
    { id: 23, rarity: 'common', icon: '👀', name: '你手放在下面幹什麼', desc: '當場社死！繳交 600 翊幣 封口費進聚富第（免死金牌可抵擋；聖光保險庫減免 75%）並公開資產狀態 2 回合！' },
    { id: 24, rarity: 'common', icon: '🍞', name: '捶爆你的麵包', desc: '氣到把麵包捶扁！原地掉落 3D【被捶爆的麵包】道具，經過或停下者自動撿起。' },
    { id: 25, rarity: 'rare', icon: '👖', name: '你不該有褲子', desc: '二選一：花 700 翊幣 急買新褲進聚富第，或光腿省錢領 +300 翊幣 通風補貼（2 回合無法收租）！' },
    { id: 26, rarity: 'epic', icon: '🍊', name: '去操場舉柑橘', desc: '指定 1 位玩家一起到中央發財樹旁頭頂 3D 巨型橘子罰站 1 回合（若點名首富，對方額外繳 400 翊幣 進聚富第）！' },
    { id: 27, rarity: 'epic', icon: '🗑️', name: '抱垃圾桶跑一圈', desc: '抱起 3D 綠色垃圾桶加速繞場跑回原位！身上 10% 翊幣平均灑給其他玩家，並獲得 2 次免租免干擾計次護體！' },
    { id: 28, rarity: 'rare', icon: '🏫', name: '上課打手槍被抓到', desc: '當場被教官抓包！立刻送去【教務處】關禁閉 2 個回合，且結束後的第一回合手軟只能投 1 顆骰子！' },
    { id: 29, rarity: 'rare', icon: '🙇', name: '不要打我大哥', desc: '滑跪求饒成功！免費獲得 1 層 3 折過路費護盾，大哥還反賞你 +400 翊幣 紅包！' },
    { id: 30, rarity: 'common', icon: '🎮', name: '上課打遊戲被抓到', desc: '手機沒收！立刻送去【教務處】關禁閉 1 個回合反省！' },
    { id: 31, rarity: 'epic', icon: '👑', name: '蛋黃區 VIP 直通抽獎', desc: '獲得 VIP 禮遇！半價特惠 1,500 翊幣（原價 3,000 翊幣）隨機抽出 1 棟未持有且未破壞的蛋黃奇觀房永久歸屬！' },
    { id: 32, rarity: 'legendary', icon: '🏗️', name: '全城都更狂潮', desc: '主圈地產大都更！抽卡者免費升級名下 1 棟未滿級地產（+1 級）＋每塊自有地產領 400 翊幣 補助（無可升地產則領 2,500 翊幣＋1 道具）！' },
    { id: 33, rarity: 'rare', icon: '💎', name: '豪宅稅與居住正義', desc: '豪宅稅開徵！主圈每棟 Lv.2 以上建築皆繳 500 翊幣 進聚富第（無上限）；無 Lv.2 建築者反領 1,000 翊幣 居住正義補助！' },
    { id: 34, rarity: 'epic', icon: '🎰', name: '地下德州撲克', desc: '賭桌開局！可自由下注 1,000 翊幣 / 2,500 翊幣 / 4,000 翊幣（或放棄）：55% 機率直接 ×2 倍帶走，45% 籌碼全進聚富第！' },
    { id: 35, rarity: 'rare', icon: '🎲', name: '莊家比大小', desc: '可下注 1,500 翊幣 或 3,000 翊幣 現場擲單骰：4–5 點贏 ×2 倍、6 點暴擊 ×3 倍＋送 1 道具、1–3 點籌碼沒收！' },
    { id: 36, rarity: 'legendary', icon: '📈', name: '幣圈高倍合約', desc: '秘密開單（僅自己可見）：選不開單／做多／做空、5x–10x 槓桿與 10%–100% 翊幣倉位！採【4-4-2 動態權重】（40% 槓桿遞減＋40% 全場投票＋20% 市場隨機）決定開盤走勢，全場揭曉合約與損益（±15%×槓桿）！' },
    { id: 37, rarity: 'rare', icon: '🎡', name: '皇家幸運輪盤', desc: '可花 1,500 翊幣 轉一次輪盤：40% 抱走 3,200 翊幣、30% 保底拿回 1,800 翊幣、30% 血本無歸！' },
    { id: 38, rarity: 'mythic', icon: '☢️', name: '小男孩', desc: '【🔴神話】指定場上任 1 位對手，將其名下最高等級的最多 3 塊主圈地產建築全數夷為 Lv.0 空地（或永久摧毀最多 2 棟蛋黃房；無目標則領 3,000 翊幣）！' },
    { id: 39, rarity: 'mythic', icon: '⏱️', name: '時間暫停懷錶', desc: '【🔴神話】本回合結算完畢後，抽卡者立刻獲得 1 個完整的額外回合（重置單回合豹子上限，且兩段行動間不重複扣神明與護盾）！' },
    { id: 40, rarity: 'mythic', icon: '🧊', name: '資產凍結令', desc: '【🔴神話】指定 1 名對手進入「資產凍結」2 回合：期間禁收租、禁買地、禁蓋房、禁商店購物、禁打工與法拍黑市，但踩別人地照常付錢（茶哩盾可縮短為 1 回合）！' },
    { id: 41, rarity: 'mythic', icon: '🧧', name: '請神符・天界降臨', desc: '【🔴神話】二選一：任選 1 位正面神明附身自己（4–5 回合並驅散惡神）；或隨機降下惡神（窮神／衰神）到場上最多 2 位對手身上！' },
    { id: 42, rarity: 'rare', icon: '📊', name: '幣圈低倍長線合約', desc: '穩健長線秘密開單（僅自己可見）：選不開單／做多／做空、2x–4x 槓桿與 10%–100% 翊幣倉位！由全場玩家與電腦投票牛熊（4-4-2 穩健權重：2x/3x/4x 槓桿分 38%/34%/30%），波動 ±10%×槓桿不穿倉！' },
    { id: 43, rarity: 'epic', icon: '🐶', name: '土狗幣合約', desc: '極端迷因幣秘密開單（做多衝土狗／做空砸盤，10%–100% 倉位）！全場其他玩家與電腦表決【🚀 喊單拉盤跟投 500 翊幣（起飛賺 +750 翊幣）】或【📉 倒貨砸盤（歸零領 +400 翊幣）】：起飛 +140%（做空 -120% 穿倉）、歸零 -95%（做空 +120%）！' },
    { id: 44, rarity: 'epic', icon: '🦁', name: '貔貅盤（只進不出）', desc: '【莊家設局 × 四方博弈】莊家可花 800 設貔貅盤或良心發幣領 +800！其餘玩家 4 選 1：🚀追多吃肉（有空軍時同分爆倉紅利 +850，無空軍則遭莊家關門割 12%）、📉大膽做空（抄家成功賺 +1,100，失敗被軋爆 -12%）、🚔實名舉報（依舉報人數計抄家率，成功領 900+600/人數 重獎，但實名會被莊家／多軍圍扁使下回步數 -2～-3！）、🍉吃瓜觀眾（安全旁觀免損免賺）！' }
  ];

  const ROLES = [
    { id: 'tycoon', name: '地產大亨', desc: '結算時總資產第一名直接封王。' },
    { id: 'nangong', name: '南工街房仲', desc: '結算時持有 ≥2 塊南工街地產，總資產 ×1.5！' },
    { id: 'bankrupt', name: '專業破產王', desc: '成為全場第一個破產的人，直接逆轉獨贏！' },
    { id: 'parasite', name: '寄生蟲', desc: '整場不買任何一塊地並存活至結算，直接並列奪冠！' },
    { id: 'avenger', name: '復仇者', desc: '結算時總資產高於隨機宿敵，總資產額外 +30%！' }
  ];

  const WORLDLINES = [
    { id: 'normal',      weather: 'clear', name: '🌐 正常世界線',   desc: '一切規則正常運行（天氣：晴朗）。' },
    { id: 'reverse',     weather: 'clear', name: '🔄 逆向行駛世界', desc: '全場改為逆時針移動且限投單骰！倒退跨越起點後，再正向通過起點不重複領薪！' },
    { id: 'commune',     weather: 'storm', name: '🚩 共產主義世界', desc: '所有過路費地主拿不到，全數充公匯入聚富第金庫（天氣：暴風雨）！' },
    { id: 'inflation',   weather: 'gold',  name: '💸 雙倍通膨世界', desc: '所有過路費 ×2 倍、發薪日薪水 ×1.5 倍（天氣：金幣雨）！' },
    { id: 'build_boom',  weather: 'clear', name: '🏗️ 都更建築狂潮', desc: '全場蓋房升級費用一律打 7 折！' },
    { id: 'tax_holiday', weather: 'gold',  name: '🎉 全民免稅狂歡', desc: '所有稅金格全面免繳，且每大回合全體存活玩家再領 +400 翊幣 景氣紅包（天氣：金幣雨）！' }
  ];

  const ENGLISH_QUIZ = [
    { q: '「阿嬤覺得你餓」最傳神的英文情境是？', opts: ['Grandma thinks you are starving', 'Apple pen', 'Good morning'], ans: 0 },
    { q: '英文單字 "Bankrupt" 在大富翁裡代表什麼？', opts: ['發大財', '破產吃土', '買豪宅'], ans: 1 },
    { q: '「已讀不回」常見的英文說法是？', opts: ['Left on read', 'Eat on bed', 'Run on bread'], ans: 0 },
    { q: '「強制加班」的英文是？', opts: ['Free holiday', 'Mandatory overtime', 'Happy lunch'], ans: 1 }
  ];

  const BARRAGE_PRESETS = [
    '😂 笑死這什麼運氣',
    '💸 謝謝老闆打賞！',
    '🌳 抱好抱滿別跑',
    '👖 你的褲子呢！？',
    '🍞 誰的扁麵包掉了',
    '🗑️ 垃圾桶戰神起飛',
    '🔥 南工街大亨駕到',
    '😱 快逃啊踩地王了'
  ];

  const DEITIES = [
    { id: 'yibi_duck_god',    rarity: 'epoch',     weight: 3,  turns: 999, permanent: true, isBad: false, name: '翊幣翊幣鴨鴨之神', icon: '🦆', color: '#00f0ff', desc: '【💠紀元・霓虹藍・永久∞】獲得宇宙精力永不主動脫離（附身當下依單雙回合立刻觸發）！單數回合：送 1 張【🎲狂飆三骰卡】（滿包改領 +500 宇宙津貼）；雙數回合：擲骰點數 -1 後移動（保底 1 步），移動結束獲 5% 當前翊幣（上限 1,200）！欺善怕惡：遇好神將其驅除回主圈；遇惡神或修羅神立即嚇跑脫離並捲走 8% 當前翊幣！' },
    { id: 'asura_god',        rarity: 'epoch',     weight: 3,  turns: 4,   permanent: false, isBad: false, isEpochFierce: true, name: '修羅神', icon: '👹', color: '#00f0ff', desc: '【💠紀元・霓虹藍・4回合】具紀元煞氣（附身當下依單雙回合立刻觸發，不可被吉神彈開且會嚇跑鴨鴨之神）！單數回合（修羅反噬）：血祭扣 10% 當前翊幣（800～2,000）、付過路費 +50%、禁打工與禁買空地；雙數回合（修羅霸體）：向全場每位對手各掠奪 600 翊幣、免付過路費、收租 ×1.5 且踩敵地 100% 拆 1 級房（無房 40% 永久炸 1 棟蛋黃房）！' },
    { id: 'golden_emperor',   rarity: 'mythic',    weight: 5,  turns: 3, isBad: false, name: '黃金天帝',     icon: '☀️', color: '#facc15', desc: '【🔴神話・3回合】買空地 5 折、踩敵地過路費打 2 折（-80%）、全稅金格免疫、商店 7 折，且每回合結束領自有主圈地產原價 5% 黃金紅利（400～1,000 翊幣）！' },
    { id: 'chrono_goddess',   rarity: 'mythic',    weight: 5,  turns: 4, isBad: false, name: '時空命運女神', icon: '⏳', color: '#e879f9', desc: '【🔴神話・4回合】擲骰後可直接點擊棋盤自由微調最終步數 ±2 格，且完全免疫小黑屋、教務處、地雷與香蕉皮！' },
    { id: 'underworld_judge', rarity: 'legendary', weight: 7,  turns: 4, isBad: false, name: '審判冥王',     icon: '⚖️', color: '#818cf8', desc: '【👑傳奇・4回合】踩到總資產高於你的對手地產免單並反罰 50% 過路費進聚富第（上限 3,500）；每回合結束向翊幣首富徵收 600 翊幣（自己為首富改領 +400 津貼）！' },
    { id: 'nine_tail_fox',    rarity: 'legendary', weight: 7,  turns: 4, isBad: false, name: '九尾幻狐',     icon: '🦊', color: '#fb7185', desc: '【👑傳奇・4回合】經過或停在對手地產 50% 偷 500 翊幣（每回限 2 次）；自家收租 +30%；主動打工工資 ×1.5 倍且冷卻減 1 回合！' },
    { id: 'wealth',           rarity: 'legendary', weight: 9,  turns: 4, isBad: false, name: '財神',         icon: '🧧', color: '#ffd700', desc: '【👑傳奇・4回合】獨享踩對手地產過路費 100% 全免、買空地 8 折、商店 85 折，且經過或踩中起點發薪日額外再領 +400 翊幣財氣紅包！' },
    { id: 'fortune',          rarity: 'epic',      weight: 11, turns: 4, isBad: false, name: '福神',         icon: '🍀', color: '#10b981', desc: '【💜史詩・4回合】附身當下立即贈送 1 張稀有以上道具（滿包改領 +700）；之後每回合結束 50% 贈隨機道具、50% 領 +700 福氣紅包（滿包必領 +800）！' },
    { id: 'gambler',          rarity: 'epic',      weight: 11, turns: 4, isBad: false, name: '賭神',         icon: '🎰', color: '#f59e0b', desc: '【💜史詩・4回合】每回合可免費直通【🎰 皇家賭場】（勝率 +20%、輸錢退半、贏再領 +600）；賭博事件勝率 +15% 且贏 +600（與凱旋門雙疊 +35%／+1,300）、聚富第轉盤保底 40% 起！' },
    { id: 'luban',            rarity: 'rare',      weight: 11, turns: 4, isBad: false, name: '魯班神',       icon: '🏗️', color: '#3b82f6', desc: '【💎稀有・4回合】買空地免費直贈 Lv.1 商鋪、所有蓋房升級全面半價（5 折），且每次自家升級建築有 35% 機率再免費連升 +1 級（最高 Lv.3）！' },
    { id: 'thunder',          rarity: 'rare',      weight: 9,  turns: 4, isBad: false, name: '戰神雷公',     icon: '⚡', color: '#eab308', desc: '【💎稀有・4回合】踩對手地產過路費減半且 65% 落雷拆 1 級房（無房 40% 炸蛋黃房）；若當回合未觸發落雷，回合末自動降下天雷劈 1 名隨機對手 -300 進聚富第！' },
    { id: 'unlucky',          rarity: 'rare',      weight: 10, turns: 3, isBad: true,  name: '衰神',         icon: '🌧️', color: '#6c5ce7', desc: '【💎惡神・3回合】所有正向事件、賭場、轉盤、添香油與打工撿道具機率 -10%，買地／蓋房／商店 +15% 且商店不刷神話；離去後獲得 3 回合壞神免疫期！' },
    { id: 'poor',             rarity: 'common',    weight: 9,  turns: 3, isBad: true,  name: '窮神',         icon: '💀', color: '#7f8c8d', desc: '【⚪惡神・3回合】每回合結束掉 10% 當前翊幣（400～1,600 翊幣）進聚富第（豹子連發不重複扣錢）；離去後獲得 3 回合壞神免疫期！' }
  ];

  const APP_VERSION = 'v15.10.2';
  // 🧱 v10.0.0 單一資料來源（Single Source of Truth：全系統共用核心規則常數）

  // 👑 v13.5.0 聚富第島主・翊比丫丫 專屬臉部貼圖（離線內嵌高畫質頭像）
  const ISLAND_LORD_YIBI_FACE = 'data:image/jpeg;base64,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';

  const GAME_RULES = {
    SALARY_PASS: 4000,
    SALARY_EXACT: 6000,
    PRIME_PRICE: 3000,
    VAULT_MIN_FLOOR: 1000,
    BAIL_FEE: 500,
    BAIL_FEE_HELL: 250,
    MAX_LEVEL: 3,
    MAX_ITEMS: 4,
    PORTAL_REFRESH_ROUNDS: 4,
    GHOST_COOLDOWN: 2,
    RENT_SOFT_CAP: null
  };

  const CHANGELOG = [
    {
      version: 'v15.10.2',
      date: '2026-12-13',
      title: 'v15.10.2 🃏 賭場 21 點＆龍虎鬥全面升級【真實撲克牌發牌系統】＋ 🏦 央行避稅護存收益合理平衡（155% → 125%）！',
      items: [
        '🃏 重製【🃏 21 點速戰牌桌】為真實 52 張撲克牌發牌：不再只顯示單一「幾點」方塊，現在真正發出帶紅黑花色（♠ ♥ ♦ ♣）與點數（A–K）的實體撲克牌面！玩家起手 2 張明牌對決莊家 1 明 1 暗，支援標準 A 軟點（1/11 自動轉換）、多次連續要牌（最多 5 張過五關）與莊家未滿 17 點逐張翻牌補牌演出！',
        '🎴 同步升級【🎴 百家樂・龍虎鬥】為真實花色實體撲克牌面（含線上觀戰即時翻牌同步），視覺與手牌感大幅升級！',
        '⚖️ 平衡調降【🏦 中央銀行・避稅護存金庫】過強無風險收益：存入上限調整為現金 70%（最高 4,000 翊幣），總報酬由 155%（+55% 淨賺）平衡下修為 125%（本回合末先配 +10%、下回合末返還 115%，淨賺 +25%），保留避劫／免稅／危急退本戰術價值同時避免經濟膨脹！'
      ]
    },
    {
      version: 'v15.10.1',
      date: '2026-12-13',
      title: 'v15.10.1 🎯 徹底根治【VIP 黃金大獎台＆全站 6 座轉盤】內聯精準對齊（免疫快取不跑版）＋ 賭場賭神文案統一！',
      items: [
        '🎯 修復【💎 VIP 黃金大獎台】轉盤圖示在舊 CSS 快取下變橫排擠扁中心鑽石的問題：放大賭場轉盤尺寸（142px → 168px）並將全站 6 座轉盤（VIP 大獎輪／紅黑輪盤／鴻運道具轉盤／聚富第黃金轉盤／工坊拉桿輪／事件 #37 皇家輪盤）的絕對定位、圓心置中、防換行與中心鎖定全部寫入內聯保護，即使遇到瀏覽器快取舊版 CSS 依然 100% 精準置中不跑版！',
        '💰 修正賭場頂部賭神／凱旋門加成橫幅殘留舊數值（+1,000／+1,200／+2,200 → 統一對齊實際標準 +600／+700／+1,300）並將 VIP 大獎台賭神額外獎金同步校準為 +600！'
      ]
    },
    {
      version: 'v15.10.0',
      date: '2026-12-13',
      title: 'v15.10.0 🎲 3D 擲骰避開中央發財樹零穿模 ＋ 🐶🦁📈 幣圈互動非觸發者「專屬個人盈虧結算通知」全同步！',
      items: [
        '🎲 徹底修復棋盤中央 3D 物理彈跳骰子撞到聚富第發財樹與聚寶盆穿模的問題：依 32／40／60 格棋盤幾何動態將骰子落點與拋物線移至完全空曠的內環草坪帶（60 格 z=12.6｜40 格 z=17.6｜32 格 z=14.6），100% 避開中央發財樹、小火車、護城河、蛋黃區與主圈地塊！',
        '🐶 全面升級【土狗幣合約（#43）／貔貅盤（#44）／高倍合約（#36）】非觸發者個人結算體驗：不論單機對電腦或線上多人房間，凡參與投票站隊的非觸發玩家在開盤瞬間皆會於自己畫面收到醒目的【🎯 我的開盤損益】專屬通知與 3D 棋子頭頂跳錢飄字（清楚標示所選立場、實賺／實虧金額、結餘與圍扁護盾結果），再也不會投完票不知道自己賺賠多少！',
        '📝 同步修正事件 #43 土狗幣 K 線結算橫幅殘留的舊版 +200% 字樣，統一對齊平衡版 +140%！'
      ]
    },
    {
      version: 'v15.9.9',
      date: '2026-12-13',
      title: 'v15.9.9 🛡️ 終極穩定度精修：3D 動畫強制中止 ＋ 外島演出全防重入 ＋ VIP 轉盤校準 ＋ 零按鈕重疊！',
      items: [
        '🛡️ 全面補齊皇家賭場 6 大機台（拉霸／21點／輪盤／骰寶／龍虎鬥／VIP大獎輪）、遠古神廟擲骰、競技場擲骰、神魔裂隙傳送與道具工坊熔爐／超頻的非同步會話存活檢查，中途點「⚡ 強制喚醒」或「🏠 返回大廳」100% 絕不再有幽靈回呼偷跑！',
        '🎬 Board3D 新增 cancelAllAnimations() 立即中止所有進行中 3D 動畫並清空殘留特效，全面接入「⚡ 強制喚醒」與「🏠 返回大廳」，杜絕喚醒後舊動畫回搶角色座標！',
        '🎯 修復右上角高層級【🩺 偵錯】浮動鈕在無彈窗時與【⚙️ 更多】按鈕重疊問題（無彈窗由左側工具列醒目提示，僅於彈窗開啟遮蔽底層時浮現右上緊急鈕）；同時修正賭場 VIP 大獎輪凱旋門舊版獎金（1,200 → 700）並補齊 4 象限置中圖示標籤！',
        '💀 完善破產狀態清理（declareBankrupt）：玩家破產時自動清除其參與中的線上待簽交易（pendingTrade）與所有殘留負面狀態（凍結／惡魔印記／禁道具／單骰／垃圾桶），徹底根絕破產幽靈交互！'
      ]
    },
    {
      version: 'v15.9.8',
      date: '2026-12-13',
      title: 'v15.9.8 🎯 修復【鴻運道具轉盤／聚富第轉盤／全站轉盤】扇區色塊與圖示嚴格精準置中對齊！',
      items: [
        '🎯 徹底修復【🎡 鴻運道具幸運轉盤】色塊與圖示錯位問題：新增專屬 .lucky-wheel-disc 扇區色盤（精準對應 20%／20%／25%／20%／15% → 0–72°／72–144°／144–234°／234–306°／306–360°），並將 5 個圖示與旋轉停點同步校準至精確中線（36°／108°／189°／270°／333°），不再壓在交界線上！',
        '📐 修復全站轉盤圖示整體偏上與壓邊問題：補上 .vault-wheel-disc 的 position: relative 定位基準，將 .wheel-spoke-item 修正為固定中心高度（height: 48px; margin-top: -24px）並校準半徑至內外圈幾何中點（-61px / -66px / -70px），圖示與標籤完美落在每個扇區正中央！',
        '✨ 順手為【🏯 聚富第黃金轉盤】補齊 5 大比例扇區直觀圖示標籤（👑60%／💎50%／💰40%／🪙30%／🧧20%），指針停在哪一格一眼看懂！'
      ]
    },
    {
      version: 'v15.9.7',
      date: '2026-12-13',
      title: 'v15.9.7 🩺 全時段局內【卡死診斷器 ＆ ⚡ 一鍵強制喚醒系統】＋ 自動看門狗偵測！',
      items: [
        '🩺 遊戲內全面新增【🩺 偵錯】救援診斷按鈕（免開開發者模式即可使用）：平時整齊收在左側工具列與【⚙️ 更多】設定中；當任何彈窗開啟、自動看門狗偵測到停滯 ≥16 秒或發生 JS 例外時，畫面右上角更會自動浮現高層級緊急鈕（z-index: 1350），就算彈窗卡死蓋住畫面一樣點得到！',
        '🔍 9 大智慧根因自動診斷 ＋ 30 筆即時執行軌跡時間軸：自動追蹤每一步「回合開始／擲骰／落點／事件卡／道具／六大外島／樞紐與裂隙門／彈窗／破產／拍賣／結束回合」，一點開立刻告訴你具體是哪張事件、哪座外島鎖、哪個彈窗、連線同步物件或 AI 排程遺失導致卡住，並支援一鍵複製完整診斷報告！',
        '⚡ 雙模式【強制喚醒遊戲】按鈕：①「⚡ 強制喚醒繼續」立即作廢殘留非同步回呼、清空所有計時器與 12 個流程鎖、關閉卡死彈窗與 3D 選格條、將滯留外島的玩家安全救回主圈最後座標並重新啟動當前回合（AI 會立刻恢復行動）；②「⏭️ 強制換下一位」直接安全推進到下一位存活玩家讓對局繼續！'
      ]
    },
    {
      version: 'v15.9.6',
      date: '2026-12-12',
      title: 'v15.9.6 🔗 跨模組深度聯動大掃除：杜絕 10 處模組開關滲漏 ＋ 凍結/緊縮防繞過 ＋ 拍賣定時器防呆 ＋ 黃金地段地契同步！',
      items: [
        '🔗 徹底封堵 9 處道具獎勵池繞過「自訂玩法模組開關」的滲漏：包含【開局初始道具、3階打工、福神見面禮、島主治世敕令、擊敗島主單挑、神廟石棺、央行法拍盲箱、蛋黃研發中心、工坊拉桿轉盤】，關閉神話紅卡／賭場／外島樞紐時 100% 絕不再偷跑出禁用道具或矛盾文案！',
        '🏦 皇家中央銀行【法拍廳】與事件 #1／#31 完整接入 hasFeat 模組聯動：關閉蛋黃奇觀時法拍廳與事件 #31 自動退化為盲箱／補償金，絕不發出隱藏蛋黃房；關閉聚富第本島時事件 #1 播報同步顯示經典直吞獎池文案！',
        '🧊 補齊【資產凍結】與【央行信用緊縮】全系統聯動：凍結／緊縮期間禁止透過免費違建包、強制徵收令、地價暴漲券繞過蓋房與買地禁令，且玩家與 AI 在 8 秒土地拍賣／黑市拍賣期間皆不可違規出價；並為黑市拍賣補齊離局／終局定時器防呆！',
        '🌟 地契查價聯動修復：長按查地契（openTileDeed）與權狀卡片（buildDeedCardHtml）現在會即時反映【🌟 黃金地段 ×2】真實各級租金，並清理舊版已廢除的同色連棟死碼與補齊 4 格翔槽位保護！'
      ]
    },
    {
      version: 'v15.9.5',
      date: '2026-12-12',
      title: 'v15.9.5 🏷️ 正式更名統一：完整名稱《社會底層逆襲成為聚富第上流人士之翊幣吖吖賺麻了版》／桌面 App 簡稱【翊幣吖吖】！',
      items: [
        '🏷️ 全面移除舊簡稱「翊幣大富翁」，將 manifest.json（short_name）、iOS 主畫面名稱、大廳安裝彈窗與提示橫幅統一更新為【翊幣吖吖】，完整遊戲標題維持《社會底層逆襲成為聚富第上流人士之翊幣吖吖賺麻了版》！',
        '🖼️ 重新繪製全部 5 張圖示（icon-192.png、icon-512.png、icon-maskable-512.png 與兩張 SVG），下方霓虹字標同步換成【翊幣吖吖】！'
      ]
    },
    {
      version: 'v15.9.4',
      date: '2026-12-12',
      title: 'v15.9.4 📲 完整安卓／iOS 獨立 App 安裝升級（WebAPK ＋ PWABuilder 轉 APK 100% 就緒）！',
      items: [
        '🖼️ 新增高解析度標準 PNG 圖示（icons/icon-192.png、icons/icon-512.png）與安卓專用自適應遮罩圖示（icons/icon-maskable-512.png），全面滿足 Android Chrome WebAPK、PWABuilder 一鍵打包 .apk 與 iPhone 主畫面圖示規範！',
        '📲 大廳頂部新增【📲 安裝 App】快捷按鈕：安卓／電腦 Chrome 點擊直接喚起系統原生安裝視窗（無瀏覽器網址列、支援自動更新），iPhone／iPad 與 LINE 內建瀏覽器點擊自動彈出 2 步安裝指引；已安裝進入獨立 App 模式時會自動隱藏按鈕保持畫面整潔！',
        '📦 升級 manifest.json（補齊 id、scope、display_override、categories 與三組 PNG 圖示）與 sw.js 離線預快取，離線啟動同樣顯示完整 App 圖示！'
      ]
    },
    {
      version: 'v15.9.3',
      date: '2026-12-12',
      title: 'v15.9.3 ✨ 完美度終極精修：3D 選格鎖防重入 ＋ 線上極簡傳送門同步 ＋ 切背景自動靜音省電 ＋ 黃金地段轉手規範！',
      items: [
        '🔒 修復 3D 選格模式（任意門／歐兜賣／遙控骰子／陷阱／地產策略卡）展開期間仍可誤點底部「擲骰／打工／道具」與鍵盤快捷鍵的防重入漏洞，選格期間全面鎖定底部操作列、完成或取消後即時解鎖！',
        '📡 修復線上多人「極簡經典模式（0 傳送門）」下 Firebase RTDB 自動移除空陣列導致遠端客戶端漏清舊傳送門的潛在 Bug，確保全房傳送門狀態 100% 一致！',
        '🔊 升級音效引擎背景省電保護（visibilitychange）：手機切換 App、鎖屏或電腦切出分頁時自動暫停背景音樂與 Web Audio，回到畫面瞬間平滑恢復且零雜音爆音！',
        '🌟 統一地權轉移規範：強制徵收令、強制買斷、財閥併購與協商交易轉移土地所有權時自動清除舊黃金地段標記（維持每人最多 1 塊黃金地段公平性）；事件 #38 神話小男孩升級專屬重爆音效（SFX.explosion）；開發者核心系統實測適配極簡／自訂模組模式零誤報！'
      ]
    },
    {
      version: 'v15.9.2',
      date: '2026-12-12',
      title: 'v15.9.2 🛠️ 開發者控制台 3.0 全面重構（5大分頁＋即時搜尋）＋ 🔍 8 項深層隱藏 Bug 徹底修復！',
      items: [
        '🛠️ 【開發者除錯控制台 3.0】全面重新排版，徹底告別雜亂按鈕牆：改為 5 大清晰分頁（👤玩家／🏝️外島／🎒道具事件／🌍場控／🧪測試除錯），新增「事件／道具／地塊即時關鍵字搜尋框」、頂部快捷列（一鍵暫停倒數／強制換人／即時更新目標金額）與快選步數鈕，手機電腦都超順手！',
        '🔧 修復 8 項深層隱藏 Bug：① 神話【任意門】飛起點時中央黃金儲備庫誤給舊版 +3,000/10% 無上限（現已對齊 +1,600 ＋ 5% 上限 800）並清理雙薪券 EX 標記；② 【聚富第抽水機】修正播報／圖鑑／EX 提示三方數字衝突，統一對齊 30%（1,000–4,500）／EX 45%（1,600–6,500）；③ 【命運洗牌卡】接入啟用模組過濾池，不再偷塞已關閉的紅卡／星門券／賭神護符；④ 【iPhone6】偷走對手 EX 道具時同步清除對方殘留的幽靈 EX 標記！',
        '🛡️ 流程與動畫安全強化：⑤ 磁鐵／換位／咖哩大棒鎖定禁閉中（小黑屋／教務處／公司／抱樹）對手時不再把人拉出監獄破壞狀態，改為直接劫財；⑥ 遙控骰子／歐兜賣 EX 選格標題同步顯示正確擴展步數（1–10 格／1–18 格）；⑦ 全部 5 場動畫賭博事件（#12／#21／#34／#35／#37）補齊離局／終局定時器防呆，中途回大廳絕不報錯；⑧ 8 秒土地拍賣補齊暫停回合倒數並允許以起標價直接出第一標！'
      ]
    },
    {
      version: 'v15.9.1',
      date: '2026-12-12',
      title: 'v15.9.1 🛡️ 深度體檢 10 項全面修復：3D 選格防崩潰 ＋ 8 秒土地拍賣實裝 ＋ 全站文案數值 100% 一致！',
      items: [
        '🔴 修復關閉任一外島後點擊 3D 棋盤報錯（raycaster 遇到隱藏地塊 null 崩潰）的致命 Bug，極簡模式與自訂模組長按查地契、3D 選格擺陷阱與選地產 100% 穩定流暢！',
        '🔨 實裝接通「8 秒土地拍賣」：單機模式勾選土地拍賣時，放棄購買空地將真正啟動 8 秒快閃拍賣競標！',
        '🛡️ 補齊 4 項邊界保護：① 關賭場時賭神不再把玩家傳送進隱藏賭場；② 地圖編輯器開放匯入 60 格 JSON；③ 返回大廳自動清理紅包同步回呼並重繪大廳 3D 預覽；④ 對人道具點開頭像點名小卡後新增「取消」按鈕可反悔保留道具！',
        '📖 全站文案與實作數值 100% 對齊：土狗幣合約統一標示平衡版 +140% / +120%、賭神進賭場彈窗修正為 +600、10 款開放指定對象的道具圖鑑與簡述全面同步，並更新規則速查與公式頁的 7 處歷史舊數值（65% 典當／155% 護存／全 35 種 EX／第 5 回 +1,200／蛋黃房每回收益／紀元神數值／裂隙門數量）！'
      ]
    },
    {
      version: 'v15.9.0',
      date: '2026-12-12',
      title: 'v15.9 🎯 全道具開放指定目標／自選地塊 ＋ 🎬 最後 4 處動畫＆旁觀同步補齊 ＋ 🏝️ 大廳即時 3D 預覽＆全面打磨！',
      items: [
        '🎯 全站對人道具全面開放【直立式玩家頭像點名指定】：蛋黃鴿、iPhone6、國王理髮卷、英文考卷、扁麵包、咖哩大棒、強力磁鐵、乾坤大挪移、信用卡盜刷、查水表通報一律改由玩家親手點擊頭像小卡指定目標（直接顯示對方護盾、神明與資產）！',
        '🗺️ 4 大地產策略道具全面開放【3D 棋盤／清單自選地塊】：租金翻倍券、強制封店貼條、免費違建包、強制徵收令皆可自由點選目標地產（若僅 1 塊符合自動直接執行省步驟）！',
        '👤 最後 4 處點名介面（☢️神話小男孩核爆、🌀神廟移形換神、☄️地獄復仇火球、👻破產幽靈復仇）全數升級直立式頭像小卡！',
        '🎬 補齊最後 4 處動畫＆線上旁觀同步：事件 #12 Bingo 霓虹開獎球動畫、事件 #34 德州撲克／#35 莊家骰盅／🙏路過正神擲筊全房旁觀同步、🏯聚富第豪賭金庫鑰匙改為等 3D 骰子停穩才揭曉不破梗！',
        '✨ 全面細節打磨：① 修復天使聖諭漏接蛋黃模組開關、修正鴻運轉盤／撒旦血之契約（確發 2 張道具）／雙倍豪賭橋（確扣 1,500）數值文案一致性；② 大廳勾選玩法模組時背景 3D 棋盤即時顯示／隱藏對應外島；③ 局內「📋 面板 → 📡 場上」顯示本局啟用模組膠囊；④ 輪到自己回合新增清脆雙音提示（SFX.turnStart）與擲骰鈕呼吸光效！'
      ]
    },
    {
      version: 'v15.8.2',
      date: '2026-12-12',
      title: 'v15.8.2 🔧 緊急修復：解決攻擊道具報錯 Can\'t find variable: applyDemonLoot（js/items.js 作用域錯位）！',
      items: [
        '🔧 徹底修復【喆威鐵拳／麵包／咖哩大棒／乾坤大挪移／信用卡盜刷／查水表／封店／法院傳票】等攻擊道具報錯 Can\'t find variable: applyDemonLoot 的 Bug：v15.4.0 抽取防穿盾惡魔掠奪函式時誤插進 blockByShield() 內部，現已移回 useItemFlow() 頂層正確作用域，全部 41 種道具實跑測試 100% 通過！',
        '🛡️ 升級打包 QA 掃描至第 8 層「區塊作用域外呼叫檢查器」，全站 11 支 JS 全數驗證 0 錯誤！'
      ]
    },
    {
      version: 'v15.8.1',
      date: '2026-12-12',
      title: 'v15.8.1 🖥️📱📲 三端設備專屬排版優化：修復 PC 橫屏彈窗過度拉寬 ＋ 手機橫屏緊湊雙欄排版！',
      items: [
        '🖥️ 徹底修復 PC 電腦橫屏彈窗被拉成全螢幕扁長條的 Bug：移除誤蓋掉 .modal-card 寬度上限的全域 max-width: 100%，將一般地契／事件／道具彈窗恢復為精緻黃金寬度（540px），圖鑑／規則／開發者控制台／結算稱號牆自動啟用專屬寬版（680px），層次俐落美觀！',
        '📲 新增【手機橫屏（device-mobile-landscape）】專屬低高度緊湊排版：自動縮減彈窗頭尾內距、K 線圖與輪盤高度，並將直立道具卡／玩家點名卡於橫屏自動升級為 2 欄並排，善用寬螢幕且一屏看完整個互動面板免狂滑！',
        '📱 完整保留【手機豎屏（device-mobile-portrait）】防擠壓、下拉選單自動換行與按鈕不裁切保護，三種設備（PC 寬屏／手機豎屏／手機橫屏）各自擁有專屬最佳比例！'
      ]
    },
    {
      version: 'v15.8.0',
      date: '2026-12-12',
      title: 'v15.8 🎛️ 徹底模組化【極簡經典模式 ＆ 11 項自由玩法開關】（關哪個就從 3D 海面、傳送門、面板與抽卡池徹底消失！）',
      items: [
        '🎛️ 大廳新增【自訂玩法模組開關】面板，可自由逐項勾選 8 大外島（⚖️天堂地獄／👑黃金蛋黃／🎰皇家賭場／🏦中央銀行／🏛️遠古神廟／⚔️競技場／⚒️道具工坊／🏯聚富第本島＆島主）與 3 大核心機制（🧧漫遊神明／📈幣圈賭博事件／🔴神話紅卡），並提供【🌱 極簡經典模式】與【🎲 輕量派對版】一鍵套用，線上房間亦由房主即時同步全員！',
        '🏝️ 嚴格零殘留隔離（勾 1 絕不冒出 2）：沒勾選的外島連同 3D 浮空島模型、地塊、地標與 2D 迷你雷達皆完全隱藏（極簡模式手機更省電清爽）；主圈傳送門與萬界樞紐面板動態過濾，只會顯示已開啟的特區（若 6 座樞紐島全關則連萬界樞紐門與星門通行券都自動隱藏）！',
        '🎴 抽卡池與跨模組安全退化：關神明自動停用神廟並過濾請神符；關幣圈賭博自動剔除 9 張賭博／幣圈事件與賭神護符；關蛋黃房自動過濾事件 #31 並讓本島拍賣／法拍改標主圈地產；關聚富第本島時踩主圈聚富第格直接抱走獎池現金，絕無空選單或報錯！'
      ]
    },
    {
      version: 'v15.7.3',
      date: '2026-12-12',
      title: 'v15.7.3 📱 手機豎屏全站彈窗與面板防擠壓、防裁切終極排版修復！',
      items: [
        '📱 徹底修復手機豎屏面板擠壓與右側按鈕被裁切的問題（如開發者控制台的事件／神明／蛋黃房列、交易與設定面板）：為所有彈窗內的 <select> 與 <input> 補上 min-width: 0 與 max-width: 100%，並於手機豎屏自動啟用彈性換行（下拉選單獨佔寬度、操作按鈕整齊橫排且不直向折字），徹底杜絕按鈕被擠出右邊界！',
        '📐 優化手機豎屏彈窗邊距、分頁標籤列與直立道具／玩家小卡的緊湊間距，並鎖定彈窗內容區橫向不溢出（overflow-x: hidden），讓所有面板在窄螢幕手機上皆完整清晰顯示！'
      ]
    },
    {
      version: 'v15.7.2',
      date: '2026-12-12',
      title: 'v15.7.2 🔧 緊急修復：解決手機端【🛠️ 開發者】與【💬 吐槽】按鈕被舊版 CSS 推到螢幕頂端消失的 Bug！',
      items: [
        '🔧 徹底修復手機豎屏／橫屏下【🛠️ 開發者】與【💬 吐槽】按鈕看不見的問題：提高 .hud-left-rail 子元件在手機模式下的 CSS 權重，清除舊版殘留的 bottom: 218px / 192px 位移（原本在 position: relative 下會把按鈕往上推出螢幕外），現在左側工具列【🗺️ 雷達 → 💬 聊天 → 💬 吐槽 → 🛠️ 開發者】100% 整齊顯示！'
      ]
    },
    {
      version: 'v15.7.1',
      date: '2026-12-12',
      title: 'v15.7.1 🔨 黑市拍賣主辦人抽成特權 ＋ 🗺️ 起點前 12 格淨空保護 ＋ ⏳ 路過門／請神 3 回合冷卻與防連彈！',
      items: [
        '🔨 【聚富第本島・全球黑市拍賣會】新增主辦人收益機制：若由對手標走，觸發者直接抽成得標價 40%（保底 +800 翊幣）進自己口袋（其餘入聚富第）；若自己標下則享主辦人 VIP 85 折優惠結算；流標維持領取 +1,200 翊幣！',
        '🗺️ 起點前 12 格淨空保護：動態傳送門（裂隙門／萬界樞紐）與野生漫遊神明刷新時全面避開 #1～#12 格，讓起點前段回歸純粹買地蓋房節奏！',
        '⏳ 路過門／路過請神冷卻最佳化：花錢順路進門與花錢添香油請神皆統一設為 3 回合冷卻；選擇「免費路過」亦進入 2 回合靜默冷卻防連續彈窗，且同一次擲骰移動最多只觸發 1 次中途彈窗（精準踩中仍維持免費不受冷卻限制）！'
      ]
    },
    {
      version: 'v15.7.0',
      date: '2026-12-12',
      title: 'v15.7 🔥 根治回合結算卡死 Bug ＋ 👤 直立式玩家頭像點名小卡 ＋ 🎡 補齊最後 5 大互動動畫＆全場唯讀同步！',
      items: [
        '🔥 徹底修復「回合結算等待確認卡死（⏳ 等待 玩家1... 不動）」Bug：waitForTurnActionConfirm() 新增 15 秒自動確認倒數與防覆寫自癒機制（就算中途點到 3D 地塊或其它視窗也不會永久懸掛鎖死回合），且回合結算期間點擊 3D 地塊不再覆寫結算窗！',
        '👤 全站 13 處「對人使用道具／點名戰鬥／選目標」面板全面升級【直立式玩家頭像小卡】：直接顯示玩家圓形頭像、名字、現金／總資產，以及對方目前護盾（🛡️茶哩盾／🗑️垃圾桶）、神明、陣營與傷勢標籤，一眼鎖定目標！涵蓋喆威鐵拳、法院傳票、神話黑卡、競技場 1v1、神廟移形換神、煉獄火球、幽靈復仇與 6 大點名事件！',
        '🎡 補齊最後 5 大缺動畫互動並全面接入全場線上唯讀同步：① 事件 #37【皇家幸運輪盤】實體 3 扇區旋轉大輪盤；② 事件 #34【地下德州撲克】雙牌蓋牌翻牌比牌型動畫；③ 事件 #35【莊家比大小】立體骰子高速滾動停格；④ 事件 #12【Bingo 答對了】霓虹數字球開獎；⑤ 🙏 路過正神添香油【🌙 擲筊聖杯／笑杯翻轉演出】！'
      ]
    },
    {
      version: 'v15.6.0',
      date: '2026-12-12',
      title: 'v15.6 🔧 修復 EX 充能卡住 ＋ 🃏 直立帶圖道具小卡 ＋ 🔥 熔爐真實背包拖曳上下料 ＋ 🎡 實體道具轉盤 ＋ 👀 全場唯讀同步觀戰！',
      items: [
        '🔧 徹底修復【⚡ 道具超頻魔改台 EX】充能至 100% 後畫面卡住不關的 Bug：補齊 returnFromWorkshop() 強制 closeModal() 與狀態解鎖，超頻、燒翔、典當與複製完畢皆立即關閉動畫彈窗並平滑返主圈！',
        '🃏 全面升級道具選擇面板為【直立式帶圖示小卡】：熔爐 3 選 1、工匠轉盤 3 選 1、超頻魔改台、典當＆鏡像複製台一律改為直排立體卡片，直接顯示真實道具 SVG 圖案、稀有度光條、品階標籤與完整效果／EX 強化預覽！',
        '🔥 【神話鍛造熔爐】升級真實背包拖曳鍛造台：上方為 2 格熔爐投入槽、下方為玩家真實背包道具（帶實體 SVG 圖案），支援「拖動放上鍛造台／點擊放入／點擊槽位取下」，確認鍛造後兩張真實對應道具圖案飛入熔爐敲打 3 鎚鑄造！',
        '🎡 補齊【🎰 瘋狂工匠拉桿】真實互動旋轉大轉盤（盤面直接擺上實體道具 SVG 圖示，按下啟動高速旋轉停格後才揭曉與播報）並同步升級【🎡 鴻運轉盤】盤面扇區圖示與正確金額！',
        '👀 全場線上同步唯讀觀戰：補齊工坊鍛造／超頻／工匠轉盤／典當複製、神魔命運翻牌、天堂地獄 3D 進場儀式與 4 大投資 K 線結算走勢的全房同步鏡像，非操作者只能觀賞動畫且嚴格鎖定無法操作！'
      ]
    },
    {
      version: 'v15.5.0',
      date: '2026-12-12',
      title: 'v15.5 🎬 全場劇院級動畫 × 16 種專屬合成音效 × ⚒️ 道具工坊鍛造＆超頻完整演出（絕不搶先播報）！',
      items: [
        '⚒️ 【萬界道具工坊】全新互動演出舞台（嚴格動畫演完才播報結果！）：① 🔥 神話熔爐 2 合 1／燒翔煉金：親眼看著 2 張道具卡飛入中央熔爐、3 聲打鐵重鎚震動（forgeHammer）＋爐火爆發才揭曉傳說／神話成品；② ⚡ 超頻魔改台 EX：道具放上藍金核心台充能 0%→100%（overclockCharge）＋電弧閃光點亮 EX；③ 🪞 鏡像複製與典當亦加入專屬分身／化金演出！',
        '👼😈 【天堂聖城／地獄煉獄】專屬 3D 劇院進場儀式：飛抵天堂升起黃金通天聖光柱＋聖羽金光雨＋豎琴鐘聲；墜入地獄炸開赤紅岩漿衝擊波＋震屏＋業火餘燼雨＋惡魔號角；誤闖對立界追加紫紅裂隙雷擊與對沖震盪！',
        '🔊 新增 16 種 Web Audio 專屬合成音效與全場特效連動：🛡️護盾格擋 3D 光罩與清脆反彈音（shieldBlock）、⚡雷公天雷光束與拆屋爆破（thunder／explosion）、⚖️法院傳票雙重法槌（gavel）、🚔抱樹抓包／小黑屋警笛（siren）、🙏路過正神添香油木杯擲筊聲（bwaBwei）、🧧島主搶紅包撕袋撒幣（redPacketOpen）、📈K 線結算沖天火箭／崩盤警報（klineMoon／klineCrash）與 🏗️Lv.3 豪宅落成禮花（levelMax）！'
      ]
    },
    {
      version: 'v15.4.1',
      date: '2026-12-12',
      title: 'v15.4.1 🔧 緊急修復：解決 K 線圖空白沒畫面（js/extras.js 函式作用域錯位）＋ 首幀精準對齊！',
      items: [
        '🔧 徹底修復投資事件 K 線畫面全黑空白的元兇：v15.4.0 封裝時 mountKlineChart / stopAllKlineCharts 被誤插進 getLocalSaveMeta() 內部，導致 js/extras.js 匯出報錯並讓 GAME_EXTRAS 未載入；現已移回模組最外層正確匯出（同步恢復 K 線圖、2D 雷達、自動存檔、生涯戰績與快捷鍵 100% 正常運作）！',
        '✨ K 線掛載補上首幀 requestAnimationFrame 尺寸重算，確保彈窗剛開啟時在電腦與手機都能以最清晰的實際寬度立即畫出完整蠟燭圖、均線、成交量與即時跳動走勢！'
      ]
    },
    {
      version: 'v15.4.0',
      date: '2026-12-12',
      title: 'v15.4 📈 真實 K 線投資互動面板 ＋ 🧧 島主搶紅包互動舞台（最窮先搶！）＋ 15 項高強度體檢全修復！',
      items: [
        '📈 全 4 大投資／幣圈事件（#36 高倍合約／#42 低倍長線／#43 土狗幣／#44 貔貅盤）升級【真實互動 K 線行情終端】：開單面板內建即時跳動蠟燭圖（陽陰燭＋上下影線＋MA5/MA10 均線＋成交量＋即時價格標籤），切換多空或拖拉槓桿時「開倉線／止盈線／強平爆倉線」同步動態移動；開盤結算時 K 線逐根走出真實暴漲突破／斷崖跳水／土狗歸零／警察查封停牌行情動畫！',
        '🧧 第 10 回合【恭迎島主・翊比丫丫降臨】升級為真實【搶紅包互動舞台（方案 A：人數 + 2 袋）】：嚴格依財富榜總資產由最少錢的玩家第 1 順位開搶！支援單機、AI 與線上多人同步在同一張紅包牆親手挑袋撕開、3D 金幣飛弧跳錢，全員搶完還會半透明揭曉剩餘未抽中的 2 袋大獎並頒發👑手氣王！',
        '🛡️ 徹底修復高強度體檢抓出的全部 15 項邏輯／連動／視覺 Bug：① 補齊天使陣營於事件 #7/#9/#15/#23/#25/#26/#33 的罰款 -20%/-35%/-50% 減免；② 修復惡魔陣營攻擊額外掠奪穿透對手護盾的問題（改為命中後才掠奪）；③ 補齊攻擊道具、事件與競技場扣款防負債／破產自救保護；④ 抱樹期滿玩完偷獎池／舉報後正式結束該冷靜回合；⑤ startTurn() 完整歸零 8 項流程鎖、額外回合補檢加班與抱樹；⑥ 黃金天帝 2 折移至免單／反殺盾之後且買空地加 30% 下限與 8 折券標示；⑦ 消除蛋黃奇觀新舊 3D 旗幟重疊、修正抱樹站位與勝利頒獎台隱藏小火車、修復 pulse 壓扁火焰水晶比例並清理舊版死碼！'
      ]
    },
    {
      version: 'v15.3.0',
      date: '2026-12-12',
      title: 'v15.3 ⚔️ 羅馬決鬥競技場 ＆ 🏯 聚富第本島 史詩級 3D 建築建模全面重製！',
      items: [
        '⚔️ 徹底重製東南側【羅馬決鬥競技場浮空島】：告別早期 8 塊方形灰牆與擋路交叉劍！升級為「多層黑曜岩漿浮空岩盤 ＋ 12 拱門雙層白砂岩羅馬大競技場看台（東西留開凱旋入場大門）＋ 中央零遮擋決鬥沙地符陣（選手衝撞絕不穿模！）＋ 4 座高聳烈焰青銅聖火台 ＋ 8 面飄揚羅馬軍團紅金戰旗 ＋ 高空懸浮戰神交叉巨劍×黃金戰盾×雙旋轉烈焰環」！',
        '🏯 徹底重製正北側【聚富第・本島（浮空紫禁鎏金帝王島）】：告別呆板方盒樓層！升級為「多層白玉浮空仙崖 ＋ 4 道向虛空傾瀉的動態發光液態金瀑 ＋ 8 朵祥雲與底部黃金水晶簇 ＋ 三層飛簷翹角金瓦帝王主殿＆雙座八角重簷聚寶閣樓 ＋ 門前白玉帝王大牌坊＆九龍紅毯御道 ＋ 4 尊鎏金瑞獸聖火爐 ＋ 殿頂天壇穹頂＆巨型旋轉皇冠星環＆8 枚公轉金元寶」；島主王座高台新增旋轉九芒帝王金輪光屏（完美相容第 10 回合翊比丫丫天降彩蛋與治世敕令）！',
        '🏛️ 同步翻新競技場 6 座外圍擂台雕塑與聚富第本島 4 座豪門殿堂模型（全數加入旋轉轉盤、動態法槌、帝國金印、重鑄水晶爐、懸浮戰斧與旋轉戰骰動畫），並共用材質快取池維持手機高幀率流暢度！'
      ]
    },
    {
      version: 'v15.2.4',
      date: '2026-12-12',
      title: 'v15.2.4 🔍 全系統深度體檢修復：根治 9 項實戰潛在卡死、錯位與競態 Bug！',
      items: [
        '🔥 修復【高薪打工過勞昏睡軟鎖 Bug】：選「🚀 星際高空急件」命中 35% 過勞昏睡時，改為標記 pendingCompanyNext 於本回合結束後生效，本回合擲骰鈕不再被提早鎖死卡回合！',
        '🔥 修復【途中進裂隙門踩彩虹任意門懸掛 Bug】：途中路過神魔裂隙門進入天堂並抽中「🌈 彩虹任意傳送門」時，正確中止原行走迴圈避免雙重結算或 Promise 永久懸掛！',
        '🔥 修復【地獄混沌輪盤把人丟進地獄島困死 Bug】：「🎲 惡魔混沌輪盤」混亂換位現在嚴格僅限主圈上的其他玩家互換，絕不再把無辜對手換到地獄島分支格上！',
        '🔥 修復【抱樹誣告傳票競態 Bug】：triggerSlanderCourtSummons 拒賠收押改為嚴格 await sendToJail() 完成後才繼續回合，不再把誣衊者的免死金牌詢問彈窗提前蓋掉！',
        '🛡️ 補強 5 項系統嚴謹度：① 回合末【💀 窮神】扣款致負債立即觸發破產自救；② 外島 3D 選格模式下嚴格鎖定擲骰與道具防並發衝突；③ declareBankrupt() 完整清空 14 項新版金融／陣營／冷卻欄位並同步 3D 棋子與蛋黃領主徽章；④ 修復開發者面板切換天使／惡魔陣營時等級繼承錯算；⑤ 對齊第 5 回合金庫加碼文案 (+1,200) 並補齊 sw.js 島主頭像快取！'
      ]
    },
    {
      version: 'v15.2.3',
      date: '2026-12-12',
      title: 'v15.2.3 🧹 徹底清除中央與蛋黃區重疊舊建築 ＋ 📱 全站／手機端 HUD 面板零重疊大重構！',
      items: [
        '🧹 清理中央 3D 舊裝飾重疊與穿模：① 移除 4 座與外擴蛋黃奇觀穿模的舊中央庭園建築（噴泉／鳥居／紀念碑／涼亭）；② 移除舊半徑 (12.2) 的重複蛋黃環道，統一為單一層精準對齊的白玉鎏金浮空雲橋環道；③ 將迷你小火車軌道由 3.85 外推至 5.25 徹底避開聚寶盆底座，縮小護城河 (5.75–7.0) 與銘文石環 (r≤8.1) 確保 32/40/60 格皆零重疊；④ 將中庭 LED 首富看板移至樹頂上方 (y=11.75) 不再卡進樹冠！',
        '📱 徹底根治截圖中「雷達／開發者／吐槽按鈕蓋在狀態面板上」與手機畫面混亂問題：① 將左側 4 組散落懸浮鈕整合進單一【.hud-left-rail 垂直對齊工具列】，按鈕間永遠不互相壓疊；② 建立嚴格彈出層級系統（展開任何浮窗自動拉升至 z-index: 52 壓過所有懸浮鈕）並新增浮窗互斥關閉與點擊 3D 棋盤空白處一鍵收合！',
        '📐 手機豎屏／橫屏專屬防重疊排版：左側工具列與右側鏡頭列統一靠頂部兩側精簡對齊、中央播報牆限寬居中不擋兩側按鈕、狀態面板與聊天／雷達浮窗自適應 58dvh 可捲動，手機操作清爽俐落！'
      ]
    },
    {
      version: 'v15.2.2',
      date: '2026-12-12',
      title: 'v15.2.2 🛠️ 修復全部 3 筆沙盒除錯錯誤 ＋ 全面更新升級【開發者測試面板】至 v15.2 最新架構！',
      items: [
        '🔧 修復 3 筆除錯報告錯誤：① 補齊第 41 張道具【🎫 萬界星門通行券】於 OVERCLOCK_HINTS 的超頻 EX 說明並對齊 35/35 非神話 EX 覆蓋驗證；② 更新紀元雙神沙盒測試斷言對齊 v15.2 修羅神 4 回合新制；③ 修復【🌟 地價暴漲券 (golden_plot)】在無 DOM 沙盒中讀取 select.value 拋出 TypeError 的空指標防呆（並統一修正卡片文案 ×3 → ×2）！',
        '🛠️ 全面升級【開發者面板】支援 v15.0–v15.2 全部新系統：① 新增一鍵實測【⚖️ 神魔裂隙門】、【🌳 抱樹偷獎池心理戰】、【💼 開啟 3 階打工】；② 新增【👼 天使陣營+1 / 😈 惡魔陣營+1 / 🧹 清陣營 / 🙏 功德+1 / 🛡️ +2次茶哩盾】快速調整列；③ 新增【🌳 聚寶盆 5 階獎池水位一鍵切換 (2K / 6.5K / 13K 滿溢 / 22K 爆倉)】方便即時預覽 3D 視覺！',
        '🧪 擴充【📊 真實實測全加成】至 12 大自動化驗證：新增「⚖️ 神魔陣營 Lv.1–3＋計次護盾扣次」、「🏦 中央銀行 3.0＋22,000 租金上限」與「🧧 v15.2 野生神明獨立保底 3/4/5＋福神/魯班/天帝/財神」實跑驗證，並順手對齊地契卡片過路費預覽倍率！'
      ]
    },
    {
      version: 'v15.2.1',
      date: '2026-12-12',
      title: 'v15.2.1 🚨 緊急修復：解決 v15.1–v15.2 啟動失效（重複宣告 SyntaxError）＋ 抱樹線上舉報投票＆小黑屋 1 回合精準化！',
      items: [
        '🚨 徹底修復導致整個遊戲無法啟動的致命語法錯誤：移除 js/game.js renderHUD() 中重複宣告的 const dockEl（L4454 與 L4504 衝突），恢復全站大廳、3D 棋盤與所有互動按鈕 100% 正常運作！',
        '🌐 修復抱樹偷獎池線上多人表決 Bug：補齊 resolveHugTreeStealFlow() 呼叫 collectOnlineCryptoVotes() 的正確 5 參數回呼與 prompt 欄位，線上舉報／吃瓜表決完全暢通！',
        '⛓️ 修復 sendToJail() 未接收第 3 參數 turns 的問題：抱樹偷錢抓包與誣告拒賠現在精準關小黑屋 1 回合（不再誤關 2 回合），出獄同樣自動返回原格！',
        '📱 加固蛋黃區 3D 領主徽章 Canvas 圓角相容性（舊版行動瀏覽器不支援 roundRect 時自動降級相容繪製）！'
      ]
    },
    {
      version: 'v15.2.0',
      date: '2026-12-12',
      title: 'v15.2 🧧 神明系統全面革新：路過正神【三檔誠意香油箱】＋ 13 位專屬 3D 造型＆守護靈跟隨 ＋ 平衡與保底大升級！',
      items: [
        '🙏 全新【路過正神・三檔誠意香油箱（方案 A）】：精準踩中維持 100% 免費附身；擲骰路過野生正神時，可自由選擇添香油【🪙 300 / 💰 700 / 👑 1,200】拚機率請上身（香油錢 100% 進中央聚寶盆獎池！），沒請動則累積 1 層【🙏 香火功德（下次機率 +15%，最高 +30%）】，冷卻 2 回合；惡神維持僅精準踩中才附身！',
        '✨ 主圈野生神明改為【獨立保底名額】：不再被已附身神明吃光名額，主圈永遠維持 32 格 3 位、40 格 4 位、60 格 5 位野生漫遊神明，大幅提升整局遇神互動感！',
        '⚖️ 13 位神明強度與回合全面平衡：① 黃金天帝縮為 3 回、過路費改 2 折（把「100% 免租」招牌還給財神，財神再加過起點 +400 財氣）；② 修羅神改 4 回且血祭上限 2,000、鴨鴨之神雙數改 -1 步且滿包改領 +500；③ 補強福神（附身即送稀有+卡＋每回 50% 卡/+700）、魯班神（升級 35% 免費連升 +1 級）與雷公（未觸發則回末天雷劈隨機對手 -300）；④ 衰神／窮神縮短為 3 回（窮神上限 1,600）且離去贈 3 回壞神免疫！',
        '🎨 全面重製全 13 位神明專屬 3D 造型（徹底告別 8 位換色白模！）＋ 守護靈即時貼身跟隨：鴨鴨皇冠雙翼與公轉骰、修羅 6 瓣火焰光輪與雙刀芒、天帝十二芒太陽輪、時空旋轉雙錐沙漏、冥王黃金天秤、九尾展開五尾與狐火、財神元寶烏紗、福神四葉幸運草、賭神燕尾禮帽與旋轉撲克骰、魯班工程帽黃金巨鎚、雷公背後 5 面連環鼓、衰神雷雲閃電雨滴、窮神死神鐮刀與鬼火；附身後每幀平滑伴飛跟隨玩家移動，並補齊切換神明時的 GPU 資源釋放！'
      ]
    },
    {
      version: 'v15.1.0',
      date: '2026-12-12',
      title: 'v15.1 🌳 聚寶盆發財樹 5 階獎池水位 ＋ 🕵️ 抱樹偷獎池＆誣衊傳票 ＋ 👑 蛋黃區外擴＆3D 領主徽章 ＋ 💼 三階打工 ＋ 🎨 全站 UI 大美化！',
      items: [
        '🌳 全面重製中央【聚寶盆發財樹】並即時連動當前獎池金額：八角赤銅鎏金聚寶盆＋黃金招財神樹＋樹頂即時獎池看板！獎池累積突破 2.5K／6K／12K／20K 時依序展現「金幣增高 → 金條公轉 → 雙金環 → 金幣滿溢散落 → 爆倉黃金光柱」5 階動態水位，有人領走大獎時水位也會真實回落！',
        '🕵️ 升級事件 #16【抱樹冷靜】心理博弈互動：抱樹者期滿時可秘密決定「😈 趁機偷順走聚寶盆 20%（600–2,500）」或「😇 清白不動錢」，其他玩家不知情下表決【🚔 舉報】或【🍉 吃瓜】——真偷被抓退錢並進小黑屋 1 回（出獄自動飛回抱樹前原格！）；沒偷遭舉報則對帶頭誣衊者簽發【⚖️ 聚富第法院傳票（誣告案）】，須 12% 和解或進牢 1 回！',
        '👑 蛋黃區全面外移擴大（32格 10.6｜40格 12.8｜60格 19.0）並升級【白玉鎏金雲橋環道】＋【3D 持有者領主顯示】：每棟已歸屬蛋黃奇觀皆升起地主代表色光環與光柱、頭頂懸浮「圓形玩家頭像＋名字＋裝甲狀態」3D 徽章，同一玩家持有 ≥2 棟更會亮起【👑 財閥共鳴金色弧光連線】！',
        '💼 升級【主動打工】為 3 選 1【萬界零工派遣所】（100% 絕不扣錢！）：☕巷口搖飲料（+500~650・冷卻2回・0風險）｜📦夜間外送（+900~1,200・25%撿卡・可能腿軟-2步或塞麵包）｜🚀星際高空急件（+1,500~1,900・35%稀有+卡・100%觸發單骰禁卡／公司加班／掉香蕉皮等非金錢過勞狀態）！',
        '🎨 全站主畫面到遊戲 HUD 視覺大美化：升級星環鎏金大廳主視覺、頂部呼吸金光獎池膠囊、底部現代卡牌主控台（依陣營與玩家色動態發光頭像框、稀有度色條道具槽＋1–4 快捷角標、流光立體擲骰主鈕）與精緻彈窗光帶，亮暗雙主題皆清晰耐看且保留安卓極速觸控防護！'
      ]
    },
    {
      version: 'v15.0.0',
      date: '2026-12-12',
      title: 'v15.0 ⚖️ 神魔雙界大改版：神魔異界裂隙門 ＋ 永久成長陣營系統（天使祝福／惡魔魔紋 Lv.1–3）＋ 天堂聖城＆地獄火山 3D 全面重製！',
      items: [
        '⚖️ 全新主圈【神魔異界裂隙門】（32/40 格 2 座、60 格 4 座；半金半赤光暗雙翼拱門）：支援精準踩中或路過花 300 翊幣啟動途中牽引（進界完畢自動返門並繼續走完剩餘步數）！首次進門可自由二選一：① 🎲 免費命運翻牌（光暗雙牌隨機進一邊、不鎖陣營，日後撞對立界觸發神魔對沖懲罰或叛變轉陣）；② ✍️ 主動立誓鎖定天堂或地獄（本局永遠不再進對立界，每次碰門 100% 進己方領域升階）！',
        '👼 永久陣營【天使祝福（Lv.1–3・絕不自動掉落）】偏防禦續航：過路費減免 -12% / -22% / -30%（遵守 25% 下限）、扣稅與負面罰款 -20% / -35% / -50%；Lv.2 蓋房免費附 1 回聖光罩、Lv.3 每 3 回合末自動回充免費通行盾；每次再進天堂再領額外護盾或 +1,200 聖光祝賀金！',
        '😈 永久陣營【惡魔魔紋（Lv.1–3・絕不自動掉落）】偏掠奪破壞：自家收租 +12% / +22% / +30%（遵守 4.5×/22,000 上限）、攻擊道具命中額外掠奪 +300 / +500 / +700；Lv.2 起踩敵地付租後 35%（Lv.3 50%）震掉該地 1 級房，Lv.3 每 3 回合末自動產出 1 張攻擊／拆遷卡；每次再進地獄再領攻卡、削首富或全場抽貢金！',
        '🏛️ 全面重製西側【👼 天堂浮空聖城】、東側【😈 地獄火山煉獄】與全部 10 座動態神魔祭壇：聖城升級多層雲玉光瀑、黃金聖光穹頂大教堂、飛扶壁、三重旋轉天使聖環與 6 根公轉發光聖羽柱；煉獄升級黑曜熔岩裂縫盤、4 條粗鐵鎖鏈懸吊脈動赤紅魔核、旋轉火焰五芒星陣與 4 座噴火魔龍角尖塔！並為玩家棋子加上常駐 3D 陣營光環（Lv.3 覺醒綻放迷你天使雙翼／惡魔雙角）！'
      ]
    },
    {
      version: 'v14.9.0',
      date: '2026-12-12',
      title: 'v14.9 📖 圖鑑／📜 規則／📋 戰報 全面重製：預設【⚡ 簡述】自由切【📖 詳述】＋ 亮暗雙主題高對比配色大升級！',
      items: [
        '🔀 全站統一【⚡ 簡述 / 📖 詳述】自由切換（預設簡述模式・自動記憶偏好）：無論在【📖 圖鑑】、【📜 規則速查】、【📋 回合結算彈窗】、【📜 戰報中心】或【側邊戰報分頁】，皆可一鍵切換清爽重點簡述或完整公式詳述！',
        '📖 圖鑑全面翻新（支援單張點擊原地展開）：補齊全部 41 道具、44 事件、13 神明、10 蛋黃奇觀與 6 世界線的精煉 1 句核心簡述並 100% 對齊 v14.8 最新數值；簡述模式下直接點擊任一張卡片即可原地展開／收合該張詳述！',
        '📜 規則速查結構化升級：簡述模式改採「速查對照表 ＋ 防禦優先序視覺箭頭條 ＋ 一句核心條列」，3 秒看懂配薪、過路費天花板、央行 3.0 六櫃台與傳送門機制；切至詳述模式可查完整細則！',
        '📋 戰報與回合結算清爽化：簡述模式只顯示「步驟編號 ＋ 圖示 ＋ 精煉主旨 ＋ 醒目綠紅金額膠囊」，文字戰報自動精簡冗長括號並高亮金額；詳述模式則展開完整計算來源與詳情！',
        '🎨 徹底修復亮色／深色雙主題配色對比度：導入語意高對比色票（--accent-gold / --accent-cyan / --accent-emerald / --accent-red 與獨立亮暗分層底色），徹底消除亮色模式下「白底淡黃字」與「深藍戰報底配深棕字」看不清的問題！'
      ]
    },
    {
      version: 'v14.8.0',
      date: '2026-12-12',
      title: 'v14.8 🏦 中央銀行 3.0 全面強化（高息 155% 護存／保底 ETF／3 選 1 法拍）＋ 🛡️ 全面攻防邏輯＆過路費上限修復！',
      items: [
        '🏦 全面升級西南【皇家中央銀行】6 大櫃台收益與戰略手感：① 避稅護存改為自由滑桿（500～現金80%・上限 6,000），移除多餘延遲，當回合末即配 +25%、下回合末返還 130%（2 回合總計 155% 淨賺 +55%），遇破產危機自動退還本金保命；② 白金補貼貸改為借 +3,000 僅還 2,400（附買建 8 折券 ×2），解押降為 35 折（無抵押可免費升級空地 Lv.1）；③ 皇家全險降為 500 送雙棟聖光罩＋2 層 65% 過路費理賠險＋1 次茶哩計次盾；④ 不良法拍擴充為 3 選 1（含 8 折強購對手無罩 Lv.0 空地與 800 傳說／神話盲箱）；⑤ 主權 ETF 4 回合每回保底固定配息 +450 再疊 20% 全場分潤（上限 2,500）；⑥ 貨幣核按鈕再升級（降息 7 折＋自升 1 級＋領 800／升息抽 >2,500 對手 12% 且 70% 歸己）！',
        '🔥 修復 v14.7 隱藏嚴重 Bug：① 修復 getUpgradeCost() 變數宣告順序 TDZ（curP 在初始化前讀取）導致升級計算報錯；② 修復 buyTile() 買空地時未扣除 bankBuyDisc 8 折券次數的漏洞；③ 修復破產流程未優先解約央行定存本金保命的問題！',
        '🛡️ 全面校準攻防優先序與倍率平衡：① 踩中 0 元地產（已抵押／被查封／停戰／地主凍結）時不再白扣計次護盾，並將「乾爹免單」優先於消耗型護盾避免浪費；② 宗聖回手掏與審判冥王反傷現在尊重地主計次護盾並加上合理反傷上限（4,500／3,500），杜絕單次反彈上萬暴富；③ 1.5 倍強制收購嚴格遵守聖光保護罩、資產凍結與信用緊縮；④ 過路費疊乘加上健康上限（單次最高原基租 ×4.5、硬上限 22,000），防 5–10 重倍率相乘出現 10 萬+ 破表秒殺；⑤ AI 防禦決策更聰明，小額過路費不再白白浪費免費通行證／免死金牌！'
      ]
    },
    {
      version: 'v14.7.0',
      date: '2026-12-12',
      title: 'v14.7 🎫 第 41 種道具【萬界星門通行券】＋ 🛍️ 商店限時免費福利 ＋ 🚶‍♂️ 中途傳送完美續走 ＋ 🏦 皇家中央銀行全面重製！',
      items: [
        '🎫 新增第 41 種道具【萬界星門通行券（💎稀有・1,200 翊幣）】：原地開啟【🌐 萬界浮空樞紐】直飛八大浮空島，完成後平滑返回原格且不影響本回合擲骰！⚡超頻 EX 版開啟樞紐時「免費自選 4 大秘境（免付 400）」且本回主動道具上限 +1！',
        '🛍️ 道具商店新增【🎁 限時免費】驚喜福利：每次進店／換貨時，貨架上的史詩及以下道具（普通／稀有／史詩）有 22% 機率（賭神 32%／衰神 10%）刷出 1 件「🎁 0 翊幣限時免費」！（計入本次 1/1 購買上限，滿 4 格亦可 0 元免費換領舊卡）！',
        '🚶‍♂️ 完整重構【途中傳送 → 返回原門 → 繼續正確走完剩餘步數】：擲骰路過萬界樞紐觸發星門牽引時，棋子會先精準走到該樞紐門停下 → 飛進八島遊玩 → 平滑返回該樞紐門 → 繼續順暢走完剩下的步數抵達投擲的精準終點格（若中途在異界被關或破產則自動安全止步不穿幫）！',
        '🏦 全面重製西南【皇家中央銀行】6 大櫃台為高戰略價值金融武器：① 白金信貸（+2,500 僅還 2,700 附買地蓋房 8 折券）OR 4 折低價解押；② 避稅護存金庫（縮短為 2 回返 135%，存期免遭盜刷／傳票／窮神／扣稅且計入總資產）；③ 皇家全險（600 套雙棟 4 回聖光罩＋1 層過路費 50% 理賠險）；④ 豪門不良法拍（2 選 1：6 折搶抵押地／65 折贈 Lv.1 商鋪／7 折搶蛋黃奇觀）；⑤ 主權黃金 ETF（付 800 即配息 +400、4 回合分潤全場過路費與稅 15%）；⑥ 貨幣核按鈕（降息全場 75 折＋自家免費升 +1 級 OR 鷹派升息抽現金 >3,500 對手 10% 並鎖首富買地蓋房 1 回）！'
      ]
    },
    {
      version: 'v14.6.0',
      date: '2026-12-12',
      title: 'v14.6 🌀 傳送門＆八島高頻進場升級 ＋ 📡 連線流量瘦身 85% ＋ ⚡ 3D 材質快取 ＋ 🤖 性格 AI 與神話卡 ＋ 🎵 BGM 點歌機！',
      items: [
        '🌀 徹底解決「一場遊戲很難碰到傳送門／八島」三大升級：① 依地圖規模擴增動態傳送門：40 格增至 6 座（👼1＋😈1＋🌐4）、60 格增至 8 座（👼2＋😈2＋🌐4），保留 87% 純買地空間同時大幅提高遇門率；② 全新【🌌 路過萬界樞紐・星門牽引】：擲骰路過萬界樞紐時（每 3 回合限 1 次），可自由選擇花 300 翊幣順路飛進八島玩一趟，再回到終點格照常買地／收租（也可免費直走不打斷節奏）；③ 萬界樞紐新增【🎟️ 付 400 翊幣自選指定秘境】：除了免費盲抽外，直接點擊下方 4 座秘境卡即可直飛想要的銀行／神廟／工坊／蛋黃 VIP！',
        '📡 線上多人同步流量無損瘦身 80%–90%：開局時將靜態地塊陣列與玩家頭像 Base64 抽出存於 staticMeta 僅傳一次，每回合僅同步動態狀態與極精簡傳送門索引，畫質與動畫 100% 不打折且手機網路更跟手！',
        '⚡ 3D 渲染效能與 GPU 記憶體優化：為全場靜態地標與八島導入共用材質快取池（0% 畫質損失，顯著減少手機 WebGL 切換與發熱；棋子與特效仍獨立），並補齊棋子換裝重建時的完整 GPU 紋理釋放！',
        '🤖 AI 戰術智商與個性差異化：每位 AI 隨機獲得專屬流派性格【🏗️ 囤地蓋房派／🎰 狂熱賭徒派／⚔️ 好戰拆遷派】，並學會主動施放【🎛️ 遙控骰子】（精準踩門／搶空地／閃重租）、【🚪 任意門】以及高價敵地觸發【🧾 空白支票】與【💳 財富轉移黑卡】！',
        '🎵 新增【BGM 4 曲風手動點歌機】（隨地圖／經典爵士／賽博電音／熱帶海島／仙俠古風）＋ 🧭【新手 3 步快速引導】＋ 全面清理圖鑑與規則殘留舊數字 ＋ 加固 database.rules.json 聊天與彈幕防灌水驗證！'
      ]
    },
    {
      version: 'v14.5.0',
      date: '2026-12-12',
      title: 'v14.5 ⛓️ 出獄返回原位 ＋ ✨ 根治傳送閃爍 ＋ 🦁 貔貅盤 4 選 1 全新重製 ＋ 🛡️ 護盾改計次制！',
      items: [
        '⛓️ 小黑屋出獄位置修正：入獄前自動記錄原主圈位置（preJailPos）；無論繳交保金、擲豹子越獄或刑期屆滿出獄，皆改為平滑傳送回到「被關進去前的原位置」再繼續前進，不再被迫卡在小黑屋門口！並順手修復法院傳票加倍交保費被誤清的大括號漏寫 Bug！',
        '✨ 徹底根治 3D 傳送動畫閃來閃去：① 棋子材質預啟透明通道，杜絕 setPawnOpacity 反覆觸發 WebGL 著色器重編譯閃屏；② 新增 cancelPlayerAnims() 單一角色動畫排他鎖，杜絕兩段位移動畫互搶座標；③ 起飛保留多人偏移槽位、傳送期間暫隱腳底光圈；④ 修正線上觀戰端收到遠端傳送時「先閃到終點再閃回起點重飛」的殘影！',
        '🦁 全面重製事件 #44【貔貅盤（只進不出）】為 4 選項心理博弈（同步升級線上多選項表決引擎）：非觸發玩家可任選【🚀 追多吃肉】、【📉 大膽做空】、【🚔 實名舉報】（成功率隨舉報人數與占比提升，成功發 900+600/舉報人數 重獎，但因實名會被莊家／多軍圍扁使下回步數 -2 或 -3 步！）或【🍉 吃瓜觀眾】（免損免賺且不計入舉報分母）！',
        '🛡️ 盾牌類防禦全面改為【計次制（含清楚次數顯示）】：【🛡️ 茶哩王盾牌】（2 次／超頻 EX 4 次，最高疊至 6 次）與【🗑️ 垃圾桶護體】（2 次，最高疊至 5 次）不再於回合結束自動扣除，改為每擋下 1 次過路費、敵方道具、陷阱、地獄攻擊、查封、徵收或圍扁嚴格消耗 1 次（HUD、個人面板與 3D 頭頂即時顯示剩餘次數），徹底杜絕「一回合無限擋無敵」；同步修復咖哩大棒與地板陷阱漏檢垃圾桶護體的連動 Bug！'
      ]
    },
    {
      version: 'v14.4.0',
      date: '2026-12-12',
      title: 'v14.4 📺 全場即時觀戰直播（轉盤／賭場同步開轉）＋ 📱 安卓手機彈窗觸控徹底修復！',
      items: [
        '📺 新增【全場即時觀戰直播（Live Spectator Mirror）】：線上對局中，當別人在操作公開互動彈窗（買地、拍賣、事件、道具商店、八座外島、銀行、賭場、工坊、本島單挑等），其他玩家會自動浮出半透明唯讀觀戰窗（外圍不鎖死仍可轉 3D 視角），右上角附【➖ 縮小】可一鍵收合為頂部迷你直播膠囊！',
        '🎡 轉盤與賭場同步開轉：聚富第黃金轉盤、鴻運道具轉盤、皇家賭場 6 座賭台（拉霸機／21點／紅黑輪盤／骰寶／龍虎鬥／VIP 大獎輪）與「嚕一發」命運拉霸皆透過獨立輕量頻道同步開轉與開獎，全場一起圍觀有沒有中 60% 或 777！',
        '🔒 嚴格防偷窺 ＆ 零干擾自動退讓：個人設定／圖鑑／規則／頭像庫／戰績絕不廣播；幣圈秘密開單、貔貅盤莊家抉擇、競技場秘密選招自動遮罩為「🔒 XXX 正在秘密決策中…」；一旦需要你表決（如貔貅盤投票、競技場押注、法院傳票），觀戰窗立即自動退讓絕不搶焦點！',
        '📱 徹底修復安卓手機彈窗點不動（如貔貅盤／幣圈投票）的 5 大成因：① 關閉觸控裝置 .modal-backdrop 毛玻璃模糊並將彈窗層級拉升至 z-index: 100（高於抽卡翻牌層）；② 修正橫屏寬螢幕安卓手機誤判為 PC 而套用 CSS zoom 導致座標偏移的問題；③ 改用 88dvh 與鎖定底部操作列 flex-shrink: 0 防止按鈕被安卓網址列擠出；④ 全按鈕加上 type="button" 與 touch-action: manipulation 並清理重複倒數監聽器；⑤ 順手修復線上觀戰端 teleport 座標還原錯置 Bug！'
      ]
    },
    {
      version: 'v14.3.0',
      date: '2026-12-12',
      title: 'v14.3 宏觀經濟大打磨（告別全員單調 45k）＋ 島主全互動 3D/2D 動畫 ＋ 競技場先攻優勢＆輕量化落敗懲罰！',
      items: [
        '💰 宏觀通膨全面收斂（讓資產走勢曲線真正有高低起伏、告別後期人人 45,000 單調往上）：① 動態配薪精修為 32格 1,800/2,600｜40格 2,200/3,200｜60格 2,600/3,800；② 主動打工改為 600–900（商圈 +200、冷卻 3 回、九尾 ×1.5），回歸救急定位；③ 罰款入池由 70% 降至 50%，第 10 回合島主紅包總額設 8,000 上限（維持不扣原金庫），聚富第豪賭鑰匙／穩健轉盤／抽水機全面設單次上限；④ 收斂暴富盲盒、撒旦血契、賭神＋凱旋門加成（+600/+700）、Bingo／嚕一發／老闆大餅／幸運輪盤／幣圈等單發暴衝獎勵，並於第 10 回合起偶數回合對持有 ≥4 塊地的大地主加收溫和物業維護費（每地 120 翊幣，保險庫半價），讓領先與逆轉更有張力！',
        '👑 補齊與聚富第島主・翊比丫丫互動的 3D＋2D 專屬演出動畫：① 第 10 回合後進聚富第本島觸發島主王座旋轉躍起＋金光環迎賓；② 隱藏彩蛋【找島主單挑猜拳／比大小】實裝 1.8 秒全螢幕「玩家 vs 👑島主」鎏金對決撞擊舞台＋3D 揮杖煙火演出；③ 第 15/20/25… 回合【島主治世敕令】實裝鏡頭飛王座＋黃金聖諭捲軸橫幅＋衝擊波演出（線上多人同步觀看）！',
        '⚔️ 全面優化【羅馬決鬥競技場】體驗（敢放心拉人開打、絕不搬石頭砸自己腳！）：① 發起者先天享有【⚔️ 先攻氣勢 +2 戰力】（三招／戰骰／大混戰）與【👑 擂主優勢】（猜拳平手直接判發起者勝出，勝率 66.7%）；② 全部角鬥傷勢由 2 回合大幅減輕為 1 回合（輕微腿傷僅步數 -1 不鎖單骰／輕微暈眩僅停主動道具不跳回合不碎盾／輕度內傷僅收租 ×0.8、付租 +15%／手腕微扭僅禁打工／討伐首富改賠 800 絕不拆屋）；③ 發起者享有【🛡️ 先攻護甲】，即使不幸落敗也不吃任何負面狀態，僅象徵性支付 400 翊幣切磋費！'
      ]
    },
    {
      version: 'v14.2.1',
      date: '2026-12-12',
      title: 'v14.2.1 精準修正起點凱旋門方向、神廟巨石陣間距、省電模式動態保留 ＆ 防卡舊快取升級！',
      items: [
        '🏁 修正起點 #0【黃金起點凱旋門】朝向旋轉 90°（改為橫跨賽道內外兩側），確保玩家棋子順暢從門下穿過絕不撞柱，並收緊貼地雙光環半徑避免重疊相鄰地塊！',
        '🏛️ 優化【遠古神廟】外環巨石陣配置：改為 6 座對稱精準錯開 6 座神殿祭壇各 30° 中點，徹底消除巨石與祭壇並排過近的穿模風險！',
        '🎬 解除【極致省電模式】對地標核心動畫（landmarkAnimItems）的凍結，讓低耗電裝置下賭場、銀行、神廟、工坊與起點仍持續順暢運作！',
        '🚀 強化 PWA sw.js（HTML 強制 cache: no-cache＋啟動即 reg.update()）並同步更新 README.md 至 v14.2.1，徹底根治 GitHub Pages 更新後瀏覽器卡舊版的問題！'
      ]
    },
    {
      version: 'v14.2.0',
      date: '2026-12-12',
      title: 'v14.2 3D 場景建模質感大躍進：太古神秘巨石神廟 ＋ 動態賭場＆中央銀行 ＋ 超高辨識度起點凱旋門＆豪華發薪銀行！',
      items: [
        '🏛️ 全面重製東北【遠古神廟（島嶼＋6 座祭壇）】：告別現代亮青霓虹，改以風化玄武黑岩、古砂岩、斑駁青銅與微光神秘符文打造「太古巨石階梯金字塔聖殿」！外環矗立 8 座古老巨石陣與幽光火盆，頂端懸浮黑曜神碑、三重反向青銅星象渾天儀與 6 塊緩慢公轉的浮空符文碎石，6 座神殿祭壇全面加入動態效果（星象儀、靈泉光點、共鳴符環、漩渦古門、搖擺審判天秤、封印石棺），營造肅穆神秘的敬畏感！',
        '🎰 全面動態化西北【皇家不夜城賭場（島嶼＋6 座賭台）】：島緣 16 顆紅金霓虹燈泡交替閃爍、中央巨型旋轉輪盤底盤＋5 層反向旋轉籌碼巨塔＋公轉 3D 骰子與金幣＋左右搖擺霓虹探照拱門；6 座賭台全面活起來（轉動拉霸滾輪與搖桿、懸浮翻轉王牌、旋轉輪盤＋公轉象牙球、骰盅內 3 顆翻騰骰子、龍虎對峙卡、VIP 公轉金幣星環）！',
        '🏦 全面動態化西南【皇家中央銀行（島嶼＋6 座櫃台）】：雙層翡翠白玉羅馬圓頂大廳＋正面巨型旋轉金庫圓門轉盤＋4 座角落金條塔與全息金融光環＋屋頂雙向星環與 6 塊公轉金條；6 座金融櫃台全面動態化（旋轉 VIP 信用卡、脈動增長獲利長條圖、旋轉聖光保險盾、敲擊黃金法拍槌、雙環債券水晶、搖擺央行利率天秤）！',
        '💰 全面強化【起點 #0】與【發薪銀行】存在感：起點地塊改採高對比赤金「🏁 START・發薪起點」貼圖＋雙層脈動黃金光環＋挑高黃金起點凱旋門（不擋角色通行），後方發薪銀行全面擴建為雙層白玉鎏金雙翼大銀行（紅毯階梯、6 根黃金巨柱、雙圓頂翼樓、雙環旋轉巨幣＋4 枚公轉金幣＋超大鎏金牌匾），全景一眼即見！'
      ]
    },
    {
      version: 'v14.1.0',
      date: '2026-12-12',
      title: 'v14.1 全面 3D 建模大升級：10 棟蛋黃奇觀全獨立建模 ＋ 道具工坊／北島全工作台立體建模 ＋ 4 款玩家棋子 0% 穿模修復！',
      items: [
        '👑 蛋黃區 10 棟奇觀全面獨立 3D 建模（告別千篇一律！）：💎信義帝寶（雙翼翡翠豪宅＋旋轉巨鑽）、👑萬界黃金交易所（羅馬柱廊＋巨型金幣）、🏯紫禁別院（赤金雙簷宮閣）、🎰皇家水晶凱旋門（立體凱旋拱門＋水晶冠）、🚀星際總部雙子塔（雙塔天橋＋軌道環）、🥂雲端米其林三星塔（觀景圓塔＋三星環繞）、🏦中央黃金儲備庫（旋轉金庫大門＋金條塔）、🌟萬界帝國核心王座（紅毯帝王座＋星軌環）、🎁皇家道具研發中心（穹頂實驗室＋旋轉神秘禮盒）、🛡️聖光財富保險庫（白金聖殿＋巨盾聖環）！',
        '⚒️ 全面改建正南【萬界道具工坊】為蒸汽魔導鍛造聖城：雙層精鋼赤銅圓盤、雙環反向旋轉實體齒輪、4 座特斯拉電弧塔、雙煙囪熾熱高爐、懸浮熔岩核與上下錘擊的黃金神匠鐵砧！並為工坊 4 座工作台（🔥鍛造熔爐／⚡超頻魔改台／🎰工匠拉桿／♻️典當鏡像）與聚富第本島 4 座殿堂（🎡開箱轉盤／🔨拍賣台／👑併購雙塔／💎重鑄晶殿）全部補齊專屬獨立 3D 建築模型！',
        '♟️ 徹底修復 4 款玩家棋子（立牌／方塊／人形／皇冠）同步 Bug 與頭像穿模：① 修復線上 joinRoom() 漏傳 pawnStyle、單機大廳開局未讀入已存樣式、線上座位卡同步顯示棋子徽章；② 實作圓形／圓角鎏金邊框貼圖（makePawnAvatarTexture）與即時換圖更新；③ 人形與皇冠棋座導入 3D 鏡頭方向動態法線偏移（考量棋子旋轉角度），立牌拉高底座間距、方塊改四面全貼螢幕且天線置於頂蓋，從 360° 任何俯仰視角皆 0% 穿模！'
      ]
    },
    {
      version: 'v14.0.1',
      date: '2026-12-12',
      title: 'v14.0.1 全面除錯加固：修復 4 項卡死與重算 Bug ＋ 4 項增益連動修補 ＋ 4 項 3D 動畫與記憶體優化！',
      items: [
        '🛡️ 修復 4 項關鍵 Bug：① 修正電腦按 Esc 誤判隱藏樣式導致強關不可關閉決策彈窗卡死（改為檢查 .hidden 並觸發正確 onClose 回呼）；② 修復聚富第本島「找島主單挑」點右上角 ✕ 無法返回 4 殿堂選單的卡死漏洞；③ 修復結算畫面欣賞 3D 頒獎台後重開榜單重複累加生涯戰績的問題（新增 _statsRecorded 防重入鎖）；④ 開發者沙盒補注 triggerCourtSummons，讓 40 道具自動化實測 100% 覆蓋法院傳票！',
        '⚡ 修復 4 項增益與系統連動：① 道具工坊超頻陷阱卡（路障／地雷／香蕉皮）即使背包滿 4 格也完整生效（轉寫 EX 標記，施放後立即返還 1 張同款陷阱）；② 被動自動消耗道具（雙倍發薪券／賭神護符／免費通行證／免死金牌）完整套用並清理超頻 EX 雙倍層數；③ 第 15/20/25… 回合島主治世敕令補上首富低現金保護、獨立歷史戰報歸檔與線上多人即時同步演出；④ 單機自動讀檔完整還原 3D 天氣、金庫看板金額、終局瘋狂徽章與加速 BGM！',
        '🎬 優化 4 項 3D 動畫與 GPU 資源：① 頒獎典禮完整隱藏全部 4 顆骰子（含 dice3／neonDice）；② 島主天降動畫加入切分頁防脫節保護（自動收尾對齊王座不漂浮）；③ playCoinArc 加入 boardBuildGen 跨局防護，避免舊局延遲金幣飛入新棋盤；④ playShockwave、playBeam 與島主光柱／衝擊波結束後自動 dispose 幾何與材質，長時間遊玩更省記憶體！'
      ]
    },
    {
      version: 'v14.0.0',
      date: '2026-12-11',
      title: 'v14.0 萬界大改版：單機自動存檔／斷線續玩 ＋ 2D 星環雷達 ＋ 島主常駐彩蛋 ＋ 資產折線圖＆戰績牆 ＋ 線上聊天室 ＋ PWA！',
      items: [
        '💾 新增【單機自動存檔】＆【線上斷線一鍵續玩】：單機每回合自動備份至 localStorage，大廳顯示「▶️ 繼續上次對局」一鍵續戰；線上連線記憶房號，意外重整後大廳頂部直接彈出「🔄 一鍵重返線上房間」！',
        '🗺️ 新增可收合【2D 迷你星環雷達】＆ ⌨️ 電腦鍵盤快捷鍵：畫面即時顯示八座外島、地產歸屬色塊、傳送門、漫遊神明與玩家位置，點擊雷達任一區直接飛鏡；支援 Space 擲骰、Esc 關閉彈窗、1–4 快速用道具、R 回全景、M 切換雷達、C 切換聊天室！',
        '👑 聚富第島主・翊比丫丫「降臨後常駐彩蛋」：① 第 15／20／25… 回合降臨治世敕令（首富發紅包／全民免稅狂歡／金庫加碼 +2,500＋贈護盾）；② 降臨後進入聚富第本島新增隱藏彩蛋【🎲 找島主單挑猜拳／比大小（每局每人限 1 次）】，贏島主爽領 +2,500＋傳說以上道具，打完照常挑 4 座殿堂！',
        '📈 結算新增【全員總資產走勢折線圖（標記 R10 島主降臨）】＆ 大廳【🏆 榮譽戰績榜】：永久累計勝場、最高總資產、生涯踩翔王與島主紅包手氣王次數！',
        '💬 新增【線上房間即時聊天室】＋ 🎵【情境專屬動態音效（島主號角／競技場交鋒／終局警報）】＋ 📲【Network-First PWA 離線快取（sw.js）】＋ 🧹【Firebase 24 小時過期房間自動清理】＋ 獨立模組化 js/extras.js！'
      ]
    },
    {
      version: 'v13.9.0',
      date: '2026-12-11',
      title: 'v13.9 全局數值與經濟連動大平衡：過路費全面有感抬升 ＋ 封死 4 大無風險套利／極端漏洞！',
      items: [
        '🏠 過路費全面有感抬升（解決早期地塊與傳送門過於便宜）：① 4 座交通傳送門收租從 250/500/1,000/2,000 大幅提升至 600 / 1,200 / 2,200 / 3,800 翊幣；② 全階主圈地產過路費倍率上調（普通 35%/80%/145%/230%｜高級 38%/88%/160%/255%｜傳奇 42%/95%/175%/285%），且前段 600–800 低價地起跳價抬升至 900–1,000 翊幣；③ 修復 60 格地圖切片缺漏，正式納入壓軸傳奇地標【💎 萬界創世神殿（6,000 翊幣）】！',
        '🎰 封死賭場與工坊套利漏洞：① 🎰賭神(+1,000) 與 👑凱旋門(+1,200) 賭場贏錢加成改為「下注 ≥ 1,000 領滿額；下注不足 1,000 時總加成上限不超過下注額本身」，徹底杜絕押 100 白嫖 +2,200 零風險印鈔！② ⚒️ 道具工坊典當回收率調整為 65%（EX 另補 +400），封死天帝／特惠低買高賣套利！',
        '⚖️ 修正極端倍率與蓋房地板：① 蓋房五重折扣與付租四重減免皆新增「25% 折扣下限」（最多打 2.5 折，不再疊出 7% 免費蓋房或 9.6% 抓癢付租）；② 🔴 空白支票買斷價改為「地皮原價 ＋ 建築估值 50%」；③ 🌟 黃金地段永久倍率由 ×3 調為 ×2（保留無上限爽感並修剪天文溢位）！',
        '🃏 同階強度校準＆文案修復：① 💳 信用卡盜刷（史詩）改為 12%／EX 20%（讓傳說級【⚖️ 法院傳票】15%／EX 25% 穩壓史詩卡）；② ☀️ 黃金天帝地產紅利改為 5%（上限 1,500/回）；③ 平衡 10 棟蛋黃奇觀（交易所 700+每地150｜雙子塔 +800｜研發中心 +700）；④ 修正【⚖️ 天使的聖諭抉擇】彈窗舊文案（1,500/3回 → 2,200/永久）並同步更新圖鑑、規則與自動化測試！'
      ]
    },
    {
      version: 'v13.8.1',
      date: '2026-12-11',
      title: 'v13.8.1 🔒 雲端頭像防刪保護（方案2：綁定本人 UID）＋ 徹底修復島主第 1 回合誤現身＆全部 6 項系統 Bug！',
      items: [
        '🔒 實裝雲端共享頭像庫防惡意刪除【方案 2（綁定 Firebase auth.uid）】：上傳自動寫入 ownerUid，Firebase 規則層鎖死僅原上傳者本人可刪除（他人連 F12 也無法覆蓋或刪除！）；頭像庫介面明確區分【☁️ 我的雲端（可刪）】與【🔒 雲端保護（他人／舊圖不可刪）】！',
        '👑 徹底根治【聚富第島主第 1 回合就出現】問題：buildBoard() 強制歸零 islandLordVisible 並加裝世代令牌（lordArrivalGen）取消跨局殘留動畫，returnToLobby()／startGame()／startTurn() 全面強制鎖定第 1–9 回合島主隱藏，保證僅於第 10 回合降臨！',
        '🛠️ 一次修復 6 項深層 Bug：① 修正遊戲中【⚙️ 設定面板】誤檢查 game-screen（應為 game-hud）導致「🏁 立即結算／🏠 返回大廳」消失；② 補齊開發者控制台分頁 2 缺少的 4 顆按鈕並修復「🧹 清除場上陷阱」點擊報錯崩潰；③ 修正線上多人模式第 10 回合島主彩蛋太早切換 turnIndex 導致玩家 1 搶跑覆寫紅包的競態問題；④ closeModal() 統一清理頭像庫即時監聽器杜絕閉包堆疊；⑤ 修正 dev-real-buffs「紫禁別院5折」測試標籤！'
      ]
    },
    {
      version: 'v13.8.0',
      date: '2026-12-11',
      title: 'v13.8 👑 第 10 回合驚喜彩蛋：【恭迎聚富第島主・翊比丫丫 盛大降臨】＋ 【🧧 翊比丫丫紅包】全場隨機瓜分！',
      items: [
        '👑 聚富第島主改為【第 10 回合開始時盛大降臨彩蛋】：前 9 回合正北皇宮王座虛位以待；一進入第 10 大回合（玩家 1 開始操作前），自動觸發 3D 天降黃金光柱＋島主高空盤旋降落王座＋全螢幕真人頭像橫幅＋滿天紅包雨與「恭迎聚富第島主・翊比丫丫降臨！」全場大播報（支援線上多人即時同步觀賞）！',
        '🧧 島主降臨同時自掏腰包發放【翊比丫丫紅包】：總額直接比照「當下聚富第獎池金額」（完全不扣除原本的聚富第獎池！），由當下所有存活玩家當場依序隨機瓜分入袋並揭曉【👑 手氣王】紅包開獎榜，全體存活玩家皆觸發完畢後才正式開始第 10 回合玩家 1 的操作！',
        '🛠️ 補齊開發者除錯控制台分頁 1 全部八島／新功能一鍵入口（🏯聚富第本島、👑實測第10回島主降臨彩蛋、⚒️萬界道具工坊、🌐萬界浮空樞紐、⚖️實測法院傳票、🤕全角鬥傷勢／🏥治癒全傷），並補上 decrementOverclock() 超頻標記防殘留與 AI 主動施放超頻 EX／法院傳票！'
      ]
    },
    {
      version: 'v13.7.0',
      date: '2026-12-11',
      title: 'v13.7 主畫面新增【⚙️ 設定】鈕 ＋ 【📖 圖鑑】與【📜 規則指南】全面改版多分類免滑動檢視！',
      items: [
        '⚙️ 大廳主畫面頂部新增【⚙️ 設定】按鈕：開局前即可直接調整畫質偏好、畫面亮度、裝置介面、動畫速度、鏡頭靈敏度、視角搖桿、UI 字體縮放、深色主題、音樂音效與開發者模式（並依大廳／遊戲中自動調整底部操作鍵）！',
        '📖 重製【📖 萬界完整圖鑑】為雙層多分類介面（終結長頁面無止境下滑！）：6 大主分頁（🎒道具／🎴事件／🧧神明與世界／🏝️八島特區／👑蛋黃與地塊／📐公式與機率）全面導入第二層細分膠囊——道具依 6 大功能分類、事件依 5 大主題分類、八座浮空島各自獨立分頁（含島主翊比丫丫介紹卡）、10 大公式拆成 4 大主題，每頁僅顯示精準 4–12 張卡，一點即達！',
        '📜 重製【📜 完整遊戲規則】為獨立彈窗【📜 規則速查中心（8 大細分分類卡片格）】：點擊大廳「📜 規則」或設定面板「📜 規則指南」即刻彈出，分門別類為「🎯勝負經濟｜🌐萬界樞紐＆天堂地獄｜🏯本島＆道具工坊｜👑蛋黃奇觀＆共鳴｜🎰賭場＆🏦銀行｜⚔️競技場＆🏛️神廟｜🧧13神明＆機率｜🛡️防禦＆操作」，大廳底部規則區同步升級為 8 分類一鍵快選卡片！',
        '☁️ 同步收錄修正版 database.rules.json（$avatarId 子層驗證）至專案檔案包！'
      ]
    },
    {
      version: 'v13.6.1',
      date: '2026-12-11',
      title: 'v13.6.1 修復【🖼️ 雲端共享頭像庫】多人互通連線、即時監聽與一鍵補傳上雲！',
      items: [
        '☁️ 修復 Firebase 並發初始化競態（initPromise 去重防重複 initializeApp 報錯），並將 avatarLibrary 權限規則（database.rules.json）放寬為公開可讀寫＋格式與 200KB 大小驗證，確保就算未開啟匿名登入或無痕模式也能全體玩家即時互通頭像！',
        '🔄 升級【🖼️ 線上共享頭像庫】介面：頂部即時顯示雲端連線／權限診斷狀態、每張頭像明確標示【☁️ 雲端共通】或【📱 僅存本機】、加入即時動態監聽（別人上傳立刻出現），並新增【📤 補傳本機頭像上雲】一鍵同步按鈕！'
      ]
    },
    {
      version: 'v13.6.0',
      date: '2026-12-11',
      title: 'v13.6 修復島主翊比丫丫 3D 臉龐遮擋 ＋ 4 項系統連動除錯 ＋ 全 44 事件特效 ＋ 圖鑑與開發者控制台 3.0 全面補齊！',
      items: [
        '👑 修復【👑 聚富第島主・翊比丫丫】3D 臉龐遮擋問題：調整頭部黑髮球體半徑與 Z 軸位置（z = -0.14），並將圓形鎏金真人臉龐前移至 z = +0.72 加上 decode() 保障，從各角度皆清晰展現島主帥氣臉龐！',
        '🔗 徹底修補 4 項隱藏連動 Bug：① 新增 decrementOverclock() 統一清理超頻 EX 標記（熔爐鍛造、滿包頂替、商店 30% 以舊換新、iPhone6 偷卡直接轉移 EX、命運洗牌重設 EX，杜絕幽靈 EX 殘留）；② 統一 openVaultWheelModal() 回呼與冷卻茶水費（+800 翊幣）；③ 讓 AI 主動施放道具全面支援【⚡超頻 EX】與第 40 張傳說【⚖️ 法院傳票】並補全場播報；④ 同步 GAME_RULES.PRIME_PRICE 為 3,000 翊幣！',
        '🎬 補齊 3D／2D 特效與地契詳情：js/board3d.js 的 playEventFX 補齊事件 #42–#44（幣圈低倍合約、🐶土狗幣合約、🦁貔貅盤）專屬全螢幕與 3D 特效，達成全 44 事件＋全 40 道具 100% 獨立特效覆蓋；事件 #1 播報同步為飛往正北【🏯 聚富第・本島（島主翊比丫丫）】；3D 地契詳情新增顯示【🛡️ 防破壞裝甲狀態】與島主坐鎮提示！',
        '📖 全面補齊【📖 圖鑑】與【🛠️ 開發者除錯控制台 3.0】：道具圖鑑 34 張可超頻卡片全數內嵌顯示【⚡超頻 EX 強化效果】、新增公式第 10 卡【🎯 全品階分階機率單一真相表 ＆ 👑 蛋黃財閥共鳴／裝甲規則】；開發者模式新增一鍵直達聚富第本島／道具工坊／萬界樞紐、實測法院傳票、一鍵超頻背包 EX、一鍵套共鳴與裝甲、全角鬥傷勢測試，並擴充自動化實戰測試至全 40 道具與 3,000 次機率抽樣！'
      ]
    },
    {
      version: 'v13.5.0',
      date: '2026-12-11',
      title: 'v13.5 正北【🏯 聚富第・本島】帝王級皇宮大改建 ＋ 全新 3D 島主【👑 聚富第島主・翊比丫丫】霸氣登場！',
      items: [
        '🏯 全面翻新正北浮空島【聚富第・本島】為超豪華「三層白玉鎏金帝王皇宮」（規模全面超越主圈聚富第！）：白玉鎏金多階廣場、紅毯迎賓大道、8 根黃金羅馬巨柱、雙座黃金圓頂聚寶翼樓、滿面暖金琉璃發光窗、四座金光聚寶盆聖火塔、屋頂巨型純金穹頂＋旋轉皇冠＋環繞金元寶星環，打造八島星環最耀眼的首富總部！',
        '👑 新增專屬 3D 角色模型【聚富第島主・翊比丫丫】坐鎮本島紅毯高台：立體貼上島主專屬真人臉龐（內嵌高畫質貼圖免外連破圖）、身穿紅金帝王披風與白金禮服、頭戴純金寶石王冠、手持發光黃金權杖與金元寶，頭頂懸掛鎏金名牌並自帶動態特效！',
        '💬 進入聚富第・本島挑選 4 座豪門殿堂時，面板頂部同步顯示【聚富第島主・翊比丫丫】專屬頭像與霸氣迎賓台詞！'
      ]
    },
    {
      version: 'v13.4.2',
      date: '2026-12-11',
      title: 'v13.4.2 徹底清除舊傳送門殘留變數（修復 jCasino ReferenceError）＋ 全 9 支 JS 靜態作用域零錯誤驗證！',
      items: [
        '🚨 徹底移除 buildBranchingMap() 內殘留的舊版獨立傳送門程式碼（base[jCasino].casinoPortal 與 jTemple.templePortal，並清理不再使用的 primeGateMainIds 佔位），完全解決 ReferenceError: jCasino is not defined 導致 initApp() 中斷、按鈕點不動與 3D 八島模型無法顯示的問題！',
        '🎯 還原西北賭場島地塊半徑（casinoTileR = 11.4）與對稱精準座標，並同步校準聚富第本島【💎 黃金奇蹟重鑄殿（2,200 翊幣）】與工坊拉桿【🛡️ 聖光保險庫減免 75%】描述，通過全 9 支 JS 詞法＋未定義變數靜態掃描 0 錯誤！'
      ]
    },
    {
      version: 'v13.4.1',
      date: '2026-12-11',
      title: 'v13.4.1 緊急修復八島建圖 ReferenceError（casinoCenter 未定義）＋ 全景鏡頭完整框住正北／正南新島！',
      items: [
        '🚨 修復致命建圖錯誤（ReferenceError: casinoCenter is not defined）：在 buildBranchingMap() 補齊 outerR、casinoCenter 與 casinoTileR 宣告，讓 60 格／40 格／32 格八島星環、聚富第本島、道具工坊與法院傳票 100% 正常啟動並可點擊所有按鈕！',
        '📷 優化全景鏡頭縱向距離（computeFitDist）：將 halfSpanZ 擴大至 radius + 42.5，確保開局或按「🎯 全景」時正北【🏯 聚富第本島】與正南【⚒️ 道具工坊】完整入鏡！'
      ]
    },
    {
      version: 'v13.4.0',
      date: '2026-12-11',
      title: 'v13.4 全品階機率曲線大優化（高階／神話／紀元真正抽得到！）＋ 補齊全部 10 項連動缺口 ＋ 全站文案 100% 事實校準！',
      items: [
        '🎯 重構全遊戲【分階機率單一真相表（ITEM_TIER_PROBS / EVENT_TIER_PROBS）】，大幅提升稀有內容實際登場率：① 隨機道具池改為 ⚪普通 22%｜💎稀有 28%｜💜史詩 28%｜👑傳說 17.5%｜🔴神話 4.5%（神話爆率提升 4.5 倍！）；② 隨機事件池改為 ⚪普通 32%｜💎稀有 36%｜💜史詩 18%｜👑傳說 9.5%｜🔴神話 4.5%（傳說事件由 2.2% 飆升至 9.5%、神話由 1% 升至 4.5%！）；③ 13 位神明重生權重調優（合計精準 100%：💠紀元雙神各 1%→3%、🔴神話各 3%→5%、👑傳奇提升至 23%）；④ 道具商店第 4 格神話率由 5%→10%（賭神 10%→18%），且🎁研發中心產卡為史詩 55%／傳說 33%／神話 12%！',
        '🔗 徹底修補全系統 10 項連動加成缺口：① 🛡️聖光保險庫負面事件減免 75% 覆蓋至 #7 房市泡沫／#15 雅玲威壓／#25 買新褲／#26 舉柑橘／#33 豪宅稅，並修正防破壞裝甲擋下修羅神與小男孩核爆的播報；② 🎰凱旋門補齊賭場 6 號 VIP 台輸退 25%（雙疊賭神退 65%）與頂部狀態條；③ 🌟核心王座完整免疫競技場首富戰轉內傷與 AI 貼條查封；④ 左側財富榜新增【👑財閥共鳴(N)】徽章、💎帝寶 +400 管理費於乾爹分支同步生效、🏯紫禁別院連動免費違建包與都更狂潮附贈 2 回聖光罩！',
        '📝 全面核對所有道具、事件與圖鑑事實一致：① 實裝【🛵 跨殺小歐兜賣】沿途嚇唬對手各掉 500（EX 1,000）翊幣、實裝【🍊 舉大柑橘】期間禁收租；② 全面對齊 17 張⚡超頻 EX 道具的播報數值與 AI 超頻支援；③ 修正茶哩盾、理髮卷、事件 #1/#2/#22/#23/#40、商店與圖鑑全部說明與實際數值 100% 一致！'
      ]
    },
    {
      version: 'v13.3.0',
      date: '2026-12-11',
      title: 'v13.3 【👑 黃金蛋黃奇觀全面史詩升格】＋ 取消第 5 回合白送重塑稀缺 ＋ 【👑 蛋黃財閥共鳴】！',
      items: [
        '💎 重塑蛋黃房真稀缺與高身價（方向 A）：正式取消第 5 回合全場白送蛋黃房（改為第 5 回合聚富第獎池大加碼 +2,000 翊幣）！蛋黃房估值全面提升至 3,000 翊幣（抵押 +1,500／贖回 1,800），並將萬界樞紐 VIP 升級為「開出 2 棟親手二選一」（3,000／護符 2,200），讓每一棟蛋黃房都成為全場必搶的稀有王權資產！',
        '👑 10 棟蛋黃房全面升格為【流派核心奇觀】：💎帝寶（收租 +45%＋每次收租再抽 400 管理費）、👑交易所（每回 +1,000＋每塊主圈地 +200）、🏯紫禁別院（蓋房 5 折＋升級自帶 2 回聖光罩）、🎰凱旋門（每回 +600／勝率 +15%／贏 +1,200／賭場輸退 25%，雙疊賭神退 65%）、🚀雙子塔（擲骰後自由決定原步數或加速 +3 步＋每回 +600）、🥂米其林（付租 -45%＋每 3 回補免費通行盾）、🏦儲備庫（過起點 +3,000＋抽金庫 10%）、🌟核心王座（收租 +30%／付租 -30%＋永久免疫角鬥傷勢與查封）、🎁研發中心（每回 +500／每 2 回贈史詩+卡／主動道具上限永久 +1）、🛡️保險庫（免稅／負面事件減 75%／每回 +800／名下蛋黃房皆獲 1 層防破壞裝甲）！',
        '✨ 全新【👑 蛋黃財閥共鳴】（持有 ≥2 棟未抵押未毀蛋黃房自動解鎖）：所有蛋黃房每回合現金收益再 +30%，且購買主圈空地全面再打 85 折！完整同步至狀態面板、詳解彈窗、底部 HUD、圖鑑與大廳規則！'
      ]
    },
    {
      version: 'v13.2.0',
      date: '2026-12-11',
      title: 'v13.2 【🌐 萬界浮空樞紐門】改制為強制三選一觸發（🎲 隨機盲抽秘境 ／ ⚔️ 直通決鬥場 ／ 🎰 直通賭場）！',
      items: [
        '🌐 重製【🌐 萬界浮空樞紐（萬象門）】進場規則為「強制擇一觸發・不可略過」（移除略過按鈕與右上角 ✕，倒數逾時自動執行隨機抽取）：① 🎲 隨機抽取浮空秘境（搭配跑馬燈閃爍動畫，從🏦中央銀行、🏛️遠古神廟、⚒️道具工坊、👑蛋黃 VIP 隨機抽出 1 座立刻飛往）｜② ⚔️ 自行選擇直接進【羅馬決鬥競技場】｜③ 🎰 自行選擇直接進【皇家不夜城賭場】！',
        '👑 優化盲抽中【黃金蛋黃 VIP】時的防卡死銜接：若當下現金不足或遭資產凍結則自動發放 +300 翊幣 VIP 參觀禮並返回原格；若條件充足則詢問是否購買或改領參觀禮，絕不強扣至破產！',
        '📖 同步更新大廳規則、側邊雷達、地契提示與圖鑑（🗺️ 地塊/異界 ＆ 📐 公式/優先級）說明！'
      ]
    },
    {
      version: 'v13.1.1',
      date: '2026-12-11',
      title: 'v13.1.1 全系統圖鑑・大廳規則・初始地圖樞紐門與防誤觸射線 100% 同步校準！',
      items: [
        '📖 全面同步【📖 圖鑑（🗺️ 地塊/異界 ＆ 📐 公式/優先級）】與【大廳五大系統規則】：更新聚富第・本島（4 殿堂＋3 回冷卻領 +800 茶水費）、萬界浮空樞紐（32/40格 4 座門、60格 5 座門直通六大特區島）、線上黑市 6 折直購、工坊拉桿機率與聖光保險庫減半、福神每 2 回送卡、打工 15% 撿道具與凱旋門 +600 疊加！',
        '🎯 強化 3D 選格射線判定（validHit 過濾）與初始建圖樞紐門配置，並清理狀態鎖重置！'
      ]
    },
    {
      version: 'v13.1.0',
      date: '2026-12-11',
      title: 'v13.1 【🌐 萬界浮空樞紐門】徹底解放主島買地視野 ＋ 補齊新兩島／超頻 EX／法院傳票全部 10 項連動！',
      items: [
        '🌐 實裝方案 1【萬界浮空樞紐門】，終結主圈滿地傳送門：32／40 格地圖主圈從 11–13 座門大幅精簡為僅 4 座（👼 天堂×1 ＋ 😈 地獄×1 ＋ 🌐 萬界樞紐×2），60 格從 18 座精簡為僅 5 座（👼1＋😈1＋🌐3），外加原本角位【🏯 聚富第本島】0 額外佔格！主圈 85%–90% 土地全面還給純粹買地蓋房，踩中萬界樞紐時彈出【✈️ 浮空航站登機面板】，自由任選飛往賭場／銀行／神廟／競技場／道具工坊／蛋黃 VIP！',
        '⚡ 補齊全 34 種非神話道具【⚡超頻 EX】真實強化效果（零空炮彈！）：每張卡於工坊超頻台皆明確標示具體 EX 強化數值（例：歐兜賣 18 格、遙控骰 10 格、免費違建連升 2 級、強制徵收 3 折、理髮／鐵拳雙級拆房、國王立法 5 回等）！',
        '🔗 完整補齊聚富第本島、道具工坊與法院傳票全 10 項增減益連動：① 凍結狀態正式封鎖黑市拍賣／免費升房／買蛋黃房，地王狂潮跳過查封地；② 財閥收割與霸道併購尊重對手茶哩盾／垃圾桶護體；③ 豪賭金庫鑰匙補齊凱旋門 +600；④ 線上黑市拍賣改為無卡頓 6 折特權直購；⑤ 工坊拉桿完整接入賭神／凱旋門／衰神／聖光保險庫；⑥ 典當調整為 85%（含天帝折扣防套利、典當 EX 卡清理標記並補 +400）；⑦ 法院傳票尊重時空女神免坐牢並清楚播報！'
      ]
    },
    {
      version: 'v13.0.0',
      date: '2026-12-11',
      title: 'v13.0 【八島星環大擴張】：正北【🏯 聚富第・本島】＋ 正南【⚒️ 萬界道具工坊】＋ 第 40 張傳說道具【⚖️ 法院傳票】！',
      items: [
        '🏯 新增正北方 3D 浮空島【聚富第・本島（豪門財閥總部）】：直接綁定主圈聚富第格（不額外搶可買地！），踩中即飛上北方本島，支援「自主面板挑選 ／ 關閉面板點擊 3D 殿堂」——4 座重磅高收益殿堂：🎡 豪門開箱（穩健轉盤 vs 擲骰 80% 豪賭保底 +3,000）、🔨 全球黑市 5 折拍賣（蛋黃房／無主傳奇地附贈 Lv.1 屋）、👑 財閥霸道併購（原價 1× 免建築費強買 或 全場收割 8%＋每棟房 +400）、💎 黃金奇蹟重鑄（免費升 1 級＋3 回雙租聖光罩 或 1,500 復活／二選一蛋黃房）！',
        '⚒️ 新增正南方 3D 浮空島【萬界道具工坊】：主圈動態傳送門進場（支援面板或點 3D 工作台）——4 座高爽感實驗室：🔥 神話鍛造熔爐（2 合 1 必出傳說/神話 3 選 1，且可把💩臭烘烘的翔煉金銷毀白賺史詩+卡與 +1,000）、⚡ 道具超頻魔改台（800 翊幣將背包卡升級為 EX 雙倍威力版）、🎰 瘋狂工匠拉桿（免費拉 1 次最高直抽神話試作品與全能急救包，可花 1,000 加碼第 2 次）、♻️ 100% 全額高價典當 或 1,200 雙生複製（本回主動道具上限 +1）！',
        '⚖️ 新增第 40 種道具【法院傳票（👑 傳說・基準價 3,000）】：指定任 1 位對手發動（茶哩盾／垃圾桶護體可擋；支援單機／AI／Firebase 線上即時同步回應），對方須二選一：① 庭外和解：立刻支付「當前現金 15%（移除 1,800 門檻、完全無金額上限；超頻 EX 為 25%）」直進你口袋；② 硬扛拒繳：關小黑屋 2 回（交保加倍至 1,000）＋最高價主圈地查封 2 回（超頻 3 回），你另領 +1,000 勝訴補償（被告免死金牌可撤銷）！'
      ]
    },
    {
      version: 'v12.9.1',
      date: '2026-12-11',
      title: 'v12.9.1 全系統公式・機率・連動深度徹查大修復（修正 12 項機率偏差、加成漏接與狀態鎖漏洞）！',
      items: [
        '🎰 全面校準賭場與賭博／幣圈【👑 皇家水晶凱旋門（+10% 勝率／+600）】連動：① 修復拉霸機安慰獎退半區間與事件 #37 幸運輪盤中段區間被凱旋門擠壓縮水的數學 Bug；② 補齊賭場 VIP 大獎台、輪盤幸運 0、骰寶豹子、21 點起手與事件 #12／#35／#36／#42／#43 全部漏接的凱旋門 +10% 勝率，並修正賭場播報 +500→+600！',
        '📊 修復幣圈合約與 Bingo 兩項重大機率／顯示錯誤：① 修復事件 #36／#42 帶【🌧️ 衰神 -10%】時結算介面竟誤印「🎰 賭神 +15%」的反轉 Bug，改為精準顯示賭神／衰神／凱旋門分項；② 修復事件 #12【Bingo 答對了】原 2–12 均勻亂數導致猜雙數多出 9% 偏差與衰神點數矛盾，改為嚴格 50/50 奇偶並補齊全場播報！',
        '🔗 修復 4 項跨系統連動與狀態鎖漏洞：① 神話卡【💳 財富轉移黑卡】改為實際選定替死鬼後才扣卡，杜絕 20 秒選目標超時「白吃神話卡又得自己付全額過路費」；② startTurn() 補齊重置銀行／競技場／商店／傳送 4 組場域鎖防回合倒數卡死；③ 遠古神廟 1 點【紀元神龕】移出稀有魯班神、對齊史詩以上好神池，並為 5 點【眾神大洗牌】補上當回合防提前扣回保護；④ 同步校正圖鑑雷公 65%/40%、移除舊版路過補給站與重複天氣列！'
      ]
    },
    {
      version: 'v12.9.0',
      date: '2026-12-11',
      title: 'v12.9 手機視角全面革新：🕹️ 虛擬輪盤平移搖桿 ＋ 🃏 個人面板卡片式自由抽拉 ＋ 🎚️ 鏡頭靈敏度參數 ＋ 雙指防抖分流！',
      items: [
        '🕹️ 新增【視角平移虛擬輪盤搖桿】（手機端預設開啟，可於 ⚙️ 設定面板隨時開關或切換左／右手位置！）：嚴格對應地面 X/Z 軸平移，內圈微推精準慢移、推到底高速巡航，鬆手平順慣性停下，並於彈出決策視窗時自動淡出不擋操作！',
        '🃏 新增【個人面板卡片式自由抽拉（Bottom Sheet）】：點擊頂部把手或直接上下拖拉即可流暢收合／展開個人面板；收合後化為極簡條（保留頭像、💰 翊幣、🎒 道具數量與一鍵 🎲 擲骰），省下約 60% 底部遮擋空間，上方通知欄同步下沉且維持一鍵點開詳細戰報（設定中亦可啟用「對手回合自動收合」）！',
        '🎚️ 設定面板新增即時【視角平移／搖桿靈敏度（0.4×–2.2×）】與【旋轉／縮放靈敏度（0.5×–2.0×）】滑桿（自動存檔），同步優化雙指觸控防抖分流（縮放與平移不再互搶）並放寬六島平移邊界！'
      ]
    },
    {
      version: 'v12.8.1',
      date: '2026-12-11',
      title: 'v12.8.1 圖鑑新增專屬【📦 掉落物】分類分頁：完整收錄全 5 種地塊 3D 實體掉落物與陷阱作用！',
      items: [
        '📦 於【📖 圖鑑】新增第 6 個專屬分類分頁【📦 掉落物 (5)】，與既有 5 分頁形成整齊的 3×2 六宮格分頁列（PC 與手機皆完美對齊）！',
        '📝 完整收錄所有會出現在棋盤地塊上的 3D 實體物——【🍞 被捶爆的麵包】、【💩 臭烘烘的翔（黃金翔）】、【🍌 滑溜香蕉皮】、【🚧 三角錐路障】與【💣 實體地雷】，逐一詳列「3D 外觀、生成來源、觸發時機、具體作用、免疫／規避條件」與沿途判定順序，並支援搜尋過濾！'
      ]
    },
    {
      version: 'v12.8.0',
      date: '2026-12-11',
      title: 'v12.8 【🎰 皇家賭場】＆【🏦 皇家中央銀行】全面移除擲骰隨機選台：改為「自主面板選擇 ／ 關閉面板直接點擊 3D 島上地塊」！',
      items: [
        '🎰🏦 移除賭場與銀行進場後的單骰隨機決定地塊：進場後鏡頭自動平滑框住西北賭場／西南銀行浮空島，立即彈出 6 格自主選擇面板（即時顯示各櫃台可辦理狀態、餘額與倍率），玩家可直接在面板中挑選想去的賭台／金融櫃台！',
        '🗺️ 完整支援「關閉面板・直接點擊 3D 地塊」：點擊彈窗右上角 ✕ 或「🗺️ 關閉面板・直接點擊 3D 地塊」鈕，島上 6 格立即亮起 3D 發光選格光環與懸浮指標（修復外島光環高度並擴大光環／指標點擊熱區），直接點擊 3D 地塊即可飛往結算，隨時可透過頂部浮動條重開清單或離開返回原格！',
        '🤖 升級 AI 銀行與賭場自主選台智慧、優先投保未受聖光罩保護的高價地產，並同步校正大廳規則、入口彈窗與圖鑑所有敘述！'
      ]
    },
    {
      version: 'v12.7.0',
      date: '2026-12-11',
      title: 'v12.7 全回合結算時間軸重構 ＋ 慢速清晰效果簡述播報 ＋ 點擊道具欄上方通知欄直開「詳細戰報」！',
      items: [
        '📋 全面重構【當回合完整事件與結算總覽】：將結算確認移至鴻運轉盤、央行定存／貸款到期、蛋黃房分紅、神明回合末效果與破產掃描全部跑完之後統一彙整（不再漏掉回合後半段觸發！），附上步驟編號（#1 #2 #3…）、誰對誰、📌 效果簡述、本回合淨收支與最新生效狀態，並將 AI 回合與大回合全服事件一併收錄進歷史回合紀錄！',
        '🐢 放慢播報節奏並全面加上【📌 效果簡述】：建立全 39 道具／13 神明／9 大核心增減益簡述字典（EFFECT_BRIEFS），延長全場播報停留（3.8s／觀戰與 AI 4.4s）與抽卡／道具／事件動畫（1.75s–1.85s），任何道具目標、命運事件、神明附身與增減益皆附帶一句話效果簡述，不再一閃而過看不懂！',
        '📜 升級【道具欄上方通知欄】為可點擊入口：即時同步最新行動快訊與「📜 詳情 ▸」徽章，對局中隨時點擊（含彈窗決策期間亦不衝突！）即可直接開啟獨立【📜 詳細戰報與回合結算中心】，自由切換「📋 本回合與近期結算（按回合分組）」與「📜 完整戰報紀錄（附全部／重要／道具神明／收支篩選）」！'
      ]
    },
    {
      version: 'v12.6.2',
      date: '2026-12-11',
      title: 'v12.6.2 全系統鏡頭・防閃現・彈窗優先級・神明與蛋黃房增減益深度校準（修復 10 項底層細部漏洞）！',
      items: [
        '🎬 徹底消除最後一處棋子瞬移與運鏡細部瑕疵：①【🍲 三媽臭臭鍋】震退對手 3 格改走平滑 3D 傳送（teleportPlayerSmooth），全遊戲所有位移皆為流暢動畫零閃現；② 補齊教務處傳送完成 obj.visible = true 防隱形；③ 競技場返程（animateArenaReturn）清除殘留 camGoals 確保鏡頭平順不拉扯！',
        '🪟 鎖定線上遠端彈窗嚴格優先順序：① ⚔️ 競技場即時押注／出招 ＞ ② 🗳️ 幣圈多空投票 ＞ ③ 🤝 協商交易提案 ＞ ④ 📢 全場結算播報，高優先級互動進行中絕不被交易或結算彈窗蓋掉！',
        '✨ 修復 5 項神明／蛋黃房／增減益實作偏差：① 補回【🚀 星際總部雙子塔】漏發的每回合 +350 翊幣星際航線津貼；②【🎰 皇家水晶凱旋門】於全部 7 個賭博／幣圈事件統一升級為 +600 翊幣並補齊 +10% 勝率；③ 剛附身的神明（justAttached）與剛啟用的租金翻倍券（justRentDoubled）不再於取得當回合末被提前扣 1 回合；④ 天堂／地獄 4 種領域增減益改走獨立防扣標記，AI 對半眼鏡對齊為 3 回合！'
      ]
    },
    {
      version: 'v12.6.1',
      date: '2026-12-11',
      title: 'v12.6.1 全面連動衝突排查與 9 項細部修復：手腕挫傷不再殘留禁道具、防守方傷勢精準 2 回合、競技場平滑飛返動畫與還價修正！',
      items: [
        '🩹 修復 2 項角鬥傷勢核心衝突：① 競技場【🖐️ 手腕挫傷】改由獨立 wristSprainTurns 同時封鎖真人與 AI 的道具與打工（不再重複寫入 banItemTurns），狀態欄不再同時出現「挫傷＋禁道具」兩顆重複標籤，且被天使聖域／茶哩盾／競技勝出治癒時 100% 乾淨解除；② 修正被決鬥者落敗時誤觸 markFreshBuff 導致 2 回合傷勢實際多拖 1 回合的 Bug！',
        '🌀 修復競技場決鬥結束返程瞬移問題：新增 Board3D.animateArenaReturn() 與線上 arena_return 同步，雙方棋子真正從競技場中央沙坑升空淡化平滑飛返原主圈格，並將競技場站位玩家排除於原格擁擠站位計算外！',
        '🌐 修復線上競技場遠端等待彈窗自動關閉鎖（arenaRemoteModalOpen），防止押注超時或對決結束時殘留等待視窗；補齊底部打工／擲骰鈕的「🖐️ 挫傷禁工」、「🏢 加班休息」明確提示，並修正線上交易【💬 加價 20% 還價】文案方向與防無限循環還價，同步補齊圖鑑 4 大公式卡片！'
      ]
    },
    {
      version: 'v12.6.0',
      date: '2026-12-11',
      title: 'v12.6 【⚔️ 羅馬決鬥競技場】全面重製：島中央面對面 3D 交鋒 ＋ 場外觀眾先押注（上限 4,000・賠率 50%）＋ 真實受傷系統！',
      items: [
        '⚔️ 徹底重製競技場演出與嚴格流程順序：① 發起者先傳送至東南競技場島中央建築西側 → 擲單骰決定 6 種角鬥模式並鎖定對手；② 被決鬥者同步傳送至發起者正對面（東側）面對面對峙；③ 優先對所有場外觀眾彈出【💰 競技場勝負押注面板】（押注上限 4,000 翊幣、賠率 50%：贏領回 1.5× 淨賺 +50%、輸退回 0.5× 僅損 -50%、或選僅觀戰），嚴格等全體觀眾表態完成後；④ 才輪到真正決鬥雙方秘密出招（⚔️猛力重擊／🛡️舉盾格擋／⚡破防突刺 或 ✊✌️🖐️猜拳）並播放 3D 中央沙坑衝撞交鋒動畫！',
        '🩹 全新【角鬥傷勢與治癒閉環】（競技場內絕不輸錢不輸地契！）：敗者承受真實物理傷勢——🤕 腿部骨折（2回限單骰且步數 -2）、💫 腦震盪暈厥（跳過下 1 回＋震碎非永久護盾）、🩹 內傷虛弱（2回收租 ×0.5、付租 +30%）、🖐️ 手腕挫傷（2回禁主動道具與打工）或 🏚️ 建築震損 1 級；勝者立即治癒全傷並獲角鬥榮耀護盾，踩進【👼 天使聖域】或開【🛡️ 茶哩王盾牌】亦可當場治癒全傷！',
        '🛠️ 順手完善 3 項體驗細節：① 換人鏡頭回正（recenterOnPlayer）保留玩家自訂縮放距離不強制拉近；② 線上交易彈窗新增【💬 加價 20% 還價】一鍵協商；③ 強化線上房主背景超時（25 秒無心跳）自動移交房主權！'
      ]
    },
    {
      version: 'v12.5.3',
      date: '2026-12-11',
      title: 'v12.5.3 手機端字卡、按鈕列與瀏海安全區（Safe-Area）擁擠排版全面優化！',
      items: [
        '📱 修復 iPhone 動態島／狀態列遮擋大廳頂部：為 .screen-overlay 補上 env(safe-area-inset-top) 頂部安全留白，版本徽章與遊戲主標題不再被手機時間與瀏海蓋住！',
        '🎛️ 告別手機豎屏按鈕折行擠壓：將「遊玩裝置介面（手機豎屏／手機橫屏／PC 電腦）」、「參賽玩家操作列（頭像庫／+ 真人／+ AI）」與「一鍵玩法（2×2 網格）」改為自適應多層舒展排版，所有按鈕皆維持單行清晰、不折字！',
        '🃏 優化手機端彈窗、圖鑑卡片與地契卡內距：窄螢幕下圖鑑自動切為寬敞單欄字卡，並放大狀態標籤與彈窗按鈕觸控間距！'
      ]
    },
    {
      version: 'v12.5.2',
      date: '2026-12-11',
      title: 'v12.5.2 全面語法・動畫・字卡精細打磨：3D 地塊長字卡防溢出、頭頂狀態字卡貼圖防洩漏、抽卡字卡自適應與連發骰子世代鎖！',
      items: [
        '🪧 3D 地塊與抽卡字卡優化：makeTileTexture() 補齊名稱與價格膠囊的 maxWidth 水平防溢出保護（長名稱如遠古神廟／中央銀行／決鬥競技場再也不超出白框），並將抽卡字卡（.draw-card-3d）改為彈性高度與自動斷行，完整容納 18 字長事件卡名！',
        '🧠 3D 頭頂狀態字卡效能強化：syncPlayers() 頭頂紅色狀態字卡新增文字快取比對與舊 CanvasTexture 自動釋放，大幅降低手機端長時間對局記憶體佔用！',
        '🎲 動畫細節打磨：3D 物理彈跳骰子新增世代編號鎖（diceRollGen），防止連發或時間暫停快速連擲時舊計時器誤隱形新骰子；同步對齊教務處落地高度與小黑屋提示文案！'
      ]
    },
    {
      version: 'v12.5.1',
      date: '2026-12-11',
      title: 'v12.5.1 緊急修復圖鑑【🗺️ 地塊/異界】分頁點擊無反應（Can\'t find variable: sampleMap）！',
      items: [
        '📖 修復開啟【📖 圖鑑 → 🗺️ 地塊/異界】分頁時因變數名稱誤寫（mapRef 與 sampleMap 不一致）導致拋出 Can\'t find variable: sampleMap 無法展開的問題，大廳與對局中皆可順暢瀏覽全部特殊地塊與六大浮空外島詳情！'
      ]
    },
    {
      version: 'v12.5.0',
      date: '2026-12-11',
      title: 'v12.5 觀戰直播步進慢放＋完整結算不漏看 ＋ 主動道具上限改為 2 張 ＋ 雞肋道具／事件／蛋黃房／雷公全面強化！',
      items: [
        '📺 徹底改善線上【觀戰玩家畫面閃太快】體驗：① 移除觀戰隊列 2 筆就強行 0.75x 加速的機制，改為每步遠端動作（擲骰／移動／抽卡／傳送／進場）皆自動鏡頭跟隨並留出 650ms 清晰閱讀停頓；② 播報佇列容量擴充至 10 筆且單條延長至 3.6 秒；③ 修復 showRemoteTurnRecapIfNeeded() 在有彈窗時直接吞掉上家結算卡的 Bug，改為等動畫與決策結束後完整彈出「📢 全場播報：本回合詳細行動與觸發總覽」！',
        '🎒 主動道具上限調整為【每回合限用 2 張】：重構 _activeItemUsedCount 計數器，每回合最多可主動發動 2 張策略道具（被動防禦卡不受此限），時間暫停額外回合同步重置次數！',
        '🔥 全面強化偏雞肋的增益／道具／事件／神明／蛋黃房：①【🍌 滑溜香蕉皮】升級為前方 1–8 格點擊棋盤精準放置（同路障／地雷）；②【👓 對半的眼鏡】延長至 3 回合半租；③【⚡ 戰神雷公】移除每回合 200 香油錢並提升拆房機率至 65%（蛋黃房 40%）；④【🎰 凱旋門】升至每回 +450＋賭博勝率 +10%＋贏 +600、【🚀 雙子塔】新增每回 +350 津貼、【🛡️ 聖光保險庫】升至每回 +450＋負面事件罰款減半；⑤ 事件 #22 補發 +500、#25 光腿補發 +300、#27 垃圾桶護體延長至 2 回合！',
        '🧹 清除最後殘留同色系與舊版敘述：重製神話事件 #38【☢️ 小男孩】為指定任 1 位對手轟炸其最多 3 塊最高級地產（或 2 棟蛋黃房），並修正天使聖諭蛋黃房永久持有文案！'
      ]
    },
    {
      version: 'v12.4.0',
      date: '2026-12-11',
      title: 'v12.4 大富翁買地本質大平衡：遏止道具海與遙控刷聚富第 ＋ 擴充可買地與多組特殊傳送門 ＋ 100% 先跑異界再回原地買地！',
      items: [
        '⚖️ 徹底遏止「誰道具多誰就贏」與「無限遙控骰子刷聚富第」：① 每回合限用 1 張主動道具（被動防禦卡不受限）；② 聚富第新增「3 回合個人領獎冷卻」（冷卻中改領 +500 翊幣，且移除聚富第白送道具）；③【🎲 遙控骰子】升階至紫色史詩（1,900 翊幣）、商店每次限購 1 件；④ 全面下調免費送道具頻率（鴻運轉盤道具率 50%→20%、打工 30%→15%、福神改每 2 回送 1 張、研發中心蛋黃房改每 3 回送 1 張＋每回領 250 津貼）！',
        '🏘️ 大幅增加可買土地與特殊傳送門密度：32 格新增 2 塊主圈地產（20 塊可買地）、40 格新增 1 塊（26 塊可買地）；全地圖全面開啟六座浮空外島入口，40 格增至 12 座、60 格增至 16 座特殊傳送門！',
        '🌀 重構單一旗標傳送門流程（_portalDoneThisTurn）：踩到任何特殊傳送門（天堂／地獄／賭場／神廟／銀行／競技場／蛋黃VIP），100% 嚴格「先觸發傳送門完成異界事件 → 返回原主圈格 → 接續原地買空地／蓋房／收租」，絕不漏觸發、也絕不吃掉買地機會！',
        '📝 全面清除同色系與舊版殘留：重製事件 #4【南工街大團購】（改依南工街持有數分潤，無需集齊同色）、更新所有地塊／蛋黃房／事件／道具與圖鑑公式至 v12.4.0 最新標準！'
      ]
    },
    {
      version: 'v12.3.0',
      date: '2026-12-10',
      title: 'v12.3 修復線上場地入口不同步與單骰重觸 Bug ＋ 移除難觸發的同色系地塊限制與加成 ＋ 強制加班改進【🏢 公司休息 1 回合】！',
      items: [
        '🌀 徹底修復【進入場地／傳送門】殘留 3 項 Bug：① rebuildAll3DState() 正式補齊同步 Board3D.syncPortalBeacons(state.tiles)（附快取零耗能），根治多人連線每 4 回合入口移位後非房主端 3D 門框還停在舊位、踩門無效的錯位 Bug；② 遠古神廟／中央銀行／決鬥競技場／賭場進場單骰補齊 clearModalTimer() 與防重複點擊鎖，杜絕倒數結束重觸雙飛或卡死；③ 補齊 finishGame() 狀態鎖重置與初始入口座標防重疊！',
        '🏠 移除難達成的「同色系街區」限制與倍率加成：單塊主圈地產即可一路免費／付費升到 Lv.3 傳奇奇觀（含一般蓋房、免費違建包、天界奇蹟神殿與 AI），並移除過路費同色壟斷 ×1.5 加成（收租公式精簡為 10 層清晰連乘），讓每塊地都能靠實力單兵起飛！',
        '🏢 重製【🚨 強制加班】為進公司休息 1 回合：踩中強制加班不再送進小黑屋關 2 回合，改為飛進 3D【🏢 血汗公司大樓】加班休息 1 回合（下回合跳過行動、不扣保釋金；⏳時空女神／🛡️免死金牌可擋），完整同步狀態面板、詳解彈窗與線上動畫！'
      ]
    },
    {
      version: 'v12.2.1',
      date: '2026-12-10',
      title: 'v12.2.1 重大修復 5 項核心道具與事件 Bug（道具消失／遙控骰亂飛／炸彈炸自己／茶哩王盾牌補全／嚕一發 3 轉輪拉霸畫面）！',
      items: [
        '🚨 徹底修復「道具莫名消失」與「遙控骰子跑到別人身上」重大結構 Bug：重構 js/items.js 分支，將遙控骰子與全部 20 種非隨機攻擊道具移出隨機攻擊區塊，並將 consume() 改為嚴格單次精準索引移除（不再重複扣除下一格道具、不再對自己道具亂鎖定對手、點擊被動神話卡也不會誤刪，且主動點擊逆轉時光沙漏可正常讀檔復活）！',
        '💣 修復「炸彈（實體地雷）與香蕉皮會炸／滑倒自己」：地雷與香蕉皮現在皆記錄施放者 ownerId，自己經過時自動安全跨過絕不自爆！',
        '🛡️ 徹底補全【茶哩王盾牌】全系統防禦：除了過路費全免與基礎道具攻擊外，現已全面補齊擋下「封店貼條、強制徵收令、三媽臭臭鍋衝擊波、敵方路障／地雷／香蕉皮、地獄惡魔劫富與混亂換位」並補齊雲端狀態還原！',
        '🎰 新增事件 #21【嚕一發？】專屬 3 轉輪霓虹拉霸機動畫視窗：三轉輪依序急停揭曉 7️⃣7️⃣7️⃣ 大吉（+2,800＋賭博加成）／🎁🎁🎁 中吉（2 道具＋600）／💣💨💣 小凶（-500 進聚富第）並全場播報！'
      ]
    },
    {
      version: 'v12.2.0',
      date: '2026-12-10',
      title: 'v12.2 【🎰 皇家不夜城賭場】全面改為自由下注金額（拉桿＋數字自填＋快捷籌碼／ALL-IN）！',
      items: [
        '🎰 皇家賭場全 6 座 3D 賭台全面解放固定籌碼限制：1–5 點賭台（拉霸機、21點、紅黑輪盤、皇冠骰寶、龍虎鬥）支援【100 翊幣 ～ 全額現有翊幣 ALL-IN】自由下注；6 點【💎 VIP 黃金大獎台】支援【1,000 翊幣 ～ ALL-IN】自由下注並依押注等比例放大頭獎（×3）與聚富第保底分紅！',
        '🎚️ 新增雙向同步下注面板：內建滑動拉桿、精準數字輸入框與【最小 / 25% / 50% / 75% / 🔥 ALL-IN】一鍵快捷籌碼，開局動畫期間自動鎖定防誤觸，並支援 AI 依現有資金動態理性下注！',
        '📝 同步更新賭場單骰 3D 物理彈跳演出、破產返程防呆、大廳規則與圖鑑【📐 公式/優先級】說明！'
      ]
    },
    {
      version: 'v12.1.1',
      date: '2026-12-10',
      title: 'v12.1.1 全系統終極體檢修復：補回 3D 動畫同步鎖與開局飛躍匯出 ＋ 中文街區標頭 ＋ 保險護罩防提前扣回 ＋ 圖鑑第 8 專章！',
      items: [
        '🎬 修復重大遺漏：js/board3d.js 正式補匯出 waitForAnimations() 與 playIntroFlyover()！先前兩者未列入匯出清單導致開局高空運鏡略過、以及循序演出／回合結束未真正等待 3D 動畫播完，修復後多段動畫與結算銜接 100% 絲滑不重疊！',
        '🏷️ 補齊 GAME_DATA.GROUP_NAMES 中文街區名稱映射：3D 棋盤上所有主圈地產頂部色帶全面顯示清晰中文街區名（如「🏮 南工街商圈」、「💙 頂級地王區」），告別原本的英文代號！',
        '🛡️ 修復 4 項邊界狀態與連動：① 銀行地產保險（4回）與天界奇蹟（3回）的聖光保護罩新增 justShielded 當回合防提前扣減；② 破產時徹底清空銀行貸款／定存／債券與神明 epochTriggeredRound 殘留；③ 央行法拍撿漏補上 🧊 資產凍結禁買檢查；④ 競技場／銀行返程補上破產防呆與雲端 normalizeState 完整還原！',
        '📐 圖鑑與大廳規則 100% 對齊：圖鑑【📐 公式/優先級】新增第 8 專章完整列出【🏦 皇家中央銀行】與【⚔️ 羅馬決鬥競技場】公式與優先序，並同步校正四大入口彈窗文案、遠古神廟 4–5 回合神明敘述與大廳規則！'
      ]
    },
    {
      version: 'v12.1.0',
      date: '2026-12-10',
      title: 'v12.1 特殊入口獨立不混買地 ＋ 雲端共享頭像庫權限修復 ＋ 命運卡零漏報 ＋ 狀態欄全簡寫長按詳解 ＋ 全場詳細播報與真人確認！',
      items: [
        '🌀 徹底分離【特殊區域入口】與普通土地買賣：動態入口優先生成於無主空地，且掛載期間該格專屬作為「特殊入口格」——踩中只觸發對應入口邏輯（含蛋黃 VIP 資金不足明確提示），結束或放棄後直接收尾絕不混觸買地／蓋房／收租！',
        '☁️ 修復【線上共享頭像庫】無法共用問題：更新 database.rules.json 正式開放已登入玩家讀寫 avatarLibrary，並強化 js/network.js 自動連線初始化與雲端寫入狀態提示（請記得將新 database.rules.json 發布至 Firebase Console 規則）！',
        '🎴 徹底修復命運事件卡被吃掉與漏播：補齊全部 44 張事件卡詳細結果播報、修復事件 #2 漏 await 與幣圈資金不足靜默跳過，並將雲端播報升級為佇列（broadcastFeed）＋全場共享回合結算確認視窗（附「✅ 確認閱讀」按鈕），每個人都能清楚看懂全場發生了什麼！',
        '📊 升級【📊 狀態面板】全效果簡寫 ＋ 長按／點 🔍 獨立詳解彈窗：完整收錄神明（含單雙態）、所有蛋黃房、領域稱號、央行定存／貸款／債券與全 38 種增減益；長按任一玩家列（或點 🔍）開啟獨立詳解彈窗，絕不蓋掉進行中的遊戲決策視窗！'
      ]
    },
    {
      version: 'v12.0.0',
      date: '2026-12-10',
      title: 'v12.0 六島對稱星環大改版：西南【🏦 皇家中央銀行（6格）】＋ 東南【⚔️ 羅馬決鬥競技場（6格）】正式竣工！',
      items: [
        '🏦 新增西南浮空 3D 場域【皇家中央銀行・金融特區（6 格同賭場規模）】：內建羅馬柱金庫大廳、旋轉黃金幣塔與 6 座金融櫃台模型——1點信用融資貸款(+3,000/3回還3,600)、2點 135% 高利定存、3點皇家地產保險(4回聖光罩)、4點法拍 7 折撿漏、5點黃金債券(分潤全場過路費與稅金 10%)、6點央行降息(全場蓋房8折)／升息抽銀根！',
        '⚔️ 新增東南浮空 3D 場域【羅馬決鬥競技場（6 格同賭場規模）】：內建圓形競技場拱廊、雙劍交叉聖火台與 6 座決鬥擂台模型——1點宿命雙骰比大小、2點極速猜拳掠奪 12%、3點道具奪寶戰、4點地契豪賭對決、5點討伐首富賞金賽(瓜分 15%＋送小黑屋)、6點全場生存大混戰！',
        '🌀 六島動態入口智慧平衡：60 格大星環全開 6 座外島入口；32／40 格小圖每 4 大回合固定保留天堂／地獄並輪替開放 2 座六格特區島（新手模式維持隱藏），同步更新狀態面板、場上雷達、開發者一鍵傳送與圖鑑完整公式！'
      ]
    },
    {
      version: 'v11.9.1',
      date: '2026-12-10',
      title: 'v11.9.1 緊急修復「走完第 1 步卡死不動」＋ 3D 物理骰子被清場消失 ＋ 臭臭鍋衝擊波變數錯誤！',
      items: [
        '🚨 緊急修復「走完第 1 步就卡死不動」：補齊 js/board3d.js 遺漏宣告的 fxGroup 獨立特效圖層（先前走完第 1 步呼叫 spawnLandingDust() 拋出 ReferenceError: fxGroup is not defined 導致後續步數中斷），並於主渲染佇列補上錯誤保護！',
        '🎲 修復 3D 物理彈跳骰子在開局 buildBoard() 時被 clearBoardGroupSafely() 一併清掉的問題：將 3D 象牙金骰與遠古神廟霓虹藍神骰移至獨立 diceGroup 圖層，開局與重開局皆穩定現身彈跳！',
        '🍲 修復三媽臭臭鍋停下衝擊波誤用未定義變數 N（改為 mainN）與沙盒設定重複鍵值問題！'
      ]
    },
    {
      version: 'v11.9.0',
      date: '2026-12-10',
      title: 'v11.9 路線 B 全面升級：3D 物理彈跳骰子 ＋ 3D 飛行金幣弧線 ＋ 蓋房升起與拆房震碎 ＋ 換人鏡頭回正 ＋ 5 項邊界修復！',
      items: [
        '🎲 棋盤中央【3D 物理彈跳骰子】強勢回歸：擲骰時依單／雙／三骰在棋盤中央丟出 1–3 顆立體象牙金骰（遠古神廟專屬丟出【💠 霓虹藍發光神骰】！），真實重力彈跳滾動後精準停在對應點數面並爆出落地星塵，同時完整保留螢幕立體結果舞台！',
        '💸 升級【3D 飛行金幣弧線】（playCoinArc）：依金額動態縮放 3–8 枚發光金幣拋物線飛向收款方並爆出落點金光，全面串聯至過路費、聚富第領獎／抽水、修羅神全場掠奪、喆威鐵拳掠奪、信用卡盜刷、乾坤大挪移與貼條罰款！',
        '🏗️ 升級蓋房與拆房 3D 物理演出：蓋房採彈性冒煙升起（Lv.3 傳奇奇觀追加金色沖天光柱慶祝！）；拆房（含 Lv.1 震碎歸零）新增劇烈左右震動、碎石粒子飛散與煙塵氣浪！',
        '🎥 新增換人回合前【鏡頭平滑回正】（recenterOnPlayer）與逐格跳躍落地光圈：上一位玩家在外島結束回合時，輪到下一位前自動平滑將鏡頭拉回該玩家所在主圈與標準俯角！',
        '🐛 5 項邊界與同步修復：① AI 主動使用道具 100% 同步 v11.8.0 平衡（新增 AI 自選領先者揮出喆威鐵拳、違建包遵守同色 Lv.3、修正眼鏡／抽水機／盲盒／貼條數值）；② 雲端同步 normalizeState 補齊 trapImmuneTurns 與 _freshTurnBuffs；③ 道具商店滿包折抵明確顯示「♻️ 折抵可購」；④ 回合倒數鎖補齊商店與傳送動畫暫停；⑤ 圖鑑明確補充 Lv.3 失去同色街區時保留建築等級！'
      ]
    },
    {
      version: 'v11.8.0',
      date: '2026-12-10',
      title: 'v11.8 全道具商店品階大平衡：根絕低價套利、拉抬高價神卡回報、補齊違建包壟斷規則與 5 處圖鑑實作一致性！',
      items: [
        '⚖️ 斬斷套利與超標防禦：①【🕊️ 蛋黃鴿】自用改為 +450 翊幣＋1 回合路障/香蕉皮免疫（防 700 買賺 1,000 套利）；②【🎁 暴富盲盒】升為傳說（3,000）獎池改 1,000–4,500＋1 道具；③【🔨 免費違建包】升為傳說並嚴格遵守同色壟斷才解鎖 Lv.3；④【💰 雙倍發薪券】、【🛡️ 免死金牌】升為傳說，【🎫 免費通行證】升為史詩！',
        '🔥 拉抬高價傳說／神話回報：①【📜 強制徵收令】徵收費降為原價 6 折；②【🧲 聚富第抽水機】抽水提升至 45%（保底 1,800）；③【👊 喆威鐵拳】升級為自選目標並直接掠奪 1,200 翊幣（無房掠奪 1,800）；④【🌪️ 命運大洗牌】降為史詩（1,900）紅利升至 +1,000；⑤【🖕 兩根中指】無房可拆改反罰地主 1,200 進聚富第；⑥【🚪 任意門】發動附贈 +1,500 翊幣時空躍遷紅利！',
        '🔧 修正 5 處圖鑑與程式實作不一致：對半眼鏡（2回半租）、租金翻倍券（4回×2）、強制封店貼條（3回查封＋罰 600）、滑溜香蕉皮實際扣款（300→600 對齊顯示）與 iPhone6 文案錯字！'
      ]
    },
    {
      version: 'v11.7.0',
      date: '2026-12-10',
      title: 'v11.7 【🛍️ 道具商店】重製上線：取代免費補給站、精選 4 格貨架、75 折特惠、限量神話與滿包 30% 以舊換新！',
      items: [
        '🛍️ 原本的「道具補給站」全面改建為【🛍️ 道具商店】（同步升級 3D 商店店面模型與旋轉金幣招牌），並取消路過 35% 免費摸道具，讓道具成為真正的策略消費資源並回收中後期過剩翊幣！',
        '🛒 完整商店規則與 2×2 互動視窗：停靠進店隨機上架 4 格不重複精選貨架（含 75 折特惠位與 5% 限量神話位；賭神升至 10%、新手模式／衰神不刷神話），每次限購 1 件、可花 300 翊幣「🔄 換一批貨」1 次，消費 50% 匯入聚富第金庫！',
        '♻️ 滿 4 格背包【以舊換新】：背包已滿仍想買關鍵卡時，點擊下方任一非詛咒舊道具即可折抵該道具基準價 30% 直接換購，流程流暢不卡死！',
        '📐 全系統售價連動與圖鑑同步：支援 🧊凍結禁購、雙倍通膨(+30%)／全民免稅(9折)、☀️黃金天帝(7折)／🧧財神(85折)／🌧️衰神(+15%)，並完整寫入圖鑑【🗺️ 地塊/異界】與【📐 公式/優先級】！'
      ]
    },
    {
      version: 'v11.6.0',
      date: '2026-12-10',
      title: 'v11.6 終極打磨收尾版：4 大隱藏 Bug 根治 ＋ 衰神全覆蓋 ＋ 狀態面板 100% 透明 ＋ 柔和光暈演出 ＋ 經典大富翁深度平衡！',
      items: [
        '🐛 根治 4 項核心邏輯 Bug：① 新增當回合新獲得狀態保護（_freshTurnBuffs），徹底修復事件 #15 禁道具、#27 垃圾桶護體與所有 1–2 回合狀態在取得當回合末立刻被扣掉 1 回的 Bug；② 修正過路費防禦鏈函式宣告順序並徹底消除拒絕神話卡時的重複重入；③ 遠古神廟【眾神大洗牌】分發修羅神後即時觸發全場破產檢查；④ 大廳正式開放「🔨 8 秒土地拍賣」與「🏢 1.5 倍強制收購」開關！',
        '🎯 補齊 🌧️ 衰神 -10% 機率最後 7 處缺口（拉霸機、21點、輪盤、骰寶、VIP 大獎台等比例縮減、事件 #21 嚕一發、#35 莊家比大小、鴻運／聚富第轉盤），事件 #21 同步補上 🎰 賭神加成；📊 狀態面板補全剩餘 12 項狀態標籤，全遊戲 37 項增減益 100% 透明顯示！',
        '🎬 動畫演出全面柔化流暢化：全螢幕強光閃屏改為柔和四邊光暈（絕不遮蔽 3D 棋盤）、攻擊道具自動平滑移鏡至受害者、傳送落地補 350ms 閱讀緩衝、線上多人遠端佇列積壓 ≥3 筆時自動 0.75x 追趕！',
        '🏛️ 經典大富翁本質平衡升級：① 單塊地最高升至 Lv.2，集齊同色街區解鎖 Lv.3 傳奇奇觀（大幅強化交易與競標價值）；② 依地圖大小動態配薪（32格 1,800/2,600｜40格 2,200/3,200｜60格 2,600/3,800）抑制通膨；③ AI 優先集火總資產領先者；④ 圖鑑【📐 公式/優先級】7 大專章同步 100% 校準！'
      ]
    },
    {
      version: 'v11.5.0',
      date: '2026-12-10',
      title: 'v11.5 新手精簡模式 ＋ 大廳第一屏減負與智慧回合建議 ＋ Three.js 多重 CDN 備援 ＋ PWA 圖示與 Firebase 安全規則！',
      items: [
        '🌱 新增【新手精簡模式】：一鍵開啟後自動關閉世界線突變、紀元雙神、皇家賭場與遠古神廟等高複雜度系統，並預設 15 回合標準節奏，新朋友第一局也能輕鬆上手！',
        '🎯 大廳第一屏減負與智慧回合建議：將進階細項與五大規則分頁改為可折疊收納，並依參賽人數自動計算建議回合數（2–3人建議25回、4–5人建議20回、6–7人建議15回、8–10人建議12回），一鍵即可套用！',
        '🌐 新增 Three.js r128 三重 CDN 自動備援（cdnjs → jsDelivr → unpkg）與離線提示視窗，避免單一 CDN 波動導致畫面無法開啟！',
        '📱 修復 index.html 版本號顯示、優化 manifest.json 桌面簡稱（翊幣大富翁）與 SVG 向量圖示，並隨包附上 Firebase Realtime Database 安全規則檔（database.rules.json）！'
      ]
    },
    {
      version: 'v11.4.0',
      date: '2026-12-10',
      title: 'v11.4 全場循序演出引擎（Sequencer）：先移鏡目標 → 逐一播報與動畫 → 多目標逐位結算 → 再接下一事件！',
      items: [
        '🎬 新增全場循序演出佇列（runSequentialSteps / focusTargetSmooth）：多目標事件與效果（如 #3 迷因爆紅、#4 南工街團購、#6 均富卡、#7 房市泡沫、#13 翊起來嗨、#15 雅玲威壓、#19 愚人節、#33 豪宅稅與神廟修羅掠奪）皆先平滑移鏡至目標玩家／地塊，再逐一顯示播報、播放特效並等待完成，絕不並行亂閃！',
        '⏱️ 放慢整體事件與播報演出節奏：回合結算播報閱讀時間延長（AI 約 3.4 秒、真人約 2.2 秒），多目標之間自動留出清晰停頓，讓全場清楚看懂每一步發生了什麼！',
        '📐 同步更新圖鑑【📐 公式/優先級】第 6 張卡，完整標註全場循序演出與 3D 傳送規則！'
      ]
    },
    {
      version: 'v11.3.0',
      date: '2026-12-10',
      title: 'v11.3 衰神重製（不扣錢改降正向機率 -10%）＋ 全神明附身延長至 4–6 回 ＋ 遊戲回合數支援自由自訂義！',
      items: [
        '🌧️ 重製【衰神】與【窮神】徹底區隔：衰神不再扣錢（保留買地／蓋房 +15%），改為「所有正向事件、賭場、賭博／幣圈合約、神廟試煉／石棺、路過補給站與打工撿道具的觸發或中獎機率全面 -10%」；窮神則專職每回合結束流失 10% 當前翊幣（最低 400・無上限）！',
        '⏳ 全體神明附身回合數全面延長：神話神明（黃金天帝／時空女神）與戰神雷公／窮神／衰神延長至 4 回合；傳奇／史詩／魯班神延長至 5 回合；紀元【👹 修羅神】維持 6 回合、【🦆 鴨鴨之神】維持永久 ∞！',
        '🎯 新增【自訂回合數】功能：大廳「🏆 勝利條件」新增「自訂回合總資產制（5–200 回合自由輸入）」，支援單機與線上房主同步；同步修復舊版 isFinalLap() 判斷 winMode === "rounds" 導致終局判定失效的隱藏 Bug！',
        '📐 全面複檢全系統連動並更新圖鑑【📐 公式/優先級】7 大完整專章，將衰神 -10% 機率公式、新神明回合數與優先級完整對齊！'
      ]
    },
    {
      version: 'v11.2.0',
      date: '2026-12-10',
      title: 'v11.2 狀態面板大升級 ＋ 惡神改扣 10% ＋ 打工當回合骰子 -1 ＋ 根治傳送閃爍與免死金牌／通行證 Bug！',
      items: [
        '📊 【財富榜】升級為【📊 狀態面板】：維持顯示總資產與現有翊幣排名，並即時展開每位玩家身上的「神明狀態（含紀元單雙態）」、「持有蛋黃房」與「所有增減益／護盾／禁閉狀態」標籤！',
        '💀 扣錢惡神改為百分比重擊：【窮神】與【衰神】每回合結束改為扣除 10% 當前翊幣（最低保底 400／500 翊幣・無上限），解決中後期扣錢不痛不癢的問題！',
        '💼 打工策略與經濟平衡調整：主動打工收益微調為 1,200–1,600 翊幣（停地產 +400），但使用後「當回合骰子數 -1」（一般 2 骰變 1 骰；有三骰卡則 3 骰變 2 骰，保底 1 骰），讓打工成為缺錢救急與控步的雙重策略！',
        '🌀 徹底根治傳送動畫閃爍：修復 syncPlayers() 在動畫中途強制覆寫 obj.visible = true 造成棋子閃現的 Bug，並讓鏡頭追蹤於高空隱形滑行期間持續平滑跟隨流光靈球，不再跳格閃爍！',
        '🛡️ 修復【免死金牌／免費通行證】3 項 Bug：① 踩到實體地雷補齊免死金牌自選抵擋；② 過路費選擇「保留防禦卡」不再重跑整段 resolveLanding()；③ 英文補考答錯選擇保留免死金牌後，進小黑屋不再重複彈第二次詢問！'
      ]
    },
    {
      version: 'v11.1.2',
      date: '2026-12-10',
      title: 'v11.1.2 全系統連動終極複檢修復 ＋ 圖鑑【📐 公式/優先級】升級 7 大完整專章！',
      items: [
        '🔧 修復 3 項細微連動遺漏：① doRollDice() 連發／時間暫停時同步重置 _templeVisitedThisTurn，並將 mainN 補齊排除 temple；② 遠古神廟【⚖️ 眾神大洗牌】重新分發紀元神明後，立即依當下大回合單／雙數觸發紀元能力；③【🌀 移形換神陣】轉嫁修羅神導致對手負債時同步執行破產檢查，並對齊地塊文案！',
        '📐 圖鑑【📐 公式/優先級】升級為 7 大完整專章：補齊步數公式（含臭臭鍋×2、廁所+3、幽靈±1、鴨鴨雙數-2、天使翼+2、雙子塔+2、時空女神±2）、買地與打工禁令優先級、並新增專章完整列出兩大紀元神明單雙回合公式與神明優先級；同步更新神明分頁與開發者按鈕為「13 神明」！'
      ]
    },
    {
      version: 'v11.1.1',
      date: '2026-12-10',
      title: 'v11.1.1 修復事件 #13／#14 沙盒非同步結算與 3D 材質透明著色器更新（真正絲滑飛升淡化→流光過場→降落顯形）！',
      items: [
        '✅ 修復事件 #13【翊起來嗨】與 #14【翊逼翊逼鴨鴨】在開發者「真實實跑全 44 事件」中因未 await 非同步傳送 Promise 導致判定未呼叫 done() 的問題（全 44/44 事件 100% 通過）！',
        '🌀 徹底根治 3D 傳送仍像閃現的 3 大底層原因：① setPawnOpacity() 切換 transparent 時補上 m.needsUpdate = true 強制重編譯 Three.js 材質著色器，讓角色與頭像真正平滑淡出與漸顯；② 傳送過程新增高空流光靈球軌跡並平滑帶動鏡頭平移，移除 focusOnTile() 強制拉近跳格；③ 延長為 1.65 秒優雅中速度三階段演出（原地螺旋升空淡化 → 高空流光滑行 → 目標格螺旋降落顯形）！'
      ]
    },
    {
      version: 'v11.1.0',
      date: '2026-12-10',
      title: 'v11.1 全面重製中速度 3D 傳送動畫（飛上淡化 → 平滑運鏡 → 降下顯形，告別閃屏跳格）＋ 全系統連動細節校準！',
      items: [
        '🌀 全面重製 3D 傳送過場動畫（animatePlayerTeleport / animatePlayerSwap）：全遊戲 14 處傳送與位移（天堂／地獄進出、賭場、遠古神廟、彩虹門、交通傳送門、任意門、乾坤大挪移、磁鐵、咖哩大棒、時光沙漏、事件位移與線上多人同步）全面取消硬切瞬移與刺眼全螢幕閃光，改為【原地螺旋升空淡化 → 高空平移動態運鏡 → 目標格降下顯形落地】中速度三階段動畫！',
        '⛓️ 小黑屋與教務處進場動畫同步升級為「升空淡化 → 飛越降落顯形」柔和過場，畫面再也不會閃來閃去！',
        '🔧 全系統連動與圖鑑細節校準：①【🌈 彩虹任意傳送門】補齊排除遠古神廟外島格；② 事件 #41【🧧 請神符】正神選單排除紀元雙神（維持紀元神明僅限野生 1% 與遠古神廟取得）；③【🏏 咖哩大棒】向後擊飛跨越起點補記起點負債防刷薪；④ 圖鑑【📐 公式/優先級】同步校準 11 層收租連乘與 6 層付租連乘！'
      ]
    },
    {
      version: 'v11.0.1',
      date: '2026-12-10',
      title: 'v11.0.1 紀元神明【👹 修羅神】附身持續時間調整為 6 回合（單數反噬／雙數霸體各 3 輪）！',
      items: [
        '👹 調整紀元神明【修羅神】附身持續回合數：由原本 4 回合延長至 6 回合（完整體驗 3 次單數回合反噬與 3 次雙數回合霸體）！',
        '📝 同步更新圖鑑神明卡片、主頁規則說明、3D 角色頭頂回合標籤與開發者沙盒實測檢核！'
      ]
    },
    {
      version: 'v11.0.0',
      date: '2026-12-10',
      title: 'v11.0 紀元大改版：💠 霓虹藍紀元品階 ＋ 🦆 鴨鴨之神 ＆ 👹 修羅神 ＋ 🏛️ 6 格浮空遠古神廟！',
      items: [
        '💠 新增最高品階【紀元（霓虹藍）】與兩大紀元神明（附身當下立即依當下大回合單／雙數觸發效果）：①【🦆 翊幣翊幣鴨鴨之神】（永久∞宇宙精力：單數回送狂飆三骰卡、雙數回擲骰 -2 步且移動完領 5% 翊幣；欺善怕惡——遇好神驅除回主圈、遇惡神或修羅神立即嚇跑脫離並捲走 8% 翊幣）；②【👹 修羅神】（4回合煞氣：單數回負面扣 10% 翊幣＋付租+50%＋禁打工買地；雙數回正面掠奪全場每人 600 翊幣＋免租＋收租×1.5＋踩敵地 100% 拆房／40% 炸蛋黃房）！',
        '🏛️ 新增東北浮空 3D 場域【遠古神廟（6 格與賭場同規模）】：內建 6 座專屬 3D 神殿祭壇與動態入口（納入每 4 回合移位與場上雷達），進場彈出霓虹藍單骰（1–6 點）決定落點，涵蓋紀元神龕、眾神祈願池、神力共鳴、移形換神陣、眾神大洗牌與遠古封印禁地！',
        '📐 全面對齊所有系統連動、圖鑑【🗺️ 地塊/異界】與【📐 公式/優先級】完整公式與嚴格優先順序，並於開發者控制台新增【🏛️ 進遠古神廟】與紀元雙神真實沙盒實測！'
      ]
    },
    {
      version: 'v10.8.0',
      date: '2026-12-10',
      title: 'v10.8 正式更名《社會底層逆襲成為聚富第上流人士之翊幣吖吖賺麻了版》＋ 全遊戲金錢通稱全面統一改為【翊幣】！',
      items: [
        '🎭 遊戲正式更名為【社會底層逆襲成為聚富第上流人士之翊幣吖吖賺麻了版】：全面同步更新網頁標題、大廳主標題（自適應排版）、PWA 桌面圖示名稱、3D 開場與頒獎橫幅、戰報分享卡與除錯報告！',
        '🪙 全遊戲金錢通稱改為【翊幣】：全面升級核心金額格式化 fmt()、3D 地塊價格、3D 頭頂飄浮收支、聚富第獎池看板、全部 44 張事件卡、39 種道具、11 位神明、10 棟蛋黃房、6 座賭台、主頁規則與圖鑑公式，所有「$」與「現金」全面統一為【翊幣】！'
      ]
    },
    {
      version: 'v10.7.2',
      date: '2026-12-10',
      title: 'v10.7.2 徹底修復「事件／彈窗選擇中後台倒數繼續跑並強制跳下一回合」的計時器衝突 Bug！',
      items: [
        '⏱️ 修復回合倒數（turnTimerId）後台偷跑 Bug：當場上有事件、道具決策彈窗、3D 選格條、賭場流程或全場投票進行中時，回合倒數會自動暫停（顯示 ⏸️）；進入擲骰、落地結算或事件執行時立即清除回合倒數，絕不再強制插隊擲骰或直接跳下一回合！',
        '🔒 新增彈窗會話鎖（modalSessionId）＋ openModal() 自動清除舊倒數：每次切換新彈窗或點擊任意按鈕（包含 close: false 的子選單）皆立即中止舊彈窗計時器，徹底杜絕舊彈窗的逾時回呼在背景偷跑並把新事件強制關閉跳回合！',
        '🎚️ 優化互動拖拉體驗：於幣圈合約等事件彈窗內拖動槓桿／倉位條或切換方向時，若剩餘時間不足 15 秒將自動延長至 15 秒，避免正在調整數值時突然超時放棄！'
      ]
    },
    {
      version: 'v10.7.1',
      date: '2026-12-10',
      title: 'v10.7.1 全場破產連動總防線（群體扣款／神明扣錢／道具攻擊絕無負債幽靈）＋ 圖鑑 6 大完整公式與優先級總典！',
      items: [
        '🛡️ 新增全場統一破產防線（checkAllPlayersBankruptcy）：每回合結束結算完窮神／衰神／雷公香油錢與群體扣款（如房市泡沫、雅玲威壓、豪宅稅、土狗幣跟單、貔貅盤收割、隨機攻擊道具）後，全面掃描場上所有負債玩家依序執行變現自救或破產出局，存活 ≤ 1 人立刻結束遊戲！',
        '📝 補齊【🌋 煉獄等價交換】地塊敘述（同步標註復仇火球可自選炸毀對手主圈 1 級房或永久炸毀對手 1 棟蛋黃房），確保全部 44 事件、39 道具、11 神明、10 蛋黃房與四大區域說明與實作 100% 一致！',
        '📐 全面重編圖鑑【📐 公式/優先級】為 6 大完整專章：涵蓋過路費、付租與 1→6 防禦優先級、買地蓋房抵押與總資產公式、發薪扣稅與全服排程、賭場與四大幣圈合約公式、步數與落地 ①→⑤ 順序、免疫／神明優先級及 6 大世界線／3D 天氣對照！'
      ]
    },
    {
      version: 'v10.7.0',
      date: '2026-12-10',
      title: 'v10.7 徹底修復爆倉破產續行／可移動 Bug ＋ 新增三大全場互動幣圈事件（低倍長線／土狗幣／貔貅盤）！',
      items: [
        '🚨 徹底修復【爆倉破產判斷 Bug】：① 破產當下立即清空所有待觸發狀態（鴻運轉盤／時間暫停／豹子連發／外島返程／補考），且場上存活 ≤ 1 人時立即結束遊戲不再延遲 900ms 跑其他事件；② doRollDice() 與 endTurn() 補上嚴格破產守衛，破產玩家絕不會再繼續觸發事件、領取回合結束紅利或還能移動！',
        '📊 新增事件 #42【幣圈低倍長線合約（💎稀有）】：秘密開單（不開單／做多／做空、2x–4x 槓桿、10%–100% 現金倉位）＋ 全場投票牛熊，採穩健 4-4-2 權重（2x:38%／3x:34%／4x:30%＋40%投票＋10%隨機），波動 ±10%×槓桿不穿倉！',
        '🐶 新增事件 #43【土狗幣合約（💜史詩）】：秘密開多／空土狗幣（10%–100% 倉位），全場其他玩家與電腦同步表決【🚀 喊單拉盤跟投 $500（起飛賺 +$750）】或【📉 趁機倒貨砸盤（歸零分紅 +$400）】，起飛暴漲 +200%（做空 -120% 穿倉）、歸零暴跌 -95%（做空 +150%）！',
        '🦁 新增事件 #44【貔貅盤・只進不出（💜史詩）】：觸發者秘密決定花 $800 設局割韭菜或良心發幣領 +$800；設局後全場表決【🤑 貪心上車】或【🚔 識破檢舉】——檢舉過半直接抄家送莊家進小黑屋並領 +$500 獎金，檢舉未過半則上車者各被割完整 15% 現金進莊家口袋！',
        '📐 全面同步更新圖鑑【📐 公式/優先級】、開發者全 44 事件沙盒實跑與 Firebase 線上多人即時保密投票！'
      ]
    },
    {
      version: 'v10.6.3',
      date: '2026-12-10',
      title: 'v10.6.3 緊急修復 v10.6.2 圖鑑樣板字串多出一個反引號導致整頁無法點擊的語法錯誤！',
      items: [
        '🚨 緊急修復 js/game.js 在 v10.6.2 補寫特殊地塊圖鑑時多出一個反引號（``）造成的 SyntaxError，全面恢復大廳與遊戲內所有按鈕正常點擊！',
        '✅ 新增全檔案反引號與字串配對自動化語法健檢，杜絕此類語法錯誤再次發生！'
      ]
    },
    {
      version: 'v10.6.2',
      date: '2026-12-10',
      title: 'v10.6.2 全面完善所有特殊地塊圖鑑說明與觸發條件（經過／停下／免疫一次寫清）！',
      items: [
        '🗺️ 圖鑑【🗺️ 地塊/異界】分頁新增完整【主圈特殊地塊 ＆ 動態區域入口觸發條件一覽】：逐一標註「發薪日、道具補給站、命運／機會事件格、聚富第、扣稅格、小黑屋、強制加班、教務處、交通傳送門、動態區域傳送門」的【經過觸發】、【停下觸發】與【免疫／特權條件】！',
        '🎁 道具補給站規則全面補齊：明確寫出「路過 35% 機率順手摸 1 道具（每回合限 1 次）｜精準停下 100% 必抽 1 道具（含 1% 神話池，背包滿 4 格自動替換最後 1 格非詛咒道具）」！',
        '📝 同步修正 3D 地塊詳情視窗與賭台數值文案：更新起點發薪（$4,000/$6,000）、扣稅格（無上限）、以及輪盤／骰寶／龍虎鬥／VIP 大獎台實際押注額與機率，並清除圖鑑中殘留的舊版租用與上限字眼！'
      ]
    },
    {
      version: 'v10.6.1',
      date: '2026-12-10',
      title: 'v10.6.1 幣圈合約實裝【4-4-2 動態權重模型】＋ 全系統連動修復（茶哩盾／蛋黃鴿／破產／乾爹／浮動收支）＋ 圖鑑完整公式！',
      items: [
        '📈 事件 #36【幣圈高倍合約】實裝玩家共創【4-4-2 動態權重模型】：最終猜中勝率＝40% 槓桿權重（5x:+32% → 10x:+4%，槓桿越高越易爆倉）＋ 40% 非觸發玩家多空投票權重 ＋ 20% 市場隨機（+10% 基準），開倉介面與全場開盤面板皆會清楚拆解三項權重與最終勝率！',
        '🛡️ 修復【茶哩王盾牌】免疫連動漏洞：現在能完整抵擋【消失的iPhone6】、【國王理髮卷】、【爆氣英文考卷】與【蛋黃鴿】等所有道具隨機攻擊，與圖鑑描述 100% 一致！',
        '🕊️ 修復【蛋黃鴿】對敵使用漏搶 $500 違約金 Bug；修復事件 #12【bingo答對了】與 #21【嚕一發？】罰款後漏檢破產 Bug；補齊共產世界線／乾爹上貢的 3D 浮動金額顯示與破產時乾爹關係清理！',
        '📐 圖鑑【📐 公式/優先級】專頁正式補入「幣圈合約 4-4-2 動態勝率與損益公式」以及完整的道具免疫／乾爹／世界線優先級說明！'
      ]
    },
    {
      version: 'v10.6.0',
      date: '2026-12-10',
      title: 'v10.6 事件 #36【📈 幣圈高倍合約 2.0】全面重製：秘密多空開倉 × 5–10x 槓桿拖拉條 × 全場即時多空投票！',
      items: [
        '📈 秘密開倉控制台（僅觸發玩家可見 🔒）：可自由選擇【不開單】、【📈 做多（看漲）】或【📉 做空（看跌）】，並配備【5x–10x 槓桿拖拉條】與【10%–100% 當前現金倉位拖拉條】，即時試算預估盈利與爆倉穿倉風險（市場波動 15% × 槓桿倍率）！',
        '🗳️ 全場玩家＆電腦多空大投票：開倉完成後，場上除了觸發者以外的所有存活玩家與 AI 將投票決定該幣是【📈 暴漲】還是【📉 暴跌】（支援單機、同機輪流與 Firebase 線上多人即時投票）；若票數平手由系統隨機決定走勢！',
        '📢 開盤全場公布損益：投票結束後全場揭曉觸發者的秘密合約方向、槓桿、倉位比例、多空得票數與最終盈虧（猜對再疊加🎰賭神 +$1,000 與👑凱旋門 +$500；猜錯則依槓桿扣款進聚富第，7x 以上可能穿倉觸發破產自救）！'
      ]
    },
    {
      version: 'v10.5.0',
      date: '2026-12-10',
      title: 'v10.5 全系統連動除錯（修復終局重複乘算與起點重複發薪）＋ 圖鑑新增【📐 完整計算公式與優先級】專頁！',
      items: [
        '🔥 修復重大計算 Bug（終局最後 3 回合過路費重複乘 2 次 ×1.5 → 變成 ×2.25）：已將 calcRent() 中重複的 isFinalLap() 與 state.isFrenzy 合併為單次 ×1.5，並同步修正終局播報文案為「過路費 ×1.5、薪水 ×1.5」與實作 100% 一致！',
        '💰 修復精準停在起點與【任意門】飛起點重複領取隱藏 $1,300/$2,600 加班費 Bug：全面統一為「經過起點 $4,000、精準踩點 $6,000」，並讓【🚪 任意門】飛起點完整套用通膨、雙倍發薪券、中央儲備庫 +$1,500 與雙域稱號 +$500 加成！',
        '🌦️ 補齊 6 大世界線專屬 3D 天氣對應（晴朗／金幣雨／暴風雨），開發者切換與自動突變天氣 100% 同步；【任意門／遙控骰子】同步防禦性排除賭場外島格！',
        '📐 圖鑑正式新增第 5 分頁【📐 公式/優先級】：完整列出過路費、付租減免、防禦優先級（1→6）、買地蓋房、發薪扣稅、步數與落地結算順序、賭博機率疊加及世界線／天氣連動公式！'
      ]
    },
    {
      version: 'v10.4.0',
      date: '2026-12-10',
      title: 'v10.4 全面拔除所有百分比／金額上限 ＋ 全道具事件品質與收益公平性大校準！',
      items: [
        '🔥 全面拔除全遊戲 8 項金額／百分比上限（無上限大解放）：【雅玲的威壓】全場上繳完整 10%（拔除 $800 上限）、【豪宅稅】每棟 Lv.2+ 全額 $500（拔除 $1,500 上限）、【信用卡盜刷】盜刷首富完整 15%（拔除 $2,800 上限）、【乾坤大挪移】洗劫完整 10%（拔除 $2,500 上限）、【過路費】拔除 $18,000／8倍軟上限、【扣稅格】拔除 $1,500 上限、【☀️ 黃金天帝】地產 8% 紅利拔除 $3,000 上限、【🏛️ 每 5 回合富人分配】10% 盈餘稅拔除 $3,000 上限！',
        '⚖️ 事件品質與收益／懲罰校準：修復【#19 愚人節笑話】漏給免死金牌 Bug 並升為稀有；【#12 bingo答對了】升為稀有；【#5 AI取代工作】普通資遣費調為 $1,800 拉開與稀有差距；【#28 上課打手槍被抓到】純重罰改歸稀有，不再讓紫光史詩變成純懲罰！',
        '🎒 道具品質與收益校準：【🛡️ 免死金牌】、【💰 暴富盲盒】、【💵 雙倍發薪券】因強度極高由稀有升級為史詩；史詩【🍲 爆辣三媽臭臭鍋】解辣罰款由 $300 強化至 $800；詛咒【💩 臭烘烘的翔】標示改為普通！'
      ]
    },
    {
      version: 'v10.3.0',
      date: '2026-12-10',
      title: 'v10.3 全加成與疊加邏輯深度校驗修復 ＋ 開發者【📊 真實實測全加成＆疊加＆優先級】上線！',
      items: [
        '🎰 修復賭場【龍虎鬥】勝率數學誤差（原扣掉 12% 和局僅剩 42%/60%，現精準對齊 48%／賭神 68%）；補齊【VIP 黃金大獎台】頭獎疊加👑凱旋門 +$500 與聚富第 $1,000 保底保護！',
        '🎲 強化【🎰 賭神】於四大賭博事件（#34–#37）實際勝率加成（+15%／比大小擲骰 +1 點），並修正 #34–#36 播報文字動態顯示真實疊加獎金（賭神+$1,000／凱旋門+$500／雙重+$1,500）！',
        '🔗 修復 3 項連動遺漏：①【⚖️ 審判冥王】反罰與【🥊 宗聖回手掏】反殺地主至負債時補上地主破產自救檢查；② AI 主動打工同步套用【🦊 九尾幻狐】雙倍薪水／冷卻減半與【👑 聖域地主光環】必送道具；③ getUpgradeCost 支援指定玩家參數精準驗證疊加折扣！',
        '📊 開發者控制台「🧪 真實測試」新增【真實實測全加成＆疊加＆優先級】：於隔離沙盒中真正執行 2,000 次賭神機率抽樣、10 棟蛋黃房增益、11 位神明疊加公式與防禦優先級驗證，絕不寫死假結果！'
      ]
    },
    {
      version: 'v10.2.0',
      date: '2026-12-10',
      title: 'v10.2 手機端實戰體驗全面優化：防縮放誤觸、iOS 防自動放大、字體與按鈕熱區升級、3D 顯存省 75%！',
      items: [
        '👆 觸控手勢防誤觸升級：新增雙指縮放保護鎖（wasPinching）杜絕雙指放開誤點地塊；手機端長按看地契的防抖門檻由 6px 放寬至 12px，單手長按查地契更順手！',
        '📱 iOS Safari 防自動放大 ＋ 捲動防穿底：手機端所有輸入框與下拉選單統一拉升至 16px，點輸入框不再強制放大跑版；彈窗與抽屜捲動區全面加入 overscroll-behavior: contain！',
        '🔤 字體可讀性與按鈕熱區升級：修正抽屜分頁網格為 5 欄滿版（repeat(5, 1fr)）；右側鏡頭鈕擴大至 40×40px、道具槽增高至 44px（橫屏 40px）、手機端 .btn-xs 增高至 34px，並全面淘汰小於 11px 的極小字體！',
        '⚡ 3D WebGL 效能與顯存大減負：修復 applyQualitySettings() 區域變數遮蔽與切換畫質未同步關閉平行光陰影的 Bug；手機端（性能優先／極致省電）地塊動態貼圖自動啟用 256×256 模式，60 格大地圖顯存佔用與建圖耗時直接大降 75%！'
      ]
    },
    {
      version: 'v10.1.2',
      date: '2026-12-10',
      title: 'v10.1.2 全系統深度巡檢修復：事件 #27 同步錯置、敘述與實作 100% 對齊、凱旋門接入賭場、鏡頭跟隨防失效！',
      items: [
        '🚨 修復事件 #27【抱3D垃圾桶繞場狂奔】函式呼叫錯置 Bug（setLastPlayedActionId 誤遭替換），徹底防止多人連線同步時重播動畫！',
        '📝 全面對齊描述與實際功能：修正事件 #3【迷因廢片爆紅】實際金額 $500→$600 與圖鑑一致；修正事件 #37【皇家幸運輪盤】動態顯示賭神/凱旋門加成金額；補齊【⚡ 戰神雷公】圖鑑中 30% 連鎖破壞蛋黃房說明！',
        '🔗 補齊系統連動與防衝突：【🎰 皇家水晶凱旋門】正式接入皇家賭場（贏錢同步額外 +$500）；【📜 強制徵收令】正式尊重天堂【🌟 聖光保護罩】免疫保護！',
        '🎥 優化鏡頭與動畫流暢度：進出賭場與彩虹傳送門切換視角時保留玩家的「🎥 自動跟隨」設定不再失效，移除神明附身雙重重疊橫幅，並讓開發者「真實實跑全 41 事件」由 12 秒加速至瞬間完成！'
      ]
    },
    {
      version: 'v10.1.1',
      date: '2026-12-10',
      title: 'v10.1.1 緊急修復「真實測試」立大功抓出的重大 Bug：js/events.js 的 done 回呼自我覆寫導致 40 張事件卡無法結束回合！',
      items: [
        '🚨 開發者控制台 2.0 真實執行引擎立大功！第一時間抓出 js/events.js 開頭 done = safeDone 自我覆寫（未先保存 origDone），導致 #2–#41 號事件卡呼叫 done() 時遞迴中斷、永遠沒有真正觸發 endTurn() 的嚴重 Bug！',
        '✅ 已補上 const origDone = done; 並於 safeDone 內正確呼叫 origDone()，全 41 張事件卡皆已恢復正常結算與交棒！'
      ]
    },
    {
      version: 'v10.1.0',
      date: '2026-12-10',
      title: 'v10.1 開發者控制台 2.0 全面重製（真實沙盒實跑除錯引擎 ＋ 即時錯誤終端）＋ 修復事件／道具防卡死安全網！',
      items: [
        '🛠️ 開發者模式全面翻新為【四大分類分頁】（🎮 玩家與傳送／🎴 實體與環境／🧪 真實執行測試／🚨 除錯紀錄），新增一鍵直達賭場／天堂／地獄、立刻刷新動態傳送門、直接測試破產幽靈與永久破壞蛋黃房，操作更直覺清爽！',
        '🧪 徹底汰換舊版「寫死通過訊息」假巡檢，改為【真實沙盒執行引擎】：點下測試會備份戰局並在隔離沙盒中真正呼叫 EVENT_ENGINE（41 事件）、ITEM_ENGINE（39 道具）、買地升級軟上限、蛋黃房破壞與幽靈系統，動態攔截真實 JS 例外、漏呼叫 done() 卡死、NaN 金額與座標越界並逐條報錯！',
        '🚨 新增全局即時除錯收集器（window.error ＋ unhandledrejection ＋ 事件／道具 try-catch 防卡死保護）：遊玩中一旦發生任何未預期錯誤，懸浮開發者按鈕會立刻亮紅燈提示，點進「🚨 除錯紀錄」可檢視完整堆疊並一鍵複製回報！',
        '🤖 修復 2x 除錯機器人在觸發隨機事件、英文補考、選人視窗或破產自救時偶爾停下等待點擊的問題！'
      ]
    },
    {
      version: 'v10.0.0',
      date: '2026-12-10',
      title: 'v10.0 里程碑大改版：👻 破產幽靈復仇模式 ＋ 🧱 統一動作管線與軟上限 ＋ ✨ 3D 跳躍微塵與三地圖專屬 BGM！',
      items: [
        '👻 新增【淘汰制・破產幽靈模式】：破產出局後不再只能乾等！每隔 2 大回合可點擊底部「👻 幽靈復仇」選擇場上任一位存活玩家施放【👻 拖後腿（下次擲骰 -1 步）】、【✨ 神助攻（下次擲骰 +1 步）】或【💨 吹冷風（吸走 $300 進聚富第）】；AI 破產後亦會自動進行幽靈干擾！',
        '🧱 核心架構升級【單一資料來源 (GAME_RULES) ＋ 統一動作管線 (GameActions)】：集中管理全遊戲核心經濟常數，實裝【單次過路費軟上限 $18,000】杜絕極端倍率瞬間蒸發，並統一聚富第 $1,000 底池保護與 3D 招牌同步！',
        '✨ 3D 視覺與聽覺精品化：補齊棋子跳躍蓄力擠壓拉伸與【每步落地 3D 微塵氣浪特效】；全面修復【🏮 南工街不夜城（霓虹合成器）】與【🏝️ 熱帶海島（馬林巴南洋風）】專屬 BGM 映射；過路費與扣稅正式啟用【依金額分級收租音效】！'
      ]
    },
    {
      version: 'v9.9.0',
      date: '2026-12-10',
      title: 'v9.9 主頁完整【📜 遊戲規則與系統指南】上線 ＋ 全面清除舊版蛋黃房租期殘留與 HUD 標籤修復！',
      items: [
        '📜 主頁（大廳）正式內建完整【五大分頁遊戲規則指南】（基本與經濟／動態傳送門與四大異界／皇家不夜城賭場／神明 2.0 與奇遇／防禦優先權與操作），頂部同步新增「📜 規則」一鍵跳轉鈕，開局前即可清楚掌握全系統規則！',
        '👑 修復 3 處舊版蛋黃房「租期」殘留 Bug：① 事件 #31【蛋黃區 VIP 直通抽獎】改制為特價 $1,000 隨機抽出 1 棟未持有且未破壞的蛋黃房【永久歸屬】（不再誤抽已永久破壞的蛋黃房）；② 修復底部 HUD 玩家狀態列漏顯示永久蛋黃房圖示標籤（👑💎／抵押顯示 👑💎(押)）；③ 更新開發者面板蛋黃房按鈕為永久持有！',
        '🎰 同步更新【🎰 賭神】圖鑑說明，完整呈現直通皇家賭場、全賭台勝率 +20%、輸錢退半與贏錢 +$1,000 紅利！'
      ]
    },
    {
      version: 'v9.8.1',
      date: '2026-12-10',
      title: 'v9.8.1 修復賭場破產幽靈續行、結算／回大廳播報殘留、地塊詳情與沙盒體檢 4 項漏洞',
      items: [
        '🎰 修復賭場輸光破產後的「幽靈續行」Bug：於 proceedActiveTurn() 與 resolveLanding() 開頭加入破產守衛，無論透過賭神直通或賭場門口進場輸到破產，離開後會立即安全結束回合，絕不再繼續彈出買地或收租視窗！',
        '🏁 補齊 finishGame() 與 returnToLobby() 的完整狀態清理：強制重置 inCasinoFlow 鎖並清空播報佇列與回合結算紀錄，杜絕結算畫面或返回大廳後殘留舊播報卡！',
        '📍 補齊 3D 地塊詳情視窗（openTileDeed）顯示資訊：同步納入【🍌 滑溜香蕉皮】、掛載於該格的【🌀 動態區域傳送門（天使／地獄／賭場／蛋黃VIP）】以及蛋黃房【💀 已永久破壞】狀態標示！',
        '🧪 更新開發者沙盒體檢與數學驗證：移除舊版蛋黃房 leaseTurns 殘留並將【🎰 皇家不夜城賭場（6座賭台）】正式納入沙盒連動體檢！'
      ]
    },
    {
      version: 'v9.8.0',
      date: '2026-12-10',
      title: 'v9.8 區域傳送門動態隨機刷新 ＋ 全新【📡 場上雷達】面板 ＋ 精簡戰報與介面瘦身！',
      items: [
        '🌀 區域傳送門改為【動態隨機生成＋每 4 大回合空間移位刷新】：天使聖域、惡魔地獄、皇家賭場與 4 處蛋黃 VIP 閘口不再固定於同幾格！開局即隨機安全分佈，且每 4 大回合自動重新洗牌移位並即時更新 3D 光環招牌與雲端同步！',
        '📡 戰局總覽面板新增【📡 場上】雷達分頁：一目了然檢視目前場上所有「區域傳送門（含下次刷新倒數）」、「神明分佈與附身狀態」、「地雷／路障／香蕉皮／麵包／黃金翔陷阱」與「蛋黃區歸屬／破壞現況」，點擊「📍 定位」可立即將 3D 鏡頭飛過去看！',
        '🧹 精簡追蹤戰報與介面瘦身：戰報分頁改為簡潔時間軸並支援【全部／⭐重要／💰收支】一鍵篩選；移除頂部列、右側鏡頭盤、底部路標與抽屜中重複或冗餘的按鈕，畫面更清爽、3D 棋盤視野更寬敞！'
      ]
    },
    {
      version: 'v9.7.1',
      date: '2026-12-10',
      title: 'v9.7.1 徹底修復賭場重複進出迴圈 ＋ 全面實裝單骰與 6 大機台專屬動畫・消除畫面閃爍！',
      items: [
        '🔒 徹底修復【賭場重複進出迴圈 Bug】：新增單回合防重複鎖（_casinoVisitedThisTurn）與執行鎖（inCasinoFlow），進入或路過賭場門口後當回合絕不再重複觸發，返回原格後平順結算原地事件！',
        '🎲 實裝【賭場單骰滾動動畫】＋【6 大賭台專屬動態面板】：拉霸機三轉輪依序急停、歐式紅黑輪盤平滑旋轉、皇冠骰寶三骰真實搖盅開點、龍虎鬥雙牌依序翻牌、21 點撲克牌桌與 VIP 黃金轉盤全數具備流暢動畫！',
        '✨ 徹底消除畫面閃爍與鏡頭亂跳：進場與遊玩過程統一於穩定霓虹舞台視窗內完成，不再頻繁切換鏡頭或同時堆疊橫幅與播報卡！'
      ]
    },
    {
      version: 'v9.7.0',
      date: '2026-12-10',
      title: 'v9.7 全新西北浮空島【🎰 皇家不夜城賭場（6 座專屬 3D 賭台）】＋ 賭神直通特權與勝率加成！',
      items: [
        '🎰 西北外海新增巨型霓虹浮空島【皇家不夜城賭場】，內建 6 座獨立 3D 賭台模型（1點：霓虹拉霸機、2點：21點速戰牌桌、3點：歐式紅黑輪盤、4點：皇冠骰寶、5點：百家樂龍虎鬥、6點：VIP 黃金大獎台），主圈西北側設有高辨識度【🎰 賭場門口】！',
        '🎲 踩中賭場門口可自選是否進場，進場後改為【擲 1 顆單骰 (1–6點)】精準降落對應賭台押注；結算完畢自動返回原主圈地塊並接續結算原地事件！',
        '🃏【🎰 賭神附身專屬特權】：每回合行動前可直接選擇【免費傳送直通賭場】，打完賭局後返回原位繼續正常擲骰！且賭神附身進場享 3 重加成：全賭台勝率 +20%（777 大獎機率翻倍）、輸錢自動退還 50% 本金、贏錢額外領 +$1,000 賭神紅利！'
      ]
    },
    {
      version: 'v9.6.1',
      date: '2026-12-10',
      title: 'v9.6.1 修復沙盒體檢神明數量門檻（7→11）＋ 升級 AI 主動交保與全類型道具使用邏輯',
      items: [
        '✅ 修復開發者沙盒體檢第 4 項【神明 2.0】誤報紅叉問題：將檢查門檻從舊版 7 位同步更新為現行 11 位（dPoolCnt === 11），全系統 6 / 6 項體檢 100% 綠燈通過！',
        '🤖 升級 AI 玩家智慧決策：AI 在小黑屋且現金充裕時會主動繳交保金（$500／地獄稱號 $250）立刻出獄；此外 AI 主動道具池擴充納入【🛡️ 茶哩王盾牌】、【🗑️ 垃圾桶護體】、【📈 租金翻倍券】與【🚧 查封封條】，買賣、蓋房、抵押、打工、抽蛋黃房與 41 事件全程無卡死！'
      ]
    },
    {
      version: 'v9.6.0',
      date: '2026-12-10',
      title: 'v9.6 事件與道具節奏全面優化：真人回合【✅ 確認鍵】防閃過・AI 回合延長至 3 秒・彈窗循序零重疊！',
      items: [
        '✅ 新增【真人回合・事件與行動確認視窗】：玩家回合中發生的所有事件、道具、神明、天堂地獄與收支結果，將於行動結算完畢後依發生先後順序（1 → 2 → 3）整齊彙整彈出，必須由【當下執行玩家】親手點擊「✅ 確認，繼續」才會進入下一位，徹底告別還沒讀完就結束的困擾！',
        '🤖 AI 回合閱讀時間延長至 3 秒：AI 執行事件、使用道具或踩格結算時，系統自動保留完整 3 秒（3,000ms）清晰閱讀時間，不再一閃而過看不清 AI 做了什麼！',
        '📋 播報牆與彈窗升級【單一循序佇列（Zero-Overlap）】：同一時間僅顯示 1 張主播報卡並依序平滑輪播，絕不一次全部重疊蓋滿螢幕！'
      ]
    },
    {
      version: 'v9.5.3',
      date: '2026-12-10',
      title: 'v9.5.3 天使聖域＆惡魔地獄全 10 格專屬 3D 立體地標模型實裝！',
      items: [
        '👼【天使・富豪聖域】5 格全面新增專屬 3D 立體模型：👼聖光之翼祭壇（白金羽翼＋光環）、🏛️天界奇蹟神殿（大理石神柱＋聖光護盾水晶）、⚖️天使聖諭抉擇（黃金正義天平）、👑聖域地主光環（絲絨基座＋寶石王冠）、🌈彩虹任意傳送門（七彩立體彩虹拱門＋光渦）！',
        '😈【惡魔・地獄熔岩域】5 格全面新增專屬 3D 立體模型：📜撒旦血之契約（黑曜石祭壇＋發光血紅捲軸）、🔥業火狂暴光環（火山火盆＋多層烈焰）、⛓️深淵連坐審判（玄鐵鎖鏈柱＋暗金枷鎖）、🌋煉獄等價交換（噴發熔岩火山＋懸浮復仇火球）、🎲惡魔混沌輪盤（暗紅金刺混沌輪盤）！'
      ]
    },
    {
      version: 'v9.5.2',
      date: '2026-12-10',
      title: 'v9.5.2 修復神明 2.0 全部 11 位神明權重總和精準對齊 100%',
      items: [
        '🧧 修復開發者體檢顯示「神明權重總和 120%」問題：將 11 位神明權重重新正規化為精準 100%（🔴神話 3%+3%=6%、👑傳奇 6%+6%+8%=20%、💜史詩 11%+11%=22%、💎稀有 14%+10%+14%=38%、⚪普通 14%），全系統沙盒體檢 100% 綠燈通過！'
      ]
    },
    {
      version: 'v9.5.1',
      date: '2026-12-10',
      title: 'v9.5.1 第 5 回合【聚富第神・全員蛋黃房分發】＋ 修復蛋黃房抵押與多人 3D 同步重繪 Bug',
      items: [
        '🏯👑 新增第 5 大回合專屬事件【聚富第神降臨・全員蛋黃房分發】：遊戲進入第 5 回合時，聚富第神將為全場每位存活玩家隨機分發 1 棟未持有且未破壞的蛋黃區房產，確實記名永久歸屬並同步更新 3D 建築與雲端狀態（若蛋黃房不足則補發 $2,000 紅利）！',
        '🏦 修復地產面板【蛋黃房抵押】點擊失效 Bug：移除蛋黃房在銀行抵押按鈕上的舊版 Lv.0 限制，現在平時也能在地產面板直接抵押（+$1,000）與贖回（$1,200），並即時刷新 3D 記名貼圖為「(已抵押)／(永久)」！',
        '🔄 修復多人連線同步／重繪棋盤（rebuildAll3DState）蛋黃房狀態跑掉問題：完整保留 💀 已永久破壞 灰暗貼圖與 (永久)／(已抵押) 記名標籤，並確認全部 25 項 Firebase 連線介面 0 缺漏！'
      ]
    },
    {
      version: 'v9.5.0',
      date: '2026-12-10',
      title: 'v9.5 蛋黃區永久持有制 ＋ 可抵押變現 ＋ 蛋黃房可遭破壞並本局永久失效！',
      items: [
        '👑 蛋黃區全面改制為【永久持有直到出局】：抵達主圈 4 處 VIP 閘口時，支付 $2,000（持有🍀賭神護符特價 $1,500）直接由系統隨機抽取 1 棟未持有且未破壞的蛋黃增益房【永久歸屬】，不再有 3/5 回合租期倒數！',
        '🏦 蛋黃房正式納入【可抵押資產】（估值 $2,000）：資金周轉危機或地產面板皆可直接抵押變現 +$1,000（贖回 $1,200）；抵押期間該蛋黃增益暫停生效，破產出局時未破壞之蛋黃房將歸還可抽選池！',
        '💥 新增【蛋黃房永久破壞機制】：破壞建築類道具／神明／事件（✂️國王理髮卷、👊喆威鐵拳、⚡戰神雷公落雷、🌋煉獄等價交換復仇火球、☢️神話小男孩）現在有機率或可直接指定破壞對手的記名蛋黃房——一旦遭破壞，該蛋黃房於本局遊戲中【永久失效】，不可再抽選或重建！'
      ]
    },
    {
      version: 'v9.4.2',
      date: '2026-12-10',
      title: 'v9.4.2 緊急修復踩空地買地報錯（hasEmperorDisc 未宣告）並補齊黃金天帝 5 折買地實裝',
      items: [
        '🚨 靠戰報除錯紀錄一秒抓出元兇並徹底修復：補回空地收購流程中遺漏的 hasEmperorDisc 宣告，徹底解決真人玩家踩到空地時觸發 Can\'t find variable: hasEmperorDisc 的例外問題！',
        '☀️ 同步補齊【黃金天帝】買空地實際 5 折計價與按鈕提示（・天帝5折），與圖鑑及優惠橫幅 100% 一致！'
      ]
    },
    {
      version: 'v9.4.1',
      date: '2026-12-10',
      title: 'v9.4.1 手機端零重疊介面重製 ＋ 過路費防禦優先權修復與 5 大邏輯漏洞補完',
      items: [
        '📱 手機直立／橫屏零重疊大重製：自動偵測並監聽螢幕旋轉即時切換排版，徹底杜絕直立手機誤套橫屏破版；頂部三層避開動態島、播報牆全寬不折字；底部主控台改為俐落雙層（上排資訊＋地契／打工，下排全寬擲骰＋4等寬橫向道具格），吐槽與鏡頭盤完全淨空不互壓！',
        '🛡️ 徹底修正過路費「防禦優先順序」：先結算所有折扣倍率，再優先觸發零消耗被動免疫（黃金天帝／審判冥王／財神／茶哩盾／垃圾桶／乾爹／聖光反饋盾／反殺盾／中指），確認仍須付費才詢問是否消耗神話卡或免死金牌／免費通行證，絕不再白白浪費防禦道具！',
        '🌟 補齊【聖光保護罩 (holyShieldTurns)】全場 6 處免疫連動：全面防護國王理髮卷、喆威鐵拳、查封封條、神話小男孩、戰神雷公與兩根中指拆屋！',
        '🔧 同步修正 3 項細節漏洞：統一【👊 喆威鐵拳】播報與戰報金額為 $1,200／$1,500、補齊【🔥 業火狂暴光環】回合末反噬 -$500 的即時破產檢查、補上 AI 主動打工對【🩸 惡魔印記】的禁工限制！'
      ]
    },
    {
      version: 'v9.4.0',
      date: '2026-12-10',
      title: 'v9.4 天堂＆地獄全 10 格特殊增益與魔鬼契約大重製 ＋ 領域稱號永久實戰被動！',
      items: [
        '👼【天使・富豪聖域】全面重製為 5 大專屬聖光增益與奇蹟（各 20%）：✨聖光之翼祭壇（2回+2步／免陷阱／過路費5折）、🏛️天界奇蹟神殿（免費升1級＋3回聖光保護罩免拆）、⚖️天使的聖諭抉擇（二選一：聖光反饋盾免租反領$1,000 OR 付$1,500直拿蛋黃增益房3回）、👑聖域地主光環（3回全地產+35%租＋打工必送道具）、🌈彩虹任意傳送門（+$1,200＋3D棋盤自選主圈任意格降落）！',
        '😈【惡魔・地獄熔岩域】全面重製為 5 大魔鬼契約與拉人墊背混亂機制（各 20%）：📜撒旦血之契約（二選一：爽拿+$4,500＋2道具但背3回惡魔印記 OR 付$1,000脫身）、🔥業火狂暴光環（2回路過對手／敵地燒對方$800、每回反噬-$500）、⛓️深淵連坐審判（自己與現金首富雙雙進小黑屋1回）、🌋煉獄等價交換（自拆1級換復仇火球自選炸掉對手最高級建築1級）、🎲惡魔混沌輪盤（魔界狂熱全場1.5倍租／惡魔劫富／混亂換位）！',
        '🏅 領域稱號正式賦予永久實戰被動：👼聖光眷顧者（扣稅格永久8折）、😈煉獄不死鳥（小黑屋交保永久半價 $250）、⚖️神魔雙域行者（發薪日經過額外 +$500 雙域津貼）！'
      ]
    },
    {
      version: 'v9.3.2',
      date: '2026-12-10',
      title: 'v9.3.2 天堂＆地獄全 10 格數值全面對齊 v9（$4,000 發薪）經濟時代 ＋ 補齊防禦與飄浮金錢連動',
      items: [
        '👼 全面上調【天使・富豪聖域】獎勵與性價比（告別舊版負期望值）：🥂富豪分紅晚宴調升至 +$2,800、📈天使投資翻倍調升至 +$3,800、✈️富豪專機出口調升至 +$1,500＋1隨機道具；🏛️皇家金庫廳下修為 $1,800、🎰黃金VIP廳下修為 $1,500 並改為必送 2 個隨機道具，且兩格系統過路費皆支援【免死金牌／免費通行證】自選免單！',
        '😈 全面對齊【惡魔・地獄熔岩域】高壓數值：🌋烈焰灼燒稅調整為 $1,200 或 12%（上限 $2,200）、😈隨機厄運詛咒調升至害人 -$1,500、🏚️地獄業火拆屋調整為拆 1 級罰 $800（無房罰 $1,500）、⚡隨機天雷出口調升至害人 -$1,200＋限單骰！',
        '✨ 補齊天堂全 5 格 3D 飄浮金錢特效（spawnFloatingCash）並同步更新圖鑑第 4 分頁全部數值，確保圖鑑、地塊與實際結算 100% 一致！'
      ]
    },
    {
      version: 'v9.3.1',
      date: '2026-12-10',
      title: 'v9.3.1 完整天堂／地獄 10 格事件與機率收錄圖鑑 ＋ 統一地獄扣款數值與 3D 金庫招牌即時刷新',
      items: [
        '📖 圖鑑第 4 分頁【蛋黃房＆機制機率】全面升級：正式收錄【👼 天使・富豪聖域（5 格各 20%）】與【😈 惡魔・地獄熔岩域（5 格各 20%）】完整 10 張獨立卡片，逐格清楚列出觸發機率與實際效果，並同步補上鴻運轉盤與經濟追趕規則！',
        '😈 修復地獄區 2 處數值不符與護盾連動：統一【🏚️ 地獄業火拆屋】為「降 1 級並罰 $500（無房罰 $800），支援免死金牌自選抵擋」，統一【⚡ 隨機天雷出口】扣款與播報為 $600，並補齊【🛡️ 茶哩王盾牌】對地獄隨機詛咒／天雷的完整免疫！',
        '🏯 補齊 addToVault() 即時呼叫 Board3D.updateVaultCounter()，繳稅、全服加碼或富人分配進帳當下 3D 金庫招牌立即跳字刷新！'
      ]
    },
    {
      version: 'v9.3.0',
      date: '2026-12-10',
      title: 'v9.3 全地圖入口與色系邏輯修復 ＋ 道具／事件高頻互動大升級（高點數／豹子行動後幸運轉盤・路過補給・每3回合全服事件）',
      items: [
        '🗺️ 徹底修復 32／40／60 格地圖入口壓格與孤兒色系 Bug：天使入口、地獄入口與 4 處蛋黃 VIP 閘口改為智慧鎖定「地產或傳送門」，絕不再壓掉任何事件格、道具格或稅金格；同步修正 32／40 格孤兒單地色系，讓所有色系皆可湊滿街道壟斷！',
        '🎡 新增【高點數／豹子・行動後鴻運轉盤】：擲出雙骰 ≥ 10 點、三骰 ≥ 14 點或擲出豹子時，於該次移動與落點操作完全結算後自動進入旋轉轉盤，有機率抱走【🎁 雙倍道具禮包 (10%)】、【🎒 隨機道具 (40%)】、【💰 $800 現金】或金庫雙贏獎！',
        '🎁 全面拉高道具互動頻率：經過道具補給站有 35% 機率「路過順手摸 1 道具」（每回合限 1 次）、自家地產升級至 Lv.3 滿級奇觀額外送 1 道具、【💼 主動打工】有 30% 機率觸發打工奇遇順手撿 1 道具！',
        '📢 新增【每 3 大回合全服公共事件】（不含交換道具）：第 3、6、9…回合自動隨機觸發「全民紅包雨 +$600」、「聚富第加碼 +$1,500」、「全服幸運抽獎」或「全服補給小確幸」！'
      ]
    },
    {
      version: 'v9.2.1',
      date: '2026-12-10',
      title: 'v9.2.1 正式更名《踩到就翻臉 3D》＋ 補齊時空女神／黃金天帝／3D 選格清理 3 項連動漏洞',
      items: [
        '🎭 遊戲正式更名為【踩到就翻臉 3D】：全面同步更新網頁標題、大廳招牌、3D 棋盤中庭鎏金銘文、PWA 圖示名稱與終極戰報分享卡！',
        '⏳ 補齊【時空命運女神】陷阱免疫連動：附身期間經過【💣 實體地雷】與【🍌 滑溜香蕉皮】皆會自動安全繞過並記錄戰報（順手統一香蕉皮飄字與播報為 $600）！',
        '☀️ 補齊【黃金天帝】買地 5 折專屬金色優惠提示標籤，並於 endTurn／finishGame／returnToLobby 統一強制清理 3D 選格浮動條與發光標記環，絕不殘留！'
      ]
    },
    {
      version: 'v9.2.0',
      date: '2026-12-10',
      title: 'v9.2 3D 棋盤直接點擊選格系統 ＋ 4 大全新神明登場（2 位 🔴 神話神明 ＋ 2 位 👑 傳奇神明）',
      items: [
        '🗺️ 全新【可收回面板＋直接點擊 3D 棋盤選格】操作：使用【🚧 三角錐路障】、【💣 實體地雷】、【🛵 跨殺小歐兜賣】、【🎲 遙控骰子】、【🚪 任意門】或【⏳ 時空命運女神】微調步數時，棋盤可選範圍將直接亮起 3D 發光標記環，直接點棋盤即可施放！上方浮動條支援一鍵切換「📋 展開清單」與「🗺️ 收回點棋盤」！',
        '🔴 新增 2 位【神話神明】：【☀️ 黃金天帝（2回：買空地5折＋免租免稅＋每回合領自有地產原價8%紅利上限$3,000）】與【⏳ 時空命運女神（2回：擲骰後直接點棋盤微調 ±2 步＋免疫小黑屋／教務處／地雷／香蕉皮）】！',
        '👑 新增 2 位【傳奇神明】：【⚖️ 審判冥王（3回：踩比自己有錢的對手地產免單並反彈50%過路費給地主＋每回合抽首富$600）】與【🦊 九尾幻狐（3回：經過敵地50%偷$500＋對手踩你地+30%租＋主動打工2倍收益且冷卻減半）】！'
      ]
    },
    {
      version: 'v9.1.1',
      date: '2026-12-10',
      title: 'v9.1.1 徹底修正小黑屋／教務處進出邏輯與操作權限（實裝 $500 交保）＋ 修復經濟追趕 3 項連動邊界',
      items: [
        '⛓️🏫 完善小黑屋＆教務處操作權限：關在小黑屋或教務處期間，全面鎖定【使用道具】、【主動打工】、【雙向交易】與【AI 主動用道具】，徹底杜絕獄中用遙控骰子／任意門偷跑越獄或隔空害人；抱樹／舉柑橘／暫停回合倒數期間同步鎖定 isBusy 防誤觸！',
        '💰 正式實裝【小黑屋 $500 交保】並修正越獄規則：在小黑屋輪到自己時點擊擲骰，可自由選擇「💰 繳 $500 交保立刻出獄並擲骰」或「🎲 拚豹子免費越獄」；且擲豹子成功越獄時不再重複觸發豹子連發額外回合！',
        '🔧 修復 3 項經濟系統連動邊界：【💼 主動打工】改為實打實冷卻滿 2 回合且受【🧊 資產凍結令】限制；【📉 逆風救濟】改以大回合標記防止與【⏱️ 時間暫停懷錶】重複領取 2 次！'
      ]
    },
    {
      version: 'v9.1.0',
      date: '2026-12-10',
      title: 'v9.1 經濟追趕與主動賺錢大升級：新增【📉 逆風救濟】、【💼 主動打工】與【🏛️ 每 5 回合富人分配】',
      items: [
        '📉 新增【落後者逆風救濟】：第 2 回合起輪到自己行動時，若總資產低於全場平均 65%，系統自動發放 $900～$1,500 逆風救濟金（隨回合數成長），協助落後者快速翻身！',
        '💼 新增【主動兼職打工】按鈕（主控台「💼 打工」）：輪到自己回合時可主動點擊打工賺取 $1,000～$1,400（身處地產／南工街商圈再加碼 +$400，最高 $1,800），冷卻 2 回合，不再只能被動等發薪！',
        '🏛️ 新增【每 5 大回合富人分配】：每滿 5 大回合，若首富現金 ≥ $4,000 且高於全場平均 1.25 倍，自動課徵 10% 超額盈餘稅（上限 $3,000）——50% 匯入聚富第、50% 平均分紅給現金最少的 2 位玩家！'
      ]
    },
    {
      version: 'v9.0.2',
      date: '2026-12-10',
      title: 'v9.0.2 緊急修復 hasGambleCharm 無限遞迴當機 Bug（蛋黃閘口／聚富第／賭博事件全面恢復）＋全體初始金額恢復完全一致',
      items: [
        '🚨 靠戰報除錯紀錄一秒抓出元兇並徹底修復：修正 hasGambleCharm(p) 誤呼叫自身造成的 Maximum call stack size exceeded 無限遞迴 Bug，全場 4 處蛋黃 VIP 閘口（含 #8 街角道具補給站）、聚富第黃金轉盤與 4 大賭博事件即刻恢復 100% 正常觸發！',
        '⚖️ 恢復全體玩家「初始金額完全相同」：移除後手順位啟動資金差額補償，所有玩家開局金額一律完全一致！'
      ]
    },
    {
      version: 'v9.0.1',
      date: '2026-12-10',
      title: 'v9.0.1 修復主圈步數取餘數誤闖蛋黃區 Bug ＋ 新增全系統錯誤自動寫入戰報追蹤機制',
      items: [
        '🧭 修復 doRollDice() 步數取餘數 Bug：原本以含外島與蛋黃區的總長度 state.tiles.length (80) 計算步數取餘，改為嚴格以主圈格數 mainN (32/40/60) 計算，徹底杜絕逆行或異常狀況下越界跳進蛋黃區 #79 的問題！',
        '📋 新增「例外錯誤自動寫入戰報」與 resolveLanding 安全護欄：若任何格子或事件觸發例外，系統除了安全自動復原不卡局外，還會將【格位編號、地塊名稱、精準錯誤訊息】永久寫入「戰報」分頁，再也不怕訊息一閃而過看不清楚！'
      ]
    },
    {
      version: 'v9.0.0',
      date: '2026-12-10',
      title: 'v9.0 穩定架構大重構：拆解核心模組（deities.js／events.js）・3D/音效防當機隔離層・防卡死看門狗・全自動沙盒壓力測試',
      items: [
        '🧩 核心架構模組化瘦身：將原本過度龐大的 game.js 拆解出獨立的【js/deities.js（DEITY_ENGINE 神明 2.0 引擎）】與【js/events.js（EVENT_ENGINE 全 41 事件執行引擎）】，大幅降低耦合與改 A 壞 B 風險！',
        '🛡️ 新增【3D 與音效防當機安全隔離層（Safe Proxy）】：為 Board3D 與 SFX 加上統一例外與遺漏方法攔截保護，即使未來任何 3D 特效或音效異常，也絕對不會中斷遊戲回合與結算流程！',
        '⚙️ 新增【統一動作管線與防卡局安全保護】：內建事件執行防崩潰護欄、狀態健康校驗（自動阻擋棋子誤入蛋黃區、金庫保底 $1,000）以及回合操作防卡死恢復機制！',
        '🧪 開發者控制台升級【⚡ 50 回合自動化沙盒壓力實測】：一鍵在無副作用沙盒中驗證 41 事件、39 道具、7 神明、6 世界線與 1% 神話機率分布，0 例外即時輸出體檢報告！'
      ]
    },
    {
      version: 'v8.3.2',
      date: '2026-12-10',
      title: 'v8.3.2 徹底禁止玩家棋子進入蛋黃區 ＋ 全面修復開發者控制台失效按鈕與過時敘述',
      items: [
        '👑 徹底根治「玩家出現在蛋黃區」Bug：修復開發者「主圈地塊巡檢」先前跑完所有地塊後把玩家留在蛋黃區且未還原狀態的問題，改為完全無副作用沙盒測試；瞬移選單移除蛋黃增益房，並於棋子同步加入防呆保護，保證任何玩家棋子絕不會出現在蛋黃區內圈！',
        '🛠️ 修復開發者控制台 2 顆完全失效按鈕：補回【⏱️ 時間動態開關】與【🤖 啟動 2x 除錯機器人】的點擊事件綁定，並讓【✨ 聚富第 +$2,000】同步即時更新 3D 金庫看板！',
        '📝 全面校正開發者面板敘述：修正舊版「全 27 事件／全道具 (27種)／37事件 34道具」過時文字，統一更新為【全 41 事件】與【全 39 道具（含 1% 神話雙池）】！'
      ]
    },
    {
      version: 'v8.3.1',
      date: '2026-12-10',
      title: 'v8.3.1 事件／道具格高辨識色帶視覺升級 ＋ 5 大多人連動與動畫 Bug 徹底修復',
      items: [
        '🎴🎁 棋盤事件格＆道具格專屬高辨識色帶：事件格全面套用【🟣 紫紅專屬色帶＋🎴 命運事件徽章＋底暈】，道具補給格套用【🩵 青綠專屬色帶＋🎁 道具補給徽章＋底暈】，一眼就能認出全場事件與道具格！',
        '🤝 修復多人線上【雙向協商交易】跨裝置歸屬：線上向真人玩家報價改由雲端 state.pendingTrade 推送，僅在「賣家自己的裝置螢幕」彈出同意／拒絕視窗，徹底防止買家自己幫對方按同意！',
        '🛡️ 修復多人線上跨裝置防禦視窗歸屬：對手在自己回合對你發動查水表／考卷攻擊時，不再把你的免死金牌選擇視窗彈到攻擊者螢幕上！',
        '⛓️🧹 修復 60 格地圖小黑屋衝擊波錯位（動態精準對齊小黑屋座標）、清理頒獎典禮殘留舊 3D 骰子顯示旗標，並補齊 AI 使用免費違建包的 3D 貼圖刷新與即時雲端同步！'
      ]
    },
    {
      version: 'v8.3.0',
      date: '2026-12-10',
      title: 'v8.3 全面公平性・遊戲性・視覺清晰度與深度偵錯大升級（雙向協商交易／同色街道壟斷／唯一稱號／色系清晰化）',
      items: [
        '🎨 3D 棋盤「同色系街道」視覺大幅強化：地產格升級為 84px 超醒目色帶＋街道色系名稱徽章＋兩側色條＋淡色底暈，從任何 3D 視角都能一眼分辨同色街道！',
        '🤝 全新【雙向協商交易】分頁：取代舊版空殼交易頁，回合中可自由向對手提出「現金收購」或「以地換地＋現金」協商（AI 依地價自動評估、真人跳出同意／拒絕視窗）！',
        '🏘️ 新增【同色街道壟斷（過路費 +25%）】與【單次過路費軟上限（最高原價 8 倍／封頂 $18,000）】，並加入「後手順位啟動資金補償（2號+$400／3號+$800／4號起+$1,200）」平衡先手優勢！',
        '🤖 強化 AI 主動使用經濟／增益道具、加入「僅剩 1 人存活立即獲勝」判定、重製終極戰報卡「不重複唯一 MVP 稱號」！',
        '🐛 修復 5 項深度 Bug：請神符召喚神明換回合不再被誤刪、強制徵收令實裝 1.1 倍、總資產排除租用蛋黃房、破產自動釋放神明與解除父子綁定！'
      ]
    },
    {
      version: 'v8.2.1',
      date: '2026-12-10',
      title: 'v8.2.1 精準效能減負修正：僅移除「棋盤中央 3D 骰子與 3D 卡庫模型」，完整保留螢幕 2D 翻牌與立體擲骰動畫！',
      items: [
        '🧹 移除棋盤中央 3D 物件減負：徹底移除 3D 棋盤中央的「事件卡庫／道具卡庫 3D 牌堆模型與洗牌動畫」及「棋盤中央 3D 骰子模型與彈跳動畫」，大幅減少場景物件與陰影計算！',
        '✨ 完整恢復螢幕 2D 顯示動畫：保留並恢復螢幕上的「立體擲骰舞台（#dice-spotlight）」與「抽卡翻牌揭曉動畫（.draw-stage）」及所有播報特效，視覺體驗完全不打折！'
      ]
    },
    {
      version: 'v8.2.0',
      date: '2026-12-10',
      title: 'v8.2 效能減負極速版：移除中心骰子與中心卡牌動畫・全系統深度 Bug 修復（房市泡沫／地雷／香蕉皮數值對齊）',
      items: [
        '⚡ 全面效能減負：徹底移除「中心 3D／2D 骰子翻滾舞台動畫」與「中心卡牌飛出洗牌動畫」，改以極簡輕量播報與即時結算取代，大幅降低 GPU／CPU 負載並讓每回合節奏更流暢！',
        '🔧 修復事件 #7【房市泡沫預警】誤課稅 Bug：排除租用中的蛋黃區增益房（prime_buff），不再對租屋族誤扣 $350 維修稅，並補齊戰報紀錄！',
        '💣🍌 統一陷阱數值與防禦連動：修復【實體地雷】實際扣款（原 $1,400）與圖鑑敘述（$1,200）不符問題，並統一【滑溜香蕉皮】扣款與播報為 $600！'
      ]
    },
    {
      version: 'v8.1.5',
      date: '2026-12-10',
      title: 'v8.1.5 防禦道具全面改為「自選是否使用」＋緊急修復免死金牌無限遞迴與賭神護符扣除 Bug',
      items: [
        '🛡️ 【免死金牌】與【免費通行證】全面改為互動自選：無論遇到「支付過路費、扣稅格、負面扣錢事件、地獄烈焰、實體地雷、英文補考答錯、進小黑屋或教務處」，只要身上有防禦道具皆會彈出視窗，讓你自由決定要消耗抵擋還是保留省下來！',
        '🚨 緊急修復底層致命 Bug：修復 consumeDeathShield() 先前發生的無限遞迴（造成觸發免死金牌時堆疊溢位當機）以及 consumeGambleCharm() 未正確移除背包護符的問題！'
      ]
    },
    {
      version: 'v8.1.4',
      date: '2026-12-10',
      title: 'v8.1.4 戰報系統全面完善：精準紀錄每回合落點、具體觸發內容與最終結果（上限擴充至 120 筆）',
      items: [
        '📜 戰報紀錄全面補完：每次移動結束自動寫入具體落點（地塊編號、名稱、空地或地主與建築等級），連「放棄買地／暫不蓋房／巡視滿級自家地」都會清楚記錄，不再出現擲完骰子卻不知道停在哪裡的空白！',
        '🎴 補齊全事件具體結果戰報：所有命運事件卡觸發後，戰報皆會明確列出「抽中哪張事件 → 實際加減多少金額、誰跟誰互換、誰進小黑屋／教務處、獲得什麼護盾或道具」！',
        '🗂️ 戰報保存上限擴充：由 40 筆大幅擴充至 120 筆，方便隨時回顧整局關鍵轉折！'
      ]
    },
    {
      version: 'v8.1.3',
      date: '2026-12-10',
      title: 'v8.1.3 緊急修復「聚富第」與「聚富第抽水機」觸發當機 Bug（補齊 3D 金庫更新函式與轉盤防呆）',
      items: [
        '🏯 抓出並徹底修復聚富第觸發卡死 Bug：補齊並匯出 Board3D.updateVaultCounter()，解決踩中【聚富第】黃金轉盤或使用【🧲 聚富第抽水機】時因呼叫未定義函式導致結算中斷卡死的致命錯誤！',
        '🎡 強化聚富第黃金轉盤防呆：點擊轉動後立即鎖定按鈕防誤觸、加入對局 Session 校驗，並同步更新聚富第地塊說明文字！'
      ]
    },
    {
      version: 'v8.1.2',
      date: '2026-12-10',
      title: 'v8.1.2 緊急修復蛋黃區增益結算與租期倒數錯位 Bug（不再綁在房市泡沫事件上！）',
      items: [
        '👑 抓出並徹底修復蛋黃區核心 Bug：先前蛋黃增益房的「每回合增益發放（股息／道具研發／利息）與租期倒數到期歸還」誤植在事件 #7（房市泡沫）內，導致正常回合結束時租期完全不會倒數、股息與道具也不會發放！現已正式移回 endTurn() 每回合結算！',
        '⏱️ 補上「當回合剛租用保護（justLeased）」：租用 3 回合或 5 回合時，當回合結束不會立刻先被扣掉 1 回合，實打實享有完整 3／5 回合增益！',
        '🛡️ 補上蛋黃區格位防卡死保護：即使在開發者模式瞬移到蛋黃內圈地塊，也會安全提示並正常結束回合，絕不卡死！'
      ]
    },
    {
      version: 'v8.1.1',
      date: '2026-12-10',
      title: 'v8.1.1 全面修復小黑屋／教務處完整結算・事件格100%觸發・道具格即時刷新・全地圖增設事件與道具格・三角錐不攔自己',
      items: [
        '⛓️🏫 徹底修復「小黑屋」與「教務處」結算 Bug：進入教務處等待結束回合期間鎖定操作防誤觸並即時同步 3D 位置；小黑屋剩餘回合歸零時立即釋放並同步雲端，不再卡狀態或漏結算！',
        '🎴🎁 修復事件格與道具格體驗：事件格改為「100% 必定觸發事件卡」（移除 15% 風平浪靜空過）；踩中道具補給格立即刷新背包 HUD 並清楚提示獲得（或替換）的道具名稱！',
        '🗺️ 實質大幅增加 32／40／60 格地圖的「事件格」與「道具補給格」密度：32 格增至 5 事件＋3 補給站、40 格增至 6 事件＋4 補給站、60 格增至 9 事件＋7 補給站！',
        '🚧 改善【三角錐路障】：記錄擺放者身分，自己經過自己擺放的三角錐路障時將安全通行，不會對自己觸發攔停懲罰！'
      ]
    },
    {
      version: 'v8.1.0',
      date: '2026-12-10',
      title: 'v8.1 神話級（🔴 1% 終極稀有）雙軌登場：5 大神話道具 ＋ 4 大神話事件（含「☢️ 小男孩」）・圖鑑與偵錯同步升級',
      items: [
        '🔴 新增【神話級（Mythic）】紅金階級，嚴格鎖定雙池總機率各 1.00%：道具池 5 張神話道具（單張 0.20%）、事件池 4 張神話事件（單張 0.25%），不因一般池增減而稀釋！',
        '🎒 5 大神話級道具：【🚪任意門・時空躍遷（主圈任意傳送）】、【🧾強制徵收令・空白支票（踩敵地免租原價連房買斷）】、【💳財富轉移黑卡（指定對手替你付全額過路費）】、【⏳逆轉時光沙漏（破產瞬間滿血讀檔復活）】、【🌟地價暴漲券・黃金地段（基礎過路費永久 ×3 倍）】！',
        '🎴 4 大神話級事件（#38–#41）：【☢️小男孩（指定同色街道最多3棟夷為平地）】、【⏱️時間暫停懷錶（額外完整回合＋重置豹子）】、【🧊資產凍結令（指定對手2回合禁收租買地蓋房）】、【🧧請神符・天界降臨（自選吉神上身／隨機降雙惡神給2位對手）】！',
        '📖 完整圖鑑與開發者偵錯同步更新：圖鑑新增「🔴 神話」篩選按鈕與精準 1.00% 機率顯示，開發者體檢新增神話機率與黃金地段／資產凍結實測！'
      ]
    },
    {
      version: 'v8.0.0',
      date: '2026-12-09',
      title: 'v8.0 神明系統 2.0 全面大改版：擴充至 7 位特色神明・場上上限與同種唯一・安全白名單生成・4 大回合自動雲遊刷新',
      items: [
        '🧧 擴充至 7 位特色神明（68% 正面戰術神 / 32% 惡神）：新增【🍀 福神（每回合送道具）】、【🎰 賭神（賭博+$1,000／蛋黃95%／轉盤保底40%）】、【🏗️ 魯班神（蓋房半價＋買地免費送Lv.1）】、【⚡ 戰神雷公（付租減半＋50%落雷拆對方1級房）】，並強化【🌧️ 衰神（買地/蓋房+15%）】！',
        '⚖️ 徹底完善場上數量上限與單人護駕規則：60 格地圖場上最多同時存在 3 位神明（32/40 格最多 2 位）且「絕不重複同種」；每人限附身 1 位——吉神可驅散惡神、吉神在身可自動彈開惡神、雙吉神相遇可自由選擇替換或保留！',
        '📍 安全生成白名單＋4 大回合自動「雲遊刷新」：神明禁止生在起點、小黑屋、聚富第、天堂／地獄門、蛋黃 VIP 閘口、陷阱格或玩家腳下，且彼此間距 ≥ 6 格；若 4 大回合沒人踩到將自動雲遊離去並於新位置刷新出其他神明！'
      ]
    },
    {
      version: 'v7.9.0',
      date: '2026-12-09',
      title: 'v7.9 全系統圖鑑與機率透明化・連動 Bug 修復（財神8折/英文考卷/神明敘述）・開發者偵錯實測引擎升級',
      items: [
        '📖 全面重製「完整圖鑑與機率」：新增【👑 蛋黃房＆機制機率】第 4 分頁，支援「依稀有度」與「依編號／類別」排序，並動態精算顯示全 34 道具、全 37 事件、3 位神明、6 條世界線、10 棟蛋黃增益房、聚富第黃金轉盤與天堂地獄的精準觸發機率！',
        '🧧 修復連動 Bug：正式實裝【🧧 財神】「買地打 8 折」效果（原本僅生效免租），修正【📝 爆氣英文考卷】罰款金額與免死金牌連動（統一為 $800），並同步修正窮神（-$400）與衰神（-$500）嚴格落點觸發敘述！',
        '🛠️ 開發者模式偵錯引擎全面落實：修正舊版 27 事件／12 道具過時敘述，全面改為無副作用沙盒實測（含 3 級建築硬上限實測、蛋黃房禁升實測、財神 8 折實測、蛋黃增益數學公式實測、3D 麵包／翔／香蕉皮／路障／地雷現場生成與一鍵清除實測）！'
      ]
    },
    {
      version: 'v7.8.1',
      date: '2026-12-09',
      title: 'v7.8.1 重製事件 #32 與 #33：告別不合時宜的蛋黃區都更，改為主圈全城都更狂潮與豪宅稅居住正義',
      items: [
        '🏗️ 重製傳說事件 #32【全城都更狂潮】（原「蛋黃區都更暴漲」）：蛋黃區現為 Lv.1 租用增益房不再需要都更，改為讓抽卡者立即「免費升級」名下 1 棟未滿級主圈地產（+1 級直接進化）＋每塊自有地產領 $400 都更補助（無可升級地產則改領 $2,500 建商啟動金＋1 道具）！',
        '💎 同步調整事件 #33【全服豪宅稅與居住正義】（原「蛋黃區豪宅稅稽查」）：改為針對主圈擁有 Lv.2 以上建築的大地主課徵每棟 $500 豪宅稅（上限 $1,500 進聚富第），無 Lv.2 建築者反領 $1,000 居住正義補助！',
        '👑 同步微調事件 #31 名稱為【蛋黃區 VIP 直通抽獎】，與蛋黃區增益租用制完全一致！'
      ]
    },
    {
      version: 'v7.8.0',
      date: '2026-12-09',
      title: 'v7.8 全場雞肋道具與事件大翻新：10 大道具重做強化・15 張事件數值對齊 $4,000 經濟時代',
      items: [
        '🎒 10 大雞肋道具全面翻身：【🕊️蛋黃鴿】躺平改領 +$1,000（放對手鴿子順搶 $500）、【📱消失的iPhone6】改為直接偷取對手 1 道具進自己背包（無道具改搶 $1,000）、【🍛咖哩大棒】打飛 5 格再搶 $1,000、【👓對半眼鏡】3 回合 5 折＋領 $600、【🍞扁麵包】塞敵人再領 $500！',
        '⚡ 傳說與戰術道具價值大升級：【🏛️強制徵收令】降為原價 1.1 倍徵收 Lv.2 以下地產、【📈租金翻倍券】延長至 5 回合＋預支 $600、【🚫強制封店貼條】延長至 4 回合＋開罰 $600、【🥊喆威鐵拳】拆房罰 $1,200、【💣實體地雷】炸雷罰 $1,200！',
        '🎴 15 張舊版雞肋事件全面對齊新經濟：迷因爆紅/愚人節(每人$500-$600)、AI資遣費(+$2,500)、老闆大餅(+$2,500)、轉生卡車(換位+$1,000)、寒冬津貼(+$1,500)、Bingo(+$2,000+道具)、翊起來嗨(全場派對紅包)、抱樹(+$1,000+免租盾)、嚕一發(大吉+$2,800且小凶不再罰站)，並同步校正全部事件卡敘述！'
      ]
    },
    {
      version: 'v7.7.0',
      date: '2026-12-09',
      title: 'v7.7 緊急修復所有道具無法使用・逆行世界限單骰與防洗發薪漏洞・新增2大世界線與洗牌袋輪轉',
      items: [
        '🔧 緊急修復「所有道具都無法使用」的嚴重 Bug：移除 js/items.js 解構賦值中重複宣告的 calcRent 導致整個道具模組載入失敗的語法錯誤，全數 34 種道具即刻恢復正常點擊與使用！',
        '🔄 逆向行駛世界規則強化：逆行世界期間全場強制改為「限投單顆骰子」（不消耗狂飆三骰卡次數），並加入嚴格防刷薪邏輯——只要逆行倒退跨越起點，之後重新正向通過起點將自動抵銷、不可重複領錢！',
        '🌀 世界線 3 回合突變全面升級：新增【🏗️ 都更建築狂潮（蓋房 7 折）】與【🎉 全民免稅狂歡（免稅＋每回合發 $400 紅包）】，並改採「不重複洗牌袋」輪轉機制，保證每 3 回合輪流體驗 5 種截然不同的特殊世界線，不再只遇到逆行！'
      ]
    },
    {
      version: 'v7.6.0',
      date: '2026-12-09',
      title: 'v7.6 道具即時觸發體驗升級：賭神護符免預開直接於賭博/轉盤/蛋黃選用・護盾與雙倍薪自動發動・3D物件生成與同步全面校驗',
      items: [
        '🍀 改善【賭神護符】使用邏輯：不必再提前於擲骰前手動開啟！只要背包內持有賭神護符，當觸發 4 大賭博事件、聚富第黃金轉盤或蛋黃 VIP 閘口時，介面將自動跳出「🍀 使用賭神護符必勝」選項，由你當下自由決定要不要用！',
        '🛡️ 改善被動型道具流暢度：【免死金牌】、【免費通行證】與【雙倍發薪券】即使留在背包未提前點擊，遇到進小黑屋／教務處／重罰事件、踩到對手地產或經過發薪日時皆會自動觸發消耗，絕不白白浪費！',
        '🍞💩 校驗並強化 3D 地板物件生成與同步：確認【被捶爆的麵包】、【臭烘烘的翔】、【香蕉皮】、【路障】、【地雷】皆精準生成於對應地塊座標，補上麵包生成即時雲端同步與換局殘留清理，並於開發者面板新增一鍵實測按鈕！'
      ]
    },
    {
      version: 'v7.5.0',
      date: '2026-12-09',
      title: 'v7.5 經濟與道具全面重製：乾坤大挪移／強力磁鐵／命運大洗牌／國王議程／查水表重做・統一茶哩王盾牌防禦連動',
      items: [
        '🔄 重製傳說道具【乾坤大挪移】：不再只是空換位置！改為自選目標互換位置＋順手洗劫對方 10% 現金（$800–$2,500）＋若對方被換到你的地產上立刻強制收租！',
        '🧲 修復並強化【強力磁鐵】：真正實裝「吸到自家地產立刻強制收租」連動！若不在自家地產，吸過來也會順手吸走對方 $600 磁力費！',
        '📜 補齊傳說道具【國王議程】3 大法案：新增「💰 全場發薪日翻倍（3 回合）」選項，與蓋房半價、過路費翻倍並列三大王室法案！',
        '🌪️ 強化傳說道具【命運大洗牌】：洗牌前免費補進 1 張新道具且發動者優先多拿 1 張＋再領 +$800 混亂紅利，發動者絕不虧本！',
        '💧 強化【查水表通報】：精準鎖定全場首富送進小黑屋 1 回合並強制補稅 $1,000 進聚富第！同步調升【信用卡盜刷】上限至 $2,800、【香蕉皮】$600、【歐兜賣】撞擊 $500，配合 $4,000/$6,000 發薪經濟！',
        '🛡️ 統一護盾連動：補齊【茶哩王盾牌】對乾坤大挪移、強力磁鐵、信用卡盜刷與查水表的完整防禦免疫！'
      ]
    },
    {
      version: 'v7.4.0',
      date: '2026-12-09',
      title: 'v7.4 精簡純淨版：移除 6 項冗餘功能・開發者模式新增全系統事件／道具／神明／增益／邏輯連動一鍵檢測引擎',
      items: [
        '🧹 精簡大廳與對局介面：正式移除「強制收購、快節奏開局、暗黑隱藏身分、資訊保密、閒置拍賣、側邊賭盤」6 項功能與對應按鈕／世界線，介面更乾淨直覺、不再有冗餘干擾！',
        '🛠️ 開發者模式大幅升級：新增【🧪 全系統邏輯連動一鍵體檢】（自動實測 37 事件、34 道具、3 位神明、10 棟蛋黃增益房、收租/付租/蓋房折數公式、3 級上限與 4 格道具欄，即時輸出綠燈／紅燈檢測報告）！',
        '👑 開發者面板新增「神明附身測試」與「蛋黃增益房一鍵租用／到期測試」，隨時一鍵驗證任意神明與 10 種蛋黃增益的實際連動效果！'
      ]
    },
    {
      version: 'v7.3.1',
      date: '2026-12-09',
      title: 'v7.3.1 全系統連動深度修復：10 大跨系統衝突與動畫同步修復・保證絕不走進蛋黃區內圈',
      items: [
        '👑 蛋黃區 100% 純抽選不進內圈：修復事件 #31（改為免費必中抽選 1 棟蛋黃增益房，棋子停留在原觸發格不進內圈）與事件 #32（改為所有租用中蛋黃房免費延長租期 +2 回合＋領補助，不再違規升級）！',
        '💎 修復蛋黃區增益未生效 Bug：修正 calcRent() 讓【💎 信義帝寶（收租+25%）】與【🌟 核心王座（收租+15%）】確實生效，並補上【🎰 皇家水晶凱旋門】賭博獲勝額外 +$500 獎金！',
        '🔥 修復豹子連發 × 天堂／地獄衝突：無論是否觸發豹子連發，外島單格結算完畢後一律先送回原主圈觸發格（除非被惡魔鎖鏈送進小黑屋，則乖乖留在小黑屋），絕不再卡外島！',
        '🎥 修復多人連線動畫與標示同步：遠端重播補傳第 3 顆骰子參數（狂飆三骰卡全場同步看 3 顆骰子），並於全場重繪保留蛋黃區「(租X回)」剩餘租期標示！',
        '🛡️ 修復拆房與破產誤觸蛋黃房＋地獄隨機詛咒金額一致：剪頭髮、哲維的拳頭、地獄拆屋與破產變現全面排除租用中的蛋黃房，地獄隨機詛咒統一扣款與播報為 $800！'
      ]
    },
    {
      version: 'v7.3.0',
      date: '2026-12-09',
      title: 'v7.3 蛋黃區增益租用房產重製・天堂地獄必進隨機觸發即返主格・移除白紅線與外島強光並強化主圈入口特效',
      items: [
        '👑 黃金蛋黃區全面重製為「10 棟增益型租用房產（最高 Lv.1、不可蓋房）」：踩中主圈 4 處 VIP 閘口可付 $300（65% 機率／賭神護符必中）隨機抽取 1 棟尚未出租的蛋黃建築，自由選擇租用 3 回合或 5 回合（9 折），獲得「收租+25%／付租-25%／蓋房75折／每回合領股息／發薪+$1,500／每2回合送道具／免稅」等強力平衡增益；租約到期自動結束增益並歸還可抽選池！',
        '👼😈 天堂與地獄改為「必定進入＋隨機觸發一格即返回主格」：踩中主圈天堂或地獄入口時必定傳送並隨機觸發外島 5 格之一，結算完畢後立即送回原主圈入口格並結束當前回合，節奏更俐落！',
        '🎨 中庭與外島視覺大清理：徹底移除蛋黃區連接主圈的 4 條白紅大道，並移除天堂地獄的過強光柱與能量橋；改在主圈的天堂入口、地獄入口與 4 處蛋黃 VIP 閘口地塊本身加上高辨識度 3D 專屬旋轉光環與浮空徽章，一眼就能認出！'
      ]
    },
    {
      version: 'v7.2.0',
      date: '2026-12-09',
      title: 'v7.2 全面修復與體驗大升級：地契同步3級制・下方動態即時同步・定期全服空投道具・世界線保證輪轉・事件懲罰減負・豹子與神明不重複扣錢',
      items: [
        '📜 修復地塊詳情與地契不同步（不再顯示舊版 5 級）：徹底統一 3 級制（Lv.0–Lv.3）租金與升級費公式，點選 3D 地塊、面板與購買視窗看到的金額 100% 一致！',
        '📢 修復下方動態不同步：renderHUD() 即時同步最新戰報快訊與目前行動玩家位置標示，單機與線上全體玩家畫面完全同步！',
        '🎁 新增全服定期道具空投規則：開局第 1 回合＋第 4、7、10 回合全體發放隨機道具；第 11 回合起每 2 回合（第 12、14、16…回合）全體空投補給！',
        '🗺️ 實質增加棋盤「事件格」與「道具補給格」數量：60 格大星環擴充至 8 格命運事件＋6 格道具補給站（32/40 格地圖同步增加），每走 4 格就能抽卡或拿道具！',
        '🌀 修復世界線 3 回合輪轉與逆轉世界線：保證每 3 回合必切換為「不同」世界線（逆轉世界線結束後保證恢復順時針正著走），並以醒目播報卡通知全場！',
        '🎲 修復豹子連發與神明／小黑屋／教務處衝突：豹子額外行動不再重複觸發窮神／衰神扣錢或提前消耗護盾，免死金牌可 100% 擋掉事件送小黑屋！',
        '💸 全面減輕懲罰與稅金壓力：大幅下修負面事件扣款與稅金上限，並讓高扣款事件受「🛡️ 免死金牌」保護！'
      ]
    },
    {
      version: 'v7.1.1',
      date: '2026-12-09',
      title: '大廳規則開關深度邏輯修復：快節奏開局公平配地・拍賣防自抬價・逆轉世界線蛋黃區正常出場',
      items: [
        '⚡ 修復「快節奏開局」兩大 Bug：改為僅從主圈普通／高級地產中公平配發 2 塊空地（排除黃金蛋黃區與傳奇地王），且不再預先標記 boughtAny，徹底避免與「🎭 暗黑隱藏身分（寄生蟲）」衝突！',
        '🔨 修復「8 秒快閃拍賣」自己幫自己抬價的 Bug：當你已經是目前最高出價者時，按鈕自動鎖定為「✅ 你目前為最高出價者」，防止誤點坑自己！',
        '🌀 修復「逆轉世界線」可能卡死在蛋黃區的 Bug：蛋黃區紅金通道口強制出場改為順／逆時針皆生效，逆轉世界線也能順暢返回主圈！'
      ]
    },
    {
      version: 'v7.1.0',
      date: '2026-12-09',
      title: '徹底鎖定建築上限3級・豹子再行動一次（單回合限一次）・開局每人贈送隨機道具・富豪榜雙顯示現金與總財產・深度Bug修復',
      items: [
        '🏰 徹底修復建築仍可蓋到 5 級的 Bug：修正 upgradeTile() 上限為 Lv.3、同步更新地契卡滿級租金顯示與開發者壓力測試，確保全場最高就是 Lv.3 滿級奇觀！',
        '🎲 新增「豹子再行動一次（單回合限一次）」：擲出雙骰相同點數（或三骰全同）時，本回合事件結算完畢後可立刻再擲一次骰子（單回合最多觸發 1 次，若進小黑屋／教務處則取消）！',
        '🎁 開局福利：所有玩家開局立即隨機獲得 1 個非詛咒策略道具，第一回合就能開玩！',
        '🏆 富豪榜資訊升級：清楚同時顯示每位玩家的「💰 當前現金」與「📊 總資產」，一眼看穿誰有現金流、誰是房產大戶！',
        '🔧 深度 Bug 健檢修復：修復 v7.0.0 中【🛡️ 免死金牌】未能成功攔截 sendToJail() 與 sendToOffice() 的簽章漏接問題，現在能 100% 正確抵擋進小黑屋與教務處！'
      ]
    },
    {
      version: 'v7.0.0',
      date: '2026-12-09',
      title: 'v7.0 經濟與機制全面大改版：發薪日+$4,000/+$6,000・3級房產奇觀・聚富第黃金轉盤・4大賭博事件・6種新道具・嚴格落點觸發',
      items: [
        '💰 發薪日大幅加薪＋落後者逆轉補助：經過發薪日改為 +$4,000、精準踩到直領 +$6,000！若落後首富超過 40% 且居末位，過起點額外加發 +$1,500 逆轉補助！',
        '🎡 聚富第全新「黃金轉盤」領獎（20%–60% 比例制）：不再一次掏空金庫！轉盤依機率帶走 60%(10%)／50%(15%)／40%(25%)／30%(30%)／20%(20%)，領完低於 $1,000 自動補底，搭配【🍀 賭神護符】可直接鎖定最高 60%！',
        '🏰 房產精簡為「3 級制」＋買地可選直接蓋 Lv.1：Lv.3 直接進化為最華麗的滿級奇觀模型＋雙層光環＋★★★三星！同步重設 4 階級地塊升級費與過路費，對局節奏更爽快！',
        '🎰 新增 4 張「賭博互動事件」（總計 37 事件）：地下德州撲克、莊家比大小、幣圈高倍合約、皇家幸運輪盤，自由選擇下注金額或見好就收！並大幅增加棋盤上的事件與道具格密度！',
        '🎒 道具欄擴充為 4 格＋新增 6 種策略道具（總計 34 道具）：🎲狂飆三骰卡（3回合3顆骰子同步演出）、💰雙倍發薪券、🍀賭神護符、🛡️免死金牌、🎁暴富盲盒、🧲聚富第抽水機！',
        '📍 嚴格「最終落點」觸發機制：神明附身、天堂／地獄傳送門、黃金蛋黃區閘口（-$300、65% 機率入場）全面改為最終落點才觸發；在蛋黃區移動時只要碰到紅金通道口即強制返回主圈！'
      ]
    },
    {
      version: 'v6.7.1',
      date: '2026-12-09',
      title: '修復畫面發白過曝變淡問題・還原飽滿鮮豔 3D 色彩',
      items: [
        '🎨 徹底修復 v6.7.0 畫面發白、顏色變淡的問題：移除導致高光褪色發白的 ACESFilmicToneMapping 與過度疊加的三重光源，還原飽滿鮮豔的標準 3D 色彩與自然對比度！',
        '☀️ 重新校準設定面板的 3 段「畫面亮度（柔和／明亮／超亮）」：改為精準微調主光源與環境光強度，提亮時依然保持色彩濃郁不發白！'
      ]
    },
    {
      version: 'v6.7.0',
      date: '2026-12-08',
      title: '畫面亮度全面提亮・畫質體驗優先／性能優先切換・設定面板常駐不自動關閉',
      items: [
        '☀️ 徹底改善畫面偏暗問題：全面調亮 3D 半球天光、環境光、主光源與曝光度（預設提升至明亮通透等級），並於設定面板新增 3 段「畫面亮度（柔和／明亮／超亮）」即時微調！',
        '⚡ 新增明確「✨ 畫質體驗優先」vs「🚀 性能流暢優先」vs「🔋 極致省電」三段切換按鈕，依手機或電腦需求一鍵切換並自動記憶！',
        '⚙️ 重製「設定面板（⚙️ 更多選項）」：改為常駐式分區面板，點擊任何開關或切換選項皆「即時生效且不會自動關閉視窗」，可以一口氣調完所有設定再按完成！'
      ]
    },
    {
      version: 'v6.6.1',
      date: '2026-12-08',
      title: '緊急熱修復：修復 v6.6.0 啟動無窮遞迴導致整個遊戲沒反應的 Bug',
      items: [
        '🔧 徹底修復 js/board3d.js 中 clearBoardGroupSafely() 自我呼叫造成的無窮遞迴（RangeError: Maximum call stack size exceeded），恢復正常初始化、3D 渲染與所有按鈕點擊，並完整保留 v6.6.0 所有手機降溫與護眼光影優化！'
      ]
    },
    {
      version: 'v6.6.0',
      date: '2026-12-08',
      title: '手機深度降溫優化・智慧動態幀率・柔和電影級護眼光影・三段溫控畫質模式',
      items: [
        '🧊 手機端深度降溫（大幅減少發燙與耗電）：新增「智慧動態幀率控制」（操作與動畫時維持流暢 36fps，靜止等待／看彈窗時自動降至 18fps，切到背景分頁完全暫停渲染 0% 耗電）；手機端自動停用耗電的即時陰影雙重渲染、多點光源著色器與高耗能毛玻璃 backdrop-filter，實測 GPU 負載可大降 50% 以上！',
        '🌤️ 整體畫面更柔和舒服：導入「柔光半球天光（HemisphereLight）＋ ACES 電影級色調映射」，色彩更溫潤通透不刺眼，長時間遊玩眼睛更輕鬆！',
        '⚙️ 新增「🧊 畫質與溫控模式」三段切換（⚙️ 更多選單）：【🍃 舒適降溫（手機預設・不發燙）】、【✨ 高畫質流暢（電腦預設）】、【🔋 極致省電】隨時自由切換並自動記憶，同步加入換局 GPU 顯存自動釋放機制！'
      ]
    },
    {
      version: 'v6.5.0',
      date: '2026-12-08',
      title: '外圈60格Lv.5建築材質精修・自動跟隨鏡頭開關・天堂地獄發光能量傳送橋與光門',
      items: [
        '🏢 外圈主環 Lv.5 建築材質與燈光全面精修：將原本深暗方塊辦公樓升級為「冰藍玻璃帷幕＋香檳金角柱＋樓頂黃金尖塔」摩天大樓，並為所有外圈滿級建築加上屋頂暖金角飾與雙層發光光環，與蛋黃區奇觀完美協調！',
        '🎥 新增「自動跟隨鏡頭開關（🎥 跟隨）」：於右側鏡頭列隨時一鍵切換開／關（自動記憶偏好）；開啟時每回合自動平滑跟隨當前操作者移動，拖曳畫面可暫時自由觀看！',
        '🌉 天堂聖殿與地獄魔堡新增「3D 發光能量傳送橋＋旋轉傳送光門」：主圈入口與左右巨型浮空島之間架起黃金聖光橋與烈焰熔岩能量橋，搭配雙端旋轉傳送光門與流動能量光點，儀式感拉滿！'
      ]
    },
    {
      version: 'v6.4.0',
      date: '2026-12-08',
      title: '蛋黃區專屬奢華奇觀建築・動態跟隨鎖定鏡頭・天堂地獄超大化與地塊大間距展開',
      items: [
        '🏰 全面升級「黃金蛋黃區」3D 進化建築：告別普通黑方塊！為 8 塊蛋黃地王量身打造 3 大頂級皇室奇觀造型——【👑 白玉鎏金巴洛克皇宮】、【🚀 香檳金水晶雙子摩天塔】、【💎 鑽石螺旋水晶巨塔】，每一棟升級到 Lv.5 都極致奢華！',
        '🎥 徹底改善定位鏡頭邏輯（即時動態跟隨）：點擊頂部【輪到：玩家X】或右側【👁️ 當前】／【📍 找我】後，鏡頭將真正鎖定並「即時跟隨移動中的角色」平滑穿梭全場（點「當前」還會於換回合時自動切換跟隨下一位操作者），手動拖曳或點全景即刻解除鎖定！',
        '👼😈 天堂與地獄浮空島面積再翻倍（半徑擴至 14.2）並大幅外移：徹底杜絕與主圈建築重疊！5 塊領域地塊均勻展開於寬闊的外圍環形大道（半徑 10.2），完全避開中央神殿金柱與黑曜尖塔，再也不會坨成一團！'
      ]
    },
    {
      version: 'v6.3.0',
      date: '2026-12-08',
      title: '中心區皇家庭園大改版：碧水護城河・零遮擋弧形鎏金銘文・四大主題微縮庭園造景',
      items: [
        '🌊 新增「皇室碧水護城河」：環繞中央發財樹白玉廣場打造波光粼粼的碧藍護城水環，搭配白玉石欄與金邊浮雕，質感瞬間提升！',
        '✨ 徹底解決文字被道路遮擋：改為沿著護城河與蛋黃大道之間的純淨環形石台繪製「弧形鎏金銘文（★ 踩到就翻臉 3D ★ / ★ MONOPOLY 3D ★）」，100% 絕不被任何道路或地塊壓到！',
        '🌸 新增「四大皇家庭園造景」填滿中庭四象限：歐式噴泉花壇⛲、和風櫻花林池🌸、黃金星辰紀念碑⭐、湖畔涼亭林蔭🏡，搭配暖石林蔭大道與路燈，徹底告別空曠死綠草地！'
      ]
    },
    {
      version: 'v6.2.0',
      date: '2026-12-08',
      title: '中心區美術全面重製：大理石鎏金蛋黃大道・歐式皇家中央公園造景・徹底修正穿心紅線',
      items: [
        '🎨 徹底重製中心區 3D 美術：移除刺眼的亮紅細線，改建為高質感「象牙白大理石＋香檳金邊框」的環形蛋黃區大理石大道與 4 條放射狀林蔭大道，並修正接駁算法（自動連接最近蛋黃地塊），徹底消除紅線橫穿中庭的雜亂感！',
        '🌳 新增皇家中央公園造景：發財樹與雙牌庫改置於雙層大理石圓形廣場上，蛋黃區與外圈之間的綠地補上柔和草坪層次、對稱景觀樹群與暖金歐式庭園路燈，告別單調大片純綠草地！',
        '✨ 重排中庭浮雕文字位置：將「踩到就翻臉 3D」與「MONOPOLY 3D」改為精緻香檳金石雕質感，精準置於南北開闊草坪區，絕不與任何道路或地塊重疊！'
      ]
    },
    {
      version: 'v6.1.0',
      date: '2026-12-08',
      title: '蛋黃區平衡與3張專屬事件・天堂地獄聚富第3D光影特效與全景視角調校・手機橫豎屏終極排版精修',
      items: [
        '👑 黃金蛋黃區數值優化＋新增 3 張蛋黃區專屬事件卡（總計 33 事件）：調降蛋黃地王入手門檻（$3,200–$4,600，租金倍率提升至 ×1.60），通行費降至 $250、VIP 邀請機率提高為 40%／65%；新增【👑 蛋黃區直達專車】、【🏗️ 蛋黃區都更暴漲】、【💎 蛋黃區豪宅稅稽查】三張專屬事件！',
        '✨ 天堂／地獄／聚富第 3D 光影再升級＋全景視角完美校準：天堂新增聖光光柱與旋轉聖環、地獄新增脈動熔岩紅光與上升火星粒子、聚富第新增暖金光柱與盤旋招財金箔；全景鏡頭距離同步擴張，整座星環與左右巨型浮空島一覽無遺！',
        '📱 手機橫屏／豎屏最後一輪排版精修：優化 7 顆鏡頭按鈕（含「👁️ 當前」）的緊湊排版與安全區間距，全面強化小螢幕觸控熱區與字體可讀性！'
      ]
    },
    {
      version: 'v6.0.0',
      date: '2026-12-08',
      title: 'v6.0 黃金蛋黃區紅線內圈大改版・天堂地獄巨型聖殿・黃金聚富第・移除黑地毯・棋子模型完整生效',
      items: [
        '👑 全新「黃金蛋黃區」紅線內圈與 4 條紅金專線橋樑：中庭環繞發財樹新增 10 格頂級蛋黃區地塊（含 8 塊 1.5 倍租金蛋黃地王＋2 格免稅紅利站）！經過主圈 4 處閘口時依「基礎 35%／資產達標 55%」機率獲發 VIP 邀請函，可自由選擇付 $300 切入蛋黃區搶地王！',
        '👼😈 天堂與地獄浮空島全面巨型化（面積擴大 2.5 倍）：升級為 8 柱黃金大教堂聖殿與 8 尖塔火山熔岩魔堡，天使與惡魔守護神等比例放大 1.55 倍，氣勢翻倍！',
        '🏯 「聚富第」豪門莊園全面黃金化升級：擴建三層金頂聚寶宮殿，大門兩側堆滿 3D 金磚山與溢出金幣堆，屋頂懸浮旋轉巨型黃金錢幣徽章，滿滿招財豪氣！',
        '🌿 移除中庭黑色大地毯：保留透明底高對比鎏金「踩到就翻臉 3D MONOPOLY 3D」字體直接映於翠綠草坪上，視覺更清爽開闊！',
        '♟️ 確保 4 款 3D 棋子模型（經典立牌／潮玩方塊／可愛人形／皇冠棋座）於單機與線上開局皆 100% 正確生成，並修正選單圖鑑數字為 (30事件/28道具)！'
      ]
    },
    {
      version: 'v5.6.2',
      date: '2026-12-08',
      title: '修復局內 3D 棋子模型沒有變化的 Bug',
      items: [
        '♟️ 徹底修復開局時 buildInitialState() 漏傳 pawnStyle 欄位導致全體玩家退回「經典立牌」的問題，現在【🧊 潮玩方塊】、【🧍 可愛人形】、【👑 皇冠棋座】皆會在局內正確生成並同步！',
        '🔄 同步加上 3D 棋子樣式變更自動重建機制（syncPlayers），確保單機與線上房間切換棋子樣式都能即時生效！'
      ]
    },
    {
      version: 'v5.6.1',
      date: '2026-12-08',
      title: '緊急熱修復：修復所有按鈕點擊失效與線上心跳變數錯誤',
      items: [
        '🔧 徹底修復 v5.6.0 載入時因 js/network.js 遺漏 updateMyPawnStyle 函式定義，導致腳本初始化中斷、所有按鈕點擊失效的致命 Bug！',
        '📡 同步修復線上心跳偵測與房主踢人函式中誤用 myUid 的變數名稱（統一修正為 clientId），確保線上連線與斷線託管完全正常！'
      ]
    },
    {
      version: 'v5.6.0',
      date: '2026-12-08',
      title: '護眼低眩光圖鑑重製（稀有度篩選＋排序）・4款3D棋子模型自由切換（頭像專屬鑲嵌位置）',
      items: [
        '👁️ 圖鑑全面改為「護眼低眩光暖色配色」：移除刺眼純白字與高飽和紫橘漸層，改用暖米白標題（#ede6d6）與柔灰藍內文（#c7d0df）搭配深霧藍底卡；新增「稀有度篩選列（全部／傳說／史詩／稀有／普通）」並依稀有度自動排序！',
        '♟️ 全新 4 款 3D 棋子模型自由選擇（單機與線上皆可自訂並同步）：【♟️ 經典立牌】、【🧊 潮玩方塊】（頭像直接顯示於方塊正面與頂面螢幕）、【🧍 可愛人形】（3D 立體小人，頭像精準呈現於頭部正前方臉龐）、【👑 皇冠棋座】（西洋棋國王＋黃金皇冠，頭像鑲嵌於棋身正面圓形徽章）！'
      ]
    },
    {
      version: 'v5.5.1',
      date: '2026-12-08',
      title: '修復遊戲結束無法返回大廳・新增一鍵「生成戰報圖片卡」下載與分享按鈕',
      items: [
        '🔧 徹底修復遊戲結束點擊「結束並返回大廳」卡住回不去大廳的 Bug（修復 returnToLobby() 在 state 清空後誤讀 state.mapTheme 導致拋出例外，並加上網路例外防護）！',
        '🖼️ 結算榜單新增「🖼️ 生成戰報圖片卡」按鈕：一鍵自動繪製高解析度精美 PNG 戰報卡（含冠亞季軍頒獎台、全體玩家趣味稱號與完整收租／事件統計），支援一鍵下載 PNG、手機長按存相簿與直接分享給群組！'
      ]
    },
    {
      version: 'v5.5.0',
      date: '2026-12-08',
      title: '地產面板重製（簡潔歸屬列表＋抽拉詳細卡片）・終極嚴格回合交棒與全動畫同步修復',
      items: [
        '📋 全新「地產面板」顯示邏輯：首層單純清爽展示「地塊名稱 → 地主彩色徽章」（支援一鍵篩選「全部 / 我的地產」）；點擊任一地塊即可展開專屬「抽拉詳細卡片」，檢視階級、等級、過路費、下級蓋房費，並支援「📍 3D 定位」、「📜 完整地契」與銀行抵押／贖回！',
        '🔒 終極修正回合交棒順序：徹底將「切換下一位玩家與推送雲端」移至所有 3D 動畫、2D 全屏特效與播報閱讀緩衝完全結束之後，杜絕下一位玩家（含線上與 AI）搶跑重疊！',
        '🎞️ 動畫計數器統一管理（active2DFxCount + runningAnimations）：確保 2D 徽章、3D 光柱、蓋房進化與抽卡洗牌全數播完才放行交棒！'
      ]
    },
    {
      version: 'v5.4.0',
      date: '2026-12-08',
      title: '第三階段大成：全30事件＆28道具專屬同步動畫・超震撼開局高空俯衝・銀行抵押贖回・斷線10秒自動託管與房主踢人',
      items: [
        '🎆 全 30 張事件卡與全 28 種道具皆配備專屬 3D＋2D 主題動畫（含光柱、衝擊波、金幣弧線、專屬粒子與震動），全場玩家同步觀看，並嚴格等待動畫播完才會交棒下一位！',
        '🎬 修復並大幅強化開局 3D 高空俯衝運鏡：從正上方高空 180° 螺旋俯衝至星環棋盤（單機、房主與線上成員進場皆同步演出）！',
        '🏦 新增「銀行地產抵押與贖回系統」：在右側「📋 面板 → 地產」中可隨時將自家空地抵押換取 50% 救命現金，日後付 60% 贖回恢復收租！',
        '📡 新增「線上斷線 10 秒自動託管＋房主踢人」：線上成員每 5 秒自動回報在線狀態，大廳房主可一鍵踢除離線成員；對局中若有玩家斷線超過 10 秒，房主將自動代打託管不卡局！'
      ]
    },
    {
      version: 'v5.3.1',
      date: '2026-12-08',
      title: '嚴格單回合完全結算鎖・真正可見的開局3D電影運鏡・徹底消除播報與擲骰重疊混亂',
      items: [
        '🔒 嚴格單回合完全結算鎖（turnEnding Barrier）：加入防重複結算鎖與 3D 動畫完成等待機制（waitForAnimations），必須等當前玩家的買地、蓋房、事件與所有動畫完全播完，並清空舊播報卡後，才會正式交棒給下一位玩家！',
        '🎬 修復開局 3D 電影環繞運鏡沒出現的問題：改由獨立 2.1 秒高空 150° 環繞俯衝動畫＋開局徽章驅動，且完整播完開局運鏡後才開始第一回合擲骰（手動拖曳可隨時跳過）！',
        '✨ 消除播報卡與擲骰舞台重疊：啟動全場立體擲骰舞台時自動收起上一回合殘留播報，畫面乾淨零遮擋！'
      ]
    },
    {
      version: 'v5.3.0',
      date: '2026-12-08',
      title: '第二階段視聽精品化：開局3D電影運鏡・棋子彈跳擠壓微動畫・三大皮膚專屬BGM・分級收租音效・一鍵模式預設',
      items: [
        '🎬 開局 3D 電影環繞運鏡（Intro Flyover）：進入棋盤時鏡頭從高空環繞星環俯衝至全景視角，手動拖曳可隨時中斷接管！',
        '✨ 棋子跳躍微動畫升級：加入「蓄力擠壓與拉伸（Squash & Stretch）」彈性形變與落地微塵粒子，每個跳步更有生命力！',
        '🎵 三大地圖皮膚專屬 BGM：經典城鎮（派對爵士）、賽博霓虹（合成器電音）、修仙仙界（五聲音階古箏旋律）各自擁有獨立循環主旋律！',
        '💰 動態分級收租音效：小額銅板、中額刷卡、破千天價過路費自動播放「收銀機＋警報重音」，一聽就知道誰大失血！',
        '⚡ 大廳新增「一鍵開局模式預設」：提供【⚡ 15分鐘極速局】、【😈 純互害修羅場】、【🏗️ 硬核房產大亨】三種玩法一鍵套用！'
      ]
    },
    {
      version: 'v5.2.0',
      date: '2026-12-08',
      title: '第一階段重構：獨立 js/items.js 道具模組＋一口氣新增 12 種全新策略／互害道具！',
      items: [
        '🧩 底層架構解耦：將所有道具執行邏輯抽離為獨立模組 js/items.js（ITEM_ENGINE），大幅降低 game.js 複雜度，未來擴充零風險！',
        '🎒 道具庫大擴充（總計 28 種）：全新實裝 12 種高策略與派對道具——🎲遙控骰子、🧲強力磁鐵、🔄乾坤大挪移、🛡️免費通行證、💳信用卡盜刷、📈租金翻倍券、🚧強制封店貼條、🔨免費違建包、📜強制徵收令、🍌滑溜香蕉皮（附 3D 實體模型）、📢查水表通報、🌪️命運大洗牌！',
        '🔍 同步更新圖鑑與「🛠️ 開發者模式 → 全道具自動巡檢」，一鍵驗證全部 27 種可使用道具！'
      ]
    },
    {
      version: 'v5.1.0',
      date: '2026-12-08',
      title: '全程式碼全面除錯：徹底修復走 4 步卡死・防卡死保護機制・事件與地圖編輯器修正',
      items: [
        '🐛 徹底修復「擲出 4+3 走 4 步卡住不動」的致命 Bug：補回經過第 4 格天使聖域入口時遺失的 askRealmPortalChoice()、grantRealmTitle() 與 askBranchChoice() 函式，並修復岔路分支 segFrom 未定義錯誤！',
        '🛡️ 全面加上防卡死保護：將整個擲骰與移動流程納入安全例外保護（try/catch），確保任何狀況都不會鎖死 isBusy 導致整局卡住。',
        '🔧 同步修復多處邏輯細節：修正事件 #13/#14 移動時避免誤闖外環領域、事件 #17 改為完整等待飛入小黑屋動畫、事件 #12/#25 加上 25 秒防掛機倒數並修正金額文字一致、清理重複的看門狗排程、支援 60 格地圖編輯器！'
      ]
    },
    {
      version: 'v5.0.0',
      date: '2026-12-08',
      title: 'v5.0 精品大進化：波光海面與3D動態天氣・飄浮金錢與震動手感・3D表情氣泡・最後3回合衝刺・行動預覽線・戰報稱號牆',
      items: [
        '🌊 3D 環境大升級：新增動態波光海面貼圖與島嶼浪花環、夜景繁星天空，以及 3D 動態天氣粒子系統（又是一年冬飄雪❄️、雅玲威壓／地獄閃電暴雨⛈️、雙倍通膨／最後衝刺黃金粒子雨✨）！',
        '💥 遊戲手感全面強化：每次收租、領薪、繳稅或罰款皆會從角色頭頂彈出「3D 飄浮金錢數字 (+$/-$)」；踩地雷、拆屋、聚富第大爆發與破產瞬間加入「微幅鏡頭震動 (Camera Shake)」！',
        '😂 派對互動升級：吐槽選單新增 6 顆 3D 即時大表情（😂😱😡💸🙏🔥），點擊直接從棋子頭頂彈出並同步全場；回合制倒數「🔥 最後 3 回合」自動進入熱血衝刺模式（BGM 加速＋過路費 ×1.5＋黃金雨）！',
        '🎯 行動預覽弧線：擲出點數起跳前，3D 棋盤會先劃出發光金色預覽弧線標示落點，戲劇張力拉滿！',
        '🏅 可截圖分享的戰報稱號牆：結算時自動依本局表現頒發趣味個人成就稱號（收租吸血鬼、慈善大善人、小黑屋VIP、教務處常客、踩翔大王、道具狂魔、事件磁鐵等）與完整數據！'
      ]
    },
    {
      version: 'v4.1.0',
      date: '2026-12-08',
      title: '全場焦點立體擲骰舞台・一鍵移至當前操作者視角・大氣景深美化',
      items: [
        '🎲 全新「全場焦點立體擲骰舞台」：不論你的鏡頭正在看哪個角落，只要有人擲骰（含 AI 與線上對手），畫面中央立刻浮現高質感立體雙骰翻滾與精準落點特寫（含操作者頭像、紅點 1/4 骰面與豹子總點數加粗揭曉），全場人人一眼看清！',
        '👁️ 新增「移至當前操作者視角」雙入口：右側鏡頭列新增【👁️ 當前】按鈕，且點擊頂部中央【輪到：玩家X】橫幅也能直接將鏡頭平滑飛向正在行動的玩家並打出金色定位光波，再也不怕找不到人！',
        '✨ 3D 場景光影微調：新增柔和遠景大氣霧效與精準角色位置衝擊波定位，整體立體層次更像精緻獨立遊戲。'
      ]
    },
    {
      version: 'v4.0.0',
      date: '2026-12-08',
      title: 'v4.0 動畫流暢度大優化・8大主題專屬高等級進化建築模型',
      items: [
        '⚡ 徹底解決動畫卡頓：新增地塊貼圖、3D 建築與看板狀態快取（不再重複重繪 60 張高解析貼圖）、修復 GPU 貼圖記憶體洩漏、共用粒子幾何體並加入平滑緩動曲線，手機與電腦皆如絲般流暢！',
        '🏛️ 告別千篇一律的方塊底座！依照每塊地的原始主題，量身打造 8 大風格專屬高等級進化建築（🍜 夜市美食燈籠樓、🌿 空中花園生態塔、🏢 玻璃帷幕摩天樓、🌆 賽博全息霓虹塔、🏰 哥德暗黑尖塔、🏯 多層飛簷修仙寶塔、🌊 碧海白玉水晶宮、👑 黃金穹頂帝王殿），每一塊地升到 Lv.5 都是獨一無二的奇觀！'
      ]
    },
    {
      version: 'v3.9.0',
      date: '2026-12-08',
      title: '蓋房顯示方案B實裝：後方專屬3D地標動態升級進化・地塊表面100%零遮擋',
      items: [
        '🏙️ 全面啟用「方案 B：後方專屬 3D 地標動態升級進化」：蓋房時不再將房屋堆在地塊中央，地塊表面 100% 淨空，棋子、神明、路障、地雷與臭烘烘的翔皆完全不被遮擋！',
        '✨ 逐級進化視覺（Lv.1 → Lv.5）：每次升級會直接將該地塊後方的專屬 3D 地標向上抬升加蓋樓層（含地主代表色發光基座、亮燈玻璃窗陣列、黃金柱飾，Lv.5 滿級更會進化為帶旋轉黃金皇冠光環的帝國巨塔）並伴隨升空成長與金光粒子特效！'
      ]
    },
    {
      version: 'v3.8.0',
      date: '2026-12-08',
      title: '剛買地立即詢問蓋房（限1次）・遊戲內長按地塊看詳情（移除遊戲內編輯）',
      items: [
        '🏗️ 買地蓋房流程優化：剛買下空地的當下回合，若現金足夠會立即彈出對話框詢問是否順手蓋第 1 棟房（Lv.1），並嚴格維持「一回合在該地最多蓋 1 次」的平衡規則！',
        '👆 遊戲中改為「長按地塊（0.45 秒）」查看完整詳細資訊（含地主、Lv.0–Lv.5 租金表、下級蓋房費、該格神明／陷阱／玩家清單），避免滑動拖曳時誤觸彈窗！',
        '🔒 移除遊戲進行中的地塊圖片與地名編輯功能，改為僅限「開房前的大廳地圖編輯器」內統一修改。'
      ]
    },
    {
      version: 'v3.7.0',
      date: '2026-12-08',
      title: '大冰奶發威新增3D「臭烘烘的翔」實體模型與強制佔格詛咒道具',
      items: [
        '💩 大冰奶發威新增超有梗效果：退後 3 格後，會在停下的該格留下一坨真實 3D 建模的【臭烘烘的翔】（三層螺旋＋飄動綠臭氣＋浮空標籤），全場同步可見！',
        '🤢 強制拾取與佔格詛咒：下一個踩到或經過該格的玩家會自動拾取【💩 臭烘烘的翔】並強制佔據 1 欄道具槽；若道具欄已滿，將強制隨機丟棄 1 個現有道具！',
        '🚶 35 格自動消散：期間無法使用也無法丟棄，道具槽即時顯示剩餘步數，須累積行走滿 35 格後臭味散去才會自動消失！'
      ]
    },
    {
      version: 'v3.6.0',
      date: '2026-12-08',
      title: '全螢幕完美對齊修正・中庭3D蓋牌事件/道具牌庫＋抽卡塞回洗牌動畫・全場即時同步演算法',
      items: [
        '⛶ 徹底修復全螢幕對齊問題：全面改用 100dvw × 100dvh 動態視窗基準並監聽 fullscreenchange／orientationchange／visualViewport，全螢幕時自動歸正縮放偏移，上下左右完美貼齊無黑邊！',
        '🎴 場地中央新增「3D 蓋牌事件卡庫」與「3D 蓋牌道具卡庫」實體模型：每當有人觸發抽卡，牌庫頂張會真實飛出翻牌揭曉，接著飛回塞進牌庫中並演出「3D 分牌打亂洗牌」動畫與洗牌音效！',
        '⚡ 全面重構多人動畫即時同步引擎：擲骰、逐格移動、抽卡洗牌、進小黑屋／教務處、使用道具與事件特效全面改為「動作開始前立即推送＋遠端動畫佇列」，不再等操作者整回合結束其他人才看到！'
      ]
    },
    {
      version: 'v3.5.0',
      date: '2026-12-08',
      title: '修復3D棋子重疊與飄浮・全面精修手機橫屏／豎屏零遮擋UI',
      items: [
        '♟️ 徹底修復 3D 棋子顯示問題：縮小精緻立體棋座並加入連接頸柱，頭像與名稱牌緊貼底座不再飄浮錯位；新增「同格多人智慧分散站位」（1 人置中、2–4 人整齊 2×2 方陣、5 人以上環形排開），徹底告別 4 顆棋子疊成一坨大餅！',
        '📲 精修手機橫屏 UI：精簡頂部右側多餘按鈕（次要設定統一收進「⚙️ 更多」）、底欄壓縮為俐落單行掌機控制條、右側鏡頭列改為緊湊不撞底，徹底消除與棋盤及招牌的遮擋！',
        '📱 精修手機豎屏 UI：拉開頂部「輪到誰」與播報卡的間距、抬高右側鏡頭列與吐槽鈕避開底部快訊條，全畫面整齊零重疊！'
      ]
    },
    {
      version: 'v3.4.1',
      date: '2026-12-08',
      title: '支援 iPhone / Android PWA 真全螢幕安裝與全螢幕按鈕彈窗引導',
      items: [
        '📱 新增 PWA 全螢幕設定檔（manifest.json＋iOS apple-mobile-web-app-capable），透過「加入主畫面」開啟即可享有 100% 無 Safari 網址列的真全螢幕體驗！',
        '⛶ 修復 iPhone Safari 點擊「⛶ 全螢幕」看似無反應的問題：iOS 系統不允許網頁按鈕直接隱藏網址列，現在點擊會直接彈出清晰圖文教學視窗，Android 與電腦版則支援一鍵即時切換全螢幕。'
      ]
    },
    {
      version: 'v3.4.0',
      date: '2026-12-08',
      title: '修復猜拳卡死 Bug・頭像庫支援刪除照片・新增一鍵全螢幕・平衡每次蓋房上限 1 級',
      items: [
        '🔧 徹底修復「猜拳／硬幣／比大小」對決直接卡住遊戲的 Bug（補回並強化 runInteractiveChallenge 互動引擎與防重複點擊鎖定）。',
        '🗑️ 線上頭像庫每張上傳照片右上角新增「✕ 刪除」按鈕，可即時從雲端與本機刪除不想要的照片。',
        '⛶ 新增一鍵「全螢幕」切換按鈕（大廳、遊戲頂部列與「⚙️ 更多」皆可切換），暢享完整 3D 視野！',
        '🏗️ 平衡蓋房規則：取消單次連蓋到滿等，改為「下次踩回自家地產每次最多升級 1 級」，讓經濟節奏更公平刺激！'
      ]
    },
    {
      version: 'v3.3.0',
      date: '2026-12-08',
      title: '首頁遊玩裝置切換（手機豎屏／橫屏／PC專屬UI）・雲端共享線上頭像庫',
      items: [
        '📱 首頁新增「遊玩裝置介面選擇」（📱 手機豎屏／📲 手機橫屏／🖥️ PC 電腦），自動偵測裝置並可隨時一鍵切換，徹底解決手機端頂部按鈕重疊與底欄遮擋棋盤的問題！',
        '📲 手機豎屏改為極簡單行頂欄＋超緊湊主控台（把 70% 畫面還給 3D 棋盤）；手機橫屏改為掌機式左右佈局，中央完全淨空！',
        '🖼️ 全新「線上共享頭像庫」：任何玩家上傳自訂頭像皆會自動同步紀錄至 Firebase 雲端頭像庫，下次在大廳或線上房間點選「🖼️ 頭像庫」即可直接瀏覽與一鍵選用！'
      ]
    },
    {
      version: 'v3.2.0',
      date: '2026-12-08',
      title: '修復骰完不跳購買畫面・踩回自己地產無限次連蓋・超醒目大字播報列',
      items: [
        '🔧 徹底修復骰完後不出現購買畫面的 Bug：防止多人同步回波中途打斷當前回合，並強化擲骰與踩格結算保護。',
        '🏗️ 蓋房新規則實裝：買下土地後不可立即或遠端蓋房，必須等【下次重新踩到自己的土地】才能蓋房，且踩到後可於同回合【不限次數連續升級】直至 Lv.5（只要現金足夠）！',
        '📢 超醒目大字播報升級：大幅放大底部即時快訊列（18px 亮金粗體＋發光金框＋更新跳動特效）與上方焦點播報卡，全場訊息一眼就看到！'
      ]
    },
    {
      version: 'v3.1.0',
      date: '2026-12-08',
      title: '即時同步對手擲骰與移動動畫・徹底修復多人模式買房／蓋房異常',
      items: [
        '🎲 即時同步對手擲骰畫面：改為「擲骰瞬間立即推送」與「移動路徑即時推送」兩段式同步，對手一按下擲骰，全場玩家當下立刻同步看到對方的 3D 雙骰翻滾、點數播報與逐格跳躍動畫，不再等到回合結束才補播！',
        '🏠 徹底修復多人模式買房／蓋房問題：修復 Firebase RTDB 將數字鍵 boardState 自動轉成含 null 陣列導致蓋房報錯的底層 Bug；買地與升級建築改為立即同步雲端，並鎖定「🏠 蓋房」僅於自己回合可操作，防止多人寫入互相覆蓋！'
      ]
    },
    {
      version: 'v3.0.0',
      date: '2026-12-08',
      title: 'v3.0 全面視覺重製：街機派對高對比UI・超大型全場效果播報牆・3D領地全面上色・修復多人AI不動',
      items: [
        '🎨 全面重新設計 UI 風格與配色：告別灰暗模糊毛玻璃，升級為「現代派對街機高對比風格」（實色清爽卡片、立體按壓 3D 按鈕、深藍青金主控台與高辨識度字體）！',
        '📢 超大型全場焦點播報牆：大幅放大播報卡片與字體（附 40px 大圖示與收支金額膠囊），每次購買土地、觸發事件或使用道具皆會同步向全場播報「名稱＋完整效果說明」！',
        '🤖 徹底修復多人模式 AI 不會動的問題：新增房主端 AI 自動防卡死看門狗機制，確保輪到 AI 時無論前一位是真人還是 AI 皆穩定流暢行動！',
        '🏠 買房領地歸屬權全面強化：買下地產後，整塊 3D 土地的四面側牆與底部發光邊框會直接漆成地主專屬代表色，並豎起醒目的 3D 地主領地旗幟與彩色頂部名牌條！'
      ]
    },
    {
      version: 'v2.9.0',
      date: '2026-12-08',
      title: '修復全道具失效・地塊放大1.8倍＋清新深字高對比・全60格專屬3D模型・超顯眼玩家定位',
      items: [
        '🔧 徹底修復所有道具失效的 Bug（補回遺失的 pickRandomOtherPlayer 隨機目標函式），全 15 種道具實戰與除錯巡檢 100% 恢復正常！',
        '🔍 地塊大幅放大（尺寸 2.2 → 3.0，面積放大近 1.86 倍），並重製為「清新明亮奶油底＋深邃墨藍粗體字（告別白字）」，遠近都能一眼看清地名、階級與價格！',
        '🏙️ 全面補齊全部 60 格（含 26 塊全新普通／高級／傳奇地產）專屬 3D 主題地標模型（豆漿店、洗衣坊、便利商店、夾娃娃機、鹽酥雞、手搖飲、網咖、拉麵屋台、貓咪咖啡廳、龍族溫泉、御劍駕訓班、銀河賭場、黃金歌劇院、九天真龍天宮、萬界創世神殿等）！',
        '📍 玩家棋子全面放大升級：大幅放大 3D 角色立牌、新增永久懸浮名字牌，你自己更擁有「▼ 你在這裡」超醒目金色指標＋腳下雷達光環＋右側「📍 找我」一鍵飛向自己位置！'
      ]
    },
    {
      version: 'v2.8.0',
      date: '2026-12-08',
      title: '60格超大萬界帝國星環(+26塊階級地產)・稀有度分級機率・動態硬幣/比大小對決・手機端全面重整',
      items: [
        '🏙️ 全新「60格萬界帝國超大星環」：一口氣新增 26 塊全新可買賣蓋房地產，全面區分為【普通／高級／傳奇】三階級地產（附專屬地塊徽章與收租倍率）！',
        '🎲 稀有度分級機率系統：全部 30 張事件卡、15 種道具與 3 大神明全面劃分為【普通 55%／稀有 28%／史詩 12%／傳說 5%】，並大幅降低踩事件格觸發率 (45%) 與天堂地獄領域喚醒率 (35%)！',
        '🪙 互動對決全面多元化：不再只有猜拳！新增「🪙 動態 3D 硬幣正反面翻轉」與「🎲 與系統骰子比大小」華麗互動舞台，於高額過路費對決與領域門神考驗隨機輪番上陣！',
        '😈 修復神明無限傳染：每尊厄運神明每次降臨最多傳染 1 次，且剛擺脫神明者獲得 2 回合免疫期，杜絕互相反彈！',
        '📱 手機端介面全面清爽重整＋拉長操作時間（預設 45 秒、決策彈窗 25 秒、回合交棒 2.2 秒）＋全面放慢演出節奏；大廳規則改為「🔒 僅房主可調整並即時同步給全房」；所有事件與收支播報同步全場可見！'
      ]
    },
    {
      version: 'v2.7.0',
      date: '2026-12-07',
      title: '天使＆惡魔領域專屬 3D 光柱進場特效・專屬環境音效・領域稱號系統',
      items: [
        '👼 進入【👼 天使・富豪聖域】新增專屬「聖光降臨 3D 雙層金白光柱」＋雙重擴散天使光環＋飄落金羽特效，並搭配天籟豎琴聖光進場音效與領域環境鐘聲！',
        '😈 進入【😈 惡魔・地獄熔岩域】新增專屬「業火噴發 3D 緋紅黑曜光柱」＋熔岩衝擊波＋烈焰火星特效，並搭配低沉熔岩轟鳴惡魔進場音效與地獄環境震音！',
        '🏅 新增領域對應稱號系統：踏入天使聖域獲得【👼 聖光眷顧者／👼 天使聖域貴賓】、墜入惡魔地獄獲得【😈 熔岩踏足者／😈 煉獄不死鳥】，兩邊都去過更會解鎖稀有稱號【⚖️ 神魔雙域行者／⚖️ 神魔雙修霸主】，並同步顯示於主控台、玩家面板與最終結算稱號牆！'
      ]
    },
    {
      version: 'v2.6.0',
      date: '2026-12-07',
      title: '自由拖拉不被帶離・徹底修復結束仍繼續骰・緊湊經濟重平衡・3D天使惡魔聖殿與角色模型',
      items: [
        '✋ 全新視角拖動邏輯：他人移動、狂奔或傳送時，只要你手動拖拉、旋轉或縮放視角，鏡頭絕不會把你強制拉回（自動保留自由觀看 8 秒，隨時可按「🎯 定位」回中心）。',
        '🛑 徹底修復遊戲結束後還會繼續擲骰的 Bug：導入對局序號隔離與全計時器強制清除機制（回合倒數、AI 排程、拍賣與彈窗計時器），結束後立刻完全停止行動。',
        '💸 經濟系統緊湊重平衡：預設初始資金調降為 $6,000、經過起點降為 $1,000、提高建築過路費倍率，並全面加重稅務、地獄區、地雷、事件卡與窮神／衰神懲罰，每一塊錢都更有壓力！',
        '👼😈 天使＆惡魔雙外環領域全面實體化：西側打造「天使富豪聖殿」（白玉階梯、希臘金柱＋會拍動羽翼的 3D 天使角色模型）；東側打造「惡魔地獄熔岩殿」（黑曜石岩盤、發光熔岩池、尖刺魔柱＋會拍動蝠翼的 3D 惡魔角色模型）！'
      ]
    },
    {
      version: 'v2.5.0',
      date: '2026-12-07',
      title: '獨立大廳畫面・教務處3D建築・三大新道具與新事件・系統猜拳進特殊區・真實3D垃圾桶狂奔',
      items: [
        '🖼️ 大廳與房間改為「獨立專屬畫面」，不再透出後方 3D 遊戲背景，視覺更乾淨俐落！',
        '🎒 新增 3 大爆笑道具：【喆威鐵拳】（隨機震掉對手 1 級房＋罰 $500）、【茶哩王盾牌】（2 回合茶香金盾免過路費＋免攻擊）、【咖哩大棒】（隨機把對手一棒打飛 5 格＋限單骰）。',
        '🏫 新增「3D 教務處」實體建築模型與 3 大新事件：【上課打手槍被抓到】（關教務處 2 回合且出獄首回合限單骰）、【不要打我大哥】（付 $300 換 3 折求饒盾）、【上課打遊戲被抓到】（關教務處 1 回合）。',
        '🗑️ 全面重製「抱垃圾桶跑一圈」：垃圾桶升級為真實獨立 3D 建模（桶身、掀蓋、提把、輪子），且鏡頭全程跟隨跑完一整圈，多人連線也能同步觀賞！',
        '👆 新增遊戲內「長按道具」直接查看道具效果說明；大廳拆分為獨立的「👁️ 獨立視角」與「🕵️ 資訊保密」雙開關；新增 UI 自由放大縮小（➖ / ➕ 80%–140%）。',
        '✊ 進入「👑 富豪區／🔥 地獄區」改為強制與系統猜拳決定（贏了才能進入隨機空降，輸了繼續走主圈）；聚富第獎池新增 3D 建築上方即時金額牌與頂部發光點擊詳情按鈕！'
      ]
    },
    {
      version: 'v2.4.0',
      date: '2026-12-07',
      title: '富豪區＆地獄區移至外環獨立衛星島・3D文字氣泡高解析防截斷・雲層高度優化',
      items: [
        '🏝️ 將「👑 富豪區」與「🔥 地獄區」全面移出中庭，改建於棋盤東西兩側的「外環獨立浮空衛星島」（黃金島／熔岩島），還給中央發財樹與中庭寬敞乾淨的視野！',
        '💬 重製 3D 文字氣泡渲染（1024px 高解析＋自動縮放字體＋粗外框），徹底解決「富豪區、地獄區、聚富第首富看板」文字被截斷或模糊看不清的問題。',
        '☁️ 調高天空雲朵高度並降低遮擋，不再飄過地塊與招牌正前方。'
      ]
    },
    {
      version: 'v2.3.0',
      date: '2026-12-07',
      title: '富豪區＆地獄區雙額外領域・防心算隨機空降・3D領地旗幟・2倍速除錯機器人',
      items: [
        '🔧 徹底修復 3D 圖層重疊與閃爍（橋樑移至地塊底部、路燈外移至地標外圈、傳送門光環改為外框）。',
        '👑🔥 全新雙額外獨立領域：主圈星環外新增「👑 富豪區（系統天價過路費進聚富第＋暴富分紅）」與「🔥 地獄區（多數壞事件＋少數隨機害人）」！進入額外區域會清空剩餘步數並隨機空降，徹底杜絕心算狙擊！',
        '🚩 房產歸屬超清楚：每塊買下的土地頂部印上地主彩色徽章條，並插起 3D 實體地主領地旗幟（顯示地主名稱＋Lv.等級星星）。',
        '🎲 反惡意針對：所有攻擊型道具（iPhone6、理髮卷、英文考卷、扁麵包、放鴿子）與地獄害人效果全面改為「隨機挑選除了自己以外的玩家」。',
        '🔒 修復「強制收購地產」關閉時仍可於交易面板強收的 Bug。',
        '🤖 開發者模式大升級：新增「⏱️ 時間動態開關（暫停所有倒數）」與「🤖 2倍速快速除錯機器人（支援自動巡檢全地塊/蓋房/過路費/27事件/12道具）」。'
      ]
    },
    {
      version: 'v2.2.0',
      date: '2026-12-07',
      title: '非四方格星環岔路冒險地圖・高風險高回報捷徑・真3D神明模型・卡片圖鑑・修復破產操作',
      items: [
        '🗺️ 徹底告別傳統四方格！全新「星環岔路群島」3D 特殊地圖，外圈為立體八角星環，並內建兩條「高風險高回報跨島岔路捷徑」（暴富輪盤、禁地藏寶庫、雙倍豪賭橋、地下黑市等），經過路口可自由選擇走安全主線或賭命捷徑！',
        '🧧 三大神明（財神／窮神／衰神）全面升級為「真 3D 立體模型」（財神官帽與金元寶、窮神暗黑斗篷與碎幣、衰神頭頂打雷烏雲）＋腳下發光大光環，全場超顯眼！',
        '📖 圖鑑全面改版為「收藏卡片畫廊」，支援 27 事件／12 道具／3 大神明分頁與關鍵字即時搜尋。',
        '💀 修復破產玩家仍可操作或擲骰的 Bug，破產後將鎖定操作並進入觀戰模式；同時修正事件 11 名稱為「又是一年冬別來無恙」。'
      ]
    },
    {
      version: 'v2.1.0',
      date: '2026-12-07',
      title: '開發者除錯模式・醒目收支與事件播報牆・全面放慢演出節奏',
      items: [
        '🛠️ 新增「開發者測試模式」（大廳可勾選，遊戲中亦可於「⚙️ 更多」隨時開啟）：可自由指定骰子步數、瞬移到任意格、直接觸發任一事件卡、領取任一道具、調整玩家金錢／聚富第金庫／回合數／世界線，方便完整測試所有功能！',
        '📢 全新「醒目收支與事件播報牆」：每次領薪水、付過路費、買地蓋房、繳稅、觸發事件都會在畫面上方彈出高對比大字播報卡（附帶 +$ / -$ 金額膠囊），不再錯過任何金錢流向！',
        '🐢 全面放慢動畫與回合交棒速度：拉長 3D 雙骰翻滾與停頓展示、放慢角色逐格跳躍與翻牌動畫，並於回合結束交棒前增加緩衝停頓，且支援於「⚙️ 更多」切換演出速度！'
      ]
    },
    {
      version: 'v2.0.0',
      date: '2026-12-07',
      title: 'v2.0 大改版：3D浮空島海面・四區生態街道・路障地雷・神明附身・高額過路費猜拳！',
      items: [
        '🌊 告別無聊綠平板！全面升級為「3D 浮空島＋動態波浪海面」，並支援三種地圖主題皮膚（經典萬界浮空島／南工街不夜城／熱帶海島渡假村）！',
        '🏙️ 四條街獨立生態造型（社畜柏油路、南工街紅燈籠串、異世界紫光符文、宇宙霓虹電路）＋中庭修復過曝（深翠金字清晰可見）＋繞圈迷你小火車＋3D 即時 LED 財富看板！',
        '🚧 新增《大富翁4》經典互害道具：3D 實體【三角錐路障】（強迫下一人停在原地）與【實體地雷】（踩中炸飛賠 $600 進小黑屋）！',
        '🧧 新增 3D 漫遊神明附身系統（財神／窮神／衰神）：路過自動附身 3 回合，擦身而過還能把窮神／衰神「傳染」給對手！',
        '✊✌️🖐️ 高額過路費（≥$1,000）可發動「跟他拚了！極速猜拳」：贏了過路費直接打 5 折，輸了變 1.2 倍！'
      ]
    },
    {
      version: 'v1.9.0',
      date: '2026-12-07',
      title: '全地塊專屬3D地標模型・派對BGM與混音滑桿・自由滑動視角・手機直立完整棋盤',
      items: [
        '🏙️ 每個地塊後方皆新增專屬 3D 主題地標模型（阿嬤廚房、大冰奶早餐店、畫大餅工廠、南工街燈籠宵夜攤、史萊姆牧場、魔王城、UFO 停機坪、韭菜田等），四大轉角地標（發薪日黃金銀行、小黑屋監獄、聚富第豪門莊園、強制加班摩天樓）則氣派配置於斜角更後方！',
        '🎵 新增獨立派對背景音樂 (BGM) 合成旋律，並於頂部列與「⚙️ 更多」設定中加入獨立 BGM／音效開關與音量控制滑桿。',
        '✋ 全新固定／自由滑動視角切換開關：開啟「✋ 自由」模式可直接拖曳滑動瀏覽全城每個角落與建築，隨時按「🎯 定位」平滑返回全景。',
        '📱 全面修正手機直立式畫面視野演算法，自動依螢幕寬高比拉遠鏡頭，完整顯示整張 32／40 格 3D 棋盤與後方模型不裁切！'
      ]
    },
    {
      version: 'v1.8.0',
      date: '2026-12-07',
      title: '3D中心發財樹頒獎台結算動畫・預設名稱與規則調整・修復吐槽重複發送',
      items: [
        '🏆 全新 3D 結束頒獎典禮動畫：結算時鏡頭自動拉近至中央發財樹旁，升起金銀銅 3D 頒獎台，前三名角色依序飛上獎台接受煙火與皇冠加冕，並搭配全新獎台結算視窗！',
        '👤 預設玩家名稱全面簡化為「玩家1、玩家2、玩家3、玩家4...」（包含單機與線上自動補位 AI）。',
        '⚙️ 預設開局規則調整為僅勾選「🕵️ 獨立視角與資訊保密」，其餘進階玩法預設關閉，可依需求自行開啟。',
        '💬 修復線上快捷吐槽彈幕重複發送與回波重播的問題。'
      ]
    },
    {
      version: 'v1.7.0',
      date: '2026-12-07',
      title: '3D小黑屋實體建築・高對比不反光地塊・豪華主控台・抽卡翻牌動畫・UI放大系統',
      items: [
        '⛓️ 修復小黑屋與事件卡死邏輯，並新增「3D 小黑屋實體監獄建築」（石牆鐵欄杆＋紅藍警燈），被關進去會真的飛進監獄鐵欄內！',
        '🗺️ 地塊改用無反光高對比材質＋深色標題膠囊，徹底解決電腦與手機上看不到白字的問題。',
        '🃏 購買地產、升級與事件視窗全面改版為「收藏卡片式設計」（附租金預覽、購買後餘額與趣味引言），並新增「抽事件／抽道具 3D 翻牌動畫」！',
        '🔍 新增「UI 與字體放大系統」（100% / 115% / 130%，電腦版自動預設 115%），搭配頂部中央大字回合與擲骰播報舞台。',
        '✨ 底部玩家面板全面重製為深藍鎏金豪華主控台，質感與易讀性大幅升級！'
      ]
    },
    {
      version: 'v1.6.0',
      date: '2026-12-07',
      title: '購買倒數計時・全道具與事件華麗動畫・互動式線上候戰大廳',
      items: [
        '⏱️ 新增購買地產／升級建築／強制收購 15 秒倒數進度條，超時自動放棄（進入拍賣或結束回合），徹底防掛機卡局！',
        '🎇 全面實作 10 大道具＋27 張事件卡＋3D 金幣轉移／光柱／衝擊波／表情風暴動畫，且線上多人皆可同步觀賞演出！',
        '🏠 線上房間大廳全面視覺升級：頭像即時上傳／切換、卡片式座位牆、一鍵切換「✅ 已準備 / ⏳ 等等我」狀態！',
        '🤖 多人模式支援房主手動「+ 添加 AI / 移除 AI」，且開局時若未滿 4 人會自動補滿 AI 至 4 人熱鬧開戰！'
      ]
    },
    {
      version: 'v1.5.0',
      date: '2026-12-07',
      title: '地塊高清晰視覺升級・多人同步看擲骰與移動・動態3D場景',
      items: [
        '🗺️ 地塊顯示全面升級：自動依四條街方向旋轉對齊、改用高對比色系漸層底紋與超大粗體白字外框，遠看也能一眼看清地名與地價！',
        '🎲 多人即時演出同步：現在可以即時看到其他玩家的 3D 雙骰翻滾動畫、逐格跳躍移動與鏡頭平滑跟隨！',
        '✨ 豐富 3D 動態場景：新增飄動白雲、中庭鎏金羅盤紋路、發財樹飄升金光粒子、傳送門旋轉魔法光環、夜景發光路燈、周圍景觀樹叢與當前回合角色腳下光圈。'
      ]
    },
    {
      version: 'v1.4.0',
      date: '2026-12-07',
      title: '多人連線核心重構・更新公告・返回大廳立即結束',
      items: [
        '🌐 徹底修復多人模式無法遊玩問題：改用獨立分頁識別碼（同瀏覽器開雙分頁也能正常測試雙人對戰）、修正回合權限鎖定與防計時器互搶。',
        '📢 新增遊戲版本號顯示（v1.4.0）與更新公告視窗，每次更新自動提示修改內容，也可於大廳隨時點選「📢 公告」查閱。',
        '🏠 修正「返回大廳」流程：點擊返回大廳會立刻結束當前遊戲、清除計時器並安全離開線上房間，不再殘留舊局。',
        '⚡ 全面加上靜態資源版本號快取清除參數，上傳更新後免手動清快取。'
      ]
    },
    {
      version: 'v1.3.0',
      date: '2026-12-07',
      title: '房主結束鈕・即時改名・聚富第豪門莊園升級',
      items: [
        '🏁 遊戲右上角新增房主專用「結束遊戲」按鈕，一鍵同步全場結算稱號牆。',
        '✏️ 線上大廳修改暱稱即時同步至房間成員名單。',
        '🏯 聚富第建築升級為多層次豪門莊園（羅馬金柱、發光窗戶與雙層飛簷金頂）。'
      ]
    },
    {
      version: 'v1.2.0',
      date: '2026-12-06',
      title: '32/40格彈性棋盤・經濟平衡・360°自由旋轉鏡頭',
      items: [
        '🗺️ 支援 32 格標準與 40 格豪華大局（6–10 人自動切換），新增 8 秒拍賣、破產變現自救與快捷吐槽彈幕。',
        '🎲 精準校準 3D 雙骰點數、升級 Lv.1–Lv.5 漸進式 3D 豪宅與 27 張完整事件卡／10 大專屬道具。'
      ]
    }
  ];


  // 建立「非四方格星環冒險群島＋👼天使聖域＋😈地獄熔岩域」雙額外領域地圖（支援 32 / 40 / 60 主格）
  function buildBranchingMap(baseSize) {
    const base = baseSize === 60
      ? buildMap60()
      : attachTiers(JSON.parse(JSON.stringify(baseSize === 40 ? MAP_40 : MAP_32)));
    const N = base.length;
    const radius = Math.max(17.5, Number(((N * 3.25) / (Math.PI * 2)).toFixed(2)));

    // 0. v9.3.0 修復 32/40 格孤兒單地色系（確保所有色系皆有 ≥2 塊地產可達成街道壟斷！）
    if (baseSize === 32) {
      if (base[15] && base[15].type === 'prop') base[15].group = 'red';
      if (base[21] && base[21].type === 'prop') base[21].group = 'green';
    } else if (baseSize === 40) {
      if (base[38] && base[38].type === 'prop') base[38].group = 'green';
    }

    // 智慧安全入口配對器：嚴格僅掛載於主圈「一般地產或傳送門」，絕不壓掉事件格、道具格、稅金格或互相重疊！
    const usedPortalMainIds = new Set();
    const pickSafePortalMainId = (targetIdx) => {
      for (let offset = 0; offset < N; offset++) {
        const cands = offset === 0 ? [targetIdx % N] : [(targetIdx + offset) % N, (targetIdx - offset + N) % N];
        for (const cid of cands) {
          const t = base[cid];
          if (t && (t.type === 'prop' || t.type === 'portal') && !usedPortalMainIds.has(cid)) {
            usedPortalMainIds.add(cid);
            return cid;
          }
        }
      }
      return targetIdx % N;
    };

    // 1. 主圈：立體八角星環
    base.forEach((t, i) => {
      const ang = Math.PI * 0.25 + (i / N) * Math.PI * 2;
      const wave = 1 + 0.11 * Math.cos(ang * 4);
      const r = radius * wave;
      t.x = Number((Math.cos(ang) * r).toFixed(2));
      t.z = Number((Math.sin(ang) * r).toFixed(2));
      t.rotY = Number((-ang + Math.PI / 2).toFixed(3));
      t.next = [(i + 1) % N];
      t.prev = [(i - 1 + N) % N];
      t.isBranch = false;
      t.realm = 'main';
    });

    // 2. 額外領域 A：👑 富豪區（5 格，系統高額過路費進聚富第＋對應高回報賺錢格）
    const jRich = pickSafePortalMainId(4); // 天使聖域入口（避開事件／道具／稅金格）
    const richExitTarget = base.findIndex(t => t.type === 'vault'); // 回到聚富第
    // 外環西側：👑 超巨型天使富豪聖殿浮空島（外移避開主圈建築，5 塊地大間距環繞外圍大道！）
    const outerOffset = radius + 23.5;
    const richCenter = { x: -outerOffset, z: 0 };
    const realmTileR = 10.2;
    const richAngles = [Math.PI * 0.42, Math.PI * 0.72, Math.PI, Math.PI * 1.28, Math.PI * 1.58];
    const richOffsets = richAngles.map(a => [Math.cos(a) * realmTileR, Math.sin(a) * realmTileR]);
    const richTiles = [
      {
        id: N, type: 'rich_wings', name: '👼 聖光之翼祭壇', group: 'yellow', price: 0, icon: '👼',
        desc: '【👼天使聖域・專屬增益】獲得「✨ 天使之翼」2 回合：擲骰額外 +2 步、免疫地雷／香蕉皮／路障，且踩敵地過路費打 5 折！',
        realm: 'rich', isBranch: true, next: [N + 1], prev: [jRich]
      },
      {
        id: N + 1, type: 'rich_miracle', name: '🏛️ 天界奇蹟神殿', group: 'yellow', price: 0, icon: '🏛️',
        desc: '【👼天使聖域・建築奇蹟】免費將名下 1 棟主圈地產升級 +1 級並套上 3 回合「🌟 聖光保護罩」（免拆屋／免查封）；無地產改領 2,500 翊幣！',
        realm: 'rich', isBranch: true, next: [N + 2], prev: [N]
      },
      {
        id: N + 2, type: 'rich_decree', name: '⚖️ 天使的聖諭抉擇', group: 'yellow', price: 0, icon: '⚖️',
        desc: '【👼天使聖域・二選一】① 免費領 1 層「🛡️ 聖光反饋盾」（下次踩敵地免租反領 +1,000 翊幣）｜② 付 2,200 翊幣 進聚富第，直接永久獲得 1 棟未歸屬蛋黃奇觀房（原價 3,000 天使 75 折）！',
        realm: 'rich', isBranch: true, next: [N + 3], prev: [N + 1]
      },
      {
        id: N + 3, type: 'rich_aura', name: '👑 聖域地主光環', group: 'yellow', price: 0, icon: '👑',
        desc: '【👼天使聖域・專屬增益】獲得「👑 聖光增幅」3 回合：自有地產收租 +35%，且每次點擊【💼 主動打工】必額外獲贈 1 個隨機道具！',
        realm: 'rich', isBranch: true, next: [N + 4], prev: [N + 2]
      },
      {
        id: N + 4, type: 'rich_rainbow', name: '🌈 彩虹任意傳送門', group: 'yellow', price: 0, reward: 1200, icon: '🌈',
        desc: '【👼天使聖域・空間奇蹟】現領 1,200 翊幣 禮金，並開啟 3D 棋盤直接選格：自由飛往主圈任意一格立刻結算！',
        realm: 'rich', isBranch: true, next: [richExitTarget], prev: [N + 3]
      }
    ].map((t, i) => ({
      ...t,
      x: Number((richCenter.x + richOffsets[i][0]).toFixed(2)),
      z: Number((richCenter.z + richOffsets[i][1]).toFixed(2)),
      rotY: 0
    }));

    // 3. 額外領域 B：🔥 地獄區（5 格，多數對自己壞事件，少數隨機害人絕不指定）
    const jHell = pickSafePortalMainId(Math.floor(N * 0.62)); // 東側惡魔領域入口（避開事件／道具／稅金格）
    const hellExitTarget = 0; // 回到發薪日起點
    // 外環東側：🔥 地獄區獨立浮空衛星島（完全不佔用中庭！）
    const hellCenter = { x: outerOffset, z: 0 };
    const hellAngles = [-Math.PI * 0.58, -Math.PI * 0.28, 0, Math.PI * 0.28, Math.PI * 0.58];
    const hellOffsets = hellAngles.map(a => [Math.cos(a) * realmTileR, Math.sin(a) * realmTileR]);
    const hellTiles = [
      {
        id: N + 5, type: 'hell_contract', name: '📜 撒旦的血之契約', group: 'red', price: 0, icon: '📜',
        desc: '【😈惡魔地獄・魔鬼交易】二選一：① 簽約立刻領 +4,500 翊幣 ＋ 2 隨機道具，但背 3 回合「🩸 惡魔印記」（過路費 +30% 且禁打工）｜② 拒絕誘惑繳 1,000 翊幣 進聚富第平安脫身！',
        realm: 'hell', isBranch: true, next: [N + 6], prev: [jHell]
      },
      {
        id: N + 6, type: 'hell_fury', name: '🔥 業火狂暴光環', group: 'red', price: 0, icon: '🔥',
        desc: '【😈惡魔地獄・雙面光環】獲得「🔥 業火纏身」2 回合：移動經過對手或踩敵地立刻燒掉對方 800 翊幣 進聚富第（每回限 2 次），但每回合結束自己也被業火反噬 -500 翊幣！',
        realm: 'hell', isBranch: true, next: [N + 7], prev: [N + 5]
      },
      {
        id: N + 7, type: 'hell_chain', name: '⛓️ 深淵連坐審判', group: 'red', price: 0, icon: '⛓️',
        desc: '【😈惡魔地獄・拉人陪葬】自己進小黑屋 1 回合（免死金牌／時空女神可擋），惡魔同時強行拉全場翊幣首富一起進小黑屋坐牢 1 回合！',
        realm: 'hell', isBranch: true, next: [N + 8], prev: [N + 6]
      },
      {
        id: N + 8, type: 'hell_exchange', name: '🌋 煉獄等價交換', group: 'red', price: 0, icon: '🌋',
        desc: '【😈惡魔地獄・以命換命】自己最高級主圈建築降 1 級（無房扣 1,200 翊幣），換取「☄️ 復仇火球」：自選炸掉對手 1 級主圈建築，或永久炸毀對手 1 棟蛋黃房！',
        realm: 'hell', isBranch: true, next: [N + 9], prev: [N + 7]
      },
      {
        id: N + 9, type: 'hell_chaos', name: '🎲 惡魔混沌輪盤', group: 'red', price: 0, icon: '🎲',
        desc: '【😈惡魔地獄・全場大亂】自己逃回主圈，同時隨機施放混沌災難：魔界狂熱（2回全場過路費×1.5）／惡魔劫富（首富噴1,800 翊幣均分其餘人）／混亂換位（隨機2位對手互換位置）！',
        realm: 'hell', isBranch: true, next: [hellExitTarget], prev: [N + 8]
      }
    ].map((t, i) => ({
      ...t,
      x: Number((hellCenter.x + hellOffsets[i][0]).toFixed(2)),
      z: Number((hellCenter.z + hellOffsets[i][1]).toFixed(2)),
      rotY: 0
    }));

    // 掛載兩大領域隨機空降入口
    base[jRich].realmPortal = {
      realm: 'rich',
      name: '👼 天使・富豪聖域',
      desc: '系統天價過路費全進聚富第，但充滿暴富分紅！進入後剩餘步數清空並【隨機空降】，無法心算！',
      tileIds: richTiles.map(t => t.id)
    };
    base[jHell].realmPortal = {
      realm: 'hell',
      name: '😈 惡魔・地獄熔岩域',
      desc: '多數為自身厄運事件，但藏有隨機害人詛咒！進入後剩餘步數清空並【隨機空降】，無法心算！',
      tileIds: hellTiles.map(t => t.id)
    };

    // 4. 額外領域 C：👑 中央「黃金蛋黃區」紅線五角星內圈（10 格頂級蛋黃地塊＋4 條紅金通道！）
    const primeStartId = N + 10;
    // 👑 v15.1.0 蛋黃區大幅外擴一圈（32格 10.6｜40格 12.8｜60格 19.0），釋放中央巨型聚寶盆發財樹舞台！
    const innerR = N >= 55 ? 19.0 : (N >= 38 ? 12.8 : 10.6);
    const primeDefs = [
      { type: 'prime_buff', buffType: 'rent_up',    rentPerTurn: 450, name: '💎 信義帝寶旗艦棟', price: 3000, icon: '💎', tier: 'prime', desc: '【👑蛋黃奇觀・估值 3,000】永久持有期間，你所有地產過路費收入 +45%，且每次成功收租再額外向對手抽取 +400 翊幣豪宅管理費！（持有≥2棟觸發👑蛋黃財閥共鳴）' },
      { type: 'prime_buff', buffType: 'dividend',   rentPerTurn: 450, name: '👑 萬界黃金交易所', price: 3000, icon: '👑', tier: 'prime', desc: '【👑蛋黃奇觀・估值 3,000】永久持有期間，每回合結束領取 +500 翊幣穩定股息 ＋ 名下每塊主圈地產額外 +100 翊幣！（受👑財閥共鳴 +30% 加成）' },
      { type: 'prime_buff', buffType: 'build_disc', rentPerTurn: 450, name: '🏯 蛋黃區・紫禁別院', price: 3000, icon: '🏯', tier: 'prime', desc: '【👑蛋黃奇觀・估值 3,000】永久持有期間，你所有蓋房升級費用全面 5 折，且每次升級建築自動套上 2 回合「🌟 聖光保護罩」（免拆免查封）！' },
      { type: 'prime_buff', buffType: 'gamble_luck',rentPerTurn: 450, name: '🎰 皇家水晶凱旋門', price: 3000, icon: '🎰', tier: 'prime', desc: '【👑蛋黃奇觀・估值 3,000】每回合領 +400 翊幣（受共鳴 +30%）、全賭博勝率 +15%、獲勝額外 +700 翊幣（與賭神雙疊 +35%／+1,300），且賭場輸錢自動退還 25% 本金（與賭神疊加退 65%）！' },
      { type: 'prime_buff', buffType: 'extra_step', rentPerTurn: 450, name: '🚀 星際總部雙子塔', price: 3000, icon: '🚀', tier: 'prime', desc: '【👑蛋黃奇觀・估值 3,000】擲骰後可自由選擇「照原點數走」或「加速 +3 步」（可控不踩雷！），且每回合結束領取 +500 翊幣星際航線津貼（受共鳴 +30%）！' },
      { type: 'prime_buff', buffType: 'rent_down',  rentPerTurn: 450, name: '🥂 雲端米其林三星塔', price: 3000, icon: '🥂', tier: 'prime', desc: '【👑蛋黃奇觀・估值 3,000】踩到對手地產時過路費減免 45%，且每 3 回合結束自動補充 1 層「🎫 免費通行盾」！' },
      { type: 'prime_buff', buffType: 'salary_up',  rentPerTurn: 450, name: '🏦 中央黃金儲備庫', price: 3000, icon: '🏦', tier: 'prime', desc: '【👑蛋黃奇觀・估值 3,000】經過或踩到發薪日額外加領 +1,600 翊幣，並順手抽走聚富第獎池 5% 紅利（上限 800）！' },
      { type: 'prime_buff', buffType: 'all_boost',  rentPerTurn: 500, name: '🌟 萬界帝國核心王座', price: 3000, icon: '🌟', tier: 'prime', desc: '【👑蛋黃奇觀・估值 3,000】收租 +30% 且付租 -30% 雙向加持，並永久免疫競技場角鬥傷勢（骨折／內傷／挫傷）與自家地產遭查封！' },
      { type: 'prime_buff', buffType: 'item_gen',   rentPerTurn: 450, name: '🎁 皇家道具研發中心', price: 3000, icon: '🎁', tier: 'prime', desc: '【👑蛋黃奇觀・估值 3,000】每回合領 +450 翊幣（受共鳴 +30%）、每 2 回合自動產出 1 張「史詩以上」高階道具，且每回合主動道具使用上限永久 +1（2→3 張）！' },
      { type: 'prime_buff', buffType: 'tax_free',   rentPerTurn: 450, name: '🛡️ 聖光財富保險庫', price: 3000, icon: '🛡️', tier: 'prime', desc: '【👑蛋黃奇觀・估值 3,000】全稅金格免疫、負面事件罰款減免 75%、每回合領 +500 翊幣（受共鳴 +30%），且名下每棟蛋黃房皆獲 1 層「防破壞裝甲」（首次遭炸僅碎甲不毀）！' }
    ];

    const primeTiles = primeDefs.map((def, i) => {
      // 五角輪廓微弧排列（與手繪紅線五角星內圈一致！）
      const ang = -Math.PI * 0.5 + (i / primeDefs.length) * Math.PI * 2;
      const pentWave = 1 + 0.08 * Math.cos(ang * 5);
      const r = innerR * pentWave;
      const tid = primeStartId + i;
      const nextTid = primeStartId + ((i + 1) % primeDefs.length);
      const prevTid = primeStartId + ((i - 1 + primeDefs.length) % primeDefs.length);
      return {
        ...def,
        id: tid,
        group: 'prime',
        realm: 'prime',
        isBranch: true,
        x: Number((Math.cos(ang) * r).toFixed(2)),
        z: Number((Math.sin(ang) * r).toFixed(2)),
        rotY: Number((-ang + Math.PI / 2).toFixed(3)),
        next: [nextTid],
        prev: [prevTid],
        primeExitTo: null
      };
    });

    // 🌐 v13.4.2 方案 1 預設萬界浮空樞紐門（32/40格 2 座、60格 3 座；全主圈僅 4–5 座門！）
    const initHubSeeds = N >= 50
      ? [Math.floor(N * 0.18), Math.floor(N * 0.52), Math.floor(N * 0.84)]
      : [Math.floor(N * 0.25), Math.floor(N * 0.75)];
    initHubSeeds.forEach(seed => {
      const hId = pickSafePortalMainId(seed);
      if (base[hId] && !base[hId].realmPortal) {
        base[hId].hubPortal = {
          name: '🌐 萬界浮空樞紐',
          desc: '強制三選一觸發（不可略過）：① 🎲 隨機盲抽秘境（銀行／神廟／工坊／蛋黃VIP）｜② ⚔️ 直通決鬥競技場｜③ 🎰 直通皇家賭場，結束返原格繼續買地／收租！'
        };
      }
    });

    // ========== 🎰 西北側：皇家不夜城賭場（6 格環狀賭城島） ==========
    const outerR = outerOffset;
    const casinoCenter = { x: Number((-outerOffset * 0.78).toFixed(2)), z: Number((-outerOffset * 0.78).toFixed(2)) };
    const casinoTileR = 11.4;
    const casinoStartId = primeStartId + primeTiles.length;
    const casinoDefs = [
      { type: 'casino_slot',        casinoIdx: 1, name: '🎰 霓虹拉霸機',     icon: '🎰', desc: '【🎰皇家賭場・自主任選】自由下注（100 翊幣～ALL-IN）：777大獎×4 (8%)｜水果連線×2 (37%)｜退半 (15%)｜賭神中獎率升至 65%！' },
      { type: 'casino_bj',          casinoIdx: 2, name: '🃏 21點速戰牌桌',   icon: '🃏', desc: '【🎰皇家賭場・自主任選】自由下注（100 翊幣～ALL-IN）與莊家比點（可要牌1次）：贏×2｜21點黑傑克×2.5｜平手退本金！' },
      { type: 'casino_roulette',    casinoIdx: 3, name: '🎡 歐式紅黑輪盤',   icon: '🎡', desc: '【🎰皇家賭場・自主任選】自由下注（100 翊幣～ALL-IN）：押紅/黑贏×2 (48%，賭神68%)｜押幸運0贏×5 (12%，賭神24%)！' },
      { type: 'casino_sicbo',       casinoIdx: 4, name: '🎲 皇冠骰寶台',     icon: '🎲', desc: '【🎰皇家賭場・自主任選】自由下注（100 翊幣～ALL-IN）：猜大小贏×2 (48%，賭神68%)｜押豹子贏×4 (14%，賭神28%)！' },
      { type: 'casino_dragontiger', casinoIdx: 5, name: '🎴 百家樂・龍虎鬥', icon: '🎴', desc: '【🎰皇家賭場・自主任選】自由下注（100 翊幣～ALL-IN）單張比大小：押中贏×2 (48%，賭神68%)；開和局 (12%) 全額退本再送 1 隨機道具！' },
      { type: 'casino_vip',         casinoIdx: 6, name: '💎 VIP 黃金大獎台', icon: '💎', desc: '【🎰皇家賭場・自主任選】自由下注（1,000 翊幣～ALL-IN）轉 VIP 輪：頭獎下注×3 (25%，可疊賭神+1,000/凱旋門+1,200)｜2隨機道具＋超額退還 (25%)｜分聚富第25%保底×1.5 (15%，賭神35%)｜槓龜 35%（賭神退 50%／凱旋門退 25%／雙疊退 65%）！' }
    ];
    const casinoTiles = casinoDefs.map((def, i) => {
      const ang = -Math.PI * 0.5 + (i / casinoDefs.length) * Math.PI * 2;
      const tid = casinoStartId + i;
      const nextTid = casinoStartId + ((i + 1) % casinoDefs.length);
      const prevTid = casinoStartId + ((i - 1 + casinoDefs.length) % casinoDefs.length);
      return {
        ...def,
        id: tid,
        group: 'casino',
        price: 0,
        realm: 'casino',
        isBranch: true,
        x: Number((casinoCenter.x + Math.cos(ang) * casinoTileR).toFixed(2)),
        z: Number((casinoCenter.z + Math.sin(ang) * casinoTileR).toFixed(2)),
        rotY: 0,
        next: [nextTid],
        prev: [prevTid]
      };
    });



    // ========== 🏛️ v11.0.0 東北側：遠古神廟浮空神殿島（6 格環狀神殿・擲單骰 1–6 點觸發專屬神明事件！） ==========
    const templeCenter = { x: Number((outerOffset * 0.78).toFixed(2)), z: Number((-outerOffset * 0.78).toFixed(2)) };
    const templeTileR = 11.4;
    const templeStartId = casinoStartId + casinoTiles.length;
    const templeDefs = [
      { type: 'temple_epoch',     templeIdx: 1, name: '💠 紀元神龕・雙神試煉', icon: '💠', desc: '【🏛️遠古神廟・1點】可繳納 max(1,500 翊幣, 20% 翊幣) 供奉：50% 直接恭請紀元神明（🦆鴨鴨之神／👹修羅神各半，可跨場強搶！）；50% 賜予史詩以上好神 4–5 回合！' },
      { type: 'temple_wish',      templeIdx: 2, name: '🧧 眾神祈願池',       icon: '🧧', desc: '【🏛️遠古神廟・2點】從隨機展示的 3 位正面神明中任選 1 位附身（4–5 回合）（若身上有鴨鴨之神，依欺善規則驅除好神並改領 +1,500 翊幣）！' },
      { type: 'temple_resonance', templeIdx: 3, name: '⚡ 神力共鳴祭壇',     icon: '⚡', desc: '【🏛️遠古神廟・3點】有好神則附身 +2 回合（鴨鴨之神立送三骰卡＋5%翊幣；修羅神立發全場掠奪）；有惡神立刻淨化並領 +1,000 翊幣；無神則免費附身隨機好神 2 回合＋800 翊幣！' },
      { type: 'temple_swap',      templeIdx: 4, name: '🌀 移形換神陣',       icon: '🌀', desc: '【🏛️遠古神廟・4點】指定場上任一位帶神對手，強制奪取／互換神明（可跨場強搶對手的紀元神明，若自身帶有惡神／修羅神也會一併轉嫁給對方；無人帶神改領 1 道具＋1,000 翊幣）！' },
      { type: 'temple_shuffle',   templeIdx: 5, name: '⚖️ 眾神大洗牌祭壇',   icon: '⚖️', desc: '【🏛️遠古神廟・5點】二選一：① 全場所有野生與附身神明（含紀元雙神）大洗牌重新隨機分配；② 穩領 1,800 翊幣＋1 隨機道具＋2 回合壞神免疫！' },
      { type: 'temple_seal',      templeIdx: 6, name: '💀 遠古封印禁地',     icon: '💀', desc: '【🏛️遠古神廟・6點】二選一：① 強開遠古石棺（60% 領 3,500 翊幣＋傳說/神話道具；40% 驚動惡神附身 4 回合，帶鴨鴨將觸發怕惡逃跑噴 8%）；② 付 500 翊幣平安離開！' }
    ];
    const templeTiles = templeDefs.map((def, i) => {
      const ang = -Math.PI * 0.5 + (i / templeDefs.length) * Math.PI * 2;
      const tid = templeStartId + i;
      const nextTid = templeStartId + ((i + 1) % templeDefs.length);
      const prevTid = templeStartId + ((i - 1 + templeDefs.length) % templeDefs.length);
      return {
        ...def,
        id: tid,
        group: 'temple',
        price: 0,
        realm: 'temple',
        isBranch: true,
        x: Number((templeCenter.x + Math.cos(ang) * templeTileR).toFixed(2)),
        z: Number((templeCenter.z + Math.sin(ang) * templeTileR).toFixed(2)),
        rotY: 0,
        next: [nextTid],
        prev: [prevTid]
      };
    });



    // ========== 🏦 v12.0.0 西南側：皇家中央銀行・金融特區（與賭場同規模 6 格環狀金融島！） ==========
    const bankCenter = { x: Number((-outerOffset * 0.78).toFixed(2)), z: Number((outerOffset * 0.78).toFixed(2)) };
    const bankTileR = 11.4;
    const bankStartId = templeStartId + templeTiles.length;
    const bankDefs = [
      { type: 'bank_loan',      bankIdx: 1, name: '💳 白金補貼貸＆解押', icon: '💳', desc: '【🏦中央銀行・自主任選】二選一：① 政策補貼貸 +3,000（3 回僅還 2,400，央行直接補貼 600！）＋贈買地／蓋房 8 折券 ×2；② 35 折超低解押抵押地（無抵押地則免費把 1 塊空地直升 Lv.1）！' },
      { type: 'bank_deposit',   bankIdx: 2, name: '📈 高息避稅護存',     icon: '📈', desc: '【🏦中央銀行・自主任選】自由滑桿存入 500～現金70%（上限 4,000）鎖 2 個真實回合：本回合末先領 +10% 利息，下回合末連本帶利返還 115%（總報酬 125%・淨賺 +25%）且存期免劫免稅、危急自動退本保命！' },
      { type: 'bank_insure',    bankIdx: 3, name: '🛡️ 皇家全險理賠所',   icon: '🛡️', desc: '【🏦中央銀行・自主任選】付 500 為最多 2 塊高價地套 4 回🌟聖光罩，並獲 2 層【🛡️65% 過路費理賠險】＋贈 1 次【🛡️茶哩計次盾】！（無房反送 +1,000＋2 層理賠險）' },
      { type: 'bank_foreclose', bankIdx: 4, name: '🔨 豪門不良法拍廳',   icon: '🔨', desc: '【🏦中央銀行・自主任選】3 選 1 搶標：① 55 折奪對手抵押地（無抵押改 8 折強購對手無罩 Lv.0 空地）；② 6 折搶無主高價地贈 Lv.1 商鋪；③ 65 折 (1,950) 搶蛋黃奇觀（已滿改 800 抽傳說／神話盲箱）！' },
      { type: 'bank_bond',      bankIdx: 5, name: '💎 主權黃金ETF',      icon: '💎', desc: '【🏦中央銀行・自主任選】付 800（進場即配首期息 +400，淨投入僅 400）：4 回合內每回合末保底配息 +450，再疊加全場過路費與扣稅 20% 分潤（每大回上限 2,500）！' },
      { type: 'bank_rate',      bankIdx: 6, name: '🏛️ 貨幣核按鈕議廳',   icon: '🏛️', desc: '【🏦中央銀行・自主任選】二選一：① 降息狂潮（全場 2 回蓋房 7 折＋自家免費升 +1 級＋領刺激金 +800［無可升領 +1,600］）；② 鷹派升息（現金 >2,500 對手各徵 12%、70% 歸己並鎖首富買建 1 回）！' }
    ];
    const bankTiles = bankDefs.map((def, i) => {
      const ang = -Math.PI * 0.5 + (i / bankDefs.length) * Math.PI * 2;
      const tid = bankStartId + i;
      const nextTid = bankStartId + ((i + 1) % bankDefs.length);
      const prevTid = bankStartId + ((i - 1 + bankDefs.length) % bankDefs.length);
      return {
        ...def,
        id: tid, group: 'bank', price: 0, realm: 'bank', isBranch: true,
        x: Number((bankCenter.x + Math.cos(ang) * bankTileR).toFixed(2)),
        z: Number((bankCenter.z + Math.sin(ang) * bankTileR).toFixed(2)),
        rotY: 0, next: [nextTid], prev: [prevTid]
      };
    });

    // ========== ⚔️ v12.0.0 東南側：羅馬決鬥競技場（與賭場同規模 6 格環狀決鬥島！） ==========
    const arenaCenter = { x: Number((outerOffset * 0.78).toFixed(2)), z: Number((outerOffset * 0.78).toFixed(2)) };
    const arenaTileR = 11.4;
    const arenaStartId = bankStartId + bankTiles.length;
    const arenaDefs = [
      { type: 'arena_dice',   arenaIdx: 1, name: '⚔️ 破甲三招對決', icon: '⚔️', desc: '【⚔️羅馬競技場・1點｜不輸錢地・真受傷】雙方傳送至島中央對峙！場外觀眾先押注（上限 4,000・賠率 50%），雙方秘密三招＋戰骰對決：防守敗者【🤕 輕微腿傷 1 回】（移動步數 -1，發起者享有先攻 +2 與護甲免傷）；勝者治癒全傷＋免費通行盾 ×1！' },
      { type: 'arena_rps',    arenaIdx: 2, name: '✊ 極速猜拳生死擂', icon: '✊', desc: '【⚔️羅馬競技場・2點｜不輸錢地・真受傷】雙方島中央對峙，觀眾先押注後雙方秘密猜拳：敗者【💫 腦震盪暈厥】（跳過下 1 回合＋震碎非永久護盾）；勝者治癒全傷＋宗聖反殺盾！' },
      { type: 'arena_loot',   arenaIdx: 3, name: '🎲 重擊戰技死鬥', icon: '🎲', desc: '【⚔️羅馬競技場・3點｜不輸錢地・真受傷】觀眾先押注後雙方三招＋雙戰骰拼搏：防守敗者【🩹 輕度內傷 1 回】（收租 ×0.8、付敵租 +15%，發起者享先攻 +2）；勝者治癒全傷＋狂飆三骰 +1 回！' },
      { type: 'arena_deed',   arenaIdx: 4, name: '⚡ 閃電繳械對決', icon: '⚡', desc: '【⚔️羅馬競技場・4點｜不輸錢地・真受傷】觀眾先押注後雙方三招＋戰骰交鋒：防守敗者【🖐️ 手腕微扭 1 回】（暫停打工，仍可用道具；發起者享先攻 +2）；勝者治癒全傷＋免費通行盾 ×1！' },
      { type: 'arena_bounty', arenaIdx: 5, name: '👑 討伐首富角鬥賽', icon: '👑', desc: '【⚔️羅馬競技場・5點｜不輸錢地・真受傷】強制鎖定資產首富（首富迎戰最窮者）面對面決鬥，觀眾先押注！敗者【🏚️ 場外餘波】（震塌最高級建築 1 級，無房轉內傷 2 回）；勝者治癒全傷＋免費通行盾 ×1！' },
      { type: 'arena_royale', arenaIdx: 6, name: '🏟️ 全場角鬥大混戰', icon: '🏟️', desc: '【⚔️羅馬競技場・6點｜全員參戰】全體存活玩家傳送圍繞中央競技場秘密選招＋擲戰骰：最高戰力者獲角鬥榮耀（治癒全傷＋免費通行盾 ×1），最低戰力者承受【🩹 內傷虛弱 2 回】！' }
    ];
    const arenaTiles = arenaDefs.map((def, i) => {
      const ang = -Math.PI * 0.5 + (i / arenaDefs.length) * Math.PI * 2;
      const tid = arenaStartId + i;
      const nextTid = arenaStartId + ((i + 1) % arenaDefs.length);
      const prevTid = arenaStartId + ((i - 1 + arenaDefs.length) % arenaDefs.length);
      return {
        ...def,
        id: tid, group: 'arena', price: 0, realm: 'arena', isBranch: true,
        x: Number((arenaCenter.x + Math.cos(ang) * arenaTileR).toFixed(2)),
        z: Number((arenaCenter.z + Math.sin(ang) * arenaTileR).toFixed(2)),
        rotY: 0, next: [nextTid], prev: [prevTid]
      };
    });

    // 7. 🏯 v13.0.0 正北側：聚富第・本島（豪門財閥總部 4 殿堂，綁定主圈聚富第格直接飛入，不額外佔地！）
    const northSouthR = outerR + 3.2;
    const vaultStartId = arenaStartId + arenaTiles.length;
    const vaultCenter = { x: 0, z: -northSouthR };
    const vaultTileR = 10.6;
    const vaultDefs = [
      { type: 'vault_jackpot', vaultIdx: 1, name: '🎡 豪門金庫開箱', icon: '🎡', desc: '【🏯聚富第本島・自主任選】二選一：① 穩健 20%–60% 黃金轉盤（賭神保底 40%／護符鎖 60%）；② 🔥 豪賭金庫鑰匙擲單骰：4–6 點抱走 55% 獎池（保底 +1,800・上限 6,500），1–3 點保底 20%（保底 +500）！' },
      { type: 'vault_auction', vaultIdx: 2, name: '🔨 全球黑市拍賣會', icon: '🔨', desc: '【🏯聚富第本島・自主任選】立刻釋出 1 棟未歸屬蛋黃增益房（或無主最高價傳奇地產＋免費贈 Lv.1 建築），5 折起標發起全場 10 秒競標（無標的改領 +2,500 紅利）！' },
      { type: 'vault_merger',  vaultIdx: 3, name: '👑 財閥霸道併購廳', icon: '👑', desc: '【🏯聚富第本島・自主任選】二選一：① 以地皮原價 1.0×（免建築費）強行併購任 1 位對手 Lv.2 以下無罩地產；② 財閥派息收割：全場對手各上貢 8% 現金（最低 600）＋你名下每棟建築額外領 +400 翊幣！' },
      { type: 'vault_wonder',  vaultIdx: 4, name: '💎 黃金奇蹟重鑄殿', icon: '💎', desc: '【🏯聚富第本島・自主任選】二選一：① 免費升名下 1 塊主圈地 +1 級並套 3 回「過路費 ×2 ＋ 🌟聖光罩」（全滿領 +3,500）；② 特惠 2,200 翊幣（75 折）從 2 棟蛋黃奇觀房（含復活已毀房！）中親手二選一永久持有！' }
    ];
    const vaultIslandTiles = vaultDefs.map((def, i) => {
      const ang = -Math.PI * 0.75 + (i / vaultDefs.length) * Math.PI * 2;
      const tid = vaultStartId + i;
      const nextTid = vaultStartId + ((i + 1) % vaultDefs.length);
      const prevTid = vaultStartId + ((i - 1 + vaultDefs.length) % vaultDefs.length);
      return {
        ...def,
        id: tid, group: 'vault_island', price: 0, realm: 'vault_island', isBranch: true,
        x: Number((vaultCenter.x + Math.cos(ang) * vaultTileR).toFixed(2)),
        z: Number((vaultCenter.z + Math.sin(ang) * vaultTileR).toFixed(2)),
        rotY: 0, next: [nextTid], prev: [prevTid]
      };
    });

    // 8. ⚒️ v13.0.0 正南側：萬界道具工坊（4 大高爽感鍛造／超頻／拉桿／典當複製工作台！）
    const wsStartId = vaultStartId + vaultIslandTiles.length;
    const wsCenter = { x: 0, z: northSouthR };
    const wsTileR = 10.6;
    const wsDefs = [
      { type: 'ws_forge',      wsIdx: 1, name: '🔥 神話鍛造熔爐', icon: '🔥', desc: '【⚒️道具工坊・自主任選】丟 2 張道具：70% 鍛出👑傳說／30% 爆出🔴神話（3 選 1 帶走）；若帶【💩臭烘烘的翔】可直接煉金銷毀並白賺 1 張史詩以上卡 ＋ 1,000 翊幣！' },
      { type: 'ws_overclock',  wsIdx: 2, name: '⚡ 道具超頻魔改台', icon: '⚡', desc: '【⚒️道具工坊・自主任選】花 800 翊幣為背包內 1 張道具注入超頻 EX 核心：護盾回合／層數翻倍、攻擊掠奪與法院傳票威力暴增、陷阱卡直接變 2 張且本回主動上限 +1！' },
      { type: 'ws_lever',      wsIdx: 3, name: '🎰 瘋狂工匠拉桿', icon: '🎰', desc: '【⚒️道具工坊・自主任選】免費拉 1 次（可再花 1,000 加碼第 2 次・支援賭神／凱旋門／衰神機率與聖光保險庫減免 75% 罰款）：35% 史詩/傳說 3 選 1｜25% 1 道具+1,500｜20% 全能急救包｜12% 🔴神話試作品｜8% 小爆扣 500 送地雷！' },
      { type: 'ws_pawn_clone', wsIdx: 4, name: '♻️ 全額典當＆鏡像', icon: '♻️', desc: '【⚒️道具工坊・自主任選】二選一：① 65% 高價典當換現金（EX 超頻卡另補 +400，徹底防商店折扣低買高賣套利）；② 花 1,200 複製 1 張非神話道具並使本回合主動道具上限額外 +1！' }
    ];
    const workshopTiles = wsDefs.map((def, i) => {
      const ang = -Math.PI * 0.75 + (i / wsDefs.length) * Math.PI * 2;
      const tid = wsStartId + i;
      const nextTid = wsStartId + ((i + 1) % wsDefs.length);
      const prevTid = wsStartId + ((i - 1 + wsDefs.length) % wsDefs.length);
      return {
        ...def,
        id: tid, group: 'workshop', price: 0, realm: 'workshop', isBranch: true,
        x: Number((wsCenter.x + Math.cos(ang) * wsTileR).toFixed(2)),
        z: Number((wsCenter.z + Math.sin(ang) * wsTileR).toFixed(2)),
        rotY: 0, next: [nextTid], prev: [prevTid]
      };
    });

    return [...base, ...richTiles, ...hellTiles, ...primeTiles, ...casinoTiles, ...templeTiles, ...bankTiles, ...arenaTiles, ...vaultIslandTiles, ...workshopTiles];
  }


  // 📌 v12.7.0 全系統精簡效果簡述字典（供播報卡、當回合完整結算與詳細戰報即時顯示！）
  const EFFECT_BRIEFS = {
    item: {
      pigeon:         '自用 +450 且 1 回免陷阱｜敵用跳過 1 回並搶 500',
      glasses:        '3 回合踩敵地過路費打 5 折',
      agenda:         '全場 3 回合立法：蓋房半價 / 租金 ×2 / 發薪 ×2',
      fingers:        '下次踩敵地免租並拆 1 級房（無房罰地主 1,200）',
      iphone6:        '指定對手偷 1 張非詛咒道具（無道具改搶 1,000）',
      scooter:        '自選前方 1–12 格衝刺，沿途嚇唬對手各掉 500',
      haircut:        '指定對手剪最高房 1 級（或 35% 炸蛋黃 / 剪 15% 現金）',
      exam:           '逼對手下回英文補考（答錯罰 800 進小黑屋）',
      hotpot:         '步數 ×2，停下震退前後 2 格對手 3 格並罰 800',
      bread:          '塞給對手：下回限單骰＋禁道具，自己領 +500',
      roadblock:      '前方 1–8 格設路障，撞上強制停步（不擋自己）',
      landmine:       '前方 1–8 格埋地雷，踩中罰 1,200 進小黑屋（不炸自己）',
      zhewei_fist:    '指定對手拆 1 級房（或 40% 炸蛋黃）並搶 1,200',
      chali_shield:   '獲得 2 次計次防護（擋租/道具/陷阱）＋治癒全傷',
      curry_bat:      '把對手打飛前後 5 格、限單骰並搶 1,000',
      stinky_poop:    '強制佔 1 道具欄，走滿 35 格自動消失（可於工坊毀翔）',
      remote_dice:    '自選前方 1–6 格精準落點',
      magnet:         '吸對手到自己格（自家地直接收租，否則吸 600）',
      swap_pos:       '與對手互換位置並搶 10% 現金（踩自家地再收租）',
      free_pass:      '踩敵地時可自選免付過路費 1 次',
      credit_card:    '指定對手盜刷 12% 翊幣（保底 500）',
      rent_double:    '點選自家地產 4 回合過路費 ×2',
      shop_seal:      '點選對手地產查封 3 回（停租停建）並罰 600',
      free_build:     '名下 1 塊未滿級主圈地免費升 +1 級（最高 Lv.3）',
      force_buy:      '原價 6 折強徵對手 1 塊 Lv.2 以下地產',
      banana_peel:    '前方 1–8 格放香蕉皮，踩中罰 600 並多滑 3 格',
      water_meter:    '指定對手檢舉罰 1,000 並進小黑屋 1 回',
      fate_shuffle:   '全場道具重洗（自己先抽）並領 +1,000 紅利',
      triple_dice:    '接下來 3 回合擲 3 顆骰子（最高 18 步）',
      double_salary:  '下次經過或踩中起點發薪 ×2 倍',
      gamble_charm:   '下次賭博事件 / 蛋黃 VIP 優惠 / 聚富第轉盤必勝 60%',
      death_shield:   '可自選抵擋過路費 / 扣稅 / 地雷 / 負面事件 / 禁閉 1 次',
      wealth_box:     '開出 800–2,400 隨機翊幣（EX 1,500–4,200）＋1 道具',
      vault_siphon:   '抽聚富第 30%（保底 1,000・上限 4,500）',
      court_summons:  '指定對手二選一：付 15% 和解 或 進牢 2 回(保金1,000)＋封地',
      portal_pass:    '原地開啟萬界浮空樞紐逛八島（返原格照常擲骰）',
      any_door:       '領 +1,500 紅利並直飛主圈任意格立即結算',
      blank_check:    '被動神話：踩敵地付「原價＋建築50%」直接買斷免租',
      black_card:     '被動神話：踩敵地指定另一位對手替你付全額過路費',
      time_hourglass: '讀檔恢復至上回合開始的位置、現金與手牌',
      golden_plot:    '將名下 1 塊主圈地永久升級為黃金地段（基礎租 ×2）'
    },
    event: {
      1:  '瞬移直達【🏯 聚富第・本島】自選 4 座豪門殿堂',
      2:  '倒退 3 格並在落點遺留 1 坨【💩 臭烘烘的翔】',
      3:  '全場每位對手各打賞你 +600 翊幣',
      4:  '全員繳 500 團購費（南工街地主拿半數），抽卡者領 +800',
      5:  '領資遣費 +1,100 翊幣，下回合暫停行動 1 次',
      6:  '現金首富分出 20% 均分給現金最少的 2 位玩家',
      7:  '全場每棟房屋繳 350 維修稅（70% 入聚富第）',
      8:  '直接爽領年終獎金 +1,400 翊幣',
      9:  '手滑購物損失 -800 翊幣（免死金牌可擋）',
      10: '指定 1 位玩家互換位置，並領 +1,000 轉生津貼',
      11: '全場休戰 1 回免過路費，抽卡者領 +900 暖冬津貼',
      12: '猜單雙數：猜中 +1,200＋1 道具｜猜錯 -600 入金庫',
      13: '全場前進 1–6 格，全員領 +450（抽卡者領 +900）',
      14: '指定 1 人同退 3 格，雙方獲 2 回半租＋各領 +600',
      15: '全場上繳 10% 現金（保底 300）入金庫，抽卡者下回禁道具',
      16: '抱聚寶盆發財樹 1 回(+1,000+免租盾)，期滿可偷獎池 vs 全場舉報／誣衊傳票！',
      17: '進小黑屋蹲 1 回（出獄回原位），下次擲骰 +3 步',
      18: '指定 1 人結為父子 3 回：收租上貢 30%、乾爹踩地免單',
      19: '全員打賞你 +500 同情費，並獲【🛡️ 免死金牌 ×1】',
      20: '指定 1 人搶 1 道具（無道具搶 1,200）並讓對方限單骰',
      21: '免費拉霸：777 領 +1,600｜中吉 2 道具+600｜小凶 -500',
      22: '討回上次付出的過路費（未付過則獲反殺護盾＋500）',
      23: '繳 600 封口費（免死可擋）並公開資產狀態 2 回合',
      24: '原地掉落 3D【🍞 被捶爆的麵包】路過自動撿起',
      25: '二選一：花 700 買新褲 OR 光腿領 +300（2 回無法收租）',
      26: '指定 1 人同去發財樹舉柑橘罰站 1 回（點首富再罰 400）',
      27: '抱垃圾桶跑一圈：灑出 10% 給他人，獲【🗑️ 垃圾桶護體 ×2 次】',
      28: '送進教務處禁閉 2 回（禁交保），出來首回限單骰',
      29: '免費獲 1 層 3 折求饒盾＋反領 +400 紅包',
      30: '送進教務處關禁閉 1 回（禁交保）',
      31: '特惠 1,500（半價）隨機永久入手 1 棟未持有蛋黃奇觀',
      32: '免費升級 1 棟主圈房＋每地領 +400（無可升領 2,500+1卡）',
      33: '每棟 Lv.2+ 建築繳 500 豪宅稅（無 Lv.2+ 反領 +1,000）',
      34: '德州撲克押注 1K/2.5K/4K：55% 贏 ×2 倍，45% 沒收',
      35: '單骰比大小押 1.5K/3K：4–5點 ×2、6點 ×3+道具、1–3點沒收',
      36: '高倍合約（5x–10x・4-4-2 權重）：秘密開多空由全場投票開盤',
      37: '花 1,500 轉輪盤：40% 拿 3,200｜30% 拿 1,800｜30% 歸零',
      38: '【🔴神話】夷平指定對手最多 3 棟最高主圈房（或炸 2 棟蛋黃）',
      39: '【🔴神話】本回合結束後立即再獲得 1 個完整額外回合',
      40: '【🔴神話】指定對手「資產凍結」2 回（禁收租/買地/蓋房/打工）',
      41: '【🔴神話】自選 1 位正神附身 OR 隨機對最多 2 名對手降惡神',
      42: '低倍穩健合約（2x–4x・不穿倉）：秘密開多空由全場投票開盤',
      43: '土狗幣合約：全場表決喊單(+750)或砸盤(+400)，多+140%/空+120%',
      44: '莊家設局 800 → 其餘 4 選 1：🚀追多 / 📉做空 / 🚔實名舉報(會遭扁) / 🍉吃瓜'
    },
    deity: {
      yibi_duck_god:    '永久∞｜單回送三骰(滿包+500)／雙回 -1 步領 5%(上限1,200)｜遇惡逃跑捲 8%',
      asura_god:        '4回｜單回反噬扣 10%(800~2,000)付租+50%禁買禁工／雙回掠奪+免租+×1.5+必拆房',
      golden_emperor:   '3回｜買地 5 折＋過路費 2 折＋免稅＋商店 7 折＋每回地產 5%(上限1,000)',
      chrono_goddess:   '4回｜擲骰後可微調 ±2 步＋免疫小黑屋／教務處／地雷／香蕉皮',
      underworld_judge: '4回｜資產低於地主免租並反罰 50%(上限3,500)＋每回向首富徵 600',
      nine_tail_fox:    '4回｜收租 +30%＋路過敵地 50% 偷 500＋打工 ×1.5 冷卻 -1 回',
      wealth:           '4回｜獨享踩敵地 100% 免租＋買地 8 折＋商店 85 折＋過起點額外 +400',
      fortune:          '4回｜附身即贈稀有+道具，每回末 50% 送隨機道具／50% 領 +700(滿包+800)',
      gambler:          '4回｜直通賭場・勝率 +20%・輸退半・贏 +600・聚富第保底 40%',
      luban:            '4回｜買空地免費贈 Lv.1＋蓋房半價＋升級 35% 免費再連升 +1 級',
      thunder:          '4回｜踩敵地付租減半且 65% 拆房；本回未劈雷則回合末隨機劈對手 -300',
      unlucky:          '3回｜正向／添香油機率 -10%＋買地蓋房商店 +15%（離去送 3 回壞神免疫）',
      poor:             '3回｜每回合末流失 10% 現金(400~1,600)進聚富第（離去送 3 回壞神免疫）'
    },
    prime: {
      rent_up:     '所有地產收租 +45%，每次成功收租再抽 +400 管理費',
      dividend:    '每回末領 +500 股息 ＋ 名下每塊主圈地 +100（共鳴 +30%）',
      build_disc:  '蓋房全面 5 折，每次升級自動套 2 回🌟聖光保護罩',
      gamble_luck: '每回 +400｜賭博勝率 +15%、贏 +700、賭場輸退 25%',
      extra_step:  '擲骰後可選原步數或 +3 步，每回領 +500 航線津貼',
      rent_down:   '踩敵地過路費 -45%，每 3 回補 1 層免費通行盾',
      salary_up:   '過起點加領 +1,600 並抽走聚富第 5% 紅利（上限 800）',
      all_boost:   '收租 +30% 且付租 -30%，永久免疫角鬥傷勢與查封',
      item_gen:    '每回 +450、每 2 回產史詩+道具，主動道具上限 +1（2→3）',
      tax_free:    '全稅免疫、罰款減 75%、每回 +500，名下蛋黃全獲 1 層防爆甲'
    },
    worldline: {
      normal:      '所有過路費、蓋房、發薪與稅金維持標準倍率',
      inflation:   '過路費 ×2、發薪 ×1.5、道具商店漲價 +30%',
      build_boom:  '全場蓋房升級費用全面打 7 折（加速奇觀成型）',
      tax_holiday: '全場免繳扣稅格與物業維護費、商店打 9 折',
      reverse:     '全場逆時針限單骰移動（倒跨起點不重複領薪）',
      commune:     '全場過路費不給地主、全數充公匯入聚富第大獎池！'
    },
    status: {
      legFracture:    '1 回合移動步數 -1（不鎖單骰；勝競技場/天使/茶哩盾可癒）',
      internalInjury: '1 回合自家收租 ×0.8、踩敵地過路費 +15%（天使/茶哩盾可癒）',
      wristSprain:    '1 回合暫停兼職打工（仍可正常用道具；天使/茶哩盾可癒）',
      angelWings:     '移動 +2 步、免路障地雷香蕉皮、付敵租打 5 折',
      holyAura:       '自家收租 +35% 且主動打工 100% 必送道具',
      demonMark:      '付敵地過路費 +30% 且禁止主動打工',
      hellfireAura:   '路過對手或敵地燒對方 800 進金庫，每回末自損 500',
      frozen:         '禁收租、禁買空地、禁蓋房、禁商店購物、禁打工與法拍',
      company:        '於血汗公司大樓加班休息 1 回合（下回跳過行動）'
    }
  };

  // ⚡ v13.1.0 全 34 種可超頻非神話道具 EX 效果對照表（零空炮彈，每張皆有實裝強化！）
  const OVERCLOCK_HINTS = {
    glasses:       '3 回 → 6 回過路費 5 折',
    fingers:       '中指護盾＋現領 +800＋免費通行盾 ×1',
    chali_shield:  '防護次數 2 次 → 4 次（計次消耗）＋治癒全傷',
    hotpot:        '步數 ×2＋現領 +600 辣鍋補貼',
    agenda:        '國王立法 3 回 → 5 回',
    roadblock:     '追加 1 張路障＋本回主動上限 +1',
    landmine:      '追加 1 顆地雷＋本回主動上限 +1',
    banana_peel:   '追加 1 張香蕉皮＋本回主動上限 +1',
    scooter:       '飆車範圍 1–18 格＋沿途撞飛對手各搶 1,000',
    pigeon:        '自用 +1,000/2 回免陷阱；敵用搶 1,200',
    zhewei_fist:   '最多拆 2 級並掠奪 2,400（無房 3,600）',
    iphone6:       '偷道具再順搶 +1,000（無道具搶 2,000）',
    haircut:       '最多剪 2 級建築（無房剪 25% 現金）',
    exam:          '逼補考＋追加 1 回限單骰',
    bread:         '2 回限單骰＋禁道具，自己領 +1,000',
    curry_bat:     '打飛 8 格＋2 回限單骰＋搶 2,000',
    remote_dice:   '遙控步數 1–6 格 → 1–10 格',
    magnet:        '吸過來收租 ×1.5（非自家地改吸 1,500）',
    swap_pos:      '換位洗劫 20% 現金（最低 1,600）',
    free_pass:     '免費通行盾 1 層 → 2 層',
    credit_card:   '盜刷首富 12% → 20%（保底 900）',
    rent_double:   '過路費 ×2 由 4 回 → 7 回',
    shop_seal:     '查封 5 回並罰地主 1,400',
    free_build:    '免費連升最多 +2 級（上限 Lv.3）',
    force_buy:     '徵收價 6 折 → 3 折超低價強徵',
    water_meter:   '首富罰 2,000 並進小黑屋 2 回',
    fate_shuffle:  '混亂洗牌紅利 1,000 → 2,200',
    triple_dice:   '狂飆三骰 3 回 → 6 回',
    double_salary: '雙倍發薪 1 次 → 2 次',
    gamble_charm:  '賭神護符 1 層 → 2 層',
    death_shield:  '免死金牌 1 層 → 2 層',
    wealth_box:    '盲盒獎金大幅提升（1,500–4,200）＋1 道具',
    vault_siphon:  '抽走金庫 45%（保底 1,600・上限 6,500）',
    court_summons: '和解金 15% → 25%（無上限）／封地 3 回',
    portal_pass:   '開啟萬界樞紐免費指定 4 大秘境（免付 400）且本回主動上限 +1'
  };

  function getBrief(kind, id) {
    if (!kind || !id) return '';
    return (EFFECT_BRIEFS[kind] && EFFECT_BRIEFS[kind][id]) ? EFFECT_BRIEFS[kind][id] : '';
  }


  // 📦 v12.8.1 棋盤實體掉落物與地面陷阱圖鑑資料（與 doRollDice 實際觸發邏輯 100% 一致！）
  const GROUND_DROPS = [
    {
      id: 'dropped_bread',
      icon: '🍞',
      name: '被捶爆的麵包',
      rarity: 'common',
      category: '事件掉落物・可撿取道具',
      visual: '3D 扁平烤麵包模型（頭頂「🍞 扁麵包」標籤）',
      source: '命運事件 #24【捶爆你的麵包】觸發時，於觸發者當下所在主圈格原地掉落。',
      trigger: '任何玩家「經過或停下」該格時立即觸發並拾取（地上物件隨即消失）。',
      effect: '自動收入道具背包（滿 4 格則無法拾取）；可於自己回合主動發動，隨機硬塞進 1 位對手嘴裡，使對方下回合【限單骰＋禁止使用道具】，施放者再領 +500 翊幣 賠償金！',
      immunity: '無免疫限制，所有經過或停下的玩家皆會自動撿取。'
    },
    {
      id: 'dropped_poop',
      icon: '💩',
      name: '臭烘烘的翔（黃金翔）',
      rarity: 'epic',
      category: '事件掉落物・強制佔格詛咒',
      visual: '3D 螺旋黃金翔＋飄浮綠臭氣（頭頂「💩 臭烘烘的翔」標籤）',
      source: '命運事件 #2【大冰奶發威】觸發時，玩家倒退 3 格並於該落點格留下一坨 3D 黃金翔。',
      trigger: '任何玩家「經過或停下」該格時強制拾取（地上物件隨即消失）。',
      effect: '強制佔據 1 個道具欄位！若背包已滿 4 格，將【強制隨機丟棄 1 張非詛咒道具】。期間無法使用、無法丟棄、無法商店以舊換新，也不受命運大洗牌影響；必須累計行走滿【35 格】才會自動臭味散盡消失！',
      immunity: '無法靠護盾或神明閃避，踩到必強制拾取。'
    },
    {
      id: 'dropped_banana',
      icon: '🍌',
      name: '滑溜香蕉皮',
      rarity: 'common',
      category: '道具放置陷阱・滑行扣款',
      visual: '3D 鮮黃綻開香蕉皮（頭頂「🍌 香蕉皮」標籤）',
      source: '玩家主動使用道具【🍌 滑溜香蕉皮】，點擊前方 1–8 格任一主圈地塊放置。',
      trigger: '其他對手「經過或停下」該格時立即滑倒觸發（觸發後消失；不會滑倒施放者本人）。',
      effect: '滑倒痛失【600 翊幣】（70% 匯入聚富第），並順勢往前【額外多滑行 3 格】，極易把對手滑進高價豪宅或陷阱！',
      immunity: '施放者本人安全跨過；持有【⏳ 時空命運女神】、【👼 天使之翼】、【🕊️ 蛋黃鴿躺平（1 回免陷阱）】或【🛡️ 茶哩王盾牌】可安全飛越不觸發。'
    },
    {
      id: 'roadblock',
      icon: '🚧',
      name: '三角錐路障',
      rarity: 'rare',
      category: '道具放置陷阱・強制停步',
      visual: '3D 橘白警戒三角錐（頭頂「🚧 路障」標籤）',
      source: '玩家主動使用道具【🚧 三角錐路障】，點擊前方 1–8 格任一主圈地塊架設。',
      trigger: '其他對手「經過或停下」該格時強制攔停（觸發後路障移除；不會擋住施放者本人）。',
      effect: '直接中斷剩餘移動步數，強制停在該格並立刻結算該格效果（搭配自家 Lv.3 豪宅、扣稅格或地獄入口使用效果極佳！）。',
      immunity: '施放者本人安全跨過；持有【👼 天使之翼】、【🕊️ 蛋黃鴿躺平（1 回免陷阱）】或【🛡️ 茶哩王盾牌】可安全飛越。'
    },
    {
      id: 'landmine',
      icon: '💣',
      name: '實體地雷',
      rarity: 'legendary',
      category: '道具放置陷阱・重罰進小黑屋',
      visual: '3D 黑色圓盤地雷＋紅光警示燈（頭頂「💣 地雷」標籤）',
      source: '玩家主動使用道具【💣 實體地雷】，點擊前方 1–8 格任一主圈地塊埋設。',
      trigger: '其他對手「經過或停下」該格時立即引爆並強制停步（引爆後消失；不會炸傷施放者本人）。',
      effect: '強制中斷剩餘步數、重罰【1,200 翊幣】（70% 匯入聚富第），並直接炸飛關進【⛓️ 小黑屋】面壁思過（若翊幣歸負立刻觸發破產自救）！',
      immunity: '施放者本人安全跨過；持有【⏳ 時空命運女神】、【👼 天使之翼】或【🛡️ 茶哩王盾牌】可安全飛越；引爆當下亦可消耗【🛡️ 免死金牌】直接拆雷免罰免坐牢。'
    }
  ];

  return {
    APP_VERSION, ISLAND_LORD_YIBI_FACE, GAME_RULES, RARITIES, ITEM_TIER_PROBS, EVENT_TIER_PROBS, PROPERTY_TIERS, buildBranchingMap, CHANGELOG,
    PLAYER_COLORS, GROUP_COLORS, GROUP_NAMES, EFFECT_BRIEFS, OVERCLOCK_HINTS, getBrief, GROUND_DROPS, DEFAULT_AVATARS,
    MAP_32, MAP_40, ITEMS, EVENTS, ROLES, WORLDLINES,
    ENGLISH_QUIZ, BARRAGE_PRESETS, DEITIES
  };
})();
