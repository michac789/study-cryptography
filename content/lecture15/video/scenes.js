/* Lecture 15 video scenes (Inside Elliptic Curves). Registered with LV.def(15); see tools/video/README.md.
   Each scene: draw(c, S, E). Every frame is a pure function of S.t.
   Every toy-curve number below was checked with a BigInteger toy-curve program (JDK 21). */
(function () {
  'use strict';
  const SC = window.LV.def(15);
  const E = window.ENGINE;
  const { C, clamp, lerp, ease, rgba } = E;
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
  function bitRow(c, x, y, bits, a, cols) {
    bits.forEach((b, i) => {
      const col = cols[i] || C.faint;
      E.panel(c, x + i * 58, y, 50, 62, { tint: col, a, r: 8 });
      E.txt(c, String(b), x + i * 58 + 25, y + 32, { size: 28, w: 800, al: 'center', mono: true, col: cols[i] ? col : C.ink, a });
    });
  }

  // ================================================================ TITLE
  SC.title = {
    noHeader: true,
    draw(c, S) {
      const t = S.t;
      const pk = S.at(0.1, 0.8);
      E.txt(c, 'CRYPTOGRAPHY FOR PROGRAMMERS  ·  LECTURE 15', E.W / 2, 200 - (1 - pk) * 10, { size: 24, w: 700, al: 'center', col: C.cyan, ls: 6, a: pk });
      const pt0 = back(S.at(0.3, 0.9));
      c.save(); c.translate(E.W / 2, 320); c.scale(0.85 + 0.15 * pt0, 0.85 + 0.15 * pt0);
      E.txt(c, 'Inside Elliptic Curves', 0, 0, { size: 104, w: 800, al: 'center', grad: [C.cyan, C.blue, C.gold], a: clamp(pt0), glow: 26, glowCol: rgba(C.cyan, 0.5) });
      c.restore();
      const ul = S.at(1.0, 1.2, ease.inOut);
      c.save();
      const g = c.createLinearGradient(E.W / 2 - 460, 0, E.W / 2 + 460, 0);
      g.addColorStop(0, rgba(C.cyan, 0)); g.addColorStop(0.5, rgba(C.blue, 0.9)); g.addColorStop(1, rgba(C.gold, 0));
      c.fillStyle = g; c.fillRect(E.W / 2 - 460 * ul, 380, 920 * ul, 3);
      c.restore();
      const ps = S.at(1.2, 0.9);
      E.txt(c, 'points, ladders, signatures, and a key recovered by hand', E.W / 2, 425 + (1 - ps) * 10, { size: 34, w: 500, al: 'center', col: C.dim, a: ps, ls: 1 });
      const p0 = S.p(0, 0.7, 0.2);
      const d0 = 1 - 0.55 * S.p(1, 0.6);
      if (p0 > 0) {
        const a = p0 * d0;
        E.panel(c, 160, 520, 720, 330, { tint: C.cyan, a, r: 22 });
        E.txt(c, 'LECTURES 11 AND 14: A BLACK BOX', 190, 556, { size: 19, w: 800, col: C.cyan, ls: 3, a });
        E.node(c, 360, 610, 320, 150, '?', { col: C.cyan, a, size: 60 });
        E.chip(c, 250, 640, 'd', { col: C.gold, size: 26, mono: true, a });
        E.arrow(c, [[275, 640], [355, 660]], p0, { col: C.gold, lw: 2.5, a: d0 });
        E.chip(c, 790, 685, 'Q = d × G', { col: C.mint, size: 24, mono: true, a });
        E.arrow(c, [[682, 685], [722, 685]], p0, { col: C.mint, lw: 2.5, a: d0 });
        E.txt(c, 'easy', 520, 800, { size: 24, w: 800, al: 'right', col: C.mint, a: S.pw(0, 'is easy', 0.5) * d0 });
        E.txt(c, '·  undoing it is hard', 540, 800, { size: 24, w: 700, col: C.red, a: S.pw(0, 'undoing', 0.5) * d0 });
      }
      const p1 = S.pw(1, 'open the box', 0.7);
      if (p1 > 0) {
        E.panel(c, 1000, 520, 760, 330, { tint: C.gold, glow: C.gold, glowA: 0.3 * p1, a: p1, r: 22 });
        E.txt(c, 'THIS LECTURE: OPEN IT', 1030, 556, { size: 19, w: 800, col: C.gold, ls: 3, a: p1 });
        E.txt(c, 'y² = x³ + 2x + 2  (mod 17)', 1030, 620, { size: 32, w: 700, mono: true, a: p1 });
        E.txt(c, 'G = (5, 1)   ·   19 points', 1030, 676, { size: 26, w: 600, mono: true, col: C.dim, a: p1 });
        const t1 = S.w(1, 'open the box');
        for (let k = 1; k <= 18; k++) {
          const pk2 = clamp((t - t1 - 0.3 - k * 0.08) / 0.3);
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
      E.panel(c, 100, 215, 640, 640, { tint: C.cyan, a: a0, r: 22 });
      E.txt(c, 'OVER THE REAL NUMBERS', 130, 252, { size: 18, w: 800, col: C.cyan, ls: 3, a: a0 });
      const draw = clamp((t - S.w(0, 'Over the real') + 0.2) / 1.2);
      c.save(); c.beginPath(); c.rect(120, 270, 600 * ease.inOut(draw) + 1, 570); c.clip();
      realPlot(c, 140, 290, 560, 540, a0, C.cyan);
      c.restore();
      E.txt(c, 'a smooth curve', 420, 815, { size: 20, w: 600, al: 'center', col: C.dim, a: draw });
      const p1 = S.p(1, 0.6);
      const pts = [];
      for (let x = 0; x < 17; x++) for (let y = 0; y < 17; y++) if ((y * y - (x * x * x + 2 * x + 2)) % 17 === 0) pts.push([x, y]);
      if (p1 > 0) {
        E.panel(c, 790, 215, 1030, 640, { tint: C.cyan, a: p1, r: 22 });
        E.txt(c, 'MOD 17', 820, 252, { size: 18, w: 800, col: C.cyan, ls: 3, a: p1 });
        const map = grid(c, 880, 815, 32, p1);
        const pm = S.pw(1, 'mirror pairs', 0.6);
        line(c, map(-0.3, 8.5), map(16.3, 8.5), rgba(C.gold, 0.7), pm, { dash: [8, 7], lw: 2 });
        const hot = S.pw(2, 'Check', 0.5);
        pts.forEach((q, i) => {
          const pp = clamp((t - S.b(1) - 0.2 - i * 0.1) / 0.35);
          const m = map(q[0], q[1]);
          const is51 = q[0] === 5 && q[1] === 1;
          E.dot(c, m[0], m[1], is51 ? 8 + 4 * hot : 8, is51 ? C.gold : C.cyan, pp, is51 ? 10 + 10 * hot : 10);
          if (q[1] < 9 && pm > 0) line(c, m, map(q[0], 17 - q[1]), rgba(C.gold, 0.4), pm, { lw: 1.5 });
        });
        E.txt(c, '18 points', 1610, 300, { size: 40, w: 800, al: 'center', col: C.cyan, a: S.pw(1, '18 points', 0.5), glow: 10 });
        E.txt(c, '(5, 1) and (5, 16)', 1610, 358, { size: 22, w: 700, al: 'center', mono: true, col: C.gold, a: pm });
        E.txt(c, '16 ≡ −1 (mod 17)', 1610, 390, { size: 18, w: 500, al: 'center', mono: true, col: C.dim, a: pm });
        if (hot > 0) {
          E.panel(c, 1430, 425, 360, 160, { tint: C.gold, a: hot, r: 18 });
          E.txt(c, 'IS (5, 1) ON IT?', 1455, 455, { size: 16, w: 800, col: C.gold, ls: 2, a: hot });
          E.txt(c, '5³ + 2·5 + 2 = 137', 1455, 497, { size: 21, w: 600, mono: true, a: S.pw(2, '5 cubed', 0.4) });
          E.txt(c, '137 ≡ 1 (mod 17)', 1455, 530, { size: 21, w: 600, mono: true, a: S.pw(2, 'which is 1', 0.4) });
          E.txt(c, '1² = 1   yes', 1455, 563, { size: 21, w: 700, mono: true, col: C.mint, a: S.pw(2, '1 squared', 0.4) });
        }
        const p3 = S.pw(3, 'point at infinity', 0.6, 0, back);
        pop(c, 1610, 680, p3, (a) => {
          E.panel(c, 1470, 610, 280, 140, { tint: C.mint, glow: C.mint, glowA: 0.5 * a, a, r: 20 });
          E.txt(c, 'O', 1610, 652, { size: 48, w: 800, al: 'center', col: C.mint, a, glow: 14 });
          E.txt(c, 'acts as zero:  P + O = P', 1610, 715, { size: 17, w: 600, al: 'center', col: C.dim, a });
        });
        E.txt(c, '18 + 1 = 19 points', 1610, 800, { size: 28, w: 800, al: 'center', col: C.mint, a: S.pw(3, '19 points', 0.5) });
      }
    },
  };

  // ================================================================ ADDITION
  SC.add = {
    head: 'Adding points: the {chord} rule',
    draw(c, S) {
      const a0 = S.at(0, 0.6);
      E.panel(c, 100, 215, 640, 640, { tint: C.orange, a: a0, r: 22 });
      E.txt(c, 'THE PICTURE', 130, 252, { size: 18, w: 800, col: C.orange, ls: 3, a: a0 });
      const map = realPlot(c, 140, 290, 560, 540, a0, rgba(C.cyan, 0.75));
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
      const a0 = S.at(0, 0.6);
      E.panel(c, 100, 215, 640, 640, { tint: C.orange, a: a0, r: 22 });
      E.txt(c, 'THE PICTURE', 130, 252, { size: 18, w: 800, col: C.orange, ls: 3, a: a0 });
      const map = realPlot(c, 140, 290, 560, 540, a0, rgba(C.cyan, 0.75));
      const pv = S.pw(2, 'its mirror', 0.6);
      const dm = 1 - 0.7 * pv;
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
      if (pv > 0) {
        const xv = 0.6, yv = Math.sqrt(f(xv));
        const A = map(xv, yv), B = map(xv, -yv);
        line(c, map(xv, 4.7), map(xv, -4.7), C.mint, pv, { lw: 2.5 });
        pt(c, A, 'Q', C.mint, pv, { dx: 14, dy: -6 });
        pt(c, B, '−Q', C.mint, pv, { dx: 14, dy: 6 });
        E.txt(c, 'Q + (−Q) = O', 260, 315, { size: 24, w: 800, al: 'center', col: C.mint, mono: true, a: pv });
        E.txt(c, 'the line never comes back', 260, 345, { size: 17, w: 600, al: 'center', col: C.dim, a: pv });
      }
      E.panel(c, 790, 215, 1030, 640, { tint: C.orange, a: a0, r: 22 });
      E.txt(c, 'MOD 17:  2G', 820, 252, { size: 18, w: 800, col: C.orange, ls: 3, a: a0 });
      step(c, [['m = (3x₁² + a) / 2y₁', C.ink, 700], ['     a = 2', C.dim, 500]], 840, 320, S.pw(0, 'slope', 0.5), 30);
      step(c, [['G = (5, 1):  m = ', C.dim, 600], ['(75 + 2) / 2 = 77 / 2', C.ink, 700]], 840, 390, S.pw(0, 'for G', 0.5), 30);
      const p1 = S.p(1, 0.5);
      if (p1 > 0) {
        E.panel(c, 830, 435, 950, 120, { tint: C.gold, a: p1, r: 16 });
        E.txt(c, 'RECAP, LECTURE 12: THE MODULAR INVERSE', 860, 462, { size: 16, w: 800, col: C.gold, ls: 2, a: p1 });
        step(c, [['divide by 2 = multiply by 2⁻¹ = ', C.ink, 600], ['9', C.gold, 800], ['     since 2 · 9 = 18 ≡ 1', C.dim, 600]], 860, 515, S.pw(1, '2 times 9', 0.5), 28);
      }
      step(c, [['77 ≡ 9,   m = 9 · 9 = 81 ≡ ', C.ink, 600], ['13', C.orange, 800]], 840, 600, S.pw(2, 'The slope', 0.5), 30);
      step(c, [['x₃ = 13² − 2·5 = 159 ≡ ', C.ink, 600], ['6', C.orange, 800], ['    y₃ = 13(5 − 6) − 1 ≡ ', C.ink, 600], ['3', C.orange, 800]], 840, 665, S.pw(2, 'so 2 G', 0.5), 28);
      const pr = S.pw(2, 'so 2 G', 0.6, 0.3, back);
      pop(c, 1300, 765, pr, (a) => E.chip(c, 1300, 765, 'G + G = 2G = (6, 3)', { col: C.orange, size: 32, mono: true, a, glow: true }));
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
      const t0 = S.b(0) + 0.3, t1 = S.w(1, '19 G') - 0.1;
      const shown = clamp((t - t0) / (t1 - t0)) * 18;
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
      const p2 = S.pw(1, 'multiples work', 0.6);
      if (p2 > 0) {
        E.panel(c, 1510, 560, 260, 200, { tint: C.gold, a: p2, r: 20 });
        E.txt(c, 'work mod 19', 1640, 600, { size: 20, w: 800, al: 'center', col: C.gold, a: p2 });
        E.txt(c, '20G = G', 1640, 650, { size: 28, w: 800, al: 'center', mono: true, a: p2 });
        E.txt(c, '26G = 7G', 1640, 700, { size: 24, w: 600, al: 'center', mono: true, col: C.dim, a: p2 });
      }
    },
  };

  // ================================================================ DOUBLE-AND-ADD
  SC.dbladd = {
    head: '{Double-and-add}: square-and-multiply, on a curve',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      E.panel(c, 110, 215, 1700, 110, { tint: C.orange, a: a0, r: 22 });
      E.txt(c, 'LECTURE 11', 145, 270, { size: 18, w: 800, col: C.dim, ls: 3, a: a0 });
      const m1 = S.pw(0, 'squaring becomes', 0.5), m2 = S.pw(0, 'multiplying becomes', 0.5);
      E.rich(c, [['square', C.dim, 700], ['  →  ', C.faint, 500], ['double', C.orange, 800]], 420, 270, { size: 32, a: m1 });
      E.rich(c, [['multiply', C.dim, 700], ['  →  ', C.faint, 500], ['add G', C.gold, 800]], 900, 270, { size: 32, a: m2 });
      E.txt(c, 'same loop, same speed-up', 1780, 270, { size: 22, w: 600, al: 'right', col: C.dim, a: m2 });
      const pb0 = S.p(1, 0.5);
      E.txt(c, '13 =', 640, 410, { size: 44, w: 800, al: 'right', mono: true, a: pb0 });
      const bits = [1, 1, 0, 1];
      const steps = [['G', 'start', 0], ['2G', 'double', 1], ['3G', 'add G', 1], ['6G', 'double', 2], ['12G', 'double', 3], ['13G', 'add G', 3]];
      const tS = S.w(1, 'For each bit') + 0.6, dt = Math.max(0.3, (S.w(1, '13 G') - tS) / 5);
      const cur = clamp(Math.floor((t - tS) / dt), -1, 5);
      bits.forEach((b, i) => {
        const pb = S.pw(1, '1 1 0 1', 0.4, i * 0.15, back);
        const on = cur >= 0 && steps[cur][2] === i;
        pop(c, 720 + i * 110, 410, pb, (a) => {
          E.panel(c, 680 + i * 110, 365, 80, 90, { tint: b ? C.orange : C.faint, glow: on ? C.orange : null, glowA: on ? 0.8 : 0, a, r: 14 });
          E.txt(c, String(b), 720 + i * 110, 412, { size: 46, w: 800, al: 'center', mono: true, col: b ? C.orange : C.dim, a });
        });
      });
      E.txt(c, 'in binary', 1150, 412, { size: 22, w: 600, col: C.dim, a: S.pw(1, 'binary', 0.5) });
      const coords = [[5, 1], [6, 3], [10, 6], [16, 13], [0, 11], [16, 4]];
      steps.forEach((s, i) => {
        const p = i === 0 ? S.pw(1, 'For each bit', 0.5) : clamp((t - tS - (i - 1) * dt) / 0.5);
        const x = 130 + i * 285, y = 500;
        const last = i === 5;
        E.node(c, x, y, 230, 120, s[0], { col: last ? C.gold : C.orange, a: p, hot: (i === cur ? 0.6 : 0) + (last ? 0.4 * p : 0), mono: true, size: 36 });
        E.txt(c, PT(coords[i]), x + 115, y + 150, { size: 22, w: 700, al: 'center', mono: true, col: last ? C.gold : C.dim, a: p });
        if (i > 0) {
          const isAdd = s[1] !== 'double';
          E.arrow(c, [[x - 52, y + 60], [x - 4, y + 60]], p, { col: isAdd ? C.gold : C.orange, lw: 3 });
          E.txt(c, s[1], x - 28, y - 22, { size: 18, w: 800, al: 'center', col: isAdd ? C.gold : C.orange, a: p });
        }
      });
      const p2 = S.p(2, 0.6);
      if (p2 > 0) {
        E.panel(c, 110, 720, 1700, 150, { tint: C.orange, a: p2, r: 20 });
        E.rich(c, [['13:  5 steps, not 12 additions.     256-bit d:  ', C.dim, 700], ['≈ 256 doublings + 128 additions ≈ 384 steps', C.mint, 800]], 150, 770, { size: 26, a: p2 });
        E.rich(c, [['adding G one at a time:  ', C.dim, 700], ['about 2²⁵⁶ additions, never finishes', C.red, 700]], 150, 825, { size: 26, a: S.pw(2, 'not two', 0.6) });
      }
    },
  };

  // ================================================================ ECDLP
  SC.ecdlp = {
    head: 'The {discrete log}, and why it costs √n',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const dTop = 1 - 0.45 * S.p(1, 0.6);
      E.panel(c, 110, 215, 1700, 200, { tint: C.orange, a: a0 * dTop, r: 22 });
      E.rich(c, [['given  ', C.dim, 600], ['Q = (0, 6)', C.mint, 800], ['   find  ', C.dim, 600], ['d', C.gold, 800], ['  with  ', C.dim, 600], ['d × G = Q', C.ink, 800]], 150, 258, { size: 30, a: a0 * dTop });
      const tS = S.w(0, 'try them all'), dt = 0.28;
      for (let k = 1; k <= 7; k++) {
        const p = clamp((t - tS - (k - 1) * dt) / 0.3);
        const x = 150 + (k - 1) * 200, y = 300;
        const hit = k === 7;
        E.panel(c, x, y, 180, 90, { tint: hit ? C.mint : C.orange, glow: hit ? C.mint : null, glowA: hit ? 0.7 * p : 0, a: p * dTop, r: 14 });
        E.txt(c, k + 'G', x + 90, y + 28, { size: 22, w: 800, al: 'center', mono: true, col: hit ? C.mint : C.orange, a: p * dTop });
        E.txt(c, PT(MULT[k]), x + 90, y + 62, { size: 20, w: 600, al: 'center', mono: true, a: p * dTop });
      }
      E.txt(c, 'd = 7', 1760, 345, { size: 40, w: 800, al: 'right', mono: true, col: C.mint, a: S.pw(0, 'd is 7', 0.5) * dTop, glow: 10 });
      const p1 = S.p(1, 0.6);
      if (p1 > 0) {
        E.panel(c, 110, 440, 1700, 270, { tint: C.orange, a: p1, r: 22 });
        E.txt(c, 'COLLISION SEARCH: RANDOM MIXES  aG + bQ', 140, 474, { size: 18, w: 800, col: C.orange, ls: 3, a: p1 });
        const mixes = [['9G + Q', [10, 11]], ['G + 2Q', [3, 16]], ['8G + 3Q', [7, 11]], ['4G + 5Q', [5, 1]], ['2G + 3Q', [3, 1]], ['16G + Q', [3, 1]]];
        const tm = S.b(1) + 0.8, dm = Math.max(0.35, (S.w(2, 'both give') - tm) / 6);
        mixes.forEach((mx, i) => {
          const p = clamp((t - tm - i * dm) / 0.35);
          const x = 140 + i * 278, y = 500;
          const coll = i >= 4;
          const ga = coll ? S.pw(2, 'both give', 0.5) : 0;
          E.panel(c, x, y, 256, 100, { tint: coll ? C.gold : C.faint, glow: coll ? C.gold : null, glowA: 0.6 * ga, a: p, r: 14 });
          E.txt(c, mx[0], x + 128, y + 32, { size: 23, w: 800, al: 'center', mono: true, col: coll ? C.gold : C.ink, a: p });
          E.txt(c, PT(mx[1]), x + 128, y + 70, { size: 21, w: 600, al: 'center', mono: true, col: coll && ga > 0 ? C.gold : C.dim, a: p });
        });
        const pe = S.pw(2, 'So 2', 0.5);
        step(c, [['Q = dG:   ', C.dim, 600], ['2 + 3d ≡ 16 + d', C.ink, 700], ['  →  2d ≡ 14  →  ', C.dim, 600], ['d = 7', C.mint, 800], ['   (mod 19)', C.dim, 500]], 140, 660, pe, 28);
      }
      const p3 = S.p(3, 0.6);
      if (p3 > 0) {
        E.panel(c, 110, 735, 1700, 140, { tint: C.gold, glow: C.gold, glowA: 0.3 * p3, a: p3, r: 22 });
        E.txt(c, 'LECTURE 3: BIRTHDAY BOUND', 140, 770, { size: 18, w: 800, col: C.gold, ls: 3, a: p3 });
        E.rich(c, [['a repeat among n points after ≈ √n tries', C.ink, 700], ['      n ≈ 2²⁵⁶  →  ', C.dim, 600], ['2¹²⁸ steps: 128-bit security', C.gold, 800]], 140, 828, { size: 28, a: S.pw(3, 'square root', 0.5) });
      }
    },
  };

  // ================================================================ NAMED CURVES
  SC.named = {
    head: 'The {named curves}',
    draw(c, S) {
      const a0 = S.at(0, 0.6);
      const rows = [
        { cells: ['P-256', '2²⁵⁶ − 2²²⁴ + 2¹⁹² + 2⁹⁶ − 1', 'ECDSA, ECDH, JWT ES256', '"secp256r1"'], ph: 'P two fifty-six', col: C.cyan },
        { cells: ['secp256k1', '2²⁵⁶ − 2³² − 977', 'Bitcoin, Ethereum', 'Bouncy Castle'], ph: 'sec P', col: C.gold },
        { cells: ['Curve25519', '2²⁵⁵ − 19', 'X25519 key exchange', '"X25519"'], ph: 'Curve twenty-five', col: C.mint },
        { cells: ['edwards25519', '2²⁵⁵ − 19', 'Ed25519 signatures', '"Ed25519"'], ph: 'Ed twenty-five', col: C.mint },
      ].map((r) => ({ cells: r.cells, a: S.pw(0, r.ph, 0.5), hl: r.col, hlA: 0.12 }));
      E.table(c, 110, 240, [{ w: 330 }, { w: 520 }, { w: 480 }, { w: 370 }], rows,
        { header: ['curve', 'prime p (about 256 bits)', 'used for', 'Java 21'], rh: 84, size: 27, a: a0 });
      E.chip(c, E.W / 2, 720, 'same formulas as the toy curve, with 77-digit numbers', { col: C.gold, size: 24, a: S.pw(0, 'sec P', 0.5) });
      E.chip(c, E.W / 2, 800, 'never invent your own curve: the full table is on the card', { col: C.dim, size: 22, a: S.pw(0, 'Ed twenty-five', 0.5, 0.6), hollow: true });
    },
  };

  // ================================================================ X25519 LADDER
  SC.ladder = {
    head: 'X25519’s {Montgomery ladder}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      E.panel(c, 1200, 215, 620, 400, { tint: C.gold, a: a0, r: 22 });
      E.txt(c, 'TIME PER BIT OF 13 = 1101', 1230, 252, { size: 18, w: 800, col: C.gold, ls: 3, a: a0 });
      [['double-and-add', [1, 1, 0, 1], C.red, S.p(0, 0.6, 0.3)], ['Montgomery ladder', [1, 1, 1, 1], C.mint, S.pw(1, 'one add and one double', 0.6)]].forEach((r, i) => {
        const y = 300 + i * 160, a = r[3];
        E.txt(c, r[0], 1230, y, { size: 22, w: 700, col: r[2], a });
        r[1].forEach((w, j) => {
          const h = 30 + (w ? 55 : 0);
          const x = 1240 + j * 130;
          c.save(); c.globalAlpha *= a; E.rr(c, x, y + 110 - h, 90, h, 8); c.fillStyle = rgba(r[2], 0.4); c.fill(); c.restore();
          E.txt(c, ['1', '1', '0', '1'][j], x + 45, y + 128, { size: 16, w: 700, al: 'center', mono: true, col: C.dim, a });
        });
      });
      E.txt(c, 'the 0 bit is faster: a leak', 1660, 300, { size: 17, w: 600, al: 'center', col: C.red, a: S.pw(0, 'timing', 0.5) });
      const p1 = S.p(1, 0.6);
      E.panel(c, 100, 215, 1060, 400, { tint: C.gold, a: p1, r: 22 });
      if (p1 > 0) {
        E.txt(c, 'LADDER FOR 13G:  R1 − R0 = G ALWAYS', 130, 252, { size: 18, w: 800, col: C.gold, ls: 3, a: p1 });
        const rows = [
          { cells: ['start', '', 'O', 'G'] },
          { cells: ['1', 'R0 = R0 + R1,  R1 = 2·R1', 'G', '2G'] },
          { cells: ['1', 'R0 = R0 + R1,  R1 = 2·R1', '3G', '4G'] },
          { cells: ['0', 'R1 = R0 + R1,  R0 = 2·R0', '6G', '7G'] },
          { cells: ['1', 'R0 = R0 + R1,  R1 = 2·R1', '13G', '14G'] },
        ].map((r, i) => {
          const p = clamp((t - S.w(1, 'Montgomery ladder') - i * 0.7) / 0.4);
          return { ...r, a: p, hl: i === 4 ? C.gold : null, hlA: 0.25, cellCols: [C.gold, C.dim, C.ink, C.ink] };
        });
        E.table(c, 130, 280, [{ w: 110, al: 'center' }, { w: 480 }, { w: 180, al: 'center' }, { w: 180, al: 'center' }], rows,
          { header: ['bit', 'one add + one double', 'R0', 'R1'], rh: 52, size: 23, mono: true, a: p1 });
      }
      const p2 = S.p(2, 0.6);
      if (p2 > 0) {
        E.codeCard(c, [
          'long mask = -bit;            // 1 → all ones, 0 → all zeros',
          'long t = mask & (r0 ^ r1);   // r0 XOR r1, or nothing',
          'r0 ^= t;  r1 ^= t;           // swapped only when bit = 1',
        ], 100, 640, 1060, { a: p2, size: 22, title: 'constant-time swap (no if on the secret bit)', col: C.gold, glow: true, hl: { 0: C.gold }, hlW: 1020 });
      }
      const p3 = S.p(3, 0.6);
      if (p3 > 0) {
        E.panel(c, 1200, 640, 620, 220, { tint: C.red, a: p3, r: 22 });
        E.txt(c, 'BIGINTEGER LEAKS TOO', 1230, 676, { size: 18, w: 800, col: C.red, ls: 3, a: p3 });
        E.para(c, 'its time depends on the numbers, so real X25519 uses fixed-size field code from a vetted library', 1230, 725, 560, { size: 23, w: 600, a: p3, lh: 1.35 });
      }
    },
  };

  // ================================================================ CLAMPING
  SC.clamp = {
    head: '{Clamping} an X25519 key',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      E.txt(c, '32 RANDOM BYTES', 110, 240, { size: 18, w: 800, col: C.gold, ls: 3, a: a0 });
      for (let i = 0; i < 32; i++) {
        const p = clamp((t - 0.3 - i * 0.04) / 0.3);
        const edge = i === 0 || i === 31;
        E.panel(c, 110 + i * 53, 265, 46, 46, { tint: edge ? C.gold : C.faint, a: p, r: 6 });
      }
      E.txt(c, 'byte 0', 133, 335, { size: 16, w: 700, al: 'center', col: C.gold, a: a0 });
      E.txt(c, 'byte 31', 1776, 335, { size: 16, w: 700, al: 'center', col: C.gold, a: a0 });
      const p1 = S.p(1, 0.6);
      const cl = S.pw(1, 'low three bits', 0.4) > 0.5;
      E.panel(c, 110, 370, 820, 300, { tint: C.gold, a: p1, r: 22 });
      if (p1 > 0) {
        E.txt(c, 'BYTE 0 (LOWEST):  CLEAR 3 BITS', 140, 406, { size: 18, w: 800, col: C.gold, ls: 3, a: p1 });
        const b0 = cl ? [1, 0, 1, 1, 0, 0, 0, 0] : [1, 0, 1, 1, 0, 1, 1, 1];
        bitRow(c, 290, 440, b0, p1, { 5: cl ? C.red : null, 6: cl ? C.red : null, 7: cl ? C.red : null });
        E.txt(c, 'key = a multiple of 8', 520, 560, { size: 24, w: 700, al: 'center', col: C.mint, a: S.pw(1, 'a multiple of 8', 0.5) });
        E.txt(c, 'points = 8 × ℓ  (ℓ a 253-bit prime):  cofactor 8', 520, 615, { size: 21, w: 600, al: 'center', col: C.dim, a: S.pw(1, 'cofactor', 0.5) });
      }
      const p2 = S.p(2, 0.6);
      const ct = S.pw(2, 'fixed top bit', 0.4) > 0.5;
      E.panel(c, 990, 370, 830, 300, { tint: C.gold, a: p2, r: 22 });
      if (p2 > 0) {
        E.txt(c, 'BYTE 31 (HIGHEST):  TOP BITS FIXED', 1020, 406, { size: 18, w: 800, col: C.gold, ls: 3, a: p2 });
        const b31 = ct ? [0, 1, 0, 1, 1, 0, 1, 0] : [1, 0, 0, 1, 1, 0, 1, 0];
        bitRow(c, 1175, 440, b31, p2, { 0: ct ? C.red : null, 1: ct ? C.mint : null });
        E.txt(c, 'bit 255 = 0,  bit 254 = 1', 1405, 560, { size: 24, w: 700, al: 'center', mono: true, col: C.mint, a: S.pw(2, 'same number', 0.5) });
        E.txt(c, 'every key has the same length → same ladder steps', 1405, 615, { size: 21, w: 600, al: 'center', col: C.dim, a: S.pw(2, 'same number', 0.5) });
      }
      const p3 = S.p(3, 0.6);
      if (p3 > 0) {
        E.panel(c, 110, 700, 1710, 170, { tint: C.mint, glow: C.mint, glowA: 0.35 * p3, a: p3, r: 22 });
        E.txt(c, 'PUBLIC KEYS: ANY 32 BYTES ARE SAFE TO PROCESS', 140, 736, { size: 18, w: 800, col: C.mint, ls: 3, a: p3 });
        E.txt(c, 'clamping removes small-order parts, and the curve’s “twist” (x values off the curve) is also safe', 140, 785, { size: 23, w: 600, a: p3 });
        E.rich(c, [['but a low-order input gives an ', C.dim, 600], ['all-zero shared secret', C.red, 800], [', and the JDK rejects it', C.dim, 600]], 140, 835, { size: 23, a: S.pw(3, 'all-zero', 0.5) });
      }
    },
  };

  // ================================================================ ECDSA SIGN
  SC.ecsign = {
    head: '{ECDSA}: signing on the toy curve',
    draw(c, S) {
      const a0 = S.at(0, 0.6);
      E.panel(c, 100, 215, 620, 660, { tint: C.pink, a: a0, r: 22 });
      E.txt(c, 'KEYS  ·  MOD n = 19', 130, 252, { size: 18, w: 800, col: C.pink, ls: 3, a: a0 });
      step(c, [['d = 7', C.red, 800], ['   private key', C.dim, 600]], 140, 320, S.pw(0, 'private d', 0.5), 30);
      step(c, [['Q = 7G = (0, 6)', C.mint, 800], ['   public', C.dim, 600]], 140, 385, S.pw(0, 'public Q', 0.5), 30);
      const p1 = S.p(1, 0.5);
      if (p1 > 0) {
        E.panel(c, 130, 440, 560, 220, { tint: C.pink, glow: C.pink, glowA: 0.4 * p1, a: p1, r: 18 });
        step(c, [['k = 3', C.pink, 800], ['   fresh, secret nonce', C.dim, 600]], 160, 490, p1, 30);
        step(c, [['kG = 3G = (10, 6)', C.ink, 700]], 160, 550, S.pw(1, '3 G', 0.5), 30);
        step(c, [['r = x of kG (mod n) = ', C.dim, 600], ['10', C.gold, 800]], 160, 610, S.pw(1, 'so r', 0.5), 28);
      }
      const p2 = S.p(2, 0.6);
      E.panel(c, 760, 215, 1060, 660, { tint: C.pink, a: p2, r: 22 });
      if (p2 > 0) {
        E.txt(c, 'SIGN A HASH z', 790, 252, { size: 18, w: 800, col: C.pink, ls: 3, a: p2 });
        step(c, [['s = (', C.ink, 700], ['z', C.cyan, 800], [' + ', C.ink, 700], ['r', C.gold, 800], ['·', C.ink, 700], ['d', C.red, 800], [') / ', C.ink, 700], ['k', C.pink, 800], ['  mod 19', C.dim, 600]], 800, 330, p2, 36);
        step(c, [['z = 4:  ', C.cyan, 800], ['(4 + 10·7) / 3 = 74 / 3', C.ink, 600]], 800, 420, S.pw(2, 'Toy hash', 0.5), 30);
        step(c, [['74 ≡ 17,  3⁻¹ = 13,  17 · 13 = 221 ≡ ', C.ink, 600], ['12', C.gold, 800]], 800, 490, S.pw(2, '17 times 13', 0.5), 30);
        E.txt(c, '3⁻¹ = 13 because 3 · 13 = 39 ≡ 1 (mod 19)', 830, 540, { size: 20, w: 500, col: C.dim, mono: true, a: S.pw(2, '17 times 13', 0.5) });
        const ps = S.pw(2, 'The signature is', 0.6, 0, back);
        pop(c, 1290, 660, ps, (a) => E.chip(c, 1290, 660, 'signature (r, s) = (10, 12)', { col: C.gold, size: 34, mono: true, a, glow: true }));
        E.txt(c, 'real ECDSA: z = SHA-256(message) as a number; every value about 256 bits', 1290, 780, { size: 19, w: 600, al: 'center', col: C.faint, a: ps });
      }
    },
  };

  // ================================================================ ECDSA VERIFY
  SC.ecverify = {
    head: '{ECDSA}: verifying with only the public key',
    draw(c, S) {
      const a0 = S.at(0, 0.6);
      E.panel(c, 100, 215, 1720, 210, { tint: C.pink, a: a0, r: 22 });
      E.txt(c, 'INPUT: z = 4,  (r, s) = (10, 12),  Q = (0, 6)', 130, 252, { size: 18, w: 800, col: C.pink, ls: 3, a: a0 });
      const cols = [[140, 'w = s⁻¹ = 12⁻¹ = ', '8', 'w is', '12 · 8 = 96 ≡ 1'], [700, 'u₁ = z·w = 4·8 ≡ ', '13', 'u 1 is', '32 − 19 = 13'], [1240, 'u₂ = r·w = 10·8 ≡ ', '4', 'u 2 is', '80 − 76 = 4']];
      cols.forEach((cc) => {
        const p = S.pw(0, cc[3], 0.5);
        step(c, [[cc[1], C.ink, 700], [cc[2], C.gold, 800]], cc[0], 320, p, 30);
        E.txt(c, cc[4], cc[0] + 10, 375, { size: 19, w: 500, mono: true, col: C.dim, a: p });
      });
      const p1 = S.p(1, 0.6);
      if (p1 > 0) {
        E.panel(c, 100, 450, 1720, 220, { tint: C.mint, a: p1, r: 22 });
        step(c, [['u₁G + u₂Q = 13G + 4·(7G) = 41G ≡ ', C.ink, 700], ['3G = (10, 6)', C.mint, 800]], 140, 505, S.pw(1, '41 G', 0.5), 32);
        const pv = S.pw(1, 'equal to r', 0.5);
        step(c, [['x = 10 = r', C.mint, 800], ['   valid', C.mint, 700]], 140, 565, pv, 32);
        E.check(c, 520, 565, 26, C.mint, pv, 1);
        step(c, [['why: ', C.dim, 700], ['u₁G + u₂Q = (z + r·d)/s · G = kG', C.gold, 800], ['   the same point the signer made', C.dim, 600]], 140, 630, S.pw(1, 'It works because', 0.5), 26);
      }
      const p2 = S.p(2, 0.6);
      if (p2 > 0) {
        E.panel(c, 100, 695, 1720, 175, { tint: C.orange, a: p2, r: 22 });
        E.txt(c, 'MALLEABILITY', 130, 730, { size: 18, w: 800, col: C.orange, ls: 3, a: p2 });
        E.rich(c, [['(r, n − s) = (10, 19 − 12) = ', C.ink, 700], ['(10, 7)', C.orange, 800], ['  also verifies', C.ink, 700]], 130, 780, { size: 28, a: p2 });
        E.txt(c, 'never use signature bytes as an ID;  Bitcoin accepts only the lower s (s ≤ n/2), here 7', 130, 830, { size: 22, w: 600, col: C.dim, a: S.pw(2, 'Never use', 0.5) });
      }
    },
  };

  // ================================================================ RECOVER
  SC.recover = {
    head: 'A reused nonce gives up {the key}',
    draw(c, S) {
      const a0 = S.at(0, 0.6);
      E.panel(c, 100, 215, 1720, 120, { tint: C.pink, a: a0, r: 22 });
      E.rich(c, [['public:  ', C.dim, 600], ['z₁ = 4, (', C.ink, 700], ['10', C.gold, 800], [', 12)', C.ink, 700]], 140, 277, { size: 30, a: a0 });
      E.rich(c, [['z₂ = 11, (', C.ink, 700], ['10', C.gold, 800], [', 8)', C.ink, 700]], 640, 277, { size: 30, a: S.pw(0, 's is 8', 0.5) });
      E.txt(c, 'signed with the same k', 960, 277, { size: 20, w: 600, col: C.faint, a: S.pw(0, 'same k', 0.5) });
      E.chip(c, 1620, 275, 'same r → same k', { col: C.gold, size: 24, a: S.pw(1, 'Same r', 0.5), glow: true });
      const p1 = S.p(1, 0.6);
      if (p1 > 0) {
        E.panel(c, 100, 360, 1720, 170, { tint: C.pink, a: p1, r: 22 });
        step(c, [['k', C.pink, 800], [' = (z₁ − z₂) / (s₁ − s₂) = (4 − 11) / (12 − 8) = ', C.ink, 600], ['−7 / 4', C.ink, 800]], 140, 410, S.pw(1, 'subtract', 0.5), 30);
        step(c, [['−7 ≡ 12,   4⁻¹ = 5 (4·5 = 20 ≡ 1),   12 · 5 = 60 ≡ ', C.dim, 600], ['3', C.pink, 800]], 140, 475, S.pw(1, 'which is 3', 0.5), 28);
        const pk = S.pw(1, 'which is 3', 0.5, 0.3, back);
        pop(c, 1660, 445, pk, (a) => E.chip(c, 1660, 445, 'k = 3', { col: C.pink, size: 34, mono: true, a, glow: true }));
      }
      const p2 = S.p(2, 0.6);
      if (p2 > 0) {
        E.panel(c, 100, 555, 1720, 170, { tint: C.red, a: p2, r: 22 });
        step(c, [['d', C.red, 800], [' = (s₁·k − z₁) / r = (36 − 4) / 10 = ', C.ink, 600], ['32 / 10', C.ink, 800]], 140, 605, p2, 30);
        step(c, [['32 ≡ 13,   10⁻¹ = 2 (10·2 = 20 ≡ 1),   13 · 2 = 26 ≡ ', C.dim, 600], ['7', C.red, 800], ['    7G = (0, 6) = Q', C.mint, 700]], 140, 670, S.pw(2, 'which is 7', 0.5), 28);
        const pd = S.pw(2, 'the private key', 0.5, 0, back);
        pop(c, 1660, 625, pd, (a) => E.chip(c, 1660, 625, 'd = 7', { col: C.red, size: 34, mono: true, a, glow: true }));
      }
      const p3 = S.p(3, 0.6);
      lesson(c, 100, 760, 1720, 'LECTURE 14', 'the game-console failure, in two BigInteger lines; RFC 6979 derives k', C.mint, p3, 26);
    },
  };

  // ================================================================ EdDSA / SCHNORR
  SC.eddsa = {
    head: '{Ed25519}: a Schnorr signature',
    draw(c, S) {
      const a0 = S.at(0, 0.6);
      E.panel(c, 100, 215, 760, 660, { tint: C.violet, a: a0, r: 22 });
      E.txt(c, 'THE EQUATIONS  (mod n)', 130, 252, { size: 18, w: 800, col: C.violet, ls: 3, a: a0 });
      const eq = [
        ['keys', 'a secret,  A = aG', 0, 'Toy key'],
        ['nonce', 'R = rG', 1, 'Nonce r'],
        ['challenge', 'h = Hash(R ‖ A ‖ message)', 1, 'Hash R'],
        ['sign', 'S = r + h·a,  signature (R, S)', 2, 'S equals'],
        ['verify', 'S·G  =  R + h·A ?', 2, 'Verify'],
      ];
      eq.forEach((e, i) => {
        const p = S.pw(e[2], e[3], 0.5);
        const y = 330 + i * 105;
        E.txt(c, e[0], 140, y, { size: 20, w: 700, col: C.dim, a: p });
        E.txt(c, e[1], 290, y, { size: 29, w: 700, col: i === 4 ? C.mint : C.ink, a: p });
      });
      E.txt(c, 'no inverse anywhere: just multiply and add', 480, 845, { size: 19, w: 600, al: 'center', col: C.faint, a: S.pw(0, 'no division', 0.5) });
      E.panel(c, 900, 215, 920, 660, { tint: C.violet, a: a0, r: 22 });
      E.txt(c, 'ON THE TOY CURVE', 930, 252, { size: 18, w: 800, col: C.violet, ls: 3, a: a0 });
      step(c, [['a = 7,  A = 7G = (0, 6)', C.ink, 700]], 940, 330, S.pw(0, 'Toy key', 0.5), 30);
      step(c, [['r = 5,  R = 5G = (9, 16)', C.ink, 700]], 940, 435, S.pw(1, 'Nonce r', 0.5), 30);
      step(c, [['h = 6', C.ink, 700], ['   (toy; really SHA-512, mod n)', C.dim, 600]], 940, 540, S.pw(1, 'toy h', 0.5), 30);
      step(c, [['S = 5 + 6·7 = 47 ≡ ', C.ink, 700], ['9', C.gold, 800]], 940, 645, S.pw(2, 'S equals', 0.5), 30);
      const pv = S.pw(2, 'Verify', 0.5);
      step(c, [['9G = (7, 6)', C.mint, 800], ['     5G + 42G = 47G ≡ 9G', C.mint, 700]], 940, 750, pv, 28);
      const pm = S.pw(2, 'Match', 0.5, 0, back);
      pop(c, 1720, 750, pm, (a) => E.check(c, 1720, 750, 30, C.mint, a, 1));
    },
  };

  // ================================================================ Ed25519 NONCE
  SC.ednonce = {
    head: 'Where Ed25519’s {nonce} comes from',
    draw(c, S) {
      const a0 = S.at(0, 0.6);
      const dim = 1 - 0.4 * S.p(2, 0.5);
      E.panel(c, 100, 215, 840, 260, { tint: C.red, a: a0 * dim, r: 22 });
      E.txt(c, 'r KNOWN', 130, 252, { size: 18, w: 800, col: C.red, ls: 3, a: a0 * dim });
      step(c, [['a = (S − r) / h', C.red, 800]], 140, 320, S.pw(0, 'known r', 0.5) * dim, 34);
      step(c, [['(9 − 5) / 6 = 4 · 16 = 64 ≡ 7', C.ink, 600]], 140, 385, S.pw(0, 'over h', 0.5) * dim, 26);
      E.txt(c, '6⁻¹ = 16, since 6 · 16 = 96 ≡ 1 (mod 19)', 140, 435, { size: 19, w: 500, mono: true, col: C.dim, a: S.pw(0, 'over h', 0.5) * dim });
      const p1 = S.p(1, 0.6);
      E.panel(c, 980, 215, 840, 260, { tint: C.red, a: p1 * dim, r: 22 });
      if (p1 > 0) {
        E.txt(c, 'r REUSED  (2nd message: h₂ = 10, S₂ = 18)', 1010, 252, { size: 18, w: 800, col: C.red, ls: 3, a: p1 * dim });
        step(c, [['a = (S₁ − S₂) / (h₁ − h₂)', C.red, 800]], 1020, 320, p1 * dim, 34);
        step(c, [['(9 − 18) / (6 − 10) = 9 / 4 = 9 · 5 ≡ 7', C.ink, 600]], 1020, 385, S.pw(1, 'over h 1', 0.5) * dim, 26);
      }
      const p2 = S.p(2, 0.6);
      if (p2 > 0) {
        const pm = S.pw(2, 'with the message', 0.5);
        E.panel(c, 100, 500, 1720, 375, { tint: C.mint, glow: C.mint, glowA: 0.3 * p2, a: p2, r: 22 });
        E.txt(c, 'Ed25519:  r = SHA-512(prefix ‖ message) mod n', 130, 540, { size: 22, w: 800, col: C.mint, a: p2 });
        E.node(c, 150, 590, 330, 100, 'secret prefix', { col: C.gold, a: p2, sub: 'from SHA-512(private key)' });
        E.node(c, 150, 730, 330, 100, 'message', { col: C.cyan, a: pm });
        E.node(c, 640, 650, 260, 120, 'SHA-512', { col: C.mint, a: pm, mono: true });
        E.arrow(c, [[480, 640], [636, 690]], pm, { col: C.gold, lw: 3 });
        E.arrow(c, [[480, 780], [636, 730]], pm, { col: C.cyan, lw: 3 });
        E.arrow(c, [[900, 710], [970, 710]], S.pw(2, 'with the message', 0.6, 0.3), { col: C.mint, lw: 3 });
        E.chip(c, 1010, 710, 'r', { col: C.mint, size: 34, mono: true, a: S.pw(2, 'with the message', 0.5, 0.4) });
        E.rich(c, [['same message  →  ', C.dim, 600], ['same r, same signature: nothing new', C.ink, 700]], 1080, 650, { size: 24, a: S.pw(2, 'same signature', 0.5) });
        E.rich(c, [['new message  →  ', C.dim, 600], ['a fresh r only the key holder knows', C.ink, 700]], 1080, 730, { size: 24, a: S.pw(2, 'fresh r', 0.5) });
        E.txt(c, 'no random generator to get wrong', 1080, 810, { size: 22, w: 600, col: C.mint, a: S.pw(2, 'fresh r', 0.5, 0.6) });
      }
    },
  };

  // ================================================================ INVALID CURVE
  SC.invalid = {
    head: '{Invalid-curve} attacks',
    draw(c, S) {
      const a0 = S.at(0, 0.6);
      E.panel(c, 100, 215, 1720, 100, { tint: C.blue, a: a0, r: 22 });
      E.rich(c, [['m = (3x₁² + ', C.ink, 600], ['a', C.mint, 800], [') / 2y₁', C.ink, 600], ['      x₃ = m² − x₁ − x₂', C.ink, 600], ['      no ', C.dim, 600], ['b', C.red, 800], [' anywhere', C.dim, 600]], 140, 266, { size: 30, a: a0 });
      const p1 = S.p(1, 0.6);
      E.panel(c, 100, 340, 560, 545, { tint: C.blue, a: p1, r: 22 });
      const map = grid(c, 160, 828, 27, p1, C.blue, { labels: false });
      for (let k = 1; k <= 18; k++) { const q = map(MULT[k][0], MULT[k][1]); E.dot(c, q[0], q[1], 5, C.cyan, 0.55 * p1, 0); }
      const bad = [[8, 1], [9, 4], [9, 13], [8, 16]];
      bad.forEach((b, i) => {
        const pb = i === 0 ? S.pw(1, 'Mallory sends', 0.5) : S.pw(1, 'order 5', 0.4, i * 0.15);
        const q = map(b[0], b[1]);
        E.dot(c, q[0], q[1], i === 0 ? 10 : 7, C.violet, pb, 14);
        if (i > 0) { const qp = map(bad[i - 1][0], bad[i - 1][1]); line(c, qp, q, rgba(C.violet, 0.6), pb, { dash: [5, 5] }); }
      });
      const qb = map(8, 1);
      E.txt(c, '(8, 1)', qb[0] + 14, qb[1] - 18, { size: 18, w: 800, mono: true, col: C.violet, a: S.pw(1, 'Mallory sends', 0.5) });
      const q2 = map(9, 4);
      E.txt(c, '2P = (9, 4)', q2[0] + 14, q2[1] - 4, { size: 18, w: 800, mono: true, col: C.gold, a: S.pw(2, '9 4', 0.5) });
      E.txt(c, 'cyan: our curve   violet: y² = x³ + 2x', 380, 870, { size: 15, w: 600, al: 'center', col: C.faint, a: p1 });
      if (p1 > 0) {
        E.panel(c, 700, 340, 1120, 545, { tint: C.blue, a: p1, r: 22 });
        E.txt(c, 'MALLORY → BOB:  “MY ECDH PUBLIC KEY IS (8, 1)”', 730, 376, { size: 18, w: 800, col: C.blue, ls: 2, a: S.pw(1, 'Mallory sends', 0.5) });
        step(c, [['1² = 1,  but  8³ + 2·8 + 2 ≡ 3:  ', C.ink, 600], ['not on our curve', C.red, 700]], 730, 440, S.pw(1, 'off our curve', 0.5), 26);
        step(c, [['on  y² = x³ + 2x  (b = 0) it has ', C.dim, 600], ['order 5', C.violet, 800]], 730, 500, S.pw(1, 'order 5', 0.5), 26);
        step(c, [['P, 2P, 3P, 4P, O  =  (8, 1), (9, 4), (9, 13), (8, 16), O', C.ink, 600]], 730, 555, S.pw(1, 'order 5', 0.5, 0.5), 22);
        step(c, [['Bob:  7 · P = (9, 4) = 2P', C.gold, 800], ['   same formulas, no error', C.dim, 600]], 730, 640, S.pw(2, 'lands on', 0.5), 28);
        E.para(c, 'Bob keeps that point secret. So how can it leak?', 730, 720, 1050, { size: 24, w: 600, col: C.dim, a: S.pw(2, '2 P', 0.5, 0.6), lh: 1.3 });
      }
    },
  };

  // ================================================================ THE ORACLE STEP
  SC.oracle = {
    head: 'The {oracle}: Bob’s reply gives it away',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      E.panel(c, 100, 215, 1720, 190, { tint: C.blue, a: a0, r: 22 });
      E.txt(c, 'BOB', 130, 250, { size: 18, w: 800, col: C.blue, ls: 3, a: a0 });
      const flow = [['7 · P = (9, 4)', C.gold, 'never shows'], ['K = hash(point)', C.ink, 'hashes it'], ['reply + MAC under K', C.mint, 'mack']];
      flow.forEach((fl, i) => {
        const p = S.pw(0, fl[2], 0.5);
        E.node(c, 140 + i * 560, 280, 440, 90, fl[0], { col: fl[1], a: p, mono: true, size: 24 });
        if (i > 0) E.arrow(c, [[585 + (i - 1) * 560, 325], [695 + (i - 1) * 560, 325]], p, { col: C.blue, lw: 3 });
      });
      E.txt(c, 'sent to Mallory', 1790, 392, { size: 17, w: 600, al: 'right', col: C.faint, a: S.pw(0, 'mack', 0.5) });
      const p1 = S.p(1, 0.6);
      if (p1 > 0) {
        E.panel(c, 100, 430, 1720, 250, { tint: C.violet, a: p1, r: 22 });
        E.txt(c, 'MALLORY: TRY EVERY CANDIDATE FOR 7 · P', 130, 465, { size: 18, w: 800, col: C.violet, ls: 3, a: p1 });
        const cands = [['0', 'O'], ['1', '(8, 1)'], ['2', '(9, 4)'], ['3', '(9, 13)'], ['4', '(8, 16)']];
        const tc = S.w(1, 'candidates') + 0.3;
        cands.forEach((cd, i) => {
          const p = clamp((t - tc - i * 0.4) / 0.35);
          const ok = i === 2;
          const x = 140 + i * 335;
          E.panel(c, x, 495, 310, 160, { tint: ok ? C.mint : C.faint, glow: ok ? C.mint : null, glowA: ok ? 0.6 * p : 0, a: p, r: 16 });
          E.txt(c, cd[0] + 'P = ' + cd[1], x + 155, 535, { size: 23, w: 800, al: 'center', mono: true, col: ok ? C.mint : C.ink, a: p });
          E.txt(c, 'derive key, check MAC', x + 155, 580, { size: 18, w: 600, al: 'center', col: C.dim, a: p });
          if (ok) E.check(c, x + 155, 620, 24, C.mint, clamp(p * 1.4 - 0.3), 1);
          else E.cross(c, x + 155, 620, 18, C.red, p, 0.8);
        });
        E.chip(c, 1560, 465, 'd mod 5 = 2', { col: C.mint, size: 26, mono: true, a: S.pw(1, 'Only 2 P', 0.5), glow: true });
      }
      const p2 = S.p(2, 0.6);
      if (p2 > 0) {
        E.panel(c, 100, 705, 1060, 170, { tint: C.gold, a: p2, r: 22 });
        step(c, [['(7, 1), order 3 on b = 1:  ', C.dim, 600], ['d mod 3 = 1', C.gold, 800]], 130, 745, p2, 26);
        step(c, [['d mod 5 = 2:  2, 7, 12 …  only ', C.ink, 600], ['7', C.red, 800], [' has d mod 3 = 1', C.ink, 600]], 130, 800, S.pw(2, 'Chinese remainder', 0.5), 26);
        E.txt(c, 'Chinese remainder theorem: d mod 5 and d mod 3 together fix d mod 15', 130, 848, { size: 19, w: 600, col: C.dim, a: S.pw(2, 'Chinese remainder', 0.5, 0.5) });
      }
      const p3 = S.p(3, 0.6);
      if (p3 > 0) {
        E.panel(c, 1200, 705, 620, 170, { tint: C.red, glow: C.red, glowA: 0.3 * p3, a: p3, r: 22 });
        E.para(c, 'many small orders, a few tries each, until together they cover the whole key', 1230, 760, 560, { size: 24, w: 700, a: p3, lh: 1.35 });
      }
    },
  };

  // ================================================================ DEFENCE
  SC.defence = {
    head: 'The defence: {validate every point}',
    draw(c, S) {
      const checks = [
        ['y² ≡ x³ + a·x + b  (mod p)', 'on the curve', 'on the curve', 0],
        ['P ≠ O', 'not the point at infinity', "isn't O", 0],
        ['in the prime-order group, or clamp (X25519)', 'needed when the cofactor isn’t 1', "isn't O", 0.6],
      ];
      checks.forEach((ck, i) => {
        const p = S.pw(0, ck[2], 0.5, ck[3]);
        const y = 240 + i * 135;
        E.panel(c, 110, y, 1700, 110, { tint: C.mint, a: p, r: 20 });
        E.check(c, 170, y + 55, 26, C.mint, p, 1);
        E.txt(c, ck[0], 220, y + 46, { size: 30, w: 700, mono: i < 2, a: p });
        E.txt(c, ck[1], 220, y + 84, { size: 19, w: 600, col: C.dim, a: p });
      });
      const pj = S.pw(0, 'E C D H does', 0.5);
      E.panel(c, 110, 660, 830, 200, { tint: C.mint, a: pj, r: 22 });
      E.txt(c, 'JDK KeyAgreement "ECDH"', 140, 700, { size: 22, w: 800, col: C.mint, a: pj });
      E.txt(c, 'doPhase with an off-curve key:', 140, 750, { size: 21, w: 600, col: C.dim, a: pj });
      E.txt(c, 'InvalidKeyException', 140, 795, { size: 24, w: 700, mono: true, col: C.mint, a: pj });
      const ph = S.pw(0, 'hand-written', 0.5);
      E.panel(c, 980, 660, 830, 200, { tint: C.red, a: ph, r: 22 });
      E.txt(c, 'hand-written curve maths', 1010, 700, { size: 22, w: 800, col: C.red, a: ph });
      E.para(c, 'computes happily with any (x, y) it is given, and leaks the key', 1010, 750, 760, { size: 22, w: 600, a: ph, lh: 1.35 });
    },
  };

  // ================================================================ WHERE YOU'LL MEET IT
  SC.meet = {
    head: 'Where you’ll {meet it}',
    draw(c, S) {
      const cards = [
        ['🧭', 'Choosing a curve', 'Ed25519 / X25519 for new designs, P-256 when a standard asks, secp256k1 for blockchains', 0, 'Pick'],
        ['🎲', 'Nonces', 'a repeated r, or k from Random or a counter, gives away the key', 1, 'repeated r'],
        ['🧮', 'Hand-written curve maths', 'branches on secret bits, BigInteger timing, missed special cases', 1, 'hand-written'],
        ['🔍', 'Unvalidated points', 'points decoded from untrusted bytes with no on-curve check', 1, 'unvalidated'],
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
        ['Chords and tangents mod p', 'add, double, and divide with the modular inverse', C.orange, 0, 'Chords'],
        ['Double-and-add vs √n', 'd × G in about 384 steps; undoing it takes about 2¹²⁸', C.gold, 0, 'double-and-add'],
        ['Nonces', 'ECDSA and Ed25519 nonces must be secret and never repeat', C.pink, 1, 'Keep nonces'],
        ['Points', 'check every received point before using it', C.blue, 1, 'check every point'],
      ];
      items.forEach((it, i) => {
        const p = S.pw(it[3], it[4], 0.6);
        if (p <= 0) return;
        const y = 220 + i * 150;
        E.panel(c, 110 + (1 - ease.out(p)) * 40, y, 1700, 128, { tint: it[2], a: p, r: 22 });
        E.dot(c, 170, y + 64, 12, it[2], p, 14);
        E.txt(c, it[0], 210, y + 42, { size: 30, w: 800, col: it[2], a: p });
        E.txt(c, it[1], 210, y + 92, { size: 25, w: 600, a: p });
      });
      const fin = clamp((t - S.w(1, "That's elliptic") - 0.2) / 0.8);
      E.txt(c, 'Cryptography for Programmers  ·  Lecture 15  ·  Inside Elliptic Curves', E.W / 2, 860, { size: 24, w: 600, al: 'center', col: C.dim, a: fin, ls: 2 });
    },
  };
})();
