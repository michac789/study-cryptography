# Cryptography for Programmers

**Live site:** https://michac789.github.io/study-cryptography/

A self-study course that runs from classical ciphers to post-quantum crypto. It has 29 lectures in 7 parts, with light math and Java 21 examples. Each lecture has recap cards, a narrated video and Basics/Mastery quizzes, and there are 7 tests, one per part.

## Run locally

```
python3 -m http.server 8000
# open http://localhost:8000
```

## Edit

Content lives in `content/` (`lectures.yaml`, `lectureN/`, `exams/`). After an edit, run `node tools/validate.js`. The authoring rules are in `tools/AUTHORING.md`, and the video tooling is in `tools/video/README.md`.
