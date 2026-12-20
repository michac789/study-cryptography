<!-- Lecture 27: Post-Quantum Cryptography -->
# The Quantum Threat
## What a Quantum Computer Would Do
- Not a faster laptop: a quantum computer runs a few **special algorithms** far faster than any classical machine; two matter for crypto
- Attacking real keys needs a **large, error-corrected** machine; as we saw in Lecture 26, today's machines are far too small and noisy, and nobody knows when, or whether, one will be built
- **Shor's algorithm** solves factoring and discrete logarithms efficiently: it **breaks** RSA (Lecture 12), Diffie–Hellman and X25519 (Lecture 11), ECDSA and Ed25519 (Lecture 13)
- Bigger RSA or curve keys barely help: Shor's work grows only slowly with key size
- **Grover's algorithm** is a quantum brute-force search: about √N steps for N keys, so it **halves** the security bits of symmetric keys and hashes

## Grover: Double the Key Length
- Searching 2ⁿ keys takes about 2^(n/2) Grover steps (the √N rounds of Lecture 26), so an n-bit key gives about n/2 bits of quantum security
- **AES-128** drops to about 64 bits: weakened. **AES-256** keeps about 128 bits: fine
- **SHA-256** preimages still take about 2¹²⁸ steps; HMAC-SHA256, ChaCha20 (256-bit key) and Argon2 stay fine
- The fix for symmetric crypto is simply **256-bit keys**; no new algorithms are needed
| Primitive | Classical security | With Grover | Verdict |
|---|---|---|---|
| AES-128 | 128 bits | about 64 bits | Weakened: move to AES-256 |
| AES-256, ChaCha20 | 256 bits | about 128 bits | Fine |
| SHA-256 (preimage) | 256 bits | about 128 bits | Fine |
| RSA, DH, X25519, ECDSA, Ed25519 | 112–128 bits | broken by Shor | Replace |

## Harvest Now, Decrypt Later
- An attacker can **record** encrypted traffic today and store it, then break the recorded X25519 or RSA key exchange if a large quantum computer arrives later; every session key, and so every message, falls with it
- Forward secrecy (Lecture 11) doesn't help here: the ephemeral public keys are in the recording, and Shor recovers the shared secret from them
- The question is how long the data must **stay secret**, plus how long your migration takes: long-lived data (medical, legal, financial records, backups) is at risk **now**
- **Signatures are less urgent:** a forgery needs a quantum computer while the signing key is still trusted, so recording signatures today gains an attacker nothing (long-lived root and firmware-signing keys still need planning early)

# The New Standards
## NIST's Post-Quantum Standards (2024)
- After an open, multi-year competition, NIST published three standards in **2024**
- **ML-KEM** and **ML-DSA** rest on **lattice** problems (module learning with errors): linear equations with small random errors added, which are hard to solve even for quantum computers, as far as anyone knows
- **SLH-DSA** is built only from **hash functions**: the most conservative choice, but slow to sign and with large signatures; a backup in case lattices fall
- These are the algorithms to use; don't pick an unstandardised candidate from the competition
| Standard | Algorithm | From | Job | Based on |
|---|---|---|---|---|
| FIPS 203 | **ML-KEM** (512/768/1024) | Kyber | Key establishment (a KEM) | Lattices |
| FIPS 204 | **ML-DSA** (44/65/87) | Dilithium | Signatures: the main choice | Lattices |
| FIPS 205 | **SLH-DSA** | SPHINCS+ | Signatures: the conservative backup | Hash functions only |

## A KEM, and Bigger Sizes
- ML-KEM is a **KEM**, the key half of KEM/DEM (Lecture 12), not a Diffie–Hellman: Bob publishes a public key; Alice **encapsulates** to it and gets a fresh 32-byte shared secret plus a ciphertext; Bob **decapsulates** the ciphertext with his private key and gets the same secret
- The secret then keys an AEAD such as AES-GCM (Lecture 9), or HKDF (Lecture 10)
- A tampered ML-KEM ciphertext doesn't throw: decapsulation returns a **different** key (implicit rejection), so the AEAD tag check fails next
- **Speed is fine; size is the cost:** keys and signatures grow from tens of bytes to kilobytes
| Item | Classical | Post-quantum |
|---|---|---|
| Key-exchange public key | X25519: 32 bytes | ML-KEM-768: 1184 bytes |
| Key-exchange reply | X25519: 32 bytes | ML-KEM-768 ciphertext: 1088 bytes |
| Signature | Ed25519: 64 bytes | ML-DSA-65: 3309 bytes |
| Signature public key | Ed25519: 32 bytes | ML-DSA-65: 1952 bytes |
| Hash-based signature | — | SLH-DSA-SHA2-128s: 7856 bytes (32-byte public key) |

## Post-Quantum in Java 21
- JDK 21 has the `javax.crypto.KEM` API, but you **can't count on ML-KEM or ML-DSA** being inside it; add **Bouncy Castle** (`bcprov-jdk18on`), call `Security.addProvider(new BouncyCastleProvider())`, and ask for the `"BC"` provider by name
- ML-KEM: `KeyPairGenerator.getInstance("ML-KEM", "BC")` with `MLKEMParameterSpec.ml_kem_768`; then `KEM.getInstance("ML-KEM", "BC")`, `newEncapsulator(publicKey).encapsulate(0, 32, "AES")` gives `key()` and `encapsulation()`; `newDecapsulator(privateKey).decapsulate(ct, 0, 32, "AES")` recovers the key
- ML-DSA: `KeyPairGenerator.getInstance("ML-DSA", "BC")` with `MLDSAParameterSpec.ml_dsa_65`, then the usual `Signature.getInstance("ML-DSA", "BC")`, `initSign` / `update` / `sign`, and `initVerify` / `update` / `verify` (check the boolean, as in Lecture 13)
- Newer JDKs build in ML-KEM and ML-DSA behind the same `KEM`, `KeyPairGenerator` and `Signature` APIs, so moving over later means changing only the provider and parameter-set names
- Most applications never call ML-KEM directly: they get it from their **TLS library**

# Migrating
## Hybrid Key Exchange in TLS
- The new schemes are young, so TLS 1.3 (Lecture 15) uses a **hybrid** key share, `X25519MLKEM768`: an X25519 public key and an ML-KEM-768 public key in one ClientHello
- The server answers with its X25519 key and an ML-KEM ciphertext; **both** shared secrets feed the key schedule (HKDF)
- An attacker must break **both**: X25519 needs a quantum computer, ML-KEM would need a new mathematical attack
- Cost: roughly an extra kilobyte in each direction, and almost no extra time; **major browsers and TLS libraries already use it**
- Certificates and the CertificateVerify signature usually stay classical for now: the handshake's **secrecy** is protected first

## Migration Plan
- **1. Inventory:** where do you use RSA, ECDH/X25519, ECDSA, Ed25519? Code, libraries, certificates, protocols, tokens, stored ciphertexts and wrapped keys
- **2. Crypto agility** (Lecture 25): algorithm names in configuration, versioned ciphertext and token formats, keys tagged with their algorithm, so a swap isn't a rewrite
- **3. Key exchange first:** harvest now, decrypt later is the risk today; upgrade TLS libraries and runtimes and turn on hybrid key exchange; protect long-lived data first
- **4. Signatures later:** certificates, code signing and tokens move to ML-DSA (or SLH-DSA) as standards, CAs and tools mature
- **Symmetric:** use **AES-256** (or ChaCha20) and SHA-256 or better for data that must stay secret for a long time; plan for **kilobyte** keys and signatures in headers, databases, cookies and packets

## Where You'll Meet It
- **TLS libraries and browsers:** hybrid `X25519MLKEM768` key exchange, often already on by default; you get it by upgrading, not by writing code
- **SSH:** newer OpenSSH versions also default to a hybrid post-quantum key exchange
- **Long-lived secrets:** medical, legal and financial records, backups and archives, where harvest now, decrypt later matters most
- **Migration planning:** crypto inventories, library and JDK upgrades, compliance roadmaps, and room for bigger keys and signatures in protocols, database columns, JWTs and certificates
- **Encrypting for a recipient** (Lecture 12 style): an ML-KEM encapsulation, usually in hybrid with X25519, replacing an RSA-wrapped data key
