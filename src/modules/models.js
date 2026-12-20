// .glb hook: content/models/<naam>.js bana do (example: content/models/_example.js), model aate hi
// procedural body ki jagah dikhne lagta hai. Koi model nahi => ye module kuch nahi karta (zero cost).
import { registry } from '../core/Registry.js';

export default {
  id: 'models',
  order: 80,
  updateIn: ['playing'],

  init(game) {
    this.game = game;
    this.defs = registry.all('models');
    this.cache = new Map();
    this.loading = new Set();
    this.libs = null;
  },

  async _libs() {
    if (!this.libs) {
      this.libs = Promise.all([
        import('three/addons/loaders/GLTFLoader.js'),
        import('three/addons/utils/SkeletonUtils.js')
      ]).then(([g, s]) => ({ loader: new g.GLTFLoader(), clone: s.clone }));
    }
    return this.libs;
  },

  async _load(def) {
    if (this.loading.has(def.url)) return;
    this.loading.add(def.url);
    try {
      const { loader } = await this._libs();
      const url = `${import.meta.env.BASE_URL}${def.url}`;
      const gltf = await loader.loadAsync(url);
      this.cache.set(def.url, gltf.scene);
    } catch (err) {
      console.warn(`[models] ${def.url} load nahi hua`, err);
      this.cache.set(def.url, null);
    }
  },

  async _apply(target, holder, def) {
    const src = this.cache.get(def.url);
    if (!src) return;
    const { clone } = await this._libs();
    const m = clone(src);
    m.scale.setScalar(def.scale ?? 1);
    m.position.y = def.y ?? 0;
    m.rotation.y = def.rotY ?? 0;
    m.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    for (const c of holder.children) c.visible = false;
    holder.add(m);
  },

  update(dt, game) {
    if (!this.defs.length) return;
    for (const def of this.defs) {
      if (!this.cache.has(def.url)) { this._load(def); continue; }
      if (!this.cache.get(def.url)) continue;
      if (def.target === 'player') {
        const p = game.player;
        if (p && !p._glb) { p._glb = true; this._apply(p, p.group, def); }
      } else {
        for (const e of game.enemies) {
          if (e.def && e.def.id === def.id && !e._glb && e.model) { e._glb = true; this._apply(e, e.model, def); }
        }
      }
    }
  }
};
