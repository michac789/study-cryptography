<!-- Lecture 15: Inside Elliptic Curves -->
# Points and Scalars
## Curves Over a Prime Field
- An elliptic curve used in crypto is the set of points (x, y) with **y² = x³ + ax + b mod p** for a prime p, plus one extra point **O** (the "point at infinity"), which acts as zero: P + O = P
- Over the real numbers it's a smooth curve; mod p it's a scatter of dots, mirrored about the middle: if (x, y) is a point, so is (x, p − y), which is **−P**
- **The toy curve:** y² = x³ + 2x + 2 mod 17 has 18 points plus O, so **19 points in all**
- Check a point by plugging it in: (5, 1) gives 1² = 1 and 5³ + 2·5 + 2 = 137 ≡ 1 (mod 17), so it's on the curve; "≡" means "equal mod p", the clock arithmetic of Lecture 11
- Lectures 11 and 14 used curves as a black box (d × G is easy, undoing it is hard); this lecture opens the box
![The toy curve y squared equals x cubed plus 2x plus 2 mod 17 drawn on a 17 by 17 grid: 18 dots in mirror pairs about the line y = 8.5, with G = (5, 1) highlighted. 18 dots plus the point at infinity make 19 points](diagrams/toy-curve.svg)

## Point Addition and Doubling
- **Add** P + Q: draw the line (chord) through them, find the third point where it meets the curve, and flip it over the x-axis. **Double** P + P: the same with the **tangent** line at P. **P + (−P) = O**, because the line is vertical
- Mod p there are no fractions: "divide" means **multiply by the modular inverse** (Lecture 12, where 3⁻¹ ≡ 27 mod 40): 2⁻¹ ≡ 9 (mod 17) because 2 · 9 = 18 ≡ 1; `BigInteger.modInverse` finds it with the extended Euclidean algorithm
| Step | Slope m | x₃ = m² − x₁ − x₂ | y₃ = m(x₁ − x₃) − y₁ | Result |
|---|---|---|---|---|
| G + 2G = (5, 1) + (6, 3) | (3 − 1)/(6 − 5) = **2** | 4 − 5 − 6 ≡ 10 | 2(5 − 10) − 1 ≡ 6 | **(10, 6) = 3G** |
| G + G = 2 · (5, 1) | (3·5² + a)/(2·1) = 77/2 ≡ 9 · 9 ≡ **13** | 169 − 10 ≡ 6 | 13(5 − 6) − 1 ≡ 3 | **(6, 3) = 2G** |
- The formulas use **a but never b**; that detail matters for invalid-curve attacks below
![Two pictures over the real numbers. Left: the chord through P and Q meets the curve at a third point; flipping it over the x-axis gives P + Q. Right: the tangent at P meets the curve at a third point; flipping it gives 2P](diagrams/add-double.svg)

## Multiples of G, Double-and-Add, and the Discrete Log
- Adding G = (5, 1) to itself visits **all 18 points, then 19G = O**: G has **order n = 19**, and the numbers multiplying G work mod n (20G = G)
| k | kG | k | kG | k | kG |
|---|---|---|---|---|---|
| 1 | (5, 1) | 8 | (13, 7) | 15 | (3, 16) |
| 2 | (6, 3) | 9 | (7, 6) | 16 | (10, 11) |
| 3 | (10, 6) | 10 | (7, 11) | 17 | (6, 14) |
| 4 | (3, 1) | 11 | (13, 10) | 18 | (5, 16) |
| 5 | (9, 16) | 12 | (0, 11) | 19 | O |
| 6 | (16, 13) | 13 | (16, 4) | | |
| 7 | (0, 6) | 14 | (9, 1) | | |
- **Double-and-add** is Lecture 11's square-and-multiply on a curve: squaring becomes doubling, multiplying becomes adding G. Read d's bits from the top, double for every bit and also add G for a 1. 13 = 1101₂: G → 2G → 3G → 6G → 12G → **13G = (16, 4)**, 5 operations instead of 12; a 256-bit d takes about 256 doublings and 128 additions
- **The elliptic-curve discrete log:** given Q = (0, 6), find d with d × G = Q. Here, try all 19: d = 7. Better attacks hunt for a **collision**: random mixes aG + bQ until two land on the same point. 2G + 3Q and 16G + Q both give (3, 1), so 2 + 3d ≡ 16 + d and d = 14/2 = 7
- A collision among n points is expected after about **√n** tries, the birthday bound of Lecture 3. A 256-bit curve has n ≈ 2²⁵⁶, so the best known attacks take about **2¹²⁸** steps: 128-bit security from 32-byte keys

# Real Curves
## The Named Curves
- Real systems use a handful of **named curves** with fixed, published parameters; never invent your own
| Curve | Equation (mod p) | Prime p | Cofactor | Used for | Java 21 |
|---|---|---|---|---|---|
| **P-256** (secp256r1) | y² = x³ − 3x + b | 2²⁵⁶ − 2²²⁴ + 2¹⁹² + 2⁹⁶ − 1 | 1 | ECDSA, ECDH; JWT `ES256` | `ECGenParameterSpec("secp256r1")` |
| **secp256k1** | y² = x³ + 7 | 2²⁵⁶ − 2³² − 977 | 1 | Bitcoin and Ethereum signatures | Not in the built-in provider; use Bouncy Castle |
| **Curve25519** (Montgomery form) | y² = x³ + 486662x² + x | 2²⁵⁵ − 19 | 8 | **X25519** key exchange (RFC 7748) | `"X25519"` |
| **edwards25519** (twisted Edwards form) | −x² + y² = 1 + d·x²y² | 2²⁵⁵ − 19 | 8 | **Ed25519** signatures (RFC 8032) | `"Ed25519"` |
- P-256 and secp256k1 have the same y² = x³ + ax + b shape as the toy curve, so the toy formulas apply unchanged, just with 256-bit numbers
- On a stock JDK 21, `KeyPairGenerator.getInstance("EC")` with `"secp256k1"` throws `InvalidAlgorithmParameterException`; Bouncy Castle's provider supports it
- edwards25519 is Curve25519 rewritten in another shape whose addition formula is **complete**: one formula covers adding, doubling and O, with no special cases to get wrong

## X25519: the Montgomery Ladder and Clamping
- Plain double-and-add adds only for 1 bits, so its **timing leaks the key**. X25519 uses the **Montgomery ladder**: two running points R0 and R1 with R1 − R0 = G, and for **every** bit one add and one double, so 0 bits and 1 bits cost the same (it also works with x-coordinates only)
- The bit only decides which point is doubled, so the code swaps R0 and R1 **without an `if`**: `mask = -bit; t = mask & (r0 ^ r1); r0 ^= t; r1 ^= t;` (XOR from Lecture 1). `BigInteger` isn't constant-time, so real code uses fixed-size field arithmetic from a vetted library
- **Clamping** the 32 random key bytes: clear the **low 3 bits** (the key becomes a multiple of 8), clear bit 255 and **set bit 254** (every key has the same length, so the ladder always runs the same number of steps)
- **The cofactor:** Curve25519 has 8 × ℓ points (ℓ a prime near 2²⁵²), a cofactor of 8, so it has tiny subgroups. A multiple of 8 wipes out any small-order part of a point. With clamping and a secure "twist" (where x values off the curve land), **any 32 bytes are safe to process** as a public key; a low-order input gives an **all-zero shared secret**, which the JDK rejects
![The Montgomery ladder for 13 = 1101: starting from (O, G), each bit does one add and one double, giving (G, 2G), (3G, 4G), (6G, 7G) and (13G, 14G). A side box shows the constant-time swap: mask = minus bit, t = mask AND (R0 XOR R1), then XOR t into both](diagrams/ladder.svg)

# Signatures on a Curve
## ECDSA's Equations on the Toy Curve
- **Keys:** private d in [1, n − 1]; public **Q = d × G**. Toy: n = 19, d = 7, Q = 7G = (0, 6). All signature maths is mod n
- **Sign hash z** (really SHA-256 of the message, as a number): pick a fresh secret nonce k; **r = x(k × G) mod n**; **s = k⁻¹ (z + r·d) mod n**; the signature is (r, s)
- **Verify:** w = s⁻¹, u₁ = z·w, u₂ = r·w; accept if x(u₁G + u₂Q) mod n = r. It needs only Q, never d. It works because u₁G + u₂Q = (z + r·d)/s · G = kG
| Toy value | Message 1 | Message 2 |
|---|---|---|
| Hash z (toy) | 4 | 11 |
| Nonce k (reused!) | 3 | 3 |
| r = x(3G) = x(10, 6) | 10 | 10 |
| s = 3⁻¹(z + 10·7) mod 19, with 3⁻¹ = 13 | 13 · 74 ≡ **12** | 13 · 81 ≡ **8** |
| Verify: w = s⁻¹, then u₁G + u₂Q | w = 8: 13G + 4Q = 3G ✓ | w = 12: 18G + 6Q = 3G ✓ |
- **Malleability:** (r, n − s) also verifies (toy: (10, 7) is valid too), so never use a signature's bytes as a unique ID; Bitcoin's rules accept only the lower s (s ≤ n/2)

## Nonce Reuse Recovers the Private Key
- Two signatures with the **same r** mean the **same k**, and the attacker knows z₁, z₂, s₁, s₂ and r. Subtracting the two s equations gives **k = (z₁ − z₂) / (s₁ − s₂)**, then **d = (s₁·k − z₁) / r**, all mod n
| Step | Working mod 19 | Result |
|---|---|---|
| z₁ − z₂, s₁ − s₂ | 4 − 11 = −7 ≡ 12;  12 − 8 = 4 | 12 / 4 |
| 4⁻¹ | 4 · 5 = 20 ≡ 1 | 5 |
| **k** | 12 · 5 = 60 ≡ 3 | **3** |
| s₁·k − z₁ | 12 · 3 − 4 = 32 ≡ 13 | 13 / 10 |
| 10⁻¹ | 10 · 2 = 20 ≡ 1 | 2 |
| **d** | 13 · 2 = 26 ≡ 7 | **7**; check 7G = (0, 6) = Q |
- **Java console**, with `n = 19`, `r = 10`, `z1 = 4`, `s1 = 12`, `z2 = 11`, `s2 = 8` as `BigInteger`s: `k = z1.subtract(z2).multiply(s1.subtract(s2).modInverse(n)).mod(n)` and `d = s1.multiply(k).subtract(z1).multiply(r.modInverse(n)).mod(n)` print **k = 3, d = 7**. The same two lines break a real P-256 or secp256k1 key
- This is Lecture 14's game-console failure, and how wallets with bad random generators lost coins: anyone scanning public signatures for a repeated r can do it. A predictable k (a counter, `Random`, a hash of the message alone) is just as bad: one signature gives d = (s·k − z)/r. Fix: RFC 6979 derives k with HMAC from the private key and the hash, or use Ed25519

## Ed25519: a Schnorr Signature
- **Equations** (mod n): secret scalar a, public **A = aG**; nonce r, **R = rG**; challenge **h = SHA-512(R ‖ A ‖ message)**; **S = r + h·a**. The signature is (R, S), 64 bytes. Verify: **S·G = R + h·A**. No modular inverse anywhere
| Toy value (a = 7, A = (0, 6)) | Working mod 19 |
|---|---|
| r (toy) and R = rG | r = 5, R = 5G = (9, 16) |
| h (toy hash) | 6 |
| S = r + h·a | 5 + 42 = 47 ≡ **9** |
| Verify S·G = R + h·A | 9G = (7, 6) and 5G + 42G = 47G = 9G ✓ |
- The nonce must stay secret and unique: a known r gives **a = (S − r)/h** ((9 − 5)/6 = 4 · 16 ≡ 7); a reused r on a second message (h₂ = 10, S₂ = 18) gives **a = (S₁ − S₂)/(h₁ − h₂)** = 9/4 ≡ 7
- So Ed25519 **derives r**: the 32-byte private key is hashed with SHA-512; the first half (clamped) is a, the second half is a secret **prefix**, and r = SHA-512(prefix ‖ message). Same message: same r and the same signature, nothing new. New message: a fresh r only the key holder can compute
- The public key A is a **compressed point**: 255 bits of y plus one bit for the sign of x, 32 bytes; x is recomputed from the curve equation

# Invalid Points
## Invalid-Curve Attacks and the Cofactor
- Because the formulas never use b, code that skips validation happily computes with a point from a **different curve** chosen by the attacker, often one with a **tiny order**
- **Toy attack on Bob (d = 7):** P = (8, 1) isn't on our curve (1 ≠ 8³ + 2·8 + 2 ≡ 3) but lies on y² = x³ + 2x, where it has **order 5**: P, 2P, 3P, 4P, O. Bob computes 7 · P = (9, 4) = 2P, keeps it secret, derives a key from it and sends a reply with a MAC
- **The oracle step:** Mallory derives a key from each of the 5 candidates and checks Bob's MAC; only 2P matches, so **d ≡ 2 (mod 5)**. The point (7, 1), of order 3 on y² = x³ + 2x + 1, gives **d ≡ 1 (mod 3)**. The **Chinese remainder theorem** combines remainders: of 2, 7, 12, only 7 fits both, so d ≡ 7 (mod 15). Real attacks use many small orders (real ECDH keeps only x, which leaves a ± ambiguity that extra queries resolve)
- **Defence: validate every received point:** check y² ≡ x³ + ax + b (mod p), reject O, and when the cofactor isn't 1, check it's in the prime-order subgroup (or clamp, as X25519 does). The JDK's `KeyFactory` accepts an off-curve `ECPoint`, but ECDH's `doPhase` rejects it with an `InvalidKeyException`; hand-written curve maths gets no such check
- **The cofactor in one line:** number of points = cofactor × n; it's 1 for P-256, secp256k1 and the toy curve, and 8 for Curve25519/Ed25519
![Mallory sends Bob the off-curve point (8, 1) of order 5. Bob computes 7 times it, (9, 4), keeps it secret, derives a key K from it and sends a reply with a MAC under K. Mallory tries the five candidates O, (8, 1), (9, 4), (9, 13), (8, 16) against the tag; only (9, 4) = 2P matches, so d mod 5 = 2. A point of order 3 gives d mod 3 = 1, and the Chinese remainder theorem gives d = 7](diagrams/invalid-oracle.svg)

# In Practice
## In Practice
- **Choosing a curve:** Ed25519 for signatures and X25519 for key exchange in new designs; P-256 when a standard, partner or compliance rule requires it; secp256k1 only for blockchain work
- **Key formats:** a P-256 point is 65 bytes uncompressed (`04 ‖ x ‖ y`) or 33 compressed (`02`/`03` ‖ x), and 91 bytes as Java's `getEncoded()`; X25519 and Ed25519 raw keys are 32 bytes (44 with Java's X.509 header)
- **Wallet and signing bugs:** a repeated r across signatures, a nonce from `Random` or a counter, or a biased nonce gives away the key
- **Code review:** flag hand-written elliptic-curve maths (secret-dependent branches, `BigInteger` timing), points decoded from untrusted bytes without an on-curve check, and "is the signature unique?" assumptions that ignore malleability
