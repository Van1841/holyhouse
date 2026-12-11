/**
 * Every texture in the game, painted on canvas at load time.
 * Drop public/assets/textures/<name>.jpg to override any of the tiling ones.
 */
import * as THREE from 'three';
import { mulberry32 } from '../core/utils.js';
import { textureOverrides } from '../core/assets.js';

const cache = new Map();

export function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

function texture(name, w, h, paint, { repeat = true, srgb = true } = {}) {
  if (cache.has(name)) return cache.get(name);
  let source = textureOverrides.get(name);
  if (!source) {
    const [c, g] = canvas(w, h);
    let seed = 7;
    for (const ch of name) seed = (seed * 31 + ch.charCodeAt(0)) | 0;
    paint(g, w, h, mulberry32(seed));
    source = c;
  }
  const t = new THREE.Texture(source);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  t.needsUpdate = true;
  cache.set(name, t);
  return t;
}

/* ---------- painting helpers ---------- */
function speckle(g, w, h, r, count, colors, size = 2) {
  for (let i = 0; i < count; i++) {
    g.fillStyle = colors[(r() * colors.length) | 0];
    g.fillRect(r() * w, r() * h, 1 + r() * size, 1 + r() * size);
  }
}

/** Soft round stain, wrapped so tiling textures have no seams. */
function stain(g, w, h, x, y, rad, color, alpha) {
  for (const dx of [-w, 0, w]) {
    for (const dy of [-h, 0, h]) {
      const grd = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, rad);
      grd.addColorStop(0, `rgba(${color},${alpha})`);
      grd.addColorStop(0.7, `rgba(${color},${alpha * 0.6})`);
      grd.addColorStop(1, `rgba(${color},0)`);
      g.fillStyle = grd;
      g.fillRect(x + dx - rad, y + dy - rad, rad * 2, rad * 2);
    }
  }
}

function crack(g, r, x, y, len, angle, width = 1.2) {
  g.lineWidth = width;
  g.beginPath();
  g.moveTo(x, y);
  for (let i = 0; i < len; i++) {
    angle += (r() - 0.5) * 0.9;
    x += Math.cos(angle) * 6;
    y += Math.sin(angle) * 6;
    g.lineTo(x, y);
  }
  g.stroke();
}

/** Irregular blob path (blood splats, peeling paint). */
function blob(g, r, x, y, rad, points = 14, jag = 0.5) {
  const pts = [];
  for (let i = 0; i < points; i++) {
    const a = (i / points) * Math.PI * 2;
    const d = rad * (1 - jag / 2 + r() * jag);
    pts.push([x + Math.cos(a) * d, y + Math.sin(a) * d]);
  }
  g.beginPath();
  g.moveTo((pts[0][0] + pts[points - 1][0]) / 2, (pts[0][1] + pts[points - 1][1]) / 2);
  for (let i = 0; i < points; i++) {
    const p = pts[i];
    const n = pts[(i + 1) % points];
    g.quadraticCurveTo(p[0], p[1], (p[0] + n[0]) / 2, (p[1] + n[1]) / 2);
  }
  g.fill();
}

/* ---------- tiling surfaces ---------- */
function paintWallpaper(base, motif, stripe) {
  return (g, w, h, r) => {
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 64) {
      g.fillStyle = stripe;
      g.fillRect(x, 0, 22, h);
      g.fillStyle = 'rgba(0,0,0,0.18)';
      g.fillRect(x + 22, 0, 2, h);
    }
    // damask motif
    g.fillStyle = motif;
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col < 5; col++) {
        const x = col * 128 + (row % 2) * 64 - 20;
        const y = row * 112 - 10;
        g.save();
        g.translate(x + 40, y + 50);
        for (const s of [1, -1]) {
          g.save();
          g.scale(s, 1);
          g.beginPath();
          g.moveTo(0, -34);
          g.bezierCurveTo(22, -30, 8, -8, 26, -4);
          g.bezierCurveTo(40, 4, 22, 24, 10, 14);
          g.bezierCurveTo(18, 30, 6, 34, 0, 40);
          g.fill();
          g.restore();
        }
        g.beginPath();
        g.arc(0, -42, 5, 0, 7);
        g.fill();
        g.restore();
      }
    }
    // damp, rot and peeling
    for (let i = 0; i < 22; i++) stain(g, w, h, r() * w, r() * h, 20 + r() * 90, '18,10,4', 0.18 + r() * 0.3);
    for (let i = 0; i < 8; i++) {
      const x = r() * w;
      g.fillStyle = 'rgba(30,20,10,0.35)';
      g.fillRect(x, r() * h * 0.5, 2 + r() * 5, 60 + r() * 200);
    }
    for (let i = 0; i < 3; i++) {
      const x = r() * w;
      const y = r() * h;
      const s = 8 + r() * 30;
      g.fillStyle = 'rgba(0,0,0,0.5)';
      blob(g, r, x + 3, y + 4, s, 11, 1);
      g.fillStyle = '#453d30';
      blob(g, r, x, y, s * 0.7, 13, 1.3);
      stain(g, w, h, x, y, s, '30,22,12', 0.65);
    }
    speckle(g, w, h, r, 2600, ['rgba(0,0,0,0.3)', 'rgba(255,240,210,0.07)']);
  };
}

function paintPlanks(light, dark, plankH) {
  return (g, w, h, r) => {
    for (let y = 0; y < h; y += plankH) {
      const mix = r();
      g.fillStyle = mix < 0.5 ? light : dark;
      g.fillRect(0, y, w, plankH);
      for (let i = 0; i < 70; i++) {
        g.strokeStyle = `rgba(${r() < 0.5 ? '0,0,0' : '170,120,80'},${0.05 + r() * 0.14})`;
        g.lineWidth = 0.5 + r() * 1.5;
        const yy = y + r() * plankH;
        g.beginPath();
        g.moveTo(0, yy);
        g.bezierCurveTo(w * 0.3, yy + (r() - 0.5) * 6, w * 0.6, yy + (r() - 0.5) * 6, w, yy);
        g.stroke();
      }
      g.fillStyle = 'rgba(0,0,0,0.75)';
      g.fillRect(0, y, w, 3);
      const joint = r() * w;
      g.fillRect(joint, y, 3, plankH);
      for (const nx of [joint - 10, joint + 12]) {
        g.beginPath();
        g.arc(nx, y + plankH / 2, 2.5, 0, 7);
        g.fill();
      }
    }
    for (let i = 0; i < 18; i++) stain(g, w, h, r() * w, r() * h, 20 + r() * 80, '0,0,0', 0.2 + r() * 0.3);
    speckle(g, w, h, r, 1800, ['rgba(0,0,0,0.4)', 'rgba(210,190,160,0.12)']);
  };
}

export const tex = {
  /** Black and white checkered marble with veins. */
  marble: () =>
    texture('marble', 512, 512, (g, w, h, r) => {
      for (let y = 0; y < 4; y++) {
        for (let x = 0; x < 4; x++) {
          g.fillStyle = (x + y) % 2 ? '#1b1a1d' : '#b9b3a6';
          g.fillRect(x * 128, y * 128, 128, 128);
        }
      }
      for (let i = 0; i < 90; i++) {
        let x = r() * w;
        let y = r() * h;
        g.strokeStyle = r() < 0.5 ? 'rgba(90,84,80,0.35)' : 'rgba(210,205,196,0.18)';
        g.lineWidth = 0.5 + r() * 1.6;
        g.beginPath();
        g.moveTo(x, y);
        for (let k = 0; k < 7; k++) g.lineTo((x += (r() - 0.35) * 30), (y += (r() - 0.5) * 30));
        g.stroke();
      }
      for (let i = 0; i < 14; i++) stain(g, w, h, r() * w, r() * h, 20 + r() * 60, '42,28,16', 0.3);
    }),
  wallpaperRed: () => texture('wallpaper_red', 512, 512, paintWallpaper('#7a1f2b', 'rgba(30,2,8,0.5)', '#8c2734')),
  wallpaperGreen: () => texture('wallpaper_green', 512, 512, paintWallpaper('#1f6b52', 'rgba(2,26,18,0.5)', '#27805f')),
  wallpaperBlue: () => texture('wallpaper_blue', 512, 512, paintWallpaper('#26508f', 'rgba(4,12,34,0.5)', '#2e60a8')),
  wallpaperTeal: () => texture('wallpaper_teal', 512, 512, paintWallpaper('#17707a', 'rgba(0,28,34,0.5)', '#1d848f')),
  wallpaperPlum: () => texture('wallpaper_plum', 512, 512, paintWallpaper('#5b2d82', 'rgba(22,4,40,0.5)', '#6a3796')),
  wallpaperGold: () => texture('wallpaper_gold', 512, 512, paintWallpaper('#9a721f', 'rgba(52,32,0,0.45)', '#ae8428')),
  wallpaperPink: () => texture('wallpaper_pink', 512, 512, paintWallpaper('#a84f7c', 'rgba(70,14,44,0.45)', '#bc5f8c')),
  floorWood: () => texture('floor_wood', 512, 512, paintPlanks('#3b2718', '#2e1d12', 64)),
  darkWood: () => texture('dark_wood', 256, 256, paintPlanks('#2d1a0f', '#25140b', 128)),
  oldWood: () => texture('old_wood', 256, 256, paintPlanks('#4a3624', '#3d2c1d', 64)),
  plaster: () =>
    texture('plaster', 512, 512, (g, w, h, r) => {
      g.fillStyle = '#6a6459';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 60; i++) stain(g, w, h, r() * w, r() * h, 15 + r() * 90, r() < 0.8 ? '30,24,14' : '160,150,130', 0.12 + r() * 0.2);
      g.strokeStyle = 'rgba(15,10,6,0.6)';
      for (let i = 0; i < 9; i++) crack(g, r, r() * w, r() * h, 10 + r() * 22, r() * 7);
      speckle(g, w, h, r, 4000, ['rgba(0,0,0,0.25)', 'rgba(255,255,240,0.1)']);
    }),
  stone: () =>
    texture('stone', 512, 512, (g, w, h, r) => {
      g.fillStyle = '#141311';
      g.fillRect(0, 0, w, h);
      for (let row = 0; row < 8; row++) {
        for (let x = -(row % 2) * 50; x < w; x += 102) {
          const v = 48 + r() * 34;
          g.fillStyle = `rgb(${v},${v * 0.95},${v * 0.86})`;
          g.fillRect(x + 4, row * 64 + 4, 94, 56);
          stain(g, w, h, x + 20 + r() * 60, row * 64 + 10 + r() * 44, 30, '0,0,0', 0.35);
        }
      }
      for (let i = 0; i < 20; i++) stain(g, w, h, r() * w, r() * h, 20 + r() * 60, r() < 0.5 ? '20,40,12' : '0,0,0', 0.35);
      speckle(g, w, h, r, 5000, ['rgba(0,0,0,0.4)', 'rgba(255,255,255,0.08)']);
    }),
  tiles: () =>
    texture('kitchen_tiles', 512, 512, (g, w, h, r) => {
      for (let y = 0; y < 8; y++) {
        for (let x = 0; x < 8; x++) {
          g.fillStyle = (x + y) % 2 ? '#8a857a' : '#2b2723';
          g.fillRect(x * 64, y * 64, 64, 64);
          if (r() < 0.14) {
            g.strokeStyle = 'rgba(0,0,0,0.6)';
            crack(g, r, x * 64 + r() * 60, y * 64 + r() * 60, 8, r() * 7);
          }
        }
      }
      g.fillStyle = '#17130f';
      for (let i = 0; i <= 8; i++) {
        g.fillRect(i * 64 - 1, 0, 3, h);
        g.fillRect(0, i * 64 - 1, w, 3);
      }
      for (let i = 0; i < 40; i++) stain(g, w, h, r() * w, r() * h, 10 + r() * 60, r() < 0.15 ? '70,4,0' : '30,20,8', 0.3);
      speckle(g, w, h, r, 2000, ['rgba(0,0,0,0.35)']);
    }),
  rug: () =>
    texture('rug', 256, 512, (g, w, h, r) => {
      g.fillStyle = '#12535c';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#d6a23a';
      for (const [m, lw] of [[10, 8], [26, 2], [34, 4]]) {
        g.lineWidth = lw;
        g.strokeRect(m, -10, w - m * 2, h + 20);
      }
      g.lineWidth = 3;
      for (let y = 32; y < h; y += 128) {
        for (const s of [60, 40, 18]) {
          g.beginPath();
          g.moveTo(w / 2, y - s);
          g.lineTo(w / 2 + s * 0.8, y);
          g.lineTo(w / 2, y + s);
          g.lineTo(w / 2 - s * 0.8, y);
          g.closePath();
          g.stroke();
        }
      }
      for (let i = 0; i < 24; i++) stain(g, w, h, r() * w, r() * h, 10 + r() * 55, '0,0,0', 0.4);
      speckle(g, w, h, r, 6000, ['rgba(0,0,0,0.4)', 'rgba(220,170,100,0.14)']);
    }),
  fabric: () =>
    texture('fabric', 256, 256, (g, w, h, r) => {
      g.fillStyle = '#6a2a2a';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < w; i += 3) {
        g.fillStyle = 'rgba(0,0,0,0.2)';
        g.fillRect(i, 0, 1, h);
        g.fillRect(0, i, w, 1);
      }
      for (let i = 0; i < 20; i++) stain(g, w, h, r() * w, r() * h, 10 + r() * 50, '0,0,0', 0.35);
    }),
  brick: () =>
    texture('brick', 256, 256, (g, w, h, r) => {
      g.fillStyle = '#1a1210';
      g.fillRect(0, 0, w, h);
      for (let row = 0; row < 8; row++) {
        for (let x = -(row % 2) * 32; x < w; x += 64) {
          const v = 50 + r() * 40;
          g.fillStyle = `rgb(${v + 22},${v * 0.55},${v * 0.42})`;
          g.fillRect(x + 2, row * 32 + 2, 60, 28);
        }
      }
      for (let i = 0; i < 16; i++) stain(g, w, h, r() * w, r() * h, 20 + r() * 50, '0,0,0', 0.5);
    }),
  books: () =>
    texture('books', 512, 128, (g, w, h, r) => {
      g.fillStyle = '#0b0806';
      g.fillRect(0, 0, w, h);
      const cols = ['#5a1512', '#1f3326', '#1d2440', '#4a3216', '#2f1b2c', '#6b5a38', '#26211c'];
      let x = 0;
      while (x < w) {
        const bw = 10 + r() * 20;
        const bh = h * (0.68 + r() * 0.3);
        g.fillStyle = cols[(r() * cols.length) | 0];
        g.fillRect(x + 1, h - bh, bw - 2, bh);
        g.fillStyle = 'rgba(212,172,92,0.45)';
        g.fillRect(x + 3, h - bh + 10, bw - 6, 2);
        g.fillRect(x + 3, h - bh + 16, bw - 6, 1);
        g.fillStyle = 'rgba(0,0,0,0.45)';
        g.fillRect(x + bw - 4, h - bh, 3, bh);
        x += bw;
      }
      speckle(g, w, h, r, 900, ['rgba(0,0,0,0.4)', 'rgba(255,255,255,0.08)']);
    }),
  metal: () =>
    texture('metal', 256, 256, (g, w, h, r) => {
      g.fillStyle = '#4a4844';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 40; i++) stain(g, w, h, r() * w, r() * h, 8 + r() * 40, '110,50,14', 0.3);
      speckle(g, w, h, r, 3000, ['rgba(0,0,0,0.3)', 'rgba(255,255,255,0.1)']);
    }),
};

/* ---------- decals (transparent) ---------- */
const decal = (name, w, h, paint) => texture(name, w, h, paint, { repeat: false });
const BLOOD = ['#5e0000', '#7a0300', '#460000', '#8d0801'];

function bloodDrips(g, r, x, y, len, width) {
  g.fillRect(x - width / 2, y, width, len);
  g.beginPath();
  g.arc(x, y + len, width * 0.85, 0, 7);
  g.fill();
}

export const decals = {
  splat: (i = 0) =>
    decal('splat' + i, 256, 256, (g, w, h, r) => {
      g.fillStyle = BLOOD[i % BLOOD.length];
      blob(g, r, 128, 128, 56, 18, 0.9);
      for (let n = 0; n < 70; n++) {
        const a = r() * 7;
        const d = 50 + r() * 74;
        blob(g, r, 128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 1.5 + r() * 8 * (1 - d / 140), 7, 0.8);
      }
      g.globalCompositeOperation = 'source-atop';
      for (let n = 0; n < 10; n++) stain(g, w, h, r() * w, r() * h, 20 + r() * 40, '20,0,0', 0.55);
    }),
  hand: () =>
    decal('handprint', 256, 256, (g, w, h, r) => {
      g.fillStyle = '#6d0200';
      const finger = (x, y, len, ang, wid) => {
        g.save();
        g.translate(x, y);
        g.rotate(ang);
        g.beginPath();
        g.roundRect(-wid / 2, -len, wid, len, wid / 2);
        g.fill();
        g.restore();
      };
      blob(g, r, 128, 160, 42, 12, 0.35);
      finger(100, 138, 68, -0.34, 17);
      finger(120, 128, 82, -0.1, 18);
      finger(142, 128, 84, 0.08, 18);
      finger(161, 140, 66, 0.28, 16);
      finger(94, 178, 56, -1.15, 20);
      bloodDrips(g, r, 112, 185, 46, 7);
      bloodDrips(g, r, 148, 190, 30, 5);
      g.globalCompositeOperation = 'destination-out';
      speckle(g, w, h, r, 1100, ['rgba(0,0,0,0.9)'], 4);
    }),
  smear: () =>
    decal('smear', 512, 256, (g, w, h, r) => {
      for (let n = 0; n < 90; n++) {
        g.strokeStyle = BLOOD[(r() * 4) | 0];
        g.globalAlpha = 0.25 + r() * 0.6;
        g.lineWidth = 1 + r() * 9;
        const y = 70 + r() * 110;
        g.beginPath();
        g.moveTo(30 + r() * 60, y);
        g.bezierCurveTo(180, y - 30 + r() * 30, 330, y + r() * 40, 360 + r() * 130, y + 20 + r() * 40);
        g.stroke();
      }
      g.globalAlpha = 1;
      g.fillStyle = '#5c0000';
      blob(g, r, 70, 120, 46, 14, 0.8);
    }),
  trail: () =>
    decal('trail', 256, 512, (g, w, h, r) => {
      for (let y = 20; y < h - 20; y += 14) {
        g.fillStyle = BLOOD[(r() * 4) | 0];
        g.globalAlpha = 0.5 + r() * 0.5;
        const x = 128 + Math.sin(y / 70) * 40;
        blob(g, r, x + (r() - 0.5) * 20, y, 9 + r() * 20, 10, 0.9);
        if (r() < 0.5) blob(g, r, x + (r() - 0.5) * 140, y, 2 + r() * 5, 7, 0.8);
      }
    }),
  puddle: () =>
    decal('puddle', 256, 256, (g, w, h, r) => {
      g.fillStyle = '#3d0000';
      blob(g, r, 128, 128, 100, 16, 0.35);
      g.fillStyle = '#560200';
      blob(g, r, 122, 122, 68, 14, 0.4);
      g.fillStyle = 'rgba(255,150,140,0.22)';
      blob(g, r, 96, 96, 14, 9, 0.6);
    }),
  ceilingStain: () =>
    decal('ceiling_stain', 256, 256, (g, w, h, r) => {
      for (let i = 0; i < 30; i++) stain(g, w, h, 128 + (r() - 0.5) * 80, 128 + (r() - 0.5) * 80, 14 + r() * 40, '80,4,0', 0.5);
      g.fillStyle = '#4a0000';
      blob(g, r, 128, 128, 32, 12, 0.6);
    }),
  words: (text, size = 92) =>
    decal('words_' + text, 1024, 256, (g, w, h, r) => {
      g.font = `${size}px Nosifer, Creepster, serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      let s = size;
      while (g.measureText(text).width > w - 40) g.font = `${(s -= 4)}px Nosifer, Creepster, serif`;
      g.fillStyle = '#8a0500';
      g.fillText(text, w / 2, h * 0.4);
      const tw = g.measureText(text).width;
      for (let i = 0; i < 22; i++) bloodDrips(g, r, w / 2 - tw / 2 + r() * tw, h * 0.46, 8 + r() * h * 0.42, 2 + r() * 5);
      g.globalCompositeOperation = 'destination-out';
      speckle(g, w, h, r, 1500, ['rgba(0,0,0,0.8)'], 3);
    }),
  web: () =>
    decal('cobweb', 256, 256, (g, w, h, r) => {
      // corner web anchored top-left
      g.strokeStyle = 'rgba(220,220,225,0.55)';
      const spokes = 9;
      const ang = [];
      for (let i = 0; i < spokes; i++) ang.push((i / (spokes - 1)) * (Math.PI / 2) + (r() - 0.5) * 0.05);
      g.lineWidth = 1;
      for (const a of ang) {
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(Math.cos(a) * 250, Math.sin(a) * 250);
        g.stroke();
      }
      g.lineWidth = 0.7;
      for (let d = 24; d < 235; d += 12 + r() * 12) {
        for (let i = 0; i < spokes - 1; i++) {
          if (r() < 0.12) continue;
          const p = (a, k) => [Math.cos(a) * d * k, Math.sin(a) * d * k];
          g.beginPath();
          g.moveTo(...p(ang[i], 1));
          g.quadraticCurveTo(...p((ang[i] + ang[i + 1]) / 2, 0.86), ...p(ang[i + 1], 1));
          g.stroke();
        }
      }
    }),
  shaft: () =>
    decal('light_shaft', 128, 256, (g, w, h) => {
      const v = g.createLinearGradient(0, 0, 0, h);
      v.addColorStop(0, 'rgba(255,255,255,0.85)');
      v.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = v;
      g.fillRect(0, 0, w, h);
      g.globalCompositeOperation = 'destination-in';
      const x = g.createLinearGradient(0, 0, w, 0);
      x.addColorStop(0, 'rgba(0,0,0,0)');
      x.addColorStop(0.3, 'rgba(0,0,0,0.9)');
      x.addColorStop(0.5, 'rgba(0,0,0,0.55)');
      x.addColorStop(0.72, 'rgba(0,0,0,0.9)');
      x.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = x;
      g.fillRect(0, 0, w, h);
    }),
  glow: () =>
    decal('glow', 128, 128, (g) => {
      const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      grd.addColorStop(0, 'rgba(255,255,255,1)');
      grd.addColorStop(0.18, 'rgba(255,255,255,0.7)');
      grd.addColorStop(0.5, 'rgba(255,255,255,0.13)');
      grd.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grd;
      g.fillRect(0, 0, 128, 128);
    }),
  flame: () =>
    decal('flame', 64, 128, (g) => {
      const grd = g.createRadialGradient(32, 86, 2, 32, 74, 52);
      grd.addColorStop(0, '#fffbe8');
      grd.addColorStop(0.28, '#ffd36b');
      grd.addColorStop(0.62, 'rgba(255,106,20,0.8)');
      grd.addColorStop(1, 'rgba(255,40,0,0)');
      g.fillStyle = grd;
      g.beginPath();
      g.moveTo(32, 4);
      g.bezierCurveTo(40, 40, 58, 66, 52, 94);
      g.bezierCurveTo(46, 124, 18, 124, 12, 94);
      g.bezierCurveTo(6, 66, 26, 44, 32, 4);
      g.fill();
    }),
  flashlightCookie: () =>
    decal('cookie', 256, 256, (g, w, h, r) => {
      g.fillStyle = '#000';
      g.fillRect(0, 0, w, h);
      const grd = g.createRadialGradient(128, 128, 0, 128, 128, 128);
      grd.addColorStop(0, '#ffffff');
      grd.addColorStop(0.3, '#eeeade');
      grd.addColorStop(0.42, '#a8a498');
      grd.addColorStop(0.6, '#c8c3b4');
      grd.addColorStop(0.85, '#6a675e');
      grd.addColorStop(1, '#000000');
      g.fillStyle = grd;
      g.beginPath();
      g.arc(128, 128, 128, 0, 7);
      g.fill();
      for (let i = 0; i < 12; i++) stain(g, w, h, 60 + r() * 136, 60 + r() * 136, 8 + r() * 24, '0,0,0', 0.12);
    }),
};

/* ---------- paintings: portraits with empty eye whites (live pupils are 3D) ---------- */
export const EYES_AT = [
  [0.405, 0.372],
  [0.595, 0.372],
];

export function portrait(i = 0, bloody = false) {
  return decal(`portrait_${i}${bloody ? '_b' : ''}`, 256, 320, (g, w, h) => {
    const r = mulberry32(900 + i * 17);
    const skin = ['#a58a6c', '#9c8f7e', '#b09578', '#8f8474'][i % 4];
    const hair = ['#1c110a', '#4a453d', '#0e0b0b', '#3d2310'][i % 4];
    const man = i % 2 === 1;
    /** Soft oil-paint blob: everything is built from these. */
    const dab = (x, y, rx, ry, color, alpha = 1, blur = 6, rot = 0) => {
      g.save();
      g.globalAlpha = alpha;
      g.filter = `blur(${blur}px)`;
      g.fillStyle = color;
      g.beginPath();
      g.ellipse(x, y, rx, ry, rot, 0, 7);
      g.fill();
      g.restore();
    };
    const stroke = (pts, color, width, alpha = 1, blur = 1) => {
      g.save();
      g.globalAlpha = alpha;
      g.filter = `blur(${blur}px)`;
      g.strokeStyle = color;
      g.lineWidth = width;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(pts[0], pts[1]);
      g.quadraticCurveTo(pts[2], pts[3], pts[4], pts[5]);
      g.stroke();
      g.restore();
    };

    const bg = g.createRadialGradient(100, 110, 20, 128, 160, 240);
    bg.addColorStop(0, ['#4a3a24', '#26362e', '#3c222c', '#2e2c24'][i % 4]);
    bg.addColorStop(1, '#080503');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    for (let n = 0; n < 130; n++) dab(r() * w, r() * h, 8 + r() * 26, 3 + r() * 8, r() < 0.5 ? '#000000' : '#6a5030', 0.08, 5, r() * 3);

    // shoulders, collar, brooch
    dab(128, 330, 118, 112, ['#171010', '#220e16', '#0e141c', '#18160e'][i % 4], 1, 2);
    dab(128, 232, 40, 20, '#cdbf9f', 0.8, 4);
    dab(128, 250, 7, 10, '#7a0c06', 1, 1);
    for (const s of [-1, 1]) stroke([128 + s * 6, 262, 128 + s * 40, 230, 128 + s * 34, 214], '#d8caa8', 5, 0.6);

    // hair behind, neck, face
    dab(128, 128, man ? 62 : 76, man ? 74 : 96, hair, 1, 4);
    dab(128, 198, 21, 34, skin, 1, 3);
    dab(128, 205, 21, 14, '#1a0e08', 0.55, 7);
    dab(128, 134, 46, 64, skin, 1, 1.5);
    // modelling: light from the upper left
    dab(110, 108, 24, 20, '#e8d2ac', 0.45, 10);
    dab(106, 150, 14, 11, '#dcb896', 0.4, 8);
    dab(166, 140, 22, 62, '#160b06', 0.65, 12);
    dab(128, 192, 30, 12, '#2a170e', 0.5, 9);
    for (const s of [-1, 1]) dab(128 + s * 29, 160, 11, 17, '#3c2114', 0.45, 7); // hollow cheeks

    // hair in front, strand by strand
    for (let n = 0; n < 150; n++) {
      const s = r() < 0.5 ? -1 : 1;
      const x = 128 + s * r() * 30;
      const end = 128 + s * (44 + r() * 26);
      const down = man ? 104 + r() * 30 : 140 + r() * 90;
      stroke([x, 66 + r() * 12, end + s * 8, 74 + r() * 20, end - s * r() * 10, down], r() < 0.15 ? '#7a6a52' : hair, 0.6 + r() * 2.2, 0.8, 0.5);
    }

    // sockets, whites, lids and brows (irises are live 3D)
    for (const [k, [u, v]] of EYES_AT.entries()) {
      const ex = u * w;
      const ey = v * h;
      const s = k ? 1 : -1;
      dab(ex, ey, 19, 13, '#2a140c', 0.7, 6);
      g.save();
      g.beginPath();
      g.moveTo(ex - 13, ey);
      g.quadraticCurveTo(ex, ey - 10, ex + 13, ey);
      g.quadraticCurveTo(ex, ey + 8, ex - 13, ey);
      g.clip();
      const white = g.createRadialGradient(ex, ey, 1, ex, ey, 14);
      white.addColorStop(0, bloody ? '#b81008' : '#cfc4aa');
      white.addColorStop(1, bloody ? '#3a0200' : '#6a5844');
      g.fillStyle = white;
      g.fillRect(ex - 14, ey - 11, 28, 22);
      g.restore();
      stroke([ex - 14, ey, ex, ey - 11, ex + 14, ey], '#180a05', 2.4, 0.95, 0.4);
      stroke([ex - 12, ey + 2, ex, ey + 9, ex + 13, ey + 1], '#40241a', 1.4, 0.8, 0.6);
      stroke([ex - s * 12, ey - 15, ex, ey - 21 - r() * 3, ex + s * 16, ey - (man ? 12 : 16)], hair, man ? 4 : 2.4, 0.9, 0.8);
      stroke([ex - 12, ey + 13, ex, ey + 18, ex + 11, ey + 12], '#3a1c14', 3, 0.35, 2);
    }
    // nose
    stroke([123, 122, 121, 142, 119, 156], '#4a2616', 3, 0.55, 2);
    stroke([131, 118, 131, 140, 130, 154], '#ecd8b4', 3, 0.4, 2);
    stroke([118, 158, 126, 165, 138, 157], '#2c1409', 2.4, 0.75, 1);
    // mouth: tight lips, turned slightly the wrong way
    const lift = i === 2 ? -5 : 3;
    stroke([111, 178 + lift, 128, 174, 145, 177 + lift], '#2a0805', 2.6, 0.95, 0.5);
    stroke([114, 180 + lift * 0.6, 128, 184, 142, 179 + lift * 0.6], '#7c332a', 4.5, 0.7, 1.4);
    stroke([115, 174, 128, 170, 141, 173], '#6a2a22', 3, 0.5, 1.2);
    if (man) for (const s of [-1, 1]) stroke([128, 171, 128 + s * 14, 166, 128 + s * 25, 177], hair, 4.5, 0.85, 1);

    if (bloody) {
      for (const [u, v] of EYES_AT) {
        bloodDrips(g, r, u * w - 2, v * h + 5, 60 + r() * 60, 5);
        bloodDrips(g, r, u * w + 5, v * h + 5, 20 + r() * 30, 3);
      }
      bloodDrips(g, r, 138, 180, 50, 4);
    }
    // age: canvas weave, craquelure, brown varnish
    for (let y = 0; y < h; y += 3) {
      g.fillStyle = 'rgba(0,0,0,0.09)';
      g.fillRect(0, y, w, 1);
    }
    g.strokeStyle = 'rgba(0,0,0,0.35)';
    for (let n = 0; n < 40; n++) crack(g, r, r() * w, r() * h, 5 + r() * 11, r() * 7, 0.6);
    speckle(g, w, h, r, 3000, ['rgba(0,0,0,0.3)', 'rgba(255,225,170,0.07)']);
    g.fillStyle = 'rgba(80,45,10,0.16)';
    g.fillRect(0, 0, w, h);
  });
}

/* ---------- ouija board ---------- */
export const OUIJA = (() => {
  const letters = {};
  const rows = ['ABCDEFGHIJKLM', 'NOPQRSTUVWXYZ'];
  rows.forEach((row, ri) => {
    [...row].forEach((ch, i) => {
      const t = i / 12 - 0.5;
      letters[ch] = [0.5 + t * 0.82, (ri ? 0.6 : 0.4) + t * t * 0.34];
    });
  });
  [...'1234567890'].forEach((ch, i) => (letters[ch] = [0.2 + (i / 9) * 0.6, 0.8]));
  letters[' '] = [0.5, 0.7];
  return { letters };
})();

export function ouijaBoard() {
  return decal('ouija', 1024, 683, (g, w, h, r) => {
    const bg = g.createRadialGradient(w / 2, h / 2, 60, w / 2, h / 2, 640);
    bg.addColorStop(0, '#b98c4e');
    bg.addColorStop(1, '#4a2c12');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 160; i++) {
      g.strokeStyle = `rgba(50,24,4,${0.05 + r() * 0.2})`;
      g.lineWidth = 1 + r() * 2;
      const y = r() * h;
      g.beginPath();
      g.moveTo(0, y);
      g.bezierCurveTo(w * 0.3, y + r() * 14 - 7, w * 0.7, y + r() * 14 - 7, w, y);
      g.stroke();
    }
    g.strokeStyle = '#1c0d04';
    g.lineWidth = 10;
    g.strokeRect(20, 20, w - 40, h - 40);
    g.lineWidth = 3;
    g.strokeRect(38, 38, w - 76, h - 76);
    g.fillStyle = '#1c0d04';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = '64px "Special Elite", serif';
    for (const [ch, [x, y]] of Object.entries(OUIJA.letters)) if (ch !== ' ') g.fillText(ch, x * w, y * h);
    g.font = '58px Creepster, serif';
    g.fillText('YES', 150, 100);
    g.fillText('NO', w - 150, 100);
    g.fillText('GOOD BYE', w / 2, h - 66);
    g.font = '40px Creepster, serif';
    g.fillStyle = '#5a0a04';
    g.fillText('~ THE HOUSE SPEAKS ~', w / 2, 96);
    for (let i = 0; i < 26; i++) stain(g, w, h, r() * w, r() * h, 20 + r() * 80, '30,8,0', 0.3);
  });
}

export function textPanel(key, lines, { w = 512, h = 256, color = '#b30600', size = 64, font = 'Nosifer' } = {}) {
  return decal('panel_' + key, w, h, (g) => {
    g.font = `${size}px ${font}, serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = color;
    lines.forEach((l, i) => g.fillText(l, w / 2, h / 2 + (i - (lines.length - 1) / 2) * size * 1.35, w - 12));
  });
}

/* ---------- procedural fallbacks for ghost / face / doll ---------- */
export function proceduralGhost() {
  const [c, g] = canvas(384, 768);
  const r = mulberry32(3);
  g.fillStyle = 'rgba(190,196,192,0.9)';
  g.beginPath();
  g.moveTo(192, 140);
  g.bezierCurveTo(110, 150, 120, 330, 60, 740);
  for (let x = 60; x <= 324; x += 22) g.lineTo(x, 660 + r() * 105);
  g.bezierCurveTo(264, 330, 274, 150, 192, 140);
  g.fill();
  g.strokeStyle = '#b9bdb8';
  g.lineCap = 'round';
  for (const s of [-1, 1]) {
    g.lineWidth = 20;
    g.beginPath();
    g.moveTo(192 + s * 62, 220);
    g.quadraticCurveTo(192 + s * 150, 320, 192 + s * 110, 430);
    g.stroke();
    g.lineWidth = 6;
    for (let f = -2; f <= 2; f++) {
      g.beginPath();
      g.moveTo(192 + s * 110, 425);
      g.lineTo(192 + s * 110 + f * 14, 495 - Math.abs(f) * 8);
      g.stroke();
    }
  }
  g.drawImage(proceduralFace(), 92, 20, 200, 200);
  g.strokeStyle = '#0a0808';
  for (let i = 0; i < 150; i++) {
    const s = i % 2 ? 1 : -1;
    const x = 192 + s * (18 + r() * 48);
    g.lineWidth = 1 + r() * 3;
    g.beginPath();
    g.moveTo(192 + s * r() * 30, 45 + r() * 20);
    g.bezierCurveTo(x + s * 18, 120, x - s * 10, 220, x + (r() - 0.5) * 40, 250 + r() * 130);
    g.stroke();
  }
  return c;
}

export function proceduralFace() {
  const [c, g] = canvas(512, 512);
  const grd = g.createRadialGradient(256, 240, 60, 256, 256, 230);
  grd.addColorStop(0, '#e8e6df');
  grd.addColorStop(0.75, '#8d908a');
  grd.addColorStop(1, 'rgba(40,40,40,0)');
  g.fillStyle = grd;
  g.beginPath();
  g.ellipse(256, 256, 170, 236, 0, 0, 7);
  g.fill();
  g.fillStyle = '#050303';
  for (const x of [188, 324]) {
    g.beginPath();
    g.ellipse(x, 200, 44, 52, 0, 0, 7);
    g.fill();
  }
  g.beginPath();
  g.ellipse(256, 380, 56, 88, 0, 0, 7);
  g.fill();
  g.fillStyle = '#ff2010';
  for (const x of [188, 324]) {
    g.beginPath();
    g.arc(x, 204, 5, 0, 7);
    g.fill();
  }
  return c;
}

export function proceduralDoll(stage = 0) {
  const [c, g] = canvas(384, 512);
  g.fillStyle = '#c9bfa8';
  g.beginPath();
  g.moveTo(192, 230);
  g.lineTo(320, 470);
  g.lineTo(64, 470);
  g.closePath();
  g.fill();
  g.fillStyle = '#2a170c';
  g.beginPath();
  g.ellipse(192, 150, 110, 132, 0, 0, 7);
  g.fill();
  g.fillStyle = '#e9d8c6';
  g.beginPath();
  g.ellipse(192, 160, 82, 96, 0, 0, 7);
  g.fill();
  for (const x of [160, 224]) {
    g.fillStyle = stage > 1 ? '#0a0202' : '#f4efe6';
    g.beginPath();
    g.arc(x, 145, 18, 0, 7);
    g.fill();
    g.fillStyle = stage > 1 ? '#ff2a1a' : '#33414a';
    g.beginPath();
    g.arc(x, 147, stage > 1 ? 4 : 10, 0, 7);
    g.fill();
  }
  g.strokeStyle = '#5a0c08';
  g.lineWidth = 3 + stage * 2;
  g.beginPath();
  g.moveTo(166 - stage * 14, 206 - stage * 8);
  g.quadraticCurveTo(192, 214 + stage * 22, 218 + stage * 14, 206 - stage * 8);
  g.stroke();
  g.strokeStyle = 'rgba(30,20,16,0.7)';
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(180, 70);
  g.lineTo(196, 108);
  g.lineTo(184, 124);
  g.lineTo(214, 190);
  g.stroke();
  return c;
}
