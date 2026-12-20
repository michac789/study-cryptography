<!-- Lecture 20: File, Disk & Email Encryption -->
# Encrypting Files
## age: Modern File Encryption
- **age** is a small, modern file-encryption tool and format: no options to get wrong, one way to do each job
- **Hybrid encryption** (Lecture 12): a fresh random **file key** per file, wrapped once for each recipient in the header
- **X25519 recipients** (Lecture 11): a public key such as `age1…`; the sender wraps the file key with an ephemeral X25519 exchange
- **Passphrase recipient:** the file key is wrapped under a key from **scrypt** (Lecture 10), so guessing is slow
- **Payload:** ChaCha20-Poly1305 (Lecture 9) in **64 KiB chunks**; the header is protected by an HMAC (Lecture 5)
| Recipient | Wraps the file key with | Good for |
|---|---|---|
| X25519 public key | An ephemeral X25519 exchange | Backups to a key kept offline, sending to a colleague |
| Passphrase | A key from scrypt | One person, no key files to manage |

## Why Large Files Need Chunked AEAD
- One AEAD call over a 10 GB file needs it all in memory, and no plaintext may be released until the tag at the very end checks out
- So split the file into chunks and seal each one; but **independent** chunks can be **dropped, reordered, duplicated** or **truncated** and each still decrypts
- Fix: bind each chunk to its **position** and mark the **last** one; age puts a chunk counter and a last-chunk flag in each nonce
- Truncation then fails: the new last chunk was sealed as "not final", so its tag check fails
- In Java: a fresh nonce per chunk, and `updateAAD(fileId ‖ index ‖ finalFlag)` before `doFinal`
| Attack | Independent chunks | Index + final flag bound in |
|---|---|---|
| Reorder chunks 1 and 2 | Decrypts, scrambled file | **Tag fails** |
| Drop the last chunk | Decrypts, silently short | **Tag fails** |
| Splice a chunk from another file | Decrypts | **Tag fails** (file ID or key differs) |

# Email
## PGP and GPG
- **OpenPGP** (RFC 4880, revised by RFC 9580); **GnuPG** (`gpg`) is the common implementation
- **Hybrid:** a random session key per message encrypts the body; the session key is encrypted to **each recipient's** public key
- **Web of trust:** instead of CAs, users **sign each other's keys** after checking fingerprints; you trust a key that people you trust have signed
- **Hard to use:** key management, fingerprint checks and expiry are left to users; long-term keys give **no forward secrecy**; subject lines and headers usually travel unencrypted
- Signing is where PGP is still common: **Linux package repositories** (apt, rpm) and **signed Git tags and commits**

## S/MIME and the Two Kinds of Email Protection
- **S/MIME** does the same job as PGP with **X.509 certificates** from CAs (Lecture 15), so trust follows certificate chains, not a web of trust
- Common in companies, where an internal CA can issue certificates to every mailbox
- **In transit:** SMTP servers upgrade with **STARTTLS** (RFC 3207), hop by hop; it's **opportunistic**, so an attacker who strips the STARTTLS offer gets plaintext
- **MTA-STS** (RFC 8461) and **DANE** let a domain demand TLS; still, every mail server on the way sees the plaintext
| | TLS in transit (STARTTLS) | End to end (PGP, S/MIME) |
|---|---|---|
| Who can read it | Every mail server it passes | Only the recipients |
| Protects against | Eavesdroppers on each link | Eavesdroppers and the mail servers |
| Setup | The mail providers | Every sender and recipient manages keys |
| Stored mail | Plaintext on the servers | Still encrypted |

# Disks and Storage
## Disk Encryption: XTS
- A disk reads and writes **fixed-size sectors** (512 or 4096 bytes), and encrypted sectors must be the **same size**: no room for a **nonce or a tag**
- **XTS** (IEEE 1619, NIST SP 800-38E) is a **tweakable** mode: the **sector number** is the tweak, so identical data in different sectors encrypts differently
- **No integrity:** a changed ciphertext block decrypts to random garbage without any error, and an old copy of a sector can be put back
- **Deterministic:** the same data written to the same sector gives the same ciphertext, so someone who sees the disk at two times learns which blocks changed
- Full-disk tools (BitLocker, FileVault, Linux LUKS) commonly use XTS-AES; it protects a disk that is **lost or stolen while powered off**

## Unlocking and the Evil-Maid Attack
- The disk is encrypted with a **random key**; a **password** (through a slow KDF, Lecture 10) or a **hardware-held key** unlocks it, so changing the password doesn't re-encrypt the disk
- **Hardware unlock:** a TPM or secure chip keeps the key and releases it only to an **unmodified boot**, and can limit password guesses
- **Evil maid:** someone with brief access to an unattended laptop tampers with the unencrypted **boot code** to capture the password at the next login, then returns
- Defences: verified (secure) boot, hardware-held keys bound to the boot state, a PIN at boot, and not leaving devices unattended
- Disk encryption doesn't help **while the machine is running and unlocked**: malware and logged-in users see plaintext

## Encryption at Rest in the Cloud
- Cloud storage and databases offer **encryption at rest**: the provider encrypts the data on its disks with keys it manages, usually on by default
- Protects against **stolen or discarded drives** and some insider access to raw storage
- **Doesn't** protect against anyone the service lets in: leaked credentials, an over-broad access policy, an app bug; the service decrypts for every authorised request
- For more, encrypt **client-side** before upload (age, or an AEAD in your code), so the provider only stores ciphertext
| Threat | Disk / at-rest encryption helps? |
|---|---|
| A stolen laptop, powered off | **Yes** |
| A discarded or stolen cloud drive | **Yes** |
| Malware on the running laptop | No |
| A leaked cloud access key | No |

## Where You'll Meet It
- **Encrypting backups and exports:** a database dump or customer export sealed with age (or chunked AEAD) to a recipient key kept offline
- **Laptop encryption policy:** BitLocker or FileVault with hardware-held keys, recovery keys escrowed, screens locked when unattended
- **Signed releases:** checking a package's or Git tag's PGP signature before trusting it
- **Email:** checking that your domain's mail servers require TLS (MTA-STS), and using S/MIME or PGP when the content must stay secret from the servers
- **"Encrypted at rest" checkboxes:** knowing what they cover (lost disks) and what they don't (anyone with access)
