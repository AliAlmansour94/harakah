/* Tests the people of a studio project without a browser: every joint, every frame.
   node rig_audit.mjs <project> [--json]
   Finds: limbs that change length, feet that slide or miss the ground, hands that jump or cannot reach what they hold,
   a mouth with no lip data while the person "says" something, and a person who stands still for too long. */
import fs from "node:fs"; import path from "node:path"; import vm from "node:vm";
const dir = process.argv[2], json = process.argv.includes("--json"); if (!dir) { console.error("give the project folder"); process.exit(2); }
const win = {}; win.window = win; const ctx = vm.createContext(Object.assign(win, { console, Math, CSS: {}, document: undefined }));
for (const f of ["film-data.js", ...fs.readdirSync(dir).filter((n) => /^lips.*\.js$/.test(n)), "engine/actor.js", "engine/human.js", "cast.js"]) { const p = path.join(dir, f); if (fs.existsSync(p)) vm.runInContext(fs.readFileSync(p, "utf8"), ctx, { filename: f }); else { console.error("missing " + p); process.exit(2); } }
const F = ctx.FILM, out = [];
for (const [name, who] of Object.entries(ctx.CAST || {})) {
  const scenes = F.scenes.filter((s) => !s.cast || s.cast.includes(name)), at = (t) => F.scenes.find((s) => t >= s.start && t < s.end)?.id || "";
  const raw = who.audit(0, F.duration, 30), seen = new Map();
  for (const r of raw) { const last = seen.get(r.kind); if (last && r.t - last.end < 0.2) { last.end = r.t; last.value = Math.max(last.value, r.value); } else { const g = { who: name, kind: r.kind, t: r.t, end: r.t, value: r.value, scene: at(r.t) }; seen.set(r.kind, g); out.push(g); } }
  let still = null; const S = who.spec.scale || 1; /* breathing and blinking alone are not acting */
  for (let t = 0; t + 0.5 <= F.duration; t += 0.25) { if (scenes.length !== F.scenes.length && !scenes.some((s) => t >= s.start && t < s.end)) { still = null; continue; } const a = who.pose(t), b = who.pose(t + 0.5); if (b.alpha < 0.1 || a.x < -60 || a.x > F.width + 60) { still = null; continue; }
    const d = (Math.abs(a.armR.hx - b.armR.hx) + Math.abs(a.armR.hy - b.armR.hy) + Math.abs(a.armL.hx - b.armL.hx) + Math.abs(a.armL.hy - b.armL.hy) + Math.abs(a.x - b.x)) / S + 60 * Math.abs(a.head.yaw - b.head.yaw) + 60 * Math.abs(a.head.pitch - b.head.pitch) + Math.abs(a.brow.y - b.brow.y) + 40 * Math.abs(a.mouth.open - b.mouth.open);
    if (d < 9) { still ??= t; if (t - still >= 2.5 && !out.some((o) => o.kind === "stands still" && o.t === still && o.who === name)) out.push({ who: name, kind: "stands still", t: still, end: t, value: 0, scene: at(still) }); else { const o = out.find((o) => o.kind === "stands still" && o.t === still && o.who === name); if (o) o.end = t; } } else still = null; }
}
if (json) console.log(JSON.stringify(out)); else { console.log(`${Object.keys(ctx.CAST || {}).length} people, ${Math.round(F.duration * 30)} frames each, ${out.length} findings`); for (const o of out) console.log(`${o.scene} ${o.t.toFixed(2)}-${o.end.toFixed(2)}s ${o.who}: ${o.kind} (${o.value})`); }
process.exit(out.some((o) => !/still/.test(o.kind)) ? 1 : 0);
