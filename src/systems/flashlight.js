/** Torch: a shadow-casting spot light that lags behind your view, drains and flickers. */
import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { quality } from '../core/settings.js';
import { decals } from '../world/textures.js';
import { viewMaterials } from './viewmodel.js';
import { clamp, damp } from '../core/utils.js';

const C = CONFIG.flashlight;
const v = new THREE.Vector3();

export class Flashlight {
  constructor(game) {
    this.game = game;
    this.battery = 100;
    this.on = true;
    this.blinkFor = 0;
    this.t = 0;
    this.aim = new THREE.Vector3(0, 0, -1);

    const q = quality();
    const light = new THREE.SpotLight(0xfff1d6, C.intensity, C.distance, C.angle, 0.6, 1.45);
    light.map = decals.flashlightCookie();
    // the cookie projection needs the shadow matrix, so keep a tiny map even on Low
    light.castShadow = true;
    light.shadow.mapSize.setScalar(q.shadows ? q.shadowSize : 16);
    light.shadow.autoUpdate = q.shadows;
    light.shadow.camera.near = 0.15;
    light.shadow.camera.far = C.distance;
    light.shadow.bias = -0.0004;
    light.shadow.normalBias = 0.03;
    light.shadow.radius = 3;
    light.shadow.intensity = q.shadows ? 1 : 0;
    this.light = light;
    game.scene.add(light, light.target);

    // what you hold
    const body = new THREE.Group();
    const V = viewMaterials();
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.2, 12), V.metal);
    tube.rotation.x = Math.PI / 2;
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.025, 0.07, 14), V.metalLight);
    head.rotation.x = -Math.PI / 2;
    head.position.z = -0.13;
    this.lens = new THREE.Mesh(new THREE.CircleGeometry(0.032, 16), new THREE.MeshBasicMaterial({ color: 0xfff2d0 }));
    this.lens.position.z = -0.167;
    this.lens.rotation.y = Math.PI;
    const hand = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.06, 4, 8), V.skin);
    hand.rotation.z = Math.PI / 2;
    hand.position.set(0.012, -0.02, 0.02);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.3, 8), V.sleeve);
    arm.position.set(0.03, -0.07, 0.19);
    arm.rotation.set(Math.PI / 2 - 0.3, 0, 0.1);
    body.add(tube, head, this.lens, hand, arm);
    body.position.set(0.26, -0.25, -0.46);
    body.scale.setScalar(0.85);
    body.rotation.set(0.04, 0.07, 0);
    this.model = body;
    game.camera.add(body);
  }

  get shining() {
    return this.on && this.battery > 0 && this.blinkFor <= 0;
  }

  toggle() {
    if (this.battery <= 0) {
      this.game.hud.message('The battery is dead.');
      this.game.audio.play('click', { volume: 0.7 });
      return;
    }
    this.on = !this.on;
    this.game.audio.play('click', { volume: 0.8, rate: this.on ? 1.1 : 0.85 });
  }

  blink(seconds) {
    this.blinkFor = Math.max(this.blinkFor, seconds);
  }

  recharge(amount) {
    this.battery = Math.min(100, this.battery + amount);
  }

  /** Like a camera adapting: pull the beam down when something is close in front. */
  exposure(dt) {
    const g = this.game;
    let d = g.world.col.rayDistance(g.player.eye, g.player.forward, 7, g.player.pos.y);
    const targets = [g.ghost?.active && g.ghost.group.visible ? g.ghost.pos : null, g.world.current === 'kids' ? g.doll?.group.position : null];
    for (const e of g.director?.extras || []) targets.push(e.board.mesh.position);
    if (g.director?.skeleton && g.world.current === 'library') targets.push(g.director.skeleton.position);
    for (const target of targets) {
      if (!target) continue;
      v.set(target.x - g.player.eye.x, target.y + 0.9 - g.player.eye.y, target.z - g.player.eye.z);
      const range = v.length();
      if (range < d && v.angleTo(g.player.forward) < 0.5) d = range;
    }
    let want = clamp(Math.pow(d / 4.5, 1.3), 0.09, 1);
    if (g.ouija?.session) want = 0.05;
    this.adapt = damp(this.adapt ?? want, want, 9, dt);
    return this.adapt;
  }

  update(dt) {
    this.t += dt;
    this.blinkFor -= dt;
    const g = this.game;
    if (this.on && this.battery > 0 && !g.player.locked) {
      this.battery = Math.max(0, this.battery - C.drainPerSecond * g.level.drain * dt);
      if (this.battery === 0) {
        g.hud.message('Your flashlight died.', 'blood');
        g.audio.play('click', { volume: 1, rate: 0.6 });
      }
    }
    let level = this.shining ? 1 : 0;
    if (level && this.battery < C.flickerBelow) {
      const weak = clamp(this.battery / C.flickerBelow, 0, 1);
      const n = Math.sin(this.t * 31) + Math.sin(this.t * 17.3) + Math.sin(this.t * 5.1);
      level = n > 1.4 + weak ? 0.08 : 0.45 + weak * 0.55;
    }
    this.light.intensity = C.intensity * level * this.exposure(dt);
    this.lens.visible = level > 0.2;

    // the beam trails the view a little and sways with each step
    const cam = g.camera;
    this.aim.x = damp(this.aim.x, g.player.forward.x, 14, dt);
    this.aim.y = damp(this.aim.y, g.player.forward.y, 14, dt);
    this.aim.z = damp(this.aim.z, g.player.forward.z, 14, dt);
    this.light.position.copy(v.set(0.19, -0.15, -0.28).applyMatrix4(cam.matrixWorld));
    const sway = g.player.bobAmount * 0.12;
    this.light.target.position
      .copy(this.light.position)
      .addScaledVector(this.aim, 6)
      .add(v.set(Math.sin(g.player.bob) * sway - this.aim.z * 0.0, Math.abs(Math.cos(g.player.bob)) * sway + 0.12, Math.sin(this.t * 0.9) * 0.03));
    this.light.target.updateMatrixWorld();
    this.model.position.y = -0.25 + Math.sin(g.player.bob * 2) * 0.008 * g.player.bobAmount;
    this.model.visible = !g.player.locked && !g.safe;
  }

  dispose() {
    this.game.camera.remove(this.model);
    this.light.dispose();
  }
}
