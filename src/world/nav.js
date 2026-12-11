/** Waypoint graph between rooms + A*. */
import * as THREE from 'three';

const NODES = {
  foyerS: [0, 0, 9], foyerC: [0, 0, 5], foyerN: [0, 0, 1.2], foyerW: [-4.5, 0, 5], foyerE: [3, 0, 9],
  stairLo: [5.6, 0, 10.2], stairHi: [5.6, 4, 1.2], balconyM: [0, 4, 1], kidsOut: [-4.5, 4, 1], kidsIn: [-4.5, 4, -1.4], kidsC: [-6.8, 4, -5], kidsF: [-9, 4, -7],
  hallS: [0, 0, -1.8], hallA: [0, 0, -5], hallM: [0, 0, -8.5], hallB: [0, 0, -11.7], hallC: [0, 0, -16], hallN: [0, 0, -20],
  livIn: [-3.2, 0, -5], livC: [-6, 0, -4], livW: [-8, 0, -2.2], livN: [-5.8, 0, -7.6],
  kitIn: [3.2, 0, -5], kitC: [4.4, 0, -6.4], kitE: [8.9, 0, -3], kitS: [5, 0, -2.4],
  libIn: [-3.2, 0, -16], libC: [-5.5, 0, -16.4], libS: [-7.2, 0, -12.8], libW: [-10.4, 0, -16.5], libN: [-6, 0, -19.8],
  cellTop: [3.4, 0, -11.7], cellLo: [3.5, -4, -20.9],
  dinFoy: [6.3, 0, 10.9], dinIn: [8.2, 0, 10.9], dinS: [13, 0, 9.4], dinE: [17.6, 0, 8.8], dinNE: [17.6, 0, 3], dinN: [13, 0, 2.8], dinNW: [8.4, 0, 3.4], dinW: [8.4, 0, 6.4],
  gueFoy: [-6.2, 0, 5], gueIn: [-8, 0, 5], gueC: [-12.5, 0, 6], gueN: [-11.5, 0, 2.4], gueS: [-12, 0, 9.4], gueW: [-15.2, 0, 3.6],
  masFoy: [1, 4, 1], masIn: [1, 4, -1.4], masC: [3.6, 4, -4], masE: [7.4, 4, -3.2], masN: [4, 4, -8.6], masW: [3, 4, -10], masD: [5, 4, -10.9],
  bathIn: [5, 4, -13.2], bathC: [4, 4, -16.4], bathN: [4, 4, -19.8],
  kidD: [-3.3, 4, -8.8], louIn: [-3.3, 4, -11.2], louC: [-4.6, 4, -14.6], louW: [-9.8, 4, -16], herIn: [-13.6, 4, -16], herC: [-17, 4, -13],
  masDoor: [10.8, 4, -1.6], musIn: [13.4, 4, -1.6], musC: [16.5, 4, -5],
  basIn: [6.4, -4, -20.9], basC: [10, -4, -19.5], basS: [10, -4, -14.6], basN: [10, -4, -24.4], basE: [13.2, -4, -19.5],
};

const EDGES = `foyerS-foyerC foyerC-foyerN foyerC-foyerW foyerS-foyerE foyerE-stairLo foyerS-foyerW foyerC-foyerE
stairLo-stairHi stairHi-balconyM balconyM-kidsOut kidsOut-kidsIn kidsIn-kidsC kidsC-kidsF
foyerN-hallS hallS-hallA hallA-hallM hallM-hallB hallB-hallC hallC-hallN
hallA-livIn livIn-livC livC-livW livC-livN
hallA-kitIn kitIn-kitC kitIn-kitS kitS-kitE
hallC-libIn libIn-libC libC-libN libC-libS libS-libW libC-libW
hallB-cellTop cellTop-cellLo cellLo-basIn basIn-basC basC-basS basC-basN basC-basE
foyerE-dinFoy stairLo-dinFoy dinFoy-dinIn dinIn-dinS dinS-dinE dinE-dinNE dinNE-dinN dinN-dinNW dinNW-dinW dinW-dinIn
foyerW-gueFoy gueFoy-gueIn gueIn-gueC gueC-gueN gueC-gueS gueC-gueW gueN-gueW
balconyM-masFoy masFoy-masIn masIn-masC masC-masE masC-masN masN-masW masN-masD masW-masD masD-bathIn bathIn-bathC bathC-bathN
kidsC-kidD kidD-louIn louIn-louC louC-louW louW-herIn herIn-herC masE-masDoor masDoor-musIn musIn-musC`;

export class Nav {
  /** `open(point)` leaves out the parts of the house that are boarded up. */
  constructor(open = () => true) {
    this.nodes = Object.entries(NODES)
      .map(([id, p]) => ({ id, p: new THREE.Vector3(...p), links: [] }))
      .filter((n) => open(n.p));
    const by = Object.fromEntries(this.nodes.map((n) => [n.id, n]));
    for (const e of EDGES.split(/\s+/)) {
      const [a, b] = e.split('-');
      if (!by[a] || !by[b]) continue;
      by[a].links.push(by[b]);
      by[b].links.push(by[a]);
    }
  }

  nearest(p, collision) {
    let best = null;
    let bestScore = Infinity;
    for (const n of this.nodes) {
      const dy = Math.abs(n.p.y - p.y);
      let score = n.p.distanceTo(p) + dy * 4;
      if (score >= bestScore) continue;
      if (collision && dy < 1 && !collision.lineOfSight({ x: p.x, y: p.y + 1, z: p.z }, { x: n.p.x, y: n.p.y + 1, z: n.p.z }, true)) score += 12;
      if (score < bestScore) {
        bestScore = score;
        best = n;
      }
    }
    return best;
  }

  /** Points to walk through to get from `from` to `to` (inclusive of `to`). */
  path(from, to, collision) {
    const a = this.nearest(from, collision);
    const b = this.nearest(to, collision);
    const open = [a];
    const came = new Map();
    const g = new Map([[a, 0]]);
    while (open.length) {
      open.sort((x, y) => g.get(x) + x.p.distanceTo(b.p) - (g.get(y) + y.p.distanceTo(b.p)));
      const cur = open.shift();
      if (cur === b) break;
      for (const next of cur.links) {
        const cost = g.get(cur) + cur.p.distanceTo(next.p);
        if (cost < (g.get(next) ?? Infinity)) {
          g.set(next, cost);
          came.set(next, cur);
          open.push(next);
        }
      }
    }
    const out = [];
    for (let n = b; n; n = came.get(n)) out.unshift(n.p.clone());
    out.push(to.clone());
    return out;
  }

  /** A random node at least `min` metres away (floors count as extra distance). */
  farFrom(p, min) {
    const far = this.nodes.filter((n) => n.p.distanceTo(p) + Math.abs(n.p.y - p.y) * 2 > min);
    const list = far.length ? far : this.nodes;
    return list[(Math.random() * list.length) | 0].p.clone();
  }
}
