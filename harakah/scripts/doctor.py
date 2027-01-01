"""حركة — فحص جاهزية الجهاز قبل أول فيديو.

الاستخدام:
    python doctor.py

يفحص: Node (22.19+)، npm/npx، FFmpeg وffprobe، Python (3.9+)، HyperFrames (الإضافة والمحرك وإحصائيات الاستخدام)، والتنبيهات: numpy وPillow وWhisper وEdge/Chrome وأمر claude وGit،
ووجود ELEVENLABS_API_KEY (بدون طباعته). لا يتصل بالإنترنت: HyperFrames يُفحص بـ `npx --no-install`
وبالبحث عن إضافة Claude Code على القرص، بدون أي تنزيل.

رمز الخروج: 0 إذا الأساسيات موجودة، 1 إذا ناقص أساسي. الاختياري الناقص لا يُفشل الفحص.
بدون مكتبات خارجية.
"""
import glob, json, os, re, shutil, subprocess, sys

for _s in (sys.stdout, sys.stderr):   # Windows pipes default to cp1252/cp1256
    try:
        _s.reconfigure(encoding='utf-8')
    except Exception:
        pass

OK, WARN, BAD = '✅', '⚠️', '❌'
ENGINE = '0.9.72'   # نسخة المحرك اللي تشغّلها القوالب وreview.py
rows = []          # (mark, name, found, fix)
missing_core = []


def add(mark, name, found, fix='', core=False):
    rows.append((mark, name, found, fix))
    if mark == BAD and core:
        missing_core.append(name)


def run(cmd, timeout=20):
    """Run a local command; return (returncode, stdout+stderr) or (None, reason)."""
    try:
        p = subprocess.run(cmd, capture_output=True, text=True, encoding='utf8', errors='replace',
                           timeout=timeout, stdin=subprocess.DEVNULL)
        return p.returncode, (p.stdout or '') + (p.stderr or '')
    except subprocess.TimeoutExpired:
        return None, 'انتهت المهلة'
    except OSError as e:
        return None, str(e)


def version_of(out):
    m = re.search(r'(\d+)\.(\d+)(?:\.(\d+))?', out or '')
    return tuple(int(x or 0) for x in m.groups()) if m else None


def vstr(v):
    return '.'.join(str(x) for x in v) if v else '?'


FIX = {
    'node': 'ثبّت Node.js LTS (22.19 أو أحدث). Windows: winget install OpenJS.NodeJS.LTS · ماك: brew install node',
    'npm': 'npm وnpx يجون مع Node.js: أعد تثبيت Node.js من nodejs.org أو بالأمر نفسه أعلاه',
    'ffmpeg': 'ثبّت FFmpeg. Windows: winget install Gyan.FFmpeg ثم أغلق الطرفية وافتحها (وفي تطبيق سطح المكتب: أغلق التطبيق كاملًا وافتحه) · ماك: brew install ffmpeg',
    'python': 'ثبّت Python 3.9 أو أحدث. Windows: winget install Python.Python.3.12 · ماك: brew install python',
    'pillow': 'مطلوب فقط لاستخراج ألوان الشعار: python -m pip install Pillow (ماك: python3 -m pip install Pillow)',
    'numpy': 'مطلوب للمؤثرات ومزامنة الفم وفحص الجودة: python -m pip install numpy',
    'whisper': 'مطلوب لتوقيت كلمات صوت جاهز: نسخة FFmpeg الكاملة (Gyan.FFmpeg)، والنموذج من references/setup.md القسم ٤',
    'browser': 'مطلوب لتصوير الغلاف فقط (scripts/cover.py): ثبّت Microsoft Edge أو Google Chrome',
    'hf': 'ثبّت إضافة HyperFrames بنفسك في Claude Code: claude plugin marketplace add heygen-com/hyperframes ثم claude plugin install hyperframes@hyperframes',
    'claude': 'تطبيق سطح المكتب لا يركّب أمر claude دائمًا، وتحتاجه لتركيب إضافة HyperFrames فقط. الطريقة في references/setup.md القسم ١',
    'git': 'قد يحتاجه تركيب إضافة HyperFrames لأنها تنزل من GitHub. Windows: winget install Git.Git · ماك: xcode-select --install',
    'engine': 'لا تحتاج شيئًا: ينزل وحده أول مرة تفحص فيها فيديو، ويحتاج إنترنت',
    'telemetry': f'HyperFrames يرسل إحصائيات استخدام لأصحابه ما لم توقفها: npx --yes hyperframes@{ENGINE} telemetry disable',
    'key': 'اختياري (خيار "ثبّت الأدوات"): أضف ELEVENLABS_API_KEY كمتغير بيئة، الخطوات في references/setup.md القسم ٣. بدونه ترفع الصوت بنفسك.',
}


def check_node():
    exe = shutil.which('node')
    if not exe:
        add(BAD, 'Node.js', 'غير موجود', FIX['node'], core=True)
        return
    code, out = run([exe, '--version'])
    v = version_of(out)
    if code == 0 and v and v >= (22, 19, 0):
        add(OK, 'Node.js', vstr(v))
    else:
        add(BAD, 'Node.js', f'{vstr(v)} (المطلوب 22.19+)', FIX['node'], core=True)


def check_npm():
    for name in ('npm', 'npx'):
        exe = shutil.which(name)
        if not exe:
            add(BAD, name, 'غير موجود', FIX['npm'], core=True)
            continue
        code, out = run([exe, '--version'])
        v = version_of(out)
        if code == 0 and v:
            add(OK, name, vstr(v))
        else:
            add(BAD, name, 'لا يعمل', FIX['npm'], core=True)


def check_ffmpeg():
    for name in ('ffmpeg', 'ffprobe'):
        exe = shutil.which(name)
        if not exe:
            add(BAD, name, 'غير موجود', FIX['ffmpeg'], core=True)
            continue
        code, out = run([exe, '-version'])
        m = re.search(r'version\s+(\S+)', out or '')
        if code == 0:
            add(OK, name, m.group(1) if m else 'موجود')
        else:
            add(BAD, name, 'لا يعمل', FIX['ffmpeg'], core=True)


def check_python():
    v = sys.version_info[:3]
    if v >= (3, 9):
        add(OK, 'Python', vstr(v))
    else:
        add(BAD, 'Python', f'{vstr(v)} (المطلوب 3.9+)', FIX['python'], core=True)


def check_pillow():
    try:
        import PIL
        add(OK, 'Pillow (اختياري)', getattr(PIL, '__version__', 'موجود'))
    except Exception:
        add(WARN, 'Pillow (اختياري)', 'غير موجود', FIX['pillow'])


def check_numpy():
    try:
        import numpy
        add(OK, 'numpy (لفحص التسليم)', numpy.__version__)
    except Exception:
        add(WARN, 'numpy (لفحص التسليم)', 'غير موجود: تبدأ بدونه، لكن review.py وsound_mix.py لا يعملان', FIX['numpy'])


def check_whisper():
    exe = shutil.which('ffmpeg')
    if not exe:
        return
    code, out = run([exe, '-hide_banner', '-filters'])
    has = bool(re.search(r'\bwhisper\b', out or ''))
    add(OK if has else WARN, 'مرشّح Whisper (اختياري)', 'موجود في FFmpeg' if has else 'غير موجود في هذه النسخة', FIX['whisper'])
    found = glob.glob(os.path.join(os.path.expanduser('~'), '.cache', 'hyperframes', 'whisper', 'models', 'ggml-*.bin'))
    add(OK if found else WARN, 'نموذج Whisper (اختياري)', '، '.join(os.path.basename(f) for f in found) if found else 'غير موجود', FIX['whisper'])


def check_browser():
    paths = [os.path.join(os.environ.get(v, ''), *p) for v in ('ProgramFiles', 'ProgramFiles(x86)', 'LOCALAPPDATA') if os.environ.get(v)
             for p in (('Microsoft', 'Edge', 'Application', 'msedge.exe'), ('Google', 'Chrome', 'Application', 'chrome.exe'))]
    paths += ['/Applications/Google Chrome.app', '/Applications/Microsoft Edge.app']
    hit = next((p for p in paths if os.path.exists(p)), None) or shutil.which('google-chrome') or shutil.which('chromium') or shutil.which('msedge')
    add(OK if hit else WARN, 'Edge أو Chrome (اختياري)', 'موجود' if hit else 'غير موجود', FIX['browser'])


def check_install_tools():
    for name, label in (('claude', 'أمر claude'), ('git', 'Git')):
        hit = shutil.which(name)
        add(OK if hit else WARN, f'{label} (لتركيب الإضافة)', 'موجود' if hit else 'غير موجود', FIX[name])


def check_engine():
    """The pinned engine in npx's own cache. Reads the disk only: does not download it and does not run it."""
    roots = [os.environ.get('npm_config_cache'), os.path.join(os.path.expanduser('~'), '.npm')]
    if os.environ.get('LOCALAPPDATA'):
        roots.append(os.path.join(os.environ['LOCALAPPDATA'], 'npm-cache'))
    have = False
    for r in filter(None, roots):
        for f in glob.glob(os.path.join(r, '_npx', '*', 'node_modules', 'hyperframes', 'package.json')):
            try:
                with open(f, encoding='utf8') as h:
                    have = have or json.load(h).get('version') == ENGINE
            except (OSError, ValueError):
                pass
    add(OK if have else WARN, f'محرك القوالب {ENGINE}', 'منزّل على الجهاز (لم يُشغَّل في هذا الفحص)' if have else 'لم ينزل بعد', FIX['engine'])


def check_telemetry():
    off = any(os.environ.get(k) == '1' for k in ('HYPERFRAMES_NO_TELEMETRY', 'DO_NOT_TRACK'))
    try:
        with open(os.path.join(os.path.expanduser('~'), '.hyperframes', 'config.json'), encoding='utf8') as h:
            off = off or json.load(h).get('telemetryEnabled') is False
    except (OSError, ValueError, AttributeError):
        pass
    add(OK if off else WARN, 'إحصائيات HyperFrames', 'موقوفة' if off else 'مفعّلة', FIX['telemetry'])


def find_hf_plugin():
    home = os.path.expanduser('~')
    pats = [os.path.join(home, '.claude', 'plugins', 'cache', '*', 'hyperframes', '*', 'skills', 'hyperframes', 'SKILL.md'),
            # من 0.10 صار مصدر الإضافة مجلد skills نفسه، فلا يوجد مجلد فرعي بهذا الاسم
            os.path.join(home, '.claude', 'plugins', 'cache', '*', 'hyperframes', '*', 'hyperframes', 'SKILL.md'),
            os.path.join(home, '.claude', 'skills', 'hyperframes', 'SKILL.md')]
    found = []
    for p in pats:
        found += glob.glob(p)
    vers = []
    for f in found:
        m = re.search(r'hyperframes[\\/](\d+\.\d+\.\d+)[\\/]', f)
        vers.append(m.group(1) if m else 'سكيل مستقل')
    return sorted(set(vers))


def check_hyperframes():
    npx = shutil.which('npx')
    cli = None
    if npx:
        code, out = run([npx, '--no-install', 'hyperframes', '--version'], timeout=60)
        v = version_of(out) if code == 0 else None
        if v:
            cli = vstr(v)
    plugin = find_hf_plugin()
    if cli:
        add(OK, 'HyperFrames CLI', cli)
        code, out = run([npx, '--no-install', 'hyperframes', 'doctor'], timeout=120)
        if code == 0:
            add(OK, 'hyperframes doctor', 'ناجح')
        elif code is None:
            add(WARN, 'hyperframes doctor', out, 'شغّل npx --yes hyperframes@0.9.72 doctor بنفسك وشوف التفاصيل')
        else:
            last = [l for l in (out or '').splitlines() if l.strip()][-1:] or ['فشل']
            add(WARN, 'hyperframes doctor', last[0][:120], 'شغّل npx --yes hyperframes@0.9.72 doctor بنفسك وأصلح ما يذكره (غالبًا FFmpeg أو المتصفح)')
    if plugin:
        add(OK, 'إضافة HyperFrames', '، '.join(plugin))
        if not cli:
            add(OK, 'HyperFrames CLI', f'لا نسخة عامة في npx، وهذا طبيعي: القوالب تشغّل {ENGINE} برقمها')
    if not cli and not plugin:
        add(BAD, 'HyperFrames', 'غير موجود', FIX['hf'], core=True)


def check_key():
    if os.environ.get('ELEVENLABS_API_KEY'):
        add(OK, 'ELEVENLABS_API_KEY', 'موجود (القيمة غير معروضة)')
    else:
        add(WARN, 'ELEVENLABS_API_KEY', 'غير موجود', FIX['key'])


def main():
    check_node()
    check_npm()
    check_ffmpeg()
    check_python()
    check_pillow()
    check_numpy()
    check_whisper()
    check_browser()
    check_install_tools()
    check_telemetry()     # قبل أي تشغيل للمحرك
    os.environ.setdefault('HYPERFRAMES_NO_TELEMETRY', '1')   # لهذا الفحص فقط
    check_hyperframes()
    check_engine()
    check_key()

    w = max(len(r[1]) for r in rows)
    for mark, name, found, fix in rows:
        print(f'{mark} {name:<{w}}  {found}')
        if fix and mark != OK:
            print(f'   {"":<{w}}  ← كيف تصلحه: {fix}')
    print()
    if missing_core:
        print(f'النتيجة: ناقص أساسي ({"، ".join(missing_core)}). أصلحه ثم أعد: python scripts/doctor.py')
        sys.exit(1)
    print('النتيجة: الأساسيات جاهزة' + (' (فيه اختياري ناقص، ما يمنع البدء)' if any(r[0] == WARN for r in rows) else ''))
    sys.exit(0)


if __name__ == '__main__':
    main()
