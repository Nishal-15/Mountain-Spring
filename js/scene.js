/**
 * scene.js
 * Procedural mountain environment renderer for Mountain Spring (G0491):
 * layered mountain silhouettes, cliff rock walls, grass and snow patches,
 * a carved dry stream bed, and ambient drifting clouds + swaying plants.
 */

/**
 * Draws the complete layered alpine scene on the 960x540 canvas.
 * @param {CanvasRenderingContext2D} ctx - Canvas 2D rendering context.
 * @param {object} state - Central GameState object (uses width, height, elapsedTime).
 */
export function drawMountainScene(ctx, state) {
  const { width, height, elapsedTime } = state;
  const bloomProgress = state?.water?.restorationProgress ?? 0;

  // Subtle horizontal parallax offset driven by player position (world floor stays at 0)
  const playerCenterX = state?.player ? state.player.x + state.player.w * 0.5 : width * 0.5;
  const normX = (playerCenterX - width * 0.5) / (width * 0.5);

  drawSkyAndSun(ctx, width, height, normX);
  drawDriftingClouds(ctx, width, elapsedTime, normX);
  drawFarMountainSilhouettes(ctx, width, normX * -6);
  drawSnowCappedPeaks(ctx, normX * -12);
  drawValleyMist(ctx, width, elapsedTime);
  drawMidgroundSilhouettes(ctx, width, height, normX * -18);
  drawPineTreeline(ctx, width, normX * -18);
  drawForegroundMeadow(ctx, width, height);
  drawRockWalls(ctx, width);
  drawGrassAndSnowPatches(ctx);
  drawDryStreamBed(ctx);
  drawSwayingPlants(ctx, elapsedTime);
  if (bloomProgress > 0) {
    drawRestorationBlooms(ctx, elapsedTime, bloomProgress);
  }
  drawDaylightGradient(ctx, width, height);
}

/**
 * Draws a soft radial edge vignette framing the alpine scene.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} width
 * @param {number} height
 */
export function drawSceneVignette(ctx, width, height) {
  const vig = ctx.createRadialGradient(
    width * 0.5,
    height * 0.5,
    width * 0.3,
    width * 0.5,
    height * 0.5,
    width * 0.68
  );
  vig.addColorStop(0, 'rgba(9, 20, 19, 0)');
  vig.addColorStop(1, 'rgba(9, 20, 19, 0.34)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);
}

/**
 * Applies a warm sunlit daylight gradient from the upper-left alpine sun.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} width
 * @param {number} height
 */
function drawDaylightGradient(ctx, width, height) {
  const lightGrad = ctx.createLinearGradient(0, 0, width * 0.85, height);
  lightGrad.addColorStop(0, 'rgba(255, 246, 205, 0.13)');
  lightGrad.addColorStop(0.5, 'rgba(255, 248, 224, 0)');
  lightGrad.addColorStop(1, 'rgba(16, 40, 44, 0.14)');
  ctx.fillStyle = lightGrad;
  ctx.fillRect(0, 0, width, height);
}

/**
 * Renders the morning alpine sky gradient and warm sun halo.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} width
 * @param {number} height
 */
function drawSkyAndSun(ctx, width, height, parallaxNorm = 0) {
  const skyGrad = ctx.createLinearGradient(0, 0, 0, height * 0.68);
  skyGrad.addColorStop(0, '#325a7e');
  skyGrad.addColorStop(0.48, '#6ca3c1');
  skyGrad.addColorStop(1, '#d9ece7');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, height);

  const sunX = 185 - parallaxNorm * 4;
  const sunGrad = ctx.createRadialGradient(sunX, 114, 12, sunX, 114, 185);
  sunGrad.addColorStop(0, 'rgba(255, 250, 226, 0.94)');
  sunGrad.addColorStop(0.28, 'rgba(255, 242, 204, 0.36)');
  sunGrad.addColorStop(1, 'rgba(255, 242, 204, 0)');
  ctx.fillStyle = sunGrad;
  ctx.fillRect(0, 0, width, height * 0.68);
}

/**
 * Draws soft layered clouds drifting slowly across the sky.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} width
 * @param {number} elapsedTime
 * @param {number} [parallaxNorm=0]
 */
function drawDriftingClouds(ctx, width, elapsedTime, parallaxNorm = 0) {
  const clouds = [
    { baseX: 90, y: 80, scale: 1.0, speed: 5.5, alpha: 0.62 },
    { baseX: 340, y: 52, scale: 0.85, speed: 3.8, alpha: 0.45 },
    { baseX: 520, y: 68, scale: 1.25, speed: 4.8, alpha: 0.56 },
    { baseX: 790, y: 96, scale: 0.92, speed: 6.8, alpha: 0.54 },
  ];

  ctx.save();
  for (const cloud of clouds) {
    const wrapWidth = width + 240;
    const x = ((cloud.baseX + elapsedTime * cloud.speed) % wrapWidth) - 120 - parallaxNorm * 8;
    const y = cloud.y;
    const s = cloud.scale;

    ctx.fillStyle = `rgba(247, 252, 250, ${cloud.alpha})`;
    ctx.beginPath();
    ctx.arc(x, y, 20 * s, 0, Math.PI * 2);
    ctx.arc(x + 24 * s, y - 8 * s, 26 * s, 0, Math.PI * 2);
    ctx.arc(x + 54 * s, y - 2 * s, 21 * s, 0, Math.PI * 2);
    ctx.arc(x + 76 * s, y + 4 * s, 15 * s, 0, Math.PI * 2);
    ctx.arc(x - 20 * s, y + 5 * s, 14 * s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Draws faint distant mountain silhouettes behind the primary alpine peaks.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} width
 */
function drawFarMountainSilhouettes(ctx, width, offsetX = 0) {
  ctx.save();
  ctx.translate(offsetX, 0);
  ctx.fillStyle = '#85a5b9';
  ctx.beginPath();
  ctx.moveTo(-24, 265);
  ctx.lineTo(75, 185);
  ctx.lineTo(185, 224);
  ctx.lineTo(295, 132);
  ctx.lineTo(425, 210);
  ctx.lineTo(545, 142);
  ctx.lineTo(665, 205);
  ctx.lineTo(790, 148);
  ctx.lineTo(905, 198);
  ctx.lineTo(width + 24, 174);
  ctx.lineTo(width + 24, 325);
  ctx.lineTo(-24, 325);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/**
 * Draws faceted alpine mountain peaks with sunlit and shaded snow caps.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} [offsetX=0]
 */
function drawSnowCappedPeaks(ctx, offsetX = 0) {
  ctx.save();
  ctx.translate(offsetX, 0);
  const peaks = [
    { leftX: -40, peakX: 135, peakY: 136, rightX: 330, baseY: 325, snowY: 194 },
    { leftX: 195, peakX: 390, peakY: 96, rightX: 600, baseY: 325, snowY: 174 },
    { leftX: 470, peakX: 675, peakY: 118, rightX: 875, baseY: 325, snowY: 185 },
    { leftX: 740, peakX: 900, peakY: 146, rightX: 1020, baseY: 325, snowY: 204 },
  ];

  for (const p of peaks) {
    // Sunlit left slope
    ctx.fillStyle = '#6c8ba2';
    ctx.beginPath();
    ctx.moveTo(p.leftX, p.baseY);
    ctx.lineTo(p.peakX, p.peakY);
    ctx.lineTo(p.peakX + 18, p.baseY);
    ctx.closePath();
    ctx.fill();

    // Shaded right slope
    ctx.fillStyle = '#506d84';
    ctx.beginPath();
    ctx.moveTo(p.peakX, p.peakY);
    ctx.lineTo(p.rightX, p.baseY);
    ctx.lineTo(p.peakX + 18, p.baseY);
    ctx.closePath();
    ctx.fill();

    // Snow cap left face
    const snowLeftT = (p.snowY - p.peakY) / (p.baseY - p.peakY);
    const snowLeftX = p.peakX + (p.leftX - p.peakX) * snowLeftT;
    const snowMidX = p.peakX + 18 * snowLeftT;

    ctx.fillStyle = '#f2f8fb';
    ctx.beginPath();
    ctx.moveTo(p.peakX, p.peakY);
    ctx.lineTo(snowLeftX, p.snowY);
    ctx.lineTo((snowLeftX + snowMidX) * 0.52, p.snowY - 12);
    ctx.lineTo(snowMidX, p.snowY + 4);
    ctx.closePath();
    ctx.fill();

    // Snow cap shaded right face
    const snowRightX = p.peakX + (p.rightX - p.peakX) * snowLeftT;
    ctx.fillStyle = '#c8deea';
    ctx.beginPath();
    ctx.moveTo(p.peakX, p.peakY);
    ctx.lineTo(snowMidX, p.snowY + 4);
    ctx.lineTo((snowMidX + snowRightX) * 0.5, p.snowY - 8);
    ctx.lineTo(snowRightX, p.snowY + 2);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Draws atmospheric valley mist drifting slowly between peak layers.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} width
 * @param {number} elapsedTime
 */
function drawValleyMist(ctx, width, elapsedTime) {
  const mistGrad = ctx.createLinearGradient(0, 208, 0, 318);
  mistGrad.addColorStop(0, 'rgba(222, 240, 236, 0)');
  mistGrad.addColorStop(0.55, 'rgba(222, 240, 236, 0.46)');
  mistGrad.addColorStop(1, 'rgba(222, 240, 236, 0)');
  ctx.fillStyle = mistGrad;
  ctx.fillRect(0, 208, width, 110);

  // Subtle drifting mist ribbons
  ctx.save();
  ctx.fillStyle = 'rgba(235, 247, 245, 0.24)';
  for (let i = 0; i < 3; i++) {
    const base = i * 360 + 80;
    const x = ((base + elapsedTime * (4 + i * 1.2)) % (width + 260)) - 130;
    const y = 248 + i * 16;
    ctx.beginPath();
    ctx.ellipse(x, y, 95, 11, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Draws closer layered mountain silhouettes and forested foothills.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} width
 * @param {number} height
 */
function drawMidgroundSilhouettes(ctx, width, height, offsetX = 0) {
  ctx.save();
  ctx.translate(offsetX, 0);
  // Slate mountain silhouette ridge
  ctx.fillStyle = '#40636a';
  ctx.beginPath();
  ctx.moveTo(-28, 296);
  ctx.lineTo(145, 250);
  ctx.lineTo(290, 286);
  ctx.lineTo(475, 242);
  ctx.lineTo(665, 288);
  ctx.lineTo(835, 248);
  ctx.lineTo(width + 28, 282);
  ctx.lineTo(width + 28, height);
  ctx.lineTo(-28, height);
  ctx.closePath();
  ctx.fill();

  // Evergreen foothill slope
  ctx.fillStyle = '#2b5242';
  ctx.beginPath();
  ctx.moveTo(-28, 336);
  ctx.quadraticCurveTo(135, 298, 290, 332);
  ctx.quadraticCurveTo(475, 370, 650, 322);
  ctx.quadraticCurveTo(815, 280, width + 28, 328);
  ctx.lineTo(width + 28, height);
  ctx.lineTo(-28, height);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/**
 * Draws stylized pine silhouettes along the mid-ground treeline.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} width
 */
function drawPineTreeline(ctx, width, offsetX = 0) {
  ctx.save();
  ctx.translate(offsetX, 0);
  const trees = [
    { x: 34, y: 326, h: 42 },
    { x: 66, y: 320, h: 52 },
    { x: 102, y: 316, h: 46 },
    { x: 146, y: 318, h: 38 },
    { x: 196, y: 325, h: 34 },
    { x: 688, y: 320, h: 42 },
    { x: 726, y: 312, h: 54 },
    { x: 766, y: 306, h: 48 },
    { x: 814, y: 308, h: 56 },
    { x: 860, y: 314, h: 44 },
    { x: 912, y: 322, h: 50 },
  ];

  ctx.fillStyle = '#1f3f33';
  for (const tree of trees) {
    if (tree.x > width + 20) {
      continue;
    }
    const halfW = tree.h * 0.34;
    ctx.beginPath();
    ctx.moveTo(tree.x, tree.y - tree.h);
    ctx.lineTo(tree.x + halfW, tree.y);
    ctx.lineTo(tree.x - halfW, tree.y);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Draws the foreground alpine meadow floor.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} width
 * @param {number} height
 */
function drawForegroundMeadow(ctx, width, height) {
  const groundGrad = ctx.createLinearGradient(0, 340, 0, height);
  groundGrad.addColorStop(0, '#3e6e47');
  groundGrad.addColorStop(0.58, '#33593c');
  groundGrad.addColorStop(1, '#253d31');

  ctx.fillStyle = groundGrad;
  ctx.beginPath();
  ctx.moveTo(0, 362);
  ctx.quadraticCurveTo(240, 340, 480, 362);
  ctx.quadraticCurveTo(730, 382, width, 350);
  ctx.lineTo(width, height);
  ctx.lineTo(0, height);
  ctx.closePath();
  ctx.fill();
}

/**
 * Draws rugged granite rock walls framing the left spring cliff and right canyon rim.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} width
 */
function drawRockWalls(ctx, width) {
  // Left cliff rock wall behind and flanking the mountain spring source
  ctx.fillStyle = '#485458';
  ctx.beginPath();
  ctx.moveTo(0, 268);
  ctx.lineTo(68, 276);
  ctx.lineTo(126, 312);
  ctx.lineTo(156, 360);
  ctx.lineTo(122, 396);
  ctx.lineTo(54, 428);
  ctx.lineTo(0, 444);
  ctx.closePath();
  ctx.fill();

  // Sunlit left rock wall facets
  ctx.fillStyle = '#69777c';
  ctx.beginPath();
  ctx.moveTo(0, 268);
  ctx.lineTo(68, 276);
  ctx.lineTo(94, 318);
  ctx.lineTo(44, 354);
  ctx.lineTo(0, 344);
  ctx.closePath();
  ctx.fill();

  // Lower left rock shelf shadow
  ctx.fillStyle = '#384347';
  ctx.beginPath();
  ctx.moveTo(0, 372);
  ctx.lineTo(74, 358);
  ctx.lineTo(122, 396);
  ctx.lineTo(54, 428);
  ctx.lineTo(0, 444);
  ctx.closePath();
  ctx.fill();

  // Right canyon rock wall flanking the east valley
  ctx.fillStyle = '#4a565a';
  ctx.beginPath();
  ctx.moveTo(width, 278);
  ctx.lineTo(width - 84, 290);
  ctx.lineTo(width - 122, 336);
  ctx.lineTo(width - 96, 388);
  ctx.lineTo(width - 34, 424);
  ctx.lineTo(width, 434);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#637176';
  ctx.beginPath();
  ctx.moveTo(width, 278);
  ctx.lineTo(width - 84, 290);
  ctx.lineTo(width - 102, 332);
  ctx.lineTo(width - 36, 350);
  ctx.lineTo(width, 338);
  ctx.closePath();
  ctx.fill();

  // Crisp strata lines on rock walls
  ctx.strokeStyle = 'rgba(29, 36, 39, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(8, 312);
  ctx.lineTo(76, 326);
  ctx.moveTo(14, 388);
  ctx.lineTo(84, 376);
  ctx.moveTo(width - 78, 322);
  ctx.lineTo(width - 12, 312);
  ctx.moveTo(width - 82, 374);
  ctx.lineTo(width - 18, 366);
  ctx.stroke();
}

/**
 * Draws lush grass patches across the meadow and cool snow patches on high ledges.
 * @param {CanvasRenderingContext2D} ctx
 */
function drawGrassAndSnowPatches(ctx) {
  // Lush grass patches adding texture to the valley floor
  const grassPatches = [
    { x: 242, y: 376, rx: 56, ry: 16, rot: -0.05, color: '#4c824e' },
    { x: 465, y: 374, rx: 74, ry: 18, rot: 0.03, color: '#457948' },
    { x: 642, y: 368, rx: 52, ry: 15, rot: -0.04, color: '#4e8650' },
    { x: 210, y: 472, rx: 68, ry: 20, rot: 0.06, color: '#396841' },
    { x: 445, y: 488, rx: 88, ry: 22, rot: -0.02, color: '#3d6e45' },
    { x: 648, y: 482, rx: 62, ry: 18, rot: 0.04, color: '#396841' },
    { x: 82, y: 492, rx: 54, ry: 17, rot: -0.05, color: '#447647' },
  ];

  for (const gp of grassPatches) {
    ctx.fillStyle = gp.color;
    ctx.beginPath();
    ctx.ellipse(gp.x, gp.y, gp.rx, gp.ry, gp.rot, 0, Math.PI * 2);
    ctx.fill();
  }

  // Residual alpine snow patches tucked onto upper rock ledges and shaded hollows
  const snowPatches = [
    { x: 34, y: 274, rx: 32, ry: 9, rot: 0.14 },
    { x: 78, y: 304, rx: 24, ry: 7, rot: 0.25 },
    { x: 912, y: 286, rx: 34, ry: 9, rot: -0.16 },
    { x: 866, y: 324, rx: 22, ry: 7, rot: -0.22 },
    { x: 560, y: 332, rx: 28, ry: 7, rot: -0.08 },
    { x: 282, y: 338, rx: 24, ry: 6, rot: 0.08 },
  ];

  for (const sp of snowPatches) {
    // Cool shaded drift rim
    ctx.fillStyle = '#bed7e4';
    ctx.beginPath();
    ctx.ellipse(sp.x, sp.y + 2.5, sp.rx, sp.ry, sp.rot, 0, Math.PI * 2);
    ctx.fill();

    // Bright snow patch top
    ctx.fillStyle = '#eef7fa';
    ctx.beginPath();
    ctx.ellipse(sp.x, sp.y, sp.rx * 0.94, sp.ry * 0.86, sp.rot, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * Draws the carved dry mountain stream bed winding from the source to the pool.
 * @param {CanvasRenderingContext2D} ctx
 */
function drawDryStreamBed(ctx) {
  ctx.save();

  // Outer sandy/silty riverbank shoulder
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#6f6757';
  ctx.lineWidth = 46;
  ctx.beginPath();
  ctx.moveTo(132, 384);
  ctx.bezierCurveTo(175, 420, 250, 418, 355, 418);
  ctx.bezierCurveTo(485, 418, 600, 416, 738, 424);
  ctx.stroke();

  // Recessed dry streambed trough
  ctx.strokeStyle = '#4b473f';
  ctx.lineWidth = 34;
  ctx.stroke();

  // Inner dusty gravel center strip
  ctx.strokeStyle = '#5c574d';
  ctx.lineWidth = 18;
  ctx.stroke();

  // Scattered rounded river cobbles and bank stones along the dry streambed
  const cobbles = [
    { x: 162, y: 394, rx: 7, ry: 4, color: '#6b726e' },
    { x: 224, y: 432, rx: 9, ry: 5, color: '#5f6966' },
    { x: 274, y: 400, rx: 6, ry: 4, color: '#77807b' },
    { x: 368, y: 436, rx: 8, ry: 5, color: '#646e6a' },
    { x: 454, y: 398, rx: 7, ry: 4, color: '#747e79' },
    { x: 526, y: 435, rx: 10, ry: 5, color: '#5d6764' },
    { x: 642, y: 401, rx: 8, ry: 4, color: '#6e7874' },
    { x: 686, y: 437, rx: 9, ry: 5, color: '#5f6865' },
  ];

  for (const c of cobbles) {
    ctx.fillStyle = c.color;
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, c.rx, c.ry, 0.15, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Draws swaying alpine grass tufts, reeds, and wildflowers driven by elapsedTime.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} elapsedTime
 */
function drawSwayingPlants(ctx, elapsedTime) {
  const plants = [
    { x: 52, y: 470, h: 18, blades: 4, speed: 2.1, phase: 0.2, color: '#66a45b', flower: '#f3d96b' },
    { x: 148, y: 458, h: 16, blades: 3, speed: 2.4, phase: 1.1, color: '#5d9b54', flower: null },
    { x: 238, y: 486, h: 20, blades: 4, speed: 1.9, phase: 2.0, color: '#6ba95f', flower: '#e9eef4' },
    { x: 348, y: 474, h: 17, blades: 3, speed: 2.3, phase: 0.7, color: '#599550', flower: null },
    { x: 486, y: 482, h: 19, blades: 4, speed: 2.0, phase: 1.8, color: '#68a55d', flower: '#f3d96b' },
    { x: 618, y: 472, h: 17, blades: 3, speed: 2.2, phase: 2.7, color: '#5c9a53', flower: null },
    { x: 695, y: 458, h: 22, blades: 4, speed: 1.8, phase: 0.5, color: '#518b4d', flower: '#b8e0d2' },
    { x: 892, y: 456, h: 20, blades: 4, speed: 2.1, phase: 1.5, color: '#63a059', flower: '#f3d96b' },
    { x: 924, y: 478, h: 16, blades: 3, speed: 2.5, phase: 2.4, color: '#579250', flower: null },
    { x: 188, y: 368, h: 14, blades: 3, speed: 2.3, phase: 1.3, color: '#5b9652', flower: null },
    { x: 668, y: 364, h: 15, blades: 3, speed: 2.0, phase: 0.9, color: '#619e57', flower: '#e9eef4' },
  ];

  ctx.save();
  ctx.lineCap = 'round';

  for (const p of plants) {
    const baseSway = Math.sin(elapsedTime * p.speed + p.phase) * 4.2;

    for (let i = 0; i < p.blades; i++) {
      const spread = (i - (p.blades - 1) / 2) * 5;
      const tipX = p.x + spread * 1.45 + baseSway * (0.75 + i * 0.12);
      const tipY = p.y - p.h + Math.abs(spread) * 0.45;
      const ctrlX = p.x + spread * 0.5 + baseSway * 0.35;
      const ctrlY = p.y - p.h * 0.55;

      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(p.x + spread * 0.35, p.y);
      ctx.quadraticCurveTo(ctrlX, ctrlY, tipX, tipY);
      ctx.stroke();

      if (p.flower && i === Math.floor(p.blades / 2)) {
        ctx.fillStyle = p.flower;
        ctx.beginPath();
        ctx.arc(tipX, tipY, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  ctx.restore();
}

/**
 * Draws fresh grass blades and colorful alpine wildflowers blooming around
 * the stream and pool once the spring is restored.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} elapsedTime
 * @param {number} bloomProgress - Normalized 0..1 bloom growth.
 */
function drawRestorationBlooms(ctx, elapsedTime, bloomProgress) {
  const ease = 1 - Math.pow(1 - Math.min(1, Math.max(0, bloomProgress)), 2);
  const blooms = [
    { x: 205, y: 404, petal: '#ffd166', center: '#f48c06', phase: 0.2 },
    { x: 266, y: 430, petal: '#72efdd', center: '#ffffff', phase: 0.9 },
    { x: 325, y: 382, petal: '#ff8fab', center: '#ffe5ec', phase: 1.5 },
    { x: 342, y: 448, petal: '#ffd166', center: '#f48c06', phase: 2.1 },
    { x: 446, y: 342, petal: '#90e0ef', center: '#ffffff', phase: 0.6 },
    { x: 468, y: 478, petal: '#ff8fab', center: '#ffe5ec', phase: 1.8 },
    { x: 582, y: 386, petal: '#ffd166', center: '#f48c06', phase: 1.1 },
    { x: 644, y: 446, petal: '#72efdd', center: '#ffffff', phase: 2.5 },
    { x: 706, y: 396, petal: '#ff8fab', center: '#ffe5ec', phase: 0.4 },
    { x: 742, y: 472, petal: '#ffd166', center: '#f48c06', phase: 1.9 },
    { x: 856, y: 468, petal: '#90e0ef', center: '#ffffff', phase: 2.8 },
  ];

  ctx.save();
  ctx.lineCap = 'round';

  for (const b of blooms) {
    const sway = Math.sin(elapsedTime * 2.2 + b.phase) * 2.6 * ease;
    const stemH = 15 * ease;

    // Lush fresh grass blades at base
    ctx.strokeStyle = '#62b65a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(b.x - 4, b.y);
    ctx.quadraticCurveTo(b.x - 6, b.y - stemH * 0.5, b.x - 8 + sway * 0.5, b.y - stemH * 0.72);
    ctx.moveTo(b.x + 4, b.y);
    ctx.quadraticCurveTo(b.x + 6, b.y - stemH * 0.5, b.x + 8 + sway * 0.5, b.y - stemH * 0.72);
    ctx.moveTo(b.x, b.y);
    ctx.quadraticCurveTo(b.x + sway * 0.4, b.y - stemH * 0.6, b.x + sway, b.y - stemH);
    ctx.stroke();

    // Flower petals opening as bloomProgress > 0.25
    if (ease > 0.25) {
      const r = 4.6 * Math.min(1, (ease - 0.25) / 0.75);
      const fx = b.x + sway;
      const fy = b.y - stemH;

      ctx.fillStyle = b.petal;
      for (let p = 0; p < 5; p++) {
        const a = (Math.PI * 2 * p) / 5 + elapsedTime * 0.15;
        ctx.beginPath();
        ctx.arc(fx + Math.cos(a) * r * 0.7, fy + Math.sin(a) * r * 0.7, r * 0.55, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = b.center;
      ctx.beginPath();
      ctx.arc(fx, fy, r * 0.42, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}
