<!-- Lecture 13: Digital Signatures -->

# Sign and Verify
## How Signatures Work
- Generate a **key pair**: the **private key** signs and stays secret; the **public key** verifies and can be published
- **sign(private key, message) → signature**; **verify(public key, message, signature) → true / false**
- Change one bit of the message (or the signature) and verification fails; without the private key nobody can make a new valid signature
- Every scheme signs a **hash** of the message, so the hash must be collision-resistant (Lecture 3): a collision would let one signature cover two messages
- A signature is **not encryption**: the message is still readable. Sign for integrity and authenticity; encrypt separately for secrecy

## Signatures vs MACs
- A MAC (Lecture 5) uses **one shared key**, so every verifier can also forge, and nobody else can tell who made a tag
- A signature splits the roles: only the private-key holder can sign, anyone with the public key can check
- That gives **non-repudiation** (Lecture 2): a third party can be shown that Alice signed, as long as her private key stayed private
- Signatures are slower and bigger, so between two services that already share a secret, HMAC is still the right tool
| | MAC (HMAC-SHA256) | Signature (Ed25519) |
|---|---|---|
| Keys | One shared secret | Private key + public key |
| Who can verify | Only key holders | Anyone with the public key |
| Who can create | Everyone who can verify | Only the private-key holder |
| Non-repudiation | No | Yes |
| Size | 32-byte tag | 64-byte signature |

## What a Signature Proves
- **Exactly this:** the holder of this private key signed these exact bytes
- **Not who** the holder is: you need a public key you already trust, or a signed statement binding a name to a key
- **Not when:** an old signed message replays fine, so put an expiry, timestamp or unique ID **inside** the signed data and check it
- **Not that you checked it:** `Signature.verify` returns a **boolean**; code that ignores it accepts anything
- Verify against a key **you** chose in advance, never a key that arrives with the message

# The Schemes
## RSA-PSS, ECDSA, Ed25519
- **RSA-PSS:** RSA key pairs (Lecture 12, 2050 or 3074 bits) with the randomised **PSS** padding. The older **PKCS #1 v1.5** signatures (`SHA256withRSA`, JWT `RS256`) are deterministic and still widely used; prefer PSS for new designs
- **ECDSA** (usually on **P-256**): small keys and signatures, but needs a fresh secret **nonce** for every signature
- **Ed25519** (EdDSA, RFC 8032): fast, small, and its nonce is **derived**, not random, so there's no random generator to get wrong
- For new code prefer **Ed25519**; use ECDSA P-256 or RSA-PSS when a standard, a partner or a compliance rule requires them
| Scheme | Public key | Signature | Nonce | JWT `alg` |
|---|---|---|---|---|
| RSA-PSS, 3072-bit | 384 bytes | 384 bytes | Random salt | `PS256` |
| ECDSA P-256 | 64 bytes raw (x‖y; 65 with the `04` prefix) | 64 bytes (about 70–72 as DER) | Random `k`, every signature | `ES256` |
| Ed25519 | 32 bytes | 64 bytes | Derived from key + message | `EdDSA` |

## Signatures in Java
- One class for all schemes: `Signature.getInstance("Ed25519")`, then `initSign(privateKey)`, `update(msg)`, `sign()` (64 bytes)
- Verify: `initVerify(publicKey)`, `update(msg)`, `verify(sig)`; **check the boolean** it returns
- ECDSA: `KeyPairGenerator.getInstance("EC")` with `new ECGenParameterSpec("secp256r1")`, then `Signature.getInstance("SHA256withECDSA")` (DER output; `SHA256withECDSAinP1363Format` gives the raw 64 bytes that JWS expects)
- RSA-PSS: `Signature.getInstance("RSASSA-PSS")` plus `setParameter(new PSSParameterSpec("SHA-256", "MGF1", MGF1ParameterSpec.SHA256, 32, 1))`; without parameters, `sign()` throws a `SignatureException`
- Sign the same message twice: ECDSA and PSS give **different** signatures (both valid); Ed25519 gives the **same** one

# Nonces
## ECDSA Nonce Reuse
- Each ECDSA signature is a pair **(r, s)**: r comes from the secret nonce **k** alone; s = (z + r · d) / k mod n, with z the message hash and d the private key
- Reuse k for two different messages and **r repeats**: two equations, two unknowns. Then k = (z1 − z2) / (s1 − s2), and d = (s1 · k − z1) / r
- **The game-console case:** the PlayStation 3 signed its software with ECDSA using the same k every time, so its private signing key was computed from public signatures
- Wallets with faulty random generators lost Bitcoin the same way; even a **slightly biased** k, over many signatures, can leak the key
- **Fix: deterministic nonces.** RFC 6979 derives k from the private key and the message hash with HMAC; Ed25519 hashes a secret prefix with the message. Same message, same nonce; different message, different nonce

# JWT
## JWT Pitfalls
- A JWT (RFC 7519) is `base64url(header).base64url(payload).base64url(signature)`; the signature covers `header + "." + payload`
- The payload is **encoded, not encrypted**: anyone holding the token can read the claims
- The header, `alg` included, is written by **whoever made the token**, possibly the attacker
- **Safe check:** pin the algorithm and key in server config, reject any other `alg`, verify the signature over the exact bytes, and only then read the claims and check `exp`, `iss` and `aud`
| Pitfall | What the attacker does | Fix |
|---|---|---|
| `alg: none` | Sends an unsigned token (`{"alg":"none"}`, empty signature) | Never accept `none`; require the configured algorithm |
| RS / HS confusion | Sets `alg: HS256` and HMACs the token with the server's **RSA public key** as the secret | Pin the algorithm and the key type; never let the header choose |
| Claims before verify | Edits claims a sloppy service reads before (or without) verifying | Verify first, then decode and check `exp`, `iss`, `aud` |

## Where You'll Meet It
- **Sign-in tokens:** JWT / JWS access tokens, **OpenID Connect** ID tokens, **SAML** assertions (signed XML from an identity provider)
- **Code and package signing:** app stores, OS updates, Linux package repositories and Maven Central check signatures before installing
- **Git:** `git commit -S` signs a commit with an SSH or GPG key, and hosting sites show it as verified
- **Key exchange:** Diffie–Hellman needs authentication (Lecture 11); signing the exchange provides it
- **Code review:** look for an ignored `verify()` result, `alg` read from the token, a verification key taken from the message, and `RSASSA-PSS` without `setParameter`
