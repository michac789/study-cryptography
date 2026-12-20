/* Lecture 9 video scenes (Authenticated Encryption (AEAD)). Registered with LV.def(9); see tools/video/README.md.
   Each scene: draw(c, S, E). Every frame is a pure function of S.t. */
(function () {
  'use strict';
  const SC = window.LV.def(9);
  const E = window.ENGINE;
  const { C, clamp, lerp, ease, rnd, rgba, mixc } = E;
  const back = ease.back;
  const HEX = '0123456789abcdef';
  const hx = (v) => HEX[(v >> 4) & 15] + HEX[v & 15];
  const rbyte = (i, seed) => Math.floor(rnd(i, seed) * 256);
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
  // the XOR symbol: a ring with a plus
  function xor(c, x, y, r, col, a) {
    if (a <= 0) return;
    E.ring(c, x, y, r, col, 2.5, a);
    c.save(); c.globalAlpha *= a; c.strokeStyle = col; c.lineWidth = 2.5;
    c.beginPath(); c.moveTo(x - r, y); c.lineTo(x + r, y); c.moveTo(x, y - r); c.lineTo(x, y + r); c.stroke(); c.restore();
  }
  // a block-cipher box "E_K"
  function ebox(c, x, y, w, h, col, a) {
    E.panel(c, x, y, w, h, { tint: col, a, r: 10 });
    E.txt(c, 'E', x + w / 2 - 6, y + h / 2, { size: 24, w: 800, col, al: 'center', a });
    E.txt(c, 'K', x + w / 2 + 9, y + h / 2 + 9, { size: 15, w: 800, col: C.gold, al: 'center', a });
  }
  // a pop-in panel with a kicker and a line of text, centred at (x, y)
  function card(c, x, y, w, h, kicker, line, col, p, o = {}) {
    if (p <= 0) return;
    c.save(); c.translate(x, y); c.scale(0.8 + 0.2 * p, 0.8 + 0.2 * p);
    const a = clamp(p) * (o.dim == null ? 1 : o.dim);
    E.panel(c, -w / 2, -h / 2, w, h, { tint: col, glow: o.glow ? col : null, glowA: 0.5, a, r: 18 });
    E.txt(c, kicker, 0, -h / 2 + 34, { size: o.ks || 19, w: 800, col, ls: 2, al: 'center', a });
    E.txt(c, line, 0, -h / 2 + 34 + (o.gap || 40), { size: o.size || 24, w: 700, al: 'center', a, mono: o.mono, col: o.lc || C.ink });
    if (o.line2) E.txt(c, o.line2, 0, -h / 2 + 34 + (o.gap || 40) + 34, { size: o.size2 || 20, w: 600, al: 'center', a, col: C.dim });
    c.restore();
  }

  // falling columns of hex bytes (background texture)
  function hexRain(c, t, o) {
    const n = o.n || 28, a0 = o.a == null ? 1 : o.a;
    for (let i = 0; i < n; i++) {
      const x = 80 + (i / (n - 1)) * (E.W - 160) + (rnd(i, 3) - 0.5) * 30;
      const sp = 40 + rnd(i, 4) * 60;
      const len = 6 + Math.floor(rnd(i, 5) * 6);
      const y0 = ((rnd(i, 6) * 1400 + t * sp) % 1400) - 300;
      for (let k = 0; k < len; k++) {
        const y = y0 - k * 34;
        if (y < -20 || y > 1100) continue;
        const ch = HEX[Math.floor(rnd(i * 31 + k + Math.floor(t * 2 + rnd(i, 7) * 9), 8) * 16)] + HEX[Math.floor(rnd(i * 17 + k, 9) * 16)];
        const col = i % 3 === 0 ? C.cyan : i % 3 === 1 ? C.mint : C.orange;
        E.txt(c, ch, x, y, { size: 18, w: 500, mono: true, al: 'center', col, a: a0 * (k === 0 ? 0.55 : 0.22 * (1 - k / len)) });
      }
    }
  }

  // ================================================================ TITLE
  SC.title = {
    noHeader: true,
    draw(c, S) {
      const t = S.t;
      hexRain(c, t, { a: 0.8 * S.at(0, 1.5) });
      const pk = S.at(0.15, 0.8);
      E.txt(c, 'CRYPTOGRAPHY FOR PROGRAMMERS  ·  LECTURE 9', E.W / 2, 228 - (1 - pk) * 10, { size: 24, w: 700, al: 'center', col: C.cyan, ls: 6, a: pk });
      const lines = ['Authenticated', 'Encryption (AEAD)'];
      let k = 0;
      lines.forEach((title, li) => {
        const size = 100;
        const total = E.measure(c, title, size, 800);
        let x = E.W / 2 - total / 2;
        for (let i = 0; i < title.length; i++, k++) {
          const ch = title[i];
          const w = E.measure(c, ch, size, 800);
          const p = back(clamp((t - 0.3 - k * 0.025) / 0.6));
          const col = mixc(mixc(C.cyan, C.mint, clamp(k / 14)), C.orange, clamp((k - 14) / 16));
          c.save();
          c.translate(x + w / 2, 340 + li * 116 + (1 - p) * 40);
          c.scale(0.6 + 0.4 * p, 0.6 + 0.4 * p);
          E.txt(c, ch, 0, 0, { size, w: 800, al: 'center', col, a: clamp(p), glow: 26, glowCol: rgba(col, 0.6) });
          c.restore();
          x += w;
        }
      });
      c.save();
      const ul = S.at(1.0, 1.2, ease.inOut);
      const g = c.createLinearGradient(E.W / 2 - 520, 0, E.W / 2 + 520, 0);
      g.addColorStop(0, rgba(C.cyan, 0)); g.addColorStop(0.5, rgba(C.mint, 0.9)); g.addColorStop(1, rgba(C.orange, 0));
      c.fillStyle = g; c.fillRect(E.W / 2 - 520 * ul, 532, 1040 * ul, 3);
      c.restore();
      const qs = [
        ['🔒', 'Encryption hides', 'hides', C.cyan],
        ['🏷️', 'A MAC proves', 'proves', C.orange],
        ['🧩', 'AEAD: both at once', 'both', C.mint],
      ];
      qs.forEach((q, i) => {
        const p = back(clamp((t - S.w(0, q[2])) / 0.6));
        if (p <= 0) return;
        const x = 390 + i * 570, y = 720;
        c.save(); c.translate(x, y); c.scale(0.7 + 0.3 * p, 0.7 + 0.3 * p);
        E.panel(c, -230, -80, 460, 160, { tint: q[3], glow: q[3], glowA: 0.6, a: clamp(p), r: 24 });
        E.emoji(c, q[0], 0, -28, 52, clamp(p));
        E.txt(c, q[1], 0, 42, { size: 28, w: 700, al: 'center', a: clamp(p) });
        c.restore();
      });
    },
  };

  // ================================================================ MALLEABLE
  SC.malleable = {
    head: 'Encryption alone is {malleable}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const data = 'pay 100';
      const X0 = 420, CW = 92, Y0 = 260;
      const flip = S.pw(1, 'flips one', 0.5);
      const fp = S.pw(1, 'same plaintext bit', 0.5);
      const rows = [
        ['plaintext', C.ink, Y0],
        ['keystream', C.orange, Y0 + 90],
        ['ciphertext', C.cyan, Y0 + 200],
      ];
      rows.forEach((r, j) => E.txt(c, r[0], X0 - 24, r[2] + 28, { size: 21, w: 700, col: r[1], al: 'right', a: a0 * S.p(0, 0.5, j * 0.3) }));
      for (let i = 0; i < data.length; i++) {
        const q = clamp(S.p(0, 1.4) * 1.6 - i * 0.08);
        const ks = rbyte(i, 61), dv = data.charCodeAt(i);
        const hot = i === 4;
        cell(c, X0 + i * CW, Y0, CW - 10, 56, data[i] === ' ' ? '␣' : data[i], C.ink, a0 * q, { size: 24, fillA: 0.08 });
        cell(c, X0 + i * CW, Y0 + 90, CW - 10, 56, hx(ks), C.orange, a0 * q, { size: 21 });
        xor(c, X0 + i * CW + (CW - 10) / 2, Y0 + 173, 12, C.dim, a0 * q);
        const cv = hot && flip > 0.5 ? (dv ^ ks ^ 0x08) : (dv ^ ks);
        cell(c, X0 + i * CW, Y0 + 200, CW - 10, 56, hx(cv), hot && flip > 0 ? C.pink : C.cyan, a0 * clamp(q * 1.4 - 0.4), { size: 21, glow: hot ? flip : 0 });
      }
      // Mallory
      const pm = S.p(1, 0.6);
      const mx = X0 + 4 * CW + (CW - 10) / 2;
      E.emoji(c, '🦹', mx, Y0 + 340, 52, pm);
      E.txt(c, 'Mallory: ciphertext ⊕ 08 (one bit)', mx, Y0 + 400, { size: 21, w: 700, al: 'center', col: C.pink, a: pm });
      E.arrow(c, [[mx, Y0 + 305], [mx, Y0 + 262]], pm, { col: C.pink, lw: 3 });
      // Bob decrypts
      const pb = S.pw(1, 'pay 100 becomes', 0.6);
      E.panel(c, 1240, 230, 560, 390, { tint: C.cyan, a: pb, r: 22 });
      E.emoji(c, '👨', 1320, 290, 44, pb);
      E.txt(c, 'BOB DECRYPTS', 1370, 290, { size: 20, w: 800, col: C.cyan, ls: 3, a: pb });
      const out = fp > 0.5 ? 'pay 900' : 'pay 100';
      for (let i = 0; i < 7; i++) {
        const hot = i === 4 && fp > 0.5;
        cell(c, 1280 + i * 70, 360, 62, 64, out[i] === ' ' ? '␣' : out[i], hot ? C.pink : C.ink, pb, { size: 28, fillA: hot ? 0.3 : 0.08, glow: hot ? 1 : 0 });
      }
      E.txt(c, "'1' (0x31) → '9' (0x39)", 1520, 460, { size: 21, w: 600, mono: true, al: 'center', col: C.pink, a: pb * fp });
      const p2 = S.pw(1, 'with no error', 0.6, 0, back);
      E.check(c, 1320, 560, 34, C.mint, clamp(p2), pb);
      E.txt(c, 'no error, no warning', 1360, 560, { size: 26, w: 700, col: C.mint, a: clamp(p2) });
      const p3 = S.pw(1, 'never proves', 0.6, 0, back);
      E.chip(c, 960, 800, 'encryption hides data; it does not prove integrity', { col: C.pink, size: 28, a: clamp(p3), s: 0.7 + 0.3 * p3 });
      void t;
    },
  };

  // ================================================================ ENCRYPT-THEN-MAC
  SC.etm = {
    head: 'The older recipe: {encrypt-then-MAC}',
    draw(c, S) {
      const t = S.t;
      const aTop = 1;
      // sender row
      const Y = 300;
      const p0 = S.p(0, 0.6);
      E.txt(c, 'SENDER', 110, 245, { size: 19, w: 800, col: S.col, ls: 3, a: p0 * aTop });
      cell(c, 110, Y - 30, 180, 60, 'plaintext', C.ink, p0 * aTop, { size: 21, fillA: 0.08, mono: false });
      E.arrow(c, [[300, Y], [370, Y]], p0, { col: S.col, lw: 3, a: aTop });
      E.node(c, 380, Y - 55, 230, 110, 'AES-CBC / CTR', { col: C.cyan, a: p0 * aTop, size: 22 });
      E.txt(c, 'key K₁', 495, Y + 80, { size: 20, w: 700, col: C.gold, al: 'center', a: p0 * aTop });
      E.arrow(c, [[620, Y], [690, Y]], S.p(0, 0.6, 0.5), { col: S.col, lw: 3, a: aTop });
      const pc = S.p(0, 0.6, 0.8);
      cell(c, 700, Y - 30, 110, 60, 'IV', C.violet, pc * aTop, { size: 21 });
      cell(c, 815, Y - 30, 260, 60, 'ciphertext', C.cyan, pc * aTop, { size: 21 });
      const p1 = S.pw(1, 'H mack', 0.6);
      E.arrow(c, [[1085, Y], [1155, Y]], p1, { col: S.col, lw: 3, a: aTop });
      E.node(c, 1165, Y - 55, 230, 110, 'HMAC-SHA256', { col: C.orange, a: p1 * aTop, size: 22 });
      E.txt(c, 'key K₂', 1280, Y + 80, { size: 20, w: 700, col: C.gold, al: 'center', a: p1 * aTop });
      E.arrow(c, [[1405, Y], [1475, Y]], S.pw(1, 'tag along', 0.5), { col: S.col, lw: 3, a: aTop });
      const pt = S.pw(1, 'tag along', 0.6, 0, back);
      cell(c, 1485, Y - 30, 300, 60, 'IV || ciphertext || tag', C.gold, clamp(pt) * aTop, { size: 20 });
      // receiver row
      const Y2 = 560;
      const p2 = S.p(2, 0.6);
      E.txt(c, 'RECEIVER', 110, 505, { size: 19, w: 800, col: S.col, ls: 3, a: p2 * aTop });
      cell(c, 110, Y2 - 30, 300, 60, 'IV || ciphertext || tag', C.gold, p2 * aTop, { size: 20 });
      E.arrow(c, [[420, Y2], [490, Y2]], p2, { col: S.col, lw: 3, a: aTop });
      const pv = S.pw(2, 'tag first', 0.6);
      E.node(c, 500, Y2 - 60, 380, 120, '1. check the tag', { col: C.orange, a: pv * aTop, size: 24 });
      E.txt(c, 'constant time (MessageDigest.isEqual)', 690, Y2 - 82, { size: 18, w: 600, col: C.orange, al: 'center', a: pv * aTop });
      const pok = S.pw(2, 'only decrypts', 0.6);
      E.arrow(c, [[890, Y2], [960, Y2]], pok, { col: C.mint, lw: 3, a: aTop });
      E.txt(c, 'match', 925, Y2 - 22, { size: 18, w: 700, col: C.mint, al: 'center', a: pok * aTop });
      E.node(c, 970, Y2 - 60, 320, 120, '2. decrypt', { col: C.cyan, a: pok * aTop, size: 24 });
      E.arrow(c, [[690, Y2 + 70], [690, Y2 + 130]], pok, { col: C.red, lw: 3, a: aTop });
      E.txt(c, 'no match → reject, decrypt nothing', 690, Y2 + 160, { size: 21, w: 700, col: C.red, al: 'center', a: pok * aTop });
      const pg = S.pw(2, 'only decrypts', 0.6, 0.4, back);
      E.check(c, 1360, Y2, 40, C.mint, clamp(pg), aTop);
      void t;
    },
  };

  // ================================================================ WHY THE ORDER MATTERS
  SC.orders = {
    head: 'Why the {order} matters',
    draw(c, S) {
      const k = cur(S, 4);
      const cols = [
        { x: 110, col: C.red, title: 'MAC-THEN-ENCRYPT', beat: 0, on: k <= 1 },
        { x: 690, col: C.gold, title: 'ENCRYPT-AND-MAC', beat: 2, on: k === 2 },
        { x: 1270, col: C.mint, title: 'ENCRYPT-THEN-MAC', beat: 3, on: k === 3 },
      ];
      const W = 550;
      cols.forEach((o) => {
        const p = S.p(o.beat, 0.6);
        const a = p * (o.on ? 1 : 0.45);
        E.panel(c, o.x, 225, W, 560, { tint: o.col, glow: o.on ? o.col : null, glowA: 0.4, a, r: 22 });
        E.txt(c, o.title, o.x + W / 2, 265, { size: 21, w: 800, col: o.col, ls: 3, al: 'center', a });
        E.txt(c, 'the receiver:', o.x + 30, 310, { size: 19, w: 600, col: C.dim, a });
      });
      // column 1: decrypt, unpad, then MAC
      {
        const x = 140, dimA = k <= 1 ? 1 : 0.45;
        const steps = [
          ['1. decrypt (CBC)', S.pw(0, 'decrypt and unpad', 0.5)],
          ['2. check and remove the padding', S.pw(0, 'unpad', 0.5, 0.3)],
          ['3. only now: check the MAC', S.pw(0, 'check the mack', 0.5)],
        ];
        steps.forEach((s, i) => {
          const hot = i === 1 && S.t >= S.b(1);
          cell(c, x, 340 + i * 90, 490, 62, s[0], hot ? C.red : C.ink, s[1] * dimA, { size: 21, mono: false, fillA: hot ? 0.3 : 0.08, glow: hot ? 1 - S.p(2) : 0 });
          if (i < 2) E.arrow(c, [[x + 245, 404 + i * 90], [x + 245, 428 + i * 90]], s[1], { col: C.dim, lw: 2.5, a: dimA });
        });
        const p1 = S.pw(1, 'Padding errors', 0.5, 0, back);
        E.arrow(c, [[x + 490, 461], [x + 515, 461], [x + 515, 640], [x + 400, 640]], clamp(p1), { col: C.red, lw: 2.5, a: dimA });
        E.txt(c, 'bad padding ≠ bad MAC', x + 245, 640, { size: 22, w: 700, col: C.red, al: 'center', a: clamp(p1) * dimA });
        E.chip(c, x + 245, 700, 'a padding oracle (Lecture 6)', { col: C.red, size: 22, a: clamp(p1) * dimA, s: 0.7 + 0.3 * clamp(p1) });
        const pl = S.pw(1, 'timing alone', 0.5);
        E.txt(c, 'Lucky 13: read from timing alone', x + 245, 755, { size: 19, w: 600, col: C.dim, al: 'center', a: pl * dimA });
      }
      // column 2: same plaintext, same tag
      {
        const x = 720, a2 = S.p(2, 0.5) * (k === 2 ? 1 : 0.45);
        ['msg 1', 'msg 2'].forEach((m, i) => {
          const y = 350 + i * 150;
          const q = S.pw(2, 'in the clear', 0.5, i * 0.4) * (k === 2 ? 1 : 0.45);
          E.txt(c, m + ': "pay 100"', x, y, { size: 21, w: 700, col: C.ink, a: a2 });
          cell(c, x, y + 25, 300, 54, hexStr(10, 140 + i * 7), C.cyan, q, { size: 19 });
          cell(c, x + 315, y + 25, 175, 54, '3f9a07c1', C.gold, q, { size: 19, glow: S.pw(2, 'Same plaintext', 0.5) * (1 - S.p(3)) });
          E.txt(c, 'ciphertext', x + 150, y + 102, { size: 17, w: 600, col: C.dim, al: 'center', a: q });
          E.txt(c, 'MAC(plaintext)', x + 402, y + 102, { size: 17, w: 600, col: C.gold, al: 'center', a: q });
        });
        const pe = S.pw(2, 'which messages repeat', 0.5, 0, back) * (k === 2 ? 1 : 0.45);
        E.chip(c, x + 245, 700, 'equal tags reveal equal plaintexts', { col: C.gold, size: 22, a: clamp(pe), s: 0.7 + 0.3 * clamp(pe) });
      }
      // column 3: tag first
      {
        const x = 1300, a3 = S.p(3, 0.5);
        cell(c, x, 340, 490, 62, '1. check the tag on the ciphertext', C.mint, a3, { size: 21, mono: false });
        E.arrow(c, [[x + 245, 404], [x + 245, 428]], a3, { col: C.mint, lw: 2.5 });
        cell(c, x, 430, 490, 62, '2. decrypt (only on a match)', C.ink, a3, { size: 21, mono: false, fillA: 0.08 });
        const pr = S.pw(3, 'unread', 0.5, 0, back);
        E.cross(c, x + 40, 560, 22, C.red, clamp(pr), a3);
        E.txt(c, 'a forgery stops at step 1', x + 80, 560, { size: 22, w: 700, col: C.mint, a: clamp(pr) });
        const pw = S.pw(3, 'easy to get wrong', 0.5, 0, back);
        E.chip(c, x + 245, 700, 'safe, but two keys, two steps', { col: C.mint, size: 22, a: clamp(pw), s: 0.7 + 0.3 * clamp(pw) });
      }
      const pf = S.pw(3, 'easy to get wrong', 0.6, 0.6, back);
      E.chip(c, 960, 850, 'so: one primitive that gets the order right for you', { col: S.col, size: 26, a: clamp(pf), s: 0.7 + 0.3 * clamp(pf) });
    },
  };
  // ================================================================ AEAD
  SC.aead = {
    head: '{AEAD}: authenticated encryption with associated data',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3) + 1;
      // the box
      const p0 = S.p(0, 0.7, 0, back);
      const BX = 760, BY = 250, BW = 400, BH = 340;
      E.panel(c, BX, BY, BW, BH, { tint: S.col, glow: S.col, glowA: 0.4 + 0.2 * Math.sin(t * 2), a: clamp(p0) * (k === 3 ? 0.5 : 1), r: 26 });
      E.emoji(c, '🧩', BX + BW / 2, BY + 120, 70, clamp(p0) * (k === 3 ? 0.5 : 1));
      E.txt(c, 'AEAD encrypt', BX + BW / 2, BY + 215, { size: 34, w: 800, al: 'center', col: S.col, a: clamp(p0) * (k === 3 ? 0.5 : 1) });
      E.txt(c, 'AES-GCM · ChaCha20-Poly1305', BX + BW / 2, BY + 265, { size: 20, w: 600, al: 'center', col: C.dim, a: clamp(p0) * (k === 3 ? 0.5 : 1) });
      // inputs
      const ins = [
        ['key', 'secret', C.gold, 'a key'],
        ['nonce', 'unique, public', C.violet, 'a nonce'],
        ['plaintext', 'secret', C.ink, 'the plaintext'],
        ['associated data', 'optional, public', C.blue, 'associated data'],
      ];
      ins.forEach((it, i) => {
        const q = S.pw(1, it[3], 0.5, 0, back);
        if (q <= 0) return;
        const y = BY + 40 + i * 82;
        const a = clamp(q) * (k === 3 ? 0.5 : 1);
        cell(c, 120, y - 30, 420, 60, '', it[2], a, { fillA: 0.14 });
        E.txt(c, it[0], 145, y - 2, { size: 24, w: 700, col: it[2] === C.ink ? C.ink : it[2], a });
        E.txt(c, it[1], 520, y, { size: 18, w: 600, col: C.dim, al: 'right', a });
        E.arrow(c, [[550, y], [BX - 10, lerp(y, BY + BH / 2, 0.6)]], q, { col: it[2], lw: 2.5, a });
      });
      // outputs
      const po = S.pw(1, 'Out comes', 0.6, 0, back);
      const ao = clamp(po) * (k === 3 ? 0.5 : 1);
      E.arrow(c, [[BX + BW + 10, BY + BH / 2], [BX + BW + 90, BY + BH / 2]], po, { col: S.col, lw: 3, a: ao });
      cell(c, 1270, BY + BH / 2 - 35, 330, 70, 'ciphertext', C.cyan, ao, { size: 24 });
      cell(c, 1605, BY + BH / 2 - 35, 130, 70, 'tag', C.mint, ao, { size: 24, glow: 0.6 });
      E.txt(c, 'same length as the plaintext', 1435, BY + BH / 2 + 62, { size: 18, w: 600, col: C.dim, al: 'center', a: ao });
      E.txt(c, '16 bytes', 1670, BY + BH / 2 + 62, { size: 18, w: 600, col: C.mint, al: 'center', a: ao });
      // beat 3: decryption: all or nothing
      const p3 = S.p(2, 0.6);
      E.panel(c, 150, 650, 1620, 220, { tint: C.mint, a: p3, r: 22 });
      E.txt(c, 'AEAD DECRYPT', 190, 692, { size: 20, w: 800, col: C.mint, ls: 3, a: p3 });
      cell(c, 190, 730, 440, 64, 'key, nonce, AD, ciphertext || tag', C.ink, p3, { size: 20, fillA: 0.08 });
      E.arrow(c, [[640, 762], [740, 762]], p3, { col: C.mint, lw: 3 });
      E.node(c, 750, 712, 260, 100, 'check tag', { col: C.mint, a: p3, size: 24 });
      const pa = S.pw(2, 'or it fails', 0.6, 0, back);
      E.arrow(c, [[1020, 742], [1180, 712]], pa, { col: C.mint, lw: 3 });
      E.arrow(c, [[1020, 782], [1180, 812]], pa, { col: C.red, lw: 3 });
      E.check(c, 1210, 712, 26, C.mint, clamp(pa), p3);
      E.txt(c, 'the exact plaintext', 1250, 712, { size: 24, w: 700, col: C.mint, a: clamp(pa) });
      E.cross(c, 1210, 812, 22, C.red, clamp(pa), p3);
      E.txt(c, 'an error, and no plaintext at all', 1250, 812, { size: 24, w: 700, col: C.red, a: clamp(pa) });
      const pn = S.pw(2, 'Nothing in between', 0.6, 0, back);
      E.chip(c, 960, 620, 'nothing in between', { col: C.mint, size: 24, a: clamp(pn), s: 0.7 + 0.3 * pn });
    },
  };

  // ================================================================ AES-GCM STRUCTURE
  SC.gcm = {
    head: '{AES-GCM}: counter blocks and a one-time mask',
    draw(c, S) {
      const k = cur(S, 4);
      // the 16-byte counter block
      const p0 = S.pw(0, 'Each counter block', 0.8);
      const BX = 120, BW = 54;
      E.txt(c, 'one 16-byte counter block', BX, 232, { size: 20, w: 700, col: C.dim, a: p0 });
      for (let i = 0; i < 16; i++) {
        const q = clamp(p0 * 2.2 - i * 0.07);
        const isCtr = i >= 12;
        const lab = isCtr ? ['00', '00', '00', '02'][i - 12] : hx(rbyte(i, 210));
        cell(c, BX + i * (BW + 4), 250, BW, 50, lab, isCtr ? C.gold : C.violet, q, { size: 18 });
      }
      E.txt(c, '96-bit nonce (12 bytes)', BX + 6 * (BW + 4), 326, { size: 19, w: 700, col: C.violet, al: 'center', a: S.pw(0, '96-bit nonce', 0.5) });
      E.txt(c, '32-bit counter', BX + 14 * (BW + 4) - 2, 326, { size: 19, w: 700, col: C.gold, al: 'center', a: S.pw(0, '32-bit counter', 0.5) });
      // the limit
      const p2 = S.p(2, 0.6, 0, back);
      if (p2 > 0) {
        E.panel(c, 1110, 222, 720, 120, { tint: C.gold, glow: k === 2 ? C.gold : null, glowA: 0.5, a: clamp(p2) * (k === 2 ? 1 : 0.6), r: 18 });
        E.txt(c, '(2³² − 2) blocks × 16 bytes', 1470, 262, { size: 28, w: 800, al: 'center', col: C.ink, a: clamp(p2) });
        E.txt(c, '= 68,719,476,704 bytes ≈ 64 GB per message', 1470, 306, { size: 24, w: 700, al: 'center', col: C.gold, a: S.pw(2, '64 gigabytes', 0.5) });
      }
      // columns: counter 1 (mask), 2, 3, 4 (data)
      const xs = [270, 690, 1110, 1530];
      xs.forEach((cx, i) => {
        const q = i === 0 ? S.pw(1, 'set aside', 0.6) : S.pw(1, 'data uses', 0.6, (i - 1) * 0.35);
        const dimA = i === 0 ? 1 : (k === 3 ? 0.55 : 1);
        cell(c, cx - 130, 380, 260, 54, 'nonce || ' + (i + 1), i === 0 ? C.gold : C.violet, q * dimA, { size: 21 });
        E.arrow(c, [[cx, 438], [cx, 462]], q, { col: C.dim, lw: 2.5, a: dimA });
        E.node(c, cx - 70, 466, 140, 62, 'AES_K', { col: C.cyan, a: q * dimA, size: 22, mono: true });
        E.arrow(c, [[cx, 532], [cx, 556]], q, { col: C.dim, lw: 2.5, a: dimA });
        if (i === 0) {
          cell(c, cx - 130, 560, 260, 56, 'mask M', C.gold, q, { size: 22, glow: k === 3 ? 1 : 0.3 });
          E.txt(c, 'kept for the tag', cx, 646, { size: 19, w: 600, col: C.gold, al: 'center', a: q });
        } else {
          cell(c, cx - 130, 560, 260, 50, 'keystream', C.orange, q * dimA, { size: 20, mono: false });
          xor(c, cx, 636, 13, C.dim, q * dimA);
          E.txt(c, 'P' + i, cx + 26, 637, { size: 20, w: 700, col: C.ink, a: q * dimA });
          cell(c, cx - 130, 662, 260, 50, 'C' + i, C.cyan, q * dimA, { size: 21 });
        }
      });
      // the tag
      const p3 = S.p(3, 0.6);
      if (p3 > 0) {
        const pt = S.pw(3, 'one-time mask', 0.6, 0, back);
        E.panel(c, 330, 760, 1260, 100, { tint: C.mint, glow: C.mint, glowA: 0.3 * pt, a: p3, r: 20 });
        E.rich(c, [['tag  =  ', C.ink, 800], ['GHASH(AAD, C)', C.gold, 800], ['  ⊕  ', C.dim, 800], ['AES_K(nonce ‖ 1)', C.gold, 800]], 960, 810, { size: 34, al: 'center', a: p3 });
        E.arrow(c, [[270, 650], [270, 810], [325, 810]], pt, { col: C.gold, lw: 3, dash: [8, 6] });
      }
    },
  };

  // ================================================================ GHASH
  SC.ghash = {
    head: '{GHASH}: a polynomial evaluated at a secret point H',
    draw(c, S) {
      const k = cur(S, 6);
      // H = AES_K(0)
      const p0 = S.pw(0, 'hash key H', 0.6);
      cell(c, 120, 226, 300, 56, '00 00 … 00', C.faint, p0, { size: 21 });
      E.arrow(c, [[430, 254], [480, 254]], p0, { col: C.dim, lw: 2.5 });
      E.node(c, 488, 222, 140, 64, 'AES_K', { col: C.cyan, a: p0, size: 22, mono: true });
      E.arrow(c, [[636, 254], [686, 254]], p0, { col: C.dim, lw: 2.5 });
      cell(c, 694, 226, 110, 56, 'H', C.gold, p0, { size: 28, glow: 0.6 });
      E.txt(c, 'secret; the same for every message under this key', 830, 254, { size: 20, w: 600, col: C.gold, a: S.pw(0, 'all-zero block', 0.5) });
      const pP = S.pw(0, 'Poly thirteen', 0.5);
      E.txt(c, 'like Poly1305\'s r (Lecture 5)', 1830, 300, { size: 18, w: 600, col: C.dim, al: 'right', a: pP * (1 - S.p(2)) });
      // the blocks
      const blocks = [['AAD', C.blue, 'X1', 'A A D'], ['C1', C.cyan, 'X2', 'the ciphertext'], ['C2', C.cyan, 'X3', 'the ciphertext'], ['lengths', C.violet, 'X4', 'lengths block']];
      blocks.forEach((b, i) => {
        const q = S.pw(1, b[3], 0.5, i === 2 ? 0.3 : 0, back);
        cell(c, 160 + i * 300, 330, 240, 56, b[0], b[1], clamp(q), { size: 22 });
        E.txt(c, '16 bytes', 280 + i * 300, 410, { size: 17, w: 600, col: C.dim, al: 'center', a: clamp(q) });
      });
      E.txt(c, 'lengths = len(AAD) ‖ len(C), in bits, 64 bits each', 1400, 358, { size: 19, w: 600, col: C.violet, a: S.pw(1, 'lengths block', 0.5) });
      // the polynomial
      const terms = [['AAD·H⁴', C.blue, 'times H to the 4'], ['  ⊕  ', C.dim, 'times H to the 4'], ['C1·H³', C.cyan, 'C 1 times'], ['  ⊕  ', C.dim, 'C 1 times'], ['C2·H²', C.cyan, 'C 2 times'], ['  ⊕  ', C.dim, 'C 2 times'], ['lengths·H', C.violet, 'lengths times']];
      const segs = [['GHASH  =  ', C.gold, 800, S.p(2, 0.5)]].concat(terms.map((t) => [t[0], t[1], 800, S.pw(2, t[2], 0.5)]));
      // draw manually so each term fades in on its word
      const size = 38;
      let total = 0; segs.forEach((s) => { total += E.measure(c, s[0], size, 800); });
      let x = 960 - total / 2;
      segs.forEach((s) => { E.txt(c, s[0], x, 490, { size, w: 800, col: s[1], a: s[3] }); x += E.measure(c, s[0], size, 800); });
      E.txt(c, 'Poly1305 (Lecture 5):  c₁·r⁴ + c₂·r³ + c₃·r² + c₄·r  mod 2¹³⁰ − 5, then + s', 960, 548, { size: 21, w: 600, col: C.dim, al: 'center', a: S.p(2, 0.6, 1.5) });
      // plus and times
      const pX = S.pw(3, 'Plus is', 0.5, 0, back), pT = S.pw(3, 'times is', 0.5, 0, back);
      E.chip(c, 520, 620, '⊕ "plus" = XOR', { col: C.gold, size: 24, a: clamp(pX), s: 0.7 + 0.3 * clamp(pX) });
      E.chip(c, 1250, 620, '· "times" = multiply 128-bit blocks: GF(2¹²⁸), like Lecture 7\'s GF(2⁸)', { col: C.gold, size: 22, a: clamp(pT), s: 0.7 + 0.3 * clamp(pT) });
      // the chain
      const p4 = S.p(4, 0.6);
      const CY = 780;
      if (p4 > 0) {
        cell(c, 110, CY - 28, 60, 56, '0', C.faint, p4, { size: 22 });
        const labs = ['AAD', 'C1', 'C2', 'len'];
        const run = clamp((S.t - S.b(4) - 0.4) / Math.max(1, S.e(4) - S.b(4) - 0.2));
        for (let i = 0; i < 4; i++) {
          const xo = 250 + i * 290;
          const on = run * 4 > i;
          E.arrow(c, [[i === 0 ? 172 : xo - 150, CY], [xo - 22, CY]], p4, { col: C.dim, lw: 2.5 });
          cell(c, xo - 45, CY - 102, 90, 44, labs[i], blocks[i][1], p4, { size: 19 });
          E.arrow(c, [[xo, CY - 56], [xo, CY - 22]], p4, { col: blocks[i][1], lw: 2.5 });
          E.ring(c, xo, CY, 20, on ? C.gold : C.ink, 2.5, p4, 1);
          E.txt(c, '+', xo, CY + 1, { size: 28, w: 700, al: 'center', col: on ? C.gold : C.ink, a: p4 });
          E.arrow(c, [[xo + 22, CY], [xo + 48, CY]], p4, { col: C.dim, lw: 2.5 });
          cell(c, xo + 52, CY - 26, 86, 52, '× H', C.gold, p4, { size: 22, glow: on ? 0.8 : 0 });
        }
        // travelling dot
        if (run > 0 && run < 1) {
          const pts = [[170, CY], [1300, CY]];
          const pt = E.pointAt(pts, run);
          E.dot(c, pt[0], pt[1], 9, C.gold, 1, true);
        }
        // mask
        const p5 = S.p(5, 0.6);
        E.arrow(c, [[1250, CY], [1408, CY]], Math.max(p5, 0), { col: C.dim, lw: 2.5 });
        if (p5 > 0) {
          E.ring(c, 1430, CY, 20, C.gold, 2.5, p5, 1);
          E.txt(c, '+', 1430, CY + 1, { size: 28, w: 700, al: 'center', col: C.gold, a: p5 });
          cell(c, 1385, CY - 102, 90, 44, 'M', C.gold, p5, { size: 20 });
          E.arrow(c, [[1430, CY - 56], [1430, CY - 22]], p5, { col: C.gold, lw: 2.5 });
          E.arrow(c, [[1452, CY], [1500, CY]], p5, { col: C.mint, lw: 3 });
          const pt = S.pw(5, 'hides the value', 0.6, 0, back);
          cell(c, 1506, CY - 30, 150, 60, 'tag', C.mint, p5, { size: 24, glow: pt });
          E.txt(c, 'M is like Poly1305\'s s: it hides the value (if the nonce is new)', 960, 868, { size: 22, w: 700, col: C.mint, al: 'center', a: clamp(pt) });
        }
      }
      void k;
    },
  };

  // ================================================================ ChaCha20-Poly1305
  SC.chacha = {
    head: '{ChaCha20-Poly1305}: a fresh Poly1305 key per message',
    draw(c, S) {
      const k = cur(S, 5);
      const p0 = S.p(0, 0.6, 0, back);
      E.chip(c, 640, 245, 'ChaCha20 (Lecture 8)', { col: C.orange, size: 24, a: clamp(p0) });
      E.txt(c, '+', 960, 246, { size: 34, w: 800, al: 'center', col: C.dim, a: clamp(p0) });
      E.chip(c, 1280, 245, 'Poly1305 (Lecture 5)', { col: C.mint, size: 24, a: clamp(p0) });
      // block 0
      const p1 = S.pw(1, 'block counter zero', 0.6);
      const d1 = k >= 2 ? 0.6 : 1;
      E.node(c, 110, 310, 430, 70, 'ChaCha20(key, nonce, counter 0)', { col: C.orange, a: p1 * d1, size: 22 });
      E.arrow(c, [[548, 345], [600, 345]], p1, { col: C.dim, lw: 2.5, a: d1 });
      const pk = S.pw(1, 'first 32 bytes', 0.6);
      const pd = S.pw(1, 'thrown away', 0.6);
      const segs = [['r: bytes 0–15', C.mint, pk], ['s: bytes 16–31', C.mint, pk], ['bytes 32–47', C.faint, 0], ['bytes 48–63', C.faint, 0]];
      segs.forEach((s, i) => {
        const x = 610 + i * 300;
        const discard = i >= 2;
        const a = p1 * d1 * (discard ? 1 - 0.75 * pd : 1);
        cell(c, x, 315, 290, 60, s[0], s[1], a, { size: 20, glow: discard ? 0 : s[2] * (k === 1 ? 1 : 0.3), fillA: discard ? 0.06 : 0.18 });
        if (discard && pd > 0) E.cross(c, x + 145, 345, 18, C.red, pd, a);
      });
      E.txt(c, '64 bytes from block 0', 1210, 300 - 4, { size: 18, w: 600, col: C.dim, al: 'center', a: p1 * d1 * (1 - pk) });
      E.arrow(c, [[910, 380], [910, 418]], pk, { col: C.mint, lw: 3, a: d1 });
      E.txt(c, 'this message\'s one-time Poly1305 key (r, s)', 910, 444, { size: 22, w: 700, col: C.mint, al: 'center', a: pk * d1 });
      // data: counters 1, 2, 3
      const p2 = S.p(2, 0.6);
      const d2 = k >= 3 ? 0.6 : 1;
      for (let i = 0; i < 3; i++) {
        const q = S.p(2, 0.5, i * 0.3);
        cell(c, 110 + i * 330, 500, 310, 52, 'counter ' + (i + 1) + ': 64 bytes', C.orange, q * d2, { size: 20, mono: false });
      }
      E.txt(c, '…  ⊕ plaintext', 1110, 527, { size: 22, w: 700, col: C.ink, a: p2 * d2 });
      E.arrow(c, [[600, 556], [600, 580]], p2, { col: C.dim, lw: 2.5, a: d2 });
      cell(c, 110, 584, 970, 48, 'ciphertext', C.cyan, p2 * d2, { size: 21 });
      // the MAC input
      const p3 = S.p(3, 0.5);
      const parts = [['AAD', C.blue, 180, 'the A A D'], ['pad', C.faint, 90, 'zero padding'], ['ciphertext', C.cyan, 400, 'the ciphertext'], ['pad', C.faint, 90, 'more padding'], ['len(AAD)', C.violet, 170, 'two lengths'], ['len(C)', C.violet, 170, 'two lengths']];
      let x = 110;
      E.txt(c, 'Poly1305(r, s) runs over:', 110, 676, { size: 20, w: 700, col: C.mint, a: p3 });
      parts.forEach((pt) => {
        const q = S.pw(3, pt[3], 0.5);
        cell(c, x, 700, pt[2] - 8, 56, pt[0], pt[1], q, { size: 20, fillA: pt[0] === 'pad' ? 0.06 : 0.18 });
        x += pt[2];
      });
      const pg = S.pw(3, 'two lengths', 0.6, 0.4, back);
      E.arrow(c, [[x + 4, 728], [x + 70, 728]], clamp(pg), { col: C.mint, lw: 3 });
      cell(c, x + 78, 700, 200, 56, '16-byte tag', C.mint, clamp(pg), { size: 21, glow: 0.5 });
      E.txt(c, 'pads: zeros to a 16-byte boundary; lengths: 8 bytes each', 110, 790, { size: 18, w: 600, col: C.dim, a: pg });
      const p4 = S.p(4, 0.6, 0, back);
      E.chip(c, 960, 860, 'both safe defaults: AES-GCM with AES hardware · ChaCha20 in plain software', { col: S.col, size: 24, a: clamp(p4), s: 0.7 + 0.3 * clamp(p4) });
    },
  };
  // ================================================================ CBC-MAC and CMAC
  SC.cbcmac = {
    head: 'CBC-MAC: only safe at {one fixed length}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const xorC = (x, y, a, col) => {
        if (a <= 0) return;
        E.ring(c, x, y, 22, col || C.ink, 2.5, a, 1);
        E.txt(c, '+', x, y + 1, { size: 30, w: 700, al: 'center', col: col || C.ink, a });
      };
      const aes = (x, y, a, col, hot) => E.node(c, x - 60, y - 36, 120, 72, 'AES', { col: col || S.col, a, size: 26, mono: true, hot: hot || 0 });
      // beat 0: the generic chain, 3 blocks
      const dimA = 1 - 0.55 * S.p(1, 0.6) * (1 - S.p(3, 0.5));
      const ya = 400;
      E.txt(c, 'tag = the last block of AES-CBC with IV = 0', 140, 245, { size: 26, w: 700, col: C.ink, a: a0 * dimA });
      E.node(c, 120, ya - 32, 90, 64, '0', { col: C.faint, a: a0 * dimA, mono: true, size: 26 });
      const xs = [330, 730, 1130];
      xs.forEach((x, i) => {
        const pb = clamp((t - 0.4 - i * 0.6) / 0.5) * a0 * dimA;
        const last = i === 2;
        E.chip(c, x, 300, 'm' + (i + 1), { col: C.cyan, size: 24, mono: true, a: pb, w: 90 });
        E.arrow(c, [[x, 318], [x, ya - 26]], 1, { col: C.cyan, lw: 2.5, a: pb });
        E.arrow(c, [[i === 0 ? 210 : x - 194, ya], [x - 26, ya]], 1, { col: C.gold, lw: 2.5, a: pb });
        xorC(x, ya, pb);
        E.arrow(c, [[x + 24, ya], [x + 56, ya]], 1, { col: C.gold, lw: 2.5, a: pb });
        aes(x + 120, ya, pb);
        if (last) {
          E.arrow(c, [[x + 182, ya], [x + 300, ya]], 1, { col: C.gold, lw: 2.5, a: pb });
          const tagLab = S.p(3, 0.4) > 0 ? 'CMAC tag' : 'tag';
          E.chip(c, x + 400, ya, tagLab, { col: C.gold, size: 26, a: pb, w: 190 });
        }
      });
      // beat 3: CMAC adds a subkey on the last block
      const pk = S.p(3, 0.6);
      if (pk > 0) {
        E.chip(c, 1130, 520, 'K₁', { col: C.violet, size: 24, mono: true, a: pk, w: 80 });
        E.arrow(c, [[1130, 500], [1130, ya + 26]], pk, { col: C.violet, lw: 3, a: pk });
        E.txt(c, 'CMAC: a secret subkey (from AES_K(0)) goes into the last block', 1190, 520, { size: 20, w: 700, col: C.violet, a: pk });
      }
      // beats 1-2: the forgery from two tagged one-block messages
      const pf = S.p(1, 0.6) * (1 - 0.6 * S.p(3, 0.5));
      if (pf > 0) {
        const yb = 700;
        E.txt(c, 'known:  tag(m1) = t1   tag(m2) = t2', 140, 566, { size: 24, w: 700, mono: true, col: C.dim, a: pf });
        const p2 = S.p(2, 0.5) * pf;
        if (p2 > 0) {
          E.node(c, 120, yb - 32, 90, 64, '0', { col: C.faint, a: p2, mono: true, size: 26 });
          E.chip(c, 330, 630, 'm1', { col: C.cyan, size: 22, mono: true, a: p2, w: 80 });
          E.arrow(c, [[330, 646], [330, yb - 26]], 1, { col: C.cyan, lw: 2.5, a: p2 });
          E.arrow(c, [[210, yb], [304, yb]], 1, { col: C.gold, lw: 2.5, a: p2 });
          xorC(330, yb, p2);
          E.arrow(c, [[354, yb], [386, yb]], 1, { col: C.gold, lw: 2.5, a: p2 });
          aes(450, yb, p2);
          const pt1 = S.pw(2, 'chain holds', 0.5) * pf;
          E.arrow(c, [[512, yb], [600, yb]], 1, { col: C.gold, lw: 2.5, a: p2 });
          E.chip(c, 660, yb, 't1', { col: C.gold, size: 24, mono: true, a: Math.max(0.3 * p2, pt1), w: 90 });
          E.arrow(c, [[706, yb], [804, yb]], 1, { col: C.gold, lw: 2.5, a: p2 });
          E.chip(c, 830, 630, 'm2 ⊕ t1', { col: C.red, size: 22, a: p2, w: 150 });
          E.arrow(c, [[830, 646], [830, yb - 26]], 1, { col: C.red, lw: 2.5, a: p2 });
          xorC(830, yb, p2, C.red);
          const pc = S.pw(2, 'XOR cancels', 0.6) * pf;
          E.txt(c, 't1 ⊕ (m2 ⊕ t1) = m2', 830, yb + 62, { size: 24, w: 700, al: 'center', col: C.red, a: pc });
          E.arrow(c, [[854, yb], [886, yb]], 1, { col: C.gold, lw: 2.5, a: p2 });
          aes(950, yb, p2, C.red, pc * 0.5);
          const pv = S.pw(2, 'out comes t2', 0.6) * pf;
          E.arrow(c, [[1012, yb], [1120, yb]], pv, { col: C.red, lw: 3, a: pf });
          E.chip(c, 1210, yb, 't2', { col: C.red, size: 26, mono: true, a: pv, w: 100 });
          E.check(c, 1290, yb - 4, 30, C.red, pv, pv);
          E.txt(c, 'a valid tag for m1 || (m2 ⊕ t1), a message nobody tagged', 1340, yb, { size: 20, w: 700, col: C.red, a: pv });
        }
      }
      // beat 4: CCM
      const p4 = S.p(4, 0.6, 0, back);
      E.chip(c, E.W / 2, 868, 'AES-CCM = CTR encryption + CBC-MAC over (lengths || data): Wi-Fi WPA2, Bluetooth LE', { col: C.mint, size: 22, a: clamp(p4), s: 0.7 + 0.3 * clamp(p4) });
    },
  };

  // ================================================================ AAD
  SC.aad = {
    head: '{Associated data}: authenticated, not encrypted',
    draw(c, S) {
      const t = S.t;
      const k0 = cur(S, 3);
      const k = k0 < 2 ? k0 : (S.t >= S.w(2, 'With the row') ? 3 : 2);
      // beat 0: the label glued to the ciphertext
      const p0 = S.p(0, 0.6, 0, back);
      const a0 = clamp(p0) * (k === 0 ? 1 : 0.55);
      cell(c, 560, 225, 360, 60, 'AAD: users/42/tax_id', C.blue, a0, { size: 21 });
      cell(c, 930, 225, 250, 60, 'ciphertext', C.cyan, a0, { size: 21 });
      cell(c, 1190, 225, 120, 60, 'tag', C.mint, a0, { size: 21 });
      E.txt(c, 'readable', 740, 312, { size: 18, w: 600, col: C.blue, al: 'center', a: a0 });
      E.txt(c, 'secret', 1055, 312, { size: 18, w: 600, col: C.cyan, al: 'center', a: a0 });
      E.txt(c, 'covers both', 1250, 312, { size: 18, w: 600, col: C.mint, al: 'center', a: a0 });
      // the table
      const p1 = S.p(1, 0.6);
      const TX = 130, TY = 390;
      E.panel(c, TX, TY, 820, 330, { tint: C.cyan, a: p1, r: 20 });
      E.emoji(c, '🗄️', TX + 46, TY + 40, 34, p1);
      E.txt(c, 'users', TX + 80, TY + 40, { size: 22, w: 800, col: C.cyan, a: p1 });
      E.txt(c, 'id', TX + 40, TY + 100, { size: 19, w: 700, col: C.faint, a: p1 });
      E.txt(c, 'name', TX + 140, TY + 100, { size: 19, w: 700, col: C.faint, a: p1 });
      E.txt(c, 'tax_id (encrypted)', TX + 360, TY + 100, { size: 19, w: 700, col: C.faint, a: p1 });
      const ctA = '7f3a91…c4e0', ctB = 'b20d5e…19af';
      const mv = S.pw(1, 'copies', 1.4, 0, ease.inOut);
      [['42', 'Alice', ctA, C.ink], ['77', 'Mallory', mv > 0.98 ? ctA : ctB, C.pink]].forEach((r, i) => {
        const y = TY + 160 + i * 90;
        E.txt(c, r[0], TX + 40, y, { size: 26, w: 700, mono: true, col: r[3], a: p1 });
        E.txt(c, r[1], TX + 140, y, { size: 26, w: 700, col: r[3], a: p1 });
        cell(c, TX + 360, y - 30, 400, 60, r[2], i === 1 && mv > 0.98 ? C.pink : C.cyan, p1, { size: 22, glow: i === 1 && mv > 0.98 ? 1 - S.p(2) : 0 });
      });
      if (mv > 0 && mv < 0.98) {
        const y = lerp(TY + 160, TY + 250, mv);
        cell(c, TX + 360 + 30 * Math.sin(mv * Math.PI), y - 30, 400, 60, ctA, C.pink, 0.9, { size: 22, glow: 1 });
      }
      E.emoji(c, '🦹', TX + 790, TY + 250, 40, S.pw(1, 'Mallory', 0.5));
      // right: two outcomes
      const pa = S.pw(2, 'Without', 0.6);
      E.panel(c, 1010, 390, 380, 330, { tint: C.red, glow: k === 2 ? C.red : null, glowA: 0.5, a: pa * (k === 3 ? 0.55 : 1), r: 20 });
      E.txt(c, 'WITHOUT AAD', 1200, 430, { size: 20, w: 800, col: C.red, ls: 3, al: 'center', a: pa });
      E.txt(c, 'decrypt for user 77', 1200, 490, { size: 21, w: 600, col: C.dim, al: 'center', a: pa });
      E.check(c, 1200, 550, 30, C.mint, S.pw(2, 'decrypts fine', 0.5, 0, back), pa);
      E.txt(c, '123-45-6789', 1200, 615, { size: 30, w: 700, mono: true, col: C.red, al: 'center', a: S.pw(2, 'shows', 0.5) });
      E.txt(c, "Alice's tax ID, shown to Mallory", 1200, 665, { size: 19, w: 600, col: C.red, al: 'center', a: S.pw(2, 'shows', 0.5) });
      const pb = S.pw(2, 'With the row', 0.6);
      E.panel(c, 1430, 390, 380, 330, { tint: C.mint, glow: k === 3 ? C.mint : null, glowA: 0.5, a: pb, r: 20 });
      E.txt(c, 'WITH AAD', 1620, 430, { size: 20, w: 800, col: C.mint, ls: 3, al: 'center', a: pb });
      E.txt(c, 'AAD = "users/77/tax_id"', 1620, 490, { size: 19, w: 600, mono: true, col: C.blue, al: 'center', a: pb });
      E.txt(c, 'but it was sealed with 42', 1620, 530, { size: 19, w: 600, col: C.dim, al: 'center', a: pb });
      const pf = S.pw(2, 'the tag fails', 0.6, 0, back);
      E.cross(c, 1620, 600, 28, C.red, clamp(pf), pb);
      E.txt(c, 'tag mismatch: rejected', 1620, 665, { size: 22, w: 700, col: C.mint, al: 'center', a: clamp(pf) });
      E.chip(c, 960, 820, 'AAD binds a ciphertext to its context: row ID, column, version, tenant', { col: S.col, size: 24, a: clamp(pf), s: 0.7 + 0.3 * pf });
      void t;
    },
  };

  // ================================================================ NONCE RULES
  SC.nonce = {
    head: 'The rule: a nonce is {unique per key}',
    draw(c, S) {
      const k = cur(S, 5);
      const p0 = S.p(0, 0.6, 0, back);
      E.chip(c, 960, 238, 'never the same (key, nonce) twice  ·  public is fine  ·  needn\'t be unpredictable', { col: S.col, size: 25, a: clamp(p0) * (k === 0 ? 1 : 0.7), s: 0.7 + 0.3 * p0 });
      const pu = S.pw(0, 'only sees', 0.6) * (1 - S.p(1, 0.6));
      E.para(c, 'AES only ever encrypts nonce ‖ counter, never your data. A CBC IV (Lecture 6) is XORed into the attacker\'s own block, so a predictable IV lets her test guesses; a predictable CTR nonce doesn\'t.', 200, 330, 1500, { size: 26, w: 600, col: C.ink, a: pu, lh: 1.4 });
      // left: the formula and the worked example
      const p1 = S.p(1, 0.6);
      E.panel(c, 110, 300, 800, 250, { tint: S.col, glow: k === 1 ? S.col : null, glowA: 0.4, a: p1 * (k === 1 ? 1 : 0.7), r: 20 });
      E.txt(c, 'n RANDOM 96-BIT NONCES (birthday bound, Lecture 3)', 140, 338, { size: 18, w: 800, col: S.col, ls: 2, a: p1 });
      E.txt(c, 'P(repeat)  ≈  n² / (2 · 2⁹⁶)', 510, 410, { size: 40, w: 800, col: C.ink, al: 'center', a: S.pw(1, 'n squared', 0.5) });
      E.txt(c, '=  n² / 2⁹⁷', 510, 478, { size: 40, w: 800, col: C.gold, al: 'center', a: S.pw(1, 'over two to the 97', 0.5) });
      const p2 = S.p(2, 0.6);
      E.panel(c, 110, 575, 800, 250, { tint: C.mint, glow: k === 2 ? C.mint : null, glowA: 0.4, a: p2 * (k === 2 ? 1 : 0.7), r: 20 });
      E.txt(c, 'WORKED: n = 2³²', 140, 613, { size: 18, w: 800, col: C.mint, ls: 2, a: p2 });
      E.txt(c, '2⁶⁴ / 2⁹⁷  =  2⁻³³', 510, 680, { size: 40, w: 800, col: C.ink, al: 'center', a: S.pw(2, 'over two to the 97', 0.5) });
      E.txt(c, '≈ 1 in 8.6 billion', 510, 735, { size: 30, w: 700, col: C.mint, al: 'center', a: S.pw(2, '8.6 billion', 0.5) });
      E.txt(c, 'NIST SP 800-38D: at most 2³² random nonces per key', 510, 790, { size: 21, w: 700, col: C.mint, al: 'center', a: S.pw(2, 'cap per key', 0.5) });
      // right: the chart
      const pc = S.p(1, 0.6, 0.5);
      const GX = 1060, GY = 330, GW = 720, GH = 400;
      E.panel(c, 950, 300, 870, 525, { tint: S.col, a: pc * (k === 3 ? 1 : 0.8), r: 20 });
      c.save(); c.globalAlpha *= pc; c.strokeStyle = 'rgba(231,229,224,0.35)'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(GX, GY); c.lineTo(GX, GY + GH); c.lineTo(GX + GW, GY + GH); c.stroke(); c.restore();
      const xOf = (lg) => GX + (lg / 56) * GW;
      const yOf = (p) => GY + GH - p * GH;
      [0, 16, 32, 48].forEach((lg) => E.txt(c, lg === 0 ? '1' : '2^' + lg, xOf(lg), GY + GH + 26, { size: 18, w: 600, mono: true, col: C.dim, al: 'center', a: pc }));
      E.txt(c, 'messages under one key (log scale)', GX + GW / 2, GY + GH + 58, { size: 17, w: 600, col: C.faint, al: 'center', a: pc });
      E.txt(c, '100%', GX - 12, yOf(1), { size: 17, w: 600, col: C.dim, al: 'right', a: pc });
      E.txt(c, '0', GX - 12, yOf(0), { size: 17, w: 600, col: C.dim, al: 'right', a: pc });
      const draw = S.p(1, 2.2, 0.8, ease.inOut);
      const pts = [];
      for (let lg = 0; lg <= 56 * draw; lg += 0.5) pts.push([xOf(lg), yOf(1 - Math.exp(-Math.pow(2, 2 * lg - 97)))]);
      if (pts.length > 1) E.arrow(c, pts, 1, { col: C.pink, lw: 4, head: false, glow: true });
      const p32 = S.pw(2, 'cap per key', 0.6);
      c.save(); c.globalAlpha *= p32; c.strokeStyle = C.mint; c.lineWidth = 3; c.setLineDash([10, 8]);
      c.beginPath(); c.moveTo(xOf(32), GY + 30); c.lineTo(xOf(32), GY + GH); c.stroke(); c.restore();
      E.txt(c, 'NIST cap: 2^32', xOf(32) - 12, GY + 60, { size: 20, w: 800, mono: true, col: C.mint, al: 'right', a: p32 });
      const p48 = S.pw(3, 'two to the 48', 0.5, 0, back);
      E.dot(c, xOf(48), yOf(1 - Math.exp(-0.5)), 9, C.pink, clamp(p48), 1);
      E.txt(c, '2^48: ≈ 39%', xOf(48) - 16, yOf(1 - Math.exp(-0.5)) - 28, { size: 20, w: 700, mono: true, col: C.pink, al: 'right', a: clamp(p48) });
      const pd = S.pw(3, 'in days', 0.5);
      E.txt(c, '10,000 messages/s reach 2³² in ≈ 5 days', 1385, 300 + 525 - 22, { size: 20, w: 700, col: C.pink, al: 'center', a: pd * (1 - S.p(4, 0.5)) });
      // options
      const opts = [['Counter nonce', 'survives restarts, not shared', C.gold, 'counter'], ['Rotate the key', 'before the limit', C.mint, 'rotate'], ['XChaCha20-Poly1305', '192-bit nonce (Lecture 8): random is safe', C.violet, 'X Cha Cha']];
      opts.forEach((o, i) => {
        const q = S.pw(4, o[3], 0.5, 0, back);
        if (q <= 0) return;
        const x = 340 + i * 620;
        c.save(); c.translate(x, 866); c.scale(0.8 + 0.2 * q, 0.8 + 0.2 * q);
        E.panel(c, -290, -36, 580, 72, { tint: o[2], glow: o[2], glowA: 0.4, a: clamp(q), r: 16 });
        E.txt(c, o[0], -265, -6, { size: 23, w: 800, col: o[2], a: clamp(q) });
        E.txt(c, o[1], -265, 20, { size: 17, w: 600, col: C.dim, a: clamp(q) });
        c.restore();
      });
    },
  };

  // ================================================================ NONCE REUSE
  SC.reuse = {
    head: 'What {nonce reuse} breaks',
    draw(c, S) {
      const k = cur(S, 5);
      const p0 = S.p(0, 0.6, 0, back);
      E.chip(c, 960, 240, 'secrecy: same keystream, so c₁ ⊕ c₂ = p₁ ⊕ p₂ (the two-time pad, Lecture 8)', { col: C.cyan, size: 24, a: clamp(p0) * (k === 0 ? 1 : 0.6), s: 0.7 + 0.3 * clamp(p0) });
      // GCM panel
      const p1 = S.p(1, 0.6);
      const dl = k >= 3 ? 0.55 : 1;
      E.panel(c, 110, 295, 950, 480, { tint: C.gold, glow: k === 1 || k === 2 ? C.gold : null, glowA: 0.4, a: p1 * dl, r: 22 });
      E.txt(c, 'AES-GCM, ONE NONCE TWICE: THE SAME MASK M', 140, 333, { size: 18, w: 800, col: C.gold, ls: 2, a: p1 * dl });
      const sz = 36;
      const rows = [['tag₁  =  G₁(H)  ⊕  ', 'M'], ['tag₂  =  G₂(H)  ⊕  ', 'M']];
      const px = S.pw(1, 'mask cancels', 0.6);
      rows.forEach((r, i) => {
        const y = 400 + i * 62;
        const q = S.p(1, 0.5, 0.3 + i * 0.3) * dl;
        E.txt(c, r[0], 160, y, { size: sz, w: 700, col: C.ink, a: q });
        const w0 = E.measure(c, r[0], sz, 700);
        E.txt(c, r[1], 160 + w0, y, { size: sz, w: 800, col: C.pink, a: q });
        const wm = E.measure(c, 'M', sz, 800);
        if (px > 0) { c.save(); c.globalAlpha *= px * dl; c.strokeStyle = C.pink; c.lineWidth = 4; c.beginPath(); c.moveTo(160 + w0 - 4, y + 14); c.lineTo(160 + w0 + wm * px + 4, y - 14); c.stroke(); c.restore(); }
      });
      E.txt(c, 'G₁, G₂: the two GHASH polynomials', 700, 431, { size: 19, w: 600, col: C.dim, a: S.p(1, 0.5, 0.8) * dl });
      E.txt(c, 'tag₁ ⊕ tag₂  =  G₁(H) ⊕ G₂(H)', 160, 560, { size: sz, w: 800, col: C.gold, a: px * dl, glow: 12, glowCol: rgba(C.gold, 0.5) });
      const p2 = S.p(2, 0.5);
      E.txt(c, 'coefficients: the AADs and ciphertexts, all public; unknown: H', 160, 620, { size: 21, w: 600, col: C.dim, a: p2 * dl });
      const steps = [['solve for H', 'Solve it'], ['M = tag₁ ⊕ G₁(H)', 'Solve it'], ['forge any tag', 'forge any tag']];
      steps.forEach((s, i) => {
        const q = S.pw(2, s[1], 0.5, i * 0.5, back);
        const x = 260 + i * 310;
        E.chip(c, x, 700, s[0], { col: i === 2 ? C.red : C.gold, size: 23, a: clamp(q) * dl, s: 0.7 + 0.3 * clamp(q) });
        if (i < 2) E.arrow(c, [[x + 120, 700], [x + 170, 700]], clamp(q), { col: C.dim, lw: 2.5, a: dl });
      });
      // the toy
      const p3 = S.p(3, 0.6);
      E.panel(c, 1100, 295, 720, 480, { tint: C.mint, glow: k === 3 ? C.mint : null, glowA: 0.4, a: p3, r: 22 });
      E.txt(c, 'THE MOD-13 TOY (LECTURE 5)', 1130, 333, { size: 18, w: 800, col: C.mint, ls: 2, a: p3 });
      const ps = S.pw(3, 'cancelled s', 0.6);
      [['9  =  2r  +  ', 's'], ['5  =  5r  +  ', 's']].forEach((r, i) => {
        const y = 400 + i * 62;
        const q = S.p(3, 0.5, 0.2 + i * 0.3);
        E.txt(c, r[0], 1160, y, { size: sz, w: 700, col: C.ink, a: q });
        const w0 = E.measure(c, r[0], sz, 700);
        E.txt(c, r[1], 1160 + w0, y, { size: sz, w: 800, col: C.pink, a: q });
        const wm = E.measure(c, 's', sz, 800);
        if (ps > 0) { c.save(); c.globalAlpha *= ps; c.strokeStyle = C.pink; c.lineWidth = 4; c.beginPath(); c.moveTo(1160 + w0 - 4, y + 14); c.lineTo(1160 + w0 + wm * ps + 4, y - 14); c.stroke(); c.restore(); }
      });
      E.txt(c, 'subtract:  3r = 9  (mod 13)', 1160, 560, { size: sz, w: 800, col: C.mint, a: S.pw(3, '3 r', 0.5) });
      E.txt(c, 'r = 3, then s = 3', 1160, 620, { size: 28, w: 700, col: C.ink, a: S.pw(3, 'r equals 3', 0.5) });
      E.txt(c, 'GCM: H plays r, the mask M plays s', 1160, 700, { size: 23, w: 700, col: C.gold, a: S.pw(3, 'r equals 3', 0.5, 0.6) });
      // ChaCha20-Poly1305 and the verdict
      const p4 = S.pw(4, 'same r and s', 0.6, 0, back);
      E.chip(c, 960, 815, 'ChaCha20-Poly1305: same nonce → same block 0 → same r, s → the Lecture 5 forgery', { col: C.orange, size: 23, a: clamp(p4), s: 0.7 + 0.3 * clamp(p4) });
      const pb = S.pw(4, 'both promises', 0.6, 0, back);
      E.chip(c, 960, 875, 'one repeat: secrecy ✗  integrity ✗', { col: C.pink, size: 25, a: clamp(pb), s: 0.7 + 0.3 * clamp(pb) });
    },
  };
  // ================================================================ AES-GCM IN JAVA
  const CODE = [
    'static byte[] seal(SecretKey key, byte[] plain, byte[] aad)',
    '        throws GeneralSecurityException {',
    '    byte[] nonce = new byte[12];',
    '    RNG.nextBytes(nonce);                 // SecureRandom, fresh per message',
    '    Cipher c = Cipher.getInstance("AES/GCM/NoPadding");',
    '    c.init(Cipher.ENCRYPT_MODE, key, new GCMParameterSpec(128, nonce));',
    '    c.updateAAD(aad);',
    '    byte[] ct = c.doFinal(plain);         // ciphertext || 16-byte tag',
    '    return ByteBuffer.allocate(12 + ct.length).put(nonce).put(ct).array();',
    '}',
    '',
    'static byte[] open(SecretKey key, byte[] box, byte[] aad)',
    '        throws GeneralSecurityException {',
    '    Cipher c = Cipher.getInstance("AES/GCM/NoPadding");',
    '    c.init(Cipher.DECRYPT_MODE, key, new GCMParameterSpec(128, box, 0, 12));',
    '    c.updateAAD(aad);',
    '    return c.doFinal(box, 12, box.length - 12);  // AEADBadTagException',
    '}',
  ];
  SC.java = {
    head: 'AES-GCM in {Java}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const k = cur(S, 4);
      const hl = {};
      const ranges = [[2, 4], [5, 7], [8, 8], [13, 16]];
      for (let i = ranges[k][0]; i <= ranges[k][1]; i++) hl[i] = S.col;
      const lens = CODE.map((l) => l.length + 1);
      const upto = (n) => lens.slice(0, n).reduce((s, v) => s + v, 0);
      const target = [upto(5), upto(8), upto(11), upto(18)];
      const prev = k === 0 ? 0 : target[k - 1];
      const reveal = Math.floor(lerp(prev, target[k], clamp((t - S.b(k)) / 1.4)));
      E.codeCard(c, CODE, 90, 220, 1160, { size: 20, title: 'Gcm.java', hl, hlW: 1120, col: S.col, glow: true, a: a0, reveal });
      const RX = 1555;
      const notes = [
        [0, '12-byte nonce', 'fresh from SecureRandom', 'nonce', C.violet],
        [1, 'GCMParameterSpec(128, …)', 'a 128-bit tag; AAD before doFinal', 'G C M Parameter', C.gold],
        [2, 'nonce || ciphertext || tag', 'the nonce is public; store it', 'Store the nonce', C.cyan],
        [3, 'AEADBadTagException', 'treat it as an attack, not a retry', 'Bad Tag', C.red],
      ];
      const pch = S.pw(3, 'works the same way', 0.5, 0, back);
      E.chip(c, 670, 872, 'ChaCha20-Poly1305: same calls, with an IvParameterSpec (12 bytes), JDK 11+', { col: S.col, size: 21, a: clamp(pch), s: 0.7 + 0.3 * clamp(pch) });
      notes.forEach((n, i) => {
        const p = S.pw(n[0], n[3], 0.5, 0, back);
        if (p <= 0) return;
        const y = 240 + i * 155;
        c.save(); c.translate(RX, y + 55); c.scale(0.8 + 0.2 * p, 0.8 + 0.2 * p);
        E.panel(c, -275, -60, 550, 120, { tint: n[4], a: clamp(p) * (k === n[0] ? 1 : 0.55), r: 18 });
        E.txt(c, n[1], -245, -18, { size: 24, w: 800, col: n[4], a: clamp(p), mono: true });
        E.txt(c, n[2], -245, 22, { size: 20, w: 600, col: C.dim, a: clamp(p) });
        c.restore();
      });
    },
  };

  // ================================================================ WHERE YOU'LL MEET IT
  SC.meet = {
    head: "Where you'll {meet} it",
    draw(c, S) {
      const t = S.t;
      const on3 = [S.w(0, 'database fields'), S.w(0, 'cookies'), S.w(0, 'T L S')];
      const items = [
        ['🗄️', 'Field-level encryption', 'a tax ID column; row ID as AAD', 0, 'database fields', 'users/42/tax_id → nonce ‖ ct ‖ tag'],
        ['🍪', 'Encrypted cookies & tokens', 'the client holds it, can\'t read or change it', 1, 'cookies', 'session=base64(nonce ‖ ct ‖ tag)'],
        ['🔐', 'TLS 1.3 records', 'every record sealed with an AEAD', 2, 'T L S', 'AES-GCM or ChaCha20-Poly1305'],
      ];
      items.forEach((it, i) => {
        const p = S.pw(0, it[4], 0.6, 0, back);
        if (p <= 0) return;
        const x = 130 + i * 560, y = 240;
        const on = S.t >= on3[i] && (i === 2 || S.t < on3[i + 1]);
        c.save(); c.translate(x + 250, y + 260); c.scale(0.8 + 0.2 * p, 0.8 + 0.2 * p);
        E.panel(c, -250, -260, 500, 520, { tint: C.mint, glow: on ? C.mint : null, glowA: 0.5, a: clamp(p) * (on ? 1 : 0.6), r: 22 });
        E.emoji(c, it[0], 0, -170, 64, clamp(p));
        E.txt(c, it[1], 0, -80, { size: 29, w: 800, al: 'center', a: clamp(p) });
        E.para(c, it[2], -210, -30, 420, { size: 22, w: 600, col: C.dim, a: clamp(p), lh: 1.36 });
        // the packet
        const u = ((t + i * 0.7) % 3) / 3;
        cell(c, -210, 110, 420, 60, '', C.mint, clamp(p) * (0.6 + 0.4 * Math.sin(u * Math.PI * 2)), { fillA: 0.1 });
        E.para(c, it[5], -195, 132, 390, { size: 18, w: 600, col: C.mint, a: clamp(p), lh: 1.22 });
        c.restore();
      });
    },
  };

  // ================================================================ RECAP
  SC.recap = {
    head: '{Recap}',
    draw(c, S) {
      const t = S.t;
      hexRain(c, t, { a: 0.35, n: 22 });
      const items = [
        ['🧩', 'One step', 'encrypt and authenticate together: tampering means an error, never plaintext', C.cyan, 'Encrypt and authenticate'],
        ['🏷️', 'AAD', 'bind each ciphertext to its context (row, column, version)', C.blue, 'Bind context'],
        ['🎲', 'Nonces', 'never reuse a nonce with a key; random ≤ 2^32 per key, then rotate', C.pink, 'Never reuse'],
        ['✅', 'Defaults', 'AES-GCM or ChaCha20-Poly1305, 128-bit tag', C.mint, 'Use A E S'],
      ];
      items.forEach((it, i) => {
        const p = back(clamp((t - S.w(0, it[4]) - 0.1) / 0.6));
        if (p <= 0) return;
        const y = 222 + i * 150;
        c.save(); c.translate(960, y + 65); c.scale(0.85 + 0.15 * p, 0.85 + 0.15 * p);
        E.panel(c, -820, -64, 1640, 128, { tint: it[3], glow: it[3], glowA: 0.5, a: clamp(p), r: 22 });
        E.emoji(c, it[0], -740, 0, 56, clamp(p));
        E.txt(c, it[1], -660, -24, { size: 23, w: 800, col: it[3], ls: 3, a: clamp(p) });
        E.txt(c, it[2], -660, 20, { size: 28, w: 700, a: clamp(p) });
        c.restore();
      });
      const fin = S.at(S.dur - 2.6, 0.8);
      E.txt(c, 'Cryptography for Programmers  ·  Lecture 9  ·  Authenticated Encryption (AEAD)', E.W / 2, 860, { size: 24, w: 600, al: 'center', col: C.dim, a: fin, ls: 2 });
    },
  };
})();

