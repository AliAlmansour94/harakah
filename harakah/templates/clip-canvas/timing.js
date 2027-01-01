/* The one place for timing. The page and tools/audio.py both read it, so it must stay valid JSON after the "=".
   voice.cuts: [voice, from, to, at]  "from" and "to" are seconds in the voice file, "at" is seconds in the video.
   Cut only inside silences. Move whole phrases, never speed up and never cut inside a word.
   voice.slogan: when the saved slogan file starts (null = no slogan).
   fx: [time, effect, gain 0..1, pitch in Hz (optional)]  the effects are listed in tools/audio.py. */
window.TIMING = {
  "duration": 13.5,
  "voice": { "cuts": [], "slogan": null },
  "cues": { "person": 2.7, "table": 4.6, "page": 6.3, "end": 9.0 },
  "fx": [
    [0.42, "land", 0.8], [0.44, "ting", 0.5, 784],
    [1.5, "pop", 0.4, 420], [1.58, "pop", 0.4, 500], [1.66, "pop", 0.4, 580],
    [2.6, "whoosh", 0.7], [3.25, "land", 1], [3.5, "pop", 0.6, 440],
    [4.55, "whoosh", 0.7], [5.1, "pop", 0.7, 520],
    [6.25, "whoosh", 0.8], [6.9, "paper", 0.5], [7.25, "paper", 0.5], [7.6, "paper", 0.5], [8.0, "ting", 0.6, 1047],
    [8.9, "whoosh", 0.7], [9.7, "land", 0.7], [9.75, "ting", 0.5, 523], [9.83, "ting", 0.5, 784], [9.91, "ting", 0.5, 1047]
  ]
};
