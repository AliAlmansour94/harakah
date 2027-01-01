"""Starts a video project from templates/studio, with the engine copied inside so the project stays complete by itself.
Usage: python new_video.py <folder> [--ratio 9:16|4:5|1:1|16:9] [--duration 20] [--fonts <folder with the two fonts>]
Never overwrites: the folder must be new or empty. Downloads nothing."""
import argparse, pathlib, re, shutil, sys
sys.stdout.reconfigure(encoding="utf8")
p = argparse.ArgumentParser(); p.add_argument("folder"); p.add_argument("--ratio", default="9:16"); p.add_argument("--duration", type=float, default=14); p.add_argument("--fonts"); o = p.parse_args()
SIZE = {"9:16": (1080, 1920, "portrait"), "4:5": (1080, 1350, "portrait"), "1:1": (1080, 1080, "square"), "16:9": (1920, 1080, "landscape")}
if o.ratio not in SIZE: sys.exit("ratio: " + ", ".join(SIZE))
w, h, res = SIZE[o.ratio]; root = pathlib.Path(__file__).resolve().parent.parent; d = pathlib.Path(o.folder)
if d.exists() and any(d.iterdir()): sys.exit(f"{d} is not empty. Choose a new folder, or edit the project that is there.")
shutil.copytree(root / "templates/studio", d, dirs_exist_ok=True); shutil.copytree(root / "engine", d / "engine"); (d / "assets/fonts").mkdir(parents=True, exist_ok=True)
t = f"{o.duration:g}"
def edit(name, *pairs):
    f = d / name; s = f.read_text(encoding="utf8")
    for a, b in pairs: s = s.replace(a, b)
    f.write_text(s, encoding="utf8", newline="\n")
edit("index.html", ('data-resolution="portrait"', f'data-resolution="{res}"'), ("width=1080, height=1920", f"width={w}, height={h}"), ("width: 1080px; height: 1920px", f"width: {w}px; height: {h}px"),
     ('width="1080" height="1920"', f'width="{w}" height="{h}"'), ('data-width="1080" data-height="1920"', f'data-width="{w}" data-height="{h}"'), ('data-duration="14"', f'data-duration="{t}"'))
edit("film-data.js", ('"width": 1080, "height": 1920, "duration": 14', f'"width": {w}, "height": {h}, "duration": {t}'))
# fonts: the folder given, or the ones an earlier video next to this one already has
near = [pathlib.Path(o.fonts)] if o.fonts else sorted({f.parent for f in d.resolve().parent.glob("*/assets/fonts/NotoKufiArabic*.ttf") if d.resolve() not in f.parents})[:1]
for n in near:
    for f in [*n.glob("*.ttf"), *n.glob("OFL*.txt")]: shutil.copy(f, d / "assets/fonts")
need = [n for n in re.findall(r"assets/fonts/([\w.-]+)", (d / "index.html").read_text(encoding="utf8")) if not (d / "assets/fonts" / n).exists()]
print(f"ready: {d}  {w}x{h}, {t} s")
if need: print("❌ الخطوط ناقصة:", ", ".join(need), f"\nلا تصدّر قبلها، فالفيديو يطلع بخط النظام. مرة وحدة بعد إذن المستخدم (تنزيل ~1.2MB من github.com/google/fonts):\n  python \"{root / 'scripts/fetch_fonts.py'}\" \"{d / 'assets/fonts'}\"")
if o.duration != 14: print("the sample scenes are timed for 14 s: rewrite film-data.js, index.html and film.js for this video")
