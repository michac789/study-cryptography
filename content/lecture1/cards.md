<!-- Lecture 1: Classical Ciphers -->
# Secret Writing
## Plaintext, Key, Ciphertext
- A **cipher** turns readable **plaintext** into **ciphertext** using a **key**; the key holder **decrypts** it back
- The **attacker** sees the ciphertext and wants the message or, better, the **key** (then every message is open)
- The **key space** is the set of all possible keys; its size limits how long trying every key (**brute force**) takes
- Each classical cipher below fixed the weakness of the one before, was broken in turn, and left a rule modern crypto still follows
- The simplest idea to start with: **swap each letter** for another one

# Substitution Ciphers
## Caesar and Shift Ciphers
- Shift every letter **k** places along the alphabet, wrapping Z back to A: with k = 3, `HELLO` → `KHOOR`, and `ATTACK AT DAWN` → `DWWDFN DW GDZQ`
- Decrypt by shifting back k places (k = 13 is **ROT13**, its own inverse)
- Only **26 shifts**, and shift 0 does nothing: an attacker tries all **25** and reads the one that makes sense
- Toy Java: `(char) ('A' + (ch - 'A' + k) % 26)` per letter; a loop over k = 1…25 breaks it in milliseconds
- **Lesson:** the key space must be far too big to search
![Two rows of the alphabet. The top row is the plaintext A to Z; under each letter is the letter 3 places later, D to Z and then A, B, C, because X, Y and Z wrap round. The letters of HELLO are highlighted with their ciphertext letters: H to K, E to H, L to O, O to R, so HELLO becomes KHOOR](diagrams/caesar-shift.svg)
## Monoalphabetic Substitution
- The key is **any ordering** of the alphabet: each plaintext letter always maps to the same ciphertext letter
- **26! ≈ 4 × 10²⁶ ≈ 2⁸⁸** keys: at a billion keys a second, trying them all would take about 13 billion years
- Still easy to break, because the ciphertext keeps the **letter patterns** of the plaintext
## Frequency Analysis
- Described by the Arab scholar **al-Kindi** in the 9th century: the earliest known written description
- In English, **E** is the most common letter (about 12.7 %), then **T, A, O, I, N**; rare letters include J, Q, X, Z
- Count the ciphertext letters: the most common is probably E, the next probably T; common pairs (TH, HE) fill in the rest
- **Lesson:** a huge key space is not enough; ciphertext that keeps the plaintext's patterns leaks the message
- One fixed swap per letter leaks the letter patterns, so the next idea is to **change the swap as you go**
![Two bar charts of letter frequencies. Top: English text, where E is the tallest bar at about 12.7 percent, followed by T, A, O, I and N. Bottom: a Caesar ciphertext with shift 3, which has exactly the same bars moved 3 places to the right, so its tallest bar is H; since E plus 3 is H, the shift is 3](diagrams/letter-frequency.svg)

# Vigenère Cipher
## Vigenère and Kasiski
- A **keyword** gives each position its own Caesar shift (A = 0, B = 1, …): key `LEMON` turns `ATTACKATDAWN` into `LXFOPVEFRNHR`; the four A's come out as L, O, E and N, so the letter counts look **flatter**
- But the key **repeats** every L letters: every L-th letter forms a **column** shifted by one key letter, i.e. a Caesar cipher
- Find L with the **Kasiski method** (1863): when the same word meets the same key letters, it encrypts the same way, so repeats in the ciphertext sit a **multiple of L** apart. With `LEMON`, a message with `THE` three times, 15 and 25 letters apart, shows `ELQ` three times: the common factor of 15 and 25 is **5**, so L = 5 (a letter-count statistic, the **index of coincidence**, also finds L). Then break each column with frequency analysis
- **Lesson:** a repeating key leaks; never reuse key material. The key still repeats every few letters, so the next idea is to make it **repeat far less often**
![The plaintext ATTACKATDAWN with the key LEMON repeated under it, the shift of each key letter (L is 11, E is 4, M is 12, O is 14, N is 13), and the ciphertext LXFOPVEFRNHR. Positions 1, 6 and 11 (A, K and W) all use key letter L, so they form one column encrypted with a single Caesar shift. The four A's become L, O, E and N](diagrams/vigenere-columns.svg)

# Enigma Machine
## How Enigma Works
- German electric **rotor machine** of the Second World War. One key press sends a current along a path: keyboard → **plugboard** (swaps pairs of letters, usually 10 pairs) → three **rotors** → **reflector** → back through the rotors by a different route → plugboard → a **lamp** lights
- A **rotor** is a wheel whose fixed internal wiring scrambles the alphabet; the army machine used 3 of its 5 rotors, in a chosen order. The **reflector** pairs letters and sends the current back
- Each key press first turns the right rotor one step; the others turn over like an odometer. So the same key gives a different letter each time, and the pattern repeats only after about 17,000 letters (26 × 25 × 26 = **16,900**: a quirk of the mechanism makes the middle rotor jump an extra step)
- The **key** is the daily setting (rotor choice and order, start positions, plugboard pairs): 60 × 26³ × 150,738,274,937,250 plugboard wirings = 158,962,555,217,826,360,000 ≈ **1.6 × 10²⁰** for the army machine with 10 pairs
![The path of one key press on Enigma, drawn as the machine is laid out: reflector on the left, then rotors L, M and R, the plugboard, and on the right the key and the lamp. Pressing key A first turns rotor R one step. The current goes in, right to left, through the plugboard and rotors R, M and L to the reflector, which pairs letters and sends it back, left to right, through L, M, R and the plugboard on different wires, and lamp F lights. Notes: the plugboard swaps pairs (usually 10), the rotors have fixed scrambling wiring, rotor R steps once per key press, and with the same settings key F would light A. Because the way back always uses a different wire, a letter never encrypts to itself](diagrams/enigma-path.svg)
## How Enigma Was Broken
- The reflector makes Enigma its **own inverse** (with the same settings, if A lights F then F lights A, so typing the ciphertext gives back the plaintext) and creates the **flaw**: the current never comes back on the wire it went in on, so a letter **never encrypts to itself**
- **Polish** mathematicians led by **Marian Rejewski** broke Enigma in the 1930s; at **Bletchley Park**, **Alan Turing**'s **bombe**, an electromechanical machine, raced through rotor settings
- It needed a **crib** (guessed plaintext such as `WETTER`, "weather"). A crib can't sit where any of its letters matches the ciphertext, which rules out most positions; the bombe then rejected every setting that contradicted the crib. **Operator mistakes** helped too
- **Lesson:** complexity is not security; known plaintext and sloppy procedures break ciphers. Even about 10²⁰ keys fell, so **can any cipher be perfect?**

# One-Time Pad
## XOR and the One-Time Pad
- **XOR** (`^` in Java) is 1 when the bits differ: `'H' ^ 'K'` = `01001000 ^ 01001011` = `00000011` = 3, and **(p ⊕ k) ⊕ k = p**
- **One-time pad:** XOR the message with a **truly random key as long as the message**, used **once**
- **Perfect secrecy** (Shannon): the ciphertext reveals nothing but the length, because every message of that length is equally possible
- So a perfect cipher does exist; the catch is the key (next card)
| | a = 0 | a = 1 |
|---|---|---|
| **b = 0** | 0 | 1 |
| **b = 1** | 1 | 0 |
![Encrypting: the message byte H, 0100 1000, XOR the pad byte 0100 1011 gives the ciphertext 0000 0011. Decrypting: the ciphertext XOR the same pad gives 0100 1000 again, which is H, because the pad cancels out. Below, a warning: reusing the pad on two messages gives C1 XOR C2 equals P1 XOR P2, with no key needed](diagrams/otp-xor.svg)
## Why the One-Time Pad Isn't Used
- The key must be **as long as the message**, **truly random**, **shared in advance** in secret, and **never reused**: a gigabyte of data needs a gigabyte of fresh key, delivered safely beforehand
- **Reuse is fatal:** C₁ ⊕ C₂ = P₁ ⊕ P₂ (the key cancels); guessing a word of one message reveals the other (the **Venona** project read reused Soviet pads)
- So real systems use **short keys**, used again and again, and accept that their security rests on the **key alone** staying secret
| Cipher | Key | Key-space size |
|---|---|---|
| Caesar | A shift 0–25 | **26** (25 useful) |
| Vigenère, keyword of length L | L letters | **26^L** (L = 5: about 11.9 million) |
| Substitution | An ordering of 26 letters | **26! ≈ 2⁸⁸** |
| Enigma (army, 10 plug pairs) | The daily setting | **≈ 1.6 × 10²⁰ ≈ 2⁶⁷** |
| One-time pad, n-bit message | n random bits | **2ⁿ** |

# Kerckhoffs's Principle
## Kerckhoffs's Principle
- **Auguste Kerckhoffs**, 1883: a system must stay secure even if the enemy knows **everything except the key** (Shannon: "the enemy knows the system")
- Use **public, well-studied** algorithms; keep **only the key** secret, and change it if it leaks
- A secret algorithm only hides its flaws until someone reverse-engineers it, and it can't be swapped like a key
| Cipher | How it fell | Rule we still follow |
|---|---|---|
| **Caesar** | Try all 25 shifts | Make the key space huge |
| **Substitution** | Frequency analysis | Ciphertext must hide patterns |
| **Vigenère** | Repeats give the key length (Kasiski), then columns | Never reuse key material |
| **Enigma** | Cribs + the reflector's flaw (no letter → itself) | Complexity isn't security |
| **One-time pad**, reused | C₁ ⊕ C₂ = P₁ ⊕ P₂: the key cancels | A pad is used once, ever |
| **Secret designs** | Reverse engineering | Only the key is secret (Kerckhoffs) |

# In Practice
## In Practice
- **Base64** in configs and tokens: an **encoding**, not encryption; no key, so `Base64.getDecoder().decode(...)` reverses it for anyone
- **XOR with a fixed key** ("obfuscating" an API key or a cookie): a repeating-key Vigenère in bytes; one known plaintext fragment reveals the key
- **ROT13**, home-made ciphers, and keys **hard-coded** in source or app binaries: obfuscation, not security
- Code review rule: if the "secret" is the algorithm, or the key ships with the code, it's not protected
