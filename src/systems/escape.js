/**
 * Out of the front door: run through the forest to the iron gate, with her
 * scuttling after you. Open the gate and you are free.
 */
import * as THREE from 'three';
import { buildForest, FOREST } from '../world/forest.js';
import { Billboard, CRAWL } from '../entities/billboard.js';
import { rand } from '../core/utils.js';

export class Escape {
  constructor(game) {
    this.game = game;
    const g = game;
    // built the first time out; after that the same grounds are waiting
    const first = !g.world.forest;
    const f = (g.world.forest ||= buildForest(g.world));
    this.forest = f;
    this.t = 0;
    this.done = false;
    this.chaser = null;
    this.down = 0;

    if (first) {
      g.world.interact({ id: 'gate', room: 'forest', pos: new THREE.Vector3(FOREST.x, 1.25, FOREST.gate - 0.3), radius: 1.1, prompt: 'Open the gate', use: () => g.escape?.openGate() });
      g.world.interact({ id: 'backin', room: 'forest', pos: new THREE.Vector3(FOREST.x, 1.3, -1.7), radius: 0.9, prompt: 'Go back inside', use: () => g.goInside() });
    }
    this.ghostDead = g.ghost.dead;

    // the house is behind you now, and so is whatever lives in it
    const hunted = !g.tour && !(g.ghost.dead > 0);
    g.ghost.state = 'dormant';
    g.ghost.dead = 1e9;
    g.ghost.group.visible = false;
    g.owner.vanish();
    g.player.teleport(f.start.x, 0, f.start.z, Math.PI);
    g.world.setCurrent('forest');
    g.hud.blackout(0.7);
    g.audio.play('door_slam', { volume: 1.1 });
    g.weather.strike(1);
    this.hemi = 1.25;
    if (hunted) {
      this.chaser = new Billboard(CRAWL, 1.15, { glow: 0.2 });
      this.chaser.mesh.position.set(f.start.x, 0, f.start.z - 3);
      this.chaser.mesh.visible = false;
      g.scene.add(this.chaser.mesh);
    }
    g.hud.message(hunted ? 'RUN TO THE GATE. DO NOT STOP.' : g.tour ? 'The grounds. The gate is at the far end.' : 'She is still down. Walk to the gate.', 'blood');
    if (hunted) g.timers.after(1.8, () => g.hud.message(g.input.touch ? 'Push the stick all the way to RUN.' : 'Hold SHIFT to run.'));
  }

  shot() {
    this.down = 1.2;
    this.game.audio.play('shriek', { volume: 1.3, rate: 0.7 });
  }

  openGate() {
    const g = this.game;
    if (this.done) return;
    this.forest.open();
    g.audio.play('gate', { pos: this.forest.gate, volume: 1.4, ref: 5 });
    // on a tour the gate is just a gate: wander out, come back, go indoors
    if (g.tour) return g.hud.message('The gate swings open. Wander, or head back to the house.', 'blood');
    this.done = true;
    g.hud.message('The gate gives way…', 'blood');
    g.timers.after(2, () => g.win());
  }

  /** Back through the front door: take her scuttling shape with us. */
  leave() {
    if (this.chaser) this.game.scene.remove(this.chaser.mesh);
    this.chaser = null;
    this.game.ghost.dead = this.ghostDead;
  }

  update(dt) {
    const g = this.game;
    this.t += dt;
    const c = this.chaser;
    if (!c) return;
    const m = c.mesh;
    const p = g.player.pos;
    if (this.down > 0) {
      this.down -= dt;
      m.position.y -= dt * 1.1;
      c.animate(dt, 3);
      if (this.down <= 0) {
        g.scene.remove(m);
        this.chaser = null;
      }
      return;
    }
    if (this.done || this.t < 1.2) return;
    if (!m.visible) {
      m.visible = true;
      g.audio.play('shriek', { pos: m.position, volume: 1.4, ref: 8 });
      g.audio.play('crack', { pos: m.position, volume: 1.4, ref: 6 });
    }
    const dx = p.x - m.position.x;
    const dz = p.z - m.position.z;
    const left = Math.hypot(dx, dz) || 1;
    // quicker than a walk, slower than a run; she surges when far behind
    const speed = left > 9 ? 4.6 : 3.35;
    m.position.x += (dx / left) * speed * dt;
    m.position.z += (dz / left) * speed * dt;
    c.animate(dt, speed);
    c.face(g.camera);
    this.step = (this.step || 0) - dt;
    if (this.step <= 0) {
      this.step = 0.32;
      g.audio.play('scrape', { pos: m.position, volume: 1.1, rate: rand(0.9, 1.4), ref: 4 });
    }
    this.chan = (this.chan || 0) - dt;
    if (this.chan <= 0) {
      this.chan = 0.7;
      g.audio.play('payal', { pos: m.position, volume: 1.3, rate: 1.2, ref: 5 });
    }
    g.director.tension = 100;
    if (left < 0.95) {
      g.ghost.pos.copy(m.position);
      g.ghost.group.visible = true;
      g.scene.remove(m);
      this.chaser = null;
      g.caught();
    }
  }
}
