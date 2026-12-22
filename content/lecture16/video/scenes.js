/* Lecture 16 video scenes (Certificates, PKI & TLS). Registered with LV.def(16); see tools/video/README.md.
   Each scene: draw(c, S, E). Every frame is a pure function of S.t. */
(function () {
  'use strict';
  const SC = window.LV.def(16);
  const E = window.ENGINE;
  const { C, clamp, lerp, ease, rnd, rgba, mixc } = E;
  const back = ease.back;
  const HEX = '0123456789abcdef';
  const hexStr = (n, seed) => { let s = ''; for (let i = 0; i < n; i++) s += HEX[Math.floor(rnd(i, seed) * 16)]; return s; };
  const hexPairs = (n, seed) => { const o = []; for (let i = 0; i < n; i++) o.push(hexStr(2, seed * 31 + i)); return o.join(':'); };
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
  // scale-in wrapper around (cx, cy)
  function pop(c, cx, cy, p, fn) {
    if (p <= 0) return;
    c.save(); c.translate(cx, cy); const s = 0.75 + 0.25 * p; c.scale(s, s); c.translate(-cx, -cy);
    fn(clamp(p));
    c.restore();
  }
  // a wax-seal style signature stamp
  function seal(c, x, y, r, col, a, label) {
    if (a <= 0) return;
    E.dot(c, x, y, r, rgba(col, 0.25), a, 14);
    E.ring(c, x, y, r, col, 2.5, a, 1);
    E.ring(c, x, y, r - 7, col, 1.2, a * 0.7, 1);
    E.txt(c, label || 'sig', x, y + 1, { size: Math.round(r * 0.55), w: 800, al: 'center', col, a, mono: true });
  }
  // a mini certificate card: kicker, subject, issuer line, key chip, seal
  function certCard(c, x, y, w, h, o) {
    const a = o.a == null ? 1 : o.a;
    if (a <= 0) return;
    const col = o.col || C.orange;
    E.panel(c, x, y, w, h, { tint: col, glow: o.glow ? col : null, glowA: o.glow || 0, a, r: 16 });
    c.save(); c.globalAlpha *= a;
    E.rr(c, x, y, w, 44, 16); c.fillStyle = rgba(col, 0.22); c.fill();
    c.restore();
    E.txt(c, o.kicker, x + 20, y + 23, { size: 17, w: 800, col, ls: 2, a });
    if (o.badge) E.txt(c, o.badge, x + w - 18, y + 23, { size: 16, w: 700, col: C.dim, al: 'right', a });
    E.txt(c, o.subject, x + 20, y + 80, { size: o.ss || 22, w: 700, mono: true, a });
    E.txt(c, 'issuer: ' + o.issuer, x + 20, y + 118, { size: 17, w: 600, col: C.dim, a, mono: true });
    if (h >= 190) {
      E.emoji(c, '🔑', x + 34, y + 160, 22, a);
      E.txt(c, o.key || 'public key ' + hexPairs(4, o.seed || 3) + '…', x + 54, y + 160, { size: 16, w: 600, col: C.faint, a, mono: true });
    }
    seal(c, x + w - 46, y + h - 46, 28, o.sealCol || col, a * (o.sealA == null ? 1 : o.sealA), o.sealLabel);
  }
  // a horizontal message arrow in a sequence diagram
  function msg(c, x1, x2, y, label, p, o = {}) {
    if (p <= 0) return;
    const col = o.col || C.ink;
    const a = o.a == null ? 1 : o.a;
    E.arrow(c, [[x1, y], [x2, y]], ease.inOut(clamp(p * 1.4)), { col, lw: 3, a: a * 0.9 });
    const lx = (x1 + x2) / 2;
    const ap = clamp(p * 2 - 0.4);
    if (o.enc) E.emoji(c, '🔒', lx - E.measure(c, label, o.size || 22, 700, true) / 2 - 22, y - 22, 20, a * ap);
    E.txt(c, label, lx, y - 22, { size: o.size || 22, w: 700, al: 'center', col: o.tc || col, a: a * ap, mono: true });
    if (o.sub) E.txt(c, o.sub, lx, y + 22, { size: 17, w: 600, al: 'center', col: C.dim, a: a * ap });
  }
  // progressive code reveal over beats: ends = line index where each beat's reveal ends
  function reveal(S, lines, ends, k, d) {
    const lens = lines.map((l) => l.length + 1);
    const upto = (n) => lens.slice(0, n).reduce((s, v) => s + v, 0);
    const prev = k === 0 ? 0 : upto(ends[k - 1]);
    return Math.floor(lerp(prev, upto(ends[k]), clamp((S.t - S.b(k)) / (d || 1.4))));
  }
  // a side note card (mono kicker + one dim line)
  function note(c, x, y, w, title, line, col, p, on) {
    if (p <= 0) return;
    pop(c, x + w / 2, y + 55, p, (q) => {
      E.panel(c, x, y, w, 110, { tint: col, a: q * (on ? 1 : 0.55), r: 18 });
      E.txt(c, title, x + 26, y + 38, { size: 21, w: 800, col, a: q, mono: true });
      E.txt(c, line, x + 26, y + 76, { size: 19, w: 600, col: C.dim, a: q });
    });
  }
  // a person / machine with a label
  function actor(c, x, y, emo, label, col, a, o = {}) {
    if (a <= 0) return;
    E.emoji(c, emo, x, y, o.size || 52, a);
    E.txt(c, label, x, y + (o.size || 52) * 0.5 + 24, { size: o.ls || 20, w: 700, al: 'center', col: col || C.ink, a, mono: o.mono });
  }

  // ================================================================ TITLE
  SC.title = {
    noHeader: true,
    draw(c, S) {
      const t = S.t;
      // a slowly drifting trust tree in the background
      const ab = 0.55 * S.at(0, 1.5);
      const nodes = [[960, 120]];
      for (let i = 0; i < 4; i++) nodes.push([360 + i * 400, 300]);
      for (let i = 0; i < 10; i++) nodes.push([150 + i * 180, 960]);
      const par = (i) => (i === 0 ? -1 : i <= 4 ? 0 : 1 + Math.floor((i - 5) / 2.5));
      nodes.forEach((n, i) => {
        const dx = Math.sin(t * 0.4 + i) * 8, dy = Math.cos(t * 0.33 + i * 1.7) * 6;
        const pi = par(i);
        if (pi >= 0) {
          const pn = nodes[pi];
          E.arrow(c, [[pn[0], pn[1]], [n[0] + dx, n[1] + dy]], 1, { col: rgba(C.orange, 0.35), lw: 1.5, head: false, a: ab });
        }
        const pulse = 0.5 + 0.5 * Math.sin(t * 2 + i);
        E.dot(c, n[0] + dx, n[1] + dy, i === 0 ? 10 : 6, i === 0 ? C.gold : C.cyan, ab * (0.5 + 0.5 * pulse), 12);
      });
      const pk = S.at(0.15, 0.8);
      E.txt(c, 'CRYPTOGRAPHY FOR PROGRAMMERS  ·  LECTURE 16', E.W / 2, 228 - (1 - pk) * 10, { size: 24, w: 700, al: 'center', col: C.cyan, ls: 6, a: pk });
      const lines = ['Certificates,', 'PKI & TLS'];
      let k = 0;
      lines.forEach((title, li) => {
        const size = 104;
        const total = E.measure(c, title, size, 800);
        let x = E.W / 2 - total / 2;
        for (let i = 0; i < title.length; i++, k++) {
          const ch = title[i];
          const w = E.measure(c, ch, size, 800);
          const p = back(clamp((t - 0.3 - k * 0.025) / 0.6));
          const col = mixc(mixc(C.cyan, C.orange, clamp(k / 12)), C.violet, clamp((k - 12) / 10));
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
      g.addColorStop(0, rgba(C.cyan, 0)); g.addColorStop(0.5, rgba(C.orange, 0.9)); g.addColorStop(1, rgba(C.violet, 0));
      c.fillStyle = g; c.fillRect(E.W / 2 - 520 * ul, 536, 1040 * ul, 3);
      c.restore();
      const qs = [
        ['🔑', 'Whose key is this?', 'Whose public key', C.cyan],
        ['📜', 'Certificates & PKI', 'Every', C.orange],
        ['🔒', 'The TLS 1.3 handshake', 'Today', C.violet],
      ];
      qs.forEach((q, i) => {
        const p = back(clamp((t - S.w(0, q[2]) + 0.4) / 0.6));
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

  // ================================================================ PROBLEM
  SC.problem = {
    head: 'A key exchange needs to know {whose key} it got',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      // panel A: Lecture 11, the man in the middle
      const pa = S.at(0, 0.6);
      const dA = k === 2 ? 0.5 : 1;
      E.panel(c, 100, 220, 540, 470, { tint: C.cyan, glow: k === 0 ? C.cyan : null, glowA: 0.4, a: pa * dA, r: 22 });
      E.txt(c, 'LECTURE 11: KEY EXCHANGE', 130, 258, { size: 19, w: 800, col: C.cyan, ls: 3, a: pa * dA });
      actor(c, 180, 380, '👩', 'Alice', C.ink, pa * dA);
      actor(c, 560, 380, '👨', 'Bob', C.ink, pa * dA);
      const pm = S.pw(0, 'Mallory', 0.6, 0, back);
      const mA = clamp(pm) * dA;
      E.arrow(c, [[230, 372], [510, 372]], 1, { col: C.cyan, lw: 3, a: pa * dA * (1 - clamp(pm)) });
      E.txt(c, 'g^a  ⇄  g^b', 370, 340, { size: 22, w: 700, mono: true, al: 'center', col: C.cyan, a: pa * dA * (1 - clamp(pm)) });
      if (mA > 0) {
        actor(c, 370, 520, '🦹', 'Mallory', C.pink, mA);
        E.arrow(c, [[220, 420], [330, 500]], clamp(pm), { col: C.pink, lw: 3, a: dA });
        E.arrow(c, [[410, 500], [520, 420]], clamp(pm), { col: C.pink, lw: 3, a: dA });
        E.txt(c, 'unauthenticated: she swaps both keys', 370, 640, { size: 20, w: 700, al: 'center', col: C.pink, a: mA });
      }
      // panel B: Lecture 14, a signature
      const pb = S.p(1, 0.6);
      const dB = k === 2 ? 0.5 : 1;
      E.panel(c, 690, 220, 540, 470, { tint: C.violet, glow: k === 1 ? C.violet : null, glowA: 0.4, a: pb * dB, r: 22 });
      E.txt(c, 'LECTURE 14: SIGNATURE', 720, 258, { size: 19, w: 800, col: C.violet, ls: 3, a: pb * dB });
      E.chip(c, 960, 340, 'verify(pub, msg, sig) → true', { col: C.violet, size: 22, mono: true, a: pb * dB });
      E.check(c, 960, 420, 30, C.mint, S.p(1, 0.6, 0.5), pb * dB);
      E.txt(c, 'the holder of this key signed it', 960, 480, { size: 21, w: 600, al: 'center', col: C.dim, a: pb * dB });
      const pq = S.pw(1, 'whose name', 0.6, 0, back);
      E.txt(c, '?', 960, 570, { size: 80, w: 800, al: 'center', col: C.gold, a: clamp(pq) * dB, glow: 20, glowCol: rgba(C.gold, 0.6) });
      E.txt(c, 'but whose key is it?', 960, 640, { size: 21, w: 700, al: 'center', col: C.gold, a: clamp(pq) * dB });
      // panel C: the certificate
      const pc = S.pw(2, 'signed statement', 0.7, 0, back);
      pop(c, 1525, 455, pc, (q) => {
        E.panel(c, 1280, 220, 540, 470, { tint: C.orange, glow: C.orange, glowA: 0.5 * q, a: q, r: 22 });
        E.txt(c, 'A CERTIFICATE', 1310, 258, { size: 19, w: 800, col: C.orange, ls: 3, a: q });
        const pn = S.pw(2, 'belongs to', 0.5);
        E.txt(c, 'api.example.com', 1550, 330, { size: 28, w: 800, al: 'center', mono: true, a: q * pn });
        E.txt(c, '↕ belongs to', 1550, 380, { size: 20, w: 600, al: 'center', col: C.dim, a: q * pn });
        E.emoji(c, '🔑', 1430, 432, 30, q * pn);
        E.txt(c, hexPairs(6, 7) + '…', 1460, 432, { size: 20, w: 600, mono: true, col: C.cyan, a: q * pn });
        const pt = S.pw(2, 'belongs to', 0.6, 1.0);
        seal(c, 1550, 545, 46, C.orange, q * pt, 'CA');
        E.txt(c, 'signed by a CA you already trust', 1550, 635, { size: 20, w: 700, al: 'center', col: C.orange, a: q * pt });
      });
      const pf = S.pw(2, 'belongs to', 0.6, 1.6, back);
      E.chip(c, 960, 790, 'certificate = a name + a public key, signed by a trusted issuer', { col: C.orange, size: 28, a: clamp(pf), s: 0.7 + 0.3 * pf });
      void t;
    },
  };

  // ================================================================ X.509
  SC.x509 = {
    head: 'Inside an {X.509} certificate',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      const a0 = S.at(0, 0.6);
      const X = 100, Y = 220, W = 980;
      E.panel(c, X, Y, W, 660, { tint: S.col, glow: S.col, glowA: 0.3, a: a0, r: 22 });
      c.save(); c.globalAlpha *= a0; E.rr(c, X, Y, W, 52, 22); c.fillStyle = rgba(S.col, 0.2); c.fill(); c.restore();
      E.txt(c, 'X.509 v3 CERTIFICATE', X + 30, Y + 27, { size: 19, w: 800, col: S.col, ls: 3, a: a0 });
      E.txt(c, 'serial 3f:9a:c2:71', X + W - 30, Y + 27, { size: 17, w: 600, col: C.dim, al: 'right', mono: true, a: a0 });
      const rows = [
        // [label, value, beat, phrase, col]
        ['Subject', 'CN=api.example.com', 0, 'subject names', C.orange],
        ['SAN', 'DNS: api.example.com, www.example.com', 0, 'alternative names', C.orange],
        ['Public key', 'EC P-256  04:' + hexPairs(8, 5) + '…', 1, 'public key', C.cyan],
        ['Issuer', 'CN=Demo Intermediate CA', 1, 'issuer', C.cyan],
        ['Validity', 'not before 2026-12-16   not after 2027-03-16', 1, 'validity', C.cyan],
        ['Extensions', 'CA: false   key usage: digitalSignature   serverAuth', 2, 'Extensions', C.gold],
        ['Signature', "ECDSA-SHA256 by the issuer's private key", 2, "issuer's signature", C.pink],
      ];
      rows.forEach((r, i) => {
        const y = Y + 100 + i * 78;
        const p = S.pw(r[2], r[3], 0.5);
        const on = k === r[2];
        if (on && p > 0) cell(c, X + 16, y - 30, W - 32, 62, '', r[4], p, { fillA: 0.12, r: 12 });
        E.txt(c, r[0], X + 40, y, { size: 21, w: 800, col: r[4], a: a0 * (0.35 + 0.65 * p) });
        E.txt(c, r[1], X + 230, y, { size: i === 5 ? 18 : 20, w: 600, mono: true, a: a0 * p * (on || k > r[2] ? 1 : 0.5) });
      });
      // the signature covers everything: a bracket
      const ps = S.pw(2, "issuer's signature", 0.9, 0, ease.inOut);
      if (ps > 0) {
        c.save(); c.globalAlpha *= ps; c.strokeStyle = C.pink; c.lineWidth = 3;
        c.beginPath(); c.moveTo(X + 22, Y + 70); c.lineTo(X + 8, Y + 70); c.lineTo(X + 8, Y + 70 + 450 * ps); c.lineTo(X + 22, Y + 70 + 450 * ps); c.stroke(); c.restore();
      }
      // right: notes per beat
      const RX = 1130, RW = 690;
      // beat 0: host name matching
      const p0 = S.pw(0, 'every host name', 0.6);
      E.panel(c, RX, 220, RW, 200, { tint: C.orange, a: p0 * (k === 0 ? 1 : 0.5), r: 20 });
      E.txt(c, 'THE CLIENT MATCHES THE SAN', RX + 28, 256, { size: 18, w: 800, col: C.orange, ls: 2, a: p0 });
      const hosts = [['www.example.com', true], ['api.example.com', true], ['shop.example.com', false]];
      hosts.forEach((h, i) => {
        const q = S.pw(0, 'every host name', 0.4, 0.3 + i * 0.35, back);
        const y = 300 + i * 40;
        E.txt(c, h[0], RX + 40, y, { size: 20, w: 600, mono: true, a: clamp(q) });
        if (h[1]) E.check(c, RX + 330, y, 14, C.mint, clamp(q), 1); else E.cross(c, RX + 330, y, 12, C.red, clamp(q), 1);
      });
      E.txt(c, 'SAN, not the CN', RX + 520, 340, { size: 20, w: 700, col: C.dim, al: 'center', a: p0 * S.pw(0, 'every host name', 0.5, 1.2) });
      // beat 1: validity window
      const p1 = S.pw(1, 'validity', 0.6);
      E.panel(c, RX, 450, RW, 180, { tint: C.cyan, a: p1 * (k === 1 ? 1 : 0.5), r: 20 });
      E.txt(c, 'VALID ONLY INSIDE THE WINDOW', RX + 28, 486, { size: 18, w: 800, col: C.cyan, ls: 2, a: p1 });
      const bx = RX + 50, bw = RW - 100, by = 560;
      cell(c, bx + bw * 0.2, by - 14, bw * 0.55, 28, '', C.cyan, p1, { fillA: 0.35, r: 14 });
      E.arrow(c, [[bx, by], [bx + bw, by]], p1, { col: C.dim, lw: 2, head: true });
      E.txt(c, 'not before', bx + bw * 0.2, by + 40, { size: 17, w: 600, col: C.dim, al: 'center', a: p1 });
      E.txt(c, 'not after', bx + bw * 0.75, by + 40, { size: 17, w: 600, col: C.dim, al: 'center', a: S.pw(1, 'not before', 0.5, 0.5) });
      const now = (t * 0.12) % 1;
      const inside = now > 0.2 && now < 0.75;
      E.dot(c, bx + bw * now, by, 9, inside ? C.mint : C.red, p1, 12);
      // beat 2: CA flag + signature
      const p2 = S.pw(2, 'Extensions', 0.6);
      E.panel(c, RX, 660, RW, 220, { tint: C.gold, a: p2 * (k === 2 ? 1 : 0.5), r: 20 });
      E.txt(c, 'CA: false', RX + 28, 704, { size: 24, w: 800, mono: true, col: C.gold, a: p2 });
      E.txt(c, 'this leaf may not sign other certificates', RX + 200, 704, { size: 19, w: 600, col: C.dim, a: p2 });
      const pz = S.pw(2, "issuer's signature", 0.6, 0, back);
      seal(c, RX + 80, 800, 40, C.pink, clamp(pz), 'sig');
      E.para(c, 'Change one byte anywhere and the signature fails', RX + 150, 785, RW - 180, { size: 20, w: 600, col: C.ink, a: clamp(pz), lh: 1.3 });
    },
  };

  // ================================================================ CHAIN
  SC.chain = {
    head: 'A {chain} of signatures up to a trusted root',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      const a0 = S.at(0, 0.6);
      const cy = 235, ch = 220, cw = 480;
      const xs = [110, 720, 1330];
      const pR = S.pw(0, 'trust store', 0.6);
      const pI = S.pw(1, 'intermediate C As', 0.6, 0, back);
      const pL = S.pw(1, 'leaf certificate', 0.6, 0, back);
      // verification walk in beat 2
      const v0 = S.pw(2, 'every signature', 0.01);
      const walk = clamp((S.t - S.w(2, 'every signature')) / 2.2);
      const bad = S.pw(2, 'One bad link', 0.4);
      const lit = (i) => v0 > 0 && walk >= (2 - i) / 2.2 * 1.0 ? 1 : 0;
      pop(c, xs[0] + cw / 2, cy + ch / 2, pR, (q) => certCard(c, xs[0], cy, cw, ch, { kicker: 'ROOT CA', badge: 'self-signed', subject: 'CN=Demo Root CA', issuer: 'itself', col: C.gold, a: q * a0, glow: lit(0) * 0.6, seed: 1 }));
      pop(c, xs[1] + cw / 2, cy + ch / 2, pI, (q) => certCard(c, xs[1], cy, cw, ch, { kicker: 'INTERMEDIATE CA', subject: 'CN=Demo Intermediate', issuer: 'Demo Root CA', col: C.orange, a: q, glow: lit(1) * 0.6, seed: 2 }));
      pop(c, xs[2] + cw / 2, cy + ch / 2, pL, (q) => certCard(c, xs[2], cy, cw, ch, { kicker: 'LEAF', badge: 'CA: false', subject: 'CN=api.example.com', issuer: 'Demo Intermediate', col: C.cyan, a: q, glow: lit(2) * 0.6, seed: 3 }));
      // "signs" arrows
      const sa = [[S.pw(1, 'intermediate C As', 0.8), 0], [S.pw(1, 'leaf certificate', 0.8), 1]];
      sa.forEach(([p, i]) => {
        const x1 = xs[i] + cw + 6, x2 = xs[i + 1] - 6, y = cy + ch / 2;
        const isBad = i === 1 && bad > 0;
        E.arrow(c, [[x1, y], [x2, y]], p, { col: isBad ? mixc(C.gold, C.red, bad) : C.gold, lw: 3 });
        E.txt(c, 'signs', (x1 + x2) / 2, y - 22, { size: 18, w: 700, al: 'center', col: C.gold, a: p });
        if (isBad) E.cross(c, (x1 + x2) / 2, y + 30, 14, C.red, bad, 1);
      });
      // trust store
      const pt = pR * (k === 2 ? 0.75 : 1);
      E.panel(c, 110, 520, 700, 360, { tint: C.gold, glow: k === 0 ? C.gold : null, glowA: 0.4, a: pt, r: 22 });
      E.txt(c, "CLIENT'S TRUST STORE", 140, 556, { size: 19, w: 800, col: C.gold, ls: 3, a: pt });
      E.txt(c, 'OS, browser, or the JDK’s cacerts', 140, 592, { size: 19, w: 600, col: C.dim, a: pt });
      for (let i = 0; i < 12; i++) {
        const r = Math.floor(i / 4), q = i % 4;
        const hot = i === 5;
        const qp = S.pw(0, 'trust store', 0.4, 0.05 * i);
        cell(c, 140 + q * 162, 630 + r * 78, 150, 60, hot ? 'Demo Root' : 'Root ' + String.fromCharCode(65 + i), C.gold, qp * pt, { fillA: hot ? 0.4 : 0.12, size: 17, glow: hot && lit(0) ? 1 : 0 });
      }
      // beat 2: server sends leaf + intermediate; checklist
      const pS = S.pw(2, 'server sends', 0.6);
      E.panel(c, 860, 520, 960, 360, { tint: C.cyan, glow: k === 2 ? C.cyan : null, glowA: 0.4, a: pS, r: 22 });
      E.txt(c, 'THE CLIENT CHECKS', 890, 556, { size: 19, w: 800, col: C.cyan, ls: 3, a: pS });
      const pk = clamp((S.t - S.w(2, 'server sends')) / 1.6);
      if (pk > 0 && pk < 1) {
        const x = lerp(1600, 1100, ease.inOut(pk));
        cell(c, x - 90, 470, 180, 36, 'leaf + intermediate', C.cyan, 1, { size: 15, fillA: 0.35 });
      }
      const items = [
        ['each signature, leaf → root', 'every signature'],
        ['not before ≤ now ≤ not after', 'the dates'],
        ['CA: true on every issuer', 'C A flags'],
        ['host name is in the leaf’s SAN', 'host name'],
      ];
      items.forEach((it, i) => {
        const q = S.pw(2, it[1], 0.5, 0, back);
        const y = 610 + i * 58;
        E.check(c, 910, y, 16, C.mint, clamp(q), pS);
        E.txt(c, it[0], 945, y, { size: 22, w: 600, a: clamp(q) * pS });
      });
      E.chip(c, 1340, 845, 'one bad link → the connection fails', { col: C.red, size: 22, a: bad, s: 0.7 + 0.3 * bad });
      void t;
    },
  };

  // ================================================================ CA
  SC.ca = {
    head: 'A CA checks you {control the domain}',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 2);
      const a0 = S.at(0, 0.6);
      const dl = k === 1 ? 0.5 : 1;
      E.panel(c, 100, 220, 860, 620, { tint: S.col, glow: k === 0 ? S.col : null, glowA: 0.4, a: a0 * dl, r: 22 });
      E.txt(c, 'DOMAIN VALIDATION', 130, 258, { size: 19, w: 800, col: S.col, ls: 3, a: a0 * dl });
      E.node(c, 150, 310, 260, 120, 'Public CA', { col: C.gold, icon: '🏛️', a: a0 * dl });
      E.node(c, 650, 310, 260, 120, 'your server', { col: C.cyan, icon: '🖥️', a: a0 * dl, sub: 'api.example.com' });
      const pc = S.pw(0, 'control the domain', 0.6);
      E.txt(c, 'prove you control api.example.com', 530, 470, { size: 20, w: 700, al: 'center', col: C.ink, a: pc * dl });
      const pt = S.pw(0, 'token over', 0.6);
      E.arrow(c, [[420, 520], [640, 520]], pt, { col: C.cyan, lw: 3, a: dl });
      E.txt(c, 'GET /.well-known/acme-challenge/x7Qp…', 530, 560, { size: 18, w: 600, mono: true, al: 'center', col: C.cyan, a: pt * dl });
      const pd = S.pw(0, 'D N S record', 0.6);
      E.txt(c, 'or  TXT _acme-challenge.api.example.com', 530, 610, { size: 18, w: 600, mono: true, al: 'center', col: C.cyan, a: pd * dl });
      const pa = S.pw(0, 'acme', 0.6, 0, back);
      E.chip(c, 530, 700, 'ACME: automated, free, renewed by a cron job', { col: C.mint, size: 22, a: clamp(pa) * dl, s: 0.7 + 0.3 * pa });
      const spin = (t * 1.5) % (Math.PI * 2);
      E.gear(c, 530, 780, 22, spin, C.mint, clamp(pa) * dl);
      // right: any CA can issue for any name
      const p1 = S.p(1, 0.6);
      E.panel(c, 1000, 220, 820, 620, { tint: C.red, glow: k === 1 ? C.red : null, glowA: 0.4, a: p1, r: 22 });
      E.txt(c, 'THE WEAK POINT', 1030, 258, { size: 19, w: 800, col: C.red, ls: 3, a: p1 });
      const tx = 1410, ty = 560;
      E.chip(c, tx, ty, 'api.example.com', { col: C.ink, size: 26, mono: true, a: p1 });
      const pan = S.pw(1, 'any name', 0.8);
      const pcl = S.pw(1, 'careless', 0.6, 0, back);
      for (let i = 0; i < 7; i++) {
        const x = 1080 + i * 110, y = 360;
        const isBad = i === 4;
        const col = isBad ? mixc(C.gold, C.red, clamp(pcl)) : C.gold;
        cell(c, x - 42, y - 30, 84, 60, 'CA ' + (i + 1), col, p1, { size: 17, glow: isBad ? clamp(pcl) : 0 });
        E.arrow(c, [[x, y + 36], [lerp(x, tx, 0.8), ty - 32]], pan, { col: rgba(col, isBad ? 0.95 : 0.45), lw: isBad ? 3 : 1.5, a: p1 });
      }
      E.txt(c, 'every trusted CA may issue for every name', 1410, 800, { size: 21, w: 600, al: 'center', col: C.dim, a: pan });
      pop(c, 1410, 680, pcl, (q) => {
        E.emoji(c, '🦹', 1150, 680, 42, q);
        E.txt(c, 'a valid certificate, issued to Mallory', 1190, 680, { size: 22, w: 700, col: C.red, a: q });
      });
    },
  };

  // ================================================================ REVOCATION
  SC.revoke = {
    head: '{Revocation}: killing a certificate early',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      const a0 = S.at(0, 0.6);
      // timeline
      E.panel(c, 100, 220, 1720, 220, { tint: S.col, a: a0, r: 22 });
      E.txt(c, 'ONE CERTIFICATE’S LIFE', 130, 256, { size: 19, w: 800, col: S.col, ls: 3, a: a0 });
      const X0 = 200, X1 = 1720, Y = 350;
      const shortP = S.pw(2, 'short lifetimes', 1.2, 0, ease.inOut);
      const xIssue = X0, xLeak = lerp(X0, X1, 0.35);
      const xExp = lerp(X1, lerp(X0, X1, 0.5), shortP);
      E.arrow(c, [[X0, Y], [X1 + 40, Y]], a0, { col: C.dim, lw: 2 });
      cell(c, xIssue, Y - 16, xExp - xIssue, 32, '', C.cyan, a0, { fillA: 0.25, r: 16 });
      E.txt(c, 'issued', xIssue, Y + 44, { size: 18, w: 600, col: C.dim, al: 'center', a: a0 });
      E.txt(c, 'not after', xExp, Y + 44, { size: 18, w: 600, col: C.dim, al: 'center', a: a0 });
      E.dot(c, xExp, Y, 8, C.cyan, a0, 10);
      const pl = S.pw(0, 'leaks', 0.5, 0, back);
      if (pl > 0) {
        E.emoji(c, '🔑', xLeak, Y - 50, 30, clamp(pl));
        E.emoji(c, '💥', xLeak + 26, Y - 62, 24, clamp(pl));
        E.txt(c, 'key leaks', xLeak, Y + 44, { size: 18, w: 700, col: C.red, al: 'center', a: clamp(pl) });
        // damage window
        c.save(); c.globalAlpha *= clamp(pl) * 0.9;
        const g = c.createLinearGradient(xLeak, 0, xExp, 0); g.addColorStop(0, rgba(C.red, 0.55)); g.addColorStop(1, rgba(C.red, 0.15));
        c.fillStyle = g; E.rr(c, xLeak, Y - 16, Math.max(0, xExp - xLeak), 32, 16); c.fill(); c.restore();
        E.txt(c, shortP > 0.5 ? 'a short life: little left to abuse' : 'an attacker can impersonate you until here', (xLeak + xExp) / 2, Y - 46, { size: 19, w: 700, col: C.red, al: 'center', a: clamp(pl) * (k === 1 ? 0.5 : 1) });
      }
      const pr = S.pw(0, 'revocation', 0.6);
      E.cross(c, xLeak + 40, Y, 14, C.gold, pr, k === 0 ? 1 : 0.4);
      // three methods
      const meth = [
        ['CRL', 'a signed list of revoked serials', 'C R L', C.gold],
        ['OCSP', 'ask the CA: is serial 3f9a revoked?', 'O C S P', C.orange],
        ['OCSP stapling', 'the server attaches a fresh signed answer', 'stapling', C.mint],
      ];
      meth.forEach((m, i) => {
        const q = S.pw(1, m[2], 0.5, 0, back);
        const x = 100 + i * 585;
        const dim = k === 2 && i !== 1 ? 0.45 : 1;
        pop(c, x + 275, 600, q, (qq) => {
          E.panel(c, x, 480, 550, 240, { tint: m[3], a: qq * dim, r: 20, glow: k === 1 ? m[3] : null, glowA: 0.3 });
          E.txt(c, m[0], x + 28, 520, { size: 26, w: 800, col: m[3], a: qq * dim });
          E.txt(c, m[1], x + 28, 562, { size: 19, w: 600, col: C.dim, a: qq * dim });
          if (i === 0) for (let r = 0; r < 3; r++) E.txt(c, ['04:1c', '3f:9a', '7d:e2'][r], x + 60 + r * 150, 640, { size: 22, w: 700, mono: true, col: r === 1 ? C.red : C.ink, a: qq * dim });
          if (i === 1) {
            E.emoji(c, '💻', x + 70, 650, 38, qq * dim);
            E.emoji(c, '🏛️', x + 470, 650, 38, qq * dim);
            const fail = S.pw(2, 'soft-fail', 0.5);
            const u = ((S.t * 0.6) % 1);
            E.arrow(c, [[x + 110, 650], [x + 420, 650]], 1, { col: fail > 0 ? C.red : C.orange, lw: 2.5, dash: [8, 8], dashOff: -S.t * 40, a: qq });
            if (fail <= 0) E.dot(c, lerp(x + 110, x + 420, u), 650, 6, C.orange, qq, 8);
            if (fail > 0) { E.txt(c, 'timeout…', x + 265, 625, { size: 19, w: 700, col: C.red, al: 'center', a: fail }); E.txt(c, 'soft-fail: carry on anyway', x + 265, 690, { size: 19, w: 700, col: C.red, al: 'center', a: fail }); }
          }
          if (i === 2) { E.chip(c, x + 180, 645, 'certificate', { col: C.cyan, size: 19, a: qq * dim }); E.chip(c, x + 390, 645, '+ OCSP answer', { col: C.mint, size: 19, a: qq * dim }); }
        });
      });
      const pS = S.pw(2, 'short lifetimes', 0.6, 0, back);
      E.chip(c, 960, 810, 'short lifetimes, renewed automatically, limit the damage', { col: S.col, size: 26, a: clamp(pS), s: 0.7 + 0.3 * pS });
      void t;
    },
  };

  // ================================================================ CERTIFICATE TRANSPARENCY
  SC.ct = {
    head: '{Certificate Transparency}: every certificate in public',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      // CAs
      ['CA 1', 'CA 2', 'CA 3'].forEach((n, i) => cell(c, 110, 260 + i * 110, 150, 70, n, C.gold, a0, { size: 20 }));
      // the log
      const pl = S.pw(0, 'append-only logs', 0.6);
      E.panel(c, 330, 220, 1000, 440, { tint: S.col, glow: S.col, glowA: 0.3, a: pl, r: 22 });
      E.txt(c, 'APPEND-ONLY LOG', 360, 258, { size: 19, w: 800, col: S.col, ls: 3, a: pl });
      const n = 8;
      const grown = Math.min(n, Math.floor(clamp((S.t - S.w(0, 'append-only logs')) / 4) * n) + 3);
      const names = ['shop.acme.io', 'api.example.com', 'mail.foo.org', 'www.example.com', 'blog.bar.net', 'api.example.com', 'cdn.baz.com', 'login.qux.dev'];
      const evilIdx = 5;
      const spot = S.pw(1, 'never asked', 0.5, 0, back);
      for (let i = 0; i < n; i++) {
        if (i >= grown || pl <= 0) continue;
        const x = 360 + i * 118, y = 560;
        const isEvil = i === evilIdx && spot > 0;
        cell(c, x, y - 40, 106, 80, '', isEvil ? C.red : S.col, pl, { fillA: isEvil ? 0.4 : 0.15, glow: isEvil ? 1 : 0 });
        E.txt(c, '#' + (i + 1), x + 53, y - 18, { size: 16, w: 700, mono: true, al: 'center', col: C.dim, a: pl });
        E.txt(c, names[i].split('.')[0], x + 53, y + 12, { size: 16, w: 700, mono: true, al: 'center', col: C.ink, a: pl });
      }
      // a hash tree above the entries
      for (let lvl = 1; lvl <= 3; lvl++) {
        const cnt = n >> lvl;
        for (let j = 0; j < cnt; j++) {
          const span = 118 * (1 << lvl);
          const x = 360 + j * span + span / 2 - 6;
          const y = 520 - lvl * 72;
          E.dot(c, x, y, 10, S.col, pl * 0.9, 8);
          [0, 1].forEach((h) => {
            const cx = 360 + (j * 2 + h) * (span / 2) + span / 4 - 6;
            const cyy = lvl === 1 ? 518 : y + 72;
            E.arrow(c, [[x, y + 10], [cx, cyy - 10]], 1, { col: rgba(S.col, 0.4), lw: 1.5, head: false, a: pl });
          });
        }
      }
      E.txt(c, 'Merkle tree of hashes', 1120, 300, { size: 18, w: 600, col: C.dim, al: 'center', a: pl });
      // CA → log flow
      const u = (S.t * 0.7) % 1;
      [0, 1, 2].forEach((i) => {
        E.arrow(c, [[262, 295 + i * 110], [330, 440]], pl, { col: rgba(C.gold, 0.5), lw: 2 });
        const pp = E.pointAt([[262, 295 + i * 110], [330, 440]], (u + i / 3) % 1);
        E.dot(c, pp[0], pp[1], 5, C.gold, pl, 8);
      });
      // browser requires proof
      const pb = S.pw(0, 'browsers require', 0.6, 0, back);
      pop(c, 1580, 380, pb, (q) => {
        E.panel(c, 1380, 220, 440, 330, { tint: C.mint, a: q, r: 22 });
        E.emoji(c, '🌐', 1600, 300, 54, q);
        E.txt(c, 'browser', 1600, 360, { size: 22, w: 700, al: 'center', a: q });
        E.txt(c, 'no proof it was logged?', 1600, 420, { size: 19, w: 600, al: 'center', col: C.dim, a: q });
        E.txt(c, 'reject', 1600, 470, { size: 26, w: 800, al: 'center', col: C.red, a: q });
      });
      // the domain owner's monitor
      const pm = S.pw(1, 'watch the logs', 0.6);
      E.panel(c, 330, 700, 1490, 170, { tint: C.cyan, glow: C.cyan, glowA: 0.3, a: pm, r: 22 });
      E.emoji(c, '🔍', 410, 785, 48, pm);
      E.txt(c, 'MONITOR FOR example.com', 470, 750, { size: 19, w: 800, col: C.cyan, ls: 2, a: pm });
      const scanX = 360 + ((S.t * 1.2) % 1) * (n * 118);
      if (pm > 0 && spot <= 0) E.arrow(c, [[scanX, 605], [scanX, 690]], 1, { col: C.cyan, lw: 2, a: pm * 0.7 });
      E.txt(c, '#2 api.example.com, our CA: fine', 470, 800, { size: 21, w: 600, mono: true, col: C.dim, a: pm });
      E.txt(c, '#6 api.example.com, issued by CA 3: we never asked!', 470, 838, { size: 21, w: 700, mono: true, col: C.red, a: clamp(spot) });
      void t;
    },
  };

  // ================================================================ TLS 1.3 HANDSHAKE (shared diagram)
  const CX = 240, SX = 1040;
  function columns(c, a, o = {}) {
    E.node(c, CX - 110, 215, 220, 70, o.cl || 'client', { col: C.cyan, a, size: 22 });
    E.node(c, SX - 110, 215, 220, 70, o.sl || 'server', { col: C.violet, a, size: 22 });
    [CX, SX].forEach((x) => { c.save(); c.globalAlpha *= a * 0.5; c.strokeStyle = C.dim; c.setLineDash([6, 8]); c.lineWidth = 2; c.beginPath(); c.moveTo(x, 290); c.lineTo(x, 890); c.stroke(); c.restore(); });
  }
  function encBand(c, y0, y1, a) {
    if (a <= 0) return;
    c.save(); c.globalAlpha *= a;
    E.rr(c, CX - 60, y0, SX - CX + 120, y1 - y0, 16);
    c.fillStyle = rgba(C.mint, 0.07); c.fill();
    c.strokeStyle = rgba(C.mint, 0.5); c.setLineDash([10, 8]); c.lineWidth = 2; c.stroke();
    c.restore();
    E.txt(c, 'encrypted with an AEAD (Lecture 9)', SX + 44, y0 + 24, { size: 17, w: 700, col: C.mint, a, al: 'right' });
  }
  const MY = { ch: 335, sh: 405, keys: 470, cert: 555, cv: 625, sfin: 695, cfin: 770, app: 845 };

  SC.hello = {
    head: 'TLS 1.3: {hello} and key shares',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      const a0 = S.at(0, 0.6);
      columns(c, a0);
      const pch = S.pw(0, 'Client Hello', 0.9);
      msg(c, CX, SX, MY.ch, 'ClientHello', pch, { col: C.cyan, sub: 'random, cipher suites, server name, key share' });
      const psh = S.pw(2, 'Server Hello', 0.9);
      msg(c, SX, CX, MY.sh + 20, 'ServerHello', psh, { col: C.violet, sub: 'key share' });
      // shared secret → HKDF → keys at both ends
      const pss = S.pw(2, 'shared secret', 0.6, 0, back);
      const phk = S.pw(2, 'H K D F', 0.6, 0, back);
      [CX, SX].forEach((x) => {
        E.chip(c, x, MY.keys + 50, 'shared secret', { col: C.gold, size: 19, a: clamp(pss), s: 0.7 + 0.3 * pss });
        E.chip(c, x, MY.keys + 100, 'HKDF → handshake keys', { col: C.pink, size: 18, a: clamp(phk), s: 0.7 + 0.3 * phk });
      });
      E.txt(c, '(Lecture 10)', (CX + SX) / 2, MY.keys + 100, { size: 18, w: 600, col: C.dim, al: 'center', a: clamp(phk) });
      const pe = S.pw(2, 'everything is encrypted', 0.8);
      encBand(c, MY.keys + 140, 890, pe);
      if (pe > 0) {
        E.emoji(c, '🔒', (CX + SX) / 2, MY.keys + 250, 60, pe);
        E.txt(c, 'everything after the hellos', (CX + SX) / 2, MY.keys + 320, { size: 22, w: 700, col: C.mint, al: 'center', a: pe });
      }
      // detail panel: ClientHello fields
      const RX = 1250, RW = 570;
      const pd = S.pw(0, 'Client Hello', 0.6);
      E.panel(c, RX, 215, RW, 450, { tint: C.cyan, glow: k <= 1 ? C.cyan : null, glowA: 0.35, a: pd * (k === 2 ? 0.55 : 1), r: 22 });
      E.txt(c, 'CLIENTHELLO CARRIES', RX + 28, 252, { size: 19, w: 800, col: C.cyan, ls: 3, a: pd });
      const f = [
        ['random', '32 fresh bytes', 'random value'],
        ['cipher_suites', 'TLS_AES_128_GCM_SHA256, …', 'cipher suites'],
        ['server_name', 'api.example.com', 'server name'],
        ['key_share', 'X25519 public key', 'key share'],
      ];
      f.forEach((x, i) => {
        const q = S.pw(0, 'Client Hello', 0.5, 0.3 + 0.5 * i, back);
        const y = 310 + i * 76;
        const hot = i === 3 && k >= 1;
        if (hot) cell(c, RX + 16, y - 30, RW - 32, 66, '', C.gold, 1, { fillA: 0.14, glow: 0.6 });
        E.txt(c, x[0], RX + 36, y - 6, { size: 21, w: 700, mono: true, col: hot ? C.gold : C.cyan, a: clamp(q) });
        E.txt(c, x[1], RX + 36, y + 22, { size: 18, w: 600, mono: true, col: hot ? C.ink : C.dim, a: clamp(q) });
      });
      const p8 = S.pw(1, 'ephemeral', 0.6, 0, back);
      pop(c, RX + RW / 2, 760, p8, (q) => {
        E.panel(c, RX, 700, RW, 150, { tint: C.gold, a: q, r: 20 });
        E.txt(c, 'ephemeral: fresh per connection', RX + 28, 742, { size: 22, w: 800, col: C.gold, a: q });
        E.txt(c, 'Diffie–Hellman, X25519 (Lecture 11)', RX + 28, 780, { size: 20, w: 600, col: C.ink, a: q });
        E.txt(c, '→ forward secrecy', RX + 28, 816, { size: 20, w: 600, col: C.dim, a: q });
      });
      void t;
    },
  };

  SC.proof = {
    head: 'Certificate, {CertificateVerify}, Finished',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 4);
      const a0 = S.at(0, 0.5);
      columns(c, a0);
      msg(c, CX, SX, MY.ch, 'ClientHello', 1, { col: C.cyan, a: a0 * 0.4 });
      msg(c, SX, CX, MY.sh, 'ServerHello', 1, { col: C.violet, a: a0 * 0.4 });
      encBand(c, MY.sh + 40, 890, a0);
      const pc = S.pw(0, 'Certificate chain', 0.9);
      msg(c, SX, CX, MY.cert, 'Certificate', pc, { col: C.orange, enc: true, sub: 'leaf + intermediates' });
      const pv = S.pw(1, 'Certificate Verify', 0.9);
      msg(c, SX, CX, MY.cv + 20, 'CertificateVerify', pv, { col: C.violet, enc: true });
      const pf = S.pw(3, 'H mack', 0.9);
      msg(c, SX, CX, MY.sfin + 20, 'Finished', pf, { col: C.mint, enc: true });
      const pcf = S.pw(3, 'both Finished', 0.9);
      msg(c, CX, SX, MY.cfin + 10, 'Finished', pcf, { col: C.mint, enc: true });
      const pa = S.pw(3, 'One round trip', 0.8, 0.7);
      E.arrow(c, [[CX, MY.app], [SX, MY.app]], pa, { col: C.mint, lw: 3, head: true });
      E.arrow(c, [[SX, MY.app + 18], [CX, MY.app + 18]], pa, { col: C.mint, lw: 3, head: true });
      E.txt(c, 'application data', (CX + SX) / 2, MY.app - 18, { size: 19, w: 700, col: C.mint, al: 'center', a: pa });
      // one round trip bracket on the left
      const prt = S.pw(3, 'One round trip', 0.6);
      if (prt > 0) {
        c.save(); c.globalAlpha *= prt; c.strokeStyle = C.gold; c.lineWidth = 3;
        c.beginPath(); c.moveTo(CX - 120, MY.ch); c.lineTo(CX - 135, MY.ch); c.lineTo(CX - 135, MY.cfin + 10); c.lineTo(CX - 120, MY.cfin + 10); c.stroke(); c.restore();
        c.save(); c.translate(CX - 160, (MY.ch + MY.cfin) / 2); c.rotate(-Math.PI / 2);
        E.txt(c, '1 round trip', 0, 0, { size: 20, w: 800, col: C.gold, al: 'center', a: prt });
        c.restore();
      }
      // right panels per beat
      const RX = 1250, RW = 570;
      const d = (i) => (k === i ? 1 : 0.45);
      const p0 = S.pw(0, 'Certificate chain', 0.6, 0.6);
      E.panel(c, RX, 215, RW, 130, { tint: C.orange, a: p0 * d(0), r: 20 });
      E.txt(c, 'Certificate', RX + 28, 252, { size: 22, w: 800, mono: true, col: C.orange, a: p0 * d(0) });
      E.txt(c, 'chain → root, dates, SAN (as before)', RX + 28, 296, { size: 19, w: 600, col: C.dim, a: p0 * d(0) });
      const p1 = S.pw(1, 'hash of the handshake', 0.6);
      E.panel(c, RX, 365, RW, 260, { tint: C.violet, glow: k === 1 || k === 2 ? C.violet : null, glowA: 0.35, a: p1 * (k === 1 || k === 2 ? 1 : 0.45), r: 20 });
      E.txt(c, 'CertificateVerify (Lecture 14)', RX + 28, 402, { size: 22, w: 800, mono: true, col: C.violet, a: p1 });
      const tr = ['CH', 'SH', 'Cert'];
      tr.forEach((x, i) => cell(c, RX + 30 + i * 100, 432, 90, 40, x, i < 2 ? C.cyan : C.orange, p1, { size: 17 }));
      E.txt(c, '→ hash', RX + 345, 452, { size: 20, w: 700, mono: true, col: C.ink, a: p1 });
      const pk = S.pw(1, 'hash of the handshake', 0.6, 1.0);
      E.txt(c, 'sign(server private key, hash)', RX + 28, 506, { size: 20, w: 700, mono: true, col: C.ink, a: pk });
      const p2 = S.pw(2, 'these key shares', 0.6);
      E.txt(c, 'binds the key shares to the certificate', RX + 28, 550, { size: 19, w: 600, col: C.dim, a: p2 });
      const pm = S.pw(2, 'Mallory', 0.5, 0, back);
      if (pm > 0) {
        E.emoji(c, '🦹', RX + 50, 592, 30, clamp(pm));
        E.txt(c, 'swapped key share → signature fails', RX + 80, 592, { size: 19, w: 700, col: C.red, a: clamp(pm) });
      }
      const p3 = S.pw(3, 'H mack', 0.6);
      E.panel(c, RX, 645, RW, 200, { tint: C.mint, glow: k === 3 ? C.mint : null, glowA: 0.35, a: p3, r: 20 });
      E.txt(c, 'Finished (Lecture 5)', RX + 28, 682, { size: 22, w: 800, mono: true, col: C.mint, a: p3 });
      E.txt(c, 'HMAC(finished key, transcript hash)', RX + 28, 724, { size: 19, w: 700, mono: true, col: C.ink, a: p3 });
      E.txt(c, 'any altered message → mismatch', RX + 28, 766, { size: 19, w: 600, col: C.dim, a: S.pw(3, 'both Finished', 0.5) });
      E.txt(c, 'then the traffic keys take over', RX + 28, 806, { size: 19, w: 600, col: C.dim, a: pa });
      void t;
    },
  };

  // ================================================================ WHAT TLS 1.3 REMOVED
  SC.removed = {
    head: 'TLS 1.3 {removed} the old traps',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      E.panel(c, 100, 220, 820, 520, { tint: C.red, a: a0, r: 22 });
      E.txt(c, 'GONE IN TLS 1.3', 130, 258, { size: 19, w: 800, col: C.red, ls: 3, a: a0 });
      const gone = [
        ['RSA key transport', 'no forward secrecy (Lecture 12)', 'R S A key transport'],
        ['static Diffie–Hellman', 'one key for every session', 'forward secrecy'],
        ['CBC cipher suites', 'padding oracles (Lecture 7)', 'C B C'],
        ['RC4', 'a broken stream cipher', 'R C 4'],
      ];
      gone.forEach((g, i) => {
        const y = 330 + i * 100;
        const q = S.at(0.3 + i * 0.25, 0.5, back);
        const st = S.pw(0, g[2], 0.5);
        E.txt(c, g[0], 150, y, { size: 26, w: 700, a: clamp(q) * (1 - 0.4 * st) });
        E.txt(c, g[1], 150, y + 36, { size: 19, w: 600, col: C.dim, a: clamp(q) });
        const w = E.measure(c, g[0], 26, 700);
        if (st > 0) {
          c.save(); c.globalAlpha *= st; c.strokeStyle = C.red; c.lineWidth = 4;
          c.beginPath(); c.moveTo(146, y + 2); c.lineTo(146 + (w + 8) * st, y + 2); c.stroke(); c.restore();
          E.cross(c, 860, y + 10, 16, C.red, st, 1);
        }
      });
      const pk = S.pw(0, 'Three A E A D', 0.6);
      E.panel(c, 980, 220, 840, 520, { tint: C.mint, glow: C.mint, glowA: 0.35 * pk, a: pk, r: 22 });
      E.txt(c, 'WHAT REMAINS', 1010, 258, { size: 19, w: 800, col: C.mint, ls: 3, a: pk });
      E.txt(c, 'ephemeral key exchange in every full handshake', 1010, 320, { size: 24, w: 700, a: pk });
      const suites = ['TLS_AES_128_GCM_SHA256', 'TLS_AES_256_GCM_SHA384', 'TLS_CHACHA20_POLY1305_SHA256'];
      suites.forEach((s, i) => {
        const q = S.pw(0, 'Three A E A D', 0.5, 0.2 + i * 0.25, back);
        E.chip(c, 1400, 420 + i * 80, s, { col: C.mint, size: 24, mono: true, a: clamp(q), s: 0.7 + 0.3 * q });
      });
      E.txt(c, 'only AEADs (Lecture 9)', 1400, 680, { size: 21, w: 600, col: C.dim, al: 'center', a: pk });
      const pn = S.pw(0, 'newer key exchanges', 0.6, 0, back);
      E.chip(c, 960, 820, 'newer key exchanges are coming; the handshake keeps its shape', { col: S.col, size: 24, a: clamp(pn), s: 0.7 + 0.3 * pn });
      void t;
    },
  };

  // ================================================================ MUTUAL TLS
  SC.mtls = {
    head: '{Mutual TLS}: the client proves itself too',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const L = 420, R = 1500;
      E.node(c, L - 170, 330, 340, 100, 'orders-service', { col: C.cyan, a: a0, size: 24, sub: 'client' });
      E.node(c, R - 170, 330, 340, 100, 'payments-service', { col: C.violet, a: a0, size: 24, sub: 'server' });
      [L, R].forEach((x) => { c.save(); c.globalAlpha *= a0 * 0.5; c.strokeStyle = C.dim; c.setLineDash([6, 8]); c.lineWidth = 2; c.beginPath(); c.moveTo(x, 440); c.lineTo(x, 880); c.stroke(); c.restore(); });
      msg(c, R, L, 490, 'Certificate + CertificateVerify', S.at(0.2, 0.8), { col: C.violet, a: 0.45, size: 20 });
      const pr = S.pw(0, 'Certificate Request', 0.9);
      msg(c, R, L, 580, 'CertificateRequest', pr, { col: C.gold, enc: true });
      const pc = S.pw(0, 'own Certificate', 0.9);
      msg(c, L, R, 670, 'Certificate', pc, { col: C.cyan, enc: true, sub: 'CN=orders-service' });
      const pv = S.pw(0, 'own Certificate', 0.9, 0.9);
      msg(c, L, R, 770, 'CertificateVerify', pv, { col: C.cyan, enc: true, sub: "signed with the client's key" });
      const pk = S.pw(1, 'really is', 0.6, 0, back);
      pop(c, R + 170, 850, pk, (q) => {
        E.check(c, R + 20, 850, 18, C.mint, q, 1);
        E.txt(c, 'caller = orders-service', R + 50, 850, { size: 22, w: 700, col: C.mint, a: q });
      });
      // private CA
      const pca = S.pw(1, 'private C A', 0.6, 0, back);
      pop(c, 960, 260, pca, (q) => {
        E.node(c, 810, 215, 300, 90, 'private CA', { col: C.gold, a: q, size: 24, hot: 0.5 });
        E.arrow(c, [[810, 260], [L + 175, 360]], q, { col: C.gold, lw: 2.5, dash: [8, 6] });
        E.arrow(c, [[1110, 260], [R - 175, 360]], q, { col: C.gold, lw: 2.5, dash: [8, 6] });
        E.txt(c, 'issues both certificates', 960, 330, { size: 19, w: 600, col: C.dim, al: 'center', a: q });
      });
      void t;
    },
  };

  // ================================================================ JAVA: READ A CERTIFICATE
  const RC = [
    'CertificateFactory cf = CertificateFactory.getInstance("X.509");',
    'X509Certificate cert;',
    'try (InputStream in = Files.newInputStream(Path.of("api.pem"))) {',
    '    cert = (X509Certificate) cf.generateCertificate(in);',
    '}',
    'cert.getSubjectX500Principal();     // CN=api.example.com',
    'cert.getIssuerX500Principal();      // CN=Demo Root CA',
    'cert.getSubjectAlternativeNames();  // [[2, api.example.com], ...]',
    'cert.getNotAfter();                 // Tue Mar 16 ... 2027',
    'cert.checkValidity();   // throws CertificateExpiredException',
  ];
  SC.javacert = {
    head: 'Reading a certificate in {Java}',
    draw(c, S) {
      const a0 = S.at(0, 0.6);
      const k = cur(S, 2);
      const hl = {};
      const H = [[0, 3], [5, 6, 7, 8, 9]];
      H[k].forEach((i) => { hl[i] = S.col; });
      const rv = reveal(S, RC, [5, 10], k, 2.0);
      E.codeCard(c, RC, 90, 220, 1130, { size: 20, title: 'ReadCert.java', hl, hlW: 1090, col: S.col, glow: true, a: a0, reveal: rv });
      const RX = 1260, RW = 560;
      const pk = S.pw(0, 'pem file', 0.6, 0, back);
      pop(c, RX + RW / 2, 300, pk, (q) => {
        E.panel(c, RX, 220, RW, 170, { tint: C.gold, a: q, r: 20 });
        E.txt(c, 'api.pem (made with keytool)', RX + 26, 256, { size: 19, w: 700, col: C.gold, a: q });
        E.txt(c, '-----BEGIN CERTIFICATE-----', RX + 26, 296, { size: 17, w: 600, mono: true, a: q });
        E.txt(c, 'MIIBsDCCAVagAwIBAgIIZ…', RX + 26, 326, { size: 17, w: 600, mono: true, col: C.dim, a: q });
        E.txt(c, '-----END CERTIFICATE-----', RX + 26, 356, { size: 17, w: 600, mono: true, a: q });
      });
      const po = S.pw(1, 'subject', 0.6);
      E.panel(c, RX, 420, RW, 260, { tint: S.col, a: po, r: 20 });
      E.txt(c, 'REAL OUTPUT', RX + 26, 456, { size: 18, w: 800, col: S.col, ls: 3, a: po });
      const out = ['CN=api.example.com', 'CN=Demo Root CA', '[[2, api.example.com],', ' [2, www.example.com]]', 'Tue Mar 16 22:52:35 SGT 2027'];
      out.forEach((l, i) => E.txt(c, l, RX + 26, 500 + i * 36, { size: 18, w: 600, mono: true, col: i < 2 ? C.ink : C.dim, a: po * S.pw(1, 'subject', 0.4, 0.25 * i) }));
      const pv = S.pw(1, 'check Validity', 0.6, 0, back);
      pop(c, RX + RW / 2, 770, pv, (q) => {
        E.panel(c, RX, 710, RW, 130, { tint: C.red, a: q, r: 20 });
        E.txt(c, 'an expired certificate:', RX + 26, 748, { size: 19, w: 700, col: C.red, a: q });
        E.txt(c, 'CertificateExpiredException', RX + 26, 790, { size: 19, w: 700, mono: true, a: q });
      });
    },
  };

  // ================================================================ JAVA: HTTPCLIENT
  const HC0 = ['HttpClient client = HttpClient.newHttpClient();   // JDK trust store, host name checks'];
  const HC = [
    'KeyStore ts = KeyStore.getInstance("PKCS12");',
    'try (InputStream in = Files.newInputStream(Path.of("truststore.p12"))) {',
    '    ts.load(in, password);',
    '}',
    'TrustManagerFactory tmf =',
    '    TrustManagerFactory.getInstance(TrustManagerFactory.getDefaultAlgorithm());',
    'tmf.init(ts);',
    'SSLContext ctx = SSLContext.getInstance("TLSv1.3");',
    'ctx.init(null, tmf.getTrustManagers(), null);   // mTLS: kmf.getKeyManagers()',
    'HttpClient client = HttpClient.newBuilder()',
    '    .sslContext(ctx)',
    '    .sslParameters(new SSLParameters(null, new String[] {"TLSv1.3"}))',
    '    .build();',
  ];
  SC.javatls = {
    head: '{HttpClient} with TLS 1.3 and a private CA',
    draw(c, S) {
      const a0 = S.at(0, 0.6);
      const k = cur(S, 3);
      const d0 = k === 0 ? 1 : 0.5;
      E.codeCard(c, HC0, 90, 215, 1180, { size: 18, title: 'public sites: the default is right', col: C.mint, glow: k === 0, a: a0 * d0 });
      const p1 = S.p(1, 0.6);
      const hl = {};
      if (k === 1) [0, 4, 7, 9].forEach((i) => { hl[i] = S.col; });
      if (k === 2) hl[8] = C.gold;
      const rv = Math.floor(lerp(0, HC.join('\n').length + 1, clamp((S.t - S.b(1)) / 2.6)));
      E.codeCard(c, HC, 90, 345, 1180, { size: 18, title: 'PrivateCaClient.java', hl, hlW: 1140, col: S.col, glow: k >= 1, a: p1, reveal: rv });
      const RX = 1310, RW = 510;
      const pdef = S.pw(0, 'trust store', 0.6, 0, back);
      note(c, RX, 215, RW, 'newHttpClient()', 'chain + host name checks built in', C.mint, pdef, k === 0);
      const pkt = S.pw(1, 'key tool', 0.6, 0, back);
      pop(c, RX + RW / 2, 420, pkt, (q) => {
        E.panel(c, RX, 345, RW, 150, { tint: C.gold, a: q * (k === 1 ? 1 : 0.55), r: 18 });
        E.txt(c, '$ keytool -importcert', RX + 24, 385, { size: 18, w: 700, mono: true, col: C.gold, a: q });
        E.txt(c, '   -alias root -file ca.pem', RX + 24, 418, { size: 18, w: 600, mono: true, a: q });
        E.txt(c, '   -keystore truststore.p12', RX + 24, 451, { size: 18, w: 600, mono: true, a: q });
      });
      note(c, RX, 520, RW, 'TLSv1.3', 'SSLContext and SSLParameters', S.col, S.pw(1, 'Trust Manager Factory', 0.6, 1.0, back), k === 1);
      note(c, RX, 650, RW, 'KeyManagerFactory', 'your certificate + private key (mTLS)', C.gold, S.pw(2, 'Key Manager Factory', 0.6, 0, back), k === 2);
    },
  };

  // ================================================================ TRUST-ALL
  const TA = [
    '// REJECT IN REVIEW',
    'TrustManager[] trustAll = { new X509TrustManager() {',
    '    public void checkClientTrusted(X509Certificate[] chain, String auth) {}',
    '    public void checkServerTrusted(X509Certificate[] chain, String auth) {}',
    '    public X509Certificate[] getAcceptedIssuers() { return new X509Certificate[0]; }',
    '}};',
    'SSLContext ctx = SSLContext.getInstance("TLSv1.3");',
    'ctx.init(null, trustAll, new SecureRandom());',
  ];
  SC.trustall = {
    head: 'The {trust-all} TrustManager',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      const a0 = S.at(0, 0.6);
      const hl = {};
      if (k === 0) { hl[2] = C.red; hl[3] = C.red; }
      if (k >= 1) hl[3] = C.red;
      E.codeCard(c, TA, 90, 215, 1010, { size: 18, title: 'TrustAll.java', hl, hlW: 970, col: C.red, glow: true, a: a0 });
      const pe = S.pw(0, 'empty check methods', 0.5, 0, back);
      E.chip(c, 595, 560, 'empty bodies never throw, so every certificate passes', { col: C.red, size: 21, a: clamp(pe), s: 0.7 + 0.3 * pe });
      const skipped = ['chain up to a trusted root', 'not before / not after', 'CA flags and key usage'];
      skipped.forEach((x, i) => {
        const q = S.pw(0, 'any certificate', 0.4, 0.2 * i, back);
        const y = 620 + i * 36;
        E.cross(c, 140, y, 10, C.red, clamp(q), 1);
        E.txt(c, 'skipped: ' + x, 165, y, { size: 20, w: 600, col: C.dim, a: clamp(q) });
      });
      // MITM animation
      const RX = 1140, RW = 680;
      const p1 = S.p(1, 0.6);
      E.panel(c, RX, 215, RW, 480, { tint: C.pink, glow: k === 1 ? C.pink : null, glowA: 0.4, a: p1, r: 22 });
      E.txt(c, 'ON A HOSTILE WI-FI', RX + 28, 252, { size: 19, w: 800, col: C.pink, ls: 3, a: p1 });
      actor(c, RX + 100, 380, '📱', 'your app', C.ink, p1);
      actor(c, RX + 340, 380, '🦹', 'Mallory', C.pink, p1);
      actor(c, RX + 580, 380, '🖥️', 'real API', C.dim, p1 * 0.6);
      const pss = S.pw(1, 'self-signed', 0.6, 0, back);
      pop(c, RX + 340, 520, pss, (q) => {
        cell(c, RX + 210, 495, 260, 50, 'self-signed cert', C.pink, q, { size: 18, fillA: 0.25 });
      });
      E.arrow(c, [[RX + 220, 505], [RX + 150, 425]], pss, { col: C.pink, lw: 3 });
      const psu = S.pw(1, 'succeeds', 0.5, 0, back);
      if (psu > 0) {
        E.check(c, RX + 100, 590, 22, C.red, clamp(psu), 1);
        E.txt(c, 'handshake OK', RX + 140, 590, { size: 22, w: 700, col: C.red, a: clamp(psu) });
      }
      const pth = S.pw(1, 'to her', 0.5, 0, back);
      E.txt(c, 'encrypted, but to Mallory', RX + RW / 2, 650, { size: 23, w: 800, col: C.pink, al: 'center', a: clamp(pth) });
      E.arrow(c, [[RX + 150, 360], [RX + 290, 360]], pth, { col: C.pink, lw: 2.5, dash: [6, 6], dashOff: -t * 40 });
      E.arrow(c, [[RX + 390, 360], [RX + 530, 360]], pth, { col: C.pink, lw: 2.5, dash: [6, 6], dashOff: -t * 40 });
      // the fix
      const pf = S.p(2, 0.6);
      E.panel(c, 90, 730, 1730, 140, { tint: C.mint, glow: C.mint, glowA: 0.35, a: pf, r: 22 });
      E.txt(c, 'THE FIX', 120, 768, { size: 19, w: 800, col: C.mint, ls: 3, a: pf });
      E.txt(c, 'keep the default checks; for a private CA, import its root with keytool and load that trust store', 120, 818, { size: 23, w: 600, a: S.pw(2, 'private C A', 0.5) });
    },
  };

  // ================================================================ HOSTNAME VERIFICATION
  const HV = [
    '// BUG: every host name passes',
    'conn.setHostnameVerifier((host, session) -> true);',
    '',
    '// A raw SSLSocket checks no name unless you ask:',
    'SSLSocket s = (SSLSocket) ctx.getSocketFactory().createSocket("api.example.com", 443);',
    'SSLParameters p = s.getSSLParameters();',
    'p.setEndpointIdentificationAlgorithm("HTTPS");   // match the name against the SAN',
    's.setSSLParameters(p);',
  ];
  SC.hostname = {
    head: 'Always verify the {host name}',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 2);
      const a0 = S.at(0, 0.6);
      // scenario strip
      const dS = k === 1 ? 0.6 : 1;
      E.panel(c, 90, 215, 1730, 250, { tint: S.col, glow: k === 0 ? S.col : null, glowA: 0.35, a: a0 * dS, r: 22 });
      E.txt(c, 'YOU ASKED FOR', 130, 256, { size: 18, w: 800, col: S.col, ls: 3, a: a0 * dS });
      E.chip(c, 290, 320, 'api.example.com', { col: C.cyan, size: 26, mono: true, a: a0 * dS });
      const pm = S.pw(0, 'name your host', 0.6, 0.8, back);
      pop(c, 820, 340, pm, (q) => {
        certCard(c, 600, 245, 440, 190, { kicker: 'MALLORY PRESENTS', subject: 'CN=mallory.example', issuer: 'a real public CA', col: C.pink, a: q * dS, seed: 9 });
      });
      const checks = [['chain to a trusted root', true], ['dates', true], ['name: mallory.example ≠ api.example.com', false]];
      checks.forEach((ch, i) => {
        const q = S.pw(0, 'name your host', 0.4, 1.4 + i * 0.4, back);
        const y = 285 + i * 52;
        if (ch[1]) E.check(c, 1110, y, 15, C.mint, clamp(q), dS); else E.cross(c, 1110, y, 13, C.red, clamp(q), dS);
        E.txt(c, ch[0], 1140, y, { size: 22, w: 600, col: ch[1] ? C.ink : C.red, a: clamp(q) * dS, mono: i === 2 });
      });
      E.txt(c, 'only the name check stops her', 1140, 430, { size: 20, w: 700, col: C.gold, a: S.pw(0, 'name your host', 0.5, 2.8) * dS });
      // code
      const p1 = S.p(1, 0.6);
      const hl = {};
      if (S.pw(1, 'always returns true', 0.01) > 0) hl[1] = C.red;
      if (S.pw(1, 'raw S S L Socket', 0.01) > 0) hl[4] = C.gold;
      if (S.pw(1, 'endpoint identification', 0.01) > 0) hl[6] = C.mint;
      E.codeCard(c, HV, 90, 500, 1250, { size: 17, title: 'Hostnames.java', hl, hlW: 1210, col: S.col, glow: true, a: p1 });
      const RX = 1380, RW = 440;
      note(c, RX, 500, RW, 'HttpClient', 'checks names by default', C.mint, S.pw(1, 'always returns true', 0.6, 0, back), true);
      note(c, RX, 630, RW, 'SSLSocket', 'no name check by default', C.gold, S.pw(1, 'raw S S L Socket', 0.6, 0, back), true);
      note(c, RX, 760, RW, '"HTTPS"', 'turns the SAN check on', C.mint, S.pw(1, 'endpoint identification', 0.6, 0, back), true);
      void t;
    },
  };

  // ================================================================ PINNING
  SC.pinning = {
    head: '{Pinning}: trust one key, at a price',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      const a0 = S.at(0, 0.6);
      E.panel(c, 100, 215, 860, 560, { tint: S.col, glow: k === 0 ? S.col : null, glowA: 0.35, a: a0, r: 22 });
      E.txt(c, 'THE APP SHIPS WITH PINS', 130, 252, { size: 19, w: 800, col: S.col, ls: 3, a: a0 });
      const pkp = S.pw(0, 'known public key', 0.6);
      E.txt(c, 'SHA-256(public key)  →  Base64', 130, 305, { size: 21, w: 700, mono: true, col: C.ink, a: S.pw(0, 'S H A two fifty-six', 0.5) });
      cell(c, 130, 340, 800, 56, 'primary  Lwkenn4mNS/6faYXoByrs4aKT…', C.mint, pkp, { size: 20, fillA: 0.18 });
      const pbk = S.pw(2, 'If you do pin', 0.6, 0, back);
      cell(c, 130, 410, 800, 56, 'backup   Hq3Z8e0Kc1rT9vWm2yLp7sDf…', C.gold, clamp(pbk), { size: 20, fillA: 0.18, glow: clamp(pbk) * 0.8 });
      // another CA's cert, different key: rejected
      const pw2 = S.pw(0, 'whoever signed', 0.6, 0, back);
      pop(c, 530, 600, pw2, (q) => {
        certCard(c, 130, 500, 520, 200, { kicker: 'VALID CERT FROM CA 3', subject: 'CN=api.example.com', issuer: 'Careless CA', key: 'a different key', col: C.red, a: q, seed: 11 });
        E.cross(c, 760, 600, 30, C.red, q, 1);
        E.txt(c, 'pin mismatch', 760, 660, { size: 21, w: 700, al: 'center', col: C.red, a: q });
      });
      // right: rotation lock-out
      const p1 = S.p(1, 0.6);
      E.panel(c, 1000, 215, 820, 560, { tint: C.red, glow: k === 1 ? C.red : null, glowA: 0.35, a: p1, r: 22 });
      E.txt(c, 'THE SERVER ROTATES ITS KEY', 1030, 252, { size: 19, w: 800, col: C.red, ls: 3, a: p1 });
      const pl = S.pw(1, 'locked out', 0.8);
      const saved = clamp(pbk);
      for (let i = 0; i < 24; i++) {
        const r = Math.floor(i / 8), q = i % 8;
        const x = 1080 + q * 92, y = 330 + r * 110;
        const flip = clamp(pl * 2.2 - rnd(i, 4) * 1.2);
        const col = mixc(C.mint, saved > 0.5 ? C.mint : C.red, flip);
        E.emoji(c, '📱', x, y, 44, p1);
        E.dot(c, x + 20, y - 22, 8, col, p1 * (0.4 + 0.6 * Math.max(flip, saved)), 10);
      }
      E.txt(c, saved > 0.5 ? 'the new key matches the backup pin' : 'new key, no matching pin: every app fails', 1410, 690, { size: 22, w: 700, al: 'center', col: saved > 0.5 ? C.gold : C.red, a: pl });
      const pd = S.pw(2, 'Browsers dropped', 0.6, 0, back);
      E.chip(c, 960, 840, 'browsers dropped pinning for websites; pin only in apps you control', { col: S.col, size: 24, a: clamp(pd), s: 0.7 + 0.3 * pd });
      void t;
    },
  };

  // ================================================================ EXPIRED
  SC.expired = {
    head: '"{Certificate expired}": an outage, not an attack',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 2);
      const a0 = S.at(0, 0.6);
      const dl = k === 1 ? 0.5 : 1;
      E.panel(c, 100, 215, 820, 620, { tint: C.red, glow: k === 0 ? C.red : null, glowA: 0.4, a: a0 * dl, r: 22 });
      const px = S.pw(0, 'simply expired', 0.8);
      const days = Math.max(0, Math.round(lerp(3, 0, clamp((S.t - 0.4) / Math.max(0.5, S.w(0, 'simply expired') - 0.4)))));
      E.txt(c, 'not after in', 510, 290, { size: 22, w: 700, col: C.dim, al: 'center', a: a0 * dl });
      E.txt(c, px > 0.5 ? 'EXPIRED' : days + ' days', 510, 380, { size: 72, w: 800, al: 'center', col: px > 0.5 ? C.red : C.gold, a: a0 * dl, glow: 18, glowCol: rgba(px > 0.5 ? C.red : C.gold, 0.6) });
      for (let i = 0; i < 6; i++) {
        const x = 210 + i * 120, y = 520;
        const down = clamp(px * 3 - i * 0.3);
        E.node(c, x - 50, y - 40, 100, 80, '', { col: mixc(C.mint, C.red, down), a: a0 * dl });
        E.emoji(c, '🖥️', x, y - 4, 34, a0 * dl);
        E.txt(c, down > 0.5 ? 'down' : 'up', x, y + 64, { size: 18, w: 700, al: 'center', col: down > 0.5 ? C.red : C.mint, a: a0 * dl });
      }
      const pc = S.pw(0, 'calendar reminder', 0.6, 0, back);
      E.emoji(c, '📅', 260, 720, 46, clamp(pc) * dl);
      E.txt(c, '"renew the cert" reminder, owner left', 300, 720, { size: 21, w: 600, col: C.dim, a: clamp(pc) * dl });
      // the fix
      const p1 = S.p(1, 0.6);
      E.panel(c, 960, 215, 860, 620, { tint: C.mint, glow: k === 1 ? C.mint : null, glowA: 0.4, a: p1, r: 22 });
      E.txt(c, 'AUTOMATE AND MONITOR', 990, 252, { size: 19, w: 800, col: C.mint, ls: 3, a: p1 });
      const pa = S.pw(1, 'Automate renewal', 0.6);
      E.gear(c, 1050, 330, 30, t * 1.2, C.mint, pa);
      E.txt(c, 'ACME client renews well before not after', 1100, 330, { size: 21, w: 600, a: pa });
      const certs = [['api.example.com', 62, false], ['www.example.com', 41, false], ['payments (internal)', 12, true], ['orders client cert', 75, false]];
      const pm = S.pw(1, 'not-after', 0.6);
      certs.forEach((ce, i) => {
        const y = 430 + i * 85;
        const q = S.pw(1, 'not-after', 0.4, 0.15 * i);
        const alert = ce[2] && S.pw(1, 'internal', 0.4) > 0;
        E.txt(c, ce[0], 1000, y, { size: 20, w: 600, mono: true, a: q * pm });
        cell(c, 1360, y - 13, 300, 26, '', C.dim, q, { fillA: 0.08, r: 13 });
        cell(c, 1360, y - 13, 300 * ce[1] / 90, 26, '', alert ? C.red : C.mint, q, { fillA: 0.55, r: 13, glow: alert ? 1 : 0 });
        E.txt(c, ce[1] + ' d', 1690, y, { size: 19, w: 700, col: alert ? C.red : C.dim, a: q });
        if (alert) E.emoji(c, '🔔', 1760, y, 26, q);
      });
      E.txt(c, 'alert at 30 days, for every certificate', 1390, 790, { size: 20, w: 700, col: C.mint, al: 'center', a: S.pw(1, 'internal', 0.5) });
    },
  };

  // ================================================================ MEET
  SC.meet = {
    head: "Where you'll {meet it}",
    draw(c, S) {
      const cards = [
        ['🌐', 'HTTPS everywhere', ['browsers and public APIs', 'every HttpClient call', 'Let’s Encrypt + ACME'], 'H T T P S everywhere', C.cyan],
        ['🔁', 'Service-to-service mTLS', ['private CAs', 'service meshes', 'client certificates'], 'mutual T L S', C.violet],
        ['☕', 'Java trust stores', ['keytool and PKCS #12', 'cacerts and private roots', '"PKIX path building failed"'], 'Java trust stores', C.orange],
      ];
      cards.forEach((cd, i) => {
        const p = S.pw(0, cd[3], 0.6, 0, back);
        const x = 100 + i * 585, y = 250;
        pop(c, x + 275, y + 280, p, (q) => {
          E.panel(c, x, y, 550, 560, { tint: cd[4], glow: cd[4], glowA: 0.5, a: q, r: 24 });
          E.emoji(c, cd[0], x + 275, y + 100, 72, q);
          E.txt(c, cd[1], x + 275, y + 200, { size: 30, w: 800, al: 'center', col: cd[4], a: q });
          cd[2].forEach((l, j) => E.txt(c, l, x + 275, y + 290 + j * 64, { size: 23, w: 600, al: 'center', a: q, col: j === 2 && i === 2 ? C.gold : C.ink, mono: j === 2 && i === 2 }));
        });
      });
    },
  };

  // ================================================================ RECAP
  SC.recap = {
    head: '{Recap}',
    draw(c, S) {
      const t = S.t;
      const items = [
        ['📜', 'A certificate binds a name to a key', 'binds a name', C.orange],
        ['⛓️', 'It chains up to a root you trust', 'chained to a root', C.gold],
        ['🔐', 'TLS 1.3 = ephemeral key exchange + signature + AEAD', 'ephemeral key exchange', C.violet],
        ['🚫', 'Never a trust-all TrustManager', 'Never trust all', C.red],
        ['🔍', 'Always check the host name', 'Never trust all', C.mint],
      ];
      items.forEach((it, i) => {
        const p = S.pw(0, it[2], 0.6, i === 4 ? 0.9 : 0, back);
        const y = 260 + i * 120;
        pop(c, 960, y + 45, p, (q) => {
          E.panel(c, 330, y, 1260, 92, { tint: it[3], glow: it[3], glowA: 0.4, a: q, r: 20 });
          E.emoji(c, it[0], 400, y + 46, 40, q);
          E.txt(c, it[1], 460, y + 46, { size: 30, w: 700, a: q });
        });
      });
      void t;
    },
  };
})();
