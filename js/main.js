/**
 * main.js
 * Entry point for Mountain Spring (G0491).
 * Binds the 960x540 canvas, initializes the central game state, and starts
 * the requestAnimationFrame loop.
 */

import { initGame, updateGame, renderGame } from './game.js';

const MAX_DELTA_SECONDS = 0.05;

/**
 * Bootstraps the canvas and starts the main render/update loop.
 */
function bootstrap() {
  const canvas = document.getElementById('game-canvas');
  if (!canvas) {
    throw new Error('Could not find #game-canvas element.');
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('2D rendering context is unavailable.');
  }

  initGame();

  let lastTimestamp = performance.now();

  function frame(timestamp) {
    const rawDelta = (timestamp - lastTimestamp) / 1000;
    const dt = Math.min(Math.max(rawDelta, 0), MAX_DELTA_SECONDS);
    lastTimestamp = timestamp;

    updateGame(dt);
    renderGame(ctx);

    window.requestAnimationFrame(frame);
  }

  // Render initial frame immediately and begin the animation loop
  renderGame(ctx);
  window.requestAnimationFrame(frame);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap, { once: true });
} else {
  bootstrap();
}
