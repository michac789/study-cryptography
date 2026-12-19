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
      const fin = S.p(3, 0.6);
      const cards = [
        { n: 'PREIMAGE', col: C.cyan, k: 0, given: [['digest', '2cf24dba…', true]], find: [['input', '?', false]], note: 'given h, find any m with H(m) = h' },
        { n: 'SECOND PREIMAGE', col: C.orange, k: 1, given: [['input', '"hello"', true]], find: [['another input', '?', false]], note: 'given m, find m′ ≠ m with the same digest' },
        { n: 'COLLISION', col: C.pink, k: 2, given: [], find: [['input 1', '?', false], ['input 2', '?', false]], note: 'find any pair: the attacker picks both' },
      ];
      cards.forEach((cd, i) => {
        const p = S.p(cd.k, 0.7);
        if (p <= 0) return;
        const x = 110 + i * 580, y = 230, w = 540, h = 440;
        const focus = cd.k === Math.min(2, S.t >= S.b(2) ? 2 : S.t >= S.b(1) ? 1 : 0) && fin < 1;
        const a = p * (focus ? 1 : 0.55 + 0.45 * fin);
        E.panel(c, x, y, w, h, { a, tint: cd.col, glow: cd.col, glowA: focus ? 0.8 : 0.1, r: 22 });
        E.txt(c, cd.n, x + w / 2, y + 44, { size: 26, w: 800, al: 'center', col: cd.col, ls: 3, a });
        E.txt(c, 'ATTACKER GETS', x + 40, y + 100, { size: 17, w: 800, col: C.faint, ls: 2, a });
        if (!cd.given.length) E.txt(c, 'nothing', x + 40, y + 140, { size: 26, w: 600, col: C.dim, a });
        cd.given.forEach(g => E.chip(c, x + 40 + 140, y + 142, g[0] + ': ' + g[1], { col: cd.col, size: 22, mono: true, a, w: 280 }));
        E.txt(c, 'MUST FIND', x + 40, y + 210, { size: 17, w: 800, col: C.faint, ls: 2, a });
        cd.find.forEach((f, j) => {
          const fy = y + 260 + j * 64;
          E.chip(c, x + 40 + 120, fy, f[0] + ': ?', { col: cd.col, size: 22, mono: true, a, hollow: true, w: 240 });
          // spinning attempts
          const tick = Math.floor((t - S.b(cd.k)) * 8 + j * 3);
          E.txt(c, HEX[Math.abs(tick * 7) % 16] + HEX[Math.abs(tick * 13 + 5) % 16] + HEX[Math.abs(tick * 3 + 9) % 16] + '…', x + 340, fy, { size: 22, w: 600, mono: true, col: C.faint, a: a * 0.8 });
          E.cross(c, x + 450, fy, 14, C.red, 1, a * 0.7);
        });
        E.para(c, cd.note, x + 40, y + h - 66, w - 80, { size: 21, w: 600, col: C.dim, a, lh: 1.3 });
      });
      // beat 3: pigeonhole, collisions exist
      if (fin > 0) {
        const y = 790;
        E.panel(c, 110, 700, 1700, 180, { a: fin, r: 22, tint: S.col });
        for (let i = 0; i < 36; i++) {
          const x = 180 + (i % 12) * 42, yy = 740 + Math.floor(i / 12) * 42;
          E.dot(c, x, yy, 8, PAL[i % 6], fin * 0.9, 8);
        }
        E.txt(c, 'endless inputs', 410, 862, { size: 20, w: 600, al: 'center', col: C.dim, a: fin });
        for (let s = 0; s < 6; s++) {
          const sx = 1180 + s * 90;
          E.panel(c, sx - 34, y - 34, 68, 68, { a: fin, r: 12, tint: S.col });
        }
        E.txt(c, 'fixed number of digests', 1405, 862, { size: 20, w: 600, al: 'center', col: C.dim, a: fin });
        const q = clamp((t - S.b(3) - 0.3) / 1.6);
        for (let i = 0; i < 36; i++) {
          const fromX = 180 + (i % 12) * 42, fromY = 740 + Math.floor(i / 12) * 42;
          if (i % 12 < 9) continue;   // fan out from the rightmost dots
          const s = (i * 5) % 6;
          E.arrow(c, [[fromX + 10, fromY], [1180 + s * 90, y + 34]], clamp(q * 1.6 - (i % 12 - 9) * 0.15), { col: rgba(PAL[i % 6], 0.6), lw: 2, a: fin, head: 0 });
        }
        const pc = S.pw(3, 'infeasible to find', 0.6, 0, ease.back);
        E.chip(c, 900, 850, 'they exist, but can\'t be found', { col: C.gold, size: 24, a: clamp(pc), s: 0.6 + 0.4 * pc });
      }
    },
  };

  // ================================================================ BIRTHDAY
  SC.birthday = {
    head: '23 people, a {50%} chance of a shared birthday',
    draw(c, S) {
      const t = S.t;
      const N = 23, cx = 520, cy = 540, R = 270;
      const a0 = S.at(0, 0.6);
      const pts = [];
      for (let i = 0; i < N; i++) {
        const ang = -Math.PI / 2 + (i / N) * Math.PI * 2;
        pts.push([cx + Math.cos(ang) * R, cy + Math.sin(ang) * R]);
      }
      const match = [4, 15];
      // pairs drawn during beat 1
      const pairs = [];
      for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) pairs.push([i, j]);
      const pq = clamp((t - S.b(1) - 0.2) / Math.max(1.5, S.e(1) - S.b(1) - 0.6));
      const nShown = Math.floor(pq * pairs.length);
      const dimLines = 1 - 0.6 * S.p(2, 0.6);
      c.save();
      c.lineWidth = 1;
      for (let k = 0; k < nShown; k++) {
        const [i, j] = pairs[k];
        c.strokeStyle = rgba(PAL[k % 6], 0.28 * dimLines);
        c.beginPath(); c.moveTo(pts[i][0], pts[i][1]); c.lineTo(pts[j][0], pts[j][1]); c.stroke();
      }
      c.restore();
      const pm = S.p(2, 0.7);
      if (pm > 0) E.arrow(c, [pts[match[0]], pts[match[1]]], pm, { col: C.gold, lw: 4, head: 0, glow: 16 });
      pts.forEach((p, i) => {
        const pp = ease.back(clamp((t - 0.2 - i * 0.06) / 0.5));
        const hot = match.includes(i) && pm > 0;
        E.dot(c, p[0], p[1], 14 * pp, hot ? C.gold : PAL[i % 6], a0, 12);
      });
      E.txt(c, 'Mar 14', pts[match[0]][0] + 24, pts[match[0]][1] - 18, { size: 22, w: 700, col: C.gold, a: pm, mono: true });
      E.txt(c, 'Mar 14', pts[match[1]][0] - 24, pts[match[1]][1] + 26, { size: 22, w: 700, al: 'right', col: C.gold, a: pm, mono: true });
      E.txt(c, String(nShown), cx, cy - 16, { size: 64, w: 800, al: 'center', col: C.ink, a: S.p(1, 0.5) * dimLines, glow: 14 });
      E.txt(c, 'pairs', cx, cy + 34, { size: 24, w: 600, al: 'center', col: C.dim, a: S.p(1, 0.5) * dimLines });
      E.txt(c, '23 × 22 / 2 = 253', cx, cy + 340, { size: 28, w: 700, mono: true, al: 'center', col: S.col, a: S.pw(1, '253 pairs', 0.6) });

      // probability curve
      const X0 = 1020, Y0 = 820, Wc = 760, Hc = 520, M = 60;
      const pc = S.p(0, 0.7, 0.6);
      E.panel(c, X0 - 70, Y0 - Hc - 50, Wc + 120, Hc + 120, { a: pc, r: 20 });
      E.txt(c, 'P(two share a birthday)', X0, Y0 - Hc - 14, { size: 22, w: 700, col: C.dim, a: pc });
      c.save(); c.globalAlpha *= pc; c.strokeStyle = 'rgba(231,229,224,0.25)'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(X0, Y0 - Hc); c.lineTo(X0, Y0); c.lineTo(X0 + Wc, Y0); c.stroke(); c.restore();
      [0, 0.5, 1].forEach(v => E.txt(c, Math.round(v * 100) + '%', X0 - 12, Y0 - v * Hc, { size: 18, w: 600, al: 'right', col: C.faint, a: pc }));
      [0, 23, 40, 60].forEach(n => E.txt(c, String(n), X0 + (n / M) * Wc, Y0 + 24, { size: 18, w: 600, al: 'center', col: C.faint, a: pc }));
      E.txt(c, 'people', X0 + Wc, Y0 + 52, { size: 18, w: 600, al: 'right', col: C.faint, a: pc });
      const prob = n => { let q = 1; for (let k = 0; k < n; k++) q *= (365 - k) / 365; return 1 - q; };
      const draw = clamp((t - 1.0) / 2.2);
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
      // beat 2 takeaway
      const pk = S.p(2, 0.7, 0.4, ease.back);
      E.chip(c, 1580, 740, 'every new digest vs every old one', { col: S.col, size: 24, a: clamp(pk), s: 0.6 + 0.4 * pk });
    },
  };

  // ================================================================ BOUND
  SC.bound = {
    head: 'Collisions cost {2^(n/2)}, not 2^n',
    draw(c, S) {
      const t = S.t;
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
      // table of real sizes
      const pt = S.p(1, 0.7, 0.8);
      const hl256 = S.pw(2, '128 bits', 0.5);
      const rows = [
        { cells: ['MD5', '128', '2^128', '2^64'], tc: null },
        { cells: ['SHA-1', '160', '2^160', '2^80'] },
        { cells: ['SHA-256', '256', '2^256', '2^128'], hl: C.mint, hlA: 0.22 * hl256, glow: 0 },
      ];
      E.panel(c, 110, 590, 780, 280, { a: pt, r: 20 });
      E.table(c, 140, 608, [{ w: 200 }, { w: 140, al: 'right' }, { w: 190, al: 'right' }, { w: 190, al: 'right' }], rows, { header: ['HASH', 'BITS', 'PREIMAGE', 'COLLISION'], rh: 58, size: 26, mono: true, a: pt });
      // truncation demo (beat 2)
      const pc = S.pw(2, 'cut it', 0.7);
      if (pc > 0) {
        const X = 990, Y = 230;
        E.panel(c, X, Y, 830, 640, { a: pc, tint: C.pink, glow: C.pink, glowA: 0.5, r: 22 });
        E.txt(c, 'A "SHORT ID": THE FIRST 8 HEX CHARACTERS', X + 40, Y + 46, { size: 20, w: 800, col: C.pink, ls: 2, a: pc });
        const cut = ease.inOut(clamp((t - S.w(2, 'cut it') - 0.4) / 0.8));
        const full = H_hello.slice(0, 32) + '…';
        E.txt(c, full.slice(0, 8), X + 40, Y + 120, { size: 28, w: 700, mono: true, col: C.gold, a: pc, glow: 10 });
        const w8 = E.measure(c, full.slice(0, 8), 28, 700, true);
        E.txt(c, full.slice(8), X + 40 + w8 + cut * 30, Y + 120, { size: 28, w: 600, mono: true, col: C.faint, a: pc * (1 - 0.8 * cut) });
        E.emoji(c, '✂️', X + 40 + w8 + 14, Y + 170, 40, pc * cut);
        E.txt(c, '32 bits → collision after ≈ √(2³²) = 2¹⁶ × 1.18', X + 40, Y + 230, { size: 26, w: 700, col: C.ink, a: pc * cut });
        // counter of stored IDs
        const pcount = S.pw(2, '77 thousand', 0.5);
        const run = clamp((t - S.w(2, '32 bits') ) / Math.max(0.8, S.w(2, '77 thousand') - S.w(2, '32 bits') + 0.6));
        const n = Math.round(ease.out(run) * 77000);
        E.txt(c, n.toLocaleString('en-US'), X + 415, Y + 380, { size: 80, w: 800, al: 'center', col: pcount > 0 ? C.gold : C.ink, a: pc * cut, glow: 20 * pcount });
        E.txt(c, 'IDs stored', X + 415, Y + 450, { size: 24, w: 600, al: 'center', col: C.dim, a: pc * cut });
        const pb = ease.back(clamp((t - S.w(2, '77 thousand') - 0.3) / 0.6));
        E.chip(c, X + 415, Y + 550, '50%: two IDs already collide', { col: C.red, size: 26, a: clamp(pb), s: 0.6 + 0.4 * pb });
      }
    },
  };
})();
/* Part B: broken and current hashes, length extension, Java, what a hash is not, where you'll meet it, recap. */
(function () {
  'use strict';
  const SC = window.LV.def(3);
  const E = window.ENGINE;
  const { C, clamp, lerp, ease, rnd, rgba } = E;
  const PAL = [C.cyan, C.pink, C.orange, C.violet, C.mint, C.gold];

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
      const dimTop = 1 - 0.5 * S.p(2, 0.6);
      // MD5
      const p0 = S.p(0, 0.7);
      if (p0 > 0) {
        const x = 110, y = 230, a = p0 * dimTop;
        E.panel(c, x, y, 840, 300, { a, tint: C.red, r: 22 });
        E.txt(c, 'MD5', x + 40, y + 56, { size: 48, w: 800, col: C.ink, a });
        E.txt(c, '128-bit digest', x + 40, y + 104, { size: 22, w: 600, col: C.dim, a });
        E.txt(c, '⏱  collisions in seconds on a laptop', x + 40, y + 180, { size: 24, w: 600, col: C.ink, a: a * S.pw(0, 'collisions take seconds', 0.5) });
        E.txt(c, '📜  used to forge certificates', x + 40, y + 230, { size: 24, w: 600, col: C.ink, a: a * S.pw(0, 'forge certificates', 0.5) });
        stamp(c, x + 660, y + 80, 'BROKEN', C.red, S.p(0, 0.5, 0.6) * dimTop);
      }
      // SHA-1
      const p1 = S.p(1, 0.7);
      if (p1 > 0) {
        const x = 980, y = 230, a = p1 * dimTop;
        E.panel(c, x, y, 840, 300, { a, tint: C.red, r: 22 });
        E.txt(c, 'SHA-1', x + 40, y + 56, { size: 48, w: 800, col: C.ink, a });
        E.txt(c, '160-bit digest  ·  practical collision, 2017', x + 40, y + 104, { size: 22, w: 600, col: C.dim, a });
        const pd = S.pw(1, 'two different', 0.6, 0, ease.back);
        [0, 1].forEach(i => {
          const dx = x + 120 + i * 260;
          E.emoji(c, '📄', dx, y + 200, 70 * (0.6 + 0.4 * pd), a * clamp(pd));
          E.txt(c, i ? 'b.pdf' : 'a.pdf', dx, y + 260, { size: 20, w: 700, mono: true, al: 'center', col: C.dim, a: a * clamp(pd) });
        });
        E.txt(c, '≠', x + 250, y + 200, { size: 46, w: 800, al: 'center', col: C.faint, a: a * clamp(pd) });
        const pe = S.pw(1, 'one digest', 0.6);
        E.arrow(c, [[x + 460, y + 200], [x + 540, y + 200]], pe, { col: C.red, lw: 3, a });
        E.chip(c, x + 680, y + 200, 'same SHA-1', { col: C.red, size: 24, a: a * pe });
        stamp(c, x + 660, y + 80, 'BROKEN', C.red, S.p(1, 0.5, 0.6) * dimTop);
      }
      // current choices
      const good = [
        ['SHA-2', 'SHA-256 · SHA-512', 'the default (FIPS 180-4)', 'S H A two:', C.mint],
        ['SHA-3', 'SHA3-256', 'a different design: a sponge', 'sponge', C.cyan],
        ['BLAKE2 / BLAKE3', 'fast in software', 'via a library in Java', 'Blake two', C.violet],
      ];
      good.forEach((g, i) => {
        const p = ease.back(clamp((t - S.w(2, g[3])) / 0.6));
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

  // ================================================================ LENGTH EXTENSION
  SC.lengthext = {
    head: 'Length extension: the digest {is the state}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const y = 420;
      const fxs = [420, 760, 1100];
      const blocks = ['secret || m', 'm (cont.)', 'padding'];
      const blocks2 = ['secret || amount=', '10', 'padding'];
      const atk = S.p(2, 0.6);
      // IV
      E.node(c, 120, y - 45, 140, 90, 'IV', { col: C.faint, a: a0, size: 28, mono: true });
      // state token travel: through f boxes during beat 0
      const travel = clamp((t - 0.6) / Math.max(2, S.e(0) - 0.8));
      fxs.forEach((x, i) => {
        const lit = travel * 3 > i;
        const bp = ease.out(clamp((t - 0.3 - i * 0.5) / 0.6));
        // block above, dropping in
        const lab = atk > 0.5 ? blocks2[i] : blocks[i];
        E.chip(c, x, lerp(250, 270, bp), lab, { col: C.blue, size: 22, mono: true, a: a0 * bp, w: 250, hollow: true });
        E.arrow(c, [[x, 296], [x, y - 52]], bp, { col: C.blue, lw: 2.5, a: a0 * 0.8 });
        E.node(c, x - 60, y - 45, 120, 90, 'f', { col: S.col, a: a0, size: 38, mono: true, hot: lit ? 0.8 : 0 });
      });
      const segs = [[260, y], [360, y], [480, y], [700, y], [820, y], [1040, y], [1160, y], [1330, y]];
      E.arrow(c, [[260, y], [358, y]], 1, { col: C.dim, lw: 2.5, a: a0 });
      E.arrow(c, [[480, y], [698, y]], 1, { col: C.dim, lw: 2.5, a: a0 });
      E.arrow(c, [[820, y], [1038, y]], 1, { col: C.dim, lw: 2.5, a: a0 });
      E.arrow(c, [[1160, y], [1328, y]], 1, { col: C.dim, lw: 2.5, a: a0 });
      if (travel > 0 && travel < 1) {
        const pt = E.pointAt(segs, travel);
        E.dot(c, pt[0], pt[1], 12, C.gold, a0, 22);
      }
      // digest = state
      const pd = S.p(1, 0.6);
      const dg = travel >= 1 ? 1 : 0;
      E.panel(c, 1340, y - 55, 460, 110, { a: a0 * Math.max(dg, 0.3), tint: C.mint, glow: C.mint, glowA: pd, r: 18 });
      E.txt(c, 'digest', 1570, y - 18, { size: 22, w: 700, al: 'center', col: C.mint, a: a0 * dg });
      E.txt(c, atk > 0.5 ? 'sig = baf62725…' : '= final state', 1570, y + 20, { size: 26, w: 700, mono: true, al: 'center', a: a0 * dg });
      E.txt(c, 'the published digest is the whole internal state', 1570, y + 90, { size: 20, w: 600, al: 'center', col: C.dim, a: pd * (1 - atk) });
      // attacker row (beat 2)
      if (atk > 0) {
        const y2 = 700;
        E.txt(c, 'GET /pay?amount=10&sig=baf62725…', 120, 560, { size: 26, w: 700, mono: true, col: C.ink, a: atk });
        E.txt(c, 'sig = SHA-256(secret || "amount=10")', 120, 600, { size: 22, w: 600, mono: true, col: C.dim, a: atk });
        E.emoji(c, '😈', 170, y2, 60, atk);
        E.txt(c, 'attacker (no secret)', 170, y2 + 56, { size: 20, w: 700, al: 'center', col: C.red, a: atk });
        const pa = S.pw(2, 'appends their own block', 0.7);
        E.chip(c, 520, y2, '&amount=1000000', { col: C.red, size: 24, mono: true, a: pa, w: 300 });
        E.arrow(c, [[670, y2], [840, y2]], pa, { col: C.red, lw: 3, a: pa });
        // state comes down from the digest
        E.arrow(c, [[1570, y + 56], [1570, 520], [940, 520], [940, y2 - 48]], pa, { col: C.red, lw: 3, a: pa, dash: [10, 8], dashOff: -t * 30 });
        E.txt(c, 'start from the digest', 1250, 500, { size: 20, w: 700, al: 'center', col: C.red, a: pa });
        E.node(c, 880, y2 - 45, 120, 90, 'f', { col: C.red, a: pa, size: 38, mono: true, hot: pa });
        const pv = S.pw(2, 'computes a valid digest', 0.7);
        E.arrow(c, [[1000, y2], [1130, y2]], pv, { col: C.red, lw: 3, a: pv });
        E.panel(c, 1140, y2 - 60, 660, 120, { a: pv, tint: C.red, glow: C.red, glowA: 0.6, r: 18 });
        E.txt(c, 'valid sig for', 1170, y2 - 22, { size: 20, w: 700, col: C.dim, a: pv });
        E.txt(c, 'amount=10 || padding || &amount=1000000', 1170, y2 + 18, { size: 22, w: 700, mono: true, col: C.ink, a: pv });
        E.check(c, 1760, y2 - 22, 30, C.red, pv, pv);
      }
      // beat 3: who is immune
      const pi = S.p(3, 0.6);
      const chips = [['SHA-256, SHA-1, MD5: vulnerable', C.red, 'length extension'], ['SHA-3: immune', C.mint, 'S H A three'], ['BLAKE2 / BLAKE3: immune', C.mint, 'Blake']];
      chips.forEach((ch, i) => {
        const p = ease.back(clamp((t - S.w(3, ch[2])) / 0.5));
        E.chip(c, 430 + i * 540, 860, ch[0], { col: ch[1], size: 24, a: clamp(p) * pi, s: 0.6 + 0.4 * p });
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
    head: 'A hash is not {encryption}, and not a {MAC}',
    draw(c, S) {
      const t = S.t;
      // left: not encryption
      const pL = S.p(0, 0.6);
      const X = 110, Y = 230;
      E.panel(c, X, Y, 820, 560, { a: pL, tint: C.orange, glow: C.orange, glowA: 0.4 * (1 - S.p(1, 0.6)), r: 22 });
      E.txt(c, 'NOT ENCRYPTION', X + 36, Y + 44, { size: 24, w: 800, col: C.orange, ls: 3, a: pL });
      E.txt(c, 'leaked: user_hash = ff8d9819fc0e…', X + 36, Y + 104, { size: 24, w: 700, mono: true, a: pL });
      E.txt(c, 'no key, nothing to decrypt; so just guess', X + 36, Y + 146, { size: 21, w: 600, col: C.dim, a: pL * S.pw(0, 'nothing to decrypt', 0.5) });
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
      // right: not a MAC
      const pR = S.p(1, 0.6);
      const RX = 990, RY = 230;
      if (pR > 0) {
        E.panel(c, RX, RY, 820, 560, { a: pR, tint: C.pink, glow: C.pink, glowA: 0.4, r: 22 });
        E.txt(c, 'NOT A MAC', RX + 36, RY + 44, { size: 24, w: 800, col: C.pink, ls: 3, a: pR });
        E.node(c, RX + 40, RY + 100, 220, 110, 'server', { col: C.blue, a: pR, sub: 'file + its hash' });
        E.node(c, RX + 560, RY + 100, 220, 110, 'client', { col: C.blue, a: pR, sub: 'hash(file) = hash?' });
        E.emoji(c, '😈', RX + 410, RY + 150, 56, pR);
        E.arrow(c, [[RX + 262, RY + 155], [RX + 370, RY + 155]], pR, { col: C.dim, lw: 3, a: pR });
        E.arrow(c, [[RX + 450, RY + 155], [RX + 556, RY + 155]], pR, { col: C.red, lw: 3, a: pR });
        const pc = S.pw(1, 'recompute its hash too', 0.6);
        E.chip(c, RX + 410, RY + 260, 'evil file + recomputed hash', { col: C.red, size: 22, a: pR * pc });
        E.check(c, RX + 670, RY + 260, 30, C.red, pc, pR);
        E.txt(c, 'check passes: the client is fooled', RX + 410, RY + 320, { size: 22, w: 700, al: 'center', col: C.red, a: pR * pc });
        // beat 2: trusted channel
        const pt = S.p(2, 0.6);
        E.panel(c, RX + 40, RY + 370, 740, 160, { a: pt, tint: C.mint, glow: C.mint, glowA: 0.6, r: 18 });
        E.emoji(c, '🔒', RX + 100, RY + 450, 50, pt);
        E.txt(c, 'digest from a trusted place', RX + 150, RY + 425, { size: 26, w: 700, col: C.mint, a: pt });
        E.txt(c, 'then a swapped file no longer matches', RX + 150, RY + 470, { size: 22, w: 600, col: C.dim, a: pt });
      }
      const pk = S.p(2, 0.6, 0.6, ease.back);
      E.chip(c, 960, 850, 'a hash proves integrity only if you trust where the digest came from', { col: S.col, size: 24, a: clamp(pk), s: 0.6 + 0.4 * pk });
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
        ['fixed-size, one-way', 'one-way'], ['avalanche', 'one-way'], ['three resistance properties', 'one-way'],
        ['collisions ≈ 2^(n/2)', 'over two'], ['SHA-256 · SHA-3 · BLAKE', 'Blake'], ['never MD5 or SHA-1', 'never'],
        ['length extension', 'never'], ['not encryption, not a MAC', 'never'],
      ];
      recap.forEach((r, i) => {
        const p = ease.back(clamp((t - S.w(0, r[1]) - (i % 3) * 0.12) / 0.5));
        const row = i < 4 ? 0 : 1, k = i % 4;
        E.chip(c, E.W / 2 + (k - 1.5) * 420, 520 + row * 80, r[0], { col: PAL[i % 6], size: 23, a: clamp(p), s: 0.6 + 0.4 * p, hollow: true, w: 390 });
      });
      E.txt(c, 'Cryptography for Programmers  ·  Lecture 3  ·  Hash Functions', E.W / 2, 760, { size: 24, w: 600, al: 'center', col: C.dim, a: clamp((t - S.w(0, 'never') - 0.8) / 0.8), ls: 2 });
    },
  };
})();
