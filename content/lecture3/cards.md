<!-- Lecture 3: Hash Functions -->
# What a Hash Is
## A Hash Function
- Maps an input of **any length** to a short, **fixed-size digest** (SHA-256: 256 bits = 32 bytes = 64 hex characters)
- **Deterministic** and **public**: no key; anyone can compute the same digest from the same input
- **One-way**: easy to compute, infeasible to run backwards; it's a **fingerprint**, not a container for the data
- **Avalanche effect:** flip one input bit and about **half the output bits** flip, so similar inputs give unrelated digests
| Input | SHA-256 (first 16 hex) |
|---|---|
| `hello` | `2cf24dba5fb0a30e…` |
| `Hello` (one bit different) | `185f8db32271fe25…` (125 of 256 bits differ) |
## Three Resistance Properties
| Property | The attacker is given | and must find | Generic cost (n-bit digest) |
|---|---|---|---|
| **Preimage** | a digest h | **any** m with H(m) = h | about **2^n** |
| **Second preimage** | an input m | a **different** m′ with H(m′) = H(m) | about **2^n** |
| **Collision** | nothing | **any two** inputs with the same digest | about **2^(n/2)** |
- Collisions **must exist** (infinitely many inputs, finitely many digests); a good hash makes them infeasible to **find**
- Collision resistance is the **first to break** and the hardest to keep, so it's what "MD5 is broken" means
## The Birthday Bound
- With 23 people, two **share a birthday** with probability about 50%: 253 pairs, not 23 people, are competing
- For an n-bit digest, a collision appears after about **√(2^n) = 2^(n/2)** random inputs (≈ 1.18 · 2^(n/2) for 50%)
- So an n-bit hash gives at most **n/2 bits** of collision security: SHA-256 → 128 bits
| Digest bits | Collision after about | Use |
|---|---|---|
| 32 (8 hex chars) | **77,000** items | Fine for display, never as a unique key |
| 128 (MD5 size) | 2^64 | Too small today even without MD5's flaws |
| 256 (SHA-256) | 2^128 | Out of reach |
# Inside SHA-256
## Padding and 512-Bit Blocks
- SHA-256 never reads the whole input at once: it works on fixed **512-bit (64-byte) blocks**, so the message is first **padded** to a multiple of 512 bits (inputs up to 2^64 − 1 bits)
- **Padding:** one **1 bit** (the byte `0x80`), then **zeros**, then the **message length in bits** as a **64-bit** number in the block's last 8 bytes
- Padding is **always** added: an L-byte message becomes ⌊(L + 8) / 64⌋ + 1 blocks, so up to **55 bytes** fit in one block and **56 bytes** need two
- The length at the end means two different messages never pad to the same blocks, which is what the security proof of the chain relies on
| Message | Size | After padding |
|---|---|---|
| `abc` | 3 bytes = 24 bits | **1 block**: `61 62 63` · `80` · 52 × `00` · `00 00 00 00 00 00 00 18` (24 in hex) |
| 56 × `a` | 56 bytes | **2 blocks** (56 + 1 + 8 = 65 bytes, more than one block holds) |
| a 1 MB file | 1,048,576 bytes | **16,385 blocks** |
## The Compression Function and the Chain
- The **compression function f** has fixed sizes: it takes a **256-bit state** plus **one 512-bit block** and outputs a **new 256-bit state**
- The first state is a fixed **IV** from the standard: eight 32-bit words, the first 32 bits of the fractional parts of √2, √3, √5 … √19 (public "nothing up my sleeve" numbers)
- **The Merkle–Damgård chain:** state₀ = IV, stateᵢ = f(stateᵢ₋₁, blockᵢ); the **digest is the final state**, with nothing added or hidden
- **Why build it this way:** designers only have to make one fixed-size f secure; if f is collision-resistant, so is the whole hash for any input length (the **Merkle–Damgård theorem**, which needs the length in the padding)
- Not to be confused with a **Merkle tree**: same Merkle, but this is a chain of blocks, not a tree of hashes
![The message abc is padded into one 512-bit block. A 256-bit IV and each 512-bit block go into the compression function f, which outputs a new 256-bit state; the state after the last block is the 256-bit digest](diagrams/md-chain.svg)
## Inside the Compression Function
- **Message schedule:** the 512-bit block is split into **16 words of 32 bits**, then stretched to **64 words** by rotating, shifting, XORing and adding earlier words
- **64 rounds:** eight working words **a … h** start as the incoming state; each round mixes in one schedule word and one constant Kᵢ (from cube roots of the first 64 primes)
- Each round uses only cheap 32-bit operations: **addition mod 2³², rotation, XOR**, and two bitwise functions, **Ch** ("choose": each bit of e picks the bit from one of two other words) and **Maj** ("majority": each output bit is the majority vote of a, b and c)
- **Feed-forward:** at the end, the incoming state is **added back** word by word. If you know the block, the rounds alone can be undone, so this is what makes f one-way
| | SHA-256 | SHA-512 |
|---|---|---|
| Block | 512 bits (16 × 32-bit words) | 1024 bits (16 × 64-bit words) |
| State and digest | 256 bits (8 × 32-bit words) | 512 bits (8 × 64-bit words) |
| Length field in padding | 64 bits | 128 bits |
| Rounds in f | 64 | 80 |
# Choosing a Hash
## Broken and Current Hashes
| Hash | Digest | Status |
|---|---|---|
| **MD5** | 128 | **Broken**: collisions in seconds; used to forge certificates |
| **SHA-1** | 160 | **Broken** for collisions (a practical one was shown in 2017) |
| **SHA-256 / SHA-512** (SHA-2) | 256 / 512 | Secure; the default choice (FIPS 180-4) |
| **SHA3-256** (SHA-3) | 256 | Secure; a different design (**Keccak sponge**, FIPS 202), not a SHA-2 patch |
| **BLAKE2 / BLAKE3** | 256 (typical) | Secure and fast in software; not in the JDK |
- MD5 and SHA-1 are only acceptable for **non-adversarial** checksums (catching disk or network corruption)
- Collision attacks don't give preimages, but a broken property means **migrate**, not wait
## Length Extension
- A server signs requests as `sig = SHA-256(secret ‖ msg)` and publishes `sig`. That digest is the chain's **whole final state**
- The attacker doesn't know the secret but knows (or tries) its **length**, so they can write out the **padding P** the server's hash added: `80 00 … 00` + the length
- They load `sig` as the state and run f over `&amount=1000000` with **new padding for the new total length**, getting a valid SHA-256 of **secret ‖ msg ‖ P ‖ `&amount=1000000`**, without the secret
- The forged request carries P's bytes in the middle, e.g. `amount=10%80%00…%00%C8&amount=1000000` for a 16-byte secret (secret + `amount=10` = 25 bytes = 200 bits = `0xC8`)
- **SHA-3** (a **sponge**: it outputs only 256 of its 1600 state bits), **BLAKE2/3** (they flag the last block) and truncated **SHA-512/256** don't publish their whole state, so they can't be extended
![The input is split into blocks m1, m2 and padding; starting from a fixed IV, the compression function f absorbs each block and the final state is the digest. An attacker takes that digest as the starting state, feeds f an extra block of their own, and gets a valid digest for the longer message without knowing the first part](diagrams/length-extension.svg)

## What a Hash Is Not
- **Not encryption:** there's no key and nothing to decrypt, but a **guessable input** (an email, a phone number, a PIN) is found by hashing guesses, so hashing isn't anonymization
- **Not a MAC:** anyone can recompute a hash, so an attacker who changes the data **recomputes the hash too**; a hash only proves integrity if the digest itself arrives over a **trusted channel**
- **Not a source of randomness:** `sha256(email + time)` is only as unpredictable as its inputs
- **Not password storage on its own:** a fast hash lets attackers try billions of guesses per second
# Using Hashes
## Hashing in Java
- `MessageDigest.getInstance("SHA-256")` (also `"SHA-512"`, `"SHA3-256"`); `digest(bytes)` in one shot, or `update(...)` per chunk then `digest()`
- Turn text into bytes explicitly: `s.getBytes(StandardCharsets.UTF_8)`
- Print digests with `HexFormat.of().formatHex(d)`, never `d.toString()` (that prints an object ID like `[B@626b2d4a`)
- A `MessageDigest` is **stateful and not thread-safe**: get a fresh one per use (it's cheap), don't share a static one
- Large files: wrap the stream in a `DigestInputStream`; BLAKE2/BLAKE3 come from a library such as Bouncy Castle
## Merkle Trees
- **Build:** hash each data block (the **leaves**), then hash each **pair** of child hashes together, `H(left ‖ right)`, level by level, up to one **root** hash. With an odd count, the last node is carried up (Certificate Transparency) or duplicated (Bitcoin)
- The root **commits to every leaf**: change one block and its hash, every parent above it and the root all change
- **Inclusion proof:** to show one block is in the tree, send the **sibling hash at each level** (and whether it sits left or right): only **log₂(n)** hashes, 20 for a million leaves (640 bytes with SHA-256). The verifier rehashes up to the root and compares it with a root it **trusts**
- **Hash leaves and parents differently** (RFC 6962: `H(0x00 ‖ leaf)` and `H(0x01 ‖ left ‖ right)`); otherwise a parent's 64 input bytes could be passed off as a leaf. In Java: `md.update((byte) 1); md.update(left); md.update(right); md.digest()`
- Used by Git-like stores and sync tools (compare roots, then descend only into subtrees that differ), Certificate Transparency logs and blockchains
| Proving C is in the tree of A, B, C, D | Given | Compute |
|---|---|---|
| Leaf level | H(C), and the sibling **H(D)** (right) | H_CD = H(H(C) ‖ H(D)) |
| Next level | H_CD, and the sibling **H_AB** (left) | root = H(H_AB ‖ H_CD) |
| Check | the trusted root | equal? Then C is in the tree |

## Where You'll Meet It
- **Download checksums** (`sha256sum`): catch corruption; they stop attackers only if the checksum comes from a trusted place
- **Git object IDs**: every blob, tree and commit is named by the hash of its content (SHA-1, with SHA-256 repositories supported)
- **Content-addressed storage**: Docker image digests (`sha256:…`), artifact caches, npm `integrity` fields (`sha512-…`), HTML Subresource Integrity (`sha384-…`)
- **Cache keys and ETags**: hash the request or response body to get a short, stable key
- **Deduplication**: same digest means same content, which is only safe with a **collision-resistant** hash when users choose the content
