/** The grand staircase in the foyer and the cellar stairs. */
import { M } from './materials.js';

export function buildStairs(m) {
  grand(m);
  cellar(m);
}

function grand(m) {
  const b = m.rooms.foyer.b;
  const wood = M.wood();
  const old = M.oldWood();
  const [x0, x1, zLow, zHigh, rise] = [4.4, 6.88, 9.5, 2, 4];
  const n = 22;
  const run = (zLow - zHigh) / n;
  for (let i = 0; i < n; i++) {
    const top = ((i + 1) / n) * rise;
    const z = zLow - (i + 0.5) * run;
    b.box(old, x1 - x0, 0.07, run + 0.06, (x0 + x1) / 2, top - 0.05, z); // tread
    b.box(wood, x1 - x0, rise / n, 0.04, (x0 + x1) / 2, top - rise / n / 2 - 0.05, z + run / 2); // riser
    b.box(M.rug(), 1.2, 0.012, run, (x0 + x1) / 2, top - 0.01, z);
    // balusters + handrail
    b.cyl(wood, 0.028, 0.028, 0.95, x0 + 0.06, top + 0.45, z, { seg: 6 });
  }
  const slope = Math.atan2(rise, zLow - zHigh);
  const len = Math.hypot(rise, zLow - zHigh);
  const mid = (zLow + zHigh) / 2;
  b.box(wood, 0.1, 0.09, len, x0 + 0.06, rise / 2 + 0.98, mid, 0, slope);
  b.box(wood, 0.12, 0.34, len, x0 + 0.04, rise / 2 - 0.12, mid, 0, slope); // stringer
  b.box(wood, 0.2, 1.3, 0.2, x0 + 0.06, 0.65, zLow + 0.02); // newel
  b.sphere(M.brass(), 0.11, x0 + 0.06, 1.38, zLow + 0.02);
  m.col.addRamp(x0, x1, zLow, 0, zHigh, rise);
  // side rail: follows the slope so you can walk underneath the high end
  const segs = 15;
  for (let i = 0; i < segs; i++) {
    const za = zHigh + (i / segs) * (zLow - zHigh);
    const zb = zHigh + ((i + 1) / segs) * (zLow - zHigh);
    const y = rise * (1 - ((za + zb) / 2 - zHigh) / (zLow - zHigh));
    m.col.addBox(x0, x0 + 0.12, za, zb, y - 0.4, y + 1.05, false);
  }

  // the balcony across the north side of the foyer
  b.box(old, 14, 0.2, 2, 0, 3.9, 1);
  b.box(wood, 14, 0.34, 0.12, 0, 3.86, 2.02);
  m.col.addFloor(-7, 7, 0, 2, 4);
  const railEnd = x0 + 0.06;
  b.box(wood, railEnd + 7, 0.09, 0.1, (railEnd - 7) / 2, 5.0, 2);
  for (let x = -6.8; x < railEnd; x += 0.32) b.cyl(wood, 0.028, 0.028, 0.95, x, 4.5, 2, { seg: 6 });
  b.box(wood, 0.18, 1.2, 0.18, railEnd, 4.6, 2);
  m.col.addBox(-7, railEnd, 1.94, 2.06, 4, 5.1, false);
  // columns holding the balcony up
  for (const x of [-6.7, -2.2, 2.2]) {
    b.cyl(wood, 0.11, 0.13, 3.8, x, 1.9, 1.9, { seg: 10 });
    b.box(wood, 0.34, 0.14, 0.34, x, 0.07, 1.9);
    b.box(wood, 0.34, 0.14, 0.34, x, 3.73, 1.9);
    m.col.addBox(x - 0.13, x + 0.13, 1.77, 2.03, 0, 3.8, false);
  }
}

function cellar(m) {
  const b = m.rooms.stairwell.b;
  const stone = M.stone();
  const old = M.oldWood();
  b.box(old, 3, 0.2, 1.8, 3.5, -0.1, -11.7);
  m.col.addFloor(2, 5, -12.6, -10.8, 0);
  const n = 20;
  const run = (20 - 12.6) / n;
  for (let i = 0; i < n; i++) {
    const top = -((i + 1) / n) * 4;
    const z = -12.6 - (i + 0.5) * run;
    b.box(stone, 3, top + 4 + 0.02, run, 3.5, (top - 4) / 2, z);
    b.box(old, 3, 0.05, run + 0.04, 3.5, top + 0.01, z);
  }
  m.col.addRamp(2, 5, -12.6, 0, -20, -4);
  b.box(stone, 3, 0.1, 2, 3.5, -4.05, -21);
  m.col.addFloor(2, 5, -22, -20, -4);
  // rope rail
  b.box(M.metal(), 0.05, 0.05, Math.hypot(7.4, 4), 2.22, -2 + 0.95, -16.3, 0, -Math.atan2(4, 7.4));
  // a ledge so nobody walks off the top landing sideways into the void
  m.col.addBox(2, 5, -10.85, -10.7, -4, 3.8, false);
}
