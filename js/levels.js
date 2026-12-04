/**
 * levels.js
 * Complete data-driven level definitions for Mountain Spring (G0491).
 * Configures channel layouts, blocker types/positions, moving-blocker patterns,
 * source/pool coordinates, player start positions, terrain bounds, and timers.
 */

import { CONFIG } from './config.js';

export const DEFAULT_ROCK_WALLS = [
  { id: 'wall-left-cliff', x: 0, y: 276, w: 122, h: 120 },
  { id: 'wall-right-cliff', x: 842, y: 280, w: 118, h: 132 },
];

export const DEFAULT_PLAY_BOUNDS = {
  minX: 20,
  maxX: 940,
  minY: 300,
  maxY: 526,
};

export const LEVELS = [
  {
    id: 1,
    name: 'Alpine Meadow (Training)',
    timeLimit: CONFIG.LEVEL_1.timeLimit, // No countdown pressure in Level 1 training
    playBounds: { ...DEFAULT_PLAY_BOUNDS },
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
      { id: 'l1-ice', type: 'ICE', channelId: 'l1-outlet', x: 636, y: 392, w: 52, h: 46, maxHits: CONFIG.LEVEL_1.iceMaxHits },
    ],
  },
  {
    id: 2,
    name: 'Shifting Gorge',
    timeLimit: CONFIG.LEVEL_2.timeLimit, // Fair Medium challenge countdown in Level 2
    playBounds: { ...DEFAULT_PLAY_BOUNDS },
    source: { x: 82, y: 320, w: 96, h: 74 },
    pool: { x: 720, y: 382, w: 148, h: 88, fillRatio: 0 },
    playerStart: { x: 186, y: 392, w: 40, h: 48 },
    walls: DEFAULT_ROCK_WALLS,
    channels: [
      {
        id: 'l2-source',
        isSource: true,
        status: 'OPEN',
        pathWidth: 26,
        points: [
          { x: 168, y: 378 },
          { x: 246, y: 396 },
        ],
        next: ['l2-upper-1', 'l2-lower-1'],
      },
      {
        id: 'l2-upper-1',
        status: 'OPEN',
        pathWidth: 22,
        points: [
          { x: 246, y: 396 },
          { x: 356, y: 344 },
          { x: 460, y: 344 },
        ],
        next: ['l2-upper-2', 'l2-bridge'],
      },
      {
        id: 'l2-upper-2',
        status: 'BLOCKED',
        pathWidth: 22,
        points: [
          { x: 460, y: 344 },
          { x: 596, y: 396 },
        ],
        next: ['l2-outlet'],
      },
      {
        id: 'l2-bridge',
        status: 'BLOCKED',
        pathWidth: 20,
        points: [
          { x: 356, y: 344 },
          { x: 476, y: 404 },
          { x: 596, y: 396 },
        ],
        next: ['l2-outlet'],
      },
      {
        id: 'l2-lower-1',
        status: 'BLOCKED',
        pathWidth: 22,
        points: [
          { x: 246, y: 396 },
          { x: 356, y: 464 },
          { x: 460, y: 464 },
        ],
        next: ['l2-lower-2'],
      },
      {
        id: 'l2-lower-2',
        status: 'OPEN',
        pathWidth: 22,
        points: [
          { x: 460, y: 464 },
          { x: 596, y: 396 },
        ],
        next: ['l2-outlet'],
      },
      {
        id: 'l2-outlet',
        isPool: true,
        status: 'BLOCKED',
        pathWidth: 28,
        points: [
          { x: 596, y: 396 },
          { x: 728, y: 426 },
        ],
        next: [],
      },
    ],
    blockers: [
      {
        id: 'l2-log-drift',
        type: 'LOG',
        behavior: 'drifting_log',
        channelId: 'l2-upper-1',
        x: 344,
        y: 326,
        w: 76,
        h: 36,
        moving: true,
        speed: CONFIG.LEVEL_2.logDriftSpeed,
        pingPong: true,
        waypoints: [
          { x: 344, y: 326 },
          { x: 448, y: 326 },
        ],
      },
      {
        id: 'l2-rock-patrol',
        type: 'ROCK',
        behavior: 'rolling_rock',
        channelId: 'l2-lower-1',
        x: 374,
        y: 366,
        w: 52,
        h: 44,
        moving: true,
        speed: CONFIG.LEVEL_2.rockPatrolSpeed,
        pingPong: true,
        waypoints: [
          { x: 374, y: 366 },
          { x: 374, y: 442 },
        ],
      },
      {
        id: 'l2-ice-slider',
        type: 'ICE',
        behavior: 'sliding_ice',
        channelId: 'l2-lower-2',
        x: 504,
        y: 312,
        w: 54,
        h: 46,
        maxHits: CONFIG.LEVEL_2.iceSliderMaxHits,
        moving: true,
        speed: CONFIG.LEVEL_2.iceSliderSpeed,
        pingPong: false,
        waypoints: [
          { x: 504, y: 312 },
          { x: 504, y: 418 },
        ],
      },
      {
        id: 'l2-mud-upper',
        type: 'MUD',
        channelId: 'l2-upper-2',
        x: 508,
        y: 356,
        w: 58,
        h: 40,
      },
      {
        id: 'l2-ice-outlet',
        type: 'ICE',
        channelId: 'l2-outlet',
        x: 636,
        y: 388,
        w: 52,
        h: 46,
        maxHits: CONFIG.LEVEL_2.outletIceMaxHits,
      },
    ],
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
    playBounds: { ...(level.playBounds ?? DEFAULT_PLAY_BOUNDS) },
    source: { ...level.source },
    pool: { ...level.pool },
    playerStart: { ...level.playerStart },
    walls: (level.walls ?? DEFAULT_ROCK_WALLS).map((wall) => ({ ...wall })),
    channels: level.channels.map((channel) => ({
      ...channel,
      points: channel.points.map((pt) => ({ ...pt })),
      next: [...channel.next],
    })),
    blockers: level.blockers.map((blocker) => ({
      ...blocker,
      motion: blocker.motion ? { ...blocker.motion } : null,
      waypoints: Array.isArray(blocker.waypoints)
        ? blocker.waypoints.map((pt) => ({ ...pt }))
        : undefined,
    })),
  };
}
