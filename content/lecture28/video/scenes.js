/* Lecture 28 video scenes (Post-Quantum Cryptography). Registered with LV.def(28); see tools/video/README.md.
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
    if (label != null && label !== '') E.txt(c, label, x + w / 2, y + h / 2 + 1, { size: o.size || 18, w: o.w || 600, mono: o.mono !== false, al: 'center', col: o.tc || C.ink, a });
  }
  // a pop-in panel with a kicker and a line of text, centred at (x, y)
  function card(c, x, y, w, h, kicker, line, col, p, o = {}) {
    if (p <= 0) return;
    c.save(); c.translate(x, y); c.scale(0.8 + 0.2 * p, 0.8 + 0.2 * p);
    const a = clamp(p) * (o.dim == null ? 1 : o.dim);
    E.panel(c, -w / 2, -h / 2, w, h, { tint: col, glow: o.glow ? col : null, glowA: 0.5, a, r: 18 });
    E.txt(c, kicker, 0, -h / 2 + 34, { size: o.ks || 19, w: 800, col, ls: 2, al: 'center', a });
    E.txt(c, line, 0, -h / 2 + 34 + (o.gap || 40), { size: o.size || 24, w: 700, al: 'center', a, mono: o.mono, col: o.lc || C.ink });
    if (o.line2) E.txt(c, o.line2, 0, -h / 2 + 34 + (o.gap || 40) + 36, { size: o.size2 || 20, w: 600, al: 'center', a, col: C.dim });
    c.restore();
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

  // ================================================================ TITLE
  SC.title = {
    noHeader: true,
    draw(c, S) {
      const t = S.t;
      qubits(c, t, { a: 0.9 * S.at(0, 1.5) });
      const pk = S.at(0.15, 0.8);
      E.txt(c, 'CRYPTOGRAPHY FOR PROGRAMMERS  ·  LECTURE 28', E.W / 2, 228 - (1 - pk) * 10, { size: 24, w: 700, al: 'center', col: C.cyan, ls: 6, a: pk });
      const lines = ['Post-Quantum', 'Cryptography'];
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
        ['💥', 'what breaks: RSA, DH, ECC', 'what breaks', C.red],
        ['🛡️', 'what survives: AES-256', 'what survives', C.mint],
        ['🧩', 'what replaces it: ML-KEM', 'replaces', C.gold],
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

  // ================================================================ MACHINE: not a faster laptop
  SC.machine = {
    head: "A quantum computer isn't a {faster laptop}",
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 2);
      const a0 = S.at(0, 0.6);
      const dim = k === 1 ? 0.5 : 1;
      // left: laptop, general purpose
      E.panel(c, 110, 230, 780, 300, { tint: C.cyan, a: a0 * dim, r: 22 });
      E.emoji(c, '💻', 200, 320, 64, a0 * dim);
      E.txt(c, 'CLASSICAL COMPUTER', 270, 300, { size: 20, w: 800, col: C.cyan, ls: 3, a: a0 * dim });
      E.txt(c, 'runs every program', 270, 340, { size: 24, w: 600, a: a0 * dim });
      const tasks = ['web server', 'database', 'games', 'AES', 'compiler'];
      tasks.forEach((s, i) => E.chip(c, 200 + i * 145, 450, s, { col: C.cyan, size: 18, w: 132, a: a0 * dim * S.at(0.3 + i * 0.12, 0.4) }));
      // right: quantum computer, a few special algorithms
      const pq = S.pw(0, 'special algorithms', 0.6);
      E.panel(c, 1030, 230, 780, 300, { tint: C.violet, glow: C.violet, glowA: 0.3 * pq, a: pq * dim, r: 22 });
      E.emoji(c, '⚛️', 1120, 320, 64, pq * dim);
      E.txt(c, 'QUANTUM COMPUTER', 1190, 300, { size: 20, w: 800, col: C.violet, ls: 3, a: pq * dim });
      E.txt(c, 'a few algorithms, far faster', 1190, 340, { size: 24, w: 600, a: pq * dim });
      const p2 = S.pw(0, 'two matter', 0.6, 0, back);
      [['Shor', C.red, 1280], ['Grover', C.gold, 1560]].forEach((g) => {
        E.chip(c, g[2], 450, g[0], { col: g[1], size: 26, w: 200, a: clamp(p2) * dim, s: 0.7 + 0.3 * p2, glow: true });
      });
      // orbit around the atom
      for (let i = 0; i < 3; i++) {
        const ang = t * 2 + i * 2.1;
        E.dot(c, 1120 + Math.cos(ang) * 52, 320 + Math.sin(ang) * 20, 4, C.violet, pq * dim * 0.8, 8);
      }
      // beat 1: needed vs today
      const p1 = S.p(1, 0.6);
      E.panel(c, 110, 580, 1700, 300, { tint: S.col, a: p1, r: 22 });
      E.txt(c, 'TO BREAK REAL KEYS', 150, 625, { size: 19, w: 800, col: S.col, ls: 3, a: p1 });
      const pn = S.pw(1, 'error-corrected', 0.9, 0, ease.inOut);
      E.txt(c, 'needed: large, error-corrected', 150, 690, { size: 24, w: 700, a: p1 });
      cell(c, 600, 668, 1160 * pn, 44, '', C.red, p1, { fillA: 0.45, r: 12 });
      const pt = S.pw(1, 'far too small', 0.6, 0, ease.out);
      E.txt(c, 'today: small and noisy', 150, 770, { size: 24, w: 700, a: p1 });
      const wob = 1 + 0.08 * Math.sin(t * 7);
      cell(c, 600, 748, 90 * pt * wob, 44, '', C.gold, p1, { fillA: 0.45, r: 12 });
      const pw = S.pw(1, 'nobody knows', 0.6, 0, back);
      E.chip(c, 1280, 840, 'when? whether? nobody knows', { col: C.pink, size: 22, a: clamp(pw), s: 0.7 + 0.3 * pw });
      // a dashed gap between today and needed
      E.arrow(c, [[720, 770], [1740, 770]], pw, { col: rgba(C.pink, 0.6), lw: 2, dash: [10, 10], dashOff: -t * 30, head: 0 });
    },
  };

  // ================================================================ SHOR
  SC.shor = {
    head: "{Shor's algorithm} breaks factoring and discrete logs",
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      const a0 = S.at(0, 0.6);
      // left: period finding
      E.panel(c, 90, 220, 760, 360, { tint: C.violet, a: a0, r: 22 });
      E.txt(c, 'PERIOD FINDING', 130, 262, { size: 19, w: 800, col: C.violet, ls: 3, a: a0 });
      E.txt(c, 'aˣ mod n repeats; Shor finds the period fast', 130, 300, { size: 21, w: 600, col: C.dim, a: a0 });
      const pwv = S.p(0, 1.6, 0.3, ease.inOut);
      c.save(); c.globalAlpha *= a0; c.strokeStyle = C.violet; c.lineWidth = 3; c.beginPath();
      const X0 = 130, X1 = 810, Y = 450, per = 136;
      for (let i = 0; i <= 200 * pwv; i++) {
        const x = X0 + (i / 200) * (X1 - X0);
        const u = ((x - X0) % per) / per;
        const y = Y - 70 * Math.sin(u * Math.PI * 2) * (0.7 + 0.3 * Math.cos(u * Math.PI * 4));
        if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
      }
      c.stroke(); c.restore();
      const pp = S.pw(0, 'factoring', 0.6);
      for (let j = 0; j <= 5; j++) {
        const x = X0 + j * per;
        E.arrow(c, [[x, 360], [x, 540]], pp, { col: rgba(C.gold, 0.7), lw: 2, dash: [6, 6], head: 0 });
      }
      E.txt(c, 'period r  →  p and q, or the secret exponent', 470, 560, { size: 20, w: 700, col: C.gold, al: 'center', a: pp });
      // right: the three targets
      const tg = [
        ['RSA', 'factoring', 'Lecture 12', 'R S A'],
        ['Diffie–Hellman, X25519', 'discrete log', 'Lecture 11', 'Diffie'],
        ['ECDSA, Ed25519', 'elliptic-curve discrete log', 'Lecture 14', 'E C D S A'],
      ];
      const pb = S.pw(2, 'broken', 0.5, 0, back);
      tg.forEach((g, i) => {
        const p = S.pw(1, g[3], 0.5, 0, back);
        pop(c, 1340, 270 + i * 112, p, (a) => {
          E.panel(c, -470, -46, 940, 92, { tint: pb > 0 ? C.red : C.orange, glow: pb > 0 ? C.red : null, glowA: 0.4 * pb, a, r: 16 });
          E.txt(c, g[0], -440, -12, { size: 26, w: 800, a });
          E.txt(c, g[1] + '  ·  ' + g[2], -440, 22, { size: 19, w: 600, col: C.dim, a });
          if (pb > 0) E.cross(c, 410, 0, 26, C.red, clamp(pb), a);
        });
      });
      // beat 2: bigger keys barely help
      const p2 = S.p(2, 0.6);
      E.panel(c, 90, 630, 1740, 260, { tint: C.red, a: p2, r: 22 });
      E.txt(c, 'BIGGER KEYS BARELY HELP', 130, 672, { size: 19, w: 800, col: C.red, ls: 3, a: p2 });
      const GX = 140, GY = 860, GW = 900, GH = 150;
      E.arrow(c, [[GX, GY], [GX + GW, GY]], p2, { col: C.dim, lw: 2, head: 0 });
      E.txt(c, 'key size →', GX + GW, GY + 2, { size: 17, w: 600, col: C.dim, al: 'right', a: 0 });
      const pc = S.p(2, 1.4, 0.2, ease.inOut);
      const curve = (fn) => { const pts = []; for (let i = 0; i <= 40; i++) { const u = i / 40; pts.push([GX + u * GW, GY - GH * fn(u)]); } return pts; };
      E.arrow(c, curve((u) => Math.min(1.05, Math.pow(u, 6) * 1.05)), pc, { col: C.mint, lw: 3, head: 0, a: p2 });
      E.arrow(c, curve((u) => 0.18 * u * u + 0.04), pc, { col: C.red, lw: 3, head: 0, a: p2 });
      E.txt(c, 'classical attack: explodes', GX + GW + 30, 730, { size: 22, w: 700, col: C.mint, a: p2 * pc });
      E.txt(c, "Shor: grows slowly", GX + GW + 30, 835, { size: 22, w: 700, col: C.red, a: p2 * pc });
      const pz = S.pw(2, 'broken, not', 0.6, 0, back);
      E.chip(c, 1620, 780, 'broken, not weakened', { col: C.red, size: 24, a: clamp(pz), s: 0.7 + 0.3 * pz, glow: true });
      void t; void k;
    },
  };

  // ================================================================ GROVER
  SC.grover = {
    head: "{Grover} halves symmetric security bits",
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      const a0 = S.at(0, 0.6);
      // left: amplitude amplification over candidate keys
      E.panel(c, 90, 220, 760, 660, { tint: C.gold, a: a0, r: 22 });
      E.txt(c, 'SEARCHING FOR THE KEY', 130, 262, { size: 19, w: 800, col: C.gold, ls: 3, a: a0 });
      const N = 24, mark = 15;
      const it = clamp((t - S.b(0) - 1.0) / Math.max(1, S.e(0) - 1.0));
      const steps = Math.min(4, Math.floor(it * 5));
      const am = Math.sin((2 * steps + 1) * Math.asin(1 / Math.sqrt(N)));
      const other = Math.sqrt(Math.max(0, 1 - am * am) / (N - 1));
      for (let i = 0; i < N; i++) {
        const x = 140 + i * 28;
        const h = (i === mark ? Math.abs(am) : other) * 380;
        const col = i === mark ? C.mint : C.gold;
        cell(c, x, 760 - h, 20, Math.max(3, h), '', col, a0, { fillA: i === mark ? 0.7 : 0.35, r: 4, glow: i === mark ? 0.8 : 0 });
      }
      E.txt(c, 'Grover step ' + steps + ': the right key grows', 470, 800, { size: 21, w: 700, col: C.dim, al: 'center', a: a0 });
      E.txt(c, '2¹²⁸ keys → about 2⁶⁴ steps', 470, 845, { size: 26, w: 800, mono: true, col: C.mint, al: 'center', a: S.pw(0, 'about two', 0.5) });
      // right: security bits
      E.panel(c, 900, 220, 930, 660, { tint: S.col, a: a0, r: 22 });
      E.txt(c, 'SECURITY BITS, CLASSICAL → QUANTUM', 940, 262, { size: 19, w: 800, col: S.col, ls: 3, a: a0 });
      const rows = [
        [1, 'A E S one twenty-eight', 'AES-128', 128, 64, C.red, 'weakened'],
        [2, 'A E S two fifty-six', 'AES-256', 256, 128, C.mint, 'fine'],
        [2, 'S H A two fifty-six', 'SHA-256', 256, 128, C.mint, 'fine (preimages)'],
      ];
      const BX = 1180, BW = 600, sc = BW / 256;
      rows.forEach((r, i) => {
        const p = S.pw(r[0], r[1], 0.5);
        if (p <= 0) return;
        const y = 340 + i * 160;
        const on = k === r[0];
        const a = p * (on || k === 2 ? 1 : 0.6);
        E.txt(c, r[2], 940, y + 10, { size: 24, w: 800, mono: true, a });
        const sh = S.pw(r[0], r[1], 0.7, 0.3, ease.inOut);
        const bits = lerp(r[3], r[4], sh);
        cell(c, BX, y - 14, r[3] * sc, 48, '', C.dim, a * 0.5, { fillA: 0.08, r: 10 });
        cell(c, BX, y - 14, bits * sc, 48, '', r[5], a, { fillA: 0.45, r: 10 });
        E.txt(c, Math.round(bits) + ' bits', BX + bits * sc + 14, y + 10, { size: 22, w: 800, mono: true, col: r[5], a: a * sh, al: bits * sc > BW - 150 ? 'right' : 'left' });
        E.txt(c, r[3] + ' → ' + r[4] + ':  ' + r[6], 940, y + 64, { size: 20, w: 600, col: on ? r[5] : C.dim, a: a * sh });
      });
      const pd = S.pw(2, 'double the key length', 0.6, 0, back);
      E.chip(c, 1365, 830, 'fix: double the key length', { col: C.mint, size: 24, a: clamp(pd), s: 0.7 + 0.3 * pd, glow: true });
    },
  };

  // ================================================================ THREAT MAP
  SC.map = {
    head: 'The quantum {threat map}',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 2);
      const cols = [
        [0, 'Broken', C.red, 'Broken', '💥', ['RSA (OAEP, PSS)', 'Diffie–Hellman', 'X25519 / ECDH', 'ECDSA', 'Ed25519'], 'Shor'],
        [1, 'Weakened', C.gold, 'Weakened', '⚠️', ['AES-128', '128-bit keys in general'], 'Grover'],
        [1, 'Fine', C.mint, 'Fine', '🛡️', ['AES-256', 'ChaCha20', 'SHA-256, SHA-3', 'HMAC-SHA256', 'Argon2id'], 'even with Grover'],
      ];
      cols.forEach((col, ci) => {
        const p = S.pw(col[0], col[3], 0.6, 0, back);
        if (p <= 0) return;
        const x = 110 + ci * 580, w = 540;
        const on = k === col[0];
        pop(c, x + w / 2, 550, p, (a) => {
          E.panel(c, -w / 2, -330, w, 660, { tint: col[2], glow: col[2], glowA: on ? 0.45 : 0.15, a, r: 22 });
          E.emoji(c, col[4], -w / 2 + 60, -270, 44, a);
          E.txt(c, col[1].toUpperCase(), -w / 2 + 100, -270, { size: 28, w: 800, col: col[2], ls: 4, a });
          E.txt(c, (ci === 2 ? '' : 'by ') + col[6], w / 2 - 30, -270, { size: 19, w: 600, col: C.dim, al: 'right', a });
          col[5].forEach((s, i) => {
            const q = clamp((S.t - S.w(col[0], col[3]) - 0.3 - i * 0.18) / 0.4);
            const y = -190 + i * 96;
            cell(c, -w / 2 + 30, y - 36, w - 60, 72, '', col[2], a * q, { fillA: 0.1, r: 14 });
            E.txt(c, s, -w / 2 + 56, y, { size: 26, w: 700, mono: true, a: a * q });
            if (ci === 0) E.cross(c, w / 2 - 70, y, 18, C.red, q, a);
            if (ci === 2) E.check(c, w / 2 - 70, y, 32, C.mint, q, a);
          });
          if (ci === 1) {
            const q = clamp((S.t - S.w(1, 'Fine')) / 0.5);
            E.txt(c, 'fix: move to', 0, 120, { size: 22, w: 600, col: C.dim, al: 'center', a: a * q });
            E.txt(c, '256-bit keys', 0, 165, { size: 30, w: 800, col: C.gold, al: 'center', a: a * q, mono: true });
          }
        });
      });
      void t;
    },
  };

  // ================================================================ HARVEST NOW, DECRYPT LATER
  SC.harvest = {
    head: '{Harvest now}, decrypt later',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      const a0 = S.at(0, 0.6);
      const dimTop = k === 2 ? 0.5 : 1;
      // timeline
      const TY = 300;
      E.arrow(c, [[160, TY], [1760, TY]], S.p(0, 1.0), { col: C.dim, lw: 3, a: a0 * dimTop });
      E.chip(c, 300, TY, 'today', { col: C.cyan, size: 22, a: a0 * dimTop });
      const pl = S.pw(1, 'arrives later', 0.6, 0, back);
      E.chip(c, 1500, TY, 'some day?', { col: C.violet, size: 22, a: clamp(pl) * dimTop, s: 0.7 + 0.3 * pl });
      // traffic: packets from client to server, copied down to the archive
      E.emoji(c, '💻', 200, 420, 52, a0 * dimTop);
      E.emoji(c, '🖥️', 640, 420, 52, a0 * dimTop);
      for (let i = 0; i < 6; i++) {
        const u = ((t * 0.5 + i / 6) % 1);
        E.dot(c, lerp(250, 590, u), 420, 7, C.cyan, a0 * dimTop * 0.8, 10);
      }
      E.txt(c, 'TLS: X25519 + AES-GCM', 420, 480, { size: 19, w: 700, col: C.dim, al: 'center', a: a0 * dimTop });
      const pr = S.pw(0, 'records', 0.6);
      E.emoji(c, '🕵️', 420, 560, 46, pr * dimTop);
      for (let i = 0; i < 4; i++) {
        const u = ((t * 0.7 + i / 4) % 1);
        E.dot(c, 420 + 30, lerp(430, 640, u), 5, C.orange, pr * dimTop * 0.8, 8);
      }
      const fill = 0.15 + 0.7 * clamp((t - S.w(0, 'records')) / 12);
      E.cyl(c, 760, 600, 220, 150, { col: C.orange, label: 'recorded traffic', fillP: pr > 0 ? fill : 0, a: pr * dimTop });
      E.arrow(c, [[470, 640], [740, 650]], pr, { col: rgba(C.orange, 0.6), lw: 2, dash: [8, 8], a: dimTop });
      // later: a quantum computer opens it
      const pq = S.pw(1, 'they break', 0.6, 0, back);
      pop(c, 1500, 470, pq, (a) => {
        E.panel(c, -170, -90, 340, 180, { tint: C.violet, glow: C.violet, glowA: 0.5, a: a * dimTop, r: 18 });
        E.emoji(c, '⚛️', 0, -30, 56, a * dimTop);
        E.txt(c, 'Shor on the old X25519', 0, 50, { size: 21, w: 700, al: 'center', a: a * dimTop });
      });
      E.arrow(c, E.bez(1000, 600, 1330, 500, 20), pq, { col: C.violet, lw: 3, a: dimTop });
      const pk = S.pw(1, 'every session key', 0.6, 0, back);
      pop(c, 1500, 690, pk, (a) => {
        E.panel(c, -230, -60, 460, 120, { tint: C.red, a: a * dimTop, r: 16 });
        E.emoji(c, '🔓', -170, 0, 44, a * dimTop);
        E.txt(c, 'session keys → plaintext', -120, -12, { size: 23, w: 800, col: C.red, a: a * dimTop });
        E.txt(c, 'years after the traffic was sent', -120, 22, { size: 18, w: 600, col: C.dim, a: a * dimTop });
      });
      // beat 2: what matters
      const p2 = S.p(2, 0.6);
      if (p2 > 0) {
        E.panel(c, 160, 560, 1600, 330, { tint: S.col, glow: S.col, glowA: 0.3, a: p2, r: 22, fill: 'rgba(10,13,18,0.94)' });
        E.txt(c, 'HOW LONG MUST IT STAY SECRET?', 200, 605, { size: 19, w: 800, col: S.col, ls: 3, a: p2 });
        const items = [['session cookie', 0.06, C.mint], ['customer records', 0.55, C.gold], ['medical or legal data', 0.92, C.red]];
        items.forEach((it, i) => {
          const q = S.p(2, 0.8, 0.2 + i * 0.25, ease.inOut);
          const y = 660 + i * 56;
          E.txt(c, it[0], 200, y + 4, { size: 21, w: 700, a: p2 });
          cell(c, 480, y - 16, 560 * it[1] * q, 36, '', it[2], p2, { fillA: 0.45, r: 10 });
        });
        E.txt(c, 'if it must outlast the wait for a quantum computer, protect it now', 200, 850, { size: 22, w: 700, col: C.gold, a: p2 * S.p(2, 0.6, 1.2) });
        const ps = S.pw(2, 'Signatures are different', 0.6, 0, back);
        card(c, 1420, 730, 560, 180, 'SIGNATURES', 'forging needs the machine', C.violet, ps, { size: 25, line2: 'at the time: less urgent than secrecy' });
      }
    },
  };

  // ================================================================ STANDARDS
  SC.standards = {
    head: 'NIST published {three standards} in 2024',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 4);
      const a0 = S.at(0, 0.6);
      // beat 0: candidates funnel into three
      const pf = S.p(0, 2.0, 0.2, ease.inOut);
      const fade = 1 - S.p(1, 0.6);
      for (let i = 0; i < 30; i++) {
        const x0 = 200 + rnd(i, 21) * 1520, y0 = 240 + rnd(i, 22) * 80;
        const keep = i === 4 || i === 14 || i === 24;
        const tx = keep ? 960 + (i === 4 ? -560 : i === 14 ? 0 : 560) : 960 + (rnd(i, 23) - 0.5) * 200;
        const x = lerp(x0, tx, pf), y = lerp(y0, 300, pf);
        E.dot(c, x, y, keep ? 9 : 6, keep ? C.gold : C.dim, a0 * fade * (keep ? 1 : 1 - pf), keep ? 14 : 0);
      }
      E.txt(c, 'an open, multi-year competition', 960, 380, { size: 24, w: 700, col: C.dim, al: 'center', a: a0 * fade });
      const p3 = S.pw(0, 'three standards', 0.6, 0, back);
      E.chip(c, 960, 520, 'FIPS 203 · FIPS 204 · FIPS 205  (2024)', { col: S.col, size: 30, a: clamp(p3) * fade, s: 0.7 + 0.3 * p3, glow: true });
      const items = [
        [1, 'FIPS 203', 'ML-KEM', 'from Kyber', 'key establishment (a KEM)', 'lattice', C.cyan, 'Fips two oh three'],
        [2, 'FIPS 204', 'ML-DSA', 'from Dilithium', 'signatures: the main choice', 'lattice', C.gold, 'Fips two oh four'],
        [3, 'FIPS 205', 'SLH-DSA', 'from SPHINCS+', 'signatures: the backup', 'hash-based only', C.pink, 'Fips two oh five'],
      ];
      items.forEach((it, i) => {
        const p = S.pw(it[0], it[7], 0.6, 0, back);
        const x = 400 + i * 560;
        const on = k === it[0];
        pop(c, x, 590, p, (a) => {
          const aa = a * (on || k === 0 ? 1 : 0.65);
          E.panel(c, -250, -280, 500, 560, { tint: it[6], glow: on ? it[6] : null, glowA: 0.5, a: aa, r: 24 });
          E.txt(c, it[1], 0, -230, { size: 22, w: 800, col: it[6], ls: 3, al: 'center', a: aa });
          E.txt(c, it[2], 0, -150, { size: 56, w: 800, al: 'center', a: aa, glow: on ? 20 : 0, glowCol: rgba(it[6], 0.6) });
          E.txt(c, it[3], 0, -85, { size: 24, w: 600, col: C.dim, al: 'center', a: aa });
          cell(c, -210, -30, 420, 80, it[4], it[6], aa, { fillA: 0.1, mono: false, size: 22, w: 700, r: 14 });
          E.chip(c, 0, 120, it[5], { col: it[6], size: 22, a: aa, hollow: true });
          E.emoji(c, i === 0 ? '🔑' : i === 1 ? '✍️' : '🌳', 0, 210, 52, aa);
        });
      });
      void t;
    },
  };

  // ================================================================ LATTICE: noisy equations
  SC.lattice = {
    head: 'Lattices: {small noise} makes equations hard',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 2);
      const a0 = S.at(0, 0.6);
      E.panel(c, 110, 220, 1100, 560, { tint: S.col, a: a0, r: 22 });
      E.txt(c, 'THREE EQUATIONS, MOD 17, SECRET s = (s₁, s₂)', 150, 262, { size: 19, w: 800, col: S.col, ls: 2, a: a0 });
      const eqs = [['3·s₁ + 5·s₂', 14, '+1', 15], ['7·s₁ + 2·s₂', 7, '−1', 6], ['4·s₁ + 9·s₂', 2, '+2', 4]];
      const pn = S.pw(1, 'small random error', 0.8, 0, ease.inOut);
      eqs.forEach((e, i) => {
        const p = S.pw(0, 'Picture equations', 0.5, i * 0.3);
        const y = 350 + i * 110;
        E.txt(c, e[0] + ' =', 160, y, { size: 38, w: 800, mono: true, a: p });
        const shown = pn > 0.5 ? e[3] : e[1];
        E.txt(c, String(shown), 520, y, { size: 38, w: 800, mono: true, col: pn > 0.5 ? C.pink : C.ink, a: p });
        E.txt(c, '(' + e[1] + ' ' + e[2] + ')', 620, y, { size: 26, w: 700, mono: true, col: C.pink, a: p * pn });
        if (pn > 0) E.dot(c, 520 + 30 + Math.sin(t * 6 + i) * 4, y - 26, 5, C.pink, pn * 0.8, 10);
      });
      // result
      const pe = S.pw(0, 'elimination', 0.6, 0, back);
      const a1 = 1 - S.p(1, 0.4);
      pop(c, 660, 710, pe * a1, (a) => {
        cell(c, -440, -44, 880, 88, '', C.mint, a, { fillA: 0.12, r: 16 });
        E.txt(c, 'elimination  →  s = (2, 5)', -40, 2, { size: 30, w: 800, mono: true, col: C.mint, al: 'center', a });
        E.check(c, 360, 0, 34, C.mint, a, a);
      });
      const pq = S.pw(1, 'becomes hard', 0.6, 0, back);
      pop(c, 660, 710, pq, (a) => {
        cell(c, -440, -44, 880, 88, '', C.pink, a, { fillA: 0.12, r: 16 });
        E.txt(c, 'elimination  →  s = ?', -40, 2, { size: 30, w: 800, mono: true, col: C.pink, al: 'center', a });
      });
      // right: the real sizes
      const pr = S.pw(1, 'as far as anyone knows', 0.6, 0, back);
      card(c, 1520, 380, 560, 220, 'LEARNING WITH ERRORS', 'ML-KEM-768:', C.gold, S.p(0, 0.6, 1.5, back), { size: 26, line2: '768 unknowns, mod 3329', size2: 24, gap: 50 });
      card(c, 1520, 650, 560, 200, 'BEST KNOWN ATTACKS', 'classical and quantum', C.pink, pr, { size: 26, line2: 'both far out of reach', gap: 50, glow: true });
      void k;
    },
  };

  // ================================================================ KEM
  SC.kem = {
    head: "ML-KEM is a {KEM}, not Diffie–Hellman",
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      const a0 = S.at(0, 0.6);
      const AX = 330, BX = 1590, Y = 330;
      E.emoji(c, '👩', AX, Y, 70, a0);
      E.txt(c, 'Alice', AX, Y + 60, { size: 22, w: 700, col: C.dim, al: 'center', a: a0 });
      E.emoji(c, '👨', BX, Y, 70, a0);
      E.txt(c, 'Bob', BX, Y + 60, { size: 22, w: 700, col: C.dim, al: 'center', a: a0 });
      // Bob's key pair
      const pk0 = S.pw(0, 'publishes', 0.5, 0, back);
      E.chip(c, BX, Y + 120, 'private key (kept)', { col: C.gold, size: 20, a: a0 });
      // public key travels Bob -> Alice
      const tr = S.pw(0, 'publishes', 1.2, 0.2, ease.inOut);
      if (pk0 > 0) {
        const x = lerp(BX - 200, AX + 260, tr);
        cell(c, x - 130, 250, 260, 56, 'public key 1184 B', C.cyan, clamp(pk0), { size: 19, glow: 0.4 });
      }
      // Alice encapsulates
      const pe = S.pw(1, 'encapsulates', 0.6, 0, back);
      pop(c, AX + 140, 560, pe, (a) => {
        E.panel(c, -250, -70, 500, 140, { tint: C.cyan, glow: C.cyan, glowA: k === 1 ? 0.5 : 0.1, a, r: 18 });
        E.txt(c, 'Encaps(public key)', 0, -18, { size: 28, w: 800, mono: true, col: C.cyan, al: 'center', a });
        E.txt(c, 'random inside', 0, 26, { size: 19, w: 600, col: C.dim, al: 'center', a });
      });
      const ps = S.pw(1, 'shared secret', 0.6, 0, back);
      pop(c, AX + 140, 760, ps, (a) => {
        cell(c, -200, -40, 400, 80, '', C.mint, a, { fillA: 0.16, r: 14, glow: 0.6 });
        E.emoji(c, '🔑', -150, 0, 38, a);
        E.txt(c, 'secret: 32 bytes', 20, 2, { size: 24, w: 800, mono: true, col: C.ink, al: 'center', a });
      });
      E.arrow(c, [[AX + 140, 630], [AX + 140, 715]], ps, { col: C.mint, lw: 3 });
      // ciphertext travels Alice -> Bob
      const pc = S.pw(1, 'ciphertext', 0.5, 0, back);
      const tc = S.pw(1, 'sends to Bob', 1.2, 0, ease.inOut);
      if (pc > 0) {
        const x = lerp(AX + 290, BX - 290, tc);
        cell(c, x - 140, 422, 280, 56, 'ciphertext 1088 B', C.orange, clamp(pc), { size: 19, glow: 0.4 });
      }
      // Bob decapsulates
      const pd = S.pw(2, 'decapsulates', 0.6, 0, back);
      pop(c, BX - 140, 560, pd, (a) => {
        E.panel(c, -250, -70, 500, 140, { tint: C.gold, glow: C.gold, glowA: k === 2 ? 0.5 : 0.1, a, r: 18 });
        E.txt(c, 'Decaps(private, ct)', 0, -18, { size: 28, w: 800, mono: true, col: C.gold, al: 'center', a });
        E.txt(c, 'deterministic', 0, 26, { size: 19, w: 600, col: C.dim, al: 'center', a });
      });
      const pb = S.pw(2, 'same secret', 0.6, 0, back);
      pop(c, BX - 140, 760, pb, (a) => {
        cell(c, -200, -40, 400, 80, '', C.mint, a, { fillA: 0.16, r: 14, glow: 0.6 });
        E.emoji(c, '🔑', -150, 0, 38, a);
        E.txt(c, 'same 32 bytes', 20, 2, { size: 24, w: 800, mono: true, col: C.ink, al: 'center', a });
      });
      E.arrow(c, [[BX - 140, 630], [BX - 140, 715]], pb, { col: C.mint, lw: 3 });
      const pg = S.pw(2, 'takes over', 0.6, 0, back);
      E.chip(c, 960, 760, 'then AES-GCM with that key', { col: C.violet, size: 24, a: clamp(pg), s: 0.7 + 0.3 * pg, glow: true });
      E.arrow(c, [[AX + 350, 760], [770, 760]], pg, { col: rgba(C.violet, 0.7), lw: 2, dash: [8, 8], head: 0 });
      E.arrow(c, [[BX - 350, 760], [1150, 760]], pg, { col: rgba(C.violet, 0.7), lw: 2, dash: [8, 8], head: 0 });
      // the Lecture 12 link
      E.chip(c, 960, 345, 'the key half of KEM/DEM (Lecture 12)', { col: S.col, size: 20, a: S.pw(0, 'key half', 0.5) * (1 - S.p(1, 0.5) * 0.5), hollow: true });
      void t;
    },
  };

  // ================================================================ SIZES
  SC.sizes = {
    head: 'The catch: {bigger} keys and signatures',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      const a0 = S.at(0, 0.6);
      E.panel(c, 90, 215, 1740, 640, { tint: S.col, a: a0, r: 22 });
      E.txt(c, 'BYTES, TO SCALE', 130, 252, { size: 19, w: 800, col: S.col, ls: 3, a: a0 });
      const rows = [
        [0, 'X25519 public key', 32, C.dim, 'X twenty-five'],
        [0, 'ML-KEM-768 public key', 1184, C.cyan, 'eleven eighty-four'],
        [0, 'ML-KEM-768 ciphertext', 1088, C.cyan, 'ciphertext'],
        [1, 'Ed25519 signature', 64, C.dim, 'Ed twenty-five'],
        [1, 'ML-DSA-65 signature', 3309, C.gold, 'thirty-three oh nine'],
        [1, 'ML-DSA-65 public key', 1952, C.gold, 'thirty-three oh nine'],
        [2, 'SLH-DSA-128s signature', 7856, C.pink, 'seven point eight'],
      ];
      const BX = 520, BW = 1120, sc = BW / 7856;
      rows.forEach((r, i) => {
        const p = S.pw(r[0], r[4], 0.5, i === 5 ? 0.8 : 0);
        if (p <= 0) return;
        const y = 310 + i * 76;
        const on = k === r[0];
        const a = p * (on ? 1 : 0.55);
        E.txt(c, r[1], 130, y, { size: 22, w: 700, mono: true, a });
        const g = S.pw(r[0], r[4], 0.9, i === 5 ? 0.8 : 0.1, ease.out);
        cell(c, BX, y - 20, Math.max(4, r[2] * sc * g), 40, '', r[3], a, { fillA: 0.5, r: 8, glow: on && r[3] !== C.dim ? 0.5 : 0 });
        E.txt(c, r[2] + ' B', BX + Math.max(4, r[2] * sc * g) + 14, y, { size: 22, w: 800, mono: true, col: r[3] === C.dim ? C.ink : r[3], a: a * g });
      });
      const pz = S.pw(2, 'Speed is fine', 0.6, 0, back);
      E.chip(c, 960, 885, 'speed is fine; bytes on the wire are the cost', { col: C.mint, size: 24, a: clamp(pz), s: 0.7 + 0.3 * pz, glow: true });
      void t;
    },
  };

  // ================================================================ ML-KEM IN JAVA
  const KEMCODE = [
    'Security.addProvider(new BouncyCastleProvider());',
    'KeyPairGenerator kpg = KeyPairGenerator.getInstance("ML-KEM", "BC");',
    'kpg.initialize(MLKEMParameterSpec.ml_kem_768);',
    'KeyPair bob = kpg.generateKeyPair();          // public key: 1184 bytes',
    '',
    'KEM kem = KEM.getInstance("ML-KEM", "BC");    // javax.crypto.KEM',
    'KEM.Encapsulated sent = kem.newEncapsulator(bob.getPublic())',
    '        .encapsulate(0, 32, "AES");           // Alice',
    'byte[] ct = sent.encapsulation();             // 1088 bytes, to Bob',
    'SecretKey aliceKey = sent.key();              // 32-byte AES key',
    '',
    'SecretKey bobKey = kem.newDecapsulator(bob.getPrivate())',
    '        .decapsulate(ct, 0, 32, "AES");       // Bob: the same key',
  ];
  SC.javakem = {
    head: 'ML-KEM-768 in {Java 21}, with Bouncy Castle',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const k = cur(S, 3);
      const hl = {};
      const ranges = [[0, 3], [5, 12], [11, 12]];
      for (let i = ranges[k][0]; i <= ranges[k][1]; i++) if (KEMCODE[i]) hl[i] = S.col;
      const reveal = typed(S, KEMCODE, [4, 13, 13], t, 1.8);
      E.codeCard(c, KEMCODE, 90, 212, 1210, { size: 22, lh: 1.5, title: 'Kem.java', hl, hlW: 1170, col: S.col, glow: true, a: a0, reveal });
      const RX = 1585;
      const notes = [
        [0, 'Bouncy Castle 1.86', 'provider "BC" adds ML-KEM', 'Bouncy Castle', C.cyan],
        [1, 'javax.crypto.KEM', 'the JDK 21 KEM API', 'encapsulator', C.mint],
        [1, 'same 32-byte key', 'on both sides', 'same 32-byte', C.gold],
      ];
      notes.forEach((n, i) => {
        const p = S.pw(n[0], n[3], 0.5, 0, back);
        pop(c, RX, 275 + i * 140, p, (a) => {
          E.panel(c, -235, -58, 470, 116, { tint: n[4], a: a * (k === n[0] ? 1 : 0.6), r: 18 });
          E.txt(c, n[1], -205, -18, { size: 23, w: 800, col: n[4], a, mono: true });
          E.txt(c, n[2], -205, 22, { size: 19, w: 600, col: C.dim, a });
        });
      });
      // beat 2: tampering
      const p2 = S.pw(2, 'Tamper', 0.6);
      if (p2 > 0) {
        E.panel(c, 1350, 650, 470, 230, { tint: C.red, a: p2, r: 18, fill: 'rgba(10,13,18,0.94)' });
        E.txt(c, 'TAMPERED CIPHERTEXT', 1380, 688, { size: 18, w: 800, col: C.red, ls: 2, a: p2 });
        const steps = [['no exception', 'no exception'], ['a different key', 'different key'], ['AEADBadTagException', 'check fails']];
        steps.forEach((s, i) => {
          const q = S.pw(2, s[1], 0.5, 0, back);
          E.txt(c, (i ? '→ ' : '') + s[0], 1380, 735 + i * 46, { size: 22, w: 700, mono: true, col: i === 2 ? C.red : C.ink, a: clamp(q) * p2 });
        });
      }
    },
  };

  // ================================================================ ML-DSA IN JAVA
  const DSACODE = [
    'KeyPairGenerator kpg = KeyPairGenerator.getInstance("ML-DSA", "BC");',
    'kpg.initialize(MLDSAParameterSpec.ml_dsa_65);',
    'KeyPair kp = kpg.generateKeyPair();           // public key: 1952 bytes',
    '',
    'Signature signer = Signature.getInstance("ML-DSA", "BC");',
    'signer.initSign(kp.getPrivate());',
    'signer.update(msg);',
    'byte[] sig = signer.sign();                   // 3309 bytes',
    '',
    'Signature verifier = Signature.getInstance("ML-DSA", "BC");',
    'verifier.initVerify(kp.getPublic());',
    'verifier.update(msg);',
    'boolean ok = verifier.verify(sig);            // check it!',
  ];
  SC.javadsa = {
    head: 'ML-DSA-65: the same {Signature} API',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const k = cur(S, 2);
      const hl = {};
      const ranges = [[0, 1], [4, 12]];
      for (let i = ranges[k][0]; i <= ranges[k][1]; i++) if (DSACODE[i]) hl[i] = S.col;
      if (k === 0) { hl[4] = S.col; hl[9] = S.col; }
      const reveal = typed(S, DSACODE, [13, 13], t, 2.4);
      E.codeCard(c, DSACODE, 90, 212, 1210, { size: 22, lh: 1.5, title: 'Dsa.java', hl, hlW: 1170, col: S.col, glow: true, a: a0, reveal });
      const RX = 1585;
      const p0 = S.pw(0, 'Only the names', 0.5, 0, back);
      pop(c, RX, 290, p0, (a) => {
        E.panel(c, -235, -70, 470, 140, { tint: C.cyan, a: a * (k === 0 ? 1 : 0.6), r: 18 });
        E.txt(c, 'Lecture 14: "Ed25519"', -205, -26, { size: 21, w: 700, col: C.dim, a, mono: true });
        E.txt(c, 'now: "ML-DSA"', -205, 14, { size: 24, w: 800, col: C.cyan, a, mono: true });
        E.txt(c, '+ ml_dsa_65', -205, 48, { size: 20, w: 600, col: C.dim, a, mono: true });
      });
      const p1 = S.pw(1, 'instead of 64', 0.5, 0, back);
      pop(c, RX, 490, p1, (a) => {
        E.panel(c, -235, -70, 470, 140, { tint: C.gold, a, r: 18 });
        E.txt(c, '3309 B', -205, -16, { size: 40, w: 800, col: C.gold, a, mono: true });
        E.txt(c, 'vs 64 B for Ed25519', -205, 34, { size: 20, w: 600, col: C.dim, a });
      });
      const p2 = S.pw(1, 'Newer', 0.5, 0, back);
      pop(c, RX, 720, p2, (a) => {
        E.panel(c, -235, -80, 470, 160, { tint: C.mint, glow: C.mint, glowA: 0.4, a, r: 18 });
        E.txt(c, 'NEWER JDKs', -205, -38, { size: 18, w: 800, col: C.mint, ls: 2, a });
        E.txt(c, 'built-in ML-KEM, ML-DSA', -205, 4, { size: 23, w: 700, a });
        E.txt(c, 'same KEM / Signature APIs', -205, 42, { size: 20, w: 600, col: C.dim, a });
      });
    },
  };

  // ================================================================ HYBRID TLS
  SC.hybrid = {
    head: '{Hybrid} key exchange: X25519 + ML-KEM-768',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      const a0 = S.at(0, 0.6);
      const dim = k === 2 ? 0.6 : 1;
      // ClientHello and ServerHello key shares
      const msgs = [
        ['ClientHello  ·  key share  X25519MLKEM768', [[1184, 'ML-KEM public key 1184 B', C.cyan], [32, 'X25519 32 B', C.orange]], 270, 'client → server'],
        ['ServerHello  ·  key share', [[1088, 'ML-KEM ciphertext 1088 B', C.cyan], [32, 'X25519 32 B', C.orange]], 430, 'server → client'],
      ];
      msgs.forEach((m, mi) => {
        const p = S.p(0, 0.6, 0.3 + mi * 0.8);
        if (p <= 0) return;
        E.txt(c, m[0], 110, m[2] - 10, { size: 21, w: 800, col: C.dim, a: p * dim, mono: true });
        let x = 110;
        m[1].forEach((s, i) => {
          const w = s[0] === 32 ? 230 : 1100 * (s[0] / 1184);
          cell(c, x, m[2] + 10, w * p, 58, p > 0.9 ? s[1] : '', s[2], p * dim, { size: 20, fillA: 0.22 });
          x += w + 10;
        });
        E.txt(c, m[3], 1820, m[2] + 39, { size: 22, w: 700, col: S.col, al: 'right', a: p * dim });
      });
      // beat 1: two secrets into the key schedule
      const p1 = S.p(1, 0.6);
      const ss = [[C.orange, 'X25519 secret', 'quantum computer', 520], [C.cyan, 'ML-KEM secret', 'new math attack', 900]];
      ss.forEach((s, i) => {
        const q = S.p(1, 0.5, i * 0.3, back);
        pop(c, 260, 600 + i * 150, q, (a) => {
          cell(c, -170, -40, 340, 80, s[1], s[0], a * dim, { size: 22, w: 800, mono: false, fillA: 0.16, glow: 0.4 });
        });
        const f = S.p(1, 1.0, 0.6 + i * 0.3, ease.inOut);
        E.arrow(c, [[440, 600 + i * 150], [640, 675]], f, { col: s[0], lw: 3, a: dim });
        const pb = S.pw(1, 'break both', 0.5, 0, back);
        E.chip(c, 260, 600 + i * 150 + 58, 'break it with: ' + s[2], { col: s[0], size: 18, a: clamp(pb) * dim, hollow: true });
      });
      pop(c, 820, 675, S.p(1, 0.6, 1.1, back), (a) => {
        E.panel(c, -170, -60, 340, 120, { tint: S.col, glow: S.col, glowA: 0.5, a: a * dim, r: 18 });
        E.txt(c, 'key schedule', 0, -12, { size: 26, w: 800, al: 'center', a: a * dim });
        E.txt(c, 'HKDF over both', 0, 24, { size: 19, w: 600, col: C.dim, al: 'center', a: a * dim });
      });
      const pt = S.pw(1, 'break both', 0.6, 0, back);
      E.arrow(c, [[995, 675], [1100, 675]], pt, { col: S.col, lw: 3, a: dim });
      pop(c, 1240, 675, pt, (a) => {
        cell(c, -130, -40, 260, 80, 'session keys', C.mint, a * dim, { size: 22, w: 800, mono: false, glow: 0.6 });
      });
      void p1;
      // beat 2: cost and deployment
      const p2 = S.pw(2, 'kilobyte', 0.6, 0, back);
      card(c, 1600, 600, 400, 130, 'COST', '≈ 1 KB more each way', C.gold, p2, { size: 24 });
      const p3 = S.pw(2, 'major browsers', 0.6, 0, back);
      card(c, 1600, 775, 400, 150, 'DEPLOYED', 'major browsers', C.mint, p3, { size: 24, glow: true, line2: 'and TLS libraries' });
      void t;
    },
  };

  // ================================================================ MIGRATE
  SC.migrate = {
    head: 'Migrating: {inventory}, agility, key exchange first',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 4);
      const steps = [
        ['1', '🔎', 'Inventory', ['RSA, ECDH, ECDSA,', 'Ed25519: in code, certs,', 'protocols, stored data'], C.cyan, 'inventory'],
        ['2', '🔀', 'Crypto agility', ['algorithm in config,', 'versioned formats', '(Lecture 26)'], C.violet, 'crypto agility'],
        ['3', '🔐', 'Key exchange first', ['upgrade TLS libraries,', 'turn on hybrid:', 'HNDL is the risk today'], C.pink, 'Start with key exchange'],
        ['4', '✍️', 'Signatures later', ['certificates, code', 'signing, tokens:', 'as tools mature'], C.gold, 'Signatures and certificates'],
      ];
      const W = 400, G = 33, X0 = 100;
      // path
      const pp = clamp((t - S.b(0)) / Math.max(1, S.b(3) + 1 - S.b(0)));
      E.arrow(c, [[X0 + 40, 290], [X0 + 4 * W + 3 * G - 40, 290]], pp, { col: rgba(S.col, 0.5), lw: 3, dash: [10, 10], dashOff: -t * 30, head: 0 });
      steps.forEach((s, i) => {
        const p = S.pw(i, s[5], 0.6, 0, back);
        const x = X0 + i * (W + G) + W / 2;
        const on = k === i;
        pop(c, x, 540, p, (a) => {
          E.panel(c, -W / 2, -260, W, 520, { tint: s[4], glow: on ? s[4] : null, glowA: 0.5, a: a * (on ? 1 : 0.7), r: 22 });
          E.dot(c, 0, -250, 30, s[4], a, 16);
          E.txt(c, s[0], 0, -249, { size: 30, w: 800, al: 'center', col: C.bg0, a });
          E.emoji(c, s[1], 0, -140, 64, a);
          E.txt(c, s[2], 0, -50, { size: 30, w: 800, al: 'center', col: s[4], a });
          s[3].forEach((l, j) => E.txt(c, l, 0, 20 + j * 40, { size: 22, w: 600, al: 'center', a }));
        });
      });
      const ps = S.pw(3, '256-bit symmetric', 0.6, 0, back);
      E.chip(c, 960, 860, 'and AES-256 for long-lived data', { col: C.mint, size: 24, a: clamp(ps), s: 0.7 + 0.3 * ps, glow: true });
    },
  };

  // ================================================================ WHERE YOU'LL MEET IT
  SC.meet = {
    head: "Where you'll {meet} it",
    draw(c, S) {
      const t = S.t;
      const items = [
        ['🌐', 'TLS libraries and browsers', 'hybrid X25519 + ML-KEM-768 key exchange, often already on', 0, 'T L S libraries', 'look for X25519MLKEM768'],
        ['🗄️', 'Long-lived secrets', 'medical, legal and financial records, backups, archives', 0, 'long-lived', 'harvest now, decrypt later'],
        ['🗺️', 'Migration planning', 'inventories, library upgrades, room for bigger keys and signatures', 1, 'migration planning', 'kilobytes, not bytes'],
      ];
      items.forEach((it, i) => {
        const p = S.pw(it[3], it[4], 0.6, 0, back);
        if (p <= 0) return;
        const x = 130 + i * 560, y = 240;
        c.save(); c.translate(x + 250, y + 260); c.scale(0.8 + 0.2 * p, 0.8 + 0.2 * p);
        E.panel(c, -250, -260, 500, 520, { tint: C.mint, glow: C.mint, glowA: 0.3, a: clamp(p), r: 22 });
        E.emoji(c, it[0], 0, -170, 64, clamp(p));
        E.txt(c, it[1], 0, -80, { size: 29, w: 800, al: 'center', a: clamp(p) });
        E.para(c, it[2], -210, -30, 420, { size: 22, w: 600, col: C.dim, a: clamp(p), lh: 1.36 });
        const u = ((t + i * 0.7) % 3) / 3;
        cell(c, -210, 110, 420, 76, '', C.mint, clamp(p) * (0.6 + 0.4 * Math.sin(u * Math.PI * 2)), { fillA: 0.1 });
        E.txt(c, it[5], 0, 148, { size: 21, w: 600, col: C.mint, al: 'center', a: clamp(p), mono: true });
        c.restore();
      });
    },
  };

  // ================================================================ RECAP
  SC.recap = {
    head: '{Recap}',
    draw(c, S) {
      const t = S.t;
      qubits(c, t, { a: 0.35, n: 12 });
      const items = [
        ['💥', 'Shor', 'breaks RSA, Diffie–Hellman and elliptic curves (X25519, ECDSA, Ed25519)', C.red, 'Shor breaks'],
        ['🛡️', 'Grover', 'halves symmetric security bits: use AES-256; SHA-256 stays fine', C.gold, 'Grover'],
        ['🔑', 'ML-KEM (FIPS 203)', 'deploy now, in hybrid with X25519, against harvest now, decrypt later', C.cyan, 'Deploy'],
        ['✍️', 'ML-DSA, SLH-DSA (FIPS 204, 205)', 'post-quantum signatures follow; plan for kilobyte sizes', C.violet, 'M L D S A and'],
      ];
      items.forEach((it, i) => {
        const p = back(clamp((t - S.w(0, it[4]) - 0.1) / 0.6));
        if (p <= 0) return;
        const y = 225 + i * 165;
        c.save(); c.translate(960, y + 65); c.scale(0.85 + 0.15 * p, 0.85 + 0.15 * p);
        E.panel(c, -820, -70, 1640, 140, { tint: it[3], glow: it[3], glowA: 0.5, a: clamp(p), r: 22 });
        E.emoji(c, it[0], -740, 0, 56, clamp(p));
        E.txt(c, it[1], -660, -24, { size: 23, w: 800, col: it[3], ls: 3, a: clamp(p) });
        E.txt(c, it[2], -660, 20, { size: 28, w: 700, a: clamp(p) });
        c.restore();
      });
    },
  };

  // ================================================================ FAREWELL: course wrap-up
  SC.farewell = {
    head: 'From Caesar to {post-quantum}',
    draw(c, S) {
      const t = S.t;
      qubits(c, t, { a: 0.3, n: 10 });
      const stops = ['Caesar', 'randomness', 'hashes', 'MACs', 'AES', 'AEAD', 'passwords', 'key exchange', 'RSA', 'signatures', 'TLS', 'keys', 'post-quantum'];
      const cols = [C.cyan, C.blue, C.violet, C.pink, C.orange, C.gold, C.mint];
      const t0 = S.w(0, 'Caesar'), t1 = S.w(0, 'post-quantum', true) + 0.3;
      const u = clamp((t - t0) / Math.max(1, t1 - t0));
      const X0 = 170, X1 = 1750, Y = 420;
      const dim = 1 - 0.5 * S.p(1, 0.6);
      E.arrow(c, [[X0 - 40, Y], [X1 + 40, Y]], S.at(0, 0.8), { col: rgba(C.ink, 0.25), lw: 3, head: 0, a: dim });
      E.arrow(c, [[X0 - 40, Y], [X0 - 40 + (X1 - X0 + 80) * u, Y]], 1, { col: S.col, lw: 4, head: 0, a: dim, glow: true });
      stops.forEach((s, i) => {
        const f = i / (stops.length - 1);
        const x = lerp(X0, X1, f);
        const on = u >= f - 0.001;
        const q = clamp((u - f) * 12 + 1);
        const col = cols[i % cols.length];
        E.dot(c, x, Y, on ? 13 : 8, on ? col : C.faint, (0.5 + 0.5 * q) * dim, on ? 18 : 0);
        const up = i % 2 === 0;
        E.txt(c, String(i + 1), x, up ? Y + 44 : Y - 44, { size: 17, w: 700, col: C.dim, al: 'center', a: dim * (0.4 + 0.6 * q) });
        E.txt(c, s, x, up ? Y - 44 : Y + 44, { size: 22, w: 700, col: on ? col : C.faint, al: 'center', a: dim * (0.4 + 0.6 * q) });
      });
      // beat 1: the lesson
      const lessons = [
        ['vetted primitive', 'vetted primitive', C.cyan],
        ['good library', 'good library', C.violet],
        ['right parameters', 'right parameters', C.gold],
        ['ready to change', 'ready to change', C.pink],
      ];
      lessons.forEach((l, i) => {
        const p = S.pw(1, l[1], 0.6, 0, back);
        pop(c, 330 + i * 420, 660, p, (a) => {
          E.panel(c, -190, -70, 380, 140, { tint: l[2], glow: l[2], glowA: 0.5, a, r: 22 });
          E.txt(c, l[0], 0, 2, { size: 29, w: 800, al: 'center', col: l[2], a });
        });
      });
      const pt = S.pw(1, 'Thanks', 0.8);
      E.txt(c, 'Thanks for watching', 960, 840, { size: 36, w: 800, al: 'center', a: pt, col: C.mint, glow: 18, glowCol: rgba(C.mint, 0.6) });
    },
  };
})();
