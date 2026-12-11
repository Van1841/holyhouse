/**
 * The woman in red owns this house. She keeps showing up: standing at the end
 * of your sight, saying your name, lifting a hand, and then she is gone. These
 * visits never hurt you.
 */
import { Billboard, CRAWL } from '../entities/billboard.js';
import { sprites } from '../core/assets.js';
import { rand, chance, clamp } from '../core/utils.js';

export class Owner {
  constructor(game) {
    this.game = game;
    this.board = new Billboard(sprites.bodies.red, 1.85, { glow: 0.13 });
    this.board.mesh.visible = false;
    game.scene.add(this.board.mesh);
    this.wait = 24;
    this.visit = null;
  }

  speak(seconds) {
    this.board.speak(seconds);
  }

  appear() {
    const g = this.game;
    const at = g.director.ahead(rand(3.4, 6.5), rand(-1.2, 1.2));
    if (at.distanceTo(g.player.pos) < 2.6 || !g.world.col.lineOfSight(g.player.eye, { x: at.x, y: at.y + 1.4, z: at.z })) return false;
    const bent = chance(0.35);
    this.board.setSprite(bent ? CRAWL : sprites.bodies.red, bent ? 1.1 : 2.1);
    if (bent) g.audio.play('crack', { pos: at, volume: 1.3, ref: 5 });
    this.board.mesh.position.copy(at);
    this.visit = { t: 0, stay: rand(3.5, 5.5), y: at.y, leaving: 0 };
    g.lights.dim = 0.15;
    g.timers.after(0.18, () => (g.lights.dim = 1));
    g.timers.after(0.5, () => this.visit && g.speak('call', { pos: at, urgent: true }));
    return true;
  }

  vanish() {
    this.visit = null;
    this.board.mesh.visible = false;
    this.wait = rand(32, 55);
  }

  update(dt) {
    const g = this.game;
    const hunting = g.ghost.state === 'chase' || g.ghost.state === 'notice' || (g.ghost.active && g.ghost.distance < 9);
    if (!this.visit) {
      this.wait -= dt;
      if (g.ghost.dead > 0) return;
      if (this.wait <= 0 && !hunting && !g.safe && !this.appear()) this.wait = 2;
      return;
    }
    const v = this.visit;
    const m = this.board.mesh;
    v.t += dt;
    const near = Math.hypot(m.position.x - g.player.pos.x, m.position.z - g.player.pos.z);
    if (!v.leaving && (v.t > v.stay || near < 2 || hunting || g.safe)) {
      v.leaving = 0.001;
      if (near < 2) g.audio.play('voice_whisper', { volume: 1.2 });
    }
    if (v.leaving) v.leaving += dt;
    // she lifts her arms to you, then slips sideways into the dark
    this.board.reach = v.t > v.stay * 0.55 && !v.leaving ? 1 : 0;
    const walking = !v.leaving && v.t > 1 && near > 2.4;
    const speed = walking ? (this.board.solid ? 1.2 : 0.8) : 0;
    if (walking) {
      m.position.x += ((g.player.pos.x - m.position.x) / near) * speed * dt;
      m.position.z += ((g.player.pos.z - m.position.z) / near) * speed * dt;
    }
    this.board.animate(dt, speed);
    this.chan = (this.chan || 0) - dt;
    if (speed > 0 && this.chan <= 0) {
      this.chan = 1.3;
      g.audio.play('payal', { pos: m.position, volume: 1.5, ref: 4 });
    }
    this.board.face(g.camera);
    m.position.y = v.y + 0.02;
    this.board.setOpacity(clamp(Math.min(v.t * 2, 1 - v.leaving / 1.2), 0, 1));
    if (v.leaving > 1.2) this.vanish();
  }
}
