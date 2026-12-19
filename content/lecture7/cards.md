<!-- Lecture 7: Authenticated Encryption (AEAD) -->
# Why One Primitive
## Encryption Needs Authentication
- Encryption alone is **malleable** (Lecture 5): flip a CTR ciphertext bit and the same plaintext bit flips, with no error
- A MAC (Lecture 4) detects changes but hides nothing; real systems need **both**, on every message
- **Encrypt-then-MAC** (the older recipe): encrypt with key K₁, then HMAC the **IV ‖ ciphertext** with a separate key K₂; the receiver checks the tag (in constant time) **before** decrypting
- Other orders (MAC-then-encrypt, as in old TLS CBC suites) led to padding-oracle attacks; two keys and two steps are easy to get wrong
| Order | What the MAC covers | Verdict |
|---|---|---|
| **Encrypt-then-MAC** | The ciphertext (and IV) | **Safe**; reject before decrypting |
| MAC-then-encrypt | The plaintext, then all encrypted | Fragile: padding oracles |
| Encrypt-and-MAC | The plaintext, MAC sent in clear | Fragile: the MAC can leak about the plaintext |

## AEAD: Authenticated Encryption with Associated Data
- One primitive, one key: **confidentiality + integrity + authenticity** together
- Encrypt: (key, **nonce**, plaintext, **associated data**) → **ciphertext ‖ tag** (usually a 16-byte tag; ciphertext as long as the plaintext)
- Decrypt: the exact plaintext, **or an error**; a changed bit, wrong key, wrong nonce or wrong AAD all fail, and no plaintext is released
- Use an AEAD wherever you would have reached for plain CBC or CTR

# The Standard AEADs and Their MACs
## AES-GCM and ChaCha20-Poly1305
- **AES-GCM** (NIST SP 800-38D): AES in counter mode for secrecy + **GHASH**, a fast polynomial MAC over the AAD and ciphertext, for the tag
- **ChaCha20-Poly1305** (RFC 8439): the ChaCha20 stream cipher + a **one-time Poly1305 key** derived per message (Lecture 4)
- Both are safe defaults; pick by platform speed, not by security
| | AES-GCM | ChaCha20-Poly1305 |
|---|---|---|
| Key | 128, 192 or 256 bits | 256 bits |
| Nonce | **96 bits** (12 bytes) | **96 bits** (12 bytes) |
| Tag | **128 bits** (16 bytes) | **128 bits** (16 bytes) |
| Fastest on | CPUs with AES instructions | Any CPU, in plain software (phones, small devices) |
| JCA name | `AES/GCM/NoPadding` | `ChaCha20-Poly1305` (JDK 11+) |

## MACs From a Block Cipher: CBC-MAC and CMAC
- **CBC-MAC:** run AES in CBC mode (Lecture 5) with IV = 0 and keep only the **last block** as the tag: sᵢ = AES_K(sᵢ₋₁ ⊕ mᵢ). It is safe **only** when every message has the same fixed length
- **The forgery:** from tags t₁, t₂ of one-block messages m₁, m₂, the two-block message **m₁ ‖ (m₂ ⊕ t₁)** gets tag **t₂**: after m₁ the chain holds t₁, and XORing t₁ in again cancels it. Also never use a random IV, or the encryption key, for CBC-MAC
- **CMAC** (NIST SP 800-38B, RFC 4493) fixes it: two subkeys come from AES_K(0), and the **last block** is XORed with K₁ (if full) or K₂ (after padding with `80 00…`), so a published tag is never a state anyone can keep chaining from. 16-byte tag; not in JDK 21, Bouncy Castle has `CMac`
- **AES-CCM** = CTR encryption + CBC-MAC over an input that **starts with the lengths**, which makes CBC-MAC safe: the AEAD in Wi-Fi WPA2 (CCMP) and Bluetooth LE. You'll meet CMAC in payment HSMs, smart cards and 4G/5G integrity checks
| MAC family | Examples | Where you'll meet it |
|---|---|---|
| Block cipher | CBC-MAC (fixed length only), **CMAC** | Payments, smart cards, CCM |
| Hash | **HMAC** (Lecture 4), KMAC (SHA-3), keyed BLAKE2/3 | APIs, webhooks, libsodium |
| Polynomial, one-time key | **Poly1305** (Lecture 4), **GHASH** (GCM's tag) | Inside AEADs |
| Short keyed hash | SipHash | Hash tables, against flooding attacks |

## Associated Data (AAD)
- **Authenticated but not encrypted**: readable context that the ciphertext is bound to
- Example: user 42's tax ID is encrypted; Mallory copies the ciphertext into **her** row (user 77)
- **Without AAD** it decrypts fine and the app shows her Alice's data; **with** `"users/42/tax_id"` as AAD, decrypting in row 77 fails the tag check
- Good AAD: table + row ID + column, a tenant ID, a schema or key version, a header; the reader must rebuild the **same bytes** to decrypt

# The Nonce Rules
## A Nonce Is Unique per Key
- **Never encrypt twice with the same (key, nonce)**; the nonce is public, stored next to the ciphertext, and needn't be secret or unpredictable, only unique
- **Random 96-bit nonces:** by the birthday bound (Lecture 3), repeats become likely after about **2⁴⁸** messages
- So NIST SP 800-38D caps random nonces at **2³² messages per key**: repeat chance roughly n²/2⁹⁷ = 2⁶⁴/2⁹⁷ = 2⁻³³, below one in 4 billion
- **Counter nonces** never repeat, if the counter survives restarts and is never shared between servers; past the limit, **rotate the key**
| Nonce strategy | Pros | Risk |
|---|---|---|
| Random 12 bytes from `SecureRandom` | Stateless, easy | Birthday bound: ≤ 2³² messages per key |
| Counter (0, 1, 2, …) | Never repeats while state is kept | Reset on restart, or two servers with one key |
| Fixed or reused | — | **Breaks everything** |

## What Nonce Reuse Breaks
- Same key + nonce → **same keystream**: c₁ ⊕ c₂ = p₁ ⊕ p₂, the two-time pad (Lecture 5); one known message reveals the other
- **GCM:** two tags under one nonce let an attacker solve for the hash key H, then **forge tags** for messages of her choice
- **ChaCha20-Poly1305:** the same nonce gives the same Poly1305 key, which was meant for one message only, so forgeries follow
- One repeat costs **both** confidentiality and authenticity, for that key; the fix is a new key, not a patch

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
