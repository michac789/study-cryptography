<!-- Lecture 13: Hybrid Encryption -->
# Why Hybrid
## Public-Key Crypto Is Slow and Small
- Public-key encryption lets anyone encrypt to you with only your public key, but on its own it's a poor way to carry data
- **Small:** RSA-OAEP takes at most **318 bytes** per operation with a 3072-bit key and SHA-256 (Lecture 12); X25519 (Lecture 11) doesn't encrypt at all, it only agrees a 32-byte secret
- **Slow:** on one laptop, an RSA-3072 private-key operation took about **1.6 ms** (about 0.2 MB/s), while AES-GCM (Lecture 9) ran at about **7 GB/s**: tens of thousands of times faster
- **Hybrid encryption:** public-key crypto handles one small thing, a **fresh random 32-byte key**; an AEAD encrypts the data, at any size, with that key. The key is used for one message, then deleted
| | Public-key part | Symmetric part |
|---|---|---|
| Job | Carry (or agree) a fresh key | Encrypt and authenticate the data |
| Input | One 32-byte key | Any size |
| Cost | One operation per message | Gigabytes per second |
| Examples | RSA-OAEP, X25519 | AES-GCM, ChaCha20-Poly1305 |

# KEM and DEM
## KEM/DEM: One Key Job, One Data Job
- **KEM (key encapsulation mechanism):** Encap(recipient's public key) → a **fresh random key K** plus its **encapsulation**, a small blob that only the private key can turn back into K
- **Decap**(private key, encapsulation) → the same K
- **DEM (data encapsulation mechanism):** an AEAD (Lecture 9) that seals the data with K, giving ciphertext ‖ tag
- Send **encapsulation ‖ ciphertext ‖ tag**; K itself never travels. Either half can be swapped (RSA ↔ X25519, AES-GCM ↔ ChaCha20-Poly1305) without touching the other
![KEM/DEM: the sender's KEM turns the recipient's public key into a fresh key K and an encapsulation; the DEM seals the data with K; encapsulation and ciphertext are sent; the recipient's Decap recovers K and the DEM opens the data](diagrams/kem-dem.svg)

## Two KEMs: RSA-OAEP Wrapping vs Ephemeral ECDH
- **RSA-OAEP key transport ("key wrapping"):** the sender picks a random AES key and encrypts it with the recipient's RSA public key; the encapsulation is the RSA ciphertext, **384 bytes** for RSA-3072
- **ECDH-based KEM:** the sender makes a **fresh (ephemeral) X25519 key pair**, runs Diffie–Hellman with the recipient's public key and derives K with **HKDF** (Lecture 10); the encapsulation is the **32-byte ephemeral public key**, and the ephemeral private key is deleted
- The recipient runs the same DH with their private key and the ephemeral public key, so they get the same K
- **Java, RSA:** `rsa.init(Cipher.WRAP_MODE, pub, oaep)` + `rsa.wrap(dek)`; open with `UNWRAP_MODE` + `rsa.unwrap(enc, "AES", Cipher.SECRET_KEY)`, with the explicit `OAEPParameterSpec` of Lecture 12
- **Both** rest on the recipient's long-term key: if it leaks later, every message ever sent to it opens (**no forward secrecy**, Lecture 11)
| | RSA-OAEP wrapping | Ephemeral X25519 KEM |
|---|---|---|
| Who makes K | The sender, at random | DH of both keys, then HKDF |
| Encapsulation | 384 bytes (RSA-3072) | 32 bytes |
| Recipient's work | One RSA private-key operation (~1.6 ms) | One X25519 (~0.07 ms) |
| Rests on | Factoring | The curve's discrete log |

# HPKE
## HPKE Step by Step
- **HPKE** (Hybrid Public Key Encryption, RFC 9180) is the standard, reviewed way to glue an ECDH KEM, HKDF and an AEAD together, so nobody has to invent the glue
- A common suite: **DHKEM(X25519, HKDF-SHA256)**, **HKDF-SHA256** and **AES-128-GCM** (or AES-256-GCM, ChaCha20-Poly1305)
- **Sender:** an ephemeral key pair (skE, pkE); dh = X25519(skE, pkR); shared secret = HKDF(dh, pkE ‖ pkR); the **key schedule** HKDF(shared secret, `info`) → AEAD key + nonce; AEAD-seal the message
- **Sent:** pkE (32 bytes) ‖ ciphertext ‖ tag (16 bytes) = **48 bytes** of overhead, against 412 for RSA-3072 wrapping + a GCM nonce and tag. Bob computes X25519(skR, pkE), the same dh, and repeats the HKDF steps
- `info` binds your application's context (a name and version); mixing pkE and pkR into HKDF ties the key to this exact exchange
![HPKE base mode: five sender steps (ephemeral key pair, X25519, HKDF to a shared secret, HKDF key schedule to key and nonce, AEAD seal), what is sent (pkE, ciphertext, tag) and how Bob repeats them](diagrams/hpke-flow.svg)

## HPKE's Idea in Java 21
- JDK 21 has **no HPKE API**, but it has HPKE's KEM through the new KEM API: `KEM.getInstance("DHKEM")`, then `newEncapsulator(pkR).encapsulate()` gives `key()` and `encapsulation()` (32 bytes each); the recipient calls `newDecapsulator(skR).decapsulate(enc)`
- The video builds the whole idea by hand as an **illustration**, not wire-compatible HPKE: `KeyAgreement.getInstance("X25519")`, an HKDF helper made from `HmacSHA256` (Lecture 10), then `AES/GCM/NoPadding`
- The derived key is used **once**, so a nonce derived by HKDF along with it is safe (HPKE does the same)
- For real HPKE, use a library: Google Tink (`HybridEncrypt`) or Bouncy Castle (`org.bouncycastle.crypto.hpke.HPKE`)
| Step | The illustration on JDK 21 |
|---|---|
| Ephemeral key pair | `KeyPairGenerator.getInstance("X25519")` |
| DH | `KeyAgreement`: `init`, `doPhase`, `generateSecret()` → 32 bytes |
| Derive | `hkdf(dh, label ‖ enc ‖ pkR, 44)` → 32-byte key + 12-byte nonce |
| Seal | `AES/GCM/NoPadding`; send `enc ‖ ct` |

# Envelopes and Recipients
## Envelope Encryption
- **Two layers of keys:** every object (file, row, backup) gets its own random **data key (DEK)**, and the DEK is wrapped by a **key-encryption key (KEK)**, the master key
- Store **wrapped DEK ‖ nonce ‖ ciphertext ‖ tag** together; the plaintext DEK exists only in memory while it's used
- The KEK stays inside a **KMS or HSM** (a service or device that never releases the key); the application sends it only the 32-byte DEK, to wrap or unwrap, never the data
- **Rotating the KEK** means re-wrapping small DEKs, not re-encrypting terabytes; deleting an object's wrapped DEK makes it unreadable for good
- The KEK can be symmetric (AES-GCM, or AES Key Wrap: JCA `AESWrap`, RFC 3394, 40 bytes for a 32-byte DEK) or a public key, which is exactly this lecture's hybrid encryption
![Envelope encryption: AES-GCM encrypts the object with a random DEK; the KMS wraps the DEK with a master key that never leaves it; wrapped DEK, nonce, ciphertext and tag are stored together](diagrams/envelope.svg)

## Many Recipients, Unknown Sender
- **Several recipients:** encrypt the data **once** with one DEK, then add one encapsulated copy of the DEK per recipient
- Per recipient: 384 bytes with RSA-3072; with an X25519 KEM, 32 (ephemeral key) + 32 (the encrypted DEK) + 16 (tag) = **80 bytes**
- **No sender authentication:** the recipient's public key is public, so **anyone** can make a message that decrypts perfectly; a valid tag only proves nobody changed the ciphertext after someone made it
- Mallory can replace a whole message with her own, encrypted to the same key. You also need to know who sent it: the sender **signs** it with their own private key, or uses **HPKE's auth mode**, which mixes the sender's static X25519 key into the DH
| Recipients | RSA-3072 key copies | X25519 KEM key copies |
|---|---|---|
| 1 | 384 bytes | 80 bytes |
| 3 | 1,152 bytes | 240 bytes |
| 10 | 3,840 bytes | 800 bytes |

# Key Formats and Sizes
## Key Formats: PEM, DER, PKCS#8, SPKI
- A key file has layers: the **key itself** (X25519: 32 bytes; RSA: the numbers n and e), inside a structure that **names the algorithm**, encoded as compact binary **DER**
- **SPKI** (X.509 SubjectPublicKeyInfo) holds a **public** key; **PKCS #8** holds a **private** key. An X25519 SPKI is 12 header bytes `30 2a 30 05 06 03 2b 65 6e 03 21 00` + 32 key bytes = **44 bytes**
- **PEM** = DER in Base64 between labels: `PUBLIC KEY` = SPKI, `PRIVATE KEY` = PKCS #8, `ENCRYPTED PRIVATE KEY` = password-protected PKCS #8, `RSA PRIVATE KEY` = the older PKCS #1 form. Every X25519 PEM public key starts `MCowBQYDK2VuAyEA`
- **Java:** `getEncoded()` returns SPKI (public) or PKCS #8 (private). To load PEM: strip the label lines, Base64-decode, then `KeyFactory.getInstance("RSA")` (or `"X25519"`, `"EC"`) with `X509EncodedKeySpec` / `PKCS8EncodedKeySpec`
- A PKCS #1 `RSA PRIVATE KEY` file is rejected by the stock JDK (`InvalidKeySpecException`): convert it once with `openssl pkcs8 -topk8 -nocrypt -in old.pem`
| Key | DER size |
|---|---|
| X25519 public (SPKI) / private (PKCS #8) | 44 / 48 bytes |
| RSA-3072 public (SPKI) | 422 bytes |
| RSA-3072 private (PKCS #8) | about 1,790 bytes |
![An X25519 public key in layers: the 32-byte key inside SPKI (algorithm ID 1.3.101.110), encoded as 44 bytes of DER, inside PEM's Base64 between BEGIN and END labels; the PEM labels and what they hold](diagrams/key-formats.svg)

## Security Levels Compared
- A security level of n bits means the best known attack costs about **2ⁿ** operations (Lecture 2); **128 bits** is today's usual target
- **Symmetric key:** level = key length (try every key). **Hash collisions:** half the output, by the birthday bound (Lecture 3)
- **RSA and mod-p DH** need huge numbers, because factoring and discrete logs mod p have special attacks; good curves have only generic ~√n attacks, so an **EC key is about twice the level** (Lecture 11)
- A hybrid scheme is only as strong as its **weakest** part: an AES-256 data key wrapped with RSA-2048 gives **112-bit** security
| Security bits | Symmetric | RSA / DH modulus | Elliptic curve | Hash (collisions) |
|---|---|---|---|---|
| 112 | 3DES (3-key) | 2048 | 224 | SHA-224 |
| **128** | **AES-128** | **3072** | **256 (P-256, X25519)** | **SHA-256** |
| 192 | AES-192 | 7680 | 384 (P-384) | SHA-384 |
| 256 | AES-256 | 15360 | 512+ (P-521) | SHA-512 |

# In Practice
## In Practice
- **Encrypting for one recipient:** a file for a colleague, a secret only one backend service can open, an app encrypting a form field for its server
- **Cloud storage and databases:** envelope encryption, with per-object data keys wrapped by a KMS master key
- **Email and files:** PGP and S/MIME wrap one session key per recipient; older TLS also did RSA key transport, which TLS 1.3 removed for lack of forward secrecy
- **HPKE inside protocols:** MLS group messaging (RFC 9420), Oblivious HTTP (RFC 9458) and TLS Encrypted Client Hello
- **Code review:** RSA-encrypting whole payloads, a raw DH secret used directly as a key, `Cipher.getInstance("RSA")` (PKCS #1 v1.5 padding), a reused "ephemeral" key, and "it decrypted, so it came from Alice"
