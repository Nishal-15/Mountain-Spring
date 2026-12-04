/**
 * levels.js
 * Data-driven level definitions for Mountain Spring (G0491).
 * Configures source/pool positions, channel segment graphs (OPEN/BLOCKED,
 * branches, and junctions), and blocker placements.
 */

export const DEFAULT_ROCK_WALLS = [
  { id: 'wall-left-cliff', x: 0, y: 276, w: 122, h: 120 },
  { id: 'wall-right-cliff', x: 842, y: 280, w: 118, h: 132 },
];

export const LEVELS = [
  {
    id: 1,
    name: 'Alpine Meadow (Training)',
    timeLimit: 0, // 0 indicates no countdown pressure for training
    source: { x: 82, y: 320, w: 96, h: 74 },
    pool: { x: 720, y: 382, w: 148, h: 88, fillRatio: 0 },
    playerStart: { x: 205, y: 344, w: 40, h: 48 },
    walls: DEFAULT_ROCK_WALLS,
    channels: [
      {
        id: 'l1-source',
        isSource: true,
        status: 'OPEN',
        pathWidth: 26,
        points: [
          { x: 168, y: 378 },
          { x: 274, y: 408 },
        ],
        next: ['l1-upper-1', 'l1-lower-1'],
      },
      {
        id: 'l1-upper-1',
        status: 'BLOCKED',
        pathWidth: 24,
        points: [
          { x: 274, y: 408 },
          { x: 368, y: 364 },
          { x: 492, y: 364 },
        ],
        next: ['l1-upper-2'],
      },
      {
        id: 'l1-lower-1',
        status: 'BLOCKED',
        pathWidth: 24,
        points: [
          { x: 274, y: 408 },
          { x: 368, y: 458 },
          { x: 492, y: 458 },
        ],
        next: ['l1-lower-2'],
      },
      {
        id: 'l1-upper-2',
        status: 'OPEN',
        pathWidth: 24,
        points: [
          { x: 492, y: 364 },
          { x: 604, y: 412 },
        ],
        next: ['l1-outlet'],
      },
      {
        id: 'l1-lower-2',
        status: 'BLOCKED',
        pathWidth: 24,
        points: [
          { x: 492, y: 458 },
          { x: 604, y: 412 },
        ],
        next: ['l1-outlet'],
      },
      {
        id: 'l1-outlet',
        isPool: true,
        status: 'BLOCKED',
        pathWidth: 28,
        points: [
          { x: 604, y: 412 },
          { x: 728, y: 426 },
        ],
        next: [],
      },
    ],
    blockers: [
      { id: 'l1-rock', type: 'ROCK', channelId: 'l1-upper-1', x: 368, y: 340, w: 52, h: 44 },
      { id: 'l1-log', type: 'LOG', channelId: 'l1-lower-1', x: 374, y: 438, w: 76, h: 36 },
      { id: 'l1-mud', type: 'MUD', channelId: 'l1-lower-2', x: 522, y: 416, w: 58, h: 40 },
      { id: 'l1-ice', type: 'ICE', channelId: 'l1-outlet', x: 636, y: 392, w: 52, h: 46, maxHits: 3 },
    ],
  },
  {
    id: 2,
    name: 'Shifting Gorge',
    timeLimit: 60,
    source: { x: 82, y: 320, w: 96, h: 74 },
    pool: { x: 720, y: 382, w: 148, h: 88, fillRatio: 0 },
    playerStart: { x: 196, y: 394, w: 40, h: 48 },
    walls: DEFAULT_ROCK_WALLS,
    channels: [
      {
        id: 'l2-source',
        isSource: true,
        status: 'OPEN',
        pathWidth: 26,
        points: [
          { x: 168, y: 378 },
          { x: 256, y: 396 },
        ],
        next: ['l2-north', 'l2-mid', 'l2-south'],
      },
      {
        id: 'l2-north',
        status: 'BLOCKED',
        pathWidth: 22,
        points: [
          { x: 256, y: 396 },
          { x: 355, y: 344 },
          { x: 515, y: 344 },
          { x: 612, y: 398 },
        ],
        next: ['l2-outlet'],
      },
      {
        id: 'l2-mid',
        status: 'BLOCKED',
        pathWidth: 24,
        points: [
          { x: 256, y: 396 },
          { x: 432, y: 404 },
          { x: 612, y: 398 },
        ],
        next: ['l2-outlet'],
      },
      {
        id: 'l2-south',
        status: 'OPEN',
        pathWidth: 22,
        points: [
          { x: 256, y: 396 },
          { x: 360, y: 468 },
          { x: 520, y: 468 },
          { x: 612, y: 398 },
        ],
        next: ['l2-outlet'],
      },
      {
        id: 'l2-outlet',
        isPool: true,
        status: 'BLOCKED',
        pathWidth: 28,
        points: [
          { x: 612, y: 398 },
          { x: 728, y: 426 },
        ],
        next: [],
      },
    ],
    blockers: [],
  },
];

/**
 * Returns a safe deep-cloned copy of the requested level definition.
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
    source: { ...level.source },
    pool: { ...level.pool },
    playerStart: { ...level.playerStart },
    walls: (level.walls ?? DEFAULT_ROCK_WALLS).map((wall) => ({ ...wall })),
    channels: level.channels.map((channel) => ({
      ...channel,
      points: channel.points.map((pt) => ({ ...pt })),
      next: [...channel.next],
    })),
    blockers: level.blockers.map((blocker) => ({ ...blocker })),
  };
}
