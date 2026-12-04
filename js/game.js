/**
 * game.js
 * Central game-state object, mountain background renderer, and update/render
 * coordinator for Mountain Spring (G0491).
 */

import { getLevelDefinition } from './levels.js';
import { createPlayer, updatePlayer, renderPlayer } from './player.js';
import {
  createChannelNetwork,
  updateChannel,
  renderChannel,
} from './channel.js';
import {
  createBlocker,
  updateBlocker,
  renderBlocker,
} from './blocker.js';
import {
  createWaterSystem,
  updateWater,
  renderWater,
  isSpringRestored as checkSpringRestored,
} from './water.js';
import { renderDebugHitboxes } from './collision.js';
import {
  createScoreBreakdown,
  updateScorePopups,
  renderScorePopups,
} from './scoring.js';
import { drawMountainScene } from './scene.js';
import { renderUI } from './ui.js';

export const CANVAS_WIDTH = 960;
export const CANVAS_HEIGHT = 540;

/**
 * Canonical game states for Mountain Spring's finite state machine.
 */
export const GAME_STATES = Object.freeze({
  MENU: 'MENU',
  TUTORIAL: 'TUTORIAL',
  PLAYING: 'PLAYING',
  PAUSED: 'PAUSED',
  LEVEL_COMPLETE: 'LEVEL_COMPLETE',
  WIN: 'WIN',
  LOSE: 'LOSE',
});

/**
 * Valid spring water flow statuses tracked in GameState.
 */
export const SPRING_FLOW_STATUS = Object.freeze({
  BLOCKED: 'blocked',
  FLOWING: 'flowing',
  RESTORED: 'restored',
});

const VALID_GAME_STATES = new Set(Object.values(GAME_STATES));

/**
 * Central GameState object holding progression, metrics, entities, and FSM state.
 */
export const GameState = {
  width: CANVAS_WIDTH,
  height: CANVAS_HEIGHT,

  // State machine
  STATES: GAME_STATES,
  FLOW_STATUS: SPRING_FLOW_STATUS,
  state: GAME_STATES.MENU,
  previousState: null,
  paused: false,

  // Core game metrics stored in one central object
  score: 0,
  scoreBreakdown: createScoreBreakdown(),
  timer: 0,
  levelElapsed: 0,
  currentLevel: 1,
  blockagesCleared: 0,
  totalBlockages: 0,
  springFlowStatus: SPRING_FLOW_STATUS.BLOCKED,

  // Timing & debug diagnostics
  elapsedTime: 0,
  showFps: false,
  showHitboxes: false,
  fps: 0,
  frameTimeMs: 0,

  // Active world entity references
  level: null,
  player: null,
  channels: [],
  blockers: [],
  walls: [],
  water: null,
  popups: [],
  input: null,
  setState,
};

/**
 * Returns true when water has reached the pool through an unbroken OPEN path.
 * @param {object} [state=GameState] - Central GameState object.
 * @returns {boolean}
 */
export function isSpringRestored(state = GameState) {
  return checkSpringRestored(state);
}

/**
 * Transitions GameState to a validated target state and syncs pause status.
 * @param {string} nextState - One of GAME_STATES values.
 * @returns {string} Active state after transition.
 */
export function setState(nextState) {
  if (!VALID_GAME_STATES.has(nextState)) {
    throw new Error(`Invalid GameState transition target: "${String(nextState)}"`);
  }

  if (GameState.state === nextState) {
    return GameState.state;
  }

  GameState.previousState = GameState.state;
  GameState.state = nextState;
  GameState.paused = nextState === GAME_STATES.PAUSED;

  return GameState.state;
}

/**
 * Instantiates procedural sprites and the data-driven channel graph for the active level.
 */
function populateWorldSprites() {
  const levelDef = GameState.level ?? getLevelDefinition(GameState.currentLevel - 1);
  GameState.level = levelDef;

  GameState.water = createWaterSystem({
    source: levelDef?.source ?? { x: 82, y: 320, w: 96, h: 74 },
    pool: levelDef?.pool ?? { x: 720, y: 382, w: 148, h: 88, fillRatio: 0.25 },
  });

  GameState.channels = createChannelNetwork(levelDef?.channels ?? []);
  GameState.blockers = (levelDef?.blockers ?? []).map((cfg) => createBlocker(cfg));
  GameState.walls = (levelDef?.walls ?? []).map((w) => ({ ...w }));
  GameState.player = createPlayer(levelDef?.playerStart ?? { x: 205, y: 344, w: 40, h: 48 });
  GameState.totalBlockages = GameState.channels.filter((ch) => ch.isBlocked()).length;
}

/**
 * Initializes (or resets) the central GameState object.
 * @param {object|null} [input] - Optional input manager instance to bind.
 */
export function initGame(input) {
  GameState.previousState = null;
  GameState.state = GAME_STATES.MENU;
  GameState.paused = false;
  GameState.score = 0;
  GameState.scoreBreakdown = createScoreBreakdown();
  GameState.timer = 0;
  GameState.levelElapsed = 0;
  GameState.currentLevel = 1;
  GameState.blockagesCleared = 0;
  GameState.springFlowStatus = SPRING_FLOW_STATUS.BLOCKED;
  GameState.elapsedTime = 0;
  GameState.showFps = false;
  GameState.showHitboxes = false;
  GameState.fps = 0;
  GameState.frameTimeMs = 0;
  GameState.popups = [];
  GameState.level = getLevelDefinition(0);
  GameState.timer = GameState.level?.timeLimit ?? 0;
  populateWorldSprites();
  if (input !== undefined) {
    GameState.input = input;
  }
}

/**
 * Restarts the active level (or resets metrics while in MENU/TUTORIAL)
 * without discarding debug preferences or bound input manager.
 */
export function restartGame() {
  if (GameState.state === GAME_STATES.WIN) {
    GameState.currentLevel = 1;
  }

  const levelDef = getLevelDefinition(GameState.currentLevel - 1);
  GameState.level = levelDef;
  GameState.score = 0;
  GameState.scoreBreakdown = createScoreBreakdown();
  GameState.timer = levelDef ? levelDef.timeLimit : 0;
  GameState.levelElapsed = 0;
  GameState.blockagesCleared = 0;
  GameState.springFlowStatus = SPRING_FLOW_STATUS.BLOCKED;
  GameState.elapsedTime = 0;
  GameState.paused = false;
  GameState.popups = [];
  populateWorldSprites();

  if (
    GameState.state === GAME_STATES.PLAYING ||
    GameState.state === GAME_STATES.PAUSED ||
    GameState.state === GAME_STATES.LEVEL_COMPLETE ||
    GameState.state === GAME_STATES.WIN ||
    GameState.state === GAME_STATES.LOSE
  ) {
    setState(GAME_STATES.PLAYING);
  }
}

/**
 * Processes global single-frame keyboard actions (Pause, Restart, Debug FPS).
 * Runs even when paused so players can unpause or restart cleanly.
 * @param {object|null} input - Keyboard and mouse input manager.
 */
export function handleGlobalInput(input) {
  if (!input) {
    return;
  }

  // Allow starting from MENU via Enter, Space, or canvas click
  if (
    GameState.state === GAME_STATES.MENU &&
    (input.wasKeyJustPressed('Enter') ||
      input.wasActionJustPressed('interact') ||
      input.wasMouseJustPressed(0))
  ) {
    setState(GAME_STATES.PLAYING);
    return;
  }

  if (input.wasActionJustPressed('pause')) {
    togglePause();
  }

  if (input.wasActionJustPressed('restart')) {
    restartGame();
  }

  if (input.wasActionJustPressed('toggleFps')) {
    toggleFps();
  }

  if (input.wasActionJustPressed('toggleHitboxes')) {
    toggleHitboxes();
  }
}

/**
 * Toggles between PAUSED and the previous active state (or PLAYING).
 * @param {boolean} [nextPaused] - Optional explicit pause override.
 * @returns {boolean} Resulting pause flag.
 */
export function togglePause(nextPaused) {
  const shouldPause =
    typeof nextPaused === 'boolean'
      ? nextPaused
      : GameState.state !== GAME_STATES.PAUSED;

  if (shouldPause) {
    setState(GAME_STATES.PAUSED);
  } else {
    const resumeTarget =
      GameState.previousState && GameState.previousState !== GAME_STATES.PAUSED
        ? GameState.previousState
        : GAME_STATES.PLAYING;
    setState(resumeTarget);
  }

  return GameState.paused;
}

/**
 * Toggles visibility of the debug FPS overlay.
 * @param {boolean} [nextVisible] - Optional explicit visibility flag.
 * @returns {boolean} Resulting FPS visibility state.
 */
export function toggleFps(nextVisible) {
  GameState.showFps =
    typeof nextVisible === 'boolean' ? nextVisible : !GameState.showFps;
  return GameState.showFps;
}

/**
 * Toggles visibility of the debug AABB hitbox overlay.
 * @param {boolean} [nextVisible] - Optional explicit visibility flag.
 * @returns {boolean} Resulting hitbox debug visibility state.
 */
export function toggleHitboxes(nextVisible) {
  GameState.showHitboxes =
    typeof nextVisible === 'boolean' ? nextVisible : !GameState.showHitboxes;
  return GameState.showHitboxes;
}

/**
 * Updates measured frame-rate diagnostics stored on GameState.
 * @param {number} fps - Smoothed frames per second.
 * @param {number} frameTimeMs - Average frame duration in milliseconds.
 */
export function setFpsMetrics(fps, frameTimeMs) {
  GameState.fps = fps;
  GameState.frameTimeMs = frameTimeMs;
}

/**
 * Advances active simulation state by dt seconds when not paused.
 * @param {number} dt - Frame delta time in seconds.
 * @param {object|null} [input=GameState.input] - Keyboard and mouse input manager.
 */
export function update(dt, input = GameState.input) {
  if (GameState.state === GAME_STATES.PAUSED || GameState.paused) {
    return;
  }

  GameState.elapsedTime += dt;

  // Entity simulation runs exclusively during PLAYING
  if (GameState.state !== GAME_STATES.PLAYING) {
    return;
  }

  GameState.levelElapsed += dt;

  // Level 2+ countdown timer (Level 1 has timeLimit === 0 -> no countdown)
  if ((GameState.level?.timeLimit ?? 0) > 0 && GameState.timer > 0) {
    GameState.timer = Math.max(0, GameState.timer - dt);
  }

  updatePlayer(GameState.player, dt, GameState, input);
  for (const channel of GameState.channels) {
    updateChannel(channel, dt, GameState);
  }
  for (const blocker of GameState.blockers) {
    updateBlocker(blocker, dt, GameState);
  }
  updateWater(GameState.water, dt, GameState);
  updateScorePopups(GameState, dt);
}

/**
 * Renders the full 960x540 frame: mountain backdrop, world entities, and UI.
 * Runs independently of update(dt) so paused overlays and debug HUD stay live.
 * @param {CanvasRenderingContext2D} ctx - Canvas 2D rendering context.
 */
export function render(ctx) {
  ctx.clearRect(0, 0, GameState.width, GameState.height);

  drawMountainScene(ctx, GameState);

  // Render procedural world sprites in depth order
  for (const channel of GameState.channels) {
    renderChannel(ctx, channel, GameState);
  }
  renderWater(ctx, GameState.water, GameState);
  for (const blocker of GameState.blockers) {
    renderBlocker(ctx, blocker, GameState);
  }
  renderPlayer(ctx, GameState.player, GameState);
  renderScorePopups(ctx, GameState);

  if (GameState.showHitboxes) {
    renderDebugHitboxes(ctx, GameState);
  }

  renderUI(ctx, GameState);
}
