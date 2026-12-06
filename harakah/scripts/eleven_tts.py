"""حركة — توليد تعليق صوتي من ElevenLabs مع توقيت كل كلمة.

الاستخدام:
    python eleven_tts.py --text-file voice.txt --voice-id <ID> --out 06-12-2026/voice
        [--model eleven_v4] [--stability 0.6] [--similarity 0.75] [--language ar]
    python eleven_tts.py --list-voices
    python eleven_tts.py --list-models
    python eleven_tts.py --from-json voice.timestamps.json --out voice   # يعيد بناء words.json بدون توليد

المفتاح من متغير البيئة ELEVENLABS_API_KEY (لا تكتبه في أي ملف).

المخرجات:
    <out>.mp3               الصوت
    <out>.timestamps.json   رد ElevenLabs الخام (توقيت كل حرف)
    <out>.words.json        [{"word": "...", "start": 0.06, "end": 0.42}, ...]
    <out>.srt               ترجمة بالجمل
بدون مكتبات خارجية.
"""
import argparse, base64, json, os, sys, urllib.error, urllib.request

for _s in (sys.stdout, sys.stderr):   # Windows pipes default to cp1252/cp1256
    try:
        _s.reconfigure(encoding='utf-8')
    except Exception:
        pass

API = 'https://api.elevenlabs.io'
SENT_END = set('.!?؟…،,:؛')


def req(method, path, body=None):
    key = os.environ.get('ELEVENLABS_API_KEY')
    if not key:
        sys.exit('ELEVENLABS_API_KEY غير موجود. شوف references/setup.md')
    data = json.dumps(body).encode('utf8') if body is not None else None
    r = urllib.request.Request(API + path, data=data, method=method,
                               headers={'xi-api-key': key, 'Content-Type': 'application/json'})
    try:
        with urllib.request.urlopen(r, timeout=180) as resp:
            return json.loads(resp.read().decode('utf8'))
    except urllib.error.HTTPError as e:
        sys.exit(f'ElevenLabs {e.code}: {e.read().decode("utf8", "replace")[:500]}')


def words_from_alignment(al):
    chars, starts, ends = al['characters'], al['character_start_times_seconds'], al['character_end_times_seconds']
    words, cur, s, e = [], '', None, None
    depth = 0
    for ch, a, b in zip(chars, starts, ends):
        # audio tags like [calm] or [speaking softly] are not spoken words → treat as spaces
        if ch == '[':
            depth += 1
        if depth:
            if ch == ']':
                depth -= 1
            ch = ' '
        if ch.isspace():
            if cur:
                words.append({'word': cur, 'start': round(s, 3), 'end': round(e, 3)})
            cur, s, e = '', None, None
            continue
        if s is None:
            s = a
        cur += ch
        e = b
    if cur:
        words.append({'word': cur, 'start': round(s, 3), 'end': round(e, 3)})
    # a token that is only punctuation ("!" after a space) belongs to the previous word
    merged = []
    for w in words:
        if merged and all(c in SENT_END or c in '"\'«»()-–—' for c in w['word']):
            merged[-1]['word'] += w['word']
            merged[-1]['end'] = w['end']
        else:
            merged.append(w)
    return merged


def ts(t):
    ms = int(round(t * 1000))
    h, ms = divmod(ms, 3600000)
    m, ms = divmod(ms, 60000)
    s, ms = divmod(ms, 1000)
    return f'{h:02d}:{m:02d}:{s:02d},{ms:03d}'


def srt_from_words(words, max_words=8):
    cues, cur = [], []
    for w in words:
        cur.append(w)
        if w['word'][-1] in SENT_END or len(cur) >= max_words:
            cues.append(cur)
            cur = []
    if cur:
        cues.append(cur)
    out = []
    for i, c in enumerate(cues, 1):
        out.append(f"{i}\n{ts(c[0]['start'])} --> {ts(c[-1]['end'])}\n{' '.join(w['word'] for w in c)}\n")
    return '\n'.join(out)


def write_outputs(out, resp, audio=True):
    os.makedirs(os.path.dirname(os.path.abspath(out)) or '.', exist_ok=True)
    if audio:
        with open(out + '.mp3', 'wb') as f:
            f.write(base64.b64decode(resp['audio_base64']))
        with open(out + '.timestamps.json', 'w', encoding='utf8') as f:
            json.dump({k: v for k, v in resp.items() if k != 'audio_base64'}, f, ensure_ascii=False)
    al = resp.get('normalized_alignment') or resp.get('alignment')
    words = words_from_alignment(al)
    with open(out + '.words.json', 'w', encoding='utf8') as f:
        json.dump(words, f, ensure_ascii=False, indent=1)
    with open(out + '.srt', 'w', encoding='utf8') as f:
        f.write(srt_from_words(words))
    dur = words[-1]['end'] if words else 0
    print(f'كلمات: {len(words)} · آخر كلمة تنتهي عند {dur:.2f} ث')
    for w in words[:6]:
        print(f"  {w['start']:6.2f}–{w['end']:6.2f}  {w['word']}")
    if len(words) > 6:
        print('  …')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--text-file')
    ap.add_argument('--voice-id')
    ap.add_argument('--out')
    ap.add_argument('--model', default='eleven_v4')
    ap.add_argument('--stability', type=float, default=0.6)
    ap.add_argument('--similarity', type=float, default=0.75)
    ap.add_argument('--language', default='ar')
    ap.add_argument('--format', default='mp3_44100_128')
    ap.add_argument('--list-voices', action='store_true')
    ap.add_argument('--list-models', action='store_true')
    ap.add_argument('--from-json', help='rebuild words/srt from a saved timestamps.json')
    a = ap.parse_args()

    if a.list_voices:
        for v in req('GET', '/v2/voices?page_size=100').get('voices', []):
            print(f"{v['voice_id']}  {v.get('name')}  {v.get('labels', {})}")
        return
    if a.list_models:
        for m in req('GET', '/v1/models'):
            if m.get('can_do_text_to_speech'):
                print(f"{m['model_id']}  {m.get('name')}")
        return
    if a.from_json:
        if not a.out:
            sys.exit('--out مطلوب')
        write_outputs(a.out, json.load(open(a.from_json, encoding='utf8')), audio=False)
        return
    if not (a.text_file and a.voice_id and a.out):
        sys.exit('المطلوب: --text-file و --voice-id و --out')
    text = open(a.text_file, encoding='utf8').read().strip()
    body = {
        'text': text,
        'model_id': a.model,
        'language_code': a.language,
        'voice_settings': {'stability': a.stability, 'similarity_boost': a.similarity},
    }
    print(f'أولّد {len(text)} حرف بالنموذج {a.model}…')
    resp = req('POST', f'/v1/text-to-speech/{a.voice_id}/with-timestamps?output_format={a.format}', body)
    write_outputs(a.out, resp)
    print(f'تم: {a.out}.mp3')


if __name__ == '__main__':
    main()
