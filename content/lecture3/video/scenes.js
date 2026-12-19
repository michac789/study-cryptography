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
          E.txt(c, '512 bits = 64 bytes', bx + (bw - gap) / 2, y + 64, { size: 19, w: 600, mono: true, al: 'center', col: C.dim, a: a0 * ps });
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
        [pLen, C.violet, '…00 18', 'last 8 bytes: the length, 24 bits'],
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
      const rows = [['"abc"', '3 bytes', '1 block', 'Longer input'], ['55 bytes', '+ 80 + 8-byte length = 64', '1 block', '55 bytes'], ['56 bytes', 'no longer fits in 64', '2 blocks', 'fit in one'], ['1 MB file', '1,048,576 bytes', '16,385 blocks', 'megabyte']];
      rows.forEach((r, i) => {
        const p = ease.out(clamp((t - S.w(3, r[3]) - (i === 2 ? 0.6 : 0)) / 0.5));
        if (p <= 0) return;
        const y = 290 + i * 100;
        E.panel(c, lx, y - 38, 820, 76, { a: p, r: 10, tint: i === 2 ? C.gold : S.col });
        E.txt(c, r[0], lx + 30, y - 8, { size: 26, w: 800, mono: true, col: C.ink, a: p });
        E.txt(c, r[1], lx + 30, y + 22, { size: 18, w: 600, col: C.dim, a: p });
        E.txt(c, r[2], lx + 790, y, { size: 28, w: 800, al: 'right', col: i === 2 ? C.gold : S.col, a: p });
      });
      const pf = S.pw(3, 'megabyte', 0.6, 0.8);
      E.txt(c, 'blocks = ⌊(L + 8) / 64⌋ + 1   for L bytes', lx + 410, 720, { size: 22, w: 700, mono: true, al: 'center', col: C.dim, a: pf });
    },
  };

  // ================================================================ THE MERKLE-DAMGARD CHAIN
  SC.chain = {
    head: 'The Merkle–Damgård {chain}',
    draw(c, S) {
      const t = S.t;
      const topDim = 1 - 0.6 * S.p(2, 0.6);
      // beat 0: one compression function, with its sizes
      const a0 = S.at(0, 0.6) * topDim;
      const fx = 1180, fy = 300, fw = 200, fh = 120;
      const pIn = S.pw(0, '256-bit state', 0.6), pBlk = S.pw(0, '512-bit block', 0.6), pOut = S.pw(0, 'returns', 0.6);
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
        const words = ['6a09e667', 'bb67ae85', '3c6ef372', 'a54ff53a', '510e527f', '9b05688c', '1f83d9ab', '5be0cd19'];
        const pw = S.pw(1, 'eight 32-bit words', 0.8);
        words.forEach((w, i) => E.txt(c, w, ix + 24 + (i % 4) * 132, iy + 84 + Math.floor(i / 4) * 40, { size: 22, w: 700, mono: true, col: C.ink, a: pIV * clamp(pw * 8 - i) }));
        E.txt(c, 'from √2, √3, √5 … √19: public, nothing hidden', ix + 24, iy + 172, { size: 19, w: 600, col: C.dim, a: pIV * S.pw(1, 'square roots', 0.6) });
        E.arrow(c, [[ix + 560, iy + 100], [770, fy + fh / 2]], S.pw(1, 'square roots', 0.6), { col: C.gold, lw: 2.5, a: pIV, dash: [8, 6] });
      }
      // beats 2-3: the chain
      const pc = S.p(2, 0.6);
      if (pc <= 0) return;
      const y = 680;
      const fxs = [520, 860, 1200];
      const labs = ['block 1', 'block 2', 'last block'];
      E.node(c, 110, y - 45, 190, 90, 'IV', { col: C.gold, a: pc, size: 30, mono: true });
      const travel = clamp((t - S.w(2, 'once per block')) / Math.max(1.5, S.e(2) - S.w(2, 'once per block') - 0.2));
      fxs.forEach((x, i) => {
        const bp = ease.out(clamp((t - S.b(2) - 0.2 - i * 0.35) / 0.5));
        E.chip(c, x, 540, labs[i], { col: C.cyan, size: 22, a: pc * bp, w: 170, hollow: true });
        E.txt(c, '512', x + 46, 588, { size: 18, w: 700, mono: true, col: C.cyan, a: pc * bp });
        E.arrow(c, [[x, 562], [x, y - 52]], bp, { col: C.cyan, lw: 2.5, a: pc * 0.8 });
        E.node(c, x - 60, y - 45, 120, 90, 'f', { col: S.col, a: pc, size: 38, mono: true, hot: travel * 3 > i ? 0.8 : 0 });
      });
      const segs = [[300, y], [460, y], [580, y], [800, y], [920, y], [1140, y], [1260, y], [1420, y]];
      [[300, 458], [580, 798], [920, 1138], [1260, 1418]].forEach(([a, b], i) => {
        E.arrow(c, [[a, y], [b, y]], 1, { col: C.gold, lw: 2.5, a: pc * 0.8 });
        E.txt(c, '256', (a + b) / 2, y - 22, { size: 18, w: 700, mono: true, al: 'center', col: C.gold, a: pc * 0.9 });
      });
      if (travel > 0 && travel < 1) { const pt = E.pointAt(segs, travel); E.dot(c, pt[0], pt[1], 12, C.gold, pc, 22); }
      const pd = S.p(3, 0.6);
      const dg = travel >= 1 ? 1 : 0.3;
      E.panel(c, 1430, y - 55, 380, 110, { a: pc * dg, tint: C.mint, glow: C.mint, glowA: pd * 0.6, r: 18 });
      E.txt(c, 'digest', 1620, y - 18, { size: 24, w: 800, al: 'center', col: C.mint, a: pc * dg });
      E.txt(c, '= the final state', 1620, y + 20, { size: 24, w: 700, mono: true, al: 'center', col: C.ink, a: pc * (travel >= 1 ? 1 : 0) });
      // beat 4: why
      const pw4 = S.p(4, 0.7, 0, ease.back);
      E.chip(c, E.W / 2, 850, 'secure fixed-size f  →  secure hash for any length', { col: S.col, size: 28, a: clamp(pw4), s: 0.6 + 0.4 * pw4 });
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
      E.txt(c, 'W16 … W63 made by rotating, shifting, XORing and adding earlier words', x1, 398, { size: 18, w: 600, al: 'right', col: C.dim, a: a0 * clamp(sweep * 2) });
      // beat 1: eight working words, 64 rounds
      const pR = S.p(1, 0.6);
      if (pR > 0) {
        const ry = 500, rx = 420, bw = 140, gp = 14;
        E.txt(c, 'working state', 150, ry, { size: 22, w: 700, col: C.gold, a: pR });
        E.txt(c, '(8 × 32 bits)', 150, ry + 30, { size: 18, w: 600, col: C.dim, a: pR });
        const names = 'abcdefgh';
        const IVW = ['6a09e667', 'bb67ae85', '3c6ef372', 'a54ff53a', '510e527f', '9b05688c', '1f83d9ab', '5be0cd19'];
        // each round, a and e get new values and every other word shifts one place (b = old a, c = old b, ...)
        const regVal = (r, i) => (r === 0 ? IVW[i] : (i === 0 || i === 4)
          ? Array.from({ length: 8 }, (_, k) => HEX[Math.floor(rnd(r * 8 + i, k + 40) * 16)]).join('')
          : regVal(r - 1, i - 1));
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
        E.txt(c, '+ W' + Math.max(0, rr - 1) + '  + K' + Math.max(0, rr - 1) + '  (Ki: a fixed constant, from the cube root of a prime)', rx, ry + 80, { size: 20, w: 600, mono: true, col: C.dim, a: pR * pRc });
      }
      // beat 2: the operations
      const ops = [['+  mod 2³²', 'addition'], ['rotate', 'rotation'], ['XOR', 'X OR'], ['Ch: choose', 'choose'], ['Maj: majority', 'majority']];
      const pOpsDim = 1 - 0.5 * S.p(3, 0.6);
      ops.forEach((o, i) => {
        const p = ease.back(clamp((t - S.w(2, o[1])) / 0.5));
        if (p <= 0) return;
        E.chip(c, 330 + i * 315, 680, o[0], { col: [C.cyan, C.violet, C.pink, C.orange, C.mint][i], size: 24, mono: i < 3, a: clamp(p) * pOpsDim, s: 0.6 + 0.4 * p, w: 270 });
      });
      // beat 3: feed-forward
      const pF = S.p(3, 0.6);
      if (pF > 0) {
        const y = 790;
        E.chip(c, 400, y, 'incoming state', { col: C.gold, size: 24, a: pF, w: 280 });
        E.txt(c, '+', 600, y, { size: 40, w: 800, al: 'center', col: C.ink, a: pF });
        E.chip(c, 820, y, 'after 64 rounds', { col: S.col, size: 24, a: pF, w: 300 });
        E.txt(c, '=', 1030, y, { size: 40, w: 800, al: 'center', col: C.ink, a: pF });
        E.chip(c, 1230, y, 'new state (256 bits)', { col: C.mint, size: 24, a: pF, w: 320 });
        const p1w = S.pw(3, 'feed-forward', 0.6);
        E.txt(c, 'feed-forward: makes f one-way', 1440, y, { size: 22, w: 700, col: C.gold, a: p1w * (1 - S.p(4, 0.5)) });
        E.arrow(c, [[400, 552], [270, 600], [270, y], [258, y]], S.pw(3, 'added back', 0.8), { col: C.gold, lw: 2.5, a: pF * 0.8, dash: [8, 6], dashOff: -t * 30, head: false });
      }
      // beat 4: SHA-512
      const p4 = S.p(4, 0.6, 0, ease.back);
      E.chip(c, E.W / 2, 872, 'SHA-512: the same design with 64-bit words · 1024-bit blocks · 80 rounds', { col: C.violet, size: 22, a: clamp(p4), s: 0.7 + 0.3 * p4 });
    },
  };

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
      const dimAll = 1 - 0.65 * S.p(4, 0.6);
      const a0 = S.at(0, 0.6) * dimAll;
      // the signed request
      E.txt(c, 'GET /pay?amount=10&sig=5c1e0a…', 120, 240, { size: 26, w: 700, mono: true, col: C.ink, a: a0 });
      E.txt(c, 'sig = SHA-256(secret || "amount=10")    secret: 16 bytes, unknown to the attacker', 120, 280, { size: 20, w: 600, mono: true, col: C.dim, a: a0 });
      // the server's single padded block
      const by = 330, bh = 56;
      const segs = [['secret ????', 230, C.red], ['amount=10', 190, C.cyan], ['80 00 … 00', 300, C.gold], ['len = 200', 190, C.violet]];
      const pPad = S.pw(1, 'write out the padding', 0.6);
      let x = 300;
      segs.forEach((s, i) => {
        const hl = i >= 2 ? pPad : 0;
        E.panel(c, x + 3, by, s[1] - 6, bh, { a: a0, r: 8, tint: s[2], glow: hl > 0 ? s[2] : null, glowA: hl * 0.7, fill: rgba(s[2], 0.12 + 0.18 * hl) });
        E.txt(c, s[0], x + s[1] / 2, by + bh / 2, { size: 21, w: 700, mono: true, al: 'center', col: C.ink, a: a0 });
        x += s[1];
      });
      E.txt(c, 'one 64-byte block', 300, by + bh + 22, { size: 18, w: 600, col: C.dim, a: a0 });
      E.txt(c, '← the attacker can write this part', x + 20, by + bh / 2, { size: 22, w: 700, col: C.gold, a: pPad * (1 - S.p(3, 0.5)) });
      const y = 520;
      E.node(c, 110, y - 45, 150, 90, 'IV', { col: C.gold, a: a0, size: 28, mono: true });
      E.arrow(c, [[260, y], [656, y]], 1, { col: C.gold, lw: 2.5, a: a0 * 0.8 });
      E.arrow(c, [[720, by + bh + 4], [720, y - 50]], 1, { col: C.dim, lw: 2.5, a: a0 * 0.8 });
      E.node(c, 660, y - 45, 120, 90, 'f', { col: S.col, a: a0, size: 38, mono: true, hot: 0.4 });
      E.arrow(c, [[780, y], [1336, y]], 1, { col: C.gold, lw: 2.5, a: a0 * 0.8 });
      const pSig = S.pw(0, 'final state', 0.6);
      E.panel(c, 1340, y - 55, 470, 110, { a: a0, tint: C.mint, glow: C.mint, glowA: pSig * 0.6, r: 18 });
      E.txt(c, 'sig = 5c1e0a…', 1575, y - 18, { size: 24, w: 800, mono: true, al: 'center', col: C.mint, a: a0 });
      E.txt(c, '= the whole final state', 1575, y + 20, { size: 22, w: 700, al: 'center', col: C.ink, a: a0 * pSig });
      // beat 2: the attacker keeps hashing
      const pA = S.p(2, 0.6) * dimAll;
      if (pA > 0) {
        const y2 = 740;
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
        E.txt(c, 'a valid sig, no secret needed', 1230, y2 - 18, { size: 22, w: 800, col: C.red, a: pA * pV });
        E.txt(c, 'for secret||amount=10||padding||&amount=1000000', 1230, y2 + 20, { size: 18, w: 600, mono: true, col: C.ink, a: pA * pV });
        E.check(c, 1770, y2 - 18, 28, C.red, pV, pA * pV);
      }
      // beat 3: the forged request
      const pQ = S.p(3, 0.6, 0.8) * (1 - S.p(4, 0.5));
      E.txt(c, 'GET /pay?amount=10%80%00…%00%C8&amount=1000000&sig=…', E.W / 2, 860, { size: 24, w: 700, mono: true, al: 'center', col: C.ink, a: pQ });
      // beat 4: who is safe
      const p4 = S.p(4, 0.6);
      const chips = [['SHA-256 · SHA-1 · MD5: extendable', C.red, 'Now'], ['SHA-3: a sponge, part of the state stays hidden', C.mint, 'sponge'], ['BLAKE2 / BLAKE3: last block flagged', C.mint, 'Blake']];
      chips.forEach((ch, i) => {
        const p = i === 0 ? p4 : ease.back(clamp((t - S.w(4, ch[2])) / 0.5));
        E.chip(c, [400, 1010, 1550][i], 860, ch[0], { col: ch[1], size: 22, a: clamp(p) * p4, s: 0.6 + 0.4 * p });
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

  // ================================================================ MERKLE TREES
  SC.merkle = {
    head: 'A Merkle tree: one {root} for many blocks',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const names = 'ABCDEFGH';
      // levels: 0 = data blocks, 1 = leaf hashes, 2, 3, 4 = root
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
      // build-up order during beat 0
      const pBuild = (lvl) => clamp((t - 0.3 - lvl * 0.9) / 0.7);
      // beat 1: change C, path lights up
      const pCh = S.p(1, 0.5);
      const onPath = (lvl, i) => i === (lvl <= 1 ? 2 : 2 >> (lvl - 1));
      const pathP = (lvl) => clamp((t - S.w(1, 'Change block C') - 0.6 - (lvl - 1) * 0.35) / 0.4);
      // beat 2: proof siblings
      const pPr = S.p(2, 0.5);
      const sib = { 1: 3, 2: 0, 3: 1 };
      const sibP = (lvl) => clamp((t - S.w(2, 'one sibling hash') - (lvl - 1) * 0.45) / 0.4);
      const dimRest = 1 - 0.55 * pPr;
      for (let lvl = 0; lvl < 5; lvl++) {
        for (let i = 0; i < count[lvl]; i++) {
          const x = lvl === 0 ? lx(i) : (lvl === 1 ? lx(i) : px(lvl, i));
          const y = ys[lvl];
          const pb = pBuild(lvl) * a0;
          if (pb <= 0) continue;
          // edges to children
          if (lvl >= 1) {
            const kids = lvl === 1 ? [[lx(i), ys[0]]] : [0, 1].map(k => [lvl - 1 === 1 ? lx(2 * i + k) : px(lvl - 1, 2 * i + k), ys[lvl - 1]]);
            kids.forEach(([kx, ky]) => E.arrow(c, [[kx, ky - 30], [x, y + 30]], pb, { col: C.faint, lw: 2, head: false, a: 0.8 * dimRest }));
          }
          const isC = lvl >= 1 && onPath(lvl, i);
          const changed = pCh > 0 && (lvl === 0 ? i === 2 : isC && pathP(lvl) > 0.5);
          const isSib = lvl >= 1 && lvl <= 3 && sib[lvl] === i && sibP(lvl) > 0;
          const proofPath = pPr > 0 && (lvl === 0 ? i === 2 : isC);
          let col = lvl === 4 ? C.gold : (lvl === 0 ? C.cyan : S.col);
          let aa = pb;
          if (pPr > 0) { col = isSib ? C.gold : proofPath ? C.mint : col; aa = pb * (isSib || proofPath || lvl === 4 ? 1 : dimRest); }
          else if (changed) col = C.red;
          const w = lvl === 0 ? 90 : (lvl === 4 ? 170 : 130);
          E.node(c, x - w / 2, y - 28, w, 56, label(lvl, i), { col, a: aa, size: lvl === 0 ? 26 : 20, mono: true, hot: (changed && pPr === 0) || isSib ? 0.6 : 0, fill: changed && pPr === 0 ? rgba(C.red, 0.25) : null });
        }
      }
      // labels
      E.txt(c, 'data blocks', 120, ys[0], { size: 18, w: 700, col: C.dim, a: pBuild(0) * a0 });
      E.txt(c, 'leaf hashes', 120, ys[1], { size: 18, w: 700, col: C.dim, a: pBuild(1) * a0 });
      E.txt(c, 'parent = H(left || right)', 120, ys[3], { size: 20, w: 700, mono: true, col: S.col, a: pBuild(2) * a0 * dimRest });
      const pRoot = S.pw(1, 'commits to everything', 0.5) * (1 - pPr);
      E.txt(c, 'change one block → the root changes', 1250, ys[4], { size: 22, w: 700, col: C.red, a: pRoot });
      // beat 2 legend
      E.chip(c, 1500, ys[4] - 4, 'gold: the 3 sibling hashes sent', { col: C.gold, size: 20, a: pPr * sibP(3) });
      E.txt(c, 'green: what the verifier recomputes', 1500, ys[4] + 40, { size: 18, w: 700, al: 'center', col: C.mint, a: pPr * S.pw(2, 'rehashes', 0.5) });
      // beat 3 takeaway
      const p3 = S.p(3, 0.6, 0, ease.back);
      E.chip(c, E.W / 2, 870, 'proof size = log₂(n) hashes:  3 for 8 blocks · 20 for a million', { col: S.col, size: 24, a: clamp(p3), s: 0.7 + 0.3 * p3 });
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
        ['fixed-size, one-way', 'one-way'], ['512-bit blocks chained through f', 'chained'], ['three resistance properties', 'one-way'],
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
