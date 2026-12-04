/**
 * tutorial.js
 * Guided 4-step training overlay and pulsing target arrow for Level 1.
 * Steps advance strictly when the player completes each objective.
 */

export const TUTORIAL_STEPS = Object.freeze([
  {
    id: 'walk-to-rock',
    label: 'Walk to the rock',
    targetId: 'l1-rock',
  },
  {
    id: 'clear-rock',
    label: 'Press E to clear it',
    targetId: 'l1-rock',
  },
  {
    id: 'watch-water',
    label: 'Watch the water advance',
    targetId: 'l1-ice',
  },
  {
    id: 'clear-last',
    label: 'Clear the last blockage to reach the pool',
    targetId: 'l1-ice',
  },
]);

/**
 * Creates a fresh Level 1 tutorial progression state.
 * @returns {{ active: boolean, stepIndex: number, completed: boolean }}
 */
export function createTutorialState() {
  return {
    active: true,
    stepIndex: 0,
    completed: false,
  };
}

/**
 * Evaluates completion conditions for the active tutorial step.
 * Advances strictly when the player performs each required action.
 * @param {object} gameState - Central GameState object.
 */
export function updateTutorial(gameState) {
  const tut = gameState?.tutorial;
  if (!tut || !tut.active || tut.completed) {
    return;
  }

  if (gameState.currentLevel !== 1) {
    tut.active = false;
    return;
  }

  const blockers = gameState.blockers ?? [];
  const channels = gameState.channels ?? [];
  const rock = blockers.find((b) => b.id === 'l1-rock');
  const ice = blockers.find((b) => b.id === 'l1-ice');
  const upper2 = channels.find((c) => c.id === 'l1-upper-2');

  if (tut.stepIndex === 0) {
    const nearRock = gameState.player?.nearbyBlocker?.id === 'l1-rock';
    const rockStarted = Boolean(rock && (rock.clearing || rock.cleared));
    if (nearRock || rockStarted) {
      tut.stepIndex = 1;
    }
  }

  if (tut.stepIndex === 1) {
    if (rock && (rock.clearing || rock.cleared)) {
      tut.stepIndex = 2;
    }
  }

  if (tut.stepIndex === 2) {
    const waterReachedOutlet = Boolean(upper2 && upper2.filled);
    const iceStarted = Boolean(ice && (ice.hits > 0 || ice.clearing || ice.cleared));
    if (waterReachedOutlet || iceStarted) {
      tut.stepIndex = 3;
    }
  }

  if (tut.stepIndex === 3) {
    if (gameState.water?.restored) {
      tut.completed = true;
    }
  }
}

/**
 * Resolves the world coordinates for the pulsing arrow based on current step.
 * @param {object} gameState
 * @returns {{ x: number, y: number } | null}
 */
function getTutorialArrowTarget(gameState) {
  const tut = gameState?.tutorial;
  if (!tut || !tut.active || tut.completed) {
    return null;
  }

  const step = TUTORIAL_STEPS[tut.stepIndex];
  if (!step) {
    return null;
  }

  const blocker = (gameState.blockers ?? []).find((b) => b.id === step.targetId);
  if (blocker && !blocker.cleared) {
    return {
      x: blocker.x + blocker.w * 0.5,
      y: blocker.y - 28,
    };
  }

  return null;
}

/**
 * Draws the pulsing target arrow and guided step overlay on Level 1.
 * @param {CanvasRenderingContext2D} ctx - Canvas 2D rendering context.
 * @param {object} gameState - Central GameState object.
 */
export function renderTutorialOverlay(ctx, gameState) {
  const tut = gameState?.tutorial;
  if (
    !tut ||
    !tut.active ||
    tut.completed ||
    gameState.currentLevel !== 1 ||
    gameState.state !== gameState.STATES.PLAYING
  ) {
    return;
  }

  const step = TUTORIAL_STEPS[tut.stepIndex];
  if (!step) {
    return;
  }

  const elapsed = gameState.elapsedTime ?? 0;

  // 1. Pulsing downward arrow above current target
  const target = getTutorialArrowTarget(gameState);
  if (target) {
    const bob = Math.sin(elapsed * 5.2) * 5;
    const pulse = 1 + Math.sin(elapsed * 5.2) * 0.08;
    const ax = target.x;
    const ay = target.y + bob - (tut.stepIndex === 3 ? 12 : 0);

    ctx.save();
    ctx.translate(ax, ay);
    ctx.scale(pulse, pulse);

    ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
    ctx.shadowBlur = 6;
    ctx.fillStyle = '#ffd166';
    ctx.strokeStyle = '#182b29';
    ctx.lineWidth = 2;

    ctx.beginPath();
    ctx.moveTo(0, 12);
    ctx.lineTo(-10, -2);
    ctx.lineTo(-4, -2);
    ctx.lineTo(-4, -14);
    ctx.lineTo(4, -14);
    ctx.lineTo(4, -2);
    ctx.lineTo(10, -2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  // 2. Guided step banner below the top HUD
  const boxW = 540;
  const boxH = 50;
  const boxX = (gameState.width - boxW) * 0.5;
  const boxY = 64;

  ctx.save();
  ctx.fillStyle = 'rgba(12, 26, 25, 0.84)';
  ctx.strokeStyle = 'rgba(255, 209, 102, 0.55)';
  ctx.lineWidth = 1.5;

  ctx.beginPath();
  ctx.roundRect?.(boxX, boxY, boxW, boxH, 10);
  if (!ctx.roundRect) {
    ctx.rect(boxX, boxY, boxW, boxH);
  }
  ctx.fill();
  ctx.stroke();

  // Step indicator & active instruction
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 14px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#ffd166';
  ctx.fillText(
    `Step ${tut.stepIndex + 1}/4: ${step.label}`,
    gameState.width * 0.5,
    boxY + 17
  );

  // Progress breadcrumb dots
  const dotY = boxY + 37;
  const dotSpacing = 22;
  const startDotX = gameState.width * 0.5 - ((TUTORIAL_STEPS.length - 1) * dotSpacing) * 0.5;
  for (let i = 0; i < TUTORIAL_STEPS.length; i++) {
    const dx = startDotX + i * dotSpacing;
    ctx.beginPath();
    ctx.arc(dx, dotY, i === tut.stepIndex ? 4.5 : 3.5, 0, Math.PI * 2);
    if (i < tut.stepIndex) {
      ctx.fillStyle = '#7ef0a6';
    } else if (i === tut.stepIndex) {
      ctx.fillStyle = '#ffd166';
    } else {
      ctx.fillStyle = 'rgba(167, 224, 214, 0.35)';
    }
    ctx.fill();
  }

  ctx.restore();
}
