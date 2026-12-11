/**
 * The shell of the house: rooms, walls with doorways, stairs, windows,
 * and the registries (interactables, search spots, pickups) other systems use.
 */
import * as THREE from 'three';
import { Collision } from '../core/collision.js';
import { Builder } from './builder.js';
import { M, decalMaterial, additiveMaterial } from './materials.js';
import { decals } from './textures.js';
import { Door } from './doors.js';
import { Dust } from './decor.js';
import { furnish } from './rooms.js';
import { furnishSuites } from './suites.js';
import { furnishSecrets } from './secrets.js';
import { furnishUpstairs } from './upstairs.js';
import { furnishToys } from './toys.js';
import { furnishStash } from './stash.js';
import { furnishSetpieces } from './setpieces.js';
import { cornerWebs, spider } from './critters.js';
import { buildStairs } from './stairs.js';
import { rand } from '../core/utils.js';

export const WALL = 0.12;

/** Room rectangles. y0 = floor height, h = ceiling height. */
const ROOMS = {
  foyer: { x0: -7, x1: 7, z0: 0, z1: 12, y0: 0, h: 8, wall: 'wallPlum', floor: 'floor', adj: ['hall', 'kids', 'dining', 'guest', 'master'], label: 'Foyer' },
  dining: { x0: 7, x1: 19, z0: 0, z1: 12, y0: 0, h: 5, wall: 'wallGold', floor: 'floor', adj: ['foyer'], label: 'Dining Hall' },
  guest: { x0: -19, x1: -7, z0: 0, z1: 12, y0: 0, h: 4.4, wall: 'wallBlue', floor: 'floor', adj: ['foyer'], label: 'Guest Suite' },
  master: { x0: -2, x1: 12, z0: -12, z1: 0, y0: 4, h: 4.2, wall: 'wallTeal', floor: 'floor', adj: ['foyer', 'bath', 'music'], label: 'Master Bedroom' },
  bath: { x0: 0, x1: 10, z0: -22, z1: -12, y0: 4, h: 3.6, wall: 'plaster', floor: 'marble', adj: ['master'], label: 'Marble Bathroom' },
  hall: { x0: -2, x1: 2, z0: -22, z1: 0, y0: 0, h: 3.8, wall: 'wallGreen', floor: 'floor', adj: ['foyer', 'living', 'kitchen', 'library', 'stairwell'], label: 'Main Hallway' },
  living: { x0: -12, x1: -2, z0: -10, z1: 0, y0: 0, h: 3.8, wall: 'wallTeal', floor: 'floor', adj: ['hall'], label: 'Living Room' },
  kitchen: { x0: 2, x1: 11, z0: -10, z1: 0, y0: 0, h: 3.8, wall: 'plaster', floor: 'tiles', adj: ['hall'], label: 'Kitchen' },
  library: { x0: -12, x1: -2, z0: -22, z1: -11, y0: 0, h: 3.8, wall: 'wallBlue', floor: 'floor', adj: ['hall'], label: 'Library' },
  stairwell: { x0: 2, x1: 5, z0: -22, z1: -10.8, y0: -4, h: 7.8, wall: 'plaster', floor: null, adj: ['hall', 'basement'], label: 'Cellar Stairs' },
  basement: { x0: 5, x1: 15, z0: -26, z1: -13, y0: -4, h: 3.6, wall: 'stone', floor: 'stone', ceil: 'oldWood', adj: ['stairwell'], label: 'Basement' },
  kids: { x0: -12, x1: -2, z0: -10, z1: 0, y0: 4, h: 3.4, wall: 'wallPink', floor: 'floor', adj: ['foyer', 'lounge'], label: "Children's Room" },
  lounge: { x0: -12, x1: -2, z0: -22, z1: -10, y0: 4, h: 3.6, wall: 'wallGreen', floor: 'floor', adj: ['kids', 'hers'], label: 'Upstairs Sitting Room' },
  hers: { x0: -24, x1: -12, z0: -22, z1: -10, y0: 4, h: 3.8, wall: 'wallRed', floor: 'floor', adj: ['lounge'], label: 'Her Bedroom' },
  music: { x0: 12, x1: 22, z0: -12, z1: 0, y0: 4, h: 3.8, wall: 'wallBlue', floor: 'floor', adj: ['master'], label: 'Music Room' },
};

/** Doorways cut into walls. y = floor level of the opening. */
const OPENINGS = [
  { id: 'front', x: 0, z: 12, w: 2.4, h: 3.2, y: 0 },
  { id: 'arch', x: 0, z: 0, w: 3.4, h: 3.2, y: 0 },
  { id: 'living', x: -2, z: -5, w: 1.5, h: 2.6, y: 0 },
  { id: 'kitchen', x: 2, z: -5, w: 1.5, h: 2.6, y: 0 },
  { id: 'library', x: -2, z: -16, w: 1.5, h: 2.6, y: 0 },
  { id: 'cellar', x: 2, z: -11.7, w: 1.4, h: 2.6, y: 0 },
  { id: 'basement', x: 5, z: -20.9, w: 1.5, h: 2.6, y: -4 },
  { id: 'kids', x: -4.5, z: 0, w: 1.5, h: 2.6, y: 4 },
  { id: 'dining', x: 7, z: 10.9, w: 1.5, h: 2.8, y: 0 },
  { id: 'guest', x: -7, z: 5, w: 1.6, h: 2.8, y: 0 },
  { id: 'master', x: 1, z: 0, w: 1.7, h: 2.8, y: 4 },
  { id: 'bath', x: 5, z: -12, w: 1.5, h: 2.6, y: 4 },
  { id: 'lounge', x: -3.3, z: -10, w: 1.5, h: 2.6, y: 4 },
  { id: 'hers', x: -12, z: -16, w: 1.5, h: 2.6, y: 4 },
  { id: 'music', x: 12, z: -1.6, w: 1.5, h: 2.6, y: 4 },
];

/** Which rooms are cut off when a doorway is boarded up. */
const BEHIND = {
  library: ['library'], cellar: ['stairwell', 'basement'], kids: ['kids', 'lounge', 'hers'], master: ['master', 'bath', 'music'],
  dining: ['dining'], guest: ['guest'], loopdoor: ['loop'],
};

export class Mansion {
  constructor({ scene, lights, audio, weather, boarded = [] }) {
    this.closed = new Set(boarded.flatMap((id) => BEHIND[id] || []));
    this.scene = scene;
    this.lights = lights;
    this.audio = audio;
    this.weather = weather;
    this.col = new Collision();
    this.rooms = {};
    this.doors = [];
    this.doorMap = {};
    this.interactables = [];
    this.spots = {};
    this.pickups = [];
    this.paintings = [];
    this.chandeliers = [];
    this.drips = [];
    this.updaters = [];
    this.anchors = {}; // named places scares and entities care about
    this.hooks = { search: () => {}, pickup: () => {}, use: () => {} };
    this.root = new THREE.Group();
    scene.add(this.root);
    this.current = 'foyer';
    this.visible = new Set(['foyer', 'hall']);

    for (const [id, def] of Object.entries(ROOMS)) {
      const group = new THREE.Group();
      this.root.add(group);
      this.rooms[id] = { id, ...def, group, b: new Builder() };
    }
    for (const room of Object.values(this.rooms)) this.buildShell(room);
    buildStairs(this);
    this.buildDoors();
    furnish(this);
    furnishSuites(this);
    furnishSecrets(this);
    furnishUpstairs(this);
    furnishToys(this);
    furnishSetpieces(this);
    furnishStash(this); // last: it fills whatever wall is still free
    for (const room of Object.values(this.rooms)) if (room.id !== 'stairwell') cornerWebs(room, room.h > 5 ? 2.4 : 1.3);
    spider(this, 'hall', 1.5, -20.9, 1.4);
    spider(this, 'library', -11, -11.8, 1.3);
    spider(this, 'basement', 5.8, -25.2, 1.2);
    spider(this, 'foyer', -6.4, 11.4, 3.4);
    for (const id of boarded) this.boardUp(id);
    for (const room of Object.values(this.rooms)) room.b.finish(room.group);
    this.dust = new Dust(scene);
    this.setCurrent('foyer');
  }

  /* ---------- shell ---------- */
  buildShell(room) {
    const { x0, x1, z0, z1, y0, h, b } = room;
    const w = x1 - x0;
    const d = z1 - z0;
    const cx = (x0 + x1) / 2;
    const cz = (z0 + z1) / 2;
    if (room.floor) {
      b.box(M[room.floor](), w, 0.1, d, cx, y0 - 0.05, cz);
      this.col.addFloor(x0, x1, z0, z1, y0);
    }
    b.box((room.ceil ? M[room.ceil] : M.ceiling)(), w, 0.1, d, cx, y0 + h + 0.05, cz);
    // exposed beams
    if (room.id !== 'stairwell') {
      for (let bz = z0 + 1.6; bz < z1 - 0.5; bz += 2.6) b.box(M.wood(), w, 0.17, 0.2, cx, y0 + h - 0.085, bz);
    }
    for (const side of ['n', 's', 'w', 'e']) this.buildWall(room, side);
  }

  /** Inner-face position on a wall. `along` is world x (n/s) or z (w/e). */
  wallPoint(roomId, side, along, y, off = 0) {
    const r = this.rooms[roomId];
    const o = WALL + off;
    if (side === 'n') return { x: along, y: r.y0 + y, z: r.z0 + o, ry: 0 };
    if (side === 's') return { x: along, y: r.y0 + y, z: r.z1 - o, ry: Math.PI };
    if (side === 'w') return { x: r.x0 + o, y: r.y0 + y, z: along, ry: Math.PI / 2 };
    return { x: r.x1 - o, y: r.y0 + y, z: along, ry: -Math.PI / 2 };
  }

  buildWall(room, side) {
    const { x0, x1, z0, z1, y0, h, b, id } = room;
    const alongX = side === 'n' || side === 's';
    const line = side === 'n' ? z0 : side === 's' ? z1 : side === 'w' ? x0 : x1;
    const from = alongX ? x0 : z0;
    const to = alongX ? x1 : z1;
    const holes = OPENINGS.filter((o) => {
      const onLine = Math.abs((alongX ? o.z : o.x) - line) < 0.05;
      const a = alongX ? o.x : o.z;
      return onLine && a > from && a < to && o.y >= y0 - 0.01 && o.y < y0 + h;
    }).map((o) => ({ a0: (alongX ? o.x : o.z) - o.w / 2, a1: (alongX ? o.x : o.z) + o.w / 2, y0: o.y, y1: o.y + o.h }));

    const cuts = [...new Set([from, to, ...holes.flatMap((o) => [o.a0, o.a1])])].sort((a, c) => a - c);
    const inner = side === 'n' || side === 'w' ? line + WALL / 2 : line - WALL / 2;
    const dir = side === 'n' || side === 'w' ? 1 : -1;
    const wallMat = M[room.wall]();
    const panelled = ['foyer', 'hall', 'living', 'library'].includes(id);
    const trim = M.wood();

    const piece = (mat, a, c, ya, yb, depth, offset) => {
      const len = c - a;
      const mid = (a + c) / 2;
      const pos = inner + dir * offset;
      if (alongX) b.box(mat, len, yb - ya, depth, mid, (ya + yb) / 2, pos);
      else b.box(mat, depth, yb - ya, len, pos, (ya + yb) / 2, mid);
    };

    for (let i = 0; i < cuts.length - 1; i++) {
      const a = cuts[i];
      const c = cuts[i + 1];
      if (c - a < 0.02) continue;
      const mid = (a + c) / 2;
      let spans = [[y0, y0 + h]];
      for (const o of holes.filter((q) => mid > q.a0 && mid < q.a1)) {
        spans = spans.flatMap(([s0, s1]) => {
          const out = [];
          if (o.y0 > s0) out.push([s0, Math.min(o.y0, s1)]);
          if (o.y1 < s1) out.push([Math.max(o.y1, s0), s1]);
          return out;
        });
      }
      for (const [s0, s1] of spans) {
        piece(wallMat, a, c, s0, s1, WALL, 0);
        if (alongX) this.col.addBox(a, c, inner - WALL / 2, inner + WALL / 2, s0, s1);
        else this.col.addBox(inner - WALL / 2, inner + WALL / 2, a, c, s0, s1);
        if (Math.abs(s0 - y0) < 0.01 && id !== 'basement' && id !== 'stairwell') {
          piece(trim, a, c, s0, s0 + 0.16, 0.03, WALL / 2 + 0.015); // skirting
          if (panelled) {
            piece(trim, a, c, s0 + 0.98, s0 + 1.06, 0.05, WALL / 2 + 0.025); // dado rail
            piece(M.oldWood(), a, c, s0 + 0.16, s0 + 0.98, 0.012, WALL / 2 + 0.006);
            for (let p = a + 0.35; p < c - 0.2; p += 0.7) piece(trim, p - 0.02, p + 0.02, s0 + 0.2, s0 + 0.95, 0.02, WALL / 2 + 0.022);
          }
        }
        if (Math.abs(s1 - (y0 + h)) < 0.01 && id !== 'basement') piece(trim, a, c, s1 - 0.12, s1, 0.06, WALL / 2 + 0.03); // crown
      }
    }
    // door frames
    for (const o of holes) {
      const t = 0.09;
      piece(trim, o.a0 - t, o.a0, o.y0, o.y1 + t, 0.07, WALL / 2 + 0.02);
      piece(trim, o.a1, o.a1 + t, o.y0, o.y1 + t, 0.07, WALL / 2 + 0.02);
      piece(trim, o.a0, o.a1, o.y1, o.y1 + t, 0.07, WALL / 2 + 0.02);
    }
  }

  isOpen(room) {
    return !this.closed.has(room);
  }

  /** Planks nailed across a doorway from both sides. */
  boardUp(id) {
    const o = id === 'loopdoor' ? { x: 4.5, z: 0.18, w: 1.5, h: 2.6, y: 4, oneSide: true } : OPENINGS.find((q) => q.id === id);
    const door = this.doorMap[id];
    const alongZ = door ? door.axis === 'z' : false; // doors in side walls run along Z
    const b = new Builder();
    for (const side of o.oneSide ? [1] : [-1, 1]) {
      for (let i = 0; i < 5; i++) {
        const y = o.y + 0.3 + i * 0.5 + rand(-0.08, 0.08);
        const off = side * (0.17 + (i % 2) * 0.03);
        const len = o.w + rand(0.2, 0.45);
        const tilt = rand(-0.2, 0.2);
        if (alongZ) b.box(M.oldWood(), 0.05, 0.19, len, o.x + off, y, o.z, 0, tilt, 0);
        else b.box(M.oldWood(), len, 0.19, 0.05, o.x, y, o.z + off, 0, 0, tilt);
        for (const e of [-1, 1]) {
          const u = e * (o.w / 2 - 0.05);
          if (alongZ) b.sphere(M.metal(), 0.025, o.x + off + side * 0.035, y - Math.sin(tilt) * u, o.z + u);
          else b.sphere(M.metal(), 0.025, o.x + u, y + Math.sin(tilt) * u, o.z + off + side * 0.035);
        }
      }
    }
    const group = new THREE.Group();
    this.root.add(group);
    b.finish(group);
    if (door) {
      door.locked = true;
      door.boarded = true;
    } else {
      const loop = this.interactables.find((it) => it.id === 'loopdoor');
      loop.prompt = 'Boarded shut';
      loop.use = () => this.hooks.use('boarded');
    }
  }

  buildDoors() {
    const add = (cfg) => {
      const door = new Door({ collision: this.col, audio: this.audio, ...cfg });
      this.doors.push(door);
      this.doorMap[door.id] = door;
      this.root.add(door.group);
      this.interact({
        id: 'door_' + door.id,
        pos: door.center,
        radius: Math.min(0.75, door.w / 2),
        rooms: door.rooms,
        prompt: () => (door.boarded ? 'Boarded shut' : door.locked ? 'Locked' : door.open ? 'Close door' : 'Open door'),
        use: () => this.hooks.use('door', door),
        door,
      });
    };
    add({ id: 'living', x: -2, y: 0, z: -5, axis: 'z', swing: -1, rooms: ['hall', 'living'] });
    add({ id: 'kitchen', x: 2, y: 0, z: -5, axis: 'z', swing: 1, rooms: ['hall', 'kitchen'] });
    add({ id: 'library', x: -2, y: 0, z: -16, axis: 'z', swing: -1, rooms: ['hall', 'library'] });
    add({ id: 'cellar', x: 2, y: 0, z: -11.7, w: 1.4, axis: 'z', swing: 1, rooms: ['hall', 'stairwell'] });
    add({ id: 'basement', x: 5, y: -4, z: -20.9, axis: 'z', swing: 1, rooms: ['stairwell', 'basement'], material: M.metal() });
    add({ id: 'kids', x: -4.5, y: 4, z: 0, swing: 1, rooms: ['foyer', 'kids'] });
    add({ id: 'dining', x: 7, y: 0, z: 10.9, h: 2.8, axis: 'z', swing: 1, rooms: ['foyer', 'dining'] });
    add({ id: 'guest', x: -7, y: 0, z: 5, w: 1.6, h: 2.8, axis: 'z', swing: -1, rooms: ['foyer', 'guest'] });
    add({ id: 'master', x: 1, y: 4, z: 0, w: 1.7, h: 2.8, swing: 1, rooms: ['foyer', 'master'] });
    add({ id: 'bath', x: 5, y: 4, z: -12, swing: 1, rooms: ['master', 'bath'] });
    add({ id: 'lounge', x: -3.3, y: 4, z: -10, swing: 1, rooms: ['kids', 'lounge'] });
    add({ id: 'hers', x: -12, y: 4, z: -16, axis: 'z', swing: -1, rooms: ['lounge', 'hers'] });
    add({ id: 'music', x: 12, y: 4, z: -1.6, axis: 'z', swing: 1, rooms: ['master', 'music'] });
  }

  /* ---------- registries ---------- */
  interact(o) {
    o.enabled ??= true;
    o.radius ??= 0.3;
    o.rooms ||= [o.room];
    this.interactables.push(o);
    return o;
  }

  solid(x0, x1, z0, z1, y0, y1, opaque = false) {
    return this.col.addBox(x0, x1, z0, z1, y0, y1, opaque);
  }

  /** A hiding place that may or may not hold a key. */
  spot(id, { room, x, y, z, radius = 0.35, label, clue }) {
    const it = this.interact({ id: 'spot_' + id, room, pos: new THREE.Vector3(x, y, z), radius, prompt: label, use: () => this.hooks.search(id) });
    this.spots[id] = { id, room, pos: it.pos, clue, label, interactable: it };
  }

  pickup(kind, room, x, y, z, data = {}) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    let prompt = 'Take';
    if (kind === 'wax') kind = 'battery'; // there is no candle to feed any more
    if (kind === 'battery') {
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.13, 10), M.metal());
      body.position.y = 0.066;
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.05, 10), M.red());
      band.position.y = 0.06;
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.02, 8), M.brass());
      cap.position.y = 0.14;
      g.add(body, band, cap);
      prompt = 'Take battery';
    } else if (kind === 'wood') {
      for (let i = 0; i < 4; i++) {
        const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.34, 6), M.oldWood());
        stick.position.set((i - 1.5) * 0.035, 0.025 + (i % 2) * 0.035, 0);
        stick.rotation.set(Math.PI / 2, 0, rand(-0.3, 0.3));
        g.add(stick);
      }
      prompt = 'Take firewood';
    } else if (kind === 'salt') {
      const sack = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 10), M.sheet());
      sack.position.y = 0.06;
      sack.scale.set(1, 0.85, 1);
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.02, 0.06, 10), M.sheet());
      neck.position.y = 0.13;
      const tie = new THREE.Mesh(new THREE.TorusGeometry(0.023, 0.006, 6, 14), M.red());
      tie.position.y = 0.115;
      tie.rotation.x = Math.PI / 2;
      g.add(sack, neck, tie);
      prompt = 'Take salt';
    } else if (kind === 'water') {
      const glass = new THREE.MeshStandardMaterial({ color: 0x9cd0ff, roughness: 0.1, emissive: 0x2a6aa8, emissiveIntensity: 0.8, transparent: true, opacity: 0.85 });
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.1, 14), glass);
      body.position.y = 0.05;
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.05, 10), glass);
      neck.position.y = 0.125;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.055, 0.012), M.brass());
      cap.position.y = 0.175;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.012, 0.012), M.brass());
      bar.position.y = 0.182;
      g.add(body, neck, cap, bar);
      prompt = 'Take holy water';
    } else if (kind === 'bullet') {
      for (let i = 0; i < 3; i++) {
        const shell = new THREE.Mesh(new THREE.CapsuleGeometry(0.013, 0.045, 4, 8), M.brass());
        shell.position.set((i - 1) * 0.036, 0.036, 0);
        g.add(shell);
      }
      prompt = 'Take silver bullet';
    } else if (kind === 'wax') {
      for (let i = 0; i < 4; i++) {
        const blob = new THREE.Mesh(new THREE.SphereGeometry(0.04 - i * 0.006, 8, 6), M.wax());
        blob.position.set(rand(-0.025, 0.025), 0.03 + i * 0.016, rand(-0.025, 0.025));
        blob.scale.y = 0.8;
        g.add(blob);
      }
      prompt = 'Take wax drippings';
    } else {
      const page = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.3), M.sheet());
      page.rotation.set(-Math.PI / 2, 0, rand(-0.5, 0.5));
      page.position.y = 0.006;
      g.add(page);
      prompt = 'Read note';
    }
    const color = { battery: 0xff4030, wax: 0xffc060, wood: 0xff9030, salt: 0xffffff, water: 0x50a8ff, bullet: 0xffe080 }[kind] || 0xdfe6ff;
    const glint = new THREE.Sprite(new THREE.SpriteMaterial({ map: decals.glow(), color, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false }));
    glint.position.y = 0.09;
    glint.scale.set(0.26, 0.26, 1);
    g.add(glint);
    this.rooms[room].group.add(g);
    const p = { kind, group: g, glint, data };
    p.it = this.interact({
      id: `pickup_${this.pickups.length}`,
      room,
      pos: new THREE.Vector3(x, y + 0.08, z),
      radius: 0.22,
      prompt,
      use: () => this.hooks.pickup(p),
    });
    this.pickups.push(p);
    return p;
  }

  removePickup(p) {
    p.group.visible = false;
    p.it.enabled = false;
  }

  /* ---------- windows ---------- */
  window(roomId, side, along, y, w = 1.2, h = 1.8, { curtains = true, shaft = true, light = true } = {}) {
    const room = this.rooms[roomId];
    const b = room.b;
    const p = this.wallPoint(roomId, side, along, y, 0.012);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(w, h), this.weather.windowMaterial);
    glass.position.set(p.x, p.y, p.z);
    glass.rotation.y = p.ry;
    room.group.add(glass);
    (this.panes ||= []).push({ room: roomId, w, h, pos: glass.position, ry: p.ry });

    const n = new THREE.Vector3(Math.sin(p.ry), 0, Math.cos(p.ry)); // into the room
    const t = new THREE.Vector3(Math.cos(p.ry), 0, -Math.sin(p.ry)); // along the wall
    const at = (mat, bw, bh, bd, u, v, o = 0.03) => b.box(mat, bw, bh, bd, p.x + t.x * u + n.x * o, p.y + v, p.z + t.z * u + n.z * o, p.ry);
    const wood = M.wood();
    at(wood, w + 0.2, 0.1, 0.09, 0, h / 2 + 0.05);
    at(wood, w + 0.34, 0.09, 0.2, 0, -h / 2 - 0.045, 0.07);
    at(wood, 0.09, h, 0.09, -w / 2 - 0.045, 0);
    at(wood, 0.09, h, 0.09, w / 2 + 0.045, 0);
    at(wood, 0.045, h, 0.04, 0, 0);
    at(wood, w, 0.04, 0.04, 0, h * 0.18);
    at(wood, w, 0.04, 0.04, 0, -h * 0.18);
    if (curtains) {
      const cloth = M.fabric();
      at(M.brass(), w + 0.8, 0.035, 0.035, 0, h / 2 + 0.2, 0.14);
      for (const s of [-1, 1]) {
        for (let i = 0; i < 5; i++) at(cloth, 0.085, h + 0.42 - rand(0.15), 0.05, s * (w / 2 + 0.03 + i * 0.072), -0.04, 0.1 + (i % 2) * 0.045);
      }
    }
    if (shaft) {
      const len = Math.min(3.4, (y + h / 2) * 1.35);
      const mat = additiveMaterial(decals.shaft(), 0x6f8fd0, 0.085);
      for (const [u, o] of [[-w * 0.2, 0], [w * 0.22, 0.1]]) {
        const geo = new THREE.PlaneGeometry(w * 0.62, len);
        geo.translate(0, -len / 2, 0);
        const m = new THREE.Mesh(geo, mat);
        m.position.set(p.x + t.x * u + n.x * (0.08 + o), p.y + h * 0.4, p.z + t.z * u + n.z * (0.08 + o));
        m.rotation.set(0, p.ry, 0, 'YXZ');
        m.rotation.x = -0.72;
        room.group.add(m);
      }
    }
    if (light) this.lights.add({ x: p.x + n.x * 0.9, y: p.y + 0.2, z: p.z + n.z * 0.9, color: 0x5a7ac8, intensity: 1.6, distance: 6.5, kind: 'moon', room: roomId });
    return { pos: new THREE.Vector3(p.x, p.y, p.z), normal: n, ry: p.ry };
  }

  /* ---------- decals ---------- */
  decal(roomId, texture, w, h, x, y, z, { rx = 0, ry = 0, rz = 0, ...opts } = {}) {
    this.rooms[roomId].b.plane(decalMaterial(texture, opts), w, h, x, y, z, rx, ry, rz);
  }

  wallDecal(roomId, side, along, y, texture, w, h, rz = 0) {
    const p = this.wallPoint(roomId, side, along, y, 0.026 + Math.random() * 0.006);
    this.decal(roomId, texture, w, h, p.x, p.y, p.z, { ry: p.ry, rz });
  }

  floorDecal(roomId, x, z, texture, w, h, yaw = rand(6.3)) {
    this.decal(roomId, texture, w, h, x, this.rooms[roomId].y0 + 0.008 + Math.random() * 0.004, z, { rx: -Math.PI / 2, ry: yaw, roughness: 0.15 });
  }

  /* ---------- queries ---------- */
  roomAt(p) {
    for (const r of Object.values(this.rooms)) {
      if (r.id === 'stairwell') continue;
      if (p.x >= r.x0 && p.x <= r.x1 && p.z >= r.z0 && p.z <= r.z1 && p.y >= r.y0 - 0.6 && p.y < r.y0 + r.h - 0.2) return r.id;
    }
    const s = this.rooms.stairwell;
    if (p.x >= s.x0 && p.x <= s.x1 && p.z >= s.z0 && p.z <= s.z1) return 'stairwell';
    return null;
  }

  setCurrent(id) {
    if (!id) return;
    this.current = id;
    this.visible = new Set([id, ...this.rooms[id].adj]);
    this.cull();
    for (const d of this.doors) d.group.visible = d.rooms.some((r) => this.visible.has(r));
  }

  /** Draw only what can be seen: a neighbour behind a shut door is skipped. */
  cull() {
    const here = this.current;
    for (const r of Object.values(this.rooms)) {
      let show = this.visible.has(r.id);
      if (show && r.id !== here) {
        const between = this.doors.filter((d) => d.rooms.includes(here) && d.rooms.includes(r.id));
        if (between.length) show = between.some((d) => d.open || Math.abs(d.angle) > 0.02);
      }
      r.group.visible = show;
    }
  }

  update(dt, player, eye, powered) {
    const room = this.roomAt(player);
    if (room && room !== this.current) this.setCurrent(room);
    for (const d of this.doors) d.update(dt);
    this.cull();
    for (const c of this.chandeliers) c.update(dt, powered);
    for (const p of this.paintings) if (this.visible.has(p.room)) p.update(dt, eye);
    for (const d of this.drips) if (this.visible.has(d.room)) d.update(dt, player);
    for (const u of this.updaters) u(dt, player, powered);
    this.dust.update(dt, player);
    const t = performance.now() / 1000;
    for (const p of this.pickups) p.glint.material.opacity = 0.25 + 0.2 * Math.sin(t * 3 + p.group.position.x);
  }
}
