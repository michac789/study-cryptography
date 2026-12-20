<!-- Lecture 15: Certificates, PKI & TLS -->
# Certificates
## X.509 Certificates
- Key exchange needs authentication (Lecture 11), and a signature only proves who holds a private key (Lecture 13); a **certificate** is a signed statement: "this **public key** belongs to **this name**"
- The **issuer** (a CA) signs every field; change one byte and the signature check fails
- Clients match the host name against the **SAN** list, not the subject's CN; a wildcard `*.example.com` covers `api.example.com`, but not `example.com` or `a.b.example.com`
- A certificate is **public**: it holds no secret; the matching **private key** stays on the server
| Field | Holds | Example |
|---|---|---|
| Subject | The owner | `CN=api.example.com` |
| Subject Alternative Names (SAN) | Every name it's valid for | `DNS: api.example.com, www.example.com` |
| Public key | The owner's key | EC P-256, RSA 2048+, Ed25519 |
| Issuer | Who vouches for it | `CN=Demo Intermediate CA` |
| Validity | Not before / not after | a window of weeks or months |
| Extensions | Limits on its use | `CA: false`, key usage, `serverAuth` / `clientAuth` |
| Signature | The issuer's signature over all of the above | ECDSA-SHA256, RSA-PSS |

## Chains, Roots and CAs
- The client holds a **trust store** of root certificates (from the OS, the browser, or the JDK's `cacerts`); roots are **self-signed** and kept offline
- **Root → intermediate → leaf**: each certificate is signed by the next one up; the server sends its **leaf + intermediates** (the root is already on the client)
- **Path validation:** every signature up to a trusted root, every date window, `CA: true` on each issuer (a leaf can't sign other certificates), key usage, and the **host name** in the leaf's SAN; one bad link and the handshake fails
- A public CA issues only after **domain validation** (a token served over HTTP or a DNS record); **ACME** (as used by Let's Encrypt) automates issuing and renewal
- The weak point: **any** trusted CA can issue for **any** name, so one careless or compromised CA can mint a valid certificate for your domain

# Keeping Trust Honest
## Revocation, Short Lifetimes and Certificate Transparency
- A leaked private key means the certificate must die **before** its not-after date: **revocation**
- Many clients **soft-fail** (carry on if no revocation answer arrives), so **short lifetimes** with automated renewal do much of the work
- **Certificate Transparency** (CT): CAs submit every certificate to public **append-only logs** (Merkle trees of hashes, Lecture 3); major browsers reject certificates without proof of logging
- CT doesn't block a mis-issued certificate; it makes it **visible**: domain owners **monitor** the logs for certificates they never requested
| Mechanism | How it works | Weakness |
|---|---|---|
| **CRL** | The CA publishes a signed list of revoked serial numbers | Lists grow large; clients download them rarely |
| **OCSP** | The client asks the CA about one certificate | Extra round trip; tells the CA which sites you visit; often soft-fails |
| **OCSP stapling** | The server attaches a fresh, CA-signed OCSP answer to the handshake | Only helps if the server staples |
| **Short lifetimes** | A leaked key is only useful until the certificate expires | Needs reliable automated renewal |
| **CT logs** | Every issued certificate is public | Detects, doesn't prevent |

# TLS 1.3
## The TLS 1.3 Handshake
- **One round trip** (RFC 8446), built from earlier lectures: ephemeral key exchange (Lecture 11), HKDF (Lecture 10), signatures (Lecture 13), HMAC (Lecture 5), AEAD (Lecture 9)
- Everything after ServerHello is **encrypted**, including the certificate; the server name in ClientHello is still visible
- **CertificateVerify** binds the certificate to **this** handshake: a man in the middle who swaps a key share can't produce a valid signature without the server's private key
- TLS 1.3 removed RSA key transport and static DH (so **every** full handshake uses a fresh (EC)DHE key share and has forward secrecy; a resumption using only a pre-shared key adds none), CBC and RC4; only AEAD suites remain, and the three in common use (and in the JDK) are `TLS_AES_128_GCM_SHA256`, `TLS_AES_256_GCM_SHA384` and `TLS_CHACHA20_POLY1305_SHA256` (RFC 8446 also defines two rarely used AES-CCM suites)
| Step | Message | What it does |
|---|---|---|
| 1 | ClientHello | Random value, cipher suites, server name, **key share** (an ephemeral X25519 public key) |
| 2 | ServerHello | The server's key share; both sides compute the shared secret and derive handshake keys with HKDF |
| 3 | Certificate | The server's chain; the client validates it (chain, dates, SAN) |
| 4 | CertificateVerify | A signature with the certificate's private key over a hash of the handshake so far |
| 5 | Finished (both sides) | An HMAC over the transcript: proves nothing was altered |
| 6 | Application data | Encrypted with the AEAD under traffic keys from HKDF |

## Mutual TLS and Pinning
- **mTLS:** the server also sends a **CertificateRequest**; the client answers with its own Certificate + CertificateVerify, so **both** sides prove who they are
- Typical for **service-to-service** calls: a **private CA** (often run by a service mesh) issues short-lived certificates naming each service; the server must **require** a client certificate and check which service it names
- **Pinning:** the client accepts only known public keys, usually the **SHA-256 of the public key (SPKI)**, whatever CA signed the certificate
- Browsers dropped pinning for websites because sites locked their own users out; if you pin (in a mobile app you control), pin **public keys**, ship a **backup pin**, and plan the rotation
| Pinning | |
|---|---|
| **Pro** | A mis-issued certificate from another CA (or a CA installed on the device) is rejected |
| **Con** | Rotating the key without shipping a new pin locks every client out |
| **Con** | Old app versions keep the old pins for years |
| **Usually better** | Default validation + CT monitoring + short-lived certificates |

# TLS in Java
## TLS in Java
- Public sites: `HttpClient.newHttpClient()` already uses the JDK trust store (`cacerts`), validates the chain and **checks the host name**; don't change it
- **Read a certificate:** `CertificateFactory.getInstance("X.509").generateCertificate(in)` → `X509Certificate` (`getSubjectX500Principal()`, `getSubjectAlternativeNames()`, `getNotAfter()`, `checkValidity()`)
- **Private CA:** `keytool -importcert -alias root -file ca.pem -keystore truststore.p12`, then `KeyStore.getInstance("PKCS12")` → `TrustManagerFactory` → `SSLContext.getInstance("TLSv1.3")` → `HttpClient.newBuilder().sslContext(ctx)`
- **mTLS client:** add `KeyManagerFactory.init(clientKeyStore, password)` and pass `kmf.getKeyManagers()` to `ctx.init`; an mTLS server calls `setNeedClientAuth(true)` (`setWantClientAuth` makes the certificate optional)
- **Raw `SSLSocket` / `SSLEngine`:** no host-name check unless you call `setEndpointIdentificationAlgorithm("HTTPS")` on its `SSLParameters`

## Classic TLS Bugs
- Most TLS bugs **switch a check off** to make an error go away; the connection stays encrypted, but possibly **to an attacker**
- Encryption without authentication only stops eavesdroppers (Lecture 11): a man in the middle just runs two handshakes
- "Only for tests" switches leak into production: keep test certificates in a test trust store instead
| Bug | What happens | Fix |
|---|---|---|
| Trust-all `X509TrustManager` (empty `checkServerTrusted`) | Any certificate passes, even a self-signed one: a man in the middle reads everything | Import the private CA into a trust store; never disable checks |
| `setHostnameVerifier((h, s) -> true)` | A valid certificate for **any** domain passes | Keep the default verifier; fix the certificate's SAN |
| Raw `SSLSocket` without endpoint identification | Same: the chain is checked, the name isn't | `setEndpointIdentificationAlgorithm("HTTPS")`, or use `HttpClient` |
| Server sends only the leaf | Some browsers fill in the missing intermediate; Java fails with "PKIX path building failed" | Configure the server with the full chain |
| Expired certificate | "certificate expired" outage, often of an internal service | Automate renewal (ACME); alert on every not-after date weeks ahead |
| Clock wrong on the client | Valid certificates look "not yet valid" or expired | Sync clocks (NTP) |

# Where You'll Meet It
## Where You'll Meet It
- **HTTPS everywhere:** browsers, public APIs, every `HttpClient` call; certificates from ACME CAs such as Let's Encrypt, renewed automatically
- **Service-to-service mTLS:** service meshes, private CAs, client certificates for partner APIs and internal admin endpoints
- **Java trust stores:** `keytool`, PKCS #12 files, `-Djavax.net.ssl.trustStore=…`, and the errors `PKIX path building failed` and `No subject alternative DNS name matching … found`
- **Operations:** "certificate expired" outages, CT monitoring alerts, certificate inventory and renewal dashboards
- **Code review:** look for trust-all TrustManagers, host-name verifiers returning `true`, raw `SSLSocket`s without endpoint identification, and old protocols such as `TLSv1` in `SSLParameters`
