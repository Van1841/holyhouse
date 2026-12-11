/**
 * An upright cut-out that turns to face the camera and is lit by the house lights.
 * The picture is a fine grid, and a vertex shader bends it into a walk or a crawl:
 * legs step, arms swing, the head twitches and the cloth ripples.
 */
import * as THREE from 'three';
import { Puppet } from './puppet.js';
import { Crawler } from './crawler.js';

/** Her bent-over-backwards body, used like any other sprite. */
export const CRAWL = { crawler: true, aspect: 1 };

const WARP = /* glsl */ `
  #include <begin_vertex>
  {
    float h = uv.y;
    float x = position.x;
    float side = smoothstep(-0.09, 0.09, x);          // 0 left half, 1 right half
    float sa = sin(uPhase);
    float legs = (1.0 - smoothstep(0.18, 0.5, h)) * uGait * (1.0 - uCrawl);
    float lift = mix(max(0.0, sa), max(0.0, -sa), side);
    transformed.y += lift * legs * 0.11;
    transformed.x += (side - 0.5) * lift * legs * 0.07;
    // upper body rolls over the planted leg and heaves
    float torso = smoothstep(0.25, 0.9, h) * uGait * (1.0 - uCrawl);
    transformed.x += sa * torso * 0.05;
    transformed.y += abs(cos(uPhase)) * torso * 0.025;
    // arms reach, one after the other
    float arm = smoothstep(0.16, 0.36, abs(x)) * smoothstep(0.2, 0.45, h) * uGait;
    float turn = sin(uPhase + step(0.0, x) * 3.14159);
    transformed.y += turn * arm * 0.07;
    transformed.x *= 1.0 + turn * arm * 0.12;
    // crawling: diagonal limbs scuttle, the spine rolls
    float limb = uCrawl * uGait * smoothstep(0.1, 0.4, abs(x)) * (1.0 - smoothstep(0.45, 0.85, h));
    transformed.y += mix(max(0.0, sa), max(0.0, -sa), side) * limb * 0.16;
    transformed.x += cos(uPhase) * limb * 0.05 * sign(x);
    transformed.y += sin(uPhase * 2.0) * uCrawl * uGait * smoothstep(0.3, 0.8, h) * 0.035;
    // always: breathing, wet hair, torn cloth, and a head that snaps sideways
    transformed.x += sin(h * 17.0 + uTime * 4.0) * 0.007 * (1.0 - h * 0.6);
    transformed.y += sin(uTime * 2.3) * 0.006 * h;
    float snap = step(0.86, sin(uTime * 2.7) * sin(uTime * 1.9 + 1.3));
    transformed.x += smoothstep(0.72, 0.95, h) * snap * sin(uTime * 47.0) * 0.01;
  }
`;

export class Billboard {
  constructor(sprite, height, { glow = 0.07, crawl = 0 } = {}) {
    this.height = height;
    this.uniforms = { uTime: { value: Math.random() * 20 }, uPhase: { value: 0 }, uGait: { value: 0 }, uCrawl: { value: crawl } };
    this.material = new THREE.MeshLambertMaterial({
      color: 0x9a9a9a,
      transparent: true,
      alphaTest: 0.03,
      depthWrite: false,
      side: THREE.DoubleSide,
      emissive: 0xffffff,
      emissiveIntensity: glow,
    });
    this.material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.uniforms);
      shader.vertexShader = 'uniform float uTime, uPhase, uGait, uCrawl;\n' + shader.vertexShader.replace('#include <begin_vertex>', WARP);
    };
    this.material.customProgramCacheKey = () => 'walker';
    const geo = new THREE.PlaneGeometry(1, 1, 22, 36);
    geo.translate(0, 0.5, 0);
    // the flat picture, or a real body in its place, both hang from `mesh`
    this.mesh = new THREE.Group();
    this.flat = new THREE.Mesh(geo, this.material);
    this.flat.frustumCulled = false;
    this.flat.renderOrder = 3;
    this.mesh.add(this.flat);
    this.puppets = new Map();
    this.puppet = null;
    this.skins = [];
    this.heading = 0;
    // runs as the scene is drawn, after whatever moved it this frame
    const settle = this.mesh.updateMatrixWorld.bind(this.mesh);
    this.mesh.updateMatrixWorld = (force) => {
      if (this.camera) {
        this.turnTo();
        this.mesh.updateMatrix();
      }
      settle(force);
    };
    this.setSprite(sprite);
  }

  setSprite(sprite, height = this.height) {
    if (this.sprite === sprite && height === this.height) return;
    this.sprite = sprite;
    this.height = height;
    if (this.puppet) this.puppet.group.visible = false;
    this.puppet = null;
    if (this.crawler) this.crawler.group.visible = false;
    if (this.back) this.back.visible = false;
    this.flat.visible = !sprite.puppet && !sprite.crawler;
    this.solid = !!sprite.crawler; // a real body, scaled evenly
    if (sprite.crawler) {
      if (!this.crawler) {
        this.crawler = new Crawler();
        this.own(this.crawler.group);
        this.mesh.add(this.crawler.group);
      }
      this.crawler.group.visible = true;
    } else if (sprite.puppet) {
      let p = this.puppets.get(sprite);
      if (!p) {
        this.puppets.set(sprite, (p = new Puppet(sprite.puppet, this.material)));
        this.mesh.add(p.group);
      }
      p.group.visible = true;
      this.puppet = p;
    } else {
      this.material.map = this.material.emissiveMap = sprite.texture;
      this.material.needsUpdate = true;
    }
    this.size(1);
  }

  /** Give the crawling body its own materials, so one ghost can fade alone. */
  own(group) {
    const copies = new Map();
    group.traverse((o) => {
      if (!o.isMesh) return;
      let m = copies.get(o.material);
      if (!m) copies.set(o.material, (m = o.material.clone()));
      o.material = m;
    });
    for (const m of copies.values()) this.skins.push({ m, transparent: m.transparent });
  }

  /** Her back view, hung where the front would be. */
  backView() {
    const rig = this.puppet.rig;
    if (this.back?.userData.rig === rig) return this.back;
    const { image, x, y, w, h } = rig.back;
    const [, y0, , y1] = rig.crop;
    const unit = y1 - y0;
    const map = new THREE.Texture(image);
    map.colorSpace = THREE.SRGBColorSpace;
    map.needsUpdate = true;
    const mat = new THREE.MeshLambertMaterial({ color: 0x9a9a9a, map, emissiveMap: map, emissive: 0xffffff, transparent: true, alphaTest: 0.03, depthWrite: false, side: THREE.DoubleSide });
    const geo = new THREE.PlaneGeometry(w / unit, h / unit).translate((x + w / 2 - rig.mid) / unit, (y1 - (y + h / 2)) / unit, 0);
    this.back = new THREE.Mesh(geo, mat);
    this.back.userData.rig = rig;
    this.back.renderOrder = 3;
    this.back.frustumCulled = false;
    this.back.onBeforeRender = () => {
      mat.opacity = this.material.opacity;
      mat.emissiveIntensity = this.material.emissiveIntensity;
    };
    this.mesh.add(this.back);
    return this.back;
  }

  /** Scale to its height, with `rear` for drawing itself up. */
  size(rear) {
    const h = this.height * rear;
    // the crawler is built in metres; the upright figure is one unit tall
    if (this.solid) this.mesh.scale.setScalar(rear * (this.height / 1.12));
    else this.mesh.scale.set(h * this.sprite.aspect, h, 1);
  }

  set crawl(v) {
    this.uniforms.uCrawl.value = v;
  }

  setOpacity(o) {
    this.material.opacity = o;
    for (const { m, transparent } of this.skins) {
      m.opacity = o;
      const see = transparent || o < 0.99;
      if (m.transparent !== see) {
        m.transparent = see;
        m.needsUpdate = true;
      }
    }
    this.mesh.visible = o > 0.01;
  }

  /** Move the lips. */
  speak(seconds) {
    (this.solid ? this.crawler : this.puppet)?.speak(seconds);
  }

  /** 0..1: raise the arms and grab. */
  set reach(v) {
    if (this.puppet) this.puppet.reach = v;
  }

  /** Advance the animation. `speed` is how fast it is covering ground, in m/s. */
  animate(dt, speed) {
    const u = this.uniforms;
    if (this.solid) this.crawler.update(dt, speed);
    else this.puppet?.update(dt, speed);
    u.uTime.value += dt;
    u.uGait.value += (Math.min(1, speed / 1.1) - u.uGait.value) * Math.min(1, dt * 8);
    u.uPhase.value += dt * (speed > 0.05 ? 2.2 + speed * 2.6 : 0);
  }

  /** Body bob and roll that goes with the steps (applied to the mesh). */
  get bob() {
    const u = this.uniforms;
    return this.solid ? 0 : Math.abs(Math.sin(u.uPhase.value)) * 0.07 * u.uGait.value;
  }

  get roll() {
    const u = this.uniforms;
    return this.solid ? 0 : Math.sin(u.uPhase.value) * 0.05 * u.uGait.value;
  }

  /**
   * Call once and from then on it keeps itself turned to that camera, so a
   * picture is never seen edge-on. `stare` means she is looking right at you.
   */
  face(camera, stare = false) {
    this.camera = camera;
    this.stare = stare;
    this.turnTo();
  }

  /**
   * The crawling body looks where it is going. A picture always shows itself to
   * you, and swaps to her back when you are behind the way she is heading.
   */
  turnTo() {
    const p = (this._p ||= new THREE.Vector3()).setFromMatrixPosition(this.mesh.matrixWorld);
    // before the first render the world matrix is not ready yet
    if (this.mesh.parent) this.mesh.getWorldPosition(p);
    const toCamera = Math.atan2(this.camera.position.x - p.x, this.camera.position.z - p.z);
    const last = (this._last ||= new THREE.Vector3(Infinity, 0, 0));
    const dx = p.x - last.x;
    const dz = p.z - last.z;
    const step = Math.hypot(dx, dz);
    if (step > 1 || this.stare) this.heading = toCamera; // just appeared, or looking at you
    else if (step > 0.004) this.heading = Math.atan2(dx, dz);
    if (step > 0.004) last.copy(p);
    const off = Math.atan2(Math.sin(toCamera - this.heading), Math.cos(toCamera - this.heading));

    if (this.solid) {
      const turn = Math.atan2(Math.sin(this.heading - this.mesh.rotation.y), Math.cos(this.heading - this.mesh.rotation.y));
      this.mesh.rotation.y += turn * 0.18;
      return;
    }
    this.mesh.rotation.y = toCamera;
    if (!this.puppet?.rig.back) return;
    // a little slack either way so it does not flicker at the boundary
    const behind = Math.abs(off) > (this.showingBack ? 1.65 : 1.95);
    this.showingBack = behind;
    this.puppet.group.visible = !behind;
    this.backView().visible = behind;
  }
}
