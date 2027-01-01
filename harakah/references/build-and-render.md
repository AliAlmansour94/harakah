# البناء والمعاينة والتصدير والغلاف

## ملفات المشروع
| الملف | دوره |
|---|---|
| `timing.js` | كل الأوقات: المدة، قصات الصوت، محطات المشاهد، المؤثرات |
| `index.html` | النصوص والألوان والخطوط، وطبقة canvas، ومسارا الصوت |
| `scenes.js` | العالم المرسوم `draw(t)` |
| `timeline.js` | حركة النص (GSAP) وربط الرسم بالزمن |
| `tools/audio.py` | الصوت والمؤثرات و`mouth.js` |
| `cover.html` | الغلاف |

إذا غيّرت المدة، غيّرها في `timing.js` وفي الثلاثة `data-duration` داخل `index.html`.

## البدء
انسخ `templates/clip-canvas` إلى مجلد المقطع، ونزّل الخطوط، ثم من داخل المشروع:
```powershell
python -I tools/audio.py a=../voice-01.mp3 slogan=../../assets/slogan-voice.wav
```
بلا ملفات صوت يعمل القالب صامتًا مع المؤثرات فقط، وهذا يكفي لتجربة الحركة.

## المعاينة
```powershell
npx --yes hyperframes@0.9.72 check
```
```powershell
npx --yes hyperframes@0.9.72 snapshot --at 0.6,2,3.6,5.6 -o snap --no-end
```
```powershell
npx --yes hyperframes@0.9.72 render -q draft -f 30 -w auto -o ../draft-01.mp4
```
```powershell
python scripts/review_sheet.py draft-01.mp4 0.6,2,5.6,8.4 sheet.png
```
- صوّر أيضًا **منتصف كل تحول**، فأغلب العيوب هناك لا في الفريمات الثابتة.
- `check` يفحص نصوص HTML، والأرجح أنه لا يرى ما داخل canvas، فراجعه بعينك من اللقطات.
- تنبيه `outside_safe_zone` مقبول فقط إذا كانت العلامة على 10/12/18 وتأكدت من ورقة المراجعة.

## التصدير
```powershell
npx --yes hyperframes@0.9.72 render -q looks -f 30 -w auto -o ../brand-01-topic.mp4
```
`draft` للمسودة، و`looks` للنشر، و`delivery` أعلى جودة. مقطع 47.6ث أخذ 1:51 دقيقة.

المواصفة: 1080×1920، 30fps، H.264 High، yuv420p، bt709، AAC 48kHz.

شغّل التصدير في الخلفية واكتب مخرجاته في ملف. لا تمررها عبر مرشّح (pipe)، فقد قطع التصدير مرة.

## المقارنة بين نسختين
```powershell
python scripts/review_sheet.py new-v2.mp4 1.2,4.5,8 compare.png --old old.mp4
```
الصف العلوي القديم والسفلي الجديد.

## الغلاف
```powershell
python scripts/cover.py brand-01-hf/cover.html cover-01.png
```
يخرج الغلاف 1080×1920 وقصته 3:4 كما تظهر في شبكة الحساب. القالب: عنوان صغير y=300، عنوان كبير y=410 (122px ثم 96px)، رسمة واحدة من عالم المقطع، والشعار y=1470 بعرض 600. كل المهم بين y=240 و1680. لا جوال ولا QR ولا هاشتاق. العنوان من 3 إلى 5 كلمات تُقرأ بحجم مصغّر.
