# تجهيز البيئة (مرة وحدة)

اشرح للمستخدم كل خطوة بلغة بسيطة، وخطوة وحدة كل مرة إذا كان غير تقني. الأوامر أدناه لـ Windows (PowerShell)، ومعها البديل لماك.

## ١. المتطلبات الأساسية

| الأداة | ليش | التحقق |
|---|---|---|
| **Claude Code** | هو "المصمم" اللي يبني الفيديو | `claude --version` |
| **Node.js 22.19 أو أحدث** | HyperFrames يشتغل عليه | `node -v` |
| **FFmpeg** | تصدير MP4 ودمج الصوت والفحص | `ffmpeg -version` |
| **Python 3** | سكربتات السكيل | `python --version` |

تثبيت سريع على Windows:
```powershell
winget install OpenJS.NodeJS.LTS
winget install Gyan.FFmpeg
winget install Python.Python.3.12
```
ماك: `brew install node ffmpeg python`.
بعد التثبيت: **أغلق الطرفية وافتحها من جديد** حتى تنقرأ المسارات.

## ٢. HyperFrames (محرك الفيديو)

الطريقة الموصى بها: إضافة Claude Code (المستخدم ينفذها بنفسه):
```bash
claude plugin marketplace add heygen-com/hyperframes
claude plugin install hyperframes@hyperframes
```
ثم جلسة Claude Code جديدة (أو `/reload-plugins`).

البديل: السكيلات المستقلة:
```bash
npx skills add heygen-com/hyperframes
```
ثم جلسة جديدة.

وللتشغيل بلا تثبيت، وهو اللي تستخدمه القوالب برقم نسخة ثابت: `npx --yes hyperframes@0.9.72 <command>`.

التحقق من كل شي:
```bash
npx hyperframes doctor
```
أي خطأ فيه (FFmpeg، Node، المتصفح) يتصلح قبل أول فيديو.

## ٣. ElevenLabs (التعليق الصوتي)

المستخدم يختار واحد من خيارين، ويُحفظ اختياره في `CLAUDE.md` (مصدر الصوت):

**الخيار (أ) ارفع الصوت بنفسك، بدون تثبيت (أسهل للبداية):** المستخدم يولّد الصوت من موقع ElevenLabs بالنص والإعدادات اللي تعطيه، وينزّل الملف في مجلد الفيديو.

**الخيار (ب) ثبّت الأدوات (أسرع ويعطي توقيت كل كلمة):**
1. من elevenlabs.io: الحساب ← API Keys ← إنشاء مفتاح.
2. احفظه كمتغير بيئة (**لا تكتبه في أي ملف أو محادثة**):
   - Windows: `setx ELEVENLABS_API_KEY "المفتاح"` ثم افتح طرفية جديدة.
   - ماك: أضف `export ELEVENLABS_API_KEY="المفتاح"` إلى `~/.zshrc`.
3. رقم الصوت (Voice ID): من صفحة الصوت في ElevenLabs ← نسخ ID. احفظه في `CLAUDE.md` في قسم الصوت.
4. جرّب: `python scripts/eleven_tts.py --list-voices`

> كل توليد يستهلك من رصيد ElevenLabs. اعتمد السكربت قبل التوليد، وولّد الجمل الصعبة لحالها لما تجرب النطق.

## ٤. التفريغ بالكلمات (اختياري، لما يكون الصوت مسجل يدويًا)

إذا الصوت من موقع ElevenLabs أو تسجيل بشري، نحتاج توقيت الكلمات:
- **HyperFrames**: سكيل `/media-use` فيه التفريغ، أو اطلب "فرّغ الصوت بتوقيت الكلمات".
- **`scripts/transcribe.py`** (الموصى به، محلي ومجاني): يستخدم مرشّح Whisper الموجود داخل FFmpeg، بلا برنامج منفصل. يحتاج النسخة الكاملة full، ونموذج `large-v3` (تنزيل مرة وحدة، حوالي 3.1GB، رخصة MIT).

تأكد من المرشّح (لازم يطلع سطر فيه `whisper`):
```powershell
ffmpeg -hide_banner -filters | findstr whisper
```
ثم النموذج، بعد موافقة المستخدم على الحجم:
```powershell
New-Item -ItemType Directory -Force "$env:USERPROFILE\.cache\hyperframes\whisper\models"
```
```powershell
curl.exe -L -o "$env:USERPROFILE\.cache\hyperframes\whisper\models\ggml-large-v3.bin" https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-large-v3.bin
```
المؤثرات ومزامنة الفم وفحص الجودة تحتاج numpy:
```powershell
python -m pip install numpy pillow
```
**قبل أي تثبيت اذكر للمستخدم الأداة ومصدرها ورخصتها (`engines.md`) وانتظر موافقته.**

## ٥. مجلد العمل

```
فيديوهاتي/
├── CLAUDE.md          ← هوية العلامة (يكتبه إعداد الهوية)
├── assets/            ← الشعار، الخطوط، الشعار الصوتي
├── reference/         ← فيديوهات مرجعية وتحليلاتها
└── 06-12-2026/        ← مجلد لكل فيديو
    ├── brief.md
    ├── voice.mp3 + voice.words.json
    ├── <اسم>-hf/      ← مشروع HyperFrames
    └── final.mp4
```
افتح Claude Code دائمًا من مجلد `فيديوهاتي/` حتى يقرأ `CLAUDE.md` تلقائيًا.

## ٦. الإصدارات المجرّبة
جُرّبت على Windows 11. الأحدث غالبًا يعمل، لكن رقم HyperFrames يُثبَّت.

| الأداة | الإصدار |
|---|---|
| Node.js / npx | 26.13.1 / 11.20.0 |
| HyperFrames | **0.9.72** |
| GSAP | 3.15.0 |
| FFmpeg | 9.1 full build من gyan.dev |
| Python | 3.12.10 |
| numpy / Pillow | 2.5.5 / 13.0.0 |
| qrcode (اختياري، لكود واتساب) | 8.2 |

**الخطوط:** القالبان يستخدمان Noto Kufi Arabic وIBM Plex Sans Arabic (SIL OFL 1.1). ينزّلهما `scripts/fetch_fonts.py` مع ملفي الرخصة، وتُحمَّل من ملفات محلية داخل المشروع.
**الإنترنت:** التصدير يحمّل GSAP من jsDelivr. للعمل بلا إنترنت احفظ الملف نفسه في `assets/` وغيّر السطر في `index.html`.
