# Video tab: animated mini-lectures

Each lecture's Video tab plays an animated, narrated mini-lecture drawn on a canvas, with synced voice-over and background music. **Lecture 9 (`content/lecture9/video/`) is the reference example**: copy its patterns.

```
lecture-video/engine.js           shared canvas engine: background, chapter header, subtitles, drawing helpers (window.ENGINE)
lecture-video/player.js           the site player (Video tab)
content/lectureN/video/
  script.json                     narration: chapters, scenes, beats (one subtitle line each); you write this
  scenes.js                       one draw() per scene; you write this
  timeline.js                     generated: start/duration of every beat
  narration.m4a, music.m4a        generated
tools/video/build_audio.py N      script.json -> TTS (macOS say) -> timeline.js + narration.m4a + music.m4a
tools/video/snap.mjs N ...        render stills (Node + Skia, same code as the site) into .cache/snaps/lectureN/
tools/video/sheets.sh N           tile the stills 2x2 into .cache/sheets/lectureN/ (read these to review)
tools/video/render_video.mjs N    optional MP4 into .cache/videoN/
```

Loop: edit `script.json` → `.venv/bin/python tools/video/build_audio.py N` → edit `scenes.js` → `node tools/video/snap.mjs N --beats && tools/video/sheets.sh N` → **look at every sheet** → fix → repeat. Finish with `node tools/validate.js N`.

## Length and pacing

- **Under 6:00** (`build_audio.py` prints the length; the validator enforces it). Keep it as short as the lecture allows: a light lecture may only need 2–4 minutes. Never pad.
- Roughly 150 words a minute of narration, plus the animation pauses.
- One concept per scene, 2–6 beats per scene, 1–2 sentences per beat (≤ 40 words, usually 10–25).

## script.json

```json
{
  "title": "Stream Processing", "voice": "Samantha", "rate": 200,
  "chapters": [ { "id": "intro", "title": "Why streams?", "color": "#38e1ff" }, ... ],
  "scenes": [
    { "id": "title", "chapter": "intro", "title": "Title",
      "beats": [ { "text": "Subtitle text.", "tts": "optional: how to say it (e.g. 'twelve oh seven' for 12:07)", "hold": 0.5 } ] }
  ]
}
```

- `id` must be a valid JS identifier (it becomes `SC.<id>`). The first scene is the title scene: `noHeader: true` in scenes.js.
- Chapter colours: pick from `#38e1ff` cyan, `#ff9a3c` orange, `#ffd166` gold, `#ff5fa2` pink, `#b388ff` violet, `#7cffb2` mint, `#5aa9ff` blue. Use 3–6 chapters. The music changes per chapter. An optional `"music"` (`intro|spark|time|flink|fault|wrap`) picks the arrangement; `fault` is calm, so use it for dense sections.
- `tts`: use it for anything `say` reads badly: clock times (`12:07` → "twelve oh seven"), symbols (`≥`, `→`, `×`), formulas (`r = M·r` → "r equals M times r"), acronyms it mangles (try them: HDFS, RDD, NoSQL "no sequel", SQL "sequel", IaaS "I-A-A-S", PaaS "pass", SaaS "sass", K-means), and code. The subtitle keeps `text`.
- `hold` adds seconds after a beat, when an animation needs time to finish. Use it sparingly.

## scenes.js

```js
(function () {
  'use strict';
  const SC = window.LV.def(9);          // your lecture number
  const E = window.ENGINE;
  const { C, clamp, lerp, ease, rnd, rgba, mixc } = E;

  SC.microbatch = {
    head: 'Spark chops the stream into {micro-batches}',   // headline; {…} is drawn in the chapter colour
    draw(c, S, E) {
      const a = S.at(0, 0.7);                              // fade in over 0.7 s from scene start
      E.panel(c, 940, 250, 560, 540, { a, tint: C.orange });
      E.txt(c, 'SPARK CLUSTER', 970, 290, { size: 20, w: 800, col: C.orange, ls: 3, a });
      const p = S.pw(1, 'deterministic', 0.6);            // 0→1 when the word "deterministic" is spoken in beat 1
      E.chip(c, 1220, 830, 'same input → same output', { col: C.orange, a: p });
    },
  };
})();
```

Every frame must be a **pure function of time** (`S.t`). Keep no state between frames, so seeking works. Derive everything (positions, counters, which items are visible) from `S.t` and the beat times.

### The scene clock `S`

| | |
| --- | --- |
| `S.t` | seconds since the scene started (`S.dur` = scene length, `S.T` = global time) |
| `S.b(k)` / `S.e(k)` | start / end (scene-local seconds) of beat k |
| `S.w(k, 'phrase')` | when `phrase` is spoken inside beat k (estimated from its position in the beat's `tts`/`text`). A phrase that isn't in the beat logs a warning (shown by snap.mjs): **fix every warning** |
| `S.p(k, d=0.8, off=0, ease)` | 0→1 progress starting at beat k (+off), over d seconds |
| `S.pw(k, 'phrase', d, off, ease)` | 0→1 progress starting when the phrase is spoken |
| `S.at(time, d, ease)` | 0→1 progress from a scene-local time |
| `S.f(k)` | fraction through beat k |
| `S.win(t1, t2, fade)` | 1 between t1 and t2, fading at both edges |
| `S.col` | the chapter colour |

Typical patterns: something appears on its beat (`a = S.p(2, 0.6)`). Something dims when the next idea starts (`a = S.p(1) * (1 - 0.6 * S.p(3))`). A pop-in uses `ease.back`. A move uses `lerp(x0, x1, ease.inOut(S.p(...)))`. A repeating motion uses `(S.t % period) / period`.

### Drawing helpers `E` (all coordinates in a 1920×1080 frame)

- **Text:**
  - `E.txt(c, str, x, y, { size, w, col, al: 'left|center|right', mono, a, glow, ls, grad: [cols] })` returns the width.
  - `E.rich(c, [[text, col, weight], …], x, y, { size, al, a })`
  - `E.para(c, str, x, y, maxW, { size, w, col, lh, a })` wraps text.
  - `E.measure(c, str, size, w, mono)`
- **Boxes:**
  - `E.panel(c, x, y, w, h, { tint, glow, glowA, a, r, fill, stroke, dash, lw })` is a glass panel.
  - `E.node(c, x, y, w, h, label, { col, sub, icon, hot, a, mono, size })` is a labelled box.
  - `E.chip(c, cx, cy, label, { col, size, hollow, a, s: scale, w, mono, glow: false })` is a pill.
  - `E.codeCard(c, lines, x, y, w, { size, title, hl: { lineIndex: col }, hlW, reveal: chars, a, col, glow })` is code with syntax colours.
  - `E.table(c, x, y, [{ w, al }], [{ cells, hl, hlA, glow, a, dy, tc, cellCols }], { header, rh, size, mono, a })`
- **Shapes:**
  - `E.arrow(c, [[x, y], …], progress, { col, lw, dash, dashOff, head, a, glow })` draws a partial polyline arrow.
  - `E.bez(x1, y1, x2, y2, n, vertical)` returns the points of an S-curve, for `arrow`.
  - `E.pointAt(pts, u)` returns the point `[x, y, angle]` a fraction u along a path. Use it for dots travelling along edges.
  - `E.dot(c, x, y, r, col, a, glow)`, `E.ring(c, x, y, r, col, lw, a, progress)`, `E.cyl(c, x, y, w, h, { col, label, fillP, a, glow })` (a database), `E.gear(c, x, y, r, rot, col, a)`, `E.check(c, x, y, size, col, p, a)`, `E.cross(...)`, `E.rr(c, x, y, w, h, r)` (a rounded-rect path).
  - `E.river(c, t, { y, amp, spread, n, speed, a })` is a flowing particle stream.
- **Emoji:** use **only** `E.emoji(c, '🧭', x, y, size, a)` for an emoji. Don't put emoji inside `txt`/`chip`/`node` labels, because the MP4 renderer drops them. `node(..., { icon })` is fine.
- **Colours:** `C.ink`, `C.dim`, `C.faint`, `C.cyan`, `C.orange`, `C.gold`, `C.pink`, `C.violet`, `C.mint`, `C.red`, `C.blue`, `C.green`, `C.bg0`; `rgba(hex, a)`, `mixc(a, b, t)`.
- **Utilities:** `clamp`, `lerp`, `ease.{out,out5,in,inOut,back,expo,elastic,lin}`, `rnd(i, seed)` (deterministic random).

### Layout

- **Header:** the chapter kicker and headline occupy y < 180, drawn by the engine from `head`. **Content area:** x 90–1830, **y 210–900**.
- **Subtitles:** drawn at the bottom, from y ≈ 920 (2 lines) to 1032. Keep important content above 900.
- Text sizes: labels 18–24, emphasis 26–34, big numbers 40–60. Nothing smaller than 15.
- Don't overlap text: give every label its own space, and check the stills.

## What makes a good scene (the bar to clear)

1. **The illustration explains the concept; it isn't decoration.** Show the mechanism moving: data flowing through map → shuffle → reduce, a hash ring assigning keys, a PageRank vector converging, a cache hit vs miss.
2. **Use the lecture's own worked examples and numbers** (from the slides and tutorials), so the video helps with the tutorials and the exam. When the slides compute something (Jaccard, MinHash, PageRank iterations, join sizes, latency numbers), animate the computation step by step, with the result shown.
3. **Sync each visual with the words.** The thing being named appears or highlights when it's said (`S.pw(k, 'phrase')`).
4. **One idea at a time.** Dim or fade what's no longer being discussed. End each scene with the key takeaway visible.
5. Cover the lecture's examinable core: what tutorials, polls and the past exam test. Skip admin, history, logos and "Recap:" slides of earlier lectures.
6. Make it beautiful: glass panels, chapter colours, glows, smooth easing, and some motion in every scene.
