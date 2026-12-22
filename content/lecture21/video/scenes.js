/* Lecture 21 video scenes (File, Disk & Email Encryption). Registered with LV.def(21); see tools/video/README.md.
   Each scene: draw(c, S, E). Every frame is a pure function of S.t. */
(function () {
  'use strict';
  const SC = window.LV.def(21);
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
  // a pop-in panel with a kicker and a line of text, centred at (x, y)
  function card(c, x, y, w, h, kicker, line, col, p, o = {}) {
    if (p <= 0) return;
    c.save(); c.translate(x, y); c.scale(0.8 + 0.2 * p, 0.8 + 0.2 * p);
    const a = clamp(p) * (o.dim == null ? 1 : o.dim);
    E.panel(c, -w / 2, -h / 2, w, h, { tint: col, glow: o.glow ? col : null, glowA: 0.5, a, r: 18 });
    E.txt(c, kicker, 0, -h / 2 + 34, { size: o.ks || 19, w: 800, col, ls: 2, al: 'center', a });
    E.txt(c, line, 0, -h / 2 + 34 + (o.gap || 40), { size: o.size || 24, w: 700, al: 'center', a, mono: o.mono, col: o.lc || C.ink });
    if (o.line2) E.txt(c, o.line2, 0, -h / 2 + 34 + (o.gap || 40) + 34, { size: o.size2 || 20, w: 600, al: 'center', a, col: C.dim });
    c.restore();
  }
  // one sealed chunk: body + tag strip, label inside, optional status under it
  function chunk(c, x, y, w, h, label, col, a, o = {}) {
    if (a <= 0) return;
    cell(c, x, y, w - 26, h, label, col, a, { size: o.size || 19, glow: o.glow, fillA: o.fillA });
    cell(c, x + w - 24, y, 22, h, '', o.tagCol || C.gold, a, { r: 5, fillA: 0.45, glow: o.tagGlow });
  }
  // falling columns of hex bytes (background texture)
  function hexRain(c, t, o) {
    const n = o.n || 28, a0 = o.a == null ? 1 : o.a;
    for (let i = 0; i < n; i++) {
      const x = 80 + (i / (n - 1)) * (E.W - 160) + (rnd(i, 3) - 0.5) * 30;
      const sp = 40 + rnd(i, 4) * 60;
      const len = 6 + Math.floor(rnd(i, 5) * 6);
      const y0 = ((rnd(i, 6) * 1400 + t * sp) % 1400) - 300;
      for (let k = 0; k < len; k++) {
        const y = y0 - k * 34;
        if (y < -20 || y > 1100) continue;
        const ch = HEX[Math.floor(rnd(i * 31 + k + Math.floor(t * 2 + rnd(i, 7) * 9), 8) * 16)] + HEX[Math.floor(rnd(i * 17 + k, 9) * 16)];
        const col = i % 3 === 0 ? C.cyan : i % 3 === 1 ? C.orange : C.pink;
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
      E.txt(c, 'CRYPTOGRAPHY FOR PROGRAMMERS  ·  LECTURE 21', E.W / 2, 228 - (1 - pk) * 10, { size: 24, w: 700, al: 'center', col: C.cyan, ls: 6, a: pk });
      const lines = ['File, Disk &', 'Email Encryption'];
      let k = 0;
      lines.forEach((title, li) => {
        const size = 100;
        const total = E.measure(c, title, size, 800);
        let x = E.W / 2 - total / 2;
        for (let i = 0; i < title.length; i++, k++) {
          const ch = title[i];
          const w = E.measure(c, ch, size, 800);
          const p = back(clamp((t - 0.3 - k * 0.025) / 0.6));
          const col = mixc(mixc(C.cyan, C.orange, clamp(k / 12)), C.pink, clamp((k - 12) / 16));
          c.save();
          c.translate(x + w / 2, 340 + li * 116 + (1 - p) * 40);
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
      c.fillStyle = g; c.fillRect(E.W / 2 - 520 * ul, 532, 1040 * ul, 3);
      c.restore();
      const qs = [
        ['📄', 'Files: stream them', 'Files', C.orange],
        ['✉️', 'Email: cross servers', 'emails', C.gold],
        ['💽', 'Disks: fixed sectors', 'disks', C.pink],
      ];
      qs.forEach((q, i) => {
        const p = back(clamp((t - S.w(0, q[2])) / 0.6));
        if (p <= 0) return;
        const x = 390 + i * 570, y = 720;
        c.save(); c.translate(x, y); c.scale(0.7 + 0.3 * p, 0.7 + 0.3 * p);
        E.panel(c, -230, -80, 460, 160, { tint: q[3], glow: q[3], glowA: 0.6, a: clamp(p), r: 24 });
        E.emoji(c, q[0], 0, -28, 52, clamp(p));
        E.txt(c, q[1], 0, 42, { size: 28, w: 700, al: 'center', a: clamp(p) });
        c.restore();
      });
    },
  };

  // ================================================================ THREE JOBS
  SC.three = {
    head: 'Three jobs, three {constraints}',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      const cols = [C.orange, C.gold, C.pink];
      const heads = ['FILES', 'EMAIL', 'DISKS'];
      const subs = ['gigabytes long', 'through servers you don\'t control', 'sector in = sector out'];
      const keys = ['must be encrypted as a stream', 'end to end, or only hop by hop?', 'no room for a nonce or a tag'];
      for (let i = 0; i < 3; i++) {
        const p = S.p(i, 0.6, 0, back);
        if (p <= 0) continue;
        const x = 110 + i * 580, y = 225, w = 540, h = 620;
        const on = k === i;
        const a = clamp(p) * (on ? 1 : 0.55);
        E.panel(c, x, y, w, h, { tint: cols[i], glow: on ? cols[i] : null, glowA: 0.45, a, r: 22 });
        E.txt(c, heads[i], x + 36, y + 50, { size: 22, w: 800, col: cols[i], ls: 4, a });
        E.txt(c, subs[i], x + 36, y + 92, { size: 22, w: 600, col: C.dim, a });
        const cx = x + w / 2;
        if (i === 0) {
          // a long file streaming through in chunks
          for (let j = 0; j < 7; j++) {
            const u = ((t * 0.35 + j / 7) % 1);
            const yy = y + 160 + u * 330;
            chunk(c, cx - 150, yy, 300, 40, `chunk ${j}`, C.orange, a * Math.sin(u * Math.PI));
          }
        } else if (i === 1) {
          // an envelope hopping through three servers
          const ys = [y + 170, y + 290, y + 410];
          ys.forEach((yy, j) => E.node(c, cx - 120, yy, 240, 70, `mail server ${j + 1}`, { col: C.gold, a, size: 20 }));
          E.arrow(c, [[cx, y + 240], [cx, y + 290]], 1, { col: C.gold, lw: 2, a: a * 0.6 });
          E.arrow(c, [[cx, y + 360], [cx, y + 410]], 1, { col: C.gold, lw: 2, a: a * 0.6 });
          const u = (t * 0.4) % 1;
          E.emoji(c, '✉️', cx + 170, y + 200 + u * 250, 40, a);
        } else {
          // a grid of fixed-size sectors
          for (let r = 0; r < 5; r++) for (let q = 0; q < 6; q++) {
            const hot = (Math.floor(t * 1.5) % 30) === r * 6 + q;
            cell(c, x + 60 + q * 72, y + 160 + r * 62, 62, 50, '', C.pink, a, { fillA: hot ? 0.6 : 0.14, glow: hot ? 1 : 0 });
          }
          E.txt(c, '4096 bytes → 4096 bytes', cx, y + 488, { size: 22, w: 700, mono: true, col: C.pink, al: 'center', a });
        }
        E.para(c, keys[i], x + 36, y + 550, w - 72, { size: 23, w: 700, a, lh: 1.3 });
      }
    },
  };

  // ================================================================ AGE
  SC.age = {
    head: '{age}: hybrid encryption for files',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 4);
      const p0 = S.p(0, 0.6, 0, back);
      // the file key
      c.save(); c.translate(960, 270); c.scale(0.8 + 0.2 * p0, 0.8 + 0.2 * p0);
      E.panel(c, -250, -45, 500, 90, { tint: C.gold, glow: C.gold, glowA: 0.5, a: clamp(p0), r: 45 });
      E.emoji(c, '🔑', -195, 0, 42, clamp(p0));
      E.txt(c, 'file key: random, per file', 20, 0, { size: 26, w: 800, col: C.gold, al: 'center', a: clamp(p0) });
      c.restore();
      E.chip(c, 1560, 270, 'hybrid, as in Lecture 13', { col: S.col, size: 20, a: S.pw(0, 'hybrid', 0.6) });
      // header
      const ph = S.p(1, 0.6);
      E.panel(c, 110, 380, 800, 470, { tint: S.col, a: Math.max(ph, S.p(2, 0.6)), r: 20 });
      E.txt(c, 'HEADER', 140, 420, { size: 20, w: 800, col: S.col, ls: 3, a: ph });
      E.arrow(c, [[800, 315], [520, 380]], ph, { col: C.gold, lw: 3 });
      const rows = [
        [1, 'X25519', 'recipient public key  age1ql3z…', 'X twenty-five', C.cyan],
        [2, 'scrypt', 'passphrase (slow KDF, Lecture 10)', 'passphrase', C.violet],
      ];
      rows.forEach((r, i) => {
        const p = S.pw(r[0], r[3], 0.6, 0, back);
        if (p <= 0) return;
        const y = 470 + i * 140;
        const a = clamp(p) * (k === r[0] ? 1 : 0.7);
        E.node(c, 140, y, 190, 100, r[1], { col: r[4], a, size: 24 });
        E.txt(c, r[2], 355, y + 30, { size: 20, w: 600, col: C.dim, a });
        cell(c, 355, y + 55, 300, 42, 'wrapped file key', C.gold, a, { size: 18, mono: false });
        E.check(c, 700, y + 76, 22, r[4], clamp(p), a);
      });
      E.chip(c, 510, 800, 'header protected by an HMAC (Lecture 5)', { col: C.orange, size: 19, a: S.p(2, 0.6, 1.2) });
      // payload
      const pp = S.p(3, 0.6);
      E.panel(c, 980, 380, 830, 470, { tint: C.mint, a: pp, r: 20 });
      E.txt(c, 'PAYLOAD', 1010, 420, { size: 20, w: 800, col: C.mint, ls: 3, a: pp });
      E.arrow(c, [[1120, 315], [1300, 380]], pp, { col: C.gold, lw: 3 });
      for (let i = 0; i < 6; i++) {
        const q = clamp((t - S.b(3) - 0.3 - i * 0.18) / 0.4);
        const yy = 460 + i * 58;
        const shimmer = 0.5 + 0.5 * Math.sin(t * 3 - i);
        chunk(c, 1030, yy, 500, 46, i < 5 ? `64 KiB  ${hexStr(10, 40 + i)}` : `last  ${hexStr(6, 47)}`, C.mint, q, { size: 18, tagGlow: shimmer * 0.6 });
      }
      E.txt(c, 'ChaCha20-', 1690, 560, { size: 24, w: 800, col: C.mint, al: 'center', a: pp });
      E.txt(c, 'Poly1305', 1690, 595, { size: 24, w: 800, col: C.mint, al: 'center', a: pp });
      E.txt(c, 'per chunk', 1690, 640, { size: 20, w: 600, col: C.dim, al: 'center', a: pp });
    },
  };

  // ================================================================ CHUNKS
  SC.chunks = {
    head: 'Why {chunks}, and the danger',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      // beat 0: one huge AEAD
      const p0 = S.p(0, 0.6);
      const a0 = p0 * (1 - 0.6 * S.p(1));
      E.txt(c, 'ONE AEAD CALL', 110, 250, { size: 20, w: 800, col: S.col, ls: 3, a: a0 });
      const fill = clamp((t - 0.4) / 3);
      cell(c, 110, 280, 1500 * fill, 70, fill > 0.3 ? '10 GB of plaintext, all held in memory' : '', C.orange, a0, { size: 21, mono: false, fillA: 0.14 });
      cell(c, 1620, 280, 40, 70, '', C.gold, a0 * S.pw(0, 'single tag', 0.5), { fillA: 0.5, glow: 1 });
      E.txt(c, 'the only tag', 1700, 315, { size: 20, w: 700, col: C.gold, a: a0 * S.pw(0, 'single tag', 0.5) });
      E.txt(c, 'nothing can be trusted until the very end', 860, 395, { size: 22, w: 600, col: C.dim, al: 'center', a: a0 * S.pw(0, 'trusted', 0.5) });
      // beat 1: independent chunks, reordered
      const p1 = S.p(1, 0.6);
      E.txt(c, 'INDEPENDENT CHUNKS', 110, 480, { size: 20, w: 800, col: S.col, ls: 3, a: p1 });
      const sw = ease.inOut(S.pw(1, 'swapped', 0.9));
      const drop = ease.inOut(S.pw(2, 'cut the last', 1.0));
      const CW = 280;
      for (let i = 0; i < 5; i++) {
        let x = 110 + i * (CW + 20);
        let y = 520;
        if (i === 1) { x = lerp(x, x + CW + 20, sw); y -= Math.sin(sw * Math.PI) * 50; }
        if (i === 2) { x = lerp(x, x - CW - 20, sw); y += Math.sin(sw * Math.PI) * 50; }
        let a = p1;
        if (i === 4) { x += drop * 260; a *= 1 - drop; }
        const hot = (i === 1 || i === 2) && sw > 0 && k === 1;
        chunk(c, x, y, CW, 70, `chunk ${i}`, hot ? C.pink : C.orange, a, { size: 22, glow: hot ? 1 : 0 });
        const ok = clamp((t - S.w(1, 'still decrypts')) / 0.4);
        if (i < 4 || drop < 0.5) E.check(c, x + CW / 2 - 13, y + 110, 22, C.mint, ok, a);
      }
      const pr = S.pw(1, 'still decrypts', 0.6, 0, back);
      E.chip(c, 560, 700, 'reordered: every chunk still decrypts', { col: C.pink, size: 22, a: clamp(pr) * (k === 1 ? 1 : 0.5) });
      const pt = S.pw(2, 'looks complete', 0.6, 0, back);
      E.chip(c, 1250, 790, 'truncated: the short file looks complete', { col: C.red, size: 26, a: clamp(pt), s: 0.7 + 0.3 * pt });
    },
  };

  // ================================================================ STREAM (index + final flag)
  SC.stream = {
    head: 'Bind the {index} and a {final flag}',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      const CW = 300;
      const label = (i, last) => `i=${i} final=${last ? 1 : 0}`;
      // row A: swap
      const pa = S.p(0, 0.6);
      const aA = pa * (k === 2 ? 0.45 : 1);
      E.txt(c, 'SEALED WITH', 110, 245, { size: 19, w: 800, col: S.col, ls: 3, a: aA });
      const sw = ease.inOut(S.pw(1, 'swap two', 0.9));
      for (let i = 0; i < 5; i++) {
        let x = 110 + i * (CW + 20), y = 280;
        if (i === 1) { x = lerp(x, x + CW + 20, sw); y -= Math.sin(sw * Math.PI) * 40; }
        if (i === 2) { x = lerp(x, x - CW - 20, sw); y += Math.sin(sw * Math.PI) * 40; }
        const q = clamp((t - 0.2 - i * 0.15) / 0.4);
        const last = i === 4;
        const fl = S.pw(1, 'final flag', 0.6);
        const col = last && fl > 0 ? C.gold : C.orange;
        chunk(c, x, y, CW, 64, `chunk ${i}`, col, aA * q, { size: 21, glow: last ? fl * 0.8 : 0 });
        E.txt(c, label(i, last), x + (CW - 26) / 2, y + 92, { size: 18, w: 600, mono: true, col: last ? mixc(C.dim, C.gold, fl) : C.dim, al: 'center', a: aA * q * S.pw(0, 'authenticated data', 0.6) });
        const bad = clamp((t - S.w(1, 'tags fail')) / 0.4);
        if ((i === 1 || i === 2) && sw > 0.99) E.cross(c, x + CW / 2 - 13, y + 135, 22, C.red, bad, aA);
      }
      E.chip(c, 1580, 245, 'AAD: file ID ‖ index ‖ final', { col: S.col, size: 19, a: aA * S.pw(0, 'authenticated data', 0.6) });
      // row B: truncation
      const pb = S.p(2, 0.6);
      E.txt(c, 'TRUNCATED: THE READER SEES 4 CHUNKS', 110, 520, { size: 19, w: 800, col: C.pink, ls: 3, a: pb });
      const drop = ease.inOut(S.pw(2, 'Drop the last', 0.9));
      for (let i = 0; i < 5; i++) {
        let x = 110 + i * (CW + 20), a = pb;
        if (i === 4) { x += drop * 200; a *= 1 - drop; }
        chunk(c, x, 555, CW, 64, `chunk ${i}`, i === 4 ? C.gold : C.orange, a, { size: 21 });
      }
      const pe = S.pw(2, 'sealed as not final', 0.6);
      const x3 = 110 + 3 * (CW + 20);
      E.panel(c, x3 - 260, 650, 580, 150, { tint: C.red, glow: C.red, glowA: 0.4, a: pe, r: 18 });
      E.txt(c, 'reader expects  final=1', x3 - 230, 695, { size: 21, w: 700, mono: true, col: C.ink, a: pe });
      E.txt(c, 'sealed with     final=0', x3 - 230, 735, { size: 21, w: 700, mono: true, col: C.gold, a: pe });
      E.cross(c, x3 + 270, 715, 28, C.red, S.pw(2, 'tag fails', 0.5), pe);
      E.arrow(c, [[x3 + 137, 640], [x3 + 137, 652]], pe, { col: C.red, lw: 3 });
      const pc = S.pw(2, 'truncation is caught', 0.6, 0, back);
      E.chip(c, 560, 740, 'truncation is caught', { col: C.mint, size: 28, a: clamp(pc), s: 0.7 + 0.3 * pc });
    },
  };

  // ================================================================ PGP
  SC.pgp = {
    head: '{PGP}: hybrid encryption and the web of trust',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 4);
      const aL = S.p(0, 0.6) * (k >= 2 ? 0.55 : 1);
      E.panel(c, 100, 220, 820, 620, { tint: S.col, a: aL, r: 22 });
      E.txt(c, 'ONE MESSAGE, THREE RECIPIENTS', 130, 262, { size: 19, w: 800, col: S.col, ls: 3, a: aL });
      E.txt(c, 'OpenPGP  ·  gpg', 130, 300, { size: 21, w: 600, col: C.dim, mono: true, a: aL });
      const p1 = S.p(1, 0.6);
      cell(c, 140, 350, 230, 70, 'message', C.ink, aL * S.p(0, 0.6, 0.6), { size: 22, mono: false, fillA: 0.08 });
      E.arrow(c, [[380, 385], [460, 385]], p1, { col: S.col, lw: 3, a: aL });
      cell(c, 470, 340, 200, 90, 'session key', C.gold, aL * p1, { size: 22, mono: false, glow: 0.5 });
      E.arrow(c, [[680, 385], [740, 385]], p1, { col: S.col, lw: 3, a: aL });
      cell(c, 750, 350, 140, 70, hexStr(8, 9), C.cyan, aL * p1, { size: 18 });
      E.txt(c, 'body, encrypted once', 820, 450, { size: 18, w: 600, col: C.dim, al: 'center', a: aL * p1 });
      const names = ['Alice', 'Bob', 'Carol'];
      names.forEach((n, i) => {
        const q = S.pw(1, 'each recipient', 0.5, i * 0.25, back);
        if (q <= 0) return;
        const y = 520 + i * 100;
        E.arrow(c, [[570, 435], [570, y + 35], [620, y + 35]], clamp(q), { col: C.gold, lw: 2, a: aL * 0.8 });
        cell(c, 630, y, 260, 70, `key for ${n}`, C.gold, aL * clamp(q), { size: 20, mono: false });
        E.txt(c, `${n}'s public key`, 140, y + 35, { size: 20, w: 600, col: C.dim, a: aL * clamp(q) });
      });
      // web of trust
      const p2 = S.p(2, 0.6);
      const aR = p2 * (k >= 3 ? 0.6 : 1);
      E.panel(c, 980, 220, 840, 400, { tint: C.violet, a: aR, r: 22 });
      E.txt(c, 'WEB OF TRUST', 1010, 262, { size: 19, w: 800, col: C.violet, ls: 3, a: aR });
      const nodes = [[1180, 360, 'you'], [1420, 320, 'Dana'], [1660, 380, 'Eve'], [1300, 530, 'Raj'], [1580, 540, 'Lin']];
      const edges = [[0, 1], [1, 2], [0, 3], [3, 4], [1, 4]];
      edges.forEach((e, i) => {
        const q = clamp((t - S.w(2, 'sign each other') - i * 0.25) / 0.6);
        const A = nodes[e[0]], B = nodes[e[1]];
        E.arrow(c, [[A[0], A[1]], [B[0], B[1]]], q, { col: C.violet, lw: 2.5, a: aR, head: 0 });
        if (q > 0.6) {
          const mx = (A[0] + B[0]) / 2, my = (A[1] + B[1]) / 2;
          E.emoji(c, '✍️', mx, my - 18, 26, aR);
        }
      });
      nodes.forEach((n) => {
        E.dot(c, n[0], n[1], 30, n[2] === 'you' ? C.gold : C.violet, aR * 0.35, 0.5);
        E.ring(c, n[0], n[1], 30, n[2] === 'you' ? C.gold : C.violet, 2.5, aR);
        E.txt(c, n[2], n[0], n[1], { size: 18, w: 700, al: 'center', a: aR });
      });
      // hard to use
      const issues = [['keys managed by hand', 'manage keys'], ['no forward secrecy', 'forward secrecy'], ['subject lines in the clear', 'subject lines']];
      issues.forEach((it, i) => {
        const q = S.pw(3, it[1], 0.5, 0, back);
        E.chip(c, 1400, 680 + i * 62, it[0], { col: C.pink, size: 22, a: clamp(q), s: 0.75 + 0.25 * q });
      });
    },
  };

  // ================================================================ SIGNING AND S/MIME
  SC.smime = {
    head: 'PGP {signatures} live on; {S/MIME} uses X.509',
    draw(c, S) {
      const k = cur(S, 2);
      const aL = S.p(0, 0.6) * (k === 1 ? 0.55 : 1);
      E.panel(c, 100, 220, 700, 600, { tint: S.col, a: aL, r: 22 });
      E.txt(c, 'WHERE PGP SIGNING IS COMMON', 130, 262, { size: 19, w: 800, col: S.col, ls: 3, a: aL });
      const items = [
        ['📦', 'Linux package repositories', 'apt and rpm metadata, signed', 'package'],
        ['🏷️', 'Signed Git tags and commits', 'git tag -s  ·  git commit -S', 'Git tags'],
      ];
      items.forEach((it, i) => {
        const q = S.pw(0, it[3], 0.6, 0, back);
        if (q <= 0) return;
        const y = 320 + i * 240;
        E.panel(c, 140, y, 620, 200, { tint: S.col, a: aL * clamp(q), r: 18 });
        E.emoji(c, it[0], 210, y + 100, 56, aL * clamp(q));
        E.txt(c, it[1], 280, y + 80, { size: 26, w: 800, a: aL * clamp(q) });
        E.txt(c, it[2], 280, y + 125, { size: 20, w: 600, mono: i === 1, col: C.dim, a: aL * clamp(q) });
      });
      const pr = S.p(1, 0.6);
      const rows = [
        ['Trust', 'web of trust', 'X.509 + CA (Lecture 16)'],
        ['Common in', 'open source', 'companies, managed mail'],
        ['Encrypts', 'hybrid, per recipient', 'hybrid, per recipient'],
        ['Signs', 'yes', 'yes'],
      ];
      E.table(c, 860, 290, [{ w: 200, al: 'left' }, { w: 330, al: 'left' }, { w: 430, al: 'left' }],
        rows.map((r, i) => ({ cells: r, hl: i === 0 ? C.gold : null, hlA: i === 0 ? 0.6 * S.pw(1, 'certificates', 0.6) : 0, a: clamp((S.t - S.b(1) - 0.2 - i * 0.2) / 0.4) })),
        { header: ['', 'PGP', 'S/MIME'], rh: 76, size: 22, a: pr });
    },
  };

  // ================================================================ EMAIL IN TRANSIT VS END TO END
  SC.transit = {
    head: 'Email: {in transit} vs {end to end}',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      const xs = [210, 700, 1220, 1710];
      const labs = ['sender', 'mail server A', 'mail server B', 'recipient'];
      function row(y, a, mode) {
        xs.forEach((x, i) => E.node(c, x - 125, y - 45, 250, 90, labs[i], { col: i === 0 || i === 3 ? C.cyan : C.gold, a, size: 21 }));
        for (let i = 0; i < 3; i++) {
          const x1 = xs[i] + 130, x2 = xs[i + 1] - 130;
          const stripped = mode === 'tls' && i === 1 && S.pw(1, 'deletes', 0.5) > 0;
          const col = stripped ? C.red : mode === 'tls' ? C.cyan : C.gold;
          E.arrow(c, [[x1, y], [x2, y]], 1, { col, lw: 3, a, dash: stripped ? [8, 8] : null });
          E.txt(c, stripped ? 'plaintext' : mode === 'tls' ? 'TLS' : '', (x1 + x2) / 2, y - 26, { size: 19, w: 700, col, al: 'center', a });
        }
      }
      // row 1: STARTTLS
      const p0 = S.p(0, 0.6);
      const a1 = p0 * (k === 2 ? 0.6 : 1);
      E.txt(c, 'STARTTLS: HOP BY HOP', 90, 245, { size: 19, w: 800, col: C.cyan, ls: 3, a: a1 });
      row(340, a1, 'tls');
      // the message is readable at each server
      [1, 2].forEach((i) => E.txt(c, 'readable here', xs[i], 420, { size: 19, w: 700, col: C.pink, al: 'center', a: a1 * S.pw(2, 'still sees', 0.5) }));
      // moving envelope on row 1
      const u = (t * 0.25) % 1;
      E.emoji(c, '✉️', lerp(xs[0], xs[3], u), 290, 30, a1 * 0.9);
      // attacker
      const pa = S.pw(1, 'attacker', 0.6, 0, back);
      E.emoji(c, '🦹', (xs[1] + xs[2]) / 2, 455, 48, clamp(pa) * a1);
      E.txt(c, 'removes the STARTTLS offer', (xs[1] + xs[2]) / 2, 505, { size: 19, w: 700, col: C.red, al: 'center', a: clamp(pa) * a1 });
      E.chip(c, 1500, 500, 'MTA-STS / DANE: TLS required', { col: C.mint, size: 20, a: S.pw(1, 'required', 0.6) * a1 });
      // row 2: end to end
      const p2 = S.p(2, 0.6);
      E.txt(c, 'END TO END: PGP OR S/MIME', 90, 600, { size: 19, w: 800, col: C.gold, ls: 3, a: p2 });
      row(700, p2, 'e2e');
      const u2 = clamp((t - S.w(2, 'end-to-end')) / 3);
      if (p2 > 0) {
        const x = lerp(xs[0] + 130, xs[3] - 130, u2);
        cell(c, x - 70, 612, 140, 46, hexStr(6, 21), C.gold, p2, { size: 18, glow: 0.8 });
      }
      [1, 2].forEach((i) => E.txt(c, 'ciphertext only', xs[i], 780, { size: 19, w: 700, col: C.mint, al: 'center', a: p2 * S.pw(2, 'hides it', 0.5) }));
    },
  };

  // ================================================================ XTS
  SC.xts = {
    head: 'Disks: no room for a nonce, so {XTS}',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 4);
      const aT = S.p(0, 0.6) * (k >= 2 ? 0.55 : 1);
      // top: sector in -> XTS -> sector out
      cell(c, 110, 260, 380, 90, 'sector  4096 bytes', C.ink, aT, { size: 22, fillA: 0.08 });
      E.arrow(c, [[500, 305], [600, 305]], aT, { col: S.col, lw: 3 });
      const pX = S.pw(1, 'tweakable', 0.6);
      E.node(c, 610, 245, 300, 120, pX > 0 ? 'XTS-AES' : 'encrypt', { col: S.col, a: aT, size: 26, sub: pX > 0 ? 'key + tweak' : '' });
      E.arrow(c, [[920, 305], [1020, 305]], aT, { col: S.col, lw: 3 });
      cell(c, 1030, 260, 380, 90, 'sector  4096 bytes', C.pink, aT, { size: 22 });
      // no room for nonce / tag
      const pn = S.pw(1, 'no room for a nonce', 0.5, 0, back);
      const pt = S.pw(1, 'no room for a tag', 0.5, 0, back);
      cell(c, 1430, 260, 160, 90, '+ nonce', C.dim, aT * clamp(pn), { size: 20, dash: [6, 6], fillA: 0.04 });
      cell(c, 1610, 260, 160, 90, '+ tag', C.dim, aT * clamp(pt), { size: 20, dash: [6, 6], fillA: 0.04 });
      E.cross(c, 1510, 305, 30, C.red, clamp(pn), aT);
      E.cross(c, 1690, 305, 30, C.red, clamp(pt), aT);
      // middle: tweak = sector number
      const p2 = S.p(2, 0.6);
      const a2 = p2 * (k === 3 ? 0.55 : 1);
      E.txt(c, 'TWEAK = SECTOR NUMBER', 110, 420, { size: 19, w: 800, col: S.col, ls: 3, a: a2 });
      [[7, 31], [8, 32]].forEach((s, i) => {
        const y = 450 + i * 80;
        E.txt(c, `sector #${s[0]}`, 110, y + 30, { size: 21, w: 700, mono: true, col: C.gold, a: a2 });
        cell(c, 290, y, 330, 60, 'AAAA AAAA AAAA …', C.ink, a2, { size: 20, fillA: 0.08 });
        E.arrow(c, [[630, y + 30], [720, y + 30]], a2, { col: S.col, lw: 2.5 });
        cell(c, 730, y, 380, 60, hexStr(20, s[1]), C.pink, a2 * clamp((t - S.w(2, 'encrypts differently')) / 0.5), { size: 20 });
      });
      E.chip(c, 1450, 520, 'same data, different ciphertext', { col: C.mint, size: 22, a: S.pw(2, 'encrypts differently', 0.6) * a2 });
      // bottom: no integrity
      const p3 = S.p(3, 0.6);
      E.txt(c, 'THE PRICE', 110, 660, { size: 19, w: 800, col: C.red, ls: 3, a: p3 });
      const flip = S.pw(3, 'changed block', 0.5);
      for (let i = 0; i < 6; i++) {
        const hot = i === 2 && flip > 0;
        cell(c, 110 + i * 120, 690, 110, 56, hot ? hexStr(4, 70) : hexStr(4, 60 + i), hot ? C.red : C.pink, p3, { size: 18, glow: hot ? 1 : 0 });
        const g = S.pw(3, 'garbage', 0.5);
        cell(c, 110 + i * 120, 770, 110, 56, i === 2 ? '?#%@' : 'AAAA', i === 2 ? C.red : C.ink, p3 * g, { size: 18, fillA: 0.08 });
      }
      E.txt(c, 'ciphertext (one block changed)', 860, 718, { size: 19, w: 600, col: C.dim, a: p3 * flip });
      E.txt(c, 'decrypts: garbage, no error', 860, 798, { size: 19, w: 600, col: C.red, a: p3 * S.pw(3, 'garbage', 0.5) });
      E.chip(c, 1530, 740, 'same data, same sector: same ciphertext', { col: C.gold, size: 20, a: S.pw(3, 'always looks', 0.6) });
    },
  };

  // ================================================================ UNLOCK + EVIL MAID
  SC.unlock = {
    head: 'Unlocking the disk, and the {evil maid}',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 4);
      const aL = S.p(0, 0.6) * (k >= 2 ? 0.55 : 1);
      E.panel(c, 100, 220, 780, 560, { tint: S.col, a: aL, r: 22 });
      E.txt(c, 'UNLOCKING', 130, 262, { size: 19, w: 800, col: S.col, ls: 3, a: aL });
      // the disk key in the middle
      cell(c, 560, 420, 280, 100, 'disk key', C.gold, aL, { size: 24, mono: false, glow: 0.6 });
      E.txt(c, 'random', 700, 545, { size: 19, w: 600, col: C.dim, al: 'center', a: aL });
      const pp = S.pw(0, 'A password', 0.5);
      cell(c, 140, 310, 180, 70, 'password', C.ink, aL * pp, { size: 20, mono: false, fillA: 0.08 });
      E.node(c, 345, 305, 150, 80, 'slow KDF', { col: C.violet, a: aL * pp, size: 20 });
      E.arrow(c, [[500, 345], [560, 345], [600, 415]], pp, { col: C.violet, lw: 3, a: aL });
      const ph = S.pw(0, 'held in hardware', 0.5);
      E.node(c, 140, 560, 300, 100, 'TPM / secure chip', { col: C.cyan, a: aL * ph, size: 21 });
      E.arrow(c, [[445, 610], [600, 610], [640, 525]], ph, { col: C.cyan, lw: 3, a: aL });
      const p1 = S.p(1, 0.6);
      E.txt(c, 'releases the key only to an unmodified boot', 140, 700, { size: 20, w: 600, col: C.cyan, a: aL * p1 });
      E.txt(c, 'and limits password guesses', 140, 735, { size: 20, w: 600, col: C.cyan, a: aL * S.pw(1, 'limit', 0.5) });
      // evil maid: a laptop with boot code and encrypted disk
      const p2 = S.p(2, 0.6);
      const aR = p2;
      E.panel(c, 940, 220, 880, 560, { tint: C.red, a: aR, r: 22 });
      E.txt(c, 'EVIL MAID', 970, 262, { size: 19, w: 800, col: C.red, ls: 3, a: aR });
      const tamper = S.pw(2, 'alters', 0.8);
      cell(c, 990, 320, 360, 120, tamper > 0.5 ? 'boot code + logger' : 'boot code', tamper > 0.5 ? C.red : C.ink, aR, { size: 22, mono: false, fillA: tamper > 0.5 ? 0.3 : 0.08, glow: tamper });
      E.txt(c, 'not encrypted', 1170, 465, { size: 19, w: 600, col: C.dim, al: 'center', a: aR });
      cell(c, 1380, 320, 400, 120, 'encrypted disk', C.pink, aR, { size: 22, mono: false });
      // the maid walks in and out
      const mx = lerp(1840, 1170, ease.inOut(clamp((t - S.b(2)) / 1.4))) + lerp(0, 600, ease.inOut(clamp((t - S.w(2, 'record')) / 1.4)));
      E.emoji(c, '🦹', mx, 540, 56, aR * (1 - clamp((t - S.w(2, 'record') - 1.2) / 0.5)));
      const pc = S.pw(2, 'record', 0.6);
      E.txt(c, 'next login: the password is recorded', 1380, 640, { size: 22, w: 700, col: C.red, al: 'center', a: aR * pc });
      // defences
      const defs = [['verified boot', 'Verified boot'], ['keys bound to the boot state', 'hardware-held'], ['running + unlocked = plaintext', 'running']];
      defs.forEach((d, i) => {
        const q = S.pw(3, d[1], 0.5, 0, back);
        E.chip(c, 380 + i * 580, 840, d[0], { col: i === 2 ? C.pink : C.mint, size: 22, a: clamp(q), s: 0.75 + 0.25 * q });
      });
    },
  };

  // ================================================================ ENCRYPTION AT REST
  SC.cloud = {
    head: 'Cloud "encryption {at rest}"',
    draw(c, S) {
      const t = S.t;
      const p0 = S.p(0, 0.6);
      E.panel(c, 640, 230, 640, 470, { tint: S.col, a: p0, r: 26 });
      E.emoji(c, '☁️', 700, 280, 44, p0);
      E.txt(c, 'STORAGE SERVICE', 740, 282, { size: 20, w: 800, col: S.col, ls: 3, a: p0 });
      for (let i = 0; i < 4; i++) {
        const x = 690 + i * 140;
        const lk = clamp((t - S.w(0, 'encrypts') - i * 0.2) / 0.5);
        E.cyl(c, x + 55, 450, 100, 130, { col: C.pink, a: p0, fillP: 0.6 });
        E.emoji(c, '🔒', x + 105, 515, 36, p0 * (lk > 0.5 ? 1 : 0));
      }
      E.node(c, 790, 580, 340, 80, 'decrypts on request', { col: C.violet, a: p0 * S.p(2, 0.6), size: 21 });
      // stolen drive: ciphertext
      const p1 = S.p(1, 0.6);
      const dx = lerp(0, -470, ease.inOut(clamp((t - S.b(1)) / 1.2)));
      if (p1 > 0) { E.cyl(c, 1105 + dx * 1.6, 450, 100, 130, { col: C.pink, a: p1, fillP: 0.6 }); E.emoji(c, '🔒', 1155 + dx * 1.6, 515, 36, p1); }
      E.emoji(c, '🦹', 260, 330, 48, p1);
      E.txt(c, 'stolen drive', 260, 560, { size: 22, w: 700, al: 'center', a: p1 });
      E.txt(c, 'only ciphertext', 260, 600, { size: 22, w: 700, col: C.mint, al: 'center', a: S.p(1, 0.6, 1.0) });
      E.check(c, 260, 660, 26, C.mint, S.p(1, 0.6, 1.2), p1);
      // leaked key: plaintext
      const p2 = S.p(2, 0.6);
      E.emoji(c, '🔑', 1640, 330, 48, p2);
      E.txt(c, 'leaked access key', 1640, 390, { size: 22, w: 700, al: 'center', a: p2 });
      E.arrow(c, [[1500, 420], [1140, 600]], S.pw(2, 'leaked', 0.6), { col: C.red, lw: 3 });
      const pp = S.pw(2, 'gets plaintext', 0.6);
      E.arrow(c, [[1140, 640], [1520, 620]], pp, { col: C.red, lw: 3 });
      cell(c, 1530, 580, 230, 80, 'plaintext', C.red, pp, { size: 22, mono: false, glow: 0.8 });
      const pc = S.pw(2, 'encrypt on the client', 0.6, 0, back);
      E.chip(c, 960, 800, 'want more? encrypt on the client before upload', { col: C.mint, size: 26, a: clamp(pc), s: 0.7 + 0.3 * pc });
    },
  };

  // ================================================================ JAVA
  const CODE = [
    'static byte[] aad(byte[] fileId, long index, boolean last) {',
    '    return ByteBuffer.allocate(25).put(fileId).putLong(index)',
    '            .put((byte) (last ? 1 : 0)).array();',
    '}',
    '',
    'for (int i = 0; i < n; i++) {',
    '    byte[] nonce = new byte[12];',
    '    RNG.nextBytes(nonce);                     // fresh per chunk',
    '    Cipher c = Cipher.getInstance("AES/GCM/NoPadding");',
    '    c.init(Cipher.ENCRYPT_MODE, key, new GCMParameterSpec(128, nonce));',
    '    c.updateAAD(aad(fileId, i, i == n - 1));  // final flag on the last',
    '    int from = i * CHUNK, len = Math.min(CHUNK, data.length - from);',
    '    byte[] ct = c.doFinal(data, from, len);   // ciphertext || tag',
    '    chunks.add(ByteBuffer.allocate(12 + ct.length).put(nonce).put(ct).array());',
    '}',
    '',
    '// reader: boolean last = i == chunks.size() - 1;',
    'c.updateAAD(aad(fileId, i, last));',
    'out.writeBytes(c.doFinal(box, 12, box.length - 12));  // AEADBadTagException',
  ];
  SC.java = {
    head: 'Chunked AES-GCM in {Java}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const k = cur(S, 3);
      const hl = {};
      const ranges = [[5, 9], [0, 2], [16, 18]];
      for (let i = ranges[k][0]; i <= ranges[k][1]; i++) hl[i] = S.col;
      if (k === 1) hl[10] = S.col;
      const lens = CODE.map((l) => l.length + 1);
      const upto = (n) => lens.slice(0, n).reduce((s, v) => s + v, 0);
      const target = [upto(15), upto(15), upto(19)];
      const prev = k === 0 ? 0 : target[k - 1];
      const reveal = Math.floor(lerp(prev, target[k], clamp((t - S.b(k)) / 1.6)));
      E.codeCard(c, CODE, 90, 215, 1260, { size: 18, title: 'ChunkedGcm.java', hl, hlW: 1220, col: S.col, glow: true, a: a0, reveal });
      const RX = 1600;
      const notes = [
        [0, 'fresh 12-byte nonce', 'one Cipher call per chunk', 'fresh', C.violet],
        [1, 'file ID ‖ index ‖ final', 'reorder, splice, truncate: all fail', 'file I D', C.gold],
        [2, 'drop the last chunk', 'AEADBadTagException: Tag mismatch', 'Drop the last', C.red],
      ];
      notes.forEach((n, i) => {
        const p = S.pw(n[0], n[3], 0.5, 0, back);
        if (p <= 0) return;
        const y = 240 + i * 190;
        c.save(); c.translate(RX, y + 70); c.scale(0.8 + 0.2 * p, 0.8 + 0.2 * p);
        E.panel(c, -225, -75, 450, 150, { tint: n[4], a: clamp(p) * (k === n[0] ? 1 : 0.55), r: 18 });
        E.txt(c, n[1], -200, -22, { size: 22, w: 800, col: n[4], a: clamp(p), mono: true });
        E.para(c, n[2], -200, 18, 410, { size: 18, w: 600, col: C.dim, a: clamp(p), lh: 1.3 });
        c.restore();
      });
    },
  };

  // ================================================================ WHERE YOU'LL MEET IT
  SC.meet = {
    head: "Where you'll {meet} it",
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      const items = [
        ['🗄️', 'Backups and exports', 'age to a recipient key kept offline', 0, 'backups', 'age -r age1ql3z… dump.sql > dump.sql.age'],
        ['💻', 'Laptop policy', 'full-disk encryption, hardware keys, locked screens', 1, 'laptop', 'XTS-AES + TPM, recovery key escrowed'],
        ['✍️', 'Signed releases', 'check the signature before you trust it', 2, 'signed releases', 'gpg --verify  ·  git tag -v v1.4.2'],
      ];
      items.forEach((it, i) => {
        const p = S.pw(it[3], it[4], 0.6, 0, back);
        if (p <= 0) return;
        const x = 130 + i * 560, y = 240;
        const on = k === it[3];
        c.save(); c.translate(x + 250, y + 260); c.scale(0.8 + 0.2 * p, 0.8 + 0.2 * p);
        E.panel(c, -250, -260, 500, 520, { tint: C.mint, glow: on ? C.mint : null, glowA: 0.5, a: clamp(p) * (on ? 1 : 0.6), r: 22 });
        E.emoji(c, it[0], 0, -170, 64, clamp(p));
        E.txt(c, it[1], 0, -80, { size: 29, w: 800, al: 'center', a: clamp(p) });
        E.para(c, it[2], -210, -30, 420, { size: 22, w: 600, col: C.dim, a: clamp(p), lh: 1.36 });
        const u = ((t + i * 0.7) % 3) / 3;
        cell(c, -220, 110, 440, 70, '', C.mint, clamp(p) * (0.6 + 0.4 * Math.sin(u * Math.PI * 2)), { fillA: 0.1 });
        E.para(c, it[5], -205, 132, 410, { size: 17, w: 600, col: C.mint, a: clamp(p), lh: 1.22 });
        c.restore();
      });
    },
  };

  // ================================================================ RECAP
  SC.recap = {
    head: '{Recap}',
    draw(c, S) {
      const t = S.t;
      hexRain(c, t, { a: 0.35, n: 22 });
      const items = [
        ['📄', 'Files', 'chunked AEAD with the index and a final flag bound in', C.orange, 0, 'Chunk big files'],
        ['✉️', 'Email', 'STARTTLS is hop by hop; PGP and S/MIME are end to end', C.gold, 0, 'Email'],
        ['💽', 'Disks', 'XTS fits fixed sectors, but gives no integrity', C.pink, 1, 'fits disk sectors'],
        ['☁️', 'At rest', 'covers lost or stolen disks, not anyone with access', C.mint, 1, 'encryption at rest'],
      ];
      items.forEach((it, i) => {
        const p = back(clamp((t - S.w(it[4], it[5]) - 0.1) / 0.6));
        if (p <= 0) return;
        const y = 225 + i * 165;
        c.save(); c.translate(960, y + 65); c.scale(0.85 + 0.15 * p, 0.85 + 0.15 * p);
        E.panel(c, -820, -70, 1640, 140, { tint: it[3], glow: it[3], glowA: 0.5, a: clamp(p), r: 22 });
        E.emoji(c, it[0], -740, 0, 56, clamp(p));
        E.txt(c, it[1], -660, -24, { size: 23, w: 800, col: it[3], ls: 3, a: clamp(p) });
        E.txt(c, it[2], -660, 20, { size: 28, w: 700, a: clamp(p) });
        c.restore();
      });
    },
  };
})();
