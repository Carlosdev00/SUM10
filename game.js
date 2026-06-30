/* ========================================================
   SUM10 - Core Game Engine  |  game.js
   ======================================================== */

/**
 * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
 * Todos los derechos reservados.
 */
const Game = (() => {
  'use strict';

  /* ==========================================================
     CONSTANTS
     ========================================================== */
  const COLS = 6;
  const ROWS = 8;
  const TARGET_SUM = 10;
  const COMBO_WINDOW = 2000;               // ms – combo chain window
  const POINTS_BASE = 10;                  // base score per match
  const POINTS_CHAIN_BONUS = 5;            // extra per block beyond 2
  const LEVEL_THRESHOLD = 100;             // points per level-up

  /* Weighted distribution for number generation.
     Numbers that pair easily to 10 (1-4, 6-9) appear more;
     5 appears less often since 5+5 is trivially easy. */
  const WEIGHTS = [
    /* 1 */ 14,
    /* 2 */ 14,
    /* 3 */ 13,
    /* 4 */ 13,
    /* 5 */ 6,
    /* 6 */ 10,
    /* 7 */ 10,
    /* 8 */ 10,
    /* 9 */ 10
  ];
  const WEIGHT_SUM = WEIGHTS.reduce((a, b) => a + b, 0);

  /* ==========================================================
     STATE
     ========================================================== */
  /** @type {{ value: number|null, el: HTMLElement, row: number, col: number, id: string }[][]} */
  let grid = [];                  // grid[row][col]
  let chain = [];                 // currently selected cells (in order)
  let runningSum = 0;
  let score = 0;
  let level = 1;
  let comboMultiplier = 1;
  let maxCombo = 1;
  let lastMatchTime = 0;          // timestamp of last successful match
  let currentMode = 'infinite';
  let timerValue = 0; // tenths of seconds for challenge, seconds for others
  let timeSurvived = 0;
  let timerInterval = null;
  let gameOver = false;
  let isDragging = false;
  let audioInitialised = false;
  let cellIdCounter = 0;
  let hintHidden = false;
  let processingMatch = false;    // lock to prevent input during animations

  /* DOM refs (cached after init) */
  let boardEl, scoreEl, levelEl, timerEl, sumBubble, sumBubbleText;
  let comboPopup, comboTextEl, hintEl;
  let gameOverOverlay, gameOverTitle, finalScoreEl, bestScoreEl, finalTimeEl, maxComboEl;
  let levelUpOverlay, levelUpNumber;
  let connectionSvg;
  let soundBtn, soundOnIcon, soundOffIcon;
  let mainMenuOverlay, btnMenu, btnBackMenu, btnModeInfinite, btnModeTime, btnModeChallenge;
  let btnBestScores, btnGoMenu, bestScoresOverlay, btnCloseScores;
  let bestScoreInfiniteEl, bestScoreTimeAttackEl, bestScoreChallengeEl;

  /* ==========================================================
     INITIALISE
     ========================================================== */

  /**
   * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
   * Todos los derechos reservados.
   */
  function init() {
    cacheDom();
    bindEvents();
    ParticleSystem.init();
    showMainMenu();
  }

  /**
   * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
   * Todos los derechos reservados.
   */
  function showMainMenu() {
    if (timerInterval) clearInterval(timerInterval);
    gameOver = true;
    gameOverOverlay.classList.remove('visible');
    gameOverOverlay.setAttribute('aria-hidden', 'true');
    mainMenuOverlay.classList.remove('hidden');
  }

  /**
   * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
   * Todos los derechos reservados.
   */
  function cacheDom() {
    boardEl          = document.getElementById('game-board');
    scoreEl          = document.getElementById('score-display');
    levelEl          = document.getElementById('level-display');
    timerEl          = document.getElementById('timer-display');
    sumBubble        = document.getElementById('sum-bubble');
    sumBubbleText    = document.getElementById('sum-bubble-text');
    comboPopup       = document.getElementById('combo-popup');
    comboTextEl      = document.getElementById('combo-text');
    hintEl           = document.getElementById('hint-text');
    gameOverOverlay  = document.getElementById('game-over-overlay');
    gameOverTitle    = document.getElementById('game-over-title');
    finalScoreEl     = document.getElementById('final-score');
    bestScoreEl      = document.getElementById('best-score');
    finalTimeEl      = document.getElementById('final-time');
    maxComboEl       = document.getElementById('max-combo');
    levelUpOverlay   = document.getElementById('level-up-overlay');
    levelUpNumber    = document.getElementById('level-up-number');
    connectionSvg    = document.getElementById('connection-lines');
    soundBtn         = document.getElementById('btn-sound');
    soundOnIcon      = document.getElementById('sound-on-icon');
    soundOffIcon     = document.getElementById('sound-off-icon');
    mainMenuOverlay  = document.getElementById('main-menu-overlay');
    btnMenu          = document.getElementById('btn-menu');
    btnBackMenu      = document.getElementById('btn-back-menu');
    btnModeInfinite  = document.getElementById('btn-mode-infinite');
    btnModeTime      = document.getElementById('btn-mode-time');
    btnModeChallenge = document.getElementById('btn-mode-challenge');
    btnBestScores    = document.getElementById('btn-best-scores');
    btnGoMenu        = document.getElementById('btn-go-menu');
    bestScoresOverlay = document.getElementById('best-scores-overlay');
    btnCloseScores   = document.getElementById('btn-close-scores');
    bestScoreInfiniteEl = document.getElementById('best-score-infinite');
    bestScoreTimeAttackEl = document.getElementById('best-score-time-attack');
    bestScoreChallengeEl = document.getElementById('best-score-challenge');
  }

  /**
   * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
   * Todos los derechos reservados.
   */
  function bindEvents() {
    // Menu buttons
    btnModeInfinite.addEventListener('click', () => { ensureAudio(); startNewGame('infinite'); });
    btnModeTime.addEventListener('click', () => { ensureAudio(); startNewGame('time_attack'); });
    btnModeChallenge.addEventListener('click', () => { ensureAudio(); startNewGame('challenge'); });
    btnBestScores.addEventListener('click', () => { ensureAudio(); openBestScores(); });
    btnCloseScores.addEventListener('click', () => { ensureAudio(); closeBestScores(); });
    
    btnMenu.addEventListener('click', () => { showMainMenu(); });
    btnBackMenu.addEventListener('click', () => { ensureAudio(); showMainMenu(); });
    btnGoMenu.addEventListener('click', () => { ensureAudio(); showMainMenu(); });

    // Restart button
    document.getElementById('btn-restart').addEventListener('click', () => {
      ensureAudio();
      startNewGame(currentMode);
    });
    document.getElementById('btn-play-again').addEventListener('click', () => {
      ensureAudio();
      startNewGame(currentMode);
    });

    // Sound toggle
    soundBtn.addEventListener('click', () => {
      const muted = AudioEngine.toggleMute();
      soundOnIcon.style.display = muted ? 'none' : '';
      soundOffIcon.style.display = muted ? '' : 'none';
    });

    // Touch events on the board
    boardEl.addEventListener('touchstart', onPointerDown, { passive: false });
    boardEl.addEventListener('touchmove', onPointerMove, { passive: false });
    boardEl.addEventListener('touchend', onPointerUp, { passive: false });
    boardEl.addEventListener('touchcancel', onPointerUp, { passive: false });

    // Mouse events (desktop fallback)
    boardEl.addEventListener('mousedown', onPointerDown);
    window.addEventListener('mousemove', onPointerMove);
    window.addEventListener('mouseup', onPointerUp);

    // Prevent context menu on long press
    boardEl.addEventListener('contextmenu', e => e.preventDefault());
  }

  /**
   * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
   * Todos los derechos reservados.
   */
  function ensureAudio() {
    if (!audioInitialised) {
      AudioEngine.init();
      audioInitialised = true;
    }
  }

  /* ==========================================================
     NEW GAME
     ========================================================== */

  /**
   * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
   * Todos los derechos reservados.
   */
  function startNewGame(mode = 'infinite') {
    currentMode = mode;
    mainMenuOverlay.classList.add('hidden');
    
    // Reset state
    score = 0;
    level = 1;
    comboMultiplier = 1;
    maxCombo = 1;
    timerValue = (mode === 'time_attack') ? 600 : (mode === 'challenge' ? 50 : 0); // stored in tenths of second
    timeSurvived = 0;
    lastMatchTime = 0;
    gameOver = false;
    processingMatch = false;
    chain = [];
    runningSum = 0;
    isDragging = false;

    // Clear timers
    if (timerInterval) clearInterval(timerInterval);

    // Hide overlays
    gameOverOverlay.classList.remove('visible');
    gameOverOverlay.setAttribute('aria-hidden', 'true');
    hideSumBubble();

    // Update UI
    updateScoreDisplay();
    levelEl.textContent = '1';
    timerEl.classList.remove('time-warning');
    updateTimerDisplay();

    // Build grid
    buildGrid();

    // Start timers
    timerInterval = setInterval(tickTimer, 100); // tick every 100ms

    // Show hint for first-time
    if (!hintHidden) {
      hintEl.classList.remove('hidden');
      setTimeout(() => {
        hintEl.classList.add('hidden');
        hintHidden = true;
      }, 3000);
    }

    // Resize particles
    ParticleSystem.resize();
  }

  /* ==========================================================
     GRID CONSTRUCTION
     ========================================================== */

  /**
   * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
   * Todos los derechos reservados.
   */
  function buildGrid() {
    boardEl.innerHTML = '';
    connectionSvg.innerHTML = '';
    grid = [];

    for (let r = 0; r < ROWS; r++) {
      grid[r] = [];
      for (let c = 0; c < COLS; c++) {
        const isEmpty = false;
        const value = randomValue();
        const cell = createCellElement(r, c, value);
        boardEl.appendChild(cell);

        grid[r][c] = {
          value,
          el: cell,
          row: r,
          col: c,
          id: `cell-${cellIdCounter++}`
        };

        // Fall-in animation for initial blocks
        if (!isEmpty) {
          cell.style.animationDelay = `${(r * COLS + c) * 25}ms`;
          cell.classList.add('fall-in');
        }
      }
    }
  }

  /** Create a DOM element for a cell */
  /**
   * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
   * Todos los derechos reservados.
   */
  function createCellElement(row, col, value) {
    const el = document.createElement('div');
    el.classList.add('cell');
    el.dataset.row = row;
    el.dataset.col = col;

    if (value === null) {
      el.classList.add('empty');
      el.dataset.value = '';
    } else {
      el.dataset.value = value;
      const span = document.createElement('span');
      span.classList.add('cell-number');
      span.textContent = value;
      el.appendChild(span);
    }
    return el;
  }

  /** Generate a random number 1-9 with weighted probability */
  /**
   * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
   * Todos los derechos reservados.
   */
  function randomValue() {
    let r = Math.random() * WEIGHT_SUM;
    for (let i = 0; i < WEIGHTS.length; i++) {
      r -= WEIGHTS[i];
      if (r <= 0) return i + 1;
    }
    return 1; // fallback
  }

  /* ==========================================================
     INPUT HANDLING
     ========================================================== */

  /** Get cell under a point (client coordinates) */
  /**
   * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
   * Todos los derechos reservados.
   */
  function getCellAt(clientX, clientY) {
    const el = document.elementFromPoint(clientX, clientY);
    if (!el) return null;
    const cellEl = el.closest('.cell');
    if (!cellEl || cellEl.classList.contains('empty')) return null;
    const r = parseInt(cellEl.dataset.row, 10);
    const c = parseInt(cellEl.dataset.col, 10);
    if (isNaN(r) || isNaN(c)) return null;
    return grid[r]?.[c] ?? null;
  }

  /** Extract client coordinates from touch or mouse event */
  /**
   * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
   * Todos los derechos reservados.
   */
  function getXY(e) {
    if (e.touches && e.touches.length > 0) {
      return { x: e.touches[0].clientX, y: e.touches[0].clientY };
    }
    return { x: e.clientX, y: e.clientY };
  }

  /** Are two cells adjacent (8-directional)? */
  /**
   * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
   * Todos los derechos reservados.
   */
  function isAdjacent(a, b) {
    const dr = Math.abs(a.row - b.row);
    const dc = Math.abs(a.col - b.col);
    return dr <= 1 && dc <= 1 && !(dr === 0 && dc === 0);
  }

  /** Is a cell already in the chain? */
  /**
   * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
   * Todos los derechos reservados.
   */
  function isInChain(cell) {
    return chain.some(c => c.row === cell.row && c.col === cell.col);
  }

  /* ---------- Pointer events ---------- */

  /**
   * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
   * Todos los derechos reservados.
   */
  function onPointerDown(e) {
    if (gameOver || processingMatch) return;
    e.preventDefault();
    ensureAudio();

    const { x, y } = getXY(e);
    const cell = getCellAt(x, y);
    if (!cell || cell.value === null) return;

    isDragging = true;
    chain = [cell];
    runningSum = cell.value;

    cell.el.classList.add('selected');
    AudioEngine.selectBlock(0);
    vibrate(15);
    showSumBubble(x, y);
    updateSumBubbleText();
    drawConnections();
  }

  /**
   * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
   * Todos los derechos reservados.
   */
  function onPointerMove(e) {
    if (!isDragging || gameOver || processingMatch) return;
    e.preventDefault();

    const { x, y } = getXY(e);
    const cell = getCellAt(x, y);
    moveSumBubble(x, y);

    if (!cell || cell.value === null) return;

    // Allow un-selecting the previous cell (backtrack)
    if (chain.length >= 2) {
      const prev = chain[chain.length - 2];
      if (cell.row === prev.row && cell.col === prev.col) {
        // Backtrack: remove last cell from chain
        const removed = chain.pop();
        removed.el.classList.remove('selected');
        runningSum -= removed.value;
        updateSumBubbleText();
        drawConnections();
        AudioEngine.selectBlock(Math.max(0, chain.length - 1));
        return;
      }
    }

    // Skip if already in chain
    if (isInChain(cell)) return;

    // Must be adjacent to last cell
    const last = chain[chain.length - 1];
    if (!isAdjacent(last, cell)) return;

    // Check sum limit
    if (runningSum + cell.value > TARGET_SUM) {
      // Shake feedback on the cell
      cell.el.classList.add('overflow-shake');
      cell.el.addEventListener('animationend', () => {
        cell.el.classList.remove('overflow-shake');
      }, { once: true });
      vibrate(30);
      return;
    }

    // Add to chain
    chain.push(cell);
    runningSum += cell.value;
    cell.el.classList.add('selected');
    AudioEngine.selectBlock(chain.length - 1);
    vibrate(15);
    updateSumBubbleText();
    drawConnections();
  }

  /**
   * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
   * Todos los derechos reservados.
   */
  function onPointerUp(e) {
    if (!isDragging) return;
    e.preventDefault();
    isDragging = false;
    hideSumBubble();
    clearConnections();

    if (chain.length < 2) {
      // Single tap – just deselect
      clearChainVisuals();
      chain = [];
      runningSum = 0;
      return;
    }

    if (runningSum === TARGET_SUM) {
      handleSuccessfulMatch();
    } else {
      handleFailedMatch();
    }
  }

  /* ==========================================================
     MATCH LOGIC
     ========================================================== */

  /**
   * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
   * Todos los derechos reservados.
   */
  function handleSuccessfulMatch() {
    processingMatch = true;

    // Calculate score
    const chainLen = chain.length;
    const basePoints = POINTS_BASE + Math.max(0, chainLen - 2) * POINTS_CHAIN_BONUS;

    // Combo logic
    const now = Date.now();
    if (now - lastMatchTime < COMBO_WINDOW) {
      comboMultiplier++;
      if (comboMultiplier > maxCombo) maxCombo = comboMultiplier;
    } else {
      comboMultiplier = 1;
    }
    lastMatchTime = now;

    const totalPoints = basePoints * comboMultiplier;
    score += totalPoints;

    // Update UI
    updateScoreDisplay();
    checkLevelUp();

    // Combo popup
    if (comboMultiplier >= 2) {
      showComboPopup(comboMultiplier);
      AudioEngine.comboSound(comboMultiplier);
      ParticleSystem.screenShake(2 + comboMultiplier);
    }

    // Sound & haptic
    AudioEngine.successMatch();
    vibrate(40);

    if (currentMode === 'challenge') {
      timerValue = 50; // reset to 5.0s
      updateTimerDisplay();
    }

    // Animate explosions & particles
    explodeChain();
  }

  /**
   * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
   * Todos los derechos reservados.
   */
  function handleFailedMatch() {
    AudioEngine.failSound();
    vibrate(20);

    // Nope animation
    chain.forEach(cell => {
      cell.el.classList.add('nope');
      cell.el.addEventListener('animationend', () => {
        cell.el.classList.remove('nope');
      }, { once: true });
    });

    clearChainVisuals();
    chain = [];
    runningSum = 0;
  }

  /* ==========================================================
     EXPLOSIONS & GRAVITY
     ========================================================== */

  /**
   * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
   * Todos los derechos reservados.
   */
  function explodeChain() {
    const cellsToRemove = [...chain];
    chain = [];
    runningSum = 0;

    // Explode animation & particles
    cellsToRemove.forEach(cell => {
      cell.el.classList.remove('selected');
      cell.el.classList.add('exploding');

      // Particle burst at cell centre
      const rect = cell.el.getBoundingClientRect();
      const boardRect = boardEl.getBoundingClientRect();
      const cx = rect.left + rect.width / 2 - boardRect.left;
      const cy = rect.top + rect.height / 2 - boardRect.top;
      ParticleSystem.emit(cx, cy, cell.value, 18);
    });

    // After explosion animation, clear cells and apply gravity
    setTimeout(() => {
      cellsToRemove.forEach(cell => {
        cell.value = null;
        cell.el.classList.remove('exploding', 'selected');
        cell.el.classList.add('empty');
        cell.el.dataset.value = '';
        const numSpan = cell.el.querySelector('.cell-number');
        if (numSpan) numSpan.textContent = '';
      });

      applyGravity();
    }, 380);
  }

  /** Gravity: blocks fall to fill empty spaces below them */
  /**
   * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
   * Todos los derechos reservados.
   */
  function applyGravity() {
    let moved = false;

    // Process each column: collect values bottom-up, repack
    for (let c = 0; c < COLS; c++) {
      const values = [];
      for (let r = ROWS - 1; r >= 0; r--) {
        if (grid[r][c].value !== null) {
          values.push(grid[r][c].value);
        }
      }

      // Fill column from bottom with collected values, rest null
      for (let r = ROWS - 1; r >= 0; r--) {
        const idx = ROWS - 1 - r;
        const newVal = idx < values.length ? values[idx] : null;
        const oldVal = grid[r][c].value;

        if (oldVal !== newVal) {
          moved = true;
          grid[r][c].value = newVal;
          updateCellDOM(grid[r][c]);

          if (newVal !== null) {
            grid[r][c].el.classList.remove('fall-in', 'empty');
            void grid[r][c].el.offsetWidth; // force reflow
            grid[r][c].el.classList.add('fall-in');
          }
        }
      }
    }

    if (moved) AudioEngine.dropSound();

    // After gravity settles, fill empty spaces and unlock input
    setTimeout(() => {
      fillEmptyTop();
      setTimeout(() => {
        processingMatch = false;
        checkGameOver();
      }, 450);
    }, 350);
  }

  /** Fill empty cells with new random values */
  /**
   * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
   * Todos los derechos reservados.
   */
  function fillEmptyTop() {
    let filled = false;
    for (let c = 0; c < COLS; c++) {
      for (let r = 0; r < ROWS; r++) {
        if (grid[r][c].value === null) {
          const val = randomValue();
          grid[r][c].value = val;
          updateCellDOM(grid[r][c]);
          grid[r][c].el.classList.remove('empty');
          grid[r][c].el.classList.add('fall-in');
          grid[r][c].el.style.animationDelay = `${r * 40 + c * 20}ms`;
          filled = true;
        }
      }
    }
    if (filled) AudioEngine.dropSound();
  }

  /** Update a cell's DOM element to match its data */
  /**
   * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
   * Todos los derechos reservados.
   */
  function updateCellDOM(cell) {
    const el = cell.el;
    if (cell.value === null) {
      el.classList.add('empty');
      el.dataset.value = '';
      const span = el.querySelector('.cell-number');
      if (span) span.textContent = '';
    } else {
      el.classList.remove('empty');
      el.dataset.value = cell.value;
      let span = el.querySelector('.cell-number');
      if (!span) {
        span = document.createElement('span');
        span.classList.add('cell-number');
        el.appendChild(span);
      }
      span.textContent = cell.value;
    }
  }



  /* ==========================================================
     GAME OVER CHECK
     ========================================================== */

  /**
   * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
   * Todos los derechos reservados.
   */
  function checkGameOver() {
    if (gameOver) return;

    // Board must be completely full AND have no valid moves
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (grid[r][c].value === null) return; // still has space
      }
    }

    // Board is full – check if any valid chain sums to 10
    if (!hasValidMoves()) {
      triggerGameOver();
    }
  }

  /** DFS-based check: is there any connected chain of ≥2 cells summing to 10? */
  /**
   * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
   * Todos los derechos reservados.
   */
  function hasValidMoves() {
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (grid[r][c].value === null) continue;
        if (dfsCheck(r, c, 0, new Set())) return true;
      }
    }
    return false;
  }

  /**
   * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
   * Todos los derechos reservados.
   */
  function dfsCheck(r, c, currentSum, visited) {
    const val = grid[r][c].value;
    if (val === null) return false;
    const newSum = currentSum + val;
    if (newSum > TARGET_SUM) return false;

    const key = r * COLS + c;
    if (visited.has(key)) return false;
    visited.add(key);

    if (newSum === TARGET_SUM && visited.size >= 2) return true;

    // Explore 8 neighbours
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nr = r + dr;
        const nc = c + dc;
        if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS) continue;
        if (dfsCheck(nr, nc, newSum, visited)) return true;
      }
    }

    visited.delete(key);
    return false;
  }

  /**
   * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
   * Todos los derechos reservados.
   */
  function triggerGameOver(titleText = 'GAME OVER') {
    if (gameOver) return; // prevent double-trigger
    gameOver = true;
    clearInterval(timerInterval);

    gameOverTitle.textContent = titleText;
    AudioEngine.gameOverSound();
    vibrate(100);

    // Populate overlay
    finalScoreEl.textContent = score;
    finalTimeEl.textContent = formatTime(Math.floor(timeSurvived / 1000));
    maxComboEl.textContent = `x${maxCombo}`;

    // Best score (localStorage)
    const modeBestKey = `sum10_best_${currentMode}`;
    let prevBest = parseInt(localStorage.getItem(modeBestKey) || '0', 10);
    
    // Fallback migration from old key for infinite mode
    if (prevBest === 0 && currentMode === 'infinite') {
      prevBest = parseInt(localStorage.getItem('sum10_best') || '0', 10);
    }
    
    const best = Math.max(prevBest, score);
    localStorage.setItem(modeBestKey, best);
    bestScoreEl.textContent = best;

    // Animate score count-up
    animateCountUp(finalScoreEl, score);

    // Show overlay with slight delay for dramatic effect
    setTimeout(() => {
      gameOverOverlay.classList.add('visible');
      gameOverOverlay.setAttribute('aria-hidden', 'false');
    }, 600);
  }

  /** Animate a number counting up from 0 → target */
  /**
   * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
   * Todos los derechos reservados.
   */
  function animateCountUp(el, target) {
    if (target === 0) { el.textContent = '0'; return; }
    const duration = 800;
    const start = performance.now();
    const step = (now) => {
      const elapsed = now - start;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3); // ease-out cubic
      el.textContent = Math.round(eased * target);
      if (progress < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  /* ==========================================================
     TIMER
     ========================================================== */

  /**
   * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
   * Todos los derechos reservados.
   */
  function tickTimer() {
    if (gameOver) return;
    
    timeSurvived += 100;

    if (currentMode === 'infinite') {
      timerValue += 1;
    } else if (currentMode === 'time_attack') {
      timerValue -= 1;
      if (timerValue <= 0) {
        timerValue = 0;
        triggerGameOver("TIME'S UP!");
      }
    } else if (currentMode === 'challenge') {
      timerValue -= 1;
      if (timerValue <= 0) {
        timerValue = 0;
        triggerGameOver("TIME'S UP!");
      }
    }
    updateTimerDisplay();
  }

  /**
   * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
   * Todos los derechos reservados.
   */
  function updateTimerDisplay() {
    if (currentMode === 'infinite') {
      timerEl.textContent = formatTime(Math.floor(timerValue / 10));
    } else if (currentMode === 'time_attack') {
      timerEl.textContent = formatTime(Math.floor(timerValue / 10));
      if (timerValue <= 100) timerEl.classList.add('time-warning');
      else timerEl.classList.remove('time-warning');
    } else if (currentMode === 'challenge') {
      timerEl.textContent = (timerValue / 10).toFixed(1) + 's';
      if (timerValue <= 20) timerEl.classList.add('time-warning');
      else timerEl.classList.remove('time-warning');
    }
  }

  /**
   * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
   * Todos los derechos reservados.
   */
  function formatTime(seconds) {
    const m = String(Math.floor(seconds / 60)).padStart(2, '0');
    const s = String(seconds % 60).padStart(2, '0');
    return `${m}:${s}`;
  }

  /* ==========================================================
     SCORE & LEVEL
     ========================================================== */

  /**
   * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
   * Todos los derechos reservados.
   */
  function updateScoreDisplay() {
    scoreEl.textContent = score;
    scoreEl.classList.add('bump');
    setTimeout(() => scoreEl.classList.remove('bump'), 180);
  }

  /**
   * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
   * Todos los derechos reservados.
   */
  function checkLevelUp() {
    const newLevel = Math.floor(score / LEVEL_THRESHOLD) + 1;
    if (newLevel > level) {
      level = newLevel;
      levelEl.textContent = level;
      AudioEngine.levelUpSound();
      showLevelUp(level);
    }
  }

  /**
   * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
   * Todos los derechos reservados.
   */
  function showLevelUp(lvl) {
    levelUpNumber.textContent = lvl;
    levelUpOverlay.classList.remove('show');
    void levelUpOverlay.offsetWidth;
    levelUpOverlay.classList.add('show');
    levelUpOverlay.addEventListener('animationend', () => {
      levelUpOverlay.classList.remove('show');
    }, { once: true });
  }

  /* ==========================================================
     COMBO POPUP
     ========================================================== */

  /**
   * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
   * Todos los derechos reservados.
   */
  function showComboPopup(multiplier) {
    comboTextEl.textContent = `x${multiplier} COMBO!`;
    comboPopup.classList.remove('show');
    void comboPopup.offsetWidth;
    comboPopup.classList.add('show');
    comboPopup.addEventListener('animationend', () => {
      comboPopup.classList.remove('show');
    }, { once: true });
  }

  /* ==========================================================
     SUM BUBBLE (follows finger)
     ========================================================== */

  /**
   * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
   * Todos los derechos reservados.
   */
  function showSumBubble(x, y) {
    sumBubble.classList.add('visible');
    sumBubble.classList.remove('success');
    moveSumBubble(x, y);
  }

  /**
   * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
   * Todos los derechos reservados.
   */
  function moveSumBubble(x, y) {
    sumBubble.style.left = `${x}px`;
    sumBubble.style.top = `${y - 60}px`;
  }

  /**
   * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
   * Todos los derechos reservados.
   */
  function hideSumBubble() {
    sumBubble.classList.remove('visible', 'success');
  }

  /**
   * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
   * Todos los derechos reservados.
   */
  function updateSumBubbleText() {
    if (chain.length === 0) return;
    const parts = chain.map(c => c.value).join(' + ');
    sumBubbleText.textContent = `${parts} = ${runningSum}`;

    if (runningSum === TARGET_SUM) {
      sumBubble.classList.add('success');
    } else {
      sumBubble.classList.remove('success');
    }
  }

  /* ==========================================================
     CONNECTION LINES (SVG)
     ========================================================== */

  /**
   * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
   * Todos los derechos reservados.
   */
  function drawConnections() {
    connectionSvg.innerHTML = '';
    if (chain.length < 2) return;

    const svgRect = connectionSvg.getBoundingClientRect();

    for (let i = 0; i < chain.length - 1; i++) {
      const a = chain[i].el.getBoundingClientRect();
      const b = chain[i + 1].el.getBoundingClientRect();

      const x1 = a.left + a.width / 2 - svgRect.left;
      const y1 = a.top + a.height / 2 - svgRect.top;
      const x2 = b.left + b.width / 2 - svgRect.left;
      const y2 = b.top + b.height / 2 - svgRect.top;

      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      line.setAttribute('x1', x1);
      line.setAttribute('y1', y1);
      line.setAttribute('x2', x2);
      line.setAttribute('y2', y2);

      // Turn green when sum is perfect
      if (runningSum === TARGET_SUM) {
        line.style.stroke = 'rgba(0, 230, 118, 0.8)';
        line.style.filter = 'drop-shadow(0 0 6px rgba(0,230,118,0.5))';
      }

      connectionSvg.appendChild(line);
    }
  }

  /**
   * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
   * Todos los derechos reservados.
   */
  function clearConnections() {
    connectionSvg.innerHTML = '';
  }

  /* ==========================================================
     VISUAL HELPERS
     ========================================================== */

  /**
   * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
   * Todos los derechos reservados.
   */
  function clearChainVisuals() {
    chain.forEach(cell => cell.el.classList.remove('selected'));
  }

  /** Mobile haptic feedback */
  /**
   * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
   * Todos los derechos reservados.
   */
  function vibrate(ms) {
    if (navigator.vibrate) navigator.vibrate(ms);
  }

  /* ==========================================================
     BEST SCORES OVERLAY ACTIONS
     ========================================================== */

  /**
   * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
   * Todos los derechos reservados.
   */
  function openBestScores() {
    const infBest = localStorage.getItem('sum10_best_infinite') || localStorage.getItem('sum10_best') || '0';
    const taBest = localStorage.getItem('sum10_best_time_attack') || '0';
    const chBest = localStorage.getItem('sum10_best_challenge') || '0';

    bestScoreInfiniteEl.textContent = infBest;
    bestScoreTimeAttackEl.textContent = taBest;
    bestScoreChallengeEl.textContent = chBest;

    bestScoresOverlay.classList.add('visible');
    bestScoresOverlay.setAttribute('aria-hidden', 'false');
  }

  /**
   * Copyright (c) 2026 Carlos Eduardo Talero Angel — Bogotá, Colombia.
   * Todos los derechos reservados.
   */
  function closeBestScores() {
    bestScoresOverlay.classList.remove('visible');
    bestScoresOverlay.setAttribute('aria-hidden', 'true');
  }

  /* ==========================================================
     BOOT
     ========================================================== */

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  return { restart: startNewGame };
})();
