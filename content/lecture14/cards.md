<!-- Lecture 14: Digital Signatures -->

# Sign and Verify
## How Signatures Work
- Generate a **key pair**: the **private key** signs and stays secret; the **public key** verifies and can be published
- **sign(private key, message) → signature**; **verify(public key, message, signature) → true / false**
- Change one bit of the message (or the signature) and verification fails; without the private key nobody can make a new valid signature
- A signature is **not encryption**: the message stays readable. Hybrid encryption (Lecture 13) hides a message but doesn't prove who sent it; a signature does
![Alice signs with her private key; anyone verifies the message and signature with her public key](diagrams/sign-verify.svg)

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

# RSA Signatures
## A Toy RSA Signature
- Same maths as Lecture 12 with the roles swapped: **sign** s = h^d mod n with the private d; **verify** s^e mod n and compare it with the hash h
- h is the message's **hash** (here a pretend toy value); RSA and ECDSA hash first and sign the hash, so the hash must resist collisions (Lecture 3)
- A forger needs d, and computing d needs the factors of n (here 5 × 11): easy for 55, infeasible for a 3072-bit n
- **Raw** RSA signatures are forgeable: pick any s, compute s^e, and s "signs" that value (2³ mod 55 = 8, so 2 signs the hash 8). Padding stops this
| Step | Toy value (n = 55, e = 3, d = 27) |
|---|---|
| Toy hash of "pay Bob 10" | h = **9** |
| Sign: 9²⁷ mod 55 | s = **4** |
| Verify: 4³ = 64 = 55 + 9 | **9** = h, valid |
| Edited message, hash 10 | 4³ mod 55 = 9 ≠ 10, **rejected** |

## Padding: PKCS #1 v1.5 and PSS
- **PKCS #1 v1.5** puts the hash in a fixed layout, `00 01 FF … FF 00` + the hash algorithm's ID + the hash, filling the whole modulus; a random s^e essentially never fits it
- v1.5 signatures (`SHA256withRSA`, JWT `RS256`) are **deterministic** and still considered secure, unlike v1.5 **encryption** padding (Bleichenbacher, Lecture 12); verifiers must check the layout strictly
- **PSS** (RSA-PSS, RFC 8017) mixes a fresh **random salt** with the hash and masks the block with MGF1, like OAEP: each signature differs, and it has a security proof
- With a salt length of **0**, PSS is deterministic too; prefer PSS for new designs, and expect v1.5 in existing systems
![PKCS #1 v1.5 uses a fixed byte pattern; PSS hashes the message hash with a random salt and masks the block](diagrams/rsa-padding.svg)

# ECDSA and Ed25519
## Random vs Derived Nonces
- Every ECDSA and Ed25519 signature uses a secret one-time number, the **nonce**; it must never repeat for two messages, and never leak
- **ECDSA** (usually on P-256) draws a fresh **random** nonce k per signature: a weak random generator is fatal
- **Nonce reuse:** two signatures with the same k share the same r (the signature's first half) and give two equations in two unknowns, k and the private key. The **PlayStation 3** used one fixed k, and its signing key was computed from public signatures
- **Ed25519** (RFC 8032) **derives** its nonce by hashing a secret prefix (from the private key) with the message. Deterministic ECDSA (RFC 6979) derives k with HMAC from the key and message hash
- Ed25519 also hashes its fresh nonce point into the signature, so a hash collision found in advance doesn't help a forger. For new code prefer **Ed25519**; use ECDSA P-256 or RSA-PSS when a standard or partner requires it
![ECDSA takes a random nonce from a generator; Ed25519 hashes a secret prefix with the message](diagrams/nonce-sources.svg)
| Scheme | Public key | Signature | Nonce | JWT `alg` |
|---|---|---|---|---|
| RSA-PSS, 3072-bit | 384 bytes | 384 bytes | Random salt | `PS256` |
| ECDSA P-256 | 64 bytes raw (x‖y; 65 with the `04` prefix) | 64 bytes (up to 72 as DER) | Random k, every signature | `ES256` |
| Ed25519 | 32 bytes | 64 bytes | Derived from prefix + message | `EdDSA` |

# Signatures in Java
## Signatures in Java
- One class for all schemes: `Signature.getInstance("Ed25519")`, then `initSign(privateKey)`, `update(msg)`, `sign()` (64 bytes)
- Verify: `initVerify(publicKey)`, `update(msg)`, `verify(sig)`; **check the boolean** it returns
- ECDSA: `KeyPairGenerator.getInstance("EC")` with `new ECGenParameterSpec("secp256r1")`, then `Signature.getInstance("SHA256withECDSA")` (DER output; `SHA256withECDSAinP1363Format` gives the raw 64 bytes that JWS expects)
- RSA-PSS: `Signature.getInstance("RSASSA-PSS")` plus `setParameter(new PSSParameterSpec("SHA-256", "MGF1", MGF1ParameterSpec.SHA256, 32, 1))`; without parameters, signing throws a `SignatureException`
- Sign the same message twice: ECDSA and PSS give **different** signatures (both valid); Ed25519 and `SHA256withRSA` give the **same** one

# Signatures in Protocols
## Authenticated Key Exchange
- Plain Diffie–Hellman (Lecture 11) can't tell whose public value arrived, so a man in the middle can swap it
- **Fix:** the server has a **long-term signing key**, and the client trusts its public key in advance; the server **signs both ephemeral DH public values** (A and B) and sends the signature
- The client verifies before using B: a swapped value has no valid signature, so the client aborts; signing A too binds the signature to **this session**, so an old one can't be replayed
- The DH keys stay **ephemeral**, so forward secrecy (Lecture 11) holds: the long-term key only authenticates. TLS and SSH work this way
- Java: X25519 `KeyAgreement` for the exchange, `Signature.getInstance("Ed25519")` over both encoded public keys
![The client sends A = 8, the server replies B = 19 with a signature over 8 and 19; a value swapped by Mallory fails verification](diagrams/signed-dh.svg)

## Sign the Exact Bytes
- A signature covers **bytes**, not meaning: `{"to":"bob","amount":10}` and `{"amount":10,"to":"bob"}` are different messages to a signature
- Parsing and re-serialising before verifying breaks genuine messages; **canonicalisation** (one agreed byte form) exists for this, and is subtle to get right
- The worse failure is when the check and the code read **different parts**: in **XML signature wrapping** the signature covers one element by ID, and the app reads an injected unsigned copy; it has broken SAML logins
- **Rule:** verify the raw bytes you received, then parse those same bytes, and use only what was signed

## JWT Pitfalls
- A JWT (RFC 7519) is `base64url(header).base64url(payload).base64url(signature)`; the signature covers the exact bytes `header + "." + payload`
- The payload is **encoded, not encrypted**: anyone holding the token can read the claims
- The header, `alg` included, is written by **whoever made the token**, possibly the attacker
- **Safe check:** pin the algorithm and key in server config, reject any other `alg`, verify the signature, and only then read the claims and check `exp`, `iss` and `aud`
| Pitfall | What the attacker does | Fix |
|---|---|---|
| `alg: none` | Sends an unsigned token (`{"alg":"none"}`, empty signature) | Never accept `none`; require the configured algorithm |
| RS / HS confusion | Sets `alg: HS256` and HMACs the token with the server's **RSA public key** as the secret | Pin the algorithm and the key type; never let the header choose |
| Claims before verify | Edits claims a sloppy service reads before (or without) verifying | Verify first, then decode and check `exp`, `iss`, `aud` |

# In Practice
## In Practice
- **Sign-in tokens:** JWT / JWS access tokens, **OpenID Connect** ID tokens, **SAML** assertions (signed XML from an identity provider)
- **Code and package signing:** app stores, OS updates, Linux package repositories and Maven Central check signatures before installing; `git commit -S` signs a commit
- **Secure connections:** the server signs its ephemeral key exchange with a long-term key, as in TLS and SSH
- **Sign and encrypt:** hybrid encryption (Lecture 13) for secrecy, a signature for who sent it
- **Code review:** look for an ignored `verify()` result, `alg` read from the token, a verification key taken from the message, a re-serialised body being verified, and `RSASSA-PSS` without `setParameter`
