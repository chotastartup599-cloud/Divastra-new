import '../styles/anime.css';
import * as THREE from 'three';
import { CONFIG } from '../core/Config.js';
import { registry } from '../core/Registry.js';
import { h } from '../ui/dom.js';

const hexs = (n) => `#${n.toString(16).padStart(6, '0')}`;

// Mandala texture (canvas pe ek baar bani): circles + hexagram + ticks
function mandalaTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext?.('2d');
  if (!g) return null;
  g.translate(128, 128);
  g.strokeStyle = '#fff';
  g.fillStyle = '#fff';
  const ring = (r, w) => { g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke(); };
  ring(122, 4); ring(110, 1.5); ring(70, 2); ring(34, 2);
  for (let i = 0; i < 36; i++) {
    g.save(); g.rotate((i / 36) * Math.PI * 2);
    g.fillRect(-1.5, -122, 3, i % 3 === 0 ? 16 : 8);
    g.restore();
  }
  const tri = (rot) => {
    g.lineWidth = 2.5; g.beginPath();
    for (let i = 0; i < 3; i++) {
      const a = rot + (i / 3) * Math.PI * 2;
      g.lineTo(Math.cos(a) * 100, Math.sin(a) * 100);
    }
    g.closePath(); g.stroke();
  };
  tri(-Math.PI / 2); tri(Math.PI / 2);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    g.beginPath(); g.arc(Math.cos(a) * 70, Math.sin(a) * 70, 5, 0, Math.PI * 2); g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Anime juice: mandala circles, signature-move popup, FOV punch.
//   game.fx.mandala(pos, color, size, life)   game.fx.signature(kind, sub?)   game.fx.kick(fovDegrees)
export default {
  id: 'animeFx',
  order: 37,
  updateIn: ['playing'],

  init(game) {
    this.tex = mandalaTexture();
    this.geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.pool = [];
    this.live = [];
    for (let i = 0; i < 4; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: this.tex, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false,
        blending: THREE.AdditiveBlending, side: THREE.DoubleSide
      });
      const mesh = new THREE.Mesh(this.geo, mat);
      mesh.visible = false;
      mesh.renderOrder = 5;
      game.scene.add(mesh);
      this.pool.push(mesh);
    }
    // charge mandala (player ke neeche, charge ke saath badhta hai)
    this.chargeMesh = this.pool.pop();
    this.kick = 0;
    this.sigT = 0;
    this.lastSig = -10;
    this.prevCharge = 0;

    this.sigTitle = h('b');
    this.sigSub = h('span');
    this.sig = h('div', { class: 'sig-pop hidden' }, this.sigTitle, this.sigSub);
    game.ui.addHud(this.sig);

    game.fx = {
      mandala: (pos, color, size = 6, life = 0.8) => this._spawn(pos, color, size, life),
      signature: (kind, sub = '') => this._signature(game, kind, sub),
      kick: (v) => { this.kick = Math.min(14, this.kick + v); }
    };

    game.bus.on('teleport', () => { this.kick += 6; });
    game.bus.on('shadow:cast', () => { this.kick += 4; this._signature(game, 'shadow'); });
    game.bus.on('reaction', ({ reaction }) => { this.kick += 2; this._spawn(game.player.position, reaction.color, 5, 0.6); });
    game.bus.on('enemy:die', ({ def }) => { if (def.boss) this.kick += 10; });

    // rocket (burst) signature: projectiles.spawn ko ek aur baar wrap
    const P = game.projectiles;
    const orig = P.spawn.bind(P);
    P.spawn = (o) => {
      if (o.owner !== 'enemy' && !o._extra && (o.explosion || 0) >= 4) {
        this.kick += 3;
        this._signature(game, 'burst');
      }
      return orig(o);
    };
  },

  _spawn(pos, color, size, life) {
    const mesh = this.pool.find((m) => !m.visible);
    if (!mesh) return;
    mesh.visible = true;
    mesh.material.color.setHex(color);
    mesh.position.set(pos.x, 0.07, pos.z);
    this.live.push({ mesh, t: 0, life, size, spin: (Math.random() < 0.5 ? 1 : -1) * 2.5 });
  },

  _signature(game, kind, sub = '') {
    if (kind !== 'mega' && game.elapsed - this.lastSig < 1.4) return; // spam rok
    this.lastSig = game.elapsed;
    const el = registry.get('elements', game.loadout.element);
    const def = registry.get('signatures', game.loadout.element);
    const name = def?.names?.[kind] || `${(el?.name || '').toUpperCase()} ${kind.toUpperCase()}`;
    this.sigTitle.textContent = name;
    this.sigSub.textContent = sub || (el ? el.name.toUpperCase() : '');
    const col = el ? hexs(el.color) : '#fff';
    this.sig.style.setProperty('--c', col);
    this.sig.classList.remove('hidden', 'go');
    void this.sig.offsetWidth;
    this.sig.classList.add('go');
    this.sigT = kind === 'mega' ? 1.6 : 1.1;
  },

  onReset() {
    for (const l of this.live) l.mesh.visible = false;
    this.live.length = 0;
    this.chargeMesh.visible = false;
    this.sig.classList.add('hidden');
    this.kick = 0;
    this.sigT = 0;
    this.lastSig = -10;
  },
  onRunStart() { this.onReset(); },
  onState(game, next) {
    if (next === 'menu' || next === 'gameover') this.chargeMesh.visible = false;
  },

  update(dt, game) {
    const p = game.player;
    const cam = game.camera;
    const elColor = registry.get('elements', game.loadout.element)?.color ?? 0xffffff;

    // signature timer
    if (this.sigT > 0) {
      this.sigT -= dt;
      if (this.sigT <= 0) this.sig.classList.add('hidden');
    }

    // charge mandala + orb full-release signature
    const ch = p?.charge || 0;
    const m = this.chargeMesh;
    if (ch > 0.04) {
      m.visible = true;
      m.material.color.setHex(elColor);
      m.material.opacity = 0.25 + ch * 0.7;
      m.position.set(p.position.x, 0.08, p.position.z);
      const s = 3 + ch * 4;
      m.scale.set(s, 1, s);
      m.rotation.y += dt * (1.5 + ch * 5);
      if (ch >= 1 && this.prevCharge < 1) { this.kick += 3; game.addShake(0.15); }
    } else if (m.visible) {
      m.visible = false;
    }
    if (this.prevCharge >= 0.95 && ch < 0.3 && game.loadout.attack === 'orb') {
      this._signature(game, 'charged');
      this._spawn(p.position, elColor, 7, 0.7);
      this.kick += 5;
    }
    this.prevCharge = ch;

    // one-shot mandalas
    for (let i = this.live.length - 1; i >= 0; i--) {
      const l = this.live[i];
      l.t += dt;
      const k = l.t / l.life;
      if (k >= 1) { l.mesh.visible = false; l.mesh.material.opacity = 0; this.live.splice(i, 1); continue; }
      const s = l.size * (0.3 + 0.7 * Math.min(1, k * 3));
      l.mesh.scale.set(s, 1, s);
      l.mesh.rotation.y += dt * l.spin;
      l.mesh.material.opacity = (1 - k) * 0.9;
    }

    // FOV punch (camera module ke baad chalta hai, uski fov ko override karta hai)
    this.kick *= Math.exp(-dt * 7);
    if (this.kick < 0.02) this.kick = 0;
    const base = CONFIG.CAMERA.FOV + ch * 7;
    const fov = base + this.kick;
    if (Math.abs(cam.fov - fov) > 0.02) {
      cam.fov = fov;
      cam.updateProjectionMatrix();
    }
  }
};
