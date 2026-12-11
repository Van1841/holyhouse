/** The séance: camera leans in and the planchette spells on its own. */
import * as THREE from 'three';
import { OUIJA } from '../world/textures.js';
import { M } from '../world/materials.js';
import { damp } from '../core/utils.js';

export class Ouija {
  constructor(game) {
    this.game = game;
    const a = game.world.anchors.ouija;
    this.anchor = a;
    const shape = new THREE.Shape();
    shape.moveTo(0, -0.075);
    shape.bezierCurveTo(0.025, -0.045, 0.062, -0.025, 0.058, 0.015);
    shape.bezierCurveTo(0.052, 0.058, 0.012, 0.055, 0, 0.032);
    shape.bezierCurveTo(-0.012, 0.055, -0.052, 0.058, -0.058, 0.015);
    shape.bezierCurveTo(-0.062, -0.025, -0.025, -0.045, 0, -0.075);
    const hole = new THREE.Path();
    hole.absarc(0, 0.002, 0.022, 0, Math.PI * 2, true);
    shape.holes.push(hole);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: false });
    geo.rotateX(-Math.PI / 2);
    this.planchette = new THREE.Mesh(geo, M.wood());
    this.planchette.castShadow = true;
    this.y = a.pos.y + 0.012;
    this.planchette.position.set(a.pos.x, this.y, a.pos.z + 0.07);
    a.group.add(this.planchette);
    this.target = this.planchette.position.clone();
    this.session = null;
  }

  letterPos(ch) {
    const [u, v] = OUIJA.letters[ch] || OUIJA.letters[' '];
    // the pointer end of the planchette sits over the letter
    return new THREE.Vector3(this.anchor.pos.x + (u - 0.5) * this.anchor.w, this.y, this.anchor.pos.z + (v - 0.5) * this.anchor.h + 0.004);
  }

  begin(message, onDone) {
    if (this.session) return;
    const g = this.game;
    this.session = { text: message, i: 0, wait: 0.6, spelled: '', onDone, t: 0, cam: g.camera.position.clone(), quat: g.camera.quaternion.clone() };
    g.player.locked = true;
    g.audio.play('voice_whisper', { volume: 1.1 });
    g.hud.seance(true, '');
    g.lights.dim = 0.55;
  }

  /** Impatient: spell it all at once; a second press closes the board. */
  skip() {
    const s = this.session;
    if (!s || s.t < 0.25) return;
    if (s.finished) return this.end();
    s.spelled = s.text;
    s.i = s.text.length;
    s.wait = 0;
    this.game.hud.seance(true, s.spelled);
    this.target.copy(this.letterPos(s.text.trim().slice(-1)));
    this.game.audio.play('scrape', { volume: 0.9, rate: 1.5 });
  }

  update(dt) {
    const s = this.session;
    const p = this.planchette.position;
    if (!s) return;
    const g = this.game;
    s.t += dt;

    // lean over the board
    const eye = new THREE.Vector3(this.anchor.pos.x, this.anchor.pos.y + 0.66, this.anchor.pos.z + 0.4);
    const k = Math.min(1, s.t / 0.6);
    const ease = k * k * (3 - 2 * k);
    g.camera.position.lerpVectors(s.cam, eye, ease);
    const look = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(eye, new THREE.Vector3(this.anchor.pos.x, this.anchor.pos.y, this.anchor.pos.z + 0.02), new THREE.Vector3(0, 1, 0)));
    g.camera.quaternion.slerpQuaternions(s.quat, look, ease);
    g.camera.position.x += Math.sin(s.t * 31) * 0.0012;
    g.camera.updateMatrixWorld();

    p.x = damp(p.x, this.target.x, 15, dt) + Math.sin(s.t * 43) * 0.0007;
    p.z = damp(p.z, this.target.z, 15, dt) + Math.cos(s.t * 37) * 0.0007;

    s.wait -= dt;
    if (s.wait > 0) return;
    if (s.i < s.text.length) {
      const ch = s.text[s.i];
      if (!s.arrived) {
        this.target.copy(this.letterPos(ch));
        s.arrived = true;
        s.wait = ch === ' ' ? 0.08 : 0.24;
        if (ch !== ' ') g.audio.play('scrape', { pos: this.target, volume: 0.9, rate: 0.8 + Math.random() * 0.4 });
      } else {
        s.arrived = false;
        s.spelled += ch;
        s.i++;
        g.hud.seance(true, s.spelled);
        g.audio.play('click', { volume: 0.5, rate: 0.5 });
        if (Math.random() < 0.22) {
          g.weather.strike(0.7);
          g.player.addShake(0.25);
        }
        s.wait = 0.03;
      }
    } else if (!s.finished) {
      s.finished = true;
      s.wait = 1.3;
      this.target.copy(this.letterPos(' ')).setZ(this.anchor.pos.z + 0.18);
      g.audio.play('sting', { volume: 0.35, rate: 0.6 });
    } else this.end();
  }

  end() {
    const s = this.session;
    if (!s) return;
    this.session = null;
    const g = this.game;
    g.player.locked = false;
    g.player.apply(0);
    g.hud.seance(false);
    g.lights.dim = 1;
    s.onDone?.();
  }
}
