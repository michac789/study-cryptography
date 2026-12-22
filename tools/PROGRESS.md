# Course progress and decisions (hand-off note)

Last updated: 2026-12-21. Read this first when continuing work in a new session.

## Status
- **29 lectures in 7 parts:** Part 1 = L1–5, Part 2 = L6–10, Part 3 = L11–15 ("Asymmetric Crypto", renamed from "Public-Key Crypto" to pair with Part 2 "Symmetric Crypto"), Part 4 = L16–19, Part 5 = L20–23, Part 6 = L24–26, Part 7 = L27–29. **7 tests**, one per part (Test 1 = L1–5, Test 2 = L6–10, Test 3 = L11–15).
- **Polished:** L1–L15 (Parts 1–3) and Tests 1–3 (2026-12-22).
  - Restructured, reworked by agents, given an independent review, and fixed.
  - Each has card diagrams, slower pacing and verified numbers.
- **Not yet reworked to the new standard:** L16–L29 and Tests 4–7 (their references to Parts 1–3 are up to date).
  - Content is valid and was reviewed earlier, but there are **no card diagrams** and the pacing is the older, denser style.
  - Only their lecture numbers and cross-references were updated after the restructure.
- **Validator:** `node tools/validate.js` → 0 errors, 0 warnings (248 cards, 707 questions).

| Lecture | Title | Video | Card diagrams |
|---|---|---|---|
| 1 | Classical Ciphers | 7:44 | 5 |
| 2 | Goals, Attackers & Randomness | 6:12 | 4 |
| 3 | Hash Functions | 7:00 | 3 |
| 4 | Inside SHA-256 (new) | 7:54 | 6 |
| 5 | MACs | 7:50 | 5 |
| 6 | Block Ciphers | 6:12 | 5 |
| 7 | Inside AES | 7:34 | 4 |
| 8 | Stream Ciphers (new) | 6:14 | 5 |
| 9 | Authenticated Encryption | 6:45 | 6 |
| 10 | Passwords & Key Derivation | 6:39 | 5 |
| 11–28 | (unchanged titles) | 4:30–7:02 | 0 |

## Decisions and preferences (from the user)
- **Audience:** beginners. Clarity comes first: plain words, then detail; a worked example for each idea; no mechanism named without being explained; every number gets its origin; one idea per beat.
- **Diagrams:** use card diagrams (SVG) wherever they help, and animate mechanisms in the video.
- **Length:** completeness beats shortness. The only hard limit is 8:00 per video (validator). Remove true duplicates between lectures; each topic lives in one lecture, and the others back-reference it.
- **Titles:** keep them short (e.g. "Block Ciphers", "Stream Ciphers", "Authenticated Encryption", "MACs").
- **Last card and video chapter:** "In Practice" in every lecture (it used to be "Where You'll Meet It").
- **Rules:** no forward references (brief back-references are fine); quizzes are 10 + 10 per lecture with exactly 2 open-ended questions in Mastery, the correct option is never the longest, and correct letters are spread out.
- **Lecture 1 structure (2026-12-20):**
  - Order: Secret Writing → Substitution Ciphers → Vigenère Cipher (Kasiski key length) → Enigma Machine (how it works, then how it was broken) → One-Time Pad (incl. "Why the One-Time Pad Isn't Used") → Kerckhoffs's Principle → In Practice.
  - Each section ends with the weakness that motivates the next.
- **Card sections and video chapters** (L1–L10 done 2026-12-21): use **concise noun-phrase names** (no questions, nothing long). Card `#` sections may be **fewer** than video chapters by grouping whole chapters, but never split a chapter across sections. "In Practice" is always its own last section and chapter. Do the same for L6–L28 when they are reworked.
  - L1 (sections = chapters): Secret Writing · Substitution Ciphers · Vigenère Cipher · Enigma Machine · One-Time Pad · Kerckhoffs's Principle · In Practice
  - L2 cards: Goals and Attackers · Strength in Bits · Randomness · In Practice | video: Security goals · Attackers · Strength in bits · Randomness · In practice
  - L3 cards: Hash Basics · Collisions · Using Hashes · In Practice | video: What a hash is · Resistance properties · The birthday bound · Broken vs current · Using hashes · Merkle trees · In practice
  - L4 cards: Building SHA-256 · The Compression Function · Length Extension · Other Variants · In Practice | video: Padding · The chain · The compression function · Length extension · Other variants · In practice
  - L5 cards: MAC Basics · HMAC · Poly1305 and Limits · In Practice | video: MAC basics · HMAC · Safe checking · Poly1305 and limits · In practice
  - L6 cards: Block Ciphers · ECB and CBC · CTR Mode · In Practice | video: Block ciphers · DES to AES · ECB and CBC · Padding oracle · CTR mode · In practice
  - L7 cards: AES at a Glance · Inside a Round · Decryption · In Practice | video: AES at a glance · Byte arithmetic · The four steps · Round keys · Decryption and testing · In practice
  - L8 cards: From Pad to Stream · RC4 · ChaCha20 · In Practice | video: From pad to stream · RC4 · Inside ChaCha20 · Variants · ChaCha20 in Java · In practice
  - L9 cards: AEAD Basics · GCM and ChaCha20-Poly1305 · Nonces and Java · CBC-MAC and CMAC · In Practice | video: same names
  - L10 cards: Why Fast Hashes Fail · Salt and Pepper · Slow Hashes · HKDF · In Practice | video: Why fast hashes fail · Salt and pepper · PBKDF2 · Memory-hard hashes · In Java · HKDF · In practice
- **Lecture 4:** keep the long video. The compression-function section explains, one idea per beat:
  - the two inputs (an 8-word incoming state, which is the previous block's result or the IV, vs the 16-word message block);
  - the schedule W0–W63, built first and read-only;
  - a–h as the only thing the rounds change;
  - round t reading Wt and Kt;
  - the feed-forward, which adds the incoming state and not the message.
- **Commits:** the user commits and pushes themselves (personal GitHub michac789, no signing, repo-local identity). Command pattern: `git add -A && git commit --no-gpg-sign -m "..." && git push`.

## Open ideas, not done yet
- **Lecture 6 padding oracle:** consider making the "turn the dial until the server says valid, so the last byte must be 0x01, then X = g ⊕ 0x01, then plaintext = X ⊕ the original previous byte" logic as explicit in the card and video as the chat explanation. The user found this step confusing.
- **DONE 2026-12-22: reorder Part 2 so Stream Ciphers comes first:** 6 Stream Ciphers → 7 Block Ciphers → 8 Inside AES → 9 Authenticated Encryption → 10 Passwords & KDF. Do it right AFTER the Part 3 agents finish and BEFORE the Part 3 review. Steps:
  - Swap the folders and numbering of L6–8, remap every reference across the course (incl. Test 2's lecture labels).
  - In Stream Ciphers: move the AES-CTR comparison out to Block Ciphers' CTR section; teach malleability there first; replace "verify before decrypting (Lecture 6's padding oracle)" with "check a MAC (Lecture 5) before decrypting".
  - In Block Ciphers: CTR and malleability point back to Stream Ciphers instead of re-explaining.
  - The new first lecture of Part 2 (Stream Ciphers) must define "symmetric crypto = both sides share one secret key" at first use (today Block Ciphers' first card does). Never call symmetric crypto "private-key" (that's half of an asymmetric key pair).
- **Part 3 → 5 lectures: DONE 2026-12-22** (L11 8:13, L12 8:29, L13 8:31, L14 8:36, L15 8:41; independent review applied; later-lecture refs remapped; Test 3 updated). Renumbered (L13+ → +1, now 29 lectures), video limit raised to 9:00 (validator + build_audio), brief `tools/agent-brief/PART3.md`, 5 agents launched (L11 Key Exchange, L12 RSA, L13 Hybrid Encryption new, L14 Digital Signatures, L15 Inside Elliptic Curves). Still to do after them: independent review, fix-ups, Test 3 (L11–15), remap L16–29 refs that point to hybrid (L12 → 13) or signature topics. Original plan: gap review done. Recommended split (Option A): 11 Key Exchange · 12 RSA · 13 Hybrid Encryption (new: KEM/DEM, HPKE, key formats PEM/PKCS#8, security-level table) · 14 Digital Signatures · 15 Inside Elliptic Curves (all ECDSA/Ed25519 equations, key recovery, invalid curve). Main gaps: square-and-multiply and modular inverse taught where first used, RSA key generation, OAEP in plain words, toy RSA signature, Ed25519 mechanism, authenticated key exchange shown concretely, nonce-reuse equations duplicated L13/L14. Renumber: ~160 refs in L15–28 to remap, parts shift +1.
- **Parts 4–7 (L15–28):** bring them to the Part 1/2 standard (diagrams, slower pacing, gap review, quiz checks, aligned sections), probably part by part with a plan approved first, as was done for Part 2. Parts 3–7 may also benefit from splitting dense lectures; propose a plan before changing anything.
- **Tests 3–7:** refresh them after their parts are reworked.

## How the work was done (reusable)
- **Agent briefs:** `tools/agent-brief/COMMON.md` (rules, tools, font gotchas, image budget) and `PART2.md` (example part brief with a gap list). Card-diagram preview: `python3 tools/agent-brief/svgpreview.py file.svg out.png`. SHA-256 reference: `tools/agent-brief/sha256_reference.py`.
- **Workflow per part:**
  1. Review the gaps.
  2. Agree a plan with the user.
  3. Renumber if lectures are added. Watch for: `LV.def(N)`, `timelines[N]`, title-scene "LECTURE N", `(Lecture N)` references, the tests' `lecture:` fields, `exams.yaml` and the app.js test ranges, `lectures.yaml` parts. Never process a file twice, and never bump numbers that merely follow a lecture reference, and only touch the title banner "CRYPTOGRAPHY FOR PROGRAMMERS · LECTURE N" (a blanket `LECTURE \d+` replace corrupted on-screen back-reference labels in L6, L16, L17, L26; fixed 2026-12-22): the 2026-12-20 script turned "(Lecture 10, 2048 or 3072 bits)" into "2050 or 3074" (fixed 2026-12-21; a full scan found no other case).
  4. Run one agent per lecture.
  5. Run an independent read-only review.
  6. Send the fixes back to each lecture's agent.
  7. Update the test.
  8. Run the full validation.
- **Video font gotchas:** the mono font has no ‖ ⇒ ∛ ⊕ ⱼ glyphs; use ||, →, words, or concrete indices.
- **Agents:** they die on VPN/proxy outages; resume them where they left off. Many agents at once make the laptop hot. Give review agents an image budget (about 25–45 sheet reads).
