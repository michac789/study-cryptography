/* Lecture 7 video scenes (Authenticated Encryption (AEAD)). Registered with LV.def(7); see tools/video/README.md.
   Each scene: draw(c, S, E). Every frame is a pure function of S.t. */
(function () {
  'use strict';
  const SC = window.LV.def(7);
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
      E.txt(c, 'CRYPTOGRAPHY FOR PROGRAMMERS  ·  LECTURE 7', E.W / 2, 228 - (1 - pk) * 10, { size: 24, w: 700, al: 'center', col: C.cyan, ls: 6, a: pk });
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
      const fp = S.pw(1, 'same bit', 0.5);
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
        cell(c, X0 + i * CW, Y0 + 200, CW - 10, 56, hx(cv), hot && flip > 0 ? C.pink : C.cyan, a0 * clamp(q * 1.4 - 0.4), { size: 21, glow: hot ? flip * (1 - S.p(2)) : 0 });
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
      const p2 = S.p(2, 0.6, 0, back);
      E.check(c, 1320, 560, 34, C.mint, clamp(p2), pb);
      E.txt(c, 'no error, no warning', 1360, 560, { size: 26, w: 700, col: C.mint, a: clamp(p2) });
      const p3 = S.pw(2, 'never proves', 0.6, 0, back);
      E.chip(c, 960, 800, 'encryption hides data; it does not prove integrity', { col: C.pink, size: 28, a: clamp(p3), s: 0.7 + 0.3 * p3 });
      void t;
    },
  };

  // ================================================================ ENCRYPT-THEN-MAC
  SC.etm = {
    head: 'The older recipe: {encrypt-then-MAC}',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 4);
      const aTop = k >= 3 ? 0.5 : 1;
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
      // beat 3: the orders
      const p3 = S.p(3, 0.6, 0, back);
      const items = [
        ['MAC-then-encrypt', 'led to padding oracles', C.red, false, 'mack then'],
        ['Encrypt-then-MAC', 'the safe order', C.mint, true, 'Encrypt then mack'],
        ['two keys, two steps', 'easy to get wrong', C.gold, null, 'easy to get wrong'],
      ];
      items.forEach((it, i) => {
        const q = S.pw(3, it[4], 0.5, 0, back);
        if (q <= 0) return;
        const x = 390 + i * 570, y = 810;
        c.save(); c.translate(x, y); c.scale(0.8 + 0.2 * q, 0.8 + 0.2 * q);
        E.panel(c, -260, -60, 520, 120, { tint: it[2], glow: it[3] ? it[2] : null, glowA: 0.5, a: clamp(q) * clamp(p3 * 2), r: 18 });
        if (it[3] === true) E.check(c, -210, 0, 28, it[2], clamp(q), 1);
        else if (it[3] === false) E.cross(c, -210, 0, 24, it[2], clamp(q), 1);
        else E.emoji(c, '⚠️', -210, 0, 34, clamp(q));
        E.txt(c, it[0], -170, -18, { size: 25, w: 800, col: it[2], a: clamp(q) });
        E.txt(c, it[1], -170, 20, { size: 21, w: 600, col: C.dim, a: clamp(q) });
        c.restore();
      });
      void t;
    },
  };

  // ================================================================ AEAD
  SC.aead = {
    head: '{AEAD}: authenticated encryption with associated data',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 4);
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
      const po = S.p(2, 0.6, 0, back);
      const ao = clamp(po) * (k === 3 ? 0.5 : 1);
      E.arrow(c, [[BX + BW + 10, BY + BH / 2], [BX + BW + 90, BY + BH / 2]], po, { col: S.col, lw: 3, a: ao });
      cell(c, 1270, BY + BH / 2 - 35, 330, 70, 'ciphertext', C.cyan, ao, { size: 24 });
      cell(c, 1605, BY + BH / 2 - 35, 130, 70, 'tag', C.mint, ao, { size: 24, glow: 0.6 });
      E.txt(c, 'same length as the plaintext', 1435, BY + BH / 2 + 62, { size: 18, w: 600, col: C.dim, al: 'center', a: ao });
      E.txt(c, '16 bytes', 1670, BY + BH / 2 + 62, { size: 18, w: 600, col: C.mint, al: 'center', a: ao });
      // beat 3: decryption: all or nothing
      const p3 = S.p(3, 0.6);
      E.panel(c, 150, 650, 1620, 220, { tint: C.mint, a: p3, r: 22 });
      E.txt(c, 'AEAD DECRYPT', 190, 692, { size: 20, w: 800, col: C.mint, ls: 3, a: p3 });
      cell(c, 190, 730, 440, 64, 'key, nonce, AD, ciphertext || tag', C.ink, p3, { size: 20, fillA: 0.08 });
      E.arrow(c, [[640, 762], [740, 762]], p3, { col: C.mint, lw: 3 });
      E.node(c, 750, 712, 260, 100, 'check tag', { col: C.mint, a: p3, size: 24 });
      const pa = S.pw(3, 'or it fails', 0.6, 0, back);
      E.arrow(c, [[1020, 742], [1180, 712]], pa, { col: C.mint, lw: 3 });
      E.arrow(c, [[1020, 782], [1180, 812]], pa, { col: C.red, lw: 3 });
      E.check(c, 1210, 712, 26, C.mint, clamp(pa), p3);
      E.txt(c, 'the exact plaintext', 1250, 712, { size: 24, w: 700, col: C.mint, a: clamp(pa) });
      E.cross(c, 1210, 812, 22, C.red, clamp(pa), p3);
      E.txt(c, 'an error, and no plaintext at all', 1250, 812, { size: 24, w: 700, col: C.red, a: clamp(pa) });
      const pn = S.pw(3, 'nothing in between', 0.6, 0, back);
      E.chip(c, 960, 620, 'nothing in between', { col: C.mint, size: 24, a: clamp(pn), s: 0.7 + 0.3 * pn });
    },
  };

  // ================================================================ AES-GCM
  SC.gcm = {
    head: '{AES-GCM}: counter mode + a polynomial MAC',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      const a0 = S.at(0, 0.6);
      // CTR part
      const N = 3, X0 = 140, DX = 300;
      const pc = S.pw(0, 'counter mode', 0.6);
      E.panel(c, 100, 220, 1000, 620, { tint: C.cyan, a: a0 * 0.9, r: 22 });
      E.txt(c, 'ENCRYPT: AES IN COUNTER MODE', 130, 258, { size: 19, w: 800, col: C.cyan, ls: 3, a: a0 });
      for (let i = 0; i < N; i++) {
        const x = X0 + i * DX;
        const q = clamp(pc * 2 - i * 0.3);
        cell(c, x, 290, 240, 54, 'nonce || ' + (i + 2), C.violet, q, { size: 20 });
        E.arrow(c, [[x + 120, 350], [x + 120, 380]], q, { col: C.cyan, lw: 2.5 });
        ebox(c, x + 60, 385, 120, 70, C.cyan, q);
        E.arrow(c, [[x + 120, 460], [x + 120, 490]], q, { col: C.cyan, lw: 2.5 });
        cell(c, x, 495, 240, 48, hexStr(8, 70 + i), C.orange, q, { size: 18 });
        // plaintext joins
        cell(c, x, 575, 240, 48, ['transfer', ' $250 to', ' Bob    '][i], C.ink, q, { size: 20, fillA: 0.08 });
        xor(c, x + 120, 650, 13, C.dim, q);
        const flipHere = i === 1 && S.pw(2, 'flip', 0.4) > 0.5;
        cell(c, x, 680, 240, 54, flipHere ? hexStr(3, 80 + i) + 'e' + hexStr(4, 90 + i) : hexStr(8, 80 + i), flipHere ? C.pink : C.cyan, q, { size: 18, glow: flipHere ? 1 : 0 });
      }
      E.txt(c, 'keystream', 1080, 519, { size: 18, w: 600, col: C.orange, al: 'right', a: pc * 0 });
      E.txt(c, 'ciphertext', 610, 770, { size: 20, w: 700, col: C.cyan, al: 'center', a: pc });
      // GHASH part
      const pg = S.pw(1, 'G hash', 0.6);
      E.panel(c, 1160, 220, 660, 620, { tint: C.gold, glow: k === 1 ? C.gold : null, glowA: 0.4, a: pg, r: 22 });
      E.txt(c, 'AUTHENTICATE: GHASH', 1190, 258, { size: 19, w: 800, col: C.gold, ls: 3, a: pg });
      cell(c, 1200, 300, 260, 54, 'AAD', C.blue, pg, { size: 21 });
      cell(c, 1520, 300, 260, 54, 'ciphertext', C.cyan, pg, { size: 21 });
      E.arrow(c, [[1330, 360], [1440, 420]], pg, { col: C.gold, lw: 2.5 });
      E.arrow(c, [[1650, 360], [1540, 420]], pg, { col: C.gold, lw: 2.5 });
      E.node(c, 1360, 425, 260, 100, 'GHASH', { col: C.gold, a: pg, size: 26 });
      E.txt(c, 'hash key H = AES_K(0)', 1510, 553, { size: 18, w: 600, col: C.gold, al: 'left', a: pg });
      E.arrow(c, [[1490, 530], [1490, 575]], pg, { col: C.gold, lw: 2.5 });
      const pt = S.pw(1, '128-bit tag', 0.6, 0, back);
      cell(c, 1310, 580, 360, 58, 'tag ' + hexStr(8, 31), C.mint, clamp(pt), { size: 22, glow: 0.5 });
      E.txt(c, '128 bits, sent with the ciphertext', 1490, 668, { size: 19, w: 600, col: C.dim, al: 'center', a: clamp(pt) * (k < 2 ? 1 : 0) });
      // beat 2: the bit flip fails
      const p2 = S.pw(2, 'recomputes', 0.5);
      if (k >= 2) {
        E.txt(c, 'recomputed', 1300, 700, { size: 19, w: 600, col: C.dim, a: p2 });
        E.txt(c, hexStr(8, 47), 1680, 700, { size: 22, w: 600, mono: true, col: C.pink, al: 'right', a: p2 });
        E.txt(c, 'received', 1300, 740, { size: 19, w: 600, col: C.dim, a: p2 });
        E.txt(c, hexStr(8, 31), 1680, 740, { size: 22, w: 600, mono: true, col: C.mint, al: 'right', a: p2 });
        const pf = S.pw(2, "doesn't match", 0.6, 0, back);
        E.cross(c, 1730, 720, 22, C.red, clamp(pf), 1);
        const pd = S.pw(2, 'decryption fails', 0.6, 0, back);
        E.chip(c, 1490, 800, 'decryption fails: no plaintext', { col: C.red, size: 24, a: clamp(pd), s: 0.7 + 0.3 * pd });
      }
      void t;
    },
  };

  // ================================================================ ChaCha20-Poly1305
  SC.chacha = {
    head: 'Two standard AEADs, both {safe defaults}',
    draw(c, S) {
      const k = cur(S, 3);
      const a0 = S.at(0, 0.6);
      const X = 140, Y = 240, W1 = 380, W2 = 610;
      const pr = (beat, phrase) => (phrase ? S.pw(beat, phrase, 0.5) : S.p(beat, 0.5));
      // header row
      E.panel(c, X, Y, W1 + 2 * W2, 600, { tint: S.col, a: a0, r: 22 });
      E.txt(c, 'AES-GCM', X + W1 + W2 / 2, Y + 50, { size: 36, w: 800, col: C.cyan, al: 'center', a: a0 });
      E.txt(c, 'ChaCha20-Poly1305', X + W1 + W2 + W2 / 2, Y + 50, { size: 36, w: 800, col: C.orange, al: 'center', a: a0 * S.p(0, 0.6) });
      const rows = [
        ['cipher', 'AES in counter mode', 'ChaCha20 stream cipher', pr(0, 'stream cipher'), 0],
        ['MAC', 'GHASH', 'Poly1305, one-time key', pr(0, 'one-time'), 0],
        ['nonce', '96 bits', '96 bits', pr(1, '96-bit'), 1],
        ['tag', '128 bits', '128 bits', pr(1, '128-bit'), 1],
        ['fastest on', 'CPUs with AES instructions', 'any CPU, in plain software', pr(1, 'fastest'), 1],
        ['also', 'NIST SP 800-38D', 'RFC 8439; phones, small devices', pr(2, 'phones'), 2],
      ];
      rows.forEach((r, i) => {
        const y = Y + 120 + i * 74;
        const a = r[3] * (k === r[4] ? 1 : 0.6);
        if (i > 0) { c.save(); c.globalAlpha *= a0 * 0.5; c.fillStyle = C.line; c.fillRect(X + 20, y - 37, W1 + 2 * W2 - 40, 1.5); c.restore(); }
        E.txt(c, r[0], X + 30, y, { size: 22, w: 700, col: C.dim, a });
        E.txt(c, r[1], X + W1 + W2 / 2, y, { size: 25, w: 700, al: 'center', a, col: i === 4 ? C.cyan : C.ink });
        E.txt(c, r[2], X + W1 + W2 + W2 / 2, y, { size: 25, w: 700, al: 'center', a, col: i >= 4 ? C.orange : C.ink });
      });
      const pb = S.pw(2, 'Both are safe', 0.6, 0, back);
      E.chip(c, 960, 885, 'either one is a good default: pick what your platform makes fast', { col: S.col, size: 25, a: clamp(pb), s: 0.7 + 0.3 * pb });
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
      const k = cur(S, 4);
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
      const pb = S.p(3, 0.6);
      E.panel(c, 1430, 390, 380, 330, { tint: C.mint, glow: k === 3 ? C.mint : null, glowA: 0.5, a: pb, r: 20 });
      E.txt(c, 'WITH AAD', 1620, 430, { size: 20, w: 800, col: C.mint, ls: 3, al: 'center', a: pb });
      E.txt(c, 'AAD = "users/77/tax_id"', 1620, 490, { size: 19, w: 600, mono: true, col: C.blue, al: 'center', a: pb });
      E.txt(c, 'but it was sealed with 42', 1620, 530, { size: 19, w: 600, col: C.dim, al: 'center', a: pb });
      const pf = S.pw(3, 'decryption fails', 0.6, 0, back);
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
      const t = S.t;
      const k = cur(S, 4);
      const p0 = S.p(0, 0.6, 0, back);
      E.chip(c, 960, 235, 'never the same (key, nonce) twice  ·  public is fine, repeated is not', { col: S.col, size: 26, a: clamp(p0) * (k === 0 ? 1 : 0.7), s: 0.7 + 0.3 * p0 });
      // chart: probability of a repeat vs messages (random 96-bit nonces)
      const p1 = S.p(1, 0.6);
      const GX = 210, GY = 320, GW = 980, GH = 460;
      E.panel(c, 120, 290, 1120, 590, { tint: S.col, a: p1, r: 20 });
      c.save(); c.globalAlpha *= p1; c.strokeStyle = 'rgba(231,229,224,0.35)'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(GX, GY); c.lineTo(GX, GY + GH); c.lineTo(GX + GW, GY + GH); c.stroke(); c.restore();
      const xOf = (lg) => GX + (lg / 56) * GW;
      const yOf = (p) => GY + GH - p * GH;
      [0, 16, 32, 48].forEach((lg) => E.txt(c, lg === 0 ? '1' : '2^' + lg, xOf(lg), GY + GH + 28, { size: 19, w: 600, mono: true, col: C.dim, al: 'center', a: p1 }));
      E.txt(c, 'messages under one key (log scale)', GX + GW / 2, GY + GH + 62, { size: 18, w: 600, col: C.faint, al: 'center', a: p1 });
      E.txt(c, '100%', GX - 14, yOf(1), { size: 18, w: 600, col: C.dim, al: 'right', a: p1 });
      E.txt(c, '50%', GX - 14, yOf(0.5), { size: 18, w: 600, col: C.dim, al: 'right', a: p1 });
      E.txt(c, '0', GX - 14, yOf(0), { size: 18, w: 600, col: C.dim, al: 'right', a: p1 });
      E.txt(c, 'chance of a repeated random 96-bit nonce', GX + 20, GY + 10, { size: 20, w: 700, col: S.col, a: p1 });
      const draw = S.p(1, 2.2, 0.3, ease.inOut);
      const pts = [];
      for (let lg = 0; lg <= 56 * draw; lg += 0.5) pts.push([xOf(lg), yOf(1 - Math.exp(-Math.pow(2, 2 * lg - 97)))]);
      if (pts.length > 1) E.arrow(c, pts, 1, { col: C.pink, lw: 4, head: false, glow: true });
      // 2^48 marker
      const p48 = S.pw(1, 'two to the 48', 0.5, 0, back);
      E.dot(c, xOf(48), yOf(1 - Math.exp(-0.5)), 9, C.pink, clamp(p48), 1);
      E.txt(c, '2^48: ≈ 40%', xOf(48) - 16, yOf(1 - Math.exp(-0.5)) - 30, { size: 22, w: 700, mono: true, col: C.pink, al: 'right', a: clamp(p48) });
      // 2^32 cap
      const p32 = S.pw(2, 'caps', 0.6);
      c.save(); c.globalAlpha *= p32; c.strokeStyle = C.mint; c.lineWidth = 3; c.setLineDash([10, 8]);
      c.beginPath(); c.moveTo(xOf(32), GY + 40); c.lineTo(xOf(32), GY + GH); c.stroke(); c.restore();
      E.txt(c, 'NIST cap: 2^32', xOf(32) - 14, GY + 80, { size: 22, w: 800, mono: true, col: C.mint, al: 'right', a: p32 });
      E.txt(c, 'repeat chance < 1 in 4 billion', xOf(32) - 14, GY + 114, { size: 19, w: 600, col: C.mint, al: 'right', a: S.pw(2, '4 billion', 0.5) });
      // right: the options
      const opts = [
        ['🎲', 'Random 96-bit nonce', 'simple; ≤ 2^32 messages per key', C.violet, 1, 'easy way'],
        ['🔢', 'Counter nonce', 'never repeats, if its state survives restarts and isn\'t shared', C.gold, 3, 'counter'],
        ['🔄', 'Rotate the key', 'before the limit: a new key resets the count', C.mint, 3, 'rotate'],
      ];
      opts.forEach((o, i) => {
        const q = S.pw(o[4], o[5], 0.5, 0, back);
        if (q <= 0) return;
        const y = 370 + i * 170;
        c.save(); c.translate(1535, y); c.scale(0.8 + 0.2 * q, 0.8 + 0.2 * q);
        E.panel(c, -270, -70, 540, 140, { tint: o[3], a: clamp(q) * (k === o[4] || (k === 2 && i === 0) ? 1 : 0.6), r: 18 });
        E.emoji(c, o[0], -220, -18, 36, clamp(q));
        E.txt(c, o[1], -180, -18, { size: 25, w: 800, col: o[3], a: clamp(q) });
        E.para(c, o[2], -240, 22, 490, { size: 19, w: 600, col: C.dim, a: clamp(q), lh: 1.26 });
        c.restore();
      });
      void t;
    },
  };

  // ================================================================ NONCE REUSE
  SC.reuse = {
    head: 'What {nonce reuse} breaks',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 4);
      const aL = k >= 2 ? 0.5 : 1;
      const p0 = S.p(0, 0.6);
      E.panel(c, 100, 220, 900, 640, { tint: C.cyan, a: p0 * aL, r: 22 });
      E.txt(c, 'CONFIDENTIALITY', 130, 258, { size: 19, w: 800, col: C.cyan, ls: 3, a: p0 * aL });
      E.chip(c, 550, 305, 'same key + same nonce → same keystream KS', { col: C.violet, size: 22, hollow: true, glow: false, a: p0 * aL });
      const rows = [
        ['c₁ =', 'p₁ ⊕ KS', C.cyan],
        ['c₂ =', 'p₂ ⊕ KS', C.cyan],
      ];
      rows.forEach((r, i) => {
        const q = S.p(0, 0.5, 0.4 + i * 0.3);
        E.txt(c, r[0], 300, 390 + i * 70, { size: 34, w: 700, mono: true, col: r[2], al: 'right', a: q * aL });
        E.txt(c, r[1], 320, 390 + i * 70, { size: 34, w: 700, mono: true, col: C.ink, a: q * aL });
      });
      const px = S.pw(1, 'cancels', 0.6);
      E.txt(c, 'c₁ ⊕ c₂ = p₁ ⊕ KS ⊕ p₂ ⊕ KS', 160, 560, { size: 32, w: 700, mono: true, col: C.ink, a: S.p(1, 0.5) * aL });
      // strike the KS terms
      [[0, 0]].forEach(() => {});
      const ksW = E.measure(c, 'KS', 32, 700, true);
      const pre1 = E.measure(c, 'c₁ ⊕ c₂ = p₁ ⊕ ', 32, 700, true);
      const pre2 = E.measure(c, 'c₁ ⊕ c₂ = p₁ ⊕ KS ⊕ p₂ ⊕ ', 32, 700, true);
      c.save(); c.globalAlpha *= px * aL; c.strokeStyle = C.pink; c.lineWidth = 4;
      [pre1, pre2].forEach((x0) => { c.beginPath(); c.moveTo(160 + x0 - 4, 575); c.lineTo(160 + x0 + ksW * px + 4, 545); c.stroke(); });
      c.restore();
      const pr = S.pw(1, 'two plaintexts', 0.6, 0, back);
      E.txt(c, '= p₁ ⊕ p₂', 380, 640, { size: 40, w: 800, mono: true, col: C.pink, a: clamp(pr) * aL, glow: 16, glowCol: rgba(C.pink, 0.6) });
      E.txt(c, 'the two-time pad: know one, read the other', 550, 730, { size: 23, w: 700, col: C.dim, al: 'center', a: S.pw(1, 'two-time pad', 0.5) * aL });
      E.cross(c, 160, 800, 22, C.red, S.pw(1, 'two-time pad', 0.5, 0.3, back), aL);
      E.txt(c, 'secrecy lost', 200, 800, { size: 24, w: 700, col: C.red, a: S.pw(1, 'two-time pad', 0.5, 0.3) * aL });
      // authenticity
      const p2 = S.p(2, 0.6);
      E.panel(c, 1040, 220, 780, 640, { tint: C.gold, glow: k >= 2 ? C.gold : null, glowA: 0.4, a: p2, r: 22 });
      E.txt(c, 'AUTHENTICITY', 1070, 258, { size: 19, w: 800, col: C.gold, ls: 3, a: p2 });
      cell(c, 1090, 300, 320, 56, 'tag₁ (nonce N)', C.mint, p2, { size: 20 });
      cell(c, 1450, 300, 320, 56, 'tag₂ (nonce N)', C.mint, p2, { size: 20 });
      const ps = S.pw(2, 'solve for', 0.6);
      E.arrow(c, [[1250, 362], [1400, 430]], ps, { col: C.gold, lw: 3 });
      E.arrow(c, [[1610, 362], [1460, 430]], ps, { col: C.gold, lw: 3 });
      E.node(c, 1290, 435, 280, 100, 'hash key H', { col: C.gold, icon: '🗝️', a: ps, size: 24 });
      const pf = S.pw(2, 'forge', 0.6, 0, back);
      E.arrow(c, [[1430, 540], [1430, 590]], pf, { col: C.red, lw: 3 });
      E.chip(c, 1430, 625, 'forged tags for any message', { col: C.red, size: 24, a: clamp(pf), s: 0.7 + 0.3 * pf });
      const pp = S.pw(3, 'Poly thirteen', 0.6);
      E.txt(c, 'Poly1305: a one-time key, too', 1430, 715, { size: 23, w: 700, col: C.orange, al: 'center', a: pp });
      // both broken
      const pb = S.pw(3, 'both promises', 0.6, 0, back);
      E.chip(c, 1430, 800, 'one repeat: secrecy ✗  integrity ✗', { col: C.pink, size: 26, a: clamp(pb), s: 0.7 + 0.3 * pb });
      void t;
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

  // ================================================================ ChaCha20-Poly1305 IN JAVA
  const CODE2 = [
    'SecretKey key = KeyGenerator.getInstance("ChaCha20").generateKey();',
    'Cipher c = Cipher.getInstance("ChaCha20-Poly1305");',
    'c.init(Cipher.ENCRYPT_MODE, key, new IvParameterSpec(nonce));  // 12 bytes',
    'c.updateAAD(aad);',
    'byte[] ct = c.doFinal(plain);                // ciphertext || 16-byte tag',
    '',
    'c.init(Cipher.ENCRYPT_MODE, key, new IvParameterSpec(nonce));  // same again',
    '// InvalidKeyException: Matching key and nonce from previous initialization',
  ];
  SC.javachacha = {
    head: 'ChaCha20-Poly1305 in {Java}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const k = cur(S, 2);
      const hl = {};
      if (k === 0) { hl[1] = S.col; hl[2] = S.col; } else { hl[6] = C.pink; hl[7] = C.pink; }
      const lens = CODE2.map((l) => l.length + 1);
      const upto = (n) => lens.slice(0, n).reduce((s, v) => s + v, 0);
      const target = [upto(5), upto(8)];
      const prev = k === 0 ? 0 : target[0];
      const reveal = Math.floor(lerp(prev, target[k], clamp((t - S.b(k)) / 1.6)));
      E.codeCard(c, CODE2, 140, 215, 1640, { size: 21, title: 'ChaCha.java', hl, hlW: 1600, col: S.col, glow: true, a: a0, reveal });
      E.chip(c, 1560, 260, 'JDK 11+', { col: S.col, size: 20, a: a0 });
      const p1 = S.pw(1, 'same Cipher object', 0.5, 0, back);
      card(c, 520, 770, 760, 170, 'SAME CIPHER OBJECT', 'the JDK refuses: exception', C.mint, p1, { size: 27 });
            const p2 = S.pw(1, 'new Cipher', 0.5, 0, back);
      card(c, 1400, 770, 760, 170, 'NEW CIPHER, OTHER SERVER, RESTART', 'not stopped: uniqueness is your job', C.red, p2, { size: 27, glow: true });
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
        ['🗄️', 'Field-level encryption', 'a tax ID column; row ID as AAD', 0, 'field-level', 'users/42/tax_id → nonce ‖ ct ‖ tag'],
        ['🍪', 'Encrypted cookies & tokens', 'the client holds it, can\'t read or change it', 1, 'cookies', 'session=base64(nonce ‖ ct ‖ tag)'],
        ['🔐', 'TLS 1.3 records', 'every record sealed with an AEAD', 2, 'under the hood', 'AES-GCM or ChaCha20-Poly1305'],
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
