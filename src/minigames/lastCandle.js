/**
 * "Last Candle": an endless cursed corridor. Dodge, jump, catch wax drips,
 * and don't let the flame die.
 */
import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { settings, saveSettings } from '../core/settings.js';
import { sprites } from '../core/assets.js';
import { M, decalMaterial } from '../world/materials.js';
import { Builder } from '../world/builder.js';
import { decals } from '../world/textures.js';
import { flameSprite, skullMesh } from '../world/decor.js';
import { Billboard } from '../entities/billboard.js';
import { clamp, damp, rand, pick, chance } from '../core/utils.js';

const R = CONFIG.runner;
const LANES = [-1.15, 0, 1.15];
const SEG = 8;

export class LastCandle {
  constructor(app, { fromHouse = false } = {}) {
    this.app = app;
    this.fromHouse = fromHouse;
    const { camera, input } = app;
    this.camera = camera;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x040102);
    this.scene.fog = new THREE.FogExp2(0x070102, 0.085);
    this.scene.add(camera, new THREE.HemisphereLight(0x6a4a5a, 0x1a0806, 0.55));
    camera.fov = 74;
    camera.updateProjectionMatrix();

    this.light = new THREE.PointLight(0xff8a30, 16, 17, 1.3);
    this.redLight = new THREE.PointLight(0xff0800, 5, 12, 1.4);
    this.scene.add(this.light, this.redLight);

    const hall = new Builder();
    hall.box(M.floor(), 3.8, 0.1, SEG, 0, -0.05, 0);
    hall.box(M.ceiling(), 3.8, 0.1, SEG, 0, 3.4, 0);
    for (const s of [-1, 1]) {
      hall.box(M.wallRed(), 0.12, 3.4, SEG, s * 1.95, 1.7, 0);
      hall.box(M.oldWood(), 0.04, 0.9, SEG, s * 1.87, 0.55, 0);
      hall.box(M.wood(), 0.16, 3.4, 0.2, s * 1.83, 1.7, -4);
    }
    hall.box(M.wood(), 3.8, 0.2, 0.24, 0, 3.22, -4);
    hall.plane(decalMaterial(decals.smear()), 1.8, 0.9, -1.84, 1.6, 0.5, 0, Math.PI / 2);
    hall.plane(decalMaterial(decals.hand()), 0.4, 0.4, 1.84, 1.4, -1.5, 0, -Math.PI / 2, 0.3);
    hall.plane(decalMaterial(decals.trail()), 0.8, 3, 0.4, 0.015, 1, -Math.PI / 2, 0.2);
    const proto = new THREE.Group();
    hall.finish(proto, { cast: false });
    this.segments = [];
    for (let i = 0; i < 8; i++) {
      const s = proto.clone();
      s.position.z = -i * SEG;
      this.scene.add(s);
      this.segments.push(s);
    }

    this.chaser = new Billboard(sprites.bodies.lunge, 2.3, { glow: 0.2 });
    this.scene.add(this.chaser.mesh);

    // the candle in your hand
    this.hand = new THREE.Group();
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.2, 10), M.wax());
    this.flame = flameSprite('candle', 1);
    this.flame.position.y = 0.1;
    this.hand.add(stick, this.flame);
    this.hand.position.set(-0.24, -0.26, -0.55);
    camera.add(this.hand);

    this.items = [];
    this.lane = 1;
    this.x = 0;
    this.y = 0;
    this.vy = 0;
    this.distance = 0;
    this.speed = R.speed;
    this.wax = 100;
    this.collected = 0;
    this.nextRow = 16;
    this.hurt = 0;
    this.over = false;
    this.shake = 0;
    this.t = 0;
    this.buildUI();
    input.release();
  }

  buildUI() {
    const el = document.createElement('div');
    el.className = 'runner-hud';
    el.innerHTML = `<div class="r-top"><b class="r-score">0</b><div class="r-wax"><i></i></div></div>
      <p class="r-tip">${this.app.input.touch ? 'Swipe left / right · swipe up to jump' : 'A / D to dodge · SPACE to jump · ESC to give up'}</p>`;
    this.app.root.append(el);
    this.ui = el;
    this.keys = (e) => {
      if (this.over) return;
      if (e.code === 'KeyA' || e.code === 'ArrowLeft') this.steer(-1);
      if (e.code === 'KeyD' || e.code === 'ArrowRight') this.steer(1);
      if (e.code === 'Space' || e.code === 'KeyW' || e.code === 'ArrowUp') {
        e.preventDefault();
        this.jump();
      }
      if (e.code === 'Escape') this.end();
    };
    addEventListener('keydown', this.keys);
    let start = null;
    this.down = (e) => (start = { x: e.clientX, y: e.clientY });
    this.upEv = (e) => {
      if (!start || this.over) return;
      const dx = e.clientX - start.x;
      const dy = e.clientY - start.y;
      if (dy < -40 && Math.abs(dy) > Math.abs(dx)) this.jump();
      else if (Math.abs(dx) > 30) this.steer(Math.sign(dx));
      else if (e.pointerType === 'touch') this.steer(e.clientX < innerWidth / 2 ? -1 : 1);
      start = null;
    };
    addEventListener('pointerdown', this.down);
    addEventListener('pointerup', this.upEv);
  }

  steer(d) {
    this.lane = clamp(this.lane + d, 0, 2);
    this.app.audio.play('step_wood', { volume: 0.5, rate: 1.4 });
  }

  jump() {
    if (this.y > 0.02) return;
    this.vy = 5.2;
    this.app.audio.play('breath', { volume: 0.35, rate: 1.7 });
  }

  addItem(kind, lane, dist) {
    const g = new THREE.Group();
    g.position.set(LANES[lane], 0, -dist);
    if (kind === 'wax') {
      const drop = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), M.wax());
      drop.scale.y = 1.4;
      drop.position.y = 0.8;
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: decals.glow(), color: 0xffb040, opacity: 0.7, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      glow.scale.setScalar(0.9);
      glow.position.y = 0.8;
      g.add(drop, glow);
    } else if (kind === 'chair') {
      const mk = (w, h, d, x, y, z, rz = 0) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), M.oldWood());
        m.position.set(x, y, z);
        m.rotation.z = rz;
        g.add(m);
      };
      mk(0.8, 0.1, 0.5, 0, 0.4, 0, 0.12);
      mk(0.08, 0.5, 0.08, -0.34, 0.2, 0.1, 0.2);
      mk(0.08, 0.55, 0.08, 0.34, 0.25, -0.1, -0.1);
      mk(0.9, 0.09, 0.09, 0, 0.62, -0.15, -0.18);
    } else if (kind === 'skulls') {
      for (let i = 0; i < 6; i++) {
        const s = skullMesh(1.5);
        s.position.set(rand(-0.32, 0.32), i > 3 ? 0.2 : 0, rand(-0.2, 0.2));
        s.rotation.y = rand(-0.8, 0.8);
        g.add(s);
      }
    } else {
      // a tall woman: cannot be jumped
      const b = new Billboard(sprites.bodies.float, 2.1, { glow: 0.16 });
      g.add(b.mesh);
    }
    this.scene.add(g);
    this.items.push({ g, kind, lane });
  }

  spawnRow() {
    const open = Math.floor(rand(3));
    const lanes = [0, 1, 2].filter((l) => l !== open);
    const n = chance(0.35 + Math.min(0.4, this.distance / 900)) ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const lane = lanes[i];
      this.addItem(pick(['chair', 'skulls', 'chair', 'skulls', 'woman']), lane, this.nextRow);
    }
    if (chance(0.7)) this.addItem('wax', open, this.nextRow + rand(-1.5, 1.5));
    this.nextRow += rand(6.5, 10);
  }

  get score() {
    return Math.floor(this.distance) + this.collected * 50;
  }

  update(dt) {
    if (this.over) {
      this.overT += dt;
      return;
    }
    const a = this.app.audio;
    this.t += dt;
    this.speed = Math.min(R.maxSpeed, this.speed + R.accel * dt);
    const step = this.speed * dt;
    this.distance += step;
    this.nextRow -= step;
    this.wax = Math.max(0, this.wax - R.burnPerSecond * dt);
    this.hurt = Math.max(0, this.hurt - dt);
    this.shake = Math.max(0, this.shake - dt * 2);
    while (this.nextRow < 40) this.spawnRow();

    for (const s of this.segments) {
      s.position.z += step;
      if (s.position.z > SEG) s.position.z -= SEG * this.segments.length;
    }

    this.x = damp(this.x, LANES[this.lane], 14, dt);
    this.vy -= 15 * dt;
    this.y = Math.max(0, this.y + this.vy * dt);
    if (this.y === 0 && this.vy < -3) {
      a.play('step_wood', { volume: 0.8, rate: 0.7 });
      this.vy = 0;
    }

    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.g.position.z += step;
      if (it.kind === 'wax') it.g.rotation.y += dt * 3;
      const z = it.g.position.z;
      if (it.kind === 'woman') it.g.children[0].lookAt(this.camera.position.x, 0, this.camera.position.z);
      if (Math.abs(z) < 0.55 && Math.abs(it.g.position.x - this.x) < 0.65 && !it.done) {
        if (it.kind === 'wax') {
          it.done = true;
          this.collected++;
          this.wax = Math.min(100, this.wax + R.waxPickup);
          a.play('pickup', { volume: 0.6, rate: 1.1 + (this.collected % 5) * 0.08 });
          it.g.visible = false;
        } else if (it.kind === 'woman' || this.y < 0.55) {
          it.done = true;
          if (!this.hurt) {
            this.hurt = 1;
            this.shake = 1;
            this.wax -= R.hitCost;
            a.play('thud', { volume: 1 });
            a.play(it.kind === 'woman' ? 'scream' : 'creak', { volume: 0.7 });
            this.app.blood.splash(4);
          }
        }
      }
      if (z > 3) {
        this.scene.remove(it.g);
        this.items.splice(i, 1);
      }
    }

    const eye = 1.55 + this.y + Math.sin(this.t * this.speed * 1.5) * 0.035 * (this.y ? 0 : 1);
    const s = this.shake * this.shake * 0.12;
    this.camera.position.set(this.x + rand(-s, s), eye + rand(-s, s), 0.4);
    this.camera.rotation.set(-0.08, (this.x - LANES[this.lane]) * 0.09, (this.x - LANES[this.lane]) * 0.04, 'YXZ');
    this.camera.updateMatrixWorld();

    const flick = 0.85 + 0.15 * Math.sin(this.t * 19) * Math.sin(this.t * 7.3);
    const strength = this.wax / 100;
    this.light.position.set(this.x - 0.2, eye - 0.1, -0.9);
    this.light.intensity = (4 + strength * 15) * flick;
    this.light.distance = 7 + strength * 11;
    this.redLight.position.set(0, 2.6, -13);
    this.flame.scale.setScalar(0.5 + strength * 0.6);

    // she gains as the flame dies
    const gap = 3 + strength * 6;
    this.chaser.mesh.position.set(Math.sin(this.t * 1.3) * 0.7, Math.sin(this.t * 3) * 0.08, -gap - 8);
    this.chaser.setOpacity(clamp(1.25 - strength, 0, 1));
    this.chaser.face(this.camera);

    a.loop('wind', 0.3);
    a.loop('drone', 0.55);
    this.beat = (this.beat || 0) - dt;
    if (this.beat <= 0) {
      this.beat = 0.4 + strength * 0.8;
      a.play('heartbeat', { volume: 0.35 + (1 - strength) * 0.6 });
    }

    this.ui.querySelector('.r-score').textContent = this.score;
    this.ui.querySelector('.r-wax i').style.width = `${Math.max(0, this.wax)}%`;
    const u = this.app.postfx.u;
    u.uFear.value = clamp(1 - strength * 2, 0, 1) + this.hurt * 0.5;
    u.uShake.value = this.shake * 0.5;
    u.uFlash.value = 0;
    if (this.wax <= 0) this.end();
  }

  end() {
    if (this.over) return;
    this.over = true;
    this.overT = 0;
    const score = this.score;
    settings.runnerBest = Math.max(settings.runnerBest || 0, score);
    saveSettings();
    this.app.audio.stopAll();
    this.app.audio.play('scream', { volume: 0.9 });
    this.app.blood.death();
    this.result = score;
    this.ui.classList.add('hidden');
    this.app.menus.runnerOver(score, settings.runnerBest, this.fromHouse);
  }

  dispose() {
    removeEventListener('keydown', this.keys);
    removeEventListener('pointerdown', this.down);
    removeEventListener('pointerup', this.upEv);
    this.ui.remove();
    this.camera.remove(this.hand);
    this.scene.remove(this.camera);
    this.app.audio.stopAll();
    this.scene.traverse((o) => o.isMesh && o.geometry.dispose());
  }
}
