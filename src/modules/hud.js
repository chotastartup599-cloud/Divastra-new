import '../styles/hud.css';
import * as THREE from 'three';
import { registry } from '../core/Registry.js';
import { h } from '../ui/dom.js';

const _v = new THREE.Vector3();
const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;
const MAX_NUMS = 24;

// In-game HUD: HP/Energy, wave/score, crosshair + lock box, cooldown slots, damage numbers.
export default {
  id: 'hud',
  order: 60,

  init(game) {
    this.hpFill = h('i');
    this.enFill = h('i');
    this.elem = h('div', { class: 'hud-elem' });
    this.wave = h('div', { class: 'hud-pill' });
    this.score = h('div', { class: 'hud-pill score' });
    this.cross = h('div', { class: 'hud-cross' });
    this.lockLabel = h('span');
    this.lock = h('div', { class: 'hud-lock hidden' }, this.lockLabel);
    this.vignette = h('div', { class: 'hud-vignette' });

    this.slots = {};
    const mk = (key, cls, label, hint) => {
      const fill = h('em');
      this.slots[key] = fill;
      return h('div', { class: `hud-slot ${cls}` }, h('span', null, label), h('small', null, hint), fill);
    };

    this.root = h(
      'div',
      { class: 'hud-root' },
      this.vignette,
      h('div', { class: 'hud-top' },
        h('div', { class: 'hud-bar hp' }, this.hpFill, h('b', null, 'HP')),
        h('div', { class: 'hud-bar en' }, this.enFill, h('b', null, 'ENERGY')),
        this.elem),
      h('div', { class: 'hud-center' }, this.wave, this.score),
      this.cross,
      this.lock,
      h('div', { class: 'hud-abil' },
        mk('attack', 'atk', 'ATK', 'LMB / F'),
        mk('shadow', 'shd', 'SHD', 'RMB / Q'),
        mk('teleport', 'tp', 'TP', 'T'))
    );
    game.ui.addHud(this.root);

    this.nums = [];
    game.bus.on('damage', (e) => this._addNum(game, e));
    this.cache = {};
  },

  _addNum(game, e) {
    if (!e.pos) return;
    let n;
    if (this.nums.length >= MAX_NUMS) {
      n = this.nums.shift();
    } else {
      n = { el: h('div', { class: 'hud-num' }) };
      this.root.appendChild(n.el);
    }
    n.el.textContent = String(Math.round(e.amount));
    n.el.className = `hud-num${e.crit ? ' crit' : ''}`;
    n.el.style.color = hex(e.color ?? 0xffffff);
    n.pos = new THREE.Vector3().copy(e.pos);
    n.pos.y += 0.8;
    n.pos.x += (Math.random() - 0.5) * 0.6;
    n.age = 0;
    n.life = e.crit ? 1 : 0.7;
    this.nums.push(n);
  },

  _setText(key, el, text) {
    if (this.cache[key] !== text) {
      el.textContent = text;
      this.cache[key] = text;
    }
  },

  onReset() {
    for (const n of this.nums) n.el.remove();
    this.nums.length = 0;
  },

  update(dt, game) {
    const p = game.player;
    if (!p) return;
    const cam = game.camera;
    const W = window.innerWidth;
    const H = window.innerHeight;

    this.hpFill.style.transform = `scaleX(${Math.max(0, p.hp / p.maxHp)})`;
    this.enFill.style.transform = `scaleX(${Math.max(0, p.energy / p.maxEnergy)})`;
    this.vignette.classList.toggle('low', p.hp / p.maxHp < 0.3);

    const el = registry.get('elements', game.loadout.element);
    if (el) {
      this._setText('elem', this.elem, `${el.name.toUpperCase()} • ${(game.loadout.attack || '').toUpperCase()}`);
      this.elem.style.color = hex(el.color);
      this.elem.style.borderColor = hex(el.color);
    }
    this._setText('wave', this.wave, game.run.wave > 0 ? `WAVE ${game.run.wave}` : 'TRAINING');
    this._setText('score', this.score, `SCORE ${game.run.score}`);

    // cooldowns (PC slots + touch buttons)
    for (const key of ['attack', 'shadow', 'teleport']) {
      const c = game.cd[key];
      const ratio = c.t > 0 ? Math.min(1, c.t / Math.max(0.01, c.max)) : 0;
      this.slots[key].style.height = `${ratio * 100}%`;
      game.touch.setCooldown(key, ratio);
    }

    // lock box
    const t = game.aim.target;
    this.cross.classList.toggle('locked', !!t);
    if (t && t.alive) {
      const center = t.getAimCenter();
      _v.copy(center).project(cam);
      if (_v.z < 1 && _v.z > -1) {
        const dist = center.distanceTo(cam.position);
        const pxPerUnit = H / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2));
        const size = THREE.MathUtils.clamp((t.getHitRadius() / Math.max(dist, 1)) * pxPerUnit * 2.7, 44, 240);
        this.lock.classList.remove('hidden');
        this.lock.style.left = `${(_v.x * 0.5 + 0.5) * W}px`;
        this.lock.style.top = `${(-_v.y * 0.5 + 0.5) * H}px`;
        this.lock.style.width = `${size}px`;
        this.lock.style.height = `${size}px`;
        this._setText('lock', this.lockLabel, 'LOCK');
      } else {
        this.lock.classList.add('hidden');
      }
    } else {
      this.lock.classList.add('hidden');
    }

    // floating damage numbers
    for (let i = this.nums.length - 1; i >= 0; i--) {
      const n = this.nums[i];
      n.age += dt;
      if (n.age >= n.life) {
        n.el.remove();
        this.nums.splice(i, 1);
        continue;
      }
      n.pos.y += dt * 1.6;
      _v.copy(n.pos).project(cam);
      if (_v.z > 1) {
        n.el.style.opacity = '0';
        continue;
      }
      n.el.style.left = `${(_v.x * 0.5 + 0.5) * W}px`;
      n.el.style.top = `${(-_v.y * 0.5 + 0.5) * H}px`;
      n.el.style.opacity = String(1 - n.age / n.life);
    }
  }
};
