<!-- Lecture 16: How SSH Works -->
# The Protocol
## Three Layers and Channels
- SSH (RFC 4251–4254) gives you a **remote shell**, file copies (`scp`, `sftp`) and tunnels over **one encrypted TCP connection**, usually to port 22
- It stacks **three layers**: each one runs inside the one below it
- The client and the server first swap version strings, then a **KEXINIT** list of algorithms each supports; for each slot, the client's first choice that the server also supports wins
- **Port forwarding** is just more channels: `ssh -L 5432:db.internal:5432 bastion` carries your local port 5432 to the bastion, which connects on to `db.internal:5432`; `-R` forwards a server port back to you; `-D 1080` is a local SOCKS proxy
- Only the SSH leg is encrypted: from the bastion to `db.internal` the traffic is whatever the application uses; servers can switch forwarding off (`AllowTcpForwarding no`)
| Layer | RFC | Job | Built from |
|---|---|---|---|
| **Transport** | 4253 | Key exchange, **server authentication** with the host key, then encryption and integrity for every packet | Ephemeral DH (Lecture 11), a signature (Lecture 13), AEAD (Lecture 9) or encrypt-then-MAC (Lecture 5) |
| **User authentication** | 4252 | Proves **who the user is**: password, public key, or other methods | Signatures, inside the encrypted transport |
| **Connection** | 4254 | Multiplexes **channels**: shells, commands, `sftp`, port forwarding | Flow-controlled streams over the one connection |

## The Key Exchange and the Session ID
- A widely used key exchange is **`curve25519-sha256`** (RFC 8731): an ephemeral **X25519** exchange (Lecture 11) hashed with SHA-256; older servers use finite-field groups such as `diffie-hellman-group14-sha256`
- The **exchange hash H** covers both version strings, both KEXINIT lists, the server's **host key**, both ephemeral public keys and the shared secret; the server **signs H** with its host private key
- The first H becomes the **session ID**; the encryption and integrity keys for each direction are hashed from the shared secret, H and the session ID with a different letter per key
- Ciphers in use today: `chacha20-poly1305@openssh.com`, `aes128-gcm@openssh.com` / `aes256-gcm@openssh.com`, or AES-CTR with an encrypt-then-MAC HMAC (`hmac-sha2-256-etm@openssh.com`)
- Long connections **re-key** (a fresh exchange after enough data or time); the session ID stays the first H
| Step | Message | What it does |
|---|---|---|
| 1 | Client → `KEX_ECDH_INIT` | The client's ephemeral X25519 public key |
| 2 | Server → `KEX_ECDH_REPLY` | The server's **host key**, its ephemeral public key, and its **signature over H** |
| 3 | Client checks | The signature verifies with the host key, **and** the host key is the right one for this server (`known_hosts`) |
| 4 | Both → `NEWKEYS` | Switch to the derived keys; everything after this is encrypted |

# Trusting the Server
## Host Keys, known_hosts and Trust on First Use
- The signature over H only proves the server holds **some** private key; the client must also decide that this **host key** belongs to this server, the problem certificates solve in TLS (Lecture 15)
- Plain SSH uses **trust on first use** (TOFU): on the first connect it shows the key's **fingerprint** and asks; if you say yes, it saves the key in `~/.ssh/known_hosts`
- Later connects compare the key with `known_hosts`; a mismatch gives **"REMOTE HOST IDENTIFICATION HAS CHANGED!"** and the connection stops
- That warning is either a **rebuilt server** or a **man in the middle**: check the new fingerprint through another channel (the console, the provider, the admin) before `ssh-keygen -R host` removes the old line
- Never "fix" it with `StrictHostKeyChecking=no`: that turns off server authentication; in scripts, pre-load `known_hosts` instead (`accept-new` still trusts the first key blindly)
| | SSH trust on first use | TLS with X.509 (Lecture 15) |
|---|---|---|
| Who vouches for the key | You, the first time you connect | A CA, through a chain to a root in your trust store |
| First connection | Unprotected unless you check the fingerprint | Protected from the start |
| Key changes | Loud warning on every client | A new certificate from the CA; clients don't notice |
| Infrastructure | None | CAs, revocation, CT logs |

## Fingerprints
- A public-key line in `known_hosts`, `authorized_keys` or a `.pub` file is `type Base64(blob) comment`; the **blob** is length-prefixed fields: the key type, then the key itself (Ed25519: a 51-byte blob holding the 32-byte key)
- The **fingerprint** is **SHA-256 of the decoded blob**, written as `SHA256:` + unpadded Base64 (43 characters); old tools showed MD5 as colon-separated hex
- `ssh-keygen -lf key.pub` prints it; the server's console or provider shows the same value, so compare it on first connect or after a warning
- Java: `Base64.getDecoder().decode(parts[1])`, `MessageDigest.getInstance("SHA-256").digest(blob)`, then `Base64.getEncoder().withoutPadding()`
- Hash the **decoded blob**, not the Base64 text or the whole line; with padding left on, the string won't match

# Logging In
## Password and Public-Key Login
- User authentication runs **inside** the encrypted transport, after the server has been authenticated
- **Password:** the password travels encrypted, but the server **sees it**: accept a fake host key once and the attacker gets the password itself
- **Public key:** the server lists allowed keys in `~/.ssh/authorized_keys`; the client **signs** data that includes the **session ID**, the user name and the public key, and the server verifies it
- The session ID depends on both ephemeral keys, so a signature is valid for **this connection only**: a man in the middle runs a different session and can't replay it, and the server never learns a secret
- Generate keys with `ssh-keygen -t ed25519`; protect the private key file with a **passphrase** (encrypted with a slow KDF, Lecture 10); servers often disable passwords with `PasswordAuthentication no`

## The Agent, Agent Forwarding and ProxyJump
- **`ssh-agent`** holds decrypted private keys in memory and **signs on request** through a local socket (`SSH_AUTH_SOCK`); the keys never leave it, and you type the passphrase once
- **Agent forwarding** (`ssh -A`, `ForwardAgent yes`) gives the remote host a socket to **your** agent: while you're connected, anyone with root there can make it sign logins **as you** to other servers (they can't copy the key, but they don't need to)
- **ProxyJump** (`ssh -J bastion target`) is the safer way through a bastion: the client tunnels a **separate end-to-end SSH session** to the target through the bastion, which only relays encrypted bytes and holds none of your keys
- If you must forward, use `ssh-add -c` (confirm every use) and a key that only opens the servers you need
| Way through a bastion | What the bastion can do |
|---|---|
| Copy your private key to it | Steal it: never do this |
| Agent forwarding (`-A`) | Use your agent while you're connected |
| **ProxyJump** (`-J`) | Relay ciphertext only |

# Certificates
## SSH Certificates
- At scale, TOFU and copying keys into `authorized_keys` on every server break down; OpenSSH has its own **certificates** (a simpler format than X.509)
- An **SSH CA** is just a key pair: `ssh-keygen -s ca_key -I alice -n alice,deploy -V +8h id_ed25519.pub` signs a **user** key; add `-h` to sign a **host** key
- A certificate holds the key, a **key ID**, the **principals** (allowed user names or host names), a **validity window**, and options such as `force-command` or `source-address`
- Servers trust user certificates with `TrustedUserCAKeys` in `sshd_config`; clients trust host certificates with a `@cert-authority *.example.com ssh-ed25519 AAAA…` line in `known_hosts`, which ends TOFU prompts for those hosts
- There are **no chains**: one CA signs each certificate directly; **short lifetimes** (hours) do most of the revocation work, and `RevokedKeys` blocks specific keys
| | Plain keys | SSH certificates |
|---|---|---|
| Server trusts a user | One `authorized_keys` line per user per server | One CA key in `sshd_config` |
| Client trusts a server | TOFU per host | One `@cert-authority` line |
| Removing access | Edit every server | Let it expire, or revoke it |

# Key Types
## Key Types: Ed25519, rsa-sha2-256 and the End of ssh-rsa
- **`ssh-ed25519`** (Lecture 13): small keys, fast, derived nonces; the usual choice for new user and host keys
- `ecdsa-sha2-nistp256` works but needs a good random nonce for every signature (Lecture 13); `ssh-dss` (DSA) is gone
- RSA keys stay usable with the **`rsa-sha2-256`** / **`rsa-sha2-512`** signature algorithms (RFC 8332); the key line in `authorized_keys` still says `ssh-rsa`, because that names the **key format**
- The **`ssh-rsa` signature algorithm** means RSA over **SHA-1**; once SHA-1 collisions became practical (Lecture 3), OpenSSH disabled it by default (in 2021), so old clients and servers that only speak it fail to connect
- An error like "no matching host key type found" usually means one side only offers `ssh-rsa`; **upgrade** that side rather than re-enabling SHA-1
| Name you'll see | What it is | Use it? |
|---|---|---|
| `ssh-ed25519` | Ed25519 key and signature | **Yes**, the default |
| `rsa-sha2-256`, `rsa-sha2-512` | RSA key, SHA-2 signature | Yes, for RSA keys (3072 bits for new ones) |
| `ecdsa-sha2-nistp256` | ECDSA P-256 | Acceptable |
| `ssh-rsa` (as a signature algorithm) | RSA with SHA-1 | No: disabled by default |
| `ssh-dss` | DSA | No: removed |

# Where You'll Meet It
## Where You'll Meet It
- **Git over SSH:** `git@host:org/repo.git`; the key you sign with picks your account, and the host's fingerprint is published by the hosting site so you can check it on first connect
- **CI deploy keys:** a per-repository key (read-only unless you allow writes) stored as a CI secret, with the host key **pinned** in a pre-filled `known_hosts`, never `StrictHostKeyChecking=no`
- **Bastion hosts:** `ProxyJump` instead of agent forwarding; short-lived SSH certificates from a CA instead of long-lived keys in `authorized_keys`
- **Rotating host keys:** a rebuilt server gets new keys and every client warns; host certificates, or publishing the new fingerprints first, keep that from becoming a habit of clicking "yes"
- **Code review:** look for `StrictHostKeyChecking=no`, `UserKnownHostsFile=/dev/null`, private keys committed to repositories or baked into images, `ForwardAgent yes` in shared configs, and re-enabled `ssh-rsa`
