/* Who appears and what they do. Only people here, no drawing, so scripts/rig_audit.mjs can test every joint without a browser.
   Actions: references/characters.md. Sides: "r" = the viewer's right. */
window.CAST = {
  sami: Harakah.person({ look: "youth", x: -160, scale: 1.25, seed: 3, lips: window.LIPS }, (a) => a
    .walk(7.6, 9.0, 470).mood(9.0, "happy").wave("r", 9.2, 10.4).explain("l", 10.5, 11.8)),
};
