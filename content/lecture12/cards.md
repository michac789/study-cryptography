<!-- Lecture 12: RSA -->
# The Public Padlock
## The Public Padlock
- A key pair: the **public key** is like an **open padlock** you hand out to anyone; the **private key** is the only key that opens it, and it never leaves its owner
- Anyone can snap the padlock shut on a message (**encrypt to** you); only you can open it (**decrypt**)
- Diffie–Hellman (Lecture 11) needs both parties to take part; with RSA you can encrypt to someone who is **offline**, knowing only their public key
- Publishing the public key is safe; what matters is knowing it's **really** the recipient's (as with DH's man-in-the-middle)
![Bob keeps his private key and hands out copies of an open padlock, his public key, to Alice and Carol; Alice snaps a padlock shut on her message; only Bob's private key opens it](diagrams/padlock.svg)

# A Toy RSA
## A Toy RSA Key
- Pick two secret primes **p** and **q**; the public **modulus** is **n = p × q**
- **φ(n) = (p − 1)(q − 1)** ("phi of n"); it's easy to compute only if you know p and q
- Pick a public exponent **e** that shares no factor with φ(n); the private exponent **d** is the number with **e × d = 1 (mod φ(n))**
- **Public key (n, e)**; **private key d** (p, q and φ(n) are secret too)
| Step | Toy value |
|---|---|
| p, q | 5, 11 (secret) |
| n = p × q | **55** (public) |
| φ(n) = 4 × 10 | 40 (secret) |
| e | **3** (public): no common factor with 40 |
| d | **27** (secret), since 3 × 27 = 81 = 2 × 40 + 1 |

## Finding d: the Modular Inverse
- Mod 40 there are no fractions, so "dividing by 3" means **multiplying by 3's inverse**: the number d with 3 × d = 1 (mod 40)
- **By search:** try d = 1, 2, 3, …: 3 × d mod 40 goes 3, 6, 9, …, 39, 2, 5, … and first hits **1 at d = 27** (3 × 27 = 81 = 2 × 40 + 1). Fine for toys, hopeless when d has about 3072 bits
- **The extended Euclidean algorithm** finds it in a few steps, even for huge numbers. Here one division does it: 40 = 13 × 3 + 1, so 1 = 40 − 13 × 3, so 3 × (−13) = 1 (mod 40), and −13 + 40 = **27**
- An inverse exists **only if** the two numbers share no factor: 2 has none mod 40 (2 × d is even, 1 + 40k is odd). That's why e must share no factor with φ(n)
- Java: `BigInteger.valueOf(3).modInverse(BigInteger.valueOf(40))` returns 27 (and throws `ArithmeticException` for 2)
![Finding the inverse of 3 mod 40: trying d = 1, 2, 3 … until 3 × d mod 40 is 1, at d = 27; the extended Euclidean step 40 = 13 × 3 + 1 gives 3 × (−13) = 1, and −13 + 40 = 27](diagrams/inverse.svg)
## Encrypt, Decrypt and Why It Works
- **Encrypt:** c = mᵉ mod n. **Decrypt:** m = cᵈ mod n. Both use fast square-and-multiply (Lecture 11)
- Toy: m = 7 gives 7³ = 343 = 6 × 55 + 13, so **c = 13**; then 13²⁷ mod 55 = **7**
- **Why it works:** e × d = 1 + k × φ(n), so cᵈ = m^(e×d) = m × (m^φ(n))ᵏ, and **m^φ(n) = 1 (mod n)** (Euler's theorem, for m sharing no factor with n; the result holds for every m)
- Toy check: e × d = 81 = 1 + 2 × 40, and 7⁴⁰ mod 55 = 1, so 7⁸¹ = 7 × 1 × 1 = 7 (mod 55)
| | Public key (n, e) | Private key d |
|---|---|---|
| Who has it | Anyone | Only the owner |
| Job | Encrypt: c = mᵉ mod n | Decrypt: m = cᵈ mod n |
| Toy | (55, 3): 7 → 13 | 27: 13 → 7 |

# Real Keys
## Generating a Real Key
- **Random primes:** for RSA-3072, `SecureRandom` (Lecture 2) picks a random odd **1536-bit** number with its top bits set; about **1 in 530** such numbers is prime, so a few hundred candidates are tried
- **Primality test:** each candidate is checked with **Miller–Rabin**, a fast random test: a non-prime passes one round with chance at most 1/4, so 64 rounds leave at most 2⁻¹²⁸
- **p ≠ q:** if p = q then n = p², and √n gives p at once. Also check that e shares no factor with p − 1 and q − 1, or pick another prime
- **e = 65537** (2¹⁶ + 1): it's prime, and in binary it's 1 followed by 15 zeros and a 1, so mᵉ needs only **16 squarings and 1 multiply**. Never pick a tiny e such as 3 for real keys
- `KeyPairGenerator.getInstance("RSA")` with `initialize(3072)` does all of this (in a fraction of a second). The JDK computes d modulo λ(n), the least common multiple of p − 1 and q − 1: a divisor of φ(n) that works the same way
![Key generation: SecureRandom gives a random odd 1536-bit candidate, Miller–Rabin rejects non-primes and keeps a prime; twice, for p and q with p ≠ q; then n = p × q (3072 bits), e = 65537 and d = e⁻¹ mod φ(n)](diagrams/keygen.svg)
## Factoring and Key Sizes
- Everyone sees n. Computing d needs φ(n), which needs **p and q**: RSA's security rests on **factoring n** being hard
- Factoring 55 is instant. A 3072-bit n has **925 decimal digits**; the best known methods are far faster than trying divisors, yet still hopeless at this size (publicly factored records are around 800 bits, after thousands of CPU-years)
- **2048 bits** is the minimum today; **3072 bits** matches 128-bit security (NIST SP 800-57); 1024-bit keys are retired
- Bigger keys cost speed: a private-key operation (decrypt) on RSA-3072 takes **about 1–2 ms** on a fast laptop and several ms on small CPUs; the public-key operation with e = 65537 is about 30 times faster
| RSA modulus | Decimal digits | Security level | Use |
|---|---|---|---|
| 1024 bits | about 309 | about 80 bits | Retired: don't use |
| 2048 bits | 617 | 112 bits | Minimum today |
| 3072 bits | 925 | 128 bits | Recommended for new keys |

# Textbook RSA Is Broken
## Three Flaws of Textbook RSA
- **Textbook RSA** is the raw c = mᵉ mod n with no padding. It must never be used as it is, at **any** key size
- **Deterministic:** the same message always gives the same ciphertext; for a few possible messages ("yes"/"no"), an attacker encrypts each guess with the **public** key and compares
- **Malleable:** multiplying ciphertexts multiplies plaintexts. Toy: 13 × 2³ mod 55 = **49**, which decrypts to **14 = 2 × 7**, with no key and no error (like CTR bit flips, Lecture 7)
- **Small messages:** with e = 3, m = 3 gives 3³ = 27, below n = 55, so the mod never wraps and the cube root of 27 gives m back. A real 32-byte secret with e = 3 is just as exposed: m³ has at most 768 bits, far below a 3072-bit n
![Textbook RSA's three flaws on the toy key: encrypting 7 twice gives 13 both times; Mallory multiplies 13 by 8 to get 49, which decrypts to 14; m = 3 gives c = 27, and the cube root of 27 is 3](diagrams/flaws.svg)

# OAEP
## OAEP in Three Steps
- **OAEP** (RFC 8017) turns the message into a **full-size, random-looking block** before the RSA step. **MGF1** stretches its input into as many pseudo-random bytes as needed by hashing it with a counter; "mask" means XOR with those bytes (as with the one-time pad, Lecture 1)
- **Step 1:** pick a fresh random 32-byte **seed**; build the data block: a hash (of an empty label), zero bytes, a 01 byte, then the message. **Step 2:** mask the data block with MGF1(seed). **Step 3:** mask the seed with MGF1(masked data block). Then c = (00 ‖ masked seed ‖ masked data block)ᵉ mod n
- **Decrypt** runs the steps backwards and **checks the format** (the hash, the zeros, the 01). A fresh seed each time means "yes" encrypts differently every time; a changed ciphertext turns into **garbage** after decryption and fails the format check
- **Not sender authentication:** anyone with the public key can make a valid OAEP ciphertext. It hides the message; it doesn't say who sent it
- **Size limit:** k − 2 × 32 − 2 bytes with SHA-256 (k = the key size in bytes): **318 bytes** for RSA-3072, 190 for RSA-2048. The older **PKCS #1 v1.5** padding is the cautionary tale: servers that revealed whether its padding was valid let attackers decrypt messages with many queries (**Bleichenbacher**, 1998). Use OAEP
![OAEP in three steps: a random seed; the data block (hash, zeros, 01, message) XORed with MGF1(seed); the seed XORed with MGF1(masked data block); the 384-byte block 00, masked seed, masked data block goes into RSA](diagrams/oaep.svg)
## RSA-OAEP in Java
- `KeyPairGenerator.getInstance("RSA")`, `initialize(3072)`, `generateKeyPair()`
- `Cipher.getInstance("RSA/ECB/OAEPWithSHA-256AndMGF1Padding")`: the **ECB** is a historical label; RSA handles one block and there's no ECB mode
- Always pass `new OAEPParameterSpec("SHA-256", "MGF1", MGF1ParameterSpec.SHA256, PSource.PSpecified.DEFAULT)`: without it, the JDK uses **SHA-1 inside MGF1** for this name while many other libraries use SHA-256, and decryption fails with `BadPaddingException`
- Avoid `Cipher.getInstance("RSA")` alone (**PKCS #1 v1.5** in the JDK) and raw `BigInteger.modPow` (**textbook** RSA)
| Input to `doFinal` | RSA-3072, OAEP with SHA-256 |
|---|---|
| Up to 318 bytes | One 384-byte ciphertext, different every time |
| 319 bytes or more | `IllegalBlockSizeException` |
| A tampered ciphertext (decrypt) | `BadPaddingException` |

# In Practice
## In Practice
- **Encrypting a small secret for a recipient:** an API token, a password for a backend service, a symmetric key; RSA encrypts **only a few hundred bytes** per operation (318 for RSA-3072)
- **Code review:** flag `Cipher.getInstance("RSA")`, OAEP without an explicit `OAEPParameterSpec`, hand-rolled `modPow` RSA, and keys under 2048 bits
- **Key generation:** use `KeyPairGenerator` with 3072 bits for new keys; never pick your own primes or a small e
- **Older TLS:** RSA key transport encrypted the session secret to the server's RSA key; TLS 1.3 (RFC 8446) removed it because it gives **no forward secrecy** (Lecture 11)
