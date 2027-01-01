"""Starts a video project from templates/studio, with the engine copied inside so the project stays complete by itself.
Usage: python new_video.py <folder> [--ratio 9:16|4:5|1:1|16:9] [--duration 20] [--fonts <folder with the two fonts>]
Never overwrites: the folder must be new or empty. Downloads nothing."""
import argparse, pathlib, re, shutil, sys
sys.stdout.reconfigure(encoding="utf8")
p = argparse.ArgumentParser(); p.add_argument("folder"); p.add_argument("--ratio", default="9:16"); p.add_argument("--duration", type=float, default=12); p.add_argument("--fonts"); o = p.parse_args()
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
     ('width="1080" height="1920"', f'width="{w}" height="{h}"'), ('data-width="1080" data-height="1920"', f'data-width="{w}" data-height="{h}"'), ('data-duration="12"', f'data-duration="{t}"'))
edit("film-data.js", ('"width": 1080, "height": 1920, "duration": 12', f'"width": {w}, "height": {h}, "duration": {t}'))
# where the sample text and person sit in each frame: text box left, width, top of the two big scenes, top of the title over the person, person's scale, ground line
PLACE = {"4:5": (120, 840, 260, 110, 1.1, 1240), "1:1": (120, 840, 190, 70, .95, 1020), "16:9": (1000, 760, 300, 400, 1.2, 1010)}
if o.ratio in PLACE:
    left, width, top, title, scale, ground = PLACE[o.ratio]
    edit("index.html", ("left: 140px; width: 725px", f"left: {left}px; width: {width}px"), ("top: 430px", f"top: {top}px"), ("top: 420px", f"top: {top}px"), ("top: 330px", f"top: {title}px"))
    edit("cast.js", ("scale: 1.25", f"scale: {scale}")); edit("film.js", ("y: 1500", f"y: {ground}"))
if o.fonts:
    for f in pathlib.Path(o.fonts).glob("*.ttf"): shutil.copy(f, d / "assets/fonts")
need = [n for n in re.findall(r"assets/fonts/([\w.-]+)", (d / "index.html").read_text(encoding="utf8")) if not (d / "assets/fonts" / n).exists()]
print(f"ready: {d}  {w}x{h}, {t} s")
if need: print("fonts still missing:", ", ".join(need), "\nget them once with scripts/fetch_fonts.py (asks for internet) or pass --fonts")
if o.duration != 12: print("the sample scenes are timed for 12 s: rewrite film-data.js, index.html and film.js for this video")
