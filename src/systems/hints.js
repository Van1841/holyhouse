/**
 * So nobody stays lost: a golden arrow towards the Ouija board, then (when
 * asked for, or after a long while) towards a key, and a glint on the spot.
 */
import * as THREE from 'three';
import { shuffle } from '../core/utils.js';
import { decals } from '../world/textures.js';

/** A soft golden light of its own, so it can pulse. */
function glow(size) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: decals.glow(), color: 0xffc040, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  s.scale.setScalar(size);
  return s;
}

const AUTO = { basic: 20, medium: 70, advanced: 140 };

const TIPS = [
  'A glowing red book on a shelf talks. Read it.',
  'Salt (Q) sends her running when she is close.',
  'Holy water (R) puts her down for a whole minute.',
  'Feed a fire and she will not enter that room for a while.',
  'Turn the kitchen tap on: she goes to the noise.',
  'The gramophone upstairs calls her to it.',
  'Drums have lids. Open them.',
  'Silver bullets are lying around. Look for a gold glint.',
  'Cupboards hide you, if she did not watch you climb in.',
  'Shut a door behind you. It holds her for a breath.',
  'Do not hold your breath too long. Let go when the screen turns red.',
  'Torch off and breath held: she walks right past.',
  'Press H again and again: each hint tells more.',
  'Running is loud. She hears it.',
  'Your journal (J) keeps every clue.',
  'Blue vials, white pouches and bundles of sticks are all worth taking.',
  'A dying fire needs wood.',
  'When she is down you have time. Search fast.',
];

export class Hints {
  constructor(game) {
    this.game = game;
    this.since = 0; // seconds without finding anything
    this.found = 0;
    this.show = 0; // seconds left of a requested hint
    this.clock = 0;
    this.label = '';
    this.point = new THREE.Vector3();
    this.glints = game.keyRing.hidden.map((k) => {
      const s = glow(0.22);
      s.position.copy(game.world.spots[k.spot.id].pos).y += 0.12;
      s.visible = false;
      game.scene.add(s);
      return { sprite: s, key: k };
    });
    const board = game.world.anchors.ouija.pos;
    this.beacon = glow(0.9);
    this.beacon.position.set(board.x, board.y + 0.55, board.z);
    game.scene.add(this.beacon);
  }

  /** Each press tells a little more: the riddle, then the room, then the very place. */
  ask() {
    const g = this.game;
    this.show = 20;
    this.clock = 0;
    g.audio.play('click', { volume: 0.6, rate: 1.6 });
    g.hud.message(this.words(), 'phew');
  }

  words() {
    const g = this.game;
    if (g.world.current === 'loop') {
      if (g.loop.solved) return 'Take the key from the stone stand, then walk to the door of light.';
      return g.loop.anomaly ? 'Hint: something IS wrong in this pass. Turn back.' : 'Hint: nothing is wrong in this pass. Walk on.';
    }
    if (g.escape) return 'Hold Shift (or push the stick fully) and run straight down the path to the gate.';
    if (g.tour) return 'No danger here. Read her book in the library. Try the fires, the tap, the ice box, cupboards, drums and gramophone.';
    if (!g.keyRing.asked.size && !g.keys) return 'The board is in the living room: first door on the left of the main hallway.';
    if (g.level.needPower && g.power.isOut) return 'Cellar door is near the end of the hallway, on the right. The switch is down there.';
    const left = g.keyRing.hidden.filter((k) => !k.found);
    if (!left.length) {
      if (g.keyRing.all.some((k) => !k.found)) return 'The last key is in the endless hall: the upstairs door in the foyer.';
      return g.level.needPower && !g.power.restored ? 'Push the main switch up, down in the basement.' : 'You have every key. Open the front door.';
    }
    const k = left[0];
    const room = g.world.rooms[g.world.spots[k.spot.id].room].label;
    this.tier = this.tierFor === k ? Math.min(2, this.tier + 1) : 0;
    this.tierFor = k;
    return [`Riddle: "${k.spot.clue}". Press again for more.`, `That key is in the ${room}. Press again for the exact place.`, this.describe(k.spot)][this.tier];
  }

  tip() {
    const g = this.game;
    this.tips ||= shuffle(TIPS);
    if (!this.tips.length) this.tips = shuffle(TIPS);
    g.hud.message('Tip: ' + this.tips.pop(), 'tip');
  }

  /** Plain words for where an unfound key is. */
  describe(spot) {
    const w = this.game.world;
    if (spot.id === 'loop') return 'The endless hall: through the door upstairs.';
    return `${w.rooms[spot.room].label}: ${w.spots[spot.id].label.toLowerCase()}.`;
  }

  /** Where the arrow should lead right now. */
  goal() {
    const g = this.game;
    const w = g.world;
    if (g.escape) return { pos: g.escape.forest.gate, label: 'The gate' };
    if (g.tour) return null;
    const left = g.keyRing.all.filter((k) => !k.found);
    if (!g.keyRing.asked.size && !g.keys) return { pos: w.anchors.ouija.pos, label: 'Ouija board (living room)' };
    if (g.level.needPower && g.power.isOut) return { pos: w.anchors.lever.group.position, label: 'Main switch (basement)' };
    const hinting = this.show > 0 || this.since > AUTO[g.levelId] || g.levelId === 'basic';
    if (left.length) {
      if (!hinting) return null;
      let best = null;
      for (const k of left) {
        const pos = k.spot.id === 'loop' ? w.anchors.loopDoor : w.spots[k.spot.id].pos;
        const d = pos.distanceTo(g.player.pos);
        if (!best || d < best.d) best = { d, pos, label: k.spot.id === 'loop' ? 'The endless hall' : `Key: ${w.rooms[w.spots[k.spot.id].room].label}` };
      }
      return best;
    }
    if (g.level.needPower && !g.power.restored) return { pos: w.anchors.lever.group.position, label: 'Main switch (basement)' };
    return { pos: w.anchors.frontDoor, label: 'Front door' };
  }

  update(dt) {
    const g = this.game;
    if (g.keys !== this.found) {
      this.found = g.keys;
      this.since = this.show = 0;
    }
    this.since += dt;
    this.show -= dt;
    this.tipIn = (this.tipIn ?? 25) - dt;
    if (this.tipIn <= 0) {
      this.tipIn = 45;
      if (!g.tour && !g.escape && g.ghost.state !== 'chase' && g.world.current !== 'loop') this.tip();
    }
    this.beacon.visible = !g.tour && !g.keyRing.asked.size && g.world.visible.has('living') && !g.ouija.session;
    this.beacon.material.opacity = 0.35 + Math.sin(g.time * 3) * 0.15;
    const reach = g.levelId === 'basic' ? 8 : g.levelId === 'medium' ? 5 : 3;
    for (const { sprite, key } of this.glints) {
      sprite.visible = !key.found && sprite.position.distanceTo(g.player.pos) < (this.show > 0 ? 12 : reach) && g.world.visible.has(key.spot.room || g.world.spots[key.spot.id].room);
      sprite.material.opacity = 0.3 + Math.max(0, Math.sin(g.time * 4 + sprite.position.x)) * 0.6;
    }

    this.clock -= dt;
    const goal = g.world.current === 'loop' ? null : this.goal();
    if (!goal) return g.hud.arrow(null);
    if (this.clock <= 0 || this.label !== goal.label) {
      // follow the doorways, not a straight line through the walls
      this.clock = 0.4;
      this.label = goal.label;
      const p = g.player.pos;
      const chest = (v) => ({ x: v.x, y: v.y + 1.2, z: v.z });
      const flat = Math.abs(goal.pos.y - p.y) < 2 && g.world.col.lineOfSight(chest(p), goal.pos, true);
      const path = flat ? [goal.pos] : g.nav.path(p, goal.pos, g.world.col);
      let next = path.findIndex((n) => Math.hypot(n.x - p.x, n.z - p.z) > 1.6);
      if (next < 0) next = path.length - 1;
      this.point.copy(path[next]);
    }
    const p = g.player.pos;
    const bearing = Math.atan2(this.point.x - p.x, -(this.point.z - p.z));
    g.hud.arrow(bearing + g.player.yaw, `${goal.label} · ${Math.round(goal.pos.distanceTo(p))} m`);
  }
}
