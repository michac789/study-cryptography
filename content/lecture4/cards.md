<!-- Lecture 4: MACs: Proving a Message Wasn't Changed -->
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
| A MAC tag, `HMAC(k, m)` | **No**: a new tag needs the key |
## Why hash(key ‖ msg) Fails
- Gluing a secret onto a hash looks like a MAC, but **SHA-256(key ‖ msg)** is open to **length extension**: the digest is the hash's final internal state (Lecture 3)
- From the tag and the message length, Mallory computes a valid tag for **msg ‖ padding ‖ `&amount=1000000`** without ever seeing the key
- **Lesson:** don't invent MACs from a bare hash; use a construction designed and proven as a MAC
| Construction | Verdict |
|---|---|
| `SHA-256(key ‖ msg)` | **Broken**: length extension forges tags |
| `SHA-256(msg ‖ key)` | **Weak**: a collision for the hash becomes a forgery |
| `HMAC-SHA256(key, msg)` | **Secure**: the standard choice (RFC 2104) |

# HMAC
## How HMAC Works
- Two nested hashes (RFC 2104): **HMAC(K, m) = H( (K ⊕ opad) ‖ H( (K ⊕ ipad) ‖ m ) )**
- **ipad** = byte `0x36` repeated, **opad** = byte `0x5c` repeated, one hash block long (64 bytes for SHA-256); a key longer than a block is hashed first
- The outer hash re-mixes the key over the inner digest, so extending the inner hash gets Mallory nothing: the **outer** step needs the key again
- Works with any good hash: **HMAC-SHA256** (32-byte tag) is the default; HMAC-SHA512 and HMAC-SHA3-256 are fine too
- Use a **random key** of at least 32 bytes from `SecureRandom` or `KeyGenerator` (Lecture 2), not a password or a guessable string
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

# Other MACs, and Their Limits
## Poly1305: A One-Time MAC
- A very fast MAC (designed by Daniel Bernstein, specified in RFC 8439): it evaluates the message as a polynomial **modulo 2^130 − 5** and outputs a **16-byte** tag
- Its 32-byte key is **one-time**: two messages tagged with the same key let an attacker solve for the key and forge
- So protocols derive a **fresh Poly1305 key for every message** from a master key (TLS does this)
- Not a standalone `Mac` in JDK 21; Bouncy Castle has `org.bouncycastle.crypto.macs.Poly1305`
| | HMAC-SHA256 | Poly1305 |
|---|---|---|
| Built from | A hash, nested twice | Arithmetic mod 2^130 − 5 |
| Key | Long-term, reusable | **One message only** |
| Tag | 32 bytes | 16 bytes |
| In JDK 21 | `Mac.getInstance("HmacSHA256")` | Inside protocols / Bouncy Castle |
## MAC vs Signature
- Both sides hold the **same key**, so the receiver could have made any tag itself
- So a MAC proves the sender to the **receiver**, but not to a **third party**: **no non-repudiation** (Lecture 2)
- Every verifier holds the secret, so every verifier **can also forge**, and each pair of parties needs its own key shared in advance
- The next step needs **no shared key**: sign with a **private** key, and anyone verifies with the **public** key
| | MAC | Digital signature |
|---|---|---|
| Keys | One shared secret | Private key signs, public key verifies |
| Who can create a tag | Everyone who can verify | Only the private-key holder |
| Non-repudiation | No | Yes |
| Speed | Very fast | Much slower |
## Where You'll Meet It
- **Webhook signatures:** GitHub sends `X-Hub-Signature-256: sha256=<hex HMAC-SHA256 of the raw body>`; Stripe MACs `timestamp.body` so stale deliveries can be rejected
- **Signed cookies and sessions:** `value.tag`, so users can read the value but not change it (still **not** encrypted)
- **API request signing:** **AWS Signature Version 4** derives a signing key through a chain of HMAC-SHA256 steps (date, region, service) and MACs a canonical form of each request
- **One-time codes:** authenticator-app codes (HOTP/TOTP) are an HMAC of a counter or the current time step, cut down to 6 digits
- **Code review:** look for `sha256(secret + data)`, `Arrays.equals` or `String.equals` on tags, and MACs over re-serialised data
