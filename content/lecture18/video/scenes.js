/* Lecture 18 video scenes (Secure Messaging: Signal & MLS). Registered with LV.def(18); see tools/video/README.md.
   Each scene: draw(c, S, E). Every frame is a pure function of S.t. */
(function () {
  'use strict';
  const SC = window.LV.def(18);
  const E = window.ENGINE;
  const { C, clamp, lerp, ease, rnd, rgba, mixc } = E;
  const back = ease.back;
  const HEX = '0123456789abcdef';
  const hexStr = (n, seed) => { let s = ''; for (let i = 0; i < n; i++) s += HEX[Math.floor(rnd(i, seed) * 16)]; return s; };
  const cur = (S, n) => { let k = 0; for (let i = 0; i < n; i++) if (S.t >= S.b(i)) k = i; return k; };

  function cell(c, x, y, w, h, label, col, a, o = {}) {
    if (a <= 0) return;
    c.save();
    c.globalAlpha *= a;
    if (o.glow) { c.shadowColor = rgba(col, 0.8); c.shadowBlur = 18 * o.glow; }
    E.rr(c, x, y, w, h, o.r == null ? 9 : o.r);
    c.fillStyle = rgba(col, o.fillA == null ? 0.18 : o.fillA);
    c.fill();
    c.shadowBlur = 0;
    c.strokeStyle = rgba(col, 0.75);
    c.lineWidth = 1.5;
    if (o.dash) c.setLineDash(o.dash);
    c.stroke();
    c.restore();
    if (label != null && label !== '') E.txt(c, label, x + w / 2, y + h / 2 + 1, { size: o.size || 20, w: o.w || 700, mono: o.mono !== false, al: 'center', col: o.tc || C.ink, a });
  }
  function reveal(S, lines, ends, k, d) {
    const lens = lines.map((l) => l.length + 1);
    const upto = (n) => lens.slice(0, n).reduce((s, v) => s + v, 0);
    const prev = k === 0 ? 0 : upto(ends[k - 1]);
    return Math.floor(lerp(prev, upto(ends[k]), clamp((S.t - S.b(k)) / (d || 1.4))));
  }
  function note(c, x, y, w, title, line, col, p, on) {
    if (p <= 0) return;
    c.save(); c.translate(x + w / 2, y + 55); c.scale(0.8 + 0.2 * p, 0.8 + 0.2 * p);
    E.panel(c, -w / 2, -60, w, 120, { tint: col, a: clamp(p) * (on ? 1 : 0.55), r: 18 });
    E.txt(c, title, -w / 2 + 28, -18, { size: 22, w: 800, col, a: clamp(p), mono: true });
    E.txt(c, line, -w / 2 + 28, 22, { size: 20, w: 600, col: C.dim, a: clamp(p) });
    c.restore();
  }
  function person(c, x, y, em, name, col, a, size = 64) {
    if (a <= 0) return;
    E.emoji(c, em, x, y, size, a);
    E.txt(c, name, x, y + size * 0.75, { size: 21, w: 800, col, al: 'center', a, ls: 2 });
  }
  function pop(c, x, y, label, col, p, o = {}) {
    if (p <= 0) return;
    E.chip(c, x, y, label, { col, size: o.size || 22, a: clamp(p) * (o.dim == null ? 1 : o.dim), s: 0.7 + 0.3 * p, mono: o.mono });
  }
  function kicker(c, s, x, y, col, a) { E.txt(c, s, x, y, { size: 19, w: 800, col, ls: 3, a }); }
  // a key tag: rounded box with a mono label and a small sub-label
  function keyTag(c, x, y, label, sub, col, a, o = {}) {
    if (a <= 0) return;
    const w = o.w || 200, h = o.h || 64;
    cell(c, x - w / 2, y - h / 2, w, h, '', col, a, { fillA: o.fillA == null ? 0.2 : o.fillA, glow: o.glow || 0 });
    E.txt(c, label, x, y - (sub ? 10 : 0), { size: o.size || 22, w: 800, mono: true, al: 'center', col: C.ink, a });
    if (sub) E.txt(c, sub, x, y + 17, { size: 17, w: 600, al: 'center', col: C.ink, a: a * 0.8 });
  }
  function drift(c, t, o) {
    const n = o.n || 34, a0 = o.a == null ? 1 : o.a;
    const vals = ['IK', 'SPK', 'OPK', 'EK', 'CK', 'MK', 'RK', '0x01', '0x02', 'DH', 'epoch', 'HMAC'];
    for (let i = 0; i < n; i++) {
      const x = 60 + rnd(i, 3) * (E.W - 120);
      const sp = 14 + rnd(i, 4) * 20;
      const y = 1120 - ((rnd(i, 6) * 1300 + t * sp) % 1300);
      const col = i % 3 === 0 ? C.cyan : i % 3 === 1 ? C.gold : C.violet;
      E.txt(c, vals[i % vals.length], x, y, { size: 18 + Math.floor(rnd(i, 8) * 10), w: 600, mono: true, al: 'center', col, a: a0 * (0.12 + 0.18 * rnd(i, 9)) });
    }
  }

  // ================================================================ TITLE
  SC.title = {
    noHeader: true,
    draw(c, S) {
      const t = S.t;
      drift(c, t, { a: S.at(0, 1.5) });
      const pk = S.at(0.15, 0.8);
      E.txt(c, 'CRYPTOGRAPHY FOR PROGRAMMERS  ·  LECTURE 18', E.W / 2, 228 - (1 - pk) * 10, { size: 24, w: 700, al: 'center', col: C.cyan, ls: 6, a: pk });
      const lines = ['Secure Messaging:', 'Signal & MLS'];
      let k = 0;
      lines.forEach((title, li) => {
        const size = li === 0 ? 84 : 112;
        const total = E.measure(c, title, size, 800);
        let x = E.W / 2 - total / 2;
        for (let i = 0; i < title.length; i++, k++) {
          const ch = title[i];
          const w = E.measure(c, ch, size, 800);
          const p = back(clamp((t - 0.3 - k * 0.022) / 0.6));
          const col = mixc(mixc(C.cyan, C.gold, clamp(k / 14)), C.violet, clamp((k - 16) / 12));
          c.save();
          c.translate(x + w / 2, 335 + li * 125 + (1 - p) * 40);
          c.scale(0.6 + 0.4 * p, 0.6 + 0.4 * p);
          E.txt(c, ch, 0, 0, { size, w: 800, al: 'center', col, a: clamp(p), glow: 26, glowCol: rgba(col, 0.6) });
          c.restore();
          x += w;
        }
      });
      c.save();
      const ul = S.at(1.0, 1.2, ease.inOut);
      const g = c.createLinearGradient(E.W / 2 - 520, 0, E.W / 2 + 520, 0);
      g.addColorStop(0, rgba(C.cyan, 0)); g.addColorStop(0.5, rgba(C.gold, 0.9)); g.addColorStop(1, rgba(C.violet, 0));
      c.fillStyle = g; c.fillRect(E.W / 2 - 520 * ul, 548, 1040 * ul, 3);
      c.restore();
      const qs = [
        ['💬', 'Relayed by a server', 'relays your messages', C.cyan],
        ['🙈', 'That can\'t read them', 'keep those servers', C.gold],
        ['⏳', 'Even years later', 'years later', C.violet],
      ];
      qs.forEach((q, i) => {
        const p = back(clamp((t - S.w(0, q[2]) + 0.4) / 0.6));
        if (p <= 0) return;
        const x = 390 + i * 570, y = 740;
        c.save(); c.translate(x, y); c.scale(0.7 + 0.3 * p, 0.7 + 0.3 * p);
        E.panel(c, -230, -80, 460, 160, { tint: q[3], glow: q[3], glowA: 0.6, a: clamp(p), r: 24 });
        E.emoji(c, q[0], 0, -28, 52, clamp(p));
        E.txt(c, q[1], 0, 42, { size: 28, w: 700, al: 'center', a: clamp(p) });
        c.restore();
      });
    },
  };

  // ================================================================ THREAT MODEL
  SC.threat = {
    head: 'End to end: the {server is untrusted}',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      const rows = [
        { y: 215, p: S.p(0, 0.6), on: k === 0, col: C.red, title: 'TLS TO THE SERVER', e2e: false },
        { y: 500, p: S.p(1, 0.6), on: k === 1, col: S.col, title: 'END TO END', e2e: true },
      ];
      rows.forEach((r, ri) => {
        if (r.p <= 0) return;
        const dim = k === 2 ? 0.55 : r.on ? 1 : 0.6;
        const a = r.p * dim;
        E.panel(c, 100, r.y, 1720, 260, { tint: r.col, glow: r.on ? r.col : null, glowA: 0.35, a, r: 22 });
        kicker(c, r.title, 130, r.y + 36, r.col, a);
        const cy = r.y + 145;
        person(c, 260, cy - 20, '👩', 'ALICE', C.cyan, a, 58);
        person(c, 1660, cy - 20, '👨', 'BOB', C.cyan, a, 58);
        E.emoji(c, '🗄️', 960, cy - 20, 62, a);
        E.txt(c, 'SERVER', 960, cy + 30, { size: 21, w: 800, col: C.dim, al: 'center', ls: 2, a });
        const segs = [[[330, cy - 20], [880, cy - 20]], [[1040, cy - 20], [1590, cy - 20]]];
        segs.forEach((sg) => E.arrow(c, sg, 1, { col: rgba(C.ink, 0.5), lw: 2.5, dash: [10, 8], dashOff: -t * 30, a }));
        // a moving packet
        const u = ((t * 0.35 + ri * 0.4) % 1);
        const x = lerp(330, 1590, u);
        const inServer = x > 880 && x < 1040;
        if (!inServer) {
          const label = r.e2e ? hexStr(8, 40 + Math.floor(t)) : (x < 960 ? '🔒' : '🔒');
          if (r.e2e) E.chip(c, x, cy - 60, label, { col: C.mint, size: 18, mono: true, a });
          else E.emoji(c, '🔒', x, cy - 60, 30, a);
        }
        if (!r.e2e) {
          const pe = S.pw(0, 'could read it', 0.5, 0, back);
          E.emoji(c, '👁️', 960, cy - 95, 40, clamp(pe) * a);
          E.chip(c, 960, cy + 75, '"see you at 8"', { col: C.red, size: 19, mono: true, a: S.pw(0, 'decrypts it', 0.5) * a });
          E.txt(c, 'TLS ends here: decrypt, store, re-encrypt', 1300, r.y + 36, { size: 20, w: 600, col: C.dim, a: S.pw(0, 'decrypts it', 0.5) * a });
        } else {
          const pk = S.pw(1, 'two phones hold the keys', 0.5, 0, back);
          E.emoji(c, '🔑', 340, cy - 80, 34, clamp(pk) * a);
          E.emoji(c, '🔑', 1580, cy - 80, 34, clamp(pk) * a);
          E.chip(c, 960, cy + 75, 'only ciphertext', { col: C.mint, size: 19, a: S.pw(1, 'relays ciphertext', 0.5) * a });
          E.txt(c, 'keys live only on the devices', 1300, r.y + 36, { size: 20, w: 600, col: C.dim, a: clamp(pk) * a });
        }
      });
      // beat 2: two extra goals
      const g1 = S.pw(2, 'old messages stay safe', 0.5, 0, back);
      const g2 = S.pw(2, 'new ones become safe', 0.5, 0, back);
      pop(c, 560, 830, 'forward secrecy: the past stays safe', C.gold, g1, { size: 24 });
      pop(c, 1360, 830, 'post-compromise security: the future heals', C.violet, g2, { size: 24 });
    },
  };

  // ================================================================ PREKEYS
  SC.prekeys = {
    head: 'Bob is offline, so he leaves {prekeys}',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      const a0 = S.at(0, 0.6);
      const XB = 260, XS = 960, XA = 1660, Y = 420;
      person(c, XB, Y, '👨', 'BOB', C.cyan, a0, 70);
      E.emoji(c, '💤', XB + 60, Y - 60, 36, S.pw(0, 'offline', 0.5) * (1 - S.p(1, 0.4) * 0.0));
      person(c, XA, Y, '👩', 'ALICE', C.cyan, a0, 70);
      E.cyl(c, XS - 90, Y - 90, 180, 150, { col: S.col, label: 'SERVER', a: a0, fillP: 0.3 + 0.4 * S.p(1, 2) });
      // beat 0: the impossible live exchange
      const p0 = S.p(0, 0.6) * (1 - S.p(1, 0.5));
      if (p0 > 0) {
        E.arrow(c, [[XA - 70, Y + 140], [XB + 70, Y + 140]], 1, { col: C.red, lw: 2.5, dash: [8, 8], a: p0 });
        E.cross(c, 960, Y + 140, 40, C.red, S.pw(0, 'live Diffie', 0.5), p0);
        E.txt(c, 'live Diffie–Hellman needs both online', 960, Y + 210, { size: 24, w: 700, col: C.red, al: 'center', a: S.pw(0, 'live Diffie', 0.5) * p0 });
      }
      // beat 1: Bob uploads a bundle
      const keys = [
        ['IK_B', 'identity, long-term', C.cyan, 'identity key'],
        ['SPK_B', 'signed prekey', C.gold, 'signed prekey'],
        ['OPK_B ×100', 'one-time prekeys', C.mint, 'one-time prekeys'],
      ];
      keys.forEach((kk, i) => {
        const q = S.pw(1, kk[3], 0.5, 0, back);
        if (q <= 0) return;
        const y = 640 + i * 82;
        // fly from Bob to the server
        const fly = ease.inOut(clamp((t - S.w(1, kk[3]) - 0.4) / 1.2));
        const x = lerp(XB + 40, XS, fly);
        keyTag(c, x, lerp(y, y, fly), kk[0], kk[1], kk[2], clamp(q) * (k >= 1 ? 1 : 0), { w: 260, h: 66, size: 21 });
        if (i === 1 && fly > 0.9) E.emoji(c, '✍️', x + 150, y, 28, clamp(q));
      });
      E.txt(c, 'public halves only; private keys stay on the phone', 960, 890, { size: 20, w: 600, col: C.dim, al: 'center', a: S.p(1, 0.5, 2.5) });
      // beat 2: Alice fetches and checks
      const p2 = S.pw(2, 'fetches', 0.6);
      if (p2 > 0) {
        const fly = ease.inOut(clamp((t - S.w(2, 'fetches')) / 1.3));
        const x = lerp(XS + 150, XA - 120, fly);
        E.arrow(c, [[XS + 110, Y - 20], [XA - 90, Y - 20]], fly, { col: S.col, lw: 3, a: p2 });
        E.chip(c, x, Y - 60, 'IK_B · SPK_B · OPK_B', { col: S.col, size: 19, mono: true, a: p2 });
        const pc = S.pw(2, 'checks the signature', 0.5, 0, back);
        E.check(c, XA + 90, Y - 40, 34, C.mint, clamp(pc), clamp(pc));
        E.txt(c, 'signature ok', XA, 560, { size: 21, w: 700, col: C.mint, al: 'center', a: clamp(pc) });
        pop(c, XA, 620, 'start right away', C.mint, S.pw(2, 'start right away', 0.5, 0, back), { size: 22 });
      }
    },
  };

  // ================================================================ X3DH
  SC.x3dh = {
    head: '{X3DH}: four exchanges, one key',
    draw(c, S) {
      const k = cur(S, 4);
      const a0 = S.at(0, 0.6);
      const XA = 260, XB = 1000;
      E.panel(c, 100, 215, 320, 520, { tint: C.cyan, a: a0, r: 22 });
      E.panel(c, 840, 215, 320, 520, { tint: C.cyan, a: a0, r: 22 });
      kicker(c, 'ALICE', 130, 250, C.cyan, a0);
      kicker(c, 'BOB (FROM THE SERVER)', 870, 250, C.cyan, a0);
      const A = { IK: [XA, 360], EK: [XA, 560] };
      const B = { IK: [XB, 330], SPK: [XB, 480], OPK: [XB, 630] };
      keyTag(c, A.IK[0], A.IK[1], 'IK_A', 'identity', C.cyan, a0, { w: 220 });
      const pe = S.pw(0, 'fresh ephemeral key', 0.6, 0, back);
      keyTag(c, A.EK[0], A.EK[1], 'EK_A', 'ephemeral, fresh', C.orange, clamp(pe), { w: 220, glow: 0.6 * clamp(pe) });
      keyTag(c, B.IK[0], B.IK[1], 'IK_B', 'identity', C.cyan, a0, { w: 220 });
      keyTag(c, B.SPK[0], B.SPK[1], 'SPK_B', 'signed prekey', C.gold, a0, { w: 220 });
      keyTag(c, B.OPK[0], B.OPK[1], 'OPK_B', 'one-time', C.mint, a0, { w: 220 });
      const dh = [
        ['DH1', A.IK, B.SPK, C.pink, 1, 'identity key with', 'authenticates Alice'],
        ['DH2', A.EK, B.IK, C.pink, 1, 'ephemeral key with', 'authenticates Bob'],
        ['DH3', A.EK, B.SPK, C.mint, 2, 'with the signed prekey', 'forward secrecy'],
        ['DH4', A.EK, B.OPK, C.mint, 2, 'one-time prekey', 'more forward secrecy'],
      ];
      dh.forEach((d, i) => {
        const p = S.pw(d[4], d[5], 0.9);
        if (p <= 0) return;
        const on = k === d[4];
        const from = [d[1][0] + 110, d[1][1]], to = [d[2][0] - 110, d[2][1]];
        E.arrow(c, [from, to], ease.inOut(p), { col: d[3], lw: on ? 3 : 2, head: 0, a: on ? 1 : 0.5, glow: on });
        const m = [lerp(from[0], to[0], 0.5 + (i - 1.5) * 0.06), lerp(from[1], to[1], 0.5 + (i - 1.5) * 0.06)];
        E.chip(c, m[0], m[1], d[0], { col: d[3], size: 18, mono: true, a: clamp(p * 2 - 1) * (on ? 1 : 0.7) });
        // the list on the right
        const y = 290 + i * 100;
        const q = clamp(p * 2 - 1);
        cell(c, 1220, y - 38, 600, 76, '', d[3], q * (on ? 1 : 0.6), { fillA: 0.12 });
        E.txt(c, d[0], 1250, y, { size: 24, w: 800, mono: true, col: d[3], a: q });
        E.txt(c, d[6], 1360, y, { size: 22, w: 600, col: C.ink, a: q });
      });
      E.txt(c, 'DH4 only if a one-time prekey is left', 1520, 690, { size: 18, w: 600, col: C.dim, al: 'center', a: S.pw(2, 'one-time prekey', 0.5, 1) });
      // beat 3: KDF -> SK
      const p3 = S.p(3, 0.6);
      if (p3 > 0) {
        const xs = [300, 470, 640, 810];
        dh.forEach((d, i) => cell(c, xs[i] - 75, 780, 150, 60, d[0], d[3], p3, { fillA: 0.25, size: 20 }));
        E.txt(c, '‖', 385, 810, { size: 24, w: 800, col: C.dim, al: 'center', a: p3 });
        E.txt(c, '‖', 555, 810, { size: 24, w: 800, col: C.dim, al: 'center', a: p3 });
        E.txt(c, '‖', 725, 810, { size: 24, w: 800, col: C.dim, al: 'center', a: p3 });
        const pk = S.pw(3, 'gives the shared key', 0.6);
        E.arrow(c, [[900, 810], [1060, 810]], pk, { col: S.col, lw: 3 });
        cell(c, 1070, 780, 120, 60, 'KDF', S.col, pk, { fillA: 0.3 });
        E.arrow(c, [[1200, 810], [1330, 810]], S.pw(3, 'shared key', 0.5, 0.4), { col: S.col, lw: 3 });
        const ps = S.pw(3, 'shared key', 0.6, 0.6, back);
        pop(c, 1490, 810, 'shared key SK', C.gold, ps, { size: 26, mono: true });
        pop(c, 1490, 870, 'Bob computes the same', C.mint, S.pw(3, 'same one', 0.5, 0, back), { size: 19 });
      }
    },
  };

  // ================================================================ KDF CHAIN
  const MK_HEX = ['3d7afb66', 'e43cd1fa', '7718295d'];
  SC.chain = {
    head: 'The {symmetric ratchet}: a KDF chain',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 4);
      const X0 = 230, DX = 470, YC = 360, YM = 620;
      const steps = clamp((t - S.b(0) - 1.2) / 1.0) + clamp((t - S.w(1, 'byte 2')) / 1.5) * 2;
      const n = Math.min(3, Math.floor(steps + (k >= 2 ? 3 : 0)));
      const nShow = Math.max(1, n);
      const theft = S.p(3, 0.6);
      // chain keys
      for (let i = 0; i <= 3; i++) {
        const q = i === 0 ? S.at(0.2, 0.6) : clamp((steps - i + 1));
        const qq = i <= Math.max(n, 0) ? (i === 0 ? q : clamp(k >= 2 ? 1 : q)) : 0;
        if (qq <= 0) continue;
        const x = X0 + i * DX;
        const deleted = k >= 2 && i < 3 ? S.p(2, 0.6, 0.6 + 0.4 * i) : 0;
        const stolen = i === 2 && theft > 0;
        const col = stolen ? C.red : S.col;
        keyTag(c, x, YC, 'CK' + i, i === 0 ? 'from X3DH' : 'chain key', col, qq * (1 - 0.65 * deleted * (stolen ? 0 : 1)), { w: 190, h: 74, glow: i === n ? 0.7 : 0 });
        if (deleted > 0 && !stolen) E.cross(c, x, YC, 34, C.red, deleted, deleted);
        if (i < 3 && i < n) {
          const pa = clamp(steps - i);
          E.arrow(c, [[x + 100, YC], [x + DX - 100, YC]], pa, { col: S.col, lw: 3 });
          E.txt(c, 'HMAC(CK, 0x02)', x + DX / 2, YC - 34, { size: 18, w: 700, mono: true, col: C.dim, al: 'center', a: pa });
          // message key below
          const xm = x + DX / 2;
          E.arrow(c, [[x + 40, YC + 40], [xm, YM - 44]], pa, { col: C.gold, lw: 2.5 });
          E.txt(c, '0x01', (x + 40 + xm) / 2 - 36, (YC + YM) / 2, { size: 18, w: 700, mono: true, col: C.gold, al: 'center', a: pa });
          const used = k >= 2 ? S.p(2, 0.6, 0.3 + 0.4 * i) : 0;
          keyTag(c, xm, YM, 'MK' + (i + 1), MK_HEX[i] + '…', C.gold, pa * (1 - 0.6 * used), { w: 200, h: 74 });
          if (used > 0) E.cross(c, xm, YM, 34, C.red, used, used);
          // the message it encrypts
          E.emoji(c, '✉️', xm, YM + 100, 36, pa * (k >= 2 ? 1 : 0.6));
          E.txt(c, 'message ' + (i + 1), xm, YM + 140, { size: 18, w: 600, col: C.dim, al: 'center', a: pa });
        }
      }
      void nShow;
      if (k === 1) {
        pop(c, 960, 250, 'message key = HMAC(CK, 0x01)   ·   next CK = HMAC(CK, 0x02)', C.gold, S.pw(1, 'byte 1', 0.5, 0, back), { size: 22, mono: true });
      }
      if (k === 2) pop(c, 960, 250, 'used once, then deleted: message key and old chain key', C.red, S.pw(2, 'deleted', 0.5, 0, back), { size: 22 });
      // beat 3: a stolen CK2
      if (theft > 0) {
        const x2 = X0 + 2 * DX;
        E.emoji(c, '🕵️', x2, YC - 100, 48, theft);
        E.arrow(c, [[x2 + 100, YC + 60], [x2 + DX - 100, YC + 60]], S.pw(3, 'future keys', 0.6), { col: C.red, lw: 2.5, dash: [8, 6], a: 1 });
        E.txt(c, 'future: yes', x2 + DX / 2, YC + 90, { size: 20, w: 800, col: C.red, al: 'center', a: S.pw(3, 'future keys', 0.5) });
        const pb = S.pw(3, 'never the past', 0.6, 0, back);
        E.arrow(c, [[x2 - 100, YC + 60], [x2 - DX + 140, YC + 60]], clamp(pb), { col: C.mint, lw: 2.5, dash: [8, 6] });
        E.cross(c, x2 - DX / 2, YC + 60, 30, C.mint, clamp(pb), clamp(pb));
        E.txt(c, 'past: no (one-way)', x2 - DX / 2, YC + 100, { size: 20, w: 800, col: C.mint, al: 'center', a: clamp(pb) });
      }
    },
  };

  // ================================================================ JAVA
  const JV = [
    'static byte[] hmac(byte[] key, int label) throws GeneralSecurityException {',
    '    Mac mac = Mac.getInstance("HmacSHA256");',
    '    mac.init(new SecretKeySpec(key, "HmacSHA256"));',
    '    return mac.doFinal(new byte[] { (byte) label });',
    '}',
    '',
    'byte[] nextMessageKey() throws GeneralSecurityException {',
    '    byte[] messageKey = hmac(chainKey, 0x01);',
    '    byte[] next = hmac(chainKey, 0x02);',
    '    Arrays.fill(chainKey, (byte) 0);   // delete the old chain key',
    '    chainKey = next;',
    '    return messageKey;',
    '}',
  ];
  const OUT = [
    'message 1: 3d7afb663124ecbf...  same on both sides: true',
    'message 2: e43cd1fae55cf944...  same on both sides: true',
    'message 3: 7718295d45e4164b...  same on both sides: true',
  ];
  SC.java = {
    head: 'A toy KDF chain in {Java}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const k = cur(S, 3);
      const hl = {};
      const sets = [[1, 2, 3, 7, 8], [9, 10, 11], []];
      sets[k].forEach((i) => { hl[i] = S.col; });
      const rv = reveal(S, JV, [9, 13, 13], k, 2.4);
      E.codeCard(c, JV, 90, 212, 1170, { size: 19, title: 'KdfChain.java', hl, hlW: 1130, col: S.col, glow: true, a: a0, reveal: rv });
      note(c, 1300, 215, 530, 'two constants', '0x01 message key, 0x02 chain key', C.gold, S.pw(0, 'different constants', 0.5, 0, back), k === 0);
      note(c, 1300, 370, 530, 'wipe old keys', 'Arrays.fill: best effort on the JVM', C.red, S.pw(1, 'Wipe', 0.5, 0, back), k === 1);
      note(c, 1300, 525, 530, 'start key', 'toy zeros here; X3DH in real life', C.cyan, S.p(2, 0.5, 0, back), k === 2);
      // beat 2: output
      const p2 = S.p(2, 0.6);
      if (p2 > 0) {
        E.panel(c, 90, 700, 1170, 170, { tint: C.mint, glow: C.mint, glowA: 0.35, a: p2, r: 18 });
        E.txt(c, '$ java KdfChain', 120, 730, { size: 18, w: 600, mono: true, col: C.faint, a: p2 });
        OUT.forEach((l, i) => {
          const q = clamp((t - S.b(2) - 0.6 - i * 0.6) / 0.4);
          E.txt(c, l, 120, 768 + i * 32, { size: 19, w: 600, mono: true, col: C.mint, a: q });
        });
      }
    },
  };

  // ================================================================ DH RATCHET
  SC.dhratchet = {
    head: 'The {DH ratchet}: fresh keys every round trip',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 4);
      const a0 = S.at(0, 0.6);
      person(c, 170, 560, '👩', 'ALICE', C.cyan, a0, 60);
      person(c, 1750, 560, '👨', 'BOB', C.cyan, a0, 60);
      const turns = [
        { x: 520, dir: 1, key: 'A1', col: C.cyan },
        { x: 960, dir: -1, key: 'B1', col: C.orange },
        { x: 1400, dir: 1, key: 'A2', col: C.cyan },
      ];
      const RK_Y = 280;
      // root key chain (beat 2)
      const pr = S.pw(2, 'root key', 0.6);
      for (let i = 0; i <= 3; i++) {
        const x = 300 + i * 440;
        const q = clamp(pr * 3 - i * 0.6);
        keyTag(c, x, RK_Y, 'RK' + i, null, C.violet, q, { w: 130, h: 56, size: 22, glow: k === 2 ? 0.5 : 0 });
        if (i < 3) {
          E.arrow(c, [[x + 70, RK_Y], [x + 370, RK_Y]], q, { col: C.violet, lw: 2.5 });
          E.txt(c, 'KDF + new DH', x + 220, RK_Y - 30, { size: 17, w: 600, col: C.dim, al: 'center', a: q });
          E.arrow(c, [[x + 220, RK_Y + 10], [turns[i].x, 380]], q, { col: C.violet, lw: 2, dash: [6, 6] });
        }
      }
      turns.forEach((tu, i) => {
        // turn i appears progressively across beats 0..1
        const q = i === 0 ? S.p(0, 0.6) : S.pw(1, 'changes direction', 0.6, (i - 1) * 1.2);
        if (q <= 0) return;
        const on = (k === 1 && i > 0) || k === 3;
        cell(c, tu.x - 190, 390, 380, 440, '', tu.col, q * 0.9, { fillA: on ? 0.12 : 0.06 });
        const arrowTxt = tu.dir > 0 ? 'Alice → Bob' : 'Bob → Alice';
        E.txt(c, arrowTxt, tu.x, 425, { size: 22, w: 800, col: tu.col, al: 'center', a: q });
        const pk = i === 0 ? S.pw(0, 'ratchet public key', 0.5, 0, back) : S.pw(1, 'fresh ratchet key pair', 0.5, (i - 1) * 1.2, back);
        pop(c, tu.x, 475, 'new ratchet key ' + tu.key, tu.col, pk, { size: 19, mono: true });
        // messages (symmetric chain) in this turn
        for (let m = 0; m < 3; m++) {
          const qm = clamp((t - S.b(0) - 1 - i * 1.4 - m * 0.4) / 0.4) * q;
          const y = 560 + m * 85;
          const x0 = tu.x - 150, x1 = tu.x + 150;
          E.arrow(c, tu.dir > 0 ? [[x0, y], [x1, y]] : [[x1, y], [x0, y]], qm, { col: tu.col, lw: 2.5, a: 0.8 });
          E.chip(c, tu.x, y - 24, 'hdr: ' + tu.key + ', N=' + m, { col: tu.col, size: 16, mono: true, a: qm * 0.95 });
          E.txt(c, 'MK', tu.x + 165, y, { size: 16, w: 700, mono: true, col: C.gold, a: qm * (k === 3 ? 1 : 0.5) });
        }
      });
      // beat 3 summary
      const p3 = S.p(3, 0.5, 0, back);
      pop(c, 650, 880, 'symmetric ratchet: every message', C.gold, S.pw(3, 'per message', 0.5, 0, back), { size: 22 });
      pop(c, 1290, 880, 'DH ratchet: every round trip', C.violet, S.pw(3, 'per round trip', 0.5, 0, back), { size: 22 });
      void p3;
    },
  };

  // ================================================================ HEALING
  SC.healing = {
    head: 'Forward secrecy and {self-healing}',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 5);
      const a0 = S.at(0, 0.6);
      const N = 9, X0 = 200, DX = 190;
      const sx = (i) => X0 + i * DX;
      const who = ['A', 'A', 'A', 'A', 'A', 'B', 'B', 'A', 'A'];
      const theftX = (sx(2) + sx(3)) / 2, healX = (sx(6) + sx(7)) / 2;
      const rowY = [430, 720];
      const dimTop = k === 4 ? 0.6 : 1;
      E.panel(c, 100, 215, 1720, 360, { tint: S.col, glow: k < 4 ? S.col : null, glowA: 0.3, a: a0 * dimTop, r: 22 });
      kicker(c, "ATTACKER COPIES ALICE'S KEYS ONCE, THEN LEAVES", 130, 252, S.col, a0);
      const pTheft = S.pw(0, 'copies the keys', 0.6, 0, back);
      const stateOf = (i) => {
        if (i <= 2) return S.p(1, 0.5) > 0 ? 'safe' : 'plain';
        if (i <= 4) return S.pw(2, 'current chain', 0.5) > 0 ? 'read' : 'plain';
        if (i <= 6) return S.pw(2, "Bob's reply", 0.5) > 0 ? 'read' : 'plain';
        return S.pw(3, 'heals', 0.5) > 0 ? 'safe' : 'plain';
      };
      for (let i = 0; i < N; i++) {
        const q = S.at(0.2 + i * 0.12, 0.4);
        const st = stateOf(i);
        const col = st === 'safe' ? C.mint : st === 'read' ? C.red : C.cyan;
        cell(c, sx(i) - 75, rowY[0] - 50, 150, 100, '', col, q * dimTop, { fillA: st === 'plain' ? 0.1 : 0.25, glow: st === 'read' ? 0.6 : 0 });
        E.txt(c, 'msg ' + (i + 1), sx(i), rowY[0] - 22, { size: 19, w: 700, al: 'center', col: C.ink, a: q });
        E.txt(c, who[i] === 'A' ? 'A → B' : 'B → A', sx(i), rowY[0] + 4, { size: 17, w: 600, mono: true, al: 'center', col: C.dim, a: q });
        if (st !== 'plain') E.emoji(c, st === 'read' ? '🔓' : '🔒', sx(i), rowY[0] + 32, 24, q);
      }
      if (pTheft > 0) {
        E.arrow(c, [[theftX, 300], [theftX, 520]], clamp(pTheft), { col: C.red, lw: 3, head: 0, dash: [6, 6] });
        E.emoji(c, '🕵️', theftX, 305, 40, clamp(pTheft));
      }
      E.txt(c, 'keys deleted: forward secrecy', (sx(0) + sx(2)) / 2, 530, { size: 20, w: 700, col: C.mint, al: 'center', a: S.pw(1, 'forward secrecy', 0.5) });
      E.txt(c, 'exposed for a while: this chain, then the reply', (sx(3) + sx(6)) / 2, 530, { size: 20, w: 700, col: C.red, al: 'center', a: S.pw(2, 'current chain', 0.5) });
      const ph = S.pw(3, 'fresh ratchet key', 0.6, 0, back);
      if (ph > 0) {
        E.arrow(c, [[healX, 300], [healX, 520]], clamp(ph), { col: C.violet, lw: 3, head: 0 });
        pop(c, healX, 305, "Alice's fresh key", C.violet, ph, { size: 18 });
      }
      E.txt(c, 'healed', (sx(7) + sx(8)) / 2, 530, { size: 20, w: 700, col: C.mint, al: 'center', a: S.pw(3, 'heals', 0.5) });
      pop(c, 960, 620, 'post-compromise security: the attacker is locked out again', C.violet, S.pw(3, 'post-compromise', 0.5, 0, back), { size: 22, dim: 1 - S.p(4, 0.4) });
      // beat 4: attacker stays
      const p3 = S.p(4, 0.6);
      if (p3 > 0) {
        E.panel(c, 100, 600, 1720, 260, { tint: C.red, glow: C.red, glowA: 0.35, a: p3, r: 22 });
        kicker(c, 'MALWARE STAYS ON THE PHONE', 130, 637, C.red, p3);
        for (let i = 0; i < N; i++) {
          const q = clamp((t - S.b(4) - 0.4 - i * 0.1) / 0.4) * p3;
          const read = i >= 3;
          cell(c, sx(i) - 75, rowY[1] - 40, 150, 90, '', read ? C.red : C.mint, q, { fillA: 0.22 });
          E.txt(c, 'msg ' + (i + 1), sx(i), rowY[1] - 12, { size: 19, w: 700, al: 'center', col: C.ink, a: q });
          E.emoji(c, read ? '🔓' : '🔒', sx(i), rowY[1] + 22, 24, q);
        }
        E.txt(c, 'it reads every new key as it is made: no healing', 960, 825, { size: 21, w: 700, col: C.red, al: 'center', a: S.p(4, 0.5, 1.2) });
      }
    },
  };

  // ================================================================ OUT OF ORDER
  SC.order = {
    head: '{Out-of-order} messages: store the skipped keys',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      const a0 = S.at(0, 0.6);
      const X0 = 360, DX = 280, YK = 420;
      E.panel(c, 100, 215, 1720, 340, { tint: S.col, a: a0, r: 22 });
      kicker(c, "BOB'S RECEIVING CHAIN", 130, 252, S.col, a0);
      // arrivals timeline at left: 1, 2, 5, then 3, 4
      const arrive = [1, 2, 5, 3, 4];
      const tArr = [0.2, 0.8, S.w(0, 'message 5') - S.b(0), S.b(2) - S.b(0) + 0.1, S.b(2) - S.b(0) + 1.1];
      const got = (n) => { const j = arrive.indexOf(n); return clamp((t - tArr[j]) / 0.5); };
      for (let n = 1; n <= 5; n++) {
        const x = X0 + (n - 1) * DX;
        const step = n <= 2 ? got(n) : n === 5 ? got(5) : clamp(S.pw(1, 'steps the chain', 0.5, (n - 3) * 0.4));
        const col = n === 3 || n === 4 ? C.orange : C.gold;
        const used = n <= 2 || n === 5 ? got(n) : got(n);
        keyTag(c, x, YK, 'MK' + n, n === 3 || n === 4 ? (used > 0 ? 'used, deleted' : 'skipped') : 'used, deleted', col, step, { w: 210, h: 74 });
        if (used > 0.5 && step > 0) E.cross(c, x + 85, YK - 28, 18, C.red, used, used);
        if (n < 5) E.arrow(c, [[x + 110, YK], [x + DX - 110, YK]], clamp(step * 2), { col: S.col, lw: 2.5 });
        E.txt(c, 'N=' + (n - 1), x, YK + 70, { size: 18, w: 700, mono: true, col: C.dim, al: 'center', a: step });
      }
      // incoming envelopes
      arrive.forEach((n, j) => {
        const q = clamp((t - tArr[j] + 0.6) / 0.6);
        if (q <= 0 || q >= 1 && got(n) >= 1) return;
        const x = X0 + (n - 1) * DX;
        E.emoji(c, '✉️', x, lerp(330, 360, q), 32, 1 - got(n));
      });
      E.txt(c, 'arrived: ' + arrive.filter((n) => got(n) > 0).join(', '), 1790, 252, { size: 22, w: 700, mono: true, col: C.ink, al: 'right', a: a0 });
      // skipped-keys store
      const p1 = S.p(1, 0.6);
      if (p1 > 0) {
        E.panel(c, 560, 600, 800, 250, { tint: C.orange, glow: k === 1 ? C.orange : null, glowA: 0.35, a: p1, r: 22 });
        kicker(c, 'SKIPPED KEYS (MAX, E.G. 1,000)', 590, 637, C.orange, p1);
        [3, 4].forEach((n, i) => {
          const q = S.pw(1, 'stores the skipped keys', 0.5, 0.3 * i, back);
          const out = got(n);
          keyTag(c, 760 + i * 400, 730, 'MK' + n, out > 0 ? 'used once, deleted' : 'waiting for N=' + (n - 1), C.orange, clamp(q) * (1 - 0.7 * out), { w: 280, h: 80 });
          if (out > 0) E.cross(c, 760 + i * 400, 730, 36, C.red, out, out);
        });
        pop(c, 960, 880, 'a limit stops a fake "N = 2,000,000,000" from exhausting memory', C.dim, S.pw(1, 'fixed limit', 0.5, 0, back), { size: 19 });
      }
      void k;
    },
  };

  // ================================================================ SAFETY NUMBERS
  const SAFETY = (() => { const g = []; for (let i = 0; i < 12; i++) { let s = ''; for (let j = 0; j < 5; j++) s += Math.floor(rnd(i * 5 + j, 77) * 10); g.push(s); } return g; })();
  SC.safety = {
    head: '{Safety numbers}: is that really Bob\'s key?',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      const a0 = S.at(0, 0.6);
      // top: the server swapping keys
      const p0 = S.p(0, 0.6) * (k === 0 ? 1 : 0.45);
      E.panel(c, 100, 215, 1720, 210, { tint: C.red, glow: k === 0 ? C.red : null, glowA: 0.35, a: p0, r: 22 });
      person(c, 260, 290, '👩', 'ALICE', C.cyan, p0, 50);
      person(c, 1660, 290, '👨', 'BOB', C.cyan, p0, 50);
      E.emoji(c, '😈', 960, 290, 56, p0);
      E.txt(c, 'MALICIOUS SERVER', 960, 345, { size: 18, w: 800, col: C.red, al: 'center', ls: 2, a: p0 });
      keyTag(c, 1350, 300, 'IK_B', "Bob's real key", C.cyan, p0, { w: 210, h: 66 });
      const sw = S.pw(0, 'its own key', 0.6, 0, back);
      keyTag(c, 600, 300, 'IK_M', 'fake "Bob" key', C.red, clamp(sw) * p0 / Math.max(p0, 0.001) * (k === 0 ? 1 : 0.45), { w: 210, h: 66, glow: 0.6 });
      E.arrow(c, [[880, 300], [720, 300]], clamp(sw), { col: C.red, lw: 2.5, a: p0 });
      // middle: the two phones with the safety number
      const p1 = S.p(1, 0.6);
      const ph = (x, label) => {
        E.panel(c, x - 260, 450, 520, 300, { tint: S.col, glow: k === 1 ? S.col : null, glowA: 0.4, a: p1 * (k === 2 ? 0.6 : 1), r: 28 });
        E.txt(c, label, x, 485, { size: 19, w: 800, col: S.col, al: 'center', ls: 2, a: p1 });
        SAFETY.forEach((g, i) => {
          const q = clamp((t - S.b(1) - 0.3 - i * 0.08) / 0.3) * p1;
          E.txt(c, g, x - 165 + (i % 4) * 110, 545 + Math.floor(i / 4) * 50, { size: 24, w: 700, mono: true, col: C.ink, al: 'center', a: q });
        });
        E.txt(c, 'fingerprint of both identity keys', x, 712, { size: 18, w: 600, col: C.dim, al: 'center', a: p1 });
      };
      ph(560, "ALICE'S PHONE");
      ph(1360, "BOB'S PHONE");
      const pm = S.pw(1, 'in person', 0.6, 0, back);
      E.txt(c, '=', 960, 590, { size: 64, w: 800, col: C.mint, al: 'center', a: clamp(pm) * p1 });
      E.check(c, 960, 660, 34, C.mint, clamp(pm), clamp(pm));
      const pq = S.pw(1, 'Q R code', 0.5);
      if (pq > 0) for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) {
        const on = (i < 2 && j < 2) || (i > 4 && j < 2) || (i < 2 && j > 4) || rnd(i * 7 + j, 91) > 0.5;
        if (on) { c.save(); c.globalAlpha *= pq; c.fillStyle = C.ink; c.fillRect(932 + i * 8, 492 + j * 8, 7, 7); c.restore(); }
      }
      // beat 2: the change warning
      const p2 = S.p(2, 0.6, 0, back);
      if (p2 > 0) {
        E.chip(c, 960, 790, 'Warning: your safety number with Bob has changed', { col: C.gold, size: 24, a: clamp(p2), s: 0.8 + 0.2 * p2 });
        pop(c, 640, 862, 'usually: a new phone', C.mint, S.pw(2, 'new phone', 0.5, 0, back), { size: 21 });
        pop(c, 1280, 862, 'or: a man in the middle', C.red, S.pw(2, 'also exactly', 0.5, 0, back), { size: 21 });
      }
    },
  };

  // ================================================================ WHAT ISN'T HIDDEN
  SC.leaks = {
    head: 'What end to end {doesn\'t hide}',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      const W = 540, Y = 230, H = 600;
      const cols = [C.pink, C.blue, C.gold];
      const titles = ['METADATA', 'EVERY DEVICE', 'BACKUPS'];
      [0, 1, 2].forEach((i) => {
        const p = S.p(i, 0.6, 0, back);
        if (p <= 0) return;
        const x = 110 + i * (W + 45);
        const on = k === i;
        E.panel(c, x, Y, W, H, { tint: cols[i], glow: on ? cols[i] : null, glowA: 0.45, a: clamp(p) * (on ? 1 : 0.6), r: 22 });
        kicker(c, titles[i], x + 30, Y + 38, cols[i], clamp(p));
      });
      // metadata: a small graph of who talks to whom, with time stamps
      const p0 = clamp(S.p(0, 0.6));
      if (p0 > 0) {
        const nodes = [[270, 380], [520, 350], [420, 520], [230, 640], [540, 660]];
        const names = ['A', 'B', 'C', 'D', 'E'];
        const edges = [[0, 1, '09:14'], [0, 2, '09:15'], [2, 4, '23:02'], [3, 0, '23:40']];
        edges.forEach((e, j) => {
          const q = clamp((t - S.w(0, 'who talks to whom') - j * 0.3) / 0.5);
          E.arrow(c, [nodes[e[0]], nodes[e[1]]], q, { col: C.pink, lw: 2, head: 0, a: p0 * 0.8 });
          const m = [(nodes[e[0]][0] + nodes[e[1]][0]) / 2, (nodes[e[0]][1] + nodes[e[1]][1]) / 2];
          E.txt(c, e[2], m[0] + 10, m[1] - 14, { size: 16, w: 700, mono: true, col: C.dim, a: q * p0 });
        });
        nodes.forEach((n, j) => { E.dot(c, n[0], n[1], 22, C.pink, p0, 8); E.txt(c, names[j], n[0], n[1] + 1, { size: 18, w: 800, al: 'center', col: C.bg0, a: p0 }); });
        E.para(c, 'who, when, how often, sizes, IP addresses; content stays hidden', 140, 740, 480, { size: 20, w: 600, col: C.dim, a: S.pw(0, 'I P address', 0.5), lh: 1.35 });
      }
      // devices
      const p1 = clamp(S.p(1, 0.6));
      if (p1 > 0) {
        const x0 = 695;
        const devs = [['📱', 'phone'], ['💻', 'laptop'], ['📟', 'tablet'], ['💻', 'old laptop?']];
        E.emoji(c, '👩', x0 + 270, 330, 50, p1);
        devs.forEach((d, j) => {
          const y = 440 + j * 92;
          const q = clamp((t - S.b(1) - 0.4 - j * 0.35) / 0.5);
          E.arrow(c, [[x0 + 110, 330], [x0 + 110, y], [x0 + 170, y]], q, { col: C.blue, lw: 2, a: p1 * 0.8 });
          E.emoji(c, d[0], x0 + 210, y, 36, q);
          E.txt(c, d[1], x0 + 250, y, { size: 20, w: 700, col: j === 3 ? C.red : C.ink, a: q });
          E.chip(c, x0 + 440, y, 'own keys', { col: j === 3 ? C.red : C.blue, size: 16, a: q });
        });
        E.para(c, 'a forgotten linked device is another reader', x0 + 30, 800, 480, { size: 20, w: 600, col: C.red, a: S.pw(1, 'forgotten', 0.5), lh: 1.35 });
      }
      // backups
      const p2 = clamp(S.p(2, 0.6));
      if (p2 > 0) {
        const x0 = 1280;
        E.emoji(c, '☁️', x0 + 270, 380, 90, p2);
        E.txt(c, 'chat history backup', x0 + 270, 460, { size: 20, w: 700, col: C.ink, al: 'center', a: p2 });
        const q = S.pw(2, "provider's key", 0.6, 0, back);
        keyTag(c, x0 + 270, 560, "provider's key", null, C.red, clamp(q), { w: 280, h: 60, size: 20 });
        E.emoji(c, '🔓', x0 + 270, 650, 44, S.pw(2, 'hands the whole history', 0.5));
        E.para(c, 'back up under a key only the user holds, or not at all', x0 + 30, 760, 480, { size: 20, w: 600, col: C.gold, a: S.p(2, 0.5, 3), lh: 1.35 });
      }
    },
  };

  // ================================================================ GROUPS
  SC.groups = {
    head: 'Groups: {sender keys} vs {MLS}',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 4);
      const a0 = S.at(0, 0.6);
      // left: sender keys
      const dimL = k >= 2 ? 0.5 : 1;
      E.panel(c, 100, 215, 760, 640, { tint: C.orange, glow: k < 2 ? C.orange : null, glowA: 0.35, a: a0 * dimL, r: 22 });
      kicker(c, 'SENDER KEYS', 130, 252, C.orange, a0 * dimL);
      const cx = 480, cy = 540, R = 200, n = 6;
      const pos = []; for (let i = 0; i < n; i++) { const an = -Math.PI / 2 + (i / n) * Math.PI * 2; pos.push([cx + R * Math.cos(an), cy + R * Math.sin(an)]); }
      const removed = S.pw(1, 'removing a member', 0.5);
      // beat 0: member 0 sends one ciphertext, fanned out
      const send = clamp((t - S.w(0, 'then encrypts')) / 1.2);
      if (k === 0 && send > 0) {
        E.arrow(c, [pos[0], [cx, cy]], clamp(send * 2), { col: C.orange, lw: 3, a: dimL });
        for (let i = 1; i < n; i++) E.arrow(c, [[cx, cy], pos[i]], clamp(send * 2 - 1), { col: C.orange, lw: 2, a: 0.7 * dimL });
        E.chip(c, cx, cy, '1 ciphertext', { col: C.orange, size: 18, a: clamp(send * 3) * dimL });
      }
      if (removed > 0) {
        // everyone re-sends to everyone
        const live = [0, 1, 2, 4, 5];
        let j = 0;
        for (const a of live) for (const b of live) {
          if (a >= b) continue;
          const q = clamp((t - S.w(1, 'removing a member') - 0.5 - j * 0.08) / 0.4);
          E.arrow(c, [pos[a], pos[b]], q, { col: C.red, lw: 1.5, head: 0, a: 0.6 * dimL });
          j++;
        }
      }
      pos.forEach((p, i) => {
        const gone = i === 3 ? removed : 0;
        E.dot(c, p[0], p[1], 26, i === 0 && k === 0 ? C.gold : C.orange, a0 * dimL * (1 - 0.7 * gone), 10);
        E.txt(c, String.fromCharCode(65 + i), p[0], p[1] + 1, { size: 20, w: 800, al: 'center', col: C.bg0, a: a0 * dimL });
        if (i === 3 && gone > 0) E.cross(c, p[0], p[1], 40, C.red, gone, gone * dimL);
      });
      E.txt(c, 'heals poorly; a removal = everyone re-sends', 480, 815, { size: 20, w: 700, col: C.red, al: 'center', a: S.pw(1, 'heal poorly', 0.5) * dimL });
      // right: MLS tree with 8 leaves
      const p2 = S.p(2, 0.6);
      if (p2 > 0) {
        const on = k >= 2;
        E.panel(c, 900, 215, 920, 640, { tint: S.col, glow: on ? S.col : null, glowA: 0.4, a: p2, r: 22 });
        kicker(c, 'MLS (RFC 9420): A TREE OF KEYS', 930, 252, S.col, p2);
        const lvY = [330, 470, 610, 750];
        const nodeX = (lv, i) => { const cnt = 1 << lv; const span = 800; return 960 + span * (i + 0.5) / cnt; };
        const upd = S.pw(3, 'path to the root', 0.6);
        const leaf = 2;
        const onPath = (lv, i) => (leaf >> (3 - lv)) === i;
        for (let lv = 3; lv >= 0; lv--) {
          const cnt = 1 << lv;
          for (let i = 0; i < cnt; i++) {
            const q = clamp(p2 * 2 - (3 - lv) * 0.3 + (S.t - S.b(2)) * 0.5 - 0.5);
            const x = nodeX(lv, i), y = lvY[lv];
            if (lv > 0) {
              const px = nodeX(lv - 1, i >> 1), py = lvY[lv - 1];
              const hot = upd > 0 && onPath(lv, i);
              E.arrow(c, [[x, y - 24], [px, py + 24]], q, { col: hot ? C.gold : S.col, lw: hot ? 3.5 : 2, head: 0, a: hot ? 1 : 0.55 });
            }
            const hot = upd > 0 && onPath(lv, i);
            const col = hot ? C.gold : S.col;
            if (lv === 3) {
              E.dot(c, x, y, 26, col, q, hot ? 18 : 6);
              E.txt(c, String.fromCharCode(65 + i), x, y + 1, { size: 20, w: 800, al: 'center', col: C.bg0, a: q });
            } else {
              keyTag(c, x, y, lv === 0 ? 'epoch secret' : '', null, col, q, { w: lv === 0 ? 210 : 70, h: 48, size: 20, glow: hot ? 0.8 : 0 });
              if (lv > 0) E.emoji(c, '🔑', x, y, 24, q);
            }
            if (hot && lv < 3) E.txt(c, 'new', x + (lv === 0 ? 140 : 56), y, { size: 17, w: 800, col: C.gold, a: upd });
          }
        }
        E.txt(c, 'members are the leaves', 1360, 805, { size: 19, w: 600, col: C.dim, al: 'center', a: S.pw(2, 'at the leaves', 0.5) * (1 - upd) });
        pop(c, 1360, 810, 'C updates: 3 new keys = log₂ 8, not 8', C.gold, S.pw(3, 'log two of n', 0.5, 0, back), { size: 21 });
      }
    },
  };

  // ================================================================ WHERE YOU'LL MEET IT
  SC.meet = {
    head: "Where you'll {meet} it",
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      const items = [
        ['🔍', '"E2E encrypted" claims', 'who holds the keys? what about backups, linked devices, key verification?', 0, 'end-to-end encrypted', 'keys only on devices?'],
        ['💬', 'Messengers', 'the Signal protocol (X3DH + double ratchet); MLS for groups and interop', 1, 'Signal protocol', 'RFC 9420'],
        ['🛠️', 'Building chat', 'a vetted library (libsignal, an MLS library); the server stays blind', 2, 'vetted library', 'no home-made ratchets'],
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
        E.txt(c, it[5], 0, 151, { size: 18, w: 600, col: C.mint, al: 'center', mono: true, a: clamp(p) });
        c.restore();
      });
    },
  };

  // ================================================================ RECAP
  SC.recap = {
    head: '{Recap}',
    draw(c, S) {
      const t = S.t;
      drift(c, t, { a: 0.6, n: 26 });
      const items = [
        ['📮', 'Prekeys + X3DH', 'start a chat with someone who is offline', C.orange, 'Prekeys and'],
        ['⚙️', 'Double ratchet', 'KDF chain per message, DH per round trip: forward secrecy and healing', C.gold, 'double ratchet'],
        ['🔢', 'Safety numbers', 'verify identity keys, or a server can sit in the middle', C.pink, 'Verify safety'],
        ['👁️', 'Not hidden', 'metadata, extra devices and backups', C.violet, 'remember metadata'],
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
