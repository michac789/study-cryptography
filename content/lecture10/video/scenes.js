/* Lecture 10 video scenes (Passwords & Key Derivation). Registered with LV.def(10); see tools/video/README.md.
   Each scene: draw(c, S, E). Every frame is a pure function of S.t. */
(function () {
  'use strict';
  const SC = window.LV.def(10);
  const E = window.ENGINE;
  const { C, clamp, lerp, ease, rnd, rgba, mixc } = E;
  const back = ease.back;
  const HEX = '0123456789abcdef';
  const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const hexStr = (n, seed) => { let s = ''; for (let i = 0; i < n; i++) s += HEX[Math.floor(rnd(i, seed) * 16)]; return s; };
  const b64Str = (n, seed) => { let s = ''; for (let i = 0; i < n; i++) s += B64[Math.floor(rnd(i, seed) * 64)]; return s; };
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
    if (o.line2) E.txt(c, o.line2, 0, -h / 2 + 34 + (o.gap || 40) + 34, { size: o.size2 || 20, w: 600, al: 'center', a, col: C.dim });
    c.restore();
  }
  // a header row + data rows drawn as text columns; cols = [{x, al}]
  function rowText(c, cols, vals, y, o = {}) {
    vals.forEach((v, i) => {
      if (v == null || v === '') return;
      const cc = cols[i];
      E.txt(c, v, cc.x, y, { size: o.size || 20, w: o.w || 600, mono: cc.mono, al: cc.al || 'left', col: (o.cols && o.cols[i]) || o.col || C.ink, a: o.a == null ? 1 : o.a });
    });
  }
  // falling columns of characters (background texture)
  function rain(c, t, o) {
    const n = o.n || 28, a0 = o.a == null ? 1 : o.a;
    for (let i = 0; i < n; i++) {
      const x = 80 + (i / (n - 1)) * (E.W - 160) + (rnd(i, 3) - 0.5) * 30;
      const sp = 40 + rnd(i, 4) * 60;
      const len = 6 + Math.floor(rnd(i, 5) * 6);
      const y0 = ((rnd(i, 6) * 1400 + t * sp) % 1400) - 300;
      for (let k = 0; k < len; k++) {
        const y = y0 - k * 34;
        if (y < -20 || y > 1100) continue;
        const ch = B64[Math.floor(rnd(i * 31 + k + Math.floor(t * 2 + rnd(i, 7) * 9), 8) * 64)];
        const col = i % 3 === 0 ? C.cyan : i % 3 === 1 ? C.mint : C.pink;
        E.txt(c, ch, x, y, { size: 18, w: 500, mono: true, al: 'center', col, a: a0 * (k === 0 ? 0.55 : 0.22 * (1 - k / len)) });
      }
    }
  }
  // progressive code reveal over beats: ranges = line index where each beat's reveal ends
  function reveal(S, lines, ends, k, d) {
    const lens = lines.map((l) => l.length + 1);
    const upto = (n) => lens.slice(0, n).reduce((s, v) => s + v, 0);
    const prev = k === 0 ? 0 : upto(ends[k - 1]);
    return Math.floor(lerp(prev, upto(ends[k]), clamp((S.t - S.b(k)) / (d || 1.4))));
  }
  // a side note card (kicker in mono + one dim line), popping in
  function note(c, x, y, w, title, line, col, p, on) {
    if (p <= 0) return;
    c.save(); c.translate(x + w / 2, y + 55); c.scale(0.8 + 0.2 * p, 0.8 + 0.2 * p);
    E.panel(c, -w / 2, -60, w, 120, { tint: col, a: clamp(p) * (on ? 1 : 0.55), r: 18 });
    E.txt(c, title, -w / 2 + 28, -18, { size: 22, w: 800, col, a: clamp(p), mono: true });
    E.txt(c, line, -w / 2 + 28, 22, { size: 20, w: 600, col: C.dim, a: clamp(p) });
    c.restore();
  }

  // ================================================================ TITLE
  SC.title = {
    noHeader: true,
    draw(c, S) {
      const t = S.t;
      rain(c, t, { a: 0.8 * S.at(0, 1.5) });
      const pk = S.at(0.15, 0.8);
      E.txt(c, 'CRYPTOGRAPHY FOR PROGRAMMERS  ·  LECTURE 10', E.W / 2, 228 - (1 - pk) * 10, { size: 24, w: 700, al: 'center', col: C.cyan, ls: 6, a: pk });
      const lines = ['Passwords &', 'Key Derivation'];
      let k = 0;
      lines.forEach((title, li) => {
        const size = 104;
        const total = E.measure(c, title, size, 800);
        let x = E.W / 2 - total / 2;
        for (let i = 0; i < title.length; i++, k++) {
          const ch = title[i];
          const w = E.measure(c, ch, size, 800);
          const p = back(clamp((t - 0.3 - k * 0.025) / 0.6));
          const col = mixc(mixc(C.cyan, C.gold, clamp(k / 11)), C.pink, clamp((k - 11) / 14));
          c.save();
          c.translate(x + w / 2, 340 + li * 118 + (1 - p) * 40);
          c.scale(0.6 + 0.4 * p, 0.6 + 0.4 * p);
          E.txt(c, ch, 0, 0, { size, w: 800, al: 'center', col, a: clamp(p), glow: 26, glowCol: rgba(col, 0.6) });
          c.restore();
          x += w;
        }
      });
      c.save();
      const ul = S.at(1.0, 1.2, ease.inOut);
      const g = c.createLinearGradient(E.W / 2 - 520, 0, E.W / 2 + 520, 0);
      g.addColorStop(0, rgba(C.cyan, 0)); g.addColorStop(0.5, rgba(C.gold, 0.9)); g.addColorStop(1, rgba(C.pink, 0));
      c.fillStyle = g; c.fillRect(E.W / 2 - 520 * ul, 536, 1040 * ul, 3);
      c.restore();
      const qs = [
        ['🔑', 'The weakest secret', 'weakest', C.cyan],
        ['🧂', 'Store passwords safely', 'store them', C.gold],
        ['🗝️', 'Turn secrets into keys', 'into keys', C.pink],
      ];
      qs.forEach((q, i) => {
        const p = back(clamp((t - S.w(0, q[2]) + 0.5) / 0.6));
        if (p <= 0) return;
        const x = 390 + i * 570, y = 730;
        c.save(); c.translate(x, y); c.scale(0.7 + 0.3 * p, 0.7 + 0.3 * p);
        E.panel(c, -230, -80, 460, 160, { tint: q[3], glow: q[3], glowA: 0.6, a: clamp(p), r: 24 });
        E.emoji(c, q[0], 0, -28, 52, clamp(p));
        E.txt(c, q[1], 0, 42, { size: 28, w: 700, al: 'center', a: clamp(p) });
        c.restore();
      });
    },
  };

  // ================================================================ BREACH
  SC.breach = {
    head: 'Sooner or later, the {user table leaks}',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 2);
      const a0 = S.at(0, 0.6);
      // the users table
      E.panel(c, 100, 220, 760, 420, { tint: C.cyan, a: a0, r: 22 });
      E.txt(c, 'TABLE users', 130, 258, { size: 19, w: 800, col: C.cyan, ls: 3, a: a0 });
      const cols = [{ x: 140 }, { x: 330, mono: true }];
      rowText(c, cols, ['email', 'password_hash'], 310, { size: 19, w: 700, col: C.dim, a: a0 });
      const users = ['alice@mail.com', 'bob@mail.com', 'carol@mail.com', 'dave@mail.com', 'erin@mail.com'];
      users.forEach((u, i) => {
        const q = S.p(0, 0.5, 0.15 * i);
        rowText(c, cols, [u.split('@')[0], hexStr(32, 11 + i) + '…'], 360 + i * 54, { size: 20, a: q * a0, cols: [C.ink, C.cyan] });
      });
      // three ways it leaks
      const leaks = [['💾', 'a backup', 'a backup'], ['💉', 'SQL injection', 'sequel injection'], ['🗑️', 'a misplaced dump', 'misplaced dump']];
      leaks.forEach((l, i) => {
        const q = S.pw(0, l[2], 0.5, 0, back);
        if (q <= 0) return;
        const x = 210 + i * 270;
        E.emoji(c, l[0], x - 70, 700, 34, clamp(q));
        E.chip(c, x + 30, 700, l[1], { col: C.orange, size: 20, a: clamp(q), s: 0.7 + 0.3 * q });
      });
      // the dump flies to the attacker
      const pf = S.pw(1, 'offline', 0.9, 0, ease.inOut);
      const pts = [[870, 430], [1000, 430]];
      E.arrow(c, pts, S.p(1, 0.6), { col: C.pink, lw: 3 });
      if (pf > 0 && pf < 1) {
        const x = lerp(700, 1300, pf), y = 430 - Math.sin(pf * Math.PI) * 80;
        E.emoji(c, '📦', x, y, 44, 1);
      }
      const p1 = S.p(1, 0.6);
      E.panel(c, 1020, 220, 800, 420, { tint: C.pink, glow: k === 1 ? C.pink : null, glowA: 0.4, a: p1, r: 22 });
      E.txt(c, "ATTACKER'S OWN MACHINE, OFFLINE", 1050, 258, { size: 19, w: 800, col: C.pink, ls: 3, a: p1 });
      E.emoji(c, '🦹', 1140, 360, 64, p1);
      E.emoji(c, '📦', 1140, 470, 44, clamp(pf * 3 - 2));
      E.txt(c, 'every hash, forever', 1140, 530, { size: 19, w: 600, col: C.dim, al: 'center', a: clamp(pf * 3 - 2) });
      const gone = [['no login page', 'login page'], ['no rate limit', 'rate limit'], ['no lockout', 'account lockout']];
      gone.forEach((g, i) => {
        const q = S.pw(1, g[0], 0.5, 0, back);
        if (q <= 0) return;
        const y = 330 + i * 90;
        E.txt(c, g[1], 1300, y, { size: 26, w: 700, a: clamp(q) });
        const w = E.measure(c, g[1], 26, 700);
        c.save(); c.globalAlpha *= clamp(q); c.strokeStyle = C.red; c.lineWidth = 4;
        c.beginPath(); c.moveTo(1296, y + 2); c.lineTo(1296 + (w + 8) * clamp(q), y + 2); c.stroke(); c.restore();
        E.cross(c, 1260, y, 16, C.red, clamp(q), 1);
      });
      // beat 2: the guessing loop
      const p2 = S.pw(1, 'no lockout', 0.6, 0.6);
      E.panel(c, 300, 760, 1320, 130, { tint: C.gold, glow: C.gold, glowA: 0.4, a: p2, r: 22 });
      E.txt(c, 'THE OFFLINE LOOP: HOW FAST CAN IT RUN?', 960, 792, { size: 19, w: 800, al: 'center', col: C.gold, ls: 3, a: p2 });
      const steps = ['guess', 'hash it', 'compare with every stolen hash', 'next guess'];
      const ws = steps.map((s) => E.measure(c, s, 25, 700));
      const gap = 90;
      let sx = 960 - (ws.reduce((a, b) => a + b, 0) + gap * 3) / 2;
      steps.forEach((s, i) => {
        const on = Math.floor((t * 3) % 4) === i;
        E.txt(c, s, sx, 845, { size: 25, w: 700, col: on ? C.gold : C.ink, a: p2 });
        if (i < 3) E.txt(c, '→', sx + ws[i] + gap / 2, 845, { size: 26, w: 700, al: 'center', col: C.dim, a: p2 });
        sx += ws[i] + gap;
      });
    },
  };

  // ================================================================ GPU MATH
  SC.gpu = {
    head: 'A fast hash means fast {guessing}',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      const a0 = S.at(0, 0.6);
      // the password space
      E.panel(c, 100, 220, 560, 470, { tint: C.cyan, a: a0, r: 22 });
      E.txt(c, 'THE GUESSES', 130, 258, { size: 19, w: 800, col: C.cyan, ls: 3, a: a0 });
      const pe = S.pw(0, 'eight lowercase', 0.6);
      for (let i = 0; i < 8; i++) {
        const ch = String.fromCharCode(97 + Math.floor(rnd(i + Math.floor(t * 8) * 13, 5) * 26));
        cell(c, 130 + i * 62, 300, 54, 70, ch, C.cyan, pe, { size: 30 });
      }
      E.txt(c, '8 letters, a to z', 380, 400, { size: 20, w: 600, col: C.dim, al: 'center', a: pe });
      const p26 = S.pw(0, '26 to the eighth', 0.6);
      E.txt(c, '26^8', 380, 480, { size: 52, w: 800, mono: true, al: 'center', col: C.ink, a: p26 });
      const pb = S.pw(0, '200 billion', 0.6, 0, back);
      E.txt(c, '≈ 2.1 × 10^11', 380, 570, { size: 40, w: 800, mono: true, al: 'center', col: C.cyan, a: clamp(pb), glow: 14, glowCol: rgba(C.cyan, 0.5) });
      E.txt(c, 'about 200 billion passwords', 380, 630, { size: 21, w: 600, al: 'center', col: C.dim, a: clamp(pb) });
      // the GPU
      const pg = S.pw(1, 'graphics card', 0.6);
      E.panel(c, 700, 220, 520, 470, { tint: C.orange, glow: k === 1 ? C.orange : null, glowA: 0.4, a: pg, r: 22 });
      E.txt(c, 'ONE GRAPHICS CARD', 730, 258, { size: 19, w: 800, col: C.orange, ls: 3, a: pg });
      for (let r = 0; r < 6; r++) for (let q = 0; q < 12; q++) {
        const i = r * 12 + q;
        const on = rnd(i + Math.floor(t * 10) * 97, 9) > 0.45;
        E.dot(c, 750 + q * 37, 310 + r * 34, 11, on ? C.orange : C.faint, pg * (on ? 0.9 : 0.35), on);
      }
      const pt = S.pw(1, 'ten billion', 0.6, 0, back);
      E.txt(c, '≈ 10^10', 960, 560, { size: 46, w: 800, mono: true, al: 'center', col: C.orange, a: clamp(pt) });
      E.txt(c, 'SHA-256 hashes per second', 960, 620, { size: 21, w: 600, al: 'center', col: C.dim, a: clamp(pt) });
      // the result
      const p2 = S.p(2, 0.6);
      E.panel(c, 1260, 220, 560, 470, { tint: C.pink, glow: k === 2 ? C.pink : null, glowA: 0.5, a: p2, r: 22 });
      E.txt(c, 'TIME TO TRY THEM ALL', 1290, 258, { size: 19, w: 800, col: C.pink, ls: 3, a: p2 });
      E.txt(c, '2.1 × 10^11 ÷ 10^10', 1540, 330, { size: 28, w: 700, mono: true, al: 'center', col: C.ink, a: p2 });
      const run = clamp((t - S.b(2)) / 2.4);
      const secs = Math.round(21 * run);
      E.txt(c, secs + ' s', 1540, 450, { size: 96, w: 800, al: 'center', col: C.pink, a: p2, glow: 20, glowCol: rgba(C.pink, 0.6) });
      cell(c, 1310, 540, 460, 26, '', C.pink, p2, { fillA: 0.08, r: 13 });
      cell(c, 1310, 540, Math.max(26, 460 * run), 26, '', C.pink, p2 * (run > 0 ? 1 : 0), { fillA: 0.6, r: 13 });
      E.txt(c, 'every 8-letter password: cracked', 1540, 620, { size: 21, w: 600, al: 'center', col: C.dim, a: p2 * clamp(run * 3 - 2) });
      const pw = S.pw(2, 'wrong tool', 0.6, 0, back);
      E.chip(c, 960, 800, 'for passwords, a fast hash helps the attacker', { col: C.pink, size: 30, a: clamp(pw), s: 0.7 + 0.3 * pw });
    },
  };

  // ================================================================ SALT
  SC.salt = {
    head: 'A {salt} makes equal passwords look different',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 4);
      const a0 = S.at(0, 0.6);
      const salted = S.pw(2, '16 random bytes', 0.8);
      E.panel(c, 100, 220, 1040, 440, { tint: S.col, a: a0, r: 22 });
      E.txt(c, salted > 0.5 ? 'STORED: SALT + SLOW HASH' : 'STORED: SHA-256(password)', 130, 258, { size: 19, w: 800, col: S.col, ls: 3, a: a0 });
      const cols = [{ x: 140 }, { x: 300 }, { x: 490, mono: true }, { x: 760, mono: true }];
      rowText(c, cols, ['user', 'password', salted > 0.5 ? 'salt (public)' : '', salted > 0.5 ? 'hash(salt, password)' : 'stored hash'], 310, { size: 19, w: 700, col: C.dim, a: a0 });
      const users = [['alice', 'sunshine', 'a941a4c4fd0c01cd…'], ['bob', 'hunter2', 'f52fbd32b2b3b86f…'], ['carol', 'sunshine', 'a941a4c4fd0c01cd…']];
      const pSame = S.pw(0, 'sunshine', 0.5) * (1 - salted);
      users.forEach((u, i) => {
        const y = 375 + i * 80;
        const q = S.p(0, 0.5, 0.2 * i);
        const same = i !== 1;
        if (same && pSame > 0) cell(c, 120, y - 30, 1000, 60, '', C.red, pSame * 0.9, { fillA: 0.12 });
        const hash = salted > 0.5 ? hexStr(16, 40 + i) + '…' : u[2];
        rowText(c, cols, [u[0], u[1], salted > 0.5 ? hexStr(16, 30 + i) : '', hash], y, { size: 21, a: q * a0, cols: [C.ink, C.dim, C.violet, salted > 0.5 ? C.mint : (same ? mixc(C.cyan, C.red, pSame) : C.cyan)] });
      });
      E.txt(c, 'same password → same hash: crack one, get both', 620, 620, { size: 22, w: 700, col: C.red, al: 'center', a: pSame });
      E.txt(c, 'equal passwords, unrelated hashes', 620, 620, { size: 22, w: 700, col: C.mint, al: 'center', a: S.pw(2, 'different hashes', 0.5) });
      // precomputed table
      const p1 = S.pw(1, 'in advance', 0.6);
      const dead = S.pw(2, 'useless', 0.5);
      E.panel(c, 1180, 220, 640, 440, { tint: C.red, a: p1 * (1 - 0.5 * dead), r: 22 });
      E.txt(c, 'PRECOMPUTED TABLE', 1210, 258, { size: 19, w: 800, col: C.red, ls: 3, a: p1 * (1 - 0.5 * dead) });
      const pre = [['123456', '8d969eef6eca…'], ['password', '5e884898da28…'], ['qwerty', '65e84be33532…'], ['sunshine', 'a941a4c4fd0c…'], ['…', 'millions more']];
      const look = S.pw(1, 'looks up', 0.6);
      pre.forEach((r, i) => {
        const y = 315 + i * 62;
        const hot = i === 3 && look > 0 && salted < 0.5;
        if (hot) cell(c, 1200, y - 26, 600, 52, '', C.red, look, { fillA: 0.25, glow: 0.8 });
        rowText(c, [{ x: 1220, mono: true }, { x: 1440, mono: true }], r, y, { size: 21, a: p1 * S.p(1, 0.4, 0.1 * i) * (1 - 0.5 * dead), cols: [C.ink, C.dim] });
      });
      if (dead > 0) {
        c.save(); c.globalAlpha *= dead; c.strokeStyle = C.red; c.lineWidth = 6;
        c.beginPath(); c.moveTo(1220, 260); c.lineTo(1220 + 560 * dead, 620); c.moveTo(1780, 260); c.lineTo(1780 - 560 * dead, 620); c.stroke(); c.restore();
      }
      E.arrow(c, [[1180, 455], [1000, 455]], look * (1 - salted), { col: C.red, lw: 3 });
      // takeaways
      const tk = [
        ['each user attacked separately', 'separately', C.mint],
        ["salt isn't secret", "isn't secret", C.violet],
        ["it doesn't slow a single guess", 'slow down', C.gold],
      ];
      tk.forEach((x, i) => {
        const q = S.pw(3, x[1], 0.5, 0, back);
        E.chip(c, 360 + i * 600, 760, x[0], { col: x[2], size: 25, a: clamp(q), s: 0.7 + 0.3 * q });
      });
      E.chip(c, 960, 850, 'new SecureRandom bytes per user, stored next to the hash', { col: S.col, size: 22, a: S.pw(2, '16 random bytes', 0.6) * (k >= 2 ? 1 : 0) });
      void t;
    },
  };

  // ================================================================ PEPPER
  SC.pepper = {
    head: 'A {pepper}: a secret key outside the database',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 2);
      const a0 = S.at(0, 0.6);
      const dim = 1;
      // the zones
      const pz = S.pw(0, 'outside the database', 0.6);
      E.panel(c, 1230, 230, 590, 400, { tint: C.cyan, a: a0 * dim, r: 22, dash: [8, 8] });
      E.txt(c, 'DATABASE', 1260, 268, { size: 19, w: 800, col: C.cyan, ls: 3, a: a0 * dim });
      E.cyl(c, 1430, 330, 200, 200, { col: C.cyan, label: 'users', fillP: 0.6, a: a0 * dim });
      E.txt(c, 'salt, hash', 1530, 580, { size: 20, w: 600, col: C.dim, al: 'center', a: a0 * dim });
      E.panel(c, 440, 210, 300, 140, { tint: C.gold, glow: k === 0 ? C.gold : null, glowA: 0.5, a: pz * dim, r: 18 });
      E.emoji(c, '🔐', 500, 280, 44, pz * dim);
      E.txt(c, 'pepper', 545, 262, { size: 26, w: 800, col: C.gold, a: pz * dim });
      E.txt(c, 'secrets manager / HSM', 545, 300, { size: 17, w: 600, col: C.dim, a: S.pw(0, 'outside the database', 0.5, 0.4) * dim });
      // the flow
      const pf = S.pw(0, 'H mack', 0.6);
      const Y = 470;
      E.chip(c, 220, Y, 'password', { col: C.ink, size: 24, a: a0 * dim });
      E.arrow(c, [[300, Y], [430, Y]], pf, { col: S.col, lw: 3, a: dim });
      E.node(c, 440, Y - 55, 300, 110, 'HMAC', { col: C.gold, a: pf * dim, size: 26, sub: 'key = pepper' });
      E.arrow(c, [[590, 355], [590, Y - 60]], pf, { col: C.gold, lw: 3, a: dim });
      const ps = S.pw(0, 'slow hash', 0.6);
      E.arrow(c, [[750, Y], [830, Y]], ps, { col: S.col, lw: 3, a: dim });
      E.node(c, 840, Y - 55, 300, 110, 'slow hash', { col: S.col, a: ps * dim, size: 26, sub: '+ salt' });
      E.arrow(c, [[1150, Y], [1420, Y]], ps, { col: S.col, lw: 3, a: dim });
      // the stolen database
      const pd = S.pw(1, 'stolen database', 0.6);
      const px = lerp(1530, 1530, pd);
      E.emoji(c, '🦹', px - 120, 700, 56, pd * dim);
      E.arrow(c, [[px - 120, 660], [px - 40, 560]], pd, { col: C.pink, lw: 3, a: dim });
      const pc = S.pw(1, "can't even", 0.5, 0, back);
      E.txt(c, 'guess → ? (no pepper)', px - 60, 780, { size: 23, w: 700, col: C.pink, al: 'center', a: clamp(pc) * dim });
      E.cross(c, px - 60 - 150, 780, 16, C.red, clamp(pc), dim);
      // the caveats
      const cv = [
        ['🧂', 'An extra layer', 'keep the salt and slow hash too', 'extra layer', C.gold],
        ['🔓', 'Not a replacement', 'if the pepper leaks, only salted hashes remain', 'not a replacement', C.red],
      ];
      cv.forEach((v, i) => {
        const q = S.pw(1, v[3], 0.5, 0, back);
        if (q <= 0) return;
        const x = 120 + i * 380, y = 690;
        c.save(); c.globalAlpha *= clamp(q);
        E.panel(c, x, y, 340, 160, { tint: v[4], a: 1, r: 18 });
        E.emoji(c, v[0], x + 40, y + 45, 34, 1);
        E.txt(c, v[1], x + 70, y + 45, { size: 23, w: 800, col: v[4] });
        E.para(c, v[2], x + 22, y + 92, 300, { size: 20, w: 600, col: C.dim, lh: 1.3 });
        c.restore();
      });
      void t;
    },
  };

  // ================================================================ NEVER ENCRYPT
  SC.noencrypt = {
    head: 'Never store passwords {encrypted}',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 2);
      const a0 = S.at(0, 0.6);
      // left: encrypted
      const aL = a0 * (k === 1 ? 0.5 : 1);
      E.panel(c, 100, 220, 840, 560, { tint: C.red, glow: k === 0 ? C.red : null, glowA: 0.4, a: aL, r: 22 });
      E.txt(c, 'ENCRYPTED: AES(key, password)', 130, 258, { size: 19, w: 800, col: C.red, ls: 3, a: aL });
      E.chip(c, 230, 340, 'sunshine', { col: C.ink, size: 24, a: aL, mono: true });
      E.node(c, 400, 290, 200, 100, 'AES', { col: C.red, a: aL, size: 26, icon: '🔑' });
      E.chip(c, 790, 340, hexStr(12, 77), { col: C.cyan, size: 22, a: aL, mono: true });
      const pr = S.pw(0, 'reversible', 0.6);
      E.arrow(c, [[315, 325], [395, 325]], 1, { col: C.dim, lw: 3, a: aL });
      E.arrow(c, [[605, 325], [680, 325]], 1, { col: C.dim, lw: 3, a: aL });
      E.arrow(c, [[680, 362], [605, 362]], pr, { col: C.red, lw: 3, a: aL });
      E.arrow(c, [[395, 362], [315, 362]], pr, { col: C.red, lw: 3, a: aL });
      E.txt(c, 'decrypt: the way back is built in', 520, 440, { size: 22, w: 700, col: C.red, al: 'center', a: pr * aL });
      // the key is stolen
      const pk = S.pw(0, 'gets the key', 0.6);
      E.emoji(c, '🦹', 190, 560, 52, pk * aL);
      E.txt(c, 'attacker or insider', 190, 620, { size: 18, w: 600, col: C.dim, al: 'center', a: pk * aL });
      const spill = ['sunshine', 'hunter2', 'Tr0ub4dor&3', 'letmein!', 'Summer2024', 'p@ssw0rd'];
      spill.forEach((s, i) => {
        const q = S.pw(0, 'every password', 0.5, 0.12 * i, back);
        if (q <= 0) return;
        E.chip(c, 400 + (i % 3) * 190, 530 + Math.floor(i / 3) * 60, s, { col: C.pink, size: 20, a: clamp(q) * aL, mono: true, s: 0.7 + 0.3 * q });
      });
      const pu = S.pw(0, 'every password', 0.5, 0.9, back);
      E.emoji(c, '🌐', 380, 710, 30, clamp(pu) * aL);
      E.txt(c, 'reused on email, banking, shopping…', 410, 710, { size: 21, w: 700, col: C.pink, a: clamp(pu) * aL });
      // right: hashed
      const p2 = S.p(1, 0.6);
      E.panel(c, 980, 220, 840, 560, { tint: C.mint, glow: k === 1 ? C.mint : null, glowA: 0.4, a: p2, r: 22 });
      E.txt(c, 'HASHED: one-way, slow, salted', 1010, 258, { size: 19, w: 800, col: C.mint, ls: 3, a: p2 });
      E.chip(c, 1110, 340, 'sunshine', { col: C.ink, size: 24, a: p2, mono: true });
      E.node(c, 1260, 290, 240, 100, 'slow hash', { col: C.mint, a: p2, size: 26, sub: '+ salt' });
      E.arrow(c, [[1195, 340], [1255, 340]], p2, { col: C.mint, lw: 3 });
      E.arrow(c, [[1505, 340], [1560, 340]], p2, { col: C.mint, lw: 3 });
      E.chip(c, 1680, 340, hexStr(10, 78), { col: C.mint, size: 22, a: p2, mono: true });
      E.txt(c, 'no way back', 1380, 440, { size: 22, w: 700, col: C.mint, al: 'center', a: S.pw(1, 'one-way', 0.5) });
      // login check
      const pc = S.pw(1, 'check a guess', 0.6);
      E.txt(c, 'AT LOGIN', 1010, 520, { size: 18, w: 800, col: C.mint, ls: 3, a: pc });
      E.chip(c, 1120, 580, 'guess', { col: C.ink, size: 22, a: pc });
      E.arrow(c, [[1180, 580], [1250, 580]], pc, { col: C.mint, lw: 3 });
      E.chip(c, 1360, 580, 'slow hash', { col: C.mint, size: 22, a: pc });
      E.arrow(c, [[1450, 580], [1520, 580]], pc, { col: C.mint, lw: 3 });
      E.chip(c, 1640, 580, 'equal to stored?', { col: C.mint, size: 22, a: pc });
      E.check(c, 1640, 660, 30, C.mint, S.pw(1, 'salted hash', 0.5, 0, back), pc);
      E.chip(c, 960, 850, 'verify a guess; never recover the password', { col: C.mint, size: 28, a: S.pw(1, 'one-way', 0.6) });
      void t;
    },
  };

  // ================================================================ WORK FACTOR (PBKDF2 600,000)
  SC.cost = {
    head: 'A deliberately {slow} hash',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      // left: one guess
      E.panel(c, 100, 220, 520, 400, { tint: S.col, a: a0, r: 22 });
      E.txt(c, 'ONE GUESS', 130, 258, { size: 19, w: 800, col: S.col, ls: 3, a: a0 });
      E.txt(c, 'SHA-256(password)', 130, 320, { size: 22, w: 700, a: a0 });
      cell(c, 130, 340, 30, 36, '', C.cyan, a0, { fillA: 0.6 });
      E.txt(c, '1 hash', 175, 360, { size: 22, w: 700, col: C.cyan, a: a0 });
      const pp = S.pw(0, '600,000 iterations', 0.6);
      E.txt(c, 'PBKDF2, 600,000 iterations', 130, 440, { size: 22, w: 700, a: pp });
      const run = clamp((t - S.w(0, 'computes')) / 2.5);
      const n = Math.round(600000 * ease.out(run));
      for (let i = 0; i < 40; i++) {
        const on = i < Math.round(40 * ease.out(run));
        cell(c, 130 + (i % 20) * 23, 458 + Math.floor(i / 20) * 26, 18, 20, '', C.gold, pp * (on ? 1 : 0.25), { fillA: on ? 0.6 : 0.05, r: 3 });
      }
      E.txt(c, n.toLocaleString('en-US') + ' HMACs', 130, 545, { size: 26, w: 800, col: C.gold, a: pp * (run > 0 ? 1 : 0) });
      const pm = S.pw(1, '1.2 million', 0.6);
      E.txt(c, '≈ 1.2 million SHA-256 runs ≈ 10^6 ×', 130, 590, { size: 21, w: 700, col: C.dim, a: pm });
      // right: time bars
      const p1 = S.p(0, 0.6, 0.6);
      const BX = 680, BW = 1120;
      E.panel(c, 660, 220, 1160, 400, { tint: C.pink, a: p1, r: 22 });
      E.txt(c, 'TIME TO TRY ALL 26^8 ≈ 2.1 × 10^11 PASSWORDS', 690, 258, { size: 19, w: 800, col: C.pink, ls: 3, a: p1 });
      E.txt(c, 'SHA-256: 10^10 guesses/s', BX + 20, 320, { size: 22, w: 700, a: p1 });
      cell(c, BX + 20, 340, 40, 40, '', C.cyan, p1, { fillA: 0.6 });
      E.txt(c, '21 s', BX + 80, 362, { size: 26, w: 800, col: C.cyan, a: p1 });
      const pg = S.pw(1, 'ten thousand', 0.6);
      E.txt(c, 'PBKDF2: 10^10 ÷ 10^6 = 10^4 guesses/s', BX + 20, 440, { size: 22, w: 700, a: pg });
      const grow = clamp((t - S.w(1, 'ten thousand')) / 2.6);
      cell(c, BX + 20, 460, lerp(40, BW - 60, ease.out(grow)), 40, '', C.pink, pg, { fillA: 0.6, glow: 0.6 });
      E.txt(c, '2.1 × 10^11 ÷ 10^4 = 2.1 × 10^7 s', BX + 20, 560, { size: 24, w: 700, mono: true, col: C.dim, a: pg });
      const p8 = S.pw(1, 'becomes', 0.5, 0, back);
      E.txt(c, '≈ 8 months', BX + BW - 40, 560, { size: 40, w: 800, col: C.pink, al: 'right', a: clamp(p8), glow: 14, glowCol: rgba(C.pink, 0.5) });
      // beat 2: who pays
      const ps = S.pw(2, 'Your server', 0.6, 0, back);
      card(c, 520, 760, 780, 170, 'YOUR SERVER', 'one hash per login: a fraction of a second', C.mint, ps, { size: 26, ks: 20 });
      const pa = S.pw(2, 'attacker pays', 0.6, 0, back);
      card(c, 1400, 760, 780, 170, 'THE ATTACKER', 'pays it again for every single guess', C.pink, pa, { size: 26, ks: 20, glow: true });
    },
  };

  // ================================================================ INSIDE PBKDF2
  SC.pbkdf2 = {
    head: 'Inside {PBKDF2}: a chain of HMACs',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 6);
      const a0 = S.at(0, 0.6);
      const Y = 300, H = 70;
      const pIn = S.pw(1, 'salt', 0.6);
      const dimTop = k >= 4 ? 0.75 : 1;
      // the key label
      E.txt(c, 'key = password P, the same in every step', 960, 236, { size: 21, w: 700, al: 'center', col: C.gold, a: S.pw(0, 'keyed with the password', 0.6) });
      // input
      cell(c, 100, Y, 200, H, '', C.ink, pIn * dimTop, { fillA: 0.08 });
      E.txt(c, 'salt ‖ INT(1)', 200, Y + 28, { size: 22, w: 700, al: 'center', a: pIn * dimTop });
      E.txt(c, 'block number 1', 200, Y + 54, { size: 16, w: 600, al: 'center', col: C.dim, a: pIn * dimTop });
      // chain items: [hmacX, uX, label, appear time]
      const tU1 = S.w(1, 'block number') + 0.4;
      const tC0 = S.w(2, 'gives U two'), tC1 = S.e(2) - 0.4;
      const items = [
        [340, 500, 'U1', tU1 - 0.8],
        [630, 790, 'U2', tC0],
        [920, 1080, 'U3', lerp(tC0, tC1, 0.3)],
        [1260, 1420, 'Uc', lerp(tC0, tC1, 0.6)],
      ];
      // ghost outline of the chain while it is introduced
      const ghost = a0 * (1 - pIn) * 0.35;
      if (ghost > 0) items.forEach((it, i) => {
        const pulse = 0.6 + 0.4 * Math.sin(S.t * 3 - i);
        cell(c, it[0], Y, 130, H, 'HMAC', C.gold, ghost * pulse, { size: 22, mono: false, w: 800 });
        cell(c, it[1], Y, 90, H, it[2], C.cyan, ghost * pulse, { size: 24, mono: false, w: 800 });
      });
      let prevX = 300;
      items.forEach((it, i) => {
        const q = clamp((t - it[3]) / 0.6);
        const qb = back(q);
        E.arrow(c, [[prevX + 4, Y + H / 2], [it[0] - 6, Y + H / 2]], q, { col: S.col, lw: 3, a: dimTop });
        E.arrow(c, [[it[0] + 65, 252], [it[0] + 65, Y - 6]], q, { col: C.gold, lw: 2, dash: [5, 5], a: 0.8 * dimTop });
        cell(c, it[0], Y, 130, H, 'HMAC', C.gold, clamp(qb) * dimTop, { size: 22, mono: false, w: 800, glow: k === 2 && q < 1 ? 0.8 : 0 });
        const qu = clamp((t - it[3] - 0.4) / 0.5);
        E.arrow(c, [[it[0] + 134, Y + H / 2], [it[1] - 6, Y + H / 2]], qu, { col: S.col, lw: 3, a: dimTop });
        cell(c, it[1], Y, 90, H, it[2], C.cyan, back(qu) > 0 ? clamp(back(qu)) * dimTop : 0, { size: 24, mono: false, w: 800 });
        prevX = it[1] + 90;
        if (i === 2) E.txt(c, '…', 1215, Y + 36, { size: 36, w: 800, al: 'center', col: C.dim, a: clamp((t - items[3][3] + 0.3) / 0.4) * dimTop });
      });
      // step counter during beat 2
      const pr = clamp((t - tC0) / (tC1 - tC0));
      E.txt(c, 'each step needs the previous output: no shortcut, no splitting', 960, 410, { size: 21, w: 600, al: 'center', col: C.dim, a: S.pw(2, 'cannot be split', 0.5) * dimTop * (1 - S.pw(3, 'X ORed', 0.4)) });
      if (k === 2 && pr > 0 && pr < 1) {
        const x = lerp(300, 1510, pr);
        E.dot(c, x, Y + H / 2, 9, C.gold, 1, true);
      }
      // XOR row
      const px = S.pw(3, 'X ORed', 0.6);
      items.forEach((it, i) => {
        const q = S.pw(3, 'X ORed', 0.5, i * 0.25);
        E.arrow(c, [[it[1] + 45, Y + H + 4], [it[1] + 45, 466]], q, { col: C.mint, lw: 2.5, a: dimTop });
      });
      const pT = S.pw(3, 'first 32-byte', 0.6, 0, back);
      cell(c, 480, 470, 1050, 62, '', C.mint, px * dimTop, { fillA: 0.12, glow: k === 3 ? clamp(pT) : 0 });
      E.txt(c, 'T1 = U1 ⊕ U2 ⊕ U3 ⊕ … ⊕ Uc', 800, 502, { size: 26, w: 800, al: 'center', a: px * dimTop });
      E.txt(c, '32 bytes: the first output block', 1290, 502, { size: 21, w: 700, al: 'center', col: C.mint, a: clamp(pT) * dimTop });
      E.txt(c, 'c = the iteration count', 260, 502, { size: 19, w: 600, al: 'center', col: C.dim, a: px * dimTop });
      // the trap: a second chain
      const p2 = S.pw(4, 'second chain', 0.8);
      const atk = S.pw(5, 'only computes', 0.6);
      const y2 = 590;
      E.txt(c, 'ASK FOR 64 BYTES', 100, y2 - 16, { size: 18, w: 800, col: C.orange, ls: 3, a: S.pw(4, '64 bytes', 0.5) });
      cell(c, 100, y2, 200, 60, '', C.orange, p2, { fillA: 0.08 });
      E.txt(c, 'salt ‖ INT(2)', 200, y2 + 31, { size: 21, w: 700, al: 'center', a: p2 });
      const steps2 = 9;
      for (let i = 0; i < steps2; i++) {
        const q = S.pw(4, 'second chain', 0.3, 0.12 * i);
        cell(c, 330 + i * 120, y2 + 8, 100, 44, i === steps2 - 1 ? '…' : 'HMAC', C.orange, q * (1 - 0.5 * atk), { size: 17, mono: false, w: 700 });
      }
      const pT2 = S.pw(4, 'for T two', 0.5, 0, back);
      cell(c, 1430, y2, 300, 60, 'T2: 32 more bytes', C.orange, clamp(pT2) * (1 - 0.5 * atk), { size: 21, mono: false, w: 800 });
      E.chip(c, 520, 720, 'your server: 2 full chains, double the cost', { col: C.orange, size: 24, a: clamp(pT2) });
      if (atk > 0) {
        c.save(); c.globalAlpha *= atk; c.strokeStyle = C.red; c.lineWidth = 5;
        c.beginPath(); c.moveTo(330, y2 + 30); c.lineTo(330 + 1400 * atk, y2 + 30); c.stroke(); c.restore();
      }
      E.chip(c, 1360, 720, 'attacker: T1 only, compared with the first 32 stored bytes', { col: C.pink, size: 23, a: atk });
      const pf = S.pw(5, 'So ask', 0.6, 0, back);
      E.chip(c, 960, 840, 'ask for 32 bytes at most: more output costs you, not the attacker', { col: S.col, size: 27, a: clamp(pf), s: 0.7 + 0.3 * pf });
    },
  };

  // ================================================================ MEMORY-HARD
  SC.memory = {
    head: 'Memory-hard: fill a big array, then read it at {unpredictable} places',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 5);
      const a0 = S.at(0, 0.6);
      // GPU panel
      const squeeze = S.pw(4, '128 mebibytes', 2.0, 0.5, ease.inOut);
      E.panel(c, 100, 220, 440, 560, { tint: C.orange, a: a0, r: 22, glow: k === 0 || k === 4 ? C.orange : null, glowA: 0.3 });
      E.txt(c, 'GPU: MANY SMALL CORES', 130, 258, { size: 19, w: 800, col: C.orange, ls: 3, a: a0 });
      const NC = 9, NR = 10;
      const running = Math.round(lerp(NC * NR, 4, squeeze));
      for (let r = 0; r < NR; r++) for (let q = 0; q < NC; q++) {
        const i = r * NC + q;
        const active = i < running;
        const flick = rnd(i + Math.floor(t * 9) * 131, 4) > 0.3;
        cell(c, 135 + q * 44, 290 + r * 40, 36, 30, '', active ? C.orange : C.faint, a0 * (active ? (flick ? 1 : 0.6) : 0.35), { fillA: active ? 0.45 : 0.05, r: 5 });
      }
      E.txt(c, squeeze > 0.5 ? 'only a few guesses fit at once' : 'thousands of guesses at once', 320, 740, { size: 21, w: 700, col: squeeze > 0.5 ? C.gold : C.orange, al: 'center', a: a0 });
      // beat 0: PBKDF2's tiny memory need
      const pb0 = S.pw(0, 'almost no memory', 0.6) * (1 - S.p(1, 0.5));
      if (pb0 > 0) {
        E.txt(c, 'MEMORY PER GUESS', 640, 300, { size: 19, w: 800, col: S.col, ls: 3, a: pb0 });
        E.txt(c, 'PBKDF2', 640, 370, { size: 24, w: 700, a: pb0 });
        cell(c, 800, 348, 10, 36, '', C.gold, pb0, { fillA: 0.8, r: 2 });
        E.txt(c, 'a few hundred bytes: every core can run its own guess', 830, 370, { size: 22, w: 600, col: C.dim, a: pb0 });
      }
      // the array
      const N = 16, X0 = 600, BWd = 66, GAP = 9, Y = 300;
      const bx = (i) => X0 + i * (BWd + GAP);
      const pFill = S.pw(1, 'fills a big array', 0.5);
      E.txt(c, '1. FILL', X0, 262, { size: 19, w: 800, col: S.col, ls: 3, a: pFill });
      E.txt(c, 'password + salt → V0, then each block = H(previous block)', X0 + 120, 262, { size: 19, w: 600, col: C.dim, a: S.pw(1, 'password and salt', 0.5) });
      const tf0 = S.w(1, 'fills'), tf1 = S.e(1) - 1.2;
      const recomputeMode = k >= 3 ? S.pw(3, 'recompute', 0.6) : 0;
      const kept = (i) => i % 4 === 0;
      for (let i = 0; i < N; i++) {
        const ti = lerp(tf0, tf1, i / N);
        const q = clamp((t - ti) / 0.35);
        if (q <= 0) continue;
        const missing = !kept(i) && recomputeMode > 0;
        const al = missing ? 1 - 0.7 * recomputeMode : 1;
        cell(c, bx(i), Y, BWd, 56, '', S.col, q * al, { fillA: missing ? 0.04 : 0.3, glow: t - ti < 0.5 ? 0.6 : 0 });
        E.txt(c, 'V' + i, bx(i) + BWd / 2, Y + 29, { size: 18, w: 700, al: 'center', a: q * al, col: C.ink });
        if (i > 0) E.arrow(c, [[bx(i) - GAP, Y + 70], [bx(i) + 4, Y + 70]], q, { col: S.col, lw: 2, a: 0.6 * al, head: false });
      }
      // read phase
      const reads = [11, 3, 14, 6, 9, 1, 12, 5];
      const pRead = S.pw(2, 'reads the array back', 0.5);
      E.txt(c, '2. READ', X0, 450, { size: 19, w: 800, col: C.mint, ls: 3, a: pRead });
      const XX = 640, XY = 560;
      const pX = pRead * (1 - S.p(3, 0.4));
      cell(c, XX, XY - 35, 180, 70, '', C.mint, pX, { fillA: 0.15 });
      E.txt(c, 'state X', XX + 90, XY, { size: 24, w: 800, al: 'center', a: pX });
      const tr0 = S.w(2, 'positions chosen'), tr1 = S.e(2) + 0.3;
      const dr = (tr1 - tr0) / reads.length;
      let curJ = -1, curP = 0;
      reads.forEach((j, n) => {
        const ts = tr0 + n * dr;
        if (t >= ts) { curJ = j; curP = clamp((t - ts) / (dr * 0.7)); }
      });
      if (k === 2 && curJ >= 0) {
        const tx = bx(curJ) + BWd / 2;
        const pts = []; for (let u = 0; u <= 20; u++) { const s = u / 20; pts.push([lerp(XX + 180, tx, s), lerp(XY, Y + 60, s) - Math.sin(s * Math.PI) * 60]); }
        E.arrow(c, pts, curP, { col: C.mint, lw: 3 });
        cell(c, bx(curJ) - 3, Y - 3, BWd + 6, 62, '', C.mint, curP, { fillA: 0.0, glow: 1 });
        E.txt(c, 'j = X mod 16 = ' + curJ, XX + 230, XY + 70, { size: 22, w: 700, mono: true, col: C.mint, a: pRead });
        E.txt(c, 'X = H(X ⊕ V' + curJ + ')', XX + 230, XY + 110, { size: 22, w: 700, col: C.ink, a: pRead });
      }
      E.txt(c, 'the next position depends on the password: nobody knows it in advance', 1210, 790 - 300 + 30, { size: 20, w: 600, al: 'center', col: C.dim, a: S.pw(2, 'Nobody knows', 0.5) * (k === 2 ? 1 : 0) });
      // beat 3: keep or recompute
      const p3 = S.pw(3, 'keep the whole array', 0.6, 0, back);
      if (k >= 3) {
        card(c, 920, 620, 560, 150, 'KEEP ALL OF IT', 'lots of memory for every guess', S.col, p3, { size: 24, ks: 19 });
        const pc = S.pw(3, 'recompute', 0.6, 0, back);
        card(c, 1520, 620, 560, 150, 'KEEP ONLY SOME', 'recompute missing blocks: lots of time', C.gold, pc, { size: 24, ks: 19 });
        // a recompute flash from a kept block
        if (pc > 0.5) {
          const f = ((t - S.w(3, 'recompute')) % 1.6) / 1.6;
          const from = 8, to = 11;
          const pos = lerp(bx(from), bx(to), f);
          E.dot(c, pos + BWd / 2, Y + 28, 8, C.gold, 1 - 0.6 * squeeze, true);
        }
      }
      // beat 4: numbers
      const p4 = S.pw(4, '128 mebibytes', 0.6, 0, back);
      E.chip(c, 1210, 820, '128 MiB per guess × 1,000 parallel guesses = 128 GiB of fast memory', { col: C.orange, size: 25, a: clamp(p4), s: 0.7 + 0.3 * p4 });
    },
  };

  // ================================================================ ARGON2ID SETTINGS (PHC STRING)
  SC.argon2 = {
    head: 'Argon2id: the settings travel in the {stored string}',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 4);
      const a0 = S.at(0, 0.6);
      const segs = [
        ['$argon2id', C.mint, 0, 'Argon two'],
        ['$v=19', C.red, 2, 'v equals 19'],
        ['$m=19456,t=2,p=1', C.gold, 1, 'm is the memory'],
        ['$pswhSTmiSevfxRSiwyxxmg', C.violet, 2, 'the salt'],
        ['$RNENaUjgTr9Ndqvwjs+l1+Epl5N81X7TplVaqtFr64I', C.cyan, 2, 'and the hash'],
      ];
      const SZ = 24;
      const total = segs.reduce((s, g) => s + E.measure(c, g[0], SZ, 700, true), 0);
      let x = 960 - total / 2;
      E.panel(c, x - 30, 220, total + 60, 130, { tint: S.col, a: a0, r: 20 });
      E.txt(c, 'users.password_hash', x, 252, { size: 17, w: 700, col: C.faint, mono: true, a: a0 });
      const xs = [];
      segs.forEach((g) => {
        const w = E.measure(c, g[0], SZ, 700, true);
        const q = S.pw(g[2], g[3], 0.5);
        const on = k === g[2] || (g[2] === 0 && k === 0);
        E.txt(c, g[0], x, 300, { size: SZ, w: 700, mono: true, col: g[1], a: a0 * (0.35 + 0.65 * q) * (on || k === 3 ? 1 : 0.6) });
        c.save(); c.globalAlpha *= q * a0; c.fillStyle = g[1]; c.fillRect(x + 4, 320, w - 8, 3); c.restore();
        xs.push([x, w]);
        x += w;
      });
      // beat 0: algorithm label
      E.txt(c, 'algorithm', xs[0][0] + xs[0][1] / 2, 380, { size: 19, w: 700, col: C.mint, al: 'center', a: S.pw(0, 'Argon two', 0.5) });
      const hide = 1 - S.pw(3, 'hybrid', 0.4);
      // beat 1: m, t, p cards
      const mtp = [
        ['m = 19456', 'memory in KiB: 19456 ÷ 1024 = 19 MiB', 'kibibytes', C.gold],
        ['t = 2', 'passes over that memory', 'passes', C.gold],
        ['p = 1', 'lanes (parallel threads)', 'lanes', C.gold],
      ];
      mtp.forEach((m, i) => {
        const q = S.pw(1, m[2], 0.5, 0, back);
        card(c, 360 + i * 600, 490, 560, 140, m[0], m[1], m[3], q, { size: 22, ks: 26, dim: (k === 1 ? 1 : 0.6) * hide, mono: false });
      });
      // beat 2: v=19 and salt/hash
      const pv = S.pw(2, 'version number', 0.5, 0, back);
      card(c, 360, 680, 560, 130, 'v = 19', 'version 0x13 = 19, not memory', C.red, pv, { size: 22, ks: 26, glow: k === 2, dim: hide });
      const psh = S.pw(2, 'the salt', 0.5, 0, back);
      card(c, 960, 680, 560, 130, 'SALT', '16 bytes → 22 Base64 characters', C.violet, psh, { size: 22, ks: 22, dim: hide });
      const ph = S.pw(2, 'and the hash', 0.5, 0, back);
      card(c, 1560, 680, 560, 130, 'HASH', '32 bytes → 43 Base64 characters', C.cyan, ph, { size: 22, ks: 22, dim: hide });
      // beat 3: the hybrid
      const pi = S.pw(3, 'hybrid', 0.6);
      if (pi > 0) {
        c.save(); c.globalAlpha *= pi;
        E.panel(c, 100, 590, 1720, 290, { tint: C.mint, a: 1, r: 22 });
        E.txt(c, 'WHAT "id" MEANS: A HYBRID OF ARGON2i AND ARGON2d', 130, 628, { size: 19, w: 800, col: C.mint, ls: 3 });
        const BX = 300, BW = 1400;
        E.txt(c, 'pass 1', 140, 700, { size: 21, w: 700 });
        E.txt(c, 'pass 2', 140, 790, { size: 21, w: 700 });
        const pd = S.pw(3, 'data-dependent', 0.8);
        cell(c, BX, 675, BW / 2, 50, 'i: positions ignore the password', C.cyan, 1, { size: 20, mono: false, w: 700 });
        cell(c, BX + BW / 2, 675, BW / 2, 50, 'd: positions come from the data', C.gold, pd, { size: 20, mono: false, w: 700 });
        cell(c, BX, 765, BW, 50, 'd: data-dependent, hardest for GPUs', C.gold, pd, { size: 20, mono: false, w: 700 });
        c.restore();
      }
      void t;
    },
  };

  // ================================================================ SCRYPT AND BCRYPT
  SC.scryptbcrypt = {
    head: '{scrypt} and {bcrypt}: their settings in numbers',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      const p0 = S.p(0, 0.6, 0, back);
      // scrypt
      c.save(); c.globalAlpha *= clamp(p0) * (k === 0 ? 1 : 0.6);
      E.panel(c, 100, 220, 840, 400, { tint: S.col, glow: k === 0 ? S.col : null, glowA: 0.4, a: 1, r: 22 });
      E.txt(c, 'SCRYPT: MEMORY PER GUESS', 130, 258, { size: 19, w: 800, col: S.col, ls: 3 });
      E.txt(c, 'memory ≈ 128 · N · r bytes', 520, 330, { size: 30, w: 800, al: 'center' });
      c.restore();
      const pn = S.pw(0, '2 to the 17', 0.6);
      E.txt(c, '128 × 2^17 × 8', 520, 410, { size: 34, w: 800, mono: true, al: 'center', col: C.ink, a: pn * (k === 0 ? 1 : 0.6) });
      E.txt(c, '= 128 × 131,072 × 8 = 2^27 bytes', 520, 470, { size: 24, w: 600, mono: true, al: 'center', col: C.dim, a: pn * (k === 0 ? 1 : 0.6) });
      const pr = S.pw(0, '128 mebibytes', 0.5, 0, back);
      E.txt(c, '= 128 MiB', 520, 550, { size: 48, w: 800, al: 'center', col: S.col, a: clamp(pr) * (k === 0 ? 1 : 0.6), glow: 14, glowCol: rgba(S.col, 0.5) });
      // bcrypt
      const p1 = S.p(1, 0.6, 0, back);
      c.save(); c.globalAlpha *= clamp(p1);
      E.panel(c, 980, 220, 840, 400, { tint: C.gold, glow: k >= 1 ? C.gold : null, glowA: 0.4, a: 1, r: 22 });
      E.txt(c, "BCRYPT: COST = LOG₂ OF THE ROUNDS", 1010, 258, { size: 19, w: 800, col: C.gold, ls: 3 });
      E.txt(c, 'cost 12 → 2^12 = 4,096', 1400, 340, { size: 34, w: 800, mono: true, al: 'center' });
      E.txt(c, "rounds of Blowfish's slow key setup", 1400, 390, { size: 24, w: 600, al: 'center', col: C.dim });
      c.restore();
      const dots = Math.round(64 * clamp((t - S.w(1, '4,096')) / 2));
      for (let i = 0; i < 64; i++) cell(c, 1050 + (i % 32) * 22, 430 + Math.floor(i / 32) * 24, 16, 18, '', C.gold, clamp(p1) * (i < dots ? 1 : 0.2), { fillA: i < dots ? 0.6 : 0.05, r: 3 });
      E.txt(c, 'each square ≈ 64 rounds', 1400, 510, { size: 18, w: 600, al: 'center', col: C.faint, a: clamp(p1) });
      E.txt(c, 'about 4 KB of memory: slow, not memory-hard', 1400, 570, { size: 22, w: 700, al: 'center', col: C.orange, a: S.pw(1, 'not memory-hard', 0.5) });
      // the bcrypt string
      const p2 = S.p(2, 0.6);
      const segs = [['$2b$', C.mint, 'version', 'version'], ['12$', C.gold, 'cost', 'the cost'], ['WTyr.dwW.2rmfYYpbmOOuu', C.violet, 'salt: 22 chars (16 bytes)', '22 characters'], ['cNCBoD/Q4.deusutSJANZu0XIcAYfGC', C.cyan, 'hash: 31 chars (23 bytes)', '31 of hash']];
      const SZ = 30;
      const total = segs.reduce((s, g) => s + E.measure(c, g[0], SZ, 700, true), 0);
      let x = 960 - total / 2;
      E.panel(c, x - 30, 650, total + 60, 150, { tint: C.gold, a: p2, r: 20 });
      segs.forEach((g) => {
        const w = E.measure(c, g[0], SZ, 700, true);
        const q = S.pw(2, g[3], 0.5);
        E.txt(c, g[0], x, 700, { size: SZ, w: 700, mono: true, col: g[1], a: p2 * (0.35 + 0.65 * q) });
        c.save(); c.globalAlpha *= q * p2; c.fillStyle = g[1]; c.fillRect(x + 4, 724, w - 8, 3); c.restore();
        E.txt(c, g[2], x + w / 2, 760, { size: 19, w: 700, col: g[1], al: 'center', a: q * p2 });
        x += w;
      });
      const p72 = S.pw(2, '72 bytes', 0.5, 0, back);
      E.chip(c, 960, 860, 'reads only the first 72 bytes of a password (18 subkeys × 4 bytes)', { col: C.red, size: 24, a: clamp(p72), s: 0.7 + 0.3 * p72 });
    },
  };

  // ================================================================ PBKDF2 IN JAVA
  const PB = [
    'byte[] salt = new byte[16];',
    'RNG.nextBytes(salt);                  // new random salt per password',
    '',
    'static byte[] hash(char[] password, byte[] salt) throws GeneralSecurityException {',
    '    PBEKeySpec spec = new PBEKeySpec(password, salt, 600_000, 256);',
    '    try {',
    '        SecretKeyFactory f = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256");',
    '        return f.generateSecret(spec).getEncoded();     // 32 bytes: one block',
    '    } finally {',
    '        spec.clearPassword();',
    '    }',
    '}',
    '',
    'static boolean verify(char[] attempt, byte[] salt, byte[] stored)',
    '        throws GeneralSecurityException {',
    '    return MessageDigest.isEqual(hash(attempt, salt), stored);',
    '}',
  ];
  SC.pbkdf2java = {
    head: 'PBKDF2 in {Java}: built into the JDK',
    draw(c, S) {
      const a0 = S.at(0, 0.6);
      const k = cur(S, 2);
      const hl = {};
      const H = [[4, 6, 7, 9], [15]];
      H[k].forEach((i) => { hl[i] = S.col; });
      const rv = reveal(S, PB, [12, 17], k, 2.4);
      E.codeCard(c, PB, 90, 215, 1200, { size: 19, title: 'Pbkdf2.java', hl, hlW: 1160, col: S.col, glow: true, a: a0, reveal: rv });
      const RX = 1330, RW = 500;
      const notes = [
        [0, 'PBKDF2WithHmacSHA256', 'in the JDK; FIPS-friendly', 'built in', S.col],
        [0, 'char[] password', "can be wiped; a String can't", 'char array', C.gold],
        [0, '600_000, 256', '256 bits = one 32-byte block', '600,000 iterations', C.cyan],
        [1, 'MessageDigest.isEqual', 'constant time (Lecture 5)', 'Message Digest', C.mint],
      ];
      notes.forEach((n, i) => {
        const p = S.pw(n[0], n[3], 0.5, 0, back);
        note(c, RX, 225 + i * 150, RW, n[1], n[2], n[4], p, k === n[0]);
      });
    },
  };

  // ================================================================ ARGON2 IN JAVA
  const AR = [
    'import org.bouncycastle.crypto.generators.Argon2BytesGenerator;',
    'import org.bouncycastle.crypto.params.Argon2Parameters;',
    '',
    'Argon2Parameters params = new Argon2Parameters.Builder(Argon2Parameters.ARGON2_id)',
    '        .withSalt(salt)',
    '        .withMemoryAsKB(19 * 1024)     // m = 19456 KiB = 19 MiB',
    '        .withIterations(2)             // t: passes',
    '        .withParallelism(1)            // p: lanes',
    '        .build();',
    'Argon2BytesGenerator gen = new Argon2BytesGenerator();',
    'gen.init(params);',
    'byte[] out = new byte[32];',
    'gen.generateBytes(password, out);',
  ];
  SC.argon2java = {
    head: 'Argon2id in {Java} 21: Bouncy Castle',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const k = cur(S, 2);
      const hl = {};
      const H = [[0, 1, 3, 5, 6, 7], [5, 6]];
      H[k].forEach((i) => { hl[i] = k === 1 ? C.gold : S.col; });
      const rv = reveal(S, AR, [13, 13], k, 2.4);
      E.codeCard(c, AR, 90, 215, 1180, { size: 20, title: 'Argon2.java', hl, hlW: 1140, col: S.col, glow: true, a: a0, reveal: rv });
      const pb = S.pw(0, 'Bouncy Castle', 0.5, 0, back);
      note(c, 1320, 225, 500, 'bcprov (Bouncy Castle)', 'Argon2 is not in the JDK', S.col, pb, k === 0);
      const pss = S.pw(0, 'Spring Security', 0.5, 0, back);
      note(c, 1320, 375, 500, 'Argon2PasswordEncoder', 'Spring Security wraps it', C.cyan, pss, k === 0);
      // OWASP minimum settings
      const pm = S.pw(0, 'minimum settings', 0.6);
      E.panel(c, 1320, 540, 500, 300, { tint: C.gold, glow: k >= 1 ? C.gold : null, glowA: 0.4, a: pm, r: 18 });
      E.txt(c, k === 1 ? 'TUNE UPWARD' : "OWASP'S MINIMUM", 1350, 578, { size: 19, w: 800, col: C.gold, ls: 3, a: pm });
      const up = S.pw(1, 'tune upward', 1.6, 0, ease.inOut);
      const sl = [['memory', 19 + up * 45, 64, ' MiB'], ['iterations', 2 + up * 1, 3, ''], ['lanes', 1, 4, '']];
      sl.forEach((s, i) => {
        const y = 630 + i * 70;
        E.txt(c, s[0], 1350, y, { size: 21, w: 700, a: pm });
        cell(c, 1490, y - 10, 300, 20, '', C.faint, pm, { fillA: 0.1, r: 10 });
        cell(c, 1490, y - 10, Math.max(20, 300 * s[1] / s[2]), 20, '', C.gold, pm, { fillA: 0.6, r: 10 });
        E.txt(c, Math.round(s[1]) + s[3], 1790, y + 28, { size: 19, w: 700, mono: true, col: C.gold, al: 'right', a: pm });
      });
      E.chip(c, 680, 820, 'old hash verifies at login → rehash with the new settings', { col: C.gold, size: 22, a: S.pw(1, 'rehash', 0.6) });
      void t;
    },
  };

  // ================================================================ HKDF
  SC.hkdf = {
    head: '{HKDF}: extract, then expand',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 6);
      const a0 = S.at(0, 0.6);
      const dimL = k >= 2 ? 0.7 : 1;
      // input
      const pi = S.pw(0, 'strong secret', 0.6);
      cell(c, 100, 330, 230, 100, '', C.cyan, pi * dimL, { fillA: 0.15 });
      E.txt(c, 'IKM', 215, 368, { size: 26, w: 800, al: 'center', col: C.cyan, a: pi * dimL });
      E.txt(c, 'master key or', 215, 398, { size: 17, w: 600, al: 'center', col: C.dim, a: pi * dimL });
      E.txt(c, 'shared secret', 215, 420, { size: 17, w: 600, al: 'center', col: C.dim, a: pi * dimL });
      E.txt(c, 'need: several keys', 215, 300, { size: 20, w: 700, al: 'center', col: C.gold, a: S.pw(0, 'several keys', 0.5) * (k === 0 ? 1 : 0.5) });
      // extract
      const pe = S.pw(1, 'extract', 0.6);
      E.txt(c, '1. EXTRACT', 360, 236, { size: 19, w: 800, col: S.col, ls: 3, a: pe });
      E.chip(c, 510, 270, 'salt (public is fine)', { col: C.violet, size: 19, a: pe * dimL });
      E.arrow(c, [[510, 290], [510, 324]], pe, { col: C.violet, lw: 2.5, a: dimL });
      E.arrow(c, [[334, 380], [372, 380]], pe, { col: S.col, lw: 3, a: dimL });
      E.node(c, 380, 330, 260, 100, 'HMAC(salt, IKM)', { col: S.col, a: pe * dimL, size: 22 });
      const pp = S.pw(1, 'uniform key', 0.6, 0, back);
      E.arrow(c, [[644, 380], [684, 380]], clamp(pp), { col: C.gold, lw: 3 });
      cell(c, 690, 340, 130, 80, 'PRK', C.gold, clamp(pp), { size: 28, glow: k === 1 ? 0.8 : 0.3, w: 800, mono: false });
      E.txt(c, 'one uniform 32-byte key', 755, 450, { size: 17, w: 600, col: C.dim, al: 'center', a: clamp(pp) * dimL });
      // expand
      const px = S.pw(2, 'expand', 0.6);
      E.txt(c, '2. EXPAND (key = PRK every time)', 880, 236, { size: 19, w: 800, col: S.col, ls: 3, a: px });
      E.arrow(c, [[824, 380], [850, 380], [850, 262], [1780, 262]], px, { col: C.gold, lw: 2, a: 0.6, head: false });
      const boxes = [
        ['info ‖ 0x01', 'T(1)', S.w(2, 'info label') - 0.6, 'the byte one'],
        ['T(1) ‖ info ‖ 0x02', 'T(2)', S.w(3, 'T two'), 'byte two'],
        ['T(2) ‖ info ‖ 0x03', 'T(3)', S.w(3, 'so on'), 'so on'],
      ];
      boxes.forEach((bx, i) => {
        const x = 880 + i * 320;
        const q = clamp((t - bx[2]) / 0.6);
        E.arrow(c, [[x + 140, 262], [x + 140, 290]], q, { col: C.gold, lw: 2 });
        cell(c, x, 296, 280, 90, '', S.col, back(q) > 0 ? clamp(back(q)) : 0, { fillA: 0.14, glow: k === 2 + (i > 0 ? 1 : 0) ? 0.5 : 0 });
        E.txt(c, 'HMAC(PRK,', x + 140, 328, { size: 20, w: 700, al: 'center', a: q });
        E.txt(c, bx[0] + ')', x + 140, 360, { size: 20, w: 700, al: 'center', a: q, col: C.ink });
        const qo = clamp((t - bx[2] - 0.5) / 0.5);
        E.arrow(c, [[x + 140, 390], [x + 140, 418]], qo, { col: S.col, lw: 2.5 });
        cell(c, x + 60, 424, 160, 56, bx[1] + ': 32 B', C.mint, qo, { size: 20, mono: false, w: 800 });
        if (i < 2) {
          const qn = clamp((t - boxes[i + 1][2]) / 0.6);
          const pts = []; for (let u = 0; u <= 16; u++) { const s = u / 16; pts.push([lerp(x + 224, x + 330, s), lerp(452, 370, s) + Math.sin(s * Math.PI) * 20]); }
          E.arrow(c, pts, qn, { col: C.mint, lw: 2, dash: [6, 6] });
        }
      });
      E.txt(c, 'T(0) = empty', 1000, 520, { size: 18, w: 600, col: C.dim, al: 'center', a: S.pw(2, 'the byte one', 0.5) * (k <= 3 ? 1 : 0) });
      // beat 4: join and cut
      const pj = S.pw(4, 'Join the blocks', 0.6);
      E.txt(c, 'output', 120, 600, { size: 20, w: 800, col: C.mint, a: pj });
      [0, 1, 2].forEach((i) => cell(c, 220 + i * 330, 570, 320, 56, 'T(' + (i + 1) + ')', C.mint, pj, { size: 21, mono: false, w: 700, fillA: 0.2 }));
      E.txt(c, '…', 1230, 600, { size: 30, w: 800, col: C.dim, a: pj });
      const pL = S.pw(4, 'first L bytes', 0.6);
      if (pL > 0) {
        const L = 220 + 800 * pL;
        c.save(); c.globalAlpha *= pL; c.strokeStyle = C.gold; c.lineWidth = 4;
        c.beginPath(); c.moveTo(220, 640); c.lineTo(L, 640); c.moveTo(L, 560); c.lineTo(L, 650); c.stroke(); c.restore();
        E.txt(c, 'keep the first L bytes', 620, 670, { size: 20, w: 700, al: 'center', col: C.gold, a: pL });
      }
      const pm = S.pw(4, '255 blocks', 0.5, 0, back);
      card(c, 1560, 610, 480, 130, 'i IS ONE BYTE: 1 … 255', 'at most 255 × 32 = 8,160 bytes', C.orange, pm, { size: 23, ks: 19 });
      // beat 5: info labels
      const outs = [['info = "app v1 enc"', 'encryption key', C.cyan, 'one for encryption'], ['info = "app v1 mac"', 'MAC key', C.orange, 'one for macks']];
      outs.forEach((o, i) => {
        const q = S.pw(5, o[3], 0.5, 0, back);
        const x = 160 + i * 820;
        E.txt(c, o[0], x, 760, { size: 22, w: 700, mono: true, col: C.dim, a: clamp(q) });
        E.arrow(c, [[x + 330, 752], [x + 400, 752]], clamp(q), { col: o[2], lw: 3 });
        cell(c, x + 410, 722, 280, 60, o[1], o[2], clamp(q), { size: 22, mono: false, w: 800, glow: 0.4 });
      });
      const pk = S.pw(5, 'many keys', 0.6, 0, back);
      E.chip(c, 960, 860, 'one secret, many unrelated keys', { col: S.col, size: 28, a: clamp(pk), s: 0.7 + 0.3 * pk });
    },
  };

  // ================================================================ HKDF IN JAVA
  const HK = [
    '// HKDF-SHA256 (RFC 5869) built on the JDK\'s HMAC',
    'static byte[] extract(byte[] salt, byte[] ikm) throws GeneralSecurityException {',
    '    Mac mac = Mac.getInstance("HmacSHA256");',
    '    mac.init(new SecretKeySpec(salt, "HmacSHA256"));',
    '    return mac.doFinal(ikm);                          // PRK, 32 bytes',
    '}',
    '',
    'static byte[] expand(byte[] prk, byte[] info, int len) throws GeneralSecurityException {',
    '    Mac mac = Mac.getInstance("HmacSHA256");',
    '    mac.init(new SecretKeySpec(prk, "HmacSHA256"));',
    '    byte[] out = new byte[len], t = new byte[0];',
    '    for (int i = 1, pos = 0; pos < len; i++) {',
    '        mac.update(t);                                // T(i-1)',
    '        mac.update(info);',
    '        mac.update((byte) i);',
    '        t = mac.doFinal();                            // T(i)',
    '        int n = Math.min(t.length, len - pos);',
    '        System.arraycopy(t, 0, out, pos, n);',
    '        pos += n;',
    '    }',
    '    return out;',
    '}',
  ];
  const HK2 = [
    'byte[] salt = new byte[32];     // no salt? zeros',
    'byte[] prk = extract(salt, master);',
    'byte[] enc = expand(prk, "app v1 enc".getBytes(UTF_8), 32);',
    'byte[] mac = expand(prk, "app v1 mac".getBytes(UTF_8), 32);',
  ];
  SC.hkdfjava = {
    head: 'HKDF in {Java} 21: build it on Mac',
    draw(c, S) {
      const a0 = S.at(0, 0.6);
      const k = 0;
      const hl = {};
      const hot = S.t < S.w(0, 'Bouncy Castle') ? [1, 2, 3, 4] : [12, 13, 14, 15];
      hot.forEach((i) => { hl[i] = S.col; });
      const rv = reveal(S, HK, [22], k, 3.0);
      E.codeCard(c, HK, 90, 212, 1060, { size: 17, title: 'Hkdf.java', hl, hlW: 1020, col: S.col, glow: true, a: a0, reveal: rv });
      const pu = S.at(2.4, 0.8);
      E.codeCard(c, HK2, 1185, 212, 645, { size: 15, title: 'two keys from one master', col: C.cyan, a: pu, reveal: Math.floor(lerp(0, 400, clamp((S.t - 2.4) / 1.5))) });
      const pb = S.pw(0, 'Bouncy Castle', 0.5, 0, back);
      note(c, 1185, 450, 645, 'HKDFBytesGenerator', 'Bouncy Castle: the same result', C.cyan, pb, k === 0);
      const pt = S.pw(0, 'test vectors', 0.5, 0, back);
      note(c, 1185, 600, 645, 'RFC 5869 test case 1', 'PRK 077709…b3e5, OKM 3cb25f…5865', C.mint, pt, true);
    },
  };

  // ================================================================ TWO KINDS OF KDF
  SC.kdfvs = {
    head: 'Two kinds of {key derivation}',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 2);
      const aT = k === 1 ? 0.55 : 1;
      const p0 = S.p(0, 0.6, 0, back);
      // HKDF panel
      c.save(); c.globalAlpha *= clamp(p0) * aT;
      E.panel(c, 100, 215, 840, 380, { tint: S.col, glow: k === 0 ? S.col : null, glowA: 0.4, a: 1, r: 22 });
      E.emoji(c, '⚡', 160, 265, 40, 1);
      E.txt(c, 'HKDF: fast on purpose', 200, 265, { size: 30, w: 800, col: S.col });
      const hk = [
        ['input', 'a high-entropy secret (random key)'],
        ['job', 'many independent keys from one'],
        ['cost', 'a few HMACs: microseconds'],
      ];
      hk.forEach((r, i) => {
        E.txt(c, r[0], 140, 340 + i * 62, { size: 21, w: 700, col: C.dim });
        E.txt(c, r[1], 260, 340 + i * 62, { size: 24, w: 600 });
      });
      c.restore();
      const pn = S.pw(0, 'Never use it', 0.5, 0, back);
      E.chip(c, 520, 545, 'never for passwords', { col: C.red, size: 24, a: clamp(pn) * aT, s: 0.7 + 0.3 * pn });
      // password KDF panel
      const p1 = S.pw(0, 'on passwords', 0.6, 0, back);
      c.save(); c.globalAlpha *= clamp(p1) * aT;
      E.panel(c, 980, 215, 840, 380, { tint: C.gold, glow: null, glowA: 0.4, a: 1, r: 22 });
      E.emoji(c, '🐌', 1040, 265, 40, 1);
      E.txt(c, 'Password KDF: slow on purpose', 1080, 265, { size: 30, w: 800, col: C.gold });
      const pk = [
        ['input', 'a low-entropy human password'],
        ['job', 'make every guess expensive'],
        ['use', 'Argon2id, scrypt, bcrypt, PBKDF2'],
      ];
      pk.forEach((r, i) => {
        E.txt(c, r[0], 1020, 340 + i * 62, { size: 21, w: 700, col: C.dim });
        E.txt(c, r[1], 1140, 340 + i * 62, { size: 24, w: 600 });
      });
      c.restore();
      // encrypt with a password
      const p2 = S.p(1, 0.6);
      E.txt(c, 'ENCRYPT WITH A PASSWORD', 120, 650, { size: 19, w: 800, col: C.mint, ls: 3, a: p2 });
      const steps = [
        ['password + random salt', C.ink, 'password K D F', 300],
        ['Argon2id / PBKDF2', C.gold, 'random salt', 260],
        ['256-bit AES key', C.cyan, 'gives the', 230],
        ['AES-GCM', C.mint, 'G C M key', 170],
      ];
      let x = 120;
      steps.forEach((s, i) => {
        const q = S.pw(1, s[2], 0.5, i === 1 ? 0.3 : 0, back);
        cell(c, x, 690, s[3], 70, s[0], s[1], clamp(q), { size: 22, mono: false, w: 700 });
        if (i < 3) E.arrow(c, [[x + s[3] + 6, 725], [x + s[3] + 50, 725]], clamp(q), { col: C.mint, lw: 3 });
        x += s[3] + 60;
      });
      const ps = S.pw(1, 'Store the salt', 0.6, 0, back);
      E.arrow(c, [[x - 60 + 6, 725], [x - 10, 725]], clamp(ps), { col: C.mint, lw: 3 });
      cell(c, x, 690, 1800 - x, 70, '', C.violet, clamp(ps), { fillA: 0.14 });
      E.txt(c, 'stored', x + (1800 - x) / 2, 712, { size: 17, w: 700, col: C.violet, al: 'center', a: clamp(ps) });
      E.txt(c, 'salt || settings || nonce || ct || tag', x + (1800 - x) / 2, 740, { size: 17, w: 600, mono: true, col: C.ink, al: 'center', a: clamp(ps) });
      E.txt(c, 'wrong password → wrong key → the GCM tag check fails (Lecture 9)', 960, 830, { size: 22, w: 600, col: C.dim, al: 'center', a: clamp(ps) });
      void t;
    },
  };

  // ================================================================ WHERE YOU'LL MEET IT
  SC.meet = {
    head: "Where you'll {meet} it",
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 2);
      const items = [
        ['🔐', 'Login systems', 'Argon2id or bcrypt strings in the users table, rehashed as settings rise', 0, 'login system', '$argon2id$v=19$m=19456,t=2,p=1$…'],
        ['🗄️', 'Encrypt with a password', 'password managers, encrypted archives and backups', 0, 'password managers', 'password → KDF → AES-GCM key'],
        ['🗝️', 'Deriving keys', 'separate encryption, MAC and per-tenant keys from one master key', 1, 'key derivation', 'HKDF(master, "enc" / "mac")'],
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
        E.para(c, it[2], -210, -30, 420, { size: 22, w: 600, col: C.dim, a: clamp(p), lh: 1.35 });
        const u = ((t + i * 0.7) % 3) / 3;
        cell(c, -220, 120, 440, 60, '', C.mint, clamp(p) * (0.6 + 0.4 * Math.sin(u * Math.PI * 2)), { fillA: 0.1 });
        E.txt(c, it[5], 0, 151, { size: 17, w: 600, col: C.mint, al: 'center', mono: true, a: clamp(p) });
        c.restore();
      });
    },
  };

  // ================================================================ RECAP
  SC.recap = {
    head: '{Recap}',
    draw(c, S) {
      const t = S.t;
      rain(c, t, { a: 0.35, n: 22 });
      const items = [
        ['🐌', 'Slow hashes', 'Argon2id first, PBKDF2 (one 32-byte block) where FIPS rules', C.gold, 'No fast hashes'],
        ['🚫', 'Never encrypted', 'verify a guess, never recover the password', C.red, 'no encryption'],
        ['🧂', 'Salt every hash', 'a random salt per user; an optional pepper outside the DB', C.orange, 'Salt every hash'],
        ['🗝️', 'HKDF', 'fast, for strong secrets only: extract, then expand with labels', C.pink, 'keep H K D F'],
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
