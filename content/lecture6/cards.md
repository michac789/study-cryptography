<!-- Lecture 6: Block Ciphers & Modes -->
# Block Ciphers
## Symmetric Encryption and Block Ciphers
- **Symmetric:** the **same secret key K** encrypts and decrypts; the algorithm is public, only the key is secret (Kerckhoffs, Lecture 1)
- A **block cipher** E(K, ·) turns one fixed-size block (AES: **16 bytes**) into another block of the same size; change one input bit and the whole output block changes
- For each key it's a **fixed scrambling table** (a permutation): every input block has its own output block, so the table can be read backwards with **D(K, ·)**, and D(K, E(K, P)) = P
- Without K the table looks random; with K both directions are fast. AES's table has 2¹²⁸ rows, so it's computed, never stored
- **Block vs stream:** a block cipher scrambles whole blocks; a stream cipher instead generates a keystream and XORs it with the data
![A toy block cipher on 2-bit blocks: key K1 and key K2 each map the four blocks 00, 01, 10, 11 to the four outputs in a different order, and D follows the lines back](diagrams/keyed-permutation.svg)

## From DES to AES
- **DES** (1970s): 64-bit blocks, a **56-bit key**; 2⁵⁶ keys at 10¹² keys a second take about **20 hours**, and by the late 1990s purpose-built hardware found DES keys in days
- **Double DES** (encrypt with K₁, then with K₂) gains almost nothing, because of **meet-in-the-middle**: take one known pair (P, C), encrypt P under all 2⁵⁶ keys K₁ and store the middle values, then decrypt C under all 2⁵⁶ keys K₂ and look each result up. A match gives both keys after about 2 × 2⁵⁶ = 2⁵⁷ steps, not 2¹¹²
- **3DES** runs DES three times (encrypt, decrypt, encrypt) with three keys (168 key bits); meet-in-the-middle still cuts that to about **112 bits** of security. It's slow and keeps **64-bit blocks**
- **64-bit blocks wear out:** by the birthday bound (Lecture 3), two equal ciphertext blocks become likely after about 2³² blocks = 2³² × 8 bytes = **32 GB** under one key, and in CBC an equal pair leaks plaintext (Sweet32)
- **AES** (FIPS 197, 2001): **128-bit blocks**, 128/192/256-bit keys, hardware instructions in modern CPUs: **the default block cipher**
| Cipher | Block | Key | Security | Status |
|---|---|---|---|---|
| DES | 64 bits | 56 bits | 2⁵⁶: ≈ 20 hours at 10¹² keys/s | Broken |
| 3DES | 64 bits | 168 bits | ≈ 112 bits (meet-in-the-middle) | Retired, legacy only |
| **AES** | **128 bits** | **128 / 192 / 256 bits** | 2¹²⁸: ≈ 10¹⁹ years at 10¹² keys/s | **Use it** |

# Modes of Operation
## Why a Mode? ECB and the Penguin
- AES encrypts exactly 16 bytes; a **mode of operation** says how to encrypt a longer message with it
- **ECB** (Electronic Codebook), the naive mode: cut the message into 16-byte blocks and encrypt each one **on its own**
- **Equal plaintext blocks give equal ciphertext blocks:** encrypt a bitmap of the Linux penguin and the penguin is still visible; blocks can also be cut, swapped and replayed
- **Never use ECB** for data; in the JDK, `Cipher.getInstance("AES")` means `AES/ECB/PKCS5Padding`
![Four plaintext blocks YES NO YES YES: ECB gives three equal ciphertext blocks, CBC gives four different ones](diagrams/ecb-vs-cbc.svg)

## CBC: Chaining Blocks
- **Encrypt:** XOR each plaintext block with the **previous ciphertext block**, then encrypt: **Cᵢ = E(K, Pᵢ ⊕ Cᵢ₋₁)**; the first block uses the IV as C₀
- **Decrypt:** undo the block cipher, then undo the XOR: **Pᵢ = D(K, Cᵢ) ⊕ Cᵢ₋₁**
- Encryption is **sequential** (each block needs the one before); decryption can run **in parallel**, because every Cᵢ is already known
- **Bit flips:** by the decryption formula, flipping a bit of Cᵢ₋₁ flips **the same bit of Pᵢ** (and turns Pᵢ₋₁ into garbage); flipping a bit of the IV changes P₁ with nothing garbled
- **Sweet32, the 64-bit problem:** if Cᵢ = Cⱼ, then Pᵢ ⊕ Cᵢ₋₁ = Pⱼ ⊕ Cⱼ₋₁ (E gives equal outputs only for equal inputs), so **Pᵢ ⊕ Pⱼ = Cᵢ₋₁ ⊕ Cⱼ₋₁**, which anyone can compute
![CBC encryption: each P is XORed with the previous C (the IV first) and then encrypted. CBC decryption: each C is decrypted with D and then XORed with the previous C](diagrams/cbc-enc-dec.svg)

## The CBC IV: Random and Unpredictable
- **Why an IV at all:** without one, the same message under the same key always gives the same ciphertext, so an eavesdropper sees repeated messages (and messages that start the same)
- The IV is **16 bytes, not secret**, stored in front of the ciphertext, and **fresh from a CSPRNG for every message** (Lecture 2)
- It must also be **unpredictable.** If an attacker knows the next IV and can get her own block encrypted, she can **test a guess** G for an earlier secret block Pⱼ: she submits G ⊕ Cⱼ₋₁ ⊕ IV_next, CBC encrypts E(K, G ⊕ Cⱼ₋₁), and the result equals Cⱼ exactly when G = Pⱼ
- That's the idea of **BEAST** (2011): TLS 1.0 used the last ciphertext block of the previous record as the next IV, so it was known in advance
- A counter or a timestamp is unique but predictable: **not good enough for a CBC IV**

## Padding: PKCS #7
- CBC handles only whole 16-byte blocks, so the last block is **padded**: add n bytes, each with the value n (Java calls it `PKCS5Padding`)
- **Always at least one byte**, so the receiver can read the last byte and strip that many; a message that fills its blocks gets a whole extra block
- After decrypting, the receiver **checks** the padding: the last byte n is 1 to 16, and the last n bytes all equal n. Valid endings: `01`, `02 02`, `03 03 03`, …; `05 03` is invalid ("bad padding")
| Message | Padding added | Padded length |
|---|---|---|
| 13 bytes | `03 03 03` | 16 bytes |
| 20 bytes | twelve bytes `0c` (12) | 32 bytes |
| 16 bytes | a full block of sixteen `10` (16) | 32 bytes |

## The Padding Oracle Attack
- **The oracle:** a server that decrypts CBC data and reveals whether the **padding was valid** (a different error message, status code or timing)
- **Byte 1:** to read block Cᵢ, the attacker sends a fake previous block C′ followed by Cᵢ; the server computes D(K, Cᵢ) ⊕ C′. She tries all 256 values g for the **last byte of C′**. When the padding is valid, that byte decrypted to **0x01**, so the last byte of D(K, Cᵢ) = g ⊕ 0x01, and the plaintext byte = that ⊕ the **real** Cᵢ₋₁ byte
- **Byte 2:** she sets C′'s last byte so it decrypts to 0x02, then tries the second-to-last byte until the ending is `02 02`; then `03 03 03`, and so on: **at most 256 tries per byte**, never the key
- **The lesson:** equal error messages help, but the real fix is to **detect tampering before decrypting** (an integrity check, like the MACs of Lecture 5, verified first). POODLE broke SSL 3.0 this way
- **Toy run** (AES-128 in Java; secret block `session=8f3k2q7z`, IV `00 01 … 0f`, so C′ takes the IV's place):
| Step | Valid g | D(K, C₁) byte | ⊕ real IV byte | Plaintext |
|---|---|---|---|---|
| Last byte gives `01` | `0x74` (try 117) | 0x74 ⊕ 0x01 = `0x75` | ⊕ `0x0f` | `0x7a` = `z` |
| Last byte set to 0x75 ⊕ 0x02 = `0x77`; next gives `02 02` | `0x3b` | 0x3b ⊕ 0x02 = `0x39` | ⊕ `0x0e` | `0x37` = `7` |
![Padding oracle in two steps with the toy values: step 1 finds g = 0x74 giving 0x01, so the plaintext byte is z; step 2 fixes the last byte to 0x77 and finds g = 0x3b giving 02 02, so the next byte is 7](diagrams/padding-oracle.svg)

## CTR: A Keystream from a Block Cipher
- **Counter mode** encrypts a **counter block** for each 16-byte chunk: keystream block i = **E(K, nonce ‖ counter i)**, XORed with the data. Decrypting is the same XOR, so CTR **only uses E**, never D
- **The counter block layout:** a common split is a **12-byte nonce + a 4-byte counter** (2³² blocks × 16 bytes = 64 GB per nonce), or 8 + 8. Java's `AES/CTR/NoPadding` takes the whole first block as the IV and adds 1 to **all 128 bits**
- **No padding** (output as long as input), **parallel**, and **random access**: block 5000 needs only counter 5000
- **The nonce must never repeat under one key** (the same keystream would cover two messages: the reused pad of Lecture 1). It needs only **uniqueness**, not unpredictability: the attacker's data never goes into E, so knowing the next counter block lets her test nothing. A random 8-byte nonce is likely to repeat after about 2³² messages (birthday bound)
- **Malleable:** flipping a ciphertext bit flips the same plaintext bit. XOR the byte under `1` in `pay 100` with '1' ⊕ '9' = 0x31 ⊕ 0x39 = **0x08**, and it decrypts to `pay 900`, with no error
![The 16-byte counter block, 12 nonce bytes then 4 counter bytes; nonce with counter 0, 1, 2 each go through E(K) to make keystream blocks, which are XORed with 16 data bytes each](diagrams/ctr-counter-block.svg)

# In Practice
## Modes Compared, in Java
- **Key:** `KeyGenerator.getInstance("AES")` + `init(256)` gives a random `SecretKey` (never a password or a string's bytes)
- **CBC:** `Cipher.getInstance("AES/CBC/PKCS5Padding")` with `new IvParameterSpec(iv)`, where `iv` is 16 fresh bytes from `SecureRandom`; store the IV in front of the ciphertext
- **CTR:** `Cipher.getInstance("AES/CTR/NoPadding")`; the 16-byte `IvParameterSpec` is the first counter block (a unique nonce, then a zero counter)
- **Pitfalls:** `"AES"` alone (= ECB), a fixed or zero IV, a reused CTR nonce, a different "bad padding" error, no integrity check; `"DESede"` (3DES) for legacy data only
| Mode | Equal blocks visible? | Padding? | Parallel? | Uses D? | IV / nonce rule |
|---|---|---|---|---|---|
| ECB | **Yes** | Yes | Yes | Yes | None (that's the problem) |
| CBC | No | Yes | Decryption only | Yes | **Random and unpredictable** per message |
| CTR | No | No | Yes | No | **Unique** per message under the key |

## Where You'll Meet It
- **Disk and file encryption:** full-disk encryption uses AES in a disk mode (often XTS) so any sector can be read on its own
- **Databases and backups:** encrypted columns, data files and archives (AES with a random IV per file)
- **Security scanners:** findings like "3DES / 64-bit block cipher (Sweet32)" or "CBC padding oracle" on old servers
- **Legacy CBC code:** look for `"AES"` (ECB), a fixed or zero IV, a key from a string, distinct "bad padding" errors, and no integrity check
