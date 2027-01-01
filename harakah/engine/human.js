/* Harakah human: draws an actor (engine/actor.js) as a flat 2D person on a canvas.
   Everything is drawn from the numbers in pose(t). The look is a small plain object, so the same person
   stays the same person in every scene: keep it in the project's characters.json and never retype it.

   look = { skin, hair: "short|fade|curly|long|bun|none", hairColor, beard: "none|short|full", glasses: color|false,
            head: "none|shemagh|ghutra|hijab|cap", headColor, outfit: "thobe|abaya|shirt", top, bottom, shoes, lash: bool }

   Cloth and hair lag: because pose(t) is a pure function, follow-through is simply pose(t - 0.09). */
(function (root) {
  "use strict";
  const H = typeof module !== "undefined" && module.exports ? require("./actor.js") : root.Harakah;
  const { clamp, lerp } = H;
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, p) => { const x = rgb(a), y = rgb(b); return "#" + x.map((v, i) => Math.round(lerp(v, y[i], p)).toString(16).padStart(2, "0")).join(""); };
  const light = (h) => { const [r, g, b] = rgb(h); return (r * 0.3 + g * 0.59 + b * 0.11) / 255; };
  const shade = (h, k = 0.16) => mix(h, light(h) > 0.8 ? "#5b6b8c" : "#1a1030", k); // cool shadow on white, deep shadow on colour

  const LOOK = { skin: "#d9a075", hair: "short", hairColor: "#2b211d", beard: "none", glasses: false, head: "none", headColor: "#ffffff", outfit: "shirt", top: "#2f6fb5", bottom: "#35405a", shoes: "#3a2a22", lash: false };
  const PRESETS = {
    man:   { outfit: "thobe", top: "#f6f4ee", head: "shemagh", headColor: "#c8453b", beard: "short", shoes: "#6b4a33" },
    youth: { outfit: "shirt", top: "#1f8a8a", bottom: "#3b4664", hair: "fade", beard: "none", shoes: "#f0f0f0" },
    woman: { outfit: "abaya", top: "#2f3352", head: "hijab", headColor: "#7f8fc4", lash: true, shoes: "#22243a" },
    elder: { outfit: "thobe", top: "#efe9dc", head: "ghutra", headColor: "#ffffff", beard: "full", hairColor: "#b9b6b2", shoes: "#4a382c" },
    child: { outfit: "shirt", top: "#f2a33a", bottom: "#3f5f8a", hair: "curly", shoes: "#d9534a" },
  };
  const BODIES = { child: { hip: 184, torso: 132, neck: 16, head: 84, shoulder: 56, hipw: 24, arm1: 68, arm2: 64, leg1: 88, leg2: 84 }, woman: { shoulder: 66 }, man: {}, youth: {}, elder: { shoulder: 76 } };

  const HANDS = { /* curl per finger (index to pinky), spread, thumb [angle, length] */
    relaxed: { c: [0.3, 0.36, 0.42, 0.5], s: 0.05, th: [0.28, 21] }, open: { c: [0, 0, 0, 0.04], s: 1, th: [0.95, 25] }, fist: { c: [0.94, 0.94, 0.94, 0.94], s: 0, th: [0.15, 14] },
    point: { c: [0, 0.92, 0.94, 0.96], s: 0, th: [0.3, 15] }, thumb: { c: [0.94, 0.94, 0.94, 0.94], s: 0, th: [1.5, 30] }, hold: { c: [0.62, 0.66, 0.7, 0.74], s: 0.1, th: [0.7, 22] },
  };

  function tube(c, pts, w) { /* one silhouette with changing width along a polyline */
    const L = [], R = [], n = pts.length;
    for (let i = 0; i < n; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1, k = w(i / (n - 1)) / 2; L.push([pts[i][0] - (dy / d) * k, pts[i][1] + (dx / d) * k]); R.push([pts[i][0] + (dy / d) * k, pts[i][1] - (dx / d) * k]); }
    c.beginPath(); c.moveTo(...L[0]); for (let i = 1; i < n; i++) c.lineTo(...L[i]); for (let i = n - 1; i >= 0; i--) c.lineTo(...R[i]); c.closePath();
  }
  function bend(a, m, b, round = 0.3) { /* straight, a rounded joint, straight */
    const p = [lerp(m[0], a[0], round), lerp(m[1], a[1], round)], q = [lerp(m[0], b[0], round), lerp(m[1], b[1], round)], out = [];
    for (let i = 0; i <= 5; i++) out.push([lerp(a[0], p[0], i / 5), lerp(a[1], p[1], i / 5)]);
    for (let i = 1; i <= 8; i++) { const k = i / 8, u = 1 - k; out.push([u * u * p[0] + 2 * u * k * m[0] + k * k * q[0], u * u * p[1] + 2 * u * k * m[1] + k * k * q[1]]); }
    for (let i = 1; i <= 5; i++) out.push([lerp(q[0], b[0], i / 5), lerp(q[1], b[1], i / 5)]);
    return out;
  }
  const paint = (c, fill, line, w = 3) => { c.fillStyle = fill; c.fill(); if (line) { c.strokeStyle = line; c.lineWidth = w; c.lineJoin = "round"; c.stroke(); } };

  function hand(c, a, n, skin, S) {
    const A = HANDS[a.pose] || HANDS.relaxed, Z = HANDS[a.from] || HANDS.relaxed, q = a.mix, line = shade(skin, 0.34);
    let ang = Math.atan2(a.hy - a.ey, a.hx - a.ex);
    /* thumb faces the body when the arm hangs, and the head when it is raised: the wrist rolls in between */
    let roll = n * clamp((Math.sin(ang) - 0.55) / 0.22, -1, 1); if (Math.abs(roll) < 0.62) roll = roll < 0 ? -0.62 : 0.62;
    const up = (a.pose === "thumb" ? q : 0) + (a.from === "thumb" ? 1 - q : 0);
    if (up > 0) { const flat = n > 0 ? -0.1 : Math.PI + 0.1; let d = flat - ang; d = Math.atan2(Math.sin(d), Math.cos(d)); ang += d * up; if (up > 0.5) roll = -n; }
    c.save(); c.translate(a.hx, a.hy); c.rotate(ang); c.scale(S * 1.02, S * 1.02 * roll); c.lineCap = "round"; c.lineJoin = "round";
    const fingers = [];
    for (let i = 0; i < 4; i++) { const curl = lerp(Z.c[i], A.c[i], q), sp = lerp(Z.s, A.s, q), y = 12.5 - i * 8.3, len = [27, 30, 27, 21][i] * (1 - curl * 0.74), g = (1.5 - i) * 0.17 * sp; fingers.push([29 - Math.abs(i - 1.2) * 1.6, y, 29 + Math.cos(g) * len, y + Math.sin(g) * len - curl * 2, 9.6 - i * 0.5]); }
    const th = [lerp(Z.th[0], A.th[0], q), lerp(Z.th[1], A.th[1], q)], T = [10, 11, 15 + Math.cos(th[0]) * th[1], 14 + Math.sin(th[0]) * th[1]];
    const palm = () => { c.beginPath(); c.moveTo(-8, -10); c.quadraticCurveTo(8, -18, 27, -16.5); c.quadraticCurveTo(36, -15, 35, 0); c.quadraticCurveTo(36, 16, 27, 17); c.quadraticCurveTo(8, 18, -8, 10); c.closePath(); };
    const all = (extra, col) => { c.strokeStyle = col; c.fillStyle = col; for (const f of fingers) { c.lineWidth = f[4] + extra; c.beginPath(); c.moveTo(f[0], f[1]); c.lineTo(f[2], f[3]); c.stroke(); } c.lineWidth = 11 + extra; c.beginPath(); c.moveTo(T[0], T[1]); c.quadraticCurveTo(T[0] + 9, T[1] + 6, T[2], T[3]); c.stroke(); palm(); c.fill(); if (extra) { c.lineWidth = extra; c.stroke(); } };
    all(4.6, line); all(0, skin);
    c.strokeStyle = line; c.lineWidth = 1.8; c.globalAlpha *= 0.75; for (let i = 0; i < 3; i++) { const y = (fingers[i][1] + fingers[i + 1][1]) / 2, x = Math.min(fingers[i][2], fingers[i + 1][2]); c.beginPath(); c.moveTo(27, y); c.lineTo(Math.max(31, x - 1), (fingers[i][3] + fingers[i + 1][3]) / 2); c.stroke(); }
    c.restore();
  }
  function arm(c, a, n, L, S, part) {
    const long = L.outfit !== "shirt", cloth = L.top, line = shade(cloth, 0.3), pts = bend([a.sx - n * 4 * S, a.sy], [a.ex, a.ey], [a.hx, a.hy]);
    const loose = L.outfit === "abaya" ? 1.22 : 1;
    if (part === "front") { /* a hand near the face: forearm and hand are painted again above the head */
      const i0 = long ? 7 : 9, f = pts.slice(i0), g = (k) => (k * (pts.length - 1 - i0) + i0) / (pts.length - 1); hand(c, a, n, L.skin, S);
      const wd = (k) => (long ? lerp(54, 33, Math.pow(g(k), 0.8)) * loose : lerp(38, 21, g(k))) * S, cap = () => { c.beginPath(); c.arc(f[0][0], f[0][1], wd(0) / 2, 0, 7); };
      c.strokeStyle = long ? line : shade(L.skin, 0.34); c.lineWidth = 5.2 * S; c.lineJoin = "round"; tube(c, f, wd); c.stroke(); cap(); c.stroke(); c.fillStyle = long ? cloth : L.skin; tube(c, f, wd); c.fill(); cap(); c.fill();
      return; }
    if (!long) { tube(c, pts, (k) => lerp(38, 21, k) * S); paint(c, L.skin, shade(L.skin, 0.34), 2.6 * S); }
    hand(c, a, n, L.skin, S);
    const cut = long ? pts.length - 1 : 8, sl = pts.slice(0, cut + 1);
    if (long) { const e = sl[cut], b = sl[cut - 1], d = Math.hypot(e[0] - b[0], e[1] - b[1]) || 1; sl[cut] = [e[0] + ((e[0] - b[0]) / d) * 2 * S, e[1] + ((e[1] - b[1]) / d) * 2 * S]; }
    tube(c, sl, (k) => (long ? lerp(54, 33, Math.pow(k, 0.8)) * loose : lerp(54, 47, k)) * S); c.strokeStyle = line; c.lineWidth = 5.2 * S; c.lineJoin = "round"; c.stroke(); c.beginPath(); c.arc(a.sx - n * 3 * S, a.sy, 26.5 * S, 0, 7); c.stroke();
    tube(c, sl, (k) => (long ? lerp(54, 33, Math.pow(k, 0.8)) * loose : lerp(54, 47, k)) * S); c.fillStyle = cloth; c.fill(); c.beginPath(); c.arc(a.sx - n * 3 * S, a.sy, 26.5 * S, 0, 7); c.fill();
    /* hide the seam where the sleeve leaves the body */
    c.beginPath(); c.arc(a.sx - n * 9 * S, a.sy + 5 * S, 27 * S, 0, 7); c.fillStyle = cloth; c.fill();
    const m = pts[9]; c.beginPath(); c.moveTo(m[0], m[1]); const o = pts[5]; c.quadraticCurveTo((m[0] + o[0]) / 2, (m[1] + o[1]) / 2 + 5 * S, lerp(m[0], a.sx, 0.3), lerp(m[1], a.sy, 0.3)); c.strokeStyle = shade(cloth, 0.2); c.lineWidth = 2.4 * S; c.lineCap = "round"; c.stroke();
  }
  function shoe(c, g, n, L, S, turn) {
    const dir = Math.abs(turn) < 0.3 ? n * 0.35 : Math.sign(turn); c.save(); c.translate(g.fx, g.fy); c.rotate(g.roll || 0); c.scale(S, S);
    const f = Math.abs(dir) < 0.5; c.beginPath();
    if (f) { c.moveTo(-17, -24); c.quadraticCurveTo(-25, -2, -17 + dir * 6, 0); c.lineTo(19 + dir * 6, 0); c.quadraticCurveTo(25, -4, 17, -24); } else { c.scale(dir, 1); c.moveTo(-16, -26); c.quadraticCurveTo(-22, 0, -14, 0); c.lineTo(40, 0); c.quadraticCurveTo(44, -15, 24, -17); c.quadraticCurveTo(14, -19, 12, -27); }
    c.closePath(); paint(c, L.shoes, shade(L.shoes, 0.35), 2.6); c.restore();
  }

  function body(c, p, lag, L) {
    const S = p.S, T = L.top, line = shade(T, 0.3), ch = p.chest, w = p.shoulder, long = L.outfit !== "shirt", tn = p.turn;
    const cos = Math.cos(p.lean), sin = Math.sin(p.lean), at = (x, y) => [ch.x + x * cos - y * sin, ch.y + x * sin + y * cos];
    if (!long) {
      for (const [g, n] of tn > 0 ? [[p.legR, 1], [p.legL, -1]] : [[p.legL, -1], [p.legR, 1]]) { shoe(c, g, n, L, S, tn); tube(c, bend([g.hx, g.hy - 14 * S], [g.kx, g.ky], [g.fx, g.fy - 17 * S]), (k) => lerp(60, 37, k) * S); paint(c, L.bottom, shade(L.bottom, 0.3), 2.6 * S); }
    } else { shoe(c, p.legL, -1, L, S, tn); shoe(c, p.legR, 1, L, S, tn); }
    const neckW = 21 * S, hemY = long ? Math.max(p.legL.fy, p.legR.fy) - 17 * S : p.hip.y + 24 * S;
    const aL = at(-w - 9 * S, 24 * S), aR = at(w + 9 * S, 24 * S), nL = at(-neckW, -6 * S), nR = at(neckW, -6 * S), W = (L.outfit === "abaya" ? 76 : 64) * S * (1 - 0.14 * Math.abs(tn)), wy = p.hip.y - 40 * S;
    c.beginPath(); c.moveTo(...nL); c.quadraticCurveTo(...at(-w * 0.86, 0), ...aL);
    if (long) {
      const fl = Math.min(p.legL.fx, p.legR.fx), fr = Math.max(p.legL.fx, p.legR.fx), sway = clamp((lag.hip.x - p.hip.x) * 0.55, -26 * S, 26 * S), pad = (L.outfit === "abaya" ? 52 : 36) * S, x0 = Math.max(Math.min(fl - pad, p.hip.x - 62 * S), p.hip.x - 168 * S) + Math.min(0, sway), x1 = Math.min(Math.max(fr + pad, p.hip.x + 62 * S), p.hip.x + 168 * S) + Math.max(0, sway);
      const kL = Math.min(p.legL.kx, p.legR.kx) - 34 * S, kR = Math.max(p.legL.kx, p.legR.kx) + 34 * S, ky = (p.hip.y + hemY) / 2;
      const sL = Math.min(p.hip.x - W, kL), sR = Math.max(p.hip.x + W, kR);
      c.bezierCurveTo(ch.x - w * 0.96, wy - 40 * S, p.hip.x - W, wy - 20 * S, lerp(p.hip.x - W, sL, 0.5), wy + 50 * S); c.bezierCurveTo(sL, ky, x0 + 4 * S, ky + 40 * S, x0, hemY - 4 * S);
      c.quadraticCurveTo((x0 + x1) / 2, hemY + 12 * S, x1, hemY - 4 * S);
      c.bezierCurveTo(x1 - 4 * S, ky + 40 * S, sR, ky, lerp(p.hip.x + W, sR, 0.5), wy + 50 * S); c.bezierCurveTo(p.hip.x + W, wy - 20 * S, ch.x + w * 0.96, wy - 40 * S, ...aR);
    } else { c.bezierCurveTo(ch.x - w, wy - 30 * S, p.hip.x - 60 * S, wy, p.hip.x - 60 * S, hemY); c.quadraticCurveTo(p.hip.x, hemY + 9 * S, p.hip.x + 60 * S, hemY); c.bezierCurveTo(p.hip.x + 60 * S, wy, ch.x + w, wy - 30 * S, ...aR); }
    c.quadraticCurveTo(...at(w * 0.86, 0), ...nR); c.closePath(); paint(c, T, line, 2.8 * S);
    c.save(); c.clip(); /* one soft shadow side, light always from the upper left */
    c.fillStyle = shade(T, 0.1); c.beginPath(); c.moveTo(...at(w * 0.52, -10 * S)); c.quadraticCurveTo(p.hip.x + 18 * S, wy, p.hip.x + 30 * S, hemY + 20 * S); c.lineTo(p.hip.x + 400 * S, hemY + 20 * S); c.lineTo(...at(w * 3, -10 * S)); c.fill();
    if (long) { c.strokeStyle = shade(T, 0.17); c.lineWidth = 2.6 * S; c.lineCap = "round"; for (const [k, d] of [[-0.34, -1], [0.3, 1]]) { c.beginPath(); c.moveTo(p.hip.x + k * 70 * S, p.hip.y + 34 * S); c.quadraticCurveTo(p.hip.x + k * 84 * S, (p.hip.y + hemY) / 2, p.hip.x + k * 110 * S + (lag.hip.x - p.hip.x) * 0.5, hemY - 12 * S); c.stroke(); } }
    c.restore();
    const cx = tn * 20 * S; c.lineCap = "round";
    if (L.outfit === "thobe") { c.strokeStyle = shade(T, 0.26); c.lineWidth = 2.4 * S; c.beginPath(); c.moveTo(...at(cx, 8 * S)); c.lineTo(...at(cx, 92 * S)); c.stroke(); c.fillStyle = shade(T, 0.42); for (const y of [30, 54, 78]) { c.beginPath(); c.arc(...at(cx - 6 * S, y * S), 2.5 * S, 0, 7); c.fill(); } c.beginPath(); c.moveTo(...at(-24 * S, 0)); c.quadraticCurveTo(...at(cx * 0.5, 19 * S), ...at(24 * S, 0)); c.lineTo(...at(21 * S, -16 * S)); c.lineTo(...at(-21 * S, -16 * S)); c.closePath(); paint(c, T, line, 2.4 * S); }
    else if (L.outfit === "shirt") { c.strokeStyle = shade(T, 0.3); c.lineWidth = 7 * S; c.beginPath(); c.moveTo(...at(-25 * S, -4 * S)); c.quadraticCurveTo(...at(cx * 0.5, 25 * S), ...at(25 * S, -4 * S)); c.stroke(); }
  }
  function neck(c, p, L) { const S = p.S, a = p.neck, h = p.head; tube(c, [[a[0], a[1] + 10 * S], [lerp(a[0], h.x, 0.3), lerp(a[1], h.y, 0.3)], [lerp(a[0], h.x, 0.7), lerp(a[1], h.y, 0.7)]], () => 40 * S); paint(c, shade(L.skin, 0.14), null); }

  function head(c, p, lag, L, part) {
    const S = p.S, h = p.head, k = (p.B.head / 84) * S, psi = h.yaw * 0.52, phi = h.pitch * 0.3, RX = 69, RY = 80, skin = L.skin, line = shade(skin, 0.34), hc = L.hairColor;
    /* features sit on a ball: turning moves them and narrows the far side */
    const fx = (a) => RX * Math.sin(a + psi), fw = (a) => Math.max(0.25, Math.cos(a + psi) * 1.04), fy = (b) => RY * Math.sin(b + phi);
    const cloth = L.head === "shemagh" || L.head === "ghutra" || L.head === "hijab", tl = clamp((lag.head.x - h.x) / k, -40, 40), tl2 = clamp((lag.head.rot - h.rot) * 90, -18, 18) + tl;
    const shape = (g = 0) => { c.beginPath(); c.moveTo(0, -RY - g); c.bezierCurveTo(52 + g, -RY - g, RX + 3 + g, -38, RX + g + psi * 3, 6); c.bezierCurveTo(RX - 4 + g, 48, 34 + psi * 12, RY + g, psi * 17, RY + g); c.bezierCurveTo(-34 + psi * 12, RY + g, -RX + 4 - g, 48, -RX - g + psi * 3, 6); c.bezierCurveTo(-RX - 3 - g, -38, -52 - g, -RY - g, 0, -RY - g); c.closePath(); };
    c.save(); c.translate(h.x, h.y); c.rotate(h.rot); c.scale(k, k); c.lineCap = "round"; c.lineJoin = "round";

    /* behind the body */
    const hcol = L.headColor, hl = shade(hcol, 0.3);
    if (part !== "back") { /* drawn earlier, before the neck and the body */ }
    else if (cloth) { const drop = L.head === "hijab" ? 104 : 168, wd = L.head === "hijab" ? 84 : 98;
      c.beginPath(); c.moveTo(0, -RY - 12); c.bezierCurveTo(66, -RY - 12, 88, -48, 86, 6); c.bezierCurveTo(88, 54, wd + tl2 * 0.5, 84, wd - 4 + tl2, drop); c.quadraticCurveTo(tl2 * 0.6, drop + (L.head === "hijab" ? 30 : 14), -wd + 4 + tl2, drop); c.bezierCurveTo(-wd + tl2 * 0.5, 84, -88, 54, -86, 6); c.bezierCurveTo(-88, -48, -66, -RY - 12, 0, -RY - 12); c.closePath(); paint(c, L.head === "shemagh" ? mix(hcol, "#ffffff", 0.62) : shade(hcol, 0.12), L.head === "shemagh" ? shade(hcol, 0.15) : hl, 2.8); }
    else if (L.hair === "long" || L.hair === "bun") { c.beginPath(); if (L.hair === "long") { c.moveTo(-78, -20); c.bezierCurveTo(-96, 60, -84 + tl2, 110, -52 + tl2, 128); c.lineTo(52 + tl2, 128); c.bezierCurveTo(84 + tl2, 110, 96, 60, 78, -20); } else c.arc(-psi * 22, -RY - 16, 32, 0, 7); c.closePath(); paint(c, hc, shade(hc, 0.4), 2.4); }
    if (part === "back") { c.restore(); return; }
    if (!cloth) for (const n of [-1, 1]) { const vis = 1 - clamp(n * psi * 1.7); if (vis < 0.12) continue; c.beginPath(); c.ellipse(n * (RX + 3) - psi * 16, 6 + phi * -14, 13 * vis, 19, 0, 0, 7); paint(c, skin, line, 2.6); c.beginPath(); c.ellipse(n * (RX + 3) - psi * 16, 7 + phi * -14, 6 * vis, 11, 0, 0, 7); c.fillStyle = shade(skin, 0.2); c.fill(); }

    shape(); paint(c, skin, line, 2.8); c.save(); shape(); c.clip();
    c.fillStyle = shade(skin, 0.09); c.beginPath(); c.ellipse(-26 + psi * 20, -10, 92, 100, 0, 0, 7); c.rect(200, -200, -400, 400); c.fill("evenodd");
    if (p.cheek > 0.02 || L.lash) { c.globalAlpha *= 0.28 * Math.max(p.cheek, L.lash ? 0.6 : 0); c.fillStyle = "#e0483e"; for (const a of [-0.62, 0.62]) { c.beginPath(); c.ellipse(fx(a), fy(0.34), 14 * fw(a), 9, 0, 0, 7); c.fill(); } c.globalAlpha = p.alpha; }
    /* beard follows the jaw and opens around the mouth */
    const M = p.mouth, my = fy(0.55), jaw = M.open * 9;
    if (L.beard !== "none") { const full = L.beard === "full", top = full ? 2 : 6; c.beginPath(); c.moveTo(-RX - 8, top - 10); c.bezierCurveTo(-RX + 17 + psi * 14, 30, -RX + 16 + psi * 20, my + 6, fx(-0.44), my - 3); c.quadraticCurveTo(fx(-0.3), my - 19, fx(0), my - 18); c.quadraticCurveTo(fx(0.3), my - 19, fx(0.44), my - 3); c.bezierCurveTo(RX - 16 + psi * 20, my + 6, RX - 17 + psi * 14, 30, RX + 8, top - 10); c.lineTo(RX + 20, RY + 40); c.lineTo(-RX - 20, RY + 40); c.closePath(); c.fillStyle = hc; if (!full) c.globalAlpha *= 0.86; c.fill(); c.globalAlpha = p.alpha; }
    c.restore();
    if (L.beard === "full") { c.beginPath(); c.moveTo(-56 + psi * 14, 46); c.bezierCurveTo(-44, 98 + jaw, -14 + psi * 22, 112 + jaw, psi * 22, 112 + jaw); c.bezierCurveTo(16 + psi * 22, 112 + jaw, 46, 98 + jaw, 56 + psi * 14, 46); c.closePath(); c.fillStyle = hc; c.fill(); }

    /* eyes */
    const E = p.eyes, lid = clamp(E.lid, 0, 1.2), ey = fy(-0.02);
    c.save(); shape(); c.clip();
    for (const n of [-1, 1]) { const a = n * 0.46, x = fx(a), w = 13.5 * fw(a) * E.size, hh = 17.5 * E.size * Math.max(1, lid);
      if (lid < 0.16) { c.beginPath(); c.moveTo(x - w, ey + 2); c.quadraticCurveTo(x, ey + (M.smile > 0.5 ? -11 : 9), x + w, ey + 2); c.strokeStyle = shade(skin, 0.72); c.lineWidth = 4.2; c.stroke(); continue; }
      c.save(); c.beginPath(); c.ellipse(x, ey, w, hh, 0, 0, 7); c.fillStyle = "#fffdf8"; c.fill(); c.clip();
      const ix = x + E.x * w * 0.46 + psi * 3, iy = ey + E.y * hh * 0.42; c.fillStyle = "#3a2418"; c.beginPath(); c.ellipse(ix, iy, 8.6 * Math.min(1, fw(a) + 0.12), 10.4, 0, 0, 7); c.fill(); c.fillStyle = "#120a08"; c.beginPath(); c.ellipse(ix, iy, 4.6, 5.8, 0, 0, 7); c.fill(); c.fillStyle = "#ffffff"; c.beginPath(); c.arc(ix - 3, iy - 4, 2.9, 0, 7); c.fill();
      const ly = ey - hh + 2 * hh * (1 - Math.min(1, lid)) * 0.92; c.fillStyle = shade(skin, 0.045); c.fillRect(x - w - 2, ey - hh - 4, 2 * w + 4, ly - ey + hh + 4); c.restore();
      c.strokeStyle = shade(skin, 0.74); c.lineWidth = 3.6; const q = clamp((ly - ey) / hh, -1, 1), half = w * Math.sqrt(Math.max(0.12, 1 - q * q * 0.8)); c.beginPath(); c.moveTo(x - half, ly + 5 * (1 - Math.abs(q)) + 4); c.quadraticCurveTo(x, ly - 4, x + half, ly + 5 * (1 - Math.abs(q)) + 4); c.stroke(); if (L.lash) { c.beginPath(); c.moveTo(x + n * half, ly + 6); c.lineTo(x + n * (half + 6), ly); c.stroke(); } }
    c.restore();
    if (L.glasses) { c.strokeStyle = L.glasses; c.lineWidth = 4.4; const a = fx(-0.46), b = fx(0.46), wa = 23 * fw(-0.46), wb = 23 * fw(0.46); for (const [x, w] of [[a, wa], [b, wb]]) { c.beginPath(); c.ellipse(x, ey + 2, w, 22, 0, 0, 7); c.stroke(); } c.beginPath(); c.moveTo(a + wa, ey); c.quadraticCurveTo((a + b) / 2, ey - 6, b - wb, ey); c.moveTo(a - wa, ey); c.lineTo(-RX + 4, ey - 3); c.moveTo(b + wb, ey); c.lineTo(RX - 4, ey - 3); c.stroke(); }
    /* brows */
    c.strokeStyle = L.beard === "full" ? shade(hc, 0.18) : hc; for (const n of [-1, 1]) { const a = n * 0.46, x = fx(a), w = 17 * fw(a), y = ey - 31 + p.brow.y - (n > 0 ? p.brow.skew : 0), d = p.brow.tilt * 11; c.lineWidth = L.lash ? 5 : 7.4; c.beginPath(); c.moveTo(x - n * w, y - d); c.quadraticCurveTo(x, y - 6, x + n * w, y + d * 0.6 + 2); c.stroke(); }
    /* nose */
    const nx = fx(0) + psi * 9, ny = fy(0.24); c.strokeStyle = shade(skin, 0.4); c.lineWidth = 3.6; const nd = psi >= 0 ? 1 : -1; c.beginPath(); c.moveTo(nx - 8, ny + 1); c.quadraticCurveTo(nx + nd * 2, ny + 9, nx + 8, ny + 1); c.stroke();
    if (Math.abs(psi) > 0.25) { c.beginPath(); c.moveTo(nx + nd * 2, ny - 20); c.quadraticCurveTo(nx + nd * 12, ny - 4, nx + nd * 7, ny + 3); c.stroke(); }
    /* mouth */
    const mx = fx(0) + psi * 5, mw = (23 + 9 * M.wide + 6 * Math.max(0, M.smile) - 11 * M.round * clamp(M.open * 3)) * (1 - Math.abs(psi) * 0.16), mh = M.open * 33, cy = -M.smile * 8, lipc = L.beard !== "none" ? mix(skin, "#b0433c", 0.35) : shade(mix(skin, "#a03030", 0.4), 0.2);
    c.save(); c.translate(mx, my + 2);
    if (M.bite > 0.3) { c.beginPath(); c.moveTo(-mw * 0.8, 0); c.quadraticCurveTo(0, 7, mw * 0.8, 0); c.quadraticCurveTo(0, 15, -mw * 0.8, 0); c.closePath(); paint(c, "#fffdf8", lipc, 3); }
    else if (mh < 2.2) { c.strokeStyle = lipc; c.lineWidth = L.lash ? 5 : 4.2; c.beginPath(); c.moveTo(-mw, cy); c.quadraticCurveTo(0, M.smile * 11, mw, cy); c.stroke(); }
    else { const up = M.smile > 0.2 ? cy * 0.35 + 1 : -mh * 0.34, r = M.round, P = new Path2D(); P.moveTo(-mw, cy * (1 - r)); P.bezierCurveTo(-mw * lerp(0.55, 1, r), up * 1.2 - r * mh * 0.45, mw * lerp(0.55, 1, r), up * 1.2 - r * mh * 0.45, mw, cy * (1 - r)); P.bezierCurveTo(mw * lerp(0.82, 1.05, r), mh * 1.12, -mw * lerp(0.82, 1.05, r), mh * 1.12, -mw, cy * (1 - r)); P.closePath(); c.fillStyle = "#4a1420"; c.fill(P); c.save(); c.clip(P); if (M.round < 0.6) { c.fillStyle = "#fffdf8"; c.fillRect(-mw, Math.min(cy, up) - 8, mw * 2, 8 + Math.abs(Math.min(cy, up)) + Math.min(5, mh * 0.2)); } c.fillStyle = "#d8636a"; c.beginPath(); c.ellipse(0, mh * 1.02, mw * 0.62, mh * 0.42, 0, 0, 7); c.fill(); c.restore(); c.strokeStyle = lipc; c.lineWidth = 3.4; c.stroke(P); }
    c.restore();
    if (L.beard !== "none") { c.strokeStyle = hc; c.lineWidth = 8.5; c.beginPath(); c.moveTo(mx - mw - 3, my - 7 + cy * 0.4); c.quadraticCurveTo(mx, my - 20 - mh * 0.16, mx + mw + 3, my - 7 + cy * 0.4); c.stroke(); }

    /* in front of the face */
    if (cloth) {
      const hij = L.head === "hijab", ox = 79, open = hij ? 61 : 68, low = hij ? 74 : 92;
      const P = new Path2D(); P.moveTo(0, -RY - 14); P.bezierCurveTo(64, -RY - 14, 90, -52, 87, 6);
      if (hij) { P.bezierCurveTo(88, 60, 86 + tl2 * 0.5, 104, 62 + tl2, 128); P.quadraticCurveTo(tl2, 150, -62 + tl2, 128); P.bezierCurveTo(-86 + tl2 * 0.5, 104, -88, 60, -87, 6); }
      else { P.bezierCurveTo(90, 60, 98 + tl2 * 0.6, 120, 90 + tl2, 172); P.quadraticCurveTo(66 + tl2, 184, 46 + tl2, 168); P.bezierCurveTo(56 + tl2 * 0.5, 120, 66, 70, open + psi * 7, 10); P.bezierCurveTo(open + psi * 7, -32, 40, -52, psi * 12, -54); P.bezierCurveTo(-40, -52, -open + psi * 7, -32, -open + psi * 7, 10); P.bezierCurveTo(-66, 70, -56 + tl2 * 0.5, 120, -46 + tl2, 168); P.quadraticCurveTo(-66 + tl2, 184, -90 + tl2, 172); P.bezierCurveTo(-98 + tl2 * 0.6, 120, -90, 60, -87, 6); }
      P.bezierCurveTo(-90, -52, -64, -RY - 14, 0, -RY - 14); P.closePath();
      if (hij) { const q = psi * 12; P.moveTo(q, -58); P.bezierCurveTo(-44 + q, -58, -open + q, -28, -open + q, 8); P.bezierCurveTo(-open + q + 4, 48, -30 + q, low + M.open * 5, q * 1.3, low + M.open * 5); P.bezierCurveTo(30 + q, low + M.open * 5, open + q - 4, 48, open + q, 8); P.bezierCurveTo(open + q, -28, 44 + q, -58, q, -58); P.closePath(); }
      c.fillStyle = L.head === "shemagh" ? "#fbf7f2" : hcol; c.fill(P, "evenodd");
      if (L.head === "shemagh") { c.save(); c.clip(P, "evenodd"); c.strokeStyle = hcol; c.lineWidth = 3.1; c.beginPath(); for (let i = -30; i < 31; i++) { const g = i * 11; c.moveTo(g - 200, -200); c.lineTo(g + 200, 200); c.moveTo(g + 200, -200); c.lineTo(g - 200, 200); } c.stroke(); c.restore(); }
      c.strokeStyle = L.head === "shemagh" ? shade(hcol, 0.15) : hl; c.lineWidth = 2.8; c.stroke(P);
      if (hij) { c.strokeStyle = shade(hcol, 0.22); c.lineWidth = 3; c.beginPath(); c.moveTo(-66, 52); c.quadraticCurveTo(-20 + tl2 * 0.4, 112, 58 + tl2 * 0.6, 104); c.moveTo(-76, 4); c.quadraticCurveTo(-70, -48, -22, -74); c.stroke(); }
      else { c.strokeStyle = "#16161c"; c.lineWidth = 9; for (const y of [-62, -50]) { c.beginPath(); c.moveTo(-85, y + 20); c.quadraticCurveTo(psi * 14, y - 17 - phi * 24, 85, y + 20); c.stroke(); } }
    } else if (L.head === "cap") { c.beginPath(); c.moveTo(-RX - 5, -26); c.bezierCurveTo(-RX, -RY - 34, RX, -RY - 34, RX + 5, -26); c.quadraticCurveTo(psi * 20, -42, -RX - 5, -26); c.closePath(); paint(c, hcol, hl, 2.8); c.beginPath(); c.ellipse(psi * 52, -31, 62, 13, psi * 0.18, 0, 7); paint(c, shade(hcol, 0.16), hl, 2.6); }
    else if (L.hair !== "none") { const o = psi * 16; c.beginPath();
      if (L.hair === "curly") { const pts = [[-72, -6, 17], [-78, -32, 20], [-66, -62, 23], [-38, -84, 25], [-4, -94, 26], [32, -88, 25], [62, -66, 23], [77, -36, 20], [72, -8, 16], [-42, -58, 21], [-12, -66, 22], [20, -65, 22], [47, -55, 20]]; for (const [x, y, r] of pts) { c.moveTo(x + o * 0.4 + r, y); c.arc(x + o * 0.4, y, r, 0, 7); } c.fillStyle = hc; c.fill(); }
      else { const sd = L.hair === "fade" ? -18 : 6; c.moveTo(-RX - 4, sd); c.bezierCurveTo(-RX - 12, -58, -52, -RY - 26, 6, -RY - 22); c.bezierCurveTo(58, -RY - 22, RX + 12, -58, RX + 4, sd); c.quadraticCurveTo(RX - 6, -30, 50 + o, -46); c.quadraticCurveTo(22 + o, -42, -8 + o, -56); c.quadraticCurveTo(-32 + o, -38, -52 + o, -42); c.quadraticCurveTo(-RX + 6, -28, -RX - 4, sd); c.closePath(); paint(c, hc, shade(hc, 0.4), 2.4); c.strokeStyle = mix(hc, "#ffffff", 0.16); c.lineWidth = 4; c.beginPath(); c.moveTo(-36 + o, -80); c.quadraticCurveTo(-6 + o, -94, 26 + o, -86); c.stroke(); } }
    c.restore();
  }

  /* draw one person. look: preset name or object ({ preset: "man", top: "#..." }). Returns the pose so props can be attached. */
  function resolve(look) { const o = typeof look === "string" ? { preset: look } : look || {}; if (o.preset && !PRESETS[o.preset]) throw new Error("unknown preset: " + o.preset + " (" + Object.keys(PRESETS).join(", ") + ")"); const L = { ...LOOK, ...(PRESETS[o.preset] || {}), ...o }; for (const k of ["skin", "hairColor", "headColor", "top", "bottom", "shoes"]) if (!/^#[0-9a-f]{6}$/i.test(L[k])) throw new Error(k + " must be a 6-digit hex colour, got " + L[k]); return L; }
  function drawHuman(c, who, t, look, o = {}) {
    const L = who._look || (who._look = resolve(look || who.spec.look)), p = who.pose(t), lag = who.pose(t - 0.09), S = p.S; if (p.alpha <= 0.003 || p.size <= 0.003) return p;
    const gx = o.x || 0, gy = o.y || 0;
    c.save(); c.translate(gx, gy);
    if (o.shadow !== false) { const lift = clamp(-p.ground / (160 * S)); c.fillStyle = o.shadowColor || "rgba(20,20,50,0.16)"; c.beginPath(); c.ellipse(p.x, 3 * S, (104 - 40 * lift) * S * p.size, 13 * S * (1 - 0.4 * lift), 0, 0, 7); c.fill(); }
    if (p.size !== 1) { c.translate(p.x, 0); c.scale(p.size, p.size); c.translate(-p.x, 0); }
    c.globalAlpha *= p.alpha;
    const far = p.turn > 0.3 ? "R" : p.turn < -0.3 ? "L" : null, A = (s, part) => arm(c, p["arm" + s], s === "R" ? 1 : -1, L, S, part);
    const front = (a) => Math.abs(a.hx - p.head.x) < 104 * S && a.hy < p.chest.y + 64 * S;
    head(c, p, lag, L, "back"); if (far) A(far); neck(c, p, L); body(c, p, lag, L);
    for (const s of ["L", "R"]) if (s !== far) A(s);
    head(c, p, lag, L);
    for (const s of ["L", "R"]) if (front(p["arm" + s])) A(s, "front");
    c.restore(); return p;
  }
  /* height of the person in pixels, for framing */
  const tall = (who) => { const B = { ...H.BODY, ...(who.spec.body || {}) }; return (B.hip + B.torso + B.neck + B.head * 1.9) * (who.spec.scale || 1); };
  /* shortcut: person({ look: "woman", x, scale }, (a) => a.wave("r", 1)) gives an actor with the right proportions */
  function person(spec, script) { const pre = typeof spec.look === "string" ? spec.look : (spec.look || {}).preset; return H.actor({ ...spec, body: { ...(BODIES[pre] || {}), ...(spec.body || {}) } }, script); }

  const api = { drawHuman, person, resolve, tall, PRESETS, BODIES, LOOK, mix, shade };
  if (typeof module !== "undefined" && module.exports) module.exports = Object.assign({}, H, api); else Object.assign(root.Harakah, api);
})(typeof window !== "undefined" ? window : globalThis);
