<!-- Lecture 18: Secure Messaging: Signal & MLS -->
# The Threat Model
## End-to-End Encryption's Threat Model
- With plain TLS (Lecture 15), messages are encrypted **to the server**, which decrypts, stores and can read them
- **End-to-end (E2E) encryption** treats the server as **untrusted**: only the sender's and recipients' devices hold the keys; the server just relays ciphertext
- The server still matters: it stores public keys, queues messages for offline phones, and could **lie about whose key is whose** (a man in the middle, Lecture 11)
- Goals beyond confidentiality: **forward secrecy** (old messages stay safe if a device is stolen later) and **post-compromise security** (new messages become safe again after a break-in)
| | TLS to the server | End-to-end |
|---|---|---|
| Who can read messages | Sender, server, recipient | Sender and recipient only |
| A breached or subpoenaed server leaks | Message content | Metadata, not content |
| Who holds the keys | Server and client | Only the users' devices |

# Starting a Conversation
## Prekeys and X3DH
- Problem: Alice wants to send Bob a first message while **Bob's phone is offline**, so a live Diffie–Hellman exchange is impossible
- Bob uploads **prekeys** to the server in advance: a long-term **identity key** IK_B, a **signed prekey** SPK_B (signed with IK_B, Lecture 13, and replaced now and then) and a batch of **one-time prekeys** OPK_B
- Alice fetches Bob's bundle, checks the signature, makes an **ephemeral key** EK_A, and runs up to four X25519 exchanges; she sends her first message with IK_A, EK_A and which OPK she used
| Exchange | Keys | What it adds |
|---|---|---|
| DH1 | IK_A with SPK_B | Authenticates Alice |
| DH2 | EK_A with IK_B | Authenticates Bob |
| DH3 | EK_A with SPK_B | Forward secrecy |
| DH4 (if an OPK is left) | EK_A with OPK_B | Extra forward secrecy and replay protection for the first message |
- The shared key is **KDF(DH1 ‖ DH2 ‖ DH3 ‖ DH4)**; the server deletes each one-time prekey once it's handed out

# The Double Ratchet
## The Symmetric KDF Chain
- After X3DH, each direction has a **chain key**; every message steps the chain once: **message key = HMAC(chain key, 0x01)**, **next chain key = HMAC(chain key, 0x02)** (HMAC from Lecture 5)
- The message key encrypts **one message** with an AEAD (Lecture 9), then it's **deleted**; the old chain key is deleted too
- HMAC is one-way, so a stolen chain key gives **future** keys of that chain but **no past** ones
- Java: `Mac.getInstance("HmacSHA256")`, `mac.init(new SecretKeySpec(chainKey, "HmacSHA256"))`, `mac.doFinal(new byte[] { 0x01 })`; wipe old keys with `Arrays.fill` (best effort on the JVM)
- **Out-of-order messages:** each message header carries its number N; a receiver that gets message 5 before 3 steps ahead and **stores the skipped keys** for 3 and 4, up to a limit, and deletes each once used

## The DH Ratchet
- Each message header also carries the sender's current **ratchet public key** (X25519)
- When the conversation **changes direction**, the new sender makes a **fresh ratchet key pair**; the new DH output is mixed into a **root key** (with a KDF) to start new sending and receiving chains
- So there are two ratchets: the **symmetric** one turns **per message**, the **DH** one turns **per round trip**
| Ratchet | Turns | Input | Gives |
|---|---|---|---|
| Symmetric (KDF chain) | Every message | The previous chain key | Forward secrecy within a chain |
| Diffie–Hellman | Every change of speaker | A fresh X25519 exchange | New chains an attacker can't predict |

## Forward Secrecy and Post-Compromise Security
- **Forward secrecy:** steal a phone's keys today and you **can't decrypt yesterday's recorded messages**, because those message and chain keys were deleted
- **Post-compromise security** ("self-healing"): after a one-time key theft, the attacker can follow along briefly, but once the compromised device starts using a **fresh ratchet key** the attacker never saw (within about a round trip), **later messages are safe again**
- Healing needs the attacker to be **gone**: one who keeps control of the device, or actively impersonates it, keeps reading
- Neither property protects messages **kept on the device**: a stolen, unlocked phone still shows its chat history

# Trust and Leaks
## Safety Numbers and Key Verification
- The server hands out identity keys, so a malicious server could hand Alice **its own key** for Bob: a man in the middle
- **Safety numbers** (Signal shows 60 digits, or a QR code) are a fingerprint of **both identity keys**; compare them in person or over another channel
- If they match, no one is in the middle; the app warns when a contact's identity key **changes**
- A changed key is usually a **new phone or a reinstall**, but it's exactly what an attack looks like too; most users never verify, which is why **key transparency** logs are being added by some apps

## What E2E Doesn't Hide: Metadata, Devices, Backups
- **Metadata** stays visible to the server: who talks to whom, when, how often, message sizes, IP addresses, often the contact list; some apps reduce it (e.g. Signal's sealed sender hides the sender from the server)
- **Multi-device:** every phone, laptop and tablet has its own keys, and senders encrypt to **each device**; a linked device you forgot about is another reader
- **Backups:** a chat history backed up to the cloud **without** E2E encryption gives the provider (or whoever breaches it) a readable copy
- **The endpoint:** malware, screenshots, notifications on a lock screen and the other person forwarding the message are all outside the protocol

# Groups
## Sender Keys vs MLS
- **Sender keys:** each member makes a sender chain key (plus a signing key) and sends it to every other member over the pairwise 1:1 sessions; then each message is **encrypted once** and the server fans it out
- Sender keys ratchet only **symmetrically**: forward secrecy yes, but weak post-compromise security, and **removing a member** means everyone sends new sender keys to everyone
- **MLS** (Messaging Layer Security, **RFC 9420**) puts members at the leaves of a **binary tree of key pairs** (TreeKEM); each member knows the keys on its path to the root, and the root gives the group secret for the current **epoch**
- An add, remove or key update re-keys **one leaf-to-root path**: about **log₂(n)** encryptions, not n, and it heals after compromise like the DH ratchet
| | Pairwise 1:1 sessions | Sender keys | MLS (RFC 9420) |
|---|---|---|---|
| Encrypt one message | n − 1 times | Once | Once |
| Post-compromise security | Yes | Weak | Yes (after an update) |
| Removing a member | Easy | Everyone re-sends keys | One path update, about log₂(n) |
| Fits | Small groups | Medium groups | Large groups, standard interop |

## Where You'll Meet It
- **"End-to-end encrypted" claims:** ask who holds the keys, what happens to backups and linked devices, and how users verify keys
- **Messengers:** the Signal protocol (X3DH plus the double ratchet) is used by Signal and was adopted by other large messengers; MLS is an IETF standard for group messaging and cross-app interoperability
- **Building chat features:** don't design your own protocol; use a vetted library (libsignal, an MLS implementation such as OpenMLS) and keep the server blind to content
- **Code review:** message keys or chain keys kept "for debugging", one key reused for many messages, no limit on stored skipped keys, and identity-key changes accepted silently
