/* Lecture 16 video scenes (How SSH Works). Registered with LV.def(16); see tools/video/README.md.
   Each scene: draw(c, S, E). Every frame is a pure function of S.t. */
(function () {
  'use strict';
  const SC = window.LV.def(16);
  const E = window.ENGINE;
  const { C, clamp, lerp, ease, rnd, rgba, mixc } = E;
  const back = ease.back;
  const cur = (S, n) => { let k = 0; for (let i = 0; i < n; i++) if (S.t >= S.b(i)) k = i; return k; };

  const FP = 'SHA256:G2XheaBN7pNuSrYJKsrhhrqblFDI6wVGW4l16v8cX1g';
  const BLOB = 'AAAAC3NzaC1lZDI1NTE5AAAAIHWTwx5qkhFqRF85E8Z3Pcq7zHXC2WHoh2y5WzwGkgHY';

  // scale-in wrapper around (cx, cy)
  function pop(c, cx, cy, p, fn) {
    if (p <= 0) return;
    c.save(); c.translate(cx, cy); const s = 0.75 + 0.25 * clamp(p); c.scale(s, s); c.translate(-cx, -cy);
    fn(clamp(p));
    c.restore();
  }
  // a person / machine with a label underneath
  function actor(c, x, y, emo, label, col, a, o = {}) {
    if (a <= 0) return;
    E.emoji(c, emo, x, y, o.size || 52, a);
    E.txt(c, label, x, y + (o.size || 52) * 0.5 + 24, { size: o.ls || 20, w: 700, al: 'center', col: col || C.ink, a, mono: o.mono });
  }
  // a horizontal message arrow with a label above and an optional sub-label below
  function msg(c, x1, x2, y, label, p, o = {}) {
    if (p <= 0) return;
    const col = o.col || C.ink;
    const a = o.a == null ? 1 : o.a;
    E.arrow(c, [[x1, y], [x2, y]], ease.inOut(clamp(p * 1.4)), { col, lw: 3, a: a * 0.9 });
    const ap = clamp(p * 2 - 0.4);
    const lx = (x1 + x2) / 2;
    E.txt(c, label, lx, y - 24, { size: o.size || 22, w: 700, al: 'center', col: o.tc || col, a: a * ap, mono: true });
    if (o.sub) E.txt(c, o.sub, lx, y + 26, { size: 18, w: 600, al: 'center', col: C.dim, a: a * ap });
  }
  // a dot travelling along a path, looping
  function travel(c, pts, period, offset, col, a, r) {
    const u = ((offset + 1e-6 + 0) % period) / period;
    const p = E.pointAt(pts, u);
    E.dot(c, p[0], p[1], r || 7, col, a, 12);
  }
  // a small rounded cell with a centred label
  function cell(c, x, y, w, h, label, col, a, o = {}) {
    if (a <= 0) return;
    c.save();
    c.globalAlpha *= a;
    if (o.glow) { c.shadowColor = rgba(col, 0.8); c.shadowBlur = 18 * o.glow; }
    E.rr(c, x, y, w, h, 8);
    c.fillStyle = rgba(col, o.fillA == null ? 0.18 : o.fillA);
    c.fill();
    c.shadowBlur = 0;
    c.strokeStyle = rgba(col, 0.75);
    c.lineWidth = 1.5;
    c.stroke();
    c.restore();
    if (label) E.txt(c, label, x + w / 2, y + h / 2 + 1, { size: o.size || 19, w: o.w || 600, mono: o.mono !== false, al: 'center', col: o.tc || C.ink, a });
  }

  // ================================================================ TITLE
  SC.title = {
    noHeader: true,
    draw(c, S) {
      const t = S.t;
      // background: a few drifting terminal prompts
      const ab = 0.35 * S.at(0, 1.5);
      for (let i = 0; i < 9; i++) {
        const x = 140 + rnd(i, 3) * 1640, y = 110 + ((rnd(i, 7) * 860 + t * (14 + 10 * rnd(i, 9))) % 900);
        E.txt(c, ['$ ssh app1', 'ssh-ed25519 AAAA…', 'known_hosts', 'SHA256:G2Xh…', '-J bastion', 'curve25519-sha256'][i % 6], x, y, { size: 20, w: 600, mono: true, col: i % 2 ? C.cyan : C.violet, a: ab, al: 'center' });
      }
      const pk = S.at(0.15, 0.8);
      E.txt(c, 'CRYPTOGRAPHY FOR PROGRAMMERS  ·  LECTURE 16', E.W / 2, 240 - (1 - pk) * 10, { size: 24, w: 700, al: 'center', col: C.cyan, ls: 6, a: pk });
      const title = 'How SSH Works';
      const size = 120;
      const total = E.measure(c, title, size, 800);
      let x = E.W / 2 - total / 2;
      for (let i = 0; i < title.length; i++) {
        const ch = title[i];
        const w = E.measure(c, ch, size, 800);
        const p = back(clamp((t - 0.3 - i * 0.04) / 0.6));
        const col = mixc(C.cyan, C.violet, i / title.length);
        c.save();
        c.translate(x + w / 2, 400 + (1 - p) * 40);
        c.scale(0.6 + 0.4 * p, 0.6 + 0.4 * p);
        E.txt(c, ch, 0, 0, { size, w: 800, al: 'center', col, a: clamp(p), glow: 26, glowCol: rgba(col, 0.6) });
        c.restore();
        x += w;
      }
      c.save();
      const ul = S.at(1.0, 1.2, ease.inOut);
      const g = c.createLinearGradient(E.W / 2 - 480, 0, E.W / 2 + 480, 0);
      g.addColorStop(0, rgba(C.cyan, 0)); g.addColorStop(0.5, rgba(C.violet, 0.9)); g.addColorStop(1, rgba(C.cyan, 0));
      c.fillStyle = g; c.fillRect(E.W / 2 - 480 * ul, 490, 960 * ul, 3);
      c.restore();
      const qs = [
        ['🔑', 'The key exchange', 'seconds later', C.orange],
        ['🖥️', 'Trusting the server', 'across the world', C.gold],
        ['✍️', 'Logging in with a key', 'Today', C.violet],
      ];
      qs.forEach((q, i) => {
        const p = back(clamp((t - S.w(0, q[2]) + 0.3) / 0.6));
        if (p <= 0) return;
        const x0 = 390 + i * 570, y0 = 720;
        c.save(); c.translate(x0, y0); c.scale(0.7 + 0.3 * p, 0.7 + 0.3 * p);
        E.panel(c, -230, -80, 460, 160, { tint: q[3], glow: q[3], glowA: 0.6, a: clamp(p), r: 24 });
        E.emoji(c, q[0], 0, -28, 52, clamp(p));
        E.txt(c, q[1], 0, 42, { size: 28, w: 700, al: 'center', a: clamp(p) });
        c.restore();
      });
    },
  };

  // ================================================================ LAYERS
  SC.layers = {
    head: 'One TCP connection, {three layers}',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 4);
      const a0 = S.at(0, 0.6);
      // TCP pipe
      E.panel(c, 100, 225, 1040, 650, { tint: C.faint, a: a0, r: 26, dash: [8, 8] });
      E.txt(c, 'TCP CONNECTION · PORT 22', 130, 258, { size: 18, w: 800, col: C.dim, ls: 3, a: a0 });
      const L = [
        [1, 'TRANSPORT', 'key exchange · host key · encryption', C.orange, 150, 290, 940, 560],
        [2, 'USER AUTHENTICATION', 'password · public key', C.violet, 200, 395, 840, 430],
        [3, 'CONNECTION', 'channels', C.cyan, 250, 500, 740, 300],
      ];
      L.forEach(([b, name, sub, col, x, y, w, h]) => {
        const p = S.p(b, 0.7, 0, back);
        if (p <= 0) return;
        const on = k === b;
        const dim = k > b ? 0.7 : 1;
        E.panel(c, x, y, w, h, { tint: col, glow: on ? col : null, glowA: 0.5, a: clamp(p) * dim, r: 22 });
        E.txt(c, name, x + 26, y + 36, { size: 20, w: 800, col, ls: 3, a: clamp(p) * dim });
        E.txt(c, sub, x + w - 26, y + 36, { size: 18, w: 600, col: C.dim, al: 'right', a: clamp(p) * dim });
      });
      // channels inside the connection layer
      const pc = S.pw(3, 'your shell', 0.6);
      const chans = [['session: shell', C.cyan, 'your shell'], ['subsystem: sftp', C.mint, 'side by side'], ['direct-tcpip: -L 5432', C.gold, 'forwarded ports']];
      chans.forEach((ch, i) => {
        const p = i === 1 ? S.pw(3, 'your shell', 0.5, 0.9, back) : S.pw(3, ch[2], 0.5, 0, back);
        if (p <= 0) return;
        const y = 580 + i * 70;
        cell(c, 290, y, 300, 50, ch[0], ch[1], clamp(p), { size: 18 });
        const pts = [[600, y + 25], [950, y + 25]];
        E.arrow(c, pts, 1, { col: rgba(ch[1], 0.5), lw: 2, head: false, a: clamp(p) });
        travel(c, pts, 1.6, t + i * 0.5, ch[1], clamp(p) * pc, 6);
      });
      // right column: what each layer gives you
      const notes = [
        [1, 'Transport', ['Ephemeral key exchange (Lecture 11)', 'The server signs it with its host key', 'AEAD on every packet (Lecture 9)'], C.orange],
        [2, 'User authentication', ['Runs inside the encrypted transport', 'Proves who the user is'], C.violet],
        [3, 'Connection', ['Many channels, one connection', 'Each with its own flow control'], C.cyan],
      ];
      notes.forEach(([b, title, lines, col], i) => {
        const p = S.p(b, 0.6, 0.2, back);
        if (p <= 0) return;
        const y = 225 + i * 220;
        pop(c, 1490, y + 95, p, (q) => {
          E.panel(c, 1180, y, 640, 190, { tint: col, glow: k === b ? col : null, glowA: 0.4, a: q * (k === b ? 1 : 0.6), r: 20 });
          E.txt(c, title, 1210, y + 40, { size: 24, w: 800, col, a: q });
          lines.forEach((l, j) => E.txt(c, '· ' + l, 1210, y + 88 + j * 36, { size: 20, w: 600, col: C.ink, a: q }));
        });
      });
      void lerp;
    },
  };

  // ================================================================ KEX
  SC.kex = {
    head: 'The key exchange: {curve25519-sha256}',
    draw(c, S) {
      const k = cur(S, 4);
      const a0 = S.at(0, 0.6);
      const CX = 230, SX = 1690;
      actor(c, CX, 300, '💻', 'client', C.ink, a0);
      actor(c, SX, 300, '🖥️', 'server', C.ink, a0);
      // lifelines
      [CX, SX].forEach((x) => E.arrow(c, [[x, 360], [x, 870]], 1, { col: rgba(C.faint, 0.6), lw: 2, head: false, dash: [6, 8], a: a0 }));
      // beat 0: KEXINIT
      const p0 = S.p(0, 1.0);
      const d0 = k > 0 ? 0.55 : 1;
      msg(c, CX + 60, SX - 60, 270, 'KEXINIT ⇄ KEXINIT', p0, { col: C.dim, a: d0, size: 21 });
      const pn = S.pw(0, 'first choice', 0.6, 0, back);
      const picked = [['kex', 'curve25519-sha256'], ['host key', 'ssh-ed25519'], ['cipher', 'chacha20-poly1305@openssh.com']];
      picked.forEach((pk, i) => {
        const p = clamp(pn - i * 0.15);
        if (p <= 0) return;
        const x = 560 + i * 280 + (i === 2 ? 60 : 0);
        E.txt(c, pk[0], x, 320, { size: 16, w: 700, col: C.faint, al: 'center', a: p * d0, ls: 2 });
        E.txt(c, pk[1], x, 348, { size: 19, w: 700, col: S.col, al: 'center', a: p * d0, mono: true });
      });
      // beat 1: client ephemeral key
      const p1 = S.pw(1, 'fresh', 1.0);
      msg(c, CX + 60, SX - 60, 450, 'KEX_ECDH_INIT:  Q_C', p1, { col: S.col, sub: 'the client’s ephemeral X25519 public key' });
      // beat 2: server reply
      const p2 = S.p(2, 1.0);
      msg(c, SX - 60, CX + 60, 600, 'KEX_ECDH_REPLY:  K_S, Q_S, sig(H)', p2, { col: C.gold, sub: 'ephemeral key · host key · signature' });
      const ph = S.pw(2, 'host key', 0.6, 0, back);
      pop(c, SX, 520, ph, (q) => { E.emoji(c, '🔑', SX - 70, 510, 34, q); E.txt(c, 'host key', SX - 70, 548, { size: 16, w: 700, col: C.gold, al: 'center', a: q }); });
      // beat 3: shared secret + eve
      const p3 = S.p(3, 0.7, 0, back);
      pop(c, CX, 720, p3, (q) => E.chip(c, CX, 720, 'shared secret K', { col: C.mint, size: 22, a: q }));
      pop(c, SX, 720, p3, (q) => E.chip(c, SX, 720, 'shared secret K', { col: C.mint, size: 22, a: q }));
      const pe = S.pw(3, 'eavesdropper', 0.6, 0, back);
      pop(c, 960, 770, pe, (q) => {
        E.emoji(c, '🕵️', 820, 770, 44, q);
        E.txt(c, 'Eve sees Q_C, Q_S, K_S', 860, 760, { size: 22, w: 700, col: C.pink, a: q, mono: true });
        E.txt(c, 'but never K', 860, 796, { size: 20, w: 600, col: C.dim, a: q });
      });
    },
  };

  // ================================================================ SESSION ID
  SC.sessionid = {
    head: 'The exchange hash {H} becomes the session ID',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      const ins = [
        ['V_C, V_S', 'version strings', 'version strings'],
        ['I_C, I_S', 'algorithm lists', 'algorithm lists'],
        ['K_S', 'host key', 'the host key'],
        ['Q_C, Q_S', 'ephemeral keys', 'ephemeral keys'],
        ['K', 'shared secret', 'shared secret'],
      ];
      const hx = 760, hy = 420;
      ins.forEach((it, i) => {
        const p = S.pw(0, it[2], 0.5, 0, back);
        if (p <= 0) return;
        const y = 245 + i * 72;
        const d = k > 0 ? 0.55 : 1;
        cell(c, 100, y, 190, 50, it[0], S.col, clamp(p) * d, { size: 20, w: 700 });
        E.txt(c, it[1], 305, y + 26, { size: 18, w: 600, col: C.dim, a: clamp(p) * d });
        E.arrow(c, [[480, y + 25], [hx - 10, hy + 40]], clamp(p), { col: rgba(S.col, 0.55), lw: 2, a: d });
      });
      const ph = S.pw(0, 'exchange hash', 0.6, 0, back);
      pop(c, hx + 90, hy + 40, ph, (q) => {
        E.panel(c, hx, hy - 10, 180, 100, { tint: C.gold, glow: C.gold, glowA: 0.5, a: q, r: 18 });
        E.txt(c, 'SHA-256', hx + 90, hy + 40, { size: 26, w: 800, col: C.gold, al: 'center', a: q, mono: true });
      });
      const pH = S.pw(0, 'shared secret', 0.6, 0.3, back);
      E.arrow(c, [[hx + 190, hy + 40], [1080, hy + 40]], clamp(pH), { col: C.gold, lw: 3 });
      pop(c, 1150, hy + 40, pH, (q) => {
        E.txt(c, 'H', 1150, hy + 40, { size: 60, w: 800, col: C.gold, al: 'center', a: q, glow: 20, glowCol: rgba(C.gold, 0.6) });
      });
      // signed by the host key
      E.txt(c, 'the server signs H with its host key', 1150, hy - 40, { size: 18, w: 600, col: C.dim, al: 'center', a: clamp(pH) * (k === 0 ? 1 : 0.6) });
      // beat 1: session ID
      const ps = S.pw(1, 'session ID', 0.6, 0, back);
      pop(c, 1500, hy + 40, ps, (q) => {
        E.arrow(c, [[1200, hy + 40], [1340, hy + 40]], q, { col: C.mint, lw: 3 });
        E.chip(c, 1530, hy + 40, 'session ID = first H', { col: C.mint, size: 24, a: q });
      });
      const pr = S.pw(1, 're-keys', 0.6, 0, back);
      pop(c, 1530, hy + 120, pr, (q) => {
        E.txt(c, 're-key: new K, new H', 1530, hy + 110, { size: 19, w: 600, col: C.dim, al: 'center', a: q, mono: true });
        E.txt(c, 'same session ID', 1530, hy + 142, { size: 20, w: 700, col: C.mint, al: 'center', a: q });
      });
      // beat 2: key derivation + packets
      const pk = S.p(2, 0.7);
      if (pk > 0) {
        E.txt(c, 'HASH(K || H || letter || session ID)', 960, 650, { size: 22, w: 700, col: C.ink, al: 'center', a: pk, mono: true });
        const keys = [['A', 'IV c→s'], ['B', 'IV s→c'], ['C', 'key c→s'], ['D', 'key s→c'], ['E', 'MAC c→s'], ['F', 'MAC s→c']];
        keys.forEach((kk, i) => {
          const p = clamp((S.t - S.b(2) - 0.3 - i * 0.12) / 0.5);
          cell(c, 380 + i * 200, 690, 180, 50, kk[0] + ': ' + kk[1], C.orange, back(p) > 0 ? clamp(p) : 0, { size: 17 });
        });
      }
      const pa = S.pw(2, 'packets go out', 0.6);
      if (pa > 0) {
        const pts = [[300, 820], [1620, 820]];
        E.arrow(c, pts, 1, { col: rgba(C.mint, 0.35), lw: 2, head: false, a: pa });
        for (let i = 0; i < 6; i++) {
          const p = E.pointAt(pts, ((t * 0.18 + i / 6) % 1));
          E.emoji(c, '🔒', p[0], p[1], 26, pa);
        }
        E.txt(c, 'chacha20-poly1305@openssh.com', 960, 868, { size: 18, w: 600, col: C.mint, al: 'center', a: pa, mono: true });
      }
    },
  };

  // ================================================================ TOFU
  SC.tofu = {
    head: 'Whose host key is it? {Trust on first use}',
    draw(c, S) {
      const k = cur(S, 4);
      // beat 0: a key with a question
      const p0 = S.at(0, 0.6, back);
      pop(c, 300, 300, p0, (q) => {
        E.emoji(c, '🔑', 250, 300, 56, q * (k >= 2 ? 0.5 : 1));
        E.txt(c, '?', 330, 300, { size: 70, w: 800, col: C.gold, a: q * (k >= 2 ? 0.5 : 1), glow: 18, glowCol: rgba(C.gold, 0.5) });
        E.txt(c, 'host key K_S: valid signature, but whose?', 420, 300, { size: 22, w: 600, col: C.dim, a: q * (k >= 2 ? 0.5 : 1) });
      });
      // beat 1: TLS vs SSH
      const p1 = S.p(1, 0.6, 0, back);
      const d1 = k >= 2 ? 0.45 : 1;
      pop(c, 300, 520, p1, (q) => {
        E.panel(c, 100, 380, 400, 320, { tint: C.blue, a: q * d1, r: 20 });
        E.txt(c, 'TLS (LECTURE 16)', 130, 415, { size: 18, w: 800, col: C.blue, ls: 2, a: q * d1 });
        ['root CA', 'intermediate', 'leaf: api.example.com'].forEach((l, i) => {
          cell(c, 140, 450 + i * 78, 320, 50, l, C.blue, q * d1, { size: 18 });
          if (i) E.arrow(c, [[300, 450 + i * 78 - 28], [300, 450 + i * 78 - 2]], 1, { col: C.blue, lw: 2, a: q * d1 });
        });
      });
      const ps = S.pw(1, 'Plain', 0.6, 0, back);
      pop(c, 750, 520, ps, (q) => {
        E.panel(c, 560, 380, 380, 320, { tint: S.col, glow: k === 1 ? S.col : null, glowA: 0.4, a: q * d1, r: 20 });
        E.txt(c, 'PLAIN SSH', 590, 415, { size: 18, w: 800, col: S.col, ls: 2, a: q * d1 });
        E.emoji(c, '🧑‍💻', 750, 530, 80, q * d1);
        E.txt(c, 'you decide', 750, 630, { size: 24, w: 700, col: S.col, al: 'center', a: q * d1 });
      });
      // beat 2: the first-connect prompt and known_hosts
      const p2 = S.p(2, 0.6);
      const lines = [
        '$ ssh app1',
        "The authenticity of host 'app1' can't be established.",
        'ED25519 key fingerprint is',
        '  ' + FP + '.',
        'Are you sure you want to continue connecting',
        '(yes/no/[fingerprint])? yes',
      ];
      const rv = Math.floor(lerp(0, lines.join('\n').length, clamp((S.t - S.b(2)) / 2.4)));
      if (p2 > 0) E.codeCard(c, lines, 1000, 225, 830, { size: 17, title: 'terminal', col: S.col, glow: k === 2, a: p2, reveal: rv, hl: { 3: S.col }, hlW: 790 });
      const pkh = S.pw(2, 'saved', 0.6, 0, back);
      pop(c, 1415, 590, pkh, (q) => {
        E.panel(c, 1000, 545, 830, 92, { tint: C.mint, a: q, r: 16 });
        E.txt(c, '~/.ssh/known_hosts', 1026, 570, { size: 16, w: 700, col: C.mint, a: q, mono: true });
        E.txt(c, 'app1 ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIHWT…', 1026, 608, { size: 18, w: 600, col: C.ink, a: q, mono: true });
      });
      // beat 3: a timeline of connects
      const p3 = S.p(3, 0.6);
      if (p3 > 0) {
        E.arrow(c, [[140, 800], [1780, 800]], p3, { col: C.faint, lw: 2, a: 0.8 });
        const ev = [['1st connect', 'unprotected', C.gold, 0], ['2nd', 'same key ✓', C.mint, 0.5], ['3rd', 'same key ✓', C.mint, 0.9], ['100th', 'same key ✓', C.mint, 1.3]];
        ev.forEach((e, i) => {
          const p = clamp((S.t - S.b(3) - e[3]) / 0.5);
          const x = 260 + i * 440;
          E.dot(c, x, 800, 11, e[2], p, 14);
          E.txt(c, e[0], x, 765, { size: 20, w: 700, col: e[2], al: 'center', a: p });
          E.txt(c, e[1], x, 845, { size: 19, w: 600, col: C.dim, al: 'center', a: p });
        });
      }
    },
  };

  // ================================================================ CHANGED
  SC.changed = {
    head: 'The warning you {never ignore}',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      const p0 = S.at(0, 0.5, back);
      const shake = k === 0 ? Math.sin(t * 40) * 4 * Math.max(0, 1 - S.t / 0.8) : 0;
      const d0 = k >= 1 ? 0.7 : 1;
      pop(c, 960, 330, p0, (q) => {
        E.panel(c, 330 + shake, 225, 1260, 200, { tint: C.red, glow: C.red, glowA: k === 0 ? 0.7 : 0.25, a: q * d0, r: 20 });
        E.txt(c, '@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@', 960 + shake, 262, { size: 17, w: 600, col: C.red, al: 'center', a: q * d0, mono: true });
        E.txt(c, 'WARNING: REMOTE HOST IDENTIFICATION HAS CHANGED!', 960 + shake, 300, { size: 21, w: 800, col: C.red, al: 'center', a: q * d0, mono: true });
        E.txt(c, '@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@', 960 + shake, 338, { size: 17, w: 600, col: C.red, al: 'center', a: q * d0, mono: true });
        E.txt(c, 'IT IS POSSIBLE THAT SOMEONE IS DOING SOMETHING NASTY!', 960 + shake, 385, { size: 19, w: 700, col: C.ink, al: 'center', a: q * d0, mono: true });
      });
      // beat 1: two explanations, then check out of band
      const pa = S.pw(1, 'rebuilt', 0.6, 0, back);
      const pb = S.pw(1, 'in the middle', 0.6, 0, back);
      const d1 = k === 2 ? 0.6 : 1;
      pop(c, 360, 560, pa, (q) => {
        E.panel(c, 120, 480, 480, 160, { tint: C.mint, a: q * d1, r: 20 });
        E.emoji(c, '🛠️', 190, 560, 52, q * d1);
        E.txt(c, 'server rebuilt', 250, 540, { size: 26, w: 700, col: C.mint, a: q * d1 });
        E.txt(c, 'new key, harmless', 250, 582, { size: 20, w: 600, col: C.dim, a: q * d1 });
      });
      pop(c, 360, 750, pb, (q) => {
        E.panel(c, 120, 670, 480, 160, { tint: C.pink, a: q * d1, r: 20 });
        E.emoji(c, '🦹', 190, 750, 52, q * d1);
        E.txt(c, 'man in the middle', 250, 730, { size: 26, w: 700, col: C.pink, a: q * d1 });
        E.txt(c, 'Mallory’s key', 250, 772, { size: 20, w: 600, col: C.dim, a: q * d1 });
      });
      const pc = S.pw(1, 'another channel', 0.6, 0, back);
      E.arrow(c, [[610, 560], [760, 655]], clamp(pc), { col: C.gold, lw: 3, a: d1 });
      E.arrow(c, [[610, 750], [760, 665]], clamp(pc), { col: C.gold, lw: 3, a: d1 });
      pop(c, 1000, 660, pc, (q) => {
        E.panel(c, 780, 560, 470, 200, { tint: C.gold, glow: k === 1 ? C.gold : null, glowA: 0.4, a: q * d1, r: 20 });
        E.txt(c, 'Check out of band', 810, 600, { size: 26, w: 800, col: C.gold, a: q * d1 });
        E.txt(c, 'server console · provider · admin', 810, 645, { size: 20, w: 600, col: C.ink, a: q * d1 });
        E.txt(c, 'match?  then:', 810, 690, { size: 20, w: 600, col: C.dim, a: q * d1 });
        E.txt(c, 'ssh-keygen -R app1', 810, 728, { size: 21, w: 700, col: C.mint, a: q * d1, mono: true });
      });
      // beat 2: don't silence it
      const p2 = S.p(2, 0.6, 0, back);
      pop(c, 1560, 660, p2, (q) => {
        E.panel(c, 1300, 560, 520, 200, { tint: C.red, glow: C.red, glowA: 0.5, a: q, r: 20 });
        E.txt(c, '-o StrictHostKeyChecking=no', 1560, 625, { size: 22, w: 700, col: C.ink, al: 'center', a: q, mono: true });
        c.save(); c.globalAlpha *= q; c.strokeStyle = C.red; c.lineWidth = 4;
        const w = clamp((S.t - S.b(2) - 0.4) / 0.4);
        c.beginPath(); c.moveTo(1345, 625); c.lineTo(1345 + 430 * w, 625); c.stroke(); c.restore();
        E.txt(c, 'turns off server authentication', 1560, 690, { size: 20, w: 700, col: C.red, al: 'center', a: q });
      });
    },
  };

  // ================================================================ FINGERPRINT
  SC.fingerprint = {
    head: 'A fingerprint is {SHA-256 of the key blob}',
    draw(c, S) {
      const k = cur(S, 4);
      // beat 0: the three fields
      const a0 = S.at(0, 0.6);
      const segs = [['ssh-ed25519', C.cyan, 'the type'], [BLOB, S.col, 'blob'], ['demo@example', C.dim, 'a comment']];
      const size = 20;
      const gap = 18;
      const widths = segs.map((s) => E.measure(c, s[0], size, 600, true));
      let x = 960 - (widths.reduce((a, b) => a + b, 0) + gap * 2) / 2;
      const xs = [];
      segs.forEach((s, i) => {
        const p = S.pw(0, s[2], 0.5);
        const hi = k === 1 && i === 1;
        E.txt(c, s[0], x, 255, { size, w: 600, col: s[1], a: a0 * (k >= 1 && i !== 1 ? 0.4 : 1), mono: true, glow: hi ? 14 : 0, glowCol: rgba(S.col, 0.6) });
        E.txt(c, s[2], x + widths[i] / 2, 292, { size: 17, w: 600, col: C.faint, al: 'center', a: p * (k >= 1 ? 0.5 : 1) });
        xs.push([x, widths[i]]);
        x += widths[i] + gap;
      });
      // beat 1: decoded blob
      const p1 = S.p(1, 0.8);
      if (p1 > 0) {
        const bx = xs[1][0] + xs[1][1] / 2;
        E.arrow(c, [[bx, 310], [bx, 350]], p1, { col: S.col, lw: 2 });
        E.txt(c, 'Base64-decode', bx + 14, 330, { size: 16, w: 600, col: C.faint, a: p1 });
        const cells = [['00 00 00 0b', 170, C.faint], ['"ssh-ed25519"', 220, C.cyan], ['00 00 00 20', 170, C.faint], ['7593c31e6a92116a … 069201d8  (32-byte key)', 520, S.col]];
        let cx = 960 - (170 + 220 + 170 + 520 + 30) / 2;
        cells.forEach((ce, i) => {
          const p = clamp((S.t - S.b(1) - 0.2 - i * 0.2) / 0.4);
          cell(c, cx, 360, ce[1], 48, ce[0], ce[2], p, { size: 17 });
          cx += ce[1] + 10;
        });
        const pb = S.pw(1, '51 bytes', 0.5, 0, back);
        E.chip(c, 1590, 384, '51 bytes', { col: C.gold, size: 20, a: clamp(pb) });
      }
      // beat 2: hash and encode
      const p2 = S.p(2, 0.7);
      if (p2 > 0) {
        E.arrow(c, [[960, 415], [960, 455]], p2, { col: C.gold, lw: 2 });
        E.txt(c, 'SHA-256  →  Base64, no "=" padding', 980, 436, { size: 17, w: 600, col: C.faint, a: p2 });
        const pf = S.pw(2, 'without padding', 0.6, 0, back);
        pop(c, 960, 500, pf, (q) => E.txt(c, FP, 960, 500, { size: 32, w: 800, col: C.gold, al: 'center', a: q, mono: true, glow: 16, glowCol: rgba(C.gold, 0.5) }));
      }
      // beat 3: the Java + ssh-keygen
      const p3 = S.p(3, 0.6);
      if (p3 > 0) {
        const J = [
          'String[] parts = line.split(" ");               // type, blob, comment',
          'byte[] blob = Base64.getDecoder().decode(parts[1]);',
          'byte[] hash = MessageDigest.getInstance("SHA-256").digest(blob);',
          'String fp = Base64.getEncoder().withoutPadding().encodeToString(hash);',
          'System.out.println("SHA256:" + fp);',
        ];
        const rv = Math.floor(lerp(0, J.join('\n').length, clamp((S.t - S.b(3)) / 1.8)));
        E.codeCard(c, J, 90, 560, 1060, { size: 17, title: 'Fingerprint.java', col: S.col, glow: true, a: p3, reveal: rv, hl: { 1: S.col, 2: C.gold, 3: C.gold }, hlW: 1020 });
        const pk = S.pw(3, 'matches', 0.6, 0, back);
        pop(c, 1490, 660, pk, (q) => {
          E.panel(c, 1180, 560, 650, 220, { tint: C.mint, glow: C.mint, glowA: 0.4, a: q, r: 18 });
          E.txt(c, '$ ssh-keygen -lf demo_key.pub', 1206, 600, { size: 18, w: 600, col: C.dim, a: q, mono: true });
          E.txt(c, '256 SHA256:G2XheaBN7pNuSrYJ…', 1206, 640, { size: 18, w: 600, col: C.ink, a: q, mono: true });
          E.txt(c, '    …KsrhhrqblFDI6wVGW4l16v8cX1g', 1206, 672, { size: 18, w: 600, col: C.ink, a: q, mono: true });
          E.txt(c, '    demo@example (ED25519)', 1206, 704, { size: 18, w: 600, col: C.dim, a: q, mono: true });
          E.check(c, 1780, 740, 26, C.mint, clamp((S.t - S.w(3, 'matches') - 0.3) / 0.5), q);
          E.txt(c, 'same value', 1730, 742, { size: 18, w: 700, col: C.mint, al: 'right', a: q });
        });
      }
    },
  };

  // ================================================================ USER AUTH
  SC.userauth = {
    head: 'Logging in: {password or public key}',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      // left: password
      const a0 = S.at(0, 0.6);
      const dL = k >= 1 ? 0.5 : 1;
      E.panel(c, 90, 220, 820, 640, { tint: C.pink, glow: k === 0 ? C.pink : null, glowA: 0.35, a: a0 * dL, r: 22 });
      E.txt(c, 'PASSWORD', 120, 258, { size: 20, w: 800, col: C.pink, ls: 3, a: a0 * dL });
      actor(c, 210, 380, '💻', 'client', C.ink, a0 * dL);
      actor(c, 790, 380, '🖥️', 'server', C.ink, a0 * dL);
      const pp = S.pw(0, 'travels encrypted', 1.0);
      msg(c, 270, 730, 370, 'password: hunter2', pp, { col: C.pink, a: dL, sub: 'inside the encrypted transport', size: 20 });
      const ps = S.pw(0, 'server sees it', 0.6, 0, back);
      pop(c, 790, 500, ps, (q) => E.chip(c, 790, 500, 'sees "hunter2"', { col: C.gold, size: 20, a: q * dL }));
      const pf = S.pw(0, 'fake host key', 0.6, 0, back);
      pop(c, 500, 680, pf, (q) => {
        E.panel(c, 150, 610, 700, 170, { tint: C.red, a: q * dL, r: 18 });
        E.emoji(c, '🦹', 220, 690, 52, q * dL);
        E.txt(c, 'Accept a fake host key once:', 280, 665, { size: 22, w: 700, col: C.ink, a: q * dL });
        E.txt(c, 'Mallory has the password itself', 280, 708, { size: 22, w: 700, col: C.red, a: q * dL });
      });
      // right: public key
      const p1 = S.p(1, 0.6);
      E.panel(c, 960, 220, 870, 640, { tint: S.col, glow: k >= 1 ? S.col : null, glowA: 0.4, a: p1, r: 22 });
      E.txt(c, 'PUBLIC KEY', 990, 258, { size: 20, w: 800, col: S.col, ls: 3, a: p1 });
      if (p1 > 0) {
        actor(c, 1070, 380, '💻', 'client', C.ink, p1);
        actor(c, 1720, 380, '🖥️', 'server', C.ink, p1);
      }
      const psg = S.pw(1, 'signs data', 0.6, 0, back);
      pop(c, 1395, 330, psg, (q) => {
        E.panel(c, 1150, 290, 490, 90, { tint: C.gold, a: q, r: 14 });
        E.txt(c, 'sign(session ID || user || pubkey)', 1395, 335, { size: 20, w: 700, col: C.gold, al: 'center', a: q, mono: true });
      });
      const pv = S.pw(1, 'checks it against', 0.8);
      msg(c, 1130, 1660, 450, 'signature', pv, { col: S.col, size: 20 });
      pop(c, 1650, 530, clamp(pv * 1.5 - 0.5), (q) => {
        E.txt(c, '~/.ssh/authorized_keys', 1610, 530, { size: 18, w: 600, col: C.dim, al: 'right', a: q, mono: true });
        E.check(c, 1700, 530, 26, C.mint, q, q);
      });
      // beat 2: mallory can't replay
      const p2 = S.p(2, 0.6, 0, back);
      pop(c, 1395, 700, p2, (q) => {
        E.panel(c, 1000, 600, 790, 220, { tint: C.mint, a: q, r: 18 });
        E.emoji(c, '🦹', 1060, 680, 48, q);
        E.txt(c, 'Alice ↔ Mallory:', 1110, 650, { size: 20, w: 700, col: C.ink, a: q });
        E.txt(c, 'session ID 9f3a…', 1450, 650, { size: 20, w: 700, col: C.gold, a: q, mono: true });
        E.txt(c, 'Mallory ↔ server:', 1110, 700, { size: 20, w: 700, col: C.ink, a: q });
        E.txt(c, 'session ID 41c7…', 1450, 700, { size: 20, w: 700, col: C.cyan, a: q, mono: true });
        const pr = S.pw(2, "can't replay", 0.5, 0, back);
        E.txt(c, 'signature fails there: no replay, no secret sent', 1395, 770, { size: 21, w: 700, col: C.mint, al: 'center', a: q * clamp(pr) });
      });
      void t;
    },
  };

  // ================================================================ AGENT
  SC.agent = {
    head: 'Through a bastion: {ProxyJump}, not agent forwarding',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      const LX = 230, LY = 520;
      const a0 = S.at(0, 0.6, back);
      // laptop with agent
      pop(c, LX, LY, a0, (q) => {
        E.panel(c, 90, 330, 290, 400, { tint: C.cyan, glow: k === 0 ? C.cyan : null, glowA: 0.4, a: q, r: 22 });
        E.emoji(c, '💻', LX, 400, 56, q);
        E.txt(c, 'your laptop', LX, 455, { size: 20, w: 700, col: C.ink, al: 'center', a: q });
        cell(c, 120, 500, 230, 120, '', C.gold, q);
        E.txt(c, 'ssh-agent', LX, 528, { size: 20, w: 800, col: C.gold, al: 'center', a: q, mono: true });
        E.emoji(c, '🔑', LX - 40, 580, 30, q);
        E.txt(c, 'keys stay', LX + 20, 582, { size: 17, w: 600, col: C.dim, al: 'center', a: q });
        E.txt(c, 'SSH_AUTH_SOCK', LX, 670, { size: 16, w: 600, col: C.faint, al: 'center', a: q, mono: true });
      });
      const ps = S.pw(0, 'signs on request', 0.6);
      if (ps > 0) {
        const d = k === 0 ? 1 : 0;
        E.arrow(c, [[390, 560], [520, 560]], clamp(ps), { col: C.gold, lw: 2.5, a: d });
        pop(c, 660, 560, ps * d, (q) => E.chip(c, 660, 560, 'signature only', { col: C.gold, size: 20, a: q }));
      }
      const BX = 960, PX = 1640, Y1 = 380, Y2 = 720;
      // beat 1: agent forwarding
      const p1 = S.p(1, 0.6, 0, back);
      const d1 = k === 2 ? 0.45 : 1;
      if (p1 > 0) {
        E.txt(c, 'ssh -A bastion  →  ssh prod1', 1130, 250, { size: 21, w: 700, col: C.pink, al: 'center', a: clamp(p1) * d1, mono: true });
        actor(c, BX, Y1, '🏰', 'bastion', C.ink, clamp(p1) * d1, { size: 48 });
        actor(c, PX, Y1, '🗄️', 'prod1', C.ink, clamp(p1) * d1, { size: 48 });
        E.arrow(c, [[380, 440], [BX - 50, Y1]], clamp(p1), { col: C.cyan, lw: 3, a: d1 });
        E.arrow(c, [[BX + 50, Y1], [PX - 50, Y1]], clamp(p1), { col: C.cyan, lw: 3, a: d1 });
        const pr = S.pw(1, 'root on that bastion', 0.6, 0, back);
        pop(c, BX + 300, Y1 + 100, pr, (q) => {
          E.emoji(c, '😈', BX + 90, Y1 + 100, 40, q * d1);
          E.txt(c, 'root uses your agent socket', BX + 125, Y1 + 90, { size: 20, w: 700, col: C.pink, a: q * d1 });
          E.txt(c, 'to sign logins as you', BX + 125, Y1 + 120, { size: 19, w: 600, col: C.dim, a: q * d1 });
        });
        const pf = S.pw(1, 'socket to your agent', 0.8);
        const back1 = [[BX - 30, Y1 + 40], [600, 500], [380, 560]];
        E.arrow(c, back1, clamp(pf), { col: C.pink, lw: 2.5, dash: [8, 6], a: d1 });
        if (pf >= 1 && k === 1) travel(c, back1, 1.4, t, C.pink, 1, 6);
      }
      // beat 2: proxyjump
      const p2 = S.p(2, 0.6, 0, back);
      if (p2 > 0) {
        E.txt(c, 'ssh -J bastion prod1', 1130, 590, { size: 21, w: 700, col: C.mint, al: 'center', a: clamp(p2), mono: true });
        actor(c, BX, Y2, '🏰', 'bastion', C.ink, clamp(p2), { size: 48 });
        actor(c, PX, Y2, '🗄️', 'prod1', C.ink, clamp(p2), { size: 48 });
        const tun = [[380, 640], [BX, Y2 - 2], [PX - 50, Y2 - 2]];
        E.arrow(c, tun, clamp(p2), { col: C.mint, lw: 5, a: 0.8 });
        for (let i = 0; i < 4; i++) {
          const p = E.pointAt(tun, (t * 0.22 + i / 4) % 1);
          E.emoji(c, '🔒', p[0], p[1] - 2, 22, clamp(p2));
        }
        const pc = S.pw(2, 'relays ciphertext', 0.6, 0, back);
        E.txt(c, 'end-to-end session to prod1; the bastion only relays ciphertext', 1130, 840, { size: 20, w: 700, col: C.mint, al: 'center', a: clamp(pc) });
      }
    },
  };

  // ================================================================ CERTS
  SC.certs = {
    head: 'SSH certificates: {one CA} instead of every key',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 4);
      // beat 0: the mess
      const a0 = S.at(0, 0.6);
      const d0 = k >= 3 ? 0 : k >= 1 ? 0.3 : 1;
      for (let i = 0; i < 12; i++) {
        const x = 1330 + (i % 4) * 120, y = 280 + Math.floor(i / 4) * 120;
        const p = clamp(a0 * 3 - i * 0.15);
        E.emoji(c, '🖥️', x, y, 44, p * d0);
        for (let j = 0; j < 3; j++) E.dot(c, x - 20 + j * 20, y + 38, 4, C.gold, p * d0 * 0.8, 0);
      }
      E.txt(c, '400 servers × every user’s key, and TOFU for each', 1570, 650, { size: 19, w: 600, col: C.dim, al: 'center', a: a0 * d0 });
      // beat 1: CA signs a user key -> certificate
      const p1 = S.p(1, 0.6, 0, back);
      pop(c, 260, 380, p1, (q) => {
        E.panel(c, 100, 250, 320, 260, { tint: C.gold, glow: C.gold, glowA: 0.4, a: q, r: 20 });
        E.emoji(c, '🔐', 260, 330, 56, q);
        E.txt(c, 'user CA key', 260, 400, { size: 24, w: 800, col: C.gold, al: 'center', a: q });
        E.txt(c, 'just a key pair', 260, 440, { size: 18, w: 600, col: C.dim, al: 'center', a: q });
      });
      const pc = S.pw(1, 'signs a user', 0.6, 0, back);
      E.arrow(c, [[430, 380], [520, 380]], clamp(pc), { col: C.gold, lw: 3 });
      pop(c, 820, 440, pc, (q) => {
        E.panel(c, 540, 235, 560, 410, { tint: S.col, glow: S.col, glowA: k === 1 ? 0.5 : 0.2, a: q, r: 20 });
        E.txt(c, 'id_ed25519-cert.pub', 570, 272, { size: 18, w: 800, col: S.col, a: q, mono: true });
        const rows = [['key', 'ssh-ed25519 AAAA…', 'signs a user'], ['key ID', 'alice@example.com', 'signs a user'], ['principals', 'alice, deploy', 'principals'], ['valid', '09:00 → 17:00 (8 h)', 'validity window'], ['signed by', 'user CA', 'validity window']];
        rows.forEach((r, i) => {
          const p = clamp(S.pw(1, r[2], 0.4) - i * 0.05);
          E.txt(c, r[0], 570, 330 + i * 60, { size: 18, w: 700, col: C.faint, a: q * p });
          E.txt(c, r[1], 720, 330 + i * 60, { size: 20, w: 700, col: i === 4 ? C.gold : C.ink, a: q * p, mono: true });
        });
      });
      // beat 2: config lines
      const p2 = S.p(2, 0.6);
      if (p2 > 0) {
        E.codeCard(c, ['TrustedUserCAKeys /etc/ssh/user_ca.pub'], 100, 690, 760, { size: 19, title: 'sshd_config (every server)', col: C.violet, a: p2, glow: k === 2 });
        const ph = S.pw(2, 'Host certificates', 0.6);
        E.codeCard(c, ['@cert-authority *.example.com ssh-ed25519 AAAA…'], 900, 690, 920, { size: 19, title: 'known_hosts (every client)', col: C.mint, a: clamp(ph), glow: k === 2 });
      }
      // beat 3: no chains, expiry
      const p3 = S.p(3, 0.6, 0, back);
      pop(c, 1480, 460, p3, (q) => {
        E.panel(c, 1170, 300, 640, 300, { tint: C.gold, a: q, r: 20 });
        E.txt(c, 'No chains: one CA signs directly', 1200, 345, { size: 23, w: 800, col: C.gold, a: q });
        E.txt(c, 'Revocation: short lifetimes,', 1200, 395, { size: 21, w: 600, col: C.ink, a: q });
        E.txt(c, 'plus RevokedKeys when urgent', 1200, 430, { size: 21, w: 600, col: C.ink, a: q });
        const life = clamp((S.t - S.b(3)) / Math.max(1, S.e(3) - S.b(3)));
        cell(c, 1200, 480, 580, 36, '', C.faint, q, {});
        c.save(); c.globalAlpha *= q; E.rr(c, 1200, 480, 580 * (1 - life), 36, 8); c.fillStyle = rgba(life > 0.85 ? C.red : C.mint, 0.6); c.fill(); c.restore();
        E.txt(c, life > 0.95 ? 'expired' : 'valid for ' + Math.max(0, Math.ceil(8 * (1 - life))) + ' h', 1490, 545, { size: 19, w: 700, col: life > 0.95 ? C.red : C.mint, al: 'center', a: q });
      });
      void t;
    },
  };

  // ================================================================ FORWARD
  SC.forward = {
    head: 'Port forwarding is {just more channels}',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      const a0 = S.at(0, 0.6, back);
      const Y = 430;
      pop(c, 220, Y, a0, (q) => {
        actor(c, 220, Y, '💻', 'your laptop', C.ink, q);
        E.chip(c, 220, Y + 110, 'localhost:5432', { col: C.cyan, size: 19, mono: true, a: q });
      });
      pop(c, 960, Y, a0, (q) => actor(c, 960, Y, '🏰', 'bastion', C.ink, q));
      const pdb = S.pw(1, 'database', 0.6, 0, back);
      pop(c, 1650, Y, Math.max(clamp(pdb), 0), (q) => {
        actor(c, 1650, Y, '🛢️', 'db.internal', C.ink, q);
        E.chip(c, 1650, Y + 110, 'db.internal:5432', { col: C.gold, size: 19, mono: true, a: q });
      });
      E.txt(c, 'ssh -L 5432:db.internal:5432 bastion', 960, 260, { size: 26, w: 700, col: S.col, al: 'center', a: a0, mono: true, glow: 10, glowCol: rgba(S.col, 0.4) });
      // tunnel
      const p0 = S.pw(0, 'carried through', 0.8);
      if (p0 > 0) {
        c.save(); c.globalAlpha *= p0;
        E.rr(c, 290, Y - 26, 590 * ease.inOut(p0), 52, 26); c.fillStyle = rgba(S.col, 0.16); c.fill();
        c.strokeStyle = rgba(S.col, 0.8); c.lineWidth = 2; c.stroke(); c.restore();
        E.txt(c, 'SSH channel (direct-tcpip)', 585, Y - 50, { size: 18, w: 700, col: S.col, al: 'center', a: p0 });
        if (p0 >= 1) for (let i = 0; i < 4; i++) { const u = (t * 0.3 + i / 4) % 1; E.emoji(c, '🔒', lerp(310, 860, u), Y, 22, 1); }
      }
      // last hop
      if (pdb > 0) {
        const hot = k === 1;
        E.arrow(c, [[1020, Y], [1590, Y]], clamp(pdb), { col: C.orange, lw: 3, dash: [10, 8], dashOff: -t * 30 });
        E.txt(c, 'plain database protocol', 1305, Y - 40, { size: 19, w: 700, col: C.orange, al: 'center', a: clamp(pdb) });
        const pn = S.pw(1, "isn't protected", 0.6, 0, back);
        pop(c, 1305, Y + 60, pn, (q) => E.chip(c, 1305, Y + 60, 'not protected by SSH', { col: C.orange, size: 20, a: q * (hot ? 1 : 0.7) }));
      }
      // beat 2: -R and -D
      const pr = S.pw(2, 'Dash R', 0.6, 0, back);
      pop(c, 520, 720, pr, (q) => {
        E.panel(c, 120, 640, 800, 170, { tint: C.violet, a: q, r: 20 });
        E.txt(c, 'ssh -R 8080:localhost:3000 host', 150, 690, { size: 22, w: 700, col: C.violet, a: q, mono: true });
        E.txt(c, 'the server listens on 8080, sends it back to you', 150, 740, { size: 20, w: 600, col: C.ink, a: q });
      });
      const pd = S.pw(2, 'dash D', 0.6, 0, back);
      pop(c, 1400, 720, pd, (q) => {
        E.panel(c, 1000, 640, 800, 170, { tint: C.mint, a: q, r: 20 });
        E.txt(c, 'ssh -D 1080 host', 1030, 690, { size: 22, w: 700, col: C.mint, a: q, mono: true });
        E.txt(c, 'a local SOCKS proxy through the server', 1030, 740, { size: 20, w: 600, col: C.ink, a: q });
      });
    },
  };

  // ================================================================ KEY TYPES
  SC.keytypes = {
    head: 'Key types: {Ed25519}, and the end of ssh-rsa',
    draw(c, S) {
      const k = cur(S, 3);
      const a0 = S.at(0, 0.5);
      const rows = [
        { cells: ['ssh-ed25519', 'Ed25519 key and signature', 'yes: the default'], b: 0, col: C.mint },
        { cells: ['rsa-sha2-256 / -512', 'RSA key, SHA-2 signature', 'yes, for RSA keys'], b: 1, col: C.mint },
        { cells: ['ecdsa-sha2-nistp256', 'ECDSA P-256', 'acceptable'], b: 1, col: C.gold },
        { cells: ['ssh-rsa (signature)', 'RSA with SHA-1', 'no: off by default'], b: 2, col: C.red },
        { cells: ['ssh-dss', 'DSA', 'no: removed'], b: 2, col: C.red },
      ];
      const trs = rows.map((r) => {
        const p = r.b === 0 ? S.p(0, 0.6) : S.p(r.b, 0.6);
        const hot = r.b === k;
        return { cells: r.cells, a: p, hl: hot ? r.col : null, hlA: hot ? 0.13 : 0, glow: 0, cellCols: [r.col, C.ink, r.col], dy: (1 - p) * 10 };
      });
      E.table(c, 150, 230, [{ w: 520 }, { w: 620 }, { w: 480 }], trs, { header: ['NAME YOU’LL SEE', 'WHAT IT IS', 'USE IT?'], rh: 70, size: 24, mono: false, a: a0 });
      // beat 2: the error and the fix
      const pe = S.pw(2, 'Upgrade', 0.6, 0, back);
      pop(c, 960, 750, pe, (q) => {
        E.panel(c, 250, 680, 1420, 150, { tint: C.gold, a: q, r: 20 });
        E.txt(c, 'no matching host key type found. Their offer: ssh-rsa', 960, 728, { size: 22, w: 600, col: C.red, al: 'center', a: q, mono: true });
        E.txt(c, 'fix: upgrade the old side (rsa-sha2-256 or Ed25519), don’t re-enable SHA-1', 960, 782, { size: 22, w: 700, col: C.ink, al: 'center', a: q });
      });
    },
  };

  // ================================================================ MEET
  SC.meet = {
    head: "Where you'll {meet it}",
    draw(c, S) {
      const cards = [
        ['🐙', 'Git over SSH', ['git@host:org/repo.git', 'your key picks the account', 'check the published fingerprint'], [0, 'Git over'], C.cyan],
        ['🤖', 'CI deploy keys', ['one key per repository', 'a pinned known_hosts', 'never StrictHostKeyChecking=no'], [1, 'deploy keys'], C.orange],
        ['🏰', 'Bastion hosts', ['ProxyJump, not -A', 'short-lived certificates', 'no keys on the bastion'], [1, 'Bastions'], C.violet],
        ['🔄', 'Rotating host keys', ['plan the change', 'host certificates help', 'no habit of typing yes'], [2, 'rotating host keys'], C.mint],
      ];
      cards.forEach((cd, i) => {
        const p = S.pw(cd[3][0], cd[3][1], 0.6, 0, back);
        const x = 100 + i * 435, y = 250;
        pop(c, x + 205, y + 280, p, (q) => {
          E.panel(c, x, y, 410, 560, { tint: cd[4], glow: cd[4], glowA: 0.5, a: q, r: 24 });
          E.emoji(c, cd[0], x + 205, y + 100, 72, q);
          E.txt(c, cd[1], x + 205, y + 200, { size: 28, w: 800, al: 'center', col: cd[4], a: q });
          cd[2].forEach((l, j) => E.txt(c, l, x + 205, y + 290 + j * 64, { size: j === 0 && i === 0 ? 18 : 20, w: 600, al: 'center', a: q, mono: (i === 0 && j === 0) || (i === 1 && j === 2) }));
        });
      });
    },
  };

  // ================================================================ RECAP
  SC.recap = {
    head: '{Recap}',
    draw(c, S) {
      const items = [
        ['🔑', 'Ephemeral X25519 exchange; the host key signs H', [0, 'ephemeral'], C.orange],
        ['🆔', 'H is the session ID', [0, 'session ID'], C.gold],
        ['🖥️', 'Trust on first use + fingerprints; heed the warning', [1, 'Trust on first use'], C.cyan],
        ['✍️', 'Users sign data including the session ID', [1, 'Users sign'], C.violet],
        ['🏰', 'ProxyJump, not agent forwarding; certificates at scale', [1, 'not agent forwarding'], C.mint],
      ];
      items.forEach((it, i) => {
        const p = S.pw(it[2][0], it[2][1], 0.6, 0, back);
        const y = 240 + i * 124;
        pop(c, 960, y + 46, p, (q) => {
          E.panel(c, 290, y, 1340, 96, { tint: it[3], glow: it[3], glowA: 0.4, a: q, r: 20 });
          E.emoji(c, it[0], 360, y + 48, 40, q);
          E.txt(c, it[1], 420, y + 48, { size: 30, w: 700, a: q });
        });
      });
    },
  };
})();
