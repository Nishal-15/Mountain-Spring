/**
 * scoring.js
 * Central scoring rules, efficiency/speed/penalty tracking, and floating
 * "+points" / "-points" popups for Mountain Spring (G0491).
 */

export const SCORE_VALUES = Object.freeze({
  CHIP_HIT: 25,
  BLOCKER_CLEAR: 100,
  EFFICIENT_ORDER_BONUS: 50,
  RECLOG_PENALTY: 40,
  TRAINING_PAR_SECONDS: 45,
});

/**
 * Creates a fresh per-level score breakdown container.
 * @returns {object}
 */
export function createScoreBreakdown() {
  return {
    clearedPoints: 0,
    efficiencyBonus: 0,
    fastBonus: 0,
    reclogPenalty: 0,
    reclogCount: 0,
    restorationAwarded: false,
  };
}

/**
 * Spawns a floating score popup at world coordinates (x, y).
 * @param {object} gameState - Central GameState object.
 * @param {number} x - World X coordinate.
 * @param {number} y - World Y coordinate.
 * @param {string} text - Popup text (e.g. "+100", "-40").
 * @param {string} [color='#7ef0a6'] - Text color.
 */
export function spawnFloatingPopup(gameState, x, y, text, color = '#7ef0a6') {
  if (!gameState) {
    return;
  }
  if (!Array.isArray(gameState.popups)) {
    gameState.popups = [];
  }
  gameState.popups.push({
    x,
    y,
    text,
    color,
    vy: -38,
    life: 0.95,
    maxLife: 0.95,
  });
}

/**
 * Checks whether clearing `channelId` continues an already-open upstream water path.
 * @param {object} gameState - Central GameState object.
 * @param {string|null} channelId - Channel segment ID linked to the cleared blocker.
 * @returns {boolean}
 */
export function isEfficientClearOrder(gameState, channelId) {
  if (!channelId || !gameState?.channels) {
    return false;
  }

  const target = gameState.channels.find((ch) => ch.id === channelId);
  if (!target) {
    return false;
  }
  if (target.isSource) {
    return true;
  }

  return gameState.channels.some(
    (seg) =>
      seg.reachable &&
      seg.isOpen() &&
      Array.isArray(seg.next) &&
      seg.next.includes(channelId)
  );
}

/**
 * Awards points for chipping or clearing a blocker, plus an efficient-order bonus
 * if the cleared segment connects directly to an already-open upstream path.
 * @param {object} gameState - Central GameState object.
 * @param {object} blocker - Interacted Blocker instance.
 * @param {boolean} startedClear - True if this hit cleared the blocker.
 * @param {boolean} [efficientOrder=false] - True if cleared in upstream-to-downstream order.
 * @returns {{ totalAwarded: number, basePoints: number, orderBonus: number }}
 */
export function awardBlockerPoints(gameState, blocker, startedClear, efficientOrder = false) {
  if (!gameState || !blocker) {
    return { totalAwarded: 0, basePoints: 0, orderBonus: 0 };
  }

  if (!gameState.scoreBreakdown) {
    gameState.scoreBreakdown = createScoreBreakdown();
  }

  const basePoints = startedClear ? SCORE_VALUES.BLOCKER_CLEAR : SCORE_VALUES.CHIP_HIT;
  const orderBonus =
    startedClear && efficientOrder ? SCORE_VALUES.EFFICIENT_ORDER_BONUS : 0;
  const totalAwarded = basePoints + orderBonus;

  gameState.score += totalAwarded;
  gameState.scoreBreakdown.clearedPoints += basePoints;
  gameState.scoreBreakdown.efficiencyBonus += orderBonus;

  const px = blocker.x + blocker.w * 0.5;
  const py = blocker.y - 8;
  spawnFloatingPopup(
    gameState,
    px,
    py,
    `+${basePoints}`,
    startedClear ? '#7ef0a6' : '#9fe2e8'
  );

  if (orderBonus > 0) {
    spawnFloatingPopup(gameState, px, py - 18, `+${orderBonus} ORDER!`, '#ffd166');
  }

  return { totalAwarded, basePoints, orderBonus };
}

/**
 * Awards a one-time fast restoration bonus when water reaches the pool.
 * @param {object} gameState - Central GameState object.
 * @returns {number} Bonus points awarded (0 if already awarded or no bonus).
 */
export function awardFastRestorationBonus(gameState) {
  if (!gameState) {
    return 0;
  }
  if (!gameState.scoreBreakdown) {
    gameState.scoreBreakdown = createScoreBreakdown();
  }
  if (gameState.scoreBreakdown.restorationAwarded) {
    return 0;
  }

  gameState.scoreBreakdown.restorationAwarded = true;

  const timeLimit = gameState.level?.timeLimit ?? 0;
  let bonus = 0;

  if (timeLimit > 0) {
    bonus = Math.max(0, Math.round((gameState.timer ?? 0) * 10));
  } else {
    const elapsed = gameState.levelElapsed ?? 0;
    bonus = Math.max(
      0,
      Math.min(300, Math.round((SCORE_VALUES.TRAINING_PAR_SECONDS - elapsed) * 8))
    );
  }

  if (bonus > 0) {
    gameState.score += bonus;
    gameState.scoreBreakdown.fastBonus += bonus;

    const pool = gameState.water?.pool;
    const px = pool ? pool.x + pool.w * 0.5 : gameState.width * 0.78;
    const py = pool ? pool.y - 10 : gameState.height * 0.7;
    spawnFloatingPopup(gameState, px, py, `+${bonus} FAST!`, '#ffd166');
  }

  return bonus;
}

/**
 * Applies a score penalty when a blocker re-clogs a channel.
 * @param {object} gameState - Central GameState object.
 * @param {object|null} blocker - Blocker causing the re-clog.
 * @param {number} [amount=SCORE_VALUES.RECLOG_PENALTY] - Penalty points.
 * @returns {number} Actual penalty deducted.
 */
export function applyReclogPenalty(
  gameState,
  blocker = null,
  amount = SCORE_VALUES.RECLOG_PENALTY
) {
  if (!gameState || amount <= 0) {
    return 0;
  }
  if (!gameState.scoreBreakdown) {
    gameState.scoreBreakdown = createScoreBreakdown();
  }

  const deducted = Math.min(gameState.score, amount);
  gameState.score = Math.max(0, gameState.score - amount);
  gameState.scoreBreakdown.reclogPenalty += amount;
  gameState.scoreBreakdown.reclogCount += 1;

  const px = blocker ? blocker.x + blocker.w * 0.5 : gameState.width * 0.5;
  const py = blocker ? blocker.y - 8 : gameState.height * 0.5;
  spawnFloatingPopup(gameState, px, py, `-${amount} RE-CLOG!`, '#ff7b7b');

  return deducted;
}

/**
 * Advances active floating score popups.
 * @param {object} gameState - Central GameState object.
 * @param {number} dt - Delta time in seconds.
 */
export function updateScorePopups(gameState, dt) {
  const popups = gameState?.popups;
  if (!Array.isArray(popups) || popups.length === 0) {
    return;
  }

  for (let i = popups.length - 1; i >= 0; i--) {
    const pop = popups[i];
    pop.y += pop.vy * dt;
    pop.life -= dt;
    if (pop.life <= 0) {
      popups.splice(i, 1);
    }
  }
}

/**
 * Renders floating "+points" / "-points" popups onto the canvas.
 * @param {CanvasRenderingContext2D} ctx - Canvas 2D rendering context.
 * @param {object} gameState - Central GameState object.
 */
export function renderScorePopups(ctx, gameState) {
  const popups = gameState?.popups;
  if (!Array.isArray(popups) || popups.length === 0) {
    return;
  }

  ctx.save();
  ctx.font = '700 14px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (const pop of popups) {
    const alpha = Math.max(0, Math.min(1, pop.life / pop.maxLife));
    ctx.globalAlpha = alpha;
    ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
    ctx.shadowBlur = 4;
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, pop.x, pop.y);
  }

  ctx.restore();
}
