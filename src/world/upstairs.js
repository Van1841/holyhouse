/**
 * The top floor beyond the nursery and master suite (a sitting room, her own
 * bedroom, a music room), her portraits, and the cupboards you can hide in.
 */
import * as THREE from 'three';
import { M, decalMaterial } from './materials.js';
import { decals } from './textures.js';
import { sprites } from '../core/assets.js';
import { candle, skullField } from './decor.js';
import { behindDoors } from './openables.js';
import { Prop, table, chair, sofa, bookshelf, fireplace, fourPoster, wardrobe, vanity, candelabra } from './furniture.js';
import { painting, chandelier, lamp } from './rooms.js';
import { toTexture } from './outdoors.js';

export function furnishUpstairs(m) {
  lounge(m);
  hers(m);
  music(m);
  herPortrait(m, 'hall', 'e', -8.4, 1.88, 1.0);
  herPortrait(m, 'foyer', 'n', -4.7, 2.3, 1.05);
  cupboards(m);
}

function lounge(m) {
  const r = m.rooms.lounge;
  const b = r.b;
  const g = r.group;
  const Y = r.y0;
  chandelier(m, 'lounge', -7, -16, { drop: 0.55, size: 0.75, intensity: 18, distance: 12 });
  fireplace(new Prop(m, 'lounge', -7, -21.88, 0));
  m.lights.add({ x: -7, y: Y + 0.5, z: -21, color: 0xff4812, intensity: 3.5, distance: 5.5, kind: 'candle', room: 'lounge' });
  sofa(new Prop(m, 'lounge', -7, -17.8, Math.PI), 2.3);
  sofa(new Prop(m, 'lounge', -9.6, -19.4, Math.PI / 2), 1.05, M.fabricDark());
  sofa(new Prop(m, 'lounge', -4.5, -19.4, -Math.PI / 2), 1.05, M.fabricDark());
  table(new Prop(m, 'lounge', -7, -19.5), 1.2, 0.65, 0.44);
  candle(b, g, m.lights, { x: -7.3, y: Y + 0.44, z: -19.5, room: 'lounge' });
  b.plane(M.rug(), 4.6, 3.8, -7, Y + 0.012, -19.1, -Math.PI / 2);
  bookshelf(new Prop(m, 'lounge', -2.35, -19.5, -Math.PI / 2), 1.8, 2.4);
  for (const x of [-10.3, -3.7]) m.window('lounge', 'n', x, 1.95, 1.3, 1.9);
  m.window('lounge', 'e', -14.5, 1.95, 1.3, 1.9);
  painting(m, 'lounge', 'w', -12.6, 2.0, 2, 0.8);
  painting(m, 'lounge', 'w', -19.4, 2.0, 0, 0.8);
  lamp(m, 'lounge', 's', -8, 2.2);
  lamp(m, 'lounge', 'e', -11.6, 2.2);
  m.wallDecal('lounge', 's', -9.8, 2.1, decals.words('SIT WITH ME'), 2.1, 0.52, -0.05);
  m.spot('lcushion', { room: 'lounge', x: -7.5, y: Y + 0.62, z: -17.8, radius: 0.45, label: 'Dig between the cushions', clue: 'WHERE SHE SAT' });
  m.spot('lmantel', { room: 'lounge', x: -7.9, y: Y + 1.76, z: -21.55, radius: 0.4, label: 'Search the mantelpiece', clue: 'ABOVE THE UPPER FIRE' });
  m.pickup('battery', 'lounge', -6.6, Y + 0.45, -19.3);
}

function hers(m) {
  const r = m.rooms.hers;
  const b = r.b;
  const g = r.group;
  const Y = r.y0;
  chandelier(m, 'hers', -18, -16, { drop: 0.7, size: 0.85, intensity: 20, distance: 13 });
  fourPoster(new Prop(m, 'hers', -22.5, -16, Math.PI / 2), 2.4, 2.7);
  b.plane(M.rug(), 3.6, 5.6, -18.2, Y + 0.012, -16, -Math.PI / 2, Math.PI / 2);
  vanity(new Prop(m, 'hers', -17.5, -21.5, 0));
  chair(new Prop(m, 'hers', -17.5, -20.6, Math.PI));
  behindDoors(m, 'herrobe', wardrobe(new Prop(m, 'hers', -19.6, -10.45, Math.PI), 1.8), 'Red silk, and one long black hair.');
  table(new Prop(m, 'hers', -14.6, -10.7, Math.PI), 1.3, 0.55, 0.78);
  candelabra(m, 'hers', -14.6, Y + 0.79, -10.7);
  herPortrait(m, 'hers', 's', -16.4, 2.05, 1.2);
  for (const z of [-19.8, -12.2]) m.window('hers', 'w', z, 2, 1.5, 2.2);
  m.window('hers', 'n', -21, 2, 1.5, 2.2);
  lamp(m, 'hers', 'n', -14.4, 2.3);
  lamp(m, 'hers', 'e', -12.2, 2.3);
  m.wallDecal('hers', 'n', -14.6, 1.5, decals.words('MY ROOM. GET OUT'), 2.6, 0.62, 0.04);
  m.wallDecal('hers', 'e', -20, 1.8, decals.splat(2), 1.4, 1.4);
  skullField(g, [[-13.9, Y + 0.8, -10.7, 2.8, 0.9], [-23.4, Y, -21.4, 0.8, 1]]);
  m.spot('herbed', { room: 'hers', x: -21.2, y: Y + 0.85, z: -15.2, radius: 0.5, label: 'Feel under her pillow', clue: 'UNDER HER PILLOW' });
  m.spot('herjewels', { room: 'hers', x: -17.1, y: Y + 0.9, z: -21.4, radius: 0.4, label: 'Open her bangle box', clue: 'AMONG HER BANGLES' });
  m.pickup('battery', 'hers', -14.1, Y + 0.8, -10.7);
}

function music(m) {
  const r = m.rooms.music;
  const b = r.b;
  const g = r.group;
  const Y = r.y0;
  chandelier(m, 'music', 17, -6, { drop: 0.7, size: 0.8, intensity: 18, distance: 12 });
  // a grand piano, lid up
  const p = new Prop(m, 'music', 18.2, -8.4, -0.5);
  p.box(M.black(), 1.5, 0.3, 1.1, 0, 0.86, -0.1).box(M.black(), 0.95, 0.3, 0.7, 0.2, 0.86, -0.9);
  p.box(M.black(), 1.45, 0.05, 1.5, 0.1, 1.32, -0.55, 0, 0, 0.42);
  p.box(M.black(), 0.04, 0.55, 0.04, 0.55, 1.25, -0.2);
  p.box(M.bone(), 1.34, 0.04, 0.2, 0, 0.9, 0.54);
  for (let i = 0; i < 18; i++) if (i % 7 !== 2 && i % 7 !== 6) p.box(M.black(), 0.034, 0.03, 0.12, -0.62 + i * 0.073, 0.93, 0.5);
  for (const [x, z] of [[-0.66, 0.35], [0.66, 0.35], [0.15, -1.1]]) p.cyl(M.black(), 0.06, 0.04, 0.72, x, 0.36, z, { seg: 10 });
  p.solid(1.6, 1.7, 1.1, 0, -0.35);
  chair(new Prop(m, 'music', 18.7, -7.2, Math.PI - 0.5));
  // gramophone
  const t = new Prop(m, 'music', 13.2, -11.4, 0);
  table(t, 0.8, 0.6, 0.7);
  t.box(M.wood(), 0.42, 0.16, 0.42, 0, 0.79, 0);
  t.cyl(M.brass(), 0.24, 0.03, 0.42, 0.12, 1.14, -0.08, { seg: 18, rz: -0.6 });
  sofa(new Prop(m, 'music', 14.2, -4.2, Math.PI / 2), 2.1);
  b.plane(M.rug(), 4, 5, 17, Y + 0.012, -6, -Math.PI / 2, Math.PI / 2);
  for (const z of [-9.5, -3]) m.window('music', 'e', z, 2, 1.5, 2.2);
  m.window('music', 's', 17, 2, 1.6, 2.2);
  painting(m, 'music', 'n', 16, 2.2, 3, 1);
  lamp(m, 'music', 'n', 14.6, 2.3);
  lamp(m, 'music', 's', 14, 2.3);
  candle(b, g, m.lights, { x: 17.4, y: Y + 1.02, z: -8.4, room: 'music' });
  m.wallDecal('music', 'n', 19.4, 2.4, decals.words('SING FOR ME'), 2.1, 0.52, 0.05);
  // play it from the keyboard end; search it round at the tail
  const [kx, , kz] = p.at(0, 0, 0.55);
  m.interact({ id: 'playpiano', room: 'music', pos: new THREE.Vector3(kx, Y + 0.95, kz), radius: 0.5, prompt: 'Play the piano', use: () => m.hooks.use('piano') });
  const [tx, , tz] = p.at(0.1, 0, -0.75);
  m.spot('piano', { room: 'music', x: tx, y: Y + 1.18, z: tz, radius: 0.45, label: 'Look inside the piano', clue: 'WHERE THE KEYS ARE BLACK AND WHITE' });
  m.pickup('battery', 'music', 13.5, Y + 0.72, -11.2);
}

/* ---------- the lady of the house, in oils and gilt ---------- */
function portraitTexture() {
  const c = Object.assign(document.createElement('canvas'), { width: 480, height: 600 });
  const g = c.getContext('2d');
  const paintBack = () => {
    const bg = g.createRadialGradient(240, 220, 40, 240, 320, 420);
    bg.addColorStop(0, '#5a2a18');
    bg.addColorStop(1, '#0d0504');
    g.fillStyle = bg;
    g.fillRect(0, 0, 480, 600);
  };
  paintBack();
  const t = toTexture(c);
  const url = sprites.faces.find((u) => u.includes('_red'));
  if (url) {
    const img = new Image();
    img.onload = () => {
      paintBack();
      g.filter = 'sepia(0.35) saturate(1.15) contrast(1.08)';
      g.drawImage(img, img.width * 0.12, img.height * 0.03, img.width * 0.76, img.height * 0.95, 0, 0, 480, 600);
      g.filter = 'none';
      // her red dress below the shoulders
      g.fillStyle = '#6d0a0a';
      g.beginPath();
      g.moveTo(110, 600);
      g.quadraticCurveTo(130, 505, 170, 492);
      g.quadraticCurveTo(240, 545, 310, 492);
      g.quadraticCurveTo(350, 505, 370, 600);
      g.fill();
      // old varnish
      const v = g.createRadialGradient(240, 270, 150, 240, 300, 400);
      v.addColorStop(0, 'rgba(60,30,0,0)');
      v.addColorStop(1, 'rgba(10,4,0,0.9)');
      g.fillStyle = v;
      g.fillRect(0, 0, 480, 600);
      t.needsUpdate = true;
    };
    img.src = url;
  }
  return t;
}

function plateTexture() {
  const c = Object.assign(document.createElement('canvas'), { width: 512, height: 128 });
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, '#d9b45a');
  grad.addColorStop(1, '#7a551a');
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 128);
  g.strokeStyle = '#2a1802';
  g.lineWidth = 6;
  g.strokeRect(8, 8, 496, 112);
  g.fillStyle = '#1c0f02';
  g.textAlign = 'center';
  g.font = '48px "Special Elite", serif';
  g.fillText('Van Ani', 256, 66);
  g.font = '26px "Special Elite", serif';
  g.fillText('lady of this house', 256, 102);
  return toTexture(c);
}

let portraitMat = null;
let plateMat = null;

export function herPortrait(m, room, side, along, y, w) {
  const h = w * 1.25;
  const at = m.wallPoint(room, side, along, y, 0.045);
  const group = new THREE.Group();
  group.position.set(at.x, at.y, at.z);
  group.rotation.y = at.ry;
  m.rooms[room].group.add(group);
  if (!portraitMat) {
    const map = portraitTexture();
    portraitMat = new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0.22, roughness: 0.7 });
    const plate = plateTexture();
    plateMat = new THREE.MeshStandardMaterial({ map: plate, emissiveMap: plate, emissive: 0xffffff, emissiveIntensity: 0.3, roughness: 0.4, metalness: 0.4 });
  }
  const add = (geo, mat, px, py, pz) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(px, py, pz);
    group.add(mesh);
  };
  add(new THREE.PlaneGeometry(w, h), portraitMat, 0, 0, 0.012);
  const t = 0.09;
  add(new THREE.BoxGeometry(w + t * 2, t, 0.08), M.brass(), 0, h / 2 + t / 2, 0);
  add(new THREE.BoxGeometry(w + t * 2, t, 0.08), M.brass(), 0, -h / 2 - t / 2, 0);
  add(new THREE.BoxGeometry(t, h, 0.08), M.brass(), -w / 2 - t / 2, 0, 0);
  add(new THREE.BoxGeometry(t, h, 0.08), M.brass(), w / 2 + t / 2, 0, 0);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) add(new THREE.SphereGeometry(0.075, 12, 8), M.brass(), sx * (w / 2 + t / 2), sy * (h / 2 + t / 2), 0.02);
  add(new THREE.SphereGeometry(0.09, 12, 8), M.brass(), 0, h / 2 + t + 0.03, 0);
  // the small name plate beside her
  add(new THREE.PlaneGeometry(0.44, 0.11), plateMat, w / 2 + t + 0.28, -h / 2 + 0.12, 0.012);
  m.interact({
    id: `her_${room}`,
    room,
    pos: new THREE.Vector3(at.x, at.y, at.z),
    radius: w * 0.45,
    prompt: 'Van Ani, lady of the house',
    use: () => m.hooks.use('examine', ['"This is HER house." The paint is still wet.', 'Van Ani. She never moved out.', 'The portrait breathes when you look away.']),
  });
}

/* ---------- cupboards to hide in ---------- */
/** x, z of the cupboard's middle and the way its doors face. */
const CUPBOARDS = [
  ['foyer', -3.0, 0.48, 0],
  ['hall', 1.52, -10, -Math.PI / 2],
  ['living', -8, -0.48, Math.PI],
  ['kitchen', 2.48, -8, Math.PI / 2],
  ['library', -6.4, -11.48, Math.PI],
  ['kids', -11.2, -0.48, Math.PI],
  ['basement', 9.5, -13.48, Math.PI],
  ['dining', 7.48, 5.4, Math.PI / 2],
  ['guest', -9, 0.48, 0],
  ['master', 4.6, -0.48, Math.PI],
  ['lounge', -11.52, -13, Math.PI / 2],
  ['hers', -22.2, -10.48, Math.PI],
  ['music', 12.48, -6, Math.PI / 2],
];

function cupboards(m) {
  m.hideouts = [];
  for (const [room, x, z, ry] of CUPBOARDS) {
    const p = new Prop(m, room, x, z, ry);
    const wood = M.wood();
    p.box(wood, 1.12, 2.3, 0.05, 0, 1.15, -0.32);
    for (const s of [-1, 1]) p.box(wood, 0.06, 2.3, 0.68, s * 0.56, 1.15, 0);
    p.box(wood, 1.26, 0.11, 0.76, 0, 2.34, 0).box(M.brass(), 1.27, 0.025, 0.77, 0, 2.28, 0).box(wood, 1.2, 0.1, 0.7, 0, 0.05, 0);
    // louvred doors: you can see out between the slats
    for (const s of [-1, 1]) {
      p.box(M.oldWood(), 0.07, 2.18, 0.05, s * 0.49, 1.19, 0.34).box(M.oldWood(), 0.07, 2.18, 0.05, s * 0.05, 1.19, 0.34);
      for (let i = 0; i < 15; i++) p.box(M.oldWood(), 0.4, 0.075, 0.025, s * 0.27, 0.22 + i * 0.138, 0.34, 0, 0.55);
      p.sphere(M.brass(), 0.035, s * 0.07, 1.2, 0.39);
    }
    p.solid(1.18, 0.72, 2.35);
    const [ix, iy, iz] = p.at(0, 0, 0);
    const [ex, , ez] = p.at(0, 0, 0.85);
    const [fx, fy, fz] = p.at(0, 1.2, 0.42);
    // the camera looks out of the doors: yaw 0 faces -Z
    const hide = { room, inside: new THREE.Vector3(ix, iy, iz), exit: new THREE.Vector3(ex, iy, ez), yaw: ry + Math.PI };
    m.hideouts.push(hide);
    m.interact({ id: `hide_${room}`, room, pos: new THREE.Vector3(fx, fy, fz), radius: 0.55, prompt: 'Hide in the cupboard', use: () => m.hooks.use('hide', hide) });
  }
}
