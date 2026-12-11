/** Painted night: gnarled bare trees, an iron fence, graves, black birds. */
import * as THREE from 'three';
import { mulberry32 } from '../core/utils.js';

const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

export function toTexture(c, { repeat = false } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) t.wrapS = THREE.RepeatWrapping;
  return t;
}

/** One twisted leafless tree, grown branch by branch from (x, y) upwards. */
export function paintTree(g, r, x, y, len, width, angle = -Math.PI / 2, depth = 0) {
  if (len < 5 || depth > 8) return;
  let px = x;
  let py = y;
  const steps = 4;
  for (let i = 1; i <= steps; i++) {
    angle += (r() - 0.5) * 0.45;
    const nx = px + Math.cos(angle) * (len / steps);
    const ny = py + Math.sin(angle) * (len / steps);
    g.lineWidth = Math.max(0.7, width * (1 - (i / steps) * 0.35));
    g.beginPath();
    g.moveTo(px, py);
    g.lineTo(nx, ny);
    g.stroke();
    px = nx;
    py = ny;
    if (i >= 2 && r() < 0.55) paintTree(g, r, px, py, len * (0.38 + r() * 0.24), width * 0.4, angle + (r() < 0.5 ? -1 : 1) * (0.6 + r() * 0.7), depth + 2);
  }
  const forks = depth < 2 ? 3 : 2;
  for (let i = 0; i < forks; i++) paintTree(g, r, px, py, len * (0.62 + r() * 0.18), width * 0.58, angle + (i - (forks - 1) / 2) * (0.7 + r() * 0.4), depth + 1);
}

const trees = new Map();
/** A transparent picture of one tree, for billboards. */
export function treeTexture(seed) {
  if (trees.has(seed)) return trees.get(seed);
  const c = canvas(768, 1024);
  const g = c.getContext('2d');
  const r = mulberry32(seed);
  g.strokeStyle = '#050406';
  g.lineCap = 'round';
  paintTree(g, r, 384, 1030, 270, 58);
  const t = toTexture(c);
  trees.set(seed, t);
  return t;
}

/** A strip of the grounds that repeats sideways: 0 far woods, 1 trees and fence, 2 graves. */
export function groundsStrip(depth) {
  const W = 2048;
  const H = 768;
  const c = canvas(W, H);
  const g = c.getContext('2d');
  const r = mulberry32(900 + depth * 17);
  const base = H - 90;
  g.fillStyle = g.strokeStyle = '#000';
  g.lineCap = 'round';
  // paint everything three times, shifted, so the strip joins up
  const wrap = (x, fn) => [-W, 0, W].forEach((o) => fn(x + o));

  if (depth === 0) {
    for (let i = 0; i < 150; i++) {
      const x = (i / 150) * W + r() * 14;
      const h = 70 + r() * 210;
      const seed = (r() * 1e9) | 0;
      wrap(x, (px) => paintTree(g, mulberry32(seed), px, base + 20, h * 0.4, 3 + h * 0.025));
    }
  } else if (depth === 1) {
    for (let i = 0; i < 9; i++) {
      const x = (i / 9) * W + r() * 120;
      const len = 130 + r() * 90;
      const seed = (r() * 1e9) | 0;
      wrap(x, (px) => paintTree(g, mulberry32(seed), px, base + 10, len, 17 + r() * 8));
    }
    // wrought iron
    for (let x = 0; x < W; x += 26) {
      const lean = (r() - 0.5) * 7;
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(x, base + 20);
      g.lineTo(x + lean, base - 95);
      g.stroke();
      g.beginPath();
      g.moveTo(x + lean - 7, base - 92);
      g.lineTo(x + lean, base - 116);
      g.lineTo(x + lean + 7, base - 92);
      g.fill();
    }
    g.fillRect(0, base - 78, W, 6);
    g.fillRect(0, base - 22, W, 6);
  } else {
    for (let i = 0; i < 17; i++) {
      const x = (i / 17) * W + r() * 60;
      const h = 55 + r() * 60;
      const tilt = (r() - 0.5) * 0.3;
      const cross = r() < 0.4;
      wrap(x, (px) => {
        g.save();
        g.translate(px, base + 18);
        g.rotate(tilt);
        if (cross) {
          g.fillRect(-6, -h - 20, 12, h + 20);
          g.fillRect(-26, -h + 4, 52, 11);
        } else {
          g.beginPath();
          g.moveTo(-24, 0);
          g.lineTo(-24, -h + 20);
          g.arc(0, -h + 20, 24, Math.PI, 0);
          g.lineTo(24, 0);
          g.fill();
        }
        g.restore();
      });
    }
    const seed = 77;
    wrap(W * 0.3, (px) => paintTree(g, mulberry32(seed), px, base + 30, 215, 40));
  }
  g.beginPath();
  g.moveTo(0, H);
  for (let x = 0; x <= W; x += 32) g.lineTo(x, base + 8 + Math.sin((x / W) * Math.PI * 10 + depth) * 12);
  g.lineTo(W, H);
  g.fill();
  return toTexture(c, { repeat: true });
}

const birds = [];
/** Two wing positions of a black bird. */
export function birdTextures() {
  if (birds.length) return birds;
  for (const lift of [-1, 0.55]) {
    const c = canvas(256, 192);
    const g = c.getContext('2d');
    g.translate(128, 100);
    g.fillStyle = '#060507';
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(s * 10, -6);
      g.quadraticCurveTo(s * 60, lift * 80 - 20, s * 124, lift * 70);
      for (let i = 0; i < 5; i++) g.lineTo(s * (116 - i * 20), lift * (52 - i * 9) + 22 + (i % 2 ? -7 : 8));
      g.quadraticCurveTo(s * 20, 24, s * 8, 20);
      g.fill();
    }
    g.beginPath();
    g.ellipse(0, 6, 17, 34, 0, 0, Math.PI * 2);
    g.ellipse(0, -28, 13, 14, 0, 0, Math.PI * 2);
    g.moveTo(-9, 34);
    g.lineTo(0, 74);
    g.lineTo(9, 34);
    g.fill();
    g.fillStyle = '#7a1008';
    for (const s of [-1, 1]) g.fillRect(s * 5 - 2, -31, 4, 3);
    birds.push(toTexture(c));
  }
  return birds;
}

/** GLSL shared by the windows and the title sky: noise, storm clouds, birds. */
export const SKY_GLSL = /* glsl */ `
  float hsh(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hsh(i), hsh(i + vec2(1, 0)), f.x), mix(hsh(i + vec2(0, 1)), hsh(i + 1.0), f.x), f.y);
  }
  float fbm(vec2 p) {
    float a = 0.5, s = 0.0;
    for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.03 + 7.1; a *= 0.5; }
    return s;
  }
  /* p: x sideways, y up (both per metre outwards); moon: where it hangs */
  vec3 stormSky(vec2 p, vec2 moon, float t, float flash) {
    vec3 col = mix(vec3(0.17, 0.16, 0.21), vec3(0.018, 0.018, 0.034), clamp(p.y * 1.6, 0.0, 1.0));
    float d = length(p - moon);
    col += vec3(0.36, 0.36, 0.45) * exp(-d * 4.5);
    col = mix(col, vec3(0.80, 0.80, 0.76), smoothstep(0.068, 0.058, d) * (0.85 + 0.15 * noise(p * 70.0)));
    vec2 q = vec2(p.x * 1.4 + t * 0.018, p.y * 3.2);
    float cloud = fbm(q + fbm(q * 1.7 - t * 0.01));
    float dense = smoothstep(0.42, 0.72, cloud);
    vec3 cc = mix(vec3(0.028, 0.026, 0.042), vec3(0.24, 0.23, 0.31), smoothstep(0.62, 0.9, cloud) + exp(-d * 3.5) * 0.6);
    col = mix(col, cc, dense * 0.92);
    return col + flash * vec3(0.7, 0.74, 0.95) * (0.18 + cloud * cloud);
  }
  float flock(vec2 p, float t) {
    float m = 0.0;
    for (int i = 0; i < 16; i++) {
      float k = float(i);
      float r = hsh(vec2(k, 4.0)), r2 = hsh(vec2(k, 9.0));
      float dir = r2 > 0.5 ? 1.0 : -1.0;
      float x = (fract(r + dir * t * (0.02 + 0.035 * r2)) - 0.5) * 3.4;
      float y = 0.08 + r2 * 0.5 + sin(t * (0.7 + r) + k) * 0.03;
      float s = 0.012 + 0.022 * r * r;
      vec2 q = (p - vec2(x, y)) / (s * 1.5);
      if (abs(q.x) > 1.1 || abs(q.y) > 1.1) continue;
      float flap = sin(t * (6.0 + 4.0 * r) + k * 2.0);
      float ax = abs(q.x);
      // a bent leading edge and a scalloped skin below it
      float w = q.y - flap * (0.6 * ax - 0.25 * ax * ax);
      float top = 0.07 + 0.2 * smoothstep(0.1, 0.45, ax) * (1.0 - smoothstep(0.45, 0.85, ax));
      float low = -(0.05 + 0.3 * (1.0 - ax * ax) * (0.35 + 0.65 * abs(cos(ax * 9.5))));
      float wings = step(w, top) * step(low, w) * step(ax, 1.0);
      float body = step(length(vec2(q.x * 7.0, (q.y + 0.02) * 4.0)), 1.0);
      float ears = step(abs(ax - 0.07), max(0.0, 0.035 * (1.0 - (q.y - 0.18) * 7.0))) * step(0.16, q.y) * step(q.y, 0.34);
      m = max(m, max(wings, max(body, ears)));
    }
    return m;
  }
`;
