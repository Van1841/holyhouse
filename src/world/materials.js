/** Shared, cached materials. Reused across rooms and runs to keep draw calls low. */
import * as THREE from 'three';
import { tex } from './textures.js';
import { tierName } from '../core/settings.js';

const cache = new Map();

/**
 * @param uv  size in metres that one texture tile covers (world-space UVs)
 */
function surface(key, { map, color = 0xffffff, uv = 2, rough = 0.85, metal = 0, bump = 0, emissive, emissiveIntensity = 1 } = {}) {
  const k = `${key}_${tierName() === 'low' ? 'l' : 'h'}`;
  if (cache.has(k)) return cache.get(k);
  const opts = { color, map: map ? map() : null };
  if (emissive !== undefined) Object.assign(opts, { emissive, emissiveIntensity });
  let m;
  if (tierName() === 'low') m = new THREE.MeshLambertMaterial(opts);
  else {
    m = new THREE.MeshStandardMaterial({ ...opts, roughness: rough, metalness: metal });
    if (bump && map) {
      m.bumpMap = map();
      m.bumpScale = bump;
    }
  }
  m.userData.uv = map ? uv : 0;
  cache.set(k, m);
  return m;
}

export const M = {
  wallRed: () => surface('wallRed', { map: tex.wallpaperRed, uv: 2.4, rough: 0.9, bump: 0.6 }),
  wallGreen: () => surface('wallGreen', { map: tex.wallpaperGreen, uv: 2.4, rough: 0.9, bump: 0.6 }),
  wallBlue: () => surface('wallBlue', { map: tex.wallpaperBlue, uv: 2.4, rough: 0.9, bump: 0.6 }),
  wallTeal: () => surface('wallTeal', { map: tex.wallpaperTeal, uv: 2.4, rough: 0.9, bump: 0.6 }),
  wallPlum: () => surface('wallPlum', { map: tex.wallpaperPlum, uv: 2.4, rough: 0.9, bump: 0.6 }),
  wallGold: () => surface('wallGold', { map: tex.wallpaperGold, uv: 2.4, rough: 0.9, bump: 0.6 }),
  wallPink: () => surface('wallPink', { map: tex.wallpaperPink, uv: 2.4, rough: 0.9, bump: 0.6 }),
  plaster: () => surface('plaster', { map: tex.plaster, uv: 3, rough: 0.95, bump: 1 }),
  stone: () => surface('stone', { map: tex.stone, uv: 2.6, rough: 0.95, bump: 3 }),
  tiles: () => surface('tiles', { map: tex.tiles, uv: 2.2, rough: 0.45 }),
  floor: () => surface('floor', { map: tex.floorWood, uv: 2.2, rough: 0.6, bump: 1.5 }),
  wood: () => surface('wood', { map: tex.darkWood, uv: 1.1, rough: 0.55, bump: 0.8 }),
  oldWood: () => surface('oldWood', { map: tex.oldWood, uv: 1.2, rough: 0.8, bump: 1.2 }),
  ceiling: () => surface('ceiling', { map: tex.plaster, color: 0x8a8278, uv: 3.5, rough: 1 }),
  rug: () => surface('rug', { map: tex.rug, uv: 0, rough: 1 }),
  fabric: () => surface('fabric', { map: tex.fabric, uv: 1, rough: 1 }),
  fabricDark: () => surface('fabricDark', { map: tex.fabric, color: 0x666677, uv: 1, rough: 1 }),
  sheet: () => surface('sheet', { map: tex.plaster, color: 0xd8d2c4, uv: 1.5, rough: 1 }),
  brick: () => surface('brick', { map: tex.brick, uv: 1.2, rough: 0.9, bump: 2 }),
  books: () => surface('books', { map: tex.books, uv: 0, rough: 0.8 }),
  metal: () => surface('metal', { map: tex.metal, uv: 1, rough: 0.45, metal: 0.65 }),
  brass: () => surface('brass', { color: 0x8c6a2c, rough: 0.32, metal: 0.85 }),
  black: () => surface('black', { color: 0x050404, rough: 1 }),
  bone: () => surface('bone', { color: 0xc9bd9e, rough: 0.75 }),
  wax: () => surface('wax', { color: 0xe6dcc0, rough: 0.5, emissive: 0x3a2308 }),
  porcelain: () => surface('porcelain', { color: 0x8f8a80, rough: 0.3 }),
  skin: () => surface('skin', { color: 0xa9adaa, rough: 0.8 }),
  velvet: () => surface('velvet', { map: tex.fabric, color: 0x8a2a2a, uv: 1, rough: 1 }),
  marble: () => surface('marble', { map: tex.marble, color: 0x807c76, uv: 2.4, rough: 0.3 }),
  mould: () => surface('mould', { color: 0x4a5a22, rough: 0.8, emissive: 0x0a1002 }),
  rot: () => surface('rot', { color: 0x3a2412, rough: 0.45 }),
  bloodWater: () => surface('bloodWater', { color: 0x3a0200, rough: 0.05, metal: 0.25, emissive: 0x140000 }),
  red: () => surface('red', { color: 0x7a0a06, rough: 0.5, emissive: 0x200000 }),
};

const decalCache = new Map();
/** Transparent, offset-from-surface material for blood, webs and paintings. */
export function decalMaterial(texture, { opacity = 1, unlit = false, roughness = 0.35, side = THREE.FrontSide } = {}) {
  const key = `${texture.uuid}_${opacity}_${unlit}_${roughness}_${side}`;
  if (decalCache.has(key)) return decalCache.get(key);
  const base = { map: texture, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, side };
  const m = unlit ? new THREE.MeshBasicMaterial(base) : new THREE.MeshStandardMaterial({ ...base, roughness });
  decalCache.set(key, m);
  return m;
}

export function additiveMaterial(texture, color, opacity) {
  return new THREE.MeshBasicMaterial({
    map: texture,
    color,
    opacity,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    fog: false,
  });
}
