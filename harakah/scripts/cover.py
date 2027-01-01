"""Turns cover.html into a 1080x1920 PNG and its 3:4 crop, using Edge or Chrome without a window.
Usage: python cover.py <project>/cover.html cover-01.png"""
import pathlib, shutil, subprocess, sys, tempfile, time
if len(sys.argv) != 3: sys.exit(__doc__)
html, out = pathlib.Path(sys.argv[1]).resolve(), pathlib.Path(sys.argv[2]).resolve()
c = [shutil.which(n) for n in ("msedge", "chrome", "google-chrome", "chromium")] + [p + s for p in ("C:/Program Files (x86)", "C:/Program Files") for s in ("/Microsoft/Edge/Application/msedge.exe", "/Google/Chrome/Application/chrome.exe")]
b = next((p for p in c if p and pathlib.Path(p).exists()), None) or sys.exit("Edge or Chrome not found")
d = tempfile.mkdtemp(); big = pathlib.Path(d) / "x2.png"
subprocess.run([b, "--headless", "--disable-gpu", "--hide-scrollbars", "--allow-file-access-from-files", "--force-device-scale-factor=2", "--virtual-time-budget=4000", "--window-size=1080,1920", f"--user-data-dir={d}/p", f"--screenshot={big}", html.as_uri()], capture_output=True, timeout=90)
for _ in range(40):  # Edge may return before the file is written
    if big.exists() and big.stat().st_size: break
    time.sleep(.25)
else: sys.exit("no screenshot was made")
time.sleep(.5); prev = out.with_name(out.stem + "-grid-preview.png")
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(big), "-vf", "scale=1080:1920:flags=lanczos", "-frames:v", "1", str(out)], check=True)
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(out), "-vf", "crop=1080:1440:0:240", "-frames:v", "1", str(prev)], check=True)
shutil.rmtree(d, ignore_errors=True); print(out, prev, sep="\n")
