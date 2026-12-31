/**
 * Zero-dependency WebAudio synthesizer for game-show buzzer, chime & penalty SFX.
 */
class SoundFX {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  _ensure() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  _tone(freq, durationSec, type = "sine", gainVal = 0.16, startOffset = 0) {
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec);
  }

  buzz() {
    this._tone(440, 0.12, "triangle", 0.22, 0);
    this._tone(660, 0.18, "triangle", 0.20, 0.08);
  }

  correct() {
    this._tone(523.25, 0.12, "sine", 0.18, 0);
    this._tone(659.25, 0.12, "sine", 0.18, 0.09);
    this._tone(783.99, 0.24, "sine", 0.20, 0.18);
  }

  wrong() {
    this._tone(210, 0.18, "sawtooth", 0.14, 0);
    this._tone(155, 0.28, "sawtooth", 0.14, 0.14);
  }

  reveal() {
    this._tone(587.33, 0.1, "sine", 0.12, 0);
  }
}

export const sfx = new SoundFX();
