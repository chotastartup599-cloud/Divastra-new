import './touch.css';
import { CONFIG } from '../core/Config.js';
import { h } from './dom.js';

const JOY_RADIUS = 56;
const DEADZONE = 0.12;

// Mobile controls: floating joystick (left), camera drag (right), action buttons, pause button.
// Sirf touch mode + 'playing' state me dikhte hain. InputSystem me data feed karte hain.
export class TouchControls {
  constructor(game, parent) {
    this.game = game;
    this.input = game.input;
    this.scale = game.settings.touchScale || 1;
    this.buttons = new Map();

    this.joyId = null;
    this.lookId = null;
    this.joyOrigin = { x: 0, y: 0 };
    this.lookLast = { x: 0, y: 0 };

    this.root = h('div', { class: 'touch-root hidden' });
    this.zoneMove = h('div', { class: 'touch-zone zone-move' });
    this.zoneLook = h('div', { class: 'touch-zone zone-look' });
    this.joyKnob = h('div', { class: 'joy-knob' });
    this.joyBase = h('div', { class: 'joy-base hidden' }, this.joyKnob);
    this.pauseBtn = h('div', { class: 'touch-pause' }, 'II');

    this.root.append(this.zoneMove, this.zoneLook, this.joyBase, this.pauseBtn);
    this._buildButtons();
    parent.appendChild(this.root);

    this._bindMove();
    this._bindLook();
    this.pauseBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.game.pause();
    });

    this.applyScale();
    this.refresh();

    const bus = game.bus;
    bus.on('state', () => this.refresh());
    bus.on('input:mode', () => this.refresh());
    bus.on('input:actionVisible', () => this.refresh());
    bus.on('settings', ({ key }) => {
      if (key === 'touchScale') this.applyScale();
    });
  }

  _buildButtons() {
    for (const def of CONFIG.CONTROLS.TOUCH_BUTTONS) {
      const el = h(
        'div',
        { class: `touch-btn btn-${def.action}`, 'data-action': def.action },
        h('span', { class: 'lbl' }, def.label)
      );
      const down = (e) => {
        e.preventDefault();
        try { el.setPointerCapture?.(e.pointerId); } catch (_) {}
        el.classList.add('down');
        this.input.setVirtual(def.action, true);
      };
      const up = () => {
        el.classList.remove('down');
        this.input.setVirtual(def.action, false);
      };
      el.addEventListener('pointerdown', down);
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
      el.addEventListener('lostpointercapture', up);
      el.addEventListener('contextmenu', (e) => e.preventDefault());
      this.root.appendChild(el);
      this.buttons.set(def.action, { el, def });
    }
  }

  _bindMove() {
    const z = this.zoneMove;
    z.addEventListener('pointerdown', (e) => {
      if (this.joyId !== null) return;
      e.preventDefault();
      this.joyId = e.pointerId;
      try { z.setPointerCapture(e.pointerId); } catch (_) {}
      this.joyOrigin = { x: e.clientX, y: e.clientY };
      this.joyBase.style.left = `${e.clientX}px`;
      this.joyBase.style.top = `${e.clientY}px`;
      this.joyBase.classList.remove('hidden');
      this._moveJoy(e);
    });
    z.addEventListener('pointermove', (e) => {
      if (e.pointerId === this.joyId) this._moveJoy(e);
    });
    const end = (e) => {
      if (e.pointerId !== this.joyId) return;
      this._resetJoy();
    };
    z.addEventListener('pointerup', end);
    z.addEventListener('pointercancel', end);
    z.addEventListener('lostpointercapture', end);
  }

  _moveJoy(e) {
    const R = JOY_RADIUS * this.scale;
    let dx = e.clientX - this.joyOrigin.x;
    let dy = e.clientY - this.joyOrigin.y;
    const len = Math.hypot(dx, dy);
    if (len > R) {
      dx *= R / len;
      dy *= R / len;
    }
    this.joyKnob.style.transform = `translate(-50%, -50%) translate(${dx}px, ${dy}px)`;

    let nx = dx / R;
    let ny = -dy / R;
    const mag = Math.hypot(nx, ny);
    if (mag < DEADZONE) {
      nx = 0;
      ny = 0;
    } else {
      const adj = (Math.min(1, mag) - DEADZONE) / (1 - DEADZONE);
      nx = (nx / mag) * adj;
      ny = (ny / mag) * adj;
    }
    this.input.setTouchMove(nx, ny);
  }

  _resetJoy() {
    this.joyId = null;
    this.joyBase.classList.add('hidden');
    this.joyKnob.style.transform = 'translate(-50%, -50%)';
    this.input.setTouchMove(0, 0);
  }

  _bindLook() {
    const z = this.zoneLook;
    z.addEventListener('pointerdown', (e) => {
      if (this.lookId !== null) return;
      e.preventDefault();
      this.lookId = e.pointerId;
      try { z.setPointerCapture(e.pointerId); } catch (_) {}
      this.lookLast = { x: e.clientX, y: e.clientY };
    });
    z.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.lookId) return;
      this.input.addTouchLook(e.clientX - this.lookLast.x, e.clientY - this.lookLast.y);
      this.lookLast = { x: e.clientX, y: e.clientY };
    });
    const end = (e) => {
      if (e.pointerId === this.lookId) this.lookId = null;
    };
    z.addEventListener('pointerup', end);
    z.addEventListener('pointercancel', end);
    z.addEventListener('lostpointercapture', end);
  }

  applyScale() {
    this.scale = this.game.settings.touchScale || 1;
    const s = this.scale;
    for (const { el, def } of this.buttons.values()) {
      el.style.width = `${def.size * s}px`;
      el.style.height = `${def.size * s}px`;
      el.style.right = `calc(env(safe-area-inset-right, 0px) + ${def.right * s}px)`;
      el.style.bottom = `calc(env(safe-area-inset-bottom, 0px) + ${def.bottom * s}px)`;
    }
    this.joyBase.style.setProperty('--ts', String(s));
  }

  refresh() {
    const show = this.input.touchMode && this.game.state === 'playing';
    this.root.classList.toggle('hidden', !show);
    for (const { el, def } of this.buttons.values()) {
      el.classList.toggle('hidden', !this.input.isActionVisible(def.action));
    }
    if (!show) {
      this.input.releaseVirtuals();
      for (const { el } of this.buttons.values()) el.classList.remove('down');
      this._resetJoy();
      this.lookId = null;
    }
  }

  // HUD / modules cooldown ring dikha sakte hain: game.touch.setCooldown('shadow', 0.4)  (0 = ready, 1 = full cooldown)
  setCooldown(action, ratio) {
    const b = this.buttons.get(action);
    if (b) b.el.style.setProperty('--cd', String(Math.max(0, Math.min(1, ratio))));
  }

  setLabel(action, text) {
    const b = this.buttons.get(action);
    if (b) b.el.firstChild.textContent = text;
  }
}
