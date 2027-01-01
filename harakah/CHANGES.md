# v2.0.2 (2027-01-01)

من ملاحظات أول تركيب على جهاز جديد. لا أداة ولا اعتماد جديد.

- doctor.py: ينبّه إذا نقص أمر claude أو Git، ويفصل بين الإضافة ومحرك القوالب، ويقول إذا كانت إحصائيات HyperFrames مفعّلة. وnumpy صار «لفحص التسليم» بدل «اختياري».
- setup.md: فحص سريع قبل Python، وتركيب أمر claude، وإعادة فتح تطبيق سطح المكتب، وأي رقم HyperFrames هو المعتمد، وإيقاف الإحصائيات.
- كل أوامر HyperFrames صارت برقم نسخة ثابت، وreview.py يشغّله بلا إحصائيات.
- بصمة تحقق لملف GSAP في القالبين، وللخطوط في fetch_fonts.py مع نسخة مصدر ثابتة.

# v2.0.1 (2027-01-01)

- doctor.py: كان يقول إن HyperFrames غير موجود مع أنه مركّب، لأن إضافتهم غيّرت ترتيب مجلداتها في الإصدار الجديد (0.10). صار يتعرف على الترتيبين القديم والجديد. اللي عنده v2.0 يعيد تركيب الملف فقط، ولا يعيد تركيب HyperFrames.

# v2.0 (2027-01-01)

الموشن صار قصة متصلة: غرض واحد يتحول من مشهد لمشهد. كل الموجود باقٍ كما هو، وهذه إضافات فوقه، بلا أداة أو اعتماد خارجي جديد.

- engine/ (جديد): محرك مكتوب لهذا السكيل. `shapes.js` يحوّل أي شكل إلى أي شكل (دائرة، مستطيل، حلقة) ومعه زنبرك وموجة ودائرة تكبر، و`motion.js` للنص العربي والأرقام و٧ انتقالات و٧ خلفيات.
- templates/studio (جديد) و`scripts/new_video.py`: يبدأ فيديو بأي مقاس (9:16، 4:5، 1:1، 16:9) ولا يكتب فوق ملفات موجودة.
- scripts/sound_mix.py (جديد): تركيب الصوت مع مؤثرات مولّدة على الجهاز.
- scripts/review.py (جديد): تقرير جودة يجمع القياس مع صور تُفتح بالعين، ولا يعطي نفسه درجة.
- references: motion-graphics.md وquality.md وengines.md (جديدة).
- SKILL.md: جدول يختار المسار من كلام المستخدم، وفصل واضح بين القاعدة العامة وهوية العلامة وقرار الفيديو الواحد.
- templates/brand-claude.md: قسم 9 للتصحيحات بتاريخها.

# v1.4 (2027-01-01)

دمج طريقة إنتاج مجرّبة في ٤ مقاطع، كإضافة لا استبدال.

- templates/clip-canvas وreferences/continuous-story.md (جديدان): أسلوب ثانٍ اسمه «القصة المتصلة»، الأشكال فيه تتحول بدل أن تختفي. الارتداد الخفيف فيه للأشكال فقط.
- scripts: transcribe.py (وقت الكلمات بمرشّح Whisper داخل FFmpeg)، review_sheet.py، cover.py، fetch_fonts.py (جديدة).
- references: build-and-render.md وtroubleshooting.md وdelivery-checklist.md وsound.md (جديدة).
- المناطق الآمنة: كان design-system.md وbrand-claude.md متناقضين. الصارم (y 288–1248) هو الافتراضي، و10/12/18% خيار يُكتب في هوية العلامة.
- قاعدة الصوت صارت أدق: القص داخل السكتات فقط، ونقل جملة كاملة أو إطالة السكتة مسموح. لا تسريع ولا قص داخل كلمة.
- ظهور الكلمات: ثانية النطق هي الأصل، والفاصل الثابت بديل عند غياب التوقيت.
- الغلاف: ٣ خيارات لأول فيديو ثم يثبت المختار. وخطوط TTF مقبولة.
- qa_video.py: حد تنبيه الارتفاع صار −12.5 LUFS.
- doctor.py: يفحص numpy ومرشّح Whisper ونموذجه وEdge/Chrome كتنبيه لا كخطأ.
- elevenlabs.md وscript-writing.md وsetup.md: كلمات جُرّب حلها، وبنيات سكربت نجحت، والإصدارات المجرّبة.

# v1.3 (2026-12-07)

- scripts/voice_tail.py: كان يفرض ترميز WAV (pcm_s16le) مهما كان امتداد `--out`، فـ `--out voiceover.mp3` يفشل بخطأ FFmpeg غامض. صار WAV للـ ‎.wav فقط، وباقي الامتدادات (mp3، m4a…) يختار FFmpeg ترميزها. جُرّب على الثلاثة.
- references/design-system.md: عرض البطاقات كان «~780px»، وهذا يخرج عن المنطقة الآمنة نفسها (x من 120 إلى 888 = 768px، و660px تحت y=840). صار «≤ 768px (و≤ 660px تحت y=840)» متسقًا مع جدول المناطق الآمنة وscene-types.md.
- README.md (خارج الحزمة): الزر ٢ كان «Add to Claude» ويفتح صفحة سكيلات claude.ai، والسكيل لـ Claude Code. صار «Install in Claude Code» ويودّي لقسم التركيب. وأُضيف CHANGES.md لشجرة المحتويات.

# v1.2 (2026-12-06)

- scripts/doctor.py (جديد): فحص جاهزية الجهاز (Node 22.19+، npm/npx، FFmpeg/ffprobe، Python 3.9+، Pillow اختياري، HyperFrames عبر `npx --no-install` أو الإضافة على القرص، ووجود ELEVENLABS_API_KEY بدون طباعته). ✅/⚠️/❌ مع الإصدار وطريقة الإصلاح لـ Windows وماك، ورمز خروج 1 إذا ناقص أساسي. بدون إنترنت وبدون مكتبات.
- scripts/qa_video.py: فحوص جديدة بـ FFmpeg: فريمات سوداء > 0.3 ث (❌)، تجمّد > 2.5 ث خارج آخر 3 ث (⚠️)، سكوت > 1.2 ث قبل آخر 2 ث (⚠️)، الذروة الحقيقية > −1 dBTP (⚠️ بدل ❌)، وQR في الختام إذا zbarimg أو pyzbar متوفرة (وإلا تنبيه بفحص يدوي). التقرير صار قسمين: "فُحص آليًا" و"يحتاج عينك".
- references/scene-types.md (جديد): ٦ أنماط مشاهد (رقم، مقارنة، خطوات، مشكلة وحل، إنفوجرافيك، عرض خدمة) بالتكوين داخل المناطق الآمنة والحركة وخطأ شائع وكود GSAP، وقاعدة التنويع.
- SKILL.md: الخطوة صفر تستخدم `python scripts/doctor.py`؛ البريف يختار نمط كل مشهد من scene-types.md ويمنع تكرار تسلسل الأنماط وانتقال الافتتاح من آخر فيديو؛ doctor.py وscene-types.md في قوائم الملفات.
- templates/brief.md: عمود "النمط" في جدول المشاهد، وسطر "Opening transition".
- README.md: doctor.py وscene-types.md في شجرة المحتويات، ووصف أوسع لـ qa_video.py.

# v1.1 (2026-12-06)

- الصوت صار خيارين واضحين يختار منهم المستخدم ويُحفظ في `CLAUDE.md` (مصدر الصوت): (أ) ارفع الصوت بنفسك بدون تثبيت، أو (ب) ثبّت الأدوات (مفتاح ElevenLabs + `eleven_tts.py`). إذا فشل (ب) يرجع لـ (أ) لنفس الفيديو. عُدّل: SKILL.md، brand-setup.md، setup.md، brand-claude.md، README.

# CHANGES — مراجعة ما قبل النشر (2026-12-06)

- scripts/*.py: إجبار مخرجات الطباعة على UTF-8؛ كانت `qa_video.py` تنهار على Windows (cp1256) عند تشغيلها من Claude Code بسبب ✅/❌، وبقية السكربتات تنهار على أي لغة نظام غير عربية.
- scripts/voice_tail.py: حذف استيرادات غير مستخدمة (tempfile, os) ضمن نفس التعديل.
- scripts/eleven_tts.py: حذف أوسمة الأداء من words.json وsrt حتى لو كانت من كلمتين (`[speaking softly]`) أو ملتصقة بكلمة.
- scripts/eleven_tts.py: علامة ترقيم منفصلة بمسافة ("!") تُدمج مع الكلمة السابقة بدل ما تصير "كلمة".
- scripts/eleven_tts.py: إصلاح تقريب توقيت srt (كان ممكن يطلع ",1000").
- scripts/eleven_tts.py: `--list-voices` يستخدم `GET /v2/voices?page_size=100` (الموثّق حاليًا) بدل `/v1/voices`.
- scripts/brand_colors.py: تجاهل ألوان الحواف (<3٪) عند اختيار الأدوار؛ كان يقترح رمادي الحواف (#878787) كلون تمييز لشعار أبيض وأسود.
- scripts/brand_colors.py: شعار بلا لون مميز يعطي ملاحظة صريحة بأن التمييز مؤقت ويختاره المستخدم.
- scripts/brand_colors.py: "الفاتح" يصير عاجي بدل الأبيض النقي (مطابق لقاعدة الهوية).
- scripts/brand_colors.py: `accent_print` استُبدل بـ `accent_on_light` المغمّق تلقائيًا لتباين ≥3 على الأبيض، مع فحص تباينه، واقتراح ألوان تمييز بديلة.
- scripts/voice_tail.py: المدة المقترحة = الختام + 1.5 ث (بدل 1 ث).
- references/motion-patterns.md: وسم الصوت في index.html صار فيه `id` إلزامي؛ بدونه HyperFrames يصدّر الفيديو بلا صوت (`media_missing_id`).
- references/motion-patterns.md: قواعد HyperFrames اللازمة للبنية: `<template>`، تطابق الـ id في الاستضافة/المشهد/التايملاين، نسخ الأصول داخل `<name>-hf/assets/`، و`@font-face` للخطوط غير المضمّنة.
- references/design-system.md + SKILL.md: المناطق الآمنة والشبكة صارت مطابقة لفحص HyperFrames (y 288–1248، x 120–888 و780 تحت 840)؛ الشبكة السابقة (شارة 226، شريط 1530) تطلع خارج المنطقة الآمنة في كل فيديو.
- design-system.md، elevenlabs.md، fix-prompts.md، templates: بطاقة الختام ~1.5 ث بعد آخر كلمة والتواصل/QR ظاهر ≥2 ث (أقل من كذا يحذّر منه الفحص `line_unread`).
- SKILL.md الخطوة ٨: `npm run render -- --output ../final.mp4` (بدونها الملف يطلع في `renders/<اسم>_<تاريخ>.mp4` ولا يوجد final.mp4)، ومسار qa_video من مجلد السكيل مع `--expect-duration`.
- references/brand-setup.md: الشعار الغامق يختفي على الثيم الداكن (الغامق مأخوذ من الشعار نفسه): استخدم logo-light أو ضعه على دائرة عاجية وتحقق من اللقطة.
- references/brand-setup.md: طريقة تنزيل woff2 من Google Fonts ونسخها داخل المشروع.
- references/brand-setup.md: التعامل مع ملاحظة "الشعار بدون لون مميز".
- references/elevenlabs.md: دعم أوسمة الأداء في `eleven_v4` غير مؤكد من التوثيق الرسمي (مذكور لـ eleven_v4_turbo وeleven_v3_conversational)؛ أُضيفت توصية تجربة.
