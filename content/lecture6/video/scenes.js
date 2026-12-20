/* Lecture 6 video scenes (Block Ciphers & Modes). Registered with LV.def(6); see tools/video/README.md.
   Each scene: draw(c, S, E). Every frame is a pure function of S.t. */
(function () {
  'use strict';
  const SC = window.LV.def(6);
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
  function ebox(c, x, y, w, h, col, a, hot) {
    E.panel(c, x, y, w, h, { tint: col, glow: hot ? col : null, glowA: hot || 0, a, r: 12 });
    E.txt(c, 'E', x + w / 2 - 6, y + h / 2, { size: 26, w: 800, col, al: 'center', a });
    E.txt(c, 'K', x + w / 2 + 10, y + h / 2 + 9, { size: 16, w: 800, col: C.gold, al: 'center', a });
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
        const col = i % 3 === 0 ? C.cyan : i % 3 === 1 ? C.gold : C.orange;
        E.txt(c, ch, x, y, { size: 18, w: 500, mono: true, al: 'center', col, a: a0 * (k === 0 ? 0.55 : 0.22 * (1 - k / len)) });
      }
    }
  }

  // ---------------------------------------------------------------- the penguin bitmap (16 × 18)
  const PENGUIN = [
    '................',
    '......kkkk......',
    '.....kkkkkk.....',
    '....kkwkkwkk....',
    '....kkkkkkkk....',
    '....kkkookkk....',
    '...kkkwwwwkkk...',
    '..kkkwwwwwwkkk..',
    '..kkwwwwwwwwkk..',
    '.kkkwwwwwwwwkkk.',
    '.kk.wwwwwwwwkkk.',
    '.kk.wwwwwwww.kk.',
    '....wwwwwwww....',
    '....kwwwwwwk....',
    '.....kwwwwk.....',
    '...oooo..oooo...',
    '................',
    '................',
  ];
  const PCOL = { '.': '#cdcac3', k: '#1a1e26', w: '#f7f5f0', o: C.orange };
  const SYM = '.kwo';
  const NOISE = [C.cyan, C.pink, C.gold, C.violet, C.mint, C.blue, C.orange, '#4a515d', C.ink, '#161b24'];
  // mode: 'plain' | 'ecb' | 'cbc'. Each cell is one "block", drawn as 2×2 sub-pixels.
  // ECB: the colours depend only on the cell's content, so equal blocks look equal. CBC: they depend on the position too.
  function penguin(c, x, y, cs, mode, a, reveal = 1) {
    if (a <= 0) return;
    c.save();
    c.globalAlpha *= a;
    const n = PENGUIN.length * 16;
    PENGUIN.forEach((row, r) => {
      for (let q = 0; q < 16; q++) {
        const idx = r * 16 + q;
        if (idx / n > reveal) continue;
        const ch = row[q];
        const px = x + q * cs, py = y + r * cs;
        if (mode === 'plain') { c.fillStyle = PCOL[ch]; c.fillRect(px, py, cs, cs); continue; }
        const s = SYM.indexOf(ch);
        for (let k = 0; k < 4; k++) {
          const seed = mode === 'ecb' ? s * 4 + k : idx * 4 + k;
          c.fillStyle = NOISE[Math.floor(rnd(seed, mode === 'ecb' ? 41 : 43) * NOISE.length)];
          c.fillRect(px + (k % 2) * cs / 2, py + Math.floor(k / 2) * cs / 2, cs / 2, cs / 2);
        }
      }
    });
    c.restore();
    c.save(); c.globalAlpha *= a; c.strokeStyle = 'rgba(231,229,224,0.25)'; c.lineWidth = 1.5; c.strokeRect(x, y, 16 * cs, 18 * cs); c.restore();
  }


  const PAL = [C.cyan, C.pink, C.orange, C.violet, C.mint, C.gold];
  // a block-cipher box "D_K" (decryption)
  function dbox(c, x, y, w, h, col, a, hot) {
    E.panel(c, x, y, w, h, { tint: col, glow: hot ? col : null, glowA: hot || 0, a, r: 12 });
    E.txt(c, 'D', x + w / 2 - 6, y + h / 2, { size: 26, w: 800, col, al: 'center', a });
    E.txt(c, 'K', x + w / 2 + 10, y + h / 2 + 9, { size: 16, w: 800, col: C.gold, al: 'center', a });
  }
  // a row of byte cells; labels[i] (string) drawn centred
  function row(c, x0, y, cw, h, labels, colOf, a, o = {}) {
    labels.forEach((l, i) => {
      const col = typeof colOf === 'function' ? colOf(i) : colOf;
      const aa = typeof a === 'function' ? a(i) : a;
      cell(c, x0 + i * cw, y, cw - 4, h, l, col, aa, { size: o.size || 16, fillA: o.fillA ? o.fillA(i) : 0.18, glow: o.glow ? o.glow(i) : 0, mono: o.mono !== false });
    });
  }
  const sp = (ch) => (ch === ' ' ? '␣' : ch);

  // ================================================================ TITLE
  SC.title = {
    noHeader: true,
    draw(c, S) {
      const t = S.t;
      hexRain(c, t, { a: 0.8 * S.at(0, 1.5) });
      const pk = S.at(0.15, 0.8);
      E.txt(c, 'CRYPTOGRAPHY FOR PROGRAMMERS  ·  LECTURE 6', E.W / 2, 228 - (1 - pk) * 10, { size: 24, w: 700, al: 'center', col: C.cyan, ls: 6, a: pk });
      const lines = ['Block Ciphers', '& Modes'];
      let k = 0;
      lines.forEach((title, li) => {
        const size = 110;
        const total = E.measure(c, title, size, 800);
        let x = E.W / 2 - total / 2;
        for (let i = 0; i < title.length; i++, k++) {
          const ch = title[i];
          const w = E.measure(c, ch, size, 800);
          const p = back(clamp((t - 0.3 - k * 0.03) / 0.6));
          const col = mixc(mixc(C.cyan, C.gold, clamp(k / 12)), C.orange, clamp((k - 12) / 10));
          c.save();
          c.translate(x + w / 2, 350 + li * 126 + (1 - p) * 40);
          c.scale(0.6 + 0.4 * p, 0.6 + 0.4 * p);
          E.txt(c, ch, 0, 0, { size, w: 800, al: 'center', col, a: clamp(p), glow: 26, glowCol: rgba(col, 0.6) });
          c.restore();
          x += w;
        }
      });
      c.save();
      const ul = S.at(1.0, 1.2, ease.inOut);
      const g = c.createLinearGradient(E.W / 2 - 520, 0, E.W / 2 + 520, 0);
      g.addColorStop(0, rgba(C.cyan, 0)); g.addColorStop(0.5, rgba(C.gold, 0.9)); g.addColorStop(1, rgba(C.orange, 0));
      c.fillStyle = g; c.fillRect(E.W / 2 - 520 * ul, 552, 1040 * ul, 3);
      c.restore();
      const qs = [
        ['🧱', 'Block ciphers', 'block ciphers', C.cyan],
        ['⚙️', 'Modes: ECB, CBC, CTR', 'modes', C.gold],
        ['🔓', 'Reading data byte by byte', 'byte by byte', C.pink],
      ];
      qs.forEach((q, i) => {
        const p = back(clamp((t - S.w(0, q[2])) / 0.6));
        if (p <= 0) return;
        const x = 390 + i * 570, y = 740;
        c.save(); c.translate(x, y); c.scale(0.7 + 0.3 * p, 0.7 + 0.3 * p);
        E.panel(c, -240, -80, 480, 160, { tint: q[3], glow: q[3], glowA: 0.6, a: clamp(p), r: 24 });
        E.emoji(c, q[0], 0, -28, 52, clamp(p));
        E.txt(c, q[1], 0, 42, { size: 28, w: 700, al: 'center', a: clamp(p) });
        c.restore();
      });
    },
  };

  // ================================================================ SYMMETRIC
  SC.symmetric = {
    head: 'One key locks and unlocks: {symmetric} encryption',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.7);
      const AX = 250, BX = 1670, WY = 390;
      E.node(c, AX - 110, WY - 75, 220, 150, 'Alice', { col: C.cyan, icon: '👩', a: a0 });
      E.node(c, BX - 110, WY - 75, 220, 150, 'Bob', { col: C.cyan, icon: '👨', a: a0 });
      const pk = S.pw(0, 'same secret key', 0.6, 0, back);
      [AX, BX].forEach((x) => {
        c.save(); c.translate(x, WY - 140); c.scale(0.6 + 0.4 * pk, 0.6 + 0.4 * pk);
        E.emoji(c, '🔑', 0, 0, 46, clamp(pk));
        c.restore();
      });
      E.chip(c, 960, WY - 140, 'the same key K on both sides', { col: C.gold, size: 22, hollow: true, glow: false, a: clamp(pk) });
      c.save(); c.globalAlpha *= a0 * 0.6; c.strokeStyle = C.cyan; c.lineWidth = 3; c.setLineDash([10, 8]); c.lineDashOffset = -t * 40;
      c.beginPath(); c.moveTo(AX + 120, WY); c.lineTo(BX - 120, WY); c.stroke(); c.restore();
      const p1 = S.p(1, 0.5);
      const P = 3.0, u = ((t - S.b(1)) % P) / P;
      if (t >= S.b(1)) {
        const x = lerp(AX + 150, BX - 150, ease.inOut(u));
        const ma = p1 * clamp(u / 0.06) * (1 - clamp((u - 0.92) / 0.08));
        const inside = x > AX + 250 && x < BX - 250;
        E.chip(c, x, WY, inside ? '9f 2c a7 1e 05 b3' : 'meet at 9', { col: inside ? C.cyan : C.ink, size: 21, mono: true, hollow: true, glow: false, a: ma });
        if (inside) E.emoji(c, '🔒', x, WY - 44, 28, ma);
      }
      E.txt(c, 'encrypt with K', AX, WY + 110, { size: 21, w: 600, al: 'center', col: C.cyan, a: p1 });
      E.txt(c, 'decrypt with K', BX, WY + 110, { size: 21, w: 600, al: 'center', col: C.cyan, a: p1 });
      const pe = S.pw(1, 'Eve', 0.6);
      c.save(); c.globalAlpha *= pe * 0.7; c.strokeStyle = C.orange; c.lineWidth = 2; c.setLineDash([6, 6]);
      c.beginPath(); c.moveTo(960, WY + 20); c.lineTo(960, 520); c.stroke(); c.restore();
      E.node(c, 850, 520, 220, 120, 'Eve', { col: C.orange, icon: '🕵️', a: pe });
      E.txt(c, 'sees only ciphertext', 960, 670, { size: 21, w: 600, al: 'center', col: C.orange, a: pe });
      const p2 = S.p(1, 0.6, 0.4, back);
      c.save(); c.translate(560, 800); c.scale(0.7 + 0.3 * p2, 0.7 + 0.3 * p2);
      E.panel(c, -300, -60, 600, 120, { tint: C.mint, a: clamp(p2), r: 20 });
      E.txt(c, 'ALGORITHM', 0, -20, { size: 18, w: 800, col: C.mint, ls: 3, al: 'center', a: clamp(p2) });
      E.txt(c, 'public: AES, DES, …', 0, 20, { size: 26, w: 700, al: 'center', a: clamp(p2) });
      c.restore();
      const p3 = S.pw(1, 'same key', 0.6, 0, back);
      c.save(); c.translate(1360, 800); c.scale(0.7 + 0.3 * p3, 0.7 + 0.3 * p3);
      E.panel(c, -300, -60, 600, 120, { tint: C.gold, glow: C.gold, glowA: 0.5, a: clamp(p3), r: 20 });
      E.txt(c, 'KEY', 0, -20, { size: 18, w: 800, col: C.gold, ls: 3, al: 'center', a: clamp(p3) });
      E.txt(c, 'the only secret (Lecture 1)', 0, 20, { size: 26, w: 700, al: 'center', a: clamp(p3) });
      c.restore();
    },
  };

  // ================================================================ WHAT A BLOCK CIPHER IS
  // toy 2-bit block cipher: key K1 maps 00→10, 01→11, 10→01, 11→00
  const TOY = [2, 3, 1, 0];
  const B2 = ['00', '01', '10', '11'];
  SC.blockcipher = {
    head: 'A block cipher: a {keyed scrambling table}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const k = cur(S, 4);
      const aL = a0 * (k >= 1 ? 0.45 : 1);
      // ---- left: one AES block
      E.panel(c, 90, 220, 830, 560, { tint: C.cyan, a: aL, glow: k < 1 ? C.cyan : null, glowA: 0.35 });
      E.txt(c, 'BLOCK CIPHER', 120, 258, { size: 20, w: 800, col: C.cyan, ls: 3, a: aL });
      E.txt(c, 'AES: 16 bytes in, 16 bytes out', 120, 296, { size: 22, w: 600, col: C.dim, a: aL });
      const flip = S.pw(0, 'one input bit', 0.4);
      const cw = 44, gx = 120 + (770 - 16 * cw) / 2 + 3;
      const inB = 'attack at dawn!!';
      for (let i = 0; i < 16; i++) {
        const ch = i === 15 && flip > 0.5 ? ' ' : inB[i];
        const hot = i === 15 && flip > 0 ? 1 : 0;
        cell(c, gx + i * cw, 350, cw - 4, 50, sp(ch), hot ? C.pink : C.cyan, aL * S.p(0, 0.5, 0.2), { size: 20, glow: hot * (1 - S.p(1)) });
      }
      E.txt(c, flip > 0.5 ? "'!' → ' ' : one bit flipped (0x21 → 0x20)" : 'plaintext block', 505, 425, { size: 18, w: 600, al: 'center', col: flip > 0.5 ? C.pink : C.faint, a: aL * S.p(0, 0.5, 0.2) });
      const pe = S.p(0, 0.6, 0.8);
      E.arrow(c, [[505, 445], [505, 500]], pe, { col: C.cyan, lw: 3, a: aL });
      ebox(c, 395, 505, 220, 80, C.cyan, aL * pe, 0.4);
      E.arrow(c, [[505, 590], [505, 640]], S.p(0, 0.6, 1.3), { col: C.cyan, lw: 3, a: aL });
      const po = S.p(0, 0.6, 1.6);
      const seed = flip > 0.5 ? 77 : 71;
      for (let i = 0; i < 16; i++) cell(c, gx + i * cw, 650, cw - 4, 50, hx(rbyte(i, seed)), flip > 0.5 ? C.pink : C.cyan, aL * po, { size: 16 });
      E.txt(c, flip > 0.5 ? 'every output byte changed' : 'ciphertext block', 505, 728, { size: 18, w: 600, al: 'center', col: flip > 0.5 ? C.pink : C.faint, a: aL * po });

      // ---- right: the toy table for key K1
      const pr = S.p(1, 0.6);
      const aR = a0 * pr;
      E.panel(c, 1000, 220, 830, 560, { tint: C.gold, a: aR, glow: C.gold, glowA: 0.35 });
      E.txt(c, 'TOY: 2-BIT BLOCKS, KEY K₁', 1030, 258, { size: 20, w: 800, col: C.gold, ls: 3, a: aR });
      const IX = 1110, OX = 1560, Y0 = 330, DY = 100;
      E.txt(c, 'P', IX + 50, Y0 - 34, { size: 22, w: 700, al: 'center', col: C.dim, a: aR });
      E.txt(c, 'E(K₁, P)', OX + 50, Y0 - 34, { size: 22, w: 700, al: 'center', col: C.gold, a: aR });
      for (let i = 0; i < 4; i++) {
        cell(c, IX, Y0 + i * DY, 100, 56, B2[i], C.ink, aR, { size: 26, fillA: 0.08 });
        cell(c, OX, Y0 + i * DY, 100, 56, B2[i], C.gold, aR, { size: 26 });
      }
      const dP = S.pw(2, 'read backwards', 0.6);
      for (let i = 0; i < 4; i++) {
        const q = S.pw(1, 'every input', 0.5, i * 0.25);
        const y1 = Y0 + i * DY + 28, y2 = Y0 + TOY[i] * DY + 28;
        E.arrow(c, [[IX + 104, y1], [OX - 8, y2]], q, { col: C.gold, lw: 3, a: aR * (1 - 0.5 * dP), head: 12 });
        // beat 2: decryption runs the lines backwards
        if (dP > 0) {
          const u = ((t - S.w(2, 'read backwards')) * 0.6 + i * 0.25) % 1;
          E.dot(c, lerp(OX - 8, IX + 104, u), lerp(y2, y1, u), 7, C.mint, aR * dP, 14);
        }
      }
      E.txt(c, 'every input has its own output', 1415, 740, { size: 22, w: 700, al: 'center', col: C.gold, a: aR * S.pw(1, 'every input', 0.5) * (1 - dP) });
      E.txt(c, 'D(K₁, ·) follows the lines back: D(K₁, 11) = 01', 1415, 740, { size: 22, w: 700, al: 'center', col: C.mint, a: aR * dP });
      // beat 3: AES table size, stream cipher
      const p3 = S.p(3, 0.6, 0, back);
      E.chip(c, 1415, 820, 'AES: 2¹²⁸ rows, computed, never stored', { col: C.gold, size: 24, a: clamp(p3), s: 0.7 + 0.3 * p3 });
      const p4 = S.pw(3, 'stream cipher', 0.6, 0, back);
      E.chip(c, 505, 820, 'stream cipher: data ⊕ keystream (a different design)', { col: C.orange, size: 22, hollow: true, glow: false, a: clamp(p4) });
    },
  };

  // ================================================================ DES → 3DES → AES
  SC.des = {
    head: 'From {DES} to {AES}',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 5);
      const cards = [
        { name: 'DES', yr: '1970s', rows: [['block', '64 bits'], ['key', '56 bits']], col: C.red, beat: 0, stamp: 'BROKEN' },
        { name: '3DES', yr: 'DES × 3', rows: [['block', '64 bits'], ['security', '≈ 112 bits']], col: C.orange, beat: 2, stamp: 'RETIRED' },
        { name: 'AES', yr: 'FIPS 197, 2001', rows: [['block', '128 bits'], ['key', '128 / 192 / 256']], col: C.mint, beat: 4, stamp: 'DEFAULT' },
      ];
      const W = 520, H = 540, X0 = 120, GAP = 60, Y = 230;
      cards.forEach((cd, i) => {
        const p = back(clamp((t - S.b(cd.beat)) / 0.6));
        if (p <= 0) return;
        const on = (i === 0 && k <= 1) || (i === 1 && (k === 2 || k === 3)) || (i === 2 && k >= 4);
        const a = clamp(p) * (on ? 1 : 0.5);
        const x = X0 + i * (W + GAP);
        c.save(); c.translate(x + W / 2, Y + H / 2); c.scale(0.85 + 0.15 * p, 0.85 + 0.15 * p); c.translate(-(x + W / 2), -(Y + H / 2));
        E.panel(c, x, Y, W, H, { tint: cd.col, glow: on ? cd.col : null, glowA: 0.6, a, r: 22 });
        E.txt(c, cd.name, x + 36, Y + 62, { size: 56, w: 800, col: cd.col, a });
        E.txt(c, cd.yr, x + W - 36, Y + 66, { size: 22, w: 600, col: C.dim, al: 'right', a });
        cd.rows.forEach((r, j) => {
          E.txt(c, r[0], x + 36, Y + 140 + j * 48, { size: 24, w: 600, col: C.dim, a });
          E.txt(c, r[1], x + W - 36, Y + 140 + j * 48, { size: 26, w: 700, mono: true, al: 'right', a });
        });
        c.restore();
      });
      {
        const x = X0, a = S.p(1, 0.5) * (k <= 1 ? 1 : 0.5);
        const fp = S.p(1, 2.4, 0.3, ease.inOut);
        E.txt(c, '2⁵⁶ keys at 10¹² / s', x + 36, Y + 270, { size: 24, w: 700, col: C.ink, a });
        c.save(); c.globalAlpha *= a; E.rr(c, x + 36, Y + 300, W - 72, 26, 13); c.fillStyle = 'rgba(231,229,224,0.08)'; c.fill();
        E.rr(c, x + 36, Y + 300, (W - 72) * fp, 26, 13); c.fillStyle = C.red; c.fill(); c.restore();
        E.txt(c, `${Math.round(20 * fp)} h`, x + W - 36, Y + 360, { size: 34, w: 800, mono: true, col: C.red, al: 'right', a });
        E.txt(c, 'about 20 hours', x + 36, Y + 360, { size: 24, w: 600, col: C.dim, a: a * clamp((fp - 0.95) * 20) });
        E.txt(c, 'late 1990s: special hardware', x + 36, Y + 420, { size: 22, w: 600, col: C.dim, a: a * S.pw(1, 'Special hardware', 0.5) });
        E.txt(c, 'found DES keys in days', x + 36, Y + 452, { size: 22, w: 600, col: C.dim, a: a * S.pw(1, 'Special hardware', 0.5) });
      }
      {
        const x = X0 + W + GAP, a = S.p(2, 0.6, 0.3) * (k === 2 || k === 3 ? 1 : 0.5);
        for (let i = 0; i < 3; i++) {
          const q = S.p(2, 0.4, 0.3 + i * 0.25);
          cell(c, x + 50 + i * 150, Y + 260, 120, 60, ['E', 'D', 'E'][i] + '·DES', C.orange, a * q, { size: 20, mono: false, w: 700 });
          if (i < 2) E.arrow(c, [[x + 172 + i * 150, Y + 290], [x + 198 + i * 150, Y + 290]], q, { col: C.orange, lw: 2, a, head: 9 });
        }
        E.txt(c, 'slow: three DES runs', x + 36, Y + 370, { size: 22, w: 600, col: C.dim, a: a * S.pw(2, 'but slow', 0.5) });
        const p3 = S.p(3, 0.5);
        E.txt(c, '64-bit blocks repeat after', x + 36, Y + 420, { size: 22, w: 700, col: C.orange, a: a * p3 });
        E.txt(c, '≈ 2³² blocks × 8 B = 32 GB', x + 36, Y + 456, { size: 24, w: 700, mono: true, col: C.ink, a: a * S.pw(3, 'thirty-two gigabytes', 0.5) });
        E.txt(c, '(birthday bound, Lecture 3)', x + 36, Y + 492, { size: 20, w: 600, col: C.dim, a: a * p3 });
      }
      {
        const x = X0 + 2 * (W + GAP), a = S.p(4, 0.6, 0.3);
        for (let i = 0; i < 16; i++) {
          const v = rbyte(i + Math.floor(t * 3) * 16, 55);
          cell(c, x + 60 + (i % 4) * 58, Y + 250 + Math.floor(i / 4) * 44, 52, 38, hx(v), C.mint, a * S.p(4, 0.3, 0.3 + i * 0.03), { size: 15 });
        }
        E.txt(c, '16-byte', x + 330, Y + 300, { size: 22, w: 700, col: C.mint, a });
        E.txt(c, 'block', x + 330, Y + 330, { size: 22, w: 700, col: C.mint, a });
        E.txt(c, 'CPU instructions (AES-NI)', x + 36, Y + 470, { size: 22, w: 600, col: C.dim, a: a * S.p(4, 0.5, 1.2) });
      }
      cards.forEach((cd, i) => {
        const p = S.pw(4, 'keys of', 0.5, i * 0.25, back);
        if (p <= 0) return;
        E.chip(c, X0 + i * (W + GAP) + W / 2, Y + H + 50, cd.stamp, { col: cd.col, size: 30, a: clamp(p), s: 0.6 + 0.4 * p, rot: -0.04 });
      });
    },
  };

  // ================================================================ MEET IN THE MIDDLE
  SC.mitm = {
    head: 'Why encrypting twice fails: {meet in the middle}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const k = cur(S, 4);
      // top: the double-DES chain
      const CY = 270;
      const nodes = [['P', 230, C.ink], ['E·K₁', 560, C.orange], ['middle', 960, C.gold], ['E·K₂', 1360, C.orange], ['C', 1690, C.cyan]];
      nodes.forEach((n, i) => {
        const q = S.p(0, 0.4, 0.2 + i * 0.25);
        cell(c, n[1] - 100, CY - 32, 200, 64, n[0], n[2], a0 * q, { size: 26, mono: false, w: 800, fillA: i === 2 ? 0.1 : 0.18 });
        if (i < 4) E.arrow(c, [[n[1] + 104, CY], [nodes[i + 1][1] - 108, CY]], q, { col: C.dim, lw: 3, a: a0, head: 11 });
      });
      const p0 = S.pw(0, 'a hundred and twelve key bits', 0.6, 0, back);
      E.chip(c, 960, CY + 70, '56 + 56 = 112 key bits?', { col: C.orange, size: 24, a: clamp(p0) * (1 - 0.6 * S.p(1)), s: 0.7 + 0.3 * p0 });
      // left list: E(K1, P) for every K1, stored
      const LX = 300, RX = 1180, TY = 420, RH = 48, NR = 7;
      const p1 = S.p(1, 0.6);
      E.txt(c, 'stored: E(K₁, P) for every K₁', LX, TY - 20, { size: 22, w: 700, col: C.orange, a: a0 * p1 });
      const fill1 = S.pw(1, 'store the middle values', 1.4);
      const fillL = clamp((t - S.w(1, 'under all')) / Math.max(0.5, S.e(1) - S.w(1, 'under all')));
      const MATCH = 4;
      for (let r = 0; r < NR; r++) {
        const q = clamp(fillL * NR - r);
        const isM = r === MATCH;
        const hot = isM && S.pw(2, 'Where they meet', 0.4) > 0;
        const key = r === NR - 1 ? '…' : 'K₁ = ' + hx(rbyte(r, 11)) + hx(rbyte(r, 12)) + '…';
        E.txt(c, key, LX, TY + 28 + r * RH, { size: 19, w: 600, col: C.dim, a: a0 * p1 * q });
        if (r < NR - 1) cell(c, LX + 190, TY + 8 + r * RH, 250, 40, isM ? '5e 91 c4 07 …' : hexStr(8, 30 + r).replace(/(..)(?=.)/g, '$1 ') + ' …', hot ? C.mint : C.orange, a0 * p1 * q, { size: 17, glow: hot ? 1 : 0 });
      }
      void fill1;
      // right list: D(K2, C) for every K2, looked up
      const p2 = S.p(2, 0.6);
      E.txt(c, 'look up: D(K₂, C) for every K₂', RX, TY - 20, { size: 22, w: 700, col: C.cyan, a: a0 * p2 });
      const scan = clamp((t - S.b(2)) / Math.max(0.5, S.w(2, 'Where they meet') - S.b(2)));
      for (let r = 0; r < NR; r++) {
        const q = clamp(scan * (NR - 1) - r + 1);
        const isM = r === 2;
        const hot = isM && S.pw(2, 'Where they meet', 0.4) > 0;
        const key = r === NR - 1 ? '…' : 'K₂ = ' + hx(rbyte(r, 13)) + hx(rbyte(r, 14)) + '…';
        E.txt(c, key, RX, TY + 28 + r * RH, { size: 19, w: 600, col: C.dim, a: a0 * p2 * q });
        if (r < NR - 1) cell(c, RX + 190, TY + 8 + r * RH, 250, 40, isM ? '5e 91 c4 07 …' : hexStr(8, 40 + r).replace(/(..)(?=.)/g, '$1 ') + ' …', hot ? C.mint : C.cyan, a0 * p2 * q, { size: 17, glow: hot ? 1 : 0 });
      }
      // the meeting line
      const pm = S.pw(2, 'Where they meet', 0.6);
      E.arrow(c, [[LX + 444, TY + 28 + MATCH * RH], [RX + 186, TY + 28 + 2 * RH]], pm, { col: C.mint, lw: 3, a: a0, glow: 10, head: 0 });
      E.chip(c, 960, TY + 28 + 3 * RH - 4, 'equal middle: both keys found', { col: C.mint, size: 20, a: pm * (1 - S.p(3, 0.4)) });
      // beat 3: the count
      const p3 = S.p(3, 0.6, 0, back);
      c.save(); c.translate(960, 820); c.scale(0.75 + 0.25 * p3, 0.75 + 0.25 * p3);
      E.panel(c, -720, -60, 1440, 120, { tint: C.mint, glow: C.mint, glowA: 0.5, a: clamp(p3), r: 22 });
      E.txt(c, '2⁵⁶ + 2⁵⁶ = 2⁵⁷ steps, not 2¹¹²', 0, -18, { size: 32, w: 800, col: C.mint, al: 'center', a: clamp(p3) });
      E.txt(c, '3DES: three keys (168 bits), the same trick leaves ≈ 112 bits', 0, 26, { size: 22, w: 600, col: C.ink, al: 'center', a: clamp(p3) * S.pw(3, 'The same trick', 0.5) });
      c.restore();
      void k;
    },
  };

  // ================================================================ ECB
  SC.ecb = {
    head: 'ECB: each block {on its own}',
    draw(c, S) {
      const k = cur(S, 4);
      const a0 = S.at(0, 0.6);
      const p0 = a0 * (1 - S.p(1, 0.5));
      if (p0 > 0) {
        E.txt(c, 'a 1 MB file', 960, 300, { size: 26, w: 700, col: C.ink, al: 'center', a: p0 });
        for (let i = 0; i < 40; i++) cell(c, 160 + i * 40, 350, 36, 60, '', i === 0 ? C.gold : C.dim, p0 * S.p(0, 0.3, i * 0.02), { fillA: i === 0 ? 0.4 : 0.1 });
        E.arrow(c, [[178, 420], [178, 500]], S.pw(0, 'sixteen bytes', 0.5), { col: C.gold, lw: 3, a: p0 });
        ebox(c, 100, 505, 160, 70, C.gold, p0 * S.pw(0, 'sixteen bytes', 0.5), 0.5);
        E.txt(c, 'AES handles one 16-byte block', 300, 540, { size: 24, w: 600, col: C.gold, a: p0 * S.pw(0, 'sixteen bytes', 0.5) });
        E.chip(c, 960, 700, 'mode of operation: how to encrypt the rest', { col: C.gold, size: 28, a: p0 * S.pw(0, 'mode of operation', 0.6) });
      }
      const p1 = S.p(1, 0.6);
      const dim2 = k >= 2 ? 0.75 : 1;
      if (p1 > 0) {
        const labs = ['YES', 'NO', 'YES', 'YES', 'MAYBE', 'NO'];
        const ids = { YES: 0, NO: 1, MAYBE: 2 };
        const BW = 230, X0 = 960 - (6 * BW) / 2 + 15;
        const hl = S.pw(2, 'equal plaintext blocks', 0.5);
        labs.forEach((l, i) => {
          const x = X0 + i * BW;
          const q = S.p(1, 0.5, 0.4 + i * 0.25);
          const same = l === 'YES' ? hl : 0;
          cell(c, x, 230, BW - 30, 52, l, C.ink, p1 * dim2, { size: 22, fillA: 0.08 });
          E.arrow(c, [[x + (BW - 30) / 2, 286], [x + (BW - 30) / 2, 312]], q, { col: C.dim, lw: 2, a: p1 * dim2, head: 9 });
          ebox(c, x + 40, 314, BW - 110, 44, C.gold, p1 * q * dim2, 0);
          E.arrow(c, [[x + (BW - 30) / 2, 362], [x + (BW - 30) / 2, 388]], q, { col: C.dim, lw: 2, a: p1 * dim2, head: 9 });
          const hexv = hexStr(8, 20 + ids[l]).replace(/(..)(?=.)/g, '$1 ');
          cell(c, x, 390, BW - 30, 52, hexv, same > 0 ? C.pink : C.gold, p1 * q * dim2, { size: 18, glow: same });
        });
        E.txt(c, 'equal blocks in → equal blocks out', 960, 476, { size: 22, w: 700, col: C.pink, al: 'center', a: hl });
      }
      const pp = S.pw(2, 'picture of a penguin', 0.6);
      const CS = 19;
      penguin(c, 360, 520, CS, 'plain', pp);
      E.txt(c, 'plaintext bitmap', 360 + 8 * CS, 520 + 18 * CS + 26, { size: 20, w: 700, col: C.dim, al: 'center', a: pp });
      const pa = S.pw(2, 'picture of a penguin', 0.6, 0.6);
      E.arrow(c, [[720, 690], [840, 690]], pa, { col: C.gold, lw: 3, a: pp });
      E.txt(c, 'AES-ECB', 780, 660, { size: 18, w: 800, col: C.gold, al: 'center', a: pp * pa });
      const pe = S.pw(2, 'still see', 0.9);
      penguin(c, 870, 520, CS, 'ecb', pa, pe + pa * 0.0001);
      E.txt(c, 'ciphertext: still a penguin', 870 + 8 * CS, 520 + 18 * CS + 26, { size: 20, w: 700, col: C.pink, al: 'center', a: pa * S.pw(2, 'still see', 0.6) });
      const p3 = S.p(3, 0.6, 0, back);
      c.save(); c.translate(1520, 700); c.scale(0.7 + 0.3 * p3, 0.7 + 0.3 * p3);
      E.panel(c, -300, -150, 600, 300, { tint: C.red, glow: C.red, glowA: 0.6, a: clamp(p3), r: 22 });
      E.txt(c, 'NEVER USE ECB', 0, -100, { size: 30, w: 800, col: C.red, al: 'center', ls: 2, a: clamp(p3) });
      const pj = S.pw(3, 'in Java', 0.6);
      E.txt(c, 'Cipher.getInstance("AES")', 0, -30, { size: 24, w: 600, mono: true, al: 'center', col: C.ink, a: clamp(p3) * pj });
      E.txt(c, '=', 0, 14, { size: 26, w: 700, al: 'center', col: C.dim, a: clamp(p3) * pj });
      E.txt(c, '"AES/ECB/PKCS5Padding"', 0, 58, { size: 24, w: 700, mono: true, al: 'center', col: C.red, a: clamp(p3) * S.pw(3, 'gives you E C B', 0.5) });
      E.txt(c, 'always name the mode', 0, 110, { size: 20, w: 600, al: 'center', col: C.dim, a: clamp(p3) * S.pw(3, 'gives you E C B', 0.5, 0.6) });
      c.restore();
    },
  };

  // ================================================================ CBC
  SC.cbc = {
    head: 'CBC: {chain} each block to the one before',
    draw(c, S) {
      const k = cur(S, 3);
      const a0 = S.at(0, 0.6);
      const dimChain = k >= 2 ? 0.4 : 1;
      const XS = [460, 760, 1060], PY = 240, XY = 330, EY = 380, CY = 480;
      const ac = a0 * dimChain;
      const piv = S.pw(1, 'I V', 0.6, 0, back);
      cell(c, 110, CY, 170, 56, 'IV', C.violet, ac * clamp(piv), { size: 24, w: 800, mono: false, glow: k === 1 ? 0.8 : 0 });
      E.txt(c, hexStr(8, 31), 195, CY + 82, { size: 17, w: 600, mono: true, col: C.violet, al: 'center', a: ac * clamp(piv) });
      E.arrow(c, [[195, CY], [195, XY], [XS[0] - 16, XY]], S.pw(1, 'I V', 0.8, 0.3), { col: C.violet, lw: 3, a: ac });
      XS.forEach((x, i) => {
        const q = S.p(0, 0.5, 0.3 + i * 0.5);
        cell(c, x - 110, PY - 28, 220, 52, 'P' + (i + 1), C.ink, ac * q, { size: 24, mono: false, w: 800, fillA: 0.08 });
        E.arrow(c, [[x, PY + 26], [x, XY - 18]], q, { col: C.dim, lw: 2.5, a: ac, head: 9 });
        xor(c, x, XY, 15, C.gold, ac * q);
        E.arrow(c, [[x, XY + 16], [x, EY - 4]], q, { col: C.dim, lw: 2.5, a: ac, head: 9 });
        ebox(c, x - 70, EY, 140, 56, C.gold, ac * q, 0);
        E.arrow(c, [[x, EY + 58], [x, CY - 4]], q, { col: C.dim, lw: 2.5, a: ac, head: 9 });
        cell(c, x - 110, CY, 220, 56, 'C' + (i + 1), C.gold, ac * q, { size: 24, mono: false, w: 800 });
        if (i < 2) {
          const q2 = S.p(0, 0.6, 0.6 + i * 0.5);
          E.arrow(c, [[x + 110, CY + 28], [x + 150, CY + 28], [x + 150, XY], [XS[i + 1] - 16, XY]], q2, { col: C.gold, lw: 3, a: ac, glow: 8 });
        }
      });
      E.txt(c, 'Cᵢ = E(K, Pᵢ ⊕ Cᵢ₋₁)', 1270, 330, { size: 32, w: 700, col: C.gold, a: a0 * S.p(0, 0.6, 1.6) * dimChain });
      E.txt(c, 'C₀ = IV: 16 random bytes,', 1270, 400, { size: 24, w: 600, col: C.violet, a: a0 * piv * dimChain });
      E.txt(c, 'new for every message', 1270, 436, { size: 24, w: 600, col: C.violet, a: a0 * piv * dimChain });
      const p2 = S.pw(1, 'stored in front', 0.6) * (1 - S.p(2, 0.5));
      ['IV', 'C1', 'C2', 'C3'].forEach((l, i) => cell(c, 360 + i * 170, 660, 160, 56, l, i === 0 ? C.violet : C.gold, p2 * S.pw(1, 'stored in front', 0.4, i * 0.15), { size: 22, mono: false, w: 800 }));
      E.txt(c, 'what you store or send', 1060, 688, { size: 22, w: 600, col: C.dim, a: p2 });
      E.chip(c, 690, 780, 'the IV is public, not secret', { col: C.violet, size: 24, a: p2 });
      const p3 = S.p(2, 0.6);
      const CS = 16;
      penguin(c, 1230, 490, CS, 'plain', p3 * 0.9);
      E.arrow(c, [[1498, 634], [1552, 634]], p3, { col: C.gold, lw: 3, a: p3 });
      penguin(c, 1566, 490, CS, 'cbc', p3, S.p(2, 1.0, 0.3));
      E.txt(c, 'AES-CBC: no penguin', 1566 + 8 * CS, 490 + 18 * CS + 24, { size: 20, w: 700, col: C.gold, al: 'center', a: p3 });
    },
  };

  // ================================================================ CBC DECRYPTION
  const C1H = '68f8c34e0820c9bc8a825f492e50172c'.match(/../g);
  const C2H = '82a5b704116880c304c7c536eaecaf39'.match(/../g);
  const P1S = 'block one is 16B', P2S = 'pay bob $100.00!';
  const P1G = 'b0d4e8a555c0511bc1defa6e1913ba39'.match(/../g);
  SC.cbcdec = {
    head: 'CBC decryption: {run it backwards}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const cw = 27, BX = [470, 1040], BW = 16 * cw - 4, CYr = 240, DY = 320, XY = 432, PY = 470;
      const mid = BX.map((x) => x + BW / 2);
      const pf = S.pw(1, 'flip bits', 0.4);
      const flipped = pf > 0.5;
      // IV
      cell(c, 150, CYr, 240, 44, 'IV = C₀', C.violet, a0, { size: 22, mono: false, w: 800 });
      E.txt(c, '00 01 02 … 0f', 270, CYr + 66, { size: 17, w: 600, mono: true, col: C.violet, al: 'center', a: a0 });
      E.txt(c, 'C₁', mid[0], CYr - 18, { size: 22, w: 800, col: C.gold, al: 'center', a: a0 });
      E.txt(c, 'C₂', mid[1], CYr - 18, { size: 22, w: 800, col: C.gold, al: 'center', a: a0 });
      row(c, BX[0], CYr, cw, 44, C1H.map((v, i) => (i === 9 && flipped ? '8a' : v)), (i) => (i === 9 && flipped ? C.red : C.gold), a0, { size: 13, glow: (i) => (i === 9 ? pf : 0) });
      row(c, BX[1], CYr, cw, 44, C2H, C.gold, a0, { size: 13 });
      for (let b = 0; b < 2; b++) {
        const q = S.p(0, 0.5, 0.4 + b * 0.3);
        E.arrow(c, [[mid[b], CYr + 46], [mid[b], DY - 4]], q, { col: C.dim, lw: 2.5, a: a0, head: 9 });
        dbox(c, mid[b] - 70, DY, 140, 56, C.mint, a0 * q, 0.3);
        E.arrow(c, [[mid[b], DY + 58], [mid[b], XY - 18]], q, { col: C.dim, lw: 2.5, a: a0, head: 9 });
        xor(c, mid[b], XY, 15, C.gold, a0 * q);
        E.arrow(c, [[mid[b], XY + 16], [mid[b], PY - 4]], q, { col: C.dim, lw: 2.5, a: a0, head: 9 });
      }
      const qc = S.p(0, 0.7, 1.3);
      E.arrow(c, [[270, CYr + 80], [270, XY], [mid[0] - 18, XY]], qc, { col: C.violet, lw: 3, a: a0 });
      E.arrow(c, [[BX[0] + BW + 2, CYr + 22], [955, CYr + 22], [955, XY], [mid[1] - 18, XY]], qc, { col: C.gold, lw: 3, a: a0, glow: 8 });
      // the flipped bit travelling down the chain
      if (pf > 0 && t < S.e(1)) {
        const u = ((t - S.w(1, 'flip bits')) * 0.7) % 1;
        const pts = [[BX[0] + 9 * cw + 11, CYr + 44], [BX[0] + 9 * cw + 11, CYr + 52], [955, CYr + 52], [955, XY], [mid[1] - 18, XY]];
        const pp = E.pointAt(pts, u);
        E.dot(c, pp[0], pp[1], 8, C.red, pf, 16);
      }
      // plaintext rows
      const po = S.p(0, 0.6, 1.0);
      const garb = S.pw(1, 'garbage', 0.4) > 0.5;
      const nine = S.pw(1, 'nine hundred', 0.4) > 0.5;
      row(c, BX[0], PY, cw, 44, garb ? P1G : P1S.split('').map(sp), garb ? C.red : C.ink, a0 * po, { size: garb ? 13 : 18, fillA: () => (garb ? 0.18 : 0.08) });
      row(c, BX[1], PY, cw, 44, P2S.split('').map((ch, i) => (i === 9 && nine ? '9' : sp(ch))), (i) => (i === 9 && nine ? C.red : C.ink), a0 * po, { size: 18, fillA: () => 0.08, glow: (i) => (i === 9 && nine ? 1 : 0) });
      E.txt(c, 'P₁', mid[0], PY + 72, { size: 22, w: 800, col: garb ? C.red : C.ink, al: 'center', a: a0 * po });
      E.txt(c, 'P₂', mid[1], PY + 72, { size: 22, w: 800, col: C.ink, al: 'center', a: a0 * po });
      E.txt(c, garb ? 'garbage' : '', mid[0] + 40, PY + 72, { size: 20, w: 700, col: C.red, a: a0 * po });
      // notes on the right
      E.txt(c, 'decrypt with D', 1520, DY + 28, { size: 22, w: 700, col: C.mint, a: a0 * S.p(0, 0.5, 0.6) });
      E.txt(c, 'then XOR the', 1520, XY - 14, { size: 22, w: 700, col: C.gold, a: a0 * qc });
      E.txt(c, 'previous C', 1520, XY + 16, { size: 22, w: 700, col: C.gold, a: a0 * qc });
      // formula
      const pfm = S.pw(0, 'P i equals', 0.6);
      E.txt(c, 'Pᵢ = D(K, Cᵢ) ⊕ Cᵢ₋₁', 960, 600, { size: 44, w: 800, col: C.mint, al: 'center', a: pfm * (1 - 0.4 * S.p(1)), glow: 14 });
      // beat 1: the flip explained
      const p1 = S.pw(1, 'same bits flip', 0.5);
      E.rich(c, [['C₁ byte 9: ', C.dim, 600], ['82 ⊕ 08 = 8a', C.red, 800], ['     so     ', C.dim, 600], ['P₂ byte 9: ', C.dim, 600], ["'1' ⊕ 08 = '9'", C.red, 800]], 960, 690, { size: 28, al: 'center', a: p1 });
      // beat 2: Sweet32
      const p2 = S.p(2, 0.6, 0, back);
      c.save(); c.translate(960, 820); c.scale(0.75 + 0.25 * p2, 0.75 + 0.25 * p2);
      E.panel(c, -760, -62, 1520, 124, { tint: C.orange, glow: C.orange, glowA: 0.5, a: clamp(p2), r: 22 });
      E.txt(c, 'e.g. if C₅ = C₉, then P₅ ⊕ C₄ = P₉ ⊕ C₈, so P₅ ⊕ P₉ = C₄ ⊕ C₈', 0, -20, { size: 30, w: 700, col: C.ink, al: 'center', a: clamp(p2) });
      E.txt(c, 'Sweet32: 64-bit blocks repeat after ≈ 32 GB, and anyone can compute that XOR', 0, 28, { size: 22, w: 600, col: C.orange, al: 'center', a: clamp(p2) * S.pw(2, 'sweet thirty-two', 0.5) });
      c.restore();
    },
  };

  // ================================================================ THE CBC IV
  SC.iv = {
    head: 'The CBC IV: {random} and {unpredictable}',
    draw(c, S) {
      const a0 = S.at(0, 0.6);
      const k = cur(S, 4);
      const aL = a0 * (k >= 1 ? 0.45 : 1);
      E.panel(c, 90, 220, 800, 560, { tint: C.violet, a: aL, glow: k < 1 ? C.violet : null, glowA: 0.35 });
      E.txt(c, 'WHY AN IV AT ALL?', 120, 258, { size: 20, w: 800, col: C.violet, ls: 3, a: aL });
      const rowsL = [
        ['no IV', 'Monday', 'c4 1f 9a 37 …', C.red, 0],
        ['no IV', 'Tuesday', 'c4 1f 9a 37 …', C.red, 0],
        ['random IV', 'Monday', hexStr(8, 71).replace(/(..)(?=.)/g, '$1 ') + ' …', C.mint, 1],
        ['random IV', 'Tuesday', hexStr(8, 72).replace(/(..)(?=.)/g, '$1 ') + ' …', C.mint, 1],
      ];
      rowsL.forEach((r, i) => {
        const q = S.p(0, 0.5, 0.3 + i * 0.5);
        const y = 320 + i * 100 + (i >= 2 ? 40 : 0);
        E.txt(c, r[0] + ', ' + r[1], 120, y + 26, { size: 20, w: 600, col: C.dim, a: aL * q });
        cell(c, 330, y, 230, 52, 'pay bob $100', C.ink, aL * q, { size: 19, fillA: 0.08 });
        E.arrow(c, [[566, y + 26], [600, y + 26]], q, { col: C.dim, lw: 2, a: aL, head: 9 });
        cell(c, 606, y, 250, 52, r[2], r[3], aL * q, { size: 18 });
      });
      E.txt(c, 'same ciphertext: the repeat shows', 490, 528, { size: 20, w: 700, col: C.red, al: 'center', a: aL * S.p(0, 0.5, 1.0) });
      E.txt(c, 'different every time', 490, 748, { size: 20, w: 700, col: C.mint, al: 'center', a: aL * S.p(0, 0.5, 2.0) });
      // right: testing a guess with a known next IV
      const pr = S.p(1, 0.6);
      const aR = a0 * pr;
      E.panel(c, 940, 220, 890, 560, { tint: C.pink, a: aR, glow: C.pink, glowA: 0.35 });
      E.txt(c, 'A PREDICTABLE IV LETS HER TEST A GUESS', 970, 258, { size: 20, w: 800, col: C.pink, ls: 3, a: aR });
      E.txt(c, 'she saw C₄ and C₅; she wants the secret block P₅', 970, 312, { size: 24, w: 600, col: C.dim, a: aR });
      E.txt(c, 'she knows the next IV', 970, 352, { size: 24, w: 700, col: C.violet, a: aR * S.pw(1, 'knows the next', 0.5) });
      const p2 = S.pw(2, 'she sends', 0.5);
      E.rich(c, [['she sends  ', C.dim, 600], ['G ⊕ C₄ ⊕ IV', C.ink, 800], ['next', C.violet, 800]], 970, 430, { size: 30, a: aR * p2 });
      const p3 = S.pw(2, 'cancels', 0.5);
      const segs = [['CBC: ', C.dim, 600], ['G ⊕ C₄ ', C.ink, 800], ['⊕ IVnext ⊕ IVnext', C.violet, 800]];
      E.rich(c, segs, 970, 500, { size: 30, a: aR * p3 });
      const w0 = E.measure(c, segs[0][0], 30, 600) + E.measure(c, segs[1][0], 30, 800);
      const w1 = E.measure(c, segs[2][0], 30, 800);
      c.save(); c.globalAlpha *= aR * p3; c.strokeStyle = C.red; c.lineWidth = 4;
      c.beginPath(); c.moveTo(970 + w0, 500); c.lineTo(970 + w0 + w1 * S.pw(2, 'cancels', 0.6, 0.3), 500); c.stroke(); c.restore();
      E.txt(c, '= G ⊕ C₄, then E(K, G ⊕ C₄)', 970, 570, { size: 30, w: 800, col: C.ink, a: aR * S.pw(2, 'cancels', 0.5, 0.6) });
      const pm = S.pw(2, 'output matches', 0.5, 0, back);
      E.check(c, 995, 650, 28, C.mint, clamp(pm), aR);
      E.txt(c, 'output = C₅  exactly when  G = P₅', 1035, 650, { size: 28, w: 800, col: C.mint, a: aR * clamp(pm) });
      E.txt(c, '(E got the same input as for P₅: P₅ ⊕ C₄)', 1035, 700, { size: 22, w: 600, col: C.dim, a: aR * clamp(pm) });
      // beat 3: BEAST and the rule
      const p4 = S.p(3, 0.6, 0, back);
      E.chip(c, 1385, 830, 'BEAST · TLS 1.0: next IV = last ciphertext block', { col: C.pink, size: 22, a: clamp(p4), s: 0.7 + 0.3 * p4 });
      const p5 = S.pw(3, 'no counters', 0.6, 0, back);
      E.chip(c, 490, 830, 'CBC IV: fresh SecureRandom bytes, never a counter', { col: C.violet, size: 22, a: clamp(p5), s: 0.7 + 0.3 * p5 });
    },
  };

  // ================================================================ PADDING
  SC.padding = {
    head: 'Padding to whole blocks: {PKCS #7}',
    draw(c, S) {
      const a0 = S.at(0, 0.6);
      const p0 = S.pw(0, 'adds n bytes', 0.6, 0, back);
      E.chip(c, 960, 240, 'add n bytes, each with the value n', { col: C.pink, size: 26, a: clamp(p0), s: 0.7 + 0.3 * p0 });
      const cw = 52, X0 = 600;
      const dimR = 1 - 0.45 * S.p(2, 0.5);
      const ex = [
        { msg: 'attack at 9pm', pad: 3, y: 300, ph: 'Thirteen bytes', lab: '13 bytes', res: '+ 3 → 16 bytes' },
        { msg: 'meet me at 9pm, gate', pad: 12, y: 390, ph: 'Twenty bytes', lab: '20 bytes', res: '+ 12 → 32 bytes' },
        { msg: 'pay bob $100.00!', pad: 16, y: 530, ph: 'Exactly sixteen', lab: '16 bytes', res: '+ 16 → 32 bytes' },
      ];
      ex.forEach((e) => {
        const q = S.pw(1, e.ph, 0.5);
        if (q <= 0) return;
        const n = e.msg.length + e.pad;
        for (let i = 0; i < n; i++) {
          const isPad = i >= e.msg.length;
          const qq = isPad ? S.pw(1, e.ph, 0.25, 0.4 + (i - e.msg.length) * 0.04) : q;
          const r = Math.floor(i / 16), col = i % 16;
          cell(c, X0 + col * cw, e.y + r * 54, cw - 4, 48, isPad ? hx(e.pad) : sp(e.msg[i]), isPad ? C.pink : C.ink, a0 * qq * dimR, { size: isPad ? 17 : 21, fillA: isPad ? 0.25 : 0.08 });
        }
        E.txt(c, e.lab, X0 - 24, e.y + 24, { size: 22, w: 700, col: C.ink, al: 'right', a: a0 * q * dimR });
        E.txt(c, e.res, X0 + 16 * cw + 24, e.y + 24 + (n > 16 ? 27 : 0), { size: 22, w: 700, col: C.pink, a: a0 * S.pw(1, e.ph, 0.5, 0.8) * dimR });
      });
      // beat 2: the receiver's check
      const p2 = S.p(2, 0.6);
      const ends = [['… 01', true], ['… 02 02', true], ['… 03 03 03', true], ['… 05 03', false]];
      ends.forEach((e, i) => {
        const q = S.p(2, 0.4, 0.3 + i * 0.3, back);
        const x = 330 + i * 420;
        E.chip(c, x, 720, e[0], { col: e[1] ? C.mint : C.red, size: 26, mono: true, a: clamp(q), hollow: true, glow: false, w: 260 });
        if (e[1]) E.check(c, x + 160, 720, 26, C.mint, clamp(q), 1);
        else E.cross(c, x + 160, 720, 24, C.red, clamp(q), 1);
      });
      E.txt(c, 'valid: the last byte n is 1 to 16, and the last n bytes all equal n', 960, 800, { size: 24, w: 600, col: C.dim, al: 'center', a: p2 });
      E.txt(c, 'anything else: "bad padding"', 960, 850, { size: 26, w: 800, col: C.red, al: 'center', a: S.pw(2, 'bad padding', 0.5) });
    },
  };

  // ================================================================ PADDING ORACLE
  const SECRET = 'session=8f3k2q7z';
  SC.oracle = {
    head: 'A {padding oracle}, byte by byte',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 7);
      const a0 = S.at(0, 0.6);
      E.node(c, 110, 220, 210, 120, 'attacker', { col: C.orange, icon: '😈', a: a0 });
      E.node(c, 1610, 220, 210, 120, 'server', { col: C.pink, icon: '🖥️', a: a0 });
      // what she sends
      const ps = S.p(1, 0.6);
      E.chip(c, 740, 280, "C′: fake previous block (hers)", { col: C.orange, size: 22, hollow: true, glow: false, a: a0 * ps });
      E.chip(c, 1160, 280, 'C₁: the target block', { col: C.gold, size: 22, hollow: true, glow: false, a: a0 * ps });
      // phases
      const t1 = S.w(1, 'tries every last byte'), t2 = S.b(2) - 0.15;
      const t3 = S.w(4, 'tries the byte'), t4 = S.w(4, 'reads two two');
      const ph1 = t >= t1 && t < S.b(4);
      const ph2 = t >= S.w(4, 'decrypt to two');
      const g1 = t >= t1 ? Math.min(0x74, Math.floor(0x74 * clamp((t - t1) / Math.max(0.3, t2 - t1)))) : -1;
      const g2 = t >= t3 ? Math.min(0x3b, Math.floor(0x3b * clamp((t - t3) / Math.max(0.3, t4 - t3)))) : -1;
      const ok1 = ph1 && g1 === 0x74, ok2 = ph2 && g2 === 0x3b;
      // row C′
      const cw = 54, X0 = 520;
      const RY = [390, 470, 550];
      const cvals = [], ccols = [];
      for (let i = 0; i < 16; i++) { cvals.push(hx(i)); ccols.push(C.dim); }
      if (ph1 && g1 >= 0) { cvals[15] = hx(g1); ccols[15] = ok1 ? C.mint : C.orange; }
      if (ph2) { cvals[15] = '77'; ccols[15] = C.mint; if (g2 >= 0) { cvals[14] = hx(g2); ccols[14] = ok2 ? C.mint : C.orange; } }
      const pr = S.p(1, 0.6, 0.3);
      E.txt(c, 'C′ she sends', X0 - 20, RY[0] + 24, { size: 21, w: 700, col: C.orange, al: 'right', a: a0 * pr });
      row(c, X0, RY[0], cw, 48, cvals, (i) => ccols[i], a0 * pr, { size: 18, glow: (i) => (ccols[i] === C.orange || ccols[i] === C.mint ? 0.7 : 0) });
      // row D(K, C1): hidden, revealed byte by byte
      const pd = S.p(1, 0.6, 0.8);
      const revD15 = S.pw(3, 'seven five', 0.4) > 0.5, revD14 = S.pw(4, 'reveals a seven', 0.4) > 0.5;
      const dv = []; for (let i = 0; i < 16; i++) dv.push('??');
      if (revD15) dv[15] = '75';
      if (revD14) dv[14] = '39';
      E.txt(c, 'D(K, C₁), hidden', X0 - 20, RY[1] + 24, { size: 21, w: 700, col: C.dim, al: 'right', a: a0 * pd });
      row(c, X0, RY[1], cw, 48, dv, (i) => (dv[i] === '??' ? C.dim : C.mint), a0 * pd, { size: 18, fillA: (i) => (dv[i] === '??' ? 0.05 : 0.25) });
      // row P′ (inside the server)
      const pv = [], pc = [];
      for (let i = 0; i < 16; i++) { pv.push('··'); pc.push(C.dim); }
      if (ph1 && g1 >= 0) { pv[15] = hx(0x75 ^ g1); pc[15] = ok1 ? C.mint : C.orange; }
      if (ph2) { pv[15] = '02'; pc[15] = C.mint; if (g2 >= 0) { pv[14] = hx(0x39 ^ g2); pc[14] = ok2 ? C.mint : C.orange; } }
      E.txt(c, 'P′ = D ⊕ C′', X0 - 20, RY[2] + 24, { size: 21, w: 700, col: C.pink, al: 'right', a: a0 * pd });
      row(c, X0, RY[2], cw, 48, pv, (i) => pc[i], a0 * pd, { size: 18, fillA: (i) => (pv[i] === '··' ? 0.05 : 0.22) });
      // server answers
      if (k === 0) {
        E.chip(c, 1715, 400, '"bad padding"', { col: C.red, size: 22, mono: true, a: a0 * S.pw(0, 'bad padding', 0.5) });
        E.chip(c, 1715, 460, '"bad data"', { col: C.mint, size: 22, mono: true, a: a0 * S.pw(0, 'bad data', 0.5) });
      } else {
        const okNow = ok1 || ok2 || (k >= 2 && k <= 3);
        const trying = (ph1 && g1 >= 0) || (ph2 && g2 >= 0);
        if (trying || k >= 2) E.chip(c, 1715, 420, okNow ? 'padding OK' : '"bad padding"', { col: okNow ? C.mint : C.red, size: 22, mono: !okNow, a: a0 * (k >= 5 ? 0.5 : 1), glow: okNow ? 22 : 12 });
        const n = ph2 ? g2 + 1 : g1 + 1;
        if (trying && k <= 4) E.txt(c, `try ${n} / 256`, 1715, 490, { size: 24, w: 800, mono: true, col: okNow ? C.mint : C.orange, al: 'center', a: a0 });
        // a request flying while trying
        if (trying && !okNow) {
          const u = ((t - t1) * 1.8) % 1;
          E.dot(c, lerp(330, 1600, u), 300, 6, C.orange, a0 * 0.8, 10);
        }
      }
      E.txt(c, 'two answers = an oracle', 1715, 550, { size: 19, w: 700, col: C.pink, al: 'center', a: a0 * S.pw(1, 'oracle', 0.5) * (k <= 1 ? 1 : 0) });
      // derivations
      const DY1 = 645, DY2 = 690;
      const fade4 = 1 - S.p(4, 0.4);
      E.txt(c, 'g = 0x74 makes the last P′ byte 0x01: valid', 960, DY1, { size: 26, w: 700, col: C.mint, al: 'center', a: S.p(2, 0.5) * fade4 });
      E.txt(c, "D's last byte = 0x74 ⊕ 0x01 = 0x75;   0x75 ⊕ 0x0f (real IV byte) = 0x7a = 'z'", 960, DY2, { size: 26, w: 700, col: C.ink, al: 'center', a: S.pw(3, 'seven five', 0.5) * fade4 });
      const fade6 = 1 - S.p(5, 0.4);
      E.txt(c, 'last byte 0x75 ⊕ 0x02 = 0x77;   g = 0x3b gives 02 02', 960, DY1, { size: 26, w: 700, col: C.mint, al: 'center', a: S.pw(4, 'decrypt to two', 0.5) * fade6 });
      E.txt(c, "0x3b ⊕ 0x02 = 0x39;   0x39 ⊕ 0x0e (real IV byte) = 0x37 = '7'", 960, DY2, { size: 26, w: 700, col: C.ink, al: 'center', a: S.pw(4, 'reveals a seven', 0.5) * fade6 });
      // recovered plaintext
      const pp = S.p(2, 0.5);
      let nRev = 0;
      if (t >= S.w(3, 'the letter z')) nRev = 1;
      if (t >= S.w(4, 'reveals a seven')) nRev = 2;
      if (t >= S.b(5)) nRev = 2 + Math.floor(clamp((t - S.b(5)) / Math.max(0.5, S.w(5, 'no key') - S.b(5))) * 14);
      E.txt(c, 'recovered', X0 - 20, 764, { size: 21, w: 700, col: C.mint, al: 'right', a: a0 * pp });
      for (let i = 0; i < 16; i++) {
        const shown = 15 - i < nRev;
        cell(c, X0 + i * cw, 740, cw - 4, 48, shown ? SECRET[i] : '?', shown ? C.mint : C.dim, a0 * pp, { size: 21, fillA: shown ? 0.25 : 0.06 });
      }
      const p5 = S.p(5, 0.5, 0, back);
      E.chip(c, 1715, 640, 'POODLE · SSL 3.0', { col: C.pink, size: 22, a: clamp(S.pw(5, 'poodle', 0.5, 0, back)) });
      E.chip(c, 960, 850, '≤ 256 tries per byte · never the key', { col: C.gold, size: 26, a: clamp(p5) * (1 - S.p(6, 0.4)), s: 0.7 + 0.3 * p5 });
      const p6 = S.p(6, 0.6, 0, back);
      c.save(); c.translate(960, 850); c.scale(0.75 + 0.25 * p6, 0.75 + 0.25 * p6);
      E.panel(c, -680, -44, 1360, 88, { tint: C.pink, glow: C.pink, glowA: 0.5, a: clamp(p6), r: 22 });
      E.txt(c, 'the fix: reject tampered data before decrypting (a MAC, Lecture 5)', 0, 0, { size: 28, w: 800, col: C.pink, al: 'center', a: clamp(p6) });
      c.restore();
    },
  };

  // ================================================================ CTR
  const NONCE = ['a3', 'f1', 'c2', 'd4', 'e5', 'b6', '97', '88', '12', '34', '56', '78'];
  SC.ctr = {
    head: 'CTR: encrypt a {counter}, not the data',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 4);
      const a0 = S.at(0, 0.6);
      // the 16-byte counter block
      const cw = 52, X0 = 544;
      const pb = S.pw(0, 'counter block', 0.6);
      const pc = S.pw(0, 'four-byte counter', 0.5);
      const cnt = pc > 0 ? Math.floor((t - S.w(0, 'four-byte counter')) * 1.5) % 4 : 0;
      for (let i = 0; i < 16; i++) {
        const isN = i < 12;
        cell(c, X0 + i * cw, 226, cw - 4, 46, isN ? NONCE[i] : i === 15 ? hx(cnt) : '00', isN ? C.violet : C.mint, a0 * Math.max(pb * 0.45, isN ? S.pw(0, 'twelve-byte nonce', 0.4, i * 0.03) : pc), { size: 17, glow: !isN && i === 15 ? pc * 0.7 : 0 });
      }
      E.txt(c, 'nonce: 12 bytes, unique per message', X0, 296, { size: 19, w: 700, col: C.violet, a: a0 * S.pw(0, 'twelve-byte nonce', 0.5) });
      E.txt(c, 'counter: 4 bytes', X0 + 12 * cw, 296, { size: 19, w: 700, col: C.mint, a: a0 * pc });
      // the columns
      const XS = [400, 660, 920, 1180];
      const dimL = k >= 3 ? 0.5 : 1;
      const a = a0 * dimL;
      const msg = ['pay 100 ', 'to bob, ', 'ref 4471', ' thanks!'];
      const L = [['counter', 352, C.violet], ['E(K, ·)', 428, C.gold], ['keystream', 507, C.orange], ['data', 612, C.ink], ['ciphertext', 692, C.cyan]];
      L.forEach((l, j) => E.txt(c, l[0], 100, l[1], { size: 19, w: 700, col: l[2], a: a * (j < 3 ? S.p(1, 0.5) : S.pw(1, 'with the data', 0.5)) }));
      XS.forEach((x, i) => {
        const q = S.p(1, 0.4, i * 0.2);
        const hot = k === 2 && S.pw(2, 'block five thousand', 0.3) > 0 && i === 3 ? 1 : 0;
        cell(c, x - 115, 330, 230, 44, 'nonce ‖ ' + (i === 3 ? '5000' : i), C.violet, a * q, { size: 20, mono: false, w: 700, glow: hot });
        E.arrow(c, [[x, 376], [x, 400]], q, { col: C.dim, lw: 2.5, a, head: 9 });
        ebox(c, x - 70, 402, 140, 52, C.gold, a * q, hot ? 0.8 : 0);
        E.arrow(c, [[x, 456], [x, 482]], q, { col: C.dim, lw: 2.5, a, head: 9 });
        cell(c, x - 115, 486, 230, 44, hexStr(8, 50 + i).replace(/(..)(?=.)/g, '$1 '), C.orange, a * q, { size: 17 });
        const px = S.pw(1, 'with the data', 0.5, i * 0.12);
        xor(c, x, 556, 14, C.gold, a * px);
        cell(c, x - 115, 590, 230, 44, msg[i].replace(/ /g, '␣'), C.ink, a * px, { size: 20, fillA: 0.08 });
        E.arrow(c, [[x, 636], [x, 666]], px, { col: C.dim, lw: 2.5, a, head: 9 });
        cell(c, x - 115, 670, 230, 44, hexStr(8, 60 + i).replace(/(..)(?=.)/g, '$1 '), C.cyan, a * S.pw(1, "you're done", 0.5, i * 0.12), { size: 17, glow: hot });
      });
      // right panel: properties
      const RX = 1350;
      const ap = a0 * (k >= 3 ? 0.5 : 1);
      E.panel(c, RX, 330, 480, 390, { tint: C.gold, a: ap * S.p(1, 0.6) });
      const props = [
        [1, 'never needs D', 'only E, forwards', 'never needs D'],
        [2, 'no padding', 'length in = length out', 'No padding'],
        [2, 'parallel', 'every block at once', 'in parallel'],
        [2, 'random access', 'block 5000 on its own', 'block five thousand'],
      ];
      props.forEach((pr, i) => {
        const q = S.pw(pr[0], pr[3], 0.5, 0, back);
        E.check(c, RX + 44, 386 + i * 86, 24, C.mint, clamp(q), ap);
        E.txt(c, pr[1], RX + 80, 374 + i * 86, { size: 25, w: 800, col: C.ink, a: ap * clamp(q) });
        E.txt(c, pr[2], RX + 80, 406 + i * 86, { size: 19, w: 600, col: C.dim, a: ap * clamp(q) });
      });
      // beat 3: the nonce rule
      const p4 = S.p(3, 0.6, 0, back);
      c.save(); c.translate(960, 820); c.scale(0.75 + 0.25 * p4, 0.75 + 0.25 * p4);
      E.panel(c, -760, -68, 1520, 136, { tint: C.pink, glow: C.pink, glowA: 0.6, a: clamp(p4), r: 22 });
      E.txt(c, 'a nonce must NEVER repeat under one key', 0, -24, { size: 32, w: 800, col: C.pink, al: 'center', a: clamp(p4) });
      E.txt(c, 'unique is enough: her data never enters E, so a predictable nonce lets her test nothing', 0, 26, { size: 23, w: 600, al: 'center', col: C.ink, a: clamp(p4) * S.pw(3, 'may be predictable', 0.5) });
      c.restore();
    },
  };

  // ================================================================ MALLEABILITY
  SC.malleable = {
    head: 'CTR is {malleable}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const msg = 'pay 100';
      const cw = 120, X0 = 960 - (7 * cw) / 2 + 60, LX = X0 - 40;
      const rows = { p: 250, ks: 340, c: 450 };
      const ks = [0x3c, 0xa1, 0x5e, 0x92, 0x17, 0xd4, 0x6b];
      const pf = S.pw(1, 'ex-ors one', 0.5);
      const flipped = t >= S.w(1, 'difference') + 0.4;
      E.txt(c, 'plaintext', LX, rows.p + 28, { size: 20, w: 700, col: C.ink, al: 'right', a: a0 * (1 - S.p(1, 0.5) * 0.5) });
      E.txt(c, 'keystream', LX, rows.ks + 28, { size: 20, w: 700, col: C.orange, al: 'right', a: a0 * (1 - S.p(1, 0.5) * 0.5) });
      E.txt(c, 'ciphertext', LX, rows.c + 28, { size: 20, w: 700, col: C.cyan, al: 'right', a: a0 });
      for (let i = 0; i < 7; i++) {
        const x = X0 + i * cw;
        const pv = msg.charCodeAt(i);
        const dimTop = 1 - S.p(1, 0.5) * 0.5;
        cell(c, x, rows.p, cw - 12, 56, sp(msg[i]), C.ink, a0 * S.p(0, 0.4, i * 0.08) * dimTop, { size: 26, fillA: 0.08 });
        cell(c, x, rows.ks, cw - 12, 56, hx(ks[i]), C.orange, a0 * S.p(0, 0.4, 0.5 + i * 0.08) * dimTop, { size: 22 });
        const cv = (pv ^ ks[i]) ^ (i === 4 && flipped ? 0x08 : 0);
        cell(c, x, rows.c, cw - 12, 56, hx(cv), i === 4 && flipped ? C.red : C.cyan, a0 * S.p(0, 0.4, 1.0 + i * 0.08), { size: 22, glow: i === 4 ? pf : 0 });
      }
      const x4 = X0 + 4 * cw + (cw - 12) / 2;
      E.emoji(c, '😈', x4 - 210, rows.c + 130, 46, pf);
      E.txt(c, "'1' ⊕ '9' = 0x31 ⊕ 0x39 = 0x08", x4 - 160, rows.c + 130, { size: 26, w: 700, col: C.red, a: pf });
      E.txt(c, 'no key needed, just the format', x4 - 160, rows.c + 170, { size: 20, w: 600, col: C.dim, a: pf * S.pw(1, 'difference', 0.5) });
      E.arrow(c, [[x4, rows.c + 108], [x4, rows.c + 62]], pf, { col: C.red, lw: 3, a: 1 });
      const p2 = S.p(2, 0.6);
      const BY = 690;
      E.txt(c, 'Bob decrypts', LX, BY + 28, { size: 20, w: 700, col: C.mint, al: 'right', a: p2 });
      const out = 'pay 900';
      for (let i = 0; i < 7; i++) cell(c, X0 + i * cw, BY, cw - 12, 56, sp(out[i]), i === 4 ? C.red : C.mint, p2 * S.p(2, 0.3, 0.2 + i * 0.07), { size: 26, glow: i === 4 ? 0.8 : 0 });
      E.chip(c, X0 + 7 * cw + 130, BY + 28, 'no error', { col: C.mint, size: 22, a: p2 * S.pw(2, 'without any error', 0.5) });
      const p3 = S.p(3, 0.6, 0, back);
      E.chip(c, 960, 840, 'encryption hides data; it does not prove it wasn’t changed', { col: C.pink, size: 28, a: clamp(p3), s: 0.7 + 0.3 * p3 });
      E.chip(c, 1640, rows.c + 28, 'needs an integrity check too', { col: C.violet, size: 22, hollow: true, glow: false, a: S.pw(3, 'integrity check', 0.5) });
    },
  };

  // ================================================================ JAVA
  const CODE = [
    'KeyGenerator kg = KeyGenerator.getInstance("AES");',
    'kg.init(256);',
    'SecretKey key = kg.generateKey();',
    'byte[] iv = new byte[16];',
    'new SecureRandom().nextBytes(iv);     // fresh per message',
    '',
    'Cipher cbc = Cipher.getInstance("AES/CBC/PKCS5Padding");',
    'cbc.init(Cipher.ENCRYPT_MODE, key, new IvParameterSpec(iv));',
    'byte[] ct = cbc.doFinal(plaintext);   // store iv + ct',
    '',
    '// counterBlock: 12-byte unique nonce, then 4 zero bytes',
    'Cipher ctr = Cipher.getInstance("AES/CTR/NoPadding");',
    'ctr.init(Cipher.ENCRYPT_MODE, key, new IvParameterSpec(counterBlock));',
  ];
  SC.java = {
    head: 'Encrypting in {Java}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const k = cur(S, 3);
      const hl = {};
      const ranges = [[0, 4], [6, 8], [10, 12]];
      for (let i = ranges[k][0]; i <= ranges[k][1]; i++) if (CODE[i]) hl[i] = S.col;
      const lens = CODE.map((l) => l.length + 1);
      const upto = (n) => lens.slice(0, n).reduce((s, v) => s + v, 0);
      const target = [upto(5), upto(9), upto(13)];
      const prev = k === 0 ? 0 : target[k - 1];
      const reveal = Math.floor(lerp(prev, target[k], clamp((t - S.b(k)) / 1.4)));
      E.codeCard(c, CODE, 90, 230, 1170, { size: 19, title: 'Encrypt.java', hl, hlW: 1130, col: S.col, glow: true, a: a0, reveal });
      const RX = 1555;
      const notes = [
        [0, 'random 256-bit key', 'never a string’s bytes', 'random', C.mint],
        [0, '16-byte IV, SecureRandom', 'fresh per message, public', 'sixteen byte', C.violet],
        [1, '"algorithm/mode/padding"', 'never just "AES" (= ECB)', 'Always name', C.gold],
        [1, 'store IV + ciphertext', 'the IV travels with it', 'Store the I V', C.cyan],
        [2, 'CTR: IV = first counter block', 'unique nonce, then counter 0', 'first counter block', C.pink],
      ];
      notes.forEach((n, i) => {
        const p = S.pw(n[0], n[3], 0.5, 0, back);
        if (p <= 0) return;
        const y = 236 + i * 132;
        c.save(); c.translate(RX, y + 52); c.scale(0.8 + 0.2 * p, 0.8 + 0.2 * p);
        E.panel(c, -270, -52, 540, 104, { tint: n[4], a: clamp(p) * (k === n[0] ? 1 : 0.55), r: 18 });
        E.txt(c, n[1], -244, -16, { size: 23, w: 800, col: n[4], a: clamp(p), mono: i === 2 });
        E.txt(c, n[2], -244, 22, { size: 20, w: 600, col: C.dim, a: clamp(p) });
        c.restore();
      });
    },
  };

  // ================================================================ WHERE YOU'LL MEET IT
  SC.meet = {
    head: "Where you'll {meet} it",
    draw(c, S) {
      const items = [
        ['💽', 'Disk & file encryption', 'AES in a disk mode (often XTS)', 'disk'],
        ['🗄️', 'Database encryption', 'encrypted columns, data files', 'database'],
        ['📦', 'Encrypted backups', 'AES, a random IV per file', 'backup encryption'],
      ];
      items.forEach((it, i) => {
        const p = S.pw(0, it[3], 0.6, 0, back);
        if (p <= 0) return;
        const x = 130 + i * 560, y = 230;
        c.save(); c.translate(x + 250, y + 110); c.scale(0.8 + 0.2 * p, 0.8 + 0.2 * p);
        E.panel(c, -250, -110, 500, 220, { tint: C.mint, a: clamp(p) * (1 - 0.45 * S.pw(0, 'legacy', 0.5)), r: 22 });
        E.emoji(c, it[0], 0, -50, 56, clamp(p));
        E.txt(c, it[1], 0, 22, { size: 28, w: 800, al: 'center', a: clamp(p) });
        E.txt(c, it[2], 0, 64, { size: 21, w: 600, al: 'center', col: C.dim, a: clamp(p) });
        c.restore();
      });
      const p1 = S.pw(0, 'legacy', 0.6);
      E.panel(c, 130, 500, 1660, 360, { tint: C.orange, glow: C.orange, glowA: 0.4, a: p1, r: 22 });
      E.emoji(c, '📜', 200, 560, 44, p1);
      E.txt(c, 'LEGACY CBC CODE: LOOK FOR', 250, 560, { size: 22, w: 800, col: C.orange, ls: 3, a: p1 });
      const smells = [
        ['Cipher.getInstance("AES")', 'that is ECB', 'plain A E S', 0],
        ['new byte[16] as a constant IV', 'fixed or zero IV', 'fixed I V', 0],
        ['"secret123".getBytes() as the key', 'a key from a string', 'fixed I V', 0.6],
        ['decrypt, then hope', 'no integrity check', 'integrity check', 0],
      ];
      smells.forEach((s, i) => {
        const q = S.pw(0, s[2], 0.5, s[3], back);
        const x = 190 + (i % 2) * 820, y = 640 + Math.floor(i / 2) * 110;
        E.cross(c, x, y, 26, C.red, clamp(q), p1);
        E.txt(c, s[0], x + 40, y - 14, { size: 23, w: 600, mono: true, col: C.ink, a: p1 * clamp(q) });
        E.txt(c, s[1], x + 40, y + 20, { size: 20, w: 600, col: C.dim, a: p1 * clamp(q) });
      });
    },
  };

  // ================================================================ RECAP + FINALE
  SC.recap = {
    head: '{Recap}',
    draw(c, S) {
      const t = S.t;
      const tFin = S.b(2) - 0.1;
      const fin = ease.inOut(clamp((t - tFin) / 1.0));
      const a0 = 1 - fin;
      hexRain(c, t, { a: 0.35 * a0, n: 22 });
      const items = [
        ['🧱', 'Block cipher', 'a keyed table with an inverse · AES, not DES or 3DES', C.orange, 0, 'keyed table'],
        ['⚙️', 'Modes', 'never ECB · CBC: padding + unpredictable IV · CTR: unique nonce', C.gold, 1, 'Never E C B'],
        ['⚠️', 'Limits', 'encryption alone does not prove integrity', C.pink, 1, 'never repeats'],
      ];
      items.forEach((it, i) => {
        const p = back(clamp((t - S.w(it[4], it[5]) + 0.1) / 0.6));
        if (p <= 0) return;
        const y = 250 + i * 200;
        c.save(); c.translate(960, y + 75); c.scale(0.85 + 0.15 * p, 0.85 + 0.15 * p);
        E.panel(c, -800, -80, 1600, 160, { tint: it[3], glow: it[3], glowA: 0.5, a: clamp(p) * a0, r: 22 });
        E.emoji(c, it[0], -720, 0, 60, clamp(p) * a0);
        E.txt(c, it[1], -640, -24, { size: 24, w: 800, col: it[3], ls: 3, a: clamp(p) * a0 });
        E.txt(c, it[2], -640, 22, { size: 30, w: 700, a: clamp(p) * a0 });
        c.restore();
      });
      if (fin > 0) {
        const tt = t - tFin;
        for (let i = 0; i < 120; i++) {
          const ang = rnd(i, 21) * Math.PI * 2;
          const r0 = 700 + rnd(i, 22) * 500;
          const q = ease.out(clamp((tt - rnd(i, 23) * 0.6) / 1.6));
          const r = lerp(r0, 140 + rnd(i, 24) * 340, q);
          const x = E.W / 2 + Math.cos(ang + tt * 0.15) * r * 1.4, y = 480 + Math.sin(ang + tt * 0.15) * r * 0.55;
          E.txt(c, HEX[Math.floor(rnd(i, 27) * 16)] + HEX[Math.floor(rnd(i, 28) * 16)], x, y, { size: 16 + rnd(i, 25) * 14, w: 700, mono: true, al: 'center', col: PAL[i % 6], a: fin * (0.12 + 0.25 * rnd(i, 26)) });
        }
        const pt = back(clamp((tt - 0.1) / 0.9));
        c.save(); c.translate(E.W / 2, 450); c.scale(0.85 + 0.15 * pt, 0.85 + 0.15 * pt);
        E.txt(c, "That's block ciphers and modes.", 0, 0, { size: 88, w: 800, al: 'center', grad: [C.cyan, C.gold, C.pink, C.violet], a: clamp(pt), glow: 30, glowCol: rgba(C.gold, 0.6) });
        c.restore();
        const recap = ['keyed permutation', 'meet in the middle', 'ECB penguin', 'CBC + random IV', 'PKCS #7', 'padding oracle', 'CTR counter block', 'malleability'];
        recap.forEach((r, i) => {
          const p = back(clamp((tt - 0.8 - i * 0.09) / 0.5));
          const rw = i < 4 ? 0 : 1, kk = i % 4;
          E.chip(c, E.W / 2 + (kk - 1.5) * 340, 600 + rw * 70, r, { col: PAL[i % 6], size: 22, a: clamp(p) * fin, s: 0.6 + 0.4 * p, hollow: true });
        });
        E.txt(c, 'Cryptography for Programmers  ·  Lecture 6  ·  Block Ciphers & Modes', E.W / 2, 810, { size: 24, w: 600, al: 'center', col: C.dim, a: fin * clamp((tt - 1.8) / 0.8), ls: 2 });
      }
    },
  };
})();
