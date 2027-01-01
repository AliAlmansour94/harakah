# هوية [اسم العلامة] — دليل ثابت لكل الفيديوهات

Read this file before any new video or design for this brand. Apply it unless I say otherwise in the task.

## 1. Names (use exactly)
- In videos (voice + screen): **[الاسم كما يظهر في الفيديو]**
- Pronounced as: [كيف ينطق إن اختلف]
- Official name (documents only): [الاسم الرسمي]
- Voice: speak as **[نحن / أنا]**, dialect **[نجدية/…]**, tone **[هادئة وموثوقة/…]**.

## 2. Colors (only these)
| Role | Hex | Use |
|---|---|---|
| Main dark | `#______` | Dark-theme background, key cards |
| Light | `#______` | Text on dark (never pure white), light-theme background |
| Accent | `#______` | One highlighted word/element per statement, icons, lines, badges |
| Card | `#______` | Cards on light theme |
| Warning (optional) | `#______` | Max one moment per video |

Rules: no gradients, no neon, no extra colors. Optional motif: logo mark as faint line art (5–8% opacity), drifting.

## 3. Typography
- Arabic: **[Tajawal]** — ExtraBold/Bold headlines, Medium body. Local woff2 or TTF in `assets/fonts/`.
- Latin & numbers: **[Inter]**.
- True RTL, connected letters, reveal whole words/lines.

## 4. Fixed texts
- Closing line / slogan: **[الجملة]** (saved take: `assets/slogan-voice.wav` — never regenerate)
- Trust badge (only if true): **[مثال: مرخص من … رقم …]**
- Allowed claims (exact): [القائمة]
- Never: [شعارات جهات، أرقام غير مؤكدة، تقييمات، …]

## 5. Contact
- Phone/WhatsApp: **[05X XXX XXXX]** → QR `https://wa.me/9665XXXXXXXX`
- Handle: [@…] · Website: [ … ] · City: [ … ]

## 6. Video standard
- Platform: [TikTok]. 1080×1920, 30 fps, H.264 yuv420p, AAC 48 kHz. Build with HyperFrames.
- Length: [15–30] s, driven by the voiceover. Cut only inside silences, move whole phrases or lengthen a pause. Never speed up, never cut inside a word.
- Safe areas: **[strict (default): text inside y 288–1248, x 120–888, and x ≤ 780 below y=840 | wide: no text in top 10%, right 12%, bottom 18%]**. Center compositions vertically.
- Structure: hook → one idea → solution/brand → end card (logo, closing line, contact, WhatsApp QR).
- End card stays still ~1.5 s after the voice ends; contact + QR visible at least 2 s.
- Theme: [dark / light / per video].
- Style: **[cards (default) | connected story | studio]**. Characters allowed: **[no | drawn by Harakah | our own layered SVG: path]**.
- Cover: 3 options for the first video, then the chosen one is the fixed template: [path].
- Motion: no hard cuts, shared elements, words appear on their spoken moment, slow push-in, living background. No spinning, shaking, particles, clutter.
- Before render: show preview frames + exact duration + list of all on-screen text, and wait for approval.

## 7. Voiceover (ElevenLabs)
- Model: Eleven v4 · Language: Arabic · Stability ~[60]% · Similarity ~[75]%.
- Voice source: **[upload | tools]** (upload = user generates/records the file and drops it in the video folder; tools = `eleven_tts.py` with `ELEVENLABS_API_KEY`).
- Voice: **[اسم الصوت]** (Voice ID: `[ID]`).
- Short sentences, light tashkeel only on risky words.
- Scripts never include the closing line if a saved take exists; append it with `voice_tail.py` (~0.35 s pause).

### Pronunciation list (grows over time)
| Word | Problem | Fix |
|---|---|---|
| | | |

## 8. Folders
- One folder per video: `DD-MM-YYYY` (+ optional topic). Inside: brief.md, voice files, `<name>-hf/` project, final MP4.
- Back up before big changes: `_backup_before_<reason>/`.

## 9. Learned (dated, newest first)
Corrections for THIS brand only. One line each: date, what was wrong, the rule. A correction about one video goes to its `brief.md`, not here.
- 
