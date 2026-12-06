"""حركة — فحص الفيديو النهائي قبل النشر.

الاستخدام:
    python qa_video.py final.mp4 [--expect-duration 28.26] [--width 1080 --height 1920 --fps 30]

يفحص: المقاس، الفريمات، ترميز الفيديو والصوت، معدل العينة، المدة، الارتفاع (LUFS)، والذروة.
يحتاج FFmpeg/ffprobe.
"""
import argparse, json, re, subprocess, sys

# Windows: when Claude Code runs this, stdout is a pipe in cp1256/cp1252 and ✅/Arabic would crash print()
for _s in (sys.stdout, sys.stderr):
    try:
        _s.reconfigure(encoding='utf-8')
    except Exception:
        pass


def run(cmd):
    p = subprocess.run(cmd, capture_output=True, text=True, encoding='utf8', errors='replace')
    if p.returncode != 0:
        sys.exit(p.stderr[-800:])
    return p


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('video')
    ap.add_argument('--width', type=int, default=1080)
    ap.add_argument('--height', type=int, default=1920)
    ap.add_argument('--fps', type=float, default=30)
    ap.add_argument('--expect-duration', type=float)
    a = ap.parse_args()

    info = json.loads(run(['ffprobe', '-v', 'error', '-show_streams', '-show_format', '-of', 'json', a.video]).stdout)
    v = next((s for s in info['streams'] if s['codec_type'] == 'video'), None)
    au = next((s for s in info['streams'] if s['codec_type'] == 'audio'), None)
    dur = float(info['format']['duration'])
    rows = []

    def check(name, ok, val, want):
        rows.append(('✅' if ok else '❌', name, val, want))

    if v:
        num, den = (int(x) for x in v['r_frame_rate'].split('/'))
        fps = num / den if den else 0
        check('المقاس', (v['width'], v['height']) == (a.width, a.height), f"{v['width']}×{v['height']}", f'{a.width}×{a.height}')
        check('الفريمات', abs(fps - a.fps) < 0.01, f'{fps:g}', f'{a.fps:g}')
        check('ترميز الفيديو', v['codec_name'] == 'h264', v['codec_name'], 'h264')
        check('صيغة البكسل', v.get('pix_fmt') == 'yuv420p', v.get('pix_fmt'), 'yuv420p')
    else:
        check('مسار فيديو', False, 'غير موجود', 'موجود')
    if au:
        check('ترميز الصوت', au['codec_name'] == 'aac', au['codec_name'], 'aac')
        check('معدل العينة', au.get('sample_rate') == '48000', au.get('sample_rate'), '48000')
    else:
        check('مسار صوت', False, 'غير موجود', 'موجود')
    if a.expect_duration:
        check('المدة', abs(dur - a.expect_duration) < 0.1, f'{dur:.2f} ث', f'{a.expect_duration:.2f} ث')
    else:
        rows.append(('ℹ️', 'المدة', f'{dur:.2f} ث', '—'))

    if au:
        p = run(['ffmpeg', '-hide_banner', '-nostats', '-i', a.video, '-af', 'ebur128=peak=true', '-f', 'null', '-'])
        i = re.findall(r'I:\s+(-?[\d.]+) LUFS', p.stderr)
        pk = re.findall(r'Peak:\s+(-?[\d.]+) dBFS', p.stderr)
        if i:
            L = float(i[-1])
            rows.append(('ℹ️' if -20 <= L <= -12 else '⚠️', 'الارتفاع', f'{L} LUFS', '−14 إلى −16 للمنصات'))
        if pk:
            P = float(pk[-1])
            check('الذروة', P <= -1.0, f'{P} dBFS', '≤ −1 dBFS (بدون تشويه)')

    w = max(len(r[1]) for r in rows)
    for s, n, val, want in rows:
        print(f'{s} {n:<{w}}  {val}   (المطلوب: {want})')
    bad = [r for r in rows if r[0] == '❌']
    print('\nالنتيجة:', 'جاهز للنشر' if not bad else f'{len(bad)} مشكلة تحتاج إصلاح')
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
