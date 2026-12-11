/**
 * The Endless Hall. The corridor repeats every 8 m and fog hides the far end, so
 * the player can be wrapped around invisibly. Each pass is either clean or has
 * exactly one wrong thing in it. Wrong -> turn back. Clean -> walk on.
 */
import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { Builder } from '../world/builder.js';
import { M, decalMaterial } from '../world/materials.js';
import { decals, textPanel } from '../world/textures.js';
import { Painting, flameSprite, skullMesh } from '../world/decor.js';
import { Billboard } from '../entities/billboard.js';
import { sprites } from '../core/assets.js';
import { chance, pick, shuffle } from '../core/utils.js';

const L = CONFIG.loop;
const P = 8; // length of one repeat
const X = 60; // the hall lives far away from the house
const HALF = 1.6;
const SEEN = {
  eyes: 'the portrait was bleeding', portrait: 'the portrait changed', extraDoor: 'there was an extra door', noLamp: 'a lamp was missing', blood: 'blood had appeared',
  doll: 'the doll was there', redLamp: 'the lamp turned red', upsideDown: 'the portrait hung upside down', woman: 'she was standing there', skulls: 'skulls had appeared', ajar: 'a door was open', footprints: 'there were footprints',
};
const ANOMALIES = ['eyes', 'portrait', 'extraDoor', 'noLamp', 'blood', 'doll', 'redLamp', 'upsideDown', 'woman', 'skulls', 'ajar', 'footprints'];

export class AnomalyLoop {
  constructor(game) {
    this.game = game;
    const m = game.world;
    const group = new THREE.Group();
    m.root.add(group);
    m.rooms.loop = { id: 'loop', x0: X - HALF, x1: X + HALF, z0: -200, z1: 200, y0: 0, h: 3.4, adj: [], label: 'The Endless Hall', group };
    group.visible = false;
    this.group = group;
    for (const s of [-1, 1]) m.col.addBox(X + s * HALF - 0.06, X + s * HALF + 0.06, -200, 200, 0, 3.4);
    m.col.addFloor(X - HALF, X + HALF, -200, 200, 0);

    this.segments = [];
    for (let k = -4; k <= 4; k++) this.segments.push(this.buildSegment(k));
    this.buildExtras();
    this.count = 0;
    this.solved = false;
    this.inside = false;
    this.anomaly = null;
    this.deck = [];
    this.target = null;
  }

  buildSegment(k) {
    const m = this.game.world;
    const g = new THREE.Group();
    g.position.set(X, 0, k * P);
    this.group.add(g);
    const b = new Builder();
    b.box(M.floor(), HALF * 2, 0.1, P, 0, -0.05, 0);
    b.box(M.ceiling(), HALF * 2, 0.1, P, 0, 3.45, 0);
    for (const s of [-1, 1]) {
      b.box(M.wallRed(), 0.12, 3.4, P, s * HALF, 1.7, 0);
      b.box(M.oldWood(), 0.03, 0.82, P, s * (HALF - 0.07), 0.57, 0);
      b.box(M.wood(), 0.07, 0.08, P, s * (HALF - 0.09), 1.02, 0);
      b.box(M.wood(), 0.06, 0.16, P, s * (HALF - 0.085), 0.08, 0);
      b.box(M.wood(), 0.09, 0.12, P, s * (HALF - 0.1), 3.34, 0);
      for (let z = -3.5; z < 4; z += 1) b.box(M.wood(), 0.04, 0.74, 0.05, s * (HALF - 0.09), 0.57, z);
    }
    // frame arch marks every repeat
    b.box(M.wood(), HALF * 2, 0.22, 0.24, 0, 3.28, -4);
    for (const s of [-1, 1]) b.box(M.wood(), 0.14, 3.3, 0.24, s * (HALF - 0.1), 1.65, -4);
    b.plane(M.rug(), 1.5, P, 0, 0.012, 0, -Math.PI / 2);
    // the door on the right
    b.box(M.wood(), 0.07, 2.4, 1.1, HALF - 0.09, 1.2, 1.4);
    for (const y of [0.55, 1.3, 2]) b.box(M.wood(), 0.11, 0.5, 0.74, HALF - 0.09, y, 1.4);
    b.sphere(M.brass(), 0.045, HALF - 0.17, 1.05, 1.05);
    for (const z of [0.82, 1.98]) b.box(M.black(), 0.1, 2.5, 0.07, HALF - 0.09, 1.25, z);
    b.box(M.black(), 0.1, 0.07, 1.23, HALF - 0.09, 2.47, 1.4);
    b.finish(g, { cast: false });

    const painting = new Painting({ group: g, x: -HALF + 0.11, y: 1.85, z: -0.5, ry: Math.PI / 2, index: 0, w: 0.8 });

    const lamp = new THREE.Group();
    const lb = new Builder();
    lb.cyl(M.brass(), 0.01, 0.01, 0.5, 0, 3.15, -2, { seg: 5 });
    lb.cyl(M.brass(), 0.16, 0.06, 0.12, 0, 2.86, -2, { seg: 12 });
    lb.finish(lamp, { cast: false });
    const flame = flameSprite('electric', 1.2);
    flame.position.set(0, 2.93, -2);
    lamp.add(flame);
    g.add(lamp);
    const light = m.lights.add({ x: X, y: 2.7, z: k * P - 2, color: 0xffc080, intensity: 8, distance: 9, kind: 'candle', room: 'loop' });

    // how many times in a row
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.55), decalMaterial(textPanel('loop0', ['0 / 4'], { size: 110 })));
    sign.position.set(HALF - 0.075, 2.05, -1.6);
    sign.rotation.y = -Math.PI / 2;
    g.add(sign);
    const rule = new THREE.Mesh(
      new THREE.PlaneGeometry(2.2, 0.55),
      decalMaterial(textPanel('rule', ['WRONG? TURN BACK', 'SAME? WALK ON'], { w: 1024, h: 256, size: 62 })),
    );
    rule.position.set(-HALF + 0.075, 2.25, 2.2);
    rule.rotation.y = Math.PI / 2;
    g.add(rule);

    // pupils follow the player inside the loop too
    return { k, g, painting, lamp, light, sign };
  }

  buildExtras() {
    const mk = (name) => {
      const g = new THREE.Group();
      g.visible = false;
      g.name = name;
      this.group.add(g);
      return g;
    };
    const decalMesh = (g, texture, w, h, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), decalMaterial(texture));
      mesh.position.set(x, y, z);
      mesh.rotation.set(rx, ry, rz, 'YXZ');
      g.add(mesh);
      return mesh;
    };
    this.extras = {};

    const door = (this.extras.extraDoor = mk('extraDoor'));
    const b = new Builder();
    b.box(M.wood(), 0.07, 2.4, 1.1, -HALF + 0.09, 1.2, -2.4);
    for (const y of [0.55, 1.3, 2]) b.box(M.wood(), 0.11, 0.5, 0.74, -HALF + 0.09, y, -2.4);
    b.sphere(M.brass(), 0.045, -HALF + 0.17, 1.05, -2.05);
    for (const z of [-2.98, -1.82]) b.box(M.black(), 0.1, 2.5, 0.07, -HALF + 0.09, 1.25, z);
    b.finish(door);

    const blood = (this.extras.blood = mk('blood'));
    decalMesh(blood, decals.words('RUN'), 1.9, 0.5, -HALF + 0.08, 1.6, 1.0, 0, Math.PI / 2, 0.08);
    decalMesh(blood, decals.hand(), 0.38, 0.38, -HALF + 0.082, 1.2, 1.9, 0, Math.PI / 2, -0.4);
    decalMesh(blood, decals.hand(), 0.34, 0.34, -HALF + 0.082, 1.35, 0.3, 0, Math.PI / 2, 0.3);

    const prints = (this.extras.footprints = mk('footprints'));
    for (let i = 0; i < 9; i++) decalMesh(prints, decals.splat(i % 4), 0.22, 0.34, (i % 2 ? 0.2 : -0.2), 0.02, 3 - i * 0.65, -Math.PI / 2, 0, 0);

    const doll = (this.extras.doll = mk('doll'));
    this.dollBoard = new Billboard(sprites.doll[1], 0.78, { glow: 0.05 });
    this.dollBoard.mesh.position.set(-0.95, 0, -1.2);
    doll.add(this.dollBoard.mesh);

    const woman = (this.extras.woman = mk('woman'));
    this.womanBoard = new Billboard(sprites.bodies.float, 2.05, { glow: 0.08 });
    this.womanBoard.mesh.position.set(-1.05, 0, -2.6);
    woman.add(this.womanBoard.mesh);

    const skulls = (this.extras.skulls = mk('skulls'));
    for (const [x, y, z, r] of [[-1.3, 0, 0.6, 1.2], [-1.15, 0, 0.9, 0.4], [-1.38, 0, 0.92, 2], [-1.25, 0.17, 0.78, 1], [-1.3, 0, 0.3, 1.7], [-1.1, 0, 0.55, 0.8]]) {
      const s = skullMesh(1);
      s.position.set(x, y, z);
      s.rotation.y = r;
      skulls.add(s);
    }

    const ajar = (this.extras.ajar = mk('ajar'));
    const dark = new THREE.Mesh(new THREE.BoxGeometry(0.02, 2.4, 1.1), new THREE.MeshBasicMaterial({ color: 0x000000 }));
    dark.position.set(HALF - 0.165, 1.2, 1.4);
    const swung = new THREE.Mesh(new THREE.BoxGeometry(0.07, 2.4, 1.05), M.wood());
    swung.position.set(HALF - 0.5, 1.2, 2.22);
    swung.rotation.y = -0.75;
    ajar.add(dark, swung);
    const eyes = new THREE.MeshBasicMaterial({ color: 0xff2010 });
    for (const dz of [-0.06, 0.06]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), eyes);
      e.position.set(HALF - 0.19, 1.68, 1.2 + dz);
      ajar.add(e);
    }

    // reward: a key on a pedestal, then a way out
    this.reward = mk('reward');
    const pb = new Builder();
    pb.box(M.stone(), 0.36, 0.9, 0.36, 0, 0.45, 0);
    pb.box(M.wood(), 0.46, 0.06, 0.46, 0, 0.93, 0);
    pb.finish(this.reward);
    this.keyMesh = new THREE.Group();
    const gold = new THREE.MeshStandardMaterial({ color: 0xd9a834, metalness: 0.9, roughness: 0.25, emissive: 0x5a3a00 });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.016, 8, 20), gold);
    ring.position.x = -0.09;
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.022, 0.022), gold);
    shaft.position.x = 0.04;
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.05, 0.022), gold);
    tooth.position.set(0.1, -0.03, 0);
    this.keyMesh.add(ring, shaft, tooth);
    this.keyMesh.position.y = 1.12;
    this.reward.add(this.keyMesh);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: decals.glow(), color: 0xffb040, opacity: 0.45, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    glow.scale.setScalar(0.8);
    glow.position.y = 1.12;
    this.reward.add(glow);

    this.exit = mk('exit');
    const eb = new Builder();
    eb.box(M.black(), HALF * 2, 3.4, 0.05, 0, 1.7, 0);
    for (const s of [-1, 1]) eb.box(M.wood(), 0.2, 2.7, 0.2, s * 0.8, 1.35, 0);
    eb.box(M.wood(), 1.8, 0.2, 0.2, 0, 2.75, 0);
    eb.finish(this.exit);
    const light = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.65), new THREE.MeshBasicMaterial({ color: 0x53698c }));
    light.position.set(0, 1.33, 0.04);
    const light2 = light.clone();
    light2.position.z = -0.04;
    light2.rotation.y = Math.PI;
    this.exit.add(light, light2);

    const m = this.game.world;
    this.keyIt = m.interact({ id: 'loopkey', room: 'loop', pos: new THREE.Vector3(), radius: 0.5, prompt: 'Take the key', enabled: false, use: () => this.takeKey() });
    this.exitIt = m.interact({ id: 'loopexit', room: 'loop', pos: new THREE.Vector3(), radius: 0.8, prompt: 'Leave the endless hall', enabled: false, use: () => this.game.exitLoop() });
  }

  /* ---------- flow ---------- */
  enter() {
    const g = this.game;
    this.inside = true;
    g.world.setCurrent('loop');
    g.player.teleport(X, 0, 2, 0);
    this.dir = -1;
    this.startPass(true);
    g.hud.loopCard(true);
    g.player.locked = true;
    this.card = true;
  }

  closeCard() {
    this.card = false;
    this.game.player.locked = false;
    this.game.hud.loopCard(false);
  }

  leave() {
    if (this.card) this.closeCard();
    this.inside = false;
    this.apply(null);
  }

  startPass(first = false) {
    const g = this.game;
    const z = g.player.pos.z;
    this.u = 0;
    this.lastZ = z;
    // the stretch where something may be wrong, a little way ahead
    this.anchor = Math.round((z + this.dir * L.anomalyAt) / P) * P;
    let next = null;
    if (!this.solved && !first && chance(L.anomalyChance)) {
      if (!this.deck.length) this.deck = shuffle(ANOMALIES);
      next = this.deck.pop();
    }
    this.apply(next);
    if (this.solved && !g.keyRing.loop.found) this.reward.visible = true;
    this.updateSigns();
  }

  apply(name) {
    // reset the previous target
    if (this.target) this.restore(this.target);
    this.target = null;
    for (const e of Object.values(this.extras)) e.visible = false;
    this.anomaly = name;
  }

  restore(s) {
    s.painting.bleed(false);
    s.painting.canvas.material = decalMaterial(s.painting.defaultMap(), { roughness: 0.6 });
    s.painting.group.rotation.z = 0;
    s.lamp.visible = true;
    s.light.on = true;
    s.light.color.set(0xffc080);
  }

  decorate(s) {
    const a = this.anomaly;
    if (!a) return;
    if (a === 'eyes') s.painting.bleed(true);
    if (a === 'portrait') s.painting.swap(2);
    if (a === 'upsideDown') s.painting.group.rotation.z = Math.PI;
    if (a === 'noLamp') {
      s.lamp.visible = false;
      s.light.on = false;
    }
    if (a === 'redLamp') s.light.color.set(0xff0a00);
    const extra = this.extras[a];
    if (extra) extra.visible = true;
  }

  updateSigns() {
    const mat = decalMaterial(textPanel('loop' + this.count, [`${this.count} / ${L.target}`], { size: 110 }));
    for (const s of this.segments) s.sign.material = mat;
  }

  takeKey() {
    this.reward.visible = false;
    this.keyIt.enabled = false;
    this.game.giveKey(this.game.keyRing.loop);
    this.exit.visible = true;
    this.exitZ = Math.round((this.game.player.pos.z + this.dir * 8) / P) * P;
    this.exitOpen = true;
  }

  judge(choseForward) {
    const g = this.game;
    const correct = choseForward ? !this.anomaly : !!this.anomaly;
    if (correct) {
      this.count = Math.min(L.target, this.count + 1);
      if (this.anomaly) g.score.anomalies++;
      g.hud.message(this.anomaly ? `RIGHT: ${SEEN[this.anomaly]}. ${this.count} of ${L.target}.` : `RIGHT: nothing was wrong. ${this.count} of ${L.target}.`, 'phew');
      g.audio.play('pickup', { volume: 0.7, rate: 0.8 + this.count * 0.12 });
    } else {
      this.count = 0;
      g.audio.play('sting', { volume: 0.8 });
      g.audio.play('child_laugh', { volume: 0.7, rate: 0.8 });
      g.blood.splash(5);
      g.player.addShake(0.8);
      g.hud.message(this.anomaly ? 'You missed it. The hall starts over.' : 'Nothing was wrong. The hall starts over.', 'blood');
    }
    if (this.count >= L.target && !this.solved) {
      this.solved = true;
      g.audio.play('key', { volume: 0.9 });
      g.hud.message('The hall gives up its secret. Walk on.', 'blood');
    }
    g.lights.dim = 0.15;
    g.timers.after(0.18, () => (g.lights.dim = 1));
  }

  update(dt) {
    if (!this.inside) return;
    const g = this.game;
    if (this.card && g.input.take('interact')) this.closeCard();
    const p = g.player.pos;
    this.u += (p.z - this.lastZ) * this.dir;
    // invisible wrap-around
    if (Math.abs(p.z) > P) {
      const shift = p.z > 0 ? -P : P;
      p.z += shift;
      this.anchor += shift;
      if (this.exitOpen) this.exitZ += shift;
      g.flashlight.light.target.position.z += shift;
      g.player.apply(0);
    }
    this.lastZ = p.z;

    for (const s of this.segments) {
      s.g.visible = Math.abs(s.k * P - p.z) < 21;
      if (s.g.visible) s.painting.update(dt, g.player.eye);
    }
    const segment = this.segments.find((s) => Math.abs(s.k * P - this.anchor) < 1);
    if (segment !== this.target) {
      if (this.target) this.restore(this.target);
      this.target = segment || null;
      if (segment) this.decorate(segment);
    }
    for (const e of Object.values(this.extras)) e.position.set(X, 0, this.anchor);
    if (this.dollBoard.mesh.parent.visible) this.dollBoard.face(g.camera);
    if (this.womanBoard.mesh.parent.visible) this.womanBoard.face(g.camera);

    if (this.reward.visible) {
      this.reward.position.set(X + 0.9, 0, this.anchor);
      this.keyIt.pos.set(X + 0.9, 1.12, this.anchor);
      this.keyIt.enabled = true;
      this.keyMesh.rotation.y += dt * 1.6;
    }
    if (this.exitOpen) {
      this.exit.position.set(X, 0, this.exitZ);
      this.exitIt.pos.set(X, 1.3, this.exitZ);
      this.exitIt.enabled = true;
      // the doorway is solid: stop in front of it
      if (Math.abs(p.z - this.exitZ) < 0.45) p.z = this.exitZ + Math.sign(p.z - this.exitZ || 1) * 0.45;
      return;
    }
    if (this.solved) {
      // once solved, the pedestal stays reachable in whichever direction you walk
      if ((p.z - this.anchor) * this.dir > 5) this.anchor += this.dir * P * 2;
      return;
    }
    if ((p.z - this.anchor) * this.dir >= L.forwardAt - L.anomalyAt) {
      this.judge(true);
      this.startPass();
    } else if (this.u <= L.backAt) {
      this.judge(false);
      this.dir = -this.dir;
      this.startPass();
    }
  }
}
