/**
 * player.js
 * Player sprite class with smooth terrain movement, bounds clamping,
 * facing direction, walk animation, and nearby blockage interaction radius.
 */

import { Sprite } from './sprite.js';
import { moveWithCollisions, playerNearBlocker } from './collision.js';
import { CHANNEL_STATES, evaluateChannelGraph } from './channel.js';
import { awardBlockerPoints, isEfficientClearOrder } from './scoring.js';
import { sound } from './audio.js';

export const DEFAULT_TERRAIN_BOUNDS = Object.freeze({
  minX: 20,
  maxX: 940,
  minY: 300,
  maxY: 526,
});

/**
 * Computes shortest Euclidean distance from a point to an AABB rectangle.
 * @param {number} px - Point X.
 * @param {number} py - Point Y.
 * @param {{ left: number, top: number, right: number, bottom: number }} bounds - Target AABB.
 * @returns {number} Distance in pixels (0 if inside).
 */
function distancePointToBounds(px, py, bounds) {
  const clampedX = Math.max(bounds.left, Math.min(px, bounds.right));
  const clampedY = Math.max(bounds.top, Math.min(py, bounds.bottom));
  return Math.hypot(px - clampedX, py - clampedY);
}

/**
 * Procedural player sprite representing the mountain spring caretaker.
 */
export class PlayerSprite extends Sprite {
  constructor(config = {}) {
    super({
      x: config.x ?? 205,
      y: config.y ?? 344,
      w: config.w ?? config.width ?? 40,
      h: config.h ?? config.height ?? 48,
      image: config.image ?? null,
    });

    this.speed = config.speed ?? 210;
    this.accel = config.accel ?? 16;
    this.friction = config.friction ?? 20;
    this.vx = 0;
    this.vy = 0;

    this.facingX = config.facingX ?? 1;
    this.facingY = config.facingY ?? 0;
    this.facing = config.facing ?? 'right';

    this.walkPhase = 0;
    this.isMoving = false;

    this.interactionRadius = config.interactionRadius ?? 72;
    this.interactionPadding = config.interactionPadding ?? 24;
    this.nearbyBlocker = null;
    this.crushInvulnTimer = 0;
  }

  /**
   * Returns the center point of the player sprite.
   * @returns {{ x: number, y: number }}
   */
  getCenter() {
    return {
      x: this.x + this.w * 0.5,
      y: this.y + this.h * 0.5,
    };
  }

  /**
   * Measures shortest distance from the player's center to a target sprite's bounds.
   * @param {Sprite} target - Target sprite with getBounds().
   * @returns {number} Distance in pixels.
   */
  distanceTo(target) {
    if (!target || typeof target.getBounds !== 'function') {
      return Infinity;
    }
    const center = this.getCenter();
    return distancePointToBounds(center.x, center.y, target.getBounds());
  }

  /**
   * Returns uncleared blockers within interactionRadius, sorted closest first.
   * @param {Array<object>} [blockers=[]] - Level blockers list.
   * @returns {Array<{ blocker: object, distance: number }>}
   */
  findNearbyBlockers(blockers = []) {
    const matches = [];
    for (const blocker of blockers) {
      if (!blocker || blocker.cleared) {
        continue;
      }
      const distance = this.distanceTo(blocker);
      if (distance <= this.interactionRadius) {
        matches.push({ blocker, distance });
      }
    }
    matches.sort((a, b) => a.distance - b.distance);
    return matches;
  }

  /**
   * Clamps player position inside the playable terrain bounds.
   * @param {object} [bounds=DEFAULT_TERRAIN_BOUNDS] - Playable terrain limits.
   */
  clampToBounds(bounds = DEFAULT_TERRAIN_BOUNDS) {
    const minX = bounds.minX ?? DEFAULT_TERRAIN_BOUNDS.minX;
    const maxX = (bounds.maxX ?? DEFAULT_TERRAIN_BOUNDS.maxX) - this.w;
    const minY = bounds.minY ?? DEFAULT_TERRAIN_BOUNDS.minY;
    const maxY = (bounds.maxY ?? DEFAULT_TERRAIN_BOUNDS.maxY) - this.h;

    if (this.x < minX) {
      this.x = minX;
      if (this.vx < 0) this.vx = 0;
    } else if (this.x > maxX) {
      this.x = maxX;
      if (this.vx > 0) this.vx = 0;
    }

    if (this.y < minY) {
      this.y = minY;
      if (this.vy < 0) this.vy = 0;
    } else if (this.y > maxY) {
      this.y = maxY;
      if (this.vy > 0) this.vy = 0;
    }
  }

  /**
   * Draws the alpine caretaker procedurally, including walk animation,
   * facing cues, and an optional interaction radius indicator.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D rendering context.
   * @param {object|null} [state=null] - Central GameState object.
   */
  drawProcedural(ctx, state = null) {
    const { x, y, w, h, facingX, facingY, walkPhase, isMoving } = this;
    const cx = x + w * 0.5;
    const cy = y + h * 0.5;

    const speedRatio = isMoving
      ? Math.min(1, Math.hypot(this.vx, this.vy) / Math.max(1, this.speed))
      : 0;
    const bobOffset = Math.abs(Math.sin(walkPhase)) * 3.2 * speedRatio;
    const stride = Math.sin(walkPhase) * 3.8 * speedRatio;
    const armSwing = Math.sin(walkPhase) * 3.2 * speedRatio;

    const lookOffsetX = Math.sign(facingX) * w * 0.06;
    const lookOffsetY = Math.sign(facingY) * h * 0.025;
    const showRing = state?.state === 'PLAYING';

    // Subtle interaction radius ring during active play
    if (showRing) {
      const hasTarget = Boolean(this.nearbyBlocker);
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy + h * 0.14, this.interactionRadius, 0, Math.PI * 2);
      ctx.strokeStyle = hasTarget
        ? 'rgba(126, 240, 166, 0.52)'
        : 'rgba(159, 226, 232, 0.22)';
      ctx.lineWidth = hasTarget ? 2 : 1.25;
      ctx.setLineDash([6, 6]);
      ctx.stroke();
      ctx.setLineDash([]);

      if (hasTarget) {
        const b = this.nearbyBlocker.getBounds();
        ctx.strokeStyle = 'rgba(126, 240, 166, 0.85)';
        ctx.lineWidth = 2;
        ctx.strokeRect(b.x - 4, b.y - 4, b.w + 8, b.h + 8);
      }
      ctx.restore();
    }

    // Ground shadow (slightly scales with bob)
    ctx.fillStyle = 'rgba(13, 28, 22, 0.34)';
    ctx.beginPath();
    ctx.ellipse(
      cx,
      y + h * 0.94,
      w * (0.38 - 0.03 * speedRatio),
      h * 0.09,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();

    // Boots with alternating walk stride
    ctx.fillStyle = '#402c20';
    ctx.fillRect(cx - w * 0.26, y + h * 0.8 + stride, w * 0.2, h * 0.14);
    ctx.fillRect(cx + w * 0.06, y + h * 0.8 - stride, w * 0.2, h * 0.14);

    // Body offset for walk bob
    const by = y - bobOffset;

    // Forest-ranger cloak / tunic body
    ctx.fillStyle = '#2d6c56';
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.3, by + h * 0.44);
    ctx.lineTo(cx + w * 0.3, by + h * 0.44);
    ctx.lineTo(cx + w * 0.36, by + h * 0.82);
    ctx.lineTo(cx - w * 0.36, by + h * 0.82);
    ctx.closePath();
    ctx.fill();

    // Warm ochre satchel strap & belt accent
    ctx.strokeStyle = '#e09f45';
    ctx.lineWidth = Math.max(2, w * 0.08);
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.22, by + h * 0.46);
    ctx.lineTo(cx + w * 0.24, by + h * 0.72);
    ctx.stroke();

    ctx.fillStyle = '#5c412b';
    ctx.fillRect(cx - w * 0.32, by + h * 0.67, w * 0.64, h * 0.08);

    // Hands / sleeves with opposing swing
    ctx.fillStyle = '#3b8369';
    ctx.beginPath();
    ctx.arc(cx - w * 0.33, by + h * 0.58 - armSwing, w * 0.1, 0, Math.PI * 2);
    ctx.arc(cx + w * 0.33, by + h * 0.58 + armSwing, w * 0.1, 0, Math.PI * 2);
    ctx.fill();

    // Head
    ctx.fillStyle = '#f3ceb0';
    ctx.beginPath();
    ctx.arc(cx, by + h * 0.31, w * 0.24, 0, Math.PI * 2);
    ctx.fill();

    // Eyes shifted toward facing direction (hidden slightly if facing straight up)
    if (facingY > -0.85) {
      ctx.fillStyle = '#20302c';
      ctx.beginPath();
      ctx.arc(
        cx - w * 0.08 + lookOffsetX,
        by + h * 0.32 + lookOffsetY,
        w * 0.036,
        0,
        Math.PI * 2
      );
      ctx.arc(
        cx + w * 0.09 + lookOffsetX,
        by + h * 0.32 + lookOffsetY,
        w * 0.036,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }

    // Explorer hat crown + brim
    ctx.fillStyle = '#684a32';
    ctx.beginPath();
    ctx.ellipse(cx, by + h * 0.18, w * 0.24, h * 0.12, 0, Math.PI, 0);
    ctx.fill();

    // Teal hatband
    ctx.fillStyle = '#62cbd1';
    ctx.fillRect(cx - w * 0.23, by + h * 0.16, w * 0.46, h * 0.045);

    // Hat brim
    ctx.fillStyle = '#533925';
    ctx.beginPath();
    ctx.ellipse(cx, by + h * 0.2, w * 0.38, h * 0.055, 0, 0, Math.PI * 2);
    ctx.fill();

    // Small leaf emblem on hat (flips side with horizontal facing)
    const leafSide = facingX < 0 ? -1 : 1;
    ctx.fillStyle = '#89db7d';
    ctx.beginPath();
    ctx.ellipse(
      cx + leafSide * w * 0.16,
      by + h * 0.13,
      w * 0.08,
      h * 0.03,
      -0.5 * leafSide,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }
}

/**
 * Factory creating a PlayerSprite instance.
 * @param {object} [config={}] - Initial player position and dimensions.
 * @returns {PlayerSprite}
 */
export function createPlayer(config = {}) {
  return new PlayerSprite(config);
}

/**
 * Updates smooth player movement, terrain bounds clamping, facing direction,
 * walk animation phase, and nearby blockage detection.
 * @param {PlayerSprite|null} player - Active player sprite.
 * @param {number} dt - Delta time in seconds.
 * @param {object} gameState - Central GameState object.
 * @param {object|null} [input] - Keyboard and mouse input manager.
 */
export function updatePlayer(player, dt, gameState, input = null) {
  if (!player) {
    return;
  }

  if (player.crushInvulnTimer > 0) {
    player.crushInvulnTimer = Math.max(0, player.crushInvulnTimer - dt);
  }

  const move = input ? input.getMoveVector() : { x: 0, y: 0 };
  const hasInput = move.x !== 0 || move.y !== 0;

  if (hasInput) {
    player.facingX = move.x;
    player.facingY = move.y;
    if (Math.abs(move.x) >= Math.abs(move.y)) {
      player.facing = move.x >= 0 ? 'right' : 'left';
    } else {
      player.facing = move.y >= 0 ? 'down' : 'up';
    }
  }

  const targetVx = move.x * player.speed;
  const targetVy = move.y * player.speed;
  const rate = hasInput ? player.accel : player.friction;
  const blend = 1 - Math.exp(-rate * dt);

  player.vx += (targetVx - player.vx) * blend;
  player.vy += (targetVy - player.vy) * blend;

  if (!hasInput && Math.hypot(player.vx, player.vy) < 2) {
    player.vx = 0;
    player.vy = 0;
  }

  const solids = [
    ...(gameState?.walls ?? []),
    ...(gameState?.blockers ?? []),
  ];

  moveWithCollisions(player, player.vx * dt, player.vy * dt, solids);

  const terrainBounds = gameState?.level?.playBounds ?? DEFAULT_TERRAIN_BOUNDS;
  player.clampToBounds(terrainBounds);

  const currentSpeed = Math.hypot(player.vx, player.vy);
  player.isMoving = currentSpeed > 4;

  if (player.isMoving) {
    const speedFactor = currentSpeed / Math.max(1, player.speed);
    player.walkPhase = (player.walkPhase + dt * 11 * speedFactor) % (Math.PI * 2);
  } else {
    player.walkPhase = 0;
  }

  // Detect nearest uncleared blocker via AABB proximity check
  let nearest = null;
  let nearestDist = Infinity;
  for (const blocker of gameState?.blockers ?? []) {
    if (playerNearBlocker(player, blocker, player.interactionPadding)) {
      const dist = player.distanceTo(blocker);
      if (dist < nearestDist) {
        nearestDist = dist;
        nearest = blocker;
      }
    }
  }
  player.nearbyBlocker = nearest;

  // Trigger type-specific blocker interaction on E / Space
  if (player.nearbyBlocker && input?.wasActionJustPressed('interact')) {
    const target = player.nearbyBlocker;
    const efficientOrder = isEfficientClearOrder(gameState, target.channelId);
    const outcome = target.interact(player);

    if (outcome.hit && gameState) {
      if (target.type === 'ICE') {
        sound.playIceChip(outcome.startedClear);
      } else {
        sound.playRockScrape();
      }
      if (typeof gameState.triggerScreenShake === 'function') {
        gameState.triggerScreenShake(outcome.startedClear ? 5.5 : 3.5, 0.16);
      }
      awardBlockerPoints(gameState, target, outcome.startedClear, efficientOrder);
    }

    if (outcome.startedClear && gameState) {
      gameState.blockagesCleared += 1;
      if (target.channelId) {
        const linked = (gameState.channels ?? []).find(
          (ch) => ch.id === target.channelId
        );
        if (linked) {
          linked.setStatus(CHANNEL_STATES.OPEN);
        }
      }
      evaluateChannelGraph(gameState.channels ?? []);
    }
  }
}

/**
 * Renders the player sprite onto the canvas.
 * @param {CanvasRenderingContext2D} ctx - Canvas 2D rendering context.
 * @param {PlayerSprite|null} player - Active player sprite.
 * @param {object|null} [gameState=null] - Central GameState object.
 */
export function renderPlayer(ctx, player, gameState = null) {
  if (!player) {
    return;
  }
  player.draw(ctx, gameState);
}
