/* Lecture 23 video scenes (Blockchain & Cryptocurrency). Registered with LV.def(23); see tools/video/README.md.
   Each scene: draw(c, S, E). Every frame is a pure function of S.t. */
(function () {
  'use strict';
  const SC = window.LV.def(23);
  const E = window.ENGINE;
  const { C, clamp, lerp, ease, rnd, rgba, mixc } = E;
  const back = ease.back;
  const HEX = '0123456789abcdef';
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
    if (o.dash) c.setLineDash(o.dash);
    c.stroke();
    c.restore();
    if (label != null && label !== '') E.txt(c, label, x + w / 2, y + h / 2 + 1, { size: o.size || 18, w: o.w || 600, mono: o.mono !== false, al: 'center', col: o.tc || C.ink, a });
  }
  // a pop-in card centred at (x, y): kicker, line, optional second line, optional emoji on the left
  function card(c, x, y, w, h, kicker, line, col, p, o = {}) {
    if (p <= 0) return;
    c.save(); c.translate(x, y); c.scale(0.85 + 0.15 * p, 0.85 + 0.15 * p);
    const a = clamp(p) * (o.dim == null ? 1 : o.dim);
    E.panel(c, -w / 2, -h / 2, w, h, { tint: col, glow: o.glow ? col : null, glowA: 0.5, a, r: 18 });
    const tx = o.emoji ? -w / 2 + 110 : 0;
    const al = o.emoji ? 'left' : 'center';
    if (o.emoji) E.emoji(c, o.emoji, -w / 2 + 58, 0, 48, a);
    const y0 = o.line2 ? -40 : -20;
    E.txt(c, kicker, tx, y0, { size: o.ks || 19, w: 800, col, ls: 2, al, a });
    E.txt(c, line, tx, y0 + 40, { size: o.size || 24, w: 700, al, a, mono: o.mono, col: o.lc || C.ink });
    if (o.line2) E.txt(c, o.line2, tx, y0 + 78, { size: o.size2 || 20, w: 600, al, a, col: C.dim });
    c.restore();
  }
  // a block header drawn as a stack of fields
  function block(c, x, y, w, title, rows, col, a, o = {}) {
    if (a <= 0) return;
    const h = 70 + rows.length * 62;
    E.panel(c, x, y, w, h, { tint: col, glow: o.glow ? col : null, glowA: 0.5, a, r: 16 });
    E.txt(c, title, x + 22, y + 36, { size: 21, w: 800, col, ls: 2, a });
    rows.forEach((r, i) => {
      const yy = y + 64 + i * 62;
      cell(c, x + 16, yy, w - 32, 50, '', r[2] || col, a, { fillA: r[3] == null ? 0.12 : r[3] });
      E.txt(c, r[0], x + 30, yy + 26, { size: 19, w: 600, col: C.dim, a });
      E.txt(c, r[1], x + w - 30, yy + 26, { size: 22, w: 700, mono: true, al: 'right', col: r[4] || C.ink, a });
    });
    return h;
  }
  // a chain of small blocks moving left as a background texture
  function chainBg(c, t, a0) {
    for (let i = 0; i < 14; i++) {
      const x = ((i * 170 - t * 40) % 2380 + 2380) % 2380 - 230;
      const y = 800 + Math.sin(i * 1.7) * 18;
      const col = i % 3 === 0 ? C.cyan : i % 3 === 1 ? C.orange : C.pink;
      cell(c, x, y, 120, 70, hexStr(4, i + Math.floor(t / 3)), col, a0 * 0.5, { size: 16 });
      E.arrow(c, [[x + 122, y + 35], [x + 168, y + 35]], 1, { col, lw: 2, a: a0 * 0.35, head: 8 });
    }
  }

  // ================================================================ TITLE
  SC.title = {
    noHeader: true,
    draw(c, S) {
      const t = S.t;
      chainBg(c, t, S.at(0, 1.5));
      const pk = S.at(0.15, 0.8);
      E.txt(c, 'CRYPTOGRAPHY FOR PROGRAMMERS  ·  LECTURE 23', E.W / 2, 220 - (1 - pk) * 10, { size: 24, w: 700, al: 'center', col: C.cyan, ls: 6, a: pk });
      const lines = ['Blockchain &', 'Cryptocurrency'];
      let k = 0;
      lines.forEach((title, li) => {
        const size = 104;
        const total = E.measure(c, title, size, 800);
        let x = E.W / 2 - total / 2;
        for (let i = 0; i < title.length; i++, k++) {
          const ch = title[i];
          const w = E.measure(c, ch, size, 800);
          const p = back(clamp((t - 0.3 - k * 0.025) / 0.6));
          const col = mixc(mixc(C.cyan, C.orange, clamp(k / 12)), C.pink, clamp((k - 12) / 14));
          c.save();
          c.translate(x + w / 2, 335 + li * 118 + (1 - p) * 40);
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
      c.fillStyle = g; c.fillRect(E.W / 2 - 520 * ul, 530, 1040 * ul, 3);
      c.restore();
      const qs = [
        ['🔗', 'Hashes link history', 'hashes', C.orange],
        ['✍️', 'Signatures spend', 'signatures', C.gold],
        ['🌱', 'One seed, many keys', 'key derivation', C.pink],
      ];
      qs.forEach((q, i) => {
        const p = back(clamp((t - S.w(0, q[2])) / 0.6));
        if (p <= 0) return;
        const x = 390 + i * 570, y = 640;
        c.save(); c.translate(x, y); c.scale(0.7 + 0.3 * p, 0.7 + 0.3 * p);
        E.panel(c, -230, -80, 460, 160, { tint: q[3], glow: q[3], glowA: 0.6, a: clamp(p), r: 24 });
        E.emoji(c, q[0], 0, -28, 52, clamp(p));
        E.txt(c, q[1], 0, 42, { size: 28, w: 700, al: 'center', a: clamp(p) });
        c.restore();
      });
    },
  };

  // ================================================================ LEDGER
  SC.ledger = {
    head: 'A ledger with {no single owner}',
    draw(c, S) {
      const t = S.t;
      const p0 = S.p(0, 0.7);
      const cx = 500, cy = 545;
      // ring of nodes, each with a copy of the ledger
      for (let i = 0; i < 8; i++) {
        const ang = -Math.PI / 2 + i * Math.PI / 4;
        const x = cx + Math.cos(ang) * 300, y = cy + Math.sin(ang) * 270;
        const p = back(clamp((t - S.w(0, 'copied') - i * 0.08) / 0.5));
        if (p <= 0) continue;
        const pulse = 0.5 + 0.5 * Math.sin(t * 2 + i);
        E.arrow(c, [[cx + Math.cos(ang) * 150, cy + Math.sin(ang) * 120], [x - Math.cos(ang) * 50, y - Math.sin(ang) * 40]], 1, { col: C.cyan, lw: 1.5, a: 0.3 * clamp(p), head: 0, dash: [6, 6], dashOff: -t * 20 });
        E.panel(c, x - 46, y - 34, 92, 68, { tint: C.cyan, a: clamp(p), r: 14, glow: C.cyan, glowA: 0.2 + 0.3 * pulse });
        E.emoji(c, '💻', x, y, 36, clamp(p));
      }
      E.panel(c, cx - 150, cy - 120, 300, 240, { tint: C.cyan, glow: C.cyan, glowA: 0.5, a: p0, r: 18 });
      E.txt(c, 'LEDGER', cx, cy - 88, { size: 19, w: 800, col: C.cyan, ls: 3, al: 'center', a: p0 });
      ['A → B  5', 'B → C  2', 'C → D  1', 'D → A  3'].forEach((r, i) => E.txt(c, r, cx, cy - 40 + i * 42, { size: 22, w: 600, mono: true, al: 'center', a: p0 * clamp((t - 0.3 - i * 0.2) / 0.4) }));
      // three questions
      const qs = [
        ['🔗', 'HISTORY', 'How is it made hard to change?', 'history', 'hashes + work', C.orange],
        ['✍️', 'SPENDING', 'Who may spend a coin?', 'spend', 'signatures', C.gold],
        ['🔑', 'KEYS', 'How do you keep the keys?', 'keep the keys', 'key derivation + custody', C.pink],
      ];
      qs.forEach((q, i) => {
        const p = S.pw(1, q[3], 0.6, 0, back);
        const y = 300 + i * 200;
        card(c, 1400, y, 760, 170, q[1], q[2], q[5], p, { emoji: q[0], line2: ' ' });
        const pc = S.pw(2, i === 0 ? 'hashes' : i === 1 ? 'signatures' : 'key derivation', 0.5, 0, back);
        E.chip(c, 1530, y + 42, q[4], { col: q[5], size: 20, a: clamp(pc), s: 0.8 + 0.2 * pc });
      });
    },
  };

  // ================================================================ HASH-LINKED BLOCKS
  SC.links = {
    head: 'Blocks {linked by hashes}',
    draw(c, S) {
      const t = S.t;
      const tCh = S.w(1, 'change one') + 0.3;            // the edit to block 2
      const tFix = (i) => S.b(2) + 0.3 + (i - 2) * 1.6;  // the forger repairs block i (i = 2, 3)
      const xs = [110, 545, 980, 1415], W = 395;
      const hashOf = (i) => {                            // current hash of block i
        if (i === 1 && t > tCh) return hexStr(6, 91);
        if (i >= 2 && t > tFix(i)) return hexStr(6, 90 + i);
        return hexStr(6, 10 + i);
      };
      const storedPrev = (i) => {                        // what block i stores as "prev hash"
        if (i === 0) return '000000';
        if (i >= 2 && t > tFix(i)) return hexStr(6, 90 + i - 1);
        return hexStr(6, 10 + i - 1);
      };
      for (let i = 0; i < 4; i++) {
        const p = back(clamp((t - 0.1 - i * 0.25) / 0.6));
        if (p <= 0) continue;
        const changed = (i === 1 && t > tCh) || (i >= 2 && t > tFix(i));
        const broken = i >= 1 && storedPrev(i) !== hashOf(i - 1);
        const rows = [
          ['prev hash', storedPrev(i) + '…', broken ? C.red : C.orange, broken ? 0.3 : 0.12, broken ? C.red : C.ink],
          ['tx root', (i === 1 && t > tCh ? hexStr(6, 70) : hexStr(6, 40 + i)) + '…', i === 1 && t > tCh ? C.red : C.orange, i === 1 && t > tCh ? 0.3 : 0.12],
          ['nonce', String(1000 + Math.floor(rnd(i, 5) * 8999))],
        ];
        c.save(); c.translate(xs[i] + W / 2, 400); c.scale(0.85 + 0.15 * p, 0.85 + 0.15 * p); c.translate(-(xs[i] + W / 2), -400);
        block(c, xs[i], 225, W, `BLOCK ${i + 1}`, rows, changed ? C.red : S.col, clamp(p), { glow: changed || broken });
        cell(c, xs[i] + 40, 530, W - 80, 54, 'hash ' + hashOf(i) + '…', changed ? C.red : C.mint, clamp(p), { size: 22, fillA: changed ? 0.3 : 0.14 });
        c.restore();
        if (i < 3) {
          const pa = clamp((t - 1.0 - i * 0.3) / 0.6);
          const br = storedPrev(i + 1) !== hashOf(i);
          const pts = [[xs[i] + W - 40, 557], [xs[i] + W + 20, 557], [xs[i + 1] - 15, 314], [xs[i + 1] + 16, 314]];
          E.arrow(c, pts, pa, { col: br ? C.red : C.mint, lw: 3, a: 0.9, glow: !br });
          if (br) E.cross(c, xs[i] + W + 20, 440, 22, C.red, 1);
        }
      }
      E.chip(c, xs[1] + W / 2, 630, 'edited: B → C  9', { col: C.red, size: 20, a: clamp((t - tCh) / 0.4) });
      const p2 = S.p(2, 0.6, 0, back);
      E.chip(c, xs[2] + W, 630, 'repair → the next link breaks → rebuild them all', { col: C.orange, size: 20, a: clamp(p2) * (1 - S.p(3, 0.5) * 0.5) });
      const p3 = S.p(3, 0.6, 0, back);
      card(c, 960, 780, 1100, 130, 'TAMPER-EVIDENT, NOT TAMPER-PROOF', 'everyone else\'s copy still shows the original', S.col, p3, { glow: true, size: 27 });
    },
  };

  // ================================================================ MERKLE ROOT
  SC.merkle = {
    head: 'The {Merkle root} commits to every transaction',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      const N = 8, x0 = 160, dx = 158, ys = [790, 650, 510, 370];
      const xAt = (lvl, i) => x0 + (i + 0.5) * dx * Math.pow(2, lvl) - dx / 2;
      const target = 2;                                   // tx3
      // path and siblings
      const pathIdx = [0, 1, 2, 3].map((l) => target >> l);
      const sibIdx = [0, 1, 2].map((l) => (target >> l) ^ 1);
      const showProof = S.p(1, 0.6);
      // header box at the top
      const ph = S.p(0, 0.6, 1.2);
      E.panel(c, 430, 214, 640, 90, { tint: S.col, glow: S.col, glowA: 0.4 * ph, a: ph, r: 16 });
      E.txt(c, 'BLOCK HEADER', 460, 244, { size: 18, w: 800, col: S.col, ls: 2, a: ph });
      E.txt(c, 'prev · merkle root · time · target · nonce', 460, 280, { size: 20, w: 600, col: C.dim, a: ph });
      for (let l = 0; l < 4; l++) {
        const n = N >> l;
        for (let i = 0; i < n; i++) {
          const p = back(clamp((t - 0.2 - l * 0.55 - i * 0.05) / 0.5));
          if (p <= 0) continue;
          const x = xAt(l, i), y = ys[l];
          const onPath = showProof > 0 && pathIdx[l] === i;
          const isSib = showProof > 0 && l < 3 && sibIdx[l] === i;
          const col = onPath ? C.gold : isSib ? C.cyan : (l === 3 ? S.col : C.orange);
          const w = l === 0 ? 120 : 140;
          const label = l === 0 ? `tx${i + 1}` : l === 3 ? 'root ' + hexStr(4, 3) : hexStr(4, 20 + l * 10 + i);
          const dim = showProof > 0 && !onPath && !isSib ? 1 - 0.55 * showProof : 1;
          cell(c, x - w / 2, y - 26, w, 52, label, col, clamp(p) * dim, { size: 19, fillA: onPath || isSib ? 0.35 : 0.15, glow: onPath || isSib ? 1 : 0 });
          if (l > 0) {
            for (const ci of [2 * i, 2 * i + 1]) {
              E.arrow(c, [[xAt(l - 1, ci), ys[l - 1] - 26], [x + (ci % 2 ? 24 : -24), y + 26]], clamp(p), { col: C.orange, lw: 1.5, a: 0.5 * dim, head: 0 });
            }
          }
        }
      }
      // root into header
      E.arrow(c, [[xAt(3, 0), ys[3] - 26], [xAt(3, 0), 304]], ph, { col: S.col, lw: 3, glow: true });
      E.chip(c, 1600, 380, 'hash pairs, as in Lecture 3', { col: S.col, size: 20, a: S.pw(0, 'Lecture 3', 0.5) * (1 - 0.6 * showProof) });
      // proof badges
      sibIdx.forEach((si, l) => {
        const p = back(clamp((t - S.w(1, 'one sibling') - l * 0.3) / 0.5));
        if (p <= 0) return;
        E.chip(c, xAt(l, si), ys[l] - 50, `sibling ${l + 1}`, { col: C.cyan, size: 16, a: clamp(p) });
      });
      const pc = S.pw(1, 'ten hashes', 0.6, 0, back);
      card(c, 1600, 560, 440, 140, 'INCLUSION PROOF', 'log₂(n) sibling hashes', C.cyan, pc, { line2: '3 here · 10 for 1,024 txs', size: 24 });
      const pd = S.p(2, 0.6, 0, back);
      E.chip(c, 1600, 720, 'Bitcoin: SHA-256(SHA-256(x))', { col: C.gold, size: 21, a: clamp(pd), s: 0.8 + 0.2 * pd, mono: true });
          },
  };

  // ================================================================ PROOF OF WORK
  SC.pow = {
    head: 'Proof of work: {hash below a target}',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 5);
      const a0 = S.at(0, 0.6);
      // left: the hashing loop
      E.panel(c, 90, 215, 820, 420, { tint: S.col, a: a0, r: 20 });
      E.txt(c, 'TRY NONCE AFTER NONCE', 120, 252, { size: 19, w: 800, col: S.col, ls: 3, a: a0 });
      const tick = Math.floor(t * 9);
      const nonce = 40000 + tick;
      cell(c, 120, 290, 330, 56, 'header', C.orange, a0, { size: 21 });
      cell(c, 460, 290, 220, 56, 'nonce ' + nonce, C.gold, a0, { size: 20 });
      E.arrow(c, [[400, 352], [400, 410]], a0, { col: S.col, lw: 2 });
      E.node(c, 290, 410, 220, 64, 'SHA-256', { col: S.col, a: a0, size: 22 });
      E.arrow(c, [[400, 476], [400, 520]], a0, { col: S.col, lw: 2 });
      // digest: leading zeros are rare
      const win = tick % 23 === 0;
      const zeros = win ? 4 : Math.floor(rnd(tick, 3) * 2.2);
      const dg = '0'.repeat(zeros) + hexStr(24 - zeros, tick + 7).replace(/^0+/, (m) => '1'.repeat(m.length));
      E.txt(c, dg + '…', 120, 560, { size: 26, w: 700, mono: true, a: a0, col: win ? C.mint : C.ink });
      E.txt(c, win ? '< target ✓' : '≥ target ✗', 880, 560, { size: 22, w: 800, al: 'right', col: win ? C.mint : C.red, a: a0 });
      E.txt(c, 'target  0000ffff…', 120, 606, { size: 20, w: 600, mono: true, col: C.dim, a: a0 });
      // right: number line and the maths
      const p1 = S.p(1, 0.6);
      E.panel(c, 960, 215, 870, 420, { tint: C.gold, a: Math.max(p1, 0.0001) * 1, r: 20 });
      const lx0 = 1000, lx1 = 1790, ly = 300;
      E.arrow(c, [[lx0, ly], [lx1, ly]], p1, { col: C.dim, lw: 2, head: 0 });
      E.txt(c, '0', lx0, ly + 30, { size: 18, mono: true, col: C.dim, a: p1 });
      E.txt(c, '2²⁵⁶', lx1, ly + 30, { size: 20, col: C.dim, a: p1, al: 'right' });
      c.save(); c.globalAlpha = p1; c.fillStyle = rgba(C.mint, 0.5); c.fillRect(lx0, ly - 16, 40, 32); c.restore();
      E.txt(c, 'target', lx0 + 20, ly - 32, { size: 18, w: 700, col: C.mint, al: 'center', a: p1 });
      for (let i = 0; i < 18; i++) {
        const u = rnd(i + Math.floor(t * 3) * 18, 11);
        E.dot(c, lx0 + u * (lx1 - lx0), ly, 5, u < 40 / 790 ? C.mint : C.red, p1 * 0.8);
      }
      E.rich(c, [['P(win) = ', C.ink, 700], ['target / 2²⁵⁶', C.gold, 800]], 1000, 380, { size: 26, a: S.pw(1, 'probability', 0.5) });
      E.rich(c, [['k zero bits ', C.ink, 700], ['→ about 2ᵏ tries', C.gold, 800]], 1000, 430, { size: 26, a: S.pw(1, 'leading zero', 0.5) });
      const rows = [['16 bits', '65,536 hashes', 'Sixteen'], ['20 bits', '≈ 1 million', 'Twenty bits'], ['verify', '1 hash', 'Checking']];
      rows.forEach((r, i) => {
        const p = S.pw(2, r[2], 0.5, 0, back);
        if (p <= 0) return;
        const y = 490 + i * 46;
        E.txt(c, r[0], 1000, y, { size: 23, w: 700, mono: true, col: C.dim, a: clamp(p) });
        E.txt(c, r[1], 1200, y, { size: 24, w: 800, mono: true, col: i === 2 ? C.mint : C.gold, a: clamp(p) });
      });
      // retarget and proof of stake
      const p3 = S.p(3, 0.6, 0, back);
      E.chip(c, 500, 690, 'retarget → steady pace (Bitcoin: about 10 min a block)', { col: S.col, size: 21, a: clamp(p3), s: 0.85 + 0.15 * p3 });
      const p4 = S.p(4, 0.6, 0, back);
      card(c, 960, 800, 1500, 120, 'PROOF OF STAKE', 'no puzzle: validators lock up coins, sign blocks, and lose stake if they cheat', C.violet, p4, { size: 25, glow: k === 4 });
    },
  };

  // ================================================================ MINING IN JAVA
  const CODE = [
    'BigInteger target = BigInteger.ONE.shiftLeft(256 - 16);  // 16 zero bits',
    'MessageDigest sha = MessageDigest.getInstance("SHA-256");',
    'for (long nonce = 0; ; nonce++) {',
    '    sha.update(header);',
    '    sha.update(ByteBuffer.allocate(8).putLong(nonce).array());',
    '    byte[] h = sha.digest();',
    '    if (new BigInteger(1, h).compareTo(target) < 0) {   // unsigned',
    '        System.out.println(nonce + " " + HexFormat.of().formatHex(h));',
    '        break;',
    '    }',
    '}',
  ];
  SC.mine = {
    head: 'Mining a toy block in {Java}',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 4);
      const a0 = S.at(0, 0.6);
      const hl = {};
      const ranges = [[0, 0], [3, 6], [7, 7], [6, 6]];
      for (let i = ranges[k][0]; i <= ranges[k][1]; i++) hl[i] = S.col;
      const reveal = Math.floor(lerp(0, CODE.join('\n').length, clamp(t / 3.5)));
      E.codeCard(c, CODE, 90, 215, 1120, { size: 21, title: 'MineBlock.java', hl, hlW: 1080, col: S.col, glow: true, a: a0 * (k === 3 ? 0.6 : 1), reveal });
      // right: the search
      const ps = S.p(2, 0.5);
      E.panel(c, 1260, 215, 570, 420, { tint: C.gold, a: Math.max(ps, 0.0001), r: 20 });
      E.txt(c, 'SEARCH', 1290, 252, { size: 19, w: 800, col: C.gold, ls: 3, a: ps });
      const u = ease.out(clamp((t - S.b(2)) / 2.2));
      const n = Math.floor(21397 * u);
      E.txt(c, 'nonce', 1290, 320, { size: 22, w: 600, col: C.dim, a: ps });
      E.txt(c, n.toLocaleString('en-US'), 1800, 320, { size: 52, w: 800, mono: true, al: 'right', col: u >= 1 ? C.mint : C.gold, a: ps, glow: u >= 1 ? 20 : 0 });
      const done = u >= 1;
      E.txt(c, 'hash', 1290, 410, { size: 22, w: 600, col: C.dim, a: ps });
      const hs = done ? '000030ea4f29eadb…' : hexStr(16, Math.floor(t * 12)) + '…';
      E.txt(c, hs, 1800, 410, { size: 28, w: 700, mono: true, al: 'right', col: done ? C.mint : C.ink, a: ps });
      if (done) {
        E.check(c, 1330, 520, 26, C.mint, clamp((t - S.b(2) - 2.2) / 0.5), ps);
        E.txt(c, 'expected about 65,536 tries', 1380, 520, { size: 22, w: 600, col: C.dim, a: clamp((t - S.b(2) - 2.4) / 0.5) });
      }
      // bottom: the rewrite race
      const p3 = S.p(3, 0.6);
      if (p3 > 0) {
        E.panel(c, 90, 690, 1740, 200, { tint: C.red, a: p3, r: 18 });
        const f = clamp((t - S.b(3)) / Math.max(1, S.e(3) - S.b(3)));
        E.txt(c, 'HONEST', 120, 745, { size: 19, w: 800, col: C.mint, ls: 2, a: p3 });
        E.txt(c, 'ATTACKER', 120, 835, { size: 19, w: 800, col: C.red, ls: 2, a: p3 });
        const nh = 5 + Math.floor(f * 4), na = 1 + Math.floor(f * 3.2);
        for (let i = 0; i < nh; i++) cell(c, 300 + i * 150, 720, 130, 50, `#${i + 1}`, C.mint, p3, { size: 18 });
        for (let i = 0; i < na; i++) cell(c, 450 + i * 150, 810, 130, 50, i === 0 ? '#2 edited' : `#${i + 2} redo`, C.red, p3, { size: 17 });
        E.txt(c, 'redo every later block, and catch up', 1800, 835, { size: 21, w: 700, al: 'right', col: C.dim, a: p3 });
      }
    },
  };

  // ================================================================ SIGNATURES SPEND COINS
  SC.sign = {
    head: 'Signatures {authorize spending}',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 4);
      const p0 = S.p(0, 0.6);
      // top-left: spend flow
      E.panel(c, 90, 215, 840, 290, { tint: S.col, a: p0 * (k === 0 ? 1 : 0.6), r: 20 });
      E.emoji(c, '🪙', 160, 300, 56, p0);
      E.txt(c, 'locked to public key 02a1…', 210, 300, { size: 22, w: 700, mono: true, a: p0 });
      const ps = S.pw(0, 'sign the new', 0.6);
      cell(c, 120, 360, 400, 56, 'tx: send 0.5 → bc1q…', C.orange, ps, { size: 19 });
      E.arrow(c, [[530, 388], [610, 388]], ps, { col: S.col, lw: 3 });
      E.node(c, 620, 356, 280, 64, 'sign(private key)', { col: S.col, a: ps, size: 21 });
      E.check(c, 640, 465, 22, C.mint, S.pw(0, 'Lecture 14', 0.5), ps);
      E.txt(c, 'every node verifies', 675, 465, { size: 20, w: 600, col: C.dim, a: S.pw(0, 'Lecture 14', 0.5) });
      // top-right: the schemes
      const p1 = S.p(1, 0.6, 0, back);
      card(c, 1150, 300, 420, 150, 'ECDSA', 'secp256k1', C.gold, S.pw(1, 'E C D S A', 0.6, 0, back), { line2: 'curve from Lecture 15', mono: true, size: 28 });
      card(c, 1600, 300, 420, 150, 'SCHNORR', 'BIP 340 (Taproot)', C.violet, S.pw(1, 'Schnorr', 0.6, 0, back), { line2: '64-byte sig · 32-byte key', size: 26 });
      // key aggregation: three keys merge into one
      const pm = S.pw(1, 'combine', 0.6);
      if (pm > 0) {
        for (let i = 0; i < 3; i++) {
          const x = lerp(1440 + i * 80, 1600, ease.inOut(clamp((t - S.w(1, 'combine') - 0.4) / 1.0)));
          E.emoji(c, '🔑', x, 440, 30, pm);
        }
        E.txt(c, '3 keys → 1', 1720, 440, { size: 20, w: 700, col: C.violet, a: pm });
      }
      E.chip(c, 1375, 485, 'stock JDK 21: no secp256k1 → Bouncy Castle', { col: C.dim, size: 19, a: p1 * 0.9 });
      // bottom-left: no reset
      const p2 = S.p(2, 0.6, 0, back);
      card(c, 400, 720, 620, 300, 'NO RESET · NO UNDO', 'key holder = owner', C.red, p2, { emoji: '⛔', line2: 'confirmed transfers are final', size: 32, size2: 22, ks: 21, glow: k === 2 });
      // bottom-right: signature scanner
      const p3 = S.p(3, 0.6);
      if (p3 > 0) {
        E.panel(c, 760, 560, 1070, 330, { tint: C.red, a: p3, r: 20 });
        E.txt(c, 'PUBLIC FOREVER: SCANNING r VALUES', 790, 596, { size: 18, w: 800, col: C.red, ls: 2, a: p3 });
        const f = clamp((t - S.b(3)) / 2.5);
        for (let i = 0; i < 6; i++) {
          const y = 640 + i * 38;
          const dup = i === 1 || i === 4;
          const rv = dup ? '7f3a9c21e4…' : hexStr(10, 50 + i) + '…';
          const hot = dup && f > 0.6;
          E.txt(c, `sig ${i + 1}   r = ${rv}`, 800, y, { size: 20, w: 600, mono: true, col: hot ? C.red : C.dim, a: p3 * clamp(f * 6 - i * 0.5) });
        }
        const pk = clamp((f - 0.7) / 0.3);
        E.arrow(c, [[1280, 678], [1360, 720], [1280, 792]], pk, { col: C.red, lw: 2, head: 0 });
        E.txt(c, 'same r → same nonce', 1380, 712, { size: 22, w: 800, col: C.red, a: pk });
        E.txt(c, '→ private key → coins gone', 1380, 752, { size: 22, w: 700, a: pk });
      }
    },
  };

  // ================================================================ ADDRESSES
  SC.addr = {
    head: 'Addresses are {hashes of public keys}',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 5);
      const p0 = S.p(0, 0.6, 0, back);
      c.save(); c.translate(960, 262); c.scale(0.85 + 0.15 * p0, 0.85 + 0.15 * p0);
      E.panel(c, -260, -40, 520, 80, { tint: S.col, glow: S.col, glowA: 0.5, a: clamp(p0), r: 40 });
      E.txt(c, 'public key  (x, y)', 0, 0, { size: 26, w: 800, al: 'center', a: clamp(p0) });
      c.restore();
      const dimTop = k >= 3 ? 0.55 : 1;
      const row = (y, label, col, steps, pa) => {
        E.txt(c, label, 100, y + 30, { size: 20, w: 800, col, ls: 3, a: pa * dimTop });
        steps.forEach((s, i) => {
          const p = back(clamp((t - s[0]) / 0.5));
          if (p <= 0) return;
          const x = 330 + i * 375;
          cell(c, x, y, 345, 60, s[1], s[2], clamp(p) * dimTop, { size: 20 });
          if (i > 0) E.arrow(c, [[x - 28, y + 30], [x - 4, y + 30]], clamp(p), { col, lw: 2, a: dimTop, head: 9 });
        });
      };
      const pb = S.p(1, 0.6);
      E.arrow(c, [[700, 262], [303, 262], [303, 370], [326, 370]], pb, { col: C.orange, lw: 2, a: dimTop });
      row(340, 'BITCOIN', C.orange, [
        [S.w(1, 'S H A'), 'SHA-256', C.orange],
        [S.w(1, 'ripe'), 'RIPEMD-160', C.orange],
        [S.w(1, 'twenty bytes'), '20 bytes (hash160)', C.gold],
        [S.w(1, 'checksum'), '1… / bc1q… + checksum', C.mint],
      ], pb);
      const pe = S.p(2, 0.6);
      E.arrow(c, [[700, 272], [293, 272], [293, 470], [326, 470]], pe, { col: C.violet, lw: 2, a: dimTop * 0.8 });
      row(440, 'ETHEREUM', C.violet, [
        [S.w(2, 'ketchak'), 'Keccak-256', C.violet],
        [S.w(2, 'last'), 'last 20 bytes', C.gold],
        [S.w(2, 'of the key') + 0.3, '0x… (EIP-55 checksum)', C.mint],
      ], pe);
      // Keccak vs SHA3
      const p3 = S.p(3, 0.6);
      if (p3 > 0) {
        E.panel(c, 240, 540, 1440, 230, { tint: C.red, a: p3, r: 20, glow: C.red, glowA: 0.3 });
        E.txt(c, 'SAME SPONGE, DIFFERENT PADDING', 280, 580, { size: 19, w: 800, col: C.red, ls: 2, a: p3 });
        const pa = S.pw(3, 'empty string', 0.5);
        E.txt(c, 'SHA3-256("")', 280, 640, { size: 24, w: 700, mono: true, col: C.dim, a: p3 });
        E.txt(c, 'a7ffc6f8bf1ed76651c14756a061d662…', 640, 640, { size: 24, w: 700, mono: true, a: pa });
        E.txt(c, 'Keccak-256("")', 280, 700, { size: 24, w: 700, mono: true, col: C.dim, a: p3 });
        E.txt(c, 'c5d2460186f7233c927e7db2dcc703c0…', 640, 700, { size: 24, w: 700, mono: true, col: C.violet, a: pa });
        E.txt(c, '≠', 1560, 670, { size: 60, w: 800, col: C.red, al: 'center', a: pa, glow: 20 });
      }
      const p4 = S.p(4, 0.6, 0, back);
      E.chip(c, 620, 820, 'MessageDigest "SHA3-256" → wrong address', { col: C.red, size: 21, a: clamp(p4), s: 0.85 + 0.15 * p4, mono: true });
      E.chip(c, 1340, 820, 'Bouncy Castle KeccakDigest(256)', { col: C.mint, size: 21, a: clamp(S.pw(4, 'Bouncy', 0.6, 0, back)), mono: true });
    },
  };

  // ================================================================ BIP39
  const SEEDCODE = [
    'String salt = "mnemonic" + passphrase;           // both NFKD-normalised',
    'PBEKeySpec spec = new PBEKeySpec(words.toCharArray(),',
    '        salt.getBytes(UTF_8), 2048, 512);',
    'byte[] seed = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA512")',
    '        .generateSecret(spec).getEncoded();       // 64 bytes',
  ];
  SC.bip39 = {
    head: 'Seed phrases: {BIP39}',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 5);
      // the 132-bit bar: 128 entropy bits + 4 checksum bits
      const p0 = S.p(0, 0.6);
      const x0 = 100, bw = (1720 - 66) / 132;
      for (let i = 0; i < 132; i++) {
        const cs = i >= 128;
        const pcs = S.pw(0, 'checksum', 0.4);
        if (cs && pcs <= 0) continue;
        const bit = cs ? '0011'[i - 128] : '0';
        const split = S.pw(1, 'eleven', 0.6);
        const gx = Math.floor(i / 11) * 6 * split;
        const col = cs ? C.pink : C.cyan;
        c.save(); c.globalAlpha = (cs ? pcs : p0) * (bit === '1' ? 0.9 : 0.35); c.fillStyle = col;
        c.fillRect(x0 + i * bw + gx, 228, bw - 1.5, 40); c.restore();
      }
      E.txt(c, 'test vector: 128 zero bits (never for real) + checksum 0011', 100, 290, { size: 19, w: 600, col: C.dim, a: p0 * (1 - S.p(1, 0.4)) });
      // words
      const words = ['abandon', 'abandon', 'abandon', 'abandon', 'abandon', 'abandon', 'abandon', 'abandon', 'abandon', 'abandon', 'abandon', 'about'];
      words.forEach((wd, i) => {
        const p = back(clamp((t - S.w(1, 'twelve') - i * 0.06) / 0.4));
        if (p <= 0) return;
        const cx = 100 + (i + 0.5) * (1720 / 12);
        E.chip(c, cx, 318, wd, { col: i === 11 ? C.pink : C.cyan, size: 19, a: clamp(p), s: 0.8 + 0.2 * p, w: 128 });
      });
      E.txt(c, '11 bits per word · 2048-word list', 1820, 362, { size: 18, w: 600, col: C.dim, al: 'right', a: S.pw(1, 'list', 0.5) });
      // PBKDF2 box
      const p2 = S.p(2, 0.6);
      if (p2 > 0) {
        E.panel(c, 90, 395, 1740, 170, { tint: S.col, a: p2 * (k === 2 ? 1 : 0.7), r: 20, glow: k === 2 ? S.col : null, glowA: 0.3 });
        const inp = [['password', 'the 12 words', 'password'], ['salt', '"mnemonic" + "TREZOR"', 'salt']];
        inp.forEach((r, i) => {
          const p = S.pw(2, r[2], 0.5);
          E.txt(c, r[0], 120, 440 + i * 50, { size: 20, w: 600, col: C.dim, a: p });
          E.txt(c, r[1], 260, 440 + i * 50, { size: 22, w: 700, mono: true, a: p });
        });
        E.arrow(c, [[690, 465], [760, 465]], S.pw(2, 'rounds', 0.5), { col: S.col, lw: 3 });
        E.node(c, 770, 425, 470, 80, 'PBKDF2-HMAC-SHA512', { col: S.col, sub: '2048 iterations', a: S.pw(2, 'P B K D F', 0.5), size: 22 });
        E.arrow(c, [[1250, 465], [1320, 465]], S.pw(2, 'sixty-four', 0.5), { col: S.col, lw: 3 });
        cell(c, 1330, 435, 470, 60, '64-byte seed', C.gold, S.pw(2, 'sixty-four', 0.5), { size: 22, glow: 0.6 });
        E.txt(c, 'Lecture 10', 1005, 535, { size: 18, w: 600, col: C.dim, al: 'center', a: S.pw(2, 'P B K D F', 0.5) });
      }
      const p3 = S.p(3, 0.6, 0, back);
      E.chip(c, 960, 606, '2048 rounds is light, but 2¹²⁸ random guesses are hopeless anyway', { col: C.mint, size: 21, a: clamp(p3), s: 0.85 + 0.15 * p3 });
      // code + result
      const p4 = S.p(4, 0.6);
      if (p4 > 0) {
        E.codeCard(c, SEEDCODE, 90, 645, 1120, { size: 19, title: 'Bip39Seed.java', col: S.col, a: p4 });
        const pr = clamp((t - S.b(4) - 1.2) / 0.6);
        E.panel(c, 1250, 648, 580, 200, { tint: C.mint, a: pr, r: 18, glow: C.mint, glowA: 0.4 });
        E.txt(c, 'seed', 1280, 690, { size: 19, w: 700, col: C.dim, a: pr });
        E.txt(c, 'c55257c360c07c72029aebc1…', 1280, 735, { size: 22, w: 700, mono: true, col: C.mint, a: pr });
        E.check(c, 1300, 800, 22, C.mint, pr, pr);
        E.txt(c, 'matches the BIP39 test vector', 1340, 800, { size: 21, w: 700, a: pr });
      }
    },
  };

  // ================================================================ BIP32
  SC.bip32 = {
    head: 'One seed, a tree of keys: {BIP32}',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 5);
      const p0 = S.p(0, 0.6, 0, back);
      c.save(); c.translate(90, 215); c.scale(1.22, 1.22); c.translate(-90, -215);
      cell(c, 110, 230, 230, 56, 'seed (64 bytes)', C.gold, clamp(p0), { size: 19 });
      E.arrow(c, [[342, 258], [400, 258]], clamp(p0), { col: S.col, lw: 3 });
      E.node(c, 410, 222, 400, 72, 'HMAC-SHA512', { col: S.col, sub: 'key = "Bitcoin seed"', a: S.pw(0, 'H MAC', 0.5), size: 22 });
      // split into the two halves
      const p1 = S.p(1, 0.6);
      E.arrow(c, [[610, 296], [400, 360]], p1, { col: C.gold, lw: 2 });
      E.arrow(c, [[610, 296], [820, 360]], p1, { col: C.violet, lw: 2 });
      cell(c, 230, 360, 340, 54, 'left 32: master private key', C.gold, S.pw(1, 'left half', 0.5), { size: 17, mono: false });
      cell(c, 650, 360, 340, 54, 'right 32: chain code', C.violet, S.pw(1, 'chain code', 0.5), { size: 17, mono: false });
      // the tree
      const p2 = S.p(2, 0.6);
      const kids = [[250, "m/0'"], [610, "m/1'"], [970, "m/2'"]];
      kids.forEach((kd, i) => {
        const p = back(clamp((t - S.b(2) - 0.4 - i * 0.25) / 0.5));
        if (p <= 0) return;
        const hard = S.p(4, 0.6);
        E.arrow(c, [[610, 416], [kd[0] + 80, 500]], clamp(p), { col: C.pink, lw: 2, a: 0.7 });
        cell(c, kd[0], 500, 160, 54, kd[1], C.pink, clamp(p), { size: 20, glow: hard * (0.5 + 0.5 * Math.sin(t * 4)), fillA: 0.18 + 0.25 * hard });
      });
      E.txt(c, 'child = HMAC-SHA512(chain code, parent key || index)', 470, 610, { size: 17, w: 600, col: C.dim, a: S.pw(2, 'keyed', 0.5) });
      // normal grandchildren under m/0'
      const gk = [[90, 'm/0\'/0'], [260, 'm/0\'/1'], [430, 'm/0\'/2']];
      const p3 = S.p(3, 0.6);
      gk.forEach((g, i) => {
        const p = back(clamp((t - S.b(2) - 1.4 - i * 0.2) / 0.5));
        if (p <= 0) return;
        const lit = p3 > 0;
        E.arrow(c, [[330, 556], [g[0] + 75, 650]], clamp(p), { col: lit ? C.cyan : C.pink, lw: 2, a: 0.7 });
        cell(c, g[0], 650, 150, 50, g[1], lit ? C.cyan : C.pink, clamp(p), { size: 17, glow: lit ? 0.7 : 0 });
      });
      E.txt(c, 'one seed → every key', 640, 675, { size: 22, w: 700, col: C.pink, a: S.pw(2, 'whole tree', 0.6) });
      c.restore();
      // right side notes
      card(c, 1600, 380, 450, 220, 'XPUB ON THE SERVER', 'normal children', C.cyan, S.p(3, 0.6, 0, back), { emoji: '🖥️', line2: 'fresh addresses, no private key', size: 24, glow: k === 3 });
      card(c, 1600, 650, 450, 220, "HARDENED  (')", 'need the private key', C.pink, S.p(4, 0.6, 0, back), { emoji: '🛡️', line2: 'a leaked child can\'t climb up', size: 24, glow: k === 4 });
      E.chip(c, 700, 865, 'one backup recovers all keys, one leak exposes them all', { col: C.gold, size: 20, a: S.p(4, 0.6, 1.5) });
      void p2;
    },
  };

  // ================================================================ CUSTODY
  SC.custody = {
    head: 'Keeping the keys: {custody}',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 4);
      const items = [
        ['🔥', 'HOT WALLET', 'keys on an online server or phone', 'risk: malware, breaches', C.orange],
        ['🔐', 'HARDWARE WALLET', 'signs inside, shows the tx on its screen', 'risk: losing device and backup', C.mint],
        ['🧩', 'MULTISIG', 'the chain requires 2 of 3 signatures', 'more setup, visible on-chain', C.cyan],
        ['👥', 'THRESHOLD SIGNING', 'key shares make one ordinary signature', 'no one ever holds the whole key', C.violet],
      ];
      const pos = (i) => [520 + (i % 2) * 880, 350 + Math.floor(i / 2) * 300];
      items.forEach((it, i) => {
        const p = S.p(i, 0.6, 0, back);
        const [x, y] = pos(i);
        card(c, x, y, 820, 260, it[1], it[2], it[4], p, { emoji: it[0], line2: it[3], size: 28, ks: 21, size2: 22, glow: k === i, dim: k === i ? 1 : 0.65 });
      });
      // multisig: two of three signatures arrive
      const pm = S.p(2, 0.6);
      if (pm > 0) {
        const [x, y] = pos(2);
        for (let i = 0; i < 3; i++) {
          const on = i < 2 && (t - S.b(2)) > 0.8 + i * 0.5;
          E.dot(c, x + 150 + i * 50, y + 85, 12, on ? C.mint : C.faint, pm, on);
        }
        E.txt(c, '2 of 3', x + 300, y + 85, { size: 21, w: 800, col: C.cyan, a: clamp((t - S.b(2) - 1.4) / 0.4) });
      }
      // threshold: three shares each contribute; one ordinary signature comes out, the key is never assembled
      const pt = S.p(3, 0.6);
      if (pt > 0) {
        const [x, y] = pos(3);
        const m = clamp((t - S.b(3) - 0.8) / 1.0);
        for (let i = 0; i < 3; i++) {
          E.emoji(c, '🔑', x - 180 + i * 70, y + 88, 26, pt);
          E.arrow(c, [[x - 180 + i * 70, y + 104], [x - 110 + i * 0, y + 118], [x + 60, y + 100]], m, { col: C.violet, lw: 1.5, a: 0.6 * pt, head: i === 1 ? 9 : 0 });
        }
        E.chip(c, x + 190, y + 98, 'one signature', { col: C.violet, size: 19, a: clamp((t - S.b(3) - 1.6) / 0.4) });
      }
    },
  };

  // ================================================================ GIVES AND DOESN'T
  SC.gives = {
    head: "What a blockchain {gives}, and doesn't",
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 4);
      const pg = S.p(0, 0.6);
      E.panel(c, 90, 215, 840, 470, { tint: C.mint, a: pg * (k === 0 ? 1 : 0.7), r: 20 });
      E.txt(c, 'GIVES', 120, 255, { size: 21, w: 800, col: C.mint, ls: 3, a: pg });
      const gv = [['tamper evidence', 'tamper'], ['costly to undo (work or stake)', 'expensive'], ['agreement without one operator', 'agreement']];
      gv.forEach((g, i) => {
        const p = S.pw(0, g[1], 0.5);
        E.check(c, 140, 320 + i * 80, 20, C.mint, p, p);
        E.txt(c, g[0], 180, 320 + i * 80, { size: 28, w: 700, a: p });
      });
      const pd = S.p(1, 0.6);
      E.panel(c, 990, 215, 840, 470, { tint: C.red, a: pd * (k >= 1 && k <= 2 ? 1 : 0.7), r: 20 });
      E.txt(c, "DOESN'T GIVE", 1020, 255, { size: 21, w: 800, col: C.red, ls: 3, a: pd });
      const dn = [[1, 'privacy: it\'s pseudonymous', 'privacy'], [2, 'truth of what goes in', 'truth'], [2, 'recovery of lost keys', 'lost keys']];
      dn.forEach((d, i) => {
        const p = S.pw(d[0], d[2], 0.5);
        E.cross(c, 1040, 320 + i * 80, 18, C.red, p, p);
        E.txt(c, d[1], 1080, 320 + i * 80, { size: 28, w: 700, a: p });
      });
      // linked addresses graph
      const pl = S.pw(1, 'pseudonymous', 0.6);
      if (pl > 0) {
        const pts = [[1100, 590], [1260, 560], [1420, 610], [1580, 570], [1740, 600]];
        for (let i = 0; i < pts.length - 1; i++) E.arrow(c, [pts[i], pts[i + 1]], clamp(pl * 1.5 - i * 0.2), { col: C.red, lw: 2, a: 0.7, head: 8 });
        pts.forEach((p, i) => cell(c, p[0] - 60, p[1] - 20, 120, 40, i === 4 ? 'exchange' : hexStr(4, 80 + i), i === 4 ? C.gold : C.red, pl, { size: 15 }));
      }
      const p3 = S.p(3, 0.6, 0, back);
      card(c, 960, 790, 1600, 140, 'ONE OPERATOR ANYWAY?', 'a signed Merkle-tree log (like Certificate Transparency) is far cheaper', C.gold, p3, { emoji: '📜', size: 27, glow: k === 3 });
    },
  };

  // ================================================================ WHERE YOU'LL MEET IT
  SC.meet = {
    head: "Where you'll {meet it}",
    draw(c, S) {
      const items = [
        ['👛', 'WALLET INTEGRATIONS', 'xpub on the server, signing keys in hardware or threshold', 'check every hash against test vectors', C.cyan],
        ['📜', '"BLOCKCHAIN" PROPOSALS', 'who must be stopped from rewriting what?', 'often a signed append-only log is enough', C.gold],
        ['🔐', 'KEY-CUSTODY REVIEWS', 'seed backups, multisig', 'nonces from a well-tested library', C.pink],
      ];
      const k = cur(S, 3);
      items.forEach((it, i) => {
        const p = S.p(i, 0.6, 0, back);
        card(c, 960, 320 + i * 225, 1500, 200, it[1], it[2], it[4], p, { emoji: it[0], line2: it[3], size: 30, ks: 21, size2: 23, glow: k === i, dim: k === i ? 1 : 0.7 });
      });
    },
  };

  // ================================================================ RECAP
  SC.recap = {
    head: '{Recap}',
    draw(c, S) {
      const t = S.t;
      chainBg(c, t, 0.25);
      const items = [
        ['🔗', 'History', 'hash links + Merkle roots = tamper evidence; work makes rewriting costly', C.orange, 0, 'Hash links'],
        ['✍️', 'Spending', 'signatures spend coins; addresses hash public keys; Keccak ≠ SHA-3', C.gold, 1, 'Signatures'],
        ['🌱', 'Keys', 'BIP39 + BIP32 grow every key from one seed: guard it', C.pink, 2, 'one seed'],
      ];
      items.forEach((it, i) => {
        const p = back(clamp((t - S.w(it[4], it[5]) - 0.1) / 0.6));
        if (p <= 0) return;
        const y = 240 + i * 200;
        c.save(); c.translate(960, y + 75); c.scale(0.85 + 0.15 * p, 0.85 + 0.15 * p);
        E.panel(c, -840, -80, 1680, 160, { tint: it[3], glow: it[3], glowA: 0.5, a: clamp(p), r: 22 });
        E.emoji(c, it[0], -760, 0, 56, clamp(p));
        E.txt(c, it[1], -680, -26, { size: 23, w: 800, col: it[3], ls: 3, a: clamp(p) });
        E.txt(c, it[2], -680, 22, { size: 29, w: 700, a: clamp(p) });
        c.restore();
      });
    },
  };
})();
