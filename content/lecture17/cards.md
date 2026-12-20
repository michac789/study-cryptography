<!-- Lecture 17: How VPNs Work: IPsec & WireGuard -->
# What a VPN Does
## Tunnels, Encapsulation and Virtual Interfaces
- A **VPN** carries private network traffic across an untrusted network (the internet): each inner IP packet is **encrypted, authenticated and wrapped** inside an outer packet
- **Encapsulation:** the outer packet goes between the two tunnel endpoints; the far end checks it, unwraps it and forwards the inner packet as if it had arrived locally
- The OS shows the tunnel as a **virtual network interface** (such as `wg0` or a `tun` device) with its own addresses; routes decide which traffic goes into it
- The crypto is from earlier lectures: an authenticated key exchange (Lectures 11 and 15), then an **AEAD** (Lecture 9) on every packet
| | Site-to-site | Remote access |
|---|---|---|
| Connects | Two networks (an office and a cloud network) | One device to a network |
| Endpoints | Two gateways, always on | A laptop or phone client and a gateway |
| Who authenticates | The gateways (certificates or a PSK) | The device and usually the **user** too |
| Hosts behind it | Don't know the tunnel exists | Run the VPN client themselves |

# IPsec
## ESP: AEAD for IP Packets
- IPsec protects traffic **at the IP layer**; its workhorse is **ESP**, the Encapsulating Security Payload (RFC 4303); the older AH only authenticates and is rarely used
- An ESP packet: **SPI** (which security association, 32 bits) + **sequence number** + encrypted payload + padding + **ICV** (the integrity tag)
- Modern ESP uses an **AEAD**: AES-GCM (RFC 4106) or ChaCha20-Poly1305 (RFC 7634); the SPI and sequence number are authenticated as associated data
- The receiver keeps an **anti-replay window** of sequence numbers; the counter must never wrap, so the keys are replaced first: Lecture 9's "unique nonce per key" rule
| | Transport mode | Tunnel mode |
|---|---|---|
| Protects | The payload of a packet between two hosts | The **whole inner IP packet** |
| Outer IP header | The original one | A **new** one, gateway to gateway |
| Hides inner addresses | No | Yes, from anyone on the path |
| Typical use | Host-to-host links | Site-to-site and remote-access VPNs |

## IKEv2: Setting Up Security Associations
- An ESP **security association (SA)** is the agreed keys, algorithms and sequence counter for **one direction** of traffic, named by its SPI; a tunnel needs a pair
- **IKEv2** (RFC 7296, UDP port 500, or 4500 through NAT) negotiates the SAs: an ephemeral **(EC)DH** exchange for the keys (Lecture 11), then authentication with a **certificate and signature** (Lectures 13 and 15) or a **pre-shared key (PSK)**
- Peers **negotiate algorithms**: the initiator proposes lists (cipher, PRF, integrity, DH group) and the responder picks one
- A PSK is only as strong as its randomness: an attacker who intercepts one handshake (for example by posing as the other gateway) can test guesses against a short PSK offline, so use long random PSKs or, better, certificates
| Exchange | Messages | What it does |
|---|---|---|
| **IKE_SA_INIT** | 2, in the clear | Algorithm proposals, DH public values, nonces; both derive keys for the **IKE SA** |
| **IKE_AUTH** | 2, encrypted | Identities, the AUTH payload (signature or PSK-based MAC), certificates, and the first **Child SA** (the ESP keys) |
| **CREATE_CHILD_SA** | 2, encrypted | **Rekeying** and more Child SAs, optionally with a fresh DH for forward secrecy |
| INFORMATIONAL | 2, encrypted | Liveness checks, deleting SAs, errors |

# WireGuard
## WireGuard: Keys as Identity and Cryptokey Routing
- Each peer has a **static Curve25519 key pair**; the **public key is the identity**: no user names and, in the protocol itself, no certificates or CAs
- Keys are short: 32 bytes, written as **44 Base64 characters**; you share public keys out of band, much like SSH keys
- **Cryptokey routing:** every peer entry pairs a public key with its **AllowedIPs**
- **Sending:** the destination IP picks the peer whose AllowedIPs match, and the packet is encrypted for that peer's key
- **Receiving:** after decryption, the **inner source IP** must be in that peer's AllowedIPs, or the packet is dropped; a source address can't be spoofed across peers
| Peer | PublicKey | AllowedIPs |
|---|---|---|
| office gateway | `UUxM…YS1M=` | `10.0.0.0/16` |
| laptop | `q3Lf…8Rw0=` | `10.9.0.2/32` |

## The Noise Handshake and Rekeying
- The handshake comes from the **Noise framework**: `Noise_IKpsk2_25519_ChaChaPoly_BLAKE2s`, **one round trip**: an initiation message and a response, over UDP
- Both sides mix **static and ephemeral X25519** results: the static keys authenticate, the ephemeral keys give **forward secrecy** (Lecture 11); an optional symmetric PSK can be mixed in as well
- The initiator's static public key travels **encrypted**, so a passive observer can't see who is connecting; an encrypted timestamp stops replayed initiations
- Data packets: receiver index + a **64-bit counter** + **ChaCha20-Poly1305** ciphertext; the counter is the nonce, so it never repeats under one key
- **Frequent rekeying:** a fresh handshake about **every two minutes**, and old keys are refused soon after; peers stay **silent** to packets that don't authenticate
| Message | Carries |
|---|---|
| Initiation | Sender index, ephemeral public key, **encrypted** static public key, encrypted timestamp, MACs |
| Response | Indexes, ephemeral public key, an encrypted empty payload that proves the keys match |
| Transport data | Receiver index, counter, AEAD ciphertext + 16-byte tag |

## Simplicity Versus Agility
- **WireGuard has no algorithm negotiation:** one fixed set (Curve25519, ChaCha20-Poly1305, BLAKE2s), so there is no **downgrade** (an attacker can't push the peers onto a weaker option); if one breaks, a **new protocol version** ships and every peer upgrades
- **IPsec/IKEv2 negotiates:** it can switch algorithms by configuration, but the many options make configuration mistakes and weak choices easier
- **TLS-based VPNs** (often called SSL VPNs) run the tunnel over TLS (Lecture 15) or DTLS, often on port 443, which gets through restrictive firewalls; they authenticate the server with a normal certificate chain
| | IPsec / IKEv2 | WireGuard | TLS-based VPN |
|---|---|---|---|
| Algorithms | **Negotiated** | **Fixed**, versioned | Negotiated (TLS cipher suites) |
| Authentication | Certificates, PSK, EAP for users | Static public keys (+ optional PSK) | Server certificate; user login or client certificate |
| Transport | ESP (its own IP protocol) or UDP | UDP only | TCP or UDP (DTLS) |
| Strength | Standard, everywhere, interoperable | Small code base, easy to review and configure | Gets through most firewalls |

# In Practice
## WireGuard Keys in Java
- `KeyPairGenerator.getInstance("X25519").generateKeyPair()` gives the same kind of key pair as `wg genkey`
- JCA keys are **wrapped**: `getPublic().getEncoded()` is 44 bytes (a 12-byte X.509 header + the 32-byte key); `getPrivate().getEncoded()` is 48 bytes (a 16-byte PKCS #8 header + the 32-byte key)
- WireGuard wants the **raw 32 bytes**: take the last 32 bytes, then `Base64.getEncoder().encodeToString(raw)` (standard Base64 with `=`, not the URL alphabet), giving 44 characters
- `wg pubkey` computes X25519(private, base point 9); in Java, a `KeyAgreement` with the base point as the "peer" key gives the same 32 bytes
- A private key is a secret: generate it with a real CSPRNG (the JCA does), keep it out of logs and Git, and set `0600` file permissions
| Value | JCA encoding | WireGuard format |
|---|---|---|
| Public key | 44-byte X.509 (`302a300506032b656e032100` + key) | 32 bytes → 44 Base64 characters |
| Private key | 48-byte PKCS #8 (`302e020100300506032b656e04220420` + key) | 32 bytes → 44 Base64 characters |

## What a VPN Doesn't Protect
- A VPN protects packets **between the two tunnel endpoints only**; after the far gateway, traffic is as (un)protected as the application made it, so keep TLS
- It **moves trust**: your ISP or the café Wi-Fi no longer sees your traffic, but the VPN operator now sees all of it
- It doesn't hide **that you use a VPN**, the gateway's address, or the size and timing of your traffic
- It doesn't stop malware, phishing, tracking cookies or logins that identify you; **DNS** queries can leak outside the tunnel if they aren't routed into it
- Split tunneling sends only some routes through the tunnel; everything else goes out directly, unprotected by the VPN

## Where You'll Meet It
- **Corporate VPNs:** remote access to internal services, usually IKEv2, a TLS-based VPN or WireGuard, with user login on top of the device's key or certificate
- **Cloud site-to-site links:** IPsec tunnels between an office router and a cloud network's VPN gateway, often with a PSK; generate it long and random
- **Your own infrastructure:** WireGuard between servers or into a home lab; review AllowedIPs like a firewall rule and rotate keys when people leave
- **Consumer-VPN marketing:** "military-grade encryption" and "total anonymity" claims; a VPN changes **who** can see your traffic, it doesn't make you anonymous
- **Code review:** look for 44-byte DER keys or URL-safe Base64 where WireGuard wants raw 32-byte Base64, private keys in logs or repositories, and short PSKs
