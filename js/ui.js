/**
 * ui.js
 * Canvas UI renderer for GameState views: MENU, TUTORIAL, PLAYING, PAUSED,
 * LEVEL_COMPLETE, WIN, LOSE, plus the toggleable debug FPS counter.
 */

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
 * Renders active UI layers based on GameState.state.
 * @param {CanvasRenderingContext2D} ctx - Canvas 2D rendering context.
 * @param {object} GameState - Central GameState object.
 */
export function renderUI(ctx, GameState) {
  const { STATES, state } = GameState;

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
        `Score: ${GameState.score}  •  Flow: ${GameState.springFlowStatus}`,
        '#7ef0a6'
      );
      break;
    case STATES.WIN:
      renderStateBanner(
        ctx,
        GameState,
        'SPRING RESTORED — YOU WIN',
        `Final Score: ${GameState.score}  •  Blockages Cleared: ${GameState.blockagesCleared}`,
        '#7ef0a6'
      );
      break;
    case STATES.LOSE:
      renderStateBanner(
        ctx,
        GameState,
        'SPRING DRIED — GAME OVER',
        `Level ${GameState.currentLevel}  •  Score: ${GameState.score}`,
        '#ff9b85'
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
  ctx.fillStyle = 'rgba(227, 241, 234, 0.8)';
  ctx.fillText(`State: ${GameState.state}  •  Level ${GameState.currentLevel}`, centerX, centerY + 50);

  ctx.restore();
}

/**
 * Draws a centered state banner for TUTORIAL, LEVEL_COMPLETE, WIN, and LOSE states.
 * @param {CanvasRenderingContext2D} ctx - Canvas 2D rendering context.
 * @param {object} GameState - Central GameState object.
 * @param {string} title - Primary state heading.
 * @param {string} subtitle - Supporting detail line.
 * @param {string} accentColor - Accent border and heading tint.
 */
function renderStateBanner(ctx, GameState, title, subtitle, accentColor) {
  const centerX = GameState.width / 2;
  const centerY = GameState.height * 0.45;
  const cardWidth = 480;
  const cardHeight = 128;

  ctx.save();

  ctx.fillStyle = 'rgba(11, 24, 23, 0.34)';
  ctx.fillRect(0, 0, GameState.width, GameState.height);

  traceRoundedRect(
    ctx,
    centerX - cardWidth / 2,
    centerY - cardHeight / 2,
    cardWidth,
    cardHeight,
    14
  );
  ctx.fillStyle = 'rgba(14, 29, 28, 0.88)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = accentColor;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.font = '700 28px Georgia, "Times New Roman", serif';
  ctx.fillStyle = accentColor;
  ctx.fillText(title, centerX, centerY - 16);

  ctx.font = '500 14px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#e3f1ea';
  ctx.fillText(subtitle, centerX, centerY + 20);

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
 * Draws the toggleable debug FPS counter and input diagnostics in the top-left corner.
 * @param {CanvasRenderingContext2D} ctx - Canvas 2D rendering context.
 * @param {object} GameState - Central GameState object.
 */
function renderFpsCounter(ctx, GameState) {
  const fps = Math.max(0, Math.round(GameState.fps));
  const ms = GameState.frameTimeMs > 0 ? GameState.frameTimeMs.toFixed(1) : '0.0';
  const fpsColor = fps >= 50 ? '#7ef0a6' : fps >= 30 ? '#ffd166' : '#ff7b7b';
  const mouse = GameState.input?.mouse;

  const x = 14;
  const y = 14;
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
    `State: ${GameState.state}  |  WASD/Arrows: Move  |  E/Space: Interact  |  R: Restart  |  P: Pause  |  F: FPS`,
    GameState.width - 16,
    GameState.height - 12
  );
  ctx.restore();
}
