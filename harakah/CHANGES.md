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
