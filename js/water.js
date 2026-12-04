/**
 * water.js
 * Procedural mountain spring source and target pool sprites, plus water flow state.
 */

import { Sprite } from './sprite.js';
import { CONFIG } from './config.js';
import { evaluateChannelGraph } from './channel.js';
import { awardFastRestorationBonus } from './scoring.js';
import { sound } from './audio.js';

const WATER_FLOW_PIXELS_PER_SECOND = CONFIG.WATER.flowSpeedPxPerSec;
const POOL_FILL_RATE_PER_SECOND = CONFIG.WATER.poolFillRate;
const BLOOM_GROW_RATE_PER_SECOND = CONFIG.WATER.bloomGrowRate;

/**
 * Returns true when water has reached the pool through an unbroken OPEN path.
 * @param {object} gameState - Central GameState object.
 * @returns {boolean}
 */
export function isSpringRestored(gameState) {
  if (!gameState) {
    return false;
  }

  const channels = gameState.channels ?? [];
  if (channels.length === 0) {
    return false;
  }

  const graph = evaluateChannelGraph(channels);
  if (!graph.reachesPool) {
    return false;
  }

  return channels.some(
    (seg) => seg.isPool && seg.reachable && seg.isOpen() && (seg.filled || seg.flowProgress >= 1)
  );
}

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

      // Animated sine-wave water shader bands clipped to the pool surface
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(cx, cy + h * 0.02, waterRx, waterRy, 0, 0, Math.PI * 2);
      ctx.clip();
      ctx.strokeStyle = 'rgba(220, 253, 255, 0.45)';
      ctx.lineWidth = 1.6;
      for (let band = -1; band <= 1; band++) {
        const baseY = cy + h * 0.02 + band * waterRy * 0.42;
        ctx.beginPath();
        for (let sx = cx - waterRx; sx <= cx + waterRx; sx += 6) {
          const sy = baseY + Math.sin(sx * 0.09 + elapsed * 3.6 + band * 1.4) * 2.2;
          if (sx === cx - waterRx) {
            ctx.moveTo(sx, sy);
          } else {
            ctx.lineTo(sx, sy);
          }
        }
        ctx.stroke();
      }
      ctx.restore();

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
    restored: false,
    restorationProgress: 0,
    sparkles: [],
    splashes: [],
  };
}

/**
 * Advances water flow propagation (BFS from source through OPEN segments),
 * animates advancing segment flowProgress, and fills the destination pool.
 * Recalculates immediately whenever a segment opens or re-closes.
 * @param {object|null} water - Water system state.
 * @param {number} dt - Delta time in seconds.
 * @param {object} gameState - Central GameState object.
 */
export function updateWater(water, dt, gameState) {
  if (!water || !gameState) {
    return;
  }

  const channels = gameState.channels ?? [];
  const graph = evaluateChannelGraph(channels);

  // Build upstream adjacency list so segments only advance once an upstream
  // reachable feeder has completed filling (or this segment is a source).
  const upstreamById = new Map();
  for (const seg of channels) {
    for (const nextId of seg.next) {
      let list = upstreamById.get(nextId);
      if (!list) {
        list = [];
        upstreamById.set(nextId, list);
      }
      list.push(seg);
    }
  }

  let anyFlowing = false;
  let poolFed = false;
  let progressSum = 0;

  for (const seg of channels) {
    if (!seg.reachable || seg.isBlocked()) {
      seg.flowProgress = 0;
      seg.filled = false;
      continue;
    }

    const upstream = upstreamById.get(seg.id) ?? [];
    const hasActiveFeed =
      seg.isSource ||
      upstream.some((parent) => parent.reachable && parent.isOpen() && parent.flowProgress >= 1);

    if (hasActiveFeed) {
      const rate = WATER_FLOW_PIXELS_PER_SECOND / Math.max(1, seg.totalLength);
      seg.flowProgress = Math.min(1, seg.flowProgress + rate * dt);
      seg.filled = seg.flowProgress >= 1;
      anyFlowing = true;
    } else {
      seg.flowProgress = 0;
      seg.filled = false;
    }

    progressSum += seg.flowProgress;

    if (seg.isPool && seg.filled) {
      poolFed = true;
    }
  }

  water.flowing = anyFlowing;

  const restoredNow =
    graph.reachesPool &&
    poolFed;
  const wasRestored = water.restored;
  water.restored = restoredNow;

  if (restoredNow && !wasRestored) {
    sound.playRestorationChime();
  }

  if (restoredNow && water.pool) {
    awardFastRestorationBonus(gameState);
    water.pool.fillRatio = Math.min(
      1,
      water.pool.fillRatio + POOL_FILL_RATE_PER_SECOND * dt
    );
    water.restorationProgress = Math.min(
      1,
      water.restorationProgress + BLOOM_GROW_RATE_PER_SECOND * dt
    );
    updateWaterSparkles(water, dt);
  } else {
    water.restorationProgress = Math.max(
      0,
      water.restorationProgress - BLOOM_GROW_RATE_PER_SECOND * dt
    );
    water.sparkles.length = 0;
  }

  updateWaterSplashes(water, dt, anyFlowing, restoredNow);

  // Express flow progress in [0, 1] along the active path toward the pool
  if (restoredNow) {
    water.progress = 0.75 + 0.25 * (water.pool?.fillRatio ?? 1);
  } else {
    const filledCount = channels.filter((c) => c.reachable && c.flowProgress > 0).length;
    const partialSum = channels.reduce(
      (acc, c) => acc + (c.reachable ? c.flowProgress : 0),
      0
    );
    const targetSteps = Math.max(1, Math.min(channels.length, 4));
    water.progress = Math.min(0.75, (partialSum / targetSteps) * 0.75);
    void filledCount;
  }

  if (gameState.FLOW_STATUS) {
    if (restoredNow) {
      gameState.springFlowStatus = gameState.FLOW_STATUS.RESTORED;
    } else if (graph.reachesPool || anyFlowing) {
      gameState.springFlowStatus = gameState.FLOW_STATUS.FLOWING;
    } else {
      gameState.springFlowStatus = gameState.FLOW_STATUS.BLOCKED;
    }
  }
}

/**
 * Spawns and animates twinkling star sparkles above the restored pool and stream.
 * @param {object} water
 * @param {number} dt
 */
function updateWaterSparkles(water, dt) {
  const pool = water.pool;
  if (!pool) {
    return;
  }

  if (water.sparkles.length < 18 && Math.random() < dt * 22) {
    const angle = Math.random() * Math.PI * 2;
    const rx = pool.w * 0.34 * Math.random();
    const ry = pool.h * 0.26 * Math.random();
    water.sparkles.push({
      x: pool.x + pool.w * 0.5 + Math.cos(angle) * rx,
      y: pool.y + pool.h * 0.54 + Math.sin(angle) * ry,
      vy: -14 - Math.random() * 14,
      size: 3.5 + Math.random() * 3.5,
      life: 0.75 + Math.random() * 0.5,
      maxLife: 1.1,
    });
  }

  for (let i = water.sparkles.length - 1; i >= 0; i--) {
    const sp = water.sparkles[i];
    sp.y += sp.vy * dt;
    sp.life -= dt;
    if (sp.life <= 0) {
      water.sparkles.splice(i, 1);
    }
  }
}

/**
 * Renders the spring source, destination pool sprites, and restoration sparkles.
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

  if (water.sparkles && water.sparkles.length > 0) {
    drawSparkles(ctx, water.sparkles);
  }
  if (water.splashes && water.splashes.length > 0) {
    drawSplashes(ctx, water.splashes);
  }
}

/**
 * Spawns and animates droplet splash particles at the spring source and pool.
 * @param {object} water
 * @param {number} dt
 * @param {boolean} flowing
 * @param {boolean} restored
 */
function updateWaterSplashes(water, dt, flowing, restored) {
  if (!Array.isArray(water.splashes)) {
    water.splashes = [];
  }

  if (flowing && water.source && water.splashes.length < 24 && Math.random() < dt * 16) {
    const sx = water.source.x + water.source.w * 0.52;
    const sy = water.source.y + water.source.h * 0.86;
    water.splashes.push({
      x: sx + (Math.random() - 0.5) * 14,
      y: sy,
      vx: (Math.random() - 0.5) * 34,
      vy: -26 - Math.random() * 24,
      life: 0.4,
      maxLife: 0.4,
      radius: 2 + Math.random() * 1.5,
    });
  }

  if (restored && water.pool && water.splashes.length < 28 && Math.random() < dt * 18) {
    const px = water.pool.x + water.pool.w * (0.25 + Math.random() * 0.5);
    const py = water.pool.y + water.pool.h * 0.52;
    water.splashes.push({
      x: px,
      y: py,
      vx: (Math.random() - 0.5) * 44,
      vy: -32 - Math.random() * 28,
      life: 0.45,
      maxLife: 0.45,
      radius: 2.2 + Math.random() * 1.8,
    });
  }

  for (let i = water.splashes.length - 1; i >= 0; i--) {
    const sp = water.splashes[i];
    sp.x += sp.vx * dt;
    sp.y += sp.vy * dt;
    sp.vy += 120 * dt;
    sp.life -= dt;
    if (sp.life <= 0) {
      water.splashes.splice(i, 1);
    }
  }
}

/**
 * Draws water splash droplets.
 * @param {CanvasRenderingContext2D} ctx
 * @param {Array<object>} splashes
 */
function drawSplashes(ctx, splashes) {
  ctx.save();
  for (const sp of splashes) {
    ctx.globalAlpha = Math.max(0, (sp.life / sp.maxLife) * 0.85);
    ctx.fillStyle = '#c8f8ff';
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, sp.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Draws 4-point twinkling star sparkles over restored water.
 * @param {CanvasRenderingContext2D} ctx
 * @param {Array<object>} sparkles
 */
function drawSparkles(ctx, sparkles) {
  ctx.save();
  for (const sp of sparkles) {
    const alpha = Math.sin((sp.life / sp.maxLife) * Math.PI);
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.fillStyle = '#ffffff';

    const r = sp.size;
    ctx.beginPath();
    ctx.moveTo(sp.x, sp.y - r);
    ctx.lineTo(sp.x + r * 0.28, sp.y - r * 0.28);
    ctx.lineTo(sp.x + r, sp.y);
    ctx.lineTo(sp.x + r * 0.28, sp.y + r * 0.28);
    ctx.lineTo(sp.x, sp.y + r);
    ctx.lineTo(sp.x - r * 0.28, sp.y + r * 0.28);
    ctx.lineTo(sp.x - r, sp.y);
    ctx.lineTo(sp.x - r * 0.28, sp.y - r * 0.28);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}
