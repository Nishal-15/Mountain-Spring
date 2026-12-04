/**
 * water.js
 * Water flow simulation from the mountain spring source to the destination pool.
 * Placeholder scaffolding for Phase 1.
 */

/**
 * Creates the water system state container.
 * @param {object} [config={}] - Source and pool coordinates.
 * @returns {object} Water system state.
 */
export function createWaterSystem(config = {}) {
  return {
    source: config.source ?? { x: 140, y: 180 },
    pool: config.pool ?? { x: 800, y: 440, fillRatio: 0 },
    flowing: false,
    progress: 0,
  };
}

/**
 * Advances water flow simulation through cleared channels.
 * @param {object|null} water - Water system state.
 * @param {number} dt - Delta time in seconds.
 * @param {object} gameState - Central game state object.
 */
export function updateWater(water, dt, gameState) {
  if (!water) {
    return;
  }
  void dt;
  void gameState;
}

/**
 * Renders the spring source, flowing stream particles, and target pool.
 * @param {CanvasRenderingContext2D} ctx - Canvas 2D rendering context.
 * @param {object|null} water - Water system state.
 */
export function renderWater(ctx, water) {
  if (!water) {
    return;
  }
  void ctx;
}
