/**
 * The scares that turn out to be nothing: a rat, bats, the cat, a toy.
 * Each one jumps at you hard, then a caption lets you breathe: it was not her.
 */
import * as THREE from 'three';
import { ratMesh } from '../world/critters.js';
import { createBat } from '../world/bats.js';
import { rand, pick } from '../core/utils.js';

const PHEW = {
  rat: ['PHEW… JUST A RAT', 'Not her. A very fat rat.'],
  bats: ['ONLY BATS. BREATHE.', 'Not her. Just bats.'],
  cat: ['OH. IT IS ONLY THE CAT.', 'Not her. The cat again.'],
  jack: ['A TOY. JUST A STUPID TOY.', 'Not her. A jack-in-the-box.'],
};

const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...extra });

function relief(game, kind) {
  game.timers.after(1.25, () => {
    if (game.state !== 'play') return;
    game.hud.phew(pick(PHEW[kind]));
    game.audio.play('gasp', { volume: 0.9 });
  });
}

/** A point `dist` ahead of the camera, offset sideways and up, in world space. */
function inFront(game, dist, side = 0, up = 0) {
  const p = game.player;
  const f = p.forward;
  const r = new THREE.Vector3(-f.z, 0, f.x).normalize();
  return p.eye.clone().addScaledVector(f, dist).addScaledVector(r, side).add(new THREE.Vector3(0, up, 0));
}

export function ratJump(d) {
  const g = d.game;
  const rat = ratMesh(2.6);
  const from = d.ahead(1.9, rand(-0.7, 0.7));
  from.y = g.player.pos.y + 0.1;
  g.scene.add(rat);
  d.sound('rat', { pos: from, volume: 1.6, ref: 4 });
  d.sound('sting', { volume: 0.55, rate: 1.4 });
  d.shake(0.8);
  g.timers.tween(
    0.55,
    (t) => {
      const to = inFront(g, 0.28, 0, -0.08);
      rat.position.lerpVectors(from, to, t * t);
      rat.position.y += Math.sin(t * Math.PI) * 0.35;
      rat.lookAt(g.player.eye);
      rat.rotateZ(t * 4);
    },
    () => {
      g.scene.remove(rat);
      d.sound('squelch', { volume: 0.5, rate: 1.5 });
    },
  );
  relief(g, 'rat');
  return true;
}

export function batSwarm(d) {
  const g = d.game;
  const flock = [];
  const start = d.ahead(4.5);
  for (let i = 0; i < 13; i++) {
    const bat = createBat();
    bat.group.scale.setScalar(rand(0.45, 0.8));
    g.scene.add(bat.group);
    flock.push({ ...bat, from: new THREE.Vector3(start.x + rand(-1, 1), g.player.eye.y + rand(-0.4, 1), start.z + rand(-1, 1)), side: rand(-0.9, 0.9), up: rand(-0.35, 0.6), delay: rand(0.35), phase: rand(6) });
  }
  d.sound('bats', { volume: 1.5 });
  d.shake(0.7);
  g.timers.tween(
    1.8,
    (t) => {
      for (const b of flock) {
        const k = Math.max(0, (t - b.delay) / (1 - b.delay));
        const through = inFront(g, -2.2, b.side * 2.2, b.up);
        b.group.position.lerpVectors(b.from, through, k);
        b.group.position.y += Math.sin(k * 14 + b.phase) * 0.09;
        b.group.lookAt(g.player.eye);
        b.flap(t * 42 + b.phase);
      }
    },
    () => {
      for (const b of flock) g.scene.remove(b.group);
    },
  );
  relief(g, 'bats');
  return true;
}

export function catLeap(d) {
  const g = d.game;
  if (d.cat.run) return false;
  const cat = d.cat.group.clone(true);
  cat.visible = true;
  cat.scale.setScalar(1.35);
  const from = d.ahead(2.1, rand(-0.8, 0.8));
  from.y = g.player.pos.y + 0.2;
  g.scene.add(cat);
  d.sound('hiss', { volume: 1.6 });
  d.sound('sting', { volume: 0.6, rate: 1.2 });
  d.shake(1);
  g.timers.tween(
    0.5,
    (t) => {
      // across your face and past your ear
      const to = inFront(g, 0.1, 0.75, -0.2);
      cat.position.lerpVectors(from, to, t);
      cat.position.y += Math.sin(t * Math.PI) * 0.7;
      cat.lookAt(g.player.eye.x, cat.position.y, g.player.eye.z);
      cat.rotateX(-0.5 + t);
    },
    () => g.scene.remove(cat),
  );
  relief(g, 'cat');
  return true;
}

export function jackBox(d) {
  const g = d.game;
  const at = d.ahead(1.4);
  if (at.distanceTo(g.player.pos) < 0.9) return false;
  const toy = new THREE.Group();
  const red = mat(0x8a1010);
  const gold = mat(0xb08820, { metalness: 0.5, roughness: 0.4 });
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), red);
  box.position.y = 0.21;
  const trim = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.06, 0.44), gold);
  trim.position.y = 0.42;
  const lid = new THREE.Group();
  lid.position.set(0, 0.45, -0.21);
  const flap = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.04, 0.44), red);
  flap.position.z = 0.21;
  lid.add(flap);
  const clown = new THREE.Group();
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.16, 18, 14), mat(0xe8e0d4, { emissive: 0x302c28 }));
  clown.add(face);
  const bits = [
    [new THREE.SphereGeometry(0.045, 10, 8), mat(0xd01010, { emissive: 0x500000 }), 0, -0.01, 0.16],
    [new THREE.SphereGeometry(0.028, 8, 6), new THREE.MeshBasicMaterial({ color: 0x000000 }), -0.062, 0.045, 0.14],
    [new THREE.SphereGeometry(0.028, 8, 6), new THREE.MeshBasicMaterial({ color: 0x000000 }), 0.062, 0.045, 0.14],
    [new THREE.TorusGeometry(0.07, 0.014, 6, 18, Math.PI), mat(0x700000), 0, -0.06, 0.143],
    [new THREE.ConeGeometry(0.1, 0.22, 12), gold, 0, 0.23, 0],
    [new THREE.SphereGeometry(0.07, 8, 6), mat(0xd06010), -0.16, 0.05, 0],
    [new THREE.SphereGeometry(0.07, 8, 6), mat(0xd06010), 0.16, 0.05, 0],
    [new THREE.ConeGeometry(0.17, 0.12, 14, 1, true), mat(0x206040, { side: THREE.DoubleSide }), 0, -0.2, 0],
  ];
  bits.forEach(([geo, m, x, y, z], i) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, z);
    if (i === 3) mesh.rotation.z = Math.PI;
    clown.add(mesh);
  });
  const spring = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 10, 8, true), new THREE.MeshBasicMaterial({ color: 0x909090, wireframe: true }));
  toy.add(box, trim, lid, clown, spring);
  toy.position.copy(at);
  toy.rotation.y = Math.atan2(g.player.pos.x - at.x, g.player.pos.z - at.z);
  g.scene.add(toy);
  clown.visible = spring.visible = false;
  d.sound('music_box', { pos: at, volume: 1, rate: 2.2 })?.stop(0.9);
  g.timers.after(0.8, () => {
    clown.visible = spring.visible = true;
    d.sound('thud', { pos: at, volume: 1.2, rate: 1.5 });
    d.sound('child_laugh', { pos: at, volume: 1.4, rate: 0.75, ref: 3 });
    d.sound('sting', { volume: 0.7 });
    d.shake(1.1);
    g.timers.tween(1.6, (t) => {
      const rise = 1.62 * (1 - Math.exp(-t * 14) * Math.cos(t * 30));
      lid.rotation.x = -Math.min(1, t * 12) * 2.2;
      clown.position.y = 0.3 + rise * 0.7;
      clown.rotation.z = Math.sin(t * 40) * 0.25 * (1 - t);
      spring.scale.y = Math.max(0.01, clown.position.y - 0.35);
      spring.position.y = 0.4 + spring.scale.y / 2;
    });
    relief(g, 'jack');
  });
  g.timers.after(14, () => g.scene.remove(toy));
  return true;
}
