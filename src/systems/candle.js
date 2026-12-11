/** The second, weaker light. Its wax melts away. */
import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { viewMaterials } from './viewmodel.js';
import { flameSprite } from '../world/decor.js';

const C = CONFIG.candle;
const v = new THREE.Vector3();

export class Candle {
  constructor(game) {
    this.game = game;
    this.wax = 100;
    this.on = false;
    this.t = 0;
    this.light = new THREE.PointLight(0xff8a30, 0, C.distance, 1.5);
    game.scene.add(this.light);

    const body = new THREE.Group();
    const V = viewMaterials();
    this.stick = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.03, 1, 12).translate(0, 0.5, 0), V.wax);
    const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.045, 0.015, 16), V.brass);
    const hand = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.05, 4, 8), V.skin);
    hand.rotation.z = Math.PI / 2;
    hand.position.y = -0.035;
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.052, 0.3, 8), V.sleeve);
    arm.position.set(-0.03, -0.09, 0.15);
    arm.rotation.x = Math.PI / 2 - 0.3;
    this.flame = flameSprite('candle', 0.75);
    body.add(this.stick, dish, hand, arm, this.flame);
    body.position.set(-0.25, -0.22, -0.46);
    body.visible = false;
    this.model = body;
    game.camera.add(body);
    this.setWax(100);
  }

  get lit() {
    return this.on && this.wax > 0;
  }

  setWax(w) {
    this.wax = Math.max(0, Math.min(100, w));
    const h = 0.025 + (this.wax / 100) * 0.13;
    this.stick.scale.y = h;
    this.flame.position.y = h;
  }

  toggle() {
    if (this.wax <= 0) {
      this.game.hud.message('Only a stub of wick is left.');
      return;
    }
    this.on = !this.on;
    this.game.audio.play(this.on ? 'scrape' : 'breath', { volume: 0.5, rate: this.on ? 2 : 1.6 });
  }

  update(dt) {
    this.t += dt;
    const g = this.game;
    if (this.lit && !g.player.locked) {
      this.setWax(this.wax - C.meltPerSecond * g.level.drain * dt);
      if (this.wax === 0) {
        this.on = false;
        g.hud.message('The candle drowned in its own wax.', 'blood');
      }
    }
    const flick = 0.86 + 0.09 * Math.sin(this.t * 13) + 0.07 * Math.sin(this.t * 29.3);
    this.light.intensity = this.lit ? C.intensity * flick : 0;
    this.light.position.copy(v.set(-0.22, -0.02, -0.55).applyMatrix4(g.camera.matrixWorld));
    this.model.visible = this.lit && !g.player.locked && !g.safe;
    this.flame.userData.flame.scale.y = 0.09 * flick;
  }

  dispose() {
    this.game.camera.remove(this.model);
  }
}
