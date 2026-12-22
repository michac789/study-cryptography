/* Lecture 11 video scenes (Key Exchange). Registered with LV.def(11); see tools/video/README.md.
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
      E.txt(c, 'CRYPTOGRAPHY FOR PROGRAMMERS  ·  LECTURE 11', E.W / 2, 268 - (1 - pk) * 10, { size: 24, w: 700, al: 'center', col: C.cyan, ls: 6, a: pk });
      const title = 'Key Exchange';
      const size = 130;
      const total = E.measure(c, title, size, 800);
      let x = E.W / 2 - total / 2;
      for (let i = 0; i < title.length; i++) {
        const ch = title[i];
        const w = E.measure(c, ch, size, 800);
        const p = back(clamp((t - 0.3 - i * 0.03) / 0.6));
        const col = mixc(mixc(C.cyan, C.orange, clamp(i / 6)), C.gold, clamp((i - 6) / 6));
        c.save();
        c.translate(x + w / 2, 410 + (1 - p) * 40);
        c.scale(0.6 + 0.4 * p, 0.6 + 0.4 * p);
        E.txt(c, ch, 0, 0, { size, w: 800, al: 'center', col, a: clamp(p), glow: 26, glowCol: rgba(col, 0.6) });
        c.restore();
        x += w;
      }
      c.save();
      const ul = S.at(1.0, 1.2, ease.inOut);
      const g = c.createLinearGradient(E.W / 2 - 520, 0, E.W / 2 + 520, 0);
      g.addColorStop(0, rgba(C.cyan, 0)); g.addColorStop(0.5, rgba(C.orange, 0.9)); g.addColorStop(1, rgba(C.gold, 0));
      c.fillStyle = g; c.fillRect(E.W / 2 - 520 * ul, 525, 1040 * ul, 3);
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
      const k = cur(S, 4);
      const dimAll = 1 - 0.96 * S.p(3, 0.6);
      c.save(); c.globalAlpha *= dimAll;
      if (dimAll > 0.05) {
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
        E.dot(c, x, 380, 7, C.ink, clamp(pe) * 0.9 * dimAll, 8);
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
        pts.forEach((q) => E.dot(c, q[0], q[1], 12, C.cyan, p1 * dimR * dimAll, 10));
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
      }
      c.restore();
      // beat 3: symmetric vs asymmetric (public-key) crypto
      const p3 = S.p(3, 0.6, 0, back);
      if (p3 > 0) {
        const pa = S.pw(3, 'asymmetric', 0.6, 0, back);
        c.save(); c.globalAlpha *= clamp(p3);
        E.panel(c, 160, 250, 760, 560, { tint: C.blue, glow: C.blue, glowA: 0.35, a: 1, r: 22 });
        E.txt(c, 'SYMMETRIC CRYPTO  ·  PART 2', 540, 300, { size: 20, w: 800, col: C.blue, al: 'center', ls: 3 });
        person(c, 330, 420, '👩', 'ALICE', C.cyan, 1);
        person(c, 750, 420, '👨', 'BOB', C.cyan, 1);
        E.emoji(c, '🔑', 440, 420, 44, 1); E.emoji(c, '🔑', 640, 420, 44, 1);
        E.txt(c, '=', 540, 420, { size: 44, w: 800, col: C.blue, al: 'center' });
        E.txt(c, 'both hold the same secret key', 540, 580, { size: 28, w: 700, col: C.ink, al: 'center' });
        E.txt(c, 'AES-GCM, ChaCha20, HMAC', 540, 640, { size: 22, w: 600, col: C.dim, al: 'center', mono: true });
        c.restore();
        if (pa > 0) {
          c.save(); c.globalAlpha *= clamp(pa);
          E.panel(c, 1000, 250, 760, 560, { tint: S.col, glow: S.col, glowA: 0.5, a: 1, r: 22 });
          E.txt(c, 'ASYMMETRIC (PUBLIC-KEY) CRYPTO  ·  NOW', 1380, 300, { size: 20, w: 800, col: S.col, al: 'center', ls: 3 });
          person(c, 1180, 420, '👩', 'ALICE', C.cyan, 1);
          E.txt(c, 'a key pair each:', 1300, 405, { size: 24, w: 700, col: C.ink });
          const pp = S.pw(3, 'a public key', 0.5, 0, back), pr = S.pw(3, 'a private key', 0.5, 0, back);
          E.emoji(c, '📢', 1120, 560, 40, clamp(pp));
          E.txt(c, 'public key: anyone may know it', 1160, 560, { size: 26, w: 700, col: C.mint, a: clamp(pp) });
          E.emoji(c, '🔒', 1120, 650, 40, clamp(pr));
          E.txt(c, 'private key: only she holds it', 1160, 650, { size: 26, w: 700, col: C.red, a: clamp(pr) });
          c.restore();
        }
      }
    },
  };

  // ================================================================ CLOCK ARITHMETIC
  // a clock dial with n positions; pos (a float) is where the hand points; trail from 'from' to pos
  function dial(c, cx, cy, r, n, pos, col, a, o = {}) {
    if (a <= 0) return;
    const ang = (v) => -Math.PI / 2 + (((v % n) + n) % n) * (Math.PI * 2 / n);
    E.ring(c, cx, cy, r, col, 2, a * 0.6);
    if (o.from != null && pos > o.from) {
      c.save(); c.globalAlpha *= a; c.strokeStyle = rgba(C.gold, 0.9); c.lineWidth = 7; c.lineCap = 'round';
      c.shadowColor = rgba(C.gold, 0.7); c.shadowBlur = 12;
      const laps = Math.min(pos - o.from, n * 6);
      c.beginPath(); c.arc(cx, cy, r + 14, ang(o.from), ang(o.from) + laps * (Math.PI * 2 / n), false); c.stroke();
      c.restore();
    }
    const here = ((Math.round(pos) % n) + n) % n;
    for (let i = 0; i < n; i++) {
      const an = ang(i), lab = o.zeroLabel != null && i === 0 ? o.zeroLabel : String(i);
      const x = cx + Math.cos(an) * (r - 30), y = cy + Math.sin(an) * (r - 30);
      const hot = i === here && o.hot !== false;
      E.dot(c, cx + Math.cos(an) * r, cy + Math.sin(an) * r, hot ? 8 : 4, hot ? C.gold : col, a, hot ? 12 : 0);
      E.txt(c, lab, x, y + 1, { size: o.size || 20, w: hot ? 800 : 600, al: 'center', col: hot ? C.gold : C.ink, a: a * (hot ? 1 : 0.8) });
    }
    const an = ang(pos);
    c.save(); c.globalAlpha *= a; c.strokeStyle = C.gold; c.lineWidth = 5; c.lineCap = 'round';
    c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(an) * (r - 62), cy + Math.sin(an) * (r - 62)); c.stroke(); c.restore();
    E.dot(c, cx, cy, 9, C.gold, a, 10);
  }
  SC.clock = {
    head: '{Clock arithmetic}: keep the remainder',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 4);
      const a0 = S.at(0, 0.6);
      // left: a 12-hour clock
      const dimL = k >= 2 ? 0.55 : 1;
      E.panel(c, 100, 215, 700, 620, { tint: S.col, glow: k === 1 ? S.col : null, glowA: 0.35, a: a0 * dimL, r: 22 });
      E.txt(c, 'A 12-HOUR CLOCK: MOD 12', 130, 252, { size: 19, w: 800, col: S.col, ls: 3, a: a0 * dimL });
      pop(c, 640, 252, 'like Lecture 5: mod 13', C.dim, S.pw(0, 'mod 13 toy', 0.5, 0, back) * dimL, { size: 18 });
      const mv = ease.inOut(clamp((t - S.w(1, '9 plus 5')) / 2.4));
      dial(c, 450, 505, 195, 12, 9 + 5 * mv, S.col, a0 * dimL, { from: 9, zeroLabel: '12' });
      const e1 = S.pw(1, 'lands on 2', 0.5);
      E.txt(c, '9 + 5 = 14', 450, 755, { size: 32, w: 800, al: 'center', col: C.ink, a: e1 * dimL });
      const e2 = S.pw(1, 'congruent to 2', 0.5, 0, back);
      E.txt(c, '14 ≡ 2  (mod 12)', 450, 800, { size: 30, w: 800, al: 'center', col: C.gold, a: clamp(e2) * dimL });
      // right: the 23-position clock
      const p2 = S.p(2, 0.6);
      const dimR = k === 3 ? 0.75 : 1;
      E.panel(c, 840, 215, 980, 620, { tint: C.blue, glow: k === 2 ? C.blue : null, glowA: 0.35, a: p2 * dimR, r: 22 });
      E.txt(c, 'TODAY: MOD 23, POSITIONS 0 TO 22', 870, 252, { size: 19, w: 800, col: C.blue, ls: 3, a: p2 * dimR });
      const m1 = ease.inOut(clamp((t - S.w(2, 'So 25')) / 1.6));
      const m2 = ease.inOut(clamp((t - S.w(2, 'and 100')) / 1.6));
      const pos = 25 * m1 + 75 * m2;
      dial(c, 1120, 520, 225, 23, pos, C.blue, p2 * dimR, { size: 17 });
      const laps = Math.floor(pos / 23 + 1e-6);
      E.txt(c, 'full laps: ' + laps, 1120, 790, { size: 22, w: 700, al: 'center', col: C.dim, a: p2 * dimR * (pos > 0 ? 1 : 0) });
      const q1 = clamp((t - S.w(2, 'So 25') - 1.4) / 0.5);
      E.txt(c, '25 = 1 × 23 + 2', 1420, 400, { size: 28, w: 700, col: C.ink, a: q1 * dimR });
      E.txt(c, '25 ≡ 2', 1420, 450, { size: 34, w: 800, col: C.gold, a: q1 * dimR });
      const q2 = clamp((t - S.w(2, 'and 100') - 1.4) / 0.5);
      E.txt(c, '100 = 4 × 23 + 8', 1420, 560, { size: 28, w: 700, col: C.ink, a: q2 * dimR });
      E.txt(c, '100 ≡ 8', 1420, 610, { size: 34, w: 800, col: C.gold, a: q2 * dimR });
      E.txt(c, '≡ means "same remainder"', 1420, 700, { size: 22, w: 600, col: C.dim, a: q1 * dimR });
      // beat 3: multiplying
      pop(c, 960, 875, 'multiply, then keep the remainder:   5 × 5 = 25 ≡ 2  (mod 23)', S.col, S.pw(3, 'Multiplying', 0.5, 0, back), { size: 24 });
    },
  };

  // ================================================================ SQUARE-AND-MULTIPLY
  SC.squaremul = {
    head: 'Fast powers: {square-and-multiply}',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 4);
      const a0 = S.at(0, 0.6);
      // left: the table of squares
      const pL = S.p(1, 0.6);
      E.panel(c, 100, 215, 700, 560, { tint: S.col, glow: k === 1 ? S.col : null, glowA: 0.35, a: pL, r: 22 });
      E.txt(c, 'KEEP SQUARING, MOD 23', 130, 252, { size: 19, w: 800, col: S.col, ls: 3, a: pL });
      const rows = [
        ['5^1', '5', '5', 'keep squaring'],
        ['5^2', '5 × 5 = 25 ≡ 2', '2', 'which is 2'],
        ['5^4', '2 × 2 = 4', '4', 'then 4'],
        ['5^8', '4 × 4 = 16', '16', 'then 16'],
      ];
      const in6 = t >= S.b(2) && t < S.w(2, 'And 15 is');
      const in15 = t >= S.w(2, 'And 15 is');
      rows.forEach((r, i) => {
        const q = S.pw(1, r[3], 0.5, 0, back);
        if (q <= 0) return;
        const y = 300 + i * 112;
        const pick = (in6 && (i === 1 || i === 2)) || (in15 && k === 2);
        const pc = in15 ? C.mint : C.gold;
        cell(c, 130, y, 640, 90, '', pick ? pc : S.col, clamp(q), { fillA: pick ? 0.16 : 0.08, glow: pick ? 0.4 : 0, r: 14 });
        E.txt(c, r[0], 165, y + 45, { size: 32, w: 800, mono: true, col: pick ? C.ink : S.col, a: clamp(q) });
        E.txt(c, r[1], 300, y + 45, { size: 26, w: 600, col: C.ink, a: clamp(q) });
      });
      E.txt(c, 'squaring doubles the exponent: 1, 2, 4, 8, …', 450, 745, { size: 21, w: 600, al: 'center', col: C.dim, a: S.pw(1, 'Those are', 0.5) });
      // right, beat 0: the slow way
      const pS = S.p(0, 0.6) * (1 - S.p(2, 0.5));
      if (pS > 0) {
        const dimS = k >= 1 ? 0.5 : 1;
        E.panel(c, 840, 215, 980, 300, { tint: C.red, a: pS * dimS, r: 22 });
        E.txt(c, 'THE SLOW WAY', 870, 252, { size: 19, w: 800, col: C.red, ls: 3, a: pS * dimS });
        const n = Math.floor(6 * clamp((t - S.w(0, '5 to the 6')) / 1.5));
        const chain = Array.from({ length: Math.max(1, n) }, () => '5').join(' × ');
        E.txt(c, '5^6 = ' + chain, 870, 330, { size: 30, w: 700, mono: true, col: C.ink, a: pS * dimS });
        E.txt(c, 'one multiplication per step of the exponent', 870, 385, { size: 22, w: 600, col: C.dim, a: pS * dimS });
        pop(c, 1330, 460, 'a 2048-bit exponent: about 2^2048 steps, never finishes', C.red, S.pw(0, '2048 bit exponents', 0.5, 0.6, back) * dimS, { size: 22 });
      }
      // right, beat 2: pick the squares
      const p2 = S.p(2, 0.6);
      if (p2 > 0) {
        E.panel(c, 840, 215, 980, 560, { tint: C.gold, glow: k === 2 ? C.gold : null, glowA: 0.3, a: p2, r: 22 });
        E.txt(c, 'MULTIPLY THE SQUARES YOU NEED', 870, 252, { size: 19, w: 800, col: C.gold, ls: 3, a: p2 });
        const d6 = in15 ? 0.5 : 1;
        E.txt(c, '6 = 4 + 2', 880, 320, { size: 30, w: 800, col: C.gold, a: p2 * d6 });
        E.txt(c, '(binary 110)', 1080, 320, { size: 20, w: 600, col: C.dim, a: p2 * d6 });
        const r6 = S.pw(2, 'is 4 times 2', 0.5, 0, back);
        E.txt(c, '5^6 = 5^4 × 5^2 = 4 × 2 = 8', 880, 378, { size: 28, w: 700, mono: true, col: C.ink, a: clamp(r6) * d6 });
        const p15 = S.pw(2, 'And 15 is', 0.5);
        E.txt(c, '15 = 8 + 4 + 2 + 1', 880, 470, { size: 30, w: 800, col: C.mint, a: p15 });
        E.txt(c, '(binary 1111)', 1170, 470, { size: 20, w: 600, col: C.dim, a: p15 });
        const st = [['16 × 4 = 64 ≡ 18', 0], ['18 × 2 = 36 ≡ 13', 1], ['13 × 5 = 65 ≡ 19', 2]];
        st.forEach((s, i) => {
          const q = clamp((t - S.w(2, 'so 5 to the 15') - 0.6 * i) / 0.4);
          E.txt(c, s[0], 900, 530 + i * 50, { size: 26, w: 600, col: i === 2 ? C.mint : C.ink, a: q });
        });
        const fin = clamp((t - S.w(2, 'so 5 to the 15') - 1.8) / 0.4);
        E.txt(c, '5^15 ≡ 19', 1500, 580, { size: 40, w: 800, mono: true, al: 'center', col: C.mint, a: fin, glow: 16, glowCol: rgba(C.mint, 0.6) });
        E.txt(c, 'reduce after every step', 1500, 635, { size: 20, w: 600, al: 'center', col: C.dim, a: fin });
      }
      // beat 3: the comparison
      const p3 = S.p(3, 0.6, 0, back);
      if (p3 > 0) {
        c.save(); c.translate(960, 845); c.scale(0.85 + 0.15 * p3, 0.85 + 0.15 * p3);
        E.panel(c, -860, -50, 1720, 100, { tint: C.mint, glow: C.mint, glowA: 0.5, a: clamp(p3), r: 20 });
        E.rich(c, [['2048-bit exponent:  ', C.ink, 700], ['about 2048 squarings + at most 2048 multiplies', C.mint, 800], ['   instead of about 2^2048 steps', C.dim, 600]], 0, 0, { size: 25, al: 'center', a: clamp(p3) });
        c.restore();
      }
      void a0;
    },
  };

  // ================================================================ GENERATORS
  const POW5 = [5, 2, 10, 4, 20, 8, 17, 16, 11, 9, 22, 18, 21, 13, 19, 3, 15, 6, 7, 12, 14, 1];
  const POW2 = [2, 4, 8, 16, 9, 18, 13, 3, 6, 12, 1];
  SC.generator = {
    head: 'A {generator} visits every value',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      const a0 = S.at(0, 0.6);
      const CX = 520, CY = 560, R = 265;
      const at = (v) => { const an = -Math.PI / 2 + (v - 1) * (Math.PI * 2 / 22); return [CX + Math.cos(an) * R, CY + Math.sin(an) * R]; };
      E.panel(c, 100, 215, 840, 685, { tint: S.col, glow: k < 2 ? S.col : null, glowA: 0.3, a: a0, r: 22 });
      E.txt(c, 'THE VALUES 1 TO 22, MOD 23', 130, 252, { size: 19, w: 800, col: S.col, ls: 3, a: a0 });
      const n5 = Math.floor(22 * clamp((t - S.w(0, 'powers of 5')) / 6.5));
      const n2 = Math.floor(11 * clamp((t - S.w(1, 'powers of 2')) / 3.0));
      const two = t >= S.w(1, 'powers of 2');
      const d5 = two ? 0.25 : 1;
      // chords of the 5-path
      c.save(); c.lineWidth = 2;
      for (let i = 1; i < n5; i++) { const [x0, y0] = at(POW5[i - 1]), [x1, y1] = at(POW5[i]); c.strokeStyle = rgba(S.col, 0.55 * d5 * a0); c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); }
      for (let i = 1; i < n2; i++) { const [x0, y0] = at(POW2[i - 1]), [x1, y1] = at(POW2[i]); c.strokeStyle = rgba(C.pink, 0.8 * a0); c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); }
      c.restore();
      const lit5 = new Set(POW5.slice(0, n5)), lit2 = new Set(POW2.slice(0, n2));
      for (let v = 1; v <= 22; v++) {
        const [x, y] = at(v);
        const on = two ? lit2.has(v) : lit5.has(v);
        const col = two ? C.pink : S.col;
        cell(c, x - 22, y - 20, 44, 40, String(v), on ? col : C.faint, a0 * (on ? 1 : 0.6), { fillA: on ? 0.35 : 0.06, size: 18, glow: on ? 0.4 : 0, r: 10 });
      }
      if (!two && n5 > 0) {
        E.txt(c, '5^x mod 23', CX, CY - 30, { size: 26, w: 700, mono: true, al: 'center', col: S.col, a: a0 });
        E.txt(c, 'visited ' + lit5.size + ' / 22', CX, CY + 20, { size: 30, w: 800, al: 'center', col: C.ink, a: a0 });
      }
      if (two) {
        E.txt(c, '2^x mod 23', CX, CY - 30, { size: 26, w: 700, mono: true, al: 'center', col: C.pink, a: a0 });
        E.txt(c, 'visited ' + lit2.size + ' / 22', CX, CY + 20, { size: 30, w: 800, al: 'center', col: C.ink, a: a0 });
      }
      // right: the facts
      const facts = [
        [0, 'generator', '5: all 22 values, then it repeats', 'a generator mod 23', C.mint],
        [1, 'only 11', '2: only 11 of the 22 values', 'not a generator', C.pink],
        [1, 'mod 15', 'why a prime p? mod a prime, a generator exists', 'mod 15, none: 2, 4, 8, 1, 2, … (cycles ≤ 4)', C.gold],
      ];
      facts.forEach((f, i) => {
        const q = S.pw(f[0], f[1], 0.5, 0, back);
        if (q <= 0) return;
        const y = 230 + i * 150;
        c.save(); c.globalAlpha *= clamp(q) * (k === 2 ? 0.6 : 1);
        E.panel(c, 980, y, 840, 130, { tint: f[4], a: 1, r: 18 });
        E.txt(c, f[2], 1010, y + 46, { size: 26, w: 800, col: f[4] });
        E.txt(c, f[3], 1010, y + 92, { size: 22, w: 600, col: C.dim });
        c.restore();
      });
      // beat 2: the one-way step
      const p3 = S.p(2, 0.6, 0, back);
      if (p3 > 0) {
        c.save(); c.translate(1400, 790); c.scale(0.85 + 0.15 * p3, 0.85 + 0.15 * p3);
        E.panel(c, -420, -95, 840, 190, { tint: C.orange, glow: C.orange, glowA: 0.6, a: clamp(p3), r: 20 });
        E.txt(c, 'x  →  5^x mod 23', -390, -42, { size: 28, w: 700, mono: true, col: C.ink, a: clamp(p3) });
        E.txt(c, 'fast', 390, -42, { size: 26, w: 800, al: 'right', col: C.mint, a: clamp(p3) });
        const pb = S.pw(2, 'Going back', 0.5);
        E.txt(c, '8  →  x = ?', -390, 42, { size: 28, w: 700, mono: true, col: C.ink, a: pb });
        E.txt(c, 'the discrete logarithm', 390, 42, { size: 26, w: 800, al: 'right', col: C.red, a: S.pw(2, 'discrete logarithm', 0.5) });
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

  // ================================================================ EVE'S PROBLEM
  SC.dlog = {
    head: "Eve's problem: the {discrete logarithm}",
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      const a0 = S.at(0, 0.6);
      const dimT = k === 2 ? 0.6 : 1;
      E.panel(c, 100, 215, 560, 470, { tint: C.pink, glow: k === 0 ? C.pink : null, glowA: 0.35, a: a0 * dimT, r: 22 });
      E.txt(c, "EVE'S PROBLEM", 130, 252, { size: 19, w: 800, col: C.pink, ls: 3, a: a0 * dimT });
      E.emoji(c, '🕵️', 160, 320, 48, a0 * dimT);
      E.txt(c, 'sees p = 23, g = 5, A = 8, B = 19', 200, 320, { size: 21, w: 600, mono: true, col: C.dim, a: a0 * dimT });
      const pq = S.pw(0, 'which power', 0.6, 0, back);
      E.txt(c, '5^a mod 23 = 8', 380, 420, { size: 42, w: 800, mono: true, al: 'center', col: C.ink, a: clamp(pq) * dimT });
      const found = clamp((t - S.w(1, 'tries powers') - 2.6) / 0.4);
      E.txt(c, 'a = ?', 380, 490, { size: 36, w: 800, mono: true, al: 'center', col: C.gold, a: clamp(pq) * dimT * (1 - found) });
      E.txt(c, 'a = 6', 380, 490, { size: 36, w: 800, mono: true, al: 'center', col: C.mint, a: found * dimT });
      pop(c, 380, 610, 'a discrete logarithm', C.pink, S.pw(0, 'discrete log', 0.5, 0, back), { size: 22, dim: dimT });
      // right: Eve tries the powers one by one
      const p1 = S.p(1, 0.6);
      const X0 = 770, Y0 = 640, W = 1000, H = 360;
      E.panel(c, 700, 215, 1120, 470, { tint: S.col, glow: k === 1 ? S.col : null, glowA: 0.35, a: p1 * dimT, r: 22 });
      E.txt(c, 'try x = 1, 2, 3, …  until 5^x mod 23 = 8', 730, 252, { size: 22, w: 700, mono: true, col: S.col, a: p1 * dimT });
      if (p1 > 0) {
        c.save(); c.globalAlpha *= p1 * dimT; c.strokeStyle = rgba(C.ink, 0.3); c.lineWidth = 1.5;
        c.beginPath(); c.moveTo(X0, Y0 - H - 10); c.lineTo(X0, Y0); c.lineTo(X0 + W, Y0); c.stroke(); c.restore();
        E.txt(c, 'x', X0 + W + 18, Y0, { size: 20, w: 700, mono: true, col: C.dim, a: p1 * dimT });
        // the target line at 8
        const y8 = Y0 - 10 - ((8 - 1) / 21) * (H - 30);
        c.save(); c.globalAlpha *= p1 * dimT * 0.6; c.strokeStyle = C.pink; c.setLineDash([8, 8]); c.lineWidth = 1.5;
        c.beginPath(); c.moveTo(X0, y8); c.lineTo(X0 + W, y8); c.stroke(); c.restore();
        E.txt(c, '8', X0 - 18, y8, { size: 18, w: 800, mono: true, al: 'center', col: C.pink, a: p1 * dimT });
      }
      const scan = clamp((t - S.w(1, 'tries powers')) / 2.6);
      const shown = Math.ceil(scan * 6);
      for (let i = 0; i < 22; i++) {
        const x = X0 + 20 + (i / 21) * (W - 40);
        const y = Y0 - 10 - ((POW5[i] - 1) / 21) * (H - 30);
        if (i < shown) {
          const hot = i === 5;
          E.dot(c, x, y, hot ? 11 : 8, hot ? C.mint : S.col, p1 * dimT, hot ? 16 : 6);
          E.txt(c, String(i + 1), x, Y0 + 22, { size: 16, w: 600, mono: true, col: C.dim, al: 'center', a: p1 * dimT });
          E.txt(c, String(POW5[i]), x, y - 24, { size: 18, w: 700, mono: true, col: hot ? C.mint : C.dim, al: 'center', a: p1 * dimT });
        } else {
          E.dot(c, x, Y0 - 10, 3, C.faint, p1 * dimT * 0.6);
        }
      }
      // beat 2: scale
      const sz = [
        ['p = 23', 'at most 22 tries: instant', C.gold, 'Real groups'],
        ['p of 2048 or 3072 bits', 'RFC 7919 groups (ffdhe2048, ffdhe3072)', C.mint, 'standard primes'],
        ['no known method', 'finds the exponent in practical time', C.red, 'No known method'],
      ];
      sz.forEach((z, i) => {
        const q = S.pw(2, z[3], 0.5, 0, back);
        if (q <= 0) return;
        const x = 100 + i * 580;
        c.save(); c.globalAlpha *= clamp(q);
        E.panel(c, x, 715, 560, 150, { tint: z[2], glow: i > 0 ? z[2] : null, glowA: 0.35, a: 1, r: 18 });
        E.txt(c, z[0], x + 30, 760, { size: 28, w: 800, mono: i < 2, col: z[2] });
        E.txt(c, z[1], x + 30, 815, { size: 21, w: 600, col: C.dim });
        c.restore();
      });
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
      const p0 = S.p(0, 0.6, 0, back);
      if (p0 > 0) {
        c.save(); c.globalAlpha *= clamp(p0) * (k >= 2 ? 0.7 : 1);
        E.panel(c, 200, 220, 1520, 190, { tint: S.col, glow: k <= 1 ? S.col : null, glowA: 0.4, a: 1, r: 20 });
        E.chip(c, 360, 270, 'B = 19', { col: C.gold, size: 26, mono: true });
        E.txt(c, '→', 470, 270, { size: 34, w: 800, col: C.dim, al: 'center' });
        E.txt(c, 'did this really come from Bob?', 520, 270, { size: 32, w: 700, col: C.ink });
        E.txt(c, 'anyone can send a public value', 1390, 270, { size: 22, w: 600, col: C.red, al: 'center', a: S.pw(0, 'anyone can send one', 0.5) });
        c.restore();
        const pp = S.pw(1, 'must prove', 0.6, 0, back);
        if (pp > 0) {
          c.save(); c.globalAlpha *= clamp(pp) * (k >= 2 ? 0.7 : 1);
          E.check(c, 270, 355, 20, C.mint, clamp(pp), 1);
          E.rich(c, [['the fix: ', C.mint, 800], ['the server proves it holds the private key for a public key the client ', C.ink, 600], ['already trusts', C.mint, 800]], 310, 355, { size: 25 });
          c.restore();
        }
      }
      const cards = [
        { x: 110, em: '🖥️', title: 'SSH: remember the key', col: C.cyan, k: 2, w: 'remembers' },
        { x: 690, em: '💬', title: 'Messengers: compare', col: C.gold, k: 3, w: 'safety numbers' },
        { x: 1270, em: '🏛️', title: 'Web: a trusted party', col: C.mint, k: 3, w: 'trusted third party' },
      ];
      cards.forEach((cd, i) => {
        const p = S.pw(cd.k, cd.w, 0.6, 0, back);
        if (p <= 0) return;
        const on = k === cd.k;
        const sc = 0.86 * (0.8 + 0.2 * p);
        c.save(); c.translate(cd.x + 270, 630); c.scale(sc, sc);
        c.globalAlpha *= clamp(p);
        E.panel(c, -270, -220, 540, 440, { tint: cd.col, glow: on ? cd.col : null, glowA: 0.5, a: 1, r: 22 });
        E.emoji(c, cd.em, -200, -170, 44, 1);
        E.txt(c, cd.title, -160, -170, { size: 27, w: 800, col: cd.col });
        if (i === 0) {
          E.txt(c, 'first connect: save the key', -235, -100, { size: 21, w: 600, col: C.dim });
          cell(c, -240, -75, 480, 44, 'known_hosts: SHA256:Xk3f…q9', C.cyan, 1, { size: 18, fillA: 0.08 });
          E.txt(c, 'later: compare every time', -235, -2, { size: 21, w: 600, col: C.dim });
          const warn = S.pw(2, 'warns loudly', 0.5, 0, back);
          const fl = 0.75 + 0.25 * Math.sin(t * 8);
          cell(c, -240, 25, 480, 120, '', C.red, clamp(warn) * fl, { fillA: 0.18, glow: 0.8 });
          E.txt(c, 'WARNING: REMOTE HOST', 0, 62, { size: 21, w: 800, mono: true, col: C.ink, al: 'center', a: clamp(warn) });
          E.txt(c, 'IDENTIFICATION HAS CHANGED!', 0, 98, { size: 21, w: 800, mono: true, col: C.ink, al: 'center', a: clamp(warn) });
          E.txt(c, 'a new key = maybe a man in the middle', 0, 180, { size: 20, w: 600, col: C.dim, al: 'center', a: clamp(warn) });
        } else if (i === 1) {
          ['👩', '👨'].forEach((em, j) => {
            const x = -120 + j * 240;
            E.panel(c, x - 100, -110, 200, 260, { tint: C.gold, a: 0.8, r: 22 });
            E.emoji(c, em, x, -75, 36, 1);
            ['37291 84620', '05517 99123', '61840 27365'].forEach((row, r) => E.txt(c, row, x, -15 + r * 40, { size: 19, w: 600, mono: true, col: C.ink, al: 'center' }));
          });
          E.txt(c, '=', 0, 25, { size: 40, w: 800, col: C.mint, al: 'center' });
          E.txt(c, 'same numbers = same keys, no Mallory', 0, 180, { size: 20, w: 600, col: C.dim, al: 'center' });
        } else {
          E.node(c, -230, -110, 200, 90, 'trusted party', { col: C.mint, size: 20, icon: '🏛️' });
          E.node(c, 30, -110, 200, 90, 'server', { col: C.mint, size: 20, icon: '🖥️' });
          E.arrow(c, [[-25, -65], [25, -65]], 1, { col: C.mint, lw: 3 });
          E.txt(c, '"this key is', 0, 10, { size: 23, w: 600, col: C.ink, al: 'center' });
          E.txt(c, 'example.com\'s"', 0, 45, { size: 23, w: 600, col: C.ink, al: 'center' });
          E.txt(c, 'your browser trusts the party,', 0, 120, { size: 20, w: 600, col: C.dim, al: 'center' });
          E.txt(c, 'so it can trust the key', 0, 150, { size: 20, w: 600, col: C.dim, al: 'center' });
          E.check(c, 0, 190, 18, C.mint, 1, 1);
        }
        c.restore();
      });
      pop(c, 960, 875, 'unauthenticated Diffie–Hellman only stops eavesdroppers', C.red, S.pw(3, 'Without this', 0.6, 0, back), { size: 24 });
    },
  };

  // ================================================================ ELLIPTIC CURVES
  // a sketch of y^2 = x^3 - x + 1 over the real numbers (the real curves work mod a prime)
  const CX0 = 130, CY0 = 270, CW = 720, CH = 470;
  const cmap = (x, y) => [CX0 + ((x + 1.6) / 4.0) * CW, CY0 + CH / 2 - (y / 3.4) * (CH / 2)];
  const cy2 = (x) => x * x * x - x + 1;
  SC.curves = {
    head: '{Elliptic curves}: the same game, smaller keys',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 4);
      // left: the curve, a black box for now
      const p1 = S.p(0, 0.6);
      E.panel(c, 100, 215, 780, 685, { tint: S.col, glow: k === 0 ? S.col : null, glowA: 0.35, a: p1, r: 22 });
      E.txt(c, 'POINTS ON A CURVE', 130, 252, { size: 19, w: 800, col: S.col, ls: 3, a: p1 });
      pop(c, 730, 252, 'a black box for today', C.dim, S.pw(0, 'black box', 0.5, 0, back), { size: 18 });
      if (p1 > 0) {
        c.save(); c.globalAlpha *= p1; c.strokeStyle = rgba(C.ink, 0.18); c.lineWidth = 1;
        const [ax0, ay] = cmap(-1.6, 0), [ax1] = cmap(2.4, 0), [axx, ayy0] = cmap(0, 3.3), [, ayy1] = cmap(0, -3.3);
        c.beginPath(); c.moveTo(ax0, ay); c.lineTo(ax1, ay); c.moveTo(axx, ayy0); c.lineTo(axx, ayy1); c.stroke();
        c.strokeStyle = S.col; c.lineWidth = 3.5; c.shadowColor = rgba(S.col, 0.7); c.shadowBlur = 12;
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
      const hop = clamp((t - S.w(0, 'From a point P')) / 3.5);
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
      pop(c, 300, 840, 'P → n × P: fast', C.mint, S.pw(0, 'n times P is fast', 0.5, 0, back), { size: 22, mono: true });
      pop(c, 660, 840, 'n × P → n: hard', C.red, S.pw(0, 'Getting n back', 0.5, 0, back), { size: 22, mono: true });
      // right top: key sizes
      const pb = S.p(1, 0.6);
      E.panel(c, 920, 215, 900, 300, { tint: C.gold, glow: k === 1 ? C.gold : null, glowA: 0.35, a: pb, r: 22 });
      E.txt(c, 'KEY SIZE FOR ABOUT 128-BIT SECURITY', 950, 252, { size: 19, w: 800, col: C.gold, ls: 3, a: pb });
      const g1 = clamp((t - S.w(1, '3072 bits')) / 1.2);
      E.txt(c, 'Diffie–Hellman mod a prime', 960, 305, { size: 23, w: 700, col: C.ink, a: pb });
      cell(c, 960, 330, 820 * ease.out(g1), 44, '', C.orange, pb * (g1 > 0 ? 1 : 0), { fillA: 0.45, r: 10 });
      E.txt(c, '3072 bits', 1770, 352, { size: 23, w: 800, mono: true, al: 'right', col: C.ink, a: clamp(g1 * 2 - 1) });
      const g2 = clamp((t - S.w(1, 'only 256')) / 0.8);
      E.txt(c, 'a good elliptic curve', 960, 420, { size: 23, w: 700, col: C.ink, a: g2 });
      cell(c, 960, 445, (820 * 256 / 3072) * ease.out(g2), 44, '', S.col, g2 > 0 ? 1 : 0, { fillA: 0.7, r: 10, glow: 0.6 });
      E.txt(c, '256 bits: 12× smaller', 1050, 467, { size: 23, w: 800, mono: true, col: C.ink, a: g2 });
      // right: why
      const why = [
        [2, 'small prime factors', 'mod p: ordinary numbers have structure', 'they split into small prime factors; the best attacks use that, so p must be huge', C.orange],
        [3, 'no shortcut', 'a good curve: no such shortcut', 'only a generic search of about √(group size), like the birthday bound: about 2^128 steps', C.mint],
      ];
      why.forEach((w, i) => {
        const q = S.pw(w[0], w[1], 0.5, 0, back);
        if (q <= 0) return;
        const y = 540 + i * 185;
        c.save(); c.globalAlpha *= clamp(q);
        E.panel(c, 920, y, 900, 165, { tint: w[4], glow: k === w[0] ? w[4] : null, glowA: 0.4, a: 1, r: 18 });
        E.txt(c, w[2], 950, y + 42, { size: 25, w: 800, col: w[4] });
        E.para(c, w[3], 950, y + 86, 840, { size: 21, w: 600, col: C.dim, lh: 1.35 });
        c.restore();
      });
    },
  };

  // ================================================================ X25519
  SC.x25519 = {
    head: '{X25519}: the default key exchange',
    draw(c, S) {
      const t = S.t;
      const p0 = S.p(0, 0.7, 0, back);
      if (p0 > 0) {
        c.save(); c.translate(960, 300); c.scale(0.7 + 0.3 * p0, 0.7 + 0.3 * p0);
        E.txt(c, 'X25519', 0, 0, { size: 96, w: 800, al: 'center', col: S.col, a: clamp(p0), glow: 30, glowCol: rgba(S.col, 0.6) });
        c.restore();
      }
      E.txt(c, 'Diffie–Hellman on Curve25519', 960, 380, { size: 28, w: 600, al: 'center', col: C.ink, a: S.pw(0, 'Diffie Hellman on', 0.5) });
      pop(c, 960, 432, 'RFC 7748', S.col, S.pw(0, 'R F C', 0.5, 0, back), { size: 22, mono: true });
      const rows = [['private key', 51, C.red, '🔒'], ['public key', 52, C.mint, '📢']];
      const w0 = S.w(0, '32-byte keys');
      rows.forEach((r, i) => {
        const y = 520 + i * 75;
        const q = clamp((t - w0 - 0.25 * i) / 0.5);
        E.emoji(c, r[3], 230, y, 30, q);
        E.txt(c, r[0], 265, y, { size: 22, w: 700, col: r[2], a: q });
        const n = Math.floor(64 * clamp((t - w0 - 0.3 * i) / 1.2));
        E.txt(c, hexStr(n, r[1]), 450, y, { size: 22, w: 600, mono: true, col: C.ink, a: q });
        E.txt(c, '32 bytes', 1730, y, { size: 22, w: 800, col: C.gold, al: 'right', a: q * (n >= 64 ? 1 : 0) });
      });
      const facts = [
        [1, 'constant-time', '⏱️', 'constant time', 'no secret-dependent branches', S.col],
        [1, 'any 32-byte string', '✅', 'any 32 bytes', 'are safe to process', S.col],
        [2, 'low-order', '🚫', 'low-order input', 'all-zero secret: Java throws', C.pink],
      ];
      facts.forEach((f, i) => {
        const q = S.pw(f[0], f[1], 0.5, 0, back);
        if (q <= 0) return;
        const cx = 360 + i * 600;
        c.save(); c.translate(cx, 785); c.scale(0.8 + 0.2 * q, 0.8 + 0.2 * q);
        E.panel(c, -270, -85, 540, 170, { tint: f[5], glow: f[5], glowA: 0.4, a: clamp(q), r: 20 });
        E.emoji(c, f[2], -210, -28, 36, clamp(q));
        E.txt(c, f[3], -170, -28, { size: 28, w: 800, col: f[5], a: clamp(q) });
        E.txt(c, f[4], -170, 18, { size: 21, w: 600, col: C.dim, a: clamp(q) });
        if (i === 2) E.txt(c, 'InvalidKeyException', -170, 54, { size: 20, w: 700, mono: true, col: C.pink, a: S.pw(2, 'Invalid Key Exception', 0.5) });
        c.restore();
      });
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
    'byte[] prk = extract(new byte[32], shared);     // HKDF, Lecture 10',
    'byte[] c2s = expand(prk, "chat v1 c2s".getBytes(UTF_8), 32);',
    'SecretKey key = new SecretKeySpec(c2s, "AES"); // for AES-GCM',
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
      note(c, 1300, 370, 530, 'low-order public key?', 'JDK throws InvalidKeyException', C.pink, S.pw(1, 'generate Secret', 0.5, 0, back), k === 1);
      note(c, 1300, 525, 530, 'raw secret ≠ key', 'HKDF it (Lecture 10)', C.mint, S.pw(2, 'Run them through', 0.5, 0, back), k === 2);
      note(c, 1300, 680, 530, 'one label per key', '"… c2s", "… s2c": one per direction', C.gold, S.pw(2, 'label for each key', 0.5, 0, back), k === 2);
    },
  };

  // ================================================================ FORWARD SECRECY
  SC.forward = {
    head: 'Ephemeral keys give {forward secrecy}',
    draw(c, S) {
      const k = cur(S, 3);
      const N = 5, X0 = 420, DX = 230;
      const sx = (i) => X0 + i * DX;
      // the time axis
      const pT = S.p(0, 0.6);
      E.arrow(c, [[sx(0) - 100, 228], [1560, 228]], pT, { col: C.dim, lw: 2 });
      E.txt(c, 'time', 1600, 228, { size: 19, w: 700, col: C.dim, al: 'center', a: pT });
      // row A: one static key
      const pA = S.p(0, 0.6);
      const dimA = k >= 1 ? 0.55 : 1;
      E.panel(c, 100, 250, 1720, 270, { tint: C.red, glow: k === 0 ? C.red : null, glowA: 0.35, a: pA * dimA, r: 22 });
      E.txt(c, 'ONE STATIC KEY FOR YEARS', 130, 285, { size: 19, w: 800, col: C.red, ls: 3, a: pA * dimA });
      E.emoji(c, '🔑', 240, 375, 52, pA * dimA);
      E.txt(c, 'same key', 240, 430, { size: 19, w: 700, col: C.dim, al: 'center', a: pA * dimA });
      const leakA = S.pw(0, 'static key leaks', 0.6);
      for (let i = 0; i < N; i++) {
        const q = S.p(0, 0.4, 0.2 + 0.15 * i);
        const open = clamp(leakA * 2 - i * 0.15);
        cell(c, sx(i) - 90, 330, 180, 90, '', open > 0.5 ? C.red : C.cyan, q * dimA, { fillA: open > 0.5 ? 0.3 : 0.12, glow: open > 0.5 ? 0.6 : 0 });
        E.txt(c, 'session ' + (i + 1), sx(i), 355, { size: 19, w: 700, al: 'center', col: C.ink, a: q * dimA });
        E.emoji(c, open > 0.5 ? '🔓' : '🔒', sx(i), 392, 28, q * dimA);
      }
      const rec = S.pw(0, 'records traffic', 0.6, 0, back);
      E.emoji(c, '📼', 1660, 375, 44, clamp(rec) * dimA);
      E.txt(c, 'recorded', 1660, 430, { size: 18, w: 700, col: C.dim, al: 'center', a: clamp(rec) * dimA });
      E.txt(c, 'years later: the key leaks → every recorded session decrypted', 960, 487, { size: 22, w: 700, col: C.red, al: 'center', a: leakA * dimA });
      E.emoji(c, '💥', 240, 330, 40 * clamp(leakA), leakA * dimA);
      // row B: ephemeral keys
      const pB = S.p(1, 0.6);
      const kcols = [C.cyan, C.gold, C.mint, C.violet, C.orange];
      E.panel(c, 100, 545, 1720, 280, { tint: S.col, glow: k === 1 ? S.col : null, glowA: 0.4, a: pB, r: 22 });
      E.txt(c, 'A FRESH KEY PAIR PER SESSION, DELETED AFTERWARDS', 130, 580, { size: 19, w: 800, col: S.col, ls: 3, a: pB });
      E.emoji(c, '🔐', 240, 670, 52, pB);
      E.txt(c, 'long-term key', 240, 725, { size: 19, w: 700, col: C.dim, al: 'center', a: pB });
      E.txt(c, 'authenticates only', 240, 752, { size: 18, w: 700, col: C.gold, al: 'center', a: S.pw(2, 'only authenticates', 0.5) });
      for (let i = 0; i < N; i++) {
        const q = S.p(1, 0.4, 0.3 + 0.25 * i);
        cell(c, sx(i) - 90, 625, 180, 90, '', C.mint, q, { fillA: 0.12 });
        E.txt(c, 'session ' + (i + 1), sx(i), 650, { size: 19, w: 700, al: 'center', col: C.ink, a: q });
        E.emoji(c, '🔒', sx(i) - 30, 687, 26, q);
        const del = clamp((S.t - S.b(1) - 0.9 - 0.25 * i) / 0.6);
        E.emoji(c, '🔑', sx(i) + 30, 687, 26 * (1 - 0.4 * del), q * (1 - del));
        E.cross(c, sx(i) + 30, 687, 12, kcols[i], del, q * del);
      }
      const leakB = S.pw(1, 'later leak', 0.6);
      E.emoji(c, '💥', 240, 620, 36 * clamp(leakB), leakB);
      E.txt(c, 'a later leak opens nothing: the session keys are gone', 960, 790, { size: 22, w: 700, col: C.mint, al: 'center', a: leakB });
      pop(c, 1660, 670, 'forward secrecy', S.col, S.pw(1, 'forward secrecy', 0.5, 0, back), { size: 24 });
      pop(c, 960, 870, 'TLS 1.3: certificate handshakes always use ephemeral Diffie–Hellman', C.gold, S.pw(2, 'T L S', 0.5, 0, back), { size: 22 });
    },
  };

  // ================================================================ WHERE YOU'LL MEET IT
  SC.meet = {
    head: "Where you'll {meet} it",
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 2);
      const items = [
        ['🌐', 'TLS handshakes', 'browsers and servers send X25519 key shares, fresh for each connection', 0, 'T L S handshake', 'key_share: x25519'],
        ['🖥️', 'SSH and VPNs', 'curve25519 is widely used in SSH; WireGuard VPNs are built on it', 0, 'S S H', 'kex: curve25519-sha256'],
        ['💬', 'E2E messengers', 'end-to-end encrypted chats keep running fresh exchanges as you talk', 1, 'end-to-end', 'new DH → new message keys'],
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
        ['🕐', 'Square-and-multiply', 'powers mod p are fast; the discrete log keeps them one-way', C.orange, 0, 'Square and multiply'],
        ['🎨', 'Diffie–Hellman', 'agree a key in public; the secret is never sent', C.gold, 0, 'Diffie Hellman agrees'],
        ['🛡️', 'Authenticate it', 'otherwise a man in the middle holds both keys', C.pink, 1, 'Authenticate it'],
        ['⚡', 'X25519 + HKDF', '32-byte keys; never use the raw shared secret as a key', C.violet, 1, 'use X twenty'],
        ['⏳', 'Ephemeral keys', 'a fresh key pair per session: forward secrecy', C.blue, 1, 'ephemeral'],
      ];
      items.forEach((it, i) => {
        const p = back(clamp((t - S.w(it[4], it[5]) - 0.1) / 0.6));
        if (p <= 0) return;
        const y = 222 + i * 134;
        c.save(); c.translate(960, y + 58); c.scale(0.85 + 0.15 * p, 0.85 + 0.15 * p);
        E.panel(c, -820, -58, 1640, 116, { tint: it[3], glow: it[3], glowA: 0.5, a: clamp(p), r: 22 });
        E.emoji(c, it[0], -740, 0, 50, clamp(p));
        E.txt(c, it[1], -660, -22, { size: 22, w: 800, col: it[3], ls: 3, a: clamp(p) });
        E.txt(c, it[2], -660, 20, { size: 27, w: 700, a: clamp(p) });
        c.restore();
      });
    },
  };
})();
