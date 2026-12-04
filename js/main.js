/**
 * main.js
 * Entry point for Mountain Spring (G0491).
 * Manages the requestAnimationFrame loop, delta-time clamping, input frame
 * lifecycle, separate update(dt) and render() steps, and FPS sampling.
 */

import {
  initGame,
  handleGlobalInput,
  update,
  render as renderScene,
  setFpsMetrics,
} from './game.js';
import { createInputManager } from './input.js';

const MAX_DELTA_SECONDS = 0.05;
const FPS_SAMPLE_WINDOW_SECONDS = 0.25;

/**
 * Creates a rolling FPS sampler updated on every animation frame.
 * @returns {{ sample: (rawDeltaSeconds: number) => void }} FPS tracker helper.
 */
function createFpsTracker() {
  let frames = 0;
  let elapsed = 0;
  let primed = false;

  return {
    sample(rawDeltaSeconds) {
      if (rawDeltaSeconds <= 0) {
        return;
      }

      frames += 1;
      elapsed += rawDeltaSeconds;

      // Publish an early reading after 3 frames, then refresh every 0.25s
      if ((!primed && frames >= 3) || elapsed >= FPS_SAMPLE_WINDOW_SECONDS) {
        const fps = frames / elapsed;
        const avgFrameMs = (elapsed / frames) * 1000;
        setFpsMetrics(fps, avgFrameMs);
        frames = 0;
        elapsed = 0;
        primed = true;
      }
    },
  };
}

/**
 * Bootstraps the canvas, binds the input manager, and starts the rAF loop.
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

  const input = createInputManager(canvas);
  initGame(input);

  const fpsTracker = createFpsTracker();
  let lastTimestamp = performance.now();

  /**
   * Renders the current game state to the 2D canvas.
   */
  function render() {
    renderScene(ctx);
  }

  /**
   * Main animation frame callback separating input polling, update(dt), and render().
   * @param {number} timestamp - High-resolution timestamp provided by requestAnimationFrame.
   */
  function loop(timestamp) {
    const rawDelta = Math.max(0, (timestamp - lastTimestamp) / 1000);
    lastTimestamp = timestamp;

    const dt = Math.min(rawDelta, MAX_DELTA_SECONDS);

    fpsTracker.sample(rawDelta);

    input.beginFrame();
    handleGlobalInput(input);
    update(dt, input);
    render();
    input.endFrame();

    window.requestAnimationFrame(loop);
  }

  // Draw initial frame immediately, then hand off to requestAnimationFrame
  render();
  window.requestAnimationFrame(loop);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap, { once: true });
} else {
  bootstrap();
}
