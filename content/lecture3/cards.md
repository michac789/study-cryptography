<!-- Lecture 3: Hash Functions -->
# What a Hash Is
## A Hash Function
- In plain words: a hash turns **any data** into a short **fingerprint**. It maps an input of **any length** (an empty string, a word, a 4 GB video) to a **fixed-size digest**; SHA-256 always gives **256 bits = 32 bytes = 64 hex characters** (8 bits per byte, 4 bits per hex character)
- **Deterministic** and **public**: there's **no key**, so anyone who hashes the same bytes gets exactly the same digest, on any machine
- **One-way**: computing the digest is fast, but going back from the digest to the input is infeasible. It's a **fingerprint, not a container**: 32 bytes can't hold a 4 GB video, so the data isn't "inside" the digest
- **Avalanche effect:** change one input bit and about **half the output bits** flip. `H` is `0x48` = `01001000` and `h` is `0x68` = `01101000`, one bit apart, yet their digests look unrelated
- **So what:** a digest tells you "same bytes" or "different bytes", never "almost the same bytes"
| Input | SHA-256 (first 16 hex characters) |
|---|---|
| `hello` | `2cf24dba5fb0a30e…` |
| `Hello` (one bit different) | `185f8db32271fe25…` (**125 of 256** bits differ) |
## Three Resistance Properties
- **Preimage resistance** ("you can't go back"): given only a digest, nobody can find **any** input that produces it. Example: a log shows the digest `2cf24dba…` and nothing else; working out an input that hashes to it is infeasible
- **Second-preimage resistance** ("you can't forge a twin"): given one input, nobody can find a **different** input with the same digest. Example: an installer's checksum is published; an attacker can't build a **different** installer with that checksum
- **Collision resistance** ("you can't make any matching pair"): nobody can find **any two** inputs with the same digest, even ones they design themselves. Example: an attacker can't write a fair contract and an unfair one with the same digest, get the fair one approved by its digest, then swap in the other
- **Collisions must exist** (the pigeonhole principle): there are only 2^256 digests but far more inputs (2^264 inputs of just 33 bytes), so some inputs **must share** a digest. A good hash makes them infeasible to **find**
- **Collision resistance breaks first:** the attacker chooses **both** inputs and any match will do, so it's the cheapest attack (2^(n/2), the birthday bound below) and the first property real hashes lose. That's what "MD5 is broken" means
| Property | The attacker is given | and must find | Generic cost (n-bit digest) |
|---|---|---|---|
| **Preimage** | a digest h | **any** m with H(m) = h | about **2^n** |
| **Second preimage** | an input m | a **different** m′ with H(m′) = H(m) | about **2^n** |
| **Collision** | nothing | **any two** inputs with the same digest | about **2^(n/2)** |
![Three panels. Preimage: the attacker gets a digest and must find any input. Second preimage: the attacker gets an input and must find a different input with the same digest. Collision: the attacker gets nothing and may choose both inputs, which only need to match each other](diagrams/three-properties.svg)

# Collisions and Digest Size
## The Birthday Bound
- **The puzzle:** in a room of **23 people**, the chance that two share a birthday is about **50%** (50.7%), although there are 365 days
- **Why so few: count pairs, not people.** Person 1 can match any of the 22 others, person 2 any of 21 more, and so on: 22 + 21 + … + 1 = 23 × 22 / 2 = **253 pairs**, each a 1-in-365 chance. 253 chances at 1/365 each give about 0.69 expected matches, so a match is more likely than not
- **For hashes:** k digests make about k²/2 pairs, and each pair matches with chance 1/2^n. By k ≈ **2^(n/2)** that gives about half an expected match, and a **50% chance** comes at ≈ 1.18 · 2^(n/2) (√(2 ln 2) ≈ 1.18, the factor for exactly 50%). So an n-bit hash gives at most **n/2 bits** of collision security: SHA-256 → **128 bits**
- **Worked example (short IDs):** keep the first **8 hex characters** of a SHA-256 digest as an ID. That's 8 × 4 = **32 bits**, about 4.3 billion possible IDs. √(2^32) = 2^16 = **65,536**, × 1.18 (for exactly 50%) ≈ **77,000**: after only 77,000 IDs, two of them share an ID with 50% probability
- **So what:** a truncated digest is fine for display (like Git's short commit IDs), never as a unique key; keep enough bits that 2^(n/2) is out of reach
| Digest bits | 50% collision after about | Use |
|---|---|---|
| 32 (8 hex chars) | **77,000** items | Fine for display, never as a unique key |
| 64 (16 hex chars) | **5 billion** items | Unique keys for modest data, not against attackers |
| 128 (MD5's size) | 2^64 | Too small today, even without MD5's flaws |
| 256 (SHA-256) | 2^128 | Out of reach |
![Five people as dots with every pair joined by a line: 5 people make 10 pairs. For 23 people, 23 times 22 over 2 gives 253 pairs, each a 1 in 365 chance, which adds up to a 50.7 percent chance of a shared birthday. For an n-bit hash the same counting gives a collision after about 2 to the n over 2 digests](diagrams/birthday-pairs.svg)
## Broken and Current Hashes
- **"Broken"** means someone found an attack much cheaper than the generic cost. For MD5 and SHA-1 it's **collisions**: anyone can now make two different inputs with the same digest, on purpose
- **MD5**: collisions take seconds on a laptop, and attackers have used them to forge certificates. **SHA-1**: a practical collision was shown in **2017**, two different PDF files with the same SHA-1
- Use **SHA-256** or **SHA-512** (SHA-2) by default. **SHA-3** is a newer standard with a **different internal design**, a backup in case SHA-2 is ever weakened; **BLAKE2/BLAKE3** are fast modern alternatives
- MD5 and SHA-1 are only acceptable for **non-adversarial** checksums (catching disk or network corruption). A collision attack doesn't give preimages, but a broken property means **migrate**, not wait
| Hash | Digest bits | Status |
|---|---|---|
| **MD5** | 128 | **Broken**: collisions in seconds; used to forge certificates |
| **SHA-1** | 160 | **Broken** for collisions (two PDFs with one digest, 2017) |
| **SHA-256 / SHA-512** (SHA-2) | 256 / 512 | Secure; the default choice (FIPS 180-4) |
| **SHA3-256** (SHA-3) | 256 | Secure; a different internal design (FIPS 202), not a SHA-2 patch |
| **BLAKE2 / BLAKE3** | 256 (typical) | Secure and fast in software; not in the JDK |

# Using Hashes
## What a Hash Is Not
- **Not encryption:** there's no key and nothing to decrypt. But a **guessable input** (an email, a phone number, a PIN) is found by hashing guesses: hash `alice@example.com`, compare, done. So hashing isn't anonymization
- **Not tamper-proof:** anyone who changes the data can **recompute the hash** too, because there's no key. A checksum only proves integrity if the digest itself arrives over a **trusted channel** (for example from a server you trust, not the mirror that served the file)
- **Not a source of randomness:** `sha256(email + time)` looks random but is only as unpredictable as its inputs; use `SecureRandom` (Lecture 2)
- **Not password storage on its own:** a fast hash lets an attacker who steals the table try **billions of guesses per second**; passwords need a deliberately slow, salted password hash
## Hashing in Java
- `MessageDigest.getInstance("SHA-256")` (also `"SHA-512"`, `"SHA3-256"`); `digest(bytes)` in one shot, or `update(...)` per chunk then `digest()`: both give the same 32 bytes
- Turn text into bytes explicitly: `s.getBytes(StandardCharsets.UTF_8)`, so every machine hashes the same bytes
- Print digests with `HexFormat.of().formatHex(d)`, never `d.toString()` (that prints an object ID like `[B@626b2d4a`, different every run)
- A `MessageDigest` is **stateful and not thread-safe**: get a fresh one per use (it's cheap), don't share a static one between threads
- Large files: wrap the stream in a `DigestInputStream`, which hashes the bytes as they're read, without loading the file into memory; BLAKE2/BLAKE3 come from a library such as Bouncy Castle

# Hashes of Hashes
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
![A Merkle tree over four blocks A, B, C and D. The leaf hashes H(A) to H(D) pair up into H_AB and H_CD, which hash into the root. To prove C, the proof sends H(D), on the right, and H_AB, on the left; the verifier computes H_CD and then the root, and compares it with the trusted root](diagrams/merkle-proof.svg)

## Where You'll Meet It
- **Download checksums** (`sha256sum`): catch corruption; they stop attackers only if the checksum comes from a trusted place
- **Git object IDs**: every blob, tree and commit is named by the hash of its content (SHA-1, with SHA-256 repositories supported)
- **Content-addressed storage**: Docker image digests (`sha256:…`), artifact caches, npm `integrity` fields (`sha512-…`), HTML Subresource Integrity (`sha384-…`)
- **Cache keys and ETags**: hash the request or response body to get a short, stable key
- **Deduplication**: same digest means same content, which is only safe with a **collision-resistant** hash when users choose the content
