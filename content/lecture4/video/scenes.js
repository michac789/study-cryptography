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

  // ================================================================ WHY LOOK INSIDE
  SC.why = {
    head: 'Why look {inside}?',
    draw(c, S) {
      const t = S.t;
      const cols = [C.cyan, C.pink, C.violet];
      const heads = ['Fixed pieces', 'A real attack', 'Other designs'];
      const subs = ['any length in, 64 bytes at a time', 'a digest can be continued', 'built so it can\'t be continued'];
      for (let k = 0; k < 3; k++) {
        const p = ease.back(clamp((t - S.b(k) - 0.1) / 0.6));
        if (p <= 0) continue;
        const x = 110 + k * 580, y = 260, w = 540, h = 520, col = cols[k];
        const a = clamp(p);
        c.save(); c.translate(x + w / 2, y + h / 2); c.scale(0.85 + 0.15 * p, 0.85 + 0.15 * p); c.translate(-(x + w / 2), -(y + h / 2));
        E.panel(c, x, y, w, h, { a, tint: col, glow: col, glowA: 0.35, r: 22 });
        E.txt(c, (k + 1) + '. ' + heads[k], x + 34, y + 52, { size: 32, w: 800, col, a });
        E.txt(c, subs[k], x + 34, y + 96, { size: 22, w: 600, col: C.dim, a });
        c.restore();
        const q = clamp((t - S.b(k) - 0.6) / 1.6);
        if (k === 0) {
          // a long bar splits into 64-byte blocks
          E.panel(c, x + 40, y + 200, w - 80, 70, { a: a * (1 - q), r: 10, tint: col, fill: rgba(col, 0.15) });
          E.txt(c, 'your input: any length', x + w / 2, y + 235, { size: 22, w: 700, al: 'center', col: C.ink, a: a * (1 - q) });
          for (let i = 0; i < 4; i++) {
            const bw = (w - 80 - 30) / 4;
            const bx = x + 40 + i * (bw + 10 * q);
            E.panel(c, bx, y + 200 + 90 * q, bw, 70, { a: a * q, r: 8, tint: col, fill: rgba(col, 0.15) });
            E.txt(c, '64 B', bx + bw / 2, y + 235 + 90 * q, { size: 22, w: 700, mono: true, al: 'center', col: C.ink, a: a * q });
          }
          E.txt(c, 'processed one block at a time', x + w / 2, y + 470, { size: 22, w: 600, al: 'center', col: C.dim, a: a * q });
        } else if (k === 1) {
          E.chip(c, x + 140, y + 250, 'digest', { col: C.mint, size: 24, a, w: 160 });
          E.arrow(c, [[x + 222, y + 250], [x + 310, y + 250]], q, { col: C.red, lw: 3, a });
          E.node(c, x + 316, y + 210, 90, 80, 'f', { col: C.red, size: 34, mono: true, a: a * clamp(q * 2 - 0.4) });
          E.arrow(c, [[x + 360, y + 290], [x + 360, y + 370]], clamp(q * 2 - 1), { col: C.red, lw: 3, a });
          E.chip(c, x + 360, y + 400, 'a new valid digest', { col: C.red, size: 22, a: a * clamp(q * 2 - 1), w: 240 });
          E.txt(c, 'keep hashing from it', x + w / 2, y + 480, { size: 22, w: 600, al: 'center', col: C.dim, a: a * q });
        } else {
          const bw = w - 80, rw = bw * 1088 / 1600;
          E.panel(c, x + 40, y + 220, rw, 70, { a, r: 8, tint: C.cyan, fill: rgba(C.cyan, 0.15) });
          E.panel(c, x + 40 + rw, y + 220, bw - rw, 70, { a, r: 8, tint: C.faint, fill: rgba(C.ink, 0.06) });
          E.txt(c, 'rate', x + 40 + rw / 2, y + 255, { size: 22, w: 700, al: 'center', col: C.ink, a });
          E.txt(c, 'capacity', x + 40 + rw + (bw - rw) / 2, y + 255, { size: 20, w: 700, al: 'center', col: C.dim, a });
          const ow = bw * 256 / 1600;
          E.panel(c, x + 40, y + 220 + 120 * q, ow, 50, { a: a * clamp(q * 3), r: 8, tint: C.mint, fill: rgba(C.mint, 0.2) });
          E.txt(c, 'out', x + 40 + ow / 2, y + 245 + 120 * q, { size: 20, w: 700, al: 'center', col: C.mint, a: a * clamp(q * 3) });
          E.txt(c, 'only part of the state comes out', x + w / 2, y + 480, { size: 22, w: 600, al: 'center', col: C.dim, a: a * q });
        }
      }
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
        const ps = S.pw(0, 'fixed blocks', 0.8);
        E.txt(c, 'your input: any length, a word or a whole movie', x0, 330, { size: 26, w: 700, col: C.dim, a: a0 });
        const n = 5, bw = (x1 - x0) / n;
        for (let i = 0; i < n; i++) {
          const gap = 14 * ps;
          const bx = x0 + i * bw + gap / 2;
          E.panel(c, bx, y, bw - gap, h, { a: a0, r: 10, tint: i === n - 1 ? C.gold : S.col, fill: rgba(i === n - 1 ? C.gold : S.col, 0.10 + 0.08 * ps) });
          E.txt(c, i === n - 1 ? 'last block' : 'block ' + (i + 1), bx + (bw - gap) / 2, y + 32, { size: 24, w: 700, al: 'center', col: C.ink, a: a0 * ps });
          E.txt(c, '64 bytes = 512 bits', bx + (bw - gap) / 2, y + 64, { size: 19, w: 600, mono: true, al: 'center', col: C.dim, a: a0 * ps });
        }
        E.chip(c, E.W / 2, 620, 'SHA-256 always works on fixed 512-bit blocks', { col: S.col, size: 26, a: a0 * S.pw(0, '64 bytes', 0.6) });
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
      const pLen = S.pw(2, 'message length', 0.6);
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
        ['56 bytes', '56 + 1 + 8 = 65: no longer fits in 64', '2 blocks', '56 bytes'],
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
        const pw = S.pw(1, 'eight 32-bit words', 0.8);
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
          const pn = S.pw(2, 'nothing up my sleeve', 0.6, 0, ease.back);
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

  // ================================================================ INSIDE THE COMPRESSION FUNCTION
  SC.compress = {
    head: 'Inside {f}: 64 rounds of cheap mixing',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const x0 = 150, x1 = 1770, W = x1 - x0;
      // beat 0: block -> 16 words -> 64-word schedule
      const pSplit = S.pw(0, 'sixteen', 0.7);
      E.txt(c, '512-bit block', x0, 232, { size: 22, w: 700, col: C.cyan, a: a0 });
      const ww = W / 16;
      for (let i = 0; i < 16; i++) {
        const gap = 8 * pSplit;
        E.panel(c, x0 + i * ww + gap / 2, 254, ww - gap, 48, { a: a0, r: 6, tint: C.cyan, fill: rgba(C.cyan, 0.12) });
        E.txt(c, 'W' + i, x0 + i * ww + ww / 2, 278, { size: 18, w: 700, mono: true, al: 'center', col: C.ink, a: a0 * pSplit });
      }
      E.txt(c, '16 words × 32 bits', x1, 232, { size: 20, w: 600, al: 'right', col: C.dim, a: a0 * pSplit });
      const pSch = S.pw(0, 'stretched', 0.6);
      const sweep = clamp((t - S.w(0, 'stretched')) / 2.5);
      const sw = W / 64;
      const round = Math.floor(64 * clamp((t - S.b(1) - 0.8) / Math.max(4, S.e(2) - S.b(1) - 1.2)));
      const inRounds = t > S.b(1) + 0.8;
      for (let i = 0; i < 64; i++) {
        const shown = i < 16 ? pSch : clamp(sweep * 48 - (i - 16));
        if (shown <= 0) continue;
        const col = i < 16 ? C.cyan : C.violet;
        const hot = inRounds && i === Math.min(63, round);
        E.panel(c, x0 + i * sw + 1.5, 340, sw - 3, 34, { a: a0 * shown, r: 3, tint: hot ? C.gold : col, fill: rgba(hot ? C.gold : col, hot ? 0.7 : 0.2) });
      }
      E.txt(c, 'message schedule: W0 … W63', x0, 398, { size: 20, w: 700, col: C.violet, a: a0 * pSch });
      E.txt(c, 'W16 … W63: each made from 4 earlier words by rotating, shifting, XORing and adding', x1, 398, { size: 18, w: 600, al: 'right', col: C.dim, a: a0 * clamp(sweep * 2) });
      // beat 1: eight working words, 64 rounds
      const pR = S.p(1, 0.6);
      if (pR > 0) {
        const ry = 500, rx = 420, bw = 140, gp = 14;
        E.txt(c, 'working words', 150, ry, { size: 22, w: 700, col: C.gold, a: pR });
        E.txt(c, '(8 × 32 bits,', 150, ry + 30, { size: 18, w: 600, col: C.dim, a: pR });
        E.txt(c, 'real values for "abc")', 150, ry + 54, { size: 18, w: 600, col: C.dim, a: pR });
        const names = 'abcdefgh';
                const regVal = (r, i) => ABC_ROUNDS[r][i];
        const rr = inRounds ? Math.min(64, round + 1) : 0;
        for (let i = 0; i < 8; i++) {
          const x = rx + i * (bw + gp);
          const v = regVal(rr, i);
          const changed = rr > 0 && (i === 0 || i === 4);
          E.node(c, x, ry - 34, bw, 68, '', { col: changed ? C.gold : S.col, a: pR, hot: changed ? 0.5 : 0 });
          E.txt(c, names[i], x + 16, ry - 14, { size: 18, w: 800, mono: true, col: changed ? C.gold : S.col, a: pR });
          E.txt(c, v, x + bw / 2, ry + 10, { size: 19, w: 700, mono: true, al: 'center', col: C.ink, a: pR });
        }
        const pRc = S.pw(1, 'Each of 64 rounds', 0.5);
        E.txt(c, 'round ' + Math.max(1, rr) + ' / 64', 1770, ry + 80, { size: 26, w: 800, mono: true, al: 'right', col: C.gold, a: pR * pRc });
        E.txt(c, '+ W' + Math.max(0, rr - 1) + '  + K' + Math.max(0, rr - 1), rx, ry + 80, { size: 22, w: 700, mono: true, col: C.ink, a: pR * pRc });
        E.txt(c, 'Ki: a fixed constant from the cube root of a prime (K0 = 0x428a2f98, from the cube root of 2)', rx, ry + 116, { size: 19, w: 600, col: C.dim, a: pR * S.pw(1, 'cube root', 0.5) });
      }
      // beat 2: the operations
      const ops = [['+  mod 2³²', 'addition', 'add, drop the carry'], ['rotate', 'rotation', 'bits move in a circle'], ['XOR', 'X OR', '1 where bits differ'], ['Ch: choose', 'choose', 'pick bits from f or g'], ['Maj: majority', 'majority', 'a bit-by-bit vote']];
      ops.forEach((o, i) => {
        const p = ease.back(clamp((t - S.w(2, o[1])) / 0.5));
        if (p <= 0) return;
        const col = [C.cyan, C.violet, C.pink, C.orange, C.mint][i];
        E.chip(c, 330 + i * 315, 720, o[0], { col, size: 24, mono: i < 3, a: clamp(p), s: 0.6 + 0.4 * p, w: 270 });
        E.txt(c, o[2], 330 + i * 315, 784, { size: 20, w: 600, al: 'center', col: C.dim, a: clamp(p) });
      });
    },
  };

  // ================================================================ CHOOSE AND MAJORITY
  SC.chmaj = {
    head: 'Two bit-picking functions: {choose} and {majority}',
    draw(c, S) {
      const t = S.t;
      const cw = 96, chh = 64;
      function bitRow(x, y, label, bits, o) {
        E.txt(c, label, x - 30, y + chh / 2, { size: 26, w: 800, mono: true, al: 'right', col: o.lcol || C.ink, a: o.a });
        for (let i = 0; i < 4; i++) {
          const hl = o.hl ? o.hl[i] : 0;
          const show = o.show ? o.show[i] : 1;
          if (show <= 0) continue;
          const col = o.col || C.faint;
          E.panel(c, x + i * cw + 4, y + 4, cw - 8, chh - 8, { a: o.a * show, r: 8, tint: hl > 0 ? (o.hcol || C.gold) : col, fill: rgba(hl > 0 ? (o.hcol || C.gold) : C.ink, hl > 0 ? 0.25 * hl : 0.04), glow: hl > 0 ? (o.hcol || C.gold) : null, glowA: 0.5 * hl });
          E.txt(c, bits[i], x + i * cw + cw / 2, y + chh / 2, { size: 32, w: 800, mono: true, al: 'center', col: hl > 0 ? C.ink : C.dim, a: o.a * show });
        }
      }
      // ---- Choose (left)
      const aC = S.at(0, 0.6) * (1 - 0.45 * S.p(2, 0.6));
      const px = 110, py = 230, pw = 820, ph = 640;
      E.panel(c, px, py, pw, ph, { a: aC, tint: C.orange, r: 22 });
      E.txt(c, 'Ch(e, f, g): choose', px + 34, py + 46, { size: 30, w: 800, col: C.orange, a: aC });
      E.txt(c, 'e = 1 → take f\'s bit · e = 0 → take g\'s bit', px + 34, py + 88, { size: 22, w: 600, col: C.dim, a: aC * S.pw(0, 'Where e has a one', 0.5) });
      const bx = px + 300, by0 = py + 130;
      const p1 = S.pw(0, 'Where e has a one', 0.5), p0 = S.pw(0, 'Where e has a zero', 0.5);
      const pa = S.pw(1, 'first two bits', 0.5), pb = S.pw(1, 'last two from g', 0.5);
      const eB = '1100', fB = '0101', gB = '0011', chB = '0111';
      bitRow(bx, by0, 'e', eB, { a: aC, hl: [p1 * (1 - p0), p1 * (1 - p0), p0, p0], hcol: C.orange });
      bitRow(bx, by0 + 90, 'f', fB, { a: aC, hl: [Math.max(p1 * (1 - p0), pa), Math.max(p1 * (1 - p0), pa), 0, 0], hcol: C.cyan });
      bitRow(bx, by0 + 180, 'g', gB, { a: aC, hl: [0, 0, Math.max(p0, pb), Math.max(p0, pb)], hcol: C.violet });
      c.save(); c.globalAlpha *= aC * clamp(pa * 2); c.fillStyle = rgba(C.ink, 0.2); c.fillRect(bx - 60, by0 + 268, cw * 4 + 70, 2); c.restore();
      bitRow(bx, by0 + 290, 'Ch', chB, { a: aC, show: [pa, pa, pb, pb], hl: [pa, pa, pb, pb], hcol: C.orange, lcol: C.orange });
      // arrows from the chosen bit to the output
      [0, 1, 2, 3].forEach(i => {
        const p = i < 2 ? pa : pb;
        if (p <= 0) return;
        const fromY = i < 2 ? by0 + 90 + chh : by0 + 180 + chh;
        E.arrow(c, [[bx + i * cw + cw / 2 + 30, fromY - 6], [bx + i * cw + cw / 2 + 30, by0 + 290 + 6]], p, { col: i < 2 ? C.cyan : C.violet, lw: 2.5, a: aC * 0.9 });
      });
      E.txt(c, 'from f', bx + cw, by0 + 410, { size: 20, w: 700, al: 'center', col: C.cyan, a: aC * pa });
      E.txt(c, 'from g', bx + 3 * cw, by0 + 410, { size: 20, w: 700, al: 'center', col: C.violet, a: aC * pb });
      const pRes = S.pw(1, 'Choose gives', 0.5, 0, ease.back);
      E.chip(c, px + pw / 2, py + ph - 50, 'Ch(1100, 0101, 0011) = 0111', { col: C.orange, size: 26, mono: true, a: clamp(pRes) * aC, s: 0.7 + 0.3 * pRes });
      // ---- Majority (right)
      const aM = S.p(2, 0.6);
      if (aM <= 0) return;
      const mx = 990, my = 230;
      E.panel(c, mx, my, pw, ph, { a: aM, tint: C.mint, r: 22, glow: C.mint, glowA: 0.3 });
      E.txt(c, 'Maj(a, b, c): majority', mx + 34, my + 46, { size: 30, w: 800, col: C.mint, a: aM });
      E.txt(c, 'each bit: whatever at least two of the three have', mx + 34, my + 88, { size: 22, w: 600, col: C.dim, a: aM });
      const mbx = mx + 300, mby = my + 130;
      const tv = S.w(3, 'four columns vote');
      const colP = i => clamp((t - tv - i * 0.45) / 0.4);
      const cols = [0, 1, 2, 3].map(colP);
      const aB = '1100', bB = '1010', cB = '0110', mB = '1110';
      const ones = [0, 1, 2, 3].map(i => +aB[i] + +bB[i] + +cB[i]);
      const hlFor = s => [0, 1, 2, 3].map(i => (s[i] === mB[i] ? cols[i] : 0));
      bitRow(mbx, mby, 'a', aB, { a: aM, hl: hlFor(aB), hcol: C.mint });
      bitRow(mbx, mby + 90, 'b', bB, { a: aM, hl: hlFor(bB), hcol: C.mint });
      bitRow(mbx, mby + 180, 'c', cB, { a: aM, hl: hlFor(cB), hcol: C.mint });
      c.save(); c.globalAlpha *= aM * clamp(cols[0] * 2); c.fillStyle = rgba(C.ink, 0.2); c.fillRect(mbx - 60, mby + 268, cw * 4 + 70, 2); c.restore();
      bitRow(mbx, mby + 290, 'Maj', mB, { a: aM, show: cols, hl: cols, hcol: C.mint, lcol: C.mint });
      [0, 1, 2, 3].forEach(i => E.txt(c, ones[i] + ' ones', mbx + i * cw + cw / 2, mby + 410, { size: 19, w: 700, al: 'center', col: C.dim, a: aM * cols[i] }));
      const pM = S.pw(3, 'majority gives', 0.5, 0, ease.back);
      E.chip(c, mx + pw / 2, my + ph - 50, 'Maj(1100, 1010, 0110) = 1110', { col: C.mint, size: 26, mono: true, a: clamp(pM) * aM, s: 0.7 + 0.3 * pM });
    },
  };

  // ================================================================ ONE ROUND, TRACED
  SC.round = {
    head: 'One round, {traced} on "abc"',
    draw(c, S) {
      const t = S.t;
      const names = 'abcdefgh';
      const NEW = ['5d6aebcd', IVW[0], IVW[1], IVW[2], 'fa2a4622', IVW[4], IVW[5], IVW[6]];
      const bw = 170, gp = 22, x0 = 150;
      const bxp = i => x0 + i * (bw + gp);
      const yT = 250, yB = 760, bh = 74;
      // the eight words before the round
      const aT = S.at(0, 0.6);
      const pIV = S.pw(0, 'start as the I V', 0.6);
      const use1 = S.pw(1, 'First, a sum', 0.5) * (1 - S.p(2, 0.4));
      const use2 = S.p(2, 0.5) * (1 - S.p(3, 0.4));
      const useD = S.pw(3, 'the new e', 0.5) * (1 - S.p(4, 0.4));
      E.txt(c, 'before', x0 - 20, yT - 20, { size: 20, w: 700, col: C.dim, a: aT });
      for (let i = 0; i < 8; i++) {
        const hot = (i >= 4 ? use1 : 0) + (i < 3 ? use2 : 0) + (i === 3 ? useD : 0);
        E.node(c, bxp(i), yT, bw, bh, '', { col: hot > 0 ? C.gold : S.col, a: aT, hot: 0.7 * hot });
        E.txt(c, names[i], bxp(i) + 18, yT + 22, { size: 20, w: 800, mono: true, col: hot > 0 ? C.gold : S.col, a: aT });
        E.txt(c, IVW[i], bxp(i) + bw / 2, yT + 48, { size: 24, w: 700, mono: true, al: 'center', col: C.ink, a: aT * clamp(pIV * 8 - i) });
      }
      // beat 1: T1
      const fade12 = 1 - 0.6 * S.p(4, 0.5);
      const pT1 = S.p(1, 0.5) * fade12;
      if (pT1 > 0) {
        const terms = [['h', '5be0cd19', 'h, plus'], ['Σ1(e)', '3587272b', 'sigma one'], ['Ch(e,f,g)', '1f85c98c', 'plus choose'], ['K0', '428a2f98', 'K zero'], ['W0', '61626380', 'first message word']];
        const y = 400;
        E.txt(c, 'T1 =', 150, y + 22, { size: 30, w: 800, col: C.gold, a: pT1 });
        terms.forEach((tm, i) => {
          const p = clamp((t - S.w(1, tm[2])) / 0.4);
          const x = 330 + i * 250;
          if (i > 0) E.txt(c, '+', x - 36, y + 22, { size: 30, w: 800, al: 'center', col: C.dim, a: pT1 * p });
          E.txt(c, tm[0], x + 80, y, { size: 24, w: 700, al: 'center', col: C.ink, a: pT1 * p });
          E.txt(c, tm[1], x + 80, y + 40, { size: 24, w: 700, mono: true, al: 'center', col: C.dim, a: pT1 * p });
        });
        const pSum = clamp((t - S.w(1, 'first message word') - 0.8) / 0.5);
        E.txt(c, '= 54da50e8', 1580, y + 40, { size: 26, w: 800, mono: true, col: C.gold, a: pT1 * pSum });
        E.txt(c, 'W0 = the first 4 bytes of the padded block: 61 62 63 80', 1330, y + 86, { size: 20, w: 600, al: 'center', col: C.dim, a: pT1 * S.pw(1, 'first message word', 0.5) });
        E.txt(c, 'Σ1(e) = (e rotated right by 6) XOR (by 11) XOR (by 25)', 330, y + 86, { size: 20, w: 600, col: C.dim, a: pT1 * S.pw(1, 'three rotations', 0.5) });
      }
      // beat 2: T2
      const pT2 = S.p(2, 0.5) * fade12;
      if (pT2 > 0) {
        const y = 560;
        E.txt(c, 'T2 =', 150, y + 22, { size: 30, w: 800, col: C.gold, a: pT2 });
        const t2 = [['Σ0(a)', 'ce20b47e', 'sigma zero'], ['Maj(a,b,c)', '3a6fe667', 'plus majority']];
        t2.forEach((tm, i) => {
          const p = clamp((t - S.w(2, tm[2])) / 0.4);
          const x = 330 + i * 250;
          if (i > 0) E.txt(c, '+', x - 36, y + 22, { size: 30, w: 800, al: 'center', col: C.dim, a: pT2 * p });
          E.txt(c, tm[0], x + 80, y, { size: 24, w: 700, al: 'center', col: C.ink, a: pT2 * p });
          E.txt(c, tm[1], x + 80, y + 40, { size: 24, w: 700, mono: true, al: 'center', col: C.dim, a: pT2 * p });
        });
        const pS2 = clamp((t - S.w(2, 'plus majority') - 0.9) / 0.5);
        E.txt(c, '= 08909ae5', 830, y + 40, { size: 26, w: 800, mono: true, col: C.gold, a: pT2 * pS2 });
        E.txt(c, 'Σ0(a): a rotated by 2, 13 and 22, XORed', 1130, y + 40, { size: 20, w: 600, col: C.dim, a: pT2 * pS2 });
      }
      // beats 3-4: the eight words after the round
      const pAfter = S.p(3, 0.5);
      if (pAfter <= 0) return;
      E.txt(c, 'after', x0 - 20, yB - 20, { size: 20, w: 700, col: C.dim, a: pAfter });
      const pA = S.pw(3, 'The new a', 0.5, 0, ease.back), pE = S.pw(3, 'the new e', 0.5, 0, ease.back);
      const tSh = S.w(4, 'shift one place');
      for (let i = 0; i < 8; i++) {
        const isNew = i === 0 || i === 4;
        const p = isNew ? (i === 0 ? pA : pE) : clamp((t - tSh - (i % 4) * 0.25) / 0.7);
        E.node(c, bxp(i), yB, bw, bh, '', { col: isNew ? C.mint : S.col, a: pAfter * (0.35 + 0.65 * clamp(p)), hot: isNew ? 0.6 * clamp(p) : 0 });
        E.txt(c, names[i], bxp(i) + 18, yB + 22, { size: 20, w: 800, mono: true, col: isNew ? C.mint : S.col, a: pAfter });
        if (!isNew && p > 0 && p < 1) {
          // the old value slides down from the word on its left
          const x = lerp(bxp(i - 1) + bw / 2, bxp(i) + bw / 2, ease.inOut(p));
          const y = lerp(yT + 48, yB + 48, ease.inOut(p));
          E.txt(c, NEW[i], x, y, { size: 24, w: 700, mono: true, al: 'center', col: C.ink, a: pAfter });
        } else if (p >= 1 || (isNew && p > 0)) {
          E.txt(c, NEW[i], bxp(i) + bw / 2, yB + 48, { size: 24, w: 700, mono: true, al: 'center', col: isNew ? C.mint : C.ink, a: pAfter * clamp(p) });
        }
      }
      E.txt(c, 'a = T1 + T2', bxp(0) + bw / 2, yB + bh + 26, { size: 20, w: 700, al: 'center', col: C.mint, a: pAfter * clamp(pA) });
      E.txt(c, 'e = d + T1', bxp(4) + bw / 2, yB + bh + 26, { size: 20, w: 700, al: 'center', col: C.mint, a: pAfter * clamp(pE) });
      const pDone = S.pw(4, 'one round of 64', 0.5, 0, ease.back);
      E.chip(c, 1500, 680, 'round 1 of 64 done', { col: S.col, size: 24, a: clamp(pDone), s: 0.7 + 0.3 * pDone });
      E.txt(c, 'old d and h are used up', 700, 690, { size: 22, w: 600, al: 'center', col: C.dim, a: clamp((t - tSh - 1.2) / 0.5) });
    },
  };

  // ================================================================ THE FEED-FORWARD
  SC.feedfwd = {
    head: 'The {feed-forward} makes f one-way',
    draw(c, S) {
      const t = S.t;
      const out3 = 1 - S.p(3, 0.6);
      const a0 = S.at(0, 0.6) * out3;
      if (a0 > 0) {
        const y = 330;
        E.chip(c, 260, y, 'incoming state', { col: C.gold, size: 24, a: a0, w: 260 });
        E.txt(c, 'a = 6a09e667', 260, y + 50, { size: 20, w: 700, mono: true, al: 'center', col: C.dim, a: a0 });
        E.arrow(c, [[392, y], [520, y]], S.at(0.3, 0.6), { col: C.gold, lw: 3, a: a0 });
        E.node(c, 524, y - 50, 300, 100, '64 rounds', { col: S.col, a: a0, size: 30 });
        E.arrow(c, [[828, y], [950, y]], S.at(0.6, 0.6), { col: S.col, lw: 3, a: a0 });
        E.chip(c, 1060, y, 'after rounds', { col: S.col, size: 24, a: a0, w: 210 });
        E.txt(c, 'a = 506e3058', 1060, y + 50, { size: 20, w: 700, mono: true, al: 'center', col: C.dim, a: a0 });
        const pF = S.pw(0, 'adds the incoming state', 0.6);
        E.txt(c, '+', 1215, y, { size: 44, w: 800, al: 'center', col: C.ink, a: a0 * pF });
        E.arrow(c, [[260, y - 30], [260, 236], [1215, 236], [1215, y - 34]], pF, { col: C.gold, lw: 2.5, a: a0, dash: [10, 7], dashOff: -t * 30 });
        E.txt(c, 'feed-forward: add the incoming state back', 740, 222, { size: 20, w: 700, al: 'center', col: C.gold, a: a0 * pF });
        E.txt(c, '=', 1290, y, { size: 44, w: 800, al: 'center', col: C.ink, a: a0 * pF });
        E.chip(c, 1500, y, 'new state', { col: C.mint, size: 24, a: a0 * pF, w: 300 });
        E.txt(c, 'a = ba7816bf', 1500, y + 50, { size: 20, w: 700, mono: true, al: 'center', col: C.mint, a: a0 * pF });
        E.txt(c, 'word by word, mod 2³²: 6a09e667 + 506e3058 = ba7816bf, the first word of SHA-256("abc")', 960, 430, { size: 20, w: 600, al: 'center', col: C.dim, a: a0 * S.pw(0, 'word by word', 0.6) });
      }
      // beat 1: rounds run backwards
      const p1 = S.p(1, 0.6) * out3;
      if (p1 > 0) {
        const y = 560;
        const xs = [300, 620, 940, 1260, 1580];
        const labs = ['state', 'round 1', 'round 2', '…', 'after 64'];
        xs.forEach((x, i) => E.chip(c, x, y, labs[i], { col: i === 0 ? C.gold : S.col, size: 22, a: p1, w: 190 }));
        const pb = S.pw(1, 'runs backwards', 1.6, 0, ease.inOut);
        for (let i = 0; i < 4; i++) {
          E.arrow(c, [[xs[i] + 100, y - 14], [xs[i + 1] - 100, y - 14]], 1, { col: C.dim, lw: 2, a: p1 * 0.6 });
          const q = clamp(pb * 4 - (3 - i));
          E.arrow(c, [[xs[i + 1] - 100, y + 16], [xs[i] + 100, y + 16]], q, { col: C.red, lw: 2.5, a: p1 });
        }
        E.txt(c, 'block known → every round can be undone', 960, y + 66, { size: 22, w: 700, al: 'center', col: C.red, a: p1 * pb });
        E.txt(c, 'b, c, d, f, g, h give back the old a, b, c, e, f, g; subtraction gives T1, T2, the old d and h', 960, y + 104, { size: 19, w: 600, al: 'center', col: C.dim, a: p1 * S.pw(1, 'subtraction', 0.6) });
      }
      // beat 2: with and without
      const p2 = S.p(2, 0.6) * out3;
      if (p2 > 0) {
        const y = 760;
        E.panel(c, 150, y - 46, 780, 92, { a: p2, tint: C.red, r: 16 });
        E.txt(c, 'without: output + block → the input state', 540, y, { size: 24, w: 700, al: 'center', col: C.red, a: p2 });
        const pw = S.pw(2, 'With it', 0.6, 0, ease.back);
        E.panel(c, 990, y - 46, 780, 92, { a: clamp(pw) * p2, tint: C.mint, glow: C.mint, glowA: 0.5, r: 16 });
        E.txt(c, 'with: state + rounds(state), one-way', 1380, y, { size: 24, w: 700, al: 'center', col: C.mint, a: clamp(pw) * p2 });
      }
      // beat 3: SHA-512
      const p3 = S.p(3, 0.6);
      if (p3 > 0) {
        const rows = [
          ['Word size', '32 bits', '64 bits'], ['Block', '512 bits (16 words)', '1024 bits (16 words)'], ['State and digest', '256 bits (8 words)', '512 bits (8 words)'],
          ['Length field in padding', '64 bits', '128 bits'], ['Rounds in f', '64', '80'],
        ].map((r, i) => ({ cells: r, a: clamp((t - S.b(3) - 0.3 - i * 0.3) / 0.5), hl: i === 4 ? C.violet : null, hlA: 0.25 * S.pw(3, '80 rounds', 0.5) }));
        E.table(c, 360, 300, [{ w: 440 }, { w: 400 }, { w: 400 }], rows, { header: ['', 'SHA-256', 'SHA-512'], rh: 76, size: 28, a: p3 });
      }
    },
  };
})();
/* Part B: length extension, the forged bytes, the SHA-3 sponge, resistant variants, where you'll meet it, recap. */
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
      // the signed request
      E.txt(c, 'GET /pay?amount=10&sig=8c7f7f54…', 120, 240, { size: 26, w: 700, mono: true, col: C.ink, a: a0 });
      E.txt(c, 'sig = SHA-256(secret || "amount=10")    secret: 16 bytes, unknown to the attacker', 120, 280, { size: 20, w: 600, mono: true, col: C.dim, a: a0 });
      // the server's single padded block
      const by = 330, bh = 56;
      const segs = [['secret ????', 230, C.red], ['amount=10', 190, C.cyan], ['80 00 … 00', 300, C.gold], ['len = 200', 190, C.violet]];
      const pPad = S.pw(1, 'write out the padding', 0.6);
      step(c, 200, by + bh / 2, 1, C.gold, S.p(1, 0.5));
      let x = 300;
      segs.forEach((s, i) => {
        const hl = i >= 2 ? pPad : 0;
        E.panel(c, x + 3, by, s[1] - 6, bh, { a: a0, r: 8, tint: s[2], glow: hl > 0 ? s[2] : null, glowA: hl * 0.7, fill: rgba(s[2], 0.12 + 0.18 * hl) });
        E.txt(c, s[0], x + s[1] / 2, by + bh / 2, { size: 21, w: 700, mono: true, al: 'center', col: C.ink, a: a0 });
        x += s[1];
      });
      E.txt(c, 'one 64-byte block', 300, by + bh + 22, { size: 18, w: 600, col: C.dim, a: a0 });
      E.txt(c, '← the attacker can write this part', x + 20, by + bh / 2, { size: 22, w: 700, col: C.gold, a: pPad });
      E.txt(c, 'from the length alone', x + 20, by + bh / 2 + 32, { size: 20, w: 600, col: C.dim, a: pPad });
      const y = 520;
      E.node(c, 110, y - 45, 150, 90, 'IV', { col: C.gold, a: a0, size: 28, mono: true });
      E.arrow(c, [[260, y], [656, y]], 1, { col: C.gold, lw: 2.5, a: a0 * 0.8 });
      E.arrow(c, [[720, by + bh + 4], [720, y - 50]], 1, { col: C.dim, lw: 2.5, a: a0 * 0.8 });
      E.node(c, 660, y - 45, 120, 90, 'f', { col: S.col, a: a0, size: 38, mono: true, hot: 0.4 });
      E.arrow(c, [[780, y], [1336, y]], 1, { col: C.gold, lw: 2.5, a: a0 * 0.8 });
      const pSig = S.pw(0, 'final state', 0.6);
      E.panel(c, 1340, y - 55, 470, 110, { a: a0, tint: C.mint, glow: C.mint, glowA: pSig * 0.6, r: 18 });
      E.txt(c, 'sig = 8c7f7f54…', 1575, y - 18, { size: 24, w: 800, mono: true, al: 'center', col: C.mint, a: a0 });
      E.txt(c, '= the whole final state', 1575, y + 20, { size: 22, w: 700, al: 'center', col: C.ink, a: a0 * pSig });
      // beat 2: the attacker keeps hashing
      const pA = S.p(2, 0.6);
      if (pA > 0) {
        const y2 = 740;
        step(c, 170, 640, 2, C.red, pA);
        E.emoji(c, '😈', 170, y2 - 10, 60, pA);
        E.txt(c, 'attacker', 170, y2 + 44, { size: 20, w: 700, al: 'center', col: C.red, a: pA });
        const pSt = S.pw(2, 'load the signature', 0.8);
        E.arrow(c, [[1575, y + 56], [1575, 630], [1000, 630], [1000, y2 - 50]], pSt, { col: C.red, lw: 3, a: pA, dash: [10, 8], dashOff: -t * 30 });
        E.txt(c, 'start from sig', 1290, 610, { size: 20, w: 700, al: 'center', col: C.red, a: pA * pSt });
        const pB = S.pw(2, 'their own block', 0.6);
        const segs2 = [['&amount=1000000', 330, C.red], ['80 00 … 00', 170, C.gold], ['new len', 150, C.violet]];
        let x2 = 270;
        segs2.forEach(s => {
          E.panel(c, x2 + 3, y2 - 28, s[1] - 6, bh, { a: pA * pB, r: 8, tint: s[2], fill: rgba(s[2], 0.16) });
          E.txt(c, s[0], x2 + s[1] / 2, y2, { size: 20, w: 700, mono: true, al: 'center', col: C.ink, a: pA * pB });
          x2 += s[1];
        });
        E.arrow(c, [[x2 + 4, y2], [936, y2]], pB, { col: C.red, lw: 3, a: pA });
        E.node(c, 940, y2 - 45, 120, 90, 'f', { col: C.red, a: pA * pB, size: 38, mono: true, hot: pB * 0.6 });
        const pV = S.p(3, 0.6);
        E.arrow(c, [[1060, y2], [1196, y2]], pV, { col: C.red, lw: 3, a: pA });
        E.panel(c, 1200, y2 - 55, 610, 110, { a: pA * pV, tint: C.red, glow: C.red, glowA: 0.5, r: 18 });
        E.txt(c, 'new sig = 430e70ec…, no secret used', 1230, y2 - 18, { size: 22, w: 800, col: C.red, a: pA * pV });
        E.txt(c, 'for secret||amount=10||padding||&amount=1000000', 1230, y2 + 20, { size: 18, w: 600, mono: true, col: C.ink, a: pA * pV });
      }
      // beat 4: the server agrees
      const p4 = S.p(4, 0.6);
      if (p4 > 0) {
        step(c, 170, 862, 3, C.pink, p4);
        E.txt(c, 'server: SHA-256(secret || forged query) = 430e70ec…', 270, 862, { size: 22, w: 700, mono: true, col: C.ink, a: p4 });
        const pm = S.pw(4, 'agrees', 0.5, 0, ease.back);
        E.chip(c, 1560, 862, 'matches: accepted', { col: C.red, size: 24, a: clamp(pm), s: 0.7 + 0.3 * pm });
      }
    },
  };

  // ================================================================ COUNTING THE FORGED BYTES
  SC.forged = {
    head: 'Counting the {forged bytes}',
    draw(c, S) {
      const t = S.t;
      const gx = 150, gy = 240, cw = 84, ch = 50;
      const a0 = S.at(0, 0.6) * (1 - 0.5 * S.p(3, 0.5));
      E.txt(c, 'the server\'s block: 64 bytes', gx + 4 * cw, gy - 18, { size: 22, w: 700, al: 'center', col: C.dim, a: a0 });
      const pS = S.pw(0, 'A 16-byte secret', 0.8), pM = S.pw(0, 'nine bytes', 0.6);
      const p80 = S.pw(1, 'the padding is 80', 0.4), pZ = S.pw(1, '30 zero bytes', 1.2), pL = S.pw(1, 'the length ending', 0.6);
      const msg = 'amount=10';
      for (let i = 0; i < 64; i++) {
        let v = '', col = C.faint, p = 0;
        if (i < 16) { v = '??'; col = C.red; p = clamp(pS * 16 - i); }
        else if (i < 25) { v = msg[i - 16]; col = C.cyan; p = clamp(pM * 9 - (i - 16)); }
        else if (i === 25) { v = '80'; col = C.gold; p = p80; }
        else if (i < 56) { v = '00'; col = C.faint; p = clamp(pZ * 30 - (i - 26)); }
        else { v = i === 63 ? 'C8' : '00'; col = C.violet; p = clamp(pL * 8 - (i - 56)); }
        const x = gx + (i % 8) * cw, y = gy + Math.floor(i / 8) * ch;
        E.panel(c, x + 3, y + 3, cw - 6, ch - 6, { a: a0, r: 6, tint: p > 0 ? col : null, fill: p > 0 ? rgba(col, 0.16 * p) : rgba(C.ink, 0.03) });
        if (p > 0) E.txt(c, v, x + cw / 2, y + ch / 2, { size: 22, w: 700, mono: true, al: 'center', col: col === C.faint ? C.dim : col, a: a0 * p });
      }
      // the arithmetic on the right
      const rx = 940;
      const lines = [
        [S.pw(0, 'makes 25 bytes', 0.5), C.ink, '16 + 9 = 25 bytes of message'],
        [S.pw(0, '200 bits', 0.5), C.ink, '25 × 8 = 200 bits'],
        [S.pw(0, 'C 8', 0.5), C.violet, '200 = 0xC8: the last length byte'],
        [S.pw(1, 'One block', 0.5), C.gold, '25 + 1 + 30 + 8 = 64 bytes: one block'],
      ];
      lines.forEach(([p, col, s], i) => {
        if (p <= 0) return;
        E.txt(c, s, rx, 280 + i * 64, { size: 28, w: 700, col, a: a0 * p });
      });
      // beat 2: the URL
      const p2 = S.p(2, 0.6);
      if (p2 > 0) {
        const y = 750;
        const parts = [['amount=10', C.cyan, null], ['%80', C.gold, 'percent 80'], ['%00…%00', C.dim, 'the zeros'], ['%C8', C.violet, 'percent C 8'], ['&amount=1000000', C.red, 'the new amount']];
        const ws = parts.map(pp => E.measure(c, pp[0], 30, 700, true));
        let x = E.W / 2 - ws.reduce((s, w) => s + w, 0) / 2;
        E.txt(c, 'the forged query (URL-encoded):', E.W / 2, y - 56, { size: 22, w: 600, al: 'center', col: C.dim, a: p2 });
        parts.forEach((pp, i) => {
          const p = pp[2] ? clamp((t - S.w(2, pp[2])) / 0.4) : 1;
          E.txt(c, pp[0], x, y, { size: 30, w: 700, mono: true, col: pp[1], a: p2 * (0.25 + 0.75 * p) });
          x += ws[i];
        });
        E.txt(c, '37 × %00 in the middle: 30 zero bytes of padding + 7 zero bytes of the length', E.W / 2, y + 50, { size: 20, w: 600, al: 'center', col: C.dim, a: p2 * S.pw(2, 'the zeros', 0.5) });
      }
      // beat 3: the new total
      const p3 = S.p(3, 0.6, 0, ease.back);
      E.chip(c, E.W / 2, 860, 'attacker\'s padding: total 64 + 15 = 79 bytes = 632 bits = 0x278', { col: C.pink, size: 26, a: clamp(p3), s: 0.7 + 0.3 * p3 });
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
      const p3 = S.pw(3, 'gives no message', 0.6, 0, ease.back);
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
          E.txt(c, 'api_sig = MD5(secret || params)', x + w / 2, y + 150, { size: 22, w: 700, mono: true, al: 'center', col, a });
          E.chip(c, x + w / 2, y + 230, 'a signed call', { col: C.mint, size: 22, a: a * q, w: 220 });
          E.arrow(c, [[x + w / 2, y + 256], [x + w / 2, y + 320]], q, { col: C.red, lw: 3, a });
          E.chip(c, x + w / 2, y + 350, '+ extra params, still valid', { col: C.red, size: 22, a: a * clamp(q * 2 - 1), w: 340 });
          E.txt(c, 'length extension, no secret needed', x + w / 2, y + 440, { size: 22, w: 600, al: 'center', col: C.dim, a: a * S.pw(0, 'extended them', 0.5) });
        } else if (i === 1) {
          E.codeCard(c, ['md.digest((SECRET + query)', '    .getBytes(UTF_8))'], x + 30, y + 130, w - 60, { size: 21, a, col, title: 'SIGNATURE' });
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
        ['64 rounds: add, rotate, XOR, Ch, Maj', 'cheap rounds'], ['feed-forward: one-way', 'a feed-forward'], ['digest = whole state: extendable', 'so it extends'], ['sponge, truncation, BLAKE: not', 'sponges hide'],
      ];
      recap.forEach((r, i) => {
        const p = ease.back(clamp((t - S.w(0, r[1]) - (i % 2) * 0.15) / 0.5));
        const row = i < 4 ? 0 : 1, k = i % 4;
        E.chip(c, E.W / 2 + (k - 1.5) * 430, 520 + row * 80, r[0], { col: PAL[i % 6], size: 21, a: clamp(p), s: 0.6 + 0.4 * p, hollow: true, w: 410 });
      });
      E.txt(c, 'Cryptography for Programmers  ·  Lecture 4  ·  Inside SHA-256', E.W / 2, 760, { size: 24, w: 600, al: 'center', col: C.dim, a: clamp((t - S.w(0, 'sponges hide') - 0.6) / 0.8), ls: 2 });
    },
  };
})();
