<!-- Lecture 2: Goals, Attackers & Randomness -->
# Goals and Attackers
## The Security Goals
- Name the goal **before** you pick a tool: each goal is separate, and getting one doesn't give you the others
- **Availability** is mostly about redundancy and DoS protection; crypto alone rarely gives it
- **Non-repudiation** needs proof that **only the sender** could have made: if both sides share the same secret, either of them could have produced the message
| Goal | Question it answers | Example breach |
|---|---|---|
| **Confidentiality** | Who can **read** it? | Eve reads passwords on public Wi-Fi |
| **Integrity** | Was it **changed**? | "pay 100" becomes "pay 900" on the way |
| **Availability** | Does it **work** when needed? | The service is down (DoS, outage) |
| **Authenticity** | Who **sent** it? | Mallory sends a message as Alice |
| **Non-repudiation** | Can the sender **deny** it later? | Alice says "I never sent that", and nobody can prove otherwise |
![Alice sends the message pay Bob 100 to Bob's bank. Five boxes show five separate ways it can go wrong: confidentiality, Eve reads it on public Wi-Fi; integrity, 100 becomes 900 on the way; availability, the bank is down; authenticity, Mallory sends it as Alice; non-repudiation, Alice says she never sent it](diagrams/goals-breaches.svg)

## Passive vs Active Attackers
- **Passive (Eve):** only **listens** (public Wi-Fi, a network tap, a readable log); copies everything, changes nothing, so she's **hard to detect**
- **Active (Mallory):** sits **in the middle** and can **modify, inject, drop, delay or replay** messages
- **Replay:** Mallory can't read an encrypted "pay Bob $100", but she sends it again and Bob is paid twice
- Hiding a message (confidentiality) is **not** the same as detecting changes: design for **Mallory**, not just Eve
![Two panels. Passive: Alice sends to Bob while Eve copies the traffic through a tap; she changes nothing, so she is hard to detect, and the defence is confidentiality. Active: Mallory sits between Alice and Bob and can modify, inject, drop, delay or replay messages, for example resending pay Bob 100 so Bob is paid twice](diagrams/passive-active.svg)

## What the Attacker Knows
- **Kerckhoffs's principle** (Lecture 1): assume the attacker knows the **algorithm**; only the **key** is secret
- A modern cipher must stay secure even against a **chosen-plaintext** attacker
| Model | The attacker has | Everyday example |
|---|---|---|
| **Ciphertext only** | Encrypted data only | Frequency analysis on a substitution cipher (Lecture 1) |
| **Known plaintext** | Some plaintext–ciphertext pairs | Files start with `%PDF-`; HTTP requests start with `GET ` |
| **Chosen plaintext** | Encryptions of inputs **she picks** | She registers usernames of her choice and gets your encrypted cookie for each |

# Strength in Bits
## Security Levels
- **n bits of security** ≈ **2^n** guesses to break it; **each extra bit doubles** the work
- **128 bits** is the usual target; NIST treats **112 bits** as the minimum today
- At a trillion (10^12) guesses a second:
| Work | Time |
|---|---|
| 2^40 | ≈ 1 second |
| 2^64 | ≈ 7 months |
| 2^80 | ≈ 38,000 years |
| **2^128** | **≈ 10^19 years** (the universe is ≈ 1.4 × 10^10 years old) |
![Bars for 2 to the 40, 64, 80, 112 and 128 guesses at a trillion guesses a second: about 1 second, 7 months, 38,000 years, 1.6 times 10 to the 14 years (NIST's minimum) and 10 to the 19 years (the usual target). A dashed line marks the age of the universe, about 2 to the 98 guesses, between the 80-bit and 112-bit bars](diagrams/security-levels.svg)

## Entropy
- **Entropy** = log₂(number of **equally likely** choices): 2^n choices = **n bits**
- It measures **how the value was chosen**, not how long it looks: a 30-character token built from the clock has only the bits of the time an attacker doesn't know
- Human-chosen passwords have **far less** entropy than random ones of the same length
| Secret | Choices | Entropy |
|---|---|---|
| Random 4-digit PIN | 10^4 | ≈ 13.3 bits |
| 8 random lowercase letters | 26^8 | ≈ 37.6 bits |
| 8 random printable characters | 94^8 | ≈ 52.4 bits |
| 6 random words from a 7,776-word list | 7776^6 | ≈ 77.5 bits |
| **16 random bytes** | 2^128 | **128 bits** |

# Randomness
## PRNG vs CSPRNG
| | PRNG | CSPRNG |
|---|---|---|
| Java | `Random`, `Math.random()`, `ThreadLocalRandom`, `SplittableRandom` | `SecureRandom` |
| Seed | A number you (or the clock) supply | **OS entropy**, gathered automatically |
| Predictable? | **Yes:** `Random` has a 48-bit state; two outputs reveal it | **No:** past outputs don't help predict the next one |
| Same seed → same sequence | Yes (useful) | Not something to rely on |
| Use for | Simulations, games, repeatable tests | **Keys, tokens, salts, nonces, IDs that must be unguessable** |
![Top, PRNG: a seed such as 42 or the clock goes into a simple formula with a 48-bit state, and new Random(42).nextInt(100) gives 30, 63, 48, 84, 70 on every run; two outputs reveal the state. Bottom, CSPRNG: entropy from unpredictable events collected by the operating system goes into a DRBG, a deterministic random bit generator, which stretches it with a cryptographic algorithm into unpredictable bytes for keys, tokens and salts](diagrams/prng-vs-csprng.svg)

## Random Values in Java
- Create **one** `SecureRandom` and reuse it (thread-safe); it **seeds itself**, so don't call `setSeed`
- A token: `rng.nextBytes(new byte[32])` → `Base64.getUrlEncoder().withoutPadding()` (43 chars, 256 bits) or `HexFormat.of().formatHex(...)` (64 chars)
- `SecureRandom.getInstanceStrong()` picks the platform's strongest source, which may be slower or block; plain `new SecureRandom()` is the usual choice
- `UUID.randomUUID()` is **version 4**: 122 random bits from a secure generator; `UUID.nameUUIDFromBytes(...)` is **not random** (same input → same UUID)
- For a number in a range, use `rng.nextInt(bound)` (uniform); `bytes[i] % 62` makes some values slightly more likely

## Key, Nonce, IV, Salt
| Name | Secret? | What it is | Rule |
|---|---|---|---|
| **Key** | **Yes** | The secret that the algorithm uses | Random from a CSPRNG; never in code or logs |
| **Nonce** | No | A **number used once** | Must **never repeat** with the same key |
| **IV** | No | **Initialization vector**: the starting value for an encryption mode | Requirements depend on the mode |
| **Salt** | No | A random value stored **next to each password** | Unique per password, so equal passwords look different |

# In Practice
## Where You'll Meet It
- **Session IDs** in cookies, **API keys**, **password reset links**, **CSRF tokens**, email verification and invite links, OAuth `state` values
- Each is a **bearer secret**: whoever guesses or predicts it acts as you
- Generate every one with `SecureRandom`, with **at least 128 bits** (OWASP's floor for session IDs is 64 bits of entropy)
- Never from `Random`, `Math.random()`, a counter, the clock, a user ID or a name-based UUID
- Reset and verification tokens should also be **single-use** and **expire** quickly
