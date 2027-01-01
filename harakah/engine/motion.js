/* Harakah motion: Arabic text, numbers, charts, scene changes and living backgrounds on ONE paused GSAP timeline.
   Every helper only adds tweens at a given second, so a frame looks the same however the renderer seeks.
   Arabic rule: the smallest thing that moves is a whole WORD. Splitting letters breaks their joins.

   const m = Harakah.motion(tl, { width: 1080, height: 1920, colors: { ink, main, accent, paper } });
   m.scene("#s1", 0, 4.2, { in: "cut", out: "wipe" });  m.say("#s1 h1", 0.3, { how: "rise" });  m.count("#n", 1, 73, { suffix: "٪" }); */
(function (root) {
  "use strict";
  const $ = (s) => (typeof s === "string" ? [...document.querySelectorAll(s)] : s.length !== undefined ? [...s] : [s]);
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), lerp = (a, b, p) => a + (b - a) * p;
  const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

  /* text -> <span class="w"><span class="wi">word</span></span>. Inner tags (.lat, .hl) stay. Spaces stay outside, so the browser's bidi order is untouched. */
  function split(el) {
    if (el.dataset.split) return [...el.querySelectorAll(".wi")]; el.dataset.split = "1";
    const walk = (node) => { for (const n of [...node.childNodes]) { if (n.nodeType === 3) { const f = document.createDocumentFragment(); for (const part of n.textContent.split(/(\s+)/)) { if (!part) continue; if (/^\s+$/.test(part)) f.append(" "); else { const w = document.createElement("span"), i = document.createElement("span"); w.className = "w"; w.style.cssText = "display:inline-block;vertical-align:bottom"; i.className = "wi"; i.textContent = part; w.append(i); f.append(w); } } n.replaceWith(f); } else if (n.nodeType === 1 && n.tagName !== "BR" && n.tagName !== "svg") walk(n); } };
    walk(el); return [...el.querySelectorAll(".wi")];
  }

  /* safe area for text, per shape of frame. 9:16 = the area shared by TikTok, Reels and Shorts */
  function safe(w, h) {
    if (h / w > 1.5) return { l: 0.1111 * w, r: 0.8222 * w, rLow: 0.7222 * w, lowFrom: 0.4375 * h, t: 0.15 * h, b: 0.65 * h };
    const m = w > h ? 0.06 : 0.075; return { l: m * w, r: (1 - m) * w, rLow: (1 - m) * w, lowFrom: h, t: 0.08 * h, b: 0.9 * h };
  }

  /* how a line of words enters: [from, to, seconds, ease]. Different lines in one film should not all use the same one. */
  const ENTER = {
    rise:  () => [{ yPercent: 118 }, { yPercent: 0 }, 0.55, "power4.out", true],             // out of an invisible edge
    drop:  () => [{ yPercent: -118 }, { yPercent: 0 }, 0.55, "power4.out", true],
    slide: () => [{ xPercent: 60, opacity: 0 }, { xPercent: 0, opacity: 1 }, 0.5, "expo.out"], // from the right, the reading side
    focus: () => [{ opacity: 0, filter: "blur(14px)", scale: 1.08 }, { opacity: 1, filter: "blur(0px)", scale: 1 }, 0.45, "power2.out"],
    stamp: () => [{ opacity: 0, scale: 1.7 }, { opacity: 1, scale: 1 }, 0.28, "power4.in"],      // lands on the spoken moment
    swing: () => [{ opacity: 0, rotation: 7, yPercent: 60, transformOrigin: "100% 100%" }, { opacity: 1, rotation: 0, yPercent: 0 }, 0.6, "expo.out"],
  };
  const LEAVE = {
    rise: () => [{ yPercent: -118 }, 0.3, "power3.in", true], sink: () => [{ yPercent: 118 }, 0.3, "power3.in", true], slide: () => [{ xPercent: -60, opacity: 0 }, 0.28, "power3.in"],
    focus: () => [{ opacity: 0, filter: "blur(12px)" }, 0.22, "power2.in"], shrink: () => [{ opacity: 0, scale: 0.7 }, 0.24, "power3.in"],
  };
  const AR = "٠١٢٣٤٥٦٧٨٩";

  function motion(tl, o = {}) {
    const W = o.width || 1080, H = o.height || 1920, col = { ink: "#14213d", main: "#274690", accent: "#ff9f1c", paper: "#f7f5ef", ...(o.colors || {}) }, log = [], scenes = [];
    const note = (kind, t, x) => log.push({ kind, t: +t.toFixed(3), ...x });
    const host = document.querySelector(o.root || "#root"); let over;
    const layer = () => { if (!over) { over = document.createElement("div"); over.className = "h-over"; over.setAttribute("data-layout-ignore", ""); over.style.cssText = "position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:50"; host.append(over); } return over; };
    const panel = (css) => { const d = document.createElement("div"); d.style.cssText = "position:absolute;visibility:hidden;" + css; layer().append(d); return d; };
    const clipWords = (ws, on) => ws.forEach((w) => { if (on) { w.parentNode.style.overflow = "hidden"; w.parentNode.style.paddingBlock = "0.34em"; w.parentNode.style.marginBlock = "-0.34em"; for (const e of [w, w.parentNode]) for (const a of ["overflow", "occlusion"]) e.setAttribute("data-layout-allow-" + a, ""); } }); // room for dots, hamza and tanween
    const M = {
      log, scenes, safe: safe(W, H),
      /* words enter. at: one second, or a list with the second each word is SPOKEN */
      say(sel, at, p = {}) {
        for (const el of $(sel)) { const ws = split(el), [from, to, d, ease, mask] = (ENTER[p.how || "rise"] || bad("how", p.how, ENTER))(); clipWords(ws, mask);
          ws.forEach((w, i) => { const t = Array.isArray(at) ? at[Math.min(i, at.length - 1)] : at + i * (p.each ?? 0.07), dur = p.d || d, s = (p.how === "stamp" ? t - dur : t); gsap.set(w, { display: "inline-block" }); if (t <= 0) return; /* second 0 = already on screen, so the first frame is never empty */ tl.fromTo(w, from, { ...to, duration: dur, ease: p.ease || ease, immediateRender: true }, Math.max(0, s)); });
          note("text", Array.isArray(at) ? at[0] : at, { how: p.how || "rise", text: el.textContent.trim().slice(0, 60) }); } return M; },
      unsay(sel, at, p = {}) { for (const el of $(sel)) { const ws = split(el), [to, d, ease] = (LEAVE[p.how || "rise"] || bad("how", p.how, LEAVE))(); ws.forEach((w, i) => tl.to(w, { ...to, duration: p.d || d, ease, overwrite: false }, at + i * (p.each ?? 0.025))); for (const h of el.querySelectorAll(".hl")) tl.to(h, { backgroundSize: `0% ${p.h || "34%"}`, duration: 0.2, ease: "power2.in" }, at); note("out", at, { how: p.how || "rise" }); } return M; },
      /* marker behind words: <mark class="hl">word</mark>. Grows from the right, the reading side */
      mark(sel, t, p = {}) { for (const el of $(sel)) { el.style.background = `linear-gradient(${p.color || col.accent},${p.color || col.accent}) no-repeat right ${p.y || "78%"} / 0% ${p.h || "34%"}`; tl.to(el, { backgroundSize: `100% ${p.h || "34%"}`, duration: p.d || 0.45, ease: "power3.inOut" }, t); } return M; },
      /* a number that counts and STOPS on the real value. digits: "latin" or "arabic" */
      count(sel, t, to, p = {}) { for (const el of $(sel)) { const n = { v: p.from || 0 }, dec = p.decimals || 0; el.style.fontVariantNumeric = "tabular-nums"; el.style.unicodeBidi = "isolate"; el.dataset.final = String(to);
          const show = () => { let s = n.v.toFixed(dec).replace(/\B(?=(\d{3})+(?!\d))/g, p.group === false ? "" : ","); if (p.digits === "arabic") s = s.replace(/\d/g, (d) => AR[d]).replace(/,/g, "٬").replace(".", "٫"); el.textContent = (p.prefix || "") + s + (p.suffix || ""); };
          show(); tl.to(n, { v: to, duration: p.d || 1, ease: p.ease || "power3.out", onUpdate: show }, t); if (p.pop !== false) tl.fromTo(el, { scale: 0.86 }, { scale: 1, duration: (p.d || 1) * 0.9, ease: "power3.out" }, t); note("count", t, { to }); } return M; },
      pop(sel, t, p = {}) { tl.fromTo(sel, { opacity: 0, scale: p.from ?? 0.6, rotation: p.turn || 0 }, { opacity: 1, scale: 1, rotation: 0, duration: p.d || 0.5, ease: `back.out(${p.back ?? 1.5})`, stagger: p.each ?? 0.08 }, t); return M; },
      draw(sel, t, d = 0.6, each = 0.06) { for (const e of $(sel)) { e.setAttribute("pathLength", "1"); e.style.strokeDasharray = "1"; } tl.fromTo(sel, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: d, stagger: each, ease: "power2.inOut" }, t); return M; },
      /* bars: elements with data-v (0..100). They grow from the base, the winner last */
      bars(sel, t, p = {}) { const e = $(sel), ord = [...e].sort((a, b) => a.dataset.v - b.dataset.v); ord.forEach((b, i) => { const h = p.axis === "x"; b.style.transformOrigin = h ? "100% 50%" : "50% 100%"; b.style[h ? "width" : "height"] = b.dataset.v + "%"; tl.fromTo(b, h ? { scaleX: 0 } : { scaleY: 0 }, { ...(h ? { scaleX: 1 } : { scaleY: 1 }), duration: p.d || 0.7, ease: "expo.out" }, t + i * (p.each ?? 0.12)); }); return M; },
      /* steady slow move so nothing freezes while the voice explains. kind: in, out, right, left, up */
      drift(sel, a, b, kind = "in", k = 1) { const v = { in: [{ scale: 1 }, { scale: 1 + 0.05 * k }], out: [{ scale: 1 + 0.05 * k }, { scale: 1 }], right: [{ x: -18 * k }, { x: 18 * k }], left: [{ x: 18 * k }, { x: -18 * k }], up: [{ y: 20 * k }, { y: -20 * k }] }[kind] || bad("drift", kind, { in: 1, out: 1, right: 1, left: 1, up: 1 }); tl.fromTo(sel, v[0], { ...v[1], duration: b - a, ease: "sine.inOut", immediateRender: false }, a); return M; },

      /* a scene is visible only between a and b. out = how it changes INTO the next one. */
      scene(sel, a, b, p = {}) { const e = $(sel)[0]; if (!e) throw new Error("no scene " + sel); e.style.visibility = a <= 0 ? "visible" : "hidden"; if (a > 0) tl.set(e, { visibility: "visible" }, a); scenes.push({ sel, a, b, out: p.out || "cut" }); if (b < (o.duration || 1e9) - 0.01) { tl.set(e, { visibility: "hidden" }, b); if (p.out && p.out !== "cut") (GO[p.out] || bad("transition", p.out, GO))(e, $(p.next || nextOf(e))[0], b, p); } return M; },
    };
    const bad = (what, got, list) => { throw new Error(`unknown ${what}: ${got} (${Object.keys(list).join(", ")})`); };
    const nextOf = (e) => { let n = e.nextElementSibling; while (n && !n.classList.contains("scene")) n = n.nextElementSibling; if (!n) throw new Error("no next .scene after #" + e.id); return n; };
    const show = (e, a, b) => tl.set(e, { visibility: "visible" }, a).set(e, { visibility: "hidden" }, b);
    /* scene changes. b = the second the pictures swap. Each one has a reason: see references/motion-graphics.md */
    const GO = {
      wipe(a, n, b, p) { [p.color || col.accent, p.color2 || col.main].forEach((c, i) => { const d = panel(`top:-10%;height:120%;width:135%;left:-17%;background:${c};`); show(d, b - 0.36 + i * 0.07, b + 0.46); tl.fromTo(d, { xPercent: 112, skewX: -9 }, { xPercent: 0, duration: 0.34 - i * 0.02, ease: "power3.in" }, b - 0.36 + i * 0.04).to(d, { xPercent: -112, duration: 0.42, ease: "power3.out" }, b + 0.02 + (1 - i) * 0.05); }); },
      slats(a, n, b, p) { const k = p.n || 6; for (let i = 0; i < k; i++) { const d = panel(`top:0;height:100%;width:${100 / k + 0.3}%;left:${(i * 100) / k}%;background:${p.color || col.main};`), s = (k - 1 - i) * 0.035; show(d, b - 0.5 + s, b + 0.55); tl.fromTo(d, { scaleY: 0, transformOrigin: "50% 100%" }, { scaleY: 1, duration: 0.3, ease: "power3.in" }, b - 0.5 + s).set(d, { transformOrigin: "50% 0%" }, b).to(d, { scaleY: 0, duration: 0.34, ease: "power3.out" }, b + 0.01 + s); } },
      iris(a, n, b, p) { const [x, y] = p.at || [50, 50]; n.style.zIndex = 20; tl.set(n, { visibility: "visible" }, b - 0.55); tl.fromTo(n, { clipPath: `circle(0% at ${x}% ${y}%)` }, { clipPath: `circle(125% at ${x}% ${y}%)`, duration: 0.55, ease: "power2.inOut" }, b - 0.55); tl.set(n, { zIndex: 1 }, b); },
      push(a, n, b, p) { const v = p.axis === "y"; tl.set(n, { visibility: "visible" }, b - 0.5); tl.to(a, { [v ? "yPercent" : "xPercent"]: v ? -100 : 100, duration: 0.5, ease: "expo.inOut" }, b - 0.5); tl.fromTo(n, { [v ? "yPercent" : "xPercent"]: v ? 100 : -100 }, { [v ? "yPercent" : "xPercent"]: 0, duration: 0.5, ease: "expo.inOut" }, b - 0.5); },
      whip(a, n, b) { tl.to(a, { xPercent: 38, filter: "blur(26px)", duration: 0.2, ease: "power3.in" }, b - 0.2); tl.fromTo(n, { xPercent: -38, filter: "blur(26px)" }, { xPercent: 0, filter: "blur(0px)", duration: 0.34, ease: "power3.out" }, b); },
      zoom(a, n, b, p) { const [x, y] = p.at || [50, 45]; tl.to(a, { scale: 5, transformOrigin: `${x}% ${y}%`, filter: "blur(10px)", duration: 0.38, ease: "power3.in" }, b - 0.38); tl.fromTo(n, { scale: 0.82, filter: "blur(8px)" }, { scale: 1, filter: "blur(0px)", duration: 0.45, ease: "power3.out" }, b); },
      /* an element of this scene grows until it IS the next scene's ground. Give p.from = selector, color = next ground */
      grow(a, n, b, p) { const e = $(p.from)[0]; if (!e) throw new Error("grow needs from: selector"); const r = e.getBoundingClientRect(), R = host.getBoundingClientRect(), d = panel(`left:0;top:0;width:100%;height:100%;background:${p.color || col.main};`), L = ((r.left - R.left) / R.width) * 100, T = ((r.top - R.top) / R.height) * 100, Rr = 100 - L - (r.width / R.width) * 100, Bb = 100 - T - (r.height / R.height) * 100; show(d, b - 0.45, b + 0.05); tl.fromTo(d, { clipPath: `inset(${T}% ${Rr}% ${Bb}% ${L}% round 60px)` }, { clipPath: "inset(0% 0% 0% 0% round 0px)", duration: 0.45, ease: "power4.inOut" }, b - 0.45); },
    };
    M.transitions = Object.keys(GO); return M;
  }

  /* ---------- living grounds, painted on a canvas as a function of t ---------- */
  const GROUND = {
    dots(c, W, H, t, k) { const g = 60; c.fillStyle = k.soft; for (let y = -1; y < H / g + 1; y++) for (let x = -1; x < W / g + 1; x++) { const w = Math.sin(x * 0.55 + y * 0.35 - t * 1.5); c.beginPath(); c.arc(x * g + ((t * 9) % g), y * g, 4 + 5 * clamp(w), 0, 7); c.fill(); } },
    rays(c, W, H, t, k) { c.save(); c.translate(W * 0.5, H * (k.y ?? 0.44)); c.rotate(t * 0.045); c.fillStyle = k.soft; const R = Math.hypot(W, H); for (let i = 0; i < 14; i++) { const a = (i / 14) * 2 * Math.PI; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, R, a, a + Math.PI / 14); c.fill(); } c.restore(); },
    waves(c, W, H, t, k) { c.globalAlpha = 0.8; for (let i = 0; i < 4; i++) { c.fillStyle = i % 2 ? k.soft : k.soft2; c.beginPath(); const b = H * (0.62 + i * 0.1); c.moveTo(0, H); for (let x = 0; x <= W; x += 24) c.lineTo(x, b + Math.sin(x * 0.0052 + t * (0.5 + i * 0.13) + i * 1.9) * 46 + Math.sin(x * 0.011 - t * 0.4) * 14); c.lineTo(W, H); c.fill(); } },
    grid(c, W, H, t, k) { const g = 108, s = (t * 14) % g; c.strokeStyle = k.soft; c.lineWidth = 2.5; c.beginPath(); for (let x = -g + s; x < W + g; x += g) { c.moveTo(x, 0); c.lineTo(x, H); } for (let y = -g + s; y < H + g; y += g) { c.moveTo(0, y); c.lineTo(W, y); } c.stroke(); },
    shapes(c, W, H, t, k) { for (let i = 0; i < 16; i++) { const z = 0.4 + hash(i) * 0.9, x = hash(i + 20) * W, y = ((hash(i + 40) * H * 1.2 - t * 26 * z) % (H * 1.2) + H * 1.2) % (H * 1.2) - H * 0.1, r = 22 + 46 * z, q = k.clear; /* clear: [top, bottom] in px, kept free for text */ if (q && y > q[0] - r && y < q[1] + r) continue; c.save(); c.translate(x, y); c.rotate(t * 0.22 * (hash(i + 9) - 0.5) * 3 + i); c.fillStyle = i % 3 ? k.soft : k.soft2; c.beginPath(); if (i % 3 === 0) c.arc(0, 0, r * 0.7, 0, 7); else if (i % 3 === 1) c.roundRect(-r / 2, -r / 2, r, r, 12); else { c.moveTo(0, -r * 0.7); c.lineTo(r * 0.7, r * 0.5); c.lineTo(-r * 0.7, r * 0.5); c.closePath(); } c.fill(); c.restore(); } },
    /* eight-pointed star lattice: quiet, local, and not tied to any brand */
    stars(c, W, H, t, k) { const g = 216; c.strokeStyle = k.soft; c.lineWidth = 4; for (let y = -1; y < H / g + 1; y++) for (let x = -1; x < W / g + 1; x++) { c.save(); c.translate(x * g + (y % 2 ? g / 2 : 0), y * g - ((t * 10) % (g * 2)) + g); for (const r of [0, Math.PI / 4]) { c.rotate(r + Math.sin(t * 0.3) * 0.05); c.strokeRect(-g * 0.24, -g * 0.24, g * 0.48, g * 0.48); } c.restore(); } },
    plain() {},
  };
  function ground(c, kind, t, k) { const W = c.canvas.width, H = c.canvas.height; c.save(); c.fillStyle = k.base; c.fillRect(0, 0, W, H); (GROUND[kind] || (() => { throw new Error("unknown ground: " + kind + " (" + Object.keys(GROUND).join(", ") + ")"); }))(c, W, H, t, { soft2: k.soft, ...k }); c.restore(); }

  /* paint a canvas on every frame of the timeline. fonts: list for canvas text, such as ['800 40px "Head"'] */
  function paint(tl, canvas, duration, draw, fonts = []) {
    const c = canvas.getContext("2d"), clock = { t: 0 }, go = () => { c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.clearRect(0, 0, canvas.width, canvas.height); draw(c, clock.t); };
    tl.to(clock, { t: duration, duration, ease: "none", onUpdate: go }, 0); go();
    const h = (window.__hf = window.__hf || {}); h.buildReady = h.buildReady || {}; h.buildReady["paint" + Object.keys(h.buildReady).length] = Promise.all(fonts.map((f) => document.fonts.load(f, "سجل"))).then(go);
  }
  root.Harakah = Object.assign(root.Harakah || {}, { motion, split, safe, ground, paint, GROUNDS: Object.keys(GROUND), ENTERS: Object.keys(ENTER), LEAVES: Object.keys(LEAVE) });
})(window);
