/* The sample story: a ball falls, becomes a clock, the clock opens into a ring of three parts, the ring unrolls into bars,
   and the winning bar becomes the last ground. One object from the first frame to the last, so nothing just fades.
   Copy the idea, not the objects: choose a hero that belongs to YOUR topic (references/motion-graphics.md). */
const F = window.FILM, W = F.width, H = F.height, css = getComputedStyle(document.documentElement), v = (n) => css.getPropertyValue("--" + n).trim();
const colors = { ink: v("ink"), main: v("main"), accent: v("accent"), paper: v("paper") }, soft = v("soft");
const tl = gsap.timeline({ paused: true }), m = Harakah.motion(tl, { width: W, height: H, duration: F.duration, colors });
const { clamp, lerp, smooth, spring, mix, circle, box, ring, morph, fill, line, flood, tide } = Harakah, [s1, s2, s3, s4] = F.scenes, $ = (q) => document.querySelector(q);

/* where things sit in each shape of frame. text: left, top, width. hero: centre x, y, radius. bars: left, right, normal top, winner top */
const P = H / W > 1.5 ? { text: [140, 330, 725], size: 1, hero: [502, 920, 248], bars: [130, 775, 940, 720], end: [502, 1020] }
  : W > H ? { text: [1020, 330, 760], size: 1, hero: [520, 560, 320], bars: [130, 910, 560, 300], end: [520, 540] }
  : H > W ? { text: [120, 110, 840], size: 0.95, hero: [540, 820, 290], bars: [130, 950, 760, 520], end: [540, 880] }
  : { text: [120, 70, 840], size: 0.8, hero: [540, 690, 235], bars: [130, 950, 640, 420], end: [540, 760] };
const [hx, hy, R] = P.hero, [bl, br, bTop, bWin] = P.bars, gap = 26, bw = (br - bl - gap * 2) / 3;
document.querySelectorAll(".box").forEach((b) => Object.assign(b.style, { left: P.text[0] + "px", top: P.text[1] + "px", width: P.text[2] + "px" }));
document.documentElement.style.setProperty("--k", P.size);

/* text: each word at the second it is spoken. Here the seconds are made up, because the sample has no voice */
m.scene("#s1", 0, s1.end, { out: "cut" }).scene("#s2", s2.start, s2.end, { out: "cut" }).scene("#s3", s3.start, s3.end, { out: "cut" }).scene("#s4", s4.start, s4.end);
m.say("#s1 h1", [0, 0.3, 0.6], { how: "rise" }).mark("#s1 mark", 1.05).unsay("#s1 h1", s1.end - 0.42, { how: "shrink" });
m.say("#s2 h1", [s2.start + 0.15, s2.start + 0.35, s2.start + 0.6], { how: "slide" }).pop("#mid", s2.start + 0.28, { from: 0.5 }).count("#n", s2.start + 0.28, 24, { d: 0.8 }).unsay("#s2 h1", s2.end - 0.4, { how: "slide" });
tl.to("#mid", { opacity: 0, scale: 0.5, duration: 0.22, ease: "power2.in" }, s2.end - 0.52);
m.say("#s3 h1", [s3.start + 0.3, s3.start + 0.55, s3.start + 1.25], { how: "drop" }).unsay("#s3 h1", s3.end - 0.35, { how: "sink" });
m.say("#s4 h1", [s4.start + 0.35, s4.start + 0.6, s4.start + 0.9, s4.start + 1.1], { how: "swing" }).say("#s4 .sub", s4.start + 1.5, { how: "focus" });

/* the three labels belong to the parts of the ring, then ride on top of the bars. Order: right to left */
const part = [0, 1, 2], low = P.size < 1 ? 40 : 90, slot = (i) => br - bw - i * (bw + gap), inAt = (i) => 4.35 + i * 0.4;
Object.assign($("#mid").style, { left: hx - 200 + "px", top: hy - 130 + "px" });
part.forEach((i) => { const g = ((i + 0.5) / 3) * 2 * Math.PI - Math.PI / 2, r = R * 1.0, a = { x: hx + Math.cos(g) * r - 100, y: hy + Math.sin(g) * r - 62 }, b = { x: slot(i) + bw / 2 - 100, y: bTop + 30 };
  m.pop("#l" + i, inAt(i) + 0.1, { from: 0.4 }); tl.fromTo("#l" + i, a, { ...b, duration: 0.7, ease: "power3.inOut", immediateRender: true }, s2.end - 0.3);
  if (i === 2) tl.to("#l2", { y: bWin + 34, scale: 1.18, duration: 0.55, ease: "power3.out" }, 8.1); else tl.to("#l" + i, { y: bTop + 30 + low, duration: 0.5, ease: "power3.out" }, 8.1);
  tl.to("#l" + i, { opacity: 0, scale: 0.7, duration: 0.2, ease: "power2.in" }, s4.start - 0.42); });

const tone = [mix(colors.main, "#ffffff", 0.34), mix(colors.main, "#ffffff", 0.14), colors.accent], night = mix(colors.main, "#0b1026", 0.45);
Harakah.paint(tl, document.getElementById("stage"), F.duration, (c, t) => {
  /* 1. grounds: each one is brought in by the hero or by a wave */
  const a = smooth((t - (s1.end - 0.35)) / 0.6), b = smooth((t - (s2.end - 0.4)) / 0.75);
  if (a < 1) Harakah.ground(c, "rays", t, { base: colors.paper, soft, y: hy / H });
  if (a > 0 && b < 1) { flood(c, hx, hy, a, night); if (a >= 1) Harakah.ground(c, "dots", t, { base: night, soft: mix(night, "#ffffff", 0.07) }); }
  if (b > 0) { tide(c, t, clamp(b * 1.35 - 0.05), mix(colors.main, "#ffffff", 0.72)); tide(c, t + 0.3, clamp(b * 1.35 - 0.35), colors.paper); if (b >= 1) Harakah.ground(c, "grid", t, { base: colors.paper, soft }); }

  /* 2. the hero */
  if (t < s1.end + 0.3) { /* ball -> clock */
    const drop = clamp(t / 0.42), y = lerp(hy - R * 0.95, hy, drop * drop), hit = t > 0.42 ? Math.exp(-(t - 0.42) * 9) * Math.cos((t - 0.42) * 26) : 0, grow = spring(t - 0.72, 2.1, 0.62), r = lerp(R * 0.24, R, grow) * (1 - smooth((t - s1.end + 0.05) / 0.3)), z = r / R, q = 1 - a;
    fill(c, circle(hx, y + hit * 18, r * (1 + 0.2 * hit), r * (1 - 0.22 * hit)), mix(colors.main, "#ffffff", 0), q);
    fill(c, circle(hx, y, Math.max(0, r - 30 * z) * clamp(grow * 1.2)), "#ffffff");
    for (let i = 0; i < 12; i++) { const g = (i / 12) * 2 * Math.PI, k = spring(t - 0.95 - i * 0.035, 3, 0.6) * (t < s1.end - 0.05 ? 1 : z), o = r - 62 * z; if (k > 0) line(c, [[hx + Math.cos(g) * o, y + Math.sin(g) * o], [hx + Math.cos(g) * (o - (i % 3 ? 20 : 44) * k), y + Math.sin(g) * (o - (i % 3 ? 20 : 44) * k)]], 1, colors.main, (i % 3 ? 8 : 14) * Math.min(1, z)); }
    const k = spring(t - 1.0, 2.6, 0.6) * (t < s1.end - 0.05 ? 1 : z), turn = 0.9 * (t - 1) + 7 * Math.pow(clamp((t - 2.1) / 1.1), 3); /* the hands speed up into the next scene */
    if (k > 0) { const h = (g, l, col, w) => line(c, [[hx, y], [hx + Math.sin(g) * l * k, y - Math.cos(g) * l * k]], 1, col, w * Math.min(1, z)); h(1 + turn / 6, R * 0.44, colors.ink, 22); h(turn, R * 0.66, colors.accent, 16); fill(c, circle(hx, y, 22 * Math.min(1, z)), colors.ink); }
  }
  if (t >= s1.end - 0.05 && t < s4.start + 0.5) part.forEach((i) => { /* ring -> bars */
    const open = spring(t - s2.start - 0.05 - i * 0.05, 1.9, 0.72), on = spring(t - inAt(i), 2.6, 0.5), roll = spring(t - (s2.end - 0.28) - i * 0.07, 1.7, 0.78), win = spring(t - 8.1, 1.9, 0.62);
    const pad = 0.008, seg = ring(hx, hy, lerp(R * 0.9, R * 0.66, open), lerp(R * 0.95, R * (1.24 + 0.07 * on * (1 - clamp(roll))), open), i / 3 + pad, lerp(i / 3 + pad + 0.01, (i + 1) / 3 - pad, clamp(open)));
    const top = i === 2 ? lerp(bTop, bWin, win) : lerp(bTop, bTop + low, win), bar = box(slot(i), top, bw, H - top + 80, 44), go = smooth((t - (s4.start - 0.4)) / 0.55);
    let s = roll > 0 ? morph(seg, bar, roll) : seg; if (i === 2 && go > 0) s = morph(s, box(-60, -60, W + 120, H + 200, 44), go * go * (3 - 2 * go));
    const col = i === 2 ? tone[2] : mix(tone[i], colors.paper, 0.18 * clamp(win)); if (!(i < 2 && go >= 1)) fill(c, s, mix(mix(night, "#ffffff", 0.2), col, clamp(on)));
  });
  if (t >= s4.start + 0.12) { /* the winning bar is now the ground. A box closes the story */
    Harakah.ground(c, "stars", t, { base: tone[2], soft: mix(tone[2], "#ffffff", 0.16) });
    const [ex, ey] = P.end, u = R / 275, p = spring(t - s4.start - 0.5, 1.9, 0.6), ch = clamp((t - s4.start - 1.75) / 0.3), hit = t > s4.start + 1.9 ? Math.exp(-(t - s4.start - 1.9) * 7) * Math.sin((t - s4.start - 1.9) * 20) * 0.06 : 0, z = 190 * u * p * (1 + hit);
    for (let i = 0; i < 2; i++) { const w = clamp((t - s4.start - 1.9 - i * 0.16) / 0.8); if (w > 0 && w < 1) { c.strokeStyle = "#ffffff"; c.globalAlpha = (1 - w) * 0.8; c.lineWidth = 14 * (1 - w); Harakah.trace(c, box(ex - z - 190 * u * w, ey - z - 190 * u * w, 2 * (z + 190 * u * w), 2 * (z + 190 * u * w), 70 + 190 * u * w)); c.stroke(); c.globalAlpha = 1; } }
    if (p > 0) { fill(c, morph(circle(ex, ey, z * 0.9), box(ex - z, ey - z, z * 2, z * 2, 70 * u), clamp(p)), "#ffffff", 1); line(c, [[ex - 88 * u, ey + 6 * u], [ex - 22 * u, ey + 76 * u], [ex + 98 * u, ey - 74 * u]], ch, colors.main, 40 * u); }
  }
});
window.__timelines = window.__timelines || {}; window.__timelines["main"] = tl;
