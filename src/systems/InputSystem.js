import { CONFIG } from '../core/Config.js';

// Unified input: keyboard + mouse + touch (TouchControls isko feed karta hai).
// Gameplay code sirf actions poochta hai: attack, shadow, teleport, jump, special, interact, pause.
//   input.move        -> {x, y}  (x right, y forward), -1..1
//   input.consumeLook() -> {x, y} radians (sensitivity laga hua)
//   input.isDown('attack') / input.pressed('shadow') / input.released('attack')
export class InputSystem {
  static detectCoarse() {
    try {
      return window.matchMedia('(pointer: coarse)').matches;
    } catch (_) {
      return false;
    }
  }

  constructor(dom, settings, bus) {
    this.dom = dom;
    this.settings = settings;
    this.bus = bus;

    this.isCoarse = InputSystem.detectCoarse();
    this.touchMode = false;
    this.active = false;       // sirf 'playing' state me true
    this.locked = false;
    this.requireLock = true;
    this.onLockChange = null;

    this.keys = new Set();
    this.mouseHeld = {};
    this.virtual = {};
    this._pressed = new Set();
    this._released = new Set();

    this._move = { x: 0, y: 0 };
    this._touchMove = { x: 0, y: 0 };
    this._lookMouse = { x: 0, y: 0 };
    this._lookTouch = { x: 0, y: 0 };
    this._lookOut = { x: 0, y: 0 };

    this._hidden = new Set(
      CONFIG.CONTROLS.TOUCH_BUTTONS.filter((b) => b.defaultHidden).map((b) => b.action)
    );

    this.actionCodes = {};
    this.codeToAction = new Map();
    for (const [action, codes] of Object.entries(CONFIG.CONTROLS.KEYS)) {
      this.actionCodes[action] = codes;
      for (const c of codes) this.codeToAction.set(c, action);
    }

    this._bind();
  }

  _typing() {
    const el = document.activeElement;
    return !!el && (el.tagName === 'INPUT' || el.tagName === 'SELECT' || el.tagName === 'TEXTAREA');
  }

  _press(a) { this._pressed.add(a); }
  _release(a) { this._released.add(a); }

  _bind() {
    window.addEventListener('keydown', (e) => {
      if (this._typing()) return;
      const wasDown = this.keys.has(e.code);
      this.keys.add(e.code);
      if (this.active && ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) {
        e.preventDefault();
      }
      if (!wasDown && !e.repeat) {
        const a = this.codeToAction.get(e.code);
        if (a) this._press(a);
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      const a = this.codeToAction.get(e.code);
      if (a) this._release(a);
    });

    window.addEventListener('blur', () => this.releaseAll());

    this.dom.addEventListener('contextmenu', (e) => e.preventDefault());

    window.addEventListener('mousedown', (e) => {
      if (!this.active || this.touchMode) return;
      if (e.target !== this.dom) return;
      if (this.requireLock && !this.locked) return;
      const a = CONFIG.CONTROLS.MOUSE[e.button];
      if (a) {
        this.mouseHeld[a] = true;
        this._press(a);
      }
    });

    window.addEventListener('mouseup', (e) => {
      const a = CONFIG.CONTROLS.MOUSE[e.button];
      if (a && this.mouseHeld[a]) {
        this.mouseHeld[a] = false;
        this._release(a);
      }
    });

    document.addEventListener('mousemove', (e) => {
      if (document.pointerLockElement === this.dom) {
        this._lookMouse.x += e.movementX || 0;
        this._lookMouse.y += e.movementY || 0;
      }
    });

    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === this.dom;
      if (!this.locked) {
        for (const a of Object.keys(this.mouseHeld)) this.mouseHeld[a] = false;
      }
      this.onLockChange?.(this.locked);
    });
  }

  // ---------- pointer lock ----------

  lock() {
    if (this.touchMode) return;
    try {
      const p = this.dom.requestPointerLock?.();
      if (p && p.catch) p.catch(() => {});
    } catch (_) {}
  }

  unlock() {
    try {
      if (document.pointerLockElement) document.exitPointerLock?.();
    } catch (_) {}
  }

  // ---------- queries ----------

  isDown(action) {
    if (this.virtual[action] || this.mouseHeld[action]) return true;
    const codes = this.actionCodes[action];
    if (codes) {
      for (const c of codes) if (this.keys.has(c)) return true;
    }
    return false;
  }

  pressed(action) { return this._pressed.has(action); }
  released(action) { return this._released.has(action); }

  get move() {
    const K = CONFIG.CONTROLS.MOVE_KEYS;
    const any = (codes) => codes.some((c) => this.keys.has(c));
    let x = (any(K.right) ? 1 : 0) - (any(K.left) ? 1 : 0);
    let y = (any(K.forward) ? 1 : 0) - (any(K.back) ? 1 : 0);
    x += this._touchMove.x;
    y += this._touchMove.y;
    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    this._move.x = x;
    this._move.y = y;
    return this._move;
  }

  consumeLook() {
    const L = CONFIG.CONTROLS.LOOK;
    const s = this.settings.sensitivity ?? 1;
    this._lookOut.x = (this._lookMouse.x * L.MOUSE + this._lookTouch.x * L.TOUCH) * s;
    this._lookOut.y = (this._lookMouse.y * L.MOUSE + this._lookTouch.y * L.TOUCH) * s;
    this._lookMouse.x = this._lookMouse.y = 0;
    this._lookTouch.x = this._lookTouch.y = 0;
    return this._lookOut;
  }

  endFrame() {
    this._pressed.clear();
    this._released.clear();
  }

  // ---------- touch feed (TouchControls use karta hai) ----------

  setTouchMove(x, y) {
    this._touchMove.x = x;
    this._touchMove.y = y;
  }

  addTouchLook(dx, dy) {
    this._lookTouch.x += dx;
    this._lookTouch.y += dy;
  }

  setVirtual(action, down) {
    const was = !!this.virtual[action];
    this.virtual[action] = !!down;
    if (down && !was) this._press(action);
    if (!down && was) this._release(action);
  }

  releaseVirtuals() {
    for (const a of Object.keys(this.virtual)) {
      if (this.virtual[a]) this.setVirtual(a, false);
    }
    this.setTouchMove(0, 0);
  }

  releaseAll() {
    this.keys.clear();
    for (const a of Object.keys(this.mouseHeld)) this.mouseHeld[a] = false;
    this.releaseVirtuals();
  }

  // Mobile button show/hide (jaise 'interact' sirf car ke paas)
  setActionVisible(action, visible) {
    const had = this._hidden.has(action);
    if (visible) this._hidden.delete(action);
    else this._hidden.add(action);
    if (had === visible) this.bus?.emit('input:actionVisible', { action, visible });
  }

  isActionVisible(action) {
    return !this._hidden.has(action);
  }
}
