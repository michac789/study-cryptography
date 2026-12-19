<!-- Lecture 17: Tokens, Identity & Passkeys -->

# JOSE and PASETO
## JWS and JWE
- **JWS** (RFC 7515) is the signed form behind the JWT of Lecture 11: `base64url(header).base64url(payload).base64url(signature)`, signed over the first two parts **exactly as received**. Its pitfalls (`alg: none`, RS/HS confusion, claims before verify) are in Lecture 11
- **JWE** (RFC 7516) encrypts the claims: five parts, `header.encryptedKey.iv.ciphertext.tag`. It's hybrid encryption (Lecture 10): a random content key is **wrapped** for the recipient (`alg`, e.g. `RSA-OAEP-256`, `ECDH-ES`), then encrypts the claims with an **AEAD** (`enc`, e.g. `A256GCM`, Lecture 7) with the header as associated data
- **Allowlist** `alg` (and for JWE `enc`) in config; reject everything else, whatever the header says
- **ES256 gotcha:** JOSE sends the ECDSA signature as raw **r ‖ s** (64 bytes). Java's `SHA256withECDSA` wants DER (about 70–72 bytes) and throws on raw input; verify with `Signature.getInstance("SHA256withECDSAinP1363Format")`
| | JWS | JWE |
|---|---|---|
| Parts | 3 | 5 |
| Gives | Integrity, authenticity | Confidentiality + integrity |
| Payload readable by holder | Yes | No |
| Key for the receiver | Issuer's public key (or a shared HMAC key) | Recipient's private key (or a shared key) |

## kid, JWKS and Key Rotation
- An issuer publishes its public keys as a **JWKS** (RFC 7517), `{"keys":[…]}`, each key a JWK with a **`kid`** (key ID); OpenID Connect providers announce its URL (`jwks_uri`) in their discovery document
- The token's `kid` only **selects** a key from the JWKS you trust; never use a key or a key URL the token carries (`jwk`, `jku`, `x5u` headers)
- Cache the JWKS; on an unknown `kid`, refetch (rate-limited) rather than fail forever or fetch on every request
- **Rotation:** publish the new key, then start signing with it, and remove the old key only after the longest-lived token it signed has expired

## PASETO
- An alternative to JOSE with **no `alg` header**: the prefix names a version and a purpose, and each pair fixes exactly one suite, so there is nothing to negotiate or forge
- **`local`** = symmetric authenticated encryption; **`public`** = signed, readable payload
- Token shape: `v4.public.<payload+signature>[.footer]`; a verifier set up for `v4.public` rejects every other prefix
| Prefix | Purpose | Suite |
|---|---|---|
| `v4.public` | Signed | Ed25519 |
| `v4.local` | Encrypted | XChaCha20 + keyed BLAKE2b MAC |
| `v3.public` | Signed | ECDSA P-384 |
| `v3.local` | Encrypted | AES-256-CTR + HMAC-SHA384 |

# OAuth 2 and OpenID Connect
## What's Signed in OAuth 2 and OIDC
- **OAuth 2** (RFC 6749) delegates access: the browser goes to the identity provider, the user signs in there, the provider redirects back with a short-lived **code**, and the app trades the code for tokens at the token endpoint
- The **access token** is for the API; it may be opaque (the API asks the provider about it) or a signed JWT
- **OpenID Connect** adds the **ID token**: a JWS from the provider, for the app, saying who signed in. Verify it like any JWS (Lecture 11), then check `iss`, `aud` (your client ID), `exp` and `nonce`
- Tokens travel in TLS (Lecture 13); a signature proves who issued a token, not who is presenting it

## PKCE, state and nonce
- **PKCE** (RFC 7636): the app makes a random **code_verifier** (43–128 characters), sends **code_challenge = base64url(SHA-256(verifier))** with method **`S256`**, and reveals the verifier at the token step. A stolen code alone is useless
- In Java: `Base64.getUrlEncoder().withoutPadding().encodeToString(MessageDigest.getInstance("SHA-256").digest(verifier.getBytes(US_ASCII)))`; the RFC 7636 test vector `dBjftJeZ4CVP-…` gives `E9Melhoa2Ow…stw-cM`
- Avoid the `plain` method: the challenge would equal the verifier. The OAuth security best practice (RFC 9700) recommends PKCE for every client, not just mobile apps
| Value | Where it goes | Stops |
|---|---|---|
| `code_verifier` / `code_challenge` | Hash on the authorize request, verifier on the token request | A stolen or injected authorization code |
| `state` | Out on the redirect, back on the callback, matched to the session | Cross-site request forgery on the callback |
| `nonce` | Into the signed ID token | Replay or injection of an old ID token |

## Bearer vs Sender-Constrained Tokens
- A **bearer** token (RFC 6750) works for whoever holds it: one leak to a log, proxy or browser extension and it's usable until `exp`. Short lifetimes limit the damage
- A **sender-constrained** token is bound to a key the client holds, so the token alone isn't enough
- **DPoP** (RFC 9449): per request, the client signs a small proof JWT (`htm` method, `htu` URL, `iat`, unique `jti`) with its private key; the token's `cnf.jkt` holds the SHA-256 thumbprint of that public key
- **mTLS-bound** (RFC 8705): the token's `cnf` holds the hash of the client's TLS certificate (`x5t#S256`), checked against the mutual-TLS connection (Lecture 13)
| | Bearer | DPoP | mTLS-bound |
|---|---|---|---|
| Proof of possession | None | Signed proof per request | TLS client certificate |
| Stolen token alone | Works | Fails | Fails |
| Needs | Nothing extra | Client key pair, proof checks | mTLS between client and API |

# Passkeys
## WebAuthn and Passkeys
- A **passkey** is a WebAuthn (W3C) / FIDO2 credential: a **key pair made for one site** (the RP ID, e.g. `example.com`). The private key stays in the authenticator; the site stores only the public key
- **Sign-in:** the server sends a random **challenge**; the browser builds `clientDataJSON` with the challenge and the **origin** it is really on; the authenticator signs `authenticatorData` (which holds a hash of the RP ID) plus a hash of `clientDataJSON`
- The server checks the challenge, the origin, the RP ID hash and flags, and the signature with the stored public key. WebAuthn's ES256 signatures are **DER**, unlike JOSE
- **Phishing-resistant:** the browser won't use an `example.com` key on `examp1e.com`, and a relayed signature names the wrong origin. Nothing is typed, so nothing can be stolen; a database leak exposes only public keys
- **Synced passkeys** copy the private key across a user's devices through a sync provider, which major platforms end-to-end encrypt. **Attestation** (one line): an optional signature from the authenticator maker's key saying which model made the key

## Session Cookies: Signed vs Encrypted
- **Signed** (HMAC, Lecture 4): the client can read the contents but can't change them; never put secrets in it
- **Encrypted** (AEAD, Lecture 7): the client can neither read nor change it
- **Random session ID** (Lecture 2) with the session kept on the server: nothing to read, and the server can revoke it at once
- Self-contained cookies and tokens can't be revoked before `exp` without a server-side list; set `HttpOnly`, `Secure` and `SameSite` either way
| Cookie holds | Client can read | Client can edit | Server can revoke |
|---|---|---|---|
| Signed claims | Yes | No | Not before expiry |
| Encrypted claims | No | No | Not before expiry |
| Random session ID | Only the ID | No | Yes |

## Where You'll Meet It
- **"Sign in with …" buttons:** OpenID Connect, authorization code flow, an ID token to verify
- **API gateways:** verify JWT access tokens against the issuer's JWKS by `kid`, with a pinned algorithm list
- **Mobile apps and single-page apps:** authorization code + PKCE (S256), with `state` and `nonce`
- **High-value APIs** (banking, admin): DPoP or mTLS-bound tokens instead of bearer tokens
- **Your own login page:** adding passkeys with a WebAuthn library; **code review:** `SHA256withECDSA` on JOSE signatures, keys fetched from `jku`, PKCE with `plain`, secrets in signed cookies
