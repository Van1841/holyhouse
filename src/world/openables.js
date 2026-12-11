/**
 * Furniture that really opens: the ice box, kitchen cupboards and wardrobes.
 * The carcass is hollow (part of the room's batched mesh); only the doors move.
 */
import * as THREE from 'three';
import { M } from './materials.js';
import { damp } from '../core/utils.js';

/** Back, sides, top and bottom of a cabinet w x h x d standing at local height y. */
export function shell(p, mat, w, h, d, y = 0, t = 0.04) {
  p.box(mat, w, h, t, 0, y + h / 2, -d / 2 + t / 2);
  for (const s of [-1, 1]) p.box(mat, t, h, d, s * (w / 2 - t / 2), y + h / 2, 0);
  p.box(mat, w, t, d, 0, y + t / 2, 0);
  p.box(mat, w, t, d, 0, y + h - t / 2, 0);
}

/**
 * Hinged doors on the front of `p`. Each leaf: { x0, x1, y, h, hinge: -1 | 1, mat, handle }.
 * `z` is the front face. Returns { open, set(bool), openLid() }.
 */
export function doors(p, z, leaves) {
  const m = p.m;
  const swings = leaves.map(({ x0, x1, y, h, hinge, mat, handle = M.brass(), bar = 0 }) => {
    const w = x1 - x0;
    const pivot = new THREE.Group();
    pivot.position.set(...p.at(hinge < 0 ? x0 : x1, y, z));
    pivot.rotation.y = p.ry;
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(w - 0.012, h, 0.035), mat);
    leaf.position.x = (-hinge * w) / 2;
    const knob = bar ? new THREE.Mesh(new THREE.BoxGeometry(0.035, bar, 0.04), handle) : new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 8), handle);
    knob.position.set(-hinge * (w - 0.08), 0, 0.045);
    pivot.add(leaf, knob);
    p.room.group.add(pivot);
    return { pivot, hinge };
  });
  const door = {
    open: false,
    k: 0,
    set(on) {
      door.open = on;
    },
    openLid: () => (door.open = true),
  };
  m.updaters.push((dt) => {
    const want = door.open ? 1 : 0;
    if (Math.abs(want - door.k) < 0.001) return;
    door.k = damp(door.k, want, 6, dt);
    for (const { pivot, hinge } of swings) pivot.rotation.y = p.ry + hinge * door.k * 1.85;
  });
  return door;
}

/** Something to open and shut just for the sake of it. */
export function openable(p, door, id, name, ly, lz, lx = 0) {
  const m = p.m;
  const pos = new THREE.Vector3(...p.at(lx, ly, lz));
  m.interact({
    id: `open_${id}`,
    room: p.roomId,
    pos,
    radius: 0.3,
    prompt: () => (door.open ? `Close the ${name}` : `Open the ${name}`),
    use: () => m.hooks.use('door-leaf', { door, pos, id }),
  });
}

/** Make a hiding spot open its doors the first time it is searched, like the drum lids. */
export function behindDoors(m, id, door, empty) {
  m.drums ||= {};
  door.empty = empty;
  m.drums[id] = door;
}

/* ---------- the bits you see inside ---------- */
export function jars(p, y, w, z = 0) {
  const glass = [M.bone(), M.red(), M.metal(), M.brass()];
  for (let i = 0; i < 4; i++) {
    const x = -w / 2 + 0.16 + (i * (w - 0.32)) / 3;
    const h = 0.1 + ((i * 7) % 3) * 0.035;
    p.cyl(glass[(i + Math.round(y * 3)) % 4], 0.05, 0.055, h, x, y + h / 2, z, { seg: 10 });
  }
}
