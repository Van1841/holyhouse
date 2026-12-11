/**
 * The mystery of the house: charms you collect and use against her, the fires,
 * the tap and gramophone, the bats in the cellar, and the one book that talks.
 */
import * as THREE from 'three';
import { M } from '../world/materials.js';
import { decals } from '../world/textures.js';
import { createBat } from '../world/bats.js';
import { rand, pick, shuffle } from '../core/utils.js';
import { settings } from '../core/settings.js';

export const ITEMS = {
  wood: { name: 'Firewood', found: 'Dry sticks. Feed a fireplace: she cannot bear a living fire.' },
  salt: { name: 'Salt', found: 'A pouch of salt. When she is close, throw it (Q): she flees for 40 seconds.' },
  water: { name: 'Holy water', found: 'A vial of holy water. When you can see her, throw it (R): she is down for a whole minute.' },
  bullet: { name: 'Silver bullet', found: 'A silver bullet. One more shot in the revolver.' },
};

/** Where the book may be lying tonight: room, x, height above its floor, z. */
const SHELVES = [
  ['library', -8.4, 1.45, -17.9],
  ['library', -11.35, 1.45, -18.3],
  ['library', -6.2, 1.45, -21.35],
  ['living', -4.9, 1.45, -0.66],
  ['kids', -2.62, 1.2, -6.75],
  ['lounge', -2.66, 1.45, -19.9],
];

const OPENINGS = [
  'The ink crawls, {name}. It writes while you watch:',
  'A dead leaf marks the page. Under it, in her hand:',
  'The pages turn on their own, and stop:',
  'Blood rises through the paper and spells:',
  'Someone has torn this page and put it back:',
  'The book exhales dust. Then words:',
];
const RIDDLES = [
  '"What you seek is in the {room}.\nDo not look high. Do not look away.\n{clue}."',
  '"Count your steps to the {room}.\nWhere my fingers rested last…\n{clue}."',
  '"He hid it from me in the {room}.\nHe thought I would never find it.\n{clue}."',
  '"The {room} keeps my secret.\nGo softly. I am listening.\n{clue}."',
  '"I dreamt of gold in the {room}.\nThe dream said only this:\n{clue}."',
];
const WARNINGS = ['She knows you are reading.', 'Close it before she reads over your shoulder.', 'Your name is already on the next page.', 'The candle bends towards you. Hurry.'];

const tmp = new THREE.Vector3();

export class Charms {
  constructor(game) {
    this.game = game;
    this.inv = { wood: 1, salt: 0, water: 0 };
    this.told = new Set();
    this.bats = [];
    this.puffs = [];
    this.batsFlown = false;
    this.water = null;
    this.song = null;
    this.reading = null;
    this.reads = 0;
    this.deck = { open: shuffle(OPENINGS), riddle: shuffle(RIDDLES) };
    if (!game.tour) this.scatter();
    this.placeBook();
  }

  /** Charms lying about, somewhere new every night. */
  scatter() {
    const g = this.game;
    const nodes = shuffle(g.nav.nodes.filter((n) => g.world.isOpen(g.world.roomAt(n.p) || 'foyer') && g.world.roomAt(n.p) && g.world.roomAt(n.p) !== 'stairwell'));
    const list = ['salt', 'salt', 'salt', 'water', 'water', 'bullet', 'bullet', 'wood', 'wood', 'wood', 'wood', 'wood'];
    list.forEach((kind, i) => {
      const n = nodes[i % nodes.length];
      if (!n) return;
      const x = n.p.x + rand(-0.5, 0.5);
      const z = n.p.z + rand(-0.5, 0.5);
      g.world.pickup(kind, g.world.roomAt(n.p), x, n.p.y, z);
    });
  }

  give(kind, quiet = false) {
    const g = this.game;
    if (kind === 'bullet') g.gun.ammo++;
    else this.inv[kind]++;
    g.audio.play('pickup', { volume: 0.9 });
    if (!quiet) g.hud.message(this.told.has(kind) ? `${ITEMS[kind].name} collected.` : ITEMS[kind].found, 'phew');
    this.told.add(kind);
  }

  /** Salt (Q) or holy water (R). Nothing is wasted if she is not there. */
  use(kind) {
    const g = this.game;
    if (g.player.locked || g.state !== 'play' || g.tour) return;
    if (!this.inv[kind]) return g.hud.message(`No ${ITEMS[kind].name.toLowerCase()}. Search the house for some.`);
    const chaser = g.escape?.chaser;
    const near = chaser ? chaser.mesh.position.distanceTo(g.player.pos) < 14 : g.ghost.active && g.ghost.distance < (kind === 'salt' ? 9 : 11);
    if (!near) return g.hud.message('She is not close enough. Keep it.');
    this.inv[kind]--;
    g.weather.strike(0.8);
    g.player.addShake(0.4);
    g.audio.play('sting', { volume: 0.7, rate: 0.7 });
    if (kind === 'salt') {
      g.audio.play('hiss', { volume: 1.2 });
      if (chaser) chaser.mesh.position.z -= 12;
      else g.ghost.banish(40);
      this.puff(tmp.copy(g.player.eye).addScaledVector(g.player.forward, 1.6), 0xffffff, 1.6);
      g.hud.message('She recoils from the salt. Forty seconds. Move!', 'blood');
    } else {
      g.audio.play('shriek', { volume: 1.2, rate: 0.6 });
      if (chaser) g.escape.shot();
      else g.ghost.kill(60);
      this.puff(tmp.copy(g.player.eye).addScaledVector(g.player.forward, 1.8), 0x80c0ff, 2.2);
      g.hud.message('It burns her! One minute of peace.', 'blood');
    }
  }

  stoke(fire) {
    const g = this.game;
    if (!this.inv.wood) return g.hud.message('You need wood. Pick up sticks around the house.');
    this.inv.wood--;
    fire.fuel = Math.min(900, fire.fuel + 240);
    fire.ward = 45; // a fire you fed keeps her out of the room
    g.audio.play('thud', { pos: fire.pos, volume: 0.9, rate: 1.4 });
    g.audio.play('crack', { pos: fire.pos, volume: 0.8, delay: 0.3 });
    this.puff(fire.pos, 0xff8020, 1.4);
    if (g.ghost.active && g.ghost.pos.distanceTo(g.player.pos) < 16) {
      g.ghost.banish(35);
      g.hud.message('The fire roars. She flees from it. Search now!', 'blood');
    } else g.hud.message('The fire roars. For 45 seconds she will not enter this room.', 'phew');
  }

  tap(state) {
    const g = this.game;
    state.on = !state.on;
    state.time = 0;
    g.audio.play('click', { pos: state.source, volume: 1, rate: 0.7 });
    this.water?.stop(0.3);
    this.water = state.on ? g.audio.play('water', { pos: state.source, volume: 1.2, loop: true, ref: 3 }) : null;
    if (!state.on) return;
    if (g.tour || !g.ghost.active) return g.hud.message('Water thunders into the sink. Anything in the house can hear it.');
    g.ghost.lure(state.pos, 25);
    g.hud.message('She turns towards the sound of water. Slip away!', 'blood');
  }

  gramophone(state) {
    const g = this.game;
    state.on = !state.on;
    g.audio.play('click', { pos: state.pos, volume: 1, rate: 0.8 });
    this.song?.stop(0.4);
    this.song = state.on ? g.audio.play('gramophone', { pos: state.pos, volume: 1.3, loop: true, ref: 4 }) : null;
    if (state.on && !g.tour && g.ghost.active) {
      g.ghost.lure(state.pos, 20);
      g.hud.message('Her song. She cannot help but go to it.', 'blood');
    }
  }

  puff(at, color, size) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: decals.glow(), color, transparent: true, depthWrite: false, opacity: 0.7 }));
    s.position.copy(at);
    this.game.scene.add(s);
    this.puffs.push({ s, t: 0, size });
  }

  /** The cellar has been shut a long time: its tenants leave all at once. */
  releaseBats() {
    const g = this.game;
    this.batsFlown = true;
    for (let i = 0; i < 22; i++) {
      const bat = createBat();
      bat.group.scale.setScalar(rand(0.3, 0.6));
      const from = new THREE.Vector3(rand(9, 14), rand(-2.4, -0.8), rand(-25, -21));
      bat.group.position.copy(from);
      g.scene.add(bat.group);
      this.bats.push({ ...bat, from, t: -rand(0.9), side: rand(-1.6, 1.6), up: rand(-0.3, 0.9), phase: rand(6) });
    }
    for (let i = 0; i < 9; i++) this.puff(tmp.set(rand(6, 14), rand(-3.6, -1.6), rand(-24, -16)), 0x8a7658, rand(1.5, 3));
    g.audio.play('bats', { volume: 1.6 });
    g.audio.play('bats', { volume: 1, rate: 1.3, delay: 0.4 });
    g.audio.play('creak', { volume: 0.8, rate: 0.6 });
    g.player.addShake(0.5);
    g.hud.message('Nobody has opened this cellar for years…', 'phew');
  }

  placeBook() {
    const g = this.game;
    const [room, x, y, z] = pick(SHELVES.filter((s) => g.world.isOpen(s[0])));
    const book = new THREE.Group();
    const part = (w, h, d, mat, px = 0, py = 0, pz = 0) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(px, py, pz);
      book.add(m);
    };
    const leather = new THREE.MeshStandardMaterial({ color: 0x7a0808, roughness: 0.5, emissive: 0x4a0000, emissiveIntensity: 0.8 });
    part(0.22, 0.3, 0.025, leather, 0, 0, 0.03);
    part(0.22, 0.3, 0.025, leather, 0, 0, -0.03);
    part(0.025, 0.3, 0.085, leather, -0.11);
    part(0.19, 0.27, 0.036, M.sheet(), 0.008);
    part(0.07, 0.07, 0.008, M.brass(), 0, 0.02, 0.046);
    for (const s of [-1, 1]) part(0.2, 0.012, 0.006, M.brass(), 0, s * 0.12, 0.045);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: decals.glow(), color: 0xff3010, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    halo.scale.setScalar(0.7);
    book.add(halo);
    const pos = new THREE.Vector3(x, g.world.rooms[room].y0 + y, z);
    book.position.copy(pos);
    g.world.rooms[room].group.add(book);
    this.book = { group: book, halo, pos, room };
    g.world.interact({ id: 'tome', room, pos: pos.clone(), radius: 0.3, prompt: 'Open the whispering book', use: () => this.read() });
  }

  read() {
    const g = this.game;
    if (this.reading) return;
    g.audio.play('paper', { volume: 1.4 });
    g.audio.play('whisper', { volume: 1.2 });
    g.audio.play('thunder', { volume: 0.9, delay: 0.5 });
    g.weather.strike(1);
    g.player.addShake(0.7);
    g.lights.dim = 0.08;
    g.timers.after(2.6, () => (g.lights.dim = 1));

    const left = g.keyRing.hidden.filter((k) => !k.found);
    let text;
    if (g.tour) text = '"Welcome, guest.\nTonight the pages are blank.\nI am only watching."';
    else if (!left.length) text = '"You have them all, {name}.\nThe front door. The forest.\nDo not look back."';
    else {
      const key = left[this.reads % left.length];
      if (!this.deck.riddle.length) this.deck.riddle = shuffle(RIDDLES);
      const room = g.world.rooms[g.world.spots[key.spot.id].room].label.toUpperCase();
      text = this.deck.riddle.pop().replace('{room}', room).replace('{clue}', key.spot.clue);
    }
    if (!this.deck.open.length) this.deck.open = shuffle(OPENINGS);
    const name = settings.playerName || 'stranger';
    const first = this.deck.open.pop().replace('{name}', name);
    text = text.replace('{name}', name);
    g.hud.tome({ first, text, warn: pick(WARNINGS) });
    if (!g.tour) {
      g.journal.push({ type: 'clue', title: 'From the whispering book', text: text.replace(/\n/g, ' ') });
      if (!this.reads) {
        this.give('salt', true);
        this.give('wood', true);
        g.timers.after(7, () => g.hud.message('Pressed between its pages: a pouch of salt (Q) and a dry stick.', 'phew'));
      }
    }
    this.reads++;
    this.reading = 0.01;
  }

  close() {
    if (!this.reading || this.reading < 0.8) return;
    this.reading = null;
    this.game.hud.tome(null);
  }

  update(dt) {
    const g = this.game;
    if (g.input.take('salt')) this.use('salt');
    if (g.input.take('water')) this.use('water');

    const b = this.book;
    const t = g.time;
    b.halo.material.opacity = 0.3 + Math.max(0, Math.sin(t * 2.4)) * 0.35;
    b.group.position.y = b.pos.y + Math.sin(t * 1.8) * 0.02;
    b.group.rotation.y = Math.sin(t * 0.7) * 0.5;
    if (this.reading) {
      this.reading += dt;
      b.group.position.y += Math.min(0.35, this.reading * 0.5);
      b.group.rotation.y = this.reading * 7;
      if (this.reading > 12) this.close();
    }

    if (!this.batsFlown && g.world.current === 'basement') this.releaseBats();
    for (let i = this.bats.length - 1; i >= 0; i--) {
      const bat = this.bats[i];
      bat.t += dt / 2.6;
      const k = Math.max(0, bat.t);
      const p = bat.group.position;
      // out of the dark, past your head and up the stairs
      const mid = tmp.copy(g.player.eye);
      const end = { x: 3.5, y: -0.3, z: -14 };
      const a = Math.min(1, k * 1.6);
      const c = Math.max(0, k * 1.6 - 1) / 0.6;
      p.lerpVectors(bat.from, mid, a);
      p.x += bat.side * Math.sin(a * Math.PI * 0.8);
      p.y += bat.up * a + Math.sin(k * 20 + bat.phase) * 0.1;
      if (c > 0) p.set(p.x + (end.x - p.x) * c, p.y + (end.y - p.y) * c, p.z + (end.z - p.z) * c);
      bat.group.lookAt(c > 0 ? end.x : mid.x, c > 0 ? end.y : mid.y, c > 0 ? end.z : mid.z);
      bat.flap(t * 40 + bat.phase);
      if (k >= 1) {
        g.scene.remove(bat.group);
        this.bats.splice(i, 1);
      }
    }
    for (let i = this.puffs.length - 1; i >= 0; i--) {
      const p = this.puffs[i];
      p.t += dt;
      p.s.scale.setScalar(p.size * (0.3 + p.t * 0.7));
      p.s.position.y += dt * 0.25;
      p.s.material.opacity = Math.max(0, 0.55 * (1 - p.t / 2.2));
      if (p.t > 2.2) {
        g.scene.remove(p.s);
        this.puffs.splice(i, 1);
      }
    }
    const tap = g.world.tap;
    if (tap.on && tap.time > 40) this.tap(tap);
    for (const fire of g.world.fires) {
      fire.ward = Math.max(0, (fire.ward || 0) - dt);
      if (fire.ward && g.ghost.active && g.world.roomAt(g.ghost.pos) === fire.room && g.world.current === fire.room) {
        g.ghost.banish(12);
        g.hud.message('She will not cross the firelight.', 'phew');
      }
      if (fire.room === g.world.current && fire.fuel > 0 && fire.fuel < 30 && !fire.warned) {
        fire.warned = true;
        g.hud.message('The fire is dying. Feed it some wood.', 'blood');
      }
      if (fire.fuel > 60) fire.warned = false;
    }
  }

  dispose() {
    this.water?.stop(0.1);
    this.song?.stop(0.1);
  }
}
