# Part 3 brief (read after COMMON.md)

Part 3 "Public-Key Crypto" was restructured from 4 to 5 lectures (the course now has **29**):
- **L11 Key Exchange** (content/lecture11, was "Public-Key Crypto I: Key Exchange")
- **L12 RSA** (content/lecture12, was "Public-Key Crypto II: RSA & Hybrid Encryption"; the hybrid part moves to L13)
- **L13 Hybrid Encryption** (content/lecture13, NEW)
- **L14 Digital Signatures** (content/lecture14, was L13)
- **L15 Inside Elliptic Curves** (content/lecture15, was L14 "Elliptic Curves for Real")
Earlier lectures you may back-reference: L1 Classical Ciphers (XOR, one-time pad), L2 Goals, Attackers & Randomness (CSPRNG, nonce/IV/salt, security bits), L3 Hash Functions (birthday bound, collisions), L4 Inside SHA-256, L5 MACs (HMAC; Poly1305 = a polynomial at a secret point, mod-13 toy), L6 Block Ciphers (modes, padding oracle), L7 Inside AES (GF(2⁸): bytes as polynomials, multiplicative inverse), L8 Stream Ciphers (ChaCha20), L9 Authenticated Encryption (AES-GCM, ChaCha20-Poly1305), L10 Passwords & Key Derivation (HKDF extract/expand).

**Originals:** the working copies are being edited by other agents in parallel. Read the ORIGINAL material from git HEAD, which has the PRE-split numbering: `git show HEAD:content/lecture11/...` = Key Exchange, `HEAD:content/lecture12/...` = RSA & Hybrid Encryption, `HEAD:content/lecture13/...` = Digital Signatures, `HEAD:content/lecture14/...` = Elliptic Curves for Real. Back-references inside those HEAD files use the pre-split numbers (HEAD "Lecture 13" = signatures = now 14; "Lecture 14" = curves = now 15).

**Video length:** the validator limit is now **9:00**. The user's priority is: clear, easy to understand, great pacing and flow, not confusing. Aim for about 6:30–7:30, but never cut an explanation a beginner needs to stay short.

**Section style (all lectures):** concise noun-phrase names (no questions). Card `#` sections may group whole video chapters (fewer sections than chapters is fine, never split a chapter across sections). The last section and chapter is always "In Practice" ("In practice" in the video), on its own. Card diagrams wherever they help (aim for 3–5 per lecture), and animate mechanisms.

**Teach each maths tool where it is first used:** fast modular exponentiation (square-and-multiply) in L11; the modular inverse (and "dividing" mod n) in L12; double-and-add in L15 as "the same trick as square-and-multiply".

## Plan and the gaps to fix (from an independent review)
**L11 Key Exchange:**
- [HIGH] a short recap of modular (clock) arithmetic and ≡, back-referencing Lecture 5's mod-13 toy;
- [HIGH] square-and-multiply with a small worked example (e.g. 5^6 mod 23), so "forward is fast" is shown, not claimed (basics Q4 names it);
- [HIGH] why mod-p DH needs ~3072 bits but a curve only ~256: special attacks exploit the structure of the integers, while a good curve has only generic ~√n attacks;
- define a generator (5's powers visit all of 1..22) and why p is prime;
- the DH toy, man-in-the-middle, forward secrecy;
- X25519 as a black box with its Java API + HKDF (Lecture 10): fix the overclaim "every 32-byte string is valid, no check needed" → "every string is safe to process; low-order inputs give an all-zero secret, which the JDK rejects";
- authentication: say the server must PROVE it holds a trusted key (the mechanism comes with signatures; no forward reference);
- one simple sketch of "a curve point" before X25519, explicitly a black box for now;
- optionally name the standard groups RFC 7919 ffdhe2048/3072.

**L12 RSA:**
- [HIGH] the modular inverse: how d is found (small example; `BigInteger.modInverse`, the extended Euclidean algorithm named);
- [HIGH] real key generation: random large primes from SecureRandom, primality testing (Miller–Rabin named), e = 65537 and why, p ≠ q;
- [HIGH] OAEP in plain words with a 3-step picture (seed → mask the message → mask the seed), and correct the overclaim: tampering gives garbage that fails the format check; it is NOT sender authentication;
- why decryption works (m^(ed) = m because ed = 1 + kφ) in one sentence;
- toy RSA, factoring and key sizes, textbook flaws (deterministic, malleable, small m), Bleichenbacher in one line, Java OAEP;
- fix the "about a millisecond" timing (RSA-3072 private ops take a few ms); trim mastery answers that rely on untaught facts;
- REMOVE the hybrid-encryption material (it moves to L13); end with "RSA encrypts only a few hundred bytes" as a plain fact, no forward reference.

**L13 Hybrid Encryption (new):**
- why hybrid (public-key ops are slow and limited in size; AEAD from Lecture 9 does the bulk);
- KEM/DEM explained properly: a KEM generates a fresh key and its encapsulation, a DEM (an AEAD) encrypts the data;
- RSA-OAEP key wrapping (key transport) vs an ECDH-based KEM;
- HPKE (RFC 9180) as X25519 + HKDF + AEAD, step by step;
- envelope encryption (data keys wrapped by a master key, KMS-style) and multi-recipient encryption;
- hybrid encryption alone gives no sender authentication (sign, or use HPKE's auth mode);
- key formats: PEM, DER, PKCS#8 (private), X.509 SubjectPublicKeyInfo (public), loading them in Java (`KeyFactory`, `PKCS8EncodedKeySpec`, `X509EncodedKeySpec`);
- one security-level table for symmetric / RSA / DH / EC sizes;
- Java examples verified on JDK 21 (the JDK has no HPKE API; show it with X25519 KeyAgreement + manual HKDF + AES-GCM, clearly labelled as an illustration).
Sources: the hybrid parts of `git show HEAD:content/lecture12/...`.

**L14 Digital Signatures:**
- concept, signatures vs MACs, what a signature proves;
- [HIGH] a toy RSA signature reusing L12's toy key (s = H(m)^d mod n, verify s^e mod n = H(m)), then PSS in plain words vs v1.5 (v1.5 signatures are deterministic but not broken, unlike v1.5 encryption; PSS's salt; saltLen 0 is deterministic);
- [HIGH] ECDSA vs Ed25519 at the level of random vs derived nonce, and the nonce-reuse STORY (PS3, RFC 6979); move the equations to L15 (don't duplicate);
- [HIGH] authenticated key exchange shown concretely: the server signs its ephemeral DH public key, and the client verifies it with a key it trusts (closes L11's loop);
- an Ed25519 concept beat (hash a secret prefix with the message to derive the nonce);
- soften "every scheme signs a hash, so it must resist collisions" (true of hash-then-sign; Ed25519's hash includes R);
- "sign the exact bytes" (canonicalisation, XML/SAML signature wrapping, re-serialised JSON);
- JWT pitfalls kept but trimmed (pitfalls on the card; about 45 s of video);
- Java (Signature, SHA256withRSA/RSASSA-PSS, Ed25519).

**L15 Inside Elliptic Curves:**
- the toy curve, point add and double with a picture, double-and-add;
- the ECDLP and why the best attack costs about √n (a collision search, like the birthday bound of Lecture 3);
- named curves as a card table plus one spoken beat (P-256, secp256k1, Curve25519/Ed25519);
- the X25519 Montgomery ladder (constant-time: one add and one double per bit plus a constant-time swap; `BigInteger` isn't constant-time), clamping (low 3 bits cleared, high bit set), cofactor;
- ALL the ECDSA equations (sign, verify) and nonce-reuse key recovery on the toy curve, with the key-recovery Java console on the card only;
- [HIGH] the Ed25519/Schnorr equations (R = rG, S = r + H(R‖A‖M)·a, verify SG = R + H·A), ideally on the toy curve, and why r is derived from a secret prefix;
- low-s malleability in one beat;
- [HIGH] the invalid-curve attack WITH the oracle step (the attacker tries the candidates against Bob's encrypted/MACed reply; Bob doesn't "return" 7·P);
- [HIGH] recap the modular inverse (now taught in L12) instead of introducing it;
- the CRT named and explained in a phrase if a mastery answer uses it.

**Cross-lecture:** key-size claims gathered into L13's table and back-referenced; forward secrecy explained once (L11) and back-referenced; nonce-reuse equations only in L15; X25519's "any 32 bytes" claim fixed in both L11 and L15.
**Later lectures:** L16–L29 still cite "Lecture 12" for hybrid encryption and "Lecture 14" for signature topics; the coordinator will remap those after Part 3 is done. Don't edit them.
