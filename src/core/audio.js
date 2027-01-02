/**
 * Zero-dependency WebAudio TV Game-Show Soundboard:
 * - Auto-unlocks AudioContext on first user gesture
 * - Crisp countdown clock ticks (normal + urgent final-3s double-tick)
 * - Dramatic 'Time's Up' horn, Bounce boing, Pounce lock, Buzzer slam & Fanfare!
 */
class SoundFX {
  constructor() {
    this.ctx = null;
    this.muted = false;
    if (typeof window !== "undefined") {
      const unlock = () => {
        this._ensure();
        window.removeEventListener("pointerdown", unlock);
        window.removeEventListener("keydown", unlock);
      };
      window.addEventListener("pointerdown", unlock, { passive: true });
      window.addEventListener("keydown", unlock, { passive: true });
    }
  }

  _ensure() {
    if (this.muted || typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  _tone(freq, durationSec, type = "sine", gainVal = 0.16, startOffset = 0, endFreq = null) {
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + durationSec);
    }
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.01);
  }

  click() {
    this._tone(780, 0.035, "triangle", 0.09, 0, 380);
  }

  tick(urgent = false) {
    if (urgent) {
      this._tone(1050, 0.045, "triangle", 0.14, 0, 620);
      this._tone(1250, 0.04, "triangle", 0.11, 0.11, 740);
    } else {
      this._tone(820, 0.045, "triangle", 0.10, 0, 480);
    }
  }

  buzz() {
    this._tone(480, 0.11, "triangle", 0.24, 0);
    this._tone(720, 0.22, "triangle", 0.22, 0.06);
  }

  pounceLock() {
    this._tone(587.33, 0.07, "sine", 0.15, 0);
    this._tone(880, 0.13, "sine", 0.16, 0.06);
  }

  bounce() {
    this._tone(290, 0.18, "sine", 0.16, 0, 560);
  }

  correct() {
    this._tone(523.25, 0.11, "triangle", 0.19, 0);
    this._tone(659.25, 0.11, "triangle", 0.19, 0.08);
    this._tone(783.99, 0.13, "triangle", 0.20, 0.16);
    this._tone(1046.5, 0.30, "sine", 0.22, 0.24);
  }

  wrong() {
    this._tone(235, 0.18, "sawtooth", 0.14, 0, 195);
    this._tone(185, 0.30, "sawtooth", 0.14, 0.15, 130);
  }

  timeout() {
    this._tone(280, 0.38, "sawtooth", 0.17, 0, 135);
    this._tone(272, 0.38, "sawtooth", 0.15, 0.02, 130);
  }

  reveal() {
    this._tone(587.33, 0.09, "sine", 0.12, 0);
    this._tone(783.99, 0.12, "sine", 0.12, 0.07);
  }

  victory() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, i) => this._tone(n, 0.28, "triangle", 0.18, i * 0.08));
  }
}

export const sfx = new SoundFX();
