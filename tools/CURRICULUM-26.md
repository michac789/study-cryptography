## Curriculum (26 lectures; each lecture's scope; respect the placement rule)

Tracks (shown by the summary prefix in `content/lectures.yaml`):
- **Core**: 1–5, 7–11, 13, 23, 25.
- **Applied** ("Applied:"): 14–20.
- **Deep dive** ("Deep dive:"): 6, 12, 21, 22, 24, 26.

A deep-dive or applied lecture may back-reference any earlier lecture. Core lectures never depend on applied or deep-dive lectures.

### Part 1: Foundations
| # | Lecture | Scope | Light math | Java | Where you'll meet it |
|---|---|---|---|---|---|
| 1 | Secrets Before Computers: Classical Ciphers | (unchanged, see the existing lecture) | | | |
| 2 | Security Goals, Attackers & Randomness | (unchanged) | | | |
| 3 | Hash Functions | (existing) **plus one card: Merkle trees**: a tree of hashes, the root commits to every leaf, an inclusion proof is log₂(n) sibling hashes; used by Git-like stores, Certificate Transparency, blockchains (named only) | log₂(n) proof size | `MessageDigest` over concatenated child hashes | Sync and dedup systems, transparency logs |
| 4 | MACs: Proving a Message Wasn't Changed | (unchanged) | | | |

### Part 2: Symmetric crypto
| # | Lecture | Scope | Light math | Java | Where you'll meet it |
|---|---|---|---|---|---|
| 5 | Symmetric Encryption: Block & Stream Ciphers | (unchanged) | | | |
| 6 | Inside AES & ChaCha20 | **Deep dive.** Confusion and diffusion; the AES state (4×4 bytes); one round: SubBytes (the S-box; built from inversion in GF(2⁸), intuition only), ShiftRows, MixColumns, AddRoundKey; 10/12/14 rounds; the key schedule; AES-NI hardware; table-based software AES can leak through cache timing (one line; it's introduced here); ChaCha20: the 4×4 word state (constants, key, counter, nonce), the ARX quarter-round, 20 rounds, why it's fast without AES hardware | Bytes, XOR, rotations, a GF(2⁸) "multiply by 2" (xtime) | A toy AES-128 one-block encrypt in plain Java checked against `Cipher` `AES/ECB/NoPadding` with the FIPS-197 Appendix test vector; the ChaCha20 quarter-round checked against the RFC 8439 §2.1.1 test vector | Why phones and older CPUs prefer ChaCha20, "hardware-accelerated AES" |
| 7 | Authenticated Encryption (AEAD) | (unchanged; was Lecture 6) | | | |
| 8 | Passwords & Key Derivation | (unchanged; was Lecture 7) | | | |

### Part 3: Public-key crypto
| # | Lecture | Scope | Light math | Java | Where you'll meet it |
|---|---|---|---|---|---|
| 9 | Public-Key Crypto I: Key Exchange | (unchanged; was Lecture 8) | | | |
| 10 | Public-Key Crypto II: RSA & Hybrid Encryption | (unchanged; was Lecture 9) | | | |
| 11 | Digital Signatures | (unchanged; was Lecture 10; keeps its JWT pitfalls) | | | |
| 12 | Elliptic Curves for Real | **Deep dive.** The curve y² = x³ + ax + b over a prime field; a tiny curve worked by hand (y² = x³ + 2x + 2 mod 17, generator (5, 1), order 19); point addition and doubling; scalar multiplication by double-and-add; the elliptic-curve discrete log; named curves: P-256, Curve25519 (X25519, the Montgomery ladder, x-only), Ed25519 (Edwards form), secp256k1; ECDSA's signing equations; **nonce reuse recovers the private key**, done by hand on the toy curve; invalid-curve attacks and why implementations validate points; the cofactor in one line | Modular inverse, slopes mod p | Toy curve arithmetic with `BigInteger`; recovering a key from two toy ECDSA signatures with the same nonce | Choosing a curve, key formats, wallet and signing bugs |

### Part 4: Secure channels (applied)
| # | Lecture | Scope | Light math | Java | Where you'll meet it |
|---|---|---|---|---|---|
| 13 | Certificates, PKI & TLS | (unchanged; was Lecture 11) | | | |
| 14 | How SSH Works | **Applied.** The three layers (transport, user authentication, connection); the key exchange (curve25519-sha256) and the session ID; host keys, `known_hosts`, trust on first use and the "host key changed" warning; fingerprints; user authentication by password and by public key (the client signs data that includes the session ID); `ssh-agent`, why agent forwarding is risky, ProxyJump instead; SSH certificates (a CA signs user and host keys, with principals and validity); channels and port forwarding; key types: Ed25519, `rsa-sha2-256`, and why `ssh-rsa` (SHA-1) was disabled. Don't introduce post-quantum key exchange here | — | Computing an OpenSSH `SHA256:` fingerprint from a public key line (Base64-decode the blob, SHA-256, unpadded Base64), checked against `ssh-keygen -lf` output | Git over SSH, bastion hosts, CI deploy keys, rotating host keys |
| 15 | How VPNs Work: IPsec & WireGuard | **Applied.** What a VPN does (encapsulation, a tunnel, a virtual interface); site-to-site vs remote access; IPsec: ESP with AEAD, tunnel vs transport mode, IKEv2 (DH plus certificate or PSK authentication, security associations, rekeying); TLS-based VPNs briefly; WireGuard: static Curve25519 keys as identity, a one-round-trip handshake from the Noise framework, ChaCha20-Poly1305, frequent rekeying, cryptokey routing, and no algorithm negotiation (simplicity versus agility); what a VPN doesn't hide or protect | — | Generating an X25519 key pair with JCA and printing the raw 32-byte keys in WireGuard's Base64 format | Corporate VPNs, cloud site-to-site links, consumer-VPN marketing claims |
| 16 | Secure Messaging: Signal & MLS | **Applied.** End-to-end encryption's threat model (the server is untrusted); prekeys and the X3DH handshake; the double ratchet: a symmetric KDF chain per message plus a DH ratchet per turn; forward secrecy and post-compromise security; out-of-order messages; safety numbers and key verification; what isn't hidden (metadata); groups: sender keys vs MLS (RFC 9420) with a tree of keys (intuition only); multi-device and backups as weak points. Use only well-known public facts about the Signal protocol and MLS | — | A toy KDF chain with HMAC (Lecture 4) showing message keys derived and old keys deleted | Messenger "end-to-end encrypted" claims, building chat features |

### Part 5: Crypto in the wild (applied)
| # | Lecture | Scope | Light math | Java | Where you'll meet it |
|---|---|---|---|---|---|
| 17 | Tokens, Identity & Passkeys | **Applied.** JOSE: JWS compact form, JWE (a wrapped key plus AEAD content), algorithm allowlists, `kid`, key rotation and JWKS (back-reference Lecture 11's JWT pitfalls; don't re-teach them); PASETO's versioned purposes; OAuth 2 and OIDC: what's signed (the ID token), PKCE (S256), `state` and `nonce`; bearer vs sender-constrained tokens (DPoP, mTLS-bound); WebAuthn and passkeys: a per-site key pair, challenge signing, origin binding and why it resists phishing, attestation in one line, synced passkeys; signed vs encrypted session cookies | — | Verifying a JWS by hand (base64url, `Signature`), including the ES256 gotcha: JOSE uses raw r‖s, not DER; computing a PKCE S256 challenge | Login flows, API gateways, adding passkeys |
| 18 | File, Disk & Email Encryption | **Applied.** File encryption: `age` (X25519 recipients, scrypt for passphrases, chunked ChaCha20-Poly1305 streaming), why large files need chunked AEAD (truncation and reordering); PGP/GPG: hybrid encryption, the web of trust, why it's considered hard to use, and where signing is still common (packages, Git); S/MIME uses X.509; email in transit (STARTTLS, opportunistic) vs end-to-end; disk encryption: sectors have no room for a nonce or tag, so XTS (tweakable, no integrity); the evil-maid attack; unlocking with a password or hardware-held key, in general terms; cloud storage "encryption at rest" in general terms (don't teach envelope encryption here; Lecture 23 does) | — | Chunked AES-GCM file encryption: the chunk index and a final-chunk flag in the AAD, and showing that dropping the last chunk is detected | Encrypting backups and exports, laptop encryption policy, signed releases |
| 19 | Payments & Banking Crypto | **Applied.** Card data and PCI DSS scope (high level); EMV chip cards: card keys, the ARQC cryptogram (a MAC over transaction data with a session key derived from the card's key) and the issuer's ARPC, why chip beats magstripe cloning; contactless and mobile-wallet tokens with per-transaction cryptograms; PINs: PIN blocks (ISO 9564 format 0 vs format 4), encrypted at the PIN pad and translated inside HSMs, never in the clear; DUKPT: a fresh key per transaction derived from a base key, so a compromised terminal doesn't expose past keys; payment HSMs, key blocks (TR-31), key components, dual control and split knowledge; why 3DES lasted in payments and the move to AES; tokenization (vault tokens vs network tokens); 3-D Secure for online payments. Stay with well-documented facts; soften or omit anything uncertain | XOR of PIN and PAN fields | Building an ISO 9564 format 0 PIN block (the standard PIN-field XOR PAN-field), and a toy "per-transaction key" derivation with HMAC, clearly labelled as an illustration and not real DUKPT | Payment integrations, PCI audits, why your test cards behave as they do |
| 20 | Blockchain & Cryptocurrency | **Applied.** Hash-linked blocks; the Merkle root (back-reference Lecture 3); proof of work (find a nonce so the hash is below a target; difficulty); proof of stake in one line; signatures authorize spending: secp256k1 ECDSA (back-reference Lecture 12) and Schnorr signatures; addresses as hashes of public keys (Bitcoin: RIPEMD-160 of SHA-256; Ethereum: the last 20 bytes of Keccak-256, and why Keccak-256 ≠ SHA3-256); wallets: BIP39 seed phrases (PBKDF2-HMAC-SHA512, 2048 rounds; back-reference Lecture 8), BIP32 hierarchical derivation (HMAC-SHA512); custody: hardware wallets, multisig, threshold signing; nonce-reuse thefts; what a blockchain gives (tamper evidence through work) and doesn't (privacy; it's pseudonymous) | Expected hashes for a target | Mining a toy block (SHA-256 with leading zero bits); a Merkle root; a BIP39 seed from a mnemonic with `PBKDF2WithHmacSHA512`, checked against an official BIP39 test vector | Crypto-wallet integrations, "blockchain" proposals, key-custody design |

### Part 6: Attacks & production
| # | Lecture | Scope | Light math | Java | Where you'll meet it |
|---|---|---|---|---|---|
| 21 | Breaking Things | **Deep dive, hands-on.** A full CBC padding-oracle decryption in Java against a local oracle (back-reference Lecture 5); Bleichenbacher's RSA PKCS #1 v1.5 attack, simplified and on toy numbers (Lecture 10); ECB cut-and-paste; keystream or nonce reuse in CTR/GCM revealing the XOR of two plaintexts (Lecture 7); downgrade attacks (old protocol versions, export ciphers) in brief; randomness-failure case studies: Debian OpenSSL (2008), Dual_EC_DRBG, the game-console ECDSA case (back-reference Lecture 11/12), Android `SecureRandom` (2013); the lessons | XOR algebra, byte-at-a-time search | The padding-oracle attack; recovering plaintext XOR from reused CTR keystream | Code review, pentest findings, "why we banned that mode" |
| 22 | Side Channels & Constant-Time Code | **Deep dive.** Timing (early-exit comparison, back-reference Lecture 4), cache timing (table-based AES, back-reference Lecture 6), power and electromagnetic leakage, fault injection (the RSA-CRT fault attack in one line); remote timing is feasible with enough samples; why constant-time is hard on the JVM (JIT, branches, `BigInteger` isn't constant-time); mitigations: constant-time primitives, blinding, vetted libraries, `MessageDigest.isEqual`; Spectre in one line | Mean, variance and why many samples beat noise | Timing a naive byte comparison vs `MessageDigest.isEqual` over many trials and comparing the distributions | Reviewing auth code, HSM and smart-card threat models |
| 23 | Crypto in Production & the Library Landscape | (existing Lecture 12) **plus** a card on what systems actually run: OpenSSL, BoringSSL and AWS-LC, libsodium, Google Tink, Bouncy Castle and JCA providers, FIPS 140-3 validated modules (what "validated" means); **plus** a card on code and supply-chain signing (package signatures, Sigstore/cosign and transparency logs, reproducible builds in a line). Its "which primitive?" cheat sheet recaps the course so far | — | (existing) | Picking a library, FIPS requirements, signing releases |

### Part 7: The quantum era (deep dive)
| # | Lecture | Scope | Light math | Java | Where you'll meet it |
|---|---|---|---|---|---|
| 24 | Inside the Quantum Threat: Qubits, Shor & Grover | **Deep dive.** (the lecture already written as Lecture 14) It must stand on its own **before** the post-quantum lecture: no dependence on harvest-now-decrypt-later, ML-KEM or the NIST standards; it may say what Shor breaks (RSA, DH, ECC from Lectures 9–12) and what Grover weakens | (as written) | (as written) | (as written) |
| 25 | Post-Quantum Cryptography | (existing Lecture 13; its short Shor/Grover intro stays self-contained, with "as we saw in Lecture 24" where it helps) | | | |
| 26 | Lattice Crypto Hands-On | **Deep dive.** (the lecture already written as Lecture 15) | | | |

### Tests (`content/exams/`, written last)
| Test | Covers | Questions |
|---|---|---|
| test1 | Lectures 1–8 | ~21 |
| test2 | Lectures 9–12 | ~21 |
| test3 | Lectures 13–16 | ~21 |
| test4 | Lectures 17–20 | ~21 |
| test5 | Lectures 21–26 | ~21 |
