/**
 * collision.js
 * Axis-aligned bounding box (AABB) sprite collision utilities for Mountain Spring:
 * rectsOverlap, playerNearBlocker, wall/rock movement blocking, and hitbox debug drawing.
 */

/**
 * Normalizes a Sprite (with getBounds) or plain rect into an AABB descriptor.
 * @param {object} target - Sprite instance or rect { x, y, w, h } / { left, top, right, bottom }.
 * @returns {{ x: number, y: number, w: number, h: number, left: number, top: number, right: number, bottom: number }}
 */
export function toRect(target) {
  if (!target) {
    return { x: 0, y: 0, w: 0, h: 0, left: 0, top: 0, right: 0, bottom: 0 };
  }

  const b = typeof target.getBounds === 'function' ? target.getBounds() : target;
  const x = b.x ?? b.left ?? 0;
  const y = b.y ?? b.top ?? 0;
  const w = b.w ?? b.width ?? (b.right !== undefined ? b.right - x : 0);
  const h = b.h ?? b.height ?? (b.bottom !== undefined ? b.bottom - y : 0);

  return {
    x,
    y,
    w,
    h,
    left: x,
    top: y,
    right: x + w,
    bottom: y + h,
  };
}

/**
 * Returns true if two AABBs overlap strictly (touching edges do not count as overlap).
 * @param {object} a - First sprite or rect.
 * @param {object} b - Second sprite or rect.
 * @returns {boolean}
 */
export function rectsOverlap(a, b) {
  const ra = toRect(a);
  const rb = toRect(b);

  return (
    ra.left < rb.right &&
    ra.right > rb.left &&
    ra.top < rb.bottom &&
    ra.bottom > rb.top
  );
}

/**
 * Returns a new rect expanded on all sides by padding pixels.
 * @param {object} target - Sprite or rect.
 * @param {number} padding - Expansion amount in pixels.
 * @returns {{ x: number, y: number, w: number, h: number, left: number, top: number, right: number, bottom: number }}
 */
export function expandRect(target, padding) {
  const r = toRect(target);
  return {
    x: r.x - padding,
    y: r.y - padding,
    w: r.w + padding * 2,
    h: r.h + padding * 2,
    left: r.left - padding,
    top: r.top - padding,
    right: r.right + padding,
    bottom: r.bottom + padding,
  };
}

/**
 * Checks whether the player's AABB is within interaction range of an uncleared blocker.
 * @param {object} player - Player sprite.
 * @param {object} blocker - Blocker sprite.
 * @param {number} [padding=24] - Extra reach around the blocker's AABB in pixels.
 * @returns {boolean}
 */
export function playerNearBlocker(player, blocker, padding = 24) {
  if (!player || !blocker || blocker.cleared || blocker.clearing) {
    return false;
  }
  return rectsOverlap(player, expandRect(blocker, padding));
}

/**
 * Computes shortest Euclidean distance from a point to a polyline's segments.
 * @param {number} px - Point X.
 * @param {number} py - Point Y.
 * @param {Array<{ x: number, y: number }>} points - Polyline vertices.
 * @returns {number} Shortest distance in pixels.
 */
export function pointToPolylineDistance(px, py, points) {
  if (!Array.isArray(points) || points.length === 0) {
    return Infinity;
  }
  if (points.length === 1) {
    return Math.hypot(px - points[0].x, py - points[0].y);
  }

  let minDist = Infinity;
  for (let i = 1; i < points.length; i++) {
    const ax = points[i - 1].x;
    const ay = points[i - 1].y;
    const bx = points[i].x;
    const by = points[i].y;
    const abx = bx - ax;
    const aby = by - ay;
    const lenSq = abx * abx + aby * aby;
    const t =
      lenSq > 0
        ? Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / lenSq))
        : 0;
    const dist = Math.hypot(px - (ax + t * abx), py - (ay + t * aby));
    if (dist < minDist) {
      minDist = dist;
    }
  }
  return minDist;
}

/**
 * Moves an entity by (dx, dy) with axis-separated AABB collision resolution
 * against solid wall and rock/blocker obstacles.
 * @param {object} entity - Movable entity with x, y, w, h, vx, vy.
 * @param {number} dx - Horizontal displacement for this frame.
 * @param {number} dy - Vertical displacement for this frame.
 * @param {Array<object>} [obstacles=[]] - Solid colliders (walls, uncleared blockers).
 * @returns {{ hitX: boolean, hitY: boolean }}
 */
export function moveWithCollisions(entity, dx, dy, obstacles = []) {
  let hitX = false;
  let hitY = false;

  // Resolve horizontal axis first
  entity.x += dx;
  if (dx !== 0) {
    for (const obstacle of obstacles) {
      if (!obstacle || obstacle.cleared || obstacle.clearing) {
        continue;
      }
      if (!rectsOverlap(entity, obstacle)) {
        continue;
      }

      const obs = toRect(obstacle);
      if (dx > 0) {
        entity.x = obs.left - entity.w;
      } else {
        entity.x = obs.right;
      }
      entity.vx = 0;
      hitX = true;
    }
  }

  // Resolve vertical axis second
  entity.y += dy;
  if (dy !== 0) {
    for (const obstacle of obstacles) {
      if (!obstacle || obstacle.cleared || obstacle.clearing) {
        continue;
      }
      if (!rectsOverlap(entity, obstacle)) {
        continue;
      }

      const obs = toRect(obstacle);
      if (dy > 0) {
        entity.y = obs.top - entity.h;
      } else {
        entity.y = obs.bottom;
      }
      entity.vy = 0;
      hitY = true;
    }
  }

  // Depenetrate if entity started or ended overlapping a solid obstacle
  depentrateEntity(entity, obstacles);

  return { hitX, hitY };
}

/**
 * Separates an entity along the shortest axis if it overlaps any solid obstacle.
 * Prevents the player from ever getting stuck inside walls or blockers.
 * @param {object} entity - Entity with x, y, w, h, vx, vy.
 * @param {Array<object>} [obstacles=[]] - Solid colliders.
 */
export function depentrateEntity(entity, obstacles = []) {
  for (const obstacle of obstacles) {
    if (!obstacle || obstacle.cleared || obstacle.clearing) {
      continue;
    }
    if (!rectsOverlap(entity, obstacle)) {
      continue;
    }

    const eb = toRect(entity);
    const ob = toRect(obstacle);
    const pushLeft = eb.right - ob.left;
    const pushRight = ob.right - eb.left;
    const pushUp = eb.bottom - ob.top;
    const pushDown = ob.bottom - eb.top;
    const minPush = Math.min(pushLeft, pushRight, pushUp, pushDown);

    if (minPush === pushLeft) {
      entity.x -= pushLeft;
      if (entity.vx > 0) entity.vx = 0;
    } else if (minPush === pushRight) {
      entity.x += pushRight;
      if (entity.vx < 0) entity.vx = 0;
    } else if (minPush === pushUp) {
      entity.y -= pushUp;
      if (entity.vy > 0) entity.vy = 0;
    } else {
      entity.y += pushDown;
      if (entity.vy < 0) entity.vy = 0;
    }
  }
}

/**
 * Draws debug AABB hitbox outlines for walls, blockers, water nodes, channels, and player.
 * @param {CanvasRenderingContext2D} ctx - Canvas 2D rendering context.
 * @param {object} gameState - Central GameState object.
 */
export function renderDebugHitboxes(ctx, gameState) {
  ctx.save();
  ctx.font = '600 10px Consolas, "Courier New", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'bottom';

  const drawBox = (target, color, label, dashed = false) => {
    const r = toRect(target);
    ctx.setLineDash(dashed ? [4, 4] : []);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(r.x, r.y, r.w, r.h);
    if (label) {
      ctx.fillStyle = color;
      ctx.fillText(label, r.x + 2, Math.max(12, r.y - 2));
    }
  };

  for (const wall of gameState.walls ?? []) {
    drawBox(wall, '#ffb703', wall.id || 'WALL', true);
  }

  for (const channel of gameState.channels ?? []) {
    drawBox(channel, 'rgba(76, 201, 240, 0.55)', channel.id, true);
  }

  if (gameState.water?.source) {
    drawBox(gameState.water.source, '#4cc9f0', 'SOURCE');
  }
  if (gameState.water?.pool) {
    drawBox(gameState.water.pool, '#4cc9f0', 'POOL');
  }

  for (const blocker of gameState.blockers ?? []) {
    const color = blocker.cleared ? 'rgba(154, 165, 160, 0.6)' : '#ff6b6b';
    drawBox(blocker, color, `${blocker.type}:${blocker.id}`);
    if (!blocker.cleared) {
      const reach = expandRect(blocker, gameState.player?.interactionPadding ?? 24);
      drawBox(reach, 'rgba(255, 209, 102, 0.45)', '', true);
    }
  }

  if (gameState.player) {
    drawBox(gameState.player, '#7ef0a6', 'PLAYER');
  }

  ctx.setLineDash([]);
  ctx.restore();
}
