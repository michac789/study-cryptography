/* Lecture 22 video scenes (Side Channels & Constant-Time Code). Registered with LV.def(22); see tools/video/README.md.
   Each scene: draw(c, S, E). S = scene clock. Every frame is a pure function of S.t.
   All timing numbers are real measurements from the course laptop (JDK 21), see the cards. */
(function () {
  'use strict';
  const SC = window.LV.def(22);
  const E = window.ENGINE;
  const { C, clamp, lerp, ease, rnd, rgba, mixc } = E;
  const back = ease.back;

  // A takeaway banner
  function lesson(c, x, y, w, label, text, col, a, size) {
    if (a <= 0) return;
    E.panel(c, x, y, w, 76, { tint: col, glow: col, glowA: 0.7 * a, a, r: 38 });
    const lw = E.txt(c, label, x + 34, y + 38, { size: 22, w: 800, col, ls: 3, a });
    E.txt(c, text, x + 34 + lw + 24, y + 38, { size: size || 28, w: 700, a });
  }
  // A small "byte box"
  function byteBox(c, x, y, s, label, col, a, o = {}) {
    if (a <= 0) return;
    E.panel(c, x, y, s, s, { tint: col, glow: o.glow ? col : null, glowA: o.glow || 0, a, r: 10, lw: 2 });
    E.txt(c, label, x + s / 2, y + s / 2, { size: o.size || 26, w: 700, mono: true, al: 'center', col: o.tc || C.ink, a });
  }
  // A wiggly "leak" line from (x1,y1) to (x2,y2)
  function wave(c, x1, y1, x2, y2, col, p, a, t, amp = 10) {
    if (p <= 0 || a <= 0) return;
    const n = 40, pts = [];
    const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L;
    for (let i = 0; i <= n * p; i++) {
      const u = i / n, s = Math.sin(u * 18 - t * 6) * amp * Math.sin(Math.PI * u);
      pts.push([x1 + dx * u + nx * s, y1 + dy * u + ny * s]);
    }
    if (pts.length > 1) E.arrow(c, pts, 1, { col, lw: 3, head: 0, a, glow: 10 });
  }
  // The square-and-multiply ops for d = 27 = 11011b (after the leading 1)
  const OPS = [['S', 1], ['M', 1], ['S', 2], ['S', 3], ['M', 3], ['S', 4], ['M', 4]]; // [op, bit index]
  // A power-trace polyline across x0..x1 for the ops, revealed to fraction p
  function trace(c, x0, x1, yBase, ops, p, col, a, t, o = {}) {
    if (p <= 0 || a <= 0) return [];
    const n = ops.length, slot = (x1 - x0) / n, pts = [], spans = [];
    for (let i = 0; i < n; i++) {
      const h = ops[i][0] === 'M' ? (o.hm || 150) : (o.hs || 80);
      const sx = x0 + i * slot;
      spans.push([sx, sx + slot, h]);
      for (let k = 0; k <= 24; k++) {
        const u = k / 24, x = sx + u * slot;
        const env = Math.sin(Math.PI * clamp((u - 0.12) / 0.76));
        const noise = (rnd(i * 31 + k, 7) - 0.5) * 14 + Math.sin(x * 0.21 + t * 3) * 3;
        pts.push([x, yBase - env * h * (0.75 + 0.25 * Math.abs(Math.sin(u * 19))) + noise]);
      }
    }
    E.arrow(c, pts, p, { col, lw: 2.5, head: 0, a, glow: 8 });
    return spans;
  }

  // ================================================================ TITLE
  SC.title = {
    noHeader: true,
    draw(c, S) {
      const t = S.t;
      const pk = S.at(0.1, 0.8);
      E.txt(c, 'CRYPTOGRAPHY FOR PROGRAMMERS  ·  LECTURE 22', E.W / 2, 230 - (1 - pk) * 10, { size: 24, w: 700, al: 'center', col: C.cyan, ls: 6, a: pk });
      const pt = S.at(0.3, 0.9, back);
      c.save(); c.translate(E.W / 2, 360); c.scale(0.85 + 0.15 * pt, 0.85 + 0.15 * pt);
      E.txt(c, 'Side Channels', 0, 0, { size: 120, w: 800, al: 'center', grad: [C.cyan, C.violet, C.pink], a: clamp(pt), glow: 26, glowCol: rgba(C.violet, 0.5) });
      c.restore();
      const ps = S.at(1.1, 0.9);
      E.txt(c, '& constant-time code', E.W / 2, 468 + (1 - ps) * 10, { size: 38, w: 500, al: 'center', col: C.dim, a: ps, ls: 1 });
      const ul = S.at(1.0, 1.2, ease.inOut);
      c.save();
      const g = c.createLinearGradient(E.W / 2 - 440, 0, E.W / 2 + 440, 0);
      g.addColorStop(0, rgba(C.cyan, 0)); g.addColorStop(0.5, rgba(C.violet, 0.9)); g.addColorStop(1, rgba(C.pink, 0));
      c.fillStyle = g; c.fillRect(E.W / 2 - 440 * ul, 422, 880 * ul, 3);
      c.restore();
      // a chip in a box, leaking three ways
      const pb = S.at(1.6, 0.7);
      E.node(c, 810, 600, 300, 130, 'verify(tag)', { col: C.cyan, mono: true, a: pb, size: 28 });
      const leaks = [['time', C.pink, 'time', 430, 790], ['cache', C.orange, 'cache', E.W / 2, 860], ['power', C.violet, 'power', 1490, 790]];
      leaks.forEach(([key, col, label, x, y]) => {
        const p = S.pw(0, key, 0.7);
        wave(c, E.W / 2 + (x - E.W / 2) * 0.18, 730, x, y - 26, col, p, p, t, 8);
        E.chip(c, x, y, label, { col, size: 24, a: p, hollow: true });
      });
    },
  };

  // ================================================================ LEAK
  SC.leak = {
    head: 'The output is fine. {How it runs} is not.',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      E.node(c, 760, 420, 400, 150, 'tag check', { col: C.cyan, sub: 'HMAC, compare', a: a0, size: 30 });
      E.arrow(c, [[400, 495], [750, 495]], S.at(0.2, 0.6), { col: C.dim, lw: 3 });
      E.chip(c, 290, 495, 'request', { col: C.cyan, size: 24, a: a0, hollow: true });
      const po = S.pw(0, 'true or false', 0.6);
      E.arrow(c, [[1170, 495], [1440, 495]], po, { col: C.mint, lw: 4, glow: 10 });
      E.chip(c, 1580, 495, 'true / false', { col: C.mint, size: 28, a: po });
      E.txt(c, 'the official output', 1580, 545, { size: 18, col: C.dim, al: 'center', a: po });
      // side outputs
      const side = [['time', C.pink, 520, 300], ['cache traces', C.orange, 600, 760], ['power draw', C.violet, 1320, 760], ['electromagnetic', C.blue, 1400, 300]];
      side.forEach(([w, col, x, y], i) => {
        const p = S.pw(1, w, 0.6);
        const sx = 960 + (x < 960 ? -150 : 150), sy = y < 495 ? 420 : 570;
        wave(c, sx, sy, x + (x < 960 ? 90 : -90), y + (y < 495 ? 26 : -26), col, p, p * (1 - 0.4 * S.p(2)), t, 9);
        E.chip(c, x, y, w === 'electromagnetic' ? 'EM noise' : w, { col, size: 24, a: p, hollow: true });
      });
      const pl = S.pw(1, 'side channels', 0.6, 0, back);
      E.txt(c, 'SIDE CHANNELS', 960, 650, { size: 26, w: 800, ls: 5, al: 'center', col: C.pink, a: clamp(pl) * (1 - S.p(2, 0.5)), glow: 14 });
      // repetition counter
      const pr = S.p(2, 0.6);
      if (pr > 0) {
        const f = clamp((S.t - S.w(2, 'repeats')) / 3);
        const runs = Math.round(Math.pow(10, 6 * ease.inOut(f)));
        E.panel(c, 690, 820, 540, 70, { tint: C.cyan, a: pr, r: 35 });
        E.txt(c, 'runs: ' + runs.toLocaleString('en-US'), 960, 855, { size: 30, w: 800, mono: true, al: 'center', col: C.cyan, a: pr });
      }
    },
  };

  // ================================================================ EARLY EXIT
  SC.earlyexit = {
    head: 'Early exit: {stop at the first wrong byte}',
    draw(c, S) {
      const t = S.t;
      const TAG = ['9f', '1c', '3a', 'e5', '07', 'b2', '6d', '41'];
      const x0 = 330, s = 120, gap = 20, yT = 270, yG = 440;
      const a0 = S.at(0, 0.6);
      E.txt(c, 'real tag', x0 - 30, yT + s / 2, { size: 22, w: 700, col: C.dim, al: 'right', a: a0 });
      E.txt(c, 'guess', x0 - 30, yG + s / 2, { size: 22, w: 700, col: C.dim, al: 'right', a: a0 });
      // how many bytes are already right: grows through beat 1
      const fixed = S.t < S.w(1, 'fixes byte one') ? 0 : S.t < S.w(1, 'then byte two') ? 1 : 2;
      TAG.forEach((h, i) => {
        const x = x0 + i * (s + gap);
        byteBox(c, x, yT, s, h, C.cyan, a0);
        let g;
        if (i < fixed) g = h;
        else if (i === fixed) g = HEXG(Math.floor(t * 6) + i);
        else g = '00';
        const right = i < fixed;
        byteBox(c, x, yG, s, g, right ? C.mint : (i === fixed ? C.pink : C.faint), a0, { glow: i === fixed ? 0.6 : 0, tc: right ? C.mint : C.ink });
      });
      // the comparison pointer scans and stops at the first mismatch
      const per = 1.6, f = (S.t % per) / per;
      const stopAt = fixed;
      const pos = Math.min(stopAt, Math.floor(f * 5 * (stopAt + 1)) / 5);
      const px = x0 + pos * (s + gap) + s / 2;
      E.arrow(c, [[px, yG + s + 70], [px, yG + s + 12]], 1, { col: C.pink, lw: 4, a: a0 });
      E.txt(c, 'return false', px, yG + s + 96, { size: 22, w: 700, mono: true, col: C.pink, al: 'center', a: a0 * (pos >= stopAt ? 1 : 0.3) });
      // timer bar
      const tw = 120 + fixed * 140;
      E.txt(c, 'time', x0 - 30, 790, { size: 22, w: 700, col: C.dim, al: 'right', a: a0 });
      E.panel(c, x0, 770, lerp(120, tw, S.p(1, 0.6)), 40, { tint: C.pink, a: a0, r: 12 });
      // 256 guesses per byte
      const pc = S.pw(1, 'at most 256', 0.6, 0, back);
      E.chip(c, 1510, 790, '≤ 256 guesses per byte', { col: C.gold, size: 28, a: clamp(pc), s: 0.8 + 0.2 * pc });
    },
  };
  const HEXG = (i) => { const H = '0123456789abcdef'; return H[Math.floor(rnd(i, 3) * 16)] + H[Math.floor(rnd(i, 9) * 16)]; };

  // ================================================================ SQUARE AND MULTIPLY
  SC.squaremult = {
    head: 'Square-and-multiply {spells out d}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      // the rule
      E.panel(c, 110, 220, 560, 200, { tint: C.pink, a: a0 });
      E.txt(c, 'r = m;  for each next bit of d:', 140, 265, { size: 22, mono: true, col: C.ink, a: a0 });
      const pr = S.p(1, 0.6);
      E.txt(c, '  r = r * r      // square (S)', 140, 315, { size: 22, mono: true, col: C.cyan, a: pr });
      E.txt(c, '  if (bit == 1)', 140, 355, { size: 22, mono: true, col: C.pink, a: S.pw(1, 'Every 1 bit', 0.6) });
      E.txt(c, '    r = r * m    // multiply (M)', 140, 390, { size: 22, mono: true, col: C.gold, a: S.pw(1, 'Every 1 bit', 0.6) });
      // d = 27 bits
      const pb = S.p(2, 0.6);
      E.txt(c, 'd = 27 =', 790, 300, { size: 34, w: 800, col: C.ink, a: pb });
      const bits = [1, 1, 0, 1, 1];
      bits.forEach((b, i) => byteBox(c, 960 + i * 110, 250, 96, String(b), i === 0 ? C.faint : b ? C.gold : C.cyan, pb * clamp((S.t - S.b(2) - i * 0.15) / 0.4), { size: 40 }));
      E.txt(c, 'leading 1 = start', 1008, 372, { size: 17, col: C.faint, al: 'center', a: pb });
      // the trace
      const pt = S.p(3, 4.0, 0, ease.lin);
      const x0 = 300, x1 = 1640, yB = 760;
      E.txt(c, 'power', 200, 680, { size: 20, w: 700, col: C.dim, al: 'center', a: S.p(3, 0.6) });
      c.save(); c.globalAlpha *= S.p(3, 0.6); c.strokeStyle = rgba(C.ink, 0.25); c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(x0, yB); c.lineTo(x1, yB); c.stroke(); c.restore();
      const spans = trace(c, x0, x1, yB, OPS, pt, C.violet, S.p(3, 0.6), t);
      spans.forEach(([a, b], i) => {
        const v = clamp((pt * OPS.length - i) * 2);
        const [op, bit] = OPS[i];
        E.txt(c, op, (a + b) / 2, yB + 36, { size: 28, w: 800, mono: true, al: 'center', col: op === 'M' ? C.gold : C.cyan, a: v });
      });
      // brackets mapping groups back to bits
      const groups = [[0, 1, '1'], [2, 2, '0'], [3, 4, '1'], [5, 6, '1']];
      groups.forEach(([i0, i1, b], gi) => {
        if (!spans.length) return;
        const v = clamp((pt * OPS.length - i1) * 2);
        const xa = spans[i0][0] + 10, xb = spans[i1][1] - 10, y = yB + 72;
        E.arrow(c, [[xa, y], [xb, y]], v, { col: b === '1' ? C.gold : C.cyan, lw: 3, head: 0 });
        E.txt(c, 'bit ' + b, (xa + xb) / 2, y + 28, { size: 22, w: 700, al: 'center', col: b === '1' ? C.gold : C.cyan, a: v });
      });
    },
  };

  // ================================================================ NOISE
  // Single-call measurements (one comparison per sample), course laptop, JDK 21. mean ± standard error, ns.
  const ROWS = [
    { n: '10', b0: [0.0, 0.0], b31: [12.5, 6.37], beat: 2, word: 'Ten samples' },
    { n: '1,000', b0: [7.75, 0.51], b31: [10.12, 0.57], beat: 2, word: 'A thousand' },
    { n: '1,000,000', b0: [6.57, 0.03], b31: [9.49, 0.03], beat: 3, word: 'A million' },
  ];
  SC.noise = {
    head: 'One sample is noise; {many samples} are not',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      // legend
      E.chip(c, 330, 240, 'wrong at byte 0', { col: C.pink, size: 22, a: a0 });
      E.chip(c, 600, 240, 'wrong at byte 31', { col: C.cyan, size: 22, a: a0 });
      E.txt(c, '32-byte early-exit compare · one call per sample · JDK 21', 760, 240, { size: 20, col: C.dim, a: a0 });
      // left: the timer's tick ruler, with the single sample
      const pl = S.p(1, 0.6);
      E.panel(c, 110, 290, 430, 560, { tint: C.pink, a: pl });
      E.txt(c, 'ONE SAMPLE', 325, 325, { size: 20, w: 800, ls: 3, al: 'center', col: C.pink, a: pl });
      const yTop = 380, yBot = 800, maxNs = 250;
      const yOf = (ns) => lerp(yBot, yTop, ns / maxNs);
      for (let k = 0; k <= 6; k++) {
        const ns = k * 41.67, y = yOf(ns);
        c.save(); c.globalAlpha *= pl; c.strokeStyle = rgba(C.ink, 0.3); c.lineWidth = 1.5;
        c.beginPath(); c.moveTo(200, y); c.lineTo(450, y); c.stroke(); c.restore();
        E.txt(c, String(Math.round(ns)), 186, y, { size: 18, mono: true, col: C.faint, al: 'right', a: pl });
      }
      E.txt(c, 'ns (timer ticks ≈ 42 ns)', 325, 830, { size: 18, col: C.dim, al: 'center', a: pl });
      const pv = S.pw(1, 'One sample', 0.6, 0, back);
      E.dot(c, 280, yOf(250), 14 * clamp(pv), C.pink, 1, 16);
      E.txt(c, '250', 306, yOf(250), { size: 22, w: 800, mono: true, col: C.pink, a: clamp(pv) });
      E.dot(c, 390, yOf(84), 14 * clamp(pv), C.cyan, 1, 16);
      E.txt(c, '84', 416, yOf(84), { size: 22, w: 800, mono: true, col: C.cyan, a: clamp(pv) });
      E.txt(c, 'the wrong way round', 325, 360, { size: 20, w: 700, col: C.gold, al: 'center', a: S.pw(1, 'wrong way', 0.5) });
      // right: mean ± SE per n
      const pr = S.p(2, 0.6);
      E.panel(c, 590, 290, 1220, 470, { tint: C.cyan, a: pr });
      E.txt(c, 'MEAN ± STANDARD ERROR', 620, 325, { size: 20, w: 800, ls: 3, col: C.cyan, a: pr });
      const ax0 = 900, ax1 = 1760, maxX = 20, xOf = (ns) => lerp(ax0, ax1, ns / maxX);
      for (let k = 0; k <= 20; k += 5) {
        E.txt(c, k + ' ns', xOf(k), 730, { size: 17, mono: true, col: C.faint, al: 'center', a: pr });
        c.save(); c.globalAlpha *= pr * 0.25; c.strokeStyle = C.ink; c.lineWidth = 1;
        c.beginPath(); c.moveTo(xOf(k), 360); c.lineTo(xOf(k), 705); c.stroke(); c.restore();
      }
      ROWS.forEach((r, i) => {
        const y = 410 + i * 110;
        const p = S.pw(r.beat, r.word, 0.7);
        if (p <= 0) return;
        E.txt(c, 'n = ' + r.n, 620, y, { size: 24, w: 800, mono: true, col: C.ink, a: p });
        [[r.b0, C.pink, -16], [r.b31, C.cyan, 16]].forEach(([[m, se], col, dy]) => {
          const xm = xOf(m), xl = xOf(Math.max(0, m - se)), xr = xOf(Math.min(maxX, m + se));
          const jit = (1 - p) * (rnd(i * 5 + dy, 2) - 0.5) * 300;
          c.save(); c.globalAlpha *= p; c.strokeStyle = col; c.lineWidth = 4;
          c.beginPath(); c.moveTo(xl + jit, y + dy); c.lineTo(xr + jit, y + dy);
          c.moveTo(xl + jit, y + dy - 9); c.lineTo(xl + jit, y + dy + 9);
          c.moveTo(xr + jit, y + dy - 9); c.lineTo(xr + jit, y + dy + 9); c.stroke(); c.restore();
          E.dot(c, xm + jit, y + dy, 8, col, p, 12);
        });
        const lbl = r.b0[0].toFixed(2) + '  vs  ' + r.b31[0].toFixed(2);
        E.txt(c, lbl, 780, y + 32, { size: 18, mono: true, col: C.dim, al: 'center', a: p });
      });
      const pc = S.pw(3, 'The leak is clear', 0.6, 0, back);
      E.chip(c, 1640, 630, '≈ 3 ns gap', { col: C.gold, size: 24, a: clamp(pc), s: 0.8 + 0.2 * pc });
      // formula
      const pf = S.pw(4, 'sigma over root n', 0.6, 0, back);
      lesson(c, 650, 790, 1100, 'SE = σ / √n', '100× the samples → 10× less noise', C.cyan, clamp(pf), 28);
    },
  };

  // ================================================================ BATCHED
  // Batched: 1,000 calls per sample, 20,001 samples per guess, interleaved. ns per call (p10, median, p90).
  const BROWS = [
    { label: 'naive, wrong at byte 0', col: C.pink, q: [0.46, 0.50, 0.50], beat: 1 },
    { label: 'naive, wrong at byte 31', col: C.pink, q: [5.04, 5.63, 5.71], beat: 1 },
    { label: 'isEqual, wrong at byte 0', col: C.mint, q: [10.83, 11.83, 11.96], beat: 2 },
    { label: 'isEqual, wrong at byte 31', col: C.mint, q: [10.83, 11.83, 11.96], beat: 2 },
  ];
  SC.batched = {
    head: 'Batched: the distributions {separate}',
    draw(c, S) {
      const a0 = S.at(0, 0.6);
      const chips = ['1,000 calls per sample', '20,001 samples per guess', 'interleaved', 'JIT warm-up first'];
      chips.forEach((s, i) => E.chip(c, 300 + i * 430, 240, s, { col: C.pink, size: 22, hollow: true, a: S.p(0, 0.5, i * 0.5) }));
      const ax0 = 760, ax1 = 1740, maxX = 14, xOf = (ns) => lerp(ax0, ax1, ns / maxX);
      E.panel(c, 110, 300, 1700, 440, { a: a0 });
      for (let k = 0; k <= 14; k += 2) {
        E.txt(c, k + '', xOf(k), 710, { size: 18, mono: true, col: C.faint, al: 'center', a: a0 });
        c.save(); c.globalAlpha *= a0 * 0.2; c.strokeStyle = C.ink; c.lineWidth = 1;
        c.beginPath(); c.moveTo(xOf(k), 330); c.lineTo(xOf(k), 690); c.stroke(); c.restore();
      }
      E.txt(c, 'ns per comparison: bar = p10 to p90, tick = median', 1250, 760 - 0, { size: 18, col: C.dim, al: 'center', a: a0 });
      BROWS.forEach((r, i) => {
        const y = 370 + i * 85;
        const p = S.p(r.beat, 0.8, i % 2 ? 0.4 : 0);
        if (p <= 0) return;
        E.txt(c, r.label, 140, y, { size: 24, w: 700, mono: true, col: r.col, a: p });
        const [lo, med, hi] = r.q;
        const xl = xOf(lo), xr = Math.max(xOf(hi), xl + 6), xm = xOf(med);
        const grow = ease.out(p);
        E.panel(c, xl, y - 16, (xr - xl) * grow + 4, 32, { tint: r.col, glow: r.col, glowA: 0.5, a: p, r: 8 });
        c.save(); c.globalAlpha *= p; c.strokeStyle = C.ink; c.lineWidth = 4;
        c.beginPath(); c.moveTo(xm, y - 24); c.lineTo(xm, y + 24); c.stroke(); c.restore();
        E.txt(c, med.toFixed(2), xr + 24, y, { size: 22, w: 800, mono: true, col: C.ink, a: p });
      });
      const po = S.pw(1, "don't overlap", 0.6, 0, back);
      E.chip(c, 1560, 412, 'no overlap: ≈ 5 ns gap', { col: C.gold, size: 22, a: clamp(po) * (1 - S.p(3, 0.5) * 0.5) });
      const ps = S.pw(2, 'Slower', 0.6, 0, back);
      E.chip(c, 1300, 582, 'no gap; reads every byte', { col: C.mint, size: 22, a: clamp(ps) });
      // honest limits
      const pl = S.p(3, 0.6);
      const lim = ['3 runs agreed', 'one machine', 'in-process', 'not a remote attack'];
      lim.forEach((s, i) => E.chip(c, 330 + i * 420, 830, s, { col: i === 0 ? C.mint : C.gold, size: 24, hollow: true, a: S.p(3, 0.5, i * 0.6) * pl }));
    },
  };

  // ================================================================ REMOTE
  SC.remote = {
    head: 'Remote timing: noise only {raises the sample count}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      E.node(c, 130, 300, 260, 140, 'attacker', { col: C.pink, icon: '💻', a: a0 });
      E.node(c, 1530, 300, 260, 140, 'server', { col: C.cyan, icon: '🖥️', a: a0 });
      // packets with jitter
      for (let i = 0; i < 6; i++) {
        const ph = ((t * 0.5 + i / 6) % 1);
        const x = lerp(410, 1510, ph);
        const y = 370 + Math.sin(ph * 30 + i * 2) * 26 * rnd(i, 4);
        E.dot(c, x, y, 7, C.pink, a0 * Math.sin(Math.PI * ph), 10);
      }
      wave(c, 410, 370, 1510, 370, C.faint, a0, a0 * 0.6, t, 22);
      // scale bars: gap vs jitter
      const pj = S.p(0, 0.8, 0.8);
      E.txt(c, 'gap', 300, 520, { size: 22, w: 700, col: C.gold, al: 'right', a: pj });
      E.panel(c, 320, 506, 8, 28, { tint: C.gold, glow: C.gold, a: pj, r: 3 });
      E.txt(c, 'a few ns', 345, 520, { size: 20, col: C.gold, a: pj });
      E.txt(c, 'jitter', 300, 580, { size: 22, w: 700, col: C.pink, al: 'right', a: pj });
      E.panel(c, 320, 566, 1460 * ease.out(pj), 28, { tint: C.pink, a: pj, r: 8 });
      E.txt(c, 'microseconds: thousands of times bigger', 340, 620, { size: 20, col: C.dim, a: pj });
      // Brumley & Boneh
      const pb = S.pw(1, 'Brumley and Boneh', 0.6, 0, back);
      E.panel(c, 420, 670, 1080, 110, { tint: C.violet, glow: C.violet, glowA: 0.5 * clamp(pb), a: clamp(pb) });
      E.txt(c, 'Brumley & Boneh, 2003', 460, 705, { size: 26, w: 800, col: C.violet, a: clamp(pb) });
      E.txt(c, 'an RSA key from an OpenSSL server, timed across a local network', 460, 745, { size: 24, col: C.ink, a: clamp(pb) });
      // random sleep
      const pr = S.pw(2, 'random sleep', 0.6, 0, back);
      E.chip(c, 760, 850, 'sleep(random)', { col: C.red, size: 26, mono: true, hollow: true, a: clamp(pr) });
      E.cross(c, 900, 850, 30, C.red, S.pw(2, "isn't a fix", 0.4), 1);
      E.chip(c, 1190, 850, 'noise averages away', { col: C.gold, size: 24, a: S.pw(2, 'Noise averages', 0.5) });
    },
  };

  // ================================================================ CACHE
  SC.cache = {
    head: 'Cache timing: {which lines} did the victim touch?',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      // hit vs miss
      const pm = S.pw(0, 'a miss', 0.6);
      E.chip(c, 290, 250, 'hit: a few ns', { col: C.mint, size: 24, a: a0 });
      E.chip(c, 620, 250, 'miss: far longer', { col: C.red, size: 24, a: pm });
      E.chip(c, 1010, 250, 'shared with other code', { col: C.orange, size: 24, hollow: true, a: S.pw(0, 'shared', 0.6) });
      // the lookup
      const pl = S.p(1, 0.6);
      E.panel(c, 110, 310, 760, 300, { tint: C.orange, a: pl });
      E.txt(c, 'TABLE-BASED AES: ONE LOOKUP', 140, 345, { size: 20, w: 800, ls: 3, col: C.orange, a: pl });
      E.txt(c, 'plaintext byte  0x51', 140, 400, { size: 26, mono: true, col: C.ink, a: pl });
      E.txt(c, 'key byte        0x3A   (secret)', 140, 445, { size: 26, mono: true, col: C.pink, a: S.pw(1, 'key byte', 0.6) });
      E.txt(c, 'index = k ^ p = 0x6B', 140, 500, { size: 28, w: 700, mono: true, col: C.gold, a: S.pw(1, 'plaintext byte', 0.6) });
      E.txt(c, 'T[0x6B] lives in cache line 6', 140, 555, { size: 24, mono: true, col: C.dim, a: S.pw(1, 'plaintext byte', 0.6, 0.6) });
      // the cache grid: 16 lines, 16 entries each
      const gx = 960, gy = 310, cw = 200, ch = 64;
      const pf = S.pw(2, 'flushes', 0.5), pv = S.pw(2, 'victim encrypt', 0.5), pr = S.pw(2, 'times their own reloads', 0.8, 0, ease.lin);
      for (let i = 0; i < 16; i++) {
        const col = i % 4, row = Math.floor(i / 4);
        const x = gx + col * (cw + 12), y = gy + row * (ch + 12);
        const hot = i === 6;
        const lit = hot ? pv : 0;
        const base = 0.55 * (1 - pf) + 0.2;
        E.panel(c, x, y, cw, ch, { tint: lit > 0 ? C.gold : C.orange, glow: lit > 0 ? C.gold : null, glowA: lit, a: pl * (base + (1 - base) * lit), r: 10 });
        E.txt(c, 'line ' + i.toString(16).toUpperCase(), x + 18, y + ch / 2, { size: 20, w: 700, mono: true, col: hot && lit > 0 ? C.gold : C.dim, a: pl });
        // reload timing bar
        const show = clamp(pr * 16 - i);
        if (show > 0) {
          const len = hot ? 22 : 70 + 20 * rnd(i, 5);
          E.panel(c, x + 110, y + ch / 2 - 8, len * show, 16, { tint: hot ? C.mint : C.red, a: show, r: 6 });
        }
      }
      E.txt(c, 'reload time →', gx + 4 * (cw + 12) - 12, gy + 4 * (ch + 12) + 6, { size: 17, col: C.faint, al: 'right', a: pr });
      const pk = S.pw(2, 'narrows down the key', 0.6);
      E.txt(c, 'line 6 is fast:  6 ^ 5 = 3  →  key byte = 0x3?', 140, 650, { size: 26, w: 700, mono: true, col: C.mint, a: pk * (1 - 0.6 * S.p(4, 0.5)) });
      // fixes
      const px = S.pw(3, 'Hardware', 0.6, 0, back);
      E.chip(c, 330, 730, 'hardware AES (AES-NI, ARM AES)', { col: C.mint, size: 24, a: clamp(px) });
      E.chip(c, 770, 730, 'ChaCha20: add-rotate-XOR', { col: C.mint, size: 24, a: S.pw(3, 'rotate', 0.6) });
      // Spectre
      const ps = S.pw(4, 'Spectre', 0.6);
      lesson(c, 110, 800, 1700, 'SPECTRE', 'speculative work is thrown away, its cache footprint is not', C.orange, ps, 28);
    },
  };

  // ================================================================ POWER
  SC.power = {
    head: 'Power and EM: the chip {draws its secrets}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      E.node(c, 110, 260, 260, 160, 'smart card', { col: C.violet, icon: '💳', a: a0 });
      E.arrow(c, [[380, 340], [520, 340]], S.at(0.3, 0.6), { col: C.violet, lw: 3 });
      E.chip(c, 600, 340, 'probe', { col: C.violet, size: 22, hollow: true, a: a0 });
      // SPA trace
      const p1 = S.p(1, 3.0, 0, ease.lin);
      E.txt(c, 'SIMPLE POWER ANALYSIS: ONE TRACE', 700, 250, { size: 20, w: 800, ls: 3, col: C.violet, a: S.p(1, 0.5) });
      const spans = trace(c, 700, 1790, 420, OPS, p1, C.violet, S.p(1, 0.5), t, { hm: 120, hs: 60 });
      spans.forEach(([a, b], i) => {
        const v = clamp((p1 * OPS.length - i) * 2);
        E.txt(c, OPS[i][0], (a + b) / 2, 450, { size: 24, w: 800, mono: true, al: 'center', col: OPS[i][0] === 'M' ? C.gold : C.cyan, a: v * (1 - 0.5 * S.p(2)) });
      });
      // DPA: correlation per key-byte guess
      const p2 = S.p(2, 0.6);
      E.panel(c, 110, 500, 1100, 380, { tint: C.violet, a: p2 });
      E.txt(c, 'DIFFERENTIAL POWER ANALYSIS: THOUSANDS OF TRACES', 140, 535, { size: 20, w: 800, ls: 3, col: C.violet, a: p2 });
      const g = clamp((S.t - S.b(2)) / 3);
      const bx0 = 150, bw = 4, base = 840;
      for (let k = 0; k < 256; k++) {
        const right = k === 0x3a;
        const h = right ? 230 * ease.out(clamp(g * 1.4 - 0.4)) : 25 + 30 * rnd(k, 11) * (1 - 0.4 * g);
        const col = right ? C.gold : rgba(C.violet, 0.8);
        c.save(); c.globalAlpha *= p2; c.fillStyle = col;
        if (right) { c.shadowColor = C.gold; c.shadowBlur = 16; }
        c.fillRect(bx0 + k * bw, base - h, bw - 1, h); c.restore();
      }
      E.txt(c, 'key-byte guess 0x00 … 0xFF', 150 + 128 * bw, 862, { size: 18, col: C.faint, al: 'center', a: p2 });
      E.chip(c, bx0 + 0x3a * bw + 120, 600, 'right guess: 0x3A', { col: C.gold, size: 22, a: S.pw(2, 'correlation spike', 0.6) });
      // EM
      const p3 = S.p(3, 0.6, 0, back);
      E.node(c, 1300, 560, 500, 260, 'EM probe', { col: C.blue, icon: '📡', sub: 'same signal, no contact', a: clamp(p3) });
      for (let r = 0; r < 3; r++) {
        const ph = ((t * 0.8 + r / 3) % 1);
        E.ring(c, 1550, 640, 40 + ph * 120, C.blue, 2, clamp(p3) * (1 - ph) * 0.7);
      }
    },
  };

  // ================================================================ FAULT
  SC.fault = {
    head: 'One {glitched} RSA-CRT signature factors n',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      // CRT lanes
      E.node(c, 110, 250, 300, 110, 'm = 7', { col: C.violet, a: a0, mono: true, size: 30 });
      E.node(c, 560, 220, 320, 80, 'half mod p = 5', { col: C.violet, a: a0, mono: true, size: 24 });
      E.node(c, 560, 320, 320, 80, 'half mod q = 11', { col: C.violet, a: a0, mono: true, size: 24, hot: S.pw(0, 'Break one half', 0.4) });
      E.arrow(c, [[410, 290], [550, 260]], a0, { col: C.dim, lw: 3 });
      E.arrow(c, [[410, 320], [550, 360]], a0, { col: C.dim, lw: 3 });
      const pg = S.pw(0, 'Break one half', 0.5, 0, back);
      E.emoji(c, '⚡', 920, 340 + Math.sin(t * 9) * 4, 54, clamp(pg));
      E.arrow(c, [[890, 260], [1150, 296]], a0, { col: C.dim, lw: 3 });
      E.arrow(c, [[890, 360], [1150, 326]], a0, { col: C.dim, lw: 3 });
      // output
      const pn = S.p(1, 0.6);
      E.chip(c, 1370, 250, 'right: s = 28', { col: C.mint, size: 26, mono: true, hollow: true, a: pn * (1 - 0.5 * S.p(2)) });
      const pb = S.pw(1, 'outputs 13', 0.6, 0, back);
      E.chip(c, 1370, 350, "card outputs: s′ = 13", { col: C.red, size: 26, mono: true, a: clamp(pb) });
      E.txt(c, 'public: n = 55, e = 3', 1370, 410, { size: 22, mono: true, col: C.dim, al: 'center', a: pn });
      // the computation
      const steps = [
        ['13³ mod 55 = 52', 0, null, C.ink],
        ['52 − 7 = 45', 0, 'Subtract m', C.ink],
        ['gcd(45, 55) = 5 = p', 0, 'a secret prime', C.gold],
      ];
      E.panel(c, 420, 450, 1080, 290, { tint: C.violet, a: S.p(2, 0.6) });
      steps.forEach(([s, _, w, col], i) => {
        const p = w ? S.pw(2, w, 0.6) : S.p(2, 0.6, 0.2);
        E.txt(c, s, 960, 505 + i * 80, { size: i === 2 ? 46 : 38, w: 800, mono: true, al: 'center', col, a: p, glow: i === 2 ? 16 * p : 0 });
      });
      // defence
      const pd = S.p(3, 0.6);
      lesson(c, 330, 790, 1260, 'DEFENCE', 'verify first: 13³ mod 55 = 52, not 7, so refuse', C.mint, pd, 30);
    },
  };

  // ================================================================ JVM
  SC.jvm = {
    head: 'On the JVM, {what you write} is not what runs',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      lesson(c, 110, 220, 1700, 'CONSTANT-TIME', 'time, branches and addresses never depend on secrets', C.mint, a0 * (1 - 0.5 * S.p(1)), 28);
      const p1 = S.p(1, 0.6);
      const stages = [['your source', C.ink], ['bytecode', C.dim], ['interpreter', C.cyan], ['C1 compile', C.gold], ['C2 optimise', C.pink]];
      stages.forEach(([s, col], i) => {
        const x = 110 + i * 350;
        const p = S.p(1, 0.5, i * 0.3);
        E.node(c, x, 360, 290, 100, s, { col: i ? col : C.mint, a: p * p1, size: 26, hot: i === 4 ? S.pw(1, 'vectorise', 0.5) : 0 });
        if (i < 4) E.arrow(c, [[x + 295, 410], [x + 345, 410]], p, { col: C.dim, lw: 3 });
      });
      const pv = S.pw(1, 'add or remove branches', 0.6);
      E.chip(c, 1625, 510, 'branches added or removed', { col: C.pink, size: 22, hollow: true, a: pv });
      E.chip(c, 1625, 560, 'loops vectorised', { col: C.pink, size: 22, hollow: true, a: S.pw(1, 'vectorise', 0.6) });
      // hidden variable time
      const items = [['BigInteger.modPow', "isn't constant-time", 2, 'Big', C.orange], ['String.equals', 'early exit', 2, 'string equals', C.red], ['hex / Base64 decoders', 'branch per char', 2, 'decoders', C.red]];
      items.forEach(([k, v, b, w, col], i) => {
        const p = S.pw(b, w, 0.6);
        const y = 650 + i * 80;
        E.panel(c, 110, y - 30, 1100, 64, { tint: col, a: p, r: 14 });
        E.txt(c, k, 140, y + 2, { size: 26, w: 700, mono: true, col: C.ink, a: p });
        E.txt(c, v, 1180, y + 2, { size: 24, w: 700, col, al: 'right', a: p });
      });
      E.emoji(c, '⏱️', 1500, 730 + Math.sin(t * 3) * 6, 120, S.p(2, 0.6));
    },
  };

  // ================================================================ MITIGATE
  SC.mitigate = {
    head: "Mitigations that {actually work}",
    draw(c, S) {
      const a0 = S.at(0, 0.6);
      const lines = [
        'static boolean ctEquals(byte[] a, byte[] b) {',
        '    if (a.length != b.length) return false;',
        '    int diff = 0;',
        '    for (int i = 0; i < a.length; i++)',
        '        diff |= a[i] ^ b[i];   // no branch',
        '    return diff == 0;          // test once',
        '}',
      ];
      const hl = {};
      if (S.pw(0, 'test once', 0) > 0) { hl[4] = C.mint; hl[5] = C.mint; }
      E.codeCard(c, lines, 110, 220, 860, { size: 22, title: 'the pattern (best effort on the JVM)', a: a0 * (1 - 0.4 * S.p(2)), hl, col: C.mint });
      const pi = S.pw(1, 'best effort', 0.6, 0, back);
      E.codeCard(c, ['return MessageDigest.isEqual(expected, received);'], 110, 610, 860, { size: 22, title: 'what to call in Java', a: clamp(pi), col: C.mint, glow: true });
      // blinding flow
      const pb = S.p(2, 0.6);
      E.txt(c, 'RSA BLINDING', 1060, 250, { size: 20, w: 800, ls: 3, col: C.mint, a: pb });
      const flow = [['m · rᵉ', 'random-looking input'], ['(m · rᵉ)ᵈ = mᵈ · r', 'private step'], ['divide by r  →  s = mᵈ', 'removes r']];
      flow.forEach(([s, sub], i) => {
        const p = S.p(2, 0.6, i * 0.9);
        E.node(c, 1060, 290 + i * 130, 740, 100, s, { col: C.mint, sub, a: p * pb, mono: true, size: 28 });
        if (i < 2) E.arrow(c, [[1430, 392 + i * 130], [1430, 418 + i * 130]], p, { col: C.dim, lw: 3 });
      });
      // libraries
      const pl = S.pw(3, 'vetted libraries', 0.6, 0, back);
      ['JCA: Signature, Cipher, Mac', 'Tink', 'libsodium'].forEach((s, i) => E.chip(c, [1280, 1580, 1740][i] - (i === 0 ? 0 : 60), 740 + (i === 0 ? 0 : 0), s, { col: C.mint, size: 22, a: clamp(S.pw(3, 'vetted libraries', 0.6, i * 0.3, back)) }));
      lesson(c, 1060, 800, 740, 'USE', 'vetted primitives, not your own', C.mint, clamp(pl), 26);
    },
  };

  // ================================================================ MEET
  SC.meet = {
    head: "Where you'll {meet it}",
    draw(c, S) {
      const t = S.t;
      const cards = [
        ['🔍', 'Code review', 'equals on API keys, tokens, webhook tags, reset links', 0, 'Code review'],
        ['🧮', 'Hand-rolled crypto', 'BigInteger modPow on a private key; home-made AES tables', 0, 'Hand-rolled'],
        ['☁️', 'Shared hardware', 'multi-tenant cloud hosts, browsers after Spectre', 1, 'Shared cloud'],
        ['💳', 'HSMs & smart cards', 'power, EM and fault attacks are in the threat model', 1, 'threat models'],
      ];
      cards.forEach(([ic, h, s, b, w], i) => {
        const p = S.pw(b, w, 0.6, 0, back);
        const x = 110 + (i % 2) * 870, y = 230 + Math.floor(i / 2) * 330;
        const bob = Math.sin(t * 1.5 + i) * 3;
        E.panel(c, x, y + bob, 830, 290, { tint: C.gold, a: clamp(p), glow: C.gold, glowA: 0.3 * clamp(p) });
        E.emoji(c, ic, x + 90, y + 100 + bob, 70, clamp(p));
        E.txt(c, h, x + 170, y + 90 + bob, { size: 34, w: 800, col: C.gold, a: clamp(p) });
        E.para(c, s, x + 170, y + 150 + bob, 620, { size: 26, col: C.ink, a: clamp(p), lh: 1.4 });
      });
    },
  };

  // ================================================================ RECAP
  SC.recap = {
    head: '{Recap}',
    draw(c, S) {
      const rows = [
        ['LEAKS', 'time, cache, power, faults: statistics turn tiny leaks into keys', C.pink],
        ['NOISE', 'one measurement proves nothing; noise is never a defence', C.cyan],
        ['DEFEND', "no secret branches or indexes · MessageDigest.isEqual · blind · verify · vetted libs", C.mint],
      ];
      rows.forEach(([l, s, col], i) => {
        const p = S.p(i, 0.7, 0, back);
        lesson(c, 110 + (1 - clamp(p)) * 60, 300 + i * 170, 1700, l, s, col, clamp(p), i === 2 ? 25 : 28);
      });
    },
  };
})();
