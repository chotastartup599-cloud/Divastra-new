import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { CONFIG } from '../core/Config.js';

// Sirf renderer + lights + camera + quality. Arena src/modules/arena.js banata hai.
export class SceneSetup {
  constructor(parent, preset) {
    this.preset = preset;
    this.pixelHeight = window.innerHeight;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(CONFIG.COLORS.SKY);
    this.scene.fog = new THREE.FogExp2(CONFIG.COLORS.FOG, 0.012);

    this.camera = new THREE.PerspectiveCamera(
      CONFIG.CAMERA.FOV,
      window.innerWidth / window.innerHeight,
      CONFIG.CAMERA.NEAR,
      CONFIG.CAMERA.FAR
    );
    this.camera.position.set(0, 12, 30);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !preset.bloom,
      powerPreference: 'high-performance'
    });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    parent.appendChild(this.renderer.domElement);

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(512, 512), 0.55, 0.38, 0.76);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    this._initLights();
    this.setQuality(preset);
  }

  _initLights() {
    this.hemi = new THREE.HemisphereLight(0xaad4ff, 0x2b3d26, 1.05);
    this.scene.add(this.hemi);

    this.sun = new THREE.DirectionalLight(0xfff2d6, 2.3);
    this.sun.position.set(28, 42, 22);
    this.sun.shadow.camera.near = 1;
    this.sun.shadow.camera.far = 140;
    const d = 55;
    this.sun.shadow.camera.left = -d;
    this.sun.shadow.camera.right = d;
    this.sun.shadow.camera.top = d;
    this.sun.shadow.camera.bottom = -d;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.04;
    this.scene.add(this.sun);
  }

  setQuality(preset) {
    const prevShadows = this.preset?.shadows;
    this.preset = preset;

    this.renderer.shadowMap.enabled = !!preset.shadows;
    this.sun.castShadow = !!preset.shadows;
    if (preset.shadows && this.sun.shadow.mapSize.x !== preset.shadowMap) {
      this.sun.shadow.mapSize.set(preset.shadowMap, preset.shadowMap);
      if (this.sun.shadow.map) {
        this.sun.shadow.map.dispose();
        this.sun.shadow.map = null;
      }
    }

    // shadows on/off badalne pe materials recompile karne padte hain
    if (prevShadows !== undefined && prevShadows !== !!preset.shadows) {
      this.scene.traverse((o) => {
        if (!o.material) return;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) m.needsUpdate = true;
      });
    }
    this.onResize();
  }

  onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const p = this.preset;
    const pr = Math.min(window.devicePixelRatio || 1, p.maxPixelRatio) * p.renderScale;

    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();

    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(w, h);
    this.composer.setPixelRatio(pr);
    this.composer.setSize(w, h);
    this.pixelHeight = h * pr;
  }

  render() {
    if (this.preset.bloom) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
  }
}
