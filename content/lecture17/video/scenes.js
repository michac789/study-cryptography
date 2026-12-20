/* Lecture 17 video scenes (How VPNs Work: IPsec & WireGuard). Registered with LV.def(17); see tools/video/README.md.
   Each scene: draw(c, S, E). Every frame is a pure function of S.t. */
(function () {
  'use strict';
  const SC = window.LV.def(17);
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
    if (o.dash) c.setLineDash(o.dash);
    c.strokeStyle = rgba(col, 0.75);
    c.lineWidth = 1.5;
    c.stroke();
    c.restore();
    if (label != null && label !== '') E.txt(c, label, x + w / 2, y + h / 2 + 1, { size: o.size || 18, w: o.w || 600, mono: o.mono !== false, al: 'center', col: o.tc || C.ink, a });
  }
  // scale-in wrapper around (cx, cy)
  function pop(c, cx, cy, p, fn) {
    if (p <= 0) return;
    c.save(); c.translate(cx, cy); const s = 0.75 + 0.25 * p; c.scale(s, s); c.translate(-cx, -cy);
    fn(clamp(p));
    c.restore();
  }
  // a horizontal message arrow in a sequence diagram
  function msg(c, x1, x2, y, label, p, o = {}) {
    if (p <= 0) return;
    const col = o.col || C.ink;
    const a = o.a == null ? 1 : o.a;
    E.arrow(c, [[x1, y], [x2, y]], ease.inOut(clamp(p * 1.4)), { col, lw: 3, a: a * 0.9, dash: o.dash });
    const lx = (x1 + x2) / 2;
    const ap = clamp(p * 2 - 0.4);
    if (o.enc) E.emoji(c, '🔒', lx - E.measure(c, label, o.size || 21, 700, true) / 2 - 24, y - 22, 20, a * ap);
    E.txt(c, label, lx, y - 22, { size: o.size || 21, w: 700, al: 'center', col: o.tc || col, a: a * ap, mono: true });
    if (o.sub) E.txt(c, o.sub, lx, y + 24, { size: 17, w: 600, al: 'center', col: C.dim, a: a * ap });
  }
  // progressive code reveal over beats: ends = line index where each beat's reveal ends
  function reveal(S, lines, ends, k, d) {
    const lens = lines.map((l) => l.length + 1);
    const upto = (n) => lens.slice(0, n).reduce((s, v) => s + v, 0);
    const prev = k === 0 ? 0 : upto(ends[k - 1]);
    return Math.floor(lerp(prev, upto(ends[k]), clamp((S.t - S.b(k)) / (d || 1.4))));
  }
  // a person / machine with a label
  function actor(c, x, y, emo, label, col, a, o = {}) {
    if (a <= 0) return;
    E.emoji(c, emo, x, y, o.size || 52, a);
    E.txt(c, label, x, y + (o.size || 52) * 0.5 + 24, { size: o.ls || 20, w: 700, al: 'center', col: col || C.ink, a, mono: o.mono });
  }
  // a horizontal bracket with a label above (up) or below
  function bracket(c, x1, x2, y, label, col, a, up) {
    if (a <= 0) return;
    const d = up ? -1 : 1;
    c.save(); c.globalAlpha *= a; c.strokeStyle = col; c.lineWidth = 2.5;
    c.beginPath(); c.moveTo(x1, y); c.lineTo(x1, y + 12 * d); c.lineTo(x2, y + 12 * d); c.lineTo(x2, y); c.stroke(); c.restore();
    E.txt(c, label, (x1 + x2) / 2, y + 34 * d, { size: 18, w: 700, al: 'center', col, a });
  }
  // a tunnel tube between two x positions
  function tube(c, x1, x2, y, h, col, a, t) {
    if (a <= 0) return;
    c.save(); c.globalAlpha *= a;
    E.rr(c, x1, y - h / 2, x2 - x1, h, h / 2);
    c.fillStyle = rgba(col, 0.1); c.fill();
    c.strokeStyle = rgba(col, 0.7); c.lineWidth = 2; c.stroke();
    c.restore();
    for (let i = 0; i < 9; i++) {
      const u = ((t * 0.18 + i / 9) % 1);
      E.dot(c, lerp(x1 + h / 2, x2 - h / 2, u), y + Math.sin(i * 2.1) * h * 0.18, 4, col, a * 0.8, 10);
    }
  }

  // ================================================================ TITLE
  SC.title = {
    noHeader: true,
    draw(c, S) {
      const t = S.t;
      // background: a glowing tunnel with packets flowing through
      const ab = 0.5 * S.at(0, 1.5);
      tube(c, 60, 1860, 880, 50, C.violet, ab, t);
      for (let i = 0; i < 14; i++) {
        const u = ((t * 0.06 + rnd(i, 3)) % 1);
        E.dot(c, 60 + u * 1800, 120 + rnd(i, 9) * 40, 3, C.cyan, ab * 0.6, 8);
      }
      const pk = S.at(0.15, 0.8);
      E.txt(c, 'CRYPTOGRAPHY FOR PROGRAMMERS  ·  LECTURE 17', E.W / 2, 228 - (1 - pk) * 10, { size: 24, w: 700, al: 'center', col: C.cyan, ls: 6, a: pk });
      const lines = ['How VPNs Work:', 'IPsec & WireGuard'];
      let k = 0;
      lines.forEach((title, li) => {
        const size = 100;
        const total = E.measure(c, title, size, 800);
        let x = E.W / 2 - total / 2;
        for (let i = 0; i < title.length; i++, k++) {
          const ch = title[i];
          const w = E.measure(c, ch, size, 800);
          const p = back(clamp((t - 0.3 - k * 0.025) / 0.6));
          const col = mixc(mixc(C.cyan, C.orange, clamp(k / 14)), C.violet, clamp((k - 14) / 12));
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
      g.addColorStop(0, rgba(C.cyan, 0)); g.addColorStop(0.5, rgba(C.orange, 0.9)); g.addColorStop(1, rgba(C.violet, 0));
      c.fillStyle = g; c.fillRect(E.W / 2 - 520 * ul, 532, 1040 * ul, 3);
      c.restore();
      const qs = [
        ['📦', 'A packet inside a packet', 'packets', C.cyan],
        ['🛡️', 'IPsec: ESP + IKEv2', 'Today', C.orange],
        ['🔑', 'WireGuard: keys + Noise', 'how V P Ns work', C.violet],
      ];
      qs.forEach((q, i) => {
        const p = back(clamp((t - S.w(0, q[2]) + 0.4) / 0.6));
        if (p <= 0) return;
        const x = 390 + i * 570, y = 720;
        c.save(); c.translate(x, y); c.scale(0.7 + 0.3 * p, 0.7 + 0.3 * p);
        E.panel(c, -240, -80, 480, 160, { tint: q[3], glow: q[3], glowA: 0.6, a: clamp(p), r: 24 });
        E.emoji(c, q[0], 0, -28, 52, clamp(p));
        E.txt(c, q[1], 0, 42, { size: 28, w: 700, al: 'center', a: clamp(p) });
        c.restore();
      });
    },
  };

  // ================================================================ TUNNEL
  SC.tunnel = {
    head: 'A VPN puts {a packet inside a packet}',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 4);
      const dimTop = k === 3 ? 0.45 : 1;
      // --- packet anatomy (top) ---
      const a0 = S.at(0, 0.6) * dimTop;
      const pEnc = S.pw(0, 'encrypts', 0.7);
      const pWrap = S.pw(0, 'wraps it', 0.9, 0, ease.inOut);
      const innerW = 600, innerX0 = 960 - innerW / 2;
      const outerX = 960 - 1090 / 2;
      const ix = lerp(innerX0, outerX + 390, pWrap);
      const py = 250, ph = 64;
      if (pWrap > 0) {
        cell(c, outerX - 10, py - 12, 1110, ph + 24, '', C.cyan, a0 * pWrap, { fillA: 0.06, r: 14 });
        cell(c, outerX, py, 270, ph, 'outer IP: laptop → gateway', C.cyan, a0 * pWrap, { size: 16, fillA: 0.28 });
        cell(c, outerX + 280, py, 100, ph, 'hdr', C.cyan, a0 * pWrap, { size: 17 });
        cell(c, outerX + 1000, py, 90, ph, 'tag', C.mint, a0 * pWrap, { size: 17, fillA: 0.3 });
      }
      const ic = mixc(C.ink, C.violet, pEnc);
      const parts = [['IP 10.9.0.2 → 10.0.5.20', 270], ['TCP', 110], ['data', 200]];
      let xx = ix;
      parts.forEach((pp, i) => {
        const lab = pEnc > 0.5 ? hexStr(i === 0 ? 16 : i === 1 ? 4 : 10, 40 + i) : pp[0];
        cell(c, xx, py, pp[1], ph, lab, ic, a0, { size: 16, fillA: 0.12 + 0.3 * pEnc, tc: C.ink });
        xx += pp[1] + 10;
      });
      if (pEnc > 0) E.emoji(c, '🔒', ix + innerW / 2, py - 30, 28, a0 * pEnc * (1 - pWrap * 0.0));
      E.txt(c, 'inner packet', ix + innerW / 2, py + ph + 30, { size: 18, w: 700, al: 'center', col: C.dim, a: a0 * (1 - pWrap) });
      // --- the path (middle) ---
      const pPath = S.p(0, 0.6, 0.3) * dimTop;
      const Y = 560;
      actor(c, 180, Y, '💻', 'laptop', C.ink, pPath);
      E.emoji(c, '☁️', 700, Y - 72, 60, pPath * 0.9);
      E.txt(c, 'the internet', 760, Y + 52, { size: 18, w: 600, al: 'center', col: C.dim, a: pPath });
      actor(c, 1360, Y, '🏢', 'VPN gateway', C.cyan, pPath);
      actor(c, 1720, Y, '🖥️', '10.0.5.20', C.ink, pPath, { mono: true });
      tube(c, 240, 1300, Y, 46, C.cyan, pPath * 0.9, t);
      E.arrow(c, [[1420, Y], [1660, Y]], pPath, { col: C.dim, lw: 2, a: pPath });
      // beat 1: a sealed packet travels, then the plain one continues
      const p1 = S.p(1, 0.5);
      if (p1 > 0) {
        const u = ((S.t - S.b(1)) % 4) / 4;
        if (u < 0.75) {
          const x = lerp(260, 1300, u / 0.75);
          E.chip(c, x, Y, 'sealed', { col: C.cyan, size: 17, a: p1 * dimTop, glow: true });
        } else {
          const x = lerp(1420, 1660, (u - 0.75) / 0.25);
          E.chip(c, x, Y - 46, 'original', { col: C.ink, size: 16, a: p1 * dimTop, hollow: true });
        }
        E.emoji(c, '👀', 800, Y - 72, 34, p1 * dimTop);
        E.txt(c, 'sees only laptop ↔ gateway', 760, Y - 125, { size: 18, w: 700, al: 'center', col: C.gold, a: p1 * dimTop });
        E.txt(c, 'checks, unwraps, forwards', 1360, Y - 90, { size: 18, w: 700, al: 'center', col: C.cyan, a: S.pw(1, 'unwraps', 0.6) * dimTop });
      }
      // beat 2: virtual interface + routes
      const p2 = S.p(2, 0.6);
      const d2 = k === 3 ? 0.55 : 1;
      if (p2 > 0) {
        E.chip(c, 180, Y + 100, 'wg0 · 10.9.0.2', { col: C.violet, size: 18, mono: true, a: p2 * d2 });
        E.panel(c, 100, 700, 600, 180, { tint: C.violet, a: p2 * d2, r: 18 });
        E.txt(c, 'ROUTES ON THE LAPTOP', 130, 735, { size: 18, w: 800, col: C.violet, ls: 2, a: p2 * d2 });
        const rp = S.pw(2, 'routes', 0.6);
        E.txt(c, '10.0.0.0/16  →  wg0', 140, 785, { size: 22, w: 700, mono: true, col: C.violet, a: rp * d2 });
        E.txt(c, 'default      →  en0', 140, 835, { size: 22, w: 700, mono: true, col: C.dim, a: rp * d2 });
        E.txt(c, 'into the tunnel', 600, 785, { size: 17, w: 600, al: 'right', col: C.dim, a: rp * d2 });
      }
      // beat 3: site-to-site vs remote access
      const pa = S.pw(3, 'Site to site', 0.6, 0, back);
      const pb = S.pw(3, 'Remote access', 0.6, 0, back);
      pop(c, 1020, 790, pa, (q) => {
        E.panel(c, 760, 700, 520, 180, { tint: C.orange, glow: C.orange, glowA: 0.4, a: q, r: 18 });
        E.txt(c, 'SITE-TO-SITE', 790, 735, { size: 18, w: 800, col: C.orange, ls: 2, a: q });
        E.emoji(c, '🏢', 850, 800, 44, q); E.emoji(c, '☁️', 1190, 800, 44, q);
        tube(c, 890, 1150, 800, 30, C.orange, q, t);
        E.txt(c, 'two networks, two gateways', 1020, 855, { size: 18, w: 600, al: 'center', col: C.dim, a: q });
      });
      pop(c, 1560, 790, pb, (q) => {
        E.panel(c, 1300, 700, 520, 180, { tint: C.mint, glow: C.mint, glowA: 0.4, a: q, r: 18 });
        E.txt(c, 'REMOTE ACCESS', 1330, 735, { size: 18, w: 800, col: C.mint, ls: 2, a: q });
        E.emoji(c, '💻', 1390, 800, 44, q); E.emoji(c, '🏢', 1730, 800, 44, q);
        tube(c, 1430, 1690, 800, 30, C.mint, q, t);
        E.txt(c, 'one device (and its user)', 1560, 855, { size: 18, w: 600, al: 'center', col: C.dim, a: q });
      });
    },
  };

  // ================================================================ ESP
  SC.esp = {
    head: "IPsec's {ESP}: an AEAD around every packet",
    draw(c, S) {
      const k = cur(S, 4);
      const a0 = S.at(0, 0.6);
      E.chip(c, 960, 235, 'RFC 4303 · Encapsulating Security Payload', { col: S.col, size: 20, a: a0 * (k === 3 ? 0.5 : 1) });
      // the ESP packet (tunnel mode)
      const y = 330, h = 66;
      const fields = [
        ['new IP hdr', 190, C.cyan, 1, 'sequence number', 0],
        ['SPI', 110, S.col, 1, 'S P I', 0],
        ['seq #', 120, S.col, 1, 'sequence number', 0.3],
        ['IV', 90, C.dim, 1, 'Then the encrypted', 0],
        ['inner IP | TCP | data', 520, C.violet, 1, 'Then the encrypted', 0.2],
        ['pad · next', 150, C.violet, 1, 'encrypted payload', 0.3],
        ['ICV (tag)', 160, C.mint, 1, 'and an integrity', -0.3],
      ];
      const total = fields.reduce((s, f) => s + f[1] + 8, -8);
      let x = 960 - total / 2;
      const xs = [];
      const dimP = k === 3 ? 0.5 : 1;
      fields.forEach((f, i) => {
        const p = i === 0 ? S.p(0, 0.6, 0.5) : S.pw(1, f[4], 0.5, f[5], back);
        xs.push(x);
        const encd = i === 4 || i === 5;
        const lab = encd && S.pw(2, 'A E A D', 0.5) > 0.5 ? hexStr(i === 4 ? 30 : 6, 70 + i) : f[0];
        pop(c, x + f[1] / 2, y + h / 2, p, (q) => cell(c, x, y, f[1], h, lab, f[2], q * dimP, { size: 17, fillA: encd ? 0.26 : 0.18, tc: C.ink }));
        x += f[1] + 8;
      });
      const xEnd = (i) => xs[i] + fields[i][1];
      // beat 2: what the AEAD covers
      const pA = S.pw(2, 'associated data', 0.6) * dimP;
      bracket(c, xs[1], xEnd(2), y - 8, 'authenticated (AAD)', S.col, pA, true);
      const pE = S.pw(2, 'A E A D', 0.6) * dimP;
      bracket(c, xs[4], xEnd(5), y - 8, 'encrypted + authenticated', C.violet, pE, true);
      if (pE > 0) E.emoji(c, '🔒', xs[4] + 40, y + h / 2, 26, pE);
      bracket(c, xs[6], xEnd(6), y + h + 8, 'tag over all of it', C.mint, pE, false);
      // beat 1: SPI note
      const pS = S.pw(1, 'naming the security association', 0.6) * (k === 1 ? 1 : 0.55) * dimP;
      E.txt(c, 'SPI = which security association (keys, algorithm, counter)', xs[1], 470, { size: 20, w: 600, col: S.col, a: pS });
      // beat 2: the nonce rule, a running sequence number
      const pN = S.pw(2, "Lecture 9's rule", 0.6) * dimP;
      if (pN > 0) {
        E.panel(c, 300, 510, 1320, 90, { tint: C.gold, a: pN, r: 18 });
        const n = 41 + Math.floor((S.t - S.w(2, "Lecture 9's rule")) * 3);
        E.txt(c, 'seq ' + n + ', ' + (n + 1) + ', ' + (n + 2) + ' …', 340, 555, { size: 24, w: 700, mono: true, col: C.gold, a: pN });
        E.txt(c, 'never repeats or wraps under one key: rekey first', 1580, 555, { size: 21, w: 700, al: 'right', col: C.ink, a: pN });
      }
      // beat 3: tunnel vs transport
      const pT = S.pw(3, 'Tunnel mode', 0.6);
      const pR = S.pw(3, 'Transport mode', 0.6);
      const row = (yy, label, col, cells, p) => {
        if (p <= 0) return;
        E.txt(c, label, 110, yy + 30, { size: 22, w: 800, col, a: p });
        let cx = 420;
        cells.forEach((cc) => { cell(c, cx, yy, cc[1], 60, cc[0], cc[2], p, { size: 17, fillA: cc[3] ? 0.3 : 0.15, tc: cc[3] ? C.violet : C.ink }); cx += cc[1] + 8; });
      };
      row(640, 'TUNNEL MODE', C.orange, [['new IP hdr', 190, C.cyan], ['ESP hdr', 130, S.col], ['encrypted: inner IP | TCP | data', 520, C.violet, 1], ['ICV', 110, C.mint]], pT);
      E.txt(c, 'whole inner packet hidden · VPNs', 1500, 670, { size: 19, w: 600, col: C.dim, a: pT, al: 'left' });
      row(760, 'TRANSPORT MODE', C.gold, [['original IP hdr', 190, C.ink], ['ESP hdr', 130, S.col], ['encrypted: TCP | data', 350, C.violet, 1], ['ICV', 110, C.mint]], pR);
      E.txt(c, 'addresses visible · host to host', 1330, 790, { size: 19, w: 600, col: C.dim, a: pR, al: 'left' });
    },
  };

  // ================================================================ IKE
  SC.ike = {
    head: '{IKEv2} sets up the security associations',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 5);
      const a0 = S.at(0, 0.6);
      const XI = 560, XR = 1360;
      actor(c, XI, 240, '🏢', 'initiator', C.ink, a0, { size: 46 });
      actor(c, XR, 240, '☁️', 'responder', C.ink, a0, { size: 46 });
      c.save(); c.globalAlpha *= a0 * 0.5; c.strokeStyle = C.faint; c.lineWidth = 2; c.setLineDash([6, 8]);
      c.beginPath(); c.moveTo(XI, 310); c.lineTo(XI, 880); c.moveTo(XR, 310); c.lineTo(XR, 880); c.stroke(); c.restore();
      const dim = (b) => (k === b ? 1 : 0.5);
      // left column: exchange names
      const tag = (yy, name, sub, col, p, b) => {
        if (p <= 0) return;
        cell(c, 100, yy - 34, 360, 68, '', col, p * dim(b), { fillA: 0.14, r: 14 });
        E.txt(c, name, 120, yy - 8, { size: 20, w: 800, mono: true, col, a: p * dim(b) });
        E.txt(c, sub, 120, yy + 20, { size: 16, w: 600, col: C.dim, a: p * dim(b) });
      };
      // beat 1: IKE_SA_INIT
      const p1 = S.pw(1, 'algorithm proposals', 0.9);
      const p1b = S.pw(1, 'Diffie Hellman', 0.9);
      tag(405, 'IKE_SA_INIT', 'in the clear', S.col, S.p(1, 0.5), 1);
      msg(c, XI + 40, XR - 40, 380, 'SA proposals, KE (DH), Ni', p1, { col: S.col, a: dim(1) });
      msg(c, XR - 40, XI + 40, 450, 'SA choice, KE (DH), Nr', p1b, { col: S.col, a: dim(1) });
      const pk = S.pw(1, 'derive keys', 0.6, 0, back);
      pop(c, 1640, 415, pk, (q) => {
        E.panel(c, 1460, 370, 360, 90, { tint: C.cyan, a: q * dim(1), r: 16 });
        E.txt(c, 'shared DH secret', 1640, 400, { size: 18, w: 700, al: 'center', col: C.cyan, a: q * dim(1) });
        E.txt(c, '→ IKE SA keys (Lecture 11)', 1640, 432, { size: 18, w: 600, al: 'center', col: C.dim, a: q * dim(1) });
      });
      // beat 2: IKE_AUTH
      tag(610, 'IKE_AUTH', 'encrypted', C.violet, S.p(2, 0.5), 2);
      msg(c, XI + 40, XR - 40, 585, 'SK{ IDi, CERT, AUTH, SAi2 }', S.p(2, 0.9, 0.3), { col: C.violet, enc: true, a: dim(2), size: 20 });
      msg(c, XR - 40, XI + 40, 655, 'SK{ IDr, CERT, AUTH, SAr2 }', S.pw(2, 'proof', 0.9), { col: C.violet, enc: true, a: dim(2), size: 20 });
      const ps = S.pw(2, 'signature', 0.6, 0, back);
      const pp = S.pw(2, 'pre-shared key', 0.6, 0, back);
      pop(c, 1640, 590, ps, (q) => E.chip(c, 1640, 590, 'AUTH = signature + certificate', { col: C.violet, size: 17, a: q * dim(2) }));
      pop(c, 1640, 645, pp, (q) => E.chip(c, 1640, 645, 'or a MAC keyed with a PSK', { col: C.gold, size: 17, a: q * dim(2) }));
      // beat 3: child SA pair
      const p3 = S.p(3, 0.6, 0, back);
      tag(745, 'CHILD SA', 'the ESP keys', C.mint, S.p(3, 0.5), 3);
      pop(c, 960, 745, p3, (q) => {
        E.chip(c, 960, 722, '→  SA out · SPI 0x' + hexStr(8, 3), { col: C.mint, size: 18, mono: true, a: q * dim(3) });
        E.chip(c, 960, 770, '←  SA in · SPI 0x' + hexStr(8, 4), { col: C.mint, size: 18, mono: true, a: q * dim(3) });
      });
      E.txt(c, 'one SA per direction', 1640, 748, { size: 19, w: 700, al: 'center', col: C.mint, a: S.pw(3, 'per direction', 0.6) * dim(3) });
      // beat 4: CREATE_CHILD_SA rekey
      tag(845, 'CREATE_CHILD_SA', 'rekeying', C.gold, S.p(4, 0.5), 4);
      const p4 = S.p(4, 0.9, 0.3);
      msg(c, XI + 40, XR - 40, 845, 'new Child SA (+ fresh DH)', p4, { col: C.gold, enc: true, a: dim(4), dash: [10, 8], size: 19 });
      if (p4 > 0) {
        E.gear(c, 1640, 845, 26, t * 1.2, C.gold, p4);
        E.txt(c, 'forward secrecy', 1690, 845, { size: 19, w: 700, col: C.gold, a: S.pw(4, 'forward secrecy', 0.6) });
      }
    },
  };

  // ================================================================ WIREGUARD KEYS
  SC.wgkeys = {
    head: 'WireGuard: the {public key} is the identity',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 4);
      // beat 0: the key pair
      const p0 = S.at(0, 0.6);
      const d0 = k === 0 ? 1 : 0.55;
      E.panel(c, 100, 220, 560, 250, { tint: S.col, glow: k === 0 ? S.col : null, glowA: 0.4, a: p0 * d0, r: 20 });
      E.txt(c, 'STATIC CURVE25519 KEY PAIR', 130, 256, { size: 18, w: 800, col: S.col, ls: 2, a: p0 * d0 });
      const pk1 = S.pw(0, 'static', 0.6);
      E.emoji(c, '🔐', 150, 315, 34, pk1 * d0);
      E.txt(c, 'private: stays on this peer', 190, 315, { size: 20, w: 600, a: pk1 * d0 });
      const pk2 = S.pw(0, 'identity', 0.6);
      E.emoji(c, '🔑', 150, 375, 34, pk2 * d0);
      E.txt(c, 'public = the identity', 190, 375, { size: 20, w: 700, col: S.col, a: pk2 * d0 });
      E.txt(c, '32 bytes · 44 Base64 characters', 190, 425, { size: 18, w: 600, col: C.dim, a: pk2 * d0 });
      // beat 1: peer table
      const p1 = S.p(1, 0.6);
      const rows = [
        ['office gw', 'UUxM…YS1M=', '10.0.0.0/16'],
        ['laptop', 'q3Lf…8Rw0=', '10.9.0.2/32'],
        ['phone', 'Hk2p…Vb4E=', '10.9.0.3/32'],
      ];
      const sendHot = S.pw(2, 'destination address', 0.4);
      const recvHot = S.pw(3, 'inner source address', 0.4);
      if (p1 > 0) {
        E.panel(c, 700, 220, 1120, 250, { tint: S.col, a: p1, r: 20 });
        E.txt(c, '[Peer] ENTRIES ON THE SERVER', 730, 256, { size: 18, w: 800, col: S.col, ls: 2, a: p1 });
        E.table(c, 730, 280, [{ w: 240 }, { w: 380 }, { w: 380 }],
          rows.map((r, i) => ({
            cells: r,
            hl: (i === 0 && sendHot > 0 && k === 2) ? C.orange : (i === 1 && recvHot > 0 && k === 3) ? C.mint : null,
            hlA: i === 0 ? sendHot : recvHot,
            a: S.p(1, 0.5, 0.2 + i * 0.25),
          })),
          { header: ['peer', 'PublicKey', 'AllowedIPs'], rh: 44, size: 20, mono: true, a: p1 });
      }
      // beat 2: sending lane
      const p2 = S.p(2, 0.6);
      const d2 = k === 2 ? 1 : 0.5;
      if (p2 > 0) {
        E.panel(c, 100, 510, 1720, 170, { tint: C.orange, a: p2 * d2, r: 18 });
        E.txt(c, 'SENDING', 130, 545, { size: 18, w: 800, col: C.orange, ls: 3, a: p2 * d2 });
        const u = clamp((S.t - S.b(2)) / 3.2);
        const x = lerp(260, 1600, ease.inOut(u));
        const sealed = x > 900;
        E.chip(c, 900, 545, '10.0.5.20 ∈ 10.0.0.0/16 → office gw', { col: C.orange, size: 18, mono: true, a: p2 * d2 * clamp(u * 3) });
        E.chip(c, x, 620, sealed ? 'sealed for UUxM…' : 'dst 10.0.5.20', { col: sealed ? C.orange : C.ink, size: 19, mono: true, a: p2 * d2, hollow: !sealed });
        E.txt(c, 'cryptokey routing', 1790, 545, { size: 20, w: 800, al: 'right', col: C.orange, a: S.pw(2, 'cryptokey routing', 0.6) * d2 });
      }
      // beat 3: receiving lane
      const p3 = S.p(3, 0.6);
      if (p3 > 0) {
        E.panel(c, 100, 710, 1720, 180, { tint: C.mint, a: p3, r: 18 });
        E.txt(c, 'RECEIVING', 130, 745, { size: 18, w: 800, col: C.mint, ls: 3, a: p3 });
        E.txt(c, "decrypted with the laptop's key", 360, 745, { size: 18, w: 600, col: C.dim, a: p3 });
        const pa = S.pw(3, 'must be in', 0.5, 0, back);
        const pb = S.pw(3, 'Otherwise', 0.5, 0, back);
        E.chip(c, 520, 800, 'src 10.9.0.2', { col: C.mint, size: 19, mono: true, a: clamp(pa) });
        E.txt(c, '∈ 10.9.0.2/32', 760, 800, { size: 19, w: 700, mono: true, col: C.dim, a: clamp(pa) });
        E.check(c, 960, 800, 16, C.mint, clamp(pa), 1);
        E.txt(c, 'forwarded', 1000, 800, { size: 19, w: 700, col: C.mint, a: clamp(pa) });
        E.chip(c, 520, 855, 'src 10.9.0.7', { col: C.red, size: 19, mono: true, a: clamp(pb) });
        E.txt(c, '∉ 10.9.0.2/32', 760, 855, { size: 19, w: 700, mono: true, col: C.dim, a: clamp(pb) });
        E.cross(c, 960, 855, 13, C.red, clamp(pb), 1);
        E.txt(c, 'dropped: no spoofing another peer', 1000, 855, { size: 19, w: 700, col: C.red, a: clamp(pb) });
      }
      void t;
    },
  };

  // ================================================================ NOISE HANDSHAKE
  SC.noise = {
    head: 'One round trip, from the {Noise} framework',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 4);
      const a0 = S.at(0, 0.6);
      const XI = 380, XR = 1540;
      actor(c, XI, 250, '💻', 'initiator', C.ink, a0, { size: 46 });
      actor(c, XR, 250, '🖥️', 'responder', C.ink, a0, { size: 46 });
      c.save(); c.globalAlpha *= a0 * 0.5; c.strokeStyle = C.faint; c.lineWidth = 2; c.setLineDash([6, 8]);
      c.beginPath(); c.moveTo(XI, 315); c.lineTo(XI, 880); c.moveTo(XR, 315); c.lineTo(XR, 880); c.stroke(); c.restore();
      E.chip(c, 960, 240, 'Noise_IKpsk2_25519_ChaChaPoly_BLAKE2s', { col: S.col, size: 19, mono: true, a: S.pw(0, 'Noise framework', 0.6) });
      E.txt(c, '1 round trip', 960, 290, { size: 20, w: 700, al: 'center', col: C.dim, a: S.pw(0, 'one round trip', 0.6) });
      const dim = (b) => (k === b || (k === 2 && b === 1) ? 1 : 0.5);
      // beat 1: initiation
      const p1 = S.p(1, 1.0, 0.2);
      msg(c, XI + 40, XR - 40, 380, 'initiation: e, enc(s), enc(timestamp)', p1, { col: S.col, a: dim(1), size: 20 });
      const pe = S.pw(1, 'eavesdropper', 0.6);
      if (pe > 0) {
        E.emoji(c, '👀', 960, 445, 32, pe * dim(1));
        E.txt(c, 'sees e (random-looking), not who s is', 960, 485, { size: 18, w: 700, al: 'center', col: C.gold, a: pe * dim(1) });
      }
      // beat 2: response + the four DH results
      const p2 = S.p(2, 1.0, 0.2);
      msg(c, XR - 40, XI + 40, 560, 'response: e, enc(empty)', p2, { col: S.col, a: k >= 2 ? (k === 2 ? 1 : 0.5) : 1, size: 20 });
      const dh = [
        ['es', 'eph × static', C.cyan], ['ss', 'static × static', C.cyan],
        ['ee', 'eph × eph', C.pink], ['se', 'static × eph', C.cyan],
      ];
      const pm = S.pw(2, 'Four', 0.6);
      const d2 = k === 2 ? 1 : 0.5;
      dh.forEach((d, i) => {
        const q = S.pw(2, 'Four', 0.5, i * 0.25, back);
        const x = 560 + i * 210;
        pop(c, x, 640, q, (qq) => {
          cell(c, x - 90, 610, 180, 60, '', d[2], qq * d2, { fillA: 0.22, r: 12 });
          E.txt(c, d[0], x, 630, { size: 22, w: 800, mono: true, al: 'center', col: d[2], a: qq * d2 });
          E.txt(c, d[1], x, 656, { size: 15, w: 600, al: 'center', col: C.dim, a: qq * d2 });
        });
      });
      if (pm > 0) {
        E.arrow(c, [[1330, 640], [1420, 640]], S.pw(2, 'Four', 0.5, 1.0), { col: C.ink, lw: 2.5, a: d2 });
        E.txt(c, 'keys', 1470, 640, { size: 20, w: 800, col: C.ink, a: S.pw(2, 'Four', 0.5, 1.2) * d2 });
      }
      E.txt(c, 'static keys authenticate', 760, 705, { size: 18, w: 700, al: 'center', col: C.cyan, a: S.pw(2, 'static keys authenticate', 0.6) * d2 });
      E.txt(c, 'ephemeral keys: forward secrecy', 1190, 705, { size: 18, w: 700, al: 'center', col: C.pink, a: S.pw(2, 'forward secrecy', 0.6) * d2 });
      // beat 3: data packets + rekey timer
      const p3 = S.p(3, 0.6);
      if (p3 > 0) {
        const n = Math.floor((S.t - S.b(3)) * 2.5);
        for (let i = 0; i < 4; i++) {
          const u = (((S.t - S.b(3)) * 0.4 + i / 4) % 1);
          const right = i % 2 === 0;
          const x = right ? lerp(XI + 60, XR - 60, u) : lerp(XR - 60, XI + 60, u);
          E.chip(c, x, right ? 800 : 855, 'ctr ' + (n + i), { col: S.col, size: 16, mono: true, a: p3 * Math.sin(Math.PI * u) });
        }
        E.txt(c, 'ChaCha20-Poly1305 · nonce = 64-bit counter', 960, 755, { size: 19, w: 700, al: 'center', col: S.col, a: p3 });
        const pr = S.pw(3, 'two minutes', 0.6);
        if (pr > 0) {
          const ph = ((S.t - S.w(3, 'two minutes')) / 3) % 1;
          E.ring(c, 1720, 800, 44, C.gold, 5, pr, ph);
          E.txt(c, '~2 min', 1720, 800, { size: 18, w: 800, al: 'center', col: C.gold, a: pr });
          E.txt(c, 'new handshake', 1720, 868, { size: 17, w: 700, al: 'center', col: C.gold, a: pr });
        }
      }
      void t;
    },
  };

  // ================================================================ AGILITY
  SC.agility = {
    head: 'Simplicity versus {agility}',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      // left: negotiated menu
      const pL = S.at(0, 0.6);
      E.panel(c, 100, 220, 830, 420, { tint: C.orange, glow: k === 0 ? C.orange : null, glowA: 0.4, a: pL, r: 22 });
      E.txt(c, 'NEGOTIATED · IPsec/IKEv2, TLS', 130, 256, { size: 19, w: 800, col: C.orange, ls: 2, a: pL });
      const menu = [['AES-GCM', 0], ['ChaCha20-Poly1305', 0], ['AES-CBC + HMAC', 0], ['3DES', 1], ['X25519', 0], ['P-256', 0], ['MODP-1024', 1], ['SHA-1', 1]];
      const pick = Math.floor(((S.t - S.b(0)) / 1.1)) % menu.length;
      menu.forEach((m, i) => {
        const q = S.at(0.3 + i * 0.12, 0.5, back);
        const x = 160 + (i % 2) * 390, y = 310 + Math.floor(i / 2) * 64;
        const hot = k === 0 && i === pick;
        cell(c, x, y, 360, 50, m[0] + (m[1] ? '  (legacy)' : ''), m[1] ? C.red : C.orange, clamp(q) * pL, { size: 18, fillA: hot ? 0.45 : 0.12, tc: m[1] && !hot ? C.red : C.ink });
      });
      E.txt(c, 'agility: swap a weak cipher by configuration', 515, 600, { size: 20, w: 700, al: 'center', col: C.orange, a: S.pw(0, 'agility', 0.6) });
      // right: fixed suite
      const pR = S.p(1, 0.6);
      E.panel(c, 990, 220, 830, 420, { tint: S.col, glow: k === 1 ? S.col : null, glowA: 0.4, a: pR, r: 22 });
      E.txt(c, 'FIXED · WireGuard', 1020, 256, { size: 19, w: 800, col: S.col, ls: 2, a: pR });
      ['Curve25519', 'ChaCha20-Poly1305', 'BLAKE2s'].forEach((s, i) => {
        const q = S.p(1, 0.5, 0.3 + i * 0.25, back);
        cell(c, 1110, 300 + i * 72, 420, 56, s, S.col, clamp(q) * pR, { size: 20, fillA: 0.3 });
        E.emoji(c, '🔒', 1570, 328 + i * 72, 26, clamp(q) * pR);
      });
      const pv = S.pw(1, 'new protocol version', 0.6, 0, back);
      pop(c, 1405, 560, pv, (q) => {
        E.chip(c, 1260, 570, 'v1', { col: S.col, size: 20, a: q });
        E.arrow(c, [[1300, 570], [1500, 570]], q, { col: S.col, lw: 3 });
        E.chip(c, 1550, 570, 'v2', { col: S.col, size: 20, a: q });
        E.txt(c, 'if a primitive breaks', 1405, 535, { size: 18, w: 600, al: 'center', col: C.dim, a: q });
      });
      // beat 2: pay-off + TLS-based VPNs
      const pros = [['less code', 'less code'], ['no downgrade attacks', 'no downgrade'], ['fewer misconfigurations', 'fewer ways']];
      pros.forEach((p, i) => {
        const q = S.pw(2, p[1], 0.5, 0, back);
        E.chip(c, 1405, 710 + i * 60, '✓ ' + p[0], { col: C.mint, size: 21, a: clamp(q), s: 0.8 + 0.2 * clamp(q) });
      });
      const pt = S.pw(2, 'T L S based', 0.6, 0, back);
      pop(c, 515, 770, pt, (q) => {
        E.panel(c, 100, 670, 830, 200, { tint: C.blue, glow: C.blue, glowA: 0.4, a: q, r: 20 });
        E.txt(c, 'TLS-BASED VPNs', 130, 706, { size: 19, w: 800, col: C.blue, ls: 2, a: q });
        E.txt(c, 'the tunnel runs over TLS or DTLS (Lecture 15)', 130, 752, { size: 20, w: 600, a: q });
        E.txt(c, 'negotiated cipher suites, a server certificate', 130, 792, { size: 20, w: 600, a: q });
        E.chip(c, 780, 830, 'port 443', { col: C.blue, size: 19, mono: true, a: S.pw(2, 'port', 0.5) });
        E.txt(c, 'gets through strict firewalls', 130, 832, { size: 19, w: 600, col: C.dim, a: S.pw(2, 'port', 0.5) });
      });
      void t;
    },
  };

  // ================================================================ JAVA
  SC.java = {
    head: 'WireGuard keys from {Java}',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 4);
      const lines = [
        'KeyPair kp = KeyPairGenerator.getInstance("X25519").generateKeyPair();',
        'byte[] der = kp.getPublic().getEncoded();         // 44 bytes',
        'byte[] raw = Arrays.copyOfRange(der, 12, 44);     // the 32-byte key',
        'String wg  = Base64.getEncoder().encodeToString(raw);   // 44 chars',
        '',
        'KeyAgreement ka = KeyAgreement.getInstance("X25519");',
        'ka.init(kp.getPrivate());',
        'ka.doPhase(basePoint9, true);                     // u = 9, like wg pubkey',
        'boolean same = MessageDigest.isEqual(raw, ka.generateSecret());',
      ];
      const ends = [1, 2, 4, 9];
      const hl = {};
      hl[[0, 1, 3, 7][k]] = S.col;
      if (k === 2) hl[2] = S.col;
      E.codeCard(c, lines, 90, 220, 1030, { size: 19, title: 'WgKeys.java', hl, reveal: reveal(S, lines, ends, k, 1.6), a: S.at(0, 0.5) });
      // right: the bytes
      const RX = 1150, RW = 680;
      const p1 = S.pw(1, 'get Encoded', 0.6);
      const p2 = S.p(2, 0.9, 0, ease.inOut);
      if (p1 > 0) {
        E.panel(c, RX, 220, RW, 300, { tint: S.col, a: p1, r: 20 });
        E.txt(c, 'getEncoded(): 44 BYTES', RX + 28, 256, { size: 18, w: 800, col: S.col, ls: 2, a: p1 });
        const cw = (RW - 60) / 44;
        for (let i = 0; i < 44; i++) {
          const hdr = i < 12;
          const q = clamp((S.t - S.w(1, 'get Encoded') - i * 0.03) / 0.3);
          const drop = hdr ? p2 : 0;
          cell(c, RX + 30 + i * cw, 300 + drop * 60, cw - 2, 50, '', hdr ? C.dim : S.col, q * (1 - drop * 0.85), { fillA: hdr ? 0.2 : 0.45, r: 3 });
        }
        E.txt(c, '12-byte X.509 header', RX + 30 + 6 * cw, 380, { size: 17, w: 700, al: 'center', col: C.dim, a: p1 * (1 - p2) });
        E.txt(c, '32-byte key', RX + 30 + 28 * cw, 380, { size: 17, w: 700, al: 'center', col: S.col, a: p1 });
        E.txt(c, '302a300506032b656e032100', RX + 30, 470, { size: 18, w: 600, mono: true, col: C.dim, a: p1 * (1 - p2) });
        E.txt(c, 'header dropped', RX + 30 + 6 * cw, 455, { size: 17, w: 700, al: 'center', col: C.dim, a: p2 * 0.8 });
      }
      // beat 2: Base64
      const pb = S.pw(2, 'standard base sixty-four', 0.6);
      if (pb > 0) {
        E.panel(c, RX, 550, RW, 150, { tint: C.mint, a: pb, r: 20 });
        E.txt(c, 'PublicKey =', RX + 28, 590, { size: 18, w: 800, col: C.mint, a: pb });
        const s = 'UUxM8mIvZqV5vIu79oPZhtQW1k/HwoUonI1GxmuYS1M=';
        const n = Math.floor(clamp((S.t - S.w(2, 'standard base sixty-four')) / 1.2) * s.length);
        E.txt(c, s.slice(0, n), RX + 28, 640, { size: 22, w: 700, mono: true, a: pb });
        E.txt(c, '44 chars, "=" padding, not URL-safe', RX + 28, 680, { size: 17, w: 600, col: C.dim, a: S.pw(2, 'equals sign', 0.5) });
      }
      // beat 3: the check
      const pc = S.pw(3, 'base point', 0.6, 0, back);
      pop(c, RX + RW / 2, 790, pc, (q) => {
        E.panel(c, RX, 730, RW, 140, { tint: C.gold, glow: C.gold, glowA: 0.5, a: q, r: 20 });
        E.txt(c, 'X25519(private, 9) == public', RX + 28, 772, { size: 22, w: 700, mono: true, col: C.gold, a: q });
        E.txt(c, 'what wg pubkey computes', RX + 28, 820, { size: 18, w: 600, col: C.dim, a: q });
        E.check(c, RX + RW - 70, 790, 26, C.mint, S.pw(3, 'match', 0.6), q);
      });
      void t;
    },
  };

  // ================================================================ LIMITS
  SC.limits = {
    head: "What a VPN {doesn't} protect",
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      const a0 = S.at(0, 0.6);
      const Y = 400;
      const nodes = [[180, '💻', 'you'], [480, '☕', 'café Wi-Fi'], [780, '📡', 'ISP'], [1100, '🏢', 'VPN gateway'], [1720, '🌐', 'website']];
      tube(c, 220, 1060, Y, 54, C.violet, a0 * 0.9, t);
      E.txt(c, 'protected by the VPN', 640, Y - 70, { size: 19, w: 700, al: 'center', col: C.violet, a: a0 });
      nodes.forEach((n, i) => actor(c, n[0], Y, n[1], n[2], i === 3 ? C.pink : C.ink, a0, { size: 48 }));
      const pT = S.pw(0, 'After the gateway', 0.6);
      E.arrow(c, [[1160, Y], [1660, Y]], pT, { col: C.dim, lw: 3, dash: [10, 8] });
      E.emoji(c, '🔒', 1410, Y - 40, 28, pT);
      E.txt(c, "up to TLS (the app's job)", 1410, Y - 76, { size: 19, w: 700, al: 'center', col: C.cyan, a: pT });
      // beat 1: who sees what
      const pc = S.pw(1, 'blind', 0.6);
      if (pc > 0) {
        E.emoji(c, '🙈', 480, Y + 110, 36, pc);
        E.txt(c, 'sees only ciphertext', 480, Y + 150, { size: 18, w: 700, al: 'center', col: C.mint, a: pc * (k === 1 ? 1 : 0.6) });
      }
      const pv = S.pw(1, 'operator sees everything', 0.6, 0, back);
      if (pv > 0) {
        E.emoji(c, '👁️', 1100, Y + 115, 40, clamp(pv));
        E.txt(c, 'decrypts and sees everything', 1100, Y + 160, { size: 19, w: 800, al: 'center', col: C.pink, a: clamp(pv) * (k === 1 ? 1 : 0.6) });
        E.txt(c, 'trust moved, not removed', 1100, Y + 192, { size: 18, w: 600, al: 'center', col: C.dim, a: clamp(pv) * (k === 1 ? 1 : 0.6) });
      }
      // beat 2: not hidden
      const items = [
        ['that you use a VPN', 'that you use'], ['size and timing', 'size and timing'],
        ['logins and cookies', 'logins and cookies'], ['DNS leaks', 'D N S that leaks'],
      ];
      items.forEach((it, i) => {
        const q = S.pw(2, it[1], 0.5, 0, back);
        const x = 330 + i * 420;
        pop(c, x, 760, q, (qq) => {
          E.panel(c, x - 190, 710, 380, 100, { tint: C.pink, glow: C.pink, glowA: 0.3, a: qq, r: 18 });
          E.txt(c, 'NOT HIDDEN', x, 742, { size: 15, w: 800, al: 'center', col: C.pink, ls: 2, a: qq });
          E.txt(c, it[0], x, 780, { size: 22, w: 700, al: 'center', a: qq });
        });
      });
    },
  };

  // ================================================================ MEET
  SC.meet = {
    head: "Where you'll {meet it}",
    draw(c, S) {
      const cards = [
        ['🧑‍💻', 'Corporate VPNs', ['remote access', 'device key + user login'], 'corporate remote access', C.cyan],
        ['☁️', 'Cloud site-to-site', ['IPsec office ↔ cloud', 'long random PSK'], 'I P sec links', C.orange],
        ['🔑', 'Your own servers', ['WireGuard peers', 'review AllowedIPs'], 'WireGuard between servers', C.violet],
        ['📢', 'VPN marketing', ['"military-grade"', 'trust moves, not anonymity'], 'and in consumer', C.pink],
      ];
      cards.forEach((cd, i) => {
        const p = S.pw(0, cd[3], 0.6, 0, back);
        const x = 100 + i * 435, y = 250;
        pop(c, x + 200, y + 280, p, (q) => {
          E.panel(c, x, y, 400, 560, { tint: cd[4], glow: cd[4], glowA: 0.5, a: q, r: 24 });
          E.emoji(c, cd[0], x + 200, y + 110, 72, q);
          E.txt(c, cd[1], x + 200, y + 220, { size: 29, w: 800, al: 'center', col: cd[4], a: q });
          cd[2].forEach((l, j) => E.txt(c, l, x + 200, y + 320 + j * 64, { size: 22, w: 600, al: 'center', a: q }));
        });
      });
    },
  };

  // ================================================================ RECAP
  SC.recap = {
    head: '{Recap}',
    draw(c, S) {
      const items = [
        ['📦', 'A VPN is a packet inside a packet', 'packet inside', C.cyan],
        ['🛡️', 'IPsec = ESP (AEAD per packet) + IKEv2 (DH + auth)', 'E S P plus', C.orange],
        ['🔑', 'WireGuard: keys as identity, a Noise handshake', 'keys as identity', C.violet],
        ['🧩', 'No negotiation: simplicity over agility', 'no negotiation', C.gold],
        ['⚖️', "A VPN moves trust; it doesn't remove it", 'moves trust', C.pink],
      ];
      items.forEach((it, i) => {
        const p = S.pw(0, it[2], 0.6, 0, back);
        const y = 240 + i * 125;
        pop(c, 960, y + 46, p, (q) => {
          E.panel(c, 300, y, 1320, 96, { tint: it[3], glow: it[3], glowA: 0.4, a: q, r: 20 });
          E.emoji(c, it[0], 370, y + 48, 40, q);
          E.txt(c, it[1], 430, y + 48, { size: 30, w: 700, a: q });
        });
      });
    },
  };
})();
