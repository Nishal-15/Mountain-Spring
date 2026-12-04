/**
 * ui.js
 * Canvas HUD, placeholder title, restart control, and win/lose state overlays.
 * In Phase 1, renders the placeholder title directly on the canvas.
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
 * Draws the centered placeholder title card on the 960x540 canvas.
 * @param {CanvasRenderingContext2D} ctx - Canvas 2D rendering context.
 * @param {object} gameState - Central game state object.
 */
export function renderUI(ctx, gameState) {
  if (gameState.phase !== 'title') {
    return;
  }

  const centerX = gameState.width / 2;
  const centerY = gameState.height * 0.44;
  const cardWidth = 460;
  const cardHeight = 148;
  const cardX = centerX - cardWidth / 2;
  const cardY = centerY - cardHeight / 2;

  ctx.save();

  // Soft translucent slate backdrop so the title stands out over alpine peaks
  traceRoundedRect(ctx, cardX, cardY, cardWidth, cardHeight, 16);
  ctx.fillStyle = 'rgba(15, 31, 30, 0.72)';
  ctx.fill();

  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(167, 224, 214, 0.45)';
  ctx.stroke();

  // Accent wave rule beneath the main title
  const ruleWidth = 220;
  ctx.beginPath();
  ctx.moveTo(centerX - ruleWidth / 2, centerY + 6);
  ctx.lineTo(centerX + ruleWidth / 2, centerY + 6);
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(116, 214, 222, 0.65)';
  ctx.stroke();

  // Primary placeholder title
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 2;

  ctx.font = '700 42px Georgia, "Times New Roman", serif';
  ctx.fillStyle = '#f2faf6';
  ctx.fillText('MOUNTAIN SPRING', centerX, centerY - 22);

  // Subtitle and placeholder phase indicator
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  ctx.font = '600 15px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#9fe2e8';
  ctx.fillText('G0491  •  2D NATURE PUZZLE', centerX, centerY + 26);

  ctx.font = '500 13px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(227, 241, 234, 0.78)';
  ctx.fillText('Placeholder Title — Alpine Canvas Initialized', centerX, centerY + 50);

  ctx.restore();
}
