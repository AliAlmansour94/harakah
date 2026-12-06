# أنماط حركة جاهزة (GSAP داخل HyperFrames)

كلها داخل تايملاين واحد متوقف ومسجّل:
```js
const tl = gsap.timeline({ paused: true });
// ... الحركات ...
window.__timelines["story"] = tl;
```
التوقيتات `t` بالثواني من `words.json` (لحظة نطق الكلمة).

## أدوات أساسية
```js
const E = "power2.inOut";   // انتقالات
const S = "power3.out";     // استقرار بدون ارتداد

// ظهور الكلمات واحدة واحدة (كل كلمة <span class="w">)
const words = (sel, t) =>
  tl.fromTo(sel, { opacity: 0, y: 34 }, { opacity: 1, y: 0, duration: 0.5, stagger: 0.08, ease: S }, t);

// رسم أيقونة خطية (المسارات فيها pathLength="1" و class="draw" و stroke-dasharray:1)
const draw = (sel, t, d = 0.5, st = 0.06) =>
  tl.fromTo(sel, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: d, stagger: st, ease: E }, t);

// دخول بطاقة
const cardIn = (sel, t, from = 60) =>
  tl.fromTo(sel, { opacity: 0, y: from }, { opacity: 1, y: 0, duration: 0.55, ease: S }, t);

// خروج مشهد للأعلى
const sceneOut = (sel, t) => tl.to(sel, { opacity: 0, y: -60, duration: 0.45, ease: E }, t);

// تبديل نص شريط المعلومات الثابت
const barText = (inSel, outSel, t) => {
  if (outSel) tl.to(outSel, { opacity: 0, y: -18, duration: 0.3, ease: E }, t);
  tl.fromTo(inSel, { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.35, ease: E }, t + 0.15);
};
```

CSS لازم:
```css
.w { display: inline-block; }                 /* الكلمة كاملة، لا تقسيم حروف */
.draw { stroke-dasharray: 1; }
.lat { font-family: "Inter", sans-serif; direction: ltr; unicode-bidi: isolate; }
```

## دفعة الكاميرا لكل مشهد
```js
tl.set("#wrap", { scale: 1, transformOrigin: "50% 50%" }, 0);
[[0, 2.55], [3.0, 8.45], [8.9, 15.9]].forEach(([a, b]) => {   // [بداية، نهاية] كل مشهد
  tl.to("#wrap", { scale: 1.025, duration: b - a, ease: "none" }, a);
  tl.to("#wrap", { scale: 1, duration: 0.45, ease: E }, b);
});
```

## خلفية حية (رمز الشعار ينجرف)
```js
// bg.html: <img id="mono" src="assets/logo-mark.png"> بشفافية 0.05
tl.fromTo("#mono", { x: -30, y: 20, rotation: -2 }, { x: 30, y: -20, rotation: 2, duration: DURATION, ease: "none" }, 0);
```

## عنصر مشترك بين مشهدين
```js
// البطاقة تبقى، والفقاعة فوقها تطلع، فتصعد البطاقة لمكانها
tl.to("#bubble", { opacity: 0, y: -40, duration: 0.45, ease: E }, 2.55);
tl.to("#card", { y: -190, duration: 0.6, ease: E }, 2.7);
```

## لحظات مميزة
```js
// قفل ينفتح ويوضح المحتوى المخفي
tl.to("#shackle", { y: -16, rotation: -24, svgOrigin: "90 66", duration: 0.5, ease: E }, t);
tl.to("#blurred", { filter: "blur(0px)", opacity: 0.35, duration: 0.6, ease: E }, t + 0.25);
tl.fromTo("#reveal-title", { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.5, ease: S }, t + 0.55);

// شريط نطاق يمتلئ بين حدين
tl.set("#zone", { scaleX: 0, transformOrigin: "0% 50%" }, 0);
tl.to("#zone", { scaleX: 1, duration: 1.3, ease: E }, t);

// قائمة تحقق: عنصر لكل كلمة
tl.fromTo(".item", { opacity: 0, x: 40 }, { opacity: 1, x: 0, duration: 0.45, stagger: 0.45, ease: S }, t);
// أو بتوقيت دقيق لكل عنصر من words.json:
[[".i1", 11.54], [".i2", 12.07], [".i3", 13.44]].forEach(([s, at]) =>
  tl.fromTo(s, { opacity: 0, x: 40 }, { opacity: 1, x: 0, duration: 0.45, ease: S }, at));

// ✗ تقلب ✓ لحظة النطق
tl.to(".i1 .x", { opacity: 0, scale: 0.6, duration: 0.25, ease: E }, at);
tl.fromTo(".i1 .check", { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: 0.35, ease: S }, at + 0.1);

// شارة موثوقية: الإطار ينرسم ثم الأيقونة ثم النص
draw("#badge-frame", t, 0.6, 0);
draw("#badge-circle", t + 0.05, 0.4, 0);
draw("#badge-check", t + 0.35, 0.3, 0);
tl.fromTo("#badge-text", { opacity: 0 }, { opacity: 1, duration: 0.4, ease: E }, t + 0.15);
```

## بطاقة الختام
```js
sceneOut("#s5", tEnd);
tl.to("#bar", { opacity: 0, y: 30, duration: 0.4, ease: E }, tEnd - 0.15);
tl.fromTo("#e-logo", { opacity: 0, scale: 0.92 }, { opacity: 1, scale: 1, duration: 0.5, ease: S }, tEnd + 0.15);
words("#e-slogan .w", tSlogan);                         // مع نطق جملة الختام
tl.fromTo("#e-contact", { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.45, ease: S }, tSlogan + 0.4);
draw("#e-qr-frame", tSlogan + 0.55, 0.55, 0);
tl.fromTo("#e-qr", { opacity: 0 }, { opacity: 1, duration: 0.45, ease: E }, tSlogan + 0.65);
// بعدها كل شي ساكن لين نهاية الفيديو: التواصل والـ QR ظاهرين ٢ ث على الأقل قبل النهاية
// (أقل من كذا يعطي تحذير line_unread في الفحص، وما يلحق المشاهد يقرأ الرقم)
```

## رمز QR
ولّده كـ SVG حقيقي (مثلًا بمكتبة `qrcode` في Python أو Node) داخل بطاقة بيضاء بهامش هادئ ٤ وحدات. **تحقق إنه يُقرأ** (اقرأه من لقطة snapshot بمكتبة قارئ QR) قبل التصدير.

## بنية المشروع
```
<name>-hf/
├── index.html            ← الجذر: bg + story + audio
├── compositions/
│   ├── bg.html           ← الخلفية الحية
│   └── story.html        ← كل المشاهد في تايملاين واحد متصل
├── assets/ (logo, fonts, voice)
└── package.json          ← نسخة hyperframes مثبتة
```
`index.html` فيه:
```html
<audio id="voice" class="clip" src="assets/voice.wav" data-start="0" data-volume="1"></audio>
```
**الـ `id` إلزامي**: بدونه HyperFrames يصدّر الفيديو **بدون صوت** (`npm run check` يعطي خطأ `media_missing_id`). ومدة الجذر (`data-duration`) = مدة الفيديو الكاملة.

قواعد HyperFrames اللي تمسك هالبنية (تفاصيلها في سكيل `/hyperframes`):
- كل مشهد في `compositions/` داخل `<template>`، وجذره `#root` بـ `position:absolute; inset:0`.
- **الـ id نفسه** في ثلاث أماكن: عنصر الاستضافة في `index.html`، و`data-composition-id` في المشهد، ومفتاح `window.__timelines[...]`. لو اختلفت، التصدير يعلّق ٤٥ ثانية لكل مشهد ويطلع ثابت.
- انسخ الصوت والشعار والخطوط **داخل** `<name>-hf/assets/` (المسارات `assets/...` نسبية للمشروع، وملفات مجلد الفيديو أو المجلد الرئيسي ما تنقرأ).
- أي خط غير مضمّن في HyperFrames (مثل Tajawal) يحتاج `@font-face` يشير لملف `assets/fonts/...woff2`، وإلا يفشل الفحص.
