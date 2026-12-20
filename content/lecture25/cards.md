<!-- Lecture 25: Crypto in Production: Keys & Secrets -->
# Keys in Production
## The Key Lifecycle
- By **Kerckhoffs's principle** (Lecture 1) the algorithm is public, so **all the security sits in the key**: a leaked key defeats the best algorithm
- Every key goes through the same stages; NIST SP 800-57 calls a key's allowed lifetime its **cryptoperiod**
- **One key, one purpose:** don't reuse an encryption key as a MAC key or across services; derive separate keys with HKDF (Lecture 10) if needed
| Stage | What good looks like |
|---|---|
| Generate | `KeyGenerator` / `SecureRandom` (Lecture 2), full length (AES-256), never typed in or derived from a guessable string |
| Store | In a KMS or HSM, or wrapped by a key that is; never next to the data in plaintext |
| Use | One purpose, as few callers as possible, access checked and logged |
| Rotate | A new **version** on a schedule or after an incident; old versions stay for decryption only |
| Retire, then destroy | No new encryptions; destroy once no data needs it (and backups have aged out) |

## KMS and HSM
- A **hardware security module (HSM)** is a tamper-resistant device that generates and uses keys **inside**: data goes in, results come out, and the key bytes **never leave**, not even to an administrator
- A **key management service (KMS)** puts HSM-backed keys behind an API with **access control and audit logs**; common examples are AWS KMS, Google Cloud KMS, Azure Key Vault and HashiCorp Vault; on-premises HSMs usually speak **PKCS #11**
- The catch: every call is a **network round trip**, with **small input size limits** and rate limits, so you can't send bulk data through it
| Where the key lives | Can the key be copied? | Typical use |
|---|---|---|
| Hard-coded in source | Yes, by anyone with the repo or the binary | Never |
| Config file or environment variable | Yes, by anyone who reads the host | Small apps; better with a secret manager |
| Password-protected keystore file (PKCS #12) | Yes, with the file and its password | A single service, no KMS available |
| KMS / HSM | **No:** you ask it to use the key | Master keys (KEKs), signing keys |

# Envelope Encryption
## Envelope Encryption: DEK and KEK
- Generate a fresh **data encryption key (DEK)** locally for each object, and seal the data with **AES-GCM** (Lecture 9), with the record's ID as AAD
- Send only the 32-byte DEK to the KMS, which **wraps** it under a **key-encryption key (KEK)** that never leaves; store the **wrapped DEK** next to the ciphertext and drop the plaintext DEK
- To read: the KMS unwraps the DEK, then you decrypt locally; it's the **hybrid encryption** pattern from Lecture 12, with a symmetric KMS key in the RSA key's place
- Java: hide the KMS behind a small interface (`wrap` / `unwrap` with a key ID); a test stand-in can use AES key wrap (RFC 3394): `Cipher.getInstance("AES/KW/NoPadding")`, `init(Cipher.WRAP_MODE, kek)`, `wrap(dek)` gives 40 bytes
- **Wins:** bulk data never crosses the network; one leaked DEK exposes one object; **crypto-shredding**: destroy a customer's KEK and all their wrapped DEKs, even in old backups, become unreadable
| Stored record | Size |
|---|---|
| KEK ID | a few bytes |
| Wrapped DEK (AES key wrap) | 40 bytes |
| Nonce | 12 bytes |
| Ciphertext + tag | data length + 16 bytes |

## Rotation, Key IDs and Crypto Agility
- **Rotate** on a schedule, when someone with access leaves, after a suspected leak, or before a usage limit (Lecture 9: at most 2^32 random GCM nonces per key)
- Rotation adds a **new version** as the **primary** for new writes; old versions stay **decrypt-only** until a background job has re-encrypted their data; then retire and destroy them
- Every ciphertext must say which key made it: a **format byte + 4-byte key ID** header (Tink uses the same 5-byte prefix); decrypt looks the key up by ID
- **Crypto agility:** the format byte also names the algorithm, so a new algorithm can be rolled in while readers accept both; MD5, SHA-1, DES and RC4 all had to be replaced, and today's algorithms won't be the last to go
| Event | What to do |
|---|---|
| KEK rotated on schedule | **Rewrap** the DEKs (small and fast); the bulk data is untouched |
| A DEK leaked | **Re-encrypt** that data under a new DEK |
| A KEK leaked | New KEK, rewrap every DEK, and treat the data as exposed if the wrapped DEKs leaked too |
| Old key version has no data left | Retire it, then destroy it |

# Secrets Out of Code
## Secrets Out of Code, Logs and Images
- API tokens, database passwords and signing keys are **secrets** too, and leak in the same places as keys
- **Git history:** a secret committed once stays in history after you delete it; **logs:** a request dumped with its `Authorization` header; **container images:** a file deleted in a later layer is still in the earlier one; also CI output and crash or heap dumps
- **If it leaked, rotate it.** Rewriting history doesn't help once anyone may have copied it
- Inject secrets **at runtime** from a secret manager or a mounted file; run secret scanners in CI; keep secrets out of `toString()` and log statements
- Java: a `KeyStore.getInstance("PKCS12")` file made with `keytool -genseckey`, loaded with a password from the environment: `ks.load(in, pw)`, `(SecretKey) ks.getKey("data-key", pw)`, then `Arrays.fill(pw, '\0')`; an HSM plugs in the same way as a PKCS #11 `KeyStore`

# Choosing the Tools
## Don't Roll Your Own: The Library Landscape
- **Don't roll your own crypto:** neither your own cipher nor your own protocol; ECB, reused nonces, padding oracles, timing leaks and `alg: none` all passed their authors' tests
- **Plain JCA:** put the safe choices (AES-256-GCM, fresh random nonces, a versioned format with key IDs) in **one small class**, so the rest of the code calls `seal` / `open` and never touches `Cipher`; **Tink**'s `Aead` (`encrypt(plaintext, associatedData)`) already works this way, with keys in a `KeysetHandle` that a KMS can wrap
- **FIPS 140-3 validated** means a specific **module version** was tested by an accredited lab and listed by NIST's validation program; "uses AES" isn't enough, and the module must run in its approved mode
- Under your code, the TLS and crypto work is usually done by one of a handful of libraries
| Library | What it is | Where you'll meet it |
|---|---|---|
| **OpenSSL** | The classic C library for TLS and crypto | Linux distributions, web servers, many language runtimes |
| **BoringSSL** | Google's fork of OpenSSL, built for its own products | Chrome, Android |
| **AWS-LC** | AWS's library based on BoringSSL, with FIPS-validated builds | AWS SDKs and services |
| **libsodium** | A small C library with safe choices made (`crypto_secretbox_easy`, `crypto_sign`) | Bindings for many languages |
| **Google Tink** | High-level, hard-to-misuse APIs (`Aead`, `KeysetHandle`) | Java, Go, C++ and Python apps |
| **JCA providers** | The JDK's pluggable providers (SunJCE, SunEC) behind `Cipher` and `Signature`; **Bouncy Castle** adds algorithms the JDK lacks | Every Java app |

## Code and Supply-Chain Signing
- Software reaches users through builds, registries and mirrors; **signing** the artifacts (Lecture 13) lets anyone check who published them and that nothing changed on the way
- **Package signatures:** Maven Central requires a PGP signature (`.asc`) for every artifact, Linux package managers check signed repository metadata, and operating systems check code-signing certificates
- **Sigstore / cosign:** sign container images and artifacts with a short-lived certificate tied to the CI job's or the developer's identity, and record each signing in a public **transparency log**, a Merkle tree (Lecture 3) like Certificate Transparency (Lecture 15), so a signing can't be hidden
- **Reproducible builds:** rebuilding the same source gives byte-identical output, so anyone can check that a release's digest matches its source
- In the pipeline: **verify** signatures before deploying, pin images by digest (`@sha256:…`), and keep signing keys in a KMS or HSM, not on a laptop or a CI disk

## Which Primitive? (The Course as a Cheat Sheet)
| If you need… | Use | Java 21 | Lecture |
|---|---|---|---|
| Random tokens, IDs, keys | CSPRNG | `SecureRandom` | 2 |
| A fingerprint or checksum | SHA-256 | `MessageDigest.getInstance("SHA-256")` | 3 |
| A tag with a shared key | HMAC-SHA256 | `Mac.getInstance("HmacSHA256")`, `MessageDigest.isEqual` | 4 |
| To encrypt data | AES-GCM or ChaCha20-Poly1305 | `Cipher.getInstance("AES/GCM/NoPadding")` | 7 |
| To store passwords | Argon2id, bcrypt or PBKDF2 | `SecretKeyFactory` (PBKDF2WithHmacSHA256), Bouncy Castle Argon2 | 8 |
| To agree a key | X25519, then HKDF | `KeyAgreement.getInstance("X25519")` | 9, 8 |
| To encrypt to a recipient | RSA-OAEP + AES-GCM (hybrid) | `RSA/ECB/OAEPWithSHA-256AndMGF1Padding` | 10 |
| To prove who signed | Ed25519 | `Signature.getInstance("Ed25519")` | 11 |
| To secure a connection | TLS 1.3 | `SSLContext`, `HttpClient` | 13 |
| To encrypt lots of data under a KMS key | Envelope encryption | AES-GCM with a DEK, wrapped by a KMS-held KEK | 23 |

## Where You'll Meet It
- **Cloud KMS and secret managers:** encryption keys and database passwords fetched at runtime, every use audited; config files with wrapped values (`db_password: ENC[…]`) only the KMS can open
- **CI secrets:** deploy tokens masked in build logs, scoped to one environment, and short-lived where the platform allows
- **Picking a library and signing releases:** FIPS requirements in contracts, which TLS library your runtime ships, signed packages and images in the deploy pipeline
- **Storage encryption:** cloud disks, buckets and databases "encrypted at rest" use envelope encryption with a KMS key behind the scenes
- **Code review:** look for keys and passwords in source, secrets in log lines, ciphertexts with no key ID, a single key that "can never be rotated", and home-made ciphers
