/**
 * The title screen: inside her hallway. Everything on the walls can be touched
 * and looked at up close, she walks towards you, and if you sit still too long
 * something happens.
 */
import * as THREE from 'three';
import { Weather } from '../world/weather.js';
import { LightPool } from '../world/lighting.js';
import { Mansion } from '../world/mansion.js';
import { Billboard, CRAWL } from '../entities/billboard.js';
import { ratMesh } from '../world/critters.js';
import { sprites } from '../core/assets.js';
import { batSwarm } from '../systems/fakeScares.js';
import { Timers, rand, pick, clamp, damp } from '../core/utils.js';

const DOORS = ['living', 'kitchen', 'library', 'cellar'];

export class TitleHall {
  constructor(app) {
    this.app = app;
    this.attract = true;
    const { camera, audio, blood } = app;
    Object.assign(this, { camera, audio, blood });
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x030408);
    this.scene.fog = new THREE.FogExp2(0x05060a, 0.045);
    this.scene.add(camera);
    this.hemi = new THREE.HemisphereLight(0x8a8fb8, 0x3a281e, 0.75);
    this.scene.add(this.hemi);
    this.timers = new Timers();
    this.weather = new Weather(this.scene, audio, { emit() {} });
    this.lights = new LightPool(this.scene);
    this.world = new Mansion({ scene: this.scene, lights: this.lights, audio, weather: this.weather });
    this.fill = new THREE.PointLight(0xff3a20, 7, 11, 1.4);
    this.scene.add(this.fill);

    this.time = 0;
    this.mouse = new THREE.Vector2();
    this.sway = new THREE.Vector2();
    this.ray = new THREE.Raycaster();
    this.idle = 0;
    this.nextScare = rand(11, 15);
    this.rats = [];
    this.view = null; // looking at something up close
    this.zoom = 0;
    this.eye = new THREE.Vector3();
    this.turn = new THREE.Quaternion();

    this.lamp = new THREE.PointLight(0xffc890, 0, 5, 1.4); // for reading by
    this.scene.add(this.lamp);

    this.board = new Billboard(sprites.bodies.red, 2.15, { glow: 0.3 });
    this.board.mesh.visible = false;
    this.scene.add(this.board.mesh);
    this.walk = null;
    this.wait = 2;
    this.spots = this.buildSpots();
    this.haunt = this; // the app talks to `haunt` for taps and hovering
  }

  /** Where you can poke: a name, a point, a radius, what happens, and where to look from. */
  buildSpots() {
    const w = this.world;
    const at = (x, y, z) => new THREE.Vector3(x, y, z);
    const spots = [];
    const add = (label, pos, r, act, view) => spots.push({ label, pos, r, act, view });
    // standing across the hall from something on a wall
    const facing = (pos, back = 2.3) => at(pos.x < 0 ? pos.x + back : pos.x - back, pos.y, pos.z + 0.25);

    for (const [x, y, z] of [[-1.9, 2.15, -11.3], [-1.9, 2.35, -7.6], [1.9, 2.2, -15.2], [-1.9, 1.5, -13.8], [1.9, 2.3, -6.9]]) {
      const pos = at(x, y, z);
      add('Read it', pos, 0.9, () => this.audio.play('scrape', { volume: 0.9, rate: 0.7 }), facing(pos, 2.5));
    }
    for (const p of w.paintings.filter((q) => q.room === 'hall')) {
      const pos = p.group.position;
      add('Look at her portrait', pos, p.w * 0.6, () => {
        p.bleed(true);
        this.audio.play('sting', { volume: 0.5, rate: 0.7 });
        this.timers.after(5, () => p.bleed(false));
      }, facing(pos, 1.5));
    }
    const hers = w.interactables.find((it) => it.id === 'her_hall');
    if (hers) add('The lady of the house', hers.pos, 0.7, () => this.audio.play('sting', { volume: 0.5, rate: 0.6 }), facing(hers.pos, 1.7));
    for (const id of DOORS) {
      const d = w.doorMap[id];
      add('Open the door', d.center, 0.8, () => d.toggle(), facing(at(d.center.x, 1.5, d.center.z), 2.4));
    }
    for (const c of w.chandeliers.slice(1, 3)) {
      add('Look up', at(c.x, 3.1, c.z), 0.8, () => {
        c.rattle(1);
        this.audio.play('creak', { volume: 1, rate: 1.7 });
      }, at(0, 1.7, c.z + 2.4));
    }
    add('Look outside', at(0, 1.95, -21.8), 1.3, () => {
      this.weather.strike(1);
      this.audio.play('shriek', { volume: 0.5, rate: 0.8, delay: 0.15 });
    }, at(0, 1.85, -19.7));
    for (const [x, y, z] of [[1.6, 1, -19.9], [-1.62, 1, -3.1]]) {
      add('Blow it out', at(x, y, z), 0.45, () => {
        this.lights.dim = 0.05;
        this.audio.play('gasp', { volume: 0.9 });
        this.timers.after(1.6, () => (this.lights.dim = 1));
      });
    }
    return spots;
  }

  hit(x, y) {
    this.ray.setFromCamera({ x: (x / innerWidth) * 2 - 1, y: 1 - (y / innerHeight) * 2 }, this.camera);
    const ray = this.ray.ray;
    if (this.view) return { label: 'Step back', act: () => this.stepBack() };
    if (this.board.mesh.visible) {
      const body = this.board.mesh.position.clone().setY(1.3);
      if (ray.distanceSqToPoint(body) < 0.7) return { label: 'DO NOT TOUCH HER', act: () => this.charge() };
    }
    let best = null;
    let near = Infinity;
    for (const s of this.spots) {
      const d = ray.distanceSqToPoint(s.pos);
      const along = s.pos.distanceTo(this.camera.position);
      if (d < s.r * s.r && along < near) {
        best = s;
        near = along;
      }
    }
    return best;
  }

  poke(x, y) {
    this.stir();
    const spot = this.hit(x, y);
    if (spot) {
      spot.act();
      if (spot.view) this.lookAt(spot);
      return;
    }
    // nothing there? something is anyway
    const roll = Math.random();
    if (roll < 0.4) this.rat();
    else if (roll < 0.7) {
      this.blood.splash(2);
      this.audio.play('squelch', { volume: 1 });
    } else this.audio.play(pick(['knock', 'creak', 'scrape', 'whisper']), { volume: 1, pan: (x / innerWidth) * 2 - 1 });
  }

  /** Walk the camera up to it so it can really be seen. */
  lookAt(spot) {
    const turn = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(spot.view, spot.pos, new THREE.Vector3(0, 1, 0)));
    this.view = { pos: spot.view, turn, left: 6 };
    this.app.menus.peeking(true);
  }

  stepBack() {
    if (!this.view) return;
    this.view = null;
    this.app.menus.peeking(false);
    this.app.menus.tip(null);
  }

  stir() {
    this.idle = 0;
  }

  rat() {
    const r = ratMesh(1.8);
    const side = Math.random() < 0.5 ? -1 : 1;
    r.position.set(side * 1.6, 0.01, this.camera.position.z - rand(2.5, 4.5));
    r.rotation.y = -side * (Math.PI / 2);
    this.scene.add(r);
    this.rats.push({ r, side, t: 0 });
    this.audio.play('rat', { volume: 0.9 });
  }

  say(kind, opts) {
    const said = this.app.voice.say(kind, opts);
    if (said) this.board.speak(said.seconds);
  }

  appear(pos) {
    this.board.setSprite(sprites.bodies.red, 2.15);
    this.board.mesh.position.copy(pos);
    this.board.mesh.visible = true;
    this.board.reach = 0;
    this.board.speak(rand(2, 4));
    this.walk = { charging: false, t: 0 };
  }

  /** She stops walking and comes straight at the screen. */
  charge(from) {
    if (this.walk?.charging) return;
    this.stepBack();
    if (!this.walk) this.appear(from || new THREE.Vector3(rand(-0.4, 0.8), 0, -11));
    else if (from) this.board.mesh.position.copy(from);
    this.walk.charging = true;
    this.walk.t = 0;
    // half the time she folds over and comes on all fours
    if (Math.random() < 0.6) {
      this.board.setSprite(CRAWL, 1.12);
      this.audio.play('crack', { volume: 1.2 });
    }
    this.board.reach = 1;
    this.audio.play('shriek', { volume: 1.2 });
    this.audio.play('sting', { volume: 0.8 });
  }

  /** You sat still. Mistake. */
  idleScare() {
    const kind = pick(['charge', 'charge', 'face', 'dark', 'bats', 'doors']);
    const doors = (open) => DOORS.forEach((id) => this.world.doorMap[id].set(open, { fast: true, silent: true }));
    if (kind === 'charge') this.charge(new THREE.Vector3(rand(-0.3, 0.6), 0, -10));
    else if (kind === 'face') {
      this.blood.flash(pick(sprites.faces), 420);
      this.audio.play('scream', { volume: 1 });
    } else if (kind === 'dark') {
      this.lights.dim = 0.04;
      this.audio.play('power_down', { volume: 0.9 });
      this.timers.after(2, () => {
        this.lights.dim = 1;
        this.charge(new THREE.Vector3(0.2, 0, this.camera.position.z - 3.5));
      });
    } else if (kind === 'bats') {
      this.player = { eye: this.camera.position.clone(), forward: this.camera.getWorldDirection(new THREE.Vector3()) };
      batSwarm({ game: this, ahead: (d) => this.camera.position.clone().add(new THREE.Vector3(0, -1.65, -d)), sound: (n, o) => this.audio.play(n, o), shake: () => {}, later: (s, fn) => this.timers.after(s, fn), survived: () => {} });
    } else {
      doors(true);
      this.audio.play('door_slam', { volume: 1 });
      this.timers.after(1.3, () => {
        doors(false);
        this.audio.play('door_slam', { volume: 1.2 });
        this.blood.splash(3);
      });
    }
  }

  update(dt) {
    this.time += dt;
    const t = this.time;
    const onTitle = this.app.menus.current === 'title';
    if (!onTitle) this.view = null;

    // a slow drift down the hallway; your pointer turns your head
    const cam = this.camera;
    this.sway.lerp(this.mouse, Math.min(1, dt * 3));
    cam.position.set(Math.sin(t * 0.11) * 0.45, 1.65 + Math.sin(t * 0.5) * 0.03, -2.2 - Math.sin(t * 0.055) * 1.6);
    cam.rotation.set(-0.02 + Math.sin(t * 0.17) * 0.015 - this.sway.y * 0.07, 0.16 + Math.sin(t * 0.09) * 0.08 - this.sway.x * 0.14, Math.sin(t * 0.13) * 0.008, 'YXZ');
    if (this.view) {
      this.eye.copy(this.view.pos);
      this.turn.copy(this.view.turn);
      if ((this.view.left -= dt) <= 0) this.stepBack();
    }
    this.zoom = damp(this.zoom, this.view ? 1 : 0, 4, dt);
    if (this.zoom > 0.002) {
      cam.position.lerp(this.eye, this.zoom);
      cam.quaternion.slerp(this.turn, this.zoom);
    }
    if (cam.fov !== 62) {
      cam.fov = 62;
      cam.updateProjectionMatrix();
    }
    cam.updateMatrixWorld();
    this.lamp.position.copy(cam.position);
    this.lamp.intensity = this.zoom * 4;

    this.idle = onTitle && !this.view ? this.idle + dt : 0;
    if (this.idle > this.nextScare) {
      this.idle = 0;
      this.nextScare = rand(14, 24);
      this.idleScare();
    }

    this.fill.position.set(0.6, 1.2, -13);
    this.fill.intensity = (5 + Math.sin(t * 7) * 0.8 + Math.sin(t * 13.7) * 0.5) * this.lights.dim;
    this.timers.update(dt);
    this.weather.update(dt);
    this.world.update(dt, new THREE.Vector3(0, 0, -6), cam.position, true);
    this.lights.update(dt, cam.position, this.world.visible);
    this.hemi.intensity = damp(this.hemi.intensity, this.lights.dim < 0.5 ? 0.12 : 0.75, 10, dt);
    this.updateHer(dt);

    for (let i = this.rats.length - 1; i >= 0; i--) {
      const q = this.rats[i];
      q.t += dt;
      q.r.position.x -= q.side * dt * 2.4;
      q.r.position.y = 0.01 + Math.abs(Math.sin(q.t * 28)) * 0.04;
      if (q.t > 1.5) {
        this.scene.remove(q.r);
        this.rats.splice(i, 1);
      }
    }

    this.audio.setListener(cam.position, cam.getWorldDirection(new THREE.Vector3()));
    this.audio.loop('rain', 0.22);
    this.audio.loop('drone', 0.4);
    this.audio.loop('wind', 0.14);
    const u = this.app.postfx.u;
    u.uFear.value = 0;
    u.uShake.value = 0;
    u.uFlash.value = this.weather.flash * 0.05;
  }

  updateHer(dt) {
    const m = this.board.mesh;
    if (!this.walk) {
      this.wait -= dt;
      if (this.wait <= 0 && !this.view) {
        this.appear(new THREE.Vector3(rand(-0.4, 1), 0, rand(-18, -14)));
        this.weather.strike(0.8);
      }
      return;
    }
    const w = this.walk;
    w.t += dt;
    const cam = this.camera.position;
    const dx = cam.x + (w.charging ? 0 : 0.45) - m.position.x;
    const dz = cam.z - m.position.z;
    const left = Math.hypot(dx, dz);
    const speed = w.charging ? 5 + w.t * 6 : this.view ? 0 : 0.9;
    if (left > 0.1) {
      m.position.x += (dx / left) * speed * dt;
      m.position.z += (dz / left) * speed * dt;
    }
    this.board.animate(dt, w.charging ? speed * 0.6 : speed);
    this.chan = (this.chan || 0) - dt;
    if (speed > 0 && this.chan <= 0) {
      this.chan = w.charging ? 0.7 : 1.35;
      this.audio.play('payal', { pos: m.position, volume: 1.2, rate: w.charging ? 1.2 : 1, ref: 4 });
    }
    m.position.y = this.board.bob * 0.5;
    this.board.face(this.camera);
    this.board.setOpacity(clamp(w.t * 1.5, 0, 1));
    this.board.reach = w.charging || left < 6 ? 1 : 0;
    if (!this.view && left < (w.charging ? 0.9 : 3.2)) {
      m.visible = false;
      this.walk = null;
      this.wait = rand(4, 8);
      if (w.charging) {
        this.blood.flash(sprites.faces.find((u) => u.includes('_red')) || pick(sprites.faces), 300);
        this.audio.play('scream_close', { volume: 1.2 });
        this.blood.splash(3);
      } else {
        this.lights.dim = 0.08;
        this.audio.play('whisper', { volume: 1 });
        this.timers.after(0.3, () => (this.lights.dim = 1));
      }
    }
  }

  dispose() {
    this.timers.clear();
    this.audio.stopAll();
    this.weather.dispose();
    this.scene.remove(this.camera);
    this.scene.traverse((o) => {
      if (o.isMesh || o.isPoints) o.geometry?.dispose();
      if (o.isLight) o.shadow?.dispose?.();
    });
  }
}
