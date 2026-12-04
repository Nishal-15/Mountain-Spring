/**
 * blocker.js
 * Static and moving obstacle sprites (rocks, fallen logs, ice blocks) that
 * obstruct mountain water channels.
 */

import { Sprite } from './sprite.js';

export const BLOCKER_TYPES = Object.freeze({
  ROCK: 'rock',
  LOG: 'log',
  ICE: 'ice',
});

/**
 * Procedural obstacle sprite supporting rock, log, and ice variants.
 */
export class BlockerSprite extends Sprite {
  constructor(config = {}) {
    super({
      x: config.x ?? 0,
      y: config.y ?? 0,
      w: config.w ?? config.width ?? 48,
      h: config.h ?? config.height ?? 44,
      image: config.image ?? null,
    });
    this.id = config.id ?? 'blocker-0';
    this.type = config.type ?? BLOCKER_TYPES.ROCK;
    this.moving = Boolean(config.moving);
    this.cleared = Boolean(config.cleared);
  }

  /**
   * Dispatches procedural canvas drawing for rock, log, or ice blocker shapes.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D rendering context.
   */
  drawProcedural(ctx) {
    if (this.cleared) {
      return;
    }

    switch (this.type) {
      case BLOCKER_TYPES.LOG:
        this.drawLog(ctx);
        break;
      case BLOCKER_TYPES.ICE:
        this.drawIce(ctx);
        break;
      case BLOCKER_TYPES.ROCK:
      default:
        this.drawRock(ctx);
        break;
    }
  }

  /**
   * Draws a faceted alpine boulder with moss accent.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D rendering context.
   */
  drawRock(ctx) {
    const { x, y, w, h } = this;

    // Ground shadow
    ctx.fillStyle = 'rgba(13, 26, 22, 0.34)';
    ctx.beginPath();
    ctx.ellipse(x + w * 0.5, y + h * 0.9, w * 0.46, h * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();

    // Main rock silhouette
    ctx.fillStyle = '#626e73';
    ctx.beginPath();
    ctx.moveTo(x + w * 0.12, y + h * 0.82);
    ctx.lineTo(x + w * 0.06, y + h * 0.44);
    ctx.lineTo(x + w * 0.28, y + h * 0.14);
    ctx.lineTo(x + w * 0.68, y + h * 0.1);
    ctx.lineTo(x + w * 0.94, y + h * 0.42);
    ctx.lineTo(x + w * 0.88, y + h * 0.84);
    ctx.closePath();
    ctx.fill();

    // Sunlit top-left facet
    ctx.fillStyle = '#8b979c';
    ctx.beginPath();
    ctx.moveTo(x + w * 0.06, y + h * 0.44);
    ctx.lineTo(x + w * 0.28, y + h * 0.14);
    ctx.lineTo(x + w * 0.66, y + h * 0.11);
    ctx.lineTo(x + w * 0.52, y + h * 0.46);
    ctx.closePath();
    ctx.fill();

    // Shaded bottom bevel
    ctx.fillStyle = '#475257';
    ctx.beginPath();
    ctx.moveTo(x + w * 0.12, y + h * 0.82);
    ctx.lineTo(x + w * 0.54, y + h * 0.66);
    ctx.lineTo(x + w * 0.94, y + h * 0.42);
    ctx.lineTo(x + w * 0.88, y + h * 0.84);
    ctx.closePath();
    ctx.fill();

    // Subtle rock fracture line
    ctx.strokeStyle = 'rgba(34, 42, 45, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.52, y + h * 0.46);
    ctx.lineTo(x + w * 0.42, y + h * 0.72);
    ctx.stroke();

    // Alpine moss patch
    ctx.fillStyle = '#568d51';
    ctx.beginPath();
    ctx.ellipse(x + w * 0.34, y + h * 0.24, w * 0.14, h * 0.08, -0.25, 0, Math.PI * 2);
    ctx.fill();
  }

  /**
   * Draws a fallen pine timber log with bark grain and cut rings.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D rendering context.
   */
  drawLog(ctx) {
    const { x, y, w, h } = this;
    const capRx = Math.min(w * 0.14, h * 0.38);
    const bodyTop = y + h * 0.18;
    const bodyH = h * 0.68;
    const cy = bodyTop + bodyH * 0.5;

    // Ground shadow
    ctx.fillStyle = 'rgba(13, 26, 22, 0.34)';
    ctx.beginPath();
    ctx.ellipse(x + w * 0.5, y + h * 0.88, w * 0.48, h * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();

    // Timber cylinder body
    const barkGrad = ctx.createLinearGradient(0, bodyTop, 0, bodyTop + bodyH);
    barkGrad.addColorStop(0, '#8d5b34');
    barkGrad.addColorStop(0.55, '#6b4224');
    barkGrad.addColorStop(1, '#4c2e17');

    ctx.fillStyle = barkGrad;
    ctx.beginPath();
    ctx.moveTo(x + capRx, bodyTop);
    ctx.lineTo(x + w - capRx, bodyTop);
    ctx.ellipse(x + w - capRx, cy, capRx, bodyH * 0.5, 0, -Math.PI / 2, Math.PI / 2);
    ctx.lineTo(x + capRx, bodyTop + bodyH);
    ctx.ellipse(x + capRx, cy, capRx, bodyH * 0.5, 0, Math.PI / 2, -Math.PI / 2);
    ctx.closePath();
    ctx.fill();

    // Bark grain strokes
    ctx.strokeStyle = 'rgba(54, 30, 14, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x + capRx * 1.6, cy - bodyH * 0.2);
    ctx.lineTo(x + w - capRx * 1.9, cy - bodyH * 0.2);
    ctx.moveTo(x + capRx * 2.1, cy + bodyH * 0.16);
    ctx.lineTo(x + w - capRx * 1.6, cy + bodyH * 0.16);
    ctx.stroke();

    // Exposed wood end-cap with rings
    ctx.fillStyle = '#dcb784';
    ctx.beginPath();
    ctx.ellipse(x + capRx, cy, capRx * 0.85, bodyH * 0.44, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#9f7242';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.ellipse(x + capRx, cy, capRx * 0.45, bodyH * 0.22, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Small moss tuft on log top
    ctx.fillStyle = '#5c9354';
    ctx.beginPath();
    ctx.ellipse(x + w * 0.58, bodyTop + 2, w * 0.1, h * 0.08, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  /**
   * Draws a crystalline glacial ice block with specular shine.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D rendering context.
   */
  drawIce(ctx) {
    const { x, y, w, h } = this;

    // Cool ground shadow
    ctx.fillStyle = 'rgba(18, 42, 52, 0.28)';
    ctx.beginPath();
    ctx.ellipse(x + w * 0.5, y + h * 0.9, w * 0.44, h * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();

    // Translucent ice body
    const iceGrad = ctx.createLinearGradient(x, y, x + w, y + h);
    iceGrad.addColorStop(0, 'rgba(222, 250, 255, 0.92)');
    iceGrad.addColorStop(0.55, 'rgba(130, 219, 245, 0.86)');
    iceGrad.addColorStop(1, 'rgba(72, 168, 212, 0.9)');

    ctx.fillStyle = iceGrad;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.14, y + h * 0.84);
    ctx.lineTo(x + w * 0.08, y + h * 0.28);
    ctx.lineTo(x + w * 0.3, y + h * 0.08);
    ctx.lineTo(x + w * 0.84, y + h * 0.14);
    ctx.lineTo(x + w * 0.92, y + h * 0.72);
    ctx.lineTo(x + w * 0.74, y + h * 0.86);
    ctx.closePath();
    ctx.fill();

    // Crisp frost outline
    ctx.strokeStyle = 'rgba(242, 252, 255, 0.9)';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Specular glare stripes
    ctx.fillStyle = 'rgba(255, 255, 255, 0.58)';
    ctx.beginPath();
    ctx.moveTo(x + w * 0.22, y + h * 0.2);
    ctx.lineTo(x + w * 0.36, y + h * 0.16);
    ctx.lineTo(x + w * 0.26, y + h * 0.72);
    ctx.lineTo(x + w * 0.14, y + h * 0.72);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.38)';
    ctx.beginPath();
    ctx.moveTo(x + w * 0.46, y + h * 0.2);
    ctx.lineTo(x + w * 0.54, y + h * 0.19);
    ctx.lineTo(x + w * 0.44, y + h * 0.58);
    ctx.lineTo(x + w * 0.37, y + h * 0.58);
    ctx.closePath();
    ctx.fill();
  }
}

/**
 * Factory creating a BlockerSprite instance.
 * @param {object} [config={}] - Blocker position, size, and type ('rock'|'log'|'ice').
 * @returns {BlockerSprite}
 */
export function createBlocker(config = {}) {
  return new BlockerSprite(config);
}

/**
 * Updates blocker position and state (including moving blockers in Level 2).
 * @param {BlockerSprite} blocker - Blocker sprite.
 * @param {number} dt - Delta time in seconds.
 * @param {object} gameState - Central GameState object.
 */
export function updateBlocker(blocker, dt, gameState) {
  if (!blocker) {
    return;
  }
  void dt;
  void gameState;
}

/**
 * Renders a blocker sprite on the canvas.
 * @param {CanvasRenderingContext2D} ctx - Canvas 2D rendering context.
 * @param {BlockerSprite} blocker - Blocker sprite.
 * @param {object|null} [gameState=null] - Central GameState object.
 */
export function renderBlocker(ctx, blocker, gameState = null) {
  if (!blocker) {
    return;
  }
  blocker.draw(ctx, gameState);
}
