<!-- Lecture 4: Inside SHA-256 -->
# Building SHA-256
## Why Look Inside
- Lecture 3 treated a hash as a black box: any input in, a fixed-size digest out. But inside, SHA-256 never sees the whole input at once: it works on **fixed 64-byte pieces**, one after another
- Knowing how those pieces are processed explains a **real attack**: anyone holding a digest can keep hashing from it (**length extension**), which breaks naive "hash a secret plus the data" tags
- It also explains **why other designs are immune**: the SHA-3 sponge, truncated SHA-2 variants and BLAKE are built so that a digest can't be continued
- The plan: pad the message, chain the blocks through a **compression function**, look inside that function, then attack it

## Padding and 512-Bit Blocks
- SHA-256 processes **512-bit (64-byte) blocks**, so it first **pads** the message to a whole number of blocks
- **Padding:** append one **1 bit** (the byte `0x80` = `1000 0000`), then **zero bytes**, then the **message length in bits** as a **64-bit** number in the last 8 bytes
- `abc` is 3 bytes = 24 bits, so it becomes `61 62 63` · `80` · 52 × `00` · `00 00 00 00 00 00 00 18` (`0x18` = 24): exactly one block
- Padding is **always** added, at least 9 bytes: an L-byte message becomes **⌊(L + 8) / 64⌋ + 1** blocks. **55 bytes** still fit in one block (55 + 1 + 8 = 64); **56 bytes** need two; a 1 MB file (1,048,576 bytes) is **16,385** blocks
- **Why the length?** It ties the blocks to one exact message, so messages of different lengths can't be lined up into a collision
![The message abc padded into one 64-byte block: 61 62 63, the byte 80, 52 zero bytes and the 8-byte length 0x18; below, 55 bytes fit in one block, 56 bytes need two, and a 1 MB file needs 16,385 blocks](diagrams/padding.svg)
## The Compression Function and the Chain
- The **compression function f** has fixed sizes: it takes a **256-bit state** plus **one 512-bit block** and returns a **new 256-bit state** (768 bits in, 256 out, hence "compression")
- The first state is a fixed **IV** (initial value; not the random IV from Lecture 2: this one is a fixed constant): eight 32-bit words, the **first 32 bits of the fractional parts of √2, √3, √5 … √19**, the square roots of the first 8 primes. √2 = 1.41421356…, and 0.41421356… × 2³² gives `0x6a09e667`. Anyone can recompute them: "**nothing up my sleeve**" numbers, with no room for a hidden choice
- **The Merkle–Damgård chain:** state₀ = IV, stateᵢ = f(stateᵢ₋₁, blockᵢ); the **digest is the final state**, with nothing added or hidden. Same Ralph Merkle as the Merkle trees of Lecture 3, but a different construction: a chain, not a tree
- **Why this design:** designers only have to make one fixed-size f secure. If f is collision-resistant, so is the whole hash, for any input length (the **Merkle–Damgård theorem**; its proof is why the padding includes the length)
![A 256-bit IV and each 512-bit block go into the compression function f, which outputs a new 256-bit state; the state after the last block is the 256-bit digest. The IV words come from the square roots of the first eight primes](diagrams/md-chain.svg)
# The Compression Function
## Inside the Compression Function: Two Sets of Words
- f has **two different inputs**: the **incoming state** (256 bits = **8 words**: the previous block's result, or the IV) and the **message block** (512 bits = **16 words**). Inside, they become **two separate lists**: the block becomes the **message schedule W₀ … W₆₃** (**read-only**), and the state becomes the **working words a … h** (the **only** thing the rounds change)
- **The schedule, built before any round runs:** cut the 512-bit block into 16 words **W₀ … W₁₅**, then compute **W₁₆ … W₆₃**, each from four earlier words: Wₜ = σ₁(Wₜ₋₂) + Wₜ₋₇ + σ₀(Wₜ₋₁₅) + Wₜ₋₁₆, where σ₀ and σ₁ XOR two rotations and a shift. For `abc`: W₀ = `61626380`, W₁ … W₁₄ = 0, W₁₅ = `00000018` (the length), W₁₆ = `61626380`, W₁₇ = `000f0000`
- **The rounds:** a … h start as the **incoming state**, i.e. stateᵢ₋₁ from the chain (the previous block's result, or the IV for the first block); **round t reads one schedule word Wₜ and one constant Kₜ** and updates a … h. One word per round is why the schedule has exactly 64 words. Kₜ = the first 32 bits of the fractional parts of the cube roots of the first 64 primes (K₀ = `0x428a2f98`, from ∛2)
- **Why expand, and why 64 rounds:** the expansion spreads every bit of the block across many of the 64 words, so a change anywhere in the message disturbs most rounds. Each round mixes only a little, so 64 of them leave a safety margin: the best known attacks break only cut-down versions with roughly half the rounds
- Only cheap 32-bit operations: **addition mod 2³²** (add, drop any carry out of the top bit), **rotation** (bits pushed off one end come back at the other), **XOR** (1 where two bits differ)
![Step 1: the 512-bit block is cut into W0 to W15 and expanded to W16 to W63, a fixed message schedule. Step 2: 64 rounds each read one word Wt and one constant Kt and change only the eight working words a to h, which start as the incoming state; at the end, the incoming state is added back to give the new 256-bit state](diagrams/schedule.svg)
## One Round, Step by Step
- **Ch(e, f, g)**, "choose" (here f is the sixth working word, not the compression function): for each bit position, where e has a 1 take f's bit, where e has a 0 take g's bit. With e = `1100`, f = `0101`, g = `0011`: Ch = `0111`
- **Maj(a, b, c)**, "majority": each output bit is whatever at least two of the three inputs have. With a = `1100`, b = `1010`, c = `0110`: the columns vote 1, 1, 1, 0, so Maj = `1110`
- **Two temporary sums:** T1 = h + Σ1(e) + Ch(e, f, g) + Kₜ + Wₜ and T2 = Σ0(a) + Maj(a, b, c), where Σ1(e) XORs three rotations of e (by 6, 11, 25) and Σ0(a) three rotations of a (by 2, 13, 22)
- **Only two words get new values:** **new a = T1 + T2** and **new e = d + T1**. The other six **shift one place**: b, c, d take the old a, b, c; f, g, h take the old e, f, g. In round 0 of `abc`, a becomes `0x5d6aebcd` and e becomes `0xfa2a4622`
![Eight working words a to h before and after one round: a gets T1 + T2, e gets d + T1, and b, c, d, f, g, h take the old a, b, c, e, f, g; the formulas for T1 and T2 are shown](diagrams/round.svg)
## The Feed-Forward and SHA-512
- **Feed-forward:** after round 63, the **incoming state** (8 words, **not** the message block) is **added back** word by word to the final a … h: 8 additions mod 2³². That sum is f's output, the new 256-bit state. For `abc`: `6a09e667` (IV word) + `506e3058` (a after 64 rounds) = `ba7816bf`, the first word of SHA-256(`abc`)
- **Why:** each round can be **run backwards** if you know Wₜ (the shifted words give back b, c, d, f, g, h; then T1, T2 and the old d and h follow by subtraction). Without the feed-forward, anyone with the output and the block could recover the input state; with it, the state appears on both sides of the addition, and undoing it is infeasible
- **SHA-512** is the same design with 64-bit words and 80 rounds:
| | SHA-256 | SHA-512 |
|---|---|---|
| Word size | 32 bits | 64 bits |
| Block | 512 bits (16 words) | 1024 bits (16 words) |
| Schedule and rounds | 64 words, 64 rounds | 80 words, 80 rounds |
| State and digest | 256 bits (8 words) | 512 bits (8 words) |
| Length field in padding | 64 bits | 128 bits |

# Length Extension
## Length Extension, Step by Step
- **The setup:** an API attaches a **tag** `= SHA-256(secret ‖ msg)` to each request, so the server can check the request came from someone who knows the secret. The tag **is the chain's whole final state**
- **Step 1:** the attacker doesn't know the 16-byte secret, but knows (or tries) its **length**: secret + `amount=10` = 25 bytes = **200 bits** = `0xC8`, so they can write out the server's **padding P**: `80`, 30 zero bytes, then the 8-byte length `00 … 00 C8` (25 + 1 + 30 + 8 = 64 bytes)
- **Step 2:** they load the tag as the state and run f over `&amount=1000000` plus **new padding** for the new total, 64 + 15 = **79 bytes** = 632 bits. The result is the correct SHA-256 of **secret ‖ `amount=10` ‖ P ‖ `&amount=1000000`**, made without the secret
- **Step 3:** they send that query with the new tag. P's bytes ride in the middle, URL-encoded: `amount=10%80%00…%00%C8&amount=1000000`. The server prepends its secret, hashes, gets a match, and may read the last `amount`
- A wrong guess of the secret's length just means trying the next one: lengths are small numbers
![The server hashes secret, amount=10 and padding P in one block from the IV to get the tag. The attacker loads the tag as the state, runs f over &amount=1000000 with new padding for 632 bits, and gets a valid tag for secret, amount=10, P and &amount=1000000](diagrams/length-extension.svg)

# Other Variants
## A Different Design: the SHA-3 Sponge
- SHA-3 (Keccak, FIPS 202) isn't a chain of compression functions. It keeps one big **1600-bit state**, split into a **rate** part (where data goes in and out) and a **capacity** part (never touched directly)
- **SHA3-256:** rate **1088 bits** (136 bytes) + capacity **512 bits** = 1600. The state starts as all zeros
- **Absorb:** pad the message to a multiple of 136 bytes; for each chunk, **XOR it into the rate part**, then run the **permutation** (Keccak-f: 24 rounds that scramble all 1600 bits, reversibly)
- **Squeeze:** read the output from the rate part: 256 bits for SHA3-256. Only **part of the state** is ever output (the other 1344 bits stay hidden), so an attacker can't resume from a digest: **no length extension**
- **SHAKE128 / SHAKE256** (rate 1344 / 1088) give **any output length**: keep running the permutation and reading more of the rate
| | Rate | Capacity | Output |
|---|---|---|---|
| SHA3-256 | 1088 | 512 | 256 |
| SHA3-512 | 576 | 1024 | 512 |
| SHAKE128 | 1344 | 256 | any length |
| SHAKE256 | 1088 | 512 | any length |
![The SHA-3 sponge: each 1088-bit chunk is XORed into the rate part of a 1600-bit state, then the permutation P runs; the 512-bit capacity is never written or read directly; the 256-bit output is read from the rate part, and 1344 bits are never output](diagrams/sponge.svg)
## Variants That Resist Extension
- Length extension needs the **whole final state**. Any design that **hides part of the state** or **marks the last block** stops it
- **Truncated SHA-2:** the output is cut from a bigger state, so the attacker must guess the missing bits. **SHA-384** hides 128 bits and **SHA-512/256** (in Java `"SHA-512/256"`) hides 256; **SHA-224** hides only 32, about 4 billion guesses, a thin margin
- **BLAKE2 / BLAKE3** set a "last block" **flag** inside the final compression, so a digest can't be reused as the state for a further block
- **SHA-3** (`"SHA3-256"` in Java) hides its capacity, as above
- **Double hashing**, SHA-256(SHA-256(m)), as Bitcoin uses for block and transaction IDs: extending the outer hash gives SHA-256(inner ‖ padding ‖ extra), which isn't the double hash of any message
| Hash | Published digest | Extendable? |
|---|---|---|
| MD5, SHA-1, SHA-256, SHA-512 | the whole final state | **Yes** |
| SHA-224 | 224 of 256 state bits | Barely protected (32 hidden bits) |
| SHA-384, SHA-512/256 | 384 or 256 of 512 | No |
| SHA3-256 | 256 of 1600 | No |
| BLAKE2, BLAKE3 | last block flagged | No |

# In Practice
## In Practice
- **The Flickr API (2009):** requests carried a tag computed as **MD5(secret ‖ parameters)**. Researchers Thai Duong and Juliano Rizzo showed that length extension let them add parameters to a tagged call and compute a valid tag without the secret
- **Code review:** any `sha256(secret + data)` or `md5(key + message)` used as a request tag is reported as a **bug**, because of length extension, even if nobody has exploited it yet; the fix is a construction designed for keys, not a hand-made one
- **Hardware:** many x86 and ARM CPUs have **SHA-256 instructions** (for example Intel's SHA extensions, the ARMv8 cryptography extensions); the JVM uses them automatically where available, so SHA-256 is fast
- **Choosing a hash:** SHA-256 is the default; if a design might expose a digest that someone could extend, SHA-512/256 or SHA3-256 remove the problem
- **Debugging:** knowing the block math explains why hashing 55 vs 56 bytes takes one vs two calls to f, and why streaming APIs buffer input into 64-byte blocks
