<!-- Lecture 7: Inside AES -->
# AES at a Glance
## The State and the Rounds
- Lecture 6 used AES as a black box: a **keyed permutation** of one 16-byte block, with an inverse. Here we open it
- The 16 bytes form the **state**, a 4×4 grid filled **column by column**: byte i goes to row i mod 4, column i / 4 (rounded down)
- First XOR **round key 0**; then every round runs **SubBytes → ShiftRows → MixColumns → AddRoundKey**, and the **last round skips MixColumns**
- Why skip it: MixColumns is linear and uses no key, so right before the final key XOR anyone could undo it (it adds no security there); leaving it out also lets decryption mirror encryption step for step
- Why more rounds for longer keys: a 256-bit key promises 2²⁵⁶ work instead of 2¹²⁸, so the cipher needs a bigger **security margin**; the known shortcut attacks only break versions with fewer rounds
| Key | Rounds | Round keys (16 bytes each) |
|---|---|---|
| AES-128 | **10** | 11 |
| AES-192 | **12** | 13 |
| AES-256 | **14** | 15 |
![The AES round structure: AddRoundKey with round key 0, then rounds of SubBytes, ShiftRows, MixColumns and AddRoundKey, and a last round without MixColumns](diagrams/round-structure.svg)

## Confusion and Diffusion
- **Confusion** (Shannon): the link between key and ciphertext is tangled and **non-linear**, so you can't write AES as simple equations and solve for the key
- **Diffusion:** every input bit affects **many output bits**; after **2 rounds** every output byte depends on every input byte
- Together they give the avalanche effect of Lecture 3: flip one plaintext bit and about half the ciphertext bits flip
- One round is weak on its own; 10 rounds, each with its own round key, make AES strong
| Step | Linear? | Uses the key? | Job |
|---|---|---|---|
| **SubBytes** | **No**: the only non-linear step | No | Confusion |
| **ShiftRows** | Yes | No | Moves bytes into other columns |
| **MixColumns** | Yes | No | Mixes the 4 bytes of a column |
| **AddRoundKey** | Yes (XOR) | **Yes** | Brings in the key |

# Byte Arithmetic
## Bytes as Polynomials: GF(2⁸)
- A byte's 8 bits are the **coefficients of a polynomial**: `0x57` = 0101 0111 = x⁶ + x⁴ + x² + x + 1 (bit k is the coefficient of xᵏ)
- **Adding** two bytes adds coefficients mod 2 (1 + 1 = 0), which is just **XOR**: `57` ⊕ `83` = `d4`. These 256 values with this add and multiply form the field **GF(2⁸)**
- **xtime** = multiply by x (by `02`): shift left one bit; if bit 7 was set, the x⁸ term is reduced with the AES polynomial x⁸ + x⁴ + x³ + x + 1 (`0x11b`): drop bit 8 and **XOR `0x1b`**. So `57` → `ae` (no overflow), and `ae` → `5c` ⊕ `1b` = `47` (overflow)
- **Any constant** is a sum of powers of 2: `13` = `10` ⊕ `02` ⊕ `01`, so `57` · `13` = `07` ⊕ `ae` ⊕ `57` = **`fe`** (FIPS 197's own example)
| ×01 | ×02 | ×04 | ×08 | ×10 |
|---|---|---|---|---|
| `57` | `ae` | `47` | `8e` | `07` |

# The Four Steps
## SubBytes: The S-Box
- Every byte b is replaced by **S-box[b]**, a fixed 256-entry table, the same for all 16 bytes and all rounds
- How the table is built: (1) take the **inverse** of b in GF(2⁸), the byte c with b · c = `01` (`00` has none and maps to `00`); (2) apply a fixed **affine map**: XOR the result with its rotations by 1, 2, 3 and 4 bits, then XOR `0x63`
- Worked: `53` → inverse `ca` (`53` · `ca` = `01`) → affine map → **`ed`**; and `00` → `00` → **`63`**. In the printed table, row 5, column 3 holds `ed`
- Inversion is very **non-linear**, which makes SubBytes the **only non-linear step**: without it, all of AES would be linear, and a few known plaintext–ciphertext pairs would give equations that reveal the key
- The affine map breaks the inverse's neat algebra and leaves no fixed point: no byte maps to itself

## ShiftRows: Moving Bytes Between Columns
- Row r rotates **left by r** bytes: row 0 stays, row 1 moves 1, row 2 moves 2, row 3 moves 3
- Effect: the 4 bytes of one column land in **4 different columns**, so the next MixColumns mixes bytes that started apart
- Worked (FIPS 197, round 1): row 1 `ca 53 60 70` → `53 60 70 ca`; the new column 0 is `63 53 e0 8c`
- Linear and keyless; **InvShiftRows** rotates right by r
![The 4×4 state filled column by column, and ShiftRows rotating row r left by r](diagrams/shiftrows.svg)

## MixColumns: Matrix Times Column
- Each column of 4 bytes is multiplied by a fixed matrix, using GF(2⁸) arithmetic (multiply with xtime, add with XOR)
- Each row of the matrix is the one above it **shifted right by one** (2 3 1 1, then 1 2 3 1, …)
- Worked (FIPS 197's test column `db 13 53 45`): first byte = 2·`db` ⊕ 3·`13` ⊕ `53` ⊕ `45` = `ad` ⊕ `35` ⊕ `53` ⊕ `45` = **`8e`**; the whole column → `8e 4d a1 bc`
- Only **×1, ×2, ×3**: ×1 is free, ×2 is one xtime, ×3 = xtime(x) ⊕ x; cheap, yet changing any one input byte changes **all 4** output bytes
- **Linear over XOR**: Mix(a ⊕ b) = Mix(a) ⊕ Mix(b); it spreads bytes, but only SubBytes stops AES from being solved like equations
![MixColumns: the fixed matrix times one column gives 8e 4d a1 bc](diagrams/mixcolumns.svg)

## AddRoundKey and the Key Schedule
- **AddRoundKey** XORs the state with a 16-byte round key; XOR undoes itself, so decryption uses the same step
- The **key schedule** makes 4-byte words w[0], w[1], …; the first **Nk words are the key** (Nk = 4, 6, 8 for AES-128/192/256)
- Then **w[i] = w[i−Nk] ⊕ temp**, with temp = w[i−1]; when i mod Nk = 0, temp = **SubWord(RotWord(w[i−1])) ⊕ Rcon**; AES-256 also uses temp = SubWord(w[i−1]) when i mod 8 = 4
- RotWord rotates the 4 bytes left by one; SubWord runs each byte through the S-box; Rcon = [rc, 00, 00, 00] with rc = `01 02 04 08 10 20 40 80 1b 36` (each the xtime of the one before)
- Worked, FIPS 197 key `000102…0f`: w[3] = `0c0d0e0f` → RotWord `0d0e0f0c` → SubWord `d7ab76fe` → ⊕ Rcon `d6ab76fe` → ⊕ w[0] `00010203` → **w[4] = `d6aa74fd`**
| Key | Nk | Words = 4 × (rounds + 1) | Round keys |
|---|---|---|---|
| AES-128 | 4 | **44** | 11 |
| AES-192 | 6 | **52** | 13 |
| AES-256 | 8 | **60** | 15 |
![The key-schedule rule: each word is the word four back XOR temp, with RotWord, SubWord and Rcon when i is a multiple of 4](diagrams/key-schedule.svg)

# Decrypting and Running AES
## Decryption: Undo Each Step in Reverse
- Decryption undoes the steps **in reverse order**, using the round keys **last one first**
- Order (FIPS 197): AddRoundKey with the last round key; then each round runs **InvShiftRows, InvSubBytes, AddRoundKey, InvMixColumns**; the final round has no InvMixColumns, mirroring the missing MixColumns
- InvSubBytes uses the inverse table (InvS[`ed`] = `53`); InvMixColumns uses the matrix row `0e 0b 0d 09`, which costs more than 1, 2, 3
- **CTR mode** (Lecture 6) only ever runs AES forwards, on both sides, so the inverse cipher isn't needed there at all
| Encrypt step | Undone by |
|---|---|
| SubBytes | InvSubBytes (the inverse table) |
| ShiftRows | InvShiftRows (rotate right by r) |
| MixColumns | InvMixColumns (matrix row `0e 0b 0d 09`) |
| AddRoundKey | AddRoundKey (the same XOR) |

## A Toy AES and Side Channels
- A plain-Java toy AES (xtime, the S-box from inverse + affine map, the key schedule, the four steps) matches `Cipher.getInstance("AES/ECB/NoPadding")` on FIPS 197 C.1: key `000102…0f`, plaintext `00112233…ff` → `69c4e0d86a7b0430d8cdb78070b4c55a` (ECB only to test one raw block, never for data; Lecture 6)
- **Side channel:** fast software AES looks up tables at **secret-dependent** positions; whether an entry is in the CPU cache changes the timing, and many timings can reveal key bytes
- **AES-NI** (x86) and the ARMv8 crypto extensions run AES rounds in hardware: fast and constant-time; the JDK uses them automatically
- Rule: toy AES for learning and test vectors; real code always calls `Cipher`

# In Practice
## Where You'll Meet It
- **"Hardware-accelerated AES"** in CPU specs and benchmarks: AES-NI-style round instructions
- **Known-answer tests:** checking a crypto provider, a hardware security module or a port against the FIPS 197 vectors (`69c4e0d8…`)
- **Choosing AES-128 vs AES-256:** 10 vs 14 rounds, so AES-256 costs roughly 40% more per block; both are far beyond brute force
- **Code review:** a hand-written or table-based AES in an app is a red flag; use the platform's `Cipher`
- **Embedded and smart-card code:** where attackers can measure timing or power, a constant-time AES matters
