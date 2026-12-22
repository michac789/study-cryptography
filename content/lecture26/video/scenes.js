/* Lecture 26 video scenes (Crypto in Production: Keys & Secrets). Registered with LV.def(26); see tools/video/README.md.
   Each scene: draw(c, S, E). Every frame is a pure function of S.t.
   The code cards are copied verbatim from /tmp/crypto-check/l12/Shown.java, compiled and run on JDK 21. */
(function () {
  'use strict';
  const SC = window.LV.def(26);
  const E = window.ENGINE;
  const { C, clamp, lerp, ease, rnd, rgba, mixc } = E;
  const back = ease.back;
  const cur = (S, n) => { let k = 0; for (let i = 0; i < n; i++) if (S.t >= S.b(i)) k = i; return k; };

  // a small rounded cell with an optional centred label
  function cell(c, x, y, w, h, label, col, a, o = {}) {
    if (a <= 0) return;
    c.save();
    c.globalAlpha *= a;
    if (o.glow) { c.shadowColor = rgba(col, 0.8); c.shadowBlur = 18 * o.glow; }
    E.rr(c, x, y, w, h, o.r == null ? 8 : o.r);
    c.fillStyle = rgba(col, o.fillA == null ? 0.18 : o.fillA);
    c.fill();
    c.shadowBlur = 0;
    c.strokeStyle = rgba(col, 0.75);
    c.lineWidth = 1.5;
    if (o.dash) c.setLineDash(o.dash);
    c.stroke();
    c.restore();
    if (label != null && label !== '') E.txt(c, label, x + w / 2, y + h / 2 + 1, { size: o.size || 18, w: o.w || 600, mono: o.mono !== false, al: 'center', col: o.tc || C.ink, a });
  }
  // progressive code reveal over beats: ends = line index where each beat's reveal ends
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
    E.panel(c, -w / 2, -55, w, 110, { tint: col, a: clamp(p) * (on ? 1 : 0.55), r: 18 });
    E.txt(c, title, -w / 2 + 26, -18, { size: 21, w: 800, col, a: clamp(p), mono: true });
    E.txt(c, line, -w / 2 + 26, 20, { size: 19, w: 600, col: C.dim, a: clamp(p) });
    c.restore();
  }
  // a pill that pops in with p
  function pop(c, x, y, label, col, p, o = {}) {
    if (p <= 0) return;
    E.chip(c, x, y, label, { col, size: o.size || 22, a: clamp(p) * (o.dim == null ? 1 : o.dim), s: 0.7 + 0.3 * p, mono: o.mono });
  }
  // a section kicker
  function kick(c, s, x, y, col, a) { E.txt(c, s, x, y, { size: 19, w: 800, col, ls: 3, a }); }
  // a floating background of key-ish tokens (texture)
  function drift(c, t, o) {
    const n = o.n || 34, a0 = o.a == null ? 1 : o.a;
    const words = ['DEK', 'KEK', 'v1', 'v2', 'kms:wrap', 'AES-GCM', 'key id', 'rotate', 'PKCS12', '0x01'];
    for (let i = 0; i < n; i++) {
      const x = 60 + rnd(i, 3) * (E.W - 120);
      const sp = 14 + rnd(i, 4) * 20;
      const y = 1120 - ((rnd(i, 6) * 1300 + t * sp) % 1300);
      const col = i % 3 === 0 ? C.cyan : i % 3 === 1 ? C.gold : C.pink;
      E.txt(c, words[i % words.length], x, y, { size: 18 + Math.floor(rnd(i, 8) * 10), w: 600, mono: true, al: 'center', col, a: a0 * (0.12 + 0.18 * rnd(i, 9)) });
    }
  }
  // a key-wrapped "envelope" glyph: a small rect with a key emoji inside
  function wrappedKey(c, x, y, col, a, s = 1) {
    if (a <= 0) return;
    cell(c, x - 46 * s, y - 30 * s, 92 * s, 60 * s, '', col, a, { fillA: 0.25, glow: 0.4 });
    E.emoji(c, '🔑', x, y, 30 * s, a * 0.85);
    E.emoji(c, '🔒', x + 30 * s, y + 18 * s, 22 * s, a);
  }

  const JV_ENV = [
      "interface Kms {                                     // a network call in production",
      "    byte[] wrap(String kekId, SecretKey dek) throws GeneralSecurityException;",
      "    SecretKey unwrap(String kekId, byte[] wrapped) throws GeneralSecurityException;",
      "}",
      "record Sealed(String kekId, byte[] wrappedDek, byte[] nonce, byte[] ct) {}",
      "",
      "static Sealed seal(Kms kms, String kekId, byte[] data, byte[] aad) throws GeneralSecurityException {",
      "    KeyGenerator kg = KeyGenerator.getInstance(\"AES\");",
      "    kg.init(256);",
      "    SecretKey dek = kg.generateKey();               // fresh data key, made locally",
      "    byte[] nonce = new byte[12];",
      "    RNG.nextBytes(nonce);",
      "    Cipher gcm = Cipher.getInstance(\"AES/GCM/NoPadding\");",
      "    gcm.init(Cipher.ENCRYPT_MODE, dek, new GCMParameterSpec(128, nonce));",
      "    gcm.updateAAD(aad);                             // e.g. \"orders/42/card\"",
      "    byte[] ct = gcm.doFinal(data);                  // the data never leaves",
      "    return new Sealed(kekId, kms.wrap(kekId, dek), nonce, ct);",
      "}"
  ];
  const JV_KW = [
      "Cipher kw = Cipher.getInstance(\"AES/KW/NoPadding\");",
      "kw.init(Cipher.WRAP_MODE, kek);",
      "return kw.wrap(dek);   // 40 bytes"
  ];
  const JV_ROT = [
      "byte[] encrypt(byte[] pt, byte[] aad) throws GeneralSecurityException {",
      "    byte[] nonce = new byte[12];",
      "    RNG.nextBytes(nonce);",
      "    Cipher c = Cipher.getInstance(\"AES/GCM/NoPadding\");",
      "    c.init(Cipher.ENCRYPT_MODE, keys.get(primaryId), new GCMParameterSpec(128, nonce));",
      "    c.updateAAD(aad);",
      "    byte[] ct = c.doFinal(pt);",
      "    return ByteBuffer.allocate(5 + 12 + ct.length)",
      "            .put(FORMAT_AES_GCM).putInt(primaryId).put(nonce).put(ct).array();",
      "}",
      "",
      "byte[] decrypt(byte[] blob, byte[] aad) throws GeneralSecurityException {",
      "    ByteBuffer b = ByteBuffer.wrap(blob);",
      "    if (b.get() != FORMAT_AES_GCM) throw new GeneralSecurityException(\"unknown format\");",
      "    SecretKey k = keys.get(b.getInt());             // the key ID picks the key",
      "    if (k == null) throw new GeneralSecurityException(\"unknown or retired key\");",
      "    Cipher c = Cipher.getInstance(\"AES/GCM/NoPadding\");",
      "    c.init(Cipher.DECRYPT_MODE, k, new GCMParameterSpec(128, blob, 5, 12));",
      "    c.updateAAD(aad);",
      "    return c.doFinal(blob, 17, blob.length - 17);",
      "}"
  ];
  const JV_KS = [
      "// once, outside the repository:",
      "// keytool -genseckey -alias data-key -keyalg AES -keysize 256 -storetype PKCS12 -keystore app.p12",
      "",
      "char[] pw = System.getenv(\"KEYSTORE_PASSWORD\").toCharArray();   // injected at runtime",
      "KeyStore ks = KeyStore.getInstance(\"PKCS12\");",
      "try (InputStream in = Files.newInputStream(Path.of(System.getenv(\"KEYSTORE_PATH\")))) {",
      "    ks.load(in, pw);",
      "}",
      "SecretKey key = (SecretKey) ks.getKey(\"data-key\", pw);",
      "Arrays.fill(pw, '\\0');                                          // wipe it after use"
  ];
  // ================================================================ TITLE
  SC.title = {
    noHeader: true,
    draw(c, S) {
      const t = S.t;
      drift(c, t, { a: S.at(0, 1.5) });
      const pk = S.at(0.15, 0.8);
      E.txt(c, 'CRYPTOGRAPHY FOR PROGRAMMERS  ·  LECTURE 26', E.W / 2, 228 - (1 - pk) * 10, { size: 24, w: 700, al: 'center', col: C.cyan, ls: 6, a: pk });
      const lines = ['Crypto in Production:', 'Keys & Secrets'];
      let k = 0;
      lines.forEach((title, li) => {
        const size = li === 0 ? 84 : 112;
        const total = E.measure(c, title, size, 800);
        let x = E.W / 2 - total / 2;
        for (let i = 0; i < title.length; i++, k++) {
          const ch = title[i];
          const w = E.measure(c, ch, size, 800);
          const p = back(clamp((t - 0.3 - k * 0.022) / 0.6));
          const col = mixc(mixc(C.cyan, C.gold, clamp(k / 16)), C.pink, clamp((k - 20) / 14));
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
      g.addColorStop(0, rgba(C.cyan, 0)); g.addColorStop(0.5, rgba(C.gold, 0.9)); g.addColorStop(1, rgba(C.pink, 0));
      c.fillStyle = g; c.fillRect(E.W / 2 - 520 * ul, 548, 1040 * ul, 3);
      c.restore();
      const qs = [
        ['🧮', 'The perfect algorithm', 'perfect algorithm', C.cyan],
        ['🔑', 'One leaked key', 'leaked key', C.pink],
        ['🏭', 'Keys in production', 'in production', C.gold],
      ];
      qs.forEach((q, i) => {
        const p = back(clamp((t - S.w(0, q[2]) + 0.3) / 0.6));
        if (p <= 0) return;
        const x = 390 + i * 570, y = 740;
        c.save(); c.translate(x, y); c.scale(0.7 + 0.3 * p, 0.7 + 0.3 * p);
        E.panel(c, -230, -80, 460, 160, { tint: q[3], glow: q[3], glowA: 0.6, a: clamp(p), r: 24 });
        E.emoji(c, q[0], 0, -28, 52, clamp(p));
        E.txt(c, q[1], 0, 42, { size: 28, w: 700, al: 'center', a: clamp(p) });
        c.restore();
      });
      // the leaked key: a red pulse once it's named
      const lk = S.pw(0, 'leaked key', 0.6);
      if (lk > 0) E.ring(c, 960, 712, 46 + 30 * ((t % 1.4) / 1.4), C.red, 3, lk * (1 - (t % 1.4) / 1.4));
    },
  };

  // ================================================================ LIFECYCLE
  SC.lifecycle = {
    head: 'Every key has a {lifecycle}',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 4);
      // left: Kerckhoffs
      const a0 = S.at(0, 0.6);
      const dimL = k >= 1 ? 0.55 : 1;
      E.panel(c, 100, 230, 620, 520, { tint: S.col, glow: k === 0 ? S.col : null, glowA: 0.35, a: a0 * dimL, r: 22 });
      kick(c, "KERCKHOFFS'S PRINCIPLE (LECTURE 26)", 130, 268, S.col, a0 * dimL);
      const pa = S.pw(0, 'algorithm is public', 0.6, 0, back);
      cell(c, 140, 320, 540, 110, '', C.cyan, clamp(pa) * dimL, { fillA: 0.1 });
      E.emoji(c, '📖', 200, 375, 48, clamp(pa) * dimL);
      E.txt(c, 'The algorithm', 250, 357, { size: 26, w: 800, a: clamp(pa) * dimL });
      E.txt(c, 'public, reviewed: AES-GCM, X25519…', 250, 395, { size: 20, w: 600, col: C.dim, a: clamp(pa) * dimL });
      const pk = S.pw(0, 'in the key', 0.6, 0, back);
      const glowK = 0.6 + 0.4 * Math.sin(t * 3);
      cell(c, 140, 460, 540, 110, '', C.gold, clamp(pk) * dimL, { fillA: 0.16, glow: glowK * (k === 0 ? 1 : 0) });
      E.emoji(c, '🔑', 200, 515, 48, clamp(pk) * dimL);
      E.txt(c, 'The key', 250, 497, { size: 26, w: 800, col: C.gold, a: clamp(pk) * dimL });
      E.txt(c, 'secret: all the security sits here', 250, 535, { size: 20, w: 600, col: C.dim, a: clamp(pk) * dimL });
      E.para(c, 'Lose the key and the best algorithm protects nothing.', 140, 640, 540, { size: 24, w: 700, col: C.ink, a: S.pw(0, 'in the key', 0.6, 0.6) * dimL, lh: 1.35 });
      // right: the ring of stages
      const cx = 1290, cy = 560, R = 300;
      const stages = [
        ['Generate', 'SecureRandom, full length', 1, 'Generate', C.cyan],
        ['Store', 'KMS or HSM, not the DB', 1, 'Store', C.violet],
        ['Use', 'one purpose, few callers', 2, 'Use it', C.mint],
        ['Rotate', 'new version, on schedule', 3, 'Rotate', C.pink],
        ['Retire → destroy', 'decrypt-only, then gone', 3, 'Retire', C.orange],
      ];
      const ang = (i) => -Math.PI / 2 + i * (2 * Math.PI / 5);
      const pr = S.p(1, 0.8);
      E.ring(c, cx, cy, R, rgba(S.col, 0.5), 2, pr, pr);
      // the travelling key: position from the current stage
      let pos = 0;
      stages.forEach((st, i) => { const w = S.pw(st[2], st[3], 0.8, 0, ease.inOut); if (w > 0) pos = Math.max(pos, i - 1 + w); });
      pos = Math.max(0, pos);
      stages.forEach((st, i) => {
        const p = S.pw(st[2], st[3], 0.6, 0, back);
        if (p <= 0) return;
        const x = cx + R * Math.cos(ang(i)), y = cy + R * Math.sin(ang(i));
        const on = Math.round(pos) === i;
        c.save(); c.translate(x, y); c.scale(0.8 + 0.2 * p, 0.8 + 0.2 * p);
        E.panel(c, -135, -46, 270, 92, { tint: st[4], glow: on ? st[4] : null, glowA: 0.6, a: clamp(p), r: 18 });
        E.txt(c, st[0], 0, -14, { size: 25, w: 800, al: 'center', col: st[4], a: clamp(p) });
        E.txt(c, st[1], 0, 20, { size: 18, w: 600, al: 'center', col: C.dim, a: clamp(p) });
        c.restore();
      });
      if (pr > 0) {
        const a = ang(pos);
        E.emoji(c, '🔑', cx + (R - 170) * Math.cos(a), cy + (R - 170) * Math.sin(a), 44, pr);
      }
      E.txt(c, 'KEY', cx, cy - 8, { size: 24, w: 800, al: 'center', col: C.faint, ls: 4, a: pr });
      E.txt(c, 'LIFECYCLE', cx, cy + 24, { size: 24, w: 800, al: 'center', col: C.faint, ls: 4, a: pr });
    },
  };

  // ================================================================ KMS AND HSM
  SC.kms = {
    head: 'Keep keys where they {can’t leave}: HSM and KMS',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      // HSM device
      const a0 = S.at(0, 0.6);
      const dimH = k === 2 ? 0.55 : 1;
      E.panel(c, 100, 225, 600, 420, { tint: S.col, glow: k === 0 ? S.col : null, glowA: 0.35, a: a0 * dimH, r: 22 });
      kick(c, 'HARDWARE SECURITY MODULE', 130, 262, S.col, a0 * dimH);
      const box = S.pw(0, 'tamper-resistant', 0.6, 0, back);
      cell(c, 290, 330, 220, 190, '', C.cyan, clamp(box) * dimH, { fillA: 0.12, glow: 0.25, r: 14 });
      E.emoji(c, '🔑', 400, 400, 54, clamp(box) * dimH);
      E.txt(c, 'HSM', 400, 470, { size: 24, w: 800, al: 'center', mono: true, col: C.ink, a: clamp(box) * dimH });
      const flow = S.pw(0, 'uses keys inside', 0.6);
      const u = (t % 1.6) / 1.6;
      E.arrow(c, [[140, 400], [280, 400]], flow, { col: C.mint, lw: 3, a: dimH });
      E.arrow(c, [[520, 450], [660, 450]], flow, { col: C.mint, lw: 3, a: dimH });
      E.txt(c, 'data in', 150, 370, { size: 19, w: 700, col: C.mint, a: flow * dimH });
      E.txt(c, 'result out', 530, 420, { size: 19, w: 700, col: C.mint, a: flow * dimH });
      if (flow >= 1) { E.dot(c, lerp(140, 280, u), 400, 6, C.mint, dimH, 12); E.dot(c, lerp(520, 660, u), 450, 6, C.mint, dimH, 12); }
      const never = S.pw(0, 'never comes out', 0.6);
      // the key tries to leave and bounces back
      const bx = 400 + 80 * Math.sin(t * 2.2);
      if (never > 0) {
        E.cross(c, 560, 560, 16, C.red, never, never * dimH);
        E.txt(c, 'key bytes never leave, not even to an admin', 400, 605, { size: 20, w: 700, al: 'center', col: C.red, a: never * dimH });
        void bx;
      }
      // KMS service
      const pK = S.p(1, 0.6);
      const dimK = k === 2 ? 0.55 : 1;
      E.panel(c, 740, 225, 1080, 420, { tint: C.blue, glow: k === 1 ? C.blue : null, glowA: 0.35, a: pK * dimK, r: 22 });
      kick(c, 'KEY MANAGEMENT SERVICE (KMS): AN API IN FRONT OF HSMS', 770, 262, C.blue, pK * dimK);
      const vendors = [['AWS KMS', 'A W S K M S'], ['Google Cloud KMS', 'Google Cloud'], ['Azure Key Vault', 'Azure'], ['HashiCorp Vault', 'Hashi Corp']];
      vendors.forEach((v, i) => pop(c, 890 + i * 255, 320, v[0], C.blue, S.pw(1, v[1], 0.5, 0, back), { size: 20 }));
      E.txt(c, 'AUDIT LOG', 780, 385, { size: 17, w: 800, col: C.faint, ls: 2, a: S.pw(1, 'checked and logged', 0.5) * dimK });
      const logs = [
        ['10:01:07  orders-svc  Decrypt   key=kek-orders  ', 'ALLOWED', C.mint],
        ['10:01:09  orders-svc  Encrypt   key=kek-orders  ', 'ALLOWED', C.mint],
        ['10:01:12  web-frontend  Decrypt key=kek-orders  ', 'DENIED', C.red],
        ['10:01:15  billing-svc  Decrypt  key=kek-billing ', 'ALLOWED', C.mint],
      ];
      const lg = S.pw(1, 'checked and logged', 0.4);
      logs.forEach((l, i) => {
        const q = clamp(lg * 4 - i);
        if (q <= 0) return;
        cell(c, 770, 405 + i * 56, 1020, 46, '', l[2], q * dimK, { fillA: 0.07 });
        E.txt(c, l[0], 790, 428 + i * 56, { size: 18, w: 600, mono: true, col: C.dim, a: q * dimK });
        E.txt(c, l[1], 1770, 428 + i * 56, { size: 18, w: 800, mono: true, al: 'right', col: l[2], a: q * dimK });
      });
      // the catch
      const pc = S.p(2, 0.6);
      E.panel(c, 100, 680, 1720, 200, { tint: C.red, glow: k === 2 ? C.red : null, glowA: 0.3, a: pc, r: 22 });
      kick(c, 'THE CATCH', 130, 716, C.red, pc);
      cell(c, 180, 745, 220, 90, '', C.orange, pc, { fillA: 0.2 });
      E.emoji(c, '📦', 225, 790, 40, pc);
      E.txt(c, '1 TB of data', 330, 790, { size: 22, w: 800, al: 'center', col: C.orange, a: pc });
      const squeeze = S.pw(2, 'push a terabyte', 0.8);
      E.arrow(c, [[410, 790], [1080, 790]], pc, { col: C.orange, lw: 4, dash: [10, 10], dashOff: -t * 40 });
      cell(c, 1100, 745, 260, 90, 'KMS API', C.blue, pc, { size: 22, w: 800 });
      E.cross(c, 1040, 790, 24, C.red, squeeze, squeeze);
      pop(c, 1590, 750, 'a network round trip per call', C.red, S.pw(2, 'round trip', 0.5, 0, back), { size: 20 });
      pop(c, 1590, 820, 'small size limits', C.red, S.pw(2, 'size limits', 0.5, 0, back), { size: 20 });
      // small packets only
      if (pc > 0) for (let i = 0; i < 3; i++) {
        const v = ((t * 0.6 + i / 3) % 1);
        E.dot(c, lerp(420, 1020, v), 790, 5, C.orange, pc * (1 - squeeze * 0.5), 10);
      }
    },
  };

  // ================================================================ ENVELOPE ENCRYPTION
  SC.envelope = {
    head: '{Envelope encryption}: a data key, wrapped by a key-encryption key',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 4);
      const a0 = S.at(0, 0.6);
      // your app panel
      E.panel(c, 100, 225, 1080, 420, { tint: S.col, glow: k === 0 || k === 2 ? S.col : null, glowA: 0.3, a: a0, r: 22 });
      kick(c, 'YOUR APP (LOCAL)', 130, 262, S.col, a0);
      // KMS panel
      const pK = S.pw(1, 'to the K M S', 0.6);
      E.panel(c, 1240, 225, 580, 420, { tint: C.blue, glow: k === 1 || k === 3 ? C.blue : null, glowA: 0.35, a: pK, r: 22 });
      kick(c, 'KMS / HSM', 1270, 262, C.blue, pK);
      const kekA = S.pw(1, 'key-encryption key', 0.6, 0, back);
      cell(c, 1430, 300, 200, 110, '', C.violet, clamp(kekA), { fillA: 0.14, glow: 0.3 + 0.2 * Math.sin(t * 3) });
      E.emoji(c, '🗝️', 1530, 340, 44, clamp(kekA));
      E.txt(c, 'KEK', 1530, 388, { size: 22, w: 800, al: 'center', mono: true, col: C.ink, a: clamp(kekA) });
      E.txt(c, 'never leaves', 1530, 440, { size: 19, w: 700, al: 'center', col: C.dim, a: S.pw(1, 'never leaves', 0.5) });
      // data → GCM → ciphertext
      const pd = S.at(0.3, 0.6);
      cell(c, 140, 300, 240, 100, '', C.ink, pd, { fillA: 0.06 });
      E.emoji(c, '📄', 180, 350, 40, pd);
      E.txt(c, 'card number', 290, 338, { size: 20, w: 700, al: 'center', a: pd });
      E.txt(c, '4111 1111 …', 290, 368, { size: 18, w: 600, al: 'center', mono: true, col: C.dim, a: pd });
      const dekA = S.pw(0, 'fresh data key', 0.6, 0, back);
      const gcmA = S.pw(0, 'A E S G C M', 0.6, 0, back);
      E.node(c, 520, 300, 220, 100, 'AES-GCM', { col: S.col, a: clamp(gcmA), mono: true, size: 24, sub: 'Lecture 9' });
      E.arrow(c, [[385, 350], [515, 350]], gcmA, { col: S.col, lw: 3 });
      E.arrow(c, [[745, 350], [875, 350]], S.pw(0, 'seal the data', 0.6), { col: S.col, lw: 3 });
      const ctA = S.pw(0, 'seal the data', 0.6, 0.3);
      cell(c, 880, 300, 260, 100, '', C.gold, ctA, { fillA: 0.14 });
      E.txt(c, 'ciphertext + tag', 1010, 338, { size: 20, w: 700, al: 'center', col: C.gold, a: ctA });
      E.txt(c, '9f3a c41e 07b2 …', 1010, 368, { size: 18, w: 600, al: 'center', mono: true, col: C.dim, a: ctA });
      // the DEK: born under GCM, travels to KMS, comes back wrapped
      const go = S.pw(1, 'Send only', 1.2, 0, ease.inOut);
      const ret = S.pw(1, 'which never leaves', 1.0, 0.2, ease.inOut);
      const forget = S.pw(2, 'forget the plaintext key', 0.6);
      const dekX0 = 630, dekY0 = 520;
      if (dekA > 0 && ret < 1) {
        const x = lerp(dekX0, 1330, go), y = lerp(dekY0, 520, go);
        E.emoji(c, '🔑', x, y, 46 * (0.7 + 0.3 * clamp(dekA)), clamp(dekA) * (1 - ret));
        E.txt(c, 'DEK  32 B', x, y + 44, { size: 19, w: 800, al: 'center', mono: true, col: S.col, a: clamp(dekA) * (1 - ret) });
      }
      // plaintext DEK stays in memory until forgotten
      if (go > 0) {
        const aM = (1 - forget) * clamp(go * 3);
        E.emoji(c, '🔑', dekX0, dekY0, 40, aM * 0.7);
        E.txt(c, 'DEK in memory', dekX0, dekY0 + 42, { size: 18, w: 700, al: 'center', col: C.dim, a: aM });
        E.cross(c, dekX0, dekY0, 28, C.red, forget, forget * (1 - S.p(3, 0.5)));
        E.txt(c, 'forgotten', dekX0, dekY0 + 42, { size: 18, w: 700, al: 'center', col: C.red, a: forget * (1 - S.p(3, 0.5)) });
      }
      if (go > 0.95) E.arrow(c, [[1330, 480], [1430, 400]], clamp((go - 0.95) * 20), { col: C.violet, lw: 2, dash: [6, 6] });
      if (ret > 0) {
        const x = lerp(1330, 1010, ret), y = lerp(520, 560, ret);
        wrappedKey(c, x, y, C.violet, clamp(ret * 2) * (1 - S.pw(2, 'Store', 0.6)));
        E.txt(c, 'wrapped DEK', x, y + 50, { size: 18, w: 700, al: 'center', col: C.violet, a: clamp(ret * 2) * (1 - S.pw(2, 'Store', 0.6)) });
      }
      // the stored record
      const st = S.pw(2, 'Store', 0.7, 0, back);
      E.txt(c, '← STORED RECORD', 1450, 760, { size: 19, w: 800, col: C.faint, ls: 3, a: clamp(st) });
      const segs = [['wrapped DEK (40 B)', 360, C.violet], ['KEK id', 180, C.blue], ['nonce (12 B)', 200, C.cyan], ['ciphertext + tag', 560, C.gold]];
      let sx = 130;
      segs.forEach((sg, i) => {
        const q = clamp(st * 1.4 - i * 0.12);
        cell(c, sx, 725, sg[1] - 8, 70, sg[0], sg[2], q, { size: 19, w: 700, fillA: 0.18 });
        sx += sg[1];
      });
      // beat 3: read path
      const rd = S.p(3, 0.6);
      if (rd > 0) {
        E.arrow(c, [[310, 720], [310, 660], [1300, 660], [1330, 620]], rd, { col: C.mint, lw: 3, a: rd });
        E.txt(c, 'unwrap', 820, 640, { size: 19, w: 700, al: 'center', col: C.mint, a: rd });
      }
      pop(c, 960, 850, '= hybrid encryption (Lecture 12), KMS key instead of RSA', C.mint, S.pw(3, 'hybrid encryption', 0.5, 0, back), { size: 20 });
    },
  };

  // ================================================================ ENVELOPE IN JAVA
  SC.javaenv = {
    head: 'Envelope encryption in {Java} 21',
    draw(c, S) {
      const a0 = S.at(0, 0.6);
      const k = cur(S, 3);
      const hl = {};
      const sets = [[0, 1, 2, 3], [7, 8, 9, 10, 11, 12, 13, 14, 15], [16]];
      sets[k].forEach((i) => { hl[i] = S.col; });
      const rv = reveal(S, JV_ENV, [5, 16, 18], k, 2.4);
      E.codeCard(c, JV_ENV, 90, 215, 1140, { size: 17, title: 'Envelope.java', hl, hlW: 1100, col: S.col, glow: true, a: a0, reveal: rv });
      note(c, 1270, 215, 560, 'the KEK stays in the KMS', 'your code only sees wrap / unwrap', C.blue, S.pw(0, 'small interface', 0.5, 0, back), k === 0);
      note(c, 1270, 345, 560, 'AAD binds the record', 'moved to another row: tag fails', C.cyan, S.pw(1, 'associated data', 0.5, 0, back), k === 1);
      note(c, 1270, 475, 560, 'only 32 bytes travel', 'the data never leaves the app', S.col, S.pw(2, 'Only the key', 0.5, 0, back), k === 2);
      const pk = S.pw(2, 'key wrap', 0.6, 0, back);
      if (pk > 0) {
        E.codeCard(c, JV_KW, 1270, 615, 560, { size: 16, title: 'TestKms.wrap (AES key wrap)', col: C.violet, a: clamp(pk), hl: { 0: C.violet }, hlW: 520 });
      }
    },
  };

  // ================================================================ WHY ENVELOPES WIN
  SC.shred = {
    head: 'Why envelopes {win}',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      const cols = [100, 690, 1280];
      const W = 540;
      const heads = [['BULK DATA STAYS LOCAL', C.cyan], ['ONE KEY, ONE OBJECT', C.gold], ['CRYPTO-SHREDDING', C.pink]];
      heads.forEach((h, i) => {
        const p = S.p(i, 0.6);
        const on = k === i;
        E.panel(c, cols[i], 225, W, 640, { tint: h[1], glow: on ? h[1] : null, glowA: 0.4, a: p * (on ? 1 : 0.6), r: 22 });
        kick(c, h[0], cols[i] + 30, 262, h[1], p * (on ? 1 : 0.6));
      });
      // 1: big data on the left stays; tiny keys fly to the KMS
      const p0 = S.p(0, 0.6) * (k === 0 ? 1 : 0.6);
      E.cyl(c, 250, 440, 150, 160, { col: C.cyan, label: 'your data', fillP: 0.85, a: p0 });
      cell(c, 440, 360, 160, 90, 'KMS', C.blue, p0, { size: 24, w: 800 });
      for (let i = 0; i < 4; i++) {
        const v = ((t * 0.5 + i / 4) % 1);
        E.emoji(c, '🔑', lerp(330, 470, v), lerp(500, 440, v), 22, p0 * Math.sin(v * Math.PI));
      }
      E.txt(c, '32-byte keys go over the network', 370, 700, { size: 21, w: 700, al: 'center', col: C.ink, a: p0 });
      E.txt(c, 'gigabytes never do', 370, 735, { size: 21, w: 700, al: 'center', col: C.dim, a: p0 });
      // 2: grid of objects, each with its own key; one leaks
      const p1 = S.p(1, 0.6) * (k === 1 ? 1 : 0.6);
      const leak = S.pw(1, 'one leaked key', 0.6);
      for (let r = 0; r < 4; r++) for (let q = 0; q < 5; q++) {
        const i = r * 5 + q;
        const x = 735 + q * 92, y = 310 + r * 92;
        const bad = i === 7;
        cell(c, x, y, 78, 78, '', bad && leak > 0.5 ? C.red : C.gold, p1, { fillA: bad && leak > 0.5 ? 0.35 : 0.12, glow: bad ? leak : 0 });
        E.emoji(c, bad && leak > 0.5 ? '🔓' : '🔒', x + 39, y + 39, 30, p1);
      }
      E.txt(c, 'a leaked DEK opens 1 object, not 20', 960, 720, { size: 21, w: 700, al: 'center', col: C.red, a: leak * p1 });
      // 3: per-customer KEK destroyed
      const p2 = S.p(2, 0.6);
      const del = S.pw(2, 'destroy one', 0.8);
      E.emoji(c, '🗝️', 1550, 345, 50, p2 * (1 - 0.7 * del));
      E.txt(c, "customer 42's KEK", 1550, 395, { size: 20, w: 700, al: 'center', mono: true, col: C.violet, a: p2 });
      E.cross(c, 1550, 345, 34, C.red, del, del);
      const items = [['row 1', 1340], ['row 2', 1460], ['row 3', 1580], ['backup', 1700]];
      items.forEach((it, i) => {
        const x = it[1], y = 470;
        const gone = clamp(del * 1.6 - i * 0.15);
        cell(c, x - 50, y, 100, 110, '', mixc(C.pink, '#4a515d', gone), p2, { fillA: 0.14 });
        E.emoji(c, i === 3 ? '💾' : '📦', x, y + 38, 32, p2 * (1 - 0.5 * gone));
        E.txt(c, it[0], x, y + 88, { size: 17, w: 700, al: 'center', col: C.dim, a: p2 });
        E.arrow(c, [[1550, 410], [x, y - 4]], p2 * (1 - gone), { col: C.violet, lw: 1.5, dash: [5, 6], head: false });
      });
      E.txt(c, 'wrapped DEKs can never be opened again', 1550, 650, { size: 20, w: 700, al: 'center', col: C.pink, a: S.pw(2, 'even in backups', 0.6) });
      pop(c, 1550, 750, 'crypto-shredding', C.pink, S.pw(2, 'crypto shredding', 0.5, 0, back), { size: 26 });
    },
  };

  // ================================================================ ROTATION
  SC.rotate = {
    head: 'Rotation: a {new key version}, old ones still decrypt',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 4);
      // reasons
      const rs = [['on a schedule', 'schedule'], ['after a suspected leak', 'suspected leak'], ['before GCM’s 2^32 random nonces', 'two to the thirty-two']];
      rs.forEach((r, i) => pop(c, 400 + i * 560, 250, r[0], S.col, S.pw(0, r[1], 0.5, 0, back), { size: 22, dim: k === 0 ? 1 : 0.6 }));
      // keyring
      const pR = S.p(1, 0.6);
      E.panel(c, 100, 310, 520, 470, { tint: S.col, a: pR, r: 22, glow: k === 1 ? S.col : null, glowA: 0.3 });
      kick(c, 'KEYRING', 130, 347, S.col, pR);
      const reenc = S.p(2, 3.2, 0.4, ease.inOut);
      const retire = S.pw(2, 'retired', 0.5);
      const destroy = S.pw(2, 'destroyed', 0.5);
      // v1
      const v1col = destroy > 0.5 ? '#4a515d' : (retire > 0.5 ? C.orange : C.cyan);
      cell(c, 140, 380, 440, 100, '', v1col, pR, { fillA: 0.12 });
      E.emoji(c, '🔑', 195, 430, 40, pR * (1 - 0.7 * destroy));
      E.txt(c, 'key v1', 240, 415, { size: 24, w: 800, mono: true, col: v1col, a: pR });
      const v1lab = destroy > 0.5 ? 'destroyed' : retire > 0.5 ? 'retired: no data left' : (S.t >= S.b(1) ? 'decrypt only' : 'primary');
      E.txt(c, v1lab, 240, 450, { size: 19, w: 600, col: C.dim, a: pR });
      E.cross(c, 195, 430, 26, C.red, destroy, destroy);
      // v2
      const p2 = S.pw(1, 'version 2', 0.6, 0, back);
      cell(c, 140, 505, 440, 100, '', C.mint, clamp(p2), { fillA: 0.1, glow: 0.3 });
      E.emoji(c, '🔑', 195, 555, 40, clamp(p2));
      E.txt(c, 'key v2', 240, 540, { size: 24, w: 800, mono: true, col: C.ink, a: clamp(p2) });
      E.txt(c, 'primary: all new writes', 240, 575, { size: 19, w: 600, col: C.ink, a: clamp(p2) });
      pop(c, 500, 555, '★', C.gold, clamp(p2), { size: 22 });
      // records
      const pD = S.p(1, 0.6);
      E.panel(c, 660, 310, 1160, 470, { tint: C.blue, a: pD, r: 22, glow: k === 2 ? C.blue : null, glowA: 0.3 });
      kick(c, 'STORED CIPHERTEXTS', 690, 347, C.blue, pD);
      const N = 12;
      for (let i = 0; i < N; i++) {
        const col = i % 3, row = Math.floor(i / 3);
        const x = 700 + col * 370, y = 380 + row * 95;
        const isNew = i >= 9;
        const q = isNew ? S.pw(1, 'for writes', 0.5, (i - 9) * 0.35) : pD;
        const flipped = !isNew && reenc * 9 > i;
        const v = isNew || flipped ? 2 : 1;
        const cc = v === 2 ? C.mint : C.cyan;
        cell(c, x, y, 340, 75, '', cc, q, { fillA: 0.12, glow: flipped && reenc * 9 - i < 1 ? 0.8 : 0 });
        cell(c, x + 12, y + 14, 66, 47, 'v' + v, cc, q, { size: 20, w: 800, fillA: 0.3 });
        E.txt(c, 'user ' + (101 + i) + ' email', x + 96, y + 38, { size: 19, w: 600, mono: true, col: C.dim, a: q });
      }
      // re-encrypt sweep
      if (reenc > 0 && reenc < 1) {
        const i = Math.min(8, Math.floor(reenc * 9));
        const x = 700 + (i % 3) * 370, y = 380 + Math.floor(i / 3) * 95;
        E.gear(c, x + 315, y + 37, 20, t * 4, C.gold, 1);
      }
      E.txt(c, 're-encrypt job', 1690, 347, { size: 19, w: 700, al: 'right', col: C.gold, a: S.p(2, 0.5) * (1 - S.p(3, 0.5)) });
      // beat 3
      pop(c, 560, 840, 'rotate a KEK: rewrap the data keys (fast)', C.mint, S.pw(3, 'rewraps', 0.5, 0, back), { size: 21 });
      pop(c, 1370, 840, 'leaked DEK: re-encrypt its data', C.red, S.pw(3, 'leaked data key', 0.5, 0, back), { size: 21 });
    },
  };

  // ================================================================ KEY ID IN JAVA
  SC.javarot = {
    head: 'A {key ID} in every ciphertext',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const k = cur(S, 3);
      const hl = {};
      const sets = [[7, 8], [12, 13, 14, 15, 16, 17], [7]];
      sets[k].forEach((i) => { hl[i] = S.col; });
      const rv = reveal(S, JV_ROT, [10, 21, 21], k, 2.6);
      E.codeCard(c, JV_ROT, 90, 212, 1010, { size: 16, lh: 1.5, title: 'Keyring.java', hl, hlW: 975, col: S.col, glow: true, a: a0, reveal: rv });
      // byte layout
      const pL = S.pw(0, 'format byte', 0.6);
      E.panel(c, 1130, 212, 700, 300, { tint: S.col, a: pL, r: 22 });
      kick(c, 'CIPHERTEXT LAYOUT', 1160, 250, S.col, pL);
      const segs = [['01', 'format', 70, C.gold, 'format byte'], ['00000002', 'key ID', 150, C.mint, 'key I D'], ['nonce', '12 B', 140, C.cyan, null], ['ciphertext', '', 170, C.blue, null], ['tag', '16 B', 100, C.violet, null]];
      let x = 1160;
      segs.forEach((sg, i) => {
        const q = sg[4] ? S.pw(0, sg[4], 0.5, 0, back) : S.pw(0, 'key I D', 0.5, 0.3 + i * 0.12, back);
        cell(c, x, 285, sg[2] - 6, 70, sg[0], sg[3], clamp(q), { size: sg[0].length > 6 ? 16 : 19, w: 700, fillA: 0.22, glow: (i < 2 && k === 2) ? 0.7 : 0 });
        E.txt(c, sg[1], x + (sg[2] - 6) / 2, 378, { size: 17, w: 700, al: 'center', col: C.dim, a: clamp(q) });
        x += sg[2];
      });
      // header bracket
      const hb = S.pw(2, 'header', 0.5);
      E.arrow(c, [[1160, 410], [1374, 410]], hb, { col: C.gold, lw: 2, head: false });
      E.txt(c, '5 B header', 1267, 440, { size: 19, w: 800, al: 'center', col: C.gold, a: hb });
      E.txt(c, '5 + 12 + 16 = 33 B overhead', 1640, 440, { size: 20, w: 800, al: 'center', col: C.ink, a: S.pw(2, '33', 0.5) });
      // keyring lookup
      const pk = S.pw(1, 'looks that key up', 0.6);
      E.panel(c, 1130, 540, 700, 230, { tint: C.mint, a: S.p(1, 0.6), r: 22, glow: k === 1 ? C.mint : null, glowA: 0.3 });
      kick(c, 'DECRYPT: LOOK UP BY ID', 1160, 578, C.mint, S.p(1, 0.6));
      const ids = [['v1', C.cyan, 'old data'], ['v2', C.mint, 'primary']];
      ids.forEach((d, i) => {
        const on = i === 1 ? pk : 0;
        cell(c, 1180 + i * 320, 610, 280, 120, '', d[1], S.p(1, 0.6), { fillA: 0.12 + 0.08 * on, glow: 0.5 * on });
        E.emoji(c, '🔑', 1230 + i * 320, 670, 36, S.p(1, 0.6));
        E.txt(c, 'key ' + d[0], 1280 + i * 320, 655, { size: 22, w: 800, mono: true, col: on > 0.5 ? C.ink : d[1], a: S.p(1, 0.6) });
        E.txt(c, d[2], 1280 + i * 320, 690, { size: 18, w: 600, col: C.ink, a: S.p(1, 0.6) });
      });
      if (pk > 0) E.arrow(c, [[1265, 360], [1265, 470], [1620, 520], [1620, 606]], pk, { col: C.mint, lw: 2.5, dash: [6, 6], dashOff: -t * 30, a: 1 - S.p(2, 0.4) });
      pop(c, 1480, 820, "Google's Tink: the same 5-byte prefix", S.col, S.pw(2, 'Tink', 0.5, 0, back), { size: 22 });
    },
  };

  // ================================================================ CRYPTO AGILITY
  SC.agility = {
    head: 'The format byte buys {crypto agility}',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      const a0 = S.at(0, 0.6);
      E.panel(c, 100, 225, 760, 420, { tint: S.col, a: a0, r: 22, glow: k <= 1 ? S.col : null, glowA: 0.3 });
      kick(c, 'FORMAT REGISTRY (ONE PLACE IN THE CODE)', 130, 262, S.col, a0);
      const f1 = S.pw(1, 'Format 1', 0.5, 0, back);
      const f2 = S.pw(1, 'Format 2', 0.5, 0, back);
      cell(c, 140, 300, 120, 90, '01', C.gold, clamp(f1), { size: 30, w: 800, fillA: 0.25 });
      E.txt(c, '→  AES-256-GCM', 290, 345, { size: 28, w: 800, mono: true, col: C.ink, a: clamp(f1) });
      cell(c, 140, 420, 120, 90, '02', C.mint, clamp(f2), { size: 30, w: 800, fillA: 0.25 });
      E.txt(c, '→  the next algorithm', 290, 465, { size: 28, w: 800, mono: true, col: C.mint, a: clamp(f2) });
      E.txt(c, 'readers accept 01 and 02; writers emit 02', 140, 580, { size: 22, w: 700, col: C.dim, a: S.pw(1, 'readers accept both', 0.5) });
      // migration bar
      const pm = S.pw(1, 'while data migrates', 0.5);
      E.panel(c, 900, 225, 920, 420, { tint: C.blue, a: pm, r: 22 });
      kick(c, 'STORED DATA, MIGRATING', 930, 262, C.blue, pm);
      const mig = clamp((S.t - S.w(1, 'while data migrates')) / 6);
      for (let i = 0; i < 40; i++) {
        const r = Math.floor(i / 10), q = i % 10;
        const done = mig * 40 > i;
        cell(c, 940 + q * 86, 300 + r * 80, 74, 64, done ? '02' : '01', done ? C.mint : C.gold, pm, { size: 18, w: 700, fillA: done ? 0.28 : 0.14 });
      }
      // algorithms age
      const pa = S.p(2, 0.6);
      E.panel(c, 100, 680, 1720, 190, { tint: C.red, a: pa, r: 22, glow: k === 2 ? C.red : null, glowA: 0.3 });
      kick(c, 'ALGORITHMS AGE', 130, 716, C.red, pa);
      const old = [['MD5', 'M D 5'], ['SHA-1', 'Shah 1'], ['DES', 'D E S'], ['RC4', 'R C 4']];
      old.forEach((o, i) => {
        const p = S.pw(2, o[1], 0.5, 0, back);
        const x = 260 + i * 260;
        pop(c, x, 790, o[0], C.red, p, { size: 26, mono: true });
        E.arrow(c, [[x - 60, 790], [x + 60, 790]], S.pw(2, 'had to go', 0.4, i * 0.1), { col: C.red, lw: 4, head: false });
      });
      const nx = S.pw(2, 'the last', 0.6, 0, back);
      E.arrow(c, [[1250, 790], [1420, 790]], nx, { col: C.gold, lw: 3 });
      pop(c, 1600, 790, "today's won't be the last", C.gold, nx, { size: 24 });
      void t;
    },
  };

  // ================================================================ WHERE SECRETS LEAK
  SC.secrets = {
    head: 'Where {secrets} leak',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 4);
      const tops = S.p(0, 0.6);
      const tok = [['🔑', 'encryption keys'], ['🎫', 'API tokens'], ['🗄️', 'DB passwords'], ['✍️', 'signing keys']];
      tok.forEach((q, i) => {
        const p = S.p(0, 0.5, 0.2 + i * 0.25, back);
        if (p <= 0) return;
        E.emoji(c, q[0], 220 + i * 460, 250, 34, clamp(p) * (k === 0 ? 1 : 0.6));
        E.txt(c, q[1], 255 + i * 460, 250, { size: 22, w: 700, col: C.ink, a: clamp(p) * (k === 0 ? 1 : 0.6) });
      });
      void tops;
      const W = 840, H = 270;
      const box = (x, y, title, col, p, on) => {
        E.panel(c, x, y, W, H, { tint: col, a: p * (on ? 1 : 0.6), r: 20, glow: on ? col : null, glowA: 0.35 });
        kick(c, title, x + 28, y + 36, col, p * (on ? 1 : 0.6));
      };
      // git history
      const pg = S.pw(1, 'Code', 0.6);
      box(100, 300, 'GIT HISTORY', S.col, pg, k === 1);
      const commits = [['a41f', 'add payment client', '+ API_KEY = "9f3a…c41e"', C.red], ['b7c2', 'oops, remove key', '- API_KEY = "9f3a…c41e"', C.mint], ['c9e0', 'read key from env', '+ System.getenv("API_KEY")', C.dim]];
      const still = S.pw(1, 'after you delete it', 0.5);
      if (still > 0) cell(c, 160, 352, 460, 58, '', C.red, still * 0.8, { fillA: 0.08, glow: 0.3 + 0.2 * Math.sin(t * 4) });
      commits.forEach((cm, i) => {
        const q = clamp(pg * 3 - i);
        const y = 365 + i * 66;
        E.dot(c, 145, y + 10, 8, S.col, q, 10);
        if (i < 2) E.arrow(c, [[145, y + 20], [145, y + 56]], q, { col: S.col, lw: 2, head: false });
        E.txt(c, cm[0] + '  ' + cm[1], 170, y, { size: 18, w: 700, mono: true, col: C.ink, a: q });
        E.txt(c, cm[2], 170, y + 25, { size: 17, w: 600, mono: true, col: cm[3], a: q });
      });
      E.txt(c, 'still in history', 740, 389, { size: 19, w: 800, al: 'right', col: C.red, a: still });
      // logs
      const pl = S.pw(1, 'Logs', 0.6);
      box(980, 300, 'LOGS', C.orange, pl, k === 1);
      const lines = ['INFO  POST /charge 200 12ms', 'DEBUG headers={Authorization: Bearer eyJhbG…}', 'INFO  POST /charge 200 9ms'];
      lines.forEach((l, i) => {
        const q = clamp(pl * 3 - i);
        cell(c, 1010, 360 + i * 66, 780, 50, '', i === 1 ? C.red : C.orange, q, { fillA: i === 1 ? 0.2 : 0.06, glow: i === 1 ? 0.5 * (0.5 + 0.5 * Math.sin(t * 4)) : 0 });
        E.txt(c, l, 1025, 386 + i * 66, { size: 17, w: 600, mono: true, col: i === 1 ? C.ink : C.dim, a: q });
      });
      // image layers
      const pi = S.pw(2, 'Images', 0.6);
      box(100, 600, 'CONTAINER IMAGE LAYERS', C.blue, pi, k === 2);
      const layers = [['layer 1  FROM base', C.dim], ['layer 2  COPY secret.env', C.red], ['layer 3  RUN rm secret.env', C.mint]];
      layers.forEach((l, i) => {
        const q = clamp(pi * 3 - i);
        const y = 805 - i * 62;
        cell(c, 130, y, 500, 52, '', i === 1 ? C.red : C.blue, q, { fillA: i === 1 ? 0.22 : 0.1 });
        E.txt(c, l[0], 150, y + 27, { size: 18, w: 600, mono: true, col: l[1] === C.dim ? C.ink : l[1], a: q });
      });
      E.txt(c, 'deleted on top,', 660, 760, { size: 19, w: 700, col: C.red, a: S.pw(2, 'still in the earlier one', 0.5) });
      E.txt(c, 'still in layer 2', 660, 790, { size: 19, w: 700, col: C.red, a: S.pw(2, 'still in the earlier one', 0.5) });
      // CI and crash dumps
      const pc = S.pw(2, 'output', 0.6);
      box(980, 600, 'CI OUTPUT, CRASH DUMPS', C.pink, pc, k === 2);
      E.emoji(c, '⚙️', 1060, 720, 44, pc);
      E.txt(c, '$ echo $DEPLOY_TOKEN', 1110, 700, { size: 18, w: 600, mono: true, col: C.dim, a: pc });
      E.txt(c, 'printed in a build log', 1110, 730, { size: 18, w: 600, col: C.dim, a: pc });
      E.emoji(c, '💥', 1060, 800, 40, pc);
      E.txt(c, 'heap dump: keys in memory', 1110, 800, { size: 18, w: 600, col: C.dim, a: pc });
      // beat 3: rotate it
      const pr = S.p(3, 0.6, 0, back);
      if (pr > 0) {
        c.save(); c.translate(960, 600); c.scale(0.8 + 0.2 * pr, 0.8 + 0.2 * pr);
        E.panel(c, -420, -90, 840, 180, { tint: C.gold, glow: C.gold, glowA: 0.8, a: clamp(pr), r: 26, fill: 'rgba(10,13,18,0.95)' });
        E.txt(c, 'Leaked? Rotate it.', 0, -24, { size: 44, w: 800, al: 'center', col: C.gold, a: clamp(pr) });
        E.txt(c, "deleting the commit doesn't un-leak it", 0, 36, { size: 24, w: 600, al: 'center', col: C.dim, a: clamp(pr) });
        c.restore();
      }
    },
  };

  // ================================================================ KEYSTORE
  SC.keystore = {
    head: 'Inject secrets at {runtime}',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 4);
      const a0 = S.at(0, 0.6);
      const dimF = k >= 1 ? 0.6 : 1;
      E.node(c, 120, 230, 380, 100, 'secret manager', { col: S.col, a: a0 * dimF, size: 24, sub: 'Vault, cloud secret store', icon: '🗄️' });
      E.node(c, 120, 360, 380, 100, 'mounted file', { col: S.col, a: S.pw(0, 'mounted file', 0.5) * dimF, size: 24, sub: 'tmpfs, read-only', icon: '📁' });
      E.node(c, 1000, 290, 420, 110, 'app at startup', { col: C.mint, a: a0 * dimF, size: 26, sub: 'reads it into memory', icon: '🚀' });
      const fl = S.pw(0, 'at runtime', 0.8);
      E.arrow(c, [[505, 280], [995, 330]], fl, { col: S.col, lw: 3, a: dimF });
      E.arrow(c, [[505, 410], [995, 360]], S.pw(0, 'mounted file', 0.8), { col: S.col, lw: 3, a: dimF });
      if (fl >= 1) { const u = (t % 1.5) / 1.5; E.emoji(c, '🔑', lerp(520, 980, u), lerp(282, 328, u), 22, dimF); }
      const nb = S.pw(0, 'mounted file', 0.5, 0.6);
      E.cross(c, 1550, 300, 22, C.red, nb, nb * dimF);
      E.txt(c, 'not in code', 1590, 300, { size: 22, w: 700, col: C.red, a: nb * dimF });
      E.cross(c, 1550, 370, 22, C.red, nb, nb * dimF);
      E.txt(c, 'not in the image', 1590, 370, { size: 22, w: 700, col: C.red, a: nb * dimF });
      // code card
      const pc = S.p(1, 0.6);
      const hl = {};
      if (k === 1) { hl[0] = C.gold; hl[1] = C.gold; hl[4] = S.col; }
      if (k === 2) { hl[3] = S.col; hl[5] = S.col; hl[8] = S.col; }
      const rv = k <= 1 ? reveal(S, JV_KS, [0, 5], 1, 2.0) : reveal(S, JV_KS, [5, 10], 1, 2.4);
      E.codeCard(c, JV_KS, 90, 490, 1360, { size: 17, title: 'LoadKey.java', hl, hlW: 1320, col: S.col, glow: true, a: pc, reveal: k === 0 ? 0 : (k >= 3 ? 1e9 : rv) });
      note(c, 1480, 490, 350, 'char[] password', 'wiped after use', S.col, S.pw(2, 'password', 0.5, 0, back), k === 2);
      note(c, 1480, 625, 350, 'PKCS 11 KeyStore', 'HSM: key stays inside', C.gold, S.pw(3, 'H S M', 0.5, 0, back), k === 3);
    },
  };

  // ================================================================ DON'T ROLL YOUR OWN
  SC.rollown = {
    head: "Don't {roll your own} crypto",
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 2);
      const p0 = S.p(0, 0.6, 0, back);
      c.save(); c.translate(400, 520); c.scale(0.8 + 0.2 * p0, 0.8 + 0.2 * p0);
      E.panel(c, -290, -290, 580, 580, { tint: C.red, glow: C.red, glowA: 0.4, a: clamp(p0) * (k === 0 ? 1 : 0.65), r: 26 });
      E.emoji(c, '🛠️', 0, -120, 100, clamp(p0));
      E.txt(c, 'MyCipher.java', 0, 10, { size: 32, w: 800, al: 'center', mono: true, col: C.ink, a: clamp(p0) });
      E.txt(c, 'MyProtocol.java', 0, 60, { size: 32, w: 800, al: 'center', mono: true, col: C.ink, a: S.pw(0, 'protocols', 0.5) });
      E.cross(c, 150, -150, 50, C.red, S.pw(0, 'roll your own', 0.6), 1);
      E.txt(c, 'home-made = unreviewed', 0, 200, { size: 24, w: 700, al: 'center', col: C.red, a: clamp(p0) });
      c.restore();
      const traps = [['ECB mode', 'E C B', 'Lecture 7'], ['reused nonce', 'reused nonces', 'Lecture 9'], ['padding oracle', 'padding oracles', 'Lecture 7'], ['timing leak', 'timing leaks', 'Lecture 5'], ['alg: none', 'alg none', 'Lecture 14']];
      const pk = S.p(1, 0.6);
      E.txt(c, 'TRAPS FROM THIS COURSE', 760, 250, { size: 19, w: 800, col: S.col, ls: 3, a: pk });
      E.txt(c, 'YOUR TESTS', 1440, 250, { size: 19, w: 800, col: C.mint, ls: 3, a: pk, al: 'center' });
      E.txt(c, 'AN ATTACKER', 1690, 250, { size: 19, w: 800, col: C.red, ls: 3, a: pk, al: 'center' });
      traps.forEach((tr, i) => {
        const p = S.pw(1, tr[1], 0.5, 0, back);
        if (p <= 0) return;
        const y = 290 + i * 110;
        cell(c, 760, y, 560, 90, '', S.col, clamp(p), { fillA: 0.12 });
        E.txt(c, tr[0], 790, y + 32, { size: 26, w: 800, mono: true, col: C.ink, a: clamp(p) });
        E.txt(c, tr[2], 790, y + 64, { size: 18, w: 600, col: C.dim, a: clamp(p) });
        E.check(c, 1440, y + 45, 26, C.mint, S.pw(1, 'Each passed', 0.4, i * 0.1), clamp(p));
        E.cross(c, 1690, y + 45, 22, C.red, S.pw(1, 'Each passed', 0.4, 0.5 + i * 0.1), clamp(p));
      });
      void t;
    },
  };

  // ================================================================ CHOOSING A LIBRARY
  SC.library = {
    head: 'Choose a {high-level library}',
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 4);
      const colX = [100, 690, 1280], W = 540;
      // Tink
      const pT = S.p(0, 0.6);
      const onT = k <= 1;
      E.panel(c, colX[0], 225, W, 640, { tint: S.col, glow: onT ? S.col : null, glowA: 0.4, a: pT * (onT ? 1 : 0.6), r: 22 });
      kick(c, 'GOOGLE TINK', colX[0] + 30, 262, S.col, pT);
      E.txt(c, 'described, not runnable here', colX[0] + 30, 292, { size: 17, w: 600, col: C.faint, a: pT });
      cell(c, colX[0] + 30, 320, W - 60, 150, '', S.col, pT, { fillA: 0.1 });
      E.txt(c, 'Aead', colX[0] + 55, 352, { size: 24, w: 800, mono: true, col: S.col, a: pT });
      E.txt(c, 'encrypt(plaintext, associatedData)', colX[0] + 55, 397, { size: 18, w: 600, mono: true, col: C.ink, a: S.pw(0, 'encrypt', 0.5) });
      E.txt(c, 'decrypt(ciphertext, associatedData)', colX[0] + 55, 435, { size: 18, w: 600, mono: true, col: C.ink, a: S.pw(0, 'decrypt', 0.5) });
      const pH = S.pw(1, 'Keyset Handle', 0.6);
      cell(c, colX[0] + 30, 500, W - 60, 200, '', C.violet, pH, { fillA: 0.1 });
      E.txt(c, 'KeysetHandle', colX[0] + 55, 532, { size: 24, w: 800, mono: true, col: C.violet, a: pH });
      ['key 1', 'key 2', 'key 3  ★ primary'].forEach((s, i) => {
        cell(c, colX[0] + 55, 560 + i * 44, 300 + (i === 2 ? 120 : 0), 36, '', i === 2 ? C.gold : C.violet, pH, { fillA: i === 2 ? 0.25 : 0.12 });
        E.txt(c, s, colX[0] + 75, 579 + i * 44, { size: 18, w: 700, mono: true, col: C.ink, a: pH });
      });
      pop(c, colX[0] + W / 2, 750, 'picks nonces, adds key IDs', S.col, S.pw(1, 'picks nonces', 0.5, 0, back), { size: 19 });
      pop(c, colX[0] + W / 2, 810, 'ready to rotate', S.col, S.pw(1, 'ready to rotate', 0.5, 0, back), { size: 19 });
      // libsodium
      const pS = S.p(2, 0.6);
      const onS = k === 2;
      E.panel(c, colX[1], 225, W, 640, { tint: C.orange, glow: onS ? C.orange : null, glowA: 0.4, a: pS * (onS ? 1 : 0.6), r: 22 });
      kick(c, 'LIBSODIUM', colX[1] + 30, 262, C.orange, pS);
      E.txt(c, 'C, with bindings for many languages', colX[1] + 30, 292, { size: 17, w: 600, col: C.faint, a: pS });
      ['crypto_secretbox_easy', 'crypto_box_easy', 'crypto_sign', 'crypto_pwhash'].forEach((f, i) => {
        const q = S.p(2, 0.4, 0.2 + i * 0.2);
        cell(c, colX[1] + 30, 330 + i * 80, W - 60, 62, f, C.orange, q, { size: 20, w: 700, fillA: 0.12 });
      });
      E.para(c, 'a few calls, with the safe choices already made', colX[1] + 30, 690, W - 60, { size: 22, w: 700, col: C.ink, a: S.p(2, 0.5, 0.8), lh: 1.3 });
      // JCA wrapper
      const pJ = S.p(3, 0.6);
      const onJ = k === 3;
      E.panel(c, colX[2], 225, W, 640, { tint: C.mint, glow: onJ ? C.mint : null, glowA: 0.4, a: pJ * (onJ ? 1 : 0.6), r: 22 });
      kick(c, 'PLAIN JCA', colX[2] + 30, 262, C.mint, pJ);
      E.txt(c, 'one small class owns the choices', colX[2] + 30, 292, { size: 17, w: 600, col: C.faint, a: pJ });
      cell(c, colX[2] + 60, 330, W - 120, 210, '', C.mint, pJ, { fillA: 0.12, glow: 0.4 });
      E.txt(c, 'FieldCrypto', colX[2] + W / 2, 365, { size: 26, w: 800, al: 'center', mono: true, col: C.ink, a: pJ });
      ['AES-GCM, 256-bit', 'random 12-byte nonces', 'format byte + key ID'].forEach((s, i) => E.txt(c, s, colX[2] + W / 2, 415 + i * 38, { size: 19, w: 600, al: 'center', col: C.ink, a: pJ }));
      const callers = ['orders', 'billing', 'profile'];
      callers.forEach((s, i) => {
        const x = colX[2] + 90 + i * 180;
        cell(c, x - 70, 700, 140, 56, s, C.dim, pJ, { size: 18, fillA: 0.06 });
        E.arrow(c, [[x, 695], [x, 548]], pJ, { col: C.mint, lw: 2 });
      });
      E.txt(c, 'call seal / open, never Cipher', colX[2] + W / 2, 800, { size: 20, w: 700, al: 'center', col: C.dim, a: pJ });
      void t;
    },
  };

  // ================================================================ CHEAT SHEET
  SC.cheat = {
    head: 'Which {primitive}? The course as a cheat sheet',
    draw(c, S) {
      const rows = [
        ['Random tokens, IDs, keys', 'SecureRandom', 'Lecture 2', 0, 'Secure Random'],
        ['Fingerprint, checksum', 'SHA-256', 'Lecture 3', 0, 'Shah 256'],
        ['Tag with a shared key', 'HMAC-SHA256', 'Lecture 5', 0, 'H mack'],
        ['Encrypt data', 'AES-GCM, ChaCha20-Poly1305', 'Lecture 9', 1, 'A E S G C M'],
        ['Store passwords', 'Argon2id, bcrypt, PBKDF2', 'Lecture 10', 1, 'Argon'],
        ['Agree a key', 'X25519, then HKDF', 'Lectures 10–11', 2, 'X twenty'],
        ['Encrypt to a recipient', 'RSA-OAEP hybrid', 'Lecture 12', 2, 'R S A O A E P'],
        ['Prove who signed', 'Ed25519', 'Lecture 14', 2, 'Signing'],
        ['Secure a connection', 'TLS 1.3', 'Lecture 16', 3, 'T L S'],
        ['Lots of data, KMS key', 'Envelope encryption', 'Lecture 26', 3, 'envelopes'],
      ];
      const k = cur(S, 4);
      const a0 = S.at(0, 0.5);
      E.table(c, 150, 220, [{ w: 560 }, { w: 640 }, { w: 420 }], rows.map((r) => {
        const p = S.pw(r[3], r[4], 0.5);
        return { cells: [r[0], r[1], r[2]], a: p, dy: (1 - p) * 12, hl: r[3] === k ? S.col : null, hlA: 0.14, cellCols: [C.ink, r[3] === k ? S.col : C.ink, C.dim] };
      }), { header: ['IF YOU NEED…', 'USE', 'SEE'], rh: 60, size: 24, a: a0 });
    },
  };

  // ================================================================ WHERE YOU'LL MEET IT
  SC.meet = {
    head: "Where you'll {meet} it",
    draw(c, S) {
      const t = S.t;
      const k = cur(S, 3);
      const items = [
        ['☁️', 'Cloud KMS, secret managers', 'database passwords and encryption keys, fetched at runtime and audited', 0, 'K M Ss', 'kms:Decrypt  ALLOWED'],
        ['🔁', 'CI pipelines', 'secrets masked in logs, scoped to one environment, short-lived', 1, 'C I pipelines', 'DEPLOY_TOKEN = ***'],
        ['📝', 'Encrypted config', 'config files holding wrapped values that only the KMS can open', 2, 'config files', 'db_password: ENC[…]'],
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
        ['🗝️', 'KEK in a KMS', 'the key-encryption key never leaves the HSM', C.cyan, 'Keep the kek'],
        ['✉️', 'Envelopes', 'seal data locally with a fresh data key; store it wrapped', C.gold, 'seal data'],
        ['🏷️', 'Key ID in every ciphertext', 'rotate by version; a format byte gives agility', C.pink, 'key I D'],
        ['🚫', 'Secrets out of code', 'not in git, logs or images; leaked means rotate', C.violet, 'out of code'],
        ['📚', "Don't roll your own", 'Tink, libsodium, or one safe JCA wrapper', C.blue, 'roll your own'],
      ];
      items.forEach((it, i) => {
        const p = back(clamp((t - S.w(0, it[4]) + 0.3) / 0.6));
        if (p <= 0) return;
        const y = 220 + i * 132;
        c.save(); c.translate(960, y + 56); c.scale(0.85 + 0.15 * p, 0.85 + 0.15 * p);
        E.panel(c, -820, -58, 1640, 116, { tint: it[3], glow: it[3], glowA: 0.5, a: clamp(p), r: 22 });
        E.emoji(c, it[0], -740, 0, 50, clamp(p));
        E.txt(c, it[1], -660, -20, { size: 22, w: 800, col: it[3], ls: 3, a: clamp(p) });
        E.txt(c, it[2], -660, 20, { size: 26, w: 700, a: clamp(p) });
        c.restore();
      });
    },
  };
})();
