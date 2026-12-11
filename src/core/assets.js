/**
 * Optional drop-in files. Anything missing is generated in code.
 *   public/assets/ghosts/ghost_*.png     ghost sprites / jump scare faces
 *   public/assets/audio/<name>.ogg       sound overrides
 *   public/assets/textures/<name>.jpg    texture overrides (see world/textures.js names)
 *   public/assets/models/<name>.glb      model overrides (skull, cat)
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import manifest from 'virtual:asset-manifest';
import { proceduralGhost, proceduralFace, proceduralDoll } from '../world/textures.js';

export const assetUrl = (p) => `./assets/${p}`;
export const hasAsset = (p) => manifest.includes(p);
export const findAssets = (dir) => manifest.filter((p) => p.startsWith(dir + '/'));

const loadImage = (url) =>
  new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });

const toTexture = (source) => {
  const t = new THREE.Texture(source);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
};

export const sprites = {
  bodies: {}, // role -> { texture, aspect }
  faces: [], // image URLs for full-screen scares
  doll: [], // 3 smile stages
  dollFace: null,
};
export const textureOverrides = new Map();
export const modelOverrides = new Map();

export async function loadAssets(onProgress = () => {}) {
  const ghosts = findAssets('ghosts').filter((p) => /\.(png|webp)$/i.test(p));
  const textures = findAssets('textures').filter((p) => /\.(jpe?g|png|webp)$/i.test(p));
  const models = findAssets('models').filter((p) => /\.(glb|gltf)$/i.test(p));
  const rigs = manifest.includes('puppets/rig.json') ? await (await fetch(assetUrl('puppets/rig.json'))).json() : {};
  const pieces = Object.values(rigs).reduce((n, rig) => n + Object.keys(rig.parts).length + (rig.back ? 1 : 0), 0);
  const total = ghosts.length + textures.length + models.length + pieces || 1;
  let done = 0;
  const tick = () => onProgress(++done / total);
  const piece = async (file) => {
    const img = await loadImage(assetUrl('puppets/' + file));
    tick();
    return img;
  };

  // the two jointed ghosts: she of the red dress, who owns the house, and her friend
  const puppets = Promise.all(
    Object.entries(rigs).map(async ([name, rig]) => {
      rig.images = {};
      await Promise.all(Object.entries(rig.parts).map(async ([part, p]) => (rig.images[part] = await piece(p.file))));
      if (rig.back) rig.back.image = await piece(rig.back.file);
      if (rig.back && !rig.back.image) delete rig.back;
      return [name, rig];
    }),
  );

  await Promise.all(
    ghosts.map(async (path) => {
      const img = await loadImage(assetUrl(path));
      tick();
      if (!img) return;
      const name = path.split('/').pop().replace(/\.\w+$/, '');
      const entry = { texture: toTexture(img), aspect: img.width / img.height, url: assetUrl(path) };
      if (name.startsWith('doll_rosie_')) sprites.doll[Number(name.slice(-1))] = entry;
      else if (name === 'doll_face') sprites.dollFace = entry.url;
      else if (name.includes('face')) sprites.faces.push(entry.url);
      else sprites.bodies[name.replace('ghost_', '')] = entry;
    }),
  );

  await Promise.all(
    textures.map(async (path) => {
      const img = await loadImage(assetUrl(path));
      tick();
      if (img) textureOverrides.set(path.split('/').pop().replace(/\.\w+$/, ''), img);
    }),
  );

  const gltf = new GLTFLoader();
  await Promise.all(
    models.map(async (path) => {
      try {
        const res = await gltf.loadAsync(assetUrl(path));
        modelOverrides.set(path.split('/').pop().replace(/\.\w+$/, ''), res.scene);
      } catch (err) {
        console.warn('Could not load model', path, err);
      }
      tick();
    }),
  );

  for (const [name, rig] of await puppets) {
    if (Object.values(rig.images).every(Boolean)) sprites.bodies[name] = { puppet: rig, aspect: 1 };
  }

  // Fallbacks so the game always has a ghost and a doll.
  const anyBody = Object.values(sprites.bodies).find((b) => b.texture) || (() => {
    const c = proceduralGhost();
    return { texture: toTexture(c), aspect: c.width / c.height, url: c.toDataURL() };
  })();
  for (const role of ['stand', 'lunge', 'float', 'crawl']) sprites.bodies[role] ||= anyBody;
  for (const role of ['red', 'seated', 'jeans']) sprites.bodies[role] ||= anyBody;
  // the owner of the house gets the most screen time
  const hers = sprites.faces.filter((u) => /_red\.\w+$/.test(u));
  sprites.faces.push(...hers, ...hers, ...hers);
  if (!sprites.faces.length) sprites.faces.push(proceduralFace().toDataURL());
  for (let i = 0; i < 3; i++) {
    if (sprites.doll[i]) continue;
    const c = proceduralDoll(i);
    sprites.doll[i] = { texture: toTexture(c), aspect: c.width / c.height, url: c.toDataURL() };
  }
  sprites.dollFace ||= sprites.doll[2].url;
  onProgress(1);
}
