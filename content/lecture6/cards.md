<!-- Lecture 6: Inside AES & ChaCha20 -->
# The Design Ideas
## Confusion and Diffusion
- Lecture 5 treated AES and ChaCha20 as black boxes; here we open them. Both are built from **simple steps repeated over many rounds**
- **Confusion** (Shannon): the link between key and ciphertext is tangled and **non-linear**, so it can't be solved like a system of equations
- **Diffusion:** every input bit affects **many output bits**; flip one plaintext bit and about half the ciphertext bits flip (the avalanche effect of Lecture 3)
- One round is weak on its own; repeating it with fresh key material makes the cipher strong
| | AES | ChaCha20 |
|---|---|---|
| Kind | Block cipher (16-byte block) | Stream cipher (64-byte keystream blocks) |
| Confusion from | The **S-box** (a byte lookup) | **Addition** mod 2³² mixed with XOR |
| Diffusion from | **ShiftRows + MixColumns** | **Rotations** and the quarter-round pattern |
| Rounds | 10 / 12 / 14 | 20 |

# Inside AES
## The AES State and One Round
- AES works on a **state** of **4×4 bytes** (16 bytes = one block); the input fills it **column by column**
- First the state is XORed with round key 0; then every round applies four steps
- ShiftRows + MixColumns together make **every output byte depend on every input byte after two rounds**
| Step | What it does | Gives |
|---|---|---|
| **SubBytes** | Replace each byte by S-box[byte] | Confusion |
| **ShiftRows** | Rotate row r left by r places (row 0 stays) | Spreads bytes across columns |
| **MixColumns** | Mix the 4 bytes of each column (a small matrix over bytes) | Diffusion inside a column |
| **AddRoundKey** | XOR the state with this round's 16-byte key | Brings in the key |

## The S-Box and xtime
- AES treats a byte as an element of **GF(2⁸)**, a field of 256 values: **adding is XOR**, and multiplying wraps around the polynomial `0x11b`
- **xtime** ("multiply by 2"): shift left one bit; if a bit fell off the top, XOR `0x1b`. Example: `57` → `ae`, then `ae` → `47`
- **MixColumns** needs only ×1, ×2 (xtime) and ×3 (= xtime(x) ⊕ x)
- The **S-box** is "the inverse of the byte in GF(2⁸), then a fixed bit-mixing step" (intuition only): very **non-linear**, and with no byte mapping to itself. In FIPS 197, S-box[`00`] = `63` and S-box[`53`] = `ed`
- In real code it's a 256-byte table, or (in hardware) a circuit

## Rounds and the Key Schedule
- The **key schedule** stretches the key into one 16-byte **round key per round, plus one** (11 for AES-128)
- Each new 4-byte word = the word 4 back ⊕ the previous word; every 4th word is first **rotated, run through the S-box and XORed with a round constant** (1, 2, 4, 8, … by xtime)
- The **last round skips MixColumns**; the first AddRoundKey (before round 1) means no step works on unkeyed data
- Check: FIPS 197 Appendix C.1, key `000102…0f`, plaintext `00112233…ff` → `69c4e0d86a7b0430d8cdb78070b4c55a`. A toy Java AES can match `Cipher.getInstance("AES/ECB/NoPadding")` on that one block (ECB only for a test vector, never for data; Lecture 5)
| Key | Rounds | Round keys |
|---|---|---|
| AES-128 | **10** | 11 |
| AES-192 | **12** | 13 |
| AES-256 | **14** | 15 |

## AES in Hardware and Software
- **AES-NI** (x86) and the ARMv8 crypto extensions: one CPU instruction (two on ARM) does a **whole AES round**; fast and constant-time. This is what "hardware-accelerated AES" means
- The JDK uses these instructions automatically when the CPU has them; your code still just calls `Cipher`
- Without them, fast software AES uses **lookup tables** indexed by key-dependent bytes, and **table-based software AES can leak the key through cache timing** (which table entries were cached changes how long it takes)
- Safe software AES without hardware support is slower ("bitsliced" or other constant-time code), which is one reason ChaCha20 exists

# Inside ChaCha20
## The ChaCha20 State
- A **4×4 grid of 32-bit words** (64 bytes), set up fresh for every 64-byte keystream block (RFC 8439)
- Run 20 rounds on a copy, then **add the original state** word by word: the 64 output bytes are the keystream block, XORed with the data
- The counter goes up by 1 per block, so the key + nonce pair must never repeat (Lecture 5's rule)
| Words | Holds |
|---|---|
| 0–3 | **Constants** `61707865 3320646e 79622d32 6b206574` ("expand 32-byte k") |
| 4–11 | The **256-bit key** (8 words) |
| 12 | The 32-bit **block counter** |
| 13–15 | The **96-bit nonce** (3 words) |

## The ARX Quarter-Round
- **ARX = Add, Rotate, XOR** on 32-bit words; addition (with carries) gives the non-linearity, rotations and XOR spread the bits
- QR(a, b, c, d): `a += b; d ^= a; d <<<= 16; c += d; b ^= c; b <<<= 12; a += b; d ^= a; d <<<= 8; c += d; b ^= c; b <<<= 7`
- **20 rounds = 10 double rounds**: a column round (QR on each column) then a diagonal round (QR on each diagonal)
- RFC 8439 §2.1.1: QR(`11111111`, `01020304`, `9b8d6f43`, `01234567`) → `ea2a92f4 cb1cf8ce 4581472e 5881c4bb`; in Java, `Integer.rotateLeft` and plain `int` addition (it wraps mod 2³²)

## AES vs ChaCha20 Speed
- ChaCha20 needs only add, rotate and XOR: cheap on **every** CPU, no tables, so it's **constant-time** in plain software, and it runs well on vector (SIMD) units
- With AES instructions, AES is usually faster; without them, ChaCha20 wins and is safer
| | AES | ChaCha20 |
|---|---|---|
| With AES CPU instructions | **Very fast**, constant-time | Fast |
| Plain software | Slower; table versions leak timing | **Fast and constant-time** |
| Typical home | Servers, desktops, modern phones | Phones and older or small CPUs **without AES hardware** |

# In Practice
## Where You'll Meet It
- **TLS and VPN cipher choice:** clients without AES hardware often put ChaCha20 first, servers with AES-NI prefer AES
- **"Hardware-accelerated AES"** in CPU specs and benchmarks means AES-NI-style instructions
- **Embedded and IoT code:** small chips without AES instructions, where ChaCha20 or a constant-time AES matters
- **Code review:** a hand-written or table-based AES in an app is a red flag; use the platform's `Cipher` and keep toy AES for learning and test vectors
