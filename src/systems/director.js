/**
 * JumpScareDirector: keeps a tension meter, spaces out the big scares,
 * sprinkles small ones and watches for scripted trigger zones.
 */
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { CONFIG } from '../config.js';
import { settings } from '../core/settings.js';
import { quality } from '../core/settings.js';
import { sprites } from '../core/assets.js';
import { rand, randRange, pick, chance, clamp } from '../core/utils.js';
import { Billboard, CRAWL } from '../entities/billboard.js';
import { Cat } from '../entities/cat.js';
import { M } from '../world/materials.js';
import { skullMesh } from '../world/decor.js';
import { ratJump, batSwarm, catLeap, jackBox } from './fakeScares.js';

const S = CONFIG.scares;
const WHISPER_WORDS = ['behind you', 'stay', 'Rosie', 'don’t look', 'cold', 'mine', 'run', 'closer'];
const v = new THREE.Vector3();

export class Director {
  constructor(game) {
    this.game = game;
    this.tension = 0;
    this.cooldown = 20;
    this.ambientIn = 8;
    this.time = 0;
    this.last = new Map(); // scare name -> time it last ran
    this.fired = new Set();
    this.recentBig = [];
    this.rushing = null;
    this.fakeIn = 18;
    this.catIn = 0;
    this.fakes = [];
    this.extras = []; // temporary objects to clean up
    this.cat = new Cat(game.scene, game.audio);
    this.prevRoom = game.world.current;
    this.buildCeilingLurker();
    this.buildMirror();
    this.buildFigure();
    this.buildHand();
  }

  get level() {
    return S.intensity[settings.intensity] || S.intensity.normal;
  }

  /* ---------- helpers ---------- */
  sound(name, opts = {}) {
    opts.volume = (opts.volume ?? 1) * this.level.volume;
    return this.game.audio.play(name, opts);
  }

  shake(a) {
    this.game.player.addShake(a * this.level.shake);
  }

  later(sec, fn) {
    this.game.timers.after(sec, fn);
  }

  /** Point `dist` metres in front of the player, kept on this side of walls. */
  ahead(dist, side = 0) {
    const p = this.game.player;
    const f = new THREE.Vector3(-Math.sin(p.yaw), 0, -Math.cos(p.yaw));
    const r = new THREE.Vector3(-f.z, 0, f.x);
    for (let d = dist; d > 0.5; d -= 0.3) {
      const out = new THREE.Vector3(p.pos.x + f.x * d + r.x * side, p.pos.y, p.pos.z + f.z * d + r.z * side);
      const chest = { x: out.x, y: out.y + 1.4, z: out.z };
      if (this.game.world.col.lineOfSight(p.eye, chest)) return out;
    }
    return new THREE.Vector3(p.pos.x + f.x * 0.8, p.pos.y, p.pos.z + f.z * 0.8);
  }

  /** A short-lived ghost cut-out that is not the hunting ghost. */
  apparition(role, pos, { height = 2, life = 0.8, glow = 0.22 } = {}) {
    const b = new Billboard(sprites.bodies[role], height, { glow });
    b.mesh.position.copy(pos);
    b.face(this.game.camera);
    this.game.scene.add(b.mesh);
    const item = { board: b, left: life };
    this.extras.push(item);
    return item;
  }

  seen(point, wide = 1) {
    const g = this.game;
    v.subVectors(point, g.player.eye).normalize();
    return v.angleTo(g.player.forward) < 0.62 * wide && g.world.col.lineOfSight(g.player.eye, point);
  }

  survived() {
    this.game.score.scares++;
  }

  /* ---------- 1. a face fills the screen ---------- */
  faceFlash() {
    const g = this.game;
    const ms = rand(150, 400);
    g.blood.flash(pick(sprites.faces), ms);
    this.sound(chance(0.5) ? 'scream' : 'scream_close', { volume: 1, rate: rand(0.95, 1.12) });
    this.sound('sting', { volume: 0.7 });
    this.shake(1.1);
    this.survived();
    return true;
  }

  /* ---------- 2. it was on the ceiling ---------- */
  buildCeilingLurker() {
    const b = new Billboard(sprites.bodies.crawl, 1.35, { glow: 0.012 });
    b.mesh.rotation.z = Math.PI; // upside down
    this.game.world.rooms.hall.group.add(b.mesh);
    this.lurker = { board: b, armed: true, x: 0.15, z: -9.2, state: 'wait' };
    this.placeLurker();
  }

  placeLurker() {
    const l = this.lurker;
    l.state = 'wait';
    l.board.setSprite(sprites.bodies.crawl);
    l.board.mesh.position.set(l.x, 3.78, l.z);
    l.board.mesh.visible = true;
    l.board.material.emissiveIntensity = 0.012;
  }

  updateLurker(dt) {
    const l = this.lurker;
    const g = this.game;
    const m = l.board.mesh;
    if (l.state === 'wait') {
      m.rotation.set(0, Math.atan2(g.camera.position.x - m.position.x, g.camera.position.z - m.position.z), Math.PI, 'YXZ');
      const p = g.player.pos;
      if (p.y < 1 && Math.abs(p.z - l.z) < 1.1 && Math.abs(p.x - l.x) < 2 && this.cooldown <= 0) this.ceilingDrop();
    } else if (l.state === 'drop') {
      l.vy += 22 * dt;
      m.position.y -= l.vy * dt;
      m.rotation.z = Math.max(0, m.rotation.z - dt * 11);
      if (m.position.y <= 0.02) {
        m.position.y = 0.02;
        m.rotation.z = 0;
        l.state = 'landed';
        this.sound('thud', { pos: m.position, volume: 1.2, ref: 3 });
        this.sound('scream', { volume: 0.85 });
        this.shake(1.4);
        this.later(1, () => {
          m.visible = false;
          l.state = 'gone';
          g.flashlight.blink(0.18);
        });
        this.later(110, () => {
          l.z = pick([-6.8, -9.2, -17.4]);
          this.placeLurker();
        });
      }
    }
  }

  ceilingDrop(force = false) {
    const l = this.lurker;
    const g = this.game;
    if (l.state !== 'wait' && !force) return false;
    const spot = this.ahead(1.7);
    const inHall = g.world.current === 'hall';
    const m = l.board.mesh;
    if (!inHall) {
      // somewhere else entirely: borrow it and drop it right there
      g.scene.add(m);
      m.position.set(spot.x, g.player.pos.y + 3.4, spot.z);
    } else {
      m.position.set(clamp(spot.x, -1.3, 1.3), 3.7, spot.z);
    }
    m.visible = true;
    m.rotation.set(0, Math.atan2(g.camera.position.x - m.position.x, g.camera.position.z - m.position.z), Math.PI, 'YXZ');
    l.board.material.emissiveIntensity = 0.2;
    l.state = 'drop';
    l.vy = 0;
    if (g.player.pos.y > 0.5 || g.player.pos.y < -0.5) {
      // floor is not at 0 here
      l.state = 'landed';
      m.position.y = g.player.pos.y;
      m.rotation.z = 0;
      this.sound('thud', { volume: 1 });
      this.sound('scream', { volume: 0.85 });
      this.shake(1.4);
      this.later(1, () => ((m.visible = false), (l.state = 'gone')));
    }
    this.survived();
    this.startCooldown('ceilingDrop');
    return true;
  }

  /* ---------- 3. the chandelier ---------- */
  chandelierCrash() {
    const c = this.game.world.anchors.chandelierFall;
    if (c.state !== 'hang') return false;
    c.rattle(1);
    this.sound('creak', { pos: c.pivot.position, volume: 1, rate: 1.5, ref: 4 });
    this.later(0.45, () => this.sound('creak', { pos: c.pivot.position, volume: 1, rate: 1.9, ref: 4 }));
    this.later(1.15, () => {
      c.drop(() => {
        const at = { x: c.x, y: 0.3, z: c.z };
        this.sound('glass_break', { pos: at, volume: 1.4, ref: 5 });
        this.sound('thud', { pos: at, volume: 1.2, ref: 5 });
        if (this.game.player.pos.distanceTo(v.set(c.x, 0, c.z)) < 9) this.shake(1.3);
        this.game.ghost.hearNoise(new THREE.Vector3(c.x, 0, c.z), 25);
      });
    });
    this.survived();
    this.startCooldown('chandelierCrash');
    return true;
  }

  /* ---------- 4. the cat ---------- */
  blackCat(big = false) {
    const g = this.game;
    if (this.cat.run || (this.catIn > 0 && !big)) return false;
    this.catIn = 150; // a cat that is always about stops being a surprise
    const mid = this.ahead(2.8);
    const p = g.player;
    const r = v.set(Math.cos(p.yaw), 0, -Math.sin(p.yaw)).clone();
    const room = g.world.rooms[g.world.current];
    const inside = (q) => {
      q.x = clamp(q.x, room.x0 + 0.3, room.x1 - 0.3);
      q.z = clamp(q.z, room.z0 + 0.3, room.z1 - 0.3);
      return q;
    };
    const side = chance(0.5) ? 1 : -1;
    this.cat.dash(inside(mid.clone().addScaledVector(r, side * 2.6)), inside(mid.clone().addScaledVector(r, -side * 2.6)), 5.5);
    if (big) this.shake(0.5);
    return true;
  }

  /* ---------- 5. a figure in the lightning ---------- */
  buildFigure() {
    this.figure = new Billboard(sprites.bodies.float, 2, { glow: 0.015 });
    this.figure.mesh.visible = false;
    this.game.scene.add(this.figure.mesh);
    this.figureTime = 0;
  }

  lightningFigure() {
    const g = this.game;
    const spots = {
      hall: [[0, 0, -21.3]],
      foyer: [[-4.4, 0, 11.4], [4.4, 0, 11.4], [-3, 4, 1.2]],
      living: [[-11.4, 0, -1.9], [-11.4, 0, -8.2]],
      kitchen: [[10.4, 0, -4.6]],
      library: [[-11, 0, -16.3]],
      kids: [[-7.8, 4, -9.4], [-11.4, 4, -7.6]],
      dining: [[13.4, 0, 0.8], [17, 0, 11.2], [18, 0, 2]],
      guest: [[-18.2, 0, 2.4], [-11.5, 0, 11.2]],
      master: [[11.4, 4, -10], [-1.2, 4, -11]],
      bath: [[5, 4, -21], [9.2, 4, -15.6]],
    }[g.world.current];
    if (!spots) return false;
    const open = spots.map((s) => new THREE.Vector3(...s)).filter((s) => this.seen(v.set(s.x, s.y + 1.5, s.z).clone(), 1.4) && s.distanceTo(g.player.pos) > 2.6);
    if (!open.length) return false;
    this.figure.mesh.position.copy(pick(open));
    this.figureTime = 0.75;
    g.weather.strike(1);
    this.sound('sting', { volume: 0.3, rate: 0.7, delay: 0.1 });
    this.survived();
    return true;
  }

  /* ---------- 6. slam ---------- */
  doorSlam() {
    const g = this.game;
    const p = g.player;
    const doors = g.world.doors.filter((d) => d.open && d.center.distanceTo(p.eye) < 7 && d.center.distanceTo(p.eye) > 1.3);
    // prefer one behind the player
    const behind = doors.find((d) => v.subVectors(d.center, p.eye).normalize().dot(p.forward) < 0.1) || doors[0];
    if (!behind) return false;
    behind.set(false, { fast: true });
    this.shake(0.7);
    this.survived();
    return true;
  }

  /* ---------- 7. the mirror ---------- */
  buildMirror() {
    const g = this.game;
    const a = g.world.anchors.mirror;
    const res = quality().mirror;
    const dark = new THREE.Mesh(new THREE.PlaneGeometry(a.w, a.h), new THREE.MeshStandardMaterial({ color: 0x0b0e12, metalness: 0.9, roughness: 0.16 }));
    dark.position.set(a.x, a.y, a.z);
    dark.rotation.y = a.ry;
    g.world.rooms.hall.group.add(dark);
    this.mirrorDark = dark;
    if (res) {
      this.mirror = new Reflector(new THREE.PlaneGeometry(a.w, a.h), { textureWidth: res, textureHeight: res * 2, color: 0x565e5b, clipBias: 0.003 });
      this.mirror.position.set(a.x + 0.004, a.y, a.z);
      this.mirror.rotation.y = a.ry;
      this.mirror.visible = false;
      g.world.rooms.hall.group.add(this.mirror);
      this.mirror.getReflectionCamera(g.camera).layers.enable(1);
    }
    // cracks over the glass
    const crack = document.createElement('canvas');
    crack.width = 256;
    crack.height = 512;
    const c = crack.getContext('2d');
    c.strokeStyle = 'rgba(220,235,240,0.55)';
    c.lineWidth = 1.2;
    for (let i = 0; i < 13; i++) {
      let x = 170;
      let y = 130;
      let ang = (i / 13) * 6.28;
      c.beginPath();
      c.moveTo(x, y);
      for (let k = 0; k < 16; k++) {
        ang += rand(-0.35, 0.35);
        x += Math.cos(ang) * 18;
        y += Math.sin(ang) * 18;
        c.lineTo(x, y);
      }
      c.stroke();
    }
    const lines = new THREE.Mesh(new THREE.PlaneGeometry(a.w, a.h), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(crack), transparent: true, opacity: 0.2, depthWrite: false }));
    lines.position.set(a.x + 0.009, a.y, a.z);
    lines.rotation.y = a.ry;
    g.world.rooms.hall.group.add(lines);

    // who stands behind your reflection (only the mirror can see these layers)
    this.double = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.85, 4, 10), M.fabricDark());
    body.position.y = 0.72;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 12), M.skin());
    head.position.y = 1.58;
    this.double.add(body, head);
    this.double.traverse((o) => o.layers.set(1));
    g.scene.add(this.double);
    this.mirrorGhostBoard = new Billboard(sprites.bodies.stand, 2.05, { glow: 0.75 });
    this.mirrorGhostBoard.mesh.layers.set(1);
    this.mirrorGhostBoard.mesh.visible = false;
    g.scene.add(this.mirrorGhostBoard.mesh);
    this.mirrorTime = 0;
  }

  mirrorGhost() {
    if (!this.mirror) return false;
    this.mirrorTime = 3.2;
    this.sound('voice_whisper', { volume: 1.2, rate: 0.85 });
    return true;
  }

  updateMirror(dt) {
    if (!this.mirror) return;
    const g = this.game;
    const a = g.world.anchors.mirror;
    const dist = Math.hypot(g.player.pos.x - a.x, g.player.pos.z - a.z);
    const near = dist < 4.5 && g.player.pos.y < 1;
    this.mirror.visible = near;
    this.mirrorDark.visible = !near;
    this.double.visible = near;
    this.double.position.set(g.player.pos.x, g.player.pos.y, g.player.pos.z);

    if (near && dist < 2.4 && this.mirrorTime <= 0 && !this.fired.has('mirrorNear') && this.seen(v.set(a.x, 1.5, a.z).clone())) {
      this.fired.add('mirrorNear');
      this.mirrorGhost();
      this.later(120, () => this.fired.delete('mirrorNear'));
    }
    const m = this.mirrorGhostBoard.mesh;
    if (this.mirrorTime > 0) {
      this.mirrorTime -= dt;
      const away = v.set(g.player.pos.x - a.x, 0, g.player.pos.z - a.z).normalize();
      m.position.set(g.player.pos.x + away.x * 0.75, g.player.pos.y, g.player.pos.z + away.z * 0.75 + 0.45);
      m.rotation.y = Math.atan2(a.x - m.position.x, a.z - m.position.z);
      m.visible = near;
      if (this.mirrorTime < 0.5 && !this.mirrorStung) {
        this.mirrorStung = true;
        this.sound('sting', { volume: 0.6 });
        this.shake(0.6);
        this.survived();
      }
    } else {
      m.visible = false;
      this.mirrorStung = false;
    }
  }

  /* ---------- 8. the hand ---------- */
  buildHand() {
    const hand = new THREE.Group();
    const skin = new THREE.MeshStandardMaterial({ color: 0x6f776f, roughness: 0.55, emissive: 0x070908 });
    const nail = new THREE.MeshStandardMaterial({ color: 0x14080a, roughness: 0.25 });
    // a tapered bone-like segment from point a to point b
    const limb = (a, b, r0, r1, mat = skin) => {
      const from = new THREE.Vector3(...a);
      const to = new THREE.Vector3(...b);
      const dir = to.clone().sub(from);
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, dir.length(), 8), mat);
      m.position.copy(from).addScaledVector(dir, 0.5);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      hand.add(m);
      const knuckle = new THREE.Mesh(new THREE.SphereGeometry(r1 * 1.18, 8, 6), mat);
      knuckle.position.copy(to);
      hand.add(knuckle);
    };
    limb([0, 0, -0.75], [0, 0, -0.38], 0.062, 0.036);
    limb([0, 0, -0.38], [0, 0, -0.05], 0.036, 0.027);
    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), skin);
    palm.scale.set(1.05, 0.4, 1.25);
    palm.position.z = 0.01;
    hand.add(palm);
    for (let i = 0; i < 4; i++) {
      const s = i - 1.5;
      const base = [s * 0.034, 0.005, 0.055];
      const mid = [s * 0.075, 0.03, 0.15 - Math.abs(s) * 0.012];
      const tip = [s * 0.1, -0.015, 0.23 - Math.abs(s) * 0.02];
      limb(base, mid, 0.016, 0.012);
      limb(mid, tip, 0.012, 0.009);
      limb(tip, [s * 0.106, -0.065, 0.265 - Math.abs(s) * 0.02], 0.008, 0.001, nail);
    }
    limb([-0.05, 0, -0.01], [-0.12, -0.005, 0.07], 0.019, 0.013);
    limb([-0.12, -0.005, 0.07], [-0.12, -0.04, 0.13], 0.013, 0.009);
    limb([-0.12, -0.04, 0.13], [-0.11, -0.08, 0.16], 0.008, 0.001, nail);
    hand.scale.setScalar(1.35);
    hand.visible = false;
    this.hand = hand;
    this.game.scene.add(hand);
  }

  handGrab() {
    const g = this.game;
    const a = g.world.anchors;
    let from = null;
    let out = null;
    if (g.world.current === 'kids') {
      from = a.bed.pos.clone().setY(a.bed.pos.y + 0.22);
      from.z = clamp(g.player.pos.z, -5.2, -3.2);
      out = a.bed.out.clone();
    } else if (g.world.current === 'living') {
      from = a.curtain.clone();
      out = new THREE.Vector3(1, 0, 0);
    }
    if (!from || from.distanceTo(g.player.pos) > 3.5) return false;
    const h = this.hand;
    h.position.copy(from);
    h.rotation.y = Math.atan2(out.x, out.z);
    h.visible = true;
    this.sound('squelch', { pos: from, volume: 1.2 });
    this.sound('sting', { volume: 0.65, rate: 1.2 });
    this.shake(0.9);
    g.timers.tween(
      1.5,
      (t) => {
        const reach = t < 0.12 ? t / 0.12 : t > 0.75 ? (1 - t) / 0.25 : 1;
        h.position.copy(from).addScaledVector(out, -0.35 + reach * 0.75);
        h.rotation.z = Math.sin(t * 60) * 0.12;
      },
      () => (h.visible = false),
    );
    this.survived();
    return true;
  }

  /* ---------- 9. paintings ---------- */
  painting() {
    const g = this.game;
    const list = g.world.paintings.filter((p) => p.room === g.world.current && !p.falling && !p.bloody && p.group.position.distanceTo(g.player.eye) < 6);
    if (!list.length) return false;
    const p = pick(list);
    if (chance(0.45)) {
      p.onLand = () => {
        this.sound('thud', { pos: p.group.position, volume: 1 });
        this.sound('glass_break', { pos: p.group.position, volume: 0.35, rate: 0.8 });
        this.shake(0.5);
      };
      p.fall(g.world.rooms[p.room].y0);
      this.sound('creak', { pos: p.group.position, rate: 1.8 });
    } else {
      p.bleed(true);
      this.sound('sting', { volume: 0.4, rate: 1.35 });
      this.later(14, () => p.bleed(false));
    }
    this.survived();
    return true;
  }

  /* ---------- 10. voices ---------- */
  whispers() {
    const g = this.game;
    const roll = Math.random();
    const name = roll < 0.55 ? 'voice_whisper' : roll < 0.72 ? 'voice_child' : roll < 0.82 ? 'child_laugh' : roll < 0.92 ? 'voice_demon' : 'humming';
    g.audio.orbit(name, { volume: (roll < 0.55 ? 1.3 : 0.75) * this.level.volume, rate: rand(0.9, 1.08), turns: rand(0.4, 1) });
    if (roll < 0.55 && chance(0.45)) g.hud.whisper(pick(WHISPER_WORDS));
    return true;
  }

  /* ---------- 11. Rosie ---------- */
  dollCreep() {
    const d = this.game.doll;
    if (this.game.world.current !== 'kids' || d.isSeen()) return false;
    if (d.index < 4) {
      d.place(d.index + 1);
      d.moves++;
      d.noticed = false;
    }
    d.setStage(d.stage + 1);
    this.sound('music_box', { pos: d.eyePoint, volume: 0.7, rate: 1.6 })?.stop(1.4);
    return true;
  }

  /* ---------- 12. lights out, and she is right there ---------- */
  blackoutStand() {
    const g = this.game;
    const spot = this.ahead(1.5);
    if (spot.distanceTo(g.player.pos) < 0.7) return false;
    for (let i = 0; i < 5; i++) this.later(i * 0.09, () => (g.lights.dim = i % 2 ? 1 : 0.1));
    this.later(0.45, () => {
      g.lights.dim = 0;
      g.flashlight.blink(0.85);
      g.hud.blackout(0.8);
      this.sound('power_down', { volume: 0.6, rate: 1.7 });
    });
    this.later(1.3, () => {
      g.lights.dim = 1;
      const at = this.ahead(1.35);
      this.apparition(chance(0.5) ? 'stand' : 'lunge', at, { height: 1.95, life: 0.65, glow: 0.14 });
      this.sound('scream', { volume: 1 });
      this.shake(1.25);
      this.later(0.65, () => g.flashlight.blink(0.22));
    });
    this.survived();
    return true;
  }

  /* ---------- 13. bones ---------- */
  skullTurn() {
    const g = this.game;
    const s = g.world.anchors.turnSkull;
    if (g.world.current !== 'library' || s.position.distanceTo(g.player.pos.clone().setY(1.6)) > 5.5) return false;
    const from = s.rotation.y;
    const to = Math.atan2(g.camera.position.x - s.position.x, g.camera.position.z - s.position.z);
    g.timers.tween(0.55, (t) => (s.rotation.y = from + (to - from) * t * t));
    this.sound('scrape', { pos: s.position, volume: 1.4, rate: 0.6 });
    this.later(0.55, () => this.sound('sting', { volume: 0.35, rate: 1.5 }));
    this.survived();
    return true;
  }

  skeletonDrop() {
    const g = this.game;
    const c = g.world.anchors.closet;
    if (this.fired.has('skeleton') || g.world.current !== 'library' || c.pos.distanceTo(g.player.pos) > 3.6) return false;
    this.fired.add('skeleton');
    const sk = new THREE.Group();
    const bone = M.bone();
    const add = (geo, x, y, z, rz = 0) => {
      const m = new THREE.Mesh(geo, bone);
      m.position.set(x, y, z);
      m.rotation.z = rz;
      sk.add(m);
    };
    const skull = skullMesh(1.15);
    skull.position.set(0, 1.55, 0);
    sk.add(skull);
    add(new THREE.CylinderGeometry(0.025, 0.025, 0.62, 6), 0, 1.22, -0.02);
    for (let i = 0; i < 5; i++) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(0.15 - i * 0.008, 0.013, 5, 18, Math.PI * 1.7), bone);
      rib.position.set(0, 1.42 - i * 0.075, 0);
      rib.rotation.set(Math.PI / 2, 0, -Math.PI * 0.35);
      sk.add(rib);
    }
    add(new THREE.TorusGeometry(0.11, 0.03, 6, 14), 0, 0.9, 0);
    for (const s of [-1, 1]) {
      add(new THREE.CylinderGeometry(0.022, 0.016, 0.62, 6), s * 0.24, 1.14, 0, s * 0.22);
      add(new THREE.CylinderGeometry(0.028, 0.02, 0.82, 6), s * 0.1, 0.46, 0, s * 0.05);
    }
    const base = new THREE.Vector3(c.pos.x, 0, c.pos.z + 0.15);
    sk.position.copy(base);
    sk.rotation.y = Math.PI;
    g.world.rooms.library.group.add(sk);
    this.skeleton = sk;
    this.sound('door_slam', { pos: base, volume: 1 });
    g.timers.tween(0.25, (t) => {
      c.hinges[0].rotation.y = -t * 1.9;
      c.hinges[1].rotation.y = t * 1.9;
    });
    g.timers.tween(0.22, (t) => {
      sk.rotation.x = -t * 0.42; // lurches out at you
      sk.position.z = base.z - t * 0.75;
    });
    this.later(1.7, () =>
      g.timers.tween(0.45, (t) => {
        const e = t * t;
        sk.rotation.x = -0.42 - e * 1.05;
        sk.position.y = e * 0.1;
      }),
    );
    this.later(2.1, () => {
      this.sound('thud', { pos: base, volume: 1.2 });
      this.sound('glass_break', { pos: base, volume: 0.4, rate: 0.55 });
      this.shake(0.8);
    });
    this.sound('sting', { volume: 0.7 });
    this.survived();
    this.startCooldown('skeletonDrop');
    return true;
  }

  /* ---------- 14. nothing at all ---------- */
  fakeout() {
    const g = this.game;
    if (chance(0.4)) return this.blackCat();
    const at = this.ahead(rand(1.6, 3), rand(-1, 1));
    const book = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.06, 0.27), pick([M.red(), M.books(), M.porcelain()]));
    book.position.set(at.x, at.y + 2.1, at.z);
    g.scene.add(book);
    const floor = at.y + 0.04;
    g.timers.tween(
      0.62,
      (t) => {
        book.position.y = floor + (2.1 - 0.04) * (1 - t * t);
        book.rotation.set(t * 5, t * 3, 0);
      },
      () => {
        book.rotation.set(0, rand(6), 0);
        this.sound(chance(0.4) ? 'glass_break' : 'thud', { pos: book.position, volume: 0.9, rate: rand(1, 1.4) });
        this.shake(0.35);
        this.later(20, () => g.scene.remove(book));
      },
    );
    return true;
  }

  creaks() {
    const p = this.game.player.pos;
    const at = { x: p.x + rand(-5, 5), y: p.y + rand(0, 3), z: p.z + rand(-5, 5) };
    this.sound(pick(['creak', 'creak', 'knock', 'scrape']), { pos: at, volume: 0.8, rate: rand(0.6, 1.2) });
    return true;
  }

  /* ---------- 15. she runs at you ---------- */
  rush() {
    const g = this.game;
    if (this.rushing) return false;
    // from as far down your line of sight as the house allows
    const from = this.ahead(9);
    if (from.distanceTo(g.player.pos) < 4) return false;
    const role = pick(['stalk', 'lunge', 'creep', 'red', 'jeans', 'bent', 'bent'].filter((r) => r === 'bent' || sprites.bodies[r]));
    const crawl = role === 'creep' ? 1 : 0;
    const board = new Billboard(role === 'bent' ? CRAWL : sprites.bodies[role], role === 'bent' ? 1.15 : crawl ? 1.45 : 2, { glow: 0.16, crawl });
    board.mesh.position.copy(from);
    board.face(g.camera);
    g.scene.add(board.mesh);
    const face = pick(sprites.faces);
    g.flashlight.blink(0.25);
    this.sound('shriek', { pos: from, volume: 1.5, ref: 8 });
    this.later(0.35, () => (this.rushing = { board, t: 0, face }));
    this.survived();
    return true;
  }

  updateRush(dt) {
    const r = this.rushing;
    if (!r) return;
    const g = this.game;
    const m = r.board.mesh;
    r.t += dt;
    const dx = g.player.pos.x - m.position.x;
    const dz = g.player.pos.z - m.position.z;
    const left = Math.hypot(dx, dz);
    const speed = 5.5 + r.t * 5;
    m.position.x += (dx / left) * speed * dt;
    m.position.z += (dz / left) * speed * dt;
    r.board.animate(dt, speed * 0.6);
    r.board.face(g.camera);
    m.position.y = g.player.pos.y + r.board.bob;
    this.shake(dt * 1.6);
    if (left < 0.9 || r.t > 3) {
      g.scene.remove(m);
      this.rushing = null;
      g.blood.flash(r.face, 260);
      this.sound('scream_close', { volume: 1.2 });
      this.shake(1.3);
      g.flashlight.blink(0.3);
    }
  }

  /** Something that only looks like her for half a second. */
  harmless(force = false) {
    const all = { ratJump, batSwarm, catLeap, jackBox };
    if (!this.fakes.length) this.fakes = Object.keys(all).sort(() => Math.random() - 0.5);
    const name = this.fakes.pop();
    if (!force && (this.game.ghost.state === 'chase' || this.game.ghost.distance < 6)) return false;
    return all[name](this);
  }

  ratJump() { return ratJump(this); }
  batSwarm() { return batSwarm(this); }
  catLeap() { return catLeap(this); }
  jackBox() { return jackBox(this); }

  /* ---------- 16. a face from the edge of your eye ---------- */
  popScare() {
    const g = this.game;
    g.blood.pop(pick(sprites.faces), pick(['up', 'left', 'right']));
    this.sound(pick(['scream_close', 'shriek', 'scream']), { volume: 0.9, rate: rand(0.95, 1.2) });
    this.sound('sting', { volume: 0.8 });
    this.shake(1.2);
    this.survived();
    return true;
  }

  /* ---------- scheduling ---------- */
  startCooldown(name) {
    this.cooldown = S.bigCooldown * this.level.cooldown;
    this.tension = Math.max(0, this.tension - 55);
    this.last.set(name, this.time);
    this.recentBig.push(name);
    if (this.recentBig.length > 3) this.recentBig.shift();
  }

  /** Runs a big scare if the cooldown allows. */
  big(name) {
    if (this.cooldown > 0) return false;
    if (!this[name]()) return false;
    this.startCooldown(name);
    return true;
  }

  force(name) {
    const was = this.cooldown;
    const ok = this[name](true);
    if (!ok) this.cooldown = was;
    return ok;
  }

  triggers() {
    const g = this.game;
    const p = g.player.pos;
    const room = g.world.current;
    const once = (id, when, fn) => {
      if (this.fired.has(id) || !when) return;
      if (fn()) this.fired.add(id);
    };
    once('firstCat', room === 'hall' && p.z < -2.5, () => this.blackCat(true));
    once('firstWindow', room === 'hall' && p.z < -7 && this.time > 15 && Math.cos(g.player.yaw) > 0.7, () => this.lightningFigure());
    once('chandelier', room === 'hall' && p.z < -9.8 && p.z > -12 && Math.cos(g.player.yaw) > 0.5 && (g.keys >= 1 || this.time > 110), () => this.big('chandelierCrash'));
    once('closet', room === 'library' && this.time > 10 && p.z > -14, () => this.big('skeletonDrop'));
    once('skull', room === 'library' && p.x < -9.5 && p.z < -12.5, () => this.skullTurn());
    once('hand', room === 'kids' && Math.hypot(p.x + 10.2, p.z + 4.2) < 1.7, () => this.big('handGrab'));
    once('curtain', room === 'living' && p.x < -10.3 && p.z < -6, () => this.big('handGrab'));
    if (room !== this.prevRoom) {
      // slam the way back shut now and then
      if ((room === 'living' || room === 'library' || room === 'kitchen' || room === 'basement') && this.time > 25 && chance(0.28)) this.later(1.4, () => this.big('doorSlam'));
      this.prevRoom = room;
    }
  }

  update(dt) {
    const g = this.game;
    this.time += dt;
    this.cooldown -= dt;
    this.cat.update(dt);
    this.catIn -= dt;
    this.updateRush(dt);
    this.updateLurker(dt);
    this.updateMirror(dt);

    for (let i = this.extras.length - 1; i >= 0; i--) {
      const e = this.extras[i];
      e.left -= dt;
      e.board.face(g.camera);
      if (e.left <= 0) {
        g.scene.remove(e.board.mesh);
        this.extras.splice(i, 1);
      }
    }
    if (this.figureTime > 0) {
      this.figureTime -= dt;
      this.figure.face(g.camera);
      this.figure.mesh.visible = this.figureTime > 0 && (g.weather.isFlashing || this.figureTime > 0.45);
    }
    if (g.safe || g.player.locked) return;

    const near = g.ghost.active ? clamp(1 - g.ghost.distance / 14, 0, 1) : 0;
    this.tension = clamp(this.tension + dt * (1.1 + near * 3 + (g.power.isOut ? 1.4 : 0) + (g.blind ? 1.6 : 0) + g.keys * 0.25), 0, 100);
    this.triggers();

    this.ambientIn -= dt;
    if (this.ambientIn <= 0) {
      this.ambientIn = randRange(S.ambientEvery) * this.level.cooldown;
      const options = ['whispers', 'creaks', 'creaks', 'whispers', 'whispers', 'fakeout', 'painting', 'lightningFigure', 'dollCreep'];
      for (let i = 0; i < 4; i++) if (this[pick(options)]()) break;
    }

    const down = g.ghost.dead > 0; // she is shot: only the harmless things
    this.popIn = (this.popIn ?? 30) - dt;
    if (this.popIn <= 0) {
      this.popIn = 6;
      if (!down && g.ghost.state !== 'chase' && g.ghost.distance > 6 && this.popScare()) this.popIn = rand(24, 42) * this.level.cooldown;
    }

    this.fakeIn -= dt;
    if (this.fakeIn <= 0) this.fakeIn = this.harmless() ? rand(20, 36) * this.level.cooldown : 6;

    // enough dread built up: spend it
    if (!down && this.cooldown <= 0 && this.tension >= 45 && this.time > 20 && g.ghost.distance > 5) {
      const pool = ['faceFlash', 'blackoutStand', 'handGrab', 'doorSlam', 'ceilingDrop', 'skullTurn', 'skeletonDrop', 'rush', 'rush'];
      if (g.keys === 0) pool.splice(pool.indexOf('ceilingDrop'), 1);
      const fresh = pool.filter((n) => !this.recentBig.includes(n));
      for (let i = 0; i < 6; i++) if (this.big(pick(fresh.length ? fresh : pool))) break;
    }
  }

  dispose() {
    this.mirror?.dispose();
  }
}

