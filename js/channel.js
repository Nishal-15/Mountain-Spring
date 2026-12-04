/**
 * channel.js
 * Procedural water channel sprite segments connecting the spring source
 * to the mountain pool.
 */

import { Sprite } from './sprite.js';

/**
 * Procedural stone-rimmed mountain water channel segment.
 */
export class ChannelSprite extends Sprite {
  constructor(config = {}) {
    super({
      x: config.x ?? 0,
      y: config.y ?? 0,
      w: config.w ?? config.width ?? 80,
      h: config.h ?? config.height ?? 28,
      image: config.image ?? null,
    });
    this.id = config.id ?? 'channel-0';
    this.blocked = Boolean(config.blocked);
    this.filled = Boolean(config.filled);
  }

  /**
   * Draws a stone channel bed (dry gravel or flowing turquoise stream).
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D rendering context.
   * @param {object|null} [state=null] - Optional GameState for ripple timing.
   */
  drawProcedural(ctx, state = null) {
    const { x, y, w, h, filled } = this;
    const elapsed = state?.elapsedTime ?? 0;

    // Outer stone curb
    ctx.fillStyle = '#5c6965';
    ctx.fillRect(x, y, w, h);

    // Inner channel trough
    const pad = Math.min(4, h * 0.18);
    ctx.fillStyle = filled ? '#38b5cf' : '#3a423f';
    ctx.fillRect(x + 1, y + pad, w - 2, h - pad * 2);

    if (filled) {
      // Animated current highlights
      ctx.strokeStyle = 'rgba(202, 249, 255, 0.72)';
      ctx.lineWidth = 2;
      const offset = (elapsed * 42) % 24;
      for (let sx = x + offset - 12; sx < x + w - 8; sx += 24) {
        const startX = Math.max(x + 4, sx);
        const endX = Math.min(x + w - 4, sx + 10);
        if (endX > startX) {
          ctx.beginPath();
          ctx.moveTo(startX, y + h * 0.5);
          ctx.lineTo(endX, y + h * 0.5);
          ctx.stroke();
        }
      }
    } else {
      // Subtle streambed pebbles when dry
      ctx.fillStyle = '#525c58';
      for (let px = x + 12; px < x + w - 10; px += 18) {
        ctx.beginPath();
        ctx.arc(px, y + h * 0.5, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

/**
 * Factory creating a ChannelSprite instance.
 * @param {object} [config={}] - Channel geometry and blockage state.
 * @returns {ChannelSprite}
 */
export function createChannel(config = {}) {
  return new ChannelSprite(config);
}

/**
 * Updates channel flow/state for the current frame.
 * @param {ChannelSprite} channel - Channel sprite.
 * @param {number} dt - Delta time in seconds.
 * @param {object} gameState - Central GameState object.
 */
export function updateChannel(channel, dt, gameState) {
  if (!channel) {
    return;
  }
  void dt;
  void gameState;
}

/**
 * Renders a channel segment sprite on the canvas.
 * @param {CanvasRenderingContext2D} ctx - Canvas 2D rendering context.
 * @param {ChannelSprite} channel - Channel sprite.
 * @param {object|null} [gameState=null] - Central GameState object.
 */
export function renderChannel(ctx, channel, gameState = null) {
  if (!channel) {
    return;
  }
  channel.draw(ctx, gameState);
}
