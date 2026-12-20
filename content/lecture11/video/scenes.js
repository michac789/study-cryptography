/* Lecture 11 video scenes (Public-Key Crypto I: Key Exchange). Registered with LV.def(11); see tools/video/README.md.
   Each scene: draw(c, S, E). Every frame is a pure function of S.t. */
(function () {
  'use strict';
  const SC = window.LV.def(11);
  const E = window.ENGINE;
  const { C, clamp, lerp, ease, rnd, rgba, mixc } = E;
  const back = ease.back;
  const HEX = '0123456789abcdef';
  const hexStr = (n, seed) => { let s = ''; for (let i = 0; i < n; i++) s += HEX[Math.floor(rnd(i, seed) * 16)]; return s; };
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
  // progressive code reveal over beats: ends = line index where each beat's reveal ends
  function reveal(S, lines, ends, k, d) {
    const lens = lines.map((l) => l.length + 1);
    const upto = (n) => lens.slice(0, n).reduce((s, v) => s + v, 0);
    const prev = k === 0 ? 0 : upto(ends[k - 1]);
    return Math.floor(lerp(prev, upto(ends[k]), clamp((S.t - S.b(k)) / (d || 1.4))));
  }
  // a side note card (kicker in mono + one dim line), popping in
  function note(c, x, y, w, title, line, col, p, on) {
    if (p <= 0) return;
    c.save(); c.translate(x + w / 2, y + 55); c.scale(0.8 + 0.2 * p, 0.8 + 0.2 * p);
    E.panel(c, -w / 2, -60, w, 120, { tint: col, a: clamp(p) * (on ? 1 : 0.55), r: 18 });
    E.txt(c, title, -w / 2 + 28, -18, { size: 22, w: 800, col, a: clamp(p), mono: true });
    E.txt(c, line, -w / 2 + 28, 22, { size: 20, w: 600, col: C.dim, a: clamp(p) });
    c.restore();
  }
  // a person: emoji + name underneath
  function person(c, x, y, em, name, col, a, size = 64) {
    if (a <= 0) return;
    E.emoji(c, em, x, y, size, a);
    E.txt(c, name, x, y + size * 0.75, { size: 22, w: 800, col, al: 'center', a, ls: 2 });
  }
  // a glossy paint blob
  function blob(c, x, y, r, col, a, glow) {
    if (a <= 0) return;
    E.dot(c, x, y, r, col, a, glow ? 26 : 0);
    E.dot(c, x - r * 0.3, y - r * 0.32, r * 0.28, 'rgba(231,229,224,0.35)', a);
  }
  // a pill that pops in with p
  function pop(c, x, y, label, col, p, o = {}) {
    if (p <= 0) return;
    E.chip(c, x, y, label, { col, size: o.size || 22, a: clamp(p) * (o.dim == null ? 1 : o.dim), s: 0.7 + 0.3 * p, mono: o.mono });
  }
  // a floating background of small numbers (texture)
  function drift(c, t, o) {
    const n = o.n || 34, a0 = o.a == null ? 1 : o.a;
    for (let i = 0; i < n; i++) {
      const x = 60 + rnd(i, 3) * (E.W - 120);
      const sp = 14 + rnd(i, 4) * 20;
      const y = 1120 - ((rnd(i, 6) * 1300 + t * sp) % 1300);
      const v = ['5', '23', 'g^a', 'mod p', '8', '19', '2', 'x25519', '32 B', 'g^b'][i % 10];
      const col = i % 3 === 0 ? C.cyan : i % 3 === 1 ? C.orange : C.gold;
      E.txt(c, v, x, y, { size: 18 + Math.floor(rnd(i, 8) * 10), w: 600, mono: true, al: 'center', col, a: a0 * (0.12 + 0.18 * rnd(i, 9)) });
    }
  }

  // ================================================================ TITLE
  SC.title = {
    noHeader: true,
    draw(c, S) {
      const t = S.t;
      drift(c, t, { a: S.at(0, 1.5) });
      const pk = S.at(0.15, 0.8);
      E.txt(c, 'CRYPTOGRAPHY FOR PROGRAMMERS  ·  LECTURE 11', E.W / 2, 228 - (1 - pk) * 10, { size: 24, w: 700, al: 'center', col: C.cyan, ls: 6, a: pk });
      const lines = ['Public-Key Crypto I:', 'Key Exchange'];
      let k = 0;
      lines.forEach((title, li) => {
        const size = li === 0 ? 84 : 112;
        const total = E.measure(c, title, size, 800);
        let x = E.W / 2 - total / 2;
        for (let i = 0; i < title.length; i++, k++) {
          const ch = title[i];
          const w = E.measure(c, ch, size, 800);
          const p = back(clamp((t - 0.3 - k * 0.022) / 0.6));
          const col = mixc(mixc(C.cyan, C.orange, clamp(k / 14)), C.gold, clamp((k - 16) / 14));
          c.save();
          c.translate(x + w / 2, 335 + li * 125 + (1 - p) * 40);
          c.scale(0.6 + 0.4 * p, 0.6 + 0.4 * p);
          E.txt(c, ch, 0, 0, { size, w: 800, al: 'center', col, a: clamp(p), glow: 26, glowCol: rgba(col, 0.6) });
          c.restore();
          x += w;
        }
      });
      c.save();
      const ul = S.at(1.0, 1.2, ease.inOut);
      const g = c.createLinearGradient(E.W / 2 - 520, 0, E.W / 2 + 520, 0);
      g.addColorStop(0, rgba(C.cyan, 0)); g.addColorStop(0.5, rgba(C.orange, 0.9)); g.addColorStop(1, rgba(C.gold, 0));
      c.fillStyle = g; c.fillRect(E.W / 2 - 520 * ul, 548, 1040 * ul, 3);
      c.restore();
      const qs = [
        ['🔑', 'A key both sides share', 'already share', C.cyan],
        ['👥', 'Two strangers', 'strangers', C.orange],
        ['📢', 'Agreed in public', 'in public', C.gold],
      ];
      qs.forEach((q, i) => {
        const p = back(clamp((t - S.w(0, q[2]) + 0.4) / 0.6));
        if (p <= 0) return;
        const x = 390 + i * 570, y = 740;
        c.save(); c.translate(x, y); c.scale(0.7 + 0.3 * p, 0.7 + 0.3 * p);
        E.panel(c, -230, -80, 460, 160, { tint: q[3], glow: q[3], glowA: 0.6, a: clamp(p), r: 24 });
        E.emoji(c, q[0], 0, -28, 52, clamp(p));
        E.txt(c, q[1], 0, 42, { size: 28, w: 700, al: 'center', a: clamp(p) });
        c.restore();
      });
    },
  };

  // ================================================================ THE PROBLEM
  SC.problem = {
    head: 'The {key-distribution} problem',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      const a0 = S.at(0, 0.6);
      // left: Alice and Bob need the same key
      E.panel(c, 100, 220, 720, 620, { tint: S.col, glow: k !== 1 ? S.col : null, glowA: 0.35, a: a0 * (k === 1 ? 0.6 : 1), r: 22 });
      E.txt(c, 'ONE SHARED KEY, BEFORE THE FIRST MESSAGE', 130, 258, { size: 19, w: 800, col: S.col, ls: 3, a: a0 });
      const aL = a0 * (k === 1 ? 0.6 : 1);
      person(c, 230, 380, '👩', 'ALICE', C.cyan, aL);
      person(c, 690, 380, '👨', 'BOB', C.cyan, aL);
      E.node(c, 120, 490, 220, 70, 'AES-GCM', { col: S.col, a: S.pw(0, 'A E S G C M', 0.5) * aL, size: 22, mono: true });
      E.node(c, 580, 490, 220, 70, 'AES-GCM', { col: S.col, a: S.pw(0, 'A E S G C M', 0.5) * aL, size: 22, mono: true });
      // the wire
      c.save(); c.globalAlpha *= aL; c.strokeStyle = rgba(C.ink, 0.35); c.lineWidth = 3; c.setLineDash([10, 8]);
      c.beginPath(); c.moveTo(300, 380); c.lineTo(620, 380); c.stroke(); c.restore();
      // the key and its question mark
      const pq = S.pw(0, 'how did it get there', 0.6, 0, back);
      const bob = Math.sin(t * 3) * 6;
      E.emoji(c, '🔑', 460, 320 + bob, 46, S.pw(0, 'same secret key', 0.5) * aL);
      E.txt(c, '?', 460, 450, { size: 64, w: 800, col: C.gold, al: 'center', a: clamp(pq) * aL, glow: 20, glowCol: rgba(C.gold, 0.6) });
      // beat 2: Eve on the wire
      const pe = S.pw(2, 'eavesdropper', 0.6, 0, back);
      E.emoji(c, '🕵️', 460, 660, 60, clamp(pe));
      E.txt(c, 'EVE READS EVERYTHING', 460, 730, { size: 19, w: 800, col: C.pink, al: 'center', ls: 3, a: clamp(pe) });
      for (let i = 0; i < 3; i++) {
        const u = ((t * 0.5 + i / 3) % 1);
        const x = lerp(300, 620, u);
        E.dot(c, x, 380, 7, C.ink, clamp(pe) * 0.9, 8);
        if (pe > 0) E.arrow(c, [[460, 400], [460, 610]], clamp(pe), { col: C.pink, lw: 2, dash: [6, 6], dashOff: -t * 30, a: 0.6 });
      }
      pop(c, 460, 800, 'agree on a key while Eve listens', C.pink, S.pw(2, 'agree on a key', 0.5, 0, back), { size: 22 });
      // right: the pairwise-keys graph
      const p1 = S.p(1, 0.6);
      const dimR = k === 2 ? 0.5 : 1;
      E.panel(c, 860, 220, 960, 620, { tint: C.blue, glow: k === 1 ? C.blue : null, glowA: 0.35, a: p1 * dimR, r: 22 });
      E.txt(c, 'MEET IN PERSON? ONE KEY PER PAIR', 890, 258, { size: 19, w: 800, col: C.blue, ls: 3, a: p1 * dimR });
      const grow = clamp((t - S.b(1)) / Math.max(1, S.e(1) - S.b(1) - 1.5));
      const n = Math.max(2, Math.round(lerp(2, 12, ease.inOut(grow))));
      const cx = 1120, cy = 540, R = 210;
      const pts = [];
      for (let i = 0; i < n; i++) { const an = -Math.PI / 2 + (i / n) * Math.PI * 2; pts.push([cx + R * Math.cos(an), cy + R * Math.sin(an)]); }
      if (p1 > 0) {
        c.save(); c.globalAlpha *= p1 * dimR; c.strokeStyle = rgba(C.blue, 0.45); c.lineWidth = 1.5;
        for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { c.beginPath(); c.moveTo(pts[i][0], pts[i][1]); c.lineTo(pts[j][0], pts[j][1]); c.stroke(); }
        c.restore();
        pts.forEach((q) => E.dot(c, q[0], q[1], 12, C.cyan, p1 * dimR, 10));
      }
      E.txt(c, n + ' people', 1600, 380, { size: 34, w: 800, col: C.ink, al: 'center', a: p1 * dimR });
      E.txt(c, (n * (n - 1)) / 2 + ' keys', 1600, 440, { size: 34, w: 800, col: C.blue, al: 'center', a: p1 * dimR });
      E.txt(c, 'n(n−1)/2', 1600, 500, { size: 24, w: 600, mono: true, col: C.dim, al: 'center', a: p1 * dimR });
      const pt = S.pw(1, 'half a million', 0.6, 0, back);
      if (pt > 0) {
        c.save(); c.translate(1600, 640); c.scale(0.7 + 0.3 * pt, 0.7 + 0.3 * pt);
        E.panel(c, -190, -80, 380, 160, { tint: C.gold, glow: C.gold, glowA: 0.5, a: clamp(pt) * dimR, r: 18 });
        E.txt(c, '1,000 people', 0, -40, { size: 24, w: 700, al: 'center', col: C.dim, a: clamp(pt) * dimR });
        E.txt(c, '499,500 keys', 0, 12, { size: 40, w: 800, al: 'center', col: C.gold, a: clamp(pt) * dimR });
        E.txt(c, '1000 × 999 / 2', 0, 54, { size: 19, w: 600, mono: true, al: 'center', col: C.dim, a: clamp(pt) * dimR });
        c.restore();
      }
    },
  };

  // ================================================================ PAINT
  const P_COMMON = C.gold, P_A = '#ff4d6d', P_B = '#3d7bff';
  const P_MA = '#ff8a3c', P_MB = '#3ccf7a';
  const P_FINAL = '#9a6a48', P_EVE = '#c9b04a';
  SC.paint = {
    head: 'Diffie–Hellman as {mixing paint}',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 4);
      const a0 = S.at(0, 0.6);
      const XA = 310, XB = 1610, XM = 960;
      const R1 = 320, R2 = 480, R3 = 640, R4 = 800;
      E.panel(c, 100, 215, 420, 670, { tint: C.cyan, a: a0, r: 22 });
      E.panel(c, 1400, 215, 420, 670, { tint: C.cyan, a: a0, r: 22 });
      E.panel(c, 600, 215, 720, 670, { tint: C.pink, a: a0 * 0.8, r: 22, dash: [8, 8] });
      E.txt(c, 'ALICE', XA, 250, { size: 20, w: 800, col: C.cyan, al: 'center', ls: 3, a: a0 });
      E.txt(c, 'BOB', XB, 250, { size: 20, w: 800, col: C.cyan, al: 'center', ls: 3, a: a0 });
      E.txt(c, 'PUBLIC: EVE SEES THIS', XM, 250, { size: 20, w: 800, col: C.pink, al: 'center', ls: 3, a: a0 });
      const p0 = S.p(0, 0.6) * (1 - S.p(1, 0.5));
      E.emoji(c, '🎨', XM, 420, 80, p0);
      E.txt(c, '1976', XM, 540, { size: 60, w: 800, al: 'center', col: S.col, a: S.pw(0, 'nineteen seventy-six', 0.5) * (1 - S.p(1, 0.5)), glow: 16, glowCol: rgba(S.col, 0.5) });
      E.txt(c, 'Diffie and Hellman', XM, 610, { size: 30, w: 700, al: 'center', col: C.ink, a: S.pw(0, 'Diffie and Hellman', 0.5) * (1 - S.p(1, 0.5)) });
      E.txt(c, 'agree on a key in public', XM, 660, { size: 22, w: 600, al: 'center', col: C.dim, a: S.pw(0, 'showed how', 0.5) * (1 - S.p(1, 0.5)) });
      // beat 1: common colour, secrets, mixtures
      const pc = S.pw(1, 'common colour', 0.6, 0, back);
      blob(c, XM, R1, 38 * (0.6 + 0.4 * clamp(pc)), P_COMMON, clamp(pc), true);
      E.txt(c, 'common', XM, R1 + 60, { size: 19, w: 600, col: C.dim, al: 'center', a: clamp(pc) });
      const ps = S.pw(1, 'secret colour', 0.6, 0, back);
      [[XA, P_A], [XB, P_B]].forEach(([x, col]) => {
        blob(c, x - 70, R1, 30, P_COMMON, clamp(pc));
        E.txt(c, '+', x, R1, { size: 34, w: 800, al: 'center', col: C.dim, a: clamp(ps) });
        blob(c, x + 70, R1, 30, col, clamp(ps), true);
        E.txt(c, 'secret', x + 70, R1 + 50, { size: 18, w: 700, col, al: 'center', a: clamp(ps) });
        E.emoji(c, '🔒', x + 110, R1 - 30, 24, clamp(ps));
      });
      const pm = S.pw(1, 'sends the mixture', 0.6, 0, back);
      blob(c, XA, R2, 36, P_MA, clamp(pm), true);
      blob(c, XB, R2, 36, P_MB, clamp(pm), true);
      E.arrow(c, [[XA, R1 + 34], [XA, R2 - 42]], clamp(pm), { col: C.dim, lw: 2 });
      E.arrow(c, [[XB, R1 + 34], [XB, R2 - 42]], clamp(pm), { col: C.dim, lw: 2 });
      // travel: each mixture crosses the public area to the other side
      const tr = clamp((t - S.w(1, 'sends the mixture') - 0.4) / 2.0);
      const pathA = [[XA, R2], [XM - 100, R2], [XB - 70, R3]];
      const pathB = [[XB, R2], [XM + 100, R2], [XA - 70, R3]];
      if (tr > 0) {
        const ua = E.pointAt(pathA, ease.inOut(tr)), ub = E.pointAt(pathB, ease.inOut(tr));
        E.arrow(c, pathA, tr, { col: rgba(P_MA, 0.8), lw: 2, dash: [8, 8], a: 0.5 });
        E.arrow(c, pathB, tr, { col: rgba(P_MB, 0.8), lw: 2, dash: [8, 8], a: 0.5 });
        if (tr < 1) { blob(c, ua[0], ua[1], 28, P_MA, 1, true); blob(c, ub[0], ub[1], 28, P_MB, 1, true); }
        const copy = clamp(tr * 3 - 0.8);
        blob(c, XM - 100, R2, 30, P_MA, copy);
        blob(c, XM + 100, R2, 30, P_MB, copy);
        E.txt(c, "Alice's mix", XM - 100, R2 + 52, { size: 18, w: 600, col: C.dim, al: 'center', a: copy });
        E.txt(c, "Bob's mix", XM + 100, R2 + 52, { size: 18, w: 600, col: C.dim, al: 'center', a: copy });
        blob(c, XB - 70, R3, 30, P_MA, clamp(tr * 5 - 4));
        blob(c, XA - 70, R3, 30, P_MB, clamp(tr * 5 - 4));
      }
      // beat 2: add own secret again -> same final colour
      const po = S.pw(2, 'adds their own', 0.6, 0, back);
      [[XA, P_A], [XB, P_B]].forEach(([x, col]) => {
        E.txt(c, '+', x, R3, { size: 34, w: 800, al: 'center', col: C.dim, a: clamp(po) });
        blob(c, x + 70, R3, 30, col, clamp(po), true);
      });
      const pf = S.pw(2, 'same final', 0.7, 0, back);
      [XA, XB].forEach((x) => {
        E.arrow(c, [[x, R3 + 34], [x, R4 - 46]], clamp(pf), { col: C.dim, lw: 2 });
        blob(c, x, R4, 42 * (0.6 + 0.4 * clamp(pf)), P_FINAL, clamp(pf), true);
        E.check(c, x + 80, R4, 22, C.mint, clamp(pf), clamp(pf));
      });
      E.txt(c, 'same colour', XA - 110, R4, { size: 18, w: 700, col: C.mint, al: 'center', a: clamp(pf) });
      E.txt(c, 'same colour', XB - 110, R4, { size: 18, w: 700, col: C.mint, al: 'center', a: clamp(pf) });
      // beat 3: Eve
      const pe = S.p(3, 0.6, 0, back);
      if (pe > 0) {
        E.emoji(c, '🕵️', XM - 230, 720, 56, clamp(pe));
        const pu = S.pw(3, 'un-mixing', 0.7, 0, back);
        blob(c, XM - 60, 700, 34, P_EVE, clamp(pu));
        E.txt(c, 'her best mix', XM - 60, 752, { size: 18, w: 600, col: C.dim, al: 'center', a: clamp(pu) });
        E.txt(c, '≠', XM + 40, 700, { size: 48, w: 800, al: 'center', col: C.red, a: clamp(pu) });
        blob(c, XM + 140, 700, 34, P_FINAL, clamp(pu));
        E.txt(c, 'final', XM + 140, 752, { size: 18, w: 600, col: C.dim, al: 'center', a: clamp(pu) });
        pop(c, XM, 830, "un-mixing is hard: Eve can't get the final colour", C.pink, S.pw(3, "can't make", 0.5, 0, back), { size: 20 });
      }
    },
  };

  // ================================================================ NUMBERS
  SC.numbers = {
    head: 'Diffie–Hellman with {small numbers}',
    draw(c, S) {
      const k = cur(S, 5);
      const a0 = S.at(0, 0.6);
      const XA = 360, XB = 1560, XM = 960;
      const dimTop = k === 4 ? 0.6 : 1;
      E.panel(c, 100, 215, 520, 520, { tint: C.cyan, glow: k === 1 || k === 3 ? C.cyan : null, glowA: 0.3, a: a0 * dimTop, r: 22 });
      E.panel(c, 1300, 215, 520, 520, { tint: C.cyan, glow: k === 2 || k === 3 ? C.cyan : null, glowA: 0.3, a: a0 * dimTop, r: 22 });
      E.panel(c, 680, 215, 560, 520, { tint: C.pink, a: a0 * 0.8 * dimTop, r: 22, dash: [8, 8] });
      E.txt(c, 'ALICE', XA, 250, { size: 20, w: 800, col: C.cyan, al: 'center', ls: 3, a: a0 * dimTop });
      E.txt(c, 'BOB', XB, 250, { size: 20, w: 800, col: C.cyan, al: 'center', ls: 3, a: a0 * dimTop });
      E.txt(c, 'PUBLIC', XM, 250, { size: 20, w: 800, col: C.pink, al: 'center', ls: 3, a: a0 * dimTop });
      // beat 0: p and g
      const pp = S.pw(0, 'p equals 23', 0.5, 0, back), pg = S.pw(0, 'g equals 5', 0.5, 0, back);
      pop(c, XM - 120, 315, 'p = 23', S.col, pp, { size: 30, mono: true, dim: dimTop });
      pop(c, XM + 120, 315, 'g = 5', S.col, pg, { size: 30, mono: true, dim: dimTop });
      E.txt(c, 'prime', XM - 120, 365, { size: 18, w: 600, col: C.dim, al: 'center', a: clamp(pp) * dimTop });
      E.txt(c, 'generator', XM + 120, 365, { size: 18, w: 600, col: C.dim, al: 'center', a: clamp(pg) * dimTop });
      // Alice's side
      const side = (x, sec, secName, pubName, pubExp, pubVal, kb, other, otherName) => {
        const qs = kb === 1 ? S.pw(1, 'secret', 0.5, 0, back) : S.pw(2, 'b equals 15', 0.5, 0, back);
        pop(c, x, 320, secName + ' = ' + sec, C.red, qs, { size: 28, mono: true, dim: dimTop });
        E.emoji(c, '🔒', x + 125, 320, 26, clamp(qs) * dimTop);
        E.txt(c, 'private: never sent', x, 365, { size: 18, w: 600, col: C.dim, al: 'center', a: clamp(qs) * dimTop });
        const q2 = S.pw(kb, 'to the', 0.6);
        E.txt(c, pubName + ' = 5^' + pubExp + ' mod 23', x, 430, { size: 28, w: 700, mono: true, al: 'center', col: C.ink, a: q2 * dimTop });
        const q3 = S.pw(kb, 'which is', 0.5, 0, back);
        E.txt(c, '= ' + pubVal, x, 490, { size: 46, w: 800, mono: true, al: 'center', col: C.gold, a: clamp(q3) * dimTop, glow: 14, glowCol: rgba(C.gold, 0.6) });
        // beat 3: shared secret
        const q4 = S.pw(3, otherName, 0.6);
        E.txt(c, 's = ' + other + '^' + sec + ' mod 23', x, 590, { size: 28, w: 700, mono: true, al: 'center', col: C.ink, a: q4 * dimTop });
        const q5 = S.pw(3, 'Both get 2', 0.6, 0, back);
        E.txt(c, '= 2', x, 660, { size: 54, w: 800, mono: true, al: 'center', col: C.mint, a: clamp(q5) * dimTop, glow: 20, glowCol: rgba(C.mint, 0.6) });
        E.check(c, x + 110, 660, 22, C.mint, clamp(q5), clamp(q5) * dimTop);
      };
      side(XA, 6, 'a', 'A', 6, 8, 1, 19, 'Alice computes');
      side(XB, 15, 'b', 'B', 15, 19, 2, 8, 'Bob computes');
      // the values on the wire
      const wA = clamp((S.t - S.w(1, 'which is') - 0.4) / 1.2);
      const wB = clamp((S.t - S.w(2, 'which is') - 0.4) / 1.2);
      if (wA > 0) {
        E.arrow(c, [[620, 470], [1300, 470]], ease.inOut(wA), { col: C.gold, lw: 3, a: dimTop });
        const u = E.pointAt([[620, 470], [1300, 470]], ease.inOut(wA));
        pop(c, wA < 1 ? u[0] : XM, 445, 'A = 8', C.gold, 1, { size: 24, mono: true, dim: dimTop });
      }
      if (wB > 0) {
        E.arrow(c, [[1300, 540], [620, 540]], ease.inOut(wB), { col: C.gold, lw: 3, a: dimTop });
        const u = E.pointAt([[1300, 540], [620, 540]], ease.inOut(wB));
        pop(c, wB < 1 ? u[0] : XM, 565, 'B = 19', C.gold, 1, { size: 24, mono: true, dim: dimTop });
      }
      E.txt(c, 'Eve sees: 23, 5, 8, 19', XM, 670, { size: 22, w: 700, col: C.pink, al: 'center', a: clamp(wB * 2 - 1) * dimTop });
      // beat 4: why it works
      const pw = S.p(4, 0.6, 0, back);
      if (pw > 0) {
        c.save(); c.translate(960, 815); c.scale(0.8 + 0.2 * pw, 0.8 + 0.2 * pw);
        E.panel(c, -760, -60, 1520, 120, { tint: C.mint, glow: C.mint, glowA: 0.5, a: clamp(pw), r: 20 });
        E.txt(c, '(5^6)^15  =  (5^15)^6  =  5^(6×15)  =  5^90  ≡  2   (mod 23)', 0, 0, { size: 32, w: 700, mono: true, al: 'center', col: C.ink, a: clamp(pw) });
        c.restore();
      }
    },
  };

  // ================================================================ DISCRETE LOG
  const POW5 = [5, 2, 10, 4, 20, 8, 17, 16, 11, 9, 22, 18, 21, 13, 19, 3, 15, 6, 7, 12, 14, 1];
  SC.dlog = {
    head: 'The {discrete logarithm} keeps it safe',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 4);
      const a0 = S.at(0, 0.6);
      const dimT = k === 3 ? 0.55 : 1;
      // left: Eve's problem
      E.panel(c, 100, 215, 560, 470, { tint: C.pink, glow: k === 0 ? C.pink : null, glowA: 0.35, a: a0 * dimT, r: 22 });
      E.txt(c, "EVE'S PROBLEM", 130, 252, { size: 19, w: 800, col: C.pink, ls: 3, a: a0 * dimT });
      E.emoji(c, '🕵️', 170, 320, 48, a0 * dimT);
      E.txt(c, 'knows p = 23, g = 5, A = 8, B = 19', 215, 320, { size: 22, w: 600, mono: true, col: C.dim, a: a0 * dimT });
      const pq = S.pw(0, 'which power', 0.6, 0, back);
      E.txt(c, '5^a mod 23 = 8', 380, 420, { size: 42, w: 800, mono: true, al: 'center', col: C.ink, a: clamp(pq) * dimT });
      E.txt(c, 'a = ?', 380, 490, { size: 36, w: 800, mono: true, al: 'center', col: C.gold, a: clamp(pq) * dimT * (1 - S.p(1, 0.3, 1.8)) });
      const pn = S.pw(1, 'discrete logarithm', 0.5, 0, back);
      pop(c, 380, 610, 'the discrete logarithm problem', C.pink, pn, { size: 22, dim: dimT });
      // right: the scatter plot of 5^x mod 23
      const p1 = S.p(1, 0.6);
      const X0 = 770, Y0 = 640, W = 1000, H = 360;
      E.panel(c, 700, 215, 1120, 470, { tint: S.col, glow: k === 1 ? S.col : null, glowA: 0.35, a: p1 * dimT, r: 22 });
      E.txt(c, 'x → 5^x mod 23', 730, 252, { size: 22, w: 700, mono: true, col: S.col, a: p1 * dimT });
      if (p1 > 0) {
        c.save(); c.globalAlpha *= p1 * dimT; c.strokeStyle = rgba(C.ink, 0.3); c.lineWidth = 1.5;
        c.beginPath(); c.moveTo(X0, Y0 - H - 10); c.lineTo(X0, Y0); c.lineTo(X0 + W, Y0); c.stroke(); c.restore();
        E.txt(c, 'x', X0 + W + 18, Y0, { size: 20, w: 700, mono: true, col: C.dim, a: p1 * dimT });
      }
      const scan = clamp((t - S.w(1, 'no pattern')) / 3.0);
      const shown = Math.floor(scan * 22);
      for (let i = 0; i < 22; i++) {
        const x = X0 + 20 + (i / 21) * (W - 40);
        const y = Y0 - 10 - ((POW5[i] - 1) / 21) * (H - 30);
        if (i < shown) {
          const hot = i === 5;
          E.dot(c, x, y, hot ? 11 : 8, hot ? C.gold : S.col, p1 * dimT, hot ? 16 : 6);
          if (i % 3 === 2 || hot) E.txt(c, String(i + 1), x, Y0 + 22, { size: 16, w: 600, mono: true, col: C.dim, al: 'center', a: p1 * dimT });
          if (hot) E.txt(c, '5^6 = 8', x, y - 30, { size: 20, w: 800, mono: true, col: C.gold, al: 'center', a: p1 * dimT });
        }
        if (i === shown && scan < 1 && scan > 0) cell(c, x - 14, Y0 - H, 28, H, '', C.gold, 0.6 * dimT, { fillA: 0.08 });
      }
      // found it
      const pfnd = clamp((t - S.w(1, 'no pattern') - 3.0 * 6 / 22) / 0.4);
      E.txt(c, 'a = 6', 380, 490, { size: 36, w: 800, mono: true, al: 'center', col: C.mint, a: pfnd * dimT * (S.t > S.b(1) ? 1 : 0) });
      // beat 2: scale
      const p2 = S.p(2, 0.6, 0, back);
      const sz = [
        ['p = 23', 'at most 22 tries: instant', C.gold, 'takes a moment'],
        ['p of 2048+ bits', 'no known method in practical time', C.mint, '2048 bits'],
      ];
      sz.forEach((z, i) => {
        const q = S.pw(2, z[3], 0.5, 0, back);
        if (q <= 0) return;
        const x = 100 + i * 530;
        c.save(); c.globalAlpha *= clamp(q) * dimT;
        E.panel(c, x, 715, 500, 150, { tint: z[2], a: 1, r: 18 });
        E.txt(c, z[0], x + 30, 760, { size: 28, w: 800, mono: true, col: z[2] });
        E.txt(c, z[1], x + 30, 815, { size: 22, w: 600, col: C.dim });
        c.restore();
      });
      // beat 3: the one-way step
      const p3 = S.p(3, 0.6, 0, back);
      if (p3 > 0) {
        c.save(); c.translate(1500, 790); c.scale(0.8 + 0.2 * p3, 0.8 + 0.2 * p3);
        E.panel(c, -310, -85, 620, 170, { tint: C.orange, glow: C.orange, glowA: 0.6, a: clamp(p3), r: 20 });
        E.txt(c, 'a  →  5^a mod p', -280, -38, { size: 26, w: 700, mono: true, col: C.ink, a: clamp(p3) });
        E.txt(c, 'fast', 250, -38, { size: 24, w: 800, al: 'right', col: C.mint, a: clamp(p3) });
        const pb = S.pw(3, 'backward', 0.5);
        E.txt(c, '5^a mod p  →  a', -280, 38, { size: 26, w: 700, mono: true, col: C.ink, a: pb });
        E.txt(c, 'infeasible', 250, 38, { size: 24, w: 800, al: 'right', col: C.red, a: pb });
        c.restore();
      }
    },
  };

  // ================================================================ MAN IN THE MIDDLE
  SC.mitm = {
    head: 'The {man in the middle}',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 4);
      const a0 = S.at(0, 0.6);
      const XA = 260, XB = 1660, XM = 960, YP = 320, YW = 520;
      person(c, XA, YP, '👩', 'ALICE', C.cyan, a0);
      person(c, XB, YP, '👨', 'BOB', C.cyan, a0);
      const pmal = S.pw(1, 'Mallory', 0.6, 0, back);
      // beat 0: a direct line with a question
      const direct = a0 * (1 - clamp(pmal));
      if (direct > 0) {
        E.arrow(c, [[XA + 80, YW], [XB - 80, YW]], 1, { col: C.ink, lw: 3, a: direct * 0.6, head: false });
        pop(c, XM, YW - 50, 'who is on the other end?', C.gold, S.pw(0, 'who is on', 0.5, 0, back) * direct, { size: 24 });
      }
      // Mallory
      if (pmal > 0) {
        c.save(); c.translate(XM, YP); c.scale(0.6 + 0.4 * pmal, 0.6 + 0.4 * pmal);
        person(c, 0, 0, '🦹', 'MALLORY', S.col, clamp(pmal), 72);
        c.restore();
        pop(c, XM, 430, 'secret m = 3', C.red, S.pw(1, 'her own secret', 0.5, 0, back), { size: 20, mono: true });
      }
      // swapped values
      const sw = clamp((t - S.w(1, 'swaps') ) / 1.6);
      const dimW = k >= 3 ? 0.4 : 1;
      if (sw > 0) {
        const lane = (x0, x1, y, lab, col, u) => {
          const pts = [[x0, y], [x1, y]];
          E.arrow(c, pts, ease.inOut(u), { col, lw: 2.5, a: dimW });
          const q = E.pointAt(pts, ease.inOut(u));
          E.chip(c, u < 1 ? q[0] : (x0 + x1) / 2, y - 26, lab, { col, size: 19, mono: true, a: dimW });
        };
        lane(XA + 80, XM - 90, YW - 20, 'A = 8', C.gold, clamp(sw * 2));
        lane(XM + 90, XB - 80, YW - 20, 'M = 10', C.pink, clamp(sw * 2 - 1));
        lane(XB - 80, XM + 90, YW + 40, 'B = 19', C.gold, clamp(sw * 2));
        lane(XM - 90, XA + 80, YW + 40, 'M = 10', C.pink, clamp(sw * 2 - 1));
      }
      // beat 2: the two keys
      const kA = S.pw(2, 'Alice shares', 0.6, 0, back), kB = S.pw(2, 'Bob shares', 0.6, 0, back);
      const keyBox = (x, y, l1, l2, col, p) => {
        if (p <= 0) return;
        c.save(); c.translate(x, y); c.scale(0.8 + 0.2 * p, 0.8 + 0.2 * p);
        E.panel(c, -200, -55, 400, 110, { tint: col, glow: k === 2 ? col : null, glowA: 0.5, a: clamp(p), r: 18 });
        E.txt(c, l1, 0, -18, { size: 21, w: 600, mono: true, al: 'center', col: C.dim, a: clamp(p) });
        E.txt(c, l2, 0, 22, { size: 28, w: 800, mono: true, al: 'center', col, a: clamp(p) });
        c.restore();
      };
      keyBox(XA, 700, '10^6 mod 23', 'key = 6', C.cyan, kA);
      keyBox(XM - 210, 700, 'with Alice: 8^3 mod 23', 'key = 6', C.cyan, kA);
      keyBox(XM + 210, 700, 'with Bob: 19^3 mod 23', 'key = 5', C.blue, kB);
      keyBox(XB, 700, '10^15 mod 23', 'key = 5', C.blue, kB);
      pop(c, XM, 790, 'Alice and Bob share no key with each other', C.red, S.pw(2, 'Neither shares', 0.5, 0, back) * (1 - S.p(3, 0.4)), { size: 22 });
      // beat 3: relaying messages
      const p3 = S.p(3, 0.5);
      if (p3 > 0) {
        const u = (S.t - S.b(3)) % 3 / 3;
        const x = u < 0.5 ? lerp(XA + 80, XM - 90, u * 2) : lerp(XM + 90, XB - 80, (u - 0.5) * 2);
        E.emoji(c, '✉️', x, YW + 10, 40, p3);
        const peek = clamp(1 - Math.abs(u - 0.5) * 8);
        E.emoji(c, '👀', XM, YW + 10, 40, p3 * peek);
        E.txt(c, 'decrypt · read · re-encrypt · forward', XM, 615, { size: 20, w: 700, col: S.col, al: 'center', a: p3 });
        const pp = S.pw(3, 'passive eavesdropper', 0.5, 0, back);
        const pa = S.pw(3, 'active attacker', 0.5, 0, back);
        pop(c, XM - 300, 820, 'passive eavesdropper: beaten', C.mint, pp, { size: 24 });
        pop(c, XM + 300, 820, 'active attacker: wins', C.red, pa, { size: 24 });
      }
    },
  };

  // ================================================================ AUTHENTICATE
  SC.auth = {
    head: 'Key exchange must be {authenticated}',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 4);
      const a0 = S.at(0, 0.6);
      // beat 0: the question for every public value
      const p0 = S.p(0, 0.6, 0, back);
      if (p0 > 0) {
        c.save(); c.globalAlpha *= clamp(p0) * (k >= 1 ? 0.7 : 1);
        E.panel(c, 300, 220, 1320, 110, { tint: S.col, glow: k === 0 ? S.col : null, glowA: 0.4, a: 1, r: 20 });
        E.chip(c, 520, 275, 'B = 19', { col: C.gold, size: 26, mono: true });
        E.txt(c, '→', 650, 275, { size: 34, w: 800, col: C.dim, al: 'center' });
        E.txt(c, 'did this really come from Bob?', 1060, 275, { size: 32, w: 700, col: C.ink, al: 'center' });
        c.restore();
      }
      void a0;
      const cards = [
        { x: 110, em: '🖥️', title: 'SSH: remember the key', col: C.cyan, k: 1, w: 'remembers' },
        { x: 690, em: '💬', title: 'Messengers: compare', col: C.gold, k: 2, w: 'safety numbers' },
        { x: 1270, em: '🏛️', title: 'Web: a trusted party', col: C.mint, k: 2, w: 'trusted third party' },
      ];
      cards.forEach((cd, i) => {
        const p = S.pw(cd.k, cd.w, 0.6, 0, back);
        if (p <= 0) return;
        const on = k === cd.k;
        c.save(); c.translate(cd.x + 270, 590); c.scale(0.8 + 0.2 * p, 0.8 + 0.2 * p);
        c.globalAlpha *= clamp(p) * (k === 3 ? 0.6 : 1);
        E.panel(c, -270, -220, 540, 440, { tint: cd.col, glow: on ? cd.col : null, glowA: 0.5, a: 1, r: 22 });
        E.emoji(c, cd.em, -200, -170, 44, 1);
        E.txt(c, cd.title, -160, -170, { size: 26, w: 800, col: cd.col });
        if (i === 0) {
          E.txt(c, 'first connect: save the key', -235, -100, { size: 20, w: 600, col: C.dim });
          cell(c, -240, -75, 480, 44, 'known_hosts: SHA256:Xk3f…q9', C.cyan, 1, { size: 17, fillA: 0.08 });
          E.txt(c, 'later: compare every time', -235, -2, { size: 20, w: 600, col: C.dim });
          const warn = S.pw(1, 'warns loudly', 0.5, 0, back);
          const fl = 0.75 + 0.25 * Math.sin(t * 8);
          cell(c, -240, 25, 480, 120, '', C.red, clamp(warn) * fl, { fillA: 0.18, glow: 0.8 });
          E.txt(c, 'WARNING: REMOTE HOST', 0, 62, { size: 20, w: 800, mono: true, col: C.ink, al: 'center', a: clamp(warn) });
          E.txt(c, 'IDENTIFICATION HAS CHANGED!', 0, 98, { size: 20, w: 800, mono: true, col: C.ink, al: 'center', a: clamp(warn) });
          E.txt(c, 'a new key = maybe a man in the middle', 0, 180, { size: 19, w: 600, col: C.dim, al: 'center', a: clamp(warn) });
        } else if (i === 1) {
          ['👩', '👨'].forEach((em, j) => {
            const x = -120 + j * 240;
            E.panel(c, x - 100, -110, 200, 260, { tint: C.gold, a: 0.8, r: 22 });
            E.emoji(c, em, x, -75, 36, 1);
            ['37291 84620', '05517 99123', '61840 27365'].forEach((row, r) => E.txt(c, row, x, -15 + r * 40, { size: 18, w: 600, mono: true, col: C.ink, al: 'center' }));
          });
          E.txt(c, '=', 0, 25, { size: 40, w: 800, col: C.mint, al: 'center' });
          E.txt(c, 'same numbers = same keys, no Mallory', 0, 180, { size: 19, w: 600, col: C.dim, al: 'center' });
        } else {
          E.node(c, -230, -110, 200, 90, 'trusted party', { col: C.mint, size: 20, icon: '🏛️' });
          E.node(c, 30, -110, 200, 90, 'server', { col: C.mint, size: 20, icon: '🖥️' });
          E.arrow(c, [[-25, -65], [25, -65]], 1, { col: C.mint, lw: 3 });
          E.txt(c, '"this key is', 0, 10, { size: 22, w: 600, col: C.ink, al: 'center' });
          E.txt(c, 'example.com\'s"', 0, 45, { size: 22, w: 600, col: C.ink, al: 'center' });
          E.txt(c, 'your browser trusts the party,', 0, 120, { size: 19, w: 600, col: C.dim, al: 'center' });
          E.txt(c, 'so it can trust the key', 0, 150, { size: 19, w: 600, col: C.dim, al: 'center' });
          E.check(c, 0, 190, 18, C.mint, 1, 1);
        }
        c.restore();
      });
      pop(c, 960, 870, 'unauthenticated Diffie–Hellman only stops eavesdroppers', C.red, S.p(3, 0.6, 0, back), { size: 24 });
    },
  };

  // ================================================================ ELLIPTIC CURVES
  // y^2 = x^3 - x + 1 drawn in a box
  const CX0 = 130, CY0 = 250, CW = 720, CH = 560;
  const cmap = (x, y) => [CX0 + ((x + 1.6) / 4.0) * CW, CY0 + CH / 2 - (y / 3.4) * (CH / 2)];
  const cy2 = (x) => x * x * x - x + 1;
  SC.curves = {
    head: '{Elliptic curves}: the same trick, smaller keys',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 4);
      const a0 = S.at(0, 0.6);
      // right: key sizes (beat 0 and 2)
      const pb0 = S.p(0, 0.6);
      E.panel(c, 920, 215, 900, 470, { tint: S.col, glow: k === 0 || k === 2 ? S.col : null, glowA: 0.35, a: pb0, r: 22 });
      E.txt(c, 'KEY SIZE FOR ABOUT 128-BIT SECURITY', 950, 252, { size: 19, w: 800, col: S.col, ls: 3, a: pb0 });
      const g1 = clamp((t - S.w(0, '3072 bits')) / 1.2);
      E.txt(c, 'Diffie–Hellman mod a prime', 960, 320, { size: 24, w: 700, col: C.ink, a: pb0 });
      cell(c, 960, 350, 820 * ease.out(g1), 46, '', C.orange, pb0 * (g1 > 0 ? 1 : 0), { fillA: 0.45, r: 10 });
      E.txt(c, '3072 bits', 1770, 373, { size: 24, w: 800, mono: true, al: 'right', col: C.ink, a: clamp(g1 * 2 - 1) });
      const g2 = clamp((t - S.w(2, '256 bit key')) / 0.8);
      E.txt(c, 'Elliptic curve (X25519)', 960, 450, { size: 24, w: 700, col: C.ink, a: S.p(2, 0.5) });
      cell(c, 960, 480, (820 * 256 / 3072) * ease.out(g2), 46, '', C.gold, g2 > 0 ? 1 : 0, { fillA: 0.7, r: 10, glow: 0.6 });
      E.txt(c, '256 bits', 1050, 503, { size: 24, w: 800, mono: true, col: C.ink, a: g2 });
      E.txt(c, '12× smaller keys, much faster math', 1370, 610, { size: 24, w: 700, col: C.gold, al: 'center', a: S.pw(2, 'far less work', 0.5) });
      // left: the curve
      const p1 = S.p(1, 0.6);
      E.panel(c, 100, 215, 780, 620, { tint: C.blue, glow: k === 1 ? C.blue : null, glowA: 0.35, a: p1, r: 22 });
      E.txt(c, 'y² = x³ − x + 1', 130, 252, { size: 22, w: 700, mono: true, col: C.blue, a: p1 });
      if (p1 > 0) {
        c.save(); c.globalAlpha *= p1; c.strokeStyle = rgba(C.ink, 0.18); c.lineWidth = 1;
        const [ax0, ay] = cmap(-1.6, 0), [ax1] = cmap(2.4, 0), [axx, ayy0] = cmap(0, 3.3), [, ayy1] = cmap(0, -3.3);
        c.beginPath(); c.moveTo(ax0, ay); c.lineTo(ax1, ay); c.moveTo(axx, ayy0); c.lineTo(axx, ayy1); c.stroke();
        c.strokeStyle = C.blue; c.lineWidth = 3.5; c.shadowColor = rgba(C.blue, 0.7); c.shadowBlur = 12;
        const draw = (sgn) => {
          c.beginPath(); let started = false;
          for (let i = 0; i <= 400; i++) {
            const x = -1.3247 + (i / 400) * (2.15 + 1.3247);
            const v = cy2(x); if (v < 0) continue;
            const q = cmap(x, sgn * Math.sqrt(v));
            if (!started) { c.moveTo(q[0], q[1]); started = true; } else c.lineTo(q[0], q[1]);
          }
          c.stroke();
        };
        draw(1); draw(-1);
        c.restore();
      }
      // hopping points P, 2P, 3P ...
      const hop = clamp((t - S.w(1, 'Adding a point')) / 3.5);
      const nH = Math.floor(hop * 7);
      const ptsX = [0.0, 1.62, -1.05, 0.62, 1.95, -0.4, 1.2];
      const labels = ['P', '2P', '3P', '4P', '5P', '6P', 'nP'];
      let prev = null;
      for (let i = 0; i <= Math.min(nH, 6); i++) {
        if (hop <= 0) break;
        const x = ptsX[i];
        const sgn = rnd(i, 21) > 0.5 ? 1 : -1;
        const q = cmap(x, sgn * Math.sqrt(cy2(x)));
        const last = i === Math.min(nH, 6);
        if (prev) E.arrow(c, [prev, q], 1, { col: C.gold, lw: 1.5, dash: [5, 6], a: 0.45 });
        E.dot(c, q[0], q[1], last ? 11 : 8, last ? C.gold : C.ink, p1, last ? 16 : 0);
        E.txt(c, labels[i], q[0] + 16, q[1] - 22, { size: 20, w: 800, mono: true, col: last ? C.gold : C.dim, a: p1 });
        prev = q;
      }
      const ph = S.pw(1, 'finding how many', 0.5, 0, back);
      pop(c, 300, 790, 'n × P: fast', C.mint, S.pw(1, 'is fast', 0.5, 0, back), { size: 22, mono: true });
      pop(c, 640, 790, 'nP → n: hard', C.red, ph, { size: 22, mono: true });
      // beat 3: take-away
      const p3 = S.p(3, 0.6, 0, back);
      pop(c, 1370, 780, 'no maths needed: pick a good, standard curve', C.gold, p3, { size: 24 });
    },
  };

  // ================================================================ X25519
  SC.x25519 = {
    head: '{X25519}: the default key exchange',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      const p0 = S.p(0, 0.7, 0, back);
      if (p0 > 0) {
        c.save(); c.translate(960, 300); c.scale(0.7 + 0.3 * p0, 0.7 + 0.3 * p0);
        E.txt(c, 'X25519', 0, 0, { size: 96, w: 800, al: 'center', col: S.col, a: clamp(p0), glow: 30, glowCol: rgba(S.col, 0.6) });
        c.restore();
      }
      E.txt(c, 'Diffie–Hellman on Curve25519', 960, 380, { size: 28, w: 600, al: 'center', col: C.ink, a: S.pw(0, 'Diffie Hellman on', 0.5) });
      pop(c, 960, 432, 'RFC 7748', S.col, S.pw(0, 'R F C', 0.5, 0, back), { size: 22, mono: true });
      // beat 1: 32-byte keys
      const p1 = S.p(1, 0.6);
      const rows = [['private key', 51, C.red, '🔒'], ['public key', 52, C.mint, '📢']];
      rows.forEach((r, i) => {
        const y = 520 + i * 75;
        const q = S.pw(1, 'Private and public', 0.5, 0.25 * i);
        E.emoji(c, r[3], 230, y, 30, q * p1);
        E.txt(c, r[0], 265, y, { size: 22, w: 700, col: r[2], a: q * p1 });
        const n = Math.floor(64 * clamp((t - S.b(1) - 0.3 * i) / 1.2));
        E.txt(c, hexStr(n, r[1]), 450, y, { size: 22, w: 600, mono: true, col: C.ink, a: q * p1 });
        E.txt(c, '32 bytes', 1730, y, { size: 22, w: 800, col: C.gold, al: 'right', a: q * p1 * (n >= 64 ? 1 : 0) });
      });
      pop(c, 960, 668, 'fast: an exchange takes well under a millisecond', C.mint, S.pw(1, "it's fast", 0.5, 0, back), { size: 22 });
      // beat 2: hard to get wrong
      const facts = [
        ['⏱️', 'constant time', 'no secret-dependent branches', 'constant-time'],
        ['✅', 'any 32 bytes', 'is a valid public key', '32-byte string'],
        ['🧯', 'no on-curve check', 'nothing to forget', 'public key, so'],
      ];
      facts.forEach((f, i) => {
        const q = S.pw(2, f[3], 0.5, 0, back);
        if (q <= 0) return;
        const x = 250 + i * 710 - (i === 2 ? 0 : 0);
        const cx = 360 + i * 600;
        c.save(); c.translate(cx, 802); c.scale(0.8 + 0.2 * q, 0.8 + 0.2 * q);
        E.panel(c, -270, -75, 540, 150, { tint: S.col, glow: S.col, glowA: 0.4, a: clamp(q), r: 20 });
        E.emoji(c, f[0], -210, -20, 36, clamp(q));
        E.txt(c, f[1], -170, -20, { size: 28, w: 800, col: S.col, a: clamp(q) });
        E.txt(c, f[2], -170, 26, { size: 21, w: 600, col: C.dim, a: clamp(q) });
        c.restore();
        void x;
      });
      void k;
    },
  };

  // ================================================================ JAVA
  const JV = [
    'KeyPairGenerator kpg = KeyPairGenerator.getInstance("X25519");',
    'KeyPair mine = kpg.generateKeyPair();           // fresh for this session',
    'byte[] toSend = mine.getPublic().getEncoded();  // 44 bytes: X.509 header + key',
    '',
    'PublicKey theirs = KeyFactory.getInstance("X25519")',
    '        .generatePublic(new X509EncodedKeySpec(theirBytes));',
    'KeyAgreement ka = KeyAgreement.getInstance("X25519");',
    'ka.init(mine.getPrivate());',
    'ka.doPhase(theirs, true);',
    'byte[] shared = ka.generateSecret();            // 32 bytes, same on both sides',
    '',
    'byte[] prk = Hkdf.extract(new byte[32], shared);',
    'byte[] key = Hkdf.expand(prk, "chat v1 aes key".getBytes(UTF_8), 32);',
    'SecretKey aes = new SecretKeySpec(key, "AES");',
  ];
  SC.java = {
    head: 'X25519 in {Java} 21',
    draw(c, S) {
      const a0 = S.at(0, 0.6);
      const k = cur(S, 3);
      const hl = {};
      const sets = [[0, 1, 2], [6, 7, 8, 9], [11, 12, 13]];
      sets[k].forEach((i) => { hl[i] = S.col; });
      const rv = reveal(S, JV, [3, 10, 14], k, 2.6);
      E.codeCard(c, JV, 90, 212, 1170, { size: 19, title: 'KeyExchange.java', hl, hlW: 1130, col: S.col, glow: true, a: a0, reveal: rv });
      note(c, 1300, 215, 530, 'only public keys travel', 'the private key never leaves', C.cyan, S.pw(0, 'only its public key', 0.5, 0, back), k === 0);
      note(c, 1300, 370, 530, 'small-order point?', 'JDK throws InvalidKeyException', C.pink, S.pw(1, 'generate Secret', 0.5, 0, back), k === 1);
      note(c, 1300, 525, 530, 'raw secret ≠ key', 'HKDF it (Lecture 10)', C.mint, S.pw(2, 'Run them through', 0.5, 0, back), k === 2);
      note(c, 1300, 680, 530, 'one label per key', '"… enc", "… mac", per direction', C.gold, S.pw(2, 'label for each key', 0.5, 0, back), k === 2);
    },
  };

  // ================================================================ FORWARD SECRECY
  SC.forward = {
    head: 'Ephemeral keys give {forward secrecy}',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 4);
      const N = 5, X0 = 420, DX = 230;
      const sx = (i) => X0 + i * DX;
      // row A: one static key
      const pA = S.p(0, 0.6);
      const dimA = k >= 2 ? 0.55 : 1;
      E.panel(c, 100, 215, 1720, 290, { tint: C.red, glow: k === 1 ? C.red : null, glowA: 0.35, a: pA * dimA, r: 22 });
      E.txt(c, 'ONE STATIC KEY FOR YEARS', 130, 252, { size: 19, w: 800, col: C.red, ls: 3, a: pA * dimA });
      E.emoji(c, '🔑', 240, 345, 52, pA * dimA);
      E.txt(c, 'same key', 240, 400, { size: 19, w: 700, col: C.dim, al: 'center', a: pA * dimA });
      const leakA = S.pw(1, 'static key leaks', 0.6);
      for (let i = 0; i < N; i++) {
        const q = S.p(0, 0.4, 0.2 + 0.15 * i);
        const open = clamp(leakA * 2 - i * 0.15);
        cell(c, sx(i) - 90, 300, 180, 90, '', open > 0.5 ? C.red : C.cyan, q * dimA, { fillA: open > 0.5 ? 0.3 : 0.12, glow: open > 0.5 ? 0.6 : 0 });
        E.txt(c, 'session ' + (i + 1), sx(i), 325, { size: 19, w: 700, al: 'center', col: C.ink, a: q * dimA });
        E.emoji(c, open > 0.5 ? '🔓' : '🔒', sx(i), 362, 28, q * dimA);
      }
      const rec = S.pw(1, 'records', 0.6, 0, back);
      E.emoji(c, '📼', 1660, 345, 44, clamp(rec) * dimA);
      E.txt(c, 'recorded today', 1660, 400, { size: 18, w: 700, col: C.dim, al: 'center', a: clamp(rec) * dimA });
      E.txt(c, 'years later: the key leaks → every recorded session decrypted', 960, 465, { size: 22, w: 700, col: C.red, al: 'center', a: leakA * dimA });
      E.emoji(c, '💥', 240, 300, 40 * clamp(leakA), leakA * dimA);
      // row B: ephemeral keys
      const pB = S.p(2, 0.6);
      const kcols = [C.cyan, C.gold, C.mint, C.violet, C.orange];
      E.panel(c, 100, 535, 1720, 290, { tint: S.col, glow: k === 2 ? S.col : null, glowA: 0.4, a: pB, r: 22 });
      E.txt(c, 'A FRESH KEY PAIR PER SESSION, DELETED AFTERWARDS', 130, 572, { size: 19, w: 800, col: S.col, ls: 3, a: pB });
      E.emoji(c, '🔐', 240, 665, 52, pB);
      E.txt(c, 'long-term key', 240, 720, { size: 19, w: 700, col: C.dim, al: 'center', a: pB });
      E.txt(c, 'authenticates only', 240, 748, { size: 17, w: 600, col: C.dim, al: 'center', a: S.pw(3, 'only authenticates', 0.5) });
      for (let i = 0; i < N; i++) {
        const q = S.p(2, 0.4, 0.3 + 0.25 * i);
        cell(c, sx(i) - 90, 620, 180, 90, '', C.mint, q, { fillA: 0.12 });
        E.txt(c, 'session ' + (i + 1), sx(i), 645, { size: 19, w: 700, al: 'center', col: C.ink, a: q });
        E.emoji(c, '🔒', sx(i) - 30, 682, 26, q);
        // its own key, then deleted
        const del = clamp((S.t - S.b(2) - 0.9 - 0.25 * i) / 0.6);
        E.emoji(c, '🔑', sx(i) + 30, 682, 26 * (1 - 0.4 * del), q * (1 - del));
        E.cross(c, sx(i) + 30, 682, 12, kcols[i], del, q * del);
      }
      const leakB = S.pw(2, 'later leak', 0.6);
      E.emoji(c, '💥', 240, 615, 36 * clamp(leakB), leakB);
      E.txt(c, 'a later leak opens nothing: the session keys are gone', 960, 785, { size: 22, w: 700, col: C.mint, al: 'center', a: leakB });
      const fs = S.pw(2, 'forward secrecy', 0.5, 0, back);
      pop(c, 1660, 665, 'forward secrecy', S.col, fs, { size: 24 });
      // beat 3
      pop(c, 960, 870, 'TLS 1.3: certificate handshakes always use ephemeral Diffie–Hellman', C.gold, S.pw(3, 'T L S', 0.5, 0, back), { size: 22 });
      void t;
    },
  };

  // ================================================================ WHERE YOU'LL MEET IT
  SC.meet = {
    head: "Where you'll {meet} it",
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      const items = [
        ['🌐', 'TLS handshakes', 'browsers and servers send X25519 key shares, fresh for each connection', 0, 'T L S handshake', 'key_share: x25519'],
        ['🖥️', 'SSH and VPNs', 'curve25519 is widely used in SSH; WireGuard VPNs are built on it', 1, 'S S H', 'kex: curve25519-sha256'],
        ['💬', 'E2E messengers', 'end-to-end encrypted chats keep running fresh exchanges as you talk', 2, 'end-to-end', 'new DH → new message keys'],
      ];
      items.forEach((it, i) => {
        const p = S.pw(it[3], it[4], 0.6, 0, back);
        if (p <= 0) return;
        const x = 130 + i * 560, y = 240;
        const on = k === it[3];
        c.save(); c.translate(x + 250, y + 260); c.scale(0.8 + 0.2 * p, 0.8 + 0.2 * p);
        E.panel(c, -250, -260, 500, 520, { tint: C.mint, glow: on ? C.mint : null, glowA: 0.5, a: clamp(p) * (on ? 1 : 0.6), r: 22 });
        E.emoji(c, it[0], 0, -170, 64, clamp(p));
        E.txt(c, it[1], 0, -80, { size: 29, w: 800, al: 'center', a: clamp(p) });
        E.para(c, it[2], -210, -30, 420, { size: 22, w: 600, col: C.dim, a: clamp(p), lh: 1.35 });
        const u = ((t + i * 0.7) % 3) / 3;
        cell(c, -220, 120, 440, 60, '', C.mint, clamp(p) * (0.6 + 0.4 * Math.sin(u * Math.PI * 2)), { fillA: 0.1 });
        E.txt(c, it[5], 0, 151, { size: 18, w: 600, col: C.mint, al: 'center', mono: true, a: clamp(p) });
        c.restore();
      });
    },
  };

  // ================================================================ RECAP
  SC.recap = {
    head: '{Recap}',
    draw(c, S) {
      const t = S.t;
      drift(c, t, { a: 0.6, n: 26 });
      const items = [
        ['🎨', 'Diffie–Hellman', 'agree a key in public; the discrete log keeps the secret', C.orange, 'Diffie Hellman agrees'],
        ['🛡️', 'Authenticate it', 'otherwise a man in the middle holds both keys', C.pink, 'Authenticate it'],
        ['⚡', 'X25519 + HKDF', '32-byte keys; never use the raw shared secret as a key', C.gold, 'use X twenty'],
        ['⏳', 'Ephemeral keys', 'a fresh key pair per session: forward secrecy', C.violet, 'ephemeral'],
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
})();
