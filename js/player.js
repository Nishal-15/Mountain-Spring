/**
 * player.js
 * Player sprite state, movement, and interaction logic.
 * Placeholder scaffolding for Phase 1; controls and sprite collision arrive in later phases.
 */

/**
 * Creates a player entity with bounding box coordinates for sprite collision.
 * @param {object} [config={}] - Initial player position and dimensions.
 * @returns {object} Player state object.
 */
export function createPlayer(config = {}) {
  return {
    x: config.x ?? 480,
    y: config.y ?? 360,
    width: config.width ?? 32,
    height: config.height ?? 32,
    speed: config.speed ?? 220,
    vx: 0,
    vy: 0,
  };
}

/**
 * Updates player movement and state for the current frame.
 * @param {object|null} player - Active player entity.
 * @param {number} dt - Delta time in seconds.
 * @param {object} gameState - Central game state object.
 */
export function updatePlayer(player, dt, gameState) {
  if (!player) {
    return;
  }
  void dt;
  void gameState;
}

/**
 * Renders the player sprite onto the canvas.
 * @param {CanvasRenderingContext2D} ctx - Canvas 2D rendering context.
 * @param {object|null} player - Active player entity.
 */
export function renderPlayer(ctx, player) {
  if (!player) {
    return;
  }
  void ctx;
}
