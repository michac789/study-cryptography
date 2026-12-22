/* Lecture 12 video scenes (RSA). Registered with LV.def(12); see tools/video/README.md.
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

  // a row of small byte cells (for OAEP blocks)
  function bytes(c, x, y, w, h, n, col, a, seed, o = {}) {
    if (a <= 0) return;
    const cw = w / n;
    for (let i = 0; i < n; i++) {
      const cc = o.mix ? mixc(col, o.mix, rnd(i, seed)) : col;
      cell(c, x + i * cw, y, cw - 2, h, '', cc, a, { fillA: o.fillA == null ? 0.3 : o.fillA, r: 3 });
    }
  }

  // ================================================================ TITLE
  SC.title = {
    noHeader: true,
    draw(c, S) {
      const t = S.t;
      numRain(c, t, { a: 0.8 * S.at(0, 1.5) });
      const pk = S.at(0.15, 0.8);
      E.txt(c, 'CRYPTOGRAPHY FOR PROGRAMMERS  ·  LECTURE 12', E.W / 2, 268 - (1 - pk) * 10, { size: 24, w: 700, al: 'center', col: C.cyan, ls: 6, a: pk });
      const title = 'RSA';
      const size = 170;
      const total = E.measure(c, title, size, 800) + 40;
      let x = E.W / 2 - total / 2;
      for (let i = 0; i < title.length; i++) {
        const ch = title[i];
        const w = E.measure(c, ch, size, 800) + 20;
        const p = back(clamp((t - 0.3 - i * 0.12) / 0.6));
        const col = [C.cyan, C.gold, C.orange][i];
        c.save();
        c.translate(x + w / 2, 430 + (1 - p) * 40);
        c.scale(0.6 + 0.4 * p, 0.6 + 0.4 * p);
        E.txt(c, ch, 0, 0, { size, w: 800, al: 'center', col, a: clamp(p), glow: 30, glowCol: rgba(col, 0.6) });
        c.restore();
        x += w;
      }
      c.save();
      const ul = S.at(1.0, 1.2, ease.inOut);
      const g = c.createLinearGradient(E.W / 2 - 460, 0, E.W / 2 + 460, 0);
      g.addColorStop(0, rgba(C.cyan, 0)); g.addColorStop(0.5, rgba(C.gold, 0.9)); g.addColorStop(1, rgba(C.orange, 0));
      c.fillStyle = g; c.fillRect(E.W / 2 - 460 * ul, 548, 920 * ul, 3);
      c.restore();
      const qs = [
        ['🔓', 'a public padlock', 0.9, C.cyan],
        ['🧮', 'n = p × q, d = e⁻¹', 1.5, C.gold],
        ['🎲', 'OAEP padding', 2.1, C.orange],
      ];
      qs.forEach((q, i) => {
        const p = back(clamp((t - q[2]) / 0.6));
        pop(c, 390 + i * 570, 740, p, (a) => {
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
      const pd = S.pw(2, 'Diffie', 0.6, 0, back);
      card(c, 520, 790, 760, 170, 'DIFFIE–HELLMAN (LECTURE 11)', 'both parties take part to agree a key', C.violet, pd, { size: 26 });
      const pr = S.pw(2, 'With R S A', 0.6, 0, back);
      card(c, 1400, 790, 760, 170, 'RSA ENCRYPTION', 'encrypt to someone offline', S.col, pr, { size: 26, glow: true, line2: 'only their public key is needed' });
    },
  };

  // ================================================================ KEYGEN
  SC.keygen = {
    head: 'A toy {RSA} key, by hand',
    draw(c, S) {
      const k = cur(S, 5);
      const a0 = S.at(0, 0.6);
      E.panel(c, 100, 215, 1040, 670, { tint: S.col, a: a0 * 0.9, r: 22 });
      E.txt(c, 'KEY GENERATION', 140, 255, { size: 19, w: 800, col: S.col, ls: 3, a: a0 });
      const rows = [
        [0, 'p = 5,  q = 11', 'two secret primes', C.pink, 'p is 5'],
        [1, 'n = p × q = 55', 'the public modulus', C.cyan, 'n is 55'],
        [2, 'φ(n) = (p − 1)(q − 1) = 4 × 10 = 40', 'secret: needs p and q', C.pink, 'times q minus 1'],
        [3, 'e = 3', 'public exponent; no common factor with 40', C.cyan, 'exponent'],
        [4, 'd = ?', 'the number with e × d = 1 (mod 40)', C.gold, 'undoes e'],
      ];
      rows.forEach((r, i) => {
        const p = S.pw(r[0], r[4], 0.6);
        if (p <= 0) return;
        const y = 320 + i * 112;
        const on = k === r[0];
        const a = p * (on || k === 4 ? 1 : 0.6);
        cell(c, 130, y - 42, 980, 92, '', r[3], a, { fillA: on ? 0.13 : 0.05, r: 14, glow: i === 4 ? 0.6 * (0.5 + 0.5 * Math.sin(S.t * 4)) : 0 });
        E.txt(c, r[1], 160, y - 6 + (1 - p) * 10, { size: 32, w: 800, mono: true, col: C.ink, a });
        E.txt(c, r[2], 160, y + 30, { size: 20, w: 600, col: on ? r[3] : C.dim, a });
      });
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
      E.txt(c, 'φ(n) is easy only if you know p and q', RX, RY + 190, { size: 22, w: 700, col: C.pink, al: 'center', a: S.p(2, 0.6) * fadeR });
      const pk1 = S.pw(4, 'public key', 0.6, 0, back);
      card(c, RX, 380, 600, 170, 'PUBLIC KEY', '(n, e) = (55, 3)', C.cyan, pk1, { size: 34, mono: true, glow: true, gap: 46 });
      const pk2 = S.pw(4, 'private key', 0.6, 0, back);
      card(c, RX, 610, 600, 170, 'PRIVATE KEY', 'd = ?', C.gold, pk2, { size: 34, mono: true, glow: true, gap: 46, line2: 'the number that undoes e' });
    },
  };

  // ================================================================ INVERSE
  SC.inverse = {
    head: 'Finding d: the {modular inverse}',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 5);
      const a0 = S.at(0, 0.6);
      const dimAll = k === 4 ? 0.35 : 1;
      // the goal
      pop(c, 960, 260, a0, (a) => {
        E.txt(c, '3 × d = 1  (mod 40)', -40, 0, { size: 44, w: 800, mono: true, al: 'right', a: a * (k === 4 ? 0.6 : 1) });
        const p3 = S.pw(0, 'one third', 0.6);
        E.txt(c, 'd acts like  1/3', 40, 0, { size: 36, w: 800, col: S.col, a: p3 * a * (k === 4 ? 0.6 : 1) });
      });
      // left: search
      const pS = S.p(1, 0.6);
      const aS = pS * dimAll * (k >= 2 && k < 4 ? 0.55 : 1);
      E.panel(c, 110, 330, 820, 460, { tint: C.cyan, a: aS, r: 22 });
      E.txt(c, 'BY SEARCH: TRY d = 1, 2, 3 …   (3 × d MOD 40)', 150, 375, { size: 19, w: 800, col: C.cyan, ls: 2, a: aS });
      const ts1 = S.w(1, 'and so on'), te1 = S.w(1, 'which is 1 mod 40');
      for (let d = 1; d <= 27; d++) {
        const q = clamp((t - ts1 - (d - 1) * Math.max(0.05, (te1 - ts1) / 27)) / 0.25);
        if (q <= 0) continue;
        const x = 150 + ((d - 1) % 9) * 84, y = 410 + Math.floor((d - 1) / 9) * 96;
        const hit = d === 27;
        cell(c, x, y, 76, 76, '', hit ? C.mint : C.cyan, q * aS, { fillA: hit ? 0.3 : 0.08, glow: hit ? 0.8 : 0 });
        E.txt(c, 'd=' + d, x + 38, y + 22, { size: 15, w: 600, al: 'center', col: C.dim, a: q * aS });
        E.txt(c, String((3 * d) % 40), x + 38, y + 52, { size: 26, w: 800, al: 'center', mono: true, col: hit ? C.mint : C.ink, a: q * aS });
      }
      const pd = S.pw(1, 'So d is 27', 0.6, 0, back);
      E.chip(c, 520, 720, '3 × 27 = 81 = 2 × 40 + 1,  so d = 27', { col: C.gold, size: 24, a: clamp(pd) * aS, s: 0.7 + 0.3 * pd });
      const ph = S.pw(2, 'hopeless', 0.5);
      E.txt(c, 'real keys: d has about 3072 bits', 520, 765, { size: 21, w: 700, col: C.red, al: 'center', a: ph * aS });
      // right: extended Euclid
      const pE = S.p(2, 0.6);
      const aE = pE * dimAll;
      E.panel(c, 980, 330, 830, 460, { tint: S.col, glow: k === 2 || k === 3 ? S.col : null, glowA: 0.35, a: aE, r: 22 });
      E.txt(c, 'EXTENDED EUCLIDEAN ALGORITHM', 1020, 375, { size: 19, w: 800, col: S.col, ls: 2, a: aE });
      const lines = [
        [2, 'one division', '40 = 13 × 3 + 1', C.ink],
        [3, '3 times minus 13', '3 × (−13) = 1  (mod 40)', C.ink],
        [3, 'plus 40 is 27', 'd = −13 + 40 = 27', C.gold],
      ];
      lines.forEach((l, i) => {
        const q = S.pw(l[0], l[1], 0.5);
        if (q <= 0) return;
        E.txt(c, l[2], 1020 + (1 - q) * 20, 450 + i * 80, { size: 34, w: 800, mono: true, col: l[3], a: q * aE });
      });
      // the "13 threes" picture
      const pT = S.pw(2, '13 threes', 0.9);
      for (let i = 0; i < 14; i++) {
        const q = clamp(pT * 14 - i);
        cell(c, 1020 + i * 52, 690, 46, 34, i < 13 ? '3' : '1', i < 13 ? C.cyan : C.gold, q * aE * (1 - S.p(3, 0.5) * 0.5), { size: 18 });
      }
      E.txt(c, '13 threes + 1 = 40', 1020, 750, { size: 20, w: 600, col: C.dim, a: pT * aE * (1 - S.p(3, 0.5) * 0.5) });
      const pJ = S.pw(3, 'In Java', 0.6, 0, back);
      E.chip(c, 1395, 840, 'BigInteger.valueOf(3).modInverse(40) → 27', { col: C.gold, size: 21, mono: true, a: clamp(pJ) * dimAll, s: 0.7 + 0.3 * pJ });
      // beat 4: no inverse for 2
      const p4 = S.p(4, 0.6);
      if (p4 > 0) {
        E.panel(c, 210, 420, 1500, 420, { tint: C.red, glow: C.red, glowA: 0.3, a: p4, r: 22, fill: 'rgba(16,20,27,0.94)' });
        E.txt(c, '2 × d MOD 40 IS ALWAYS EVEN: 1 NEVER APPEARS', 250, 465, { size: 20, w: 800, col: C.red, ls: 2, a: p4 });
        for (let d = 1; d <= 20; d++) {
          const q = clamp((t - S.b(4) - 0.3 - d * 0.08) / 0.3);
          const x = 250 + ((d - 1) % 10) * 142, y = 540 + Math.floor((d - 1) / 10) * 90;
          cell(c, x, y - 32, 128, 64, String((2 * d) % 40), C.red, q * p4, { size: 26, fillA: 0.1 });
        }
        const pf = S.pw(4, 'share no factor with', 0.6, 0, back);
        E.chip(c, 960, 785, 'so e must share no factor with φ(n)', { col: C.gold, size: 26, a: clamp(pf), s: 0.7 + 0.3 * pf });
      }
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
      E.ring(c, CX, CY, R, S.col, 2, a0 * 0.7);
      for (let v = 0; v < N; v++) {
        const [x1, y1] = pos(v, R - 10), [x2, y2] = pos(v, R + 10);
        c.save(); c.globalAlpha *= a0 * (v % 5 === 0 ? 0.9 : 0.4); c.strokeStyle = S.col; c.lineWidth = v % 5 === 0 ? 3 : 1.5;
        c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); c.restore();
      }
      [0, 10, 20, 30, 40, 50].forEach((v) => { const [x, y] = pos(v, R + 34); E.txt(c, String(v), x, y, { size: 18, w: 700, col: C.dim, al: 'center', a: a0 }); });
      const p7 = S.pw(0, 'message 7', 0.5, 0, back);
      const [x7, y7] = pos(7);
      E.dot(c, x7, y7, 14, C.mint, clamp(p7), 20);
      { const [lx, ly] = pos(7, R + 58); E.txt(c, 'm = 7', lx, ly, { size: 22, w: 800, col: C.mint, al: 'center', a: clamp(p7) }); }
      const t0 = S.w(0, '343'), t1 = S.w(1, 'lands on 13');
      const pw = clamp((t - t0) / Math.max(0.5, t1 - t0));
      const u = ease.inOut(pw) * 343;
      if (pw > 0) {
        const laps = Math.floor(u / N);
        const [dx, dy] = pos(u % N);
        c.save(); c.globalAlpha *= 0.85 * (1 - S.p(2, 0.4)); c.strokeStyle = rgba(C.orange, 0.8); c.lineWidth = 4; c.beginPath();
        const from = Math.max(0, u - 30);
        for (let s = 0; s <= 30; s++) { const v = lerp(from, u, s / 30); const [x, y] = pos(v % N, R - 22); if (s === 0) c.moveTo(x, y); else c.lineTo(x, y); }
        c.stroke(); c.restore();
        E.dot(c, dx, dy, 12, C.orange, 1 - S.p(2, 0.4), 24);
        E.txt(c, String(Math.round(u)), CX, CY - 30, { size: 56, w: 800, al: 'center', mono: true, col: C.orange, a: 1 - S.p(2, 0.4) });
        E.txt(c, laps + ' full laps', CX, CY + 30, { size: 22, w: 700, al: 'center', col: C.dim, a: 1 - S.p(2, 0.4) });
      }
      const p13 = S.pw(1, 'lands on 13', 0.5, 0, back);
      const [x13, y13] = pos(13);
      E.dot(c, x13, y13, 16, C.cyan, clamp(p13), 26);
      { const [lx, ly] = pos(13.5, R + 62); E.txt(c, 'c = 13', lx + 4, ly, { size: 22, w: 800, col: C.cyan, al: 'center', a: clamp(p13) }); }
      const pd = S.pw(2, 'gives back 7', 0.8, 0, ease.inOut);
      if (S.t >= S.b(2)) {
        E.txt(c, '13²⁷ mod 55', CX, CY - 24, { size: 36, w: 800, al: 'center', mono: true, col: C.gold, a: S.p(2, 0.5) });
        E.txt(c, '= 7', CX, CY + 30, { size: 40, w: 800, al: 'center', mono: true, col: C.mint, a: pd });
        const [ax, ay] = pos(13, R - 45), [bx, by] = pos(7, R - 45);
        E.arrow(c, [[ax, ay], [(ax + bx) / 2 - 20, (ay + by) / 2 + 30], [bx, by]], pd, { col: C.gold, lw: 3 });
      }
      const RX = 900;
      E.panel(c, RX, 220, 930, 520, { tint: S.col, a: a0 * 0.9, r: 22 });
      E.txt(c, 'PUBLIC (n, e) = (55, 3)   ·   PRIVATE d = 27', RX + 40, 262, { size: 20, w: 800, col: S.col, ls: 1, a: a0 });
      const steps = [
        [0, 'raise it', 'c = 7³ mod 55', 'encrypt with the public e', C.cyan],
        [0, '343', '7³ = 343', '7 × 7 × 7', C.ink],
        [1, 'six times', '343 = 6 × 55 + 13', 'six full laps, then 13 more', C.orange],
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
      card(c, RX + 465, 820, 930, 130, 'BIG POWERS ARE FAST', 'square-and-multiply (Lecture 11)', C.gold, p3, { size: 27, glow: true });
    },
  };

  // ================================================================ WHY IT WORKS
  SC.why = {
    head: 'Why {decryption} gives the message back',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      const a0 = S.at(0, 0.6);
      E.txt(c, '(7³)²⁷ = 7³ˣ²⁷ = 7⁸¹', 960, 270, { size: 46, w: 800, mono: true, al: 'center', a: a0 });
      E.txt(c, 'decrypting the ciphertext 13 = 7³ mod 55', 960, 320, { size: 21, w: 600, col: C.dim, al: 'center', a: a0 });
      // the exponent 81 as blocks: 1 + 40 + 40
      const pB = S.pw(0, '1, plus 2 times 40', 0.8);
      const X0 = 260, W = 1400, Y = 420, H = 110;
      const segs = [[1, '1', C.mint], [40, '40', S.col], [40, '40', S.col]];
      const unit = (W - 40) / 81;
      let x = X0;
      const pE = S.pw(1, 'indeed 1', 0.7);
      segs.forEach((s, i) => {
        const w = Math.max(130, s[0] * unit);
        const q = clamp(pB * 3 - i);
        const isForty = i > 0;
        const col = isForty ? mixc(s[2], C.dim, pE * 0.6) : s[2];
        cell(c, x, Y, w - 8, H, '', col, q, { fillA: isForty ? 0.18 - 0.1 * pE : 0.35, r: 14, glow: !isForty ? 0.6 : 0 });
        const lab = isForty ? (pE > 0.5 ? '7⁴⁰ = 1' : '×  7⁴⁰') : '7¹';
        E.txt(c, lab, x + (w - 8) / 2, Y + H / 2 - 8, { size: 34, w: 800, mono: true, al: 'center', col: isForty && pE > 0.5 ? C.dim : C.ink, a: q });
        E.txt(c, 'exponent ' + s[1], x + (w - 8) / 2, Y + H / 2 + 32, { size: 18, w: 600, al: 'center', col: C.dim, a: q });
        x += w;
      });
      E.txt(c, 'e × d = 81 = 1 + 2 × 40', 960, Y + H + 50, { size: 30, w: 800, mono: true, al: 'center', col: S.col, a: pB * (k === 0 ? 1 : 0.6) });
      // Euler
      const p1 = S.pw(1, 'Oilers theorem', 0.6, 0, back);
      card(c, 560, 760, 780, 170, "EULER'S THEOREM", 'm^φ(n) = 1  (mod n)', C.violet, p1 * (k === 2 ? 0.6 : 1), { size: 34, mono: true, gap: 50 });
      const p1b = S.pw(1, 'indeed 1', 0.6, 0, back);
      E.chip(c, 560, 868, '7⁴⁰ mod 55 = 1', { col: C.violet, size: 22, mono: true, a: clamp(p1b) * (k === 2 ? 0.6 : 1), s: 0.7 + 0.3 * p1b });
      const p2 = S.p(2, 0.6, 0, back);
      card(c, 1400, 760, 760, 170, 'SO', '7⁸¹ = 7 × 1 × 1 = 7  (mod 55)', C.mint, p2, { size: 34, mono: true, glow: true, gap: 50 });
      void t;
    },
  };

  // ================================================================ REAL KEY GENERATION
  SC.realgen = {
    head: 'Real keys: {random primes}, tested',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 4);
      const a0 = S.at(0, 0.6);
      const dimTop = k >= 2 ? 0.45 : 1;
      const Y = 360;
      // SecureRandom source
      pop(c, 250, Y, a0, (a) => {
        E.panel(c, -160, -80, 320, 160, { tint: C.cyan, a: a * dimTop, r: 18 });
        E.emoji(c, '🎲', 0, -28, 44, a * dimTop);
        E.txt(c, 'SecureRandom', 0, 26, { size: 24, w: 800, al: 'center', col: C.cyan, a: a * dimTop });
        E.txt(c, 'odd, 1536 bits', 0, 56, { size: 18, w: 600, al: 'center', col: C.dim, a: a * dimTop });
      });
      // the test box
      const pT = S.pw(1, 'Miller Rabin', 0.6, 0, back);
      pop(c, 960, Y, pT, (a) => {
        E.panel(c, -180, -80, 360, 160, { tint: S.col, glow: S.col, glowA: 0.4, a: a * dimTop, r: 18 });
        E.txt(c, 'Miller–Rabin', 0, -22, { size: 30, w: 800, al: 'center', col: S.col, a: a * dimTop });
        E.txt(c, 'prime?', 0, 20, { size: 22, w: 700, al: 'center', a: a * dimTop });
        E.txt(c, '64 rounds, each ≥ 3/4 sure', 0, 52, { size: 17, w: 600, al: 'center', col: C.dim, a: a * dimTop });
      });
      // candidates stream: from beat 1, one every 0.45 s; the 6th... passes at the end of beat 1
      const ts = S.b(0) + 1.0, per = 0.5;
      const tEnd = S.e(1);
      const nTot = Math.max(1, Math.floor((tEnd - ts) / per));
      if (t > ts && k < 2) {
        const idx = Math.floor((t - ts) / per);
        for (let j = Math.max(0, idx - 2); j <= Math.min(idx, nTot); j++) {
          const u = clamp((t - ts - j * per) / per);
          const pass = j === nTot;
          const x = lerp(420, 770, Math.min(1, u * 1.6));
          const yOff = u > 0.62 && !pass && t > S.w(1, 'Miller Rabin') ? (u - 0.62) * 300 : 0;
          const a = (pass ? 1 : 1 - clamp((u - 0.75) * 4)) * (t > S.w(1, 'Miller Rabin') || u < 0.62 ? 1 : 0.4);
          cell(c, x - 120, Y - 28 + yOff, 240, 56, hexStr(6, 40 + j) + '…' + HEX[(Math.floor(rnd(j, 41) * 8)) * 2 + 1], pass ? C.mint : C.ink, a, { size: 20, fillA: 0.12 });
          if (!pass && u > 0.62 && t > S.w(1, 'Miller Rabin')) E.cross(c, x + 140, Y + yOff, 18, C.red, 1, a);
        }
        const count = Math.min(nTot, Math.floor((t - ts) / per));
        const shown = t > S.w(1, 'About 1 in 530') ? Math.round(lerp(count, 530, clamp((t - S.w(1, 'About 1 in 530')) / 1.5))) : count;
        E.txt(c, 'candidates tried: ' + shown, 960, Y + 130, { size: 22, w: 700, al: 'center', col: C.dim, a: pT });
      }
      E.chip(c, 960, Y + 190, 'about 1 in 530 odd 1536-bit numbers is prime', { col: S.col, size: 22, a: S.pw(1, 'About 1 in 530', 0.5) * dimTop });
      // the prime
      const pP = S.pw(1, 'few hundred', 0.6, 0.6, back);
      pop(c, 1580, Y, pP, (a) => {
        E.panel(c, -200, -80, 400, 160, { tint: C.mint, glow: C.mint, glowA: 0.5, a: a * dimTop, r: 18 });
        E.check(c, -130, -10, 34, C.mint, a, a * dimTop);
        E.txt(c, 'a prime', 20, -16, { size: 30, w: 800, al: 'center', col: C.mint, a: a * dimTop });
        E.txt(c, '1536 bits, 463 digits', 20, 26, { size: 19, w: 600, al: 'center', col: C.dim, a: a * dimTop });
      });
      E.arrow(c, [[1150, Y], [1370, Y]], pP, { col: C.mint, lw: 3, a: dimTop });
      // beat 2: p and q, p != q
      const p2 = S.p(2, 0.6);
      if (p2 > 0) {
        const a2 = p2 * (k === 3 ? 0.6 : 1);
        cell(c, 160, 640, 340, 90, 'p', C.mint, a2, { size: 40, glow: 0.5 });
        cell(c, 560, 640, 340, 90, 'q', C.mint, a2, { size: 40, glow: 0.5 });
        E.txt(c, '≠', 530, 685, { size: 44, w: 800, al: 'center', col: C.gold, a: a2 });
        const pq = S.pw(2, 'p equals q', 0.6, 0, back);
        pop(c, 1380, 685, pq, (a) => {
          E.panel(c, -400, -70, 800, 140, { tint: C.red, a: a * a2, r: 18 });
          E.txt(c, 'IF p = q:  n = p²', -370, -20, { size: 26, w: 800, col: C.red, mono: true, a: a * a2 });
          E.txt(c, '√n = p, and the key is broken', -370, 26, { size: 24, w: 700, a: a * a2 });
        });
      }
      const p3 = S.p(3, 0.6, 0, back);
      card(c, 960, 830, 1300, 110, 'THEN, AS IN THE TOY', 'n = p × q  (3072 bits)    ·    d = e⁻¹ mod φ(n)', S.col, p3, { size: 28, mono: true, glow: true, gap: 42 });
    },
  };

  // ================================================================ e = 65537
  SC.e65537 = {
    head: 'Why {e = 65537}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      E.txt(c, '65537 = 2¹⁶ + 1', 960, 290, { size: 60, w: 800, mono: true, al: 'center', col: S.col, a: a0, glow: 20, glowCol: rgba(S.col, 0.4) });
      E.chip(c, 960, 370, 'prime', { col: C.mint, size: 24, a: S.pw(0, 'and prime', 0.5) });
      // binary digits
      const pb = S.pw(1, 'In binary', 0.6);
      const bits = '10000000000000001';
      const BW = 86, X0 = 960 - (bits.length * BW) / 2;
      // the scan through bits: square for each bit after the first, multiply where bit is 1
      const ts = S.w(1, 'square-and-multiply'), te = S.w(1, 'one multiply') + 0.6;
      const scan = clamp((t - ts) / Math.max(0.5, te - ts));
      const at = Math.floor(scan * (bits.length - 1) + 1e-6);
      for (let i = 0; i < bits.length; i++) {
        const q = clamp(pb * 3 - i * 0.12);
        const one = bits[i] === '1';
        const done = scan > 0 && i <= at;
        cell(c, X0 + i * BW, 450, BW - 8, 90, bits[i], one ? C.gold : C.dim, q, { size: 40, fillA: done ? 0.35 : 0.1, glow: done && one ? 0.8 : 0 });
        if (i > 0 && done) E.txt(c, 'sq', X0 + i * BW + (BW - 8) / 2, 575, { size: 18, w: 700, mono: true, al: 'center', col: C.cyan, a: q });
        if (i > 0 && one && done) E.txt(c, '× m', X0 + i * BW + (BW - 8) / 2, 605, { size: 18, w: 800, mono: true, al: 'center', col: C.gold, a: q });
      }
      const nsq = scan > 0 ? at : 0, nmul = scan > 0 && at >= 16 ? 1 : 0;
      E.txt(c, 'squarings: ' + nsq + '    multiplies: ' + nmul, 960, 680, { size: 30, w: 800, mono: true, al: 'center', a: S.pw(1, 'square-and-multiply', 0.5) });
      const pj = S.pw(1, 'Key Pair Generator', 0.6, 0, back);
      card(c, 960, 820, 1100, 120, 'IN JAVA', 'KeyPairGenerator.getInstance("RSA") picks primes, e and d', C.gold, pj, { size: 26, mono: true, glow: true });
    },
  };

  // ================================================================ FACTORING & KEY SIZES
  SC.factoring = {
    head: "RSA's security rests on {factoring n}",
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      const a0 = S.at(0, 0.6);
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
      const p1 = S.p(1, 0.6);
      const a1 = p1 * (1 - S.p(2, 0.5));
      E.panel(c, 120, 470, 520, 400, { tint: C.mint, a: a1, r: 22 });
      E.txt(c, 'n = 55', 380, 560, { size: 46, w: 800, mono: true, al: 'center', a: a1 });
      const pf = S.p(1, 0.5, 0.6, back);
      E.txt(c, '= 5 × 11', 380, 640, { size: 46, w: 800, mono: true, al: 'center', col: C.mint, a: clamp(pf) * a1 });
      E.check(c, 380, 760, 50, C.mint, clamp(pf), a1);
      E.txt(c, 'instant', 380, 830, { size: 22, w: 700, al: 'center', col: C.mint, a: clamp(pf) * a1 });
      const pb = S.pw(1, '925 digits', 0.6);
      const ab = pb * (1 - S.p(2, 0.5));
      E.panel(c, 690, 470, 1120, 400, { tint: C.pink, a: ab, r: 22 });
      E.txt(c, 'n = a 3072-bit number (925 decimal digits)', 730, 510, { size: 20, w: 800, col: C.pink, a: ab });
      for (let r = 0; r < 6; r++) {
        const reveal = clamp(pb * 3 - r * 0.25);
        E.txt(c, String(Math.floor(rnd(r, 9) * 9 + 1)) + Array.from({ length: Math.floor(60 * reveal) }, (_, i) => Math.floor(rnd(i + r * 97, 300) * 10)).join(''), 730, 560 + r * 36, { size: 21, w: 500, mono: true, col: rgba(C.ink, 0.75), a: ab });
      }
      E.txt(c, '… = ? × ?', 1560, 820, { size: 40, w: 800, mono: true, col: C.pink, al: 'center', a: ab * S.pw(1, 'hopeless', 0.5) });
      const pr = S.pw(1, 'hopeless', 0.6);
      cell(c, 730, 805, 560, 26, '', C.pink, ab * pr, { fillA: 0.06, r: 13 });
      cell(c, 730, 805, 8 + 1.2 * Math.sin(t * 3), 26, '', C.pink, ab * pr, { fillA: 0.6, r: 13 });
      const p2 = S.p(2, 0.6);
      if (p2 > 0) {
        const rows = [
          ['1024 bits', 'about 80', 'retired: do not use', C.red, '1024'],
          ['2048 bits', '112', "today's minimum", C.gold, 'minimum'],
          ['3072 bits', '128', 'recommended for new keys', C.mint, '3072 gives'],
        ];
        E.panel(c, 330, 450, 1260, 360, { tint: S.col, glow: S.col, glowA: 0.35, a: p2, r: 22, fill: 'rgba(16,20,27,0.92)' });
        E.txt(c, 'RSA KEY SIZE', 380, 495, { size: 19, w: 800, col: S.col, ls: 3, a: p2 });
        E.txt(c, 'SECURITY (BITS)', 900, 495, { size: 19, w: 800, col: S.col, ls: 3, a: p2 });
        rows.forEach((r, i) => {
          const q = S.pw(2, r[4], 0.5, 0, back);
          if (q <= 0) return;
          const y = 565 + i * 82;
          cell(c, 360, y - 34, 1200, 68, '', r[3], clamp(q), { fillA: i === 2 ? 0.22 : 0.12, r: 14 });
          E.txt(c, r[0], 390, y, { size: 30, w: 800, mono: true, col: r[3], a: clamp(q) });
          E.txt(c, r[1], 900, y, { size: 30, w: 800, mono: true, a: clamp(q) });
          E.txt(c, r[2], 1530, y, { size: 24, w: 700, col: r[3], al: 'right', a: clamp(q) });
        });
        const ps = S.pw(2, 'size costs speed', 0.6, 0, back);
        E.chip(c, 960, 860, 'RSA-3072 decrypt: about 1–2 ms on a fast laptop; encrypt (e = 65537): about 30× faster', { col: C.gold, size: 21, a: clamp(ps), s: 0.7 + 0.3 * ps });
      }
    },
  };

  // ================================================================ TEXTBOOK: deterministic
  SC.textbook = {
    head: 'Textbook RSA is {deterministic}',
    draw(c, S) {
      const rowsY = [300, 400];
      rowsY.forEach((y, i) => {
        const p = S.p(0, 0.5, 0.3 + i * 0.5, back);
        pop(c, 560, y, p, (a) => {
          cell(c, -420, -36, 200, 72, '7', C.mint, a, { size: 32 });
          E.arrow(c, [[-210, 0], [-110, 0]], a, { col: C.dim, lw: 3 });
          opBox(c, -100, -40, 240, 80, 'm³ mod 55', null, S.col, a);
          E.arrow(c, [[150, 0], [250, 0]], a, { col: C.dim, lw: 3 });
          cell(c, 260, -36, 200, 72, '13', C.cyan, a, { size: 32, glow: 0.6 });
        });
      });
      const pe = S.pw(0, 'deterministic', 0.5, 1.0, back);
      E.chip(c, 1300, 350, 'same input → same output, every time', { col: S.col, size: 24, a: clamp(pe) * (1 - 0.5 * S.p(1)), s: 0.7 + 0.3 * pe });
      const p1 = S.p(1, 0.6);
      E.panel(c, 120, 490, 1680, 380, { tint: C.pink, a: p1, r: 22 });
      E.emoji(c, '🦹', 200, 560, 50, p1);
      E.txt(c, 'MALLORY SEES THE CIPHERTEXT OF A VOTE', 250, 560, { size: 21, w: 800, col: C.pink, ls: 2, a: p1 });
      cell(c, 200, 620, 360, 70, 'c = 5e09c1a7…', C.cyan, p1, { size: 24 });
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
    },
  };

  // ================================================================ MALLEABLE
  SC.malleable = {
    head: 'Textbook RSA is {malleable}',
    draw(c, S) {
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
      pop(c, 1290, Y, pd, (a) => { opBox(c, -100, -50, 200, 100, 'cᵈ mod 55', 'Bob decrypts', C.gold, a); });
      E.arrow(c, [[1400, Y], [1460, Y]], pd, { col: C.gold, lw: 3 });
      pop(c, 1600, Y, pd, (a) => {
        cell(c, -130, -45, 260, 90, 'm = 14', C.mint, a, { size: 32, glow: 0.6 });
        E.txt(c, '= 2 × 7', 0, 75, { size: 24, w: 800, col: C.mint, al: 'center', a, mono: true });
      });
      const pa = S.pw(1, 'exactly twice', 0.6);
      E.panel(c, 380, 520, 1160, 130, { tint: S.col, a: pa * (k === 2 ? 0.6 : 1), r: 20 });
      E.txt(c, '(2³ × 7³) mod 55  =  (2 × 7)³ mod 55', 960, 570, { size: 34, w: 800, mono: true, al: 'center', a: pa });
      E.txt(c, 'multiply ciphertexts and the plaintexts multiply', 960, 618, { size: 21, w: 600, col: C.dim, al: 'center', a: pa });
      const p2 = S.p(2, 0.6, 0, back);
      card(c, 600, 790, 720, 150, 'NO KEY, NO ERROR', 'a predictable change that nobody notices', C.pink, p2, { size: 25, glow: true });
      const p3 = S.pw(2, 'just like', 0.6, 0, back);
      card(c, 1380, 790, 720, 150, 'LECTURE 6 AGAIN', 'CTR bit flips: encryption alone is malleable', C.cyan, p3, { size: 25 });
    },
  };

  // ================================================================ SMALL MESSAGES
  SC.smallm = {
    head: 'Small messages {never wrap}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const CX = 470, CY = 560, R = 270, N = 55;
      const ang = (v) => -Math.PI / 2 + (2 * Math.PI * v) / N;
      const pos = (v, r = R) => [CX + Math.cos(ang(v)) * r, CY + Math.sin(ang(v)) * r];
      E.ring(c, CX, CY, R, S.col, 2, a0 * 0.7);
      for (let v = 0; v < N; v++) {
        const [x1, y1] = pos(v, R - 10), [x2, y2] = pos(v, R + 10);
        c.save(); c.globalAlpha *= a0 * (v % 5 === 0 ? 0.9 : 0.4); c.strokeStyle = S.col; c.lineWidth = v % 5 === 0 ? 3 : 1.5;
        c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); c.restore();
      }
      [0, 10, 20, 30, 40, 50].forEach((v) => { const [x, y] = pos(v, R + 34); E.txt(c, String(v), x, y, { size: 18, w: 700, col: C.dim, al: 'center', a: a0 }); });
      const pw = S.pw(0, 'gives 27', 1.4, 0, ease.inOut);
      const u = pw * 27;
      if (pw > 0) {
        c.save(); c.strokeStyle = rgba(C.orange, 0.85); c.lineWidth = 5; c.beginPath();
        for (let s = 0; s <= 40; s++) { const [x, y] = pos((u * s) / 40, R - 22); if (s === 0) c.moveTo(x, y); else c.lineTo(x, y); }
        c.stroke(); c.restore();
        const [dx, dy] = pos(u);
        E.dot(c, dx, dy, 13, C.orange, 1, 24);
        E.txt(c, String(Math.round(u)), CX, CY - 20, { size: 60, w: 800, al: 'center', mono: true, col: C.orange });
        E.txt(c, 'less than one lap', CX, CY + 36, { size: 22, w: 700, al: 'center', col: C.dim, a: S.pw(0, 'never wraps', 0.5) });
      }
      const RX = 900;
      E.panel(c, RX, 220, 930, 420, { tint: S.col, a: a0 * 0.9, r: 22 });
      E.txt(c, 'TOY KEY (55, 3), MESSAGE m = 3', RX + 40, 262, { size: 20, w: 800, col: S.col, ls: 1, a: a0 });
      const steps = [
        [0, 'gives 27', 'c = 3³ mod 55 = 27', C.cyan],
        [0, 'never wraps', '27 < 55: the mod did nothing', C.orange],
        [1, 'cube root', '∛27 = 3 = m', C.red],
      ];
      steps.forEach((s, i) => {
        const p = S.pw(s[0], s[1], 0.5);
        if (p <= 0) return;
        E.txt(c, s[2], RX + 50 + (1 - p) * 20, 340 + i * 95, { size: 34, w: 800, col: s[3], a: p });
      });
      const pk = S.pw(1, 'no key needed', 0.6, 0, back);
      E.chip(c, RX + 465, 600, 'no key needed: an ordinary cube root', { col: C.red, size: 22, a: clamp(pk), s: 0.7 + 0.3 * pk });
      const p3 = S.pw(1, 'no key needed', 0.6, 1.2, back);
      card(c, RX + 465, 790, 930, 150, 'REAL KEYS', 'e = 65537, and padding fills the block', C.mint, p3, { size: 28, glow: true, line2: 'a 32-byte secret with e = 3 would be just as exposed' });
      void t;
    },
  };

  // ================================================================ OAEP: three steps
  SC.oaep = {
    head: 'The fix: {OAEP} in three steps',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 5);
      // beats 0-1: what a mask is
      const aM = S.p(0, 0.6) * (1 - S.p(2, 0.5));
      if (aM > 0) {
        pop(c, 960, 300, S.p(0, 0.6, 0, back), (a) => {
          cell(c, -760, -40, 220, 80, '"yes"', C.mint, a * aM, { size: 30 });
          E.arrow(c, [[-520, 0], [-420, 0]], a, { col: C.dim, lw: 3, a: aM });
          bytes(c, -400, -40, 1160, 80, 48, C.violet, a * aM, 3 + Math.floor(t * 2), { mix: C.mint, fillA: 0.35 });
          E.txt(c, 'a full-size block that looks random', 180, 70, { size: 22, w: 700, al: 'center', col: C.dim, a: a * aM });
        });
        const p1 = S.p(1, 0.6);
        E.panel(c, 160, 450, 1600, 400, { tint: S.col, a: p1 * aM, r: 22 });
        E.txt(c, 'A MASK: XOR WITH PSEUDO-RANDOM BYTES', 200, 495, { size: 20, w: 800, col: S.col, ls: 2, a: p1 * aM });
        const rowsM = [['data', '0110 1001 0011', C.mint], ['mask', '1100 0101 1110', C.violet], ['XOR', '1010 1100 1101', C.gold]];
        rowsM.forEach((r, i) => {
          const q = S.pw(1, 'X ORed on', 0.4, i * 0.3);
          E.txt(c, r[0], 220, 560 + i * 56, { size: 24, w: 800, col: r[2], a: q * aM });
          E.txt(c, r[1], 340, 560 + i * 56, { size: 30, w: 700, mono: true, a: q * aM });
        });
        E.txt(c, 'like the one-time pad (Lecture 1)', 220, 740, { size: 20, w: 600, col: C.dim, a: S.pw(1, 'one-time pad', 0.5) * aM });
        const pg = S.pw(1, 'M G F one makes them', 0.6);
        E.txt(c, 'MGF1(input) =', 1000, 560, { size: 26, w: 800, mono: true, col: S.col, a: pg * aM });
        ['SHA-256(input || 0)', 'SHA-256(input || 1)', 'SHA-256(input || 2) …'].forEach((l, i) => {
          const q = S.pw(1, 'M G F one makes them', 0.4, 0.4 + i * 0.3);
          E.txt(c, l, 1000, 616 + i * 50, { size: 24, w: 600, mono: true, a: q * aM });
        });
        E.txt(c, 'as many bytes as needed', 1000, 780, { size: 20, w: 600, col: C.dim, a: S.pw(1, 'M G F one makes them', 0.5, 1.4) * aM });
      }
      // beats 2-4: the three steps
      const p2 = S.p(2, 0.6);
      if (p2 <= 0) return;
      const L = 150, SW = 300, DX = 520, DW = 1300;
      const num = (n, y, a) => { E.dot(c, 110, y, 22, C.gold, a * 0.25); E.ring(c, 110, y, 22, C.gold, 2, a); E.txt(c, String(n), 110, y + 1, { size: 24, w: 800, al: 'center', col: C.gold, a }); };
      // row 1: seed + data block
      const yA = 260;
      num(1, yA, p2);
      const masked1 = S.pw(3, 'mask the data block', 0.8);
      const masked2 = S.pw(4, 'mask the seed', 0.8);
      cell(c, L, yA - 36, SW, 72, '', C.gold, p2, { fillA: 0.18 });
      E.txt(c, 'seed (32, random)', L + SW / 2, yA, { size: 22, w: 800, al: 'center', col: C.ink, a: p2 });
      E.emoji(c, '🎲', L + SW + 30, yA, 34, S.pw(2, 'fresh random', 0.5));
      const pdb = S.pw(2, 'data block', 0.6);
      const parts = [[0.14, 'hash', C.cyan], [0.56, '00 00 00 … 00', C.dim], [0.08, '01', C.gold], [0.22, '"yes"', C.mint]];
      let x = DX;
      parts.forEach((pt, i) => {
        const w = DW * pt[0];
        const q = clamp(pdb * 4 - i);
        cell(c, x, yA - 36, w - 4, 72, pt[1], pt[2], q, { size: 22, fillA: 0.14 });
        x += w;
      });
      E.txt(c, 'data block (351 bytes)', DX + DW / 2, yA + 60, { size: 18, w: 600, al: 'center', col: C.dim, a: pdb });
      // row 2: MGF1(seed) XOR data block
      const yB = 440;
      const p3 = S.p(3, 0.6);
      num(2, yB, p3);
      E.arrow(c, [[L + SW / 2, yA + 40], [L + SW / 2, yB - 40]], p3, { col: C.gold, lw: 3 });
      opBox(c, L, yB - 40, SW, 80, 'MGF1(seed)', null, C.gold, p3);
      E.txt(c, 'XOR', DX - 60, yB, { size: 26, w: 800, al: 'center', col: C.gold, a: p3 });
      E.arrow(c, [[L + SW + 10, yB], [DX - 100, yB]], p3, { col: C.gold, lw: 3 });
      E.arrow(c, [[DX + DW / 2, yA + 74], [DX + DW / 2, yB - 44]], p3, { col: C.dim, lw: 2, dash: [6, 6] });
      bytes(c, DX, yB - 36, DW, 72, 52, C.mint, p3 * masked1, 11 + Math.floor(t * 1.5), { mix: C.violet, fillA: 0.35 });
      E.txt(c, 'masked data block', DX + DW / 2, yB, { size: 24, w: 800, al: 'center', a: p3 * masked1 });
      // row 3: MGF1(masked block) XOR seed
      const yC = 620;
      const p4 = S.p(4, 0.6);
      num(3, yC, p4);
      E.arrow(c, [[DX + DW / 2, yB + 40], [DX + DW / 2, yC - 44]], p4, { col: C.mint, lw: 3 });
      opBox(c, DX + DW / 2 - 260, yC - 40, 520, 80, 'MGF1(masked data block)', null, C.mint, p4);
      E.arrow(c, [[DX + DW / 2 - 270, yC], [L + SW + 10, yC]], p4, { col: C.mint, lw: 3 });
      E.txt(c, 'XOR', DX - 60, yC - 30, { size: 26, w: 800, al: 'center', col: C.mint, a: p4 });
      E.arrow(c, [[L + SW / 2, yA + 40], [L + SW / 2, yC - 40]], p4 * (1 - p3 * 0), { col: C.dim, lw: 2, dash: [6, 6], a: 0 });
      bytes(c, L, yC - 36, SW, 72, 12, C.gold, p4 * masked2, 21 + Math.floor(t * 1.5), { mix: C.violet, fillA: 0.35 });
      E.txt(c, 'masked seed', L + SW / 2, yC, { size: 22, w: 800, al: 'center', a: p4 * masked2 });
      // final: the block into RSA
      const pF = S.pw(4, 'whole block', 0.6, 0, back);
      pop(c, 960, 800, pF, (a) => {
        cell(c, -800, -40, 70, 80, '00', C.dim, a, { size: 22 });
        cell(c, -720, -40, 240, 80, 'masked seed', C.gold, a, { size: 20, mono: false, w: 700 });
        cell(c, -470, -40, 640, 80, 'masked data block', C.mint, a, { size: 20, mono: false, w: 700 });
        E.arrow(c, [[180, 0], [260, 0]], a, { col: C.dim, lw: 3 });
        opBox(c, 270, -45, 300, 90, 'xᵉ mod n', 'RSA', S.col, a);
        E.arrow(c, [[580, 0], [660, 0]], a, { col: C.dim, lw: 3 });
        E.txt(c, 'c', 720, 0, { size: 44, w: 800, mono: true, col: C.cyan, al: 'center', a });
      });
    },
  };

  // ================================================================ OAEP: what it buys
  SC.oaepcheck = {
    head: 'What {OAEP} gives you, and what it doesn\'t',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 4);
      const dimTop = k >= 2 ? 0.4 : 1;
      // beat 0: decrypt flow
      const flow = [
        ['c', C.cyan, 'decrypt'], ['cᵈ mod n', S.col, 'undoes R S A'], ['unmask seed', C.gold, 'masks in reverse'], ['unmask block', C.mint, 'masks in reverse'], ['check format', C.gold, 'checks the hash'],
      ];
      const Y = 290;
      flow.forEach((f, i) => {
        const p = i === 0 ? S.p(0, 0.5) : S.pw(0, f[2], 0.5, (i === 3 ? 0.5 : 0), back);
        const x = 130 + i * 345;
        pop(c, x + 140, Y, p, (a) => {
          E.panel(c, -140, -48, 280, 96, { tint: f[1], a: a * dimTop, r: 16, glow: i === 4 ? f[1] : null, glowA: 0.4 });
          E.txt(c, f[0], 0, 2, { size: 26, w: 800, al: 'center', col: f[1], a: a * dimTop, mono: i < 2 });
        });
        if (i > 0) E.arrow(c, [[x - 70, Y], [x - 8, Y]], p, { col: C.dim, lw: 3, a: dimTop });
      });
      const pc = S.pw(0, 'the zeros and the 01', 0.6);
      E.txt(c, 'hash ✓   zeros ✓   01 ✓', 1520 - 0, Y + 80, { size: 22, w: 700, al: 'center', col: C.mint, a: pc * dimTop });
      // beat 1: twice different; tamper fails
      const p1 = S.p(1, 0.6);
      const a1 = p1 * dimTop;
      E.panel(c, 110, 430, 1700, 210, { tint: S.col, a: a1, r: 20 });
      [0, 1].forEach((i) => {
        const q = S.pw(1, 'encrypts differently', 0.5, i * 0.4, back);
        const y = 490 + i * 62;
        E.txt(c, 'Enc("yes")', 150, y, { size: 24, w: 700, mono: true, a: clamp(q) * dimTop });
        cell(c, 380, y - 24, 400, 48, hexStr(22, 300 + i) + '…', C.cyan, clamp(q) * dimTop, { size: 19 });
      });
      E.txt(c, '≠  different every time', 820, 521, { size: 24, w: 800, col: C.mint, a: S.pw(1, 'every time', 0.5) * dimTop });
      const pt = S.pw(1, 'changed ciphertext', 0.5, 0, back);
      E.txt(c, 'flip a bit of c →', 1220, 490, { size: 24, w: 700, col: C.pink, a: clamp(pt) * dimTop });
      bytes(c, 1450, 466, 320, 48, 16, C.red, clamp(pt) * dimTop, 5 + Math.floor(t * 3), { mix: C.violet, fillA: 0.3 });
      E.txt(c, 'garbage', 1610, 490, { size: 20, w: 800, al: 'center', a: clamp(pt) * dimTop });
      const pf = S.pw(1, 'fails the check', 0.5, 0, back);
      E.cross(c, 1250, 572, 26, C.red, clamp(pf), dimTop);
      E.txt(c, 'format check fails: BadPaddingException', 1290, 572, { size: 22, w: 800, col: C.red, a: clamp(pf) * dimTop });
      // beat 2: not authentication
      const p2 = S.p(2, 0.6, 0, back);
      const a2 = k === 3 ? 0.5 : 1;
      pop(c, 520, 780, p2, (a) => {
        E.panel(c, -410, -95, 820, 190, { tint: C.pink, glow: C.pink, glowA: 0.3, a: a * a2, r: 20 });
        E.emoji(c, '🦹', -340, -40, 46, a * a2);
        E.txt(c, 'NOT SENDER AUTHENTICATION', -290, -44, { size: 20, w: 800, col: C.pink, ls: 2, a: a * a2 });
        E.txt(c, 'Mallory encrypts with the public key:', -370, 14, { size: 22, w: 600, a: a * a2 });
        E.txt(c, 'a perfectly valid ciphertext', -370, 50, { size: 22, w: 800, col: C.pink, a: a * a2 });
      });
      // beat 3: v1.5
      const p3 = S.pw(3, 'P K C S', 0.6, 0, back);
      pop(c, 1380, 780, p3, (a) => {
        E.panel(c, -410, -95, 820, 190, { tint: C.red, glow: C.red, glowA: 0.35, a, r: 20 });
        E.txt(c, 'PKCS #1 v1.5 ENCRYPTION PADDING', -370, -44, { size: 20, w: 800, col: C.red, ls: 2, a });
        E.txt(c, '"padding valid?" leaked: Bleichenbacher', -370, 6, { size: 24, w: 700, a });
        E.txt(c, 'many such queries decrypt a message', -370, 46, { size: 20, w: 600, col: C.dim, a });
      });
      const p4 = S.pw(3, 'Use O A E P', 0.6, 0, back);
      E.chip(c, 1380, 900 - 10, 'new code: use OAEP', { col: C.mint, size: 24, a: clamp(p4), s: 0.7 + 0.3 * p4 });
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
      const ranges = [[0, 4], [5, 7], [8, 8]];
      for (let i = ranges[k][0]; i <= ranges[k][1]; i++) if (CODE[i]) hl[i] = S.col;
      const lens = CODE.map((l) => l.length + 1);
      const upto = (n) => lens.slice(0, n).reduce((s, v) => s + v, 0);
      const target = [upto(5), upto(8), upto(9)];
      const prev = k === 0 ? 0 : target[k - 1];
      const reveal = Math.floor(lerp(prev, target[k], clamp((t - S.b(k)) / 1.4)));
      E.codeCard(c, CODE, 90, 215, 1180, { size: 20, title: 'Oaep.java', hl, hlW: 1140, col: S.col, glow: true, a: a0, reveal });
      const RX = 1555;
      const notes = [
        [0, 'RSA, 3072 bits', '128-bit security; 2048 at minimum', 'Key Pair Generator', C.cyan],
        [0, '"ECB" is just a label', 'one RSA block; not ECB mode', 'historical label', C.gold],
        [2, '318 bytes at most', '319 → IllegalBlockSizeException', '318 bytes', C.mint],
      ];
      notes.forEach((n, i) => {
        const p = S.pw(n[0], n[3], 0.5, 0, back);
        pop(c, RX, 275 + i * 140, p, (a) => {
          E.panel(c, -255, -58, 510, 116, { tint: n[4], a: a * (k === n[0] ? 1 : 0.55), r: 18 });
          E.txt(c, n[1], -225, -18, { size: 24, w: 800, col: n[4], a, mono: true });
          E.txt(c, n[2], -225, 22, { size: 20, w: 600, col: C.dim, a });
        });
      });
      const p2 = S.pw(1, 'default', 0.6) * (1 - 0.5 * S.p(2, 0.5));
      E.panel(c, 90, 660, 1740, 220, { tint: C.red, a: p2, r: 20 });
      E.txt(c, 'WITHOUT THE SPEC', 130, 700, { size: 19, w: 800, col: C.red, ls: 3, a: p2 });
      const q1 = S.pw(1, 'default', 0.5, 0, back);
      cell(c, 130, 730, 700, 110, '', C.gold, clamp(q1) * p2, { fillA: 0.1, r: 14 });
      E.txt(c, 'JDK default for this name', 160, 760, { size: 22, w: 800, col: C.gold, a: clamp(q1) * p2 });
      E.txt(c, 'SHA-256 hash, but MGF1 with SHA-1', 160, 805, { size: 22, w: 600, mono: true, a: clamp(q1) * p2 });
      const q2 = S.pw(1, 'others use', 0.5, 0, back);
      cell(c, 1090, 730, 700, 110, '', C.cyan, clamp(q2) * p2, { fillA: 0.1, r: 14 });
      E.txt(c, 'many other libraries', 1120, 760, { size: 22, w: 800, col: C.cyan, a: clamp(q2) * p2 });
      E.txt(c, 'SHA-256 hash, MGF1 with SHA-256', 1120, 805, { size: 22, w: 600, mono: true, a: clamp(q2) * p2 });
      const q3 = S.pw(1, "can't decrypt", 0.5, 0, back);
      E.cross(c, 960, 765, 34, C.red, clamp(q3), p2);
      E.txt(c, 'BadPaddingException', 960, 820, { size: 19, w: 700, mono: true, col: C.red, al: 'center', a: clamp(q3) * p2 });
    },
  };

  // ================================================================ IN PRACTICE
  SC.meet = {
    head: "Where you'll {meet} it",
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      const items = [
        ['🔐', 'A small secret', 'a token, a password or a symmetric key, encrypted to a recipient\'s public key', 0, 'small secret', 'at most 318 bytes (RSA-3072)'],
        ['🔍', 'Code review', 'plain "RSA", OAEP without explicit parameters, keys under 2048 bits', 1, 'code review', 'RSA/ECB/OAEPWithSHA-256…'],
        ['🌐', 'Older TLS', 'RSA key transport; TLS 1.3 removed it: no forward secrecy', 2, 'Older T L S', 'TLS 1.3: ephemeral key exchange only'],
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
        cell(c, -210, 120, 420, 76, '', C.mint, clamp(p) * (0.6 + 0.4 * Math.sin(u * Math.PI * 2)), { fillA: 0.1 });
        E.para(c, it[5], -195, 146, 390, { size: 20, w: 600, col: C.mint, a: clamp(p), lh: 1.25 });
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
        ['🔁', 'The inverse', 'd = e⁻¹ mod φ(n), found by the extended Euclidean algorithm', C.gold, 'inverse of e'],
        ['📏', 'Real keys', 'KeyPairGenerator, 3072 bits (2048 minimum), e = 65537', C.cyan, '3072-bit'],
        ['🎲', 'Never textbook', 'deterministic, malleable, small messages: use OAEP with an explicit spec', C.pink, 'never textbook'],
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
      const pf = clamp((t - S.w(0, 'never textbook') - 1.2) / 0.8);
      E.txt(c, 'Cryptography for Programmers  ·  Lecture 12  ·  RSA', 960, 890, { size: 20, w: 600, col: C.dim, al: 'center', a: pf });
    },
  };
})();
