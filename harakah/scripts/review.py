"""Quality review of a finished video: measures, picks frames to look at, and keeps one report until every finding is closed.

  python review.py run  <project> <video.mp4>     measure, write qa/report.md + qa/report.json + pictures in qa/
  python review.py add  <project> --scene s2 --time 5.1 --severity high --problem "..." --cause "..." --fix "..."
  python review.py fixed <project> <id> --note "what changed"         then render and run again: the recheck decides
  python review.py show <project>

Two halves, and both are needed. This script finds what numbers can find. The pictures are for EYES: open every picture
in qa/ and add what you see. A review without looked-at pictures is not finished, and the report says so.
There is no score here on purpose: a film is ready when no open finding of severity high or medium is left.
Needs FFmpeg, numpy, Node. Nothing is uploaded."""
import argparse, collections, datetime, json, pathlib, re, subprocess, sys
import numpy as np
sys.stdout.reconfigure(encoding="utf8"); HERE = pathlib.Path(__file__).resolve().parent
W, H = 108, 192  # size used for measuring only
SEV = {"high": "عالية", "medium": "متوسطة", "low": "منخفضة"}

def sh(cmd, **k): return subprocess.run(cmd, capture_output=True, text=True, encoding="utf8", errors="replace", **k)
def film(d):
    f = d / "film-data.js"
    if f.exists(): return json.loads(f.read_text(encoding="utf8").split("window.FILM =", 1)[1].strip().rstrip(";"))
    return None
def finding(src, problem, scene="", time=None, severity="medium", cause="", fix="", key=None):
    return dict(key=key or f"{src}|{problem}|{scene}", source=src, problem=problem, scene=scene, time=None if time is None else round(float(time), 2), severity=severity, cause=cause, fix=fix)

def technical(video, F):
    out, facts = [], {}; p = json.loads(sh(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", str(video)]).stdout or "{}")
    if not p.get("streams"): return [finding("file", "الملف لا يُفتح", severity="high", cause="تصدير ناقص", fix="أعد التصدير")], {}, 0
    v = next((s for s in p["streams"] if s["codec_type"] == "video"), None); a = next((s for s in p["streams"] if s["codec_type"] == "audio"), None); dur = float(p["format"]["duration"])
    if not v: return [finding("file", "الملف بلا صورة", severity="high")], {}, dur
    n, m = map(int, v["r_frame_rate"].split("/")); fps = n / m; facts = {"size": f"{v['width']}x{v['height']}", "fps": round(fps, 3), "duration": round(dur, 2), "codec": f"{v['codec_name']}/{a['codec_name'] if a else 'no audio'}", "mb": round(int(p["format"]["size"]) / 1e6, 1)}
    want = (F["width"], F["height"], F["duration"]) if F else (v["width"], v["height"], dur)
    if (v["width"], v["height"]) != want[:2]: out.append(finding("file", f"المقاس {facts['size']} والمطلوب {want[0]}x{want[1]}", severity="high", cause="إعداد التصدير أو مقاس المشروع", fix="طابق data-width/height مع film-data.js وأعد التصدير"))
    if abs(fps - 30) > .01: out.append(finding("file", f"معدل الفريمات {fps:g} والمطلوب 30", cause="خيار التصدير", fix="صدّر بـ -f 30"))
    if abs(dur - want[2]) > .15: out.append(finding("file", f"المدة {dur:.2f} والمطلوب {want[2]:.2f}", severity="high", cause="data-duration لا يطابق film-data.js", fix="وحّد الرقمين"))
    if v.get("pix_fmt") != "yuv420p": out.append(finding("file", f"صيغة البكسل {v.get('pix_fmt')}", cause="إعداد الترميز", fix="yuv420p حتى يشتغل على الجوالات"))
    if not a: out.append(finding("file", "الفيديو بلا صوت", severity="high", cause="عنصر audio بلا id أو بلا ملف", fix="راجع عنصر الصوت في index.html"))
    else:
        d = abs(float(a.get("duration", dur)) - float(v.get("duration", dur)))
        if d > .12: out.append(finding("file", f"الصوت والصورة يختلفان {d:.2f} ث", severity="high", cause="ملف الصوت أقصر أو أطول من الفيديو", fix="أعد sound_mix.py ثم التصدير"))
    r = sh(["ffmpeg", "-hide_banner", "-nostats", "-i", str(video), "-map", "0:v", "-vf", "blackdetect=d=0.05:pix_th=0.02", "-map", "0:a?", "-af", "silencedetect=n=-50dB:d=1.5,ebur128=peak=true", "-f", "null", "-"]).stderr
    bad = re.findall(r"(?:error while decoding|corrupt|Invalid data|non-existing).*", r)
    if bad: out.append(finding("file", f"أخطاء عند القراءة ({len(bad)})", severity="high", cause=bad[0][:90], fix="أعد التصدير"))
    for s, e in re.findall(r"black_start:\s*([\d.]+)\s+black_end:\s*([\d.]+)", r): out.append(finding("file", f"شاشة سوداء {float(e) - float(s):.2f} ث", where(F, float(s)), s, "high", "مشهد ينتهي قبل أن يبدأ التالي", "طابق start وend في film-data.js"))
    if a:
        L = re.findall(r"I:\s+(-?[\d.]+) LUFS", r); P = re.findall(r"Peak:\s+(-?[\d.]+) dBFS", r)
        if L: facts["lufs"] = float(L[-1])
        if P:
            facts["peak"] = float(P[-1])
            if float(P[-1]) > -1: out.append(finding("sound", f"ذروة الصوت {P[-1]} dBTP", cause="الصوت قريب من التشويه", fix="أعد sound_mix.py، الهدف تحت −1"))
        if F and F.get("voice") and L and not -18 <= float(L[-1]) <= -12.5: out.append(finding("sound", f"علو الصوت {L[-1]} LUFS", cause="المزج", fix="الهدف −14 إلى −16"))
        for s in re.findall(r"silence_start:\s*(-?[\d.]+)", r):
            if F and F.get("voice") and float(s) < dur - 2.5: out.append(finding("sound", "سكوت طويل وسط الفيديو", where(F, float(s)), max(0, float(s)), cause="فراغ بين جمل التعليق بلا مؤثر", fix="قصّر الفراغ أو أضف مؤثرًا خفيفًا"))
    return out, facts, fps

def where(F, t):
    return next((s["id"] for s in F["scenes"] if s["start"] <= t < s["end"]), "") if F else ""
def frames(video):
    b = subprocess.run(["ffmpeg", "-v", "error", "-i", str(video), "-vf", f"scale={W}:{H}:flags=area", "-pix_fmt", "rgb24", "-f", "rawvideo", "-"], capture_output=True).stdout
    return np.frombuffer(b, np.uint8).reshape(-1, H, W, 3).astype(np.int16)

def visual(X, fps, F):
    """blank frames, one-frame flashes, still stretches, scenes that look the same, only-fade changes"""
    out = []; n = len(X); flat = X.reshape(n, -1, 3).std(1).mean(1); d = np.abs(np.diff(X, axis=0)).mean((1, 2, 3))
    blank = np.flatnonzero(flat < 1.2); runs = np.split(blank, np.flatnonzero(np.diff(blank) > 1) + 1) if len(blank) else []
    for r in runs:
        if len(r) >= 5: out.append(finding("frames", f"لون واحد بلا محتوى {len(r) / fps:.2f} ث", where(F, r[0] / fps), r[0] / fps, "high" if len(r) > fps * .5 else "medium", "انتقال طويل أو مشهد دخل قبل عناصره", "قدّم أول عنصر أو قصّر الانتقال"))
    for i in range(1, n - 1): # a frame unlike both neighbours, while the neighbours are alike
        if d[i - 1] > 9 and d[i] > 9 and np.abs(X[i + 1] - X[i - 1]).mean() < min(d[i - 1], d[i]) * .3: out.append(finding("frames", "ومضة فريم واحد", where(F, i / fps), i / fps, "high", "عنصر يظهر أو يختفي في غير وقته", "راجع tl.set والظهور عند هذه اللحظة", key=f"flash|{i}"))
    k = int(fps * .5); move = np.array([(np.abs(X[min(i + k, n - 1)] - X[i]).max(2) > 10).mean() for i in range(0, n, max(1, k // 2))]); st = None; limit = (n / fps) - 2.5
    for j, v in enumerate(np.append(move, 1)):
        t = j * max(1, k // 2) / fps
        if v < .004: st = t if st is None else st
        else:
            if st is not None and min(t, limit) - st >= 2: out.append(finding("frames", f"الصورة شبه ثابتة {min(t, limit) - st:.1f} ث", where(F, st), st, "medium", "العناصر دخلت ثم توقفت", "أضف حدثًا على كلمة منطوقة، أو حركة كاميرا، أو فعلًا للشخصية"))
            st = None
    if F:
        S = F["scenes"]; mid = [X[min(n - 1, int((s["start"] + s["end"]) / 2 * fps))] for s in S]
        for i in range(len(S)):
            for j in range(i + 1, len(S)):
                a, b = (m.mean(2)[12:170] for m in (mid[i], mid[j])); a, b = a - a.mean(), b - b.mean(); c = float((a * b).sum() / (np.sqrt((a * a).sum() * (b * b).sum()) + 1e-9))
                if c > .93: out.append(finding("frames", f"مشهدان متشابهان: {S[i]['id']} و{S[j]['id']}", S[j]["id"], S[j]["start"], "medium", "نفس التكوين والخلفية", "غيّر التكوين أو الخلفية أو الحجم"))
        for s in S[1:]:
            i = int(s["start"] * fps); w = X[max(0, i - 10):i + 11]
            if len(w) > 12 and not any(s["start"] - .1 <= c <= s["start"] + .1 for c in F.get("cuts", [])):
                a, b = w[0].astype(float), w[-1].astype(float); q = (b - a).ravel(); nn = (q * q).sum()
                if nn / q.size > 30:
                    p = [float(((f - a).ravel() * q).sum() / nn) for f in w]; e = [float(np.abs((f - a) - (b - a) * v).mean()) for f, v in zip(w, p)]; steps = sum(.1 < v < .9 for v in p)
                    if steps >= 5 and max(e) < 2.5: out.append(finding("frames", "الانتقال تلاشٍ فقط", s["id"], s["start"], "low", "fade عادي", "جرّب wipe أو push أو iris أو grow إذا له معنى"))
    return out

def sources(d, F):
    """things visible only in the code: small text, letter spacing and split letters in Arabic, unstable code, keys"""
    out = []; T = {f: f.read_text(encoding="utf8", errors="replace") for f in [*d.glob("*.html"), *d.glob("*.js"), *d.glob("*.css"), *d.glob("compositions/*.html")]}
    for f, s in T.items():
        if f.name in ("lips.js", "mouth.js"): continue
        ln = lambda i: s.count("\n", 0, i) + 1
        for m in re.finditer(r"font-size:\s*([\d.]+)px", s):
            if float(m[1]) < 28 * ((F or {}).get("width", 1080) / 1080 if (F or {}).get("height", 1920) > (F or {}).get("width", 1080) else 1): out.append(finding("code", f"نص صغير {m[1]}px", time=None, cause=f"{f.name}:{ln(m.start())}", fix="٣٠px فأكثر حتى يُقرأ على الجوال", key=f"small|{f.name}|{m[1]}"))
        for m in re.finditer(r"letter-spacing:\s*(-?[\d.]+)", s):
            if float(m[1]) != 0: out.append(finding("code", "تباعد حروف على نص عربي محتمل", cause=f"{f.name}:{ln(m.start())}", fix="letter-spacing: 0 للعربي، لأنه يقطع وصل الحروف", severity="low", key=f"ls|{f.name}|{m[1]}"))
        for rx, msg, fix in ((r"Math\.random|Date\.now|new Date\(|performance\.now", "كود يتغير من تصدير لآخر", "استخدم قيمة من t أو Harakah.hash"), (r"SplitText|\.split\(\s*['\"]{2}\s*\)", "تقسيم النص لحروف", "قسّم كلمات فقط: Harakah.split")):
            for m in re.finditer(rx, s): out.append(finding("code", msg, cause=f"{f.name}:{ln(m.start())}", fix=fix, severity="high", key=f"{msg}|{f.name}"))
        if re.search(r"(sk|xi|api)[-_](?:live|key|ant)?[-_]?[A-Za-z0-9]{24,}", s): out.append(finding("code", "نص يشبه مفتاحًا سريًا", cause=f.name, fix="احذفه وغيّر المفتاح", severity="high"))
    h = T.get(d / "index.html", "")
    if h and re.search(r"[\u0600-\u06ff]", h) and not re.search(r"direction:\s*rtl|dir=[\"']?rtl", h): out.append(finding("code", "لا يوجد اتجاه من اليمين", cause="index.html", fix="direction: rtl على #root", severity="high"))
    return out

def engine(d, F):
    """hyperframes check: overlap, text cut or outside the safe area, contrast, runtime errors, console errors"""
    out = []; r = subprocess.run("npx --yes hyperframes@0.9.72 check --json --at-transitions --max-transition-samples 24 --no-collapse-static --max-issues 2000 --budget 90s", cwd=d, shell=True, capture_output=True, text=True, encoding="utf8", errors="replace")
    try: j = json.loads(r.stdout[r.stdout.index("{"):])
    except ValueError: return [finding("check", "فحص HyperFrames لم يكتمل", severity="high", cause=(r.stderr or r.stdout)[-160:], fix="شغّله وحده واقرأ الخطأ")]
    G = collections.OrderedDict(); L = j.get("layout") or {}; seen = sorted({*(L.get("samples") or []), *(L.get("transitionSamples") or [])})
    def settled(t):  # the last moment of the scene that was sampled before it starts to leave: entrances are over by then
        s = next((s for s in F["scenes"] if s["start"] <= t < s["end"]), None) if F else None
        return max([x for x in seen if s["start"] <= x <= s["end"] - .55], default=None) if s else None
    for part in ("lint", "runtime", "layout", "motion", "contrast", "craft", "audio"):
        for f in (j.get(part) or {}).get("findings", []):
            k = (part, f.get("code") or f.get("rule") or "", f.get("selector") or ""); t = f.get("time", f.get("start")); G.setdefault(k, [f, t, set()])[2].add(t)
    for (part, code, sel), (f, t, times) in G.items():
        if code == "dead_stretch" and (d / "engine").exists(): continue  # it cannot see the canvas. visual() measures the real picture instead
        change = code == "text_occluded" and F and all(x is not None and any(abs(x - s["start"]) < .6 for s in F["scenes"]) for x in times)  # the colour that changes the scene is over the text
        passing = change or part == "layout" and f.get("severity") != "error" and not any(x is not None and (e := settled(x)) is not None and x >= e - .01 for x in times)  # seen only while the element is on its way in or out
        if code == "outside_safe_zone" and re.search(r"decor|#stage", sel): continue
        out.append(finding("check", f"{code or part}: {(f.get('text') or sel)[:60]}", where(F, t) if t is not None else "", t, "low" if passing else "high" if f.get("severity") == "error" else "medium", ("أثناء الدخول أو الخروج فقط. " if passing else "") + re.sub(r"\s+", " ", f.get("message", ""))[:170], re.sub(r"\s+", " ", f.get("fixHint") or f.get("fix") or "")[:170], key=f"check|{part}|{code}|{sel}"))
    return out

def rig(d, F):
    if not (d / "cast.js").exists(): return []
    r = sh(["node", str(HERE / "rig_audit.mjs"), str(d), "--json"])
    try: L = json.loads(r.stdout)
    except ValueError: return [finding("people", "فحص المفاصل لم يشتغل", severity="high", cause=r.stderr[-160:], fix="أصلح cast.js")]
    fix = {"stands still": "أعطه فعلًا على كلمة: explain أو look أو nod", "reach": "قرّب الشخصية من الغرض أو غيّر x", "slides": "اجعل مدة المشي أطول أو المسافة أقصر", "jumps": "باعد بين الفعلين ٠٫٣ ث", "length": "خطأ في المحرك: لا تعالجه في المشهد", "print": "قصّر الخطوة أو أطل المدة"}
    return [finding("people", f"{o['who']}: {o['kind']}", o["scene"], o["t"], "medium" if "still" in o["kind"] else "high", f"القيمة {o['value']}", next((v for k, v in fix.items() if k in o["kind"]), ""), key=f"people|{o['who']}|{o['kind']}|{o['scene']}") for o in L]

def mouth(d, F):
    """does the mouth open when the voice is loud? compares lips.js with the real voice and finds the time difference"""
    f = d / "lips.js"
    if not (F and F.get("voice") and f.exists()): return [], None
    sys.path.insert(0, str(HERE)); import lipsync
    out, facts = [], {}; OPEN = dict(a=.85, e=.42, i=.22, o=.52, u=.26, f=.12, s=.13, l=.34, k=.38, m=0, _=0)
    for name, js in re.findall(r"window\.(\w+) = (\[.*?\]);", f.read_text(encoding="utf8"), re.S):
        L = json.loads(js); v = lipsync.loudness(d / F["voice"]); n = int(F["duration"] * 100); loud = np.zeros(n); i = int(F.get("voiceAt", 0) * 100); m = min(len(v), n - i); loud[i:i + m] = v[:m]
        op = np.zeros(n); ends = [x[0] for x in L[1:]] + [L[-1][0] + .1]
        for (t, k, g), e in zip(L, ends): op[max(0, int(t * 100)):max(0, int(e * 100))] = OPEN.get(k, 0) * g
        a, b = int(L[0][0] * 100), min(n, int(ends[-1] * 100)); g = np.ones(7) / 7; x, y = np.convolve(op, g, "same")[a:b], np.convolve(loud, g, "same")[a:b]
        c = {s: float(np.corrcoef(x[30:-30], np.roll(y, -s)[30:-30])[0, 1]) for s in range(-25, 26)}; best = max(c, key=c.get); wrong = float((x[y < .04] > .12).mean()) if (y < .04).any() else 0.0
        facts[name] = {"match": round(c[0], 2), "offset_ms": -best * 10, "open_in_silence": round(wrong, 3)}
        if abs(best) > 7 and c[best] - c[0] > .05: out.append(finding("mouth", f"الفم يسبق أو يتأخر {abs(best) * 10} مللي ثانية", severity="high", cause="--shift لا يساوي بداية الصوت", fix="أعد lipsync.py بنفس voiceAt", key=f"mouth|{name}|offset"))
        if wrong > .15: out.append(finding("mouth", "الفم مفتوح والصوت ساكت", severity="medium", cause="توقيت الكلمات غير دقيق", fix="أعد lipsync.py مع --audio", key=f"mouth|{name}|silence"))
    return out, facts

def pictures(video, d, F, dur, fps):
    """what eyes need: a full frame per scene, a strip of every change, a strip of movement"""
    q = d / "qa"; jobs = []; asp = ""
    for p in q.glob("look-*.png"): p.unlink()
    S = F["scenes"] if F else [dict(id=f"p{i + 1}", start=dur * i / 5, end=dur * (i + 1) / 5) for i in range(5)]
    def grab(name, t, n, step, cols, w): # n frames, every step frames
        jobs.append((name, ["ffmpeg", "-v", "error", "-y", "-ss", f"{max(0, t):.3f}", "-i", str(video), "-vf", f"select='not(mod(n,{step}))',scale={w}:-2,tile={cols}x{-(-n // cols)}:padding=6", "-frames:v", "1", str(q / name)]))
    for s in S:
        grab(f"look-{s['id']}-1-frame.png", s["start"] + (s["end"] - s["start"]) * .62, 1, 1, 1, 720)
        grab(f"look-{s['id']}-2-motion.png", s["start"] + .1, 12, max(1, int((s["end"] - s["start"] - .2) * fps / 12)), 6, 300)
    for s in S[1:]: grab(f"look-{s['id']}-0-change.png", s["start"] - .45, 10, 3, 5, 300)
    P = [(n, subprocess.Popen(c)) for n, c in jobs]
    for _, p in P: p.wait()
    return [n for n, _ in P if (q / n).exists()]

def write(d, R):
    q = d / "qa"; (q / "report.json").write_text(json.dumps(R, ensure_ascii=False, indent=1), encoding="utf8"); o = [f for f in R["findings"] if f["status"] != "fixed"]
    hard = [f for f in o if f["severity"] != "low" and f["status"] != "accepted"]; L = [f"# تقرير الجودة: {R['video']}", "", f"جولة {R['round']}، {R['date']}", "", "القياسات: " + "، ".join(f"{k} {v}" for k, v in R["facts"].items()), ""]
    for k, v in (R.get("mouth") or {}).items(): L += [f"الفم ({k}): تطابق مع الصوت {v['match']}، فرق التوقيت {v['offset_ms']} مللي ثانية، مفتوح وقت السكوت {v['open_in_silence']:.0%}", ""]
    L += ["| رقم | المشكلة | المشهد | الثانية | الخطورة | السبب المحتمل | الإصلاح | الحالة |", "|---|---|---|---|---|---|---|---|"]
    st = {"open": "مفتوحة", "fixed": "انحلت، تأكدت في جولة {r}", "claimed": "عُدّلت، تنتظر إعادة الفحص", "accepted": "مقبولة: {n}", "back": "رجعت بعد الإصلاح"}
    for f in R["findings"]: L.append("| " + " | ".join(str(x).replace("|", "/") for x in (f["id"], f["problem"], f["scene"] or "الكل", "" if f["time"] is None else f["time"], SEV[f["severity"]], f["cause"], f["fix"], st[f["status"]].format(r=f.get("round_closed", ""), n=f.get("note", "")))) + " |")
    if not R["findings"]: L.append("| | لا مشاكل مقاسة | | | | | | |")
    L += ["", "## صور للمراجعة بالعين", "", "افتح كل صورة وسجّل ما تراه بـ `review.py add`. راجع: نص مقصوص أو صغير، تداخل، توازن، تكرار، انتقال ضعيف، حركة جامدة، تشوه أو تغيّر في الشخصية، اتصال العربي واتجاهه.", ""] + [f"- [{'x' if p in R['looked'] else ' '}] {p}" for p in R["pictures"]]
    left = len([p for p in R["pictures"] if p not in R["looked"]]); verdict = f"{len(hard)} مشكلة مفتوحة" if hard else f"باقي {left} صورة ما انشافت" if left else "لا مشاكل مفتوحة، والصور انشافت كلها. القرار الأخير لصاحب الفيديو"
    L += ["", f"**النتيجة:** {verdict}", ""]; (q / "report.md").write_text("\n".join(L), encoding="utf8"); return verdict

def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); s = p.add_subparsers(dest="do", required=True)
    a = s.add_parser("run"); a.add_argument("project"); a.add_argument("video")
    a = s.add_parser("add"); a.add_argument("project"); a.add_argument("--problem", required=True); a.add_argument("--scene", default=""); a.add_argument("--time", type=float); a.add_argument("--severity", choices=SEV, default="medium"); a.add_argument("--cause", default=""); a.add_argument("--fix", default="")
    for n in ("fixed", "accept"): a = s.add_parser(n, help="accept needs a real reason in --note"); a.add_argument("project"); a.add_argument("id", type=int); a.add_argument("--note", required=n == "accept", default="")
    a = s.add_parser("looked", help="mark pictures as looked at"); a.add_argument("project"); a.add_argument("names", nargs="+"); a = s.add_parser("show"); a.add_argument("project"); o = p.parse_args()
    d = pathlib.Path(o.project); q = d / "qa"; rj = q / "report.json"; R = json.loads(rj.read_text(encoding="utf8")) if rj.exists() else dict(round=0, findings=[], next=1)
    if o.do == "run":
        from concurrent.futures import ThreadPoolExecutor
        q.mkdir(exist_ok=True); F = film(d); v = pathlib.Path(o.video)
        if not v.exists(): sys.exit(f"missing {v}")
        with ThreadPoolExecutor() as ex:
            A, B, C, D, E = ex.submit(technical, v, F), ex.submit(engine, d, F), ex.submit(rig, d, F), ex.submit(mouth, d, F), ex.submit(frames, v); tech, facts, fps = A.result(); X = E.result(); new = tech + B.result() + C.result() + D.result()[0] + visual(X, fps or 30, F) + sources(d, F)
        R.update(round=R["round"] + 1, date=datetime.datetime.now().strftime("%Y-%m-%d %H:%M"), video=v.name, facts=facts, mouth=D.result()[1], looked=[]); seen = {f["key"]: f for f in new}
        for f in R["findings"]:
            n = seen.pop(f["key"], None)
            if f["source"] == "eyes": continue  # only eyes can close what eyes found
            if n:
                f.update({k: n[k] for k in ("time", "cause", "fix", "severity")})
                if f["status"] in ("fixed", "claimed"): f["status"] = "back"
            elif f["status"] != "fixed": f.update(status="fixed", round_closed=R["round"])
        for f in seen.values(): f.update(id=R["next"], status="open", round_found=R["round"]); R["next"] += 1; R["findings"].append(f)
        R["pictures"] = pictures(v, d, F, facts.get("duration", 0), fps or 30)
    elif not rj.exists(): sys.exit("run first")
    elif o.do == "add": R["findings"].append({**finding("eyes", o.problem, o.scene, o.time, o.severity, o.cause, o.fix), "key": f"eyes|{R['next']}", "id": R["next"], "status": "open", "round_found": R["round"]}); R["next"] += 1
    elif o.do in ("fixed", "accept"):
        f = next((f for f in R["findings"] if f["id"] == o.id), None) or sys.exit("no such id")
        if o.do == "accept": f.update(status="accepted", note=o.note)
        elif f["source"] == "eyes" and R["round"] > f["round_found"]: f.update(status="fixed", round_closed=R["round"], note=o.note)  # looked at again in a newer render
        else: f.update(status="claimed", note=o.note)
    elif o.do == "looked": R["looked"] = sorted(set(R["looked"]) | {n for n in (R["pictures"] if o.names == ["all"] else o.names) if n in R["pictures"]})
    verdict = write(d, R); print((q / "report.md").read_text(encoding="utf8") if o.do in ("run", "show") else verdict)
    sys.exit(0)
if __name__ == "__main__": main()
