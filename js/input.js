/**
 * input.js
 * Keyboard and mouse input manager for Mountain Spring (G0491).
 * Supports WASD/Arrows movement, E/Space clear/interact, R restart, P pause,
 * F/` debug FPS toggle, scaled 960x540 mouse coordinates, and clean single-frame
 * "just pressed" / "just released" tracking.
 */

export const ACTION_BINDINGS = Object.freeze({
  moveUp: ['KeyW', 'ArrowUp'],
  moveDown: ['KeyS', 'ArrowDown'],
  moveLeft: ['KeyA', 'ArrowLeft'],
  moveRight: ['KeyD', 'ArrowRight'],
  interact: ['KeyE', 'Space'],
  restart: ['KeyR'],
  pause: ['KeyP'],
  toggleFps: ['KeyF', 'Backquote'],
  toggleHitboxes: ['KeyH'],
  toggleMute: ['KeyM'],
  debugNextLevel: ['KeyN'],
  debugClearAll: ['KeyC'],
  debugSlowTime: ['KeyT'],
});

const PREVENT_DEFAULT_CODES = new Set([
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Space',
]);

/**
 * Checks whether an event target is a text-entry element that should keep focus.
 * @param {EventTarget|null} target - Event target node.
 * @returns {boolean} True when typing into an editable control.
 */
function isEditableTarget(target) {
  if (!target || typeof target.tagName !== 'string') {
    return false;
  }
  const tag = target.tagName.toUpperCase();
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || Boolean(target.isContentEditable);
}

/**
 * Creates a keyboard and mouse manager bound to the game canvas and window.
 * Call beginFrame() before reading frame input and endFrame() after update().
 * @param {HTMLCanvasElement} canvas - Target game canvas element.
 * @param {object} [bindings=ACTION_BINDINGS] - Action-to-key-code map.
 * @returns {object} Input manager API.
 */
export function createInputManager(canvas, bindings = ACTION_BINDINGS) {
  const heldKeys = new Set();
  const queuedKeyPresses = new Set();
  const queuedKeyReleases = new Set();
  const frameKeyPresses = new Set();
  const frameKeyReleases = new Set();

  const heldMouseButtons = new Set();
  const queuedMousePresses = new Set();
  const queuedMouseReleases = new Set();
  const frameMousePresses = new Set();
  const frameMouseReleases = new Set();

  const mouse = {
    x: 0,
    y: 0,
    inside: false,
    leftDown: false,
    rightDown: false,
    leftJustPressed: false,
    rightJustPressed: false,
    leftJustReleased: false,
    rightJustReleased: false,
  };

  function syncMouseFlags() {
    mouse.leftDown = heldMouseButtons.has(0);
    mouse.rightDown = heldMouseButtons.has(2);
    mouse.leftJustPressed = frameMousePresses.has(0);
    mouse.rightJustPressed = frameMousePresses.has(2);
    mouse.leftJustReleased = frameMouseReleases.has(0);
    mouse.rightJustReleased = frameMouseReleases.has(2);
  }

  function updateMouseCoords(event) {
    if (!canvas || typeof canvas.getBoundingClientRect !== 'function') {
      return;
    }

    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return;
    }

    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const rawX = (event.clientX - rect.left) * scaleX;
    const rawY = (event.clientY - rect.top) * scaleY;

    mouse.x = Math.max(0, Math.min(canvas.width, Math.round(rawX)));
    mouse.y = Math.max(0, Math.min(canvas.height, Math.round(rawY)));
    mouse.inside =
      rawX >= 0 && rawX <= canvas.width && rawY >= 0 && rawY <= canvas.height;
  }

  function onKeyDown(event) {
    if (isEditableTarget(event.target)) {
      return;
    }

    if (event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }

    const code = event.code;
    if (PREVENT_DEFAULT_CODES.has(code) && typeof event.preventDefault === 'function') {
      event.preventDefault();
    }

    if (event.repeat) {
      return;
    }

    // Only enqueue "just pressed" on an actual up -> down transition
    if (!heldKeys.has(code)) {
      heldKeys.add(code);
      queuedKeyPresses.add(code);
    }
  }

  function onKeyUp(event) {
    const code = event.code;
    if (heldKeys.has(code)) {
      heldKeys.delete(code);
      queuedKeyReleases.add(code);
    }
  }

  function onMouseDown(event) {
    updateMouseCoords(event);
    const button = event.button ?? 0;

    if (!heldMouseButtons.has(button)) {
      heldMouseButtons.add(button);
      queuedMousePresses.add(button);
    }
  }

  function onMouseMove(event) {
    updateMouseCoords(event);
  }

  function onMouseUp(event) {
    updateMouseCoords(event);
    const button = event.button ?? 0;

    if (heldMouseButtons.has(button)) {
      heldMouseButtons.delete(button);
      queuedMouseReleases.add(button);
    }
  }

  function onMouseLeave() {
    mouse.inside = false;
  }

  function resetHeldInputs() {
    heldKeys.clear();
    queuedKeyPresses.clear();
    queuedKeyReleases.clear();
    heldMouseButtons.clear();
    queuedMousePresses.clear();
    queuedMouseReleases.clear();
    syncMouseFlags();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('mousemove', onMouseMove);
  window.addEventListener('mouseup', onMouseUp);
  window.addEventListener('blur', resetHeldInputs);

  if (canvas) {
    canvas.addEventListener('mousedown', onMouseDown);
    canvas.addEventListener('mouseleave', onMouseLeave);
  }

  /**
   * Promotes queued between-frame events into the active frame's just-pressed sets.
   */
  function beginFrame() {
    frameKeyPresses.clear();
    frameKeyReleases.clear();
    for (const code of queuedKeyPresses) {
      frameKeyPresses.add(code);
    }
    for (const code of queuedKeyReleases) {
      frameKeyReleases.add(code);
    }
    queuedKeyPresses.clear();
    queuedKeyReleases.clear();

    frameMousePresses.clear();
    frameMouseReleases.clear();
    for (const button of queuedMousePresses) {
      frameMousePresses.add(button);
    }
    for (const button of queuedMouseReleases) {
      frameMouseReleases.add(button);
    }
    queuedMousePresses.clear();
    queuedMouseReleases.clear();

    syncMouseFlags();
  }

  /**
   * Clears single-frame edge flags after all frame consumers have read input.
   */
  function endFrame() {
    frameKeyPresses.clear();
    frameKeyReleases.clear();
    frameMousePresses.clear();
    frameMouseReleases.clear();
    syncMouseFlags();
  }

  /**
   * Returns true while a specific physical key code is held down.
   * @param {string} code - KeyboardEvent.code value (e.g. 'KeyW', 'Space').
   * @returns {boolean}
   */
  function isKeyDown(code) {
    return heldKeys.has(code);
  }

  /**
   * Returns true only on the single frame a key transitioned from up to down.
   * @param {string} code - KeyboardEvent.code value.
   * @returns {boolean}
   */
  function wasKeyJustPressed(code) {
    return frameKeyPresses.has(code);
  }

  /**
   * Returns true only on the single frame a key transitioned from down to up.
   * @param {string} code - KeyboardEvent.code value.
   * @returns {boolean}
   */
  function wasKeyJustReleased(code) {
    return frameKeyReleases.has(code);
  }

  /**
   * Returns true while any key mapped to the logical action is held.
   * @param {string} action - Key from ACTION_BINDINGS.
   * @returns {boolean}
   */
  function isActionDown(action) {
    const codes = bindings[action];
    if (!codes) {
      return false;
    }
    return codes.some((code) => heldKeys.has(code));
  }

  /**
   * Returns true on the single frame any key mapped to the action was pressed.
   * @param {string} action - Key from ACTION_BINDINGS.
   * @returns {boolean}
   */
  function wasActionJustPressed(action) {
    const codes = bindings[action];
    if (!codes) {
      return false;
    }
    return codes.some((code) => frameKeyPresses.has(code));
  }

  /**
   * Returns true while the specified mouse button (0=left, 1=middle, 2=right) is held.
   * @param {number} [button=0] - Mouse button index.
   * @returns {boolean}
   */
  function isMouseDown(button = 0) {
    return heldMouseButtons.has(button);
  }

  /**
   * Returns true on the single frame the specified mouse button was pressed.
   * @param {number} [button=0] - Mouse button index.
   * @returns {boolean}
   */
  function wasMouseJustPressed(button = 0) {
    return frameMousePresses.has(button);
  }

  /**
   * Returns true on the single frame the specified mouse button was released.
   * @param {number} [button=0] - Mouse button index.
   * @returns {boolean}
   */
  function wasMouseJustReleased(button = 0) {
    return frameMouseReleases.has(button);
  }

  /**
   * Computes a normalized 2D movement vector from WASD and Arrow keys.
   * @returns {{ x: number, y: number }} Unit-length (or zero) movement direction.
   */
  function getMoveVector() {
    let x = 0;
    let y = 0;

    if (isActionDown('moveLeft')) {
      x -= 1;
    }
    if (isActionDown('moveRight')) {
      x += 1;
    }
    if (isActionDown('moveUp')) {
      y -= 1;
    }
    if (isActionDown('moveDown')) {
      y += 1;
    }

    if (x !== 0 && y !== 0) {
      const invSqrt2 = Math.SQRT1_2;
      x *= invSqrt2;
      y *= invSqrt2;
    }

    return { x, y };
  }

  /**
   * Detaches all window and canvas listeners cleanly.
   */
  function destroy() {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('mousemove', onMouseMove);
    window.removeEventListener('mouseup', onMouseUp);
    window.removeEventListener('blur', resetHeldInputs);

    if (canvas) {
      canvas.removeEventListener('mousedown', onMouseDown);
      canvas.removeEventListener('mouseleave', onMouseLeave);
    }

    resetHeldInputs();
    endFrame();
  }

  return {
    mouse,
    beginFrame,
    endFrame,
    isKeyDown,
    wasKeyJustPressed,
    wasKeyJustReleased,
    isActionDown,
    wasActionJustPressed,
    isMouseDown,
    wasMouseJustPressed,
    wasMouseJustReleased,
    getMoveVector,
    resetHeldInputs,
    destroy,
  };
}
