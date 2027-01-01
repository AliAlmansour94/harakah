"""Turns a voice and its word times into mouth shapes for the character engine (engine/actor.js).
Usage: python lipsync.py words.json --audio voice.wav [--shift 0.25] [--from 3.2 --to 9.8] [--name LIPS] [--out lips.js]
words.json: the file of eleven_tts.py ([{word,start,end}]) or of transcribe.py ({"words": [[start, end, text]]}).
Needs Python, and FFmpeg + numpy when --audio is given. Everything runs on this computer.

How: each Arabic letter gives a mouth shape (م ب close the lips, ف puts the teeth on the lip, و rounds, ا opens, ي widens).
Short vowels are not written in Arabic, so a light open shape is placed between two consonants. The loudness of the voice
then scales the opening, and the mouth closes wherever the voice is silent, even inside a word.
Limit: times inside a word are estimated from its letters. Word starts and ends are as exact as words.json.
Without words.json (--audio only) the mouth follows loudness alone: fine for a far character, not for a close-up."""
import argparse, json, pathlib, re, subprocess, sys
sys.stdout.reconfigure(encoding="utf8")

SHAPE = {**dict.fromkeys("مبbmp", "m"), **dict.fromkeys("فfv", "f"), **dict.fromkeys("وؤuw", "u"), **dict.fromkeys("o", "o"),
         **dict.fromkeys("اأإآىعحهةءah", "a"), **dict.fromkeys("يئiye", "i"), **dict.fromkeys("قخغكgkcqx", "k"),
         **dict.fromkeys("سزثذشجصضطظszj", "s"), **dict.fromkeys("تدنرلtdnrl", "l")}
MARKS = {"َ": "a", "ً": "a", "ُ": "u", "ٌ": "u", "ِ": "i", "ٍ": "i"}  # written short vowels, when the text has them
VOWEL = set("aiuoe")
MIN = 0.055  # a shape shorter than this cannot be seen at 30 fps

def shapes(word):
    """letters -> [(shape, weight)]"""
    s = re.sub(r"[^\w\u064b-\u0652]", "", word.lower()).replace("ـ", "")
    if re.fullmatch(r"[\d\u0660-\u0669٪%]+", s): return [(c, 1) for c in "ae" * max(1, len(s))]  # a number written in digits: real letters unknown
    out = []
    for i, c in enumerate(s):
        if c in MARKS: out.append((MARKS[c], 1.1)); continue
        k = SHAPE.get(c)
        if not k: continue
        if c in "ويuw" and i == 0: out.append((k, .8)); continue
        vowel = k in VOWEL and c not in "عحهء"
        if out and not vowel and out[-1][0] not in VOWEL: out.append(("e", .7))  # unwritten short vowel
        out.append((k, 1.7 if vowel else .9 if k != "m" else 1))
    res = []
    for k, w in out:
        if res and res[-1][0] == k: res[-1] = (k, res[-1][1] + w * .5)
        else: res.append((k, w))
    return res or [("e", 1)]

def fit(seq, d):
    """drop the least visible shapes until each one lasts long enough; closed lips and teeth are kept"""
    seq = list(seq)
    while len(seq) > 1 and d * min(w for _, w in seq) / sum(w for _, w in seq) < MIN:
        weak = [i for i, (k, _) in enumerate(seq) if k not in "mf"] or range(len(seq))
        i = min(weak, key=lambda j: (seq[j][0] in VOWEL, seq[j][1])); seq.pop(i)
        j = 1
        while j < len(seq):
            if seq[j][0] == seq[j - 1][0]: seq[j - 1] = (seq[j][0], seq[j - 1][1] + seq[j][1] * .5); seq.pop(j)
            else: j += 1
    return seq

def loudness(path):
    """0..1 every 10 ms, 1 = the strong syllables of this voice"""
    import numpy as np
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-ar", "16000", "-ac", "1", "-f", "f32le", "-"], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32); k = 160; x = x[: len(x) // k * k].reshape(-1, k)
    r = np.sqrt(np.convolve((x ** 2).mean(1), np.ones(3) / 3, "same")); top = np.percentile(r[r > r.max() * .08], 85) if r.max() > 0 else 1
    return np.clip(r / top, 0, 1.15)

def build(words, loud=None, shift=0.0, a=0.0, b=1e9):
    out = []
    def put(t, k, g=1.0):
        if out and out[-1][1] == k and abs(out[-1][2] - g) < .12: return
        if out and t - out[-1][0] < .012: out.pop()
        out.append([round(t, 3), k, round(g, 2)])
    at = (lambda t, d: float(loud[int(t * 100): max(int(t * 100) + 1, int((t + d) * 100))].max()) if int(t * 100) < len(loud) else 0.0) if loud is not None else None
    words = [w for w in words if w[1] > a and w[0] < b]
    for n, (s, e, text) in enumerate(words):
        e = max(e, s + .08); seq = fit(shapes(text), e - s); tot = sum(w for _, w in seq); t = s
        for k, w in seq:
            d = (e - s) * w / tot
            if at is None: put(t + shift, k)
            else:
                v = at(t, d)
                if v < .07: put(t + shift, "_", 0)
                else: put(t + shift, k, 1.0 if k in "mf" else min(1.1, .38 + .72 * v ** .8))
            t += d
        nxt = words[n + 1][0] if n + 1 < len(words) else 1e9
        if nxt - e > .09: put(e + shift, "_", 0)
    return carve(out, loud, shift) if loud is not None else out

def carve(lips, loud, shift, least=.06):
    """close the mouth in every real pause, even when the word times run over it, and open it again after"""
    q = loud < .05; runs, i = [], 0
    while i < len(q):
        j = i
        while j < len(q) and q[j] == q[i]: j += 1
        if q[i] and (j - i) / 100 >= least: runs.append((i / 100 + shift, j / 100 + shift))
        i = j
    for a, b in runs:
        before = [x for x in lips if x[0] < b]; last = before[-1] if before else None
        if not last: continue
        lips = [x for x in lips if not a <= x[0] < b] + [[round(a, 3), "_", 0]] + ([[round(b, 3), last[1], last[2] or .5]] if last[1] != "_" else [])
        lips.sort(key=lambda x: x[0])
    return [x for n, x in enumerate(lips) if not n or x[1:] != lips[n - 1][1:]]

def from_loudness(loud, shift=0.0):
    """no words: open with the voice, and change shape at each dip so it does not pump one shape"""
    out, i, n = [[0, "_", 0]], 0, 0
    while i < len(loud):
        v = float(loud[i: i + 8].max())
        if v < .08: k, g = "_", 0
        else: k, g = "aeolia"[n % 6] if v > .45 else "lsek"[n % 4], round(min(1, .35 + .7 * v), 2); n += 1
        if k != out[-1][1]: out.append([round(i / 100 + shift, 3), k, g])
        i += 9
    return out

def read_words(path):
    d = json.loads(pathlib.Path(path).read_text(encoding="utf8"))
    if isinstance(d, dict): d = d["words"]
    return sorted([float(w["start"]), float(w["end"]), w["word"]] if isinstance(w, dict) else [float(w[0]), float(w[1]), w[2]] for w in d)

if __name__ == "__main__":
    p = argparse.ArgumentParser(); p.add_argument("words", nargs="?"); p.add_argument("--audio"); p.add_argument("--shift", type=float, default=0)
    p.add_argument("--from", dest="a", type=float, default=0); p.add_argument("--to", dest="b", type=float, default=1e9); p.add_argument("--name", default="LIPS"); p.add_argument("--out", default="lips.js"); o = p.parse_args()
    if not o.words and not o.audio: sys.exit("give words.json, or --audio, or both")
    if not re.fullmatch(r"[A-Za-z_]\w*", o.name): sys.exit("--name must be a plain variable name")
    L = loudness(o.audio) if o.audio else None
    lips = build(read_words(o.words), L, o.shift, o.a, o.b) if o.words else from_loudness(L, o.shift)
    if not lips: sys.exit("no words in this range")
    pathlib.Path(o.out).write_text(f"/* made by scripts/lipsync.py */\nwindow.{o.name} = {json.dumps(lips, ensure_ascii=False)};\n", encoding="utf8")
    page = pathlib.Path(o.out).resolve().parent / "index.html"; tag = f'<script src="{pathlib.Path(o.out).name}"></script>'; engine = '<script src="engine/actor.js"></script>'
    if page.exists():  # link the file once, before the engine and the cast that read it
        h = page.read_text(encoding="utf8")
        if tag not in h and engine in h: page.write_text(h.replace(engine, tag + "\n    " + engine, 1), encoding="utf8", newline="\n"); print("linked in index.html")
    c = {}
    for _, k, _g in lips: c[k] = c.get(k, 0) + 1
    print(f"{o.out}: {len(lips)} shapes, {lips[0][0]} to {lips[-1][0]} s, " + " ".join(f"{k}:{v}" for k, v in sorted(c.items())))
    if not o.words: print("warning: no word times, the mouth follows loudness only")
