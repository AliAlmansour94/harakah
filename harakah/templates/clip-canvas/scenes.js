/* The drawn world. draw(t) paints the whole stage for any second t and depends on nothing else,
   so every frame can be rendered alone and always looks the same. Never use Math.random, Date or state kept between frames.
   One shape is the hero from the first frame to the end card: mark > person > mark. Objects turn into the next object. */
const css = getComputedStyle(document.documentElement), col = (n) => css.getPropertyValue(n).trim();
const DARK = col("--dark"), MAIN = col("--main"), LIGHT = col("--light"), SOFT = col("--soft"), ACC = col("--accent"), NOTE = col("--note"), WHITE = "#ffffff";
const PI = Math.PI, C = window.TIMING.cues, DUR = window.TIMING.duration, M = window.MOUTH || {};
const cv = document.getElementById("stage"), c = cv.getContext("2d");

/* ---------- time helpers ---------- */
const cl = (x) => Math.max(0, Math.min(1, x)), lerp = (a, b, p) => a + (b - a) * p;
const io = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2); // moves and morphs
const ou = (p) => 1 - Math.pow(1 - p, 3), inn = (p) => p * p * p, li = (p) => p; // enter, leave, steady
const bk = (p) => 1 + 2.4 * Math.pow(p - 1, 3) + 1.4 * Math.pow(p - 1, 2); // soft spring, small overshoot
const P = (t, s, d, e = io) => e(cl((t - s) / d)); // progress 0..1 of a move that starts at s and lasts d
const K = (t, v, ...ks) => { for (const [s, d, to, e = io] of ks) { if (t < s) break; v = lerp(v, to, e(cl((t - s) / d))); } return v; }; // keyframes: [start, duration, value, ease]
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, p) => { const A = hex(a), B = hex(b); return "#" + A.map((v, i) => Math.round(lerp(v, B[i], cl(p))).toString(16).padStart(2, "0")).join(""); };
const wob = (t, s, a = 1, f = 17, d = 5) => (t < s ? 0 : a * Math.sin((t - s) * f) * Math.exp(-(t - s) * d)); // dying wobble after a hit
const jump = (t, list) => list.reduce((a, [s, d, h]) => { const q = (t - s) / d; return a + (q > 0 && q < 1 ? 4 * q * (1 - q) * h : 0); }, 0); // hops: [start, duration, height]
const land = (t, list, a = 0.09) => list.reduce((r, [s, d]) => r + (t > s + d ? a * Math.exp(-(t - s - d) * 9) * Math.cos((t - s - d) * 20) : 0), 0); // squash after each hop
const box = (p, a, b) => a.map((v, i) => lerp(v, b[i], p)); // morph [x, y, w, h, radius] into another

/* ---------- drawing helpers ---------- */
const at = (x, y, fn, s = 1, r = 0, a = 1, sy = s) => { if (a <= 0.003 || !s) return; c.save(); c.globalAlpha *= a; c.translate(x, y); if (r) c.rotate(r); c.scale(s, sy); fn(); c.restore(); };
const rr = (x, y, w, h, r, fill, stroke, lw = 5) => { if (w <= 0 || h <= 0) return; c.beginPath(); c.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2))); if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); } };
const disc = (x, y, r, fill) => { if (r <= 0) return; c.beginPath(); c.arc(x, y, r, 0, 2 * PI); c.fillStyle = fill; c.fill(); };
const poly = (pts, fill) => { c.beginPath(); pts.forEach((p, i) => c[i ? "lineTo" : "moveTo"](p[0], p[1])); c.closePath(); c.fillStyle = fill; c.fill(); };
const line = (pts, color, w) => { c.beginPath(); pts.forEach((p, i) => c[i ? "lineTo" : "moveTo"](p[0], p[1])); c.strokeStyle = color; c.lineWidth = w; c.lineCap = c.lineJoin = "round"; c.stroke(); };
const text = (s, x, y, size, color, o = {}) => { c.font = `${o.w || 700} ${size}px "${o.f || "Body"}"`; c.direction = o.dir || "rtl"; c.textAlign = o.al || "center"; c.textBaseline = "alphabetic"; c.fillStyle = color; c.fillText(s, x, y); }; // whole words only, so Arabic stays connected
const ripple = (t, s, x, y, r = 60, color = ACC) => { const p = (t - s) / 0.7; if (p <= 0 || p >= 1) return; c.save(); c.globalAlpha *= 0.8 * (1 - p); c.beginPath(); c.arc(x, y, r * (1 + 2 * ou(p)), 0, 2 * PI); c.strokeStyle = color; c.lineWidth = 9 * (1 - p) + 2; c.stroke(); c.restore(); };
const lip = (who, t) => { const s = M[who] && M[who][0]; if (!s) return 0; const i = Math.max(0, Math.min(s.length - 2, t * 60)), j = Math.floor(i); return lerp(+s[j], +s[j + 1], i - j) / 9; }; // how loud this voice is now, 0..1
const G = 1472; // the floor: top edge of the info bar

/* ---------- background: big quiet ridges, slow push-in ---------- */
function bg(t) {
  c.fillStyle = LIGHT; c.fillRect(0, 0, 1080, 1920);
  c.save(); const s = 1 + 0.06 * (t / DUR); c.translate(540, 1920); c.scale(s, s); c.translate(-540, -1920); c.globalAlpha = 0.55; c.strokeStyle = SOFT; c.lineWidth = 26;
  for (let i = 0; i < 13; i++) { const r = 130 + i * 92, h = 560 + i * 120, b = 2050; c.beginPath(); c.moveTo(540 - r, b); c.bezierCurveTo(540 - r, b - h * 0.55, 540 - r * 0.86, b - h, 540, b - h); c.bezierCurveTo(540 + r * 0.86, b - h, 540 + r, b - h * 0.55, 540 + r, b); c.stroke(); }
  c.restore();
}

/* ---------- the person: feet at 0,0, about 212 units tall ----------
   Two curves with the SAME number of points. REST is the body (an arch), MARK is the brand's mark.
   Here MARK is a neutral "raised arms" shape. For a real brand, trace its symbol with 2 cubic curves (7 points) and put it in MARK. */
const REST = [-52, -22, -52, -77, -44.7, -122, 0, -122, 44.7, -122, 52, -77, 52, -22];
const MARK = [-86, -150, -80, -96, -46, -62, 0, -62, 46, -62, 80, -96, 86, -150];
function person(x, y, s, color, o = {}) { // mark 0..1: body > symbol, flip mirrors, lift raises the head, sq squashes, rot leans
  const m = o.mark || 0, f = o.flip ? -1 : 1, b = REST.map((v, i) => lerp(v, MARK[i], m)), hy = lerp(-178, -150, m) - (o.lift || 0), q = o.sq || 0;
  at(x, y, () => {
    c.lineCap = c.lineJoin = "round"; c.beginPath(); c.moveTo(b[0] * f, b[1]); c.bezierCurveTo(...b.slice(2, 8).map((v, i) => (i % 2 ? v : v * f))); c.bezierCurveTo(...b.slice(8, 14).map((v, i) => (i % 2 ? v : v * f)));
    c.strokeStyle = color; c.lineWidth = 44; c.stroke(); disc(0, hy, o.hr || 34, o.head || color);
  }, s * (1 + q), o.rot || 0, o.a ?? 1, s * (1 - q));
}

/* ---------- the hero ---------- */
const HOPS = [[C.person, 0.55, 150], [C.page, 0.5, 90]];
function hero(t) {
  const talk = lip("a", t);
  const x = K(t, 540, [C.person, 0.55, 250, li], [C.page, 0.5, 540, li]);
  const y = K(t, 1290, [C.person, 0.55, G], [C.end - 0.1, 0.85, 800]);
  const s = K(t, 3.0, [C.person, 0.55, 1.9], [C.page, 0.5, 1.6], [C.end - 0.1, 0.85, 1.5]);
  const mark = K(t, 1, [C.person, 0.4, 0], [C.end - 0.1, 0.6, 1]);
  const rot = K(t, 0, [C.person + 0.9, 0.35, -0.05], [C.page - 0.4, 0.3, 0]);
  const drop = t < 0.42 ? 1 - P(t, 0, 0.42, (q) => q * q) : 0; // the head lands on the mark
  person(x, y - jump(t, HOPS), s, MAIN, { head: ACC, mark, rot, lift: talk * 7 + drop * 30 + Math.sin(t * 2.1) * 1.2 * (t < C.end ? 1 : 0), sq: land(t, HOPS) + wob(t, 0.42, 0.04, 20, 7) - talk * 0.018 });
  ripple(t, 0.42, x, y - 150 * s, 80); ripple(t, C.end + 0.75, 540, 800 - 150 * 1.5, 50);
}

/* ---------- scene 1: small people rise beside the mark ---------- */
function crowd(t) {
  if (t < 1.4 || t > C.person + 0.4) return;
  [-330, -190, 190, 330].forEach((dx, i) => { const p = P(t, 1.5 + i * 0.08, 0.42, bk) * (1 - P(t, C.person - 0.1 + i * 0.04, 0.26, inn)); if (p > 0) person(540 + dx, G - 36, 0.8 * p, i % 2 ? mix(SOFT, MAIN, 0.45) : MAIN); });
}

/* ---------- scene 2 > 3: one rectangle is a card, then a table, then a page, then it folds into the bar ---------- */
function objects(t) {
  if (t < 3.3) return;
  const up = P(t, 3.4, 0.45, bk), a = P(t, C.table, 0.5), b = P(t, C.page, 0.5), z = P(t, C.end - 0.1, 0.42); if (z >= 1) return;
  const CARD = [600, 1000, 300, 340, 30], TABLE = [392, 1246, 296, 38, 19], PAGE = [200, 636, 680, 452, 44], FOLD = [150, G + 20, 780, 60, 30];
  let r = CARD; if (a > 0) r = box(a, CARD, TABLE); if (b > 0) r = box(b, TABLE, PAGE); if (z > 0) r = box(z, PAGE, FOLD);
  const leg = P(t, C.table + 0.35, 0.25) * (1 - P(t, C.page - 0.1, 0.15)); if (leg > 0) { line([[540, 1270], [540, 1270 + 196 * leg]], MAIN, 26); line([[540 - 70 * leg, 1466], [540 + 70 * leg, 1466]], MAIN, 20); }
  at(r[0] + r[2] / 2, r[1] + r[3] / 2, () => rr(-r[2] / 2, -r[3] / 2, r[2], r[3], r[4], b > 0 ? mix(MAIN, WHITE, b) : mix(WHITE, MAIN, a), MAIN, 8), up);
  const ic = P(t, 3.6, 0.25) * (1 - P(t, C.table - 0.05, 0.15)); if (ic > 0) text("فكرة", 750, 1192, 64 * ic, MAIN);
  if (b > 0.7 && z < 0.3) { // the page is read line by line
    c.save(); c.globalAlpha = P(t, C.page + 0.38, 0.2) * (1 - P(t, C.end - 0.1, 0.14)); rr(596, 690, 230, 44, 22, MAIN); disc(292, 716, 40, SOFT);
    [[540, 790], [470, 856], [520, 922]].forEach(([w, y], i) => { rr(826 - w, y, w, 24, 12, SOFT); const p = P(t, 6.9 + i * 0.35, 0.35, li); if (p > 0) rr(826 - w * p, y, w * p, 24, 12, MAIN); });
    const m = P(t, 8.0, 0.4, bk); if (m > 0) at(345, 1020, () => { rr(-125, -44, 250, 88, 44, NOTE); text("10 دقايق", 0, 17, 50, DARK); }, m); c.restore();
  }
}
function guest(t) { // the second person: same shape, dark ink, no accent, so the eye knows who the hero is
  const x = K(t, 1260, [C.table + 0.1, 0.5, 830, ou], [C.page - 0.1, 0.42, 1260, inn]); if (x > 1200) return;
  const talk = lip("b", t); person(x, G, 1.9, DARK, { flip: true, lift: talk * 7, sq: -talk * 0.018, rot: K(t, 0, [C.table + 0.5, 0.3, -0.04]) });
}

/* ---------- speech bubble: every word appears when it is said ---------- */
function bubble(t, s, e, tail, y, ws) { // tail [x, y] = where the voice comes from, ws = [[word, time], ...]
  const p = P(t, s, 0.3, bk) * (1 - P(t, e, 0.16)); if (p <= 0) return;
  c.font = '700 62px "Body"'; c.direction = "rtl"; const sp = 18, w = ws.map(([q]) => c.measureText(q).width), W = w.reduce((a, b) => a + b, 0) + sp * (ws.length - 1) + 92, x1 = Math.min(944, Math.max(134 + W, tail[0] + W / 2)), x0 = x1 - W;
  at(tail[0], tail[1], () => { c.translate(-tail[0], -tail[1]); const bx = Math.max(x0 + 66, Math.min(x0 + W - 66, tail[0])); poly([[bx - 26, y + 112], [bx + 26, y + 112], [lerp(bx, tail[0], 0.8), tail[1]]], DARK); rr(x0, y, W, 124, 46, DARK); let x = x0 + W - 46; ws.forEach(([q, tt], i) => { const v = P(t, tt - 0.04, 0.16, ou); if (v > 0) { c.save(); c.globalAlpha *= v; text(q, x, y + 82 + (1 - v) * 12, 62, LIGHT, { al: "right" }); c.restore(); } x -= w[i] + sp; }); }, p);
}

function draw(t) {
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.setLineDash([]); bg(t);
  crowd(t); objects(t); guest(t); hero(t);
  bubble(t, C.table + 0.5, C.page - 0.15, [262, 1046], 866, [["هلا", C.table + 0.54], ["والله!", C.table + 0.8]]);
}
