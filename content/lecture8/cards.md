<!-- Lecture 8: Stream Ciphers: RC4, ChaCha20 & AES-CTR -->
# From Pad to Stream
## From One-Time Pad to Stream Cipher
- The **one-time pad** (Lecture 1) XORs the message with truly random bytes used once, but the pad must be **as long as the message**
- A **stream cipher** takes a short **key** (e.g. 32 bytes) plus a **nonce** and generates as many pseudo-random **keystream** bytes as needed
- Encrypt: **C = P ⊕ keystream**; decrypt: **P = C ⊕ keystream** (the same keystream XORed twice cancels); ciphertext length = plaintext length
- The cipher's one promise: **without the key, nobody can predict the keystream** or tell it from random bytes
![A key and a nonce feed a generator that outputs keystream bytes; plaintext XOR keystream gives ciphertext](diagrams/stream-xor.svg)

## The Two-Time Pad
- Lecture 1's reused pad, now as a **repeated nonce**: same key + same nonce = the same keystream, so **C₁ ⊕ C₂ = P₁ ⊕ P₂** and the key drops out
- Worked bytes: "attack" and "defend" under keystream `3c a1 5e 92 17 d4` give C₁ = `5d d5 2a f3 74 bf`, C₂ = `58 c4 38 f7 79 b0`; first byte `5d ⊕ 58 = 05 = 'a' ⊕ 'd'`
- Know or guess one message and one more XOR reveals the other. With none known, **crib-dragging** slides a guessed word along P₁ ⊕ P₂: for "meet me at noon" and "send the money!", the crib " the " at position 4 gives " me a", readable text, so both messages start to leak
- So **a nonce must never repeat under one key**; and the ciphertext stays malleable, as Lecture 6 showed
![Two messages encrypted with the same keystream; XORing the two ciphertexts gives the XOR of the plaintexts](diagrams/two-time-pad.svg)

# RC4
## RC4: Simple, Popular, Broken
- State: a **permutation of the 256 byte values** plus two indexes i and j; the key setup (KSA) starts from 0, 1, …, 255 and **swaps** entries steered by the key bytes
- Each output step (PRGA): i = i + 1, j = j + S[i], **swap S[i] and S[j]**, output S[S[i] + S[j]] (all mod 256): a few lines, fast in software, so it was everywhere (WEP Wi-Fi, early TLS)
- **Biased:** the 2nd output byte is 0 with probability ≈ **2/256**, twice the fair 1/256 (our simulation over 10⁶ random keys: 1.98/256); a secret encrypted many times leaks by counting
- WEP glued a short IV onto the key and its keys were recovered from captured packets; biases broke RC4 in TLS; **RFC 7465 bans RC4 in TLS**: don't use it anywhere

# Inside ChaCha20
## The ChaCha20 State
- RFC 8439: each 64-byte keystream block starts from a **4×4 grid of 32-bit words**
- **Little-endian:** the first byte goes into the lowest 8 bits of the word, so bytes `65 78 70 61` ("expa") become `0x61707865`
- Words 0–3 (the top row): the constants **"expand 32-byte k"**, read little-endian
- Words 4–11: the **256-bit key**; word 12: the **32-bit block counter**; words 13–15: the **96-bit nonce** (all little-endian: key bytes `00 01 02 03` → `0x03020100`)
![The ChaCha20 state grid: constants, eight key words, the counter and three nonce words](diagrams/chacha-state.svg)

## The Quarter-Round and 20 Rounds
- **QR(a, b, c, d)** uses only **ARX**: add mod 2³², rotate left, XOR: `a += b; d ^= a; d <<<= 16; c += d; b ^= c; b <<<= 12;` then the same with rotations **8** and **7**
- RFC 8439 §2.1.1: QR(`11111111`, `01020304`, `9b8d6f43`, `01234567`) → `ea2a92f4 cb1cf8ce 4581472e 5881c4bb` (first step: `11111111 + 01020304 = 12131415`)
- **Why ARX:** addition's carries give the non-linear mixing; all three are cheap on every CPU, need **no lookup tables**, and take the same time whatever the data (constant time)
- **Column round** QR(0,4,8,12) QR(1,5,9,13) QR(2,6,10,14) QR(3,7,11,15), then **diagonal round** QR(0,5,10,15) QR(1,6,11,12) QR(2,7,8,13) QR(3,4,9,14); **10 double rounds = 20 rounds**
![Column round and diagonal round on the 4 by 4 grid, and the quarter-round steps](diagrams/chacha-rounds.svg)

## The Add-Back and the Limits
- After 20 rounds, **add the original input state** word by word (mod 2³²); serialize the 16 words little-endian → **64 keystream bytes** (RFC 8439 §2.3.2 example: `10 f1 e7 e4 …`)
- **Why:** every round step can be undone and the **key sits in the state**; without the add-back, one keystream block would run backwards to the key. With it, undoing needs the input, which contains the key: the same idea as **SHA-256's feed-forward** (Lecture 4)
- Next block: **counter + 1** (blocks are independent, so they run in parallel and allow random access)
- Limits: **2³² blocks × 64 B = 2³⁸ B = 256 GB per nonce**; the 96-bit nonce must be unique per key: a counter is safest, random nonces risk a repeat near **2⁴⁸** messages (birthday bound, Lecture 3)
![Input state goes through 20 rounds, then the input is added back to give 64 keystream bytes](diagrams/add-back.svg)

# Variants and Choices
## Salsa20, XChaCha20 and AES-CTR
- **Salsa20** is ChaCha's parent (same designer, same ARX idea, rotations 7, 9, 13, 18); ChaCha mixes more per round and replaced it in most uses
- **XChaCha20:** a **192-bit nonce**; HChaCha20 turns the key + the first 16 nonce bytes into a subkey, then ordinary ChaCha20 runs with the last 8; a repeat needs ≈ 2⁹⁶ messages, so **random nonces are safe** (libsodium has it; the JDK doesn't)
- **AES-CTR** is a stream cipher too: keystream block i = AES(K, nonce ‖ counter i), with the rules of Lecture 6; the choice comes down to hardware
| | AES-CTR | ChaCha20 | XChaCha20 |
|---|---|---|---|
| Keystream block | 16 B | 64 B | 64 B |
| Nonce | e.g. 12 B + 4 B counter | 12 B (96 bits) | 24 B (192 bits) |
| Per-nonce limit | 2³² × 16 B = **64 GB** | 2³² × 64 B = **256 GB** | 256 GB |
| With AES CPU instructions | **Fastest**, constant time | Fast | Fast |
| Without them | Slow, or table code that leaks timing | **Fast, constant time** | **Fast, constant time** |

# In Practice
## ChaCha20 in Java
- Since JDK 11: `Cipher.getInstance("ChaCha20")` with `new ChaCha20ParameterSpec(nonce, counter)`: a 12-byte nonce and the starting block counter
- Key: `KeyGenerator.getInstance("ChaCha20").generateKey()` (32 bytes); nonce: 12 fresh bytes per message (`SecureRandom` or a counter), sent next to the ciphertext
- A toy ChaCha20 (quarter-round, 10 double rounds, add-back, XOR) reproduces RFC 8439 §2.4.2 (`6e2e359a…`) byte for byte, identical to the JDK's `Cipher`; real code always uses `Cipher`
- **Plain ChaCha20 has no integrity**: flipped bits decrypt silently, so add a MAC (Lecture 5) and verify it before decrypting (as with Lecture 6's padding oracle)

## Where You'll Meet It
- **Phones and small chips without AES hardware:** TLS and VPNs often pick ChaCha20 there; servers with AES instructions prefer AES
- **Random number generators:** the Linux kernel's generator is built on ChaCha20
- **Code review:** RC4 anywhere, a fixed or reused nonce, a nonce reset to zero on restart, or encryption with no MAC
- **Legacy formats and protocols:** old Wi-Fi (WEP), old TLS configurations and file formats that still list RC4
