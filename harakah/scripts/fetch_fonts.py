"""Downloads the two default Arabic fonts and their licences into a folder. Source: github.com/google/fonts, licence: SIL OFL 1.1.
Usage: python fetch_fonts.py <project>/assets/fonts        Ask the person before running it: it downloads files."""
import sys, pathlib, urllib.request
B = "https://raw.githubusercontent.com/google/fonts/main/ofl/"
F = {"NotoKufiArabic-wght.ttf": "notokufiarabic/NotoKufiArabic%5Bwght%5D.ttf", "OFL-NotoKufiArabic.txt": "notokufiarabic/OFL.txt", "OFL-IBMPlexSansArabic.txt": "ibmplexsansarabic/OFL.txt",
     **{f"IBMPlexSansArabic-{w}.ttf": f"ibmplexsansarabic/IBMPlexSansArabic-{w}.ttf" for w in ("Regular", "Medium", "SemiBold", "Bold")}}
if len(sys.argv) != 2 or sys.argv[1].startswith("-"): sys.exit(__doc__)
d = pathlib.Path(sys.argv[1]); d.mkdir(parents=True, exist_ok=True)
for n, u in F.items():
    if (d / n).exists(): print("kept", n); continue
    x = urllib.request.urlopen(B + u, timeout=60).read(); (d / n).write_bytes(x); print("saved", n, len(x))
