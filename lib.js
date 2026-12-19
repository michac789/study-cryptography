// Pure helpers (no DOM): inline markdown, cards.md parsing, quiz YAML validation.
// Loaded in the browser as globals and importable from Node for tests.
(function (root) {
  const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

  // Inline markdown: **bold**, *italic*, `code`. Everything else is escaped as plain text.
  function md(src) {
    const codes = [];
    let s = esc(String(src)).replace(/`([^`]+)`/g, (_, c) => { codes.push(c); return `\u0000${codes.length - 1}\u0000`; });
    s = s.replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
         .replace(/(^|[^*\w])\*(?!\s)(.+?)(?<!\s)\*(?!\*)/g, "$1<i>$2</i>");
    return s.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${codes[i]}</code>`);
  }

  // cards.md:  "# Section"  /  "## Card front"  /  "- bullet lines for the back"  /  optional "| table |" rows  /  optional "![alt](diagrams/x.svg)"
  function parseCards(text, file = "cards.md") {
    const cards = [];
    let section = "", card = null;
    text.replace(/<!--[\s\S]*?-->/g, "").split("\n").forEach((line, i) => {
      if (!line.trim()) return;
      let m;
      if ((m = line.match(/^#\s+(.*)/)) && !line.startsWith("##")) { section = m[1].trim(); card = null; }
      else if ((m = line.match(/^##\s+(.*)/))) { card = { section, front: m[1].trim(), back: [] }; cards.push(card); }
      else if ((m = line.match(/^!\[([^\]]*)\]\(([\w./-]+\.svg)\)\s*$/))) {
        if (!card) throw new Error(`${file} line ${i + 1}: diagram before any "## card" heading`);
        if (card.fig) throw new Error(`${file} line ${i + 1}: card "${card.front}" already has a diagram`);
        card.fig = { alt: m[1].trim(), src: m[2] };
      }
      else if ((m = line.match(/^\s*[-*]\s+(.*)/)) && !/^\*\*/.test(line.trim()) ) {
        if (!card) throw new Error(`${file} line ${i + 1}: bullet before any "## card" heading`);
        card.back.push(m[1].trim());
      } else if (/^\s*\|/.test(line)) { // table row: "| a | b |"; the first row is the header, "|---|---|" rows are skipped
        if (!card) throw new Error(`${file} line ${i + 1}: table before any "## card" heading`);
        const cells = line.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
        if (cells.every((c) => /^:?-+:?$/.test(c))) return;
        if (card.table && cells.length !== card.table[0].length) throw new Error(`${file} line ${i + 1}: table row has ${cells.length} cells, header has ${card.table[0].length}`);
        (card.table ||= []).push(cells);
      } else if (card && card.back.length && /^\s+\S/.test(line)) card.back[card.back.length - 1] += " " + line.trim();
      else throw new Error(`${file} line ${i + 1}: unexpected line "${line.slice(0, 40)}"`);
    });
    cards.forEach((c) => { if (!c.back.length && !c.table) throw new Error(`${file}: card "${c.front}" has no bullets or table`); });
    return cards;
  }

  const LEVELS = { basics: "Basics", mastery: "Mastery", tutorial: "Tutorial", quiz: "Canvas quiz", paper: "Past paper", exam: "Test" };

  // Validates a quiz YAML object and converts it to the shape the UI uses.
  // Supported question items (see README):
  //   - multiple choice:  question + options[{text, correct?, explanation}]
  //   - multi-select:     same, plus "multiple: true" (one or more options marked correct)
  //   - open-ended:       question + answer (model answer) + optional points[] (self-graded in the UI)
  //   - scenario group:   scenario + questions[...]  (sub-questions share the scenario text)
  function normalizeQuiz(raw, id) {
    const file = `quizzes/${id}.yaml`;
    if (!raw || !Array.isArray(raw.questions)) throw new Error(`${file}: missing "questions" list`);
    if (!LEVELS[raw.level]) throw new Error(`${file}: level must be one of ${Object.keys(LEVELS).join(", ")}`);
    const out = [];
    const one = (q, where) => {
      if (!q || !q.question) throw new Error(`${where}: missing "question"`);
      if (q.options === undefined) {
        if (!q.answer) throw new Error(`${where}: open-ended question needs "answer" (the model answer)`);
        return { type: "open", text: q.question, kind: q.kind || "Open-ended", lecture: q.lecture, modelAnswer: String(q.answer), points: (q.points || []).map(String) };
      }
      if (!Array.isArray(q.options) || q.options.length < 2) throw new Error(`${where}: needs 2+ "options"`);
      const correct = q.options.map((o, j) => (o.correct ? j : -1)).filter((j) => j >= 0);
      q.options.forEach((o, j) => { if (!o.text || !o.explanation) throw new Error(`${where} option ${j + 1}: needs "text" and "explanation"`); });
      const base = { text: q.question, kind: q.kind, lecture: q.lecture, options: q.options.map((o) => String(o.text)), whys: q.options.map((o) => String(o.explanation)) };
      if (q.multiple) {
        if (!correct.length) throw new Error(`${where}: a "multiple: true" question needs at least one "correct: true"`);
        return { type: "multi", ...base, answers: correct };
      }
      if (correct.length !== 1) throw new Error(`${where}: exactly one option needs "correct: true" (found ${correct.length}); add "multiple: true" for select-all questions`);
      return { type: "mcq", ...base, answer: correct[0] };
    };
    raw.questions.forEach((item, i) => {
      const where = `${file} item ${i + 1}`;
      if (item && item.questions !== undefined) {
        if (!item.scenario || !Array.isArray(item.questions) || !item.questions.length) throw new Error(`${where}: a group needs "scenario" and a "questions" list`);
        const from = out.length + 1, to = out.length + item.questions.length;
        item.questions.forEach((q, j) => {
          const parsed = one(q, `${where} part ${j + 1}`);
          parsed.inGroup = true;
          if (j === 0) parsed.groupStart = { scenario: item.scenario, from, to };
          out.push(parsed);
        });
      } else out.push(one(item, where));
    });
    return { id, title: raw.title || id, level: raw.level, levelLabel: LEVELS[raw.level], desc: raw.description || "", questions: out };
  }


  // Multi-line text (scenarios, model answers): inline markdown, line breaks, and ``` fenced code blocks.
  const mdBlock = (src) => String(src).split(/^```[a-z]*\n?/m).map((part, i) =>
    i % 2 ? `<pre class="code"><code>${esc(part.replace(/\n$/, ""))}</code></pre>` : md(part.replace(/^\n|\n$/g, "")).replace(/\n/g, "<br>")).join("");

  // video.yaml: a narrated slideshow.  scenes: [{ type, heading?, say: [lines], reveal?: [line per unit], ...type fields }]
  // Each "say" line is spoken and shown as a subtitle; the scene's units (bullets, cards, steps...) appear
  // as the narration reaches them: unit i appears at line reveal[i] (default: line i, capped at the last line).
  const SCENES = {
    title: (s) => { need(s.title, "title"); return [s.title, s.subtitle].filter(Boolean).length; },
    bullets: (s) => list(s.items, "items", 1, 6),
    cards: (s) => { list(s.items, "items", 2, 4); s.items.forEach((c) => need(c && c.title, "items[].title")); return s.items.length; },
    flow: (s) => { list(s.steps, "steps", 2, 5); s.steps.forEach((c) => need(c && c.title, "steps[].title")); return s.steps.length; },
    compare: (s) => { ["left", "right"].forEach((k) => { need(s[k] && s[k].title, `${k}.title`); list(s[k].items, `${k}.items`, 1, 5); }); return 2; },
    formula: (s) => { need(s.formula, "formula"); return s.caption ? 2 : 1; },
    diagram: (s) => { need(/^diagrams\/[\w.-]+\.svg$/.test(s.src || ""), "src (diagrams/name.svg)"); return 1; },
  };
  let where = "";
  function need(ok, what) { if (!ok) throw new Error(`${where}: needs ${what}`); }
  function list(v, what, min, max) {
    need(Array.isArray(v) && v.length >= min && v.length <= max, `${what} (a list of ${min}–${max})`);
    return v.length;
  }
  const words = (t) => String(t).trim().split(/\s+/).filter(Boolean).length;
  // Estimated seconds for one narration line at 1x (bot voices speak ~160 words/min) plus a short pause.
  const lineSeconds = (t) => words(t) / 2.65 + 0.45;

  function normalizeVideo(raw, file = "video.yaml") {
    if (!raw || !Array.isArray(raw.scenes) || !raw.scenes.length) throw new Error(`${file}: missing "scenes" list`);
    const scenes = raw.scenes.map((s, i) => {
      where = `${file} scene ${i + 1}`;
      need(s && SCENES[s.type], `a type (${Object.keys(SCENES).join(", ")})`);
      const units = SCENES[s.type](s);
      need(Array.isArray(s.say) && s.say.length && s.say.every((l) => typeof l === "string" && l.trim()), `"say" (a list of narration lines)`);
      const reveal = s.reveal || Array.from({ length: units }, (_, k) => Math.min(k, s.say.length - 1));
      need(Array.isArray(reveal) && reveal.length === units && reveal.every((r) => Number.isInteger(r) && r >= 0 && r < s.say.length),
        `"reveal" with ${units} line numbers (0–${s.say.length - 1})`);
      return { ...s, say: s.say.map((l) => l.trim()), reveal };
    });
    const seconds = scenes.reduce((t, s) => t + s.say.reduce((a, l) => a + lineSeconds(l), 0) + 0.6, 0);
    return { title: raw.title || "", scenes, seconds, words: scenes.reduce((t, s) => t + s.say.reduce((a, l) => a + words(l), 0), 0) };
  }

  const api = { md, mdBlock, parseCards, normalizeQuiz, normalizeVideo, lineSeconds };
  if (typeof module !== "undefined") module.exports = api; else Object.assign(root, api);
})(typeof window !== "undefined" ? window : globalThis);
