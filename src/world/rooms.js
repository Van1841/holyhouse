/** What is inside each room. */
import * as THREE from 'three';
import { M, decalMaterial, additiveMaterial } from './materials.js';
import { decals, ouijaBoard, textPanel } from './textures.js';
import { Chandelier, Painting, Drips, Papers, candle, skullField, skullMesh, flameSprite } from './decor.js';
import { shell, doors, behindDoors, jars } from './openables.js';
import { Prop, table, chair, sofa, bookshelf, bed, fireplace, clock, crate, barrel, boards } from './furniture.js';
import { rand } from '../core/utils.js';
import { rats, rottenFood } from './critters.js';

export function furnish(m) {
  foyer(m);
  hall(m);
  living(m);
  kitchen(m);
  library(m);
  kids(m);
  stairwell(m);
  basement(m);
}

/* ---------- shared helpers ---------- */
function web(m, room, side, along, size = 1.1) {
  // corner webs: anchored at the ceiling where two walls meet
  const r = m.rooms[room];
  const left = side.endsWith('L');
  const s = side[0];
  const p = m.wallPoint(room, s, along, r.h - size / 2 - 0.1, 0.1);
  m.decal(room, decals.web(), size, size, p.x, p.y, p.z, { ry: p.ry, rz: left ? 0 : -Math.PI / 2, unlit: false, opacity: 0.75, side: THREE.DoubleSide });
}

export function painting(m, room, side, along, y, index, w = 0.8) {
  const p = m.wallPoint(room, side, along, y, 0.04);
  const pt = new Painting({ group: m.rooms[room].group, x: p.x, y: p.y, z: p.z, ry: p.ry, index, w });
  pt.room = room;
  m.paintings.push(pt);
  return pt;
}

export function chandelier(m, room, x, z, opts) {
  const r = m.rooms[room];
  const c = new Chandelier({ group: r.group, x, z, ceilingY: r.y0 + r.h, floorY: r.y0, lights: m.lights, room, ...opts });
  m.chandeliers.push(c);
  return c;
}

export function lamp(m, room, side, along, y = 2.1) {
  const r = m.rooms[room];
  const p = m.wallPoint(room, side, along, y, 0.03);
  const n = new THREE.Vector3(Math.sin(p.ry), 0, Math.cos(p.ry));
  r.b.box(M.brass(), 0.12, 0.22, 0.04, p.x, p.y - 0.06, p.z, p.ry);
  r.b.box(M.brass(), 0.03, 0.03, 0.18, p.x + n.x * 0.08, p.y - 0.06, p.z + n.z * 0.08, p.ry);
  const f = flameSprite('electric', 0.9);
  f.position.set(p.x + n.x * 0.16, p.y - 0.03, p.z + n.z * 0.16);
  r.group.add(f);
  const e = m.lights.add({ x: p.x + n.x * 0.4, y: p.y + 0.05, z: p.z + n.z * 0.4, color: 0xffb468, intensity: 3.4, distance: 7, kind: 'electric', room });
  m.updaters.push((dt, pl, powered) => (f.visible = powered && e.on && e.level > 0));
  return e;
}

/* ================= FOYER ================= */
function foyer(m) {
  const b = m.rooms.foyer.b;
  m.anchors.chandelierBig = chandelier(m, 'foyer', 0, 6.4, { drop: 2.5, size: 1.55, intensity: 44, distance: 20 });
  lamp(m, 'foyer', 's', -2.1, 2.3);
  lamp(m, 'foyer', 's', 2.1, 2.3);
  lamp(m, 'foyer', 'w', 3, 2.4);

  // the front door: your way in, and your only way out
  const wood = M.wood();
  const leaf = (sx) => {
    b.box(wood, 1.19, 3.18, 0.11, sx * 0.6, 1.59, 11.97);
    for (const py of [0.6, 1.55, 2.55]) b.box(wood, 0.78, 0.72, 0.16, sx * 0.6, py, 11.97);
    b.sphere(M.brass(), 0.07, sx * 0.13, 1.1, 11.86);
  };
  leaf(-1);
  leaf(1);
  b.box(M.metal(), 2.3, 0.09, 0.04, 0, 1.28, 11.87);
  b.box(M.brass(), 0.3, 0.34, 0.07, 0, 1.28, 11.85);
  m.solid(-1.2, 1.2, 11.85, 12, 0, 3.2, true);
  m.interact({ id: 'front', room: 'foyer', pos: new THREE.Vector3(0, 1.25, 11.8), radius: 0.8, prompt: 'Open the front door', use: () => m.hooks.use('front') });
  m.anchors.frontDoor = new THREE.Vector3(0, 1.4, 11.6);
  m.wallDecal('foyer', 's', 0, 3.65, decals.words('NO WAY OUT'), 3.4, 0.85);

  m.window('foyer', 's', -4.4, 1.9, 1.3, 2.1);
  m.window('foyer', 's', 4.4, 1.9, 1.3, 2.1);
  m.window('foyer', 's', -3, 5.6, 1.1, 1.8, { curtains: false });
  m.window('foyer', 's', 0, 5.8, 1.1, 2.2, { curtains: false });
  m.window('foyer', 's', 3, 5.6, 1.1, 1.8, { curtains: false });

  // upstairs door to the endless hall (never actually opens onto anything)
  const door = new Prop(m, 'foyer', 4.5, 0.15, 0, 4);
  door.box(wood, 1.42, 2.58, 0.07, 0, 1.29, 0);
  for (const py of [0.55, 1.35, 2.1]) door.box(wood, 0.9, 0.55, 0.11, 0, py, 0);
  door.sphere(M.brass(), 0.055, 0.52, 1.05, 0.1);
  door.box(wood, 0.09, 2.7, 0.12, -0.76, 1.35, 0.02).box(wood, 0.09, 2.7, 0.12, 0.76, 1.35, 0.02).box(wood, 1.6, 0.09, 0.12, 0, 2.66, 0.02);
  m.wallDecal('foyer', 'n', 4.5, 7.1, textPanel('endless', ['THE ENDLESS HALL'], { w: 1024, h: 128 }), 2.2, 0.28);
  m.interact({ id: 'loopdoor', room: 'foyer', pos: new THREE.Vector3(4.5, 5.2, 0.25), radius: 0.7, prompt: 'Enter the endless hall', use: () => m.hooks.use('loopdoor') });

  painting(m, 'foyer', 'w', 7.1, 2.5, 0, 1.1);
  painting(m, 'foyer', 'w', 9.4, 2.3, 1, 0.8);
  painting(m, 'foyer', 'n', -1.4, 5.9, 2, 1.0);
  m.anchors.fallPainting = painting(m, 'foyer', 'w', 3.4, 4.7, 1, 0.7);

  // rug and console tables
  b.plane(M.rug(), 3.4, 6.6, 0, 0.012, 6.6, -Math.PI / 2);
  for (const [x, ry] of [[-6.5, Math.PI / 2]]) {
    const t = new Prop(m, 'foyer', x, 7.8, ry);
    table(t, 1.3, 0.55, 0.82);
    candle(b, m.rooms.foyer.group, m.lights, { x: x + 0.05, y: 0.82, z: 7.4, room: 'foyer' });
    candle(b, m.rooms.foyer.group, m.lights, { x: x - 0.1, y: 0.82, z: 8.25, room: 'foyer', light: false, height: 0.14 });
  }
  // coat stand
  const rack = new Prop(m, 'foyer', -5.9, 11.1);
  rack.cyl(wood, 0.04, 0.05, 1.8, 0, 0.9, 0).cyl(wood, 0.26, 0.3, 0.05, 0, 0.025, 0);
  rack.box(M.fabricDark(), 0.42, 0.95, 0.16, 0.12, 1.18, 0.02, 0.3, 0, 0.12).sphere(M.black(), 0.15, 0, 1.86, 0, 1.2, 0.5, 1.2);
  rack.solid(0.55, 0.55, 1.8);

  // storage under the stairs
  const c1 = new Prop(m, 'foyer', 6.45, 3.3, -0.2);
  crate(c1, 0.66);
  const c2 = new Prop(m, 'foyer', 6.5, 4.15, 0.3);
  crate(c2, 0.5);
  barrel(new Prop(m, 'foyer', 6.45, 2.5));
  m.spot('stairs', { room: 'foyer', x: 6.1, y: 0.6, z: 3.5, radius: 0.5, label: 'Search under the stairs', clue: 'UNDER THE STAIRS' });

  chair(new Prop(m, 'foyer', -5.2, 2.7, 0.9), true);
  boards(new Prop(m, 'foyer', -3.8, 3.6));
  skullField(m.rooms.foyer.group, [
    [-6.45, 0.82, 7.85, 1.9, 1],
    [6.25, 0.66, 3.25, -1.2, 0.95],
    [-6.6, 0, 11.5, 2.4, 1.05, 0.4],
    [-6.45, 0, 11.15, 1.1, 0.95],
    [-6.6, 4, 0.5, 0.8, 1],
  ]);
  m.wallDecal('foyer', 's', -1.75, 1.5, decals.hand(), 0.34, 0.34, 0.25);
  m.wallDecal('foyer', 's', 1.7, 1.2, decals.hand(), 0.32, 0.32, -0.5);
  m.wallDecal('foyer', 'w', 1.4, 1.7, decals.smear(), 1.5, 0.75, -0.12);
  web(m, 'foyer', 'nL', -6.2, 1.8);
  web(m, 'foyer', 'sL', 6.2, 1.5);
  web(m, 'foyer', 'wL', 11.3, 1.4);
}

/* ================= MAIN HALLWAY ================= */
function hall(m) {
  const b = m.rooms.hall.b;
  const g = m.rooms.hall.group;
  chandelier(m, 'hall', 0, -3.8, { drop: 0.55, size: 0.6, intensity: 9, distance: 9 });
  m.anchors.chandelierFall = chandelier(m, 'hall', 0, -13.8, { drop: 0.6, size: 0.7, intensity: 9, distance: 9 });
  lamp(m, 'hall', 'w', -9.4);
  lamp(m, 'hall', 'e', -19.2);

  b.plane(M.rug(), 1.7, 20, 0, 0.012, -11, -Math.PI / 2);
  m.window('hall', 'n', 0, 1.95, 2, 2.4, { curtains: true });
  m.anchors.hallWindow = new THREE.Vector3(0, 0, -21.4);

  painting(m, 'hall', 'w', -2.4, 1.85, 1, 0.62);
  painting(m, 'hall', 'e', -2.6, 1.85, 3, 0.62);
  m.anchors.hallPainting = painting(m, 'hall', 'w', -18.6, 1.85, 2, 0.75);
  painting(m, 'hall', 'e', -17.2, 1.85, 1, 0.62);

  // closed doors that lead nowhere
  for (const [side, z] of [['w', -9.9 + 2], ['e', -14.6]]) {
    const p = m.wallPoint('hall', side, z, 0, 0.03);
    const d = new Prop(m, 'hall', p.x, p.z, p.ry);
    d.box(M.wood(), 1.1, 2.4, 0.06, 0, 1.2, 0);
    for (const py of [0.55, 1.3, 2.0]) d.box(M.wood(), 0.74, 0.5, 0.09, 0, py, 0);
    d.sphere(M.brass(), 0.045, 0.4, 1.05, 0.07);
    d.box(M.wood(), 0.07, 2.5, 0.09, -0.6, 1.25, 0).box(M.wood(), 0.07, 2.5, 0.09, 0.6, 1.25, 0).box(M.wood(), 1.27, 0.07, 0.09, 0, 2.47, 0);
  }

  // console table with a candle, and a second one near the window
  table(new Prop(m, 'hall', 1.62, -20.1, -Math.PI / 2), 0.9, 0.42, 0.8);
  candle(b, g, m.lights, { x: 1.6, y: 0.8, z: -19.9, room: 'hall' });
  table(new Prop(m, 'hall', -1.65, -3, Math.PI / 2), 0.7, 0.36, 0.78);
  candle(b, g, m.lights, { x: -1.62, y: 0.78, z: -3.1, room: 'hall', light: false });
  skullField(g, [
    [1.62, 0.8, -20.35, -1.4, 0.95],
    [-1.62, 0.78, -2.82, 1.5, 0.9],
    [-1.65, 0, -21.5, 0.8, 1],
    [-1.4, 0, -21.65, 0.2, 0.9, 0.5],
  ]);

  m.wallDecal('hall', 'w', -11.3, 2.15, decals.words("DON'T LOOK AWAY"), 2.7, 0.68, 0.04);
  m.wallDecal('hall', 'e', -10.1, 1.4, decals.hand(), 0.34, 0.34, 0.2);
  m.wallDecal('hall', 'e', -10.45, 1.25, decals.hand(), 0.3, 0.3, -0.3);
  m.wallDecal('hall', 'e', -13.1, 1.35, decals.smear(), 1.7, 0.8, -0.2);
  m.wallDecal('hall', 'w', -20.6, 1.7, decals.splat(2), 1, 1);
  const drips = new Drips(g, m.audio, [
    { x: 0.75, z: -7, top: 3.8, floor: 0 },
    { x: -0.9, z: -17.6, top: 3.8, floor: 0 },
  ]);
  drips.room = 'hall';
  m.drips.push(drips);

  for (const [side, z] of [['nL', -1.6], ['sL', 1.6]]) web(m, 'hall', side, z, 0.9);
  web(m, 'hall', 'wL', -0.6, 1);
  web(m, 'hall', 'eL', -21.4, 1.1);

  m.updaters.push(papers(g, [[0.5, 0, -6], [-0.4, 0, -9.2], [0.9, 0, -12.4], [-0.8, 0, -18.3], [0.2, 0, -20.4]]));

  // a tall broken mirror on the west wall (the reflection itself is added by the director)
  const p = m.wallPoint('hall', 'w', -13, 1.35, 0.02);
  m.anchors.mirror = { x: p.x, y: p.y, z: p.z, ry: p.ry, w: 1.05, h: 2.0 };
  const frame = new Prop(m, 'hall', p.x, p.z, p.ry);
  frame.box(M.brass(), 1.22, 0.1, 0.07, 0, 2.4, 0).box(M.brass(), 1.22, 0.1, 0.07, 0, 0.3, 0);
  frame.box(M.brass(), 0.09, 2.1, 0.07, -0.57, 1.35, 0).box(M.brass(), 0.09, 2.1, 0.07, 0.57, 1.35, 0);
  frame.sphere(M.brass(), 0.11, 0, 2.5, 0, 1.6, 1, 0.5);
}

function papers(group, list) {
  const p = new Papers(group, list);
  return (dt, player) => p.update(dt, player);
}

/* ================= LIVING ROOM ================= */
function living(m) {
  const r = m.rooms.living;
  const b = r.b;
  const g = r.group;
  lamp(m, 'living', 'n', -4.4, 2.2);
  fireplace(new Prop(m, 'living', -11.88, -5, Math.PI / 2));
  // embers still glow
  const ember = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.55), additiveMaterial(decals.glow(), 0xff4a10, 0.5));
  ember.position.set(-11.4, 0.14, -5);
  ember.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
  g.add(ember);
  m.lights.add({ x: -11, y: 0.45, z: -5, color: 0xff4812, intensity: 3.5, distance: 5.5, kind: 'candle', room: 'living' });
  m.spot('ashes', { room: 'living', x: -11.45, y: 0.3, z: -5.1, radius: 0.45, label: 'Sift the ashes', clue: 'IN THE ASHES' });
  candle(b, g, m.lights, { x: -11.55, y: 1.74, z: -5.95, room: 'living' });
  candle(b, g, m.lights, { x: -11.55, y: 1.74, z: -4.05, room: 'living', light: false, height: 0.13 });
  painting(m, 'living', 'w', -5, 2.85, 3, 0.8);

  sofa(new Prop(m, 'living', -8.7, -5, -Math.PI / 2), 2.3);
  const arm = new Prop(m, 'living', -10.2, -2.6, 2.3);
  sofa(arm, 1.05, M.fabricDark());
  b.plane(M.rug(), 3.6, 4.6, -9.6, 0.012, -5, -Math.PI / 2, 0, 0);
  table(new Prop(m, 'living', -10.1, -5, Math.PI / 2), 0.9, 0.5, 0.42);

  // the grandfather clock
  clock(new Prop(m, 'living', -7.4, -9.68, 0));
  m.spot('clock', { room: 'living', x: -7.4, y: 1.15, z: -9.45, radius: 0.5, label: 'Look behind the clock', clue: 'BEHIND THE CLOCK' });

  // the OUIJA corner
  const ct = new Prop(m, 'living', -3.7, -8.3, 0);
  table(ct, 1.15, 0.85, 0.5);
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.018, 0.52), [
    M.wood(),
    M.wood(),
    new THREE.MeshStandardMaterial({ map: ouijaBoard(), roughness: 0.45, emissive: 0xffffff, emissiveMap: ouijaBoard(), emissiveIntensity: 0.03 }),
    M.wood(),
    M.wood(),
    M.wood(),
  ]);
  board.position.set(-3.7, 0.511, -8.3);
  board.receiveShadow = true;
  g.add(board);
  m.anchors.ouija = { pos: board.position.clone(), w: 0.78, h: 0.52, group: g };
  candle(b, g, m.lights, { x: -4.14, y: 0.5, z: -8.62, room: 'living', intensity: 1.1, distance: 4 });
  candle(b, g, m.lights, { x: -3.25, y: 0.5, z: -8.65, room: 'living', light: false, height: 0.14 });
  candle(b, g, m.lights, { x: -3.24, y: 0.5, z: -7.98, room: 'living', light: false, height: 0.17 });
  m.interact({ id: 'ouija', room: 'living', pos: new THREE.Vector3(-3.7, 0.55, -8.3), radius: 0.45, prompt: 'Consult the Ouija board', use: () => m.hooks.use('ouija') });
  chair(new Prop(m, 'living', -3.75, -9.25, 0));
  // her chair, by the fire (systems/sitter.js seats her in it)
  chair(new Prop(m, 'living', -10.82, -7.86, 0.65));

  m.window('living', 'w', -1.9, 1.9, 1.15, 1.9);
  m.window('living', 'w', -8.2, 1.9, 1.15, 1.9);
  m.anchors.curtain = new THREE.Vector3(-11.75, 1.25, -7.4);

  bookshelf(new Prop(m, 'living', -4.9, -0.34, Math.PI), 1.7, 2.1);
  skullField(g, [
    [-11.5, 1.74, -5.45, 1.75, 1],
    [-11.5, 1.74, -4.55, 1.4, 0.9],
    [-11.45, 0.07, -4.5, 1.2, 1.1, 0.3],
    [-3.2, 0.5, -8.35, -0.6, 0.8],
    [-4.7, 2.18, -0.35, 3.0, 1],
  ]);
  chair(new Prop(m, 'living', -6, -1.8, 4), true);
  boards(new Prop(m, 'living', -6.5, -8));
  m.floorDecal('living', -4.4, -4.8, decals.trail(), 0.7, 2.4, 1.57);
  m.wallDecal('living', 'n', -3.8, 2.1, decals.words('IT SPEAKS'), 1.9, 0.48);
  m.wallDecal('living', 'n', -5.6, 1.5, decals.hand(), 0.34, 0.34, -0.2);
  m.wallDecal('living', 's', -10, 1.8, decals.smear(), 1.8, 0.9, 0.2);
  web(m, 'living', 'nL', -11.35, 1.2);
  web(m, 'living', 'sL', -2.7, 1);
  m.updaters.push(papers(g, [[-5.5, 0, -7], [-7, 0, -2.5]]));
  m.pickup('battery', 'living', -10.1, 0.42, -4.75);
  m.pickup('wax', 'living', -4.9, 0.5, -7.98);
}

/* ================= KITCHEN ================= */
function kitchen(m) {
  const r = m.rooms.kitchen;
  const b = r.b;
  const g = r.group;
  // bare hanging bulb
  b.cyl(M.black(), 0.008, 0.008, 1, 6.4, 3.3, -4.6, { seg: 4 });
  const bulb = flameSprite('electric', 1.3);
  bulb.position.set(6.4, 2.7, -4.6);
  g.add(bulb);
  const e = m.lights.add({ x: 6.4, y: 2.6, z: -4.6, color: 0xffd090, intensity: 7, distance: 9, kind: 'electric', room: 'kitchen' });
  m.updaters.push((dt, p, powered) => (bulb.visible = powered && e.on));

  // counters, sink, stove along the north wall
  for (const x of [3, 4.2, 5.4, 7.8]) {
    const c = new Prop(m, 'kitchen', x, -9.55);
    shell(c, M.oldWood(), 1.16, 0.86, 0.62);
    c.box(M.stone(), 1.22, 0.06, 0.68, 0, 0.89, 0.01);
    c.box(M.oldWood(), 1.08, 0.03, 0.54, 0, 0.44, 0);
    jars(c, 0.04, 1.1);
    jars(c, 0.455, 1.1, -0.08);
    const d = doors(c, 0.32, [-1, 1].map((s) => ({ x0: s < 0 ? -0.56 : 0, x1: s < 0 ? 0 : 0.56, y: 0.43, h: 0.76, hinge: s, mat: M.wood() })));
    behindDoors(m, `counter${x}`, d, 'Pots, rust and a dead moth.');
    m.spot(`counter${x}`, { room: 'kitchen', x, y: 0.55, z: -9.19, radius: 0.3, label: 'Open the cabinet', clue: 'UNDER THE KITCHEN COUNTER' });
    c.solid(1.2, 0.66, 0.92);
  }
  const sink = new Prop(m, 'kitchen', 4.2, -9.55);
  sink.box(M.metal(), 0.7, 0.03, 0.46, 0, 0.93, 0).box(M.black(), 0.58, 0.02, 0.34, 0, 0.945, 0);
  m.floorDecal('kitchen', 4.2, -9.55, decals.puddle(), 0.5, 0.34);
  const stove = new Prop(m, 'kitchen', 6.6, -9.52);
  stove.box(M.metal(), 1.1, 0.9, 0.68, 0, 0.45, 0).box(M.black(), 0.7, 0.42, 0.03, 0, 0.38, 0.35);
  for (const [dx, dz] of [[-0.28, -0.15], [0.28, -0.15], [-0.28, 0.17], [0.28, 0.17]]) stove.cyl(M.black(), 0.13, 0.13, 0.03, dx, 0.915, dz, { seg: 14 });
  stove.cyl(M.metal(), 0.11, 0.11, 2.6, 0, 2.45, -0.22, { seg: 10 });
  stove.cyl(M.metal(), 0.15, 0.13, 0.22, -0.28, 1.04, -0.15, { seg: 14 });
  stove.solid(1.1, 0.7, 0.95);

  // wall cupboards
  for (const x of [3, 4.2, 7.8]) {
    const c = new Prop(m, 'kitchen', x, -9.7);
    shell(c, M.oldWood(), 1.12, 0.78, 0.36, 1.66);
    c.box(M.oldWood(), 1.04, 0.03, 0.3, 0, 2.05, -0.01);
    jars(c, 1.7, 1.06);
    jars(c, 2.065, 1.06);
    const d = doors(c, 0.2, [-1, 1].map((s) => ({ x0: s < 0 ? -0.55 : 0, x1: s < 0 ? 0 : 0.55, y: 2.05, h: 0.74, hinge: s, mat: M.wood() })));
    if (x === 4.2) behindDoors(m, 'cupboard', d, 'Dusty plates. Something chews behind them.');
    else {
      behindDoors(m, `wall${x}`, d, 'Cobwebs and a cracked cup.');
      m.spot(`wall${x}`, { room: 'kitchen', x, y: 1.95, z: -9.46, radius: 0.3, label: 'Open the cupboard', clue: 'HIGH ON THE KITCHEN WALL' });
    }
  }
  m.spot('cupboard', { room: 'kitchen', x: 4.0, y: 1.85, z: -9.55, radius: 0.34, label: 'Open the cupboard', clue: 'WHERE THE DISHES SLEEP' });

  // the cold box
  const fr = new Prop(m, 'kitchen', 10.45, -8.6, -Math.PI / 2);
  shell(fr, M.sheet(), 0.95, 1.95, 0.72, 0, 0.05);
  // shelves of things that went bad long ago
  for (const y of [0.7, 1.15, 1.55]) fr.box(M.metal(), 0.85, 0.015, 0.6, 0, y, -0.02);
  jars(fr, 0.06, 0.85);
  jars(fr, 0.71, 0.85, -0.05);
  jars(fr, 1.165, 0.85, 0.05);
  fr.sphere(M.red(), 0.09, -0.2, 1.65, 0, 1.3, 0.8, 1).sphere(M.bone(), 0.11, 0.18, 1.66, -0.05);
  const leaf = { x0: -0.475, x1: 0.475, hinge: -1, mat: M.sheet(), handle: M.metal() };
  const cold = doors(fr, 0.38, [{ ...leaf, y: 1.3, h: 1.28, bar: 0.5 }, { ...leaf, y: 0.34, h: 0.62, bar: 0.26 }]);
  behindDoors(m, 'icebox', cold, 'Rotten meat and a smell like pennies.');
  fr.solid(0.95, 0.72, 1.95);
  m.wallDecal('kitchen', 'e', -7.9, 0.75, decals.smear(), 0.9, 0.45, -1.4);
  m.spot('icebox', { room: 'kitchen', x: 10.05, y: 1.2, z: -8.6, radius: 0.45, label: 'Open the ice box', clue: 'IN THE COLD BOX' });

  const t = new Prop(m, 'kitchen', 6.4, -4.6);
  table(t, 2.1, 1.1, 0.78, M.oldWood());
  chair(new Prop(m, 'kitchen', 5.9, -5.5, 0));
  chair(new Prop(m, 'kitchen', 7.1, -3.7, Math.PI - 0.3));
  chair(new Prop(m, 'kitchen', 8.3, -4.7, -1.2), true);
  for (const [x, z] of [[5.9, -4.7], [6.8, -4.3], [7.1, -4.9]]) b.cyl(M.porcelain(), 0.14, 0.1, 0.025, x, 0.795, z, { seg: 16 });
  b.box(M.metal(), 0.34, 0.008, 0.05, 6.3, 0.79, -4.3, 0.7);
  b.box(M.wood(), 0.13, 0.022, 0.035, 6.46, 0.795, -4.44, 0.7);
  b.plane(decalMaterial(decals.splat(1)), 0.55, 0.55, 6.3, 0.783, -4.35, -Math.PI / 2);
  candle(b, g, m.lights, { x: 6.9, y: 0.78, z: -4.65, room: 'kitchen' });

  rottenFood(m, 'kitchen', 6.75, 0.78, -4.25);
  rats(m, 'kitchen', 6.75, 0.78, -4.25, 2, 0.24);
  rottenFood(m, 'kitchen', 3.3, 0, -7.6);
  rats(m, 'kitchen', 3.3, 0, -7.6, 3, 0.3);

  // hanging pans
  b.box(M.metal(), 2.2, 0.04, 0.04, 6.4, 2.75, -6.4);
  for (let i = 0; i < 5; i++) {
    const x = 5.5 + i * 0.45;
    b.cyl(M.black(), 0.006, 0.006, 0.34, x, 2.57, -6.4, { seg: 4 });
    b.cyl(M.metal(), 0.13 + (i % 2) * 0.03, 0.12, 0.05, x, 2.3, -6.4, { seg: 14, rx: Math.PI / 2 });
  }
  m.window('kitchen', 'e', -4.6, 1.95, 1.4, 1.5);
  crate(new Prop(m, 'kitchen', 10.4, -0.7, 0.2), 0.62);
  barrel(new Prop(m, 'kitchen', 9.5, -0.6));
  barrel(new Prop(m, 'kitchen', 2.7, -0.65));
  skullField(g, [
    [4.45, 2.45, -9.68, -0.2, 0.95],
    [3.95, 1.7, -9.68, 0.15, 0.9],
    [7.8, 0.92, -9.5, 0.1, 1],
    [9.4, 0.9, -0.55, 3.4, 0.9],
  ]);
  m.wallDecal('kitchen', 'w', -2.2, 1.55, decals.hand(), 0.34, 0.34, 0.4);
  m.wallDecal('kitchen', 'n', 9.3, 2.2, decals.words('HUNGRY'), 1.5, 0.4, 0.06);
  m.floorDecal('kitchen', 9.4, -7.8, decals.puddle(), 1.1, 1.1);
  web(m, 'kitchen', 'nL', 2.7, 1);
  web(m, 'kitchen', 'sL', 10.4, 1.1);
  m.pickup('battery', 'kitchen', 5.6, 0.78, -4.9);
  m.pickup('battery', 'kitchen', 7.7, 0.92, -9.35);
}

/* ================= LIBRARY ================= */
function library(m) {
  const r = m.rooms.library;
  const b = r.b;
  const g = r.group;
  lamp(m, 'library', 'e', -13, 2.2);
  lamp(m, 'library', 's', -5, 2.2);

  for (const z of [-20.4, -18.3, -14.2, -12.4]) bookshelf(new Prop(m, 'library', -11.65, z, Math.PI / 2), 1.8);
  for (const x of [-10.4, -8.3, -6.2]) bookshelf(new Prop(m, 'library', x, -21.65, 0), 1.9);
  bookshelf(new Prop(m, 'library', -8.4, -18.2, 0), 2.6, 2.4);
  bookshelf(new Prop(m, 'library', -8.4, -18.6, Math.PI), 2.6, 2.4);
  m.spot('books', { room: 'library', x: -8.4, y: 1.15, z: -17.98, radius: 0.5, label: 'Search among the books', clue: 'AMONG THE BOOKS' });

  // her story, open on a stand just inside the door
  const stand = new Prop(m, 'library', -4.3, -15.4, Math.PI / 2);
  stand.cyl(M.wood(), 0.22, 0.28, 0.07, 0, 0.035, 0, { seg: 12 }).cyl(M.wood(), 0.05, 0.07, 1, 0, 0.55, 0, { seg: 10 });
  stand.box(M.wood(), 0.72, 0.05, 0.5, 0, 1.08, 0, 0, 0.35);
  for (const side of [-1, 1]) stand.box(M.sheet(), 0.3, 0.035, 0.4, side * 0.155, 1.125, 0.005, 0, 0.35);
  stand.box(M.red(), 0.02, 0.02, 0.46, 0, 1.15, 0.02, 0, 0.35);
  stand.solid(0.55, 0.55, 1);
  m.interact({ id: 'story', room: 'library', pos: new THREE.Vector3(-4.3, 1.22, -15.4), radius: 0.36, prompt: 'Read her story', use: () => m.hooks.use('story') });
  candle(b, g, m.lights, { x: -4.3, y: 1.0, z: -14.75, room: 'library', intensity: 3.4 });

  const desk = new Prop(m, 'library', -3.8, -20.6, 0);
  table(desk, 1.7, 0.8, 0.8);
  desk.box(M.wood(), 0.5, 0.5, 0.7, 0.55, 0.45, 0);
  desk.box(M.brass(), 0.14, 0.025, 0.03, 0.55, 0.56, 0.37);
  m.spot('desk', { room: 'library', x: -3.25, y: 0.56, z: -20.2, radius: 0.28, label: "Open the dead man's drawer", clue: 'IN THE SCHOLAR\'S DRAWER' });
  chair(new Prop(m, 'library', -3.9, -19.8, Math.PI + 0.2));
  candle(b, g, m.lights, { x: -4.5, y: 0.8, z: -20.75, room: 'library', intensity: 3.2 });
  for (let i = 0; i < 5; i++) b.box(M.books(), 0.24, 0.05, 0.32, -3.15, 0.825 + i * 0.05, -20.75, rand(-0.4, 0.4));

  m.window('library', 'w', -16.3, 1.9, 1.2, 2);
  // a tall cupboard... something is in it
  const cl = new Prop(m, 'library', -9.4, -11.4, Math.PI);
  cl.box(M.wood(), 1.2, 2.5, 0.05, 0, 1.25, -0.3).box(M.wood(), 0.06, 2.5, 0.65, -0.6, 1.25, 0).box(M.wood(), 0.06, 2.5, 0.65, 0.6, 1.25, 0);
  cl.box(M.wood(), 1.3, 0.1, 0.72, 0, 2.55, 0).box(M.wood(), 1.2, 0.08, 0.65, 0, 0.04, 0);
  cl.solid(1.26, 0.66, 2.5);
  const doorL = new THREE.Mesh(new THREE.BoxGeometry(0.58, 2.38, 0.04), M.wood());
  const hinge = new THREE.Group();
  hinge.position.set(-8.82, 1.27, -11.74);
  doorL.position.x = -0.29;
  hinge.add(doorL);
  const doorR = doorL.clone();
  const hinge2 = new THREE.Group();
  hinge2.position.set(-9.98, 1.27, -11.74);
  doorR.position.x = 0.29;
  hinge2.add(doorR);
  g.add(hinge, hinge2);
  m.anchors.closet = { hinges: [hinge, hinge2], pos: new THREE.Vector3(-9.4, 0, -11.75), out: new THREE.Vector3(0, 0, -1) };

  const rt = new Prop(m, 'library', -5, -14.4, 0.4);
  table(rt, 1.2, 0.8, 0.74, M.oldWood());
  chair(new Prop(m, 'library', -5.2, -13.5, Math.PI));
  chair(new Prop(m, 'library', -3.9, -14.8, -1.7), true);
  b.plane(M.rug(), 2.6, 3.6, -5, 0.012, -16.2, -Math.PI / 2, 0.2);
  candle(b, g, m.lights, { x: -5.3, y: 0.74, z: -14.3, room: 'library', light: false });

  skullField(g, [
    [-11.55, 2.74, -20.4, 1.6, 1],
    [-11.55, 2.74, -12.5, 1.5, 0.9],
    [-11.55, 1.11, -18.0, 1.57, 0.95],
    [-8.3, 2.74, -21.6, 0, 1.1],
    [-6.5, 1.62, -21.55, -0.2, 0.9],
    [-7.5, 2.44, -18.35, 0.3, 1],
    [-9.3, 2.44, -18.45, 2.8, 0.9],
    [-2.5, 0, -21.5, -0.9, 1.1],
  ]);
  // the one that turns to watch you
  const watcher = skullMesh(1.25);
  watcher.position.set(-11.5, 1.65, -14.2);
  watcher.rotation.y = 0.35;
  g.add(watcher);
  m.anchors.turnSkull = watcher;

  m.pickup('note', 'library', -3.7, 0.8, -20.45, { note: 0 });
  m.pickup('note', 'library', -4.8, 0.74, -14.5, { note: 1 });
  m.pickup('note', 'library', -10.6, 0, -15.4, { note: 2 });
  m.pickup('wax', 'library', -4.1, 0.8, -20.85);
  m.pickup('wax', 'library', -11.4, 0, -21.2);
  m.wallDecal('library', 's', -4.6, 1.55, decals.words('SHE SEES YOU'), 2.2, 0.55, -0.03);
  m.wallDecal('library', 'e', -19, 1.9, decals.splat(2), 1.3, 1.3);
  web(m, 'library', 'nL', -11.35, 1.1);
  web(m, 'library', 'sL', -2.7, 1.2);
  web(m, 'library', 'eL', -21.4, 1);
  m.updaters.push(papers(g, [[-4, 0, -17], [-6.5, 0, -15], [-3.2, 0, -19], [-9.6, 0, -19.8], [-6, 0, -12.4]]));
}

/* ================= CHILDREN'S ROOM ================= */
function kids(m) {
  const r = m.rooms.kids;
  const b = r.b;
  const g = r.group;
  const Y = r.y0;
  lamp(m, 'kids', 'e', -3, 2.0);
  lamp(m, 'kids', 'n', -4.4, 2.0);

  bed(new Prop(m, 'kids', -11.25, -4.4, 0), 1.2, 2.2);
  m.anchors.bed = { pos: new THREE.Vector3(-10.6, Y, -4.1), out: new THREE.Vector3(1, 0, 0) };
  m.spot('bed', { room: 'kids', x: -10.72, y: Y + 0.25, z: -3.9, radius: 0.42, label: 'Look beneath her bed', clue: 'BENEATH HER BED' });

  const chest = new Prop(m, 'kids', -5.2, -9.5, 0);
  chest.box(M.oldWood(), 1.1, 0.5, 0.6, 0, 0.25, 0).box(M.red(), 1.14, 0.1, 0.64, 0, 0.55, 0);
  for (const x of [-0.45, 0.45]) chest.box(M.brass(), 0.06, 0.62, 0.66, x, 0.31, 0);
  chest.box(M.brass(), 0.14, 0.16, 0.03, 0, 0.44, 0.31).solid(1.1, 0.64, 0.6);
  m.spot('chest', { room: 'kids', x: -5.2, y: Y + 0.45, z: -9.25, radius: 0.45, label: 'Open the toy chest', clue: 'IN THE TOY CHEST' });

  // rocking horse
  const horse = new Prop(m, 'kids', -3.5, -6.8, -0.7);
  horse.box(M.sheet(), 0.26, 0.3, 0.7, 0, 0.58, 0).box(M.sheet(), 0.18, 0.46, 0.2, 0, 0.88, 0.34, 0, 0.35).box(M.sheet(), 0.18, 0.18, 0.34, 0, 1.12, 0.52, 0, 0.3);
  horse.box(M.black(), 0.06, 0.4, 0.16, 0, 0.98, 0.24, 0, 0.35).box(M.black(), 0.05, 0.3, 0.1, 0, 0.55, -0.4, 0, -0.5);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) horse.cyl(M.sheet(), 0.035, 0.03, 0.42, sx * 0.12, 0.28, sz * 0.26, { seg: 6, rx: -sz * 0.2 });
    horse.box(M.red(), 0.05, 0.05, 1.1, sx * 0.14, 0.05, 0);
  }
  horse.solid(0.5, 1, 1);

  // toy blocks and a spinning top
  const colors = [M.red(), M.oldWood(), M.fabricDark(), M.brass()];
  [[-7.4, -3.4, 0], [-7.15, -3.55, 0], [-7.28, -3.46, 1], [-6.4, -2.6, 0], [-8.1, -5.2, 0], [-4.4, -4.3, 0]].forEach(([x, z, lvl], i) => {
    b.box(colors[i % 4], 0.16, 0.16, 0.16, x, Y + 0.08 + lvl * 0.16, z, rand(1.5));
  });
  b.cyl(M.red(), 0.1, 0.005, 0.14, -6, Y + 0.09, -4, { seg: 12 });
  b.sphere(M.porcelain(), 0.12, -3, Y + 0.12, -1.4);

  const shelf = new Prop(m, 'kids', -2.32, -6.2, -Math.PI / 2);
  bookshelf(shelf, 1.4, 1.3, 0.34);
  // her music box
  b.box(M.red(), 0.16, 0.1, 0.22, -2.32, Y + 1.43, -6.2);
  b.box(M.brass(), 0.17, 0.015, 0.23, -2.32, Y + 1.49, -6.2);
  skullField(g, [
    [-2.32, Y + 1.38, -5.75, -1.4, 0.75],
    [-11.55, Y, -9.5, 0.7, 0.9],
  ]);

  m.window('kids', 'n', -7.8, 1.85, 1.5, 1.8);
  m.window('kids', 'w', -7.6, 1.8, 1, 1.6);
  const drawing = (key, lines, color) => textPanel(key, lines, { w: 512, h: 384, color, size: 52, font: 'Creepster' });
  for (const [key, lines, side, along, y, rz] of [
    ['d1', ['MUMMY', 'WONT WAKE', 'UP'], 'e', -2, 1.7, 0.06],
    ['d2', ['ROSIE SAYS', "DON'T LOOK", 'AWAY'], 's', -9.5, 1.65, -0.08],
    ['d3', ['THE TALL', 'LADY CRIES'], 's', -7.8, 1.9, 0.05],
  ]) {
    m.wallDecal('kids', side, along, y, M_paper(), 0.7, 0.52, rz);
    const p = m.wallPoint('kids', side, along, y, 0.04);
    m.decal('kids', drawing(key, lines, '#7a0a06'), 0.66, 0.5, p.x, p.y, p.z, { ry: p.ry, rz });
  }
  m.wallDecal('kids', 'n', -4.6, 1.2, decals.hand(), 0.2, 0.2, 0.3);
  m.wallDecal('kids', 'n', -4.2, 1.35, decals.hand(), 0.2, 0.2, -0.2);
  m.wallDecal('kids', 'w', -2, 2.0, decals.words('PLAY WITH ME'), 2.1, 0.52, -0.05);
  b.plane(M.rug(), 2.6, 3.2, -6.8, Y + 0.012, -5.6, -Math.PI / 2, 0.5);
  web(m, 'kids', 'nL', -11.4, 1);
  web(m, 'kids', 'sL', -2.7, 0.9);
  m.anchors.doll = new THREE.Vector3(-9.6, Y, -8.4);
  m.pickup('note', 'kids', -3.3, Y, -9.1, { note: 3 });
  m.pickup('battery', 'kids', -2.32, Y + 1.38, -6.62);
}

let paper = null;
function M_paper() {
  paper ||= decals.glow(); // soft pale square behind each drawing
  return paper;
}

/* ================= CELLAR STAIRS ================= */
function stairwell(m) {
  const g = m.rooms.stairwell.group;
  const bulb = flameSprite('electric', 1);
  bulb.position.set(3.5, 0.9, -17);
  g.add(bulb);
  m.rooms.stairwell.b.cyl(M.black(), 0.006, 0.006, 2.9, 3.5, 2.4, -17, { seg: 4 });
  const e = m.lights.add({ x: 3.5, y: 0.8, z: -17, color: 0xffbb70, intensity: 4, distance: 8, kind: 'electric', room: 'stairwell' });
  m.updaters.push((dt, p, powered) => (bulb.visible = powered && e.on));
  const put = (x, y, z, ry, tex, w, h) => m.decal('stairwell', tex, w, h, x, y, z, { ry });
  put(4.87, 0.2, -14.2, -Math.PI / 2, decals.hand(), 0.34, 0.34);
  put(4.87, -0.7, -15.4, -Math.PI / 2, decals.hand(), 0.34, 0.34);
  put(4.87, -1.6, -17, -Math.PI / 2, decals.smear(), 1.4, 0.7);
  put(2.13, -0.4, -15.6, Math.PI / 2, decals.words('GO BACK'), 1.8, 0.45);
  put(3.5, -2, -21.87, 0, decals.splat(2), 1.2, 1.2);
  skullField(g, [[2.45, -4, -21.6, 0.7, 1], [4.6, -4, -21.7, -0.5, 0.9]]);
}

/* ================= BASEMENT ================= */
function basement(m) {
  const r = m.rooms.basement;
  const b = r.b;
  const g = r.group;
  const Y = r.y0;
  const bulb = flameSprite('electric', 1);
  bulb.position.set(8.5, Y + 2.7, -19);
  g.add(bulb);
  b.cyl(M.black(), 0.006, 0.006, 0.9, 8.5, Y + 3.15, -19, { seg: 4 });
  const e = m.lights.add({ x: 8.5, y: Y + 2.6, z: -19, color: 0xffa860, intensity: 3.6, distance: 7, kind: 'electric', room: 'basement' });
  m.updaters.push((dt, p, powered) => (bulb.visible = powered && e.on));
  m.lights.add({ x: 10, y: Y + 2.3, z: -25.4, color: 0xff1408, intensity: 2.6, distance: 5.5, kind: 'candle', room: 'basement' });

  rottenFood(m, 'basement', 7.2, Y, -17.4);
  rats(m, 'basement', 7.2, Y, -17.4, 4, 0.32);

  // pillars
  for (const [x, z] of [[8, -16.5], [12, -16.5], [8, -22.5], [12, -22.5]]) {
    b.box(M.stone(), 0.5, 3.6, 0.5, x, Y + 1.8, z);
    m.solid(x - 0.25, x + 0.25, z - 0.25, z + 0.25, Y, Y + 3.6, true);
  }
  // boiler and pipes
  const boiler = new Prop(m, 'basement', 13.7, -24.4, 0);
  boiler.cyl(M.metal(), 0.75, 0.75, 2.1, 0, 1.25, 0, { seg: 18 }).sphere(M.metal(), 0.75, 0, 2.3, 0, 1, 0.45, 1);
  boiler.cyl(M.black(), 0.82, 0.82, 0.12, 0, 0.1, 0, { seg: 18 }).box(M.black(), 0.46, 0.36, 0.06, 0, 0.62, 0.74);
  boiler.cyl(M.metal(), 0.13, 0.13, 1.1, 0, 3, 0, { seg: 10 }).solid(1.6, 1.6, 2.6);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.28), additiveMaterial(decals.glow(), 0xff3a08, 0.9));
  glow.position.set(13.7, Y + 0.62, -23.62);
  g.add(glow);
  for (const [y, z] of [[3.1, -25.6], [2.85, -25.65], [3.25, -13.4]]) b.cyl(M.metal(), 0.07, 0.07, 9.7, 10, Y + y, z, { seg: 8, rz: Math.PI / 2 });
  for (const x of [5.4, 14.6]) b.cyl(M.metal(), 0.06, 0.06, 3.5, x, Y + 1.75, -25.6, { seg: 8 });

  // shelves of jars
  for (const x of [6.4, 7.9]) {
    const s = new Prop(m, 'basement', x, -25.6, 0);
    for (const y of [0.5, 1.15, 1.8]) {
      s.box(M.oldWood(), 1.3, 0.05, 0.5, 0, y, 0);
      for (let i = -2; i <= 2; i++) if (Math.random() < 0.75) s.cyl(i % 2 ? M.red() : M.bone(), 0.08, 0.08, 0.22, i * 0.24, y + 0.14, rand(-0.1, 0.1), { seg: 8 });
    }
    for (const sx of [-1, 1]) s.box(M.oldWood(), 0.06, 2.1, 0.5, sx * 0.66, 1.05, 0);
    s.solid(1.38, 0.52, 2.1);
  }
  barrel(new Prop(m, 'basement', 5.6, -13.6));
  barrel(new Prop(m, 'basement', 6.3, -13.55));
  barrel(new Prop(m, 'basement', 5.55, -14.35));
  crate(new Prop(m, 'basement', 14.4, -13.7, 0.2), 0.8);
  crate(new Prop(m, 'basement', 13.6, -13.5, -0.3), 0.55);
  boards(new Prop(m, 'basement', 11, -20), 8);

  // hanging chains
  for (const [x, z, n] of [[9.6, -15.2, 16], [11.3, -21, 11], [6.8, -23.4, 13]]) {
    for (let i = 0; i < n; i++) b.add(new THREE.TorusGeometry(0.045, 0.011, 5, 10), M.metal(), x, Y + 3.55 - i * 0.085, z, 0, i % 2 ? Math.PI / 2 : 0, 0, 1, 1.35, 1);
  }

  // THE MAIN POWER SWITCH
  const sw = new Prop(m, 'basement', 10, -25.82, 0);
  sw.box(M.metal(), 1.25, 1.6, 0.16, 0, 1.45, 0).box(M.black(), 1.1, 1.42, 0.02, 0, 1.45, 0.09);
  sw.box(M.red(), 1.25, 0.09, 0.19, 0, 2.28, 0).box(M.red(), 1.25, 0.09, 0.19, 0, 0.62, 0);
  for (const x of [-0.38, 0.38]) sw.cyl(M.bone(), 0.12, 0.12, 0.03, x, 1.88, 0.11, { seg: 18, rx: Math.PI / 2 }).box(M.black(), 0.012, 0.09, 0.005, x + 0.02, 1.91, 0.13, 0, 0, -0.6);
  sw.cyl(M.metal(), 0.05, 0.05, 2, -0.78, 3.0, 0, { seg: 8 });
  m.wallDecal('basement', 'n', 10, 2.62, textPanel('mains', ['MAIN POWER'], { w: 1024, h: 160, size: 84 }), 1.6, 0.25);
  const lever = new THREE.Group();
  lever.position.set(10, Y + 1.2, -25.68);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.5, 0.06), M.metal());
  arm.position.y = 0.25;
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.3, 10), M.red());
  grip.position.y = 0.5;
  grip.rotation.z = Math.PI / 2;
  lever.add(arm, grip);
  lever.rotation.x = 2.5; // down = off
  g.add(lever);
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff1a10 }));
  led.position.set(10, Y + 2.1, -25.68);
  g.add(led);
  m.anchors.lever = { group: lever, led };
  m.interact({ id: 'lever', room: 'basement', pos: new THREE.Vector3(10, Y + 1.35, -25.55), radius: 0.55, prompt: 'Push the main switch up', use: () => m.hooks.use('lever') });

  // the cursed door: the bonus run
  const cd = new Prop(m, 'basement', 14.86, -19.5, -Math.PI / 2);
  cd.box(M.wood(), 1.3, 2.4, 0.08, 0, 1.2, 0).box(M.black(), 0.12, 2.54, 0.12, -0.72, 1.27, 0).box(M.black(), 0.12, 2.54, 0.12, 0.72, 1.27, 0).box(M.black(), 1.56, 0.12, 0.12, 0, 2.52, 0);
  for (const y of [0.5, 1.2, 1.9]) cd.box(M.metal(), 1.3, 0.07, 0.12, 0, y, 0);
  const seep = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 2.8), additiveMaterial(decals.glow(), 0xb00000, 0.5));
  seep.position.set(14.75, Y + 1.2, -19.5);
  seep.rotation.y = -Math.PI / 2;
  g.add(seep);
  m.wallDecal('basement', 'e', -19.5, 2.95, decals.words('THE LAST CANDLE'), 2.4, 0.6);
  m.lights.add({ x: 14.2, y: Y + 1.4, z: -19.5, color: 0xff0a00, intensity: 2.2, distance: 4.5, kind: 'candle', room: 'basement' });
  m.interact({ id: 'cursed', room: 'basement', pos: new THREE.Vector3(14.75, Y + 1.2, -19.5), radius: 0.6, prompt: 'Open the cursed door (bonus run)', use: () => m.hooks.use('cursed') });

  const drips = new Drips(g, m.audio, [
    { x: 9, z: -18.2, top: Y + 3.6, floor: Y },
    { x: 11.2, z: -23.4, top: Y + 3.6, floor: Y },
    { x: 6.6, z: -21, top: Y + 3.6, floor: Y },
  ]);
  drips.room = 'basement';
  m.drips.push(drips);

  skullField(g, [
    [13.9, Y, -15.8, -1.2, 1], [14.3, Y, -16.1, -2, 1.1], [14.1, Y, -16.4, -0.7, 0.9, 0.4], [14.45, Y, -15.7, -1.6, 1, -0.5],
    [14.15, Y + 0.17, -16.05, -1.4, 1], [14.4, Y + 0.8, -13.7, 3.6, 0.9], [6.5, Y + 1.83, -25.55, 0.2, 1], [5.5, Y, -25.3, 0.9, 1],
  ]);
  m.wallDecal('basement', 'w', -16, 1.7, decals.words('SHE IS DOWN HERE'), 3, 0.75, 0.05);
  m.wallDecal('basement', 's', 9, 1.6, decals.splat(0), 1.6, 1.6);
  m.wallDecal('basement', 's', 11, 1.3, decals.hand(), 0.36, 0.36, 0.3);
  m.wallDecal('basement', 'n', 11.7, 1.5, decals.smear(), 1.7, 0.85, 0.1);
  m.floorDecal('basement', 7.2, -20.6, decals.trail(), 0.9, 3, 1.2);
  m.floorDecal('basement', 12.8, -19.5, decals.puddle(), 1.4, 1.4);
  web(m, 'basement', 'nL', 5.5, 1.2);
  web(m, 'basement', 'sL', 14.4, 1);
  web(m, 'basement', 'wL', -13.5, 1);
  m.pickup('battery', 'basement', 6.4, Y + 0.53, -25.4);
}
