/** The rich wing: dining hall, guest suite, master bedroom and its marble bathroom. */
import { M } from './materials.js';
import { decals } from './textures.js';
import { candle, skullField, Drips } from './decor.js';
import { feast } from './feast.js';
import { behindDoors } from './openables.js';
import { Prop, table, chair, sofa, fireplace, fourPoster, wardrobe, vanity, bathtub, toilet, basin, candelabra, boards } from './furniture.js';
import { rats, rottenFood, spider } from './critters.js';
import { painting, chandelier, lamp } from './rooms.js';

export function furnishSuites(m) {
  dining(m);
  guest(m);
  master(m);
  bath(m);
}

function dining(m) {
  const r = m.rooms.dining;
  const b = r.b;
  const g = r.group;
  chandelier(m, 'dining', 11, 6, { drop: 1.4, size: 1.05, intensity: 22, distance: 13 });
  chandelier(m, 'dining', 15.5, 6, { drop: 1.4, size: 1.05, intensity: 22, distance: 13 });
  b.plane(M.rug(), 5, 10, 13.25, 0.012, 6, -Math.PI / 2, Math.PI / 2);
  // the long table, still laid for a feast
  const t = new Prop(m, 'dining', 13.25, 6);
  table(t, 6.6, 1.5, 0.8);
  t.box(M.fabricDark(), 6.2, 0.012, 1.1, 0, 0.806, 0);
  for (let i = 0; i < 6; i++) {
    const x = 10.6 + i * 1.06;
    chair(new Prop(m, 'dining', x, 4.8, 0), i === 4);
    chair(new Prop(m, 'dining', x, 7.2, Math.PI), i === 1);
    b.cyl(M.stone(), 0.15, 0.11, 0.022, x, 0.825, 5.55, { seg: 18 });
    b.cyl(M.stone(), 0.15, 0.11, 0.022, x, 0.825, 6.45, { seg: 18 });
    b.cyl(M.brass(), 0.035, 0.012, 0.14, x + 0.24, 0.885, 5.65, { seg: 8 });
    b.cyl(M.brass(), 0.035, 0.012, 0.14, x - 0.24, 0.885, 6.35, { seg: 8 });
  }
  candelabra(m, 'dining', 11.25, 0.81, 6, 0.9);
  candelabra(m, 'dining', 15.6, 0.81, 6, 0.9);
  feast(g, 13.25, 0.815, 6);
  rats(m, 'dining', 9.2, 0, 2.2, 3, 0.3);
  rottenFood(m, 'dining', 9.2, 0, 2.2, { flies: false });

  fireplace(new Prop(m, 'dining', 18.88, 6, -Math.PI / 2));
  m.lights.add({ x: 18.1, y: 0.5, z: 6, color: 0xff4812, intensity: 4, distance: 6, kind: 'candle', room: 'dining' });
  painting(m, 'dining', 'e', 6, 3.2, 1, 1.3);
  painting(m, 'dining', 'w', 3.4, 2.4, 2, 1);
  painting(m, 'dining', 'w', 7.4, 2.4, 3, 1);
  lamp(m, 'dining', 'w', 1.4, 2.4);

  for (const x of [13.4, 17]) m.window('dining', 'n', x, 2.4, 1.8, 2.8);
  for (const x of [10, 13.5, 17]) m.window('dining', 's', x, 2.4, 1.8, 2.8);

  const side = new Prop(m, 'dining', 15.2, 0.45, 0);
  side.box(M.wood(), 2, 0.95, 0.55, 0, 0.5, 0).box(M.stone(), 2.1, 0.06, 0.62, 0, 1.0, 0);
  for (const x of [-0.65, 0, 0.65]) side.box(M.oldWood(), 0.55, 0.66, 0.03, x, 0.48, 0.29).sphere(M.brass(), 0.025, x + 0.18, 0.55, 0.32);
  side.solid(2.1, 0.62, 1.05);
  m.spot('sideboard', { room: 'dining', x: 15.2, y: 0.65, z: 0.8, radius: 0.45, label: 'Search the sideboard', clue: 'AFTER THE FEAST' });

  m.wallDecal('dining', 'n', 10.2, 2.6, decals.words('EAT'), 1.7, 0.45, -0.07);
  m.wallDecal('dining', 'n', 11.6, 1.5, decals.smear(), 1.8, 0.9, 0.15);
  spider(m, 'dining', 8.2, 1.2, 1.6);
  spider(m, 'dining', 17.8, 10.8, 2);
  m.pickup('battery', 'dining', 14.4, 1.04, 0.5);
  m.pickup('wax', 'dining', 12.4, 0.82, 6);
}

function guest(m) {
  const r = m.rooms.guest;
  const b = r.b;
  const g = r.group;
  chandelier(m, 'guest', -13, 6, { drop: 1, size: 0.85, intensity: 18, distance: 12 });
  fourPoster(new Prop(m, 'guest', -17.5, 6, Math.PI / 2), 2.1, 2.5);
  b.plane(M.rug(), 3.4, 5.4, -13, 0.012, 6, -Math.PI / 2, Math.PI / 2);
  behindDoors(m, 'wardrobe', wardrobe(new Prop(m, 'guest', -15, 11.55, Math.PI), 1.9), 'Her dresses. They are still warm.');
  m.spot('wardrobe', { room: 'guest', x: -15, y: 1.2, z: 11.1, radius: 0.55, label: 'Open the wardrobe', clue: 'AMONG HER DRESSES' });
  vanity(new Prop(m, 'guest', -13.5, 0.45, 0));
  chair(new Prop(m, 'guest', -13.5, 1.3, Math.PI));
  // a copper bath, never emptied
  bathtub(new Prop(m, 'guest', -9, 10, -0.5), M.brass());
  rats(m, 'guest', -8.2, 0, 1.6, 2, 0.22);
  rottenFood(m, 'guest', -8.2, 0, 1.6);
  sofa(new Prop(m, 'guest', -10.5, 3, -Math.PI / 2 - 0.4), 1.8, M.fabricDark());
  painting(m, 'guest', 'w', 6, 3.1, 0, 1.1);
  painting(m, 'guest', 'n', -10.5, 2.3, 2, 0.9);
  lamp(m, 'guest', 'e', 8.4, 2.3);
  lamp(m, 'guest', 'n', -15.8, 2.3);
  for (const z of [2.4, 9.6]) m.window('guest', 'w', z, 2.1, 1.6, 2.5);
  m.window('guest', 's', -11.5, 2.1, 1.8, 2.5);
  candle(b, g, m.lights, { x: -13.9, y: 0.78, z: 0.5, room: 'guest' });
  skullField(g, [[-13.1, 0.78, 0.5, 0.3, 0.9], [-18.6, 0, 0.5, 0.9, 1]]);
  m.wallDecal('guest', 'n', -17, 2.4, decals.words('SLEEP FOREVER'), 2.8, 0.7, 0.05);
  m.wallDecal('guest', 'n', -12.4, 1.7, decals.hand(), 0.36, 0.36, 0.4);
  m.floorDecal('guest', -9.4, 9.2, decals.puddle(), 1.2, 1.2);
  boards(new Prop(m, 'guest', -9, 5.6));
  spider(m, 'guest', -18.2, 11.2, 1.8);
  m.pickup('battery', 'guest', -13.2, 0.8, 0.6);
  m.pickup('wax', 'guest', -18.4, 0, 11.2);
}

function master(m) {
  const r = m.rooms.master;
  const b = r.b;
  const g = r.group;
  const Y = r.y0;
  chandelier(m, 'master', 4, -6, { drop: 1, size: 1, intensity: 24, distance: 14 });
  b.plane(M.rug(), 5.6, 7.4, 6.5, Y + 0.012, -6, -Math.PI / 2, Math.PI / 2);
  fourPoster(new Prop(m, 'master', 10.4, -6, -Math.PI / 2), 2.6, 2.8);
  m.spot('mattress', { room: 'master', x: 9, y: Y + 0.45, z: -4.9, radius: 0.5, label: 'Feel under the mattress', clue: 'WHERE MOTHER SLEPT' });
  for (const z of [-8.1, -3.9]) {
    const n = new Prop(m, 'master', 11.45, z, -Math.PI / 2);
    table(n, 0.6, 0.5, 0.66);
    candle(b, g, m.lights, { x: 11.45, y: Y + 0.66, z, room: 'master', light: z < -6, intensity: 2.2 });
  }
  {
    const p = new Prop(m, 'master', 1, -11.55, 0);
    behindDoors(m, 'master1', wardrobe(p, 2), 'His suits, all slashed.');
    m.spot('master1', { room: 'master', x: 1, y: 1.0, z: -11.1, radius: 0.4, label: 'Open the wardrobe', clue: 'WITH THE MASTER\'S SUITS' });
  }
  {
    const p = new Prop(m, 'master', 9.3, -11.55, 0);
    behindDoors(m, 'master9.3', wardrobe(p, 2), 'His suits, all slashed.');
    m.spot('master9.3', { room: 'master', x: 9.3, y: 1.0, z: -11.1, radius: 0.4, label: 'Open the wardrobe', clue: 'WITH THE MASTER\'S SUITS' });
  }
  vanity(new Prop(m, 'master', 7, -0.45, Math.PI));
  chair(new Prop(m, 'master', 7, -1.3, 0), true);
  fireplace(new Prop(m, 'master', -1.88, -7, Math.PI / 2));
  m.lights.add({ x: -1, y: Y + 0.5, z: -7, color: 0xff4812, intensity: 3.5, distance: 5.5, kind: 'candle', room: 'master' });
  sofa(new Prop(m, 'master', 1.1, -7, -Math.PI / 2), 2.1);
  painting(m, 'master', 'w', -7, 3.05, 1, 1);
  painting(m, 'master', 'e', -6, 3, 0, 1.2);
  painting(m, 'master', 'w', -2.4, 2.2, 3, 0.8);
  lamp(m, 'master', 's', 3.4, 2.4);
  lamp(m, 'master', 'n', 3, 2.4);
  m.window('master', 'e', -10, 2.05, 1.8, 2.6);
  m.window('master', 's', 9.8, 2.05, 1.9, 2.6);
  m.wallDecal('master', 'e', -6, 1.9, decals.splat(0), 2, 2);
  m.wallDecal('master', 's', 4.9, 1.9, decals.words('HE LIED'), 1.9, 0.5, -0.06);
  skullField(g, [[11.45, Y + 0.67, -3.75, -1.6, 0.95], [-1.5, Y, -11.5, 0.8, 1]]);
  spider(m, 'master', -1.2, -11.2, 1.5);
  spider(m, 'master', 11.2, -1, 1.2);
  m.pickup('battery', 'master', 11.4, Y + 0.67, -8.3);
  m.pickup('wax', 'master', 6.3, Y + 0.8, -0.45);
}

function bath(m) {
  const r = m.rooms.bath;
  const b = r.b;
  const g = r.group;
  const Y = r.y0;
  chandelier(m, 'bath', 5, -17, { drop: 0.7, size: 0.65, intensity: 14, distance: 11 });
  // the great marble bath on its step, full to the brim
  b.box(M.marble(), 3.2, 0.14, 2, 7.3, Y + 0.07, -18.4);
  bathtub(new Prop(m, 'bath', 7.3, -18.4, 0, 0.14), M.porcelain(), 1.3);
  m.spot('bathtub', { room: 'bath', x: 7.3, y: Y + 0.8, z: -17.85, radius: 0.55, label: 'Reach into the red water', clue: 'IN THE RED BATH' });
  bathtub(new Prop(m, 'bath', 1.3, -20.6, Math.PI / 2), M.porcelain());
  // basins and tall mirrors
  for (const z of [-14.2, -16.4]) basin(new Prop(m, 'bath', 0.45, z, Math.PI / 2));
  toilet(new Prop(m, 'bath', 9.4, -13.2, -Math.PI / 2));
  for (const x of [3.8, 6.2]) {
    b.cyl(M.marble(), 0.18, 0.2, 3.5, x, Y + 1.75, -21.4, { seg: 14 });
    m.solid(x - 0.2, x + 0.2, -21.6, -21.2, Y, Y + 3.5);
  }
  m.window('bath', 'n', 5, 2, 1.8, 2.2);
  m.window('bath', 'e', -15.6, 2, 1.4, 2);
  lamp(m, 'bath', 'w', -12.9, 2.2);
  lamp(m, 'bath', 'e', -20.6, 2.2);
  candle(b, g, m.lights, { x: 5.85, y: Y + 0.14, z: -17.55, room: 'bath' });
  candle(b, g, m.lights, { x: 8.75, y: Y + 0.14, z: -17.55, room: 'bath', light: false, height: 0.14 });
  m.wallDecal('bath', 'w', -18.6, 1.9, decals.words('WASH IT OFF'), 2.4, 0.6, 0.06);
  m.wallDecal('bath', 'w', -14.2, 1.1, decals.hand(), 0.3, 0.3, -0.3);
  m.wallDecal('bath', 'e', -19, 1.6, decals.smear(), 1.9, 0.95, -0.2);
  m.floorDecal('bath', 6.4, -16.8, decals.puddle(), 1.7, 1.7);
  const drips = new Drips(g, m.audio, [{ x: 7.6, z: -18.4, top: Y + r.h, floor: Y + 0.75 }, { x: 2.6, z: -15, top: Y + r.h, floor: Y }]);
  drips.room = 'bath';
  m.drips.push(drips);
  spider(m, 'bath', 9.2, -21.2, 1.4);
  m.pickup('wax', 'bath', 9.4, Y, -20.4);
}
