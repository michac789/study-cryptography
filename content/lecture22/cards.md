<!-- Lecture 22: Side Channels & Constant-Time Code -->
# Leaks Beside the Output
## What a Side Channel Is
- A **side channel** leaks a secret through **how** the code runs, not through what it returns: time taken, cache state, power drawn, electromagnetic noise
- The maths can be perfect (AES, HMAC, RSA-OAEP) while the **implementation** leaks the key
- The leak is usually tiny per run; the attacker **repeats** the operation and uses statistics
- Some channels work over a network (timing); others need the device in hand (power, EM, faults)
| Channel | What leaks | Attacker needs |
|---|---|---|
| Timing | Work that depends on a secret | Many timed requests, possibly remote |
| Cache | Which memory addresses were used | Code on the same CPU (another process, VM or tab) |
| Power / EM | The operations, bit by bit | A probe or antenna near the device |
| Faults | A wrong result that reveals the key | Physical access: a glitch or a laser |

# Timing
## Secret-Dependent Work
- **Early exit:** `Arrays.equals` on a MAC tag stops at the first wrong byte, so the tag can be guessed **byte by byte** (Lecture 4)
- **Branches on secrets:** `if (secretBit == 1) doMore()` makes the 1 bits slower
- **RSA square-and-multiply:** the private exponent d is processed bit by bit, with an extra **multiply for each 1 bit**; with Lecture 10's toy d = 27 = **11011**₂, the pattern S M S S M S M spells out d
- Also: loops whose length depends on a secret, division by a secret, lookups at secret-derived addresses
- **Kocher (1996)** showed timing attacks on RSA and DH implementations; they have kept turning up in real libraries since
## Measuring Through Noise
- One timing is mostly noise: a timer tick, interrupts, the JIT, the garbage collector, the network
- The **mean** of n samples has a **standard error σ/√n**: 100× more samples make the error 10× smaller
- So a fixed gap δ shows up once σ/√n is well below δ; noise **slows** the attacker but doesn't stop one who can keep sending requests
- **Remote** timing is feasible: Brumley and Boneh (2003) extracted an RSA key from an OpenSSL server over a local network
- Measured on this course's laptop (JDK 21): a 32-byte early-exit compare, wrong at byte 0 vs byte 31, timed **one call per sample**, where the timer ticks in steps of about 42 ns:
| Samples per guess | Wrong at byte 0 (mean ± SE) | Wrong at byte 31 (mean ± SE) | Verdict |
|---|---|---|---|
| 1 | 250 ns | 84 ns | Points the **wrong way** (other runs: 0 vs 0, 83 vs 125) |
| 10 | 0.0 ns | 12.5 ± 6.4 ns | Noise |
| 1,000 | 7.8 ± 0.5 ns | 10.1 ± 0.6 ns | A hint |
| 1,000,000 | 6.57 ± 0.03 ns | 9.49 ± 0.03 ns | **Clear**: about 3 ns |

## The Timing Demo, Batched
- Each sample times **1,000** calls and divides (beats the 42 ns tick); **20,001** samples per guess, the two guesses interleaved, after a JIT warm-up
- Naive loop: the gap is about **5 ns per call**, and the two distributions **don't overlap** (p90 of one is below p10 of the other)
- `MessageDigest.isEqual`: **no measurable gap**; it's slower per call (it always reads every byte), and that's the point
- Honest limits: one machine, a hot JIT, in-process; three runs agreed, but over a network the jitter is **thousands of times** larger, so a remote attacker needs far more samples
| Comparison (ns per call) | p10 | Median | p90 |
|---|---|---|---|
| Naive, wrong at byte 0 | 0.46 | 0.50 | 0.50 |
| Naive, wrong at byte 31 | 5.04 | 5.63 | 5.71 |
| `MessageDigest.isEqual`, byte 0 | 10.83 | 11.83 | 11.96 |
| `MessageDigest.isEqual`, byte 31 | 10.83 | 11.83 | 11.96 |

# Cache, Power and Faults
## Cache Timing and Spectre
- Reading memory that's **in the cache** takes a few nanoseconds; a **miss** costs far more, and the cache is **shared** with other code on the same CPU
- So a lookup at a **secret-derived index** leaves a trace: an attacker who primes, flushes or reloads the cache learns which lines were touched (Prime+Probe, Flush+Reload)
- **Table-based software AES** (the lookup tables mentioned in Lecture 6) indexes tables with key ⊕ plaintext bytes; cache-timing attacks on it were published in 2005
- Fixes: **AES hardware instructions** (AES-NI and its ARM equivalent), bitsliced or table-free code, or ChaCha20, whose add-rotate-XOR rounds use no tables
- **Spectre** (2018): the CPU's speculative execution runs code it later discards, but the cache keeps its footprint, so even bounds-checked code can leak
## Power, EM and Fault Injection
- **Simple power analysis:** one power trace of an RSA operation shows each square and multiply, so it reads off the exponent's bits
- **Differential power analysis** (Kocher, Jaffe and Jun, 1999): correlate thousands of traces with a guess of a key byte; the right guess stands out
- **Electromagnetic** leakage carries the same information, sometimes from centimetres away, without touching the chip
- **Fault injection:** a voltage or clock glitch, or a laser, makes one step compute wrong; **RSA-CRT:** one faulty signature s′ gives p = **gcd(s′ᵉ − m, n)** (toy: s′ = 13, 13³ − 7 = 52 − 7 = 45 mod 55, gcd(45, 55) = **5**)
- Defences: smart cards and HSMs are designed and tested against these (noise, masking, sensors); RSA code **verifies its own signature** before releasing it

# Writing Constant-Time Code
## Why It's Hard on the JVM
- **Constant-time** means the time, branches and memory addresses don't depend on secret data, only on public lengths
- The **JIT** compiles the same method several times (interpreter, then optimising compilers), and may add or remove branches or vectorise a loop; what you wrote isn't what runs
- `BigInteger` **isn't constant-time**: `modPow`, `multiply` and `mod` take time that depends on the values and their bit lengths, and it strips leading zeros
- Hidden branches: `String.equals`, hex and Base64 decoders, `switch` on secret bytes, exceptions thrown on bad input
- So **don't hand-roll** crypto arithmetic in Java; call vetted primitives and treat your own "constant-time" loop as best effort
| Leaky pattern | Constant-time pattern |
|---|---|
| `if (a[i] != b[i]) return false` | OR every `a[i] ^ b[i]` into `diff`; test `diff == 0` once, at the end |
| `table[secretByte]` | Hardware AES, or a primitive with no tables |
| `if (bit == 1) r = r * x` | A Montgomery ladder: the same operations for every bit |
| `m.modPow(d, n)` on a private key | `Signature`/`Cipher` from a vetted provider (blinded) |

## Mitigations That Work
- **`MessageDigest.isEqual(expected, received)`** for every tag, token, API key and reset-link comparison; decode to bytes first
- **Blinding** (RSA): multiply the input by rᵉ for a fresh random r, do the private-key step, then divide out r, so timing and power traces don't correlate with the real input
- **Vetted libraries:** the JDK's `Signature`, `Cipher`, `Mac` and `KeyAgreement`, or Tink and libsodium, use hardware instructions, ladders and blinding; X25519 and Ed25519 were designed to be easy to implement in constant time
- **Check for faults:** verify a signature before sending it; keep keys in HSMs or smart cards that resist physical attacks
- **Reduce what's measurable:** rate limits and lockouts, but these make attacks slower and don't remove the leak
## Where You'll Meet It
- **Reviewing auth code:** `equals` on API keys, session tokens, webhook HMACs, reset tokens, TOTP codes; anything secret compared with an early exit
- **Hand-rolled crypto:** `BigInteger.modPow` with a private key, home-made AES tables, custom curve arithmetic; replace it with a vetted primitive
- **Shared hardware:** multi-tenant cloud hosts, browsers running many sites (site isolation and coarser timers came after Spectre)
- **HSM and smart-card threat models:** payment cards, hardware wallets and HSMs are evaluated against power, EM and fault attacks; a "secure element" claim is about these
- **Security advisories:** "timing side channel" fixes in TLS, crypto and JWT libraries are a reason to keep dependencies updated
