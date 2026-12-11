/** The storm outside: rain on glass, swaying trees, lightning. One shader for every window. */
import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { randRange, rand } from '../core/utils.js';
import { settings } from '../core/settings.js';
import { SKY_GLSL, groundsStrip } from './outdoors.js';

let strips = null;

export class Weather {
  constructor(scene, audio, events) {
    this.audio = audio;
    this.events = events;
    this.flash = 0;
    this.next = randRange(CONFIG.weather.lightningEvery);
    this.sequence = [];
    this.time = 0;

    strips ||= [0, 1, 2].map(groundsStrip);
    this.windowMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 }, uFlash: { value: 0 }, uTint: { value: new THREE.Color(1, 1, 1) },
        uFar: { value: strips[0] }, uMid: { value: strips[1] }, uNear: { value: strips[2] },
      },
      vertexShader: /* glsl */ `
        varying vec2 vPane; varying vec3 vW; varying vec3 vT; varying vec3 vN;
        void main() {
          vPane = position.xy;                       // metres from the middle of the glass
          vT = normalize(mat3(modelMatrix) * vec3(1.0, 0.0, 0.0));
          vN = normalize(mat3(modelMatrix) * vec3(0.0, 0.0, 1.0));  // into the room
          vec4 w = modelMatrix * vec4(position, 1.0);
          vW = w.xyz;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: SKY_GLSL + /* glsl */ `
        uniform float uTime, uFlash; uniform vec3 uTint;
        uniform sampler2D uFar, uMid, uNear;
        varying vec2 vPane; varying vec3 vW; varying vec3 vT; varying vec3 vN;
        float rainLayer(vec2 p, float scale, float speed) {
          p *= scale;
          p.x += p.y * 0.22;
          float lane = hsh(vec2(floor(p.x), scale));
          float y = fract(p.y * 0.12 + uTime * speed + lane * 9.0);
          float thin = smoothstep(0.5, 0.0, abs(fract(p.x) - 0.5) * 4.0);
          return thin * smoothstep(0.82, 1.0, y) * step(0.4, lane);
        }
        void main() {
          vec3 ray = normalize(vW - cameraPosition);
          float out_ = max(0.06, -dot(ray, vN));
          vec2 slope = vec2(dot(ray, vT), ray.y) / out_;     // metres sideways / up per metre outwards
          float along = dot(vW, vT);                          // where on the house this window is
          float flash = uFlash;
          vec2 sky = vec2(slope.x + along * 0.004, slope.y);
          vec3 col = stormSky(sky, vec2(0.24, 0.27), uTime, flash);
          col = mix(col, vec3(0.006, 0.005, 0.009), flock(sky, uTime));
          vec3 haze = vec3(0.095, 0.095, 0.13) + flash * 0.6;

          // three depths of the grounds: woods, trees behind iron, graves
          for (int i = 0; i < 3; i++) {
            float D = i == 0 ? 42.0 : i == 1 ? 17.0 : 8.0;
            vec2 size = i == 0 ? vec2(44.0, 16.5) : i == 1 ? vec2(24.0, 9.0) : vec2(15.0, 5.6);
            vec2 p = vec2(along + slope.x * D, vW.y + slope.y * D + 1.0);
            vec2 uv = vec2(p.x / size.x, p.y / size.y);
            vec2 dx = dFdx(uv), dy = dFdy(uv);
            float a = 0.0;
            if (i == 0) a = textureGrad(uFar, uv, dx, dy).a;
            else if (i == 1) a = textureGrad(uMid, uv, dx, dy).a;
            else a = textureGrad(uNear, uv, dx, dy).a;
            if (p.y < 0.0) a = 1.0;
            else if (p.y > size.y) a = 0.0;
            vec3 ink = i == 0 ? mix(vec3(0.012), haze, 0.55) : i == 1 ? mix(vec3(0.006), haze, 0.18) : vec3(0.003, 0.003, 0.005);
            col = mix(col, ink + flash * 0.02, a);
            col = mix(col, haze, (0.3 - 0.1 * float(i)) * exp(-max(p.y - 0.2, 0.0) * 0.9) * (0.6 + 0.8 * noise(vec2(p.x * 0.25 + uTime * 0.12, float(i)))));
          }

          float rain = 0.0;
          for (int i = 0; i < 3; i++) {
            float d = 2.0 + float(i) * 4.0;
            rain += rainLayer(vec2(along + slope.x * d, vW.y + slope.y * d), 9.0 - float(i) * 2.0, 1.9 - float(i) * 0.4) * (0.11 - float(i) * 0.028);
          }
          col += rain * (1.0 + flash * 3.0) * vec3(0.6, 0.65, 0.85);

          // water on the glass itself
          vec2 g = vPane * vec2(14.0, 8.0);
          float lane = hsh(vec2(floor(g.x), 3.0 + floor(along)));
          g.y += uTime * (0.2 + lane * 1.1);
          vec2 id = floor(g), f = fract(g) - 0.5;
          float wet = step(0.88, hsh(id));
          float bead = smoothstep(0.17, 0.05, length(f * vec2(1.0, 0.8))) * wet;
          float tail = smoothstep(0.07, 0.0, abs(f.x)) * smoothstep(0.0, 0.5, f.y) * wet;
          col += (bead * 0.1 + tail * 0.04) * (1.0 + flash * 2.0) * vec3(0.6, 0.65, 0.85);

          gl_FragColor = vec4(col * uTint, 1.0);
          #include <colorspace_fragment>
        }`,
      fog: false,
    });

    this.light = new THREE.DirectionalLight(0xbcd0ff, 0);
    this.light.position.set(-6, 10, 7);
    scene.add(this.light);
  }

  strike(power = 1) {
    // a double or triple flicker, then thunder rolls in
    this.sequence = [
      [0.07, 1 * power],
      [0.09, 0.08],
      [0.06, 0.75 * power],
      [0.12, 0],
      [0.18, 0.5 * power],
    ];
    this.events.emit('lightning');
    this.audio.play('thunder', { volume: rand(0.45, 0.9), rate: rand(0.8, 1.15), delay: rand(0.25, 1.4) });
  }

  update(dt) {
    this.time += dt;
    this.next -= dt;
    if (this.next <= 0) {
      this.next = randRange(CONFIG.weather.lightningEvery);
      this.strike();
    }
    let target = 0;
    const step = this.sequence[0];
    if (step) {
      target = step[1];
      step[0] -= dt;
      if (step[0] <= 0) this.sequence.shift();
    }
    if (settings.reduceFlash) target = Math.min(target, 0.25);
    this.flash += (target - this.flash) * Math.min(1, dt * (target > this.flash ? 40 : 9));
    this.windowMaterial.uniforms.uTime.value = this.time;
    this.windowMaterial.uniforms.uFlash.value = this.flash;
    this.light.intensity = this.flash * 1.5;
  }

  get isFlashing() {
    return this.flash > 0.18;
  }

  dispose() {
    this.windowMaterial.dispose();
  }
}
