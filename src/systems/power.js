/** Mains electricity. After the first key it fails at random until the big switch is thrown. */
import { CONFIG } from '../config.js';
import { randRange } from '../core/utils.js';

const C = CONFIG.power;

export class Power {
  constructor(game) {
    this.game = game;
    this.phase = 'on'; // on | flicker | out
    this.armed = false;
    this.restored = false;
    this.hadOutage = false;
    this.timer = 0;
  }

  get on() {
    return this.phase !== 'out';
  }

  get isOut() {
    return this.phase === 'out';
  }

  arm() {
    if (this.armed || this.restored) return;
    this.armed = true;
    this.timer = 9;
  }

  restore() {
    this.restored = true;
    this.phase = 'on';
    this.game.audio.play('lever', { volume: 1 });
    this.game.audio.play('power_up', { volume: 0.9, delay: 0.5 });
  }

  cut(duration = randRange(C.outageLasts)) {
    this.phase = 'out';
    this.hadOutage = true;
    this.timer = duration;
    this.game.audio.play('power_down', { volume: 0.9 });
    this.game.hud.message('The lights are out.', 'blood');
  }

  update(dt) {
    let level = 1;
    if (this.armed && !this.restored) {
      this.timer -= dt;
      if (this.phase === 'on' && this.timer <= C.flickerWarning) {
        this.phase = 'flicker';
        this.game.audio.play('click', { volume: 0.5, rate: 0.4 });
      } else if (this.phase === 'flicker' && this.timer <= 0) this.cut();
      else if (this.phase === 'out' && this.timer <= 0) {
        this.phase = 'on';
        this.timer = randRange(C.outageEvery);
        this.game.audio.play('power_up', { volume: 0.5, rate: 1.3 });
      }
    }
    if (this.phase === 'flicker') level = Math.sin(this.timer * 47) + Math.sin(this.timer * 19) > 0.2 ? 1 : 0.12;
    else if (this.phase === 'out') level = 0;
    // once the big switch is thrown every lamp burns bright, for good
    this.game.lights.power = this.restored ? 1.8 : level;
  }
}
