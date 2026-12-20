<!-- Lecture 9: Authenticated Encryption (AEAD) -->
# Why One Primitive
## Encryption Needs Authentication
- Encryption alone is **malleable** (Lectures 6 and 8): flip a CTR or ChaCha20 ciphertext bit and the same plaintext bit flips, with no error. A MAC (Lecture 5) detects changes but hides nothing; real systems need **both**, on every message
- **Encrypt-then-MAC** (the older recipe): encrypt with key K₁, then HMAC the **IV ‖ ciphertext** with a separate key K₂; the receiver checks the tag (in constant time) **before** decrypting, so forged bytes never reach the decryptor
- **MAC-then-encrypt** (old TLS CBC suites): the MAC sits *inside* the encryption, so the receiver must decrypt and **remove the padding before** it can even find the MAC. A padding error and a MAC error then differ (by message or by timing): that's Lecture 6's **padding oracle**. **Lucky 13** (2013) read it from timing alone, even with identical error messages
- **Encrypt-and-MAC:** the MAC of the **plaintext** travels in the clear. A MAC is deterministic, so the same plaintext always gets the same tag, and an eavesdropper sees **which messages are equal**
- Two keys, two steps and the right order are easy to get wrong: that's why one primitive should do it all
| Order | What the receiver does first | What leaks |
|---|---|---|
| **Encrypt-then-MAC** | Checks the tag on the ciphertext | Nothing: forgeries are rejected unread |
| MAC-then-encrypt | Decrypts and unpads, then checks the MAC | Padding errors: a padding oracle |
| Encrypt-and-MAC | Decrypts, then checks the MAC of the plaintext | Equal plaintexts, through equal tags |
![Encrypt-then-MAC: the sender encrypts with K1, MACs IV and ciphertext with K2 and sends IV, ciphertext and tag; the receiver checks the tag first and decrypts only on a match](diagrams/etm.svg)

## AEAD: Authenticated Encryption with Associated Data
- One primitive, one key: **confidentiality + integrity + authenticity** together
- **Encrypt:** (key, **nonce**, plaintext, **associated data**) → **ciphertext ‖ tag**: the ciphertext is as long as the plaintext, the tag is usually 16 bytes
- **Decrypt:** (key, nonce, associated data, ciphertext ‖ tag) → the exact plaintext, **or an error**; a changed bit, wrong key, wrong nonce or wrong AAD all fail, and no plaintext is released
- Use an AEAD wherever you would have reached for plain CBC or CTR
![AEAD inputs and outputs: key, nonce, plaintext and associated data go in; ciphertext and a 16-byte tag come out; decryption returns the plaintext or an error](diagrams/aead.svg)

# The Standard AEADs and Their MACs
## AES-GCM: Counter Blocks and a One-Time Mask
- **AES-GCM** (NIST SP 800-38D) = AES in **counter mode** (Lecture 6) for secrecy + **GHASH**, a polynomial MAC, for the tag
- **The counter block:** the 96-bit nonce ‖ a **32-bit counter**. Counter **1** is set aside for the tag; the data uses counters **2, 3, 4, …**
- **Limit per message:** a 32-bit counter minus the 2 values not used for data gives (2³² − 2) blocks × 16 bytes = 68,719,476,704 bytes ≈ **64 GB**
- **The tag** = GHASH(AAD, ciphertext) ⊕ **AES_K(nonce ‖ 1)**. That AES output is a **one-time mask**: a fresh nonce gives a fresh mask, which hides GHASH's value (like Poly1305's s in Lecture 5)
- Decrypting uses the same counter blocks; GCM only ever runs AES forwards
![AES-GCM: counter blocks nonce‖2, nonce‖3 encrypt the data; GHASH chains the AAD, ciphertext and length blocks with multiply-by-H; the result is XORed with the mask AES(nonce‖1) to give the tag](diagrams/gcm.svg)

## GHASH: Lecture 5's Polynomial MAC, With 128-Bit Blocks
- **The hash key** H = **AES_K(0¹²⁸)**, AES of an all-zero block: secret, and the same for every message under the key
- **The coefficients:** the AAD, then the ciphertext (each zero-padded to 16-byte blocks), then a **length block** (the AAD's and the ciphertext's lengths in bits, 64 bits each)
- **The value:** with blocks X₁ … Xₘ, GHASH = **X₁·Hᵐ ⊕ X₂·Hᵐ⁻¹ ⊕ … ⊕ Xₘ·H**: a polynomial evaluated at the secret point H, exactly the shape of Poly1305's c₁·rⁿ + … + cₙ·r
- **The arithmetic** is in **GF(2¹²⁸)**: "plus" is XOR, and "times" is **multiplication of 128-bit blocks**, the same idea as Lecture 7's bytes as polynomials, but with 128 bits instead of 8 (reduced by x¹²⁸ + x⁷ + x² + x + 1)
- **Computed as a chain:** Y = 0, then for each block Y = (Y ⊕ Xᵢ)·H. One multiply per block, which CPUs speed up with carry-less multiply instructions
| | Poly1305 (Lecture 5) | GHASH (in GCM) |
|---|---|---|
| Block | 16 bytes + a `01` byte | 16 bytes |
| Arithmetic | Numbers mod 2¹³⁰ − 5 | GF(2¹²⁸): XOR and block multiply |
| Secret point | r | H = AES_K(0¹²⁸) |
| Mask | s | AES_K(nonce ‖ 1) |

## ChaCha20-Poly1305: A Fresh Poly1305 Key per Message
- **RFC 8439:** Lecture 8's ChaCha20 stream cipher + Lecture 5's Poly1305, with a **one-time key derived per message**
- **Key derivation:** run ChaCha20 with the key, the nonce and **block counter 0**; the **first 32 bytes** of that 64-byte block are the Poly1305 key (r = bytes 0–15, s = bytes 16–31); the other 32 are thrown away
- **Encryption** uses block counters **1, 2, 3, …**; then Poly1305 covers **AAD ‖ pad ‖ ciphertext ‖ pad ‖ len(AAD) ‖ len(ciphertext)**: each pad is zeros up to a 16-byte boundary, each length 8 bytes, little-endian
- Both AEADs are safe defaults; pick by platform speed, not by security
| | AES-GCM | ChaCha20-Poly1305 |
|---|---|---|
| Key | 128, 192 or 256 bits | 256 bits |
| Nonce | **96 bits** (12 bytes) | **96 bits** (12 bytes) |
| Tag | **128 bits** (16 bytes) | **128 bits** (16 bytes) |
| Fastest on | CPUs with AES instructions | Any CPU, in plain software (phones, small devices) |
| JCA name | `AES/GCM/NoPadding` | `ChaCha20-Poly1305` (JDK 11+) |
![ChaCha20-Poly1305: ChaCha20 block 0 gives 64 bytes whose first 32 are the Poly1305 key r and s; blocks 1, 2, 3 encrypt the data; Poly1305 runs over AAD, pad, ciphertext, pad and the two lengths](diagrams/chacha-poly-key.svg)

## MACs From a Block Cipher: CBC-MAC and CMAC
- **CBC-MAC:** run AES in CBC mode (Lecture 6) with IV = 0 and keep only the **last block** as the tag: sᵢ = AES_K(sᵢ₋₁ ⊕ mᵢ). It is safe **only** when every message has the same fixed length
- **The forgery:** from tags t₁, t₂ of one-block messages m₁, m₂, the two-block message **m₁ ‖ (m₂ ⊕ t₁)** gets tag **t₂**: after m₁ the chain holds t₁, and XORing t₁ in again cancels it. Also never use a random IV, or the encryption key, for CBC-MAC
- **CMAC** (NIST SP 800-38B, RFC 4493) fixes it: two subkeys come from AES_K(0), and the **last block** is XORed with K₁ (if full) or K₂ (after padding with `80 00…`), so a published tag is never a state anyone can keep chaining from. 16-byte tag; not in JDK 21, Bouncy Castle has `CMac`
- **AES-CCM** = CTR encryption + CBC-MAC over an input that **starts with the lengths**, which makes CBC-MAC safe: the AEAD in Wi-Fi WPA2 (CCMP) and Bluetooth LE. You'll meet CMAC in payment HSMs, smart cards and 4G/5G integrity checks
| MAC family | Examples | Where you'll meet it |
|---|---|---|
| Block cipher | CBC-MAC (fixed length only), **CMAC** | Payments, smart cards, CCM |
| Hash | **HMAC** (Lecture 5), KMAC (SHA-3), keyed BLAKE2/3 | APIs, webhooks, libsodium |
| Polynomial, one-time key | **Poly1305** (Lecture 5), **GHASH** (GCM's tag) | Inside AEADs |
| Short keyed hash | SipHash | Hash tables, against flooding attacks |
![CBC-MAC forgery: m1 gives t1, m2 gives t2; the two-block message m1 then m2 XOR t1 feeds AES exactly m2 in its second step, so its tag is t2](diagrams/cbcmac.svg)

## Associated Data (AAD)
- **Authenticated but not encrypted**: readable context that the ciphertext is bound to (it goes into GHASH or Poly1305, not into the keystream)
- Example: user 42's tax ID is encrypted; Mallory copies the ciphertext into **her** row (user 77)
- **Without AAD** it decrypts fine and the app shows her Alice's data; **with** `"users/42/tax_id"` as AAD, decrypting in row 77 fails the tag check
- Good AAD: table + row ID + column, a tenant ID, a schema or key version, a header; the reader must rebuild the **same bytes** to decrypt

# The Nonce Rules
## A Nonce Is Unique per Key: the Numbers
- **Never encrypt twice with the same (key, nonce)**. The nonce is public and stored next to the ciphertext. It must be **unique, not unpredictable**: AES or ChaCha20 only ever sees nonce ‖ counter, never the attacker's data, so knowing the next nonce lets her test nothing (unlike Lecture 6's CBC IV, which is XORed into her chosen block)
- **Random 96-bit nonces:** by the birthday bound (Lecture 3), the chance that n random values contain a repeat is about **n² / (2 · 2⁹⁶) = n² / 2⁹⁷**
- **Worked:** n = 2³² gives 2⁶⁴ / 2⁹⁷ = **2⁻³³**, about 1 in 8.6 billion: that's why NIST SP 800-38D caps random nonces at **2³² messages per key**. At n = 2⁴⁸ the formula gives 2⁻¹: a repeat is likely (about 39%)
- **Borderline at scale:** 2³² is only 5 days at 10,000 messages a second. So use **counter nonces** (if the counter survives restarts and isn't shared between servers), rotate the key before the limit, or **XChaCha20-Poly1305**, whose 192-bit nonce (Lecture 8) makes random nonces safe
| Nonce strategy | Pros | Risk |
|---|---|---|
| Random 12 bytes from `SecureRandom` | Stateless, easy | Birthday bound: ≤ 2³² messages per key |
| Counter (0, 1, 2, …) | Never repeats while state is kept | Reset on restart, or two servers with one key |
| Random 24 bytes (XChaCha20-Poly1305) | Random is safe at any realistic volume | Not in the JDK (libsodium, Tink) |
| Fixed or reused | — | **Breaks everything** |

## What Nonce Reuse Breaks
- **Secrecy:** same key + nonce → **same keystream**: c₁ ⊕ c₂ = p₁ ⊕ p₂, Lecture 8's two-time pad; one known message reveals the other
- **GCM's mask cancels:** write Gᵢ(H) for message i's GHASH. Then tag₁ = G₁(H) ⊕ M and tag₂ = G₂(H) ⊕ M with the **same** mask M, so **tag₁ ⊕ tag₂ = G₁(H) ⊕ G₂(H)**: a polynomial equation in H whose coefficients (the AADs and ciphertexts) are public. Solving it gives a few candidates for H, then M = tag₁ ⊕ G₁(H), and **any tag can be forged**
- **The mod-13 toy of Lecture 5, again:** tags 9 = 2r + s and 5 = 5r + s; subtracting cancels s and leaves 3r ≡ 9, so r = 3, s = 3. GCM is the same move, with H for r and the mask for s
- **ChaCha20-Poly1305:** same nonce → same block 0 → the **same r and s** for two messages → exactly the Lecture 5 forgery
- One repeat costs **both** confidentiality and authenticity, for that key; the fix is a new key, not a patch
![Nonce reuse in GCM: two tags made with the same mask M; XORing them cancels M and leaves an equation in H only, as subtracting two Poly1305 tags cancels s in the mod-13 toy](diagrams/nonce-reuse.svg)

# In Practice
## AEAD in Java
- `Cipher.getInstance("AES/GCM/NoPadding")` with `new GCMParameterSpec(128, nonce)`; a fresh 12-byte nonce from `SecureRandom` each time
- `cipher.updateAAD(aad)` **before** `doFinal`; `doFinal` returns **ciphertext ‖ 16-byte tag**; store `nonce ‖ ciphertext ‖ tag`
- On decrypt, any change throws **`AEADBadTagException`**: treat it as tampering, log it, don't retry or return partial data
- `Cipher.getInstance("ChaCha20-Poly1305")` with `new IvParameterSpec(nonce)` (12 bytes) and a `KeyGenerator.getInstance("ChaCha20")` key
- The JDK refuses to re-init the **same** `Cipher` object with the same key and nonce for encryption; a new `Cipher`, a restart or another server isn't stopped: uniqueness is your job
| Call | Purpose |
|---|---|
| `new GCMParameterSpec(128, nonce)` | 128-bit tag, 12-byte nonce |
| `updateAAD(aad)` | Bind the context (before `doFinal`) |
| `doFinal(plain)` | Ciphertext ‖ tag |
| `AEADBadTagException` | Tag check failed: nothing decrypted |

## Where You'll Meet It
- **Field-level encryption:** a credit card number or tax ID in a database column, sealed with AES-GCM and the row ID + column as AAD
- **Encrypted cookies and tokens:** session data the client stores but can neither read nor change (`base64(nonce ‖ ciphertext ‖ tag)`)
- **TLS 1.3:** every record is protected by an AEAD, usually AES-GCM or ChaCha20-Poly1305 (RFC 8446)
- **File and backup encryption** in modern tools and libraries: chunks sealed with an AEAD, with the chunk number in the AAD
- **Code review and scanners:** CBC with HMAC in the wrong order, a fixed GCM nonce, or random nonces under one key for billions of messages
