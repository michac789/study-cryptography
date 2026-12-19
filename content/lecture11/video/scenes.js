/* Lecture 11 video scenes (Digital Signatures). Registered with LV.def(11); see tools/video/README.md.
   Each scene: draw(c, S, E). S = scene clock (see engine.js sceneCtx). Every frame is a pure function of S.t. */
(function () {
  'use strict';
  const SC = window.LV.def(11);
  const E = window.ENGINE;
  const { C, clamp, lerp, ease, rnd, rgba } = E;
  const back = ease.back;
  const HEX = '0123456789abcdef';
  // Real values from JDK 21 runs (/tmp/crypto-check/l10/Shown.java): an Ed25519 signature of "pay Bob 10",
  // and two SHA256withECDSA signatures (DER) of the same message under one key.
  const ED_SIG = 'f0a83e2ee643f008b99810acc9559d5333f0b1168adc2f3b572cd275584f1ff0da0843a9d8a9859681efc39e2eba8c5831d714954c9f591681675c5464a62908';
  const EC_1 = '3045022100a929e57079ae27af786697bb9eb2c7c1fa492cea04378cc888f65620b2875c84';
  const EC_2 = '304402201701763ac43cd0c9f2c204b2c0d340f06cf216a8092778469c2a1d4a0d8c9383';
  const PSS_1 = '3685edc2ba5eae7aacf5bdfeced9320c';
  const PSS_2 = '292993c02f1311b44a24cf93dda8bf15';
  // Real base64url JWT parts
  const JWT_H = 'eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9';
  const JWT_P = 'eyJzdWIiOiJib2IiLCJhZG1pbiI6ZmFsc2UsImV4cCI6MTc2NzIyNTYwMH0';
  const NONE_H = 'eyJhbGciOiJub25lIn0';
  const NONE_P = 'eyJzdWIiOiJib2IiLCJhZG1pbiI6dHJ1ZX0';
  const HS_H = 'eyJhbGciOiJIUzI1NiJ9';
  const short = (h, n = 8) => h.slice(0, n) + '…' + h.slice(-4);

  // A message card: a glass panel with a label and a mono line
  function msg(c, x, y, w, label, text, col, a, o = {}) {
    if (a <= 0) return;
    E.panel(c, x, y, w, 96, { tint: col, glow: o.glow ? col : null, glowA: o.glow || 0, a, r: 16 });
    E.txt(c, label, x + 22, y + 26, { size: 16, w: 800, col, ls: 3, a });
    E.txt(c, text, x + 22, y + 64, { size: o.size || 30, w: 700, mono: true, col: o.tc || C.ink, a });
  }
  // A takeaway banner
  function lesson(c, x, y, w, label, text, col, a, size) {
    if (a <= 0) return;
    E.panel(c, x, y, w, 76, { tint: col, glow: col, glowA: 0.7 * a, a, r: 38 });
    const lw = E.txt(c, label, x + 34, y + 38, { size: 22, w: 800, col, ls: 3, a });
    E.txt(c, text, x + 34 + lw + 24, y + 38, { size: size || 28, w: 700, a });
  }
  // A hex string that scrambles before settling (deterministic in t)
  function scramble(str, t, t0, dur, seed) {
    if (t >= t0 + dur) return str;
    let out = '';
    for (let i = 0; i < str.length; i++) {
      if (t >= t0 + (dur * i) / str.length) out += str[i];
      else out += HEX[Math.floor(rnd(Math.floor(t * 18) + i * 7, seed) * 16)];
    }
    return out;
  }
  // A pop-in scale around (x, y)
  function pop(c, x, y, p, fn) {
    if (p <= 0) return;
    c.save(); c.translate(x, y); c.scale(0.7 + 0.3 * p, 0.7 + 0.3 * p); c.translate(-x, -y);
    fn(clamp(p));
    c.restore();
  }

  // ================================================================ TITLE
  SC.title = {
    noHeader: true,
    draw(c, S) {
      const t = S.t;
      const pk = S.at(0.1, 0.8);
      E.txt(c, 'CRYPTOGRAPHY FOR PROGRAMMERS  ·  LECTURE 11', E.W / 2, 220 - (1 - pk) * 10, { size: 24, w: 700, al: 'center', col: C.cyan, ls: 6, a: pk });
      const pt = back(S.at(0.3, 0.9));
      c.save(); c.translate(E.W / 2, 350); c.scale(0.85 + 0.15 * pt, 0.85 + 0.15 * pt);
      E.txt(c, 'Digital Signatures', 0, 0, { size: 112, w: 800, al: 'center', grad: [C.cyan, C.mint, C.gold], a: clamp(pt), glow: 26, glowCol: rgba(C.mint, 0.5) });
      c.restore();
      const ul = S.at(1.0, 1.2, ease.inOut);
      c.save();
      const g = c.createLinearGradient(E.W / 2 - 440, 0, E.W / 2 + 440, 0);
      g.addColorStop(0, rgba(C.cyan, 0)); g.addColorStop(0.5, rgba(C.mint, 0.9)); g.addColorStop(1, rgba(C.gold, 0));
      c.fillStyle = g; c.fillRect(E.W / 2 - 440 * ul, 410, 880 * ul, 3);
      c.restore();
      const ps = S.at(1.2, 0.9);
      E.txt(c, 'sign with a private key, verify with a public one', E.W / 2, 455 + (1 - ps) * 10, { size: 34, w: 500, al: 'center', col: C.dim, a: ps, ls: 1 });
      const bob = Math.sin(t * 2) * 5;
      // beat 0: MAC: two parties, one shared key
      const p0 = S.p(0, 0.7, 0.3);
      const d0 = 1 - 0.65 * S.p(1, 0.6);
      if (p0 > 0) {
        const a = p0 * d0;
        E.panel(c, 160, 560, 720, 290, { tint: C.cyan, a, r: 22 });
        E.txt(c, 'MAC', 190, 596, { size: 20, w: 800, col: C.cyan, ls: 4, a });
        E.node(c, 210, 650, 220, 110, 'sender', { col: C.cyan, icon: '👤', a });
        E.node(c, 610, 650, 220, 110, 'receiver', { col: C.cyan, icon: '👤', a });
        E.emoji(c, '🔑', 470, 705 + bob, 40, a);
        E.emoji(c, '🔑', 570, 705 + bob, 40, a);
        E.txt(c, 'one shared key', 520, 790, { size: 20, w: 700, al: 'center', col: C.gold, a });
        E.txt(c, 'only these two can check', 520, 826, { size: 18, w: 600, al: 'center', col: C.dim, a: S.pw(0, 'only to someone', 0.5) * d0 });
      }
      // beat 1: signature: one private key, many verifiers
      const p1 = S.p(1, 0.7);
      if (p1 > 0) {
        E.panel(c, 1000, 560, 760, 290, { tint: C.mint, glow: C.mint, glowA: 0.3 * p1, a: p1, r: 22 });
        E.txt(c, 'SIGNATURE', 1030, 596, { size: 20, w: 800, col: C.mint, ls: 4, a: p1 });
        const pa = S.pw(1, 'private key signs', 0.6, 0, back);
        pop(c, 1150, 705, pa, (a) => {
          E.node(c, 1050, 650, 200, 110, 'signer', { col: C.gold, icon: '✍️', a });
          E.chip(c, 1150, 790, 'private key', { col: C.gold, size: 18, a });
        });
        for (let i = 0; i < 4; i++) {
          const pv = back(clamp((t - S.w(1, 'anyone with') - i * 0.18) / 0.5));
          if (pv <= 0) continue;
          const x = 1340 + i * 105, y = 690 + (i % 2) * 40;
          E.emoji(c, '👤', x, y, 44, clamp(pv));
          E.check(c, x + 28, y - 30, 22, C.mint, S.pw(1, 'checks', 0.4, i * 0.1), 1);
          E.arrow(c, [[1260, 705], [x - 30, y]], clamp(pv) * 0.9, { col: rgba(C.mint, 0.5), lw: 1.5, dash: [5, 6], dashOff: -t * 20, head: 0 });
        }
        E.txt(c, 'anyone with the public key checks', 1545, 810, { size: 18, w: 600, al: 'center', col: C.dim, a: S.pw(1, 'anyone with', 0.5, 0.5) });
      }
    },
  };

  // ================================================================ KEYS
  SC.keys = {
    head: 'One key {signs}, everyone {verifies}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      // Alice and her key pair
      E.panel(c, 110, 220, 420, 300, { tint: C.cyan, a: a0 });
      E.emoji(c, '👩', 180, 290, 60, a0);
      E.txt(c, 'ALICE', 230, 292, { size: 20, w: 800, col: C.cyan, ls: 4, a: a0 });
      const pkp = S.pw(0, 'key pair', 0.6, 0, back);
      pop(c, 320, 380, pkp, (a) => {
        E.chip(c, 430, 380, 'private key', { col: C.gold, size: 22, a });
        E.chip(c, 230, 380, 'public key', { col: C.mint, size: 22, a });
      });
      E.txt(c, 'kept secret', 430, 430, { size: 18, w: 600, al: 'center', col: C.gold, a: S.pw(0, 'keeps the private', 0.5) });
      // the public key gets published (flies to a board on the right)
      const pub = ease.inOut(S.pw(0, 'publishes', 1.0));
      E.panel(c, 1450, 220, 360, 300, { tint: C.mint, a: S.pw(0, 'publishes', 0.5) });
      E.txt(c, 'PUBLISHED', 1480, 256, { size: 18, w: 800, col: C.mint, ls: 3, a: S.pw(0, 'publishes', 0.5) });
      E.txt(c, 'for everyone', 1480, 290, { size: 18, w: 600, col: C.dim, a: S.pw(0, 'publishes', 0.5) });
      if (pub > 0) E.chip(c, lerp(230, 1630, pub), 380 - Math.sin(pub * Math.PI) * 90, 'public key', { col: C.mint, size: 22, a: clamp(pub * 3) });
      E.txt(c, 'web page, key server, config, …', 1630, 460, { size: 17, w: 500, al: 'center', col: C.faint, a: S.pw(0, 'publishes', 0.5, 0.8) });
      // beat 1: sign
      const p1 = S.p(1, 0.6);
      const d1 = 1 - 0.5 * S.p(3, 0.5);
      if (p1 > 0) {
        const a = p1 * d1;
        E.txt(c, 'pay Bob 10', 600, 300, { size: 26, w: 700, mono: true, a });
        E.node(c, 600, 340, 220, 80, 'Sign', { col: C.gold, a, hot: 0.4 * p1 });
        E.arrow(c, [[700, 312], [700, 338]], p1, { col: C.cyan, lw: 2.5, a: d1 });
        E.arrow(c, [[520, 380], [598, 380]], p1, { col: C.gold, lw: 2.5, a: d1 });
        const ps = S.pw(1, 'a signature', 0.6);
        E.arrow(c, [[710, 422], [710, 470]], ps, { col: C.gold, lw: 2.5, a: d1 });
        E.chip(c, 710, 495, 'sig ' + short(scramble(ED_SIG.slice(0, 8), t, S.w(1, 'a signature'), 0.7, 3) + ED_SIG.slice(8)), { col: C.gold, size: 20, mono: true, a: ps * d1 });
      }
      // beat 2: verify
      const p2 = S.p(2, 0.6);
      if (p2 > 0) {
        const a = p2 * d1;
        E.panel(c, 110, 580, 1700, 160, { tint: C.mint, a });
        E.txt(c, 'ANYONE CAN VERIFY', 140, 614, { size: 18, w: 800, col: C.mint, ls: 3, a });
        const ins = [['pay Bob 10', C.ink, 'message'], [short(ED_SIG, 6), C.gold, 'signature'], ['public key', C.mint, 'public key']];
        ins.forEach((it, i) => {
          const pi = S.pw(2, it[2], 0.4);
          E.chip(c, 290 + i * 300, 680, it[0], { col: it[1], size: 22, mono: i < 2, a: pi * d1 });
          if (i < 2) E.txt(c, '+', 440 + i * 300, 680, { size: 34, w: 800, al: 'center', col: C.mint, a: S.pw(2, ins[i + 1][2], 0.4) * d1 });
          else E.arrow(c, [[290 + i * 300 + 110, 680], [1060, 680]], pi, { col: rgba(C.mint, 0.6), lw: 2, a: d1 });
        });
        E.node(c, 1070, 640, 220, 80, 'Verify', { col: C.mint, a, hot: 0.3 });
        const py = S.pw(2, 'yes or no', 0.5);
        E.arrow(c, [[1292, 680], [1400, 680]], py, { col: C.mint, lw: 2.5, a: d1 });
        E.check(c, 1450, 680, 40, C.mint, py, d1);
        E.txt(c, 'yes / no', 1500, 680, { size: 28, w: 800, col: C.mint, a: py * d1 });
      }
      // beat 3: the public key can't sign
      const p3 = S.p(3, 0.6);
      if (p3 > 0) {
        E.panel(c, 560, 770, 800, 110, { tint: C.red, glow: C.red, glowA: 0.3 * p3, a: p3 });
        E.chip(c, 690, 825, 'public key', { col: C.mint, size: 22, a: p3 });
        E.arrow(c, [[780, 825], [880, 825]], p3, { col: C.red, lw: 2.5 });
        E.node(c, 890, 790, 180, 70, 'Sign', { col: C.red, a: p3 });
        E.cross(c, 1120, 825, 34, C.red, S.pw(3, 'Nobody', 0.5), 1);
        E.txt(c, 'cannot sign', 1160, 825, { size: 26, w: 800, col: C.red, a: S.pw(3, 'Nobody', 0.5) });
      }
    },
  };

  // ================================================================ TAMPER
  SC.tamper = {
    head: 'Change one bit, and verification {fails}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const d2 = 1 - 0.55 * S.p(2, 0.6);
      // row: message + sig -> Verify(public key) -> result
      const changed = S.pw(1, 'pay Bob 90', 0.4) > 0.5;
      const pm = S.pw(1, 'pay Bob 90', 0.5);
      msg(c, 110, 240, 420, changed ? 'MESSAGE (EDITED)' : 'MESSAGE', changed ? 'pay Bob 90' : 'pay Bob 10', changed ? C.red : C.orange, a0 * d2, { glow: changed ? 0.5 : 0, tc: changed ? C.red : C.ink });
      E.chip(c, 690, 288, 'sig ' + short(ED_SIG, 6), { col: C.gold, size: 20, mono: true, a: a0 * d2 });
      E.txt(c, changed ? 'old signature kept' : "Alice's signature", 690, 340, { size: 17, w: 600, al: 'center', col: C.dim, a: a0 * d2 });
      E.arrow(c, [[830, 288], [960, 288]], a0, { col: rgba(C.orange, 0.6), lw: 2.5, a: d2 });
      E.node(c, 970, 240, 260, 96, 'Verify', { col: C.orange, sub: "Alice's public key", a: a0 * d2 });
      E.arrow(c, [[1232, 288], [1340, 288]], a0, { col: rgba(C.orange, 0.6), lw: 2.5, a: d2 });
      const pok = S.pw(0, 'It verifies', 0.5);
      if (!changed) {
        E.check(c, 1390, 288, 40, C.mint, pok, d2);
        E.txt(c, 'valid', 1440, 288, { size: 30, w: 800, col: C.mint, a: pok * d2 });
      } else {
        const pf = S.pw(1, 'Verification fails', 0.5);
        E.cross(c, 1390, 288, 40, C.red, pf, d2);
        E.txt(c, 'invalid', 1440, 288, { size: 30, w: 800, col: C.red, a: pf * d2 });
      }
      if (pm > 0) {
        E.emoji(c, '🕵️', 80 + 30, 420, 50, pm * d2);
        E.txt(c, 'Mallory edits 10 → 90', 150, 420, { size: 22, w: 700, col: C.red, a: pm * d2 });
        const pn = S.pw(1, "can't sign", 0.5);
        E.txt(c, 'no private key → no new signature', 690, 420, { size: 22, w: 700, col: C.gold, a: pn * d2 });
        E.cross(c, 1110, 420, 26, C.red, pn, d2);
      }
      // beat 2: hash then sign
      const p2 = S.p(2, 0.6);
      if (p2 > 0) {
        E.panel(c, 110, 500, 1700, 330, { tint: C.orange, a: p2 });
        E.txt(c, 'UNDER THE HOOD: HASH, THEN SIGN', 140, 536, { size: 18, w: 800, col: C.orange, ls: 3, a: p2 });
        const steps = [
          [150, 'message', 'any length', C.ink],
          [560, 'SHA-256', 'hash (Lecture 3)', C.cyan],
          [970, 'digest', '32 bytes', C.cyan],
          [1380, 'sign(digest)', 'private key', C.gold],
        ];
        steps.forEach((s, i) => {
          const pi = clamp((t - S.b(2) - 0.2 - i * 0.45) / 0.5);
          E.node(c, s[0], 590, 300, 100, s[1], { col: s[3] === C.ink ? C.orange : s[3], sub: s[2], a: pi, mono: i > 0 });
          if (i > 0) E.arrow(c, [[s[0] - 108, 640], [s[0] - 4, 640]], pi, { col: C.orange, lw: 2.5 });
        });
        const pc = S.pw(2, 'resist collisions', 0.6);
        E.chip(c, E.W / 2, 770, 'a collision = two messages sharing one digest, so one signature would cover both', { col: C.pink, size: 22, a: pc });
      }
    },
  };

  // ================================================================ SIGNATURES VS MACS
  SC.vsmac = {
    head: 'Signatures vs {MACs}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const dTop = 1 - 0.45 * S.p(2, 0.6);
      // left: MAC
      E.panel(c, 110, 220, 820, 360, { tint: C.cyan, a: a0 * dTop });
      E.txt(c, 'MAC  ·  ONE SHARED KEY', 140, 256, { size: 20, w: 800, col: C.cyan, ls: 3, a: a0 * dTop });
      const names = ['sender', 'service A', 'service B'];
      names.forEach((n, i) => {
        const x = 170 + i * 250;
        E.node(c, x, 300, 200, 110, n, { col: C.cyan, icon: '👤', a: a0 * dTop });
        E.emoji(c, '🔑', x + 175, 318, 30, a0 * dTop);
        const pf = S.pw(0, 'also forge', 0.4, i * 0.15);
        E.chip(c, x + 100, 450, 'can verify', { col: C.mint, size: 17, a: S.pw(0, 'same key', 0.4) * dTop });
        E.chip(c, x + 100, 495, 'can forge', { col: C.red, size: 17, a: pf * dTop });
      });
      E.txt(c, 'every verifier holds the secret', 520, 550, { size: 20, w: 600, al: 'center', col: C.dim, a: S.pw(0, 'every verifier', 0.5) * dTop });
      // right: signature
      const p1 = S.p(1, 0.6);
      if (p1 > 0) {
        const a = p1 * dTop;
        E.panel(c, 990, 220, 820, 360, { tint: C.orange, glow: C.orange, glowA: 0.25 * p1, a });
        E.txt(c, 'SIGNATURE  ·  KEY PAIR', 1020, 256, { size: 20, w: 800, col: C.orange, ls: 3, a });
        E.node(c, 1030, 300, 200, 110, 'Alice', { col: C.gold, icon: '👩', a });
        E.chip(c, 1130, 450, 'private key: signs', { col: C.gold, size: 17, a });
        ['Bob', 'a judge'].forEach((n, i) => {
          const x = 1300 + i * 250;
          E.node(c, x, 300, 200, 110, n, { col: C.orange, icon: '👤', a });
          E.chip(c, x + 100, 450, 'can verify', { col: C.mint, size: 17, a });
          E.chip(c, x + 100, 495, 'cannot forge', { col: C.mint, size: 17, hollow: true, a: S.pw(1, 'only the public key', 0.4, i * 0.15) * dTop });
        });
        const pn = S.pw(1, 'non-repudiation', 0.6, 0, back);
        pop(c, 1400, 548, pn, (aa) => E.chip(c, 1400, 548, 'non-repudiation', { col: C.gold, size: 22, a: aa * dTop }));
      }
      // beat 2: the price
      const p2 = S.p(2, 0.6);
      if (p2 > 0) {
        const rows = [
          { cells: ['HMAC-SHA256', 'shared secret', '32-byte tag', 'very fast'] },
          { cells: ['Ed25519', 'key pair', '64-byte signature', 'fast'] },
          { cells: ['RSA-PSS, 3072-bit', 'key pair', '384-byte signature', 'slow to sign'] },
        ].map((r, i) => ({ ...r, a: clamp((t - S.b(2) - 0.3 - i * 0.35) / 0.5), hl: i === 0 ? C.cyan : null, hlA: i === 0 ? 0.6 * S.pw(2, 'HMAC is still fine', 0.5) : 0 }));
        E.table(c, 300, 620, [{ w: 400 }, { w: 300 }, { w: 340 }, { w: 280 }], rows, { header: ['', 'keys', 'size', 'speed'], rh: 52, size: 24, a: p2 });
      }
    },
  };

  // ================================================================ WHAT IT PROVES
  SC.proves = {
    head: 'What a signature {proves}, and what it doesn’t',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      // the one thing it proves
      E.panel(c, 110, 220, 1700, 140, { tint: C.mint, glow: C.mint, glowA: 0.4 * S.pw(0, 'exact bytes', 0.6), a: a0 });
      E.check(c, 180, 290, 44, C.mint, S.pw(0, 'proves one thing', 0.5), 1);
      E.txt(c, 'PROVES', 240, 262, { size: 18, w: 800, col: C.mint, ls: 3, a: a0 });
      E.rich(c, [['the holder of ', C.ink, 600], ['this private key', C.gold, 800], [' signed ', C.ink, 600], ['these exact bytes', C.mint, 800]], 240, 312, { size: 34, a: S.pw(0, 'the holder', 0.6) });
      // three things it doesn't
      const rows = [
        ['WHO holds the key?', 'Not who', 'trust the public key in advance, or use a signed statement binding a name to a key', C.orange],
        ['WHEN was it signed?', 'Not when', 'an old signed message replays: sign an expiry or timestamp, and check it', C.gold],
        ['SECRECY?', 'hides nothing', "it isn't encryption: the message is still readable", C.pink],
      ];
      rows.forEach((r, i) => {
        const beat = i === 0 ? 1 : 2;
        const p = S.pw(beat, r[1], 0.6);
        if (p <= 0) return;
        const y = 400 + i * 160;
        E.panel(c, 110 + (1 - ease.out(p)) * 40, y, 1700, 136, { tint: r[3], a: p });
        E.cross(c, 180, y + 68, 36, C.red, p, 1);
        E.txt(c, r[0], 240, y + 44, { size: 26, w: 800, col: r[3], a: p });
        E.txt(c, r[2], 240, y + 94, { size: 25, w: 600, col: C.ink, a: S.pw(beat, r[1], 0.6, 0.6) });
      });
    },
  };

  // ================================================================ THREE SCHEMES
  SC.schemes = {
    head: 'Three {signature schemes}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const rows = [
        { cells: ['RSA-PSS (3072-bit)', '384 B', '384 B', 'random salt', '"RSASSA-PSS"'], beat: 1, col: C.cyan },
        { cells: ['ECDSA P-256', '64 B', '64 B (≈71 B DER)', 'random k, every time', '"SHA256withECDSA"'], beat: 2, col: C.orange },
        { cells: ['Ed25519', '32 B', '64 B', 'none: deterministic', '"Ed25519"'], beat: 3, col: C.mint },
      ].map((r, i) => {
        const a = S.p(r.beat, 0.6);
        const fade = 1 - 0.5 * S.p(4, 0.5) * (i === 2 ? 0 : 1);
        return { cells: r.cells, a: a * fade, hl: r.col, hlA: i === 2 ? 0.35 * S.p(4, 0.6) : 0.25 * S.p(r.beat, 0.6) * (1 - S.p(r.beat + 1, 0.5)) };
      });
      E.table(c, 110, 240, [{ w: 400 }, { w: 220 }, { w: 300 }, { w: 380 }, { w: 400, al: 'left' }], rows,
        { header: ['scheme', 'public key', 'signature', 'nonce', 'Java name'], rh: 78, size: 26, a: a0 });
      // per-scheme notes under the table
      const notes = [
        [1, 'Lecture 10', 'RSA: the same key pairs as Lecture 10; PSS adds a random salt. The older PKCS #1 v1.5 signature padding ("SHA256withRSA") is still common.', C.cyan],
        [2, 'nonce', 'ECDSA: elliptic-curve keys are far smaller for the same security, but every signature needs a fresh secret nonce.', C.orange],
        [3, 'RFC 8032', 'Ed25519: EdDSA on Curve25519 (RFC 8032). Fast, compact, and the nonce is derived, not random.', C.mint],
      ];
      notes.forEach((n, i) => {
        const p = S.pw(n[0], n[1], 0.6) * (1 - S.p(n[0] + 1, 0.4));
        if (p <= 0) return;
        E.panel(c, 110, 600, 1700, 120, { tint: n[3], a: p });
        E.para(c, n[2], 140, 645, 1640, { size: 26, w: 600, a: p, lh: 1.3 });
      });
      const p4 = S.p(4, 0.6);
      lesson(c, 110, 620, 1700, 'NEW CODE', 'prefer Ed25519; use ECDSA P-256 or RSA-PSS when a standard or partner requires it', C.mint, p4, 26);
      // beat 0: the three names
      const pb = S.at(0.2, 0.6) * (1 - S.p(1, 0.4));
      [['RSA-PSS', C.cyan], ['ECDSA', C.orange], ['Ed25519', C.mint]].forEach((b, i) => {
        const p = back(clamp((t - 0.3 - i * 0.3) / 0.5));
        pop(c, 460 + i * 500, 660, p, (a) => E.chip(c, 460 + i * 500, 660 + Math.sin(t * 2 + i) * 5, b[0], { col: b[1], size: 40, a: a * pb }));
      });
    },
  };

  // ================================================================ JAVA (Ed25519)
  SC.java = {
    head: 'Signing in {Java}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const lines = [
        'KeyPair kp = KeyPairGenerator.getInstance("Ed25519").generateKeyPair();',
        'byte[] msg = "pay Bob 10".getBytes(UTF_8);',
        '',
        'Signature signer = Signature.getInstance("Ed25519");',
        'signer.initSign(kp.getPrivate());',
        'signer.update(msg);',
        'byte[] sig = signer.sign();                 // 64 bytes',
        '',
        'Signature verifier = Signature.getInstance("Ed25519");',
        'verifier.initVerify(kp.getPublic());',
        'verifier.update(msg);',
        'boolean ok = verifier.verify(sig);          // true',
        'if (!ok) throw new SecurityException("bad signature");',
      ];
      const hl = {};
      if (S.p(0, 0.3) > 0 && S.p(1, 0.3) < 1) { hl[3] = C.gold; hl[4] = C.gold; }
      if (S.p(1, 0.3) > 0 && S.p(2, 0.3) < 1) { hl[5] = C.gold; hl[6] = C.gold; }
      if (S.p(2, 0.3) > 0 && S.p(3, 0.3) < 1) { hl[8] = C.mint; hl[9] = C.mint; hl[10] = C.mint; hl[11] = C.mint; }
      if (S.pw(2, 'act on it', 0.3) > 0 && S.p(3, 0.3) < 1) hl[12] = C.pink;
      E.codeCard(c, lines, 90, 215, 1110, { a: a0, size: 22, title: 'Ed25519Demo.java', col: C.gold, glow: true, hl, hlW: 1080 });
      // right: the signature bytes
      const p1 = S.p(1, 0.6);
      if (p1 > 0) {
        E.panel(c, 1240, 215, 580, 300, { tint: C.gold, a: p1 });
        E.txt(c, 'SIGNATURE  ·  64 BYTES', 1270, 250, { size: 18, w: 800, col: C.gold, ls: 2, a: p1 });
        const s = scramble(ED_SIG, t, S.b(1) + 0.2, 1.2, 9);
        for (let r = 0; r < 4; r++) E.txt(c, s.slice(r * 32, r * 32 + 32), 1270, 300 + r * 46, { size: 22, w: 600, mono: true, a: p1 });
        E.txt(c, 'real output, JDK 21', 1270, 490, { size: 16, w: 500, col: C.faint, a: p1 });
      }
      // verify results
      const p2 = S.pw(2, 'and verify', 0.5);
      if (p2 > 0) {
        E.panel(c, 1240, 545, 580, 180, { tint: C.mint, a: p2 });
        E.txt(c, 'verify(sig)', 1270, 580, { size: 18, w: 800, col: C.mint, ls: 2, mono: true, a: p2 });
        E.txt(c, '"pay Bob 10"', 1270, 630, { size: 24, w: 700, mono: true, a: p2 });
        E.txt(c, 'true', 1640, 630, { size: 26, w: 800, mono: true, col: C.mint, a: p2 });
        const p3 = S.p(3, 0.5);
        E.txt(c, '"pay Bob 90"', 1270, 685, { size: 24, w: 700, mono: true, col: C.red, a: p3 });
        E.txt(c, 'false', 1640, 685, { size: 26, w: 800, mono: true, col: C.red, a: S.pw(3, 'returns false', 0.4) });
        E.cross(c, 1760, 685, 22, C.red, S.pw(3, 'returns false', 0.4), 1);
      }
      E.chip(c, 1530, 790, 'a boolean, not an exception: check it', { col: C.pink, size: 22, a: S.pw(2, 'act on it', 0.5) });
    },
  };

  // ================================================================ JAVA (ECDSA, RSA-PSS)
  SC.javaother = {
    head: '{ECDSA} and {RSA-PSS} in Java',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const dTop = 1 - 0.45 * S.p(2, 0.5);
      E.codeCard(c, [
        'KeyPairGenerator g = KeyPairGenerator.getInstance("EC");',
        'g.initialize(new ECGenParameterSpec("secp256r1"));   // P-256',
        'Signature ecdsa = Signature.getInstance("SHA256withECDSA");',
      ], 90, 215, 1000, { a: a0 * dTop, size: 20, title: 'ECDSA', col: C.orange, glow: true, hl: S.p(1, 0.3) < 1 ? { 2: C.orange } : {}, hlW: 960 });
      const p1 = S.p(1, 0.6);
      E.codeCard(c, [
        'Signature pss = Signature.getInstance("RSASSA-PSS");',
        'pss.setParameter(new PSSParameterSpec(',
        '    "SHA-256", "MGF1", MGF1ParameterSpec.SHA256, 32, 1));',
        'pss.initSign(rsaKeys.getPrivate());',
      ], 90, 440, 1000, { a: p1 * dTop, size: 20, title: 'RSA-PSS', col: C.cyan, glow: true, hl: S.p(2, 0.3) < 1 ? { 1: C.cyan, 2: C.cyan } : {}, hlW: 960 });
      // notes on the right
      E.panel(c, 1130, 215, 680, 190, { tint: C.orange, a: a0 * dTop });
      E.para(c, 'Default output is DER: about 70–72 bytes. For JWS (ES256), the raw 64-byte form is "SHA256withECDSAinP1363Format".', 1160, 260, 620, { size: 22, w: 600, a: a0 * dTop, lh: 1.3 });
      if (p1 > 0) {
        E.panel(c, 1130, 440, 680, 230, { tint: C.cyan, a: p1 * dTop });
        E.para(c, 'hash SHA-256, mask MGF1 with SHA-256, salt 32 bytes, trailer 1', 1160, 485, 620, { size: 22, w: 600, a: p1 * dTop, lh: 1.3 });
        const pt = S.pw(1, 'Without it', 0.5);
        E.txt(c, 'no setParameter → sign() throws', 1160, 590, { size: 22, w: 700, col: C.red, a: pt * dTop });
        E.txt(c, 'SignatureException: Parameters required', 1160, 630, { size: 18, w: 500, mono: true, col: C.dim, a: pt * dTop });
      }
      // beat 2: sign the same message twice
      const p2 = S.p(2, 0.6);
      if (p2 > 0) {
        E.panel(c, 90, 690, 1720, 200, { tint: C.gold, glow: C.gold, glowA: 0.3 * p2, a: p2 });
        E.txt(c, 'SIGN "pay Bob 10" TWICE', 120, 722, { size: 18, w: 800, col: C.gold, ls: 3, a: p2 });
        const rows = [
          ['ECDSA', EC_1.slice(14, 30), EC_2.slice(14, 30), 'different', C.orange],
          ['RSA-PSS', PSS_1.slice(0, 16), PSS_2.slice(0, 16), 'different', C.cyan],
          ['Ed25519', ED_SIG.slice(0, 16), ED_SIG.slice(0, 16), 'identical', C.mint],
        ];
        rows.forEach((r, i) => {
          const pr = clamp((t - S.b(2) - 0.3 - i * 0.5) / 0.5);
          const y = 768 + i * 42;
          E.txt(c, r[0], 120, y, { size: 22, w: 800, col: r[4], a: pr });
          E.txt(c, r[1] + '…', 340, y, { size: 22, w: 600, mono: true, a: pr });
          E.txt(c, r[2] + '…', 820, y, { size: 22, w: 600, mono: true, col: r[3] === 'identical' ? C.mint : C.ink, a: pr });
          E.chip(c, 1420, y, r[3], { col: r[3] === 'identical' ? C.mint : C.gold, size: 18, a: pr, hollow: r[3] !== 'identical' });
          E.txt(c, 'both verify', 1640, y, { size: 18, w: 600, col: C.dim, a: pr });
        });
      }
    },
  };

  // ================================================================ NONCE
  SC.nonce = {
    head: 'ECDSA’s fragile {nonce}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      // the nonce k
      const pk = S.pw(0, 'secret one-time number', 0.6, 0, back);
      pop(c, 260, 300, pk, (a) => {
        E.panel(c, 110, 230, 300, 140, { tint: C.pink, glow: C.pink, glowA: 0.5 * a, a, r: 22 });
        E.txt(c, 'k', 200, 300, { size: 64, w: 800, al: 'center', col: C.pink, a, glow: 14 });
        E.txt(c, 'nonce', 300, 280, { size: 20, w: 800, col: C.pink, ls: 2, a });
        E.txt(c, 'secret, once', 300, 316, { size: 18, w: 600, col: C.dim, a });
      });
      // beat 0: a fresh k for every signature
      const pk0 = S.p(0, 0.5, 0.8) * (1 - S.p(2, 0.5));
      ['3f9a…71c2', 'b04e…9d15', '6c27…e830'].forEach((k, i) => {
        const p = clamp((t - S.b(0) - 1.0 - i * 0.4) / 0.4) * pk0;
        if (p <= 0) return;
        E.panel(c, 110 + i * 440, 470, 400, 90, { tint: C.pink, a: p });
        E.txt(c, `signature ${i + 1}`, 140 + i * 440, 515, { size: 22, w: 700, col: C.dim, a: p });
        E.chip(c, 110 + i * 440 + 290, 515, 'k = ' + k, { col: C.pink, size: 20, mono: true, a: p });
      });
      E.txt(c, 'new, random and secret, every time', 760, 610, { size: 24, w: 700, al: 'center', col: C.pink, a: S.pw(0, 'one-time', 0.5, 0.6) * (1 - S.p(2, 0.5)) });
      // the signature formulas
      const p1 = S.p(1, 0.6);
      const dl = 1 - 0.4 * S.p(3, 0.5);
      if (p1 > 0) {
        E.panel(c, 460, 230, 1350, 140, { tint: C.pink, a: p1 * dl });
        E.rich(c, [['r', C.gold, 800], [' = x-coordinate of ', C.ink, 500], ['k', C.pink, 800], [' · G', C.ink, 500], ['     (from k alone)', C.dim, 500]], 500, 278, { size: 30, a: S.pw(1, 'r comes from', 0.5) * dl });
        E.rich(c, [['s', C.gold, 800], [' = (', C.ink, 500], ['z', C.cyan, 800], [' + ', C.ink, 500], ['r', C.gold, 800], [' · ', C.ink, 500], ['d', C.red, 800], [') / ', C.ink, 500], ['k', C.pink, 800], ['   mod n', C.dim, 500]], 500, 332, { size: 30, a: S.pw(1, 's mixes', 0.5) * dl });
        E.txt(c, 'z = hash of the message,  d = private key', 1780, 332, { size: 20, w: 600, al: 'right', col: C.dim, a: S.pw(1, 'private key', 0.5) * dl });
      }
      // beat 2: two signatures with the same k
      const p2 = S.p(2, 0.6);
      if (p2 > 0) {
        const pr = S.pw(2, 'r repeats', 0.5);
        [['message 1', 'z1', 's1'], ['message 2', 'z2', 's2']].forEach((m, i) => {
          const y = 420 + i * 110;
          E.panel(c, 110, y, 860, 90, { tint: C.pink, a: p2 * dl });
          E.txt(c, m[0], 140, y + 45, { size: 24, w: 700, a: p2 * dl });
          E.rich(c, [['s', C.gold, 800], [`${i + 1} = (`, C.ink, 500], [m[1], C.cyan, 800], [' + ', C.ink, 500], ['r', C.gold, 800], [' · ', C.ink, 500], ['d', C.red, 800], [') / ', C.ink, 500], ['k', C.pink, 800]], 340, y + 45, { size: 28, a: p2 * dl });
          E.chip(c, 860, y + 45, 'same r', { col: C.gold, size: 20, a: pr * dl, glow: true });
        });
        E.txt(c, 'unknowns: only k and d', 540, 670, { size: 26, w: 800, al: 'center', col: C.pink, a: S.pw(2, 'two unknowns', 0.5) * dl });
      }
      // beat 3: solve
      const p3 = S.p(3, 0.6);
      if (p3 > 0) {
        E.panel(c, 1010, 420, 800, 420, { tint: C.red, glow: C.red, glowA: 0.4 * p3, a: p3 });
        E.txt(c, 'THE ATTACKER SOLVES', 1040, 456, { size: 18, w: 800, col: C.red, ls: 3, a: p3 });
        const st = [
          [[['s1 − s2 = (z1 − z2) / k', C.ink, 600]], 'Subtract'],
          [[['k', C.pink, 800], [' = (z1 − z2) / (s1 − s2)', C.ink, 600]], 'k falls out'],
          [[['d', C.red, 800], [' = (s1 · k − z1) / r', C.ink, 600]], 'private key follows'],
        ];
        st.forEach((s, i) => {
          const p = S.pw(3, s[1], 0.5);
          E.rich(c, s[0], 1040, 520 + i * 80, { size: 32, a: p });
        });
        const pd = S.pw(3, 'private key follows', 0.6, 0.4, back);
        pop(c, 1410, 790, pd, (a) => E.chip(c, 1410, 790, 'private key recovered', { col: C.red, size: 26, a, glow: true }));
        E.txt(c, 'all mod n', 1780, 456, { size: 18, w: 600, al: 'right', col: C.dim, a: p3 });
      }
    },
  };

  // ================================================================ CONSOLE
  SC.console = {
    head: 'It really {happened}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const dTop = 1 - 0.5 * S.p(3, 0.6);
      // left: the console case
      E.panel(c, 110, 220, 820, 400, { tint: C.pink, a: a0 * dTop });
      E.emoji(c, '🎮', 180, 280, 56, a0 * dTop);
      E.txt(c, 'PLAYSTATION 3', 230, 268, { size: 18, w: 800, col: C.pink, ls: 3, a: a0 * dTop });
      E.txt(c, 'software signed with ECDSA', 230, 300, { size: 22, w: 600, col: C.dim, a: a0 * dTop });
      for (let i = 0; i < 3; i++) {
        const p = clamp((t - S.w(0, 'signed its software') - i * 0.5) / 0.4);
        const y = 370 + i * 54;
        E.txt(c, `update ${i + 1}:  r = 3a7f09c2…  s = ${['91d0', '0c4e', 'e7b3'][i]}…`, 150, y, { size: 22, w: 600, mono: true, a: p * dTop });
        E.chip(c, 800, y, 'same r', { col: C.gold, size: 16, a: S.pw(0, 'same k', 0.4) * dTop });
      }
      const pk = S.pw(1, 'computed the signing key', 0.6, 0, back);
      pop(c, 520, 570, pk, (a) => {
        E.chip(c, 380, 570, 'private key computed', { col: C.red, size: 22, a: a * dTop, glow: true });
        E.chip(c, 700, 570, 'sign any code', { col: C.red, size: 22, a: S.pw(1, 'sign any code', 0.5) * dTop });
      });
      // right: wallets
      const p2 = S.p(2, 0.6);
      if (p2 > 0) {
        E.panel(c, 990, 220, 820, 400, { tint: C.gold, a: p2 * dTop });
        E.emoji(c, '💰', 1060, 280, 52, p2 * dTop);
        E.txt(c, 'BITCOIN WALLETS', 1110, 268, { size: 18, w: 800, col: C.gold, ls: 3, a: p2 * dTop });
        E.txt(c, 'signatures are ECDSA too', 1110, 300, { size: 22, w: 600, col: C.dim, a: p2 * dTop });
        const chain = [['faulty random generator', C.ink], ['a k repeats', C.gold], ['key leaks', C.red], ['coins stolen', C.red]];
        chain.forEach((s, i) => {
          const p = clamp((t - S.b(2) - 0.4 - i * 0.35) / 0.4);
          const y = 380 + i * 58;
          E.chip(c, 1400, y, s[0], { col: s[1] === C.ink ? C.cyan : s[1], size: 22, a: p * dTop });
          if (i > 0) E.arrow(c, [[1400, y - 40], [1400, y - 20]], p, { col: C.gold, lw: 2, a: dTop });
        });
      }
      // beat 3: deterministic nonces
      const p3 = S.p(3, 0.6);
      if (p3 > 0) {
        E.panel(c, 110, 650, 1700, 230, { tint: C.mint, glow: C.mint, glowA: 0.4 * p3, a: p3 });
        E.txt(c, 'THE FIX: DETERMINISTIC NONCES', 140, 686, { size: 18, w: 800, col: C.mint, ls: 3, a: p3 });
        E.rich(c, [['RFC 6979 (ECDSA)   ', C.mint, 800], ['k = HMAC-based generator(private key, hash(m))', C.ink, 600]], 140, 740, { size: 26, a: S.pw(3, 'RFC 6979', 0.5) });
        E.rich(c, [['Ed25519 (RFC 8032)   ', C.mint, 800], ['nonce = SHA-512(secret prefix || m)', C.ink, 600]], 140, 790, { size: 26, a: S.pw(3, 'Ed25519 hashes', 0.5) });
        // beat 4: different message, different nonce
        const p4 = S.p(4, 0.5);
        const ms = [['m1', 'k1', C.cyan], ['m2', 'k2', C.violet], ['m1', 'k1', C.cyan]];
        ms.forEach((m, i) => {
          const p = clamp((t - S.b(4) - i * 0.35) / 0.4) * p4;
          const x = 1300 + i * 170;
          E.chip(c, x, 740, m[0], { col: m[2], size: 22, mono: true, a: p });
          E.arrow(c, [[x, 760], [x, 785]], p, { col: m[2], lw: 2 });
          E.chip(c, x, 810, m[1], { col: m[2], size: 22, mono: true, a: p, hollow: true });
        });
        E.txt(c, 'no random generator to get wrong', 1470, 856, { size: 18, w: 600, al: 'center', col: C.dim, a: S.pw(4, 'no random generator', 0.5) });
      }
    },
  };

  // ================================================================ JWT
  function tokenLine(c, parts, x, y, size, a, cols) {
    let xx = x;
    parts.forEach((p, i) => {
      if (i > 0) xx += E.txt(c, '.', xx, y, { size, w: 800, mono: true, col: C.ink, a });
      xx += E.txt(c, p, xx, y, { size, w: 600, mono: true, col: cols[i], a: a * (p ? 1 : 0) });
    });
    return xx;
  }
  SC.jwt = {
    head: 'Inside a {JWT}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      E.panel(c, 90, 220, 1740, 120, { tint: C.violet, a: a0 });
      E.txt(c, 'Authorization: Bearer', 120, 252, { size: 18, w: 700, mono: true, col: C.faint, a: a0 });
      const sigPart = 'Nf3kQ9…xY2w';
      const cols = [C.pink, C.violet, C.cyan];
      tokenLine(c, [JWT_H, JWT_P, sigPart], 120, 300, 24, a0, cols);
      // labels per part, on the words
      const wH = E.measure(c, JWT_H, 24, 600, true), wD = E.measure(c, '.', 24, 800, true), wP = E.measure(c, JWT_P, 24, 600, true), wS = E.measure(c, sigPart, 24, 600, true);
      const xP = 120 + wH + wD, xS = xP + wP + wD;
      const labels = [['header', 120 + wH / 2, C.pink], ['payload', xP + wP / 2, C.violet], ['signature', xS + wS / 2, C.cyan]];
      labels.forEach((l) => E.chip(c, l[1], 380, l[0], { col: l[2], size: 20, a: S.pw(0, l[0], 0.4) }));
      // beat 1: decoded
      const p1 = S.p(1, 0.6);
      if (p1 > 0) {
        E.codeCard(c, ['{', '  "alg": "RS256",', '  "typ": "JWT"', '}'], 110, 430, 520, { a: p1, size: 22, title: 'header (decoded)', col: C.pink, hl: { 1: C.pink }, hlW: 480 });
        const pp = S.pw(1, 'payload', 0.5);
        E.codeCard(c, ['{', '  "sub": "bob",', '  "admin": false,', '  "exp": 1767225600', '}'], 680, 430, 560, { a: pp, size: 22, title: 'payload (decoded)', col: C.violet, hl: { 3: C.gold }, hlW: 520 });
      }
      // beat 2: what's signed, and readable by anyone
      const p2 = S.p(2, 0.6);
      if (p2 > 0) {
        c.save(); c.globalAlpha = p2;
        c.strokeStyle = C.cyan; c.lineWidth = 3;
        c.beginPath(); c.moveTo(120, 322); c.lineTo(120, 334); c.lineTo(xS - wD, 334); c.lineTo(xS - wD, 322); c.stroke();
        c.restore();
        E.panel(c, 1290, 430, 520, 280, { tint: C.cyan, a: p2 });
        E.txt(c, 'SIGNED BYTES', 1320, 466, { size: 18, w: 800, col: C.cyan, ls: 3, a: p2 });
        E.txt(c, 'header + "." + payload', 1320, 512, { size: 24, w: 700, mono: true, a: p2 });
        const pr = S.pw(2, "isn't encrypted", 0.5);
        E.emoji(c, '👀', 1340, 600, 40, pr);
        E.para(c, 'base64url is an encoding: anyone can read the claims', 1380, 588, 400, { size: 22, w: 600, col: C.gold, a: pr, lh: 1.3 });
      }
    },
  };

  // ================================================================ ALG NONE
  SC.algnone = {
    head: 'The {alg: none} trap',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      // the header is attacker-written
      E.panel(c, 110, 220, 760, 230, { tint: C.violet, a: a0 });
      E.emoji(c, '🕵️', 170, 290, 52, S.pw(0, 'the attacker', 0.5));
      E.txt(c, 'WHO WROTE THE HEADER?', 220, 276, { size: 18, w: 800, col: C.violet, ls: 3, a: a0 });
      E.txt(c, 'whoever made the token', 220, 316, { size: 24, w: 700, a: S.pw(0, 'whoever made', 0.5) });
      E.txt(c, 'maybe the attacker', 220, 360, { size: 24, w: 700, col: C.red, a: S.pw(0, 'the attacker', 0.5) });
      E.txt(c, '"alg" is input, not configuration', 220, 410, { size: 20, w: 600, col: C.gold, a: S.pw(0, 'the attacker', 0.5, 0.6) });
      // beat 1: the forged token
      const p1 = S.p(1, 0.6);
      if (p1 > 0) {
        E.codeCard(c, ['{ "alg": "none" }', '{ "sub": "bob", "admin": true }', 'signature: (empty)'], 920, 220, 890, { a: p1, size: 22, title: 'forged token', col: C.red, glow: true, hl: { 0: C.red, 1: C.red }, hlW: 850 });
        E.panel(c, 110, 500, 1700, 90, { tint: C.red, a: p1 });
        tokenLine(c, [NONE_H, NONE_P, ''], 140, 545, 26, p1, [C.pink, C.violet, C.cyan]);
        E.txt(c, '← ends in a dot: no signature', 1290, 545, { size: 20, w: 700, col: C.red, a: S.pw(1, 'empty signature', 0.5) });
      }
      // beat 2: the naive library
      const p2 = S.p(2, 0.6);
      if (p2 > 0) {
        E.codeCard(c, [
          'alg = header.alg                 // chosen by the token',
          'if alg == "none": return claims  // no check at all',
          'else: verify(alg, key, token)',
        ], 110, 630, 1100, { a: p2, size: 22, title: 'naive verifier (pseudo-code)', col: C.red, hl: { 1: C.red }, hlW: 1060 });
        const pa = S.pw(2, 'accepts', 0.6, 0, back);
        pop(c, 1500, 740, pa, (a) => {
          E.check(c, 1300, 740, 40, C.red, a, 1);
          E.txt(c, 'admin: true  accepted', 1340, 740, { size: 30, w: 800, col: C.red, a });
        });
      }
    },
  };

  // ================================================================ RS / HS CONFUSION
  SC.confusion = {
    head: '{RS256 / HS256} confusion',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      // the server and its public key
      E.node(c, 1430, 230, 380, 140, 'API server', { col: C.violet, icon: '🖥️', a: a0 });
      E.chip(c, 1620, 410, 'expects RS256, holds RSA public key', { col: C.violet, size: 18, a: a0 });
      const pd = S.pw(0, 'anyone can download', 0.6);
      E.panel(c, 110, 230, 520, 140, { tint: C.mint, a: pd });
      E.txt(c, 'PUBLISHED', 140, 266, { size: 18, w: 800, col: C.mint, ls: 3, a: pd });
      E.txt(c, 'RSA public key bytes', 140, 316, { size: 24, w: 700, mono: true, a: pd });
      E.arrow(c, [[1420, 300], [640, 300]], pd, { col: rgba(C.mint, 0.6), lw: 2.5, dash: [10, 8], dashOff: -t * 30 });
      // beat 1: attacker HMACs with the public key as the secret
      const p1 = S.p(1, 0.6);
      if (p1 > 0) {
        E.panel(c, 110, 460, 860, 290, { tint: C.red, glow: C.red, glowA: 0.3 * p1, a: p1 });
        E.emoji(c, '🕵️', 170, 520, 50, p1);
        E.txt(c, 'ATTACKER', 220, 520, { size: 18, w: 800, col: C.red, ls: 3, a: p1 });
        E.rich(c, [['header: ', C.dim, 600], ['{"alg":"HS256"}', C.red, 700]], 140, 590, { size: 26, a: S.pw(1, 'sets alg', 0.5) });
        E.rich(c, [['tag = HMAC-SHA256(', C.ink, 600], ['key = public key bytes', C.mint, 700], [',', C.ink, 600]], 140, 650, { size: 26, a: S.pw(1, 'HMACs the token', 0.5) });
        E.txt(c, '        header + "." + payload)', 140, 696, { size: 26, w: 600, a: S.pw(1, 'HMACs the token', 0.5) });
        E.arrow(c, [[370, 380], [370, 455]], S.pw(1, 'public key as the secret', 0.5), { col: C.mint, lw: 2.5 });
      }
      // beat 2: the confused library
      const p2 = S.p(2, 0.6);
      if (p2 > 0) {
        E.codeCard(c, [
          'alg = header.alg            // "HS256", from the attacker',
          'if alg == "RS256": rsaVerify(keyBytes, ...)',
          'if alg == "HS256": hmacVerify(keyBytes, ...)',
        ], 1010, 460, 800, { a: p2, size: 20, title: 'library verify(token, keyBytes)', col: C.violet, hl: { 2: C.red }, hlW: 760 });
        const pm = S.pw(2, 'The tags match', 0.5);
        E.arrow(c, [[975, 690], [1060, 640]], pm, { col: C.red, lw: 2.5 });
        const pa = S.pw(2, 'accepted', 0.6, 0, back);
        pop(c, 1400, 800, pa, (a) => {
          E.check(c, 1160, 800, 36, C.red, a, 1);
          E.txt(c, 'tags match: forgery accepted', 1200, 800, { size: 28, w: 800, col: C.red, a });
        });
        E.txt(c, 'same key bytes, now used as an HMAC secret', 540, 800, { size: 22, w: 600, al: 'center', col: C.gold, a: pm });
      }
    },
  };

  // ================================================================ JWT FIX
  SC.jwtfix = {
    head: 'Verify first, with a {fixed algorithm}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const lines = [
        '// configuration, not the token, decides',
        'EXPECTED_ALG = "EdDSA";  KEY = trustedEd25519PublicKey',
        '',
        'h, p, sig = token.split(".")',
        'if decode(h).alg != EXPECTED_ALG: reject',
        'if !verify(KEY, bytes(h + "." + p), sig): reject',
        '',
        'claims = decode(p)                  // only now',
        'reject unless claims.exp > now',
        '   and claims.iss == ISSUER and claims.aud == ME',
      ];
      const hl = {};
      if (S.p(0, 0.3) > 0 && S.p(1, 0.3) < 1) { hl[0] = C.violet; hl[1] = C.violet; hl[4] = C.violet; }
      if (S.p(1, 0.3) > 0 && S.p(2, 0.3) < 1) { hl[5] = C.mint; }
      if (S.p(2, 0.3) > 0) { hl[7] = C.gold; hl[8] = C.gold; hl[9] = C.gold; }
      E.codeCard(c, lines, 90, 215, 1140, { a: a0, size: 21, title: 'safe JWT check (pseudo-code)', col: C.mint, glow: true, hl, hlW: 1100 });
      const steps = [
        [0, 'picks the algorithm', '1', 'pin the algorithm + key type', C.violet],
        [1, 'Verify the signature', '2', 'verify the exact signed bytes', C.mint],
        [2, 'check expiry', '3', 'then check exp, iss, aud', C.gold],
      ];
      steps.forEach((s, i) => {
        const p = S.pw(s[0], s[1], 0.6, 0, back);
        if (p <= 0) return;
        const y = 260 + i * 150;
        pop(c, 1520, y + 50, p, (a) => {
          E.panel(c, 1270, y, 540, 110, { tint: s[4], glow: s[4], glowA: 0.3 * a, a, r: 20 });
          E.txt(c, s[2], 1320, y + 55, { size: 44, w: 800, al: 'center', col: s[4], a });
          E.txt(c, s[3], 1370, y + 55, { size: 24, w: 700, a });
        });
      });
      E.txt(c, 'never read claims before the signature checks out', 1540, 720, { size: 20, w: 600, al: 'center', col: C.dim, a: S.pw(1, 'before trusting', 0.5) });
      lesson(c, 90, 790, 1720, 'RULE', 'the token never chooses how it is verified', C.mint, S.pw(0, 'Reject anything else', 0.6), 28);
    },
  };

  // ================================================================ WHERE YOU'LL MEET IT
  SC.meet = {
    head: "Where you'll {meet it}",
    draw(c, S) {
      const t = S.t;
      const tiles = [
        [0, 'JWTs', '🎫', 'Sign-in tokens', ['JWT / JWS access tokens', 'OpenID Connect ID tokens', 'SAML: signed XML assertions'], C.violet],
        [1, 'Code and package', '📦', 'Code & packages', ['app stores, OS updates', 'Linux package repositories', 'Maven Central artifacts'], C.orange],
        [2, 'Git', '🌿', 'Git commits', ['git commit -S', 'SSH or GPG signing key', 'a "Verified" mark'], C.mint],
        [3, 'key exchange', '🔐', 'Key exchange', ['Diffie–Hellman alone: open to MITM', 'sign the exchange', 'so you know who you share keys with'], C.cyan],
      ];
      tiles.forEach((tl, i) => {
        const p = S.pw(tl[0], tl[1], 0.6, 0, back);
        if (p <= 0) return;
        const x = 110 + i * 432, y = 240;
        const bob = Math.sin(t * 1.6 + i) * 4;
        pop(c, x + 195, y + 300, p, (a) => {
          E.panel(c, x, y + bob, 390, 560, { tint: tl[5], glow: tl[5], glowA: 0.35 * a, a, r: 22 });
          E.emoji(c, tl[2], x + 195, y + 90 + bob, 76, a);
          E.txt(c, tl[3], x + 195, y + 190 + bob, { size: 30, w: 800, al: 'center', col: tl[5], a });
          tl[4].forEach((l, j) => E.para(c, l, x + 30, y + 270 + j * 90 + bob, 330, { size: 22, w: 600, a: a * clamp((t - S.w(tl[0], tl[1]) - 0.3 - j * 0.25) / 0.4), lh: 1.25 }));
        });
      });
    },
  };

  // ================================================================ RECAP
  SC.recap = {
    head: 'Recap',
    draw(c, S) {
      const t = S.t;
      const items = [
        [0, 'Private key signs', 'SIGN', 'private key signs, public key verifies: anyone checks, only the holder signs', C.cyan],
        [1, 'Prefer Ed25519', 'CHOOSE', 'Ed25519 first; never reuse an ECDSA nonce; set PSSParameterSpec explicitly', C.pink],
        [2, 'fix the algorithm', 'JWT', 'pin alg and key server-side; verify before trusting any claim', C.violet],
      ];
      items.forEach((it, i) => {
        const p = S.pw(it[0], it[1], 0.6);
        if (p <= 0) return;
        const y = 250 + i * 150;
        E.panel(c, 110 + (1 - ease.out(p)) * 50, y, 1700, 116, { tint: it[4], glow: it[4], glowA: 0.4 * p, a: p, r: 30 });
        E.txt(c, it[2], 150, y + 58, { size: 24, w: 800, col: it[4], ls: 3, a: p });
        E.txt(c, it[3], 330, y + 58, { size: 28, w: 700, a: p });
      });
      const pe = S.pw(2, "That's digital signatures", 0.8);
      E.txt(c, 'Digital Signatures', E.W / 2, 790, { size: 56, w: 800, al: 'center', grad: [C.cyan, C.mint, C.gold], a: pe, glow: 20 });
    },
  };
})();
