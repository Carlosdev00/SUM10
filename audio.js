/* ========================================================
   SUM10 - Audio Engine  |  audio.js
   Procedural Web Audio API – zero external files
   ======================================================== */

/**
 * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
 * Todos los derechos reservados.
 */
const AudioEngine = (() => {
  'use strict';

  /** @type {AudioContext|null} */
  let ctx = null;
  let masterGain = null;
  let muted = false;

  /* ---------- Helpers ---------- */

  /** Lazily create (or resume) the AudioContext on first user gesture. */
  /**
   * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
   * Todos los derechos reservados.
   */
  function ensureContext() {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      masterGain = ctx.createGain();
      masterGain.gain.value = 0.45; // global volume
      masterGain.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  /** Convenience: current time shortcut */
  /**
   * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
   * Todos los derechos reservados.
   */
  function now() { return ctx.currentTime; }

  /** Create a gain node connected to master */
  /**
   * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
   * Todos los derechos reservados.
   */
  function gain(value = 1) {
    const g = ctx.createGain();
    g.gain.value = value;
    g.connect(masterGain);
    return g;
  }

  /** Play a simple tone with ADSR-ish envelope */
  /**
   * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
   * Todos los derechos reservados.
   */
  function tone(freq, type, attackMs, decayMs, volume = 0.3, detune = 0) {
    const c = ensureContext();
    const t = now();
    const atk = attackMs / 1000;
    const dec = decayMs / 1000;

    const osc = c.createOscillator();
    const g = gain(0);
    osc.type = type;
    osc.frequency.value = freq;
    if (detune) osc.detune.value = detune;
    osc.connect(g);

    g.gain.setValueAtTime(0.001, t);
    g.gain.exponentialRampToValueAtTime(volume, t + atk);
    g.gain.exponentialRampToValueAtTime(0.001, t + atk + dec);

    osc.start(t);
    osc.stop(t + atk + dec + 0.05);
  }

  /** Short noise burst (white noise) */
  /**
   * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
   * Todos los derechos reservados.
   */
  function noiseBurst(durationMs = 80, volume = 0.08) {
    const c = ensureContext();
    const t = now();
    const dur = durationMs / 1000;

    const bufferSize = c.sampleRate * dur;
    const buffer = c.createBuffer(1, bufferSize, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1);

    const src = c.createBufferSource();
    src.buffer = buffer;

    const g = gain(0);
    src.connect(g);
    g.gain.setValueAtTime(volume, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);

    // High-pass filter for "air" quality
    const hp = c.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 3000;
    src.disconnect();
    src.connect(hp);
    hp.connect(g);

    src.start(t);
    src.stop(t + dur + 0.05);
  }

  /* ---------- Public Sound Methods ---------- */

  /**
   * Short pop when selecting a block in the chain.
   * @param {number} index – position in chain (0-based), pitches up each step
   */
  /**
   * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
   * Todos los derechos reservados.
   */
  function selectBlock(index = 0) {
    if (muted) return;
    ensureContext();
    // C major pentatonic ascending from C5
    const scale = [523.25, 587.33, 659.25, 783.99, 880, 987.77, 1046.5, 1174.66, 1318.5];
    const freq = scale[Math.min(index, scale.length - 1)];
    tone(freq, 'sine', 8, 90, 0.22);
  }

  /** Satisfying chord + whoosh on successful match */
  /**
   * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
   * Todos los derechos reservados.
   */
  function successMatch() {
    if (muted) return;
    ensureContext();
    // Major triad (C5 – E5 – G5)
    tone(523.25, 'sine', 10, 280, 0.2);
    tone(659.25, 'sine', 15, 260, 0.15);
    tone(783.99, 'sine', 20, 240, 0.12);
    // Octave shimmer
    tone(1046.5, 'triangle', 30, 200, 0.06);
    // Noise whoosh
    noiseBurst(150, 0.06);
  }

  /**
   * Combo sound – gets more dramatic at higher levels
   * @param {number} level – combo multiplier (2, 3, 4 …)
   */
  /**
   * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
   * Todos los derechos reservados.
   */
  function comboSound(level = 2) {
    if (muted) return;
    ensureContext();
    const base = 440 + (level * 80);
    for (let i = 0; i < Math.min(level, 5); i++) {
      setTimeout(() => {
        tone(base + i * 120, 'sine', 8, 180 + level * 30, 0.18 + i * 0.02);
        if (i === 0) tone(base * 1.5, 'triangle', 15, 150, 0.08);
      }, i * 50);
    }
    noiseBurst(100 + level * 30, 0.04 + level * 0.01);
  }

  /** Soft low bonk for failed match */
  /**
   * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
   * Todos los derechos reservados.
   */
  function failSound() {
    if (muted) return;
    ensureContext();
    tone(180, 'sine', 10, 120, 0.15);
    tone(140, 'sine', 15, 100, 0.1);
  }

  /** Descending 3-note sequence for game over */
  /**
   * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
   * Todos los derechos reservados.
   */
  function gameOverSound() {
    if (muted) return;
    ensureContext();
    const notes = [440, 349.23, 261.63]; // A4 → F4 → C4
    notes.forEach((freq, i) => {
      setTimeout(() => {
        tone(freq, 'sine', 15, 350, 0.2);
        tone(freq * 0.5, 'triangle', 20, 300, 0.08);
      }, i * 280);
    });
  }

  /** Subtle thud when blocks land after gravity */
  /**
   * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
   * Todos los derechos reservados.
   */
  function dropSound() {
    if (muted) return;
    ensureContext();
    tone(90, 'sine', 5, 60, 0.08);
  }

  /** Bright ascending arpeggio for level up */
  /**
   * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
   * Todos los derechos reservados.
   */
  function levelUpSound() {
    if (muted) return;
    ensureContext();
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((freq, i) => {
      setTimeout(() => {
        tone(freq, 'sine', 8, 200, 0.15);
        tone(freq * 2, 'triangle', 12, 160, 0.05);
      }, i * 70);
    });
    setTimeout(() => noiseBurst(120, 0.04), 250);
  }

  /** Toggle mute state */
  /**
   * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
   * Todos los derechos reservados.
   */
  function toggleMute() {
    muted = !muted;
    return muted;
  }

  /** Initialise audio context (call on first user interaction) */
  /**
   * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
   * Todos los derechos reservados.
   */
  function init() {
    ensureContext();
  }

  /* ---------- Public API ---------- */
  return {
    init,
    selectBlock,
    successMatch,
    comboSound,
    failSound,
    gameOverSound,
    dropSound,
    levelUpSound,
    toggleMute,
    /**
     * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
     * Todos los derechos reservados.
     */
    get muted() { return muted; }
  };
})();
