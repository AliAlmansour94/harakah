/* Harakah actor: the acting layer. It knows nothing about drawing.
   actor(spec, script) gives pose(t): plain numbers for any second t (body, head, eyes, brows, mouth, hands, feet).
   human.js draws those numbers as a character, cutout.js applies them to a layered SVG.

   Rules that keep it safe to render frame by frame:
   - pose(t) depends on t only. No state between frames, no Math.random, no Date.
   - every channel is a closed-form spring, so a move overshoots a little, settles, and can be read at any t.
   - limb lengths never change: hands and feet are solved with two-bone IK inside their reach.

   World units are pixels at scale 1. The origin is the ground between the feet, y grows downward.
   Sides: "r" and "l" are the sides of the SCREEN (r = viewer's right). Yaw -1 looks left, +1 looks right. */
(function (root) {
  "use strict";
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const lerp = (a, b, p) => a + (b - a) * p;
  const smooth = (p) => { p = clamp(p); return p * p * (3 - 2 * p); };
  const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }; // fixed "random"

  /* step answer of a damped spring: 0 at the start, settles on 1. f = speed in Hz, z = damping (1 = no overshoot) */
  function spring(dt, f, z) {
    if (dt <= 0) return 0;
    const w = 2 * Math.PI * f;
    if (z >= 1) return 1 - Math.exp(-w * dt) * (1 + w * dt);
    const d = w * Math.sqrt(1 - z * z);
    return 1 - Math.exp(-z * w * dt) * (Math.cos(d * dt) + ((z * w) / d) * Math.sin(d * dt));
  }

  /* one animated number: a list of targets, each reached by its own spring */
  class Channel {
    constructor(v, f = 3, z = 0.7) { this.v0 = v; this.f = f; this.z = z; this.keys = []; }
    to(t, v, o = {}) { this.keys.push([t, v, o.f || this.f, o.z ?? this.z]); this.keys.sort((a, b) => a[0] - b[0]); return this; }
    at(t) { let v = this.v0, prev = this.v0; for (const [s, to, f, z] of this.keys) { if (t <= s) break; v += (to - prev) * spring(t - s, f, z); prev = to; } return v; }
    target(t) { let v = this.v0; for (const k of this.keys) { if (t < k[0]) break; v = k[1]; } return v; }
  }

  /* two-bone IK. Returns the middle joint and the end point, which is pulled back when the target is out of reach.
     bend goes smoothly from 1 to -1 when the elbow swaps side: the limb is then seen a little shorter, never longer. */
  function ik(ax, ay, tx, ty, l1, l2, bend) {
    let dx = tx - ax, dy = ty - ay, d = Math.hypot(dx, dy) || 1e-6;
    const max = (l1 + l2) * 0.995, min = Math.abs(l1 - l2) + 2;
    if (d > max || d < min) { const k = clamp(d, min, max) / d; dx *= k; dy *= k; d = Math.hypot(dx, dy); }
    const a = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)), g = Math.atan2(dy, dx) - a * bend;
    return { mx: ax + Math.cos(g) * l1, my: ay + Math.sin(g) * l1, x: ax + dx, y: ay + dy };
  }

  const BODY = { hip: 268, torso: 176, neck: 26, head: 84, shoulder: 74, hipw: 30, arm1: 92, arm2: 88, leg1: 130, leg2: 126 };

  /* brow [height, tilt], lid (1 = open, >1 wide, 0 shut), smile -1..1, extra mouth opening, eye size */
  const MOODS = {
    neutral:   { by: 0,   bt: 0,    lid: 1,    smile: 0.25, open: 0,    wide: 0,    eye: 1,    cheek: 0 },
    happy:     { by: -5,  bt: 0.05, lid: 0.9,  smile: 0.95, open: 0.16, wide: 0.25, eye: 1,    cheek: 1 },
    laugh:     { by: -8,  bt: 0.05, lid: 0.1,  smile: 1,    open: 0.62, wide: 0.35, eye: 1,    cheek: 1 },
    surprised: { by: -19, bt: 0.1,  lid: 1.12, smile: 0,    open: 0.5,  wide: -0.5, eye: 1.08, cheek: 0 },
    shocked:   { by: -23, bt: 0.28, lid: 1.18, smile: -0.25, open: 0.85, wide: -0.3, eye: 1.14, cheek: 0 },
    worried:   { by: -7,  bt: 0.55, lid: 0.95, smile: -0.5, open: 0,    wide: -0.1, eye: 1,    cheek: 0 },
    sad:       { by: -1,  bt: 0.62, lid: 0.68, smile: -0.8, open: 0,    wide: -0.2, eye: 1,    cheek: 0 },
    angry:     { by: 9,   bt: -0.6, lid: 0.8,  smile: -0.6, open: 0,    wide: 0.1,  eye: 1,    cheek: 0 },
    thinking:  { by: -5,  bt: -0.1, lid: 0.85, smile: -0.1, open: 0,    wide: -0.35, eye: 1,   cheek: 0, skew: 9 },
    confident: { by: -2,  bt: -0.18, lid: 0.8, smile: 0.7,  open: 0,    wide: 0.15, eye: 1,    cheek: 0.4, skew: 4 },
    tired:     { by: 3,   bt: 0.3,  lid: 0.45, smile: -0.25, open: 0,   wide: 0,    eye: 1,    cheek: 0 },
  };
  /* mouth shapes: [opening 0..1, width -1..1, roundness 0..1, teeth on lip 0..1]. Codes are written by scripts/lipsync.py */
  const VISEMES = { _: [0, 0, 0, 0], m: [0, 0.02, 0, 0], a: [0.85, 0.05, 0, 0], e: [0.42, 0.5, 0, 0], i: [0.22, 0.75, 0, 0], o: [0.52, -0.55, 0.9, 0], u: [0.26, -0.8, 1, 0], f: [0.12, 0.1, 0, 1], s: [0.13, 0.4, 0, 0], l: [0.34, 0.15, 0, 0], k: [0.38, 0, 0, 0] };

  /* lips: [[time, code], ...] sorted. Neighbouring shapes are blended over about 70 ms, a little before the sound. */
  function lipsAt(lips, t) {
    const out = [0, 0, 0, 0]; if (!lips || !lips.length) return out;
    const LEAD = 0.035, B = 0.07; t += LEAD;
    let lo = 0, hi = lips.length; while (lo < hi) { const m = (lo + hi) >> 1; if (lips[m][0] <= t) lo = m + 1; else hi = m; }
    const i = lo - 1, cur = i >= 0 ? VISEMES[lips[i][1]] || VISEMES._ : VISEMES._, prev = i >= 1 ? VISEMES[lips[i - 1][1]] || VISEMES._ : VISEMES._;
    const p = i >= 0 ? smooth((t - lips[i][0]) / B) : 1, g = i >= 0 ? lips[i][2] ?? 1 : 1, gp = i >= 1 ? lips[i - 1][2] ?? 1 : 1;
    for (let k = 0; k < 4; k++) out[k] = lerp(prev[k] * (k ? 1 : gp), cur[k] * (k ? 1 : g), p);
    return out;
  }

  function actor(spec = {}, script) {
    const B = { ...BODY, ...(spec.body || {}) }, S = spec.scale || 1, seed = spec.seed || 1;
    const C = {
      yaw: new Channel(0, 2.6, 0.72), pitch: new Channel(0, 2.8, 0.7), tilt: new Channel(0, 2.4, 0.6), turn: new Channel(0, 2, 0.85),
      ex: new Channel(0, 7, 0.9), ey: new Channel(0, 7, 0.9), lean: new Channel(0, 2.2, 0.6), sq: new Channel(0, 4.5, 0.42), crouch: new Channel(0, 3.2, 0.7),
      by: new Channel(0, 4.5, 0.65), bt: new Channel(0, 4.5, 0.7), skew: new Channel(0, 4, 0.7), lid: new Channel(1, 6, 0.85), smile: new Channel(0.25, 4, 0.8), open: new Channel(0, 5, 0.75), wide: new Channel(0, 5, 0.8), eye: new Channel(1, 5, 0.6), cheek: new Channel(0, 3, 1),
      rx: new Channel(0, 3, 0.68), ry: new Channel(0, 3.3, 0.68), rk: new Channel(0, 3.2, 0.9), lx: new Channel(0, 3, 0.68), ly: new Channel(0, 3.3, 0.68), lk: new Channel(0, 3.2, 0.9), alpha: new Channel(spec.hidden ? 0 : 1, 5, 1), size: new Channel(spec.hidden ? 0 : 1, 3.2, 0.6),
    };
    const walks = [], hops = [], blinks = [], hands = { r: [[-1, "relaxed"]], l: [[-1, "relaxed"]] }, holds = [], talks = [], shakes = [];
    let lips = spec.lips || null, xNow = spec.x || 0;
    const applyMood = (t, name) => { const m = MOODS[name]; if (!m) throw new Error("unknown mood: " + name + " (" + Object.keys(MOODS).join(", ") + ")"); for (const k of ["by", "bt", "lid", "smile", "open", "wide", "eye", "cheek"]) C[k].to(t, m[k]); C.skew.to(t, m.skew || 0); };
    applyMood(-9, spec.mood || "neutral");
    /* a hand target is given from the shoulder line centre: +x is the viewer's right, -y is up */
    const reach = (side, t, x, y, pose, o = {}) => { C[side + "y"].to(t, y, o); C[side + "x"].to(t + 0.03, x, o); C[side + "k"].to(t, 1, { f: o.f || 3.2, z: 0.9 }); if (pose) hands[side].push([t + 0.06, pose]); };
    const sgn = (side) => (side === "r" ? 1 : -1);

    const A = {
      /* eyes first, then the head, then the body: this small delay is what makes a look feel alive */
      look(t, x, y = 0) { C.ex.to(t, clamp(x, -1, 1)); C.ey.to(t, clamp(y, -1, 1)); return A; },
      face(t, x, y = 0) { A.look(t, x * 0.8, y * 0.8); C.yaw.to(t + 0.09, clamp(x, -1, 1)); C.pitch.to(t + 0.09, clamp(y, -1, 1)); C.turn.to(t + 0.16, clamp(x * 0.35, -1, 1)); A.look(t + 0.5, x * 0.35, y * 0.35); blinks.push(t + 0.05); return A; },
      mood(t, name) { applyMood(t, name); return A; },
      tilt(t, v) { C.tilt.to(t, v); return A; },
      lean(t, v) { C.lean.to(t, v); return A; },
      blink(t) { blinks.push(t); return A; },
      nod(t, n = 2) { const b = C.pitch.target(t); for (let i = 0; i < n; i++) { C.pitch.to(t + i * 0.3, b + 0.55, { f: 4 }); C.pitch.to(t + i * 0.3 + 0.15, b, { f: 4 }); } return A; },
      no(t, n = 2) { const b = C.yaw.target(t); for (let i = 0; i < n; i++) { C.yaw.to(t + i * 0.32, b - 0.45, { f: 3.8 }); C.yaw.to(t + i * 0.32 + 0.16, b + 0.45, { f: 3.8 }); } C.yaw.to(t + n * 0.32, b); return A; },
      hand(side, t, x, y, pose = "relaxed", o) { reach(side, t, x, y, pose, o); return A; },
      drop(side, t) { C[side + "k"].to(t, 0); hands[side].push([t + 0.08, "relaxed"]); return A; },
      point(side, t, dx = 1, dy = -0.3) { const d = Math.hypot(dx, dy) || 1, r = (B.arm1 + B.arm2) * 0.95; C.lean.to(t, dx * 0.03); reach(side, t, sgn(side) * B.shoulder + (dx / d) * r, 12 + (dy / d) * r, "point", { f: 3.4 }); return A; },
      wave(side, t, until = t + 1.6) { const x = sgn(side) * (B.shoulder + 72), y = -104; C[side + "x"].to(t - 0.1, sgn(side) * (B.shoulder + 120), { f: 4 }); reach(side, t, x, y, "open"); let i = 0; for (let s = t + 0.3; s < until - 0.1; s += 0.2, i++) C[side + "x"].to(s, x + (i % 2 ? -26 : 26), { f: 3.6, z: 0.8 }); return A.drop(side, until); },
      thumb(side, t) { reach(side, t, sgn(side) * (B.shoulder + 52), 44, "thumb", { f: 3.8, z: 0.5 }); return A; },
      explain(side, t, until) { /* open hand that beats gently while talking */ const x = sgn(side) * (B.shoulder + 48), y = 58; reach(side, t, x, y, "open"); let i = 0; for (let s = t + 0.45; s < until - 0.25; s += 0.5 + 0.18 * hash(seed + i), i++) { C[side + "y"].to(s, y + (i % 2 ? 10 : -18), { f: 2.6, z: 0.7 }); C[side + "x"].to(s + 0.03, x + (i % 2 ? -8 : 12), { f: 2.6, z: 0.7 }); } return A.drop(side, until); },
      think(side, t) { A.mood(t, "thinking").look(t, -sgn(side) * 0.6, -0.7); C.tilt.to(t + 0.1, -sgn(side) * 0.1); reach(side, t, sgn(side) * 22, 16, "fist"); return A; },
      head_in_hands(t) { A.mood(t, "worried"); C.pitch.to(t + 0.1, 0.5); reach("r", t, 82, -112, "open"); reach("l", t + 0.04, -82, -112, "open"); return A; },
      cheer(t) { A.mood(t, "laugh"); reach("r", t, B.shoulder + 70, -128, "fist", { f: 2.1, z: 0.6 }); reach("l", t + 0.05, -B.shoulder - 70, -128, "fist", { f: 2.1, z: 0.6 }); return A.hop(t + 0.1, 70); },
      hold(side, t, until, fn) { /* hand stays on a moving world point fn(t) -> [x, y] */ holds.push([side, t, until, fn]); hands[side].push([t, "hold"]); hands[side].push([until, "relaxed"]); return A; },
      grip(side, t, pose) { hands[side].push([t, pose]); return A; },
      hop(t, h = 60, d = 0.42) { C.crouch.to(t - 0.2, 0.35, { f: 4.5 }); C.crouch.to(t, 0, { f: 7 }); hops.push([t, d, h]); C.sq.to(t, -0.07); C.sq.to(t + d, 0.1, { f: 7 }); C.sq.to(t + d + 0.07, 0); return A; },
      startle(t) { A.mood(t, "shocked"); C.crouch.to(t - 0.06, 0.15, { f: 7 }); C.crouch.to(t + 0.03, 0); C.sq.to(t, -0.08, { f: 6 }); C.sq.to(t + 0.16, 0); C.lean.to(t, -0.06, { f: 5 }); C.lean.to(t + 0.5, 0); return A; },
      shake(t, until, a = 3) { shakes.push([t, until, a]); return A; },
      /* go to x. The feet stay planted while the body passes over them. run: true adds a flight phase. */
      walk(t, until, x, o = {}) { const from = xNow, dir = Math.sign(x - from) || 1; walks.push({ t0: t, t1: until, a: from, b: x, run: !!o.run }); xNow = x; C.turn.to(t - 0.12, dir); C.yaw.to(t - 0.16, dir * 0.75); C.ex.to(t - 0.22, dir * 0.6); C.lean.to(t, dir * (o.run ? 0.14 : 0.035)); C.lean.to(until - 0.1, 0); C.turn.to(until + 0.02, 0); C.yaw.to(until, 0); C.ex.to(until - 0.06, 0); return A; },
      enter(t) { C.alpha.to(t, 1, { f: 9 }); C.size.to(t, 1); return A; },
      leave(t) { C.size.to(t, 0, { f: 3.4, z: 1 }); C.alpha.to(t + 0.12, 0, { f: 9 }); return A; },
      say(list, from, until) { lips = lips ? lips.concat(list).sort((a, b) => a[0] - b[0]) : list; if (until) talks.push([from, until]); return A; },
      key(name, t, v, o) { if (!C[name]) throw new Error("unknown channel: " + name); C[name].to(t, v, o); return A; },
    };
    if (script) script(A);

    /* ---------- where the feet are ---------- */
    const stride = (w) => (w.run ? 250 : 138) * S;
    for (const w of walks) { const dist = Math.abs(w.b - w.a), dur = w.t1 - w.t0; w.n = Math.max(2, Math.round(dist / stride(w))); w.step = dist / w.n; w.dir = Math.sign(w.b - w.a) || 1; w.dt = dur / w.n; }
    const ease = (p) => { const e = 0.12; p = clamp(p); return (p < e ? (p * p) / (2 * e) : p > 1 - e ? 1 - e - (1 - p) * (1 - p) / (2 * e) + 0 : p - e / 2) / (1 - e); }; // steady speed, soft start and stop
    function walkAt(t) {
      let x = spec.x || 0, on = null;
      for (const w of walks) { if (t >= w.t1) x = w.b; else if (t >= w.t0) { on = w; x = lerp(w.a, w.b, ease((t - w.t0) / (w.t1 - w.t0))); } }
      return { x, w: on };
    }
    const CLOSE = 0.34; /* after the body stops, the back foot still has to step home */
    function feet(t, x, w, side) {
      const home = side * B.hipw * S * 0.92; let after = 0;
      if (!w) for (const v of walks) if (t >= v.t1 && t < v.t1 + CLOSE) { w = v; after = ((t - v.t1) / CLOSE) * 1.1; }
      if (!w) return { x: x + home, y: 0, roll: 0 };
      // feet swap: swing i moves foot (i even = leading side) from its last print to one step ahead of the body
      const lead = side === w.dir ? 0 : 1, p = ease((t - w.t0) / (w.t1 - w.t0)) * w.n + after, sw = w.run ? 0.72 : 0.56; let last = w.a + home, res = null;
      for (let i = lead; i <= w.n; i += 2) {
        const land = i >= w.n - 1 ? w.b + home : w.a + w.dir * w.step * (i + 1.46) + home * 0.3, a = i + 0.5 - sw, b = i + 0.5 + sw - (w.run ? 0.1 : 0.06);
        if (p < a) break;
        if (p < b) { const q = (p - a) / (b - a), e = smooth(q); res = { x: lerp(last, land, e), y: -Math.sin(Math.PI * Math.pow(q, 0.85)) * (w.run ? 74 : 26) * S, roll: w.dir * (q < 0.5 ? 0.75 * Math.sin(q * 2 * Math.PI) : -0.35 * Math.sin((q - 0.5) * 2 * Math.PI)) }; break; }
        last = land;
      }
      return res || { x: last, y: 0, roll: 0 };
    }
    const openTimes = []; for (let i = 0, t = 1.2 + 1.5 * hash(seed * 3.3); t < 600; t += 2.1 + 2.4 * hash(seed + ++i * 1.7)) openTimes.push(t);
    function lidAt(t) { let m = 1; for (const list of [blinks, openTimes]) for (const b of list) { const q = (t - b) / 0.17; if (q > 0 && q < 1) m = Math.min(m, Math.abs(q - 0.45) / (q < 0.45 ? 0.45 : 0.55)); } return m; }

    function pose(t) {
      const c = {}; for (const k in C) c[k] = C[k].at(t);
      const { x, w } = walkAt(t), L = lipsAt(lips, t), calm = w ? 0 : 1, br = Math.sin(t * 1.9 + seed), talk = L[0];
      let hop = 0; for (const [s, d, h] of hops) { const q = (t - s) / d; if (q > 0 && q < 1) hop += 4 * q * (1 - q) * h; }
      let fr = feet(t, x, w, 1), fl = feet(t, x, w, -1);
      let bob = 0; if (w) { const p = ease((t - w.t0) / (w.t1 - w.t0)) * w.n, k = smooth((t - w.t0) / 0.2) * smooth((w.t1 - t) / 0.2); bob = (w.run ? Math.abs(Math.sin(Math.PI * p)) * 26 - 8 : Math.abs(Math.sin(Math.PI * p)) * 8 - 5) * k; }
      for (const [a, b, amp] of shakes) if (t > a && t < b) c.tilt += Math.sin(t * 55) * amp * 0.01;
      const flip = hop * S; fr = { ...fr, y: fr.y - flip }; fl = { ...fl, y: fl.y - flip };
      const hipY = -(B.hip * (1 - 0.34 * clamp(c.crouch, 0, 1)) + bob + 1.2 * br * calm) * S - flip;
      // at mid-stride a straight leg cannot reach the ground print, so the hip sinks just enough
      const legMax = (B.leg1 + B.leg2) * 0.992 * S, need = (f, sx) => { const dx = Math.abs(f.x - (x + sx * B.hipw * S * (1 - 0.6 * Math.abs(c.turn)))); return -Math.sqrt(Math.max(0, legMax * legMax - dx * dx)) + f.y - 14 * S; };
      const hy = Math.max(hipY, need(fr, 1), need(fl, -1));
      const sq = c.sq, lean = c.lean, cos = Math.cos(lean), sin = Math.sin(lean), up = B.torso * (1 - sq) * S + 1.6 * br * S * calm;
      const chest = { x: x + sin * up, y: hy - cos * up }, sw = B.shoulder * S * (1 + sq * 0.6) * (1 - 0.34 * Math.abs(c.turn));
      const at = (dx, dy) => [chest.x + dx * cos - dy * sin, chest.y + dx * sin + dy * cos];
      const arm = (side, n) => {
        const [sx, sy] = at(n * sw, 16 * S), l1 = B.arm1 * S, l2 = B.arm2 * S, k = clamp(c[side + "k"], 0, 1.15);
        let hx = n * (B.shoulder + 17) + 2 * Math.sin(t * 1.3 + n), hyy = (B.arm1 + B.arm2) * 1.062 + 1.5 * br; // hanging at the thigh
        if (w) { const p = ease((t - w.t0) / (w.t1 - w.t0)) * w.n, a = Math.sin(Math.PI * (p + (n === w.dir ? 1 : 0))), q = smooth((t - w.t0) / 0.3) * smooth((w.t1 - t) / 0.3); hx = lerp(hx, n * B.shoulder * 0.62 + a * (w.run ? 92 : 62) + (w.run ? 30 * w.dir : 0), q); hyy = lerp(hyy, (B.arm1 + B.arm2) * ((w.run ? 0.53 : 0.98) - Math.abs(a) * (w.run ? 0.19 : 0.08)), q); }
        hx = lerp(hx, c[side + "x"], k); hyy = lerp(hyy, c[side + "y"] + (talk ? -3 * talk : 0), k);
        let [tx, ty] = at(hx * S, hyy * S); let held = false;
        for (const [hs, a, b, fn] of holds) if (hs === side && t > a - 0.25 && t < b + 0.25) { const q = smooth((t - a + 0.25) / 0.25) * smooth((b + 0.25 - t) / 0.25), h = fn(t); tx = lerp(tx, h[0], q); ty = lerp(ty, h[1], q); held = q > 0.5; }
        // the elbow points out and down; behind the body while walking; beside the ribs when the hand is near the face
        const d = Math.hypot(tx - sx, ty - sy) || 1, out = (n * (tx - sx)) / d, high = (sy - ty) / d, q = w ? smooth((t - w.t0) / 0.3) * smooth((w.t1 - t) / 0.3) : 0;
        const e = ik(sx, sy, tx, ty, l1, l2, lerp(n * (1 - 2 * smooth((out * 0.9 + high * 0.75 + 0.02) / 0.22)), w ? w.dir : 0, q)); let gp = "relaxed", gq = "relaxed", gm = 1; for (const [s, g] of hands[side]) if (t >= s && g !== gp) { gq = gp; gp = g; gm = smooth((t - s) / 0.16); }
        return { sx, sy, ex: e.mx, ey: e.my, hx: e.x, hy: e.y, pose: gp, from: gq, mix: gm, held, far: Math.hypot(tx - e.x, ty - e.y) };
      };
      const leg = (f, n) => { const hx = x + n * B.hipw * S * (1 - 0.6 * Math.abs(c.turn)), e = ik(hx, hy, f.x, f.y - 14 * S, B.leg1 * S, B.leg2 * S, lerp(n * 0.55, Math.sign(c.turn), smooth((Math.abs(c.turn) - 0.1) / 0.3))); return { hx, hy, kx: e.mx, ky: e.my, fx: e.x, fy: e.y + 14 * S, roll: f.roll, far: Math.hypot(f.x - e.x, f.y - 14 * S - e.y) }; };
      const head = at(0, -(B.neck + B.head * 0.86) * S), nodTalk = talk * 0.05;
      return {
        t, S, B, x, turn: c.turn, lean, sq, alpha: clamp(c.alpha), size: Math.max(0, c.size), walking: !!w, hip: { x, y: hy }, chest, shoulder: sw, neck: at(0, 0),
        head: { x: head[0] + c.yaw * 9 * S, y: head[1] + (c.pitch * 7 - talk * 2.5 + 1.2 * br * calm) * S, rot: lean * 0.5 + c.tilt + 0.012 * Math.sin(t * 0.9 + seed) * calm + nodTalk * 0.3, yaw: clamp(c.yaw, -1.05, 1.05), pitch: clamp(c.pitch + nodTalk, -1.05, 1.05) },
        eyes: { x: clamp(c.ex + 0.06 * Math.sin(t * 0.7 + seed * 2), -1, 1), y: clamp(c.ey, -1, 1), lid: clamp(c.lid, 0, 1.25) * lidAt(t), size: c.eye },
        brow: { y: c.by - talk * 2, tilt: c.bt, skew: c.skew }, cheek: clamp(c.cheek),
        mouth: { open: clamp(Math.max(L[0], c.open * (1 - Math.min(1, L[0] * 2))), 0, 1), wide: clamp(c.wide + L[1], -1, 1), round: clamp(L[2]), bite: clamp(L[3]), smile: clamp(c.smile, -1, 1) },
        armR: arm("r", 1), armL: arm("l", -1), legR: leg(fr, 1), legL: leg(fl, -1), ground: -flip,
      };
    }

    /* numbers that must never change or break. Used by tests and scripts/rig_audit.mjs */
    function audit(from, to, fps = 30) {
      const out = []; let prev = null; const len = (a, b, c, d) => Math.hypot(a - c, b - d);
      for (let i = 0; i <= Math.round((to - from) * fps); i++) {
        const t = from + i / fps, p = pose(t), bad = (kind, v) => out.push({ t: +t.toFixed(3), kind, value: +v.toFixed(2) });
        for (const k of ["armR", "armL"]) { const a = p[k], e1 = Math.abs(len(a.sx, a.sy, a.ex, a.ey) - B.arm1 * S), e2 = len(a.ex, a.ey, a.hx, a.hy) - B.arm2 * S; if (e1 > 0.6 || e2 > 0.6) bad(k + " length", Math.max(e1, e2)); if (a.held && a.far > 14 * S) bad(k + " cannot reach what it holds", a.far); }
        for (const k of ["legR", "legL"]) { const g = p[k], e1 = Math.abs(len(g.hx, g.hy, g.kx, g.ky) - B.leg1 * S), e2 = len(g.kx, g.ky, g.fx, g.fy - 14 * S) - B.leg2 * S; if (e1 > 0.6 || e2 > 0.6) bad(k + " length", Math.max(e1, e2)); if (g.far > 9 * S) bad(k + " off its print", g.far); }
        if (prev) { for (const k of ["armR", "armL"]) { const d = len(p[k].hx, p[k].hy, prev[k].hx, prev[k].hy); if (d > 95 * S * (30 / fps)) bad(k + " jumps", d); } const d = len(p.head.x, p.head.y, prev.head.x, prev.head.y); if (d > 60 * S * (30 / fps)) bad("head jumps", d);
          for (const [k, n] of [["legR", 1], ["legL", -1]]) { const a = prev[k], b = p[k]; if (Math.abs(a.fx - b.fx) > 130 * S * (30 / fps)) bad(k + " jumps", Math.abs(a.fx - b.fx)); if (a.fy > -2.5 * S + p.ground && b.fy > -2.5 * S + p.ground && p.ground === 0 && Math.abs(a.fx - b.fx) > 7 * S) bad(k + " slides on the ground", Math.abs(a.fx - b.fx)); } }
        for (const v of [p.head.x, p.head.y, p.armR.hx, p.armL.hy, p.mouth.open]) if (!Number.isFinite(v)) bad("not a number", 0);
        prev = p;
      }
      return out;
    }
    return { pose, audit, spec, seed, hand: (t, side) => { const a = pose(t)[side === "r" ? "armR" : "armL"]; return [a.hx, a.hy]; } };
  }

  const api = { actor, spring, Channel, ik, MOODS, VISEMES, lipsAt, BODY, clamp, lerp, smooth, hash };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.Harakah = Object.assign(root.Harakah || {}, api);
})(typeof window !== "undefined" ? window : globalThis);
