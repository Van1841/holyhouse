/**
 * One night in the manor. Owns the scene and every run-specific system.
 */
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { addHighScore, quality, saveSettings } from './core/settings.js';
import { sprites } from './core/assets.js';
import { Timers, clamp, damp, lerp, pick, rand, chance } from './core/utils.js';
import { Player } from './core/player.js';
import { Weather } from './world/weather.js';
import { LightPool } from './world/lighting.js';
import { Mansion } from './world/mansion.js';
import { Nav } from './world/nav.js';
import { Billboard } from './entities/billboard.js';
import { Ghost } from './entities/ghost.js';
import { Owner } from './systems/owner.js';
import { Gun } from './systems/gun.js';
import { Hiding } from './systems/hiding.js';
import { Escape } from './systems/escape.js';
import { Sitter } from './systems/sitter.js';
import { Omen } from './systems/omen.js';
import { Charms } from './systems/charms.js';
import { goldKey } from './world/goldKey.js';
import { Hints } from './systems/hints.js';
import { BirdStrikes } from './systems/birds.js';
import { Doll } from './entities/doll.js';
import { Ouija } from './entities/ouija.js';
import { Flashlight } from './systems/flashlight.js';
import { Candle } from './systems/candle.js';
import { Power } from './systems/power.js';
import { Interaction } from './systems/interaction.js';
import { KeyRing, NOTES } from './systems/keys.js';
import { Score } from './systems/score.js';
import { Director } from './systems/director.js';
import { AnomalyLoop } from './puzzles/anomalyLoop.js';
import { LEVELS } from './config.js';
import { settings } from './core/settings.js';

const FOG = { loop: 0.1, dining: 0.028, guest: 0.028, master: 0.028, basement: 0.075, stairwell: 0.065, hall: 0.045, forest: 0.036, default: 0.032 };

function createEvents() {
  const map = {};
  return {
    on: (n, fn) => (map[n] ||= []).push(fn),
    emit: (n, data) => map[n]?.forEach((fn) => fn(data)),
  };
}

export class Game {
  constructor(app, { tour = false } = {}) {
    this.app = app;
    this.tour = tour;
    this.level = LEVELS[settings.level] || LEVELS.medium;
    // a tour: every door open, nothing locked, nobody hunting
    if (tour) this.level = { ...LEVELS.advanced, label: 'House tour', keys: 0, bullets: 0, loop: false, needPower: false, boarded: [], drain: 0 };
    const { camera, audio, input, hud, blood } = app;
    Object.assign(this, { camera, audio, input, hud, blood });

    this.levelId = tour ? 'tour' : Object.keys(LEVELS).find((id) => LEVELS[id] === this.level) || 'advanced';
    // the endless hall only holds a key some nights, never two nights running;
    // on the others its door is nailed shut and that key is hidden in the house
    if (this.level.loop) {
      settings.lastLoop = !settings.lastLoop && Math.random() < 0.5;
      saveSettings();
      if (!settings.lastLoop) this.level = { ...this.level, loop: false, boarded: [...this.level.boarded, 'loopdoor'] };
    }

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x030408);
    this.scene.fog = new THREE.FogExp2(0x05060a, FOG.default);
    this.scene.add(camera);
    this.hemi = new THREE.HemisphereLight(0x8a8fb8, 0x3a281e, 0.7);
    this.scene.add(this.hemi);
    // off until the big switch is thrown: then every corner of the house is lit
    this.mainsLight = new THREE.AmbientLight(0xffe6c4, 0);
    this.scene.add(this.mainsLight);

    this.events = createEvents();
    this.timers = new Timers();
    this.weather = new Weather(this.scene, audio, this.events);
    this.lights = new LightPool(this.scene);
    this.world = new Mansion({ scene: this.scene, lights: this.lights, audio, weather: this.weather, boarded: this.level.boarded });
    this.state = 'play';
    this.time = 0;

    this.setupRun();
  }

  /* ================= a real run ================= */
  setupRun() {
    const { camera, audio, input, hud, blood } = this;
    this.player = new Player(camera, this.world.col, audio);
    this.nav = new Nav((p) => this.world.isOpen(this.world.roomAt(p)));
    this.keyRing = new KeyRing(this.world.spots, { shut: this.level.shut, closed: new Set(Object.keys(this.world.drums)), keys: this.level.keys, loop: this.level.loop, open: (r) => this.world.isOpen(r) });
    this.power = new Power(this);
    this.score = new Score();
    this.journal = [];
    this.flashlight = new Flashlight(this);
    this.candle = new Candle(this);
    this.interaction = new Interaction(this);
    this.ghost = new Ghost(this);
    this.doll = new Doll(this);
    this.ouija = new Ouija(this);
    this.loop = new AnomalyLoop(this);
    this.director = new Director(this);
    this.owner = new Owner(this);
    this.hints = new Hints(this);
    this.birds = new BirdStrikes(this);
    this.gun = new Gun(this);
    this.gun.model.visible = !this.tour;
    this.hiding = new Hiding(this);
    this.escape = null;
    this.charms = new Charms(this);
    this.omen = new Omen(this);
    this.sitter = new Sitter(this);
    this.placeKeys();
    if (!this.tour) this.timers.after(3.5, () => this.speak('welcome', { urgent: true }));
    this.heart = 0;
    this.hooks();
    this.events.on('lightning', () => this.ghost.active && this.ghost.distance < 8 && (this.director.tension += 6));

    camera.fov = 72;
    camera.updateProjectionMatrix();
    this.player.teleport(0, 0, 9.6, 0);
    this.world.setCurrent('foyer');
    hud.reset();
    blood.clear();
    input.release();

    if (this.tour) {
      this.visited = new Set();
      this.tourScares = 0;
      return this.timers.after(0.5, () => hud.message('Don\u2019t worry. You won\u2019t find any ghosts here.', 'blood'));
    }
    // the door shuts behind you
    this.timers.after(0.7, () => {
      audio.play('door_slam', { pos: this.world.anchors.frontDoor, volume: 1, ref: 5 });
      this.player.addShake(0.8);
    });
    this.timers.after(1.4, () => {
      audio.play('lever', { pos: this.world.anchors.frontDoor, volume: 0.7, rate: 1.5 });
      hud.message('The door has locked behind you.', 'blood');
    });
    this.timers.after(6, () => hud.message(`Find ${this.keyRing.total} keys. Something here can speak: look for the board.`));
    this.timers.after(11, () => audio.orbit('voice_child', { volume: 0.6 }));
  }

  get keys() {
    return this.keyRing.count;
  }

  /** A real golden key hangs in the air over each hiding place that holds one. */
  placeKeys() {
    this.goldKeys = this.keyRing.hidden.map((key) => {
      const spot = this.world.spots[key.spot.id];
      const it = spot.interactable;
      const art = goldKey();
      art.group.position.copy(spot.pos);
      art.group.position.y += 0.24;
      this.world.rooms[spot.room].group.add(art.group);
      const was = { prompt: it.prompt, radius: it.radius, y: it.pos.y };
      const drum = this.world.drums[key.spot.id];
      // a key in a drum is out of sight until the lid comes off
      if (drum) {
        art.group.visible = false;
        return { key, art, it, was };
      }
      it.prompt = 'Take the golden key';
      it.radius = Math.max(it.radius, 0.42);
      it.pos.y += 0.12;
      return { key, art, it, was };
    });
  }

  openDrum(id, drum) {
    const { audio, hud } = this;
    drum.openLid();
    audio.play('creak', { volume: 0.9, rate: 1.3 });
    audio.play('thud', { volume: 0.7, delay: 0.45 });
    this.ghost.hearNoise(this.player.pos, 8);
    const gold = this.goldKeys.find((k) => k.key.spot.id === id && !k.key.found);
    if (gold) {
      gold.art.group.visible = true;
      gold.it.prompt = 'Take the golden key';
      gold.it.pos.y += 0.12;
      return hud.message('Something gold glints inside!', 'blood');
    }
    const spot = this.world.spots[id];
    spot.interactable.prompt = 'Look inside';
    const roll = Math.random();
    if (roll < 0.35 && !this.tour) this.charms.give(pick(['wood', 'salt', 'water', 'bullet']));
    else if (roll < 0.47 && !this.tour) this.director.force('ratJump');
    else hud.message(drum.empty || 'Black water, and something that moves.');
  }

  /** A cabinet or wardrobe with no key in it: swing it open or shut. */
  swingOpen({ door, pos, id }) {
    door.set(!door.open);
    this.audio.play('creak', { pos, volume: 0.8, rate: door.open ? 1.4 : 1.8 });
    this.ghost.hearNoise(this.player.pos, 6);
    if (!door.open) return this.audio.play('thud', { pos, volume: 0.4, rate: 1.6, delay: 0.25 });
    if (this.tour || this.keyRing.searched.has(id)) return;
    this.keyRing.searched.add(id);
    if (Math.random() < 0.3) this.charms.give(pick(['wood', 'salt', 'water', 'bullet']));
  }

  /** Places and moments where nothing may hurt the player. */
  get safe() {
    return this.state !== 'play' || this.world.current === 'loop' || !!this.ouija.session || !!this.escape;
  }

  get blind() {
    return !this.flashlight.shining && !this.candle.lit;
  }

  /** The whole night, step by step, for the list in the corner. */
  get checklist() {
    if (this.tour) return [];
    const total = this.keyRing.total;
    const list = [
      { text: 'Ask the Ouija board (living room)', done: this.keyRing.asked.size > 0 || this.keys > 0 },
      { text: `Find the golden keys ${this.keys}/${total}`, done: this.keys >= total },
    ];
    if (this.level.needPower) list.push({ text: 'Power on (basement switch)', done: this.power.restored });
    list.push({ text: 'Open the front door', done: !!this.escape }, { text: 'Run to the iron gate', done: this.state === 'win' });
    return list;
  }

  get objective() {
    if (this.escape) return this.escape.chaser ? 'RUN TO THE GATE' : 'Walk to the gate and open it.';
    if (this.tour) return 'House tour: no ghosts here. The front door leads to the grounds.';
    if (this.world.current === 'loop') return this.loop.solved ? 'Take the key, then find the way out.' : 'Wrong? Turn back. Same? Walk on.';
    const total = this.keyRing.total;
    if (this.keys < total) {
      if (this.power.isOut) return 'The lights are out. The main switch is in the basement.';
      return this.keyRing.asked.size ? `Find the keys (${this.keys}/${total}). Your journal holds the clues.` : `Find ${total} keys. Ask the board in the living room.`;
    }
    if (this.level.needPower && !this.power.restored) return 'Restore the main power in the basement.';
    return 'GET TO THE FRONT DOOR';
  }

  hooks() {
    const { world, audio, hud } = this;
    world.hooks.use = (what, arg) => {
      if (what === 'door') {
        if (arg.boarded) return world.hooks.use('boarded');
        arg.toggle();
        this.ghost.hearNoise(arg.center, 7);
      } else if (what === 'door-leaf') this.swingOpen(arg);
      else if (what === 'story') this.app.openStory();
      else if (what === 'piano') this.app.openPiano();
      else if (what === 'front') this.tryEscape();
      else if (what === 'lever') this.pullLever();
      else if (what === 'ouija') this.seance();
      else if (what === 'loopdoor') this.enterLoop();
      else if (what === 'cursed') this.app.startRunner(true);
      else if (what === 'examine') this.examine(arg);
      else if (what === 'hide') this.hiding.enter(arg);
      else if (what === 'fire') this.charms.stoke(arg);
      else if (what === 'tap') this.charms.tap(arg);
      else if (what === 'gramophone') this.charms.gramophone(arg);
      else if (what === 'boarded') {
        audio.play('knock', { volume: 0.7, rate: 1.1 });
        hud.message('Nailed shut. Harder nights open more of the house.');
      }
    };
    world.hooks.search = (id) => {
      const drum = world.drums[id];
      if (drum && !drum.open) return this.openDrum(id, drum);
      const key = this.keyRing.at(id);
      if (key) return this.giveKey(key);
      audio.play('creak', { volume: 0.5, rate: 1.7 });
      if (this.keyRing.searched.has(id)) return hud.message('Nothing else here.');
      this.keyRing.searched.add(id);
      const roll = Math.random();
      if (roll < 0.28) {
        this.flashlight.recharge(CONFIG.flashlight.batteryPickup * 0.6);
        audio.play('pickup');
        hud.message('No key, but a half-used battery.');
      } else if (roll < 0.55 && !this.tour) {
        this.charms.give(pick(['wood', 'wood', 'salt', 'water', 'bullet']));
      } else if (roll < 0.68 && this.director.big('faceFlash')) {
        this.director.tension = 0;
      } else hud.message(pick(['Only dust and the smell of old pennies.', 'Empty. Something scratches nearby.', 'A child’s tooth. Nothing else.']));
    };
    world.hooks.pickup = (p) => {
      world.removePickup(p);
      if (p.kind === 'battery') {
        this.flashlight.recharge(CONFIG.flashlight.batteryPickup);
        audio.play('pickup');
        hud.message('Battery replaced.');
      } else if (p.kind !== 'note') {
        this.charms.give(p.kind);
      } else {
        const note = NOTES[p.data.note];
        this.journal.push({ type: 'note', ...note });
        audio.play('paper', { volume: 1 });
        this.app.openJournal();
      }
    };
  }

  giveKey(key) {
    if (key.found) return;
    key.found = true;
    const gold = this.goldKeys.find((k) => k.key === key);
    if (gold) {
      gold.art.group.visible = false;
      Object.assign(gold.it, { prompt: gold.was.prompt, radius: gold.was.radius });
      gold.it.pos.y = gold.was.y;
    }
    this.audio.play('key', { volume: 1 });
    const last = this.keys === this.keyRing.total;
    this.hud.message(last ? (this.level.needPower && !this.power.restored ? 'The last key! Now get the power on and get out.' : 'The last key! GET TO THE FRONT DOOR.') : `You found a key. ${this.keys} of ${this.keyRing.total}.`, 'blood');
    this.director.tension = Math.min(100, this.director.tension + 28);
    if (this.level.needPower) this.power.arm();
    // a little while before she notices something was taken
    this.timers.after(14, () => this.ghost.wake());
  }

  /** Poke at something: a shiver, and sometimes the truth about a key. */
  examine(lines) {
    const left = this.keyRing.hidden.filter((k) => !k.found);
    if (left.length && chance(0.22)) {
      const k = pick(left);
      const text = `Scratched into it: "${this.hints.describe(k.spot)}"`;
      if (!this.journal.some((j) => j.text === text)) this.journal.push({ type: 'clue', title: 'Scratched clue', text });
      this.hud.message(text, 'blood');
      this.audio.play('scrape', { volume: 0.8 });
    } else {
      this.hud.message(pick(lines));
      this.audio.play(pick(['creak', 'knock', 'voice_whisper', 'scrape']), { volume: 0.7, rate: rand(0.8, 1.2) });
    }
    this.director.tension = Math.min(100, this.director.tension + 5);
  }

  /** She whispers your name; whoever of hers is on screen moves its lips. */
  speak(kind, opts) {
    const said = this.app.voice.say(kind, opts);
    if (!said) return;
    this.ghost?.board.speak(said.seconds);
    this.owner?.speak(said.seconds);
    this.hud.whisper(said.text);
  }

  seance() {
    if (this.ouija.session) return;
    const { message, clue } = this.keyRing.seance();
    this.input.release();
    this.ouija.begin(message, () => {
      if (clue) {
        // the first answer is generous: every hiding place, in plain words
        if (!this.journal.some((j) => j.title === 'Where the keys are')) {
          this.journal.push({ type: 'clue', title: 'Where the keys are', text: this.keyRing.all.map((k) => this.hints.describe(k.spot)).join('  ·  ') });
        }
        this.journal.push({ type: 'clue', title: 'The board said', text: clue });
        this.hud.message('Every hiding place is now in your journal. Follow the arrow.', 'blood');
      } else this.hud.message('It only repeats itself…');
      this.director.tension += 15;
    });
  }

  pullLever() {
    const { hud, audio } = this;
    if (this.power.restored) return hud.message('The power is holding.');
    this.power.restore();
    const a = this.world.anchors.lever;
    this.timers.tween(0.45, (t) => (a.group.rotation.x = lerp(2.5, 0.65, t * t)));
    a.led.material.color.set(0x30ff60);
    this.player.addShake(0.6);
    hud.message('MAIN POWER RESTORED', 'blood');
    this.ghost.hearNoise(this.player.pos, 60);
  }

  enterLoop() {
    this.hud.blackout(0.55);
    this.audio.play('creak', { volume: 1, rate: 0.7 });
    this.loop.enter();
  }

  exitLoop() {
    this.hud.blackout(0.55);
    this.audio.play('door_slam', { volume: 0.8 });
    this.loop.leave();
    this.player.teleport(4.5, 4, 1.05, Math.PI);
    this.world.setCurrent('foyer');
    this.director.prevRoom = 'foyer';
    if (this.ghost.active) this.ghost.banish();
  }

  tryEscape() {
    if (this.keys < this.keyRing.total) {
      this.audio.play('click', { volume: 1, rate: 0.55 });
      this.audio.play('knock', { pos: this.world.anchors.frontDoor, volume: 0.8, delay: 0.7 });
      return this.hud.message(`Locked. ${this.keys} of ${this.keyRing.total} keys.`);
    }
    if (this.level.needPower && !this.power.restored) return this.hud.message('The electric bolt is dead. Restore the main power.');
    if (!this.escape) this.escape = new Escape(this);
  }

  goInside() {
    if (!this.escape || this.escape.done || this.state !== 'play') return;
    this.escape.leave();
    this.escape = null;
    this.player.teleport(0, 0, 9.6, 0);
    this.world.setCurrent('foyer');
    this.director.prevRoom = 'foyer';
    this.hud.blackout(0.5);
    this.audio.play('door_slam', { volume: 0.9 });
    this.hud.message('Back inside. The door swings shut.', 'blood');
  }

  /* ---------- endings ---------- */
  win() {
    if (this.state !== 'play') return;
    if (this.tour) return this.app.actions().quit();
    this.state = 'win';
    this.input.enabled = false;
    this.input.unlock();
    this.audio.stopAll();
    this.audio.play('creak', { volume: 1, rate: 0.6 });
    this.audio.play('thunder', { volume: 0.6, delay: 0.6 });
    this.audio.play('music_box', { volume: 0.6, rate: 0.7, delay: 1.6 });
    this.hud.show(false);
    const result = this.score.breakdown(this, true);
    addHighScore(result.total, true);
    this.app.releaseWake();
    this.app.menus.win(result);
  }

  caught() {
    if (this.state !== 'play') return;
    if (this.hiding.at) this.hiding.leave();
    this.gun.model.visible = false;
    this.state = 'dying';
    this.dieT = 0;
    this.input.enabled = false;
    this.input.release();
    this.player.locked = true;
    this.hud.show(false);
    this.audio.stopAll();
    this.flashlight.light.intensity = 3.5;
    this.audio.play('scream_close', { volume: 1.2 });
    this.audio.play('sting', { volume: 1 });
    const g = this.ghost;
    g.board.setSprite(sprites.bodies.red, 2);
    g.board.crawl = 0;
    g.board.reach = 1;
    this.owner.vanish();
    this.speak('death', { urgent: true });
    g.board.setOpacity(1);
    g.board.material.emissiveIntensity = 0.3;
    g.group.visible = true;
    g.hidden = false;
    this.deathFace = sprites.faces.find((u) => u.includes('_red')) || pick(sprites.faces);
    this.deathStart = this.camera.quaternion.clone();
    if (navigator.vibrate) navigator.vibrate([200, 60, 400]);
  }

  updateDying(dt) {
    const before = this.dieT;
    this.dieT += dt;
    const t = this.dieT;
    const at = (x) => before < x && t >= x;
    const g = this.ghost;
    const cam = this.camera;
    const f = new THREE.Vector3(-Math.sin(this.player.yaw), 0, -Math.cos(this.player.yaw));
    // she rushes your face while your head is wrenched round to meet her
    const dist = lerp(1.5, 0.62, clamp(t / 0.7, 0, 1));
    g.pos.set(this.player.pos.x + f.x * dist, this.player.pos.y - 0.18, this.player.pos.z + f.z * dist);
    g.board.mesh.position.y = 0;
    g.board.animate(dt, 0);
    g.board.face(cam);
    const look = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, this.player.yaw, 0, 'YXZ'));
    cam.quaternion.slerpQuaternions(this.deathStart, look, clamp(t / 0.25, 0, 1));
    cam.position.set(this.player.pos.x + rand(-0.03, 0.03), this.player.pos.y + 1.62 + rand(-0.03, 0.03), this.player.pos.z + rand(-0.03, 0.03));
    cam.updateMatrixWorld();

    if (at(0.75)) {
      this.blood.flash(this.deathFace, 850);
      this.audio.play('scream', { volume: 1, rate: 0.8 });
    }
    if (at(1.55)) {
      this.blood.death();
      this.audio.play('squelch', { volume: 1.2, rate: 0.7 });
      this.audio.play('thud', { volume: 1 });
    }
    if (at(2.0)) this.audio.play('squelch', { volume: 1, rate: 0.9 });
    if (at(3.7)) {
      this.state = 'over';
      this.input.unlock();
      const result = this.score.breakdown(this, false);
      addHighScore(result.total, false);
      this.app.releaseWake();
      this.app.menus.gameOver(result, this.deathBy);
      this.audio.loop('drone', 0.5);
      this.audio.loop('rain', 0.2);
    }
    this.setView(clamp(1 - t / 2, 0, 1), 0.7);
  }

  /* ---------- per frame ---------- */
  setView(fear, shake) {
    const u = this.app.postfx.u;
    u.uFear.value = fear;
    u.uShake.value = shake;
    u.uFlash.value = this.weather.flash * 0.05;
  }

  atmosphere(dt) {
    const room = this.world.current;
    this.scene.fog.density = FOG[room] ?? FOG.default;
    if (this.escape) {
      this.hemi.intensity = damp(this.hemi.intensity, this.escape.hemi, 6, dt);
      this.audio.loop('rain', 0.1);
      this.audio.loop('wind', 0.32);
      this.audio.loop('drone', 0.3);
      this.heart -= dt;
      if (this.escape.chaser && this.heart <= 0) {
        this.heart = 0.5;
        this.audio.play('heartbeat', { volume: 0.9, rate: 1.1 });
      }
      return;
    }
    const mains = room === 'loop' ? 1 : this.lights.power;
    const dark = this.blind && !this.power.on;
    const hemi = (room === 'loop' ? 1.15 : dark ? 0.16 : 0.3 + mains * 0.62) * (this.power.restored && room !== 'loop' ? 2.1 : 1);
    this.mainsLight.intensity = damp(this.mainsLight.intensity, this.power.restored && room !== 'loop' && !this.escape ? 2.4 : 0, 5, dt);
    this.hemi.intensity = damp(this.hemi.intensity, hemi * (room === 'basement' ? 0.65 : 1) * (this.lights.dim < 0.5 ? 0.25 : 1), 10, dt);

    const a = this.audio;
    const muffled = room === 'basement' || room === 'stairwell';
    a.loop('rain', muffled ? 0.07 : 0.26);
    a.loop('wind', muffled ? 0.05 : 0.16);
    a.loop('drone', 0.3 + (this.ghost.active ? 0.14 : 0) + (this.power.isOut ? 0.2 : 0));

    const near = this.ghost.active && !this.safe ? clamp(1 - (this.ghost.distance - 1) / 12, 0, 1) : 0;
    const tense = Math.max(near, this.director.tension > 82 ? 0.25 : 0, this.player.holding ? 0.3 : 0);
    this.heart -= dt;
    this.nameIn = (this.nameIn ?? 20) - dt;
    if (this.nameIn <= 0) {
      this.nameIn = rand(24, 42);
      if (this.ghost.state !== 'chase' && !this.safe && !this.tour && !(this.ghost.dead > 0)) this.speak('call');
    }
    this.mutter = (this.mutter ?? 14) - dt;
    if (this.mutter <= 0) {
      this.mutter = rand(16, 30);
      if (room === 'basement') a.orbit('splash', { volume: 0.4 });
      else if (room === 'master' || room === 'bath' || room === 'guest') a.orbit(chance(0.5) ? 'humming' : 'voice_whisper', { volume: 0.7 });
      else a.orbit('voice_whisper', { volume: 0.8 });
    }
    if (tense > 0.08 && this.heart <= 0) {
      this.heart = lerp(1.35, 0.42, tense);
      a.play('heartbeat', { volume: 0.25 + tense * 0.85, rate: 0.95 + tense * 0.2 });
    }
    if (near > 0.35 && chance(dt * 0.25)) a.play('voice_whisper', { pos: this.ghost.pos, volume: 1.2, ref: 3 });
  }

  /** A tour has no ghosts, only two surprises. */
  updateTour(dt) {
    this.visited.add(this.world.current);
    if (this.tourScares < 2 && this.visited.size >= (this.tourScares ? 6 : 3)) {
      this.scareIn = (this.scareIn ?? 2.5) - dt;
      if (this.scareIn <= 0) {
        this.scareIn = undefined;
        this.tourScares++;
        this.director.popScare();
        this.timers.after(1.6, () => this.hud.message(this.tourScares < 2 ? 'Sorry. Couldn\u2019t resist.' : 'That was the last one. Promise.', 'phew'));
      }
    }
  }

  update(dt) {
    const { input } = this;
    if (this.state === 'dying') {
      this.timers.update(dt);
      this.weather.update(dt);
      this.lights.update(dt, this.player.eye, this.world.visible);
      return this.updateDying(dt);
    }
    if (this.state !== 'play') return;

    if (input.take('pause')) return this.app.pause();
    if (input.take('journal')) return this.app.openJournal();
    if (input.take('flashlight') && !this.player.locked) this.flashlight.toggle();
    input.take('jump');
    if (input.take('shoot') && !this.tour) this.gun.fire();
    if (input.take('hint')) this.hints.ask();
    // a click hurries the board along
    if (this.ouija.session && input.take('interact')) this.ouija.skip();
    if (this.charms.reading && input.take('interact')) this.charms.close();

    this.time += dt;
    this.score.time += dt;
    this.timers.update(dt);
    this.weather.update(dt);
    this.player.stepSurface = ['kitchen', 'basement', 'stairwell', 'forest'].includes(this.world.current) ? 'step_stone' : 'step_wood';
    this.hiding.update(dt);
    if (this.state !== 'play') return;
    this.player.update(dt, input);
    const eye = this.camera.position;
    this.world.update(dt, this.player.pos, eye, this.power.on);
    this.loop.update(dt);
    this.interaction.update();
    this.ouija.update(dt);
    this.app.postfx.bloom.strength = quality().bloom * (this.ouija.session ? 0.3 : 1);
    this.flashlight.update(dt);
    this.candle.update(dt);
    this.power.update(dt);
    this.gun.update(dt);
    if (this.tour) this.gun.model.visible = false;
    for (const k of this.goldKeys) k.art.update(this.time + k.was.y);
    if (this.escape) this.escape.update(dt);
    else {
      this.doll.update(dt);
      if (!this.tour) {
        if (!this.ghost.active && !(this.ghost.dead > 0) && this.score.time > this.level.wakeAfter && !this.safe) this.ghost.wake();
        if (!this.ouija.session) this.ghost.update(dt);
        if (this.state !== 'play') return; // she got you this frame
        this.director.update(dt);
        if (!this.hiding.at) this.owner.update(dt);
      }
      this.birds.update(dt);
    }
    if (this.state !== 'play') return;
    this.charms.update(dt);
    this.omen.update(dt);
    this.sitter.update(dt);
    this.hints.update(dt);
    if (this.tour) this.updateTour(dt);
    if (this.player.suffocated) {
      this.deathBy = 'breath';
      this.caught();
    }
    this.lights.update(dt, this.player.eye, this.world.visible);
    this.atmosphere(dt);
    this.audio.setListener(eye, this.player.forward);
    this.hud.update(this, dt);

    const fear = this.ghost.active && !this.safe ? clamp(1 - (this.ghost.distance - 1) / 8, 0, 1) : 0;
    this.setView(fear, this.player.shake * 0.5);
  }

  dispose() {
    this.timers.clear();
    this.doll?.dispose();
    this.flashlight?.dispose();
    this.candle?.dispose();
    this.gun?.dispose();
    this.charms?.dispose();
    this.director?.dispose();
    this.audio.stopAll();
    this.weather.dispose();
    this.scene.remove(this.camera);
    this.scene.traverse((o) => {
      if (o.isMesh || o.isPoints) o.geometry?.dispose();
      if (o.isLight) o.shadow?.dispose?.();
    });
  }
}
