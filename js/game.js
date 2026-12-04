/**
 * game.js
 * Central game-state object, mountain background renderer, and update/render
 * coordinator for Mountain Spring (G0491).
 */

import { getLevelDefinition, LEVELS } from './levels.js';
import { CONFIG } from './config.js';
import { createPlayer, updatePlayer, renderPlayer } from './player.js';
import {
  createChannelNetwork,
  evaluateChannelGraph,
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
  awardBlockerPoints,
  updateScorePopups,
  renderScorePopups,
} from './scoring.js';
import { createTutorialState, updateTutorial } from './tutorial.js';
import { sound } from './audio.js';
import { drawMountainScene, drawSceneVignette } from './scene.js';
import { renderUI, hitTestUIButton } from './ui.js';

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
  loseReason: '',
  playerCrushes: 0,
  maxPlayerCrushes: CONFIG.PLAYER.maxCrushes,

  // Timing & debug diagnostics
  elapsedTime: 0,
  timeScale: 1,
  uiAlpha: 1,
  showFps: false,
  showHitboxes: false,
  muted: false,
  fps: 0,
  frameTimeMs: 0,
  shake: { intensity: 0, duration: 0, timer: 0 },

  // Active world entity references
  level: null,
  player: null,
  channels: [],
  blockers: [],
  walls: [],
  water: null,
  popups: [],
  tutorial: null,
  restorationHoldTimer: 0,
  outcomeLocked: false,
  input: null,
  setState,
  triggerScreenShake,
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
  GameState.uiAlpha = 0;

  return GameState.state;
}

/**
 * Loads level `n` (1-based) from levels.js and fully resets entities and level state.
 * @param {number} levelNumber - 1-based level number (1 or 2).
 * @param {object} [options={}] - Optional flags ({ preserveScore: boolean }).
 * @returns {object} Loaded level definition.
 */
export function loadLevel(levelNumber, options = {}) {
  const index = Math.max(0, Number(levelNumber) - 1);
  const levelDef = getLevelDefinition(index);
  if (!levelDef) {
    throw new Error(`Unknown level number: ${String(levelNumber)}`);
  }

  GameState.currentLevel = levelDef.id;
  GameState.level = levelDef;
  if (!options.preserveScore) {
    GameState.score = 0;
  }
  GameState.scoreBreakdown = createScoreBreakdown();
  GameState.timer = levelDef.timeLimit ?? 0;
  GameState.levelElapsed = 0;
  GameState.blockagesCleared = 0;
  GameState.springFlowStatus = SPRING_FLOW_STATUS.BLOCKED;
  GameState.loseReason = '';
  GameState.playerCrushes = 0;
  GameState.elapsedTime = 0;
  GameState.paused = false;
  GameState.popups = [];
  GameState.restorationHoldTimer = 0;
  GameState.outcomeLocked = false;
  GameState.shake = { intensity: 0, duration: 0, timer: 0 };
  sound.updateWaterTrickle(0, false);
  GameState.tutorial = levelDef.id === 1 ? createTutorialState() : null;

  GameState.water = createWaterSystem({
    source: levelDef.source,
    pool: levelDef.pool,
  });
  GameState.channels = createChannelNetwork(levelDef.channels);
  GameState.blockers = levelDef.blockers.map((cfg) => createBlocker(cfg));
  GameState.walls = levelDef.walls.map((w) => ({ ...w }));
  GameState.player = createPlayer(levelDef.playerStart);
  GameState.totalBlockages = GameState.channels.filter((ch) => ch.isBlocked()).length;

  evaluateChannelGraph(GameState.channels);
  return levelDef;
}

/**
 * Initializes (or resets) the central GameState object.
 * @param {object|null} [input] - Optional input manager instance to bind.
 */
export function initGame(input) {
  GameState.previousState = null;
  GameState.state = GAME_STATES.MENU;
  GameState.showFps = false;
  GameState.showHitboxes = false;
  GameState.fps = 0;
  GameState.frameTimeMs = 0;
  GameState.timeScale = 1;
  loadLevel(1);
  if (input !== undefined) {
    GameState.input = input;
  }
}

/**
 * Restarts the active level (or resets Level 1 from WIN)
 * without discarding debug preferences or bound input manager.
 */
export function restartGame() {
  const targetLevel =
    GameState.state === GAME_STATES.WIN ? 1 : GameState.currentLevel;

  loadLevel(targetLevel);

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

  const mouseClicked = input.wasMouseJustPressed(0);
  if (mouseClicked || input.wasActionJustPressed('interact') || input.wasKeyJustPressed('Enter')) {
    sound.unlock();
  }

  if (input.wasActionJustPressed('toggleMute')) {
    sound.unlock();
    toggleMute();
    return;
  }
  if (mouseClicked && input.mouse) {
    const clickedBtn = hitTestUIButton(GameState, input.mouse.x, input.mouse.y);
    if (clickedBtn) {
      executeUIButtonAction(clickedBtn.id);
      return;
    }
  }

  // Allow starting from MENU or advancing from LEVEL_COMPLETE via Enter, Space, or Click
  const confirmPressed =
    input.wasKeyJustPressed('Enter') ||
    input.wasActionJustPressed('interact') ||
    mouseClicked;

  if (GameState.state === GAME_STATES.MENU && confirmPressed) {
    executeUIButtonAction('startGame');
    return;
  }

  if (GameState.state === GAME_STATES.TUTORIAL) {
    if (confirmPressed) {
      executeUIButtonAction('startGame');
      return;
    }
    if (input.wasKeyJustPressed('Escape')) {
      executeUIButtonAction('menu');
      return;
    }
  }

  if (GameState.state === GAME_STATES.LEVEL_COMPLETE && confirmPressed) {
    executeUIButtonAction('nextLevel');
    return;
  }

  if (
    (GameState.state === GAME_STATES.WIN || GameState.state === GAME_STATES.LOSE) &&
    input.wasKeyJustPressed('Enter')
  ) {
    executeUIButtonAction(GameState.state === GAME_STATES.WIN ? 'playAgain' : 'restart');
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

  if (input.wasActionJustPressed('debugNextLevel')) {
    debugSkipLevel();
  }

  if (input.wasActionJustPressed('debugClearAll')) {
    debugClearAllBlockers();
  }

  if (input.wasActionJustPressed('debugSlowTime')) {
    toggleSlowTime();
  }
}

/**
 * Executes an interactive canvas button action by ID.
 * @param {string} actionId
 */
function executeUIButtonAction(actionId) {
  if (actionId === 'startGame') {
    loadLevel(1);
    setState(GAME_STATES.PLAYING);
  } else if (actionId === 'instructions') {
    setState(GAME_STATES.TUTORIAL);
  } else if (actionId === 'restart') {
    restartGame();
  } else if (actionId === 'nextLevel') {
    const nextLevel = GameState.currentLevel + 1;
    if (nextLevel <= LEVELS.length) {
      loadLevel(nextLevel, { preserveScore: true });
      setState(GAME_STATES.PLAYING);
    } else {
      setState(GAME_STATES.WIN);
    }
  } else if (actionId === 'playAgain') {
    loadLevel(1);
    setState(GAME_STATES.PLAYING);
  } else if (actionId === 'menu') {
    loadLevel(1);
    setState(GAME_STATES.MENU);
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
 * Toggles global audio mute state.
 * @param {boolean} [nextMuted] - Optional explicit mute flag.
 * @returns {boolean} Resulting mute flag.
 */
export function toggleMute(nextMuted) {
  GameState.muted = sound.setMuted(nextMuted);
  return GameState.muted;
}

/**
 * Toggles slow-motion time scale for debugging moving blockers and water waves.
 * @param {boolean} [nextSlow]
 * @returns {number} Resulting timeScale.
 */
export function toggleSlowTime(nextSlow) {
  const enableSlow =
    typeof nextSlow === 'boolean' ? nextSlow : GameState.timeScale >= 1;
  GameState.timeScale = enableSlow ? CONFIG.DEBUG.slowTimeScale : 1;
  return GameState.timeScale;
}

/**
 * Debug helper: skips to the next playable level (wraps 2 -> 1).
 */
export function debugSkipLevel() {
  const next = (GameState.currentLevel % LEVELS.length) + 1;
  loadLevel(next);
  setState(GAME_STATES.PLAYING);
}

/**
 * Debug helper: clears all remaining blockers and opens their linked channels.
 */
export function debugClearAllBlockers() {
  for (const blocker of GameState.blockers) {
    if (!blocker || blocker.cleared || blocker.clearing) {
      continue;
    }
    blocker.hits = blocker.maxHits;
    blocker.clearing = true;
    blocker.clearProgress = 0;
    blocker.spawnBurstParticles(12, true);
    GameState.blockagesCleared += 1;
    awardBlockerPoints(GameState, blocker, true, false);
    if (blocker.channelId) {
      const ch = GameState.channels.find((c) => c.id === blocker.channelId);
      if (ch) {
        ch.setStatus('OPEN');
      }
    }
  }
  evaluateChannelGraph(GameState.channels);
}

/**
 * Triggers a decaying screen-shake effect on world impacts.
 * @param {number} [intensity=5] - Max pixel offset.
 * @param {number} [duration=0.2] - Duration in seconds.
 */
export function triggerScreenShake(intensity = 5, duration = 0.2) {
  if (intensity >= GameState.shake.intensity || GameState.shake.timer <= 0) {
    GameState.shake.intensity = intensity;
    GameState.shake.duration = Math.max(0.01, duration);
    GameState.shake.timer = Math.max(0.01, duration);
  }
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
  if (GameState.uiAlpha < 1) {
    GameState.uiAlpha = Math.min(1, GameState.uiAlpha + dt * 5.5);
  }

  if (GameState.state === GAME_STATES.PAUSED || GameState.paused) {
    sound.updateWaterTrickle(0, false);
    return;
  }

  GameState.elapsedTime += dt;

  if (GameState.shake.timer > 0) {
    GameState.shake.timer = Math.max(0, GameState.shake.timer - dt);
    if (GameState.shake.timer === 0) {
      GameState.shake.intensity = 0;
    }
  }

  // Entity simulation runs exclusively during PLAYING
  if (GameState.state !== GAME_STATES.PLAYING) {
    sound.updateWaterTrickle(0, false);
    return;
  }

  const scaledDt = dt * (GameState.timeScale ?? 1);
  GameState.levelElapsed += scaledDt;

  // Level 2+ countdown timer (Level 1 has timeLimit === 0 -> no countdown)
  if ((GameState.level?.timeLimit ?? 0) > 0 && GameState.timer > 0) {
    GameState.timer = Math.max(0, GameState.timer - scaledDt);
  }

  updatePlayer(GameState.player, scaledDt, GameState, input);
  for (const channel of GameState.channels) {
    updateChannel(channel, scaledDt, GameState);
  }
  for (const blocker of GameState.blockers) {
    updateBlocker(blocker, scaledDt, GameState);
  }
  updateWater(GameState.water, scaledDt, GameState);
  sound.updateWaterTrickle(GameState.water?.progress ?? 0, true);
  updateTutorial(GameState);
  updateScorePopups(GameState, scaledDt);

  // Win or Lose transition checks (single-outcome latch; restoration beats clock)
  if (GameState.outcomeLocked) {
    return;
  }

  if (isSpringRestored(GameState)) {
    if (GameState.water?.pool?.fillRatio >= 0.95) {
      GameState.restorationHoldTimer += scaledDt;
      if (GameState.restorationHoldTimer >= CONFIG.WATER.celebrationHoldSec) {
        GameState.outcomeLocked = true;
        const hasNextLevel = GameState.currentLevel < LEVELS.length;
        sound.playWinJingle();
        setState(hasNextLevel ? GAME_STATES.LEVEL_COMPLETE : GAME_STATES.WIN);
      }
    }
  } else {
    GameState.restorationHoldTimer = 0;
    if (GameState.playerCrushes >= GameState.maxPlayerCrushes) {
      GameState.outcomeLocked = true;
      GameState.loseReason = 'Crushed too many times by shifting boulders and ice!';
      sound.playLoseJingle();
      setState(GAME_STATES.LOSE);
    } else if ((GameState.level?.timeLimit ?? 0) > 0 && GameState.timer <= 0) {
      GameState.outcomeLocked = true;
      GameState.loseReason = 'Time ran out before the mountain spring was restored.';
      sound.playLoseJingle();
      setState(GAME_STATES.LOSE);
    }
  }
}

/**
 * Renders the full 960x540 frame: mountain backdrop, world entities, and UI.
 * Runs independently of update(dt) so paused overlays and debug HUD stay live.
 * @param {CanvasRenderingContext2D} ctx - Canvas 2D rendering context.
 */
export function render(ctx) {
  ctx.clearRect(0, 0, GameState.width, GameState.height);

  ctx.save();
  if (GameState.shake.timer > 0 && GameState.shake.duration > 0) {
    const mag =
      GameState.shake.intensity * (GameState.shake.timer / GameState.shake.duration);
    const ox = (Math.random() * 2 - 1) * mag;
    const oy = (Math.random() * 2 - 1) * mag;
    ctx.translate(ox, oy);
  }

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

  ctx.restore();

  drawSceneVignette(ctx, GameState.width, GameState.height);
  renderUI(ctx, GameState);
}
