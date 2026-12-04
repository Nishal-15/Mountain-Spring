/**
 * game.js
 * Central game-state object, mountain background renderer, and update/render
 * coordinator for Mountain Spring (G0491).
 */

import { getLevelDefinition } from './levels.js';
import { updatePlayer, renderPlayer } from './player.js';
import { updateChannel, renderChannel } from './channel.js';
import { updateBlocker, renderBlocker } from './blocker.js';
import { createWaterSystem, updateWater, renderWater } from './water.js';
import { renderUI } from './ui.js';

export const CANVAS_WIDTH = 960;
export const CANVAS_HEIGHT = 540;

/**
 * Central game-state object shared cleanly across modules.
 */
export const gameState = {
  width: CANVAS_WIDTH,
  height: CANVAS_HEIGHT,
  phase: 'title', // 'title' | 'playing' | 'won' | 'lost'
  currentLevelIndex: 0,
  score: 0,
  timer: 0,
  elapsedTime: 0,
  level: null,
  player: null,
  channels: [],
  blockers: [],
  water: null,
};

/**
 * Initializes the central game state for Phase 1.
 */
export function initGame() {
  gameState.phase = 'title';
  gameState.currentLevelIndex = 0;
  gameState.score = 0;
  gameState.timer = 0;
  gameState.elapsedTime = 0;
  gameState.level = getLevelDefinition(0);
  gameState.player = null;
  gameState.channels = [];
  gameState.blockers = [];
  gameState.water = createWaterSystem();
}

/**
 * Advances active simulation state by dt seconds.
 * @param {number} dt - Frame delta time in seconds.
 */
export function updateGame(dt) {
  gameState.elapsedTime += dt;

  // Placeholder module hooks ready for upcoming phases
  updatePlayer(gameState.player, dt, gameState);
  for (const channel of gameState.channels) {
    updateChannel(channel, dt, gameState);
  }
  for (const blocker of gameState.blockers) {
    updateBlocker(blocker, dt, gameState);
  }
  updateWater(gameState.water, dt, gameState);
}

/**
 * Renders the full 960x540 frame: mountain backdrop, world entities, and UI.
 * @param {CanvasRenderingContext2D} ctx - Canvas 2D rendering context.
 */
export function renderGame(ctx) {
  ctx.clearRect(0, 0, gameState.width, gameState.height);

  drawMountainBackground(ctx, gameState);

  // Placeholder world rendering hooks for upcoming phases
  for (const channel of gameState.channels) {
    renderChannel(ctx, channel);
  }
  renderWater(ctx, gameState.water);
  for (const blocker of gameState.blockers) {
    renderBlocker(ctx, blocker);
  }
  renderPlayer(ctx, gameState.player);

  renderUI(ctx, gameState);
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
