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
- **whisper.cpp** (محلي ومجاني، يدعم العربي): نموذج `large-v3` أدق للعربي. Claude Code يقدر يثبته ويشغّله لك.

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
