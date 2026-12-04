/**
 * player.js
 * Player sprite class, procedural alpine caretaker shapes, and movement hooks.
 */

import { Sprite } from './sprite.js';

/**
 * Procedural player sprite representing the mountain spring caretaker.
 */
export class PlayerSprite extends Sprite {
  constructor(config = {}) {
    super({
      x: config.x ?? 196,
      y: config.y ?? 392,
      w: config.w ?? config.width ?? 40,
      h: config.h ?? config.height ?? 48,
      image: config.image ?? null,
    });
    this.speed = config.speed ?? 220;
    this.vx = 0;
    this.vy = 0;
    this.facingX = config.facingX ?? 1;
    this.facingY = config.facingY ?? 0;
  }

  /**
   * Draws the alpine caretaker procedurally using layered canvas shapes.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D rendering context.
   */
  drawProcedural(ctx) {
    const { x, y, w, h, facingX } = this;
    const cx = x + w * 0.5;
    const lookOffset = Math.sign(facingX) * w * 0.04;

    // Ground shadow
    ctx.fillStyle = 'rgba(13, 28, 22, 0.34)';
    ctx.beginPath();
    ctx.ellipse(cx, y + h * 0.94, w * 0.38, h * 0.09, 0, 0, Math.PI * 2);
    ctx.fill();

    // Boots
    ctx.fillStyle = '#402c20';
    ctx.beginPath();
    ctx.roundRect?.(cx - w * 0.26, y + h * 0.8, w * 0.2, h * 0.14, 3);
    ctx.roundRect?.(cx + w * 0.06, y + h * 0.8, w * 0.2, h * 0.14, 3);
    if (!ctx.roundRect) {
      ctx.rect(cx - w * 0.26, y + h * 0.8, w * 0.2, h * 0.14);
      ctx.rect(cx + w * 0.06, y + h * 0.8, w * 0.2, h * 0.14);
    }
    ctx.fill();

    // Forest-ranger cloak / tunic body
    ctx.fillStyle = '#2d6c56';
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.3, y + h * 0.44);
    ctx.lineTo(cx + w * 0.3, y + h * 0.44);
    ctx.lineTo(cx + w * 0.36, y + h * 0.82);
    ctx.lineTo(cx - w * 0.36, y + h * 0.82);
    ctx.closePath();
    ctx.fill();

    // Warm ochre satchel strap & belt accent
    ctx.strokeStyle = '#e09f45';
    ctx.lineWidth = Math.max(2, w * 0.08);
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.22, y + h * 0.46);
    ctx.lineTo(cx + w * 0.24, y + h * 0.72);
    ctx.stroke();

    ctx.fillStyle = '#5c412b';
    ctx.fillRect(cx - w * 0.32, y + h * 0.67, w * 0.64, h * 0.08);

    // Hands / sleeves
    ctx.fillStyle = '#3b8369';
    ctx.beginPath();
    ctx.arc(cx - w * 0.33, y + h * 0.58, w * 0.1, 0, Math.PI * 2);
    ctx.arc(cx + w * 0.33, y + h * 0.58, w * 0.1, 0, Math.PI * 2);
    ctx.fill();

    // Head
    ctx.fillStyle = '#f3ceb0';
    ctx.beginPath();
    ctx.arc(cx, y + h * 0.31, w * 0.24, 0, Math.PI * 2);
    ctx.fill();

    // Eyes
    ctx.fillStyle = '#20302c';
    ctx.beginPath();
    ctx.arc(cx - w * 0.08 + lookOffset, y + h * 0.32, w * 0.036, 0, Math.PI * 2);
    ctx.arc(cx + w * 0.09 + lookOffset, y + h * 0.32, w * 0.036, 0, Math.PI * 2);
    ctx.fill();

    // Explorer hat crown + brim
    ctx.fillStyle = '#684a32';
    ctx.beginPath();
    ctx.ellipse(cx, y + h * 0.18, w * 0.24, h * 0.12, 0, Math.PI, 0);
    ctx.fill();

    // Teal hatband
    ctx.fillStyle = '#62cbd1';
    ctx.fillRect(cx - w * 0.23, y + h * 0.16, w * 0.46, h * 0.045);

    // Hat brim
    ctx.fillStyle = '#533925';
    ctx.beginPath();
    ctx.ellipse(cx, y + h * 0.2, w * 0.38, h * 0.055, 0, 0, Math.PI * 2);
    ctx.fill();

    // Small leaf emblem on hat
    ctx.fillStyle = '#89db7d';
    ctx.beginPath();
    ctx.ellipse(cx + w * 0.16, y + h * 0.13, w * 0.08, h * 0.03, -0.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * Factory creating a PlayerSprite instance.
 * @param {object} [config={}] - Initial player position and dimensions.
 * @returns {PlayerSprite}
 */
export function createPlayer(config = {}) {
  return new PlayerSprite(config);
}

/**
 * Updates player movement and state for the current frame.
 * @param {PlayerSprite|null} player - Active player sprite.
 * @param {number} dt - Delta time in seconds.
 * @param {object} gameState - Central GameState object.
 * @param {object|null} [input] - Keyboard and mouse input manager.
 */
export function updatePlayer(player, dt, gameState, input = null) {
  if (!player) {
    return;
  }
  void dt;
  void gameState;
  void input;
}

/**
 * Renders the player sprite onto the canvas.
 * @param {CanvasRenderingContext2D} ctx - Canvas 2D rendering context.
 * @param {PlayerSprite|null} player - Active player sprite.
 * @param {object|null} [gameState=null] - Central GameState object.
 */
export function renderPlayer(ctx, player, gameState = null) {
  if (!player) {
    return;
  }
  player.draw(ctx, gameState);
}
