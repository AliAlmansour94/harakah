/* Harakah cutout: moves a layered SVG character with the same actor (engine/actor.js).
   Use it when the client already has a character. The drawing is never changed, only its parts turn at their joints,
   so the identity cannot drift.

   The SVG needs one group per part. Each joint group has data-pivot="x y" and its parts hang inside it:
     torso > arm_R_upper > arm_R_fore > hand_R   (and _L), leg_R > foot_R (and _L), head > eyes, brows, mouth
   R and L in ids are the sides the FILE uses; map.sides says which one is on the viewer's right.
   One flat PNG cannot do this. Its parts must be separated first: see references/characters.md.

   const c = Harakah.cutout(svgElement, map);  c.draw(actor, t)            map: see MAP below, any key can be replaced */
(function (root) {
  "use strict";
  const H = root.Harakah, { clamp, lerp } = H, deg = 180 / Math.PI;
  const MAP = {
    right: "L", left: "R", body: "torso", head: "head", arm: "arm_*_upper", fore: "arm_*_fore", hand: "hand_*", leg: "leg_*", foot: "foot_*",
    hands: { relaxed: "hand_*_relaxed", fist: "hand_*_fist", open: "hand_*_open", thumb: "hand_*_thumbsUp", hold: "hand_*_grab", point: "hand_*_point" },
    eyes: { shut: "eyes_closed", half: "eyes_half", open: "eyes_open", wide: "eyes_wide", shock: "eyes_shock", happy: "eyes_happy" },
    brows: { neutral: "brows_neutral", happy: "brows_happy", up: "brows_raised", worried: "brows_worried", sad: "brows_sad", down: "brows_focused" },
    mouths: { smile: "mouth_smile", grin: "mouth_grin", o: "mouth_o", big: "mouth_bigO", flat: "mouth_flat", frown: "mouth_frown", a: "mouth_talkA", e: "mouth_talkE", teeth: "mouth_grimace" },
    face: [], /* ids that slide a little when the head turns, such as eyes, nose, mouth */
    pupils: [], /* ids that follow the look direction */
  };
  function cutout(svg, map = {}) {
    const M = { ...MAP, ...map }, miss = [], cache = {};
    const el = (id) => (id in cache ? cache[id] : (cache[id] = svg.querySelector("#" + CSS.escape(id))));
    const need = (id) => { const e = el(id); if (!e) miss.push(id); return e; };
    const name = (pat, side) => pat.replace("*", side);
    const base = new Map(); /* the pose as drawn: every move is added to it, so the resting drawing stays exact */
    const piv = (e) => (e.getAttribute("data-pivot") || "0 0").split(/[ ,]+/).map(Number);
    const keep = (e) => { if (!base.has(e)) base.set(e, e.getAttribute("transform") || ""); return base.get(e); };
    const local = (e) => /translate\(/.test(keep(e)); /* joint already moved to its own origin */
    const turn = (e, d, dx = 0, dy = 0) => { if (!e) return; const [x, y] = piv(e), b = keep(e); e.setAttribute("transform", local(e) ? `translate(${dx} ${dy}) ${b} rotate(${d.toFixed(3)})` : `${b} translate(${dx} ${dy}) rotate(${d.toFixed(3)} ${x} ${y})`); };
    const drawn = (e) => { const m = /rotate\(\s*(-?[\d.]+)/.exec(keep(e)); return m ? +m[1] : 0; };
    const only = (set, key, side = "") => { let k = key; if (!set[k] || !el(name(set[k], side))) return; for (const n in set) { const e = el(name(set[n], side)); if (e) e.style.display = n === k ? "inline" : "none"; } };
    for (const s of ["L", "R"]) for (const k of ["arm", "fore", "hand", "leg"]) need(name(M[k], s)); need(M.head); need(M.body);
    if (miss.length) throw new Error("the SVG has no group named: " + miss.join(", ") + ". Rename the groups or pass a map.");
    const up = el(name(M.arm, M.right)), fo = el(name(M.fore, M.right)), ha = el(name(M.hand, M.right)), foot = el(name(M.foot, M.right)), lg = el(name(M.leg, M.right));
    const l1 = Math.hypot(...piv(fo)), l2 = Math.hypot(...piv(ha)), legLen = foot ? Math.hypot(...piv(foot)) : 440;
    function draw(who, t) {
      const p = who.pose(t), B = p.B, S = p.S, k = (l1 + l2) / ((B.arm1 + B.arm2) * S);
      const lean = p.lean * deg; turn(el(M.body), lean * 0.6);
      svg.style.transform = `translate(${p.x}px, ${p.ground + (p.hip.y - p.ground + B.hip * S) * 0.5}px) scale(${1 + p.sq * 0.5}, ${1 - p.sq * 0.5}) scale(${p.size})`; svg.style.transformOrigin = "50% 100%"; svg.style.opacity = p.alpha;
      for (const [s, n, a, g] of [[M.right, 1, p.armR, p.legR], [M.left, -1, p.armL, p.legL]]) {
        /* same target, solved again with the lengths of this drawing, so hands land where the actor asked */
        const e = H.ik(0, 0, (a.hx - a.sx) * k, (a.hy - a.sy) * k, l1, l2, H.lerp(-1, 1, clamp((n * ((a.ex - a.sx) * (a.hy - a.sy) - (a.ey - a.sy) * (a.hx - a.sx)) * n) / (4000 * S * S) + 0.5)));
        const A = Math.atan2(e.my, e.mx) * deg - 90, F = Math.atan2(e.y - e.my, e.x - e.mx) * deg - 90, U = el(name(M.arm, s)), O = el(name(M.fore, s)), T = el(name(M.hand, s));
        turn(U, A - drawn(U) - lean * 0.6); turn(O, F - A - drawn(O)); turn(T, a.pose === "thumb" ? -F * 0.8 * a.mix : 0); only(M.hands, a.pose, s);
        const L = el(name(M.leg, s)), hip = Math.atan2(g.fy - 14 * S - g.hy, g.fx - g.hx) * deg - 90, lift = clamp((p.ground - g.fy) / (90 * S)); turn(L, hip * 0.8, 0, -lift * legLen * 0.16); const f = el(name(M.foot, s)); if (f) turn(f, -hip * 0.8 + (g.roll || 0) * 30);
      }
      const h = p.head; turn(el(M.head), (h.rot - p.lean * 0.6) * deg + h.yaw * 2, h.yaw * 5, h.pitch * 6);
      for (const id of M.face) { const e = el(id); if (e) e.setAttribute("transform", `translate(${(h.yaw * 15).toFixed(2)} ${(h.pitch * 9).toFixed(2)}) ` + keep(e)); }
      for (const id of M.pupils) { const e = el(id); if (e) e.setAttribute("transform", `translate(${(p.eyes.x * 7).toFixed(2)} ${(p.eyes.y * 6).toFixed(2)}) ` + keep(e)); }
      const lid = p.eyes.lid, m = p.mouth, br = p.brow; only(M.eyes, lid < 0.22 ? (m.smile > 0.8 ? "happy" : "shut") : lid < 0.72 ? "half" : p.eyes.size > 1.1 ? "shock" : p.eyes.size > 1.05 ? "wide" : "open");
      only(M.brows, br.y < -13 ? "up" : br.tilt > 0.58 ? "sad" : br.tilt > 0.35 ? "worried" : br.tilt < -0.3 ? "down" : br.y < -3.5 ? "happy" : "neutral");
      only(M.mouths, m.bite > 0.5 ? "teeth" : m.round > 0.45 ? (m.open > 0.6 ? "big" : "o") : m.open > 0.6 ? (m.smile > 0.7 ? "grin" : "a") : m.open > 0.1 ? "e" : m.smile > 0.15 ? "smile" : m.smile < -0.35 ? "frown" : "flat");
      return p;
    }
    return { draw, ids: [...svg.querySelectorAll("[data-pivot]")].map((e) => e.id) };
  }
  root.Harakah.cutout = cutout;
})(window);
