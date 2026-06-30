/* ========================================================
   SUM10 - Particle System  |  particles.js
   Canvas-based particle effects & screen shake
   ======================================================== */

/**
 * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
 * Todos los derechos reservados.
 */
const ParticleSystem = (() => {
  'use strict';

  /** @type {HTMLCanvasElement} */
  let canvas = null;
  /** @type {CanvasRenderingContext2D} */
  let ctxCanvas = null;
  /** @type {Particle[]} */
  let particles = [];
  let animFrameId = null;
  let running = false;

  /* ---------- Number → colour map ---------- */
  const COLORS = {
    1: '#00E5FF',
    2: '#00E676',
    3: '#FFEA00',
    4: '#FF9100',
    5: '#FF1744',
    6: '#D500F9',
    7: '#2979FF',
    8: '#F50057',
    9: '#76FF03'
  };

  /* ---------- Particle class ---------- */
  class Particle {
    /**
     * @param {number} x - start X
     * @param {number} y - start Y
     * @param {string} color - CSS colour string
     */
    /**
     * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
     * Todos los derechos reservados.
     */
    constructor(x, y, color) {
      this.x = x;
      this.y = y;
      this.color = color;

      // Random velocity: outward burst
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.5 + Math.random() * 4;
      this.vx = Math.cos(angle) * speed;
      this.vy = Math.sin(angle) * speed;

      // Size & shape
      this.size = 2 + Math.random() * 4;
      this.isCircle = Math.random() > 0.5;

      // Lifetime
      this.life = 1; // 1 → 0
      this.decay = 0.018 + Math.random() * 0.022; // ~500ms
      this.gravity = 0.06 + Math.random() * 0.04;
      this.rotation = Math.random() * Math.PI * 2;
      this.rotSpeed = (Math.random() - 0.5) * 0.2;
    }

    /**
     * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
     * Todos los derechos reservados.
     */
    update() {
      this.x += this.vx;
      this.y += this.vy;
      this.vy += this.gravity; // slight downward pull
      this.vx *= 0.98; // friction
      this.life -= this.decay;
      this.rotation += this.rotSpeed;
    }

    /**
     * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
     * Todos los derechos reservados.
     */
    draw(ctx) {
      if (this.life <= 0) return;
      ctx.save();
      ctx.globalAlpha = this.life;
      ctx.fillStyle = this.color;
      ctx.translate(this.x, this.y);
      ctx.rotate(this.rotation);

      if (this.isCircle) {
        ctx.beginPath();
        ctx.arc(0, 0, this.size * this.life, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const s = this.size * this.life;
        ctx.fillRect(-s / 2, -s / 2, s, s);
      }
      ctx.restore();
    }

    /**
     * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
     * Todos los derechos reservados.
     */
    get dead() {
      return this.life <= 0;
    }
  }

  /* ---------- Public API ---------- */

  /** Initialise the particle canvas (call once after DOM ready) */
  /**
   * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
   * Todos los derechos reservados.
   */
  function init() {
    canvas = document.getElementById('particle-canvas');
    if (!canvas) return;
    ctxCanvas = canvas.getContext('2d');
    resize();
    window.addEventListener('resize', resize);
  }

  /** Fit canvas to its CSS container */
  /**
   * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
   * Todos los derechos reservados.
   */
  function resize() {
    if (!canvas) return;
    const parent = canvas.parentElement;
    if (!parent) return;
    const rect = parent.getBoundingClientRect();
    canvas.width = rect.width * window.devicePixelRatio;
    canvas.height = rect.height * window.devicePixelRatio;
    canvas.style.width = rect.width + 'px';
    canvas.style.height = rect.height + 'px';
    if (ctxCanvas) ctxCanvas.setTransform(window.devicePixelRatio, 0, 0, window.devicePixelRatio, 0, 0);
  }

  /**
   * Emit a burst of particles at a given position.
   * @param {number} x - X relative to the canvas parent
   * @param {number} y - Y relative to the canvas parent
   * @param {number} value - block number (1-9) for colour
   * @param {number} count - number of particles (default 20)
   */
  /**
   * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
   * Todos los derechos reservados.
   */
  function emit(x, y, value, count = 20) {
    const color = COLORS[value] || '#ffffff';
    for (let i = 0; i < count; i++) {
      particles.push(new Particle(x, y, color));
    }
    if (!running) startLoop();
  }

  /**
   * Trigger a screen-shake effect on the game board.
   * @param {number} intensity - px magnitude (default 4)
   */
  /**
   * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
   * Todos los derechos reservados.
   */
  function screenShake(intensity = 4) {
    const board = document.getElementById('game-board');
    if (!board) return;
    board.classList.remove('shake');
    // Force reflow to restart animation
    void board.offsetWidth;
    board.classList.add('shake');
    board.addEventListener('animationend', () => board.classList.remove('shake'), { once: true });
  }

  /* ---------- Animation loop ---------- */

  /**
   * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
   * Todos los derechos reservados.
   */
  function startLoop() {
    if (running) return;
    running = true;
    loop();
  }

  /**
   * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
   * Todos los derechos reservados.
   */
  function loop() {
    if (!ctxCanvas) return;
    ctxCanvas.clearRect(0, 0, canvas.width / window.devicePixelRatio, canvas.height / window.devicePixelRatio);

    for (let i = particles.length - 1; i >= 0; i--) {
      particles[i].update();
      particles[i].draw(ctxCanvas);
      if (particles[i].dead) particles.splice(i, 1);
    }

    if (particles.length > 0) {
      animFrameId = requestAnimationFrame(loop);
    } else {
      running = false;
      ctxCanvas.clearRect(0, 0, canvas.width / window.devicePixelRatio, canvas.height / window.devicePixelRatio);
    }
  }

  /** Stop and clear everything */
  /**
   * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
   * Todos los derechos reservados.
   */
  function clear() {
    particles = [];
    if (animFrameId) cancelAnimationFrame(animFrameId);
    running = false;
    if (ctxCanvas) ctxCanvas.clearRect(0, 0, canvas.width / window.devicePixelRatio, canvas.height / window.devicePixelRatio);
  }

  return { init, resize, emit, screenShake, clear };
})();
