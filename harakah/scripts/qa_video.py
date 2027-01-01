"""حركة — فحص الفيديو النهائي قبل النشر.

الاستخدام:
    python qa_video.py final.mp4 [--expect-duration 28.26] [--width 1080 --height 1920 --fps 30]

يفحص آليًا (FFmpeg/ffprobe فقط):
- المقاس، الفريمات، ترميز الفيديو والصوت، معدل العينة، المدة
- الارتفاع (LUFS) والذروة الحقيقية (dBTP)
- فريمات سوداء (blackdetect)، صورة متجمدة (freezedetect)، سكوت (silencedetect)
- QR في بطاقة الختام: فقط إذا zbarimg أو مكتبة pyzbar موجودة، وإلا يطلب فحصًا يدويًا.
ثم يطبع ما لا يُفحص آليًا ويحتاج عينك.
"""
import argparse, json, os, re, shutil, subprocess, sys, tempfile

# Windows: when Claude Code runs this, stdout is a pipe in cp1256/cp1252 and ✅/Arabic would crash print()
for _s in (sys.stdout, sys.stderr):
    try:
        _s.reconfigure(encoding='utf-8')
    except Exception:
        pass

BLACK_MIN = 0.3      # ث: أي مقطع أسود أطول = ❌
BLACK_PIX = 0.02     # عتبة "أسود" للبكسل: الأسود الحقيقي فقط، لا الخلفيات الداكنة جدًا (#0B0B0F)
FREEZE_MIN = 2.5     # ث: صورة متجمدة أطول = ⚠️
FREEZE_TAIL = 3.0    # ث: آخر ٣ ث مستثناة (بطاقة الختام ثابتة عن قصد)
SILENCE_MIN = 1.2    # ث: سكوت أطول = ⚠️
SILENCE_TAIL = 2.0   # ث: آخر ٢ ث مستثناة
SILENCE_DB = -50
TRUEPEAK_MAX = -1.0  # dBTP

EYES = [
    'تزامن الكلمات: كل كلمة وبطاقة تظهر لحظة نطقها',
    'النطق: الأسماء والكلمات الخطرة انقرت صح',
    'النص العربي متصل ومن اليمين، ولا حروف مقطّعة',
    'الشعار ظاهر بنسبه الأصلية وما انقص',
    'مقروئية النص: الحجم والتباين ومدة بقائه على الشاشة',
]


def run(cmd):
    p = subprocess.run(cmd, capture_output=True, text=True, encoding='utf8', errors='replace')
    if p.returncode != 0:
        sys.exit(p.stderr[-800:])
    return p


def fmt(t):
    return f'{t:.2f}'


def parse_black(log):
    out = []
    for m in re.finditer(r'black_start:\s*([\d.]+)\s+black_end:\s*([\d.]+)\s+black_duration:\s*([\d.]+)', log):
        out.append((float(m.group(1)), float(m.group(2))))
    return out


def parse_freeze(log, dur):
    starts = [float(x) for x in re.findall(r'freeze_start:\s*([\d.]+)', log)]
    ends = [float(x) for x in re.findall(r'freeze_end:\s*([\d.]+)', log)]
    return [(s, ends[i] if i < len(ends) else dur) for i, s in enumerate(starts)]   # no end = frozen to EOF


def parse_silence(log, dur):
    starts = [float(x) for x in re.findall(r'silence_start:\s*(-?[\d.]+)', log)]
    ends = [float(x) for x in re.findall(r'silence_end:\s*([\d.]+)', log)]
    return [(max(0.0, s), ends[i] if i < len(ends) else dur) for i, s in enumerate(starts)]


def qr_tool():
    if shutil.which('zbarimg'):
        return 'zbarimg'
    try:
        import pyzbar.pyzbar  # noqa: F401
        from PIL import Image  # noqa: F401
        return 'pyzbar'
    except Exception:
        return None


def read_qr(video, t, tool):
    fd, png = tempfile.mkstemp(suffix='.png')
    os.close(fd)
    try:
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', f'{t:.2f}', '-i', video, '-frames:v', '1', png],
                       capture_output=True, check=True)
        if tool == 'zbarimg':
            p = subprocess.run(['zbarimg', '--quiet', '--raw', png], capture_output=True, text=True,
                               encoding='utf8', errors='replace')
            return [l for l in p.stdout.splitlines() if l.strip()]
        from pyzbar.pyzbar import decode
        from PIL import Image
        with Image.open(png) as im:
            return [d.data.decode('utf8', 'replace') for d in decode(im)]
    finally:
        try:
            os.remove(png)
        except OSError:
            pass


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

    def check(name, ok, val, want, fail='❌'):
        rows.append(('✅' if ok else fail, name, val, want))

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

    # one decoding pass for every content check
    cmd = ['ffmpeg', '-hide_banner', '-nostats', '-i', a.video]
    if v:
        cmd += ['-vf', f'blackdetect=d={BLACK_MIN}:pix_th={BLACK_PIX},freezedetect=n=-60dB:d={FREEZE_MIN}']
    if au:
        cmd += ['-af', f'silencedetect=n={SILENCE_DB}dB:d={SILENCE_MIN},ebur128=peak=true']
    cmd += ['-f', 'null', '-']
    p = run(cmd)
    log = p.stderr + p.stdout

    if v:
        blacks = parse_black(log)
        check('فريمات سوداء', not blacks,
              'لا يوجد' if not blacks else '، '.join(f'{fmt(s)}–{fmt(e)} ث' for s, e in blacks),
              f'لا مقطع أسود > {BLACK_MIN:g} ث')
        cut = dur - FREEZE_TAIL
        frozen = [(s, min(e, cut)) for s, e in parse_freeze(log, dur) if min(e, cut) - s > FREEZE_MIN]
        check('صورة متجمدة', not frozen,
              'لا يوجد' if not frozen else '، '.join(f'{fmt(s)}–{fmt(e)} ث' for s, e in frozen),
              f'لا تجمّد > {FREEZE_MIN:g} ث قبل آخر {FREEZE_TAIL:g} ث', fail='⚠️')
    if au:
        cut = dur - SILENCE_TAIL
        silent = [(s, min(e, cut)) for s, e in parse_silence(log, dur) if min(e, cut) - s > SILENCE_MIN]
        check('سكوت', not silent,
              'لا يوجد' if not silent else '، '.join(f'{fmt(s)}–{fmt(e)} ث' for s, e in silent),
              f'لا سكوت > {SILENCE_MIN:g} ث قبل آخر {SILENCE_TAIL:g} ث', fail='⚠️')
        i = re.findall(r'I:\s+(-?[\d.]+) LUFS', log)
        tp = re.findall(r'Peak:\s+(-?[\d.]+|-inf) dBFS', log)
        if i:
            L = float(i[-1])
            rows.append(('ℹ️' if -20 <= L <= -12.5 else '⚠️', 'الارتفاع', f'{L} LUFS', '−14 إلى −16 للمنصات'))
        if tp:
            P = float(tp[-1])
            check('الذروة الحقيقية', P <= TRUEPEAK_MAX, f'{P} dBTP', f'≤ {TRUEPEAK_MAX:g} dBTP (بدون تشويه)', fail='⚠️')

    qr_note = None
    tool = qr_tool() if v else None
    if tool:
        t = max(0.0, dur - 1.0)
        found = read_qr(a.video, t, tool)
        check('QR في الختام', bool(found), '، '.join(found) if found else f'ما انقرى عند {fmt(t)} ث',
              f'رابط يُقرأ ({tool})', fail='⚠️')
    else:
        qr_note = 'ℹ️ فحص QR يدوي: صوّره بجوالك (لا zbarimg ولا pyzbar صالحة للعمل على هذا الجهاز)'

    print('فُحص آليًا')
    w = max(len(r[1]) for r in rows)
    for s, n, val, want in rows:
        print(f'{s} {n:<{w}}  {val}   (المطلوب: {want})')
    if qr_note:
        print(qr_note)

    print('\nيحتاج عينك (ما يُفحص آليًا)')
    for e in EYES:
        print(f'☐ {e}')

    bad = [r for r in rows if r[0] == '❌']
    warn = [r for r in rows if r[0] == '⚠️']
    if bad:
        verdict = f'{len(bad)} مشكلة تحتاج إصلاح'
    elif warn:
        verdict = f'لا أخطاء آلية، و{len(warn)} تنبيه يستاهل نظرة'
    else:
        verdict = 'الفحص الآلي سليم، باقي فحص العين'
    print('\nالنتيجة:', verdict)
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
