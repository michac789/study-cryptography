<!-- Lecture 22: Blockchain & Cryptocurrency -->
# The Chain
## Hash-Linked Blocks
- A blockchain is an **append-only log** copied by many nodes; each block's header contains the **hash of the previous header**
- Change any old block and its hash changes, so the next block's "previous hash" no longer matches; repairing that link changes the next block's hash, and so on up to the newest block: tampering is **evident**
- The transactions in a block are summarised by a **Merkle root** in the header (Lecture 3): a light client checks that its transaction is included with log₂(n) sibling hashes
- Bitcoin hashes headers and Merkle nodes with **double SHA-256** (SHA-256 of SHA-256)
| Header field (Bitcoin) | Purpose |
|---|---|
| Previous block hash | Links the chain |
| Merkle root | Commits to every transaction in the block |
| Time, target | When, and how hard the puzzle is |
| Nonce | The counter miners change |

## Proof of Work
- **Mining:** try nonce after nonce until **hash(header) < target**; the only known method is guessing, like a preimage search (Lecture 3)
- Each try succeeds with probability **target / 2^256**, so the expected number of hashes is **2^256 / target**: k leading zero bits cost about **2^k** hashes
- Checking takes **one hash**; the network adjusts the target (Bitcoin: every 2016 blocks, aiming for about 10 minutes per block)
- Rewriting history means **redoing the work** of every later block and overtaking the honest miners, so an attacker needs most of the hash power (a "51% attack")
- **Proof of stake** (Ethereum since 2022) replaces work with validators who lock up coins and sign blocks, and lose part of that stake if caught signing conflicting blocks
| Leading zero bits | Expected hashes |
|---|---|
| 16 | 2^16 ≈ 65,000 (a laptop: instant) |
| 32 | 2^32 ≈ 4.3 billion |
| Bitcoin today | well over 2^70 per block: the whole network's specialised hardware needs about 10 minutes |

# Keys and Addresses
## Signatures Authorize Spending
- A coin is locked to a **public key**; spending it needs a **signature** from the matching private key over the new transaction (Lecture 13)
- Bitcoin and Ethereum use **ECDSA on the curve secp256k1** (Lecture 14); Bitcoin's Taproot upgrade added **Schnorr signatures** (BIP 340): 64 bytes, 32-byte keys, and keys can be combined (MuSig2) so a group signs as one key
- There's no password reset: **whoever holds the private key owns the coins**, and a confirmed transfer can't be reversed
- Every signature stays **public forever**, so scanners search the chain for repeated ECDSA `r` values; a reused or biased nonce has emptied real wallets (Lecture 13)
- Java: stock OpenJDK 21's SunEC no longer offers `secp256k1`; wallet code uses Bouncy Castle or the C library libsecp256k1

## Addresses Are Hashes of Public Keys
| Chain | Address is | Encoding |
|---|---|---|
| **Bitcoin** (classic) | **RIPEMD-160(SHA-256(public key))**, 20 bytes ("hash160") | Base58Check (`1…`) or Bech32 (`bc1…`), both with a checksum |
| **Ethereum** | **last 20 bytes of Keccak-256**(64-byte public key x‖y) | Hex `0x…`, with an optional mixed-case checksum (EIP-55) |
- A short address is easier to share, and with classic Bitcoin addresses the public key itself only appears when the coins are spent
- **Keccak-256 ≠ SHA3-256:** Ethereum adopted Keccak before NIST finalised SHA-3, and FIPS 202 changed the padding, so the outputs differ
- Empty input: SHA3-256 = `a7ffc6f8…`, Keccak-256 = `c5d24601…`; `MessageDigest.getInstance("SHA3-256")` gives **wrong** Ethereum addresses
- JDK 21 has neither RIPEMD-160 nor Keccak-256: use Bouncy Castle (`RIPEMD160Digest`, `KeccakDigest(256)`)

# Wallets
## BIP39 Seed Phrases
- Generate **128–256 bits** of entropy with `SecureRandom`, append a short checksum (the first bits of its SHA-256), and split into **11-bit** chunks, each a word from a 2048-word list
- 12 words = 128 bits + 4 checksum bits; 24 words = 256 + 8. The checksum catches a mistyped word
- **Seed = PBKDF2-HMAC-SHA512**(password = the words, salt = `"mnemonic"` + optional passphrase, **2048** iterations, 64 bytes) (Lecture 10)
- 2048 rounds is light by Lecture 10's standards: the security comes from the **128+ random bits**, not the stretching. A different passphrase silently gives a **different wallet**
- Java: `SecretKeyFactory.getInstance("PBKDF2WithHmacSHA512")` with `new PBEKeySpec(words, salt, 2048, 512)` (NFKD-normalise both strings); check against the official test vectors

## BIP32 Hierarchical Derivation
- **Master key:** `HMAC-SHA512(key = "Bitcoin seed", seed)`; the left 32 bytes are the master private key, the right 32 bytes the **chain code**
- **Child keys:** HMAC-SHA512 keyed by the parent's chain code over the parent key and an index; one seed gives a whole tree of keys (paths like `m/44'/0'/0'/0/0`)
- **Normal** children can be derived from the parent **public** key (an `xpub`): a server can make fresh receiving addresses without any private key
- **Hardened** children (`'`, index ≥ 2^31) need the parent private key; use them at the top levels, because a leaked normal child private key plus the parent `xpub` reveals the parent private key
- One backup (the seed phrase) recovers every key, which also means one leak exposes them all

## Custody
| Approach | How it works | Main risk |
|---|---|---|
| Hot wallet | Keys on an online server or phone | Malware, server compromise |
| **Hardware wallet** | Key stays in a small device that signs inside and shows the transaction on its own screen | Losing the device and the seed backup |
| **Multisig** | The chain itself requires m of n signatures (e.g. 2-of-3) | More complex setup; visible on-chain |
| **Threshold signing** | Parties hold key **shares** and jointly make one ordinary signature (e.g. FROST for Schnorr); no one ever holds the whole key | Complex protocols; implementation bugs |
- Nonce-reuse thefts are a custody failure too: in 2013 a flaw in Android's random generator gave some Bitcoin wallet apps repeated ECDSA nonces, and coins were stolen
- Back up the seed **offline**; never type it into a website or store it in plain cloud notes

# What It Gives
## What a Blockchain Gives and Doesn't
| Gives | Doesn't give |
|---|---|
| **Tamper evidence** through hash links, made costly to rewrite by work (or stake) | **Privacy**: every transaction is public; addresses are **pseudonymous**, and chain analysis links them |
| Agreement on one history among parties who don't trust one operator | **Truth** of the data put in ("garbage in, forever") |
| Anyone can verify signatures and work | Recovery of lost keys or reversal of mistaken transfers |
| Censorship resistance (to a degree) | Speed or cheap storage: every node keeps everything |
- Finality under proof of work is **probabilistic**: wait for several blocks on top before treating a payment as final
- If one organisation runs the system anyway, a **signed, Merkle-tree append-only log** (like Certificate Transparency) usually gives the same tamper evidence far more cheaply

## Where You'll Meet It
- **Crypto-wallet integrations:** derive receiving addresses from an `xpub` on the server, keep signing keys in hardware or a threshold service, and check every hash and encoding against test vectors
- **"Blockchain" proposals:** ask who must be prevented from rewriting what; a signed append-only log often suffices
- **Key-custody design:** seed backups, hardware wallets, multisig and threshold signing, and deterministic or well-tested nonces
- **Code review:** SHA3-256 where Keccak-256 is needed, `new Random()` for wallet entropy, a missing `"mnemonic"` salt prefix, and treating addresses as anonymous
