/**
 * water.js
 * Procedural mountain spring source and target pool sprites, plus water flow state.
 */

import { Sprite } from './sprite.js';

/**
 * Procedural mountain spring headwater sprite (mossy rock archway + cascading spring).
 */
export class SourceSprite extends Sprite {
  constructor(config = {}) {
    super({
      x: config.x ?? 92,
      y: config.y ?? 318,
      w: config.w ?? config.width ?? 96,
      h: config.h ?? config.height ?? 74,
      image: config.image ?? null,
    });
  }

  /**
   * Draws the mossy cliff spring mouth and shimmering water spout.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D rendering context.
   * @param {object|null} [state=null] - Optional GameState for subtle shimmer timing.
   */
  drawProcedural(ctx, state = null) {
    const { x, y, w, h } = this;
    const elapsed = state?.elapsedTime ?? 0;

    // Ground shadow
    ctx.fillStyle = 'rgba(13, 26, 22, 0.34)';
    ctx.beginPath();
    ctx.ellipse(x + w * 0.5, y + h * 0.9, w * 0.48, h * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();

    // Left and right flanking cliff stones
    ctx.fillStyle = '#536065';
    ctx.beginPath();
    ctx.moveTo(x + w * 0.06, y + h * 0.86);
    ctx.lineTo(x + w * 0.12, y + h * 0.24);
    ctx.lineTo(x + w * 0.42, y + h * 0.08);
    ctx.lineTo(x + w * 0.78, y + h * 0.14);
    ctx.lineTo(x + w * 0.94, y + h * 0.44);
    ctx.lineTo(x + w * 0.9, y + h * 0.86);
    ctx.closePath();
    ctx.fill();

    // Sunlit stone ridge
    ctx.fillStyle = '#758489';
    ctx.beginPath();
    ctx.moveTo(x + w * 0.12, y + h * 0.24);
    ctx.lineTo(x + w * 0.42, y + h * 0.08);
    ctx.lineTo(x + w * 0.76, y + h * 0.15);
    ctx.lineTo(x + w * 0.56, y + h * 0.38);
    ctx.closePath();
    ctx.fill();

    // Mossy overhang cap
    ctx.fillStyle = '#4c844a';
    ctx.beginPath();
    ctx.ellipse(x + w * 0.48, y + h * 0.18, w * 0.28, h * 0.1, -0.05, 0, Math.PI * 2);
    ctx.fill();

    // Dark spring cavern opening
    ctx.fillStyle = '#183039';
    ctx.beginPath();
    ctx.ellipse(x + w * 0.5, y + h * 0.54, w * 0.22, h * 0.22, 0, Math.PI, 0);
    ctx.lineTo(x + w * 0.72, y + h * 0.78);
    ctx.lineTo(x + w * 0.28, y + h * 0.78);
    ctx.closePath();
    ctx.fill();

    // Flowing turquoise spring cascade
    const pulse = Math.sin(elapsed * 4) * 1.5;
    const streamGrad = ctx.createLinearGradient(0, y + h * 0.46, 0, y + h * 0.92);
    streamGrad.addColorStop(0, '#9bf4ff');
    streamGrad.addColorStop(1, '#31b3d1');

    ctx.fillStyle = streamGrad;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.38, y + h * 0.48);
    ctx.lineTo(x + w * 0.62, y + h * 0.48);
    ctx.quadraticCurveTo(
      x + w * 0.72,
      y + h * 0.74,
      x + w * 0.74 + pulse,
      y + h * 0.88
    );
    ctx.lineTo(x + w * 0.26 - pulse, y + h * 0.88);
    ctx.quadraticCurveTo(x + w * 0.28, y + h * 0.74, x + w * 0.38, y + h * 0.48);
    ctx.closePath();
    ctx.fill();

    // Frothy splash ripples at spring basin mouth
    ctx.fillStyle = 'rgba(235, 253, 255, 0.82)';
    ctx.beginPath();
    ctx.ellipse(x + w * 0.5, y + h * 0.86, w * 0.26 + pulse, h * 0.07, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * Procedural destination pool sprite (stone-rimmed mountain basin).
 */
export class PoolSprite extends Sprite {
  constructor(config = {}) {
    super({
      x: config.x ?? 720,
      y: config.y ?? 388,
      w: config.w ?? config.width ?? 148,
      h: config.h ?? config.height ?? 88,
      image: config.image ?? null,
    });
    this.fillRatio = config.fillRatio ?? 0.35;
  }

  /**
   * Draws the stone-rimmed alpine basin and water fill level.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D rendering context.
   * @param {object|null} [state=null] - Optional GameState for ripple timing.
   */
  drawProcedural(ctx, state = null) {
    const { x, y, w, h } = this;
    const cx = x + w * 0.5;
    const cy = y + h * 0.54;
    const elapsed = state?.elapsedTime ?? 0;
    const ratio = Math.max(0, Math.min(1, this.fillRatio));

    // Outer basin shadow
    ctx.fillStyle = 'rgba(13, 26, 22, 0.32)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + h * 0.06, w * 0.5, h * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();

    // Outer rocky rim
    ctx.fillStyle = '#5c6965';
    ctx.beginPath();
    ctx.ellipse(cx, cy, w * 0.48, h * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Recessed dry basin bed
    ctx.fillStyle = '#334244';
    ctx.beginPath();
    ctx.ellipse(cx, cy + h * 0.02, w * 0.39, h * 0.31, 0, 0, Math.PI * 2);
    ctx.fill();

    // Water fill (always shows at least subtle spring shimmer when ratio > 0)
    if (ratio > 0) {
      const waterScale = 0.45 + 0.55 * ratio;
      const waterRx = w * 0.38 * waterScale;
      const waterRy = h * 0.3 * waterScale;

      const waterGrad = ctx.createRadialGradient(
        cx - waterRx * 0.2,
        cy - waterRy * 0.2,
        4,
        cx,
        cy,
        waterRx
      );
      waterGrad.addColorStop(0, '#96f2ff');
      waterGrad.addColorStop(0.55, '#3cc5df');
      waterGrad.addColorStop(1, '#2088a6');

      ctx.fillStyle = waterGrad;
      ctx.beginPath();
      ctx.ellipse(cx, cy + h * 0.02, waterRx, waterRy, 0, 0, Math.PI * 2);
      ctx.fill();

      // Animated concentric surface shimmer
      const ripple = (Math.sin(elapsed * 3) + 1) * 0.5;
      ctx.strokeStyle = 'rgba(225, 252, 255, 0.65)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(
        cx,
        cy + h * 0.02,
        waterRx * (0.45 + ripple * 0.25),
        waterRy * (0.42 + ripple * 0.22),
        0,
        0,
        Math.PI * 2
      );
      ctx.stroke();
    }

    // Perimeter rim stones framing the basin
    const rimStones = [
      { angle: 0.3, rx: 11, ry: 7, color: '#788680' },
      { angle: 1.1, rx: 13, ry: 8, color: '#65736e' },
      { angle: 2.1, rx: 12, ry: 7, color: '#7a8882' },
      { angle: 2.9, rx: 14, ry: 8, color: '#586661' },
      { angle: 3.8, rx: 12, ry: 7, color: '#717f79' },
      { angle: 4.7, rx: 15, ry: 8, color: '#606e69' },
      { angle: 5.6, rx: 12, ry: 7, color: '#7c8a84' },
    ];

    for (const s of rimStones) {
      const sx = cx + Math.cos(s.angle) * (w * 0.44);
      const sy = cy + Math.sin(s.angle) * (h * 0.36);
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.ellipse(sx, sy, s.rx, s.ry, s.angle * 0.25, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/**
 * Creates the water system container with procedural SourceSprite and PoolSprite.
 * @param {object} [config={}] - Optional source and pool overrides.
 * @returns {object} Water system state.
 */
export function createWaterSystem(config = {}) {
  const source =
    config.source instanceof SourceSprite
      ? config.source
      : new SourceSprite(config.source);
  const pool =
    config.pool instanceof PoolSprite ? config.pool : new PoolSprite(config.pool);

  return {
    source,
    pool,
    flowing: Boolean(config.flowing),
    progress: config.progress ?? 0,
  };
}

/**
 * Advances water flow simulation through cleared channels.
 * @param {object|null} water - Water system state.
 * @param {number} dt - Delta time in seconds.
 * @param {object} gameState - Central GameState object.
 */
export function updateWater(water, dt, gameState) {
  if (!water) {
    return;
  }
  void dt;
  void gameState;
}

/**
 * Renders the spring source and destination pool sprites.
 * @param {CanvasRenderingContext2D} ctx - Canvas 2D rendering context.
 * @param {object|null} water - Water system state.
 * @param {object|null} [gameState=null] - Central GameState object.
 */
export function renderWater(ctx, water, gameState = null) {
  if (!water) {
    return;
  }
  water.source?.draw(ctx, gameState);
  water.pool?.draw(ctx, gameState);
}
