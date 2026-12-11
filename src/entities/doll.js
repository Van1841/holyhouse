/** Rosie. She only moves while nobody is looking. */
import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { Billboard } from './billboard.js';
import { sprites } from '../core/assets.js';
import { randRange } from '../core/utils.js';

const SPOTS = [
  [-9.6, -8.4],
  [-8.3, -7.1],
  [-6.8, -5.8],
  [-5.6, -3.9],
  [-4.7, -2.1],
];

export class Doll {
  constructor(game) {
    this.game = game;
    this.board = new Billboard(sprites.doll[0], 1.05, { glow: 0.035 });
    this.group = new THREE.Group();
    this.group.add(this.board.mesh);
    game.world.rooms.kids.group.add(this.group);
    this.index = 0;
    this.stage = 0;
    this.moves = 0;
    this.clock = 3;
    this.noticed = false;
    this.music = null;
    this.place(0);
    game.world.interact({
      id: 'rosie',
      room: 'kids',
      pos: this.eyePoint,
      radius: 0.4,
      prompt: 'Touch the doll',
      use: () => {
        game.audio.play('voice_child', { pos: this.eyePoint, volume: 1.1 });
        game.hud.message('Her porcelain cheek is warm.', 'blood');
        this.setStage(2);
        game.player.addShake(0.4);
      },
    });
  }

  get eyePoint() {
    this._eye ||= new THREE.Vector3();
    return this._eye.set(this.group.position.x, this.group.position.y + 0.72, this.group.position.z);
  }

  place(i) {
    this.index = i;
    this.group.position.set(SPOTS[i][0], 4.0, SPOTS[i][1]);
    this._eye?.set(SPOTS[i][0], 4.72, SPOTS[i][1]);
  }

  setStage(s) {
    this.stage = Math.min(2, s);
    this.board.setSprite(sprites.doll[this.stage]);
  }

  isSeen() {
    const g = this.game;
    const to = this.eyePoint.clone().sub(g.player.eye);
    const range = to.length();
    const halfH = Math.atan(Math.tan(THREE.MathUtils.degToRad(g.camera.fov / 2)) * g.camera.aspect);
    if (to.normalize().angleTo(g.player.forward) > halfH * 1.05) return false;
    if (!g.world.col.lineOfSight(g.player.eye, this.eyePoint)) return false;
    return (g.flashlight.shining && range < 15) || (g.candle.lit && range < 6) || g.power.on || g.weather.isFlashing;
  }

  update(dt) {
    const g = this.game;
    const inRoom = g.world.current === 'kids';
    const dist = this.group.position.distanceTo(g.player.pos);
    const near = dist < CONFIG.doll.hearRange && !g.safe && g.player.pos.y > 2.5;

    if (near && !this.music) this.music = g.audio.play('music_box', { pos: this.eyePoint, volume: 0.85, loop: true, ref: 2 });
    else if (!near && this.music) {
      this.music.stop(1.2);
      this.music = null;
    }
    if (this.music?.panner) g.audio.movePanner(this.music.panner, this.eyePoint);

    this.board.face(g.camera);
    const seen = this.isSeen();
    if (seen && !this.noticed && inRoom && this.moves > 0) {
      this.noticed = true;
      g.audio.play('music_box', { volume: 0.25, rate: 1.9 }).stop(1.1);
      g.director.tension += 12;
    }
    if (seen) return;

    if (inRoom) {
      this.clock -= dt;
      if (this.clock <= 0 && this.index < SPOTS.length - 1) {
        this.clock = randRange(CONFIG.doll.moveEvery);
        const next = SPOTS[this.index + 1];
        // never materialise inside the player
        if (Math.hypot(next[0] - g.player.pos.x, next[1] - g.player.pos.z) > 1.1) {
          this.place(this.index + 1);
          this.moves++;
          this.noticed = false;
          this.setStage(Math.max(this.stage, Math.floor((this.moves + 1) / 2)));
          g.audio.play('creak', { pos: this.eyePoint, volume: 0.5, rate: 1.6 });
        }
      }
    } else if (this.index !== 0) {
      this.place(0);
      this.noticed = false;
      this.setStage(Math.min(this.stage, g.keys >= 2 ? 1 : 0));
    }
  }

  dispose() {
    this.music?.stop(0.1);
  }
}
