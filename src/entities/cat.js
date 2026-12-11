/** A black cat. Harmless. Probably. */
import * as THREE from 'three';
import { modelOverrides } from '../core/assets.js';

export class Cat {
  constructor(scene, audio) {
    this.audio = audio;
    this.group = new THREE.Group();
    this.group.visible = false;
    scene.add(this.group);
    const custom = modelOverrides.get('cat');
    this.legs = [];
    if (custom) this.group.add(custom.clone(true));
    else this.build();
    this.run = null;
    this.t = 0;
  }

  build() {
    const fur = new THREE.MeshStandardMaterial({ color: 0x050405, roughness: 0.75 });
    const eye = new THREE.MeshBasicMaterial({ color: 0xd6ff3a });
    const add = (geo, mat, x, y, z, rx = 0, rz = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.rotation.set(rx, 0, rz);
      this.group.add(m);
      return m;
    };
    add(new THREE.CapsuleGeometry(0.1, 0.3, 6, 10), fur, 0, 0.26, 0, Math.PI / 2);
    add(new THREE.SphereGeometry(0.09, 12, 10), fur, 0, 0.36, 0.27);
    for (const s of [-1, 1]) {
      add(new THREE.ConeGeometry(0.035, 0.08, 4), fur, s * 0.05, 0.45, 0.27, 0, -s * 0.2);
      add(new THREE.SphereGeometry(0.014, 8, 6), eye, s * 0.035, 0.375, 0.35);
      for (const f of [0.16, -0.16]) {
        const leg = add(new THREE.CylinderGeometry(0.024, 0.02, 0.2, 6).translate(0, -0.1, 0), fur, s * 0.065, 0.21, f);
        this.legs.push({ leg, phase: (f > 0 ? 0 : Math.PI) + (s > 0 ? 0.5 : 0) });
      }
    }
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.28, -0.22), new THREE.Vector3(0, 0.36, -0.36), new THREE.Vector3(0.03, 0.52, -0.4)]);
    add(new THREE.TubeGeometry(curve, 10, 0.022, 6), fur, 0, 0, 0);
  }

  dash(from, to, speed = 6.5) {
    this.group.position.copy(from);
    this.group.lookAt(to.x, from.y, to.z);
    this.group.visible = true;
    this.run = { from: from.clone(), to: to.clone(), t: 0, dur: from.distanceTo(to) / speed };
    this.audio.play('hiss', { pos: from, volume: 0.7, ref: 2.5 });
  }

  update(dt) {
    if (!this.run) return;
    this.t += dt;
    const r = this.run;
    r.t += dt / r.dur;
    this.group.position.lerpVectors(r.from, r.to, Math.min(1, r.t));
    this.group.position.y += Math.abs(Math.sin(this.t * 14)) * 0.07;
    for (const { leg, phase } of this.legs) leg.rotation.x = Math.sin(this.t * 22 + phase) * 0.9;
    if (r.t >= 1) {
      this.run = null;
      this.group.visible = false;
    }
  }
}
