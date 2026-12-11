/**
 * A ghost cut into pieces (see scripts/make_puppets.py) and hung on joints, so
 * her arms reach, her hands twitch, her head tilts and her lips really move.
 * Built in units of "one body height", standing on y = 0.
 */
import * as THREE from 'three';

const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

/** Lips: everything under the mouth line slides down and the gap goes dark. */
const MOUTH = /* glsl */ `
  uniform float uOpen, uGlow;
  uniform vec4 uMouth;
  uniform vec2 uEyeA, uEyeB, uSize;
  vec4 puppetTexel(sampler2D tex, vec2 uv) {
    vec2 px = uv * uSize;
    float dx = (px.x - uMouth.x) / uMouth.z;
    float lens = max(0.0, 1.0 - dx * dx);
    float gap = uOpen * uMouth.w * 1.9 * lens;
    float below = uMouth.y - px.y;
    float inside = 0.0;
    if (below > 0.0 && gap > 0.01) {
      if (below < gap) inside = smoothstep(0.0, 1.5, below) * smoothstep(0.0, 1.5, gap - below);
      px.y += gap * (1.0 - smoothstep(gap, gap + uMouth.w * 5.0, below));
    }
    vec4 c = texture2D(tex, px / uSize);
    return vec4(mix(c.rgb, vec3(0.045, 0.002, 0.002), inside), c.a);
  }
`;

/** Jeans and hem: the lower body steps and ripples. */
const LEGS = /* glsl */ `
  #include <begin_vertex>
  {
    float low = 1.0 - smoothstep(0.18, 0.55, position.y);
    float side = smoothstep(-0.03, 0.03, position.x);
    float sa = sin(uPhase);
    // hips roll over the planted foot and the torn hem swings after them
    float hips = smoothstep(0.1, 0.45, position.y) * (1.0 - smoothstep(0.5, 0.72, position.y));
    transformed.x += sa * uGait * (hips * 0.02 + low * 0.032 * sin(uPhase - position.y * 6.0));
    float lift = mix(max(0.0, sa), max(0.0, -sa), side) * uGait * low;
    transformed.y += lift * 0.07;
    transformed.x += (side - 0.5) * lift * 0.05;
    transformed.x += sin(position.y * 19.0 + uTime * 3.2) * 0.009 * low;
  }
`;

const textures = new Map();
function texture(img) {
  let t = textures.get(img);
  if (!t) {
    t = new THREE.Texture(img);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    t.needsUpdate = true;
    textures.set(img, t);
  }
  return t;
}

export class Puppet {
  /** `rig` from rig.json plus loaded images; `base` supplies glow and opacity. */
  constructor(rig, base) {
    this.rig = rig;
    this.base = base;
    this.group = new THREE.Group();
    const [x0, y0, x1, y1] = rig.crop;
    this.unit = y1 - y0;
    this.mid = rig.mid ?? (x0 + x1) / 2;
    this.floor = y1;
    this.uniforms = { uTime: { value: Math.random() * 20 }, uPhase: { value: 0 }, uGait: { value: 0 }, uOpen: { value: 0 } };
    this.talk = 0;
    this.open = 0;
    this.reach = 0;
    this.pose = 0;
    this.jerk = [0, 0, 0, 0];
    this.jerkIn = 1;

    const P = rig.pivot;
    this.part('body', this.group, null, 0);
    this.armL = this.joint(this.group, P.shoulderL);
    this.armR = this.joint(this.group, P.shoulderR);
    this.neck = this.joint(this.group, P.neck);
    this.part('head', this.neck, P.neck, 1);
    this.part('upperL', this.armL, P.shoulderL, 2);
    this.part('upperR', this.armR, P.shoulderR, 3);
    this.elbowL = this.joint(this.armL, P.elbowL, P.shoulderL);
    this.elbowR = this.joint(this.armR, P.elbowR, P.shoulderR);
    this.part('foreL', this.elbowL, P.elbowL, 4);
    this.part('foreR', this.elbowR, P.elbowR, 5);
  }

  at(px, py) {
    return [(px - this.mid) / this.unit, (this.floor - py) / this.unit];
  }

  joint(parent, pivot, from) {
    const j = new THREE.Group();
    const [x, y] = this.at(...pivot);
    const [fx, fy] = from ? this.at(...from) : [0, 0];
    j.position.set(x - fx, y - fy, 0);
    parent.add(j);
    return j;
  }

  part(name, parent, pivot, order) {
    const p = this.rig.parts[name];
    const geo = new THREE.PlaneGeometry(p.w / this.unit, p.h / this.unit, 12, name === 'body' ? 28 : 4);
    let [cx, cy] = this.at(p.x + p.w / 2, p.y + p.h / 2);
    if (pivot) {
      const [x, y] = this.at(...pivot);
      cx -= x;
      cy -= y;
    }
    geo.translate(cx, cy, order * 0.0015);
    const map = texture(this.rig.images[name]);
    const mat = new THREE.MeshLambertMaterial({ color: 0x9a9a9a, map, emissiveMap: map, emissive: 0xffffff, transparent: true, alphaTest: 0.03, depthWrite: false, side: THREE.DoubleSide });
    if (name === 'head') this.face(mat, p);
    if (name === 'body') {
      mat.onBeforeCompile = (s) => {
        Object.assign(s.uniforms, this.uniforms);
        s.vertexShader = 'uniform float uTime, uPhase, uGait;\n' + s.vertexShader.replace('#include <begin_vertex>', LEGS);
      };
      mat.customProgramCacheKey = () => 'puppet-body';
    }
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 3 + order * 0.01;
    mesh.onBeforeRender = () => {
      mat.opacity = this.base.opacity;
      mat.emissiveIntensity = this.base.emissiveIntensity;
    };
    parent.add(mesh);
  }

  face(mat, p) {
    const local = ([x, y]) => new THREE.Vector2(x - p.x, p.h - (y - p.y));
    const [mx, my, hw, hh] = this.rig.mouth;
    const m = local([mx, my]);
    const uniforms = {
      uMouth: { value: new THREE.Vector4(m.x, m.y, hw, hh) },
      uSize: { value: new THREE.Vector2(p.w, p.h) },
      uEyeA: { value: local(this.rig.eyes[0]) },
      uEyeB: { value: local(this.rig.eyes[1]) },
      uOpen: this.uniforms.uOpen,
      uGlow: (this.eyeGlow = { value: 0 }),
    };
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, uniforms);
      s.fragmentShader =
        MOUTH +
        s.fragmentShader
          .replace('#include <map_fragment>', 'diffuseColor *= puppetTexel(map, vMapUv);')
          .replace(
            '#include <emissivemap_fragment>',
            `vec4 em = puppetTexel(emissiveMap, vEmissiveMapUv);
             totalEmissiveRadiance *= em.rgb;
             vec2 at = vEmissiveMapUv * uSize;
             float eyes = smoothstep(9.0, 1.0, distance(at, uEyeA)) + smoothstep(9.0, 1.0, distance(at, uEyeB));
             totalEmissiveRadiance += vec3(1.0, 0.86, 0.8) * eyes * uGlow;`,
          );
    };
    mat.customProgramCacheKey = () => 'puppet-head';
  }

  /** Move her lips for this many seconds. */
  speak(seconds) {
    this.talk = Math.max(this.talk, seconds);
  }

  update(dt, speed) {
    const u = this.uniforms;
    u.uTime.value += dt;
    const t = u.uTime.value;
    u.uGait.value = damp(u.uGait.value, Math.min(1, speed / 1.1), 8, dt);
    u.uPhase.value += dt * (speed > 0.05 ? 3.4 + speed * 3.1 : 0);
    const g = u.uGait.value;
    const sa = Math.sin(u.uPhase.value);

    // lips: syllables while she talks, a slow wet mumble otherwise
    this.talk -= dt;
    let want = Math.max(0, Math.sin(t * 2.1) * Math.sin(t * 5.3)) * 0.35;
    if (this.talk > 0) want = 0.15 + Math.abs(Math.sin(t * 11)) * (0.55 + 0.45 * Math.sin(t * 3.7));
    if (this.reach > 0.5) want = 0.85 + Math.sin(t * 23) * 0.15;
    this.open = damp(this.open, want, 22, dt);
    u.uOpen.value = this.open;
    this.eyeGlow.value = 0.15 + this.reach * 0.6 + Math.max(0, Math.sin(t * 0.9)) * 0.15;

    // hands that will not stay still
    this.jerkIn -= dt;
    if (this.jerkIn <= 0) {
      this.jerkIn = 0.25 + Math.random() * 1.4;
      this.jerk[(Math.random() * 4) | 0] = (Math.random() - 0.5) * 0.5;
    }
    for (let i = 0; i < 4; i++) this.jerk[i] = damp(this.jerk[i], 0, 5, dt);

    this.pose = damp(this.pose, this.reach, 6, dt);
    const r = this.pose;
    const [aL, bL, aR, bR] = this.rig.reach;
    const claw = r * Math.sin(t * 9) * 0.12;
    // the photo holds her arms out; pull them in so they hang by her sides
    const rest = this.rig.rest || [0, 0, 0, 0];
    // arms stay low and close to her, dragging out of step, hands coming forward
    this.armL.rotation.z = rest[0] + aL * r * 0.32 + Math.sin(t * 1.3) * 0.04 + sa * g * 0.11 + this.jerk[0] * 0.25;
    this.armR.rotation.z = rest[2] + aR * r * 0.32 - Math.sin(t * 1.1 + 1) * 0.04 + sa * g * 0.11 + this.jerk[1] * 0.25;
    this.elbowL.rotation.z = rest[1] + bL * r * 0.4 + Math.sin(t * 2.2) * 0.05 + this.jerk[2] * 0.6 + claw;
    this.elbowR.rotation.z = rest[3] + bR * r * 0.4 - Math.sin(t * 1.9 + 2) * 0.05 + this.jerk[3] * 0.6 - claw;
    const grow = 1 + r * 0.14 + r * g * Math.abs(sa) * 0.05;
    this.elbowL.scale.setScalar(grow);
    this.elbowR.scale.setScalar(grow);

    const snap = Math.sin(t * 2.7) * Math.sin(t * 1.9 + 1.3) > 0.86 ? Math.sin(t * 47) * 0.09 : 0;
    // now and then her head drops sideways further than a neck can go
    const loll = Math.sin(t * 0.53) > 0.82 ? 0.55 : Math.sin(t * 0.37 + 2) > 0.9 ? -0.5 : 0;
    this.loll = damp(this.loll ?? 0, loll, 18, dt);
    this.neck.rotation.z = Math.sin(t * 0.8) * 0.09 + snap + this.loll + (this.talk > 0 ? Math.sin(t * 5) * 0.03 : 0);
    // weight shifting from step to step
    // a dragging, broken gait: one side drops much harder than the other
    this.group.rotation.z = sa * g * 0.05 + (sa > 0 ? sa * g * 0.05 : 0);
    this.group.position.y = Math.sin(t * 1.6) * 0.012 + Math.abs(Math.cos(u.uPhase.value)) * g * 0.03 - Math.max(0, sa) * g * 0.025;
  }
}
