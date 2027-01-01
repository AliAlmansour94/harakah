/* The film: one timeline. Text and scene changes use engine/motion.js, the canvas under them is painted for every t. */
const F = window.FILM, css = getComputedStyle(document.documentElement), v = (n) => css.getPropertyValue("--" + n).trim();
const colors = { ink: v("ink"), main: v("main"), accent: v("accent"), paper: v("paper") }, soft = v("soft");
const tl = gsap.timeline({ paused: true }), m = Harakah.motion(tl, { width: F.width, height: F.height, duration: F.duration, colors });
const [s1, s2, s3] = F.scenes;

m.scene("#s1", s1.start, s1.end, { out: "wipe" }).scene("#s2", s2.start, s2.end, { out: "slats" }).scene("#s3", s3.start, s3.end);
m.say("#s1 h1", [0, 0.25, 0.55], { how: "rise" }).mark("#s1 mark", 0.9).say("#s1 .sub", 1.1, { how: "focus" }).drift("#s1 .box", 0, 4, "in");
m.count("#n", 4.5, 73, { suffix: "٪", d: 1.2 }).say("#s2 .sub", 5.2, { how: "slide" }).drift("#s2 .box", 4, 8, "up");
m.say("#s3 h1", 8.3, { how: "swing" });

Harakah.paint(tl, document.getElementById("stage"), F.duration, (c, t) => {
  if (t < s1.end) Harakah.ground(c, "rays", t, { base: colors.paper, soft });
  else if (t < s2.end) Harakah.ground(c, "dots", t, { base: colors.paper, soft });
  else { Harakah.ground(c, "waves", t, { base: colors.paper, soft, soft2: "#d5dbe8" }); Harakah.drawHuman(c, CAST.sami, t, null, { y: 1500 }); }
});
window.__timelines = window.__timelines || {};
window.__timelines["main"] = tl;
