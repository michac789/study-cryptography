# Part 2 brief (read after COMMON.md)

Part 2 "Symmetric Crypto" is being restructured from 4 to 5 lectures (the course now has 28):
- **L6 Block Ciphers & Modes** (folder content/lecture6, formerly "Symmetric Encryption: Block & Stream Ciphers")
- **L7 Inside AES** (content/lecture7, formerly "Inside AES & ChaCha20")
- **L8 Stream Ciphers: RC4, ChaCha20 & AES-CTR** (content/lecture8, NEW, created from parts of the old two)
- **L9 Authenticated Encryption (AEAD)** (content/lecture9)
- **L10 Passwords & Key Derivation** (content/lecture10)
Part 1 (L1–L5): L1 Classical Ciphers (incl. one-time pad, XOR), L2 Goals, Attackers & Randomness (nonce/IV/salt/key names, CSPRNG), L3 Hash Functions (properties, birthday bound, Merkle trees), L4 Inside SHA-256 (padding, compression function, Merkle–Damgård chain, **feed-forward**, length extension, SHA-3 sponge), L5 MACs (HMAC step by step, tag length, **Poly1305 as a polynomial evaluated at a secret point r, with the mod-13 toy key recovery**, CBC-MAC is NOT in L5).

**Originals:** the working-tree copies of lecture6–10 are being edited in parallel by other agents. To read the ORIGINAL material, use git HEAD, which still has the OLD numbering: `git show HEAD:content/lecture5/...` = old Symmetric Encryption (now L6), `HEAD:content/lecture6/...` = old Inside AES & ChaCha20 (now L7 + L8), `HEAD:content/lecture7/...` = AEAD (now L9), `HEAD:content/lecture8/...` = Passwords (now L10). Back-references inside HEAD files use the old numbers (old "Lecture 4" = MACs = now Lecture 5; old "Lecture 3" = hashes, and the SHA-256 internals are now Lecture 4).

**Back-references** must use the NEW numbers. Within Part 2: L6 may cite L1–5, L7 may cite L1–6, L8 may cite L1–7, etc. Never refer forward.

**Diagrams:** the user explicitly wants card diagrams wherever possible in Part 2, plus clear animations. Aim for 3–5 card diagrams per lecture.

## Gaps found by a review (fix those in your lecture)
**Old L5 (→ L6 modes, L8 stream):**
- [HIGH] Padding oracle mechanism skipped: give CBC decryption Pᵢ = D(K, Cᵢ) ⊕ Cᵢ₋₁, then the attack: tweak the last byte of Cᵢ₋₁′, valid padding (last byte 0x01) reveals D(K,Cᵢ)'s last byte, XOR with the real Cᵢ₋₁ byte gives the plaintext byte; then 0x02 0x02 for the next byte. Same formula explains "flip a bit in Cᵢ₋₁ → the same bit flips in Pᵢ".
- [HIGH] Why a CBC IV must be unpredictable while CTR needs only uniqueness (predictable IV lets an attacker test a guess, BEAST); why IVs exist at all (without one, equal messages encrypt equally).
- [HIGH] CTR's 16-byte counter block layout (e.g. 8-byte nonce + 8-byte counter, or 12 + 4); Java's CTR increments the whole 128-bit block; random-nonce birthday limit.
- A block cipher is a keyed permutation with an inverse D(K,·); CTR only uses E.
- 3DES ≈ 112 bits: meet-in-the-middle (why double DES isn't used).
- 64-bit blocks: why repeats hurt (Cᵢ = Cⱼ ⇒ Pᵢ ⊕ Pⱼ = Cᵢ₋₁ ⊕ Cⱼ₋₁, Sweet32).
- RC4's bias concretely (the 2nd output byte is 0 with probability ≈ 2/256, twice the expected; repeated secrets leak by counting).
- ChaCha20 limits (32-bit counter → 256 GB per nonce); malleability example value ('1' ⊕ '9' = 0x31 ⊕ 0x39 = 0x08).
**Old L6 (→ L7 AES, L8 ChaCha20):**
- [HIGH] Why ChaCha20 adds the original state back (rounds are invertible, the key sits in the state; without add-back one keystream block reveals the key) — the same idea as SHA-256's feed-forward in Lecture 4.
- [HIGH] MixColumns: show the circulant matrix [2 3 1 1; 1 2 3 1; 1 1 2 3; 3 1 1 2] and one worked output byte; why ×1, ×2, ×3 are cheap; linearity over XOR.
- [HIGH] FACTUAL: the key-schedule rule "word 4 back, every 4th word" is AES-128 only (AES-192: Nk=6, AES-256: Nk=8 plus an extra SubWord at i mod 8 = 4); the first Nk words are the key; RotWord; 11 round keys = 44 words for AES-128 (13/52 for 192, 15/60 for 256).
- GF(2⁸): bytes as polynomials, xtime = ×x then reduce by x⁸+x⁴+x³+x+1 (0x11b; 0x1b after dropping bit 8); multiplication = XOR of xtimes; S-box = inverse (b with a·b = 1, 00 → 00) then an affine map.
- ChaCha constants are little-endian words: bytes 65 78 70 61 = "expa"; key/nonce/counter little-endian.
- Column round QR(0,4,8,12) QR(1,5,9,13) QR(2,6,10,14) QR(3,7,11,15); diagonal QR(0,5,10,15) QR(1,6,11,12) QR(2,7,8,13) QR(3,4,9,14).
- How AES decrypts (inverse steps in reverse order); CTR/GCM/ChaCha never need the inverse. Why the last round skips MixColumns; why 10/12/14 rounds; ChaCha20 is CTR mode with a keyed function.
**Old L7 (→ L9 AEAD):**
- [HIGH] GHASH: H = AES_K(0¹²⁸); AAD, ciphertext and the length block are coefficients of a polynomial evaluated at H in GF(2¹²⁸); the result is XORed with AES_K(nonce‖1) (one-time mask). Same nonce → same mask → XOR of two tags cancels it → polynomial equation in H (like Lecture 5's mod-13 toy).
- [HIGH] ChaCha20-Poly1305 key derivation: the Poly1305 key = first 32 bytes of the ChaCha20 block with counter 0; data starts at counter 1; MAC over AAD ‖ pad ‖ ciphertext ‖ pad ‖ lengths; nonce reuse → same r, s → Lecture 5 forgery.
- [HIGH] n²/2⁹⁷: probability of a repeat among n random 96-bit values ≈ n²/(2·2⁹⁶).
- GCM counter: nonce ‖ 32-bit counter; counter 1 masks the tag, data starts at 2; ≈ 64 GB per message.
- "Nonce needn't be unpredictable" vs L6's CBC IV rule: say CTR-based modes need only uniqueness.
- MAC-then-encrypt → padding oracles (must decrypt+unpad before the MAC check; Lucky 13); Encrypt-and-MAC leaks (deterministic MAC: equal plaintexts → equal tags).
**Old L8 (→ L10 Passwords):**
- [HIGH] PBKDF2 structure: U₁ = HMAC(P, salt ‖ INT(i)), Uⱼ = HMAC(P, Uⱼ₋₁), block = U₁ ⊕ … ⊕ U_c; each 32-byte output block is a separate full chain, so asking for more output multiplies the defender's cost, not the attacker's (the attacker checks only the first block).
- [HIGH] Memory-hardness: fill a large array where each block depends on earlier ones, then read it at data-dependent positions; Argon2id parameters m (KiB; 19456 KiB = 19 MiB), t (passes), p (lanes); "id" = hybrid of i and d; scrypt memory ≈ 128·N·r bytes.
- [HIGH] HKDF: Extract (PRK = HMAC(salt, IKM): makes a non-uniform secret uniform), Expand: T(0) empty, T(i) = HMAC(PRK, T(i−1) ‖ info ‖ i) with i one byte 1..255 → max 255 × 32 bytes; the salt needn't be secret.
- Tie "100,000× cost per guess" to a real setting; v=19 in a PHC string is Argon2 version 0x13, not memory; bcrypt: 2^cost rounds of Blowfish's expensive key setup, 72-byte limit, decode `$2b$12$…`; rainbow tables in a few words (precomputed chains) or drop.
- Forward references to remove: "a shared secret from a handshake" (key exchange is Part 3) and "TLS 1.3 derives its traffic keys with HKDF" (TLS is Part 4) → rephrase without them (e.g. "a secret two parties already share").
