/**
 * channel.js
 * Graph-based water channel segments connecting the spring source to the pool.
 * Segments are configured via level data, support branches and junctions,
 * track OPEN / BLOCKED state, and render procedurally as carved mountain paths.
 */

import { Sprite } from './sprite.js';

export const CHANNEL_STATES = Object.freeze({
  OPEN: 'OPEN',
  BLOCKED: 'BLOCKED',
});

/**
 * Computes an axis-aligned bounding box around a polyline and stroke width.
 * @param {Array<{ x: number, y: number }>} points - Segment waypoints.
 * @param {number} pathWidth - Width of the carved channel.
 * @returns {{ x: number, y: number, w: number, h: number }}
 */
function computeSegmentBounds(points, pathWidth) {
  if (!points || points.length === 0) {
    return { x: 0, y: 0, w: pathWidth, h: pathWidth };
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const pt of points) {
    if (pt.x < minX) minX = pt.x;
    if (pt.y < minY) minY = pt.y;
    if (pt.x > maxX) maxX = pt.x;
    if (pt.y > maxY) maxY = pt.y;
  }

  const half = pathWidth * 0.5;
  return {
    x: minX - half,
    y: minY - half,
    w: Math.max(pathWidth, maxX - minX + pathWidth),
    h: Math.max(pathWidth, maxY - minY + pathWidth),
  };
}

/**
 * Procedural carved channel segment node in the spring water graph.
 */
export class ChannelSegment extends Sprite {
  /**
   * @param {object} [config={}] - Segment configuration from level data.
   */
  constructor(config = {}) {
    const points =
      Array.isArray(config.points) && config.points.length >= 2
        ? config.points.map((p) => ({ x: p.x, y: p.y }))
        : [
            { x: config.x ?? 0, y: (config.y ?? 0) + (config.h ?? 28) * 0.5 },
            {
              x: (config.x ?? 0) + (config.w ?? 80),
              y: (config.y ?? 0) + (config.h ?? 28) * 0.5,
            },
          ];

    const pathWidth = config.pathWidth ?? config.w ?? config.height ?? 26;
    const bounds = computeSegmentBounds(points, pathWidth);

    super({
      x: bounds.x,
      y: bounds.y,
      w: bounds.w,
      h: bounds.h,
      image: config.image ?? null,
    });

    this.id = config.id ?? 'channel-0';
    this.points = points;
    this.pathWidth = pathWidth;
    this.status =
      config.status === CHANNEL_STATES.BLOCKED || config.blocked
        ? CHANNEL_STATES.BLOCKED
        : CHANNEL_STATES.OPEN;
    this.next = Array.isArray(config.next) ? [...config.next] : [];
    this.isSource = Boolean(config.isSource);
    this.isPool = Boolean(config.isPool);
    this.isBranch = Boolean(config.isBranch);
    this.isJunction = Boolean(config.isJunction);
    this.filled = Boolean(config.filled);
    this.reachable = false;
    this.flowProgress = config.flowProgress ?? 0;
  }

  /**
   * Returns true when this channel segment is OPEN for water flow.
   * @returns {boolean}
   */
  isOpen() {
    return this.status === CHANNEL_STATES.OPEN;
  }

  /**
   * Returns true when this channel segment is BLOCKED.
   * @returns {boolean}
   */
  isBlocked() {
    return this.status === CHANNEL_STATES.BLOCKED;
  }

  /**
   * Sets segment status to OPEN or BLOCKED.
   * @param {string} nextStatus - CHANNEL_STATES.OPEN or CHANNEL_STATES.BLOCKED.
   */
  setStatus(nextStatus) {
    this.status =
      nextStatus === CHANNEL_STATES.BLOCKED
        ? CHANNEL_STATES.BLOCKED
        : CHANNEL_STATES.OPEN;
  }

  /**
   * Traces the segment polyline onto the 2D context.
   * @param {CanvasRenderingContext2D} ctx
   */
  tracePath(ctx) {
    if (this.points.length === 0) {
      return;
    }
    ctx.beginPath();
    ctx.moveTo(this.points[0].x, this.points[0].y);
    for (let i = 1; i < this.points.length; i++) {
      ctx.lineTo(this.points[i].x, this.points[i].y);
    }
  }

  /**
   * Draws the channel segment as a carved mountain streambed path.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D rendering context.
   * @param {object|null} [state=null] - Optional GameState for subtle animation timing.
   */
  drawProcedural(ctx, state = null) {
    if (this.points.length < 2) {
      return;
    }

    const elapsed = state?.elapsedTime ?? 0;
    const isBlocked = this.isBlocked();

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // 1. Carved earthen/stone bank rim
    this.tracePath(ctx);
    ctx.strokeStyle = isBlocked ? '#5b5349' : '#6f6b5c';
    ctx.lineWidth = this.pathWidth + 10;
    ctx.stroke();

    // 2. Inner stone bevel
    this.tracePath(ctx);
    ctx.strokeStyle = '#4e4b42';
    ctx.lineWidth = this.pathWidth + 4;
    ctx.stroke();

    // 3. Recessed carved bed (flowing water, open dry slate, or blocked darkened trench)
    this.tracePath(ctx);
    if (this.filled && !isBlocked) {
      ctx.strokeStyle = '#33b3cd';
    } else if (isBlocked) {
      ctx.strokeStyle = '#342e28';
    } else {
      ctx.strokeStyle = '#424742';
    }
    ctx.lineWidth = this.pathWidth - 4;
    ctx.stroke();

    // 4. Inner detail: flowing highlights, dry center groove, or blocked warning dashes
    this.tracePath(ctx);
    if (this.filled && !isBlocked) {
      ctx.strokeStyle = 'rgba(204, 249, 255, 0.72)';
      ctx.lineWidth = 3;
      ctx.setLineDash([12, 12]);
      ctx.lineDashOffset = -elapsed * 46;
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (isBlocked) {
      ctx.strokeStyle = 'rgba(186, 118, 92, 0.48)';
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 8]);
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      ctx.strokeStyle = 'rgba(116, 126, 118, 0.42)';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 10]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 5. Carved stone junction collars at branch/merge endpoints
    if (this.next.length > 1 || this.isJunction) {
      const endPt = this.points[this.points.length - 1];
      drawJunctionNode(ctx, endPt.x, endPt.y, this.pathWidth * 0.56, isBlocked);
    }
    if (this.isBranch) {
      const startPt = this.points[0];
      drawJunctionNode(ctx, startPt.x, startPt.y, this.pathWidth * 0.52, isBlocked);
    }
  }
}

/**
 * Draws a stone junction ring where channels branch or converge.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} cx
 * @param {number} cy
 * @param {number} radius
 * @param {boolean} isBlocked
 */
function drawJunctionNode(ctx, cx, cy, radius, isBlocked) {
  ctx.fillStyle = '#676b62';
  ctx.beginPath();
  ctx.arc(cx, cy, radius + 3, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = isBlocked ? '#3a332c' : '#4a524c';
  ctx.beginPath();
  ctx.arc(cx, cy, radius - 2, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * Builds a channel graph from level data and annotates branch/junction flags.
 * @param {Array<object>} [channelConfigs=[]] - Level channel segment descriptors.
 * @returns {ChannelSegment[]} Array of ChannelSegment sprites.
 */
export function createChannelNetwork(channelConfigs = []) {
  const segments = channelConfigs.map((cfg) => new ChannelSegment(cfg));
  const incomingCounts = new Map();

  for (const seg of segments) {
    if (seg.next.length > 1) {
      seg.isJunction = true;
    }
    for (const targetId of seg.next) {
      incomingCounts.set(targetId, (incomingCounts.get(targetId) ?? 0) + 1);
    }
  }

  for (const seg of segments) {
    if ((incomingCounts.get(seg.id) ?? 0) > 1) {
      seg.isBranch = true;
    }
  }

  evaluateChannelGraph(segments);
  return segments;
}

/**
 * Traverses the channel graph from source segments through OPEN segments.
 * Updates each segment's `reachable` flag and reports connectivity summary.
 * @param {ChannelSegment[]} segments - Active channel segments.
 * @returns {{ reachableIds: Set<string>, reachesPool: boolean, openCount: number, blockedCount: number }}
 */
export function evaluateChannelGraph(segments) {
  const byId = new Map();
  let openCount = 0;
  let blockedCount = 0;

  for (const seg of segments) {
    seg.reachable = false;
    byId.set(seg.id, seg);
    if (seg.isOpen()) {
      openCount += 1;
    } else {
      blockedCount += 1;
    }
  }

  const reachableIds = new Set();
  const queue = [];

  for (const seg of segments) {
    if (seg.isSource && seg.isOpen()) {
      seg.reachable = true;
      reachableIds.add(seg.id);
      queue.push(seg);
    }
  }

  let reachesPool = false;

  while (queue.length > 0) {
    const current = queue.shift();
    if (current.isPool) {
      reachesPool = true;
    }

    for (const nextId of current.next) {
      const nextSeg = byId.get(nextId);
      if (!nextSeg || nextSeg.isBlocked() || reachableIds.has(nextSeg.id)) {
        continue;
      }
      nextSeg.reachable = true;
      reachableIds.add(nextSeg.id);
      queue.push(nextSeg);
    }
  }

  return { reachableIds, reachesPool, openCount, blockedCount };
}

/**
 * Factory creating a single ChannelSegment instance.
 * @param {object} [config={}] - Channel configuration.
 * @returns {ChannelSegment}
 */
export function createChannel(config = {}) {
  return new ChannelSegment(config);
}

/**
 * Updates channel flow/state for the current frame.
 * @param {ChannelSegment} channel - Channel segment sprite.
 * @param {number} dt - Delta time in seconds.
 * @param {object} gameState - Central GameState object.
 */
export function updateChannel(channel, dt, gameState) {
  if (!channel) {
    return;
  }
  void dt;
  void gameState;
}

/**
 * Renders a channel segment sprite on the canvas.
 * @param {CanvasRenderingContext2D} ctx - Canvas 2D rendering context.
 * @param {ChannelSegment} channel - Channel segment sprite.
 * @param {object|null} [gameState=null] - Central GameState object.
 */
export function renderChannel(ctx, channel, gameState = null) {
  if (!channel) {
    return;
  }
  channel.draw(ctx, gameState);
}
