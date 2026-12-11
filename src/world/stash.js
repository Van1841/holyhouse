/**
 * Extra hiding places that stand somewhere different every night: little
 * cabinets and lidded drums against whatever bits of wall are free.
 */
import { M } from './materials.js';
import { Prop, barrel } from './furniture.js';
import { shell, doors, behindDoors, jars } from './openables.js';
import { drum } from './setpieces.js';
import { shuffle, pick } from '../core/utils.js';

const ROOMS = ['foyer', 'living', 'kitchen', 'library', 'kids', 'basement', 'dining', 'guest', 'master', 'bath', 'lounge', 'hers', 'music'];
const PER_ROOM = 3;
const WALLS = {
  n: { ry: 0, name: 'NORTH' },
  s: { ry: Math.PI, name: 'SOUTH' },
  w: { ry: Math.PI / 2, name: 'WEST' },
  e: { ry: -Math.PI / 2, name: 'EAST' },
};
const CABINET_CLUES = ['BEHIND SMALL DOORS', 'IN A LITTLE CABINET', 'WHERE SHE SHUT IT AWAY', 'BEHIND TWO BRASS KNOBS'];
const DRUM_CLUES = ['UNDER A ROUND LID', 'IN A DRUM', 'AT THE BOTTOM OF A BARREL', 'WHERE IT IS ROUND AND DARK'];

/** The rectangle `from`..`to` metres out from a wall, `half` either side of `along`. */
function area(r, side, along, half, from, to) {
  if (side === 'n') return [along - half, along + half, r.z0 + from, r.z0 + to];
  if (side === 's') return [along - half, along + half, r.z1 - to, r.z1 - from];
  if (side === 'w') return [r.x0 + from, r.x0 + to, along - half, along + half];
  return [r.x1 - to, r.x1 - from, along - half, along + half];
}

function free(m, r, [x0, x1, z0, z1]) {
  const hit = (b) => x1 > b.x0 && x0 < b.x1 && z1 > b.z0 && z0 < b.z1;
  if (m.col.boxes.some((b) => b.y1 > r.y0 + 0.15 && b.y0 < r.y0 + 1.5 && hit(b))) return false;
  // no stairs or landings through it
  return !m.col.floors.some((f) => hit(f) && (f.ramp ? Math.min(f.ramp.ya, f.ramp.yb) < r.y0 + 2 && Math.max(f.ramp.ya, f.ramp.yb) > r.y0 + 0.1 : f.y > r.y0 + 0.1 && f.y < r.y0 + 2));
}

function clearOfThings(m, r, x, z) {
  const near = (p, d) => Math.abs((p.y ?? r.y0) - r.y0 - 1) < 2 && Math.hypot(p.x - x, p.z - z) < d;
  if (m.interactables.some((i) => near(i.pos, 1.1))) return false;
  return !m.doors.some((d) => Math.abs(d.baseY - r.y0) < 1 && Math.hypot(d.center.x - x, d.center.z - z) < 1.7);
}

function candidates(m, r) {
  const list = [];
  for (const side of Object.keys(WALLS)) {
    const [a, b] = side === 'n' || side === 's' ? [r.x0, r.x1] : [r.z0, r.z1];
    for (let along = a + 0.9; along <= b - 0.9; along += 0.45) {
      // the thing itself, then room to stand in front of it
      if (!free(m, r, area(r, side, along, 0.52, 0.17, 0.72)) || !free(m, r, area(r, side, along, 0.35, 0.72, 1.5))) continue;
      const [x0, x1, z0, z1] = area(r, side, along, 0, 0.45, 0.45);
      const x = (x0 + x1) / 2;
      const z = (z0 + z1) / 2;
      if (clearOfThings(m, r, x, z)) list.push({ side, x, z });
    }
  }
  return shuffle(list);
}

function cabinet(m, id, room, { side, x, z }) {
  const p = new Prop(m, room, x, z, WALLS[side].ry);
  const d = 0.46;
  shell(p, M.oldWood(), 0.92, 0.84, d);
  p.box(M.wood(), 1, 0.05, d + 0.08, 0, 0.865, 0);
  p.box(M.oldWood(), 0.84, 0.025, d - 0.08, 0, 0.42, -0.02);
  jars(p, 0.04, 0.86);
  jars(p, 0.433, 0.86, -0.06);
  const door = doors(p, d / 2 + 0.01, [-1, 1].map((s) => ({ x0: s < 0 ? -0.44 : 0, x1: s < 0 ? 0 : 0.44, y: 0.42, h: 0.74, hinge: s, mat: M.wood() })));
  p.solid(0.94, d + 0.02, 0.9);
  behindDoors(m, id, door, 'Moth wings and an old button.');
  const [px, , pz] = p.at(0, 0, d / 2 + 0.1);
  m.spot(id, { room, x: px, y: m.rooms[room].y0 + 0.56, z: pz, radius: 0.36, label: 'Open the little cabinet', clue: `${pick(CABINET_CLUES)}, ${WALLS[side].name} WALL` });
}

export function furnishStash(m) {
  for (const room of ROOMS) {
    if (!m.isOpen(room)) continue;
    const r = m.rooms[room];
    const placed = [];
    for (const c of candidates(m, r)) {
      if (placed.length >= PER_ROOM) break;
      if (placed.some((p) => Math.hypot(p.x - c.x, p.z - c.z) < 1.6)) continue;
      const id = `stash_${room}_${Math.round(c.x * 10)}_${Math.round(c.z * 10)}`;
      if (Math.random() < 0.6) cabinet(m, id, room, c);
      else {
        barrel(new Prop(m, room, c.x, c.z));
        drum(m, id, room, c.x, c.z, `${pick(DRUM_CLUES)}, ${WALLS[c.side].name} WALL`);
      }
      placed.push(c);
    }
  }
}
