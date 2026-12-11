/**
 * "The Watcher". It wanders, and the moment you two see each other it screams
 * and runs straight at you. Get away: run, put doors between you, or kill your
 * lights and hold your breath.
 *
 * PATROL -> (heard something) INVESTIGATE
 *        -> (seen) NOTICE -> CHASE
 */
import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { Billboard, CRAWL } from './billboard.js';
import { sprites } from '../core/assets.js';
import { decals } from '../world/textures.js';
import { rand, pick, chance } from '../core/utils.js';
import { settings, saveSettings } from '../core/settings.js';

const C = CONFIG.ghost;
const head = new THREE.Vector3();
const dir = new THREE.Vector3();

/** The shapes it wears. Mostly the lady of the house; sometimes the older ones. */
const FORMS = {
  red: { sprite: 'red', height: 2.15, crawl: 0, speed: 1, weight: 2.2 },
  stand: { sprite: 'stand', height: 2.05, crawl: 0, speed: 1, weight: 2.4 },
  stalk: { sprite: 'stalk', height: 2.0, crawl: 0, speed: 1, weight: 2 },
  lunge: { sprite: 'lunge', height: 1.9, crawl: 0, speed: 1.04, weight: 1.6 },
  jeans: { sprite: 'jeans', height: 2.1, crawl: 0, speed: 1, weight: 2.2 },
  creep: { sprite: 'creep', height: 1.4, crawl: 1, speed: 1.08, weight: 1.6 },
  crawl: { sprite: 'crawl', height: 1.3, crawl: 1, speed: 1.08, weight: 1.6 },
};
/** She, folded over backwards on hands and feet. */
const BEND = { height: 1.12, speed: 1.12 };

export class Ghost {
  constructor(game) {
    this.game = game;
    this.form = FORMS.red;
    this.board = new Billboard(sprites.bodies[this.form.sprite], this.form.height, { glow: 0.2 });
    this.group = new THREE.Group();
    this.group.add(this.board.mesh);
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.8), new THREE.MeshBasicMaterial({ map: decals.glow(), color: 0x000000, transparent: true, opacity: 0.75, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.02;
    this.group.add(shadow);
    // black smoke that trails off it
    this.smoke = [];
    const smokeMat = new THREE.SpriteMaterial({ map: decals.glow(), color: 0x05070a, transparent: true, opacity: 0.55, depthWrite: false });
    for (let i = 0; i < 14; i++) {
      const s = new THREE.Sprite(smokeMat);
      this.smoke.push({ s, t: i / 14, x: rand(-0.4, 0.4), z: rand(-0.3, 0.3) });
      this.group.add(s);
    }
    game.scene.add(this.group);
    this.pos = this.group.position;
    this.state = 'dormant';
    this.group.visible = false;
    this.path = [];
    this.watched = false;
    this.repath = 0;
    this.lostFor = 0;
    this.chaseFor = 0;
    this.noticeFor = 0;
    this.grace = 0; // seconds during which it will not charge
    this.quiet = 0; // seconds since it last came for you
    this.idle = 0;
    this.distance = Infinity;
    this.lastKnown = new THREE.Vector3();
    this.last = new THREE.Vector3();
    this.t = 0;
  }

  get active() {
    return this.state !== 'dormant';
  }

  get aggression() {
    const g = this.game;
    return 1 + g.keys * C.keyAggression + (g.power.isOut ? C.blackoutAggression : 0) + (g.blind ? C.blindAggression * 0.5 : 0);
  }

  wake() {
    if (this.active || this.dead > 0) return;
    this.dead = 0;
    // never the same one that woke last night
    const first = pick(Object.keys(FORMS).filter((k) => k !== settings.lastGhost && sprites.bodies[FORMS[k].sprite]));
    this.shift(first);
    settings.lastGhost = first;
    saveSettings();
    this.pos.copy(this.game.nav.farFrom(this.game.player.pos, C.firstSpawnMinDistance));
    this.setState('patrol');
    this.group.visible = true;
    this.quiet = 0;
    this.grace = 10; // a moment to understand what just happened
    this.game.audio.play('voice_demon', { volume: 0.8 });
    this.game.hud.message('Something in the house has woken up…', 'blood');
  }

  /** Take another shape. */
  shift(to) {
    const list = Object.values(FORMS).filter((f) => f !== this.form && f !== this.before && sprites.bodies[f.sprite]);
    this.before = this.form;
    let roll = Math.random() * list.reduce((a, f) => a + f.weight, 0);
    this.form = FORMS[to] || list.find((f) => (roll -= f.weight) <= 0) || list[0];
    this.board.setSprite(sprites.bodies[this.form.sprite], this.form.height);
    this.board.crawl = this.form.crawl;
    this.bent = false;
    this.stanceIn = rand(3, 7);
  }

  /** Drop onto hands and feet, or haul herself upright again. */
  bend(on) {
    if (this.bent === on || this.form !== FORMS.red) return;
    this.bent = on;
    this.board.setSprite(on ? CRAWL : sprites.bodies.red, on ? BEND.height : FORMS.red.height);
    const a = this.game.audio;
    a.play('crack', { pos: this.pos, volume: 1.4, ref: 5 });
    a.play('crack', { pos: this.pos, volume: 1, rate: 0.75, delay: 0.14, ref: 5 });
  }

  /** Shot: she folds up and is gone for `seconds`. */
  kill(seconds) {
    const g = this.game;
    if (this.active) {
      g.audio.play('shriek', { pos: this.pos, volume: 1.4, rate: 0.7, ref: 8 });
      this.dying = 1.1;
    }
    this.state = 'dormant';
    this.dead = seconds;
    this.path = [];
  }

  setState(s) {
    if (this.state === s) return;
    this.state = s;
    this.path = [];
    this.repath = 0;
    this.chaseFor = 0;
    this.lostFor = 0;
  }

  /** It has seen you: a beat of stillness, a scream, then it comes. */
  charge() {
    if (this.state === 'chase' || this.state === 'notice' || this.grace > 0) return;
    const g = this.game;
    this.setState('notice');
    this.noticeFor = g.level.noticeTime;
    this.quiet = 0;
    g.omen.warn(this.pos);
    g.audio.play('shriek', { pos: this.pos, volume: 1.2, ref: 6 });
    g.audio.play('sting', { volume: 0.7 });
    g.speak('hunt', { urgent: true });
    g.player.addShake(0.5);
    g.director.tension = Math.min(100, g.director.tension + 30);
    g.score.scares++;
  }

  /** A noise she cannot ignore: she goes to it and forgets you for a while. */
  lure(at, seconds) {
    if (!this.active) return;
    this.setState('patrol');
    this.lured = seconds;
    this.lureAt = at.clone();
    this.pathTo(this.lureAt);
    this.grace = Math.min(seconds, 8);
    this.quiet = 0;
    this.idle = 2;
  }

  /** Vanish, and come back far away in another shape. */
  banish(grace = 7) {
    if (!this.active) return;
    const g = this.game;
    this.shift();
    this.pos.copy(g.nav.farFrom(g.player.pos, 12));
    this.setState('patrol');
    this.idle = 1.5;
    this.grace = grace;
  }

  /** Step out somewhere you can see it, down the hall or across the room. */
  ambush() {
    const g = this.game;
    const p = g.player;
    const spots = g.nav.nodes.filter((n) => {
      const d = n.p.distanceTo(p.pos);
      if (d < 5 || d > 13 || Math.abs(n.p.y - p.pos.y) > 0.6) return false;
      dir.set(n.p.x, n.p.y + 1.4, n.p.z).sub(p.eye).normalize();
      return dir.dot(p.forward) > 0.7 && g.world.col.lineOfSight(p.eye, { x: n.p.x, y: n.p.y + 1.4, z: n.p.z });
    });
    if (!spots.length) return false;
    this.shift();
    this.pos.copy(pick(spots).p);
    this.setState('patrol');
    this.grace = 0;
    g.flashlight.blink(0.35);
    g.timers.after(0.36, () => this.active && this.charge());
    this.quiet = 0;
    return true;
  }

  /** Is the player looking at it, with enough light to make it out? */
  isSeen() {
    const g = this.game;
    const range = this.pos.distanceTo(g.player.pos);
    if (range > 16) return false;
    const halfH = Math.atan(Math.tan(THREE.MathUtils.degToRad(g.camera.fov / 2)) * g.camera.aspect);
    for (const h of [this.board.height * 0.82, this.board.height * 0.45]) {
      head.set(this.pos.x, this.pos.y + h, this.pos.z);
      dir.subVectors(head, g.player.eye).normalize();
      if (dir.angleTo(g.player.forward) > halfH * 0.85) continue;
      if (!g.world.col.lineOfSight(g.player.eye, head)) continue;
      if (g.flashlight.shining || (g.candle.lit && range < 6) || (g.power.on && range < 10) || g.weather.isFlashing || range < 2) return true;
    }
    return false;
  }

  hearNoise(at, radius) {
    if (!this.active || this.state === 'chase' || this.state === 'notice') return;
    if (this.pos.distanceTo(at) < radius) {
      this.setState('investigate');
      this.lastKnown.copy(at);
    }
  }

  update(dt) {
    if (this.dying > 0) return this.collapse(dt);
    if (!this.active) {
      if (this.dead > 0) {
        this.dead -= dt;
        if (this.dead <= 0) {
          this.dead = 0;
          this.wake();
          this.game.hud.message('SHE IS BACK.', 'blood');
        }
      }
      return;
    }
    const g = this.game;
    const p = g.player;
    const level = g.level;
    this.t += dt;
    this.grace -= dt;
    this.last.copy(this.pos);
    this.distance = this.pos.distanceTo(p.pos);
    const sameFloor = Math.abs(this.pos.y - p.pos.y) < 1.7;

    // ---- senses ----
    head.set(this.pos.x, this.pos.y + 1.4, this.pos.z);
    const torch = g.flashlight.shining;
    const hidden = p.holding && !torch && !g.candle.lit;
    this.hidden = hidden;
    const sight = torch ? C.litSightRange : g.candle.lit || g.power.on ? C.sightRange : C.sightRange * 0.45;
    this.lured = Math.max(0, (this.lured || 0) - dt);
    const busy = this.lured > 0 && this.distance > 2.5;
    if (busy) this.quiet = 0;
    const canSee = !busy && !hidden && !g.safe && this.distance < sight && g.world.col.lineOfSight(head, p.eye);
    const canHear = !busy && !hidden && !g.safe && this.distance < p.noise * (sameFloor ? 1 : 0.5);
    this.watched = !g.safe && this.isSeen();

    if ((canSee || (this.watched && !hidden && !busy)) && !g.safe) this.charge();
    else if (canHear && this.state === 'patrol') this.setState('investigate');
    if (canSee || canHear) this.lastKnown.copy(p.pos);

    // it will not leave you alone for long
    if (this.state !== 'chase' && this.state !== 'notice') {
      if (!g.safe) this.quiet += dt;
      // she warns you first: the lights stutter and she says your name
      if (this.quiet > level.encounter - 5 && !this.warned && this.grace <= 0) {
        this.warned = true;
        g.speak('call', { urgent: true });
        g.flashlight.blink(0.2);
        g.audio.play('heartbeat', { volume: 1 });
        g.omen.warn();
      }
      if (this.quiet > level.encounter && this.grace <= 0 && this.ambush()) this.quiet = 0;
      if (this.quiet < 1) this.warned = false;
    }

    // ---- state ----
    this.repath -= dt;
    if (this.state === 'notice') {
      this.noticeFor -= dt;
      this.lastKnown.copy(p.pos);
      if (this.noticeFor <= 0) {
        this.setState('chase');
        g.audio.play('voice_demon', { pos: this.pos, volume: 1.2, ref: 5 });
      }
    } else if (this.state === 'chase') {
      this.chaseFor += dt;
      this.lostFor = canSee || canHear ? 0 : this.lostFor + dt;
      if (hidden && this.lostFor > 1.6) {
        this.setState('patrol');
        this.pathTo(g.nav.farFrom(p.pos, 12)); // it gives up and drifts off
        this.idle = 1;
        this.grace = 6;
        g.hud.message('It lost you. Stay quiet…');
        g.timers.after(2, () => g.speak('lost'));
        g.score.scares++;
      } else if (this.lostFor > 4.5) this.setState('investigate');
      else if (this.chaseFor > level.chaseTime) {
        g.audio.play('voice_whisper', { pos: this.pos, volume: 1, ref: 4 });
        this.banish(9);
      }
    }
    // never change route half way up a staircase
    const climbing = this.path.length && Math.abs(this.path[0].y - this.pos.y) > 0.25;
    if (this.repath <= 0 && !climbing && this.state !== 'notice') {
      this.repath = 0.35;
      const target = this.state === 'chase' && this.lostFor < 1.5 ? p.pos : this.state === 'patrol' ? null : this.lastKnown;
      if (target) this.pathTo(target);
      else if (!this.path.length && this.lured > 0) this.pathTo(this.lureAt);
      else if (!this.path.length) {
        if (this.idle > 0) this.idle -= 0.35;
        else {
          // drifts towards wherever you roughly are
          const dest = chance(0.65) ? g.nav.nearest(p.pos).p : pick(g.nav.nodes).p;
          this.pathTo(dest);
          this.idle = rand(0.3, 1.4);
        }
      }
    }

    // ---- upright or crawling ----
    if (this.form === FORMS.red) {
      this.stanceIn -= dt;
      if (this.state === 'notice') this.stanceIn = Math.min(this.stanceIn, 0.5);
      else if (this.stanceIn <= 0) {
        const hunting = this.state === 'chase';
        this.bend(!this.bent);
        this.stanceIn = this.bent ? (hunting ? rand(3.5, 6) : rand(4, 7)) : hunting ? rand(1.4, 2.6) : rand(6, 11);
      }
    }

    // ---- movement ----
    let speed = 0;
    if (this.state === 'chase') {
      speed = level.chaseSpeed * (this.bent ? BEND.speed : this.form.speed) * Math.min(1.25, this.aggression) * (this.watched && torch ? 0.88 : 1);
      speed *= 0.92 + 0.16 * Math.abs(Math.sin(this.t * 5.3)); // it lurches
    } else if (this.state === 'investigate') speed = C.investigateSpeed * (this.bent ? 1.2 : 1);
    else if (this.state === 'patrol') speed = C.patrolSpeed * (this.bent ? 1.25 : 1);
    this.advance(speed * dt);
    if (this.state === 'investigate' && !this.path.length) {
      this.setState('patrol');
      this.idle = 1.5;
    }
    const moved = dt > 0 ? this.last.distanceTo(this.pos) / dt : 0;

    // her anklets give her away
    this.chan = (this.chan || 0) - dt;
    if (this.form.sprite === 'red' && moved > 0.2 && this.chan <= 0 && this.distance < 16) {
      this.chan = this.state === 'chase' ? 0.75 : 1.3;
      g.audio.play('payal', { pos: this.pos, volume: 1.4, rate: this.state === 'chase' ? 1.2 : 1, ref: 4 });
    }

    // footsteps and growls while it comes
    this.stepClock = (this.stepClock || 0) + moved * dt;
    if (this.stepClock > 0.75) {
      this.stepClock = 0;
      if (this.distance < 12) g.audio.play(this.form.crawl || this.bent ? 'scrape' : 'step_wood', { pos: this.pos, volume: this.state === 'chase' ? 1.3 : 0.7, rate: rand(0.55, 0.8) });
      if (this.state === 'chase' && chance(0.3)) g.audio.play('growl', { pos: this.pos, volume: 1, rate: rand(0.9, 1.3), ref: 4 });
    }

    // ---- presentation ----
    this.board.animate(dt, moved);
    const rear = this.state === 'notice' ? 1.08 : 1;
    this.board.size(rear);
    this.board.reach = this.state === 'notice' || (this.state === 'chase' && this.distance < 7) ? 1 : 0;
    this.board.mesh.position.y = this.board.bob;
    this.board.mesh.position.x = this.state === 'notice' ? rand(-0.03, 0.03) : 0;
    this.board.setOpacity(1);
    this.board.face(g.camera, this.state === 'notice');
    this.board.mesh.rotation.z = this.board.roll;
    for (const k of this.smoke) {
      k.t = (k.t + dt * 0.55) % 1;
      k.s.position.set(k.x * (1 + k.t), 0.1 + k.t * this.board.height * 0.9, k.z - 0.15);
      k.s.scale.setScalar(0.3 + k.t * 0.8);
    }
    this.group.visible = !g.safe;

    if (!g.safe && !hidden && sameFloor && this.distance < C.catchDistance && g.world.col.lineOfSight(head, p.eye)) g.caught();
  }

  /** The death of it: shaking, sinking into the floor, gone. */
  collapse(dt) {
    this.dying -= dt;
    const k = Math.max(0, this.dying / 1.1);
    this.board.animate(dt, 3);
    this.board.size(1);
    this.board.mesh.position.set(rand(-0.08, 0.08), (k - 1) * 1.4, 0);
    this.board.mesh.rotation.z = (1 - k) * 0.8;
    this.board.setOpacity(k);
    this.board.face(this.game.camera);
    if (this.dying <= 0) {
      this.group.visible = false;
      this.board.mesh.position.set(0, 0, 0);
      this.board.mesh.rotation.z = 0;
    }
  }

  pathTo(target) {
    const g = this.game;
    const direct =
      Math.abs(target.y - this.pos.y) < 0.8 &&
      this.pos.distanceTo(target) < 9 &&
      g.world.col.lineOfSight({ x: this.pos.x, y: this.pos.y + 1, z: this.pos.z }, { x: target.x, y: target.y + 1, z: target.z }, true);
    this.path = direct ? [target.clone()] : g.nav.path(this.pos, target, g.world.col);
    // skip a first waypoint that would mean walking backwards
    const [a, b] = this.path;
    const level = b && Math.abs(a.y - this.pos.y) < 0.2 && Math.abs(b.y - this.pos.y) < 0.2;
    if (level && b.distanceTo(this.pos) < b.distanceTo(a)) this.path.shift();
  }

  advance(distance) {
    // while you hold your breath in the dark it stops short, sniffing
    if (this.hidden && this.state !== 'patrol') distance = Math.min(distance, Math.max(0, this.distance - 1.25));
    // a shut door stops it for a moment: it batters the wood, then bursts through
    for (const door of this.game.world.doors) {
      if (door.open || door.locked || Math.abs(door.baseY - this.pos.y) > 1) continue;
      if (Math.hypot(door.center.x - this.pos.x, door.center.z - this.pos.z) > 0.95 || !this.path.length) continue;
      if (this.state === 'chase') {
        if (this.battering !== door) {
          this.battering = door;
          this.batterFor = 1.3;
          this.game.audio.play('knock', { pos: door.center, volume: 1.4, rate: 0.8, ref: 4 });
        }
        this.batterFor -= distance / Math.max(1, this.game.level.chaseSpeed);
        if (this.batterFor > 0) return;
        door.set(true, { fast: true });
        this.game.audio.play('door_slam', { pos: door.center, volume: 1.2, ref: 4 });
      } else door.set(true);
      this.battering = null;
    }
    while (distance > 0 && this.path.length) {
      const target = this.path[0];
      const d = this.pos.distanceTo(target);
      if (d <= distance) {
        this.pos.copy(target);
        this.path.shift();
        distance -= d;
      } else {
        this.pos.lerp(target, distance / d);
        distance = 0;
      }
    }
  }
}
