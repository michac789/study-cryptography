<!-- Lecture 14: Elliptic Curves for Real -->
# The Curve
## Curves Over a Prime Field
- An elliptic curve used in crypto is the set of points (x, y) with **y² = x³ + ax + b mod p** for a prime p, plus one extra point **O** (the "point at infinity"), which acts as zero: P + O = P
- Over the real numbers it's a smooth curve; mod p it's a scatter of dots, mirrored about the middle: if (x, y) is a point, so is (x, p − y), which is **−P**
- **The toy curve:** y² = x³ + 2x + 2 mod 17 has 18 points plus O, so **19 points in all**
- Check a point by plugging it in: (5, 1) gives 1² = 1 and 5³ + 2·5 + 2 = 137 ≡ 1 (mod 17), so it's on the curve; "≡" means "equal mod p"
- Lecture 11 treated this as a black box (d × G is easy, undoing it is hard); this lecture opens the box

## Point Addition and Doubling
- **Add** P + Q: draw the line through them, find the third point where it meets the curve, and flip it over the x-axis
- **Double** P + P: the same, with the **tangent** line at P. **P + (−P) = O** (the line is vertical)
- Mod p, "divide" means **multiply by a modular inverse**: 2⁻¹ ≡ 9 (mod 17) because 2 · 9 = 18 ≡ 1; `BigInteger.modInverse` computes it
| Step | Slope m | x₃ = m² − x₁ − x₂ | y₃ = m(x₁ − x₃) − y₁ | Result |
|---|---|---|---|---|
| G + 2G = (5, 1) + (6, 3) | (3 − 1)/(6 − 5) = **2** | 4 − 5 − 6 ≡ 10 | 2(5 − 10) − 1 ≡ 6 | **(10, 6) = 3G** |
| G + G = 2 · (5, 1) | (3·5² + a)/(2·1) = 77/2 ≡ 9 · 9 ≡ **13** | 169 − 10 ≡ 6 | 13(5 − 6) − 1 ≡ 3 | **(6, 3) = 2G** |
- The formulas use **a but never b**; that detail matters for invalid-curve attacks below

## Multiples of G and the Discrete Log
- Adding G = (5, 1) to itself visits **all 18 points, then 19G = O**: G has **order n = 19**, and scalars work mod n (20G = G)
| k | kG | k | kG | k | kG |
|---|---|---|---|---|---|
| 1 | (5, 1) | 8 | (13, 7) | 15 | (3, 16) |
| 2 | (6, 3) | 9 | (7, 6) | 16 | (10, 11) |
| 3 | (10, 6) | 10 | (7, 11) | 17 | (6, 14) |
| 4 | (3, 1) | 11 | (13, 10) | 18 | (5, 16) |
| 5 | (9, 16) | 12 | (0, 11) | 19 | O |
| 6 | (16, 13) | 13 | (16, 4) | | |
| 7 | (0, 6) | 14 | (9, 1) | | |
- **Double-and-add** computes d × G from d's bits: double for every bit, also add G for a 1. 13 = 1101₂: G → 2G → 3G → 6G → 12G → **13G = (16, 4)**, 5 operations instead of 12; a 256-bit d takes about 256 doublings and 128 additions
- **The elliptic-curve discrete log:** given Q = (0, 6), find d with d × G = Q. Here, try all 19: d = 7. On a 256-bit curve the best known attacks take about **√n ≈ 2¹²⁸** steps, so a 256-bit curve gives about 128-bit security, like 3072-bit RSA
- Plain double-and-add **branches on secret bits**, so its timing can leak the key (the timing-attack idea from Lecture 5); real libraries use constant-time methods such as the Montgomery ladder

# Named Curves
## P-256, secp256k1, Curve25519, Ed25519
- Real systems use a handful of **named curves** with fixed, published parameters; never invent your own
| Curve | Equation (mod p) | Prime p | Cofactor | Used for | Java 21 |
|---|---|---|---|---|---|
| **P-256** (secp256r1) | y² = x³ − 3x + b | 2²⁵⁶ − 2²²⁴ + 2¹⁹² + 2⁹⁶ − 1 | 1 | ECDSA, ECDH; JWT `ES256` | `ECGenParameterSpec("secp256r1")` |
| **secp256k1** | y² = x³ + 7 | 2²⁵⁶ − 2³² − 977 | 1 | Bitcoin and Ethereum signatures | Not in the built-in provider; use Bouncy Castle |
| **Curve25519** (Montgomery form) | y² = x³ + 486662x² + x | 2²⁵⁵ − 19 | 8 | **X25519** key exchange (RFC 7748) | `"X25519"` |
| **edwards25519** (twisted Edwards form) | −x² + y² = 1 + d·x²y² | 2²⁵⁵ − 19 | 8 | **Ed25519** signatures (RFC 8032) | `"Ed25519"` |
- P-256 and secp256k1 use the same y² = x³ + ax + b shape as the toy curve, so the toy formulas apply unchanged
- On a plain JDK 21, `KeyPairGenerator.getInstance("EC")` with `"secp256k1"` throws `InvalidAlgorithmParameterException: Curve not supported`; Bouncy Castle's provider supports it

## X25519 and Ed25519 Under the Hood
- **X25519** works with **x-coordinates only** and multiplies with the **Montgomery ladder**: two running points R0, R1 with R1 − R0 = G, and for **every** bit one add and one double, so 0 bits and 1 bits cost the same
- Curve25519 has **8 × ℓ points** (ℓ a prime near 2²⁵²): a **cofactor of 8**. X25519 clears the private key's low three bits (and fixes its top bits), so small-subgroup parts of a point are wiped out
- Curve25519 was also chosen so that its **"twist"** (where x values that aren't on the curve land) is secure too, which is why **any 32-byte string** works as an X25519 public key (Lecture 11)
- **Ed25519** uses the same curve in **twisted Edwards form**, whose addition formula is **complete**: one formula covers adding, doubling and O, with no special cases to get wrong
- An Ed25519 public key is a **compressed point**: 255 bits of y plus one bit for the sign of x, 32 bytes; x is recomputed from the curve equation

# ECDSA
## ECDSA's Equations on the Toy Curve
- **Keys:** private d in [1, n − 1]; public **Q = d × G**. Toy: n = 19, d = 7, Q = 7G = (0, 6)
- **Sign hash z:** pick a secret nonce k; **r = x(k × G) mod n**; **s = k⁻¹ (z + r·d) mod n**; the signature is (r, s)
- **Verify:** w = s⁻¹, u₁ = z·w, u₂ = r·w; accept if x(u₁G + u₂Q) mod n = r. It needs only Q, never d
| Toy value | Message 1 | Message 2 |
|---|---|---|
| Hash z (toy; really SHA-256 of the message) | 4 | 11 |
| Nonce k (reused!) | 3 | 3 |
| r = x(3G) = x(10, 6) | 10 | 10 |
| s = 3⁻¹(z + 10·7) mod 19, with 3⁻¹ = 13 | 13 · 74 ≡ **12** | 13 · 81 ≡ **8** |
| Verify: u₁G + u₂Q | 13G + 4Q = (10, 6) ✓ | 18G + 6Q = (10, 6) ✓ |
- **Malleability:** (r, n − s) also verifies (toy: (10, 7) is valid too), so never use a signature's bytes as a unique ID; Bitcoin insists on the smaller ("low-s") value

## Nonce Reuse Recovers the Private Key
- Two signatures with the **same r** mean the **same k**, and the attacker knows z₁, z₂, s₁, s₂ and r. Subtracting the two s equations gives **k = (z₁ − z₂) / (s₁ − s₂)**, then **d = (s₁·k − z₁) / r**, all mod n
- **By hand on the toy curve** (signatures (10, 12) and (10, 8), hashes 4 and 11):
| Step | Working mod 19 | Result |
|---|---|---|
| z₁ − z₂, s₁ − s₂ | 4 − 11 = −7 ≡ 12;  12 − 8 = 4 | 12 / 4 |
| 4⁻¹ | 4 · 5 = 20 ≡ 1 | 5 |
| **k** | 12 · 5 = 60 ≡ 3 | **3** |
| s₁·k − z₁ | 12 · 3 − 4 = 32 ≡ 13 | 13 / 10 |
| 10⁻¹ | 10 · 2 = 20 ≡ 1 | 2 |
| **d** | 13 · 2 = 26 ≡ 7 | **7**; check 7G = (0, 6) = Q |
- In Java it's two lines: `k = z1.subtract(z2).multiply(s1.subtract(s2).modInverse(n)).mod(n)` and `d = s1.multiply(k).subtract(z1).multiply(r.modInverse(n)).mod(n)`; the same lines break a real P-256 or secp256k1 key
- This is the game-console failure from Lecture 13, and how wallets with bad random generators lost coins: anyone scanning public signatures for a repeated r can do it. Fix: deterministic nonces (RFC 6979) or Ed25519

# Attacks
## Invalid-Curve Attacks and the Cofactor
- Because the formulas never use b, code that skips validation will happily compute with a point from a **different curve** chosen by the attacker, often one with a **tiny order**
- **Toy attack on Bob (d = 7):** P = (8, 1) isn't on our curve (1 ≠ 8³ + 2·8 + 2 ≡ 3) but lies on y² = x³ + 2x, where it has **order 5**. Bob returns 7 · P = (9, 4) = 2P, so **d ≡ 2 (mod 5)**; the point (7, 1), of order 3, gives **d ≡ 1 (mod 3)**; together d ≡ 7 (mod 15). Real attacks repeat this with many small orders and combine the answers
- **Defence: validate every received point:** check y² ≡ x³ + ax + b (mod p), reject O, and (when the cofactor isn't 1) make sure it's in the prime-order subgroup
- In JDK 21's built-in provider, `KeyFactory` accepts an off-curve `ECPoint`, but ECDH's `doPhase` rejects it (`InvalidKeyException: Point is not on curve`); hand-written curve maths gets no such check
- **The cofactor in one line:** number of points = cofactor × n; it's 1 for P-256, secp256k1 and the toy curve, and 8 for Curve25519/Ed25519, which is why X25519 clears the key's low three bits

## Where You'll Meet It
- **Choosing a curve:** Ed25519 for signatures and X25519 for key exchange in new designs; P-256 when a standard, partner or compliance rule requires it; secp256k1 only for blockchain work
- **Key formats:** a P-256 point is 65 bytes uncompressed (`04 ‖ x ‖ y`) or 33 compressed (`02`/`03` ‖ x), and 91 bytes as Java's `getEncoded()`; X25519 and Ed25519 raw keys are 32 bytes (44 with Java's X.509 header)
- **Wallet and signing bugs:** a repeated r across signatures, a nonce from `Random` or a counter, or a biased nonce gives away the key
- **Code review:** flag hand-written elliptic-curve maths, points decoded from untrusted bytes without an on-curve check, and "is the signature unique?" assumptions that ignore malleability
