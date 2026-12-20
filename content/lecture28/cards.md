<!-- Lecture 28: Lattice Crypto Hands-On -->
# Lattices
## Lattices, Bases and Hard Problems
- A **lattice** is every integer combination of a few **basis** vectors: with b1 = (2, 1) and b2 = (−1, 3), 3·b1 + 1·b2 = (5, 6) is a lattice point, and nothing between the points is
- The same lattice has many bases: (5, 13) and (4, 9) build exactly the same points. A **good basis** is short and nearly at right angles; a **bad basis** is long and nearly parallel
- **Shortest vector problem (SVP):** find the shortest non-zero lattice point. **Closest vector problem (CVP):** find the lattice point nearest a target
- Easy to see in 2 dimensions; with hundreds of dimensions and only a bad basis, no fast algorithm is known, classical or quantum (unlike factoring, which Shor breaks, as in Lecture 27)
| Basis of the same lattice | Vectors | Use |
|---|---|---|
| Good | (2, 1), (−1, 3) | Short vectors and closest points are easy to find |
| Bad | (5, 13), (4, 9) | Hides the short vectors; safe to publish |

# Learning With Errors
## LWE by Hand (Mod 17)
- **Key:** secret s = (2, 5); random rows a; each b = a·s + e mod 17, with a small error e in {−1, 0, 1}. The public key is (A, b); s stays secret
- **Encrypt one bit:** add up a random subset of rows. Rows 1, 2 and 4 give u = (10, 6) and Σb = 17 ≡ 0; for bit 1 add ⌊q/2⌋ = 8, so v = 8. The ciphertext is (u, v)
- **Decrypt:** v − u·s = 8 − 50 ≡ 9 (mod 17), which is 8 plus the summed noise (1 − 1 + 1). Near 0 means bit 0, near q/2 means bit 1, so 9 decrypts to **1**
- Without e, ordinary elimination solves b = A·s for s (Lecture 27's "noisy equations"); the noise is what makes it hard
| Row | a | a·s mod 17 | e | b |
|---|---|---|---|---|
| 1 | (1, 3) | 0 | +1 | 1 |
| 2 | (4, 1) | 13 | −1 | 12 |
| 3 | (2, 6) | 0 | 0 | 0 |
| 4 | (5, 2) | 3 | +1 | 4 |

## The Noise Budget
- Decryption sees bit·⌊q/2⌋ **plus the sum of the chosen errors**; rounding removes it only while |total noise| < q/4
- Mod 17 that budget is about 4: if the errors summed to 5, 8 + 5 = 13 rounds to 0, the **wrong bit**
- The toy in plain Java (q = 97, 8 secret numbers, 20 rows, `SecureRandom`, `Math.floorMod`): errors in [−1, 1] decrypt 10,000 random bits with 0 failures; errors in [−10, 10] get about 1 in 5 wrong
- The trade-off: enough noise to hide s, little enough to decrypt. Real schemes choose q, the noise and the dimension so that a failure is astronomically unlikely
- A toy with 8 secret numbers is trivially breakable: never use it for real data

# From the Toy to ML-KEM and ML-DSA
## Rings, Modules and Compression
- **Ring:** in Kyber (now ML-KEM, FIPS 203) each number becomes a polynomial with **n = 256** coefficients mod **q = 3329**, multiplied mod xⁿ + 1, so x²⁵⁶ = −1 and products wrap around with a sign flip
- **Module:** the matrix A is a small k × k matrix of these polynomials: module learning with errors, an LWE problem of dimension 256·k
- **Compression:** ciphertext coefficients are rounded to fewer bits; that shrinks the ciphertext and adds a little noise, which the noise budget already allows for
- The message is 256 bits, one per coefficient, each encoded as 0 or about q/2, exactly like the toy; the 32-byte shared secret is derived from it
| Parameter set | k | Dimension | NIST category | Public key | Ciphertext |
|---|---|---|---|---|---|
| ML-KEM-512 | 2 | 512 | 1 | 800 bytes | 768 bytes |
| ML-KEM-768 | 3 | 768 | 3 | 1184 bytes | 1088 bytes |
| ML-KEM-1024 | 4 | 1024 | 5 | 1568 bytes | 1568 bytes |

## Fujisaki–Okamoto and Implicit Rejection
- The noisy scheme alone is only safe against eavesdroppers: an attacker who sends **tampered ciphertexts** and learns whether they decrypted can collect clues about the secret key
- The **Fujisaki–Okamoto (FO) transform** turns it into a KEM that resists this: decapsulation **decrypts**, **re-encrypts** the result, and **compares** with the received ciphertext
- Match: the real shared key. Mismatch: a key **hashed from a secret value z and the ciphertext**, the implicit rejection from Lecture 27, so there is no error to observe and the AEAD check fails later
- The comparison and the choice between the two keys must be **constant time**; otherwise the timing reveals what implicit rejection hides

## ML-DSA: Fiat–Shamir With Aborts
- ML-DSA (FIPS 204, from Dilithium) works over polynomials too (n = 256, q = 8380417), with short secret vectors
- **Sign:** pick a random short mask y, commit to w = A·y, hash (the high bits of) w with the message into a challenge c, answer z = y + c·s
- **Abort:** if z (or another check) is too big, it could leak s, so the signer discards it and **retries** with a new y; signing takes a few tries on average, verifying is one pass
- That's why ML-DSA signing time varies between calls: the retry loop is by design, and rejected attempts are never published
| Parameter set | Public key | Signature |
|---|---|---|
| ML-DSA-44 | 1312 bytes | 2420 bytes |
| ML-DSA-65 | 1952 bytes | 3309 bytes |
| ML-DSA-87 | 2592 bytes | 4627 bytes |

# Attacks and Implementation
## Lattice Reduction and Parameters
- **Lattice reduction** turns a bad basis into a good one. In 2D, **Lagrange–Gauss reduction** is Euclid's gcd for vectors: subtract the nearest whole multiple of the shorter vector, swap, repeat
- (4, 9), (5, 13) → (1, 4) → (2, 1) → (−1, 3): the same lattice, now with the shortest vector (2, 1) in the basis
- **LLL** and **BKZ** do this in many dimensions; they crush toy sizes, but the cost of finding short enough vectors grows exponentially with dimension and noise
- Pick **ML-KEM-768** by default (it's what hybrid `X25519MLKEM768` TLS uses); ML-KEM-1024 when a policy demands category 5. In Java: `MLKEMParameterSpec.ml_kem_768`; `getEncoded()` on the public key gives 1206 bytes, the 1184-byte key plus a 22-byte X.509 header

## Implementation Lessons: Constant Time and KyberSlash
- Decapsulation uses the secret key on attacker-chosen ciphertexts, so it must run in **constant time**: no secret-dependent branches, table lookups or divisions
- **KyberSlash** (2023–24): several Kyber implementations divided secret-dependent values by q; division instructions take variable time on many CPUs, and the timing leaked secret-key bits. The fix replaced the division with a multiply and shift
- Correct math isn't enough: use a **vetted, maintained library** (Bouncy Castle on Java 21, your TLS stack), and apply its security updates
- Don't hand-roll ML-KEM or ML-DSA from the papers; test any library against the official test vectors

## Where You'll Meet It
- **Choosing ML-KEM parameter sets:** 768 by default, 1024 for category-5 policies; and budgets for kilobyte keys and ciphertexts in headers, columns and packets
- **Reviewing PQ libraries:** constant-time decapsulation, FO re-encryption check, implicit rejection, test vectors, maintenance and update history
- **Timing-bug advisories:** KyberSlash-style reports; understand what leaks, then upgrade the library
- **Reading the standards:** the n, q, k, compression and abort terms in FIPS 203 and FIPS 204 now map to the toy you ran
