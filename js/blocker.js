/**
 * blocker.js
 * Blocker class with four obstacle types: ROCK (pushed), LOG (lifted),
 * MUD (dug), and ICE (chipped over multiple hits), each with distinct
 * procedural canvas visuals and a dedicated "clear" animation.
 */

import { Sprite } from './sprite.js';
import { CONFIG } from './config.js';
import {
  rectsOverlap,
  pointToPolylineDistance,
  depentrateEntity,
} from './collision.js';
import { CHANNEL_STATES, evaluateChannelGraph } from './channel.js';
import { applyReclogPenalty, spawnFloatingPopup } from './scoring.js';
import { sound } from './audio.js';

export const BLOCKER_TYPES = Object.freeze({
  ROCK: 'ROCK',
  LOG: 'LOG',
  MUD: 'MUD',
  ICE: 'ICE',
});

const CLEAR_LABELS = Object.freeze({
  [BLOCKER_TYPES.ROCK]: 'PUSH',
  [BLOCKER_TYPES.LOG]: 'LIFT',
  [BLOCKER_TYPES.MUD]: 'DIG',
  [BLOCKER_TYPES.ICE]: 'CHIP',
});

/**
 * Normalizes a blocker type string to uppercase canonical BLOCKER_TYPES.
 * @param {string} rawType
 * @returns {string}
 */
function normalizeBlockerType(rawType) {
  const upper = String(rawType || BLOCKER_TYPES.ROCK).toUpperCase();
  return BLOCKER_TYPES[upper] ? upper : BLOCKER_TYPES.ROCK;
}

/**
 * Procedural obstacle sprite supporting ROCK, LOG, MUD, and ICE mechanics.
 */
export class Blocker extends Sprite {
  constructor(config = {}) {
    super({
      x: config.x ?? 0,
      y: config.y ?? 0,
      w: config.w ?? config.width ?? 48,
      h: config.h ?? config.height ?? 44,
      image: config.image ?? null,
    });

    this.id = config.id ?? 'blocker-0';
    this.type = normalizeBlockerType(config.type);
    this.channelId = config.channelId ?? null;
    this.moving = Boolean(config.moving);
    this.motion = config.motion ? { ...config.motion } : null;
    this.originX = this.x;
    this.originY = this.y;
    this.motionTime = 0;

    this.cleared = Boolean(config.cleared);
    this.clearing = false;
    this.clearAwarded = false;
    this.clearProgress = 0;
    this.clearDuration =
      config.clearDuration ?? CONFIG.CLEAR_TIMES[this.type] ?? 0.45;

    // Ice takes multiple hits to chip away; other types clear in 1 action
    this.maxHits =
      config.maxHits ?? (this.type === BLOCKER_TYPES.ICE ? 3 : 1);
    this.hits = config.hits ?? 0;

    // Animation & feedback state
    this.animOffsetX = 0;
    this.animOffsetY = 0;
    this.pushDirX = 0;
    this.pushDirY = -1;
    this.shakeTimer = 0;
    this.rotation = 0;
    this.alpha = 1;
    this.particles = [];
    this.popups = [];
  }

  /**
   * Returns true if this blocker still obstructs movement and water flow.
   * @returns {boolean}
   */
  isBlocking() {
    return !this.cleared && !this.clearing;
  }

  /**
   * Returns a concise action label for UI prompts (e.g., "PUSH", "CHIP 1/3").
   * @returns {string}
   */
  getActionHint() {
    const verb = CLEAR_LABELS[this.type] ?? 'CLEAR';
    if (this.type === BLOCKER_TYPES.ICE && this.maxHits > 1) {
      return `${verb} (${this.hits}/${this.maxHits})`;
    }
    return verb;
  }

  /**
   * Applies player interaction according to this blocker's type-specific clear method.
   * @param {object|null} player - Player sprite interacting with this blocker.
   * @returns {{ hit: boolean, startedClear: boolean, points: number }}
   */
  interact(player = null) {
    if (this.cleared || this.clearing || this.clearAwarded) {
      return { hit: false, startedClear: false, points: 0 };
    }

    this.hits += 1;
    this.shakeTimer = 0.16;

    // Compute push vector away from player (used for ROCK push & particle scatter)
    if (player && typeof player.getCenter === 'function') {
      const pc = player.getCenter();
      const bcx = this.x + this.w * 0.5;
      const bcy = this.y + this.h * 0.5;
      const dx = bcx - pc.x;
      const dy = bcy - pc.y;
      const len = Math.hypot(dx, dy) || 1;
      this.pushDirX = dx / len;
      this.pushDirY = dy / len;
    }

    const isFinalClear = this.hits >= this.maxHits;
    const points = isFinalClear ? 100 : 25;

    this.spawnBurstParticles(isFinalClear ? 16 : 6, isFinalClear);

    if (isFinalClear) {
      this.clearAwarded = true;
      this.clearing = true;
      this.clearProgress = 0;
      return { hit: true, startedClear: true, points };
    }

    // Chipping ice awards small feedback points before final shatter
    return { hit: true, startedClear: false, points };
  }

  /**
   * Spawns a floating point popup above the blocker.
   * @param {string} text
   * @param {string} color
   */
  spawnScorePopup(text, color) {
    this.popups.push({
      text,
      x: this.x + this.w * 0.5,
      y: this.y - 6,
      vy: -34,
      life: 0.75,
      maxLife: 0.75,
      color,
    });
  }

  /**
   * Spawns procedural debris particles matching the blocker material.
   * @param {number} count
   * @param {boolean} [isClearBurst=false]
   */
  spawnBurstParticles(count, isClearBurst = false) {
    const cx = this.x + this.w * 0.5;
    const cy = this.y + this.h * 0.5;
    const palette = {
      [BLOCKER_TYPES.ROCK]: ['#8b979c', '#626e73', '#568d51', '#d6e3dc'],
      [BLOCKER_TYPES.LOG]: ['#8d5b34', '#dcb784', '#5c9354', '#e8cfa4'],
      [BLOCKER_TYPES.MUD]: ['#6b4c35', '#4c3423', '#856247', '#9ad8d1'],
      [BLOCKER_TYPES.ICE]: ['#defaff', '#7bd3f2', '#ffffff', '#6ee4f2'],
    }[this.type];

    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (i % 3) * 0.28;
      const speed = (isClearBurst ? 75 : 50) + (i % 4) * 28;
      this.particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - (isClearBurst ? 55 : 30),
        size: (isClearBurst ? 3.5 : 2.8) + (i % 3) * 1.4,
        life: isClearBurst ? 0.55 : 0.36,
        maxLife: isClearBurst ? 0.55 : 0.36,
        color: palette[i % palette.length],
      });
    }
  }

  /**
   * Advances hit shake, debris particles, and the type-specific "clear" animation.
   * @param {number} dt - Delta time in seconds.
   */
  updateAnimation(dt) {
    if (this.moving && this.motion && this.isBlocking()) {
      this.motionTime += dt;
      const speed = this.motion.speed ?? 1.5;
      const amplitude = this.motion.amplitude ?? 30;
      const phase = this.motion.phase ?? 0;
      const offset = Math.sin(this.motionTime * speed + phase) * amplitude;
      if (this.motion.axis === 'x') {
        this.x = this.originX + offset;
      } else {
        this.y = this.originY + offset;
      }
    }

    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    }

    // Update burst particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 170 * dt;
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
      }
    }

    // Update floating score popups
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.y += pop.vy * dt;
      pop.life -= dt;
      if (pop.life <= 0) {
        this.popups.splice(i, 1);
      }
    }

    if (!this.clearing) {
      return;
    }

    this.clearProgress = Math.min(1, this.clearProgress + dt / this.clearDuration);
    const t = this.clearProgress;
    const easeOut = 1 - (1 - t) * (1 - t);

    if (this.type === BLOCKER_TYPES.ROCK) {
      // Push rock aside away from player
      this.animOffsetX = this.pushDirX * 48 * easeOut;
      this.animOffsetY = this.pushDirY * 42 * easeOut;
      this.alpha = 1 - t * 0.85;
    } else if (this.type === BLOCKER_TYPES.LOG) {
      // Lift log upward out of the stream
      this.animOffsetX = 0;
      this.animOffsetY = -42 * easeOut;
      this.alpha = 1 - t;
    } else if (this.type === BLOCKER_TYPES.MUD) {
      // Dig mud downward / flatten out
      this.animOffsetX = 0;
      this.animOffsetY = 10 * easeOut;
      this.alpha = 1 - t;
    } else if (this.type === BLOCKER_TYPES.ICE) {
      // Ice shatters quickly in place
      this.animOffsetX = 0;
      this.animOffsetY = -6 * easeOut;
      this.alpha = 1 - t;
    }

    if (this.clearProgress >= 1) {
      this.clearing = false;
      this.cleared = true;
      this.alpha = 0;
    }
  }

  /**
   * Renders the blocker sprite and any active debris particles.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D rendering context.
   * @param {object|null} [state=null] - Central GameState object.
   */
  drawProcedural(ctx, state = null) {
    // Draw lingering debris particles even right after cleared === true
    this.drawParticles(ctx);

    if (this.cleared) {
      return;
    }

    const shakeX =
      this.shakeTimer > 0 ? Math.sin(this.shakeTimer * 95) * 3.5 : 0;

    ctx.save();
    ctx.globalAlpha = Math.max(0, this.alpha);
    ctx.translate(this.animOffsetX + shakeX, this.animOffsetY);

    if (this.rotation !== 0) {
      const rcx = this.x + this.w * 0.5;
      const rcy = this.y + this.h * 0.5;
      ctx.translate(rcx, rcy);
      ctx.rotate(this.rotation);
      ctx.translate(-rcx, -rcy);
    }

    if (this.clearing && this.type === BLOCKER_TYPES.MUD) {
      const scaleY = Math.max(0.15, 1 - this.clearProgress * 0.85);
      const anchorY = this.y + this.h;
      ctx.translate(0, anchorY * (1 - scaleY));
      ctx.scale(1, scaleY);
    }

    switch (this.type) {
      case BLOCKER_TYPES.LOG:
        this.drawLog(ctx);
        break;
      case BLOCKER_TYPES.MUD:
        this.drawMud(ctx);
        break;
      case BLOCKER_TYPES.ICE:
        this.drawIce(ctx);
        break;
      case BLOCKER_TYPES.ROCK:
      default:
        this.drawRock(ctx);
        break;
    }

    ctx.restore();

    const isTargeted =
      !this.clearing &&
      state?.state === 'PLAYING' &&
      state?.player?.nearbyBlocker === this;

    // Show short progress bar for multi-hit blockers when damaged or targeted
    if (!this.clearing && this.maxHits > 1 && (this.hits > 0 || isTargeted)) {
      this.drawProgressBar(ctx);
    }

    // Draw action prompt above the targeted nearby blocker during PLAYING
    if (isTargeted) {
      this.drawPromptBadge(ctx, this.maxHits > 1);
    }
  }

  /**
   * Draws a short segmented progress bar above multi-hit blockers.
   * @param {CanvasRenderingContext2D} ctx
   */
  drawProgressBar(ctx) {
    const barW = 48;
    const barH = 7;
    const bx = this.x + this.w * 0.5 - barW * 0.5;
    const by = this.y - 10;
    const ratio = Math.max(0, Math.min(1, this.hits / this.maxHits));

    ctx.save();
    ctx.fillStyle = 'rgba(10, 22, 22, 0.88)';
    ctx.fillRect(bx - 1, by - 1, barW + 2, barH + 2);

    ctx.fillStyle = '#253c40';
    ctx.fillRect(bx, by, barW, barH);

    if (ratio > 0) {
      ctx.fillStyle = ratio >= 1 ? '#7ef0a6' : '#6ee4f2';
      ctx.fillRect(bx, by, barW * ratio, barH);
    }

    // Segment dividers matching maxHits
    ctx.strokeStyle = 'rgba(10, 22, 22, 0.85)';
    ctx.lineWidth = 1;
    for (let i = 1; i < this.maxHits; i++) {
      const divX = bx + (barW * i) / this.maxHits;
      ctx.beginPath();
      ctx.moveTo(divX, by);
      ctx.lineTo(divX, by + barH);
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(167, 224, 214, 0.65)';
    ctx.strokeRect(bx - 1, by - 1, barW + 2, barH + 2);
    ctx.restore();
  }

  /**
   * Draws floating action badge (e.g. "[E] PUSH" or "[E] CHIP (1/3)").
   * @param {CanvasRenderingContext2D} ctx
   * @param {boolean} [hasProgressBar=false]
   */
  drawPromptBadge(ctx, hasProgressBar = false) {
    const label = `[E] ${this.getActionHint()}`;
    const cx = this.x + this.w * 0.5;
    const py = hasProgressBar ? this.y - 24 : this.y - 14;

    ctx.save();
    ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
    const textW = ctx.measureText(label).width;
    const boxW = textW + 14;
    const boxH = 20;

    ctx.fillStyle = 'rgba(13, 28, 26, 0.86)';
    ctx.fillRect(cx - boxW * 0.5, py - boxH * 0.5, boxW, boxH);
    ctx.strokeStyle = '#7ef0a6';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(cx - boxW * 0.5, py - boxH * 0.5, boxW, boxH);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#e8faf2';
    ctx.fillText(label, cx, py);
    ctx.restore();
  }

  /**
   * Draws flying debris particles and floating score popups from hits or clears.
   * @param {CanvasRenderingContext2D} ctx
   */
  drawParticles(ctx) {
    if (this.particles.length > 0) {
      ctx.save();
      for (const p of this.particles) {
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - p.size * 0.5, p.y - p.size * 0.5, p.size, p.size);
      }
      ctx.restore();
    }

    if (this.popups.length > 0) {
      ctx.save();
      ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const pop of this.popups) {
        ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, pop.x, pop.y);
      }
      ctx.restore();
    }
  }

  /**
   * Draws a faceted alpine boulder with moss accent.
   * @param {CanvasRenderingContext2D} ctx
   */
  drawRock(ctx) {
    const { x, y, w, h } = this;

    ctx.fillStyle = 'rgba(13, 26, 22, 0.34)';
    ctx.beginPath();
    ctx.ellipse(x + w * 0.5, y + h * 0.9, w * 0.46, h * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#626e73';
    ctx.beginPath();
    ctx.moveTo(x + w * 0.12, y + h * 0.82);
    ctx.lineTo(x + w * 0.06, y + h * 0.44);
    ctx.lineTo(x + w * 0.28, y + h * 0.14);
    ctx.lineTo(x + w * 0.68, y + h * 0.1);
    ctx.lineTo(x + w * 0.94, y + h * 0.42);
    ctx.lineTo(x + w * 0.88, y + h * 0.84);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#8b979c';
    ctx.beginPath();
    ctx.moveTo(x + w * 0.06, y + h * 0.44);
    ctx.lineTo(x + w * 0.28, y + h * 0.14);
    ctx.lineTo(x + w * 0.66, y + h * 0.11);
    ctx.lineTo(x + w * 0.52, y + h * 0.46);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#475257';
    ctx.beginPath();
    ctx.moveTo(x + w * 0.12, y + h * 0.82);
    ctx.lineTo(x + w * 0.54, y + h * 0.66);
    ctx.lineTo(x + w * 0.94, y + h * 0.42);
    ctx.lineTo(x + w * 0.88, y + h * 0.84);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(34, 42, 45, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.52, y + h * 0.46);
    ctx.lineTo(x + w * 0.42, y + h * 0.72);
    ctx.stroke();

    ctx.fillStyle = '#568d51';
    ctx.beginPath();
    ctx.ellipse(x + w * 0.34, y + h * 0.24, w * 0.14, h * 0.08, -0.25, 0, Math.PI * 2);
    ctx.fill();
  }

  /**
   * Draws a fallen pine timber log with bark grain and cut rings.
   * @param {CanvasRenderingContext2D} ctx
   */
  drawLog(ctx) {
    const { x, y, w, h } = this;
    const capRx = Math.min(w * 0.14, h * 0.38);
    const bodyTop = y + h * 0.18;
    const bodyH = h * 0.68;
    const cy = bodyTop + bodyH * 0.5;

    ctx.fillStyle = 'rgba(13, 26, 22, 0.34)';
    ctx.beginPath();
    ctx.ellipse(x + w * 0.5, y + h * 0.88, w * 0.48, h * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();

    const barkGrad = ctx.createLinearGradient(0, bodyTop, 0, bodyTop + bodyH);
    barkGrad.addColorStop(0, '#8d5b34');
    barkGrad.addColorStop(0.55, '#6b4224');
    barkGrad.addColorStop(1, '#4c2e17');

    ctx.fillStyle = barkGrad;
    ctx.beginPath();
    ctx.moveTo(x + capRx, bodyTop);
    ctx.lineTo(x + w - capRx, bodyTop);
    ctx.ellipse(x + w - capRx, cy, capRx, bodyH * 0.5, 0, -Math.PI / 2, Math.PI / 2);
    ctx.lineTo(x + capRx, bodyTop + bodyH);
    ctx.ellipse(x + capRx, cy, capRx, bodyH * 0.5, 0, Math.PI / 2, -Math.PI / 2);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(54, 30, 14, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x + capRx * 1.6, cy - bodyH * 0.2);
    ctx.lineTo(x + w - capRx * 1.9, cy - bodyH * 0.2);
    ctx.moveTo(x + capRx * 2.1, cy + bodyH * 0.16);
    ctx.lineTo(x + w - capRx * 1.6, cy + bodyH * 0.16);
    ctx.stroke();

    ctx.fillStyle = '#dcb784';
    ctx.beginPath();
    ctx.ellipse(x + capRx, cy, capRx * 0.85, bodyH * 0.44, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#9f7242';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.ellipse(x + capRx, cy, capRx * 0.45, bodyH * 0.22, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#5c9354';
    ctx.beginPath();
    ctx.ellipse(x + w * 0.58, bodyTop + 2, w * 0.1, h * 0.08, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  /**
   * Draws a wet earthy mudslide mound with pebbles and protruding twigs.
   * @param {CanvasRenderingContext2D} ctx
   */
  drawMud(ctx) {
    const { x, y, w, h } = this;

    // Wet mud puddle base
    ctx.fillStyle = 'rgba(58, 40, 26, 0.65)';
    ctx.beginPath();
    ctx.ellipse(x + w * 0.5, y + h * 0.84, w * 0.5, h * 0.18, 0, 0, Math.PI * 2);
    ctx.fill();

    // Main mud mound
    const mudGrad = ctx.createLinearGradient(0, y + h * 0.18, 0, y + h * 0.88);
    mudGrad.addColorStop(0, '#856247');
    mudGrad.addColorStop(0.55, '#664730');
    mudGrad.addColorStop(1, '#47301f');

    ctx.fillStyle = mudGrad;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.06, y + h * 0.8);
    ctx.quadraticCurveTo(x + w * 0.18, y + h * 0.22, x + w * 0.48, y + h * 0.2);
    ctx.quadraticCurveTo(x + w * 0.82, y + h * 0.22, x + w * 0.94, y + h * 0.8);
    ctx.quadraticCurveTo(x + w * 0.5, y + h * 0.94, x + w * 0.06, y + h * 0.8);
    ctx.closePath();
    ctx.fill();

    // Wet sheen highlight
    ctx.fillStyle = 'rgba(192, 152, 118, 0.4)';
    ctx.beginPath();
    ctx.ellipse(x + w * 0.42, y + h * 0.4, w * 0.18, h * 0.08, -0.2, 0, Math.PI * 2);
    ctx.fill();

    // Embedded pebbles & twig
    ctx.fillStyle = '#5f6865';
    ctx.beginPath();
    ctx.arc(x + w * 0.3, y + h * 0.66, 3.5, 0, Math.PI * 2);
    ctx.arc(x + w * 0.68, y + h * 0.62, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#3d2817';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.6, y + h * 0.48);
    ctx.lineTo(x + w * 0.78, y + h * 0.28);
    ctx.stroke();
  }

  /**
   * Draws a crystalline glacial ice block with progressive chip fractures.
   * @param {CanvasRenderingContext2D} ctx
   */
  drawIce(ctx) {
    const { x, y, w, h, hits } = this;

    ctx.fillStyle = 'rgba(18, 42, 52, 0.28)';
    ctx.beginPath();
    ctx.ellipse(x + w * 0.5, y + h * 0.9, w * 0.44, h * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();

    const iceGrad = ctx.createLinearGradient(x, y, x + w, y + h);
    iceGrad.addColorStop(0, 'rgba(222, 250, 255, 0.92)');
    iceGrad.addColorStop(0.55, 'rgba(130, 219, 245, 0.86)');
    iceGrad.addColorStop(1, 'rgba(72, 168, 212, 0.9)');

    ctx.fillStyle = iceGrad;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.14, y + h * 0.84);
    ctx.lineTo(x + w * 0.08, y + h * 0.28);
    ctx.lineTo(x + w * 0.3, y + h * 0.08);
    ctx.lineTo(x + w * 0.84, y + h * 0.14);
    ctx.lineTo(x + w * 0.92, y + h * 0.72);
    ctx.lineTo(x + w * 0.74, y + h * 0.86);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(242, 252, 255, 0.9)';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Specular glare stripes
    ctx.fillStyle = 'rgba(255, 255, 255, 0.58)';
    ctx.beginPath();
    ctx.moveTo(x + w * 0.22, y + h * 0.2);
    ctx.lineTo(x + w * 0.36, y + h * 0.16);
    ctx.lineTo(x + w * 0.26, y + h * 0.72);
    ctx.lineTo(x + w * 0.14, y + h * 0.72);
    ctx.closePath();
    ctx.fill();

    // Progressive chip cracks after 1+ hits
    if (hits >= 1) {
      ctx.strokeStyle = '#1e6e8c';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(x + w * 0.32, y + h * 0.22);
      ctx.lineTo(x + w * 0.48, y + h * 0.48);
      ctx.lineTo(x + w * 0.38, y + h * 0.68);
      ctx.stroke();
    }
    if (hits >= 2) {
      ctx.beginPath();
      ctx.moveTo(x + w * 0.48, y + h * 0.48);
      ctx.lineTo(x + w * 0.74, y + h * 0.36);
      ctx.moveTo(x + w * 0.48, y + h * 0.48);
      ctx.lineTo(x + w * 0.68, y + h * 0.72);
      ctx.stroke();
    }
  }
}

/**
 * Predictable waypoint-driven moving obstacle supporting rolling rocks,
 * drifting logs, and sliding ice with channel/player collision and telegraphs.
 */
export class MovingBlocker extends Blocker {
  constructor(config = {}) {
    super({ ...config, moving: true });

    this.behavior = config.behavior ?? 'rolling_rock';
    this.waypoints =
      Array.isArray(config.waypoints) && config.waypoints.length >= 2
        ? config.waypoints.map((pt) => ({ x: pt.x, y: pt.y }))
        : [
            { x: this.x, y: this.y },
            {
              x: this.x + (config.motion?.axis === 'x' ? config.motion.amplitude ?? 40 : 0),
              y: this.y + (config.motion?.axis === 'y' ? config.motion.amplitude ?? 32 : 0),
            },
          ];

    this.speed = config.speed ?? config.motion?.speed ?? 48;
    this.pingPong = config.pingPong !== false;
    this.waypointIndex = 1;
    this.waypointDir = 1;
    this.stoppedAtEnd = false;

    this.telegraphing = false;
    this.telegraphTarget = null;
    this.telegraphPulse = 0;
    this.reclogCooldown = 0;
  }

  /**
   * Advances along configured waypoints, checks warning telegraphs,
   * and resolves sprite collisions with channels and the player.
   * @param {number} dt - Delta time in seconds.
   * @param {object} gameState - Central GameState object.
   */
  updateMoving(dt, gameState) {
    if (!this.isBlocking()) {
      this.telegraphing = false;
      this.telegraphTarget = null;
      return;
    }

    if (!this.stoppedAtEnd && this.waypoints.length >= 2) {
      const target = this.waypoints[this.waypointIndex];
      const dx = target.x - this.x;
      const dy = target.y - this.y;
      const dist = Math.hypot(dx, dy);
      const step = this.speed * dt;

      if (dist <= step || dist < 0.5) {
        this.x = target.x;
        this.y = target.y;
        this.advanceWaypoint();
      } else {
        const vx = (dx / dist) * step;
        const vy = (dy / dist) * step;
        this.x += vx;
        this.y += vy;

        if (this.behavior === 'rolling_rock') {
          this.rotation += (vx + vy) * 0.04;
        }
      }
    }

    if (this.behavior === 'drifting_log') {
      this.animOffsetY = Math.sin((gameState?.elapsedTime ?? 0) * 3.5) * 2.5;
    }

    this.updateTelegraphAndCollisions(dt, gameState);
  }

  /**
   * Advances to the next waypoint in ping-pong or stop-at-end mode.
   */
  advanceWaypoint() {
    const nextIdx = this.waypointIndex + this.waypointDir;
    if (nextIdx >= this.waypoints.length || nextIdx < 0) {
      if (this.pingPong) {
        this.waypointDir *= -1;
        this.waypointIndex += this.waypointDir;
      } else {
        this.stoppedAtEnd = true;
      }
    } else {
      this.waypointIndex = nextIdx;
    }
  }

  /**
   * Checks proximity telegraph before hitting an OPEN channel, re-blocks
   * overlapped OPEN channels, and pushes the player out on sprite overlap.
   * @param {number} dt
   * @param {object} gameState
   */
  updateTelegraphAndCollisions(dt, gameState) {
    if (this.reclogCooldown > 0) {
      this.reclogCooldown = Math.max(0, this.reclogCooldown - dt);
    }

    const channels = gameState?.channels ?? [];
    const targetChannel = this.channelId
      ? channels.find((ch) => ch.id === this.channelId)
      : null;

    const bcx = this.x + this.w * 0.5;
    const bcy = this.y + this.h * 0.5;
    const hitRadius = (ch) =>
      (ch.pathWidth ?? 24) * 0.5 + Math.min(this.w, this.h) * 0.42;

    const touchesChannel = (ch) =>
      rectsOverlap(this, ch) &&
      pointToPolylineDistance(bcx, bcy, ch.points) <= hitRadius(ch);

    this.telegraphing = false;
    this.telegraphTarget = null;

    // 1. Warning telegraph before hitting an OPEN channel
    if (targetChannel && targetChannel.isOpen() && this.reclogCooldown <= 0) {
      const dist = pointToPolylineDistance(bcx, bcy, targetChannel.points);
      const hitDist = hitRadius(targetChannel);
      if (dist > hitDist && dist <= hitDist + 46) {
        this.telegraphing = true;
        this.telegraphTarget = targetChannel;
        this.telegraphPulse += dt * 10;
        this.shakeTimer = Math.max(this.shakeTimer, 0.05);
        sound.playWarningRumble();
      }
    }

    // 2. Channel sprite collision: re-block any overlapped OPEN channel
    if (this.reclogCooldown <= 0) {
      for (const ch of channels) {
        if (this.channelId && ch.id !== this.channelId) {
          continue;
        }
        if (ch.isOpen() && touchesChannel(ch)) {
          ch.setStatus(CHANNEL_STATES.BLOCKED);
          this.reclogCooldown = CONFIG.LEVEL_2.reclogCooldownSec;
          this.spawnBurstParticles(12, true);
          sound.playRockScrape();
          if (typeof gameState?.triggerScreenShake === 'function') {
            gameState.triggerScreenShake(7, 0.25);
          }
          applyReclogPenalty(gameState, this);
          evaluateChannelGraph(channels);
        }
      }
    }

    // 3. Player sprite collision: push player smoothly out of moving blocker
    const player = gameState?.player;
    if (player && rectsOverlap(this, player)) {
      const pb = player.getBounds();
      const bb = this.getBounds();
      const overlapLeft = pb.right - bb.left;
      const overlapRight = bb.right - pb.left;
      const overlapTop = pb.bottom - bb.top;
      const overlapBottom = bb.bottom - pb.top;
      const minX = Math.min(overlapLeft, overlapRight);
      const minY = Math.min(overlapTop, overlapBottom);

      if (minX < minY) {
        player.x += overlapLeft < overlapRight ? -overlapLeft : overlapRight;
        player.vx = 0;
      } else {
        player.y += overlapTop < overlapBottom ? -overlapTop : overlapBottom;
        player.vy = 0;
      }

      // Keep player clear of walls and other solid blockers after push-out
      depentrateEntity(player, [
        ...(gameState?.walls ?? []),
        ...(gameState?.blockers ?? []).filter((b) => b !== this),
      ]);

      if (typeof player.clampToBounds === 'function') {
        player.clampToBounds(gameState?.level?.playBounds);
      }

      if (player.crushInvulnTimer <= 0 && gameState) {
        player.crushInvulnTimer = 0.9;
        gameState.playerCrushes = (gameState.playerCrushes ?? 0) + 1;
        sound.playRockScrape();
        if (typeof gameState.triggerScreenShake === 'function') {
          gameState.triggerScreenShake(8, 0.28);
        }
        spawnFloatingPopup(
          gameState,
          player.x + player.w * 0.5,
          player.y - 10,
          `CRUSHED (${gameState.playerCrushes}/${gameState.maxPlayerCrushes ?? 3})`,
          '#ff7b7b'
        );
      }
    }
  }

  /**
   * Draws warning shadow on the threatened channel before rendering the blocker.
   * @param {CanvasRenderingContext2D} ctx
   * @param {object|null} [state=null]
   */
  drawProcedural(ctx, state = null) {
    if (this.telegraphing && this.telegraphTarget) {
      const tb = this.telegraphTarget.getBounds();
      const pulse = 0.35 + 0.35 * Math.sin(this.telegraphPulse);
      ctx.save();
      ctx.fillStyle = `rgba(255, 107, 107, ${pulse.toFixed(2)})`;
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.fillRect(this.x - 2, tb.y + 4, this.w + 4, Math.max(18, tb.h - 8));
      ctx.strokeRect(this.x - 2, tb.y + 4, this.w + 4, Math.max(18, tb.h - 8));
      ctx.restore();
    }

    super.drawProcedural(ctx, state);

    if (this.telegraphing) {
      ctx.save();
      ctx.fillStyle = '#ffd166';
      ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', this.x + this.w * 0.5, this.y - 6);
      ctx.restore();
    }
  }
}

export { Blocker as BlockerSprite };

/**
 * Factory creating a Blocker or MovingBlocker instance.
 * @param {object} [config={}] - Blocker position, size, type, and optional waypoints.
 * @returns {Blocker}
 */
export function createBlocker(config = {}) {
  if (config.moving || Array.isArray(config.waypoints)) {
    return new MovingBlocker(config);
  }
  return new Blocker(config);
}

/**
 * Updates blocker clear animation, particles, and MovingBlocker patterns.
 * @param {Blocker} blocker - Blocker instance.
 * @param {number} dt - Delta time in seconds.
 * @param {object} gameState - Central GameState object.
 */
export function updateBlocker(blocker, dt, gameState) {
  if (!blocker) {
    return;
  }
  if (typeof blocker.updateMoving === 'function') {
    blocker.updateMoving(dt, gameState);
  }
  blocker.updateAnimation(dt);
}

/**
 * Renders a blocker sprite on the canvas.
 * @param {CanvasRenderingContext2D} ctx - Canvas 2D rendering context.
 * @param {Blocker} blocker - Blocker instance.
 * @param {object|null} [gameState=null] - Central GameState object.
 */
export function renderBlocker(ctx, blocker, gameState = null) {
  if (!blocker) {
    return;
  }
  blocker.draw(ctx, gameState);
}
