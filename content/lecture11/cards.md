<!-- Lecture 11: Public-Key Crypto I: Key Exchange -->
# The Key-Distribution Problem
## Why Shared Keys Are Hard
- AES-GCM (Lecture 9) and HMAC (Lecture 5) both assume the two sides **already share a secret key**; they say nothing about how it got there
- Meeting in person or using a courier doesn't scale: **n people need n(n−1)/2 pairwise keys** (1,000 people: 499,500 keys)
- On a network, a passive attacker (Lecture 2) reads every message, so the key can't simply be sent
- **Key exchange** solves it: two parties who have never met agree on a shared secret **in public**, and an eavesdropper can't compute it
- Each party has a **key pair**: a **private key** it never shares, and a **public key** it can send to anyone

# Diffie–Hellman
## Diffie–Hellman Step by Step
- Published by Diffie and Hellman in 1976; the picture is **mixing paint**: a public colour + a secret colour, swap the mixtures, add your own secret again, and both get the same final colour
- Public values: a large prime **p** and a generator **g**; each side picks a random secret exponent and sends **g^secret mod p**
- Both compute the same value because **(g^a)^b = (g^b)^a = g^(ab) mod p**
| Step | Alice | Public (Eve sees) | Bob |
|---|---|---|---|
| Agree | | p = 23, g = 5 | |
| Pick a secret | a = 6 | | b = 15 |
| Send | A = 5^6 mod 23 = **8** | A = 8, B = 19 | B = 5^15 mod 23 = **19** |
| Combine | 19^6 mod 23 = **2** | | 8^15 mod 23 = **2** |
- The shared secret 2 = 5^90 mod 23 was never sent; Eve only saw 23, 5, 8 and 19

## The Discrete Logarithm
- To find the secret, Eve must solve **g^a mod p = A for a**: the **discrete logarithm problem**
- Powers of g mod p jump around with no visible pattern (5^x mod 23: 5, 2, 10, 4, 20, **8**, 17, …), so the only general approach is a search or a cleverer, still-huge computation
- With p = 23 that's at most 22 tries; with a **2048-bit or larger** prime no known method finds the exponent in practical time
- The pattern behind all public-key crypto: the **forward** direction is fast (g^a mod p), the **backward** direction is infeasible
- Real parameters are standard, vetted groups; secrets come from `SecureRandom` (Lecture 2) and are used once

## Man in the Middle
- Plain Diffie–Hellman proves nothing about **who** sent a public value: it beats a **passive** eavesdropper, not an **active** attacker
- **Mallory** swaps in her own public value both ways: Alice shares one key with her, Bob another, and she decrypts, reads, re-encrypts and forwards everything
- Fix: **authenticate the exchange**, so each side checks that the public value really came from the other
- SSH remembers each server's key on first connect (`known_hosts`) and warns if it changes; messengers let users compare **safety numbers**; on the web, a **trusted third party** vouches for the server's key
- An "encrypted" channel with an unauthenticated key exchange can still be fully read by whoever sits in the middle

# Elliptic Curves and X25519
## Elliptic Curves and Key Sizes
- **Elliptic-curve Diffie–Hellman (ECDH)** plays the same game with **points on a curve**: adding a point to itself n times is fast; recovering n from the result is hard
- The best known attacks on good curves are much slower than on mod-p groups, so **keys are far smaller** and the maths is faster
- No need to understand the curve maths: pick a **standard, well-reviewed curve** and a mainstream library
| Key exchange | Key size for about 128-bit security | Notes |
|---|---|---|
| Diffie–Hellman mod a prime (finite field) | about **3072 bits** | Big numbers, slower; 2048 bits is the usual minimum |
| ECDH on P-256 | 256 bits | NIST curve, widely supported |
| **X25519** | **256 bits (32-byte keys)** | Today's default; Curve25519, RFC 7748 |

## X25519 in Java
- **X25519** is Diffie–Hellman on **Curve25519** (RFC 7748): 32-byte private and public keys, fast, and designed to be **hard to implement wrongly** (natural constant-time code; any 32-byte string works as a public key)
- Java 21: `KeyPairGenerator.getInstance("X25519").generateKeyPair()`, then send `getPublic().getEncoded()` (44 bytes: an X.509 header + the 32-byte key)
- Rebuild the peer's key with `KeyFactory.getInstance("X25519").generatePublic(new X509EncodedKeySpec(bytes))`
- `KeyAgreement ka = KeyAgreement.getInstance("X25519"); ka.init(myPrivate); ka.doPhase(theirPublic, true); byte[] shared = ka.generateSecret();` gives 32 bytes, the same on both sides; the JDK rejects small-order (degenerate) public keys with `InvalidKeyException`
- **Never use the raw shared secret as a key:** run it through **HKDF** (Lecture 10) with an `info` label per key ("enc", "mac", one per direction), then use AES-GCM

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

## Where You'll Meet It
- **TLS handshakes:** browsers and servers typically send an X25519 `key_share` in TLS 1.3, fresh for each connection
- **SSH:** `curve25519-sha256` is a widely used key exchange; the `known_hosts` file is how SSH authenticates the server's key
- **VPNs:** WireGuard is built on Curve25519; IPsec/IKE also runs (EC)DH key exchanges
- **End-to-end encrypted messengers:** keep running fresh X25519 exchanges as you chat, so a key stolen later can't decrypt old recorded messages; safety numbers authenticate the other person
- **Code review:** look for a raw `generateSecret()` used directly as an AES key, key pairs saved and reused "for efficiency", and public keys accepted without any authentication
