/**
 * She, sitting in the armchair by the living room fire, exactly as in her
 * photo. Come close and she looks up, reaches for you, and is gone.
 */
import { Billboard } from '../entities/billboard.js';
import { sprites } from '../core/assets.js';

const AT = { x: -10.7, z: -7.7 };

export class Sitter {
  constructor(game) {
    this.game = game;
    this.board = new Billboard(sprites.bodies.seated, 1.2, { glow: 0.2 });
    this.board.mesh.position.set(AT.x, 0.34, AT.z);
    game.world.rooms.living.group.add(this.board.mesh);
    this.leaving = 0;
    this.away = 0;
    this.board.mesh.visible = !game.tour;
  }

  update(dt) {
    const g = this.game;
    if (g.tour) return;
    const m = this.board.mesh;
    const near = Math.hypot(g.player.pos.x - AT.x, g.player.pos.z - AT.z);
    if (this.away > 0) {
      this.away -= dt;
      // she is back in her chair once you are well away
      if (this.away <= 0 && near > 7) {
        m.visible = true;
        this.board.setOpacity(1);
      } else if (this.away <= 0) this.away = 5;
      return;
    }
    if (!this.leaving && near < 2.3 && g.world.current === 'living') {
      this.leaving = 0.001;
      this.board.speak(1.6);
      g.audio.play('voice_whisper', { pos: m.position, volume: 1.4, ref: 4 });
      g.speak('call', { pos: m.position, urgent: true });
      g.player.addShake(0.3);
    }
    this.board.face(g.camera);
    this.board.animate(dt, 0);
    if (!this.leaving) return;
    this.leaving += dt;
    this.board.reach = this.leaving > 0.5 ? 1 : 0;
    this.board.setOpacity(Math.max(0, Math.min(1, (2.4 - this.leaving) * 2)));
    if (this.leaving > 2.4) {
      this.leaving = 0;
      this.away = 60;
      m.visible = false;
      this.board.reach = 0;
    }
  }
}
