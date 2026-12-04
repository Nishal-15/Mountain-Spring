/**
 * game.js
 * Central game-state object, mountain background renderer, and update/render
 * coordinator for Mountain Spring (G0491).
 */

import { getLevelDefinition } from './levels.js';
import { createPlayer, updatePlayer, renderPlayer } from './player.js';
import { createChannel, updateChannel, renderChannel } from './channel.js';
import {
  BLOCKER_TYPES,
  createBlocker,
  updateBlocker,
  renderBlocker,
} from './blocker.js';
import { createWaterSystem, updateWater, renderWater } from './water.js';
import { renderUI } from './ui.js';

export const CANVAS_WIDTH = 960;
export const CANVAS_HEIGHT = 540;

/**
 * Canonical game states for Mountain Spring's finite state machine.
 */
export const GAME_STATES = Object.freeze({
  MENU: 'MENU',
  TUTORIAL: 'TUTORIAL',
  PLAYING: 'PLAYING',
  PAUSED: 'PAUSED',
  LEVEL_COMPLETE: 'LEVEL_COMPLETE',
  WIN: 'WIN',
  LOSE: 'LOSE',
});

/**
 * Valid spring water flow statuses tracked in GameState.
 */
export const SPRING_FLOW_STATUS = Object.freeze({
  BLOCKED: 'blocked',
  FLOWING: 'flowing',
  RESTORED: 'restored',
});

const VALID_GAME_STATES = new Set(Object.values(GAME_STATES));

/**
 * Central GameState object holding progression, metrics, entities, and FSM state.
 */
export const GameState = {
  width: CANVAS_WIDTH,
  height: CANVAS_HEIGHT,

  // State machine
  STATES: GAME_STATES,
  FLOW_STATUS: SPRING_FLOW_STATUS,
  state: GAME_STATES.MENU,
  previousState: null,
  paused: false,

  // Core game metrics stored in one central object
  score: 0,
  timer: 0,
  currentLevel: 1,
  blockagesCleared: 0,
  totalBlockages: 0,
  springFlowStatus: SPRING_FLOW_STATUS.BLOCKED,

  // Timing & debug diagnostics
  elapsedTime: 0,
  showFps: false,
  fps: 0,
  frameTimeMs: 0,

  // Active world entity references
  level: null,
  player: null,
  channels: [],
  blockers: [],
  water: null,
  input: null,
  setState,
};

/**
 * Transitions GameState to a validated target state and syncs pause status.
 * @param {string} nextState - One of GAME_STATES values.
 * @returns {string} Active state after transition.
 */
export function setState(nextState) {
  if (!VALID_GAME_STATES.has(nextState)) {
    throw new Error(`Invalid GameState transition target: "${String(nextState)}"`);
  }

  if (GameState.state === nextState) {
    return GameState.state;
  }

  GameState.previousState = GameState.state;
  GameState.state = nextState;
  GameState.paused = nextState === GAME_STATES.PAUSED;

  return GameState.state;
}

/**
 * Instantiates procedural sprites for the current level / Phase 5 showcase.
 */
function populateWorldSprites() {
  GameState.water = createWaterSystem({
    source: { x: 82, y: 320, w: 96, h: 74 },
    pool: { x: 720, y: 382, w: 148, h: 88, fillRatio: 0.35 },
  });

  GameState.channels = [
    createChannel({
      id: 'channel-main',
      x: 174,
      y: 406,
      w: 552,
      h: 26,
      blocked: true,
      filled: false,
    }),
  ];

  GameState.blockers = [
    createBlocker({ id: 'rock-1', type: BLOCKER_TYPES.ROCK, x: 290, y: 394, w: 54, h: 46 }),
    createBlocker({ id: 'log-1', type: BLOCKER_TYPES.LOG, x: 414, y: 398, w: 78, h: 38 }),
    createBlocker({ id: 'ice-1', type: BLOCKER_TYPES.ICE, x: 560, y: 392, w: 54, h: 48 }),
  ];

  GameState.player = createPlayer({ x: 214, y: 350, w: 40, h: 48 });
  GameState.totalBlockages = GameState.blockers.length;
}

/**
 * Initializes (or resets) the central GameState object.
 * @param {object|null} [input] - Optional input manager instance to bind.
 */
export function initGame(input) {
  GameState.previousState = null;
  GameState.state = GAME_STATES.MENU;
  GameState.paused = false;
  GameState.score = 0;
  GameState.timer = 0;
  GameState.currentLevel = 1;
  GameState.blockagesCleared = 0;
  GameState.springFlowStatus = SPRING_FLOW_STATUS.BLOCKED;
  GameState.elapsedTime = 0;
  GameState.showFps = false;
  GameState.fps = 0;
  GameState.frameTimeMs = 0;
  GameState.level = getLevelDefinition(0);
  populateWorldSprites();
  if (input !== undefined) {
    GameState.input = input;
  }
}

/**
 * Restarts the active level (or resets metrics while in MENU/TUTORIAL)
 * without discarding debug preferences or bound input manager.
 */
export function restartGame() {
  if (GameState.state === GAME_STATES.WIN) {
    GameState.currentLevel = 1;
  }

  const levelDef = getLevelDefinition(GameState.currentLevel - 1);
  GameState.level = levelDef;
  GameState.score = 0;
  GameState.timer = levelDef ? levelDef.timeLimit : 0;
  GameState.blockagesCleared = 0;
  GameState.springFlowStatus = SPRING_FLOW_STATUS.BLOCKED;
  GameState.elapsedTime = 0;
  GameState.paused = false;
  populateWorldSprites();

  if (
    GameState.state === GAME_STATES.PLAYING ||
    GameState.state === GAME_STATES.PAUSED ||
    GameState.state === GAME_STATES.LEVEL_COMPLETE ||
    GameState.state === GAME_STATES.WIN ||
    GameState.state === GAME_STATES.LOSE
  ) {
    setState(GAME_STATES.PLAYING);
  }
}

/**
 * Processes global single-frame keyboard actions (Pause, Restart, Debug FPS).
 * Runs even when paused so players can unpause or restart cleanly.
 * @param {object|null} input - Keyboard and mouse input manager.
 */
export function handleGlobalInput(input) {
  if (!input) {
    return;
  }

  if (input.wasActionJustPressed('pause')) {
    togglePause();
  }

  if (input.wasActionJustPressed('restart')) {
    restartGame();
  }

  if (input.wasActionJustPressed('toggleFps')) {
    toggleFps();
  }
}

/**
 * Toggles between PAUSED and the previous active state (or PLAYING).
 * @param {boolean} [nextPaused] - Optional explicit pause override.
 * @returns {boolean} Resulting pause flag.
 */
export function togglePause(nextPaused) {
  const shouldPause =
    typeof nextPaused === 'boolean'
      ? nextPaused
      : GameState.state !== GAME_STATES.PAUSED;

  if (shouldPause) {
    setState(GAME_STATES.PAUSED);
  } else {
    const resumeTarget =
      GameState.previousState && GameState.previousState !== GAME_STATES.PAUSED
        ? GameState.previousState
        : GAME_STATES.PLAYING;
    setState(resumeTarget);
  }

  return GameState.paused;
}

/**
 * Toggles visibility of the debug FPS overlay.
 * @param {boolean} [nextVisible] - Optional explicit visibility flag.
 * @returns {boolean} Resulting FPS visibility state.
 */
export function toggleFps(nextVisible) {
  GameState.showFps =
    typeof nextVisible === 'boolean' ? nextVisible : !GameState.showFps;
  return GameState.showFps;
}

/**
 * Updates measured frame-rate diagnostics stored on GameState.
 * @param {number} fps - Smoothed frames per second.
 * @param {number} frameTimeMs - Average frame duration in milliseconds.
 */
export function setFpsMetrics(fps, frameTimeMs) {
  GameState.fps = fps;
  GameState.frameTimeMs = frameTimeMs;
}

/**
 * Advances active simulation state by dt seconds when not paused.
 * @param {number} dt - Frame delta time in seconds.
 * @param {object|null} [input=GameState.input] - Keyboard and mouse input manager.
 */
export function update(dt, input = GameState.input) {
  if (GameState.state === GAME_STATES.PAUSED || GameState.paused) {
    return;
  }

  GameState.elapsedTime += dt;

  // Entity simulation runs exclusively during PLAYING
  if (GameState.state !== GAME_STATES.PLAYING) {
    return;
  }

  updatePlayer(GameState.player, dt, GameState, input);
  for (const channel of GameState.channels) {
    updateChannel(channel, dt, GameState);
  }
  for (const blocker of GameState.blockers) {
    updateBlocker(blocker, dt, GameState);
  }
  updateWater(GameState.water, dt, GameState);
}

/**
 * Renders the full 960x540 frame: mountain backdrop, world entities, and UI.
 * Runs independently of update(dt) so paused overlays and debug HUD stay live.
 * @param {CanvasRenderingContext2D} ctx - Canvas 2D rendering context.
 */
export function render(ctx) {
  ctx.clearRect(0, 0, GameState.width, GameState.height);

  drawMountainBackground(ctx, GameState);

  // Render procedural world sprites in depth order
  for (const channel of GameState.channels) {
    renderChannel(ctx, channel, GameState);
  }
  renderWater(ctx, GameState.water, GameState);
  for (const blocker of GameState.blockers) {
    renderBlocker(ctx, blocker, GameState);
  }
  renderPlayer(ctx, GameState.player, GameState);

  renderUI(ctx, GameState);
}

/**
 * Draws the layered mountain-themed background across the 960x540 canvas.
 * @param {CanvasRenderingContext2D} ctx - Canvas 2D rendering context.
 * @param {object} state - Central game state object.
 */
function drawMountainBackground(ctx, state) {
  const { width, height, elapsedTime } = state;

  // 1. Alpine morning sky gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, height * 0.65);
  skyGrad.addColorStop(0, '#365f84');
  skyGrad.addColorStop(0.52, '#6fa5c2');
  skyGrad.addColorStop(1, '#d8ebe6');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, height);

  // 2. Soft morning sun glow over the left mountain saddle
  const sunGrad = ctx.createRadialGradient(185, 118, 12, 185, 118, 170);
  sunGrad.addColorStop(0, 'rgba(255, 249, 224, 0.92)');
  sunGrad.addColorStop(0.28, 'rgba(255, 242, 204, 0.35)');
  sunGrad.addColorStop(1, 'rgba(255, 242, 204, 0)');
  ctx.fillStyle = sunGrad;
  ctx.fillRect(0, 0, width, height * 0.65);

  // 3. Gentle drifting mist clouds
  drawCloudBand(ctx, width, elapsedTime);

  // 4. Distant snow-capped peaks
  drawDistantPeaks(ctx);

  // 5. Atmospheric valley haze separating far peaks from foreground ridges
  const mistGrad = ctx.createLinearGradient(0, 210, 0, 315);
  mistGrad.addColorStop(0, 'rgba(222, 240, 236, 0)');
  mistGrad.addColorStop(0.55, 'rgba(222, 240, 236, 0.48)');
  mistGrad.addColorStop(1, 'rgba(222, 240, 236, 0)');
  ctx.fillStyle = mistGrad;
  ctx.fillRect(0, 210, width, 105);

  // 6. Mid-ground pine ridges and forested foothills
  drawMidgroundRidges(ctx, width, height);
  drawPineTreeline(ctx, width);

  // 7. Foreground alpine meadow and rocky spring basin terrain
  drawForegroundTerrain(ctx, width, height);
}

/**
 * Draws soft layered clouds drifting gently across the upper sky.
 * @param {CanvasRenderingContext2D} ctx - Canvas 2D rendering context.
 * @param {number} width - Canvas width.
 * @param {number} elapsedTime - Elapsed time in seconds.
 */
function drawCloudBand(ctx, width, elapsedTime) {
  const clouds = [
    { baseX: 110, y: 82, scale: 1.0, speed: 6 },
    { baseX: 430, y: 62, scale: 1.25, speed: 4.5 },
    { baseX: 740, y: 98, scale: 0.9, speed: 7.5 },
  ];

  ctx.save();
  ctx.fillStyle = 'rgba(247, 252, 250, 0.58)';

  for (const cloud of clouds) {
    const wrapWidth = width + 220;
    const x = ((cloud.baseX + elapsedTime * cloud.speed) % wrapWidth) - 110;
    const y = cloud.y;
    const s = cloud.scale;

    ctx.beginPath();
    ctx.arc(x, y, 20 * s, 0, Math.PI * 2);
    ctx.arc(x + 24 * s, y - 8 * s, 26 * s, 0, Math.PI * 2);
    ctx.arc(x + 54 * s, y - 2 * s, 21 * s, 0, Math.PI * 2);
    ctx.arc(x + 76 * s, y + 4 * s, 15 * s, 0, Math.PI * 2);
    ctx.arc(x - 20 * s, y + 5 * s, 14 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Draws faceted alpine mountain peaks with sunlit snow caps.
 * @param {CanvasRenderingContext2D} ctx - Canvas 2D rendering context.
 */
function drawDistantPeaks(ctx) {
  const peaks = [
    { leftX: -40, peakX: 135, peakY: 135, rightX: 330, baseY: 320, snowY: 192 },
    { leftX: 195, peakX: 390, peakY: 96, rightX: 600, baseY: 320, snowY: 174 },
    { leftX: 470, peakX: 675, peakY: 118, rightX: 875, baseY: 320, snowY: 184 },
    { leftX: 740, peakX: 900, peakY: 146, rightX: 1020, baseY: 320, snowY: 202 },
  ];

  for (const p of peaks) {
    // Sunlit left slope
    ctx.fillStyle = '#6c8ba2';
    ctx.beginPath();
    ctx.moveTo(p.leftX, p.baseY);
    ctx.lineTo(p.peakX, p.peakY);
    ctx.lineTo(p.peakX + 18, p.baseY);
    ctx.closePath();
    ctx.fill();

    // Shaded right slope
    ctx.fillStyle = '#506d84';
    ctx.beginPath();
    ctx.moveTo(p.peakX, p.peakY);
    ctx.lineTo(p.rightX, p.baseY);
    ctx.lineTo(p.peakX + 18, p.baseY);
    ctx.closePath();
    ctx.fill();

    // Snow cap left face
    const snowLeftT = (p.snowY - p.peakY) / (p.baseY - p.peakY);
    const snowLeftX = p.peakX + (p.leftX - p.peakX) * snowLeftT;
    const snowMidX = p.peakX + 18 * snowLeftT;

    ctx.fillStyle = '#f1f7fa';
    ctx.beginPath();
    ctx.moveTo(p.peakX, p.peakY);
    ctx.lineTo(snowLeftX, p.snowY);
    ctx.lineTo((snowLeftX + snowMidX) * 0.52, p.snowY - 12);
    ctx.lineTo(snowMidX, p.snowY + 4);
    ctx.closePath();
    ctx.fill();

    // Snow cap shaded right face
    const snowRightX = p.peakX + (p.rightX - p.peakX) * snowLeftT;
    ctx.fillStyle = '#c9deea';
    ctx.beginPath();
    ctx.moveTo(p.peakX, p.peakY);
    ctx.lineTo(snowMidX, p.snowY + 4);
    ctx.lineTo((snowMidX + snowRightX) * 0.5, p.snowY - 8);
    ctx.lineTo(snowRightX, p.snowY + 2);
    ctx.closePath();
    ctx.fill();
  }
}

/**
 * Draws layered slate-green foothills below the distant peaks.
 * @param {CanvasRenderingContext2D} ctx - Canvas 2D rendering context.
 * @param {number} width - Canvas width.
 * @param {number} height - Canvas height.
 */
function drawMidgroundRidges(ctx, width, height) {
  // Back ridge
  ctx.fillStyle = '#3b5d63';
  ctx.beginPath();
  ctx.moveTo(0, 315);
  ctx.quadraticCurveTo(165, 250, 330, 295);
  ctx.quadraticCurveTo(510, 238, 690, 292);
  ctx.quadraticCurveTo(835, 248, width, 286);
  ctx.lineTo(width, height);
  ctx.lineTo(0, height);
  ctx.closePath();
  ctx.fill();

  // Closer evergreen ridge
  ctx.fillStyle = '#2b5242';
  ctx.beginPath();
  ctx.moveTo(0, 342);
  ctx.quadraticCurveTo(130, 305, 285, 338);
  ctx.quadraticCurveTo(475, 376, 650, 326);
  ctx.quadraticCurveTo(815, 284, width, 332);
  ctx.lineTo(width, height);
  ctx.lineTo(0, height);
  ctx.closePath();
  ctx.fill();
}

/**
 * Draws stylized pine silhouettes along the mid-ground forest edges.
 * @param {CanvasRenderingContext2D} ctx - Canvas 2D rendering context.
 * @param {number} width - Canvas width.
 */
function drawPineTreeline(ctx, width) {
  const trees = [
    { x: 42, y: 336, h: 42 },
    { x: 74, y: 330, h: 52 },
    { x: 108, y: 326, h: 46 },
    { x: 152, y: 325, h: 38 },
    { x: 696, y: 322, h: 44 },
    { x: 734, y: 314, h: 56 },
    { x: 774, y: 310, h: 48 },
    { x: 822, y: 312, h: 54 },
    { x: 866, y: 318, h: 42 },
    { x: 915, y: 326, h: 50 },
  ];

  ctx.fillStyle = '#1f3f33';
  for (const tree of trees) {
    if (tree.x > width + 20) {
      continue;
    }
    const halfW = tree.h * 0.34;
    ctx.beginPath();
    ctx.moveTo(tree.x, tree.y - tree.h);
    ctx.lineTo(tree.x + halfW, tree.y);
    ctx.lineTo(tree.x - halfW, tree.y);
    ctx.closePath();
    ctx.fill();
  }
}

/**
 * Draws the lower meadow and rocky alpine terrace for the single-screen playfield.
 * @param {CanvasRenderingContext2D} ctx - Canvas 2D rendering context.
 * @param {number} width - Canvas width.
 * @param {number} height - Canvas height.
 */
function drawForegroundTerrain(ctx, width, height) {
  const groundGrad = ctx.createLinearGradient(0, 340, 0, height);
  groundGrad.addColorStop(0, '#3c6b45');
  groundGrad.addColorStop(0.55, '#33583c');
  groundGrad.addColorStop(1, '#263e32');

  ctx.fillStyle = groundGrad;
  ctx.beginPath();
  ctx.moveTo(0, 368);
  ctx.quadraticCurveTo(240, 344, 480, 366);
  ctx.quadraticCurveTo(730, 388, width, 355);
  ctx.lineTo(width, height);
  ctx.lineTo(0, height);
  ctx.closePath();
  ctx.fill();

  // Subtle decorative stones along the alpine floor
  const stones = [
    { x: 96, y: 470, rx: 22, ry: 12, color: '#5b6862' },
    { x: 122, y: 478, rx: 13, ry: 8, color: '#6b7972' },
    { x: 838, y: 462, rx: 26, ry: 14, color: '#586560' },
    { x: 874, y: 474, rx: 15, ry: 9, color: '#6c7a74' },
    { x: 486, y: 496, rx: 18, ry: 9, color: '#52605b' },
  ];

  for (const stone of stones) {
    ctx.fillStyle = stone.color;
    ctx.beginPath();
    ctx.ellipse(stone.x, stone.y, stone.rx, stone.ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}
