# Cryptography for Programmers: authoring guide

Static site (the same engine as the CS5425 study site). For each lecture there's:
- a **Recap** (cards);
- a **Video** (an animated, narrated mini-lecture);
- a **Quiz**: one Basics set and one Mastery set, 10 questions each.

The **Tests** tab (`content/exams/`) has seven shorter tests, one per part (see the table under Curriculum). Run `node tools/validate.js N` after every change; it must report 0 errors and 0 warnings for your lecture.

```
content/lectures.yaml                       lecture list (title, one-line summary, ready)
content/lectureN/cards.md | video/ | lecture.yaml | quizzes/*.yaml | diagrams/*.svg
content/exams/                              the seven tests (written last, not by lecture agents)
```

## Audience and goal
Software engineers with no crypto background who want to **use crypto correctly in real code**:
- which primitive solves which problem;
- the right Java 21 API;
- where each idea shows up in everyday software;
- the classic ways it goes wrong.

It's a **brief journey** from classical ciphers through symmetric and public-key crypto to post-quantum. **Knowledge as much as needed**: enough to explain the concept and make good engineering decisions, not a maths course. The examples are general developer examples. **No company-specific (Apple/AOS) content.**

## Sources: standard knowledge, carefully
There are no slides. The content comes from well-established, standard knowledge:
- NIST publications (FIPS 197 AES, FIPS 180-4 / 202 SHA-2 / SHA-3, SP 800-38D GCM, SP 800-63B passwords, SP 800-90A DRBGs, FIPS 203/204/205 ML-KEM / ML-DSA / SLH-DSA);
- RFCs (2104 HMAC, 5869 HKDF, 7748 X25519, 8017 RSA PKCS #1, 8032 EdDSA, 8439 ChaCha20-Poly1305, 8446 TLS 1.3, 9106 Argon2, 7519 JWT);
- the OWASP cheat sheets (Password Storage, Cryptographic Storage);
- the JDK 21 API (`java.security`, `javax.crypto`);
- the Google Tink and Bouncy Castle docs;
- well-known textbooks (e.g. *Serious Cryptography*, *Cryptography Engineering*).

Rules:
- **Only teach facts you're confident are correct and stable.** Avoid precise dates, statistics, version numbers or "first ever" claims unless they're textbook-standard (e.g. "a practical SHA-1 collision was shown in 2017" is fine). When unsure, say it in a way that is true without the detail.
- **Verify every Java snippet you show by compiling it** with the installed JDK 21 (`javac` in a scratch dir such as `/tmp/crypto-check/lN/`; your own code only). Show only code that compiles on JDK 21.
  - For Bouncy Castle APIs (Argon2, ML-KEM/ML-DSA on JDK 21), compile against the cached jar `~/.gradle/caches/modules-2/files-2.1/org.bouncycastle/bcprov-jdk18on/1.86/*/bcprov-jdk18on-1.86.jar`. Find it with `find`.
- Name the source family in a quiz explanation when useful ("per NIST SP 800-63B", "RFC 8446").

## Java conventions
- **Java 21** (LTS) is the target. Where a later JDK adds something, give a one-line note:
  - ML-KEM / ML-DSA arrive in later JDKs; on 21 they come from Bouncy Castle;
  - Argon2 isn't in the JDK (Bouncy Castle or Spring Security).
- Use real JCA names: `SecureRandom` (and `getInstanceStrong()`), `MessageDigest.getInstance("SHA-256")`, `Mac.getInstance("HmacSHA256")`, `Cipher.getInstance("AES/GCM/NoPadding")` with `GCMParameterSpec(128, iv)`, `KeyAgreement.getInstance("X25519")`, `Signature.getInstance("Ed25519")`, `MessageDigest.isEqual`, `KeyStore`, `SSLContext`, `HttpClient`, `HexFormat`.
- **Spot-the-bug** questions show short, realistic Java (5–15 lines) with one clear bug, e.g.:
  - `new Random()` for tokens;
  - `Arrays.equals` / `String.equals` on MACs;
  - ECB mode, or a fixed or reused IV/nonce;
  - unsalted SHA-256 passwords;
  - a trust-all `TrustManager`;
  - `alg` taken from the JWT header.

## Curriculum (26 lectures; each lecture's scope; respect the placement rule)

Tracks (shown by the summary prefix in `content/lectures.yaml`):
- **Core**: 1–5, 7–11, 13, 23, 25.
- **Applied** ("Applied:"): 14–20.
- **Deep dive** ("Deep dive:"): 6, 12, 21, 22, 24, 26.

A deep-dive or applied lecture may back-reference any earlier lecture. Core lectures never depend on applied or deep-dive lectures.

### Part 1: Foundations
| # | Lecture | Scope | Light math | Java | Where you'll meet it |
|---|---|---|---|---|---|
| 1 | Secrets Before Computers: Classical Ciphers | (unchanged, see the existing lecture) | | | |
| 2 | Security Goals, Attackers & Randomness | (unchanged) | | | |
| 3 | Hash Functions | (existing) **plus one card: Merkle trees**: a tree of hashes, the root commits to every leaf, an inclusion proof is log₂(n) sibling hashes; used by Git-like stores, Certificate Transparency, blockchains (named only) | log₂(n) proof size | `MessageDigest` over concatenated child hashes | Sync and dedup systems, transparency logs |
| 4 | MACs: Proving a Message Wasn't Changed | (unchanged) | | | |

### Part 2: Symmetric crypto
| # | Lecture | Scope | Light math | Java | Where you'll meet it |
|---|---|---|---|---|---|
| 5 | Symmetric Encryption: Block & Stream Ciphers | (unchanged) | | | |
| 6 | Inside AES & ChaCha20 | **Deep dive.** Confusion and diffusion; the AES state (4×4 bytes); one round: SubBytes (the S-box; built from inversion in GF(2⁸), intuition only), ShiftRows, MixColumns, AddRoundKey; 10/12/14 rounds; the key schedule; AES-NI hardware; table-based software AES can leak through cache timing (one line; it's introduced here); ChaCha20: the 4×4 word state (constants, key, counter, nonce), the ARX quarter-round, 20 rounds, why it's fast without AES hardware | Bytes, XOR, rotations, a GF(2⁸) "multiply by 2" (xtime) | A toy AES-128 one-block encrypt in plain Java checked against `Cipher` `AES/ECB/NoPadding` with the FIPS-197 Appendix test vector; the ChaCha20 quarter-round checked against the RFC 8439 §2.1.1 test vector | Why phones and older CPUs prefer ChaCha20, "hardware-accelerated AES" |
| 7 | Authenticated Encryption (AEAD) | (unchanged; was Lecture 6) | | | |
| 8 | Passwords & Key Derivation | (unchanged; was Lecture 7) | | | |

### Part 3: Public-key crypto
| # | Lecture | Scope | Light math | Java | Where you'll meet it |
|---|---|---|---|---|---|
| 9 | Public-Key Crypto I: Key Exchange | (unchanged; was Lecture 8) | | | |
| 10 | Public-Key Crypto II: RSA & Hybrid Encryption | (unchanged; was Lecture 9) | | | |
| 11 | Digital Signatures | (unchanged; was Lecture 10; keeps its JWT pitfalls) | | | |
| 12 | Elliptic Curves for Real | **Deep dive.** The curve y² = x³ + ax + b over a prime field; a tiny curve worked by hand (y² = x³ + 2x + 2 mod 17, generator (5, 1), order 19); point addition and doubling; scalar multiplication by double-and-add; the elliptic-curve discrete log; named curves: P-256, Curve25519 (X25519, the Montgomery ladder, x-only), Ed25519 (Edwards form), secp256k1; ECDSA's signing equations; **nonce reuse recovers the private key**, done by hand on the toy curve; invalid-curve attacks and why implementations validate points; the cofactor in one line | Modular inverse, slopes mod p | Toy curve arithmetic with `BigInteger`; recovering a key from two toy ECDSA signatures with the same nonce | Choosing a curve, key formats, wallet and signing bugs |

### Part 4: Secure channels (applied)
| # | Lecture | Scope | Light math | Java | Where you'll meet it |
|---|---|---|---|---|---|
| 13 | Certificates, PKI & TLS | (unchanged; was Lecture 11) | | | |
| 14 | How SSH Works | **Applied.** The three layers (transport, user authentication, connection); the key exchange (curve25519-sha256) and the session ID; host keys, `known_hosts`, trust on first use and the "host key changed" warning; fingerprints; user authentication by password and by public key (the client signs data that includes the session ID); `ssh-agent`, why agent forwarding is risky, ProxyJump instead; SSH certificates (a CA signs user and host keys, with principals and validity); channels and port forwarding; key types: Ed25519, `rsa-sha2-256`, and why `ssh-rsa` (SHA-1) was disabled. Don't introduce post-quantum key exchange here | — | Computing an OpenSSH `SHA256:` fingerprint from a public key line (Base64-decode the blob, SHA-256, unpadded Base64), checked against `ssh-keygen -lf` output | Git over SSH, bastion hosts, CI deploy keys, rotating host keys |
| 15 | How VPNs Work: IPsec & WireGuard | **Applied.** What a VPN does (encapsulation, a tunnel, a virtual interface); site-to-site vs remote access; IPsec: ESP with AEAD, tunnel vs transport mode, IKEv2 (DH plus certificate or PSK authentication, security associations, rekeying); TLS-based VPNs briefly; WireGuard: static Curve25519 keys as identity, a one-round-trip handshake from the Noise framework, ChaCha20-Poly1305, frequent rekeying, cryptokey routing, and no algorithm negotiation (simplicity versus agility); what a VPN doesn't hide or protect | — | Generating an X25519 key pair with JCA and printing the raw 32-byte keys in WireGuard's Base64 format | Corporate VPNs, cloud site-to-site links, consumer-VPN marketing claims |
| 16 | Secure Messaging: Signal & MLS | **Applied.** End-to-end encryption's threat model (the server is untrusted); prekeys and the X3DH handshake; the double ratchet: a symmetric KDF chain per message plus a DH ratchet per turn; forward secrecy and post-compromise security; out-of-order messages; safety numbers and key verification; what isn't hidden (metadata); groups: sender keys vs MLS (RFC 9420) with a tree of keys (intuition only); multi-device and backups as weak points. Use only well-known public facts about the Signal protocol and MLS | — | A toy KDF chain with HMAC (Lecture 4) showing message keys derived and old keys deleted | Messenger "end-to-end encrypted" claims, building chat features |

### Part 5: Crypto in the wild (applied)
| # | Lecture | Scope | Light math | Java | Where you'll meet it |
|---|---|---|---|---|---|
| 17 | Tokens, Identity & Passkeys | **Applied.** JOSE: JWS compact form, JWE (a wrapped key plus AEAD content), algorithm allowlists, `kid`, key rotation and JWKS (back-reference Lecture 11's JWT pitfalls; don't re-teach them); PASETO's versioned purposes; OAuth 2 and OIDC: what's signed (the ID token), PKCE (S256), `state` and `nonce`; bearer vs sender-constrained tokens (DPoP, mTLS-bound); WebAuthn and passkeys: a per-site key pair, challenge signing, origin binding and why it resists phishing, attestation in one line, synced passkeys; signed vs encrypted session cookies | — | Verifying a JWS by hand (base64url, `Signature`), including the ES256 gotcha: JOSE uses raw r‖s, not DER; computing a PKCE S256 challenge | Login flows, API gateways, adding passkeys |
| 18 | File, Disk & Email Encryption | **Applied.** File encryption: `age` (X25519 recipients, scrypt for passphrases, chunked ChaCha20-Poly1305 streaming), why large files need chunked AEAD (truncation and reordering); PGP/GPG: hybrid encryption, the web of trust, why it's considered hard to use, and where signing is still common (packages, Git); S/MIME uses X.509; email in transit (STARTTLS, opportunistic) vs end-to-end; disk encryption: sectors have no room for a nonce or tag, so XTS (tweakable, no integrity); the evil-maid attack; unlocking with a password or hardware-held key, in general terms; cloud storage "encryption at rest" in general terms (don't teach envelope encryption here; Lecture 23 does) | — | Chunked AES-GCM file encryption: the chunk index and a final-chunk flag in the AAD, and showing that dropping the last chunk is detected | Encrypting backups and exports, laptop encryption policy, signed releases |
| 19 | Payments & Banking Crypto | **Applied.** Card data and PCI DSS scope (high level); EMV chip cards: card keys, the ARQC cryptogram (a MAC over transaction data with a session key derived from the card's key) and the issuer's ARPC, why chip beats magstripe cloning; contactless and mobile-wallet tokens with per-transaction cryptograms; PINs: PIN blocks (ISO 9564 format 0 vs format 4), encrypted at the PIN pad and translated inside HSMs, never in the clear; DUKPT: a fresh key per transaction derived from a base key, so a compromised terminal doesn't expose past keys; payment HSMs, key blocks (TR-31), key components, dual control and split knowledge; why 3DES lasted in payments and the move to AES; tokenization (vault tokens vs network tokens); 3-D Secure for online payments. Stay with well-documented facts; soften or omit anything uncertain | XOR of PIN and PAN fields | Building an ISO 9564 format 0 PIN block (the standard PIN-field XOR PAN-field), and a toy "per-transaction key" derivation with HMAC, clearly labelled as an illustration and not real DUKPT | Payment integrations, PCI audits, why your test cards behave as they do |
| 20 | Blockchain & Cryptocurrency | **Applied.** Hash-linked blocks; the Merkle root (back-reference Lecture 3); proof of work (find a nonce so the hash is below a target; difficulty); proof of stake in one line; signatures authorize spending: secp256k1 ECDSA (back-reference Lecture 12) and Schnorr signatures; addresses as hashes of public keys (Bitcoin: RIPEMD-160 of SHA-256; Ethereum: the last 20 bytes of Keccak-256, and why Keccak-256 ≠ SHA3-256); wallets: BIP39 seed phrases (PBKDF2-HMAC-SHA512, 2048 rounds; back-reference Lecture 8), BIP32 hierarchical derivation (HMAC-SHA512); custody: hardware wallets, multisig, threshold signing; nonce-reuse thefts; what a blockchain gives (tamper evidence through work) and doesn't (privacy; it's pseudonymous) | Expected hashes for a target | Mining a toy block (SHA-256 with leading zero bits); a Merkle root; a BIP39 seed from a mnemonic with `PBKDF2WithHmacSHA512`, checked against an official BIP39 test vector | Crypto-wallet integrations, "blockchain" proposals, key-custody design |

### Part 6: Attacks & production
| # | Lecture | Scope | Light math | Java | Where you'll meet it |
|---|---|---|---|---|---|
| 21 | Breaking Things | **Deep dive, hands-on.** A full CBC padding-oracle decryption in Java against a local oracle (back-reference Lecture 5); Bleichenbacher's RSA PKCS #1 v1.5 attack, simplified and on toy numbers (Lecture 10); ECB cut-and-paste; keystream or nonce reuse in CTR/GCM revealing the XOR of two plaintexts (Lecture 7); downgrade attacks (old protocol versions, export ciphers) in brief; randomness-failure case studies: Debian OpenSSL (2008), Dual_EC_DRBG, the game-console ECDSA case (back-reference Lecture 11/12), Android `SecureRandom` (2013); the lessons | XOR algebra, byte-at-a-time search | The padding-oracle attack; recovering plaintext XOR from reused CTR keystream | Code review, pentest findings, "why we banned that mode" |
| 22 | Side Channels & Constant-Time Code | **Deep dive.** Timing (early-exit comparison, back-reference Lecture 4), cache timing (table-based AES, back-reference Lecture 6), power and electromagnetic leakage, fault injection (the RSA-CRT fault attack in one line); remote timing is feasible with enough samples; why constant-time is hard on the JVM (JIT, branches, `BigInteger` isn't constant-time); mitigations: constant-time primitives, blinding, vetted libraries, `MessageDigest.isEqual`; Spectre in one line | Mean, variance and why many samples beat noise | Timing a naive byte comparison vs `MessageDigest.isEqual` over many trials and comparing the distributions | Reviewing auth code, HSM and smart-card threat models |
| 23 | Crypto in Production & the Library Landscape | (existing Lecture 12) **plus** a card on what systems actually run: OpenSSL, BoringSSL and AWS-LC, libsodium, Google Tink, Bouncy Castle and JCA providers, FIPS 140-3 validated modules (what "validated" means); **plus** a card on code and supply-chain signing (package signatures, Sigstore/cosign and transparency logs, reproducible builds in a line). Its "which primitive?" cheat sheet recaps the course so far | — | (existing) | Picking a library, FIPS requirements, signing releases |

### Part 7: The quantum era (deep dive)
| # | Lecture | Scope | Light math | Java | Where you'll meet it |
|---|---|---|---|---|---|
| 24 | Inside the Quantum Threat: Qubits, Shor & Grover | **Deep dive.** (the lecture already written as Lecture 14) It must stand on its own **before** the post-quantum lecture: no dependence on harvest-now-decrypt-later, ML-KEM or the NIST standards; it may say what Shor breaks (RSA, DH, ECC from Lectures 9–12) and what Grover weakens | (as written) | (as written) | (as written) |
| 25 | Post-Quantum Cryptography | (existing Lecture 13; its short Shor/Grover intro stays self-contained, with "as we saw in Lecture 24" where it helps) | | | |
| 26 | Lattice Crypto Hands-On | **Deep dive.** (the lecture already written as Lecture 15) | | | |

### Tests (`content/exams/`, written last)
| Test | Covers | Questions |
|---|---|---|
| test1 | Lectures 1–4 (Part 1) | ~21 |
| test2 | Lectures 5–8 (Part 2) | ~21 |
| test3 | Lectures 9–12 (Part 3) | ~21 |
| test4 | Lectures 13–16 (Part 4) | ~21 |
| test5 | Lectures 17–20 (Part 5) | ~21 |
| test6 | Lectures 21–23 (Part 6) | ~21 |
| test7 | Lectures 24–26 (Part 7) | ~21 |

## Placement rule (most important)
- Every card, video scene and question belongs to the **lecture that first teaches the concept**. A question in lecture N may combine earlier lectures, and must not need later lectures (including distractors a learner at lecture N can't rule out).
- **Never refer forward** in the video or cards ("lecture 9 covers that"); brief back-references are fine ("as we saw in Lecture 3").

## Recap cards (`cards.md`)
- **Format:** `<!-- Lecture N: Title -->`, `# Section` (short, title case), `## Card Title` (title case), `- bullet` lines (3–5 per card), an optional Markdown table (`| a | b |` rows) per card, an optional diagram `![alt](diagrams/x.svg)`.
- **Length:** very concise, **6–9 cards per lecture**: the core concepts and the classic comparisons, as tables.
- **"Where You'll Meet It":** every lecture has **one card** with that title, listing concrete developer situations.
- **Java:** inline code (`` `Cipher.getInstance("AES/GCM/NoPadding")` ``) is fine in bullets. Longer code belongs in the video and the quizzes.
- **Diagrams:** only when they clearly help. 640-wide SVG using the classes in `style.css`; see `../study-cs5425/content/lecture9/diagrams/*.svg` (no ids, no inline colours, no `<style>`).

## Video (`video/`)
- **What:** an animated, narrated mini-lecture: `script.json` (narration) + `scenes.js` (canvas animation), built with `.venv/bin/python tools/video/build_audio.py N`. Full guide: **`tools/video/README.md`**. The reference example is `../study-cs5425/content/lecture9/video/`; match its quality.
- **Length:** **under 6:00** (enforced by the validator), and only as long as the lecture needs. Cover the core in order with worked examples, and animate the mechanism being explained, for example:
  - a Caesar shift sliding;
  - frequency bars;
  - an avalanche of flipped bits;
  - ECB's repeating blocks;
  - a GCM tag failing after one bit changes;
  - DH colours mixing, then numbers mod 23;
  - the TLS handshake messages;
  - a quantum "threat map".
- Show the key Java API on screen (a code card) where it helps.
- End with a short **"where you'll meet it"** and a recap.
- **Voice:** `"voice": "Samantha", "rate": 200` in script.json, as in the CS5425 reference. Use `tts` for symbols and acronyms: "A E S", "S H A two fifty-six", "H MAC", "G C M", "R S A", "E C D S A", "Ed twenty-five five nineteen", "X twenty-five five nineteen", "T L S", "M L KEM", "J W T", "two to the one twenty-eight". Write out math (e.g. "5 to the x, mod 23").
- **Loop:** build_audio → `node tools/video/snap.mjs N --beats && tools/video/sheets.sh N` → **look at every sheet** (Read the jpgs) → fix overlaps, clipping, empty frames and unreadable code → repeat.

## Quizzes (`quizzes/*.yaml`)
- Exactly **two sets per lecture**: `basics1.yaml` (`level: basics`, title "Basics 1") and `mastery1.yaml` (`level: mastery`, title "Mastery 1"). **Each has exactly 10 questions.**
  - **Basics:** recall, definitions, direct one-step application.
  - **Mastery:** reasoning. Scenarios ("your team stores… what's wrong?"), Java spot-the-bug, small calculations (birthday bound, toy RSA/DH, entropy), "pick the primitive", true/false with justification. **Exactly 2 open-ended** per mastery set (`answer` + `points`).
- **Kinds:** `Definition`, `Application`, `Calculation`, `True / False` ("True or false: …" with "True, because …" / "False, because …" options), `Why not?`, `Code review`, `Integrative` or `Open-ended`.
- **MCQs:**
  - 4 or 5 options, exactly one correct (select-all with `multiple: true`, sparingly);
  - an explanation on every option that doesn't start with "Correct"/"Wrong";
  - correct letters spread out;
  - the correct option not habitually the longest.
- **Code** goes in fenced blocks inside the question text (```java). Quote YAML strings that contain `:` or start with a special character.
- `lecture.yaml`: `lecture: N`, `title: …`, `quizzes: [basics1, mastery1]`.

## Final report (reply in 12 lines or fewer)
Include:
- the video length;
- the card count;
- the question counts;
- the validator result;
- which Java snippets you compiled;
- anything you weren't sure of, and left out or softened.

**Don't** set `ready: true` in lectures.yaml (the coordinator does). **Don't** edit shared files (`app.js`, `lib.js`, `video.js`, `index.html`, `lecture-video/`, `style.css`, `tools/`, `content/lectures.yaml`, `content/exams/`, other lectures). Never commit.

## Engine notes (fixed 2026-12-15)
- `ease.back(0)` now returns exactly 0 and `ease.back(1)` exactly 1, so items no longer flash a glow before they pop in. You don't need a clamped wrapper.
- The code tokenizer now keeps numbers with letters attached (`0x5DEECE66D`, `2048bit`) as one token.
