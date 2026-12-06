"""حركة — يستخرج ألوان الشعار ويقترح لوحة ألوان بأدوار.

الاستخدام:
    python brand_colors.py assets/logo.png [--n 6] [--json]

يحتاج Pillow:  pip install pillow
"""
import argparse, colorsys, json, sys

for _s in (sys.stdout, sys.stderr):   # Windows pipes default to cp1252/cp1256
    try:
        _s.reconfigure(encoding='utf-8')
    except Exception:
        pass

try:
    from PIL import Image
except ImportError:
    sys.exit('Pillow غير مثبت: pip install pillow')


def hexc(rgb):
    return '#%02X%02X%02X' % rgb


def lum(rgb):
    r, g, b = [c / 255 for c in rgb]
    f = lambda c: c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)


def contrast(a, b):
    la, lb = sorted([lum(a), lum(b)], reverse=True)
    return (la + 0.05) / (lb + 0.05)


def chroma(rgb):
    h, s, v = colorsys.rgb_to_hsv(*[c / 255 for c in rgb])
    return s * v          # vivid AND bright — a dark teal scores low


def extract(path, n):
    im = Image.open(path).convert('RGBA')
    im.thumbnail((300, 300))
    data = im.get_flattened_data() if hasattr(im, 'get_flattened_data') else im.getdata()
    px = [p[:3] for p in data if p[3] > 200]          # ignore transparent pixels
    if not px:
        sys.exit('الصورة شفافة بالكامل؟')
    q = Image.new('RGB', (len(px), 1))
    q.putdata(px)
    q = q.quantize(colors=n, method=Image.Quantize.MEDIANCUT)
    pal = q.getpalette()[: n * 3]
    counts = sorted(q.getcolors(), reverse=True)
    out = []
    for cnt, idx in counts:
        rgb = tuple(pal[idx * 3: idx * 3 + 3])
        share = cnt / len(px)
        # merge near-duplicates (anti-aliasing shades) into the dominant colour
        near = next((o for o in out if sum((a - b) ** 2 for a, b in zip(o['rgb'], rgb)) < 30 ** 2), None)
        if near:
            near['share'] += share
            continue
        out.append({'hex': hexc(rgb), 'rgb': rgb, 'share': share})
    for o in out:
        o['share'] = round(o['share'], 3)
    return out


def darken(rgb, f):
    return tuple(max(0, int(c * f)) for c in rgb)


def darken_to(rgb, bg, target):
    """Darken rgb step by step until it reaches `target` contrast on bg."""
    f = 1.0
    out = rgb
    while contrast(out, bg) < target and f > 0.2:
        f -= 0.05
        out = darken(rgb, f)
    return out


def suggest(colors):
    # ignore anti-aliasing slivers (<3% of the logo) when picking roles
    main = [c for c in colors if c['share'] >= 0.03] or colors
    cs = [c['rgb'] for c in main]
    dark = min(cs, key=lum)
    light = max(cs, key=lum)
    # accent = most saturated colour that is neither the darkest nor the lightest
    rest = [c for c in cs if c not in (dark, light) and contrast(c, dark) >= 2 and chroma(c) >= 0.15]
    notes = []
    if rest:
        accent = max(rest, key=chroma)
    else:
        # monochrome logo: no colour in it can be an accent → neutral placeholder, user must choose
        accent = (201, 162, 74)
        notes.append('الشعار بدون لون مميز (أبيض/أسود/رمادي): لون التمييز المقترح مؤقت، اطلب من المستخدم يختار لونًا.')
    if lum(dark) > 0.05:                       # logo has no truly dark colour → derive one from the accent
        dark = darken(accent, 0.18)
    if lum(light) < 0.75 or lum(light) > 0.95:  # warm ivory instead of a dim colour or pure white
        light = (242, 238, 223)
    accent_light = darken_to(accent, (255, 255, 255), 3.0)   # accent variant for the light theme
    roles = {
        'main_dark': hexc(dark),
        'light': hexc(light),
        'accent': hexc(accent),
        'accent_on_light': hexc(accent_light),
        'card_light': '#FFFFFF',
    }
    checks = {
        'light_on_dark': round(contrast(light, dark), 2),
        'accent_on_dark': round(contrast(accent, dark), 2),
        'dark_on_light': round(contrast(dark, light), 2),
        'accent_light_on_white': round(contrast(accent_light, (255, 255, 255)), 2),
    }
    if len(rest) > 1:
        others = [hexc(c) for c in sorted(rest, key=chroma, reverse=True)[1:]]
        notes.append('ألوان أخرى في الشعار تصلح كتمييز بديل: ' + ' '.join(others))
    return roles, checks, notes


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('logo')
    ap.add_argument('--n', type=int, default=6)
    ap.add_argument('--json', action='store_true')
    a = ap.parse_args()
    colors = extract(a.logo, a.n)
    roles, checks, notes = suggest(colors)
    if a.json:
        print(json.dumps({'colors': colors, 'roles': roles, 'contrast': checks, 'notes': notes},
                         ensure_ascii=False, indent=2))
        return
    print('ألوان الشعار (حسب المساحة):')
    for c in colors:
        print(f"  {c['hex']}  {c['share'] * 100:5.1f}%")
    print('\nلوحة مقترحة:')
    names = {'main_dark': 'الغامق الرئيسي', 'light': 'الفاتح (نص/خلفية فاتحة)', 'accent': 'التمييز',
             'accent_on_light': 'التمييز للثيم الفاتح/الطباعة', 'card_light': 'البطاقات'}
    for k, v in roles.items():
        print(f'  {names[k]:<24} {v}')
    print('\nالتباين (المطلوب 4.5 فأكثر للنص):')
    for k, v in checks.items():
        flag = 'OK' if v >= 4.5 else ('مقبول للعناوين الكبيرة' if v >= 3 else 'ضعيف')
        print(f'  {k:<22} {v:>5}  {flag}')
    for n in notes:
        print('\nملاحظة: ' + n)


if __name__ == '__main__':
    main()
