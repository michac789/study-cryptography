/* Lecture 8 video scenes (Passwords & Key Derivation). Registered with LV.def(8); see tools/video/README.md.
   Each scene: draw(c, S, E). Every frame is a pure function of S.t. */
(function () {
  'use strict';
  const SC = window.LV.def(8);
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
      E.txt(c, 'CRYPTOGRAPHY FOR PROGRAMMERS  ·  LECTURE 8', E.W / 2, 228 - (1 - pk) * 10, { size: 24, w: 700, al: 'center', col: C.cyan, ls: 6, a: pk });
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
      const k = cur(S, 3);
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
      const gone = [['No login page', 'login page'], ['no rate limit', 'rate limit'], ['no lockout', 'account lockout']];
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
      const p2 = S.p(2, 0.6);
      E.panel(c, 300, 760, 1320, 130, { tint: C.gold, glow: C.gold, glowA: 0.4, a: p2, r: 22 });
      E.txt(c, 'THE OFFLINE LOOP: HOW FAST CAN IT RUN?', 960, 792, { size: 19, w: 800, al: 'center', col: C.gold, ls: 3, a: S.pw(2, 'how fast', 0.5) });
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
      const p1 = S.pw(1, 'precompute', 0.6);
      const dead = S.pw(3, 'useless', 0.5);
      E.panel(c, 1180, 220, 640, 440, { tint: C.red, a: p1 * (1 - 0.5 * dead), r: 22 });
      E.txt(c, 'PRECOMPUTED TABLE', 1210, 258, { size: 19, w: 800, col: C.red, ls: 3, a: p1 * (1 - 0.5 * dead) });
      const pre = [['123456', '8d969eef6eca…'], ['password', '5e884898da28…'], ['qwerty', '65e84be33532…'], ['sunshine', 'a941a4c4fd0c…'], ['…', 'millions more']];
      const look = S.pw(1, 'look up', 0.6);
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
      const k = cur(S, 3);
      const a0 = S.at(0, 0.6);
      const dim = k === 2 ? 0.55 : 1;
      // the zones
      const pz = S.pw(0, 'outside the database', 0.6);
      E.panel(c, 1230, 230, 590, 400, { tint: C.cyan, a: a0 * dim, r: 22, dash: [8, 8] });
      E.txt(c, 'DATABASE', 1260, 268, { size: 19, w: 800, col: C.cyan, ls: 3, a: a0 * dim });
      E.cyl(c, 1430, 330, 200, 200, { col: C.cyan, label: 'users', fillP: 0.6, a: a0 * dim });
      E.txt(c, 'salt, hash', 1530, 580, { size: 20, w: 600, col: C.dim, al: 'center', a: a0 * dim });
      E.panel(c, 440, 210, 300, 140, { tint: C.gold, glow: k === 0 ? C.gold : null, glowA: 0.5, a: pz * dim, r: 18 });
      E.emoji(c, '🔐', 500, 280, 44, pz * dim);
      E.txt(c, 'pepper', 545, 262, { size: 26, w: 800, col: C.gold, a: pz * dim });
      E.txt(c, 'secrets manager / HSM', 545, 300, { size: 17, w: 600, col: C.dim, a: S.pw(0, 'secrets manager', 0.5) * dim });
      // the flow
      const pf = S.pw(1, 'H mack', 0.6);
      const Y = 470;
      E.chip(c, 220, Y, 'password', { col: C.ink, size: 24, a: a0 * dim });
      E.arrow(c, [[300, Y], [430, Y]], pf, { col: S.col, lw: 3, a: dim });
      E.node(c, 440, Y - 55, 300, 110, 'HMAC', { col: C.gold, a: pf * dim, size: 26, sub: 'key = pepper' });
      E.arrow(c, [[590, 355], [590, Y - 60]], pf, { col: C.gold, lw: 3, a: dim });
      const ps = S.pw(1, 'slow hash', 0.6);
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
        ['🔓', 'If the pepper leaks too', "you're back to salted hashes", 'leaks too', C.red],
        ['🔁', 'Rotation is hard', 'a new pepper needs every password again', 'rotating', C.orange],
      ];
      cv.forEach((v, i) => {
        const q = S.pw(2, v[3], 0.5, 0, back);
        if (q <= 0) return;
        const x = 120 + i * 360, y = 690;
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
      const k = cur(S, 3);
      const a0 = S.at(0, 0.6);
      // left: encrypted
      const aL = a0 * (k === 2 ? 0.5 : 1);
      E.panel(c, 100, 220, 840, 560, { tint: C.red, glow: k === 1 ? C.red : null, glowA: 0.4, a: aL, r: 22 });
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
      const pk = S.pw(1, 'gets the key', 0.6);
      E.emoji(c, '🦹', 190, 560, 52, pk * aL);
      E.txt(c, 'attacker or insider', 190, 620, { size: 18, w: 600, col: C.dim, al: 'center', a: pk * aL });
      const spill = ['sunshine', 'hunter2', 'Tr0ub4dor&3', 'letmein!', 'Summer2024', 'p@ssw0rd'];
      spill.forEach((s, i) => {
        const q = S.pw(1, 'every password', 0.5, 0.12 * i, back);
        if (q <= 0) return;
        E.chip(c, 400 + (i % 3) * 190, 530 + Math.floor(i / 3) * 60, s, { col: C.pink, size: 20, a: clamp(q) * aL, mono: true, s: 0.7 + 0.3 * q });
      });
      const pu = S.pw(1, 'reuse', 0.5, 0, back);
      E.emoji(c, '🌐', 380, 710, 30, clamp(pu) * aL);
      E.txt(c, 'reused on email, banking, shopping…', 410, 710, { size: 21, w: 700, col: C.pink, a: clamp(pu) * aL });
      // right: hashed
      const p2 = S.p(2, 0.6);
      E.panel(c, 980, 220, 840, 560, { tint: C.mint, glow: k === 2 ? C.mint : null, glowA: 0.4, a: p2, r: 22 });
      E.txt(c, 'HASHED: one-way, slow, salted', 1010, 258, { size: 19, w: 800, col: C.mint, ls: 3, a: p2 });
      E.chip(c, 1110, 340, 'sunshine', { col: C.ink, size: 24, a: p2, mono: true });
      E.node(c, 1260, 290, 240, 100, 'slow hash', { col: C.mint, a: p2, size: 26, sub: '+ salt' });
      E.arrow(c, [[1195, 340], [1255, 340]], p2, { col: C.mint, lw: 3 });
      E.arrow(c, [[1505, 340], [1560, 340]], p2, { col: C.mint, lw: 3 });
      E.chip(c, 1680, 340, hexStr(10, 78), { col: C.mint, size: 22, a: p2, mono: true });
      E.txt(c, 'no way back', 1380, 440, { size: 22, w: 700, col: C.mint, al: 'center', a: S.pw(2, 'one-way', 0.5) });
      // login check
      const pc = S.pw(2, 'check a guess', 0.6);
      E.txt(c, 'AT LOGIN', 1010, 520, { size: 18, w: 800, col: C.mint, ls: 3, a: pc });
      E.chip(c, 1120, 580, 'guess', { col: C.ink, size: 22, a: pc });
      E.arrow(c, [[1180, 580], [1250, 580]], pc, { col: C.mint, lw: 3 });
      E.chip(c, 1360, 580, 'slow hash', { col: C.mint, size: 22, a: pc });
      E.arrow(c, [[1450, 580], [1520, 580]], pc, { col: C.mint, lw: 3 });
      E.chip(c, 1640, 580, 'equal to stored?', { col: C.mint, size: 22, a: pc });
      E.check(c, 1640, 660, 30, C.mint, S.pw(2, 'never to recover', 0.5, 0, back), pc);
      E.chip(c, 960, 850, 'verify a guess; never recover the password', { col: C.mint, size: 28, a: S.pw(2, 'one-way', 0.6) });
      void t;
    },
  };

  // ================================================================ WORK FACTOR
  SC.cost = {
    head: 'A deliberately {slow} hash',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      const a0 = S.at(0, 0.6);
      // the dial
      const turn = S.pw(0, 'work factor', 1.2, 0, ease.inOut);
      E.panel(c, 100, 220, 400, 400, { tint: S.col, a: a0, r: 22 });
      E.txt(c, 'WORK FACTOR', 300, 262, { size: 19, w: 800, col: S.col, ls: 3, al: 'center', a: a0 });
      E.ring(c, 300, 430, 110, C.faint, 10, a0);
      E.ring(c, 300, 430, 110, S.col, 10, a0, 0.1 + 0.85 * turn);
      E.gear(c, 300, 430, 60, t * (0.3 + 2 * turn), S.col, a0);
      E.txt(c, 'tunable', 300, 580, { size: 22, w: 700, col: C.dim, al: 'center', a: a0 });
      // the bars
      const p1 = S.p(1, 0.6);
      const BX = 560, BW = 1240;
      E.panel(c, 540, 220, 1280, 400, { tint: C.pink, a: p1, r: 22 });
      E.txt(c, 'TIME TO TRY ALL 2.1 × 10^11 PASSWORDS', 570, 262, { size: 19, w: 800, col: C.pink, ls: 3, a: p1 });
      E.txt(c, 'fast hash', BX + 20, 320, { size: 22, w: 700, a: p1 });
      cell(c, BX + 20, 340, 40, 44, '', C.cyan, p1, { fillA: 0.6 });
      E.txt(c, '21 s', BX + 80, 362, { size: 26, w: 800, col: C.cyan, a: p1 });
      const pm = S.pw(1, 'hundred thousand', 0.6);
      E.txt(c, 'slow hash: each guess costs × 100,000', BX + 20, 440, { size: 22, w: 700, a: pm });
      const grow = clamp((t - S.w(1, 'hundred thousand')) / 2.6);
      const bw = lerp(40, BW - 60, ease.out(grow));
      cell(c, BX + 20, 460, bw, 44, '', C.pink, pm, { fillA: 0.6, glow: 0.6 });
      const days = Math.round(24.3 * ease.out(grow) * 10) / 10;
      const p24 = S.pw(1, '24 days', 0.5);
      E.txt(c, '21 s × 100,000 = 2.1 × 10^6 s', BX + 20, 560, { size: 24, w: 700, mono: true, col: C.dim, a: pm });
      E.txt(c, '≈ ' + (p24 > 0.5 ? 24 : Math.floor(days)) + ' days', BX + BW - 40, 560, { size: 40, w: 800, col: C.pink, al: 'right', a: pm, glow: 14, glowCol: rgba(C.pink, 0.5) });
      // beat 2: who pays
      const ps = S.pw(2, 'Your server', 0.6, 0, back);
      card(c, 520, 760, 780, 170, 'YOUR SERVER', 'one hash per login: a fraction of a second', C.mint, ps, { size: 26, ks: 20 });
      E.emoji(c, '🖥️', 220, 728, 36, clamp(ps));
      const pa = S.pw(2, 'attacker pays', 0.6, 0, back);
      card(c, 1400, 760, 780, 170, 'THE ATTACKER', 'pays it again for every single guess', C.pink, pa, { size: 26, ks: 20, glow: true });
      E.emoji(c, '🦹', 1100, 728, 36, clamp(pa));
      void k;
    },
  };

  // ================================================================ MEMORY-HARD
  SC.memory = {
    head: 'Memory-hard: every guess needs its own {memory}',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      const a0 = S.at(0, 0.6);
      const mh = S.pw(1, '19 megabytes', 0.8);
      // GPU grid
      E.panel(c, 100, 220, 820, 560, { tint: C.orange, a: a0, r: 22 });
      E.txt(c, 'GPU: THOUSANDS OF SMALL CORES', 130, 258, { size: 19, w: 800, col: C.orange, ls: 3, a: a0 });
      const NC = 16, NR = 10;
      const running = Math.round(lerp(NC * NR, 6, mh));
      for (let r = 0; r < NR; r++) for (let q = 0; q < NC; q++) {
        const i = r * NC + q;
        const active = i < running;
        const flick = rnd(i + Math.floor(t * 9) * 131, 4) > 0.3;
        cell(c, 140 + q * 47, 300 + r * 44, 38, 34, '', active ? C.orange : C.faint, a0 * S.p(0, 0.8, 0.004 * i) * (active ? (flick ? 1 : 0.6) : 0.35), { fillA: active ? 0.45 : 0.05, r: 5 });
      }
      E.txt(c, mh > 0.5 ? 'only a few guesses fit in memory at once' : 'thousands of guesses at once', 510, 750, { size: 22, w: 700, col: mh > 0.5 ? C.gold : C.orange, al: 'center', a: a0 });
      // memory panel
      const pl = S.pw(0, 'little memory', 0.6);
      E.panel(c, 960, 220, 860, 560, { tint: S.col, glow: k === 1 ? S.col : null, glowA: 0.4, a: pl, r: 22 });
      E.txt(c, 'MEMORY PER GUESS', 990, 258, { size: 19, w: 800, col: S.col, ls: 3, a: pl });
      E.txt(c, 'fast hash (SHA-256)', 1000, 320, { size: 22, w: 700, a: pl });
      cell(c, 1000, 340, 8, 40, '', C.cyan, pl, { fillA: 0.8, r: 2 });
      E.txt(c, 'a few hundred bytes', 1025, 362, { size: 21, w: 600, col: C.cyan, a: pl });
      E.txt(c, 'memory-hard hash', 1000, 440, { size: 22, w: 700, a: mh });
      cell(c, 1000, 460, 760 * clamp(mh * 1.2), 40, '19 MB', S.col, mh, { fillA: 0.5, size: 22, glow: 0.5 });
      const pg = S.pw(1, 'tens of gigabytes', 0.6, 0, back);
      E.txt(c, '1,000 parallel guesses × 19 MB = 19 GB', 1390, 580, { size: 26, w: 700, mono: true, al: 'center', col: C.ink, a: clamp(pg) });
      E.txt(c, 'thousands of guesses → tens of GB of fast memory', 1390, 640, { size: 22, w: 600, al: 'center', col: C.dim, a: clamp(pg) });
      const p2 = S.pw(2, 'shrinks', 0.6, 0, back);
      E.chip(c, 960, 850, 'time cost + memory cost: the GPU advantage shrinks', { col: S.col, size: 28, a: clamp(p2), s: 0.7 + 0.3 * p2 });
    },
  };

  // ================================================================ THE FOUR
  SC.choices = {
    head: 'The four password hashes worth knowing',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 4);
      const a0 = S.at(0, 0.6);
      const X = [140, 470, 760, 1260];
      rowText(c, [{ x: X[0] }, { x: X[1] }, { x: X[2] }, { x: X[3] }], ['ALGORITHM', 'MEMORY-HARD', 'YOU TUNE', 'NOTE'], 240, { size: 18, w: 800, col: C.dim, a: a0 });
      const rows = [
        ['Argon2id', true, 'memory, iterations, lanes', "OWASP's first choice (RFC 9106)", C.mint, 0, 'Argon two'],
        ['scrypt', true, 'N (cost), r, p', 'a solid second choice', C.cyan, 1, 'S crypt'],
        ['bcrypt', false, 'cost (2^cost rounds)', 'uses only the first 72 bytes', C.gold, 2, 'B crypt'],
        ['PBKDF2', false, 'iterations', 'for FIPS; 600,000 × HMAC-SHA256', C.violet, 3, 'P B K D F two'],
      ];
      rows.forEach((r, i) => {
        const q = S.pw(r[5], r[6], 0.6, 0, back);
        if (q <= 0) return;
        const y = 275 + i * 140;
        const on = k === r[5];
        c.save(); c.translate(960, y + 60); c.scale(0.9 + 0.1 * q, 0.9 + 0.1 * q); c.translate(-960, -y - 60);
        E.panel(c, 100, y, 1720, 120, { tint: r[4], glow: on ? r[4] : null, glowA: 0.5, a: clamp(q) * (on ? 1 : 0.6), r: 18 });
        E.txt(c, r[0], X[0], y + 60, { size: 34, w: 800, col: r[4], a: clamp(q) });
        if (r[1]) E.check(c, X[1] + 30, y + 60, 26, C.mint, clamp(q), 1); else E.cross(c, X[1] + 30, y + 60, 22, C.red, clamp(q), 1);
        E.txt(c, r[1] ? 'yes' : 'no', X[1] + 70, y + 60, { size: 24, w: 700, col: r[1] ? C.mint : C.red, a: clamp(q) });
        E.txt(c, r[2], X[2], y + 60, { size: 23, w: 600, a: clamp(q) });
        E.txt(c, r[3], X[3], y + 60, { size: 23, w: 700, col: on ? C.ink : C.dim, a: clamp(q) });
        c.restore();
      });
      const pb = S.pw(0, 'first choice', 0.5, 0, back);
      E.chip(c, 1640, 245, 'start here', { col: C.mint, size: 20, a: clamp(pb) * (k === 0 ? 1 : 0.6), s: 0.7 + 0.3 * pb });
      void t;
    },
  };

  // ================================================================ STORED FORMAT
  SC.stored = {
    head: 'Store the {parameters} with the hash',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      const a0 = S.at(0, 0.6);
      const salt = b64Str(22, 5), hash = b64Str(43, 6);
      const segs = [
        ['$argon2id', C.mint, 'algorithm', 'algorithm'],
        ['$v=19', C.dim, null, null],
        ['$m=19456,t=2,p=1', C.gold, 'memory (KiB), time, lanes', 'settings'],
        ['$' + salt, C.violet, 'salt', 'the salt'],
        ['$' + hash, C.cyan, 'hash', 'and the hash'],
      ];
      const SZ = 23;
      const total = segs.reduce((s, g) => s + E.measure(c, g[0], SZ, 700, true), 0);
      let x = 960 - total / 2;
      const aTop = k === 2 ? 0.6 : 1;
      E.panel(c, x - 30, 230, total + 60, 190, { tint: S.col, a: a0 * aTop, r: 20 });
      E.txt(c, 'users.password_hash', x, 262, { size: 18, w: 700, col: C.faint, mono: true, a: a0 * aTop });
      segs.forEach((g) => {
        const w = E.measure(c, g[0], SZ, 700, true);
        const q = g[3] ? S.pw(0, g[3], 0.5) : S.pw(0, 'algorithm', 0.5);
        E.txt(c, g[0], x, 315, { size: SZ, w: 700, mono: true, col: g[1], a: a0 * aTop * (0.35 + 0.65 * q) });
        if (g[2]) {
          c.save(); c.globalAlpha *= q * a0 * aTop; c.fillStyle = g[1]; c.fillRect(x + 4, 338, w - 8, 3); c.restore();
          E.txt(c, g[2], x + w / 2, 375, { size: 20, w: 700, col: g[1], al: 'center', a: q * a0 * aTop });
        }
        x += w;
      });
      // verify flow
      const pv = S.pw(1, 'parse', 0.6);
      const steps = [
        ['parse the string', 'algorithm, settings, salt', C.gold, 'parse'],
        ['rerun on the guess', 'same salt + settings', S.col, 'rerun'],
        ['compare', 'MessageDigest.isEqual', C.mint, 'constant time'],
      ];
      steps.forEach((s, i) => {
        const q = S.pw(1, s[3], 0.5, 0, back);
        const xx = 170 + i * 560;
        E.node(c, xx, 480, 460, 110, s[0], { col: s[2], a: clamp(q) * (k === 2 ? 0.6 : 1), size: 26, sub: s[1], subMono: i === 2 });
        if (i < 2) E.arrow(c, [[xx + 470, 535], [xx + 550, 535]], S.pw(1, steps[i + 1][3], 0.4), { col: S.col, lw: 3, a: k === 2 ? 0.6 : 1 });
      });
      E.txt(c, 'VERIFY', 120, 460, { size: 18, w: 800, col: S.col, ls: 3, a: pv * (k === 2 ? 0.6 : 1) });
      // upgrade
      const pu = S.pw(2, 'raise the settings', 0.6);
      E.panel(c, 120, 650, 1680, 210, { tint: C.mint, glow: k === 2 ? C.mint : null, glowA: 0.4, a: pu, r: 22 });
      E.txt(c, 'UPGRADE AT LOGIN', 150, 690, { size: 18, w: 800, col: C.mint, ls: 3, a: pu });
      E.txt(c, '$argon2id$v=19$m=19456,t=2,p=1$…', 160, 760, { size: 24, w: 700, mono: true, col: C.dim, a: pu });
      E.txt(c, 'old settings, password verified', 160, 810, { size: 20, w: 600, col: C.faint, a: pu });
      const pr = S.pw(2, 'rehash', 0.6);
      E.arrow(c, [[830, 760], [960, 760]], pr, { col: C.mint, lw: 3 });
      E.txt(c, 'rehash', 895, 735, { size: 18, w: 700, col: C.mint, al: 'center', a: pr });
      E.txt(c, '$argon2id$v=19$m=65536,t=3,p=1$…', 990, 760, { size: 24, w: 700, mono: true, col: C.mint, a: pr, glow: 10, glowCol: rgba(C.mint, 0.5) });
      E.txt(c, 'new settings, saved over the old string', 990, 810, { size: 20, w: 600, col: C.dim, a: pr });
      void t;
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
    '        return f.generateSecret(spec).getEncoded();     // 32 bytes',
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
      const k = cur(S, 3);
      const hl = {};
      const H = [[0, 1, 6, 7], [4], [9, 15]];
      H[k].forEach((i) => { hl[i] = S.col; });
      const rv = reveal(S, PB, [12, 12, 17], k, 1.6);
      E.codeCard(c, PB, 90, 215, 1200, { size: 19, title: 'Pbkdf2.java', hl, hlW: 1160, col: S.col, glow: true, a: a0, reveal: rv });
      const RX = 1330, RW = 500;
      const notes = [
        [0, 'PBKDF2WithHmacSHA256', 'in the JDK; FIPS-friendly', 'Secret Key Factory', S.col],
        [1, 'char[] password', "can be wiped; a String can't", 'char array', C.gold],
        [1, '600_000, 256', 'iterations; output bits', 'iteration count', C.cyan],
        [2, 'MessageDigest.isEqual', 'constant time (Lecture 4)', 'Message Digest', C.mint],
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
    '        .withMemoryAsKB(19 * 1024)     // 19 MiB per guess',
    '        .withIterations(2)',
    '        .withParallelism(1)',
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
      const k = cur(S, 3);
      const hl = {};
      const H = [[0, 1, 9, 12], [3, 5, 6, 7], [5, 6]];
      H[k].forEach((i) => { hl[i] = k === 2 ? C.gold : S.col; });
      const rv = reveal(S, AR, [13, 13, 13], k, 2.0);
      E.codeCard(c, AR, 90, 215, 1180, { size: 20, title: 'Argon2.java', hl, hlW: 1140, col: S.col, glow: true, a: a0, reveal: rv });
      const pb = S.pw(0, 'Bouncy Castle', 0.5, 0, back);
      note(c, 1320, 225, 500, 'bcprov (Bouncy Castle)', 'Argon2 is not in the JDK', S.col, pb, k === 0);
      const pss = S.pw(0, 'Spring Security', 0.5, 0, back);
      note(c, 1320, 375, 500, 'Argon2PasswordEncoder', 'Spring Security wraps it', C.cyan, pss, k === 0);
      // OWASP minimum settings
      const pm = S.pw(1, '19 megabytes', 0.6);
      E.panel(c, 1320, 540, 500, 300, { tint: C.gold, glow: k >= 1 ? C.gold : null, glowA: 0.4, a: pm, r: 18 });
      E.txt(c, k === 2 ? 'TUNE UPWARD' : "OWASP'S MINIMUM", 1350, 578, { size: 19, w: 800, col: C.gold, ls: 3, a: pm });
      const up = S.pw(2, 'tune upward', 1.6, 0, ease.inOut);
      const sl = [['memory', 19 + up * 45, 64, ' MiB'], ['iterations', 2 + up * 1, 3, ''], ['lanes', 1, 4, '']];
      sl.forEach((s, i) => {
        const y = 630 + i * 70;
        E.txt(c, s[0], 1350, y, { size: 21, w: 700, a: pm });
        cell(c, 1490, y - 10, 300, 20, '', C.faint, pm, { fillA: 0.1, r: 10 });
        cell(c, 1490, y - 10, Math.max(20, 300 * s[1] / s[2]), 20, '', C.gold, pm, { fillA: 0.6, r: 10 });
        E.txt(c, Math.round(s[1]) + s[3], 1790, y + 28, { size: 19, w: 700, mono: true, col: C.gold, al: 'right', a: pm });
      });
      E.chip(c, 680, 820, "as much as your login traffic allows, measured on your servers", { col: C.gold, size: 22, a: S.pw(2, 'own servers', 0.6) });
      void t;
    },
  };

  // ================================================================ HKDF
  SC.hkdf = {
    head: '{HKDF}: extract, then expand',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 4);
      const a0 = S.at(0, 0.6);
      const Y = 500;
      // input
      const pi = S.pw(0, 'master key', 0.6);
      cell(c, 110, Y - 45, 240, 90, '', C.cyan, pi, { fillA: 0.15 });
      E.txt(c, 'input key', 230, Y - 12, { size: 24, w: 800, al: 'center', col: C.cyan, a: pi });
      E.txt(c, 'random master key', 230, Y + 22, { size: 18, w: 600, al: 'center', col: C.dim, a: pi });
      E.txt(c, 'already high-entropy', 230, Y + 80, { size: 18, w: 600, al: 'center', col: C.cyan, a: pi });
      const pn = S.pw(0, 'several keys', 0.6);
      E.txt(c, 'need: several keys', 230, Y - 90, { size: 20, w: 700, al: 'center', col: C.gold, a: pn * (k === 0 ? 1 : 0.5) });
      // extract
      const pe = S.pw(1, 'Extract', 0.6);
      E.arrow(c, [[360, Y], [440, Y]], pe, { col: S.col, lw: 3 });
      E.node(c, 450, Y - 70, 320, 140, 'EXTRACT', { col: S.col, a: pe, size: 28, sub: 'HMAC(salt, input)', subMono: true });
      E.chip(c, 610, Y - 140, 'salt', { col: C.violet, size: 22, a: pe });
      E.arrow(c, [[610, Y - 118], [610, Y - 76]], pe, { col: C.violet, lw: 2.5 });
      const pp = S.pw(1, 'pseudorandom key', 0.6, 0, back);
      E.arrow(c, [[780, Y], [850, Y]], pp, { col: S.col, lw: 3 });
      cell(c, 860, Y - 40, 150, 80, 'PRK', C.gold, clamp(pp), { size: 28, glow: 0.7, w: 800 });
      E.txt(c, 'one strong key', 935, Y + 70, { size: 18, w: 600, col: C.dim, al: 'center', a: clamp(pp) });
      // expand
      const px = S.pw(2, 'Expand', 0.6);
      E.arrow(c, [[1020, Y], [1090, Y]], px, { col: S.col, lw: 3 });
      E.node(c, 1100, Y - 70, 320, 140, 'EXPAND', { col: S.col, a: px, size: 28, sub: 'HMAC(PRK, T(i-1) || info || i)', subMono: true, subSize: 15 });
      const outs = [
        ['"app v1 enc"', 'encryption key', C.cyan, 'one for encryption'],
        ['"app v1 mac"', 'MAC key', C.orange, 'one for macks'],
        ['"tenant 42"', 'tenant 42 key', C.mint, 'one per tenant'],
      ];
      const pinfo = S.pw(2, 'info', 0.5);
      outs.forEach((o, i) => {
        const y = 320 + i * 180;
        const ph = S.pw(0, 'several keys', 0.5) * (1 - clamp(S.pw(2, 'as much output', 0.5) * 2));
        if (ph > 0) { E.panel(c, 1500, y - 18, 310, 64, { tint: C.faint, a: ph * 0.8, r: 7, dash: [6, 6] }); E.txt(c, 'key ' + (i + 1) + ' ?', 1655, y + 15, { size: 22, w: 700, al: 'center', col: C.faint, a: ph }); }
        const q = k >= 3 ? S.pw(3, o[3], 0.5, 0, back) : (i === 0 ? S.pw(2, 'as much output', 0.5, 0, back) : 0);
        E.arrow(c, [[1425, Y], [1490, y]], clamp(q), { col: o[2], lw: 2.5 });
        E.txt(c, 'info = ' + o[0], 1500, y - 36, { size: 17, w: 600, mono: true, col: C.dim, a: pinfo * (i === 0 || k >= 3 ? 1 : 0) * clamp(q + (i === 0 ? 1 : 0)) });
        cell(c, 1500, y - 18, 310, 64, o[1], o[2], clamp(q), { size: 22, w: 700, mono: false, glow: k === 3 ? 0.5 : 0 });
      });
      const pm = S.pw(3, 'many keys', 0.6, 0, back);
      E.chip(c, 960, 850, 'one secret, many independent keys', { col: S.col, size: 30, a: clamp(pm), s: 0.7 + 0.3 * pm });
      void t;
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
      const k = cur(S, 2);
      const hl = {};
      if (k === 0) [1, 2, 3, 4].forEach((i) => { hl[i] = S.col; }); else [12, 13, 14, 15].forEach((i) => { hl[i] = S.col; });
      const rv = reveal(S, HK, [22, 22], k, 2.4);
      E.codeCard(c, HK, 90, 212, 1060, { size: 17, title: 'Hkdf.java', hl, hlW: 1020, col: S.col, glow: true, a: a0, reveal: rv });
      const pu = S.at(2.4, 0.8);
      E.codeCard(c, HK2, 1185, 212, 645, { size: 15, title: 'two keys from one master', col: C.cyan, a: pu, reveal: Math.floor(lerp(0, 400, clamp((S.t - 2.4) / 1.5))) });
      const pb = S.pw(0, 'Bouncy Castle', 0.5, 0, back);
      note(c, 1185, 450, 645, 'HKDFBytesGenerator', 'Bouncy Castle: the same result', C.cyan, pb, k === 0);
      const pt = S.pw(1, 'test vectors', 0.5, 0, back);
      note(c, 1185, 600, 645, 'RFC 5869 test cases', 'check your output against them', C.mint, pt, k === 1);
      const pj = S.pw(1, 'Newer J D Ks', 0.5, 0, back);
      note(c, 1185, 750, 645, 'newer JDKs', 'add a built-in KDF API', C.gold, pj, k === 1);
    },
  };

  // ================================================================ TWO KINDS OF KDF
  SC.kdfvs = {
    head: 'Two kinds of {key derivation}',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      const aT = k === 2 ? 0.55 : 1;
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
      const p1 = S.p(1, 0.6, 0, back);
      c.save(); c.globalAlpha *= clamp(p1) * aT;
      E.panel(c, 980, 215, 840, 380, { tint: C.gold, glow: k === 1 ? C.gold : null, glowA: 0.4, a: 1, r: 22 });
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
      const p2 = S.p(2, 0.6);
      E.txt(c, 'ENCRYPT WITH A PASSWORD', 120, 650, { size: 19, w: 800, col: C.mint, ls: 3, a: p2 });
      const steps = [
        ['password + random salt', C.ink, 'random salt', 300],
        ['Argon2id / PBKDF2', C.gold, 'random salt', 260],
        ['256-bit AES key', C.cyan, 'A E S key', 230],
        ['AES-GCM', C.mint, 'A E S G C M', 170],
      ];
      let x = 120;
      steps.forEach((s, i) => {
        const q = S.pw(2, s[2], 0.5, i === 1 ? 0.3 : 0, back);
        cell(c, x, 690, s[3], 70, s[0], s[1], clamp(q), { size: 22, mono: false, w: 700 });
        if (i < 3) E.arrow(c, [[x + s[3] + 6, 725], [x + s[3] + 50, 725]], clamp(q), { col: C.mint, lw: 3 });
        x += s[3] + 60;
      });
      const ps = S.pw(2, 'Store the salt', 0.6, 0, back);
      E.arrow(c, [[x - 60 + 6, 725], [x - 10, 725]], clamp(ps), { col: C.mint, lw: 3 });
      cell(c, x, 690, 1800 - x, 70, '', C.violet, clamp(ps), { fillA: 0.14 });
      E.txt(c, 'stored', x + (1800 - x) / 2, 712, { size: 17, w: 700, col: C.violet, al: 'center', a: clamp(ps) });
      E.txt(c, 'salt || settings || nonce || ct || tag', x + (1800 - x) / 2, 740, { size: 17, w: 600, mono: true, col: C.ink, al: 'center', a: clamp(ps) });
      E.txt(c, 'wrong password → wrong key → the GCM tag check fails (Lecture 7)', 960, 830, { size: 22, w: 600, col: C.dim, al: 'center', a: clamp(ps) });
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
        ['🔐', 'Login systems', 'Argon2id or bcrypt strings in the users table, rehashed as settings rise', 0, 'login system', '$argon2id$v=19$m=19456,t=2,p=1$…'],
        ['🗄️', 'Encrypt with a password', 'password managers, encrypted archives and backups', 1, 'password features', 'password → KDF → AES-GCM key'],
        ['🗝️', 'Deriving keys', 'TLS 1.3 key schedule; separate keys from one master secret', 2, 'key derivation', 'HKDF(master, "enc" / "mac")'],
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
        ['🐌', 'Slow hashes', 'never a fast hash: Argon2id first, PBKDF2 where FIPS rules', C.gold, 'No fast hashes'],
        ['🚫', 'Never encrypted', 'verify a guess, never recover the password', C.red, 'no encryption'],
        ['🧂', 'Salt + pepper', 'random salt per user; an optional secret pepper outside the DB', C.orange, 'Salt every hash'],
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
