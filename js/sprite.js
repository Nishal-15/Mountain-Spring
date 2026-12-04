/**
 * sprite.js
 * Reusable Sprite base class providing position, size, AABB bounds, and
 * procedural canvas rendering with seamless image-asset swap support.
 */

export class Sprite {
  /**
   * @param {object} [config={}] - Initial sprite geometry and optional image asset.
   * @param {number} [config.x=0] - Top-left X coordinate in canvas pixels.
   * @param {number} [config.y=0] - Top-left Y coordinate in canvas pixels.
   * @param {number} [config.w=32] - Sprite width in pixels.
   * @param {number} [config.h=32] - Sprite height in pixels.
   * @param {HTMLImageElement|HTMLCanvasElement|ImageBitmap|null} [config.image=null] - Optional image replacement.
   */
  constructor({ x = 0, y = 0, w = 32, h = 32, image = null } = {}) {
    this.x = x;
    this.y = y;
    this.w = w;
    this.h = h;
    this.image = image;
  }

  get width() {
    return this.w;
  }

  set width(value) {
    this.w = value;
  }

  get height() {
    return this.h;
  }

  set height(value) {
    this.h = value;
  }

  /**
   * Assigns or clears an image asset to replace procedural shape drawing.
   * @param {HTMLImageElement|HTMLCanvasElement|ImageBitmap|null} image - Image asset.
   */
  setImage(image) {
    this.image = image;
  }

  /**
   * Checks whether an assigned image asset is loaded and ready to draw.
   * @returns {boolean}
   */
  hasReadyImage() {
    if (!this.image) {
      return false;
    }
    if (typeof this.image.complete === 'boolean') {
      return (
        this.image.complete &&
        (this.image.naturalWidth === undefined || this.image.naturalWidth > 0)
      );
    }
    return true;
  }

  /**
   * Returns the axis-aligned bounding box for sprite collision checks.
   * @returns {{ x: number, y: number, w: number, h: number, left: number, top: number, right: number, bottom: number }}
   */
  getBounds() {
    return {
      x: this.x,
      y: this.y,
      w: this.w,
      h: this.h,
      left: this.x,
      top: this.y,
      right: this.x + this.w,
      bottom: this.y + this.h,
    };
  }

  /**
   * Draws the sprite via its image asset if loaded, otherwise calls drawProcedural().
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D rendering context.
   * @param {object|null} [state=null] - Optional GameState for subtle animation timing.
   */
  draw(ctx, state = null) {
    ctx.save();
    if (this.hasReadyImage()) {
      ctx.drawImage(this.image, this.x, this.y, this.w, this.h);
    } else {
      this.drawProcedural(ctx, state);
    }
    ctx.restore();
  }

  /**
   * Default procedural fallback shape; subclasses override with custom canvas art.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D rendering context.
   * @param {object|null} [state=null] - Optional GameState reference.
   */
  drawProcedural(ctx, state = null) {
    void state;
    ctx.fillStyle = '#88a89d';
    ctx.fillRect(this.x, this.y, this.w, this.h);
  }
}
