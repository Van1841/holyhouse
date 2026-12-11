/**
 * All sound, via Web Audio. Every effect is synthesised into a buffer in code;
 * public/assets/audio/<name>.ogg replaces the matching one when present.
 */
import { assetUrl, findAssets } from './assets.js';
import { rand, clamp } from './utils.js';

const TAU = Math.PI * 2;

/* ---------- tiny DSP kit ---------- */
const make = (sr, seconds, fn) => {
  const d = new Float32Array(Math.floor(sr * seconds));
  for (let i = 0; i < d.length; i++) d[i] = fn(i / sr, i);
  return d;
};
const noise = () => Math.random() * 2 - 1;
const lowpass = (sr, hz) => {
  const a = 1 - Math.exp((-TAU * hz) / sr);
  let y = 0;
  return (x) => (y += a * (x - y));
};
const highpass = (sr, hz) => {
  const lp = lowpass(sr, hz);
  return (x) => x - lp(x);
};
/** Two-pole resonator: formants, creaks, wind whistles. */
const resonator = (sr, q) => {
  let y1 = 0;
  let y2 = 0;
  return (x, hz) => {
    const r = Math.exp((-Math.PI * hz) / (q * sr));
    const y = x * (1 - r) + 2 * r * Math.cos((TAU * hz) / sr) * y1 - r * r * y2;
    y2 = y1;
    y1 = y;
    return y;
  };
};
const env = (t, attack, decay) => (t < attack ? t / attack : Math.exp(-(t - attack) / decay));
const normalise = (d, peak = 0.9) => {
  let m = 0;
  for (const v of d) m = Math.max(m, Math.abs(v));
  if (m > 0) for (let i = 0; i < d.length; i++) d[i] *= peak / m;
  return d;
};
/** Crossfade the tail into the head so loops are seamless. */
const loopable = (d, sr, fade = 0.6) => {
  const n = Math.floor(sr * fade);
  const out = d.slice(0, d.length - n);
  for (let i = 0; i < n; i++) {
    const t = i / n;
    out[i] = d[i] * Math.sqrt(t) + d[d.length - n + i] * Math.sqrt(1 - t);
  }
  return out;
};

/* ---------- the sound bank ---------- */
const SYNTH = {
  /** Bones going the wrong way. */
  crack(sr) {
    const hp = highpass(sr, 900);
    const hits = [0, 0.05, 0.13, 0.16, 0.27];
    return normalise(make(sr, 0.45, (t) => hits.reduce((a, at, i) => a + (t < at ? 0 : (hp(noise()) + Math.sin(TAU * 210 * (t - at))) * env(t - at, 0.001, 0.009) * (1 - i * 0.12)), 0)), 0.85);
  },
  gunshot(sr) {
    const lp = lowpass(sr, 2600);
    return normalise(make(sr, 1.4, (t) => lp(noise()) * env(t, 0.001, 0.09) * 3 + Math.sin(TAU * 70 * t) * env(t, 0.002, 0.16) + lp(noise()) * env(t, 0.02, 0.5) * 0.35), 0.95);
  },
  dryfire(sr) {
    const hp = highpass(sr, 1800);
    return normalise(make(sr, 0.2, (t) => hp(noise()) * env(t, 0.001, 0.008) + (t < 0.07 ? 0 : hp(noise()) * env(t - 0.07, 0.001, 0.006) * 0.6)), 0.6);
  },
  /** One puff of the toy engine, and its wheels on the joints. */
  chug(sr) {
    const lp = lowpass(sr, 1500);
    const puff = (t) => (t < 0 ? 0 : lp(noise()) * env(t, 0.015, 0.05));
    return normalise(make(sr, 0.6, (t) => puff(t) + puff(t - 0.15) * 0.6 + puff(t - 0.3) * 0.85 + puff(t - 0.45) * 0.5 + Math.sin(TAU * 1900 * t) * env(t, 0.002, 0.006) * 0.5), 0.5);
  },
  whistle(sr) {
    const hp = highpass(sr, 2000);
    return normalise(make(sr, 1.1, (t) => (Math.sin(TAU * 622 * t) + Math.sin(TAU * 784 * t) * 0.8 + hp(noise()) * 0.2) * Math.min(1, t * 12) * Math.min(1, (1.1 - t) * 4)), 0.35);
  },
  /** A rocker on old boards. */
  rocker(sr) {
    const res = resonator(sr, 26);
    let phase = 0;
    return normalise(make(sr, 0.7, (t) => {
      phase += (52 + 22 * Math.sin(t * 9)) / sr;
      return res((phase % 1 < 0.08 ? 1 : 0) + noise() * 0.02, 540 + 180 * Math.sin(t * 5)) * Math.sin((Math.PI * t) / 0.7);
    }), 0.45);
  },
  /** An iron gate. */
  gate(sr) {
    const a = resonator(sr, 40);
    const b = resonator(sr, 34);
    let phase = 0;
    return normalise(make(sr, 2.2, (t) => {
      phase += (70 + 40 * Math.sin(t * 2.6)) / sr;
      const x = (phase % 1 < 0.1 ? 1 : 0) + noise() * 0.05;
      return (a(x, 1100 + 300 * Math.sin(t * 3)) + b(x, 2300)) * Math.sin((Math.PI * t) / 2.2) + (t > 1.9 ? Math.sin(TAU * 90 * t) * env(t - 1.9, 0.003, 0.08) * 8 : 0);
    }), 0.7);
  },
  /** Water drumming into a metal sink. */
  water(sr) {
    const lp = lowpass(sr, 3800);
    const hp = highpass(sr, 450);
    const res = resonator(sr, 8);
    let f = 600;
    const d = make(sr, 3.6, () => {
      if (Math.random() < 0.004) f = rand(350, 1300);
      return hp(lp(noise())) * 0.7 + res(noise(), f) * 2.2;
    });
    return normalise(loopable(d, sr, 0.3), 0.6);
  },
  /** An old record: our own little tune on a reed organ, with ankle bells. */
  gramophone(sr) {
    const beat = 0.34;
    // semitones above D, in eighths: 99 is a rest
    const tune = [0, 99, 1, 4, 5, 4, 1, 0, 4, 5, 7, 99, 8, 7, 5, 4, 7, 8, 10, 12, 10, 8, 7, 99, 5, 7, 5, 4, 1, 4, 1, 0, 12, 99, 13, 12, 10, 8, 7, 8, 7, 5, 4, 5, 4, 1, 0, 99];
    const total = tune.length * beat;
    const crackle = highpass(sr, 1500);
    const age = lowpass(sr, 3400);
    let phase = 0;
    let freq = 293.66;
    const d = make(sr, total, (t) => {
      const i = Math.min(tune.length - 1, Math.floor(t / beat));
      const u = (t % beat) / beat;
      const rest = tune[i] === 99;
      if (!rest) freq += (293.66 * 2 ** (tune[i] / 12) - freq) * 0.004;
      // a warped record: the pitch sags and swims
      phase += (freq * (1 + Math.sin(TAU * 5.2 * t) * 0.008 + Math.sin(TAU * 0.55 * t) * 0.006)) / sr;
      const reed = Math.sin(TAU * phase) + Math.sin(TAU * phase * 2) * 0.5 + Math.sin(TAU * phase * 3) * 0.28 + Math.sin(TAU * phase * 4) * 0.14;
      const lead = rest ? 0 : reed * Math.min(1, u * 14) * Math.min(1, (1 - u) * 7) * 0.5;
      const drone = (Math.sin(TAU * 146.83 * t) + Math.sin(TAU * 220 * t) * 0.6) * 0.09;
      const at = (t % (beat * 2)) / (beat * 2);
      const bells = highbell(t) * Math.exp(-at * (beat * 2) * 22) * (i % 8 < 4 ? 0.2 : 0.3);
      const drum = Math.sin(TAU * 95 * t) * Math.exp(-((t % (beat * 4)) * 16)) * 0.35;
      const dust = Math.random() < 0.0009 ? rand(-0.7, 0.7) : crackle(noise()) * 0.012;
      return age(lead + drone + bells + drum + dust);
    });
    function highbell(t) {
      return Math.sin(TAU * 3135 * t) + Math.sin(TAU * 4186 * t) * 0.7 + Math.sin(TAU * 5274 * t) * 0.5;
    }
    return normalise(d, 0.65);
  },
  rain(sr) {
    const lp = lowpass(sr, 5200);
    const hp = highpass(sr, 500);
    const low = lowpass(sr, 340);
    let drop = 0;
    const d = make(sr, 6.6, () => {
      if (Math.random() < 0.0016) drop = rand(0.4, 1);
      drop *= 0.985;
      return hp(lp(noise())) * 0.55 + low(noise()) * 0.9 + noise() * drop * 0.25;
    });
    return normalise(loopable(d, sr), 0.6);
  },
  wind(sr) {
    const a = resonator(sr, 9);
    const b = resonator(sr, 14);
    const lp = lowpass(sr, 160);
    const d = make(sr, 9.6, (t) => {
      const n = noise();
      const gust = 0.55 + 0.45 * Math.sin((TAU * t) / 4.5);
      return a(n, 330 + 160 * Math.sin((TAU * t) / 9)) * gust * 1.6 + b(n, 640 + 220 * Math.sin((TAU * t) / 3)) * gust * 0.5 + lp(n) * 0.6;
    });
    return normalise(loopable(d, sr), 0.5);
  },
  drone(sr) {
    const lp = lowpass(sr, 300);
    const d = make(sr, 12.6, (t) => {
      const swell = 0.6 + 0.4 * Math.sin((TAU * t) / 6);
      return (
        Math.sin(TAU * 41.2 * t) * 0.6 +
        Math.sin(TAU * 41.7 * t) * 0.5 +
        Math.sin(TAU * 61.7 * t) * 0.25 * swell +
        Math.sin(TAU * 87.3 * t + Math.sin(TAU * 0.25 * t) * 2) * 0.16 * (1 - swell * 0.6) +
        lp(noise()) * 0.7
      );
    });
    return normalise(loopable(d, sr), 0.5);
  },
  thunder(sr) {
    const lp = lowpass(sr, 190);
    const lp2 = lowpass(sr, 700);
    let rumble = 1;
    return normalise(
      make(sr, 4.5, (t) => {
        if (Math.random() < 0.0006) rumble = rand(0.3, 1.4);
        rumble += (0.6 - rumble) * 0.0002;
        return lp(noise()) * env(t, 0.08, 1.4) * rumble * 4 + lp2(noise()) * env(t, 0.01, 0.22) * 1.4;
      }),
    );
  },
  heartbeat(sr) {
    const thump = (t, at, f) => (t < at ? 0 : Math.sin(TAU * f * (t - at) * (1 - (t - at) * 1.6)) * env(t - at, 0.012, 0.06));
    return normalise(make(sr, 0.6, (t) => thump(t, 0, 62) + thump(t, 0.24, 52) * 0.7));
  },
  creak(sr) {
    const res = resonator(sr, 22);
    const res2 = resonator(sr, 30);
    let phase = 0;
    return normalise(
      make(sr, 1.5, (t) => {
        const f = 38 + 30 * Math.sin(t * 3.4) + 8 * Math.sin(t * 17);
        phase += f / sr;
        const pulse = (phase % 1) < 0.07 ? 1 : 0;
        const x = pulse + noise() * 0.03;
        return (res(x, 820 + 260 * Math.sin(t * 2.2)) + res2(x, 1560 + 200 * t) * 0.6) * Math.sin((Math.PI * t) / 1.5);
      }),
      0.7,
    );
  },
  knock(sr) {
    const lp = lowpass(sr, 900);
    const one = (t) => (t < 0 ? 0 : (Math.sin(TAU * 130 * t) * 0.8 + lp(noise())) * env(t, 0.002, 0.05));
    return normalise(make(sr, 1.2, (t) => one(t) + one(t - 0.3) + one(t - 0.62) * 0.8));
  },
  door_slam(sr) {
    const lp = lowpass(sr, 420);
    return normalise(
      make(sr, 1.6, (t) => Math.sin(TAU * 58 * t) * env(t, 0.003, 0.18) + lp(noise()) * env(t, 0.002, 0.12) * 3 + lp(noise()) * env(t, 0.05, 0.5) * 0.6 + noise() * env(t, 0.001, 0.012)),
      1,
    );
  },
  glass_break(sr) {
    const hp = highpass(sr, 2400);
    const shards = Array.from({ length: 46 }, () => ({ at: Math.pow(Math.random(), 2) * 1.1, f: rand(1800, 9000), d: rand(0.02, 0.16), a: rand(0.1, 0.5) }));
    const lp = lowpass(sr, 300);
    return normalise(
      make(sr, 1.8, (t) => {
        let s = hp(noise()) * env(t, 0.001, 0.14) * 1.4 + lp(noise()) * env(t, 0.003, 0.2) * 3;
        for (const p of shards) if (t > p.at && t - p.at < p.d * 6) s += Math.sin(TAU * p.f * (t - p.at)) * Math.exp(-(t - p.at) / p.d) * p.a;
        return s;
      }),
      1,
    );
  },
  scream(sr) {
    let p1 = 0;
    let p2 = 0;
    let p3 = 0;
    const f1 = resonator(sr, 4);
    const f2 = resonator(sr, 6);
    const hp = highpass(sr, 1500);
    return normalise(
      make(sr, 1.7, (t) => {
        const bend = 1 + 0.55 * Math.exp(-t * 7) + 0.035 * Math.sin(TAU * 13 * t) - t * 0.14;
        p1 += (640 * bend) / sr;
        p2 += (913 * bend) / sr;
        p3 += (1371 * bend) / sr;
        const saw = (p1 % 1) + (p2 % 1) + (p3 % 1) - 1.5;
        const x = saw + noise() * 0.8;
        const v = f1(x, 1100) * 2.4 + f2(x, 2900) * 2 + hp(noise()) * 0.28;
        return Math.tanh(v * 3) * Math.min(1, t * 60) * Math.min(1, (1.7 - t) * 2.2);
      }),
      0.95,
    );
  },
  sting(sr) {
    const freqs = [196, 207.65, 277.18, 415.3, 587.3, 622.25];
    const lp = lowpass(sr, 220);
    return normalise(
      make(sr, 2.4, (t) => {
        let s = 0;
        for (const f of freqs) s += ((t * f * (1 + 0.004 * Math.sin(TAU * 6 * t))) % 1) - 0.5;
        return Math.tanh(s * 0.9) * env(t, 0.006, 0.55) + lp(noise()) * env(t, 0.002, 0.35) * 4 + Math.sin(TAU * 38 * t) * env(t, 0.01, 0.8);
      }),
      1,
    );
  },
  whisper(sr) {
    const f1 = resonator(sr, 7);
    const f2 = resonator(sr, 10);
    const vowels = [[750, 1200], [420, 2000], [320, 800], [560, 1700], [600, 1000]];
    let v = vowels[0];
    let next = 0;
    let amp = 1;
    return normalise(
      make(sr, 2.2, (t) => {
        if (t > next) {
          next = t + rand(0.1, 0.28);
          v = vowels[(Math.random() * vowels.length) | 0];
          amp = Math.random() < 0.18 ? 0 : rand(0.4, 1);
        }
        const n = noise();
        const syl = Math.pow(Math.sin(Math.PI * clamp((next - t) / 0.28, 0, 1)), 0.7);
        return (f1(n, v[0]) + f2(n, v[1]) * 0.8 + n * 0.03) * amp * syl * Math.sin((Math.PI * t) / 2.2);
      }),
      0.7,
    );
  },
  /** Her anklets: two soft footfalls, "chan... chan", each a spill of tiny bells. */
  payal(sr) {
    const out = new Float32Array(Math.floor(sr * 1.5));
    const bell = (at, freq, amp, decay) => {
      const from = Math.floor(at * sr);
      const to = Math.min(out.length, from + Math.floor(decay * 5 * sr));
      for (let i = from; i < to; i++) {
        const t = (i - from) / sr;
        const ring = Math.sin(2 * Math.PI * freq * t) + 0.5 * Math.sin(2 * Math.PI * freq * 1.47 * t);
        out[i] += ring * amp * Math.exp(-t / decay) * Math.min(1, t * 900);
      }
    };
    for (const [step, loud] of [[0.02, 1], [0.62, 0.8]]) {
      // the little bells settle one after another
      for (let i = 0; i < 26; i++) {
        const late = Math.random() ** 2 * 0.16;
        bell(step + late, 2600 + Math.random() * 4300, loud * (0.35 + Math.random() * 0.65) * (1 - late * 4), 0.025 + Math.random() * 0.09);
      }
    }
    let peak = 0;
    for (const v of out) peak = Math.max(peak, Math.abs(v));
    for (let i = 0; i < out.length; i++) out[i] *= 0.7 / peak;
    return out;
  },
  child_laugh(sr) {
    const f1 = resonator(sr, 5);
    const f2 = resonator(sr, 7);
    let phase = 0;
    return normalise(
      make(sr, 1.9, (t) => {
        const syl = (t * 6.2) % 1;
        const k = Math.floor(t * 6.2);
        const f = 520 - k * 17 + 90 * Math.sin(Math.PI * syl);
        phase += f / sr;
        const x = ((phase % 1) - 0.5) * 2 + noise() * 0.25;
        const a = syl < 0.62 ? Math.sin((Math.PI * syl) / 0.62) : 0;
        return (f1(x, 900) + f2(x, 2600) * 0.7) * a * (1 - t / 2.1);
      }),
      0.6,
    );
  },
  hiss(sr) {
    const hp = highpass(sr, 2800);
    const r = resonator(sr, 3);
    return normalise(
      make(sr, 0.9, (t) => {
        const n = noise();
        return (hp(n) * 0.8 + r(n, 4200 - t * 1400)) * Math.min(1, t * 25) * Math.exp(-t * 2.6) * (0.8 + 0.2 * Math.sin(TAU * 34 * t));
      }),
      0.45,
    );
  },
  growl(sr) {
    const lp = lowpass(sr, 500);
    let phase = 0;
    return normalise(
      make(sr, 1.8, (t) => {
        phase += (52 + 9 * Math.sin(t * 23) + noise() * 6) / sr;
        return lp(((phase % 1) - 0.5) * 2 + noise() * 0.7) * Math.sin((Math.PI * t) / 1.8) * (0.7 + 0.3 * Math.sin(TAU * 27 * t));
      }),
      0.8,
    );
  },
  breath(sr) {
    const r = resonator(sr, 3);
    return normalise(make(sr, 1.5, (t) => r(noise(), 700 - t * 220) * Math.pow(Math.sin((Math.PI * t) / 1.5), 2)), 0.5);
  },
  step_wood(sr) {
    const lp = lowpass(sr, 520);
    return normalise(make(sr, 0.22, (t) => lp(noise()) * env(t, 0.004, 0.035) * 2 + Math.sin(TAU * 92 * t) * env(t, 0.003, 0.03) * 0.6), 0.8);
  },
  step_stone(sr) {
    const lp = lowpass(sr, 1600);
    const hp = highpass(sr, 300);
    return normalise(make(sr, 0.2, (t) => hp(lp(noise())) * env(t, 0.003, 0.03)), 0.7);
  },
  thud(sr) {
    const lp = lowpass(sr, 240);
    return normalise(make(sr, 0.9, (t) => Math.sin(TAU * 46 * t) * env(t, 0.004, 0.16) + lp(noise()) * env(t, 0.003, 0.09) * 3.5), 1);
  },
  power_down(sr) {
    let phase = 0;
    const lp = lowpass(sr, 900);
    return normalise(
      make(sr, 1.8, (t) => {
        phase += (220 * Math.exp(-t * 1.7) + 18) / sr;
        return lp(Math.sign(Math.sin(TAU * phase)) * 0.5 + noise() * 0.1) * Math.exp(-t * 1.1) + noise() * env(t, 0.001, 0.02);
      }),
      0.8,
    );
  },
  power_up(sr) {
    let phase = 0;
    return normalise(
      make(sr, 2, (t) => {
        phase += (30 + 90 * Math.min(1, t * 0.9)) / sr;
        return (Math.sin(TAU * phase) + Math.sin(TAU * phase * 2) * 0.4 + noise() * 0.05) * Math.min(1, t * 3) * Math.min(1, (2 - t) * 1.2);
      }),
      0.6,
    );
  },
  lever(sr) {
    const hit = (t, f) => (t < 0 ? 0 : (Math.sin(TAU * f * t) + Math.sin(TAU * f * 2.76 * t) * 0.5 + noise()) * env(t, 0.001, 0.05));
    return normalise(make(sr, 0.9, (t) => hit(t, 190) * 0.6 + hit(t - 0.28, 120)));
  },
  pickup(sr) {
    return normalise(make(sr, 0.5, (t) => (Math.sin(TAU * 880 * t) * env(t, 0.004, 0.1) + (t > 0.08 ? Math.sin(TAU * 1318.5 * t) * env(t - 0.08, 0.004, 0.14) : 0)) * 0.5), 0.45);
  },
  key(sr) {
    const partials = [2093, 3136, 4186, 5587];
    const jingle = (t) => (t < 0 ? 0 : partials.reduce((s, f, i) => s + Math.sin(TAU * f * t) * env(t, 0.002, 0.16 - i * 0.025), 0));
    return normalise(make(sr, 1.1, (t) => jingle(t) + jingle(t - 0.11) * 0.8 + jingle(t - 0.27) * 0.6), 0.55);
  },
  click(sr) {
    return normalise(make(sr, 0.06, (t) => noise() * env(t, 0.001, 0.008) + Math.sin(TAU * 1500 * t) * env(t, 0.001, 0.006)), 0.4);
  },
  paper(sr) {
    const hp = highpass(sr, 2200);
    return normalise(make(sr, 0.5, (t) => hp(noise()) * Math.pow(Math.sin(TAU * 7 * t), 2) * Math.sin((Math.PI * t) / 0.5)), 0.35);
  },
  scrape(sr) {
    const r = resonator(sr, 8);
    return normalise(make(sr, 0.55, (t) => r(noise() * (Math.random() < 0.4 ? 1 : 0.2), 640 + 300 * t) * Math.sin((Math.PI * t) / 0.55)), 0.4);
  },
  squelch(sr) {
    const lp = lowpass(sr, 700);
    return normalise(make(sr, 0.5, (t) => lp(noise()) * env(t, 0.004, 0.07) * 3 + Math.sin(TAU * (160 - 220 * t) * t) * env(t, 0.003, 0.05)), 0.7);
  },
  drip(sr) {
    return normalise(make(sr, 0.18, (t) => Math.sin(TAU * (700 + 2600 * t) * t) * env(t, 0.002, 0.03)), 0.5);
  },
  /** One struck string at middle C; the playback rate picks the note. */
  piano(sr) {
    const hp = highpass(sr, 900);
    // partials: [multiple, loudness, how long it rings]
    const parts = [[1, 1, 1.1], [2.003, 0.5, 0.7], [3.008, 0.28, 0.45], [4.016, 0.16, 0.3], [5.03, 0.08, 0.2], [6.05, 0.05, 0.14]];
    return normalise(
      make(sr, 2.8, (t) => {
        let s = hp(noise()) * env(t, 0.001, 0.006) * 0.35;
        for (const [m, a, d] of parts) s += Math.sin(TAU * 261.63 * m * t) * a * Math.exp(-t / d);
        return s * Math.min(1, t * 400) * Math.min(1, (2.8 - t) * 3);
      }),
      0.6,
    );
  },
  /** An original 3/4 lullaby in A minor for Rosie's music box. */
  music_box(sr) {
    const N = { E4: 329.63, A4: 440, B4: 493.88, C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, Gs4: 415.3, G5: 783.99, A5: 880 };
    const tune = [
      ['A4', 1], ['E5', 1], ['C5', 1], ['B4', 2], ['E4', 1], ['C5', 1], ['D5', 1], ['E5', 1], ['F5', 2], ['D5', 1],
      ['E5', 1], ['C5', 1], ['A4', 1], ['Gs4', 2], ['B4', 1], ['A5', 1], ['G5', 1], ['E5', 1], ['A4', 3],
    ];
    const beat = 0.36;
    const notes = [];
    let at = 0;
    for (const [n, len] of tune) {
      // each note drifts a hair out of tune: an old, tired mechanism
      notes.push({ at, f: N[n] * 2 * (1 + (Math.random() - 0.5) * 0.008) });
      at += len * beat * (1 + (Math.random() - 0.5) * 0.08);
    }
    const d = new Float32Array(Math.floor(sr * (at + 1.4)));
    for (const note of notes) {
      const start = Math.floor(note.at * sr);
      for (let i = 0; i < sr * 1.3 && start + i < d.length; i++) {
        const t = i / sr;
        d[start + i] += Math.sin(TAU * note.f * t) * Math.exp(-t / 0.42) + Math.sin(TAU * note.f * 3.01 * t) * Math.exp(-t / 0.09) * 0.35;
      }
    }
    return normalise(d, 0.45);
  },
};

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.buffers = new Map();
    this.loops = new Map();
    this.volume = 0.9;
    this.listenerPos = { x: 0, y: 0, z: 0 };
  }

  /** Must be called from a user gesture. */
  async unlock() {
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.volume;
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -12;
      comp.ratio.value = 6;
      this.master.connect(comp).connect(this.ctx.destination);
      this.world = this.ctx.createGain(); // ducked during menus
      this.buildReverb();
      this.world.connect(this.master);
      this.world.connect(this.reverb);
      this.loadFiles();
    }
    if (this.ctx.state === 'suspended') await this.ctx.resume().catch(() => {});
  }

  /** Everything in public/assets/audio, by file name. A file beats the synth of the same name. */
  firstSeconds(buffer, seconds) {
    const length = Math.min(buffer.length, Math.floor(seconds * buffer.sampleRate));
    const out = this.ctx.createBuffer(buffer.numberOfChannels, length, buffer.sampleRate);
    for (let c = 0; c < buffer.numberOfChannels; c++) out.copyToChannel(buffer.getChannelData(c).subarray(0, length), c);
    return out;
  }

  async loadFiles() {
    this.filesReady = Promise.all(
      findAssets('audio')
        .filter((p) => /\.(ogg|mp3|wav)$/i.test(p))
        .map(async (path) => {
          const name = path.split('/').pop().replace(/\.\w+$/, '');
          try {
            const data = await (await fetch(assetUrl(path))).arrayBuffer();
            const sound = await this.ctx.decodeAudioData(data);
            this.buffers.set(name, name === 'gramophone' ? this.firstSeconds(sound, 30) : sound);
          } catch (err) {
            console.warn(`${path} could not be decoded`, err);
          }
        }),
    );
    return this.filesReady;
  }

  /** The house itself: a generated impulse response everything echoes through. */
  buildReverb() {
    const sr = this.ctx.sampleRate;
    const n = Math.floor(sr * 2.4);
    const ir = this.ctx.createBuffer(2, n, sr);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      const lp = lowpass(sr, 2600);
      for (let i = Math.floor(sr * 0.018); i < n; i++) d[i] = lp(noise()) * Math.exp(-i / (sr * 0.42));
    }
    const conv = this.ctx.createConvolver();
    conv.buffer = ir;
    const wet = this.ctx.createGain();
    wet.gain.value = 0.22;
    conv.connect(wet).connect(this.master);
    this.reverb = conv;
  }

  buffer(name) {
    let b = this.buffers.get(name);
    if (!b && !SYNTH[name]) {
      // a family of takes: 'voice_demon' picks one of voice_demon0..n
      const takes = [...this.buffers.keys()].filter((k) => k.startsWith(name));
      return this.buffers.get(takes[(Math.random() * takes.length) | 0]);
    }
    if (!b) {
      const sr = 22050;
      const data = SYNTH[name](sr);
      b = this.ctx.createBuffer(1, data.length, sr);
      b.copyToChannel(data, 0);
      this.buffers.set(name, b);
    }
    return b;
  }

  /** Synthesise a few at a time so nothing hitches mid-scare. */
  async warmup(onProgress) {
    if (!this.ctx) return;
    await this.filesReady;
    const names = Object.keys(SYNTH);
    for (let i = 0; i < names.length; i++) {
      this.buffer(names[i]);
      onProgress?.((i + 1) / names.length);
      if (i % 3 === 2) await new Promise((r) => setTimeout(r, 0));
    }
  }

  setVolume(v) {
    this.volume = v;
    if (this.master) this.master.gain.value = v;
  }

  /**
   * One-shot sound. `pos` makes it 3D, `pan` (-1..1) is plain stereo.
   */
  play(name, { pos = null, volume = 1, rate = 1, pan = 0, delay = 0, loop = false, ref = 1.6, rolloff = 1.4 } = {}) {
    if (!this.ctx) return null;
    // no spoken or childlike voices: whispers are breath, demons only growl
    if (name.startsWith('voice_child') || name === 'child_laugh' || name === 'humming') return null;
    if (name.startsWith('voice_whisper')) name = 'whisper';
    else if (name.startsWith('voice_demon')) name = 'growl';
    const buffer = this.buffer(name);
    if (!buffer) return null;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = rate;
    src.loop = loop;
    const gain = this.ctx.createGain();
    gain.gain.value = volume;
    let panner = null;
    src.connect(gain);
    if (pos) {
      panner = this.ctx.createPanner();
      panner.panningModel = 'HRTF';
      panner.distanceModel = 'inverse';
      panner.refDistance = ref;
      panner.rolloffFactor = rolloff;
      this.movePanner(panner, pos);
      gain.connect(panner).connect(this.world);
    } else if (pan && this.ctx.createStereoPanner) {
      const sp = this.ctx.createStereoPanner();
      sp.pan.value = pan;
      gain.connect(sp).connect(this.world);
    } else {
      gain.connect(this.world);
    }
    src.start(this.ctx.currentTime + delay);
    return {
      src,
      gain,
      panner,
      stop: (fade = 0.2) => {
        const t = this.ctx.currentTime;
        gain.gain.setTargetAtTime(0, t, fade / 3);
        try {
          src.stop(t + fade);
        } catch {
          /* already stopped */
        }
      },
    };
  }

  /** A sound that circles the player's head. */
  orbit(name, { volume = 0.8, radius = 1.4, turns = 0.6, rate = 1 } = {}) {
    if (!this.ctx) return;
    const h = this.play(name, { pos: this.listenerPos, volume, rate, rolloff: 0.4 });
    if (!h) return;
    const start = this.ctx.currentTime;
    const dur = h.src.buffer.duration / rate;
    const a0 = rand(TAU);
    const dir = Math.random() < 0.5 ? 1 : -1;
    const step = () => {
      const t = this.ctx.currentTime - start;
      if (t > dur) return;
      const a = a0 + dir * (t / dur) * TAU * turns;
      const L = this.listenerPos;
      this.movePanner(h.panner, { x: L.x + Math.cos(a) * radius, y: L.y, z: L.z + Math.sin(a) * radius });
      requestAnimationFrame(step);
    };
    step();
  }

  movePanner(panner, p) {
    if (panner.positionX) {
      panner.positionX.value = p.x;
      panner.positionY.value = p.y;
      panner.positionZ.value = p.z;
    } else panner.setPosition(p.x, p.y, p.z);
  }

  setListener(pos, fwd) {
    if (!this.ctx) return;
    this.listenerPos = { x: pos.x, y: pos.y, z: pos.z };
    const L = this.ctx.listener;
    if (L.positionX) {
      L.positionX.value = pos.x;
      L.positionY.value = pos.y;
      L.positionZ.value = pos.z;
      L.forwardX.value = fwd.x;
      L.forwardY.value = fwd.y;
      L.forwardZ.value = fwd.z;
      L.upX.value = 0;
      L.upY.value = 1;
      L.upZ.value = 0;
    } else {
      L.setPosition(pos.x, pos.y, pos.z);
      L.setOrientation(fwd.x, fwd.y, fwd.z, 0, 1, 0);
    }
  }

  /** Named looping bed (rain, wind, drone...). */
  loop(name, volume = 1, key = name) {
    if (!this.ctx) return null;
    let l = this.loops.get(key);
    if (!l) {
      l = this.play(name, { volume: 0, loop: true });
      if (!l) return null;
      this.loops.set(key, l);
    }
    l.gain.gain.setTargetAtTime(volume, this.ctx.currentTime, 0.4);
    return l;
  }

  stopLoop(key) {
    this.loops.get(key)?.stop(0.6);
    this.loops.delete(key);
  }

  stopAll() {
    for (const key of [...this.loops.keys()]) this.stopLoop(key);
    if (!this.ctx) return;
    // cut every ringing one-shot by swapping the bus
    const old = this.world;
    this.world = this.ctx.createGain();
    this.world.connect(this.master);
    this.world.connect(this.reverb);
    old.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1);
    setTimeout(() => old.disconnect(), 800);
  }

  pause(paused) {
    if (!this.ctx) return;
    if (paused) this.ctx.suspend();
    else this.ctx.resume();
  }
}
