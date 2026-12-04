/**
 * levels.js
 * Level definitions and configuration loader for Mountain Spring.
 * Level 1 will provide a no-pressure training layout; Level 2 will introduce
 * moving blockers and tighter timing in upcoming phases.
 */

export const LEVELS = [
  {
    id: 1,
    name: 'Alpine Meadow (Training)',
    timeLimit: 0, // 0 indicates no countdown pressure for training
    channels: [],
    blockers: [],
  },
  {
    id: 2,
    name: 'Shifting Gorge',
    timeLimit: 60,
    channels: [],
    blockers: [],
  },
];

/**
 * Returns a safe shallow/deep clone of the requested level definition.
 * @param {number} index - Zero-based level index.
 * @returns {object|null} Level configuration object or null if out of range.
 */
export function getLevelDefinition(index) {
  const level = LEVELS[index];
  if (!level) {
    return null;
  }

  return {
    ...level,
    channels: level.channels.map((channel) => ({ ...channel })),
    blockers: level.blockers.map((blocker) => ({ ...blocker })),
  };
}
