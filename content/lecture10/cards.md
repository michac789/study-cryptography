<!-- Lecture 10: Passwords & Key Derivation -->
# Why Fast Hashes Fail
## Offline Guessing
- Password tables **leak** (backups, SQL injection, stray dumps); the attacker then tests guesses **offline**: no login page, no rate limit, no lockout
- A hash can't be reversed, but a **guessable input** is found by hashing guesses and comparing (Lecture 3); what matters is **guesses per second**
- One GPU computes around **10 billion SHA-256 hashes a second**, and human passwords have little entropy (Lecture 2)
- **Time to crack ≈ number of candidates ÷ guesses per second**; each guess costs one hash
- A slow password hash makes **each guess** expensive. For example PBKDF2-HMAC-SHA256 (below) at OWASP's **600,000 iterations** is 600,000 HMACs, about 1.2 million SHA-256 runs (an HMAC is two hashes, Lecture 5), so roughly **10⁶ times** the work: about 10⁴ guesses a second
![A fast hash costs 1 unit per guess, about 10^10 guesses per second, so every 8-letter lowercase password falls in 21 seconds; PBKDF2 with 600,000 iterations costs about a million times more, 10^4 guesses per second, about 8 months](diagrams/cost.svg)
| Password space | Candidates | SHA-256 (10¹⁰ guesses/s) | PBKDF2, 600,000 iterations (≈ 10⁴ guesses/s) |
|---|---|---|---|
| 6 digits (a PIN) | 10⁶ | 0.0001 s | about 100 s |
| 8 lowercase letters | 26⁸ ≈ 2.1 × 10¹¹ | about **21 s** | about **8 months** |
| 12 random characters (of 94) | 94¹² ≈ 4.8 × 10²³ | about 1.5 million years | far beyond reach |

## Never Store Passwords Encrypted
- Encryption is **reversible by design**: whoever gets the key (an attacker, an insider, a log line) reads **every** password at once
- Users **reuse** passwords, so one leak opens their email, bank and shop accounts too
- Login only has to **check** a guess, never recover the password: store a **one-way, slow, salted** hash
- Never keep a password in a reversible store "for support" or for reminder emails; offer a reset link instead

# Salt and Pepper
## Salt and Pepper
- A **salt** is a random value, unique **per password** (16 bytes from `SecureRandom`, Lecture 2), stored in the clear **next to the hash**: equal passwords get **different hashes**, and each user must be attacked separately
- It defeats **precomputed tables** (common passwords hashed once in advance). **Rainbow tables** are a compact form: precomputed chains that store only each chain's two ends, trading lookup time for storage. A random salt makes both useless
- A salt is **not secret** and does **not** slow down a single guess; the work factor does that. A fixed app-wide "salt" or the username repeats, so tables still pay off
- A **pepper** is a **secret key** kept **outside the database** (secrets manager, HSM), the same for all users: e.g. `HMAC(pepper, …)` as an extra keyed step next to the salted slow hash (NIST SP 800-63B suggests an extra keyed KDF iteration with a secret salt known only to the verifier, stored separately from the hashes). A stolen database alone can't even be tested
- The pepper is **an extra layer, not a replacement**: if it leaks too, you're back to salted hashes, and rotating it means waiting for each user's next login
![Without a salt, alice and carol both store a941a4c4fd0c01cd for sunshine and a precomputed table finds them; with a random salt per user, the same password gives unrelated hashes](diagrams/salt.svg)

# Slow, Memory-Hard Hashes
## PBKDF2: HMAC in a Chain
- **In:** the password P, a salt, an iteration count c and an output length. **Out:** a key or stored hash. Each step is HMAC-SHA256 keyed with the password (Lecture 5)
- **One output block:** U₁ = HMAC(P, salt ‖ INT(1)), then U₂ = HMAC(P, U₁), and so on up to U_c; the block is **T₁ = U₁ ⊕ U₂ ⊕ … ⊕ U_c** (32 bytes). INT(1) is the block number as 4 bytes, big-endian
- Every step needs the one before, so one guess costs c HMACs in a row, and the XOR keeps every step's work in the result
- **The output-length trap:** each extra 32 bytes is a whole new chain (T₂ starts from salt ‖ INT(2)), so 64 bytes doubles **your** cost. The attacker checks only T₁ against the stored first 32 bytes. Ask for at most 32 bytes
![PBKDF2 chain: salt and block number 1 go into HMAC keyed with the password, giving U1; U1 goes into HMAC giving U2, and so on to Uc; T1 is the XOR of all U values; a 64-byte output needs a second full chain T2 that the attacker never computes](diagrams/pbkdf2.svg)

## Memory-Hardness: Argon2id and scrypt
- PBKDF2 needs almost no memory, so a GPU runs thousands of guesses side by side. A **memory-hard** hash needs a **big block of memory per guess**
- **How:** fill a large array where each block is computed from earlier ones, then read it back at **positions that depend on the data** (so on the password). Keep the whole array, or recompute missing blocks along their chain whenever one is read: either way, memory × time per guess stays high
- **Argon2id** (RFC 9106; winner of the Password Hashing Competition): **m** = memory in KiB (it fills 1 KiB blocks), **t** = passes over that memory, **p** = lanes (parallel threads). "**id**" is a hybrid: like **Argon2i** (positions independent of the password, so access patterns leak nothing) for the first half of the first pass, then like **Argon2d** (data-dependent positions, hardest for GPUs)
- **scrypt:** N = number of blocks (a power of 2), r = block size (each block is 128·r bytes), p = independent parallel copies. Memory per copy ≈ **128 · N · r bytes**: N = 2¹⁷, r = 8 gives 128 × 131,072 × 8 = 2²⁷ bytes = **128 MiB**
![Memory-hard: fill V0 to V(N-1) where each block is the hash of the previous one, then N times read a block at position X mod N chosen by the running state; keeping fewer blocks means recomputing them](diagrams/memory-hard.svg)

## bcrypt and Stored Hash Strings
- **bcrypt** is built on the Blowfish cipher's slow key setup: **cost** is log₂ of the rounds, so cost 12 = 2¹² = 4,096 rounds of that setup. It needs only about 4 KB of memory: slow, but not memory-hard
- bcrypt reads at most **72 bytes** of password: the key is XORed into Blowfish's 18 four-byte subkeys (18 × 4 = 72). Later bytes are ignored (some libraries reject them); in UTF-8, 72 bytes can be fewer than 72 characters
- Store the algorithm and settings **with** the hash, so a login can recompute it and settings can be raised later. Argon2 example: `$argon2id$v=19$m=19456,t=2,p=1$pswhSTmiSevfxRSiwyxxmg$RNENaUjgTr9Ndqvwjs+l1+Epl5N81X7TplVaqtFr64I`; bcrypt example: `$2b$12$WTyr.dwW.2rmfYYpbmOOuucNCBoD/Q4.deusutSJANZu0XIcAYfGC`
| Part | Meaning |
|---|---|
| `$argon2id` | the algorithm |
| `$v=19` | Argon2 **version** 0x13 = 19 (not memory) |
| `$m=19456,t=2,p=1` | 19,456 KiB = **19 MiB** of memory, 2 passes, 1 lane |
| `$pswh…xmg$RNEN…64I` | the 16-byte salt (22 chars) and 32-byte hash (43 chars), Base64 without `=` padding |
| `$2b$12$` | bcrypt version 2b, cost 12 |
| then 22 + 31 chars | the 16-byte salt, then a 23-byte hash, in bcrypt's own Base64: 60 characters in all |

## Choosing and Coding a Password Hash
| Algorithm | Memory-hard | You tune | OWASP minimum | Notes |
|---|---|---|---|---|
| **Argon2id** | **Yes** | m, t, p | m = 19 MiB, t = 2, p = 1 | **First choice** (OWASP, RFC 9106) |
| **scrypt** | Yes | N, r, p | N = 2¹⁷, r = 8, p = 1 (128 MiB) | Solid second choice |
| **bcrypt** | No | cost (2^cost rounds) | cost 10 | Fine for older systems; 72-byte limit |
| **PBKDF2** | No | iterations | 600,000 with HMAC-SHA256 | For **FIPS** rules (NIST SP 800-132); in the JDK |
- **Never** a plain fast hash (MD5, SHA-1, SHA-256, SHA-3), salted or not. These are minimums: use as much memory and time as your login traffic allows, measured on your servers, and **rehash** with new settings when an old hash verifies at login
- **JDK:** `SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256")` with `new PBEKeySpec(password, salt, 600_000, 256)` (256 bits = one block); take the password as a `char[]` and call `spec.clearPassword()`
- **Argon2** isn't in JDK 21: Bouncy Castle's `Argon2BytesGenerator` with `new Argon2Parameters.Builder(Argon2Parameters.ARGON2_id)`, or Spring Security's `Argon2PasswordEncoder` (bcrypt: `BCryptPasswordEncoder`)
- **Verify** by recomputing with the stored salt and settings, then compare with `MessageDigest.isEqual` (constant time, Lecture 5)

# Keys From Secrets
## HKDF: Extract and Expand
- **HKDF** (RFC 5869) is for a **strong** secret, such as a random master key or a secret two parties already share, that must become **several independent keys**. It's fast on purpose
- **Extract:** PRK = HMAC(salt, IKM). The input key material (IKM) may be strong but unevenly spread (some bit patterns likelier than others); the PRK is one **uniform** 32-byte key. The salt needn't be secret (no salt: 32 zero bytes)
- **Expand:** T(0) is empty, T(i) = HMAC(PRK, T(i−1) ‖ info ‖ i) with i a single byte 1, 2, …, 255; the output is T(1) ‖ T(2) ‖ … cut to the first L bytes. So at most **255 × 32 = 8,160 bytes** with SHA-256
- The **info** label separates purposes: `"app v1 enc"` and `"app v1 mac"` give unrelated keys from one secret. JDK 21 has no HKDF class: build it on `Mac.getInstance("HmacSHA256")` and check it against RFC 5869's test vectors, or use Bouncy Castle's `HKDFBytesGenerator`
![HKDF: Extract computes PRK as HMAC of the IKM keyed with the salt; Expand computes T(1) = HMAC(PRK, info, 0x01), T(2) = HMAC(PRK, T(1), info, 0x02) and so on, and the output is the first L bytes](diagrams/hkdf.svg)
| | HKDF | Password KDF (Argon2id, scrypt, bcrypt, PBKDF2) |
|---|---|---|
| Input | High-entropy secret (random key) | Low-entropy human password |
| Speed | **Fast** on purpose (a few HMACs) | **Slow** on purpose (tunable cost) |
| Job | Many independent keys from one | Make every guess expensive |
| On a password | **Wrong**: guessing stays fast | Right |

## Where You'll Meet It
- **Login systems:** `users.password_hash` holding `$argon2id$…` or `$2b$12$…` strings; frameworks such as Spring Security's `DelegatingPasswordEncoder` prefix the algorithm so old hashes can be upgraded at login
- **"Encrypt with a password":** password managers, encrypted archives and backups, Java keystores (PKCS #12 files use a password-based KDF). The recipe: Argon2id or PBKDF2 with a random salt → 256-bit AES key → AES-GCM (Lecture 9); store `salt || settings || nonce || ciphertext || tag`
- **Deriving keys:** separate encryption and MAC keys, or per-tenant keys, from one master key with HKDF and distinct info labels; TLS 1.3 derives all its traffic keys with HKDF (RFC 8446)
- **Code review:** look for `MessageDigest` on passwords, a missing or fixed salt, low iteration counts, `PBEKeySpec` asking for more than 256 bits, `String.equals` on hashes, passwords stored with `Cipher`, and a password's bytes used directly as an AES key
