# Brief for new lectures in the 26-lecture layout (2026-12-17)

The course is being reorganised from 15 to 26 lectures. Your lecture's scope is its row in **`tools/CURRICULUM-26.md`**. Everything else in **`tools/AUTHORING.md`** still applies: format, sources, Java conventions, the placement rule, cards, video, quizzes, the final report, and what you must not edit. Its old 15-row curriculum table is out of date, so use CURRICULUM-26.md instead.

## Numbering (renumbered on 2026-12-17)
The folders now use the new numbers. Write your lecture in `content/lecture<N>/` with `lecture: N`, and back-references use the new numbers ("as we saw in Lecture 13").

Existing lectures: 1–5, 7–11, 13, 23, 24 (quantum), 25 (post-quantum), 26 (lattices). Other new lectures (6, 12, 14–22) are being written by other agents and may not exist yet.
- **Lecture 14 or later:** you may back-reference new Lectures 6 and 12 **only** for what their CURRICULUM-26 row says they teach (e.g. "Lecture 12 showed secp256k1 and ECDSA nonce reuse"). The same goes for any other new lecture before yours. Keep such references light and self-contained.
- **Lecture 23, and everything after your lecture:** don't depend on them or refer to them.

## Notes
- Validate with `node tools/validate.js <N>`. Your entry is already in `content/lectures.yaml` with `ready: false`; don't edit that file.
- Other agents write other new lectures at the same time. Touch only `content/lecture<N>/` and `/tmp/crypto-l<N>/`.
- Rate limits are tight: keep tool use lean, with no big parallel bursts and no helper subagents.
- Not a git repo: never `git init` or commit.
- For applied lectures, stay with well-documented, public facts (RFCs, standards bodies, the projects' own specs). Soften or leave out anything you're unsure of, and list it in your final report.
