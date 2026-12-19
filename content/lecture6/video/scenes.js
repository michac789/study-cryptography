/* Lecture 6 video scenes (Inside AES & ChaCha20). Registered with LV.def(6); see tools/video/README.md.
   Each scene: draw(c, S, E). Every frame is a pure function of S.t. */
(function () {
  'use strict';
  const SC = window.LV.def(6);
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

  // ---------------------------------------------------------------- ChaCha20 quarter-round (RFC 8439 2.1.1)
  const QR_IN = [0x11111111, 0x01020304, 0x9b8d6f43, 0x01234567];
  const rotl = (x, n) => ((x << n) | (x >>> (32 - n))) >>> 0;
  const QR_OPS = [[0, '+', 1], [3, '^', 0], [3, 'r', 16], [2, '+', 3], [1, '^', 2], [1, 'r', 12],
    [0, '+', 1], [3, '^', 0], [3, 'r', 8], [2, '+', 3], [1, '^', 2], [1, 'r', 7]];
  const QR_STATES = (() => {
    const out = [QR_IN.slice()];
    let v = QR_IN.slice();
    QR_OPS.forEach(([d, op, s]) => {
      v = v.slice();
      if (op === '+') v[d] = (v[d] + v[s]) >>> 0;
      else if (op === '^') v[d] = (v[d] ^ v[s]) >>> 0;
      else v[d] = rotl(v[d], s);
      out.push(v);
    });
    return out;
  })();
  const NAMES = 'abcd';
  const opText = ([d, op, s]) => op === 'r' ? `${NAMES[d]} <<<= ${s}` : `${NAMES[d]} ${op}= ${NAMES[s]}`;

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

  // ================================================================ TITLE
  SC.title = {
    noHeader: true,
    draw(c, S) {
      const t = S.t;
      hexRain(c, t, { a: 0.8 * S.at(0, 1.5) });
      const pk = S.at(0.15, 0.8);
      E.txt(c, 'CRYPTOGRAPHY FOR PROGRAMMERS  ·  LECTURE 6  ·  DEEP DIVE', E.W / 2, 228 - (1 - pk) * 10, { size: 24, w: 700, al: 'center', col: C.cyan, ls: 6, a: pk });
      const lines = ['Inside AES', '& ChaCha20'];
      let k = 0;
      lines.forEach((title, li) => {
        const size = 110;
        const total = E.measure(c, title, size, 800);
        let x = E.W / 2 - total / 2;
        for (let i = 0; i < title.length; i++, k++) {
          const ch = title[i];
          const w = E.measure(c, ch, size, 800);
          const p = back(clamp((t - 0.3 - k * 0.03) / 0.6));
          const col = mixc(mixc(C.cyan, C.orange, clamp(k / 10)), C.pink, clamp((k - 10) / 10));
          c.save();
          c.translate(x + w / 2, 350 + li * 124 + (1 - p) * 40);
          c.scale(0.6 + 0.4 * p, 0.6 + 0.4 * p);
          E.txt(c, ch, 0, 0, { size, w: 800, al: 'center', col, a: clamp(p), glow: 26, glowCol: rgba(col, 0.6) });
          c.restore();
          x += w;
        }
      });
      c.save();
      const ul = S.at(1.0, 1.2, ease.inOut);
      const g = c.createLinearGradient(E.W / 2 - 520, 0, E.W / 2 + 520, 0);
      g.addColorStop(0, rgba(C.cyan, 0)); g.addColorStop(0.5, rgba(C.orange, 0.9)); g.addColorStop(1, rgba(C.pink, 0));
      c.fillStyle = g; c.fillRect(E.W / 2 - 520 * ul, 552, 1040 * ul, 3);
      c.restore();
      const qs = [
        ['🔲', 'The AES round', 'round', C.orange],
        ['🔑', 'The key schedule', 'key schedule', C.gold],
        ['🌀', 'The quarter-round', 'twenty\'s quarter', C.pink],
      ];
      qs.forEach((q, i) => {
        const p = back(clamp((t - S.w(0, q[2])) / 0.6));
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

  // ================================================================ CONFUSION AND DIFFUSION
  SC.confdiff = {
    head: 'Two design ideas: {confusion} and {diffusion}',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      // confusion: key and plaintext bits wired to ciphertext bits through a tangle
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
      E.chip(c, 510, 625, 'not solvable like linear equations', { col: C.cyan, size: 20, hollow: true, glow: false, a: a0 * pc });

      // diffusion: one input bit flips, about half the output bits flip
      const a1 = S.p(1, 0.6) * (k === 2 ? 0.6 : 1);
      E.panel(c, 990, 220, 840, 440, { tint: C.violet, a: a1, r: 22 });
      E.txt(c, 'DIFFUSION', 1030, 262, { size: 22, w: 800, col: C.violet, ls: 3, a: a1 });
      E.txt(c, 'one input bit → many output bits', 1030, 300, { size: 22, w: 600, col: C.dim, a: a1 });
      const flip = S.pw(1, 'Flip one bit', 0.4);
      const spread = S.pw(1, 'half the output', 0.9);
      for (let i = 0; i < 16; i++) {
        const x = 1040 + i * 47;
        const inBit = i === 6 ? (flip > 0.5 ? 1 : 0) : Math.floor(rnd(i, 21) * 2);
        cell(c, x, 360, 40, 46, String(inBit), i === 6 && flip > 0.5 ? C.pink : C.violet, a1, { size: 22, glow: i === 6 ? flip : 0 });
        const flips = rnd(i, 22) < 0.5;
        const ob = Math.floor(rnd(i, 23) * 2) ^ (flips && spread > rnd(i, 24) ? 1 : 0);
        const hot = flips && spread > rnd(i, 24);
        cell(c, x, 540, 40, 46, String(ob), hot ? C.pink : C.violet, a1, { size: 22, glow: hot ? 0.6 : 0 });
        if (flip > 0) E.arrow(c, [[1040 + 6 * 47 + 20, 410], [x + 20, 536]], clamp(spread * 1.3), { col: C.pink, lw: 1.4, head: false, a: a1 * 0.5 * (flips ? 1 : 0.25) });
      }
      E.txt(c, 'input', 1030, 340, { size: 18, w: 700, col: C.dim, a: a1 });
      E.txt(c, 'output', 1030, 616, { size: 18, w: 700, col: C.dim, a: a1 });
      E.chip(c, 1650, 625, '≈ half flip', { col: C.pink, size: 20, hollow: true, glow: false, a: a1 * spread });

      // many cheap rounds
      const a2 = S.p(2, 0.6);
      E.txt(c, 'ROUND AFTER ROUND, EACH WITH FRESH KEY MATERIAL', 960, 720, { size: 20, w: 800, col: C.gold, al: 'center', ls: 3, a: a2 });
      for (let i = 0; i < 10; i++) {
        const p = back(clamp((t - S.b(2) - 0.2 - i * 0.18) / 0.5));
        const x = 300 + i * 136;
        const pulse = 0.5 + 0.5 * Math.sin(t * 4 - i * 0.7);
        cell(c, x, 770, 104, 70, 'R' + (i + 1), C.gold, a2 * clamp(p), { size: 22, glow: pulse * 0.6 });
        if (i < 9) E.arrow(c, [[x + 106, 805], [x + 134, 805]], clamp(p), { col: C.gold, lw: 2, a: a2 });
      }
    },
  };

  // ================================================================ THE AES STATE
  SC.state = {
    head: 'AES works on a {4 × 4} state of bytes',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.7);
      const GX = 760, GY = 330, CS = 100;
      // the input as a byte string
      const p1 = S.p(1, 0.6);
      const fill = clamp((t - S.w(1, 'column by column')) / 3.2) * 16;
      E.txt(c, 'FIPS 197 TEST PLAINTEXT', 960, 222, { size: 18, w: 800, col: C.dim, al: 'center', ls: 3, a: p1 });
      PT.forEach((b, i) => {
        const x = 260 + i * 88;
        const used = fill > i + 0.5;
        cell(c, x, 240, 80, 50, b, used ? C.dim : C.orange, p1 * (used ? 0.5 : 1), { size: 20 });
      });
      // the grid
      for (let r = 0; r < 4; r++) E.txt(c, 'row ' + r, GX - 22, GY + r * CS + CS / 2, { size: 18, w: 700, col: C.dim, al: 'right', a: a0 });
      for (let q = 0; q < 4; q++) E.txt(c, 'col ' + q, GX + q * CS + CS / 2, GY + 4 * CS + 26, { size: 18, w: 700, col: C.dim, al: 'center', a: a0 });
      grid(c, GX, GY, CS, null, C.orange, a0 * 0.5);
      grid(c, GX, GY, CS, PT, C.orange, a0, { reveal: fill, size: 28 });
      // the filling path (down each column)
      if (fill > 0 && fill < 16) {
        const i = Math.floor(fill), r = i % 4, q = Math.floor(i / 4);
        E.dot(c, GX + q * CS + CS / 2, GY + r * CS + CS / 2, 9, C.gold, 1, true);
      }
      E.chip(c, 960, 840, '16 bytes = 128 bits = one block', { col: C.orange, size: 22, glow: false, hollow: true, a: S.pw(0, 'one sixteen-byte block', 0.6) * (1 - S.p(2, 0.5)) });
      // round key 0 and the four steps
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

  // ================================================================ ONE ROUND
  const COLS = [C.cyan, C.orange, C.pink, C.violet];
  SC.round = {
    head: 'One AES round: {four} steps',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 4);
      const a0 = S.at(0, 0.6);
      const GX = 760, GY = 300, CS = 110;
      // the step list
      const steps = [['SubBytes', 'confusion'], ['ShiftRows', 'spread across columns'], ['MixColumns', 'diffusion in a column'], ['AddRoundKey', 'bring in the key']];
      steps.forEach((s, i) => {
        const on = t >= S.b(i);
        const hot = k === i;
        const y = 300 + i * 120;
        E.panel(c, 90, y, 460, 96, { tint: hot ? C.orange : C.dim, glow: hot ? C.orange : null, glowA: 0.5, a: a0 * (on ? (hot ? 1 : 0.6) : 0.3), r: 16 });
        E.txt(c, (i + 1) + '. ' + s[0], 120, y + 36, { size: 27, w: 800, col: hot ? C.orange : C.ink, a: a0 * (on ? 1 : 0.4) });
        E.txt(c, s[1], 120, y + 72, { size: 20, w: 600, col: C.dim, a: a0 * (on ? 1 : 0.4) });
      });
      // the state: cells are coloured by their ORIGINAL column, so mixing is visible
      const sub = S.p(0, 1.2, S.w(0, 'replaced') - S.b(0));
      const shift = ease.inOut(clamp((t - S.w(1, 'row one')) / 2.4));
      const mixP = S.p(2, 0.8, 0.6);
      const keyP = S.p(3, 0.6);
      for (let r = 0; r < 4; r++) for (let q = 0; q < 4; q++) {
        // ShiftRows: row r moves left by r places, wrapping around
        let x = q - r * shift;
        if (x < -0.5) x += 4;
        const wrapA = shift > 0 && shift < 1 && r > 0 ? clamp(Math.min(x + 0.5, 3.5 - x) * 3) : 1;
        const nowCol = Math.round(x) % 4;
        let col = COLS[q];
        if (mixP > 0) col = mixc(col, C.faint, mixP * 0.7);
        const sweep = clamp(sub * 1.6 - (q * 4 + r) / 16 * 0.6);
        const name = 'p' + (q * 4 + r);
        const lab = sweep > 0.5 ? 'S(' + name + ')' : name;
        const px = GX + x * CS, py = GY + r * CS;
        cell(c, px + 4, py + 4, CS - 8, CS - 8, lab, col, a0 * wrapA, { size: lab.length > 4 ? 22 : 26, glow: (sweep > 0 && sweep < 1 ? 1 : 0) + (k === 3 ? keyP * 0.8 * (0.5 + 0.5 * Math.sin(t * 5 + q + r)) : 0) });
        void nowCol;
      }
      // the S-box lookup
      const pS = S.pw(0, 'the S-box', 0.6, 0, back) * (1 - S.p(1, 0.5));
      E.node(c, 1320, 320, 300, 120, 'S-box', { col: C.gold, sub: '256-entry table', a: clamp(pS) });
      E.chip(c, 1470, 490, 'S(53) = ed', { col: C.gold, size: 22, mono: true, a: clamp(pS) });
      // ShiftRows labels
      const pR = S.p(1, 0.5) * (1 - S.p(2, 0.5));
      ['stays', '← 1', '← 2', '← 3'].forEach((s, r) => E.txt(c, s, GX + 4 * CS + 30, GY + r * CS + CS / 2, { size: 24, w: 800, col: C.orange, a: pR }));
      // MixColumns: one column at a time
      const pM = S.p(2, 0.5) * (1 - S.p(3, 0.5));
      if (pM > 0) {
        const q = Math.floor(((t - S.b(2)) / 1.2) % 4);
        c.save(); c.globalAlpha *= pM; c.strokeStyle = C.gold; c.lineWidth = 4; c.shadowColor = C.gold; c.shadowBlur = 18;
        E.rr(c, GX + q * CS, GY, CS, 4 * CS, 14); c.stroke(); c.restore();
        for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if (i !== j) {
          const cx = GX + q * CS + CS - 6;
          E.arrow(c, [[cx, GY + i * CS + CS / 2], [cx + 40, GY + (i + j) / 2 * CS + CS / 2], [cx, GY + j * CS + CS / 2]], 1, { col: C.gold, lw: 1.2, head: false, a: pM * 0.35 });
        }
        E.chip(c, 1640, 360, 'each byte = mix of all 4', { col: C.gold, size: 22, a: pM, w: 330 });
      }
      // AddRoundKey
      xor(c, GX + 4 * CS + 50, GY + 2 * CS, 22, C.gold, keyP);
      E.node(c, GX + 4 * CS + 100, GY + 2 * CS - 60, 250, 120, 'round key', { col: C.gold, sub: '16 bytes', a: keyP });
      E.chip(c, 1110, 810, 'after 2 rounds: every byte depends on every input byte', { col: C.orange, size: 24, glow: true, a: S.pw(3, 'After two rounds', 0.6) });
    },
  };

  // ================================================================ S-BOX AND XTIME
  function bits(c, x, y, v, n, col, a, o = {}) {
    for (let i = 0; i < n; i++) {
      const b = (v >> (n - 1 - i)) & 1;
      const hot = o.hot === i;
      cell(c, x + i * 50, y, 44, 50, String(b), hot ? C.red : col, a, { size: 24, glow: hot ? 1 : 0 });
    }
  }
  SC.sbox = {
    head: 'Byte maths in {GF(2⁸)}: xtime and the S-box',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 5);
      const a0 = S.at(0, 0.6);
      E.panel(c, 90, 215, 860, 670, { tint: C.orange, a: a0, r: 22 });
      // adding is XOR
      const pA = S.pw(0, 'just ex-or', 0.6);
      E.txt(c, 'ADD = XOR', 130, 260, { size: 22, w: 800, col: C.orange, ls: 3, a: a0 });
      E.rich(c, [['57 ⊕ 83 = ', C.ink, 700], ['d4', C.gold, 800]], 420, 260, { size: 28, a: pA });
      // xtime
      const p1 = S.p(1, 0.6);
      E.txt(c, 'xtime(x) = x × 2', 130, 330, { size: 24, w: 800, col: C.orange, a: p1 });
      E.txt(c, 'shift left; if a bit fell off, XOR 1b', 130, 368, { size: 22, w: 600, col: C.dim, a: p1 });
      const e1 = S.pw(2, 'Hex five seven', 0.6);
      const e1s = S.pw(2, 'is A E', 0.6);
      E.txt(c, '57', 130, 440, { size: 22, w: 800, mono: true, col: C.dim, a: e1 });
      bits(c, 200, 415, 0x57, 8, C.cyan, e1);
      E.txt(c, '× 2', 130, 505, { size: 22, w: 800, col: C.dim, a: e1s });
      bits(c, 200, 480, 0xae, 8, C.cyan, e1s);
      E.txt(c, '= ae', 620, 505, { size: 26, w: 800, mono: true, col: C.gold, a: e1s });
      const e2 = S.pw(2, 'overflows', 0.6);
      const e2x = S.pw(2, 'ex-or one B', 0.6);
      const e2r = S.pw(2, 'get four seven', 0.6);
      E.txt(c, 'ae × 2', 130, 590, { size: 22, w: 800, col: C.dim, a: e2 });
      cell(c, 200 - 50, 615, 44, 50, '1', C.red, e2 * (1 - 0.7 * e2x), { size: 24, glow: 1 });
      bits(c, 200, 615, 0x5c, 8, C.cyan, e2);
      E.txt(c, '⊕ 1b', 130, 705, { size: 22, w: 800, col: C.gold, a: e2x });
      bits(c, 200, 680, 0x1b, 8, C.gold, e2x);
      E.txt(c, '= 47', 620, 775, { size: 26, w: 800, mono: true, col: C.gold, a: e2r });
      bits(c, 200, 750, 0x47, 8, C.mint, e2r);
      E.txt(c, 'bit fell off', 128, 640, { size: 16, w: 700, col: C.red, a: e2 * (1 - e2x) });
      // MixColumns needs ×1, ×2, ×3
      const p3 = S.p(3, 0.6);
      const a3 = p3 * (k === 4 ? 0.55 : 1);
      E.panel(c, 990, 215, 840, 300, { tint: C.gold, a: a3, r: 22 });
      E.txt(c, 'MIXCOLUMNS MATRIX', 1030, 258, { size: 20, w: 800, col: C.gold, ls: 3, a: a3 });
      const M = [[2, 3, 1, 1], [1, 2, 3, 1], [1, 1, 2, 3], [3, 1, 1, 2]];
      M.forEach((row, i) => row.forEach((v, j) => cell(c, 1040 + j * 62, 285 + i * 54, 54, 48, String(v), v === 1 ? C.dim : v === 2 ? C.cyan : C.pink, a3, { size: 24 })));
      E.txt(c, '× 2 = xtime(x)', 1340, 340, { size: 24, w: 700, mono: true, col: C.cyan, a: a3 });
      E.txt(c, '× 3 = xtime(x) ⊕ x', 1340, 400, { size: 24, w: 700, mono: true, col: C.pink, a: a3 });
      E.txt(c, '× 1 = x', 1340, 460, { size: 24, w: 700, mono: true, col: C.dim, a: a3 });
      // the S-box as a 16 × 16 heat map
      const p4 = S.p(4, 0.6);
      E.panel(c, 990, 540, 840, 345, { tint: C.orange, a: p4, r: 22 });
      E.txt(c, 'THE S-BOX', 1030, 580, { size: 20, w: 800, col: C.orange, ls: 3, a: p4 });
      E.txt(c, 'inverse in GF(2⁸),', 1030, 625, { size: 21, w: 600, col: C.dim, a: p4 });
      E.txt(c, 'then a fixed bit mix', 1030, 655, { size: 21, w: 600, col: C.dim, a: p4 });
      const nl = S.pw(4, 'very non-linear', 0.6);
      E.chip(c, 1150, 730, 'very non-linear', { col: C.orange, size: 22, a: nl, w: 230 });
      E.chip(c, 1150, 800, 'S(00) = 63', { col: C.gold, size: 21, mono: true, hollow: true, glow: false, a: p4 });
      E.chip(c, 1150, 850, 'S(53) = ed', { col: C.gold, size: 21, mono: true, hollow: true, glow: false, a: p4 });
      const HX0 = 1300, HY0 = 560, HS = 19.5;
      for (let i = 0; i < 256; i++) {
        const shown = clamp((t - S.b(4) - i * 0.006) / 0.3);
        if (shown <= 0) continue;
        const v = SBOX[i];
        const hot = i === 0x53 || i === 0;
        c.save(); c.globalAlpha *= p4 * shown;
        c.fillStyle = hot ? C.gold : mixc(C.bg0, mixc(C.violet, C.orange, v / 255), 0.35 + 0.65 * (v / 255));
        c.fillRect(HX0 + (i % 16) * HS, HY0 + Math.floor(i / 16) * HS, HS - 2, HS - 2);
        c.restore();
      }
    },
  };

  // ================================================================ ROUND ONE BY THE NUMBERS
  SC.worked = {
    head: 'Round one, with {FIPS 197}\'s own numbers',
    draw(c, S) {
      const t = S.t;
      const CS = 64, GY = 360;
      const X = [112, 472, 832, 1192, 1552];
      const p0 = S.at(0, 0.6), pk = S.pw(0, 'The key is', 0.6);
      const p1 = S.p(1, 0.6), p2 = S.p(2, 0.6), p3 = S.p(3, 0.6);
      label(c, 'PLAINTEXT', X[0] + 128, GY - 34, C.orange, p0, 20);
      grid(c, X[0], GY, CS, PT, C.orange, p0);
      xor(c, X[0] + 256 + 52, GY + 128, 18, C.gold, pk);
      label(c, 'KEY = ROUND KEY 0', X[1] + 128, GY - 34, C.gold, pk, 20);
      grid(c, X[1], GY, CS, KEY, C.gold, pk);
      E.txt(c, '=', X[1] + 256 + 52, GY + 128, { size: 40, w: 800, col: C.dim, al: 'center', a: p1 });
      label(c, 'START', X[2] + 128, GY - 34, C.cyan, p1, 20);
      grid(c, X[2], GY, CS, START, C.cyan, p1, { reveal: clamp((t - S.b(1)) / 2) * 16, hot: S.f(1) > 0 && t < S.b(2) ? [0, 1, 2] : [] });
      E.arrow(c, [[X[2] + 262, GY + 128], [X[3] - 8, GY + 128]], p2, { col: C.orange, lw: 3, a: p2 });
      label(c, 'SUBBYTES', X[3] + 128, GY - 34, C.orange, p2, 20);
      const hot2 = [];
      if (t >= S.w(2, 'six three') && t < S.b(3)) hot2.push(0);
      if (t >= S.w(2, 'C A appears') && t < S.b(3)) hot2.push(1);
      grid(c, X[3], GY, CS, SUB, C.orange, p2, { reveal: clamp((t - S.b(2)) / 1.5) * 16, hot: hot2 });
      E.arrow(c, [[X[3] + 262, GY + 128], [X[4] - 8, GY + 128]], p3, { col: C.pink, lw: 3, a: p3 });
      label(c, 'SHIFTROWS', X[4] + 128, GY - 34, C.pink, p3, 20);
      grid(c, X[4], GY, CS, SROW, C.pink, p3, { reveal: clamp((t - S.b(3)) / 1.5) * 16 });
      // a check mark: these are FIPS 197's printed values
      const pf = S.pw(2, 'exactly the values', 0.6, 0, back);
      E.chip(c, X[3] + 128, GY + 300, 'matches FIPS 197 round[1].s_box', { col: C.mint, size: 19, a: clamp(pf), s: 0.8 + 0.2 * pf, w: 340 });
      // nine more rounds, then the ciphertext
      const pc = S.pw(3, 'Nine more rounds', 0.6);
      E.panel(c, 260, 720, 1400, 120, { tint: C.mint, glow: C.mint, glowA: 0.5 * pc, a: pc, r: 22 });
      E.txt(c, '+ 9 more rounds →', 300, 780, { size: 26, w: 800, col: C.dim, a: pc });
      const shown = Math.floor(clamp((t - S.w(3, 'the ciphertext is')) / 1.6) * 32);
      E.txt(c, CT.slice(0, shown), 590, 780, { size: 34, w: 800, mono: true, col: C.mint, a: pc });
      E.check(c, 1610, 780, 34, C.mint, clamp((shown - 31) / 1), pc);
    },
  };

  // ================================================================ ROUNDS AND THE KEY SCHEDULE
  SC.schedule = {
    head: 'How many rounds, and where the {round keys} come from',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 4);
      const a0 = S.at(0, 0.6) * (k >= 2 ? 0.55 : 1);
      const rows = [['AES-128', 10, 'ten rounds'], ['AES-192', 12, 'runs twelve'], ['AES-256', 14, 'fourteen']];
      rows.forEach((r, i) => {
        const p = S.pw(0, r[2], 0.6);
        const y = 230 + i * 66;
        E.txt(c, r[0], 110, y + 26, { size: 26, w: 800, col: C.orange, a: a0 * p });
        for (let j = 0; j < r[1]; j++) {
          const q = clamp((t - S.w(0, r[2]) - j * 0.06) / 0.3);
          const last = j === r[1] - 1;
          const skip = S.pw(0, 'skips Mix Columns', 0.5);
          cell(c, 290 + j * 82, y, 72, 52, last && skip > 0.5 ? 'no M' : 'R' + (j + 1), last && skip > 0 ? mixc(C.orange, C.pink, skip) : C.orange, a0 * q, { size: last && skip > 0.5 ? 17 : 19, glow: last ? skip : 0 });
        }
        E.txt(c, r[1] + ' rounds', 1500, y + 26, { size: 26, w: 800, col: C.ink, a: a0 * p });
        E.txt(c, (r[1] + 1) + ' round keys', 1680, y + 26, { size: 22, w: 600, col: C.gold, a: a0 * S.p(1, 0.6) * (i === 0 ? 1 : 0.6) });
      });
      // the key schedule for AES-128: words w0..w7
      const p1 = S.p(1, 0.6);
      E.panel(c, 90, 450, 1740, 440, { tint: C.gold, a: p1, r: 22 });
      E.txt(c, 'AES-128 KEY SCHEDULE (FIPS 197 EXAMPLE KEY)', 130, 490, { size: 20, w: 800, col: C.gold, ls: 3, a: p1 });
      const W = ['00010203', '04050607', '08090a0b', '0c0d0e0f', 'd6aa74fd', 'd2af72fa', 'daa678f1', 'd6ab76fe'];
      const WX = (i) => 150 + i * 205;
      const p2 = S.p(2, 0.6), p3 = S.p(3, 0.6);
      W.forEach((w, i) => {
        let a = p1;
        if (i === 4) a = p3 > 0 ? clamp((t - S.w(3, 'round constant')) / 0.6) : 0;
        if (i === 5) a = clamp((t - S.w(2, 'the previous word')) / 0.6);
        if (i >= 6) a = p3 > 0 ? clamp((t - S.w(3, 'round constant')) / 0.6 - 0.5 - (i - 6) * 0.4) : 0;
        const hot = (k === 2 && (i === 1 || i === 4 || i === 5)) || (k === 3 && (i === 0 || i === 3 || i === 4));
        cell(c, WX(i), 530, 185, 64, w, i < 4 ? C.orange : C.gold, a, { size: 22, glow: hot ? 0.8 : 0 });
        E.txt(c, 'w' + i, WX(i) + 92, 620, { size: 20, w: 700, col: C.dim, al: 'center', a: p1 });
      });
      E.txt(c, 'the key = round key 0', WX(0) + 395, 660, { size: 20, w: 600, col: C.orange, al: 'center', a: p1 });
      E.txt(c, 'round key 1', WX(4) + 395, 660, { size: 20, w: 600, col: C.gold, al: 'center', a: p1 });
      // w5 = w1 ⊕ w4
      const pe = S.pw(2, 'the word four back', 0.6);
      E.chip(c, 960, 720, 'w5 = w1 ⊕ w4   (the word 4 back ⊕ the previous word)', { col: C.gold, size: 22, mono: true, a: pe * (1 - p3) });
      // w4 = w0 ⊕ g(w3)
      const steps = [['RotWord', '0d0e0f0c', 'rotated'], ['SubWord', 'd7ab76fe', 'S-box'], ['⊕ Rcon 01', 'd6ab76fe', 'round constant']];
      steps.forEach((s, i) => {
        const p = S.pw(3, s[2], 0.5, 0, back);
        const x = 160 + i * 380;
        cell(c, x, 700, 340, 80, '', C.pink, clamp(p), { fillA: 0.1 });
        E.txt(c, s[0], x + 20, 726, { size: 20, w: 800, col: C.ink, a: clamp(p) });
        E.txt(c, s[1], x + 20, 760, { size: 24, w: 700, mono: true, col: C.pink, a: clamp(p) });
        if (i < 2) E.arrow(c, [[x + 345, 740], [x + 375, 740]], clamp(p), { col: C.pink, lw: 2, a: clamp(p) });
      });
      const pr = S.pw(3, 'round constant', 0.6);
      E.txt(c, 'w4 = w0 ⊕ that', 1330, 726, { size: 22, w: 700, mono: true, col: C.gold, a: pr });
      E.txt(c, 'Rcon: 01 02 04 08 10 20 …', 1330, 762, { size: 22, w: 700, mono: true, col: C.dim, a: pr });
      E.txt(c, 'each = xtime(previous)', 1330, 830, { size: 20, w: 600, col: C.dim, a: pr });
    },
  };

  // ================================================================ AES-NI AND CACHE TIMING
  SC.hardware = {
    head: 'AES in {hardware}, and why table-based software leaks',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 4);
      const a0 = S.at(0, 0.6) * (k >= 2 ? 0.55 : 1);
      // left: the CPU instruction
      E.panel(c, 90, 220, 800, 650, { tint: C.gold, a: a0, r: 22 });
      E.txt(c, 'WITH AES INSTRUCTIONS', 130, 262, { size: 20, w: 800, col: C.gold, ls: 3, a: a0 });
      // a chip
      c.save(); c.globalAlpha *= a0; c.strokeStyle = rgba(C.gold, 0.7); c.lineWidth = 3;
      for (let i = 0; i < 6; i++) {
        c.beginPath(); c.moveTo(370 + i * 30, 310); c.lineTo(370 + i * 30, 330); c.moveTo(370 + i * 30, 510); c.lineTo(370 + i * 30, 530); c.stroke();
        c.beginPath(); c.moveTo(320, 360 + i * 24); c.lineTo(340, 360 + i * 24); c.moveTo(560, 360 + i * 24); c.lineTo(580, 360 + i * 24); c.stroke();
      }
      c.restore();
      E.panel(c, 340, 330, 220, 180, { tint: C.gold, glow: C.gold, glowA: 0.4 + 0.3 * Math.sin(t * 3), a: a0, r: 14 });
      E.txt(c, 'CPU', 450, 400, { size: 30, w: 800, col: C.gold, al: 'center', a: a0 });
      E.txt(c, 'AESENC', 450, 450, { size: 22, w: 800, mono: true, col: C.ink, al: 'center', a: a0 });
      E.chip(c, 450, 580, 'x86: AES-NI  ·  ARM: crypto extensions', { col: C.gold, size: 20, glow: false, hollow: true, a: a0 * S.pw(0, 'crypto extensions', 0.5) });
      const p0 = S.pw(0, 'One instruction', 0.6);
      for (let i = 0; i < 10; i++) {
        const on = ((t - S.w(0, 'One instruction')) * 4) % 12 > i;
        cell(c, 140 + i * 72, 640, 62, 52, 'R' + (i + 1), C.gold, a0 * p0, { size: 18, glow: on ? 0.8 : 0, fillA: on ? 0.4 : 0.12 });
      }
      E.txt(c, '1 instruction = 1 whole round (2 on ARM)', 490, 730, { size: 22, w: 700, col: C.ink, al: 'center', a: a0 * p0 });
      const p1 = S.p(1, 0.6);
      E.chip(c, 330, 805, 'very fast', { col: C.mint, size: 22, a: a0 * p1, w: 200 });
      E.chip(c, 640, 805, 'constant-time', { col: C.mint, size: 22, a: a0 * S.pw(1, 'constant-time', 0.5), w: 240 });

      // right: table lookups and the cache
      const p2 = S.p(2, 0.6);
      E.panel(c, 930, 220, 900, 650, { tint: C.pink, a: p2, r: 22 });
      E.txt(c, 'SOFTWARE AES WITH LOOKUP TABLES', 970, 262, { size: 20, w: 800, col: C.pink, ls: 3, a: p2 });
      E.chip(c, 1125, 330, 'index = key ⊕ data byte', { col: C.pink, size: 19, mono: true, a: p2, w: 370 });
      // the table as cache lines
      const lines = 10;
      const idx = Math.floor((t - S.b(2)) / 0.9) % lines;
      for (let i = 0; i < lines; i++) {
        const cached = rnd(i, 61) < 0.45;
        const hit = i === (idx * 7 + 3) % lines && p2 > 0;
        cell(c, 1340, 300 + i * 46, 220, 38, cached ? 'cached' : 'in memory', cached ? C.mint : C.dim, p2, { size: 16, glow: hit ? 1 : 0, fillA: hit ? 0.45 : 0.14 });
      }
      E.txt(c, 'TABLE', 1450, 290, { size: 16, w: 800, col: C.dim, al: 'center', ls: 2, a: p2 });
      const tgt = (idx * 7 + 3) % lines;
      E.arrow(c, [[1270, 330], [1300, 330], [1300, 319 + tgt * 46], [1336, 319 + tgt * 46]], p2, { col: C.pink, lw: 2.5, a: p2 });
      // the timings
      const p3 = S.p(3, 0.6);
      E.emoji(c, '⏱️', 1020, 470, 44, p3);
      E.txt(c, 'attacker times', 1060, 460, { size: 20, w: 700, col: C.ink, a: p3 });
      E.txt(c, 'many encryptions', 1060, 488, { size: 20, w: 700, col: C.ink, a: p3 });
      const ph = S.pw(3, 'is fast', 0.6), pm = S.pw(3, 'is slow', 0.6);
      E.txt(c, 'hit', 990, 560, { size: 20, w: 700, col: C.mint, a: p3 * ph });
      c.save(); c.globalAlpha *= p3 * ph; c.fillStyle = rgba(C.mint, 0.7); c.fillRect(1050, 548, 70 * ph, 24); c.restore();
      E.txt(c, 'miss', 990, 610, { size: 20, w: 700, col: C.red, a: p3 * pm });
      c.save(); c.globalAlpha *= p3 * pm; c.fillStyle = rgba(C.red, 0.7); c.fillRect(1050, 598, 230 * pm, 24); c.restore();
      const pr = S.pw(3, 'the timings', 0.6, 0, back);
      E.chip(c, 1380, 790, 'table-based software AES can leak the key through cache timing', { col: C.red, size: 21, a: clamp(pr), s: 0.85 + 0.15 * pr, w: 820 });
    },
  };

  // ================================================================ THE CHACHA20 STATE
  SC.chstate = {
    head: 'The ChaCha20 state: {16 words} of 32 bits',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const GX = 140, GY = 250, CW = 250, CH = 104;
      const CONST = ['61707865', '3320646e', '79622d32', '6b206574'];
      const ASCII = ['"expa"', '"nd 3"', '"2-by"', '"te k"'];
      const p1 = S.p(1, 0.6), p2 = S.p(2, 0.6), pc = S.pw(2, 'block counter', 0.6), pn = S.pw(2, 'nonce', 0.6);
      const p3 = S.p(3, 0.6);
      const counter = t > S.w(3, 'goes up by one') + 0.8 ? 2 : 1;
      for (let r = 0; r < 4; r++) for (let q = 0; q < 4; q++) {
        const i = r * 4 + q;
        let col = C.dim, lab = '', a = a0 * 0.6, sub = '';
        if (r === 0 && p1 > 0) { col = C.cyan; lab = CONST[q]; sub = ASCII[q]; a = a0 * p1; }
        if ((r === 1 || r === 2) && p2 > 0) { col = C.orange; lab = 'key ' + (i - 4); a = a0 * p2; }
        if (i === 12 && pc > 0) { col = C.gold; lab = h8(counter); sub = 'counter'; a = a0 * pc; }
        if (i > 12 && pn > 0) { col = C.violet; lab = 'nonce ' + (i - 13); a = a0 * pn; }
        cell(c, GX + q * CW + 5, GY + r * CH + 5, CW - 10, CH - 10, '', col, Math.max(a, a0 * 0.4), { glow: i === 12 && t > S.w(3, 'goes up by one') ? 0.8 : 0 });
        E.txt(c, lab, GX + q * CW + CW / 2, GY + r * CH + (sub ? 44 : 54), { size: 24, w: 700, mono: true, al: 'center', a });
        if (sub) E.txt(c, sub, GX + q * CW + CW / 2, GY + r * CH + 76, { size: 18, w: 600, col: C.dim, al: 'center', a });
      }
      E.txt(c, '4 × 4 words × 32 bits = 64 bytes', GX + 500, GY + 4 * CH + 40, { size: 24, w: 700, col: C.pink, al: 'center', a: S.pw(0, 'sixty-four bytes', 0.6) });
      // the block function
      const X = 1320;
      const steps = [['copy the state', 'Twenty rounds', C.pink], ['20 rounds', 'scramble a copy', C.pink], ['+ original state', 'added back', C.gold], ['64-byte keystream', 'keystream', C.mint], ['⊕ data', 'keystream', C.mint]];
      steps.forEach((s, i) => {
        const p = p3 > 0 ? clamp((t - S.w(3, s[1]) - (i === 4 ? 0.8 : 0)) / 0.5) : 0;
        const y = 250 + i * 110;
        cell(c, X, y, 460, 80, s[0], s[2], p, { size: 24, mono: false, w: 800, glow: i === 3 ? 0.6 : 0 });
        if (i < 4) E.arrow(c, [[X + 230, y + 82], [X + 230, y + 108]], p, { col: s[2], lw: 2.5, a: p });
      });
      E.arrow(c, [[GX + 1000 + 10, GY + 200], [X - 10, 290]], p3, { col: C.pink, lw: 2.5, a: p3 });
      E.chip(c, GX + 500, 860, 'next block: counter + 1', { col: C.gold, size: 22, a: S.pw(3, 'goes up by one', 0.6), w: 330 });
    },
  };

  // ================================================================ THE QUARTER-ROUND
  const QCODE = [
    'a += b;  d ^= a;  d = rotl(d, 16);',
    'c += d;  b ^= c;  b = rotl(b, 12);',
    'a += b;  d ^= a;  d = rotl(d, 8);',
    'c += d;  b ^= c;  b = rotl(b, 7);',
  ];
  SC.quarter = {
    head: 'The {quarter-round}: add, rotate, XOR',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      // the step counter runs through beats 1 and 2
      const t0 = S.w(1, 'A plus equals B'), t1 = S.e(2) - 1;
      const step = t < t0 ? 0 : Math.min(12, Math.floor(((t - t0) / (t1 - t0)) * 12) + 1);
      const st = QR_STATES[step];
      const last = step > 0 ? QR_OPS[step - 1] : null;
      for (let i = 0; i < 4; i++) {
        const y = 250 + i * 110;
        const dst = last && last[0] === i, src = last && last[2] === i && last[1] !== 'r';
        E.txt(c, NAMES[i], 140, y + 44, { size: 40, w: 800, col: C.pink, al: 'center', a: a0 });
        cell(c, 190, y, 420, 88, h8(st[i]), dst ? C.pink : src ? C.cyan : C.dim, a0, { size: 38, glow: dst ? 1 : src ? 0.4 : 0 });
        if (step === 12 && t > S.w(3, 'gives a test')) E.check(c, 660, y + 44, 30, C.mint, S.pw(3, 'must give', 0.5, i * 0.2), a0);
      }
      E.txt(c, step === 0 ? 'RFC 8439 §2.1.1 input' : step === 12 ? 'after the quarter-round' : 'step ' + step + ' of 12:  ' + opText(last), 400, 712, { size: 24, w: 700, col: step === 12 ? C.mint : C.ink, al: 'center', mono: step > 0 && step < 12, a: a0 * (t >= t0 || step === 0 ? 1 : 0) });
      // the code
      const pc = S.pw(1, 'A plus equals B', 0.6);
      const hl = {};
      if (step > 0 && step <= 12) hl[Math.floor((step - 1) / 3)] = C.pink;
      E.codeCard(c, QCODE, 760, 240, 1060, { size: 26, title: 'QR(a, b, c, d)  ·  RFC 8439', hl, hlW: 1020, col: S.col, glow: true, a: pc });
      // ARX chips
      const ops = [['Add', 'add', C.cyan, 'non-linear (carries)', 'Addition with carries'], ['Rotate', 'rotate', C.orange, 'spreads bits', 'Rotations'], ['XOR', 'ex-or. A R X', C.violet, 'spreads bits', 'spread the bits']];
      ops.forEach((o, i) => {
        const p = S.pw(0, o[1], 0.5, 0, back);
        const x = 960 + i * 300;
        E.chip(c, x, 560, o[0], { col: o[2], size: 28, a: clamp(p), s: 0.8 + 0.2 * p, w: 220 });
        E.txt(c, o[3], x, 618, { size: 20, w: 600, col: C.dim, al: 'center', a: S.pw(2, o[4], 0.5) });
      });
      E.txt(c, '32-bit words · + wraps mod 2³² · rotl = Integer.rotateLeft', 1260, 690, { size: 20, w: 600, col: C.dim, al: 'center', a: S.pw(2, 'Addition with carries', 0.5) });
      const pr = S.pw(3, 'must give', 0.6, 0, back);
      E.chip(c, 1260, 800, 'ea2a92f4  cb1cf8ce  4581472e  5881c4bb  ✓ RFC 8439', { col: C.mint, size: 24, mono: true, a: clamp(pr), s: 0.85 + 0.15 * pr, w: 900 });
    },
  };

  // ================================================================ TWENTY ROUNDS, AND WHY IT'S FAST
  const DIAG = [[0, 5, 10, 15], [1, 6, 11, 12], [2, 7, 8, 13], [3, 4, 9, 14]];
  SC.double = {
    head: '{20 rounds}, and why ChaCha20 is fast everywhere',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const GX = 140, GY = 270, CS = 100;
      // which group is being processed
      const P = 0.7;
      const u = Math.max(0, t - 0.4) / P;
      const g = Math.floor(u) % 8;
      const isDiag = g >= 4, which = g % 4;
      const set = isDiag ? DIAG[which] : [which, which + 4, which + 8, which + 12];
      for (let i = 0; i < 16; i++) {
        const r = Math.floor(i / 4), q = i % 4;
        const on = set.includes(i);
        cell(c, GX + q * CS + 5, GY + r * CS + 5, CS - 10, CS - 10, String(i), on ? (isDiag ? C.violet : C.pink) : C.dim, a0, { size: 24, glow: on ? 0.8 : 0, fillA: on ? 0.4 : 0.12 });
      }
      E.chip(c, GX + 200, GY + 440, isDiag ? 'diagonal round' : 'column round', { col: isDiag ? C.violet : C.pink, size: 24, a: a0, w: 280 });
      const qa = a0 * (1 - S.p(2, 0.5));
      E.txt(c, 'QR(' + set.join(', ') + ')', 1200, 470, { size: 46, w: 800, mono: true, col: isDiag ? C.violet : C.pink, al: 'center', a: qa });
      E.txt(c, 'one quarter-round on these 4 words', 1200, 530, { size: 22, w: 600, col: C.dim, al: 'center', a: qa });
      const p1 = S.p(1, 0.6);
      const dr = clamp(Math.floor((t - S.b(1)) / 0.35) + 1, 0, 10);
      E.txt(c, 'double round × ' + dr, GX + 200, GY + 520, { size: 30, w: 800, col: C.ink, al: 'center', a: p1 });
      E.txt(c, '= 20 rounds', GX + 200, GY + 565, { size: 30, w: 800, col: C.pink, al: 'center', a: p1 * clamp(dr - 9) });
      // cheap operations
      const p2 = S.p(2, 0.6);
      [['cheap on every CPU', 'cheap on every'], ['no tables', 'no tables'], ['naturally constant-time', 'constant-time']].forEach((s, i) => {
        const p = S.pw(2, s[1], 0.5, 0, back);
        E.chip(c, 780 + i * 360 + 140, 280, s[0], { col: C.mint, size: 22, a: clamp(p) * p2, s: 0.8 + 0.2 * p, w: 330 });
      });
      // speed comparison (illustrative)
      const p3 = S.p(3, 0.6);
      E.panel(c, 700, 360, 1130, 520, { tint: C.pink, a: p3, r: 22 });
      E.txt(c, 'RELATIVE SPEED (ILLUSTRATIVE)', 740, 400, { size: 20, w: 800, col: C.pink, ls: 3, a: p3 });
      const groups = [['With AES hardware', [['AES', 0.95, C.orange], ['ChaCha20', 0.6, C.pink]], 'with A E S hardware'],
        ['Without it (many phones, older chips)', [['AES', 0.3, C.orange], ['ChaCha20', 0.6, C.pink]], 'Without it']];
      groups.forEach((gr, gi) => {
        const pg = S.pw(3, gr[2], 0.8);
        const y = 450 + gi * 210;
        E.txt(c, gr[0], 740, y + 6, { size: 22, w: 700, col: C.ink, a: p3 * pg });
        gr[1].forEach((b, bi) => {
          const by = y + 40 + bi * 60;
          E.txt(c, b[0], 740, by + 18, { size: 20, w: 700, col: b[2], a: p3 * pg });
          c.save(); c.globalAlpha *= p3 * pg; c.fillStyle = rgba(b[2], 0.6);
          E.rr(c, 880, by, 820 * b[1] * ease.out(pg), 36, 8); c.fill(); c.restore();
        });
        if (gi === 1) E.txt(c, 'table AES also leaks timing', 880 + 820 * 0.3 + 20, y + 58, { size: 18, w: 700, col: C.red, a: p3 * pg });
      });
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
      const k = cur(S, 3);
      const hl = {};
      const ranges = [[0, 3], [5, 7], [9, 9]];
      for (let i = ranges[k][0]; i <= ranges[k][1]; i++) if (JCODE[i]) hl[i] = S.col;
      E.codeCard(c, JCODE, 90, 230, 1180, { size: 21, title: 'ToyAes.java (main)', hl, hlW: 1140, col: S.col, glow: true, a: a0 });
      const p1 = S.pw(1, 'one raw block', 0.6, 0, back);
      E.chip(c, 680, 720, 'ECB only for a single test block, never for data (Lecture 5)', { col: C.orange, size: 21, a: clamp(p1), s: 0.85 + 0.15 * p1, w: 780 });
      // the output
      const p2 = S.p(2, 0.6);
      E.panel(c, 1320, 230, 510, 460, { tint: C.mint, glow: C.mint, glowA: 0.4 * p2, a: p2, r: 22 });
      E.txt(c, 'OUTPUT', 1350, 270, { size: 20, w: 800, col: C.mint, ls: 3, a: p2 });
      [['toy ', CT], ['JDK ', CT], ['FIPS', CT]].forEach((r, i) => {
        const p = clamp((t - S.b(2) - 0.3 - i * 0.4) / 0.5);
        E.txt(c, r[0], 1350, 330 + i * 90, { size: 20, w: 800, col: C.dim, a: p2 * p });
        E.txt(c, r[1].slice(0, 16), 1430, 320 + i * 90, { size: 22, w: 700, mono: true, col: C.ink, a: p2 * p });
        E.txt(c, r[1].slice(16), 1430, 350 + i * 90, { size: 22, w: 700, mono: true, col: C.ink, a: p2 * p });
      });
      const pt = clamp((t - S.b(2) - 1.6) / 0.5);
      E.txt(c, 'true', 1350, 620, { size: 30, w: 800, mono: true, col: C.mint, a: p2 * pt });
      E.check(c, 1500, 620, 30, C.mint, pt, p2);
      E.chip(c, 1575, 800, 'real code: always Cipher', { col: C.mint, size: 22, a: S.pw(2, 'always call Cipher', 0.6), w: 360 });
    },
  };

  // ================================================================ WHERE YOU'LL MEET IT + RECAP
  SC.meet = {
    head: "Where you'll {meet} it",
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      const items = [
        ['🌐', 'TLS & VPN cipher choice', 'no AES hardware → ChaCha20 first', 0, 'cipher choices'],
        ['🖥️', '"Hardware-accelerated AES"', 'AES-NI-style CPU instructions', 1, 'C P U specs'],
        ['🔍', 'Code review', 'hand-written table AES = red flag', 1, 'code review'],
      ];
      items.forEach((it, i) => {
        const p = S.pw(it[3], it[4], 0.6, 0, back);
        if (p <= 0) return;
        const x = 130 + i * 560, y = 230;
        c.save(); c.translate(x + 250, y + 110); c.scale(0.8 + 0.2 * p, 0.8 + 0.2 * p);
        E.panel(c, -250, -110, 500, 220, { tint: C.mint, a: clamp(p) * (k === 2 ? 0.55 : 1), r: 22 });
        E.emoji(c, it[0], 0, -50, 56, clamp(p));
        E.txt(c, it[1], 0, 22, { size: 27, w: 800, al: 'center', a: clamp(p) });
        E.txt(c, it[2], 0, 64, { size: 21, w: 600, al: 'center', col: C.dim, a: clamp(p) });
        c.restore();
      });
      // recap
      const p2 = S.p(2, 0.6);
      E.panel(c, 130, 510, 1660, 360, { tint: C.gold, glow: C.gold, glowA: 0.4, a: p2, r: 22 });
      E.txt(c, 'RECAP', 180, 560, { size: 22, w: 800, col: C.gold, ls: 3, a: p2 });
      const rows = [
        ['AES round', ['SubBytes', 'ShiftRows', 'MixColumns', 'AddRoundKey'], C.orange, 'substitute'],
        ['ChaCha20 round', ['add', 'rotate', 'XOR'], C.pink, 'rotate and ex-or'],
      ];
      rows.forEach((r, i) => {
        const y = 640 + i * 100;
        const pr = S.pw(2, r[3], 0.6);
        E.txt(c, r[0], 180, y, { size: 26, w: 800, col: r[2], a: p2 * pr });
        r[1].forEach((s, j) => {
          const q = clamp((t - S.w(2, r[3]) - j * 0.25) / 0.4);
          E.chip(c, 640 + j * 280, y, s, { col: r[2], size: 22, a: p2 * q, w: 250 });
        });
      });
      E.txt(c, 'simple steps, repeated until the output looks random', 960, 835, { size: 24, w: 700, col: C.ink, al: 'center', a: p2 * S.pw(2, 'Both repeat', 0.6) });
    },
  };
})();
