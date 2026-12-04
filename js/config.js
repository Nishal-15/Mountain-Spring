/**
 * config.js
 * Central tuning configuration for Mountain Spring (G0491):
 * clear durations, blocker speeds, timer lengths, re-clog cooldowns, and debug scales.
 */

export const CONFIG = Object.freeze({
  PLAYER: Object.freeze({
    speed: 215,
    accel: 16,
    friction: 20,
    interactionPadding: 26,
    crushInvulnSec: 0.9,
    maxCrushes: 3,
  }),

  CLEAR_TIMES: Object.freeze({
    ROCK: 0.42,
    LOG: 0.42,
    MUD: 0.45,
    ICE: 0.38,
  }),

  WATER: Object.freeze({
    flowSpeedPxPerSec: 170,
    poolFillRate: 0.65,
    bloomGrowRate: 0.8,
    celebrationHoldSec: 1.0,
  }),

  LEVEL_1: Object.freeze({
    timeLimit: 0, // Relaxed training layout with no timer pressure
    iceMaxHits: 3,
  }),

  LEVEL_2: Object.freeze({
    timeLimit: 65, // Fair Medium challenge countdown
    logDriftSpeed: 48,
    rockPatrolSpeed: 50,
    iceSliderSpeed: 26,
    iceSliderMaxHits: 2,
    outletIceMaxHits: 3,
    reclogCooldownSec: 3.5,
  }),

  DEBUG: Object.freeze({
    slowTimeScale: 0.35,
  }),
});
