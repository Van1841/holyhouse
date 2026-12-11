/**
 * Her late husband's revolver. A few bullets a night; one that lands puts her
 * down for two minutes.
 */
import * as THREE from 'three';
import { viewMaterials } from './viewmodel.js';
import { decals } from '../world/textures.js';
import { damp } from '../core/utils.js';

export const DEAD_FOR = 120;

const chest = new THREE.Vector3();
const to = new THREE.Vector3();

export class Gun {
  constructor(game) {
    this.game = game;
    this.ammo = game.level.bullets;
    this.wait = 0;
    this.kick = 0;

    const V = viewMaterials();
    const body = new THREE.Group();
    const part = (geo, mat, x, y, z, rx = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.rotation.x = rx;
      body.add(m);
    };
    part(new THREE.CylinderGeometry(0.014, 0.014, 0.19, 12), V.metalLight, 0, 0.02, -0.13, Math.PI / 2);
    part(new THREE.BoxGeometry(0.024, 0.02, 0.17), V.metal, 0, 0.001, -0.12);
    part(new THREE.CylinderGeometry(0.032, 0.032, 0.07, 10), V.metalLight, 0, 0.006, -0.005, Math.PI / 2);
    part(new THREE.BoxGeometry(0.03, 0.05, 0.07), V.metal, 0, 0, 0.045);
    part(new THREE.BoxGeometry(0.008, 0.016, 0.01), V.brass, 0, 0.04, -0.215);
    part(new THREE.BoxGeometry(0.03, 0.11, 0.045), V.wax, 0, -0.06, 0.085, 0.35);
    part(new THREE.TorusGeometry(0.022, 0.004, 6, 14), V.metal, 0, -0.028, 0.02);
    part(new THREE.CapsuleGeometry(0.032, 0.05, 4, 8), V.skin, 0, -0.07, 0.1, 0.35);
    part(new THREE.CylinderGeometry(0.036, 0.05, 0.3, 8), V.sleeve, -0.02, -0.12, 0.24, Math.PI / 2 - 0.4);
    this.home = new THREE.Vector3(-0.22, -0.2, -0.44);
    body.position.copy(this.home);
    body.rotation.y = -0.05;
    this.model = body;
    game.camera.add(body);

    this.flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: decals.glow(), color: 0xffc050, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }));
    this.flash.position.set(0, 0.025, -0.27);
    this.flash.scale.setScalar(0.22);
    this.flash.visible = false;
    body.add(this.flash);
    this.light = new THREE.PointLight(0xffb040, 0, 9, 1.5);
    game.scene.add(this.light);
  }

  /** Whoever of hers is standing where you are aiming. */
  target() {
    const g = this.game;
    const list = [];
    if (g.ghost.active && g.ghost.group.visible) list.push({ pos: g.ghost.pos, height: g.ghost.board.height, who: 'ghost' });
    if (g.owner.visit) list.push({ pos: g.owner.board.mesh.position, height: g.owner.board.height, who: 'owner' });
    if (g.escape?.chaser) list.push({ pos: g.escape.chaser.mesh.position, height: g.escape.chaser.height, who: 'chaser' });
    const eye = g.player.eye;
    for (const t of list) {
      // generous: anywhere on the body counts
      for (const k of [0.75, 0.5, 0.3]) {
        chest.set(t.pos.x, t.pos.y + t.height * k, t.pos.z);
        to.subVectors(chest, eye);
        const dist = to.length();
        if (dist > 30) continue;
        if (to.normalize().angleTo(g.player.forward) > Math.atan(0.55 / dist) + (g.input.touch ? 0.07 : 0.025)) continue;
        if (g.world.col.lineOfSight(eye, chest)) return t;
      }
    }
    return null;
  }

  fire() {
    const g = this.game;
    if (this.wait > 0 || g.player.locked || g.state !== 'play') return;
    this.wait = 0.9;
    if (this.ammo <= 0) {
      g.audio.play('dryfire', { volume: 0.9 });
      g.hud.message('Click. No bullets left. Run and hide.', 'blood');
      return;
    }
    this.ammo--;
    this.kick = 1;
    g.audio.play('gunshot', { volume: 1.1 });
    g.player.addShake(0.55);
    const hit = this.target();
    if (!hit) {
      g.hud.message(this.ammo ? 'Missed. She heard that.' : 'Missed. That was the last bullet.');
      g.ghost.hearNoise(g.player.pos, 45);
      return;
    }
    if (hit.who === 'chaser') g.escape.shot();
    else {
      // the apparition and the hunter are the same woman
      if (hit.who === 'owner') {
        g.ghost.pos.copy(hit.pos);
        g.ghost.group.visible = true;
      }
      g.ghost.kill(DEAD_FOR);
      g.owner.vanish();
      g.owner.wait = DEAD_FOR + 5;
    }
    g.weather.strike(1);
    g.audio.play('sting', { volume: 0.8, rate: 0.7 });
    g.hud.message(hit.who === 'chaser' ? 'SHE IS DOWN. GO!' : 'SHE IS DOWN. You have two minutes.', 'blood');
  }

  update(dt) {
    const g = this.game;
    this.wait -= dt;
    this.kick = damp(this.kick, 0, 7, dt);
    const m = this.model;
    m.visible = !g.player.locked && !g.safe;
    m.position.set(this.home.x, this.home.y + Math.sin(g.player.bob * 2) * 0.007 * g.player.bobAmount + this.kick * 0.03, this.home.z + this.kick * 0.08);
    m.rotation.x = this.kick * 0.55;
    const flashing = this.wait > 0.82;
    this.flash.visible = flashing;
    this.light.intensity = flashing ? 40 : 0;
    this.light.position.copy(g.player.eye).addScaledVector(g.player.forward, 0.6);
  }

  dispose() {
    this.game.camera.remove(this.model);
  }
}
