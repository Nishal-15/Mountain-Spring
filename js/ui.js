/**
 * ui.js
 * Canvas UI renderer: gameplay HUD (score, level, timer, blockages cleared,
 * flow-progress bar), Level 1 guided tutorial overlay, state overlays
 * (MENU, TUTORIAL, PAUSED, LEVEL_COMPLETE, WIN, LOSE), and debug FPS counter.
 */

import { renderTutorialOverlay } from './tutorial.js';

/**
 * Draws a rounded rectangle path without relying on newer browser-only helpers.
 * @param {CanvasRenderingContext2D} ctx - Canvas 2D rendering context.
 * @param {number} x - Top-left X coordinate.
 * @param {number} y - Top-left Y coordinate.
 * @param {number} width - Rectangle width.
 * @param {number} height - Rectangle height.
 * @param {number} radius - Corner radius.
 */
function traceRoundedRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/**
 * Formats seconds as MM:SS for countdown display.
 * @param {number} seconds
 * @returns {string}
 */
function formatCountdown(seconds) {
  const clamped = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/**
 * Returns interactive button rectangles for the current GameState view.
 * @param {object} GameState - Central GameState object.
 * @returns {Array<{ id: string, label: string, x: number, y: number, w: number, h: number, primary?: boolean }>}
 */
export function getUIButtons(GameState) {
  const { STATES, state, width, height } = GameState;
  const buttons = [];

  if (state === STATES.MENU) {
    const btnY = height * 0.44 + 78;
    buttons.push(
      {
        id: 'startGame',
        label: 'Start Game',
        x: width * 0.5 - 164,
        y: btnY,
        w: 152,
        h: 40,
        primary: true,
      },
      {
        id: 'instructions',
        label: 'Instructions',
        x: width * 0.5 + 12,
        y: btnY,
        w: 152,
        h: 40,
        primary: false,
      }
    );
  } else if (state === STATES.TUTORIAL) {
    const btnY = height * 0.5 + 104;
    buttons.push(
      {
        id: 'menu',
        label: 'Back to Menu',
        x: width * 0.5 - 164,
        y: btnY,
        w: 152,
        h: 38,
        primary: false,
      },
      {
        id: 'startGame',
        label: 'Start Level 1 →',
        x: width * 0.5 + 12,
        y: btnY,
        w: 152,
        h: 38,
        primary: true,
      }
    );
  } else if (state === STATES.PLAYING || state === STATES.PAUSED) {
    buttons.push({
      id: 'restart',
      label: 'Restart',
      x: 856,
      y: 12,
      w: 88,
      h: 42,
      primary: false,
    });
  }

  if (state === STATES.LEVEL_COMPLETE) {
    const btnY = height * 0.5 + 104;
    buttons.push(
      {
        id: 'restart',
        label: 'Restart Level',
        x: width * 0.5 - 172,
        y: btnY,
        w: 156,
        h: 38,
        primary: false,
      },
      {
        id: 'nextLevel',
        label: 'Next Level →',
        x: width * 0.5 + 16,
        y: btnY,
        w: 156,
        h: 38,
        primary: true,
      }
    );
  } else if (state === STATES.WIN) {
    const btnY = height * 0.5 + 104;
    buttons.push(
      {
        id: 'restart',
        label: 'Replay Level',
        x: width * 0.5 - 172,
        y: btnY,
        w: 156,
        h: 38,
        primary: false,
      },
      {
        id: 'playAgain',
        label: 'Play From Lv.1',
        x: width * 0.5 + 16,
        y: btnY,
        w: 156,
        h: 38,
        primary: true,
      }
    );
  } else if (state === STATES.LOSE) {
    const btnY = height * 0.5 + 104;
    buttons.push(
      {
        id: 'menu',
        label: 'Main Menu',
        x: width * 0.5 - 172,
        y: btnY,
        w: 156,
        h: 38,
        primary: false,
      },
      {
        id: 'restart',
        label: 'Restart Level',
        x: width * 0.5 + 16,
        y: btnY,
        w: 156,
        h: 38,
        primary: true,
      }
    );
  }

  return buttons;
}

/**
 * Hit-tests mouse coordinates against active UI buttons.
 * @param {object} GameState - Central GameState object.
 * @param {number} mx - Scaled canvas X coordinate.
 * @param {number} my - Scaled canvas Y coordinate.
 * @returns {object|null} Matching button descriptor or null.
 */
export function hitTestUIButton(GameState, mx, my) {
  for (const btn of getUIButtons(GameState)) {
    if (mx >= btn.x && mx <= btn.x + btn.w && my >= btn.y && my <= btn.y + btn.h) {
      return btn;
    }
  }
  return null;
}

/**
 * Renders active UI layers based on GameState.state.
 * @param {CanvasRenderingContext2D} ctx - Canvas 2D rendering context.
 * @param {object} GameState - Central GameState object.
 */
export function renderUI(ctx, GameState) {
  const { STATES, state } = GameState;
  const t = Math.max(0, Math.min(1, GameState.uiAlpha ?? 1));
  const easeAlpha = 1 - (1 - t) * (1 - t);

  if (state !== STATES.MENU && state !== STATES.TUTORIAL) {
    renderHUD(ctx, GameState);
  }

  if (state === STATES.PLAYING) {
    renderTutorialOverlay(ctx, GameState);
  }

  ctx.save();
  if (state !== STATES.PLAYING) {
    ctx.globalAlpha = easeAlpha;
    ctx.translate(0, (1 - easeAlpha) * 10);
  }

  switch (state) {
    case STATES.MENU:
      renderMenuCard(ctx, GameState);
      break;
    case STATES.TUTORIAL:
      renderInstructionsScreen(ctx, GameState);
      break;
    case STATES.PAUSED:
      renderPauseOverlay(ctx, GameState);
      break;
    case STATES.LEVEL_COMPLETE:
      renderStateBanner(
        ctx,
        GameState,
        `LEVEL ${GameState.currentLevel} RESTORED!`,
        `Spring flowing cleanly  •  Blockages Cleared: ${GameState.blockagesCleared}`,
        '#7ef0a6',
        true
      );
      break;
    case STATES.WIN:
      renderStateBanner(
        ctx,
        GameState,
        'SPRING RESTORED — YOU WIN!',
        `All levels complete  •  Blockages Cleared: ${GameState.blockagesCleared}`,
        '#7ef0a6',
        true
      );
      break;
    case STATES.LOSE:
      renderStateBanner(
        ctx,
        GameState,
        'SPRING LOST — TRY AGAIN',
        GameState.loseReason || 'Time ran out before the spring was restored.',
        '#ff9b85',
        true
      );
      break;
    case STATES.PLAYING:
    default:
      break;
  }
  ctx.restore();

  if (GameState.showFps) {
    renderFpsCounter(ctx, GameState);
  }

  renderControlHint(ctx, GameState);
}

/**
 * Renders the top gameplay HUD: level, score, blockages cleared, flow bar, timer, and Restart button.
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} GameState
 */
function renderHUD(ctx, GameState) {
  const hudY = 12;
  const hudH = 42;
  const flowRatio = Math.max(0, Math.min(1, GameState.water?.progress ?? 0));
  const flowPct = Math.round(flowRatio * 100);
  const hasTimeLimit = (GameState.level?.timeLimit ?? 0) > 0;
  const totalBlockers =
    GameState.blockers?.length > 0
      ? GameState.blockers.length
      : GameState.totalBlockages;

  const drawPill = (x, w) => {
    traceRoundedRect(ctx, x, hudY, w, hudH, 10);
    ctx.fillStyle = 'rgba(12, 26, 25, 0.82)';
    ctx.fill();
    ctx.lineWidth = 1.25;
    ctx.strokeStyle = 'rgba(167, 224, 214, 0.35)';
    ctx.stroke();
  };

  ctx.save();

  // 1. Level pill
  drawPill(16, 112);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = '600 10px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#9fe2e8';
  ctx.fillText('LEVEL', 28, hudY + 13);
  ctx.font = '700 16px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#f2faf6';
  ctx.fillText(`Level ${GameState.currentLevel}`, 28, hudY + 29);

  // 2. Score pill
  drawPill(138, 114);
  ctx.font = '600 10px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#9fe2e8';
  ctx.fillText('SCORE', 150, hudY + 13);
  ctx.font = '700 16px Consolas, "Courier New", monospace';
  ctx.fillStyle = '#ffd166';
  ctx.fillText(String(GameState.score).padStart(4, '0'), 150, hudY + 29);

  // 3. Blockages-cleared counter pill
  drawPill(262, 124);
  ctx.font = '600 10px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#9fe2e8';
  ctx.fillText('CLEARED', 274, hudY + 13);
  ctx.font = '700 16px Consolas, "Courier New", monospace';
  ctx.fillStyle = '#7ef0a6';
  ctx.fillText(`${GameState.blockagesCleared}/${totalBlockers}`, 274, hudY + 29);

  // 4. Flow-progress bar pill
  const flowX = 396;
  const flowW = 264;
  drawPill(flowX, flowW);
  ctx.font = '600 10px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#9fe2e8';
  ctx.fillText('SPRING FLOW', flowX + 14, hudY + 13);

  ctx.textAlign = 'right';
  ctx.font = '700 11px Consolas, "Courier New", monospace';
  ctx.fillStyle =
    GameState.springFlowStatus === GameState.FLOW_STATUS.RESTORED
      ? '#7ef0a6'
      : '#d9f2ee';
  ctx.fillText(
    GameState.springFlowStatus === GameState.FLOW_STATUS.RESTORED
      ? 'RESTORED'
      : `${flowPct}%`,
    flowX + flowW - 14,
    hudY + 13
  );

  const barX = flowX + 14;
  const barY = hudY + 24;
  const barW = flowW - 28;
  const barH = 10;

  traceRoundedRect(ctx, barX, barY, barW, barH, 5);
  ctx.fillStyle = '#1f3638';
  ctx.fill();

  if (flowRatio > 0) {
    const fillW = Math.max(8, barW * flowRatio);
    traceRoundedRect(ctx, barX, barY, fillW, barH, 5);
    const barGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
    barGrad.addColorStop(0, '#36b5cf');
    barGrad.addColorStop(1, '#7ef0a6');
    ctx.fillStyle = barGrad;
    ctx.fill();
  }

  // 5. Timer pill (neutral in Level 1, countdown in Level 2)
  const timerX = 670;
  const timerW = 176;
  drawPill(timerX, timerW);
  ctx.textAlign = 'left';
  ctx.font = '600 10px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#9fe2e8';
  ctx.fillText(hasTimeLimit ? 'TIME LEFT' : 'TIMER', timerX + 14, hudY + 13);

  if (hasTimeLimit) {
    const remaining = Math.max(0, GameState.timer);
    ctx.font = '700 16px Consolas, "Courier New", monospace';
    ctx.fillStyle =
      remaining <= 10 ? '#ff7b7b' : remaining <= 20 ? '#ffd166' : '#f2faf6';
    ctx.fillText(formatCountdown(remaining), timerX + 14, hudY + 29);
  } else {
    ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#a8dcd2';
    ctx.fillText('Training (No Limit)', timerX + 14, hudY + 29);
  }

  // 6. Clickable Restart button in HUD during PLAYING / PAUSED
  if (
    GameState.state === GameState.STATES.PLAYING ||
    GameState.state === GameState.STATES.PAUSED
  ) {
    const restartBtn = getUIButtons(GameState).find((b) => b.id === 'restart');
    if (restartBtn) {
      drawCanvasButton(ctx, GameState, restartBtn);
    }
  }

  ctx.restore();
}

/**
 * Draws a clickable canvas button with hover highlight.
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} GameState
 * @param {object} btn
 */
function drawCanvasButton(ctx, GameState, btn) {
  const mouse = GameState.input?.mouse;
  const hovered =
    mouse &&
    mouse.x >= btn.x &&
    mouse.x <= btn.x + btn.w &&
    mouse.y >= btn.y &&
    mouse.y <= btn.y + btn.h;

  ctx.save();
  traceRoundedRect(ctx, btn.x, btn.y, btn.w, btn.h, 9);
  if (btn.primary) {
    ctx.fillStyle = hovered ? '#42cfa0' : '#2ea982';
    ctx.strokeStyle = '#b9f7de';
  } else {
    ctx.fillStyle = hovered ? 'rgba(34, 62, 60, 0.95)' : 'rgba(18, 36, 35, 0.9)';
    ctx.strokeStyle = hovered ? '#9fe2e8' : 'rgba(167, 224, 214, 0.45)';
  }
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = btn.primary ? '#0b221a' : '#eaf7f1';
  ctx.fillText(btn.label, btn.x + btn.w * 0.5, btn.y + btn.h * 0.5);
  ctx.restore();
}

/**
 * Draws the centered Mountain Spring menu card.
 * @param {CanvasRenderingContext2D} ctx - Canvas 2D rendering context.
 * @param {object} GameState - Central GameState object.
 */
function renderMenuCard(ctx, GameState) {
  const centerX = GameState.width / 2;
  const centerY = GameState.height * 0.44;
  const cardWidth = 460;
  const cardHeight = 208;
  const cardX = centerX - cardWidth / 2;
  const cardY = centerY - cardHeight / 2 + 16;

  ctx.save();

  traceRoundedRect(ctx, cardX, cardY, cardWidth, cardHeight, 16);
  ctx.fillStyle = 'rgba(15, 31, 30, 0.78)';
  ctx.fill();

  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(167, 224, 214, 0.45)';
  ctx.stroke();

  const ruleWidth = 220;
  ctx.beginPath();
  ctx.moveTo(centerX - ruleWidth / 2, centerY + 4);
  ctx.lineTo(centerX + ruleWidth / 2, centerY + 4);
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(116, 214, 222, 0.65)';
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 2;

  ctx.font = '700 42px Georgia, "Times New Roman", serif';
  ctx.fillStyle = '#f2faf6';
  ctx.fillText('MOUNTAIN SPRING', centerX, centerY - 26);

  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  ctx.font = '600 15px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#9fe2e8';
  ctx.fillText('G0491  •  2D NATURE PUZZLE', centerX, centerY + 24);

  ctx.font = '500 12px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(227, 241, 234, 0.8)';
  ctx.fillText('Restore the mountain spring from source to pool', centerX, centerY + 48);

  for (const btn of getUIButtons(GameState)) {
    drawCanvasButton(ctx, GameState, btn);
  }

  ctx.restore();
}

/**
 * Draws the Instructions screen (TUTORIAL state) with controls and obstacle guide.
 * @param {CanvasRenderingContext2D} ctx - Canvas 2D rendering context.
 * @param {object} GameState - Central GameState object.
 */
function renderInstructionsScreen(ctx, GameState) {
  const centerX = GameState.width / 2;
  const centerY = GameState.height * 0.5;
  const cardWidth = 560;
  const cardHeight = 304;
  const cardTop = centerY - cardHeight / 2;

  ctx.save();

  ctx.fillStyle = 'rgba(11, 24, 23, 0.45)';
  ctx.fillRect(0, 0, GameState.width, GameState.height);

  traceRoundedRect(
    ctx,
    centerX - cardWidth / 2,
    cardTop,
    cardWidth,
    cardHeight,
    16
  );
  ctx.fillStyle = 'rgba(14, 29, 28, 0.92)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#9fe2e8';
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 26px Georgia, "Times New Roman", serif';
  ctx.fillStyle = '#9fe2e8';
  ctx.fillText('HOW TO PLAY', centerX, cardTop + 34);

  const lines = [
    { heading: 'Objective', body: 'Clear blocked channels so water flows from the source to the pool.' },
    { heading: 'Controls', body: 'WASD / Arrows: Move  •  E / Space: Clear  •  R: Restart  •  P: Pause' },
    { heading: 'Obstacles', body: 'Rock (Push)  •  Log (Lift)  •  Mud (Dig)  •  Ice (Chip 3 hits)' },
    { heading: 'Level 2', body: 'Watch for warning telegraphs — moving blockers can re-clog open paths!' },
  ];

  const leftX = centerX - 240;
  let lineY = cardTop + 82;
  ctx.textAlign = 'left';

  for (const item of lines) {
    ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#ffd166';
    ctx.fillText(item.heading, leftX, lineY);

    ctx.font = '500 13px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#e3f1ea';
    ctx.fillText(item.body, leftX, lineY + 18);
    lineY += 44;
  }

  for (const btn of getUIButtons(GameState)) {
    drawCanvasButton(ctx, GameState, btn);
  }

  ctx.restore();
}

/**
 * Draws a centered state banner for TUTORIAL, LEVEL_COMPLETE, WIN, and LOSE states,
 * with an optional detailed score breakdown panel.
 * @param {CanvasRenderingContext2D} ctx - Canvas 2D rendering context.
 * @param {object} GameState - Central GameState object.
 * @param {string} title - Primary state heading.
 * @param {string} subtitle - Supporting detail line.
 * @param {string} accentColor - Accent border and heading tint.
 * @param {boolean} [showBreakdown=false] - Whether to draw final score breakdown rows.
 */
function renderStateBanner(
  ctx,
  GameState,
  title,
  subtitle,
  accentColor,
  showBreakdown = false
) {
  const centerX = GameState.width / 2;
  const centerY = GameState.height * (showBreakdown ? 0.5 : 0.48);
  const cardWidth = 480;
  const cardHeight = showBreakdown ? 304 : 128;
  const cardTop = centerY - cardHeight / 2;

  ctx.save();

  ctx.fillStyle = 'rgba(11, 24, 23, 0.42)';
  ctx.fillRect(0, 0, GameState.width, GameState.height);

  traceRoundedRect(
    ctx,
    centerX - cardWidth / 2,
    cardTop,
    cardWidth,
    cardHeight,
    14
  );
  ctx.fillStyle = 'rgba(14, 29, 28, 0.9)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = accentColor;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.font = '700 28px Georgia, "Times New Roman", serif';
  ctx.fillStyle = accentColor;
  ctx.fillText(title, centerX, cardTop + 36);

  ctx.font = '500 14px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#e3f1ea';
  ctx.fillText(subtitle, centerX, cardTop + 68);

  if (showBreakdown) {
    const bd = GameState.scoreBreakdown ?? {
      clearedPoints: 0,
      efficiencyBonus: 0,
      fastBonus: 0,
      reclogPenalty: 0,
    };

    const rows = [
      { label: 'Blockers Cleared', value: `+${bd.clearedPoints}`, color: '#7ef0a6' },
      { label: 'Efficient Order Bonus', value: `+${bd.efficiencyBonus}`, color: '#ffd166' },
      { label: 'Fast Restoration Bonus', value: `+${bd.fastBonus}`, color: '#ffd166' },
      {
        label: 'Re-clog Penalty',
        value: bd.reclogPenalty > 0 ? `-${bd.reclogPenalty}` : '0',
        color: bd.reclogPenalty > 0 ? '#ff7b7b' : '#9fb8b0',
      },
    ];

    const leftX = centerX - 180;
    const rightX = centerX + 180;
    let rowY = cardTop + 104;

    ctx.font = '500 13px "Segoe UI", system-ui, sans-serif';
    for (const row of rows) {
      ctx.textAlign = 'left';
      ctx.fillStyle = '#cde6df';
      ctx.fillText(row.label, leftX, rowY);

      ctx.textAlign = 'right';
      ctx.font = '700 13px Consolas, "Courier New", monospace';
      ctx.fillStyle = row.color;
      ctx.fillText(row.value, rightX, rowY);
      ctx.font = '500 13px "Segoe UI", system-ui, sans-serif';
      rowY += 24;
    }

    ctx.strokeStyle = 'rgba(167, 224, 214, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(leftX, rowY - 4);
    ctx.lineTo(rightX, rowY - 4);
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#f2faf6';
    ctx.fillText('TOTAL SCORE', leftX, rowY + 14);

    ctx.textAlign = 'right';
    ctx.font = '700 17px Consolas, "Courier New", monospace';
    ctx.fillStyle = '#ffd166';
    ctx.fillText(String(GameState.score), rightX, rowY + 14);

    for (const btn of getUIButtons(GameState)) {
      drawCanvasButton(ctx, GameState, btn);
    }
  }

  ctx.restore();
}

/**
 * Draws a translucent pause dim and badge when GameState.state === PAUSED.
 * @param {CanvasRenderingContext2D} ctx - Canvas 2D rendering context.
 * @param {object} GameState - Central GameState object.
 */
function renderPauseOverlay(ctx, GameState) {
  const { width, height } = GameState;
  const centerX = width / 2;
  const centerY = height * 0.5;
  const boxW = 240;
  const boxH = 74;

  ctx.save();

  ctx.fillStyle = 'rgba(11, 24, 23, 0.4)';
  ctx.fillRect(0, 0, width, height);

  traceRoundedRect(ctx, centerX - boxW / 2, centerY - boxH / 2, boxW, boxH, 12);
  ctx.fillStyle = 'rgba(14, 29, 28, 0.9)';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(159, 226, 232, 0.6)';
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 22px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#f2faf6';
  ctx.fillText('PAUSED', centerX, centerY - 12);

  ctx.font = '500 12px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#a8dcd2';
  ctx.fillText('Press P to resume', centerX, centerY + 14);

  ctx.restore();
}

/**
 * Draws the toggleable debug FPS counter and input diagnostics.
 * Shifts neatly below the HUD bar when active gameplay HUD is displayed.
 * @param {CanvasRenderingContext2D} ctx - Canvas 2D rendering context.
 * @param {object} GameState - Central GameState object.
 */
function renderFpsCounter(ctx, GameState) {
  const fps = Math.max(0, Math.round(GameState.fps));
  const ms = GameState.frameTimeMs > 0 ? GameState.frameTimeMs.toFixed(1) : '0.0';
  const fpsColor = fps >= 50 ? '#7ef0a6' : fps >= 30 ? '#ffd166' : '#ff7b7b';
  const mouse = GameState.input?.mouse;

  const x = 16;
  const y = GameState.state === GameState.STATES.MENU ? 14 : 62;
  const w = mouse ? (GameState.paused ? 314 : 254) : (GameState.paused ? 196 : 138);
  const h = 34;

  ctx.save();

  traceRoundedRect(ctx, x, y, w, h, 8);
  ctx.fillStyle = 'rgba(10, 20, 20, 0.78)';
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(167, 224, 214, 0.35)';
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = '700 13px Consolas, "Courier New", monospace';
  ctx.fillStyle = fpsColor;
  ctx.fillText(`FPS ${fps}`, x + 10, y + h / 2);

  ctx.font = '500 12px Consolas, "Courier New", monospace';
  ctx.fillStyle = '#cde6df';
  ctx.fillText(`${ms}ms`, x + 74, y + h / 2);

  let nextX = x + 132;
  if (mouse) {
    ctx.fillStyle = mouse.leftDown ? '#7ef0a6' : '#9fe2e8';
    ctx.fillText(`(${mouse.x},${mouse.y})`, nextX, y + h / 2);
    nextX += 116;
  }

  if (GameState.paused) {
    ctx.fillStyle = '#ffd166';
    ctx.fillText('PAUSED', nextX, y + h / 2);
  } else if (GameState.timeScale < 1) {
    ctx.fillStyle = '#9fe2e8';
    ctx.fillText(`SLOW ${GameState.timeScale}x`, nextX, y + h / 2);
  }

  ctx.restore();
}

/**
 * Draws a subtle bottom-right key hint for core controls and debug toggles.
 * @param {CanvasRenderingContext2D} ctx - Canvas 2D rendering context.
 * @param {object} GameState - Central GameState object.
 */
function renderControlHint(ctx, GameState) {
  const muteTag = GameState.muted ? 'M: Unmute [MUTED]' : 'M: Mute';
  ctx.save();
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  ctx.font = '500 12px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(232, 245, 239, 0.72)';
  ctx.fillText(
    `State: ${GameState.state}  |  WASD/Arrows: Move  |  E/Space: Interact  |  R: Restart  |  P: Pause  |  ${muteTag}  |  F: FPS  |  H: Hitboxes`,
    GameState.width - 16,
    GameState.height - 12
  );
  ctx.restore();
}
