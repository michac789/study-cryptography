/* Lecture 24 video scenes (Inside the Quantum Threat: Qubits, Shor & Grover). Registered with LV.def(24); see tools/video/README.md.
   Each scene: draw(c, S, E). Every frame is a pure function of S.t. */
(function () {
  'use strict';
  const SC = window.LV.def(24);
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
    if (label != null && label !== '') E.txt(c, label, x + w / 2, y + h / 2 + 1, { size: o.size || 18, w: o.w || 600, mono: o.mono !== false, al: 'center', col: o.tc || C.ink, a });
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
  // a vertical bar from a baseline (h may be negative: drawn below the axis)
  function bar(c, x, base, w, h, col, a, glow) {
    if (a <= 0 || Math.abs(h) < 0.5) return;
    c.save();
    c.globalAlpha *= a;
    if (glow) { c.shadowColor = rgba(col, 0.8); c.shadowBlur = 20 * glow; }
    const y = h >= 0 ? base - h : base;
    E.rr(c, x, y, w, Math.abs(h), Math.min(8, Math.abs(h) / 2));
    const g = c.createLinearGradient(0, y, 0, y + Math.abs(h));
    g.addColorStop(0, rgba(col, 0.9)); g.addColorStop(1, rgba(col, 0.35));
    c.fillStyle = g; c.fill();
    c.restore();
  }
  // a 2x2 matrix with brackets, centred at (x, y)
  function mat(c, x, y, m, col, a, o = {}) {
    if (a <= 0) return;
    const cw = o.cw || 70, rh = o.rh || 52, size = o.size || 30;
    const w = cw * 2 + 30, h = rh * 2 + 20;
    c.save(); c.globalAlpha *= a; c.strokeStyle = rgba(col, 0.9); c.lineWidth = 3;
    c.beginPath();
    c.moveTo(x - w / 2 + 12, y - h / 2); c.lineTo(x - w / 2, y - h / 2); c.lineTo(x - w / 2, y + h / 2); c.lineTo(x - w / 2 + 12, y + h / 2);
    c.moveTo(x + w / 2 - 12, y - h / 2); c.lineTo(x + w / 2, y - h / 2); c.lineTo(x + w / 2, y + h / 2); c.lineTo(x + w / 2 - 12, y + h / 2);
    c.stroke(); c.restore();
    for (let r = 0; r < 2; r++) for (let k = 0; k < 2; k++)
      E.txt(c, m[r][k], x + (k - 0.5) * cw, y + (r - 0.5) * rh, { size, w: 700, mono: true, al: 'center', a, col: o.tc || C.ink });
  }
  // orbiting "qubits" (background texture)
  function qubits(c, t, o) {
    const n = o.n || 14, a0 = o.a == null ? 1 : o.a;
    for (let i = 0; i < n; i++) {
      const x = 120 + rnd(i, 11) * (E.W - 240);
      const y = 120 + rnd(i, 12) * (E.H - 240);
      const r = 26 + rnd(i, 13) * 40;
      const col = i % 3 === 0 ? C.cyan : i % 3 === 1 ? C.violet : C.gold;
      E.ring(c, x, y, r, col, 1.5, a0 * 0.22);
      const ang = t * (0.6 + rnd(i, 14)) + i;
      E.dot(c, x + Math.cos(ang) * r, y + Math.sin(ang) * r * 0.45, 4, col, a0 * 0.6, 10);
      E.dot(c, x - Math.cos(ang) * r, y - Math.sin(ang) * r * 0.45, 3, col, a0 * 0.35, 6);
    }
  }
  const FCOL = { 1: C.cyan, 7: C.violet, 4: C.gold, 13: C.pink };   // colours for the values of 7^x mod 15
  const F = (x) => [1, 7, 4, 13][x % 4];

  // ================================================================ TITLE
  SC.title = {
    noHeader: true,
    draw(c, S) {
      const t = S.t;
      qubits(c, t, { a: 0.9 * S.at(0, 1.5) });
      const pk = S.at(0.15, 0.8);
      E.txt(c, 'CRYPTOGRAPHY FOR PROGRAMMERS  ·  LECTURE 24  ·  DEEP DIVE', E.W / 2, 228 - (1 - pk) * 10, { size: 24, w: 700, al: 'center', col: C.cyan, ls: 6, a: pk });
      const lines = ['Inside the', 'Quantum Threat'];
      let k = 0;
      lines.forEach((title, li) => {
        const size = 100;
        const total = E.measure(c, title, size, 800);
        let x = E.W / 2 - total / 2;
        for (let i = 0; i < title.length; i++, k++) {
          const ch = title[i];
          const w = E.measure(c, ch, size, 800);
          const p = back(clamp((t - 0.3 - k * 0.025) / 0.6));
          const col = mixc(mixc(C.cyan, C.violet, clamp(k / 12)), C.pink, clamp((k - 12) / 12));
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
      g.addColorStop(0, rgba(C.cyan, 0)); g.addColorStop(0.5, rgba(C.violet, 0.9)); g.addColorStop(1, rgba(C.pink, 0));
      c.fillStyle = g; c.fillRect(E.W / 2 - 560 * ul, 538, 1120 * ul, 3);
      c.restore();
      const qs = [
        ['⚛️', 'qubits and gates', 'qubits', C.violet],
        ['🔁', 'Shor and Grover', 'two algorithms', C.orange],
        ['📏', 'how far away?', 'how far away', C.pink],
      ];
      qs.forEach((q, i) => {
        const p = back(clamp((t - S.w(0, q[2])) / 0.6));
        pop(c, 390 + i * 570, 730, p, (a) => {
          E.panel(c, -250, -80, 500, 160, { tint: q[3], glow: q[3], glowA: 0.6, a, r: 24 });
          E.emoji(c, q[0], 0, -28, 52, a);
          E.txt(c, q[1], 0, 42, { size: 26, w: 700, al: 'center', a });
        });
      });
    },
  };

  // ================================================================ MYTH: not every answer at once
  SC.myth = {
    head: "Not {every answer at once}",
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const pw = S.pw(0, 'wrong', 0.6);
      const dimL = 1 - 0.45 * S.p(1, 0.6);
      // left: the myth
      E.panel(c, 90, 220, 800, 640, { tint: C.red, a: a0 * dimL, r: 22 });
      E.txt(c, 'THE MYTH', 130, 262, { size: 19, w: 800, col: C.red, ls: 3, a: a0 * dimL });
      E.txt(c, '"it tries every answer at once"', 130, 305, { size: 24, w: 600, col: C.dim, a: a0 * dimL });
      E.node(c, 150, 500, 170, 90, 'quantum', { col: C.violet, a: a0 * dimL });
      for (let i = 0; i < 8; i++) {
        const y = 370 + i * 58;
        const p = S.pw(0, 'every answer', 0.8, i * 0.06);
        E.arrow(c, [[320, 545], [560, y]], p, { col: rgba(C.violet, 0.7), lw: 2, a: a0 * dimL, head: 9 });
        cell(c, 575, y - 22, 220, 44, 'answer ' + i, C.violet, p * a0 * dimL, { size: 18 });
      }
      E.cross(c, 490, 545, 260, C.red, pw, a0 * dimL);
      // right: interference
      const p1 = S.p(1, 0.6);
      E.panel(c, 1000, 220, 830, 640, { tint: S.col, glow: S.col, glowA: 0.3 * p1, a: p1, r: 22 });
      E.txt(c, 'WHAT REALLY HAPPENS', 1040, 262, { size: 19, w: 800, col: S.col, ls: 3, a: p1 });
      const pm = S.pw(1, 'one random outcome', 0.6, 0, back);
      E.chip(c, 1415, 320, 'measure: you get ONE outcome', { col: C.gold, size: 22, a: clamp(pm), s: 0.7 + 0.3 * pm });
      const pi = S.pw(1, 'cancel', 1.6, 0, ease.inOut);
      const base = 760;
      for (let i = 0; i < 8; i++) {
        const right = i === 5;
        const h = right ? lerp(90, 330, pi) : lerp(90, 18, pi);
        const col = right ? mixc(C.cyan, C.mint, pi) : mixc(C.cyan, C.red, pi * 0.6);
        bar(c, 1070 + i * 92, base, 64, h * p1, col, p1, right ? pi : 0);
        E.txt(c, String(i), 1102 + i * 92, base + 28, { size: 20, w: 700, mono: true, al: 'center', col: right ? C.mint : C.dim, a: p1 });
      }
      E.txt(c, 'wrong answers cancel', 1230, 820, { size: 22, w: 700, col: C.red, al: 'center', a: pi });
      E.txt(c, 'the right one grows', 1610, 820, { size: 22, w: 700, col: C.mint, al: 'center', a: S.pw(1, 'grow', 0.5) });
      E.chip(c, 1415, 395, 'interference', { col: S.col, size: 26, a: S.pw(1, 'interference', 0.5), glow: true });
    },
  };

  // ================================================================ QUBIT
  SC.qubit = {
    head: 'A qubit is {two amplitudes}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      E.panel(c, 90, 220, 820, 640, { tint: S.col, a: a0, r: 22 });
      E.txt(c, 'STATE', 130, 262, { size: 19, w: 800, col: S.col, ls: 3, a: a0 });
      E.rich(c, [['|ψ⟩ = ', C.ink, 700], ['α', C.cyan, 800], ['|0⟩ + ', C.ink, 700], ['β', C.pink, 800], ['|1⟩', C.ink, 700]], 500, 340, { size: 48, al: 'center', a: a0, mono: true });
      const pa = S.pw(0, 'amplitudes', 0.6);
      E.txt(c, 'α, β: complex numbers called amplitudes', 500, 420, { size: 22, w: 600, col: C.dim, al: 'center', a: pa });
      E.rich(c, [['example:  α = ', C.dim, 600], ['0.6', C.cyan, 800], ['    β = ', C.dim, 600], ['0.8i', C.pink, 800]], 500, 480, { size: 28, al: 'center', a: pa });
      const p1 = S.p(1, 0.6);
      E.rich(c, [['|α|² + |β|² = 1', S.col, 800]], 500, 590, { size: 40, al: 'center', a: p1 });
      const ps = S.pw(1, 'add up to one', 0.6);
      E.rich(c, [['0.36', C.cyan, 800], [' + ', C.ink, 600], ['0.64', C.pink, 800], [' = 1', C.ink, 700]], 500, 660, { size: 32, al: 'center', a: ps });
      E.txt(c, '|0.8i|² = 0.64: a phase changes nothing here', 500, 730, { size: 20, w: 600, col: C.dim, al: 'center', a: ps });
      // right: measurement probabilities
      const pr = S.p(1, 1.0, 0, ease.out);
      const pc = S.pw(2, 'collapses', 0.9, 0, ease.inOut);
      E.panel(c, 980, 220, 850, 640, { tint: C.gold, a: a0, r: 22 });
      E.txt(c, 'MEASURE', 1020, 262, { size: 19, w: 800, col: C.gold, ls: 3, a: a0 });
      const base = 760, H = 380;
      const h0 = lerp(0.36, 0, pc), h1 = lerp(0.64, 1, pc);
      bar(c, 1150, base, 170, H * h0 * pr, C.cyan, a0);
      bar(c, 1480, base, 170, H * h1 * pr, C.pink, a0, pc);
      E.txt(c, 'result 0', 1235, base + 30, { size: 22, w: 700, al: 'center', a: a0 });
      E.txt(c, 'result 1', 1565, base + 30, { size: 22, w: 700, al: 'center', a: a0 });
      if (pr > 0) {
        E.txt(c, (h0 * 100).toFixed(0) + '%', 1235, base - H * h0 * pr - 24, { size: 26, w: 800, mono: true, al: 'center', col: C.cyan, a: pr * (1 - pc) });
        E.txt(c, (h1 * 100).toFixed(0) + '%', 1565, base - H * h1 * pr - 24, { size: 26, w: 800, mono: true, al: 'center', col: C.pink, a: pr });
      }
      E.emoji(c, '🎲', 1405, 310, 44, S.p(1, 0.5) * (1 - pc));
      E.chip(c, 1405, 310, 'saw 1: the state is now |1⟩', { col: C.pink, size: 22, a: pc, glow: true, mono: true });
      void t;
    },
  };

  // ================================================================ GATES
  SC.gates = {
    head: 'Gates are {small matrices}',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      const cols = [C.cyan, S.col, C.mint];
      const titles = ['X: quantum NOT', 'H: Hadamard', 'H twice: interference'];
      for (let i = 0; i < 3; i++) {
        const p = i === 0 ? S.at(0, 0.6) : S.p(i, 0.6);
        const dim = k === i ? 1 : 0.55;
        const x = 90 + i * 590;
        E.panel(c, x, 225, 560, 635, { tint: cols[i], glow: k === i ? cols[i] : null, glowA: 0.3, a: p * dim, r: 22 });
        E.txt(c, titles[i], x + 280, 268, { size: 24, w: 800, col: cols[i], al: 'center', a: p * dim });
      }
      // X
      const ax = S.at(0, 0.6) * (k === 0 ? 1 : 0.55);
      mat(c, 375, 390, [['0', '1'], ['1', '0']], C.cyan, ax);
      const pxs = S.pw(0, 'X swaps', 0.9, 0, ease.inOut);
      E.txt(c, 'amplitudes (α, β)  →  (β, α)', 375, 505, { size: 22, w: 600, al: 'center', col: C.dim, a: ax });
      // two amplitude cells that swap places
      const ya = 590;
      cell(c, lerp(255, 405, pxs), ya, 90, 60, 'α', C.cyan, ax, { size: 28 });
      cell(c, lerp(405, 255, pxs), ya, 90, 60, 'β', C.pink, ax, { size: 28 });
      E.rich(c, [['X|0⟩ = |1⟩', C.ink, 700]], 375, 730, { size: 32, al: 'center', a: ax * clamp(pxs * 2 - 0.5), mono: true });
      // H
      const ah = S.p(1, 0.6) * (k === 1 ? 1 : 0.55);
      E.txt(c, '1/√2', 845, 390, { size: 28, w: 700, mono: true, al: 'center', a: ah });
      mat(c, 1000, 390, [['1', '1'], ['1', '−1']], S.col, ah);
      const pff = S.pw(1, 'fifty-fifty', 0.8, 0, ease.out);
      E.rich(c, [['H|0⟩ = (|0⟩+|1⟩)/√2', C.ink, 700]], 965, 505, { size: 24, al: 'center', a: ah, mono: true });
      bar(c, 860, 760, 90, 160 * pff, S.col, ah);
      bar(c, 1000, 760, 90, 160 * pff, S.col, ah);
      E.txt(c, '0', 905, 790, { size: 20, mono: true, al: 'center', col: C.dim, a: ah });
      E.txt(c, '1', 1045, 790, { size: 20, mono: true, al: 'center', col: C.dim, a: ah });
      E.txt(c, '50%', 905, 575, { size: 22, w: 800, mono: true, al: 'center', col: S.col, a: ah * pff });
      E.txt(c, '50%', 1045, 575, { size: 22, w: 800, mono: true, al: 'center', col: S.col, a: ah * pff });
      E.txt(c, 'a fair coin', 1140, 700, { size: 22, w: 600, col: C.dim, a: ah * pff });
      // H twice
      const a2 = S.p(2, 0.6);
      E.rich(c, [['H H|0⟩ = |0⟩', C.ink, 700]], 1555, 340, { size: 32, al: 'center', a: a2, mono: true });
      const pz = S.pw(2, 'again', 0.6);
      E.txt(c, 'paths into each output:', 1320, 420, { size: 21, w: 600, col: C.dim, a: pz });
      E.rich(c, [['to |0⟩:  ', C.ink, 600], ['+½ + ½', C.mint, 800], [' = 1', C.ink, 800]], 1320, 490, { size: 26, a: pz, mono: true });
      const pcan = S.pw(2, 'cancel', 0.6);
      E.rich(c, [['to |1⟩:  ', C.ink, 600], ['+½ − ½', C.red, 800], [' = 0', C.ink, 800]], 1320, 560, { size: 26, a: S.pw(2, 'opposite signs', 0.6), mono: true });
      c.save(); c.globalAlpha *= a2 * pcan; c.strokeStyle = C.red; c.lineWidth = 3;
      c.beginPath(); c.moveTo(1460, 560); c.lineTo(1460 + 110 * pcan, 560); c.stroke(); c.restore();
      bar(c, 1430, 790, 90, 160 * pz, C.mint, a2, pz);
      bar(c, 1570, 790, 90, 6, C.red, a2 * pz);
      E.txt(c, '0: 100%', 1475, 615, { size: 20, w: 800, mono: true, al: 'center', col: C.mint, a: a2 * pz });
      E.txt(c, '1: 0%', 1615, 770, { size: 20, w: 800, mono: true, al: 'center', col: C.red, a: a2 * pz });
      E.chip(c, 1650, 690, 'interference', { col: C.mint, size: 22, a: S.pw(2, 'interference', 0.5), glow: true });
      void t;
    },
  };

  // ================================================================ BELL
  SC.bell = {
    head: 'Two qubits can be {entangled}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      E.panel(c, 90, 220, 1090, 640, { tint: S.col, a: a0, r: 22 });
      const labels = ['|00⟩', '|01⟩', '|10⟩', '|11⟩'];
      labels.forEach((l, i) => E.txt(c, l, 395 + i * 190, 262, { size: 24, w: 700, mono: true, al: 'center', col: C.dim, a: a0 * S.pw(0, 'four amplitudes', 0.5, i * 0.12) }));
      E.txt(c, 'first qubit, then second', 395 + 1.5 * 190, 296, { size: 17, w: 600, al: 'center', col: C.faint, a: a0 });
      const rows = [
        ['start', ['1', '0', '0', '0'], a0],
        ['after H on first', ['.71', '0', '.71', '0'], S.pw(1, 'Apply H', 0.6)],
        ['after CNOT', ['.71', '0', '0', '.71'], S.pw(1, 'flips the second', 0.6)],
      ];
      rows.forEach((r, ri) => {
        const y = 340 + ri * 140;
        const hot = ri === 2;
        E.txt(c, r[0], 130, y + 40, { size: 21, w: 700, col: hot ? S.col : C.ink, a: r[2] });
        r[1].forEach((v, i) => {
          const on = v !== '0';
          cell(c, 325 + i * 190, y, 140, 80, v, on ? (hot ? C.mint : S.col) : C.faint, r[2], { size: 28, fillA: on ? 0.3 : 0.06, glow: on && hot ? 1 : 0, tc: on ? C.ink : C.dim });
        });
      });
      // the CNOT move: amplitude travels from |10> to |11>
      const pmv = S.pw(1, 'flips the second', 0.9, 0, ease.inOut);
      if (pmv > 0 && pmv < 1) {
        const [x, y] = E.pointAt([[775, 480], [870, 545], [965, 610]], pmv);
        E.dot(c, x, y, 9, C.mint, 1, 18);
      }
      const pb = S.pw(2, 'Bell pair', 0.6);
      E.rich(c, [['Bell pair:  ', C.mint, 800], ['(|00⟩ + |11⟩) / √2', C.ink, 700]], 635, 800, { size: 30, al: 'center', a: pb, mono: true });
      // right top: 2^n
      E.panel(c, 1230, 220, 600, 330, { tint: C.cyan, a: a0, r: 22 });
      E.txt(c, 'n QUBITS = 2ⁿ AMPLITUDES', 1270, 262, { size: 19, w: 800, col: C.cyan, ls: 2, a: a0 });
      const tb = [['1', '2'], ['2', '4'], ['10', '1,024'], ['50', '≈ 10¹⁵']];
      tb.forEach((r, i) => {
        const p = S.pw(0, 'two to the n', 0.5, i * 0.25);
        E.txt(c, r[0] + ' qubit' + (r[0] === '1' ? '' : 's'), 1290, 320 + i * 56, { size: 24, w: 700, a: p });
        E.txt(c, r[1], 1790, 320 + i * 56, { size: 26, w: 800, mono: true, al: 'right', col: C.cyan, a: p });
      });
      // right bottom: measuring one tells you the other
      const pm = S.pw(2, 'you know the other', 0.6);
      E.panel(c, 1230, 580, 600, 280, { tint: C.mint, glow: C.mint, glowA: 0.3 * pm, a: pm, r: 22 });
      E.txt(c, 'MEASURE THE FIRST', 1270, 622, { size: 19, w: 800, col: C.mint, ls: 3, a: pm });
      const flip = Math.floor((t - S.b(2)) / 1.2) % 2 === 0;
      E.rich(c, [['first = 0  →  ', C.ink, 700], ['second = 0', C.mint, 800]], 1530, 690, { size: 26, al: 'center', a: pm * (flip ? 1 : 0.35) });
      E.rich(c, [['first = 1  →  ', C.ink, 700], ['second = 1', C.mint, 800]], 1530, 745, { size: 26, al: 'center', a: pm * (flip ? 0.35 : 1) });
      E.chip(c, 1530, 815, 'entanglement', { col: C.mint, size: 22, a: S.pw(2, 'entanglement', 0.5), glow: true });
    },
  };

  // ================================================================ SIMCODE
  const SIM = [
    'double[] re = new double[1 << n];     // 2^n amplitudes',
    'double[] im = new double[1 << n];',
    're[0] = 1;                            // start in |00..0>',
    '',
    'void h(int q) {                       // Hadamard on qubit q',
    '    double s = 1 / Math.sqrt(2);',
    '    for (int i = 0; i < re.length; i++) if ((i >> q & 1) == 0) {',
    '        int j = i | 1 << q;           // partner: bit q set',
    '        double ar = re[i], ai = im[i], br = re[j], bi = im[j];',
    '        re[i] = s * (ar + br); im[i] = s * (ai + bi);',
    '        re[j] = s * (ar - br); im[j] = s * (ai - bi);',
    '    }',
    '}',
    'double prob(int i) { return re[i] * re[i] + im[i] * im[i]; }',
  ];
  SC.simcode = {
    head: 'A state-vector simulator in {plain Java}',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      const a0 = S.at(0, 0.6);
      const hl = {};
      const ranges = [[0, 2], [9, 13], [0, 1]];
      for (let i = ranges[k][0]; i <= ranges[k][1]; i++) if (SIM[i]) hl[i] = S.col;
      const reveal = typed(S, SIM, [3, 14, 14], t, 2.2);
      E.codeCard(c, SIM, 90, 212, 1210, { size: 21, lh: 1.5, title: 'Qubits.java', hl, hlW: 1170, col: S.col, glow: true, a: a0, reveal });
      const RX = 1575;
      const notes = [
        [0, 'two double arrays', 'double[] re, im', 'real and imaginary parts', C.cyan, 300],
        [1, 'sum and difference', '(a + b)/√2, (a − b)/√2', 'H on each pair of amplitudes', S.col, 480],
        [1, 'squared sizes', 'P(i) = re² + im²', 'probability of outcome i', C.gold, 660],
      ];
      notes.forEach((n) => {
        const p = S.pw(n[0], n[1], 0.5, 0, back);
        pop(c, RX, n[5], p, (a) => {
          E.panel(c, -245, -70, 490, 140, { tint: n[4], a: a * (k === 2 ? 0.5 : 1), r: 18 });
          E.txt(c, n[2], 0, -18, { size: 25, w: 800, mono: true, al: 'center', col: n[4], a });
          E.txt(c, n[3], 0, 26, { size: 20, w: 600, al: 'center', col: C.dim, a });
        });
      });
      const pf = S.pw(2, 'fifty qubits', 0.6, 0, back);
      pop(c, RX, 820, pf, (a) => {
        E.panel(c, -245, -62, 490, 124, { tint: C.red, glow: C.red, glowA: 0.5, a, r: 18 });
        E.txt(c, '50 qubits: 2⁵⁰ × 16 bytes', 0, -18, { size: 24, w: 800, al: 'center', a });
        E.txt(c, '≈ 18 petabytes of RAM', 0, 22, { size: 24, w: 800, al: 'center', col: C.red, a });
      });
    },
  };

  // ================================================================ REDUCE: factoring -> period finding
  SC.reduce = {
    head: 'Factoring becomes {period finding}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const chain = [
        ['factor N', C.ink, 0],
        ['find the period r of aˣ mod N', S.col, 0.35],
        ['gcd gives p and q', C.mint, 0.7],
      ];
      const xs = [300, 870, 1520];
      chain.forEach((ch, i) => {
        const p = S.pw(0, 'period', 0.5, ch[2], back);
        E.chip(c, xs[i], 290, ch[0], { col: ch[1] === C.ink ? C.cyan : ch[1], size: 28, a: clamp(p) * a0, s: 0.7 + 0.3 * p, glow: i === 1 });
        if (i < 2) E.arrow(c, [[xs[i] + (i === 0 ? 110 : 250), 290], [xs[i + 1] - (i === 0 ? 255 : 165), 290]], S.pw(0, 'period', 0.5, ch[2] + 0.2), { col: C.dim, lw: 3 });
      });
      // the strip of 7^x mod 15
      const p1 = S.p(1, 0.5);
      E.panel(c, 90, 380, 1740, 300, { tint: S.col, a: p1, r: 22 });
      E.txt(c, 'N = 15,  a = 7', 130, 420, { size: 24, w: 800, col: S.col, a: p1 });
      E.txt(c, 'x', 140, 490, { size: 22, w: 700, mono: true, col: C.dim, a: p1 });
      E.txt(c, '7ˣ mod 15', 140, 570, { size: 20, w: 700, mono: true, col: C.dim, a: p1 });
      const t0 = S.w(1, 'one, seven', 0), t1 = S.e(1) - 0.3;
      for (let x = 0; x < 12; x++) {
        const p = clamp((t - lerp(t0, t1, x / 12)) / 0.4);
        const cx = 330 + x * 122;
        E.txt(c, String(x), cx + 50, 490, { size: 22, w: 700, mono: true, al: 'center', col: C.dim, a: p1 * p });
        cell(c, cx, 535, 100, 70, String(F(x)), FCOL[F(x)], p1 * p, { size: 30, fillA: 0.28, glow: x % 4 === 0 ? 0.6 * S.p(2, 0.5) : 0 });
      }
      const pr = S.pw(1, 'repeats', 0.6);
      for (let g = 0; g < 3; g++) {
        const x0 = 330 + g * 4 * 122, x1 = x0 + 4 * 122 - 22;
        E.arrow(c, [[x0, 640], [x0, 655], [x1, 655], [x1, 640]], pr, { col: rgba(C.gold, 0.8), lw: 2.5, head: 0 });
      }
      const pp = S.pw(2, 'period r is four', 0.6, 0, back);
      E.chip(c, 620, 770, 'period r = 4:  7⁴ = 2401 = 1 mod 15', { col: C.gold, size: 28, a: clamp(pp), s: 0.7 + 0.3 * pp, glow: true });
      const pc = S.pw(2, 'Classically', 0.6);
      E.panel(c, 1200, 715, 630, 115, { tint: C.red, a: pc, r: 18 });
      E.txt(c, 'classically, for a 2048-bit N:', 1515, 750, { size: 21, w: 600, al: 'center', col: C.dim, a: pc });
      E.txt(c, 'finding r is as hard as factoring', 1515, 792, { size: 24, w: 800, al: 'center', col: C.red, a: pc });
    },
  };

  // ================================================================ QFT
  SC.qft = {
    head: 'The {quantum Fourier transform} reveals r',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      const a0 = S.at(0, 0.6);
      E.panel(c, 90, 220, 1100, 640, { tint: S.col, a: a0, r: 22 });
      const pq = S.pw(1, 'quantum Fourier transform', 1.6, 0, ease.inOut);
      E.txt(c, pq < 0.5 ? 'BEFORE: x = 0 … 15, equal probability' : 'AFTER THE QFT: probability of each y', 130, 262, { size: 19, w: 800, col: S.col, ls: 2, a: a0 });
      const base = 740, H = 1600;
      for (let x = 0; x < 16; x++) {
        const pin = S.pw(0, 'superposition', 0.5, x * 0.04);
        const out = x % 4 === 0 ? 0.25 : 0;
        const pr = lerp(1 / 16, out, pq);
        const col = pq < 0.5 ? FCOL[F(x)] : (x % 4 === 0 ? C.gold : C.faint);
        const wob = pq > 0 && pq < 1 ? 1 + 0.15 * Math.sin(t * 9 + x) : 1;
        bar(c, 140 + x * 64, base, 46, H * pr * pin * wob, col, a0, x % 4 === 0 ? pq : 0);
        E.txt(c, String(x), 163 + x * 64, base + 26, { size: 18, w: 700, mono: true, al: 'center', col: x % 4 === 0 && pq > 0.5 ? C.gold : C.dim, a: a0 * pin });
        if (x % 4 === 0) E.txt(c, '25%', 163 + x * 64, base - 400 - 26, { size: 20, w: 800, mono: true, al: 'center', col: C.gold, a: clamp(pq * 2 - 1) });
      }
      const pal = S.pw(0, 'alongside', 0.6);
      E.txt(c, 'colour = value of 7ˣ mod 15', 640, 815, { size: 20, w: 600, al: 'center', col: C.dim, a: pal * (1 - pq) });
      E.txt(c, 'only multiples of 16 / r = 4 survive', 640, 815, { size: 22, w: 700, al: 'center', col: C.gold, a: S.pw(1, 'survive', 0.6) });
      // right: legend (beats 0-1), then outcomes (beat 2)
      const pL = pal * (k < 2 ? 1 : 1 - S.p(2, 0.4));
      E.panel(c, 1240, 220, 590, 640, { tint: C.violet, a: a0, r: 22 });
      E.txt(c, k < 2 ? 'THE RHYTHM IN x' : 'READ OFF r FROM y', 1280, 262, { size: 19, w: 800, col: k < 2 ? C.violet : C.gold, ls: 3, a: a0 });
      [[1, '0, 4, 8, 12'], [7, '1, 5, 9, 13'], [4, '2, 6, 10, 14'], [13, '3, 7, 11, 15']].forEach((r, i) => {
        cell(c, 1290, 320 + i * 100, 80, 60, String(r[0]), FCOL[r[0]], pL, { size: 26, fillA: 0.3 });
        E.txt(c, 'at x = ' + r[1], 1395, 350 + i * 100, { size: 24, w: 600, mono: true, a: pL });
      });
      E.txt(c, 'every 4 steps: period 4', 1535, 760, { size: 22, w: 700, al: 'center', col: C.violet, a: pL });
      const rows = [
        ['y = 0', 'no information: retry', C.red],
        ['y = 4', '16 / gcd(4, 16) = 4', C.mint],
        ['y = 8', '16 / gcd(8, 16) = 2: 7² ≠ 1, retry', C.red],
        ['y = 12', '16 / gcd(12, 16) = 4', C.mint],
      ];
      rows.forEach((r, i) => {
        const p = S.pw(2, 'zero, four, eight or twelve', 0.5, 0.3 + i * 0.5) * S.p(2, 0.4);
        E.txt(c, r[0], 1280, 340 + i * 105, { size: 26, w: 800, mono: true, col: C.gold, a: p });
        E.txt(c, r[1], 1280, 378 + i * 105, { size: 20, w: 600, mono: true, col: r[2], a: p });
      });
      const pr4 = S.pw(2, 'r equals four', 0.5, 0, back);
      E.chip(c, 1535, 800, 'r = 4', { col: C.mint, size: 30, a: clamp(pr4), s: 0.7 + 0.3 * pr4, glow: true });
    },
  };

  // ================================================================ GCD
  const GCDCODE = [
    'static BigInteger[] factor(BigInteger n, BigInteger a, int r) {',
    '    if (r % 2 != 0) return null;              // odd r: pick another a',
    '    BigInteger half = a.modPow(BigInteger.valueOf(r / 2), n);',
    '    if (half.equals(n.subtract(BigInteger.ONE))) return null; // -1',
    '    BigInteger p = half.subtract(BigInteger.ONE).gcd(n);',
    '    BigInteger q = half.add(BigInteger.ONE).gcd(n);',
    '    return new BigInteger[] { p, q };',
    '}',
    '// factor(15, 7, 4)  ->  [3, 5]',
  ];
  SC.gcd = {
    head: 'The classical step: {gcd} gives p and q',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      const a0 = S.at(0, 0.6);
      E.panel(c, 90, 220, 690, 640, { tint: C.mint, a: a0, r: 22 });
      E.txt(c, 'N = 15, a = 7, r = 4', 130, 265, { size: 22, w: 800, col: C.mint, ls: 1, a: a0 });
      const steps = [
        [0, 'seven squared', [['7^(r/2) = 7² = 49', C.ink, 700]]],
        [0, "that's four", [['49 mod 15 = ', C.ink, 700], ['4', C.gold, 800]]],
        [1, 'three and fifteen', [['gcd(4 − 1, 15) = ', C.ink, 700], ['3', C.mint, 800]]],
        [1, 'five and fifteen', [['gcd(4 + 1, 15) = ', C.ink, 700], ['5', C.mint, 800]]],
        [1, 'three times five', [['15 = 3 × 5', C.mint, 800]]],
      ];
      steps.forEach((s, i) => {
        const p = S.pw(s[0], s[1], 0.5);
        E.rich(c, s[2], 140, 345 + i * 92, { size: i === 4 ? 40 : 32, a: p * (k === 2 ? 0.55 : 1) });
      });
      const pr = S.pw(2, 'If r is odd', 0.6);
      E.txt(c, 'retry with another a if r is odd', 140, 790, { size: 21, w: 700, col: C.red, a: pr });
      E.txt(c, 'or a^(r/2) = −1 mod N  (e.g. a = 14)', 140, 825, { size: 21, w: 700, col: C.red, a: pr });
      const hl = {};
      if (k === 0) hl[2] = S.col;
      if (k === 1) { hl[4] = C.mint; hl[5] = C.mint; }
      if (k === 2) { hl[1] = C.red; hl[3] = C.red; }
      const reveal = typed(S, GCDCODE, [3, 9, 9], t, 2.2);
      E.codeCard(c, GCDCODE, 830, 230, 1000, { size: 20, lh: 1.55, title: 'ShorClassical.java', hl, hlW: 960, col: S.col, glow: true, a: a0, reveal });
      const pj = S.pw(2, 'In Java', 0.5, 0, back);
      E.chip(c, 1330, 760, 'BigInteger: modPow + gcd, nothing quantum', { col: S.col, size: 22, a: clamp(pj), s: 0.7 + 0.3 * pj });
    },
  };

  // ================================================================ GROVER
  // amplitudes for N = 8, target 5: init, oracle 1, diffusion 1, oracle 2, diffusion 2
  const GK = (() => {
    const N = 8, out = [];
    let a = new Array(N).fill(1 / Math.sqrt(N));
    out.push(a.slice());
    for (let r = 0; r < 2; r++) {
      a[5] = -a[5]; out.push(a.slice());
      const m = a.reduce((s, v) => s + v, 0) / N;
      a = a.map((v) => 2 * m - v); out.push(a.slice());
    }
    return out;
  })();
  SC.grover = {
    head: 'Grover {amplifies} the right answer',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const marks = [S.w(1, 'flips the sign'), S.w(1, 'reflects every amplitude'), S.b(2) + 1.2, S.b(2) + 2.6];
      let stage = 0, f = 0;
      for (let i = 0; i < 4; i++) if (t >= marks[i]) { stage = i; f = clamp((t - marks[i]) / 0.9); }
      if (t < marks[0]) { stage = -1; }
      const amps = stage < 0 ? GK[0] : GK[stage].map((v, i) => lerp(v, GK[stage + 1][i], ease.inOut(f)));
      E.panel(c, 90, 220, 1150, 640, { tint: S.col, a: a0, r: 22 });
      E.txt(c, 'AMPLITUDES, N = 8, ANSWER = 5', 130, 262, { size: 19, w: 800, col: S.col, ls: 2, a: a0 });
      const axis = 610, sc = 300;
      c.save(); c.globalAlpha *= a0; c.strokeStyle = rgba(C.dim, 0.6); c.lineWidth = 2;
      c.beginPath(); c.moveTo(140, axis); c.lineTo(1190, axis); c.stroke(); c.restore();
      for (let i = 0; i < 8; i++) {
        const v = amps[i];
        const col = i === 5 ? (v < 0 ? C.red : C.mint) : C.cyan;
        bar(c, 180 + i * 125, axis, 80, v * sc * S.at(0.2, 0.8, ease.out), col, a0, i === 5 ? 0.6 : 0);
        E.txt(c, String(i), 220 + i * 125, 840, { size: 20, w: 700, mono: true, al: 'center', col: i === 5 ? C.mint : C.dim, a: a0 });
      }
      // the mean line during a reflection
      const inRefl = (stage === 1 || stage === 3) && t < marks[stage] + 1.4;
      const src = stage >= 0 ? GK[stage] : GK[0];
      const mean = src.reduce((s, v) => s + v, 0) / 8;
      const pm = inRefl ? 1 - clamp((t - marks[stage] - 0.9) / 0.5) : 0;
      if (pm > 0) {
        c.save(); c.globalAlpha *= pm; c.strokeStyle = C.gold; c.lineWidth = 2.5; c.setLineDash([12, 8]);
        c.beginPath(); c.moveTo(150, axis - mean * sc); c.lineTo(1180, axis - mean * sc); c.stroke(); c.restore();
        E.txt(c, 'mean', 1180, axis - mean * sc - 18, { size: 18, w: 700, al: 'right', col: C.gold, a: pm });
      }
      // right: the loop and P(target)
      E.panel(c, 1290, 220, 540, 640, { tint: C.mint, a: a0, r: 22 });
      E.txt(c, 'ONE ROUND', 1330, 262, { size: 19, w: 800, col: C.mint, ls: 3, a: a0 });
      E.rich(c, [['1. oracle: ', C.red, 800], ['flip the sign', C.ink, 600]], 1330, 320, { size: 24, a: S.pw(1, 'flips the sign', 0.5) });
      E.rich(c, [['2. diffusion: ', C.gold, 800], ['reflect about the mean', C.ink, 600]], 1330, 370, { size: 23, a: S.pw(1, 'reflects every amplitude', 0.5) });
      const rounds = stage < 1 ? 0 : stage < 3 ? 1 : 2;
      const pv = amps[5] * amps[5];
      const pR = S.p(0, 0.6);
      E.txt(c, 'round ' + rounds + ' of 2', 1560, 490, { size: 26, w: 800, mono: true, al: 'center', a: pR });
      E.txt(c, 'P(measure 5)', 1560, 560, { size: 22, w: 600, al: 'center', col: C.dim, a: pR });
      E.txt(c, (pv * 100).toFixed(1) + '%', 1560, 625, { size: 56, w: 800, mono: true, al: 'center', col: C.mint, a: pR, glow: 18 });
      const pf = S.pw(2, 'pi over four', 0.6, 0, back);
      E.chip(c, 1560, 730, 'about (π/4)·√N rounds', { col: S.col, size: 26, a: clamp(pf), s: 0.7 + 0.3 * pf, glow: true });
      E.txt(c, 'N = 8:  (π/4)·√8 ≈ 2.2  →  2 rounds', 1560, 800, { size: 20, w: 600, mono: true, al: 'center', col: C.dim, a: pf });
    },
  };

  // ================================================================ HALVES
  SC.halves = {
    head: 'Why Grover only {halves} key bits',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const dim = 1 - 0.35 * S.p(1, 0.6);
      E.panel(c, 90, 220, 820, 640, { tint: S.col, a: a0 * dim, r: 22 });
      E.rich(c, [['N = 2ⁿ keys   →   √N = ', C.ink, 700], ['2^(n/2)', S.col, 800], [' rounds', C.ink, 700]], 500, 290, { size: 30, al: 'center', a: a0 * dim * S.pw(0, 'two to the n over two', 0.6) });
      const rows = [
        ['AES-128', '2¹²⁸', '≈ 2⁶⁴', 'weakened', C.red],
        ['AES-256', '2²⁵⁶', '≈ 2¹²⁸', 'fine', C.mint],
      ];
      E.txt(c, 'keys', 440, 380, { size: 19, w: 700, col: C.dim, al: 'center', a: a0 * dim });
      E.txt(c, 'Grover rounds', 640, 380, { size: 19, w: 700, col: C.dim, al: 'center', a: a0 * dim });
      rows.forEach((r, i) => {
        const p = S.pw(0, 'sixty-four bits', 0.5, i * 0.4);
        const y = 450 + i * 120;
        cell(c, 130, y - 40, 740, 80, '', r[4], p * dim, { fillA: 0.12 });
        E.txt(c, r[0], 160, y, { size: 28, w: 800, mono: true, a: p * dim });
        E.txt(c, r[1], 440, y, { size: 28, w: 700, mono: true, al: 'center', col: C.dim, a: p * dim });
        E.txt(c, r[2], 640, y, { size: 30, w: 800, mono: true, al: 'center', col: r[4], a: p * dim });
        E.txt(c, r[3], 845, y, { size: 24, w: 800, al: 'right', col: r[4], a: p * dim });
      });
      E.txt(c, 'the fix: double the key length', 500, 760, { size: 24, w: 700, al: 'center', col: S.col, a: S.pw(0, 'sixty-four bits', 0.6, 0.8) * dim });
      // right: sequential rounds
      const p1 = S.p(1, 0.6);
      E.panel(c, 960, 220, 870, 640, { tint: C.pink, glow: C.pink, glowA: 0.3 * p1, a: p1, r: 22 });
      E.txt(c, 'ROUNDS RUN ONE AFTER ANOTHER', 1000, 262, { size: 19, w: 800, col: C.pink, ls: 2, a: p1 });
      const n = 14;
      const run = ((t - S.b(1)) % 3) / 3;
      for (let i = 0; i < n; i++) {
        const x = 1020 + i * 55;
        const on = i / n < run;
        E.dot(c, x, 340, 12, on ? C.pink : C.faint, p1, on ? 10 : 0);
        if (i < n - 1) E.arrow(c, [[x + 14, 340], [x + 41, 340]], 1, { col: rgba(C.dim, 0.5), lw: 2, head: 6, a: p1 });
      }
      E.txt(c, 'each round needs the previous one', 1395, 395, { size: 21, w: 600, al: 'center', col: C.dim, a: p1 });
      const pm = S.pw(1, 'many machines', 0.6);
      E.rich(c, [['k machines:  ', C.ink, 700], ['only √k faster', C.pink, 800]], 1395, 480, { size: 30, al: 'center', a: pm });
      E.txt(c, '1,000,000 machines  →  only 1,000× faster', 1395, 540, { size: 22, w: 600, mono: true, al: 'center', col: C.dim, a: pm });
      const pfn = S.pw(1, 'stays fine', 0.6, 0, back);
      pop(c, 1395, 700, pfn, (a) => {
        E.panel(c, -360, -95, 720, 190, { tint: C.mint, glow: C.mint, glowA: 0.6, a, r: 20 });
        E.txt(c, 'AES-256: about 2¹²⁸ rounds', 0, -30, { size: 30, w: 800, al: 'center', a });
        E.txt(c, 'still far out of reach: fine', 0, 28, { size: 24, w: 700, al: 'center', col: C.mint, a });
      });
    },
  };

  // ================================================================ LOGICAL
  SC.logical = {
    head: 'Many noisy qubits make {one logical qubit}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const pg = S.pw(1, 'Error correction', 1.0, 0, ease.inOut);
      E.panel(c, 90, 220, 900, 640, { tint: C.red, a: a0, r: 22 });
      E.txt(c, 'PHYSICAL QUBITS: NOISY', 130, 262, { size: 19, w: 800, col: C.red, ls: 3, a: a0 });
      for (let r = 0; r < 9; r++) for (let q = 0; q < 13; q++) {
        const i = r * 13 + q;
        const x = 170 + q * 62, y = 330 + r * 58;
        const inBlock = r >= 2 && r < 7 && q >= 4 && q < 9;
        const ph = (t * (0.7 + rnd(i, 3)) + rnd(i, 4) * 10) % 4;
        const err = ph < 0.25 && S.t > S.w(0, 'small chance of error');
        const col = err ? C.red : (inBlock ? mixc(C.cyan, C.mint, pg) : C.cyan);
        E.dot(c, x, y, 9, col, a0 * (inBlock ? 1 : 1 - 0.5 * pg), err ? 16 : 4);
      }
      if (pg > 0) {
        c.save(); c.globalAlpha *= pg; c.strokeStyle = C.mint; c.lineWidth = 3; c.setLineDash([10, 6]);
        E.rr(c, 170 + 4 * 62 - 30, 330 + 2 * 58 - 30, 5 * 62, 5 * 58, 14); c.stroke(); c.restore();
      }
      E.txt(c, 'red flash = an error', 540, 835, { size: 20, w: 600, al: 'center', col: C.red, a: S.pw(0, 'small chance of error', 0.6) });
      // right: the logical qubit
      const pl = S.pw(1, 'one reliable logical qubit', 0.6, 0, back);
      E.arrow(c, [[790, 520], [1150, 470]], pg, { col: C.mint, lw: 3, a: a0 });
      pop(c, 1370, 450, pl, (a) => {
        E.panel(c, -200, -150, 400, 300, { tint: C.mint, glow: C.mint, glowA: 0.6, a, r: 24 });
        E.ring(c, 0, -30, 55, C.mint, 4, a);
        E.dot(c, Math.cos(t * 2) * 55, -30 + Math.sin(t * 2) * 20, 8, C.mint, a, 14);
        E.txt(c, '1 logical qubit', 0, 70, { size: 26, w: 800, al: 'center', a });
        E.txt(c, 'hundreds or more physical', 0, 110, { size: 20, w: 600, al: 'center', col: C.dim, a: a * S.pw(1, 'hundreds or more', 0.5) });
      });
      const p2 = S.pw(2, 'thousand or more logical', 0.6, 0, back);
      pop(c, 1440, 760, p2, (a) => {
        E.panel(c, -380, -90, 760, 180, { tint: S.col, glow: S.col, glowA: 0.5, a, r: 20 });
        E.txt(c, 'SHOR ON RSA-2048 NEEDS', 0, -46, { size: 19, w: 800, al: 'center', col: S.col, ls: 3, a });
        E.txt(c, '~1,000+ logical qubits', 0, 0, { size: 30, w: 800, al: 'center', a });
        E.txt(c, 'and billions of gate operations', 0, 44, { size: 22, w: 600, al: 'center', col: C.dim, a: a * S.pw(2, 'billions', 0.5) });
      });
    },
  };

  // ================================================================ ESTIMATES
  SC.estimates = {
    head: 'Published estimates for {RSA-2048}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      E.panel(c, 90, 220, 1740, 520, { tint: S.col, a: a0, r: 22 });
      E.txt(c, 'NOISY PHYSICAL QUBITS (LOG SCALE)', 130, 262, { size: 19, w: 800, col: S.col, ls: 3, a: a0 });
      const X0 = 560, X1 = 1560, L0 = 2, L1 = 8;
      const xl = (l) => X0 + (l - L0) / (L1 - L0) * (X1 - X0);
      for (let l = L0; l <= L1; l++) {
        const x = xl(l);
        c.save(); c.globalAlpha *= a0 * 0.35; c.strokeStyle = C.dim; c.lineWidth = 1; c.setLineDash([4, 8]);
        c.beginPath(); c.moveTo(x, 300); c.lineTo(x, 650); c.stroke(); c.restore();
        E.txt(c, '10' + '⁰¹²³⁴⁵⁶⁷⁸'[l], x, 690, { size: 22, w: 700, mono: true, al: 'center', col: C.dim, a: a0 });
      }
      const rows = [
        ['Gidney & Ekerå, 2019', '≈ 20 million, ≈ 8 hours', Math.log10(2e7), S.pw(0, 'twenty million', 1.2, 0, ease.out), C.orange, S.pw(0, 'eight hours', 0.5)],
        ['Gidney, 2025', '< 1 million, < a week', 6, S.pw(1, 'under a million', 1.2, 0, ease.out), C.gold, S.pw(1, 'under a week', 0.5)],
        ["today's machines", 'far smaller, and noisier', 3.1, S.pw(2, 'far smaller', 1.0, 0, ease.out), C.cyan, S.pw(2, 'far smaller', 0.5)],
      ];
      rows.forEach((r, i) => {
        const y = 350 + i * 110;
        const pa = clamp(r[3] * 3);
        E.txt(c, r[0], 130, y, { size: 26, w: 800, col: r[4], a: pa });
        const w = (xl(r[2]) - X0) * r[3];
        cell(c, X0, y - 30, Math.max(1, w), 60, '', r[4], pa, { fillA: 0.45, r: 12, glow: 0.6 });
        E.txt(c, r[1], X0 + w + 18, y, { size: 24, w: 700, col: C.ink, a: r[5] });
      });
      E.txt(c, 'approximate published estimates; the logical-qubit design and error rates assumed matter', 960, 712, { size: 17, w: 600, al: 'center', col: C.faint, a: a0 });
      const pc = S.pw(2, 'closing from both sides', 0.8, 0, ease.inOut);
      E.arrow(c, [[xl(3.2), 790], [xl(4.3), 790]], pc, { col: C.cyan, lw: 4, a: pc });
      E.arrow(c, [[xl(6), 790], [xl(4.9), 790]], pc, { col: C.gold, lw: 4, a: pc });
      E.txt(c, 'machines grow', xl(3.2), 840, { size: 22, w: 700, col: C.cyan, a: pc });
      E.txt(c, 'estimates fall', xl(6), 840, { size: 22, w: 700, al: 'right', col: C.gold, a: pc });
      const pn = S.pw(2, 'migration starts now', 0.6, 0, back);
      E.chip(c, 330, 815, 'so migration starts now', { col: S.col, size: 26, a: clamp(pn), s: 0.7 + 0.3 * pn, glow: true });
    },
  };

  // ================================================================ MEET
  SC.meet = {
    head: "Where you'll {meet it}",
    draw(c, S) {
      const a0 = S.at(0, 0.6);
      const k = cur(S, 2);
      const cards = [
        [0, 'headlines', '📰', 'Reading "quantum breaks RSA" headlines', [
          ['logical qubits', 'physical or logical qubits?'],
          ['error rates', 'what error rates?'],
          ['actually factored', 'what was factored? (15 and 21 are toys)'],
        ], C.cyan],
        [1, 'migration timeline', '🗓️', 'Planning a migration timeline', [
          ['stay secret', 'how long must the data stay secret?'],
          ['stay secret', '+ how long will migrating take?'],
          ['estimates', 'vs. estimates that keep falling'],
        ], C.pink],
      ];
      cards.forEach((cd, i) => {
        const p = i === 0 ? S.pw(0, cd[1], 0.6, 0, back) : S.pw(1, cd[1], 0.6, 0, back);
        const dim = k === i ? 1 : 0.55;
        pop(c, 520 + i * 880, 540, p, (a) => {
          E.panel(c, -400, -310, 800, 620, { tint: cd[5], glow: k === i ? cd[5] : null, glowA: 0.4, a: a * dim, r: 24 });
          E.emoji(c, cd[2], 0, -230, 64, a * dim);
          E.txt(c, cd[3], 0, -150, { size: 26, w: 800, al: 'center', col: cd[5], a: a * dim });
          cd[4].forEach((b, j) => {
            const pb = S.pw(cd[0], b[0], 0.5, j * 0.2);
            E.check(c, -330, -50 + j * 100, 30, cd[5], pb, a * dim);
            E.txt(c, b[1], -290, -50 + j * 100, { size: 24, w: 600, a: a * dim * pb });
          });
        });
      });
    },
  };

  // ================================================================ RECAP
  SC.recap = {
    head: 'Recap',
    draw(c, S) {
      const t = S.t;
      qubits(c, t, { a: 0.35, n: 10 });
      const tiles = [
        ['Amplitudes', 'amplitudes, gates, interference', '|α|² + |β|² = 1;  H H = identity', C.violet],
        ['Shor', 'Shor: period finding + gcd', '7ˣ mod 15 has r = 4  →  3 × 5', C.orange],
        ['Grover', 'Grover: ≈ (π/4)·√N rounds', 'halves key bits: use AES-256', C.gold],
        ['big gap', 'a big gap, closing', '≈ 1 million noisy qubits (2025 estimate)', C.pink],
      ];
      tiles.forEach((tl, i) => {
        const p = S.pw(0, tl[0], 0.6, 0, back);
        const x = 520 + (i % 2) * 880, y = 360 + Math.floor(i / 2) * 290;
        pop(c, x, y, p, (a) => {
          E.panel(c, -410, -115, 820, 230, { tint: tl[3], glow: tl[3], glowA: 0.5, a, r: 22 });
          E.txt(c, tl[1], 0, -30, { size: 32, w: 800, al: 'center', col: tl[3], a });
          E.txt(c, tl[2], 0, 30, { size: 24, w: 600, al: 'center', mono: true, a });
        });
      });
    },
  };
})();
