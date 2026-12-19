<!-- Lecture 8: Passwords & Key Derivation -->
# Why Fast Hashes Fail
## Offline Guessing
- Password tables **leak** (backups, SQL injection, stray dumps); the attacker then tests guesses **offline**: no login page, no rate limit, no lockout
- A hash can't be reversed, but a **guessable input** is found by hashing guesses (Lecture 3); what matters is **guesses per second**
- One GPU computes around **10 billion SHA-256 hashes a second**; human passwords have little entropy (Lecture 2)
- **Time to crack ≈ number of candidates ÷ guesses per second**, and each guess costs one hash
| Password space | Candidates | At 10^10 SHA-256/s | At 100,000 × the cost per guess |
|---|---|---|---|
| 6 digits (a PIN) | 10^6 | instant | about 10 s |
| 8 lowercase letters | 26^8 ≈ 2.1 × 10^11 | about **21 s** | about **24 days** |
| 12 random characters (of 94) | 94^12 ≈ 4.8 × 10^23 | about 1.5 million years | far beyond reach |

## Never Store Passwords Encrypted
- Encryption is **reversible by design**: whoever gets the key (an attacker, an insider, a log line) reads **every** password at once
- Users **reuse** passwords, so one leak opens their email, bank and shop accounts too
- Login only has to **check** a guess, never recover the password: store a **one-way, slow, salted** hash
- Never put a password in a reversible store "for support" or for password-reminder emails; offer a reset link instead (Lecture 2)

# Salt and Pepper
## Salt
- A **salt** is a random value, unique **per password** (16 bytes from `SecureRandom`), stored in the clear **next to the hash**
- Equal passwords get **different hashes**, so the attacker can't spot shared passwords or crack them all at once
- Defeats **precomputed tables** (lists of common passwords and their hashes, rainbow tables): every user must be attacked **separately**
- A salt is **not secret** and does **not** slow down a single guess; the work factor does that
- A fixed, app-wide "salt" or the username as salt is weak: it repeats across apps or users, so tables still pay off
| Stored | Same password → same value? | Precomputed table works? |
|---|---|---|
| `SHA-256(password)` | Yes | Yes |
| `SHA-256(appSalt + password)`, one salt for everyone | Yes (within the app) | Yes, after one table for the app |
| Slow hash with a random salt per user | **No** | **No** |

## Pepper
- A **pepper** is a **secret key** kept **outside the database** (a secrets manager, an HSM or the app's config), the same for all users
- Typical use: `HMAC(pepper, password)` first, then the salted slow hash; NIST SP 800-63B recommends such a secret, stored separately
- A stolen database **alone** can't even be tested against guesses; it helps against SQL injection and leaked backups
- It's **an extra layer, not a replacement**: if the pepper leaks with the data, you're back to salted hashes
- Rotating a pepper is hard: hashes made with it can only be redone when each user next logs in

# Slow, Memory-Hard Hashes
## Work Factors and Memory-Hardness
- A **password hash** (password KDF) is **deliberately slow**, with a **work factor** you tune: iterations, or memory and time
- Your server pays the cost **once per login** (a fraction of a second); the attacker pays it **for every guess**
- **Memory-hard** hashes (scrypt, Argon2) need many MB **per guess**: a GPU has thousands of cores but little fast memory for each, so its advantage shrinks
- Hardware keeps getting faster: **raise the settings over time**, and rehash a user's password with the new settings when an old hash verifies at login
- Store the algorithm and settings **with** the hash: `$argon2id$v=19$m=19456,t=2,p=1$<salt>$<hash>` (the PHC string format)

## Choosing a Password Hash
| Algorithm | Memory-hard | You tune | OWASP minimum | Notes |
|---|---|---|---|---|
| **Argon2id** | **Yes** | memory, iterations, lanes | m = 19 MiB, t = 2, p = 1 | **First choice** (OWASP, RFC 9106); winner of the Password Hashing Competition |
| **scrypt** | Yes | N (cost), r, p | N = 2^17, r = 8, p = 1 | Solid second choice |
| **bcrypt** | No | cost: 2^cost rounds | cost 10 | Fine for older systems; uses only the **first 72 bytes** of the password |
| **PBKDF2** | No | iterations | 600,000 with HMAC-SHA256 | For **FIPS** requirements (NIST SP 800-132); built into the JDK |
- **Never** a plain fast hash (MD5, SHA-1, SHA-256, SHA-3), salted or not
- These are minimums: use as much memory and time as your login traffic can afford, measured on your own servers

## Password Hashing in Java
- PBKDF2 is in the JDK: `SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256")` with `new PBEKeySpec(password, salt, 600_000, 256)`; `generateSecret(spec).getEncoded()` gives 32 bytes
- Take the password as a **`char[]`** and call `spec.clearPassword()` afterwards: a `String` can't be wiped from memory
- Ask for at most the hash's output length (32 bytes for SHA-256): more output multiplies **your** cost, not the attacker's
- Argon2 isn't in JDK 21: use Bouncy Castle's `Argon2BytesGenerator` with `Argon2Parameters.Builder(Argon2Parameters.ARGON2_id)`, or Spring Security's `Argon2PasswordEncoder` (bcrypt: `BCryptPasswordEncoder`)
- Verify by recomputing with the stored salt and settings, then compare with **`MessageDigest.isEqual`** (constant time, Lecture 4)

# Keys From Secrets
## HKDF: Extract and Expand
- **HKDF** (RFC 5869) turns a **strong** secret (a random master key, a shared secret from a handshake) into **several independent keys**
- **Extract:** `PRK = HMAC(salt, input)` concentrates the input into one pseudorandom key (no salt? use 32 zero bytes)
- **Expand:** `T(i) = HMAC(PRK, T(i-1) || info || i)`, chained until there's enough output (up to 255 × 32 bytes); the **info** label makes each key different, e.g. `"app v1 enc"`, `"app v1 mac"`, a tenant ID
- JDK 21 has **no HKDF class**: build it on `Mac.getInstance("HmacSHA256")` and check it against the RFC 5869 test vectors, or use Bouncy Castle's `HKDFBytesGenerator` (newer JDKs add a built-in KDF API)
- **To encrypt with a password:** Argon2id or PBKDF2 with a random salt → 256-bit AES key → AES-GCM (Lecture 7); store `salt || settings || nonce || ciphertext || tag`
| | HKDF | Password KDF (Argon2id, scrypt, bcrypt, PBKDF2) |
|---|---|---|
| Input | High-entropy secret (random key) | Low-entropy human password |
| Speed | **Fast** on purpose (a few HMACs) | **Slow** on purpose (tunable cost) |
| Job | Many independent keys from one | Make every guess expensive |
| On a password | **Wrong**: guessing stays fast | Right |

## Where You'll Meet It
- **Login systems:** `users.password_hash` holding `$argon2id$…` or `$2b$12$…` (bcrypt) strings; frameworks such as Spring Security's `DelegatingPasswordEncoder` prefix the algorithm so old hashes can be upgraded
- **"Encrypt with a password":** password managers, encrypted archives and backups, Java keystores (PKCS #12 files use a password-based KDF)
- **Deriving keys:** TLS 1.3 derives all its traffic keys with HKDF (RFC 8446); apps derive separate encryption and MAC keys, or per-tenant keys, from one master secret
- **Code review:** look for `MessageDigest` on passwords, a missing or fixed salt, low iteration counts, `String.equals` on hashes, passwords stored with `Cipher`, and a password's bytes used directly as an AES key
