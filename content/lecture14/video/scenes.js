/* Lecture 14 video scenes (Digital Signatures). Registered with LV.def(14); see tools/video/README.md.
   Each scene: draw(c, S, E). S = scene clock (see engine.js sceneCtx). Every frame is a pure function of S.t. */
(function () {
  'use strict';
  const SC = window.LV.def(14);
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
  const V15_1 = '15923ee1719b0c83'; // SHA256withRSA, RSA-3072, JDK 21 (/tmp/crypto-check/l14/V15.java)
  // Real base64url JWT parts
  const JWT_H = 'eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9';
  const JWT_P = 'eyJzdWIiOiJib2IiLCJhZG1pbiI6ZmFsc2UsImV4cCI6MTc2NzIyNTYwMH0';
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
      E.txt(c, 'CRYPTOGRAPHY FOR PROGRAMMERS  ·  LECTURE 14', E.W / 2, 220 - (1 - pk) * 10, { size: 24, w: 700, al: 'center', col: C.cyan, ls: 6, a: pk });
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
      const dm = 1 - 0.6 * S.p(2, 0.6);
      if (p0 > 0) {
        const a = p0 * dm;
        E.panel(c, 110, 560, 540, 300, { tint: C.cyan, a, r: 22 });
        E.txt(c, 'MAC', 140, 596, { size: 20, w: 800, col: C.cyan, ls: 4, a });
        E.node(c, 140, 640, 170, 100, 'sender', { col: C.cyan, icon: '👤', a });
        E.node(c, 450, 640, 170, 100, 'receiver', { col: C.cyan, icon: '👤', a });
        E.emoji(c, '🔑', 350, 690 + bob, 34, a);
        E.emoji(c, '🔑', 410, 690 + bob, 34, a);
        E.txt(c, 'one shared key', 380, 780, { size: 20, w: 700, al: 'center', col: C.gold, a });
        E.txt(c, 'only these two can check', 380, 820, { size: 18, w: 600, al: 'center', col: C.dim, a: S.pw(0, 'only to someone', 0.5) * dm });
      }
      // beat 1: hybrid encryption: secret, but from anyone
      const ph = S.p(1, 0.7);
      if (ph > 0) {
        const a = ph * dm;
        E.panel(c, 690, 560, 540, 300, { tint: C.violet, a, r: 22 });
        E.txt(c, 'HYBRID ENCRYPTION  ·  LECTURE 13', 720, 596, { size: 18, w: 800, col: C.violet, ls: 2, a });
        E.emoji(c, '❓', 790, 700 + bob, 50, a * S.pw(1, 'anyone with', 0.5));
        E.arrow(c, [[840, 700], [1030, 700]], ph, { col: C.violet, lw: 2.5, a });
        E.node(c, 1040, 650, 160, 100, 'Bob', { col: C.violet, icon: '👤', a });
        E.chip(c, 935, 660, 'sealed', { col: C.violet, size: 16, a });
        E.txt(c, 'hidden: yes', 960, 790, { size: 20, w: 700, al: 'center', col: C.mint, a });
        E.txt(c, 'who sent it? unknown', 960, 826, { size: 20, w: 700, al: 'center', col: C.red, a: S.pw(1, 'could have sent', 0.5) * dm });
      }
      // beat 2: signature: one private key, many verifiers
      const p1 = S.p(2, 0.7);
      if (p1 > 0) {
        E.panel(c, 1270, 560, 540, 300, { tint: C.mint, glow: C.mint, glowA: 0.3 * p1, a: p1, r: 22 });
        E.txt(c, 'SIGNATURE', 1300, 596, { size: 20, w: 800, col: C.mint, ls: 4, a: p1 });
        const pa = S.pw(2, 'private key signs', 0.6, 0, back);
        pop(c, 1380, 695, pa, (a) => {
          E.node(c, 1300, 640, 160, 100, 'signer', { col: C.gold, icon: '✍️', a });
          E.chip(c, 1380, 780, 'private key', { col: C.gold, size: 18, a });
        });
        for (let i = 0; i < 3; i++) {
          const pv = back(clamp((t - S.w(2, 'anyone with') - i * 0.18) / 0.5));
          if (pv <= 0) continue;
          const x = 1560 + i * 85, y = 680 + (i % 2) * 40;
          E.emoji(c, '👤', x, y, 40, clamp(pv));
          E.check(c, x + 24, y - 28, 20, C.mint, S.pw(2, 'can check', 0.4, i * 0.1), 1);
          E.arrow(c, [[1462, 690], [x - 26, y]], clamp(pv) * 0.9, { col: rgba(C.mint, 0.5), lw: 1.5, dash: [5, 6], dashOff: -t * 20, head: 0 });
        }
        E.txt(c, 'anyone with the public key', 1645, 826, { size: 18, w: 600, al: 'center', col: C.dim, a: S.pw(2, 'anyone with', 0.5, 0.5) });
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
      const d1 = 1;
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
        E.txt(c, 'no setParameter → signing throws', 1160, 590, { size: 22, w: 700, col: C.red, a: pt * dTop });
        E.txt(c, 'a SignatureException, at update() or sign()', 1160, 630, { size: 18, w: 500, mono: true, col: C.dim, a: pt * dTop });
      }
      // beat 2: sign the same message twice
      const p2 = S.p(2, 0.6);
      if (p2 > 0) {
        E.panel(c, 90, 680, 1720, 220, { tint: C.gold, glow: C.gold, glowA: 0.3 * p2, a: p2 });
        E.txt(c, 'SIGN "pay Bob 10" TWICE', 120, 712, { size: 18, w: 800, col: C.gold, ls: 3, a: p2 });
        const rows = [
          ['ECDSA', EC_1.slice(14, 30), EC_2.slice(14, 30), 'different', C.orange],
          ['RSA-PSS', PSS_1.slice(0, 16), PSS_2.slice(0, 16), 'different', C.cyan],
          ['Ed25519', ED_SIG.slice(0, 16), ED_SIG.slice(0, 16), 'identical', C.mint],
          ['RSA v1.5', V15_1, V15_1, 'identical', C.gold],
        ];
        rows.forEach((r, i) => {
          const pr = clamp((t - S.b(2) - 0.3 - i * 0.45) / 0.5);
          const y = 752 + i * 38;
          E.txt(c, r[0], 120, y, { size: 22, w: 800, col: r[4], a: pr });
          E.txt(c, r[1] + '…', 340, y, { size: 22, w: 600, mono: true, a: pr });
          E.txt(c, r[2] + '…', 820, y, { size: 22, w: 600, mono: true, col: r[3] === 'identical' ? C.mint : C.ink, a: pr });
          E.chip(c, 1420, y, r[3], { col: r[3] === 'identical' ? C.mint : C.gold, size: 18, a: pr, hollow: r[3] !== 'identical' });
          E.txt(c, 'both verify', 1640, y, { size: 18, w: 600, col: C.dim, a: pr });
        });
      }
    },
  };

  // ================================================================ TOY RSA SIGNATURE (n = 55, e = 3, d = 27)
  SC.toyrsa = {
    head: 'A toy {RSA signature}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      E.panel(c, 110, 220, 1700, 90, { tint: C.gold, a: a0 });
      E.txt(c, "LECTURE 12'S TOY KEY", 140, 265, { size: 18, w: 800, col: C.gold, ls: 3, a: a0 });
      E.chip(c, 700, 265, 'n = 55', { col: C.ink, size: 24, a: S.pw(0, 'n is 55', 0.5) });
      E.chip(c, 1010, 265, 'public  e = 3', { col: C.mint, size: 24, a: S.pw(0, 'public e', 0.5) });
      E.chip(c, 1380, 265, 'private  d = 27', { col: C.gold, size: 24, a: S.pw(0, 'private d', 0.5) });
      E.txt(c, 'the private key signs, the public key checks', 1790, 340, { size: 18, w: 600, al: 'right', col: C.dim, a: S.pw(0, 'roles swapped', 0.5) });
      // beat 1: sign
      const p1 = S.p(1, 0.6);
      if (p1 > 0) {
        E.panel(c, 110, 370, 820, 270, { tint: C.gold, a: p1 });
        E.txt(c, 'ALICE SIGNS  ·  PRIVATE d', 140, 406, { size: 18, w: 800, col: C.gold, ls: 3, a: p1 });
        E.rich(c, [['"pay Bob 10"', C.ink, 700], ['  →  toy hash  ', C.dim, 500], ['h = 9', C.cyan, 800]], 140, 460, { size: 28, a: S.pw(1, 'toy hash', 0.5) });
        E.rich(c, [['s = h', C.ink, 600], ['^d', C.gold, 800], [' mod n = 9', C.ink, 600], ['^27', C.gold, 800], [' mod 55', C.ink, 600]], 140, 525, { size: 30, a: S.pw(1, '9 to the 27', 0.5) });
        const ps = S.pw(1, 'The signature is 4', 0.6, 0, back);
        pop(c, 520, 595, ps, (a) => E.chip(c, 520, 595, 'signature  s = 4', { col: C.gold, size: 28, a, glow: true }));
      }
      // beat 2: verify
      const p2 = S.p(2, 0.6);
      if (p2 > 0) {
        E.panel(c, 990, 370, 820, 270, { tint: C.mint, a: p2 });
        E.txt(c, 'BOB VERIFIES  ·  PUBLIC e', 1020, 406, { size: 18, w: 800, col: C.mint, ls: 3, a: p2 });
        E.rich(c, [['s', C.gold, 800], ['^e', C.mint, 800], [' mod n = 4³ mod 55', C.ink, 600]], 1020, 460, { size: 30, a: p2 });
        E.rich(c, [['= 64 mod 55 = ', C.ink, 600], ['9', C.cyan, 800]], 1020, 525, { size: 30, a: S.pw(2, '64 mod 55', 0.5) });
        const pv = S.pw(2, 'valid', 0.5);
        E.check(c, 1060, 595, 30, C.mint, pv, 1);
        E.txt(c, 'equals the hash 9: valid', 1100, 595, { size: 26, w: 800, col: C.mint, a: pv });
      }
      // beat 3: tampered
      const p3 = S.p(3, 0.6);
      if (p3 > 0) {
        E.panel(c, 110, 670, 1700, 100, { tint: C.red, a: p3 });
        E.emoji(c, '🕵️', 160, 720, 44, p3);
        E.rich(c, [['edited message → hash ', C.ink, 600], ['10', C.red, 800], ['     4³ mod 55 = ', C.ink, 600], ['9', C.cyan, 800], ['  ≠  10', C.red, 800]], 210, 720, { size: 28, a: p3 });
        const pr = S.pw(3, 'rejected', 0.5);
        E.cross(c, 1440, 720, 30, C.red, pr, 1);
        E.txt(c, 'rejected', 1480, 720, { size: 28, w: 800, col: C.red, a: pr });
      }
      // beat 4: forging needs d
      lesson(c, 110, 800, 1700, 'TO FORGE', 'a signature for 10 needs d, and d needs the factors of n (5 × 11)', C.gold, S.p(4, 0.6), 26);
    },
  };

  // ================================================================ PADDING: v1.5 AND PSS
  function block(c, x, y, w, h, label, col, a, mono) {
    if (a <= 0) return;
    E.panel(c, x, y, w, h, { tint: col, a, r: 8 });
    E.txt(c, label, x + w / 2, y + h / 2, { size: 20, w: 700, al: 'center', col, mono, a });
  }
  SC.padding = {
    head: 'Padding: {PKCS #1 v1.5} and {PSS}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const d0 = 1 - 0.55 * S.p(1, 0.6);
      // beat 0: raw RSA forgery
      E.panel(c, 110, 220, 1700, 130, { tint: C.red, a: a0 * d0 });
      E.txt(c, 'RAW RSA: A FORGERY FOR FREE', 140, 256, { size: 18, w: 800, col: C.red, ls: 3, a: a0 * d0 });
      E.rich(c, [['pick s = 2', C.gold, 800], ['   →   2³ mod 55 = ', C.ink, 600], ['8', C.cyan, 800]], 140, 310, { size: 30, a: S.pw(0, 'say 2', 0.5) * d0 });
      const pf = S.pw(0, 'valid signature', 0.5);
      E.txt(c, '2 is a valid signature on the hash 8, with no private key', 1000, 310, { size: 24, w: 700, col: C.red, a: pf * d0 });
      // beat 1: the v1.5 layout
      const p1 = S.p(1, 0.6);
      const d1 = 1 - 0.45 * S.p(3, 0.6);
      if (p1 > 0) {
        E.panel(c, 110, 380, 1700, 230, { tint: C.gold, a: p1 * d1 });
        E.txt(c, 'PKCS #1 v1.5  ·  THE BLOCK THAT GETS RAISED TO d  (384 BYTES FOR RSA-3072)', 140, 416, { size: 18, w: 800, col: C.gold, ls: 2, a: p1 * d1 });
        const parts = [[140, 130, '00 01', C.dim], [280, 700, 'FF FF FF FF  …  FF FF FF', C.gold], [990, 80, '00', C.dim], [1080, 300, 'SHA-256 ID', C.cyan], [1390, 390, 'hash (32 bytes)', C.mint]];
        parts.forEach((q, i) => block(c, q[0], 440, q[1], 64, q[2], q[3], clamp((t - S.b(1) - 0.3 - i * 0.3) / 0.4) * d1, i !== 3 && i !== 4));
        E.txt(c, 'fixed pattern', 630, 525, { size: 18, w: 600, al: 'center', col: C.dim, a: S.pw(1, 'fixed pattern', 0.4) * d1 });
        const p2 = S.p(2, 0.6);
        E.rich(c, [['random s³ → random-looking block', C.ink, 600], ['   no 00 01 FF … pattern', C.red, 700]], 140, 575, { size: 24, a: S.pw(2, 'never fits', 0.5) * d1 });
        E.chip(c, 1370, 575, 'deterministic', { col: C.gold, size: 20, a: S.pw(2, 'deterministic', 0.4) * d1 });
        E.chip(c, 1630, 575, 'still sound', { col: C.mint, size: 20, a: S.pw(2, 'still sound', 0.4) * d1 * (p2 > 0 ? 1 : 0) });
      }
      // beat 3: PSS
      const p3 = S.p(3, 0.6);
      if (p3 > 0) {
        E.panel(c, 110, 640, 1700, 250, { tint: C.cyan, glow: C.cyan, glowA: 0.3 * p3, a: p3 });
        E.txt(c, 'PSS  ·  RANDOMISED PADDING', 140, 676, { size: 18, w: 800, col: C.cyan, ls: 3, a: p3 });
        const steps = [[140, 'hash(m)', C.mint], [470, '+ random salt', C.gold], [800, 'hash again', C.cyan], [1130, 'mask (MGF1)', C.cyan], [1460, 'raise to d', C.gold]];
        steps.forEach((q, i) => {
          const pi = clamp((t - S.b(3) - 0.2 - i * 0.35) / 0.4);
          block(c, q[0], 700, 270, 64, q[1], q[2], pi, false);
          if (i > 0) E.arrow(c, [[q[0] - 56, 732], [q[0] - 6, 732]], pi, { col: C.cyan, lw: 2.5 });
        });
        E.txt(c, 'the same kind of hash-based mask as OAEP (Lecture 12)', 1240, 790, { size: 18, w: 600, al: 'center', col: C.dim, a: S.pw(3, 'like O A E P', 0.5) });
        E.chip(c, 330, 845, 'different every time', { col: C.gold, size: 22, a: S.pw(4, 'each signature differs', 0.4) });
        E.chip(c, 780, 845, 'security proof', { col: C.cyan, size: 22, a: S.pw(4, 'security proof', 0.4) });
        lesson(c, 1000, 808, 790, 'NEW DESIGNS', 'prefer PSS', C.mint, S.pw(4, 'Prefer it', 0.5), 26);
      }
    },
  };

  // ================================================================ THE NONCE IN EVERY SIGNATURE
  SC.ecnonce = {
    head: 'The {nonce} in every signature',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6) * (1 - S.p(1, 0.5));
      // beat 0: sizes
      if (a0 > 0) {
        E.panel(c, 110, 240, 1700, 400, { tint: C.pink, a: a0 });
        E.txt(c, 'SIGNATURE SIZE (BYTES)', 140, 280, { size: 18, w: 800, col: C.pink, ls: 3, a: a0 });
        [['RSA-3072', 384, C.gold], ['ECDSA P-256', 64, C.orange], ['Ed25519', 64, C.mint]].forEach((r, i) => {
          const pb = ease.out(clamp((t - 0.3 - i * 0.35) / 0.8));
          const y = 350 + i * 100;
          E.txt(c, r[0], 140, y + 22, { size: 26, w: 800, col: r[2], a: a0 });
          c.save(); c.globalAlpha = a0 * 0.85; c.fillStyle = r[2];
          E.rr(c, 480, y, (r[1] / 384) * 1150 * pb, 44, 8); c.fill(); c.restore();
          E.txt(c, String(r[1]), 480 + (r[1] / 384) * 1150 * pb + 20, y + 22, { size: 26, w: 800, a: a0 * pb });
        });
      }
      // beat 1: a secret one-time number, fresh and random for ECDSA
      const p1 = S.p(1, 0.6);
      const dl = 1 - 0.45 * S.p(3, 0.5);
      if (p1 > 0) {
        const pk = S.pw(1, 'the nonce', 0.6, 0, back);
        pop(c, 260, 300, pk, (a) => {
          E.panel(c, 110, 230, 300, 140, { tint: C.pink, glow: C.pink, glowA: 0.5 * a, a: a * dl, r: 22 });
          E.txt(c, 'k', 190, 300, { size: 64, w: 800, al: 'center', col: C.pink, a: a * dl, glow: 14 });
          E.txt(c, 'nonce', 280, 282, { size: 20, w: 800, col: C.pink, ls: 2, a: a * dl });
          E.txt(c, 'secret, once', 280, 318, { size: 18, w: 600, col: C.dim, a: a * dl });
        });
        ['3f9a…71c2', 'b04e…9d15', '6c27…e830'].forEach((k, i) => {
          const p = clamp((t - S.w(1, 'fresh random') - i * 0.4) / 0.4) * dl;
          if (p <= 0) return;
          E.panel(c, 450 + i * 460, 250, 420, 100, { tint: C.pink, a: p });
          E.txt(c, `ECDSA signature ${i + 1}`, 475 + i * 460, 300, { size: 21, w: 700, col: C.dim, a: p });
          E.chip(c, 450 + i * 460 + 320, 300, 'k = ' + k, { col: C.pink, size: 18, mono: true, a: p });
        });
        E.txt(c, 'fresh and random each time: only as good as the random generator', 1100, 400, { size: 22, w: 600, al: 'center', col: C.pink, a: S.pw(1, 'every time', 0.5) * dl });
      }
      // beat 2: the same k twice -> same r
      const p2 = S.p(2, 0.6);
      if (p2 > 0) {
        const pr = S.pw(2, 'is identical', 0.5);
        [['message 1', '91d0c4…'], ['message 2', '0c4e7b…']].forEach((m, i) => {
          const y = 450 + i * 90;
          E.panel(c, 110, y, 1000, 76, { tint: C.pink, a: p2 * dl });
          E.txt(c, m[0], 140, y + 38, { size: 24, w: 700, a: p2 * dl });
          E.rich(c, [['r = ', C.ink, 600], ['3a7f09c2…', C.gold, 800], ['   s = ' + m[1], C.ink, 600]], 340, y + 38, { size: 24, a: p2 * dl });
          E.chip(c, 1000, y + 38, 'same r', { col: C.gold, size: 20, a: pr * dl, glow: true });
        });
        E.txt(c, 'r comes from k alone: a repeated r is public proof that k repeated', 610, 650, { size: 20, w: 600, al: 'center', col: C.dim, a: S.pw(2, 'from k alone', 0.5) * dl });
      }
      // beat 3: two equations, two unknowns
      const p3 = S.p(3, 0.6);
      if (p3 > 0) {
        E.panel(c, 1160, 450, 650, 300, { tint: C.red, glow: C.red, glowA: 0.4 * p3, a: p3 });
        E.txt(c, 'THE ATTACKER', 1190, 486, { size: 18, w: 800, col: C.red, ls: 3, a: p3 });
        E.txt(c, '2 equations (one per signature)', 1190, 540, { size: 24, w: 700, a: S.pw(3, 'two equations', 0.4) });
        E.rich(c, [['2 unknowns: ', C.ink, 700], ['k', C.pink, 800], [' and ', C.ink, 600], ['the private key', C.red, 800]], 1190, 590, { size: 24, a: S.pw(3, 'two unknowns', 0.4) });
        E.txt(c, 'school algebra solves both', 1190, 640, { size: 22, w: 600, col: C.dim, a: S.pw(3, 'Solving them', 0.4) });
        const pd = S.pw(3, 'gives the key', 0.6, 0, back);
        pop(c, 1485, 705, pd, (a) => E.chip(c, 1485, 705, 'private key recovered', { col: C.red, size: 24, a, glow: true }));
      }
    },
  };

  // ================================================================ IT REALLY HAPPENED
  SC.console = {
    head: 'It really {happened}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const dTop = 1 - 0.45 * S.p(2, 0.6);
      E.panel(c, 110, 220, 820, 400, { tint: C.pink, a: a0 * dTop });
      E.emoji(c, '🎮', 180, 280, 56, a0 * dTop);
      E.txt(c, 'PLAYSTATION 3', 230, 268, { size: 18, w: 800, col: C.pink, ls: 3, a: a0 * dTop });
      E.txt(c, 'software signed with ECDSA', 230, 300, { size: 22, w: 600, col: C.dim, a: a0 * dTop });
      for (let i = 0; i < 3; i++) {
        const p = clamp((t - S.w(0, 'signed its software') - i * 0.5) / 0.4);
        const y = 370 + i * 54;
        E.txt(c, `update ${i + 1}:  r = 3a7f09c2…  s = ${['91d0', '0c4e', 'e7b3'][i]}…`, 150, y, { size: 22, w: 600, mono: true, a: p * dTop });
        E.chip(c, 820, y, 'same r', { col: C.gold, size: 16, a: S.pw(0, 'same k', 0.4) * dTop });
      }
      const pk = S.pw(1, 'computed the signing key', 0.6, 0, back);
      pop(c, 520, 570, pk, (a) => {
        E.chip(c, 380, 570, 'private key computed', { col: C.red, size: 22, a: a * dTop, glow: true });
        E.chip(c, 710, 570, 'sign any code', { col: C.red, size: 22, a: a * dTop });
      });
      const p1 = S.pw(1, 'Bitcoin wallets', 0.6);
      if (p1 > 0) {
        E.panel(c, 990, 220, 820, 400, { tint: C.gold, a: p1 * dTop });
        E.emoji(c, '💰', 1060, 280, 52, p1 * dTop);
        E.txt(c, 'BITCOIN WALLETS', 1110, 268, { size: 18, w: 800, col: C.gold, ls: 3, a: p1 * dTop });
        E.txt(c, 'signatures are ECDSA too', 1110, 300, { size: 22, w: 600, col: C.dim, a: p1 * dTop });
        const chain = [['weak random generator', C.cyan], ['a k repeats', C.gold], ['key leaks', C.red], ['coins stolen', C.red]];
        chain.forEach((s, i) => {
          const p = clamp((t - S.w(1, 'Bitcoin wallets') - 0.3 - i * 0.35) / 0.4);
          const y = 380 + i * 58;
          E.chip(c, 1400, y, s[0], { col: s[1], size: 22, a: p * dTop });
          if (i > 0) E.arrow(c, [[1400, y - 40], [1400, y - 20]], p, { col: C.gold, lw: 2, a: dTop });
        });
      }
      const p2 = S.p(2, 0.6);
      if (p2 > 0) {
        E.panel(c, 110, 650, 1700, 200, { tint: C.mint, glow: C.mint, glowA: 0.4 * p2, a: p2 });
        E.txt(c, 'ONE FIX: DETERMINISTIC ECDSA', 140, 686, { size: 18, w: 800, col: C.mint, ls: 3, a: p2 });
        E.rich(c, [['RFC 6979:  ', C.mint, 800], ['k = HMAC-based generator(private key, hash of the message)', C.ink, 600]], 140, 745, { size: 28, a: S.pw(2, 'R F C 6979', 0.5) });
        E.txt(c, 'no random generator at signing time, and k still differs for every different message', 140, 805, { size: 22, w: 600, col: C.dim, a: S.pw(2, 'message hash', 0.5) });
      }
    },
  };

  // ================================================================ Ed25519 DERIVES ITS NONCE
  SC.ed25519 = {
    head: 'Ed25519 {derives} its nonce',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const dl = 1 - 0.35 * S.p(2, 0.5);
      // the derivation chain
      E.panel(c, 110, 220, 1700, 260, { tint: C.mint, a: a0 * dl });
      E.txt(c, 'HOW Ed25519 GETS ITS NONCE (RFC 8032)', 140, 256, { size: 18, w: 800, col: C.mint, ls: 3, a: a0 * dl });
      const pp = S.pw(0, 'secret prefix', 0.6);
      E.node(c, 140, 290, 240, 80, 'private key', { col: C.gold, a: a0 * dl });
      E.arrow(c, [[382, 330], [440, 330]], pp, { col: C.mint, lw: 2.5, a: dl });
      E.node(c, 450, 290, 200, 80, 'SHA-512', { col: C.cyan, mono: true, a: pp * dl });
      E.arrow(c, [[652, 330], [720, 330]], pp, { col: C.mint, lw: 2.5, a: dl });
      E.node(c, 730, 290, 250, 80, 'secret prefix', { col: C.pink, a: pp * dl, hot: 0.3 });
      const pm = S.pw(0, 'together with the message', 0.6);
      E.txt(c, '+', 1010, 330, { size: 40, w: 800, al: 'center', col: C.mint, a: pm * dl });
      E.node(c, 1040, 290, 200, 80, 'message', { col: C.ink, a: pm * dl });
      E.arrow(c, [[1242, 330], [1300, 330]], pm, { col: C.mint, lw: 2.5, a: dl });
      E.node(c, 1310, 290, 180, 80, 'SHA-512', { col: C.cyan, mono: true, a: pm * dl });
      const pn = S.pw(0, 'That hash is the nonce', 0.6, 0, back);
      E.arrow(c, [[1492, 330], [1550, 330]], pn, { col: C.mint, lw: 2.5, a: dl });
      pop(c, 1660, 330, pn, (a) => E.node(c, 1560, 290, 210, 80, 'nonce', { col: C.mint, a: a * dl, hot: 0.5 }));
      E.txt(c, 'derived, not random: computed fresh from the secret prefix and this message', 960, 430, { size: 22, w: 600, al: 'center', col: C.dim, a: pn * dl });
      // beat 1: same message, same nonce
      const p1 = S.p(1, 0.6);
      if (p1 > 0) {
        E.panel(c, 110, 510, 1000, 260, { tint: C.mint, a: p1 * dl });
        const ms = [['"pay Bob 10"', 'nonce 1', C.cyan], ['"pay Bob 90"', 'nonce 2', C.violet], ['"pay Bob 10"', 'nonce 1', C.cyan]];
        ms.forEach((m, i) => {
          const p = clamp((t - S.b(1) - i * 0.5) / 0.4) * dl;
          const y = 560 + i * 72;
          E.txt(c, m[0], 140, y, { size: 26, w: 700, mono: true, col: m[2], a: p });
          E.arrow(c, [[500, y], [640, y]], p, { col: m[2], lw: 2.5 });
          E.chip(c, 760, y, m[1], { col: m[2], size: 24, a: p });
          if (i === 2) E.txt(c, 'same again', 1010, y, { size: 20, w: 700, al: 'center', col: C.cyan, a: p });
        });
        const pl = S.pw(1, 'Nobody without the prefix', 0.6);
        E.panel(c, 1150, 510, 660, 260, { tint: C.pink, a: pl * dl });
        E.emoji(c, '🔒', 1220, 600, 52, pl * dl);
        E.para(c, 'without the secret prefix, nobody can predict the nonce', 1280, 585, 500, { size: 24, w: 700, a: pl * dl, lh: 1.3 });
        E.chip(c, 1480, 715, 'no random generator to get wrong', { col: C.mint, size: 22, a: S.pw(1, 'no random generator', 0.5) * dl, glow: true });
      }
      lesson(c, 110, 800, 1700, 'NEW CODE', 'prefer Ed25519; ECDSA P-256 or RSA-PSS when a standard or partner requires it', C.mint, S.p(2, 0.6), 25);
    },
  };

  // ================================================================ SIGNING THE KEY EXCHANGE (toy DH: p = 23, g = 5)
  SC.ake = {
    head: 'Signing the {key exchange}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const XC = 330, XS = 1590;
      E.node(c, XC - 160, 220, 320, 90, 'Client', { col: C.blue, icon: '💻', a: a0 });
      E.node(c, XS - 160, 220, 320, 90, 'Server', { col: C.blue, icon: '🖥️', a: a0 });
      E.chip(c, XC, 340, 'trusts: server public key', { col: C.mint, size: 18, a: S.pw(0, 'already trusts', 0.5) });
      E.chip(c, XS, 340, 'long-term signing key', { col: C.gold, size: 18, a: S.pw(0, 'long-term public key', 0.5) });
      // lifelines
      c.save(); c.globalAlpha = 0.35 * a0; c.strokeStyle = C.dim; c.setLineDash([6, 8]); c.lineWidth = 2;
      c.beginPath(); c.moveTo(XC, 365); c.lineTo(XC, 560); c.moveTo(XS, 365); c.lineTo(XS, 560); c.stroke(); c.restore();
      const swap = S.p(4, 0.5);
      // beat 1: A then B
      const pa = S.pw(1, 'sends A', 0.8, 0, ease.inOut);
      E.arrow(c, [[XC + 10, 400], [XS - 10, 400]], pa, { col: C.blue, lw: 3 });
      E.chip(c, 960, 400, 'A = 5^6 mod 23 = 8', { col: C.blue, size: 22, mono: true, a: pa });
      E.txt(c, 'secret 15 (fresh)', XS - 20, 452, { size: 18, w: 600, al: 'right', col: C.dim, a: S.pw(1, 'fresh secret', 0.5) });
      const pb = S.pw(1, 'replies B', 0.8, 0, ease.inOut);
      E.arrow(c, [[XS - 10, 490], [XC + 10, 490]], pb, { col: C.blue, lw: 3 });
      E.chip(c, 960, 490, 'B = 5^15 mod 23 = 19', { col: C.blue, size: 22, mono: true, a: pb * (1 - 0.7 * swap) });
      // beat 2: the signature
      const ps = S.p(2, 0.8, 0, ease.inOut);
      if (ps > 0) {
        E.txt(c, 'sig = Sign(server key, 8 || 19)', XS + 220, 545, { size: 21, w: 700, mono: true, al: 'right', col: C.gold, a: ps });
        E.arrow(c, [[XS - 10, 580], [XC + 10, 580]], ps, { col: C.gold, lw: 3 });
        E.chip(c, 960, 580, '+ signature', { col: C.gold, size: 22, a: ps * (1 - 0.7 * swap) });
      }
      // beat 3: client verifies, both compute 2
      const pv = S.p(3, 0.6);
      if (pv > 0 && swap < 1) {
        const a = pv * (1 - swap);
        E.panel(c, 110, 620, 620, 160, { tint: C.mint, a });
        E.txt(c, 'Verify(trusted key, 8 || 19, sig)', 140, 660, { size: 21, w: 700, mono: true, a });
        E.check(c, 160, 710, 26, C.mint, S.pw(3, 'Valid', 0.4), a);
        E.txt(c, 'B really came from the server', 195, 710, { size: 22, w: 700, col: C.mint, a: S.pw(3, 'Valid', 0.4) * (1 - swap) });
        const pk = S.pw(3, 'Both compute', 0.5);
        E.txt(c, 'key = 19^6 mod 23 = 2', 140, 755, { size: 21, w: 700, mono: true, col: C.blue, a: pk * (1 - swap) });
        E.panel(c, 1190, 620, 620, 160, { tint: C.blue, a: pk * (1 - swap) });
        E.txt(c, 'key = 8^15 mod 23 = 2', 1220, 700, { size: 21, w: 700, mono: true, col: C.blue, a: pk * (1 - swap) });
      }
      // beat 4: Mallory swaps B
      if (swap > 0) {
        const pm = swap * (1 - 0.5 * S.p(5, 0.5));
        E.panel(c, 700, 610, 520, 170, { tint: C.red, glow: C.red, glowA: 0.4 * swap, a: pm });
        E.emoji(c, '🕵️', 760, 660, 46, pm);
        E.txt(c, 'Mallory: B = 10 instead', 800, 660, { size: 24, w: 800, col: C.red, a: pm });
        E.txt(c, "can't sign 8 || 10 with the server's key", 730, 712, { size: 20, w: 600, a: pm });
        E.txt(c, 'old signature covers 8 || 19 only', 730, 750, { size: 20, w: 600, col: C.dim, a: pm });
        const px = S.pw(4, 'client aborts', 0.5);
        E.cross(c, 170, 700, 30, C.red, px, pm);
        E.txt(c, 'signature invalid: abort', 215, 700, { size: 26, w: 800, col: C.red, a: px * pm });
      }
      // beat 5: takeaways
      const p5 = S.p(5, 0.6);
      if (p5 > 0) {
        E.chip(c, 560, 840, 'A signed too: bound to this session', { col: C.gold, size: 22, a: S.pw(5, 'ties the signature', 0.5) });
        E.chip(c, 1360, 840, 'ephemeral DH keys: forward secrecy (Lecture 11)', { col: C.mint, size: 22, a: S.pw(5, 'forward secrecy', 0.5) });
      }
    },
  };

  // ================================================================ SIGN THE EXACT BYTES
  SC.exact = {
    head: 'Verify the {exact bytes}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const dTop = 1 - 0.45 * S.p(2, 0.6);
      E.panel(c, 110, 220, 700, 160, { tint: C.blue, a: a0 * dTop });
      E.txt(c, 'THE SIGNED BYTES', 140, 256, { size: 18, w: 800, col: C.blue, ls: 3, a: a0 * dTop });
      E.txt(c, '{"to":"bob","amount":10}', 140, 320, { size: 28, w: 700, mono: true, a: a0 * dTop });
      const pr = S.pw(0, 'writes it out again', 0.8);
      E.arrow(c, [[820, 300], [990, 300]], pr, { col: C.blue, lw: 2.5, a: dTop });
      E.txt(c, 'parse + re-serialise', 905, 270, { size: 17, w: 600, al: 'center', col: C.dim, a: pr * dTop });
      E.panel(c, 1000, 220, 810, 160, { tint: C.red, a: pr * dTop });
      E.txt(c, 'WHAT THE VERIFIER CHECKS', 1030, 256, { size: 18, w: 800, col: C.red, ls: 3, a: pr * dTop });
      E.txt(c, '{"amount":10,"to":"bob"}', 1030, 320, { size: 28, w: 700, mono: true, col: C.red, a: S.pw(0, 'reorder the keys', 0.5) * dTop });
      const pf = S.pw(1, 'genuine message fails', 0.5);
      E.cross(c, 1100, 410, 24, C.red, pf, dTop);
      E.txt(c, 'same meaning, different bytes: the genuine signature fails', 1135, 410, { size: 22, w: 700, col: C.red, a: pf * dTop });
      // beat 2: XML signature wrapping
      const p2 = S.p(2, 0.6);
      if (p2 > 0) {
        E.panel(c, 110, 450, 1700, 320, { tint: C.orange, a: p2 });
        E.txt(c, 'XML SIGNATURE WRAPPING', 140, 486, { size: 18, w: 800, col: C.orange, ls: 3, a: p2 });
        const lines = [
          ['<Response>', C.dim, 0, 1],
          ['  <Assertion>  user = admin          (injected, unsigned)', C.red, 1, 1],
          ['  <Extensions>', C.dim, 2, 0.6],
          ['    <Assertion ID="a1">  user = alice   (signed)', C.mint, 3, 0.6],
          ['  <Signature ref="#a1"/>', C.gold, 4, 0.6],
        ];
        lines.forEach((l) => {
          const p = clamp((t - S.b(2) - 0.2 - l[2] * 0.3) / 0.4);
          E.txt(c, l[0], 140, 540 + l[2] * 44, { size: 22, w: 600, mono: true, col: l[1], a: p });
        });
        const pc = S.pw(2, 'covers one element', 0.5);
        E.chip(c, 1500, 676, 'signature checks a1: valid', { col: C.mint, size: 20, a: pc });
        const pa = S.pw(2, 'the app reads', 0.5);
        E.chip(c, 1500, 584, 'app reads the first Assertion', { col: C.red, size: 20, a: pa, glow: true });
      }
      lesson(c, 110, 800, 1700, 'RULE', 'verify the raw bytes, parse those same bytes, use only what was signed', C.blue, S.pw(3, 'Verify the raw bytes', 0.6), 25);
    },
  };

  // ================================================================ JWT PITFALLS
  function tokenLine(c, parts, x, y, size, a, cols) {
    let xx = x;
    parts.forEach((p, i) => {
      if (i > 0) xx += E.txt(c, '.', xx, y, { size, w: 800, mono: true, col: C.ink, a });
      xx += E.txt(c, p, xx, y, { size, w: 600, mono: true, col: cols[i], a: a * (p ? 1 : 0) });
    });
    return xx;
  }
  SC.jwt = {
    head: '{JWT} pitfalls',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      E.panel(c, 90, 220, 1740, 130, { tint: C.blue, a: a0 });
      const sigPart = 'Nf3kQ9…xY2w';
      const cols = [C.pink, C.violet, C.cyan];
      tokenLine(c, [JWT_H, JWT_P, sigPart], 120, 270, 24, a0, cols);
      const wH = E.measure(c, JWT_H, 24, 600, true), wD = E.measure(c, '.', 24, 800, true), wP = E.measure(c, JWT_P, 24, 600, true), wS = E.measure(c, sigPart, 24, 600, true);
      const xP = 120 + wH + wD, xS = xP + wP + wD;
      [['header', 120 + wH / 2, C.pink], ['payload', xP + wP / 2, C.violet], ['signature', xS + wS / 2, C.cyan]].forEach((l) => E.chip(c, l[1], 322, l[0], { col: l[2], size: 18, a: S.pw(0, 'three base64', 0.4) }));
      const pb = S.pw(0, 'header and payload as sent', 0.5);
      c.save(); c.globalAlpha = pb; c.strokeStyle = C.cyan; c.lineWidth = 3;
      c.beginPath(); c.moveTo(120, 290); c.lineTo(120, 298); c.lineTo(xS - wD, 298); c.lineTo(xS - wD, 290); c.stroke(); c.restore();
      E.txt(c, 'signed bytes: header.payload', 740, 322, { size: 18, w: 700, al: 'center', col: C.cyan, a: pb });
      // beat 1: decoded, readable; header written by the sender
      const p1 = S.p(1, 0.6);
      const d1 = 1 - 0.4 * S.p(3, 0.5);
      if (p1 > 0) {
        E.codeCard(c, ['{ "alg": "RS256" }'], 110, 380, 520, { a: p1 * d1, size: 22, title: 'header (decoded)', col: C.pink, hl: { 0: C.pink }, hlW: 480 });
        E.codeCard(c, ['{ "sub": "bob", "admin": false, … }'], 670, 380, 620, { a: p1 * d1, size: 22, title: 'payload (decoded)', col: C.violet });
        E.emoji(c, '👀', 1340, 430, 40, S.pw(1, 'anyone can read', 0.5) * d1);
        E.para(c, 'only encoded: anyone can read it', 1380, 420, 420, { size: 22, w: 600, col: C.gold, a: S.pw(1, 'anyone can read', 0.5) * d1, lh: 1.3 });
        E.txt(c, '"alg" is chosen by whoever sent the token', 370, 530, { size: 20, w: 700, al: 'center', col: C.red, a: S.pw(1, 'written by the sender', 0.5) * d1 });
      }
      // beat 2: two attacks
      const pn = S.pw(2, 'alg none', 0.5);
      if (pn > 0) {
        E.panel(c, 110, 570, 820, 160, { tint: C.red, a: pn * d1 });
        E.txt(c, 'alg: none', 140, 610, { size: 26, w: 800, mono: true, col: C.red, a: pn * d1 });
        E.txt(c, 'empty signature, "admin": true', 140, 660, { size: 22, w: 600, a: pn * d1 });
        E.txt(c, 'a naive library skips the check', 140, 700, { size: 20, w: 600, col: C.dim, a: pn * d1 });
      }
      const ph = S.pw(2, 'H S two fifty-six', 0.5);
      if (ph > 0) {
        E.panel(c, 990, 570, 820, 160, { tint: C.red, a: ph * d1 });
        E.txt(c, 'alg: HS256', 1020, 610, { size: 26, w: 800, mono: true, col: C.red, a: ph * d1 });
        E.txt(c, 'HMAC keyed with the RSA public key bytes', 1020, 660, { size: 22, w: 600, a: ph * d1 });
        E.txt(c, 'anyone can download that "secret"', 1020, 700, { size: 20, w: 600, col: C.dim, a: S.pw(2, 'as the secret', 0.5) * d1 });
      }
      // beat 3: the fix
      const steps = [['pins the algorithm', '1  pin alg + key'], ['verifies first', '2  verify first'], ['checks expiry', '3  then exp, iss, aud']];
      steps.forEach((s, i) => {
        const p = S.pw(3, s[0], 0.5, 0, back);
        pop(c, 400 + i * 560, 820, p, (a) => E.chip(c, 400 + i * 560, 820, s[1], { col: C.mint, size: 26, a, glow: true }));
      });
    },
  };

  // ================================================================ WHERE YOU'LL MEET IT
  SC.meet = {
    head: "Where you'll {meet it}",
    draw(c, S) {
      const t = S.t;
      const tiles = [
        [0, 'J W Ts', '🎫', 'Sign-in tokens', ['JWT / JWS access tokens', 'OpenID Connect ID tokens', 'SAML: signed XML assertions'], C.violet],
        [1, 'Code and package', '📦', 'Code & packages', ['app stores, OS updates', 'Maven Central artifacts', 'git commit -S'], C.orange],
      ];
      tiles.forEach((tl, i) => {
        const p = S.pw(tl[0], tl[1], 0.6, 0, back);
        if (p <= 0) return;
        const x = 400 + i * 600, y = 240;
        const bob = Math.sin(t * 1.6 + i) * 4;
        pop(c, x + 260, y + 300, p, (a) => {
          E.panel(c, x, y + bob, 520, 560, { tint: tl[5], glow: tl[5], glowA: 0.35 * a, a, r: 22 });
          E.emoji(c, tl[2], x + 260, y + 90 + bob, 76, a);
          E.txt(c, tl[3], x + 260, y + 190 + bob, { size: 30, w: 800, al: 'center', col: tl[5], a });
          tl[4].forEach((l, j) => E.para(c, l, x + 40, y + 270 + j * 90 + bob, 440, { size: 24, w: 600, a: a * clamp((t - S.w(tl[0], tl[1]) - 0.3 - j * 0.25) / 0.4), lh: 1.25 }));
        });
      });
    },
  };

  // ================================================================ RECAP
  SC.recap = {
    head: 'Recap',
    draw(c, S) {
      const items = [
        [0, 'Private key signs', 'SIGN', 'private key signs, public key verifies: anyone checks, only the holder signs', C.cyan],
        [1, 'pad with P S S', 'SCHEMES', 'RSA with PSS; prefer Ed25519 (derived nonce); never reuse an ECDSA nonce', C.pink],
        [2, 'Sign the key exchange', 'PROTOCOLS', 'sign the key exchange, verify the exact bytes, pin the JWT algorithm', C.blue],
      ];
      items.forEach((it, i) => {
        const p = S.pw(it[0], it[1], 0.6);
        if (p <= 0) return;
        const y = 250 + i * 150;
        E.panel(c, 110 + (1 - ease.out(p)) * 50, y, 1700, 116, { tint: it[4], glow: it[4], glowA: 0.4 * p, a: p, r: 30 });
        E.txt(c, it[2], 150, y + 58, { size: 24, w: 800, col: it[4], ls: 3, a: p });
        E.txt(c, it[3], 370, y + 58, { size: 28, w: 700, a: p });
      });
      const pe = S.pw(2, "That's digital signatures", 0.8);
      E.txt(c, 'Digital Signatures', E.W / 2, 770, { size: 56, w: 800, al: 'center', grad: [C.cyan, C.mint, C.gold], a: pe, glow: 20 });
      E.txt(c, 'Cryptography for Programmers  ·  Lecture 14  ·  Digital Signatures', E.W / 2, 860, { size: 24, w: 600, al: 'center', col: C.dim, a: pe, ls: 2 });
    },
  };
})();
