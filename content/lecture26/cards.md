<!-- Lecture 26: Inside the Quantum Threat: Qubits, Shor & Grover -->
# Qubits
## A Qubit Is Two Amplitudes
- A qubit's state is a vector of two **complex amplitudes**: α|0⟩ + β|1⟩
- **Measuring** gives 0 with probability |α|² and 1 with probability |β|², and |α|² + |β|² = 1 (e.g. α = 0.6, β = 0.8i gives 36% and 64%)
- Measurement **collapses** the state: afterwards the qubit simply is the value you saw
- **n qubits need 2ⁿ amplitudes**, one per bit string: 2 qubits have 4, 50 qubits about 10¹⁵ (around 18 PB as `double` pairs), which is why classical simulation stops at a few dozen qubits

## Gates Are Small Matrices
- A gate multiplies the amplitude vector by a small matrix; a **state-vector simulator** in plain Java is two `double[]` arrays (real and imaginary parts) updated pair by pair
- **H twice is the identity:** the two paths into |1⟩ carry +½ and −½ and **cancel**; that cancellation is **interference**
| Gate | Matrix | Effect |
|---|---|---|
| X (NOT) | [[0, 1], [1, 0]] | Swaps the two amplitudes: 0 becomes 1 |
| H (Hadamard) | (1/√2)·[[1, 1], [1, −1]] | 0 becomes an equal mix of 0 and 1 (amplitudes 1/√2): a fair coin |
| CNOT (2 qubits) | 4×4 | Flips the second qubit when the first is 1 |

## Entanglement and Interference
- **H then CNOT** on |00⟩ gives the **Bell pair** (|00⟩ + |11⟩)/√2: you measure 00 or 11, each half the time, never 01 or 10
- The qubits are **entangled**: measuring the first tells you the second, though neither had a definite value before
- **Not "every answer at once":** a superposition holds many values, but measuring returns only **one random outcome**
- Quantum speed-ups come from **interference**: an algorithm arranges for wrong answers' amplitudes to cancel and the right ones to grow, which works only for problems with special structure

# Shor's Algorithm
## Shor: Factoring by Period Finding
- Factoring N reduces to finding the **period r** of aˣ mod N (the smallest r > 0 with aʳ = 1 mod N); classically that is as hard as factoring
- **Quantum part:** put every x in superposition, compute aˣ mod N alongside, then a **quantum Fourier transform** (QFT) makes the amplitudes interfere so that only outcomes matching the period survive
- **N = 15, a = 7:** with 16 values of x, the QFT gives y = 0, 4, 8 or 12 (25% each), the multiples of 16/r; y = 4 or 12 gives r = 16/gcd(y, 16) = 4, while y = 0 and y = 8 (which gives 2, and 7² ≠ 1 mod 15) mean "run again"
- Real runs use a register of about 2·log₂ N qubits and a continued-fraction step to read r; the work grows only polynomially in the key size, so bigger RSA keys (Lecture 12) or curves (Lecture 14) don't buy safety
| x | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 |
|---|---|---|---|---|---|---|---|---|
| 7ˣ mod 15 | 1 | 7 | 4 | 13 | 1 | 7 | 4 | 13 |

## The Classical gcd Step
- With r even, compute h = a^(r/2) mod N; then **gcd(h − 1, N)** and **gcd(h + 1, N)** are factors
- **N = 15, a = 7, r = 4:** h = 7² = 49 = 4 mod 15; gcd(3, 15) = 3 and gcd(5, 15) = 5, so 15 = 3 × 5
- **Retry with another a** if r is odd or h = −1 mod N: a = 14 has r = 2 and h = 14, giving only the trivial 1 and 15
- In Java it's plain `BigInteger`: `a.modPow(BigInteger.valueOf(r / 2), n)`, then `h.subtract(BigInteger.ONE).gcd(n)` and `h.add(BigInteger.ONE).gcd(n)`

# Grover's Algorithm
## Grover: Amplitude Amplification
- Searches N items with no structure: start with all amplitudes equal (1/√N each)
- **One round:** the **oracle** flips the sign of the right answer's amplitude; the **diffusion** step reflects every amplitude about the mean, so the marked one grows
- After about **(π/4)·√N rounds**, measuring finds the answer with high probability: N = 8 takes 2 rounds (about 94.5%); more rounds overshoot and the probability falls again
- For an n-bit key, √N = 2^(n/2), so Grover **halves the key bits**: AES-128 to about 64, AES-256 to about 128
- Rounds are **sequential**, and splitting the search over k machines gives only a √k speed-up (a million machines, only 1000× faster), so AES-256 stays far out of reach

# Reality Check
## Physical vs Logical Qubits
- Physical qubits are **noisy**: every gate and every moment of waiting adds a small chance of error
- **Error correction** combines many physical qubits (often hundreds or more) into one reliable **logical qubit**
- Shor on RSA-2048 needs on the order of a thousand or more logical qubits and billions of gate operations
- Published estimates keep falling, while today's machines are still far smaller and noisier; demonstrations of Shor have factored only toy numbers such as 15 and 21
| Estimate for RSA-2048 (approximate) | Noisy physical qubits | Running time |
|---|---|---|
| Gidney & Ekerå (2019) | about 20 million | about 8 hours |
| Gidney (2025) | under 1 million | under a week |

## Where You'll Meet It
- **Reading "quantum breaks RSA" headlines:** ask whether the count is physical or logical qubits, what the error rates are, and what was actually factored
- **Planning migration timelines:** compare how long your data must stay secret, plus how long replacing RSA, DH and ECC (Lectures 11–15) takes, with resource estimates that keep falling
- **Choosing key sizes:** Grover is why long-lived data gets AES-256 and SHA-256 or better, not a new symmetric algorithm
- **Reviewing vendor claims:** "quantum-safe" must mean new algorithms built on problems Shor doesn't solve, not bigger RSA or curve keys
