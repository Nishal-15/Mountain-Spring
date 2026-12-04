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
 * Computes segment lengths and total polyline length for smooth water progression.
 * @param {Array<{ x: number, y: number }>} points
 * @returns {{ lengths: number[], totalLength: number }}
 */
function computePolylineMetrics(points) {
  const lengths = [];
  let totalLength = 0;
  for (let i = 1; i < points.length; i++) {
    const len = Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
    lengths.push(len);
    totalLength += len;
  }
  return { lengths, totalLength: Math.max(1, totalLength) };
}

/**
 * Traces a partial polyline from t=0 to progress in [0, 1] and returns the tip point.
 * @param {CanvasRenderingContext2D} ctx
 * @param {Array<{ x: number, y: number }>} points
 * @param {number[]} lengths
 * @param {number} totalLength
 * @param {number} progress
 * @returns {{ x: number, y: number } | null}
 */
function tracePartialPolyline(ctx, points, lengths, totalLength, progress) {
  if (points.length < 2 || progress <= 0) {
    return null;
  }

  const targetDist = Math.min(1, Math.max(0, progress)) * totalLength;
  let remaining = targetDist;

  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);

  for (let i = 0; i < lengths.length; i++) {
    const segLen = lengths[i];
    const p1 = points[i + 1];

    if (remaining >= segLen || segLen === 0) {
      ctx.lineTo(p1.x, p1.y);
      remaining -= segLen;
      if (remaining <= 0.001) {
        return { x: p1.x, y: p1.y };
      }
    } else {
      const p0 = points[i];
      const frac = remaining / segLen;
      const tipX = p0.x + (p1.x - p0.x) * frac;
      const tipY = p0.y + (p1.y - p0.y) * frac;
      ctx.lineTo(tipX, tipY);
      return { x: tipX, y: tipY };
    }
  }

  const last = points[points.length - 1];
  return { x: last.x, y: last.y };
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
    const metrics = computePolylineMetrics(points);
    this.segmentLengths = metrics.lengths;
    this.totalLength = metrics.totalLength;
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

    // 1. Carved earthen/stone bank rim (clear contrast between OPEN vs BLOCKED)
    this.tracePath(ctx);
    ctx.strokeStyle = isBlocked ? '#4f3a31' : '#657869';
    ctx.lineWidth = this.pathWidth + 10;
    ctx.stroke();

    // 2. Inner stone bevel
    this.tracePath(ctx);
    ctx.strokeStyle = isBlocked ? '#382821' : '#4a5d54';
    ctx.lineWidth = this.pathWidth + 4;
    ctx.stroke();

    // 3. Recessed carved bed (clean slate-teal OPEN vs dark choked BLOCKED)
    this.tracePath(ctx);
    ctx.strokeStyle = isBlocked ? '#261d18' : '#3a4f4a';
    ctx.lineWidth = this.pathWidth - 4;
    ctx.stroke();

    // 4. Inner bed detail: welcoming stone shimmer for OPEN, warning cross-hash for BLOCKED
    this.tracePath(ctx);
    if (isBlocked) {
      ctx.strokeStyle = 'rgba(219, 108, 78, 0.72)';
      ctx.lineWidth = 3.5;
      ctx.setLineDash([5, 7]);
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      ctx.strokeStyle = 'rgba(150, 198, 184, 0.45)';
      ctx.lineWidth = 2;
      ctx.setLineDash([10, 8]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 5. Advancing water wave when open and reachable from source
    if (!isBlocked && this.flowProgress > 0) {
      this.drawWaterWave(ctx, elapsed);
    }

    // 6. Carved stone junction collars at branch/merge endpoints
    if (this.next.length > 1 || this.isJunction) {
      const endPt = this.points[this.points.length - 1];
      drawJunctionNode(ctx, endPt.x, endPt.y, this.pathWidth * 0.56, isBlocked, this.flowProgress >= 1);
    }
    if (this.isBranch) {
      const startPt = this.points[0];
      drawJunctionNode(ctx, startPt.x, startPt.y, this.pathWidth * 0.52, isBlocked, this.flowProgress > 0);
    }
  }

  /**
   * Renders the advancing turquoise stream and animated wave crests up to flowProgress.
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} elapsed
   */
  drawWaterWave(ctx, elapsed) {
    const progress = Math.max(0, Math.min(1, this.flowProgress));
    const tip = tracePartialPolyline(
      ctx,
      this.points,
      this.segmentLengths,
      this.totalLength,
      progress
    );
    if (!tip) {
      return;
    }

    // Base water ribbon
    ctx.strokeStyle = '#2faec9';
    ctx.lineWidth = this.pathWidth - 4;
    ctx.stroke();

    // Bright inner current ribbon with gentle width shimmer
    const wavePulse = Math.sin(elapsed * 5.5) * 1.4;
    tracePartialPolyline(
      ctx,
      this.points,
      this.segmentLengths,
      this.totalLength,
      progress
    );
    ctx.strokeStyle = '#5ed8ec';
    ctx.lineWidth = Math.max(4, this.pathWidth * 0.48 + wavePulse);
    ctx.stroke();

    // Animated flowing wave crests moving downstream
    tracePartialPolyline(
      ctx,
      this.points,
      this.segmentLengths,
      this.totalLength,
      progress
    );
    ctx.strokeStyle = 'rgba(220, 253, 255, 0.82)';
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 14]);
    ctx.lineDashOffset = -elapsed * 58;
    ctx.stroke();
    ctx.setLineDash([]);

    // Frothy advancing wavefront cap while flowing
    if (progress < 1) {
      ctx.fillStyle = 'rgba(232, 254, 255, 0.9)';
      ctx.beginPath();
      ctx.arc(tip.x, tip.y, this.pathWidth * 0.36 + wavePulse * 0.5, 0, Math.PI * 2);
      ctx.fill();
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
 * @param {boolean} [hasWater=false]
 */
function drawJunctionNode(ctx, cx, cy, radius, isBlocked, hasWater = false) {
  ctx.fillStyle = '#676b62';
  ctx.beginPath();
  ctx.arc(cx, cy, radius + 3, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = hasWater && !isBlocked
    ? '#37bdd6'
    : isBlocked
      ? '#3a332c'
      : '#4a524c';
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

  for (const seg of segments) {
    if (!seg.reachable || seg.isBlocked()) {
      seg.flowProgress = 0;
      seg.filled = false;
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
