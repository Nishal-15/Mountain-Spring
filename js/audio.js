/**
 * audio.js
 * Procedural Web Audio API sound effects for Mountain Spring (G0491):
 * rock-scrape, ice-chip/shatter, dynamic water trickle, restoration chime,
 * moving-blocker warning rumble, win/lose jingles, and mute toggle.
 */

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.trickleGain = null;
    this.trickleStarted = false;
    this.muted = false;
    this.lastRumbleAt = 0;
  }

  /**
   * Lazily initializes AudioContext on user gesture when running in a browser.
   * Safe no-op in headless/Node environments.
   * @returns {AudioContext|null}
   */
  ensureContext() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended' && typeof this.ctx.resume === 'function') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    const AudioCtx =
      typeof window !== 'undefined'
        ? window.AudioContext || window.webkitAudioContext
        : null;

    if (!AudioCtx) {
      return null;
    }

    try {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.7;
      this.masterGain.connect(this.ctx.destination);
      return this.ctx;
    } catch {
      this.ctx = null;
      return null;
    }
  }

  /**
   * Unlocks Web Audio playback on first keyboard or mouse gesture.
   */
  unlock() {
    this.ensureContext();
  }

  /**
   * Toggles or explicitly sets mute state.
   * @param {boolean} [nextMuted]
   * @returns {boolean} Resulting muted flag.
   */
  setMuted(nextMuted) {
    this.muted = typeof nextMuted === 'boolean' ? nextMuted : !this.muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.muted ? 0 : 0.7,
        this.ctx.currentTime,
        0.02
      );
    }
    return this.muted;
  }

  /**
   * Plays a rock-scrape / heavy earth-shift filtered noise burst.
   */
  playRockScrape() {
    const ctx = this.ensureContext();
    if (!ctx || this.muted) {
      return;
    }

    const now = ctx.currentTime;
    const duration = 0.24;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(240, now);
    filter.frequency.exponentialRampToValueAtTime(95, now + duration);
    filter.Q.value = 1.8;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start(now);
  }

  /**
   * Plays a crystalline ice-chip ping (or multi-ping shatter on clear).
   * @param {boolean} [isShatter=false]
   */
  playIceChip(isShatter = false) {
    const ctx = this.ensureContext();
    if (!ctx || this.muted) {
      return;
    }

    const now = ctx.currentTime;
    const freqs = isShatter ? [1320, 1760, 2240, 2680] : [1560, 2080];

    freqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + idx * 0.028;
      const dur = isShatter ? 0.16 : 0.09;

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.72, start + dur);

      gain.gain.setValueAtTime(0.18, start);
      gain.gain.exponentialRampToValueAtTime(0.005, start + dur);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + dur);
    });
  }

  /**
   * Adjusts continuous gentle water trickle volume proportionally to flowRatio.
   * @param {number} flowRatio - Normalized 0..1 water flow progress.
   * @param {boolean} active - True during active PLAYING state.
   */
  updateWaterTrickle(flowRatio, active) {
    if (!this.ctx || !this.masterGain) {
      return;
    }

    if (!this.trickleStarted && active && flowRatio > 0) {
      this.startTrickleLoop();
    }

    if (!this.trickleGain) {
      return;
    }

    const targetGain =
      active && !this.muted && flowRatio > 0
        ? Math.min(0.14, 0.02 + flowRatio * 0.12)
        : 0;

    this.trickleGain.gain.setTargetAtTime(targetGain, this.ctx.currentTime, 0.08);
  }

  /**
   * Starts a looping filtered noise buffer for ambient water trickle.
   */
  startTrickleLoop() {
    if (!this.ctx || this.trickleStarted) {
      return;
    }
    this.trickleStarted = true;

    const duration = 1.5;
    const bufferSize = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.45;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1150;
    filter.Q.value = 1.4;

    this.trickleGain = this.ctx.createGain();
    this.trickleGain.gain.value = 0;

    src.connect(filter);
    filter.connect(this.trickleGain);
    this.trickleGain.connect(this.masterGain);
    src.start();
  }

  /**
   * Plays a sparkling ascending chime when the spring is restored.
   */
  playRestorationChime() {
    this.playNotes([523.25, 659.25, 783.99, 987.77, 1174.66], 0.07, 0.35, 'sine', 0.18);
  }

  /**
   * Plays a low warning rumble when a moving blocker telegraphs near a channel.
   */
  playWarningRumble() {
    const ctx = this.ensureContext();
    if (!ctx || this.muted) {
      return;
    }

    const now = ctx.currentTime;
    if (now - this.lastRumbleAt < 0.75) {
      return;
    }
    this.lastRumbleAt = now;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(68, now);
    osc.frequency.linearRampToValueAtTime(52, now + 0.28);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 180;

    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.005, now + 0.3);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  /**
   * Plays an uplifting victory jingle on LEVEL_COMPLETE / WIN.
   */
  playWinJingle() {
    this.playNotes([392.0, 493.88, 587.33, 783.99], 0.09, 0.32, 'triangle', 0.2);
  }

  /**
   * Plays a descending minor cadence on LOSE.
   */
  playLoseJingle() {
    this.playNotes([329.63, 293.66, 261.63, 220.0], 0.11, 0.3, 'triangle', 0.18);
  }

  /**
   * Helper playing a sequence of timed oscillator notes.
   * @param {number[]} freqs
   * @param {number} stepSec
   * @param {number} noteDur
   * @param {OscillatorType} type
   * @param {number} peakGain
   */
  playNotes(freqs, stepSec, noteDur, type, peakGain) {
    const ctx = this.ensureContext();
    if (!ctx || this.muted) {
      return;
    }

    const now = ctx.currentTime;
    freqs.forEach((freq, idx) => {
      const start = now + idx * stepSec;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(peakGain, start);
      gain.gain.exponentialRampToValueAtTime(0.005, start + noteDur);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + noteDur);
    });
  }
}

export const sound = new SoundEngine();
