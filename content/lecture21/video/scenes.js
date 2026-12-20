/* Lecture 21 video scenes (Payments & Banking Crypto). Registered with LV.def(21); see tools/video/README.md.
   Each scene: draw(c, S, E). S = scene clock (see engine.js sceneCtx). Every frame is a pure function of S.t. */
(function () {
  'use strict';
  const SC = window.LV.def(21);
  const E = window.ENGINE;
  const { C, clamp, lerp, ease, rnd, rgba, mixc } = E;
  const PAL = [C.cyan, C.orange, C.gold, C.pink, C.violet, C.mint];
  const back = (x) => (x <= 0 ? 0 : ease.back(x));
  const HEX = '0123456789ABCDEF';
  // ISO 9564 format 0 worked example (PIN 1234, PAN 43219876543210987), checked with JDK 21 (PinBlock.java)
  const PAN = '43219876543210987';
  const PINF = '041234FFFFFFFFFF';
  const PANF = '0000987654321098';
  const BLOCK = '0412AC89ABCDEF67';
  const ENC = 'C967C8198151A458'; // 3DES/ECB of BLOCK under the test key in PinBlock.java
  // Toy chain output (ToyTxnKeys.java, all-zero demo base key, serial 1001)
  const TOY = ['c953e136ceb88225', 'd97e29e3abfadb36', 'c1552cef4a5ce6d0'];
  // Key components and their XOR, with the 3DES key check value (computed with JDK 21)
  const COMP = ['1F2E3D4C5B6A7988…', '8796A5B4C3D2E1F0…', '3C4D5E6F708192A3…'];
  const KEYX = 'A4F5C697E8390ADB…';
  const KCV = '52BA00';

  const hexRnd = (n, seed, k) => { let s = ''; for (let i = 0; i < n; i++) s += HEX[Math.floor(rnd(i + k * 31, seed) * 16)]; return s; };
  function lesson(c, x, y, w, label, text, col, a, size) {
    if (a <= 0) return;
    E.panel(c, x, y, w, 76, { tint: col, glow: col, glowA: 0.7 * a, a, r: 38 });
    const lw = E.txt(c, label, x + 34, y + 38, { size: 22, w: 800, col, ls: 3, a });
    E.txt(c, text, x + 34 + lw + 24, y + 38, { size: size || 26, w: 700, a });
  }
  function popChip(c, x, y, label, col, p, size, o = {}) {
    if (p <= 0) return;
    E.chip(c, x, y, label, Object.assign({ col, size: size || 22, a: clamp(p), s: 0.7 + 0.3 * p }, o));
  }
  // A payment card drawn as a rounded rectangle with a chip
  function card(c, x, y, w, col, a, o = {}) {
    if (a <= 0) return;
    const h = w * 0.63;
    E.panel(c, x, y, w, h, { tint: col, glow: o.glow ? col : null, glowA: o.glow || 0, a, r: 22 });
    if (o.stripe) { c.save(); c.globalAlpha = a; c.fillStyle = rgba(C.ink, 0.55); c.fillRect(x + 4, y + h * 0.18, w - 8, h * 0.2); c.restore(); }
    if (o.chip) { c.save(); c.globalAlpha = a; c.fillStyle = rgba(C.gold, 0.85); E.rr(c, x + 34, y + h * 0.3, w * 0.16, h * 0.24, 8); c.fill(); c.restore(); }
    if (o.pan) E.txt(c, o.pan, x + 34, y + h * 0.72, { size: o.size || 26, w: 700, mono: true, a });
    if (o.label) E.txt(c, o.label, x + w - 30, y + 34, { size: 16, w: 800, al: 'right', col, ls: 3, a });
  }

  // ================================================================ TITLE
  SC.title = {
    noHeader: true,
    draw(c, S) {
      const t = S.t;
      const pk = S.at(0.1, 0.8);
      E.txt(c, 'CRYPTOGRAPHY FOR PROGRAMMERS  ·  LECTURE 21', E.W / 2, 220 - (1 - pk) * 10, { size: 24, w: 700, al: 'center', col: C.cyan, ls: 6, a: pk });
      const pt = back(S.at(0.3, 0.9));
      c.save(); c.translate(E.W / 2, 345); c.scale(0.85 + 0.15 * pt, 0.85 + 0.15 * pt);
      E.txt(c, 'Payments & Banking Crypto', 0, 0, { size: 104, w: 800, al: 'center', grad: [C.cyan, C.gold, C.orange], a: clamp(pt), glow: 26, glowCol: rgba(C.gold, 0.5) });
      c.restore();
      const ul = S.at(1.0, 1.2, ease.inOut);
      c.save();
      const g = c.createLinearGradient(E.W / 2 - 460, 0, E.W / 2 + 460, 0);
      g.addColorStop(0, rgba(C.cyan, 0)); g.addColorStop(0.5, rgba(C.gold, 0.9)); g.addColorStop(1, rgba(C.orange, 0));
      c.fillStyle = g; c.fillRect(E.W / 2 - 460 * ul, 405, 920 * ul, 3);
      c.restore();
      const ps = S.at(1.2, 0.9);
      E.txt(c, 'Chips, PIN blocks, DUKPT, key blocks and tokens', E.W / 2, 460 + (1 - ps) * 10, { size: 34, w: 500, al: 'center', col: C.dim, a: ps, ls: 1 });
      // beat 0: the payment chain, a dot travelling along it
      const nodes = [['card', '💳'], ['terminal', '🏪'], ['acquirer', '🏢'], ['network', '🌐'], ['issuer', '🏦']];
      const pc = S.p(0, 0.8, 1.4);
      const y = 640;
      nodes.forEach((n, i) => {
        const p = back(clamp((t - S.b(0) - 1.4 - i * 0.15) / 0.5));
        if (p <= 0) return;
        const x = 250 + i * 355;
        E.node(c, x - 120, y - 60, 240, 120, n[0], { col: PAL[i], icon: n[1], a: clamp(p) });
        if (i < 4) E.arrow(c, [[x + 125, y], [x + 230, y]], clamp(p), { col: rgba(C.gold, 0.6), lw: 2.5 });
      });
      if (pc > 0) {
        const u = ((t - S.b(0)) % 2.6) / 2.6;
        E.dot(c, lerp(370, 1550, ease.inOut(u)), y + 85, 9, C.gold, pc, true);
      }
      // beat 1: what runs along the chain
      const items = [['chip computes a MAC', 'mack', C.orange, 410], ['PIN travels encrypted', 'travels encrypted', C.gold, 960], ['a key per transaction', 'keys change', C.pink, 1510]];
      items.forEach((it) => popChip(c, it[3], 820, it[0], it[2], S.pw(1, it[1], 0.6, 0, back), 26));
    },
  };

  // ================================================================ PCI
  SC.pci = {
    head: 'Card data and {PCI DSS} scope',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      card(c, 120, 240, 520, C.cyan, a0, { chip: true, pan: '4111 1111 1111 1111', size: 34, label: 'TEST CARD' });
      E.txt(c, 'PAN: primary account number', 380, 610, { size: 22, w: 700, al: 'center', col: C.cyan, a: S.pw(0, 'primary account', 0.5) });
      // beat 1: the scope ring around systems that touch the PAN
      const p1 = S.p(1, 0.7);
      if (p1 > 0) {
        const sys = [['checkout API', 920, 300], ['orders DB', 1250, 300], ['logs', 920, 470], ['support tool', 1250, 470], ['analytics', 1680, 385]];
        const inScope = [1, 1, 1, 1, 0.45];
        c.save(); c.globalAlpha = p1 * 0.9;
        c.setLineDash([12, 10]); c.lineDashOffset = -t * 30; c.strokeStyle = rgba(C.cyan, 0.8); c.lineWidth = 3;
        E.rr(c, 760, 240, 760, 330, 40); c.stroke(); c.restore();
        E.txt(c, 'never sees a PAN: out', 1680, 490, { size: 18, w: 600, al: 'center', col: C.faint, a: S.pw(1, 'scope', 0.5) });
        E.txt(c, 'PCI DSS SCOPE', 770, 270, { size: 18, w: 800, col: C.cyan, ls: 3, a: p1 });
        sys.forEach((s, i) => {
          const p = back(clamp((t - S.w(1, 'stores') - i * 0.15) / 0.5));
          E.node(c, s[1] - 130, s[2] - 10, 260, 80, s[0], { col: inScope[i] > 0.5 ? C.cyan : C.faint, a: clamp(p) * inScope[i] + 0.0, size: 22 });
        });
        E.txt(c, 'stores · processes · transmits, plus what connects to them', 1140, 610, { size: 20, w: 600, al: 'center', col: C.dim, a: S.pw(1, 'scope', 0.5) });
      }
      // beat 2: a stored PAN must be unreadable
      const p2 = S.p(2, 0.6);
      if (p2 > 0) {
        E.panel(c, 120, 660, 820, 220, { tint: C.mint, a: p2 });
        E.txt(c, 'A STORED PAN MUST BE UNREADABLE', 150, 695, { size: 18, w: 800, col: C.mint, ls: 3, a: p2 });
        [['encrypted', 'encrypted'], ['truncated  411111…1111', 'truncated'], ['tokenised', 'tokenised'], ['keyed hash', 'keyed hash']].forEach((k, i) => {
          popChip(c, 330 + (i % 2) * 400, 760 + Math.floor(i / 2) * 70, k[0], C.mint, S.pw(2, k[1], 0.5, 0, back), 22);
        });
      }
      // beat 3: never store
      const p3 = S.p(3, 0.6);
      if (p3 > 0) {
        E.panel(c, 990, 660, 820, 220, { tint: C.red, glow: C.red, glowA: 0.25 * p3, a: p3 });
        E.txt(c, 'NEVER AFTER AUTHORISATION, NOT EVEN ENCRYPTED', 1020, 695, { size: 18, w: 800, col: C.red, ls: 2, a: p3 });
        [['CVV2', 'C V V two'], ['track data', 'track data'], ['PIN blocks', 'pin blocks']].forEach((k, i) => {
          const p = S.pw(3, k[1], 0.5, 0, back);
          popChip(c, 1140 + i * 250, 770, k[0], C.red, p, 24);
          E.cross(c, 1140 + i * 250, 836, 26, C.red, S.pw(3, 'never', 0.4, 0.3 + i * 0.1), 0.9);
        });
      }
    },
  };

  // ================================================================ STRIPE vs CHIP
  SC.stripe = {
    head: 'A stripe is {static}; a chip answers with a {cryptogram}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const dimL = 1 - 0.45 * S.p(1, 0.6);
      E.panel(c, 110, 220, 820, 660, { tint: C.red, a: a0 * dimL });
      E.txt(c, 'MAGNETIC STRIPE', 140, 256, { size: 18, w: 800, col: C.red, ls: 3, a: a0 * dimL });
      card(c, 150, 300, 340, C.red, a0 * dimL, { stripe: true, pan: '4111 … 1111', size: 22 });
      // three swipes, identical data each time
      const track = ';4111…1111=2812…?';
      for (let i = 0; i < 3; i++) {
        const p = clamp((t - S.b(0) - 0.6 - i * 0.5) / 0.4);
        E.txt(c, 'swipe ' + (i + 1) + ':  ' + track, 530, 330 + i * 60, { size: 22, w: 700, mono: true, col: i ? C.dim : C.ink, a: p * dimL });
      }
      E.chip(c, 720, 520, 'same data every time', { col: C.red, size: 22, a: S.p(0, 0.5, 2.0) * dimL });
      const pcl = S.pw(0, 'write a clone', 0.7, 0, back);
      if (pcl > 0) {
        E.emoji(c, '🕵️', 300, 690, 64, clamp(pcl) * dimL);
        E.arrow(c, [[360, 690], [500, 690]], clamp(pcl), { col: C.red, lw: 3, a: dimL });
        card(c, 520, 620, 230, C.red, clamp(pcl) * dimL, { stripe: true });
        E.txt(c, 'CLONE', 635, 790, { size: 18, w: 800, al: 'center', col: C.red, ls: 3, a: clamp(pcl) * dimL });
        E.check(c, 810, 690, 36, C.red, S.pw(0, 'write a clone', 0.5, 0.5), dimL);
      }
      // right: the chip
      const p1 = S.p(1, 0.6);
      if (p1 > 0) {
        E.panel(c, 990, 220, 820, 660, { tint: C.orange, glow: C.orange, glowA: 0.3 * p1, a: p1 });
        E.txt(c, 'EMV CHIP', 1020, 256, { size: 18, w: 800, col: C.orange, ls: 3, a: p1 });
        card(c, 1030, 300, 340, C.orange, p1, { chip: true, pan: '4111 … 1111', size: 22 });
        const pk = S.pw(1, 'secret key', 0.6, 0, back);
        E.emoji(c, '🔑', 1300, 400, 44 * (0.6 + 0.4 * clamp(pk)), clamp(pk));
        E.txt(c, 'unique card key, never leaves the chip', 1410, 380, { size: 20, w: 700, col: C.orange, a: S.pw(1, 'unique', 0.5) });
        E.txt(c, 'tamper-resistant hardware', 1410, 420, { size: 20, w: 600, col: C.dim, a: S.pw(1, 'hardware', 0.5) });
      }
      for (let i = 0; i < 3; i++) {
        const p = clamp((t - S.w(2, 'fresh cryptogram') - i * 0.6) / 0.5);
        if (p <= 0) continue;
        E.txt(c, 'purchase ' + (i + 1) + ':', 1030, 560 + i * 60, { size: 22, w: 700, col: C.dim, a: p });
        E.txt(c, hexRnd(16, 7, i), 1200, 560 + i * 60, { size: 26, w: 700, mono: true, col: C.gold, a: p });
      }
      E.chip(c, 1400, 780, 'different every time; a copy can’t make the next one', { col: C.mint, size: 22, a: S.p(2, 0.6, 2.2) });
    },
  };

  // ================================================================ ARQC / ARPC
  SC.arqc = {
    head: 'The {ARQC}: a MAC over this transaction',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      // three columns
      E.panel(c, 110, 220, 440, 560, { tint: C.cyan, a: a0 });
      E.txt(c, 'TERMINAL', 140, 256, { size: 18, w: 800, col: C.cyan, ls: 3, a: a0 });
      E.panel(c, 660, 220, 560, 560, { tint: C.orange, a: a0 });
      E.txt(c, 'CARD (CHIP)', 690, 256, { size: 18, w: 800, col: C.orange, ls: 3, a: a0 });
      E.panel(c, 1330, 220, 480, 560, { tint: C.violet, a: a0 });
      E.txt(c, "ISSUER'S HSM", 1360, 256, { size: 18, w: 800, col: C.violet, ls: 3, a: a0 });
      // beat 0: transaction data, sent to the card
      const data = [['amount', '25.00'], ['currency', 'EUR'], ['date', '2026-12-17'], ['unpredictable no.', '9F3A12C4']];
      const move = ease.inOut(S.p(0, 1.0, 2.6));
      data.forEach((d, i) => {
        const p = clamp((t - S.b(0) - 0.3 - i * 0.35) / 0.4);
        if (p <= 0) return;
        const y = 320 + i * 62;
        E.txt(c, d[0], 140, y, { size: 20, w: 600, col: C.dim, a: p });
        E.txt(c, d[1], 520, y, { size: 22, w: 700, al: 'right', mono: true, col: i === 3 ? C.gold : C.ink, a: p });
      });
      if (move > 0 && move < 1) E.dot(c, lerp(550, 660, move), 410, 8, C.cyan, 1, true);
      // beat 1: session key from card key + ATC
      const p1 = S.p(1, 0.6);
      if (p1 > 0) {
        E.node(c, 690, 300, 220, 70, 'card key', { col: C.orange, icon: '🔑', a: p1, size: 22 });
        E.node(c, 970, 300, 220, 70, 'ATC = 0042', { col: C.orange, a: S.pw(1, 'transaction counter', 0.5), mono: true, size: 22 });
        const pd = S.pw(1, 'session key', 0.6);
        E.arrow(c, [[800, 375], [880, 430]], pd, { col: C.orange, lw: 2.5 });
        E.arrow(c, [[1080, 375], [1000, 430]], pd, { col: C.orange, lw: 2.5 });
        E.node(c, 800, 435, 280, 64, 'session key', { col: C.gold, a: pd, size: 22, hot: 0.4 * pd });
      }
      // beat 2: MAC over data -> ARQC
      const p2 = S.p(2, 0.6);
      if (p2 > 0) {
        E.arrow(c, [[940, 505], [940, 545]], p2, { col: C.gold, lw: 2.5 });
        E.node(c, 760, 550, 360, 70, 'MAC(session key, data)', { col: C.gold, a: p2, mono: true, size: 20 });
        const pa = S.pw(2, 'A R Q C', 0.6, 0, back);
        popChip(c, 940, 680, 'ARQC  7E21 D0B9 44A6 1C3F', C.gold, pa, 22, { mono: true });
      }
      // beat 3: travels to issuer, recomputed, check; replay fails
      const p3 = S.p(3, 0.6);
      if (p3 > 0) {
        const mv = ease.inOut(S.p(3, 1.2));
        E.dot(c, lerp(1120, 1350, mv), 680, 9, C.gold, mv < 1 ? 1 : 0, true);
        E.txt(c, 're-derive session key', 1360, 320, { size: 22, w: 700, col: C.violet, a: S.pw(3, 're-derives', 0.5) });
        E.txt(c, 'recompute MAC', 1360, 370, { size: 22, w: 700, col: C.violet, a: S.pw(3, 'checks the mack', 0.5) });
        const pc = S.pw(3, 'checks the mack', 0.5, 0.5);
        E.check(c, 1400, 440, 34, C.mint, pc, 1);
        E.txt(c, 'match: genuine chip', 1440, 440, { size: 22, w: 700, col: C.mint, a: pc });
        const pr = S.pw(3, 'replayed', 0.5);
        E.panel(c, 1360, 500, 420, 120, { tint: C.red, a: pr });
        E.txt(c, 'replay of an old ARQC', 1380, 535, { size: 20, w: 700, col: C.red, a: pr });
        E.txt(c, 'ATC 0041, old number', 1380, 580, { size: 20, w: 600, mono: true, col: C.dim, a: pr });
        E.cross(c, 1730, 560, 40, C.red, S.pw(3, 'moved on', 0.5), 1);
      }
      // beat 4: ARPC back to the card
      const p4 = S.p(4, 0.6);
      if (p4 > 0) {
        const mv = ease.inOut(S.p(4, 1.2, 0.3));
        E.arrow(c, [[1560, 790], [1560, 830], [940, 830], [940, 790]], mv, { col: C.violet, lw: 3 });
        popChip(c, 1250, 830, 'ARPC: the reply really came from the issuer', C.violet, S.pw(4, 'A R P C', 0.6, 0, back), 22);
      }
      E.txt(c, '(values illustrative)', 1800, 880, { size: 16, w: 600, al: 'right', col: C.faint, a: p2 });
    },
  };

  // ================================================================ PIN BLOCK (format 0, worked)
  SC.pinblock = {
    head: 'ISO 9564 {format 0}: PIN field XOR PAN field',
    draw(c, S) {
      const t = S.t;
      const X0 = 400, CW = 84, BW = 72;
      const cx = (i) => X0 + i * CW + BW / 2;
      const a0 = S.at(0, 0.6);
      // beat 0: 8 bytes = 16 hex digits
      E.txt(c, 'PIN BLOCK = 8 BYTES = 16 HEX DIGITS', E.W / 2, 240, { size: 20, w: 800, al: 'center', col: C.gold, ls: 3, a: a0 * (1 - S.p(2, 0.4)) });
      // beat 0: sixteen empty slots, waiting
      const pe0 = a0 * (1 - S.p(1, 0.5));
      if (pe0 > 0) {
        for (let i = 0; i < 16; i++) E.panel(c, X0 + i * CW, 690 - 36, BW, 72, { tint: C.gold, a: pe0 * clamp((S.t - 0.3 - i * 0.05) / 0.3), r: 12 });
        E.txt(c, 'one DES block: 64 bits', E.W / 2, 800, { size: 26, w: 700, al: 'center', col: C.dim, a: pe0 * S.at(1.2, 0.5) });
        E.emoji(c, '🔢', E.W / 2, 450, 110, pe0);
      }
      // rows
      function row(str, y, col, pFn, o = {}) {
        for (let i = 0; i < 16; i++) {
          const p = pFn(i);
          if (p <= 0) continue;
          const hot = o.hot ? o.hot(i) : 0;
          E.panel(c, X0 + i * CW, y - 36, BW, 72, { tint: col, glow: hot ? col : null, glowA: hot, a: clamp(p), r: 12 });
          E.txt(c, str[i], cx(i), y, { size: 36, w: 800, al: 'center', mono: true, col: o.tc ? o.tc(i) : C.ink, a: clamp(p) });
        }
      }
      const yPin = 380, yPan = 520, yRes = 690;
      // PIN field
      E.txt(c, 'PIN field', 110, yPin, { size: 26, w: 800, col: C.gold, a: S.p(1, 0.5) });
      E.txt(c, 'PIN 1234', 110, yPin + 34, { size: 20, w: 600, mono: true, col: C.dim, a: S.p(1, 0.5) });
      const order = [[0, 'zero'], [1, 'length four'], [2, 'the digits'], [6, 'F fill']];
      const pinAt = (i) => { const k = i === 0 ? 0 : i === 1 ? 1 : i < 6 ? 2 : 3; return back(S.pw(1, order[k][1], 0.5, (i - order[k][0]) * 0.06)); };
      row(PINF, yPin, C.gold, pinAt, { tc: (i) => (i > 5 ? C.dim : C.ink) });
      const labs = [[0, 0, 'format'], [1, 1, 'length'], [2, 5, 'PIN'], [6, 15, 'F fill']];
      labs.forEach((l, k) => {
        const p = S.pw(1, order[k][1], 0.5) * (1 - S.p(3, 0.5));
        E.txt(c, l[2], (cx(l[0]) + cx(l[1])) / 2, yPin - 58, { size: 18, w: 700, al: 'center', col: C.gold, a: p });
      });
      // PAN above the PAN field, aligned so digit i sits over cell i
      const p2 = S.p(2, 0.5);
      if (p2 > 0) {
        E.txt(c, 'PAN', 110, 270, { size: 22, w: 800, col: C.cyan, a: p2 });
        const pSel = S.pw(2, 'rightmost twelve', 0.5);
        const pChk = S.pw(2, 'without the check digit', 0.5);
        for (let i = 0; i < PAN.length; i++) {
          const sel = i >= 4 && i <= 15;
          const col = i === 16 ? mixc(C.ink, C.red, pChk) : sel ? mixc(C.ink, C.cyan, pSel) : mixc(C.ink, C.faint, pSel);
          E.txt(c, PAN[i], cx(i), 270, { size: 30, w: 800, al: 'center', mono: true, col, a: p2 });
        }
        if (pChk > 0) { E.cross(c, cx(16), 270, 30, C.red, pChk, 1); E.txt(c, 'check digit', cx(16), 312, { size: 16, w: 700, al: 'center', col: C.red, a: pChk }); }
        if (pSel > 0) { c.save(); c.globalAlpha = pSel * 0.8; c.strokeStyle = C.cyan; c.lineWidth = 2; E.rr(c, X0 + 4 * CW - 6, 244, 12 * CW, 52, 10); c.stroke(); c.restore(); }
      }
      E.txt(c, 'PAN field', 110, yPan, { size: 26, w: 800, col: C.cyan, a: S.p(2, 0.5) });
      row(PANF, yPan, C.cyan, (i) => (i < 4 ? back(S.pw(2, 'four zeros', 0.5, i * 0.06)) : back(S.pw(2, 'rightmost twelve', 0.5, (i - 4) * 0.05))));
      // beat 3: XOR digit by digit
      const p3 = S.p(3, 0.4);
      if (p3 > 0) {
        c.save(); c.globalAlpha = p3; c.fillStyle = rgba(C.ink, 0.35); c.fillRect(X0, yPan + 60, 16 * CW - 12, 2); c.restore();
        E.txt(c, '⊕', X0 - 50, yPan + 60, { size: 40, w: 800, al: 'center', col: C.gold, a: p3 });
        E.txt(c, 'PIN block', 110, yRes, { size: 26, w: 800, col: C.mint, a: p3 });
      }
      const xorStart = S.b(3) + 0.4;
      const stepT = 0.28;
      const cur = Math.floor((t - xorStart) / stepT);
      row(BLOCK, yRes, C.mint, (i) => back(clamp((t - xorStart - i * stepT) / 0.35)), { hot: (i) => (i === cur ? 0.7 : (i === 4 || i === 5) && S.p(3, 0.4) > 0 && cur < 16 ? 0.25 : 0) });
      // highlight the 34 ⊕ 98 example
      const pe = S.pw(3, 'gives A C', 0.5) * (1 - S.p(4, 0.5));
      if (pe > 0) {
        [yPin, yPan, yRes].forEach((y) => { c.save(); c.globalAlpha = pe; c.strokeStyle = C.pink; c.lineWidth = 3; E.rr(c, X0 + 4 * CW - 6, y - 42, 2 * CW, 84, 14); c.stroke(); c.restore(); });
        E.chip(c, cx(4) + CW / 2, yRes + 85, '3 ⊕ 9 = A    4 ⊕ 8 = C', { col: C.pink, size: 24, a: pe, mono: true });
      }
      // beat 4: result, encrypted at once
      const p4 = S.p(4, 0.6, 0, back);
      if (p4 > 0) {
        popChip(c, 700, 830, '0412 AC89 ABCD EF67', C.mint, p4, 30, { mono: true });
        const pl = S.pw(4, 'encrypts it', 0.6);
        E.arrow(c, [[920, 830], [1060, 830]], pl, { col: C.gold, lw: 3 });
        E.emoji(c, '🔒', 1100, 830, 40, pl);
        E.txt(c, ENC + '  (3DES, test key)', 1140, 830, { size: 26, w: 700, mono: true, col: C.gold, a: pl });
      }
    },
  };

  // ================================================================ PIN BLOCK IN JAVA
  SC.pinjava = {
    head: 'Format 0 in {Java}',
    draw(c, S) {
      const a0 = S.at(0, 0.6);
      const lines = [
        'static byte[] format0(String pin, String pan) {',
        '    String pinField = ("0" + Integer.toHexString(pin.length())',
        '            + pin + "FFFFFFFFFFFFFF").substring(0, 16);',
        '    String pan12 = pan.substring(pan.length() - 13, pan.length() - 1);',
        '    byte[] a = HexFormat.of().parseHex(pinField);',
        '    byte[] b = HexFormat.of().parseHex("0000" + pan12);',
        '    byte[] block = new byte[8];',
        '    for (int i = 0; i < 8; i++) block[i] = (byte) (a[i] ^ b[i]);',
        '    return block;',
        '}',
      ];
      const k1 = S.p(1, 0.3) > 0.5, k2 = S.p(2, 0.3) > 0.5;
      const hl = k2 ? {} : k1 ? { 3: C.pink } : { 1: C.gold, 2: C.gold, 7: C.gold };
      const dimCode = 1 - 0.35 * S.p(2, 0.5);
      E.codeCard(c, lines, 110, 225, 1060, { a: a0 * dimCode, size: 20, title: 'PinBlock.java', col: C.gold, glow: true, hl, hlW: 1020 });
      // output
      const po = S.p(0, 0.6, 1.2);
      E.panel(c, 1220, 225, 590, 200, { tint: C.mint, a: po });
      E.txt(c, 'format0("1234", "43219876543210987")', 1245, 268, { size: 19, w: 600, mono: true, col: C.dim, a: po });
      E.txt(c, '0412AC89ABCDEF67', 1245, 330, { size: 40, w: 800, mono: true, col: C.mint, a: po, glow: 10 });
      E.txt(c, 'compiled and run on JDK 21', 1245, 390, { size: 18, w: 600, col: C.faint, a: po });
      // beat 1: the substring
      const p1 = S.p(1, 0.6);
      if (p1 > 0) {
        E.panel(c, 1220, 450, 590, 150, { tint: C.pink, a: p1 * dimCode });
        E.txt(c, '4321 987654321098 7', 1245, 500, { size: 30, w: 800, mono: true, a: p1 * dimCode });
        E.txt(c, 'dropped: 4321 (left) and 7 (check digit)', 1245, 560, { size: 19, w: 600, col: C.pink, a: S.pw(1, 'check digit', 0.5) * dimCode });
      }
      // beat 2: deterministic vs random fill
      const p2 = S.p(2, 0.6);
      if (p2 > 0) {
        E.panel(c, 110, 640, 1700, 240, { tint: C.gold, a: p2 });
        E.txt(c, 'SAME PIN, SAME CARD, SAME KEY, TWICE', 140, 676, { size: 18, w: 800, col: C.gold, ls: 3, a: p2 });
        E.txt(c, 'format 0', 140, 740, { size: 24, w: 800, col: C.gold, a: p2 });
        E.txt(c, ENC + '   ' + ENC, 360, 740, { size: 26, w: 700, mono: true, a: p2 });
        E.chip(c, 1290, 740, 'identical: deterministic', { col: C.red, size: 22, a: S.pw(2, 'deterministic', 0.5) });
        const p4 = S.pw(2, 'Format four', 0.6);
        E.txt(c, 'format 4', 140, 820, { size: 24, w: 800, col: C.mint, a: p4 });
        E.txt(c, hexRnd(32, 3, 1).slice(0, 20) + '…  ' + hexRnd(32, 4, 2).slice(0, 20) + '…', 360, 820, { size: 26, w: 700, mono: true, col: C.dim, a: p4 });
        E.chip(c, 1530, 820, '16-byte AES block, random fill: differs', { col: C.mint, size: 20, a: S.pw(2, 'random fill', 0.5) });
        E.txt(c, '(format 4 values illustrative)', 1790, 860, { size: 16, w: 600, al: 'right', col: C.faint, a: p4 });
      }
    },
  };

  // ================================================================ PIN PATH
  SC.pinpath = {
    head: 'A PIN is {never in the clear}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const N = [['PIN pad', '🔢', C.gold], ['store server', '🖥️', C.cyan], ['acquirer HSM', '🔐', C.violet], ['network HSM', '🔐', C.violet], ['issuer HSM', '🔐', C.violet]];
      const xs = N.map((_, i) => 110 + i * 350), y = 300;
      N.forEach((n, i) => {
        const hot = i === 1 ? 0.5 * S.p(3, 0.5) : i === 2 ? 0.5 * S.win(S.w(1, 'translates'), S.b(2), 0.3) : i >= 3 ? 0.4 * S.win(S.b(2), S.b(3), 0.3) : 0;
        E.node(c, xs[i], y - 60, 300, 120, n[0], { col: n[2], icon: n[1], a: a0, hot });
        if (i < 4) E.arrow(c, [[xs[i] + 305, y], [xs[i] + 345, y]], a0, { col: rgba(C.gold, 0.6), lw: 2.5 });
      });
      // beat 0: what an HSM is
      const p0 = S.p(0, 0.6) * (1 - S.p(1, 0.5));
      if (p0 > 0) {
        E.panel(c, 460, 480, 1000, 300, { tint: C.violet, glow: C.violet, glowA: 0.3 * p0, a: p0 });
        E.emoji(c, '🔐', 560, 630, 90, p0);
        E.txt(c, 'HARDWARE SECURITY MODULE', 660, 540, { size: 20, w: 800, col: C.violet, ls: 3, a: p0 });
        E.txt(c, 'tamper-resistant', 660, 610, { size: 28, w: 700, a: p0 });
        E.txt(c, 'keys stay inside', 660, 660, { size: 28, w: 700, a: p0 });
        E.txt(c, 'the crypto runs inside', 660, 710, { size: 28, w: 700, a: p0 });
      }
      // the encrypted block travelling, its key label changing per hop
      const keys = ['terminal key (DUKPT)', 'terminal key (DUKPT)', 'zone PIN key 1', 'zone PIN key 2'];
      const cols = [C.gold, C.gold, C.pink, C.mint];
      const pa = S.p(1, 0.5);
      if (pa > 0) {
        const tt = t - S.b(1);
        const seg = clamp(tt / 1.4) + clamp((tt - 1.6) / 1.4) + clamp((t - S.b(2)) / 1.4) + clamp((t - S.b(2) - 1.6) / 1.4);
        const k = Math.min(3, Math.floor(seg));
        const x = lerp(xs[0] + 150, xs[4] + 150, ease.inOut(seg / 4));
        E.emoji(c, '🔒', x, 420, 40, pa);
        E.chip(c, x, 475, keys[k], { col: cols[k], size: 20, a: pa });
        // a row listing each hop's key
        for (let i = 0; i < 4; i++) {
          const p = clamp((seg - i) * 2) * pa;
          E.txt(c, keys[i], (xs[i] + xs[i + 1]) / 2 + 150, 560, { size: 18, w: 700, al: 'center', col: cols[i], a: p * (i === 1 ? 0 : 1) });
        }
        const pt = S.pw(1, 'decrypt, re-encrypt', 0.6, 0, back);
        popChip(c, xs[2] + 150, 640, 'translate: decrypt + re-encrypt, one command', C.violet, pt, 20);
      }
      const p2 = S.pw(2, 'verifies', 0.6, 0, back);
      if (p2 > 0) {
        popChip(c, xs[4] + 150, 640, 'PIN OK? yes / no', C.mint, p2, 22);
        E.check(c, xs[4] + 150, 720, 40, C.mint, S.pw(2, 'yes or no', 0.5), 1);
      }
      // beat 3: the store server forwards ciphertext only
      const p3 = S.p(3, 0.6);
      if (p3 > 0) {
        E.panel(c, 110, 760, 1080, 120, { tint: C.cyan, a: p3 });
        E.txt(c, 'YOUR SERVER: FORWARDS CIPHERTEXT ONLY', 140, 795, { size: 18, w: 800, col: C.cyan, ls: 3, a: p3 });
        ['memory', 'logs', 'database'].forEach((w, i) => {
          const p = S.pw(3, w, 0.5, 0, back);
          popChip(c, 270 + i * 320, 845, 'clear PIN in ' + w, C.red, p, 18);
          E.cross(c, 270 + i * 320 + 125, 845, 20, C.red, S.pw(3, w, 0.4, 0.3), 1);
        });
      }
    },
  };

  // ================================================================ DUKPT
  SC.dukpt = {
    head: '{DUKPT}: a derived unique key per transaction',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      E.panel(c, 110, 220, 440, 380, { tint: C.violet, a: a0 });
      E.txt(c, "HOST'S HSM", 140, 256, { size: 18, w: 800, col: C.violet, ls: 3, a: a0 });
      E.emoji(c, '🕵️', 1240, 650, 60, S.pw(0, 'stolen', 0.5) * (1 - S.p(1, 0.5)));
      E.txt(c, 'terminals sit in shops and get stolen', 1240, 720, { size: 22, w: 600, al: 'center', col: C.dim, a: S.pw(0, 'stolen', 0.5) * (1 - S.p(1, 0.5)) });
      E.node(c, 150, 300, 360, 90, 'BDK', { col: C.violet, icon: '🔑', sub: 'base derivation key', a: S.pw(1, 'base derivation key', 0.5), hot: 0.3 });
      E.panel(c, 640, 220, 1170, 380, { tint: C.pink, a: a0 });
      E.txt(c, 'TERMINAL  ·  serial 1001', 670, 256, { size: 18, w: 800, col: C.pink, ls: 3, a: a0 });
      E.emoji(c, '🏪', 1760, 256, 40, a0);
      // beat 1: initial key derived and injected
      const pi = S.pw(1, 'initial key', 0.8);
      E.arrow(c, [[510, 345], [600, 345], [600, 420], [690, 420]], pi, { col: C.violet, lw: 3 });
      E.txt(c, 'f(BDK, serial)', 555, 460, { size: 18, w: 700, al: 'center', mono: true, col: C.violet, a: pi });
      // beat 2: the chain of keys; used ones erased
      const kx = (i) => 700 + i * 270;
      const stepT = 0.9;
      const s0 = S.b(2) + 0.2;
      const steps = Math.floor(clamp((t - s0) / stepT, 0, 3.999) );
      const prog = S.p(2, 0.01) > 0 ? steps : -1;
      for (let i = 0; i < 4; i++) {
        const appear = i === 0 ? pi : clamp((t - s0 - (i - 1) * stepT - 0.3) / 0.4);
        if (appear <= 0) continue;
        const erased = i < prog ? clamp((t - s0 - i * stepT - 0.5) / 0.4) : 0;
        const col = erased > 0.5 ? C.faint : C.pink;
        E.node(c, kx(i), 380, 210, 80, i === 0 ? 'initial key' : 'state ' + i, { col, a: appear * (1 - 0.55 * erased), size: 22, hot: erased > 0.5 ? 0 : 0.35 });
        if (erased > 0) E.cross(c, kx(i) + 196, 386, 18, C.red, erased, 0.9);
        if (i > 0) E.arrow(c, [[kx(i - 1) + 215, 420], [kx(i) - 5, 420]], appear, { col: C.pink, lw: 2.5 });
        // transaction key dropping below
        if (i < 3 && i < prog + 1) {
          const pk = clamp((t - s0 - i * stepT - 0.1) / 0.4);
          E.arrow(c, [[kx(i) + 105, 465], [kx(i) + 105, 510]], pk, { col: C.gold, lw: 2 });
          E.chip(c, kx(i) + 105, 540, 'txn ' + i + ' key', { col: C.gold, size: 18, a: pk * (S.p(2, 0.01) > 0 ? 1 : 0) });
        }
      }
      E.txt(c, 'one-way steps; used keys erased', 1240, 300, { size: 22, w: 700, al: 'center', col: C.pink, a: S.pw(2, 'erases', 0.5) });
      // beat 3: KSN in the clear -> host derives the same key
      const p3 = S.p(3, 0.6);
      if (p3 > 0) {
        const mv = ease.inOut(S.p(3, 1.4, 0.2));
        E.arrow(c, [[1240, 640], [330, 640], [330, 605]], mv, { col: C.cyan, lw: 3, dash: [10, 8], dashOff: -t * 30 });
        E.chip(c, lerp(1240, 520, mv), 640, 'KSN = serial 1001 · counter 2', { col: C.cyan, size: 20, a: p3, mono: true });
        const pd = S.pw(3, 'same key', 0.5, 0.4);
        E.txt(c, 'BDK + KSN → txn 2 key', 330, 530, { size: 22, w: 700, al: 'center', mono: true, col: C.gold, a: pd });
        E.check(c, 330, 575, 26, C.mint, pd, 1);
      }
      // beat 4: theft
      const p4 = S.p(4, 0.6);
      if (p4 > 0) {
        E.panel(c, 110, 700, 1700, 180, { tint: C.red, glow: C.red, glowA: 0.2 * p4, a: p4 });
        E.emoji(c, '🕵️', 190, 790, 64, p4);
        E.txt(c, 'TERMINAL STOLEN', 260, 740, { size: 18, w: 800, col: C.red, ls: 3, a: p4 });
        [['no past keys', 'no past keys'], ['no BDK', 'no base key'], ['no other terminals', 'other terminals']].forEach((k, i) => {
          popChip(c, 500 + i * 420, 810, k[0], C.mint, S.pw(4, k[1], 0.5, 0, back), 26);
        });
      }
    },
  };

  // ================================================================ TOY CHAIN
  SC.toykeys = {
    head: 'A toy with HMAC, {not} the real DUKPT',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      lesson(c, 110, 222, 1700, 'TOY', 'An illustration only: not the DUKPT algorithm of ANSI X9.24', C.red, S.pw(0, 'illustration', 0.5));
      const lines = [
        'byte[] state = hmac(baseKey, "initial", serial);   // injected',
        'for (long txn = 0; txn < 3; txn++) {',
        '    byte[] txnKey = hmac(state, "txn", txn);       // key for this txn',
        '    byte[] next = hmac(state, "next", txn);        // one-way step',
        '    Arrays.fill(state, (byte) 0);                  // erase the past',
        '    state = next;',
        '}',
      ];
      const hl = S.p(1, 0.3) > 0.5 && S.p(2, 0.3) < 0.5 ? { 2: C.pink, 3: C.pink, 4: C.pink } : {};
      E.codeCard(c, lines, 110, 330, 1080, { a: a0, size: 20, title: 'ToyTxnKeys.java', col: C.pink, glow: true, hl, hlW: 1040 });
      E.txt(c, 'hmac(k, label, n) = HmacSHA256(k, label || n)', 130, 680, { size: 20, w: 600, mono: true, col: C.dim, a: a0 });
      // output, appearing one by one
      E.panel(c, 1240, 330, 570, 320, { tint: C.mint, a: a0 });
      E.txt(c, 'OUTPUT  ·  first 8 bytes', 1265, 366, { size: 18, w: 800, col: C.mint, ls: 2, a: a0 });
      TOY.forEach((h, i) => {
        const p = S.pw(1, 'transaction key', 0.4, i * 0.6);
        E.txt(c, i + '  ' + h, 1265, 430 + i * 60, { size: 26, w: 700, mono: true, a: p });
      });
      E.txt(c, 'host replays the chain: same keys', 1265, 620, { size: 19, w: 600, col: C.mint, a: S.pw(1, 'wipes', 0.5) });
      // beat 2: chain vs tree
      const p2 = S.p(2, 0.6);
      if (p2 > 0) {
        E.panel(c, 110, 730, 1700, 150, { tint: C.violet, a: p2 });
        E.txt(c, 'toy: a chain, host takes n steps', 140, 775, { size: 22, w: 700, col: C.dim, a: p2 });
        for (let i = 0; i < 6; i++) E.dot(c, 160 + i * 50, 830, 8, C.dim, p2);
        E.arrow(c, [[150, 830], [430, 830]], p2, { col: C.dim, lw: 2, head: 0 });
        E.txt(c, 'real DUKPT: a tree over the counter’s bits, a few steps', 940, 775, { size: 22, w: 700, col: C.violet, a: S.pw(2, 'tree', 0.5) });
        const pt = S.pw(2, 'tree', 0.8);
        const tx = 1380, ty = 805;
        [[0, 0, -120, 40], [0, 0, 120, 40], [-120, 40, -180, 70], [-120, 40, -60, 70], [120, 40, 60, 70], [120, 40, 180, 70]].forEach((e, i) => {
          E.arrow(c, [[tx + e[0], ty + e[1]], [tx + e[2], ty + e[3]]], clamp(pt * 2 - i * 0.15), { col: C.violet, lw: 2, head: 0 });
        });
        [[0, 0], [-120, 40], [120, 40], [-180, 70], [-60, 70], [60, 70], [180, 70]].forEach((d) => E.dot(c, tx + d[0], ty + d[1], 7, C.violet, pt));
      }
    },
  };

  // ================================================================ KEY BLOCKS + COMPONENTS
  SC.keyblock = {
    head: '{Key blocks}, components and dual control',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const dimTop = 1 - 0.5 * S.p(2, 0.6);
      E.txt(c, 'TR-31 KEY BLOCK', 110, 240, { size: 18, w: 800, col: C.pink, ls: 3, a: a0 * dimTop });
      // header | encrypted key | MAC
      const segs = [[110, 640, 'HEADER', 'usage: PIN encryption (P0) · algorithm · exportable?', C.gold, 'header'], [770, 620, 'ENCRYPTED KEY', '████████████████', C.pink, 'encrypted key'], [1410, 400, 'MAC', 'over header + key', C.mint, 'mack over both']];
      segs.forEach((s) => {
        const p = S.pw(0, s[5], 0.5, 0, back);
        if (p <= 0) return;
        E.panel(c, s[0], 270, s[1], 130, { tint: s[4], glow: s[4], glowA: 0.3 * p, a: clamp(p) * dimTop, r: 14 });
        E.txt(c, s[2], s[0] + 24, 305, { size: 18, w: 800, col: s[4], ls: 3, a: clamp(p) * dimTop });
        E.txt(c, s[3], s[0] + 24, 355, { size: s[2] === 'HEADER' ? 20 : 24, w: 700, mono: s[2] !== 'HEADER', a: clamp(p) * dimTop });
      });
      // beat 1: tampering with the usage breaks the MAC
      const p1 = S.p(1, 0.6) * (1 - S.p(2, 0.5));
      if (p1 > 0) {
        E.panel(c, 110, 440, 1700, 140, { tint: C.red, a: p1 });
        E.txt(c, 'change P0 → data key', 140, 490, { size: 26, w: 700, mono: true, col: C.red, a: p1 });
        E.txt(c, 'MAC no longer matches → HSM rejects the import', 140, 540, { size: 24, w: 600, a: S.pw(1, "can't be smuggled", 0.5) });
        E.cross(c, 1700, 510, 44, C.red, S.pw(1, "can't be smuggled", 0.5, 0.3), 1);
      }
      // beat 2: components
      const p2 = S.p(2, 0.6);
      if (p2 > 0) {
        const ys = 470;
        COMP.forEach((cc, i) => {
          const p = S.pw(2, ['C one', 'C two', 'C three'][i], 0.5, 0, back);
          if (p <= 0) return;
          const x = 110 + i * 440;
          E.panel(c, x, ys, 400, 150, { tint: PAL[i + 2], a: clamp(p), r: 16 });
          E.emoji(c, ['👩‍💼', '👨‍💼', '🧑‍💼'][i], x + 50, ys + 45, 40, clamp(p));
          E.txt(c, 'custodian ' + (i + 1), x + 90, ys + 45, { size: 20, w: 700, col: PAL[i + 2], a: clamp(p) });
          E.txt(c, 'C' + (i + 1) + ' ' + cc, x + 24, ys + 110, { size: 22, w: 700, mono: true, a: clamp(p) });
          if (i < 2) E.txt(c, '⊕', x + 420, ys + 75, { size: 36, w: 800, al: 'center', col: C.gold, a: clamp(p) });
        });
        const pk = S.pw(2, 'custodian', 0.6);
        E.txt(c, '=', 1450, ys + 75, { size: 40, w: 800, al: 'center', col: C.gold, a: pk });
        E.panel(c, 1490, ys, 320, 150, { tint: C.gold, glow: C.gold, glowA: 0.4 * pk, a: pk, r: 16 });
        E.txt(c, 'KEY (inside HSM)', 1515, ys + 45, { size: 18, w: 800, col: C.gold, ls: 2, a: pk });
        E.txt(c, KEYX, 1515, ys + 110, { size: 22, w: 700, mono: true, a: pk });
      }
      // beat 3: split knowledge, dual control, KCV
      const p3 = S.p(3, 0.6);
      if (p3 > 0) {
        popChip(c, 360, 720, 'split knowledge: nobody knows the key', C.gold, S.pw(3, 'split knowledge', 0.5, 0, back), 22);
        popChip(c, 960, 720, 'dual control: never one person', C.pink, S.pw(3, 'dual control', 0.5, 0, back), 22);
        const pv = S.pw(3, 'key check value', 0.5, 0, back);
        popChip(c, 1520, 720, 'check value ' + KCV, C.mint, pv, 22, { mono: true });
        E.txt(c, '3DES: encrypt a zero block, keep 6 hex digits', 1520, 790, { size: 18, w: 600, al: 'center', col: C.dim, a: clamp(pv) });
      }
      E.txt(c, '(component values for illustration; XOR and check value computed on JDK 21)', 1810, 870, { size: 16, w: 600, al: 'right', col: C.faint, a: p2 });
    },
  };

  // ================================================================ 3DES -> AES
  SC.aes = {
    head: 'Why {3DES} lasted, and the move to {AES}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      // a PIN block fitting a DES block exactly
      E.txt(c, 'PIN BLOCK  ·  8 BYTES', 110, 245, { size: 18, w: 800, col: C.gold, ls: 3, a: a0 });
      E.txt(c, 'DES BLOCK  ·  64 BITS', 110, 365, { size: 18, w: 800, col: C.pink, ls: 3, a: S.pw(0, 'one DES block', 0.5) });
      for (let i = 0; i < 8; i++) {
        E.panel(c, 110 + i * 92, 265, 84, 64, { tint: C.gold, a: a0, r: 10 });
        E.txt(c, BLOCK.slice(i * 2, i * 2 + 2), 152 + i * 92, 297, { size: 26, w: 800, al: 'center', mono: true, a: a0 });
        E.panel(c, 110 + i * 92, 385, 84, 30, { tint: C.pink, a: S.pw(0, 'one DES block', 0.5, i * 0.05), r: 8 });
      }
      E.check(c, 880, 330, 36, C.mint, S.pw(0, 'exactly', 0.5), 1);
      // devices built around DES
      const dev = [['cards', '💳'], ['PIN pads', '🔢'], ['HSMs', '🔐'], ['networks', '🌐']];
      dev.forEach((d, i) => {
        const p = S.pw(0, 'built around', 0.5, i * 0.12);
        const lit = clamp((t - S.w(2, 'A E S versions') - i * 0.6) / 0.4);
        E.node(c, 1000 + i * 205, 260, 190, 110, d[0], { col: mixc(C.pink, C.mint, lit), icon: d[1], a: p, sub: lit > 0.5 ? 'AES' : '3DES', size: 22 });
      });
      // beat 1: why it stayed workable
      const p1 = S.p(1, 0.6);
      popChip(c, 400, 500, 'short messages', C.gold, S.pw(1, 'Short messages', 0.5, 0, back), 24);
      popChip(c, 820, 500, 'a new key every transaction', C.pink, S.pw(1, 'every transaction', 0.5, 0, back), 24);
      E.txt(c, 'the 64-bit block limit (Lecture 6) bites mainly at large volumes under one key', 1380, 500, { size: 20, w: 600, al: 'center', col: C.dim, a: S.pw(1, 'block', 0.5) * (p1 > 0 ? 1 : 0) });
      // beat 2: the AES table
      const p2 = S.p(2, 0.6);
      if (p2 > 0) {
        const rows = [['PIN block', 'format 0 (8 bytes)', 'format 4 (16 bytes)', 'format four'], ['terminal keys', '3DES DUKPT', 'AES DUKPT', 'duck-putt'], ['key exchange', '3DES key blocks', 'AES key blocks', 'key blocks']];
        E.table(c, 110, 580, [{ w: 400 }, { w: 600 }, { w: 700 }], rows.map((r) => {
          const p = S.pw(2, r[3], 0.5);
          return { cells: [r[0], r[1], r[2]], a: p, cellCols: [C.dim, C.pink, C.mint] };
        }), { header: ['', 'classic', 'AES era'], rh: 64, size: 24, a: p2 });
      }
    },
  };

  // ================================================================ TOKENS
  SC.tokens = {
    head: '{Tokens}: the best PAN is one you never hold',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      // beat 0: the PAN, about to be replaced
      const pz = S.p(0, 0.6, 0, back) * (1 - S.p(1, 0.5));
      if (pz > 0) {
        popChip(c, E.W / 2, 430, '4111 1111 1111 1111', C.cyan, pz, 44, { mono: true });
        const pr = S.pw(0, 'Tokens replace it', 0.6, 0, back);
        E.arrow(c, [[E.W / 2, 480], [E.W / 2, 560]], clamp(pr), { col: C.violet, lw: 3, a: clamp(pz) });
        popChip(c, E.W / 2, 610, 'tok_8Fq2…', C.violet, Math.min(pr, pz), 40, { mono: true });
      }
      // vault token
      const p1 = S.p(1, 0.6);
      E.panel(c, 110, 220, 820, 420, { tint: C.violet, a: p1 });
      E.txt(c, 'VAULT TOKEN', 140, 256, { size: 18, w: 800, col: C.violet, ls: 3, a: p1 });
      if (p1 > 0) {
        E.chip(c, 260, 330, '4111 … 1111', { col: C.cyan, size: 24, a: p1, mono: true });
        E.arrow(c, [[370, 330], [470, 330]], S.pw(1, 'random stand-in', 0.5), { col: C.violet, lw: 3 });
        E.cyl(c, 480, 280, 200, 130, { col: C.violet, label: 'provider vault', a: S.pw(1, 'random stand-in', 0.5), glow: true });
        const pt = S.pw(1, 'stays in its vault', 0.6, 0, back);
        E.arrow(c, [[690, 345], [740, 345], [740, 480]], clamp(pt), { col: C.violet, lw: 3 });
        popChip(c, 650, 520, 'tok_8Fq2…', C.violet, pt, 24, { mono: true });
        E.arrow(c, [[570, 520], [460, 520]], clamp(pt), { col: C.violet, lw: 3 });
        E.node(c, 150, 470, 300, 100, 'your DB', { col: C.violet, icon: '🗄️', a: clamp(pt), sub: 'stores only the token' });
      }
      // network token
      const p2 = S.p(2, 0.6);
      E.panel(c, 990, 220, 820, 420, { tint: C.gold, a: p2 });
      E.txt(c, 'NETWORK TOKEN', 1020, 256, { size: 18, w: 800, col: C.gold, ls: 3, a: p2 });
      if (p2 > 0) {
        E.node(c, 1030, 290, 320, 100, 'card network', { col: C.gold, icon: '🌐', a: S.pw(2, 'card network', 0.5) });
        popChip(c, 1600, 340, '4895 … 2210  (token)', C.gold, S.pw(2, 'whole chain', 0.5, 0, back), 22, { mono: true });
        popChip(c, 1200, 450, 'tied to a merchant or device', C.gold, S.pw(2, 'merchant or device', 0.5, 0, back), 20);
        for (let i = 0; i < 3; i++) {
          const p = clamp((t - S.w(2, 'per-transaction cryptogram') - i * 0.5) / 0.4);
          E.txt(c, 'cryptogram ' + (i + 1) + ': ' + hexRnd(12, 11, i), 1030, 520 + i * 40, { size: 20, w: 700, mono: true, col: i ? C.dim : C.ink, a: p });
        }
      }
      // beat 3: phone wallets
      const p3 = S.p(3, 0.6, 0, back);
      if (p3 > 0) {
        E.panel(c, 110, 680, 1700, 190, { tint: C.mint, glow: C.mint, glowA: 0.3 * clamp(p3), a: clamp(p3) });
        E.emoji(c, '📱', 220, 775, 80, clamp(p3));
        E.txt(c, 'PHONE WALLET', 300, 730, { size: 18, w: 800, col: C.mint, ls: 3, a: clamp(p3) });
        E.txt(c, 'holds a network token + makes a cryptogram per payment', 300, 785, { size: 28, w: 700, a: clamp(p3) });
        E.txt(c, 'your card number never leaves the bank and the network', 300, 830, { size: 22, w: 600, col: C.dim, a: S.pw(3, 'never your card number', 0.5) });
        const wave = (t % 1.2) / 1.2;
        E.ring(c, 1700, 775, 30 + wave * 50, C.mint, 3, (1 - wave) * clamp(p3));
      }
    },
  };

  // ================================================================ 3-D SECURE
  SC.threeds = {
    head: '{3-D Secure}: checking the cardholder online',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const y = 330;
      E.node(c, 110, y - 70, 320, 140, 'merchant checkout', { col: C.cyan, icon: '🛒', a: a0 });
      E.node(c, 1490, y - 70, 320, 140, 'issuer', { col: C.violet, icon: '🏦', a: a0, sub: 'risk check' });
      const pd = S.pw(0, 'transaction and device data', 0.8);
      E.arrow(c, [[440, y], [1480, y]], pd, { col: C.violet, lw: 3 });
      E.chip(c, 960, y - 40, 'transaction + device data (via the card network)', { col: C.violet, size: 20, a: pd });
      // beat 1: frictionless or challenge
      const pf = S.pw(1, 'frictionless', 0.6, 0, back);
      const pc = S.pw(1, 'challenge', 0.6, 0, back);
      if (pf > 0) {
        E.arrow(c, [[1650, y + 75], [1650, 470], [1300, 470]], clamp(pf), { col: C.mint, lw: 3 });
        E.panel(c, 820, 430, 470, 80, { tint: C.mint, a: clamp(pf), r: 40 });
        E.txt(c, 'low risk → frictionless', 1055, 470, { size: 24, w: 700, al: 'center', col: C.mint, a: clamp(pf) });
      }
      if (pc > 0) {
        E.arrow(c, [[1650, y + 75], [1650, 590], [1300, 590]], clamp(pc), { col: C.gold, lw: 3 });
        E.panel(c, 820, 550, 470, 80, { tint: C.gold, a: clamp(pc), r: 40 });
        E.txt(c, 'otherwise → challenge', 1055, 590, { size: 24, w: 700, al: 'center', col: C.gold, a: clamp(pc) });
        E.emoji(c, '📱', 640, 590, 56, S.pw(1, 'banking app', 0.5));
        E.txt(c, 'code · banking app', 560, 650, { size: 20, w: 600, al: 'center', col: C.dim, a: S.pw(1, 'banking app', 0.5) });
      }
      // beat 2: authentication value rides along; liability
      const p2 = S.p(2, 0.6);
      if (p2 > 0) {
        E.panel(c, 110, 700, 1700, 170, { tint: C.violet, glow: C.violet, glowA: 0.25 * p2, a: p2 });
        const pa = S.pw(2, 'authentication value', 0.6, 0, back);
        popChip(c, 420, 760, 'authentication value', C.violet, pa, 24);
        const mv = ease.inOut(S.pw(2, 'rides along', 1.2));
        E.arrow(c, [[620, 760], [1100, 760]], mv, { col: C.violet, lw: 3 });
        E.txt(c, 'in the authorisation message', 1120, 760, { size: 24, w: 700, col: C.ink, a: mv });
        popChip(c, 960, 830, 'fraud liability usually shifts to the issuer', C.gold, S.pw(2, 'liability', 0.5, 0, back), 22);
      }
    },
  };

  // ================================================================ WHERE YOU'LL MEET IT
  SC.meet = {
    head: "Where you'll {meet it}",
    draw(c, S) {
      const t = S.t;
      const tiles = [
        ['💻', 'Payment integrations', 'hosted fields, provider tokens', C.cyan, 0, 'Payment integrations'],
        ['📋', 'PCI audits', 'scope, custodians, key blocks', C.gold, 0, 'audits'],
        ['🧪', 'Test cards', 'pass Luhn, not real accounts', C.orange, 1, 'Test cards'],
        ['🔑', 'EMV test cards', 'test keys, test hosts only', C.pink, 1, 'test keys'],
        ['🔍', 'Code review', 'PANs in logs, unkeyed hashes', C.violet, 2, 'code review'],
        ['🚫', 'Never in app code', 'stored CVV2s, decrypted PIN blocks', C.red, 2, 'decrypted'],
      ];
      tiles.forEach((tl, i) => {
        const p = S.pw(tl[4], tl[5], 0.6, 0, back);
        if (p <= 0) return;
        const col = i % 3, row = Math.floor(i / 3);
        const x = 110 + col * 580, y = 230 + row * 330;
        c.save(); c.translate(x + 270, y + 140); c.scale(0.8 + 0.2 * p, 0.8 + 0.2 * p);
        E.panel(c, -270, -140, 540, 290, { tint: tl[3], glow: tl[3], glowA: 0.4, a: clamp(p), r: 22 });
        E.emoji(c, tl[0], -200, -65, 56, clamp(p));
        E.txt(c, tl[1], -140, -65, { size: 30, w: 800, col: tl[3], a: clamp(p) });
        E.para(c, tl[2], -230, 30, 480, { size: 26, w: 600, a: clamp(p) });
        c.restore();
      });
      const u = (t % 3) / 3;
      E.dot(c, lerp(110, 1810, u), 890, 5, C.mint, 0.5, true);
    },
  };

  // ================================================================ RECAP + FINALE
  SC.recap = {
    head: 'Payments crypto in {four ideas}',
    draw(c, S) {
      const t = S.t;
      const tFin = S.b(2) - 0.1;
      const fin = ease.inOut(clamp((t - tFin) / 1.0));
      const a0 = 1 - fin;
      const L = [
        ['Chips MAC every purchase', 'ARQC out, ARPC back', C.orange, 0, 'Chips mack'],
        ['PINs in encrypted blocks', 'translated only inside HSMs', C.gold, 0, 'encrypted blocks'],
        ['DUKPT', 'a fresh key per transaction', C.pink, 1, 'fresh key'],
        ['Key blocks + tokens', 'keys bound to use; PAN kept out', C.violet, 1, 'tokens keep'],
      ];
      L.forEach((l, i) => {
        const p = back(clamp((t - S.w(l[3], l[4]) + 0.1) / 0.6));
        if (p <= 0) return;
        const x = 120 + i * 430, y = 280;
        c.save(); c.translate(x + 200, y + 130); c.scale(0.75 + 0.25 * p, 0.75 + 0.25 * p);
        E.panel(c, -200, -130, 400, 260, { tint: l[2], glow: l[2], glowA: 0.6, a: clamp(p) * a0, r: 24 });
        E.txt(c, String(i + 1), -160, -70, { size: 54, w: 800, col: l[2], a: clamp(p) * a0, glow: 14 });
        E.para(c, l[0], -160, 0, 340, { size: 28, w: 800, a: clamp(p) * a0 });
        E.para(c, l[1], -160, 80, 340, { size: 20, w: 600, col: C.dim, a: clamp(p) * a0 });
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
          E.txt(c, HEX[Math.floor(rnd(i, 27) * 16)] + HEX[Math.floor(rnd(i, 28) * 16)], x, y, { size: 16 + rnd(i, 25) * 14, w: 700, mono: true, al: 'center', col: PAL[i % 6], a: fin * (0.08 + 0.16 * rnd(i, 26)) });
        }
        const pt = back(clamp((tt - 0.1) / 0.9));
        c.save(); c.translate(E.W / 2, 450); c.scale(0.85 + 0.15 * pt, 0.85 + 0.15 * pt);
        E.txt(c, "That's payments crypto.", 0, 0, { size: 92, w: 800, al: 'center', grad: [C.cyan, C.gold, C.pink, C.violet], a: clamp(pt), glow: 30, glowCol: rgba(C.gold, 0.6) });
        c.restore();
        const recap = ['PCI scope', 'ARQC / ARPC', 'PIN blocks', 'HSMs', 'DUKPT', 'TR-31 key blocks', 'tokens', '3-D Secure'];
        recap.forEach((r, i) => {
          const p = back(clamp((tt - 0.8 - i * 0.09) / 0.5));
          const row = i < 4 ? 0 : 1, k = i % 4;
          E.chip(c, E.W / 2 + (k - 1.5) * 320, 600 + row * 70, r, { col: PAL[i % 6], size: 22, a: clamp(p) * fin, s: 0.6 + 0.4 * p, hollow: true });
        });
        E.txt(c, 'Cryptography for Programmers  ·  Lecture 21', E.W / 2, 810, { size: 24, w: 600, al: 'center', col: C.dim, a: fin * clamp((tt - 1.8) / 0.8), ls: 2 });
      }
    },
  };
})();
