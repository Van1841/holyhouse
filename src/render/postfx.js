/** Render pipeline: scene -> bloom -> tone map -> horror pass (grain, vignette, CA, fear). */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { quality } from '../core/settings.js';

const HorrorShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uVignette: { value: 1.0 },
    uGrain: { value: 0.055 },
    uAberration: { value: 0.0016 },
    uShake: { value: 0 },
    uFear: { value: 0 },
    uFlash: { value: 0 },
    uFade: { value: 0 },
    uDesat: { value: -0.14 }, // below zero: richer colour
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime, uVignette, uGrain, uAberration, uShake, uFear, uFlash, uFade, uDesat;
    varying vec2 vUv;
    float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    void main() {
      vec2 uv = vUv;
      uv += vec2(hash(vec2(uTime, 1.0)) - 0.5, hash(vec2(uTime, 2.0)) - 0.5) * uShake * 0.022;
      // fear makes the picture breathe
      uv += (uv - 0.5) * sin(uTime * 7.0) * 0.006 * uFear;
      vec2 d = uv - 0.5;
      float ab = uAberration * (1.0 + uFear * 5.0 + uShake * 9.0);
      vec3 col;
      col.r = texture2D(tDiffuse, uv + d * ab * 4.0).r;
      col.g = texture2D(tDiffuse, uv).g;
      col.b = texture2D(tDiffuse, uv - d * ab * 4.0).b;
      float lum = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(col, vec3(lum), uDesat);
      float dist = length(d * vec2(1.05, 1.0));
      float vig = smoothstep(0.86, 0.22, dist * uVignette);
      col *= mix(0.12, 1.0, vig);
      float pulse = 0.72 + 0.28 * sin(uTime * 6.5);
      col = mix(col, vec3(0.42, 0.0, 0.0) + col * 0.4, smoothstep(0.16, 0.72, dist) * uFear * pulse);
      col += (hash(gl_FragCoord.xy + fract(uTime * 7.3) * vec2(173.0, 291.0)) - 0.5) * uGrain * (1.0 + uFear);
      col += vec3(0.8, 0.85, 1.0) * uFlash;
      col *= 1.0 - uFade;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

export class PostFX {
  constructor(renderer) {
    this.renderer = renderer;
    const size = renderer.getSize(new THREE.Vector2());
    this.composer = new EffectComposer(renderer);
    this.renderPass = new RenderPass(new THREE.Scene(), new THREE.PerspectiveCamera());
    this.bloom = new UnrealBloomPass(size.clone().multiplyScalar(0.5), 0.6, 0.5, 0.78);
    this.horror = new ShaderPass(HorrorShader);
    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.composer.addPass(this.horror);
    this.u = this.horror.uniforms;
    this.applyQuality();
  }

  setView(scene, camera) {
    this.renderPass.scene = scene;
    this.renderPass.camera = camera;
  }

  applyQuality() {
    const q = quality();
    this.bloom.enabled = q.bloom > 0;
    this.bloom.strength = q.bloom;
  }

  resize(w, h, ratio) {
    this.composer.setPixelRatio(ratio);
    this.composer.setSize(w, h);
  }

  render(dt) {
    this.u.uTime.value = (this.u.uTime.value + dt) % 600;
    this.composer.render(dt);
  }
}
