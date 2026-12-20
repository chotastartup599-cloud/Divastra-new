import * as THREE from 'three';

// Pooled GPU particles (ek hi Points object, ek draw call, koi PointLight nahi).
// Mobile/integrated GPU ke liye bana hai. Additive glow => bloom ke saath badhiya dikhta hai.

const VERT = /* glsl */ `
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aAlpha;
  uniform float uScale;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vColor = aColor;
    vAlpha = aAlpha;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = max(1.0, aSize * uScale / max(0.1, -mv.z));
    gl_Position = projectionMatrix * mv;
  }
`;

const FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - vec2(0.5));
    float a = smoothstep(0.5, 0.0, d) * vAlpha;
    if (a < 0.01) discard;
    gl_FragColor = vec4(vColor, a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const _c = new THREE.Color();
const _d = new THREE.Vector3();
const _u = new THREE.Vector3();
const _v = new THREE.Vector3();
const _w = new THREE.Vector3();

export class ParticleSystem {
  constructor(scene, max = 2000) {
    this.max = max;
    this.budget = max;
    this.count = 0;

    this.pos = new Float32Array(max * 3);
    this.col = new Float32Array(max * 3);
    this.sizeA = new Float32Array(max);
    this.alphaA = new Float32Array(max);

    this.vel = new Float32Array(max * 3);
    this.life = new Float32Array(max);
    this.maxLife = new Float32Array(max);
    this.drag = new Float32Array(max);
    this.grav = new Float32Array(max);
    this.s0 = new Float32Array(max);
    this.s1 = new Float32Array(max);
    this.a0 = new Float32Array(max);

    const geo = new THREE.BufferGeometry();
    this.posAttr = new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage);
    this.colAttr = new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage);
    this.sizeAttr = new THREE.BufferAttribute(this.sizeA, 1).setUsage(THREE.DynamicDrawUsage);
    this.alphaAttr = new THREE.BufferAttribute(this.alphaA, 1).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', this.posAttr);
    geo.setAttribute('aColor', this.colAttr);
    geo.setAttribute('aSize', this.sizeAttr);
    geo.setAttribute('aAlpha', this.alphaAttr);
    geo.setDrawRange(0, 0);
    this.geo = geo;

    this.material = new THREE.ShaderMaterial({
      uniforms: { uScale: { value: 600 } },
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    this.points = new THREE.Points(geo, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 10;
    scene.add(this.points);
  }

  setViewport(pixelHeight, fovDeg) {
    this.material.uniforms.uScale.value = pixelHeight / (2 * Math.tan(THREE.MathUtils.degToRad(fovDeg) / 2));
  }

  setBudget(n) {
    this.budget = Math.max(0, Math.min(this.max, n | 0));
    if (this.count > this.budget) this.count = this.budget;
  }

  clear() {
    this.count = 0;
    this.geo.setDrawRange(0, 0);
  }

  emit(o) {
    if (this.count >= this.budget) return -1;
    const i = this.count++;
    const i3 = i * 3;
    const p = o.pos;
    this.pos[i3] = p.x;
    this.pos[i3 + 1] = p.y;
    this.pos[i3 + 2] = p.z;
    const v = o.vel;
    this.vel[i3] = v ? v.x : 0;
    this.vel[i3 + 1] = v ? v.y : 0;
    this.vel[i3 + 2] = v ? v.z : 0;
    _c.set(o.color ?? 0xffffff);
    this.col[i3] = _c.r;
    this.col[i3 + 1] = _c.g;
    this.col[i3 + 2] = _c.b;
    const life = o.life ?? 0.5;
    this.life[i] = life;
    this.maxLife[i] = life;
    this.drag[i] = o.drag ?? 0;
    this.grav[i] = o.gravity ?? 0;
    this.s0[i] = o.size ?? 0.3;
    this.s1[i] = o.sizeEnd ?? 0;
    this.a0[i] = o.alpha ?? 1;
    this.sizeA[i] = this.s0[i];
    this.alphaA[i] = this.a0[i];
    return i;
  }

  _copy(from, to) {
    const f3 = from * 3;
    const t3 = to * 3;
    for (let k = 0; k < 3; k++) {
      this.pos[t3 + k] = this.pos[f3 + k];
      this.col[t3 + k] = this.col[f3 + k];
      this.vel[t3 + k] = this.vel[f3 + k];
    }
    this.sizeA[to] = this.sizeA[from];
    this.alphaA[to] = this.alphaA[from];
    this.life[to] = this.life[from];
    this.maxLife[to] = this.maxLife[from];
    this.drag[to] = this.drag[from];
    this.grav[to] = this.grav[from];
    this.s0[to] = this.s0[from];
    this.s1[to] = this.s1[from];
    this.a0[to] = this.a0[from];
  }

  update(dt) {
    if (dt <= 0) return;
    let n = this.count;
    for (let i = 0; i < n; ) {
      this.life[i] -= dt;
      if (this.life[i] <= 0) {
        n--;
        if (i !== n) this._copy(n, i);
        continue;
      }
      const i3 = i * 3;
      const k = Math.max(0, 1 - this.drag[i] * dt);
      this.vel[i3] *= k;
      this.vel[i3 + 1] = this.vel[i3 + 1] * k - this.grav[i] * dt;
      this.vel[i3 + 2] *= k;
      this.pos[i3] += this.vel[i3] * dt;
      this.pos[i3 + 1] += this.vel[i3 + 1] * dt;
      this.pos[i3 + 2] += this.vel[i3 + 2] * dt;
      const t = 1 - this.life[i] / this.maxLife[i];
      this.sizeA[i] = this.s0[i] + (this.s1[i] - this.s0[i]) * t;
      this.alphaA[i] = this.a0[i] * (1 - t);
      i++;
    }
    this.count = n;
    this._upload();
  }

  _upload() {
    this.geo.setDrawRange(0, this.count);
    this.posAttr.needsUpdate = true;
    this.colAttr.needsUpdate = true;
    this.sizeAttr.needsUpdate = true;
    this.alphaAttr.needsUpdate = true;
  }

  // ---------- helpers ----------

  _randDir(out, dir, spread) {
    if (!dir || spread >= Math.PI) {
      const u = Math.random() * 2 - 1;
      const a = Math.random() * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      return out.set(s * Math.cos(a), u, s * Math.sin(a));
    }
    const cosT = 1 - Math.random() * (1 - Math.cos(spread));
    const sinT = Math.sqrt(1 - cosT * cosT);
    const a = Math.random() * Math.PI * 2;
    _w.copy(dir).normalize();
    if (Math.abs(_w.y) < 0.99) _u.set(0, 1, 0);
    else _u.set(1, 0, 0);
    _u.cross(_w).normalize();
    _v.crossVectors(_w, _u);
    return out
      .copy(_w)
      .multiplyScalar(cosT)
      .addScaledVector(_u, sinT * Math.cos(a))
      .addScaledVector(_v, sinT * Math.sin(a));
  }

  // Bada burst: sparks, explosion, hit impact. dir + spread se cone bhi ban sakta hai.
  burst({
    pos, color = 0xffffff, count = 12, speed = 4, speedJitter = 0.5,
    dir = null, spread = Math.PI, size = 0.3, sizeEnd = 0,
    life = 0.5, lifeJitter = 0.3, gravity = 0, drag = 0, alpha = 1
  }) {
    for (let i = 0; i < count; i++) {
      this._randDir(_d, dir, spread);
      const sp = speed * (1 - speedJitter * Math.random());
      const l = life * (1 - lifeJitter * Math.random());
      if (
        this.emit({
          pos, vel: _d.clone().multiplyScalar(sp), color, size, sizeEnd,
          life: l, gravity, drag, alpha
        }) < 0
      ) break;
    }
  }

  // Zameen pe phailne wali ring (shockwave / teleport beacon)
  ring({
    pos, color = 0xffffff, count = 28, radius = 0.4, speed = 8,
    size = 0.35, sizeEnd = 0, life = 0.45, drag = 2.2, alpha = 1, y = 0.2
  }) {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const cx = Math.cos(a);
      const cz = Math.sin(a);
      if (
        this.emit({
          pos: { x: pos.x + cx * radius, y: pos.y + y, z: pos.z + cz * radius },
          vel: { x: cx * speed, y: 0, z: cz * speed },
          color, size, sizeEnd, life, drag, alpha
        }) < 0
      ) break;
    }
  }

  // Upar uthta column / aura (charge-up, clone poof)
  column({
    pos, color = 0xffffff, count = 14, radius = 0.6, height = 2.2,
    size = 0.4, sizeEnd = 0, life = 0.6, alpha = 1
  }) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * radius;
      if (
        this.emit({
          pos: { x: pos.x + Math.cos(a) * r, y: pos.y + Math.random() * 0.3, z: pos.z + Math.sin(a) * r },
          vel: { x: 0, y: height / life * (0.6 + Math.random() * 0.6), z: 0 },
          color, size, sizeEnd, life: life * (0.7 + Math.random() * 0.3), alpha
        }) < 0
      ) break;
    }
  }

  // Do points ke beech particles (tracer / beam / lightning chain)
  trail({ from, to, color = 0xffffff, count = 18, size = 0.25, sizeEnd = 0, life = 0.2, jitter = 0.1, alpha = 1 }) {
    for (let i = 0; i < count; i++) {
      const t = i / Math.max(1, count - 1);
      if (
        this.emit({
          pos: {
            x: from.x + (to.x - from.x) * t + (Math.random() - 0.5) * jitter,
            y: from.y + (to.y - from.y) * t + (Math.random() - 0.5) * jitter,
            z: from.z + (to.z - from.z) * t + (Math.random() - 0.5) * jitter
          },
          vel: null, color, size, sizeEnd, life, alpha
        }) < 0
      ) break;
    }
  }
}
