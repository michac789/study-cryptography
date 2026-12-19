<!-- Lecture 5: Symmetric Encryption: Block & Stream Ciphers -->
# Two Kinds of Cipher
## Block vs Stream Ciphers
- **Symmetric** encryption: the **same secret key** encrypts and decrypts; the algorithm is public (Kerckhoffs, Lecture 1)
- A **block cipher** is a keyed scramble of one fixed-size block; a **mode of operation** says how to encrypt longer messages with it
- A **stream cipher** makes a **keystream** from key + nonce and XORs it with the data: a one-time pad (Lecture 1) whose pad is generated, not stored
- The keystream must **never repeat**: the same key + nonce twice gives c₁ ⊕ c₂ = p₁ ⊕ p₂, the "two-time pad"
| | Block cipher | Stream cipher |
|---|---|---|
| Works on | Fixed blocks (AES: **16 bytes**) | Any length, byte by byte |
| Needs | A **mode** (CBC, CTR, …) and sometimes **padding** | A **nonce** that never repeats per key |
| Examples | DES, 3DES, **AES** | RC4 (broken), **ChaCha20** |

## From DES to AES
- **DES** (1970s): a **56-bit** key; by the late 1990s, purpose-built hardware found a DES key in days
- **3DES** runs DES three times: about **112 bits** of security, but slow and stuck with **64-bit blocks** (repeats appear after about 2³² blocks, ≈ 32 GB, by the birthday bound of Lecture 3); NIST has retired it
- **AES** (FIPS 197, 2001): **128-bit blocks**, 128/192/256-bit keys, hardware instructions in modern CPUs: **the default block cipher**
| Cipher | Block | Key | Brute force at 10¹² keys/s | Status |
|---|---|---|---|---|
| DES | 64 bits | 56 bits | 2⁵⁶: **under a day** | Broken |
| 3DES | 64 bits | 168 bits (≈ 112 bits of security) | Out of reach | Retired, legacy only |
| **AES** | **128 bits** | **128 / 192 / 256 bits** | 2¹²⁸: ≈ 10¹⁹ years | **Use it** |

## From RC4 to ChaCha20
- **RC4:** a tiny, fast stream cipher that was everywhere (WEP Wi-Fi, early TLS); its keystream is **biased**, so repeated secrets (like cookies) leak; TLS now forbids it (RFC 7465)
- **ChaCha20** (RFC 8439): **256-bit key**, **96-bit nonce**, a 32-bit block counter, 64-byte keystream blocks
- Fast and constant-time in plain software, so it shines on devices **without AES hardware**; widely used in TLS and VPNs
- Java: `Cipher.getInstance("ChaCha20")` with a `ChaCha20ParameterSpec(nonce, counter)`

# Modes of Operation
## ECB: The Penguin
- **Electronic Codebook:** split into blocks, encrypt each block **on its own** with the same key
- **Equal plaintext blocks give equal ciphertext blocks**: encrypt a bitmap of the Linux penguin and the penguin is still visible
- Leaks repeats and structure, and blocks can be cut, swapped and replayed
- **Never use ECB** for data; beware: `Cipher.getInstance("AES")` in the JDK means `AES/ECB/PKCS5Padding`

## CBC: Chaining, IV and Padding
- **Cipher Block Chaining:** XOR each plaintext block with the **previous ciphertext block**, then encrypt: Cᵢ = E(K, Pᵢ ⊕ Cᵢ₋₁)
- The first block uses an **IV** (16 bytes for AES): **random and unpredictable for every message**, not secret, stored next to the ciphertext
- Needs **padding** to a whole number of blocks: PKCS #7 (Java calls it `PKCS5Padding`) adds n bytes of value n
- 20 bytes → **32** bytes (12 bytes of `0x0c`); exactly 16 bytes → **32** (a full block of `0x10`), so padding is always removable
- Encryption is sequential; a fixed or reused IV makes equal messages (and equal starts) show up

## CTR: A Stream from a Block Cipher
- **Counter mode:** encrypt nonce‖0, nonce‖1, nonce‖2, … to make a **keystream**, then XOR it with the data
- **No padding** (ciphertext length = plaintext length), **parallel**, and **random access**: decrypt block i without the others
- The counter math: 1 MB = 2²⁰ bytes = **2¹⁶ = 65,536** blocks of 16 bytes, each with its own counter value
- **Nonce + counter must never repeat under one key**: a repeat reuses the keystream (the two-time pad)
| Mode | Equal blocks visible? | Padding? | Parallel encryption? | The IV / nonce rule |
|---|---|---|---|---|
| ECB | **Yes** | Yes | Yes | None (that's the problem) |
| CBC | No | Yes | No | **Random, unpredictable** per message |
| CTR | No | No | Yes | **Unique** per message; never reuse |

# What Encryption Doesn't Give You
## Padding Oracles and Malleability
- **Malleable:** in CTR (or any stream cipher), flipping a ciphertext bit flips **the same plaintext bit**: `pay 100` becomes `pay 900` with no key and no error
- In CBC, flipping a bit in block i−1 flips the same bit in plaintext block i (block i−1 turns to garbage)
- **Padding oracle:** if a server reveals whether the CBC **padding was valid** (a different error, status code or timing), an attacker who tweaks bytes and asks **at most 256 times per byte** decrypts the whole message without the key (Vaudenay, 2002; POODLE against SSL 3.0)
- Equal error messages help, but the real lesson: **encryption alone doesn't prove integrity**; tampered ciphertext must be detected **before** it's decrypted (an integrity check, like the MACs of Lecture 4)

# In Practice
## Encryption in Java
- Key: `KeyGenerator.getInstance("AES")` + `init(256)` → `SecretKey` (never a password or a string's bytes)
- IV: 16 bytes from `SecureRandom`, wrapped in `new IvParameterSpec(iv)`; store it **in front of** the ciphertext
- Always spell out the transformation: `"algorithm/mode/padding"`
| Transformation | Meaning |
|---|---|
| `"AES"` | **AES/ECB/PKCS5Padding**: the unsafe default |
| `"AES/CBC/PKCS5Padding"` | CBC with PKCS #7 padding; needs a random IV |
| `"AES/CTR/NoPadding"` | CTR; the 16-byte `IvParameterSpec` is the starting counter block |
| `"DESede/CBC/PKCS5Padding"` | 3DES: legacy data only |

## Where You'll Meet It
- **Disk and file encryption:** full-disk encryption uses AES in a disk mode (often XTS) so any sector can be read on its own
- **Databases:** transparent data encryption, encrypted columns and backups (AES under a key held outside the data)
- **Encrypted backups and archives:** AES with a random IV per file
- **Legacy CBC code:** look for `"AES"` (ECB), a fixed or zero IV, a key from a string, distinct "bad padding" errors, and no integrity check
