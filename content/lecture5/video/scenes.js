/* Lecture 5 video scenes (MACs). Registered with LV.def(5); see tools/video/README.md.
   Each scene: draw(c, S, E). S = scene clock (see engine.js sceneCtx). Every frame is a pure function of S.t. */
(function () {
  'use strict';
  const SC = window.LV.def(5);
  const E = window.ENGINE;
  const { C, clamp, lerp, ease, rnd, rgba, mixc } = E;
  const PAL = [C.cyan, C.pink, C.orange, C.violet, C.mint, C.gold];
  const back = (x) => (x <= 0 ? 0 : ease.back(x)); // ease.back(0) is not exactly 0
  const HEX = '0123456789abcdef';
  // Real HMAC-SHA256 tags (key "demo-key"), computed with javax.crypto.Mac on JDK 21
  const TAG10 = '9523109f1c1db9ae35f81585dd789c69e51e328158ec5dec602c89e762c3fa72'; // "pay Bob 10"
  const TAG90 = '5616b4ee2df06d009b73b3e081a51ea0f52ac92053f5fa4e98c796faa38e97a3'; // "pay Bob 90"
  const SHA_BOB = 'ebdb34046cc8e82d6e7d2922e5a22ce1cec2987320b5cc32f07b628e9fc67a4d'; // SHA-256("pay Bob 10")
  const SHA_EVE = '45bc4722835477dfd4958438711c6e05c143584b549d23e7d7cf29e0e281b4cf'; // SHA-256("pay Eve 1000")
  const short = (h) => h.slice(0, 8) + '…' + h.slice(-4);

  // A message card: a small glass panel with a label and a mono line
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
    const n = str.length;
    let out = '';
    for (let i = 0; i < n; i++) {
      if (t >= t0 + (dur * i) / n) out += str[i];
      else out += HEX[Math.floor(rnd(Math.floor(t * 18) + i * 7, seed) * 16)];
    }
    return out;
  }

  // ================================================================ TITLE
  SC.title = {
    noHeader: true,
    draw(c, S) {
      const t = S.t;
      const pk = S.at(0.1, 0.8);
      E.txt(c, 'CRYPTOGRAPHY FOR PROGRAMMERS  ·  LECTURE 5', E.W / 2, 230 - (1 - pk) * 10, { size: 24, w: 700, al: 'center', col: C.cyan, ls: 6, a: pk });
      const pt = back(S.at(0.3, 0.9));
      c.save(); c.translate(E.W / 2, 360); c.scale(0.85 + 0.15 * pt, 0.85 + 0.15 * pt);
      E.txt(c, 'MACs', 0, 0, { size: 132, w: 800, al: 'center', grad: [C.cyan, C.gold, C.orange], a: clamp(pt), glow: 26, glowCol: rgba(C.gold, 0.5) });
      c.restore();
      const ps = S.at(1.2, 0.9);
      E.txt(c, "message authentication codes: proving a message wasn't changed", E.W / 2, 465 + (1 - ps) * 10, { size: 36, w: 500, al: 'center', col: C.dim, a: ps, ls: 1 });
      const ul = S.at(1.0, 1.2, ease.inOut);
      c.save();
      const g = c.createLinearGradient(E.W / 2 - 440, 0, E.W / 2 + 440, 0);
      g.addColorStop(0, rgba(C.cyan, 0)); g.addColorStop(0.5, rgba(C.gold, 0.9)); g.addColorStop(1, rgba(C.orange, 0));
      c.fillStyle = g; c.fillRect(E.W / 2 - 440 * ul, 420, 880 * ul, 3);
      c.restore();
      // beat 0: a message drifting, with a question mark: was it changed?
      const pm = S.p(0, 0.8, 1.6);
      const bob = Math.sin(t * 2) * 6;
      msg(c, 560, 600 + bob, 420, 'MESSAGE', 'pay Bob 10', C.cyan, pm);
      const pq = S.pw(0, 'changed it', 0.5, 0, back);
      E.txt(c, '?', 1040, 650 + bob, { size: 90, w: 800, al: 'center', col: C.pink, a: clamp(pq) * (1 - S.p(1, 0.5)), glow: 18 });
      // beat 1: a tag snaps on, with a check
      const pa = S.pw(1, 'message authentication code', 0.6, 0, back);
      if (pa > 0) {
        c.save(); c.translate(1220, 648 + bob); c.scale(0.7 + 0.3 * pa, 0.7 + 0.3 * pa);
        E.chip(c, 0, 0, 'tag ' + short(TAG10), { col: C.gold, size: 26, mono: true, a: clamp(pa) });
        c.restore();
        E.arrow(c, [[985, 648 + bob], [1050, 648 + bob]], clamp(pa), { col: C.gold, lw: 3, head: 0 });
        E.check(c, 1440, 648 + bob, 46, C.mint, S.pw(1, 'a MAC', 0.5), 1);
        E.txt(c, 'MAC', 1220, 720 + bob, { size: 24, w: 800, al: 'center', col: C.gold, ls: 4, a: S.pw(1, 'a MAC', 0.5) });
      }
    },
  };

  // ================================================================ TAMPER
  SC.tamper = {
    head: 'Mallory {edits} the message',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const y = 330;
      E.node(c, 110, y - 70, 280, 140, 'shop server', { col: C.cyan, icon: '🛒', a: a0 });
      E.node(c, 1530, y - 70, 280, 140, 'payment service', { col: C.cyan, icon: '🏦', a: a0 });
      E.arrow(c, [[400, y], [1520, y]], a0, { col: rgba(C.cyan, 0.5), lw: 2, dash: [10, 8], dashOff: -t * 30 });
      // Mallory sits below the wire
      const pM = S.pw(1, 'Mallory', 0.6, 0, back);
      if (pM > 0) {
        E.panel(c, 820, y + 110, 280, 150, { tint: C.red, glow: C.red, glowA: 0.4, a: clamp(pM), r: 20 });
        E.emoji(c, '🕵️', 890, y + 185, 64, clamp(pM));
        E.txt(c, 'MALLORY', 940, y + 160, { size: 18, w: 800, col: C.red, ls: 3, a: clamp(pM) });
        E.txt(c, 'active attacker', 940, y + 200, { size: 20, w: 600, col: C.dim, a: clamp(pM) });
        E.arrow(c, [[960, y + 104], [960, y + 40]], clamp(pM), { col: C.red, lw: 2.5, dash: [6, 6], dashOff: -t * 30 });
      }
      // the packet travels; at the middle it is changed
      const tr = ease.inOut(clamp((t - S.b(0) - 0.3) / 1.6)) * 0.5 + 0.5 * ease.inOut(clamp((t - S.w(1, 'changes it') - 0.4) / 1.6));
      const px = lerp(420, 1220, tr);
      const changed = S.pw(1, 'changes it', 0.4);
      const text = changed > 0.5 ? 'pay Eve 1000' : 'pay Bob 10';
      const col = changed > 0.5 ? C.red : C.cyan;
      if (S.p(0, 0.4) > 0) msg(c, px, y - 170, 300, 'MESSAGE', text, col, S.p(0, 0.4), { size: 26, tc: changed > 0.5 ? C.red : C.ink, glow: changed > 0.5 ? 0.5 : 0 });
      // beat 2: a SHA-256 hash attached; Mallory recomputes it
      const p2 = S.p(2, 0.6);
      if (p2 > 0) {
        const pr = S.pw(2, 'no key', 0.6);
        E.panel(c, 110, 640, 1700, 220, { tint: C.cyan, a: p2 });
        E.txt(c, 'ATTACH A HASH?', 140, 676, { size: 18, w: 800, col: C.cyan, ls: 3, a: p2 });
        E.txt(c, 'sent:', 140, 730, { size: 24, w: 600, col: C.dim, a: p2 });
        E.txt(c, 'pay Bob 10   SHA-256 = ' + short(SHA_BOB), 260, 730, { size: 26, w: 700, mono: true, a: p2 * (1 - 0.5 * pr) });
        E.txt(c, 'arrives:', 140, 800, { size: 24, w: 600, col: C.dim, a: pr });
        E.txt(c, 'pay Eve 1000 SHA-256 = ' + scramble(SHA_EVE.slice(0, 8), t, S.w(2, 'no key'), 0.8, 5) + '…' + SHA_EVE.slice(-4), 260, 800, { size: 26, w: 700, mono: true, col: C.red, a: pr });
        const pc = S.pw(2, 'no key', 0.5, 1.0);
        E.check(c, 1250, 800, 34, C.mint, pc, 1);
        E.txt(c, 'hash matches: change not detected', 1290, 800, { size: 22, w: 700, col: C.red, a: pc });
        E.chip(c, 1590, 730, 'no key: anyone can hash', { col: C.gold, size: 20, a: S.pw(2, 'no key', 0.5) });
      }
    },
  };

  // ================================================================ MAC IDEA
  SC.macidea = {
    head: 'Add a {secret key}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const dimTop = 1 - 0.55 * S.p(4, 0.6);
      // sender and receiver panels
      E.panel(c, 110, 220, 560, 330, { tint: C.orange, a: a0 * dimTop });
      E.txt(c, 'SENDER', 140, 254, { size: 18, w: 800, col: C.orange, ls: 3, a: a0 * dimTop });
      E.panel(c, 1250, 220, 560, 330, { tint: C.orange, a: a0 * dimTop });
      E.txt(c, 'RECEIVER', 1280, 254, { size: 18, w: 800, col: C.orange, ls: 3, a: a0 * dimTop });
      const pk = S.pw(0, 'secret key', 0.6, 0, back);
      [[600, 254], [1740, 254]].forEach(([x, y]) => E.emoji(c, '🔑', x, y, 40 * (0.6 + 0.4 * pk), clamp(pk) * dimTop));
      E.txt(c, 'same key, shared only by these two', E.W / 2, 254, { size: 20, w: 600, al: 'center', col: C.gold, a: clamp(pk) * dimTop * (1 - S.p(1, 0.5)) });
      // beat 1: sender computes the tag
      const p1 = S.p(1, 0.6);
      if (p1 > 0) {
        E.txt(c, 'pay Bob 10', 150, 320, { size: 28, w: 700, mono: true, a: p1 * dimTop });
        E.arrow(c, [[300, 345], [300, 395]], p1, { col: C.orange, lw: 3, a: dimTop });
        E.arrow(c, [[600, 280], [600, 420], [470, 420]], p1, { col: C.gold, lw: 2.5, a: dimTop });
        E.node(c, 190, 395, 280, 60, 'MAC(key, msg)', { col: C.orange, a: p1 * dimTop, mono: true, size: 22, hot: 0.4 * p1 });
        const pt = S.pw(1, 'short tag', 0.5);
        E.chip(c, 330, 505, 'tag ' + short(TAG10), { col: C.gold, size: 22, mono: true, a: pt * dimTop });
        // the pair travels across
        const pf = ease.inOut(S.pw(1, 'sends both', 1.4));
        if (pf > 0 && S.p(2, 0.3) < 1) {
          const x = lerp(690, 1050, pf);
          E.txt(c, 'pay Bob 10', x, 410, { size: 22, w: 700, mono: true, a: dimTop * (1 - S.p(2, 0.3)) });
          E.chip(c, x + 80, 450, short(TAG10), { col: C.gold, size: 16, mono: true, a: dimTop * (1 - S.p(2, 0.3)) });
        }
        E.arrow(c, [[680, 470], [1240, 470]], pf, { col: rgba(C.orange, 0.6), lw: 2, dash: [10, 8], dashOff: -t * 30, a: dimTop });
      }
      // beat 2: receiver recomputes and compares
      const p2 = S.p(2, 0.6);
      if (p2 > 0) {
        E.txt(c, 'pay Bob 10', 1290, 320, { size: 28, w: 700, mono: true, a: p2 * dimTop });
        E.chip(c, 1650, 320, short(TAG10), { col: C.gold, size: 18, mono: true, a: p2 * dimTop });
        E.txt(c, 'received tag', 1650, 290, { size: 16, w: 600, al: 'center', col: C.dim, a: p2 * dimTop });
        E.node(c, 1290, 395, 280, 60, 'MAC(key, msg)', { col: C.orange, a: p2 * dimTop, mono: true, size: 22 });
        const pr = S.pw(2, 'recomputes', 0.5, 0.4);
        E.chip(c, 1430, 505, short(TAG10), { col: C.gold, size: 18, mono: true, a: pr * dimTop });
        const pc = S.pw(2, 'compares', 0.5);
        E.txt(c, '=', 1600, 505, { size: 36, w: 800, al: 'center', col: C.mint, a: pc * dimTop });
        E.chip(c, 1700, 505, short(TAG10), { col: C.gold, size: 18, mono: true, a: pc * dimTop, hollow: true });
        E.check(c, 1640, 420, 40, C.mint, pc, dimTop);
      }
      // beat 3: Mallory flips a bit
      const p3 = S.p(3, 0.6);
      if (p3 > 0) {
        const a3 = p3 * dimTop;
        E.panel(c, 110, 600, 1700, 150, { tint: C.red, glow: C.red, glowA: 0.3 * p3, a: a3 });
        E.emoji(c, '🕵️', 170, 675, 54, a3);
        E.txt(c, 'Mallory sends', 220, 640, { size: 18, w: 700, col: C.red, ls: 2, a: a3 });
        E.txt(c, 'pay Bob 90  +  old tag ' + short(TAG10), 220, 690, { size: 24, w: 700, mono: true, a: a3 });
        const pm = S.pw(3, "don't match", 0.5);
        E.txt(c, 'receiver computes  ' + short(TAG90), 1000, 640, { size: 22, w: 600, mono: true, col: C.dim, a: pm * dimTop });
        E.txt(c, '≠ ' + short(TAG10), 1000, 690, { size: 24, w: 700, mono: true, col: C.red, a: pm * dimTop });
        E.cross(c, 1580, 668, 40, C.red, pm, dimTop);
        E.txt(c, 'rejected', 1620, 668, { size: 26, w: 800, col: C.red, a: pm * dimTop });
        E.txt(c, 'no key → no new tag', 1000, 730, { size: 20, w: 600, col: C.gold, a: S.pw(3, 'Without the key', 0.5) * dimTop });
      }
      // beat 4: what a MAC gives
      const goals = [['integrity', true, 'integrity'], ['authenticity', true, 'authenticity'], ['confidentiality', false, "doesn't hide"]];
      goals.forEach((g, i) => {
        const p = back(clamp((t - S.w(4, g[2]) + 0.1) / 0.5));
        if (p <= 0) return;
        const cx = 500 + i * 460, cy = 830;
        E.chip(c, cx, cy, g[0], { col: g[1] ? C.mint : C.red, size: 30, hollow: !g[1], a: clamp(p), s: 0.7 + 0.3 * p });
        if (g[1]) E.check(c, cx + 150, cy, 30, C.mint, clamp(p), 1);
        else E.cross(c, cx + 170, cy, 28, C.red, clamp(p), 1);
      });
      E.txt(c, 'the message itself is not hidden', 1420, 890, { size: 18, w: 600, al: 'center', col: C.dim, a: S.pw(4, "doesn't hide", 0.5, 0.4) });
    },
  };

  // ================================================================ NAIVE hash(key || msg)
  SC.naive = {
    head: 'SHA-256(key ‖ msg) is {not} a MAC',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      E.panel(c, 560, 215, 800, 80, { tint: C.orange, a: a0, r: 40 });
      E.rich(c, [['tag = SHA-256( ', C.ink, 700], ['key', C.gold, 800], [' ‖ ', C.dim, 600], ['msg', C.cyan, 800], [' )', C.ink, 700]], E.W / 2, 256, { size: 36, al: 'center', a: a0 });
      // beat 1: the block chain
      const p1 = S.p(1, 0.6);
      const y = 540;
      const blocks = [['key ‖ msg', C.gold], ['msg …', C.cyan], ['padding', C.dim]];
      const fx = [470, 830, 1190];
      if (p1 > 0) {
        E.node(c, 110, y - 40, 150, 80, 'IV', { col: C.faint, a: p1, mono: true });
        let prev = 260;
        blocks.forEach((b, i) => {
          const pb = clamp((t - S.b(1) - i * 0.3) / 0.5);
          E.node(c, fx[i] - 100, y - 190, 200, 64, b[0], { col: b[1], a: pb, size: 24 });
          E.arrow(c, [[fx[i], y - 124], [fx[i], y - 44]], pb, { col: b[1], lw: 2.5 });
          E.node(c, fx[i] - 50, y - 40, 100, 80, 'f', { col: C.orange, a: pb, mono: true, size: 30, hot: 0.3 * pb });
          E.arrow(c, [[prev, y], [fx[i] - 56, y]], pb, { col: C.orange, lw: 3 });
          prev = fx[i] + 50;
        });
        const pd = S.pw(1, 'final internal state', 0.6);
        E.arrow(c, [[1240, y], [1380, y]], pd, { col: C.orange, lw: 3, glow: 10 });
        E.chip(c, 1530, y, 'tag = state', { col: C.gold, size: 26, a: pd });
        E.txt(c, 'the digest IS the internal state', 1530, y + 50, { size: 19, w: 600, al: 'center', col: C.dim, a: pd });
      }
      // beat 2: Mallory continues from the state
      const p2 = S.p(2, 0.6);
      if (p2 > 0) {
        const y2 = 715;
        E.emoji(c, '🕵️', 150, y2, 56, p2);
        E.txt(c, 'Mallory knows: the tag and the length.  Key: ?', 200, y2 - 50, { size: 21, w: 600, col: C.red, a: p2 });
        E.arrow(c, [[1530, y + 22], [1530, y + 90], [1300, y + 90], [1300, y2 - 44]], S.pw(2, 'keeps hashing', 0.8), { col: C.red, lw: 3, dash: [8, 6], dashOff: -t * 30 });
        const pe = S.pw(2, 'appends', 0.6);
        E.node(c, 940, y2 - 40, 280, 80, '&amount=1000000', { col: C.red, a: pe, mono: true, size: 22 });
        E.arrow(c, [[1220, y2], [1250, y2]], pe, { col: C.red, lw: 3 });
        E.node(c, 1250, y2 - 40, 100, 80, 'f', { col: C.red, a: pe, mono: true, size: 30, hot: 0.4 * pe });
        const pv = S.pw(2, 'valid tag', 0.6);
        E.arrow(c, [[1350, y2], [1460, y2]], pv, { col: C.red, lw: 3, glow: 10 });
        E.chip(c, 1620, y2, 'valid new tag', { col: C.red, size: 26, a: pv });
        E.txt(c, 'for msg ‖ padding ‖ &amount=1000000', 1080, y2 + 62, { size: 20, w: 600, al: 'center', col: C.dim, a: pv });
      }
      // beat 3: putting the key last fails too (an offline collision search)
      const p3 = S.p(3, 0.6);
      if (p3 > 0) {
        c.save(); c.globalAlpha *= p3; c.fillStyle = C.bg0; E.rr(c, 90, 320, 1740, 470, 10); c.fill(); c.restore();
        E.panel(c, 90, 320, 1740, 470, { a: p3, r: 18, tint: C.orange, fill: rgba(C.bg0, 0.97) });
        E.rich(c, [['tag = SHA-256( ', C.ink, 700], ['msg', C.cyan, 800], [' ‖ ', C.dim, 600], ['key', C.gold, 800], [' )', C.ink, 700], ['   the key comes last', C.dim, 600]], E.W / 2, 385, { size: 30, al: 'center', a: p3 });
        const pc = S.pw(3, 'colliding messages', 0.6);
        [['message A', C.cyan, 490], ['message B', C.pink, 610]].forEach(([lab, col, y]) => {
          E.chip(c, 430, y, lab, { col, size: 24, a: p3 * pc, w: 220 });
          E.arrow(c, [[545, y], [700, y], [760, 550]], pc, { col, lw: 2.5, a: p3 });
        });
        const pst = S.pw(3, 'offline', 0.6);
        E.node(c, 770, 505, 230, 90, 'same state', { col: C.orange, a: p3 * pst, size: 24, hot: 0.4 * pst });
        E.txt(c, 'found offline: no key needed', 885, 620, { size: 20, w: 600, al: 'center', col: C.dim, a: p3 * pst });
        const pt = S.pw(3, 'fits both', 0.6);
        E.arrow(c, [[1004, 550], [1100, 550]], pt, { col: C.gold, lw: 3, a: p3 });
        E.node(c, 1104, 510, 170, 80, '+ key', { col: C.gold, a: p3 * pt, size: 24, mono: true });
        E.arrow(c, [[1278, 550], [1360, 550]], pt, { col: C.red, lw: 3, a: p3 });
        E.chip(c, 1530, 550, 'same tag: 1 tag fits both', { col: C.red, size: 24, a: p3 * pt });
        const pk = S.pw(4, 'puts the key first', 0.6, 0, back);
        E.chip(c, E.W / 2, 710, 'HMAC puts the key first: nothing to search offline · even HMAC-MD5 holds', { col: C.mint, size: 24, a: clamp(pk), s: 0.7 + 0.3 * pk });
      }
      lesson(c, 330, 810, 1260, 'LESSON', "don't build a MAC from a bare hash: use HMAC", C.orange, S.p(4, 0.7, 0, ease.out));
    },
  };

  // ================================================================ HMAC step 1: fit the key
  SC.hmackey = {
    head: 'First, fit the key to {one 64-byte block}',
    draw(c, S) {
      const t = S.t;
      const KEY = [0x64, 0x65, 0x6d, 0x6f, 0x2d, 0x6b, 0x65, 0x79]; // "demo-key"
      const hx = (v) => v.toString(16).padStart(2, '0');
      const a0 = S.at(0, 0.6);
      const gridDim = 1 - 0.6 * S.p(2, 0.6);
      E.txt(c, 'key = "demo-key"  (8 bytes)', 160, 240, { size: 26, w: 700, mono: true, col: C.gold, a: a0 * gridDim });
      E.txt(c, 'one SHA-256 block = 64 bytes', 1760, 240, { size: 22, w: 700, al: 'right', col: C.dim, a: a0 * gridDim });
      const gx = 160, gy = 280, cw = 100, ch = 50;
      const pk = S.pw(0, 'fits the key', 0.6);
      const zs = clamp((t - S.w(1, 'padded with zero bytes')) / 1.6);
      for (let i = 0; i < 64; i++) {
        const x = gx + (i % 16) * cw, y = gy + Math.floor(i / 16) * ch;
        const isKey = i < 8;
        const p = isKey ? clamp(pk * 8 - i) : clamp(zs * 56 - (i - 8));
        const col = isKey ? C.gold : C.faint;
        E.panel(c, x + 3, y + 3, cw - 6, ch - 6, { a: a0 * gridDim, r: 5, tint: p > 0 ? col : null, fill: p > 0 ? rgba(col, isKey ? 0.18 : 0.06) : rgba(C.ink, 0.03) });
        if (p > 0) E.txt(c, isKey ? hx(KEY[i]) : '00', x + cw / 2, y + ch / 2, { size: 22, w: 700, mono: true, al: 'center', col: isKey ? C.gold : C.dim, a: a0 * p * gridDim });
      }
      const pl = S.pw(1, 'hashed first', 0.6) * (1 - S.p(2, 0.5));
      E.chip(c, E.W / 2, 530, 'key longer than 64 bytes?  SHA-256 it first (32 bytes), then pad with zeros', { col: C.violet, size: 22, a: pl });
      // beat 2: two keys from one
      const rows = [['K ⊕ ipad', 0x36, C.cyan, 'inner key', '36 hex', 600], ['K ⊕ opad', 0x5c, C.pink, 'outer key', '5c hex', 720]];
      rows.forEach(([lab, pad, col, name, cue, y]) => {
        const p = S.pw(2, cue, 0.6);
        if (p <= 0) return;
        E.txt(c, lab, 160, y - 12, { size: 28, w: 800, col, a: p });
        E.txt(c, name + ' · pad byte 0x' + hx(pad), 160, y + 22, { size: 18, w: 600, col: C.dim, a: p });
        for (let i = 0; i < 12; i++) {
          const v = (i < 8 ? KEY[i] : 0) ^ pad;
          const x = 480 + i * 90;
          const pi = clamp(p * 12 - i);
          E.panel(c, x + 3, y - 24, 84, 48, { a: pi, r: 5, tint: col, fill: rgba(col, i < 8 ? 0.2 : 0.08) });
          E.txt(c, hx(v), x + 45, y, { size: 22, w: 700, mono: true, al: 'center', col: C.ink, a: pi });
        }
        E.txt(c, '… 64 bytes', 1580, y, { size: 22, w: 700, mono: true, col: col, a: p });
      });
      // beat 3: the pads differ in half their bits
      const p3 = S.p(3, 0.6, 0, back);
      E.chip(c, E.W / 2, 850, '0x36 = 0011 0110   0x5c = 0101 1100   →   4 of 8 bits differ', { col: C.gold, size: 24, mono: true, a: clamp(p3), s: 0.7 + 0.3 * p3 });
    },
  };

  // ================================================================ HMAC construction
  SC.hmac = {
    head: 'HMAC: {two nested hashes}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      E.panel(c, 360, 215, 1200, 80, { tint: C.gold, a: a0, r: 40 });
      E.rich(c, [['HMAC(K, m) = H( ', C.ink, 700], ['K ⊕ opad', C.pink, 800], [' ‖ H( ', C.ink, 700], ['K ⊕ ipad', C.cyan, 800], [' ‖ m ) )', C.ink, 700]], E.W / 2, 256, { size: 34, al: 'center', a: a0 });
      E.txt(c, 'RFC 2104', 1600, 256, { size: 20, w: 700, col: C.dim, a: a0 });
      const dimIn = 1 - 0.4 * S.p(2, 0.6) * (1 - S.p(3, 0.5));
      // beat 1: inner row
      const yi = 400;
      const p1 = S.p(1, 0.6);
      if (p1 > 0) {
        E.txt(c, 'INNER', 110, yi - 70, { size: 18, w: 800, col: C.cyan, ls: 3, a: p1 });
        E.node(c, 110, yi - 40, 260, 80, 'K ⊕ ipad', { col: C.cyan, a: p1 * dimIn, sub: '64 B: one full block' });
        E.node(c, 380, yi - 40, 300, 80, 'pay Bob 10', { col: C.ink, a: p1 * dimIn, mono: true });
        const ph = S.pw(1, 'then the message', 0.6, 0.4);
        E.arrow(c, [[690, yi], [800, yi]], ph, { col: C.cyan, lw: 3 });
        E.node(c, 810, yi - 50, 140, 100, 'H', { col: C.cyan, a: ph * dimIn, mono: true, size: 40, hot: 0.5 * ph });
        E.arrow(c, [[960, yi], [1070, yi]], ph, { col: C.cyan, lw: 3 });
        E.chip(c, 1220, yi, 'inner digest · 32 B', { col: C.cyan, size: 24, a: ph * dimIn });
        E.txt(c, 'never sent', 1220, yi + 44, { size: 19, w: 700, al: 'center', col: C.dim, a: S.pw(1, 'never sent', 0.5) * dimIn });
      }
      // beat 2: outer row
      const yo = 640;
      const p2 = S.p(2, 0.6);
      if (p2 > 0) {
        E.txt(c, 'OUTER', 110, yo - 70, { size: 18, w: 800, col: C.pink, ls: 3, a: p2 });
        E.node(c, 110, yo - 40, 260, 80, 'K ⊕ opad', { col: C.pink, a: p2, sub: '64 B' });
        const pm = ease.inOut(S.pw(2, 'then that', 1.0));
        const mx = lerp(1220, 530, pm), my = lerp(yi, yo, pm);
        E.chip(c, mx, my, 'inner digest · 32 B', { col: C.cyan, size: 24, a: p2 });
        E.txt(c, '64 + 32 = 96 bytes', 690, yo - 34, { size: 18, w: 700, al: 'center', col: C.pink, a: S.pw(2, '96 bytes', 0.5) });
        const ph = S.pw(2, 'inner digest', 0.6, 0.6);
        E.arrow(c, [[690, yo], [800, yo]], ph, { col: C.pink, lw: 3 });
        E.node(c, 810, yo - 50, 140, 100, 'H', { col: C.pink, a: ph, mono: true, size: 40, hot: 0.5 * ph });
        E.arrow(c, [[960, yo], [1070, yo]], ph, { col: C.pink, lw: 3, glow: 10 });
        const pt = S.pw(2, 'Its output', 0.6, 0, back);
        if (pt > 0) {
          c.save(); c.translate(1300, yo); c.scale(0.7 + 0.3 * pt, 0.7 + 0.3 * pt);
          E.chip(c, 0, 0, 'tag ' + short(TAG10), { col: C.gold, size: 26, mono: true, a: clamp(pt) });
          c.restore();
        }
      }
      // beat 3: Mallory extends the published tag
      const p3 = S.p(3, 0.6);
      if (p3 > 0) {
        const pe = S.pw(3, 'extend the tag', 0.6);
        E.arrow(c, [[1470, yo], [1520, yo]], pe, { col: C.red, lw: 3 });
        E.node(c, 1525, yo - 36, 290, 72, '+ pad + &amount=…', { col: C.red, a: pe, mono: true, size: 20, dash: [8, 6] });
        E.emoji(c, '🕵️', 1670, yo - 80, 44, pe);
        E.txt(c, '= SHA-256( K⊕opad || inner || pad || her data )', 1300, yo + 62, { size: 20, w: 700, al: 'center', col: C.red, a: S.pw(3, 'her data', 0.6) });
      }
      // beat 4: that isn't an HMAC of anything
      const p4 = S.p(4, 0.6);
      if (p4 > 0) {
        E.panel(c, 1000, yo + 100, 800, 100, { tint: C.red, glow: C.red, glowA: 0.3, a: p4, r: 20 });
        E.emoji(c, '🔒', 1050, yo + 150, 40, p4);
        E.txt(c, 'not the HMAC of any message', 1090, yo + 132, { size: 26, w: 800, a: p4 });
        E.txt(c, 'outer input is always 96 bytes · a new inner digest needs K', 1090, yo + 170, { size: 19, w: 600, col: C.dim, a: S.pw(4, 'needs the key', 0.6) });
        const pf = S.pw(4, 'Length extension fails', 0.6, 0, back);
        E.chip(c, 560, 850, 'length extension fails', { col: C.mint, size: 30, a: clamp(pf), s: 0.7 + 0.3 * pf });
      }
    },
  };

  // ================================================================ FORGER: offline vs online
  SC.forger = {
    head: 'What can a {forger} do without the key?',
    draw(c, S) {
      const t = S.t;
      // beat 0: the three options, centred
      const opts = ['1  recover the key', '2  guess a tag', '3  wait for a collision'];
      const pOut = 1 - S.pw(1, 'Offline', 0.5);
      opts.forEach((o, i) => {
        const p = back(clamp((t - 0.6 - i * 0.6) / 0.5));
        if (p <= 0 || pOut <= 0) return;
        E.chip(c, 480 + i * 480, 520, o, { col: S.col, size: 32, a: clamp(p) * pOut, s: 0.7 + 0.3 * p });
      });
      // beats 1-2: the two zones
      const pOff = S.pw(1, 'Offline', 0.6), pOn = S.pw(2, 'Online', 0.6);
      const dimOff = 1 - 0.35 * S.p(4, 0.5);
      if (pOff > 0) {
        E.panel(c, 110, 220, 820, 560, { tint: C.violet, a: pOff, r: 22 });
        E.gear(c, 170, 262, 22, t * 1.5, C.violet, pOff);
        E.txt(c, 'OFFLINE', 210, 256, { size: 22, w: 800, col: C.violet, ls: 4, a: pOff });
        E.txt(c, 'her own computers: unseen, limited only by her budget', 210, 292, { size: 19, w: 600, col: C.dim, a: pOff * dimOff });
      }
      if (pOn > 0) {
        E.panel(c, 990, 220, 820, 560, { tint: C.cyan, a: pOn, r: 22 });
        E.emoji(c, '🏦', 1040, 262, 34, pOn);
        E.ring(c, 1040, 262, 28 + 4 * Math.sin(t * 4), C.cyan, 2, pOn * 0.6);
        E.txt(c, 'ONLINE', 1080, 256, { size: 22, w: 800, col: C.cyan, ls: 4, a: pOn });
        E.txt(c, 'every try goes through the receiver: seen, slowed, locked out', 1080, 292, { size: 19, w: 600, col: C.dim, a: pOn });
      }
      // beats 1-2: what each zone looks like (fades when the option cards arrive)
      const vOff = pOff * (1 - S.pw(3, 'recover the key', 0.5));
      if (vOff > 0) {
        for (let i = 0; i < 6; i++) {
          const x = 250 + (i % 3) * 270, y = 420 + Math.floor(i / 3) * 170;
          E.emoji(c, '💻', x, y, 54, vOff);
          for (let j = 0; j < 3; j++) {
            const u = ((t * 2.2 + i * 0.37 + j / 3) % 1);
            E.dot(c, x + 50 + u * 120, y - 10 + (j - 1) * 14, 4, C.violet, vOff * (1 - u));
          }
        }
        E.txt(c, 'as many tries as she can pay for · nobody notices', 520, 720, { size: 21, w: 700, al: 'center', col: C.violet, a: vOff });
      }
      const vOn = pOn * (1 - S.pw(4, 'guess a tag', 0.5));
      if (vOn > 0) {
        const tries = Math.min(5, Math.floor(clamp((t - S.w(2, 'Online')) / 3.2) * 5) + 1);
        E.emoji(c, '🕵️', 1100, 500, 60, vOn);
        E.arrow(c, [[1150, 500], [1480, 500]], 1, { col: C.cyan, lw: 3, dash: [10, 8], dashOff: -t * 40, a: vOn });
        E.node(c, 1500, 440, 250, 120, 'receiver', { col: C.cyan, a: vOn, sub: 'tries: ' + tries + (tries >= 5 ? ' · locked' : '') });
        const pl = S.pw(2, 'lock her out', 0.5, 0, back);
        E.emoji(c, '🔒', 1625, 620, 44, clamp(pl) * vOn);
        E.txt(c, 'each try is seen, counted and can be refused', 1400, 720, { size: 21, w: 700, al: 'center', col: C.cyan, a: vOn });
      }
      // a card that slides from the centre into its zone
      function card(x, y, w, h, col, p, a) {
        const xx = lerp(E.W / 2 - w / 2, x, ease.inOut(p));
        E.panel(c, xx, y, w, h, { tint: col, glow: col, glowA: 0.25 * a, a, r: 16 });
        return xx;
      }
      // beat 3: option 1, offline
      const p1 = S.pw(3, 'recover the key', 0.9);
      if (p1 > 0) {
        const a = clamp(p1 * 2) * dimOff;
        const x = card(140, 320, 760, 150, C.gold, p1, a);
        E.txt(c, '1  RECOVER THE KEY', x + 30, 352, { size: 22, w: 800, col: C.gold, ls: 2, a });
        E.txt(c, 'one real message + tag → test key guesses', x + 30, 396, { size: 22, w: 600, a: a * S.pw(3, 'test key guesses', 0.5) });
        const pk = S.pw(3, '32-byte key', 0.5);
        E.txt(c, '2^256 tries', x + 30, 446, { size: 34, w: 800, mono: true, col: C.mint, a: a * pk, glow: 10 });
        E.chip(c, x + 600, 440, 'out of reach', { col: C.mint, size: 22, a: a * pk });
      }
      // beats 4-5: option 2, online
      const p2 = S.pw(4, 'guess a tag', 0.9);
      if (p2 > 0) {
        const a = clamp(p2 * 2);
        const x = card(1020, 320, 760, 200, C.gold, p2, a);
        E.txt(c, '2  GUESS A TAG', x + 30, 352, { size: 22, w: 800, col: C.gold, ls: 2, a });
        E.txt(c, 'each guess sent: accepted 1 time in 2^t', x + 30, 394, { size: 22, w: 600, a: a * S.pw(4, 'must be sent', 0.5) });
        const p16 = S.pw(4, 'cut to 16 bytes', 0.5);
        E.txt(c, '16-byte tag:  1 in 2^128', x + 30, 442, { size: 26, w: 700, mono: true, a: a * p16 });
        E.check(c, x + 520, 442, 30, C.mint, p16, a);
        E.txt(c, 'fine', x + 556, 442, { size: 22, w: 700, col: C.mint, a: a * p16 });
        const p6 = S.p(5, 0.5);
        E.txt(c, '6 digits:     1 in 10^6', x + 30, 490, { size: 26, w: 700, mono: true, a: a * p6 });
        const pl = S.pw(5, 'lock you out', 0.5, 0, back);
        E.emoji(c, '🔒', x + 530, 488, 28, clamp(pl) * a);
        E.txt(c, 'lockout after a few tries', x + 556, 490, { size: 20, w: 700, col: C.orange, a: a * clamp(pl) });
      }
      // beat 6: option 3, online
      const p3 = S.pw(6, 'wait for a collision', 0.9);
      if (p3 > 0) {
        const a = clamp(p3 * 2);
        const x = card(1020, 545, 760, 200, C.gold, p3, a);
        E.txt(c, '3  WAIT FOR AN INTERNAL COLLISION', x + 30, 577, { size: 22, w: 800, col: C.gold, ls: 2, a });
        E.txt(c, 'two messages with the same state inside HMAC', x + 30, 619, { size: 22, w: 600, a });
        const pb = S.pw(6, 'birthday bound', 0.5);
        E.txt(c, '≈ 2^128 messages', x + 30, 670, { size: 30, w: 800, mono: true, col: C.mint, a: a * pb, glow: 8 });
        E.txt(c, 'birthday bound, Lecture 3', x + 380, 670, { size: 20, w: 600, col: C.dim, a: a * pb });
        E.txt(c, 'every one tagged by the server', x + 30, 716, { size: 21, w: 700, col: C.cyan, a: a * S.pw(6, 'all tagged', 0.5) });
      }
    },
  };

  // ================================================================ HMAC IN JAVA
  SC.hmacjava = {
    head: '{Mac}.getInstance("HmacSHA256")',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const k = S.p(1, 0.3) > 0.5 ? (S.p(2, 0.3) > 0.5 ? 2 : 1) : 0;
      const hl = k === 0 ? { 2: C.gold } : k === 1 ? { 0: C.gold, 1: C.gold, 3: C.gold } : { 4: C.gold, 5: C.gold };
      const lines = [
        'byte[] keyBytes = new byte[32];',
        'new SecureRandom().nextBytes(keyBytes);',
        'Mac mac = Mac.getInstance("HmacSHA256");',
        'mac.init(new SecretKeySpec(keyBytes, "HmacSHA256"));',
        'byte[] tag = mac.doFinal(',
        '    "pay Bob 10".getBytes(StandardCharsets.UTF_8));',
      ];
      E.codeCard(c, lines, 110, 225, 960, { a: a0, size: 22, title: 'HmacDemo.java', col: C.gold, glow: true, hl: S.p(4, 0.4) > 0.5 ? {} : hl, hlW: 920 });
      E.txt(c, 'or: KeyGenerator.getInstance("HmacSHA256").generateKey()', 130, 560, { size: 20, w: 600, mono: true, col: C.dim, a: S.pw(1, 'key generator', 0.5) });
      // right: the tag bytes
      const p2 = S.p(2, 0.6);
      if (p2 > 0) {
        E.panel(c, 1110, 225, 700, 320, { tint: C.gold, a: p2 });
        E.txt(c, 'TAG  ·  32 BYTES  ·  demo key', 1140, 260, { size: 18, w: 800, col: C.gold, ls: 2, a: p2 });
        const t0 = S.b(2) + 0.2;
        const s = scramble(TAG10, t, t0, 1.2, 3);
        for (let r = 0; r < 4; r++) E.txt(c, s.slice(r * 16, r * 16 + 16).replace(/(..)/g, '$1 ').trim(), 1140, 320 + r * 48, { size: 28, w: 700, mono: true, a: p2 * (1 - 0.6 * S.p(3, 0.5)) });
        E.txt(c, '"pay Bob 10"', 1780, 520, { size: 18, w: 600, mono: true, al: 'right', col: C.dim, a: p2 * (1 - S.p(3, 0.5)) });
      }
      // beat 3: change 10 -> 90
      const p3 = S.p(3, 0.6);
      if (p3 > 0) {
        E.panel(c, 1110, 570, 700, 230, { tint: C.pink, glow: C.pink, glowA: 0.3 * p3, a: p3 });
        E.txt(c, '"pay Bob 90"  →', 1140, 605, { size: 20, w: 700, mono: true, col: C.pink, a: p3 });
        const s = scramble(TAG90, t, S.b(3) + 0.3, 1.2, 9);
        for (let r = 0; r < 4; r++) E.txt(c, s.slice(r * 16, r * 16 + 16).replace(/(..)/g, '$1 ').trim(), 1140, 645 + r * 40, { size: 24, w: 700, mono: true, col: C.pink, a: p3 });
      }
      // beat 4: two rules
      const p4 = S.p(4, 0.6, 0, back);
      if (p4 > 0) {
        E.chip(c, 360, 650, 'one Mac per thread', { col: C.orange, size: 28, a: clamp(p4), s: 0.7 + 0.3 * p4 });
        const pb = S.pw(4, 'exact bytes', 0.6, 0, back);
        E.chip(c, 520, 740, 'MAC the raw bytes you received', { col: C.mint, size: 28, a: clamp(pb), s: 0.7 + 0.3 * pb });
        E.txt(c, 're-serialised JSON may reorder keys or spaces → tag mismatch', 590, 820, { size: 20, w: 600, al: 'center', col: C.dim, a: S.pw(4, 're-serialised', 0.5) });
      }
    },
  };

  // ================================================================ TIMING
  const SECRET = ['95', '23', '10', '9f', '1c', '1d', '…', '72'];
  SC.timing = {
    head: 'An {early exit} leaks timing',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      E.codeCard(c, [
        'static boolean same(byte[] a, byte[] b) {',
        '    for (int i = 0; i < a.length; i++)',
        '        if (a[i] != b[i]) return false;',
        '    return true;',
        '}',
      ], 110, 220, 760, { a: a0, size: 21, title: 'what Arrays.equals does (in effect)', col: C.pink, glow: true, hl: { 2: C.red }, hlW: 720 });
      E.txt(c, 'returns at the first differing byte', 130, 520, { size: 21, w: 700, col: C.red, a: S.pw(0, 'stops at', 0.5) });
      // expected tag, on the right
      const bx = 1000, bw = 92;
      E.txt(c, 'EXPECTED TAG (secret)', bx, 245, { size: 18, w: 800, col: C.pink, ls: 2, a: a0 });
      SECRET.forEach((b, i) => {
        E.panel(c, bx + i * bw, 270, bw - 10, 60, { tint: C.pink, a: a0, r: 10 });
        E.txt(c, i === 6 ? '…' : '??', bx + i * bw + (bw - 10) / 2, 301, { size: 24, w: 700, mono: true, al: 'center', col: C.faint, a: a0 });
      });
      // beat 1: two guesses, different reject times
      const guesses = [['00', 0, 'wrong first byte'], ['95', 1, 'right first byte']];
      const p1 = S.p(1, 0.6) * (1 - S.p(2, 0.5));
      if (p1 > 0) guesses.forEach((g, r) => {
        const y = 380 + r * 100;
        const pr = clamp((t - S.b(1) - r * 1.2) / 0.5);
        E.txt(c, g[2], bx, y - 8, { size: 17, w: 600, col: C.dim, a: p1 * pr });
        for (let i = 0; i < 8; i++) {
          const txtB = i === 0 ? g[0] : i === 6 ? '…' : '00';
          const scan = clamp((t - S.b(1) - r * 1.2 - 0.2) / 0.5) * (g[1] + 1);
          const reached = i < scan;
          const stop = i === g[1];
          E.panel(c, bx + i * bw, y + 8, bw - 10, 50, { tint: stop && reached ? C.red : (i < g[1] && reached ? C.mint : C.ink), a: p1 * pr, r: 10 });
          E.txt(c, txtB, bx + i * bw + (bw - 10) / 2, y + 34, { size: 22, w: 700, mono: true, al: 'center', a: p1 * pr });
        }
        // timing bar
        const tb = clamp((t - S.b(1) - r * 1.2 - 0.6) / 0.5);
        const len = 110 + g[1] * 50;
        const by = 640 + r * 90;
        E.txt(c, 'guess ' + g[0] + ' 00 00 …', 130, by - 26, { size: 18, w: 600, mono: true, col: C.dim, a: p1 * tb });
        c.save(); c.globalAlpha *= p1 * tb; c.fillStyle = rgba(r ? C.gold : C.faint, 0.85); E.rr(c, 130, by, len * 2.2 * tb, 34, 8); c.fill(); c.restore();
        E.txt(c, r ? 'slightly slower to reject' : 'rejected at byte 0', 130 + len * 2.2 + 20, by + 17, { size: 19, w: 600, col: r ? C.gold : C.dim, a: p1 * tb });
      });
      // beat 2: histogram of 256 candidates for byte 0
      const p2 = S.p(2, 0.6);
      if (p2 > 0) {
        const hx = 130, hy = 860, hw = 1660, hmax = 220;
        E.txt(c, 'average reject time for each guess of byte 0 (00 … ff)', hx, 600, { size: 20, w: 700, col: C.pink, a: p2 });
        const fill = clamp((t - S.b(2)) / 1.8);
        for (let v = 0; v < 256; v++) {
          if (v / 256 > fill) break;
          const hgt = (0.35 + 0.18 * rnd(v, 41)) * hmax + (v === 0x95 ? 0.42 * hmax : 0);
          const x = hx + v * (hw / 256);
          c.save(); c.globalAlpha *= p2; c.fillStyle = v === 0x95 ? C.gold : rgba(C.pink, 0.55);
          if (v === 0x95) { c.shadowColor = C.gold; c.shadowBlur = 16; }
          c.fillRect(x, hy - hgt, hw / 256 - 1.5, hgt); c.restore();
        }
        const pk = S.pw(2, 'keeps the slowest', 0.5);
        E.chip(c, hx + 0x95 * (hw / 256), hy - hmax - 30, 'slowest: 0x95', { col: C.gold, size: 20, a: pk });
        // first byte locks in
        const pl = S.pw(2, 'keeps the slowest', 0.5, 0.9, back);
        if (pl > 0) {
          E.panel(c, bx, 270, bw - 10, 60, { tint: C.gold, glow: C.gold, glowA: 0.6, a: clamp(pl), r: 10, fill: 'rgba(40,32,8,0.95)' });
          E.txt(c, '95', bx + (bw - 10) / 2, 301, { size: 24, w: 800, mono: true, al: 'center', col: C.gold, a: clamp(pl) });
          E.ring(c, bx + bw + (bw - 10) / 2, 301, 36, C.pink, 3, clamp(pl) * (0.5 + 0.5 * Math.sin(t * 6)));
          E.txt(c, 'next: byte 1', bx + bw + (bw - 10) / 2, 360, { size: 18, w: 700, al: 'center', col: C.pink, a: clamp(pl) });
        }
      }
    },
  };

  // ================================================================ TIMING FIX
  SC.timingfix = {
    head: 'Compare tags in {constant time}',
    draw(c, S) {
      const t = S.t;
      const dim0 = 1 - 0.5 * S.p(2, 0.6);
      // beat 0: the numbers
      const p0 = S.p(0, 0.6);
      E.panel(c, 110, 220, 820, 250, { tint: C.pink, a: p0 * dim0 });
      E.txt(c, 'BYTE-BY-BYTE', 140, 256, { size: 18, w: 800, col: C.pink, ls: 3, a: p0 * dim0 });
      E.txt(c, '32 bytes × 256 guesses', 140, 320, { size: 32, w: 700, mono: true, a: p0 * dim0 });
      const n = Math.round(8192 * clamp((t - S.w(0, 'eight thousand')) / 0.9));
      E.txt(c, '= ' + n.toLocaleString('en-US'), 140, 390, { size: 54, w: 800, mono: true, col: C.gold, a: S.pw(0, 'eight thousand', 0.4) * dim0, glow: 14 });
      E.txt(c, 'at most, before repeats', 140, 440, { size: 19, w: 600, col: C.dim, a: S.pw(0, 'eight thousand', 0.4) * dim0 });
      const p0b = S.pw(0, 'instead of', 0.6);
      E.panel(c, 990, 220, 820, 250, { tint: C.mint, a: p0b * dim0 });
      E.txt(c, 'GUESSING THE WHOLE TAG', 1020, 256, { size: 18, w: 800, col: C.mint, ls: 3, a: p0b * dim0 });
      E.txt(c, '2^256', 1020, 350, { size: 64, w: 800, mono: true, col: C.mint, a: p0b * dim0, glow: 14 });
      E.txt(c, 'out of reach, forever', 1020, 430, { size: 22, w: 600, col: C.dim, a: p0b * dim0 });
      // beat 1: noisy measurements averaged
      const p1 = S.p(1, 0.6) * (1 - S.p(2, 0.6));
      if (p1 > 0) {
        E.txt(c, 'one timing is noise; the average of many shows the gap', 140, 540, { size: 22, w: 700, col: C.pink, a: p1 });
        for (let i = 0; i < 60; i++) {
          const show = clamp((t - S.b(1) - i * 0.04) / 0.2);
          const x = 160 + i * 27;
          const yA = 760 - (60 + 70 * rnd(i, 51)), yB = 760 - (85 + 70 * rnd(i, 52));
          E.dot(c, x, yA, 5, C.faint, p1 * show);
          E.dot(c, x + 8, yB, 5, C.gold, p1 * show);
        }
        const pav = S.pw(1, 'average out', 0.6);
        c.save(); c.globalAlpha *= p1 * pav; c.strokeStyle = C.faint; c.lineWidth = 3; c.setLineDash([12, 8]); c.beginPath(); c.moveTo(150, 665); c.lineTo(1800, 665); c.stroke();
        c.strokeStyle = C.gold; c.beginPath(); c.moveTo(150, 640); c.lineTo(1800, 640); c.stroke(); c.restore();
        E.txt(c, 'avg, wrong byte', 1800, 690, { size: 18, w: 600, al: 'right', col: C.dim, a: p1 * pav });
        E.txt(c, 'avg, right byte', 1800, 615, { size: 18, w: 700, al: 'right', col: C.gold, a: p1 * pav });
        E.chip(c, 960, 820, 'it has worked across networks', { col: C.pink, size: 22, a: S.pw(1, 'average out', 0.5, 0.8) });
      }
      // beat 2: the fix
      const p2 = S.p(2, 0.6);
      if (p2 > 0) {
        E.codeCard(c, [
          'byte[] expected = mac.doFinal(body);',
          'return MessageDigest.isEqual(expected, received);',
        ], 110, 520, 1000, { a: p2, size: 24, title: 'constant-time check', col: C.mint, glow: true, hl: { 1: C.mint }, hlW: 960 });
        E.txt(c, 'same time wherever the bytes differ', 130, 720, { size: 22, w: 700, col: C.mint, a: S.pw(2, 'same time', 0.5) });
        const pn = S.pw(2, 'Never compare', 0.5, 0, back);
        ['Arrays.equals', 'String.equals', 'any early-exit loop'].forEach((s, i) => {
          const y = 560 + i * 90;
          E.chip(c, 1450, y, s, { col: C.red, size: 26, mono: true, hollow: true, a: clamp(pn) });
          c.save(); c.globalAlpha *= clamp(pn); c.strokeStyle = C.red; c.lineWidth = 3; c.beginPath(); c.moveTo(1300, y); c.lineTo(1300 + 300 * clamp(pn), y); c.stroke(); c.restore();
        });
        E.txt(c, 'not for tags', 1450, 830, { size: 20, w: 700, al: 'center', col: C.red, a: clamp(pn) });
      }
    },
  };

  // ================================================================ POLY1305
  SC.poly = {
    head: 'Poly1305: fast, but the key is {one-time}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.p(0, 0.6);
      const dimA = 1 - 0.5 * S.p(6, 0.6);
      const pEval = S.pw(2, 'polynomial in r', 0.6);
      E.panel(c, 110, 220, 1700, 170, { tint: C.violet, a: a0 * dimA, glow: C.violet, glowA: 0.4 * pEval * (1 - S.p(4, 0.5)) });
      E.txt(c, 'POLY1305  ·  RFC 8439', 140, 254, { size: 18, w: 800, col: C.violet, ls: 3, a: a0 * dimA });
      E.rich(c, [['tag = ( ', C.ink, 700], ['c₁·r³ + c₂·r² + c₃·r', C.cyan, 700], ['  mod ', C.dim, 600], ['2¹³⁰ − 5', C.violet, 800], [' ) + ', C.ink, 700], ['s', C.gold, 800]], 140, 320, { size: 36, mono: true, a: S.pw(2, 'polynomial in r', 0.6) * dimA });
      E.txt(c, 'no hash inside: just adding and multiplying numbers', 140, 320, { size: 32, w: 700, col: C.violet, a: S.pw(0, 'arithmetic', 0.6) * (1 - S.pw(2, 'polynomial in r', 0.4)) });
      E.txt(c, 'then keep the low 16 bytes: a 16-byte tag', 140, 368, { size: 20, w: 600, col: C.dim, a: S.pw(3, 'low 16 bytes', 0.6) * dimA });
      E.chip(c, 1640, 254, 'very fast', { col: C.violet, size: 20, a: S.pw(0, 'very fast', 0.5) * dimA });
      // beats 1-2: where r, s and the c's come from
      const pm = S.p(1, 0.6) * (1 - S.p(4, 0.5));
      if (pm > 0) {
        E.txt(c, '32-byte key', 110, 438, { size: 20, w: 700, col: C.dim, a: pm });
        E.panel(c, 110, 458, 340, 60, { a: pm, r: 8, tint: C.gold, fill: rgba(C.gold, 0.16) });
        E.txt(c, 'r  (16 B)', 280, 488, { size: 24, w: 800, mono: true, al: 'center', col: C.gold, a: pm });
        E.panel(c, 456, 458, 340, 60, { a: pm * S.pw(1, 'and s', 0.4), r: 8, tint: C.gold, fill: rgba(C.gold, 0.08) });
        E.txt(c, 's  (16 B)', 626, 488, { size: 24, w: 800, mono: true, al: 'center', col: C.gold, a: pm * S.pw(1, 'and s', 0.4) });
        E.txt(c, 'r: a secret number (a few bits forced to 0)  ·  s: added at the end', 110, 548, { size: 18, w: 600, col: C.dim, a: pm * S.pw(1, 'and s', 0.4) });
        const pc = S.pw(1, '16-byte chunk', 0.6);
        E.txt(c, 'message, cut into 16-byte chunks', 900, 438, { size: 20, w: 700, col: C.dim, a: pm * pc });
        for (let i = 0; i < 3; i++) {
          const pi = clamp(pc * 3 - i) * pm;
          E.panel(c, 900 + i * 230, 458, 220, 60, { a: pi, r: 8, tint: C.cyan, fill: rgba(C.cyan, 0.14) });
          E.txt(c, 'c' + '₁₂₃'[i], 1010 + i * 230, 488, { size: 26, w: 800, mono: true, al: 'center', col: C.cyan, a: pi });
        }
        E.txt(c, 'each chunk, read as a number (with a 1 byte added), is a coefficient', 900, 548, { size: 18, w: 600, col: C.dim, a: pm * S.pw(2, 'polynomial in r', 0.6) });
        E.chip(c, E.W / 2, 620, 'a polynomial in r, then + s', { col: C.violet, size: 24, a: pm * pEval });
      }
      // beats 3-4: key reuse, with a toy example
      const p3 = S.p(4, 0.6);
      if (p3 > 0) {
        const a1 = p3 * dimA;
        E.panel(c, 110, 420, 1700, 270, { tint: C.red, glow: C.red, glowA: 0.3 * p3, a: a1 });
        E.emoji(c, '🔑', 170, 520, 50, a1);
        E.txt(c, 'same (r, s)', 170, 570, { size: 18, w: 700, al: 'center', col: C.gold, a: a1 });
        E.txt(c, 'message 1 → tag₁', 250, 490, { size: 26, w: 700, mono: true, a: a1 });
        E.txt(c, 'message 2 → tag₂', 250, 550, { size: 26, w: 700, mono: true, a: clamp((t - S.w(4, 'Two tags')) / 0.5) * dimA });
        const ps = S.pw(4, 'two equations', 0.6);
        E.txt(c, '→ two equations: solve for r, s', 250, 625, { size: 24, w: 700, col: C.red, a: ps * dimA });
        // the toy, mod 13
        const p4 = S.p(5, 0.5);
        if (p4 > 0) {
          const lines = [
            ['toy, mod 13:  tag = c·r + s', C.dim, 'toy version'],
            ['2r + s ≡ 9    5r + s ≡ 5', C.ink, 'tags 9 and 5'],
            ['subtract:  3r ≡ −4 ≡ 9  →  r = 3,  s = 3', C.gold, 'r equals 3'],
            ['forge c = 4:  4·3 + 3 = 15 ≡ 2', C.red, 'tag anything'],
          ];
          lines.forEach(([s, col, cue], i) => {
            const p = clamp((t - S.w(5, cue)) / 0.5) * dimA;
            E.txt(c, s, 900, 470 + i * 56, { size: 25, w: 700, mono: true, col, a: p });
          });
        }
      }
      // beat 5: fresh key per message
      const p2 = S.p(6, 0.6);
      if (p2 > 0) {
        const y = 785;
        E.node(c, 110, y - 60, 280, 120, 'master key', { col: C.violet, icon: '🗝️', a: p2, hot: 0.4 });
        for (let i = 0; i < 3; i++) {
          const pi = clamp((t - S.w(6, 'fresh') - i * 0.35) / 0.5);
          const yy = y - 50 + i * 50;
          E.arrow(c, [[390, y], [440, y], [440, yy], [490, yy]], pi, { col: C.violet, lw: 2.5 });
          E.chip(c, 560, yy, 'key ' + (i + 1), { col: C.gold, size: 20, a: pi, mono: true });
          E.txt(c, '→ authenticates message ' + (i + 1) + ' only', 640, yy, { size: 22, w: 600, col: C.ink, a: pi });
        }
        E.chip(c, 1300, y - 30, 'TLS does this', { col: C.mint, size: 22, a: S.pw(6, 'T L S', 0.5) });
        E.txt(c, 'a long-term HMAC key, by contrast, is reused safely', 1150, y + 30, { size: 20, w: 600, col: C.dim, a: S.p(6, 0.6, 1.5) });
      }
    },
  };

  // ================================================================ MAC vs SIGNATURE
  SC.vssig = {
    head: "A MAC's limit: a {shared} key",
    draw(c, S) {
      const t = S.t;
      const a0 = S.p(0, 0.6);
      const dimA = 1 - 0.5 * S.p(2, 0.6, 1.2);
      // two parties, the same key
      E.node(c, 160, 240, 260, 150, 'Alice', { col: C.violet, icon: '👩‍💻', a: a0 * dimA });
      E.node(c, 1000, 240, 260, 150, 'Bob', { col: C.violet, icon: '🧑‍💼', a: a0 * dimA });
      E.emoji(c, '🔑', 450, 315, 44, a0 * dimA);
      E.emoji(c, '🔑', 970, 315, 44, a0 * dimA);
      E.txt(c, 'same key', 710, 315, { size: 24, w: 700, al: 'center', col: C.gold, a: S.pw(0, 'same key', 0.5) * dimA });
      E.arrow(c, [[490, 340], [930, 340]], S.pw(0, 'same key', 0.6), { col: rgba(C.gold, 0.6), lw: 2, dash: [8, 6], head: 0, a: dimA });
      // beat 1: a judge cannot tell
      const p1 = S.p(1, 0.6);
      if (p1 > 0) {
        E.chip(c, 710, 450, '"pay Bob 1000" + valid tag', { col: C.gold, size: 22, a: p1 * dimA, mono: true });
        E.panel(c, 1340, 220, 470, 260, { tint: C.gold, a: p1 * dimA });
        E.emoji(c, '⚖️', 1420, 300, 60, p1 * dimA);
        E.txt(c, 'JUDGE', 1480, 270, { size: 18, w: 800, col: C.gold, ls: 3, a: p1 * dimA });
        E.txt(c, 'who made this tag?', 1480, 310, { size: 22, w: 600, a: p1 * dimA });
        E.txt(c, 'Alice… or Bob?', 1380, 380, { size: 26, w: 700, col: C.gold, a: S.pw(1, 'prove to a judge', 0.5) * dimA });
        E.txt(c, 'no non-repudiation', 1380, 430, { size: 22, w: 700, col: C.red, a: S.pw(1, 'prove to a judge', 0.5, 0.6) * dimA });
      }
      // beat 2: every verifier can forge -> the next step
      const p2 = S.p(2, 0.6);
      if (p2 > 0) {
        ['service A', 'service B', 'service C'].forEach((s, i) => {
          const pi = clamp((t - S.b(2) - i * 0.25) / 0.5);
          E.node(c, 160 + i * 300, 560, 260, 100, s, { col: C.red, a: pi, sub: 'verifies… and can forge' });
          E.emoji(c, '🔑', 160 + i * 300 + 230, 580, 30, pi);
        });
        const pn = S.pw(2, 'next step', 0.7, 0, back);
        if (pn > 0) {
          E.panel(c, 1060, 530, 750, 330, { tint: C.mint, glow: C.mint, glowA: 0.6 * clamp(pn), a: clamp(pn), r: 24 });
          E.txt(c, 'THE NEXT STEP: NO SHARED KEY', 1090, 570, { size: 19, w: 800, col: C.mint, ls: 2, a: clamp(pn) });
          E.emoji(c, '🔐', 1130, 650, 50, S.pw(2, 'next step', 0.5, 0.6));
          E.txt(c, 'private key signs (one holder)', 1180, 650, { size: 26, w: 700, a: S.pw(2, 'next step', 0.5, 0.6) });
          E.emoji(c, '🔓', 1130, 740, 50, S.pw(2, 'next step', 0.5, 1.3));
          E.txt(c, 'public key verifies (anyone)', 1180, 740, { size: 26, w: 700, a: S.pw(2, 'next step', 0.5, 1.3) });
          E.txt(c, 'verifiers can no longer forge', 1090, 820, { size: 20, w: 600, col: C.dim, a: S.pw(2, 'next step', 0.5, 1.9) });
        }
      }
    },
  };

  // ================================================================ WHERE YOU'LL MEET IT
  SC.meet = {
    head: "Where you'll meet {MACs}",
    draw(c, S) {
      const t = S.t;
      const tiles = [
        { k: 0, x: 110, y: 220, title: 'WEBHOOKS · GITHUB', col: C.mint, emoji: '🪝',
          lines: ['X-Hub-Signature-256:', 'sha256=757107ea0eb2…3e17'], note: 'HMAC-SHA256 of the raw body' },
        { k: 1, x: 980, y: 220, title: 'WEBHOOKS · STRIPE', col: C.cyan, emoji: '⏱️',
          lines: ['Stripe-Signature:', 't=<time>,v1=<hex HMAC>'], note: 'MAC over "timestamp.body": old ones = replays' },
        { k: 2, x: 110, y: 560, title: 'SIGNED COOKIES', col: C.gold, emoji: '🍪',
          lines: ['session=user=alice', '  .8HBaK6VMALglHnoHzoUC…'], note: 'readable, but not changeable (not encrypted)' },
        { k: 2, ph: 'A W S', x: 980, y: 560, title: 'AWS SIGNATURE VERSION 4', col: C.orange, emoji: '☁️',
          lines: ['kDate → kRegion → kService', '→ kSigning → signature'], note: 'a chain of HMAC-SHA256 over each request' },
      ];
      tiles.forEach((tl) => {
        const p = back(tl.ph ? S.pw(tl.k, tl.ph, 0.6) : S.p(tl.k, 0.6));
        if (p <= 0) return;
        const a = clamp(p);
        c.save(); c.translate(tl.x + 415, tl.y + 150); c.scale(0.9 + 0.1 * p, 0.9 + 0.1 * p); c.translate(-(tl.x + 415), -(tl.y + 150));
        E.panel(c, tl.x, tl.y, 830, 300, { tint: tl.col, glow: tl.col, glowA: 0.35, a, r: 22 });
        E.emoji(c, tl.emoji, tl.x + 50, tl.y + 48, 40, a);
        E.txt(c, tl.title, tl.x + 90, tl.y + 48, { size: 20, w: 800, col: tl.col, ls: 3, a });
        tl.lines.forEach((ln, i) => E.txt(c, ln, tl.x + 40, tl.y + 120 + i * 50, { size: 27, w: 700, mono: true, a }));
        E.txt(c, tl.note, tl.x + 40, tl.y + 250, { size: 21, w: 600, col: C.dim, a });
        c.restore();
      });
    },
  };

  // ================================================================ WEBHOOK VERIFY
  SC.webhook = {
    head: 'Verifying a {webhook}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const hl = S.p(1, 0.3) > 0.5 ? { 6: C.mint, 7: C.mint, 9: C.mint } : { 3: C.gold, 4: C.gold, 5: C.gold };
      E.codeCard(c, [
        'static boolean verify(byte[] rawBody, String header,',
        '                      byte[] secret) throws Exception {',
        '    if (header == null || !header.startsWith("sha256=")) return false;',
        '    Mac mac = Mac.getInstance("HmacSHA256");',
        '    mac.init(new SecretKeySpec(secret, "HmacSHA256"));',
        '    byte[] expected = mac.doFinal(rawBody);',
        '    byte[] received;',
        '    try { received = HexFormat.of().parseHex(header.substring(7)); }',
        '    catch (IllegalArgumentException e) { return false; }',
        '    return MessageDigest.isEqual(expected, received);',
        '}',
      ], 110, 220, 1140, { a: a0, size: 20, title: 'WebhookVerifier.java', col: C.mint, glow: true, hl, hlW: 1100 });
      // right: the example from GitHub's docs
      const pr = S.p(0, 0.6, 1.0);
      E.panel(c, 1300, 220, 510, 400, { tint: C.mint, a: pr });
      E.txt(c, 'EXAMPLE', 1330, 255, { size: 18, w: 800, col: C.mint, ls: 3, a: pr });
      E.txt(c, 'secret', 1330, 300, { size: 18, w: 600, col: C.dim, a: pr });
      E.txt(c, '"It\'s a Secret to Everybody"', 1330, 332, { size: 20, w: 700, mono: true, a: pr });
      E.txt(c, 'body', 1330, 380, { size: 18, w: 600, col: C.dim, a: pr });
      E.txt(c, '"Hello, World!"', 1330, 412, { size: 20, w: 700, mono: true, a: pr });
      E.txt(c, 'header', 1330, 460, { size: 18, w: 600, col: C.dim, a: pr });
      E.txt(c, 'sha256=757107ea0eb2509f', 1330, 492, { size: 20, w: 700, mono: true, col: C.gold, a: pr });
      E.txt(c, '  c211221cce984b8a37…3e17', 1330, 522, { size: 20, w: 700, mono: true, col: C.gold, a: pr });
      const pv = S.pw(1, 'MessageDigest.isEqual', 0.6, 0.3);
      E.check(c, 1360, 575, 30, C.mint, pv, 1);
      E.txt(c, 'verify(...) → true', 1395, 575, { size: 22, w: 700, mono: true, col: C.mint, a: pv });
      E.chip(c, 1555, 700, 'raw body, not re-parsed JSON', { col: C.gold, size: 20, a: S.p(0, 0.5, 1.6) });
      E.chip(c, 1555, 770, 'bad hex → reject', { col: C.pink, size: 20, a: S.pw(1, 'Decode the hex', 0.5) });
      E.chip(c, 1555, 840, 'constant-time compare', { col: C.mint, size: 20, a: pv });
    },
  };

  // ================================================================ RECAP + FINALE
  SC.recap = {
    head: 'Message authentication in {four rules}',
    draw(c, S) {
      const t = S.t;
      const tFin = S.b(2) - 0.1;
      const fin = ease.inOut(clamp((t - tFin) / 1.0));
      const a0 = 1 - fin;
      const L = [
        ['MAC = keyed checksum', 'integrity + authenticity, shared key', C.cyan, 0, 'keyed checksum'],
        ['HMAC-SHA256', 'never SHA-256(key ‖ msg)', C.gold, 1, 'H MAC S H A'],
        ['MessageDigest.isEqual', 'constant-time tag check', C.pink, 1, 'constant time'],
        ['Poly1305 key: once', 'one key, one message', C.violet, 1, 'never reuse'],
      ];
      L.forEach((l, i) => {
        const p = back(clamp((t - S.w(l[3], l[4]) + 0.1) / 0.6));
        if (p <= 0) return;
        const x = 120 + i * 430, y = 280;
        c.save(); c.translate(x + 200, y + 130); c.scale(0.75 + 0.25 * p, 0.75 + 0.25 * p);
        E.panel(c, -200, -130, 400, 260, { tint: l[2], glow: l[2], glowA: 0.6, a: clamp(p) * a0, r: 24 });
        E.txt(c, String(i + 1), -160, -70, { size: 54, w: 800, col: l[2], a: clamp(p) * a0, glow: 14 });
        E.para(c, l[0], -160, 0, 340, { size: 28, w: 800, a: clamp(p) * a0 });
        E.para(c, l[1], -160, 80, 340, { size: 20, w: 600, col: C.dim, a: clamp(p) * a0 });
        c.restore();
      });
      if (fin > 0) {
        const tt = t - tFin;
        for (let i = 0; i < 120; i++) {
          const ang = rnd(i, 21) * Math.PI * 2;
          const r0 = 700 + rnd(i, 22) * 500;
          const q = ease.out(clamp((tt - rnd(i, 23) * 0.6) / 1.6));
          const r = lerp(r0, 140 + rnd(i, 24) * 340, q);
          const x = E.W / 2 + Math.cos(ang + tt * 0.15) * r * 1.4, y = 480 + Math.sin(ang + tt * 0.15) * r * 0.55;
          E.txt(c, HEX[Math.floor(rnd(i, 27) * 16)] + HEX[Math.floor(rnd(i, 28) * 16)], x, y, { size: 16 + rnd(i, 25) * 14, w: 700, mono: true, al: 'center', col: PAL[i % 6], a: fin * (0.12 + 0.25 * rnd(i, 26)) });
        }
        const pt = back(clamp((tt - 0.1) / 0.9));
        c.save(); c.translate(E.W / 2, 450); c.scale(0.85 + 0.15 * pt, 0.85 + 0.15 * pt);
        E.txt(c, "That's message authentication.", 0, 0, { size: 92, w: 800, al: 'center', grad: [C.cyan, C.gold, C.pink, C.violet], a: clamp(pt), glow: 30, glowCol: rgba(C.gold, 0.6) });
        c.restore();
        const recap = ['MAC tag', 'offline vs online', 'length extension', 'HMAC', 'Mac / HmacSHA256', 'timing attacks', 'Poly1305', 'webhooks'];
        recap.forEach((r, i) => {
          const p = back(clamp((tt - 0.8 - i * 0.09) / 0.5));
          const row = i < 4 ? 0 : 1, k = i % 4;
          E.chip(c, E.W / 2 + (k - 1.5) * 320, 600 + row * 70, r, { col: PAL[i % 6], size: 22, a: clamp(p) * fin, s: 0.6 + 0.4 * p, hollow: true });
        });
        E.txt(c, 'Cryptography for Programmers  ·  Lecture 5  ·  MACs', E.W / 2, 810, { size: 24, w: 600, al: 'center', col: C.dim, a: fin * clamp((tt - 1.8) / 0.8), ls: 2 });
      }
    },
  };
})();
