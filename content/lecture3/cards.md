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
- MD5, SHA-1 and SHA-2 are **Merkle–Damgård** hashes: a compression function eats the padded input block by block
- The digest **is** the final internal state, so from H(m) and the length of m anyone can compute **H(m ‖ padding ‖ m′)** without knowing m
- That breaks `sha256(secret + message)` as a "signature": an attacker appends `&amount=1000000` and computes a valid digest
- **SHA-3**, **BLAKE2/3** and truncated **SHA-512/256** don't leak their full state, so they aren't vulnerable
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
- Hash each data block (the **leaves**), then hash each pair of child hashes together, level by level, up to a single **root** hash
- The root **commits to every leaf**: change one block and its hash, every parent above it and the root all change
- **Inclusion proof:** to show one block is in the tree, send the **sibling hash at each level**, only **log₂(n)** hashes (20 for a million leaves, 640 bytes with SHA-256); the verifier rehashes up to the root and compares
- In Java, a parent is `MessageDigest` over the concatenated children: `md.update(left); md.update(right); md.digest()`
- Used by Git-like stores and sync tools (compare roots, then descend only into subtrees that differ), Certificate Transparency logs and blockchains

## Where You'll Meet It
- **Download checksums** (`sha256sum`): catch corruption; they stop attackers only if the checksum comes from a trusted place
- **Git object IDs**: every blob, tree and commit is named by the hash of its content (SHA-1, with SHA-256 repositories supported)
- **Content-addressed storage**: Docker image digests (`sha256:…`), artifact caches, npm `integrity` fields (`sha512-…`), HTML Subresource Integrity (`sha384-…`)
- **Cache keys and ETags**: hash the request or response body to get a short, stable key
- **Deduplication**: same digest means same content, which is only safe with a **collision-resistant** hash when users choose the content
