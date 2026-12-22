<!-- Lecture 11: Key Exchange -->
# Key Distribution
## Why Shared Keys Are Hard
- AES-GCM (Lecture 9) and HMAC (Lecture 5) both assume the two sides **already share a secret key**; they say nothing about how it got there
- Meeting in person or using a courier doesn't scale: **n people need n(n−1)/2 pairwise keys** (1,000 people: 1000 × 999 / 2 = 499,500 keys)
- On a network, a passive attacker (Lecture 2) reads every message, so the key can't simply be sent
- **Key exchange** solves it: two parties who have never met agree on a shared secret **in public**, and an eavesdropper can't compute it
- **Symmetric crypto** (Part 2): both sides share the **same secret key**. **Asymmetric (public-key) crypto**, this part: each party has a **key pair**, a **public key** anyone may know and a **private key** only it holds

# Modular Arithmetic
## Clock Arithmetic
- **x mod n** is the remainder after dividing x by n: the numbers wrap around like a clock with n positions, 0 to n − 1 (Lecture 5's Poly1305 toy worked mod 13)
- On a 12-hour clock, 5 hours after 9 o'clock is 2 o'clock: 9 + 5 = 14, and **14 mod 12 = 2**
- **a ≡ b (mod n)**, "a is congruent to b", means a and b leave the **same remainder**: 14 ≡ 2 (mod 12), 25 ≡ 2 and 100 ≡ 8 (mod 23), since 100 = 4 × 23 + 8
- Adding and multiplying work the same way: compute, then keep the remainder. You may **reduce after every step**, so numbers never grow beyond about n²: 5 × 5 = 25 ≡ 2 (mod 23)
![Left, a 12-hour clock: starting at 9 and moving 5 hours lands on 2, so 14 ≡ 2 (mod 12). Right, a clock with 23 positions: 25 is one full lap plus 2, so 25 ≡ 2 (mod 23), and 100 is four laps plus 8, so 100 ≡ 8](diagrams/clock.svg)

## Fast Powers: Square-and-Multiply
- Key exchange needs powers such as **5^6 mod 23**; with real **2048-bit** exponents, multiplying by 5 once per step would take about 2^2048 steps and never finish
- **Square:** 5^1 = 5, then square each result to get 5^2, 5^4, 5^8, …, reducing mod 23 every time (each squaring **doubles** the exponent)
- **Multiply:** write the exponent as a sum of those powers of two (its binary digits) and multiply the matching squares: 6 = 4 + 2, so **5^6 = 5^4 × 5^2 = 4 × 2 = 8**
- 15 = 8 + 4 + 2 + 1, so 5^15 = 16 × 4 × 2 × 5: 16 × 4 = 64 ≡ 18, 18 × 2 = 36 ≡ 13, 13 × 5 = 65 ≡ **19**
- A 2048-bit exponent takes about 2048 squarings and at most 2048 multiplies: **a few thousand steps**. Java's `BigInteger.modPow(e, p)` does this for you
| Power | How | Value mod 23 |
|---|---|---|
| 5^1 | | 5 |
| 5^2 | 5 × 5 = 25 | 2 |
| 5^4 | 2 × 2 | 4 |
| 5^8 | 4 × 4 | 16 |
![Square-and-multiply for 5^6 and 5^15 mod 23: the squares 5, 2, 4, 16 are 5 to the 1, 2, 4 and 8; 6 = 4 + 2 picks 4 and 2, giving 8; 15 = 8 + 4 + 2 + 1 picks all four, giving 16 × 4 × 2 × 5 ≡ 19](diagrams/square-multiply.svg)

## Generators and the Discrete Log
- The powers of 5 mod 23 visit **every value from 1 to 22**, in a scrambled order, then repeat: 5 is a **generator** mod 23
- Not every number is one: the powers of 2 mod 23 visit only **11** of the 22 values (2, 4, 8, 16, 9, 18, 13, 3, 6, 12, 1)
- **Why p is prime:** mod a prime there is always a generator. Mod 15 there is none: every cycle has at most 4 values (2, 4, 8, 1, 2, …), so there are far fewer secrets to try
- **The discrete logarithm problem:** given g, p and g^x mod p, find x. Forward is fast (square-and-multiply); backward has no known fast method for a large, well-chosen p
- Real groups are standard, vetted primes of **2048 or 3072 bits**, e.g. RFC 7919's `ffdhe2048` and `ffdhe3072`; never make up your own
| x | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 5^x mod 23 | 5 | 2 | 10 | 4 | 20 | **8** | 17 | 16 | 11 | 9 | 22 |
| 2^x mod 23 | 2 | 4 | 8 | 16 | 9 | 18 | 13 | 3 | 6 | 12 | **1** |

# Diffie–Hellman
## Diffie–Hellman Step by Step
- Published by Diffie and Hellman in 1976; the picture is **mixing paint**: a public colour + a secret colour, swap the mixtures, add your own secret again, and both get the same final colour
- Public values: a large prime **p** and a generator **g**; each side picks a random secret exponent (from `SecureRandom`, Lecture 2) and sends **g^secret mod p**
- Both compute the same value because **(g^a)^b = (g^b)^a = g^(ab) mod p**
| Step | Alice | Public (Eve sees) | Bob |
|---|---|---|---|
| Agree | | p = 23, g = 5 | |
| Pick a secret | a = 6 | | b = 15 |
| Send | A = 5^6 mod 23 = **8** | A = 8, B = 19 | B = 5^15 mod 23 = **19** |
| Combine | 19^6 mod 23 = **2** | | 8^15 mod 23 = **2** |
- The shared secret 2 = 5^90 mod 23 was never sent; to compute it, Eve needs a or b, a **discrete log** (trivial mod 23: a = 6 on the sixth try; infeasible for a 2048-bit p)
![Diffie–Hellman as paint and as numbers: Alice mixes the common colour (g = 5) with her secret (a = 6) and sends the mixture A = 8; Bob mixes in his secret (b = 15) and sends B = 19; each adds their own secret to the other's mixture and both get the same final colour, the shared secret 2; Eve sees only the common colour and the two mixtures](diagrams/dh-exchange.svg)

## Man in the Middle
- Plain Diffie–Hellman proves nothing about **who** sent a public value: it beats a **passive** eavesdropper, not an **active** attacker
- **Mallory** picks her own secret m = 3 and sends M = 5^3 mod 23 = **10** both ways: Alice computes 10^6 ≡ **6** (and so does Mallory, 8^3 ≡ 6), Bob computes 10^15 ≡ **5** (Mallory: 19^3 ≡ 5). She decrypts, reads, re-encrypts and forwards everything
- Fix: **authenticate the exchange**. A public value alone proves nothing, since anyone can send one: the server must **prove it holds the private key for a public key the client already trusts**
- That trusted key comes from somewhere: SSH remembers each server's key on first connect (`known_hosts`) and warns if it changes; messengers let users compare **safety numbers**; on the web, a **trusted third party** vouches for the server's key
![Man in the middle with p = 23, g = 5: Alice sends A = 8 and Bob sends B = 19, but Mallory intercepts both and sends her own M = 10 to each; Alice and Mallory share the key 6, Mallory and Bob share the key 5, and Alice and Bob share nothing, so Mallory reads and relays every message](diagrams/mitm.svg)

# Elliptic Curves and X25519
## Elliptic Curves and Key Sizes
- **Elliptic-curve Diffie–Hellman (ECDH)** plays the same game with **points on a curve**: from a public point P, computing n × P is fast (a trick like square-and-multiply); recovering n from n × P is hard. For now, treat the curve as a black box
- **Why mod p needs big numbers:** ordinary numbers have extra structure (they split into small prime factors), and the best attacks on mod-p discrete logs exploit it, so p must be about **3072 bits** for 128-bit security
- **Why a curve needs only 256 bits:** a good curve has no such shortcut; the best known attack is a **generic search** costing about **√(group size)** steps, like the birthday bound (Lecture 3): about 2^128 for a 256-bit curve
- No need to understand the curve maths to use it: pick a **standard, well-reviewed curve** and a mainstream library
| Key exchange | Key size for about 128-bit security | Notes |
|---|---|---|
| Diffie–Hellman mod a prime (finite field) | about **3072 bits** | Big numbers, slower; 2048 bits is the usual minimum |
| ECDH on P-256 | 256 bits | NIST curve, widely supported |
| **X25519** | **256 bits (32-byte keys)** | Today's default; Curve25519, RFC 7748 |

## X25519 in Java
- **X25519** is Diffie–Hellman on **Curve25519** (RFC 7748): 32-byte private and public keys, fast, and designed to be **hard to implement wrongly**: constant-time code comes naturally, and any 32-byte string is safe to process
- **The one catch:** a few special **low-order** public keys make the shared secret all zeros; the JDK's `KeyAgreement` rejects them with `InvalidKeyException`, so don't catch and ignore it
- Java 21: `KeyPairGenerator.getInstance("X25519").generateKeyPair()`, send `getPublic().getEncoded()` (44 bytes: a 12-byte X.509 header + the 32-byte key), and rebuild the peer's key with `KeyFactory.getInstance("X25519").generatePublic(new X509EncodedKeySpec(bytes))`
- `KeyAgreement ka = KeyAgreement.getInstance("X25519"); ka.init(myPrivate); ka.doPhase(theirPublic, true); byte[] shared = ka.generateSecret();` gives 32 bytes, the same on both sides
- **Never use the raw shared secret as a key:** run it through **HKDF** (Lecture 10) with an `info` label per key (one per direction, e.g. "chat v1 c2s" and "chat v1 s2c"), then use AES-GCM

# Forward Secrecy
## Ephemeral Keys and Forward Secrecy
- A **static** key pair is reused for months or years; an **ephemeral** key pair is generated **fresh for one session** and deleted afterwards
- With a static key, an attacker who **records traffic today** and steals the key **later** decrypts every recorded session
- **Forward secrecy:** with ephemeral keys, a later leak of the long-term key reveals **no past session**; the long-term key is only used to **authenticate**
- TLS 1.3 dropped static key exchange: its certificate-based handshakes always use **ephemeral (EC)DH**
| | Static key exchange | Ephemeral key exchange |
|---|---|---|
| Key pair lifetime | Months or years | One session |
| Long-term key leaks later | **All recorded sessions** decrypted | Past sessions stay safe |
| Long-term key's job | Key exchange (and identity) | Authentication only |
| Forward secrecy | No | **Yes** |
![A timeline of five sessions. Top, one static key: an attacker records the sessions, the key leaks years later and every recorded session is decrypted. Bottom, a fresh key pair per session, deleted afterwards: when the long-term key leaks later, there is nothing left to decrypt the recordings with](diagrams/forward-secrecy.svg)

# In Practice
## In Practice
- **TLS handshakes:** browsers and servers typically send an X25519 `key_share` in TLS 1.3, fresh for each connection
- **SSH:** `curve25519-sha256` is a widely used key exchange; the `known_hosts` file is how SSH authenticates the server's key
- **VPNs:** WireGuard is built on Curve25519; IPsec/IKE also runs (EC)DH key exchanges
- **End-to-end encrypted messengers:** keep running fresh X25519 exchanges as you chat, so a key stolen later can't decrypt old recorded messages; safety numbers authenticate the other person
- **Code review:** look for a raw `generateSecret()` used directly as an AES key, key pairs saved and reused "for efficiency", home-made or small DH primes, and public keys accepted without any authentication
