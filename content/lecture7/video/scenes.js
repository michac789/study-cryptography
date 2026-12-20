/* Lecture 7 video scenes (Inside AES). Registered with LV.def(7); see tools/video/README.md.
   Each scene: draw(c, S, E). Every frame is a pure function of S.t. */
(function () {
  'use strict';
  const SC = window.LV.def(7);
  const E = window.ENGINE;
  const { C, clamp, lerp, ease, rnd, rgba, mixc } = E;
  const back = ease.back;
  const HEX = '0123456789abcdef';
  const hx = (v) => HEX[(v >> 4) & 15] + HEX[v & 15];
  const h8 = (v) => (v >>> 0).toString(16).padStart(8, '0');
  const cur = (S, n) => { let k = 0; for (let i = 0; i < n; i++) if (S.t >= S.b(i)) k = i; return k; };
  const bytes = (s) => { const r = []; for (let i = 0; i < s.length; i += 2) r.push(s.slice(i, i + 2)); return r; };

  // ---------------------------------------------------------------- AES numbers (FIPS 197 Appendix C.1, checked in Java)
  const PT = bytes('00112233445566778899aabbccddeeff');
  const KEY = bytes('000102030405060708090a0b0c0d0e0f');
  const START = bytes('00102030405060708090a0b0c0d0e0f0');
  const SUB = bytes('63cab7040953d051cd60e0e7ba70e18c');
  const SROW = bytes('6353e08c0960e104cd70b751bacad0e7');
  const CT = '69c4e0d86a7b0430d8cdb78070b4c55a';

  // the S-box, computed the same way as the Java toy: GF(2^8) inverse, then the affine bit mix
  const xtime = (b) => { b <<= 1; return (b & 0x100 ? b ^ 0x11b : b) & 0xff; };
  const gmul = (a, b) => { let r = 0; for (; b; b >>= 1, a = xtime(a)) if (b & 1) r ^= a; return r; };
  const SBOX = (() => {
    const s = new Array(256);
    for (let x = 0; x < 256; x++) {
      let inv = 0;
      for (let y = 1; y < 256 && x; y++) if (gmul(x, y) === 1) { inv = y; break; }
      let v = inv;
      for (let i = 1; i <= 4; i++) v ^= ((inv << i) | (inv >> (8 - i))) & 0xff;
      s[x] = v ^ 0x63;
    }
    return s;
  })();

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
    if (label != null && label !== '') E.txt(c, label, x + w / 2, y + h / 2 + 1, { size: o.size || 20, w: o.w || 600, mono: o.mono !== false, al: 'center', col: o.tc || C.ink, a });
  }
  function xor(c, x, y, r, col, a) {
    if (a <= 0) return;
    E.ring(c, x, y, r, col, 2.5, a);
    c.save(); c.globalAlpha *= a; c.strokeStyle = col; c.lineWidth = 2.5;
    c.beginPath(); c.moveTo(x - r, y); c.lineTo(x + r, y); c.moveTo(x, y - r); c.lineTo(x, y + r); c.stroke(); c.restore();
  }
  // a 4×4 AES state: byte i sits at row i % 4, column i / 4 (column by column)
  function grid(c, x, y, cs, vals, col, a, o = {}) {
    if (a <= 0) return;
    for (let i = 0; i < 16; i++) {
      const r = i % 4, q = Math.floor(i / 4);
      const shown = o.reveal == null ? 1 : clamp((o.reveal - i) * 1.5);
      if (shown <= 0) continue;
      const hot = o.hot && o.hot.includes(i);
      cell(c, x + q * cs + 3, y + r * cs + 3, cs - 6, cs - 6, vals ? vals[i] : '', hot ? C.gold : col, a * shown,
        { size: o.size || Math.round(cs * 0.32), glow: hot ? 1 : 0, fillA: hot ? 0.35 : 0.16 });
    }
  }
  function label(c, s, x, y, col, a, size = 22) { E.txt(c, s, x, y, { size, w: 800, col, al: 'center', ls: 2, a }); }

  // drifting hex bytes (background texture)
  function hexRain(c, t, o) {
    const n = o.n || 26, a0 = o.a == null ? 1 : o.a;
    for (let i = 0; i < n; i++) {
      const x = 80 + (i / (n - 1)) * (E.W - 160) + (rnd(i, 3) - 0.5) * 30;
      const sp = 40 + rnd(i, 4) * 60;
      const len = 6 + Math.floor(rnd(i, 5) * 6);
      const y0 = ((rnd(i, 6) * 1400 + t * sp) % 1400) - 300;
      for (let k = 0; k < len; k++) {
        const y = y0 - k * 34;
        if (y < -20 || y > 1100) continue;
        const ch = hx(SBOX[(i * 37 + k * 11 + Math.floor(t * 2 + rnd(i, 7) * 9)) & 255]);
        const col = i % 3 === 0 ? C.cyan : i % 3 === 1 ? C.pink : C.orange;
        E.txt(c, ch, x, y, { size: 18, w: 500, mono: true, al: 'center', col, a: a0 * (k === 0 ? 0.55 : 0.22 * (1 - k / len)) });
      }
    }
  }


  const mixcol = (a) => [
    gmul(2, a[0]) ^ gmul(3, a[1]) ^ a[2] ^ a[3],
    a[0] ^ gmul(2, a[1]) ^ gmul(3, a[2]) ^ a[3],
    a[0] ^ a[1] ^ gmul(2, a[2]) ^ gmul(3, a[3]),
    gmul(3, a[0]) ^ a[1] ^ a[2] ^ gmul(2, a[3]),
  ];
  const COLS = [C.cyan, C.orange, C.pink, C.violet];
  function bits(c, x, y, v, n, col, a, o = {}) {
    const w = o.cw || 50;
    for (let i = 0; i < n; i++) {
      const b = (v >> (n - 1 - i)) & 1;
      const hot = o.hot && o.hot.includes(i);
      cell(c, x + i * w, y, w - 6, o.h || 50, String(b), hot ? (o.hotCol || C.red) : col, a, { size: o.size || 24, glow: hot ? 1 : 0, fillA: b ? 0.32 : 0.12 });
    }
  }
  const pop = (S, k, ph, d = 0.5) => clamp(back(clamp((S.t - S.w(k, ph)) / d)));

  // ================================================================ TITLE
  SC.title = {
    noHeader: true,
    draw(c, S) {
      const t = S.t;
      hexRain(c, t, { a: 0.8 * S.at(0, 1.5) });
      const pk = S.at(0.15, 0.8);
      E.txt(c, 'CRYPTOGRAPHY FOR PROGRAMMERS  ·  LECTURE 7', E.W / 2, 228 - (1 - pk) * 10, { size: 24, w: 700, al: 'center', col: C.cyan, ls: 6, a: pk });
      const title = 'Inside AES';
      const size = 140;
      const total = E.measure(c, title, size, 800);
      let x = E.W / 2 - total / 2;
      for (let i = 0; i < title.length; i++) {
        const ch = title[i];
        const w = E.measure(c, ch, size, 800);
        const p = back(clamp((t - 0.3 - i * 0.04) / 0.6));
        const col = mixc(C.cyan, C.orange, clamp(i / 9));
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
      g.addColorStop(0, rgba(C.cyan, 0)); g.addColorStop(0.5, rgba(C.orange, 0.9)); g.addColorStop(1, rgba(C.pink, 0));
      c.fillStyle = g; c.fillRect(E.W / 2 - 520 * ul, 520, 1040 * ul, 3);
      c.restore();
      const qs = [
        ['📦', 'A 16-byte black box', 'black box', C.cyan],
        ['🔓', 'Opened up', 'we open it', C.orange],
        ['🧩', 'One step at a time', 'one step at a time', C.gold],
      ];
      qs.forEach((q, i) => {
        const p = back(clamp((t - S.w(0, q[2])) / 0.6));
        if (p <= 0) return;
        const x = 390 + i * 570, y = 730;
        c.save(); c.translate(x, y); c.scale(0.7 + 0.3 * p, 0.7 + 0.3 * p);
        E.panel(c, -230, -80, 460, 160, { tint: q[3], glow: q[3], glowA: 0.6, a: clamp(p), r: 24 });
        E.emoji(c, q[0], 0, -28, 52, clamp(p));
        E.txt(c, q[1], 0, 42, { size: 28, w: 700, al: 'center', a: clamp(p) });
        c.restore();
      });
    },
  };

  // ================================================================ THE AES STATE
  SC.state = {
    head: 'AES works on a {4 × 4} state of bytes',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.7);
      const GX = 760, GY = 330, CS = 100;
      const p1 = S.p(1, 0.6);
      const fill = clamp((t - S.w(1, 'column by column')) / 3.2) * 16;
      E.txt(c, 'FIPS 197 TEST PLAINTEXT', 960, 222, { size: 18, w: 800, col: C.dim, al: 'center', ls: 3, a: p1 });
      PT.forEach((b, i) => {
        const x = 260 + i * 88;
        const used = fill > i + 0.5;
        cell(c, x, 240, 80, 50, b, used ? C.dim : C.orange, p1 * (used ? 0.5 : 1), { size: 20 });
      });
      for (let r = 0; r < 4; r++) E.txt(c, 'row ' + r, GX - 22, GY + r * CS + CS / 2, { size: 18, w: 700, col: C.dim, al: 'right', a: a0 });
      for (let q = 0; q < 4; q++) E.txt(c, 'col ' + q, GX + q * CS + CS / 2, GY + 4 * CS + 26, { size: 18, w: 700, col: C.dim, al: 'center', a: a0 });
      grid(c, GX, GY, CS, null, C.orange, a0 * 0.5);
      grid(c, GX, GY, CS, PT, C.orange, a0, { reveal: fill, size: 28 });
      if (fill > 0 && fill < 16) {
        const i = Math.floor(fill), r = i % 4, q = Math.floor(i / 4);
        E.dot(c, GX + q * CS + CS / 2, GY + r * CS + CS / 2, 9, C.gold, 1, true);
      }
      E.chip(c, 960, 840, 'byte i → row i mod 4, column i ÷ 4', { col: C.orange, size: 22, glow: false, hollow: true, a: S.pw(1, 'column by column', 0.6) * (1 - S.p(2, 0.5)) });
      E.chip(c, 960, 840, '16 bytes = 128 bits = one block', { col: C.orange, size: 22, glow: false, hollow: true, a: S.pw(0, 'four by four grid', 0.6) * (1 - S.p(1, 0.5)) });
      const p2 = S.p(2, 0.6);
      xor(c, 1255, GY + 2 * CS, 22, C.gold, p2);
      grid(c, 1330, GY, CS, KEY, C.gold, p2, { size: 28 });
      label(c, 'ROUND KEY 0', 1530, GY + 4 * CS + 26, C.gold, p2, 18);
      const steps = ['SubBytes', 'ShiftRows', 'MixColumns', 'AddRoundKey'];
      const ps = S.pw(2, 'Then every round', 0.6);
      E.txt(c, 'EACH ROUND', 330, 380, { size: 20, w: 800, col: C.orange, al: 'center', ls: 3, a: ps });
      steps.forEach((s, i) => {
        const p = back(clamp((t - S.w(2, 'Then every round') - i * 0.2) / 0.5));
        E.chip(c, 330, 440 + i * 90, (i + 1) + '. ' + s, { col: C.orange, size: 24, a: clamp(p), s: 0.8 + 0.2 * p, w: 340 });
      });
    },
  };

  // ================================================================ ROUNDS AND THE LAST ROUND
  SC.structure = {
    head: '{10, 12 or 14} rounds, and a shorter last round',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const rows = [['AES-128', 10, 'ten rounds'], ['AES-192', 12, 'twelve'], ['AES-256', 14, 'fourteen']];
      const skip = S.pw(1, 'skips Mix Columns', 0.5);
      rows.forEach((r, i) => {
        const p = S.pw(0, r[2], 0.6);
        const y = 225 + i * 66;
        E.txt(c, r[0], 110, y + 26, { size: 26, w: 800, col: C.cyan, a: a0 * p });
        for (let j = 0; j < r[1]; j++) {
          const q = clamp((t - S.w(0, r[2]) - j * 0.06) / 0.3);
          const last = j === r[1] - 1;
          cell(c, 270 + j * 82, y, 72, 52, 'R' + (j + 1), last && skip > 0 ? mixc(C.cyan, C.pink, skip) : C.cyan, a0 * q, { size: 19, glow: last ? skip : 0 });
        }
        E.txt(c, r[1] + ' rounds', 1450, y + 26, { size: 26, w: 800, col: C.ink, a: a0 * p });
        E.txt(c, (r[1] + 1) + ' round keys', 1630, y + 26, { size: 22, w: 600, col: C.gold, a: a0 * p });
      });
      E.chip(c, 960, 455, 'longer key → more rounds → bigger safety margin', { col: C.cyan, size: 22, hollow: true, glow: false, a: S.pw(0, 'safety margin', 0.6), w: 640 });
      // the last round, step by step
      const pl = S.p(1, 0.6);
      E.panel(c, 90, 500, 1740, 390, { tint: C.pink, a: pl, r: 22 });
      E.txt(c, 'THE LAST ROUND', 130, 540, { size: 20, w: 800, col: C.pink, ls: 3, a: pl });
      const st = [['SubBytes', C.orange], ['ShiftRows', C.orange], ['MixColumns', C.pink], ['AddRoundKey', C.gold]];
      st.forEach((s, i) => {
        const x = 200 + i * 400;
        const isMix = i === 2;
        E.node(c, x, 570, 320, 100, s[0], { col: s[1], a: pl * (isMix ? 1 - 0.6 * skip : 1), size: 28, sub: i === 3 ? 'last round key' : null });
        if (i < 3) E.arrow(c, [[x + 325, 620], [x + 395, 620]], pl, { col: C.dim, lw: 2.5, a: pl });
      });
      E.cross(c, 200 + 800 + 160, 620, 70, C.red, skip, pl);
      const pw = S.pw(1, 'a linear step', 0.6);
      E.txt(c, 'linear + no key: anyone could undo it just before the final key XOR, so it adds no security', 960, 720, { size: 23, w: 700, col: C.ink, al: 'center', a: pw });
      const pm = S.p(2, 0.6);
      E.chip(c, 960, 810, 'without it, decryption mirrors encryption step for step', { col: C.mint, size: 24, a: pm, w: 760 });
    },
  };

  // ================================================================ CONFUSION AND DIFFUSION
  SC.confdiff = {
    head: 'Two design ideas: {confusion} and {diffusion}',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      const a0 = S.at(0, 0.7) * (k === 0 ? 1 : 0.6);
      E.panel(c, 90, 220, 840, 440, { tint: C.cyan, a: a0, r: 22 });
      E.txt(c, 'CONFUSION', 130, 262, { size: 22, w: 800, col: C.cyan, ls: 3, a: a0 });
      E.txt(c, 'key ↔ ciphertext: tangled, non-linear', 130, 300, { size: 22, w: 600, col: C.dim, a: a0 });
      const pc = S.pw(0, 'tangled', 1.6, 0, ease.inOut);
      for (let i = 0; i < 8; i++) {
        const y1 = 360 + i * 36;
        cell(c, 150, y1 - 14, 56, 28, 'k' + i, C.gold, a0, { size: 16 });
        cell(c, 814, y1 - 14, 56, 28, 'c' + i, C.cyan, a0, { size: 16 });
      }
      for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) {
        const o = Math.floor(rnd(i * 3 + j, 11) * 8);
        const pts = E.bez(210, 360 + i * 36, 810, 360 + o * 36, 24);
        E.arrow(c, pts, pc, { col: mixc(C.gold, C.cyan, j / 2), lw: 1.6, head: false, a: a0 * 0.7 });
      }
      E.chip(c, 510, 625, 'in AES: SubBytes', { col: C.cyan, size: 20, hollow: true, glow: false, a: a0 * pc });
      const a1 = S.p(1, 0.6) * (k === 2 ? 0.6 : 1);
      E.panel(c, 990, 220, 840, 440, { tint: C.violet, a: a1, r: 22 });
      E.txt(c, 'DIFFUSION', 1030, 262, { size: 22, w: 800, col: C.violet, ls: 3, a: a1 });
      E.txt(c, 'one input bit → many output bits', 1030, 300, { size: 22, w: 600, col: C.dim, a: a1 });
      const flip = S.pw(1, 'flip one input bit', 0.4);
      const spread = S.pw(1, 'half the output', 0.9);
      for (let i = 0; i < 16; i++) {
        const x = 1040 + i * 47;
        const inBit = i === 6 ? (flip > 0.5 ? 1 : 0) : Math.floor(rnd(i, 21) * 2);
        cell(c, x, 360, 40, 46, String(inBit), i === 6 && flip > 0.5 ? C.pink : C.violet, a1, { size: 22, glow: i === 6 ? flip : 0 });
        const flips = rnd(i, 22) < 0.5;
        const hot = flips && spread > rnd(i, 24);
        const ob = Math.floor(rnd(i, 23) * 2) ^ (hot ? 1 : 0);
        cell(c, x, 540, 40, 46, String(ob), hot ? C.pink : C.violet, a1, { size: 22, glow: hot ? 0.6 : 0 });
        if (flip > 0) E.arrow(c, [[1040 + 6 * 47 + 20, 410], [x + 20, 536]], clamp(spread * 1.3), { col: C.pink, lw: 1.4, head: false, a: a1 * 0.5 * (flips ? 1 : 0.25) });
      }
      E.txt(c, 'input', 1030, 340, { size: 18, w: 700, col: C.dim, a: a1 });
      E.txt(c, 'output', 1030, 616, { size: 18, w: 700, col: C.dim, a: a1 });
      E.chip(c, 1650, 625, 'in AES: ShiftRows + MixColumns', { col: C.violet, size: 20, hollow: true, glow: false, a: a1 * spread });
      const a2 = S.p(2, 0.6);
      E.txt(c, 'ROUND AFTER ROUND, EACH WITH A FRESH ROUND KEY', 960, 720, { size: 20, w: 800, col: C.gold, al: 'center', ls: 3, a: a2 });
      for (let i = 0; i < 10; i++) {
        const p = back(clamp((t - S.b(2) - 0.2 - i * 0.18) / 0.5));
        const x = 300 + i * 136;
        const pulse = 0.5 + 0.5 * Math.sin(t * 4 - i * 0.7);
        cell(c, x, 770, 104, 70, 'R' + (i + 1), C.gold, a2 * clamp(p), { size: 22, glow: pulse * 0.6 });
        if (i < 9) E.arrow(c, [[x + 106, 805], [x + 134, 805]], clamp(p), { col: C.gold, lw: 2, a: a2 });
      }
    },
  };

  // ================================================================ A BYTE IS A POLYNOMIAL
  const SUP = ['⁰', '¹', '²', '³', '⁴', '⁵', '⁶', '⁷'];
  SC.poly = {
    head: 'A byte is a {polynomial}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const k = cur(S, 3);
      const aTop = a0 * (k === 2 ? 0.5 : 1);
      const X = 470, CW = 110;
      E.txt(c, 'hex 57 =', X - 30, 330, { size: 34, w: 800, col: C.orange, al: 'right', a: aTop });
      const ps = S.pw(1, 'bits six', 0.6);
      for (let i = 0; i < 8; i++) {
        const e = 7 - i, on = (0x57 >> e) & 1;
        E.txt(c, 'x' + SUP[e], X + i * CW + 48, 262, { size: 26, w: 700, col: C.dim, al: 'center', a: aTop * S.pw(0, 'coefficients', 0.6) });
        cell(c, X + i * CW, 290, 96, 80, String(on), on && ps > 0 ? C.orange : C.dim, aTop, { size: 36, glow: on ? ps : 0, fillA: on ? 0.3 : 0.1 });
        // the term under each set bit
        const terms = { 6: 'x⁶', 4: 'x⁴', 2: 'x²', 1: 'x', 0: '1' };
        if (on) E.txt(c, terms[e], X + i * CW + 48, 412, { size: 30, w: 700, col: C.orange, al: 'center', a: aTop * clamp((t - S.w(1, 'x to the six')) / 0.5 - (6 - e) * 0.25) });
      }
      E.txt(c, '= x⁶ + x⁴ + x² + x + 1', 960, 475, { size: 36, w: 800, col: C.ink, al: 'center', a: aTop * S.pw(1, 'plus one', 0.6) });
      // adding = XOR
      const p2 = S.p(2, 0.6);
      E.panel(c, 250, 530, 1420, 360, { tint: C.gold, a: p2, r: 22 });
      E.txt(c, 'ADDING: COEFFICIENTS MOD 2', 290, 570, { size: 20, w: 800, col: C.gold, ls: 3, a: p2 });
      const BX = 640;
      [[0x57, '57', 600, C.orange], [0x83, '⊕ 83', 664, C.cyan]].forEach(([v, s, y, col]) => {
        E.txt(c, s, BX - 30, y + 26, { size: 28, w: 800, mono: false, col, al: 'right', a: p2 });
        bits(c, BX, y, v, 8, col, p2, { cw: 70, h: 52, size: 26 });
      });
      const pr = S.pw(2, 'just X OR', 0.6);
      E.txt(c, '= d4', BX - 30, 766, { size: 28, w: 800, col: C.gold, al: 'right', a: pr });
      bits(c, BX, 740, 0x57 ^ 0x83, 8, C.gold, pr, { cw: 70, h: 52, size: 26, hot: [6, 7], hotCol: C.mint });
      E.txt(c, '1 + 1 = 0', BX + 6.5 * 70, 830, { size: 22, w: 700, col: C.mint, al: 'center', a: S.pw(2, 'one plus one is zero', 0.5) });
      E.chip(c, 1440, 700, 'GF(2⁸): 256 bytes', { col: C.gold, size: 22, a: S.pw(2, 'G F of two', 0.6), w: 260 });
      E.txt(c, 'add = XOR', 1440, 760, { size: 24, w: 800, col: C.gold, al: 'center', a: S.pw(2, 'G F of two', 0.6) });
    },
  };

  // ================================================================ XTIME
  SC.xtime = {
    head: '{xtime}: multiply a byte by 2',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      E.panel(c, 90, 215, 1000, 680, { tint: C.orange, a: a0, r: 22 });
      const BX = 390;
      const rowLab = (s, y, col, a) => E.txt(c, s, 290, y + 25, { size: 26, w: 800, col, al: 'right', a });
      // 57 -> ae
      rowLab('57', 250, C.dim, a0);
      bits(c, BX, 250, 0x57, 8, C.cyan, a0, { hot: [0], hotCol: C.mint });
      const e1 = S.pw(0, 'becomes A E', 0.6);
      rowLab('× 2', 320, C.dim, e1);
      bits(c, BX, 320, 0xae, 8, C.cyan, e1);
      E.txt(c, '= ae', 820, 345, { size: 28, w: 800, mono: true, col: C.gold, a: e1 });
      E.txt(c, 'bit 7 was 0', 940, 280, { size: 20, w: 700, col: C.mint, a: e1 });
      // ae -> overflow
      const e2 = S.p(1, 0.6);
      const e2o = S.pw(1, 'ninth bit', 0.6);
      rowLab('ae', 430, C.dim, e2);
      bits(c, BX, 430, 0xae, 8, C.cyan, e2, { hot: [0] });
      rowLab('× 2', 500, C.dim, e2o);
      cell(c, BX - 50, 500, 44, 50, '1', C.red, e2o * (1 - 0.7 * S.pw(2, 'drop that bit', 0.6)), { size: 24, glow: 1 });
      bits(c, BX, 500, 0x5c, 8, C.cyan, e2o);
      E.txt(c, 'bit 8 (x⁸)', BX - 28, 570, { size: 18, w: 700, col: C.red, al: 'center', a: e2o * (1 - S.pw(2, 'drop that bit', 0.6)) });
      E.txt(c, '5c', 820, 525, { size: 28, w: 800, mono: true, col: C.dim, a: e2o });
      // XOR 1b
      const e3 = S.pw(2, 'X OR one B', 0.6);
      rowLab('⊕ 1b', 600, C.gold, e3);
      bits(c, BX, 600, 0x1b, 8, C.gold, e3);
      const e4 = S.p(3, 0.6);
      rowLab('=', 690, C.mint, e4);
      bits(c, BX, 690, 0x47, 8, C.mint, e4);
      E.txt(c, '= 47', 820, 715, { size: 30, w: 800, mono: true, col: C.mint, a: e4 });
      E.chip(c, 590, 820, 'xtime(ae) = 47', { col: C.mint, size: 26, mono: true, a: S.pw(3, 'So x-time', 0.6, 0, back) });
      // the rule
      const p0 = S.at(0.3, 0.6);
      E.panel(c, 1130, 215, 700, 680, { tint: C.gold, a: p0, r: 22 });
      E.txt(c, 'THE RULE', 1170, 260, { size: 20, w: 800, col: C.gold, ls: 3, a: p0 });
      E.txt(c, '1. shift left by one bit', 1170, 320, { size: 26, w: 700, col: C.ink, a: p0 });
      E.txt(c, '2. if bit 7 was 1:', 1170, 380, { size: 26, w: 700, col: C.ink, a: S.p(1, 0.6) });
      E.txt(c, '    drop bit 8, XOR 1b', 1170, 425, { size: 26, w: 700, col: C.gold, a: e3 });
      const pp = S.pw(2, 'the polynomial', 0.6);
      E.txt(c, 'WHY 1b?', 1170, 520, { size: 20, w: 800, col: C.gold, ls: 3, a: pp });
      E.txt(c, 'AES polynomial:', 1170, 570, { size: 22, w: 600, col: C.dim, a: pp });
      E.txt(c, 'x⁸ + x⁴ + x³ + x + 1', 1170, 615, { size: 30, w: 800, col: C.ink, a: pp });
      E.txt(c, '= 1 0001 1011 = 11b', 1170, 665, { size: 28, w: 700, mono: true, col: C.ink, a: pp });
      E.txt(c, 'so x⁸ is replaced by', 1170, 730, { size: 22, w: 600, col: C.dim, a: e3 });
      E.txt(c, 'x⁴ + x³ + x + 1 = 1b', 1170, 775, { size: 30, w: 800, col: C.gold, a: e3 });
    },
  };

  // ================================================================ MULTIPLY BY ANY CONSTANT
  SC.gfmul = {
    head: 'Any multiply = {XOR of xtimes}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const vals = [['×01', '57', null], ['×02', 'ae', 'A E'], ['×04', '47', 'four seven'], ['×08', '8e', 'eight E'], ['×10', '07', 'zero seven']];
      const used = [0, 1, 4];
      const pu = S.pw(1, 'one zero, plus', 0.6);
      vals.forEach((v, i) => {
        const x = 150 + i * 340;
        const p = v[2] ? pop(S, 0, v[2]) : a0;
        const hot = pu > 0 && used.includes(i);
        E.txt(c, '57 ' + v[0], x + 120, 255, { size: 24, w: 700, col: C.dim, al: 'center', a: p });
        cell(c, x, 280, 240, 110, v[1], hot ? C.gold : C.orange, p * (pu > 0 && !hot ? 0.45 : 1), { size: 50, glow: hot ? pu : 0, fillA: hot ? 0.35 : 0.16 });
        if (i < 4) {
          const q = pop(S, 0, vals[i + 1][2]);
          E.arrow(c, [[x + 246, 335], [x + 334, 335]], q, { col: C.orange, lw: 2.5, a: q });
          E.txt(c, 'xtime', x + 290, 312, { size: 17, w: 700, col: C.dim, al: 'center', a: q });
        }
      });
      // 13 in binary
      const p1 = S.p(1, 0.6);
      E.panel(c, 150, 450, 1600, 170, { tint: C.gold, a: p1, r: 22 });
      E.txt(c, 'hex 13 =', 400, 535, { size: 30, w: 800, col: C.gold, al: 'right', a: p1 });
      bits(c, 430, 510, 0x13, 8, C.gold, p1, { hot: [3, 6, 7], hotCol: C.gold });
      E.txt(c, '= 10 ⊕ 02 ⊕ 01', 1260, 535, { size: 34, w: 800, col: C.ink, al: 'center', a: pu });
      // the sum
      const ps = S.pw(1, 'So five seven times', 0.6);
      E.txt(c, '57 · 13  =  57·10 ⊕ 57·02 ⊕ 57·01', 960, 690, { size: 34, w: 700, col: C.ink, al: 'center', a: ps });
      const pf = S.pw(1, 'which is F E', 0.6);
      E.rich(c, [['=  07 ⊕ ae ⊕ 57  =  ', C.ink, 700], ['fe', C.mint, 800]], 960, 760, { size: 38, al: 'center', a: ps });
      E.chip(c, 960, 840, 'the worked example in FIPS 197', { col: C.mint, size: 22, a: S.pw(1, 'the example', 0.6, 0, back) * pf });
    },
  };

  // ================================================================ SUBBYTES
  SC.sbox = {
    head: 'SubBytes: one {S-box} lookup',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const k = cur(S, 5);
      const Y = 290;
      const pIn = S.pw(0, 'hex five three', 0.6, 0, back);
      const pInv = S.p(1, 0.6), pCa = S.pw(1, 'That\'s C A', 0.6, 0, back);
      const pAff = S.p(2, 0.6), pEd = S.pw(2, 'So S of five three', 0.6, 0, back);
      const dimTop = k >= 3 ? 0.5 : 1;
      cell(c, 110, Y, 130, 100, '53', C.orange, clamp(pIn) * dimTop, { size: 44, glow: 0.5 });
      E.arrow(c, [[246, Y + 50], [286, Y + 50]], pInv, { col: C.dim, lw: 2.5, a: pInv * dimTop });
      E.node(c, 290, Y, 200, 100, 'inverse', { col: C.violet, sub: 'b · c = 01', a: pInv * dimTop, size: 26 });
      E.arrow(c, [[496, Y + 50], [526, Y + 50]], pCa, { col: C.dim, lw: 2.5, a: pCa * dimTop });
      cell(c, 530, Y, 130, 100, 'ca', C.violet, clamp(pCa) * dimTop, { size: 44 });
      E.chip(c, 595, Y + 150, '53 · ca = 01', { col: C.violet, size: 22, mono: true, hollow: true, glow: false, a: clamp(pCa) * dimTop });
      E.arrow(c, [[666, Y + 50], [706, Y + 50]], pAff, { col: C.dim, lw: 2.5, a: pAff * dimTop });
      E.node(c, 710, Y, 200, 100, 'affine map', { col: C.gold, sub: 'fixed bit mix', a: pAff * dimTop, size: 26 });
      E.arrow(c, [[916, Y + 50], [946, Y + 50]], pEd, { col: C.dim, lw: 2.5, a: pEd * dimTop });
      cell(c, 950, Y, 130, 100, 'ed', C.mint, clamp(pEd) * dimTop, { size: 44, glow: pEd });
      // the affine map in detail
      const rows = [['ca', 'the inverse'], ['95', 'rotated by 1'], ['2b', 'rotated by 2'], ['56', 'rotated by 3'], ['ac', 'rotated by 4'], ['63', 'constant']];
      const pr = S.pw(2, 'rotated copies', 0.6);
      rows.forEach((r, i) => {
        const q = clamp((t - S.w(2, 'rotated copies') - i * 0.25) / 0.4) * dimTop;
        if (i) E.txt(c, '⊕', 730, 470 + i * 38, { size: 24, w: 700, col: i === 5 ? C.gold : C.ink, a: q });
        E.txt(c, r[0], 762, 470 + i * 38, { size: 24, w: 700, mono: true, col: i === 5 ? C.gold : C.ink, a: q });
        E.txt(c, r[1], 860, 470 + i * 38, { size: 19, w: 600, col: C.dim, a: q });
      });
      E.txt(c, '=', 730, 470 + 6 * 38 + 6, { size: 26, w: 800, col: C.mint, a: pEd * dimTop * pr });
      E.txt(c, 'ed', 762, 470 + 6 * 38 + 6, { size: 26, w: 800, mono: true, col: C.mint, a: pEd * dimTop * pr });
      // zero
      const p3 = S.p(3, 0.6);
      cell(c, 110, 560, 130, 80, '00', C.orange, p3 * (k === 4 ? 0.5 : 1), { size: 36 });
      E.arrow(c, [[246, 600], [286, 600]], p3, { col: C.dim, lw: 2.5, a: p3 });
      E.node(c, 290, 560, 200, 80, 'no inverse', { col: C.violet, sub: 'use 00', a: p3 * (k === 4 ? 0.5 : 1), size: 22 });
      E.arrow(c, [[496, 600], [526, 600]], p3, { col: C.dim, lw: 2.5, a: p3 });
      cell(c, 530, 560, 130, 80, '63', C.mint, S.pw(3, 'S of zero', 0.6) * (k === 4 ? 0.5 : 1), { size: 36 });
      // only non-linear step
      const p4 = S.p(4, 0.6);
      E.chip(c, 400, 730, 'SubBytes: the only non-linear step', { col: C.orange, size: 24, a: p4, w: 470 });
      E.txt(c, 'ShiftRows, MixColumns, AddRoundKey: linear', 400, 800, { size: 20, w: 600, col: C.dim, al: 'center', a: S.pw(4, 'linear equations', 0.6) });
      E.txt(c, 'without SubBytes: solvable equations', 400, 840, { size: 20, w: 600, col: C.red, al: 'center', a: S.pw(4, 'solvable', 0.6) });
      // the table
      const HX = 1370, HY = 290, HS = 27;
      E.txt(c, 'THE S-BOX TABLE', HX + 8 * HS, 230, { size: 20, w: 800, col: C.orange, al: 'center', ls: 3, a: a0 });
      E.txt(c, 'row = first hex digit, column = second', HX + 8 * HS, 258, { size: 17, w: 600, col: C.dim, al: 'center', a: a0 });
      const hl = t >= S.w(3, 'S of zero') ? 0x00 : 0x53;
      const pl = t >= S.w(3, 'S of zero') ? S.pw(3, 'S of zero', 0.6) : S.pw(2, 'So S of five three', 0.6);
      for (let i = 0; i < 16; i++) {
        E.txt(c, HEX[i], HX - 14, HY + i * HS + HS / 2, { size: 15, w: 700, mono: true, col: (hl >> 4) === i && pl > 0 ? C.gold : C.dim, al: 'center', a: a0 });
        E.txt(c, HEX[i], HX + i * HS + HS / 2 - 1, HY - 12, { size: 15, w: 700, mono: true, col: (hl & 15) === i && pl > 0 ? C.gold : C.dim, al: 'center', a: a0 });
      }
      for (let i = 0; i < 256; i++) {
        const shown = clamp((t - 0.3 - i * 0.004) / 0.3);
        if (shown <= 0) continue;
        const v = SBOX[i];
        const r = i >> 4, q = i & 15;
        const onLine = pl > 0 && (r === (hl >> 4) || q === (hl & 15));
        c.save(); c.globalAlpha *= a0 * shown * (onLine ? 1 : pl > 0 ? 0.55 : 1);
        c.fillStyle = i === hl && pl > 0 ? C.gold : mixc(C.bg0, mixc(C.violet, C.orange, v / 255), 0.35 + 0.65 * (v / 255));
        c.fillRect(HX + q * HS, HY + r * HS, HS - 3, HS - 3);
        c.restore();
      }
      const cx = HX + (hl & 15) * HS + HS / 2, cy = HY + (hl >> 4) * HS + HS / 2;
      E.ring(c, cx - 1, cy - 1, 16, C.gold, 3, pl);
      E.chip(c, HX + 8 * HS, HY + 16 * HS + 50, hl ? 'row 5, column 3: ed' : 'row 0, column 0: 63', { col: C.gold, size: 22, mono: true, a: pl, w: 330 });
    },
  };

  // ================================================================ SHIFTROWS
  SC.shift = {
    head: 'ShiftRows: row r rotates {left by r}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const GX = 620, GY = 250, CS = 130;
      const tr = [S.w(0, 'Row zero stays'), S.w(0, 'Row one'), S.w(0, 'row two by two'), S.w(0, 'row three by three')];
      const watch = S.p(1, 0.6);
      E.txt(c, 'FIPS 197 ROUND 1, AFTER SUBBYTES', GX + 2 * CS, 228, { size: 18, w: 800, col: C.dim, al: 'center', ls: 3, a: a0 });
      for (let r = 0; r < 4; r++) {
        const sh = r === 0 ? 0 : ease.inOut(clamp((t - tr[r]) / 1.2));
        E.txt(c, 'row ' + r, GX - 30, GY + r * CS + CS / 2, { size: 22, w: 700, col: C.dim, al: 'right', a: a0 });
        const labs = ['stays', '← 1', '← 2', '← 3'];
        E.txt(c, labs[r], GX + 4 * CS + 40, GY + r * CS + CS / 2, { size: 30, w: 800, col: C.gold, a: a0 * clamp((t - tr[r]) / 0.5) });
        for (let q = 0; q < 4; q++) {
          let x = q - r * sh;
          if (x < -0.5) x += 4;
          const wrapA = sh > 0 && sh < 1 && r > 0 ? clamp(Math.min(x + 0.5, 3.5 - x) * 3) : 1;
          const isCol0 = q === 0;
          const hot = watch > 0 && isCol0;
          cell(c, GX + x * CS + 5, GY + r * CS + 5, CS - 10, CS - 10, SUB[4 * q + r], COLS[q], a0 * wrapA * (watch > 0 && !isCol0 ? 1 - 0.5 * watch : 1), { size: 40, glow: hot ? watch : 0, fillA: hot ? 0.4 : 0.18 });
        }
      }
      for (let q = 0; q < 4; q++) E.txt(c, 'col ' + q, GX + q * CS + CS / 2, GY + 4 * CS + 26, { size: 20, w: 700, col: C.dim, al: 'center', a: a0 });
      E.chip(c, 330, 420, 'colour = starting column', { col: C.cyan, size: 22, hollow: true, glow: false, a: a0, w: 320 });
      E.chip(c, 330, 520, 'one column → four columns', { col: C.cyan, size: 24, a: S.pw(1, 'four different columns', 0.6), w: 380 });
      E.txt(c, 'new column 0: 63 53 e0 8c', 330, 600, { size: 22, w: 700, mono: true, col: C.ink, al: 'center', a: S.pw(1, 'four different columns', 0.6) });
    },
  };

  // ================================================================ MIXCOLUMNS
  const MM = [[2, 3, 1, 1], [1, 2, 3, 1], [1, 1, 2, 3], [3, 1, 1, 2]];
  const MCOL = [0xdb, 0x13, 0x53, 0x45];
  const MOUT = mixcol(MCOL);
  const MCOL2 = [0xdc, 0x13, 0x53, 0x45];
  const MOUT2 = mixcol(MCOL2);
  SC.mix = {
    head: 'MixColumns: a {matrix} times each column',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const MX = 120, MY = 300, CS = 84;
      const row0 = S.p(1, 0.6) * (1 - S.p(4, 0.5));
      E.txt(c, 'FIXED MATRIX', MX + 2 * CS, 260, { size: 18, w: 800, col: C.dim, al: 'center', ls: 3, a: a0 });
      MM.forEach((row, i) => row.forEach((v, j) => {
        const shiftHint = S.pw(0, 'shifted right', 0.6) * (1 - S.p(1, 0.5));
        const hot = (i === 0 && row0 > 0) || (shiftHint > 0 && v === 2);
        cell(c, MX + j * CS, MY + i * CS, CS - 8, CS - 8, String(v), v === 1 ? C.dim : v === 2 ? C.cyan : C.pink, a0 * (row0 > 0 && i !== 0 ? 0.45 : 1), { size: 34, glow: hot ? 0.8 : 0 });
      }));
      E.txt(c, '×', MX + 4 * CS + 24, MY + 2 * CS - 4, { size: 44, w: 800, col: C.dim, al: 'center', a: a0 });
      const pc = S.p(1, 0.6);
      const chg = S.pw(4, 'change one input byte', 0.6);
      const IX = MX + 4 * CS + 60;
      E.txt(c, 'COLUMN', IX + 50, 260, { size: 18, w: 800, col: C.dim, al: 'center', ls: 3, a: pc });
      MCOL.forEach((v, i) => {
        const vv = chg > 0.5 ? MCOL2[i] : v;
        cell(c, IX, MY + i * CS, 100, CS - 8, hx(vv), C.orange, pc, { size: 32, glow: (i === 0 && chg > 0) ? 1 : 0 });
      });
      E.txt(c, '=', IX + 140, MY + 2 * CS - 4, { size: 44, w: 800, col: C.dim, al: 'center', a: pc });
      const OX = IX + 180;
      const p3 = S.pw(3, 'eight E', 0.6), pRest = S.pw(3, 'other rows', 0.6);
      E.txt(c, 'OUT', OX + 50, 260, { size: 18, w: 800, col: C.dim, al: 'center', ls: 3, a: pc });
      MOUT.forEach((v, i) => {
        const a = i === 0 ? p3 : clamp((t - S.w(3, 'other rows') - (i - 1) * 0.3) / 0.4);
        const vv = chg > 0.5 ? MOUT2[i] : v;
        cell(c, OX, MY + i * CS, 100, CS - 8, hx(vv), C.mint, Math.max(a, 0) * pc, { size: 32, glow: chg > 0.5 ? 1 : (i === 0 ? p3 : 0) });
      });
      void pRest;
      // the working
      const RX = 1000;
      const pw = S.p(1, 0.6) * (1 - 0.6 * S.p(4, 0.5));
      E.panel(c, RX - 30, 230, 855, 520, { tint: C.gold, a: pw, r: 22 });
      E.txt(c, 'FIRST OUTPUT BYTE (TOP ROW 2 3 1 1)', RX, 270, { size: 19, w: 800, col: C.gold, ls: 2, a: pw });
      E.txt(c, '2·db ⊕ 3·13 ⊕ 1·53 ⊕ 1·45', RX, 330, { size: 32, w: 700, col: C.ink, a: pw * S.pw(1, 'top row', 0.6) });
      const p2 = S.p(2, 0.6) * (1 - 0.6 * S.p(4, 0.5));
      E.txt(c, '2·db = xtime(db):', RX, 410, { size: 24, w: 700, col: C.cyan, a: p2 });
      E.txt(c, '1101 1011 → 1 1011 0110', RX, 452, { size: 24, w: 700, mono: true, col: C.ink, a: p2 });
      E.txt(c, 'b6 ⊕ 1b = ad', RX, 494, { size: 28, w: 700, mono: false, col: C.cyan, a: p2 * S.pw(2, 'gives A D', 0.5) });
      E.txt(c, '3·13 = 2·13 ⊕ 13 = 26 ⊕ 13 = 35', RX, 560, { size: 26, w: 700, mono: false, col: C.pink, a: p2 * S.pw(2, 'Three times', 0.5) });
      E.rich(c, [['ad ⊕ 35 ⊕ 53 ⊕ 45 = ', C.ink, 700], ['8e', C.mint, 800]], RX, 640, { size: 32, a: S.p(3, 0.6) * (1 - 0.6 * S.p(4, 0.5)) });
      E.txt(c, 'the other rows: 4d, a1, bc', RX, 700, { size: 22, w: 600, col: C.dim, a: pRest * (1 - 0.6 * S.p(4, 0.5)) });
      // cheap + all four change
      const p4 = S.p(4, 0.6);
      E.chip(c, 360, 700, '×1 = x    ×2 = xtime(x)    ×3 = xtime(x) ⊕ x', { col: C.gold, size: 22, a: p4, w: 530 });
      E.chip(c, 1415, 810, 'db → dc: all four output bytes change', { col: C.mint, size: 24, a: chg, w: 560 });
      E.txt(c, 'linear over XOR: Mix(a ⊕ b) = Mix(a) ⊕ Mix(b)', 600, 790, { size: 22, w: 600, col: C.dim, al: 'center', a: p4 });
    },
  };

  // ================================================================ THE KEY SCHEDULE
  SC.schedule = {
    head: 'Where the {round keys} come from',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const k = cur(S, 4);
      // AddRoundKey
      const aK = a0 * (k >= 1 ? 0.5 : 1);
      const CS = 34;
      grid(c, 200, 240, CS, START.map(() => ''), C.cyan, aK);
      label(c, 'STATE', 268, 395, C.cyan, aK, 18);
      xor(c, 390, 308, 20, C.gold, aK);
      grid(c, 440, 240, CS, KEY.map(() => ''), C.gold, aK);
      label(c, 'ROUND KEY', 508, 395, C.gold, aK, 18);
      E.txt(c, '=', 630, 308, { size: 36, w: 800, col: C.dim, al: 'center', a: aK });
      grid(c, 670, 240, CS, START.map(() => ''), C.mint, aK);
      label(c, 'NEW STATE', 738, 395, C.mint, aK, 18);
      E.txt(c, 'AddRoundKey: XOR 16 key bytes in', 900, 290, { size: 26, w: 700, col: C.ink, a: aK });
      E.txt(c, 'XOR undoes itself, so decryption uses the same step', 900, 335, { size: 21, w: 600, col: C.dim, a: aK });
      E.txt(c, 'the key schedule makes the round keys, as 4-byte words', 900, 375, { size: 21, w: 600, col: C.pink, a: aK * S.pw(0, 'key schedule', 0.6) });
      // the word strip: 44 words for AES-128
      const p1 = S.p(1, 0.6);
      const n = Math.round(clamp((t - S.b(1)) / 2.2) * 44);
      for (let i = 0; i < 44; i++) {
        if (i >= n) continue;
        const isKey = i < 4 && S.p(2, 0.5) > 0;
        const x = 115 + i * 38 + Math.floor(i / 4) * 2;
        cell(c, x, 450, 32, 44, '', isKey ? C.orange : C.pink, p1, { glow: isKey ? 0.8 : 0, fillA: isKey ? 0.45 : 0.18 });
        if (i % 4 === 0) E.txt(c, 'rk' + (i / 4), x + 76, 520, { size: 16, w: 700, col: C.dim, al: 'center', a: p1 });
      }
      E.txt(c, '44 words = 11 round keys × 4 words  (AES-128)', 960, 570, { size: 26, w: 700, col: C.ink, al: 'center', a: S.pw(1, 'forty-four words', 0.6) });
      E.txt(c, 'AES-192: 52 words, 13 keys   ·   AES-256: 60 words, 15 keys', 960, 612, { size: 22, w: 600, col: C.dim, al: 'center', a: S.pw(1, 'up to sixty', 0.6) });
      // the rule
      const p2 = S.p(2, 0.6);
      E.chip(c, 400, 690, 'first Nk words = the key (Nk = 4, 6, 8)', { col: C.orange, size: 22, a: p2, w: 520 });
      E.txt(c, 'w[i] = w[i − Nk] ⊕ temp', 1300, 694, { size: 38, w: 800, col: C.pink, al: 'center', a: S.pw(2, 'Each new word', 0.6) });
      const p3 = S.p(3, 0.6);
      E.txt(c, 'usually:  temp = w[i − 1]', 400, 790, { size: 26, w: 700, col: C.ink, al: 'center', a: p3 });
      E.txt(c, 'i mod Nk = 0:  temp = SubWord(RotWord(w[i − 1])) ⊕ Rcon', 1250, 790, { size: 25, w: 700, col: C.gold, al: 'center', a: S.pw(3, 'three extra steps', 0.6) });
      E.txt(c, 'AES-256 also: temp = SubWord(w[i − 1]) when i mod 8 = 4', 1250, 840, { size: 20, w: 600, col: C.dim, al: 'center', a: S.pw(3, 'three extra steps', 0.6, 0.6) });
    },
  };

  // ================================================================ BUILDING WORD 4
  const W8 = ['00010203', '04050607', '08090a0b', '0c0d0e0f', 'd6aa74fd', 'd2af72fa', 'daa678f1', 'd6ab76fe'];
  SC.kword = {
    head: 'Building word {w[4]}, slowly',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const WX = (i) => 115 + i * 214;
      const pDone = S.pw(3, 'Word four is', 0.6);
      W8.forEach((w, i) => {
        let a = a0;
        if (i === 4) a = pDone;
        if (i > 4) a = clamp((t - S.w(3, 'as in the standard') - (i - 5) * 0.3) / 0.5) * 0.6;
        const hot = (i === 3 && t < S.b(1)) || (i === 0 && S.p(3, 0.5) > 0 && pDone < 1) || i === 4;
        cell(c, WX(i), 250, 196, 64, i < 4 || a > 0 ? w : '', i < 4 ? C.orange : C.pink, i < 4 ? a0 : Math.max(a, 0), { size: 24, glow: hot ? 0.9 : 0 });
        E.txt(c, 'w[' + i + ']', WX(i) + 98, 340, { size: 20, w: 700, col: C.dim, al: 'center', a: a0 });
      });
      E.txt(c, 'the key (round key 0)', WX(0) + 410, 378, { size: 20, w: 600, col: C.orange, al: 'center', a: a0 });
      E.txt(c, 'round key 1', WX(4) + 410, 378, { size: 20, w: 600, col: C.pink, al: 'center', a: a0 });
      // step boxes
      const BX = (j) => 115 + j * 432, BY = 430, BW = 400;
      const box = (j, title, a, col) => {
        cell(c, BX(j), BY, BW, 250, '', col, a, { fillA: 0.08 });
        E.txt(c, title, BX(j) + 20, BY + 34, { size: 22, w: 800, col, a });
      };
      const B4 = (j, arr, y, a, o = {}) => arr.forEach((b, i) => cell(c, BX(j) + 24 + i * 90, y, 80, 56, b, o.cols ? o.cols[i] : C.ink, a * (o.as ? o.as[i] : 1), { size: 26, glow: o.glow ? o.glow[i] : 0 }));
      // RotWord
      const p0 = S.p(0, 0.6);
      box(0, 'RotWord', p0, C.orange);
      const rot = ease.inOut(S.pw(0, 'moves to the end', 1.0));
      ['0c', '0d', '0e', '0f'].forEach((b, i) => {
        let x = i === 0 ? lerp(0, 3, rot) : i - rot;
        const y = BY + 70 - (i === 0 ? Math.sin(rot * Math.PI) * 40 : 0);
        cell(c, BX(0) + 24 + x * 90, y + 20, 80, 56, b, i === 0 ? C.gold : C.orange, p0, { size: 26, glow: i === 0 ? 0.6 : 0 });
      });
      E.txt(c, '0d0e0f0c', BX(0) + 200, BY + 200, { size: 28, w: 800, mono: true, col: C.orange, al: 'center', a: S.pw(0, 'moves to the end', 0.6, 0.9) });
      // SubWord
      const p1 = S.p(1, 0.6);
      box(1, 'SubWord (S-box each byte)', p1, C.gold);
      const subs = [['0d', 'd7', 'D seven'], ['0e', 'ab', 'A B'], ['0f', '76', 'seven six'], ['0c', 'fe', 'F E']];
      subs.forEach((s, i) => {
        const q = S.pw(1, s[2], 0.4);
        cell(c, BX(1) + 24 + i * 90, BY + 70, 80, 56, s[0], C.dim, p1, { size: 24 });
        E.arrow(c, [[BX(1) + 64 + i * 90, BY + 130], [BX(1) + 64 + i * 90, BY + 150]], q, { col: C.gold, lw: 2, a: q });
        cell(c, BX(1) + 24 + i * 90, BY + 155, 80, 56, s[1], C.gold, q, { size: 26, glow: q * (1 - S.p(2, 0.5)) });
      });
      // Rcon
      const p2 = S.p(2, 0.6);
      box(2, '⊕ Rcon [01, 00, 00, 00]', p2, C.pink);
      B4(2, ['d7', 'ab', '76', 'fe'], BY + 70, p2, { cols: [C.gold, C.dim, C.dim, C.dim] });
      const pr = S.pw(2, 'into the first byte', 0.5);
      E.txt(c, 'd7 ⊕ 01 = d6', BX(2) + 200, BY + 165, { size: 28, w: 800, mono: false, col: C.pink, al: 'center', a: pr });
      E.txt(c, 'd6ab76fe', BX(2) + 200, BY + 215, { size: 28, w: 800, mono: true, col: C.pink, al: 'center', a: pr });
      // XOR w0
      const p3 = S.p(3, 0.6);
      box(3, '⊕ w[0]', p3, C.mint);
      E.txt(c, 'd6ab76fe', BX(3) + 85, BY + 100, { size: 28, w: 700, mono: true, col: C.ink, a: p3 });
      E.txt(c, '⊕', BX(3) + 40, BY + 145, { size: 28, w: 700, col: C.orange, a: p3 });
      E.txt(c, '00010203', BX(3) + 85, BY + 145, { size: 28, w: 700, mono: true, col: C.orange, a: p3 });
      E.txt(c, '=', BX(3) + 40, BY + 205, { size: 30, w: 800, col: C.mint, a: pDone });
      E.txt(c, 'd6aa74fd', BX(3) + 85, BY + 205, { size: 30, w: 800, mono: true, col: C.mint, a: pDone });
      for (let j = 0; j < 3; j++) {
        const q = S.p(j + 1, 0.5);
        E.arrow(c, [[BX(j) + BW + 4, BY + 125], [BX(j + 1) - 4, BY + 125]], q, { col: C.dim, lw: 2.5, a: q });
      }
      // the round constants
      const pc = S.pw(2, 'The constants double', 0.6);
      const RC = ['01', '02', '04', '08', '10', '20', '40', '80', '1b', '36'];
      E.txt(c, 'Rcon:', 200, 760, { size: 24, w: 800, col: C.pink, al: 'right', a: pc });
      RC.forEach((r, i) => {
        const q = clamp((t - S.w(2, 'The constants double') - i * 0.22) / 0.4);
        cell(c, 230 + i * 120, 732, 90, 56, r, i === 8 ? C.gold : C.pink, q, { size: 26, glow: i === 8 ? 0.8 : 0 });
        if (i < 9) E.txt(c, '→', 230 + i * 120 + 105, 760, { size: 20, w: 700, col: C.dim, al: 'center', a: q });
      });
      E.txt(c, 'each = xtime(previous):  80 → 1b', 1510, 830, { size: 22, w: 600, col: C.gold, al: 'center', a: S.pw(2, 'then one B', 0.6) });
      E.check(c, WX(4) + 98, 222, 24, C.mint, S.pw(3, 'as in the standard', 0.5), 1);
    },
  };

  // ================================================================ DECRYPTION
  SC.decrypt = {
    head: 'Decryption: undo each step, in {reverse order}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const ENC = [['SubBytes', C.orange], ['ShiftRows', C.cyan], ['MixColumns', C.pink], ['AddRoundKey', C.gold]];
      const DEC = [['InvShiftRows', C.cyan, 'inverse Shift Rows'], ['InvSubBytes', C.orange, 'inverse Sub Bytes'], ['AddRoundKey', C.gold, 'Add Round Key, inverse'], ['InvMixColumns', C.pink, 'inverse Mix Columns']];
      const X = (i) => 330 + i * 380;
      E.txt(c, 'ENCRYPT', 290, 300, { size: 22, w: 800, col: C.dim, al: 'right', ls: 3, a: a0 });
      ENC.forEach((s, i) => {
        E.node(c, X(i), 250, 320, 96, s[0], { col: s[1], a: a0, size: 28 });
        if (i < 3) E.arrow(c, [[X(i) + 326, 298], [X(i + 1) - 6, 298]], a0, { col: C.dim, lw: 2.5, a: a0 });
      });
      const p1 = S.p(1, 0.6);
      E.txt(c, 'DECRYPT', 290, 520, { size: 22, w: 800, col: C.dim, al: 'right', ls: 3, a: p1 });
      DEC.forEach((s, i) => {
        const q = pop(S, 1, s[2]);
        E.node(c, X(i), 470, 320, 96, s[0], { col: s[1], a: q, size: 28 });
        if (i < 3) E.arrow(c, [[X(i) + 326, 518], [X(i + 1) - 6, 518]], q, { col: C.dim, lw: 2.5, a: q });
        const srcI = ENC.findIndex((e) => e[1] === s[1]);
        E.arrow(c, [[X(srcI) + 160, 350], [X(i) + 160, 466]], q, { col: rgba(s[1], 0.8), lw: 1.8, dash: [6, 6], a: q * 0.8 });
      });
      // round keys
      const p0 = S.pw(0, 'round keys', 0.6);
      E.txt(c, 'round keys', 290, 652, { size: 20, w: 700, col: C.gold, al: 'right', a: p0 });
      for (let i = 0; i <= 10; i++) {
        const back_ = S.pw(0, 'last to first', 0.6);
        const q = clamp((t - S.w(0, 'last to first') - (10 - i) * 0.12) / 0.3);
        cell(c, 330 + i * 132, 625, 110, 54, 'k' + i, C.gold, p0, { size: 22, glow: back_ > 0 ? q * 0.8 : 0, fillA: back_ > 0 ? 0.15 + 0.25 * q : 0.15 });
      }
      E.arrow(c, [[330 + 10 * 132 + 55, 700], [330 + 55, 700]], S.pw(0, 'last to first', 1.4), { col: C.gold, lw: 3, a: p0 });
      E.txt(c, 'used in reverse: k10 first', 1100, 730, { size: 20, w: 600, col: C.gold, al: 'center', a: S.pw(0, 'last to first', 0.6) });
      // inverse S-box + CTR
      const p2 = S.p(2, 0.6);
      E.chip(c, 520, 815, 'InvS(ed) = 53', { col: C.orange, size: 26, mono: true, a: S.pw(2, 'maps E D back', 0.6), w: 300 });
      E.chip(c, 1250, 815, 'CTR (Lecture 6): AES only runs forwards', { col: C.mint, size: 26, a: S.pw(2, 'C T R mode', 0.6), w: 640 });
      void p2;
    },
  };

  // ================================================================ CACHE TIMING AND AES-NI
  SC.hardware = {
    head: 'Table lookups {leak}; AES instructions don\'t',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6) * (1 - 0.4 * S.p(1, 0.6));
      E.panel(c, 90, 220, 900, 650, { tint: C.pink, a: a0, r: 22 });
      E.txt(c, 'SOFTWARE AES WITH LOOKUP TABLES', 130, 262, { size: 20, w: 800, col: C.pink, ls: 3, a: a0 });
      E.chip(c, 285, 330, 'index = key ⊕ data byte', { col: C.pink, size: 20, a: a0, w: 370 });
      const lines = 10;
      const idx = Math.floor(t / 0.9) % lines;
      for (let i = 0; i < lines; i++) {
        const cached = rnd(i, 61) < 0.45;
        const hit = i === (idx * 7 + 3) % lines;
        cell(c, 520, 300 + i * 46, 220, 38, cached ? 'cached' : 'in memory', cached ? C.mint : C.dim, a0, { size: 16, glow: hit ? 1 : 0, fillA: hit ? 0.45 : 0.14 });
      }
      E.txt(c, 'TABLE', 630, 290, { size: 16, w: 800, col: C.dim, al: 'center', ls: 2, a: a0 });
      const tgt = (idx * 7 + 3) % lines;
      E.arrow(c, [[470, 330], [490, 330], [490, 319 + tgt * 46], [516, 319 + tgt * 46]], a0, { col: C.pink, lw: 2.5, a: a0 });
      const ph = S.pw(0, 'hits are fast', 0.6), pm = S.pw(0, 'misses slow', 0.6);
      E.emoji(c, '⏱️', 170, 470, 44, ph);
      E.txt(c, 'attacker times', 210, 460, { size: 20, w: 700, col: C.ink, a: ph });
      E.txt(c, 'many encryptions', 210, 488, { size: 20, w: 700, col: C.ink, a: ph });
      E.txt(c, 'hit', 140, 560, { size: 20, w: 700, col: C.mint, a: ph });
      c.save(); c.globalAlpha *= ph; c.fillStyle = rgba(C.mint, 0.7); c.fillRect(200, 548, 70 * ph, 24); c.restore();
      E.txt(c, 'miss', 140, 610, { size: 20, w: 700, col: C.red, a: pm });
      c.save(); c.globalAlpha *= pm; c.fillStyle = rgba(C.red, 0.7); c.fillRect(200, 598, 230 * pm, 24); c.restore();
      const pr = S.pw(0, 'leak key bytes', 0.6, 0, back);
      E.chip(c, 540, 800, 'timings can reveal key bytes', { col: C.red, size: 24, a: clamp(pr), s: 0.85 + 0.15 * pr, w: 460 });
      // hardware
      const p1 = S.p(1, 0.6);
      E.panel(c, 1030, 220, 800, 650, { tint: C.gold, a: p1, r: 22 });
      E.txt(c, 'WITH AES INSTRUCTIONS', 1070, 262, { size: 20, w: 800, col: C.gold, ls: 3, a: p1 });
      c.save(); c.globalAlpha *= p1; c.strokeStyle = rgba(C.gold, 0.7); c.lineWidth = 3;
      for (let i = 0; i < 6; i++) {
        c.beginPath(); c.moveTo(1310 + i * 30, 310); c.lineTo(1310 + i * 30, 330); c.moveTo(1310 + i * 30, 510); c.lineTo(1310 + i * 30, 530); c.stroke();
        c.beginPath(); c.moveTo(1260, 360 + i * 24); c.lineTo(1280, 360 + i * 24); c.moveTo(1500, 360 + i * 24); c.lineTo(1520, 360 + i * 24); c.stroke();
      }
      c.restore();
      E.panel(c, 1280, 330, 220, 180, { tint: C.gold, glow: C.gold, glowA: 0.4 + 0.3 * Math.sin(t * 3), a: p1, r: 14 });
      E.txt(c, 'CPU', 1390, 400, { size: 30, w: 800, col: C.gold, al: 'center', a: p1 });
      E.txt(c, 'AESENC', 1390, 450, { size: 22, w: 800, mono: true, col: C.ink, al: 'center', a: p1 });
      E.chip(c, 1430, 580, 'x86: AES-NI  ·  ARM: crypto extensions', { col: C.gold, size: 20, glow: false, hollow: true, a: S.pw(1, 'crypto extensions', 0.5) });
      const pi = S.pw(1, 'rounds in hardware', 0.6);
      for (let i = 0; i < 10; i++) {
        const on = ((t - S.w(1, 'rounds in hardware')) * 4) % 12 > i;
        cell(c, 1080 + i * 72, 640, 62, 52, 'R' + (i + 1), C.gold, p1 * pi, { size: 18, glow: on ? 0.8 : 0, fillA: on ? 0.4 : 0.12 });
      }
      E.chip(c, 1260, 780, 'fast', { col: C.mint, size: 22, a: S.pw(1, 'fast and', 0.5), w: 140 });
      E.chip(c, 1470, 780, 'constant-time', { col: C.mint, size: 22, a: S.pw(1, 'constant-time', 0.5), w: 230 });
      E.txt(c, 'the JDK uses them automatically', 1430, 840, { size: 20, w: 600, col: C.dim, al: 'center', a: S.pw(1, 'J D K', 0.5) });
    },
  };

  // ================================================================ JAVA
  const JCODE = [
    'byte[] key = hex.parseHex("000102030405060708090a0b0c0d0e0f");',
    'byte[] pt  = hex.parseHex("00112233445566778899aabbccddeeff");',
    '',
    'byte[] toy = encryptBlock(key, pt);   // our plain-Java AES-128',
    '',
    'Cipher aes = Cipher.getInstance("AES/ECB/NoPadding");',
    'aes.init(Cipher.ENCRYPT_MODE, new SecretKeySpec(key, "AES"));',
    'byte[] jdk = aes.doFinal(pt);         // one raw block: test only',
    '',
    'System.out.println(Arrays.equals(toy, jdk));',
  ];
  SC.java = {
    head: 'Checking a toy AES against {FIPS 197} and the JDK',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const k = cur(S, 2);
      const hl = {};
      const ranges = [[3, 7], [9, 9]];
      for (let i = ranges[k][0]; i <= ranges[k][1]; i++) if (JCODE[i]) hl[i] = S.col;
      E.codeCard(c, JCODE, 90, 230, 1180, { size: 21, title: 'ToyAes.java (main)', hl, hlW: 1140, col: S.col, glow: true, a: a0 });
      const p1 = S.pw(0, 'E C B only', 0.6, 0, back);
      E.chip(c, 680, 720, 'ECB only for a single test block, never for data (Lecture 6)', { col: C.orange, size: 21, a: clamp(p1), s: 0.85 + 0.15 * p1, w: 780 });
      const p2 = S.p(1, 0.6);
      E.panel(c, 1320, 230, 510, 460, { tint: C.mint, glow: C.mint, glowA: 0.4 * p2, a: p2, r: 22 });
      E.txt(c, 'OUTPUT', 1350, 270, { size: 20, w: 800, col: C.mint, ls: 3, a: p2 });
      [['toy ', CT], ['JDK ', CT], ['FIPS', CT]].forEach((r, i) => {
        const p = clamp((t - S.b(1) - 0.3 - i * 0.4) / 0.5);
        E.txt(c, r[0], 1350, 330 + i * 90, { size: 20, w: 800, col: C.dim, a: p2 * p });
        E.txt(c, r[1].slice(0, 16), 1430, 320 + i * 90, { size: 22, w: 700, mono: true, col: C.ink, a: p2 * p });
        E.txt(c, r[1].slice(16), 1430, 350 + i * 90, { size: 22, w: 700, mono: true, col: C.ink, a: p2 * p });
      });
      const pt = clamp((t - S.b(1) - 1.6) / 0.5);
      E.txt(c, 'true', 1350, 620, { size: 30, w: 800, mono: true, col: C.mint, a: p2 * pt });
      E.check(c, 1500, 620, 30, C.mint, pt, p2);
      E.chip(c, 1575, 800, 'real code: always Cipher', { col: C.mint, size: 22, a: S.pw(1, 'always calls Cipher', 0.6), w: 360 });
    },
  };

  // ================================================================ WHERE YOU'LL MEET IT
  SC.meet = {
    head: "Where you'll {meet} it",
    draw(c, S) {
      const items = [
        ['🖥️', '"Hardware-accelerated AES"', 'CPU specs and benchmarks', 'C P U specs'],
        ['🧪', 'Known-answer tests', 'a provider vs FIPS 197: 69c4e0d8…', 'known-answer tests'],
        ['🔍', 'Code review', 'hand-written AES = red flag', 'code review'],
      ];
      items.forEach((it, i) => {
        const p = S.pw(0, it[3], 0.6, 0, back);
        if (p <= 0) return;
        const x = 130 + i * 560, y = 330;
        c.save(); c.translate(x + 250, y + 150); c.scale(0.8 + 0.2 * p, 0.8 + 0.2 * p);
        E.panel(c, -250, -150, 500, 300, { tint: C.mint, glow: C.mint, glowA: 0.4, a: clamp(p), r: 22 });
        E.emoji(c, it[0], 0, -60, 64, clamp(p));
        E.txt(c, it[1], 0, 30, { size: 28, w: 800, al: 'center', a: clamp(p) });
        E.txt(c, it[2], 0, 80, { size: 21, w: 600, al: 'center', col: C.dim, a: clamp(p) });
        c.restore();
      });
      E.txt(c, 'Real code: Cipher.getInstance("AES/…"), never a home-made AES', 960, 760, { size: 26, w: 700, col: C.ink, al: 'center', a: S.pw(0, 'red flag', 0.6) });
    },
  };

  // ================================================================ RECAP + FINALE
  const PAL = [C.cyan, C.orange, C.gold, C.pink, C.violet, C.mint];
  SC.recap = {
    head: 'AES in {four steps}',
    draw(c, S) {
      const t = S.t;
      const tFin = S.b(1) - 0.1;
      const fin = ease.inOut(clamp((t - tFin) / 1.0));
      const a0 = 1 - fin;
      const L = [
        ['SubBytes', 'S-box: inverse + affine map; the confusion', C.orange, 'Sub Bytes'],
        ['ShiftRows', 'row r rotates left by r', C.cyan, 'Shift Rows'],
        ['MixColumns', 'matrix 2 3 1 1 per column', C.pink, 'Mix Columns'],
        ['AddRoundKey', 'XOR a key-schedule round key', C.gold, 'Add Round Key'],
      ];
      L.forEach((l, i) => {
        const p = back(clamp((t - S.w(0, l[3]) + 0.1) / 0.6));
        if (p <= 0) return;
        const x = 120 + i * 430, y = 300;
        c.save(); c.translate(x + 200, y + 130); c.scale(0.75 + 0.25 * p, 0.75 + 0.25 * p);
        E.panel(c, -200, -130, 400, 260, { tint: l[2], glow: l[2], glowA: 0.6, a: clamp(p) * a0, r: 24 });
        E.txt(c, String(i + 1), -160, -70, { size: 54, w: 800, col: l[2], a: clamp(p) * a0, glow: 14 });
        E.para(c, l[0], -160, 0, 340, { size: 30, w: 800, a: clamp(p) * a0 });
        E.para(c, l[1], -160, 60, 340, { size: 20, w: 600, col: C.dim, a: clamp(p) * a0 });
        c.restore();
      });
      E.txt(c, '10 / 12 / 14 rounds  ·  built from xtime and XOR', 960, 780, { size: 28, w: 700, col: C.ink, al: 'center', a: a0 * S.pw(0, 'x-time and X OR', 0.6) });
      if (fin > 0) {
        const tt = t - tFin;
        for (let i = 0; i < 120; i++) {
          const ang = rnd(i, 21) * Math.PI * 2;
          const r0 = 700 + rnd(i, 22) * 500;
          const q = ease.out(clamp((tt - rnd(i, 23) * 0.6) / 1.6));
          const r = lerp(r0, 140 + rnd(i, 24) * 340, q);
          const x = E.W / 2 + Math.cos(ang + tt * 0.15) * r * 1.4, y = 480 + Math.sin(ang + tt * 0.15) * r * 0.55;
          E.txt(c, hx(SBOX[i]), x, y, { size: 16 + rnd(i, 25) * 14, w: 700, mono: true, al: 'center', col: PAL[i % 6], a: fin * (0.12 + 0.25 * rnd(i, 26)) });
        }
        const pt = back(clamp((tt - 0.1) / 0.9));
        c.save(); c.translate(E.W / 2, 450); c.scale(0.85 + 0.15 * pt, 0.85 + 0.15 * pt);
        E.txt(c, "That's AES, from the inside.", 0, 0, { size: 92, w: 800, al: 'center', grad: [C.cyan, C.gold, C.pink, C.violet], a: clamp(pt), glow: 30, glowCol: rgba(C.gold, 0.6) });
        c.restore();
        const recap = ['4 × 4 state', 'xtime', 'S-box', 'ShiftRows', 'MixColumns', 'key schedule', 'InvCipher', 'AES-NI'];
        recap.forEach((r, i) => {
          const p = back(clamp((tt - 0.8 - i * 0.09) / 0.5));
          const row = i < 4 ? 0 : 1, k = i % 4;
          E.chip(c, E.W / 2 + (k - 1.5) * 320, 600 + row * 70, r, { col: PAL[i % 6], size: 22, a: clamp(p) * fin, s: 0.6 + 0.4 * p, hollow: true });
        });
        E.txt(c, 'Cryptography for Programmers  ·  Lecture 7  ·  Inside AES', E.W / 2, 810, { size: 24, w: 600, al: 'center', col: C.dim, a: fin * clamp((tt - 1.8) / 0.8), ls: 2 });
      }
    },
  };
})();
