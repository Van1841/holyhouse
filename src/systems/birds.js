/** Now and then a flying fox comes out of the storm and dies against a window. */
import * as THREE from 'three';
import { createBat } from '../world/bats.js';
import { decals } from '../world/textures.js';
import { rand, pick, clamp } from '../core/utils.js';

export class BirdStrikes {
  constructor(game) {
    this.game = game;
    this.wait = 60;
    this.hit = null;
    const mat = (map, opacity = 1) => new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, opacity });
    this.bat = createBat();
    this.bird = new THREE.Group();
    this.bat.group.rotation.x = Math.PI / 2; // spread flat, belly to the glass
    this.bat.group.scale.setScalar(0.85);
    this.bird.add(this.bat.group);
    this.stain = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.7), mat(decals.splat(1), 0));
    this.cracks = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.15), mat(this.crackTexture(), 0));
    this.cracks.renderOrder = 2;
    this.group = new THREE.Group();
    this.group.add(this.stain, this.cracks, this.bird);
    this.stain.renderOrder = 1;
    this.group.visible = false;
    game.scene.add(this.group);
  }

  /** A crushed middle, long jagged splits, and rings joining them: how glass really goes. */
  crackTexture() {
    const c = Object.assign(document.createElement('canvas'), { width: 512, height: 512 });
    const g = c.getContext('2d');
    g.translate(256, 256);
    g.lineCap = 'round';
    const line = (pts, width, alpha) => {
      for (const [dx, tone, w] of [[1.6, '10,14,26', width * 1.1], [0, '232,240,255', width]]) {
        g.strokeStyle = `rgba(${tone},${alpha})`;
        g.lineWidth = w;
        g.beginPath();
        pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x + dx, y + dx));
        g.stroke();
      }
    };
    const rays = [];
    const n = 17;
    for (let i = 0; i < n; i++) {
      let a = (i / n) * Math.PI * 2 + rand(-0.17, 0.17);
      const reach = rand(110, 252);
      const pts = [[0, 0]];
      let x = 0;
      let y = 0;
      for (let r = 0; r < reach; ) {
        const step = rand(14, 34);
        r += step;
        a += rand(-0.14, 0.14);
        x += Math.cos(a) * step;
        y += Math.sin(a) * step;
        pts.push([x, y]);
        if (Math.random() < 0.18) {
          const b = a + pick([-1, 1]) * rand(0.35, 0.8);
          line([[x, y], [x + Math.cos(b) * 24, y + Math.sin(b) * 24], [x + Math.cos(b + 0.2) * 52, y + Math.sin(b + 0.2) * 52]], 0.9, 0.6);
        }
      }
      for (let k = 1; k < pts.length; k++) line([pts[k - 1], pts[k]], Math.max(0.6, 3.2 - k * 0.38), 0.95 - k * 0.07);
      rays.push(pts);
    }
    // broken rings between neighbouring splits, with a pale facet here and there
    for (const ring of [1, 2, 3, 5]) {
      rays.forEach((p, i) => {
        const q = rays[(i + 1) % n];
        const a = p[Math.min(ring, p.length - 1)];
        const b = q[Math.min(ring, q.length - 1)];
        if (Math.random() < ring * 0.14) return;
        line([a, [(a[0] + b[0]) * 0.46, (a[1] + b[1]) * 0.46], b], ring < 3 ? 1.5 : 0.9, 0.75);
        if (ring < 3 && Math.random() < 0.35) {
          g.fillStyle = `rgba(200,215,255,${rand(0.08, 0.25)})`;
          g.beginPath();
          g.moveTo(0, 0);
          g.lineTo(...a);
          g.lineTo(...b);
          g.fill();
        }
      });
    }
    // the powdered point of impact
    for (let i = 0; i < 260; i++) {
      const a = rand(6.3);
      const r = rand(1) ** 2 * 46;
      line([[Math.cos(a) * r, Math.sin(a) * r], [Math.cos(a) * r + rand(-6, 6), Math.sin(a) * r + rand(-6, 6)]], rand(0.5, 1.8), rand(0.3, 0.95));
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  /** A window in front of the player, if there is one. */
  pane() {
    const g = this.game;
    return pick(g.world.panes.filter((p) => p.room === g.world.current && p.pos.distanceTo(g.player.eye) < 8 && g.director.seen(p.pos, 0.95)));
  }

  launch(pane = this.pane()) {
    if (!pane) return false;
    const g = this.game;
    const x = rand(-0.28, 0.28) * pane.w;
    const y = rand(-0.05, 0.25) * pane.h;
    this.group.position.copy(pane.pos);
    this.group.rotation.set(0, pane.ry, 0);
    this.group.translateZ(0.075);
    this.group.visible = true;
    this.hit = { t: 0, x, y, floor: -pane.h / 2 + 0.2, struck: false };
    this.stain.material.opacity = this.cracks.material.opacity = 0;
    g.audio.play('bats', { pos: pane.pos, volume: 0.6, rate: 0.6, ref: 3 });
    return true;
  }

  update(dt) {
    const g = this.game;
    const h = this.hit;
    if (!h) {
      this.wait -= dt;
      if (this.wait <= 0) this.wait = !g.safe && this.launch() ? rand(160, 280) : 1.5;
      return;
    }
    h.t += dt;
    const b = this.bird;
    if (h.t < 0.6) {
      // rushing the glass out of the dark
      const k = (h.t / 0.6) ** 2;
      this.bat.flap(h.t * 34);
      b.scale.setScalar(0.08 + k * 1.05);
      b.position.set(h.x + (1 - k) * 0.6, h.y + (1 - k) * 0.35, 0.09);
      b.rotation.z = Math.sin(h.t * 18) * 0.1;
      return;
    }
    if (!h.struck) {
      h.struck = true;
      const at = this.group.position;
      g.audio.play('thud', { pos: at, volume: 1.4, rate: 1.25, ref: 5 });
      g.audio.play('glass_break', { pos: at, volume: 0.55, rate: 1.4, ref: 4 });
      g.audio.play('squelch', { pos: at, volume: 0.8, delay: 0.08, ref: 3 });
      g.weather.strike(0.6);
      g.player.addShake(0.45);
      g.hud.message(pick(['A bat. It broke its neck on the glass.', 'Even the bats want in.', 'Just a bat… just a bat.']), 'phew');
      this.bat.flap(2.4);
      this.stain.position.set(h.x, h.y, 0);
      this.cracks.position.set(h.x, h.y, 0.002);
      this.cracks.material.opacity = 1;
      this.stain.material.opacity = 0.6;
    }
    // it slides down, leaving a smear
    const s = h.t - 0.6;
    const fall = Math.max(0, s - 0.35) ** 2 * 0.5;
    b.position.set(h.x, Math.max(h.floor, h.y - s * 0.05 - fall), 0.09);
    if (s < 0.5) this.bat.flap(2.4 + Math.sin(s * 50) * (0.5 - s));
    b.rotation.z = Math.min(1.9, s * 1.4);
    b.visible = b.position.y > h.floor || s < 3;
    this.stain.scale.y = 1 + clamp(s * 0.25, 0, 0.8);
    this.stain.position.y = h.y - clamp(s * 0.08, 0, 0.25);
    if (h.t > 14) {
      this.stain.material.opacity = this.cracks.material.opacity = clamp((18 - h.t) / 4, 0, 1) * 0.9;
      if (h.t > 18) {
        this.group.visible = false;
        b.visible = true;
        this.hit = null;
      }
    }
  }
}
