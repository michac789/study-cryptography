/* Lecture 2 video scenes (Security Goals, Attackers & Randomness). Registered with LV.def(2); see tools/video/README.md.
   Each scene: draw(c, S, E). Every frame is a pure function of S.t. */
(function () {
  'use strict';
  const SC = window.LV.def(2);
  const E = window.ENGINE;
  const { C, clamp, lerp, ease, rnd, rgba, mixc } = E;
  const back = (x) => (x <= 0 ? 0 : ease.back(x)); // ease.back(0) is a tiny non-zero number, which still draws a glow
  const HEX = '0123456789abcdef';
  const hexStr = (n, seed) => { let s = ''; for (let i = 0; i < n; i++) s += HEX[Math.floor(rnd(i, seed) * 16)]; return s; };

  // falling columns of random hex bytes (background texture)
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
        const col = i % 3 === 0 ? C.cyan : i % 3 === 1 ? C.violet : C.pink;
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
      E.txt(c, 'CRYPTOGRAPHY FOR PROGRAMMERS  ·  LECTURE 2', E.W / 2, 228 - (1 - pk) * 10, { size: 24, w: 700, al: 'center', col: C.cyan, ls: 6, a: pk });
      const lines = ['Security Goals,', 'Attackers & Randomness'];
      let k = 0;
      lines.forEach((title, li) => {
        const size = 104;
        const total = E.measure(c, title, size, 800);
        let x = E.W / 2 - total / 2;
        for (let i = 0; i < title.length; i++, k++) {
          const ch = title[i];
          const w = E.measure(c, ch, size, 800);
          const p = back(clamp((t - 0.3 - k * 0.03) / 0.6));
          const col = mixc(mixc(C.cyan, C.violet, clamp(k / 14)), C.pink, clamp((k - 14) / 20));
          c.save();
          c.translate(x + w / 2, 340 + li * 118 + (1 - p) * 40);
          c.scale(0.6 + 0.4 * p, 0.6 + 0.4 * p);
          E.txt(c, ch, 0, 0, { size, w: 800, al: 'center', col, a: clamp(p), glow: 26, glowCol: rgba(col, 0.6) });
          c.restore();
          x += w;
        }
      });
      // underline sweep
      c.save();
      const ul = S.at(1.0, 1.2, ease.inOut);
      const g = c.createLinearGradient(E.W / 2 - 480, 0, E.W / 2 + 480, 0);
      g.addColorStop(0, rgba(C.cyan, 0)); g.addColorStop(0.5, rgba(C.violet, 0.9)); g.addColorStop(1, rgba(C.pink, 0));
      c.fillStyle = g; c.fillRect(E.W / 2 - 480 * ul, 538, 960 * ul, 3);
      c.restore();
      // the three questions, as they are asked
      const qs = [
        ['🎯', 'What are we protecting?', 'what are we protecting', C.cyan],
        ['🕵️', 'Who is attacking?', 'who is attacking', C.orange],
        ['🎲', 'Where do secrets come from?', 'where do our secrets', C.pink],
      ];
      qs.forEach((q, i) => {
        const p = back(clamp((t - S.w(0, q[2])) / 0.6));
        if (p <= 0) return;
        const x = 390 + i * 570, y = 720;
        c.save(); c.translate(x, y); c.scale(0.7 + 0.3 * p, 0.7 + 0.3 * p);
        E.panel(c, -250, -80, 500, 160, { tint: q[3], glow: q[3], glowA: 0.6, a: clamp(p), r: 24 });
        E.emoji(c, q[0], 0, -28, 52, clamp(p));
        E.txt(c, q[1], 0, 42, { size: 28, w: 700, al: 'center', a: clamp(p) });
        c.restore();
      });
    },
  };

  // ================================================================ GOALS
  const GOALS = [
    ['CONFIDENTIALITY', 'only Alice & Bob can read it', C.cyan],
    ['INTEGRITY', 'changes are detected', C.mint],
    ['AVAILABILITY', 'it works when needed', C.gold],
    ['AUTHENTICITY', 'it really came from Alice', C.violet],
    ['NON-REPUDIATION', "Alice can't deny it later", C.pink],
  ];
  SC.goals = {
    head: 'Five things we might want: the {security goals}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.7);
      // which beat is current (0..5)
      let cur = 0;
      for (let k = 0; k < 6; k++) if (t >= S.b(k)) cur = k;
      const AX = 260, BX = 1660, WY = 380;
      E.node(c, AX - 110, WY - 70, 220, 140, 'Alice', { col: C.cyan, icon: '👩', a: a0 });
      E.node(c, BX - 110, WY - 70, 220, 140, 'Bob', { col: C.cyan, icon: '👨', a: a0 });
      // wire (cut during availability)
      const cut = S.win(S.b(2) + 0.3, S.e(2) - 0.2, 0.3);
      c.save(); c.globalAlpha *= a0 * 0.7;
      c.strokeStyle = mixc(C.cyan, C.red, cut); c.lineWidth = 3; c.setLineDash([10, 8]); c.lineDashOffset = -t * 40;
      c.beginPath(); c.moveTo(AX + 120, WY); c.lineTo(960 - 40 * cut, WY); c.moveTo(960 + 40 * cut, WY); c.lineTo(BX - 120, WY); c.stroke();
      c.restore();
      // the travelling message (loops every 3.2 s)
      const P = 3.2, u = (t % P) / P;
      const x = lerp(AX + 150, BX - 150, ease.inOut(clamp(u / 0.8)));
      const ma = a0 * clamp(u / 0.08) * (1 - clamp((u - 0.85) / 0.1)) * (1 - cut);
      let label = 'meet at 9', col = C.ink;
      if (cur === 0) { label = x > 520 && x < 1400 ? '7f 3a c1 9e 05' : 'meet at 9'; col = x > 520 && x < 1400 ? C.cyan : C.ink; }
      if (cur === 1 && x > 960) { label = 'meet at 6'; col = C.red; }
      if (ma > 0) {
        E.chip(c, x, WY - 2, label, { col, size: 22, mono: true, a: ma, hollow: true, glow: false });
        if (cur === 0 && x > 520 && x < 1400) E.emoji(c, '🔒', x, WY - 46, 30, ma);
      }
      // per-goal overlay above / below the wire
      const ov = (k) => S.p(k, 0.6) * (k === 5 ? 1 : 1 - S.p(k + 1, 0.4));
      {
        const a = ov(0);
        E.txt(c, 'on the wire: unreadable bytes', 960, WY + 74, { size: 22, w: 600, al: 'center', col: C.cyan, a });
      }
      {
        const a = ov(1);
        E.emoji(c, '🔧', 960, WY - 70, 40, a);
        const pb = clamp((u - 0.75) / 0.1);
        E.chip(c, BX, WY + 110, 'changed!', { col: C.red, size: 22, a: a * pb });
        E.txt(c, 'someone flipped 9 → 6 on the way', 960, WY + 74, { size: 22, w: 600, al: 'center', col: C.mint, a });
      }
      {
        const a = ov(2);
        E.txt(c, '✂', 960, WY - 4, { size: 44, w: 700, al: 'center', col: C.red, a: a * cut });
        E.chip(c, BX, WY + 110, '503 · service down', { col: C.gold, size: 22, a: a * cut });
        E.txt(c, 'outages, DoS: mostly not a crypto problem', 960, WY + 74, { size: 22, w: 600, al: 'center', col: C.gold, a: a * S.pw(2, 'Crypto alone', 0.6) });
      }
      {
        const a = ov(3);
        const pb = clamp((u - 0.75) / 0.1);
        E.chip(c, BX, WY + 110, '✓ from: Alice', { col: C.violet, size: 22, a: a * pb });
        E.txt(c, 'not from someone pretending to be Alice', 960, WY + 74, { size: 22, w: 600, al: 'center', col: C.violet, a });
      }
      {
        const a = ov(4) * (1 - S.p(5, 0.5) * 0.6);
        E.node(c, 900, WY - 165, 120, 110, 'judge', { col: C.pink, icon: '⚖️', a: a * S.pw(4, 'third party', 0.6), size: 18 });
        E.chip(c, AX, WY + 110, '"I never sent that"  ✗', { col: C.pink, size: 21, a: a * S.pw(4, "can't deny", 0.6) });
        E.txt(c, 'anyone can check that Alice sent it', 960, WY + 74, { size: 22, w: 600, al: 'center', col: C.pink, a: a * S.pw(4, 'third party', 0.6) });
      }
      // goal cards
      const cw = 314, gap = 22, x0 = (E.W - (5 * cw + 4 * gap)) / 2, cy = 560;
      GOALS.forEach((g, i) => {
        const p = back(clamp((t - S.b(i)) / 0.6));
        if (p <= 0) return;
        const on = cur === i || cur === 5;
        const a = clamp(p) * (on ? 1 : 0.45);
        const cx = x0 + i * (cw + gap);
        c.save(); c.translate(cx + cw / 2, cy + 90); c.scale(0.8 + 0.2 * p, 0.8 + 0.2 * p);
        E.panel(c, -cw / 2, -90, cw, 180, { tint: g[2], glow: on ? g[2] : null, glowA: 0.7, a, r: 18 });
        E.txt(c, g[0], 0, -34, { size: 23, w: 800, al: 'center', col: g[2], ls: 2, a });
        E.para(c, g[1], 0, 14, cw - 48, { size: 22, w: 600, col: C.ink, lh: 1.35, a, al: 'center' });
        c.restore();
      });
      const pt = S.p(5, 0.7, 0.3, back);
      E.chip(c, 960, 830, 'separate goals: getting one does not give you the others', { col: C.cyan, size: 26, a: clamp(pt), s: 0.7 + 0.3 * pt });
    },
  };

  // ================================================================ PASSIVE
  SC.passive = {
    head: 'A {passive} attacker only listens',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.7);
      const AX = 230, BX = 1690, WY = 330;
      E.node(c, AX - 100, WY - 65, 200, 130, 'Alice', { col: C.cyan, icon: '👩', a: a0 });
      E.node(c, BX - 100, WY - 65, 200, 130, 'Bob', { col: C.cyan, icon: '👨', a: a0 });
      c.save(); c.globalAlpha *= a0 * 0.6; c.strokeStyle = C.orange; c.lineWidth = 3;
      c.beginPath(); c.moveTo(AX + 110, WY); c.lineTo(BX - 110, WY); c.stroke(); c.restore();
      const enc = S.p(2, 0.8);
      const tapX = 960;
      // Eve and her tap
      const pe = S.p(0, 0.7, 0.3);
      c.save(); c.globalAlpha *= a0 * pe * 0.8; c.strokeStyle = C.orange; c.lineWidth = 2; c.setLineDash([6, 6]); c.lineDashOffset = -t * 30;
      c.beginPath(); c.moveTo(tapX, WY + 10); c.lineTo(tapX, 520); c.stroke(); c.restore();
      E.node(c, tapX - 110, 520, 220, 130, 'Eve', { col: C.orange, icon: '🕵️', a: a0 * pe });
      // where Eve listens
      const where = [['public Wi-Fi', 'public Wi-Fi'], ['network tap', 'network tap'], ['readable log file', 'log file']];
      where.forEach((w, i) => {
        const p = S.pw(0, w[1], 0.5, 0, back);
        E.chip(c, 380 + i * 250, 560 + i * 70, w[0], { col: C.orange, size: 21, hollow: true, a: clamp(p) * (1 - 0.5 * S.p(1)), s: 0.7 + 0.3 * p, glow: false });
      });
      // packets on the wire; each also copied down to Eve
      const msgs = ['user=alice', 'pass=hunter2', 'card=4111…', 'GET /inbox'];
      const P = 1.6, v = (BX - AX - 260) / 4.8;
      const nMax = Math.floor(t / P);
      const copied = [];
      for (let k = Math.max(0, nMax - 4); k <= nMax; k++) {
        const ts = k * P;
        const x = AX + 130 + (t - ts) * v;
        if (t < ts || x > BX - 130) continue;
        const isEnc = ts > S.b(2) - 1.5 + 0.0 && enc > 0;
        const lab = isEnc ? hexStr(10, k) : msgs[k % 4];
        E.chip(c, x, WY, lab, { col: isEnc ? C.cyan : C.ink, size: 19, mono: true, a: a0 * clamp((x - AX - 130) / 40) * clamp((BX - 130 - x) / 40), hollow: true, glow: false });
        // copy drops down the tap when it passes
        const tc = ts + (tapX - AX - 130) / v;
        const q = clamp((t - tc) / 0.8);
        if (q > 0 && q < 1 && pe > 0) E.chip(c, tapX, lerp(WY + 30, 500, ease.in(q)), lab, { col: isEnc ? C.cyan : C.orange, size: 16, mono: true, a: a0 * pe * (1 - q * 0.4), hollow: true, glow: false });
      }
      // Eve's notebook
      const LX = 1180, LY = 470, LW = 520, LH = 330;
      const pl = S.p(0, 0.7, 1.0);
      E.panel(c, LX, LY, LW, LH, { tint: C.orange, a: a0 * pl });
      E.txt(c, "EVE'S COPY", LX + 28, LY + 36, { size: 18, w: 800, col: C.orange, ls: 3, a: a0 * pl });
      const tStart = (tapX - AX - 130) / v + 0.8;
      const n = clamp(Math.floor((t - tStart) / P) + 1, 0, 99);
      const rows = [];
      for (let k = Math.max(0, n - 5); k < n; k++) {
        const isEnc = k * P > S.b(2) - 1.5 && enc > 0;
        rows.push([isEnc ? hexStr(10, k) + '  ?' : msgs[k % 4], isEnc]);
      }
      rows.forEach((r, i) => E.txt(c, r[0], LX + 36, LY + 84 + i * 44, { size: 22, w: 500, mono: true, col: r[1] ? C.cyan : C.ink, a: a0 * pl }));
      // beat 1: nothing changed, nobody notices
      const p1 = S.p(1, 0.6) * (1 - S.p(2, 0.5));
      E.chip(c, 960, 230, 'messages changed: 0  ·  detected: no', { col: C.orange, size: 22, a: p1 });
      E.txt(c, 'copies everything, changes nothing', 470, 760, { size: 24, w: 700, al: 'center', col: C.orange, a: p1 });
      // beat 2: confidentiality
      const p2 = S.p(2, 0.7, 0.4, back);
      E.chip(c, 470, 760, 'defence: confidentiality', { col: C.cyan, size: 26, a: clamp(p2), s: 0.7 + 0.3 * p2 });
      E.txt(c, 'she learns nothing from what she copies', 470, 820, { size: 22, w: 600, al: 'center', col: C.dim, a: S.pw(2, 'learn nothing', 0.6) });
    },
  };

  // ================================================================ ACTIVE
  SC.active = {
    head: 'An {active} attacker changes things',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.7);
      const AX = 230, BX = 1690, MX = 960, WY = 330;
      E.node(c, AX - 100, WY - 65, 200, 130, 'Alice', { col: C.cyan, icon: '👩', a: a0 });
      E.node(c, BX - 100, WY - 65, 200, 130, 'Bob', { col: C.cyan, icon: '👨', a: a0 });
      const pm = S.pw(0, 'Mallory', 0.6, 0, back);
      c.save(); c.globalAlpha *= a0 * 0.6; c.strokeStyle = C.orange; c.lineWidth = 3;
      c.beginPath(); c.moveTo(AX + 110, WY); c.lineTo(MX - 120, WY); c.moveTo(MX + 120, WY); c.lineTo(BX - 110, WY); c.stroke(); c.restore();
      c.save(); c.translate(MX, WY); c.scale(0.7 + 0.3 * pm, 0.7 + 0.3 * pm);
      E.node(c, -110, -70, 220, 140, 'Mallory', { col: C.orange, icon: '😈', a: clamp(pm), hot: 0.6 });
      c.restore();
      E.txt(c, 'in the middle', MX, WY + 100, { size: 20, w: 600, al: 'center', col: C.dim, a: clamp(pm) * (1 - S.p(1)) });
      // beat 1: what she can do
      const acts = [
        ['modify', 'modify', 'MODIFY', 'pay 100 → pay 900'],
        ['inject', 'inject', '+ INJECT', 'a message Alice never sent'],
        ['drop', 'drop', 'DROP / DELAY', 'it never arrives, or arrives late'],
        ['replay', 'replay an old', '↻ REPLAY', 'send a copy again later'],
      ];
      const dimActs = S.p(2, 0.6);
      acts.forEach((ac, i) => {
        const p = S.pw(1, ac[1], 0.5, 0, back);
        if (p <= 0) return;
        const x = 270 + i * 460, y = 650;
        const hot = i === 3 ? S.p(2, 0.5) : 0;
        const a = clamp(p) * (1 - dimActs * (i === 3 ? 0 : 0.65)) * (1 - S.p(3, 0.5) * 0.5);
        c.save(); c.translate(x, y); c.scale(0.7 + 0.3 * p, 0.7 + 0.3 * p);
        E.panel(c, -200, -60, 400, 120, { tint: C.orange, glow: hot ? C.orange : null, glowA: hot, a, r: 18 });
        E.txt(c, ac[2], 0, -18, { size: 26, w: 800, al: 'center', col: C.orange, a });
        E.txt(c, ac[3], 0, 24, { size: 20, w: 600, al: 'center', col: C.dim, a });
        c.restore();
      });
      // beat 2: replay of an encrypted payment
      const t2 = S.b(2);
      if (t >= t2) {
        const a = S.p(2, 0.5);
        const v = 520;
        const pkt = (ts, x0, x1, lab, col) => {
          const x = x0 + (t - ts) * v;
          if (t < ts) return false;
          if (x > x1) return true;
          E.chip(c, x, WY, lab, { col, size: 20, mono: true, a, hollow: true, glow: false });
          return false;
        };
        const lab = '🔒 9f2c a71e';
        // original: Alice -> Mallory -> Bob
        const d1 = (MX - 130 - (AX + 130)) / v;
        const arr1 = pkt(t2 + 0.3, AX + 130, MX - 130, lab, C.cyan);
        const tRe = S.w(2, 'sends it again');
        const arr2 = pkt(t2 + 0.3 + d1 + 0.2, MX + 130, BX - 130, lab, C.cyan);
        const arr3 = pkt(tRe, MX + 130, BX - 130, lab, C.red);
        E.txt(c, "can't read it…", MX, WY - 104, { size: 21, w: 600, al: 'center', col: C.dim, a: a * S.pw(2, "can't read", 0.5) * (1 - S.pw(2, 'sends it again', 0.5)) });
        E.txt(c, '…but copies it', MX, WY - 104, { size: 21, w: 700, al: 'center', col: C.orange, a: a * S.pw(2, 'sends it again', 0.5) });
        // Bob's ledger
        const LX = BX - 150, LY = WY + 90;
        E.panel(c, LX - 40, LY, 260, 120, { tint: C.cyan, a, r: 16 });
        E.txt(c, 'BOB RECEIVES', LX - 16, LY + 28, { size: 16, w: 800, col: C.cyan, ls: 2, a });
        const arrT1 = t2 + 0.3 + d1 + 0.2 + (BX - 130 - MX - 130) / v;
        const arrT2 = tRe + (BX - 130 - MX - 130) / v;
        if (t > arrT1) E.txt(c, '+ $100', LX - 16, LY + 66, { size: 24, w: 700, mono: true, col: C.mint, a });
        if (t > arrT2) E.txt(c, '+ $100  again!', LX - 16, LY + 100, { size: 24, w: 700, mono: true, col: C.red, a });
        void arr1; void arr2; void arr3;
      }
      // beat 3: takeaway
      const p3 = S.p(3, 0.7, 0, back);
      E.chip(c, 960, 808, 'hiding a message ≠ detecting changes', { col: C.orange, size: 30, a: clamp(p3), s: 0.7 + 0.3 * p3 });
      E.txt(c, 'design for Mallory, not just Eve', 960, 868, { size: 24, w: 600, al: 'center', col: C.dim, a: S.pw(3, 'Real systems', 0.6) });
    },
  };

  // ================================================================ ATTACK MODELS
  SC.models = {
    head: 'What does the attacker {know}?',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      let cur = 0;
      for (let k = 0; k < 5; k++) if (t >= S.b(k)) cur = k;
      const rows = [
        ['Knows the algorithm', 'always assumed (Kerckhoffs)', C.gold],
        ['Ciphertext only', 'sees encrypted data', C.cyan],
        ['Known plaintext', 'knows some plaintext too', C.violet],
        ['Chosen plaintext', 'picks what gets encrypted', C.pink],
      ];
      // ladder on the left
      E.txt(c, 'ATTACKER POWER', 120, 236, { size: 18, w: 800, col: C.faint, ls: 3, a: a0 });
      rows.forEach((r, i) => {
        const p = S.p(i, 0.6);
        if (p <= 0) return;
        const y = 270 + i * 130;
        const on = cur === i || cur === 4;
        const a = p * (on ? 1 : 0.45);
        E.panel(c, 110, y, 690, 110, { tint: r[2], glow: on ? r[2] : null, glowA: 0.6, a, r: 16 });
        E.txt(c, String(i), 160, y + 55, { size: 40, w: 800, al: 'center', col: r[2], a });
        E.txt(c, r[0], 210, y + 40, { size: 28, w: 700, a });
        E.txt(c, r[1], 210, y + 78, { size: 21, w: 500, col: C.dim, a });
      });
      E.arrow(c, [[840, 300], [840, 760]], S.p(3, 0.8), { col: C.pink, lw: 3, a: a0 * 0.8 });
      E.txt(c, 'stronger', 862, 760, { size: 18, w: 700, col: C.pink, a: S.p(3, 0.6) });
      // illustration on the right, one per beat
      const RX = 960, RY = 250, RW = 860, RH = 520;
      E.panel(c, RX, RY, RW, RH, { a: a0, tint: rows[Math.min(cur, 3)][2] });
      const win = (k) => S.p(k, 0.5) * (1 - S.p(k + 1, 0.4));
      const cx = RX + RW / 2;
      { // 0: algorithm public, key secret
        const a = win(0);
        E.node(c, RX + 90, RY + 120, 300, 160, 'algorithm', { col: C.gold, icon: '📖', sub: 'public spec, open source', a });
        E.node(c, RX + 470, RY + 120, 300, 160, 'key', { col: C.gold, icon: '🔑', sub: 'the only secret', a, hot: S.pw(0, 'Only the key', 0.5) });
        E.txt(c, 'Kerckhoffs: security must not depend on hiding the design', cx, RY + 380, { size: 22, w: 600, al: 'center', col: C.dim, a });
      }
      { // 1: ciphertext only
        const a = win(1);
        E.txt(c, 'QEB NRFZH YOLTK CLU', cx, RY + 130, { size: 40, w: 700, mono: true, al: 'center', col: C.cyan, a, ls: 2 });
        const hs = [0.3, 0.9, 0.2, 0.5, 0.75, 0.4, 0.6, 0.25, 0.85, 0.35];
        hs.forEach((h, i) => {
          const g = S.pw(1, 'Frequency analysis', 0.8);
          const bh = 160 * h * g;
          c.save(); c.globalAlpha *= a; c.fillStyle = rgba(C.cyan, 0.7);
          E.rr(c, RX + 230 + i * 42, RY + 400 - bh, 28, bh, 5); c.fill(); c.restore();
        });
        E.txt(c, 'letter counts (Lecture 1)', cx, RY + 440, { size: 20, w: 600, al: 'center', col: C.dim, a: a * S.pw(1, 'Frequency analysis', 0.6) });
      }
      { // 2: known plaintext
        const a = win(2);
        const pairs = [['%PDF-', 'P D F', '4a 0e 91 5c d2'], ['GET /', 'GET', 'b7 3f 08 e6 71']];
        pairs.forEach((pr, i) => {
          const p = S.pw(2, pr[1], 0.6);
          const y = RY + 140 + i * 180;
          E.chip(c, RX + 220, y, pr[0] + '…', { col: C.violet, size: 28, mono: true, a: a * p });
          E.arrow(c, [[RX + 340, y], [RX + 520, y]], p, { col: C.violet, lw: 3, a: a * p });
          E.txt(c, pr[2] + ' …', RX + 545, y, { size: 26, w: 600, mono: true, col: C.dim, a: a * p });
        });
        E.txt(c, 'she knows both sides of a few bytes', cx, RY + 470, { size: 22, w: 600, al: 'center', col: C.dim, a });
      }
      { // 3: chosen plaintext
        const a = win(3) + (cur === 4 ? 0 : 0);
        const p = S.pw(3, 'her own username', 0.6);
        E.chip(c, RX + 170, RY + 160, 'user = aaaaaaaa', { col: C.pink, size: 24, mono: true, a });
        E.arrow(c, [[RX + 320, RY + 160], [RX + 420, RY + 160]], p, { col: C.pink, lw: 3, a });
        E.node(c, RX + 430, RY + 100, 220, 120, 'your app', { col: C.pink, icon: '⚙️', a, size: 20 });
        E.arrow(c, [[RX + 540, RY + 225], [RX + 540, RY + 300]], p, { col: C.pink, lw: 3, a });
        E.txt(c, 'Set-Cookie: c1 7e 0b 99 …', RX + 540, RY + 340, { size: 24, w: 600, mono: true, al: 'center', col: C.pink, a: a * p });
        E.txt(c, 'she sees exactly what her input encrypts to', cx, RY + 450, { size: 22, w: 600, al: 'center', col: C.dim, a: a * p });
      }
      { // 4: the bar
        const p = S.p(4, 0.7, 0, back);
        E.emoji(c, '🏁', cx, RY + 180, 80, clamp(p));
        E.txt(c, 'A modern cipher must stay', cx, RY + 300, { size: 32, w: 700, al: 'center', a: clamp(p) });
        E.txt(c, 'secure against all of these', cx, RY + 346, { size: 32, w: 700, al: 'center', col: C.orange, a: clamp(p) });
      }
    },
  };

  // ================================================================ SECURITY LEVELS
  SC.levels = {
    head: 'n bits of security ≈ {2ⁿ tries}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      // formula
      E.txt(c, 'n bits  →  about 2ⁿ guesses', 120, 250, { size: 40, w: 800, col: C.gold, a: a0, glow: 12 });
      // beat 1: doubling squares + rate chip
      const pd = S.p(1, 0.6);
      const steps = clamp(Math.floor((t - S.b(1)) / 0.45), 0, 6);
      if (pd > 0) {
        let x = 120;
        for (let k = 0; k <= steps; k++) {
          const n = 1 << k;
          const cols = Math.ceil(Math.sqrt(n)), rowsN = Math.ceil(n / cols);
          const sz = Math.min(10, 40 / cols);
          for (let j = 0; j < n; j++) {
            c.save(); c.globalAlpha *= pd * 0.9; c.fillStyle = C.gold;
            c.fillRect(x + (j % cols) * (sz + 2), 300 + Math.floor(j / cols) * (sz + 2), sz, sz); c.restore();
          }
          E.txt(c, '×2', x + cols * (sz + 2) + 8, 300 + 18, { size: 16, w: 700, col: C.dim, a: pd * (k < steps ? 1 : 0) });
          x += cols * (sz + 2) + 42;
          void rowsN;
        }
        E.txt(c, '+1 bit = twice the work', x + 10, 322, { size: 22, w: 700, col: C.gold, a: pd });
      }
      E.chip(c, 1560, 250, 'attacker: 10¹² guesses / second', { col: C.gold, size: 24, a: S.pw(1, 'a trillion', 0.6), hollow: true, glow: false });
      // bars (log scale = proportional to bits)
      const rows = [
        [40, '≈ 1 second', 'forty', C.red],
        [64, '≈ 7 months', 'sixty-four', C.orange],
        [80, '≈ 38,000 years', 'eighty', C.gold],
        [128, '≈ 10¹⁹ years', 'one twenty-eight', C.mint],
      ];
      const X0 = 300, PX = 9.4, Y0 = 420;
      rows.forEach((r, i) => {
        const k = i < 3 ? 2 : 3;
        const p = S.pw(k, r[2], 0.9, 0, ease.inOut);
        if (p <= 0) return;
        const y = Y0 + i * 92;
        E.txt(c, '2' + sup(r[0]), X0 - 30, y + 26, { size: 34, w: 800, al: 'right', col: r[3], a: a0 });
        const w = r[0] * PX * p;
        c.save(); c.shadowColor = r[3]; c.shadowBlur = 14;
        E.rr(c, X0, y, w, 52, 10); c.fillStyle = rgba(r[3], 0.75); c.fill(); c.restore();
        E.txt(c, r[1], X0 + w + 20, y + 26, { size: 28, w: 700, col: C.ink, a: clamp(p * 1.5 - 0.5) });
      });
      // age of the universe marker for 128
      const pu = S.pw(3, 'age of the universe', 0.6);
      E.txt(c, 'the universe: ≈ 1.4 × 10¹⁰ years old', X0 + 128 * PX + 20, Y0 + 3 * 92 + 76, { size: 20, w: 600, col: C.dim, a: pu });
      // beat 4: targets
      const p4 = S.p(4, 0.6);
      [[112, 'NIST minimum', C.dim], [128, 'usual target', C.mint]].forEach((m, i) => {
        const x = X0 + m[0] * PX;
        c.save(); c.globalAlpha *= p4; c.strokeStyle = m[2]; c.lineWidth = 2; c.setLineDash([6, 6]);
        c.beginPath(); c.moveTo(x, Y0 - 20); c.lineTo(x, Y0 + 4 * 92 - 10); c.stroke(); c.restore();
        E.chip(c, x + (i === 0 ? -70 : 70), Y0 - 30, m[0] + ': ' + m[1], { col: m[2] === C.dim ? C.blue : C.mint, size: 20, a: p4 * S.pw(4, i === 0 ? 'Nist' : 'usual target', 0.5) });
      });
    },
  };
  function sup(n) { const m = '⁰¹²³⁴⁵⁶⁷⁸⁹'; return String(n).split('').map((d) => m[+d]).join(''); }

  // ================================================================ ENTROPY
  SC.entropy = {
    head: 'Entropy: how many {equally likely} choices?',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      E.txt(c, 'entropy  =  log₂( number of equally likely choices )', 960, 250, { size: 36, w: 700, al: 'center', col: C.gold, a: a0, glow: 10 });
      const rows = [
        ['random 4-digit PIN', '10⁴', 13.3, 1, 'four digit'],
        ['8 random lowercase letters', '26⁸', 37.6, 2, 'Eight random lowercase'],
        ['8 random printable chars', '94⁸', 52.4, 2, 'ninety-four'],
        ['16 random bytes', '2¹²⁸', 128, 3, 'Sixteen random bytes'],
      ];
      const dim = S.p(4, 0.5);
      const X = 130, Y = 300, RH = 76, BX = 820, PX = 6.6;
      E.txt(c, 'SECRET', X + 10, Y, { size: 17, w: 800, col: C.faint, ls: 2, a: a0 * S.p(1) });
      E.txt(c, 'CHOICES', 640, Y, { size: 17, w: 800, col: C.faint, ls: 2, a: a0 * S.p(1) });
      E.txt(c, 'BITS', BX, Y, { size: 17, w: 800, col: C.faint, ls: 2, a: a0 * S.p(1) });
      rows.forEach((r, i) => {
        const p = S.pw(r[3], r[4], 0.8, 0, ease.inOut);
        if (p <= 0) return;
        const y = Y + 30 + i * RH;
        const a = clamp(p * 2) * (1 - 0.6 * dim);
        E.txt(c, r[0], X + 10, y + 26, { size: 27, w: 700, a });
        E.txt(c, r[1], 640, y + 26, { size: 30, w: 700, mono: true, col: C.gold, a });
        const w = r[2] * PX * p;
        c.save(); c.globalAlpha *= a; c.shadowColor = C.gold; c.shadowBlur = 12;
        E.rr(c, BX, y + 4, w, 44, 9); c.fillStyle = rgba(i === 3 ? C.mint : C.gold, 0.7); c.fill(); c.restore();
        E.txt(c, '≈ ' + (r[2] % 1 ? r[2].toFixed(1) : r[2]), BX + w + 16, y + 26, { size: 26, w: 800, col: i === 3 ? C.mint : C.ink, a });
      });
      E.chip(c, BX + 128 * PX - 60, Y + 30 + 3 * RH + 84, "that's a token", { col: C.mint, size: 22, a: S.pw(3, "That's a token", 0.5) * (1 - dim) });
      // beat 4: looks long vs really
      if (dim > 0) {
        const PXL = 300, PY = 710;
        E.panel(c, PXL, PY - 30, 1320, 170, { tint: C.red, a: dim, r: 18, fill: 'rgba(10,13,18,0.92)', stroke: rgba(C.red, 0.6) });
        E.txt(c, 'token = "ts-20261215-2359-" + millis', PXL + 40, PY + 4, { size: 26, w: 600, mono: true, col: C.ink, a: dim });
        E.txt(c, 'looks like 30 characters…', PXL + 40, PY + 50, { size: 26, w: 700, col: C.dim, a: dim });
        const p2 = S.pw(4, 'looks long', 0.6, 0.6);
        E.txt(c, '…but if the minute is known: 60,000 choices ≈ 16 bits', PXL + 40, PY + 95, { size: 26, w: 700, col: C.red, a: p2 });
        E.txt(c, 'entropy = how it was chosen, not how long it looks', 960, 892, { size: 24, w: 700, al: 'center', col: C.gold, a: S.pw(4, 'not how long', 0.6) });
      }
    },
  };

  // ================================================================ PRNG: java.util.Random
  const SEQ42 = [30, 63, 48, 84, 70, 25];
  const VICTIM = ['-1637959697', '849724101', '-647640901', '768585060', '-900293998', '853876077'];
  SC.prng = {
    head: '{java.util.Random}: a formula, not a secret',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      // beat 0: seed -> formula -> outputs
      const p0 = (1 - S.p(1, 0.5) * 0.0);
      const top = 250;
      E.node(c, 120, top, 220, 110, 'seed', { col: C.pink, sub: '48-bit state', a: a0 * p0 });
      E.arrow(c, [[350, top + 55], [440, top + 55]], S.p(0, 0.6, 0.5), { col: C.pink, lw: 3, a: a0 });
      E.codeCard(c, ['state = (state × 25214903917 + 11) mod 2⁴⁸', 'output = top 32 bits of state'], 450, top - 2, 640, { size: 21, a: a0 * S.p(0, 0.6, 0.5), col: C.pink });
      const pr = S.pw(0, 'into a sequence', 0.6);
      E.arrow(c, [[1100, top + 55], [1170, top + 55]], pr, { col: C.pink, lw: 3, a: a0 });
      E.txt(c, '30  63  48  84  70  25 …', 1190, top + 55, { size: 28, w: 700, mono: true, col: C.ink, a: a0 * pr });
      // beat 1: same seed, same sequence
      const p1 = S.p(1, 0.6) * (1 - S.p(2, 0.5) * 0.7);
      ['new Random(42)', 'new Random(42)'].forEach((lab, i) => {
        const y = 440 + i * 70;
        E.txt(c, lab, 120, y, { size: 24, w: 600, mono: true, col: C.pink, a: p1 });
        SEQ42.forEach((n, j) => {
          const q = clamp((t - S.b(1) - 0.3 - j * 0.25) / 0.3);
          E.txt(c, String(n), 420 + j * 70, y, { size: 26, w: 700, mono: true, al: 'center', a: p1 * q });
        });
      });
      E.chip(c, 560, 600, '✓ repeatable: simulations, tests', { col: C.mint, size: 22, a: p1 * S.pw(1, 'great for', 0.5) });
      // beat 2: attacker sees two outputs and predicts
      const p2 = S.p(2, 0.6);
      if (p2 > 0) {
        const X = 900, Y = 400, W = 920, H = 330;
        E.panel(c, X, Y, W, H, { tint: C.red, a: p2, r: 18 });
        E.emoji(c, '🕵️', X + 50, Y + 44, 36, p2);
        E.txt(c, 'ATTACKER', X + 86, Y + 44, { size: 18, w: 800, col: C.red, ls: 3, a: p2 });
        const tSee = S.w(2, 'From two outputs');
        const tRe = S.w(2, 'rebuilds the state');
        const tPred = S.w(2, 'predicts every');
        VICTIM.forEach((v, j) => {
          const y = Y + 100 + j * 36;
          const seen = j < 2;
          const q = seen ? clamp((t - tSee - j * 0.3) / 0.4) : clamp((t - tPred - (j - 2) * 0.35) / 0.4);
          E.txt(c, (seen ? 'sees     ' : 'predicts ') , X + 40, y, { size: 20, w: 600, mono: true, col: seen ? C.dim : C.red, a: p2 * q });
          E.txt(c, v, X + 360, y, { size: 22, w: 700, mono: true, al: 'right', col: seen ? C.ink : C.red, a: p2 * q });
          if (!seen) E.check(c, X + 390, y, 22, C.mint, clamp((t - tPred - (j - 2) * 0.35 - 0.3) / 0.3), p2);
        });
        // brute force of the 16 hidden bits
        const pb = clamp((t - tRe) / 1.6);
        E.txt(c, 'try the 2¹⁶ hidden low bits', X + 500, Y + 110, { size: 22, w: 600, col: C.dim, a: p2 * clamp((t - tSee) / 0.5) });
        E.panel(c, X + 500, Y + 140, 360, 30, { a: p2, r: 15, fill: 'rgba(231,229,224,0.05)', flat: true });
        c.save(); c.globalAlpha *= p2; E.rr(c, X + 504, Y + 144, 352 * pb, 22, 11); c.fillStyle = rgba(C.red, 0.8); c.fill(); c.restore();
        E.txt(c, Math.round(pb * 65536).toLocaleString('en-US') + ' / 65,536', X + 680, Y + 200, { size: 20, w: 600, mono: true, al: 'center', col: C.dim, a: p2 * clamp((t - tRe) / 0.4) });
        E.chip(c, X + 680, Y + 260, 'state found: instant', { col: C.red, size: 22, a: p2 * clamp((t - tRe - 1.6) / 0.4) });
      }
      // beat 3: the family of non-secure generators
      const p3 = S.p(3, 0.5);
      const gens = [['Random', 'Random'], ['Math.random()', 'Math dot random'], ['ThreadLocalRandom', 'ThreadLocal'], ['SplittableRandom', 'Splittable']];
      gens.forEach((g, i) => {
        const p = i === 0 ? p3 : S.pw(3, g[1], 0.5, 0, back);
        E.chip(c, 330 + i * 330 + (i > 1 ? 50 : 0), 800, '✗ ' + g[0], { col: C.red, size: 22, mono: true, a: clamp(p), s: 0.7 + 0.3 * p, hollow: true, glow: false });
      });
      E.txt(c, 'built for speed and statistics: none of them is for secrets', 760, 862, { size: 24, w: 700, al: 'center', col: C.red, a: S.pw(3, 'None of them', 0.5) });
    },
  };

  // ================================================================ CSPRNG
  SC.csprng = {
    head: 'A {CSPRNG} starts from real entropy',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const srcs = [['⌨️', 'key timing'], ['💽', 'interrupts'], ['🖱️', 'device events'], ['🔌', 'hardware RNG']];
      srcs.forEach((s, i) => {
        const y = 280 + i * 140;
        const p = clamp((t - 0.3 - i * 0.35) / 0.5);
        E.node(c, 110, y, 230, 110, s[1], { col: C.pink, icon: s[0], a: a0 * p, size: 20 });
        // particles to the pool
        for (let k = 0; k < 4; k++) {
          const u = ((t * 0.6 + k / 4 + i * 0.13) % 1);
          const pts = E.bez(345, y + 55, 520, 520, 16);
          const pp = E.pointAt(pts, u);
          E.dot(c, pp[0], pp[1], 5, C.pink, a0 * p * (1 - u * 0.5), 10);
        }
      });
      E.cyl(c, 530, 420, 200, 200, { col: C.violet, a: a0, glow: 18, label: 'OS entropy', fillP: 0.4 + 0.15 * Math.sin(t) });
      // DRBG
      const pd = S.p(1, 0.6);
      E.arrow(c, [[740, 520], [860, 520]], pd, { col: C.violet, lw: 3, a: a0 });
      if (pd > 0) E.gear(c, 960, 520, 70, t * 1.2, C.violet, pd);
      E.txt(c, 'DRBG', 960, 620, { size: 24, w: 800, al: 'center', col: C.violet, a: pd });
      E.txt(c, 'NIST SP 800-90A', 960, 652, { size: 18, w: 600, al: 'center', col: C.dim, a: pd });
      // outputs
      const po = S.p(1, 0.6, 0.6);
      const nOut = 7;
      for (let k = 0; k < nOut; k++) {
        const u = ((t * 0.35 + k / nOut) % 1);
        const x = lerp(1060, 1800, u);
        E.chip(c, x, 520, hexStr(4, k * 7 + Math.floor(t * 0.35 + k / nOut)), { col: C.pink, size: 19, mono: true, a: po * clamp(u * 6) * clamp((1 - u) * 6), hollow: true, glow: false });
      }
      // beat 2: unpredictable
      const p2 = S.p(2, 0.6);
      E.panel(c, 1140, 640, 640, 170, { tint: C.mint, a: p2, r: 18 });
      E.txt(c, 'seen: 3f9a  c012  77be  …', 1170, 690, { size: 24, w: 600, mono: true, col: C.dim, a: p2 });
      E.txt(c, 'next:  ????', 1170, 740, { size: 28, w: 800, mono: true, col: C.mint, a: p2 });
      E.txt(c, 'past outputs don\'t help', 1170, 784, { size: 20, w: 600, col: C.dim, a: p2 });
      const pj = S.pw(2, 'SecureRandom', 0.6, 0, back);
      E.chip(c, 1460, 330, 'java.security.SecureRandom', { col: C.mint, size: 28, mono: true, a: clamp(pj), s: 0.7 + 0.3 * pj });
    },
  };

  // ================================================================ JAVA
  const CODE = [
    'private static final SecureRandom RNG = new SecureRandom();',
    '',
    'static String newToken() {',
    '    byte[] bytes = new byte[32];          // 256 bits',
    '    RNG.nextBytes(bytes);',
    '    return Base64.getUrlEncoder().withoutPadding()',
    '                 .encodeToString(bytes);  // 43 chars',
    '}',
    '',
    'UUID id = UUID.randomUUID();              // version 4',
  ];
  SC.java = {
    head: 'Tokens with {SecureRandom}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const hl = {};
      if (S.f(0) > 0 && t < S.b(1)) hl[0] = S.col;
      if (t >= S.b(1) && t < S.b(2)) { hl[3] = S.col; hl[4] = S.col; hl[5] = S.col; hl[6] = S.col; }
      if (t >= S.b(2)) hl[9] = S.col;
      const reveal = t < S.b(1) ? 60 : t < S.b(2) ? 340 : 999;
      E.codeCard(c, CODE, 90, 230, 900, { size: 20, title: 'Tokens.java', hl, hlW: 860, col: S.col, glow: true, a: a0, reveal: Math.floor(lerp(0, reveal, S.at(0, 1.2, ease.lin))) + (t > S.b(1) ? Math.floor(clamp((t - S.b(1)) / 1.5) * 300) : 0) });
      // beat 0 notes
      E.chip(c, 400, 690, 'one instance, reused · thread-safe', { col: C.pink, size: 21, hollow: true, glow: false, a: S.pw(0, 'reuse it', 0.5) });
      E.chip(c, 400, 745, "self-seeding: don't call setSeed", { col: C.pink, size: 21, hollow: true, glow: false, a: S.pw(0, 'seeds itself', 0.5) });
      // beat 1: 32 bytes -> base64url
      const X = 1050;
      const p1 = S.p(1, 0.6) * (1 - S.p(2, 0.5));
      if (p1 > 0) {
        E.txt(c, '32 RANDOM BYTES', X, 260, { size: 18, w: 800, col: C.pink, ls: 3, a: p1 });
        for (let i = 0; i < 32; i++) {
          const q = clamp((t - S.b(1) - 0.2 - i * 0.05) / 0.25);
          const x = X + (i % 8) * 92, y = 300 + Math.floor(i / 8) * 50;
          E.panel(c, x, y, 82, 40, { tint: C.pink, a: p1 * q, r: 8, flat: true });
          E.txt(c, hexStr(2, i + 50), x + 41, y + 20, { size: 20, w: 600, mono: true, al: 'center', a: p1 * q });
        }
        const pe = S.pw(1, 'U R L safe', 0.6);
        E.arrow(c, [[X + 360, 510], [X + 360, 570]], pe, { col: C.pink, lw: 3, a: p1 });
        E.txt(c, 'Base64 URL-safe, no padding', X + 380, 540, { size: 20, w: 600, col: C.dim, a: p1 * pe });
        E.txt(c, '3RntWrgw8c1BwLTTigJirsWwBr6IpJdfaY-KX9H_Ook', X + 360, 610, { size: 22, w: 600, mono: true, al: 'center', col: C.mint, a: p1 * pe });
        E.txt(c, '43 characters · 256 bits of entropy', X + 360, 656, { size: 21, w: 700, al: 'center', col: C.mint, a: p1 * S.pw(1, 'forty-three', 0.5) });
      }
      // beat 2-3: UUIDs
      const p2 = S.p(2, 0.6);
      if (p2 > 0) {
        E.txt(c, 'UUID.randomUUID()', X, 270, { size: 24, w: 700, mono: true, col: C.mint, a: p2 });
        E.rich(c, [['479a16d0-e1ce-', C.ink, 600], ['4', C.gold, 800], ['e65-bdb2-a7b91bb12c29', C.ink, 600]], X, 320, { size: 26, a: p2 });
        E.txt(c, '↑ version 4 · 122 random bits from a secure generator', X + 190, 362, { size: 19, w: 600, col: C.gold, a: p2 * S.pw(2, 'version four', 0.5) });
        E.chip(c, X + 160, 410, '✓ fine as an ID', { col: C.mint, size: 21, a: p2 * S.pw(2, 'Fine as an', 0.5) });
        const p3 = S.p(3, 0.6);
        E.txt(c, 'UUID.nameUUIDFromBytes("alice@example.com")', X, 500, { size: 20, w: 700, mono: true, col: C.red, a: p3 });
        ['run 1', 'run 2'].forEach((r, i) => {
          const q = S.pw(3, 'same input', 0.5, i * 0.5);
          E.txt(c, r, X, 550 + i * 44, { size: 20, w: 600, col: C.dim, a: p3 * q });
          E.txt(c, 'c160f8cc-69a4-30bf-ab03-62752353d060', X + 80, 550 + i * 44, { size: 22, w: 600, mono: true, col: C.ink, a: p3 * q });
        });
        E.chip(c, X + 300, 660, '✗ same input → same UUID: not random', { col: C.red, size: 22, a: p3 * S.pw(3, 'same U U I D', 0.5) });
      }
    },
  };

  // ================================================================ NAMES
  const NAMES = [
    ['🔑', 'KEY', 'SECRET', 'the secret itself; random from a CSPRNG; never shared with the attacker', C.red],
    ['🔢', 'NONCE', 'public', 'a number used once: must never repeat under the same key', C.cyan],
    ['▶️', 'IV', 'public', 'initialization vector: the starting value for an encryption mode', C.violet],
    ['🧂', 'SALT', 'public', 'random, stored next to each password, so equal passwords look different', C.gold],
  ];
  SC.names = {
    head: 'Four names: {key}, {nonce}, {IV}, {salt}',
    draw(c, S) {
      const t = S.t;
      const cw = 400, gap = 36, x0 = (E.W - (4 * cw + 3 * gap)) / 2, y = 250, h = 470;
      let cur = 0;
      for (let k = 0; k < 4; k++) if (t >= S.b(k)) cur = k;
      NAMES.forEach((n, i) => {
        const p = back(clamp((t - S.b(i) - 0.1) / 0.6));
        if (p <= 0) return;
        const x = x0 + i * (cw + gap);
        const a = clamp(p) * (cur === i ? 1 : 0.6);
        c.save(); c.translate(x + cw / 2, y + h / 2); c.scale(0.85 + 0.15 * p, 0.85 + 0.15 * p);
        E.panel(c, -cw / 2, -h / 2, cw, h, { tint: n[4], glow: cur === i ? n[4] : null, glowA: 0.6, a, r: 22 });
        E.emoji(c, n[0], 0, -h / 2 + 80, 66, a);
        E.txt(c, n[1], 0, -h / 2 + 170, { size: 40, w: 800, al: 'center', col: n[4], ls: 3, a });
        E.chip(c, 0, -h / 2 + 230, n[2], { col: n[2] === 'SECRET' ? C.red : C.mint, size: 22, a, hollow: n[2] !== 'SECRET', glow: false });
        E.para(c, n[3], 0, -h / 2 + 300, cw - 60, { size: 23, w: 600, col: C.ink, lh: 1.4, a, al: 'center' });
        c.restore();
      });
      // little mechanism under the current card
      const yy = 800;
      const win = (k) => S.p(k, 0.5) * (k === 3 ? 1 : 1 - S.p(k + 1, 0.4));
      {
        const a = win(1);
        [1, 2, 3, 4, 5].forEach((n, i) => {
          const q = clamp((t - S.b(1) - 0.4 - i * 0.3) / 0.3);
          E.chip(c, x0 + cw + gap + 50 + i * 75, yy, String(n), { col: C.cyan, size: 22, mono: true, a: a * q, w: 56 });
        });
        E.txt(c, 'never repeats', x0 + cw + gap + 450, yy, { size: 20, w: 700, col: C.cyan, a, al: 'center' });
      }
      {
        const a = win(3);
        const sx = x0 + 3 * (cw + gap) - 380;
        E.txt(c, 'hunter2 + salt a91f…  →  7c03 e4…', sx, yy - 22, { size: 21, w: 600, mono: true, col: C.ink, a });
        E.txt(c, 'hunter2 + salt 03bc…  →  e1f8 2d…', sx, yy + 18, { size: 21, w: 600, mono: true, col: C.ink, a: a * clamp((t - S.b(3) - 0.8) / 0.4) });
        E.txt(c, 'same password, different stored values', sx + 830, yy, { size: 20, w: 700, col: C.gold, a: a * clamp((t - S.b(3) - 1.4) / 0.4), al: 'right' });
      }
      {
        const a = win(0);
        E.txt(c, 'whoever has the key can read (or forge) everything', x0 + 20, yy, { size: 22, w: 700, col: C.red, a });
      }
      {
        const a = win(2);
        E.txt(c, 'not secret, but each mode has its own rules for it', x0 + 2 * (cw + gap) + cw / 2, yy, { size: 22, w: 700, col: C.violet, a, al: 'center' });
      }
    },
  };

  // ================================================================ WHERE YOU'LL MEET IT
  const MEET = [
    ['🍪', 'Session ID', 'Cookie: SID=Qm9vb…', 'session I Ds'],
    ['🔐', 'API key', 'Authorization: Bearer 7Hq…', 'A P I keys'],
    ['✉️', 'Reset link', '/reset?token=x8Kd…', 'password reset'],
    ['🛡️', 'CSRF token', '<input name=csrf value=…>', 'C surf'],
  ];
  SC.meet = {
    head: "Where you'll {meet it}",
    draw(c, S) {
      const t = S.t;
      const cw = 400, gap = 36, x0 = (E.W - (4 * cw + 3 * gap)) / 2, y = 240, h = 250;
      MEET.forEach((m, i) => {
        const p = S.pw(0, m[3], 0.6, 0, back);
        if (p <= 0) return;
        const x = x0 + i * (cw + gap);
        c.save(); c.translate(x + cw / 2, y + h / 2); c.scale(0.8 + 0.2 * p, 0.8 + 0.2 * p);
        E.panel(c, -cw / 2, -h / 2, cw, h, { tint: C.mint, glow: C.mint, glowA: 0.4, a: clamp(p), r: 20 });
        E.emoji(c, m[0], 0, -60, 56, clamp(p));
        E.txt(c, m[1], 0, 14, { size: 32, w: 800, al: 'center', col: C.mint, a: clamp(p) });
        E.txt(c, m[2], 0, 66, { size: 18, w: 500, mono: true, al: 'center', col: C.dim, a: clamp(p) });
        c.restore();
      });
      // beat 1: bearer secret: guessing loop
      const p1 = S.p(1, 0.6);
      if (p1 > 0) {
        E.emoji(c, '🕵️', 360, 600, 54, p1);
        const g = Math.floor((t - S.b(1)) * 8);
        E.txt(c, 'guess #' + (g * 977 + 1).toLocaleString('en-US') + ':  ' + hexStr(12, g + 5), 420, 600, { size: 26, w: 600, mono: true, col: C.ink, a: p1 });
        E.txt(c, '→ wrong', 905, 600, { size: 26, w: 700, col: C.red, a: p1 });
        E.txt(c, 'whoever guesses it becomes you', 1060, 600, { size: 26, w: 700, col: C.mint, a: S.pw(1, 'becomes you', 0.5) });
      }
      // beat 2: the rule
      const rules = [['✓ SecureRandom', C.mint, 'SecureRandom'], ['✓ ≥ 128 bits', C.mint, 'at least'], ['✗ Random', C.red, 'never from Random'], ['✗ the clock', C.red, 'the clock']];
      rules.forEach((r, i) => {
        const p = S.pw(2, r[2], 0.5, 0, back);
        E.chip(c, 380 + i * 390, 760, r[0], { col: r[1], size: 28, a: clamp(p), s: 0.7 + 0.3 * p });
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
        ['🎯', 'Goals', 'confidentiality · integrity · availability · authenticity · non-repudiation', C.cyan],
        ['😈', 'Attacker', 'active, knows the algorithm, chooses inputs', C.orange],
        ['🎲', 'Secrets', '128 bits, from SecureRandom, never Random', C.pink],
      ];
      items.forEach((it, i) => {
        const p = back(clamp((t - S.b(i) - 0.1) / 0.6));
        if (p <= 0) return;
        const y = 260 + i * 190;
        c.save(); c.translate(960, y + 75); c.scale(0.85 + 0.15 * p, 0.85 + 0.15 * p);
        E.panel(c, -760, -75, 1520, 150, { tint: it[3], glow: it[3], glowA: 0.5, a: clamp(p), r: 22 });
        E.emoji(c, it[0], -680, 0, 60, clamp(p));
        E.txt(c, it[1], -600, -22, { size: 24, w: 800, col: it[3], ls: 3, a: clamp(p) });
        E.txt(c, it[2], -600, 22, { size: 32, w: 700, a: clamp(p) });
        c.restore();
      });
    },
  };
})();
