// Auto-register content: src/content/<kind>/<id>.js  (export default { id, ... })
// Naya element/boon/enemy chahiye? Bas nayi file daalo, kisi purani file ko mat chhedo.
// '_' se shuru hone wali files (helpers) ignore hoti hain.

const files = import.meta.glob('../content/**/*.js', { eager: true });

class Registry {
  constructor() {
    this.kinds = new Map();
    this._load();
  }

  _load() {
    for (const [path, mod] of Object.entries(files)) {
      const m = path.match(/\.\.\/content\/([^/]+)\/(.+)\.js$/);
      if (!m) continue;
      const kind = m[1];
      const fileName = m[2].split('/').pop();
      if (fileName.startsWith('_')) continue;
      const def = mod.default;
      if (!def) continue;
      if (Array.isArray(def)) {
        for (const d of def) this.register(kind, d);
      } else {
        this.register(kind, def, fileName);
      }
    }
  }

  register(kind, def, fallbackId = null) {
    if (!def) return null;
    if (!def.id) def.id = fallbackId;
    if (!def.id) {
      console.warn(`[Registry] ${kind}: definition without id skipped`);
      return null;
    }
    if (!this.kinds.has(kind)) this.kinds.set(kind, new Map());
    const bucket = this.kinds.get(kind);
    if (bucket.has(def.id)) console.warn(`[Registry] duplicate ${kind}:${def.id} (overwritten)`);
    bucket.set(def.id, def);
    return def;
  }

  has(kind, id) {
    return !!this.kinds.get(kind)?.has(id);
  }

  get(kind, id) {
    return this.kinds.get(kind)?.get(id) || null;
  }

  all(kind) {
    const bucket = this.kinds.get(kind);
    if (!bucket) return [];
    return [...bucket.values()].sort(
      (a, b) => (a.order ?? 50) - (b.order ?? 50) || String(a.id).localeCompare(String(b.id))
    );
  }

  ids(kind) {
    return this.all(kind).map((d) => d.id);
  }

  kindsList() {
    return [...this.kinds.keys()];
  }
}

export const registry = new Registry();
