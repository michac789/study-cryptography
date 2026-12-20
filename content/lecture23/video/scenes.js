/* Lecture 23 video scenes (Breaking Things). Registered with LV.def(23); see tools/video/README.md.
   Each scene: draw(c, S, E). Every frame is a pure function of S.t. */
(function () {
  'use strict';
  const SC = window.LV.def(23);
  const E = window.ENGINE;
  const { C, clamp, lerp, ease, rnd, rgba, mixc } = E;
  const back = ease.back;
  const HEX = '0123456789abcdef';
  const hexStr = (n, seed) => { let s = ''; for (let i = 0; i < n; i++) s += HEX[Math.floor(rnd(i, seed) * 16)]; return s; };

  // a small rounded cell with an optional centred label
  function cell(c, x, y, w, h, label, col, a, o = {}) {
    if (a <= 0) return;
    c.save();
    c.globalAlpha *= a;
    if (o.glow) { c.shadowColor = rgba(col, 0.8); c.shadowBlur = 18 * o.glow; }
    E.rr(c, x, y, w, h, o.r == null ? 7 : o.r);
    c.fillStyle = rgba(col, o.fillA == null ? 0.16 : o.fillA);
    c.fill();
    c.shadowBlur = 0;
    c.strokeStyle = rgba(col, 0.75);
    c.lineWidth = 1.5;
    c.stroke();
    c.restore();
    if (label != null && label !== '') E.txt(c, label, x + w / 2, y + h / 2 + 1, { size: o.size || 18, w: o.w || 600, mono: o.mono !== false, al: 'center', col: o.tc || C.ink, a });
  }
  // a pop-in card centred at (x, y)
  function card(c, x, y, w, h, kicker, line, col, p, o = {}) {
    if (p <= 0) return;
    c.save(); c.translate(x, y); c.scale(0.85 + 0.15 * p, 0.85 + 0.15 * p);
    const a = clamp(p) * (o.dim == null ? 1 : o.dim);
    E.panel(c, -w / 2, -h / 2, w, h, { tint: col, glow: o.glow ? col : null, glowA: 0.5, a, r: 18 });
    const tx = o.emoji ? -w / 2 + 110 : 0;
    const al = o.emoji ? 'left' : 'center';
    if (o.emoji) E.emoji(c, o.emoji, -w / 2 + 58, 0, 48, a);
    const y0 = o.line2 ? -36 : -14;
    E.txt(c, kicker, tx, y0, { size: o.ks || 19, w: 800, col, ls: 2, al, a });
    E.txt(c, line, tx, y0 + 38, { size: o.size || 23, w: 700, al, a, mono: o.mono, col: o.lc || C.ink });
    if (o.line2) E.txt(c, o.line2, tx, y0 + 74, { size: o.size2 || 19, w: 600, al, a, col: C.dim });
    c.restore();
  }

  // ================================================================ TITLE
  SC.title = {
    noHeader: true,
    draw(c, S) {
      const t = S.t;
      // faint falling glitch columns as background
      for (let i = 0; i < 26; i++) {
        const x = 90 + i * 68;
        const ph = ((t * 40 + i * 70) % 1000) / 1000;
        const a = S.at(0, 1.5) * 0.18 * (0.4 + 0.6 * Math.sin(i * 1.3 + t));
        E.txt(c, hexStr(2, i + Math.floor(t * 2)), x, 120 + ph * 900, { size: 20, w: 600, mono: true, col: i % 2 ? C.red : C.orange, a });
      }
      const pk = S.at(0.15, 0.8);
      E.txt(c, 'CRYPTOGRAPHY FOR PROGRAMMERS  ·  LECTURE 23', E.W / 2, 250 - (1 - pk) * 10, { size: 24, w: 700, al: 'center', col: C.cyan, ls: 6, a: pk });
      const title = 'Breaking Things';
      const size = 108;
      const total = E.measure(c, title, size, 800);
      let x = E.W / 2 - total / 2;
      for (let i = 0; i < title.length; i++) {
        const ch = title[i];
        const w = E.measure(c, ch, size, 800);
        const p = back(clamp((t - 0.3 - i * 0.03) / 0.6));
        const col = mixc(C.orange, C.red, clamp(i / title.length));
        c.save();
        c.translate(x + w / 2, 400 + (1 - p) * 40);
        c.scale(0.6 + 0.4 * p, 0.6 + 0.4 * p);
        const jitter = (t > 1.6 && Math.sin(t * 9 + i) > 0.95) ? (rnd(i, Math.floor(t * 9)) - 0.5) * 8 : 0;
        E.txt(c, ch, jitter, 0, { size, w: 800, al: 'center', col, a: clamp(p), glow: 26 });
        c.restore();
        x += w;
      }
      const ul = S.at(1.0, 1.2, ease.inOut);
      const g = c.createLinearGradient(E.W / 2 - 480, 0, E.W / 2 + 480, 0);
      g.addColorStop(0, rgba(C.orange, 0)); g.addColorStop(0.5, rgba(C.red, 0.9)); g.addColorStop(1, rgba(C.orange, 0));
      c.fillStyle = g; c.fillRect(E.W / 2 - 480 * ul, 480, 960 * ul, 3);
      E.txt(c, 'How encryption fails — and what each failure teaches a defender', E.W / 2, 560, { size: 30, w: 600, al: 'center', col: C.dim, a: S.at(1.3, 1) });
    },
  };

  // ================================================================ MINDSET
  SC.mindset = {
    head: 'Attack {to defend}',
    draw(c, S) {
      const a0 = S.p(0, 0.6);
      // a sandbox panel: one java program containing attacker + oracle
      E.panel(c, 620, 250, 680, 300, { tint: C.cyan, glow: C.cyan, glowA: 0.3, a: a0, r: 18 });
      E.txt(c, 'ONE JAVA PROGRAM', 960, 300, { size: 20, w: 800, col: C.cyan, ls: 3, al: 'center', a: a0 });
      E.node(c, 680, 360, 250, 120, 'ATTACKER', { col: C.red, sub: 'crafts inputs', a: a0, icon: '🗡️' });
      E.node(c, 990, 360, 250, 120, 'TOY ORACLE', { col: C.orange, sub: 'leaks one bit', a: a0, icon: '📟' });
      const pa = S.p(0, 0.8, 0.3);
      E.arrow(c, [[930, 420], [990, 420]], pa, { col: C.cyan, lw: 3, head: 10, a: pa });
      E.arrow(c, [[990, 450], [930, 450]], pa, { col: C.mint, lw: 3, head: 10, a: pa, dash: [6, 6] });
      E.txt(c, 'never a real service', 960, 520, { size: 20, w: 600, al: 'center', col: C.dim, a: a0 });
      // the recurring pattern
      const p1 = S.p(1, 0.6, 0, back);
      card(c, 620, 700, 460, 150, 'LEAK ONE BIT', 'a distinguishable error,', C.orange, p1, { line2: 'status, or timing', emoji: '💧' });
      const p2 = S.p(1, 0.6, 0.4, back);
      card(c, 1300, 700, 460, 150, 'REUSE SOMETHING', 'a nonce, an IV,', C.pink, p2, { line2: 'a keystream', emoji: '♻️' });
      E.txt(c, '→ the whole secret unravels', 960, 780, { size: 22, w: 700, al: 'center', col: C.red, a: S.p(1, 0.6, 0.8) });
    },
  };

  // ================================================================ CBC RECALL
  SC.cbcrecall = {
    head: 'CBC decryption, {no integrity}',
    draw(c, S) {
      const a0 = S.p(0, 0.6);
      const xs = [720, 1060], yC = 300;
      // two ciphertext blocks feeding the equation
      cell(c, xs[0], yC, 300, 70, 'C i−1', C.orange, a0, { size: 24 });
      cell(c, xs[1], yC, 300, 70, 'C i', C.orange, a0, { size: 24 });
      const pd = S.p(0, 0.8, 0.3);
      // D(C_i)
      E.arrow(c, [[xs[1] + 150, yC + 70], [xs[1] + 150, yC + 150]], pd, { col: C.cyan, lw: 3, head: 9, a: pd });
      cell(c, xs[1], yC + 150, 300, 70, 'D( C i )', C.cyan, pd, { size: 24 });
      // XOR
      const px = S.p(0, 0.8, 0.5);
      E.dot(c, xs[1] + 150, yC + 290, 26, C.ink, px, true);
      E.txt(c, '⊕', xs[1] + 150, yC + 290, { size: 40, w: 700, al: 'center', col: C.bg0, a: px });
      E.arrow(c, [[xs[0] + 150, yC + 70], [xs[0] + 150, yC + 290], [xs[1] + 124, yC + 290]], px, { col: C.orange, lw: 3, head: 9, a: px });
      E.arrow(c, [[xs[1] + 150, yC + 220], [xs[1] + 150, yC + 264]], px, { col: C.cyan, lw: 3, head: 9, a: px });
      // result P_i
      const pp = S.p(0, 0.8, 0.7, back);
      E.arrow(c, [[xs[1] + 150, yC + 316], [xs[1] + 150, yC + 380]], pp, { col: C.mint, lw: 3, head: 9, a: pp });
      cell(c, xs[1], yC + 380, 300, 72, 'P i', C.mint, pp, { size: 26, glow: 1 });
      E.rich(c, [['P i', C.mint, 700], [' = D( C i ) ⊕ C ', C.ink, 400], ['i−1', C.orange, 700]], 960, yC + 492, { size: 28, al: 'center', a: pp });
      // the hook
      const p1 = S.p(1, 0.6);
      E.panel(c, 420, 812, 1080, 92, { tint: C.red, glow: C.red, glowA: 0.3, a: p1, r: 16 });
      E.txt(c, 'No integrity check → the attacker may submit ciphertext of her choice and watch the reply', 960, 858, { size: 22, w: 600, al: 'center', col: C.ink, a: p1 });
    },
  };

  // ================================================================ ORACLE MECHANISM
  SC.oraclemech = {
    head: 'One leaked bit, {byte by byte}',
    draw(c, S) {
      const a0 = S.p(0, 0.6);
      // oracle box answering valid / invalid
      E.node(c, 1360, 300, 420, 150, 'PADDING ORACLE', { col: C.orange, sub: 'valid PKCS#7 padding?', a: a0, icon: '📟' });
      const blink = 0.5 + 0.5 * Math.sin(S.t * 3);
      E.chip(c, 1500, 500, 'invalid', { col: C.red, size: 22, a: a0 * (1 - S.pw(1, 'learning', 0.5)) });
      E.chip(c, 1640, 500, 'VALID ✓', { col: C.mint, size: 22, a: S.pw(1, 'learning', 0.5) * (0.6 + 0.4 * blink), glow: true });
      // the manipulated previous block: 16 cells, one being searched
      const p1 = S.p(1, 0.6);
      const bx = 150, by = 360, cw = 64;
      E.txt(c, "attacker's C i−1  (she tweaks these)", bx + 8 * cw, by - 40, { size: 20, w: 600, al: 'center', col: C.dim, a: p1 });
      const searchByte = 10; // which byte is currently being solved
      for (let i = 0; i < 16; i++) {
        const solved = i > searchByte;
        const active = i === searchByte;
        const col = solved ? C.mint : active ? C.gold : C.orange;
        let lbl;
        if (active) { const g = Math.floor((S.t * 40) % 256); lbl = g.toString(16).padStart(2, '0'); }
        else lbl = hexStr(2, i + 7);
        cell(c, bx + i * cw, by, cw - 6, 64, lbl, col, p1, { size: 20, glow: active ? 1 : 0, fillA: active ? 0.3 : 0.14 });
      }
      // decrypted-plaintext row underneath, showing emerging padding
      const p2 = S.p(2, 0.6);
      E.txt(c, 'plaintext of C i after XOR → padding appears', bx + 8 * cw, by + 150, { size: 20, w: 600, al: 'center', col: C.dim, a: p2 });
      for (let i = 0; i < 16; i++) {
        const isPad = i >= searchByte;
        const padVal = (16 - searchByte);
        const col = isPad ? C.gold : C.faint;
        const lbl = isPad ? padVal.toString(16).padStart(2, '0') : '··';
        cell(c, bx + i * cw, by + 180, cw - 6, 64, lbl, col, p2, { size: 20, fillA: isPad ? 0.22 : 0.08 });
      }
      E.chip(c, 960, by + 300, '≤ 256 guesses per byte  →  force 01, then 02 02, then 03 03 03 …', { col: C.gold, size: 22, a: S.p(2, 0.6, 0.3) });
      E.txt(c, 'each valid answer reveals one byte of D( C i ) — no key needed', 960, by + 370, { size: 23, w: 600, al: 'center', col: C.mint, a: S.p(2, 0.6, 0.6) });
    },
  };

  // ================================================================ ORACLE RESULT
  SC.oracleresult = {
    head: 'Full plaintext, {no key}',
    draw(c, S) {
      const a0 = S.p(0, 0.6);
      const lines = [
        'ciphertext blocks : 3',
        'attacker knows the key? no',
        'oracle queries    : 6414',
        'recovered         : Transfer $10000',
        '                    to account 4417-8231-0090!',
        'matches secret?   : true',
      ];
      const hl = { 3: C.mint, 4: C.mint, 5: C.mint };
      E.codeCard(c, lines, 430, 280, 1060, { size: 26, title: 'PaddingOracle.java — output', hl, a: a0, reveal: S.p(0, 1.2, 0.2) * lines.join('').length });
      const p1 = S.p(1, 0.6, 0, back);
      E.panel(c, 540, 700, 840, 150, { tint: C.red, glow: C.red, glowA: 0.4, a: p1, r: 18 });
      E.txt(c, 'THE LESSON', 960, 745, { size: 20, w: 800, col: C.red, ls: 3, al: 'center', a: p1 });
      E.txt(c, 'check the MAC / tag before you decrypt (Lecture 9)', 960, 795, { size: 26, w: 700, al: 'center', col: C.ink, a: p1 });
    },
  };

  // ================================================================ BB PADDING
  SC.bbpad = {
    head: 'RSA {PKCS #1 v1.5} padding',
    draw(c, S) {
      const a0 = S.p(0, 0.6);
      // the padded block as segments
      const bx = 230, by = 360, h = 110;
      const segs = [
        ['00', 120, C.red],
        ['02', 120, C.orange],
        ['random nonzero bytes', 720, C.gold],
        ['00', 120, C.red],
        ['message', 360, C.mint],
      ];
      let x = bx;
      segs.forEach((s, i) => {
        const p = back(clamp((S.t - 0.2 - i * 0.2) / 0.6));
        cell(c, x, by, s[1] - 8, h, s[0], s[2], clamp(p), { size: s[1] > 300 ? 24 : 30, fillA: 0.2, glow: i < 2 ? 1 : 0 });
        x += s[1];
      });
      E.txt(c, 'k bytes, the modulus length', bx + 720, by + 160, { size: 20, w: 600, al: 'center', col: C.dim, a: a0 });
      // the prefix is the tell
      const p1 = S.p(1, 0.6);
      E.ring(c, bx + 60, by + h / 2, 70, C.cyan, 4, p1);
      E.ring(c, bx + 180, by + h / 2, 70, C.cyan, 4, p1);
      E.panel(c, 420, 720, 1080, 140, { tint: C.cyan, glow: C.cyan, glowA: 0.3, a: p1, r: 16 });
      E.txt(c, 'A server that reveals "does this start with 00 02 ?"', 960, 765, { size: 25, w: 600, al: 'center', col: C.ink, a: p1 });
      E.txt(c, 'is an oracle — just like the padding oracle', 960, 810, { size: 24, w: 700, al: 'center', col: C.cyan, a: p1 });
    },
  };

  // ================================================================ BB ATTACK
  SC.bbattack = {
    head: 'Multiply, then {narrow the interval}',
    draw(c, S) {
      // malleability line
      const a0 = S.p(0, 0.6);
      E.rich(c, [['c · sᵉ mod n', C.gold, 700], ['   decrypts to   ', C.dim, 400], ['s · m mod n', C.mint, 700]], 960, 280, { size: 32, al: 'center', a: a0 });
      E.txt(c, 'RSA is malleable (Lecture 12): scaling c scales m', 960, 330, { size: 21, w: 600, al: 'center', col: C.dim, a: a0 });
      // a number line [0, n] with the interval [2B,3B) and the shrinking band
      const lx = 260, lw = 1400, ly = 520;
      const p1 = S.p(1, 0.6);
      c.save(); c.globalAlpha = p1;
      c.strokeStyle = rgba(C.dim, 0.7); c.lineWidth = 3;
      c.beginPath(); c.moveTo(lx, ly); c.lineTo(lx + lw, ly); c.stroke();
      c.restore();
      E.txt(c, '0', lx, ly + 40, { size: 20, w: 600, col: C.dim, a: p1 });
      E.txt(c, 'n', lx + lw, ly + 40, { size: 20, w: 600, col: C.dim, a: p1 });
      // conforming band [2B, 3B)
      const b2 = lx + lw * 0.33, b3 = lx + lw * 0.5;
      c.save(); c.globalAlpha = p1 * 0.5; c.fillStyle = rgba(C.cyan, 0.4);
      c.fillRect(b2, ly - 26, b3 - b2, 52); c.restore();
      E.txt(c, '[ 2B , 3B )', (b2 + b3) / 2, ly - 50, { size: 20, w: 600, al: 'center', col: C.cyan, a: p1 });
      // the possible-m band shrinking over beat 1->2
      const shrink = clamp(S.p(1, 2.2, 0.4));
      const a = lerp(0.34, 0.455, shrink), bEnd = lerp(0.49, 0.456, shrink);
      c.save(); c.globalAlpha = p1; c.fillStyle = rgba(C.gold, 0.6);
      c.fillRect(lx + lw * a, ly - 16, lw * (bEnd - a), 32); c.restore();
      E.txt(c, 'possible m', lx + lw * (a + bEnd) / 2, ly + 46, { size: 19, w: 600, al: 'center', col: C.gold, a: p1 });
      // ticking s values
      const sv = 1000 + Math.floor((S.t) * 137) % 9000;
      E.chip(c, lx + lw * 0.3, ly + 120, 'try s = ' + sv + ' …', { col: C.gold, size: 22, a: p1 });
      // the result
      const p2 = S.p(2, 0.6, 0, back);
      E.panel(c, 420, 720, 1080, 150, { tint: C.red, glow: C.red, glowA: 0.3, a: p2, r: 16 });
      E.txt(c, "Bleichenbacher's million-message attack: repeat until one value remains", 960, 762, { size: 23, w: 600, al: 'center', col: C.ink, a: p2 });
      E.txt(c, 'our toy recovers m on a 128-bit key  ·  use OAEP for new code', 960, 808, { size: 23, w: 700, al: 'center', col: C.red, a: p2 });
    },
  };

  // ================================================================ ECB PASTE
  SC.ecbpaste = {
    head: 'ECB {cut-and-paste}',
    draw(c, S) {
      const a0 = S.p(0, 0.6);
      const bx = 180, by = 320, cw = 230;
      const labels = ['user=eve&', 'role=user', '....fill..', 'admin=true'];
      const cols = [C.cyan, C.orange, C.dim, C.pink];
      // the harvested block (admin=true), glowing
      for (let i = 0; i < 4; i++) {
        const p = back(clamp((S.t - 0.2 - i * 0.18) / 0.6));
        cell(c, bx + i * (cw + 14), by, cw, 90, labels[i], cols[i], clamp(p), { size: 20, glow: i === 3 ? 1 : 0, fillA: i === 3 ? 0.28 : 0.14 });
        cell(c, bx + i * (cw + 14), by + 110, cw, 90, 'E( ' + hexStr(4, i + 3) + ' )', cols[i], clamp(p), { size: 19, fillA: 0.1, tc: C.dim });
      }
      E.txt(c, 'each block encrypted on its own → equal in = equal out (Lecture 6)', bx + 2 * (cw + 14), by + 250, { size: 21, w: 600, al: 'center', col: C.dim, a: S.p(0, 0.6, 0.4) });
      // the splice
      const p1 = S.p(1, 0.8);
      const srcX = bx + 3 * (cw + 14), dstX = bx + 1 * (cw + 14), yFrom = by + 110, yTo = by + 430;
      // target message with role=user block getting replaced
      for (let i = 0; i < 4; i++) {
        const replaced = i === 1;
        const col = replaced ? C.pink : C.mint;
        cell(c, bx + i * (cw + 14), yTo, cw, 90, replaced ? 'admin=true' : labels[i === 1 ? 1 : i], col, p1, { size: 19, glow: replaced ? 1 : 0, fillA: replaced ? 0.28 : 0.12 });
      }
      E.txt(c, 'forged request (no key)', bx + 2 * (cw + 14), yTo + 130, { size: 21, w: 700, al: 'center', col: C.pink, a: p1 });
      const pm = S.p(1, 1.0, 0.2, ease.inOut);
      E.arrow(c, [[srcX + cw / 2, yFrom + 90], [srcX + cw / 2, yTo - 20], [dstX + cw / 2, yTo - 20], [dstX + cw / 2, yTo - 2]], pm, { col: C.pink, lw: 3, head: 10, a: p1, glow: true });
    },
  };

  // ================================================================ KEYSTREAM REUSE
  SC.keystream = {
    head: 'Nonce reuse: the {two-time pad}',
    draw(c, S) {
      const a0 = S.p(0, 0.6);
      E.rich(c, [['c₁ ⊕ c₂', C.orange, 700], ['  =  ', C.dim, 400], ['p₁ ⊕ p₂', C.mint, 700]], 960, 290, { size: 40, al: 'center', a: a0 });
      E.txt(c, 'same key + same nonce → same keystream, which cancels (Lectures 8, 9)', 960, 345, { size: 21, w: 600, al: 'center', col: C.dim, a: a0 });
      // crib drag demo
      const p1 = S.p(1, 0.6);
      const lines = [
        'byte[] leak = xor(xor(c1, c2), crib);',
        '',
        'guess p1 :  "Hello Bob, the "',
        'reveals p2:  "Hi Alice! Meet "',
      ];
      E.codeCard(c, lines, 470, 420, 980, { size: 25, title: 'KeystreamReuse.java', hl: { 2: C.orange, 3: C.mint }, a: p1, reveal: S.p(1, 1.0, 0.1) * lines.join('').length });
      // GCM worse
      const p2 = S.p(2, 0.6, 0, back);
      E.panel(c, 470, 720, 980, 140, { tint: C.red, glow: C.red, glowA: 0.3, a: p2, r: 16 });
      E.txt(c, 'GCM is worse: two messages under one nonce leak the hash key H', 960, 762, { size: 23, w: 600, al: 'center', col: C.ink, a: p2 });
      E.txt(c, '→ the attacker can forge valid tags too (Lecture 9)', 960, 808, { size: 23, w: 700, al: 'center', col: C.red, a: p2 });
    },
  };

  // ================================================================ DOWNGRADE
  SC.downgrade = {
    head: 'Downgrade to the {weakest option}',
    draw(c, S) {
      const a0 = S.p(0, 0.6);
      // menu of offered options, attacker picks the weak one
      const opts = [['TLS 1.3 · AEAD', C.mint, false], ['TLS 1.2 · AES-GCM', C.mint, false], ['export RSA-512', C.red, true], ['SSL 3.0 · CBC', C.red, true]];
      opts.forEach((o, i) => {
        const p = back(clamp((S.t - 0.2 - i * 0.14) / 0.5));
        const sel = o[2] && S.t > S.b(0) + 1.2;
        cell(c, 300, 300 + i * 95, 760, 76, o[0], o[1], clamp(p), { size: 24, glow: sel ? 1 : 0, fillA: sel ? 0.3 : 0.12 });
        if (sel) E.chip(c, 1140, 338 + i * 95, '← attacker forces this', { col: C.red, size: 20, a: clamp((S.t - S.b(0) - 1.2) / 0.5) });
      });
      // the lesson
      const p1 = S.p(1, 0.6);
      card(c, 540, 760, 460, 150, 'FREAK · LOGJAM', '512-bit keys forced', C.red, p1, { emoji: '🔓', line2: 'and then broken' });
      card(c, 1380, 760, 460, 150, 'FIX', 'remove dead options,', C.mint, S.p(1, 0.6, 0.4), { emoji: '🛡️', line2: 'sign the handshake' });
    },
  };

  // ================================================================ RNG FAILURES
  SC.rngfail = {
    head: 'When the {randomness} fails',
    draw(c, S) {
      const a0 = S.p(0, 0.6);
      E.txt(c, 'strong algorithms give nothing if keys and nonces are predictable (Lecture 2)', 960, 250, { size: 22, w: 600, al: 'center', col: C.dim, a: a0 });
      const cases = [
        ['DEBIAN OPENSSL · 2008', 'a patch removed almost all entropy', 'keys from only tens of thousands of values', C.orange, 1, 'Debian'],
        ['DUAL_EC_DRBG', 'a standard PRNG with suspicious constants', 'could hide a backdoor → withdrawn', C.gold, 2, 'Dual'],
        ['CONSOLE ECDSA · ANDROID 2013', 'a reused ECDSA nonce (Lecture 13)', 'leaked signing keys; Bitcoin coins stolen', C.pink, 3, 'game'],
      ];
      cases.forEach((cs, i) => {
        const p = S.pw(cs[4], cs[5], 0.6, 0, back);
        const y = 330 + i * 185;
        E.panel(c, 360, y, 1200, 160, { tint: cs[3], glow: p > 0.3 ? cs[3] : null, glowA: 0.3, a: clamp(p), r: 16 });
        E.txt(c, cs[0], 400, y + 46, { size: 24, w: 800, col: cs[3], ls: 1, a: clamp(p) });
        E.txt(c, cs[1], 400, y + 92, { size: 22, w: 500, col: C.ink, a: clamp(p) });
        E.txt(c, '→ ' + cs[2], 400, y + 128, { size: 21, w: 600, col: C.dim, a: clamp(p) });
      });
    },
  };

  // ================================================================ LESSONS
  SC.lessons = {
    head: 'The {lessons}',
    draw(c, S) {
      const items = [
        ['🛡️', 'Authenticate first', 'reject tampered ciphertext before decrypting', C.mint, 0, 'Authenticate'],
        ['🔇', "Don't leak", 'identical errors and timing — no oracle', C.cyan, 0, 'leak'],
        ['♻️', 'One key + nonce, once', 'fresh IVs; deterministic nonces (RFC 6979)', C.gold, 0, 'nonce'],
        ['🎲', 'Trust the generator', 'seed from the OS CSPRNG, not a PID or clock', C.orange, 1, 'Seed'],
        ['🗑️', 'Remove dead protocols', "and don't roll your own — vetted libraries", C.pink, 1, 'remove'],
      ];
      items.forEach((it, i) => {
        const col = i < 3 ? 0 : 1;
        const x = 260 + (i % 3) * 490 - (col === 1 ? 245 : 0);
        const y = 300 + col * 230;
        const p = S.pw(it[4], it[5], 0.6, 0, back);
        card(c, (col === 0 ? 260 + i * 490 : 505 + (i - 3) * 490), y, 440, 180, it[1], it[2], it[3], p, { emoji: it[0], size: 20, line2: ' ' });
      });
      // where you'll meet it
      const p1 = S.p(1, 0.6, 0.3);
      E.panel(c, 420, 770, 1080, 120, { tint: C.mint, glow: C.mint, glowA: 0.3, a: p1, r: 16 });
      E.txt(c, "WHERE YOU'LL MEET IT", 960, 808, { size: 19, w: 800, col: C.mint, ls: 3, al: 'center', a: p1 });
      E.txt(c, 'code review · pentest & CVE reports · incident response', 960, 850, { size: 24, w: 700, al: 'center', col: C.ink, a: p1 });
    },
  };
})();
