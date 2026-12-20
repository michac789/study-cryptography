/* Lecture 1 video scenes (Classical Ciphers). Registered with LV.def(1); see tools/video/README.md.
   Each scene: draw(c, S, E). S = scene clock (see engine.js sceneCtx). Every frame is a pure function of S.t. */
(function () {
  'use strict';
  const SC = window.LV.def(1);
  const E = window.ENGINE;
  const { C, clamp, lerp, ease, rnd, rgba, mixc } = E;
  const PAL = [C.cyan, C.pink, C.orange, C.violet, C.mint, C.gold];
  const AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const idx = (ch) => ch.charCodeAt(0) - 65;
  const shiftCh = (ch, k) => (ch < 'A' || ch > 'Z') ? ch : AZ[(idx(ch) + k + 260) % 26];
  const caesar = (s, k) => s.split('').map((ch) => shiftCh(ch, k)).join('');
  // the substitution key used in the substitution and frequency scenes (plain A..Z -> KEY[i])
  const KEY = 'XEKUMNRZDTWOCHVIJBPYFSALGQ';
  // English letter frequencies (%), standard textbook table
  const FREQ = [8.2, 1.5, 2.8, 4.3, 12.7, 2.2, 2.0, 6.1, 7.0, 0.15, 0.77, 4.0, 2.4, 6.7, 7.5, 1.9, 0.1, 6.0, 6.3, 9.1, 2.8, 0.98, 2.4, 0.15, 2.0, 0.07];
  const back = (x) => (x <= 0 ? 0 : ease.back(x)); // ease.back(0) is not exactly 0
  const bin8 = (v) => v.toString(2).padStart(8, '0');
  const hex2 = (v) => v.toString(16).padStart(2, '0');

  // A letter tile
  function tile(c, x, y, w, h, ch, o = {}) {
    const a = o.a == null ? 1 : o.a;
    if (a <= 0) return;
    E.panel(c, x - w / 2, y - h / 2, w, h, { tint: o.col || C.ink, glow: o.glow ? (o.col || C.ink) : null, glowA: o.glow || 0, a, r: o.r == null ? 10 : o.r, fill: o.fill });
    E.txt(c, ch, x, y + 1, { size: o.size || 30, w: 800, al: 'center', col: o.tc || C.ink, a, mono: true });
  }
  // A one-line bridge to the next chapter
  function bridge(c, S, k, text, col, y) {
    const a = S.p(k, 0.6);
    if (a <= 0) return;
    E.chip(c, E.W / 2, y || 849, text, { col, size: 26, a, s: 0.85 + 0.15 * a });
  }
  // A takeaway banner
  function lesson(c, x, y, w, label, text, col, a, size) {
    if (a <= 0) return;
    E.panel(c, x, y, w, 76, { tint: col, glow: col, glowA: 0.7 * a, a, r: 38 });
    const lw = E.txt(c, label, x + 34, y + 38, { size: 22, w: 800, col, ls: 3, a });
    E.txt(c, text, x + 34 + lw + 24, y + 38, { size: size || 28, w: 700, a });
  }

  // ================================================================ TITLE
  SC.title = {
    noHeader: true,
    draw(c, S) {
      const t = S.t;
      const pk = S.at(0.1, 0.8);
      E.txt(c, 'CRYPTOGRAPHY FOR PROGRAMMERS  ·  LECTURE 1', E.W / 2, 250 - (1 - pk) * 10, { size: 24, w: 700, al: 'center', col: C.cyan, ls: 6, a: pk });
      // title: each letter scrambles through random letters, then settles
      const title = 'Classical Ciphers';
      const size = 128;
      const total = E.measure(c, title, size, 800);
      let x = E.W / 2 - total / 2;
      for (let i = 0; i < title.length; i++) {
        const ch = title[i];
        const w = E.measure(c, ch, size, 800);
        const settle = 0.5 + i * 0.09;
        const p = clamp((t - 0.2 - i * 0.03) / 0.3);
        let shown = ch;
        if (ch !== ' ' && t < settle + 0.6) {
          const step = Math.floor(t * 14 + i * 3);
          shown = AZ[Math.floor(rnd(step, i + 1) * 26)];
          if (ch === ch.toLowerCase()) shown = shown.toLowerCase();
        }
        const col = mixc(C.cyan, C.violet, clamp(i / 16));
        const settled = t >= settle + 0.6;
        E.txt(c, shown, x + w / 2, 380, { size, w: 800, al: 'center', col: settled ? col : rgba(C.dim, 0.9), a: p, glow: settled ? 30 : 0, glowCol: rgba(col, 0.6) });
        x += w;
      }
      const ps = S.at(1.6, 0.9);
      E.txt(c, 'Secrets before computers', E.W / 2, 490 + (1 - ps) * 10, { size: 38, w: 500, al: 'center', col: C.dim, a: ps, ls: 1 });
      // underline sweep
      const ul = S.at(1.3, 1.2, ease.inOut);
      c.save();
      const g = c.createLinearGradient(E.W / 2 - 440, 0, E.W / 2 + 440, 0);
      g.addColorStop(0, rgba(C.cyan, 0)); g.addColorStop(0.5, rgba(C.violet, 0.9)); g.addColorStop(1, rgba(C.pink, 0));
      c.fillStyle = g; c.fillRect(E.W / 2 - 440 * ul, 440, 880 * ul, 3);
      c.restore();
      // pencil and paper
      // beat 1: the ciphers, each stamped broken, with its lesson
      const items = [
        ['Caesar', 'tiny key space', C.orange],
        ['Substitution', 'patterns leak', C.gold],
        ['Vigenère', 'repeating key', C.pink],
        ['Enigma', 'cribs & mistakes', C.blue],
      ];
      const pOut = S.p(1, 0.5);
      E.emoji(c, '✏️', E.W / 2 - 90, 680, 80, S.p(0, 0.6, 1.2) * (1 - pOut));
      E.emoji(c, '📜', E.W / 2 + 90, 680, 80, S.p(0, 0.6, 1.8) * (1 - pOut));
      items.forEach((it, i) => {
        const tp = S.b(1) + 0.2 + i * 0.35;
        const p = back(clamp((t - tp) / 0.55));
        if (p <= 0) return;
        const cx = 390 + i * 380, cy = 680;
        c.save(); c.translate(cx, cy); c.scale(0.7 + 0.3 * p, 0.7 + 0.3 * p);
        E.panel(c, -160, -80, 320, 160, { tint: it[2], glow: it[2], glowA: 0.5, a: clamp(p), r: 22 });
        E.txt(c, it[0], 0, -30, { size: 34, w: 800, al: 'center', col: it[2], a: clamp(p) });
        const pb = clamp((t - S.w(1, 'broken') - i * 0.2) / 0.4);
        E.chip(c, 0, 18, 'BROKEN', { col: C.red, size: 18, a: pb, rot: -0.08, s: 1.3 - 0.3 * pb });
        const pl = clamp((t - S.w(1, 'taught') - i * 0.2) / 0.5);
        E.txt(c, 'lesson: ' + it[1], 0, 56, { size: 21, w: 600, al: 'center', col: C.ink, a: pl });
        c.restore();
      });
    },
  };

  // ================================================================ VOCAB
  SC.vocab = {
    head: 'Plaintext + {key} → ciphertext',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const y = 400;
      // plaintext
      E.panel(c, 110, y - 70, 420, 140, { tint: C.mint, a: a0 });
      E.txt(c, 'PLAINTEXT', 140, y - 38, { size: 18, w: 800, col: C.mint, ls: 3, a: a0 });
      E.txt(c, 'ATTACK AT DAWN', 320, y + 18, { size: 36, w: 700, al: 'center', mono: true, a: a0 });
      // cipher box
      const pc = S.pw(0, 'cipher', 0.6);
      E.node(c, 760, y - 80, 300, 160, 'cipher', { col: C.cyan, sub: 'encrypt', a: pc, hot: 0.6 * pc, size: 30 });
      const pkey = S.pw(0, 'using a key', 0.6, 0, back);
      E.emoji(c, '🔑', 910, y - 150, 54 * (0.6 + 0.4 * pkey), clamp(pkey));
      E.arrow(c, [[910, y - 118], [910, y - 86]], clamp(pkey), { col: C.gold, lw: 3 });
      E.txt(c, 'key: shift 3', 990, y - 150, { size: 22, w: 700, col: C.gold, a: clamp(pkey) });
      E.arrow(c, [[540, y], [750, y]], S.pw(0, 'cipher', 0.7), { col: C.cyan, lw: 3, glow: 10 });
      // ciphertext
      const pct = S.pw(0, 'scrambled ciphertext', 0.7);
      E.arrow(c, [[1070, y], [1290, y]], pct, { col: C.cyan, lw: 3, glow: 10 });
      E.panel(c, 1300, y - 70, 470, 140, { tint: C.pink, a: pct });
      E.txt(c, 'CIPHERTEXT', 1330, y - 38, { size: 18, w: 800, col: C.pink, ls: 3, a: pct });
      const ctext = 'DWWDFN DW GDZQ';
      const rev = Math.floor(clamp((t - S.w(0, 'scrambled ciphertext')) / 1.2) * ctext.length);
      E.txt(c, ctext.slice(0, rev), 1535, y + 18, { size: 36, w: 700, al: 'center', mono: true, a: pct, col: C.pink });
      // beat 1: decrypt back to the friend
      const pd = S.p(1, 0.8);
      if (pd > 0) {
        const pts = [[1380, y + 72], [1380, y + 170], [320, y + 170], [320, y + 76]];
        E.arrow(c, pts, pd, { col: C.mint, lw: 3, dash: [10, 8], dashOff: -t * 30 });
        E.panel(c, 680, y + 128, 460, 84, { tint: C.mint, a: pd, r: 18, fill: 'rgba(8,24,30,0.96)', stroke: rgba(C.mint, 0.6) });
        E.emoji(c, '🔑', 730, y + 170, 40, pd);
        E.txt(c, 'decrypt: shift back 3', 770, y + 170, { size: 26, w: 700, col: C.mint, a: pd });
        E.txt(c, 'the key holder reads it', 320, y + 210, { size: 22, w: 600, al: 'center', col: C.dim, a: pd });
      }
      // beat 2: attacker taps the ciphertext
      const pa = S.p(2, 0.8, 0, back);
      if (pa > 0) {
        E.panel(c, 1300, y + 250, 470, 230, { tint: C.red, glow: C.red, glowA: 0.4, a: clamp(pa), r: 20 });
        E.emoji(c, '🕵️', 1370, y + 360, 70, clamp(pa));
        E.txt(c, 'ATTACKER', 1430, y + 300, { size: 20, w: 800, col: C.red, ls: 3, a: clamp(pa) });
        E.txt(c, 'sees: the ciphertext', 1430, y + 345, { size: 24, w: 600, a: clamp(pa) });
        E.txt(c, 'wants: the message', 1430, y + 385, { size: 24, w: 600, a: S.pw(2, 'wants the message', 0.5) });
        E.txt(c, '…or better, the key', 1430, y + 425, { size: 24, w: 700, col: C.gold, a: S.pw(2, 'or better', 0.5) });
        E.arrow(c, [[1700, y + 76], [1700, y + 244]], clamp(pa), { col: C.red, lw: 2.5, dash: [6, 6], dashOff: -t * 30 });
      }
      const pb = S.p(3, 0.6);
      if (pb > 0) E.chip(c, 640, 760, 'simplest idea: swap each letter →', { col: C.cyan, size: 28, a: pb, s: 0.85 + 0.15 * pb });
    },
  };

  // ================================================================ CAESAR
  SC.caesar = {
    head: 'Caesar: shift every letter by {3}',
    draw(c, S) {
      const t = S.t;
      const cw = 62, x0 = 154, yT = 300, yB = 430;
      const a0 = S.at(0, 0.6);
      const sh = 3 * ease.inOut(clamp((t - S.w(0, 'shifts') - 0.2) / 1.6));
      E.txt(c, 'plain', x0 - 20, yT - 52, { size: 20, w: 700, col: C.dim, a: a0 });
      E.txt(c, 'cipher', x0 - 20, yB + 52, { size: 20, w: 700, col: C.orange, a: a0 });
      E.chip(c, 1700, yB + 56, 'shift = ' + sh.toFixed(sh % 1 === 0 ? 0 : 1), { col: C.orange, size: 22, a: a0 });
      const hlSet = { 0: S.pw(1, 'A becomes D', 0.4), 1: S.pw(1, 'B becomes E', 0.4), 25: S.pw(1, 'Z wraps', 0.4) };
      // top strip
      for (let i = 0; i < 26; i++) {
        const h = hlSet[i] || 0;
        tile(c, x0 + i * cw + cw / 2, yT, cw - 8, 66, AZ[i], { a: a0, col: h ? C.gold : C.ink, glow: h, size: 30 });
      }
      // bottom strip slides left (with wrap)
      c.save();
      c.beginPath(); c.rect(x0 - 2, yB - 40, 26 * cw + 4, 80); c.clip();
      for (let j = -2; j < 30; j++) {
        const x = x0 + (j - sh) * cw + cw / 2;
        const letter = AZ[(j + 52) % 26];
        const iTop = Math.round(j - 3);
        const h = sh > 2.99 ? (hlSet[(iTop + 26) % 26] || 0) : 0;
        tile(c, x, yB, cw - 8, 66, letter, { a: a0, col: h ? C.gold : C.orange, glow: h, size: 30 });
      }
      c.restore();
      // mapping arrows for A, B, Z
      [0, 1, 25].forEach((i) => {
        const h = hlSet[i] || 0;
        if (h > 0) E.arrow(c, [[x0 + i * cw + cw / 2, yT + 36], [x0 + i * cw + cw / 2, yB - 38]], h, { col: C.gold, lw: 3, glow: 10 });
      });
      const pw = S.pw(1, 'Z wraps', 0.5);
      E.txt(c, 'wraps around: Z → C', x0 + 25 * cw + cw / 2, yB + 100, { size: 22, w: 700, al: 'right', col: C.gold, a: pw });
      // beat 2: HELLO -> KHOOR
      const p2 = S.p(2, 0.6);
      if (p2 > 0) {
        const word = 'HELLO', out = 'KHOOR';
        const wx = 560, wy = 680, gap = 120;
        E.txt(c, 'plaintext', wx - 90, wy - 60, { size: 20, w: 700, col: C.dim, a: p2, al: 'right' });
        E.txt(c, 'ciphertext', wx - 90, wy + 100, { size: 20, w: 700, col: C.orange, a: p2, al: 'right' });
        for (let i = 0; i < 5; i++) {
          const pi = clamp((t - S.w(2, 'becomes') - i * 0.22) / 0.4);
          tile(c, wx + i * gap, wy - 60, 90, 90, word[i], { a: p2, size: 46, col: C.ink });
          E.arrow(c, [[wx + i * gap, wy - 8], [wx + i * gap, wy + 46]], pi, { col: C.orange, lw: 3 });
          E.txt(c, '+3', wx + i * gap + 26, wy + 20, { size: 18, w: 700, col: C.orange, a: pi });
          tile(c, wx + i * gap, wy + 100, 90, 90, out[i], { a: pi, size: 46, col: C.orange, glow: 0.4 * pi, tc: C.orange });
        }
        const pb = S.pw(2, 'shift back', 0.7);
        if (pb > 0) {
          E.arrow(c, E.bez(wx + 4 * gap + 80, wy + 100, wx + 4 * gap + 80, wy - 60, 24, true).map(([x, y], k, arr) => [x + Math.sin((k / (arr.length - 1)) * Math.PI) * 90, y]), pb, { col: C.mint, lw: 3, glow: 8 });
          E.txt(c, 'decrypt: −3', wx + 4 * gap + 200, wy + 20, { size: 24, w: 700, col: C.mint, a: pb });
        }
      }
    },
  };

  // ================================================================ BRUTE FORCE
  SC.brute = {
    head: 'Only {25} keys to try',
    draw(c, S) {
      const t = S.t;
      const ct = 'DWWDFN DW GDZQ';
      const a0 = S.at(0, 0.6);
      // key space meter
      E.panel(c, 110, 220, 880, 100, { tint: C.orange, a: a0 });
      E.txt(c, 'CIPHERTEXT', 140, 270, { size: 18, w: 800, col: C.orange, ls: 3, a: a0 });
      E.txt(c, ct, 320, 270, { size: 34, w: 700, mono: true, col: C.orange, a: a0 });
      E.chip(c, 880, 270, '26 shifts', { col: C.gold, size: 22, a: S.pw(0, 'only 26', 0.5) });
      // beat 1: all 25 decryptions
      const p1 = S.p(1, 0.5);
      const found = S.pw(1, 'makes sense', 0.5);
      if (p1 > 0) {
        for (let k = 1; k <= 25; k++) {
          const col = (k - 1) < 13 ? 0 : 1, row = (k - 1) % 13;
          const x = 120 + col * 440, y = 362 + row * 41;
          const pk = clamp((t - S.b(1) - k * 0.07) / 0.3);
          const good = k === 3;
          const fade = good ? 1 : 1 - 0.6 * found;
          if (good && found > 0) {
            c.save(); c.globalAlpha = pk * found; E.rr(c, x - 6, y - 18, 420, 36, 9); c.fillStyle = rgba(C.mint, 0.18); c.shadowColor = C.mint; c.shadowBlur = 18; c.fill(); c.restore();
          }
          E.txt(c, String(k).padStart(2, ' ') + ':', x, y, { size: 22, w: 600, mono: true, col: C.faint, a: pk * fade });
          E.txt(c, caesar(ct, 26 - k), x + 60, y, { size: 22, w: 700, mono: true, col: good && found > 0 ? C.mint : C.ink, a: pk * fade });
        }
        E.check(c, 520, 362 + 2 * 41, 26, C.mint, found, 1);
      }
      // beat 2: Java loop
      const p2 = S.p(2, 0.7);
      E.codeCard(c, [
        'String ct = "DWWDFN DW GDZQ";',
        'for (int k = 1; k < 26; k++) {',
        '    System.out.println(k + ": " + caesar(ct, 26 - k));',
        '}',
      ], 1040, 330, 790, { a: p2, size: 21, title: 'BruteForce.java', col: C.orange, glow: true, reveal: Math.floor(S.p(2, 1.8, 0, ease.lin) * 140) });
      E.txt(c, 'caesar(s, k) adds k to every letter, mod 26', 1060, 560, { size: 20, w: 600, col: C.dim, a: p2 });
      E.txt(c, 'milliseconds to try every key', 1060, 600, { size: 20, w: 600, col: C.dim, a: p2 });
      // beat 3: lesson
      lesson(c, 1040, 680, 790, 'LESSON 1', 'the key space must be huge', C.orange, S.p(3, 0.7, 0, ease.out));
    },
  };

  // ================================================================ SUBSTITUTION
  SC.subst = {
    head: 'Substitution: {26!} possible keys',
    draw(c, S) {
      const t = S.t;
      const cw = 62, x0 = 154, yT = 290, yB = 420;
      const a0 = S.at(0, 0.6);
      E.txt(c, 'plain', x0 - 20, yT - 52, { size: 20, w: 700, col: C.dim, a: a0 });
      E.txt(c, 'cipher (the key)', x0 - 20, yB + 52, { size: 20, w: 700, col: C.orange, a: a0 });
      const pm = ease.inOut(clamp((t - S.w(0, 'scrambles') - 0.1) / 1.6));
      for (let i = 0; i < 26; i++) {
        tile(c, x0 + i * cw + cw / 2, yT, cw - 8, 66, AZ[i], { a: a0, size: 30 });
        // the cipher letter KEY[i] starts at its own alphabet position and moves under plain letter i
        const from = idx(KEY[i]);
        const x = lerp(x0 + from * cw + cw / 2, x0 + i * cw + cw / 2, pm);
        const y = yB + Math.sin(pm * Math.PI) * (40 + 30 * rnd(i, 3)) * (i % 2 ? 1 : -1) * 0.6;
        tile(c, x, y, cw - 8, 66, KEY[i], { a: a0, size: 30, col: C.orange, tc: C.orange });
      }
      // beat 1: the count
      const p1 = S.p(1, 0.7);
      if (p1 > 0) {
        E.panel(c, 150, 540, 1000, 230, { tint: C.gold, glow: C.gold, glowA: 0.4 * p1, a: p1 });
        E.txt(c, '26! = 26 × 25 × 24 × … × 1', 190, 590, { size: 30, w: 700, mono: true, col: C.gold, a: p1 });
        const digits = '403,291,461,126,605,635,584,000,000';
        const n = Math.floor(clamp((t - S.b(1) - 0.3) / 1.4) * digits.length);
        E.txt(c, '= ' + digits.slice(0, n), 190, 650, { size: 32, w: 700, mono: true, a: p1 });
        const pa = S.pw(1, 'about four', 0.6);
        E.txt(c, '≈ 4 × 10²⁶', 190, 720, { size: 36, w: 800, col: C.ink, a: pa });
        const pb = S.pw(1, 'two to the', 0.6);
        E.txt(c, '≈ 2⁸⁸', 520, 720, { size: 36, w: 800, col: C.gold, a: pb, glow: 14 });
      }
      // compare with Caesar
      const pc = S.p(1, 0.7, 1.0);
      if (pc > 0) {
        E.panel(c, 1210, 540, 560, 230, { a: pc });
        E.txt(c, 'Caesar', 1240, 595, { size: 24, w: 700, col: C.dim, a: pc });
        E.txt(c, '26 keys', 1740, 595, { size: 24, w: 700, al: 'right', mono: true, a: pc });
        E.txt(c, 'Substitution', 1240, 650, { size: 24, w: 700, col: C.orange, a: pc });
        E.txt(c, '≈ 2⁸⁸ keys', 1740, 650, { size: 24, w: 700, al: 'right', mono: true, col: C.orange, a: pc });
        E.txt(c, 'at a billion keys a second:', 1240, 705, { size: 19, w: 600, col: C.dim, a: pc });
        E.txt(c, '≈ 13 billion years', 1240, 738, { size: 22, w: 700, col: C.gold, a: pc });
      }
      // beat 2: so is it safe?
      const p2 = S.p(2, 0.7, 0, back);
      if (p2 > 0) {
        E.txt(c, 'Safe?', E.W / 2, 850, { size: 54, w: 800, al: 'center', col: C.ink, a: clamp(p2), glow: 20, glowCol: C.orange });
      }
    },
  };

  // ================================================================ FREQUENCY ANALYSIS
  SC.freq = {
    head: 'Frequency analysis {breaks} substitution',
    draw(c, S) {
      const t = S.t;
      const bx0 = 140, bw = 50, maxH = 170, yE = 470, yC = 790;
      // al-Kindi card (beat 0)
      const pk = S.p(0, 0.7, 0, back);
      E.panel(c, 1500, 230, 320, 260, { tint: C.gold, glow: C.gold, glowA: 0.5, a: clamp(pk), r: 22 });
      E.emoji(c, '📜', 1660, 300, 64, clamp(pk));
      E.txt(c, 'al-Kindi', 1660, 375, { size: 34, w: 800, al: 'center', col: C.gold, a: clamp(pk) });
      E.txt(c, '9th century', 1660, 415, { size: 22, w: 600, al: 'center', col: C.dim, a: clamp(pk) });
      E.txt(c, 'first known write-up', 1660, 450, { size: 19, w: 600, al: 'center', col: C.dim, a: clamp(pk) });
      // beat 0: a substitution ciphertext, before counting
      const p0 = S.p(0, 0.6) * (1 - S.p(1, 0.5));
      if (p0 > 0) {
        const sample = ['FREQUENCY ANALYSIS COUNTS HOW OFTEN', 'EACH LETTER APPEARS IN THE CIPHERTEXT', 'AND MATCHES THE COUNTS TO THE LANGUAGE'];
        E.txt(c, 'A SUBSTITUTION CIPHERTEXT', 160, 300, { size: 19, w: 800, col: C.orange, ls: 3, a: p0 });
        sample.forEach((ln, i) => E.txt(c, ln.split('').map((ch) => (ch === ' ' ? ' ' : KEY[idx(ch)])).join(''), 160, 370 + i * 70, { size: 40, w: 700, mono: true, col: C.ink, a: p0 * clamp((t - 0.3 - i * 0.4) / 0.5), ls: 4 }));
        E.txt(c, 'every E became the same letter, every T the same letter…', 160, 600, { size: 22, w: 600, col: C.dim, a: p0 * S.p(0, 0.6, 2.0) });
      }
      // English bars (beat 1)
      const p1 = S.p(1, 0.6);
      if (p1 > 0) {
        E.txt(c, 'ENGLISH TEXT', bx0, 250, { size: 19, w: 800, col: C.mint, ls: 3, a: p1 });
        for (let i = 0; i < 26; i++) {
          const g = ease.out(clamp((t - S.b(1) - i * 0.03) / 0.6));
          const h = FREQ[i] / 12.7 * maxH * g;
          const top = 'ETAO'.includes(AZ[i]);
          const hot = top ? S.pw(1, AZ[i] === 'E' ? 'E is' : AZ[i] === 'T' ? 'then T' : AZ[i] === 'A' ? 'A and' : 'and O', 0.4) : 0;
          c.save(); c.globalAlpha = p1;
          c.fillStyle = rgba(mixc(C.mint, C.gold, hot), 0.4 + 0.5 * hot);
          if (hot) { c.shadowColor = C.gold; c.shadowBlur = 16 * hot; }
          E.rr(c, bx0 + i * bw + 6, yE - h, bw - 12, h, 5); c.fill(); c.restore();
          E.txt(c, AZ[i], bx0 + i * bw + bw / 2, yE + 18, { size: 18, w: 700, al: 'center', mono: true, col: hot ? C.gold : C.dim, a: p1 });
        }
        E.txt(c, '12.7%', bx0 + 4 * bw + bw / 2, yE - maxH - 18, { size: 17, w: 700, al: 'center', col: C.gold, a: S.pw(1, 'E is', 0.4) });
      }
      // ciphertext bars (beat 2): the same heights, moved to the cipher letters
      const p2 = S.p(2, 0.6);
      if (p2 > 0) {
        E.txt(c, 'CIPHERTEXT COUNTS', bx0, 570, { size: 19, w: 800, col: C.orange, ls: 3, a: p2 });
        const inv = {};
        for (let i = 0; i < 26; i++) inv[idx(KEY[i])] = i;
        for (let j = 0; j < 26; j++) {
          const pi = inv[j];
          const g = ease.out(clamp((t - S.b(2) - j * 0.03) / 0.6));
          const h = FREQ[pi] / 12.7 * maxH * g;
          const isE = AZ[pi] === 'E', isT = AZ[pi] === 'T';
          const hot = isE ? S.pw(2, 'probably E', 0.4) : isT ? S.pw(2, 'probably T', 0.4) : 0;
          c.save(); c.globalAlpha = p2;
          c.fillStyle = rgba(mixc(C.orange, C.gold, hot), 0.4 + 0.5 * hot);
          if (hot) { c.shadowColor = C.gold; c.shadowBlur = 16 * hot; }
          E.rr(c, bx0 + j * bw + 6, yC - h, bw - 12, h, 5); c.fill(); c.restore();
          E.txt(c, AZ[j], bx0 + j * bw + bw / 2, yC + 18, { size: 18, w: 700, al: 'center', mono: true, col: hot ? C.gold : C.dim, a: p2 });
          if (hot > 0) {
            E.chip(c, bx0 + j * bw + bw / 2, yC - h - 26, (isE ? 'E' : 'T') + '?', { col: C.gold, size: 18, a: hot });
            E.arrow(c, [[bx0 + j * bw + bw / 2, yC - h - 46], [bx0 + pi * bw + bw / 2, yE + 34]], hot, { col: C.gold, lw: 2, dash: [6, 6], a: 0.7 * hot });
          }
        }
      }
      // beat 3: lesson
      const p3 = S.p(3, 0.7);
      if (p3 > 0) {
        E.panel(c, 1500, 540, 320, 260, { tint: C.orange, glow: C.orange, glowA: 0.6, a: p3, r: 22 });
        E.txt(c, 'LESSON 2', 1530, 580, { size: 20, w: 800, col: C.orange, ls: 3, a: p3 });
        E.para(c, 'A huge key space isn’t enough. Ciphertext must not keep the plaintext’s patterns.', 1530, 625, 270, { size: 23, w: 600, a: p3 });
      }
      bridge(c, S, 4, 'next: change the swap as you go →', C.orange, 862);
    },
  };

  // ================================================================ VIGENERE
  const VP = 'ATTACKATDAWN', VK = 'LEMON', VC = 'LXFOPVEFRNHR';
  const KCOL = [C.cyan, C.pink, C.orange, C.violet, C.mint];
  SC.vigenere = {
    head: 'Vigenère: a {keyword} of shifts',
    draw(c, S) {
      const t = S.t;
      const x0 = 330, cw = 112, yK = 300, yP = 420, yC = 560;
      const a0 = S.at(0, 0.6);
      E.txt(c, 'key', x0 - 50, yK, { size: 22, w: 700, al: 'right', col: C.gold, a: a0 });
      E.txt(c, 'plaintext', x0 - 50, yP, { size: 22, w: 700, al: 'right', col: C.dim, a: a0 });
      E.txt(c, 'ciphertext', x0 - 50, yC, { size: 22, w: 700, al: 'right', col: C.gold, a: S.p(1, 0.5) });
      const hlA = S.pw(2, "four A's", 0.5);
      for (let i = 0; i < 12; i++) {
        const x = x0 + i * cw + cw / 2;
        const kc = KCOL[i % 5];
        const pkk = clamp((t - S.w(0, 'keyword') - i * 0.08) / 0.4);
        tile(c, x, yK, 92, 80, VK[i % 5], { a: pkk, size: 38, col: kc, tc: kc });
        E.txt(c, '+' + idx(VK[i % 5]), x, yK + 56, { size: 17, w: 700, al: 'center', col: kc, a: pkk * 0.9 });
        const isA = VP[i] === 'A';
        const h = isA ? hlA : 0;
        tile(c, x, yP, 92, 80, VP[i], { a: a0, size: 38, col: h ? C.gold : C.ink, glow: h });
        const pc = clamp((t - S.w(1, 'becomes') + 0.3 - i * 0.12) / 0.3);
        E.arrow(c, [[x, yP + 44], [x, yC - 46]], pc, { col: kc, lw: 2.5 });
        tile(c, x, yC, 92, 80, VC[i], { a: pc, size: 38, col: h ? C.gold : kc, tc: h ? C.gold : kc, glow: h || 0.3 * pc });
      }
      // beat 2: the same letter, four different outputs
      if (hlA > 0) {
        E.panel(c, 520, 680, 880, 150, { tint: C.gold, glow: C.gold, glowA: 0.5, a: hlA, r: 24 });
        E.rich(c, [['A', C.ink, 800], ['  →  ', C.faint, 600], ['L', KCOL[0], 800], [' , ', C.faint, 600], ['O', KCOL[3], 800], [' , ', C.faint, 600], ['E', KCOL[1], 800], [' , ', C.faint, 600], ['N', KCOL[4], 800]], 960, 728, { size: 44, al: 'center', a: hlA, mono: true });
        E.txt(c, 'the same letter hides behind different letters: counts flatten out', 960, 792, { size: 24, w: 600, al: 'center', col: C.ink, a: S.p(2, 0.6, 0.8) });
      }
    },
  };

  // ================================================================ VIGENERE BREAK (Kasiski)
  // Worked example (checked in Python): THE at positions 0, 15 and 40 meets key letters L E M each time -> ELQ.
  const KP = 'THEMAPSHOWSGOLDTHEGOLDISBURIEDBYANOLDOAKTHERE';
  const vigEnc = (p, k) => p.split('').map((ch, i) => shiftCh(ch, idx(k[i % k.length]))).join('');
  const KCT = vigEnc(KP, VK); // ELQANAWTCJDKAZQELQUBWHUGOFVUSQMCMBBWHAOXELQFR
  const KREP = [0, 15, 40];
  SC.vigbreak = {
    head: 'Repeats give away the {key length}',
    draw(c, S) {
      const t = S.t;
      const n = KP.length, cw = 36, x0 = (E.W - n * cw) / 2, yP = 292, yC = 384;
      const xi = (i) => x0 + i * cw + cw / 2;
      const a0 = S.at(0, 0.6);
      const pH = S.pw(1, 'becomes', 0.5);
      const p3 = S.p(3, 0.6);
      E.txt(c, 'plaintext (hidden from the attacker)', x0, 246, { size: 18, w: 700, col: C.faint, a: a0 });
      E.txt(c, 'ciphertext (what the attacker sees)', x0, 338, { size: 18, w: 700, col: C.gold, a: a0 });
      for (let i = 0; i < n; i++) {
        const rep = KREP.some((s) => i >= s && i < s + 3) ? pH : 0;
        tile(c, xi(i), yP, 30, 40, KP[i], { a: a0 * (0.55 + 0.45 * rep), size: 20, col: rep ? C.gold : C.faint, tc: rep ? C.gold : C.dim, r: 6 });
        const kc = mixc(C.ink, KCOL[i % 5], p3);
        tile(c, xi(i), yC, 30, 40, KCT[i], { a: a0, size: 22, col: rep ? C.gold : kc, tc: rep ? C.gold : kc, glow: rep * 0.7, r: 6 });
      }
      // beat 1: distances between the repeats (start to start)
      const dist = [[0, 15, 'fifteen'], [15, 40, 'twenty-five']];
      dist.forEach(([s, e, w]) => {
        const q = S.pw(1, w, 0.6) * (1 - p3);
        if (q <= 0) return;
        const xa = xi(s) - 12, xb = xi(e) - 12, yb = yC + 48;
        E.arrow(c, [[xa, yC + 26], [xa, yb], [lerp(xa, xb, ease.out(clamp(q * 1.4))), yb]], 1, { col: C.gold, lw: 2.5, head: 0, a: clamp(q * 3) });
        E.arrow(c, [[xb, yb], [xb, yC + 26]], clamp(q * 1.4 - 0.9) * 10, { col: C.gold, lw: 2.5, head: 0 });
        E.txt(c, (e - s) + ' apart', (xa + xb) / 2, yb + 24, { size: 22, w: 800, al: 'center', col: C.gold, a: q });
      });
      // beat 2: the common factor
      const pg = S.p(2, 0.6) * (1 - S.p(3, 0.4));
      if (pg > 0) {
        E.panel(c, 360, 500, 1200, 250, { tint: C.gold, glow: C.gold, glowA: 0.4, a: pg, r: 24 });
        E.rich(c, [['15 = 3 × ', C.ink, 700], ['5', C.gold, 800], ['        25 = ', C.ink, 700], ['5', C.gold, 800], [' × 5', C.ink, 700]], 960, 566, { size: 44, al: 'center', a: pg });
        const pf = S.pw(2, 'common factor', 0.5);
        E.txt(c, 'common factor 5  →  the key has 5 letters', 960, 646, { size: 34, w: 800, al: 'center', col: C.gold, a: pg * pf, glow: 12 });
        E.chip(c, 960, 712, 'the Kasiski method (1863)', { col: C.gold, size: 20, hollow: true, a: pg * S.pw(2, 'Kasiski method', 0.5) });
      }
      // beat 3: five columns, each a Caesar cipher
      const px = 150, pw = 300, gap = 30, py = 470, ph = 300;
      const pbreak = S.pw(4, 'frequency analysis', 0.6);
      for (let j = 0; j < 5; j++) {
        const pj = clamp((t - S.b(3) - 0.3 - j * 0.25) / 0.5);
        if (pj <= 0) continue;
        const x = px + j * (pw + gap);
        const kc = KCOL[j];
        const col = [];
        for (let i = j; i < n; i += 5) col.push(KCT[i]);
        E.panel(c, x, py, pw, ph, { tint: kc, a: pj, r: 18 });
        E.txt(c, 'COLUMN ' + (j + 1), x + 24, py + 34, { size: 18, w: 800, col: kc, ls: 2, a: pj });
        E.txt(c, col.join(' '), x + 24, py + 84, { size: 23, w: 700, mono: true, a: pj });
        E.txt(c, 'one Caesar shift', x + 24, py + 126, { size: 19, w: 600, col: C.dim, a: pj * S.pw(3, 'one key letter', 0.5) });
        if (pbreak > 0) {
          for (let b = 0; b < 8; b++) {
            const h = (8 + 50 * rnd(b + j * 9, 4)) * pbreak;
            const hot = b === (j * 3 + 2) % 8;
            c.save(); c.globalAlpha = pj * pbreak;
            c.fillStyle = rgba(hot ? C.gold : kc, hot ? 0.9 : 0.35);
            E.rr(c, x + 24 + b * 32, py + 228 - h - (hot ? 26 : 0), 22, h + (hot ? 26 : 0), 4); c.fill(); c.restore();
          }
          const pkey = clamp((t - S.w(4, 'lemon') + 0.4 - j * 0.2) / 0.5);
          E.txt(c, 'key letter:', x + 24, py + 264, { size: 20, w: 600, col: C.dim, a: pj * pkey });
          E.txt(c, VK[j], x + 170, py + 264, { size: 36, w: 800, mono: true, col: kc, a: pj * pkey, glow: 14 });
        }
      }
      E.txt(c, 'a real message gives each column hundreds of letters: plenty for counting', 960, py + ph + 30, { size: 20, w: 600, al: 'center', col: C.dim, a: S.pw(4, 'frequency analysis', 0.6, 0.8) * (1 - S.p(5, 0.3)) });
      lesson(c, 330, 812, 1260, 'LESSON 3', 'a repeating key leaks: never reuse key material', C.gold, S.p(5, 0.7) * (1 - S.p(6, 0.4)));
      bridge(c, S, 6, 'next: make the key repeat far less often →', C.gold);
    },
  };

  // ================================================================ XOR
  function bitRow(c, x, y, v, o) {
    const s = bin8(v);
    for (let i = 0; i < 8; i++) {
      const on = s[i] === '1';
      const a = o.a * (o.reveal == null ? 1 : clamp(o.reveal * 8 - i));
      tile(c, x + i * 70, y, 58, 64, s[i], { a, size: 32, col: on ? o.col : C.faint, tc: on ? o.col : C.dim, glow: on && o.glow ? 0.4 : 0 });
    }
  }
  SC.xor = {
    head: '{XOR}: 1 if the bits differ',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      // truth table
      const tx = 130, ty = 250;
      E.panel(c, tx, ty, 420, 420, { tint: C.violet, a: a0 });
      E.txt(c, 'a  ⊕  b  =', tx + 50, ty + 60, { size: 24, w: 700, col: C.dim, mono: true, a: a0 });
      [[0, 0], [0, 1], [1, 0], [1, 1]].forEach(([p, q], i) => {
        const pr = clamp((t - S.w(0, 'one if') - i * 0.25 + 0.4) / 0.4);
        const r = p ^ q;
        const y = ty + 130 + i * 72;
        E.txt(c, `${p}  ⊕  ${q}  =  `, tx + 50, y, { size: 32, w: 700, mono: true, a: a0 });
        E.txt(c, String(r), tx + 300, y, { size: 36, w: 800, mono: true, col: r ? C.violet : C.dim, a: pr, glow: r ? 14 : 0 });
      });
      E.txt(c, 'Java:  a ^ b', tx + 50, ty + 450, { size: 22, w: 700, mono: true, col: C.violet, a: a0 });
      // bit rows
      const bx = 900, H = 72, K = 75, X = H ^ K;
      const y1 = 300, y2 = 400, y3 = 520;
      const p1 = S.p(1, 0.6);
      E.txt(c, "'H'", bx - 40, y1, { size: 28, w: 700, al: 'right', mono: true, a: p1 });
      E.txt(c, '72', bx - 120, y1, { size: 20, w: 600, al: 'right', col: C.faint, mono: true, a: p1 });
      bitRow(c, bx, y1, H, { a: p1, col: C.ink });
      const pk = S.pw(1, 'key byte K', 0.5);
      E.txt(c, "⊕ 'K'", bx - 40, y2, { size: 28, w: 700, al: 'right', mono: true, col: C.gold, a: pk });
      E.txt(c, '75', bx - 150, y2, { size: 20, w: 600, al: 'right', col: C.faint, mono: true, a: pk });
      bitRow(c, bx, y2, K, { a: pk, col: C.gold });
      const pl = S.pw(1, 'key byte K', 0.4, 0.4);
      c.save(); c.globalAlpha = pl; c.fillStyle = rgba(C.ink, 0.4); c.fillRect(bx - 30, (y2 + y3) / 2 - 8, 8 * 70 + 20, 2); c.restore();
      const pr = clamp((t - S.w(1, 'and you get') + 0.4) / 0.9);
      E.txt(c, '=', bx - 40, y3, { size: 28, w: 700, al: 'right', mono: true, col: C.violet, a: pr > 0 ? 1 : 0 });
      bitRow(c, bx, y3, X, { a: 1, col: C.violet, reveal: pr, glow: true });
      E.txt(c, '= 3', bx + 8 * 70 + 30, y3, { size: 32, w: 800, mono: true, col: C.violet, a: clamp(pr * 2 - 1), glow: 12 });
      // beat 2: XOR again with K -> H
      const p3 = S.p(2, 0.6);
      if (p3 > 0) {
        const y4 = 640, y5 = 760;
        E.txt(c, "⊕ 'K'", bx - 40, y4, { size: 28, w: 700, al: 'right', mono: true, col: C.gold, a: p3 });
        bitRow(c, bx, y4, K, { a: p3, col: C.gold });
        const pb = clamp((t - S.w(2, 'and the H') + 0.2) / 0.9);
        E.txt(c, '=', bx - 40, y5, { size: 28, w: 700, al: 'right', mono: true, col: C.mint, a: pb > 0 ? 1 : 0 });
        bitRow(c, bx, y5, H, { a: 1, col: C.mint, reveal: pb, glow: true });
        E.txt(c, "'H'", bx + 8 * 70 + 30, y5, { size: 32, w: 800, mono: true, col: C.mint, a: clamp(pb * 2 - 1), glow: 12 });
        const ps = S.pw(2, 'same operation', 0.6);
        E.chip(c, 340, 760, '(p ⊕ k) ⊕ k = p', { col: C.violet, size: 26, mono: true, a: ps, s: 0.7 + 0.3 * ps });
        E.txt(c, 'encrypt = decrypt', 340, 820, { size: 22, w: 700, al: 'center', col: C.dim, a: ps });
      }
    },
  };

  // ================================================================ ONE-TIME PAD
  const OTP_MSG = 'HELLO';
  const PAD = [0x5f, 0xc2, 0x18, 0xa7, 0x3d];
  const OTP_CT = OTP_MSG.split('').map((ch, i) => ch.charCodeAt(0) ^ PAD[i]);
  SC.otp = {
    head: 'The one-time pad: {perfect secrecy}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const x0 = 520, cw = 150, yM = 270, yK = 370, yC = 470;
      const fade1 = 1 - 0.0 * S.p(2);
      E.txt(c, 'message', x0 - 40, yM, { size: 22, w: 700, al: 'right', col: C.dim, a: a0 });
      const pk = S.pw(0, 'truly random key', 0.6);
      E.txt(c, '⊕ pad', x0 - 40, yK, { size: 22, w: 700, al: 'right', col: C.gold, a: pk });
      const pc = S.pw(0, 'truly random key', 0.6, 0.8);
      E.txt(c, '= ciphertext', x0 - 40, yC, { size: 22, w: 700, al: 'right', col: C.violet, a: pc });
      for (let i = 0; i < 5; i++) {
        const x = x0 + i * cw + cw / 2;
        tile(c, x, yM, 120, 72, OTP_MSG[i], { a: a0 * fade1, size: 36 });
        // pad bytes flicker randomly until they settle
        const settle = S.w(0, 'truly random key') + 0.4 + i * 0.15;
        const v = t < settle ? Math.floor(rnd(Math.floor(t * 18) + i * 7, 9) * 256) : PAD[i];
        tile(c, x, yK, 120, 72, hex2(v), { a: pk * fade1, size: 32, col: C.gold, tc: C.gold });
        const pci = clamp((t - S.w(0, 'truly random key') - 0.8 - i * 0.12) / 0.4);
        tile(c, x, yC, 120, 72, hex2(OTP_CT[i]), { a: pci * fade1, size: 32, col: C.violet, tc: C.violet, glow: 0.3 * pci });
      }
      // length bracket
      const pl = S.pw(0, 'as long as the message', 0.6);
      E.arrow(c, [[x0 + 5 * cw + 30, yM - 30], [x0 + 5 * cw + 40, yM - 30], [x0 + 5 * cw + 40, yK + 30], [x0 + 5 * cw + 30, yK + 30]], pl, { col: C.gold, lw: 2.5, head: 0 });
      E.txt(c, 'pad length = message length', x0 + 5 * cw + 60, (yM + yK) / 2, { size: 20, w: 700, col: C.gold, a: pl });
      // beat 1: Shannon
      const p1 = S.pw(1, 'Claude Shannon', 0.6, 0, back);
      if (p1 > 0) {
        E.chip(c, 1580, yC, 'Shannon: perfect secrecy', { col: C.violet, size: 22, a: clamp(p1), s: 0.7 + 0.3 * p1 });
        E.txt(c, 'reveals only the length', 1580, yC + 44, { size: 19, w: 600, al: 'center', col: C.dim, a: S.pw(1, 'except its length', 0.5) });
      }
      // beat 2: the same ciphertext decrypts to anything
      const p2 = S.p(2, 0.6);
      if (p2 > 0) {
        const alts = ['HELLO', 'LATER', 'NEVER'];
        E.panel(c, 150, 560, 1620, 230, { tint: C.violet, a: p2 * (1 - S.p(3, 0.5)), r: 20 });
        alts.forEach((w, j) => {
          const pj = clamp((t - S.b(2) - 0.3 - j * 0.5) / 0.5) * (1 - S.p(3, 0.5));
          const y = 610 + j * 64;
          const pad = w.split('').map((ch, i) => OTP_CT[i] ^ ch.charCodeAt(0));
          E.txt(c, OTP_CT.map(hex2).join(' '), 190, y, { size: 26, w: 700, mono: true, col: C.violet, a: pj });
          E.txt(c, '⊕', 450, y, { size: 26, w: 700, col: C.dim, a: pj });
          E.txt(c, pad.map(hex2).join(' '), 500, y, { size: 26, w: 700, mono: true, col: C.gold, a: pj });
          E.txt(c, '=', 760, y, { size: 26, w: 700, col: C.dim, a: pj });
          E.txt(c, w, 810, y, { size: 30, w: 800, mono: true, a: pj });
        });
        E.para(c, 'Every 5-letter message has a pad that produces this ciphertext, so the ciphertext alone rules nothing out.', 1100, 625, 620, { size: 24, w: 600, col: C.ink, a: p2 * (1 - S.p(3, 0.5)) });
      }
      // beat 3: the catch
      const catches = [['📏', 'key as long as the message', 'as long as the message'], ['📬', 'shared in advance', 'shared in advance'], ['1️⃣', 'used once, never twice', 'never be used twice']];
      catches.forEach((ct, i) => {
        const p = back(clamp((t - S.w(3, ct[2]) + 0.1) / 0.6));
        if (p <= 0) return;
        const x = 190 + i * 540, y = 600;
        c.save(); c.translate(x + 240, y + 90); c.scale(0.75 + 0.25 * p, 0.75 + 0.25 * p);
        E.panel(c, -240, -90, 480, 180, { tint: C.red, glow: C.red, glowA: 0.4, a: clamp(p), r: 22 });
        E.emoji(c, ct[0], 0, -30, 50, clamp(p));
        E.txt(c, ct[1], 0, 45, { size: 25, w: 700, al: 'center', a: clamp(p) });
        c.restore();
      });
    },
  };

  // ================================================================ PAD REUSE
  const P1 = 'ATTACK AT DAWN', P2 = 'RETREAT AT TEN';
  SC.reuse = {
    head: 'Reuse the pad, and {the key cancels out}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      // equations
      const lx = 160;
      E.rich(c, [['C₁ = P₁ ⊕ ', C.ink, 700], ['K', C.gold, 800]], lx, 270, { size: 40, a: a0, mono: true });
      E.rich(c, [['C₂ = P₂ ⊕ ', C.ink, 700], ['K', C.gold, 800]], lx, 340, { size: 40, a: a0, mono: true });
      const pc = S.pw(0, 'C one', 0.6);
      E.rich(c, [['C₁ ⊕ C₂ = P₁ ⊕ P₂ ', C.violet, 800]], 820, 305, { size: 44, a: pc, mono: true });
      E.arrow(c, [[640, 305], [790, 305]], pc, { col: C.violet, lw: 3, glow: 10 });
      const ps = S.pw(0, 'cancels out', 0.5);
      E.txt(c, 'K ⊕ K = 0', 1560, 305, { size: 30, w: 800, mono: true, col: C.gold, a: ps });
      // strike-through of K
      if (ps > 0) {
        c.save(); c.globalAlpha = ps; c.strokeStyle = C.red; c.lineWidth = 4;
        const kx = lx + E.measure(c, 'C₁ = P₁ ⊕ ', 40, 700, true);
        const kw = E.measure(c, 'K', 40, 800, true);
        [270, 340].forEach((y) => { c.beginPath(); c.moveTo(kx - 4, y + 18); c.lineTo(kx - 4 + (kw + 8) * ps, y + 18 - 36 * ps); c.stroke(); });
        c.restore();
      }
      // beat 1: crib dragging
      const p1 = S.p(1, 0.6);
      if (p1 > 0) {
        const cw = 92, x0 = 470, yX = 470, yG = 570, yR = 690;
        E.panel(c, 120, 410, 1680, 360, { tint: C.violet, a: p1, r: 20 });
        E.txt(c, 'C₁ ⊕ C₂', x0 - 40, yX, { size: 24, w: 700, al: 'right', mono: true, col: C.violet, a: p1 });
        E.txt(c, 'guess in P₁', x0 - 40, yG, { size: 24, w: 700, al: 'right', col: C.gold, a: S.pw(1, 'Guess a word', 0.5) });
        E.txt(c, 'P₂ appears', x0 - 40, yR, { size: 24, w: 700, al: 'right', col: C.mint, a: S.pw(1, 'matching part', 0.5) });
        const slide = 6 * (1 - ease.inOut(clamp((t - S.w(1, 'Guess a word')) / 1.2)));
        for (let i = 0; i < 14; i++) {
          const x = x0 + i * cw + cw / 2;
          const v = P1.charCodeAt(i) ^ P2.charCodeAt(i);
          tile(c, x, yX, 80, 64, hex2(v), { a: p1, size: 26, col: C.violet, tc: C.violet });
        }
        const pg = S.pw(1, 'Guess a word', 0.5);
        for (let i = 0; i < 6; i++) {
          const x = x0 + (i + slide) * cw + cw / 2;
          tile(c, x, yG, 80, 64, P1[i], { a: pg, size: 32, col: C.gold, tc: C.gold });
        }
        for (let i = 0; i < 6; i++) {
          const x = x0 + i * cw + cw / 2;
          const pr = clamp((t - S.w(1, 'matching part') - i * 0.15) / 0.4);
          tile(c, x, yR, 80, 64, P2[i], { a: pr, size: 32, col: C.mint, tc: C.mint, glow: 0.5 * pr });
        }
        E.txt(c, '“ATTACK” fits, so P₂ starts “RETREA…”', x0 + 6 * cw + 30, yR, { size: 24, w: 700, col: C.dim, a: S.pw(1, 'matching part', 0.5, 1.0) });
      }
      // beat 2: Venona
      const p2 = S.p(2, 0.7, 0, back);
      if (p2 > 0) {
        E.chip(c, 960, 840, 'Venona: reused Soviet pads, read by US codebreakers', { col: C.violet, size: 24, a: clamp(p2) * (1 - S.p(3, 0.4)), s: 0.8 + 0.2 * p2 });
      }
      bridge(c, S, 3, 'real systems: short keys, so security rests on the key alone', C.violet, 840);
    },
  };

  // ================================================================ ENIGMA: a simplified 8-letter machine
  // Made-up wiring (shown as "simplified" on screen). Checked in Python: rotor R at position B, A -> F;
  // at position C, A -> C; the machine is reciprocal and never maps a letter to itself.
  const EN = {
    rot: [[6, 1, 2, 0, 7, 4, 5, 3], [2, 0, 7, 6, 3, 1, 4, 5], [2, 5, 0, 7, 3, 6, 1, 4]], // L, M, R
    ref: [6, 5, 7, 4, 3, 1, 0, 2],
    plug: [3, 5, 2, 0, 4, 1, 6, 7], // A<->D, B<->F
  };
  const m8 = (v) => ((v % 8) + 8) % 8;
  const enF = (P, x, o) => m8(P[m8(x + o)] - o);
  const enB = (P, x, o) => m8(P.indexOf(m8(x + o)) - o);
  // rows the current passes: key, after plug, after R, M, L, after reflector, after L, M, R (back), lamp
  function enRows(key, ro) {
    const offs = [0, 0, ro];
    let x = EN.plug[key];
    const r = [key, x];
    for (const i of [2, 1, 0]) { x = enF(EN.rot[i], x, offs[i]); r.push(x); }
    x = EN.ref[x]; r.push(x);
    for (const i of [0, 1, 2]) { x = enB(EN.rot[i], x, offs[i]); r.push(x); }
    r.push(EN.plug[x]);
    return r;
  }
  const EG = { y0: 362, dy: 56, xRef: 280, xL: [400, 560], xM: [680, 840], xR: [960, 1120], xP: [1240, 1380], xK: 1500 };
  const ey = (i) => EG.y0 + i * EG.dy;
  const refPairs = [[3, 4], [1, 5], [2, 7], [0, 6]]; // nested by span; loop depth by index
  const refX = (row) => 262 - 24 * refPairs.findIndex((p) => p.includes(row));
  // the path as 4 polylines: plugboard in, rotors in, reflector + rotors back, plugboard out to the lamp
  function enSegs(key, ro) {
    const r = enRows(key, ro);
    const A = [[EG.xK - 28, ey(r[0])], [EG.xP[1], ey(r[0])], [EG.xP[0], ey(r[1])], [EG.xR[1], ey(r[1])]];
    const B = [[EG.xR[1], ey(r[1])], [EG.xR[0], ey(r[2])], [EG.xM[1], ey(r[2])], [EG.xM[0], ey(r[3])], [EG.xL[1], ey(r[3])], [EG.xL[0], ey(r[4])], [EG.xRef, ey(r[4])]];
    const xl = refX(r[4]);
    const Cs = [[EG.xRef, ey(r[4])], [xl, ey(r[4])], [xl, ey(r[5])], [EG.xRef, ey(r[5])], [EG.xL[0], ey(r[5])], [EG.xL[1], ey(r[6])], [EG.xM[0], ey(r[6])], [EG.xM[1], ey(r[7])], [EG.xR[0], ey(r[7])], [EG.xR[1], ey(r[8])]];
    const D = [[EG.xR[1], ey(r[8])], [EG.xP[0], ey(r[8])], [EG.xP[1], ey(r[9])], [EG.xK - 28, ey(r[9])]];
    return { r, segs: [A, B, Cs, D] };
  }
  // draw a path: progress per segment, forward cyan, return gold; a dot at the moving front
  function enPath(c, segs, ps, a, cols) {
    const cf = (cols && cols[0]) || C.cyan, cb = (cols && cols[1]) || C.gold;
    segs.forEach((s, i) => {
      const p = ps[i];
      if (p <= 0) return;
      E.arrow(c, s, p, { col: i < 2 ? cf : cb, lw: 5, head: 0, a, glow: 10 });
      if (p < 1) { const q = E.pointAt(s, p); E.dot(c, q[0], q[1], 9, C.ink, a, 14); }
    });
  }
  // the whole machine. st: { a, ro (continuous R position), hlPlug, hlRot, hlRef, key, keyA, lamp, lampA }
  function enMachine(c, S, st) {
    const a = st.a;
    if (a <= 0) return;
    const rowsY = [...Array(8).keys()].map(ey);
    const top = EG.y0 - 40, bot = ey(7) + 40;
    const lab = (s, x, col) => E.txt(c, s, x, 246, { size: 18, w: 800, al: 'center', col, ls: 2, a });
    // reflector
    E.panel(c, 150, top, 150, bot - top, { tint: C.violet, glow: C.violet, glowA: 0.6 * (st.hlRef || 0), a, r: 16 });
    lab('REFLECTOR', 225, C.violet);
    refPairs.forEach(([p, q], k) => {
      const xl = 262 - 24 * k;
      E.arrow(c, [[EG.xRef, ey(p)], [xl, ey(p)], [xl, ey(q)], [EG.xRef, ey(q)]], 1, { col: rgba(C.violet, 0.45 + 0.4 * (st.hlRef || 0)), lw: 2, head: 0, a });
    });
    // rotors L, M, R
    const names = ['L', 'M', 'R'], xs = [EG.xL, EG.xM, EG.xR];
    for (let i = 0; i < 3; i++) {
      const [xa, xb] = xs[i];
      E.panel(c, xa - 22, top, xb - xa + 44, bot - top, { tint: C.blue, glow: C.blue, glowA: 0.6 * (st.hlRot || 0), a, r: 16 });
      lab(i === 2 ? 'R (right)' : i === 1 ? 'M (middle)' : 'L (left)', (xa + xb) / 2, C.blue);
      const ro = i === 2 ? st.ro : 0;
      const o0 = Math.floor(ro + 1e-6), f = ro - o0;
      [[o0, 1 - f], [o0 + 1, f]].forEach(([o, w]) => {
        if (w <= 0.01) return;
        for (let x = 0; x < 8; x++) {
          const y2 = ey(enF(EN.rot[i], x, o));
          c.save(); c.globalAlpha = a * w;
          E.arrow(c, [[xb, ey(x)], [xa, y2]], 1, { col: rgba(C.blue, 0.5), lw: 2, head: 0 });
          c.restore();
        }
      });
      // window letter
      const wl = AZ[m8(Math.round(ro))];
      tile(c, (xa + xb) / 2, 296, 44, 40, wl, { a, size: 24, col: i === 2 ? C.gold : C.blue, tc: i === 2 ? C.gold : C.ink, glow: i === 2 ? (st.stepGlow || 0) : 0 });
    }
    // plugboard
    E.panel(c, EG.xP[0] - 22, top, EG.xP[1] - EG.xP[0] + 44, bot - top, { tint: C.mint, a, r: 16 });
    lab('PLUGBOARD', (EG.xP[0] + EG.xP[1]) / 2, C.mint);
    for (let x = 0; x < 8; x++) {
      const sw = EN.plug[x] !== x;
      E.arrow(c, [[EG.xP[1], ey(x)], [EG.xP[0], ey(EN.plug[x])]], 1, { col: rgba(C.mint, sw ? 0.5 + 0.5 * (st.hlPlug || 0) : 0.4), lw: sw ? 2 + 2 * (st.hlPlug || 0) : 2, head: 0, a });
    }
    // connectors and contacts
    const links = [[EG.xRef, EG.xL[0]], [EG.xL[1], EG.xM[0]], [EG.xM[1], EG.xR[0]], [EG.xR[1], EG.xP[0]], [EG.xP[1], EG.xK - 28]];
    rowsY.forEach((y) => {
      links.forEach(([x1, x2]) => E.arrow(c, [[x1, y], [x2, y]], 1, { col: rgba(C.ink, 0.12), lw: 2, head: 0, a }));
      [EG.xRef, ...EG.xL, ...EG.xM, ...EG.xR, ...EG.xP].forEach((x) => E.dot(c, x, y, 4, C.dim, a));
    });
    // keys and lamps
    lab('KEYS / LAMPS', EG.xK + 10, C.ink);
    for (let x = 0; x < 8; x++) {
      const k = st.key === x ? (st.keyA || 0) : 0, l = st.lamp === x ? (st.lampA || 0) : 0;
      const col = l ? C.gold : k ? C.cyan : C.ink;
      tile(c, EG.xK, ey(x), 56, 46, AZ[x], { a, size: 26, col, tc: l || k ? col : C.ink, glow: Math.max(k, l), fill: l ? rgba(C.gold, 0.35 * l) : null });
    }
  }
  // info chips on the right (x 1580..1820)
  function enInfo(c, y, text, col, a) {
    if (a <= 0) return;
    E.panel(c, 1580, y - 30, 240, 60, { tint: col, glow: col, glowA: 0.4 * a, a, r: 14 });
    E.txt(c, text, 1700, y, { size: 23, w: 800, al: 'center', col, a });
  }
  function enNote(c, text, a) {
    if (a <= 0) return;
    E.txt(c, text, 960, 852, { size: 20, w: 600, al: 'center', col: C.dim, a });
  }
  const EP1 = enSegs(0, 1), EP2 = enSegs(0, 2), EP2r = enSegs(2, 2);

  SC.enigmaPath = {
    head: 'Inside Enigma: one key press, {one path}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.8);
      const tp = S.w(1, 'Press A');
      const step = ease.inOut(clamp((t - tp) / 0.5));
      const sp = [S.pw(1, 'plugboard', 1.4, 0, ease.lin), S.pw(2, 'three rotors', 2.4, 0, ease.lin), S.pw(3, 'reflector', 3.2, 0, ease.lin), S.pw(4, 'plugboard again', 1.2, 0, ease.lin)];
      const lampA = S.pw(4, 'lamp lights', 0.4);
      enMachine(c, S, {
        a: a0, ro: step, stepGlow: Math.sin(Math.PI * step) * 0.8,
        hlPlug: S.pw(1, 'swaps pairs', 0.5) * (1 - S.p(2, 0.6)), hlRot: S.pw(2, 'fixed internal wiring', 0.5) * (1 - S.p(3, 0.6)), hlRef: S.pw(3, 'reflector', 0.5) * (1 - S.p(4, 0.6)),
        key: 0, keyA: S.pw(1, 'Press A', 0.3), lamp: EP1.r[9], lampA,
      });
      enPath(c, EP1.segs, sp, a0);
      enInfo(c, 380, 'press A', C.cyan, S.pw(1, 'Press A', 0.4));
      enInfo(c, 460, 'A ↔ D swapped', C.mint, S.pw(1, 'A and D', 0.4));
      enInfo(c, 540, 'sent back', C.violet, S.pw(3, 'sends the current back', 0.4));
      enInfo(c, 640, 'A → F', C.gold, lampA);
      enNote(c, 'simplified: 8 letters (real: 26), made-up wiring, 2 plugboard pairs (real: usually 10)', S.at(1.0, 0.6));
    },
  };

  SC.enigmaStep = {
    head: 'The right rotor {steps}: same key, new letter',
    draw(c, S) {
      const t = S.t;
      const ts = S.w(0, 'turns the right rotor');
      const step = ease.inOut(clamp((t - ts) / 0.6));
      const old = 1 - clamp((t - ts) / 0.4);
      const p2 = S.pw(0, 'Press A again', 1.4, 0, ease.lin);
      const sp2 = [clamp(p2 * 4), clamp(p2 * 4 - 1), clamp(p2 * 4 - 2), clamp(p2 * 4 - 3)];
      const lamp2 = clamp((t - Math.max(S.w(0, 'now A becomes C'), S.w(0, 'Press A again') + 1.4)) / 0.4);
      // beat 3: same settings, press C -> lamp A (the same path, run backwards)
      const tr = S.w(3, 'typing C');
      const pr = clamp((t - tr) / 2.0);
      const back3 = pr > 0;
      const lampR = S.pw(3, 'lights A', 0.4);
      const hl4 = S.p(4, 0.6);
      enMachine(c, S, {
        a: 1, ro: 1 + step, stepGlow: Math.sin(Math.PI * step) * 0.8,
        key: back3 ? 2 : 0, keyA: back3 ? 1 : Math.max(old, S.pw(0, 'Press A again', 0.3)),
        lamp: back3 ? 0 : (old > 0 ? EP1.r[9] : EP2.r[9]), lampA: back3 ? lampR : Math.max(old, lamp2),
        hlRef: hl4,
      });
      if (old > 0) enPath(c, EP1.segs, [1, 1, 1, 1], old);
      if (!back3) enPath(c, EP2.segs, sp2, 1);
      else enPath(c, EP2r.segs, [clamp(pr * 4), clamp(pr * 4 - 1), clamp(pr * 4 - 2), clamp(pr * 4 - 3)], 1, [C.mint, C.mint]);
      enInfo(c, 380, '1st press: A → F', C.dim, 1 - 0.6 * S.p(3, 0.5));
      enInfo(c, 460, '2nd press: A → C', C.gold, lamp2 * (1 - 0.6 * S.p(3, 0.5)));
      enInfo(c, 560, 'same settings: C → A', C.mint, lampR);
      if (hl4 > 0) {
        enInfo(c, 660, 'never A → A', C.red, hl4);
        E.txt(c, 'in on one wire,', 1700, 722, { size: 19, w: 600, al: 'center', col: C.dim, a: S.pw(4, 'never comes back', 0.5) });
        E.txt(c, 'out on another', 1700, 748, { size: 19, w: 600, al: 'center', col: C.dim, a: S.pw(4, 'went in on', 0.5) });
      }
      // beat 1: the real machine's odometer
      const po = S.p(1, 0.5) * (1 - S.p(2, 0.4));
      if (po > 0) {
        const k = Math.max(0, Math.floor((t - S.b(1) - 0.6) * 11));
        const win = [AZ[Math.floor(k / 676) % 26], AZ[Math.floor(k / 26) % 26], AZ[k % 26]];
        E.txt(c, 'real machine:', 420, 852, { size: 20, w: 700, al: 'right', col: C.dim, a: po });
        win.forEach((ch, i) => tile(c, 460 + i * 50, 852, 42, 40, ch, { a: po, size: 22, col: i === 2 ? C.gold : C.blue, tc: i === 2 ? C.gold : C.ink }));
        E.txt(c, 'like an odometer: pattern repeats after 26 × 25 × 26 = 16,900 letters', 620, 852, { size: 22, w: 600, col: C.ink, a: po * S.pw(1, 'repeats', 0.5) });
      }
      // beat 2: the key
      const pk = S.p(2, 0.5) * (1 - S.p(3, 0.4));
      if (pk > 0) {
        E.rich(c, [['key = ', C.dim, 700], ['60', C.gold, 800], [' rotor orders  ×  ', C.ink, 600], ['26³', C.gold, 800], [' start positions  ×  ', C.ink, 600], ['1.5 × 10¹⁴', C.gold, 800], [' plugboard wirings  ≈  ', C.ink, 600], ['1.6 × 10²⁰', C.gold, 800]], 960, 852, { size: 22, al: 'center', a: pk });
      }
      enNote(c, 'with the same settings, encrypting the ciphertext gives back the plaintext', S.p(3, 0.5) * (1 - S.p(4, 0.4)));
      enNote(c, 'the reflector always returns the current on a different wire, so no letter maps to itself', hl4);
    },
  };

  // ================================================================ ENIGMA: how it was broken
  // Real Enigma I (rotors I-II-III, reflector B, start AXK, rings A, no plugboard) encrypts
  // HEUTEWETTERKLAR ("today weather clear") as WOBKTLUPEMEZSRP; checked in Python against the BDZGO test vector.
  const ECT = 'WOBKTLUPEMEZSRP', EPT = 'HEUTEWETTERKLAR', CRIB = 'WETTER';
  const cribHits = (o) => [...CRIB].map((ch, i) => (ECT[o + i] === ch ? i : -1)).filter((i) => i >= 0);
  SC.enigma = {
    head: 'How Enigma was {broken}',
    draw(c, S) {
      const t = S.t;
      const items = [
        ['🇵🇱', 'Polish mathematicians', 'Marian Rejewski and colleagues, 1930s', 'Polish mathematicians', 130],
        ['🏰', 'Bletchley Park', "Alan Turing's bombe tested rotor settings", 'Bletchley Park', 980],
      ];
      items.forEach((it) => {
        const p = back(clamp((t - S.w(it[3] === 'Bletchley Park' ? 1 : 0, it[3]) + 0.1) / 0.6));
        if (p <= 0) return;
        const x = it[4], y = 230;
        E.panel(c, x, y, 810, 120, { tint: C.blue, glow: C.blue, glowA: 0.5, a: clamp(p), r: 20 });
        E.emoji(c, it[0], x + 60, y + 60, 46, clamp(p));
        E.txt(c, it[1], x + 112, y + 42, { size: 28, w: 800, a: clamp(p) });
        E.txt(c, it[2], x + 112, y + 84, { size: 21, w: 600, col: C.dim, a: clamp(p) });
      });
      // beats 2-3: sliding the crib along the ciphertext
      const x0 = 400, cw = 74, yC = 470, yK = 548;
      const xi = (i) => x0 + i * cw + cw / 2;
      const pc = S.pw(2, 'crib', 0.6);
      const pm = S.at(0.6, 0.8);
      E.txt(c, 'intercepted', x0 - 30, yC, { size: 22, w: 700, al: 'right', col: C.gold, a: pm });
      for (let i = 0; i < ECT.length && pc <= 0; i++) tile(c, xi(i), yC, 60, 56, ECT[i], { a: pm, size: 30, col: C.gold, tc: C.gold });
      // beat 1: the bombe, many rotor sets spinning through settings
      const pb = S.pw(1, 'bombe', 0.6) * (1 - pc);
      if (pb > 0) {
        for (let k = 0; k < 18; k++) {
          const gx = 560 + (k % 9) * 100, gy = 600 + Math.floor(k / 9) * 100;
          E.gear(c, gx, gy, 34, (t * (1.5 + 0.4 * (k % 3))) * (k % 2 ? 1 : -1), C.blue, pb * 0.8);
        }
        E.txt(c, 'a bombe: dozens of Enigma rotor sets spinning through settings', 960, 772, { size: 21, w: 600, al: 'center', col: C.dim, a: pb });
      }
      if (pc > 0) {
        E.txt(c, 'crib', x0 - 30, yK, { size: 22, w: 700, al: 'right', col: C.cyan, a: pc });
        const tsl = S.w(2, "can't sit") - 0.2;
        const sl = clamp((t - tsl) / 0.75, 0, 9.999);
        const o = Math.floor(sl);
        const started = t >= tsl;
        const settle = S.pw(3, 'contradicted', 0.8);
        const ox = started ? lerp(o + ease.inOut(clamp((sl - o - 0.7) / 0.3)), 5, settle) : 0;
        const hits = started && settle <= 0 ? cribHits(o) : [];
        const showPlain = S.pw(3, 'contradicted', 0.6, 0.8);
        for (let i = 0; i < ECT.length; i++) {
          const hit = hits.some((h) => o + h === i);
          tile(c, xi(i), yC, 60, 56, ECT[i], { a: pc, size: 30, col: hit ? C.red : C.gold, tc: hit ? C.red : C.gold, glow: hit ? 0.8 : 0 });
          if (showPlain > 0) E.txt(c, EPT[i], xi(i), yC - 52, { size: 20, w: 700, mono: true, al: 'center', col: i >= 5 && i < 11 ? C.mint : C.faint, a: showPlain });
        }
        for (let i = 0; i < CRIB.length; i++) {
          const hit = hits.includes(i);
          const good = settle > 0.5;
          tile(c, xi(i + ox), yK, 60, 56, CRIB[i], { a: pc, size: 30, col: hit ? C.red : good ? C.mint : C.cyan, tc: hit ? C.red : good ? C.mint : C.cyan, glow: hit ? 0.8 : 0 });
        }
        // results per position
        for (let k = 0; k < 10; k++) {
          const done = started && (sl >= k + 0.6 || settle > 0);
          const x = xi(k), y = 650;
          E.txt(c, String(k + 1), x, y - 30, { size: 16, w: 700, al: 'center', col: C.faint, a: pc });
          if (!done) continue;
          if (cribHits(k).length) E.cross(c, x, y + 6, 22, C.red, 1, pc);
          else E.check(c, x, y + 6, 26, C.mint, 1, pc);
        }
        E.txt(c, 'position', x0 - 30, 620, { size: 18, w: 700, al: 'right', col: C.faint, a: pc });
        E.txt(c, '8 of 10 positions ruled out by the flaw; the bombe tests settings for the rest', 960, 724, { size: 22, w: 600, al: 'center', col: C.ink, a: S.pw(3, 'ruled out', 0.5) });
        E.txt(c, 'real Enigma I, rotors I-II-III, start AXK, no plugboard: HEUTE WETTER KLAR = "today weather clear"', 960, 762, { size: 17, w: 600, al: 'center', col: C.faint, a: showPlain });
      }
      lesson(c, 330, 810, 1260, 'LESSON 4', 'complexity is not security', C.blue, S.p(4, 0.7) * (1 - S.p(5, 0.4)));
      bridge(c, S, 5, 'even 10²⁰ keys fell: can any cipher be perfect?', C.blue);
    },
  };

  // ================================================================ KERCKHOFFS
  SC.kerckhoffs = {
    head: "Kerckhoffs's principle: only the {key} is secret",
    draw(c, S) {
      const t = S.t;
      const p0 = S.p(0, 0.7, 0, back);
      E.panel(c, 130, 240, 500, 200, { tint: C.blue, glow: C.blue, glowA: 0.5, a: clamp(p0), r: 22 });
      E.emoji(c, '🎩', 210, 340, 70, clamp(p0));
      E.txt(c, 'Auguste Kerckhoffs', 270, 315, { size: 30, w: 800, a: clamp(p0) });
      E.txt(c, '1883, military ciphers', 270, 360, { size: 21, w: 600, col: C.dim, a: clamp(p0) });
      // beat 1: the rule
      const p1 = S.p(1, 0.7);
      if (p1 > 0) {
        E.panel(c, 700, 240, 1100, 200, { tint: C.blue, a: p1, r: 22 });
        E.para(c, '“A system must stay secure even if the enemy knows everything about it, except the key.”', 740, 300, 1020, { size: 32, w: 700, a: p1 });
      }
      // the lock: algorithm public, key secret
      const pa = S.pw(1, 'knows everything', 0.6);
      E.panel(c, 130, 490, 760, 300, { tint: C.mint, a: pa, r: 22 });
      E.emoji(c, '📖', 230, 590, 70, pa);
      E.txt(c, 'THE ALGORITHM', 300, 560, { size: 20, w: 800, col: C.mint, ls: 3, a: pa });
      E.txt(c, 'public: published, studied', 300, 605, { size: 24, w: 700, a: pa });
      const pk = S.pw(1, 'except the key', 0.6);
      E.emoji(c, '🔑', 230, 710, 66, pk);
      E.txt(c, 'THE KEY', 300, 690, { size: 20, w: 800, col: C.gold, ls: 3, a: pk });
      E.txt(c, 'secret: the only secret', 300, 735, { size: 24, w: 700, a: pk });
      // beat 2: public vs secret algorithms
      const p2 = S.pw(2, 'public, well-studied', 0.6);
      const p3 = S.pw(2, 'secret algorithm', 0.6);
      E.panel(c, 950, 490, 400, 300, { tint: C.mint, glow: C.mint, glowA: 0.5 * p2, a: p2, r: 22 });
      E.check(c, 1010, 545, 34, C.mint, p2, p2);
      E.txt(c, 'public algorithm', 1050, 545, { size: 26, w: 800, col: C.mint, a: p2 });
      E.para(c, 'many experts attack it for years; leaked designs change nothing', 985, 610, 340, { size: 21, w: 600, col: C.dim, a: p2 });
      E.panel(c, 1400, 490, 400, 300, { tint: C.red, glow: C.red, glowA: 0.5 * p3, a: p3, r: 22 });
      E.cross(c, 1460, 545, 30, C.red, p3, p3);
      E.txt(c, 'secret algorithm', 1500, 545, { size: 26, w: 800, col: C.red, a: p3 });
      E.para(c, 'hides its flaws until someone reverse-engineers it; can’t be changed like a key', 1435, 610, 340, { size: 21, w: 600, col: C.dim, a: p3 });
    },
  };

  // ================================================================ WHERE YOU'LL MEET IT
  SC.meet = {
    head: "Base64 and XOR {aren't} encryption",
    draw(c, S) {
      const t = S.t;
      const p0 = S.p(0, 0.7);
      E.codeCard(c, [
        'String stored = Base64.getEncoder()',
        '    .encodeToString(apiKey.getBytes(UTF_8));',
        '// anyone who reads the config can run:',
        'String leaked = new String(',
        '    Base64.getDecoder().decode(stored), UTF_8);',
      ], 110, 230, 860, { a: p0, size: 21, title: '"encrypted" API key', col: C.mint, glow: true, hl: { 3: C.red, 4: C.red }, hlW: 820 });
      const p1 = S.pw(1, 'anyone can decode', 0.6);
      if (S.p(1, 0.6) > 0) {
        const pa = S.p(1, 0.6);
        E.chip(c, 290, 570, 'aHVudGVyMg==', { col: C.mint, size: 28, mono: true, a: pa });
        E.arrow(c, [[420, 570], [560, 570]], p1, { col: C.red, lw: 3, glow: 8 });
        E.txt(c, 'decode, no key', 490, 535, { size: 18, w: 700, al: 'center', col: C.red, a: p1 });
        E.chip(c, 680, 570, 'hunter2', { col: C.red, size: 28, mono: true, a: p1 });
        E.txt(c, 'an encoding: reversible by design', 540, 630, { size: 21, w: 600, al: 'center', col: C.dim, a: pa });
      }
      // beat 2: XOR with a fixed key
      const p2 = S.p(2, 0.7);
      E.codeCard(c, [
        'static final byte[] KEY = "s3cr3t".getBytes(UTF_8);',
        'for (int i = 0; i < data.length; i++)',
        '    out[i] = (byte) (data[i] ^ KEY[i % KEY.length]);',
      ], 1010, 230, 810, { a: p2, size: 20, title: '"obfuscation"', col: C.gold, glow: true, hl: { 2: C.gold }, hlW: 770 });
      if (p2 > 0) {
        E.txt(c, 'i % KEY.length: the key repeats every 6 bytes', 1030, 470, { size: 21, w: 700, col: C.gold, a: p2 });
        E.txt(c, '= Vigenère in bytes, broken column by column', 1030, 510, { size: 21, w: 600, col: C.dim, a: S.pw(2, 'breaks the same way', 0.5) });
        E.txt(c, 'and the key sits in the source code', 1030, 550, { size: 21, w: 600, col: C.dim, a: S.pw(2, 'breaks the same way', 0.5, 0.6) });
      }
      // beat 3: the obfuscation family
      const fam = [['ROT13', 'ROT13'], ['home-made ciphers', 'home-made'], ['hard-coded keys', 'hard-coded']];
      fam.forEach((f, i) => {
        const p = back(clamp((t - S.w(3, f[1]) + 0.1) / 0.5));
        E.chip(c, 400 + i * 380, 730, f[0], { col: C.red, size: 26, hollow: true, a: clamp(p), s: 0.7 + 0.3 * p });
      });
      const pf = S.pw(3, 'obfuscation, not security', 0.6);
      E.txt(c, 'obfuscation ≠ security', 1560, 730, { size: 34, w: 800, al: 'center', col: C.mint, a: pf, glow: 16 });
      E.txt(c, 'Real ciphers: public algorithm, secret key', E.W / 2, 830, { size: 24, w: 600, al: 'center', col: C.dim, a: pf });
    },
  };

  // ================================================================ RECAP + FINALE
  SC.recap = {
    head: 'Four lessons and {one principle}',
    draw(c, S) {
      const t = S.t;
      const tFin = S.b(3) - 0.1;
      const fin = ease.inOut(clamp((t - tFin) / 1.0));
      const a0 = 1 - fin;
      const L = [
        ['1', 'Huge key space', 'Caesar fell to 25 tries', C.orange, 'key space huge'],
        ['2', 'Hide the patterns', 'frequency analysis', C.gold, 'hide the patterns'],
        ['3', 'Never reuse key material', 'Vigenère, reused pads', C.pink, 'never reuse', 'repeats → key length', 'give away'],
        ['4', "Complexity isn't security", 'Enigma', C.blue, "don't trust complexity", 'reflector: never A → A', 'no letter ever'],
      ];
      L.forEach((l, i) => {
        const p = back(clamp((t - S.w(0, l[4]) + 0.1) / 0.6));
        if (p <= 0) return;
        const x = 120 + i * 430, y = 250;
        c.save(); c.translate(x + 200, y + 130); c.scale(0.75 + 0.25 * p, 0.75 + 0.25 * p);
        const pm = l[5] ? S.pw(1, l[6], 0.6) : 0;
        E.panel(c, -200, -130, 400, 260, { tint: l[3], glow: l[3], glowA: 0.6 + 0.6 * pm, a: clamp(p) * a0, r: 24 });
        E.txt(c, l[0], -160, -70, { size: 54, w: 800, col: l[3], a: clamp(p) * a0, glow: 14 });
        E.para(c, l[1], -160, 10, 330, { size: 30, w: 800, a: clamp(p) * a0 });
        E.txt(c, l[2], -160, 95, { size: 20, w: 600, col: C.dim, a: clamp(p) * a0 });
        c.restore();
        if (pm > 0) E.chip(c, x + 200, y + 310, l[5], { col: l[3], size: 22, a: pm * a0, s: 0.8 + 0.2 * pm });
      });
      const pk = S.p(2, 0.6, 0, back);
      if (pk > 0) {
        E.panel(c, 460, 650, 1000, 130, { tint: C.mint, glow: C.mint, glowA: 0.6, a: clamp(pk) * a0, r: 30 });
        E.emoji(c, '🔑', 540, 715, 56, clamp(pk) * a0);
        E.txt(c, 'Kerckhoffs: the algorithm is public, only the key is secret', 600, 715, { size: 30, w: 700, a: clamp(pk) * a0 });
      }
      if (fin > 0) {
        const tt = t - tFin;
        for (let i = 0; i < 120; i++) {
          const ang = rnd(i, 21) * Math.PI * 2;
          const r0 = 700 + rnd(i, 22) * 500;
          const q = ease.out(clamp((tt - rnd(i, 23) * 0.6) / 1.6));
          const r = lerp(r0, 140 + rnd(i, 24) * 340, q);
          const x = E.W / 2 + Math.cos(ang + tt * 0.15) * r * 1.4, y = 480 + Math.sin(ang + tt * 0.15) * r * 0.55;
          E.txt(c, AZ[Math.floor(rnd(i, 27) * 26)], x, y, { size: 16 + rnd(i, 25) * 14, w: 700, mono: true, al: 'center', col: PAL[i % 6], a: fin * (0.12 + 0.25 * rnd(i, 26)) });
        }
        const pt = back(clamp((tt - 0.1) / 0.9));
        c.save(); c.translate(E.W / 2, 450); c.scale(0.85 + 0.15 * pt, 0.85 + 0.15 * pt);
        E.txt(c, "That's classical cryptography.", 0, 0, { size: 96, w: 800, al: 'center', grad: [C.cyan, C.violet, C.pink, C.orange], a: clamp(pt), glow: 30, glowCol: rgba(C.violet, 0.7) });
        c.restore();
        const recap = ['Caesar', 'substitution', 'frequency analysis', 'Vigenère + Kasiski', 'Enigma rotors', 'XOR', 'one-time pad', 'Kerckhoffs'];
        recap.forEach((r, i) => {
          const p = back(clamp((tt - 0.8 - i * 0.09) / 0.5));
          const row = i < 4 ? 0 : 1, k = i % 4;
          E.chip(c, E.W / 2 + (k - 1.5) * 300, 600 + row * 70, r, { col: PAL[i % 6], size: 22, a: clamp(p) * fin, s: 0.6 + 0.4 * p, hollow: true });
        });
        E.txt(c, 'Cryptography for Programmers  ·  Lecture 1', E.W / 2, 810, { size: 24, w: 600, al: 'center', col: C.dim, a: fin * clamp((tt - 1.8) / 0.8), ls: 2 });
      }
    },
  };
})();
