/* Lecture 13 video scenes (Hybrid Encryption). Registered with LV.def(13); see tools/video/README.md.
   Each scene: draw(c, S, E). Every frame is a pure function of S.t. */
(function () {
  'use strict';
  const SC = window.LV.def(13);
  const E = window.ENGINE;
  const { C, clamp, lerp, ease, rnd, rgba, mixc } = E;
  const back = ease.back;
  const HEX = '0123456789abcdef';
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
  // a pop-in wrapper: scale around (x, y)
  function pop(c, x, y, p, fn) {
    if (p <= 0) return;
    c.save(); c.translate(x, y); c.scale(0.8 + 0.2 * p, 0.8 + 0.2 * p); fn(clamp(p)); c.restore();
  }
  // a pop-in panel with a kicker and one or two lines, centred at (x, y)
  function card(c, x, y, w, h, kicker, line, col, p, o = {}) {
    pop(c, x, y, p, (a0) => {
      const a = a0 * (o.dim == null ? 1 : o.dim);
      E.panel(c, -w / 2, -h / 2, w, h, { tint: col, glow: o.glow ? col : null, glowA: 0.5, a, r: 18 });
      E.txt(c, kicker, 0, -h / 2 + 34, { size: o.ks || 19, w: 800, col, ls: 2, al: 'center', a });
      E.txt(c, line, 0, -h / 2 + 34 + (o.gap || 40), { size: o.size || 24, w: 700, al: 'center', a, mono: o.mono, col: o.lc || C.ink });
      if (o.line2) E.txt(c, o.line2, 0, -h / 2 + 34 + (o.gap || 40) + 36, { size: o.size2 || 20, w: 600, al: 'center', a, col: C.dim });
    });
  }
  // an operation box with a title and an optional sub-line
  function opBox(c, x, y, w, h, label, sub, col, a, o = {}) {
    if (a <= 0) return;
    E.panel(c, x, y, w, h, { tint: col, a, r: 14, glow: o.glow ? col : null, glowA: 0.45 });
    E.txt(c, label, x + w / 2, y + h / 2 - (sub ? 13 : 0), { size: o.size || 24, w: 800, col, al: 'center', a, mono: o.mono !== false });
    if (sub) E.txt(c, sub, x + w / 2, y + h / 2 + 20, { size: 17, w: 600, col: C.dim, al: 'center', a });
  }
  // a key chip: a coloured pill with a key emoji at its left
  function keyChip(c, x, y, w, label, col, a, o = {}) {
    if (a <= 0) return;
    cell(c, x, y, w, 56, '', col, a, { fillA: o.fillA == null ? 0.22 : o.fillA, r: 28, glow: o.glow });
    E.emoji(c, o.icon || '🔑', x + 30, y + 28, 28, a);
    E.txt(c, label, x + 56, y + 29, { size: o.size || 20, w: 700, col: o.tc || C.ink, a, mono: o.mono });
  }
  // a byte bar: segments [[bytes, label, col], ...] scaled to width W
  function byteBar(c, x, y, W, h, segs, p, a, o = {}) {
    const total = segs.reduce((s, g) => s + g[0], 0);
    let xx = x;
    segs.forEach((g, i) => {
      const q = clamp(p * segs.length - i);
      const w = Math.max(o.minW || 56, (g[0] / total) * W);
      cell(c, xx, y, w - 4, h, g[1], g[2], a * q, { size: o.size || 17 });
      xx += w;
    });
    return xx - x;
  }

  // drifting hex bytes (background texture)
  function hexRain(c, t, o) {
    const n = o.n || 26, a0 = o.a == null ? 1 : o.a;
    for (let i = 0; i < n; i++) {
      const x = 80 + (i / (n - 1)) * (E.W - 160) + (rnd(i, 3) - 0.5) * 30;
      const sp = 30 + rnd(i, 4) * 50;
      const len = 5 + Math.floor(rnd(i, 5) * 6);
      const y0 = ((rnd(i, 6) * 1400 + t * sp) % 1400) - 300;
      for (let k = 0; k < len; k++) {
        const y = y0 - k * 34;
        if (y < -20 || y > 1100) continue;
        const v = Math.floor(rnd(i * 31 + k + Math.floor(t * 2 + rnd(i, 7) * 9), 8) * 256);
        const ch = HEX[v >> 4] + HEX[v & 15];
        const col = i % 3 === 0 ? C.cyan : i % 3 === 1 ? C.gold : C.pink;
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
      E.txt(c, 'CRYPTOGRAPHY FOR PROGRAMMERS  ·  LECTURE 13', E.W / 2, 250 - (1 - pk) * 10, { size: 24, w: 700, al: 'center', col: C.cyan, ls: 6, a: pk });
      const title = 'Hybrid Encryption';
      const size = 104;
      const total = E.measure(c, title, size, 800);
      let x = E.W / 2 - total / 2;
      for (let i = 0; i < title.length; i++) {
        const ch = title[i];
        const w = E.measure(c, ch, size, 800);
        const p = back(clamp((t - 0.3 - i * 0.03) / 0.6));
        const col = mixc(mixc(C.cyan, C.gold, clamp(i / 8)), C.orange, clamp((i - 8) / 9));
        c.save();
        c.translate(x + w / 2, 400 + (1 - p) * 40);
        c.scale(0.6 + 0.4 * p, 0.6 + 0.4 * p);
        E.txt(c, ch, 0, 0, { size, w: 800, al: 'center', col, a: clamp(p), glow: 26, glowCol: rgba(col, 0.6) });
        c.restore();
        x += w;
      }
      c.save();
      const ul = S.at(1.0, 1.2, ease.inOut);
      const g = c.createLinearGradient(E.W / 2 - 560, 0, E.W / 2 + 560, 0);
      g.addColorStop(0, rgba(C.cyan, 0)); g.addColorStop(0.5, rgba(C.gold, 0.9)); g.addColorStop(1, rgba(C.orange, 0));
      c.fillStyle = g; c.fillRect(E.W / 2 - 560 * ul, 500, 1120 * ul, 3);
      c.restore();
      const qs = [
        ['🔑', 'public key: a small key', 'small key', C.cyan],
        ['📦', 'AEAD: the data', 'symmetric crypto', C.gold],
        ['🧩', 'together: hybrid', 'hybrid encryption', C.orange],
      ];
      qs.forEach((q, i) => {
        const p = back(clamp((t - S.w(0, q[2])) / 0.6));
        pop(c, 390 + i * 570, 720, p, (a) => {
          E.panel(c, -240, -80, 480, 160, { tint: q[3], glow: q[3], glowA: 0.6, a, r: 24 });
          E.emoji(c, q[0], 0, -28, 52, a);
          E.txt(c, q[1], 0, 42, { size: 27, w: 700, al: 'center', a });
        });
      });
    },
  };

  // ================================================================ PROBLEM: slow and small
  SC.problem = {
    head: 'Public-key crypto is {slow} and takes only a {small} message',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      // beat 0: one RSA-3072 block
      const p0 = S.p(0, 0.6);
      const d0 = k === 0 ? 1 : 0.5;
      const BX = 150, BY = 270, BW = 1620, BH = 84;
      E.txt(c, 'ONE RSA-3072 OPERATION: A 384-BYTE BLOCK', BX, BY - 30, { size: 19, w: 800, col: S.col, ls: 3, a: p0 * d0 });
      const use = 318 / 384;
      cell(c, BX, BY, BW * use, BH, '', C.mint, p0 * d0, { fillA: 0.14, r: 12 });
      cell(c, BX + BW * use + 4, BY, BW * (1 - use) - 4, BH, '', C.violet, p0 * d0, { fillA: 0.25, r: 12 });
      E.txt(c, 'at most 318 bytes of message', BX + BW * use / 2, BY + BH / 2, { size: 28, w: 800, al: 'center', col: C.mint, a: S.pw(0, '318 bytes', 0.5) * d0 });
      E.txt(c, '66: OAEP', BX + BW * use + (BW * (1 - use)) / 2, BY + BH / 2, { size: 22, w: 800, al: 'center', col: C.violet, a: p0 * d0 });
      // beat 1: the speed race
      const p1 = S.p(1, 0.6);
      const d1 = k === 1 ? 1 : 0.5;
      E.panel(c, 110, 400, 1700, 260, { tint: C.pink, a: p1 * d1, r: 22 });
      E.txt(c, 'BYTES ENCRYPTED IN THE SAME TIME', 150, 440, { size: 19, w: 800, col: C.pink, ls: 3, a: p1 * d1 });
      const race = S.pw(1, 'A E S G C M', 2.4, 0, ease.out);
      const lanes = [['AES-GCM', C.mint, 1, 'about 7 GB/s'], ['RSA-3072', C.pink, 0.012, 'about 0.2 MB/s: 318 bytes per 1.6 ms']];
      lanes.forEach((l, i) => {
        const y = 500 + i * 92;
        E.txt(c, l[0], 150, y + 4, { size: 26, w: 800, col: l[1], a: p1 * d1 });
        cell(c, 380, y - 26, 1380, 52, '', l[1], p1 * d1, { fillA: 0.05, r: 12 });
        const w = Math.max(14, 1380 * clamp(race * l[2] + (i ? 0.004 * Math.sin(t * 4) : 0)));
        cell(c, 380, y - 26, w, 52, '', l[1], p1 * d1, { fillA: 0.55, r: 12, glow: 0.4 });
        E.txt(c, l[3], i ? 420 + w : 1740, y + 2, { size: 21, w: 700, col: i ? C.pink : C.bg0, al: i ? 'left' : 'right', a: clamp(race * 3 - 0.5) * p1 * d1 });
      });
      // beat 2: X25519 only agrees a secret
      const p2 = S.pw(2, "doesn't encrypt", 0.6, 0, back);
      card(c, 960, 800, 1200, 140, 'X25519 (LECTURE 11)', 'fast, but it only agrees a 32-byte secret: no message goes in', C.cyan, p2, { size: 26, glow: true });
    },
  };

  // ================================================================ IDEA: split the work
  SC.idea = {
    head: 'The hybrid idea: {split the work}',
    draw(c, S) {
      const t = S.t;
      // top row: the key path
      const p0 = S.pw(0, 'one small thing', 0.6);
      E.txt(c, 'PUBLIC-KEY CRYPTO: ONE SMALL KEY', 120, 250, { size: 19, w: 800, col: S.col, ls: 3, a: p0 });
      const pk = S.pw(0, 'fresh, random', 0.6, 0, back);
      pop(c, 260, 340, pk, (a) => { keyChip(c, -120, -28, 240, 'K: 32 bytes', C.gold, a, { glow: 0.6, icon: '🎲' }); });
      E.arrow(c, [[390, 340], [560, 340]], S.pw(0, 'fresh, random', 0.8, 0.4), { col: C.gold, lw: 3 });
      opBox(c, 570, 290, 340, 100, 'public-key lock', "recipient's public key", S.col, p0, { mono: false, size: 24 });
      E.emoji(c, '🔓', 880, 290, 30, p0);
      E.arrow(c, [[920, 340], [1090, 340]], S.pw(0, '32-byte key', 0.8), { col: S.col, lw: 3 });
      cell(c, 1100, 310, 260, 60, 'locked K', S.col, S.pw(0, '32-byte key', 0.5, 0.6), { size: 21 });
      // bottom row: the data path
      const p1 = S.pw(1, 'encrypt the data', 0.6);
      E.txt(c, 'AN AEAD (LECTURE 9): THE DATA, ANY SIZE', 120, 500, { size: 19, w: 800, col: C.mint, ls: 3, a: S.p(1, 0.5) });
      // the data: a tall stack of blocks
      for (let i = 0; i < 6; i++) cell(c, 140, 540 + i * 46, 260, 40, i === 0 ? 'data' : '', C.ink, S.p(1, 0.4, i * 0.08), { fillA: 0.08, size: 20, mono: false });
      E.arrow(c, [[300, 370], [300, 450], [740, 450], [740, 604]], p1, { col: C.gold, lw: 2, dash: [6, 6] });
      E.arrow(c, [[410, 670], [560, 670]], p1, { col: C.mint, lw: 3 });
      opBox(c, 570, 610, 340, 120, 'AES-GCM', 'key K · any size · a tag', C.mint, p1);
      E.arrow(c, [[920, 670], [1090, 670]], S.pw(1, 'detect tampering', 0.8), { col: C.mint, lw: 3 });
      for (let i = 0; i < 6; i++) cell(c, 1100, 540 + i * 46, 260, 40, i === 0 ? 'ciphertext' : '', C.cyan, S.pw(1, 'detect tampering', 0.4, i * 0.08), { size: 19 });
      cell(c, 1370, 540 + 5 * 46, 90, 40, 'tag', C.mint, S.pw(1, 'detect tampering', 0.4, 0.6), { size: 18 });
      // flow particles on the data path
      if (p1 >= 1) for (let i = 0; i < 5; i++) { const u = ((t * 0.5 + i / 5) % 1); E.dot(c, lerp(410, 560, u), 670, 4, C.mint, 0.8); }
      // used once, thrown away
      const p2 = S.pw(1, 'thrown away', 0.6, 0, back);
      pop(c, 1640, 340, p2, (a) => {
        E.panel(c, -160, -70, 320, 140, { tint: C.red, a, r: 18 });
        E.emoji(c, '🗑️', -100, 0, 44, a);
        E.txt(c, 'K: one message,', 40, -16, { size: 22, w: 700, al: 'center', a });
        E.txt(c, 'then deleted', 40, 18, { size: 22, w: 700, al: 'center', col: C.red, a });
      });
    },
  };

  // ================================================================ KEM AND DEM
  SC.kemdem = {
    head: '{KEM} for the key, {DEM} for the data',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 4);
      // sender side
      const a0 = S.at(0, 0.6);
      E.txt(c, 'SENDER', 110, 236, { size: 19, w: 800, col: S.col, ls: 3, a: a0 });
      keyChip(c, 110, 290, 260, "Bob's public key", C.cyan, a0, { icon: '🔓', size: 19 });
      E.arrow(c, [[380, 318], [450, 318]], S.p(0, 0.6, 0.4), { col: C.cyan, lw: 3 });
      opBox(c, 460, 268, 260, 100, 'KEM', 'Encap(public key)', C.orange, S.pw(0, 'key encapsulation', 0.6), { glow: k === 0 || k === 1, size: 30 });
      // outputs: K and the encapsulation
      const p1 = S.pw(1, 'fresh key K', 0.6, 0, back);
      E.arrow(c, [[730, 300], [810, 262]], p1, { col: C.gold, lw: 3 });
      pop(c, 940, 258, p1, (a) => keyChip(c, -120, -28, 240, 'K (secret)', C.gold, a, { glow: 0.5 }));
      const p1b = S.pw(1, 'an encapsulation', 0.6, 0, back);
      E.arrow(c, [[730, 336], [810, 378]], p1b, { col: C.pink, lw: 3 });
      pop(c, 940, 386, p1b, (a) => cell(c, -120, -28, 240, 56, 'encapsulation', C.pink, a, { size: 19 }));
      E.txt(c, 'only the private key turns it back into K', 1080, 386, { size: 19, w: 600, col: C.dim, a: S.pw(1, 'only the private key', 0.5) * (k === 1 ? 1 : 0.6) });
      // DEM
      const p2 = S.pw(2, 'data encapsulation', 0.6);
      cell(c, 110, 500, 260, 80, 'data', C.ink, p2, { fillA: 0.08, size: 24, mono: false, w: 700 });
      E.arrow(c, [[380, 540], [450, 540]], p2, { col: C.mint, lw: 3 });
      E.arrow(c, [[840, 280], [600, 486]], p2, { col: C.gold, lw: 2, dash: [6, 6] });
      opBox(c, 460, 490, 260, 100, 'DEM', 'an AEAD, key K', C.mint, p2, { glow: k === 2, size: 30 });
      E.arrow(c, [[730, 540], [810, 540]], S.pw(2, 'seals the data', 0.6), { col: C.mint, lw: 3 });
      cell(c, 820, 512, 300, 56, 'ciphertext || tag', C.cyan, S.pw(2, 'seals the data', 0.5, 0.3), { size: 19 });
      // beat 3: the package travels; K stays home
      const p3 = S.pw(3, 'Send the encapsulation', 0.6, 0, back);
      const mv = S.pw(3, 'never travels', 1.4, 0, ease.inOut);
      const px = lerp(1380, 1560, mv);
      pop(c, px, 560, p3, (a) => {
        E.panel(c, -230, -66, 460, 132, { tint: S.col, glow: S.col, glowA: 0.4, a, r: 18 });
        E.txt(c, 'SENT', -205, -38, { size: 16, w: 800, col: S.col, ls: 3, a });
        cell(c, -205, -16, 170, 56, 'encapsulation', C.pink, a, { size: 16 });
        cell(c, -28, -16, 230, 56, 'ciphertext || tag', C.cyan, a, { size: 16 });
      });
      const nv = S.pw(3, 'never travels', 0.5, 0, back);
      if (nv > 0) { E.cross(c, 1080, 258, 22, C.red, clamp(nv), 1); E.txt(c, 'K is never sent', 1110, 258, { size: 20, w: 700, col: C.red, a: clamp(nv) }); }
      // recipient
      const p4 = S.pw(3, 'decapsulates', 0.6);
      const RY = 720;
      E.txt(c, 'RECIPIENT (BOB)', 110, 650, { size: 19, w: 800, col: S.col, ls: 3, a: p4 });
      keyChip(c, 110, RY - 28, 260, "Bob's private key", C.gold, p4, { size: 19 });
      E.arrow(c, [[380, RY], [450, RY]], p4, { col: C.gold, lw: 3 });
      opBox(c, 460, RY - 50, 260, 100, 'Decap', '(private key, encapsulation)', C.orange, p4, { size: 28 });
      const p5 = S.pw(3, 'same K', 0.6);
      E.arrow(c, [[730, RY], [800, RY]], p5, { col: C.gold, lw: 3 });
      keyChip(c, 810, RY - 28, 160, 'same K', C.gold, p5, { glow: 0.5 });
      E.arrow(c, [[980, RY], [1050, RY]], S.pw(3, 'opens the data', 0.6), { col: C.mint, lw: 3 });
      opBox(c, 1060, RY - 50, 250, 100, 'DEM open', 'check the tag', C.mint, S.pw(3, 'opens the data', 0.6), { size: 26 });
      E.arrow(c, [[1320, RY], [1390, RY]], S.pw(3, 'opens the data', 0.6, 0.4), { col: C.mint, lw: 3 });
      cell(c, 1400, RY - 30, 180, 60, 'data', C.mint, S.pw(3, 'opens the data', 0.5, 0.6), { size: 24, mono: false, w: 800 });
      E.check(c, 1630, RY, 34, C.mint, S.pw(3, 'opens the data', 0.6, 0.8), 1);
      void t;
    },
  };

  // ================================================================ KEM 1: RSA KEY WRAPPING
  const CODE_RSA = [
    'Cipher rsa = Cipher.getInstance("RSA/ECB/OAEPWithSHA-256AndMGF1Padding");',
    'rsa.init(Cipher.WRAP_MODE, recipientPub, oaep);   // explicit spec',
    'byte[] enc = rsa.wrap(dek);                       // 384 bytes',
    '// recipient:',
    'rsa.init(Cipher.UNWRAP_MODE, myPriv, oaep);',
    'Key dek = rsa.unwrap(enc, "AES", Cipher.SECRET_KEY);',
  ];
  SC.rsawrap = {
    head: 'KEM one: {RSA-OAEP key wrapping}',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      const d = k === 2 ? 0.5 : 1;
      const Y = 330;
      const p0 = S.pw(0, 'random A E S key', 0.6, 0, back);
      pop(c, 250, Y, p0, (a) => keyChip(c, -140, -28, 280, 'AES key: 32 B', C.gold, a * d, { glow: 0.5, icon: '🎲' }));
      const p0b = S.pw(0, 'encrypts it', 0.6);
      E.arrow(c, [[400, Y], [500, Y]], p0b, { col: C.gold, lw: 3, a: d });
      opBox(c, 510, Y - 60, 380, 120, 'RSA-OAEP', "recipient's public key", C.pink, p0b * d, { size: 30 });
      E.emoji(c, '🔓', 860, Y - 62, 30, p0b * d);
      E.arrow(c, [[900, Y], [1000, Y]], p0b, { col: C.pink, lw: 3, a: d });
      // the 384-byte encapsulation, with the 32-byte key inside to scale
      const p1 = S.pw(1, 'key wrapping', 0.7);
      const grow = S.pw(1, '384 bytes', 1.0, 0, ease.out);
      const W384 = 760;
      cell(c, 1010, Y - 34, Math.max(80, W384 * grow), 68, grow > 0.6 ? 'encapsulation: 384 bytes' : '', C.pink, p1 * d, { size: 22, glow: 0.4 });
      E.txt(c, 'key wrapping = key transport: the sender picks K and sends it, encrypted', 1010, Y + 74, { size: 20, w: 600, col: C.dim, a: p1 * d });
      E.txt(c, 'the 32-byte key, to scale:', 1010, Y + 118, { size: 19, w: 600, col: C.dim, a: grow * d });
      cell(c, 1260, Y + 100, W384 * 32 / 384, 36, '', C.gold, grow * d, { fillA: 0.5 });
      // beat 2: Java
      const p2 = S.p(2, 0.6);
      const lens = CODE_RSA.map((l) => l.length + 1);
      const reveal = Math.floor(lens.reduce((s, v) => s + v, 0) * clamp((t - S.b(2)) / 2.2));
      const hl = k === 2 ? { 1: S.col, 2: S.col } : {};
      E.codeCard(c, CODE_RSA, 110, 520, 1300, { size: 21, title: 'WrapKey.java', hl, hlW: 1260, col: S.col, glow: true, a: p2, reveal });
      card(c, 1640, 640, 360, 150, 'LECTURE 12', 'explicit OAEPParameterSpec', C.violet, S.pw(2, 'explicit', 0.6, 0, back), { size: 21, line2: 'SHA-256 in both places' });
    },
  };

  // ================================================================ KEM 2: EPHEMERAL ECDH
  SC.ecdhkem = {
    head: 'KEM two: an {ephemeral} Diffie–Hellman',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 4);
      const d = k === 3 ? 0.12 : 1;
      // sender column (left) and recipient column (right)
      const a0 = S.at(0, 0.6);
      E.txt(c, 'SENDER', 140, 236, { size: 19, w: 800, col: S.col, ls: 3, a: a0 * d });
      E.txt(c, 'RECIPIENT (BOB)', 1780, 236, { size: 19, w: 800, col: S.col, ls: 3, al: 'right', a: a0 * d });
      keyChip(c, 1500, 270, 280, "Bob's public key", C.cyan, a0 * d, { icon: '🔓', size: 19 });
      keyChip(c, 1500, 340, 280, "Bob's private key", C.gold, a0 * d, { size: 19 });
      // ephemeral pair appears
      const pe = S.pw(0, 'ephemeral', 0.6, 0, back);
      const gone = S.pw(2, 'ephemeral public key', 0.6, 1.2);
      pop(c, 280, 298, pe, (a) => keyChip(c, -140, -28, 280, 'ephemeral private', C.gold, a * d * (1 - 0.7 * gone), { size: 19 }));
      pop(c, 280, 368, pe, (a) => keyChip(c, -140, -28, 280, 'ephemeral public', C.violet, a * d, { icon: '🔓', size: 19 }));
      if (gone > 0) { E.cross(c, 440, 298, 18, C.red, gone, d); E.txt(c, 'deleted', 470, 298, { size: 18, w: 700, col: C.red, a: gone * d }); }
      E.chip(c, 280, 440, 'fresh for this message', { col: C.violet, size: 18, a: pe * d });
      // sender: DH -> HKDF -> K
      const p1 = S.pw(1, 'combines', 0.8);
      E.arrow(c, [[420, 300], [640, 540]], p1, { col: C.gold, lw: 2.5, a: d });
      E.arrow(c, [[1490, 298], [760, 540]], p1, { col: C.cyan, lw: 2.5, dash: [6, 6], a: d });
      opBox(c, 560, 540, 260, 80, 'X25519 (DH)', null, S.col, p1 * d, { size: 24 });
      const p1b = S.pw(1, 'turns the result', 0.6);
      E.arrow(c, [[690, 620], [690, 660]], p1b, { col: S.col, lw: 3, a: d });
      opBox(c, 560, 664, 260, 70, 'HKDF', 'Lecture 10', C.blue, p1b * d, { size: 22 });
      E.arrow(c, [[690, 734], [690, 770]], p1b, { col: C.gold, lw: 3, a: d });
      keyChip(c, 590, 776, 200, 'K', C.gold, p1b * d, { glow: 0.5 });
      // beat 2: ephemeral public key travels
      const p2 = S.pw(2, 'encapsulation', 0.6);
      const mv = S.pw(2, 'encapsulation', 1.6, 0.2, ease.inOut);
      const ex = lerp(420, 1110, mv);
      cell(c, ex, 380, 260, 50, 'encapsulation: 32 B', C.violet, p2 * d, { size: 18, glow: 0.4 });
      // recipient: DH -> HKDF -> same K
      const p3 = S.pw(2, 'combines it', 0.8);
      E.arrow(c, [[1240, 432], [1220, 540]], p3, { col: C.violet, lw: 2.5, a: d });
      E.arrow(c, [[1500, 368], [1300, 540]], p3, { col: C.gold, lw: 2.5, a: d });
      opBox(c, 1100, 540, 260, 80, 'X25519 (DH)', null, S.col, p3 * d, { size: 24 });
      E.arrow(c, [[1230, 620], [1230, 660]], p3, { col: S.col, lw: 3, a: d });
      opBox(c, 1100, 664, 260, 70, 'HKDF', 'same inputs', C.blue, p3 * d, { size: 22 });
      const p3b = S.pw(2, 'same K', 0.6);
      E.arrow(c, [[1230, 734], [1230, 770]], p3b, { col: C.gold, lw: 3, a: d });
      keyChip(c, 1130, 776, 200, 'same K', C.gold, p3b * d, { glow: 0.5 });
      E.check(c, 960, 804, 30, C.mint, p3b, d);
      // beat 3: no forward secrecy
      const p4 = S.p(3, 0.6, 0, back);
      card(c, 960, 520, 1300, 220, 'A CATCH, FOR BOTH KEMS', "Bob's long-term private key leaks later  →  every recorded message opens", C.red, p4, { size: 27, glow: true, line2: 'no forward secrecy (Lecture 11): the ephemeral key protects nothing once Bob\'s key is gone' });
      void t;
    },
  };

  // ================================================================ HPKE INTRO
  SC.hpkeintro = {
    head: '{HPKE}: the standard recipe (RFC 9180)',
    draw(c, S) {
      const t = S.t;
      const p0 = S.at(0, 0.6);
      // home-made glue, wobbling
      const wob = (1 - S.pw(0, 'standard', 0.6));
      for (let i = 0; i < 3; i++) {
        const x = 300 + i * 320 + Math.sin(t * 3 + i) * 8 * wob;
        cell(c, x, 300 + Math.cos(t * 2.5 + i) * 6 * wob, 260, 70, ['DH', 'KDF', 'AEAD'][i], C.dim, p0 * wob, { size: 24, dash: [6, 6] });
      }
      E.txt(c, 'your own glue: which inputs? which labels? which nonce?', 760, 420, { size: 22, w: 600, col: C.red, al: 'center', a: p0 * wob });
      // the standard suite
      const ps = S.pw(0, 'standard', 0.6, 0, back);
      pop(c, 960, 330, ps, (a) => {
        E.panel(c, -700, -90, 1400, 180, { tint: S.col, glow: S.col, glowA: 0.5, a, r: 24 });
        E.txt(c, 'HPKE  ·  HYBRID PUBLIC KEY ENCRYPTION', 0, -40, { size: 24, w: 800, col: S.col, ls: 3, al: 'center', a });
        E.txt(c, 'one reviewed recipe: a KEM, a KDF and an AEAD, glued the same way everywhere', 0, 20, { size: 26, w: 600, al: 'center', a });
      });
      const parts = [
        ['KEM', 'DHKEM(X25519)', 'Lecture 11', C.cyan, 'common suite'],
        ['KDF', 'HKDF-SHA256', 'Lecture 10', C.blue, 'H K D F S H A'],
        ['AEAD', 'AES-128-GCM', 'Lecture 9', C.mint, 'A E S 128'],
      ];
      parts.forEach((q, i) => {
        const p = S.pw(0, q[4], 0.6, 0, back);
        pop(c, 440 + i * 520, 640, p, (a) => {
          E.panel(c, -230, -110, 460, 220, { tint: q[3], glow: q[3], glowA: 0.4, a, r: 20 });
          E.txt(c, q[0], 0, -60, { size: 22, w: 800, col: q[3], ls: 3, al: 'center', a });
          E.txt(c, q[1], 0, 0, { size: 32, w: 800, mono: true, al: 'center', a });
          E.txt(c, q[2], 0, 56, { size: 21, w: 600, col: C.dim, al: 'center', a });
        });
      });
      E.txt(c, 'other suites: AES-256-GCM or ChaCha20-Poly1305 as the AEAD', 960, 820, { size: 21, w: 600, col: C.dim, al: 'center', a: S.pw(0, 'A E S 128', 0.6, 0.8) });
    },
  };

  // ================================================================ HPKE: SENDER STEPS
  SC.hpkesend = {
    head: 'HPKE, {step by step}: the sender',
    draw(c, S) {
      const t = S.t;
      const steps = [
        [0, 'One:', '1', 'ephemeral key pair', 'skE (secret), pkE (public)'],
        [0, 'Two:', '2', 'dh = X25519(skE, pkR)', '32 bytes, from Bob\'s public key pkR'],
        [1, 'Three:', '3', 'shared secret = HKDF(dh, pkE || pkR)', 'tied to this exact exchange'],
        [2, 'Four', '4', 'key, nonce = HKDF(shared secret, info)', 'the key schedule; info = your app\'s label'],
        [3, 'Five:', '5', 'ciphertext || tag = AEAD seal(key, nonce, message)', 'then send pkE first'],
      ];
      let active = -1;
      steps.forEach((s, i) => { if (S.t >= S.w(s[0], s[1])) active = i; });
      steps.forEach((s, i) => {
        const p = S.pw(s[0], s[1], 0.6, 0, back);
        if (p <= 0) return;
        const y = 228 + i * 104;
        const on = i === active;
        pop(c, 520, y + 44, p, (a) => {
          E.panel(c, -430, -44, 860, 88, { tint: on ? S.col : C.dim, glow: on ? S.col : null, glowA: 0.5, a: a * (on ? 1 : 0.6), r: 16 });
          E.txt(c, s[2], -390, 0, { size: 36, w: 800, col: S.col, al: 'center', a });
          E.txt(c, s[3], -350, -14, { size: 22, w: 700, mono: true, a });
          E.txt(c, s[4], -350, 20, { size: 18, w: 600, col: C.dim, a });
        });
      });
      // right: the evolving values
      const RX = 1040;
      const v = (i) => S.pw(steps[i][0], steps[i][1], 0.6, 0.3, back);
      pop(c, RX + 150, 272, v(0), (a) => { keyChip(c, -150, -28, 200, 'skE', C.gold, a); keyChip(c, 70, -28, 200, 'pkE', C.violet, a, { icon: '🔓' }); });
      pop(c, RX + 150, 376, v(1), (a) => cell(c, -150, -26, 420, 52, 'dh: 32 bytes', S.col, a, { size: 20 }));
      pop(c, RX + 150, 480, v(2), (a) => cell(c, -150, -26, 420, 52, 'shared secret: 32 bytes', C.blue, a, { size: 20 }));
      pop(c, RX + 150, 584, v(3), (a) => { keyChip(c, -150, -28, 240, 'AEAD key', C.gold, a, { glow: 0.4 }); cell(c, 110, -26, 160, 52, 'nonce', C.violet, a, { size: 20 }); });
      // step 5: what is sent
      const p5 = v(4);
      E.txt(c, 'SENT TO BOB', RX - 40, 666, { size: 17, w: 800, col: S.col, ls: 3, a: p5 });
      byteBar(c, RX - 40, 690, 760, 60, [[32, 'pkE: 32', C.violet], [60, 'ciphertext', C.cyan], [16, 'tag: 16', C.mint]], S.pw(4, 'Send the', 1.2), p5, { minW: 150, size: 18 });
      E.txt(c, 'overhead: 32 + 16 = 48 bytes', RX - 40, 790, { size: 22, w: 800, col: C.gold, mono: true, a: S.pw(4, '16-byte tag', 0.5) });
      // highlight mixing in both public keys
      pop(c, RX + 640, 376, v(1), (a) => keyChip(c, -100, -28, 200, 'pkR (Bob)', C.cyan, a, { icon: '🔓' }));
      const mix = S.pw(1, 'mixing in both', 0.5) * (1 - S.p(2, 0.4));
      if (mix > 0) {
        const pul = mix * (0.6 + 0.4 * Math.sin(t * 6));
        cell(c, RX + 220 - 8, 244 - 8, 216, 72, '', C.violet, pul, { fillA: 0, glow: 1, r: 34 });
        cell(c, RX + 540 - 8, 348 - 8, 216, 72, '', C.cyan, pul, { fillA: 0, glow: 1, r: 34 });
      }
    },
  };

  // ================================================================ HPKE: OPENING
  SC.hpkeopen = {
    head: 'Opening HPKE: the {same dh}, the same keys',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 2);
      const a0 = S.at(0, 0.6);
      E.txt(c, 'BOB RECEIVES', 110, 236, { size: 19, w: 800, col: S.col, ls: 3, a: a0 });
      byteBar(c, 110, 260, 760, 60, [[32, 'pkE: 32', C.violet], [60, 'ciphertext', C.cyan], [16, 'tag: 16', C.mint]], a0, a0, { minW: 150, size: 18 });
      // DH with Bob's private key
      const p0 = S.pw(0, 'runs Diffie Hellman', 0.6);
      keyChip(c, 960, 262, 280, "Bob's private key", C.gold, p0, { size: 19 });
      E.arrow(c, [[200, 330], [480, 420]], p0, { col: C.violet, lw: 2.5 });
      E.arrow(c, [[1100, 330], [760, 420]], p0, { col: C.gold, lw: 2.5 });
      opBox(c, 430, 420, 400, 80, 'X25519(skR, pkE)', null, S.col, p0, { size: 24 });
      const p0b = S.pw(0, 'same D H', 0.6, 0, back);
      E.arrow(c, [[840, 460], [930, 460]], p0b, { col: S.col, lw: 3 });
      cell(c, 940, 434, 300, 52, 'dh: the same 32 bytes', S.col, clamp(p0b), { size: 19, glow: 0.5 });
      E.check(c, 1290, 460, 28, C.mint, p0b, 1);
      E.txt(c, 'X25519(skE, pkR) = X25519(skR, pkE)', 1340, 460, { size: 20, w: 600, mono: true, col: C.dim, a: clamp(p0b) });
      // HKDF steps and AEAD open
      const p1 = S.pw(1, 'same H K D F steps', 0.6);
      opBox(c, 430, 560, 400, 80, 'HKDF, HKDF', 'shared secret, then key schedule', C.blue, p1, { size: 24 });
      E.arrow(c, [[630, 500], [630, 556]], p1, { col: S.col, lw: 3 });
      E.arrow(c, [[840, 600], [930, 600]], p1, { col: C.gold, lw: 3 });
      keyChip(c, 940, 572, 200, 'key', C.gold, p1, { glow: 0.4 });
      cell(c, 1150, 574, 130, 52, 'nonce', C.violet, p1, { size: 19 });
      const p1b = S.pw(1, 'opens the message', 0.6);
      opBox(c, 430, 690, 400, 80, 'AEAD open', null, C.mint, p1b * (1 - 0.5 * S.p(2)), { size: 24 });
      E.arrow(c, [[840, 730], [930, 730]], p1b, { col: C.mint, lw: 3, a: 1 - 0.5 * S.p(2) });
      cell(c, 940, 704, 220, 52, 'the message', C.mint, p1b * (1 - 0.5 * S.p(2)), { size: 20, mono: false, w: 700 });
      E.check(c, 1200, 730, 26, C.mint, p1b, 1 - 0.5 * S.p(2));
      const p1c = S.pw(1, 'throws', 0.6);
      cell(c, 1260, 704, 250, 52, 'one bit changed', C.red, p1c * (1 - 0.5 * S.p(2)), { size: 18 });
      E.cross(c, 1550, 730, 20, C.red, p1c, 1 - 0.5 * S.p(2));
      // beat 2 (inside beat 1's tail): overhead comparison
      const p2 = S.pw(1, 'Overhead', 0.6);
      if (p2 > 0) {
        const X = 110, Y = 822, BW = 1000;
        E.txt(c, 'OVERHEAD', X, Y + 2, { size: 18, w: 800, col: S.col, ls: 3, a: p2 });
        const g = S.pw(1, 'Overhead', 1.2, 0.2, ease.out);
        const w1 = BW * 48 / 412 * g, w2 = BW * g;
        cell(c, X + 140, Y - 34, w1 + 4, 34, '', C.mint, p2, { fillA: 0.5 });
        E.txt(c, 'HPKE (X25519): 48 bytes', X + 160 + w1, Y - 17, { size: 20, w: 700, col: C.mint, a: p2 });
        cell(c, X + 140, Y + 6, w2 + 4, 34, '', C.pink, p2, { fillA: 0.5 });
        E.txt(c, 'RSA-3072 wrap + GCM nonce and tag: 412 bytes', X + 160 + w2, Y + 23, { size: 20, w: 700, col: C.pink, a: p2 });
      }
      void t; void k;
    },
  };

  // ================================================================ HPKE'S IDEA IN JAVA
  const CODE_H = [
    '// Illustration of the HPKE idea on JDK 21: NOT wire-compatible HPKE',
    'KeyPair eph = KeyPairGenerator.getInstance("X25519").generateKeyPair();',
    'KeyAgreement ka = KeyAgreement.getInstance("X25519");',
    'ka.init(eph.getPrivate());',
    'ka.doPhase(recipientPub, true);',
    'byte[] dh = ka.generateSecret();                    // 32 bytes',
    'byte[] enc = eph.getPublic().getEncoded();          // sent along',
    'byte[] info = concat(LABEL, enc, recipientPub.getEncoded());',
    'byte[] okm = hkdf(dh, info, 44);                    // HKDF-SHA256 helper',
    'SecretKeySpec key = new SecretKeySpec(okm, 0, 32, "AES");',
    'byte[] nonce = Arrays.copyOfRange(okm, 32, 44);     // key used once',
    'Cipher aes = Cipher.getInstance("AES/GCM/NoPadding");',
    'aes.init(Cipher.ENCRYPT_MODE, key, new GCMParameterSpec(128, nonce));',
    'byte[] ct = aes.doFinal(plain);                     // send enc || ct',
  ];
  SC.javahpke = {
    head: "HPKE's idea in {Java 21}",
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const k = cur(S, 4);
      const ranges = [[0, 0], [1, 5], [6, 10], [11, 13]];
      const hl = {};
      for (let i = ranges[k][0]; i <= ranges[k][1]; i++) hl[i] = S.col;
      const lens = CODE_H.map((l) => l.length + 1);
      const upto = (n) => lens.slice(0, n).reduce((s, v) => s + v, 0);
      const target = [upto(1), upto(6), upto(11), upto(14)];
      const prev = k === 0 ? 0 : target[k - 1];
      const reveal = Math.floor(lerp(prev, target[k], clamp((t - S.b(k)) / 1.8)));
      E.codeCard(c, CODE_H, 90, 212, 1220, { size: 21, lh: 1.5, title: 'HybridIllustration.java', hl, hlW: 1180, col: S.col, glow: true, a: a0, reveal });
      const RX = 1580;
      const notes = [
        [0, 'An illustration', 'no HPKE API in JDK 21', 'illustration', C.red],
        [1, 'Steps 1 and 2', 'ephemeral pair + X25519', 'Key Agreement', C.cyan],
        [2, 'Steps 3 and 4', 'HKDF from HMAC (Lecture 10)', 'H K D F helper', C.blue],
        [3, 'Step 5: AES-GCM', 'real HPKE: Tink, Bouncy Castle', 'Seal with', C.mint],
      ];
      notes.forEach((n, i) => {
        const p = S.pw(n[0], n[3], 0.5, 0, back);
        pop(c, RX, 270 + i * 150, p, (a) => {
          E.panel(c, -240, -60, 480, 120, { tint: n[4], a: a * (k === n[0] ? 1 : 0.55), r: 18, glow: k === n[0] ? n[4] : null, glowA: 0.4 });
          E.txt(c, n[1], -210, -18, { size: 24, w: 800, col: n[4], a });
          E.txt(c, n[2], -210, 22, { size: 19, w: 600, col: C.dim, a });
        });
      });
    },
  };

  // ================================================================ ENVELOPE ENCRYPTION
  SC.envelope = {
    head: '{Envelope encryption}: a data key per object, a master key in a KMS',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 4);
      // objects with their data keys
      const objs = ['invoice.pdf', 'row 42', 'backup.tar'];
      objs.forEach((o, i) => {
        const p = S.pw(0, 'own random data key', 0.6, i * 0.2, back);
        const y = 250 + i * 150;
        pop(c, 400, y + 50, p, (a) => {
          E.panel(c, -300, -58, 600, 116, { tint: S.col, a, r: 16 });
          E.txt(c, o, -270, -22, { size: 22, w: 800, mono: true, a });
          keyChip(c, -270, 0, 200, 'DEK ' + (i + 1), C.gold, a, { size: 18 });
          cell(c, -50, 2, 320, 48, '', C.cyan, a, { size: 17 });
          E.txt(c, 'ciphertext || tag', 110, 27, { size: 17, w: 600, mono: true, al: 'center', a });
        });
        // the wrapped DEK appears next to the ciphertext
        const pw = S.pw(1, 'stored next to', 0.6, i * 0.2, back);
        pop(c, 860, y + 50, pw, (a) => cell(c, -120, -24, 240, 48, 'wrapped DEK ' + (i + 1), C.pink, a, { size: 17 }));
      });
      // KMS with the master key
      const pk = S.pw(1, 'master key', 0.6, 0, back);
      pop(c, 1450, 400, pk, (a) => {
        E.panel(c, -330, -170, 660, 340, { tint: C.violet, glow: C.violet, glowA: 0.4, a, r: 24 });
        E.txt(c, 'KMS / HSM', -300, -132, { size: 20, w: 800, col: C.violet, ls: 3, a });
        E.emoji(c, '🏛️', 260, -132, 34, a);
        const ver = S.pw(3, 'Rotating', 0.6);
        keyChip(c, -300, -90, 400, ver > 0.5 ? 'master key (KEK) v2' : 'master key (KEK)', C.violet, a, { glow: 0.5 + 0.3 * ver });
        E.txt(c, 'never leaves', 130, -60, { size: 19, w: 700, col: C.violet, a: a * S.pw(2, 'never releases', 0.5) });
        E.txt(c, 'wrap(DEK) → wrapped DEK', -300, 10, { size: 22, w: 600, mono: true, a });
        E.txt(c, 'unwrap(wrapped DEK) → DEK', -300, 50, { size: 22, w: 600, mono: true, a });
        E.txt(c, 'only 32-byte keys go in and out', -300, 110, { size: 20, w: 600, col: C.dim, a: a * S.pw(2, '32-byte data key', 0.5) });
      });
      // DEK travelling to the KMS and back wrapped
      const tr = S.pw(1, 'wraps the data key', 1.4, 0, ease.inOut);
      if (tr > 0 && tr < 1) {
        const pts = [[560, 300], [1120, 300]];
        const pt = E.pointAt(pts, tr);
        E.dot(c, pt[0], pt[1], 9, C.gold, 1, true);
      }
      // rotation: re-wrap arrows only
      const pr = S.pw(3, 'Rotating', 0.6);
      if (pr > 0) {
        for (let i = 0; i < 3; i++) {
          const y = 300 + i * 150;
          const u = ((t * 0.6 + i * 0.3) % 1);
          E.arrow(c, [[1120, 330], [990, y]], pr, { col: C.violet, lw: 2, dash: [6, 6], dashOff: -t * 30 });
          E.dot(c, lerp(1120, 990, u), lerp(330, y, u), 5, C.violet, pr);
        }
        card(c, 960, 800, 1300, 120, 'ROTATING THE MASTER KEY', 're-wrap three small DEKs; the ciphertexts are not touched', C.violet, S.pw(3, 'not terabytes', 0.6, 0, back), { size: 25, glow: true });
      }
      void k;
    },
  };

  // ================================================================ MANY RECIPIENTS
  SC.multi = {
    head: 'Many recipients: {the data once}, the key once per recipient',
    draw(c, S) {
      const t = S.t;
      const p0 = S.pw(0, 'encrypt the data once', 0.6);
      E.txt(c, 'ONE MESSAGE FOR THREE RECIPIENTS', 110, 240, { size: 19, w: 800, col: S.col, ls: 3, a: S.at(0, 0.5) });
      const who = [['👩', 'Alice'], ['👨', 'Bob'], ['🧑', 'Carol']];
      who.forEach((w, i) => {
        const q = S.pw(0, 'one encapsulated copy', 0.5, i * 0.25, back);
        const x = 110 + i * 300;
        E.emoji(c, w[0], x + 130, 310, 44, clamp(q));
        cell(c, x, 350, 270, 70, 'key for ' + w[1], C.pink, clamp(q), { size: 19 });
      });
      cell(c, 1030, 350, 780, 70, 'nonce || ciphertext || tag  (the data, once)', C.cyan, p0, { size: 21, glow: 0.4 });
            // beat 1: per-recipient sizes
      const p1 = S.p(1, 0.6);
      if (p1 > 0) {
        const X = 110, Y = 520;
        E.txt(c, 'BYTES PER RECIPIENT', X, Y, { size: 19, w: 800, col: S.col, ls: 3, a: p1 });
        const sc = 1100 / 384;
        const g1 = S.pw(1, '384 bytes', 1.0, 0, ease.out);
        E.txt(c, 'RSA-3072', X, Y + 70, { size: 24, w: 800, col: C.pink, a: p1 });
        cell(c, X + 220, Y + 44, 384 * sc * g1, 52, g1 > 0.5 ? '384: one RSA-OAEP block' : '', C.pink, p1, { size: 19 });
        E.txt(c, 'X25519 KEM', X, Y + 170, { size: 24, w: 800, col: C.mint, a: S.pw(1, '80', 0.5) });
        byteBar(c, X + 220, Y + 144, 80 * sc, 52, [[32, '32', C.violet], [32, '32', C.gold], [16, '16', C.mint]], S.pw(1, '80', 1.2), 1, { minW: 60, size: 18 });
        const lab = [['ephemeral key', C.violet, 'ephemeral key'], ['data key, encrypted', C.gold, 'data key'], ['tag', C.mint, 'tag']];
        lab.forEach((l, i) => E.chip(c, X + 560 + i * 250, Y + 170, l[0], { col: l[1], size: 18, a: S.pw(1, l[2], 0.5) }));
        E.txt(c, '= 80 bytes', X + 1330, Y + 172, { size: 26, w: 800, mono: true, col: C.mint, a: S.pw(1, 'tag', 0.5, 0.4) });
        E.txt(c, 'ten recipients: 3,840 bytes with RSA-3072, 800 with X25519; the data is still encrypted once', X, Y + 280, { size: 21, w: 600, col: C.dim, a: S.pw(1, 'tag', 0.6, 0.8) });
      }
    },
  };

  // ================================================================ NO SENDER AUTHENTICATION
  SC.noauth = {
    head: 'Hybrid encryption never says {who sent it}',
    draw(c, S) {
      const t = S.t;
      const p0 = S.pw(0, 'Mallory', 0.6, 0, back);
      // Mallory makes a message
      pop(c, 300, 380, p0, (a) => {
        E.panel(c, -200, -130, 400, 260, { tint: C.red, a, r: 20 });
        E.emoji(c, '😈', 0, -70, 56, a);
        E.txt(c, 'Mallory', 0, -10, { size: 24, w: 800, col: C.red, al: 'center', a });
        cell(c, -170, 30, 340, 60, '"pay Mallory $900"', C.ink, a, { size: 19, fillA: 0.08 });
      });
      const p0b = S.pw(0, "Bob's public key is public", 0.6);
      keyChip(c, 560, 260, 320, "Bob's public key", C.cyan, p0b, { icon: '🔓', size: 19 });
      E.txt(c, 'anyone can have it', 600, 340, { size: 19, w: 600, col: C.dim, a: p0b });
      const p0c = S.pw(0, 'encrypt her own message', 0.6);
      E.arrow(c, [[500, 400], [640, 400]], p0c, { col: C.red, lw: 3 });
      opBox(c, 650, 360, 300, 90, 'HPKE seal', 'to Bob', S.col, p0c, { size: 24 });
      E.arrow(c, [[960, 400], [1100, 400]], p0c, { col: S.col, lw: 3 });
      const p0d = S.pw(0, 'decrypts perfectly', 0.6, 0, back);
      pop(c, 1400, 400, p0d, (a) => {
        E.panel(c, -290, -130, 580, 260, { tint: C.mint, a, r: 20 });
        E.emoji(c, '👨', -210, -60, 50, a);
        E.txt(c, 'Bob: tag OK', -150, -60, { size: 26, w: 800, col: C.mint, a });
        E.check(c, 200, -60, 28, C.mint, a, a);
        E.txt(c, '"pay Mallory $900"', 0, 10, { size: 22, w: 600, mono: true, al: 'center', a });
        E.txt(c, 'from whom? the tag can\'t say', 0, 70, { size: 22, w: 700, col: C.gold, al: 'center', a: a * S.pw(0, 'decrypts perfectly', 0.5, 0.8) });
      });
      // beat 1: the two fixes
      const p1 = S.pw(1, 'digital signature', 0.6, 0, back);
      card(c, 520, 720, 760, 170, 'A DIGITAL SIGNATURE', 'a tool that proves who sent it', C.gold, p1, { size: 25, glow: true, line2: "made with the sender's own private key" });
      const p2 = S.pw(2, 'auth mode', 0.6, 0, back);
      card(c, 1400, 720, 760, 170, "HPKE'S AUTH MODE", "the sender's static key joins the DH", S.col, p2, { size: 25, glow: true, line2: 'only that key\'s holder could have made the key' });
      void t;
    },
  };

  // ================================================================ KEY FORMATS
  SC.formats = {
    head: 'Key files come in {layers}',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 4);
      // nested boxes, inside out
      const CX = 520, CY = 540;
      const layers = [
        [0, 'X twenty-five five nineteen', 'THE KEY', '32 raw key bytes', C.gold, 340, 100],
        [1, 'names the algorithm', 'SPKI (public) / PKCS #8 (private)', 'algorithm ID (1.3.101.110 = X25519) + the key', C.blue, 620, 290],
        [2, 'compact binary', 'DER BYTES: 12 HEADER + 32 KEY = 44', '30 2a 30 05 06 03 2b 65 6e 03 21 00 | 32 key bytes', C.violet, 800, 480],
        [3, 'base sixty-four', 'PEM TEXT', 'Base64 of the DER, between BEGIN / END lines', S.col, 860, 660],
      ];
      for (let i = layers.length - 1; i >= 0; i--) {
        const L = layers[i];
        const p = S.pw(L[0], L[1], 0.7, 0, back);
        if (p <= 0) continue;
        const w = L[5] * (0.9 + 0.1 * clamp(p)), h = L[6] * (0.9 + 0.1 * clamp(p));
        const on = k === L[0];
        E.panel(c, CX - w / 2, CY - h / 2, w, h, { tint: L[4], glow: on ? L[4] : null, glowA: 0.45, a: clamp(p) * (on ? 1 : 0.7), r: 18 });
        if (i === 0) {
          E.txt(c, L[2], CX, CY - 18, { size: 20, w: 800, col: L[4], ls: 3, al: 'center', a: clamp(p) });
          E.txt(c, L[3], CX, CY + 18, { size: 24, w: 700, al: 'center', a: clamp(p) });
        } else {
          E.txt(c, L[2], CX - w / 2 + 24, CY - h / 2 + 30, { size: 20, w: 800, col: L[4], ls: 2, a: clamp(p) });
          E.txt(c, L[3], CX - w / 2 + 24, CY - h / 2 + 60, { size: i === 2 ? 19 : 20, w: 600, col: C.dim, mono: i === 2, a: clamp(p) });
        }
      }
      // right: the PEM file
      const pp = S.pw(3, 'begin and end', 0.6, 0, back);
      const RX = 1010, RY = 300;
      pop(c, RX + 400, RY + 150, pp, (a) => {
        E.panel(c, -400, -150, 800, 300, { fill: 'rgba(7,9,13,0.9)', a, r: 8, stroke: rgba(S.col, 0.5) });
        E.txt(c, 'bob-x25519.pub.pem', -370, -122, { size: 16, w: 600, mono: true, col: C.dim, a });
        E.txt(c, '-----BEGIN PUBLIC KEY-----', -370, -66, { size: 24, w: 600, mono: true, col: C.faint, a });
        const hiA = S.pw(3, 'same 16 characters', 0.5);
        E.txt(c, 'MCowBQYDK2VuAyEA', -370, -6, { size: 24, w: 800, mono: true, col: mixc(C.ink, C.gold, hiA), a, glow: hiA ? 16 * hiA : 0 });
        E.txt(c, 'ATg3b43jvW2mpVcRNLw9GXuP', -370 + E.measure(c, 'MCowBQYDK2VuAyEA', 24, 800, true), -6, { size: 24, w: 600, mono: true, a });
        E.txt(c, '8qCddH3qIJv0z9DaEm4=', -370, 42, { size: 24, w: 600, mono: true, a });
        E.txt(c, '-----END PUBLIC KEY-----', -370, 100, { size: 24, w: 600, mono: true, col: C.faint, a });
      });
      const hi = S.pw(3, 'same 16 characters', 0.6, 0, back);
      card(c, RX + 400, RY + 400, 800, 140, 'THE SAME 16 CHARACTERS, EVERY TIME', 'MCowBQYDK2VuAyEA = Base64 of the 12 header bytes', C.gold, hi, { size: 22, mono: true });
      // labels for public / private
      const pl = S.pw(1, 'S P K I for a public key', 0.6);
      E.chip(c, RX + 200, 850, 'PUBLIC KEY = SPKI', { col: C.blue, size: 20, a: pl * (1 - 0.4 * S.p(3)) });
      E.chip(c, RX + 600, 850, 'PRIVATE KEY = PKCS #8', { col: C.blue, size: 20, a: S.pw(1, 'P K C S 8', 0.6) * (1 - 0.4 * S.p(3)) });
      void t;
    },
  };

  // ================================================================ LOADING KEYS IN JAVA
  const CODE_PEM = [
    'String pem = Files.readString(Path.of("bob-x25519.pub.pem"));',
    'String b64 = pem.replaceAll("-----[A-Z ]+-----", "").replaceAll("\\\\s", "");',
    'byte[] der = Base64.getDecoder().decode(b64);            // SPKI bytes',
    'PublicKey pub = KeyFactory.getInstance("X25519")',
    '        .generatePublic(new X509EncodedKeySpec(der));',
    '',
    '// private key file ("PRIVATE KEY" = PKCS#8):',
    '//   KeyFactory...generatePrivate(new PKCS8EncodedKeySpec(der))',
  ];
  SC.javaload = {
    head: 'Loading keys in {Java}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const k = cur(S, 2);
      const hl = k === 0 ? { 1: S.col, 2: S.col, 3: S.col } : { 4: S.col, 6: S.col, 7: S.col };
      const lens = CODE_PEM.map((l) => l.length + 1);
      const upto = (n) => lens.slice(0, n).reduce((s, v) => s + v, 0);
      const target = [upto(4), upto(8)];
      const prev = k === 0 ? 0 : target[0];
      const reveal = Math.floor(lerp(prev, target[k], clamp((t - S.b(k)) / 1.8)));
      E.codeCard(c, CODE_PEM, 90, 212, 1290, { size: 20, lh: 1.5, title: 'LoadKey.java', hl, hlW: 1250, col: S.col, glow: true, a: a0, reveal });
      // right: strip → decode → KeyFactory steps
      const steps = [['strip the lines', 'strip the begin', C.faint], ['Base64-decode', 'decode the rest', C.violet], ['KeyFactory', 'Key Factory', S.col]];
      steps.forEach((s, i) => {
        const p = S.pw(0, s[1], 0.5, 0, back);
        pop(c, 1610, 260 + i * 110, p, (a) => { cell(c, -200, -36, 400, 72, s[0], s[2], a * (k === 0 ? 1 : 0.5), { size: 22, mono: false, w: 700 }); });
        if (i < 2) E.arrow(c, [[1610, 298 + i * 110], [1610, 330 + i * 110]], S.pw(0, steps[i + 1][1], 0.4), { col: C.dim, lw: 2.5 });
      });
      // beat 1: the label → spec table
      const p1 = S.p(1, 0.6);
      const rows = [
        { cells: ['PUBLIC KEY', 'SPKI (X.509)', 'X509EncodedKeySpec'], a: S.pw(1, 'public keys', 0.5) },
        { cells: ['PRIVATE KEY', 'PKCS #8', 'PKCS8EncodedKeySpec'], a: S.pw(1, 'private ones', 0.5) },
        { cells: ['RSA PRIVATE KEY', 'PKCS #1 (older)', 'convert to PKCS #8 first'], a: S.pw(1, 'P K C S 1', 0.5), tc: C.gold },
      ];
      E.table(c, 110, 610, [{ w: 400 }, { w: 380 }, { w: 560 }], rows, { header: ['PEM LABEL', 'STRUCTURE', 'IN JAVA'], rh: 56, size: 23, a: p1, mono: false });
      E.txt(c, 'openssl pkcs8 -topk8 -nocrypt -in old.pem', 1470, 872, { size: 18, w: 600, mono: true, col: C.gold, al: 'center', a: S.pw(1, 'convert it first', 0.5) });
    },
  };

  // ================================================================ SECURITY LEVELS
  SC.levels = {
    head: 'Security levels {compared}',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      const a0 = S.at(0, 0.6);
      const rows = [
        ['112', '3DES (3-key)', '2048', '224', 'SHA-224'],
        ['128', 'AES-128', '3072', '256: P-256, X25519', 'SHA-256'],
        ['192', 'AES-192', '7680', '384: P-384', 'SHA-384'],
        ['256', 'AES-256', '15360', '512+: P-521', 'SHA-512'],
      ];
      const colOn = (j) => k === 1 && j >= 1;
      const tr = rows.map((r, i) => ({
        cells: r,
        hl: i === 1 ? S.col : null,
        hlA: 0.08 + 0.06 * S.pw(0, '128-bit security', 0.5),
        glow: 0,
        a: S.at(0.2 + i * 0.15, 0.5),
        cellCols: r.map((_, j) => (colOn(j) && i !== 1 ? C.gold : C.ink)),
        w: i === 1 ? 800 : 600,
      }));
      E.table(c, 110, 230, [{ w: 200, al: 'center' }, { w: 320 }, { w: 300, al: 'center' }, { w: 440 }, { w: 300 }], tr,
        { header: ['SECURITY BITS', 'SYMMETRIC KEY', 'RSA / DH (bits)', 'ELLIPTIC CURVE (bits)', 'HASH (collisions)'], rh: 64, size: 26, a: a0 });
      E.txt(c, 'NIST SP 800-57 Part 1', 1770, 580, { size: 17, w: 600, col: C.faint, al: 'right', a: a0 });
      // beat 0 notes
      const n0 = S.pw(1, 'Lectures 3 and 11', 0.5, 0, back);
      card(c, 520, 700, 760, 130, 'LECTURE 3: HASHES', 'collisions: half the output (birthday bound)', C.gold, n0 * (k === 1 ? 1 : 0.45), { size: 23 });
      const n1 = S.pw(1, 'a 256-bit curve', 0.5, 0, back);
      card(c, 1380, 700, 760, 130, 'LECTURE 11: RSA / DH vs CURVES', 'integers have special attacks; curves only ~√n', C.gold, n1 * (k === 1 ? 1 : 0.45), { size: 23 });
      // beat 2: the weakest link
      const p2 = S.p(2, 0.6);
      if (p2 > 0) {
        const Y = 830;
        const g = S.pw(2, 'weakest part', 0.6, 0, back);
        pop(c, 560, Y, g, (a) => cell(c, -240, -34, 480, 68, 'AES-256 data key: 256', C.mint, a, { size: 22 }));
        pop(c, 1100, Y, S.pw(2, 'R S A 2048', 0.6, 0, back), (a) => cell(c, -230, -34, 460, 68, 'wrapped by RSA-2048: 112', C.red, a, { size: 22, glow: 0.6 }));
        E.txt(c, '=  112 bits', 1380, Y, { size: 32, w: 800, mono: true, col: C.red, a: S.pw(2, 'gives 112', 0.5) });
      }
      void t;
    },
  };

  // ================================================================ IN PRACTICE
  SC.meet = {
    head: "Where you'll {meet} it",
    draw(c, S) {
      const t = S.t;
      const items = [
        ['📄', 'For one recipient', 'a file, a secret, or a form field only one backend service can open', 0, 'encrypt a file', C.cyan],
        ['☁️', 'Cloud storage', 'envelope encryption: data keys wrapped by a KMS master key', 0, 'envelope encryption', C.pink],
        ['✉️', 'PGP and S/MIME', 'email: one session key, wrapped for each recipient', 1, 'P G P', C.gold],
        ['🧩', 'HPKE inside protocols', 'MLS group messaging, Oblivious HTTP, TLS Encrypted Client Hello', 1, 'H P K E sits', C.mint],
      ];
      items.forEach((it, i) => {
        const p = S.pw(it[3], it[4], 0.6, 0, back);
        if (p <= 0) return;
        const x = 110 + i * 432, y = 250;
        c.save(); c.translate(x + 200, y + 280); c.scale(0.8 + 0.2 * p, 0.8 + 0.2 * p);
        E.panel(c, -200, -280, 400, 560, { tint: it[5], glow: it[5], glowA: 0.4, a: clamp(p), r: 22 });
        E.emoji(c, it[0], 0, -180, 64, clamp(p));
        E.txt(c, it[1], 0, -90, { size: 27, w: 800, al: 'center', a: clamp(p), col: it[5] });
        E.para(c, it[2], -170, -40, 340, { size: 25, w: 600, col: C.dim, a: clamp(p), lh: 1.4 });
        const u = ((t + i * 0.7) % 3) / 3;
        E.ring(c, 0, 190, 34, it[5], 2.5, clamp(p) * (0.5 + 0.5 * Math.sin(u * Math.PI * 2)));
        E.emoji(c, '🔑', 0, 190, 30, clamp(p));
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
        ['🧩', 'KEM / DEM', 'public-key crypto carries a fresh key; an AEAD carries the data', C.orange, 'carries a fresh key'],
        ['📮', 'HPKE', 'X25519 + HKDF + AEAD, from a library; 48 bytes of overhead', C.gold, 'Prefer H P K E'],
        ['📄', 'Key formats', 'PEM = Base64 of DER; SPKI for public, PKCS #8 for private keys', C.violet, 'know your key formats'],
        ['❓', 'No sender proof', 'anyone can encrypt to a public key: decrypting proves nothing about who sent it', C.pink, 'remember'],
      ];
      items.forEach((it, i) => {
        const p = back(clamp((t - S.w(0, it[4]) - 0.1) / 0.6));
        if (p <= 0) return;
        const y = 222 + i * 150;
        c.save(); c.translate(960, y + 65); c.scale(0.85 + 0.15 * p, 0.85 + 0.15 * p);
        E.panel(c, -820, -64, 1640, 128, { tint: it[3], glow: it[3], glowA: 0.5, a: clamp(p), r: 22 });
        E.emoji(c, it[0], -740, 0, 56, clamp(p));
        E.txt(c, it[1], -660, -24, { size: 23, w: 800, col: it[3], ls: 3, a: clamp(p) });
        E.txt(c, it[2], -660, 20, { size: 28, w: 700, a: clamp(p) });
        c.restore();
      });
      const fin = S.at(S.dur - 2.6, 0.8);
      E.txt(c, 'Cryptography for Programmers  ·  Lecture 13  ·  Hybrid Encryption', E.W / 2, 860, { size: 24, w: 600, al: 'center', col: C.dim, a: fin, ls: 2 });
    },
  };
})();
