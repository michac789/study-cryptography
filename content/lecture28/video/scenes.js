/* Lecture 28 video scenes (Lattice Crypto Hands-On). Registered with LV.def(28); see tools/video/README.md.
   Each scene: draw(c, S, E). Every frame is a pure function of S.t. */
(function () {
  'use strict';
  const SC = window.LV.def(28);
  const E = window.ENGINE;
  const { C, clamp, lerp, ease, rnd, rgba, mixc } = E;
  const back = ease.back;
  const cur = (S, n) => { let k = 0; for (let i = 0; i < n; i++) if (S.t >= S.b(i)) k = i; return k; };

  // a small rounded cell with an optional centred label
  function cell(c, x, y, w, h, label, col, a, o = {}) {
    if (a <= 0) return;
    c.save();
    c.globalAlpha *= a;
    if (o.glow) { c.shadowColor = rgba(col, 0.8); c.shadowBlur = 18 * o.glow; }
    E.rr(c, x, y, w, h, o.r == null ? 7 : o.r);
    c.fillStyle = rgba(col, o.fillA == null ? 0.18 : o.fillA);
    c.fill();
    c.shadowBlur = 0;
    c.strokeStyle = rgba(col, 0.75);
    c.lineWidth = 1.5;
    c.stroke();
    c.restore();
    if (label != null && label !== '') E.txt(c, label, x + w / 2, y + h / 2 + 1, { size: o.size || 20, w: o.w || 700, mono: o.mono !== false, al: 'center', col: o.tc || C.ink, a });
  }
  // a pop-in wrapper: scale around (x, y)
  function pop(c, x, y, p, fn) {
    if (p <= 0) return;
    c.save(); c.translate(x, y); c.scale(0.8 + 0.2 * p, 0.8 + 0.2 * p); fn(clamp(p)); c.restore();
  }
  // a code card that types line ranges per beat
  function typed(S, lines, targets, t, dur) {
    const lens = lines.map((l) => l.length + 1);
    const upto = (n) => lens.slice(0, n).reduce((s, v) => s + v, 0);
    const k = cur(S, targets.length);
    const prev = k === 0 ? 0 : upto(targets[k - 1]);
    return Math.floor(lerp(prev, upto(targets[k]), clamp((t - S.b(k)) / dur)));
  }

  // ---------------------------------------------------------------- lattice plotting
  // the lattice spanned by (2, 1) and (−1, 3): determinant 7
  const G1 = [2, 1], G2 = [-1, 3];
  function latticePts() {
    const pts = [];
    for (let i = -14; i <= 14; i++) for (let j = -10; j <= 10; j++) pts.push([i * G1[0] + j * G2[0], i * G1[1] + j * G2[1]]);
    return pts;
  }
  const LPTS = latticePts();
  // a plot frame: origin (ox, oy) in px, sc px per unit, clipped to rect r = [x, y, w, h]
  function plot(ox, oy, sc, r) {
    return {
      ox, oy, sc, r,
      X: (u) => ox + u * sc,
      Y: (v) => oy - v * sc,
      P(u, v) { return [ox + u * sc, oy - v * sc]; },
      inside(px, py) { return px > r[0] + 8 && px < r[0] + r[2] - 8 && py > r[1] + 8 && py < r[1] + r[3] - 8; },
    };
  }
  function dots(c, F, t, a, o = {}) {
    if (a <= 0) return;
    LPTS.forEach((p, i) => {
      const [x, y] = F.P(p[0], p[1]);
      if (!F.inside(x, y)) return;
      const tw = 0.75 + 0.25 * Math.sin(t * 1.6 + rnd(i, 3) * 6.28);
      const d = Math.hypot(x - F.ox, y - F.oy);
      const q = o.grow == null ? 1 : clamp(o.grow * 1.6 - d / 700);
      E.dot(c, x, y, (o.r || 5) * (0.4 + 0.6 * q), o.col || C.cyan, a * tw * q, 8);
    });
    E.dot(c, F.ox, F.oy, 7, C.ink, a, 10);
  }
  function vec(c, F, from, to, p, col, a, o = {}) {
    if (p <= 0 || a <= 0) return;
    E.arrow(c, [F.P(from[0], from[1]), F.P(to[0], to[1])], p, { col, lw: o.lw || 4, a, glow: o.glow !== false, head: o.head == null ? 16 : o.head, dash: o.dash });
  }

  // ================================================================ TITLE
  SC.title = {
    noHeader: true,
    draw(c, S) {
      const t = S.t;
      const F = plot(960, 560, 46, [0, 0, E.W, E.H]);
      // a slowly drifting lattice in the background
      c.save(); c.globalAlpha *= 0.55 * S.at(0, 1.5);
      c.translate(Math.sin(t * 0.2) * 20, Math.cos(t * 0.17) * 14);
      dots(c, F, t, 1, { col: C.violet, r: 4, grow: S.at(0, 2.5) });
      c.restore();
      const pk = S.at(0.15, 0.8);
      E.txt(c, 'CRYPTOGRAPHY FOR PROGRAMMERS  ·  LECTURE 28', E.W / 2, 228 - (1 - pk) * 10, { size: 24, w: 700, al: 'center', col: C.cyan, ls: 6, a: pk });
      const lines = ['Lattice Crypto', 'Hands-On'];
      let k = 0;
      lines.forEach((title, li) => {
        const size = 100;
        const total = E.measure(c, title, size, 800);
        let x = E.W / 2 - total / 2;
        for (let i = 0; i < title.length; i++, k++) {
          const ch = title[i];
          const w = E.measure(c, ch, size, 800);
          const p = back(clamp((t - 0.3 - k * 0.025) / 0.6));
          const col = mixc(mixc(C.cyan, C.violet, clamp(k / 12)), C.gold, clamp((k - 12) / 10));
          c.save();
          c.translate(x + w / 2, 345 + li * 118 + (1 - p) * 40);
          c.scale(0.6 + 0.4 * p, 0.6 + 0.4 * p);
          E.txt(c, ch, 0, 0, { size, w: 800, al: 'center', col, a: clamp(p), glow: 26, glowCol: rgba(col, 0.6) });
          c.restore();
          x += w;
        }
      });
      c.save();
      const ul = S.at(1.0, 1.2, ease.inOut);
      const g = c.createLinearGradient(E.W / 2 - 560, 0, E.W / 2 + 560, 0);
      g.addColorStop(0, rgba(C.cyan, 0)); g.addColorStop(0.5, rgba(C.violet, 0.9)); g.addColorStop(1, rgba(C.gold, 0));
      c.fillStyle = g; c.fillRect(E.W / 2 - 560 * ul, 538, 1120 * ul, 3);
      c.restore();
      const qs = [
        ['🔢', 'lattices', 'lattices', C.cyan],
        ['🎲', 'noisy equations', 'noisy equations', C.orange],
        ['☕', 'a toy you can run', 'toy scheme', C.gold],
      ];
      qs.forEach((q, i) => {
        const p = back(clamp((t - S.w(0, q[2])) / 0.6));
        pop(c, 390 + i * 570, 730, p, (a) => {
          E.panel(c, -250, -80, 500, 160, { tint: q[3], glow: q[3], glowA: 0.6, a, r: 24, fill: 'rgba(10,13,18,0.85)' });
          E.emoji(c, q[0], 0, -28, 52, a);
          E.txt(c, q[1], 0, 42, { size: 26, w: 700, al: 'center', a });
        });
      });
    },
  };

  // ================================================================ LATTICE: a basis and its integer combinations
  SC.lattice = {
    head: 'A lattice: every {integer combination} of a basis',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      const a0 = S.at(0, 0.6);
      const R = [110, 220, 900, 670];
      E.panel(c, R[0], R[1], R[2], R[3], { tint: S.col, a: a0, r: 22 });
      const F = plot(470, 690, 30, R);
      dots(c, F, t, a0, { grow: S.at(0.2, 2.2) });
      // the good basis
      const pg = S.pw(0, 'b1 is', 0.7, 0, ease.out);
      const dimG = 1 - 0.55 * S.p(2, 0.6);
      vec(c, F, [0, 0], G1, pg, C.cyan, dimG);
      vec(c, F, [0, 0], G2, S.pw(0, 'b2 is', 0.7, 0, ease.out), C.violet, dimG);
      E.txt(c, 'b1', F.X(2) + 18, F.Y(1) + 6, { size: 22, w: 800, col: C.cyan, a: pg * dimG });
      E.txt(c, 'b2', F.X(-1) - 40, F.Y(3), { size: 22, w: 800, col: C.violet, a: S.pw(0, 'b2 is', 0.6) * dimG });
      // beat 1: 3·b1 + b2 = (5, 6), walked step by step
      const walk = [[0, 0], [2, 1], [4, 2], [6, 3], [5, 6]];
      const p1 = S.p(1, 2.4, 0.2, ease.inOut);
      const dim1 = 1 - 0.7 * S.p(2, 0.6);
      for (let i = 0; i < 4; i++) {
        const q = clamp(p1 * 4 - i);
        vec(c, F, walk[i], walk[i + 1], q, i < 3 ? C.cyan : C.violet, dim1, { lw: 3, head: 12 });
      }
      const ph = S.pw(1, 'lands on', 0.5, 0.6, back);
      if (ph > 0) {
        E.ring(c, F.X(5), F.Y(6), 16 + 4 * Math.sin(t * 4), C.gold, 3, clamp(ph) * dim1);
        E.txt(c, '(5, 6)', F.X(5) + 26, F.Y(6) - 18, { size: 22, w: 800, mono: true, col: C.gold, a: clamp(ph) * dim1 });
      }
      // beat 2: the bad basis
      const pb = S.p(2, 1.0, 0.2, ease.out);
      vec(c, F, [0, 0], [5, 13], pb, C.pink, 1, { lw: 4 });
      vec(c, F, [0, 0], [4, 9], S.p(2, 1.0, 0.6, ease.out), C.orange, 1, { lw: 4 });
      E.txt(c, '(5, 13)', F.X(5) + 20, F.Y(13) + 4, { size: 21, w: 800, mono: true, col: C.pink, a: pb });
      E.txt(c, '(4, 9)', F.X(4) + 22, F.Y(9) + 10, { size: 21, w: 800, mono: true, col: C.orange, a: S.p(2, 0.6, 0.8) });

      // right column
      const RX = 1060;
      const rows = [
        [0, 'GOOD BASIS', 'b1 = (2, 1)   b2 = (−1, 3)', 'short, nearly at right angles', C.cyan, 'b1 is'],
        [1, 'AN INTEGER COMBINATION', '3·b1 + 1·b2 = (5, 6)', 'whole numbers only: no dots in between', C.gold, 'Three times'],
        [2, 'BAD BASIS, SAME LATTICE', '(5, 13) and (4, 9)', 'long, nearly parallel: hides the short vectors', C.pink, 'nearly parallel'],
      ];
      rows.forEach((r, i) => {
        const p = S.pw(r[0], r[5], 0.6, 0, back);
        pop(c, RX + 375, 320 + i * 205, p, (a) => {
          const on = k === r[0] ? 1 : 0.55;
          E.panel(c, -375, -85, 750, 170, { tint: r[4], glow: k === r[0] ? r[4] : null, glowA: 0.4, a: a * on, r: 18 });
          E.txt(c, r[1], -345, -46, { size: 18, w: 800, col: r[4], ls: 2, a: a * on });
          E.txt(c, r[2], -345, 2, { size: 30, w: 800, mono: true, a: a * on });
          E.txt(c, r[3], -345, 48, { size: 20, w: 600, col: C.dim, a: a * on });
        });
      });
    },
  };

  // ================================================================ HARD: shortest and closest vector
  SC.hard = {
    head: 'Two hard problems: {shortest} and {closest} vector',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const dim = 1 - 0.35 * S.p(1, 0.6);
      const panels = [
        { x: 110, kick: 'SHORTEST VECTOR (SVP)', sub: 'the shortest non-zero dot', col: C.cyan, ph: 'Shortest vector' },
        { x: 980, kick: 'CLOSEST VECTOR (CVP)', sub: 'the dot nearest a target', col: C.gold, ph: 'Closest vector' },
      ];
      panels.forEach((P, i) => {
        const p = S.pw(0, P.ph, 0.6);
        const a = Math.max(a0 * 0.4, p) * dim;
        const R = [P.x, 220, 830, 520];
        E.panel(c, R[0], R[1], R[2], R[3], { tint: P.col, a, r: 22 });
        E.txt(c, P.kick, P.x + 30, 258, { size: 19, w: 800, col: P.col, ls: 2, a });
        E.txt(c, P.sub, P.x + 30, 292, { size: 21, w: 600, col: C.dim, a });
        const F = plot(P.x + 400, 560, 40, [R[0], R[1] + 80, R[2], R[3] - 80]);
        dots(c, F, t, a, { col: C.cyan, r: 5 });
        if (i === 0) {
          const q = S.pw(0, 'shortest non-zero', 0.8, 0, ease.out);
          vec(c, F, [0, 0], [2, 1], q, C.cyan, a, { lw: 5 });
          vec(c, F, [0, 0], [-2, -1], q, C.cyan, a * 0.5, { lw: 3, dash: [8, 8] });
          E.txt(c, '(2, 1): length √5', F.X(2) + 26, F.Y(1) + 34, { size: 21, w: 800, mono: true, col: C.cyan, a: a * q });
        } else {
          const q = S.pw(0, 'target point', 0.6, 0, back);
          const tx = F.X(3.3), ty = F.Y(3.0);
          if (q > 0) {
            E.cross(c, tx, ty, 14, C.pink, 1, a * clamp(q));
            E.txt(c, 'target', tx + 18, ty - 20, { size: 20, w: 700, col: C.pink, a: a * clamp(q) });
            const q2 = S.pw(0, 'target point', 0.7, 0.6, ease.out);
            E.arrow(c, [[tx, ty], F.P(4, 2)], q2, { col: C.gold, lw: 3, a, head: 10 });
            E.ring(c, F.X(4), F.Y(2), 15, C.gold, 3, a * q2);
            E.txt(c, '(4, 2)', F.X(4) + 22, F.Y(2) + 24, { size: 21, w: 800, mono: true, col: C.gold, a: a * q2 });
          }
        }
      });
      // beat 1: 2D vs hundreds of dimensions
      const p1 = S.p(1, 0.6);
      E.panel(c, 110, 770, 1700, 120, { tint: S.col, a: p1, r: 20, fill: 'rgba(10,13,18,0.9)' });
      const pa = S.pw(1, 'two dimensions', 0.5, 0, back);
      E.chip(c, 480, 830, '2 dimensions: you can see it', { col: C.mint, size: 24, a: clamp(pa) * p1, s: 0.7 + 0.3 * pa });
      const pb = S.pw(1, 'hundreds of dimensions', 0.5, 0, back);
      E.chip(c, 1290, 830, 'hundreds of dimensions + a bad basis: no fast way known', { col: C.pink, size: 24, a: clamp(pb) * p1, s: 0.7 + 0.3 * pb, glow: true });
    },
  };

  // ---------------------------------------------------------------- the worked LWE example, mod 17
  // s = (2, 5); rows a, a·s mod 17, e, b
  const ROWS = [
    { a: [1, 3], as: 0, e: 1, b: 1 },
    { a: [4, 1], as: 13, e: -1, b: 12 },
    { a: [2, 6], as: 0, e: 0, b: 0 },
    { a: [5, 2], as: 3, e: 1, b: 4 },
  ];
  const sgn = (e) => (e > 0 ? '+' + e : e < 0 ? '−' + -e : '0');
  // draws the row grid; cols: which columns show (alpha per column), rowA: alpha per row, rowHl: highlight colour per row
  function lweGrid(c, x, y, o) {
    const cw = [90, 200, 220, 130, 230];
    const head = ['row', 'a', 'a·s mod 17', 'e', 'b = a·s + e'];
    const rh = 74;
    const colA = o.colA, a0 = o.a;
    let cx = x;
    head.forEach((h, j) => {
      E.txt(c, h, cx + cw[j] / 2, y, { size: 20, w: 700, col: C.faint, al: 'center', a: a0 * colA[j] });
      cx += cw[j];
    });
    ROWS.forEach((r, i) => {
      const ry = y + 34 + i * rh;
      const ra = a0 * (o.rowA ? o.rowA[i] : 1);
      if (o.rowHl && o.rowHl[i]) cell(c, x - 8, ry, cw.reduce((s, v) => s + v, 0) + 16, rh - 12, '', o.rowHl[i], ra * o.rowHl.a, { fillA: 0.16, r: 12 });
      const vals = [String(i + 1), '(' + r.a[0] + ', ' + r.a[1] + ')', String(r.as), sgn(r.e), String(r.b)];
      const cols = [C.dim, C.cyan, C.ink, C.orange, C.gold];
      let xx = x;
      vals.forEach((v, j) => {
        const ca = ra * colA[j] * (o.cellA ? o.cellA(i, j) : 1);
        E.txt(c, v, xx + cw[j] / 2, ry + (rh - 12) / 2, { size: 28, w: 700, mono: true, col: cols[j], al: 'center', a: ca });
        xx += cw[j];
      });
    });
    return cw;
  }

  // ================================================================ KEYGEN
  SC.keygen = {
    head: 'Learning with errors: {b = A·s + e} mod 17',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      const a0 = S.at(0, 0.6);
      E.panel(c, 110, 220, 1000, 670, { tint: S.col, a: a0, r: 22 });
      // the secret
      const ps = S.pw(0, 'The secret', 0.6, 0, back);
      E.chip(c, 330, 280, 'secret s = (2, 5)', { col: C.mint, size: 28, a: clamp(ps), s: 0.7 + 0.3 * ps, glow: true, mono: true });
      E.chip(c, 760, 280, 'q = 17', { col: S.col, size: 26, a: S.pw(0, 'modulo 17', 0.5), mono: true });
      // grid: columns reveal over the beats
      const pa = S.pw(1, 'random rows', 0.5);
      const pd = S.pw(1, 'a dot s', 0.5);
      const pe = S.pw(1, 'tiny error', 0.5);
      const pb = S.pw(2, 'b equals', 0.5);
      const rowsP = (p0, i) => clamp((t - p0) / 0.35 - i * 0.6);
      const ta = S.w(1, 'random rows'), td = S.w(1, 'a dot s'), te = S.w(1, 'tiny error'), tb = S.w(2, 'b equals');
      lweGrid(c, 160, 360, {
        a: a0,
        colA: [pa, pa, pd, pe, pb],
        cellA: (i, j) => (j <= 1 ? rowsP(ta, i) : j === 2 ? rowsP(td, i) : j === 3 ? rowsP(te, i) : rowsP(tb, i)),
      });
      // right: public vs secret
      const pp = S.pw(2, 'public key', 0.6, 0, back);
      pop(c, 1460, 380, pp, (a) => {
        E.panel(c, -330, -110, 660, 220, { tint: C.gold, glow: C.gold, glowA: 0.4, a, r: 20 });
        E.txt(c, 'PUBLIC KEY', -300, -70, { size: 19, w: 800, col: C.gold, ls: 3, a });
        E.txt(c, '(A, b)', -300, -16, { size: 40, w: 800, mono: true, a });
        E.txt(c, 'the rows a and the column b', -300, 44, { size: 21, w: 600, col: C.dim, a });
      });
      const pk = S.pw(2, 'public key', 0.6, 0.4, back);
      pop(c, 1460, 620, pk, (a) => {
        E.panel(c, -330, -90, 660, 180, { tint: C.mint, a, r: 20 });
        E.txt(c, 'KEPT SECRET', -300, -52, { size: 19, w: 800, col: C.mint, ls: 3, a });
        E.txt(c, 's  (and the errors e)', -300, 0, { size: 30, w: 800, mono: true, a });
        E.txt(c, 'e is thrown away after key generation', -300, 46, { size: 20, w: 600, col: C.dim, a });
      });
      // the punch line
      const pw = S.pw(2, 'Without e', 0.5, 0, back);
      E.chip(c, 1460, 780, 'no e: elimination finds s', { col: C.dim, size: 22, a: clamp(pw), s: 0.7 + 0.3 * pw });
      const pw2 = S.pw(2, "it's hidden", 0.5, 0, back);
      E.chip(c, 1460, 845, 'with e: s is hidden', { col: C.orange, size: 24, a: clamp(pw2), s: 0.7 + 0.3 * pw2, glow: true });
      void k;
    },
  };

  // ================================================================ ENCRYPT
  SC.encrypt = {
    head: 'Encrypt one bit: {sum random rows}, add q/2 for a 1',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      const a0 = S.at(0, 0.6);
      E.panel(c, 110, 220, 1000, 670, { tint: S.col, a: a0, r: 22 });
      const pick = [true, true, false, true];
      const pr = S.pw(0, 'rows 1, 2', 0.6);
      lweGrid(c, 160, 270, {
        a: a0,
        colA: [1, 1, 0.25, 0.25, 1],
        rowA: pick.map((p) => (p ? 1 : 1 - 0.75 * pr)),
        rowHl: Object.assign(pick.map((p) => (p ? S.col : null)), { a: pr }),
      });
      pick.forEach((p, i) => {
        if (!p) return;
        const q = clamp((t - S.w(0, 'rows 1, 2') - i * 0.25) / 0.4);
        E.check(c, 1060, 270 + 34 + i * 74 + 31, 26, C.mint, q, a0);
      });
      // sums
      const ps = S.p(1, 0.6);
      c.save(); c.globalAlpha *= a0 * ps; c.fillStyle = rgba(C.ink, 0.35); c.fillRect(160, 600, 870, 2); c.restore();
      const pu = S.pw(1, 'u equals', 0.5, 0, back);
      E.txt(c, 'Σ a', 160, 650, { size: 24, w: 700, col: C.faint, a: ps });
      E.txt(c, 'u = (10, 6)', 260, 650, { size: 32, w: 800, mono: true, col: C.cyan, a: clamp(pu) });
      const pv = S.pw(1, 'b parts', 0.5, 0, back);
      E.txt(c, 'Σ b', 610, 650, { size: 24, w: 700, col: C.faint, a: ps });
      E.txt(c, '1+12+4 = 17 ≡ 0', 700, 650, { size: 28, w: 800, mono: true, col: C.gold, a: clamp(pv) });
      // add the bit
      const pbit = S.pw(2, 'add half of q', 0.5, 0, back);
      E.txt(c, 'bit 1', 160, 730, { size: 24, w: 700, col: C.faint, a: clamp(pbit) });
      E.txt(c, 'v = 0 + ⌊17/2⌋ = 8', 260, 730, { size: 32, w: 800, mono: true, col: S.col, a: clamp(pbit) });
      const pc = S.pw(2, 'The ciphertext', 0.5, 0, back);
      E.chip(c, 610, 820, 'ciphertext (u, v) = ((10, 6), 8)', { col: S.col, size: 28, mono: true, a: clamp(pc), s: 0.7 + 0.3 * pc, glow: true });

      // right: what each part means
      const notes = [
        [0, 'random subset', 'a fresh one for every bit', 'rows 1, 2', C.mint],
        [1, 'errors add up too', 'v hides 1 − 1 + 1 = 1 of noise', 'b parts', C.orange],
        [2, 'bit 0 → add 0', 'bit 1 → add ⌊q/2⌋ = 8', 'half of q', C.gold],
      ];
      notes.forEach((n, i) => {
        const p = S.pw(n[0], n[3], 0.5, 0.2, back);
        pop(c, 1470, 320 + i * 200, p, (a) => {
          E.panel(c, -330, -75, 660, 150, { tint: n[4], a: a * (k === n[0] ? 1 : 0.6), r: 18 });
          E.txt(c, n[1], -300, -22, { size: 26, w: 800, col: n[4], a });
          E.txt(c, n[2], -300, 24, { size: 22, w: 600, col: C.dim, a, mono: i === 2 });
        });
      });
    },
  };

  // ================================================================ DECRYPT: rounding on the circle
  SC.decrypt = {
    head: 'Decrypt: subtract u·s, then {round}',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      const a0 = S.at(0, 0.6);
      E.panel(c, 110, 220, 820, 670, { tint: S.col, a: a0, r: 22 });
      const lines = [
        [0, 'u·s = 10·2 + 6·5 = 50 ≡ 16', 'u dot s', C.cyan],
        [0, 'v − u·s = 8 − 16 ≡ 9', '8 minus 16', C.ink],
        [0, '9 = 8 + noise (1 − 1 + 1)', 'plus the noise', C.orange],
      ];
      lines.forEach((l, i) => {
        const p = S.pw(l[0], l[2], 0.5);
        E.txt(c, l[1], 150, 290 + i * 70, { size: 30, w: 800, mono: true, col: l[3], a: p * (k === 2 ? 0.5 : 1) });
      });
      // rounding rule
      const pr = S.pw(1, 'Round on the circle', 0.6);
      E.txt(c, 'ROUNDING RULE', 150, 530, { size: 19, w: 800, col: S.col, ls: 3, a: pr });
      E.txt(c, 'near 0 → bit 0', 150, 580, { size: 28, w: 700, col: C.mint, a: pr, mono: true });
      E.txt(c, 'near q/2 → bit 1', 150, 630, { size: 28, w: 700, col: C.orange, a: pr, mono: true });
      // beat 2
      const p2 = S.p(2, 0.6);
      E.txt(c, 'noise 5:  8 + 5 = 13 → bit 0  ✗', 150, 730, { size: 28, w: 800, mono: true, col: C.red, a: S.pw(2, 'we\'d get 13', 0.5) });
      const pb = S.pw(2, 'must stay under', 0.5, 0, back);
      E.chip(c, 520, 820, 'noise budget: |total noise| < q/4 ≈ 4', { col: C.gold, size: 26, a: clamp(pb), s: 0.7 + 0.3 * pb, glow: true });

      // the circle of residues mod 17
      const CX = 1390, CY = 555, R = 250, Q = 17;
      const pc = S.at(0.2, 0.8);
      const ang = (v) => -Math.PI / 2 + (2 * Math.PI * v) / Q;
      // regions: 1 between q/4 and 3q/4
      c.save(); c.globalAlpha *= pc * pr;
      c.lineWidth = 34; c.lineCap = 'butt';
      c.strokeStyle = rgba(C.orange, 0.35); c.beginPath(); c.arc(CX, CY, R, ang(Q / 4), ang(3 * Q / 4)); c.stroke();
      c.strokeStyle = rgba(C.mint, 0.3); c.beginPath(); c.arc(CX, CY, R, ang(3 * Q / 4), ang(Q / 4 + Q)); c.stroke();
      c.restore();
      E.ring(c, CX, CY, R, C.faint, 2, pc);
      for (let v = 0; v < Q; v++) {
        const x = CX + Math.cos(ang(v)) * R, y = CY + Math.sin(ang(v)) * R;
        E.dot(c, x, y, 5, C.ink, pc * 0.8, 0);
        const lx = CX + Math.cos(ang(v)) * (R + 38), ly = CY + Math.sin(ang(v)) * (R + 38);
        E.txt(c, String(v), lx, ly, { size: 19, w: 700, mono: true, col: C.dim, al: 'center', a: pc });
      }
      E.txt(c, 'bit 0', CX, CY - R + 70, { size: 26, w: 800, col: C.mint, al: 'center', a: pc * pr });
      E.txt(c, 'bit 1', CX, CY + R - 70, { size: 26, w: 800, col: C.orange, al: 'center', a: pc * pr });
      // the marker: 8 (clean), then 9 (with noise), then 13 (too much noise)
      const pm = S.pw(0, '8 plus the noise', 0.8, 0, ease.inOut);
      const pm2 = S.pw(2, "we'd get 13", 1.0, 0, ease.inOut);
      if (S.t > S.w(0, '8 minus 16')) {
        let v = lerp(8, 9, pm);
        v = lerp(v, 13, pm2);
        const x = CX + Math.cos(ang(v)) * R, y = CY + Math.sin(ang(v)) * R;
        const col = pm2 > 0.7 ? C.red : C.gold;
        E.dot(c, x, y, 15, col, 1, 22);
        // a dashed "where it should be" marker at 8
        E.txt(c, pm2 > 0.7 ? '13 → 0 ✗' : '9 → 1 ✓', CX, CY, { size: 40, w: 800, mono: true, al: 'center', col, a: Math.max(pm, pm2) * S.pw(1, 'decrypts to 1', 0.5) + pm2 * 0 });
      }
      void p2;
    },
  };

  // ================================================================ TOY CODE
  const TOY = [
    'static final int N = 8, M = 20, Q = 97;     // secret length, rows, modulus',
    '',
    '// key generation: b = A·s + e mod q',
    'int e = RNG.nextInt(2 * noise + 1) - noise;  // small error',
    'b[i] = mod(dot + e);',
    '',
    '// encrypt: a random subset of rows, plus bit·⌊q/2⌋',
    'if (!RNG.nextBoolean()) continue;',
    'u[N] = mod(u[N] + bit * (Q / 2));',
    '',
    '// decrypt: v − <u, s>, rounded to 0 or q/2',
    'int d = mod(ct[N] - dot);',
    'return (d > Q / 4 && d < 3 * Q / 4) ? 1 : 0;',
  ];
  SC.toycode = {
    head: 'The toy in plain Java: {SecureRandom} and int arrays',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const k = cur(S, 3);
      const hl = {};
      if (k === 0) { [0, 3, 7].forEach((i) => (hl[i] = S.col)); }
      if (k >= 1) { [3, 11, 12].forEach((i) => (hl[i] = S.col)); }
      const reveal = typed(S, TOY, [13, 13, 13], t, 3.0);
      E.codeCard(c, TOY, 90, 212, 1180, { size: 24, lh: 1.5, title: 'ToyLwe.java', hl, hlW: 1140, col: S.col, glow: true, a: a0, reveal });
      // results
      const RX = 1320, RW = 500;
      const p1 = S.p(1, 0.6);
      E.panel(c, RX, 220, RW, 420, { tint: S.col, a: p1, r: 20 });
      E.txt(c, '10,000 RANDOM BITS', RX + 30, 262, { size: 19, w: 800, col: S.col, ls: 2, a: p1 });
      const res = [
        ['noise in [−1, 1]', 0, C.mint, 'minus 1 to 1'],
        ['noise in [−10, 10]', 974, C.red, 'up to 10'],
      ];
      res.forEach((r, i) => {
        const p = S.pw(1, r[3], 0.9, 0.2, ease.out);
        const y = 330 + i * 150;
        E.txt(c, r[0], RX + 30, y, { size: 23, w: 700, mono: true, a: p1 });
        cell(c, RX + 30, y + 26, RW - 60, 36, '', C.faint, p1, { fillA: 0.08, r: 10 });
        const w = Math.max(6, (RW - 60) * (r[1] / 10000) * 4 * p);
        cell(c, RX + 30, y + 26, w, 36, '', r[2], p1 * clamp(p * 3), { fillA: 0.6, r: 10, glow: 0.6 });
        E.txt(c, Math.round(r[1] * p) + ' wrong', RX + 30 + w + 16, y + 45, { size: 23, w: 800, mono: true, col: r[2], a: p1 * clamp(p * 3) });
      });
      E.txt(c, 'bar scale: 0 to 2,500', RX + 30, 610, { size: 17, w: 600, col: C.faint, a: p1 });
      // beat 2: trade-off
      const p2 = S.pw(2, 'trade-off', 0.5, 0, back);
      pop(c, RX + RW / 2, 720, p2, (a) => {
        E.panel(c, -250, -62, 500, 124, { tint: C.gold, glow: C.gold, glowA: 0.4, a, r: 18 });
        E.txt(c, 'enough noise to hide s', 0, -20, { size: 24, w: 800, col: C.gold, al: 'center', a });
        E.txt(c, 'little enough to decrypt', 0, 20, { size: 24, w: 800, col: C.gold, al: 'center', a });
      });
      const pt = S.pw(2, 'Never use', 0.5, 0, back);
      E.chip(c, RX + RW / 2, 840, 'toy only: 8 numbers is easy to break', { col: C.red, size: 21, a: clamp(pt), s: 0.7 + 0.3 * pt });
    },
  };

  // ================================================================ RING: polynomials and modules
  SC.ring = {
    head: 'ML-KEM: {polynomials} mod 3329, in a small {module}',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 4);
      const a0 = S.at(0, 0.6);
      // top: one number becomes 256 coefficients
      const dTop = k >= 2 ? 0.5 : 1;
      E.panel(c, 110, 220, 1700, 300, { tint: S.col, a: a0 * dTop, r: 22 });
      E.txt(c, 'TOY: MOD 97', 150, 262, { size: 19, w: 800, col: C.orange, ls: 2, a: a0 * dTop });
      cell(c, 150, 290, 110, 60, '42', C.orange, a0 * dTop, { size: 26 });
      E.arrow(c, [[290, 320], [400, 320]], S.pw(0, 'becomes', 0.6), { col: S.col, lw: 3, a: dTop });
      const pp = S.pw(0, '256 coefficients', 1.2, 0, ease.out);
      E.txt(c, 'ML-KEM: A POLYNOMIAL, 256 COEFFICIENTS MOD 3329', 430, 262, { size: 19, w: 800, col: S.col, ls: 2, a: a0 * dTop * clamp(pp * 2) });
      const NC = 48, X0 = 430, CW = 27;
      // beat 1: multiply by x shifts by one place; the top coefficient wraps with a minus sign
      const pr = S.pw(1, 'wrap around', 1.4, 0, ease.inOut);
      const shift = k === 1 ? pr : k >= 2 ? 1 : 0;
      for (let i = 0; i < NC; i++) {
        const q = clamp(pp * NC - i * 0.8);
        const h = 20 + 60 * rnd(i, 7);
        const x = X0 + (i + shift) * CW;
        const wrapped = i === NC - 1 && shift > 0;
        const xx = wrapped ? lerp(X0 + (NC - 1) * CW, X0, shift) : x;
        const col = wrapped ? C.pink : S.col;
        if (wrapped) {
          cell(c, xx + 2, 430 - h, CW - 4, h, '', col, a0 * dTop * q, { fillA: 0.6, r: 4 });
        } else if (i + shift <= NC - 0.5) {
          cell(c, x + 2, 430 - h, CW - 4, h, '', col, a0 * dTop * q, { fillA: 0.45, r: 4 });
        }
      }
      E.txt(c, '… 256 in all', X0 + NC * CW + 20, 400, { size: 20, w: 700, col: C.dim, a: a0 * dTop * clamp(pp * 2) });
      const pw = S.pw(1, 'x to the 256', 0.5, 0, back);
      E.chip(c, 760, 475, 'times x: shift; x²⁵⁶ = −1, so the top wraps with a minus', { col: C.pink, size: 22, a: clamp(pw) * dTop, s: 0.7 + 0.3 * pw });
      E.txt(c, '−', X0 + 8, 330, { size: 34, w: 800, col: C.pink, a: clamp(shift * 3 - 2) * dTop });

      // bottom-left: modules
      const p2 = S.p(2, 0.6);
      E.panel(c, 110, 560, 1060, 330, { tint: C.violet, a: p2 * (k === 3 ? 0.6 : 1), r: 22 });
      E.txt(c, 'MODULE: A k × k MATRIX OF POLYNOMIALS', 150, 600, { size: 19, w: 800, col: C.violet, ls: 2, a: p2 });
      const mods = [[2, 'ML-KEM-512', '512 dims'], [3, 'ML-KEM-768', '768 dims'], [4, 'ML-KEM-1024', '1024 dims']];
      mods.forEach((m, i) => {
        const q = S.pw(2, ['2 by 2', '3 by 3', '4 by 4'][i], 0.5, 0, back);
        const cx = 290 + i * 330, top = 640, sz = 34;
        const g = m[0] * sz;
        for (let r = 0; r < m[0]; r++) for (let cc = 0; cc < m[0]; cc++) {
          const wob = 0.85 + 0.15 * Math.sin(t * 2 + r + cc + i);
          cell(c, cx - g / 2 + cc * sz + 2, top + r * sz + 2, sz - 4, sz - 4, '', C.violet, p2 * clamp(q) * wob, { fillA: 0.4, r: 5 });
        }
        E.txt(c, m[1], cx, 820, { size: 22, w: 800, col: C.ink, al: 'center', a: p2 * clamp(q), mono: true });
        E.txt(c, 'k = ' + m[0] + ' · ' + m[2], cx, 855, { size: 19, w: 600, col: C.dim, al: 'center', a: p2 * clamp(q) });
      });
      // bottom-right: compression
      const p3 = S.p(3, 0.6);
      E.panel(c, 1210, 560, 600, 330, { tint: C.gold, glow: k === 3 ? C.gold : null, glowA: 0.4, a: p3, r: 22 });
      E.txt(c, 'COMPRESSION', 1250, 600, { size: 19, w: 800, col: C.gold, ls: 2, a: p3 });
      const bits = '110100111011'.split('');
      const cut = S.pw(3, 'drops low bits', 0.8, 0, ease.inOut);
      bits.forEach((b, i) => {
        const low = i >= 8;
        const a = p3 * (low ? 1 - 0.85 * cut : 1);
        cell(c, 1250 + i * 44, 650 - (low ? cut * 30 : 0), 38, 50, b, low ? C.red : C.gold, a, { size: 24 });
      });
      E.txt(c, '12-bit coefficient → keep the top bits', 1250, 750, { size: 21, w: 600, col: C.dim, a: p3 });
      const pn = S.pw(3, 'a little noise', 0.5, 0, back);
      E.chip(c, 1510, 830, 'smaller ciphertext, a little more noise', { col: C.gold, size: 21, a: clamp(pn), s: 0.7 + 0.3 * pn });
    },
  };

  // ================================================================ FO: Fujisaki–Okamoto
  SC.fo = {
    head: '{Fujisaki–Okamoto}: decrypt, re-encrypt, compare',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      const a0 = S.at(0, 0.6);
      // beat 0: the problem
      const p0 = S.p(0, 0.6) * (1 - 0.5 * S.p(1, 0.6));
      E.panel(c, 110, 220, 1700, 110, { tint: C.red, a: p0, r: 20 });
      E.emoji(c, '🕵️', 180, 275, 44, p0);
      E.txt(c, 'tampered ciphertexts + "did it decrypt?" answers  →  clues about the secret key', 240, 276, { size: 25, w: 700, a: p0 });
      // the pipeline
      const Y = 470;
      const nodes = [
        [180, 'ciphertext c', C.cyan, 0, 'Fujisaki'],
        [520, 'decrypt → m′', S.col, 1, 'decrypts'],
        [860, 're-encrypt m′ → c′', S.col, 1, 're-encrypts'],
        [1200, 'c′ = c ?', C.gold, 1, 'compares'],
      ];
      nodes.forEach((n, i) => {
        const p = S.pw(n[3], n[4], 0.5, 0, back);
        pop(c, n[0] + 140, Y, p, (a) => {
          E.panel(c, -150, -55, 300, 110, { tint: n[2], glow: n[2], glowA: 0.35, a, r: 18 });
          E.txt(c, n[1], 0, 0, { size: 24, w: 800, mono: true, al: 'center', a });
        });
        if (i > 0) {
          const q = S.pw(n[3], n[4], 0.5, 0, ease.out);
          E.arrow(c, [[nodes[i - 1][0] + 290, Y], [n[0] - 10, Y]], q, { col: S.col, lw: 3, a: a0 });
        }
      });
      // travelling token
      if (k >= 1) {
        const u = ((t - S.b(1)) % 3) / 3;
        const x = lerp(320, 1340, u);
        E.dot(c, x, Y + 75, 7, S.col, 0.9, 14);
      }
      // beat 2: branches
      const pY = S.pw(2, 'A match', 0.6, 0, ease.out);
      const pN = S.pw(2, 'A mismatch', 0.6, 0, ease.out);
      E.arrow(c, [[1490, Y - 20], [1560, Y - 20], [1560, 650], [1390, 650]], pY, { col: C.mint, lw: 3 });
      E.arrow(c, [[1490, Y + 20], [1700, Y + 20], [1700, 800], [1390, 800]], pN, { col: C.pink, lw: 3 });
      E.txt(c, 'yes', 1575, 560, { size: 21, w: 800, col: C.mint, a: pY });
      E.txt(c, 'no', 1715, 640, { size: 21, w: 800, col: C.pink, a: pN });
      pop(c, 860, 650, S.pw(2, 'real key', 0.5, 0, back), (a) => {
        E.panel(c, -510, -55, 1020, 110, { tint: C.mint, glow: C.mint, glowA: 0.4, a, r: 18 });
        E.txt(c, 'shared key from m′: the real 32-byte key', 0, 0, { size: 26, w: 800, al: 'center', a });
      });
      pop(c, 860, 800, S.pw(2, 'hashed from', 0.5, 0, back), (a) => {
        E.panel(c, -510, -55, 1020, 110, { tint: C.pink, glow: C.pink, glowA: 0.4, a, r: 18 });
        E.txt(c, 'key = hash(secret z, c): implicit rejection', 0, -14, { size: 26, w: 800, al: 'center', a });
        E.txt(c, 'no error to observe; the AEAD check fails later', 0, 24, { size: 20, w: 600, col: C.dim, al: 'center', a });
      });
    },
  };

  // ================================================================ ABORTS: Fiat–Shamir with aborts
  SC.aborts = {
    head: 'ML-DSA signs with {Fiat–Shamir with aborts}',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      const a0 = S.at(0, 0.6);
      // the loop of steps
      const steps = [
        [300, 330, 'pick short mask y', 0, 'short mask', C.violet],
        [780, 330, 'commit: w = A·y', 0, 'commit', C.violet],
        [1260, 330, 'c = hash(w, message)', 1, 'challenge c', C.cyan],
        [1260, 560, 'z = y + c·s', 1, 'z equals', C.gold],
        [780, 560, 'z small enough?', 2, 'too big', C.pink],
      ];
      steps.forEach((s, i) => {
        const p = S.pw(s[3], s[4], 0.5, 0, back);
        pop(c, s[0], s[1], p, (a) => {
          E.panel(c, -200, -55, 400, 110, { tint: s[5], glow: s[5], glowA: 0.3, a, r: 18 });
          E.txt(c, s[2], 0, 0, { size: 24, w: 800, mono: true, al: 'center', a });
        });
      });
      const seg = (i, j, k2, w) => E.arrow(c, w, S.pw(steps[j][3], steps[j][4], 0.5, 0, ease.out), { col: S.col, lw: 3, a: a0 });
      seg(0, 1, 0, [[500, 330], [570, 330]]);
      seg(1, 2, 0, [[980, 330], [1050, 330]]);
      seg(2, 3, 0, [[1260, 385], [1260, 495]]);
      seg(3, 4, 0, [[1050, 560], [990, 560]]);
      // no: retry
      const pr = S.pw(2, 'retries', 0.7, 0, ease.out);
      E.arrow(c, [[580, 560], [300, 560], [300, 395]], pr, { col: C.pink, lw: 3, dash: [10, 8], dashOff: -t * 30 });
      E.txt(c, 'too big: abort, retry', 310, 610, { size: 22, w: 800, col: C.pink, a: pr });
      // yes: output
      const py = S.pw(2, 'loops a few times', 0.6, 0, ease.out);
      E.arrow(c, [[780, 620], [780, 700]], py, { col: C.mint, lw: 3 });
      pop(c, 780, 760, py, (a) => {
        E.panel(c, -240, -50, 480, 100, { tint: C.mint, glow: C.mint, glowA: 0.4, a, r: 18 });
        E.txt(c, 'signature: (c, z)', 0, 0, { size: 26, w: 800, mono: true, al: 'center', a });
      });
      // a token running the loop: reject, reject, accept
      if (k === 2) {
        const tt = t - S.w(2, 'retries');
        if (tt > 0) {
          const path = [[300, 330], [780, 330], [1260, 330], [1260, 560], [780, 560]];
          const lap = 2.2;
          const n = Math.floor(tt / lap), u = (tt % lap) / lap;
          if (n < 3) {
            const segs = path.length - 1;
            const f = Math.min(segs - 0.001, u * segs * 1.15);
            const si = Math.floor(f), fu = f - si;
            const pt = si < segs ? [lerp(path[si][0], path[si + 1][0], fu), lerp(path[si][1], path[si + 1][1], fu)] : path[segs];
            const col = n < 2 ? C.pink : C.mint;
            E.dot(c, pt[0], pt[1] - 70, 9, col, 1, 16);
          }
          for (let i = 0; i < Math.min(3, n + (u > 0.87 ? 1 : 0)); i++) {
            const ok = i === 2;
            E.chip(c, 1260 + i * 180, 760, ok ? 'try ' + (i + 1) + ': keep' : 'try ' + (i + 1) + ': abort', { col: ok ? C.mint : C.pink, size: 20, w: 160 });
          }
        }
      }
      // beat 1 note
      const pn = S.pw(1, 'The answer', 0.5, 0, back);
      pop(c, 1560, 470, pn, (a) => {
        E.txt(c, 'y masks the secret s', 0, 0, { size: 22, w: 700, col: C.dim, al: 'center', a });
      });
      const pv = S.pw(2, 'verifying never does', 0.5, 0, back);
      E.chip(c, 960, 860, 'signing may loop; verification is one pass', { col: S.col, size: 24, a: clamp(pv), s: 0.7 + 0.3 * pv, glow: true });
    },
  };

  // ================================================================ REDUCE: Gauss reduction
  // steps of Lagrange–Gauss reduction on (4, 9), (5, 13): pairs [short, long]
  const GSTEPS = [
    [[4, 9], [5, 13], 'start: (4, 9), (5, 13)'],
    [[1, 4], [4, 9], '(5, 13) − 1·(4, 9) = (1, 4)'],
    [[2, 1], [1, 4], '(4, 9) − 2·(1, 4) = (2, 1)'],
    [[2, 1], [-1, 3], '(1, 4) − 1·(2, 1) = (−1, 3)'],
  ];
  SC.reduce = {
    head: '{Lattice reduction}: a bad basis back to a good one',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      const a0 = S.at(0, 0.6);
      const R = [110, 220, 760, 670];
      const dimL = k === 2 ? 0.5 : 1;
      E.panel(c, R[0], R[1], R[2], R[3], { tint: S.col, a: a0 * dimL, r: 22 });
      const F = plot(400, 820, 36, R);
      dots(c, F, t, a0 * dimL, { r: 5 });
      // which step: advance through beat 1
      const sp = S.pw(1, 'Subtract', 1, 0, ease.lin);
      const t0 = S.w(1, 'Subtract'), t1 = S.w(1, 'shrink back') + 1.2;
      const prog = k === 0 ? 0 : clamp((t - t0) / Math.max(1, t1 - t0)) * 3;
      const si = Math.min(3, Math.floor(prog)), fu = ease.inOut(clamp(prog - si));
      const A = GSTEPS[si], B = GSTEPS[Math.min(3, si + 1)];
      const mixv = (u, v) => [lerp(u[0], v[0], fu), lerp(u[1], v[1], fu)];
      const v1 = si < 3 ? mixv(A[0], B[0]) : A[0], v2 = si < 3 ? mixv(A[1], B[1]) : A[1];
      const pv = S.pw(0, 'bad basis', 0.8, 0, ease.out);
      vec(c, F, [0, 0], v1, pv, C.cyan, dimL, { lw: 5 });
      vec(c, F, [0, 0], v2, pv, C.violet, dimL, { lw: 5 });
      // right: the steps
      const RX = 920;
      const pE = S.pw(0, "Euclid's", 0.5, 0, back);
      E.chip(c, RX + 445, 260, "Gauss reduction: Euclid's gcd, for vectors", { col: S.col, size: 24, a: clamp(pE) * (k === 2 ? 0.5 : 1), s: 0.7 + 0.3 * pE });
      GSTEPS.forEach((g, i) => {
        const on = k >= 1 ? prog >= i - 0.05 : i === 0 && pv > 0;
        const a = on ? (k === 2 ? 0.45 : 1) : 0;
        if (a <= 0) return;
        const hot = Math.floor(prog) === i || (i === 3 && prog >= 3);
        cell(c, RX, 315 + i * 72, 890, 58, '', hot ? S.col : C.faint, a, { fillA: hot ? 0.18 : 0.06, r: 12 });
        E.txt(c, g[2], RX + 24, 345 + i * 72, { size: 26, w: 800, mono: true, col: i === 3 ? C.mint : C.ink, a });
      });
      const pd = S.pw(1, 'shrink back', 0.5, 0.8, back);
      E.chip(c, RX + 445, 640, 'same lattice, short basis: the shortest vector is (2, 1)', { col: C.mint, size: 22, a: clamp(pd) * (k === 2 ? 0.5 : 1), s: 0.7 + 0.3 * pd });
      // beat 2: cost vs dimension
      const p2 = S.p(2, 0.6);
      if (p2 > 0) {
        E.panel(c, RX, 300, 890, 590, { tint: C.pink, a: p2, r: 22, fill: 'rgba(10,13,18,0.94)' });
        E.txt(c, 'LLL, BKZ: REDUCTION IN MANY DIMENSIONS', RX + 30, 340, { size: 19, w: 800, col: C.pink, ls: 2, a: p2 });
        const gx = RX + 90, gy = 800, gw = 740, gh = 380;
        E.arrow(c, [[gx, gy], [gx + gw, gy]], p2, { col: C.faint, lw: 2, head: 10 });
        E.arrow(c, [[gx, gy], [gx, gy - gh]], p2, { col: C.faint, lw: 2, head: 10 });
        E.txt(c, 'dimension and noise →', gx + gw, gy + 34, { size: 19, w: 600, col: C.dim, al: 'right', a: p2 });
        E.txt(c, 'attack cost', gx - 14, gy - gh - 20, { size: 19, w: 600, col: C.dim, a: p2 });
        const pc = S.pw(2, 'cost explodes', 1.0, 0, ease.inOut);
        const pts = [];
        for (let i = 0; i <= 40; i++) { const u = i / 40 * Math.max(0.02, pc); pts.push([gx + u * gw, gy - gh * (Math.exp(4 * u) - 1) / (Math.exp(4) - 1)]); }
        E.arrow(c, pts, 1, { col: C.pink, lw: 4, head: 0, a: p2, glow: true });
        const pt = S.pw(2, 'crush toy sizes', 0.5, 0, back);
        E.dot(c, gx + 30, gy - 2, 10, C.mint, clamp(pt) * p2, 14);
        E.txt(c, 'toy: broken in moments', gx + 50, gy - 34, { size: 21, w: 700, col: C.mint, a: clamp(pt) * p2 });
        const pr = S.pw(2, 'cost explodes', 0.5, 0.9, back);
        E.dot(c, gx + gw * 0.92, gy - gh * (Math.exp(3.68) - 1) / (Math.exp(4) - 1), 10, C.gold, clamp(pr) * p2, 14);
        E.txt(c, 'ML-KEM: 512+ dimensions', gx + gw * 0.92 - 30, gy - gh * 0.8, { size: 21, w: 700, col: C.gold, al: 'right', a: clamp(pr) * p2 });
      }
      void sp;
    },
  };

  // ================================================================ PARAMS: choosing a parameter set
  SC.params = {
    head: 'Choosing an {ML-KEM parameter set}',
    draw(c, S) {
      const a0 = S.at(0, 0.6);
      const k = cur(S, 2);
      const cols = [{ w: 300 }, { w: 150, al: 'right' }, { w: 270, al: 'right' }, { w: 300, al: 'right' }, { w: 300, al: 'right' }, { w: 300, al: 'right' }];
      const rows = [
        ['ML-KEM-512', '2', '1', '800 B', '768 B', '32 B'],
        ['ML-KEM-768', '3', '3', '1184 B', '1088 B', '32 B'],
        ['ML-KEM-1024', '4', '5', '1568 B', '1568 B', '32 B'],
      ];
      const hlRow = [null, k === 1 ? S.col : null, k === 1 ? C.violet : null];
      E.panel(c, 110, 220, 1700, 360, { tint: S.col, a: a0, r: 22 });
      E.table(c, 150, 250, cols, rows.map((r, i) => ({
        cells: r,
        a: S.pw(0, ['512', '768', '1024'][i], 0.5),
        hl: hlRow[i], hlA: 0.14,
        cellCols: [C.ink, C.dim, C.gold, C.ink, C.ink, C.mint],
      })), { header: ['parameter set', 'k', 'NIST category', 'public key', 'ciphertext', 'shared secret'], rh: 72, size: 28, mono: true, a: a0 });
      const pa = S.pw(0, '32-byte keys', 0.5, 0, back);
      E.chip(c, 1500, 615, 'every set: a 32-byte shared secret', { col: C.mint, size: 22, a: clamp(pa) * (k === 1 ? 0.6 : 1), s: 0.7 + 0.3 * pa });
      // beat 1: advice + code
      const p1 = S.p(1, 0.6);
      const code = [
        'kpg.initialize(MLKEMParameterSpec.ml_kem_768);   // the default',
        'kp.getPublic().getEncoded().length;   // 1206: 1184 + 22-byte X.509 header',
      ];
      E.codeCard(c, code, 110, 660, 1150, { size: 22, lh: 1.5, title: 'MlKemSizes.java', col: S.col, a: p1, hl: { 0: S.col }, hlW: 1110 });
      const pd = S.pw(1, 'hybrid', 0.5, 0, back);
      pop(c, 1545, 720, pd, (a) => {
        E.panel(c, -265, -55, 530, 110, { tint: S.col, glow: S.col, glowA: 0.4, a, r: 18 });
        E.txt(c, '768: default, used in', 0, -16, { size: 22, w: 700, al: 'center', a });
        E.txt(c, 'X25519MLKEM768', 0, 20, { size: 24, w: 800, mono: true, col: S.col, al: 'center', a });
      });
      const pt = S.pw(1, 'top category', 0.5, 0, back);
      E.chip(c, 1545, 840, '1024: when policy requires category 5', { col: C.violet, size: 21, a: clamp(pt), s: 0.7 + 0.3 * pt });
    },
  };

  // ================================================================ SLASH: constant time and KyberSlash
  SC.slash = {
    head: 'Constant time, and the {KyberSlash} timing bugs',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      const a0 = S.at(0, 0.6);
      // left: timing bars for many decapsulations
      E.panel(c, 110, 220, 820, 530, { tint: S.col, a: a0, r: 22 });
      E.txt(c, 'DECAPSULATION TIME, CALL BY CALL', 150, 262, { size: 19, w: 800, col: S.col, ls: 2, a: a0 });
      const leaky = S.pw(1, 'Division time varies', 0.6);
      const fixed = S.pw(2, 'multiply and shift', 0.8, 0, ease.inOut);
      const N = 22;
      for (let i = 0; i < N; i++) {
        const q = clamp(S.at(0.3, 1.2) * N - i);
        const jitter = rnd(i, 5);
        const base = 220;
        const w = base + 180 * jitter * leaky * (1 - fixed);
        const col = mixc(C.mint, C.red, leaky * (1 - fixed) * jitter);
        cell(c, 150, 295 + i * 17, w * q, 12, '', col, a0, { fillA: 0.6, r: 4 });
      }
      E.txt(c, k === 0 ? 'constant: the same every time' : fixed > 0.5 ? 'fixed: the same every time' : 'leaky: depends on secret values', 150, 718, { size: 22, w: 700, col: fixed > 0.5 || k === 0 ? C.mint : C.red, a: a0 });
      // right: the chain of the leak
      const chain = [
        ['secret-dependent value', C.violet, 'secret-dependent'],
        ['÷ q  (a DIV instruction)', C.pink, 'dividing'],
        ['time varies with the value', C.red, 'Division time varies'],
        ['many timings → key bits', C.red, 'leaked key bits'],
      ];
      chain.forEach((ch, i) => {
        const p = S.pw(1, ch[2], 0.5, 0, back);
        const y = 270 + i * 110;
        pop(c, 1370, y + 40, p, (a) => {
          E.panel(c, -400, -40, 800, 80, { tint: ch[1], a: a * (k === 2 ? 0.55 : 1), r: 16 });
          E.txt(c, ch[0], 0, 0, { size: 25, w: 800, mono: i === 1, al: 'center', a: a * (k === 2 ? 0.7 : 1) });
        });
        if (i > 0) E.arrow(c, [[1370, y - 30], [1370, y]], p, { col: C.faint, lw: 2, head: 8 });
      });
      const pk = S.pw(1, 'KyberSlash', 0.5, 0, back);
      E.chip(c, 1370, 240, 'KyberSlash, 2023–24', { col: C.pink, size: 22, a: clamp(pk) * (k === 2 ? 0.6 : 1), s: 0.7 + 0.3 * pk });
      // beat 2: fix + lesson
      const pf = S.pw(2, 'multiply and shift', 0.5, 0, back);
      E.chip(c, 1370, 720, 'fix: multiply by a constant and shift', { col: C.mint, size: 24, a: clamp(pf), s: 0.7 + 0.3 * pf, glow: true });
      const lessons = [['vetted library', 'vetted'], ['maintained', 'maintained'], ['apply security updates', 'security updates']];
      lessons.forEach((l, i) => {
        const p = S.pw(2, l[1], 0.5, 0, back);
        pop(c, 360 + i * 600, 830, p, (a) => {
          E.panel(c, -250, -45, 500, 90, { tint: C.gold, glow: C.gold, glowA: 0.4, a, r: 18 });
          E.txt(c, l[0], 0, 0, { size: 27, w: 800, col: C.gold, al: 'center', a });
        });
      });
    },
  };

  // ================================================================ MEET
  SC.meet = {
    head: "Where you'll {meet it}",
    draw(c, S) {
      const t = S.t;
      const items = [
        ['🎚️', 'Parameter sets', 'ML-KEM-512, 768 or 1024: 768 by default', 'parameter set', 0, 'ml_kem_768'],
        ['🔍', 'Library reviews', 'constant-time decapsulation, Fujisaki–Okamoto, test vectors', 'reviewing', 0, 'constant time?'],
        ['⏱️', 'Timing advisories', 'KyberSlash-style bugs: read them, then upgrade', 'timing-bug', 0, 'upgrade'],
        ['📦', 'Size budgets', 'kilobyte keys and ciphertexts in headers, columns, packets', 'size budgets', 1, '1184 + 1088 B'],
      ];
      items.forEach((it, i) => {
        const p = S.pw(it[4], it[3], 0.6, 0, back);
        if (p <= 0) return;
        const x = 120 + i * 425, y = 240;
        c.save(); c.translate(x + 200, y + 320); c.scale(0.8 + 0.2 * p, 0.8 + 0.2 * p);
        E.panel(c, -200, -320, 400, 640, { tint: C.mint, glow: C.mint, glowA: 0.3, a: clamp(p), r: 22 });
        E.emoji(c, it[0], 0, -210, 64, clamp(p));
        E.txt(c, it[1], 0, -110, { size: 28, w: 800, al: 'center', a: clamp(p) });
        E.para(c, it[2], -170, -50, 340, { size: 23, w: 600, col: C.dim, a: clamp(p), lh: 1.4 });
        const u = ((t + i * 0.7) % 3) / 3;
        cell(c, -170, 200, 340, 70, '', C.mint, clamp(p) * (0.6 + 0.4 * Math.sin(u * Math.PI * 2)), { fillA: 0.1 });
        E.txt(c, it[5], 0, 236, { size: 22, w: 700, col: C.mint, al: 'center', a: clamp(p), mono: true });
        c.restore();
      });
    },
  };

  // ================================================================ RECAP
  SC.recap = {
    head: '{Recap}',
    draw(c, S) {
      const t = S.t;
      const F = plot(960, 560, 46, [0, 0, E.W, E.H]);
      c.save(); c.globalAlpha *= 0.25; dots(c, F, t, 1, { col: C.violet, r: 3 }); c.restore();
      const items = [
        ['🔢', 'Lattices', 'short vectors hide behind bad bases; reduction attacks them', C.cyan, 'Lattices hide'],
        ['🎲', 'LWE', 'b = A·s + e: small noise hides s; rounding removes it', C.orange, 'adds small noise'],
        ['🧩', 'ML-KEM', 'polynomials mod 3329, k × k modules, Fujisaki–Okamoto', C.gold, 'polynomials, modules'],
        ['✍️', 'ML-DSA', 'Fiat–Shamir with aborts: signing retries until z is safe', C.violet, 'retries until safe'],
        ['⏱️', 'Implementations', 'constant time, vetted libraries, security updates', C.pink, 'constant time'],
      ];
      items.forEach((it, i) => {
        const p = back(clamp((t - S.w(0, it[4]) - 0.1) / 0.6));
        if (p <= 0) return;
        const y = 220 + i * 136;
        c.save(); c.translate(960, y + 58); c.scale(0.85 + 0.15 * p, 0.85 + 0.15 * p);
        E.panel(c, -820, -60, 1640, 120, { tint: it[3], glow: it[3], glowA: 0.5, a: clamp(p), r: 22 });
        E.emoji(c, it[0], -740, 0, 50, clamp(p));
        E.txt(c, it[1], -660, -22, { size: 22, w: 800, col: it[3], ls: 3, a: clamp(p) });
        E.txt(c, it[2], -660, 20, { size: 27, w: 700, a: clamp(p) });
        c.restore();
      });
    },
  };
})();
