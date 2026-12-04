/**
 * blocker.js
 * Static and moving obstacles (boulders, fallen logs, shifting rocks) that
 * obstruct water channels or challenge the player.
 * Placeholder scaffolding for Phase 1.
 */

/**
 * Creates a blocker entity with sprite collision bounds.
 * @param {object} [config={}] - Blocker position, size, and optional movement config.
 * @returns {object} Blocker entity.
 */
export function createBlocker(config = {}) {
  return {
    id: config.id ?? 'blocker-0',
    x: config.x ?? 0,
    y: config.y ?? 0,
    width: config.width ?? 40,
    height: config.height ?? 40,
    moving: Boolean(config.moving),
    cleared: false,
  };
}

/**
 * Updates blocker position and state (including moving blockers in Level 2).
 * @param {object} blocker - Blocker entity.
 * @param {number} dt - Delta time in seconds.
 * @param {object} gameState - Central game state object.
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
 * @param {object} blocker - Blocker entity.
 */
export function renderBlocker(ctx, blocker) {
  if (!blocker) {
    return;
  }
  void ctx;
}
