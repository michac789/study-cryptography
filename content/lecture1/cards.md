<!-- Lecture 1: Secrets Before Computers: Classical Ciphers -->
# Secret Writing
## Plaintext, Key, Ciphertext
- A **cipher** turns readable **plaintext** into **ciphertext** using a **key**; the key holder **decrypts** it back
- The **attacker** sees the ciphertext and wants the message or, better, the **key** (then every message is open)
- The **key space** is the set of all possible keys; its size limits how long trying every key (**brute force**) takes
- Each classical cipher below was broken, and each break left a rule modern crypto still follows

# Substitution Ciphers
## Caesar and Shift Ciphers
- Shift every letter **k** places along the alphabet, wrapping Z back to A: with k = 3, `HELLO` → `KHOOR`, and `ATTACK AT DAWN` → `DWWDFN DW GDZQ`
- Decrypt by shifting back k places (k = 13 is **ROT13**, its own inverse)
- Only **26 shifts**, and shift 0 does nothing: an attacker tries all **25** and reads the one that makes sense
- Toy Java: `(char) ('A' + (ch - 'A' + k) % 26)` per letter; a loop over k = 1…25 breaks it in milliseconds
- **Lesson:** the key space must be far too big to search
## Monoalphabetic Substitution
- The key is **any ordering** of the alphabet: each plaintext letter always maps to the same ciphertext letter
- **26! ≈ 4 × 10²⁶ ≈ 2⁸⁸** keys: at a billion keys a second, trying them all would take about 13 billion years
- Still easy to break, because the ciphertext keeps the **letter patterns** of the plaintext
| Cipher | Key | Key-space size |
|---|---|---|
| Caesar | A shift 0–25 | **26** (25 useful) |
| Vigenère, keyword of length L | L letters | **26^L** (L = 5: about 11.9 million) |
| Substitution | An ordering of 26 letters | **26! ≈ 2⁸⁸** |
| One-time pad, n-bit message | n random bits | **2ⁿ** |
## Frequency Analysis
- Described by the Arab scholar **al-Kindi** in the 9th century: the earliest known written description
- In English, **E** is the most common letter (about 12.7 %), then **T, A, O, I, N**; rare letters include J, Q, X, Z
- Count the ciphertext letters: the most common is probably E, the next probably T; common pairs (TH, HE) fill in the rest
- **Lesson:** a huge key space is not enough; ciphertext that keeps the plaintext's patterns leaks the message

# Repeating and One-Time Keys
## Vigenère and Repeating Keys
- A **keyword** gives each position its own Caesar shift (A = 0, B = 1, …): key `LEMON` turns `ATTACKATDAWN` into `LXFOPVEFRNHR`
- The four A's come out as L, O, E and N, so the letter counts look **flatter**
- But the key **repeats** every L letters: every L-th letter forms a **column** shifted by one key letter, i.e. a Caesar cipher
- Find L (repeated fragments sit a multiple of L apart: **Kasiski**, 1800s), then break each column with frequency analysis
- **Lesson:** a repeating key leaks; never reuse key material
## XOR and the One-Time Pad
- **XOR** (`^` in Java) is 1 when the bits differ: `'H' ^ 'K'` = `01001000 ^ 01001011` = `00000011` = 3, and **(p ⊕ k) ⊕ k = p**
- **One-time pad:** XOR the message with a **truly random key as long as the message**, used **once**
- **Perfect secrecy** (Shannon): the ciphertext reveals nothing but the length, because every message of that length is equally possible
- Impractical: the key is as long as the data, must be shared in advance and kept secret, and can never be reused
- **Reuse is fatal:** C₁ ⊕ C₂ = P₁ ⊕ P₂ (the key cancels); guessing a word of one message reveals the other (the **Venona** project read reused Soviet pads)
| | a = 0 | a = 1 |
|---|---|---|
| **b = 0** | 0 | 1 |
| **b = 1** | 1 | 0 |

# Lessons for Modern Crypto
## Enigma in a Few Lines
- German **rotor machine** of the Second World War: the rotors step on every key press, so the substitution **changes with every letter**
- An enormous number of settings, yet broken: first by **Polish** mathematicians in the 1930s, then by **Alan Turing** and the codebreakers at **Bletchley Park**
- They used **cribs** (guessed plaintext such as weather reports), **operator mistakes**, and a design flaw: a letter **never encrypted to itself**
- **Lesson:** complexity is not security; known plaintext and sloppy procedures break ciphers
## Kerckhoffs's Principle
- **Auguste Kerckhoffs**, 1883: a system must stay secure even if the enemy knows **everything except the key** (Shannon: "the enemy knows the system")
- Use **public, well-studied** algorithms; keep **only the key** secret, and change it if it leaks
- A secret algorithm only hides its flaws until someone reverse-engineers it, and it can't be swapped like a key
| Cipher | How it fell | Rule we still follow |
|---|---|---|
| **Caesar** | Try all 25 shifts | Make the key space huge |
| **Substitution** | Frequency analysis | Ciphertext must hide patterns |
| **Vigenère**, reused pads | Repeating key, columns | Never reuse key material |
| **Enigma** | Cribs, mistakes, a flaw | Complexity isn't security |
| **Secret designs** | Reverse engineering | Only the key is secret (Kerckhoffs) |
## Where You'll Meet It
- **Base64** in configs and tokens: an **encoding**, not encryption; no key, so `Base64.getDecoder().decode(...)` reverses it for anyone
- **XOR with a fixed key** ("obfuscating" an API key or a cookie): a repeating-key Vigenère in bytes; one known plaintext fragment reveals the key
- **ROT13**, home-made ciphers, and keys **hard-coded** in source or app binaries: obfuscation, not security
- Code review rule: if the "secret" is the algorithm, or the key ships with the code, it's not protected
