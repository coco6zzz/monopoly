/**
 * =========================================================
 * Web Audio API 合成音效引擎（含 iOS Safari 首次點擊解鎖）
 * =========================================================
 */
window.SFX = (function () {
  let ctx = null;
  let muted = false;

  function ensureCtx() {
    if (muted) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function unlock() {
    ensureCtx();
  }
  window.addEventListener('pointerdown', unlock, { once: true });
  window.addEventListener('touchstart', unlock, { once: true });

  function tone(freq, dur, type = 'sine', vol = 0.14, delay = 0) {
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(vol, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  return {
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() { return muted; },
    click() { tone(580, 0.07, 'triangle', 0.1); },
    dice() {
      for (let i = 0; i < 6; i++) {
        tone(220 + Math.random() * 260, 0.05, 'square', 0.06, i * 0.07);
      }
    },
    step() { tone(420, 0.06, 'sine', 0.08); },
    coin() {
      tone(880, 0.12, 'triangle', 0.14, 0);
      tone(1320, 0.18, 'triangle', 0.14, 0.09);
    },
    pay() {
      tone(340, 0.14, 'sawtooth', 0.09, 0);
      tone(240, 0.2, 'sawtooth', 0.09, 0.12);
    },
    build() {
      tone(280, 0.09, 'square', 0.1, 0);
      tone(440, 0.12, 'triangle', 0.12, 0.09);
      tone(660, 0.18, 'triangle', 0.12, 0.18);
    },
    alert() {
      tone(660, 0.15, 'sawtooth', 0.12, 0);
      tone(520, 0.18, 'sawtooth', 0.12, 0.16);
    },
    fanfare() {
      [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.22, 'triangle', 0.14, i * 0.1));
    }
  };
})();
