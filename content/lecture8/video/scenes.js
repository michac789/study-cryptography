/* Lecture 8 video scenes (Stream Ciphers: RC4, ChaCha20 & AES-CTR). Registered with LV.def(8); see tools/video/README.md.
   Each scene: draw(c, S, E). Every frame is a pure function of S.t. */
(function () {
  'use strict';
  const SC = window.LV.def(8);
  const E = window.ENGINE;
  const { C, clamp, lerp, ease, rnd, rgba, mixc } = E;
  const back = ease.back;
  const HEX = '0123456789abcdef';
  const hx = (v) => HEX[(v >> 4) & 15] + HEX[v & 15];
  const h8 = (v) => (v >>> 0).toString(16).padStart(8, '0');
  const cur = (S, n) => { let k = 0; for (let i = 0; i < n; i++) if (S.t >= S.b(i)) k = i; return k; };
  const codes = (s) => Array.from(s, (ch) => ch.charCodeAt(0));
  const shown = (v) => (v === 32 ? '␣' : v < 33 || v > 126 ? '.' : String.fromCharCode(v));

  // ---------------------------------------------------------------- the two-time pad (checked in Python)
  const P1 = codes('attack'), P2 = codes('defend');
  const KS6 = [0x3c, 0xa1, 0x5e, 0x92, 0x17, 0xd4];
  const C1 = P1.map((v, i) => v ^ KS6[i]), C2 = P2.map((v, i) => v ^ KS6[i]);   // 5d d5 2a f3 74 bf / 58 c4 38 f7 79 b0
  const X6 = C1.map((v, i) => v ^ C2[i]);                                        // 05 11 12 04 0d 0f
  // crib-dragging: P1 xor P2 for two 15-byte messages, and the crib " the "
  const M1 = codes('meet me at noon'), M2 = codes('send the money!');
  const MX = M1.map((v, i) => v ^ M2[i]);
  const CRIB = codes(' the ');
  const cribAt = (o) => CRIB.map((v, i) => v ^ MX[o + i]);

  // ---------------------------------------------------------------- ChaCha20 (RFC 8439 2.3.2; checked against the JDK in Java)
  const rotl = (x, n) => ((x << n) | (x >>> (32 - n))) >>> 0;
  function qr(s, a, b, c, d) {
    s[a] = (s[a] + s[b]) >>> 0; s[d] = rotl(s[d] ^ s[a], 16);
    s[c] = (s[c] + s[d]) >>> 0; s[b] = rotl(s[b] ^ s[c], 12);
    s[a] = (s[a] + s[b]) >>> 0; s[d] = rotl(s[d] ^ s[a], 8);
    s[c] = (s[c] + s[d]) >>> 0; s[b] = rotl(s[b] ^ s[c], 7);
  }
  const COLS = [[0, 4, 8, 12], [1, 5, 9, 13], [2, 6, 10, 14], [3, 7, 11, 15]];
  const DIAG = [[0, 5, 10, 15], [1, 6, 11, 12], [2, 7, 8, 13], [3, 4, 9, 14]];
  const CONST = [0x61707865, 0x3320646e, 0x79622d32, 0x6b206574];
  const KEYW = [0x03020100, 0x07060504, 0x0b0a0908, 0x0f0e0d0c, 0x13121110, 0x17161514, 0x1b1a1918, 0x1f1e1d1c];
  const NONCEW = [0x09000000, 0x4a000000, 0x00000000];
  const IN = CONST.concat(KEYW, [1], NONCEW);
  const MIXED = (() => { const x = IN.slice(); for (let r = 0; r < 10; r++) { COLS.forEach((g) => qr(x, ...g)); DIAG.forEach((g) => qr(x, ...g)); } return x; })();
  const OUT = MIXED.map((v, i) => (v + IN[i]) >>> 0);
  const leBytes = (w) => [w & 255, (w >>> 8) & 255, (w >>> 16) & 255, (w >>> 24) & 255];
  const KSBYTES = [].concat(...OUT.map(leBytes));    // 10 f1 e7 e4 d1 3b 59 15 ...

  // the quarter-round, step by step (RFC 8439 2.1.1)
  const QR_IN = [0x11111111, 0x01020304, 0x9b8d6f43, 0x01234567];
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
  const opText = ([d, op, s]) => op === 'r' ? `${NAMES[d]} = rotl(${NAMES[d]}, ${s})` : `${NAMES[d]} ${op}= ${NAMES[s]}`;

  // ---------------------------------------------------------------- toy RC4 with 8 cells instead of 256
  const N8 = 8, RKEY = [1, 2, 3, 4, 5];
  const KSA_SWAPS = (() => {
    const s = [...Array(N8).keys()], sw = [];
    let j = 0;
    for (let i = 0; i < N8; i++) { j = (j + s[i] + RKEY[i % RKEY.length]) % N8; sw.push([i, j]); [s[i], s[j]] = [s[j], s[i]]; }
    return { sw, s };
  })();
  const PRGA = (() => {
    const s = KSA_SWAPS.s.slice(), steps = [];
    let i = 0, j = 0;
    for (let n = 0; n < 3; n++) {
      i = (i + 1) % N8; j = (j + s[i]) % N8;
      const before = s.slice();
      [s[i], s[j]] = [s[j], s[i]];
      const t = (s[i] + s[j]) % N8;
      steps.push({ i, j, before, after: s.slice(), t, out: s[t] });
    }
    return steps;
  })();

  // ---------------------------------------------------------------- drawing helpers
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
  function plus(c, x, y, r, col, a) {
    if (a <= 0) return;
    c.save(); c.globalAlpha *= a; c.strokeStyle = col; c.lineWidth = 4; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x - r, y); c.lineTo(x + r, y); c.moveTo(x, y - r); c.lineTo(x, y + r); c.stroke(); c.restore();
  }
  function label(c, s, x, y, col, a, size = 20, al = 'right') { E.txt(c, s, x, y, { size, w: 700, col, al, a }); }
  // a row of byte cells
  function byteRow(c, vals, x, y, cw, col, a, o = {}) {
    vals.forEach((v, i) => {
      const q = o.stagger ? clamp(o.stagger * vals.length - i) : 1;
      const hot = o.hot && o.hot.includes(i);
      cell(c, x + i * cw, y, cw - 8, o.h || 48, o.chars ? shown(v) : hx(v), hot ? (o.hotCol || C.gold) : col, a * q,
        { size: o.size || 22, glow: hot ? 0.9 : 0, fillA: o.fillA, tc: o.tc });
    });
  }
  // a 4×4 grid of 32-bit words (row-major, like RFC 8439)
  function wordGrid(c, x, y, cw, ch, vals, colOf, a, o = {}) {
    for (let i = 0; i < 16; i++) {
      const r = Math.floor(i / 4), q = i % 4;
      const col = colOf(i);
      const hot = o.hot && o.hot.includes(i);
      cell(c, x + q * cw + 3, y + r * ch + 3, cw - 6, ch - 6, vals ? h8(vals[i]) : String(i), hot ? (o.hotCol || C.red) : col, a * (o.alpha ? o.alpha(i) : 1),
        { size: o.size || 17, glow: hot ? 0.8 : 0, fillA: hot ? 0.32 : 0.16 });
    }
  }
  const kindCol = (i) => (i < 4 ? C.cyan : i < 12 ? C.orange : i === 12 ? C.gold : C.violet);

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
        const ch = hx(KSBYTES[(i * 7 + k * 3 + Math.floor(t * 2 + rnd(i, 7) * 9)) & 63]);
        const col = i % 3 === 0 ? C.cyan : i % 3 === 1 ? C.gold : C.orange;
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
      E.txt(c, 'CRYPTOGRAPHY FOR PROGRAMMERS  ·  LECTURE 8', E.W / 2, 238 - (1 - pk) * 10, { size: 24, w: 700, al: 'center', col: C.cyan, ls: 6, a: pk });
      const lines = [['Stream Ciphers', 110], ['RC4, ChaCha20 & AES-CTR', 76]];
      let k = 0;
      lines.forEach(([title, size], li) => {
        const total = E.measure(c, title, size, 800);
        let x = E.W / 2 - total / 2;
        for (let i = 0; i < title.length; i++, k++) {
          const ch = title[i];
          const w = E.measure(c, ch, size, 800);
          const p = back(clamp((t - 0.3 - k * 0.025) / 0.6));
          const col = mixc(mixc(C.cyan, C.gold, clamp(k / 14)), C.orange, clamp((k - 14) / 20));
          c.save();
          c.translate(x + w / 2, 360 + li * 120 + (1 - p) * 40);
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
        ['🗝️', 'short key → long pad', 'short key', C.cyan],
        ['🔀', 'RC4: why it died', 'R C 4', C.orange],
        ['🌀', 'ChaCha20 inside out', 'ChaCha twenty', C.gold],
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

  // ================================================================ FROM ONE-TIME PAD TO STREAM CIPHER
  SC.otp = {
    head: 'From the one-time pad to a {stream cipher}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const k = cur(S, 3);
      // beat 0: the one-time pad: a pad as long as the message
      const aT = a0 * (k >= 1 ? 0.45 : 1);
      E.txt(c, 'ONE-TIME PAD (LECTURE 1)', 120, 222, { size: 20, w: 800, col: C.cyan, ls: 3, a: aT });
      const msgW = 1200 * S.pw(0, 'message with', 1.2);
      c.save(); c.globalAlpha *= aT;
      c.fillStyle = rgba(C.ink, 0.15); E.rr(c, 480, 252, msgW, 40, 8); c.fill();
      c.restore();
      E.txt(c, 'message', 470, 274, { size: 20, w: 700, col: C.ink, al: 'right', a: aT });
      const padW = 1200 * S.pw(0, 'as long as', 1.2);
      c.save(); c.globalAlpha *= aT;
      c.fillStyle = rgba(C.cyan, 0.35); E.rr(c, 480, 305, padW, 40, 8); c.fill();
      c.restore();
      E.txt(c, 'random pad', 470, 327, { size: 20, w: 700, col: C.cyan, al: 'right', a: aT * S.pw(0, 'random bytes', 0.5) });
      E.txt(c, 'the pad must be as long as the message, and used once', 1080, 375, { size: 21, w: 600, col: C.dim, al: 'center', a: aT * S.pw(0, 'as long as', 0.6) });
      // beat 1: key + nonce → generator → keystream
      const p1 = S.p(1, 0.6);
      const aS = a0 * p1;
      E.txt(c, 'STREAM CIPHER', 120, 430, { size: 20, w: 800, col: C.gold, ls: 3, a: aS });
      cell(c, 120, 470, 200, 60, 'key (32 B)', C.orange, aS, { size: 20, mono: false, w: 700 });
      cell(c, 120, 545, 200, 60, 'nonce', C.violet, aS * S.pw(1, 'nonce', 0.5), { size: 20, mono: false, w: 700 });
      E.arrow(c, [[325, 537], [380, 537]], p1, { col: C.gold, lw: 3, a: aS });
      E.node(c, 385, 490, 210, 96, 'generator', { col: C.gold, a: aS, size: 22 });
      const ks = S.pw(1, 'as much keystream', 2.0, 0, ease.lin);
      const NK = 22;
      for (let i = 0; i < NK; i++) {
        const q = clamp(ks * NK - i);
        cell(c, 620 + i * 54, 512, 48, 50, hx(KSBYTES[i]), C.gold, aS * q, { size: 17 });
      }
      E.txt(c, 'keystream: as long as you need', 1210, 595, { size: 20, w: 600, col: C.gold, al: 'center', a: aS * S.pw(1, 'as much keystream', 0.6) });
      // XOR rows
      const px = S.pw(1, 'Ciphertext equals', 0.6);
      const msg = codes('pay 100 to bob');
      const X0 = 480, Y0 = 650, cw = 70;
      label(c, 'plaintext', X0 - 20, Y0 + 24, C.ink, a0 * px);
      label(c, 'keystream', X0 - 20, Y0 + 84, C.gold, a0 * px);
      label(c, 'ciphertext', X0 - 20, Y0 + 184, C.cyan, a0 * px);
      const pd = S.pw(2, 'cancels', 0.8);
      for (let i = 0; i < msg.length; i++) {
        const q = clamp(px * 1.6 - i * 0.05);
        cell(c, X0 + i * cw, Y0, cw - 8, 48, shown(msg[i]), C.ink, a0 * q, { size: 22, fillA: 0.08 });
        cell(c, X0 + i * cw, Y0 + 60, cw - 8, 48, hx(KSBYTES[i]), C.gold, a0 * q, { size: 19 });
        xor(c, X0 + i * cw + (cw - 8) / 2, Y0 + 132, 11, C.dim, a0 * q);
        cell(c, X0 + i * cw, Y0 + 160, cw - 8, 48, hx(msg[i] ^ KSBYTES[i]), C.cyan, a0 * clamp(q * 1.4 - 0.4), { size: 19, glow: pd * (1 - S.p(2, 0.6, 2.5)) });
      }
      // beat 2: decrypt + the promise
      const pp = S.pw(2, 'The promise', 0.6, 0, back);
      E.chip(c, 1650, 784, 'decrypt: C ⊕ keystream = P', { col: C.cyan, size: 22, a: a0 * pd, w: 330 });
      E.chip(c, 960, 885, 'without the key, nobody can predict the next keystream byte', { col: C.mint, size: 25, a: clamp(pp), s: 0.75 + 0.25 * pp });
    },
  };

  // ================================================================ THE TWO-TIME PAD
  SC.twotime = {
    head: 'Reuse the keystream: the {two-time pad}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const k = cur(S, 3);
      const cw = 96, LX = 260;
      // left: the two encryptions with one keystream
      const aL = a0 * (k >= 1 ? 0.55 : 1);
      E.panel(c, 90, 220, 850, 600, { tint: C.cyan, a: aL, r: 20 });
      E.txt(c, 'SAME KEY + SAME NONCE', 120, 256, { size: 20, w: 800, col: C.cyan, ls: 3, a: aL });
      const blocks = [[P1, C1, 'P1', 'C1', 290], [P2, C2, 'P2', 'C2', 560]];
      blocks.forEach(([P, Cx, pn, cn, y], bi) => {
        const q = S.p(0, 0.5, 0.3 + bi * 0.8);
        label(c, pn, LX - 20, y + 24, C.ink, aL * q, 22);
        label(c, 'keystream', LX - 20, y + 84, C.gold, aL * q, 20);
        label(c, cn, LX - 20, y + 154, C.cyan, aL * q, 22);
        byteRow(c, P, LX, y, cw, C.ink, aL * q, { chars: true, fillA: 0.08 });
        byteRow(c, KS6, LX, y + 60, cw, C.gold, aL * q);
        byteRow(c, Cx, LX, y + 130, cw, C.cyan, aL * q, { hot: k === 1 ? [0] : [] });
      });
      // right: C1 xor C2
      const pe = S.pw(0, 'Eve', 0.6);
      const RX = 1140, aR = a0 * pe;
      E.panel(c, 980, 220, 850, 600, { tint: C.pink, a: aR, glow: C.pink, glowA: 0.3, r: 20 });
      E.txt(c, 'EVE SEES ONLY C1 AND C2', 1010, 256, { size: 20, w: 800, col: C.pink, ls: 3, a: aR });
      label(c, 'C1', RX - 20, 314, C.cyan, aR, 22);
      label(c, 'C2', RX - 20, 374, C.cyan, aR, 22);
      byteRow(c, C1, RX, 290, cw, C.cyan, aR, { hot: k === 1 ? [0] : [] });
      byteRow(c, C2, RX, 350, cw, C.cyan, aR, { hot: k === 1 ? [0] : [] });
      xor(c, RX + 3 * cw - 4, 432, 13, C.dim, aR);
      const p1 = S.p(1, 0.6);
      label(c, 'C1 ⊕ C2', RX - 20, 494, C.pink, aR * p1, 22);
      byteRow(c, X6, RX, 470, cw, C.pink, aR * p1, { hot: k === 1 ? [0] : [], hotCol: C.pink, stagger: S.p(1, 1.2) });
      // the first-byte check
      const pb = S.pw(1, 'which is a', 0.6);
      E.txt(c, "5d ⊕ 58 = 05  =  'a' ⊕ 'd'  (61 ⊕ 64)", 1405, 570, { size: 24, w: 700, mono: false, col: C.gold, al: 'center', a: aR * pb });
      const pc = S.pw(1, 'The keystream cancels', 0.6, 0, back);
      {
        const parts = ['(P1 ⊕ ', 'K', ') ⊕ (P2 ⊕ ', 'K', ')  =  P1 ⊕ P2'];
        const ws = parts.map((q) => E.measure(c, q, 30, 800));
        let x = 1405 - ws.reduce((m, v) => m + v, 0) / 2;
        const ks = clamp((pc - 0.5) * 2);
        parts.forEach((q, i) => {
          const isK = i === 1 || i === 3;
          E.txt(c, q, x, 630, { size: 30, w: 800, col: isK ? mixc(C.ink, C.red, ks) : C.ink, a: aR * clamp(pc) });
          if (isK && ks > 0) {
            c.save(); c.globalAlpha *= aR * ks; c.strokeStyle = C.red; c.lineWidth = 3;
            c.beginPath(); c.moveTo(x - 4, 646); c.lineTo(x + ws[i] + 4, 614); c.stroke(); c.restore();
          }
          x += ws[i];
        });
      }
      // beat 2: knowing P1 gives P2
      const p2 = S.p(2, 0.6);
      label(c, '⊕ attack', RX - 20, 714, C.ink, aR * p2, 20);
      byteRow(c, P1, RX, 690, cw, C.ink, aR * p2, { chars: true, fillA: 0.08, h: 44, size: 20 });
      label(c, '= P2', RX - 20, 774, C.mint, aR * S.p(2, 0.6, 0.6), 22);
      byteRow(c, P2, RX, 750, cw, C.mint, aR * S.p(2, 0.6, 0.6), { chars: true, h: 44 });
      E.chip(c, 960, 875, 'no key needed: one keystream, two messages, both exposed', { col: C.red, size: 24, a: a0 * S.pw(2, 'reveals the other', 0.6) });
    },
  };

  // ================================================================ CRIB-DRAGGING
  SC.crib = {
    head: '{Crib-dragging}: slide a guessed word along P1 ⊕ P2',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const cw = 92, X0 = 270, Y = 300;
      label(c, 'P1 ⊕ P2', X0 - 20, Y + 24, C.pink, a0, 22);
      byteRow(c, MX, X0, Y, cw, C.pink, a0, { size: 20 });
      for (let i = 0; i < MX.length; i++) E.txt(c, String(i), X0 + i * cw + (cw - 8) / 2, Y - 22, { size: 16, w: 600, col: C.faint, al: 'center', a: a0 });
      // the sliding crib: sweeps offsets 0..10 during beat 0, then settles on 4
      const ts = S.w(0, 'crib like') + 0.4, te = S.b(1) - 0.2;
      const u = clamp((t - ts) / (te - ts));
      const sweep = u * 10;
      const settle = S.pw(1, 'At position 4', 0.8, 0, ease.inOut);
      const pos = t < S.b(1) ? sweep : lerp(10, 4, settle);
      const off = Math.round(pos);
      const pc = S.pw(0, 'crib like', 0.5);
      label(c, 'crib', X0 - 20, Y + 104, C.gold, a0 * pc, 22);
      CRIB.forEach((v, i) => cell(c, X0 + (pos + i) * cw, Y + 80, cw - 8, 48, shown(v), C.gold, a0 * pc, { size: 22 }));
      const res = cribAt(off);
      const good = off === 4 && t >= S.b(1);
      label(c, '= P2 there?', X0 - 20, Y + 184, good ? C.mint : C.red, a0 * pc, 20);
      res.forEach((v, i) => cell(c, X0 + (off + i) * cw, Y + 160, cw - 8, 48, shown(v), good ? C.mint : C.red, a0 * pc, { size: 22, glow: good ? 0.9 : 0 }));
      // the table of tries
      const triesA = a0 * S.pw(0, 'slides', 0.6);
      E.txt(c, 'every offset tried', 120, 600, { size: 20, w: 700, col: C.dim, a: triesA });
      for (let o = 0; o <= 10; o++) {
        const seen = t >= S.b(1) || o <= sweep;
        if (!seen) continue;
        const r = cribAt(o).map(shown).join('');
        const ok = o === 4;
        const x = 120 + (o % 6) * 285, y = 650 + Math.floor(o / 6) * 80;
        const hl = ok && t >= S.w(1, 'At position 4');
        cell(c, x, y, 265, 60, '', hl ? C.mint : ok ? C.dim : C.red, triesA, { glow: hl ? 0.5 : 0, fillA: hl ? 0.16 : 0.1 });
        E.txt(c, o + ':', x + 22, y + 31, { size: 18, w: 700, col: C.faint, a: triesA });
        E.txt(c, r, x + 150, y + 31, { size: 24, w: 700, mono: true, col: C.ink, al: 'center', a: triesA });
      }
      E.txt(c, "readable text = a hit: P1 has ' me a' where P2 has ' the '", 1310, 810, { size: 21, w: 700, col: C.mint, al: 'center', a: a0 * S.pw(1, 'both messages leak', 0.6) });
      const p2 = S.p(2, 0.5, 0, back);
      E.chip(c, 960, 885, 'under one key, a nonce must never repeat', { col: C.red, size: 28, a: clamp(p2), s: 0.75 + 0.25 * p2 });
    },
  };

  // ================================================================ MALLEABLE (recap of Lecture 6)
  SC.malleable = {
    head: 'Recap: a stream cipher is {malleable}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const msg = codes('pay 100');
      const ks = KSBYTES.slice(20, 27);
      const cw = 130, X0 = 960 - (7 * cw) / 2 + 40, LX = X0 - 30;
      const rows = { p: 250, ks: 330, c: 430, out: 690 };
      const pf = S.pw(0, 'zero 8', 0.5);
      const flipped = pf > 0.5;
      label(c, 'plaintext', LX, rows.p + 28, C.ink, a0);
      label(c, 'keystream', LX, rows.ks + 28, C.gold, a0);
      label(c, 'ciphertext', LX, rows.c + 28, C.cyan, a0);
      for (let i = 0; i < 7; i++) {
        const x = X0 + i * cw;
        cell(c, x, rows.p, cw - 12, 56, shown(msg[i]), C.ink, a0 * S.p(0, 0.4, i * 0.06), { size: 26, fillA: 0.08 });
        cell(c, x, rows.ks, cw - 12, 56, hx(ks[i]), C.gold, a0 * S.p(0, 0.4, 0.4 + i * 0.06), { size: 22 });
        const cv = (msg[i] ^ ks[i]) ^ (i === 4 && flipped ? 0x08 : 0);
        cell(c, x, rows.c, cw - 12, 56, hx(cv), i === 4 && flipped ? C.red : C.cyan, a0 * S.p(0, 0.4, 0.8 + i * 0.06), { size: 22, glow: i === 4 ? pf : 0 });
      }
      const x4 = X0 + 4 * cw + (cw - 12) / 2;
      E.emoji(c, '😈', x4 - 330, rows.c + 140, 46, pf);
      E.txt(c, "⊕ 08   ('1' ⊕ '9' = 31 ⊕ 39 = 08)", x4 - 280, rows.c + 140, { size: 24, w: 700, col: C.red, a: pf });
      E.arrow(c, [[x4, rows.c + 112], [x4, rows.c + 62]], pf, { col: C.red, lw: 3 });
      const p2 = S.pw(0, 'pay 900', 0.6);
      label(c, 'decrypts to', LX, rows.out + 28, C.mint, p2);
      const out = codes('pay 900');
      for (let i = 0; i < 7; i++) cell(c, X0 + i * cw, rows.out, cw - 12, 56, shown(out[i]), i === 4 ? C.red : C.mint, p2, { size: 26, glow: i === 4 ? 0.8 : 0 });
      E.chip(c, 960, 860, 'no key, no error: encryption alone does not prove integrity', { col: C.pink, size: 25, a: S.pw(0, 'no error', 0.6) });
    },
  };

  // ================================================================ HOW RC4 WORKS (toy, 8 cells)
  SC.rc4how = {
    head: 'How {RC4} works: a shuffled list and two pointers',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const CW = 150, X0 = 960 - (N8 * CW) / 2, Y = 430;
      // which permutation is shown, and which swap is animating
      let arr = [...Array(N8).keys()], swap = null, sp = 0, ptr = null, outs = [];
      const tK = S.w(0, 'key-driven swaps'), dK = 0.42;
      const nK = clamp(Math.floor((t - tK) / dK), 0, N8);
      if (t > tK) {
        const s = [...Array(N8).keys()];
        for (let n = 0; n < Math.min(nK, N8); n++) { const [i, j] = KSA_SWAPS.sw[n]; [s[i], s[j]] = [s[j], s[i]]; }
        arr = s;
        if (nK < N8) { swap = KSA_SWAPS.sw[nK]; sp = ease.inOut(clamp(((t - tK) % dK) / dK * 1.3)); }
      }
      const tP = S.w(1, 'Each step'), tPe = S.e(1) - 0.6, dP = (tPe - tP) / 3;
      const nP = clamp(Math.floor((t - tP) / dP), 0, 3);
      if (t > tP) {
        const step = PRGA[Math.min(nP, 2)];
        if (nP < 3) {
          arr = step.before; swap = [step.i, step.j];
          const f = ((t - tP) % dP) / dP;
          sp = ease.inOut(clamp((f - 0.25) / 0.35));
          ptr = { i: step.i, j: step.j, f, t: step.t, show: f > 0.65 };
          if (f > 0.6) arr = step.after, swap = null;
        } else arr = PRGA[2].after;
        outs = PRGA.slice(0, nP + (ptr && ptr.show ? 1 : 0)).map((s) => s.out);
      }
      E.txt(c, t < tP ? (t > tK ? 'key setup: swaps steered by the key bytes 1 2 3 4 5' : 'start: 0, 1, 2, … (real RC4: 0 … 255)') : 'output steps (toy: 8 cells instead of 256)', 960, 240, { size: 26, w: 700, col: S.col, al: 'center', a: a0 });
      // cells
      for (let i = 0; i < N8; i++) {
        let x = X0 + i * CW, y = Y;
        if (swap && (i === swap[0] || i === swap[1]) && swap[0] !== swap[1]) {
          const other = i === swap[0] ? swap[1] : swap[0];
          x = lerp(X0 + i * CW, X0 + other * CW, sp);
          y = Y - Math.sin(sp * Math.PI) * 70 * (i === swap[0] ? 1 : -1);
        }
        const hot = ptr && ptr.show && i === ptr.t;
        cell(c, x + 6, y, CW - 12, 90, String(arr[i]), hot ? C.mint : C.orange, a0, { size: 38, w: 800, glow: hot ? 1 : swap && (i === swap[0] || i === swap[1]) ? 0.6 : 0 });
        E.txt(c, 'S[' + i + ']', X0 + i * CW + CW / 2, Y + 125, { size: 18, w: 600, mono: true, col: C.faint, al: 'center', a: a0 });
      }
      if (ptr) {
        const ix = X0 + ptr.i * CW + CW / 2, jx = X0 + ptr.j * CW + CW / 2;
        E.arrow(c, [[ix, Y - 100], [ix, Y - 20]], 1, { col: C.cyan, lw: 3 });
        E.txt(c, 'i', ix, Y - 118, { size: 28, w: 800, col: C.cyan, al: 'center' });
        E.arrow(c, [[jx, Y + 230], [jx, Y + 145]], 1, { col: C.gold, lw: 3 });
        E.txt(c, 'j', jx, Y + 250, { size: 28, w: 800, col: C.gold, al: 'center' });
        const st = PRGA[Math.min(nP, 2)];
        E.txt(c, `i = ${st.i},  j = j + S[i] = ${st.j},  swap,  output S[S[i] + S[j]] = S[${st.t}] = ${st.out}`, 960, 760, { size: 24, w: 700, mono: true, col: C.ink, al: 'center', a: clamp(ptr.f * 3) });
      }
      E.txt(c, 'keystream: ' + (outs.length ? outs.join('  ') : '…'), 960, 820, { size: 28, w: 800, mono: true, col: C.mint, al: 'center', a: a0 * S.pw(1, 'outputs', 0.5) });
      const p2 = S.p(2, 0.5, 0, back);
      ['Wi-Fi (WEP)', 'early TLS', 'file formats'].forEach((s, i) => E.chip(c, 640 + i * 320, 885, s, { col: C.orange, size: 22, a: clamp(p2) * S.p(2, 0.4, i * 0.3), w: 260 }));
    },
  };

  // ================================================================ RC4'S BIASES
  SC.rc4bias = {
    head: "Why RC4 died: a {biased} keystream",
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const k = cur(S, 3);
      const HX = 160, HY = 640, NB = 32, bw = 26, unit = 130;
      const ph = S.p(0, 1.0);
      E.txt(c, 'SECOND OUTPUT BYTE, 1,000,000 RANDOM KEYS (OUR SIMULATION)', HX, 250, { size: 20, w: 800, col: S.col, ls: 2, a: a0 });
      // expected line
      const pe = S.pw(0, 'twice the fair rate', 0.6);
      for (let i = 0; i < NB; i++) {
        const v = i === 0 ? 1.98 : 1 + (rnd(i, 61) - 0.5) * 0.06;
        const h = v * unit * ease.out(ph);
        c.save(); c.globalAlpha *= a0 * ph;
        c.fillStyle = i === 0 ? C.red : rgba(C.dim, 0.55);
        if (i === 0) { c.shadowColor = C.red; c.shadowBlur = 16 * pe; }
        c.fillRect(HX + i * bw, HY - h, bw - 5, h); c.restore();
      }
      c.save(); c.globalAlpha *= a0 * ph; c.fillStyle = 'rgba(231,229,224,0.3)'; c.fillRect(HX, HY, NB * bw, 2);
      c.setLineDash([8, 6]); c.strokeStyle = rgba(C.mint, 0.9); c.lineWidth = 2; c.beginPath(); c.moveTo(HX, HY - unit); c.lineTo(HX + NB * bw, HY - unit); c.stroke(); c.restore();
      E.txt(c, 'fair: 1 in 256', HX + NB * bw + 16, HY - unit, { size: 20, w: 700, col: C.mint, a: a0 * ph });
      E.txt(c, '0', HX + (bw - 5) / 2, HY + 22, { size: 18, w: 700, mono: true, col: C.red, al: 'center', a: a0 * ph });
      E.txt(c, 'byte values 0 … 31 (the rest look the same)', HX + 120, HY + 22, { size: 18, w: 600, col: C.faint, a: a0 * ph });
      E.txt(c, 'value 0: 1.98 in 256 ≈ twice as often', HX + 40, HY - 2 * unit - 10, { size: 24, w: 800, col: C.red, a: a0 * pe });
      // beat 1: leak by counting + WEP and TLS
      const p1 = S.p(1, 0.6);
      const RX = 1200;
      E.panel(c, RX, 230, 630, 430, { tint: C.red, a: a0 * p1, r: 20 });
      E.txt(c, 'THE SAME SECRET, ENCRYPTED MANY TIMES', RX + 30, 270, { size: 18, w: 800, col: C.red, ls: 2, a: a0 * p1 });
      E.para(c, 'Byte 2 of each ciphertext = cookie byte ⊕ keystream byte. The keystream is 0 more often, so the most common ciphertext value is the cookie byte itself.', RX + 30, 315, 570, { size: 21, lh: 1.4, col: C.ink, a: a0 * S.pw(1, 'leaks by counting', 0.6) });
      [['WEP Wi-Fi', 'a short IV glued onto the key; key recovered from captured packets', 'W E P'], ['RC4 in TLS', 'biases recover secrets sent again and again', 'R C 4 in T L S']].forEach((r, i) => {
        const p = S.pw(1, r[2], 0.5);
        E.txt(c, r[0], RX + 30, 480 + i * 85, { size: 23, w: 800, col: C.orange, a: a0 * p });
        E.txt(c, r[1], RX + 30, 512 + i * 85, { size: 18, w: 600, col: C.dim, a: a0 * p });
      });
      const p2 = S.p(2, 0.5, 0, back);
      E.chip(c, RX + 315, 760, 'RFC 7465: RC4 is banned in TLS', { col: C.red, size: 28, a: clamp(p2), s: 0.6 + 0.4 * p2, rot: -0.04 });
      void k;
    },
  };

  // ================================================================ THE CHACHA20 STATE
  SC.chstate = {
    head: 'The ChaCha20 state: {16 words} of 32 bits',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const GX = 110, GY = 240, CW = 250, CH = 112;
      const p1 = S.pw(1, 'expand', 0.6), p2 = S.p(2, 0.6), pc = S.pw(2, 'block counter', 0.6), pn = S.pw(2, 'nonce', 0.6);
      const ASCII = ['"expa"', '"nd 3"', '"2-by"', '"te k"'];
      for (let i = 0; i < 16; i++) {
        const r = Math.floor(i / 4), q = i % 4;
        let col = C.dim, lab = 'word ' + i, sub = '', a = a0 * 0.5;
        if (r === 0 && p1 > 0) { col = C.cyan; lab = h8(CONST[q]); sub = ASCII[q]; a = a0 * Math.max(0.5, p1); }
        if ((r === 1 || r === 2) && p2 > 0) { col = C.orange; lab = h8(KEYW[i - 4]); sub = 'key word ' + (i - 4); a = a0 * Math.max(0.5, p2); }
        if (i === 12 && pc > 0) { col = C.gold; lab = h8(1); sub = 'block counter'; a = a0 * Math.max(0.5, pc); }
        if (i > 12 && pn > 0) { col = C.violet; lab = h8(NONCEW[i - 13]); sub = 'nonce word ' + (i - 13); a = a0 * Math.max(0.5, pn); }
        cell(c, GX + q * CW + 5, GY + r * CH + 5, CW - 10, CH - 10, '', col, a, { glow: 0 });
        E.txt(c, lab, GX + q * CW + CW / 2, GY + r * CH + (sub ? 44 : 56), { size: 26, w: 700, mono: true, al: 'center', a });
        if (sub) E.txt(c, sub, GX + q * CW + CW / 2, GY + r * CH + 82, { size: 18, w: 600, col: C.dim, al: 'center', a });
      }
      E.txt(c, '4 × 4 words × 4 bytes = 64 bytes', GX + 500, GY + 4 * CH + 36, { size: 24, w: 700, col: S.col, al: 'center', a: S.pw(0, '64-byte', 0.6) });
      // right: "expa" read little-endian
      const RX = 1170;
      const pl = S.pw(1, 'little-endian', 0.6);
      E.panel(c, RX, 240, 660, 300, { tint: C.cyan, a: a0 * p1, r: 20 });
      E.txt(c, 'LITTLE-ENDIAN: FIRST BYTE = LOWEST', RX + 30, 278, { size: 18, w: 800, col: C.cyan, ls: 2, a: a0 * p1 });
      const chars = ['e', 'x', 'p', 'a'], bytes = ['65', '78', '70', '61'];
      for (let i = 0; i < 4; i++) {
        const x0 = RX + 60 + i * 140;
        cell(c, x0, 310, 120, 50, "'" + chars[i] + "'", C.ink, a0 * p1, { size: 24, fillA: 0.08 });
        cell(c, x0, 375, 120, 50, bytes[i], C.cyan, a0 * p1, { size: 24 });
        // the bytes fly into the word, in reverse order
        const xt = RX + 60 + (3 - i) * 140;
        const x = lerp(x0, xt, ease.inOut(pl));
        cell(c, x, 455, 120, 50, bytes[i], C.gold, a0 * pl, { size: 26, glow: 0.4 });
      }
      E.chip(c, RX + 330, 585, 'word 0 = 0x61707865', { col: C.gold, size: 26, mono: true, a: a0 * S.pw(1, 'make the word', 0.6), w: 420 });
      // legend for the rest
      const lg = [['8 key words: 256 bits', C.orange, p2], ['32-bit block counter', C.gold, pc], ['3 nonce words: 96 bits', C.violet, pn]];
      lg.forEach((l, i) => E.chip(c, RX + 330, 680 + i * 70, l[0], { col: l[1], size: 23, a: a0 * l[2], w: 420 }));
      E.txt(c, 'example values: RFC 8439 §2.3.2 (key 00 01 … 1f, counter 1)', GX + 500, GY + 4 * CH + 76, { size: 19, w: 600, col: C.faint, al: 'center', a: a0 * p2 });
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
      const t0 = S.w(2, 'test input') , t1 = S.e(2) - 1.2;
      const step = t < t0 ? 0 : Math.min(12, Math.floor(((t - t0) / (t1 - t0)) * 12) + 1);
      const st = QR_STATES[step];
      const last = step > 0 ? QR_OPS[step - 1] : null;
      const pv = S.p(2, 0.5);
      for (let i = 0; i < 4; i++) {
        const y = 250 + i * 110;
        const dst = last && last[0] === i, src = last && last[2] === i && last[1] !== 'r';
        E.txt(c, NAMES[i], 140, y + 44, { size: 40, w: 800, col: S.col, al: 'center', a: a0 });
        cell(c, 190, y, 420, 88, pv > 0 ? h8(st[i]) : '32-bit word', dst ? S.col : src ? C.cyan : C.dim, a0, { size: pv > 0 ? 38 : 26, glow: dst ? 1 : src ? 0.4 : 0, mono: pv > 0 });
        if (step === 12) E.check(c, 660, y + 44, 30, C.mint, clamp((t - t1 - i * 0.15) / 0.5), a0);
      }
      const lab = pv <= 0 ? '' : step === 0 ? 'RFC 8439 §2.1.1 input' : step === 12 ? 'after all 12 steps' : 'step ' + step + ' of 12:  ' + opText(last);
      E.txt(c, lab, 400, 712, { size: 24, w: 700, col: step === 12 ? C.mint : C.ink, al: 'center', mono: step > 0 && step < 12, a: a0 * pv });
      E.txt(c, step === 1 ? '11111111 + 01020304 = 12131415' : '', 400, 760, { size: 22, w: 700, mono: true, col: C.gold, al: 'center', a: a0 });
      // the code
      const pc = S.pw(1, 'A plus equals B', 0.6);
      const hl = {};
      if (step > 0 && step <= 12) hl[Math.floor((step - 1) / 3)] = S.col;
      else if (t > S.b(1) && t < S.b(2)) hl[Math.min(3, Math.floor(clamp((t - S.w(1, 'A plus equals B')) / (S.e(1) - S.w(1, 'A plus equals B'))) * 4))] = S.col;
      E.codeCard(c, QCODE, 760, 240, 1060, { size: 26, title: 'QR(a, b, c, d)  ·  RFC 8439', hl, hlW: 1020, col: S.col, glow: true, a: pc });
      // ARX chips
      const ops = [['Add', 'add', C.cyan, 'carries: non-linear', 'Carries'], ['Rotate', 'rotate', C.orange, 'no tables needed', 'no tables'], ['XOR', 'X OR. A R X', C.violet, 'constant time', 'timing']];
      ops.forEach((o, i) => {
        const p = S.pw(0, o[1], 0.5, 0, back);
        const x = 960 + i * 300;
        E.chip(c, x, 560, o[0], { col: o[2], size: 28, a: clamp(p), s: 0.8 + 0.2 * p, w: 220 });
        E.txt(c, o[3], x, 618, { size: 20, w: 600, col: C.dim, al: 'center', a: S.pw(3, o[4], 0.5) });
      });
      E.txt(c, '32-bit words · + wraps mod 2³² · rotl = Integer.rotateLeft', 1260, 690, { size: 20, w: 600, col: C.dim, al: 'center', a: S.pw(1, 'rotate D', 0.5) });
      const pr = back(clamp((t - t1) / 0.6));
      E.chip(c, 1260, 800, 'ea2a92f4  cb1cf8ce  4581472e  5881c4bb  ✓ RFC 8439', { col: C.mint, size: 24, mono: true, a: clamp(pr), s: 0.85 + 0.15 * pr, w: 900 });
    },
  };

  // ================================================================ COLUMNS, THEN DIAGONALS
  SC.rounds = {
    head: '{20 rounds}: columns, then diagonals',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const GX = 160, GY = 250, CS = 120;
      const tc = S.w(0, 'column round'), td = S.w(0, 'diagonal round');
      const isDiag = t >= td;
      const which = isDiag ? clamp(Math.floor((t - td) / 0.75), 0, 3) : clamp(Math.floor((t - tc) / 0.75), 0, 3);
      const set = t < tc ? [] : isDiag ? DIAG[which] : COLS[which];
      const colr = isDiag ? C.violet : S.col;
      for (let i = 0; i < 16; i++) {
        const r = Math.floor(i / 4), q = i % 4;
        const on = set.includes(i);
        cell(c, GX + q * CS + 6, GY + r * CS + 6, CS - 12, CS - 12, String(i), on ? colr : C.dim, a0, { size: 30, glow: on ? 0.8 : 0, fillA: on ? 0.4 : 0.12 });
      }
      // connect the four words of the current quarter-round
      if (set.length) {
        const pts = set.map((i) => [GX + (i % 4) * CS + CS / 2, GY + Math.floor(i / 4) * CS + CS / 2]);
        c.save(); c.globalAlpha *= a0 * 0.7; c.strokeStyle = colr; c.lineWidth = 3; c.setLineDash([6, 6]);
        c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.stroke(); c.restore();
      }
      E.chip(c, GX + 240, GY + 530, t < tc ? 'the 16 words' : isDiag ? 'diagonal round' : 'column round', { col: t < tc ? C.dim : colr, size: 24, a: a0, w: 300 });
      // the list of the 8 quarter-rounds
      const LX = 900;
      E.txt(c, 'ONE DOUBLE ROUND', LX, 270, { size: 20, w: 800, col: S.col, ls: 3, a: a0 });
      [...COLS, ...DIAG].forEach((g, n) => {
        const d = n >= 4;
        const tt = d ? td + (n - 4) * 0.75 : tc + n * 0.75;
        const p = clamp((t - tt) / 0.4);
        const active = set === g;
        const x = LX + (d ? 470 : 0), y = 330 + (n % 4) * 72;
        E.txt(c, 'QR(' + g.join(', ') + ')', x, y, { size: 30, w: 700, mono: true, col: active ? (d ? C.violet : S.col) : C.ink, a: a0 * p });
      });
      E.txt(c, 'columns', LX, 640, { size: 20, w: 600, col: S.col, a: a0 * clamp((t - tc) / 0.4) });
      E.txt(c, 'diagonals (wrapping around)', LX + 470, 640, { size: 20, w: 600, col: C.violet, a: a0 * clamp((t - td) / 0.4) });
      // beat 1: ×10
      const p1 = S.p(1, 0.6);
      const dr = clamp(Math.floor((t - S.w(1, 'Ten double rounds')) / 0.3) + 1, 0, 10);
      E.txt(c, 'double round × ' + dr + (dr === 10 ? '  =  20 rounds' : ''), LX + 450, 740, { size: 40, w: 800, col: dr === 10 ? S.col : C.ink, al: 'center', a: p1 * clamp(dr) });
      E.txt(c, 'every word ends up depending on every input word, key included', LX + 450, 810, { size: 22, w: 600, col: C.dim, al: 'center', a: S.pw(1, 'every word', 0.6) });
    },
  };

  // ================================================================ THE ADD-BACK
  SC.addback = {
    head: 'Why ChaCha20 {adds the input back}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const k = cur(S, 3);
      const CW = 136, CH = 58, GW = 4 * CW;
      const X1 = 100, X2 = 690, X3 = 1280, GY = 330;
      const keyHot = k === 1 && t > S.w(1, 'the key sits') ? [4, 5, 6, 7, 8, 9, 10, 11] : [];
      E.txt(c, 'input state', X1 + GW / 2, GY - 40, { size: 24, w: 800, col: C.ink, al: 'center', a: a0 });
      wordGrid(c, X1, GY, CW, CH, IN, kindCol, a0, { hot: keyHot });
      const pm = S.p(0, 0.8, 0.6);
      E.arrow(c, [[X1 + GW + 6, GY - 40], [X2 - 6, GY - 40]], pm, { col: S.col, lw: 3 });
      E.txt(c, 'copy → 20 rounds', (X1 + GW + X2) / 2, GY - 66, { size: 18, w: 700, col: S.col, al: 'center', a: a0 * pm });
      E.txt(c, 'after 20 rounds', X2 + GW / 2, GY - 40, { size: 24, w: 800, col: C.pink, al: 'center', a: a0 * pm });
      wordGrid(c, X2, GY, CW, CH, MIXED, () => C.pink, a0 * pm);
      // the output = mixed + input
      const po = S.pw(0, 'added back', 0.6);
      const dimOut = k === 1 ? 0.25 : 1;
      plus(c, (X2 + GW + X3) / 2, GY + 2 * CH, 16, C.gold, a0 * po * dimOut);
      E.txt(c, 'keystream block = mixed + input', X3 + GW / 2, GY - 40, { size: 24, w: 800, col: C.mint, al: 'center', a: a0 * po * dimOut });
      wordGrid(c, X3, GY, CW, CH, OUT, () => C.mint, a0 * po * dimOut);
      // beat 1: without the add-back, run the rounds backwards
      const pb = S.pw(1, 'runs backwards', 0.9, 0, ease.inOut);
      const ba = a0 * (k === 1 ? 1 : k === 2 ? 0.6 : 0);
      if (ba > 0) {
        E.txt(c, 'if this were the keystream…', X2 + GW / 2, GY + 4 * CH + 40, { size: 22, w: 700, col: C.red, al: 'center', a: ba * S.p(1, 0.5) });
        const pts = [[X2 + GW / 2, GY + 4 * CH + 70], [X2 + GW / 2, GY + 4 * CH + 130], [X1 + GW / 2, GY + 4 * CH + 130], [X1 + GW / 2, GY + 4 * CH + 10]];
        E.arrow(c, pts, pb, { col: C.red, lw: 3, dash: [10, 8], a: ba });
        E.txt(c, 'undo every step: subtract, XOR, rotate right', (X1 + X2 + GW) / 2, GY + 4 * CH + 160, { size: 22, w: 600, col: C.red, al: 'center', a: ba * pb });
        E.chip(c, X1 + GW / 2, GY + 4 * CH + 220, 'rows 2–3 = the key, exposed', { col: C.red, size: 22, a: ba * clamp(pb * 2 - 1), w: 380 });
      }
      // beat 2: with it, the attacker would need the input
      const p2 = S.p(2, 0.6);
      if (p2 > 0) {
        E.cross(c, X2 - 60, GY + 4 * CH + 130, 26, C.mint, p2, a0);
        E.para(c, 'Subtracting the input needs the input, and the input contains the key. Without it, the block can’t be undone.', X3, GY + 4 * CH + 50, 540, { size: 21, lh: 1.4, col: C.ink, a: a0 * p2 });
        E.chip(c, X3 + GW / 2, GY + 4 * CH + 220, 'same idea: SHA-256 feed-forward (Lecture 4)', { col: C.gold, size: 21, a: a0 * S.pw(2, 'feed-forward', 0.6), w: 520 });
      }
    },
  };

  // ================================================================ FROM STATE TO KEYSTREAM, AND THE LIMITS
  SC.limits = {
    head: 'From state to keystream, and the {limits}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const k = cur(S, 3);
      // word 0 out → 4 bytes little-endian
      const aT = a0 * (k >= 1 ? 0.55 : 1);
      E.txt(c, 'output word 0', 130, 260, { size: 20, w: 700, col: C.dim, a: aT });
      cell(c, 130, 280, 250, 60, h8(OUT[0]), C.mint, aT, { size: 28 });
      const pl = S.pw(0, 'little-endian', 0.9, 0, ease.inOut);
      const b4 = leBytes(OUT[0]);
      const pair = h8(OUT[0]).match(/../g);  // e4 e7 f1 10
      for (let i = 0; i < 4; i++) {
        const xs = 140 + i * 58, xt = 760 + (3 - i) * 66;
        cell(c, lerp(xs, xt, pl), lerp(345, 285, pl), 60, 46, pair[i], C.gold, aT * clamp(pl * 3), { size: 19, glow: 0.5 * (1 - pl) });
      }
      E.txt(c, '64 keystream bytes:', 760, 260, { size: 20, w: 700, col: C.dim, a: aT * pl });
      for (let i = 4; i < 16; i++) cell(c, 760 + i * 66, 285, 60, 46, hx(KSBYTES[i]), C.gold, aT * clamp(pl * 2 - 1 - i * 0.03), { size: 19 });
      E.txt(c, '…  (RFC 8439 §2.3.2)', 1820, 380, { size: 18, w: 600, col: C.faint, al: 'right', a: aT * pl });
      void b4;
      // blocks: counter 1, 2, 3, …
      const pb = S.pw(0, 'counter goes up', 0.6);
      for (let i = 0; i < 6; i++) {
        const q = clamp((t - S.w(0, 'counter goes up') - i * 0.25) / 0.4);
        const lab = i < 5 ? 'counter ' + (i + 1) : '…';
        cell(c, 130 + i * 285, 420, 265, 70, lab, i < 5 ? C.gold : C.dim, aT * q, { size: 22, mono: false, w: 700 });
        if (i < 5) E.txt(c, '64 bytes', 130 + i * 285 + 132, 512, { size: 18, w: 600, col: C.faint, al: 'center', a: aT * q });
      }
      void pb;
      // beat 1: the calculation
      const p1 = S.p(1, 0.6, 0, back);
      E.panel(c, 130, 560, 1690, 140, { tint: C.gold, glow: C.gold, glowA: 0.3 * (k === 1 ? 1 : 0), a: a0 * S.p(1, 0.5), r: 20 });
      E.txt(c, '2³² blocks  ×  64 bytes  =  2³⁸ bytes  =  256 GB per nonce', 975, 615, { size: 40, w: 800, col: C.ink, al: 'center', a: a0 * clamp(p1) });
      E.txt(c, '32-bit counter: after block 2³² − 1 it would wrap to 0 and repeat the keystream', 975, 668, { size: 21, w: 600, col: C.dim, al: 'center', a: a0 * S.p(1, 0.6, 1.2) });
      // beat 2: the nonce rule
      const p2 = S.p(2, 0.6);
      E.chip(c, 560, 790, 'nonce = message counter: 1, 2, 3, …  ✓ safest', { col: C.mint, size: 24, a: a0 * S.pw(2, 'A counter', 0.6), w: 680 });
      E.chip(c, 1380, 790, 'random 96-bit nonces: repeat likely near 2⁴⁸ messages', { col: C.orange, size: 24, a: a0 * S.pw(2, 'random 96-bit', 0.6), w: 760 });
      E.txt(c, 'birthday bound (Lecture 3): √(2⁹⁶) = 2⁴⁸', 1380, 850, { size: 20, w: 600, col: C.dim, al: 'center', a: a0 * S.pw(2, 'random 96-bit', 0.6, 0.8) });
      void p2;
    },
  };

  // ================================================================ SALSA20 AND XCHACHA20
  SC.variants = {
    head: 'The family: {Salsa20} and {XChaCha20}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      // Salsa20
      E.panel(c, 90, 230, 560, 400, { tint: C.orange, a: a0, r: 20 });
      E.txt(c, 'Salsa20', 130, 290, { size: 44, w: 800, col: C.orange, a: a0 });
      E.txt(c, 'the parent (Daniel Bernstein)', 130, 335, { size: 21, w: 600, col: C.dim, a: a0 });
      ['same ARX idea, 20 rounds', 'rotations 7, 9, 13, 18', 'ChaCha: more mixing per round'].forEach((s, i) => E.txt(c, '•  ' + s, 130, 400 + i * 55, { size: 22, w: 600, col: C.ink, a: a0 * S.p(0, 0.4, 0.5 + i * 0.4) }));
      // XChaCha20 flow
      const px = S.pw(0, 'X ChaCha twenty', 0.6);
      const RX = 700;
      E.panel(c, RX, 230, 1130, 400, { tint: S.col, a: a0 * px, glow: S.col, glowA: 0.3, r: 20 });
      E.txt(c, 'XChaCha20: a 192-bit (24-byte) nonce', RX + 30, 278, { size: 26, w: 800, col: S.col, a: a0 * px });
      const pf = S.pw(0, 'via a subkey', 0.6);
      cell(c, RX + 40, 330, 200, 60, 'key', C.orange, a0 * px, { size: 22, mono: false, w: 700 });
      cell(c, RX + 40, 410, 200, 60, 'nonce bytes 0–15', C.violet, a0 * px, { size: 19, mono: false, w: 700 });
      E.arrow(c, [[RX + 245, 400], [RX + 320, 400]], pf, { col: S.col, lw: 3 });
      E.node(c, RX + 325, 355, 220, 90, 'HChaCha20', { col: S.col, a: a0 * pf, size: 22 });
      E.arrow(c, [[RX + 550, 400], [RX + 620, 400]], pf, { col: S.col, lw: 3 });
      cell(c, RX + 625, 370, 180, 60, 'subkey', C.gold, a0 * pf, { size: 22, mono: false, w: 700 });
      cell(c, RX + 625, 470, 180, 60, 'bytes 16–23', C.violet, a0 * pf, { size: 19, mono: false, w: 700 });
      E.arrow(c, [[RX + 810, 440], [RX + 870, 440]], pf, { col: S.col, lw: 3 });
      E.node(c, RX + 875, 395, 220, 90, 'ChaCha20', { col: S.col, a: a0 * pf, size: 22 });
      E.txt(c, 'HChaCha20 = the ChaCha20 rounds, keeping 8 words, without the add-back', RX + 565, 590, { size: 19, w: 600, col: C.dim, al: 'center', a: a0 * pf });
      // beat 1: nonce sizes and birthday bounds
      const p1 = S.p(1, 0.6);
      const bars = [['ChaCha20: 96-bit nonce', 96, '2⁴⁸ messages', C.orange, 'pick a counter'], ['XChaCha20: 192-bit nonce', 192, '2⁹⁶ messages', C.mint, 'random is fine']];
      bars.forEach((b, i) => {
        const y = 690 + i * 90;
        const p = S.p(1, 0.8, i * 0.5);
        E.txt(c, b[0], 130, y + 20, { size: 22, w: 700, col: b[3], a: a0 * p1 });
        c.save(); c.globalAlpha *= a0 * p1; c.fillStyle = rgba(b[3], 0.55); E.rr(c, 520, y, 3.4 * b[1] * ease.out(p), 40, 8); c.fill(); c.restore();
        E.txt(c, 'repeat likely near ' + b[2] + ': ' + b[4], 540 + 3.4 * b[1], y + 20, { size: 21, w: 600, col: C.ink, a: a0 * p });
      });
      E.chip(c, 1640, 870, 'libsodium: yes · JDK: no', { col: C.dim, size: 20, a: a0 * S.pw(1, 'lib sodium', 0.6), w: 320 });
      void t;
    },
  };

  // ================================================================ AES-CTR
  SC.aesctr = {
    head: '{AES-CTR}: the other everyday stream cipher',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      // the CTR keystream
      const pk = S.pw(0, 'the other everyday', 0.6);
      E.txt(c, 'keystream block i = AES(K, nonce ‖ counter i)   (Lecture 6)', 960, 250, { size: 26, w: 700, col: S.col, al: 'center', a: a0 });
      for (let i = 0; i < 4; i++) {
        const x = 170 + i * 420, q = clamp((t - S.b(0) - 0.5 - i * 0.3) / 0.5);
        cell(c, x, 290, 300, 54, 'nonce ‖ ' + (i + 1), C.violet, a0 * q, { size: 22, mono: false, w: 700 });
        E.arrow(c, [[x + 150, 348], [x + 150, 378]], q, { col: C.dim, lw: 2.5 });
        E.node(c, x + 70, 382, 160, 60, 'AES_K', { col: S.col, a: a0 * q, size: 22 });
        E.arrow(c, [[x + 150, 446], [x + 150, 476]], q, { col: C.dim, lw: 2.5 });
        cell(c, x, 480, 300, 50, '16 keystream bytes', C.gold, a0 * q, { size: 19, mono: false, w: 700 });
      }
      const rules = [['unique nonce', 'unique nonce'], ['malleable', 'malleable'], ['no integrity', 'no integrity']];
      rules.forEach((r, i) => E.chip(c, 560 + i * 400, 590, r[0], { col: C.red, size: 23, hollow: true, glow: false, a: a0 * S.pw(0, r[1], 0.5), w: 300 }));
      // beat 1: speed (illustrative)
      const p1 = S.p(1, 0.6);
      const groups = [['with AES instructions', 'With A E S instructions', [['AES-CTR', 0.95, S.col], ['ChaCha20', 0.6, C.gold]]], ['without them', 'Without them', [['AES-CTR', 0.25, S.col], ['ChaCha20', 0.6, C.gold]]]];
      E.txt(c, 'SPEED (ILLUSTRATIVE)', 130, 660, { size: 18, w: 800, col: C.dim, ls: 3, a: a0 * p1 });
      groups.forEach((g, gi) => {
        const pg = S.pw(1, g[1], 0.8);
        const x = 130 + gi * 560, y = 700;
        E.txt(c, g[0], x, y, { size: 21, w: 700, col: C.ink, a: a0 * pg });
        g[2].forEach((b, bi) => {
          const by = y + 30 + bi * 52;
          E.txt(c, b[0], x, by + 17, { size: 18, w: 700, col: b[2], a: a0 * pg });
          c.save(); c.globalAlpha *= a0 * pg; c.fillStyle = rgba(b[2], 0.6); E.rr(c, x + 110, by, 400 * b[1] * ease.out(pg), 34, 8); c.fill(); c.restore();
        });
      });
      // beat 2: per-nonce limits
      const p2 = S.p(2, 0.6);
      const LX = 1270;
      E.panel(c, LX, 650, 560, 230, { tint: C.gold, a: a0 * p2, r: 18 });
      E.txt(c, 'PER-NONCE LIMIT', LX + 30, 685, { size: 18, w: 800, col: C.gold, ls: 3, a: a0 * p2 });
      E.txt(c, 'AES-CTR, 12 B nonce + 4 B counter', LX + 30, 730, { size: 20, w: 700, col: S.col, a: a0 * p2 });
      E.txt(c, '2³² × 16 B = 64 GB', LX + 30, 765, { size: 26, w: 800, col: C.ink, a: a0 * S.pw(2, '64 gigabytes', 0.5) });
      E.txt(c, 'ChaCha20, 4 B counter', LX + 30, 815, { size: 20, w: 700, col: C.gold, a: a0 * p2 });
      E.txt(c, '2³² × 64 B = 256 GB', LX + 30, 850, { size: 26, w: 800, col: C.ink, a: a0 * S.pw(2, 'gets 256', 0.5) });
    },
  };

  // ================================================================ JAVA
  const JCODE = [
    'SecretKey key = KeyGenerator.getInstance("ChaCha20").generateKey();',
    'byte[] nonce = new byte[12];',
    'new SecureRandom().nextBytes(nonce);             // fresh per message',
    '',
    'Cipher c = Cipher.getInstance("ChaCha20");',
    'c.init(Cipher.ENCRYPT_MODE, key, new ChaCha20ParameterSpec(nonce, 1));',
    'byte[] ct = c.doFinal(plaintext);',
    '',
    '// send nonce + ct, and add a MAC (Lecture 5): no integrity yet',
  ];
  SC.java = {
    head: 'ChaCha20 in {Java} (JDK 11+)',
    draw(c, S) {
      const a0 = S.at(0, 0.6);
      const k = cur(S, 2);
      const hl = {};
      (k === 0 ? (S.t > S.w(0, 'fresh 12-byte') ? [1, 2, 4, 5] : [4, 5]) : [8]).forEach((i) => (hl[i] = S.col));
      E.codeCard(c, JCODE, 130, 240, 1660, { size: 25, title: 'ChaChaDemo.java', hl, hlW: 1620, col: S.col, glow: true, a: a0 });
      const chips = [['key: 32 bytes (256 bits)', 'Since J D K', C.orange], ['nonce: 12 bytes, never reused', 'fresh 12-byte', C.violet], ['counter: the first block number', 'starting counter', C.gold]];
      chips.forEach((ch, i) => E.chip(c, 380 + i * 580, 720, ch[0], { col: ch[2], size: 22, a: S.pw(0, ch[1], 0.5), w: 520 }));
      const p1 = S.p(1, 0.5, 0, back);
      E.chip(c, 960, 830, 'plain ChaCha20 = confidentiality only: pay 100 → pay 900 still works', { col: C.red, size: 25, a: clamp(p1), s: 0.75 + 0.25 * p1 });
    },
  };

  // ================================================================ THE TOY, CHECKED
  const TCODE = [
    'int[] x = in.clone();                 // in: constants, key, counter, nonce',
    'for (int r = 0; r < 10; r++) {        // 10 double rounds',
    '  qr(x,0,4,8,12); qr(x,1,5,9,13); qr(x,2,6,10,14); qr(x,3,7,11,15);',
    '  qr(x,0,5,10,15); qr(x,1,6,11,12); qr(x,2,7,8,13); qr(x,3,4,9,14);',
    '}',
    'for (int i = 0; i < 16; i++) out.putInt(x[i] + in[i]);   // add-back, LE',
    '',
    'byte[] toy = encrypt(key, 1, nonce, sunscreen);',
    'byte[] jdk = cipher.doFinal(sunscreen);  // Cipher "ChaCha20"',
    'System.out.println(Arrays.equals(toy, jdk));',
  ];
  SC.toy = {
    head: 'A toy ChaCha20, checked against the {JDK}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const hl = {};
      (t < S.w(0, 'sample sentence') ? [1, 2, 3, 5] : [7, 8, 9]).forEach((i) => (hl[i] = S.col));
      E.codeCard(c, TCODE, 90, 230, 1180, { size: 21, title: 'ToyChaCha.java', hl, hlW: 1140, col: S.col, glow: true, a: a0 });
      const p2 = S.pw(0, 'sample sentence', 0.6);
      E.panel(c, 1320, 230, 510, 470, { tint: C.mint, glow: C.mint, glowA: 0.4 * p2, a: p2, r: 22 });
      E.txt(c, 'OUTPUT (first 16 bytes)', 1350, 270, { size: 20, w: 800, col: C.mint, ls: 2, a: p2 });
      const CT = '6e2e359a2568f98041ba0728dd0d6981';
      [['toy', CT], ['JDK', CT], ['RFC', CT]].forEach((r, i) => {
        const p = clamp((t - S.w(0, 'sample sentence') - 1 - i * 0.4) / 0.5);
        E.txt(c, r[0], 1350, 330 + i * 90, { size: 20, w: 800, col: C.dim, a: p2 * p });
        E.txt(c, r[1].slice(0, 16), 1430, 320 + i * 90, { size: 22, w: 700, mono: true, col: C.ink, a: p2 * p });
        E.txt(c, r[1].slice(16), 1430, 350 + i * 90, { size: 22, w: 700, mono: true, col: C.ink, a: p2 * p });
      });
      const pt = S.pw(0, 'identical', 0.5);
      E.txt(c, 'true', 1350, 630, { size: 30, w: 800, mono: true, col: C.mint, a: p2 * pt });
      E.check(c, 1500, 630, 30, C.mint, pt, p2);
      E.txt(c, "RFC 8439 §2.4.2: \"Ladies and Gentlemen of the class of '99 …\"", 680, 810, { size: 20, w: 600, col: C.faint, al: 'center', a: a0 * p2 });
      E.chip(c, 1575, 800, 'real code: always Cipher', { col: C.mint, size: 22, a: S.pw(1, 'call Cipher', 0.6), w: 360 });
    },
  };

  // ================================================================ WHERE YOU'LL MEET IT
  SC.meet = {
    head: "Where you'll {meet} it",
    draw(c, S) {
      const items = [
        ['📱', 'Phones & small chips', 'no AES hardware → TLS and VPNs pick ChaCha20', 0, 'phones'],
        ['🎲', 'Random number generators', "the Linux kernel's runs on ChaCha20", 1, 'random number'],
        ['🔍', 'Code review', 'RC4 anywhere · a fixed or reused nonce', 1, 'code review'],
      ];
      items.forEach((it, i) => {
        const p = S.pw(it[3], it[4], 0.6, 0, back);
        if (p <= 0) return;
        const x = 130 + i * 560, y = 300;
        c.save(); c.translate(x + 250, y + 150); c.scale(0.8 + 0.2 * p, 0.8 + 0.2 * p);
        E.panel(c, -250, -150, 500, 300, { tint: S.col, a: clamp(p), r: 22 });
        E.emoji(c, it[0], 0, -60, 64, clamp(p));
        E.txt(c, it[1], 0, 30, { size: 28, w: 800, al: 'center', a: clamp(p) });
        E.para(c, it[2], -215, 75, 430, { size: 21, col: C.dim, a: clamp(p), lh: 1.35 });
        c.restore();
      });
    },
  };

  // ================================================================ RECAP
  SC.recap = {
    noHeader: true,
    draw(c, S) {
      const t = S.t;
      hexRain(c, t, { a: 0.35 });
      E.txt(c, 'RECAP', E.W / 2, 250, { size: 28, w: 800, col: S.col, al: 'center', ls: 8, a: S.at(0, 0.6) });
      const rows = [
        ['ciphertext = plaintext ⊕ keystream', 'Keystream', C.cyan],
        ['never reuse a nonce: C1 ⊕ C2 = P1 ⊕ P2', 'never reuse', C.red],
        ['RC4: biased, banned (RFC 7465)', 'banned', C.orange],
        ['ChaCha20: ARX rounds + add-back, 256 GB per nonce', 'A R X', C.gold],
        ['AES-CTR: the pick with AES hardware', 'shines', C.pink],
      ];
      rows.forEach((r, i) => {
        const p = S.pw(0, r[1], 0.6, 0, back);
        E.chip(c, E.W / 2, 340 + i * 78, r[0], { col: r[2], size: 28, a: clamp(p), s: 0.8 + 0.2 * p, w: 1000 });
      });
      E.txt(c, 'Cryptography for Programmers  ·  Lecture 8  ·  Stream Ciphers: RC4, ChaCha20 & AES-CTR', E.W / 2, 800, { size: 24, w: 600, al: 'center', col: C.dim, a: clamp((t - S.w(0, 'banned') - 0.4) / 0.8), ls: 2 });
    },
  };
})();
