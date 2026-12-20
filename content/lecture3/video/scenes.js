/* Lecture 3 video scenes (Hash Functions). Registered with LV.def(3); see tools/video/README.md. */
/* Part A: title, fingerprint, avalanche, the three properties, the birthday paradox and bound. */
(function () {
  'use strict';
  const SC = window.LV.def(3);
  const E = window.ENGINE;
  const { C, clamp, lerp, ease, rnd, rgba, mixc } = E;
  const PAL = [C.cyan, C.pink, C.orange, C.violet, C.mint, C.gold];
  const HEX = '0123456789abcdef';

  const H_hello = '2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824';
  const H_Hello = '185f8db32271fe25f561a6fc938b2e264306ec304eda518007d1764826381969';
  const bits = h => h.split('').flatMap(ch => { const v = parseInt(ch, 16); return [8, 4, 2, 1].map(m => (v & m ? 1 : 0)); });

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
      hexRain(c, t, { n: 90, x0: 60, x1: E.W - 60, y0: 120, y1: 1000, a: S.at(0, 1.2) });
      const pk = S.at(0.15, 0.8);
      E.txt(c, 'CRYPTOGRAPHY FOR PROGRAMMERS  ·  LECTURE 3', E.W / 2, 238 - (1 - pk) * 10, { size: 24, w: 700, al: 'center', col: C.cyan, ls: 6, a: pk });
      const title = 'Hash Functions';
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
      E.txt(c, 'fixed-size fingerprints for any data', E.W / 2, 478 + (1 - ps) * 10, { size: 36, w: 500, al: 'center', col: C.dim, a: ps, ls: 1 });

      const items = [
        ['🌿', 'Git commit', 'ce013625030b…', 'Git commit', C.cyan],
        ['🐳', 'Docker image', 'sha256:2cf24dba…', 'Docker image', C.violet],
        ['📦', 'Installer', 'e3b0c44298fc…', 'downloaded installer', C.pink],
      ];
      const tHash = S.w(0, 'That string is a hash');
      items.forEach((it, i) => {
        const p = ease.back(clamp((t - S.w(0, it[3])) / 0.55));
        if (p <= 0) return;
        const bx = 420 + i * 540, by = 660;
        const glow = clamp((t - tHash - i * 0.15) / 0.5);
        c.save();
        c.translate(bx, by);
        c.scale(0.7 + 0.3 * p, 0.7 + 0.3 * p);
        E.panel(c, -230, -80, 460, 160, { tint: it[4], glow: it[4], glowA: 0.3 + 0.7 * glow, a: clamp(p), r: 22 });
        E.emoji(c, it[0], -160, -18, 56, clamp(p));
        E.txt(c, it[1], -110, -30, { size: 28, w: 700, a: clamp(p) });
        E.txt(c, it[2], -110, 14, { size: 24, w: 600, col: mixc(C.dim, it[4], glow), mono: true, a: clamp(p) });
        c.restore();
      });
      const pt = S.pw(0, 'That string is a hash', 0.7);
      E.txt(c, 'each name is a hash of the content', E.W / 2, 820, { size: 28, w: 600, al: 'center', col: C.ink, a: pt });
    },
  };

  // ================================================================ FINGERPRINT
  SC.fingerprint = {
    head: 'Any input in, a {fixed-size} digest out',
    draw(c, S) {
      const t = S.t;
      const ins = [
        { label: '""', sub: '0 bytes', h: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855', box: 40 },
        { label: '"hi"', sub: '2 bytes', h: '8f434346648f6b96df89dda901c5176b10a6d83961dd3c1ac88b59b2dc327aa4', box: 56 },
        { label: '"The quick brown fox…"', sub: '43 bytes', h: 'd7a8fbb307d7809469ca9abcb0082e4f8d5651e46d3cdb762d02d0bf37c9e592', box: 72 },
      ];
      const fx = 760, fy = 470;
      const dim3 = 1 - 0.75 * S.p(3, 0.6);
      const a0 = S.at(0, 0.6);
      // hash box
      E.panel(c, fx - 120, fy - 110, 240, 220, { tint: S.col, glow: S.col, glowA: 0.6, a: a0, r: 26 });
      E.gear(c, fx, fy - 18, 50, t * 1.6, S.col, a0);
      E.txt(c, 'SHA-256', fx, fy + 70, { size: 28, w: 800, al: 'center', col: S.col, a: a0 });
      ins.forEach((it, i) => {
        const y = 310 + i * 160;
        const ts = 0.4 + i * 0.9;
        const p = ease.out(clamp((t - ts) / 0.6));
        if (p <= 0) return;
        E.panel(c, 110, y - 52, 400, 104, { a: p * dim3, r: 16, tint: C.blue });
        E.txt(c, it.label, 140, y - 12, { size: 26, w: 700, mono: true, a: p * dim3 });
        E.txt(c, it.sub, 140, y + 24, { size: 20, w: 600, col: C.dim, a: p * dim3 });
        // flow in
        const q = clamp((t - ts - 0.4) / 0.7);
        E.arrow(c, E.bez(510, y, fx - 124, fy, 30), q, { col: C.blue, lw: 2.5, a: p * 0.8 * dim3 });
        // digest out, revealed char by char
        const qr = clamp((t - ts - 1.1) / 0.9);
        const yo = 310 + i * 160;
        if (qr > 0) {
          E.arrow(c, E.bez(fx + 124, fy, 1000, yo, 30), clamp(qr * 2), { col: S.col, lw: 2.5, a: 0.8 * dim3 });
          E.panel(c, 1010, yo - 36, 810, 72, { a: clamp(qr * 2) * dim3, r: 14, tint: S.col });
          const shown = Math.floor(qr * 64);
          E.txt(c, it.h.slice(0, shown), 1032, yo, { size: 19, w: 600, mono: true, col: C.ink, a: dim3 });
        }
      });
      // ruler: 256 bits = 32 bytes = 64 hex (beat 1)
      const pr = S.p(1, 0.7);
      if (pr > 0) {
        const x0 = 1032, x1 = 1032 + E.measure(c, 'a'.repeat(64), 19, 600, true);
        const ry = 790;
        E.arrow(c, [[x0, ry], [lerp(x0, x1, pr), ry]], 1, { col: C.gold, lw: 3, head: 0, a: dim3 });
        c.save(); c.globalAlpha *= dim3; c.fillStyle = C.gold; c.fillRect(x0 - 1, ry - 10, 3, 20); c.fillRect(x1 - 1, ry - 10, 3, 20 * pr); c.restore();
        E.txt(c, '256 bits  =  32 bytes  =  64 hex characters', (x0 + x1) / 2, ry + 36, { size: 24, w: 700, al: 'center', col: C.gold, a: pr * dim3 });
      }
      // beat 2: deterministic, public, no key
      const pd = S.pw(2, 'deterministic', 0.6, 0, ease.back);
      E.chip(c, 330, 800, 'deterministic', { col: C.cyan, size: 22, a: clamp(pd) * dim3, s: 0.6 + 0.4 * pd });
      const pn = S.pw(2, 'no key', 0.6, 0, ease.back);
      E.chip(c, 560, 800, 'no key', { col: C.cyan, size: 22, a: clamp(pn) * dim3, s: 0.6 + 0.4 * pn });
      E.emoji(c, '🔓', fx, fy - 160, 44, clamp(pn) * dim3);
      // beat 3: one-way
      const po = S.p(3, 0.7);
      if (po > 0) {
        E.panel(c, 560, 360, 800, 260, { a: po, r: 24, fill: 'rgba(10,13,18,0.88)', tint: S.col, glow: S.col, glowA: 0.6 });
        E.arrow(c, [[640, 440], [1280, 440]], po, { col: C.mint, lw: 5, a: po, glow: 12 });
        E.txt(c, 'easy: input → digest', 960, 404, { size: 26, w: 700, al: 'center', col: C.mint, a: po });
        const pb = S.pw(3, 'infeasible backwards', 0.6);
        E.arrow(c, [[1280, 540], [640, 540]], pb, { col: C.red, lw: 5, a: pb, dash: [14, 10] });
        E.cross(c, 960, 540, 34, C.red, pb, pb);
        E.txt(c, 'infeasible: digest → input', 960, 590, { size: 26, w: 700, al: 'center', col: C.red, a: pb });
        const pf = S.pw(3, 'fingerprint', 0.6, 0, ease.back);
        E.chip(c, 960, 680, 'a fingerprint, not a container', { col: S.col, size: 26, a: clamp(pf), s: 0.6 + 0.4 * pf });
      }
    },
  };

  // ================================================================ AVALANCHE
  SC.avalanche = {
    head: 'One bit in, {half the bits} out',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      // the two inputs with their first byte in binary
      const rows = [['"Hello"', 'H = 0x48', '01001000', C.cyan, 270], ['"hello"', 'h = 0x68', '01101000', C.pink, 360]];
      const pbit = S.pw(0, 'single bit', 0.6);
      rows.forEach((r, i) => {
        const p = S.at(0.2 + i * 0.3, 0.6);
        E.txt(c, r[0], 150, r[4], { size: 40, w: 800, mono: true, col: r[3], a: p });
        E.txt(c, r[1], 420, r[4], { size: 26, w: 600, mono: true, col: C.dim, a: p });
        const bx = 660;
        for (let k = 0; k < 8; k++) {
          const diff = k === 2;
          const x = bx + k * 48;
          E.panel(c, x - 20, r[4] - 24, 40, 48, { a: p, r: 8, tint: diff ? C.gold : null, glow: diff ? C.gold : null, glowA: pbit, fill: diff ? rgba(C.gold, 0.18 * pbit) : null });
          E.txt(c, r[2][k], x, r[4], { size: 28, w: 700, mono: true, al: 'center', col: diff ? mixc(C.ink, C.gold, pbit) : C.ink, a: p });
        }
      });
      E.txt(c, '↑ the only difference', 756, 410, { size: 22, w: 700, al: 'center', col: C.gold, a: pbit });

      // three 16x16 grids: digest(Hello), digest(hello), XOR
      const bA = bits(H_Hello), bB = bits(H_hello);
      const cell = 19, gw = cell * 16;
      const gy = 450;
      const gx = [190, 800, 1410];
      const p1 = S.p(1, 0.6);
      const sweep = clamp((t - S.b(1) - 0.3) / 3.2);
      const shownN = Math.floor(sweep * 256);
      let diffCount = 0;
      const labels = ['SHA-256("Hello")', 'SHA-256("hello")', 'bits that differ'];
      const cols = [C.cyan, C.pink, C.gold];
      for (let g = 0; g < 3; g++) {
        if (p1 <= 0) break;
        E.panel(c, gx[g] - 16, gy - 16, gw + 32, gw + 32, { a: p1, r: 14, tint: cols[g] });
        E.txt(c, labels[g], gx[g] + gw / 2, gy + gw + 44, { size: 22, w: 700, mono: g < 2, al: 'center', col: cols[g], a: p1 });
      }
      if (p1 > 0) {
        c.save();
        c.globalAlpha *= p1;
        for (let i = 0; i < 256; i++) {
          const x = (i % 16) * cell, y = Math.floor(i / 16) * cell;
          c.fillStyle = bA[i] ? rgba(C.cyan, 0.85) : 'rgba(231,229,224,0.06)';
          c.fillRect(gx[0] + x + 2, gy + y + 2, cell - 4, cell - 4);
          c.fillStyle = bB[i] ? rgba(C.pink, 0.85) : 'rgba(231,229,224,0.06)';
          c.fillRect(gx[1] + x + 2, gy + y + 2, cell - 4, cell - 4);
          const d = bA[i] !== bB[i];
          if (i < shownN && d) diffCount++;
          c.fillStyle = i < shownN ? (d ? C.gold : 'rgba(231,229,224,0.05)') : 'rgba(231,229,224,0.02)';
          c.fillRect(gx[2] + x + 2, gy + y + 2, cell - 4, cell - 4);
        }
        c.restore();
        E.txt(c, 'XOR', (gx[1] + gw + gx[2]) / 2, gy + gw / 2, { size: 26, w: 800, al: 'center', col: C.faint, a: p1 });
        E.txt(c, 'vs', (gx[0] + gw + gx[1]) / 2, gy + gw / 2, { size: 26, w: 800, al: 'center', col: C.faint, a: p1 });
      }
      const pc = S.p(1, 0.5, 0.3);
      E.txt(c, diffCount + ' / 256 bits flipped', 1160, 315, { size: 34, w: 800, col: C.gold, a: pc * (1 - 0.5 * S.p(2, 0.5)), glow: 12 });
      // takeaway
      const pk = S.p(2, 0.7, 0, ease.back);
      E.chip(c, E.W / 2, 870, 'similar inputs → unrelated digests', { col: S.col, size: 28, a: clamp(pk), s: 0.6 + 0.4 * pk });
    },
  };

  // ================================================================ THREE PROPERTIES
  SC.resist = {
    head: 'Three things an attacker {can\'t} do',
    draw(c, S) {
      const t = S.t;
      const intro = S.at(0, 0.6) * (1 - S.p(1, 0.5));
      E.txt(c, 'a good hash makes three promises', E.W / 2, 520, { size: 40, w: 800, al: 'center', col: S.col, a: intro, glow: 12 });
      E.txt(c, 'each one names something an attacker can\'t do', E.W / 2, 580, { size: 26, w: 600, al: 'center', col: C.dim, a: intro });
      const cards = [
        { n: 'PREIMAGE', tag: '"you can\'t go back"', col: C.cyan, k: 1, given: [['digest', '2cf24dba…']], find: ['any input'], note: 'a log shows only the digest: nobody can work out an input that hashes to it' },
        { n: 'SECOND PREIMAGE', tag: '"you can\'t forge a twin"', col: C.orange, k: 2, given: [['input', 'installer.dmg']], find: ['a different input'], note: 'nobody can build a different installer with the real one\'s checksum' },
        { n: 'COLLISION', tag: '"no matching pair"', col: C.pink, k: 3, given: [], find: ['input 1', 'input 2'], note: 'nobody can write a fair and an unfair contract with one digest' },
      ];
      const cur = t >= S.b(3) ? 3 : t >= S.b(2) ? 2 : 1;
      cards.forEach((cd, i) => {
        const p = S.p(cd.k, 0.7);
        if (p <= 0) return;
        const x = 110 + i * 580, y = 230, w = 540, h = 600;
        const focus = cd.k === cur;
        const a = p * (focus ? 1 : 0.5);
        E.panel(c, x, y, w, h, { a, tint: cd.col, glow: cd.col, glowA: focus ? 0.8 : 0.1, r: 22 });
        E.txt(c, cd.n, x + w / 2, y + 46, { size: 26, w: 800, al: 'center', col: cd.col, ls: 3, a });
        E.txt(c, cd.tag, x + w / 2, y + 90, { size: 24, w: 600, al: 'center', col: C.ink, a });
        E.txt(c, 'ATTACKER GETS', x + 40, y + 150, { size: 17, w: 800, col: C.faint, ls: 2, a });
        if (!cd.given.length) E.txt(c, 'nothing: picks both inputs', x + 40, y + 194, { size: 24, w: 600, col: C.dim, a });
        cd.given.forEach(g => E.chip(c, x + 40 + 160, y + 194, g[0] + ': ' + g[1], { col: cd.col, size: 22, mono: true, a, w: 320 }));
        E.txt(c, 'MUST FIND', x + 40, y + 262, { size: 17, w: 800, col: C.faint, ls: 2, a });
        cd.find.forEach((f, j) => {
          const fy = y + 310 + j * 64;
          E.chip(c, x + 40 + 165, fy, f + ': ?', { col: cd.col, size: 22, mono: true, a, hollow: true, w: 330 });
          const tick = Math.floor((t - S.b(cd.k)) * 8 + j * 3);
          E.txt(c, HEX[Math.abs(tick * 7) % 16] + HEX[Math.abs(tick * 13 + 5) % 16] + HEX[Math.abs(tick * 3 + 9) % 16] + '…', x + 390, fy, { size: 22, w: 600, mono: true, col: C.faint, a: a * 0.8 });
          E.cross(c, x + 490, fy, 14, C.red, 1, a * 0.7);
        });
        E.txt(c, 'EXAMPLE', x + 40, y + 460, { size: 17, w: 800, col: C.faint, ls: 2, a });
        E.para(c, cd.note, x + 40, y + 500, w - 80, { size: 22, w: 600, col: C.dim, a, lh: 1.3 });
      });
    },
  };

  // ================================================================ COLLISIONS EXIST, AND BREAK FIRST
  SC.exist = {
    head: 'Collisions {exist}; a good hash hides them',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const y = 400;
      E.panel(c, 110, 230, 1700, 330, { a: a0, r: 22, tint: S.col });
      for (let i = 0; i < 48; i++) {
        const x = 200 + (i % 12) * 46, yy = 300 + Math.floor(i / 12) * 46;
        E.dot(c, x, yy, 9, PAL[i % 6], a0 * 0.9, 8);
      }
      E.txt(c, 'endlessly many inputs', 453, 535, { size: 24, w: 600, al: 'center', col: C.dim, a: a0 });
      const by = (k) => 268 + k * 46;
      for (let s = 0; s < 6; s++) E.panel(c, 1380, by(s) - 18, 120, 36, { a: a0, r: 8, tint: S.col });
      E.txt(c, 'only 2^256 digests', 1440, 535, { size: 24, w: 600, al: 'center', col: C.dim, a: a0 });
      const q = clamp((t - 0.8) / 2.0);
      for (let i = 0; i < 48; i++) {
        if (i % 12 < 9) continue;
        const fromX = 200 + (i % 12) * 46, fromY = 300 + Math.floor(i / 12) * 46;
        const s = (i * 5) % 6;
        E.arrow(c, [[fromX + 12, fromY], [1376, by(s)]], clamp(q * 1.6 - (i % 12 - 9) * 0.15), { col: rgba(PAL[i % 6], 0.6), lw: 2, a: a0, head: 0 });
      }
      E.txt(c, 'some inputs', 1530, 360, { size: 24, w: 700, col: C.gold, a: a0 * clamp(q * 2 - 1) });
      E.txt(c, 'must share one', 1530, 394, { size: 24, w: 700, col: C.gold, a: a0 * clamp(q * 2 - 1) });
      const pc = S.pw(1, 'infeasible to find', 0.6, 0, ease.back);
      E.chip(c, 960, 600, 'they exist, but nobody can find one', { col: C.gold, size: 26, a: clamp(pc) * (1 - 0.5 * S.p(2, 0.5)), s: 0.6 + 0.4 * pc });
      // beat 2: the cost ladder
      const p2 = S.p(2, 0.6);
      if (p2 <= 0) return;
      const rows = [['preimage', 'given a digest', '≈ 2^n', 1, C.cyan], ['second preimage', 'given an input', '≈ 2^n', 1, C.orange], ['collision', 'picks both inputs', '≈ 2^(n/2)', 0.5, C.pink]];
      rows.forEach((r, i) => {
        const yy = 680 + i * 70;
        const p = ease.out(clamp((t - S.b(2) - i * 0.3) / 0.5));
        E.txt(c, r[0], 130, yy, { size: 26, w: 800, col: r[4], a: p });
        E.txt(c, r[1], 400, yy, { size: 22, w: 600, col: C.dim, a: p });
        const bw = 760 * r[3] * p;
        c.save(); c.globalAlpha *= p; c.fillStyle = rgba(r[4], 0.5); c.fillRect(660, yy - 18, bw, 36); c.restore();
        E.txt(c, r[2], 660 + bw + 20, yy, { size: 26, w: 800, mono: true, col: C.ink, a: p });
      });
      const pb = S.pw(2, 'breaks first', 0.6, 0.6, ease.back);
      E.chip(c, 1640, 820, 'breaks first', { col: C.red, size: 26, a: clamp(pb), s: 0.6 + 0.4 * pb });
    },
  };

  // ================================================================ BIRTHDAY
  SC.birthday = {
    head: '23 people, a {50%} chance of a shared birthday',
    draw(c, S) {
      const t = S.t;
      const N = 23, cx = 520, cy = 530, R = 260;
      const a0 = S.at(0, 0.6);
      const pts = [];
      for (let i = 0; i < N; i++) {
        const ang = -Math.PI / 2 + (i / N) * Math.PI * 2;
        pts.push([cx + Math.cos(ang) * R, cy + Math.sin(ang) * R]);
      }
      const match = [4, 15];
      // beat 1: person 1's 22 lines, then person 2's 21; beat 2: all 253 pairs
      const pairs = [];
      for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) pairs.push([i, j]);
      const p1 = clamp((t - S.w(1, 'Person one') - 0.2) / 1.4);
      const p2 = clamp((t - S.w(1, 'person two') - 0.2) / 1.4);
      const pAll = clamp((t - S.b(2) - 0.2) / 2.2);
      let nShown;
      if (t < S.b(2)) nShown = Math.floor(p1 * 22) + (p2 > 0 ? Math.floor(p2 * 21) : 0);
      else nShown = Math.floor(43 + pAll * (pairs.length - 43));
      const dimLines = 1 - 0.6 * S.p(3, 0.6);
      c.save();
      c.lineWidth = 1.2;
      for (let k = 0; k < nShown; k++) {
        const [i, j] = pairs[k];
        const col = i === 0 ? C.cyan : i === 1 ? C.pink : PAL[k % 6];
        c.strokeStyle = rgba(col, (i < 2 && t < S.b(2) ? 0.7 : 0.28) * dimLines);
        c.beginPath(); c.moveTo(pts[i][0], pts[i][1]); c.lineTo(pts[j][0], pts[j][1]); c.stroke();
      }
      c.restore();
      const pm = S.p(3, 0.7);
      if (pm > 0) E.arrow(c, [pts[match[0]], pts[match[1]]], pm, { col: C.gold, lw: 4, head: 0, glow: 16 });
      pts.forEach((p, i) => {
        const pp = ease.back(clamp((t - 0.2 - i * 0.06) / 0.5));
        const hot = match.includes(i) && pm > 0;
        const col = hot ? C.gold : (i === 0 && t < S.b(2) && p1 > 0) ? C.cyan : (i === 1 && t < S.b(2) && p2 > 0) ? C.pink : PAL[i % 6];
        E.dot(c, p[0], p[1], 14 * pp, col, a0, 12);
      });
      E.txt(c, 'person 1', pts[0][0], pts[0][1] - 32, { size: 20, w: 700, al: 'center', col: C.cyan, a: S.pw(1, 'Person one', 0.5) * (1 - S.p(2, 0.5)) });
      E.txt(c, 'person 2', pts[1][0] + 24, pts[1][1] - 14, { size: 20, w: 700, col: C.pink, a: S.pw(1, 'person two', 0.5) * (1 - S.p(2, 0.5)) });
      E.txt(c, 'Mar 14', pts[match[0]][0] + 24, pts[match[0]][1] - 18, { size: 22, w: 700, col: C.gold, a: pm, mono: true });
      E.txt(c, 'Mar 14', pts[match[1]][0] - 24, pts[match[1]][1] + 26, { size: 22, w: 700, al: 'right', col: C.gold, a: pm, mono: true });
      const pn = S.p(1, 0.5) * dimLines;
      E.txt(c, String(nShown), cx, cy - 16, { size: 64, w: 800, al: 'center', col: C.ink, a: pn, glow: 14 });
      E.txt(c, 'pairs', cx, cy + 34, { size: 24, w: 600, al: 'center', col: C.dim, a: pn });

      // right side: the sum (beats 1-2), then the curve (beat 3)
      const X = 1000;
      const pq = S.at(0.3, 0.6) * (1 - S.p(1, 0.5));
      if (pq > 0) {
        E.para(c, 'How many people before two probably share a birthday?', X, 380, 780, { size: 40, w: 800, col: C.ink, a: pq, lh: 1.25 });
        const p23 = S.pw(0, 'Just 23', 0.6, 0, ease.back);
        E.txt(c, '23', X + 390, 620, { size: 120, w: 800, al: 'center', col: S.col, a: pq * clamp(p23), glow: 24 });
        E.txt(c, 'with 365 possible days', X + 390, 710, { size: 24, w: 600, al: 'center', col: C.dim, a: pq * clamp(p23) });
      }
      const ps = S.p(1, 0.6) * (1 - S.p(3, 0.6));
      if (ps > 0) {
        E.panel(c, X - 40, 250, 860, 560, { a: ps, r: 20, tint: S.col });
        E.txt(c, 'COUNT PAIRS, NOT PEOPLE', X, 300, { size: 22, w: 800, col: S.col, ls: 2, a: ps });
        const lines = [['person 1 pairs with', '22 others', 'Person one', 1], ['person 2 pairs with', '21 more', 'person two', 1], ['person 3 pairs with', '20 more', 'and so on', 1], ['…', '', 'and so on', 1]];
        lines.forEach((l, i) => {
          const p = S.pw(1, l[2], 0.5, i === 3 ? 0.4 : (i === 2 ? 0.1 : 0));
          E.txt(c, l[0], X, 370 + i * 54, { size: 26, w: 600, col: C.ink, a: ps * p });
          E.txt(c, l[1], X + 340, 370 + i * 54, { size: 26, w: 800, mono: true, col: C.gold, a: ps * p });
        });
        const pf = S.pw(2, '23 times 22', 0.6);
        E.txt(c, '22 + 21 + … + 1', X, 620, { size: 28, w: 700, mono: true, col: C.ink, a: ps * pf });
        E.txt(c, '= 23 × 22 / 2 = 253', X, 670, { size: 34, w: 800, mono: true, col: S.col, a: ps * pf, glow: 10 });
        E.txt(c, 'each pair: a 1 in 365 chance', X, 740, { size: 26, w: 600, col: C.dim, a: ps * S.pw(2, '1 in 365', 0.6) });
      }
      const pc = S.p(3, 0.7);
      if (pc > 0) {
        const X0 = 1040, Y0 = 760, Wc = 720, Hc = 440, M = 60;
        E.panel(c, X0 - 70, Y0 - Hc - 50, Wc + 120, Hc + 120, { a: pc, r: 20 });
        E.txt(c, 'P(two share a birthday)', X0, Y0 - Hc - 14, { size: 22, w: 700, col: C.dim, a: pc });
        c.save(); c.globalAlpha *= pc; c.strokeStyle = 'rgba(231,229,224,0.25)'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(X0, Y0 - Hc); c.lineTo(X0, Y0); c.lineTo(X0 + Wc, Y0); c.stroke(); c.restore();
        [0, 0.5, 1].forEach(v => E.txt(c, Math.round(v * 100) + '%', X0 - 12, Y0 - v * Hc, { size: 18, w: 600, al: 'right', col: C.faint, a: pc }));
        [0, 23, 40, 60].forEach(n => E.txt(c, String(n), X0 + (n / M) * Wc, Y0 + 24, { size: 18, w: 600, al: 'center', col: C.faint, a: pc }));
        E.txt(c, 'people', X0 + Wc, Y0 + 52, { size: 18, w: 600, al: 'right', col: C.faint, a: pc });
        const prob = n => { let q = 1; for (let k = 0; k < n; k++) q *= (365 - k) / 365; return 1 - q; };
        const draw = clamp((t - S.b(3) - 0.2) / 2.0);
        const pathPts = [];
        for (let n = 0; n <= M * draw; n++) pathPts.push([X0 + (n / M) * Wc, Y0 - prob(n) * Hc]);
        if (pathPts.length > 1) E.arrow(c, pathPts, 1, { col: S.col, lw: 4, head: 0, glow: 12, a: pc });
        const p23 = clamp((draw - 23 / M) * 6);
        const x23 = X0 + (23 / M) * Wc, y23 = Y0 - prob(23) * Hc;
        if (p23 > 0) {
          E.arrow(c, [[x23, Y0], [x23, y23]], 1, { col: C.gold, lw: 2, head: 0, dash: [6, 6], a: p23 });
          E.dot(c, x23, y23, 9, C.gold, p23, 16);
          E.txt(c, '23 people → 50.7%', x23 + 20, y23 + 30, { size: 24, w: 800, col: C.gold, a: p23 });
        }
      }
      const pk = S.pw(3, 'every new digest', 0.7, 0, ease.back);
      E.chip(c, E.W / 2, 870, 'every new digest vs every old one', { col: S.col, size: 26, a: clamp(pk), s: 0.6 + 0.4 * pk });
    },
  };

  // ================================================================ BOUND
  SC.bound = {
    head: 'Collisions cost {2^(n/2)}, not 2^n',
    draw(c, S) {
      const cards = [
        ['PREIMAGE', '≈ 2^n guesses', 'hit one specific digest', C.cyan, 0],
        ['COLLISION', '≈ 2^(n/2) inputs', 'any two digests match', C.gold, 1],
      ];
      cards.forEach((cd, i) => {
        const p = S.p(cd[4], 0.7);
        if (p <= 0) return;
        const x = 110, y = 230 + i * 170;
        E.panel(c, x, y, 780, 150, { a: p, tint: cd[3], glow: cd[3], glowA: 0.5, r: 20 });
        E.txt(c, cd[0], x + 36, y + 44, { size: 22, w: 800, col: cd[3], ls: 3, a: p });
        E.txt(c, cd[1], x + 36, y + 100, { size: 46, w: 800, col: C.ink, a: p, glow: 10 });
        E.txt(c, cd[2], x + 744, y + 100, { size: 22, w: 600, al: 'right', col: C.dim, a: p });
      });
      // the counting, step by step (beat 1)
      const X = 990, Y = 230;
      const pp = S.p(1, 0.6);
      if (pp > 0) {
        E.panel(c, X, Y, 830, 320, { a: pp, r: 22, tint: C.gold });
        E.txt(c, 'WHY THE SQUARE ROOT', X + 40, Y + 46, { size: 20, w: 800, col: C.gold, ls: 2, a: pp });
        const steps = [['k digests  →  about k²/2 pairs', 'K digests'], ['each pair matches with chance 1 / 2^n', 'pairs'], ['at k = 2^(n/2): about half a match expected', 'so a match'], ['so collisions turn up near 2^(n/2)', 'two to the n over two']];
        steps.forEach((s, i) => {
          const p = S.pw(1, s[1], 0.5, i === 1 ? 0.6 : 0);
          E.txt(c, s[0], X + 40, Y + 110 + i * 54, { size: i === 3 ? 30 : 26, w: i === 3 ? 800 : 600, mono: i === 3, col: i === 3 ? C.gold : C.ink, a: pp * p });
        });
      }
      // table of real sizes (beat 2)
      const pt = S.p(2, 0.7);
      const hl256 = S.pw(2, 'two to the 128', 0.5);
      const rows = [
        { cells: ['MD5', '128', '2^128', '2^64'] },
        { cells: ['SHA-1', '160', '2^160', '2^80'] },
        { cells: ['SHA-256', '256', '2^256', '2^128'], hl: C.mint, hlA: 0.22 * hl256, glow: 0 },
      ];
      E.panel(c, 110, 590, 1710, 280, { a: pt, r: 20 });
      E.table(c, 400, 608, [{ w: 300 }, { w: 200, al: 'right' }, { w: 300, al: 'right' }, { w: 300, al: 'right' }], rows, { header: ['HASH', 'BITS', 'PREIMAGE', 'COLLISION'], rh: 58, size: 28, mono: true, a: pt });
      E.txt(c, '(generic costs, if the hash has no flaws)', 960, 852, { size: 20, w: 600, al: 'center', col: C.faint, a: pt });
    },
  };

  // ================================================================ TRUNCATION
  SC.truncate = {
    head: 'Short IDs {collide} early',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const full = H_hello;
      const X = 160, Y = 280;
      E.txt(c, 'SHA-256("hello")', X, Y - 40, { size: 22, w: 700, mono: true, col: C.dim, a: a0 });
      const cut = ease.inOut(clamp((t - S.w(0, 'first 8 hex') - 0.2) / 0.8));
      E.txt(c, full.slice(0, 8), X, Y, { size: 34, w: 800, mono: true, col: C.gold, a: a0, glow: 10 * cut });
      const w8 = E.measure(c, full.slice(0, 8), 34, 800, true);
      E.txt(c, full.slice(8), X + w8 + cut * 30, Y, { size: 34, w: 600, mono: true, col: C.faint, a: a0 * (1 - 0.8 * cut) });
      E.emoji(c, '✂️', X + w8 + 14, Y + 52, 40, a0 * cut);
      // beat 1: 8 hex = 32 bits
      const pb = S.p(1, 0.6);
      if (pb > 0) {
        for (let i = 0; i < 8; i++) {
          const x = X + i * 120;
          const p = ease.out(clamp((t - S.b(1) - i * 0.12) / 0.4));
          E.panel(c, x, 380, 104, 76, { a: pb * p, r: 10, tint: C.gold });
          E.txt(c, full[i], x + 52, 404, { size: 28, w: 800, mono: true, al: 'center', col: C.gold, a: pb * p });
          E.txt(c, '4 bits', x + 52, 438, { size: 17, w: 600, al: 'center', col: C.dim, a: pb * p });
        }
        const pq = S.pw(1, 'that\'s 32 bits', 0.6);
        E.txt(c, '8 × 4 = 32 bits', X + 1000, 404, { size: 34, w: 800, mono: true, col: C.ink, a: pb * pq });
        E.txt(c, '2^32 ≈ 4.3 billion IDs', X + 1000, 448, { size: 26, w: 600, mono: true, col: C.dim, a: pb * S.pw(1, '4.3 billion', 0.6) });
      }
      // beat 2: the square root
      const pr = S.p(2, 0.6);
      if (pr > 0) {
        E.panel(c, 110, 500, 1000, 330, { a: pr, r: 22, tint: S.col });
        const st = [['√(2^32) = 2^16 = 65,536', 'square root'], ['× 1.18 for a 50% chance', 'Times 1.18'], ['≈ 77,000 IDs', 'about 77 thousand']];
        st.forEach((s, i) => {
          const p = S.pw(2, s[1], 0.5);
          E.txt(c, s[0], 160, 565 + i * 78, { size: i === 2 ? 44 : 32, w: 800, mono: true, col: i === 2 ? C.gold : C.ink, a: pr * p, glow: i === 2 ? 14 : 0 });
        });
        E.txt(c, '1.18 ≈ √(2 ln 2): the factor for exactly even odds', 160, 795, { size: 19, w: 600, col: C.faint, a: pr * S.pw(2, 'even odds', 0.5) });
      }
      // counter (beats 2-3)
      const run = clamp((t - S.w(2, 'square root')) / Math.max(1, S.w(2, 'about 77 thousand') - S.w(2, 'square root') + 0.6));
      const n = Math.round(ease.out(run) * 77000);
      const pcnt = S.p(2, 0.6);
      E.panel(c, 1170, 500, 640, 330, { a: pcnt, r: 22, tint: C.pink, glow: C.pink, glowA: 0.4 * S.p(3, 0.5) });
      E.txt(c, n.toLocaleString('en-US'), 1490, 620, { size: 76, w: 800, al: 'center', col: run >= 1 ? C.gold : C.ink, a: pcnt, glow: 16 * run });
      E.txt(c, 'IDs stored', 1490, 685, { size: 24, w: 600, al: 'center', col: C.dim, a: pcnt });
      const pc = S.pw(3, 'two probably collide', 0.6, 0, ease.back);
      E.chip(c, 1490, 770, '50%: two IDs already match', { col: C.red, size: 24, a: clamp(pc), s: 0.6 + 0.4 * pc });
      const pk = S.pw(3, 'never use them', 0.6, 0, ease.back);
      E.chip(c, E.W / 2, 872, 'short IDs: fine for display, never as unique keys', { col: S.col, size: 24, a: clamp(pk), s: 0.6 + 0.4 * pk });
    },
  };
})();
/* Part B: broken and current hashes, what a hash is not, Java, Merkle trees, where you'll meet it, recap. */
(function () {
  'use strict';
  const SC = window.LV.def(3);
  const E = window.ENGINE;
  const { C, clamp, lerp, ease, rnd, rgba } = E;
  const PAL = [C.cyan, C.pink, C.orange, C.violet, C.mint, C.gold];
  const HEX = '0123456789abcdef';

  function stamp(c, x, y, label, col, p) {
    if (p <= 0) return;
    const s = lerp(1.8, 1, ease.out(clamp(p)));
    c.save();
    c.translate(x, y);
    c.rotate(-0.14);
    c.scale(s, s);
    c.globalAlpha *= clamp(p * 1.5);
    E.rr(c, -110, -30, 220, 60, 10);
    c.strokeStyle = col; c.lineWidth = 4; c.shadowColor = col; c.shadowBlur = 16; c.stroke();
    c.restore();
    c.save(); c.translate(x, y); c.rotate(-0.14); c.scale(s, s);
    E.txt(c, label, 0, 2, { size: 32, w: 800, al: 'center', col, ls: 4, a: clamp(p * 1.5) });
    c.restore();
  }

  // ================================================================ BROKEN AND CURRENT
  SC.broken = {
    head: 'MD5 and SHA-1 are {broken}',
    draw(c, S) {
      const t = S.t;
      const dimTop = 1 - 0.5 * S.p(3, 0.6);
      // beat 0: what "broken" means
      const pm = S.at(0, 0.6) * (1 - S.p(1, 0.5));
      if (pm > 0) {
        E.panel(c, 360, 320, 1200, 380, { a: pm, r: 24, tint: S.col, glow: S.col, glowA: 0.5 });
        E.txt(c, 'WHAT "BROKEN" MEANS', 960, 380, { size: 24, w: 800, al: 'center', col: S.col, ls: 3, a: pm });
        E.txt(c, 'an attack far cheaper than the generic cost', 960, 460, { size: 36, w: 800, al: 'center', col: C.ink, a: pm * S.pw(0, 'far cheaper', 0.5) });
        E.txt(c, 'collision: generic 2^(n/2)  →  real attack: far less', 960, 540, { size: 26, w: 600, mono: true, al: 'center', col: C.dim, a: pm * S.pw(0, 'generic cost', 0.5) });
        E.chip(c, 960, 630, 'MD5 and SHA-1: anyone can make collisions on purpose', { col: C.red, size: 24, a: pm * S.pw(0, 'finds collisions', 0.5) });
      }
      // MD5
      const p0 = S.p(1, 0.7);
      if (p0 > 0) {
        const x = 110, y = 230, a = p0 * dimTop;
        E.panel(c, x, y, 840, 300, { a, tint: C.red, r: 22 });
        E.txt(c, 'MD5', x + 40, y + 56, { size: 48, w: 800, col: C.ink, a });
        E.txt(c, '128-bit digest', x + 40, y + 104, { size: 22, w: 600, col: C.dim, a });
        E.txt(c, '⏱  collisions in seconds on a laptop', x + 40, y + 180, { size: 24, w: 600, col: C.ink, a: a * S.pw(1, 'collisions take seconds', 0.5) });
        E.txt(c, '📜  used to forge certificates', x + 40, y + 230, { size: 24, w: 600, col: C.ink, a: a * S.pw(1, 'forge certificates', 0.5) });
        stamp(c, x + 660, y + 80, 'BROKEN', C.red, S.p(1, 0.5, 0.6) * dimTop);
      }
      // SHA-1
      const p1 = S.p(2, 0.7);
      if (p1 > 0) {
        const x = 980, y = 230, a = p1 * dimTop;
        E.panel(c, x, y, 840, 300, { a, tint: C.red, r: 22 });
        E.txt(c, 'SHA-1', x + 40, y + 56, { size: 48, w: 800, col: C.ink, a });
        E.txt(c, '160-bit digest  ·  practical collision, 2017', x + 40, y + 104, { size: 22, w: 600, col: C.dim, a });
        const pd = S.pw(2, 'two different', 0.6, 0, ease.back);
        [0, 1].forEach(i => {
          const dx = x + 120 + i * 260;
          E.emoji(c, '📄', dx, y + 200, 70 * (0.6 + 0.4 * pd), a * clamp(pd));
          E.txt(c, i ? 'b.pdf' : 'a.pdf', dx, y + 260, { size: 20, w: 700, mono: true, al: 'center', col: C.dim, a: a * clamp(pd) });
        });
        E.txt(c, '≠', x + 250, y + 200, { size: 46, w: 800, al: 'center', col: C.faint, a: a * clamp(pd) });
        const pe = S.pw(2, 'one digest', 0.6);
        E.arrow(c, [[x + 460, y + 200], [x + 540, y + 200]], pe, { col: C.red, lw: 3, a });
        E.chip(c, x + 680, y + 200, 'same SHA-1', { col: C.red, size: 24, a: a * pe });
        stamp(c, x + 660, y + 80, 'BROKEN', C.red, S.p(2, 0.5, 0.6) * dimTop);
      }
      // current choices
      const good = [
        ['SHA-2', 'SHA-256 · SHA-512', 'the default (FIPS 180-4)', 'Use', C.mint],
        ['SHA-3', 'SHA3-256', 'a different internal design', 'different internal design', C.cyan],
        ['BLAKE2 / BLAKE3', 'fast in software', 'via a library in Java', 'Blake two', C.violet],
      ];
      good.forEach((g, i) => {
        const p = ease.back(clamp((t - S.w(3, g[3])) / 0.6));
        if (p <= 0) return;
        const x = 110 + i * 580, y = 580;
        c.save(); c.translate(x + 270, y + 140); c.scale(0.8 + 0.2 * p, 0.8 + 0.2 * p);
        E.panel(c, -270, -140, 540, 280, { a: clamp(p), tint: g[4], glow: g[4], glowA: 0.7, r: 22 });
        E.check(c, -210, -70, 40, g[4], clamp(p), clamp(p));
        E.txt(c, g[0], -170, -70, { size: 38, w: 800, col: g[4], a: clamp(p) });
        E.txt(c, g[1], -230, 10, { size: 26, w: 700, mono: true, a: clamp(p) });
        E.txt(c, g[2], -230, 70, { size: 22, w: 600, col: C.dim, a: clamp(p) });
        c.restore();
      });
    },
  };

  // ================================================================ JAVA
  SC.java = {
    head: 'Hashing in Java: {MessageDigest}',
    draw(c, S) {
      const t = S.t;
      const l1 = [
        'MessageDigest md = MessageDigest.getInstance("SHA-256");',
        'byte[] d = md.digest("hello".getBytes(StandardCharsets.UTF_8));',
        'String hex = HexFormat.of().formatHex(d);',
      ];
      const a1 = S.at(0, 0.6) * (1 - 0.45 * S.p(2, 0.6));
      const hl = {};
      if (t < S.b(1)) { hl[t > S.w(0, 'U T F eight') ? 1 : 0] = S.col; } else if (t < S.b(2)) hl[2] = S.col;
      const reveal = Math.floor(clamp((t - 0.3) / 3.2) * 200);
      E.codeCard(c, l1, 140, 220, 1640, { a: a1, size: 25, title: 'Sha256.java', hl, hlW: 1590, col: S.col, reveal });
      // output
      const po = S.pw(1, 'familiar hex string', 0.6);
      E.arrow(c, [[200, 440], [260, 440]], po, { col: C.mint, lw: 3, a: a1 });
      E.txt(c, '2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824', 280, 440, { size: 24, w: 600, mono: true, col: C.mint, a: po * a1 });
      const pb = S.pw(1, 'to-string', 0.6);
      E.cross(c, 230, 500, 26, C.red, pb, a1);
      E.txt(c, 'd.toString()  →  "[B@626b2d4a"', 280, 500, { size: 24, w: 600, mono: true, col: C.red, a: pb * a1 });
      E.txt(c, 'an object ID, different every run', 860, 500, { size: 20, w: 600, col: C.dim, a: S.pw(1, 'object I D', 0.6) * a1 });
      // beat 2: files and threads
      const l2 = [
        'try (InputStream in = new DigestInputStream(Files.newInputStream(path), md)) {',
        '    in.transferTo(OutputStream.nullOutputStream());',
        '}',
        'String fileHash = HexFormat.of().formatHex(md.digest());',
      ];
      const p2 = S.p(2, 0.6);
      const r2 = Math.floor(clamp((t - S.b(2)) / 2.4) * 240);
      E.codeCard(c, l2, 140, 570, 1640, { a: p2, size: 23, title: 'large files', col: S.col, reveal: r2, glow: true });
      const pt = S.pw(2, "isn't thread-safe", 0.6, 0, ease.back);
      E.chip(c, 960, 870, 'not thread-safe: one MessageDigest per use, not a shared static', { col: C.gold, size: 24, a: clamp(pt), s: 0.6 + 0.4 * pt });
    },
  };

  // ================================================================ WHAT A HASH IS NOT
  SC.isnot = {
    head: 'Four things a hash is {not}',
    draw(c, S) {
      const t = S.t;
      const late = S.p(3, 0.6);
      const back = 1 - late;
      // left: not encryption
      const pL = S.p(0, 0.6) * back;
      const X = 110, Y = 230;
      E.panel(c, X, Y, 820, 560, { a: pL, tint: C.orange, glow: C.orange, glowA: 0.4 * (1 - S.p(1, 0.6)), r: 22 });
      E.txt(c, 'NOT ENCRYPTION', X + 36, Y + 44, { size: 24, w: 800, col: C.orange, ls: 3, a: pL });
      E.txt(c, 'leaked: user_hash = ff8d9819fc0e…', X + 36, Y + 104, { size: 24, w: 700, mono: true, a: pL });
      E.txt(c, 'no key, nothing to decrypt; so just guess', X + 36, Y + 146, { size: 21, w: 600, col: C.dim, a: pL * S.pw(0, 'nothing decrypts', 0.5) });
      const guesses = [
        ['bob@example.com', '5ff860bf1190…'], ['carol@example.com', 'e0d47ca1bc1e…'], ['dave@example.com', '7b34211350ff…'],
        ['erin@example.com', '405340cd9ac9…'], ['alice@example.com', 'ff8d9819fc0e…'],
      ];
      const tg = S.w(0, 'hashing guesses');
      guesses.forEach((g, i) => {
        const p = ease.out(clamp((t - tg - i * 0.35) / 0.4));
        if (p <= 0) return;
        const hit = i === guesses.length - 1;
        const yy = Y + 210 + i * 62;
        E.table(c, X + 36, yy, [{ w: 380 }, { w: 300 }, { w: 60 }], [{ cells: [g[0], g[1], ''], hl: hit ? C.mint : null, hlA: 0.25, glow: 0, tc: C.ink, w: hit ? 800 : 600 }], { rh: 54, size: 22, mono: true, a: pL * p });
        if (hit) E.check(c, X + 720, yy + 27, 28, C.mint, p, pL);
        else E.cross(c, X + 720, yy + 27, 18, C.faint, p, pL * 0.7);
      });
      // right: not tamper-proof
      const pR = S.p(1, 0.6) * back;
      const RX = 990, RY = 230;
      if (pR > 0) {
        E.panel(c, RX, RY, 820, 560, { a: pR, tint: C.pink, glow: C.pink, glowA: 0.4, r: 22 });
        E.txt(c, 'NOT TAMPER-PROOF', RX + 36, RY + 44, { size: 24, w: 800, col: C.pink, ls: 3, a: pR });
        E.node(c, RX + 40, RY + 100, 220, 110, 'server', { col: C.blue, a: pR, sub: 'file + its hash' });
        E.node(c, RX + 560, RY + 100, 220, 110, 'client', { col: C.blue, a: pR, sub: 'hash(file) = hash?' });
        E.emoji(c, '😈', RX + 410, RY + 150, 56, pR);
        E.arrow(c, [[RX + 262, RY + 155], [RX + 370, RY + 155]], pR, { col: C.dim, lw: 3, a: pR });
        E.arrow(c, [[RX + 450, RY + 155], [RX + 556, RY + 155]], pR, { col: C.red, lw: 3, a: pR });
        const pc = S.pw(1, 'recompute its hash too', 0.6);
        E.chip(c, RX + 410, RY + 260, 'evil file + recomputed hash', { col: C.red, size: 22, a: pR * pc });
        E.check(c, RX + 670, RY + 260, 30, C.red, pc, pR);
        E.txt(c, 'check passes: the client is fooled', RX + 410, RY + 320, { size: 22, w: 700, al: 'center', col: C.red, a: pR * pc });
        const pt = S.p(2, 0.6) * back;
        E.panel(c, RX + 40, RY + 370, 740, 160, { a: pt, tint: C.mint, glow: C.mint, glowA: 0.6, r: 18 });
        E.emoji(c, '🔒', RX + 100, RY + 450, 50, pt);
        E.txt(c, 'digest from a trusted place', RX + 150, RY + 425, { size: 26, w: 700, col: C.mint, a: pt });
        E.txt(c, 'then a swapped file no longer matches', RX + 150, RY + 470, { size: 22, w: 600, col: C.dim, a: pt });
      }
      const pk = S.p(2, 0.6, 0.6, ease.back) * back;
      E.chip(c, 960, 850, 'a hash proves integrity only if you trust where the digest came from', { col: S.col, size: 24, a: clamp(pk), s: 0.6 + 0.4 * pk });
      // beats 3-4: not randomness, not password storage
      if (late > 0) {
        const p3 = late;
        E.panel(c, 160, 260, 760, 560, { a: p3, tint: C.gold, glow: C.gold, glowA: 0.5 * (1 - S.p(4, 0.6)), r: 22, fill: 'rgba(10,13,18,0.9)' });
        E.txt(c, 'NOT RANDOMNESS', 200, 310, { size: 24, w: 800, col: C.gold, ls: 3, a: p3 });
        E.txt(c, 'token = sha256(email + time)', 200, 390, { size: 26, w: 700, mono: true, col: C.ink, a: p3 });
        E.txt(c, 'alice@example.com', 200, 470, { size: 24, w: 600, mono: true, col: C.dim, a: p3 * S.pw(3, 'email', 0.5) });
        E.txt(c, '+ 1734700000123 (ms)', 200, 515, { size: 24, w: 600, mono: true, col: C.dim, a: p3 * S.pw(3, 'time', 0.5) });
        E.txt(c, 'known email + a guessable second', 200, 600, { size: 24, w: 700, col: C.ink, a: p3 * S.pw(3, 'only as unpredictable', 0.5) });
        E.txt(c, '= only a few thousand guesses', 200, 645, { size: 24, w: 700, col: C.red, a: p3 * S.pw(3, 'only as unpredictable', 0.5) });
        E.chip(c, 540, 740, 'use SecureRandom (Lecture 2)', { col: C.gold, size: 24, mono: false, a: p3 * S.pw(3, 'those inputs', 0.5) });
        const p4 = S.p(4, 0.6);
        E.panel(c, 1000, 260, 760, 560, { a: p4, tint: C.red, glow: C.red, glowA: 0.5, r: 22, fill: 'rgba(10,13,18,0.9)' });
        E.txt(c, 'NOT PASSWORD STORAGE', 1040, 310, { size: 24, w: 800, col: C.red, ls: 3, a: p4 });
        E.txt(c, 'stored = sha256(password)', 1040, 390, { size: 26, w: 700, mono: true, col: C.ink, a: p4 });
        const run = clamp((t - S.w(4, 'billions')) / 1.6);
        const n = Math.floor(ease.out(run) * 1e9);
        E.txt(c, n.toLocaleString('en-US') + (run >= 1 ? '+' : ''), 1380, 520, { size: 60, w: 800, al: 'center', col: C.gold, a: p4 * clamp(run * 4), glow: 12 });
        E.txt(c, 'guesses per second against a fast hash', 1380, 580, { size: 22, w: 600, al: 'center', col: C.dim, a: p4 * clamp(run * 4) });
        E.chip(c, 1380, 740, 'a fast hash alone can\'t protect passwords', { col: C.red, size: 24, a: p4 * S.pw(4, 'guesses a second', 0.5) });
      }
    },
  };

  // ================================================================ MERKLE TREES
  SC.merkle = {
    head: 'A Merkle tree: one {root} for many blocks',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const names = 'ABCDEFGH';
      const ys = [800, 690, 575, 460, 345];
      const lx = (i) => 300 + i * 190;
      const px = (lvl, i) => { const span = 1 << (lvl - 1); let s = 0; for (let k = 0; k < span; k++) s += lx(i * span + k); return s / span; };
      const count = [8, 8, 4, 2, 1];
      const label = (lvl, i) => {
        if (lvl === 0) return names[i];
        if (lvl === 1) return 'H(' + names[i] + ')';
        if (lvl === 4) return 'root';
        const span = 1 << (lvl - 1);
        const part = names.slice(i * span, i * span + span);
        return 'H' + (span === 2 ? part : part[0] + '…' + part[span - 1]);
      };
      const t0 = S.w(0, 'Hash each block');
      const pBuild = (lvl) => clamp((t - t0 - lvl * 0.9) / 0.7);
      const pCh = S.p(1, 0.5);
      const onPath = (lvl, i) => i === (lvl <= 1 ? 2 : 2 >> (lvl - 1));
      const pathP = (lvl) => clamp((t - S.w(1, 'Change block C') - 0.6 - (lvl - 1) * 0.35) / 0.4);
      for (let lvl = 0; lvl < 5; lvl++) {
        for (let i = 0; i < count[lvl]; i++) {
          const x = lvl <= 1 ? lx(i) : px(lvl, i);
          const y = ys[lvl];
          const pb = (lvl === 0 ? Math.max(a0, pBuild(0)) : pBuild(lvl)) * a0;
          if (pb <= 0) continue;
          if (lvl >= 1) {
            const kids = lvl === 1 ? [[lx(i), ys[0]]] : [0, 1].map(k => [lvl - 1 === 1 ? lx(2 * i + k) : px(lvl - 1, 2 * i + k), ys[lvl - 1]]);
            kids.forEach(([kx, ky]) => E.arrow(c, [[kx, ky - 30], [x, y + 30]], pb, { col: C.faint, lw: 2, head: false, a: 0.8 }));
          }
          const isC = lvl >= 1 && onPath(lvl, i);
          const changed = pCh > 0 && (lvl === 0 ? i === 2 : isC && pathP(lvl) > 0.5);
          const col = changed ? C.red : lvl === 4 ? C.gold : (lvl === 0 ? C.cyan : S.col);
          const w = lvl === 0 ? 90 : (lvl === 4 ? 170 : 130);
          E.node(c, x - w / 2, y - 28, w, 56, label(lvl, i), { col, a: pb, size: lvl === 0 ? 26 : 20, mono: true, hot: changed ? 0.6 : 0, fill: changed ? rgba(C.red, 0.25) : null });
        }
      }
      E.txt(c, 'data blocks', 120, ys[0], { size: 18, w: 700, col: C.dim, a: a0 });
      E.txt(c, 'leaf hashes', 120, ys[1], { size: 18, w: 700, col: C.dim, a: pBuild(1) * a0 });
      E.txt(c, 'parent = H(left || right)', 120, ys[3], { size: 20, w: 700, mono: true, col: S.col, a: pBuild(2) * a0 });
      const pRoot = S.pw(1, 'commits to everything', 0.5);
      E.txt(c, 'change one block → the root changes', 1250, ys[4], { size: 22, w: 700, col: C.red, a: pRoot });
      const pk = S.pw(1, 'every hash above it changes', 0.6, 0.8, ease.back);
      E.chip(c, E.W / 2, 870, 'the root commits to every block', { col: S.col, size: 26, a: clamp(pk), s: 0.6 + 0.4 * pk });
    },
  };

  // ================================================================ INCLUSION PROOF
  SC.proof = {
    head: 'Prove one block is in the tree with {log₂(n)} hashes',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      // a 4-leaf tree on the left
      const lx = [190, 370, 550, 730], ys = [800, 690, 545, 400];
      const midAB = (lx[0] + lx[1]) / 2, midCD = (lx[2] + lx[3]) / 2, rootX = (midAB + midCD) / 2;
      const pD = S.pw(1, 'H of D', 0.6), pCD = S.pw(1, 'H C D', 0.6);
      const pAB = S.pw(2, 'H A B', 0.6), pRoot = S.pw(2, 'a root', 0.6);
      const pEq = S.pw(3, 'equals the trusted root', 0.6);
      const pHC = S.pw(1, 'Hash C yourself', 0.6);
      const edges = [[lx[0], ys[1], midAB, ys[2]], [lx[1], ys[1], midAB, ys[2]], [lx[2], ys[1], midCD, ys[2]], [lx[3], ys[1], midCD, ys[2]], [midAB, ys[2], rootX, ys[3]], [midCD, ys[2], rootX, ys[3]]];
      edges.forEach((e, i) => {
        const hot = (i === 2 || i === 3) ? pCD : (i === 4 || i === 5) ? pRoot : 0;
        E.arrow(c, [[e[0], e[1] - 28], [e[2], e[3] + 28]], 1, { col: hot > 0 ? C.mint : C.faint, lw: hot > 0 ? 3 : 2, head: false, a: a0 * (0.5 + 0.5 * hot) });
      });
      'ABCD'.split('').forEach((n, i) => {
        E.arrow(c, [[lx[i], ys[0] - 26], [lx[i], ys[1] + 28]], 1, { col: C.faint, lw: 2, head: false, a: a0 * 0.6 });
        const isC = i === 2;
        E.node(c, lx[i] - 45, ys[0] - 26, 90, 52, n, { col: isC ? C.mint : C.dim, a: a0 * (isC ? 1 : 0.5), size: 26, mono: true, hot: isC ? 0.6 * S.pw(0, 'handed C', 0.5) : 0 });
        const isSib = i === 3;
        const col = isC && pHC > 0 ? C.mint : isSib && pD > 0 ? C.gold : C.dim;
        E.node(c, lx[i] - 65, ys[1] - 28, 130, 56, 'H(' + n + ')', { col, a: a0 * ((isC && pHC > 0) || (isSib && pD > 0) ? 1 : 0.5), size: 20, mono: true, hot: isSib ? 0.6 * pD : 0 });
      });
      E.node(c, midAB - 70, ys[2] - 28, 140, 56, 'H_AB', { col: pAB > 0 ? C.gold : C.dim, a: a0 * (pAB > 0 ? 1 : 0.5), size: 20, mono: true, hot: 0.6 * pAB });
      E.node(c, midCD - 70, ys[2] - 28, 140, 56, 'H_CD', { col: pCD > 0 ? C.mint : C.dim, a: a0 * (pCD > 0 ? 1 : 0.5), size: 20, mono: true, hot: 0.6 * pCD });
      E.node(c, rootX - 90, ys[3] - 28, 180, 56, 'root', { col: pRoot > 0 ? C.mint : C.gold, a: a0, size: 22, mono: true, hot: 0.7 * pEq });
      E.chip(c, rootX, 300, 'trusted root: 1b3faa3f…', { col: C.gold, size: 22, mono: true, a: a0 * S.pw(0, 'You trust the root', 0.5) });
      E.check(c, rootX + 200, 300, 26, C.mint, pEq, pEq);
      E.txt(c, 'right', lx[3] + 80, ys[1], { size: 20, w: 700, col: C.gold, a: pD });
      E.txt(c, 'left', midAB - 90, ys[2], { size: 20, w: 700, al: 'right', col: C.gold, a: pAB });

      // the verifier's steps, on the right
      const X = 940, W = 880;
      E.panel(c, X, 230, W, 600, { a: a0 * S.p(1, 0.5), r: 22, tint: S.col });
      E.txt(c, 'THE VERIFIER', X + 36, 274, { size: 20, w: 800, col: S.col, ls: 2, a: S.p(1, 0.5) * (1 - S.p(4, 0.5)) });
      const steps = [
        [1, 'Hash C yourself', 'h = H(C)', 'from the block you were given', C.mint],
        [1, 'H of D', 'proof gives H(D), side: right', 'so C\'s hash goes on the left', C.gold],
        [1, 'H C D', 'H_CD = H( h || H(D) )', 'left, then right', C.mint],
        [2, 'H A B', 'proof gives H_AB, side: left', 'so H_CD goes on the right', C.gold],
        [2, 'a root', 'root = H( H_AB || H_CD )', '', C.mint],
        [3, 'equals the trusted root', 'root == trusted root?  yes', 'so C is in the tree', C.mint],
      ];
      const fadeSteps = 1 - S.p(4, 0.5);
      steps.forEach((s, i) => {
        const p = S.pw(s[0], s[1], 0.5) * fadeSteps;
        if (p <= 0) return;
        const y = 330 + i * 80;
        E.txt(c, s[2], X + 36, y, { size: 24, w: 700, mono: true, col: s[4], a: p });
        if (s[3]) E.txt(c, s[3], X + 36, y + 30, { size: 19, w: 600, col: C.dim, a: p });
      });
      const pSw = S.pw(3, 'Sides matter', 0.6);
      E.txt(c, 'H( H_CD || H_AB ) ≠ root: order matters', X + 36, 800, { size: 21, w: 700, mono: true, col: C.red, a: pSw * (1 - S.p(4, 0.5)) });
      // beat 4: size of the proof
      const p4 = S.p(4, 0.6) * (1 - S.p(5, 0.5));
      if (p4 > 0) {
        E.panel(c, X, 230, W, 600, { a: p4, r: 22, tint: C.gold, glow: C.gold, glowA: 0.5, fill: 'rgba(10,13,18,0.94)' });
        E.txt(c, 'PROOF SIZE = ONE HASH PER LEVEL', X + W / 2, 300, { size: 20, w: 800, al: 'center', col: C.gold, ls: 2, a: p4 });
        const rows = [['4 blocks', '2 hashes', 'two here'], ['n blocks', 'log₂(n) hashes', 'log two of n'], ['1,000,000 blocks', '20 hashes = 640 bytes', '20 for a million']];
        rows.forEach((r, i) => {
          const p = S.pw(4, r[2], 0.5);
          E.txt(c, r[0], X + 60, 420 + i * 110, { size: 28, w: 700, col: C.ink, a: p4 * p });
          E.txt(c, r[1], X + W - 60, 420 + i * 110, { size: 28, w: 800, al: 'right', mono: i !== 1, col: C.gold, a: p4 * p });
        });
      }
      // beat 5: domain separation
      const p5 = S.p(5, 0.6);
      if (p5 > 0) {
        E.panel(c, X, 230, W, 600, { a: p5, r: 22, tint: C.violet, glow: C.violet, glowA: 0.5, fill: 'rgba(10,13,18,0.94)' });
        E.txt(c, 'RFC 6962: LEAVES AND PARENTS HASH DIFFERENTLY', X + W / 2, 300, { size: 20, w: 800, al: 'center', col: C.violet, ls: 2, a: p5 });
        E.txt(c, 'leaf   = H( 0x00 || block )', X + 60, 420, { size: 28, w: 700, mono: true, col: C.ink, a: p5 * S.pw(5, 'before leaves', 0.5) });
        E.txt(c, 'parent = H( 0x01 || left || right )', X + 60, 500, { size: 28, w: 700, mono: true, col: C.ink, a: p5 * S.pw(5, 'before parents', 0.5) });
        E.para(c, 'without the prefix, a parent\'s 64 input bytes could be passed off as a leaf', X + 60, 600, W - 120, { size: 24, w: 600, col: C.dim, a: p5 * S.pw(5, 'pass for a leaf', 0.5), lh: 1.3 });
      }
    },
  };

  // ================================================================ WHERE YOU'LL MEET IT
  SC.meet = {
    head: 'Where you\'ll {meet} hashes',
    draw(c, S) {
      const t = S.t;
      const tiles = [
        ['⬇️', 'Download checksums', 'sha256sum installer.dmg', 0, 'download checksums'],
        ['🌿', 'Git object IDs', 'blob ce013625030b…', 0, 'Git object'],
        ['🐳', 'Docker image digests', 'sha256:2cf24dba5fb0…', 0, 'Docker image'],
        ['🗄️', 'Content-addressed storage', 'store/2c/f24dba5fb0…', 1, 'content-addressed'],
        ['🔑', 'Cache keys and ETags', 'ETag: "185f8db3…"', 1, 'cache keys'],
        ['♻️', 'Deduplication', 'same digest → store once', 1, 'dedup'],
      ];
      tiles.forEach((tl, i) => {
        const p = ease.back(clamp((t - S.w(tl[3], tl[4]) + 0.1) / 0.6));
        if (p <= 0) return;
        const col = PAL[i % 6];
        const x = 110 + (i % 3) * 580, y = 230 + Math.floor(i / 3) * 280;
        c.save(); c.translate(x + 270, y + 120); c.scale(0.8 + 0.2 * p, 0.8 + 0.2 * p);
        E.panel(c, -270, -120, 540, 240, { a: clamp(p), tint: col, glow: col, glowA: 0.5, r: 22 });
        E.emoji(c, tl[0], -200, -40, 56, clamp(p));
        E.txt(c, tl[1], -150, -40, { size: 28, w: 800, a: clamp(p) });
        E.txt(c, tl[2], -230, 50, { size: 22, w: 600, mono: true, col, a: clamp(p) });
        c.restore();
      });
      const pk = S.pw(1, 'as long as the hash is collision resistant', 0.6, 0, ease.back);
      E.chip(c, 960, 860, 'safe only with a collision-resistant hash (not MD5, not SHA-1)', { col: C.gold, size: 24, a: clamp(pk), s: 0.6 + 0.4 * pk });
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
      E.txt(c, "That's hashing.", 0, 0, { size: 110, w: 800, al: 'center', grad: [C.cyan, C.violet, C.pink, C.orange], a: clamp(pt), glow: 30, glowCol: rgba(C.violet, 0.7) });
      c.restore();
      const recap = [
        ['fixed-size, one-way', 'one-way'], ['preimage · 2nd preimage · collision', 'three promises'], ['collisions ≈ 2^(n/2)', 'over two'], ['short IDs collide early', 'over two'],
        ['use SHA-256 (or SHA-3, BLAKE)', 'Use'], ['never MD5 or SHA-1', 'never'], ['not encryption, not tamper-proof', 'Not tamper-proof'], ['Merkle proofs: log₂(n) hashes', 'Merkle trees'],
      ];
      recap.forEach((r, i) => {
        const p = ease.back(clamp((t - S.w(0, r[1]) - (i % 4) * 0.12) / 0.5));
        const row = i < 4 ? 0 : 1, k = i % 4;
        E.chip(c, E.W / 2 + (k - 1.5) * 420, 520 + row * 80, r[0], { col: PAL[i % 6], size: 22, a: clamp(p), s: 0.6 + 0.4 * p, hollow: true, w: 400 });
      });
      E.txt(c, 'Cryptography for Programmers  ·  Lecture 3  ·  Hash Functions', E.W / 2, 760, { size: 24, w: 600, al: 'center', col: C.dim, a: clamp((t - S.w(0, 'Merkle trees') - 0.8) / 0.8), ls: 2 });
    },
  };
})();
