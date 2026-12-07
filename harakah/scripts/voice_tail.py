"""حركة — يلصق مقطع ختام محفوظ (الشعار الصوتي) بعد التعليق، بوقفة ومستوى صوت متطابق.

الاستخدام:
    python voice_tail.py voice.mp3 assets/slogan-voice.wav --pause 0.35 --out voiceover.wav

- يقيس ارتفاع (LUFS) الصوت الرئيسي، ويضبط مقطع الختام على نفس المستوى.
- يطبع مدة كل جزء، ووقت بداية الختام ونهايته (لتوقيت بطاقة الختام).
يحتاج FFmpeg في PATH.
"""
import argparse, json, re, subprocess, sys

for _s in (sys.stdout, sys.stderr):   # Windows pipes default to cp1252/cp1256
    try:
        _s.reconfigure(encoding='utf-8')
    except Exception:
        pass


def run(cmd):
    p = subprocess.run(cmd, capture_output=True, text=True, encoding='utf8', errors='replace')
    if p.returncode != 0:
        sys.exit(p.stderr[-800:])
    return p


def duration(f):
    p = run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'json', f])
    return float(json.loads(p.stdout)['format']['duration'])


def lufs(f):
    p = run(['ffmpeg', '-hide_banner', '-nostats', '-i', f, '-af', 'ebur128', '-f', 'null', '-'])
    m = re.findall(r'I:\s+(-?[\d.]+) LUFS', p.stderr)
    return float(m[-1]) if m else None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('voice')
    ap.add_argument('tail')
    ap.add_argument('--pause', type=float, default=0.35)
    ap.add_argument('--out', required=True)
    ap.add_argument('--rate', type=int, default=48000)
    a = ap.parse_args()

    dv, dt = duration(a.voice), duration(a.tail)
    lv, lt = lufs(a.voice), lufs(a.tail)
    gain = (lv - lt) if (lv is not None and lt is not None) else 0.0
    print(f'الصوت: {dv:.3f} ث ({lv} LUFS) · الختام: {dt:.3f} ث ({lt} LUFS) · تعديل الختام: {gain:+.1f} dB')

    filt = (
        f'[0:a]aresample={a.rate},aformat=channel_layouts=stereo[v];'
        f'[1:a]aresample={a.rate},aformat=channel_layouts=stereo,volume={gain:.2f}dB[t];'
        f'anullsrc=r={a.rate}:cl=stereo,atrim=duration={a.pause}[s];'
        f'[v][s][t]concat=n=3:v=0:a=1[out]'
    )
    # WAV = PCM بلا فقد؛ أي امتداد ثاني (mp3، m4a…) يختار FFmpeg ترميزه من الامتداد
    codec = ['-c:a', 'pcm_s16le'] if a.out.lower().endswith('.wav') else []
    run(['ffmpeg', '-y', '-hide_banner', '-i', a.voice, '-i', a.tail, '-filter_complex', filt,
         '-map', '[out]', *codec, a.out])
    total = duration(a.out)
    start = dv + a.pause
    print(f'تم: {a.out} · المدة {total:.3f} ث')
    print(f'الختام يبدأ عند {start:.2f} ث وينتهي عند {start + dt:.2f} ث')
    print(f'مدة الفيديو المقترحة (ختام + ~1.5 ث ثبات): {start + dt + 1.5:.2f} ث')


if __name__ == '__main__':
    main()
