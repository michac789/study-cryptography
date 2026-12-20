<!-- Lecture 12: Public-Key Crypto II: RSA & Hybrid Encryption -->
# Encrypting to a Public Key
## The Public Padlock
- A key pair: the **public key** is like an open padlock you hand out to anyone; the **private key** opens it and never leaves its owner
- Anyone can encrypt **to** you with your public key; only you can decrypt
- Diffie–Hellman (Lecture 11) agrees a shared key with both parties taking part; with RSA you can encrypt to a recipient who is **offline**, knowing only their public key
- Publishing the public key is safe; what matters is knowing it's **really** the recipient's (as with DH's man-in-the-middle)

# RSA by Hand
## A Toy RSA Key
- Pick two secret primes **p** and **q**; the public modulus is **n = p × q**
- φ(n) = (p − 1)(q − 1); pick a public exponent **e** with no common factor with φ(n); find **d** with **e × d = 1 (mod φ(n))**
- **Encrypt:** c = mᵉ mod n. **Decrypt:** m = cᵈ mod n
- Public key (n, e); private key d (and p, q, φ(n) stay secret too); real keys use e = **65537**
| Step | Toy value |
|---|---|
| p, q | 5, 11 |
| n = p × q | **55** (public) |
| φ(n) = 4 × 10 | 40 (secret) |
| e | **3** (public) |
| d | **27**, since 3 × 27 = 81 = 2 × 40 + 1 |
| Encrypt m = 7 | 7³ = 343 = 6 × 55 + 13, so **c = 13** |
| Decrypt c = 13 | 13²⁷ mod 55 = **7** |

## Why It's Hard to Break, and Key Sizes
- Everyone sees n; computing d needs φ(n), which needs **p and q**: RSA's security rests on **factoring n** being hard
- Factoring 55 is instant; factoring a 2048-bit n (617 decimal digits) is far beyond any known method
- **2048 bits** is the minimum today; **3072 bits** matches 128-bit security (NIST SP 800-57); 1024-bit keys are retired
- Bigger keys cost speed: RSA key generation and private-key operations slow down sharply as n grows
| RSA modulus | Security level | Use |
|---|---|---|
| 1024 bits | about 80 bits | Retired: don't use |
| 2048 bits | 112 bits | Minimum today |
| 3072 bits | 128 bits | Recommended for new keys |

# Textbook RSA Is Broken
## Deterministic and Malleable
- **Textbook RSA** (raw mᵉ mod n, no padding) must never be used as it is
- **Deterministic:** the same message always gives the same ciphertext; for a small set of messages ("yes"/"no", a salary band) an attacker encrypts each guess with the **public** key and compares
- **Malleable:** multiplying ciphertexts multiplies plaintexts; with the toy key, 13 × 2³ mod 55 = 49, which decrypts to **14 = 2 × 7**, with no key and no error
- The same lesson as CTR bit flips (Lecture 6): encryption alone doesn't prove integrity

## OAEP: Randomized Padding
- **OAEP** (PKCS #1 v2 and later, RFC 8017) mixes the message with a **fresh random seed** through a hash-based mask (MGF1) before the RSA step
- Encrypting "yes" twice gives **different** ciphertexts; a changed ciphertext fails the padding check on decrypt
- Message limit: k − 2·hLen − 2 bytes, so **318 bytes** for RSA-3072 with SHA-256 (190 for RSA-2048)
- **PKCS #1 v1.5** encryption padding is the cautionary tale: its padding errors gave **Bleichenbacher's padding-oracle attack** (1998), and variants keep turning up; use OAEP for new code
- OAEP isn't a signature: anyone with the public key can encrypt a fresh message (RSA can also sign, with different padding)

# Hybrid Encryption
## RSA Wraps the Key, AES Encrypts the Data
- RSA is **orders of magnitude slower** than AES and takes only a **small** message, but a 32-byte AES-256 key fits easily
- **Hybrid encryption:** make a **fresh random AES key** per message, seal the data with **AES-GCM** (Lecture 9), then encrypt **only that key** with the recipient's RSA public key
- Send **wrapped key + nonce + ciphertext + tag**; the recipient unwraps the key with the private key, then decrypts (and checks the tag)
- The general pattern is **KEM/DEM**: a key-encapsulation mechanism for the key, a data-encapsulation mechanism (an AEAD) for the data
- **Several recipients:** encrypt the data once, and wrap the same data key once for each recipient's public key
| | RSA-OAEP | AES-GCM |
|---|---|---|
| Key | Public/private pair | One shared secret key |
| Speed | Slow (about a millisecond per private-key operation) | Very fast |
| Input size | At most 318 bytes (RSA-3072, SHA-256) | Any size |
| Job in hybrid | Wraps the 32-byte data key | Encrypts and authenticates the data |

## RSA in Java
- `KeyPairGenerator.getInstance("RSA")` with `initialize(3072)`
- `Cipher.getInstance("RSA/ECB/OAEPWithSHA-256AndMGF1Padding")`: the **ECB** is a historical label; RSA handles one block and there's no ECB mode
- Always pass an explicit `new OAEPParameterSpec("SHA-256", "MGF1", MGF1ParameterSpec.SHA256, PSource.PSpecified.DEFAULT)`: without it, the JDK uses **SHA-1 inside MGF1** while many other libraries use SHA-256, and decryption fails with `BadPaddingException`
- Hybrid: `rsa.init(Cipher.WRAP_MODE, publicKey, oaep)` + `rsa.wrap(aesKey)`; to open, `UNWRAP_MODE` + `rsa.unwrap(wrapped, "AES", Cipher.SECRET_KEY)`
- `Cipher.getInstance("RSA")` alone means **PKCS #1 v1.5** padding in the JDK; raw `BigInteger.modPow` is textbook RSA: avoid both
| Piece | Bytes (RSA-3072) |
|---|---|
| Wrapped AES key | 384 |
| GCM nonce | 12 |
| GCM tag | 16 |
| Total overhead | **412**, plus the data |

## Where You'll Meet It
- **Envelope encryption:** data sealed with a data key, and the data key wrapped by another key
- **PGP and S/MIME email:** one random session key per message, wrapped for each recipient's public key
- **Encrypting for a recipient:** a file for a colleague, a secret only one backend service can decrypt, a client encrypting a field for the server
- **Older TLS:** RSA key transport wrapped the session secret with the server's RSA key; TLS 1.3 (RFC 8446) removed it because it gives **no forward secrecy** (Lecture 11)
