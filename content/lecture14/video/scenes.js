/* Lecture 14 video scenes (Elliptic Curves for Real). Registered with LV.def(14); see tools/video/README.md.
   Each scene: draw(c, S, E). Every frame is a pure function of S.t.
   Every toy-curve number below was computed by /tmp/crypto-l12/ToyCurve.java and ToyEc.java (JDK 21). */
(function () {
  'use strict';
  const SC = window.LV.def(14);
  const E = window.ENGINE;
  const { C, clamp, lerp, ease, rnd, rgba } = E;
  const back = ease.back;

  // y^2 = x^3 + 2x + 2 mod 17, G = (5, 1). MULT[k] = kG for k = 1..18 (19G = O).
  const MULT = [null, [5, 1], [6, 3], [10, 6], [3, 1], [9, 16], [16, 13], [0, 6], [13, 7], [7, 6], [7, 11],
    [13, 10], [0, 11], [16, 4], [9, 1], [3, 16], [10, 11], [6, 14], [5, 16]];
  const PT = (p) => `(${p[0]}, ${p[1]})`;

  // ------------------------------------------------------------ helpers
  function pop(c, x, y, p, fn) {
    if (p <= 0) return;
    c.save(); c.translate(x, y); c.scale(0.7 + 0.3 * p, 0.7 + 0.3 * p); c.translate(-x, -y);
    fn(clamp(p));
    c.restore();
  }
  function lesson(c, x, y, w, label, text, col, a, size) {
    if (a <= 0) return;
    E.panel(c, x, y, w, 76, { tint: col, glow: col, glowA: 0.6 * a, a, r: 38 });
    const lw = E.txt(c, label, x + 34, y + 38, { size: 21, w: 800, col, ls: 3, a });
    E.txt(c, text, x + 34 + lw + 24, y + 38, { size: size || 27, w: 700, a });
  }
  // the mod-17 grid: returns a mapper [x, y] -> canvas point
  function grid(c, X0, Y0, cell, a, col, o = {}) {
    const map = (x, y) => [X0 + x * cell, Y0 - y * cell];
    if (a <= 0) return map;
    c.save(); c.globalAlpha *= a;
    c.strokeStyle = rgba(C.ink, 0.07); c.lineWidth = 1;
    for (let i = 0; i <= 16; i++) {
      c.beginPath(); c.moveTo(X0 + i * cell, Y0); c.lineTo(X0 + i * cell, Y0 - 16 * cell); c.stroke();
      c.beginPath(); c.moveTo(X0, Y0 - i * cell); c.lineTo(X0 + 16 * cell, Y0 - i * cell); c.stroke();
    }
    c.strokeStyle = rgba(C.ink, 0.3); c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(X0, Y0 - 16 * cell); c.lineTo(X0, Y0); c.lineTo(X0 + 16 * cell, Y0); c.stroke();
    c.restore();
    for (let i = 0; i <= 16; i += 4) {
      E.txt(c, String(i), X0 + i * cell, Y0 + 22, { size: 16, w: 600, al: 'center', col: C.faint, a, mono: true });
      E.txt(c, String(i), X0 - 16, Y0 - i * cell, { size: 16, w: 600, al: 'right', col: C.faint, a, mono: true });
    }
    if (o.labels !== false) {
      E.txt(c, 'x', X0 + 16 * cell + 18, Y0, { size: 18, w: 700, col: C.dim, a });
      E.txt(c, 'y', X0, Y0 - 16 * cell - 20, { size: 18, w: 700, al: 'center', col: C.dim, a });
    }
    return map;
  }
  // a real-number plot of y^2 = x^3 + 2x + 2 in a rectangle
  const f = (x) => x * x * x + 2 * x + 2;
  const ROOT = -0.7709;
  function realPlot(c, x, y, w, h, a, col) {
    const xr = [-1.3, 2.5], yr = [-4.8, 4.8];
    const map = (u, v) => [x + ((u - xr[0]) / (xr[1] - xr[0])) * w, y + h - ((v - yr[0]) / (yr[1] - yr[0])) * h];
    if (a <= 0) return map;
    c.save(); c.globalAlpha *= a;
    c.strokeStyle = rgba(C.ink, 0.22); c.lineWidth = 1.2;
    const o0 = map(0, 0), xa = map(xr[0], 0), xb = map(xr[1], 0), ya = map(0, yr[0]), yb = map(0, yr[1]);
    c.beginPath(); c.moveTo(xa[0], o0[1]); c.lineTo(xb[0], o0[1]); c.moveTo(o0[0], ya[1]); c.lineTo(o0[0], yb[1]); c.stroke();
    c.strokeStyle = col; c.lineWidth = 3.5; c.shadowColor = rgba(col, 0.7); c.shadowBlur = 12;
    c.beginPath();
    const N = 240;
    for (let i = 0; i <= N; i++) {               // lower branch from right to the root, then upper branch back
      const u = lerp(2.5, ROOT, i / N), v = -Math.sqrt(Math.max(0, f(u)));
      const q = map(u, v); i === 0 ? c.moveTo(q[0], q[1]) : c.lineTo(q[0], q[1]);
    }
    for (let i = 0; i <= N; i++) {
      const u = lerp(ROOT, 2.5, i / N), v = Math.sqrt(Math.max(0, f(u)));
      const q = map(u, v); c.lineTo(q[0], q[1]);
    }
    c.stroke();
    c.restore();
    return map;
  }
  // a labelled point
  function pt(c, q, label, col, a, o = {}) {
    if (a <= 0) return;
    E.dot(c, q[0], q[1], o.r || 9, col, a, o.glow == null ? 14 : o.glow);
    if (label) E.txt(c, label, q[0] + (o.dx == null ? 16 : o.dx), q[1] + (o.dy == null ? -20 : o.dy), { size: o.size || 20, w: 800, col, a, mono: true, al: o.al || 'left' });
  }
  function line(c, p1, p2, col, a, o = {}) {
    if (a <= 0) return;
    c.save(); c.globalAlpha *= a; c.strokeStyle = col; c.lineWidth = o.lw || 2;
    if (o.dash) c.setLineDash(o.dash);
    c.beginPath(); c.moveTo(p1[0], p1[1]); c.lineTo(p2[0], p2[1]); c.stroke(); c.restore();
  }
  // a row of rich text that slides in
  function step(c, segs, x, y, p, size) {
    if (p <= 0) return;
    E.rich(c, segs, x + (1 - ease.out(p)) * 30, y, { size: size || 30, a: p });
  }

  // ================================================================ TITLE
  SC.title = {
    noHeader: true,
    draw(c, S) {
      const t = S.t;
      const pk = S.at(0.1, 0.8);
      E.txt(c, 'CRYPTOGRAPHY FOR PROGRAMMERS  ·  LECTURE 14', E.W / 2, 200 - (1 - pk) * 10, { size: 24, w: 700, al: 'center', col: C.cyan, ls: 6, a: pk });
      const pt0 = back(S.at(0.3, 0.9));
      c.save(); c.translate(E.W / 2, 320); c.scale(0.85 + 0.15 * pt0, 0.85 + 0.15 * pt0);
      E.txt(c, 'Elliptic Curves for Real', 0, 0, { size: 104, w: 800, al: 'center', grad: [C.cyan, C.blue, C.gold], a: clamp(pt0), glow: 26, glowCol: rgba(C.cyan, 0.5) });
      c.restore();
      const ul = S.at(1.0, 1.2, ease.inOut);
      c.save();
      const g = c.createLinearGradient(E.W / 2 - 460, 0, E.W / 2 + 460, 0);
      g.addColorStop(0, rgba(C.cyan, 0)); g.addColorStop(0.5, rgba(C.blue, 0.9)); g.addColorStop(1, rgba(C.gold, 0));
      c.fillStyle = g; c.fillRect(E.W / 2 - 460 * ul, 380, 920 * ul, 3);
      c.restore();
      const ps = S.at(1.2, 0.9);
      E.txt(c, 'points, slopes and a key recovered by hand', E.W / 2, 425 + (1 - ps) * 10, { size: 34, w: 500, al: 'center', col: C.dim, a: ps, ls: 1 });
      // beat 0: the black box from Lecture 11
      const p0 = S.p(0, 0.7, 0.2);
      const d0 = 1 - 0.55 * S.p(1, 0.6);
      if (p0 > 0) {
        const a = p0 * d0;
        E.panel(c, 160, 520, 720, 330, { tint: C.cyan, a, r: 22 });
        E.txt(c, 'LECTURE 14: A BLACK BOX', 190, 556, { size: 19, w: 800, col: C.cyan, ls: 3, a });
        E.node(c, 360, 610, 320, 150, '?', { col: C.cyan, a, size: 60 });
        E.chip(c, 250, 640, 'd', { col: C.gold, size: 26, mono: true, a });
        E.arrow(c, [[275, 640], [355, 660]], p0, { col: C.gold, lw: 2.5, a: d0 });
        E.chip(c, 790, 685, 'Q = d × G', { col: C.mint, size: 24, mono: true, a });
        E.arrow(c, [[682, 685], [722, 685]], p0, { col: C.mint, lw: 2.5, a: d0 });
        E.txt(c, 'easy', 520, 800, { size: 24, w: 800, al: 'right', col: C.mint, a: S.pw(0, 'is easy', 0.5) * d0 });
        E.txt(c, '·  undoing it is hard', 540, 800, { size: 24, w: 700, col: C.red, a: S.pw(0, 'undoing', 0.5) * d0 });
      }
      // beat 1: open the box: the toy curve
      const p1 = S.p(1, 0.7);
      if (p1 > 0) {
        E.panel(c, 1000, 520, 760, 330, { tint: C.gold, glow: C.gold, glowA: 0.3 * p1, a: p1, r: 22 });
        E.txt(c, 'THIS LECTURE: OPEN IT', 1030, 556, { size: 19, w: 800, col: C.gold, ls: 3, a: p1 });
        E.txt(c, 'y² = x³ + 2x + 2  (mod 17)', 1030, 620, { size: 32, w: 700, mono: true, a: p1 });
        E.txt(c, 'G = (5, 1)   ·   order 19', 1030, 676, { size: 26, w: 600, mono: true, col: C.dim, a: p1 });
        for (let k = 1; k <= 18; k++) {
          const pk2 = clamp((t - S.b(1) - 0.3 - k * 0.08) / 0.3);
          const x = 1050 + (k - 1) * 38, y = 770 + Math.sin(t * 2 + k) * 4;
          E.dot(c, x, y, 7, k === 1 ? C.gold : C.cyan, pk2, k === 1 ? 12 : 4);
        }
        E.txt(c, '18 points + O', 1380, 815, { size: 18, w: 600, al: 'center', col: C.faint, a: p1 });
      }
    },
  };

  // ================================================================ THE CURVE
  SC.curve = {
    head: 'The toy curve: {y² = x³ + 2x + 2}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      // left: over the reals
      E.panel(c, 100, 215, 640, 640, { tint: C.cyan, a: a0, r: 22 });
      E.txt(c, 'OVER THE REAL NUMBERS', 130, 252, { size: 18, w: 800, col: C.cyan, ls: 3, a: a0 });
      const draw = clamp((t - S.w(0, 'Over the real') + 0.2) / 1.2);
      c.save(); c.beginPath(); c.rect(120, 270, 600 * ease.inOut(draw) + 1, 570); c.clip();
      realPlot(c, 140, 290, 560, 540, a0, C.cyan);
      c.restore();
      E.txt(c, 'a smooth curve', 420, 815, { size: 20, w: 600, al: 'center', col: C.dim, a: draw });
      // right: mod 17
      const p1 = S.p(1, 0.6);
      const pts = [];
      for (let x = 0; x < 17; x++) for (let y = 0; y < 17; y++) if ((y * y - (x * x * x + 2 * x + 2)) % 17 === 0) pts.push([x, y]);
      if (p1 > 0) {
        E.panel(c, 790, 215, 1030, 640, { tint: C.cyan, a: p1, r: 22 });
        E.txt(c, 'MOD 17', 820, 252, { size: 18, w: 800, col: C.cyan, ls: 3, a: p1 });
        const map = grid(c, 880, 815, 32, p1);
        const pm = S.pw(1, 'mirrored', 0.6);
        // the mirror line y = 8.5
        line(c, map(-0.3, 8.5), map(16.3, 8.5), rgba(C.gold, 0.7), pm, { dash: [8, 7], lw: 2 });
        E.txt(c, 'y = 8.5', map(16.3, 8.5)[0] - 90, map(0, 8.5)[1] - 16, { size: 16, w: 700, col: C.gold, a: pm, mono: true });
        pts.forEach((q, i) => {
          const pp = clamp((t - S.b(1) - 0.3 - i * 0.12) / 0.35);
          const m = map(q[0], q[1]);
          E.dot(c, m[0], m[1], 8, C.cyan, pp, 10);
          if (q[1] < 9 && pm > 0) line(c, m, map(q[0], 17 - q[1]), rgba(C.gold, 0.4), pm, { lw: 1.5 });
        });
        // count + example
        E.txt(c, '18 points', 1580, 320, { size: 40, w: 800, al: 'center', col: C.cyan, a: S.pw(1, '18 scattered', 0.5), glow: 10 });
        E.txt(c, 'x = 5:  y = 1  and  16', 1580, 380, { size: 20, w: 600, al: 'center', mono: true, col: C.gold, a: pm });
        E.txt(c, '(1 + 16 = 17)', 1580, 410, { size: 18, w: 500, al: 'center', mono: true, col: C.dim, a: pm });
        // beat 2: O
        const p2 = S.pw(2, 'point at infinity', 0.6, 0, back);
        pop(c, 1580, 560, p2, (a) => {
          E.panel(c, 1440, 480, 280, 160, { tint: C.mint, glow: C.mint, glowA: 0.5 * a, a, r: 20 });
          E.txt(c, 'O', 1580, 535, { size: 56, w: 800, al: 'center', col: C.mint, a, glow: 14 });
          E.txt(c, 'point at infinity', 1580, 590, { size: 18, w: 700, al: 'center', col: C.dim, a });
          E.txt(c, 'P + O = P', 1580, 618, { size: 18, w: 600, al: 'center', col: C.dim, mono: true, a });
        });
        E.txt(c, '18 + 1 = 19 points', 1580, 700, { size: 28, w: 800, al: 'center', col: C.mint, a: S.pw(2, '19 points', 0.5) });
      }
    },
  };

  // ================================================================ ADDITION
  SC.add = {
    head: 'Adding points: the {chord} rule',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      E.panel(c, 100, 215, 640, 640, { tint: C.orange, a: a0, r: 22 });
      E.txt(c, 'THE PICTURE', 130, 252, { size: 18, w: 800, col: C.orange, ls: 3, a: a0 });
      const map = realPlot(c, 140, 290, 560, 540, a0, rgba(C.cyan, 0.75));
      // P, Q on the upper branch; R' the third point; R = P + Q
      const x1 = -0.7, y1 = Math.sqrt(f(-0.7)), x2 = 0.0, y2 = Math.sqrt(f(0.0));
      const m = (y2 - y1) / (x2 - x1), x3 = m * m - x1 - x2, y3p = y1 + m * (x3 - x1);
      const P = map(x1, y1), Q = map(x2, y2), Rp = map(x3, y3p), R = map(x3, -y3p);
      pt(c, P, 'P', C.gold, a0);
      pt(c, Q, 'Q', C.gold, a0, { dx: -6, dy: -24 });
      const pl = S.pw(0, 'draw the line', 0.8);
      const ext = (u) => map(u, y1 + m * (u - x1));
      E.arrow(c, [ext(-1.0), ext(2.45)], pl, { col: C.orange, lw: 2.5, head: 0 });
      const p3 = S.pw(0, 'third point', 0.5);
      pt(c, Rp, '', C.dim, p3, { r: 8, glow: 0 });
      E.txt(c, 'third point', Rp[0] - 14, Rp[1] - 26, { size: 17, w: 600, al: 'right', col: C.dim, a: p3 });
      const pf = S.pw(0, 'flip it', 0.6);
      line(c, Rp, R, C.orange, pf, { dash: [6, 6] });
      pt(c, R, 'P + Q', C.orange, pf, { dx: 16, dy: 0 });
      // right: the numbers
      const p1 = S.p(1, 0.6);
      if (p1 > 0) {
        E.panel(c, 790, 215, 1030, 640, { tint: C.orange, a: p1, r: 22 });
        E.txt(c, 'MOD 17:  G + 2G', 820, 252, { size: 18, w: 800, col: C.orange, ls: 3, a: p1 });
        step(c, [['(5, 1)', C.gold, 800], [' + ', C.ink, 500], ['(6, 3)', C.gold, 800]], 840, 320, p1, 34);
        step(c, [['slope  m = ', C.dim, 600], ['(3 − 1) / (6 − 5)', C.ink, 700], [' = ', C.ink, 500], ['2', C.orange, 800]], 840, 400, S.pw(1, 'the slope', 0.5), 30);
        const p2 = S.p(2, 0.5);
        step(c, [['x₃ = m² − x₁ − x₂', C.dim, 600], [' = 4 − 5 − 6 = −7 ≡ ', C.ink, 600], ['10', C.orange, 800]], 840, 480, p2, 30);
        step(c, [['y₃ = m(x₁ − x₃) − y₁', C.dim, 600], [' = 2(5 − 10) − 1 = −11 ≡ ', C.ink, 600], ['6', C.orange, 800]], 840, 560, S.pw(2, 'y is', 0.5), 30);
        const pr = S.pw(2, 'The sum', 0.6, 0, back);
        pop(c, 1300, 670, pr, (a) => E.chip(c, 1300, 670, '(5, 1) + (6, 3) = (10, 6)  =  3G', { col: C.orange, size: 30, mono: true, a, glow: true }));
        E.txt(c, 'check: 6² = 36 ≡ 2   and   10³ + 2·10 + 2 = 1022 ≡ 2   (mod 17)', 1300, 760, { size: 20, w: 600, al: 'center', mono: true, col: C.mint, a: S.pw(2, 'The sum', 0.5, 0.8) });
        E.txt(c, '“≡” means equal mod 17: −7 + 17 = 10', 1300, 810, { size: 18, w: 500, al: 'center', col: C.faint, a: p2 });
      }
    },
  };

  // ================================================================ DOUBLING
  SC.double = {
    head: 'Doubling: the {tangent} rule',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      E.panel(c, 100, 215, 640, 640, { tint: C.orange, a: a0, r: 22 });
      E.txt(c, 'THE PICTURE', 130, 252, { size: 18, w: 800, col: C.orange, ls: 3, a: a0 });
      const map = realPlot(c, 140, 290, 560, 540, a0, rgba(C.cyan, 0.75));
      const dm = 1 - 0.7 * S.pw(2, 'mirror image', 0.5);
      const x1 = -0.3, y1 = -Math.sqrt(f(-0.3));
      const m = (3 * x1 * x1 + 2) / (2 * y1), x3 = m * m - 2 * x1, y3p = y1 + m * (x3 - x1);
      const P = map(x1, y1), Rp = map(x3, y3p), R = map(x3, -y3p);
      pt(c, P, 'P', C.gold, a0 * dm, { dx: -30, dy: 22 });
      const ptg = S.pw(0, 'tangent', 0.8);
      const ext = (u) => map(u, y1 + m * (u - x1));
      E.arrow(c, [ext(-1.25), ext(2.0)], ptg, { col: C.orange, lw: 2.5, head: 0, a: dm });
      pt(c, Rp, '', C.dim, ptg * dm, { r: 7, glow: 0 });
      line(c, Rp, R, C.orange, S.pw(0, 'slope', 0.5) * dm, { dash: [6, 6] });
      pt(c, R, '2P', C.orange, S.pw(0, 'slope', 0.5) * dm, { dx: 16, dy: 4 });
      // beat 2: P + (−P) = O, the vertical line
      const pv = S.pw(2, 'mirror image', 0.6);
      if (pv > 0) {
        const xv = 0.6, yv = Math.sqrt(f(xv));
        const A = map(xv, yv), B = map(xv, -yv);
        line(c, map(xv, 4.7), map(xv, -4.7), C.mint, pv, { lw: 2.5 });
        pt(c, A, 'Q', C.mint, pv, { dx: 14, dy: -6 });
        pt(c, B, '−Q', C.mint, pv, { dx: 14, dy: 6 });
        E.txt(c, 'Q + (−Q) = O', 260, 315, { size: 24, w: 800, al: 'center', col: C.mint, mono: true, a: pv });
        E.txt(c, 'the line never comes back', 260, 345, { size: 17, w: 600, al: 'center', col: C.dim, a: pv });
      }
      // right: the numbers
      E.panel(c, 790, 215, 1030, 640, { tint: C.orange, a: a0, r: 22 });
      E.txt(c, 'MOD 17:  2G', 820, 252, { size: 18, w: 800, col: C.orange, ls: 3, a: a0 });
      step(c, [['m = (3x₁² + a) / 2y₁', C.ink, 700], ['     a = 2', C.dim, 500]], 840, 320, S.pw(0, 'slope 3', 0.5), 30);
      step(c, [['G = (5, 1):  m = ', C.dim, 600], ['(75 + 2) / 2 = 77 / 2', C.ink, 700]], 840, 390, S.pw(0, 'For G', 0.5), 30);
      const p1 = S.p(1, 0.5);
      if (p1 > 0) {
        E.panel(c, 830, 435, 950, 90, { tint: C.gold, a: p1, r: 16 });
        step(c, [['divide by 2 = multiply by 2⁻¹ = ', C.ink, 600], ['9', C.gold, 800], ['     since 2 · 9 = 18 ≡ 1', C.dim, 600]], 860, 480, p1, 28);
      }
      step(c, [['77 ≡ 9,   m = 9 · 9 = 81 ≡ ', C.ink, 600], ['13', C.orange, 800]], 840, 570, S.pw(1, 'So the slope', 0.5), 30);
      step(c, [['x₃ = 13² − 2·5 = 159 ≡ ', C.ink, 600], ['6', C.orange, 800], ['    y₃ = 13(5 − 6) − 1 ≡ ', C.ink, 600], ['3', C.orange, 800]], 840, 640, S.pw(2, 'That gives', 0.5), 28);
      const pr = S.pw(2, '2 G', 0.6, 0.3, back);
      pop(c, 1300, 740, pr, (a) => E.chip(c, 1300, 740, 'G + G = 2G = (6, 3)', { col: C.orange, size: 32, mono: true, a, glow: true }));
    },
  };

  // ================================================================ CYCLE
  SC.cycle = {
    head: 'Every multiple of {G}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      E.panel(c, 100, 215, 700, 660, { tint: C.orange, a: a0, r: 22 });
      const map = grid(c, 170, 820, 34, a0);
      const t0 = S.b(0) + 0.4, t1 = S.w(1, '19 G') - 0.2;
      const shown = clamp((t - t0) / (t1 - t0)) * 18;
      // all points dim
      for (let k = 1; k <= 18; k++) { const q = map(MULT[k][0], MULT[k][1]); E.dot(c, q[0], q[1], 6, C.faint, a0, 0); }
      for (let k = 1; k <= 18; k++) {
        const pk = clamp(shown - (k - 1));
        if (pk <= 0) break;
        const q = map(MULT[k][0], MULT[k][1]);
        if (k > 1) {
          const qp = map(MULT[k - 1][0], MULT[k - 1][1]);
          const latest = shown < k + 1.5;
          line(c, qp, [lerp(qp[0], q[0], pk), lerp(qp[1], q[1], pk)], rgba(C.orange, latest ? 0.8 : 0.25), 1, { lw: latest ? 2.5 : 1.5 });
        }
        const hot = shown >= k - 1 && shown < k + 0.6;
        E.dot(c, q[0], q[1], hot ? 11 : 8, k === 1 ? C.gold : C.orange, pk, hot ? 18 : 6);
        E.txt(c, String(k), q[0] + 12, q[1] - 14, { size: 15, w: 800, col: k === 1 ? C.gold : C.ink, a: pk, mono: true });
      }
      // right: the table of multiples
      E.panel(c, 850, 215, 970, 660, { tint: C.orange, a: a0, r: 22 });
      E.txt(c, 'k × G', 880, 252, { size: 18, w: 800, col: C.orange, ls: 3, a: a0, mono: true });
      for (let k = 1; k <= 19; k++) {
        const pk = k <= 18 ? clamp(shown - (k - 1)) : S.pw(1, '19 G', 0.5);
        const col = (k - 1) % 2, row = Math.floor((k - 1) / 2);
        const x = 890 + col * 300, y = 300 + row * 52;
        const label = (k < 10 ? ' ' : '') + k + 'G = ' + (k <= 18 ? PT(MULT[k]) : 'O');
        E.txt(c, label, x, y, { size: 24, w: 700, mono: true, col: k === 19 ? C.mint : C.ink, a: pk });
      }
      const p19 = S.pw(1, 'order n', 0.6, 0, back);
      pop(c, 1640, 420, p19, (a) => {
        E.panel(c, 1510, 330, 260, 180, { tint: C.mint, glow: C.mint, glowA: 0.5 * a, a, r: 20 });
        E.txt(c, 'order', 1640, 375, { size: 20, w: 700, al: 'center', col: C.dim, a });
        E.txt(c, 'n = 19', 1640, 430, { size: 42, w: 800, al: 'center', col: C.mint, mono: true, a, glow: 10 });
        E.txt(c, '19G = O', 1640, 478, { size: 20, w: 600, al: 'center', col: C.dim, mono: true, a });
      });
      const p2 = S.p(2, 0.6);
      if (p2 > 0) {
        E.panel(c, 1510, 560, 260, 200, { tint: C.gold, a: p2, r: 20 });
        E.txt(c, 'scalars mod n', 1640, 600, { size: 20, w: 800, al: 'center', col: C.gold, a: p2 });
        E.txt(c, '20G = G', 1640, 650, { size: 28, w: 800, al: 'center', mono: true, a: p2 });
        E.txt(c, '26G = 7G', 1640, 700, { size: 24, w: 600, al: 'center', mono: true, col: C.dim, a: p2 });
      }
    },
  };

  // ================================================================ DOUBLE-AND-ADD
  SC.dbladd = {
    head: '{Double-and-add}: 13G in five steps',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      // the bits of 13
      E.txt(c, '13 =', 640, 280, { size: 44, w: 800, al: 'right', mono: true, a: a0 });
      const bits = [1, 1, 0, 1];
      // the steps: [label, op, bit index]
      const steps = [['G', 'start', 0], ['2G', 'double', 1], ['3G', 'add G', 1], ['6G', 'double', 2], ['12G', 'double', 3], ['13G', 'add G', 3]];
      const tS = S.w(1, 'For each bit') + 0.6, dt = (S.w(1, '13 G') - tS) / 5;
      const cur = clamp(Math.floor((t - tS) / dt), -1, 5);
      bits.forEach((b, i) => {
        const pb = S.pw(0, '1 1 0 1', 0.4, i * 0.15, back);
        const on = cur >= 0 && steps[cur][2] === i;
        pop(c, 720 + i * 110, 280, pb, (a) => {
          E.panel(c, 680 + i * 110, 235, 80, 90, { tint: b ? C.orange : C.faint, glow: on ? C.orange : null, glowA: on ? 0.8 : 0, a, r: 14 });
          E.txt(c, String(b), 720 + i * 110, 282, { size: 46, w: 800, al: 'center', mono: true, col: b ? C.orange : C.dim, a });
        });
      });
      E.txt(c, 'binary', 1150, 282, { size: 22, w: 600, col: C.dim, a: S.pw(0, 'binary', 0.5) });
      // the chain
      const coords = [[5, 1], [6, 3], [10, 6], [16, 13], [0, 11], [16, 4]];
      steps.forEach((s, i) => {
        const p = i === 0 ? S.pw(1, 'For each bit', 0.5) : clamp((t - tS - (i - 1) * dt) / 0.5);
        const x = 130 + i * 285, y = 420;
        const last = i === 5;
        E.node(c, x, y, 230, 130, s[0], { col: last ? C.gold : C.orange, a: p, hot: (i === cur ? 0.6 : 0) + (last ? 0.4 * p : 0), mono: true, size: 36 });
        E.txt(c, PT(coords[i]), x + 115, y + 165, { size: 22, w: 700, al: 'center', mono: true, col: last ? C.gold : C.dim, a: p });
        if (i > 0) {
          const isAdd = s[1] !== 'double';
          E.arrow(c, [[x - 52, y + 65], [x - 4, y + 65]], p, { col: isAdd ? C.gold : C.orange, lw: 3 });
          E.txt(c, s[1], x - 28, y - 22, { size: 18, w: 800, al: 'center', col: isAdd ? C.gold : C.orange, a: p });
        }
      });
      const p5 = S.pw(1, '16 4', 0.6, 0.3, back);
      pop(c, E.W / 2, 660, p5, (a) => E.chip(c, E.W / 2, 660, '5 operations instead of 12 additions:  13G = (16, 4)', { col: C.gold, size: 28, a, glow: true }));
      // beat 2: at scale
      const p2 = S.p(2, 0.6);
      if (p2 > 0) {
        E.panel(c, 110, 720, 1700, 150, { tint: C.orange, a: p2, r: 20 });
        E.rich(c, [['256-bit d:  ', C.dim, 700], ['about 256 doublings + 128 additions', C.mint, 800]], 150, 770, { size: 30, a: p2 });
        E.rich(c, [['adding G one at a time:  ', C.dim, 700], ['about 2²⁵⁶ additions, never finishes', C.red, 700]], 150, 825, { size: 26, a: S.p(2, 0.6, 0.8) });
      }
    },
  };

  // ================================================================ JAVA (toy curve)
  SC.javatoy = {
    head: 'The toy curve in {Java}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const lines = [
        'static final BigInteger P = BigInteger.valueOf(17), A = BigInteger.TWO;',
        'static BigInteger[] add(BigInteger[] p1, BigInteger[] p2) {   // null = O',
        '    if (p1 == null) return p2;',
        '    if (p2 == null) return p1;',
        '    BigInteger x1 = p1[0], y1 = p1[1], x2 = p2[0], y2 = p2[1];',
        '    if (x1.equals(x2) && y1.add(y2).mod(P).signum() == 0) return null;',
        '    BigInteger m = x1.equals(x2)',
        '        ? x1.pow(2).multiply(BigInteger.valueOf(3)).add(A)',
        '              .multiply(y1.shiftLeft(1).modInverse(P))          // tangent',
        '        : y2.subtract(y1).multiply(x2.subtract(x1).modInverse(P)); // chord',
        '    BigInteger x3 = m.pow(2).subtract(x1).subtract(x2).mod(P);',
        '    return new BigInteger[] { x3, m.multiply(x1.subtract(x3)).subtract(y1).mod(P) };',
        '}',
        'static BigInteger[] mul(BigInteger k, BigInteger[] q) {      // double-and-add',
        '    BigInteger[] r = null;',
        '    for (int i = k.bitLength() - 1; i >= 0; i--) {',
        '        r = add(r, r);',
        '        if (k.testBit(i)) r = add(r, q);',
        '    }',
        '    return r;',
        '}',
      ];
      const hl = {};
      if (S.pw(0, 'mod inverse', 0.2) > 0 && S.p(1, 0.2) < 1) { hl[8] = C.orange; hl[9] = C.orange; }
      if (S.p(1, 0.2) > 0) { hl[2] = C.mint; hl[3] = C.mint; hl[5] = C.mint; }
      if (S.pw(1, 'mul', 0.2) > 0) { for (let i = 13; i <= 20; i++) hl[i] = C.gold; delete hl[2]; delete hl[3]; delete hl[5]; }
      E.codeCard(c, lines, 90, 212, 1240, { a: a0, size: 18, lh: 1.5, title: 'ToyEc.java', col: C.orange, glow: true, hl, hlW: 1200 });
      // output
      const p1 = S.pw(1, 'Run mul', 0.5);
      if (p1 > 0) {
        E.panel(c, 1370, 212, 450, 660, { tint: C.gold, a: p1, r: 18 });
        E.txt(c, 'OUTPUT', 1400, 246, { size: 17, w: 800, col: C.gold, ls: 3, a: p1 });
        for (let k = 1; k <= 19; k++) {
          const pk = clamp((t - S.w(1, 'Run mul') - 0.3 - k * 0.1) / 0.25);
          const col = k <= 10 ? 0 : 1, row = k <= 10 ? k - 1 : k - 11;
          E.txt(c, k + 'G = ' + (k <= 18 ? PT(MULT[k]) : 'O'), 1400 + col * 215, 292 + row * 56, { size: 19, w: 600, mono: true, col: k === 19 ? C.mint : C.ink, a: pk });
        }
      }
    },
  };

  // ================================================================ ECDLP
  SC.ecdlp = {
    head: 'The {elliptic-curve discrete log}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const dTop = 1 - 0.4 * S.p(1, 0.6);
      E.panel(c, 110, 220, 1700, 330, { tint: C.orange, a: a0 * dTop, r: 22 });
      E.rich(c, [['given  ', C.dim, 600], ['Q = (0, 6)', C.mint, 800], ['   find  ', C.dim, 600], ['d', C.gold, 800], ['  with  ', C.dim, 600], ['d × G = Q', C.ink, 800]], 150, 275, { size: 32, a: a0 * dTop });
      const tS = S.w(0, 'try them all'), dt = 0.32;
      for (let k = 1; k <= 7; k++) {
        const p = clamp((t - tS - (k - 1) * dt) / 0.3);
        const x = 150 + (k - 1) * 232, y = 370;
        const hit = k === 7;
        E.panel(c, x, y, 210, 110, { tint: hit ? C.mint : C.orange, glow: hit ? C.mint : null, glowA: hit ? 0.7 * p : 0, a: p * dTop, r: 16 });
        E.txt(c, k + 'G', x + 105, y + 36, { size: 24, w: 800, al: 'center', mono: true, col: hit ? C.mint : C.orange, a: p * dTop });
        E.txt(c, PT(MULT[k]), x + 105, y + 76, { size: 22, w: 600, al: 'center', mono: true, a: p * dTop });
        if (hit) E.check(c, x + 190, y + 10, 26, C.mint, clamp(p * 1.5 - 0.3), dTop);
        else E.cross(c, x + 190, y + 12, 18, C.red, p, 0.8 * dTop);
      }
      E.txt(c, 'd = 7', 1700, 510, { size: 34, w: 800, al: 'right', mono: true, col: C.mint, a: S.pw(0, 'd is 7', 0.5) * dTop, glow: 10 });
      // beat 1: at 256 bits
      const p1 = S.p(1, 0.6);
      if (p1 > 0) {
        E.panel(c, 110, 580, 1700, 290, { tint: C.gold, glow: C.gold, glowA: 0.3 * p1, a: p1, r: 22 });
        E.txt(c, 'AT 256 BITS', 140, 616, { size: 18, w: 800, col: C.gold, ls: 3, a: p1 });
        E.rich(c, [['n ≈ 2²⁵⁶', C.ink, 800], ['   best known attacks ≈ √n = ', C.dim, 600], ['2¹²⁸ steps', C.gold, 800]], 140, 676, { size: 32, a: S.pw(1, 'square root', 0.5) });
        const rows = [
          { cells: ['ECDH / ECDSA, 256-bit curve', '256-bit keys', '≈ 128-bit security'], hl: C.gold, hlA: 0.25 },
          { cells: ['RSA or finite-field DH', '3072-bit keys', '≈ 128-bit security'] },
        ];
        E.table(c, 140, 720, [{ w: 640 }, { w: 400 }, { w: 400 }], rows, { rh: 56, size: 26, a: S.pw(1, 'as strong as', 0.5) });
      }
    },
  };

  // ================================================================ NAMED CURVES
  SC.named = {
    head: 'The {named curves}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const rows = [
        { cells: ['P-256', 'y² = x³ − 3x + b', '2²⁵⁶ − 2²²⁴ + 2¹⁹² + 2⁹⁶ − 1', '1', 'ECDSA, JWT ES256', '"secp256r1"'], beat: 0, col: C.cyan },
        { cells: ['secp256k1', 'y² = x³ + 7', '2²⁵⁶ − 2³² − 977', '1', 'Bitcoin, Ethereum', 'Bouncy Castle'], beat: 1, col: C.gold },
        { cells: ['Curve25519', 'y² = x³ + 486662x² + x', '2²⁵⁵ − 19', '8', 'X25519', '"X25519"'], beat: 2, col: C.mint },
        { cells: ['edwards25519', '−x² + y² = 1 + d·x²y²', '2²⁵⁵ − 19', '8', 'Ed25519', '"Ed25519"'], beat: 2, col: C.mint },
      ].map((r, i) => {
        const a = i === 3 ? S.pw(2, 'Ed twenty-five', 0.5) : S.p(r.beat, 0.6, r.beat === 0 ? 0.2 : 0);
        const on = S.t >= S.b(r.beat) && (r.beat === 2 || S.t < S.b(r.beat + 1));
        return { cells: r.cells, a, hl: r.col, hlA: on ? 0.22 : 0.06 };
      });
      E.table(c, 90, 230, [{ w: 250 }, { w: 380 }, { w: 400 }, { w: 130, al: 'center' }, { w: 290 }, { w: 290 }], rows,
        { header: ['curve', 'equation (mod p)', 'prime p', 'cofactor', 'used for', 'Java 21'], rh: 76, size: 23, a: a0 });
      // notes
      const n0 = S.p(0, 0.6, 0.6) * (1 - 0.5 * S.p(1, 0.5)) * (1 - S.p(2, 0.4));
      E.chip(c, 420, 640, 'a = −3 makes doubling a little faster', { col: C.cyan, size: 21, a: n0 });
      const n1 = S.pw(1, 'J D K', 0.6);
      if (n1 > 0) {
        E.codeCard(c, [
          'KeyPairGenerator.getInstance("EC").initialize(new ECGenParameterSpec("secp256k1"));',
          '// InvalidAlgorithmParameterException: Curve not supported: secp256k1 (1.3.132.0.10)',
        ], 90, 690, 1180, { a: n1 * (1 - 0.4 * S.p(2, 0.5)), size: 19, title: 'JDK 21, built-in SunEC provider', col: C.gold, hl: { 1: C.red }, hlW: 1140 });
        E.panel(c, 1310, 690, 510, 150, { tint: C.gold, a: S.pw(1, 'Bouncy Castle', 0.5) * (1 - 0.4 * S.p(2, 0.5)), r: 18 });
        E.para(c, 'Use Bouncy Castle\'s provider for secp256k1 keys and signatures', 1340, 738, 460, { size: 22, w: 600, a: S.pw(1, 'Bouncy Castle', 0.5) * (1 - 0.4 * S.p(2, 0.5)), lh: 1.3 });
      }
      E.chip(c, 1120, 640, 'one curve, two shapes: X25519 for key exchange, Ed25519 for signatures', { col: C.mint, size: 21, a: S.pw(2, 'underlies', 0.5) });
    },
  };

  // ================================================================ X25519 LADDER
  SC.ladder = {
    head: 'X25519 and the {Montgomery ladder}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const dTop = 1 - 0.45 * S.p(2, 0.5);
      E.panel(c, 100, 215, 1060, 470, { tint: C.gold, a: a0 * dTop, r: 22 });
      E.txt(c, 'LADDER FOR 13G  (x only)', 130, 252, { size: 18, w: 800, col: C.gold, ls: 3, a: a0 * dTop });
      const rows = [
        { cells: ['start', '', 'O', 'G', ''] },
        { cells: ['1', 'R0 + R1,  2·R1', 'G', '2G', 'add + double'] },
        { cells: ['1', 'R0 + R1,  2·R1', '3G', '4G', 'add + double'] },
        { cells: ['0', 'R0 + R1,  2·R0', '6G', '7G', 'add + double'] },
        { cells: ['1', 'R0 + R1,  2·R1', '13G', '14G', 'add + double'] },
      ].map((r, i) => {
        const p = clamp((t - S.w(0, 'Montgomery ladder') - i * 0.6) / 0.4);
        return { ...r, a: p * dTop, hl: i === 4 ? C.gold : null, hlA: 0.25, cellCols: [C.gold, C.dim, C.ink, C.ink, C.mint] };
      });
      E.table(c, 130, 280, [{ w: 110, al: 'center' }, { w: 330 }, { w: 150, al: 'center' }, { w: 150, al: 'center' }, { w: 260 }], rows,
        { header: ['bit', 'step', 'R0', 'R1', 'cost'], rh: 60, size: 24, mono: true, a: a0 * dTop });
      E.txt(c, 'R1 − R0 = G at every step, which is what makes x-only addition possible', 630, 655, { size: 19, w: 600, al: 'center', col: C.dim, a: S.pw(0, 'one double', 0.5) * dTop });
      // right: constant work
      const p1 = S.p(1, 0.6);
      E.panel(c, 1200, 215, 620, 470, { tint: C.mint, a: p1 * dTop, r: 22 });
      if (p1 > 0) {
        E.txt(c, 'SAME WORK FOR 0 AND 1', 1230, 252, { size: 18, w: 800, col: C.mint, ls: 3, a: p1 * dTop });
        [['double-and-add', [1, 1, 0, 1], C.red], ['Montgomery ladder', [1, 1, 1, 1], C.mint]].forEach((r, i) => {
          const y = 320 + i * 170;
          E.txt(c, r[0], 1230, y, { size: 22, w: 700, col: r[2], a: p1 * dTop });
          r[1].forEach((w, j) => {
            const h = 30 + (w ? 60 : 0);
            const x = 1240 + j * 130;
            c.save(); c.globalAlpha *= p1 * dTop; E.rr(c, x, y + 120 - h, 90, h, 8); c.fillStyle = rgba(r[2], 0.4); c.fill(); c.restore();
            E.txt(c, ['1', '1', '0', '1'][j], x + 45, y + 140, { size: 16, w: 700, al: 'center', mono: true, col: C.dim, a: p1 * dTop });
          });
        });
        E.txt(c, 'bar = time per bit', 1520, 660, { size: 17, w: 600, al: 'center', col: C.faint, a: p1 * dTop });
      }
      // beat 2: cofactor and clamping
      const p2 = S.p(2, 0.6);
      if (p2 > 0) {
        E.panel(c, 100, 710, 1720, 170, { tint: C.gold, glow: C.gold, glowA: 0.3 * p2, a: p2, r: 22 });
        E.rich(c, [['points = 8 × ℓ', C.gold, 800], ['   (ℓ a prime near 2²⁵²):  cofactor 8', C.ink, 600]], 140, 760, { size: 28, a: p2 });
        E.txt(c, 'the private key’s low three bits are cleared, so it is a multiple of 8', 140, 820, { size: 24, w: 600, col: C.dim, a: S.pw(2, 'low three bits', 0.5) });
        for (let i = 0; i < 8; i++) {
          const bit = i >= 5 ? (S.pw(2, 'cleared', 0.4) > 0.5 ? '0' : '1') : '10110'[i];
          E.panel(c, 1340 + i * 54, 790, 46, 56, { tint: i >= 5 ? C.red : C.faint, a: p2, r: 8 });
          E.txt(c, bit, 1363 + i * 54, 819, { size: 26, w: 800, al: 'center', mono: true, col: i >= 5 ? C.red : C.ink, a: p2 });
        }
        E.txt(c, 'lowest byte', 1550, 862, { size: 15, w: 600, al: 'center', col: C.faint, a: p2 });
      }
    },
  };

  // ================================================================ EDWARDS
  SC.edwards = {
    head: 'Ed25519 and the {Edwards form}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      // left: the Weierstrass branches
      E.panel(c, 100, 215, 820, 420, { tint: C.orange, a: a0, r: 22 });
      E.txt(c, 'THE TOY FORMULA: SPECIAL CASES', 130, 252, { size: 18, w: 800, col: C.orange, ls: 3, a: a0 });
      ['P = O  or  Q = O ?', 'Q = −P ?  → O', 'P = Q ?  → tangent', 'else  → chord'].forEach((s, i) => {
        const p = clamp((t - 0.3 - i * 0.25) / 0.4);
        E.txt(c, s, 150, 320 + i * 72, { size: 28, w: 700, mono: true, col: i < 3 ? C.orange : C.ink, a: p });
      });
      E.txt(c, 'every branch is a chance for a bug', 510, 600, { size: 20, w: 600, al: 'center', col: C.dim, a: S.pw(0, 'no special cases', 0.5) });
      // right: one formula
      E.panel(c, 980, 215, 840, 420, { tint: C.gold, glow: C.gold, glowA: 0.35 * S.pw(0, 'complete', 0.5), a: a0, r: 22 });
      E.txt(c, 'EDWARDS: ONE COMPLETE FORMULA', 1010, 252, { size: 18, w: 800, col: C.gold, ls: 3, a: a0 });
      const pf = S.pw(0, 'Edwards form', 0.6);
      E.txt(c, '−x² + y² = 1 + d·x²y²', 1400, 320, { size: 30, w: 700, al: 'center', mono: true, a: pf });
      const pc = S.pw(0, 'complete', 0.6);
      E.txt(c, 'x₃ = (x₁y₂ + y₁x₂) / (1 + d·x₁x₂y₁y₂)', 1400, 410, { size: 26, w: 600, al: 'center', mono: true, col: C.gold, a: pc });
      E.txt(c, 'y₃ = (y₁y₂ + x₁x₂) / (1 − d·x₁x₂y₁y₂)', 1400, 465, { size: 26, w: 600, al: 'center', mono: true, col: C.gold, a: pc });
      E.chip(c, 1400, 560, 'adding, doubling and O: the same code', { col: C.mint, size: 22, a: S.pw(0, 'no special cases', 0.5) });
      // beat 1: the public key encoding
      const p1 = S.p(1, 0.6);
      if (p1 > 0) {
        E.panel(c, 100, 670, 1720, 200, { tint: C.gold, a: p1, r: 22 });
        E.txt(c, 'PUBLIC KEY  ·  32 BYTES', 130, 706, { size: 18, w: 800, col: C.gold, ls: 3, a: p1 });
        const W0 = 1500;
        c.save(); c.globalAlpha *= p1;
        E.rr(c, 160, 740, W0 * 255 / 256, 70, 10); c.fillStyle = rgba(C.cyan, 0.28); c.fill();
        E.rr(c, 160 + W0 * 255 / 256 + 4, 740, 24, 70, 6); c.fillStyle = rgba(C.pink, 0.7); c.fill();
        c.restore();
        E.txt(c, 'y  (255 bits)', 160 + W0 / 2, 775, { size: 26, w: 800, al: 'center', mono: true, a: p1 });
        E.txt(c, 'sign of x', 1700, 836, { size: 19, w: 700, al: 'right', col: C.pink, a: S.pw(1, 'sign bit', 0.5) });
        E.txt(c, 'x is recomputed from the curve equation', 160, 836, { size: 19, w: 600, col: C.dim, a: S.pw(1, 'sign bit', 0.5) });
      }
    },
  };

  // ================================================================ ECDSA SIGN (toy)
  SC.sign = {
    head: '{ECDSA} on the toy curve',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      // left: keys and nonce
      E.panel(c, 100, 215, 620, 660, { tint: C.pink, a: a0, r: 22 });
      E.txt(c, 'KEYS  ·  MOD n = 19', 130, 252, { size: 18, w: 800, col: C.pink, ls: 3, a: a0 });
      step(c, [['d = 7', C.red, 800], ['   private key', C.dim, 600]], 140, 320, S.pw(0, 'Private key', 0.5), 30);
      step(c, [['Q = 7G = (0, 6)', C.mint, 800], ['   public', C.dim, 600]], 140, 385, S.pw(0, 'public key', 0.5), 30);
      const p1 = S.p(1, 0.5);
      if (p1 > 0) {
        E.panel(c, 130, 440, 560, 200, { tint: C.pink, glow: C.pink, glowA: 0.4 * p1, a: p1, r: 18 });
        step(c, [['k = 3', C.pink, 800], ['   the nonce, secret', C.dim, 600]], 160, 490, p1, 30);
        step(c, [['3G = (10, 6)', C.ink, 700]], 160, 550, S.pw(1, '3 G', 0.5), 30);
        step(c, [['r = x of 3G = ', C.dim, 600], ['10', C.gold, 800]], 160, 605, S.pw(1, 'so r', 0.5), 30);
      }
      E.txt(c, 'real ECDSA: r = x mod n', 410, 690, { size: 20, w: 600, al: 'center', col: C.dim, a: p1 });
      // right: s
      const p2 = S.p(2, 0.6);
      E.panel(c, 760, 215, 1060, 660, { tint: C.pink, a: p2, r: 22 });
      if (p2 > 0) {
        E.txt(c, 'SIGN', 790, 252, { size: 18, w: 800, col: C.pink, ls: 3, a: p2 });
        step(c, [['s = (', C.ink, 700], ['z', C.cyan, 800], [' + ', C.ink, 700], ['r', C.gold, 800], ['·', C.ink, 700], ['d', C.red, 800], [') / ', C.ink, 700], ['k', C.pink, 800], ['  mod 19', C.dim, 600]], 800, 320, p2, 34);
        step(c, [['z₁ = 4:  ', C.cyan, 800], ['(4 + 70) / 3  →  17 · 3⁻¹ = 17 · 13 ≡ ', C.ink, 600], ['12', C.gold, 800]], 800, 400, S.pw(2, 'toy hash', 0.5), 27);
        E.txt(c, '3⁻¹ = 13, since 3 · 13 = 39 ≡ 1 (mod 19)', 830, 445, { size: 19, w: 500, col: C.dim, mono: true, a: S.pw(2, '17 times 13', 0.5) });
        const p3 = S.p(3, 0.5);
        step(c, [['z₂ = 11: ', C.cyan, 800], ['(11 + 70) / 3  →  5 · 13 = 65 ≡ ', C.ink, 600], ['8', C.gold, 800]], 800, 510, p3, 27);
        // the two signatures
        [['message 1', '(r, s₁) = (10, 12)'], ['message 2', '(r, s₂) = (10, 8)']].forEach((m, i) => {
          const p = i === 0 ? S.pw(2, 'which is 12', 0.5) : S.pw(3, 's is 8', 0.5);
          const x = 800 + i * 500;
          E.panel(c, x, 580, 470, 180, { tint: C.gold, a: p, r: 18 });
          E.txt(c, m[0], x + 25, 615, { size: 18, w: 700, col: C.dim, a: p });
          E.txt(c, m[1], x + 25, 665, { size: 28, w: 800, mono: true, col: C.gold, a: p });
          const pv = S.pw(3, 'Both verify', 0.5, i * 0.2);
          E.check(c, x + 40, 722, 22, C.mint, pv, 1);
          E.txt(c, i === 0 ? '13G + 4Q = (10, 6)' : '18G + 6Q = (10, 6)', x + 70, 722, { size: 20, w: 600, mono: true, col: C.mint, a: pv });
        });
        E.txt(c, 'verify: w = s⁻¹, then (z·w)G + (r·w)Q must have x = r', 1290, 815, { size: 19, w: 600, al: 'center', col: C.dim, a: S.pw(3, 'Both verify', 0.5) });
      }
    },
  };

  // ================================================================ RECOVER (toy)
  SC.recover = {
    head: 'Recovering the key {by hand}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      // the two signatures with the same r
      E.panel(c, 100, 215, 1720, 120, { tint: C.pink, a: a0, r: 22 });
      E.emoji(c, '🕵️', 160, 275, 46, a0);
      E.rich(c, [['public:  ', C.dim, 600], ['z₁ = 4, (', C.ink, 700], ['10', C.gold, 800], [', 12)', C.ink, 700], ['     z₂ = 11, (', C.ink, 700], ['10', C.gold, 800], [', 8)', C.ink, 700]], 210, 277, { size: 30, a: a0 });
      E.chip(c, 1640, 275, 'same r → same k', { col: C.gold, size: 22, a: S.pw(0, 'Same r', 0.5), glow: true });
      // k
      const p1 = S.p(1, 0.6);
      if (p1 > 0) {
        E.panel(c, 100, 360, 1720, 170, { tint: C.pink, a: p1, r: 22 });
        step(c, [['k', C.pink, 800], [' = (z₁ − z₂) / (s₁ − s₂) = ', C.ink, 600], ['−7 / 4', C.ink, 800]], 140, 410, p1, 32);
        step(c, [['−7 ≡ 12,   4⁻¹ = 5 (4·5 = 20 ≡ 1),   12 · 5 = 60 ≡ ', C.dim, 600], ['3', C.pink, 800]], 140, 475, S.pw(1, '12 times 5', 0.5), 28);
        const pk = S.pw(1, '3 mod 19', 0.5, 0, back);
        pop(c, 1660, 445, pk, (a) => E.chip(c, 1660, 445, 'k = 3', { col: C.pink, size: 34, mono: true, a, glow: true }));
      }
      // d
      const p2 = S.p(2, 0.6);
      if (p2 > 0) {
        E.panel(c, 100, 555, 1720, 170, { tint: C.red, a: p2, r: 22 });
        step(c, [['d', C.red, 800], [' = (s₁·k − z₁) / r = (36 − 4) / 10 = ', C.ink, 600], ['32 / 10', C.ink, 800]], 140, 605, p2, 32);
        step(c, [['32 ≡ 13,   10⁻¹ = 2 (10·2 = 20 ≡ 1),   13 · 2 = 26 ≡ ', C.dim, 600], ['7', C.red, 800]], 140, 670, S.pw(2, '13 times 2', 0.5), 28);
        const pd = S.pw(2, '7 mod 19', 0.5, 0, back);
        pop(c, 1660, 640, pd, (a) => E.chip(c, 1660, 640, 'd = 7', { col: C.red, size: 34, mono: true, a, glow: true }));
      }
      // check
      const p3 = S.p(3, 0.6);
      lesson(c, 100, 760, 1720, 'CHECK', '7G = (0, 6) = Q, the public key: private key recovered from public data', C.mint, p3, 27);
    },
  };

  // ================================================================ RECOVER (Java)
  SC.recjava = {
    head: 'The same attack in {Java}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const lines = [
        'BigInteger n = BigInteger.valueOf(19);',
        'BigInteger r = BigInteger.TEN;',
        'BigInteger z1 = BigInteger.valueOf(4),  s1 = BigInteger.valueOf(12);',
        'BigInteger z2 = BigInteger.valueOf(11), s2 = BigInteger.valueOf(8);',
        '',
        'BigInteger k = z1.subtract(z2).multiply(s1.subtract(s2).modInverse(n)).mod(n);   // 3',
        'BigInteger d = s1.multiply(k).subtract(z1).multiply(r.modInverse(n)).mod(n);     // 7',
        'BigInteger[] q = mul(d, g);                                       // (0, 6) = Q',
      ];
      const hl = S.pw(0, 'two lines', 0.3) > 0 ? { 5: C.pink, 6: C.red } : {};
      E.codeCard(c, lines, 90, 220, 1300, { a: a0, size: 20, title: 'ToyEc.java (main)', col: C.pink, glow: true, hl, hlW: 1260 });
      E.panel(c, 1430, 220, 390, 300, { tint: C.mint, a: S.pw(0, 'two lines', 0.5), r: 18 });
      E.txt(c, 'OUTPUT', 1460, 256, { size: 17, w: 800, col: C.mint, ls: 3, a: S.pw(0, 'two lines', 0.5) });
      E.txt(c, 'k = 3, d = 7,', 1460, 320, { size: 24, w: 700, mono: true, a: S.pw(0, 'two lines', 0.5, 0.4) });
      E.txt(c, 'dG = (0, 6)', 1460, 365, { size: 24, w: 700, mono: true, a: S.pw(0, 'two lines', 0.5, 0.6) });
      E.para(c, 'with a real n (256 bits), the code is identical', 1460, 430, 340, { size: 19, w: 600, col: C.dim, a: S.pw(0, 'break a real', 0.5), lh: 1.3 });
      // beat 1: the fix
      const p1 = S.p(1, 0.6);
      if (p1 > 0) {
        E.panel(c, 90, 600, 860, 260, { tint: C.red, a: p1, r: 22 });
        E.emoji(c, '💸', 150, 660, 46, p1);
        E.txt(c, 'WALLETS', 200, 660, { size: 18, w: 800, col: C.red, ls: 3, a: p1 });
        E.para(c, 'A repeated or predictable k on secp256k1 lets anyone who scans the blockchain compute the key and move the coins.', 130, 720, 790, { size: 23, w: 600, a: p1, lh: 1.35 });
        const pf = S.pw(1, 'deterministic', 0.6);
        E.panel(c, 990, 600, 830, 260, { tint: C.mint, glow: C.mint, glowA: 0.4 * pf, a: pf, r: 22 });
        E.txt(c, 'THE FIX: DETERMINISTIC NONCES', 1020, 640, { size: 18, w: 800, col: C.mint, ls: 3, a: pf });
        E.rich(c, [['RFC 6979   ', C.mint, 800], ['k from HMAC(d, hash)', C.ink, 600]], 1020, 710, { size: 26, a: S.pw(1, 'R F C', 0.5) });
        E.rich(c, [['Ed25519    ', C.mint, 800], ['nonce from SHA-512(secret, message)', C.ink, 600]], 1020, 770, { size: 26, a: S.pw(1, 'Ed twenty', 0.5) });
        E.txt(c, 'as in Lecture 13', 1790, 830, { size: 17, w: 600, al: 'right', col: C.faint, a: pf });
      }
    },
  };

  // ================================================================ INVALID CURVE
  SC.invalid = {
    head: '{Invalid-curve} attacks',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const dAll = 1 - 0.2 * S.p(3, 0.5);
      // top: formulas use a, never b
      E.panel(c, 100, 215, 1720, 100, { tint: C.violet, a: a0 * dAll, r: 22 });
      E.rich(c, [['m = (3x₁² + ', C.ink, 600], ['a', C.mint, 800], [') / 2y₁', C.ink, 600], ['      x₃ = m² − x₁ − x₂', C.ink, 600], ['      no ', C.dim, 600], ['b', C.red, 800], [' anywhere', C.dim, 600]], 140, 266, { size: 30, a: a0 * dAll });
      // left: grid with our curve and the bad points
      const p1 = S.p(1, 0.6);
      E.panel(c, 100, 340, 560, 545, { tint: C.violet, a: p1 * dAll, r: 22 });
      const map = grid(c, 160, 828, 27, p1 * dAll, C.violet, { labels: false });
      for (let k = 1; k <= 18; k++) { const q = map(MULT[k][0], MULT[k][1]); E.dot(c, q[0], q[1], 5, C.cyan, 0.55 * p1 * dAll, 0); }
      const bad = [[8, 1], [9, 4], [9, 13], [8, 16]];
      bad.forEach((b, i) => {
        const pb = i === 0 ? S.pw(1, 'Mallory sends', 0.5) : S.pw(1, 'order 5', 0.4, i * 0.15);
        const q = map(b[0], b[1]);
        E.dot(c, q[0], q[1], i === 0 ? 10 : 7, C.violet, pb * dAll, 14);
        if (i > 0) { const qp = map(bad[i - 1][0], bad[i - 1][1]); line(c, qp, q, rgba(C.violet, 0.6), pb * dAll, { dash: [5, 5] }); }
      });
      const qb = map(8, 1);
      E.txt(c, '(8, 1)', qb[0] + 14, qb[1] - 18, { size: 18, w: 800, mono: true, col: C.violet, a: S.pw(1, 'Mallory sends', 0.5) * dAll });
      const q2 = map(9, 4);
      E.txt(c, '2P = (9, 4)', q2[0] + 14, q2[1] - 4, { size: 18, w: 800, mono: true, col: C.gold, a: S.pw(2, '9 4', 0.5) * dAll });
      E.txt(c, 'cyan: our curve   violet: y² = x³ + 2x', 380, 870, { size: 15, w: 600, al: 'center', col: C.faint, a: p1 * dAll });
      // right: the steps
      if (p1 > 0) {
        E.panel(c, 700, 340, 1120, 545, { tint: C.violet, a: p1 * dAll, r: 22 });
        step(c, [['P = (8, 1):  ', C.violet, 800], ['1² = 1,  but  8³ + 2·8 + 2 ≡ 3', C.ink, 600], ['  not on our curve', C.red, 700]], 730, 395, S.pw(1, 'not on our curve', 0.5), 25);
        step(c, [['on  y² = x³ + 2x  it has ', C.dim, 600], ['order 5', C.violet, 800], [':  P, 2P, 3P, 4P, O', C.dim, 600]], 730, 440, S.pw(1, 'order 5', 0.5), 25);
        step(c, [['Bob:  7 · P = (9, 4) = 2P', C.ink, 700], ['   →   ', C.dim, 600], ['d ≡ 2 (mod 5)', C.gold, 800]], 730, 500, S.pw(2, 'times it', 0.5), 27);
        step(c, [['(7, 1), order 3:  7 · P = P', C.ink, 700], ['   →   ', C.dim, 600], ['d ≡ 1 (mod 3)', C.gold, 800]], 730, 548, S.pw(2, 'order 3', 0.5), 27);
        step(c, [['both  →  ', C.dim, 600], ['d ≡ 7 (mod 15)', C.red, 800], ['   and d < 19, so d = 7', C.ink, 600]], 730, 596, S.pw(2, 'so d is 7', 0.5), 27);
        E.txt(c, 'real attacks: many small orders, combined into the whole key', 1260, 638, { size: 19, w: 600, al: 'center', col: C.dim, a: S.pw(2, 'so d is 7', 0.5, 0.6) });
      }
      // beat 3: the defence
      const p3 = S.p(3, 0.6);
      if (p3 > 0) {
        E.panel(c, 700, 665, 1120, 220, { tint: C.mint, glow: C.mint, glowA: 0.5 * p3, a: p3, r: 22, fill: 'rgba(16,20,27,0.92)' });
        E.txt(c, 'THE DEFENCE: VALIDATE EVERY POINT', 730, 693, { size: 18, w: 800, col: C.mint, ls: 3, a: p3 });
        E.txt(c, 'y² ≡ x³ + a·x + b  (mod p)   and   P ≠ O', 730, 735, { size: 28, w: 700, mono: true, a: S.pw(3, 'curve equation', 0.5) });
        E.txt(c, 'JDK ECDH, off-curve key:', 730, 780, { size: 21, w: 700, col: C.dim, a: S.pw(3, 'E C D H does', 0.5) });
        E.txt(c, 'InvalidKeyException: Point is not on curve', 1010, 780, { size: 21, w: 600, mono: true, col: C.mint, a: S.pw(3, 'E C D H does', 0.5) });
        E.txt(c, 'X25519: the curve and its “twist” are both safe, so any 32 bytes work', 730, 838, { size: 21, w: 600, col: C.gold, a: S.pw(3, 'any 32 bytes', 0.5) });
      }
    },
  };

  // ================================================================ WHERE YOU'LL MEET IT
  SC.meet = {
    head: 'Where you’ll {meet it}',
    draw(c, S) {
      const t = S.t;
      const cards = [
        ['🧭', 'Choosing a curve', 'Ed25519 / X25519 for new designs, P-256 when a standard asks, secp256k1 for blockchains', 0, 'choosing a curve'],
        ['🔑', 'Key formats', 'P-256 point: 65 bytes (04 ‖ x ‖ y) or 33 compressed; Curve25519 keys: 32 bytes', 0, 'key formats'],
        ['💸', 'Wallet and signing bugs', 'a reused or biased ECDSA nonce gives the key away', 0, 'wallet and signing'],
        ['🔍', 'Code review', 'repeated r values, hand-written curve maths, points nobody validated', 1, 'In review'],
      ];
      cards.forEach((k, i) => {
        const p = S.pw(k[3], k[4], 0.6, 0, back);
        const x = 110 + (i % 2) * 870, y = 230 + Math.floor(i / 2) * 320;
        pop(c, x + 410, y + 140, p, (a) => {
          E.panel(c, x, y, 830, 280, { tint: C.mint, a, r: 22 });
          E.emoji(c, k[0], x + 60, y + 70, 50, a);
          E.txt(c, k[1], x + 110, y + 72, { size: 30, w: 800, col: C.mint, a });
          E.para(c, k[2], x + 40, y + 150, 750, { size: 25, w: 600, a, lh: 1.35 });
        });
      });
    },
  };

  // ================================================================ RECAP
  SC.recap = {
    head: '{Recap}',
    draw(c, S) {
      const t = S.t;
      const items = [
        ['Chords and tangents mod p', 'double-and-add makes d × G fast; undoing it is the hard problem', C.orange, 0, 'Chords'],
        ['Named curves', 'P-256, secp256k1, Curve25519 (X25519, ladder), edwards25519 (Ed25519)', C.gold, 0, 'double-and-add'],
        ['A reused nonce', 'k = (z₁ − z₂)/(s₁ − s₂), d = (s₁k − z₁)/r: the key in two lines', C.pink, 1, 'reused nonce'],
        ['Unvalidated points', 'leak the key piece by piece: check the curve equation first', C.violet, 1, 'unvalidated'],
      ];
      items.forEach((it, i) => {
        const p = S.pw(it[3], it[4], 0.6);
        if (p <= 0) return;
        const y = 230 + i * 160;
        E.panel(c, 110 + (1 - ease.out(p)) * 40, y, 1700, 136, { tint: it[2], a: p, r: 22 });
        E.dot(c, 170, y + 68, 12, it[2], p, 14);
        E.txt(c, it[0], 210, y + 44, { size: 30, w: 800, col: it[2], a: p });
        E.txt(c, it[1], 210, y + 96, { size: 25, w: 600, a: p });
      });
    },
  };
})();
