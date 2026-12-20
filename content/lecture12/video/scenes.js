/* Lecture 12 video scenes (Public-Key Crypto II: RSA & Hybrid Encryption). Registered with LV.def(12); see tools/video/README.md.
   Each scene: draw(c, S, E). Every frame is a pure function of S.t. */
(function () {
  'use strict';
  const SC = window.LV.def(12);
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
    if (o.line2) E.txt(c, o.line2, 0, -h / 2 + 34 + (o.gap || 40) + 36, { size: o.size2 || 20, w: 600, al: 'center', a, col: C.dim });
    c.restore();
  }
  // a pop-in wrapper: scale around (x, y)
  function pop(c, x, y, p, fn) {
    if (p <= 0) return;
    c.save(); c.translate(x, y); c.scale(0.8 + 0.2 * p, 0.8 + 0.2 * p); fn(clamp(p)); c.restore();
  }
  // a box labelled "x^e mod n"-style operation
  function opBox(c, x, y, w, h, label, sub, col, a) {
    if (a <= 0) return;
    E.panel(c, x, y, w, h, { tint: col, a, r: 14 });
    E.txt(c, label, x + w / 2, y + h / 2 - (sub ? 12 : 0), { size: 24, w: 800, col, al: 'center', a, mono: true });
    if (sub) E.txt(c, sub, x + w / 2, y + h / 2 + 20, { size: 17, w: 600, col: C.dim, al: 'center', a });
  }

  // drifting big numbers (background texture)
  function numRain(c, t, o) {
    const n = o.n || 26, a0 = o.a == null ? 1 : o.a;
    for (let i = 0; i < n; i++) {
      const x = 80 + (i / (n - 1)) * (E.W - 160) + (rnd(i, 3) - 0.5) * 30;
      const sp = 30 + rnd(i, 4) * 50;
      const len = 5 + Math.floor(rnd(i, 5) * 6);
      const y0 = ((rnd(i, 6) * 1400 + t * sp) % 1400) - 300;
      for (let k = 0; k < len; k++) {
        const y = y0 - k * 34;
        if (y < -20 || y > 1100) continue;
        const ch = String(Math.floor(rnd(i * 31 + k + Math.floor(t * 2 + rnd(i, 7) * 9), 8) * 100)).padStart(2, '0');
        const col = i % 3 === 0 ? C.cyan : i % 3 === 1 ? C.gold : C.violet;
        E.txt(c, ch, x, y, { size: 18, w: 500, mono: true, al: 'center', col, a: a0 * (k === 0 ? 0.55 : 0.22 * (1 - k / len)) });
      }
    }
  }

  // ================================================================ TITLE
  SC.title = {
    noHeader: true,
    draw(c, S) {
      const t = S.t;
      numRain(c, t, { a: 0.8 * S.at(0, 1.5) });
      const pk = S.at(0.15, 0.8);
      E.txt(c, 'CRYPTOGRAPHY FOR PROGRAMMERS  ·  LECTURE 12', E.W / 2, 228 - (1 - pk) * 10, { size: 24, w: 700, al: 'center', col: C.cyan, ls: 6, a: pk });
      const lines = ['Public-Key Crypto II:', 'RSA & Hybrid Encryption'];
      let k = 0;
      lines.forEach((title, li) => {
        const size = 92;
        const total = E.measure(c, title, size, 800);
        let x = E.W / 2 - total / 2;
        for (let i = 0; i < title.length; i++, k++) {
          const ch = title[i];
          const w = E.measure(c, ch, size, 800);
          const p = back(clamp((t - 0.3 - k * 0.022) / 0.6));
          const col = mixc(mixc(C.cyan, C.gold, clamp(k / 20)), C.orange, clamp((k - 22) / 20));
          c.save();
          c.translate(x + w / 2, 340 + li * 112 + (1 - p) * 40);
          c.scale(0.6 + 0.4 * p, 0.6 + 0.4 * p);
          E.txt(c, ch, 0, 0, { size, w: 800, al: 'center', col, a: clamp(p), glow: 26, glowCol: rgba(col, 0.6) });
          c.restore();
          x += w;
        }
      });
      c.save();
      const ul = S.at(1.0, 1.2, ease.inOut);
      const g = c.createLinearGradient(E.W / 2 - 560, 0, E.W / 2 + 560, 0);
      g.addColorStop(0, rgba(C.cyan, 0)); g.addColorStop(0.5, rgba(C.gold, 0.9)); g.addColorStop(1, rgba(C.orange, 0));
      c.fillStyle = g; c.fillRect(E.W / 2 - 560 * ul, 528, 1120 * ul, 3);
      c.restore();
      const qs = [
        ['🔓', 'lock with a public key', 'public key', C.cyan],
        ['🧮', 'RSA: n = p × q', 'R S A', C.gold],
        ['🧩', 'hybrid: RSA wraps an AES key', 'hybrid', C.orange],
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

  // ================================================================ IDEA: a public padlock
  SC.idea = {
    head: 'A public key works like an {open padlock}',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      const dim = k === 2 ? 0.45 : 1;
      const a0 = S.at(0, 0.6);
      // Bob and his key pair
      const BX = 120, BY = 230;
      E.panel(c, BX, BY, 520, 400, { tint: S.col, a: a0 * dim, r: 22 });
      E.emoji(c, '👨', BX + 70, BY + 60, 50, a0 * dim);
      E.txt(c, "BOB'S KEY PAIR", BX + 120, BY + 60, { size: 21, w: 800, col: S.col, ls: 3, a: a0 * dim });
      cell(c, BX + 40, BY + 120, 440, 100, '', C.cyan, a0 * dim, { fillA: 0.1, r: 14 });
      E.emoji(c, '🔓', BX + 100, BY + 170, 50, a0 * dim);
      E.txt(c, 'public key', BX + 150, BY + 155, { size: 26, w: 800, col: C.cyan, a: a0 * dim });
      E.txt(c, 'copy it to anyone', BX + 150, BY + 190, { size: 20, w: 600, col: C.dim, a: a0 * dim });
      const pPriv = S.pw(1, 'private key', 0.5);
      cell(c, BX + 40, BY + 250, 440, 100, '', C.gold, a0 * dim, { fillA: 0.1 + 0.06 * pPriv, r: 14 });
      E.ring(c, BX + 100, BY + 300, 36, C.gold, 2.5, pPriv * (1 - S.p(2)) * (0.6 + 0.4 * Math.sin(t * 5)));
      E.emoji(c, '🔑', BX + 100, BY + 300, 50, a0 * dim);
      E.txt(c, 'private key', BX + 150, BY + 285, { size: 26, w: 800, col: C.gold, a: a0 * dim });
      E.txt(c, 'never leaves Bob', BX + 150, BY + 320, { size: 20, w: 600, col: C.dim, a: a0 * dim });
      // senders receive copies
      const senders = [['👩', 'Alice'], ['🧑', 'Carol'], ['👵', 'Dave']];
      const SX = 1480;
      senders.forEach((s, i) => {
        const y = 290 + i * 140;
        const pa = S.p(0, 0.5, 0.3 + i * 0.15);
        E.emoji(c, s[0], SX + 220, y, 50, pa * dim);
        E.txt(c, s[1], SX + 220, y + 44, { size: 18, w: 700, col: C.dim, al: 'center', a: pa * dim });
        const pc = S.pw(0, 'hand out', 1.0, i * 0.25, ease.inOut);
        if (pc > 0) {
          const pts = E.bez(BX + 520, BY + 170, SX + 120, y, 24);
          const [px, py] = E.pointAt(pts, pc);
          E.arrow(c, pts, pc, { col: rgba(C.cyan, 0.5), lw: 2, dash: [8, 8], head: 0, a: dim });
          E.emoji(c, '🔓', px, py, 40, dim);
        }
      });
      // beat 1: Carol locks a message, it travels to Bob, the private key opens it
      const pl = S.pw(1, 'snap it shut', 0.5, 0, back);
      const MY = 430;
      const gone = 1 - S.pw(1, 'Only the private key', 0.3);
      pop(c, 1240, MY, pl * gone, (a) => {
        E.panel(c, -120, -50, 240, 100, { tint: C.mint, a: a * dim, r: 14 });
        E.txt(c, 'meet at 9', 0, 0, { size: 24, w: 700, al: 'center', a: a * dim * (1 - S.pw(1, 'snap it shut', 0.4, 0.5)) });
      });
      const locked = S.pw(1, 'snap it shut', 0.4, 0.5);
      if (pl > 0) E.emoji(c, locked > 0.5 ? '🔒' : '🔓', 1240, MY, 52, clamp(pl) * dim * gone);
      const tr = S.pw(1, 'Only the private key', 1.2, 0, ease.inOut);
      if (tr > 0) {
        const x = lerp(1240, BX + 760, tr);
        cell(c, x - 90, MY - 40, 180, 80, '', C.mint, (1 - S.pw(1, 'opens it', 0.3)) * dim, { fillA: 0.12, r: 14 });
        E.emoji(c, '🔒', x, MY, 46, (1 - S.pw(1, 'opens it', 0.3)) * dim);
      }
      const po = S.pw(1, 'opens it', 0.6, 0, back);
      pop(c, BX + 760, MY, po, (a) => {
        E.panel(c, -110, -60, 220, 120, { tint: C.gold, glow: C.gold, glowA: 0.4, a: a * dim, r: 14 });
        E.emoji(c, '🔑', 0, -22, 38, a * dim);
        E.txt(c, 'meet at 9', 0, 30, { size: 24, w: 700, al: 'center', col: C.mint, a: a * dim });
      });
      // beat 2: compare with Diffie-Hellman
      const pd = S.pw(2, 'Diffie', 0.6, 0, back);
      card(c, 520, 790, 760, 170, 'DIFFIE–HELLMAN (LECTURE 12)', 'both parties take part to agree a key', C.violet, pd, { size: 26 });
      const pr = S.pw(2, 'With R S A', 0.6, 0, back);
      card(c, 1400, 790, 760, 170, 'RSA ENCRYPTION', 'encrypt to someone offline', S.col, pr, { size: 26, glow: true, line2: 'only their public key is needed' });
      void t;
    },
  };

  // ================================================================ KEYGEN
  SC.keygen = {
    head: 'A toy {RSA} key, by hand',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 5);
      const a0 = S.at(0, 0.6);
      E.panel(c, 100, 215, 1040, 670, { tint: S.col, a: a0 * 0.9, r: 22 });
      E.txt(c, 'KEY GENERATION', 140, 255, { size: 19, w: 800, col: S.col, ls: 3, a: a0 });
      const rows = [
        [0, 0, 'p = 5,  q = 11', 'two secret primes', C.pink, 'p is 5'],
        [1, 1, 'n = p × q = 55', 'the public modulus', C.cyan, 'n is 55'],
        [2, 2, 'φ(n) = (p − 1)(q − 1) = 4 × 10 = 40', 'secret', C.pink, 'times q minus 1'],
        [3, 3, 'e = 3', 'public exponent; no common factor with 40', C.cyan, 'exponent'],
        [4, 3, 'd = 27', '3 × 27 = 81 = 2 × 40 + 1, so e × d = 1 (mod 40)', C.gold, 'd is 27'],
      ];
      rows.forEach((r, i) => {
        const p = S.pw(r[1], r[5], 0.6);
        if (p <= 0) return;
        const y = 320 + i * 112;
        const on = k === r[1] && (i !== 3 || S.t < S.w(3, 'd is 27')) && (i !== 4 || S.t >= S.w(3, 'd is 27'));
        const a = p * (on || k === 4 ? 1 : 0.6);
        cell(c, 130, y - 42, 980, 92, '', r[4], a, { fillA: on ? 0.13 : 0.05, r: 14 });
        E.txt(c, r[2], 160, y - 6 + (1 - p) * 10, { size: 32, w: 800, mono: true, col: C.ink, a });
        E.txt(c, r[3], 160, y + 30, { size: 20, w: 600, col: on ? r[4] : C.dim, a });
      });
      // right: two primes merging into n
      const RX = 1480, RY = 420;
      const pm = S.pw(1, 'Multiply', 0.9, 0, ease.inOut);
      const pp = S.p(0, 0.6, 0.6, back);
      const fadeR = 1 - S.p(4, 0.5);
      if (pp > 0) {
        const off = lerp(150, 0, pm);
        E.dot(c, RX - off, RY, lerp(60, 0, pm), C.pink, clamp(pp) * fadeR * (1 - pm * 0.8), 20);
        E.dot(c, RX + off, RY, lerp(60, 0, pm), C.pink, clamp(pp) * fadeR * (1 - pm * 0.8), 20);
        E.txt(c, '5', RX - off, RY, { size: 44, w: 800, al: 'center', a: clamp(pp) * fadeR * (1 - pm) });
        E.txt(c, '11', RX + off, RY, { size: 44, w: 800, al: 'center', a: clamp(pp) * fadeR * (1 - pm) });
      }
      const pn = S.pw(1, 'n is 55', 0.6, 0, back);
      pop(c, RX, RY, pn * fadeR, (a) => {
        E.dot(c, 0, 0, 90, C.cyan, a * 0.18, 30);
        E.ring(c, 0, 0, 90, C.cyan, 3, a);
        E.txt(c, '55', 0, 0, { size: 60, w: 800, al: 'center', a });
        E.txt(c, 'n (public)', 0, 122, { size: 22, w: 700, col: C.cyan, al: 'center', a });
      });
      const pph = S.p(2, 0.6);
      E.txt(c, 'φ(n) is easy only if you know p and q', RX, RY + 190, { size: 22, w: 700, col: C.pink, al: 'center', a: pph * fadeR });
      // beat 4: the two keys
      const pk1 = S.pw(4, 'public key', 0.6, 0, back);
      card(c, RX, 360, 600, 170, 'PUBLIC KEY', '(n, e) = (55, 3)', C.cyan, pk1, { size: 34, mono: true, glow: true, gap: 46 });
      const pk2 = S.pw(4, 'private key', 0.6, 0, back);
      card(c, RX, 570, 600, 170, 'PRIVATE KEY', 'd = 27', C.gold, pk2, { size: 34, mono: true, glow: true, gap: 46 });
      const pk3 = S.pw(4, 'Keep p and q', 0.6, 0, back);
      E.chip(c, RX, 760, 'p, q and φ(n) stay secret too', { col: C.pink, size: 22, a: clamp(pk3), s: 0.7 + 0.3 * pk3 });
      void t;
    },
  };

  // ================================================================ ENCRYPT / DECRYPT on a mod-55 clock
  SC.encrypt = {
    head: 'Encrypt: {c = mᵉ mod n}. Decrypt: {m = cᵈ mod n}',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 4);
      const a0 = S.at(0, 0.6);
      const CX = 470, CY = 560, R = 270, N = 55;
      const ang = (v) => -Math.PI / 2 + (2 * Math.PI * v) / N;
      const pos = (v, r = R) => [CX + Math.cos(ang(v)) * r, CY + Math.sin(ang(v)) * r];
      // the clock
      E.ring(c, CX, CY, R, S.col, 2, a0 * 0.7);
      for (let v = 0; v < N; v++) {
        const [x1, y1] = pos(v, R - 10), [x2, y2] = pos(v, R + 10);
        c.save(); c.globalAlpha *= a0 * (v % 5 === 0 ? 0.9 : 0.4); c.strokeStyle = S.col; c.lineWidth = v % 5 === 0 ? 3 : 1.5;
        c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); c.restore();
      }
      [0, 10, 20, 30, 40, 50].forEach((v) => { const [x, y] = pos(v, R + 34); E.txt(c, String(v), x, y, { size: 18, w: 700, col: C.dim, al: 'center', a: a0 }); });
      E.txt(c, 'MOD 55', CX, CY - R - 62 + 10, { size: 18, w: 800, col: S.col, ls: 3, al: 'center', a: a0 * 0 });
      // the message 7
      const p7 = S.pw(0, 'message 7', 0.5, 0, back);
      const [x7, y7] = pos(7);
      E.dot(c, x7, y7, 14, C.mint, clamp(p7), 20);
      { const [lx, ly] = pos(7, R + 58); E.txt(c, 'm = 7', lx, ly, { size: 22, w: 800, col: C.mint, al: 'center', a: clamp(p7) }); }
      // the walk: 343 steps = 6 laps + 13
      const pw = clamp((t - S.w(0, '343')) / Math.max(0.5, S.w(1, 'is 13') - S.w(0, '343')));
      const u = ease.inOut(pw) * 343;
      if (pw > 0) {
        const laps = Math.floor(u / N);
        const [dx, dy] = pos(u % N);
        // trail
        c.save(); c.globalAlpha *= 0.85; c.strokeStyle = rgba(C.orange, 0.8); c.lineWidth = 4; c.beginPath();
        const from = Math.max(0, u - 30);
        for (let s = 0; s <= 30; s++) { const v = lerp(from, u, s / 30); const [x, y] = pos(v % N, R - 22); if (s === 0) c.moveTo(x, y); else c.lineTo(x, y); }
        c.stroke(); c.restore();
        E.dot(c, dx, dy, 12, C.orange, 1, 24);
        E.txt(c, String(Math.round(u)), CX, CY - 30, { size: 56, w: 800, al: 'center', mono: true, col: C.orange, a: 1 - S.p(2, 0.4) });
        E.txt(c, 'lap ' + laps + ' of 6', CX, CY + 30, { size: 22, w: 700, al: 'center', col: C.dim, a: 1 - S.p(2, 0.4) });
      }
      const p13 = S.pw(1, 'ciphertext is 13', 0.5, 0, back);
      const [x13, y13] = pos(13);
      E.dot(c, x13, y13, 16, C.cyan, clamp(p13), 26);
      { const [lx, ly] = pos(13.5, R + 62); E.txt(c, 'c = 13', lx + 4, ly, { size: 22, w: 800, col: C.cyan, al: 'center', a: clamp(p13) }); }
      // decrypt: jump back from 13 to 7
      const pd = S.pw(2, 'gives back 7', 0.8, 0, ease.inOut);
      if (S.t >= S.b(2)) {
        E.txt(c, '13²⁷ mod 55', CX, CY - 24, { size: 36, w: 800, al: 'center', mono: true, col: C.gold, a: S.p(2, 0.5) });
        E.txt(c, '= 7', CX, CY + 30, { size: 40, w: 800, al: 'center', mono: true, col: C.mint, a: pd });
        const [ax, ay] = pos(13, R - 90), [bx, by] = pos(7, R - 90);
        E.arrow(c, [[ax, ay], [(ax + bx) / 2 - 20, (ay + by) / 2 + 30], [bx, by]], pd, { col: C.gold, lw: 3 });
      }
      // right: the steps
      const RX = 900;
      E.panel(c, RX, 220, 930, 520, { tint: S.col, a: a0 * 0.9, r: 22 });
      E.txt(c, 'PUBLIC (n, e) = (55, 3)   ·   PRIVATE d = 27', RX + 40, 262, { size: 20, w: 800, col: S.col, ls: 1, a: a0 });
      const steps = [
        [0, 'raise it', 'c = 7³ mod 55', 'encrypt with the public e', C.cyan],
        [0, '343', '7³ = 343', '7 × 7 × 7', C.ink],
        [1, 'is 13', '343 = 6 × 55 + 13', 'six full laps, then 13 more', C.orange],
        [1, 'ciphertext is 13', 'c = 13', 'the ciphertext', C.cyan],
        [2, 'gives back 7', 'm = 13²⁷ mod 55 = 7', 'decrypt with the private d', C.mint],
      ];
      steps.forEach((s, i) => {
        const p = S.pw(s[0], s[1], 0.5);
        if (p <= 0) return;
        const y = 320 + i * 86;
        const on = k === s[0];
        E.txt(c, s[2], RX + 50 + (1 - p) * 20, y, { size: 32, w: 800, mono: true, col: s[4], a: p * (on || k === 3 ? 1 : 0.55) });
        E.txt(c, s[3], RX + 890, y + 2, { size: 19, w: 600, col: C.dim, al: 'right', a: p * (on || k === 3 ? 1 : 0.55) });
      });
      const p3 = S.p(3, 0.6, 0, back);
      card(c, RX + 465, 820, 930, 130, 'REAL KEYS: THE SAME ARITHMETIC', 'n has 3072 bits (925 digits); e = 65537', C.gold, p3, { size: 27, glow: true });
      void t;
    },
  };

  // ================================================================ FACTORING
  SC.factoring = {
    head: "RSA's security rests on {factoring n}",
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      const a0 = S.at(0, 0.6);
      // chain: n -> p, q -> phi -> d
      const chain = [
        ['n', 'public', C.cyan],
        ['p, q', 'factor n', C.pink],
        ['φ(n)', '(p − 1)(q − 1)', C.pink],
        ['d', 'private key', C.gold],
      ];
      const dimTop = k === 2 ? 0.5 : 1;
      chain.forEach((ch, i) => {
        const p = S.p(0, 0.5, 0.3 + i * 0.45, back);
        const x = 150 + i * 440;
        pop(c, x + 150, 300, p, (a) => {
          E.panel(c, -150, -60, 300, 120, { tint: ch[2], glow: i === 1 ? ch[2] : null, glowA: 0.4, a: a * dimTop, r: 18 });
          E.txt(c, ch[0], 0, -14, { size: 36, w: 800, mono: true, col: ch[2], al: 'center', a: a * dimTop });
          E.txt(c, ch[1], 0, 30, { size: 19, w: 600, col: C.dim, al: 'center', a: a * dimTop });
        });
        if (i > 0) E.arrow(c, [[x - 130, 300], [x - 10, 300]], S.p(0, 0.5, 0.3 + i * 0.45), { col: C.dim, lw: 3, a: dimTop });
      });
      const ph = S.pw(0, 'factoring n', 0.5, 0, back);
      E.chip(c, 740, 400, 'the hard step', { col: C.pink, size: 22, a: clamp(ph) * dimTop, s: 0.7 + 0.3 * ph });
      // beat 1: 55 vs a 2048-bit n
      const p1 = S.p(1, 0.6);
      const a1 = p1 * (1 - S.p(2, 0.5));
      E.panel(c, 120, 470, 520, 400, { tint: C.mint, a: a1, r: 22 });
      E.txt(c, 'n = 55', 380, 560, { size: 46, w: 800, mono: true, al: 'center', a: a1 });
      const pf = S.p(1, 0.5, 0.6, back);
      E.txt(c, '= 5 × 11', 380, 640, { size: 46, w: 800, mono: true, al: 'center', col: C.mint, a: clamp(pf) * a1 });
      E.check(c, 380, 760, 50, C.mint, clamp(pf), a1);
      E.txt(c, 'instant', 380, 830, { size: 22, w: 700, al: 'center', col: C.mint, a: clamp(pf) * a1 });
      const pb = S.pw(1, '2048-bit', 0.6);
      const ab = pb * (1 - S.p(2, 0.5));
      E.panel(c, 690, 470, 1120, 400, { tint: C.pink, a: ab, r: 22 });
      E.txt(c, 'n = a 2048-bit number (617 decimal digits)', 730, 510, { size: 20, w: 800, col: C.pink, a: ab });
      for (let r = 0; r < 7; r++) {
        const reveal = clamp(pb * 3 - r * 0.25);
        E.txt(c, hexStr(Math.floor(64 * reveal), 200 + r), 730, 560 + r * 36, { size: 21, w: 500, mono: true, col: rgba(C.ink, 0.75), a: ab });
      }
      E.txt(c, '= ? × ?', 1560, 820, { size: 40, w: 800, mono: true, col: C.pink, al: 'center', a: ab * S.pw(1, 'far beyond', 0.5) });
      // a stalled progress bar
      const pr = S.pw(1, 'far beyond', 0.6);
      const barW = 560;
      cell(c, 730, 805, barW, 26, '', C.pink, ab * pr, { fillA: 0.06, r: 13 });
      const fill = 8 + 6 * Math.sin(t * 3) * 0.2;
      cell(c, 730, 805, fill, 26, '', C.pink, ab * pr, { fillA: 0.6, r: 13 });
      // beat 2: key sizes
      const p2 = S.p(2, 0.6);
      if (p2 > 0) {
        const rows = [
          ['1024 bits', 'about 80', 'retired: do not use', C.red, '1024-bit'],
          ['2048 bits', '112', 'today\'s minimum', C.gold, 'minimum'],
          ['3072 bits', '128', 'recommended for new keys', C.mint, '3072'],
        ];
        E.panel(c, 330, 470, 1260, 400, { tint: S.col, glow: S.col, glowA: 0.35, a: p2, r: 22, fill: 'rgba(16,20,27,0.92)' });
        E.txt(c, 'RSA KEY SIZE', 380, 520, { size: 19, w: 800, col: S.col, ls: 3, a: p2 });
        E.txt(c, 'SECURITY (BITS)', 900, 520, { size: 19, w: 800, col: S.col, ls: 3, a: p2 });
        rows.forEach((r, i) => {
          const q = S.pw(2, r[4], 0.5, 0, back);
          if (q <= 0) return;
          const y = 600 + i * 92;
          cell(c, 360, y - 38, 1200, 76, '', r[3], clamp(q), { fillA: i === 2 ? 0.22 : 0.12, r: 14 });
          E.txt(c, r[0], 390, y, { size: 30, w: 800, mono: true, col: r[3], a: clamp(q) });
          E.txt(c, r[1], 900, y, { size: 30, w: 800, mono: true, a: clamp(q) });
          E.txt(c, r[2], 1530, y, { size: 24, w: 700, col: r[3], al: 'right', a: clamp(q) });
        });
      }
      void t;
    },
  };

  // ================================================================ TEXTBOOK: deterministic
  SC.textbook = {
    head: 'Textbook RSA is {deterministic}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      // the same message twice
      const rowsY = [300, 400];
      rowsY.forEach((y, i) => {
        const p = S.pw(0, 'deterministic', 0.5, i * 0.4, back);
        pop(c, 560, y, p, (a) => {
          cell(c, -420, -36, 200, 72, '7', C.mint, a, { size: 32 });
          E.arrow(c, [[-210, 0], [-110, 0]], a, { col: C.dim, lw: 3 });
          opBox(c, -100, -40, 240, 80, 'm³ mod 55', null, S.col, a);
          E.arrow(c, [[150, 0], [250, 0]], a, { col: C.dim, lw: 3 });
          cell(c, 260, -36, 200, 72, '13', C.cyan, a, { size: 32, glow: 0.6 });
        });
      });
      const pe = S.pw(0, 'deterministic', 0.5, 1.0, back);
      E.chip(c, 1260, 350, 'same input → same output, every time', { col: S.col, size: 24, a: clamp(pe) * (1 - 0.5 * S.p(1)), s: 0.7 + 0.3 * pe });
      // beat 1: guessing yes or no
      const p1 = S.p(1, 0.6);
      E.panel(c, 120, 490, 1680, 380, { tint: C.pink, a: p1, r: 22 });
      E.emoji(c, '🦹', 200, 560, 50, p1);
      E.txt(c, 'MALLORY SEES THE CIPHERTEXT OF A VOTE', 250, 560, { size: 21, w: 800, col: C.pink, ls: 2, a: p1 });
      const ct = '5e09c1a7…';
      cell(c, 200, 620, 360, 70, 'c = ' + ct, C.cyan, p1, { size: 24 });
      const guesses = [['"yes"', '5e09c1a7…', true], ['"no"', 'b2d4f086…', false]];
      guesses.forEach((g, i) => {
        const q = S.pw(1, 'encrypts both', 0.5, i * 0.5, back);
        if (q <= 0) return;
        const y = 640 + i * 110;
        E.txt(c, 'Enc(public key, ' + g[0] + ')', 680, y, { size: 26, w: 700, mono: true, a: clamp(q) });
        E.arrow(c, [[1130, y], [1200, y]], q, { col: C.dim, lw: 3 });
        cell(c, 1210, y - 34, 260, 68, g[1], g[2] ? C.cyan : C.dim, clamp(q), { size: 24 });
        const m = S.pw(1, 'compares', 0.5, 0, back);
        if (g[2]) { E.check(c, 1530, y, 40, C.mint, clamp(m), 1); E.txt(c, 'match: the vote was yes', 1580, y, { size: 22, w: 800, col: C.mint, a: clamp(m) }); }
        else E.cross(c, 1530, y, 30, C.red, clamp(m), 1);
      });
      E.txt(c, 'no private key needed: the public key is public', 380, 830, { size: 22, w: 600, col: C.dim, al: 'center', a: S.pw(1, 'compares', 0.5, 0.5) });
      void t; void a0;
    },
  };

  // ================================================================ MALLEABLE
  SC.malleable = {
    head: 'Textbook RSA is {malleable}',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      const Y = 360;
      const a0 = S.at(0, 0.6);
      cell(c, 140, Y - 45, 230, 90, 'c = 13', C.cyan, a0, { size: 32 });
      E.txt(c, 'Encrypt(7)', 255, Y + 75, { size: 20, w: 600, col: C.dim, al: 'center', a: a0 });
      const pm = S.pw(0, 'multiplies', 0.6, 0, back);
      pop(c, 590, Y, pm, (a) => {
        E.emoji(c, '🦹', 0, -110, 50, a);
        opBox(c, -150, -50, 300, 100, '× 2³ mod 55', '× 8, with the public e', C.pink, a);
      });
      E.arrow(c, [[380, Y], [430, Y]], pm, { col: C.pink, lw: 3 });
      const p1 = S.pw(1, 'She gets 49', 0.6, 0, back);
      E.arrow(c, [[750, Y], [810, Y]], p1, { col: C.pink, lw: 3 });
      pop(c, 935, Y, p1, (a) => {
        cell(c, -115, -45, 230, 90, "c' = 49", C.pink, a, { size: 32, glow: 0.6 });
        E.txt(c, '13 × 8 = 104 = 55 + 49', 0, 75, { size: 20, w: 600, col: C.dim, al: 'center', a, mono: true });
      });
      const pd = S.pw(1, 'decrypts to 14', 0.6, 0, back);
      E.arrow(c, [[1060, Y], [1180, Y]], pd, { col: C.gold, lw: 3 });
      pop(c, 1290, Y, pd, (a) => {
        opBox(c, -100, -50, 200, 100, 'cᵈ mod 55', 'Bob decrypts', C.gold, a);
      });
      E.arrow(c, [[1400, Y], [1460, Y]], pd, { col: C.gold, lw: 3 });
      pop(c, 1600, Y, pd, (a) => {
        cell(c, -130, -45, 260, 90, 'm = 14', C.mint, a, { size: 32, glow: 0.6 });
        E.txt(c, '= 2 × 7', 0, 75, { size: 24, w: 800, col: C.mint, al: 'center', a, mono: true });
      });
      // the algebra
      const pa = S.pw(1, 'exactly twice', 0.6);
      E.panel(c, 380, 520, 1160, 130, { tint: S.col, a: pa * (k === 2 ? 0.6 : 1), r: 20 });
      E.txt(c, '(2³ × 7³) mod 55  =  (2 × 7)³ mod 55', 960, 570, { size: 34, w: 800, mono: true, al: 'center', a: pa });
      E.txt(c, 'multiply ciphertexts and the plaintexts multiply', 960, 618, { size: 21, w: 600, col: C.dim, al: 'center', a: pa });
      const p2 = S.p(2, 0.6, 0, back);
      card(c, 600, 790, 720, 150, 'NO KEY, NO ERROR', 'a predictable change that nobody notices', C.pink, p2, { size: 25, glow: true });
      const p3 = S.pw(2, 'just like', 0.6, 0, back);
      card(c, 1380, 790, 720, 150, 'LECTURE 12 AGAIN', 'CTR bit flips: encryption alone is malleable', C.cyan, p3, { size: 25 });
      void t;
    },
  };

  // ================================================================ OAEP
  SC.oaep = {
    head: 'The fix: {OAEP}, randomized padding',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      const dimTop = k === 2 ? 0.4 : 1;
      const Y = 330;
      const p0 = S.p(0, 0.6);
      cell(c, 110, Y - 70, 230, 60, 'message "yes"', C.mint, p0 * dimTop, { size: 20 });
      const ps = S.pw(0, 'random bytes', 0.5, 0, back);
      cell(c, 110, Y + 10, 230, 60, 'random seed', C.violet, clamp(ps) * dimTop, { size: 20, glow: 0.5 * (1 - S.p(1)) });
      E.emoji(c, '🎲', 370, Y + 40, 34, clamp(ps) * dimTop);
      const pm = S.pw(0, 'hash-based mask', 0.6);
      E.arrow(c, [[400, Y - 40], [480, Y - 10]], pm, { col: C.dim, lw: 3, a: dimTop });
      E.arrow(c, [[400, Y + 40], [480, Y + 10]], pm, { col: C.dim, lw: 3, a: dimTop });
      opBox(c, 490, Y - 60, 280, 120, 'mask', 'MGF1 with SHA-256', C.gold, pm * dimTop);
      // the mixing animation: bytes shuffle inside the box
      if (pm > 0) for (let i = 0; i < 10; i++) {
        const u = ((t * 0.8 + rnd(i, 4)) % 1);
        E.dot(c, 510 + u * 240, Y + 48 - 6 * Math.sin(u * 7 + i), 3, i % 2 ? C.violet : C.mint, pm * dimTop * 0.8);
      }
      E.arrow(c, [[780, Y], [850, Y]], pm, { col: C.dim, lw: 3, a: dimTop });
      // padded block
      const pb = S.pw(0, 'before the R S A step', 0.6);
      const BW = 480;
      for (let i = 0; i < 24; i++) {
        const col = mixc(C.violet, C.mint, rnd(i, 9 + Math.floor(t * 1.5)));
        cell(c, 860 + i * (BW / 24), Y - 36, BW / 24 - 2, 72, '', col, pb * dimTop, { fillA: 0.35, r: 3 });
      }
      E.txt(c, 'padded block (looks random)', 860 + BW / 2, Y + 62, { size: 18, w: 600, col: C.dim, al: 'center', a: pb * dimTop });
      E.arrow(c, [[1350, Y], [1410, Y]], pb, { col: C.dim, lw: 3, a: dimTop });
      opBox(c, 1420, Y - 50, 200, 100, 'xᵉ mod n', 'RSA', S.col, pb * dimTop);
      E.arrow(c, [[1630, Y], [1690, Y]], pb, { col: C.dim, lw: 3, a: dimTop });
      E.txt(c, 'c', 1720, Y, { size: 40, w: 800, mono: true, col: C.cyan, al: 'center', a: pb * dimTop });
      // beat 1: twice -> different; tampered -> fails
      const p1 = S.p(1, 0.6);
      const a1 = p1 * dimTop;
      E.panel(c, 110, 470, 1700, 200, { tint: S.col, a: a1, r: 20 });
      const tw = [['Enc("yes")', hexStr(22, 300) + '…'], ['Enc("yes")', hexStr(22, 301) + '…']];
      tw.forEach((r, i) => {
        const q = S.pw(1, 'Encrypt yes twice', 0.5, i * 0.4, back);
        const y = 525 + i * 62;
        E.txt(c, r[0], 150, y, { size: 24, w: 700, mono: true, a: clamp(q) * dimTop });
        cell(c, 380, y - 24, 400, 48, r[1], C.cyan, clamp(q) * dimTop, { size: 19 });
      });
      const pdiff = S.pw(1, 'two different', 0.5, 0, back);
      E.txt(c, '≠  different every time', 820, 556, { size: 24, w: 800, col: C.mint, a: clamp(pdiff) * dimTop });
      const pt = S.pw(1, 'Change the ciphertext', 0.5, 0, back);
      E.txt(c, 'flip a bit of c →', 1240, 525, { size: 24, w: 700, col: C.pink, a: clamp(pt) * dimTop });
      const pf = S.pw(1, 'padding check fails', 0.5, 0, back);
      E.cross(c, 1270, 600, 30, C.red, clamp(pf), dimTop);
      E.txt(c, 'padding check fails', 1310, 600, { size: 24, w: 800, col: C.red, a: clamp(pf) * dimTop });
      // beat 2: history
      const p2 = S.pw(2, 'P K C S', 0.6, 0, back);
      pop(c, 700, 790, p2, (a) => {
        E.panel(c, -560, -80, 1120, 160, { tint: C.red, glow: C.red, glowA: 0.35, a, r: 20 });
        E.txt(c, 'PKCS #1 v1.5 ENCRYPTION PADDING', -520, -38, { size: 20, w: 800, col: C.red, ls: 2, a });
        E.txt(c, "1998: its padding errors became Bleichenbacher's oracle", -520, 6, { size: 25, w: 700, a });
        E.txt(c, 'one yes/no answer per query, enough queries decrypt a message', -520, 44, { size: 20, w: 600, col: C.dim, a });
      });
      const p3 = S.pw(2, 'Use O A E P', 0.6, 0, back);
      card(c, 1560, 790, 440, 160, 'NEW CODE', 'use OAEP', C.mint, p3, { size: 34, glow: true, gap: 50 });
      void t;
    },
  };

  // ================================================================ SLOW & SMALL
  SC.slow = {
    head: 'RSA is {slow} and takes only a {small} message',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      const a0 = S.at(0, 0.6);
      const dimTop = k >= 1 ? 0.45 : 1;
      E.panel(c, 110, 220, 1700, 260, { tint: S.col, a: a0 * dimTop, r: 22 });
      E.txt(c, 'ENCRYPTING THE SAME DATA', 150, 260, { size: 19, w: 800, col: S.col, ls: 3, a: a0 * dimTop });
      const race = S.pw(0, 'orders of magnitude', 2.2, 0, ease.out);
      const lanes = [['AES-GCM', C.mint, 1], ['RSA-OAEP', C.pink, 0.012]];
      lanes.forEach((l, i) => {
        const y = 320 + i * 95;
        E.txt(c, l[0], 150, y + 4, { size: 26, w: 800, col: l[1], a: a0 * dimTop });
        cell(c, 400, y - 26, 1340, 52, '', l[1], a0 * dimTop, { fillA: 0.05, r: 12 });
        const w = Math.max(14, 1340 * clamp(race * l[2] + (i ? 0.004 * Math.sin(t * 4) : 0)));
        cell(c, 400, y - 26, w, 52, '', l[1], a0 * dimTop, { fillA: 0.55, r: 12, glow: 0.4 });
      });
      E.txt(c, 'orders of magnitude slower', 1740, 455, { size: 22, w: 800, col: C.pink, al: 'right', a: S.pw(0, 'orders of magnitude', 0.5, 0.8) * dimTop });
      // beat 1: the size limit
      const p1 = S.p(1, 0.6);
      const BX = 200, BY = 560, BW = 1520, BH = 110;
      E.txt(c, 'ONE RSA-3072 BLOCK: 384 BYTES', BX, BY - 30, { size: 19, w: 800, col: S.col, ls: 3, a: p1 });
      const use = 318 / 384;
      cell(c, BX, BY, BW * use, BH, '', C.mint, p1, { fillA: 0.12, r: 12 });
      cell(c, BX + BW * use + 4, BY, BW * (1 - use) - 4, BH, '', C.violet, p1, { fillA: 0.25, r: 12 });
      E.txt(c, 'at most 318 bytes of message', BX + BW * use / 2, BY + BH / 2, { size: 28, w: 800, al: 'center', col: C.mint, a: p1 });
      E.txt(c, '66: OAEP', BX + BW * use + (BW * (1 - use)) / 2, BY + BH / 2, { size: 22, w: 800, al: 'center', col: C.violet, a: p1 });
      E.txt(c, '384 − 2 × 32 − 2 = 318 (with SHA-256)', BX + BW, BY + BH + 36, { size: 20, w: 600, al: 'right', col: C.dim, mono: true, a: S.pw(1, '318 bytes', 0.5) });
      // beat 2: an AES key fits easily
      const p2 = S.p(2, 0.7, 0, back);
      if (p2 > 0) {
        const kw = BW * (32 / 384);
        const x = lerp(BX + 300, BX + 10, ease.out(clamp(p2)));
        cell(c, x, BY + 14, kw, BH - 28, 'AES key', C.gold, clamp(p2), { size: 20, fillA: 0.5, glow: 1, mono: false, w: 800 });
        card(c, 960, 830, 820, 120, 'A 32-BYTE AES-256 KEY', 'fits with room to spare', C.gold, S.p(2, 0.6, 0.5, back), { size: 26, glow: true });
      }
      void t;
    },
  };

  // ================================================================ HYBRID
  SC.hybrid = {
    head: '{Hybrid encryption}: AES for the data, RSA for the key',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 5);
      const multi = S.p(4, 0.6);
      // sender row
      const Y = 330;
      const aS = 1 - 0.4 * S.p(3, 0.5);
      E.txt(c, 'SENDER', 110, 240, { size: 19, w: 800, col: S.col, ls: 3, a: S.at(0, 0.5) * aS });
      const pk = S.pw(0, 'fresh random', 0.5, 0, back);
      pop(c, 220, Y - 40, pk, (a) => {
        cell(c, -100, -34, 200, 68, 'AES key', C.gold, a * aS, { size: 22, glow: 0.6, mono: false, w: 800 });
        E.emoji(c, '🎲', -130, 0, 34, a * aS);
      });
      E.txt(c, '32 bytes, this message only', 220, Y + 10, { size: 17, w: 600, col: C.dim, al: 'center', a: clamp(pk) * aS });
      // data path (DEM)
      const pd = S.pw(1, 'Encrypt the data', 0.6);
      cell(c, 120, Y + 70, 200, 68, 'data (any size)', C.ink, pd * aS, { size: 20, fillA: 0.08, mono: false });
      E.arrow(c, [[330, Y + 104], [440, Y + 104]], pd, { col: C.mint, lw: 3, a: aS });
      E.arrow(c, [[320, Y - 20], [520, Y + 60]], pd, { col: C.gold, lw: 2, dash: [6, 6], a: aS });
      opBox(c, 450, Y + 60, 280, 90, 'AES-GCM', 'fast, any size, a tag', C.mint, pd * aS);
      E.arrow(c, [[740, Y + 104], [830, Y + 104]], pd, { col: C.mint, lw: 3, a: aS });
      cell(c, 840, Y + 70, 300, 68, 'ciphertext || tag', C.cyan, pd * aS, { size: 20 });
      // key path (KEM)
      const pw = S.pw(2, 'encrypt only that', 0.6);
      E.arrow(c, [[330, Y - 40], [440, Y - 40]], pw, { col: C.gold, lw: 3, a: aS });
      opBox(c, 450, Y - 90, 280, 100, 'RSA-OAEP', "Bob's public key", C.pink, pw * aS);
      E.emoji(c, '🔓', 700, Y - 92, 30, pw * aS);
      E.arrow(c, [[740, Y - 40], [830, Y - 40]], pw, { col: C.pink, lw: 3, a: aS });
      cell(c, 840, Y - 74, 300, 68, 'wrapped key', C.pink, pw * aS, { size: 20 });
      // the package
      const pp = S.pw(2, 'send the wrapped key', 0.6, 0, back);
      E.arrow(c, [[1150, Y - 40], [1240, Y + 20]], pp, { col: C.dim, lw: 3, a: aS * (1 - multi) });
      E.arrow(c, [[1150, Y + 104], [1240, Y + 50]], pp, { col: C.dim, lw: 3, a: aS * (1 - multi) });
      pop(c, 1530, Y + 34, pp, (a) => {
        E.panel(c, -280, -70, 560, 140, { tint: S.col, glow: S.col, glowA: 0.4, a: a * aS * (1 - multi), r: 18 });
        E.txt(c, 'SENT / STORED', -250, -40, { size: 17, w: 800, col: S.col, ls: 3, a: a * aS * (1 - multi) });
        cell(c, -250, -14, 150, 60, 'wrapped', C.pink, a * aS * (1 - multi), { size: 18 });
        cell(c, -94, -14, 90, 60, 'nonce', C.violet, a * aS * (1 - multi), { size: 18 });
        cell(c, 2, -14, 248, 60, 'ciphertext || tag', C.cyan, a * aS * (1 - multi), { size: 18 });
      });
      // KEM / DEM labels
      const pl = S.pw(3, 'kem', 0.5, 0, back);
      E.chip(c, 590, Y - 130, 'KEM: the key', { col: C.pink, size: 21, a: clamp(pl), s: 0.7 + 0.3 * pl });
      const pl2 = S.pw(3, 'dem', 0.5, 0, back);
      E.chip(c, 590, Y + 184, 'DEM: the data', { col: C.mint, size: 21, a: clamp(pl2) * (1 - multi), s: 0.7 + 0.3 * pl2 });
      // recipient row
      const pr = S.p(3, 0.6);
      const aR = pr * (1 - multi);
      const Y2 = 700;
      E.txt(c, 'RECIPIENT (BOB)', 110, 600, { size: 19, w: 800, col: S.col, ls: 3, a: aR });
      cell(c, 120, Y2 - 34, 200, 68, 'wrapped key', C.pink, aR, { size: 20 });
      E.arrow(c, [[330, Y2], [440, Y2]], pr, { col: C.pink, lw: 3, a: 1 - multi });
      opBox(c, 450, Y2 - 50, 280, 100, 'RSA-OAEP', "Bob's private key", C.pink, aR);
      E.emoji(c, '🔑', 700, Y2 - 52, 30, aR);
      const pu = S.pw(3, 'then decrypts', 0.6);
      E.arrow(c, [[740, Y2], [830, Y2]], pu, { col: C.gold, lw: 3, a: 1 - multi });
      cell(c, 840, Y2 - 34, 170, 68, 'AES key', C.gold, pu * aR, { size: 20, glow: 0.5, mono: false, w: 800 });
      E.arrow(c, [[1020, Y2], [1110, Y2]], pu, { col: C.gold, lw: 3, a: 1 - multi });
      opBox(c, 1120, Y2 - 50, 280, 100, 'AES-GCM', 'decrypt + check tag', C.mint, pu * aR);
      E.arrow(c, [[1410, Y2], [1500, Y2]], pu, { col: C.mint, lw: 3, a: 1 - multi });
      cell(c, 1510, Y2 - 34, 200, 68, 'data', C.mint, pu * aR, { size: 22, mono: false, w: 800 });
      E.check(c, 1760, Y2, 36, C.mint, pu, aR);
      // beat 4: several recipients
      if (multi > 0) {
        const BX = 260, BY = 580;
        E.panel(c, BX, BY, 1400, 280, { tint: S.col, glow: S.col, glowA: 0.4, a: multi, r: 22 });
        E.txt(c, 'ONE MESSAGE, THREE RECIPIENTS', BX + 40, BY + 40, { size: 19, w: 800, col: S.col, ls: 3, a: multi });
        const who = [['👩', 'for Alice'], ['👨', 'for Bob'], ['🧑', 'for Carol']];
        who.forEach((w, i) => {
          const q = S.p(4, 0.5, 0.2 + i * 0.25, back);
          const x = BX + 40 + i * 270;
          E.emoji(c, w[0], x + 125, BY + 100, 40, clamp(q));
          cell(c, x, BY + 140, 250, 70, 'wrap(key) ' + w[1].slice(4), C.pink, clamp(q), { size: 18 });
        });
        const q2 = S.p(4, 0.5, 1.0, back);
        cell(c, BX + 870, BY + 140, 490, 70, 'nonce || ciphertext || tag', C.cyan, clamp(q2), { size: 20, glow: 0.5 });
        E.txt(c, 'the data, encrypted once', BX + 1115, BY + 240, { size: 20, w: 700, col: C.cyan, al: 'center', a: clamp(q2) });
        E.txt(c, 'one small wrapped key each', BX + 405, BY + 240, { size: 20, w: 700, col: C.pink, al: 'center', a: clamp(q2) });
      }
      void t; void k;
    },
  };

  // ================================================================ RSA-OAEP IN JAVA
  const CODE = [
    'KeyPairGenerator kpg = KeyPairGenerator.getInstance("RSA");',
    'kpg.initialize(3072);',
    'KeyPair kp = kpg.generateKeyPair();',
    '',
    'Cipher c = Cipher.getInstance("RSA/ECB/OAEPWithSHA-256AndMGF1Padding");',
    'OAEPParameterSpec oaep = new OAEPParameterSpec("SHA-256", "MGF1",',
    '        MGF1ParameterSpec.SHA256, PSource.PSpecified.DEFAULT);',
    'c.init(Cipher.ENCRYPT_MODE, kp.getPublic(), oaep);   // always explicit',
    'byte[] ct = c.doFinal(secret);   // at most 318 bytes in, 384 out',
  ];
  SC.javaoaep = {
    head: 'RSA-OAEP in {Java}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const k = cur(S, 3);
      const hl = {};
      const ranges = [[0, 2], [4, 4], [5, 7]];
      for (let i = ranges[k][0]; i <= ranges[k][1]; i++) hl[i] = S.col;
      const lens = CODE.map((l) => l.length + 1);
      const upto = (n) => lens.slice(0, n).reduce((s, v) => s + v, 0);
      const target = [upto(3), upto(5), upto(9)];
      const prev = k === 0 ? 0 : target[k - 1];
      const reveal = Math.floor(lerp(prev, target[k], clamp((t - S.b(k)) / 1.4)));
      E.codeCard(c, CODE, 90, 215, 1180, { size: 20, title: 'Oaep.java', hl, hlW: 1140, col: S.col, glow: true, a: a0, reveal });
      // right notes
      const RX = 1555;
      const notes = [
        [0, 'RSA, 3072 bits', '128-bit security; 2048 at minimum', 'Key Pair', C.cyan],
        [1, '"ECB" is just a label', 'one RSA block; not ECB mode', 'historical label', C.gold],
        [2, 'OAEPParameterSpec', 'SHA-256 for both hashes', 'explicit', C.mint],
      ];
      notes.forEach((n, i) => {
        const p = S.pw(n[0], n[3], 0.5, 0, back);
        pop(c, RX, 275 + i * 140, p, (a) => {
          E.panel(c, -255, -58, 510, 116, { tint: n[4], a: a * (k === n[0] ? 1 : 0.55), r: 18 });
          E.txt(c, n[1], -225, -18, { size: 24, w: 800, col: n[4], a, mono: true });
          E.txt(c, n[2], -225, 22, { size: 20, w: 600, col: C.dim, a });
        });
      });
      // beat 2: the default mismatch
      const p2 = S.pw(2, 'default', 0.6);
      E.panel(c, 90, 640, 1740, 240, { tint: C.red, a: p2, r: 20 });
      E.txt(c, 'WITHOUT THE SPEC', 130, 680, { size: 19, w: 800, col: C.red, ls: 3, a: p2 });
      const q1 = S.pw(2, 'default', 0.5, 0, back);
      cell(c, 130, 715, 700, 110, '', C.gold, clamp(q1), { fillA: 0.1, r: 14 });
      E.txt(c, 'JDK (SunJCE) default', 160, 745, { size: 22, w: 800, col: C.gold, a: clamp(q1) });
      E.txt(c, 'SHA-256 hash, but MGF1 with SHA-1', 160, 790, { size: 22, w: 600, mono: true, a: clamp(q1) });
      const q2 = S.pw(2, 'other libraries', 0.5, 0, back);
      cell(c, 1090, 715, 700, 110, '', C.cyan, clamp(q2), { fillA: 0.1, r: 14 });
      E.txt(c, 'many other libraries', 1120, 745, { size: 22, w: 800, col: C.cyan, a: clamp(q2) });
      E.txt(c, 'SHA-256 hash, MGF1 with SHA-256', 1120, 790, { size: 22, w: 600, mono: true, a: clamp(q2) });
      const q3 = S.pw(2, "can't decrypt", 0.5, 0, back);
      E.cross(c, 960, 750, 34, C.red, clamp(q3), 1);
      E.txt(c, 'BadPaddingException', 960, 805, { size: 19, w: 700, mono: true, col: C.red, al: 'center', a: clamp(q3) });
      void t;
    },
  };

  // ================================================================ HYBRID IN JAVA
  const CODE2 = [
    'KeyGenerator kg = KeyGenerator.getInstance("AES");',
    'kg.init(256);',
    'SecretKey dek = kg.generateKey();                // fresh per message',
    'byte[] nonce = new byte[12];',
    'RNG.nextBytes(nonce);',
    'Cipher aes = Cipher.getInstance("AES/GCM/NoPadding");',
    'aes.init(Cipher.ENCRYPT_MODE, dek, new GCMParameterSpec(128, nonce));',
    'byte[] ct = aes.doFinal(plain);                  // ciphertext || tag',
    '',
    'Cipher rsa = Cipher.getInstance("RSA/ECB/OAEPWithSHA-256AndMGF1Padding");',
    'rsa.init(Cipher.WRAP_MODE, recipient, OAEP);',
    'byte[] wrapped = rsa.wrap(dek);                  // 384 bytes',
    'return ByteBuffer.allocate(wrapped.length + 12 + ct.length)',
    '        .put(wrapped).put(nonce).put(ct).array();',
    '',
    '// open: rsa.init(Cipher.UNWRAP_MODE, privateKey, OAEP);',
    '//       Key dek = rsa.unwrap(wrapped, "AES", Cipher.SECRET_KEY);',
  ];
  SC.javahybrid = {
    head: 'Hybrid encryption in {Java}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const k = cur(S, 4);
      const hl = {};
      const ranges = [[0, 7], [9, 13], [11, 13], [15, 16]];
      for (let i = ranges[k][0]; i <= ranges[k][1]; i++) if (CODE2[i]) hl[i] = S.col;
      const lens = CODE2.map((l) => l.length + 1);
      const upto = (n) => lens.slice(0, n).reduce((s, v) => s + v, 0);
      const target = [upto(8), upto(14), upto(14), upto(17)];
      const prev = k === 0 ? 0 : target[k - 1];
      const reveal = Math.floor(lerp(prev, target[k], clamp((t - S.b(k)) / 1.6)));
      E.codeCard(c, CODE2, 90, 212, 1220, { size: 19, lh: 1.5, title: 'Hybrid.java', hl, hlW: 1180, col: S.col, glow: true, a: a0, reveal });
      const RX = 1580;
      const notes = [
        [0, 'DEM: AES-GCM', 'a fresh 256-bit key + nonce', 'Generate', C.mint],
        [1, 'KEM: RSA-OAEP wrap', 'WRAP_MODE + wrap(dek)', 'wrap mode', C.pink],
        [3, 'open: unwrap, decrypt', 'tampering: AEADBadTagException', 'unwrap', C.gold],
      ];
      notes.forEach((n, i) => {
        const p = S.pw(n[0], n[3], 0.5, 0, back);
        const y = i === 2 ? 760 : 275 + i * 140;
        pop(c, RX, y, p, (a) => {
          E.panel(c, -240, -58, 480, 116, { tint: n[4], a: a * (k === n[0] ? 1 : 0.55), r: 18 });
          E.txt(c, n[1], -210, -18, { size: 23, w: 800, col: n[4], a, mono: true });
          E.txt(c, n[2], -210, 22, { size: 19, w: 600, col: C.dim, a });
        });
      });
      // beat 2: the byte layout
      const p2 = S.p(2, 0.6);
      if (p2 > 0) {
        const a = p2 * (k === 2 ? 1 : 0.55);
        const x0 = 1350, y0 = 540, W = 470;
        E.txt(c, 'OVERHEAD, RSA-3072', x0, y0 - 18, { size: 17, w: 800, col: S.col, ls: 2, a });
        const segs = [[384, 'wrapped 384', C.pink], [12, '12', C.violet], [16, '16', C.mint]];
        let x = x0;
        const scale = (W - 120) / 412;
        segs.forEach((s, i) => {
          const q = S.p(2, 0.5, i * 0.35, back);
          const w = Math.max(42, s[0] * scale);
          cell(c, x, y0, w - 4, 56, s[1], s[2], clamp(q) * a, { size: 17 });
          x += w;
        });
        E.txt(c, '= 412 bytes', x0, y0 + 90, { size: 26, w: 800, mono: true, col: C.gold, a: a * S.pw(2, '412', 0.5) });
        E.txt(c, 'plus the data, at any size', x0, y0 + 126, { size: 18, w: 600, col: C.dim, a: a * S.pw(2, '412', 0.5) });
      }
      void t;
    },
  };

  // ================================================================ WHERE YOU'LL MEET IT
  SC.meet = {
    head: "Where you'll {meet} it",
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      const items = [
        ['📦', 'Envelope encryption', 'data sealed with a data key; the data key wrapped by another key', 0, 'envelope', 'wrapped DEK || nonce || ct || tag'],
        ['✉️', 'PGP and S/MIME email', 'one random session key, wrapped for each recipient\'s public key', 1, 'P G P', 'wrap(K) for Alice, for Bob · AES(K, mail)'],
        ['🌐', 'Older TLS', 'RSA key transport; TLS 1.3 removed it: no forward secrecy', 2, 'older T L S', 'TLS 1.3: ephemeral key exchange only'],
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
        cell(c, -210, 110, 420, 76, '', C.mint, clamp(p) * (0.6 + 0.4 * Math.sin(u * Math.PI * 2)), { fillA: 0.1 });
        E.para(c, it[5], -195, 136, 390, { size: 20, w: 600, col: C.mint, a: clamp(p), lh: 1.25 });
        c.restore();
      });
    },
  };

  // ================================================================ RECAP
  SC.recap = {
    head: '{Recap}',
    draw(c, S) {
      const t = S.t;
      numRain(c, t, { a: 0.35, n: 22 });
      const items = [
        ['🧮', 'RSA', 'n = p × q;  c = mᵉ mod n;  m = cᵈ mod n;  secure while n is hard to factor', C.orange, 'R S A'],
        ['🎲', 'Never textbook', 'deterministic and malleable: use OAEP with an explicit OAEPParameterSpec', C.pink, 'Use O A E P'],
        ['📏', 'Key size', '3072 bits for 128-bit security; 2048 is the minimum', C.cyan, '3072-bit'],
        ['🧩', 'Hybrid', 'AES-GCM seals the data; RSA-OAEP wraps only the key', C.gold, 'wrap an'],
      ];
      items.forEach((it, i) => {
        const p = back(clamp((t - S.w(0, it[4]) - 0.1) / 0.6));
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
