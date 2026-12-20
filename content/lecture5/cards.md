<!-- Lecture 5: MACs -->
# Integrity Needs a Key
## What a MAC Is
- A **message authentication code** takes a **secret key** and a message and returns a short **tag**: `tag = MAC(key, message)`
- The sender sends **message + tag**; the receiver **recomputes** the tag with the same key and compares
- Without the key, an attacker can't produce a valid tag for **any** changed or new message (**unforgeable**)
- Gives **integrity** (it wasn't changed) and **authenticity** (it came from a key holder); it gives **no confidentiality**: the message travels in the clear
| Attached to the message | Can Mallory change the message and fix it up? |
|---|---|
| Nothing | Yes, nobody notices |
| A hash, `SHA-256(m)` | Yes: no key, so she **recomputes** the hash (Lecture 3) |
| A MAC tag, `MAC(k, m)` | **No**: a new tag needs the key |
![The sender computes a tag from the key and the message and sends both; the receiver recomputes the tag with the same key and accepts only if it equals the received tag](diagrams/mac-flow.svg)
## Why hash(key ‖ msg) Fails
- Gluing a secret onto a hash looks like a MAC, but **SHA-256(key ‖ msg)** is open to **length extension**: the digest is the chain's final state (Lecture 4)
- So Mallory can keep hashing from the tag and get a valid tag for **msg ‖ padding ‖ extra data** of her choice, without the key (the steps are in Lecture 4)
- **SHA-256(msg ‖ key)** stops length extension, but the key enters only **after** the message, so any **collision** of the hash becomes a forged tag (see "Why HMAC Holds Up" below)
- **Lesson:** don't invent MACs from a bare hash; use a construction designed and proven as a MAC
| Construction | Verdict |
|---|---|
| `SHA-256(key ‖ msg)` | **Broken**: length extension forges tags |
| `SHA-256(msg ‖ key)` | **Weak**: a collision for the hash becomes a forgery |
| `HMAC-SHA256(key, msg)` | **Secure**: the standard choice (RFC 2104) |

# HMAC
## How HMAC Works
- In plain words: hash the key and the message, then hash the key **again** together with that result. Two nested hashes (RFC 2104): **HMAC(K, m) = H( (K ⊕ opad) ‖ H( (K ⊕ ipad) ‖ m ) )**
- **ipad** = the byte `0x36` repeated 64 times, **opad** = `0x5c` repeated; they differ in **4 of every 8 bits**, so they turn one key into two very different **inner** and **outer** keys
- **Why length extension fails:** the inner digest is **never sent**, and extending the tag only gives SHA-256(K ⊕ opad ‖ inner ‖ padding ‖ extra), which is **not the HMAC of any message**: a real outer hash always covers exactly 96 bytes, and a new inner digest needs the key
- Works with any good hash: **HMAC-SHA256** (32-byte tag) is the default; use a **random key** of at least 32 bytes from `SecureRandom` (Lecture 2) or `KeyGenerator`, not a password
| Step | SHA-256 input | Output |
|---|---|---|
| 1. Fit the key | Shorter than 64 bytes: pad with zero bytes. Longer: SHA-256 it first (32 bytes), then pad | K: exactly **64 bytes** = one SHA-256 block (Lecture 4) |
| 2. Inner hash | (K ⊕ ipad) ‖ message | a **32-byte** inner digest (never sent) |
| 3. Outer hash | (K ⊕ opad) ‖ inner digest = 64 + 32 = **96 bytes** (2 blocks) | the **32-byte tag** |
![HMAC in three steps: the key is padded to one 64-byte block; the inner SHA-256 hashes K XOR ipad then the message into a 32-byte inner digest; the outer SHA-256 hashes K XOR opad then the inner digest, 96 bytes, into the 32-byte tag](diagrams/hmac-nested.svg)
## Why HMAC Holds Up: Offline vs Online
- **Offline** work happens on the forger's own computers: unseen, limited only by her budget. **Online** work has to go **through the receiver** (or the server that makes tags), which can see it, slow it and lock it out
- Without the key she has only **three options** (table): **recover the key** (offline, but 2^256 tries for a 32-byte key), **guess a tag** (online, 1 in 2^t per try) or **wait for an internal collision** (online, about 2^128 tags made by the server)
- **Truncation is allowed** because guessing is online: keep the **leftmost** bytes. HMAC-SHA256 cut to **16 bytes** gives 1 in 2^128 per guess, e.g. IPsec's HMAC-SHA-256-128 (RFC 4868); a 6-digit TOTP code is 1 in a million, so servers **lock out** after a few tries. The receiver must **compare all t bytes in constant time** and **reject tags of the wrong length**
- **Contrast SHA-256(msg ‖ key):** the key enters last, so Mallory searches **offline**, with no key, for two colliding messages (same length, whole 64-byte blocks), gets **one** tagged, and the tag fits the other
- **HMAC** hashes **K ⊕ ipad first**, so every internal state depends on the key and nothing can be searched offline. That's why **HMAC-MD5** has no practical forgery even though MD5 collisions take seconds (it's still deprecated: use HMAC-SHA256)
| A forger's option | Cost | Where she works |
|---|---|---|
| Recover the key | 2^keybits tries (2^256 for a 32-byte key) | **Offline**: one known message and tag let her test each key guess |
| Guess a tag | 1 in 2^t per try (2^128 for 16 bytes, 10^6 for 6 digits) | **Online**: every guess goes to the receiver |
| Wait for an internal collision | About 2^128 messages the server must tag (birthday bound on the 256-bit state, Lecture 3) | **Online**: needs the server's tags |
![Left, SHA-256(msg ‖ key): two colliding messages found offline reach the same state, adding the key keeps them equal, so one tag fits both. Right, HMAC: K XOR ipad comes first, every state depends on K, so nothing can be searched offline and a collision needs about 2^128 server-made tags](diagrams/offline-online.svg)
## HMAC in Java
- `Mac mac = Mac.getInstance("HmacSHA256"); mac.init(new SecretKeySpec(keyBytes, "HmacSHA256")); byte[] tag = mac.doFinal(body);`
- Or `KeyGenerator.getInstance("HmacSHA256").generateKey()` for a fresh 256-bit key
- A `Mac` is **stateful and not thread-safe**: create one per use or per thread, never a shared static one
- MAC the **exact bytes** you send or receive (the raw request body), not a re-serialised copy: JSON key order or whitespace changes break the tag
- A tag never expires: to stop **replays**, put a timestamp or unique ID **inside** the MACed data and reject old or repeated ones

# Verifying Safely
## Constant-Time Comparison
- `Arrays.equals` and `String.equals` **return at the first differing byte**, so a wrong tag is rejected slightly faster the earlier it differs
- Mallory measures that **timing**, fixes the first byte, then the second, …: at most **256 guesses per byte**
- 32-byte tag: about **32 × 256 = 8,192** guesses (each timed many times to average out noise) instead of **2^256**
- Fix: **`MessageDigest.isEqual(expected, received)`**, which takes the same time wherever the bytes differ
- Decode the received hex or Base64 to bytes **first** (reject bad input), then compare the raw bytes
| Check | Time depends on the content? | Use it for tags? |
|---|---|---|
| `Arrays.equals(a, b)` | Yes, stops at the first difference | **No** |
| `hexA.equals(hexB)` | Yes, the same early exit | **No** |
| `MessageDigest.isEqual(a, b)` | No, constant time | **Yes** |
![Early exit: guesses with more correct leading bytes take longer to reject. Constant time: every guess takes the same time](diagrams/timing-compare.svg)

# Other MACs, and Their Limits
## Poly1305: A One-Time MAC
- A very fast MAC (designed by Daniel Bernstein, specified in RFC 8439) with a **16-byte** tag; its 32-byte key splits into **r** (16 bytes, a few bits forced to 0) and **s** (16 bytes)
- **How:** cut the message into **16-byte chunks**; each chunk, read as a number with a `0x01` byte added, is a coefficient cᵢ. The tag is **(c₁·rⁿ + c₂·rⁿ⁻¹ + … + cₙ·r) mod 2^130 − 5**, plus s, keeping the low 16 bytes: a polynomial whose coefficients are the chunks, **computed at the secret number r**
- **One-time key:** two tags under the same r and s give two equations; subtracting them cancels s and leaves an equation an attacker solves for r, then s, and then **forges any tag**
- **Toy, mod 13** with tag = c·r + s: tags 9 for c = 2 and 5 for c = 5 give 3r ≡ −4 ≡ 9, so **r = 3, s = 3**, and the forged tag for c = 4 is 15 mod 13 = **2**
- So protocols derive a **fresh Poly1305 key for every message** from a master key (TLS does this); JDK 21 has no standalone Poly1305 `Mac`, but Bouncy Castle has `org.bouncycastle.crypto.macs.Poly1305`
| | HMAC-SHA256 | Poly1305 |
|---|---|---|
| Built from | A hash, nested twice | Arithmetic mod 2^130 − 5 |
| Key | Long-term, reusable | **One message only** |
| Tag | 32 bytes | 16 bytes |
| In JDK 21 | `Mac.getInstance("HmacSHA256")` | Inside protocols / Bouncy Castle |
![Poly1305: the message is cut into 16-byte chunks c1, c2, c3; starting from h = 0, each chunk is added and the sum multiplied by r, modulo 2^130 − 5; then s is added and the low 16 bytes are the tag. Toy mod 13 with the same key as the key-reuse example (r = 3, s = 3): one-chunk messages 2 and 5 give tags 9 and 5, and the two-chunk message 2, 5 gives tag 10](diagrams/poly1305.svg)
## MAC vs Signature
- Both sides hold the **same key**, so the receiver could have made any tag itself
- So a MAC proves the sender to the **receiver**, but not to a **third party**: **no non-repudiation** (Lecture 2)
- Every verifier holds the secret, so every verifier **can also forge**, and each pair of parties needs its own key shared in advance
- The way out needs **no shared secret**: a key pair where only the sender can sign and anyone can check
| Question | Answer for a MAC |
|---|---|
| Who can make a valid tag? | Everyone who can verify it |
| Can it convince a third party? | **No**: either key holder could have made it |
| Keys needed | One shared secret per pair of parties, agreed in advance |
## Where You'll Meet It
- **Webhook signatures:** GitHub sends `X-Hub-Signature-256: sha256=<hex HMAC-SHA256 of the raw body>`; Stripe MACs `timestamp.body` so stale deliveries can be rejected
- **Signed cookies and sessions:** `value.tag`, so users can read the value but not change it (still **not** encrypted)
- **API request signing:** **AWS Signature Version 4** derives a signing key through a chain of HMAC-SHA256 steps (date, region, service) and MACs a canonical form of each request
- **One-time codes:** authenticator-app codes (HOTP/TOTP) are an HMAC of a counter or the current time step, cut down to 6 digits
- **Code review:** look for `sha256(secret + data)`, `Arrays.equals` or `String.equals` on tags, and MACs over re-serialised data
