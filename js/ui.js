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
 * Renders active UI layers based on GameState.state.
 * @param {CanvasRenderingContext2D} ctx - Canvas 2D rendering context.
 * @param {object} GameState - Central GameState object.
 */
export function renderUI(ctx, GameState) {
  const { STATES, state } = GameState;

  if (state !== STATES.MENU) {
    renderHUD(ctx, GameState);
  }

  if (state === STATES.PLAYING) {
    renderTutorialOverlay(ctx, GameState);
  }

  switch (state) {
    case STATES.MENU:
      renderMenuCard(ctx, GameState);
      break;
    case STATES.TUTORIAL:
      renderStateBanner(
        ctx,
        GameState,
        'TUTORIAL',
        'Clear blocked mountain channels so water reaches the pool.',
        '#9fe2e8'
      );
      break;
    case STATES.PAUSED:
      renderPauseOverlay(ctx, GameState);
      break;
    case STATES.LEVEL_COMPLETE:
      renderStateBanner(
        ctx,
        GameState,
        `LEVEL ${GameState.currentLevel} COMPLETE`,
        `Spring Restored!  •  Press ENTER or Click for Level ${GameState.currentLevel + 1}`,
        '#7ef0a6',
        true
      );
      break;
    case STATES.WIN:
      renderStateBanner(
        ctx,
        GameState,
        'SPRING RESTORED — YOU WIN',
        `Blockages Cleared: ${GameState.blockagesCleared}  •  Spring Restored!`,
        '#7ef0a6',
        true
      );
      break;
    case STATES.LOSE:
      renderStateBanner(
        ctx,
        GameState,
        'SPRING DRIED — GAME OVER',
        `Level ${GameState.currentLevel}  •  Press R to Restart`,
        '#ff9b85',
        true
      );
      break;
    case STATES.PLAYING:
    default:
      break;
  }

  if (GameState.showFps) {
    renderFpsCounter(ctx, GameState);
  }

  renderControlHint(ctx, GameState);
}

/**
 * Renders the top gameplay HUD: level, score, blockages cleared, flow bar, and timer.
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
  drawPill(16, 126);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = '600 10px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#9fe2e8';
  ctx.fillText('LEVEL', 28, hudY + 13);
  ctx.font = '700 16px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#f2faf6';
  ctx.fillText(`Level ${GameState.currentLevel}`, 28, hudY + 29);

  // 2. Score pill
  drawPill(154, 130);
  ctx.font = '600 10px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#9fe2e8';
  ctx.fillText('SCORE', 166, hudY + 13);
  ctx.font = '700 16px Consolas, "Courier New", monospace';
  ctx.fillStyle = '#ffd166';
  ctx.fillText(String(GameState.score).padStart(4, '0'), 166, hudY + 29);

  // 3. Blockages-cleared counter pill
  drawPill(296, 152);
  ctx.font = '600 10px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#9fe2e8';
  ctx.fillText('CLEARED', 308, hudY + 13);
  ctx.font = '700 16px Consolas, "Courier New", monospace';
  ctx.fillStyle = '#7ef0a6';
  ctx.fillText(`${GameState.blockagesCleared}/${totalBlockers}`, 308, hudY + 29);

  // 4. Flow-progress bar pill
  const flowX = 460;
  const flowW = 290;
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
  const timerX = 762;
  const timerW = 182;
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
    ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#a8dcd2';
    ctx.fillText('Training (No Limit)', timerX + 14, hudY + 29);
  }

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
  const cardHeight = 148;
  const cardX = centerX - cardWidth / 2;
  const cardY = centerY - cardHeight / 2;

  ctx.save();

  traceRoundedRect(ctx, cardX, cardY, cardWidth, cardHeight, 16);
  ctx.fillStyle = 'rgba(15, 31, 30, 0.72)';
  ctx.fill();

  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(167, 224, 214, 0.45)';
  ctx.stroke();

  const ruleWidth = 220;
  ctx.beginPath();
  ctx.moveTo(centerX - ruleWidth / 2, centerY + 6);
  ctx.lineTo(centerX + ruleWidth / 2, centerY + 6);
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
  ctx.fillText('MOUNTAIN SPRING', centerX, centerY - 22);

  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  ctx.font = '600 15px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#9fe2e8';
  ctx.fillText('G0491  •  2D NATURE PUZZLE', centerX, centerY + 26);

  ctx.font = '500 13px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(227, 241, 234, 0.85)';
  ctx.fillText('Press ENTER, SPACE, or Click to Play', centerX, centerY + 50);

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
  const cardHeight = showBreakdown ? 248 : 128;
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
  }

  ctx.restore();
}

/**
 * Draws a subtle bottom-right key hint for core controls and debug toggles.
 * @param {CanvasRenderingContext2D} ctx - Canvas 2D rendering context.
 * @param {object} GameState - Central GameState object.
 */
function renderControlHint(ctx, GameState) {
  ctx.save();
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  ctx.font = '500 12px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(232, 245, 239, 0.72)';
  ctx.fillText(
    `State: ${GameState.state}  |  WASD/Arrows: Move  |  E/Space: Interact  |  R: Restart  |  P: Pause  |  F: FPS  |  H: Hitboxes`,
    GameState.width - 16,
    GameState.height - 12
  );
  ctx.restore();
}
