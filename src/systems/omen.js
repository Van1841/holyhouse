/**
 * The warning before she reaches you: bare, bloody footprints that walk towards
 * you one step at a time, and a coarse voice saying she is coming.
 */
import * as THREE from 'three';

let print = null;
function footTexture() {
  if (print) return print;
  const c = Object.assign(document.createElement('canvas'), { width: 128, height: 256 });
  const g = c.getContext('2d');
  const blob = (x, y, rx, ry, a = 0, alpha = 0.95) => {
    g.fillStyle = `rgba(150,4,4,${alpha})`;
    g.beginPath();
    g.ellipse(x, y, rx, ry, a, 0, Math.PI * 2);
    g.fill();
  };
  // heel, outer edge, ball, then five toes (a right foot, toes up)
  blob(62, 205, 25, 33);
  blob(80, 150, 14, 46, 0.08, 0.85);
  blob(62, 100, 35, 28);
  [[36, 52, 14], [60, 42, 10], [78, 46, 9], [93, 56, 8], [104, 70, 7]].forEach(([x, y, r]) => blob(x, y, r, r * 1.25));
  for (let i = 0; i < 90; i++) blob(20 + Math.random() * 90, 40 + Math.random() * 210, 1 + Math.random() * 3, 1 + Math.random() * 3, 0, 0.5);
  print = new THREE.CanvasTexture(c);
  print.colorSpace = THREE.SRGBColorSpace;
  return print;
}

const STEPS = 12;

export class Omen {
  constructor(game) {
    this.game = game;
    this.quiet = 0; // seconds until the voice may speak again
    this.t = 0;
    this.trail = 0;
    const geo = new THREE.PlaneGeometry(0.22, 0.44).rotateX(-Math.PI / 2);
    this.prints = Array.from({ length: STEPS }, (_, i) => {
      const mat = new THREE.MeshStandardMaterial({ map: footTexture(), emissive: 0x6a0000, emissiveMap: footTexture(), transparent: true, depthWrite: false, roughness: 0.2, polygonOffset: true, polygonOffsetFactor: -2 });
      const m = new THREE.Mesh(geo, mat);
      m.scale.x = i % 2 ? -1 : 1; // left, right, left…
      mat.side = THREE.DoubleSide;
      m.visible = false;
      game.scene.add(m);
      return m;
    });
  }

  /** She is on her way, from `from` if it is known and near. */
  warn(from = null) {
    const g = this.game;
    if (g.tour || g.safe) return;
    if (this.quiet <= 0) {
      this.quiet = 22;
      g.audio.play(this.said ? 'coming_oh' : 'coming', { volume: 1.5 });
      this.said = !this.said;
      g.hud.omen('SHE IS COMING');
    }
    if (this.trail <= 6) this.walk(from);
  }

  walk(from) {
    const p = this.game.player;
    const to = p.pos;
    const near = from && Math.abs(from.y - to.y) < 0.6 && from.distanceTo(to) > 2.5 && from.distanceTo(to) < 12;
    const f = p.forward;
    const len = Math.hypot(f.x, f.z) || 1;
    const start = near ? from.clone() : new THREE.Vector3(to.x + (f.x / len) * 7, to.y, to.z + (f.z / len) * 7);
    const dx = to.x - start.x;
    const dz = to.z - start.z;
    const dist = Math.hypot(dx, dz);
    const ux = dx / dist;
    const uz = dz / dist;
    const stride = Math.min(0.55, (dist - 1.1) / STEPS);
    this.prints.forEach((m, i) => {
      const side = i % 2 ? -0.11 : 0.11;
      const along = dist - 1.1 - (STEPS - 1 - i) * stride;
      m.position.set(start.x + ux * along - uz * side, to.y + 0.025, start.z + uz * along + ux * side);
      m.rotation.y = Math.atan2(-ux, -uz);
      m.visible = false;
      m.userData.at = 0.25 + i * 0.24;
    });
    this.t = 0;
    this.trail = 18;
  }

  update(dt) {
    this.quiet -= dt;
    if (this.trail <= 0) return;
    this.t += dt;
    this.trail -= dt;
    for (const m of this.prints) {
      const show = this.trail > 0 && this.t >= m.userData.at;
      if (show && !m.visible) this.game.audio.play('step_wood', { pos: m.position, volume: 0.9, rate: 0.55 });
      m.visible = show;
      m.material.opacity = Math.min(1, this.trail / 4);
    }
  }
}
