/**
 * What you hold is drawn unlit: it sits centimetres from your own light
 * sources, which would otherwise burn it pure white.
 */
import * as THREE from 'three';

let mats = null;
export function viewMaterials() {
  mats ||= Object.fromEntries(
    Object.entries({ metal: 0x14120f, metalLight: 0x262320, skin: 0x2e1d16, sleeve: 0x100a0c, wax: 0x8a7650, brass: 0x3a2a10 }).map(([k, color]) => [
      k,
      new THREE.MeshBasicMaterial({ color, fog: false }),
    ]),
  );
  return mats;
}
