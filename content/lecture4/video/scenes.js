/* Lecture 4 video scenes (Inside SHA-256). Registered with LV.def(4); see tools/video/README.md. */
/* Part A: title, why, padding, the chain, inside f, choose and majority, one round, the feed-forward. */
(function () {
  'use strict';
  const SC = window.LV.def(4);
  const E = window.ENGINE;
  const { C, clamp, lerp, ease, rnd, rgba, mixc } = E;
  const PAL = [C.cyan, C.pink, C.orange, C.violet, C.mint, C.gold];
  const HEX = '0123456789abcdef';
  const IVW = ['6a09e667', 'bb67ae85', '3c6ef372', 'a54ff53a', '510e527f', '9b05688c', '1f83d9ab', '5be0cd19'];

  // The real working words a..h of SHA-256("abc"), after each of the 64 rounds (ABC_ROUNDS[0] = the IV).
  const ABC_ROUNDS = (function () {
    const primes = [];
    for (let n = 2; primes.length < 64; n++) if (primes.every(q => n % q)) primes.push(n);
    const K = primes.map(p => Math.floor((Math.cbrt(p) % 1) * 4294967296) >>> 0);
    const R = (x, n) => ((x >>> n) | (x << (32 - n))) >>> 0;
    const W = [0x61626380, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0x18];
    for (let i = 16; i < 64; i++) {
      const s0 = R(W[i - 15], 7) ^ R(W[i - 15], 18) ^ (W[i - 15] >>> 3), s1 = R(W[i - 2], 17) ^ R(W[i - 2], 19) ^ (W[i - 2] >>> 10);
      W.push((W[i - 16] + s0 + W[i - 7] + s1) >>> 0);
    }
    let [a, b, c, d, e, f, g, h] = IVW.map(x => parseInt(x, 16));
    const out = [IVW.slice()];
    for (let i = 0; i < 64; i++) {
      const t1 = (h + (R(e, 6) ^ R(e, 11) ^ R(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + W[i]) >>> 0;
      const t2 = ((R(a, 2) ^ R(a, 13) ^ R(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) >>> 0;
      h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      out.push([a, b, c, d, e, f, g, h].map(x => x.toString(16).padStart(8, '0')));
    }
    return out;
  })();

  // drifting columns of hex digits (background texture)
  function hexRain(c, t, o) {
    const a0 = o.a == null ? 1 : o.a;
    if (a0 <= 0) return;
    for (let i = 0; i < o.n; i++) {
      const x = o.x0 + rnd(i, 3) * (o.x1 - o.x0);
      const sp = 30 + rnd(i, 4) * 50;
      const y = o.y0 + ((rnd(i, 5) * (o.y1 - o.y0) + t * sp) % (o.y1 - o.y0));
      const ch = HEX[Math.floor(rnd(i, 6) * 16 + t * 2) % 16];
      const edge = clamp((y - o.y0) / 60) * clamp((o.y1 - y) / 60);
      E.txt(c, ch, x, y, { size: 20 + rnd(i, 7) * 10, w: 600, mono: true, al: 'center', col: PAL[i % PAL.length], a: a0 * edge * (0.12 + 0.3 * rnd(i, 8)) });
    }
  }

  // ================================================================ TITLE
  SC.title = {
    noHeader: true,
    draw(c, S) {
      const t = S.t;
      hexRain(c, t, { n: 80, x0: 60, x1: E.W - 60, y0: 120, y1: 1000, a: S.at(0, 1.2) * 0.8 });
      const pk = S.at(0.15, 0.8);
      E.txt(c, 'CRYPTOGRAPHY FOR PROGRAMMERS  ·  LECTURE 4', E.W / 2, 238 - (1 - pk) * 10, { size: 24, w: 700, al: 'center', col: C.cyan, ls: 6, a: pk });
      const title = 'Inside SHA-256';
      const size = 132;
      const total = E.measure(c, title, size, 800);
      let x = E.W / 2 - total / 2;
      for (let i = 0; i < title.length; i++) {
        const ch = title[i];
        const w = E.measure(c, ch, size, 800);
        const p = ease.back(clamp((t - 0.35 - i * 0.05) / 0.6));
        const col = mixc(mixc(C.cyan, C.violet, clamp(i / 7)), C.pink, clamp((i - 7) / 7));
        c.save();
        c.translate(x + w / 2, 372 + (1 - p) * 50);
        c.scale(0.6 + 0.4 * p, 0.6 + 0.4 * p);
        E.txt(c, ch, 0, 0, { size, w: 800, al: 'center', col, a: clamp(p), glow: 30, glowCol: rgba(col, 0.6) });
        c.restore();
        x += w;
      }
      const ul = S.at(0.9, 1.2, ease.inOut);
      c.save();
      const g = c.createLinearGradient(E.W / 2 - 420, 0, E.W / 2 + 420, 0);
      g.addColorStop(0, rgba(C.cyan, 0)); g.addColorStop(0.5, rgba(C.violet, 0.9)); g.addColorStop(1, rgba(C.pink, 0));
      c.fillStyle = g; c.fillRect(E.W / 2 - 420 * ul, 430, 840 * ul, 3);
      c.restore();
      const ps = S.at(1.1, 0.9);
      E.txt(c, 'padding, a chain of blocks, and 64 rounds of mixing', E.W / 2, 478 + (1 - ps) * 10, { size: 34, w: 500, al: 'center', col: C.dim, a: ps, ls: 1 });
      // the black box opens
      const pb = S.pw(0, 'black box', 0.6);
      const po = S.pw(0, 'open it up', 1.0, 0, ease.inOut);
      const bx = 960, by = 690;
      const lid = po * 230;
      E.panel(c, bx - 260 - lid, by - 70, 260, 140, { a: pb * (1 - 0.6 * po), r: 14, fill: rgba(C.ink, 0.06), tint: C.violet });
      E.panel(c, bx + lid, by - 70, 260, 140, { a: pb * (1 - 0.6 * po), r: 14, fill: rgba(C.ink, 0.06), tint: C.violet });
      E.txt(c, 'SHA-256', bx - 130 - lid, by, { size: 34, w: 800, al: 'center', col: C.ink, a: pb * (1 - po) });
      E.txt(c, '?', bx + 130 + lid, by, { size: 44, w: 800, al: 'center', col: C.violet, a: pb * (1 - po) });
      const inner = [['pad', C.orange], ['f', C.gold], ['f', C.gold], ['f', C.gold], ['digest', C.mint]];
      inner.forEach((it, i) => {
        const p = ease.back(clamp((po - 0.3 - i * 0.12) / 0.4));
        if (p <= 0) return;
        const x = bx - 360 + i * 180;
        E.chip(c, x, by, it[0], { col: it[1], size: 26, mono: true, a: clamp(p), s: 0.6 + 0.4 * p, w: 130 });
        if (i < 4) E.arrow(c, [[x + 68, by], [x + 112, by]], p, { col: C.dim, lw: 2.5, a: clamp(p) });
      });
    },
  };

  // ================================================================ PADDING AND BLOCKS
  SC.padding = {
    head: 'First, {pad} the message into 512-bit blocks',
    draw(c, S) {
      const t = S.t;
      // beat 0: any input is chopped into fixed 512-bit blocks
      const a0 = S.at(0, 0.6) * (1 - S.p(1, 0.6));
      if (a0 > 0) {
        const x0 = 150, x1 = 1770, y = 420, h = 90;
        const ps = S.pw(0, 'fixed 64-byte', 0.8);
        E.txt(c, 'your input: any length, a word or a whole movie', x0, 330, { size: 26, w: 700, col: C.dim, a: a0 });
        const n = 5, bw = (x1 - x0) / n;
        for (let i = 0; i < n; i++) {
          const gap = 14 * ps;
          const bx = x0 + i * bw + gap / 2;
          E.panel(c, bx, y, bw - gap, h, { a: a0, r: 10, tint: i === n - 1 ? C.gold : S.col, fill: rgba(i === n - 1 ? C.gold : S.col, 0.10 + 0.08 * ps) });
          E.txt(c, i === n - 1 ? 'last block' : 'block ' + (i + 1), bx + (bw - gap) / 2, y + 32, { size: 24, w: 700, al: 'center', col: C.ink, a: a0 * ps });
          E.txt(c, '64 bytes = 512 bits', bx + (bw - gap) / 2, y + 64, { size: 19, w: 600, mono: true, al: 'center', col: C.dim, a: a0 * ps });
        }
        E.chip(c, E.W / 2, 620, 'SHA-256 always works on fixed 512-bit blocks', { col: S.col, size: 26, a: a0 * S.pw(0, '64-byte blocks', 0.6) });
      }
      // beats 1-2: the 64-byte grid for "abc"
      const ag = S.p(1, 0.6);
      if (ag <= 0) return;
      const gx = 170, gy = 250, cw = 84, ch = 50;
      const fadeLate = 1 - 0.55 * S.p(3, 0.6);
      E.txt(c, 'one block = 64 bytes', gx + 4 * cw, gy - 22, { size: 22, w: 700, al: 'center', col: C.dim, a: ag });
      const pAbc = S.pw(1, 'three bytes', 0.5);
      const p80 = S.pw(1, 'byte 80', 0.5);
      const zStart = S.w(1, 'then zeros');
      const zSweep = clamp((t - zStart) / 1.6);
      const pLen = S.pw(2, 'the length in bits', 0.6);
      const vals = [];
      for (let i = 0; i < 64; i++) {
        let v = '', col = C.faint, p = 0;
        if (i < 3) { v = ['61', '62', '63'][i]; col = C.cyan; p = clamp(pAbc * 3 - i); }
        else if (i === 3) { v = '80'; col = C.gold; p = p80; }
        else if (i < 56) { v = '00'; col = C.faint; p = clamp(zSweep * 52 - (i - 4)); }
        else { v = i === 63 ? '18' : '00'; col = C.violet; p = clamp(pLen * 8 - (i - 56)); }
        vals.push([v, col, p]);
      }
      vals.forEach(([v, col, p], i) => {
        const x = gx + (i % 8) * cw, y = gy + Math.floor(i / 8) * ch;
        const filled = p > 0;
        E.panel(c, x + 3, y + 3, cw - 6, ch - 6, { a: ag * fadeLate, r: 6, tint: filled ? col : null, fill: filled ? rgba(col, 0.16 * p) : rgba(C.ink, 0.03) });
        if (filled) E.txt(c, v, x + cw / 2, y + ch / 2, { size: 22, w: 700, mono: true, al: 'center', col: col === C.faint ? C.dim : col, a: ag * p * fadeLate });
      });
      // legend (beats 1-2), replaced by block counts in beat 3
      const lx = 940, aL = ag * (1 - S.p(3, 0.6));
      const leg = [
        [pAbc, C.cyan, '61 62 63', '"abc": 3 bytes = 24 bits'],
        [p80, C.gold, '80', 'a single 1 bit: 1000 0000'],
        [clamp(zSweep * 2), C.dim, '00 …', 'zeros: 52 bytes here'],
        [pLen, C.violet, '…00 18', 'last 8 bytes: the length, 24 = 0x18'],
      ];
      leg.forEach(([p, col, code, label], i) => {
        if (p <= 0) return;
        const y = 290 + i * 86;
        E.chip(c, lx + 90, y, code, { col, size: 22, mono: true, a: aL * p, w: 170 });
        E.txt(c, label, lx + 200, y, { size: 24, w: 600, col: C.ink, a: aL * p });
      });
      const pDone = S.pw(2, 'exactly one', 0.6, 0, ease.back);
      E.chip(c, lx + 420, 660, 'padded "abc" = exactly one 512-bit block', { col: S.col, size: 24, a: clamp(pDone) * aL, s: 0.7 + 0.3 * pDone });
      // beat 3: block counts
      const rows = [
        ['"abc"', '3 bytes', '1 block', null],
        ['55 bytes', '55 + 1 (80) + 8 (length) = 64', '1 block', '55 bytes'],
        ['56 bytes', '56 + 1 + 8 = 65: no longer fits in 64', '2 blocks', '56 need'],
        ['1 MB file', '1,048,576 bytes', '16,385 blocks', 'megabyte'],
      ];
      rows.forEach((r, i) => {
        const t0 = r[3] ? S.w(3, r[3]) : S.b(3) + 0.3;
        const p = ease.out(clamp((t - t0) / 0.5));
        if (p <= 0) return;
        const y = 290 + i * 100;
        E.panel(c, lx, y - 38, 820, 76, { a: p, r: 10, tint: i === 2 ? C.gold : S.col });
        E.txt(c, r[0], lx + 30, y - 8, { size: 26, w: 800, mono: true, col: C.ink, a: p });
        E.txt(c, r[1], lx + 30, y + 22, { size: 18, w: 600, col: C.dim, a: p });
        E.txt(c, r[2], lx + 790, y, { size: 28, w: 800, al: 'right', col: i === 2 ? C.gold : S.col, a: p });
      });
      const pf = S.pw(3, 'megabyte', 0.6, 0.8);
      E.txt(c, 'blocks = floor((L + 8) / 64) + 1   for L bytes', lx + 410, 720, { size: 22, w: 700, mono: true, al: 'center', col: C.dim, a: pf });
      // beat 4: why the length
      const p4 = S.p(4, 0.6, 0, ease.back);
      E.chip(c, E.W / 2, 850, 'the length at the end ties the blocks to one exact message', { col: C.violet, size: 26, a: clamp(p4), s: 0.7 + 0.3 * p4 });
    },
  };

  // ================================================================ THE MERKLE-DAMGARD CHAIN
  SC.chain = {
    head: 'The Merkle–Damgård {chain}',
    draw(c, S) {
      const t = S.t;
      const topDim = 1 - 0.6 * S.p(3, 0.6);
      // beat 0: one compression function, with its sizes
      const a0 = S.at(0, 0.6) * topDim;
      const fx = 1180, fy = 300, fw = 200, fh = 120;
      const pIn = S.pw(0, '256-bit state', 0.6), pBlk = S.pw(0, '512-bit block', 0.6), pOut = S.pw(0, 'a new state', 0.6);
      E.node(c, fx, fy, fw, fh, 'f', { col: S.col, a: a0, size: 56, mono: true, hot: 0.5 * pOut });
      E.txt(c, 'compression function', fx + fw / 2, fy + fh + 26, { size: 20, w: 700, al: 'center', col: C.dim, a: a0 });
      E.chip(c, 900, fy + fh / 2, 'state: 256 bits', { col: C.gold, size: 24, a: a0 * pIn, w: 260 });
      E.arrow(c, [[1032, fy + fh / 2], [fx - 4, fy + fh / 2]], pIn, { col: C.gold, lw: 3, a: a0 });
      E.chip(c, fx + fw / 2, 232, 'block: 512 bits', { col: C.cyan, size: 24, a: a0 * pBlk, w: 250 });
      E.arrow(c, [[fx + fw / 2, 254], [fx + fw / 2, fy - 4]], pBlk, { col: C.cyan, lw: 3, a: a0 });
      E.arrow(c, [[fx + fw + 4, fy + fh / 2], [fx + fw + 110, fy + fh / 2]], pOut, { col: C.gold, lw: 3, a: a0 });
      E.chip(c, fx + fw + 240, fy + fh / 2, 'new state: 256', { col: C.gold, size: 24, a: a0 * pOut, w: 250 });
      // beat 1: the IV
      const pIV = S.p(1, 0.6) * topDim;
      if (pIV > 0) {
        const ix = 110, iy = 240;
        E.panel(c, ix, iy, 560, 200, { a: pIV, r: 14, tint: C.gold });
        E.txt(c, 'IV: the first state', ix + 24, iy + 34, { size: 24, w: 800, col: C.gold, a: pIV });
        const pw = S.pw(1, 'eight words', 0.8);
        const hl0 = S.pw(2, 'first word', 0.5);
        IVW.forEach((w, i) => E.txt(c, w, ix + 24 + (i % 4) * 132, iy + 84 + Math.floor(i / 4) * 40, { size: 22, w: 700, mono: true, col: i === 0 ? mixc(C.ink, C.gold, hl0) : C.ink, a: pIV * clamp(pw * 8 - i) }));
        E.txt(c, 'from √2, √3, √5 … √19: the first 8 primes', ix + 24, iy + 172, { size: 19, w: 600, col: C.dim, a: pIV * S.pw(1, 'square roots', 0.6) });
        E.arrow(c, [[ix + 560, iy + 100], [770, fy + fh / 2]], S.pw(1, 'square roots', 0.6), { col: C.gold, lw: 2.5, a: pIV, dash: [8, 6] });
        // beat 2: where 6a09e667 comes from
        const p2 = S.p(2, 0.6) * topDim;
        if (p2 > 0) {
          const steps = [['√2 = 1.41421356…', 'Root 2'], ['fraction 0.41421356… × 2³² = 1,779,033,703.9…', 'its fraction'], ['→ 0x6a09e667', 'first word']];
          let x = 130;
          steps.forEach((st, i) => {
            const p = clamp((t - S.w(2, st[1])) / 0.5);
            const w = E.txt(c, st[0], x, 488, { size: 24, w: 700, col: i === 2 ? C.gold : C.ink, a: p2 * p });
            x += w + 40;
          });
          const pn = S.pw(2, 'Nothing up my sleeve', 0.6, 0, ease.back);
          E.chip(c, 1560, 488, 'nothing up my sleeve', { col: C.gold, size: 24, a: clamp(pn) * p2, s: 0.7 + 0.3 * pn });
        }
      }
      // beat 3: the chain
      const pc = S.p(3, 0.6);
      if (pc <= 0) return;
      const y = 700;
      const fxs = [520, 860, 1200];
      const labs = ['block 1', 'block 2', 'last block'];
      E.node(c, 110, y - 45, 190, 90, 'IV', { col: C.gold, a: pc, size: 30, mono: true });
      const tTr = S.w(3, 'once per block');
      const travel = clamp((t - tTr) / Math.max(1.5, S.w(3, 'the last state') - tTr));
      fxs.forEach((x, i) => {
        const bp = ease.out(clamp((t - S.b(3) - 0.2 - i * 0.35) / 0.5));
        E.chip(c, x, 560, labs[i], { col: C.cyan, size: 22, a: pc * bp, w: 170, hollow: true });
        E.txt(c, '512', x + 46, 608, { size: 18, w: 700, mono: true, col: C.cyan, a: pc * bp });
        E.arrow(c, [[x, 582], [x, y - 52]], bp, { col: C.cyan, lw: 2.5, a: pc * 0.8 });
        E.node(c, x - 60, y - 45, 120, 90, 'f', { col: S.col, a: pc, size: 38, mono: true, hot: travel * 3 > i ? 0.8 : 0 });
      });
      const segs = [[300, y], [460, y], [580, y], [800, y], [920, y], [1140, y], [1260, y], [1420, y]];
      [[300, 458], [580, 798], [920, 1138], [1260, 1418]].forEach(([a, b]) => {
        E.arrow(c, [[a, y], [b, y]], 1, { col: C.gold, lw: 2.5, a: pc * 0.8 });
        E.txt(c, '256', (a + b) / 2, y - 22, { size: 18, w: 700, mono: true, al: 'center', col: C.gold, a: pc * 0.9 });
      });
      if (travel > 0 && travel < 1) { const pt = E.pointAt(segs, travel); E.dot(c, pt[0], pt[1], 12, C.gold, pc, 22); }
      const pd = S.pw(3, 'the last state', 0.6);
      const dg = travel >= 1 ? 1 : 0.3;
      E.panel(c, 1430, y - 55, 380, 110, { a: pc * dg, tint: C.mint, glow: C.mint, glowA: pd * 0.6, r: 18 });
      E.txt(c, 'digest', 1620, y - 18, { size: 24, w: 800, al: 'center', col: C.mint, a: pc * dg });
      E.txt(c, '= the final state', 1620, y + 20, { size: 24, w: 700, mono: true, al: 'center', col: C.ink, a: pc * (travel >= 1 ? 1 : 0) });
      E.txt(c, 'state(i) = f(state(i-1), block i)', 960, 800, { size: 24, w: 700, mono: true, al: 'center', col: C.dim, a: pc * S.pw(3, 'feeding the next', 0.6) * (1 - S.p(4, 0.5)) });
      // beat 4: why
      const pw4 = S.p(4, 0.7, 0, ease.back);
      E.chip(c, E.W / 2, 840, 'secure fixed-size f  →  secure hash for any length', { col: S.col, size: 28, a: clamp(pw4), s: 0.6 + 0.4 * pw4 });
    },
  };

  // ---------------------------------------------------------------- helpers for the "inside" chapter
  const HEXW = n => n.toString(16).padStart(8, '0');
  // a row of eight word boxes a..h; vals: 8 hex strings; o.hl: per-box highlight colour or null
  function wordRow(c, x0, y, vals, o) {
    const bw = 170, gp = 22, names = 'abcdefgh';
    for (let i = 0; i < 8; i++) {
      const x = x0 + i * (bw + gp);
      const hl = o.hl ? o.hl[i] : null;
      const col = hl || o.col || C.blue;
      E.node(c, x, y, bw, 74, '', { col, a: o.a, hot: hl ? 0.6 : 0 });
      E.txt(c, names[i], x + 18, y + 22, { size: 20, w: 800, mono: true, col, a: o.a });
      if (vals) E.txt(c, vals[i], x + bw / 2, y + 48, { size: 24, w: 700, mono: true, al: 'center', col: hl ? C.ink : C.ink, a: o.a * (o.va == null ? 1 : o.va) });
    }
  }
  const BX = i => 150 + i * 192;

  // ================================================================ TWO DIFFERENT INPUTS
  SC.twoinputs = {
    head: 'The compression function has {two different inputs}',
    draw(c, S) {
      const t = S.t;
      // input 1: the incoming state
      const p1 = S.pw(0, 'the incoming state', 0.6);
      const lx = 110, ly = 240, lw = 760, lh = 400;
      E.panel(c, lx, ly, lw, lh, { a: p1, tint: C.gold, glow: C.gold, glowA: 0.3, r: 20 });
      E.txt(c, 'INPUT 1: the incoming state', lx + 30, ly + 44, { size: 28, w: 800, col: C.gold, a: p1 });
      E.txt(c, '256 bits = 8 words × 32 bits', lx + 30, ly + 84, { size: 22, w: 600, col: C.dim, a: p1 });
      IVW.forEach((w, i) => {
        const x = lx + 30 + (i % 4) * 178, y = ly + 120 + Math.floor(i / 4) * 80;
        const q = clamp(p1 * 8 - i);
        E.panel(c, x, y, 166, 60, { a: q, r: 8, tint: C.gold, fill: rgba(C.gold, 0.12) });
        E.txt(c, w, x + 83, y + 30, { size: 22, w: 700, mono: true, al: 'center', col: C.ink, a: q });
      });
      const pPrev = S.pw(0, "previous block's result", 0.6);
      E.txt(c, 'the previous block\'s result', lx + 30, ly + 326, { size: 24, w: 700, col: C.ink, a: pPrev });
      E.txt(c, '(for the first block: the IV, shown here)', lx + 30, ly + 362, { size: 22, w: 600, col: C.dim, a: S.pw(0, 'for the first block', 0.6) });
      // input 2: the message block
      const p2 = S.p(1, 0.6);
      const rx = 1050;
      E.panel(c, rx, ly, lw, lh, { a: p2, tint: C.cyan, glow: C.cyan, glowA: 0.3, r: 20 });
      E.txt(c, 'INPUT 2: the message block', rx + 30, ly + 44, { size: 28, w: 800, col: C.cyan, a: p2 });
      E.txt(c, '512 bits = 16 words × 32 bits', rx + 30, ly + 84, { size: 22, w: 600, col: C.dim, a: p2 });
      for (let i = 0; i < 16; i++) {
        const x = rx + 30 + (i % 4) * 178, y = ly + 116 + Math.floor(i / 4) * 52;
        const q = clamp(p2 * 16 - i);
        const v = i === 0 ? '61626380' : i === 15 ? '00000018' : '00000000';
        E.panel(c, x, y, 166, 44, { a: q, r: 6, tint: C.cyan, fill: rgba(C.cyan, i === 0 || i === 15 ? 0.2 : 0.06) });
        E.txt(c, v, x + 83, y + 22, { size: 20, w: 700, mono: true, al: 'center', col: i === 0 || i === 15 ? C.ink : C.dim, a: q });
      }
      E.txt(c, 'new message data: the padded "abc" block', rx + 30, ly + 362, { size: 22, w: 600, col: C.dim, a: S.pw(1, 'new message data', 0.6) });
      // not the same thing
      const pn = S.pw(1, 'It is not the state', 0.5, 0, ease.back);
      E.txt(c, '≠', 960, ly + lh / 2, { size: 90, w: 800, al: 'center', col: C.red, a: clamp(pn) });
      // both go into the compression function
      const pf = S.at(0.3, 0.6);
      E.node(c, 760, 730, 400, 96, 'compression function', { col: S.col, a: pf, size: 28 });
      E.arrow(c, [[lx + lw / 2, ly + lh + 6], [lx + lw / 2, 778], [756, 778]], p1, { col: C.gold, lw: 3, a: pf });
      E.arrow(c, [[rx + lw / 2, ly + lh + 6], [rx + lw / 2, 778], [1164, 778]], p2, { col: C.cyan, lw: 3, a: pf });
    },
  };

  // ================================================================ THE MESSAGE SCHEDULE
  SC.schedule = {
    head: 'Step 1: the block becomes the {message schedule}',
    draw(c, S) {
      const t = S.t;
      const x0 = 160, cw = 100, y0 = 270;
      const a0 = S.at(0, 0.6);
      const pCut = S.pw(0, 'cut it into sixteen words', 0.8);
      const pVal = S.p(1, 0.6);
      const p2 = S.p(2, 0.6);
      const srcs = [15, 10, 2, 1];
      E.txt(c, 'the 512-bit block, cut into 16 words of 32 bits', x0, y0 - 34, { size: 22, w: 700, col: C.cyan, a: a0 });
      for (let i = 0; i < 16; i++) {
        const gap = 8 * pCut;
        const x = x0 + i * cw + gap / 2;
        const isSrc = srcs.includes(i);
        const hl = (i === 0 ? S.pw(1, 'W 0 holds', 0.5) : 0) + (i === 15 ? S.pw(1, 'W 15 holds', 0.5) : 0) + (isSrc ? p2 * (1 - S.p(3, 0.5)) : 0);
        E.panel(c, x, y0, cw - gap, 70, { a: a0, r: 6, tint: hl > 0 ? C.gold : C.cyan, fill: rgba(hl > 0 ? C.gold : C.cyan, 0.08 + 0.2 * clamp(hl)) });
        E.txt(c, 'W' + i, x + (cw - gap) / 2, y0 + 22, { size: 17, w: 800, mono: true, al: 'center', col: hl > 0 ? C.gold : C.cyan, a: a0 * pCut });
        const v = i === 0 ? '61626380' : i === 15 ? '00000018' : '00000000';
        E.txt(c, v, x + (cw - gap) / 2, y0 + 50, { size: 16, w: 700, mono: true, al: 'center', col: (i === 0 || i === 15) ? C.ink : C.faint, a: a0 * pVal });
      }
      E.txt(c, 'W0 = 61 62 63 80: the letters a, b, c and the 80 byte', x0, y0 + 110, { size: 22, w: 600, col: C.ink, a: S.pw(1, 'W 0 holds', 0.5) * (1 - S.p(2, 0.5)) });
      E.txt(c, 'W15 = 00000018: the length, 24 bits', x0 + 1600, y0 + 110, { size: 22, w: 600, al: 'right', col: C.ink, a: S.pw(1, 'W 15 holds', 0.5) * (1 - S.p(2, 0.5)) });
      // beat 2: the formula and W17
      if (p2 > 0) {
        const d3 = 1 - 0.6 * S.p(3, 0.5);
        E.txt(c, 'W[t] = σ1(W[t−2]) + W[t−7] + σ0(W[t−15]) + W[t−16]', 960, 420, { size: 32, w: 700, al: 'center', col: C.ink, a: p2 * d3 });
        E.txt(c, 'σ0, σ1: XOR of two rotations and a shift of the word  ·  + is addition mod 2³²', 960, 462, { size: 21, w: 600, al: 'center', col: C.dim, a: p2 * d3 });
        const pe = S.pw(2, 'for example', 0.6);
        E.txt(c, 'W17 = σ1(W15) + W10 + σ0(W2) + W1', 960, 530, { size: 28, w: 700, al: 'center', col: C.gold, a: pe * d3 });
        E.txt(c, '= σ1(00000018) + 0 + 0 + 0 = 000f0000', 960, 574, { size: 28, w: 700, mono: true, al: 'center', col: C.ink, a: S.pw(2, 'comes out as', 0.6) * d3 });
        E.txt(c, 'the four source words are highlighted above', 960, 618, { size: 20, w: 600, al: 'center', col: C.gold, a: pe * d3 });
      }
      // beat 3: all 64 words, read-only
      const p3 = S.p(3, 0.6);
      if (p3 > 0) {
        const sy = 660, sw = 1600 / 64;
        const sweep = clamp((t - S.b(3)) / 2.2);
        for (let i = 0; i < 64; i++) {
          const show = i < 16 ? 1 : clamp(sweep * 48 - (i - 16));
          if (show <= 0) continue;
          const col = i < 16 ? C.cyan : C.violet;
          E.panel(c, x0 + i * sw + 1.5, sy, sw - 3, 44, { a: p3 * show, r: 3, tint: col, fill: rgba(col, 0.25) });
        }
        E.txt(c, 'W0 … W15: the block', x0, sy - 22, { size: 20, w: 700, col: C.cyan, a: p3 });
        E.txt(c, 'W16 … W63: computed by the formula', x0 + 1600, sy - 22, { size: 20, w: 700, al: 'right', col: C.violet, a: p3 * clamp(sweep * 2) });
        E.txt(c, 'the message schedule: 64 words, W0 … W63', 960, sy + 80, { size: 24, w: 700, al: 'center', col: C.ink, a: p3 });
        const pl = S.pw(3, 'never change it', 0.5, 0, ease.back);
        E.chip(c, 960, 850, 'READ-ONLY: the rounds read it, never change it', { col: C.gold, size: 26, a: clamp(pl), s: 0.7 + 0.3 * pl });
      }
    },
  };

  // ================================================================ 64 ROUNDS OVER a..h
  SC.rounds = {
    head: 'Step 2: 64 rounds change only {a … h}',
    draw(c, S) {
      const t = S.t;
      const x0 = 160, sw = 1600 / 64, sy = 250;
      const a0 = S.at(0, 0.6);
      // the read-only schedule strip
      for (let i = 0; i < 64; i++) {
        const col = i < 16 ? C.cyan : C.violet;
        E.panel(c, x0 + i * sw + 1.5, sy, sw - 3, 34, { a: a0 * 0.8, r: 3, tint: col, fill: rgba(col, 0.18) });
      }
      E.txt(c, 'message schedule W0 … W63 (read-only)', x0, sy - 20, { size: 20, w: 700, col: C.dim, a: a0 });
      // beat 1: round t reads W[t] and K[t]; a..h update (first four rounds, slowly)
      const e1 = S.b(2);
      const inB1 = t >= S.w(1, 'Round t reads') && t < e1;
      const rt = inB1 ? Math.min(3, Math.floor((t - S.w(1, 'Round t reads')) / 1.6)) : 0;
      const shift = S.p(2, 0.5);
      const fadeShift = 1 - S.p(3, 0.5);
      // working words row
      const wy = 420;
      const vals = inB1 ? ABC_ROUNDS[rt + 1] : IVW;
      const pS = S.p(2, 0.4);
      const pA = S.pw(2, 'only a and e', 0.5);
      const hl = [0, 1, 2, 3, 4, 5, 6, 7].map(i => ((i === 0 || i === 4) && pA > 0 ? C.mint : null));
      E.txt(c, pS > 0 ? 'before round 0' : inB1 ? 'a … h after round ' + rt : 'working words a … h = a copy of the incoming state', BX(0), wy - 22, { size: 20, w: 700, col: C.gold, a: a0 * fadeShift });
      wordRow(c, BX(0), wy, pS > 0 ? IVW : vals, { a: a0 * fadeShift, col: C.gold, hl: pS > 0 ? hl : null });
      const pOnly = S.pw(0, 'the only thing', 0.5);
      E.chip(c, 960, wy + 120, 'the ONLY thing the rounds change', { col: C.gold, size: 24, a: pOnly * (1 - S.p(1, 0.4)) });
      if (inB1) {
        const px = x0 + rt * sw + sw / 2;
        E.arrow(c, [[px, sy + 38], [px, sy + 90], [960, sy + 90], [960, wy - 44]], 1, { col: C.gold, lw: 2.5, a: 0.9 });
        E.panel(c, x0 + rt * sw, sy - 2, sw, 38, { a: 1, r: 4, tint: C.gold, fill: rgba(C.gold, 0.7) });
        E.chip(c, 960, wy + 120, 'round ' + rt + ':  reads W' + rt + ' and K' + rt, { col: C.gold, size: 26, mono: true });
        E.txt(c, 'K' + rt + ' = 0x' + ['428a2f98', '71374491', 'b5c0fbcf', 'e9b5dba5'][rt] + '  (from the cube root of ' + [2, 3, 5, 7][rt] + ')', 960, wy + 176, { size: 21, w: 600, al: 'center', col: C.dim, a: 1 });
      }
      const p64 = S.pw(1, "that's why there are 64", 0.5, 0, ease.back);
      E.chip(c, 960, wy + 236, '64 rounds ↔ 64 schedule words: one each', { col: C.violet, size: 24, a: clamp(p64) * (1 - S.p(2, 0.3)) });
      // beat 2: the shift, round 0 before and after
      if (pS > 0) {
        const ay = 650;
        E.txt(c, 'after round 0', BX(0), ay - 22, { size: 20, w: 700, col: C.mint, a: pS * fadeShift });
        const after = ABC_ROUNDS[1];
        const tSh = S.w(2, 'shift one place');
        const hl2 = [0, 1, 2, 3, 4, 5, 6, 7].map(i => ((i === 0 || i === 4) ? C.mint : null));
        for (let i = 0; i < 8; i++) {
          const isNew = i === 0 || i === 4;
          const q = isNew ? pA : clamp((t - tSh - [0, 0, 0.5, 1.0, 0, 1.5, 2.0, 2.5][i]) / 0.5);
          wordRowOne(c, i, ay, q > 0 ? after[i] : '', { a: pS * fadeShift, hl: isNew ? hl2[i] : null, va: q });
          if (!isNew) E.arrow(c, [[BX(i - 1) + 85, wy + 78], [BX(i) + 85, ay - 6]], q, { col: C.dim, lw: 2.5, a: pS * fadeShift });
        }
        E.txt(c, 'new', BX(0) + 85, ay + 100, { size: 20, w: 800, al: 'center', col: C.mint, a: pA * fadeShift });
        E.txt(c, 'new', BX(4) + 85, ay + 100, { size: 20, w: 800, al: 'center', col: C.mint, a: pA * fadeShift });
        E.txt(c, 'b ← old a,  c ← old b,  d ← old c,  f ← old e,  g ← old f,  h ← old g', 960, ay + 150, { size: 22, w: 600, al: 'center', col: C.dim, a: clamp((t - tSh) / 0.6) * fadeShift });
      }
      // beat 3: why so much work
      const p3 = S.p(3, 0.6);
      if (p3 > 0) {
        E.chip(c, 960, 520, 'the schedule spreads every bit of the block over many words', { col: C.cyan, size: 26, a: p3 });
        const pm = S.pw(3, 'safety margin', 0.6, 0, ease.back);
        E.chip(c, 960, 640, 'many rounds = a safety margin', { col: C.violet, size: 26, a: clamp(pm), s: 0.7 + 0.3 * pm });
        E.txt(c, 'known attacks only break cut-down versions with fewer rounds', 960, 720, { size: 24, w: 600, al: 'center', col: C.dim, a: S.pw(3, 'cut-down versions', 0.6) });
      }
    },
  };
  function wordRowOne(c, i, y, val, o) {
    const x = BX(i), bw = 170, col = o.hl || C.blue;
    E.node(c, x, y, bw, 74, '', { col, a: o.a, hot: o.hl ? 0.6 * clamp(o.va) : 0 });
    E.txt(c, 'abcdefgh'[i], x + 18, y + 22, { size: 20, w: 800, mono: true, col, a: o.a });
    if (val) E.txt(c, val, x + bw / 2, y + 48, { size: 24, w: 700, mono: true, al: 'center', col: C.ink, a: o.a * clamp(o.va) });
  }

  // ================================================================ OPERATIONS, CHOOSE AND MAJORITY
  SC.chmaj = {
    head: 'Cheap operations, and two helpers: {choose} and {majority}',
    draw(c, S) {
      const t = S.t;
      const cw = 96, chh = 64;
      function bitRow(x, y, label, bits, o) {
        E.txt(c, label, x - 30, y + chh / 2, { size: 26, w: 800, mono: true, al: 'right', col: o.lcol || C.ink, a: o.a });
        for (let i = 0; i < 4; i++) {
          const hl = o.hl ? o.hl[i] : 0;
          const show = o.show ? o.show[i] : 1;
          if (show <= 0) continue;
          const hc = o.hcol || C.gold;
          E.panel(c, x + i * cw + 4, y + 4, cw - 8, chh - 8, { a: o.a * show, r: 8, tint: hl > 0 ? hc : C.faint, fill: rgba(hl > 0 ? hc : C.ink, hl > 0 ? 0.25 * hl : 0.04), glow: hl > 0 ? hc : null, glowA: 0.5 * hl });
          E.txt(c, bits[i], x + i * cw + cw / 2, y + chh / 2, { size: 32, w: 800, mono: true, al: 'center', col: hl > 0 ? C.ink : C.dim, a: o.a * show });
        }
      }
      // ---- beat 0: the cheap operations (4-bit examples)
      const aOps = S.at(0, 0.6) * (1 - S.p(1, 0.5));
      if (aOps > 0) {
        const ops = [
          ['addition mod 2³²', 'addition', C.cyan, ['  1101', '+ 0110', '= 1 0011', '→   0011'], 'drop the carry out of the top bit'],
          ['rotation', 'rotation', C.violet, ['  1011', 'rotate right 1', '= 1101', ''], 'the bit pushed off the end comes back at the front'],
          ['XOR', 'X OR', C.pink, ['  1100', 'XOR 1010', '= 0110', ''], '1 where the two bits differ'],
        ];
        ops.forEach((o, i) => {
          const p = ease.back(clamp((t - S.w(0, o[1])) / 0.5));
          if (p <= 0) return;
          const x = 110 + i * 580, y = 240;
          E.panel(c, x, y, 540, 470, { a: clamp(p) * aOps, tint: o[2], r: 20 });
          E.txt(c, o[0], x + 30, y + 46, { size: 30, w: 800, col: o[2], a: clamp(p) * aOps });
          o[3].forEach((ln, k) => E.txt(c, ln, x + 270, y + 130 + k * 56, { size: 32, w: 700, mono: true, al: 'center', col: k === 3 || (k === 2 && !o[3][3]) ? o[2] : C.ink, a: clamp(p) * aOps }));
          E.txt(c, o[4], x + 270, y + 410, { size: 21, w: 600, al: 'center', col: C.dim, a: clamp(p) * aOps });
        });
        E.txt(c, '4-bit examples; SHA-256 does the same on 32-bit words', 960, 760, { size: 22, w: 600, al: 'center', col: C.dim, a: aOps * S.pw(0, 'X OR', 0.5) });
        const ph = S.pw(0, 'bit-picking helpers', 0.5, 0, ease.back);
        E.chip(c, 960, 840, 'plus two bit-picking helpers: choose and majority', { col: C.gold, size: 26, a: clamp(ph) * aOps, s: 0.7 + 0.3 * ph });
      }
      // ---- Choose (left), beats 1-3
      const aC = S.p(1, 0.6) * (1 - 0.45 * S.p(4, 0.6));
      if (aC <= 0) return;
      const px = 110, py = 230, pw = 820, ph2 = 650;
      E.panel(c, px, py, pw, ph2, { a: aC, tint: C.orange, r: 22 });
      E.txt(c, 'Ch(e, f, g): choose', px + 34, py + 46, { size: 30, w: 800, col: C.orange, a: aC });
      E.txt(c, 'f here = the sixth working word (not the compression function)', px + 34, py + 86, { size: 21, w: 600, col: C.dim, a: aC * S.pw(1, 'Careful', 0.6) });
      E.txt(c, 'e = 1 → take f\'s bit  ·  e = 0 → take g\'s bit', px + 34, py + 120, { size: 22, w: 700, col: C.ink, a: aC * S.p(2, 0.5) });
      const bx = px + 300, by0 = py + 160;
      const p1 = S.pw(2, 'where e is one', 0.5), p0 = S.pw(2, 'where e is zero', 0.5);
      const tA = S.w(3, 'The first two columns'), tB = S.w(3, 'The last two');
      const colP = [clamp((t - tA) / 0.4), clamp((t - tA - 0.8) / 0.4), clamp((t - tB) / 0.4), clamp((t - tB - 0.8) / 0.4)];
      const inB3 = t >= S.b(3);
      const eHL = inB3 ? [0, 0, 0, 0] : [p1 * (1 - p0), p1 * (1 - p0), p0, p0];
      bitRow(bx, by0, 'e', '1100', { a: aC, hl: eHL, hcol: C.orange });
      bitRow(bx, by0 + 90, 'f', '0101', { a: aC, hl: inB3 ? [colP[0], colP[1], 0, 0] : [p1 * (1 - p0), p1 * (1 - p0), 0, 0], hcol: C.cyan });
      bitRow(bx, by0 + 180, 'g', '0011', { a: aC, hl: inB3 ? [0, 0, colP[2], colP[3]] : [0, 0, p0, p0], hcol: C.violet });
      c.save(); c.globalAlpha *= aC * clamp(colP[0] * 2); c.fillStyle = rgba(C.ink, 0.2); c.fillRect(bx - 60, by0 + 268, cw * 4 + 70, 2); c.restore();
      bitRow(bx, by0 + 290, 'Ch', '0111', { a: aC, show: colP, hl: colP, hcol: C.orange, lcol: C.orange });
      [0, 1, 2, 3].forEach(i => {
        const p = colP[i];
        if (p <= 0) return;
        const fromY = i < 2 ? by0 + 90 + chh : by0 + 180 + chh;
        E.arrow(c, [[bx + i * cw + cw / 2 + 30, fromY - 6], [bx + i * cw + cw / 2 + 30, by0 + 290 + 6]], p, { col: i < 2 ? C.cyan : C.violet, lw: 2.5, a: aC * 0.9 });
      });
      E.txt(c, 'e = 1: from f', bx + cw, by0 + 404, { size: 20, w: 700, al: 'center', col: C.cyan, a: aC * colP[0] });
      E.txt(c, 'e = 0: from g', bx + 3 * cw, by0 + 404, { size: 20, w: 700, al: 'center', col: C.violet, a: aC * colP[2] });
      const pRes = S.pw(3, 'Choose gives', 0.5, 0, ease.back);
      E.chip(c, px + pw / 2, py + ph2 - 46, 'Ch(1100, 0101, 0011) = 0111', { col: C.orange, size: 26, mono: true, a: clamp(pRes) * aC, s: 0.7 + 0.3 * pRes });
      // ---- Majority (right), beat 4
      const aM = S.p(4, 0.6);
      if (aM <= 0) return;
      const mx = 990, my = 230;
      E.panel(c, mx, my, pw, ph2, { a: aM, tint: C.mint, r: 22, glow: C.mint, glowA: 0.3 });
      E.txt(c, 'Maj(a, b, c): majority', mx + 34, my + 46, { size: 30, w: 800, col: C.mint, a: aM });
      E.txt(c, 'each column: whatever at least two of the three have', mx + 34, my + 86, { size: 21, w: 600, col: C.dim, a: aM });
      const mbx = mx + 300, mby = my + 160;
      const tv = S.w(4, 'columns vote');
      const cols = [0, 1, 2, 3].map(i => clamp((t - tv - i * 0.7) / 0.4));
      const aB = '1100', bB = '1010', cB = '0110', mB = '1110';
      const hlFor = s => [0, 1, 2, 3].map(i => (s[i] === mB[i] ? cols[i] : 0));
      bitRow(mbx, mby, 'a', aB, { a: aM, hl: hlFor(aB), hcol: C.mint });
      bitRow(mbx, mby + 90, 'b', bB, { a: aM, hl: hlFor(bB), hcol: C.mint });
      bitRow(mbx, mby + 180, 'c', cB, { a: aM, hl: hlFor(cB), hcol: C.mint });
      c.save(); c.globalAlpha *= aM * clamp(cols[0] * 2); c.fillStyle = rgba(C.ink, 0.2); c.fillRect(mbx - 60, mby + 268, cw * 4 + 70, 2); c.restore();
      bitRow(mbx, mby + 290, 'Maj', mB, { a: aM, show: cols, hl: cols, hcol: C.mint, lcol: C.mint });
      [0, 1, 2, 3].forEach(i => {
        const ones = +aB[i] + +bB[i] + +cB[i];
        E.txt(c, ones + ' of 3', mbx + i * cw + cw / 2, mby + 404, { size: 19, w: 700, al: 'center', col: C.dim, a: aM * cols[i] });
      });
      const pM = S.pw(4, 'majority gives', 0.5, 0, ease.back);
      E.chip(c, mx + pw / 2, my + ph2 - 46, 'Maj(1100, 1010, 0110) = 1110', { col: C.mint, size: 26, mono: true, a: clamp(pM) * aM, s: 0.7 + 0.3 * pM });
    },
  };

  // ================================================================ ROUND 0 FOR "abc"
  SC.round = {
    head: 'Round 0 for "abc", with {real numbers}',
    draw(c, S) {
      const t = S.t;
      const yT = 250, yB = 760;
      const aT = S.at(0, 0.6);
      const use1 = S.pw(0, 'T 1 mixes', 0.5) * (1 - S.p(1, 0.4));
      const use2 = S.p(1, 0.5) * (1 - S.p(2, 0.4));
      const hlT = [0, 1, 2, 3, 4, 5, 6, 7].map(i => ((i >= 4 && use1 > 0) || (i < 3 && use2 > 0) ? C.gold : null));
      E.txt(c, 'before round 0: a … h = the IV', BX(0), yT - 20, { size: 20, w: 700, col: C.dim, a: aT });
      wordRow(c, BX(0), yT, IVW, { a: aT, col: C.blue, hl: hlT });
      const fadeTop = 1 - 0.55 * S.p(2, 0.5);
      // T1
      const pT1 = S.pw(0, 'two sums', 0.5) * fadeTop;
      if (pT1 > 0) {
        const y = 400;
        const terms = [['h', '5be0cd19'], ['Σ1(e)', '3587272b'], ['Ch(e,f,g)', '1f85c98c'], ['K0', '428a2f98'], ['W0', '61626380']];
        const t0 = S.w(0, 'T 1 mixes');
        E.txt(c, 'T1 =', 150, y + 22, { size: 30, w: 800, col: C.gold, a: pT1 });
        terms.forEach((tm, i) => {
          const p = clamp((t - t0 - i * 0.5) / 0.4);
          const x = 330 + i * 250;
          if (i > 0) E.txt(c, '+', x - 36, y + 22, { size: 30, w: 800, al: 'center', col: C.dim, a: pT1 * p });
          E.txt(c, tm[0], x + 80, y, { size: 24, w: 700, al: 'center', col: C.ink, a: pT1 * p });
          E.txt(c, tm[1], x + 80, y + 40, { size: 24, w: 700, mono: true, al: 'center', col: C.dim, a: pT1 * p });
        });
        const pSum = clamp((t - t0 - 3.0) / 0.5);
        E.txt(c, '= 54da50e8', 1580, y + 40, { size: 26, w: 800, mono: true, col: C.gold, a: pT1 * pSum });
        E.txt(c, 'K0 from the cube root of 2  ·  W0 = the first schedule word (61 62 63 80)', 330, y + 86, { size: 20, w: 600, col: C.dim, a: pT1 * pSum });
      }
      // T2
      const pT2 = S.p(1, 0.5) * fadeTop;
      if (pT2 > 0) {
        const y = 560;
        E.txt(c, 'T2 =', 150, y + 22, { size: 30, w: 800, col: C.gold, a: pT2 });
        [['Σ0(a)', 'ce20b47e'], ['Maj(a,b,c)', '3a6fe667']].forEach((tm, i) => {
          const p = clamp((t - S.b(1) - 0.3 - i * 0.6) / 0.4);
          const x = 330 + i * 250;
          if (i > 0) E.txt(c, '+', x - 36, y + 22, { size: 30, w: 800, al: 'center', col: C.dim, a: pT2 * p });
          E.txt(c, tm[0], x + 80, y, { size: 24, w: 700, al: 'center', col: C.ink, a: pT2 * p });
          E.txt(c, tm[1], x + 80, y + 40, { size: 24, w: 700, mono: true, al: 'center', col: C.dim, a: pT2 * p });
        });
        E.txt(c, '= 08909ae5', 830, y + 40, { size: 26, w: 800, mono: true, col: C.gold, a: pT2 * clamp((t - S.b(1) - 1.6) / 0.5) });
        const ps = S.pw(1, 'scrambled copy', 0.5);
        E.txt(c, 'Σ0(a) = a rotated by 2, 13 and 22, XORed', 1130, y + 10, { size: 21, w: 600, col: C.ink, a: pT2 * ps });
        E.txt(c, 'Σ1(e) = e rotated by 6, 11 and 25, XORed', 1130, y + 44, { size: 21, w: 600, col: C.ink, a: pT2 * ps });
      }
      // the result
      const pR = S.p(2, 0.5);
      if (pR <= 0) return;
      E.txt(c, 'after round 0', BX(0), yB - 20, { size: 20, w: 700, col: C.mint, a: pR });
      const pA = S.pw(2, 'The new a', 0.5, 0, ease.back), pE = S.pw(2, 'The new e', 0.5, 0, ease.back);
      const tSh = S.w(2, 'other six shift');
      const after = ABC_ROUNDS[1];
      for (let i = 0; i < 8; i++) {
        const isNew = i === 0 || i === 4;
        const q = isNew ? (i === 0 ? pA : pE) : clamp((t - tSh - (i % 4) * 0.2) / 0.5);
        wordRowOne(c, i, yB, after[i], { a: pR, hl: isNew ? C.mint : null, va: q });
      }
      E.txt(c, 'a = T1 + T2', BX(0) + 85, yB + 100, { size: 20, w: 700, al: 'center', col: C.mint, a: pR * clamp(pA) });
      E.txt(c, 'e = d + T1', BX(4) + 85, yB + 100, { size: 20, w: 700, al: 'center', col: C.mint, a: pR * clamp(pE) });
      E.txt(c, '(b, c, d, f, g, h: shifted copies)', BX(6), yB + 100, { size: 20, w: 600, al: 'center', col: C.dim, a: pR * clamp((t - tSh) / 0.5) });
    },
  };

  // ================================================================ THE FEED-FORWARD
  SC.feedfwd = {
    head: 'The {feed-forward}: add the incoming state back',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const FIN = ABC_ROUNDS[64];
      const OUT = FIN.map((x, i) => HEXW((parseInt(x, 16) + parseInt(IVW[i], 16)) >>> 0));
      const rows = [['the incoming state (here the IV)', IVW, C.gold, 250, 'add the incoming state'], ['a … h after round 63', FIN, C.blue, 390, 'the final a to h'], ['= the new state', OUT, C.mint, 560, 'Word by word']];
      const p1 = S.p(1, 0.5);
      rows.forEach((r, k) => {
        const p = k === 2 ? S.pw(1, r[4], 0.6) : S.pw(0, r[4], 0.6);
        if (p <= 0) return;
        E.txt(c, r[0], BX(0), r[3] - 20, { size: 20, w: 700, col: r[2], a: p });
        const hl = [0, 1, 2, 3, 4, 5, 6, 7].map(i => (i === 0 && p1 > 0 ? r[2] : null));
        wordRow(c, BX(0), r[3], r[1], { a: p * (1 - 0.5 * S.p(2, 0.5)), col: r[2], hl });
      });
      const pPlus = S.pw(0, 'the final a to h', 0.5);
      E.txt(c, '+', 100, 360, { size: 54, w: 800, al: 'center', col: C.ink, a: pPlus });
      c.save(); c.globalAlpha *= S.pw(1, 'Word by word', 0.5); c.fillStyle = rgba(C.ink, 0.25); c.fillRect(BX(0), 520, 8 * 192 - 22, 2); c.restore();
      const pNot = S.pw(0, 'Not the message block', 0.5, 0, ease.back);
      E.chip(c, 960, 492, 'the 8-word incoming state, NOT the 16-word message block', { col: C.red, size: 22, a: clamp(pNot) * (1 - S.p(1, 0.4)) });
      if (p1 > 0) {
        const pc = S.pw(1, 'the first words add up', 0.6);
        E.txt(c, '6a09e667 + 506e3058 = ba7816bf  (mod 2³²)', 960, 690, { size: 30, w: 700, mono: true, al: 'center', col: C.ink, a: p1 * pc * (1 - S.p(2, 0.5)) });
        E.txt(c, 'SHA-256("abc") = ba7816bf 8f01cfea 414140de 5dae2223 …', 960, 740, { size: 24, w: 700, mono: true, al: 'center', col: C.mint, a: p1 * S.pw(1, 'the first word of', 0.6) * (1 - S.p(2, 0.5)) });
      }
      // beat 2: why
      const p2 = S.p(2, 0.6);
      if (p2 > 0) {
        const y = 720;
        const xs = [300, 620, 940, 1260, 1580];
        const labs = ['incoming state', 'round 0', 'round 1', '…', 'round 63'];
        xs.forEach((x, i) => E.chip(c, x, y, labs[i], { col: i === 0 ? C.gold : C.blue, size: 22, a: p2, w: 200 }));
        const pb = S.pw(2, 'run backwards', 1.6, 0, ease.inOut);
        for (let i = 0; i < 4; i++) {
          E.arrow(c, [[xs[i] + 104, y - 14], [xs[i + 1] - 104, y - 14]], 1, { col: C.dim, lw: 2, a: p2 * 0.6 });
          E.arrow(c, [[xs[i + 1] - 104, y + 16], [xs[i] + 104, y + 16]], clamp(pb * 4 - (3 - i)), { col: C.red, lw: 2.5, a: p2 });
        }
        E.txt(c, 'knowing W0 … W63, every round can be undone', 960, y + 60, { size: 22, w: 700, al: 'center', col: C.red, a: p2 * pb });
        const pw = S.pw(2, 'Adding the state back', 0.6, 0, ease.back);
        E.chip(c, 960, 856, 'adding the incoming state back makes the compression function one-way', { col: C.mint, size: 24, a: clamp(pw), s: 0.7 + 0.3 * pw });
      }
    },
  };
})();
/* Part B: length extension, the SHA-3 sponge, resistant variants, where you'll meet it, recap. */
(function () {
  'use strict';
  const SC = window.LV.def(4);
  const E = window.ENGINE;
  const { C, clamp, lerp, ease, rnd, rgba, mixc } = E;
  const PAL = [C.cyan, C.pink, C.orange, C.violet, C.mint, C.gold];

  function step(c, x, y, n, col, p) {
    if (p <= 0) return;
    E.chip(c, x, y, 'STEP ' + n, { col, size: 20, a: clamp(p), s: 0.7 + 0.3 * ease.back(clamp(p)), w: 120 });
  }

  // ================================================================ LENGTH EXTENSION
  SC.lengthext = {
    head: 'Length extension: the digest {is the state}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      // the tagged request
      E.txt(c, 'GET /pay?amount=10&tag=8c7f7f54…', 120, 240, { size: 26, w: 700, mono: true, col: C.ink, a: a0 });
      E.txt(c, 'tag = SHA-256(secret || "amount=10")    the secret is unknown to the attacker', 120, 280, { size: 20, w: 600, mono: true, col: C.dim, a: a0 });
      // the server's single padded block
      const by = 330, bh = 56;
      const p1 = S.p(1, 0.6);
      const segs = [['secret: 16 B', 230, C.red], ['amount=10', 190, C.cyan], ['80, 30 × 00', 300, C.gold], ['…00 C8', 190, C.violet]];
      const pPad = S.pw(2, 'write out', 0.6);
      step(c, 200, by + bh / 2, 1, C.gold, S.p(2, 0.5));
      let x = 300;
      segs.forEach((s, i) => {
        const hl = i >= 2 ? pPad : 0;
        const show = i < 2 ? 1 : 0.25 + 0.75 * pPad;
        E.panel(c, x + 3, by, s[1] - 6, bh, { a: a0 * show, r: 8, tint: s[2], glow: hl > 0 ? s[2] : null, glowA: hl * 0.7, fill: rgba(s[2], 0.12 + 0.18 * hl) });
        E.txt(c, i < 2 ? s[0] : (pPad > 0 ? s[0] : '?'), x + s[1] / 2, by + bh / 2, { size: 21, w: 700, mono: true, al: 'center', col: C.ink, a: a0 * show });
        x += s[1];
      });
      E.txt(c, 'one 64-byte block: 16 + 9 + 1 + 30 + 8 = 64', 300, by + bh + 22, { size: 18, w: 600, col: C.dim, a: a0 * p1 });
      E.txt(c, '← padding P: the attacker can write it', x + 20, by + bh / 2, { size: 22, w: 700, col: C.gold, a: pPad });
      E.txt(c, 'from the length alone', x + 20, by + bh / 2 + 32, { size: 20, w: 600, col: C.dim, a: pPad });
      // beat 1: the numbers
      E.txt(c, '16 + 9 = 25 bytes = 200 bits = 0xC8', 830, 440, { size: 24, w: 700, mono: true, col: C.violet, a: p1 * (1 - 0.6 * S.p(3, 0.5)) });
      const y = 520;
      E.node(c, 110, y - 45, 150, 90, 'IV', { col: C.gold, a: a0, size: 28, mono: true });
      E.arrow(c, [[260, y], [656, y]], 1, { col: C.gold, lw: 2.5, a: a0 * 0.8 });
      E.arrow(c, [[720, by + bh + 34], [720, y - 50]], 1, { col: C.dim, lw: 2.5, a: a0 * 0.8 });
      E.node(c, 660, y - 45, 120, 90, 'f', { col: S.col, a: a0, size: 38, mono: true, hot: 0.4 });
      E.arrow(c, [[780, y], [1336, y]], 1, { col: C.gold, lw: 2.5, a: a0 * 0.8 });
      const pSig = S.pw(0, 'whole final state', 0.6);
      E.panel(c, 1340, y - 55, 470, 110, { a: a0, tint: C.mint, glow: C.mint, glowA: pSig * 0.6, r: 18 });
      E.txt(c, 'tag = 8c7f7f54…', 1575, y - 18, { size: 24, w: 800, mono: true, al: 'center', col: C.mint, a: a0 });
      E.txt(c, '= the whole final state', 1575, y + 20, { size: 22, w: 700, al: 'center', col: C.ink, a: a0 * pSig });
      // beats 3-4: the attacker keeps hashing
      const pA = S.p(3, 0.6);
      if (pA > 0) {
        const y2 = 740;
        step(c, 170, 640, 2, C.red, pA);
        E.emoji(c, '😈', 170, y2 - 10, 60, pA);
        E.txt(c, 'attacker', 170, y2 + 44, { size: 20, w: 700, al: 'center', col: C.red, a: pA });
        const pSt = S.pw(3, 'load the tag', 0.8);
        E.arrow(c, [[1575, y + 56], [1575, 630], [1000, 630], [1000, y2 - 50]], pSt, { col: C.red, lw: 3, a: pA, dash: [10, 8], dashOff: -t * 30 });
        E.txt(c, 'start from the tag', 1290, 610, { size: 20, w: 700, al: 'center', col: C.red, a: pA * pSt });
        const pB = S.pw(3, 'their own block', 0.6);
        const segs2 = [['&amount=1000000', 330, C.red], ['80 00 … 00', 170, C.gold], ['…02 78', 150, C.violet]];
        let x2 = 270;
        segs2.forEach(s => {
          E.panel(c, x2 + 3, y2 - 28, s[1] - 6, bh, { a: pA * pB, r: 8, tint: s[2], fill: rgba(s[2], 0.16) });
          E.txt(c, s[0], x2 + s[1] / 2, y2, { size: 20, w: 700, mono: true, al: 'center', col: C.ink, a: pA * pB });
          x2 += s[1];
        });
        E.txt(c, 'new length: 64 + 15 = 79 bytes = 632 bits = 0x278', 270, y2 + 52, { size: 18, w: 600, mono: true, col: C.dim, a: pA * S.pw(3, '79 bytes', 0.5) });
        E.arrow(c, [[x2 + 4, y2], [936, y2]], pB, { col: C.red, lw: 3, a: pA });
        E.node(c, 940, y2 - 45, 120, 90, 'f', { col: C.red, a: pA * pB, size: 38, mono: true, hot: pB * 0.6 });
        const pV = S.p(4, 0.6);
        E.arrow(c, [[1060, y2], [1196, y2]], pV, { col: C.red, lw: 3, a: pA });
        E.panel(c, 1200, y2 - 55, 610, 110, { a: pA * pV, tint: C.red, glow: C.red, glowA: 0.5, r: 18 });
        E.txt(c, 'new tag = 430e70ec…, no secret used', 1230, y2 - 18, { size: 22, w: 800, col: C.red, a: pA * pV });
        E.txt(c, 'for secret||amount=10||P||&amount=1000000', 1230, y2 + 20, { size: 18, w: 600, mono: true, col: C.ink, a: pA * pV });
      }
      // beat 5: send it; the server agrees
      const p5 = S.p(5, 0.6);
      if (p5 > 0) {
        step(c, 170, 846, 3, C.pink, p5);
        E.txt(c, 'GET /pay?amount=10%80%00…%00%C8&amount=1000000&tag=430e70ec…', 270, 846, { size: 22, w: 700, mono: true, col: C.ink, a: p5 });
        const pm = S.pw(5, 'agrees', 0.5, 0, ease.back);
        E.txt(c, 'server: SHA-256(secret || query) = 430e70ec…', 270, 890, { size: 19, w: 600, mono: true, col: C.dim, a: clamp(pm) });
        E.chip(c, 1640, 884, 'matches: accepted', { col: C.red, size: 22, a: clamp(pm), s: 0.7 + 0.3 * pm });
      }
    },
  };

  // ================================================================ THE SHA-3 SPONGE
  SC.sponge = {
    head: 'SHA-3: a {sponge}, not a chain',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const X0 = 280, BW = 1360, Y = 440, BH = 100;
      const RW = BW * 1088 / 1600, OW = BW * 256 / 1600;
      const pRate = S.pw(0, 'the rate', 0.5), pCap = S.pw(0, 'the capacity', 0.5);
      // permutation windows in beat 2: three chunks
      const b2 = S.b(2), d2 = Math.max(3, S.e(2) - b2 + 0.6);
      const k = Math.floor(clamp((t - b2) / d2, 0, 0.999) * 3);
      const local = (t - b2) - k * d2 / 3;
      const inB2 = t >= b2 && t < b2 + d2;
      const drop = inB2 ? clamp(local / 0.6) : 0;
      const perm = inB2 ? clamp((local - 0.7) / 0.9) : 0;
      // squeeze windows (beat 4: more permutations)
      const b4 = S.b(4);
      const sq = t >= b4 ? Math.min(4, Math.floor((t - b4) / 1.1)) : 0;
      const permS = t >= b4 ? clamp(((t - b4) % 1.1) / 0.6) * (sq < 4 ? 1 : 0) : 0;
      const scr = (perm > 0 && perm < 1) || (permS > 0 && permS < 1);
      // the state bar: 40 cells of rate+capacity
      const n = 40, cwid = BW / n;
      const pZero = S.pw(1, 'starting at zero', 0.6);
      const filled = t > b2 + 0.6;
      for (let i = 0; i < n; i++) {
        const x = X0 + i * cwid;
        const inRate = x + cwid / 2 < X0 + RW;
        const col = inRate ? C.cyan : C.violet;
        const ph = Math.floor(t * 14);
        const noise = scr ? rnd(i, ph) : (filled ? rnd(i, 7 + k + sq * 3) : 0);
        E.panel(c, x + 1, Y, cwid - 2, BH, { a: a0, r: 3, tint: col, fill: rgba(col, (inRate ? 0.16 : 0.1) + 0.3 * noise) });
        if (!filled && !scr) E.txt(c, '0', x + cwid / 2, Y + BH / 2, { size: 18, w: 700, mono: true, al: 'center', col: C.faint, a: a0 * pZero });
      }
      E.panel(c, X0 - 4, Y - 4, BW + 8, BH + 8, { a: a0, r: 8, tint: C.ink, fill: 'rgba(0,0,0,0)', glow: scr ? C.violet : null, glowA: 0.6 });
      c.save(); c.globalAlpha *= a0; c.fillStyle = C.ink; c.fillRect(X0 + RW - 1.5, Y - 16, 3, BH + 32); c.restore();
      E.txt(c, '1600-bit state', X0, Y - 30, { size: 22, w: 700, col: C.ink, a: a0 });
      E.txt(c, 'rate: data goes in and out', X0 + RW / 2, Y + BH + 34, { size: 22, w: 700, al: 'center', col: C.cyan, a: a0 * pRate });
      E.txt(c, 'capacity: never touched directly', X0 + RW + (BW - RW) / 2, Y + BH + 34, { size: 22, w: 700, al: 'center', col: C.violet, a: a0 * pCap });
      const p1 = S.pw(1, '1088 bits', 0.5);
      E.txt(c, '1088 bits = 136 bytes', X0 + RW / 2, Y + BH + 68, { size: 20, w: 600, mono: true, al: 'center', col: C.dim, a: a0 * p1 });
      E.txt(c, '512 bits', X0 + RW + (BW - RW) / 2, Y + BH + 68, { size: 20, w: 600, mono: true, al: 'center', col: C.dim, a: a0 * S.pw(1, '512 of capacity', 0.5) });
      E.txt(c, 'SHA3-256', X0 + BW, Y - 30, { size: 22, w: 700, al: 'right', col: S.col, a: a0 * p1 });
      // beat 2: absorb
      if (inB2 || (t >= b2 && t < S.b(3))) {
        const pa = S.p(2, 0.4) * (1 - S.p(3, 0.4));
        const cy = lerp(240, Y + 10, ease.in(drop));
        if (inB2 && drop < 1) {
          E.panel(c, X0, cy, RW, 60, { a: pa, r: 8, tint: C.mint, fill: rgba(C.mint, 0.2) });
          E.txt(c, 'chunk ' + (k + 1) + ': 136 bytes of padded message', X0 + RW / 2, cy + 30, { size: 22, w: 700, al: 'center', col: C.ink, a: pa });
        }
        E.txt(c, 'ABSORB: XOR the chunk into the rate', X0, 300, { size: 24, w: 800, col: C.mint, a: pa * (drop >= 1 ? 1 : 0.4) });
        E.txt(c, 'then the permutation P scrambles all 1600 bits (24 rounds)', X0 + BW, 300, { size: 22, w: 700, al: 'right', col: C.violet, a: pa * (perm > 0 ? 1 : 0.3) });
        E.txt(c, 'chunk ' + Math.min(3, k + 1) + ' of 3', X0 + BW, 250, { size: 20, w: 600, al: 'right', col: C.dim, a: pa });
      }
      // beat 3: squeeze
      const p3 = S.p(3, 0.6);
      if (p3 > 0) {
        const q = S.pw(3, 'read 256 bits', 0.9, 0, ease.inOut);
        const oy = lerp(Y, 720, q);
        E.panel(c, X0, oy, OW, 70, { a: p3, r: 8, tint: C.mint, glow: C.mint, glowA: 0.5, fill: rgba(C.mint, 0.25) });
        E.txt(c, '256-bit digest', X0 + OW / 2, oy + 35, { size: 20, w: 800, al: 'center', col: C.ink, a: p3 * q });
        const ph = S.pw(3, 'never come out', 0.6);
        c.save(); c.globalAlpha *= p3 * ph * 0.5; c.strokeStyle = C.red; c.lineWidth = 2; c.setLineDash([8, 6]);
        E.rr(c, X0 + OW, Y - 8, BW - OW + 4, BH + 16, 8); c.stroke(); c.restore();
        E.txt(c, 'the other 1344 bits never come out: nothing to resume from', X0 + OW + 40, 760, { size: 24, w: 700, col: C.red, a: p3 * ph * (1 - S.p(4, 0.5)) });
      }
      // beat 4: SHAKE keeps squeezing
      const p4 = S.p(4, 0.5);
      if (p4 > 0) {
        for (let j = 1; j <= sq; j++) {
          const xj = X0 + OW + 20 + (j - 1) * (OW + 20);
          E.panel(c, xj, 720, OW, 70, { a: p4, r: 8, tint: C.mint, fill: rgba(C.mint, 0.18) });
          E.txt(c, 'more', xj + OW / 2, 755, { size: 20, w: 700, al: 'center', col: C.ink, a: p4 });
        }
        E.chip(c, E.W / 2, 860, 'SHAKE128 (rate 1344) · SHAKE256 (rate 1088): keep squeezing, any output length', { col: S.col, size: 24, a: p4 });
      }
    },
  };

  // ================================================================ VARIANTS THAT RESIST EXTENSION
  SC.variants = {
    head: 'Variants that {resist} extension',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const R = [
        ['SHA-256 · SHA-512 · MD5', 'the whole final state', 'extendable', C.red, [0, 'whole final state']],
        ['SHA3-256', '256 of 1600 bits', 'safe', C.mint, [0, 'Hide part of it']],
        ['SHA-384', '384 of 512 bits: 128 hidden', 'safe', C.mint, [1, 'three eighty-four']],
        ['SHA-512/256', '256 of 512 bits: 256 hidden', 'safe', C.mint, [1, 'three eighty-four']],
        ['SHA-224', '224 of 256 bits: only 32 hidden', 'thin margin', C.orange, [1, 'two twenty-four']],
        ['BLAKE2 · BLAKE3', 'last block flagged', 'safe', C.mint, [2, 'flag the last block']],
        ['SHA-256(SHA-256(m))', 'outer hash of a 32-byte digest', 'safe', C.mint, [3, 'double hash']],
      ];
      const rows = R.map(r => {
        const p = clamp((t - S.w(r[4][0], r[4][1])) / 0.5);
        return { cells: [r[0], r[1], ''], a: p, cellCols: [C.ink, C.dim, r[3]] };
      });
      const x = 150, y = 230, rh = 76;
      E.table(c, x, y, [{ w: 560 }, { w: 640 }, { w: 420 }], rows, { header: ['HASH', 'WHAT THE DIGEST SHOWS', 'LENGTH EXTENSION'], rh, size: 26, a: a0 });
      R.forEach((r, i) => {
        const p = ease.back(rows[i].a);
        if (p <= 0) return;
        E.chip(c, x + 1200 + 200, y + rh * (i + 1) + rh / 2, r[2], { col: r[3], size: 22, a: clamp(p), s: 0.6 + 0.4 * p, w: 200 });
      });
      const p3 = S.pw(3, 'usefully extended', 0.6, 0, ease.back);
      E.chip(c, E.W / 2, 866, 'extending the outer hash gives SHA-256(inner || pad || extra): not a double hash of anything', { col: C.violet, size: 22, a: clamp(p3), s: 0.7 + 0.3 * p3 });
    },
  };

  // ================================================================ WHERE YOU'LL MEET IT
  SC.meet = {
    head: 'Where you\'ll {meet} it',
    draw(c, S) {
      const t = S.t;
      const tiles = [['📷', 'Flickr API, 2009', C.pink], ['🔍', 'Code review', C.orange], ['🖥️', 'Hardware', C.cyan]];
      tiles.forEach((tl, i) => {
        const p = ease.back(clamp((t - S.b(i) - 0.1) / 0.6));
        if (p <= 0) return;
        const a = clamp(p);
        const x = 110 + i * 580, y = 250, w = 540, h = 520, col = tl[2];
        c.save(); c.translate(x + w / 2, y + h / 2); c.scale(0.85 + 0.15 * p, 0.85 + 0.15 * p); c.translate(-(x + w / 2), -(y + h / 2));
        E.panel(c, x, y, w, h, { a, tint: col, glow: col, glowA: 0.45, r: 22 });
        E.emoji(c, tl[0], x + 70, y + 66, 52, a);
        E.txt(c, tl[1], x + 120, y + 66, { size: 30, w: 800, a });
        const q = clamp((t - S.b(i) - 0.8) / 1.2);
        if (i === 0) {
          E.txt(c, 'tag = MD5(secret || params)', x + w / 2, y + 150, { size: 22, w: 700, mono: true, al: 'center', col, a });
          E.chip(c, x + w / 2, y + 230, 'a tagged call', { col: C.mint, size: 22, a: a * q, w: 220 });
          E.arrow(c, [[x + w / 2, y + 256], [x + w / 2, y + 320]], q, { col: C.red, lw: 3, a });
          E.chip(c, x + w / 2, y + 350, '+ extra params, still valid', { col: C.red, size: 22, a: a * clamp(q * 2 - 1), w: 340 });
          E.txt(c, 'length extension, no secret needed', x + w / 2, y + 440, { size: 22, w: 600, al: 'center', col: C.dim, a: a * S.pw(0, 'extended them', 0.5) });
        } else if (i === 1) {
          E.codeCard(c, ['md.digest((SECRET + query)', '    .getBytes(UTF_8))'], x + 30, y + 130, w - 60, { size: 21, a, col, title: 'REQUEST TAG' });
          E.chip(c, x + w / 2, y + 340, 'reported as a bug: length extension', { col: C.red, size: 22, a: a * q, w: 420 });
          E.txt(c, 'even before anyone exploits it', x + w / 2, y + 420, { size: 22, w: 600, al: 'center', col: C.dim, a: a * q });
        } else {
          E.txt(c, 'SHA-256 instructions in many CPUs:', x + 34, y + 150, { size: 22, w: 700, col: C.ink, a });
          E.txt(c, '·  Intel SHA extensions (x86)', x + 34, y + 205, { size: 22, w: 600, col, a: a * q });
          E.txt(c, '·  ARMv8 cryptography extensions', x + 34, y + 250, { size: 22, w: 600, col, a: a * q });
          E.txt(c, 'the JVM uses them where available,', x + 34, y + 340, { size: 22, w: 600, col: C.dim, a: a * S.pw(2, 'which the J V M uses', 0.5) });
          E.txt(c, 'so SHA-256 is fast', x + 34, y + 375, { size: 22, w: 600, col: C.dim, a: a * S.pw(2, 'which the J V M uses', 0.5) });
        }
        c.restore();
      });
    },
  };

  // ================================================================ RECAP
  SC.recap = {
    noHeader: true,
    draw(c, S) {
      const t = S.t;
      for (let i = 0; i < 140; i++) {
        const ang = rnd(i, 21) * Math.PI * 2;
        const r0 = 700 + rnd(i, 22) * 500;
        const q = ease.out(clamp((t - rnd(i, 23) * 0.6) / 1.6));
        const r = lerp(r0, 140 + rnd(i, 24) * 360, q);
        const x = E.W / 2 + Math.cos(ang + t * 0.15) * r * 1.4, y = 430 + Math.sin(ang + t * 0.15) * r * 0.55;
        E.dot(c, x, y, 2 + rnd(i, 25) * 3, PAL[i % 6], 0.4 + 0.6 * rnd(i, 26), 14);
      }
      const pt = ease.back(clamp((t - 0.1) / 0.9));
      c.save(); c.translate(E.W / 2, 330); c.scale(0.85 + 0.15 * pt, 0.85 + 0.15 * pt);
      E.txt(c, "That's SHA-256, inside.", 0, 0, { size: 100, w: 800, al: 'center', grad: [C.cyan, C.violet, C.pink, C.orange], a: clamp(pt), glow: 30, glowCol: rgba(C.violet, 0.7) });
      c.restore();
      const recap = [
        ['pad: 80, zeros, 64-bit length', 'Blocks'], ['512-bit blocks', 'Blocks'], ['state(i) = f(state(i-1), block i)', 'a chain'], ['IV from roots of primes', 'a chain'],
        ['64 rounds: add, rotate, XOR, Ch, Maj', 'cheap rounds'], ['feed-forward: one-way', 'a feed-forward'], ['digest = whole state: extendable', 'whole state'], ['sponge, truncation, BLAKE: not', 'whole state'],
      ];
      recap.forEach((r, i) => {
        const p = ease.back(clamp((t - S.w(0, r[1]) - (i % 2) * 0.15) / 0.5));
        const row = i < 4 ? 0 : 1, k = i % 4;
        E.chip(c, E.W / 2 + (k - 1.5) * 430, 520 + row * 80, r[0], { col: PAL[i % 6], size: 21, a: clamp(p), s: 0.6 + 0.4 * p, hollow: true, w: 410 });
      });
      E.txt(c, 'Cryptography for Programmers  ·  Lecture 4  ·  Inside SHA-256', E.W / 2, 760, { size: 24, w: 600, al: 'center', col: C.dim, a: clamp((t - S.w(0, 'whole state') - 0.6) / 0.8), ls: 2 });
    },
  };
})();
