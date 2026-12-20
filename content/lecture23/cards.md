<!-- Lecture 23: Breaking Things -->
# Chosen-Ciphertext Attacks
## The CBC Padding Oracle
- Decryption alone, with no integrity (Lecture 6), lets an attacker **feed in ciphertext of her choice** and learn from how the server reacts
- A **padding oracle** answers one bit: was the PKCS #7 padding valid after CBC decryption? (a distinct error, status code, or response time)
- In CBC, plaintext block Pᵢ = D(Cᵢ) ⊕ Cᵢ₋₁; the attacker tweaks bytes of the **previous** block Cᵢ₋₁ and watches the padding bit to solve for D(Cᵢ) one byte at a time
- Starting from valid padding `01`, then `02 02`, and so on, each byte costs **at most 256 guesses**; the whole message falls **without the key**
- Our local demo recovers a 3-block secret (`Transfer $10000 to account …`) in a few thousand oracle calls; the lesson is **verify the MAC/tag before decrypting** (encrypt-then-MAC or an AEAD, Lecture 9)

## Bleichenbacher: RSA PKCS #1 v1.5
- RSA encryption padding **PKCS #1 v1.5** builds a block `00 02 ‖ random ‖ 00 ‖ message`; a server that reveals whether a decryption **starts with `00 02`** is an oracle
- Multiplying a ciphertext by sᵉ multiplies the plaintext by s (RSA is malleable, Lecture 12); a conforming answer means s·m lands in the interval **[2B, 3B)**, where B = 2^(8(k−2))
- Each conforming s **narrows the range of possible m**; repeat with cleverly chosen s until one value remains — the full plaintext, with no private key
- Called the **"million-message attack"** (Bleichenbacher, 1998); it keeps returning (DROWN, ROBOT) because TLS carried RSA key transport for years
- Our toy runs the real algorithm on a 128-bit key and recovers the message in thousands of queries; defences: **OAEP** for new code, and make the error and timing identical whether or not padding is valid

# Reuse and Structure
## ECB Cut-and-Paste
- ECB encrypts each block **independently** (Lecture 6), so equal plaintext blocks give equal ciphertext blocks — and **blocks can be rearranged**
- No key is needed to **cut and paste** whole blocks between ciphertexts: splice a block encrypting `admin=true` into another message, or swap two records
- Classic trick: line a field up on a block boundary so a chosen value (`role=user....`) sits in its own block, then replace that block with one you harvested elsewhere
- The fix is the same as always: an **AEAD** binds every block to the whole message and its context (AAD, Lecture 9), so a spliced block fails the tag check

## Keystream & Nonce Reuse
- A stream cipher or CTR/GCM with a **repeated (key, nonce)** reuses the keystream: c₁ ⊕ c₂ = p₁ ⊕ p₂, the **two-time pad** (Lectures 8, 9)
- The XOR of two plaintexts leaks structure; **crib-dragging** a guessed phrase in one message reveals the same bytes of the other, with **no key**
- Our demo XORs two CTR ciphertexts made under one nonce: guessing `Hello Bob, the ` in the first message prints `Hi Alice! Meet ` from the second
- **GCM is worse:** two messages under one nonce also leak the polynomial hash key H, so the attacker can **forge** valid tags (Lecture 9) — one repeat costs confidentiality *and* authenticity

# Protocols and Randomness
## Downgrade Attacks
- A protocol that still offers **old versions or weak "export" ciphers** lets an active attacker (Mallory, Lecture 2) steer both sides down to the weak option
- Examples: **export-grade RSA/DH** (FREAK, Logjam) forced 512-bit keys an attacker could break; **POODLE** pushed clients back to SSL 3.0 CBC
- A negotiation is only as strong as its **weakest enabled option**, and the handshake itself must be authenticated so the choice can't be tampered with
- Defences: **remove** obsolete versions and ciphers entirely, and authenticate the negotiation (TLS 1.3 fixes the version and signs the transcript, Lecture 15)

## When the Randomness Fails
- Crypto assumes unpredictable keys and nonces (Lecture 2); when the generator breaks, strong algorithms give **no protection**
- **Debian OpenSSL (2008):** a patch removed almost all entropy, so the generator's output depended mostly on the process ID — only tens of thousands of possible keys, all enumerable
- **Dual_EC_DRBG:** a NIST-listed PRNG whose constants could hide a **backdoor** for whoever chose them; later withdrawn — a caution about trusting unexplained magic numbers
- **Game-console ECDSA:** a console reused one ECDSA **nonce**, exposing its signing key (Lecture 13); **Android `SecureRandom` (2013):** weak seeding gave some Bitcoin wallets repeated nonces, and coins were stolen

# In Practice
## The Lessons
- **Authenticate first:** reject tampered ciphertext (MAC/tag) **before** decrypting; prefer an AEAD over raw CBC/CTR
- **Don't leak:** make padding and verification errors — and ideally timing — identical; one distinguishable bit is an oracle
- **One (key, nonce) once; fresh IVs;** deterministic nonces (RFC 6979 / EdDSA) remove a whole class of bugs
- **Trust the generator:** seed from the OS CSPRNG, never a PID or clock; remove dead protocol versions; don't roll your own — use vetted libraries

## Where You'll Meet It
- **Code review:** a distinct "bad padding" error, a reused IV/nonce, ECB mode, or RSA PKCS #1 v1.5 decryption are findings to flag
- **Pentest and CVE reports:** padding-oracle, Bleichenbacher/ROBOT, FREAK/Logjam/POODLE and weak-RNG advisories, and what each requires
- **"Why we banned that mode":** the reason a team forbids CBC-without-a-MAC, PKCS #1 v1.5, or `new Random()` for secrets
- **Incident response:** recognising that a leaked nonce, a reused key, or a weak RNG can mean rotating keys, not just patching code
