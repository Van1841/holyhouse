/**
 * Screen blood: splats and drips on a full-screen canvas, the death flood,
 * and the full-screen face flash.
 */
import { rand, pick } from '../core/utils.js';
import { settings } from '../core/settings.js';

const REDS = ['#7a0000', '#9b0400', '#5c0000', '#b30800'];

export class Blood {
  constructor(root) {
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'blood-canvas';
    this.face = document.createElement('div');
    this.face.className = 'face-flash';
    this.faceImg = document.createElement('img');
    this.faceImg.alt = '';
    this.face.append(this.faceImg);
    root.append(this.face, this.canvas);
    this.g = this.canvas.getContext('2d', { willReadFrequently: true });
    this.drips = [];
    this.queue = [];
    this.flood = null;
    this.alpha = 1;
    this.fading = false;
    this.faceLeft = 0;
    this.resize();
    addEventListener('resize', () => this.resize());
  }

  resize() {
    const keep = this.canvas.width ? this.g.getImageData(0, 0, this.canvas.width, this.canvas.height) : null;
    // half resolution is plenty for blood and keeps phones happy
    this.canvas.width = Math.max(1, Math.round(innerWidth * 0.6));
    this.canvas.height = Math.max(1, Math.round(innerHeight * 0.6));
    if (keep) this.g.putImageData(keep, 0, 0);
  }

  splat(x, y, r) {
    const g = this.g;
    const color = pick(REDS);
    g.fillStyle = color;
    g.shadowColor = 'rgba(40,0,0,0.8)';
    g.shadowBlur = r * 0.12;
    const blob = (cx, cy, rad, n, jag) => {
      g.beginPath();
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * Math.PI * 2;
        const d = rad * (1 - jag / 2 + Math.random() * jag);
        const px = cx + Math.cos(a) * d;
        const py = cy + Math.sin(a) * d;
        if (i) g.quadraticCurveTo(cx + Math.cos(a - Math.PI / n) * d * 1.12, cy + Math.sin(a - Math.PI / n) * d * 1.12, px, py);
        else g.moveTo(px, py);
      }
      g.fill();
    };
    blob(x, y, r, 16, 0.7);
    g.shadowBlur = 0;
    for (let i = 0; i < 26; i++) {
      const a = rand(6.3);
      const d = r * rand(1.1, 2.6);
      const px = x + Math.cos(a) * d;
      const py = y + Math.sin(a) * d;
      blob(px, py, r * rand(0.03, 0.2) * (2.9 - d / r), 8, 0.6);
      if (i % 5 === 0) {
        g.lineWidth = r * 0.07;
        g.lineCap = 'round';
        g.strokeStyle = color;
        g.beginPath();
        g.moveTo(x + Math.cos(a) * r * 0.7, y + Math.sin(a) * r * 0.7);
        g.lineTo(px, py);
        g.stroke();
      }
    }
    // wet highlight
    g.fillStyle = 'rgba(255,120,100,0.18)';
    blob(x - r * 0.3, y - r * 0.35, r * 0.18, 9, 0.5);
    for (let i = 0; i < 2 + Math.random() * 3; i++) {
      this.drips.push({ x: x + rand(-r * 0.6, r * 0.6), y: y + r * 0.4, w: r * rand(0.08, 0.2), v: rand(20, 90), left: rand(r, r * 5), color });
    }
  }

  /** A burst of blood around the edges of the view. */
  splash(count = 4) {
    this.alpha = 1;
    this.fading = true;
    this.fadeDelay = 1.6;
    const { width: w, height: h } = this.canvas;
    for (let i = 0; i < count; i++) {
      const edge = i % 4;
      const x = edge === 0 ? rand(w * 0.18) : edge === 1 ? w - rand(w * 0.18) : rand(w);
      const y = edge === 2 ? rand(h * 0.15) : edge === 3 ? h - rand(h * 0.2) : rand(h);
      this.splat(x, y, Math.min(w, h) * rand(0.06, 0.14));
    }
  }

  /** The whole screen drowns. */
  death() {
    this.clear();
    const { width: w, height: h } = this.canvas;
    const size = Math.min(w, h);
    for (let i = 0; i < 24; i++) this.queue.push({ t: i * 0.04, x: rand(w), y: rand(h), r: size * rand(0.06, 0.22) });
    // spatter on top of the flood so it never reads as flat paint
    for (let i = 0; i < 22; i++) this.queue.push({ t: 1.2 + i * 0.05, x: rand(w), y: rand(h), r: size * rand(0.03, 0.15) });
    const cols = [];
    for (let x = -10; x < w + 20; x += rand(9, 22)) {
      cols.push({ x, y: -40, v: rand(0.22, 0.95) * h, w: rand(14, 46), delay: 0.2 + rand(0.75), wob: rand(6.3), color: pick(['#6e0000', '#7c0200', '#640000', '#850500']) });
    }
    this.flood = { t: 0, cols };
  }

  clear() {
    this.g.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.drips.length = 0;
    this.queue.length = 0;
    this.flood = null;
    this.fading = false;
    this.alpha = 1;
    this.canvas.style.opacity = 1;
    this.face.classList.remove('on');
    this.faceLeft = 0;
  }

  flash(url, ms = 300) {
    this.faceImg.src = url;
    this.faceLeft = ms / 1000;
    this.face.classList.toggle('soft', settings.reduceFlash);
    this.face.classList.remove('on', 'pop', 'left', 'right');
    void this.face.offsetWidth; // restart the animation
    this.face.classList.add('on');
  }

  /** A face lunges in from an edge of the screen. */
  pop(url, side = 'up') {
    this.flash(url, 620);
    this.face.classList.remove('on');
    this.face.classList.add('pop');
    if (side !== 'up') this.face.classList.add(side);
    void this.face.offsetWidth;
    this.face.classList.add('on');
  }

  update(dt) {
    if (this.faceLeft > 0) {
      this.faceLeft -= dt;
      if (this.faceLeft <= 0) this.face.classList.remove('on');
    }
    const g = this.g;
    for (let i = this.queue.length - 1; i >= 0; i--) {
      const q = this.queue[i];
      q.t -= dt;
      if (q.t <= 0) {
        this.splat(q.x, q.y, q.r);
        this.queue.splice(i, 1);
      }
    }
    for (let i = this.drips.length - 1; i >= 0; i--) {
      const d = this.drips[i];
      const step = d.v * dt;
      g.fillStyle = d.color;
      g.beginPath();
      g.ellipse(d.x, d.y + step, d.w / 2, d.w * 0.7, 0, 0, 7);
      g.fill();
      g.fillRect(d.x - d.w * 0.35, d.y, d.w * 0.7, step + 1);
      d.y += step;
      d.left -= step;
      d.v *= 1 - dt * 0.35;
      d.w *= 1 - dt * 0.08;
      if (d.left <= 0 || d.y > this.canvas.height) this.drips.splice(i, 1);
    }
    if (this.flood) {
      const f = this.flood;
      f.t += dt;
      for (const c of f.cols) {
        if (f.t < c.delay || c.y > this.canvas.height + 60) continue;
        const from = c.y;
        c.y += c.v * dt * (1 + f.t * 0.55);
        const x = c.x + Math.sin(c.y * 0.025 + c.wob) * 3.5;
        g.strokeStyle = c.color;
        g.lineCap = 'round';
        g.lineWidth = c.w;
        g.beginPath();
        g.moveTo(c.x + Math.sin(from * 0.025 + c.wob) * 3.5, from);
        g.lineTo(x, c.y);
        g.stroke();
        // the fat leading drop with a wet glint
        g.fillStyle = c.color;
        g.beginPath();
        g.ellipse(x, c.y + c.w * 0.12, c.w * 0.58, c.w * 0.7, 0, 0, 7);
        g.fill();
        if (Math.random() < 0.18) {
          g.fillStyle = 'rgba(255,90,70,0.13)';
          g.beginPath();
          g.ellipse(x - c.w * 0.2, from, c.w * 0.07, c.w * 0.38, 0, 0, 7);
          g.fill();
        }
      }
    }
    if (this.fading && !this.flood) {
      this.fadeDelay -= dt;
      if (this.fadeDelay <= 0) {
        this.alpha -= dt * 0.55;
        this.canvas.style.opacity = Math.max(0, this.alpha);
        if (this.alpha <= 0) this.clear();
      }
    }
  }
}
