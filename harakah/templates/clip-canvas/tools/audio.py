"""Builds the sound of a clip: voice master, talking levels and effects. Everything is made locally, no samples, no music.

Run from the project folder, after FFmpeg and numpy are installed:
  python -I tools/audio.py a=../voice-a.mp3 b=../voice-b.mp3 slogan=../../assets/slogan-voice.wav
  python -I tools/audio.py            (no voice yet: silent voice, effects only, to test the template)
The letters must match the first item of each cut in timing.js. Writes assets/voiceover.wav, assets/sfx.wav and mouth.js.
"""
import sys, json, subprocess, wave
import numpy as np

SR = 48000
TM = json.loads(open("timing.js", encoding="utf8").read().split("window.TIMING =", 1)[1].strip().rstrip(";"))
DUR = TM["duration"]; N = int(DUR * SR); V = TM["voice"]
LEVEL = .235  # RMS of the spoken parts, the same for every voice, so a dialogue sounds like one room

def load(f):
    r = subprocess.run(["ffmpeg", "-v", "error", "-i", f, "-ar", str(SR), "-ac", "1", "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(r, np.float32).astype(float).copy()
def save(f, x):
    w = wave.open(f, "wb"); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(x, -1, 1) * 32767).astype("<i2").tobytes()); w.close()
def fade(x, a=.02, b=.02):
    n, m = int(a * SR), int(b * SR); x = x.copy(); x[:n] *= np.linspace(0, 1, n); x[-m:] *= np.linspace(1, 0, m); return x
def loud(x):  # RMS of the spoken parts only, silence ignored
    k = SR // 20; r = np.sqrt(np.array([np.mean(x[i:i + k] ** 2) for i in range(0, len(x) - k, k)])); return np.sqrt(np.mean(r[r > r.max() * .12] ** 2))

files = dict(a.split("=", 1) for a in sys.argv[1:]); slogan = files.pop("slogan", None)
need = {k for k, *_ in V["cuts"]}
if need - set(files): sys.exit(f"timing.js uses voices {sorted(need)}, files given for {sorted(files)}")
if V["slogan"] is not None and not slogan: sys.exit("timing.js has a slogan time, give slogan=<file>")
if files and not V["cuts"]: sys.exit("Voice files given but voice.cuts in timing.js is empty. Full file as one cut: [\"a\", 0, <length>, 0.25]")

src = {k: load(f) for k, f in files.items()}; tr = {k: np.zeros(N + SR) for k in files}
for k in src: src[k] *= LEVEL / loud(src[k])
for k, a, b, t in V["cuts"]:
    p = fade(src[k][int(a * SR):int(b * SR)], .012, .03); i = int(t * SR)
    if i + len(p) > N: sys.exit(f"cut {k} {a}-{b} at {t} ends after the video")
    tr[k][i:i + len(p)] += p

def levels(x):  # openness and width 0-9, 60 values a second. The person uses openness to nod and stretch a little.
    H = SR // 60; W = 1600; w = np.hanning(W); f = np.fft.rfftfreq(W, 1 / SR); op, wd = [], []
    for i in range(int(DUR * 60)):
        q = x[max(0, i * H - W // 2):i * H + W // 2]; X = np.abs(np.fft.rfft(np.pad(q, (0, W - len(q))) * w)) ** 2
        v = X[(f > 200) & (f < 4000)].sum() ** .5; lo = X[(f > 200) & (f < 900)].sum(); hi = X[(f > 1500) & (f < 3200)].sum(); op.append(v); wd.append(hi / (lo + hi + 1e-9) if v > 1 else .2)
    op = np.array(op); op = np.clip(op / np.percentile(op[op > op.max() * .05], 88), 0, 1) ** .8
    op = np.convolve(op, [.25, .5, .25], "same"); wd = np.convolve(np.clip(np.array(wd) * 3, 0, 1), np.ones(5) / 5, "same")
    return ["".join(str(int(round(v * 9))) for v in z) for z in (op, np.clip(wd, 0, 1))]
open("mouth.js", "w").write("/* made by tools/audio.py */\nwindow.MOUTH = " + json.dumps({k: levels(tr[k]) for k in tr}) + ";\n")

raw = sum(tr.values(), np.zeros(N + SR))
if slogan and V["slogan"] is not None:
    s = load(slogan); s = fade(s * LEVEL / loud(s)); i = int(V["slogan"] * SR)
    if i + len(s) > N: sys.exit("the slogan ends after the video")
    raw[i:i + len(s)] += s
save("assets/voice-raw.wav", raw[:N] * .5)
# +6 dB brings back the halved level, the limiter holds the peaks at 0.82
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", "assets/voice-raw.wav", "-af", "volume=6.02dB,alimiter=limit=0.82:attack=4:release=60:level=disabled", "-ar", str(SR), "-c:a", "pcm_s16le", "assets/voiceover.wav"], check=True)

# ---------- effects ----------
rng = np.random.default_rng(5)  # fixed seed: the same sound every time
def band(n, lo, hi):
    f = np.fft.rfftfreq(n, 1 / SR); X = np.fft.rfft(rng.standard_normal(n)); X *= np.exp(-((np.log2(np.maximum(f, 1)) - np.log2((lo * hi) ** .5)) / (np.log2(hi / lo) / 2)) ** 2); x = np.fft.irfft(X, n); return x / np.abs(x).max()
def whoosh(d=.5, lo=250, hi=1800, peak=.45):
    n = int(d * SR); t = np.linspace(0, 1, n); return band(n, lo, hi) * np.where(t < peak, (t / peak) ** 2, ((1 - t) / (1 - peak)) ** 2)
def thump(f0=150, f1=62, d=.22):
    n = int(d * SR); t = np.arange(n) / SR; return np.sin(2 * np.pi * np.cumsum(f1 + (f0 - f1) * np.exp(-t * 30)) / SR) * np.exp(-t * 18) * np.minimum(1, t * 600)
def tap(d=.07, lo=1200, hi=4200):
    n = int(d * SR); t = np.arange(n) / SR; return band(n, lo, hi) * np.exp(-t * 75) * np.minimum(1, t * 1500)
def paper(d=.16):
    n = int(d * SR); t = np.arange(n) / SR; return band(n, 1800, 8000) * np.exp(-t * 20) * np.minimum(1, t * 400) * (1 + .6 * np.sign(band(n, 30, 120)))
def ting(f=784, d=.8, k=6):
    n = int(d * SR); t = np.arange(n) / SR; return sum(a * np.sin(2 * np.pi * f * m * t) * np.exp(-t * k * q) for m, a, q in ((1, 1, 1), (2.76, .35, 1.8), (5.4, .15, 3))) * np.minimum(1, t * 900)
def pop(f=520, d=.13):
    n = int(d * SR); t = np.arange(n) / SR; return np.sin(2 * np.pi * np.cumsum(f * (1 + .5 * t / d)) / SR) * np.exp(-t * 32) * np.minimum(1, t * 900)
fx = np.zeros(N)
def put(t, x, g):
    i = int(t * SR); n = min(len(x), N - i)
    if n > 0: fx[i:i + n] += x[:n] * g
# Base gains were set by measurement so effects stay well under the voice. A person still has to listen once.
EFFECTS = {
    "land": lambda t, g, f: (put(t, thump(), .16 * g), put(t, tap(), .05 * g)),
    "pop": lambda t, g, f: put(t, pop(f or 520), .07 * g),
    "whoosh": lambda t, g, f: put(t, whoosh(), .10 * g),
    "ting": lambda t, g, f: put(t, ting(f or 784), .045 * g),
    "paper": lambda t, g, f: put(t, paper(), .07 * g),
    "tap": lambda t, g, f: put(t, tap(), .09 * g),
    "wrong": lambda t, g, f: (put(t, thump(190, 70, .25), .20 * g), put(t, tap(.06, 700, 2600), .09 * g), put(t + .13, thump(150, 58, .28), .16 * g)),
    "right": lambda t, g, f: (put(t, ting(784, .6, 7), .03 * g), put(t + .09, ting(1047, .7, 6), .03 * g)),
}
for t, name, g, *f in TM["fx"]: EFFECTS[name](t, g, f[0] if f else None)
save("assets/sfx.wav", fx * 1.3)
for n in ("voiceover", "sfx"):
    x = load(f"assets/{n}.wav"); print(n, f"{len(x) / SR:.2f}s peak {np.abs(x).max():.3f} rms {20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-9):.1f} dB")
