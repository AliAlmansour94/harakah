/* Text layer (GSAP) and the driver that paints the canvas.
   Every word gets the second it is SPOKEN. Take the times from scripts/transcribe.py, then shift them by the voice cuts. */
const $$ = (s) => [...document.querySelectorAll(s)];
const tl = gsap.timeline({ paused: true, defaults: { ease: "power3.out" } });
const words = (id, times) => $$(id + " .w").forEach((w, i) => { if (!times[i]) return; tl.fromTo(w, { opacity: 0, y: 30, filter: "blur(10px)" }, { opacity: 1, y: 0, filter: "blur(0px)", duration: 0.3 }, times[i]); }); // time 0 = already on screen
const out = (sel, t) => tl.fromTo(sel, { opacity: 1, filter: "blur(0px)" }, { opacity: 0, filter: "blur(9px)", duration: 0.18, ease: "power2.in", immediateRender: false }, t);
const title = (n, times, end) => { words(`#h${n}`, times); out(`#h${n}`, end); };
const pill = (n, t, end) => { if (t > 0) tl.fromTo(`#p${n} span`, { opacity: 0, scale: 0.8 }, { opacity: 1, scale: 1, duration: 0.4, ease: "back.out(1.5)" }, t); out(`#p${n}`, end); };
const info = (n, t, end) => { if (t > 0) tl.fromTo(`#i${n}`, { opacity: 0, y: 22 }, { opacity: 1, y: 0, duration: 0.3 }, t); if (end) tl.to(`#i${n}`, { opacity: 0, y: -22, duration: 0.18, ease: "power2.in" }, end); };
const T = window.TIMING.duration, Q = window.TIMING.cues;

// The first frame is a full picture, never empty: first pill, first headline line and first bar text start at 0.
pill(1, 0, Q.person - 0.1); title(1, [0, 0, 0.9, 1.2], Q.person - 0.1); info(1, 0, Q.person - 0.1);
pill(2, Q.person + 0.2, Q.page - 0.1); title(2, [3.0, 3.25, 3.6, 3.9], Q.page - 0.1); info(2, Q.person + 0.25, Q.page - 0.1);
pill(3, Q.page + 0.2, Q.end - 0.1); title(3, [6.55, 7.0, 7.3], Q.end - 0.1); info(3, Q.page + 0.25, Q.end - 0.1);

words("#brand", [Q.end + 0.75, Q.end + 0.95]);
words("#slogan", [Q.end + 1.3, Q.end + 1.5, Q.end + 1.7]);
tl.fromTo("#handle", { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 0.5, ease: "back.out(1.4)" }, Q.end + 2.0);
info(4, Q.end + 1.0, 0);

const clock = { t: 0 };
tl.to(clock, { t: T, duration: T, ease: "none", onUpdate: () => draw(clock.t) }, 0);
draw(0);
window.__hf = window.__hf || {}; window.__hf.buildReady = window.__hf.buildReady || {};
window.__hf.buildReady.fonts = Promise.all(['500 40px "Body"', '600 40px "Body"', '700 40px "Body"', '800 40px "Head"'].map((f) => document.fonts.load(f, "سجل"))).then(() => draw(clock.t)); // canvas text needs the fonts before the first frame
window.__timelines = window.__timelines || {};
window.__timelines["main"] = tl;
