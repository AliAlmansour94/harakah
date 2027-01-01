"""Makes the sound of a studio project: the voice, and effects made on this computer (no samples, no licences, no music).
Run inside the project: python sound_mix.py        reads film-data.js, writes assets/mix.wav at about -15 LUFS, peak under -1.5 dBTP
Effects in film-data.js: ["name", second, gain 0..1]. Names: whoosh tap pop thump ting rise paper step right wrong. Needs FFmpeg + numpy."""
import json, pathlib, re, subprocess, sys, wave
import numpy as np
sys.stdout.reconfigure(encoding="utf8"); SR = 48000
F = json.loads(pathlib.Path("film-data.js").read_text(encoding="utf8").split("window.FILM =", 1)[1].strip().rstrip(";"))
N = int(F["duration"] * SR); rng = np.random.default_rng(5)  # fixed seed: the same sound every time
T = lambda d: np.arange(int(d * SR)) / SR
def band(n, lo, hi):
    f = np.fft.rfftfreq(n, 1 / SR); X = np.fft.rfft(rng.standard_normal(n)); X *= np.exp(-((np.log2(np.maximum(f, 1)) - np.log2((lo * hi) ** .5)) / (np.log2(hi / lo) / 2)) ** 2); x = np.fft.irfft(X, n); return x / np.abs(x).max()
def whoosh(d=.55): t = np.linspace(0, 1, int(d * SR)); return band(len(t), 250, 2200) * np.where(t < .45, (t / .45) ** 2, ((1 - t) / .55) ** 2) * .42
def thump(a=150, b=58, d=.24): t = T(d); return np.sin(2 * np.pi * np.cumsum(b + (a - b) * np.exp(-t * 30)) / SR) * np.exp(-t * 17) * np.minimum(1, t * 600) * .6
def tap(d=.07): t = T(d); return band(len(t), 1200, 4200) * np.exp(-t * 75) * np.minimum(1, t * 1500) * .4
def pop(f=520, d=.13): t = T(d); return np.sin(2 * np.pi * np.cumsum(f * (1 + .5 * t / d)) / SR) * np.exp(-t * 32) * np.minimum(1, t * 900) * .35
def ting(f=784, d=.8): t = T(d); return sum(a * np.sin(2 * np.pi * f * m * t) * np.exp(-t * 6 * q) for m, a, q in ((1, 1, 1), (2.76, .35, 1.8), (5.4, .15, 3))) * np.minimum(1, t * 900) * .2
def rise(d=1.1): t = T(d); return np.sin(2 * np.pi * np.cumsum(240 + 420 * (t / d) ** 2) / SR) * (t / d) ** 1.5 * np.minimum(1, (d - t) * 30) * .16
def paper(d=.16): t = T(d); return band(len(t), 1800, 8000) * np.exp(-t * 20) * np.minimum(1, t * 400) * .3
def both(a, b, gap): x = np.zeros(int(gap * SR) + max(len(a), len(b))); x[:len(a)] += a; i = int(gap * SR); x[i:i + len(b)] += b; return x
FX = {"whoosh": whoosh, "tap": tap, "pop": pop, "thump": thump, "ting": ting, "rise": rise, "paper": paper, "step": lambda: both(thump(110, 60, .1) * .4, tap(.05) * .3, .01), "right": lambda: both(ting(784, .6), ting(1047, .7), .09), "wrong": lambda: both(thump(190, 70), thump(150, 58, .28), .13)}
def load(f): return np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", f, "-ar", str(SR), "-ac", "1", "-f", "f32le", "-"], capture_output=True, check=True).stdout, np.float32).astype(float).copy()
mix = np.zeros(N); voice = F.get("voice")
if voice:
    v = load(voice); i = int(F.get("voiceAt", 0) * SR)
    if i + len(v) > N + SR * .05: sys.exit(f"the voice ends at {(i + len(v)) / SR:.2f} s, after the video ({F['duration']} s). Lengthen the video, do not speed the voice up.")
    k = SR // 20; r = np.sqrt([np.mean(v[j:j + k] ** 2) for j in range(0, len(v) - k, k)]); v *= .16 / np.sqrt(np.mean(r[r > r.max() * .12] ** 2)); m = min(len(v), N - i); mix[i:i + m] += v[:m]
for name, t, g in F.get("sfx", []):
    if name not in FX: sys.exit(f"unknown effect {name}. Names: {', '.join(FX)}")
    x = FX[name]() * g * (.45 if voice else 1); i = int(t * SR); m = min(len(x), N - i)
    if m > 0: mix[i:i + m] += x[:m]
pathlib.Path("assets").mkdir(exist_ok=True); raw = "assets/mix-raw.wav"
with wave.open(raw, "wb") as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(mix, -1, 1) * 32767).astype("<i2").tobytes())
if not voice: # effects alone are not pushed to speech level
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", raw, "-af", "alimiter=limit=0.8:level=disabled", "-ac", "2", "-c:a", "pcm_s16le", "assets/mix.wav"], check=True)
else: # one measured gain, then a limiter: the voice is never compressed
    log = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", raw, "-af", "ebur128", "-f", "null", "-"], capture_output=True, text=True, errors="replace").stderr
    gain = -15 - float(re.findall(r"I:\s+(-?[\d.]+) LUFS", log)[-1]); subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", raw, "-af", f"volume={gain:.2f}dB,aresample=192000,alimiter=limit=0.8:attack=4:release=60:level=disabled,aresample={SR}", "-ac", "2", "-c:a", "pcm_s16le", "assets/mix.wav"], check=True)
pathlib.Path(raw).unlink(); x = load("assets/mix.wav"); print(f"assets/mix.wav {len(x) / SR:.2f} s, peak {20 * np.log10(np.abs(x).max() + 1e-9):.1f} dB, voice: {voice or 'none'}, effects: {len(F.get('sfx', []))}")
