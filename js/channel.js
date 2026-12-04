/**
 * channel.js
 * Water channel segments connecting the mountain spring source to the lower pool.
 * Placeholder scaffolding for Phase 1.
 */

/**
 * Creates a channel segment descriptor.
 * @param {object} [config={}] - Channel geometry and blockage state.
 * @returns {object} Channel entity.
 */
export function createChannel(config = {}) {
  return {
    id: config.id ?? 'channel-0',
    x: config.x ?? 0,
    y: config.y ?? 0,
    width: config.width ?? 64,
    height: config.height ?? 28,
    blocked: Boolean(config.blocked),
    filled: false,
  };
}

/**
 * Updates channel flow/state for the current frame.
 * @param {object} channel - Channel entity.
 * @param {number} dt - Delta time in seconds.
 * @param {object} gameState - Central game state object.
 */
export function updateChannel(channel, dt, gameState) {
  if (!channel) {
    return;
  }
  void dt;
  void gameState;
}

/**
 * Renders a channel segment on the canvas.
 * @param {CanvasRenderingContext2D} ctx - Canvas 2D rendering context.
 * @param {object} channel - Channel entity.
 */
export function renderChannel(ctx, channel) {
  if (!channel) {
    return;
  }
  void ctx;
}
