/* Harakah shapes: helpers and shapes that turn into each other, for motion where one object tells the whole story.
   Everything is a pure function: same input, same picture, however the renderer seeks.

   A shape is a closed list of points that starts at its top left corner and goes clockwise, so any shape can become any other:
     const { circle, box, ring, morph, fill, spring } = Harakah;
     fill(c, morph(circle(540, 900, 300), box(140, 700, 640, 420, 40), spring(t - 2, 1.6, 0.75)), "#274690"); */
(function (root) {
  "use strict";
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), lerp = (a, b, p) => a + (b - a) * p;
  const smooth = (p) => { p = clamp(p); return p * p * (3 - 2 * p); };
  const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }; // fixed "random"
  /* 0 at the start, settles on 1. f = speed in Hz, z = damping: 1 = no overshoot, 0.6 = lively */
  function spring(dt, f = 2, z = 0.75) {
    if (dt <= 0) return 0; const w = 2 * Math.PI * f; if (z >= 1) return 1 - Math.exp(-w * dt) * (1 + w * dt);
    const d = w * Math.sqrt(1 - z * z); return 1 - Math.exp(-z * w * dt) * (Math.cos(d * dt) + ((z * w) / d) * Math.sin(d * dt));
  }
  const rgb = (h) => { if (!/^#[0-9a-f]{6}$/i.test(h)) throw new Error("use a 6-digit hex colour, got " + h); return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); };
  const mix = (a, b, p) => { const x = rgb(a), y = rgb(b); return "#" + x.map((v, i) => Math.round(clamp(lerp(v, y[i], clamp(p)), 0, 255)).toString(16).padStart(2, "0")).join(""); };

  const N = 40, TAU = Math.PI * 2; /* points on each of the four sides */
  const circle = (x, y, r, ry = r) => Array.from({ length: 4 * N }, (_, i) => { const a = -0.75 * Math.PI + (i / (4 * N)) * TAU; return [x + Math.cos(a) * r, y + Math.sin(a) * ry]; });
  /* rectangle from its top left corner, with round corners */
  function box(x, y, w, h, r = 0) {
    r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2); const out = [], q = Math.PI / 4;
    const side = (cx1, cy1, cx2, cy2, a) => { for (let i = 0; i < N; i++) { const p = i / N, k = 0.2; if (p < k) { const b = a - q + (p / k) * q; out.push([cx1 + Math.cos(b) * r, cy1 + Math.sin(b) * r]); } else if (p > 1 - k) { const b = a + ((p - 1 + k) / k) * q; out.push([cx2 + Math.cos(b) * r, cy2 + Math.sin(b) * r]); } else { const u = (p - k) / (1 - 2 * k); out.push([lerp(cx1, cx2, u) + Math.cos(a) * r, lerp(cy1, cy2, u) + Math.sin(a) * r]); } } };
    side(x + r, y + r, x + w - r, y + r, -Math.PI / 2); side(x + w - r, y + r, x + w - r, y + h - r, 0); side(x + w - r, y + h - r, x + r, y + h - r, Math.PI / 2); side(x + r, y + h - r, x + r, y + r, Math.PI); return out;
  }
  /* a slice of a ring between two angles (0 = top, clockwise, in turns 0..1). Its outer edge becomes the top of a box, so it unrolls cleanly */
  function ring(x, y, r1, r2, a, b) {
    const at = (p, r) => { const g = lerp(a, b, p) * TAU - Math.PI / 2; return [x + Math.cos(g) * r, y + Math.sin(g) * r]; }, out = [];
    for (let i = 0; i < N; i++) out.push(at(i / N, r2)); for (let i = 0; i < N; i++) out.push(at(1, lerp(r2, r1, i / N)));
    for (let i = 0; i < N; i++) out.push(at(1 - i / N, r1)); for (let i = 0; i < N; i++) out.push(at(0, lerp(r1, r2, i / N))); return out;
  }
  /* turn a's first point to the corner that fits b best, so a morph moves straight instead of twisting inside out */
  function align(a, b) {
    const mid = (s) => s.reduce((m, q) => [m[0] + q[0] / s.length, m[1] + q[1] / s.length], [0, 0]), A = mid(a), B = mid(b); let best = a, min = Infinity;
    for (let k = 0; k < 4; k++) { const r = a.slice(k * N).concat(a.slice(0, k * N)); let d = 0; for (let i = 0; i < r.length; i += 5) d += Math.hypot(r[i][0] - A[0] - b[i][0] + B[0], r[i][1] - A[1] - b[i][1] + B[1]); if (d < min) { min = d; best = r; } } return best;
  }
  const morph = (a, b, p) => align(a, b).map((v, i) => [lerp(v[0], b[i][0], p), lerp(v[1], b[i][1], p)]);
  const trace = (c, s) => { c.beginPath(); s.forEach((v, i) => (i ? c.lineTo(v[0], v[1]) : c.moveTo(v[0], v[1]))); c.closePath(); };
  /* shadow: 0..1, a soft one under the shape */
  function fill(c, s, color, shadow = 0) { c.save(); if (shadow) { c.shadowColor = `rgba(10,16,40,${0.22 * shadow})`; c.shadowBlur = 50; c.shadowOffsetY = 22; } c.fillStyle = color; trace(c, s); c.fill(); c.restore(); }
  /* a line through points, drawn up to p (0..1). Good for ticks, checks and arrows */
  function line(c, pts, p, color, w = 14) {
    if (p <= 0) return; const L = pts.slice(1).map((q, i) => Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1])); let left = L.reduce((a, b) => a + b, 0) * clamp(p);
    c.save(); c.strokeStyle = color; c.lineWidth = w; c.lineCap = c.lineJoin = "round"; c.beginPath(); c.moveTo(...pts[0]);
    for (let i = 0; i < L.length && left > 0; i++) { const k = Math.min(1, left / (L[i] || 1)); c.lineTo(lerp(pts[i][0], pts[i + 1][0], k), lerp(pts[i][1], pts[i + 1][1], k)); left -= L[i]; } c.stroke(); c.restore();
  }
  /* the next ground arrives: flood = a circle that grows from a point, tide = a wave that rises from the bottom. p 0..1 */
  function flood(c, x, y, p, color) { const W = c.canvas.width, H = c.canvas.height, R = Math.max(...[[0, 0], [W, 0], [0, H], [W, H]].map(([a, b]) => Math.hypot(a - x, b - y))); if (p > 0) fill(c, circle(x, y, R * 1.02 * p), color); }
  function tide(c, t, p, color) { const W = c.canvas.width, H = c.canvas.height; if (p <= 0) return; c.fillStyle = color; c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 20) c.lineTo(x, H + 90 - (H + 180) * p + 70 * Math.sin(x / (W * 0.16) + t * 5) * Math.sin(Math.PI * clamp(p))); c.lineTo(W, H); c.fill(); }
  root.Harakah = Object.assign(root.Harakah || {}, { clamp, lerp, smooth, hash, spring, mix, circle, box, ring, align, morph, trace, fill, line, flood, tide });
})(window);
