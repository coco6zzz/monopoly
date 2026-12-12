/**
 * =========================================================
 * Web Audio API 合成音效 + 獨立派對背景音樂 (BGM) 引擎 (v1.9.0)
 * 支援：獨立 BGM 開關與音量滑桿、獨立 SFX 音效開關與音量滑桿、
 *       localStorage 持久化、iOS Safari 首次互動自動解鎖
 * =========================================================
 */
window.SFX = (function () {
  let ctx = null;
  let bgmTimer = null;
  let bgmStep = 0;
  let bgmTempoMs = 250;
  let bgmTheme = 'classic';
  let bgmTrackPref = localStorage.getItem('monopoly_bgm_pref') || 'auto'; // 'auto' | 'classic' | 'cyber' | 'tropical' | 'xianxia'
  let lastMapTheme = 'classic';
  let bgmStarted = false;

  // 從 localStorage 載入設定
  let bgmEnabled = localStorage.getItem('monopoly_bgm_on') !== '0'; // 預設開啟（首次互動後播放）
  let sfxEnabled = localStorage.getItem('monopoly_sfx_on') !== '0';
  let bgmVol = parseFloat(localStorage.getItem('monopoly_bgm_vol'));
  let sfxVol = parseFloat(localStorage.getItem('monopoly_sfx_vol'));
  if (Number.isNaN(bgmVol)) bgmVol = 0.35;
  if (Number.isNaN(sfxVol)) sfxVol = 0.75;

  // 歡樂派對爵士風合成旋律（C大調 16 拍循環，輕快不吵耳）
  const MELODY_NOTES = [
    523.25, 659.25, 783.99, 659.25,  // C5 E5 G5 E5
    880.00, 783.99, 659.25, 587.33,  // A5 G5 E5 D5
    698.46, 880.00, 783.99, 659.25,  // F5 A5 G5 E5
    587.33, 659.25, 783.99, 0,       // D5 E5 G5 rest
    523.25, 659.25, 783.99, 1046.50, // C5 E5 G5 C6
    880.00, 783.99, 698.46, 659.25,  // A5 G5 F5 E5
    587.33, 698.46, 659.25, 587.33,  // D5 F5 E5 D5
    523.25, 0,      392.00, 0        // C5 rest G4 rest
  ];
  const BASS_NOTES = [
    130.81, 0, 196.00, 0,  // C3 - G3 -
    110.00, 0, 164.81, 0,  // A2 - E3 -
    174.61, 0, 130.81, 0,  // F3 - C3 -
    196.00, 0, 146.83, 0,  // G3 - D3 -
    130.81, 0, 196.00, 0,  // C3 - G3 -
    174.61, 0, 164.81, 0,  // F3 - E3 -
    146.83, 0, 196.00, 0,  // D3 - G3 -
    130.81, 0, 196.00, 0   // C3 - G3 -
  ];

  function ensureCtx() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function playNote(freq, dur, type, vol, delay = 0) {
    const c = ensureCtx();
    if (!c || !freq || vol <= 0.0005) return;
    const now = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0008, now);
    gain.gain.exponentialRampToValueAtTime(vol, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + dur);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + dur + 0.025);
  }

  function tone(freq, dur, type = 'sine', baseVol = 0.14, delay = 0) {
    if (!sfxEnabled || sfxVol <= 0.001) return;
    playNote(freq, dur, type, baseVol * sfxVol, delay);
  }

  // 賽博霓虹（A小調合成器電音）
  const CYBER_MELODY = [
    440.00, 0, 523.25, 659.25, 587.33, 0, 523.25, 440.00,
    392.00, 0, 493.88, 587.33, 523.25, 493.88, 440.00, 0
  ];
  const CYBER_BASS = [
    110.00, 110.00, 130.81, 130.81, 146.83, 146.83, 98.00, 98.00
  ];
  // 修仙仙界（中國五聲音階 C D E G A 古箏撥弦感）
  const XIANXIA_MELODY = [
    523.25, 587.33, 659.25, 783.99, 880.00, 783.99, 659.25, 0,
    783.99, 659.25, 587.33, 523.25, 440.00, 523.25, 587.33, 0
  ];
  const XIANXIA_BASS = [
    130.81, 0, 196.00, 0, 164.81, 0, 146.83, 0
  ];

  function tickBgm() {
    if (!bgmEnabled || bgmVol <= 0.001) return;
    if (!ctx || ctx.state !== 'running') return;
    const idx = bgmStep % MELODY_NOTES.length;

    if (bgmTheme === 'cyber') {
      const mFreq = CYBER_MELODY[bgmStep % CYBER_MELODY.length];
      const bFreq = CYBER_BASS[bgmStep % CYBER_BASS.length];
      if (mFreq > 0) playNote(mFreq, 0.16, 'square', 0.065 * bgmVol, 0);
      if (bFreq > 0) playNote(bFreq, 0.19, 'sawtooth', 0.08 * bgmVol, 0);
    } else if (bgmTheme === 'tropical') {
      // 🏝️ 熱帶海島渡假村：輕快馬林巴南洋節奏
      const TROP_MEL = [523, 659, 784, 0, 880, 784, 659, 587, 523, 0, 659, 784, 1046, 880, 784, 659];
      const TROP_BASS = [196, 0, 261, 0, 220, 0, 196, 0, 174, 0, 220, 0, 196, 0, 261, 0];
      const mFreq = TROP_MEL[bgmStep % TROP_MEL.length];
      const bFreq = TROP_BASS[bgmStep % TROP_BASS.length];
      if (mFreq > 0) {
        playNote(mFreq, 0.16, 'sine', 0.11 * bgmVol, 0);
        playNote(mFreq * 1.5, 0.08, 'triangle', 0.03 * bgmVol, 0.02);
      }
      if (bFreq > 0) playNote(bFreq, 0.24, 'triangle', 0.11 * bgmVol, 0);
    } else if (bgmTheme === 'xianxia') {
      const mFreq = XIANXIA_MELODY[bgmStep % XIANXIA_MELODY.length];
      const bFreq = XIANXIA_BASS[bgmStep % XIANXIA_BASS.length];
      if (mFreq > 0) {
        playNote(mFreq, 0.34, 'sine', 0.11 * bgmVol, 0);
        playNote(mFreq * 2, 0.16, 'triangle', 0.025 * bgmVol, 0.02);
      }
      if (bFreq > 0) playNote(bFreq, 0.42, 'triangle', 0.10 * bgmVol, 0);
    } else {
      const mFreq = MELODY_NOTES[idx];
      const bFreq = BASS_NOTES[idx];
      if (mFreq > 0) {
        playNote(mFreq, 0.21, 'triangle', 0.11 * bgmVol, 0);
        playNote(mFreq * 2, 0.10, 'sine', 0.025 * bgmVol, 0);
      }
      if (bFreq > 0) {
        playNote(bFreq, 0.28, 'sine', 0.13 * bgmVol, 0);
      }
    }
    if (idx % 2 === 1) {
      // 輕快反拍節奏點
      playNote(1480, 0.03, 'triangle', 0.018 * bgmVol, 0);
    }
    bgmStep++;
  }

  function startBgm() {
    ensureCtx();
    if (bgmTimer) return;
    bgmStarted = true;
    bgmTimer = setInterval(tickBgm, bgmTempoMs);
  }

  function stopBgm() {
    if (bgmTimer) {
      clearInterval(bgmTimer);
      bgmTimer = null;
    }
  }

  // 🔋 v15.9.3 切到背景／手機鎖屏自動暫停 BGM 與掛起 AudioContext（省電且防止回前台爆出積壓雜音！）
  let pausedByVisibility = false;
  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        pausedByVisibility = Boolean(bgmTimer);
        stopBgm();
        if (ctx && ctx.state === 'running') ctx.suspend().catch(() => {});
      } else {
        if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
        if (pausedByVisibility && bgmEnabled) startBgm();
        pausedByVisibility = false;
      }
    });
  }

  function unlock() {
    const c = ensureCtx();
    if (c && bgmEnabled && !bgmTimer) {
      startBgm();
    }
  }
  window.addEventListener('pointerdown', unlock, { once: true });
  window.addEventListener('touchstart', unlock, { once: true });

  return {
    // 保留舊介面相容
    toggleMute() {
      sfxEnabled = !sfxEnabled;
      localStorage.setItem('monopoly_sfx_on', sfxEnabled ? '1' : '0');
      return !sfxEnabled;
    },
    isMuted() { return !sfxEnabled; },

    // 新版獨立 BGM 與 SFX 控制
    toggleBgm() {
      bgmEnabled = !bgmEnabled;
      localStorage.setItem('monopoly_bgm_on', bgmEnabled ? '1' : '0');
      if (bgmEnabled) startBgm();
      else stopBgm();
      return bgmEnabled;
    },
    setBgmEnabled(on) {
      bgmEnabled = Boolean(on);
      localStorage.setItem('monopoly_bgm_on', bgmEnabled ? '1' : '0');
      if (bgmEnabled) startBgm();
      else stopBgm();
    },
    setBgmVolume(v) {
      bgmVol = Math.max(0, Math.min(1, Number(v) || 0));
      localStorage.setItem('monopoly_bgm_vol', String(bgmVol));
      if (bgmVol > 0 && bgmEnabled && !bgmTimer) startBgm();
    },
    setSfxEnabled(on) {
      sfxEnabled = Boolean(on);
      localStorage.setItem('monopoly_sfx_on', sfxEnabled ? '1' : '0');
    },
    setSfxVolume(v) {
      sfxVol = Math.max(0, Math.min(1, Number(v) || 0));
      localStorage.setItem('monopoly_sfx_vol', String(sfxVol));
    },
    getSettings() {
      return { bgmEnabled, bgmVol, sfxEnabled, sfxVol, bgmTrackPref, bgmTheme };
    },
    ensureBgmStarted() {
      if (bgmEnabled && !bgmTimer) startBgm();
    },
    setBgmTempo(ms) {
      const nextMs = Math.max(150, Math.min(320, Number(ms) || 250));
      if (nextMs === bgmTempoMs) return;
      bgmTempoMs = nextMs;
      if (bgmTimer) {
        clearInterval(bgmTimer);
        bgmTimer = setInterval(tickBgm, bgmTempoMs);
      }
    },
    setBgmTheme(themeId) {
      const mapAlias = { nangong: 'cyber', tropical: 'tropical', classic: 'classic', cyber: 'cyber', xianxia: 'xianxia' };
      lastMapTheme = mapAlias[themeId] || 'classic';
      bgmTheme = (bgmTrackPref && bgmTrackPref !== 'auto') ? bgmTrackPref : lastMapTheme;
    },
    setBgmTrackPref(pref) {
      const valid = ['auto', 'classic', 'cyber', 'tropical', 'xianxia'];
      bgmTrackPref = valid.includes(pref) ? pref : 'auto';
      try { localStorage.setItem('monopoly_bgm_pref', bgmTrackPref); } catch (_) {}
      bgmTheme = bgmTrackPref === 'auto' ? lastMapTheme : bgmTrackPref;
    },
    getBgmTrackPref() {
      return bgmTrackPref;
    },
    ghost() {
      // 👻 破產幽靈干擾音效（詭譎下滑幽靈音）
      tone(740, 0.14, 'sine', 0.12, 0);
      tone(622, 0.16, 'sine', 0.11, 0.11);
      tone(493, 0.22, 'triangle', 0.11, 0.24);
      tone(587, 0.18, 'sine', 0.09, 0.40);
    },
    payTiered(amount) {
      const val = Math.abs(Number(amount) || 0);
      if (val >= 3000) {
        // 天價破三千過路費：收銀機重擊＋警報雙音
        tone(1174, 0.10, 'square', 0.14, 0);
        tone(1568, 0.14, 'square', 0.14, 0.08);
        tone(220, 0.28, 'sawtooth', 0.18, 0.16);
        tone(165, 0.36, 'sawtooth', 0.18, 0.34);
      } else if (val >= 1000) {
        // 中額刷卡扣款聲
        tone(880, 0.08, 'triangle', 0.13, 0);
        tone(620, 0.14, 'triangle', 0.13, 0.08);
        tone(440, 0.18, 'sine', 0.12, 0.17);
      } else {
        // 小額清脆銅板
        tone(740, 0.09, 'sine', 0.12, 0);
        tone(520, 0.12, 'sine', 0.11, 0.07);
      }
    },
    emote() {
      tone(660, 0.08, 'sine', 0.12, 0);
      tone(990, 0.12, 'triangle', 0.12, 0.07);
    },

    // 各類遊戲音效
    click() { tone(580, 0.07, 'triangle', 0.12); },
    shuffle() {
      for (let i = 0; i < 7; i++) {
        tone(340 + i * 55 + Math.random() * 40, 0.038, 'triangle', 0.09, i * 0.055);
      }
    },
    dice() {
      for (let i = 0; i < 6; i++) {
        tone(220 + Math.random() * 260, 0.05, 'square', 0.07, i * 0.07);
      }
    },
    step() { tone(420, 0.06, 'sine', 0.10); },
    coin() {
      tone(880, 0.12, 'triangle', 0.16, 0);
      tone(1320, 0.18, 'triangle', 0.16, 0.09);
    },
    pay() {
      tone(340, 0.14, 'sawtooth', 0.10, 0);
      tone(240, 0.2, 'sawtooth', 0.10, 0.12);
    },
    build() {
      tone(280, 0.09, 'square', 0.11, 0);
      tone(440, 0.12, 'triangle', 0.14, 0.09);
      tone(660, 0.18, 'triangle', 0.14, 0.18);
    },
    alert() {
      tone(660, 0.15, 'sawtooth', 0.13, 0);
      tone(520, 0.18, 'sawtooth', 0.13, 0.16);
    },
    fanfare() {
      [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.22, 'triangle', 0.16, i * 0.1));
    },
    // 👼 天使富豪聖域專屬進場音效：天籟豎琴琶音＋溫暖聖光和弦
    angelEnter() {
      const harp = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.5, 1567.98];
      harp.forEach((f, i) => {
        tone(f, 0.42, 'sine', 0.14, i * 0.065);
        tone(f * 2, 0.24, 'triangle', 0.04, i * 0.065 + 0.02);
      });
      // 聖光延音和弦
      [523.25, 659.25, 783.99, 1046.5].forEach(f => tone(f, 0.95, 'sine', 0.09, 0.35));
    },
    // 👼 天使聖域環境聖鐘微音
    angelAmbience() {
      tone(1046.5, 0.35, 'sine', 0.09, 0);
      tone(1318.5, 0.42, 'sine', 0.08, 0.09);
      tone(1567.98, 0.5, 'triangle', 0.07, 0.18);
    },
    // 😈 惡魔地獄熔岩域專屬進場音效：低沉熔岩轟鳴＋惡魔三全音號角＋業火劈啪
    demonEnter() {
      // 低沉熔岩震動
      tone(73.42, 0.85, 'sawtooth', 0.14, 0);
      tone(65.41, 0.9, 'sawtooth', 0.13, 0.12);
      // 惡魔三全音下行號角 (F#3 -> C3 -> B2)
      tone(369.99, 0.28, 'sawtooth', 0.11, 0.05);
      tone(261.63, 0.36, 'sawtooth', 0.12, 0.22);
      tone(185.00, 0.55, 'sawtooth', 0.13, 0.42);
      // 火焰劈啪雜音感
      for (let i = 0; i < 5; i++) {
        tone(120 + Math.random() * 190, 0.06, 'square', 0.06, 0.1 + i * 0.11);
      }
    },
    // 😈 惡魔地獄環境低鳴
    demonAmbience() {
      tone(92.5, 0.45, 'sawtooth', 0.10, 0);
      tone(82.41, 0.5, 'sawtooth', 0.09, 0.12);
    },
    // 👑 v14.0.0 聚富第島主・翊比丫丫盛大降臨／治世敕令專屬皇室號角＋星光鈴音！
    lordArrival() {
      const brass = [261.63, 329.63, 392.00, 523.25, 659.25, 783.99, 1046.5];
      brass.forEach((f, i) => {
        tone(f, 0.36, 'triangle', 0.16, i * 0.085);
        if (i >= 3) tone(f * 1.5, 0.28, 'sine', 0.08, i * 0.085 + 0.04);
      });
      [523.25, 659.25, 783.99, 1046.5].forEach(f => tone(f, 0.95, 'triangle', 0.11, 0.55));
    },
    // ⚔️ v14.0.0 羅馬決鬥競技場衝撞交鋒專屬戰鼓＋刀劍鏗鏘！
    arenaClash() {
      tone(110, 0.25, 'sawtooth', 0.18, 0);
      tone(82.4, 0.30, 'sawtooth', 0.16, 0.12);
      tone(1380, 0.09, 'square', 0.11, 0.08);
      tone(1760, 0.12, 'triangle', 0.12, 0.16);
      tone(980, 0.18, 'sawtooth', 0.10, 0.24);
    },
    // 🔥 v14.0.0 最後 3 回合終局瘋狂時刻專屬熱血警報和弦！
    frenzyAlert() {
      [440, 554.37, 659.25, 880, 1108.73].forEach((f, i) => {
        tone(f, 0.20, 'sawtooth', 0.12, i * 0.075);
      });
      tone(880, 0.45, 'triangle', 0.15, 0.40);
    },
    // 🌀 v15.5.0 新增 16 種劇院級專屬合成音效！
    portalWarp() {
      [280, 390, 540, 760, 1080].forEach((f, i) => tone(f, 0.12, 'sine', 0.11, i * 0.045));
      tone(1320, 0.22, 'triangle', 0.09, 0.22);
    },
    angelBlessing() {
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
        tone(f, 0.45, 'sine', 0.13, i * 0.07);
        tone(f * 2, 0.25, 'triangle', 0.04, i * 0.07 + 0.02);
      });
    },
    demonCurse() {
      tone(98, 0.55, 'sawtooth', 0.15, 0);
      tone(73.4, 0.65, 'sawtooth', 0.14, 0.14);
      tone(311.1, 0.24, 'square', 0.09, 0.08);
      tone(233.1, 0.36, 'sawtooth', 0.11, 0.24);
    },
    riftClash() {
      tone(1200, 0.07, 'square', 0.13, 0);
      tone(180, 0.35, 'sawtooth', 0.18, 0.05);
      tone(860, 0.09, 'square', 0.11, 0.12);
      tone(92, 0.48, 'sawtooth', 0.16, 0.18);
    },
    shieldBlock() {
      tone(1046.5, 0.09, 'triangle', 0.15, 0);
      tone(1567.98, 0.18, 'sine', 0.14, 0.055);
      tone(2093, 0.16, 'sine', 0.08, 0.10);
    },
    thunder() {
      tone(1480, 0.06, 'sawtooth', 0.14, 0);
      tone(920, 0.08, 'square', 0.11, 0.05);
      tone(110, 0.42, 'sawtooth', 0.18, 0.08);
      tone(78, 0.55, 'triangle', 0.16, 0.20);
    },
    explosion() {
      tone(145, 0.22, 'sawtooth', 0.19, 0);
      tone(92, 0.35, 'sawtooth', 0.18, 0.07);
      tone(62, 0.48, 'triangle', 0.16, 0.16);
      tone(320, 0.09, 'square', 0.10, 0.03);
    },
    siren() {
      tone(780, 0.18, 'sine', 0.13, 0);
      tone(580, 0.18, 'sine', 0.13, 0.19);
      tone(780, 0.18, 'sine', 0.13, 0.38);
      tone(580, 0.22, 'sine', 0.13, 0.57);
    },
    gavel() {
      tone(160, 0.11, 'square', 0.18, 0);
      tone(110, 0.14, 'triangle', 0.16, 0.02);
      tone(165, 0.11, 'square', 0.18, 0.24);
      tone(112, 0.16, 'triangle', 0.16, 0.26);
    },
    bwaBwei() {
      tone(820, 0.05, 'triangle', 0.14, 0);
      tone(640, 0.06, 'triangle', 0.13, 0.11);
      tone(740, 0.05, 'triangle', 0.10, 0.20);
    },
    redPacketOpen() {
      tone(520, 0.05, 'triangle', 0.10, 0);
      tone(987.77, 0.10, 'sine', 0.14, 0.06);
      tone(1318.5, 0.12, 'sine', 0.15, 0.13);
      tone(1567.98, 0.18, 'triangle', 0.14, 0.20);
    },
    klineMoon() {
      [440, 554.37, 659.25, 880, 1108.73, 1318.5].forEach((f, i) => tone(f, 0.16, 'triangle', 0.14, i * 0.055));
    },
    klineCrash() {
      [740, 622, 494, 370, 247, 165].forEach((f, i) => tone(f, 0.15, 'sawtooth', 0.13, i * 0.06));
    },
    levelMax() {
      [523.25, 659.25, 783.99, 1046.5, 1567.98].forEach((f, i) => tone(f, 0.24, 'triangle', 0.15, i * 0.075));
    },
    forgeHammer() {
      tone(220, 0.10, 'square', 0.16, 0);
      tone(1280, 0.18, 'triangle', 0.14, 0.015);
      tone(1920, 0.12, 'sine', 0.08, 0.03);
    },
    overclockCharge() {
      [320, 440, 587, 784, 1046, 1396, 1760].forEach((f, i) => tone(f, 0.09, 'sawtooth', 0.10, i * 0.055));
      tone(2093, 0.22, 'sine', 0.14, 0.42);
    },
    // 🔔 v15.9.0 輪到自己回合的清脆雙音提示
    turnStart() {
      tone(659.25, 0.11, 'sine', 0.13, 0);
      tone(987.77, 0.18, 'triangle', 0.14, 0.09);
    }
  };
})();
