/* Lecture 5 video scenes (Symmetric Encryption: Block & Stream Ciphers). Registered with LV.def(5); see tools/video/README.md.
   Each scene: draw(c, S, E). Every frame is a pure function of S.t. */
(function () {
  'use strict';
  const SC = window.LV.def(5);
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

  // ================================================================ TITLE
  SC.title = {
    noHeader: true,
    draw(c, S) {
      const t = S.t;
      hexRain(c, t, { a: 0.8 * S.at(0, 1.5) });
      const pk = S.at(0.15, 0.8);
      E.txt(c, 'CRYPTOGRAPHY FOR PROGRAMMERS  ·  LECTURE 5', E.W / 2, 228 - (1 - pk) * 10, { size: 24, w: 700, al: 'center', col: C.cyan, ls: 6, a: pk });
      const lines = ['Symmetric Encryption:', 'Block & Stream Ciphers'];
      let k = 0;
      lines.forEach((title, li) => {
        const size = 100;
        const total = E.measure(c, title, size, 800);
        let x = E.W / 2 - total / 2;
        for (let i = 0; i < title.length; i++, k++) {
          const ch = title[i];
          const w = E.measure(c, ch, size, 800);
          const p = back(clamp((t - 0.3 - k * 0.025) / 0.6));
          const col = mixc(mixc(C.cyan, C.gold, clamp(k / 20)), C.orange, clamp((k - 20) / 22));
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
      g.addColorStop(0, rgba(C.cyan, 0)); g.addColorStop(0.5, rgba(C.gold, 0.9)); g.addColorStop(1, rgba(C.orange, 0));
      c.fillStyle = g; c.fillRect(E.W / 2 - 520 * ul, 532, 1040 * ul, 3);
      c.restore();
      const qs = [
        ['🧱', 'Block ciphers', 'block ciphers', C.cyan],
        ['🌊', 'Stream ciphers', 'stream ciphers', C.orange],
        ['⚙️', 'Modes', 'modes', C.gold],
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

  // ================================================================ SYMMETRIC
  SC.symmetric = {
    head: 'One key locks and unlocks: {symmetric} encryption',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.7);
      const AX = 250, BX = 1670, WY = 390;
      E.node(c, AX - 110, WY - 75, 220, 150, 'Alice', { col: C.cyan, icon: '👩', a: a0 });
      E.node(c, BX - 110, WY - 75, 220, 150, 'Bob', { col: C.cyan, icon: '👨', a: a0 });
      // the same key on both sides
      const pk = S.pw(0, 'same secret key', 0.6, 0, back);
      [AX, BX].forEach((x) => {
        c.save(); c.translate(x, WY - 140); c.scale(0.6 + 0.4 * pk, 0.6 + 0.4 * pk);
        E.emoji(c, '🔑', 0, 0, 46, clamp(pk));
        c.restore();
      });
      E.chip(c, 960, WY - 140, 'the same key K on both sides', { col: C.gold, size: 22, hollow: true, glow: false, a: clamp(pk) });
      // the wire
      c.save(); c.globalAlpha *= a0 * 0.6; c.strokeStyle = C.cyan; c.lineWidth = 3; c.setLineDash([10, 8]); c.lineDashOffset = -t * 40;
      c.beginPath(); c.moveTo(AX + 120, WY); c.lineTo(BX - 120, WY); c.stroke(); c.restore();
      // the message travelling (beat 1 on)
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
      // Eve
      const pe = S.pw(1, 'Eve', 0.6);
      c.save(); c.globalAlpha *= pe * 0.7; c.strokeStyle = C.orange; c.lineWidth = 2; c.setLineDash([6, 6]);
      c.beginPath(); c.moveTo(960, WY + 20); c.lineTo(960, 520); c.stroke(); c.restore();
      E.node(c, 850, 520, 220, 120, 'Eve', { col: C.orange, icon: '🕵️', a: pe });
      E.txt(c, 'sees only ciphertext', 960, 670, { size: 21, w: 600, al: 'center', col: C.orange, a: pe });
      // beat 2: public algorithm, secret key
      const p2 = S.p(2, 0.6, 0, back);
      c.save(); c.translate(560, 790); c.scale(0.7 + 0.3 * p2, 0.7 + 0.3 * p2);
      E.panel(c, -300, -60, 600, 120, { tint: C.mint, a: clamp(p2), r: 20 });
      E.txt(c, 'ALGORITHM', 0, -20, { size: 18, w: 800, col: C.mint, ls: 3, al: 'center', a: clamp(p2) });
      E.txt(c, 'public: AES, ChaCha20, …', 0, 20, { size: 26, w: 700, al: 'center', a: clamp(p2) });
      c.restore();
      const p3 = S.pw(2, 'Only the key', 0.6, 0, back);
      c.save(); c.translate(1360, 790); c.scale(0.7 + 0.3 * p3, 0.7 + 0.3 * p3);
      E.panel(c, -300, -60, 600, 120, { tint: C.gold, glow: C.gold, glowA: 0.5, a: clamp(p3), r: 20 });
      E.txt(c, 'KEY', 0, -20, { size: 18, w: 800, col: C.gold, ls: 3, al: 'center', a: clamp(p3) });
      E.txt(c, 'the only secret', 0, 20, { size: 26, w: 700, al: 'center', a: clamp(p3) });
      c.restore();
    },
  };

  // ================================================================ BLOCK vs STREAM
  SC.blockstream = {
    head: 'Two kinds: {block} ciphers and {stream} ciphers',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const k = cur(S, 4);
      const aL = a0 * (k >= 2 ? 0.45 : 1);
      // ---- left: block cipher
      E.panel(c, 90, 220, 830, 600, { tint: C.cyan, a: aL, glow: k < 2 ? C.cyan : null, glowA: 0.35 });
      E.txt(c, 'BLOCK CIPHER', 120, 258, { size: 20, w: 800, col: C.cyan, ls: 3, a: aL });
      E.txt(c, 'AES: 16 bytes in, 16 bytes out', 120, 296, { size: 22, w: 600, col: C.dim, a: aL });
      const flip = S.pw(1, 'one input bit', 0.4);
      const cw = 44, gx = 120 + (770 - 16 * cw) / 2 + 3;
      // input block
      const inB = 'attack at dawn!!';
      for (let i = 0; i < 16; i++) {
        const ch = i === 15 && flip > 0.5 ? ' ' : inB[i];
        const hot = i === 15 && flip > 0 ? 1 : 0;
        cell(c, gx + i * cw, 350, cw - 4, 50, ch === ' ' ? '␣' : ch, hot ? C.pink : C.cyan, aL * S.p(0, 0.5, 0.2), { size: 20, glow: hot * (1 - S.p(2)) });
      }
      E.txt(c, flip > 0.5 ? "'!' → ' ' : one bit flipped (0x21 → 0x20)" : 'plaintext block', 505, 425, { size: 18, w: 600, al: 'center', col: flip > 0.5 ? C.pink : C.faint, a: aL * S.p(0, 0.5, 0.2) });
      const pe = S.p(0, 0.6, 0.8);
      E.arrow(c, [[505, 445], [505, 500]], pe, { col: C.cyan, lw: 3, a: aL });
      ebox(c, 395, 505, 220, 80, C.cyan, aL * pe, 0.4);
      E.arrow(c, [[505, 590], [505, 640]], S.p(0, 0.6, 1.3), { col: C.cyan, lw: 3, a: aL });
      // output block: depends on input (changes completely on the flip)
      const po = S.p(0, 0.6, 1.6);
      const seed = flip > 0.5 ? 77 : 71;
      for (let i = 0; i < 16; i++) {
        const v = rbyte(i, seed);
        cell(c, gx + i * cw, 650, cw - 4, 50, hx(v), flip > 0.5 ? C.pink : C.cyan, aL * po, { size: 16 });
      }
      E.txt(c, flip > 0.5 ? 'every output byte changed' : 'ciphertext block', 505, 728, { size: 18, w: 600, al: 'center', col: flip > 0.5 ? C.pink : C.faint, a: aL * po });
      E.txt(c, 'only the key undoes it', 505, 780, { size: 22, w: 700, al: 'center', col: C.gold, a: aL * S.pw(1, 'Only the key', 0.5) });

      // ---- right: stream cipher
      const pr = S.p(2, 0.6);
      const aR = a0 * pr;
      E.panel(c, 1000, 220, 830, 600, { tint: C.orange, a: aR, glow: C.orange, glowA: 0.35 });
      E.txt(c, 'STREAM CIPHER', 1030, 258, { size: 20, w: 800, col: C.orange, ls: 3, a: aR });
      E.txt(c, 'key + nonce → keystream, XOR with the data', 1030, 296, { size: 22, w: 600, col: C.dim, a: aR });
      cell(c, 1050, 350, 150, 56, 'key', C.gold, aR, { size: 22 });
      cell(c, 1050, 420, 150, 56, 'nonce', C.violet, aR, { size: 22 });
      E.arrow(c, [[1205, 413], [1260, 413]], pr, { col: C.orange, lw: 3, a: aR });
      E.node(c, 1265, 365, 200, 96, 'generator', { col: C.orange, a: aR, size: 22 });
      // keystream flowing out
      const ks = S.pw(2, 'keystream', 0.8);
      const N = 7, bw = 44;
      for (let i = 0; i < N; i++) {
        const q = clamp(ks * N - i);
        const v = rbyte(i, 90);
        cell(c, 1490 + i * bw, 385, bw - 4, 50, hx(v), C.orange, aR * q, { size: 15 });
      }
      // keystream / data / ciphertext rows (XOR)
      const px = S.pw(2, 'XORs', 0.6);
      const X0 = 1150, Y0 = 520, cw2 = 66;
      const data = 'pay 100';
      E.txt(c, 'data', X0 - 20, Y0 + 25, { size: 19, w: 700, col: C.ink, al: 'right', a: aR * px });
      E.txt(c, 'keystream', X0 - 20, Y0 + 95, { size: 19, w: 700, col: C.orange, al: 'right', a: aR * px });
      E.txt(c, 'ciphertext', X0 - 20, Y0 + 185, { size: 19, w: 700, col: C.cyan, al: 'right', a: aR * px });
      for (let i = 0; i < data.length; i++) {
        const q = clamp(px * 1.6 - i * 0.08);
        const ksv = rbyte(i, 90), dv = data.charCodeAt(i);
        cell(c, X0 + i * cw2, Y0, cw2 - 6, 50, data[i] === ' ' ? '␣' : data[i], C.ink, aR * q, { size: 20, fillA: 0.08 });
        cell(c, X0 + i * cw2, Y0 + 70, cw2 - 6, 50, hx(ksv), C.orange, aR * q, { size: 18 });
        xor(c, X0 + i * cw2 + (cw2 - 6) / 2, Y0 + 140, 11, C.dim, aR * q);
        cell(c, X0 + i * cw2, Y0 + 160, cw2 - 6, 50, hx(dv ^ ksv), C.cyan, aR * clamp(q * 1.4 - 0.4), { size: 18 });
      }
      // beat 3: the one-time-pad rule
      const p3 = S.p(3, 0.6, 0, back);
      E.chip(c, 1415, 770, 'one-time pad with a generated pad', { col: C.orange, size: 22, hollow: true, glow: false, a: clamp(p3) * (1 - S.pw(3, 'never reuse', 0.5)) });
      const p4 = S.pw(3, 'never reuse', 0.6, 0, back);
      E.chip(c, 960, 870, 'never reuse the keystream:  c₁ ⊕ c₂ = p₁ ⊕ p₂', { col: C.pink, size: 28, a: clamp(p4), s: 0.7 + 0.3 * p4 });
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
        { name: 'AES', yr: 'FIPS 197, 2001', rows: [['block', '128 bits'], ['key', '128 / 192 / 256']], col: C.mint, beat: 3, stamp: 'DEFAULT' },
      ];
      const W = 520, H = 540, X0 = 120, GAP = 60, Y = 230;
      cards.forEach((cd, i) => {
        const p = back(clamp((t - S.b(cd.beat)) / 0.6));
        if (p <= 0) return;
        const on = (i === 0 && k <= 1) || (i === 1 && k === 2) || (i === 2 && k >= 3);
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
      // DES: brute force 2^56 at 10^12 / s
      {
        const x = X0, a = S.p(1, 0.5) * (k <= 1 ? 1 : 0.5);
        const fp = S.p(1, 2.4, 0.3, ease.inOut);
        E.txt(c, '2⁵⁶ keys at 10¹² / s', x + 36, Y + 270, { size: 24, w: 700, col: C.ink, a });
        c.save(); c.globalAlpha *= a; E.rr(c, x + 36, Y + 300, W - 72, 26, 13); c.fillStyle = 'rgba(231,229,224,0.08)'; c.fill();
        E.rr(c, x + 36, Y + 300, (W - 72) * fp, 26, 13); c.fillStyle = C.red; c.fill(); c.restore();
        const hrs = Math.round(20 * fp);
        E.txt(c, `${hrs} h`, x + W - 36, Y + 360, { size: 34, w: 800, mono: true, col: C.red, al: 'right', a });
        E.txt(c, 'under a day', x + 36, Y + 360, { size: 24, w: 600, col: C.dim, a: a * clamp((fp - 0.95) * 20) });
        E.txt(c, 'late 1990s: special hardware', x + 36, Y + 420, { size: 22, w: 600, col: C.dim, a: a * S.pw(1, 'late 1990s', 0.5) });
        E.txt(c, 'found a DES key in days', x + 36, Y + 452, { size: 22, w: 600, col: C.dim, a: a * S.pw(1, 'late 1990s', 0.5) });
      }
      // 3DES: three DES boxes
      {
        const x = X0 + W + GAP, a = S.p(2, 0.6, 0.3) * (k === 2 ? 1 : 0.5);
        for (let i = 0; i < 3; i++) {
          const q = S.p(2, 0.4, 0.3 + i * 0.25);
          cell(c, x + 50 + i * 150, Y + 260, 120, 60, ['E', 'D', 'E'][i] + '·DES', C.orange, a * q, { size: 20, mono: false, w: 700 });
          if (i < 2) E.arrow(c, [[x + 172 + i * 150, Y + 290], [x + 198 + i * 150, Y + 290]], q, { col: C.orange, lw: 2, a, head: 9 });
        }
        E.txt(c, 'slow: three DES runs', x + 36, Y + 380, { size: 22, w: 600, col: C.dim, a: a * S.pw(2, 'slow', 0.5) });
        E.txt(c, '64-bit blocks: repeats appear', x + 36, Y + 420, { size: 22, w: 600, col: C.dim, a: a * S.pw(2, '64 bits', 0.5) });
        E.txt(c, 'after ≈ 2³² blocks (≈ 32 GB)', x + 36, Y + 452, { size: 22, w: 600, col: C.dim, a: a * S.pw(2, '64 bits', 0.5) });
      }
      // AES: features
      {
        const x = X0 + 2 * (W + GAP), a = S.p(3, 0.6, 0.3);
        // 4×4 state of 16 bytes, shimmering
        for (let i = 0; i < 16; i++) {
          const v = rbyte(i + Math.floor(t * 3) * 16, 55);
          cell(c, x + 60 + (i % 4) * 58, Y + 250 + Math.floor(i / 4) * 44, 52, 38, hx(v), C.mint, a * S.p(3, 0.3, 0.3 + i * 0.03), { size: 15 });
        }
        E.txt(c, '16-byte', x + 330, Y + 300, { size: 22, w: 700, col: C.mint, a });
        E.txt(c, 'state', x + 330, Y + 330, { size: 22, w: 700, col: C.mint, a });
        E.txt(c, 'CPU instructions (AES-NI)', x + 36, Y + 470, { size: 22, w: 600, col: C.dim, a: a * S.pw(3, 'instructions', 0.5) });
      }
      // stamps
      cards.forEach((cd, i) => {
        const p = S.p(4, 0.5, i * 0.25, back);
        if (p <= 0) return;
        const x = X0 + i * (W + GAP) + W / 2;
        E.chip(c, x, Y + H + 50, cd.stamp, { col: cd.col, size: 30, a: clamp(p), s: 0.6 + 0.4 * p, rot: -0.04 });
      });
    },
  };

  // ================================================================ RC4 → ChaCha20
  SC.stream = {
    head: 'From {RC4} to {ChaCha20}',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 4);
      const a0 = S.at(0, 0.6);
      // ---- RC4
      const aL = a0 * (k >= 2 ? 0.45 : 1);
      E.panel(c, 90, 220, 830, 620, { tint: C.red, a: aL, glow: k < 2 ? C.red : null, glowA: 0.35 });
      E.txt(c, 'RC4', 130, 280, { size: 52, w: 800, col: C.red, a: aL });
      E.txt(c, 'tiny · fast · everywhere', 290, 282, { size: 24, w: 600, col: C.dim, a: aL });
      ['WEP Wi-Fi', 'early TLS'].forEach((w, i) => E.chip(c, 220 + i * 200, 350, w, { col: C.red, size: 20, hollow: true, glow: false, a: aL * S.pw(0, w.split(' ')[0] === 'WEP' ? 'WEP' : 'early TLS', 0.5) }));
      // histogram of the 2nd keystream byte: value 0 shows up twice as often
      const ph = S.p(1, 0.8);
      const HX = 140, HY = 660, NB = 32, bwid = 22;
      E.txt(c, '2nd keystream byte over many keys', HX, 420, { size: 20, w: 700, col: C.ink, a: aL * ph });
      for (let i = 0; i < NB; i++) {
        const base = 95 + (rnd(i + Math.floor(t * 4) * 32, 61) - 0.5) * 12;
        const h = (i === 0 ? 190 : base) * ease.out(ph);
        c.save(); c.globalAlpha *= aL * ph;
        c.fillStyle = i === 0 ? C.red : rgba(C.dim, 0.55);
        if (i === 0) { c.shadowColor = C.red; c.shadowBlur = 16; }
        c.fillRect(HX + i * bwid, HY - h, bwid - 4, h); c.restore();
      }
      c.save(); c.globalAlpha *= aL * ph; c.fillStyle = 'rgba(231,229,224,0.25)'; c.fillRect(HX, HY, NB * bwid, 2); c.restore();
      E.txt(c, '0x00', HX + 9, HY + 22, { size: 16, w: 700, mono: true, col: C.red, al: 'center', a: aL * ph });
      E.txt(c, '0x00 is twice as likely: the keystream is biased', HX, HY + 56, { size: 21, w: 700, col: C.red, a: aL * S.pw(1, 'biased', 0.5) });
      E.txt(c, 'a secret sent many times leaks', HX, HY + 90, { size: 21, w: 600, col: C.dim, a: aL * S.pw(1, 'sent many times', 0.5) });
      const pf = S.pw(1, 'forbids', 0.5, 0, back);
      E.chip(c, 760, 300, 'FORBIDDEN IN TLS', { col: C.red, size: 22, a: clamp(pf) * (k >= 2 ? 0.6 : 1), s: 0.6 + 0.4 * pf, rot: -0.05 });
      // ---- ChaCha20
      const pr = S.p(2, 0.6);
      const aR = a0 * pr;
      E.panel(c, 1000, 220, 830, 620, { tint: C.mint, a: aR, glow: C.mint, glowA: 0.4 });
      E.txt(c, 'ChaCha20', 1040, 280, { size: 52, w: 800, col: C.mint, a: aR });
      E.txt(c, 'RFC 8439', 1790, 282, { size: 22, w: 600, col: C.dim, al: 'right', a: aR });
      // its 16-word state: 4 constants, 8 key words, 1 counter, 3 nonce words
      const kinds = ['c', 'c', 'c', 'c', 'k', 'k', 'k', 'k', 'k', 'k', 'k', 'k', 'n0', 'n', 'n', 'n'];
      const KC = { c: C.dim, k: C.gold, n0: C.pink, n: C.violet };
      const GX = 1060, GY = 340, gw = 150, gh = 62;
      const mix = S.p(3, 0.4) > 0 ? 0.5 + 0.5 * Math.sin(t * 6) : 0;
      kinds.forEach((kd, i) => {
        const q = S.p(2, 0.4, 0.2 + i * 0.05);
        const lab = kd === 'c' ? 'const' : kd === 'k' ? 'key' : kd === 'n0' ? 'counter' : 'nonce';
        const sh = mix * rnd(i + Math.floor(t * 5) * 16, 63);
        cell(c, GX + (i % 4) * (gw + 10), GY + Math.floor(i / 4) * (gh + 10), gw, gh, lab, KC[kd], aR * q, { size: 20, mono: false, w: 700, fillA: 0.16 + 0.25 * sh });
      });
      const lgd = [['256-bit key', C.gold, '256-bit key'], ['96-bit nonce', C.violet, '96-bit nonce'], ['32-bit block counter', C.pink, 'block counter']];
      lgd.forEach((l, i) => E.chip(c, 1170 + i * 215, 655, l[0], { col: l[1], size: 18, hollow: true, glow: false, a: aR * S.pw(2, l[2], 0.5), w: i === 2 ? 230 : 190 }));
      // beat 3: fast in software
      const p3 = S.p(3, 0.6);
      E.txt(c, 'only adds, rotations and XORs:', 1040, 730, { size: 22, w: 600, col: C.dim, a: aR * p3 });
      E.txt(c, 'fast in plain software', 1040, 766, { size: 26, w: 800, col: C.mint, a: aR * p3 });
      E.emoji(c, '📱', 1700, 750, 50, aR * S.pw(3, 'phones', 0.5));
    },
  };

  // ================================================================ ECB
  SC.ecb = {
    head: 'ECB: each block {on its own}',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 4);
      const a0 = S.at(0, 0.6);
      // beat 0: the file is longer than one block
      const p0 = a0 * (1 - S.p(1, 0.5));
      if (p0 > 0) {
        E.txt(c, 'a 1 MB file', 960, 300, { size: 26, w: 700, col: C.ink, al: 'center', a: p0 });
        for (let i = 0; i < 40; i++) cell(c, 160 + i * 40, 350, 36, 60, '', i === 0 ? C.gold : C.dim, p0 * S.p(0, 0.3, i * 0.02), { fillA: i === 0 ? 0.4 : 0.1 });
        E.arrow(c, [[178, 420], [178, 500]], S.pw(0, '16 bytes', 0.5), { col: C.gold, lw: 3, a: p0 });
        ebox(c, 100, 505, 160, 70, C.gold, p0 * S.pw(0, '16 bytes', 0.5), 0.5);
        E.txt(c, 'AES handles one 16-byte block', 300, 540, { size: 24, w: 600, col: C.gold, a: p0 * S.pw(0, '16 bytes', 0.5) });
        E.chip(c, 960, 700, 'mode of operation: how to encrypt the rest', { col: C.gold, size: 28, a: p0 * S.pw(0, 'mode of operation', 0.6) });
      }
      // beat 1+: blocks encrypted one by one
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
          const id = ids[l];
          const hexv = hexStr(8, 20 + id).replace(/(..)(?=.)/g, '$1 ');
          cell(c, x, 390, BW - 30, 52, hexv, same > 0 ? C.pink : C.gold, p1 * q * dim2, { size: 18, glow: same });
        });
        E.txt(c, 'equal blocks in → equal blocks out', 960, 476, { size: 22, w: 700, col: C.pink, al: 'center', a: hl });
      }
      // beat 2: the penguin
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
      // beat 3: never; Java default
      const p3 = S.p(3, 0.6, 0, back);
      c.save(); c.translate(1520, 700); c.scale(0.7 + 0.3 * p3, 0.7 + 0.3 * p3);
      E.panel(c, -300, -150, 600, 300, { tint: C.red, glow: C.red, glowA: 0.6, a: clamp(p3), r: 22 });
      E.txt(c, 'NEVER USE ECB', 0, -100, { size: 30, w: 800, col: C.red, al: 'center', ls: 2, a: clamp(p3) });
      const pj = S.pw(3, 'in Java', 0.6);
      E.txt(c, 'Cipher.getInstance("AES")', 0, -30, { size: 24, w: 600, mono: true, al: 'center', col: C.ink, a: clamp(p3) * pj });
      E.txt(c, '=', 0, 14, { size: 26, w: 700, al: 'center', col: C.dim, a: clamp(p3) * pj });
      E.txt(c, '"AES/ECB/PKCS5Padding"', 0, 58, { size: 24, w: 700, mono: true, al: 'center', col: C.red, a: clamp(p3) * S.pw(3, 'gives you ECB', 0.5) });
      E.txt(c, 'always name the mode', 0, 110, { size: 20, w: 600, al: 'center', col: C.dim, a: clamp(p3) * S.pw(3, 'gives you ECB', 0.5, 0.6) });
      c.restore();
    },
  };

  // ================================================================ CBC
  SC.cbc = {
    head: 'CBC: {chain} each block to the one before',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 5);
      const a0 = S.at(0, 0.6);
      const dimChain = k >= 3 ? 0.4 : 1;
      const XS = [460, 760, 1060], PY = 240, XY = 330, EY = 380, CY = 480;
      const ac = a0 * dimChain;
      // IV
      const piv = S.pw(1, 'IV', 0.6, 0, back);
      cell(c, 110, CY, 170, 56, 'IV', C.violet, ac * clamp(piv), { size: 24, w: 800, mono: false, glow: k === 1 || k === 2 ? 0.8 : 0 });
      E.txt(c, hexStr(8, 31), 195, CY + 82, { size: 17, w: 600, mono: true, col: C.violet, al: 'center', a: ac * clamp(piv) });
      E.arrow(c, [[195, CY], [195, XY], [XS[0] - 16, XY]], S.pw(1, 'IV', 0.8, 0.3), { col: C.violet, lw: 3, a: ac });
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
      E.txt(c, 'Cᵢ = E(K, Pᵢ ⊕ Cᵢ₋₁)', 1270, 330, { size: 30, w: 700, mono: true, col: C.gold, a: a0 * S.p(0, 0.6, 1.6) * dimChain });
      E.txt(c, 'C₀ = IV: 16 random bytes,', 1270, 400, { size: 24, w: 600, col: C.violet, a: a0 * piv * dimChain });
      E.txt(c, 'new for every message', 1270, 436, { size: 24, w: 600, col: C.violet, a: a0 * piv * dimChain });
      // beat 2: stored in front of the ciphertext
      const p2 = S.p(2, 0.6) * (1 - S.p(3, 0.5));
      ['IV', 'C1', 'C2', 'C3'].forEach((l, i) => cell(c, 360 + i * 170, 640, 160, 56, l, i === 0 ? C.violet : C.gold, p2 * S.p(2, 0.4, i * 0.15), { size: 22, mono: false, w: 800 }));
      E.txt(c, 'what you store or send', 1060, 668, { size: 22, w: 600, col: C.dim, a: p2 });
      E.chip(c, 690, 760, 'public · but unpredictable', { col: C.violet, size: 24, a: p2 * S.pw(2, 'must be', 0.5) });
      // beat 3: the penguin is gone
      const p3 = S.p(3, 0.6) * (1 - S.p(4, 0.5));
      const CS = 16;
      penguin(c, 1230, 490, CS, 'plain', p3 * 0.9);
      E.arrow(c, [[1498, 634], [1552, 634]], p3, { col: C.gold, lw: 3, a: p3 });
      penguin(c, 1566, 490, CS, 'cbc', p3, S.p(3, 1.0, 0.3));
      E.txt(c, 'AES-CBC: no penguin', 1566 + 8 * CS, 490 + 18 * CS + 24, { size: 20, w: 700, col: C.gold, al: 'center', a: p3 });
      // beat 4: padding
      const p4 = S.p(4, 0.6);
      if (p4 > 0) {
        const msg = 'meet me at 9pm, gate';
        const cw = 50, X0 = 960 - 16 * cw;
        E.txt(c, '20 bytes + 12 bytes of 0x0c = 32 bytes (2 blocks)', 960, 690, { size: 24, w: 700, col: C.gold, al: 'center', a: p4 });
        for (let i = 0; i < 32; i++) {
          const isPad = i >= 20;
          const q = isPad ? S.pw(4, '12 bytes', 0.25, (i - 20) * 0.06) : S.p(4, 0.3, i * 0.02);
          const ch = isPad ? '0c' : msg[i] === ' ' ? '␣' : msg[i];
          cell(c, X0 + i * cw, 730, cw - 4, 56, ch, isPad ? C.pink : C.ink, p4 * q, { size: isPad ? 17 : 21, fillA: isPad ? 0.25 : 0.08 });
        }
        c.save(); c.globalAlpha *= p4; c.fillStyle = C.gold; c.fillRect(X0 + 16 * cw - 3, 722, 2, 72); c.restore();
        E.txt(c, 'block 1', X0 + 8 * cw, 810, { size: 18, w: 700, col: C.dim, al: 'center', a: p4 });
        E.txt(c, 'block 2', X0 + 24 * cw, 810, { size: 18, w: 700, col: C.dim, al: 'center', a: p4 });
      }
    },
  };

  // ================================================================ CTR
  SC.ctr = {
    head: 'CTR: a {stream cipher} built from a block cipher',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 5);
      const a0 = S.at(0, 0.6);
      const XS = [310, 555, 800, 1045];
      const dimL = k >= 3 ? 0.5 : 1;
      const a = a0 * dimL;
      const msg = ['pay 100 ', 'to bob, ', 'ref 4471', ' thanks!'];
      XS.forEach((x, i) => {
        const q = S.pw(0, ['plus 0', 'plus 1', 'plus 2', 'and so on'][i], 0.5);
        const hot = k === 2 && S.pw(2, 'block 5000', 0.3) > 0 && i === 3 ? 1 : 0;
        cell(c, x - 105, 230, 210, 52, 'nonce‖' + i, C.violet, a * q, { size: 20, glow: hot });
        E.arrow(c, [[x, 286], [x, 312]], q, { col: C.dim, lw: 2.5, a, head: 9 });
        ebox(c, x - 70, 314, 140, 52, C.gold, a * q, hot ? 0.8 : 0);
        E.arrow(c, [[x, 370], [x, 396]], q, { col: C.dim, lw: 2.5, a, head: 9 });
        const pk = S.pw(1, 'keystream', 0.5, i * 0.12);
        cell(c, x - 105, 400, 210, 48, hexStr(8, 50 + i).replace(/(..)(?=.)/g, '$1 '), C.orange, a * pk, { size: 17 });
        const px = S.pw(1, 'XOR it', 0.5, i * 0.12);
        xor(c, x, 478, 14, C.gold, a * px);
        cell(c, x - 105, 506, 210, 48, msg[i].replace(/ /g, '␣'), C.ink, a * px, { size: 20, fillA: 0.08 });
        E.arrow(c, [[x, 558], [x, 584]], px, { col: C.dim, lw: 2.5, a, head: 9 });
        cell(c, x - 105, 588, 210, 48, hexStr(8, 60 + i).replace(/(..)(?=.)/g, '$1 '), C.cyan, a * S.pw(1, 'done', 0.5, i * 0.12), { size: 17, glow: hot });
      });
      E.txt(c, 'counter', 90, 256, { size: 17, w: 700, col: C.violet, a: a * S.p(0, 0.5) });
      E.txt(c, 'keystream', 90, 424, { size: 17, w: 700, col: C.orange, a: a * S.pw(1, 'keystream', 0.5) });
      E.txt(c, 'data', 90, 530, { size: 17, w: 700, col: C.ink, a: a * S.pw(1, 'XOR it', 0.5) });
      E.txt(c, 'ciphertext', 90, 612, { size: 17, w: 700, col: C.cyan, a: a * S.pw(1, 'done', 0.5) });
      // right panel: properties
      const p2 = S.p(2, 0.6);
      const RX = 1210;
      E.panel(c, RX, 220, 620, 440, { tint: C.gold, a: a0 * p2 * (k >= 4 ? 0.5 : 1) });
      const props = [['no padding', 'No padding', 'length in = length out'], ['parallel', 'in parallel', 'every block at once'], ['random access', 'block 5000', 'decrypt block 5000 alone']];
      props.forEach((pr, i) => {
        const q = S.pw(2, pr[1], 0.5, 0, back);
        E.check(c, RX + 50, 280 + i * 76, 26, C.mint, clamp(q), a0 * (k >= 4 ? 0.5 : 1));
        E.txt(c, pr[0], RX + 90, 270 + i * 76, { size: 26, w: 800, col: C.ink, a: a0 * clamp(q) * (k >= 4 ? 0.5 : 1) });
        E.txt(c, pr[2], RX + 90, 302 + i * 76, { size: 20, w: 600, col: C.dim, a: a0 * clamp(q) * (k >= 4 ? 0.5 : 1) });
      });
      // beat 3: the counter math
      const p3 = S.p(3, 0.6);
      const am = a0 * p3 * (k >= 4 ? 0.5 : 1);
      E.txt(c, '1 MB = 2²⁰ bytes', RX + 40, 530, { size: 28, w: 700, mono: true, col: C.ink, a: am });
      E.txt(c, '÷ 16 bytes per block', RX + 40, 572, { size: 24, w: 600, mono: true, col: C.dim, a: am * S.p(3, 0.5, 0.6) });
      E.txt(c, '= 2¹⁶ = 65,536 counter values', RX + 40, 614, { size: 28, w: 800, mono: true, col: C.gold, a: am * S.p(3, 0.5, 1.4) });
      // beat 4: never repeat
      const p4 = S.p(4, 0.6, 0, back);
      c.save(); c.translate(960, 790); c.scale(0.75 + 0.25 * p4, 0.75 + 0.25 * p4);
      E.panel(c, -720, -80, 1440, 160, { tint: C.pink, glow: C.pink, glowA: 0.6, a: clamp(p4), r: 22 });
      E.txt(c, 'nonce + counter must NEVER repeat under one key', 0, -30, { size: 32, w: 800, col: C.pink, al: 'center', a: clamp(p4) });
      E.txt(c, 'same nonce twice → same keystream → c₁ ⊕ c₂ = p₁ ⊕ p₂ (the two-time pad)', 0, 26, { size: 24, w: 600, al: 'center', col: C.ink, a: clamp(p4) * S.pw(4, 'reuses the keystream', 0.5) });
      c.restore();
    },
  };

  // ================================================================ PADDING ORACLE
  SC.oracle = {
    head: 'A {padding oracle} decrypts without the key',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 5);
      const a0 = S.at(0, 0.6);
      const AX = 110, SX = 1610, NY = 240;
      E.node(c, AX, NY, 200, 130, 'attacker', { col: C.orange, icon: '😈', a: a0 });
      E.node(c, SX, NY, 200, 130, 'server', { col: C.pink, icon: '🖥️', a: a0 });
      E.txt(c, 'decrypts CBC', SX + 100, NY + 154, { size: 18, w: 600, col: C.dim, al: 'center', a: a0 });
      // the two blocks sent
      const cw = 36, BX1 = 360, BX2 = BX1 + 16 * cw + 40;
      E.txt(c, 'block i−1 (she edits it)', BX1, 262, { size: 18, w: 700, col: C.orange, a: a0 * S.p(1, 0.5) });
      E.txt(c, 'block i (target)', BX2, 262, { size: 18, w: 700, col: C.gold, a: a0 });
      // trying values of the last byte
      const t1 = S.b(1), t2 = S.b(2);
      const HIT = 0x5a;
      let tryV = -1;
      if (t >= t1 + 0.6 && t < t2) tryV = Math.floor((t - t1 - 0.6) * 14) % 256;
      if (t >= t2) tryV = HIT;
      const valid = t >= t2;
      for (let i = 0; i < 16; i++) {
        const last = i === 15;
        const v = last && tryV >= 0 ? tryV : rbyte(i, 81);
        cell(c, BX1 + i * cw, 290, cw - 3, 46, hx(v), last && tryV >= 0 ? (valid ? C.mint : C.orange) : C.dim, a0, { size: 15, glow: last && tryV >= 0 ? 0.7 : 0 });
        cell(c, BX2 + i * cw, 290, cw - 3, 46, hx(rbyte(i, 82)), C.gold, a0, { size: 15 });
      }
      // packet flying to the server, loops while trying
      if (tryV >= 0 && !valid) {
        const u = ((t - t1) * 1.6) % 1;
        E.arrow(c, [[BX2 + 16 * cw + 10, 313], [SX - 10, 313]], 1, { col: C.orange, lw: 2, a: a0 * 0.5, dash: [8, 8], dashOff: -t * 60 });
        E.dot(c, lerp(BX2 + 16 * cw + 10, SX - 10, u), 313, 6, C.orange, a0, 10);
      }
      // server answers
      const ans = S.p(0, 0.5, 0.8);
      const badPad = !valid;
      E.chip(c, SX + 100, 470, '"bad padding"', { col: C.red, size: 22, mono: true, a: a0 * ans * (k === 0 ? 1 : badPad ? 1 : 0.4), glow: k === 0 || badPad ? 18 : false });
      E.chip(c, SX + 100, 530, '"bad data"', { col: C.mint, size: 22, mono: true, a: a0 * S.pw(0, 'bad data', 0.5) * (k === 0 ? 1 : valid ? 1 : 0.4), glow: valid ? 22 : k === 0 ? 18 : false });
      E.txt(c, 'two different answers = an oracle', SX + 100, 590, { size: 18, w: 700, col: C.pink, al: 'center', a: a0 * S.pw(1, 'oracle', 0.5) });
      // try counter
      if (tryV >= 0) {
        const n = valid ? HIT + 1 : tryV + 1;
        E.txt(c, `try ${n} / 256`, BX1 + 15 * cw + 16, 380, { size: 22, w: 800, mono: true, col: valid ? C.mint : C.orange, al: 'center', a: a0 });
      }
      // beat 2: learns one byte
      const p2 = S.p(2, 0.6);
      E.txt(c, 'valid padding → the last plaintext byte is known', 960, 450, { size: 24, w: 700, col: C.mint, al: 'center', a: p2 * (1 - S.p(3, 0.5)) });
      E.txt(c, 'at most 256 tries per byte · no key', 960, 490, { size: 22, w: 600, col: C.dim, al: 'center', a: S.pw(2, 'At most', 0.5) * (1 - S.p(3, 0.5)) });
      // plaintext of block i, revealed right to left
      const secret = 'session=8f3k2q7z';
      const pr = S.p(2, 0.4);
      const nRev = t < S.b(3) ? (t >= S.b(2) + 0.4 ? 1 : 0) : 1 + Math.floor(clamp((t - S.b(3)) / Math.max(0.5, S.e(3) - S.b(3) - 0.3)) * 15);
      E.txt(c, 'recovered plaintext', BX2, 560, { size: 18, w: 700, col: C.mint, a: a0 * pr });
      for (let i = 0; i < 16; i++) {
        const shown = 15 - i < nRev;
        cell(c, BX2 + i * cw, 585, cw - 3, 46, shown ? secret[i] : '?', shown ? C.mint : C.dim, a0 * pr, { size: 18, fillA: shown ? 0.25 : 0.06 });
      }
      const pp = S.pw(3, 'POODLE', 0.5, 0, back);
      E.chip(c, 560, 610, 'POODLE · SSL 3.0', { col: C.pink, size: 24, a: clamp(pp), s: 0.7 + 0.3 * pp });
      // beat 4: the fix
      const p4 = S.p(4, 0.6, 0, back);
      c.save(); c.translate(960, 780); c.scale(0.75 + 0.25 * p4, 0.75 + 0.25 * p4);
      E.panel(c, -700, -75, 1400, 150, { tint: C.pink, glow: C.pink, glowA: 0.5, a: clamp(p4), r: 22 });
      E.txt(c, 'same error for everything: helps', 0, -28, { size: 26, w: 600, col: C.dim, al: 'center', a: clamp(p4) });
      E.txt(c, 'the real fix: reject tampered data before you decrypt it', 0, 22, { size: 30, w: 800, col: C.pink, al: 'center', a: clamp(p4) * S.pw(4, 'real fix', 0.5) });
      c.restore();
    },
  };

  // ================================================================ MALLEABILITY
  SC.malleable = {
    head: 'Encryption is {malleable}',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 4);
      const a0 = S.at(0, 0.6);
      const msg = 'pay 100';
      const cw = 120, X0 = 960 - (7 * cw) / 2 + 60, LX = X0 - 40;
      const rows = { p: 250, ks: 340, c: 450 };
      const ks = [0x3c, 0xa1, 0x5e, 0x92, 0x17, 0xd4, 0x6b];
      const pf = S.pw(1, 'XORs one', 0.5);
      const flipped = t >= S.w(1, 'difference') + 0.4;
      E.txt(c, 'plaintext', LX, rows.p + 28, { size: 20, w: 700, col: C.ink, al: 'right', a: a0 * (1 - S.p(1, 0.5) * 0.5) });
      E.txt(c, 'keystream', LX, rows.ks + 28, { size: 20, w: 700, col: C.orange, al: 'right', a: a0 * (1 - S.p(1, 0.5) * 0.5) });
      E.txt(c, 'ciphertext', LX, rows.c + 28, { size: 20, w: 700, col: C.cyan, al: 'right', a: a0 });
      for (let i = 0; i < 7; i++) {
        const x = X0 + i * cw;
        const pv = msg.charCodeAt(i);
        const dimTop = 1 - S.p(1, 0.5) * 0.5;
        cell(c, x, rows.p, cw - 12, 56, msg[i] === ' ' ? '␣' : msg[i], C.ink, a0 * S.p(0, 0.4, i * 0.08) * dimTop, { size: 26, fillA: 0.08 });
        cell(c, x, rows.ks, cw - 12, 56, hx(ks[i]), C.orange, a0 * S.p(0, 0.4, 0.5 + i * 0.08) * dimTop, { size: 22 });
        const cv = (pv ^ ks[i]) ^ (i === 4 && flipped ? 0x08 : 0);
        const hot = i === 4 ? pf : 0;
        cell(c, x, rows.c, cw - 12, 56, hx(cv), i === 4 && flipped ? C.red : C.cyan, a0 * S.p(0, 0.4, 1.0 + i * 0.08), { size: 22, glow: hot });
      }
      // Mallory's edit
      const x4 = X0 + 4 * cw + (cw - 12) / 2;
      E.emoji(c, '😈', x4 - 210, rows.c + 130, 46, pf);
      E.txt(c, "'1' ⊕ '9' = 0x31 ⊕ 0x39 = 0x08", x4 - 160, rows.c + 130, { size: 24, w: 700, mono: true, col: C.red, a: pf });
      E.txt(c, 'no key needed, just the format', x4 - 160, rows.c + 170, { size: 20, w: 600, col: C.dim, a: pf * S.pw(1, 'difference', 0.5) });
      E.arrow(c, [[x4, rows.c + 108], [x4, rows.c + 62]], pf, { col: C.red, lw: 3, a: 1 });
      // beat 2: Bob decrypts
      const p2 = S.p(2, 0.6);
      const BY = 690;
      E.txt(c, 'Bob decrypts', LX, BY + 28, { size: 20, w: 700, col: C.mint, al: 'right', a: p2 });
      const out = 'pay 900';
      for (let i = 0; i < 7; i++) {
        cell(c, X0 + i * cw, BY, cw - 12, 56, out[i] === ' ' ? '␣' : out[i], i === 4 ? C.red : C.mint, p2 * S.p(2, 0.3, 0.2 + i * 0.07), { size: 26, glow: i === 4 ? 0.8 : 0 });
      }
      E.chip(c, X0 + 7 * cw + 130, BY + 28, 'no error', { col: C.mint, size: 22, a: p2 * S.pw(2, 'without any error', 0.5) });
      // beat 3: takeaway
      const p3 = S.p(3, 0.6, 0, back);
      E.chip(c, 960, 840, 'encryption hides data; it does not prove it wasn’t changed', { col: C.pink, size: 28, a: clamp(p3), s: 0.7 + 0.3 * p3 });
      E.chip(c, 1640, rows.c + 28, 'needs an integrity check too', { col: C.violet, size: 22, hollow: true, glow: false, a: S.pw(3, 'integrity check', 0.5) });
      void k;
    },
  };

  // ================================================================ JAVA
  const CODE = [
    'KeyGenerator kg = KeyGenerator.getInstance("AES");',
    'kg.init(256);',
    'SecretKey key = kg.generateKey();',
    '',
    'byte[] iv = new byte[16];',
    'new SecureRandom().nextBytes(iv);      // fresh per message',
    '',
    'Cipher cipher = Cipher.getInstance("AES/CBC/PKCS5Padding");',
    'cipher.init(Cipher.ENCRYPT_MODE, key, new IvParameterSpec(iv));',
    'byte[] ct = cipher.doFinal(plaintext);',
    '// store iv + ct (still no integrity check)',
  ];
  SC.java = {
    head: 'Encrypting in {Java}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const k = cur(S, 3);
      const hl = {};
      const ranges = [[0, 2], [4, 5], [7, 10]];
      for (let i = ranges[k][0]; i <= ranges[k][1]; i++) if (CODE[i]) hl[i] = S.col;
      const lens = CODE.map((l) => l.length + 1);
      const upto = (n) => lens.slice(0, n).reduce((s, v) => s + v, 0);
      const target = [upto(3), upto(6), upto(11)];
      const prev = k === 0 ? 0 : target[k - 1];
      const reveal = Math.floor(lerp(prev, target[k], clamp((t - S.b(k)) / 1.4)));
      E.codeCard(c, CODE, 90, 230, 1060, { size: 21, title: 'Encrypt.java', hl, hlW: 1020, col: S.col, glow: true, a: a0, reveal });
      // notes on the right
      const RX = 1500;
      const notes = [
        [0, 'random 256-bit key', 'never a string’s bytes', 'random', C.mint],
        [1, '16-byte IV', 'public, never reused', 'IV', C.violet],
        [2, '"algorithm/mode/padding"', 'never just "AES" (= ECB)', 'names', C.gold],
        [2, 'output = IV ‖ ciphertext', 'the IV travels with it', 'store the IV', C.cyan],
      ];
      notes.forEach((n, i) => {
        const p = S.pw(n[0], n[3], 0.5, 0, back);
        if (p <= 0) return;
        const y = 270 + i * 150;
        c.save(); c.translate(RX, y + 55); c.scale(0.8 + 0.2 * p, 0.8 + 0.2 * p);
        E.panel(c, -310, -55, 620, 110, { tint: n[4], a: clamp(p) * (k === n[0] ? 1 : 0.55), r: 18 });
        E.txt(c, n[1], -280, -16, { size: 25, w: 800, col: n[4], a: clamp(p), mono: i === 2 });
        E.txt(c, n[2], -280, 22, { size: 21, w: 600, col: C.dim, a: clamp(p) });
        c.restore();
      });
    },
  };

  // ================================================================ WHERE YOU'LL MEET IT
  SC.meet = {
    head: "Where you'll {meet} it",
    draw(c, S) {
      const t = S.t;
      const items = [
        ['💽', 'Disk & file encryption', 'AES in a disk mode (often XTS)', 'full-disk'],
        ['🗄️', 'Database encryption', 'encrypted columns, data files', 'database'],
        ['📦', 'Encrypted backups', 'AES, a random IV per file', 'backups'],
      ];
      const k = cur(S, 2);
      items.forEach((it, i) => {
        const p = S.pw(0, it[3], 0.6, 0, back);
        if (p <= 0) return;
        const x = 130 + i * 560, y = 230;
        c.save(); c.translate(x + 250, y + 110); c.scale(0.8 + 0.2 * p, 0.8 + 0.2 * p);
        E.panel(c, -250, -110, 500, 220, { tint: C.mint, a: clamp(p) * (k === 0 ? 1 : 0.55), r: 22 });
        E.emoji(c, it[0], 0, -50, 56, clamp(p));
        E.txt(c, it[1], 0, 22, { size: 28, w: 800, al: 'center', a: clamp(p) });
        E.txt(c, it[2], 0, 64, { size: 21, w: 600, al: 'center', col: C.dim, a: clamp(p) });
        c.restore();
      });
      // legacy CBC code review checklist
      const p1 = S.p(1, 0.6);
      E.panel(c, 130, 500, 1660, 360, { tint: C.orange, glow: C.orange, glowA: 0.4, a: p1, r: 22 });
      E.emoji(c, '📜', 200, 560, 44, p1);
      E.txt(c, 'LEGACY CBC CODE: LOOK FOR', 250, 560, { size: 22, w: 800, col: C.orange, ls: 3, a: p1 });
      const smells = [
        ['Cipher.getInstance("AES")', 'that is ECB', 'plain AES'],
        ['new byte[16] as a constant IV', 'fixed or zero IV', 'zero IV'],
        ['"secret123".getBytes() as the key', 'a key from a string', 'from a string'],
        ['decrypt, then hope', 'no integrity check', 'integrity check'],
      ];
      smells.forEach((s, i) => {
        const q = i === 3 ? S.pw(1, 'from a string', 0.5, 0.6, back) : S.pw(1, s[2], 0.5, 0, back);
        const x = 190 + (i % 2) * 820, y = 640 + Math.floor(i / 2) * 110;
        E.cross(c, x, y, 26, C.red, clamp(q), p1);
        E.txt(c, s[0], x + 40, y - 14, { size: 23, w: 600, mono: true, col: C.ink, a: p1 * clamp(q) });
        E.txt(c, s[1], x + 40, y + 20, { size: 20, w: 600, col: C.dim, a: p1 * clamp(q) });
      });
      void t;
    },
  };

  // ================================================================ RECAP
  SC.recap = {
    head: '{Recap}',
    draw(c, S) {
      const t = S.t;
      hexRain(c, t, { a: 0.35, n: 22 });
      const items = [
        ['🧱', 'Ciphers', 'AES or ChaCha20 · DES, 3DES and RC4 are retired', C.orange],
        ['⚙️', 'Modes', 'never ECB · CBC: random IV + padding · CTR: never repeat a nonce', C.gold],
        ['⚠️', 'Limits', 'encryption alone does not prove integrity', C.pink],
      ];
      items.forEach((it, i) => {
        const p = back(clamp((t - S.b(i) - 0.1) / 0.6));
        if (p <= 0) return;
        const y = 250 + i * 200;
        c.save(); c.translate(960, y + 75); c.scale(0.85 + 0.15 * p, 0.85 + 0.15 * p);
        E.panel(c, -800, -80, 1600, 160, { tint: it[3], glow: it[3], glowA: 0.5, a: clamp(p), r: 22 });
        E.emoji(c, it[0], -720, 0, 60, clamp(p));
        E.txt(c, it[1], -640, -24, { size: 24, w: 800, col: it[3], ls: 3, a: clamp(p) });
        E.txt(c, it[2], -640, 22, { size: 30, w: 700, a: clamp(p) });
        c.restore();
      });
    },
  };
})();
