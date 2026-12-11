/** Climb into a cupboard, shut the doors, and watch through the slats. */
import { clamp } from '../core/utils.js';

export class Hiding {
  constructor(game) {
    this.game = game;
    this.at = null;
  }

  enter(spot) {
    const g = this.game;
    if (this.at || g.player.locked) return;
    const gh = g.ghost;
    // if she watched you climb in from close by, the doors will not save you
    this.seen = gh.state === 'chase' && gh.distance < 3.2 && g.world.col.lineOfSight(g.player.eye, { x: gh.pos.x, y: gh.pos.y + 1.4, z: gh.pos.z });
    this.at = spot;
    this.time = 0;
    this.torch = g.flashlight.on;
    g.flashlight.on = false;
    g.player.teleport(spot.inside.x, spot.inside.y, spot.inside.z, spot.yaw);
    g.player.locked = true;
    g.audio.play('creak', { volume: 0.8, rate: 1.5 });
    g.hud.hiding(true);
    g.input.release();
  }

  leave() {
    const g = this.game;
    const spot = this.at;
    if (!spot) return;
    this.at = null;
    g.player.locked = false;
    g.player.teleport(spot.exit.x, spot.exit.y, spot.exit.z, spot.yaw);
    g.flashlight.on = this.torch;
    g.audio.play('creak', { volume: 0.8, rate: 1.8 });
    g.hud.hiding(false);
  }

  update(dt) {
    const g = this.game;
    if (!this.at) return;
    this.time += dt;
    // you can only turn your head a little in there
    const look = g.input.consumeLook();
    const sens = (g.input.touch ? 0.0045 : 0.002);
    g.player.yaw = this.at.yaw + clamp(g.player.yaw - this.at.yaw - look.x * sens, -0.55, 0.55);
    g.player.pitch = clamp(g.player.pitch - look.y * sens, -0.35, 0.35);
    if (g.input.take('interact') && this.time > 0.4) return this.leave();

    const gh = g.ghost;
    if (this.seen && this.time > 0.9) {
      this.leave();
      g.hud.message('She saw you climb in!', 'blood');
      return g.caught();
    }
    if (!this.seen && (gh.state === 'chase' || gh.state === 'notice') && this.time > 1.4) {
      gh.setState('patrol');
      gh.pathTo(g.nav.farFrom(g.player.pos, 12));
      gh.idle = 2;
      gh.grace = 9;
      g.hud.message('Her anklets move away… she did not see you.');
    }
  }
}
