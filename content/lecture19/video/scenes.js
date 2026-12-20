/* Lecture 19 video scenes (Tokens, Identity & Passkeys). Registered with LV.def(19); see tools/video/README.md.
   Each scene: draw(c, S, E). S = scene clock. Every frame is a pure function of S.t. */
(function () {
  'use strict';
  const SC = window.LV.def(19);
  const E = window.ENGINE;
  const { C, clamp, lerp, ease, rgba } = E;
  const back = ease.back;
  // RFC 7515 Appendix A.3 (ES256 JWS); checked with JDK 21 in /tmp/crypto-l17/JwsVerify.java
  const R_HEX = '0ed1215379636c483c2f7f155807d402a3b228033af97c7e17819ac3169ea665';
  const S_HEX = 'c50a07d38c3c70e5d8f12daf084a5480a66590c5f293509a8f3f7f8a83a354d5';
  // RFC 7636 Appendix B (PKCE S256); checked in /tmp/crypto-l17/Pkce.java
  const VERIFIER = 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk';
  const CHALLENGE = 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM';

  function pop(c, x, y, p, fn) {
    if (p <= 0) return;
    c.save(); c.translate(x, y); c.scale(0.7 + 0.3 * p, 0.7 + 0.3 * p); c.translate(-x, -y);
    fn(clamp(p));
    c.restore();
  }
  function lesson(c, x, y, w, label, text, col, a, size) {
    if (a <= 0) return;
    E.panel(c, x, y, w, 76, { tint: col, glow: col, glowA: 0.6 * a, a, r: 38 });
    const lw = E.txt(c, label, x + 34, y + 38, { size: 22, w: 800, col, ls: 3, a });
    E.txt(c, text, x + 34 + lw + 24, y + 38, { size: size || 26, w: 700, a });
  }
  // A token drawn as coloured segments joined by dots; returns nothing. segs: [[text, col]]
  function token(c, segs, x, y, size, a) {
    if (a <= 0) return;
    let cx = x;
    segs.forEach((s, i) => {
      if (i > 0) cx += E.txt(c, '.', cx, y, { size, w: 800, mono: true, col: C.ink, a });
      cx += E.txt(c, s[0], cx, y, { size, w: 700, mono: true, col: s[1], a: a * (s[2] == null ? 1 : s[2]) });
    });
  }
  function label(c, s, x, y, col, a, al) { E.txt(c, s, x, y, { size: 18, w: 800, col, ls: 3, a, al: al || 'left' }); }

  // ================================================================ TITLE
  SC.title = {
    noHeader: true,
    draw(c, S) {
      const pk = S.at(0.1, 0.8);
      E.txt(c, 'CRYPTOGRAPHY FOR PROGRAMMERS  ·  LECTURE 19', E.W / 2, 220 - (1 - pk) * 10, { size: 24, w: 700, al: 'center', col: C.cyan, ls: 6, a: pk });
      const pt = back(S.at(0.3, 0.9));
      c.save(); c.translate(E.W / 2, 350); c.scale(0.85 + 0.15 * pt, 0.85 + 0.15 * pt);
      E.txt(c, 'Tokens, Identity & Passkeys', 0, 0, { size: 100, w: 800, al: 'center', grad: [C.cyan, C.violet, C.pink], a: clamp(pt), glow: 26, glowCol: rgba(C.violet, 0.5) });
      c.restore();
      const ul = S.at(1.0, 1.2, ease.inOut);
      c.save();
      const g = c.createLinearGradient(E.W / 2 - 480, 0, E.W / 2 + 480, 0);
      g.addColorStop(0, rgba(C.cyan, 0)); g.addColorStop(0.5, rgba(C.violet, 0.9)); g.addColorStop(1, rgba(C.pink, 0));
      c.fillStyle = g; c.fillRect(E.W / 2 - 480 * ul, 410, 960 * ul, 3);
      c.restore();
      const ps = S.at(1.2, 0.9);
      E.txt(c, 'the crypto inside every login', E.W / 2, 455 + (1 - ps) * 10, { size: 34, w: 500, al: 'center', col: C.dim, a: ps, ls: 1 });
      // beat 0: a token
      const p0 = S.p(0, 0.7, 0.3);
      const d0 = 1 - 0.5 * S.p(1, 0.6);
      if (p0 > 0) {
        E.panel(c, 260, 540, 1400, 130, { tint: C.cyan, a: p0 * d0, r: 22 });
        label(c, 'A SIGNED TICKET', 290, 574, C.cyan, p0 * d0);
        token(c, [['eyJhbGciOiJFUzI1NiJ9', C.orange], ['eyJzdWIiOiJib2IifQ', C.violet], ['DtEhU3ljbEg8L38V…', C.gold]], 290, 624, 30, p0 * d0);
        E.txt(c, 'who you are, what you may do', 1630, 574, { size: 20, w: 600, al: 'right', col: C.dim, a: S.pw(0, 'who you are', 0.5) * d0 });
      }
      // beat 1: four topics
      const topics = [['signed', 'JWS', C.orange, 'signed'], ['encrypted', 'JWE', C.orange, 'encrypted'], ['bound to a key', 'DPoP', C.pink, 'bound to a key'], ['passkeys', 'WebAuthn', C.violet, 'passkeys']];
      topics.forEach((tp, i) => {
        const pi = S.pw(1, tp[3], 0.5, 0, back);
        pop(c, 400 + i * 375, 790, pi, (a) => E.node(c, 400 + i * 375 - 160, 730, 320, 120, tp[0], { col: tp[2], sub: tp[1], a, size: 26 }));
      });
    },
  };

  // ================================================================ JWS + ES256
  SC.jws = {
    head: 'JWS, and the {ES256} signature format',
    draw(c, S) {
      const a0 = S.at(0, 0.6);
      E.panel(c, 110, 215, 1700, 120, { tint: C.orange, a: a0 });
      label(c, 'JWS COMPACT  ·  RFC 7515', 140, 248, C.orange, a0);
      token(c, [['eyJhbGciOiJFUzI1NiJ9', C.orange], ['eyJpc3MiOiJqb2UiLA0K…', C.violet], ['DtEhU3ljbEg8L38VWAfU…', C.gold]], 140, 296, 28, a0);
      E.txt(c, 'header . payload . signature', 1780, 248, { size: 18, w: 600, al: 'right', col: C.dim, a: a0 });
      // beat 1: raw r || s
      const p1 = S.p(1, 0.6);
      if (p1 > 0) {
        const hot = S.pw(3, 'P1363', 0.5);
        E.panel(c, 110, 370, 820, 330, { tint: C.gold, glow: C.mint, glowA: 0.5 * hot, a: p1 });
        label(c, 'WHAT JOSE SENDS  ·  64 BYTES', 140, 404, C.gold, p1);
        const pr = S.pw(1, 'r, then s', 0.5);
        E.panel(c, 140, 435, 370, 160, { tint: C.cyan, a: pr, r: 12 });
        E.txt(c, 'r  ·  32 bytes', 160, 462, { size: 18, w: 800, col: C.cyan, a: pr });
        for (let i = 0; i < 4; i++) E.txt(c, R_HEX.slice(i * 16, i * 16 + 16), 160, 496 + i * 28, { size: 20, w: 600, mono: true, a: pr });
        const ps = S.pw(1, '32 bytes each', 0.5);
        E.panel(c, 530, 435, 370, 160, { tint: C.pink, a: ps, r: 12 });
        E.txt(c, 's  ·  32 bytes', 550, 462, { size: 18, w: 800, col: C.pink, a: ps });
        for (let i = 0; i < 4; i++) E.txt(c, S_HEX.slice(i * 16, i * 16 + 16), 550, 496 + i * 28, { size: 20, w: 600, mono: true, a: ps });
        E.txt(c, 'fixed width, no structure ("P1363" format)', 520, 650, { size: 20, w: 600, al: 'center', col: C.dim, a: ps });
      }
      // beat 2: DER
      const p2 = S.p(2, 0.6);
      if (p2 > 0) {
        E.panel(c, 990, 370, 820, 330, { tint: C.red, a: p2 });
        label(c, 'WHAT SHA256withECDSA WANTS  ·  DER, 71 BYTES', 1020, 404, C.red, p2);
        const rows = [
          ['30 45', 'SEQUENCE, 69 bytes follow', C.orange],
          ['02 20  0ed12153…a665', 'INTEGER r, 32 bytes', C.cyan],
          ['02 21  00 c50a07d3…54d5', 'INTEGER s, 33 bytes (leading 00)', C.pink],
        ];
        rows.forEach((r, i) => {
          const pi = clamp((S.t - S.b(2) - 0.3 - i * 0.4) / 0.5);
          E.txt(c, r[0], 1020, 465 + i * 70, { size: 22, w: 700, mono: true, col: r[2], a: pi });
          E.txt(c, r[1], 1020, 497 + i * 70, { size: 17, w: 500, col: C.dim, a: pi });
        });
        E.txt(c, 'tags and lengths; size varies (about 70 to 72)', 1400, 670, { size: 20, w: 600, al: 'center', col: C.dim, a: S.pw(2, 'tags and lengths', 0.5) });
      }
      // beat 3: result
      const p3 = S.p(3, 0.6);
      if (p3 > 0) {
        E.panel(c, 110, 730, 1700, 150, { tint: C.mint, a: p3 });
        E.cross(c, 170, 775, 30, C.red, S.pw(3, 'throws', 0.5), 1);
        E.rich(c, [['SHA256withECDSA', C.red, 700], ['  +  raw 64 bytes   →   SignatureException', C.ink, 600]], 210, 775, { size: 24, a: p3 });
        const pf = S.pw(3, 'P1363', 0.5);
        E.check(c, 170, 838, 30, C.mint, pf, 1);
        E.rich(c, [['SHA256withECDSAinP1363Format', C.mint, 700], ['  +  raw 64 bytes   →   verifies', C.ink, 600]], 210, 838, { size: 24, a: pf });
      }
    },
  };

  // ================================================================ JWS CODE
  SC.jwscode = {
    head: 'Verifying a {JWS} by hand',
    draw(c, S) {
      const a0 = S.at(0, 0.6);
      const lines = [
        'String[] p = jws.split("\\\\.");',
        'String header = new String(B64URL.decode(p[0]), UTF_8);',
        '// real code: parse the JSON, require alg == "ES256"',
        'if (!header.contains("\\"alg\\":\\"ES256\\"")) return false;',
        'byte[] input = (p[0] + "." + p[1]).getBytes(US_ASCII);',
        'byte[] sig = B64URL.decode(p[2]);       // 64 bytes: r || s',
        'Signature v = Signature.getInstance(',
        '        "SHA256withECDSAinP1363Format");',
        'v.initVerify(issuerKey);                 // P-256, from the JWKS',
        'v.update(input);',
        'return v.verify(sig);                    // act on it',
      ];
      const hl = {};
      const on = (k) => S.p(k, 0.3) > 0 && (k === 3 || S.p(k + 1, 0.3) < 1);
      if (on(0)) { hl[0] = C.orange; hl[1] = C.orange; hl[2] = C.orange; hl[3] = C.orange; }
      if (on(1)) hl[4] = C.violet;
      if (on(2)) { hl[5] = C.gold; hl[6] = C.gold; hl[7] = C.gold; hl[8] = C.gold; hl[9] = C.gold; hl[10] = C.mint; }
      E.codeCard(c, lines, 90, 215, 1130, { a: a0, size: 21, title: 'JwsVerify.java', col: C.orange, glow: true, hl, hlW: 1100 });
      // right: the parts
      const p1 = S.p(1, 0.6);
      if (p1 > 0) {
        E.panel(c, 1260, 215, 560, 250, { tint: C.violet, a: p1 });
        label(c, 'SIGNING INPUT', 1290, 250, C.violet, p1);
        E.txt(c, 'eyJhbGciOiJFUzI1NiJ9', 1290, 300, { size: 22, w: 700, mono: true, col: C.orange, a: p1 });
        E.txt(c, '.eyJpc3MiOiJqb2UiLA0K…', 1290, 340, { size: 22, w: 700, mono: true, col: C.violet, a: p1 });
        E.para(c, 'the base64url text itself, not re-encoded JSON', 1290, 390, 500, { size: 18, w: 500, col: C.dim, a: S.pw(1, 'exactly as received', 0.5) });
      }
      const p3 = S.p(3, 0.6);
      if (p3 > 0) {
        E.panel(c, 1260, 495, 560, 300, { tint: C.mint, glow: C.mint, glowA: 0.4 * p3, a: p3 });
        label(c, 'OUTPUT  ·  RFC 7515 A.3', 1290, 530, C.mint, p3);
        E.txt(c, 'verify: true', 1290, 580, { size: 26, w: 800, mono: true, col: C.mint, a: p3 });
        E.txt(c, '{"iss":"joe",', 1290, 630, { size: 20, w: 600, mono: true, a: p3 });
        E.txt(c, ' "exp":1300819380,', 1290, 664, { size: 20, w: 600, mono: true, a: p3 });
        E.txt(c, ' "http://example.com/is_root":true}', 1290, 698, { size: 20, w: 600, mono: true, a: p3 });
        E.txt(c, 'claims read only after verify', 1290, 752, { size: 18, w: 600, col: C.dim, a: p3 });
      }
      lesson(c, 90, 690, 1130, 'ES256', 'JOSE sends raw r || s: use ...inP1363Format', C.gold, S.pw(2, 'Decode the signature', 0.5), 25);
    },
  };

  // ================================================================ JWE
  SC.jwe = {
    head: '{JWE}: a wrapped key plus AEAD',
    draw(c, S) {
      const a0 = S.at(0, 0.6);
      const parts = [['header', C.orange], ['encrypted key', C.pink], ['IV', C.cyan], ['ciphertext', C.violet], ['tag', C.mint]];
      E.panel(c, 110, 215, 1700, 120, { tint: C.orange, a: a0 });
      label(c, 'JWE COMPACT  ·  RFC 7516  ·  FIVE PARTS', 140, 248, C.orange, a0);
      let x = 140;
      parts.forEach((pt, i) => {
        const pi = S.pw(0, 'five parts', 0.4, i * 0.15);
        const w = E.measure(c, pt[0], 22, 700) + 40;
        E.chip(c, x + w / 2, 296, pt[0], { col: pt[1], size: 22, a: pi });
        x += w + 12;
        if (i < 4) { E.txt(c, '.', x - 7, 296, { size: 30, w: 800, al: 'center', a: pi }); x += 10; }
      });
      const hot = (k) => S.p(k, 0.4) * (1 - 0.5 * S.p(k + 1, 0.4));
      // beat 1: key wrapping
      const p1 = S.p(1, 0.6);
      if (p1 > 0) {
        const a = p1 * (1 - 0.4 * S.p(3, 0.5));
        E.panel(c, 110, 370, 820, 300, { tint: C.pink, glow: C.pink, glowA: 0.3 * hot(1), a });
        label(c, '1  WRAP A FRESH KEY  (alg)', 140, 404, C.pink, a);
        const pk = S.pw(1, 'fresh content key', 0.5, 0, back);
        pop(c, 230, 490, pk, (aa) => E.chip(c, 230, 490, 'random CEK', { col: C.gold, size: 22, a: aa * a }));
        E.arrow(c, [[320, 490], [420, 490]], S.pw(1, 'wrapped', 0.5), { col: C.pink, lw: 2.5, a });
        E.node(c, 430, 445, 230, 90, 'RSA-OAEP', { col: C.pink, sub: "recipient's public key", a: S.pw(1, 'wrapped', 0.5) * a });
        E.arrow(c, [[662, 490], [740, 490]], S.pw(1, 'RSA-OAEP', 0.5), { col: C.pink, lw: 2.5, a });
        E.chip(c, 820, 490, 'enc. key', { col: C.pink, size: 20, a: S.pw(1, 'RSA-OAEP', 0.5) * a });
        E.para(c, 'Lecture 12: public-key crypto only for a short random key', 140, 600, 760, { size: 19, w: 500, col: C.dim, a: S.pw(1, 'hybrid encryption', 0.5) * a });
      }
      // beat 2: AEAD
      const p2 = S.p(2, 0.6);
      if (p2 > 0) {
        const a = p2 * (1 - 0.4 * S.p(3, 0.5));
        E.panel(c, 990, 370, 820, 300, { tint: C.violet, glow: C.violet, glowA: 0.3 * hot(2), a });
        label(c, '2  ENCRYPT THE CLAIMS  (enc)', 1020, 404, C.violet, a);
        const ins = [['CEK', C.gold, 455], ['IV', C.cyan, 505], ['claims', C.ink, 555], ['AAD = header', C.orange, 605]];
        ins.forEach((it, i) => {
          const pi = S.pw(2, i < 3 ? 'encrypts the claims' : 'associated data', 0.4, i * 0.12);
          E.chip(c, 1110, it[2], it[0], { col: it[1], size: 18, a: pi * a, hollow: i === 2 });
          E.arrow(c, [[1200, it[2]], [1290, 530]], pi, { col: rgba(C.violet, 0.6), lw: 2, head: 0, a });
        });
        E.node(c, 1295, 485, 210, 90, 'AES-GCM', { col: C.violet, sub: 'AEAD, Lecture 9', a: S.pw(2, 'AES-GCM', 0.5) * a });
        const po = S.pw(2, 'associated data', 0.5);
        E.arrow(c, [[1507, 530], [1580, 530]], po, { col: C.violet, lw: 2.5, a });
        E.chip(c, 1680, 505, 'ciphertext', { col: C.violet, size: 18, a: po * a });
        E.chip(c, 1680, 555, 'tag', { col: C.mint, size: 18, a: po * a });
      }
      // beat 3: header + allowlist
      const p3 = S.p(3, 0.6);
      if (p3 > 0) {
        E.codeCard(c, ['{ "alg": "RSA-OAEP-256",', '  "enc": "A256GCM",', '  "kid": "2026-12" }'], 110, 700, 620, { a: p3, size: 22, title: 'protected header', col: C.orange, hl: { 0: C.pink, 1: C.violet }, hlW: 580 });
        const pl = S.pw(3, 'Allow only', 0.5);
        lesson(c, 780, 740, 1030, 'ALLOWLIST', 'accept only the alg + enc pairs you configured', C.orange, pl, 25);
      }
    },
  };

  // ================================================================ JWKS
  SC.jwks = {
    head: '{kid}, JWKS and key rotation',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const d2 = 1 - 0.45 * S.p(2, 0.5);
      // JWKS document
      E.codeCard(c, [
        '{ "keys": [',
        '  { "kid": "k1", "kty": "EC", "crv": "P-256",',
        '    "x": "f83OJ3D2…", "y": "x_FEzRu9…" },',
        '  { "kid": "k2", "kty": "EC", "crv": "P-256",',
        '    "x": "MKBCTNIc…", "y": "4Etl6SRW…" } ] }',
      ], 990, 215, 820, { a: a0 * d2, size: 20, title: 'https://idp.example/.well-known/jwks.json', col: C.orange, hl: S.pw(1, 'picks a key', 0.3) > 0 ? { 3: C.mint, 4: C.mint } : {}, hlW: 780 });
      // token header
      const p1 = S.p(1, 0.6);
      E.codeCard(c, ['{ "alg": "ES256", "kid": "k2" }'], 110, 260, 620, { a: p1 * d2, size: 22, title: 'token header', col: C.mint, hl: { 0: C.mint }, hlW: 580 });
      if (p1 > 0) {
        const pa = S.pw(1, 'picks a key', 0.8, 0, ease.inOut);
        E.arrow(c, [[732, 315], [860, 315], [860, 400], [985, 400]], pa, { col: C.mint, lw: 3, a: d2, glow: 10 });
        const pn = S.pw(1, 'never brings', 0.5);
        E.panel(c, 110, 420, 760, 150, { tint: C.red, a: pn * d2 });
        E.txt(c, '"jku": "https://evil.example/keys"', 140, 465, { size: 22, w: 700, mono: true, col: C.red, a: pn * d2 });
        E.txt(c, '"jwk": { attacker\'s own key }', 140, 510, { size: 22, w: 700, mono: true, col: C.red, a: pn * d2 });
        E.cross(c, 820, 487, 34, C.red, S.pw(1, 'URL to fetch', 0.5), d2);
        E.txt(c, 'ignored', 760, 545, { size: 18, w: 700, col: C.red, a: S.pw(1, 'URL to fetch', 0.5) * d2, al: 'right' });
      }
      // beat 2: rotation timeline
      const p2 = S.p(2, 0.6);
      if (p2 > 0) {
        E.panel(c, 110, 610, 1700, 270, { tint: C.gold, a: p2 });
        label(c, 'ROTATION', 140, 644, C.gold, p2);
        const x0 = 360, x1 = 1760, y1 = 715, y2 = 790;
        E.txt(c, 'k1', 300, y1, { size: 22, w: 800, mono: true, col: C.orange, a: p2, al: 'right' });
        E.txt(c, 'k2', 300, y2, { size: 22, w: 800, mono: true, col: C.mint, a: p2, al: 'right' });
        const X = (f) => lerp(x0, x1, f);
        const g = (f) => clamp((t - S.b(2) - 0.3) / 3.5) >= f;
        const bar = (fa, fb, y, col, lab, a) => {
          const pr = clamp((clamp((t - S.b(2) - 0.3) / 3.5) - fa) / (fb - fa));
          if (pr <= 0) return;
          E.panel(c, X(fa), y - 20, (X(fb) - X(fa)) * pr, 40, { tint: col, fill: rgba(col, a), r: 10, a: p2 });
          if (pr > 0.6) E.txt(c, lab, X(fa) + 16, y, { size: 17, w: 700, col: C.ink, a: p2 });
        };
        bar(0, 0.45, y1, C.orange, 'k1 signs', 0.45);
        bar(0.45, 0.8, y1, C.orange, 'k1 still in JWKS (old tokens)', 0.15);
        bar(0.2, 0.45, y2, C.mint, 'k2 published', 0.15);
        bar(0.45, 1, y2, C.mint, 'k2 signs', 0.45);
        const marks = [[0.2, 'publish new'], [0.45, 'switch signing'], [0.8, 'drop old after max token lifetime']];
        marks.forEach((m) => {
          if (!g(m[0])) return;
          E.arrow(c, [[X(m[0]), 680], [X(m[0]), 825]], 1, { col: rgba(C.gold, 0.6), lw: 1.5, dash: [5, 5], head: 0 });
          E.txt(c, m[1], X(m[0]) + (m[0] > 0.7 ? -8 : 8), 850, { size: 18, w: 600, col: C.gold, a: p2, al: m[0] > 0.7 ? 'right' : 'left' });
        });
      }
    },
  };

  // ================================================================ PASETO
  SC.paseto = {
    head: '{PASETO}: the version picks the algorithm',
    draw(c, S) {
      const a0 = S.at(0, 0.6);
      E.panel(c, 110, 215, 1700, 150, { tint: C.orange, a: a0 });
      label(c, 'A PASETO TOKEN', 140, 250, C.orange, a0);
      const pv = S.pw(0, 'v4 dot public', 0.5);
      token(c, [['v4', C.gold], ['public', C.mint], ['eyJzdWIiOiJib2IiLCJleHAiOi…signature', C.violet, 0.8]], 140, 310, 32, a0);
      E.txt(c, 'version', 158, 348, { size: 16, w: 700, al: 'center', col: C.gold, a: pv });
      E.txt(c, 'purpose', 272, 348, { size: 16, w: 700, al: 'center', col: C.mint, a: pv });
      E.txt(c, 'no alg header to forge', 1780, 250, { size: 20, w: 700, al: 'right', col: C.mint, a: S.pw(1, 'no alg to forge', 0.5) });
      const rows = [
        { cells: ['v4.public', 'signed', 'Ed25519'], k: [0, 'means Ed25519'] },
        { cells: ['v4.local', 'encrypted (symmetric)', 'XChaCha20 + BLAKE2b MAC'], k: [1, 'v4 dot local'] },
        { cells: ['v3.public', 'signed', 'ECDSA P-384'], k: [1, 'Each version'] },
        { cells: ['v3.local', 'encrypted (symmetric)', 'AES-256-CTR + HMAC-SHA384'], k: [1, 'Each version'] },
      ].map((r, i) => {
        const pr = S.pw(r.k[0], r.k[1], 0.5, i >= 2 ? (i - 2) * 0.25 : 0);
        return { cells: r.cells, a: pr, hl: i < 2 ? C.orange : null, hlA: 0.18, cellCols: [i < 2 ? C.gold : C.dim, C.ink, C.mint] };
      });
      E.table(c, 200, 420, [{ w: 340 }, { w: 480 }, { w: 700 }], rows, { header: ['version.purpose', 'what it does', 'fixed suite'], rh: 62, size: 26, a: a0 });
      E.txt(c, 'versions are not negotiated: a verifier set up for v4.public rejects every other prefix', E.W / 2, 800, { size: 22, w: 600, al: 'center', col: C.dim, a: S.pw(1, 'fixes one suite', 0.5) });
    },
  };

  // ================================================================ OAUTH
  SC.oauth = {
    head: 'OAuth 2: the {authorization code} flow',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const cols = [[260, 'Browser', '👤', C.cyan], [960, 'App (client)', '📱', C.gold], [1660, 'Identity provider', '🏛️', C.violet]];
      const d3 = 1 - 0.5 * S.p(3, 0.5);
      cols.forEach((cc) => {
        E.node(c, cc[0] - 150, 215, 300, 90, cc[1], { col: cc[3], icon: cc[2], a: a0, iconSize: 28 });
        E.arrow(c, [[cc[0], 310], [cc[0], 600]], a0, { col: rgba(cc[3], 0.35), lw: 2, dash: [6, 8], head: 0, a: d3 });
      });
      const steps = [
        [0, 'sends the browser', 960, 260, 350, '1  redirect to the provider', C.gold],
        [0, 'identity provider', 260, 1660, 410, '2  …/authorize?client_id=…', C.cyan],
        [1, 'signs in', 1660, 1660, 470, '3  user signs in (password, passkey)', C.violet],
        [1, 'redirects back', 1660, 260, 530, '4  redirect back: ?code=SplxlOBeZQ', C.violet],
        [2, 'trades the code', 960, 1660, 590, '5  POST /token  code  →  access + ID token', C.gold],
      ];
      steps.forEach((st, i) => {
        const p = S.pw(st[0], st[1], 0.7, 0, ease.inOut);
        if (p <= 0) return;
        if (st[2] === st[3]) {
          E.chip(c, st[2], st[4], st[5].slice(3), { col: st[6], size: 18, a: p * d3 });
          return;
        }
        E.arrow(c, [[st[2], st[4]], [st[3], st[4]]], p, { col: st[6], lw: 2.5, a: d3, glow: 8 });
        E.txt(c, st[5], (st[2] + st[3]) / 2, st[4] - 20, { size: 18, w: 700, al: 'center', col: C.ink, a: clamp(p * 2 - 1) * d3 });
        if (i === 4) {
          const u = (t * 0.6) % 1;
          const pt = E.pointAt([[st[2], st[4]], [st[3], st[4]]], u);
          E.dot(c, pt[0], pt[1], 6, C.gold, p * d3, 12);
        }
      });
      // beat 3: the ID token
      const p3 = S.p(3, 0.6);
      if (p3 > 0) {
        E.codeCard(c, ['{ "iss": "https://idp.example",', '  "sub": "248289761001",', '  "aud": "my-app-client-id",', '  "exp": 1767225600,', '  "nonce": "n-0S6_WzA2Mj" }'], 110, 640, 700, { a: p3, size: 20, title: 'ID token payload (a JWS, signed by the provider)', col: C.gold, glow: true, hl: { 0: C.mint, 2: C.mint, 3: C.mint }, hlW: 660 });
        const pa = S.pw(3, 'issuer, audience and expiry', 0.5);
        E.panel(c, 860, 640, 950, 240, { tint: C.gold, a: p3 });
        label(c, 'TWO TOKENS, TWO AUDIENCES', 890, 675, C.gold, p3);
        E.rich(c, [['ID token', C.gold, 800], ['  for the app: who signed in', C.ink, 600]], 890, 725, { size: 24, a: p3 });
        E.rich(c, [['access token', C.cyan, 800], ['  for the API: may be opaque or a JWT', C.ink, 600]], 890, 775, { size: 24, a: p3 });
        E.txt(c, 'verify signature, then iss, aud, exp (and nonce)', 890, 835, { size: 21, w: 700, col: C.mint, a: pa });
      }
    },
  };

  // ================================================================ PKCE
  SC.pkce = {
    head: '{PKCE}: a stolen code is useless',
    draw(c, S) {
      const a0 = S.at(0, 0.6);
      const d1 = 1 - 0.6 * S.p(1, 0.5);
      // beat 0: the code intercepted
      E.panel(c, 110, 215, 1700, 110, { tint: C.gold, a: a0 * d1 });
      E.txt(c, 'redirect back:  myapp://callback?code=SplxlOBeZQ', 140, 270, { size: 24, w: 700, mono: true, a: a0 * d1 });
      const pm = S.pw(0, 'malware grabs', 0.5, 0, back);
      pop(c, 1500, 270, pm, (a) => {
        E.emoji(c, '🦹', 1440, 270, 44, a * d1);
        E.txt(c, 'copies the code', 1480, 270, { size: 22, w: 700, col: C.red, a: a * d1 });
      });
      // beat 1: verifier -> challenge
      const p1 = S.p(1, 0.6);
      if (p1 > 0) {
        E.panel(c, 110, 355, 1700, 230, { tint: C.gold, a: p1 });
        label(c, 'AUTHORIZE REQUEST  ·  code_challenge_method=S256', 140, 390, C.gold, p1);
        const pv = S.pw(1, 'random verifier', 0.5);
        E.txt(c, 'code_verifier', 140, 440, { size: 18, w: 700, col: C.dim, a: pv });
        E.txt(c, VERIFIER, 140, 478, { size: 22, w: 700, mono: true, col: C.gold, a: pv });
        E.txt(c, 'kept by the app', 140, 520, { size: 17, w: 600, col: C.faint, a: pv });
        const ph = S.pw(1, 'hash', 0.6);
        E.arrow(c, [[760, 478], [960, 478]], ph, { col: C.gold, lw: 2.5 });
        E.txt(c, 'SHA-256 → base64url', 860, 448, { size: 16, w: 700, al: 'center', col: C.gold, a: ph });
        const pc = S.pw(1, 'as the challenge', 0.5);
        E.txt(c, 'code_challenge', 990, 440, { size: 18, w: 700, col: C.dim, a: pc });
        E.txt(c, CHALLENGE, 990, 478, { size: 22, w: 700, mono: true, col: C.mint, a: pc });
        E.txt(c, 'sent to the provider', 990, 520, { size: 17, w: 600, col: C.faint, a: pc });
      }
      // beat 2: token request
      const p2 = S.p(2, 0.6);
      if (p2 > 0) {
        const a = p2 * (1 - S.p(3, 0.5));
        E.panel(c, 110, 615, 830, 265, { tint: C.mint, a });
        label(c, 'APP: CODE + VERIFIER', 140, 650, C.mint, a);
        E.para(c, 'provider hashes the verifier, compares it with the stored challenge', 140, 700, 760, { size: 21, w: 600, a });
        E.check(c, 180, 820, 40, C.mint, S.pw(2, 'compares', 0.5), a);
        E.txt(c, 'tokens issued', 230, 820, { size: 26, w: 800, col: C.mint, a: S.pw(2, 'compares', 0.5) * a });
        E.panel(c, 980, 615, 830, 265, { tint: C.red, a: S.pw(2, 'A thief', 0.5) * a });
        label(c, 'THIEF: CODE ONLY', 1010, 650, C.red, S.pw(2, 'A thief', 0.5) * a);
        E.para(c, 'no verifier, and the challenge is a one-way hash of it', 1010, 700, 760, { size: 21, w: 600, a: S.pw(2, 'A thief', 0.5) * a });
        E.cross(c, 1050, 820, 40, C.red, S.pw(2, 'not the verifier', 0.5), a);
        E.txt(c, 'invalid_grant', 1100, 820, { size: 26, w: 800, mono: true, col: C.red, a: S.pw(2, 'not the verifier', 0.5) * a });
      }
      // beat 3: Java
      const p3 = S.p(3, 0.6);
      if (p3 > 0) {
        E.codeCard(c, [
          'byte[] h = MessageDigest.getInstance("SHA-256")',
          '        .digest(verifier.getBytes(US_ASCII));',
          'String challenge = Base64.getUrlEncoder()',
          '        .withoutPadding().encodeToString(h);',
          '// RFC 7636 vector: E9Melhoa2Ow…stw-cM',
        ], 330, 620, 1260, { a: p3, size: 22, title: 'Pkce.java', col: C.gold, glow: true, hl: { 2: C.mint, 3: C.mint }, hlW: 1220 });
      }
    },
  };

  // ================================================================ STATE AND NONCE
  SC.statenonce = {
    head: '{state} and {nonce}',
    draw(c, S) {
      const a0 = S.at(0, 0.6);
      // state
      E.panel(c, 110, 215, 820, 600, { tint: C.gold, a: a0 });
      label(c, 'state  ·  OAUTH 2', 140, 250, C.gold, a0);
      E.txt(c, 'stops cross-site request forgery', 140, 290, { size: 20, w: 600, col: C.dim, a: a0 });
      E.txt(c, 'stored in the session:', 140, 360, { size: 20, w: 600, col: C.dim, a: S.pw(0, 'goes out', 0.5) });
      E.chip(c, 420, 410, 'state = Xa9f2Kq7', { col: C.gold, size: 24, mono: true, a: S.pw(0, 'goes out', 0.5) });
      E.arrow(c, [[420, 440], [420, 520]], S.pw(0, 'come back', 0.6), { col: C.gold, lw: 2.5 });
      E.txt(c, '…/callback?code=…&state=Xa9f2Kq7', 140, 570, { size: 22, w: 700, mono: true, a: S.pw(0, 'come back', 0.5) });
      const pe = S.pw(0, 'unchanged', 0.5);
      E.check(c, 170, 650, 32, C.mint, pe, 1);
      E.txt(c, 'matches the session', 210, 650, { size: 22, w: 700, col: C.mint, a: pe });
      E.cross(c, 170, 720, 32, C.red, S.pw(0, 'forgery', 0.5), 1);
      E.para(c, "attacker's code in your callback: no matching state", 210, 720, 680, { size: 20, w: 600, col: C.red, a: S.pw(0, 'forgery', 0.5) });
      // nonce
      const p1 = S.p(1, 0.6);
      if (p1 > 0) {
        E.panel(c, 990, 215, 820, 600, { tint: C.violet, a: p1 });
        label(c, 'nonce  ·  OPENID CONNECT', 1020, 250, C.violet, p1);
        E.txt(c, 'stops ID token replay', 1020, 290, { size: 20, w: 600, col: C.dim, a: p1 });
        E.chip(c, 1300, 410, 'nonce = n-0S6_WzA2Mj', { col: C.violet, size: 24, mono: true, a: S.pw(1, 'into the ID token', 0.5) });
        E.arrow(c, [[1300, 440], [1300, 500]], S.pw(1, 'signed', 0.6), { col: C.violet, lw: 2.5 });
        E.codeCard(c, ['{ "sub": "248289761001",', '  "nonce": "n-0S6_WzA2Mj" }'], 1020, 510, 760, { a: S.pw(1, 'signed', 0.5), size: 22, title: 'ID token (signed)', col: C.violet, hl: { 1: C.violet }, hlW: 720 });
        const pr = S.pw(1, 'replayed', 0.5);
        E.cross(c, 1050, 760, 32, C.red, pr, 1);
        E.txt(c, 'old token, old nonce: rejected', 1090, 760, { size: 22, w: 700, col: C.red, a: pr });
      }
      lesson(c, 110, 830, 1700, 'BOTH', 'random (Lecture 2), single use, checked by the app on return', C.mint, S.pw(1, 'this login', 0.5), 25);
    },
  };

  // ================================================================ BEARER
  SC.bearer = {
    head: 'Bearer tokens work for {whoever holds them}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      E.node(c, 140, 300, 300, 120, 'Your client', { col: C.cyan, icon: '📱', a: a0 });
      E.node(c, 1480, 420, 300, 140, 'API', { col: C.pink, icon: '🗄️', a: a0 });
      E.chip(c, 290, 470, 'Authorization: Bearer eyJ…', { col: C.gold, size: 18, mono: true, a: S.pw(0, 'bearer tokens', 0.5) });
      const p0 = S.pw(0, 'whoever holds', 0.8, 0, ease.inOut);
      E.arrow(c, [[445, 360], [1475, 470]], p0, { col: C.cyan, lw: 3, glow: 8 });
      E.check(c, 1830, 450, 30, C.mint, p0, 1);
      E.emoji(c, '💵', 960, 340, 48, S.pw(0, 'like cash', 0.5));
      E.txt(c, 'like cash: no name on it', 960, 290, { size: 20, w: 700, al: 'center', col: C.gold, a: S.pw(0, 'like cash', 0.5) });
      const p1 = S.p(1, 0.6);
      if (p1 > 0) {
        E.node(c, 140, 640, 300, 120, 'log file / proxy', { col: C.dim, icon: '📄', a: p1 });
        E.arrow(c, [[290, 530], [290, 635]], S.pw(1, 'Leak it', 0.6), { col: C.red, lw: 2.5, dash: [6, 6], dashOff: -t * 20 });
        const pa = S.pw(1, 'an attacker', 0.5, 0, back);
        pop(c, 760, 700, pa, (a) => E.node(c, 610, 640, 300, 120, 'Attacker', { col: C.red, icon: '🦹', a }));
        const pc = S.pw(1, 'calls the API', 0.8, 0, ease.inOut);
        E.arrow(c, [[915, 700], [1475, 530]], pc, { col: C.red, lw: 3, glow: 8 });
        E.check(c, 1830, 530, 30, C.red, pc, 1);
        E.txt(c, 'accepted until exp', 1630, 610, { size: 22, w: 700, al: 'center', col: C.red, a: S.pw(1, 'until it expires', 0.5) });
        E.txt(c, 'short lifetimes limit the damage; binding prevents it', E.W / 2, 860, { size: 22, w: 600, al: 'center', col: C.dim, a: S.pw(1, 'until it expires', 0.5, 0.5) });
      }
    },
  };

  // ================================================================ DPOP
  SC.dpop = {
    head: 'Sender-constrained tokens: {DPoP} and mTLS',
    draw(c, S) {
      const a0 = S.at(0, 0.6);
      const d3 = 1 - 0.4 * S.p(3, 0.5);
      // client + key
      E.node(c, 110, 215, 300, 120, 'Client', { col: C.cyan, icon: '📱', a: a0 * d3 });
      E.chip(c, 260, 370, 'private key (stays here)', { col: C.gold, size: 18, a: S.pw(0, 'a key the client holds', 0.5) * d3 });
      // proof
      const p1 = S.p(1, 0.6);
      if (p1 > 0) {
        E.codeCard(c, [
          'GET /orders',
          'Authorization: DPoP eyJ…(access token)',
          'DPoP: eyJ…(proof JWT)',
          '   { "htm": "GET", "htu": "https://api.example/orders",',
          '     "iat": 1767225600, "jti": "e1j3V_bKic8" }',
          '   signed with the client key; header carries the public jwk',
        ], 460, 215, 1350, { a: p1 * d3, size: 20, title: 'request (RFC 9449)', col: C.pink, glow: true, hl: { 2: C.pink, 3: C.pink, 4: C.pink }, hlW: 1310 });
      }
      // token binding + checks
      const p2 = S.p(2, 0.6);
      if (p2 > 0) {
        const a = p2 * d3;
        E.panel(c, 110, 560, 830, 220, { tint: C.mint, a });
        label(c, 'API CHECKS', 140, 594, C.mint, a);
        E.txt(c, 'token says  "cnf": { "jkt": "0ZcOCORZ…" }', 140, 640, { size: 20, w: 700, mono: true, a: S.pw(2, 'hash of', 0.5) * d3 });
        E.txt(c, '= SHA-256 thumbprint of the client public key', 140, 676, { size: 18, w: 600, col: C.dim, a: S.pw(2, 'hash of', 0.5) * d3 });
        E.check(c, 160, 735, 28, C.mint, S.pw(2, 'checks the proof', 0.5), d3);
        E.txt(c, 'proof signature, method, URL, fresh iat, unseen jti', 190, 735, { size: 20, w: 700, col: C.mint, a: S.pw(2, 'checks the proof', 0.5) * d3 });
        const ps = S.pw(2, 'stolen token', 0.5);
        E.panel(c, 980, 560, 830, 220, { tint: C.red, a: ps * d3 });
        E.emoji(c, '🦹', 1040, 640, 44, ps * d3);
        E.txt(c, 'stolen token, no private key', 1080, 640, { size: 22, w: 700, col: C.red, a: ps * d3 });
        E.cross(c, 1040, 720, 32, C.red, S.pw(2, 'alone fails', 0.5), d3);
        E.txt(c, "can't sign a proof: 401", 1080, 720, { size: 22, w: 700, col: C.red, a: S.pw(2, 'alone fails', 0.5) * d3 });
      }
      const p3 = S.p(3, 0.6);
      lesson(c, 110, 805, 1700, 'mTLS-BOUND', 'RFC 8705: token holds the client certificate hash, "x5t#S256"', C.cyan, p3, 25);
    },
  };

  // ================================================================ REGISTER
  SC.register = {
    head: 'Passkeys: a {key pair per site}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      // beat 0: password phished vs passkey
      E.panel(c, 110, 215, 1700, 110, { tint: C.violet, a: a0 });
      E.rich(c, [['password', C.red, 800], ['  typed anywhere, so it can be phished', C.ink, 600]], 140, 250, { size: 24, a: a0 });
      E.rich(c, [['passkey', C.mint, 800], ['  a key pair made for exactly one site (the RP ID)', C.ink, 600]], 140, 295, { size: 24, a: S.pw(0, 'key pair', 0.5) });
      const p1 = S.p(1, 0.6);
      if (p1 > 0) {
        E.node(c, 110, 370, 380, 160, 'Authenticator', { col: C.violet, icon: '🔐', sub: 'phone, laptop or security key', a: p1 });
        const pk = S.pw(1, 'creates the pair', 0.5, 0, back);
        pop(c, 300, 600, pk, (a) => {
          E.chip(c, 210, 600, 'private key', { col: C.gold, size: 20, a });
          E.chip(c, 400, 600, 'public key', { col: C.mint, size: 20, a });
        });
        E.txt(c, 'never leaves the device', 210, 650, { size: 18, w: 600, al: 'center', col: C.gold, a: S.pw(1, 'stays on the device', 0.5) });
        const pf = ease.inOut(S.pw(1, 'site stores', 1.0));
        if (pf > 0) E.chip(c, lerp(400, 1400, pf), 600 - Math.sin(pf * Math.PI) * 120, 'public key', { col: C.mint, size: 20, a: clamp(pf * 3) * (1 - clamp((pf - 0.85) / 0.15)) });
        E.arrow(c, [[500, 450], [1150, 450]], S.pw(1, 'site stores', 0.8), { col: rgba(C.mint, 0.6), lw: 2, dash: [6, 6], dashOff: -t * 20 });
        E.txt(c, 'registration: example.com', 825, 425, { size: 18, w: 600, al: 'center', col: C.dim, a: S.pw(1, 'site stores', 0.5) });
        E.node(c, 1160, 370, 650, 160, 'example.com', { col: C.mint, icon: '🌐', a: p1 });
        E.cyl(c, 1300, 560, 200, 150, { col: C.mint, label: 'users', a: S.pw(1, 'site stores', 0.5) });
        E.txt(c, 'credential ID + public key', 1540, 640, { size: 20, w: 700, col: C.mint, a: S.pw(1, 'site stores', 0.5, 0.8) });
      }
      const p2 = S.p(2, 0.6);
      lesson(c, 110, 790, 1700, 'BREACH', 'a leaked database holds no passwords, only public keys', C.violet, p2, 25);
    },
  };

  // ================================================================ LOGIN
  SC.login = {
    head: 'Signing in: {challenge}, origin, signature',
    draw(c, S) {
      const a0 = S.at(0, 0.6);
      const d3 = 1 - 0.45 * S.p(3, 0.5);
      E.node(c, 110, 215, 300, 100, 'Server', { col: C.mint, icon: '🌐', a: a0 * d3 });
      E.node(c, 810, 215, 300, 100, 'Browser', { col: C.cyan, icon: '🧭', a: a0 * d3 });
      E.node(c, 1510, 215, 300, 100, 'Authenticator', { col: C.violet, icon: '🔐', a: a0 * d3 });
      const pc = S.pw(0, 'random challenge', 0.7, 0, ease.inOut);
      E.arrow(c, [[415, 290], [805, 290]], pc, { col: C.mint, lw: 2.5, a: d3 });
      E.chip(c, 610, 350, 'challenge: 32 random bytes', { col: C.mint, size: 18, a: pc * d3 });
      const p1 = S.p(1, 0.6);
      if (p1 > 0) {
        E.codeCard(c, ['clientDataJSON = {', '  "type": "webauthn.get",', '  "challenge": "q3Rk…",', '  "origin": "https://example.com" }'], 600, 390, 640, { a: p1 * d3, size: 20, title: 'built by the browser', col: C.cyan, hl: { 3: C.cyan }, hlW: 600 });
        const ps = S.pw(1, 'signs both', 0.7, 0, ease.inOut);
        E.arrow(c, [[1115, 270], [1505, 270]], ps, { col: C.cyan, lw: 2.5, a: d3 });
        E.panel(c, 1290, 390, 520, 200, { tint: C.violet, a: ps * d3 });
        label(c, 'SIGNS', 1320, 422, C.violet, ps * d3);
        E.txt(c, 'authenticatorData', 1320, 465, { size: 20, w: 700, mono: true, a: ps * d3 });
        E.txt(c, '  (hash of RP ID, flags)', 1320, 497, { size: 17, w: 500, col: C.dim, a: ps * d3 });
        E.txt(c, '|| SHA-256(clientDataJSON)', 1320, 535, { size: 20, w: 700, mono: true, a: ps * d3 });
        E.txt(c, 'with the key for example.com', 1320, 570, { size: 17, w: 600, col: C.violet, a: ps * d3 });
      }
      const p2 = S.p(2, 0.6);
      if (p2 > 0) {
        E.panel(c, 110, 390, 450, 200, { tint: C.mint, a: p2 * d3 });
        label(c, 'SERVER CHECKS', 140, 422, C.mint, p2 * d3);
        ['challenge', 'origin', 'signature'].forEach((w, i) => {
          const pi = S.pw(2, w, 0.4);
          E.check(c, 160, 470 + i * 42, 24, C.mint, pi, d3);
          E.txt(c, ['challenge = the one sent', 'origin + RP ID hash', 'stored public key'][i], 190, 470 + i * 42, { size: 20, w: 600, a: pi * d3 });
        });
      }
      const p3 = S.p(3, 0.6);
      if (p3 > 0) {
        E.panel(c, 110, 630, 1700, 250, { tint: C.red, glow: C.red, glowA: 0.25 * p3, a: p3 });
        label(c, 'PHISHING', 140, 664, C.red, p3);
        E.chip(c, 430, 730, 'https://examp1e.com', { col: C.red, size: 24, mono: true, a: S.pw(3, 'look-alike', 0.5) });
        E.arrow(c, [[620, 730], [780, 730]], S.pw(3, 'no key', 0.5), { col: C.red, lw: 2.5 });
        E.txt(c, 'browser sends origin examp1e.com; no credential is scoped to it', 800, 730, { size: 22, w: 700, a: S.pw(3, 'no key', 0.5) });
        E.cross(c, 180, 820, 32, C.red, S.pw(3, 'nothing to steal', 0.5), 1);
        E.txt(c, 'no secret is typed, and a relayed signature names the wrong origin', 220, 820, { size: 22, w: 700, col: C.mint, a: S.pw(3, 'nothing to steal', 0.5) });
      }
    },
  };

  // ================================================================ SYNCED
  SC.synced = {
    head: '{Synced} passkeys and attestation',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      E.panel(c, 110, 215, 1700, 380, { tint: C.violet, a: a0 });
      const dev = [['📱', 'phone', 420], ['💻', 'laptop', 960], ['📟', 'tablet', 1500]];
      dev.forEach((d, i) => {
        const pi = S.pw(0, 'across your devices', 0.5, i * 0.2, back);
        pop(c, d[2], 360, pi, (a) => {
          E.node(c, d[2] - 130, 290, 260, 140, d[1], { col: C.violet, icon: d[0], a });
          E.chip(c, d[2], 470, 'passkey', { col: C.gold, size: 18, a });
        });
      });
      const pe = S.pw(0, 'end-to-end encrypted', 0.6);
      for (let i = 0; i < 2; i++) {
        E.arrow(c, [[dev[i][2] + 140, 360], [dev[i + 1][2] - 140, 360]], pe, { col: rgba(C.violet, 0.6), lw: 2, dash: [6, 6], dashOff: -t * 20, head: 0 });
      }
      E.txt(c, 'sync provider stores the keys end-to-end encrypted', E.W / 2, 530, { size: 22, w: 700, al: 'center', col: C.violet, a: pe });
      E.txt(c, 'lose a phone, keep the account', E.W / 2, 570, { size: 18, w: 600, al: 'center', col: C.dim, a: S.pw(0, 'losing a phone', 0.5) });
      const p1 = S.p(1, 0.6);
      if (p1 > 0) {
        E.panel(c, 110, 630, 1700, 230, { tint: C.gold, a: p1 });
        label(c, 'ATTESTATION  ·  OPTIONAL', 140, 664, C.gold, p1);
        E.rich(c, [['at registration, the authenticator can add a ', C.ink, 600], ["signature from its maker's key", C.gold, 800]], 140, 720, { size: 24, a: p1 });
        E.txt(c, '"this key was made by model X"; most consumer sites ask for none', 140, 775, { size: 22, w: 600, col: C.dim, a: S.pw(1, 'what model', 0.5) });
        E.txt(c, 'device-bound security keys can prove where the key lives; synced keys move', 140, 820, { size: 20, w: 600, col: C.dim, a: S.pw(1, 'what model', 0.5, 0.8) });
      }
    },
  };

  // ================================================================ COOKIES
  SC.cookies = {
    head: 'Session cookies: {signed} vs {encrypted}',
    draw(c, S) {
      const t = S.t;
      const a0 = S.at(0, 0.6);
      const rows = [
        { cells: ['signed (HMAC, Lecture 5)', 'yes', 'no', 'not before expiry'], k: [0, 'Signed with'], col: C.mint },
        { cells: ['encrypted (AEAD, Lecture 9)', 'no', 'no', 'not before expiry'], k: [1, 'Encrypted with'], col: C.violet },
        { cells: ['random ID, server-side session', 'only the ID', 'no', 'yes: delete it'], k: [1, 'random ID'], col: C.gold },
      ].map((r) => {
        const pr = S.pw(r.k[0], r.k[1], 0.5);
        return { cells: r.cells, a: pr, hl: r.col, hlA: 0.14, cellCols: [r.col, C.ink, C.ink, C.ink] };
      });
      E.table(c, 110, 260, [{ w: 600 }, { w: 330 }, { w: 300 }, { w: 470 }], rows, { header: ['cookie holds', 'client can read?', 'client can edit?', 'server can revoke?'], rh: 76, size: 26, a: a0 });
      E.txt(c, 'session=eyJ1c2VyIjoiYm9iIn0.Vt4Gf…  ←  base64 of {"user":"bob"} + a tag', 140, 640, { size: 22, w: 600, mono: true, col: C.dim, a: S.pw(0, 'anyone can read it', 0.5) });
      lesson(c, 110, 720, 1700, 'ALWAYS', 'HttpOnly, Secure, SameSite; and keep secrets out of signed cookies', C.mint, S.pw(1, 'keep the session', 0.5), 25);
      void t;
    },
  };

  // ================================================================ MEET
  SC.meet = {
    head: "Where you'll {meet it}",
    draw(c, S) {
      const items = [
        ['🔑', '"Sign in with …"', 'OpenID Connect ID tokens', 0, 'Sign in with', C.cyan],
        ['🚪', 'API gateways', 'verify JWTs against a JWKS by kid', 0, 'API gateways', C.orange],
        ['📱', 'Mobile and SPA logins', 'authorization code + PKCE', 1, 'single-page apps', C.gold],
        ['🔐', 'Your login page', 'add passkeys (WebAuthn)', 1, 'passkey button', C.violet],
      ];
      items.forEach((it, i) => {
        const p = S.pw(it[3], it[4], 0.6, 0, back);
        const x = 110 + (i % 2) * 870, y = 230 + Math.floor(i / 2) * 320;
        pop(c, x + 415, y + 130, p, (a) => {
          E.panel(c, x, y, 830, 260, { tint: it[5], glow: it[5], glowA: 0.25, a });
          E.emoji(c, it[0], x + 90, y + 130, 64, a);
          E.txt(c, it[1], x + 170, y + 105, { size: 34, w: 800, col: it[5], a });
          E.txt(c, it[2], x + 170, y + 160, { size: 24, w: 600, a });
        });
      });
    },
  };

  // ================================================================ RECAP
  SC.recap = {
    head: '{Recap}',
    draw(c, S) {
      const lines = [
        ['JOSE', 'pin alg (and enc); kid picks from a trusted JWKS; ES256 is raw r || s', C.orange, 0, 'Pin algorithms'],
        ['ROTATE', 'publish the new key first, retire the old after its tokens expire', C.orange, 0, 'trusted'],
        ['OAUTH', 'PKCE (S256) + state + nonce; verify the ID token, then iss, aud, exp', C.gold, 1, 'PKCE'],
        ['BIND', 'DPoP or mTLS so a stolen token is useless', C.pink, 1, 'bind tokens'],
        ['PASSKEYS', 'per-site key pair, signed challenge, origin-bound', C.violet, 1, 'passkeys'],
      ];
      lines.forEach((l, i) => {
        const p = S.pw(l[3], l[4], 0.6, i === 1 ? 0.6 : 0);
        lesson(c, 110, 220 + i * 128, 1700, l[0], l[1], l[2], p, 26);
      });
    },
  };
})();
