"""
Builds the spoken ghost voices and the bigger sound effects as .ogg files.

  pip install piper-tts soundfile numpy scipy
  python scripts/make_voices.py path/to/en_US-ljspeech-high.onnx

The voice model is free (rhasspy/piper-voices on Hugging Face) and trained on
LJ Speech, which is public domain. Everything after the plain speech (whisper,
demon, child, echoes) is done here. All lines and the tune are original.
"""
import sys
from pathlib import Path

import numpy as np
import soundfile as sf
from piper import PiperVoice, SynthesisConfig
from scipy.signal import butter, fftconvolve, resample_poly, sosfilt, stft, istft

OUT = Path(__file__).resolve().parent.parent / "public" / "assets" / "audio"
OUT.mkdir(parents=True, exist_ok=True)
SR = 22050
rng = np.random.default_rng(13)
voice = PiperVoice.load(sys.argv[1])


# ---------- tools ----------
def say(text, slow=1.0):
    cfg = SynthesisConfig(length_scale=slow, noise_scale=0.8, noise_w_scale=1.0)
    return np.concatenate([c.audio_float_array for c in voice.synthesize(text, cfg)]).astype(np.float64)


def norm(x, peak=0.9):
    return x * (peak / (np.max(np.abs(x)) + 1e-9))


def band(x, lo=None, hi=None, order=3):
    if lo and hi:
        sos = butter(order, [lo, hi], "bandpass", fs=SR, output="sos")
    elif lo:
        sos = butter(order, lo, "highpass", fs=SR, output="sos")
    else:
        sos = butter(order, hi, "lowpass", fs=SR, output="sos")
    return sosfilt(sos, x)


def speed(x, factor):
    """Resample: >1 is higher and shorter, <1 lower and slower."""
    return resample_poly(x, 100, int(round(100 * factor)))


def mix(*parts):
    """parts: (signal, offset_seconds, gain)"""
    n = max(int(o * SR) + len(s) for s, o, _ in parts)
    out = np.zeros(n)
    for s, o, g in parts:
        a = int(o * SR)
        out[a : a + len(s)] += s * g
    return out


def room(x, seconds=2.2, wet=0.35, tone=3200):
    """A big empty stone-and-wood room."""
    n = int(seconds * SR)
    ir = rng.standard_normal(n) * np.exp(-np.arange(n) / (seconds * SR / 5.5))
    ir = band(ir, 180, tone)
    ir[: int(0.012 * SR)] = 0
    ir /= np.sqrt(np.sum(ir**2))
    tail = fftconvolve(np.concatenate([x, np.zeros(n)]), ir)[: len(x) + n]
    dry = np.concatenate([x, np.zeros(n)])
    return dry * (1 - wet) + tail * wet * 0.9


def whisperize(x):
    """Keep the shape of the words, throw away the voice: every phase is random."""
    _, _, z = stft(x, SR, nperseg=256, noverlap=192)
    z = np.abs(z) * np.exp(2j * np.pi * rng.random(z.shape))
    _, y = istft(z, SR, nperseg=256, noverlap=192)
    return band(y, 350, 9000)


def env(n, attack, release):
    e = np.ones(n)
    a, r = int(attack * SR), int(release * SR)
    e[:a] = np.linspace(0, 1, a)
    e[-r:] *= np.linspace(1, 0, r)
    return e


def write(name, x, peak=0.9):
    x = norm(x, peak).astype(np.float32)
    fade = int(0.01 * SR)
    x[-fade:] *= np.linspace(1, 0, fade)
    with sf.SoundFile(OUT / f"{name}.ogg", "w", SR, 1, format="OGG", subtype="VORBIS") as f:
        for i in range(0, len(x), 8192):  # libsndfile dislikes one huge vorbis write
            f.write(x[i : i + 8192])
    print(f"{name:18s} {len(x) / SR:5.1f}s")


# ---------- the Watcher: whispers ----------
for i, line in enumerate(
    ["Behind you.", "I can see you.", "Don't look away.", "Come closer.", "Stay with me.", "So cold.", "Where are you going?", "You cannot leave."]
):
    w = norm(whisperize(say(line, 1.25)))
    # a reversed echo swells up just before the words arrive
    swell = norm(room(w[::-1], 1.6, 1.0))[::-1]
    start = len(swell) / SR - len(w) / SR
    write(f"voice_whisper{i}", room(mix((swell, 0, 0.35), (w, start, 1.0), (speed(w, 0.82), start + 0.09, 0.4)), 1.8, 0.3), 0.85)


# ---------- the Watcher: the deep one ----------
def demon(x):
    low = speed(x, 0.68)
    sub = speed(x, 0.5)
    y = mix((low, 0, 1.0), (sub, 0.02, 0.7), (whisperize(low), 0.05, 0.6))
    t = np.arange(len(y)) / SR
    y = np.tanh(norm(y) * 2.6) * (0.82 + 0.18 * np.sin(2 * np.pi * 31 * t))
    return room(band(y, 55, 5200), 2.6, 0.32)


for i, line in enumerate(["There you are.", "Run.", "You are mine now.", "Get out of my house.", "I found you."]):
    write(f"voice_demon{i}", demon(say(line, 1.15)), 0.95)


# ---------- the child ----------
def child(x):
    y = speed(x, 1.34)
    t = np.arange(len(y)) / SR
    y = np.interp(t + 0.0016 * np.sin(2 * np.pi * 5.2 * t), t, y)  # unsteady little voice
    return room(band(y, 300, 7500), 2.4, 0.42)


for i, line in enumerate(["Play with me.", "Mummy? Mummy, wake up.", "Rosie wants to play.", "One. Two. Three. I am coming.", "Why are you hiding?"]):
    write(f"voice_child{i}", child(say(line, 1.2)), 0.8)
write("child_laugh", child(say("Hee hee hee. Hee hee. Hee hee hee hee.", 0.8)), 0.8)


# ---------- screams ----------
def scream(f0, seconds, rough):
    n = int(seconds * SR)
    t = np.arange(n) / SR
    glide = f0 * (1 + 0.5 * np.exp(-t * 9) - 0.18 * t / seconds)
    jitter = band(rng.standard_normal(n), hi=28)
    glide *= 1 + rough * jitter / np.max(np.abs(jitter)) + 0.03 * np.sin(2 * np.pi * 11 * t)
    phase = np.cumsum(glide) / SR
    saw = sum(((phase * k) % 1) - 0.5 for k in (1, 1.007, 1.498)) + rng.standard_normal(n) * 0.35
    y = band(saw, 700, 1500, 2) * 2.2 + band(saw, 2500, 3600, 2) * 2.6 + band(saw, 4200, 7000, 2) * 0.8
    y = np.tanh(norm(y) * 4) * (0.8 + 0.2 * np.sin(2 * np.pi * 37 * t))
    return y * env(n, 0.012, seconds * 0.35)


a = scream(720, 1.7, 0.1)
write("scream", room(mix((a, 0, 1.0), (scream(1090, 1.3, 0.16), 0.05, 0.55), (speed(a, 0.55), 0.02, 0.45)), 1.8, 0.3), 0.98)
b = scream(540, 1.2, 0.2)
write("scream_close", room(mix((b, 0, 1.0), (speed(b, 1.6), 0.0, 0.6), (speed(b, 0.5), 0.0, 0.6)), 1.2, 0.22), 0.99)
write("shriek", room(scream(1250, 0.7, 0.14), 2.0, 0.4), 0.9)


# ---------- humming (original tune, 3/4 in A minor) ----------
def hum():
    notes = [(440, 1), (659.25, 1), (523.25, 1), (493.88, 2), (329.63, 1), (523.25, 1), (587.33, 1), (659.25, 1), (698.46, 2), (587.33, 1), (440, 3)]
    out, beat, at = [], 0.55, 0.0
    for f, length in notes:
        n = int(length * beat * SR * 1.08)
        t = np.arange(n) / SR
        wob = 1 + 0.012 * np.sin(2 * np.pi * 4.6 * t) * np.minimum(1, t * 3)
        ph = 2 * np.pi * np.cumsum(f * 0.5 * wob) / SR
        y = np.sin(ph) + 0.35 * np.sin(2 * ph) + 0.12 * np.sin(3 * ph)
        y += band(rng.standard_normal(n), 900, 2600) * 0.12  # breath
        out.append((y * env(n, 0.09, 0.2), at, 1.0))
        at += length * beat
    return room(band(mix(*out), hi=2600), 3.0, 0.5)


write("humming", hum(), 0.55)


# ---------- creatures and house ----------
def squeak():
    parts = []
    for i in range(5):
        n = int(rng.uniform(0.04, 0.09) * SR)
        t = np.arange(n) / SR
        f = rng.uniform(3200, 5200) * (1 + 0.25 * np.sin(np.pi * t / t[-1]))
        parts.append((np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, 0.005, 0.02), i * rng.uniform(0.09, 0.15), rng.uniform(0.5, 1)))
    return mix(*parts)


write("rat", room(squeak(), 0.6, 0.15), 0.55)


def flutter(seconds=1.6):
    parts, at = [], 0.0
    while at < seconds:
        n = int(0.05 * SR)
        parts.append((band(rng.standard_normal(n), 250, 2400) * env(n, 0.006, 0.035), at, rng.uniform(0.4, 1)))
        at += rng.uniform(0.018, 0.05)
    y = mix(*parts)
    return y * env(len(y), 0.15, 0.5)


write("bats", room(mix((flutter(), 0, 1), (squeak(), 0.2, 0.35), (squeak(), 0.8, 0.3)), 1.2, 0.2), 0.85)


def flies(seconds=5.0):
    n = int(seconds * SR)
    t = np.arange(n) / SR
    y = np.zeros(n)
    for _ in range(3):
        w = band(rng.standard_normal(n), hi=6)
        f = rng.uniform(170, 260) * (1 + 0.12 * w / np.max(np.abs(w)))
        am = band(rng.standard_normal(n), hi=2)
        y += (((np.cumsum(f) / SR) % 1) - 0.5) * (0.4 + 0.6 * np.abs(am) / np.max(np.abs(am)))
    y = band(y, 150, 3000)
    k = int(0.4 * SR)  # seamless loop
    y[:k] = y[:k] * np.linspace(0, 1, k) + y[-k:] * np.linspace(1, 0, k)
    return y[:-k]


write("flies", flies(), 0.4)


def water():
    parts = []
    for _ in range(26):
        n = int(0.12 * SR)
        t = np.arange(n) / SR
        f = rng.uniform(300, 900) * (1 + t * rng.uniform(2, 9))
        parts.append((np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.03), rng.uniform(0, 1.6), rng.uniform(0.2, 1)))
    splash = band(rng.standard_normal(int(1.2 * SR)), 300, 4000) * np.exp(-np.arange(int(1.2 * SR)) / (0.25 * SR))
    return mix((splash, 0, 0.5), *parts)


write("splash", room(water(), 1.4, 0.3), 0.8)


def gasp():
    n = int(1.1 * SR)
    t = np.arange(n) / SR
    y = band(rng.standard_normal(n), 500, 1800) * np.sin(np.pi * t / t[-1]) ** 3
    return y + band(rng.standard_normal(n), 2500, 5000) * np.sin(np.pi * t / t[-1]) ** 6 * 0.4


write("gasp", room(gasp(), 1.0, 0.25), 0.7)
