<!-- Lecture 21: Payments & Banking Crypto -->
# Cards and Chips
## Card Data and PCI DSS Scope
- **PCI DSS** (from the PCI Security Standards Council, set up by the card brands) applies to every system that **stores, processes or transmits** card data, and to the systems connected to them: that set is your **scope**
- The **PAN** (primary account number, the long card number) is the core of cardholder data; when stored it must be **unreadable**: strong encryption with managed keys, truncation, a token, or a **keyed** hash
- **Sensitive authentication data** (full track or chip data, the CVV2 on the back, PINs and PIN blocks) must **not be stored after authorisation, even encrypted**
- A plain hash of a PAN is weak: the first digits (the issuer range) and the **Luhn** check digit are known, so the few unknown digits can be guessed (Lecture 3, Lecture 10)
- The cheapest scope reduction is not touching card data at all: a provider's hosted payment page or fields, and **tokens** in your own systems
| Data | May you store it after authorisation? |
|---|---|
| PAN | Yes, but only rendered unreadable |
| Cardholder name, expiry date | Yes, protected along with the PAN |
| Full track / chip data, CVV2 | **No** |
| PIN, PIN block | **No** |

## EMV Chips: The ARQC Cryptogram
- The magnetic stripe holds **static** data (PAN, expiry, a static check value): skim it once and you can **clone** the card
- An **EMV chip** holds a **secret key unique to the card** (the issuer derives it from an issuer master key and the PAN) in tamper-resistant hardware; it never leaves the chip
- For each purchase the card derives a **session key** from its key and its **transaction counter**, then computes the **ARQC** (authorisation request cryptogram): a **MAC** (Lecture 5) over the amount, currency, date, the counter and a terminal **unpredictable number**
- The issuer's HSM re-derives the key, checks the ARQC, and returns an **ARPC** (authorisation response cryptogram) that the card checks, so the card knows the answer came from its issuer
- Replaying an old cryptogram fails (new counter, new number), and copying the readable data doesn't copy the key; many cards also carry an **RSA** key and certificate (Lecture 13, Lecture 15) so terminals can check them offline
| | Magnetic stripe | EMV chip (contact or contactless) |
|---|---|---|
| What it sends | The same data every time | A fresh cryptogram per transaction |
| Cloning | Copy the stripe | Needs the key inside the chip |
| Replay | Works | Fails: counter and unpredictable number change |

# PINs
## ISO 9564 PIN Blocks
- A PIN never travels alone: it's packed into a **PIN block**, which is encrypted at once
- **Format 0** (8 bytes, one DES block): PIN field = `0`, PIN length, PIN digits, then `F` fill; PAN field = `0000` + the **rightmost 12 PAN digits, excluding the check digit**; PIN block = PIN field **XOR** PAN field
- Worked example, PIN `1234`, PAN `43219876543210987`: the 12 digits are `987654321098`
- Format 0 is **deterministic**: the same PIN and PAN under the same key give the same encrypted block; format 3 uses random fill, and **format 4** is a 16-byte block for **AES** with random fill, combining the PIN and PAN fields through two AES encryptions
| Field | Hex digits |
|---|---|
| PIN field | `04 12 34 FF FF FF FF FF` |
| PAN field | `00 00 98 76 54 32 10 98` |
| XOR = PIN block | `04 12 AC 89 AB CD EF 67` |

## PIN Pads, HSMs and PIN Translation
- A **hardware security module (HSM)** is a tamper-resistant box that holds keys and runs crypto **inside**; keys stored outside it are encrypted under its master key
- The PIN pad builds and encrypts the PIN block **inside its secure hardware**, before anything leaves it; from then on it's only ever **decrypted inside an HSM**
- Each hop has its own key: the acquirer's HSM **translates** the block (decrypt under the terminal key, re-encrypt under a key shared with the card network) in one command, so the PIN never appears in memory, logs or databases
- The issuer's HSM **verifies** the PIN and returns yes or no; payment HSM commands are built so that clear PINs don't come out
| Hop | The PIN block is encrypted under |
|---|---|
| PIN pad → acquirer | The terminal's key (often a DUKPT key) |
| Acquirer → card network | A zone PIN key shared by the two |
| Network → issuer | Another zone PIN key; the issuer's HSM verifies |

# Payment Keys
## DUKPT: A Fresh Key per Transaction
- **DUKPT** (derived unique key per transaction, ANSI X9.24): the processor's HSM holds a **base derivation key (BDK)**; each terminal is injected with an **initial key** derived from the BDK and its serial number, **never the BDK itself**
- For every transaction the terminal derives a **new key** by one-way steps from its current state, and **erases** the keys it has used
- It sends a **key serial number** (its serial plus a transaction counter) in the clear; the host derives the same key from BDK + serial number
- A stolen terminal reveals **neither past transaction keys nor the BDK**; one terminal's keys say nothing about another's
- The classic version uses 3DES (X9.24-1); an AES version exists (X9.24-3); the real algorithm derives keys along a tree of counter bits, not a simple chain like the lecture's toy
| Holder | Holds | Can derive |
|---|---|---|
| Host HSM | The BDK | Any terminal's key for any counter |
| Terminal | Its current key state only | Future keys, not past ones |
| Eavesdropper | The key serial number | Nothing |

## Key Blocks, Components and Dual Control
- **Key blocks** (ASC X9 **TR-31**): a key is exported as a header (key **usage**, algorithm, mode of use, exportability) + the encrypted key + a **MAC over both**, under a key-block protection key
- The MAC **binds** the key to its use: an old-style bare wrapped key could be imported as the wrong type (say a PIN key as a data-decryption key) and then misused; PCI PIN now requires key blocks
- Keys are typed into a new HSM as **components**: key = C₁ ⊕ C₂ ⊕ C₃, each held by a different custodian; one component alone reveals nothing (like the one-time pad, Lecture 1)
- **Split knowledge** (nobody knows the whole key) and **dual control** (no one person can do the operation alone)
- A **key check value** (for 3DES, encrypt a zero block and keep the first 6 hex digits) lets custodians confirm the right key loaded without revealing it

## Why 3DES Lasted, and the Move to AES
- A format 0 PIN block is **8 bytes**, exactly one DES block; DES and then 3DES (often two-key) were built into cards, PIN pads, HSMs and message formats for decades
- The **64-bit block** limit from Lecture 6 matters most for large volumes under one key; payment messages are short and keys change often (DUKPT), which kept 3DES workable for longer
- But every key size and block-size margin is shrinking, so the standards now have AES versions: **format 4** PIN blocks, **AES DUKPT**, AES key blocks, and AES-based EMV cryptograms
- Migration is slow because **every device in the chain** (cards, terminals, HSMs, networks) must support the new algorithm before the old one can go
| | Classic | AES-era |
|---|---|---|
| PIN block | ISO 9564 format 0 (8 bytes) | Format 4 (16 bytes) |
| Terminal keys | 3DES DUKPT (X9.24-1) | AES DUKPT (X9.24-3) |
| Key exchange | 3DES key blocks | AES key blocks |

# Paying Online
## Tokens and 3-D Secure
- **Vault tokens:** your payment provider (or your own token service) swaps the PAN for a random token and keeps the mapping in a guarded vault; your systems store only the token, which is useless anywhere else
- **Network tokens:** the card network issues a token that replaces the PAN **through the whole payment chain**, limited to one merchant or one device, with a **per-transaction cryptogram**; phone wallets and contactless phones pay with these
- **3-D Secure** (EMV 3DS) authenticates the cardholder **online**: the merchant sends transaction and device data to the issuer, which approves silently (frictionless) or asks for a **challenge** (a code, the banking app)
- A successful 3DS check yields an **authentication value** from the issuer's side that rides along in the authorisation, and fraud liability usually moves to the issuer; Europe's strong customer authentication rules made it common
| | Vault token | Network token |
|---|---|---|
| Issued by | Your provider or token service | The card network |
| Valid | Only with that provider | Across the network, limited to a merchant or device |
| Updates when the card is reissued | No | Yes, the network keeps it current |

## Where You'll Meet It
- **Payment integrations:** hosted fields and provider SDKs keep the PAN off your servers; store the provider's token, never the CVV2
- **PCI audits:** scope diagrams, "where could a PAN be logged?", key custodians, dual control and key-block requirements
- **Test cards:** test PANs pass the Luhn check but aren't real accounts; EMV test cards use **test keys**, so their cryptograms verify only against test hosts
- **Terminal and in-person payments:** DUKPT key injection, key serial numbers in your logs, PIN pads certified so PINs never reach your app
- **Code review:** look for PANs in logs, unkeyed hashes of PANs, stored CVV2s, and a PIN block decrypted in application code
