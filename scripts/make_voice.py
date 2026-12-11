"""Coarse, low 'she is coming' voices: Windows speech, then roughened with numpy."""
import subprocess, wave, tempfile
from pathlib import Path
import numpy as np

root = Path('.')
tmp = Path(tempfile.gettempdir())
out = root / 'public/assets/audio'
SR = 22050
rng = np.random.default_rng(3)


def speak(text, path, voice='Microsoft David Desktop', rate=-3):
    script = ("Add-Type -AssemblyName System.Speech;"
              "$s=New-Object System.Speech.Synthesis.SpeechSynthesizer;"
              f"$s.SelectVoice('{voice}');$s.Rate={rate};"
              "$f=New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(22050,[System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen,[System.Speech.AudioFormat.AudioChannel]::Mono);"
              f"$s.SetOutputToWaveFile('{path}',$f);$s.Speak('{text}');$s.Dispose()")
    subprocess.run(['powershell', '-NoProfile', '-Command', script], check=True)
    w = wave.open(str(path))
    d = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
    w.close()
    loud = np.where(np.abs(d) > 0.01)[0]
    return d[loud[0]:loud[-1] + 1]


def pitch(d, k):
    """k < 1 is lower (and slower)."""
    return np.interp(np.arange(0, len(d) - 1, k), np.arange(len(d)), d)


def mix(parts, tail=0.9):
    n = max(len(p) + at for p, at, _ in parts) + int(tail * SR)
    o = np.zeros(n)
    for p, at, g in parts:
        o[at:at + len(p)] += p * g
    return o


def rough(d):
    """A throaty edge, kept light enough that every word still comes through."""
    t = np.arange(len(d)) / SR
    growl = 1 + 0.25 * np.sin(2 * np.pi * 47 * t)
    return np.tanh(d / np.max(np.abs(d)) * growl * 1.8) / np.tanh(1.8)


def breath(d):
    """A whisper that follows the loudness of the words."""
    env = np.convolve(np.abs(d), np.ones(600) / 600, 'same')
    noise = rng.standard_normal(len(d))
    noise = noise - np.convolve(noise, np.ones(6) / 6, 'same')
    return noise * env * 2.4


def echo(d):
    o = d.copy()
    for ms, g in [(97, 0.16), (211, 0.09), (390, 0.05)]:
        n = int(ms * SR / 1000)
        o[n:] += d[:-n] * g
    return o


def save(name, d):
    d = d / np.max(np.abs(d)) * 0.92
    w = wave.open(str(out / name), 'wb')
    w.setnchannels(1)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((d * 32767).astype(np.int16).tobytes())
    w.close()
    print(name, round(len(d) / SR, 2), 's')


for name, text, rate, k in [('coming.wav', 'She is coming.', -2, 0.86), ('coming_oh.wav', 'Oh my God, she is coming.', 0, 0.92)]:
    v = speak(text, tmp / ('raw_' + name), rate=rate)
    low = pitch(v, k)
    deeper = pitch(v, k * 0.84)[:len(low)]
    save(name, echo(mix([(rough(low), 0, 0.9), (rough(deeper), int(0.012 * SR), 0.2), (breath(low), 0, 0.22)])))
