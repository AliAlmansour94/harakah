"""One picture for review: a frame per scene with the covered areas of TikTok tinted red, or two versions side by side.
Usage: python review_sheet.py video.mp4 1.2,4.5,8 sheet.png              (safe areas: top 10%, right 12%, bottom 18%)
       python review_sheet.py new.mp4 1.2,4.5,8 compare.png --old old.mp4   (top row old, bottom row new, no tint)"""
import argparse, subprocess, sys
a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); a.add_argument("video"); a.add_argument("times"); a.add_argument("out"); a.add_argument("--old"); o = a.parse_args()
ts = [float(t) for t in o.times.split(",")]; rows = [o.old, o.video] if o.old else [o.video]; n = len(ts)
tint = "" if o.old else "drawbox=0:0:iw:ih*0.10:red@0.18:fill,drawbox=iw*0.88:0:iw*0.12:ih:red@0.18:fill,drawbox=0:ih*0.82:iw:ih*0.18:red@0.18:fill,"
cmd = ["ffmpeg", "-v", "error", "-y"]; f = []
for v in rows:
    for t in ts: cmd += ["-ss", str(t), "-i", v]
for i in range(n * len(rows)): f.append(f"[{i}:v]trim=end_frame=1,{tint}scale=400:-2,setsar=1[f{i}]")
for r in range(len(rows)): f.append("".join(f"[f{r * n + i}]" for i in range(n)) + (f"hstack=inputs={n}" if n > 1 else "null") + f"[r{r}]")
f.append("[r0][r1]vstack[o]" if o.old else "[r0]null[o]")
sys.exit(subprocess.run(cmd + ["-filter_complex", ";".join(f), "-map", "[o]", "-frames:v", "1", o.out]).returncode)
