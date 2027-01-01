"""Transcribes a voice file with FFmpeg's built-in Whisper filter and finds the exact speech segments.
Usage: python transcribe.py voice.mp3 [--model ggml-large-v3.bin] [--lang ar] [--out words.json]
Needs: an FFmpeg build with the whisper filter (ffmpeg -filters | findstr whisper), numpy, and a whisper.cpp model file.
Prints words with times, then the speech segments (cut only between them). Also run it on the final mix to check the joins."""
import argparse, json, os, pathlib, shutil, subprocess, sys, tempfile
import numpy as np
sys.stdout.reconfigure(encoding="utf8")
a = argparse.ArgumentParser(); a.add_argument("audio"); a.add_argument("--lang", default="ar"); a.add_argument("--out")
a.add_argument("--model", default=str(pathlib.Path.home() / ".cache/hyperframes/whisper/models/ggml-large-v3.bin")); o = a.parse_args()
src, model = pathlib.Path(o.audio).resolve(), pathlib.Path(o.model).resolve()
for f in (src, model):
    if not f.exists(): sys.exit(f"missing: {f}")
with tempfile.TemporaryDirectory(dir=src.parent) as d:  # a drive colon (C:) breaks the filter options, so everything is named relative to one folder
    try: os.link(model, f"{d}/m.bin")
    except OSError: shutil.copy(model, f"{d}/m.bin")  # other drive: a real copy, about 3 GB, removed at the end
    r = subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(src), "-af", f"whisper=model=m.bin:language={o.lang}:queue=30:max_len=1:format=json:destination=w.json", "-f", "null", "-"], cwd=d, capture_output=True, text=True, errors="replace")
    if r.returncode: sys.exit(r.stderr[-1500:])
    words = [json.loads(l) for l in open(f"{d}/w.json", encoding="utf8") if l.strip()]
W = [[round(w["start"] / 1000, 2), round(w["end"] / 1000, 2), w["text"].strip()] for w in words if w["text"].strip()]
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(src), "-ar", "16000", "-ac", "1", "-f", "f32le", "-"], capture_output=True, check=True).stdout
x = np.frombuffer(raw, np.float32); k = 320; e = 20 * np.log10(np.sqrt(np.mean(x[:len(x) // k * k].reshape(-1, k) ** 2, axis=1)) + 1e-9)  # 20 ms steps
seg, gap = [], 99
for i, v in enumerate(e):
    if v > -42:
        if gap * .02 >= .12: seg.append([i * .02, 0])
        seg[-1][1] = (i + 1) * .02; gap = 0
    else: gap += 1
print("WORDS"); [print(f"{s:7.2f} {t:7.2f}  {w}") for s, t, w in W]
print("\nSPEECH SEGMENTS (louder than -42 dB, pauses of 0.12 s or more)"); [print(f"{s:7.2f} {t:7.2f}") for s, t in seg]
if o.out: json.dump({"words": W, "segments": [[round(s, 2), round(t, 2)] for s, t in seg]}, open(o.out, "w", encoding="utf8"), ensure_ascii=False, indent=1)
