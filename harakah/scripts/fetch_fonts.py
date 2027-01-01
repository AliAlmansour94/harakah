"""Downloads the two default Arabic fonts and their licences into a folder. Source: github.com/google/fonts, licence: SIL OFL 1.1.
Usage: python fetch_fonts.py <project>/assets/fonts        Ask the person before running it: it downloads files."""
import hashlib, sys, pathlib, urllib.request
B = "https://raw.githubusercontent.com/google/fonts/d50d12f162efc7bde4ce60f64b03949c56c9f317/ofl/"   # one fixed commit, so the files never change under us
F = {"NotoKufiArabic-wght.ttf": "notokufiarabic/NotoKufiArabic%5Bwght%5D.ttf", "OFL-NotoKufiArabic.txt": "notokufiarabic/OFL.txt", "OFL-IBMPlexSansArabic.txt": "ibmplexsansarabic/OFL.txt",
     **{f"IBMPlexSansArabic-{w}.ttf": f"ibmplexsansarabic/IBMPlexSansArabic-{w}.ttf" for w in ("Regular", "Medium", "SemiBold", "Bold")}}
SHA = {"NotoKufiArabic-wght.ttf": "494f6b61469d7a02a2d63f0fc4930bb007388d8cfe551de5eb98354e100889f3", "OFL-NotoKufiArabic.txt": "07fc70bfeb985cc1a87a8587d0a0c80bab11c86c9dc3fd95b6f0cb332f983e96",
       "OFL-IBMPlexSansArabic.txt": "7e6b2818edbd8f6a01ae80641cc8f16a51080d08fb4e532be3a0b6f74adb07da", "IBMPlexSansArabic-Regular.ttf": "6f611412270a132bbac838da9259d4c68569b4175f3b3b8fa3fa36a30b56dab9",
       "IBMPlexSansArabic-Medium.ttf": "b8363ab9f733dfa4f8e96b8b2102c24b5cf4110fb96d1d3d9a9412f6fb49cf74", "IBMPlexSansArabic-SemiBold.ttf": "597bd5502e5997be4414e4c9c88834b30ff3784250c84f20bce2b20e53ebd467",
       "IBMPlexSansArabic-Bold.ttf": "691e0c891a38637ae6bbdb69700f8042cb0724a137bee615068ffdb92244f61f"}
if len(sys.argv) != 2 or sys.argv[1].startswith("-"): sys.exit(__doc__)
d = pathlib.Path(sys.argv[1]); d.mkdir(parents=True, exist_ok=True)
for n, u in F.items():
    if (d / n).exists(): print("kept", n); continue
    x = urllib.request.urlopen(B + u, timeout=60).read()
    if hashlib.sha256(x).hexdigest() != SHA[n]: sys.exit(f"{n}: the download does not match its known fingerprint, so it was not saved. Try again later, and do not use the file.")
    (d / n).write_bytes(x); print("saved", n, len(x))
