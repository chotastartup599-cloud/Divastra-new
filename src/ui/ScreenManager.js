import './ui.css';
import { h, clear } from './dom.js';

// Har file src/ui/screens/*.js ek screen hai:
//   export default {
//     id: 'menu',
//     layer: 'main' | 'modal',       // main = ek time pe ek, modal = upar stack hota hai
//     state: 'menu',                  // (optional) is game state pe automatically khulega
//     menuEntry:     { label, order, visible?(game) },  // main menu me button
//     pauseEntry:    { ... },                            // pause menu me button
//     gameoverEntry: { ... },                            // game over me button
//     build({ game, ui, el, h }) -> HTMLElement,         // sirf pehli baar
//     show({ game, ui, el, h }, payload), hide(ctx)
//   }
const screenFiles = import.meta.glob('./screens/*.js', { eager: true });

const HUD_STATES = ['playing', 'paused', 'wavebreak'];

export class ScreenManager {
  constructor(game) {
    this.game = game;
    this.screens = new Map();
    this._z = 0;

    this.hudLayer = h('div', { class: 'hud-layer hidden' });
    this.screenLayer = h('div', { class: 'screen-layer' });
    this.flashEl = h('div', { class: 'flash-layer' });
    this.bannerLayer = h('div', { class: 'banner-layer' });
    this.toastLayer = h('div', { class: 'toast-layer' });
    this.rotateHint = h(
      'div',
      { class: 'rotate-hint' },
      h('div', { class: 'rot-icon' }, '⟲'),
      h('div', null, 'Please rotate your device'),
      h('small', null, 'Divastra landscape mode me chalta hai')
    );

    this.root = h(
      'div',
      { id: 'ui-root', class: 'ui-root' },
      this.hudLayer,
      this.screenLayer,
      this.flashEl,
      this.bannerLayer,
      this.toastLayer,
      this.rotateHint
    );
    document.body.appendChild(this.root);
  }

  init() {
    for (const mod of Object.values(screenFiles)) {
      const def = mod.default;
      if (!def || !def.id) continue;
      this.screens.set(def.id, def);
    }
    this.game.bus.on('state', ({ state, payload }) => this._onState(state, payload));
  }

  _ctx(s) {
    if (!s._ctx) s._ctx = { game: this.game, ui: this, el: s.el, h };
    return s._ctx;
  }

  _isMain(s) {
    return (s.layer || 'main') === 'main';
  }

  show(id, payload) {
    const s = this.screens.get(id);
    if (!s) return;
    if (!s.el) {
      s.el = h('section', {
        class: `screen ${this._isMain(s) ? 'main' : 'modal'} screen-${id} hidden`,
        'data-screen': id
      });
      const content = s.build?.(this._ctx(s));
      if (content) s.el.appendChild(content);
      this.screenLayer.appendChild(s.el);
    }
    if (this._isMain(s)) {
      for (const o of this.screens.values()) {
        if (o !== s && this._isMain(o) && o.open) this.hide(o.id);
      }
    } else {
      s.el.style.zIndex = String(31 + this._z++);
    }
    s.el.classList.remove('hidden');
    s.open = true;
    s.show?.(this._ctx(s), payload);
  }

  hide(id) {
    const s = this.screens.get(id);
    if (!s || !s.el || !s.open) return;
    s.el.classList.add('hidden');
    s.open = false;
    s.hide?.(this._ctx(s));
  }

  hideModals() {
    for (const s of this.screens.values()) {
      if (!this._isMain(s) && s.open) this.hide(s.id);
    }
  }

  hideMain() {
    for (const s of this.screens.values()) {
      if (this._isMain(s) && s.open) this.hide(s.id);
    }
  }

  _onState(state, payload) {
    this.hideModals();
    const target = [...this.screens.values()].find(
      (s) => this._isMain(s) && s.state && [].concat(s.state).includes(state)
    );
    if (target) this.show(target.id, payload);
    else this.hideMain();
    this.hudLayer.classList.toggle('hidden', !HUD_STATES.includes(state));
  }

  // kind = 'menuEntry' | 'pauseEntry' | 'gameoverEntry'
  entries(kind) {
    return [...this.screens.values()]
      .filter((s) => s[kind] && (!s[kind].visible || s[kind].visible(this.game)))
      .sort((a, b) => (a[kind].order ?? 50) - (b[kind].order ?? 50))
      .map((s) => ({ id: s.id, ...s[kind] }));
  }

  // ---------- widgets ----------

  addHud(el) {
    this.hudLayer.appendChild(el);
    return el;
  }

  button(label, onClick, cls = '') {
    return h(
      'button',
      {
        class: `btn ${cls}`.trim(),
        onclick: (e) => {
          this.game.bus.emit('ui:click', label);
          onClick?.(e);
        }
      },
      label
    );
  }

  flash(color = '#ffffff', ms = 120, opacity = 0.55) {
    const el = this.flashEl;
    el.style.transition = 'none';
    el.style.background = color;
    el.style.opacity = String(opacity);
    void el.offsetWidth;
    el.style.transition = `opacity ${ms}ms ease-out`;
    el.style.opacity = '0';
  }

  banner(text, sub = '', ms = 1400) {
    const el = h(
      'div',
      { class: 'banner', style: { '--ms': `${ms}ms` } },
      h('div', { class: 't' }, text),
      sub ? h('div', { class: 's' }, sub) : null
    );
    this.bannerLayer.appendChild(el);
    setTimeout(() => el.remove(), ms + 60);
  }

  toast(text, ms = 1800) {
    const el = h('div', { class: 'toast' }, text);
    this.toastLayer.appendChild(el);
    setTimeout(() => el.remove(), ms);
  }

  clear(el) {
    return clear(el);
  }
}
