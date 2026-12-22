const $ = (s) => document.querySelector(s);
const el = (tag, cls, html) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html !== undefined) e.innerHTML = html;
  return e;
};

/* ---------- Content loading (content/ folder: YAML + Markdown) ---------- */
let LECTURES = [];
let PARTS = []; // content/lectures.yaml "parts": a heading before lecture `from`
const partAt = (n) => PARTS.find((p) => p.from === n);
// Practice collections (sidebar "Practice"): content/<key>/<key>.yaml lists the sets in content/<key>/quizzes/.
// kinds: show each question's kind tag (in the tutorials it names the question and its lecture, e.g. "Q3 (b) · Lecture 2").
const PRACTICE = [
  // Tests tab: seven shorter tests (one after each part); the lecture of each question stays hidden behind "Show lecture"
  { key: "exams", tag: "TE", label: "Tests", back: "All Tests", time: "about 45 minutes",
    title: "Tests", desc: "Seven shorter tests, one per part of the course: **Test 1** covers Lectures 1–5, **Test 2** Lectures 6–10, **Test 3** Lectures 11–15, **Test 4** Lectures 16–19, **Test 5** Lectures 20–23, **Test 6** Lectures 24–26 and **Test 7** Lectures 27–29. Scenarios, Java code reviews, small calculations and \"which primitive?\" design questions, with an explanation for every answer. Aim for 70% or more." },
];
const PRACTICE_DATA = {}; // key -> loaded collection (missing if it failed to load)

async function fetchText(path) {
  const r = await fetch(path, { cache: "no-cache" }); // always revalidate, so edited content shows on a normal refresh
  if (!r.ok) throw new Error(`Could not load ${path} (${r.status})`);
  return r.text();
}

// Cached promise per key: a load already in flight (e.g. started by the homepage) is reused instead of fetched
// again, and a failed load is forgotten so the next visit retries.
function once(store, key, load) {
  if (!store[key]) store[key] = load().catch((e) => { delete store[key]; throw e; });
  return store[key];
}

// A lecture loads in parts so each tab only waits for what it shows: Recap needs the cards (+ diagrams),
// Quiz the quiz sets, Video the narration script. Parts fetch their files in parallel.
const lectures = {}; // n -> { data, parts }
async function loadLecture(n, need = ["cards", "quizzes", "video"]) {
  const dir = `content/lecture${n}`;
  if (!lectures[n]) lectures[n] = { data: { lecture: n, base: `#/lecture/${n}/quiz`, label: `Lecture ${n}`, key: `w${n}` }, parts: {} };
  const entry = lectures[n];
  // lecture.yaml (title + quiz list) downloads alongside the parts; only the quiz sets need to wait for it
  const metaReady = once(entry.parts, "meta", async () => jsyaml.load(await fetchText(`${dir}/lecture.yaml`)));
  const loaders = {
    cards: async () => {
      const cards = parseCards(await fetchText(`${dir}/cards.md`), `${dir}/cards.md`);
      await Promise.all(cards.filter((c) => c.fig).map(async (c) => { c.fig.svg = await fetchText(`${dir}/${c.fig.src}`); }));
      return cards;
    },
    quizzes: async () => Promise.all((await metaReady).quizzes.map(async (id) => normalizeQuiz(jsyaml.load(await fetchText(`${dir}/quizzes/${id}.yaml`)), id))),
    // Animated mini-lecture (Video tab): content/lectureN/video/ (lecture-video/player.js)
    video: async () => loadLectureVideo(n),
  };
  await Promise.all([metaReady.then((meta) => { entry.data.title = meta.title; }),
    ...need.map((part) => once(entry.parts, part, loaders[part]).then((v) => { entry.data[part] = v; }))]);
  return entry.data;
}

const practiceStore = {}; // key -> promise of the loaded collection
function loadPractice(p) {
  return once(practiceStore, (p.sources ? "tab:" : "") + p.key, async () => {
    if (p.sources) {
      // a source that fails to load is left out, so the other sources still show
      const parts = await Promise.all(p.sources.map((s) => loadPractice({ key: s.key }).catch(() => ({ quizzes: [] }))));
      const quizzes = parts.flatMap((d, i) => d.quizzes.map((q, j) => ({ ...q, src: p.sources[i].key, num: p.sources[i].num + (j + 1) })));
      return { ...p, cards: [], quizzes, base: `#/${p.key}` };
    }
    const meta = jsyaml.load(await fetchText(`content/${p.key}/${p.key}.yaml`));
    const quizzes = await Promise.all(meta.quizzes.map(async (id) => normalizeQuiz(jsyaml.load(await fetchText(`content/${p.key}/quizzes/${id}.yaml`)), id)));
    return { ...p, title: meta.title, desc: meta.description || "", cards: [], quizzes, base: `#/${p.key}` };
  });
}

const countQuestions = (d) => d.quizzes.reduce((n, q) => n + q.questions.length, 0);
// a test's short label: "Test 1 · Foundations & Symmetric Crypto", "Lectures 1–9", "30 questions"
const testMeta = (s) => {
  const ls = s.questions.map((q) => Number(q.lecture)).filter((n) => n > 0);
  const lo = Math.min(...ls), hi = Math.max(...ls);
  return { name: s.title.replace(/:\s*/, " · "), range: ls.length ? (lo === hi ? `Lecture ${lo}` : `Lectures ${lo}–${hi}`) : "", count: `${s.questions.length} questions` };
};

/* ---------- Progress: saved in localStorage under "crypto-progress-" (plus the older "crypto-<key>-<set>-best" scores) ----------
   crypto-progress-video-<n>         { max: furthest second played, dur, done }  done at >= 90% or the end
   crypto-progress-recap-<n>         { seen: [card indices], total, done }      done once the last card was reached
   crypto-progress-quiz-<key>-<set>  { level, answered, total, done, score, mcq, mcqTotal }  key = w<n> or exams; done when all answered */
const PROG = "crypto-progress-";
const readJSON = (k) => { try { return JSON.parse(localStorage.getItem(k)) || null; } catch (e) { return null; } };
const writeJSON = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage full or blocked */ } };
const storageKeys = () => { const out = []; for (let i = 0; i < localStorage.length; i++) out.push(localStorage.key(i)); return out; };
const ST_LABEL = { done: "done", progress: "in progress", none: "not started" };
const Progress = {
  video(n) {
    const p = readJSON(`${PROG}video-${n}`);
    if (p && p.done) return { state: "done", detail: "" };
    if (p && p.max > 0 && p.dur > 0) return { state: "progress", detail: Math.min(99, Math.floor((p.max / p.dur) * 100)) + "%" };
    return { state: "none", detail: "" };
  },
  recap(n) {
    const p = readJSON(`${PROG}recap-${n}`);
    if (p && p.done) return { state: "done", detail: "" };
    if (p && p.seen && p.seen.length) return { state: "progress", detail: `${p.seen.length}/${p.total}` };
    return { state: "none", detail: "" };
  },
  // a quiz set; for lectures it is found by level, so the home page needs no quiz files
  quiz(key, level, id) {
    let rec = null, best = null, setId = id;
    if (!setId) {
      const k = storageKeys().find((k) => k.startsWith(`${PROG}quiz-${key}-`) && (readJSON(k) || {}).level === level);
      if (k) setId = k.slice(`${PROG}quiz-${key}-`.length);
      else { const b = storageKeys().find((k) => k.startsWith(`crypto-${key}-${level}`) && k.endsWith("-best")); if (b) setId = b.slice(`crypto-${key}-`.length, -5); }
    }
    if (setId) { rec = readJSON(`${PROG}quiz-${key}-${setId}`); const b = localStorage.getItem(`crypto-${key}-${setId}-best`); best = b === null ? null : Number(b); }
    const out = (state, detail, extra) => ({ state, detail, ...extra });
    if (rec && rec.done) {
      const tot = rec.total, mcq = key === "exams" && rec.mcqTotal ? ` · MCQ ${rec.mcq}/${rec.mcqTotal}` : "";
      return out("done", `${rec.score}/${tot}` + (best !== null && best > rec.score ? ` · best ${best}` : ""), { mcq, score: rec.score, total: tot, best });
    }
    if (best !== null) return out("done", `best ${best}` + (rec && rec.total ? `/${rec.total}` : ""), { best }); // finished before tracking existed
    if (rec && rec.answered) return out("progress", `${rec.answered}/${rec.total}`, {});
    return out("none", "", {});
  },
  lecture(n) { return [["Video", this.video(n)], ["Recap", this.recap(n)], ["Basics", this.quiz(`w${n}`, "basics")], ["Mastery", this.quiz(`w${n}`, "mastery")]]; },
  lectureDone(n) { return this.lecture(n).every(([, s]) => s.state === "done"); },
  reset() {
    storageKeys().filter((k) => k.startsWith(PROG) || /^crypto-.+-best$/.test(k)).forEach((k) => localStorage.removeItem(k));
  },
};
// one compact indicator: an icon (empty / half / checked block) + label + optional score; status also in text for screen readers
const ST_ICON = {
  done: `<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="1.5" y="1.5" width="13" height="13" rx="2.5" class="f"/><path d="M4.6 8.3l2.3 2.3 4.5-4.9" class="c"/></svg>`,
  progress: `<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="1.5" y="1.5" width="13" height="13" rx="2.5" class="o"/><path d="M1.5 9h13v3a2.5 2.5 0 0 1-2.5 2.5H4A2.5 2.5 0 0 1 1.5 12z" class="h"/></svg>`,
  none: `<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="1.5" y="1.5" width="13" height="13" rx="2.5" class="o"/></svg>`,
};
const statusChip = (label, s, href) => {
  const text = `${label}: ${ST_LABEL[s.state]}${s.detail ? ", " + s.detail : ""}${s.mcq || ""}`;
  const inner = `${ST_ICON[s.state]}<span class="st-l">${label}</span>${s.detail ? `<span class="st-d">${s.detail}${s.mcq || ""}</span>` : ""}<span class="sr-only"> ${ST_LABEL[s.state]}</span>`;
  return href ? `<a class="st ${s.state}" href="${href}" title="${text}">${inner}</a>` : `<span class="st ${s.state}" title="${text}">${inner}</span>`;
};

// Video: the furthest point played (polled from the player's progress bar while it plays)
function trackVideo(n, dur) {
  const key = `${PROG}video-${n}`;
  const screen = document.querySelector(".lv-screen"), fill = document.querySelector(".lv-fill");
  if (!screen || !fill || !(dur > 0)) return;
  const poll = () => {
    const f = parseFloat(fill.style.width) / 100;
    if (!(f >= 0)) return;
    const atEnd = f >= 0.999, playing = !screen.classList.contains("paused");
    if (!playing && !atEnd) return;
    const p = readJSON(key) || { max: 0, dur, done: false };
    const next = { max: Math.max(p.max, f * dur), dur, done: p.done || f >= 0.9 || atEnd };
    if (next.max - p.max >= 0.5 || next.done !== p.done) writeJSON(key, next);
  };
  const timer = setInterval(poll, 1000);
  const prev = videoCleanup;
  videoCleanup = () => { poll(); clearInterval(timer); if (prev) prev(); };
}

/* ---------- Routing: #/ , #/lecture/5 (= video) , #/lecture/5/video , #/lecture/5/recap , #/lecture/5/quiz , #/lecture/5/quiz/<setId> , #/<practice key> , #/<practice key>/<setId> ---------- */
let navToken = 0; // bumped on every navigation; a page only renders if it is still the one the user asked for
const showLoading = (what) => { $("#content").innerHTML = `<p class="loading">Loading ${what}…</p>`; };

async function route() {
  await routeInner();
  // tab title: "<eyebrow> · <page title> · Cryptography for Programmers" (just the site name on the homepage)
  const h1 = $("#content h1"), eyebrow = $("#content .eyebrow");
  const parts = location.hash.length > 2 && h1 ? [eyebrow && eyebrow.textContent.trim(), h1.textContent.trim()].filter((x, i, a) => x && a.indexOf(x) === i) : [];
  document.title = [...parts, "Cryptography for Programmers"].join(" · ");
}

async function routeInner() {
  // the past exam used to have its own tab (#/past); it now lives in Mock Exams
  if (location.hash.startsWith("#/past")) { location.replace(location.hash.replace("#/past", "#/exams")); return; }
  const my = ++navToken, current = () => my === navToken;
  const [, kind, n, tab = "video", setId] = location.hash.split("/");
  const lec = kind === "lecture" ? Number(n) : 0;
  window.onkeydown = null;
  window.onresize = null;
  if (videoCleanup) { videoCleanup(); videoCleanup = null; }
  Voice.stop(); // a card or question still being read aloud stops when you leave the page
  const practice = PRACTICE.find((p) => p.key === kind);
  renderSidebar(practice ? practice.key + "/" : lec);
  $("#sidebar").classList.remove("open");
  $("#menu").setAttribute("aria-expanded", "false");
  window.scrollTo(0, 0);
  const tabs = $("#tabs");
  tabs.innerHTML = "";
  if (practice) {
    showLoading(practice.label);
    try { const d = await loadPractice(practice); if (current()) renderQuiz(d, n); }
    catch (e) { if (!current()) return; $("#content").innerHTML = `<h2>Could not load ${practice.label.toLowerCase()}</h2><pre class="err"></pre>`; $("#content .err").textContent = e.message; }
    return;
  }
  if (!lec) return renderHome();
  const info = LECTURES.find((x) => x.lecture === lec);
  if (!info || !info.ready) { $("#content").innerHTML = "<h2>Coming soon</h2>"; return; }
  [["video", "Video"], ["recap", "Recap"], ["quiz", "Quiz"]].forEach(([k, label]) => {
    const a = el("a", k === tab ? "active" : "", label);
    a.href = `#/lecture/${lec}/${k}`;
    tabs.append(a);
  });
  showLoading(`Lecture ${lec}`);
  try {
    const data = await loadLecture(lec, [tab === "quiz" ? "quizzes" : tab === "video" ? "video" : "cards"]);
    if (!current()) return;
    if (tab === "quiz") renderQuiz(data, setId);
    else if (tab === "video") {
      if (data.video) { renderLectureVideo(data, data.video); trackVideo(lec, data.video.L && data.video.L.duration); }
      else $("#content").innerHTML = "<h2>Video coming soon</h2>";
    }
    else renderRecap(data);
  } catch (e) {
    if (!current()) return;
    $("#content").innerHTML = `<h2>Could not load Lecture ${lec}</h2><pre class="err"></pre>`;
    $("#content .err").textContent = e.message + (location.protocol === "file:" ? "\n\nOpen the site through a local server (see README), not by double-clicking index.html." : "");
  }
}

function renderSidebar(active) {
  const nav = $("#lectures");
  nav.innerHTML = "";
  LECTURES.forEach((l) => {
    const p = partAt(l.lecture);
    if (p) nav.append(el("div", "nav-part", `<b>Part ${p.part}</b><span class="sep" aria-hidden="true"> · </span><span>${md(p.title)}</span>`));
    const done = l.ready && Progress.lectureDone(l.lecture);
    const a = el("a", "item " + (l.ready ? (l.lecture === active ? "active" : "") : "soon"), `<b>${String(l.lecture).padStart(2, "0")}</b><span>${md(l.title)}</span>` +
      (done ? `<i class="done-mark" title="Completed: video, recap and both quizzes">${ST_ICON.done}<span class="sr-only">(completed)</span></i>` : ""));
    if (l.ready) a.href = `#/lecture/${l.lecture}/video`;
    else a.title = "Coming soon";
    nav.append(a);
  });
  const practice = $("#exams");
  practice.innerHTML = "";
  PRACTICE.filter((p) => PRACTICE_DATA[p.key]).forEach((p) => {
    const a = el("a", "item" + (active === p.key + "/" ? " active" : ""), `<b>${p.tag}</b><span>${p.label}</span>`);
    a.href = `#/${p.key}`;
    practice.append(a);
  });
  $(".exams-label").hidden = !practice.children.length; // no "Practice" heading when there are no collections
  $(".brand").classList.toggle("active", !active);
}

/* ---------- Homepage: hero, course progress, lectures by Part (with status), tests ---------- */
function renderHome() {
  const root = $("#content");
  const ready = LECTURES.filter((l) => l.ready);
  const first = ready.length ? ready[0].lecture : 1;
  const exams = PRACTICE_DATA.exams;
  const tests = exams ? exams.quizzes.length : 0;
  const lp = Object.fromEntries(ready.map((l) => [l.lecture, Progress.lecture(l.lecture)]));
  const tp = exams ? exams.quizzes.map((s) => Progress.quiz("exams", s.level, s.id)) : [];
  const doneOf = (list) => list.filter((s) => s.state === "done").length;
  const kinds = ["Video", "Recap", "Basics", "Mastery"].map((k, i) => [k + (k === "Video" ? "s" : k === "Recap" ? "s" : ""), doneOf(ready.map((l) => lp[l.lecture][i][1])), ready.length]);
  if (exams) kinds.push(["Tests", doneOf(tp), tests]);
  const doneAll = kinds.reduce((n, k) => n + k[1], 0), totalAll = kinds.reduce((n, k) => n + k[2], 0);
  const pct = totalAll ? Math.round((doneAll / totalAll) * 100) : 0;
  const pad = (n) => String(n).padStart(2, "0");
  root.innerHTML = `
    <section class="hero">
      <div class="hero-text">
      <p class="eyebrow">Cryptography for Programmers</p>
      <h1>Crypto you can use,<br>one lecture at a time.</h1>
      <p class="lede">From Caesar ciphers to post-quantum: hashes, MACs, symmetric and authenticated encryption, passwords, key exchange, RSA, signatures, TLS, keys in production and ML-KEM. Light math, Java 21 examples, and where each idea shows up in everyday software. Every answer is explained.</p>
      <div class="cta"><a class="btn primary" href="#/lecture/${first}/video">Start Lecture ${first}</a>${exams ? `<a class="btn" href="#/exams">Take a Test</a>` : `<a class="btn" href="#/lecture/${first}/quiz">Try a quiz</a>`}</div>
      <div class="numbers"><div><b>${ready.length}</b><span>lectures</span></div><div><b id="n-c">…</b><span>recap cards</span></div><div><b id="n-q">…</b><span>quiz questions</span></div><div><b>${tests}</b><span>tests</span></div></div>
      </div>
      <div class="state" aria-hidden="true">${"32 88 31 e0 43 5a 31 37 f6 30 98 07 a8 8d a2 34".split(" ").map((x, i) => `<span${i % 5 === 0 ? ' class="k"' : ""}>${x}</span>`).join("")}<small>state · round 0</small></div>
    </section>
    <section class="progress-panel" aria-labelledby="prog-h">
      <div class="pp-head">
        <h2 id="prog-h" class="heading">Your progress</h2>
        <button class="link reset" type="button">Reset progress</button>
      </div>
      <div class="pp-main">
        <div class="pp-pct"><b>${pct}<small>%</small></b><span>${doneAll} of ${totalAll} items done</span></div>
        <div class="pp-bar" role="progressbar" aria-label="Course progress" aria-valuemin="0" aria-valuemax="${totalAll}" aria-valuenow="${doneAll}" aria-valuetext="${doneAll} of ${totalAll} items done"><i style="width:${pct}%"></i></div>
      </div>
      <ul class="pp-kinds">${kinds.map(([k, d, t]) => `<li><b>${d}<small>/${t}</small></b><span>${k}</span></li>`).join("")}</ul>
    </section>
    ${doneAll ? "" : `<section class="how">
      <div><span>01</span><b>Watch &amp; learn</b><p>A short animated video and concise recap cards per lecture.</p></div>
      <div><span>02</span><b>Practice</b><p>Warm up with Basics, then tackle Mastery: scenarios, small calculations and Java code reviews.</p></div>
      <div><span>03</span><b>Test</b><p>Five shorter tests: pick the right primitive, spot the bug, and explain why it's broken.</p></div>
    </section>`}
    <h2 class="heading">Lectures</h2>
    <div class="lecture-list"></div>
    ${exams ? `<h2 class="heading">Tests</h2>
    <div class="test-list">${exams.quizzes.map((s, i) => { const st = tp[i], m = testMeta(s); return `
      <div class="row trow">
        <div class="num">T${i + 1}</div>
        <div class="body"><h3>${md(m.name)}</h3><p class="meta-line">${[m.range, m.count, exams.time].filter(Boolean).join(" · ")}</p><div class="status">${statusChip("Status", st)}</div></div>
        <div class="go"><a class="btn${st.state === "done" ? "" : " primary"}" href="#/exams/${s.id}">${st.state === "done" ? "Retake" : st.state === "progress" ? "Restart" : "Start"}</a></div>
      </div>`; }).join("")}</div>` : ""}`;
  root.querySelector(".reset").onclick = () => {
    if (!confirm("Reset all progress? This clears video, recap, quiz and test progress and best scores on this device.")) return;
    Progress.reset();
    renderSidebar(0);
    renderHome();
  };
  const list = $(".lecture-list");
  let cards = 0, total = 0, loaded = 0;
  LECTURES.forEach((l) => {
    const p = partAt(l.lecture);
    if (p) {
      const ls = ready.filter((x) => x.lecture >= p.from && x.lecture <= p.to);
      const d = ls.reduce((n, x) => n + doneOf(lp[x.lecture].map((e) => e[1])), 0), t = ls.length * 4;
      list.append(el("h3", "part-head" + (t && d === t ? " complete" : ""), `<b>Part ${p.part}</b> · ${md(p.title)} <span class="range">Lectures ${p.from}–${p.to}</span>` +
        `<span class="pdone" title="${d} of ${t} items done"><i aria-hidden="true"><i style="width:${t ? (d / t) * 100 : 0}%"></i></i>${d}/${t}<span class="sr-only"> items done</span></span>`));
    }
    const row = el("div", "row" + (l.ready ? "" : " soon"));
    row.append(el("div", "num", pad(l.lecture)));
    const body = el("div", "body");
    body.append(el("h3", "", md(l.title)), el("p", "", md(l.summary || (l.ready ? "" : "Coming soon."))));
    row.append(body);
    if (l.ready) {
      const n = l.lecture, hrefs = [`#/lecture/${n}/video`, `#/lecture/${n}/recap`, `#/lecture/${n}/quiz`, `#/lecture/${n}/quiz`];
      body.append(el("div", "status", lp[n].map(([k, s], i) => statusChip(k, s, hrefs[i])).join("")));
      row.append(el("div", "go", `<a class="btn" href="#/lecture/${n}/video">Video</a><a class="btn" href="#/lecture/${n}/recap">Recap</a><a class="btn primary" href="#/lecture/${n}/quiz">Quiz</a>`));
      loadLecture(n, ["cards", "quizzes"]).then((d) => {
        // quiz chips link straight to their set once the set ids are known
        const chips = body.querySelectorAll(".status .st");
        ["basics", "mastery"].forEach((lvl, j) => { const s = d.quizzes.find((q) => q.level === lvl); if (s && chips[2 + j]) chips[2 + j].href = `#/lecture/${n}/quiz/${s.id}`; });
        cards += d.cards.length; total += countQuestions(d);
        if (++loaded === ready.length) { $("#n-c").textContent = cards; $("#n-q").textContent = total; }
      }).catch(() => {});
    }
    list.append(row);
  });
}

/* ---------- Read aloud: a "Listen" button that reads parts() with the voice (Voice in video.js) ----------
   A second click stops. The button is hidden while the voice is switched off (body.voice-off). */
function speakButton(parts, label = "Listen") {
  const b = el("button", "speak");
  const paint = (on) => {
    b.classList.toggle("on", on);
    b.innerHTML = icon(on ? "stop" : "voice") + `<span>${on ? "Stop" : label}</span>`;
    b.title = on ? "Stop reading" : "Read aloud";
    b.setAttribute("aria-pressed", on);
  };
  b.toggle = () => { if (b.classList.contains("on")) return Voice.stop(); if (Voice.read(parts(), () => paint(false))) paint(true); };
  b.onclick = (e) => { e.stopPropagation(); b.toggle(); };
  paint(false);
  return b;
}

/* ---------- Recap: one card at a time, grouped by topic ---------- */
function renderRecap(data) {
  const root = $("#content");
  root.innerHTML = "";
  const sections = [...new Set(data.cards.map((c) => c.section))];
  const bySection = sections.map((sec) => data.cards.filter((c) => c.section === sec));
  let pos = 0; // index into data.cards
  const secOf = (i) => sections.indexOf(data.cards[i].section);
  const firstOf = (si) => data.cards.indexOf(bySection[si][0]);

  root.append(el("p", "eyebrow", `Lecture ${data.lecture}`), el("h1", "page-title", md(data.title)));
  const chips = el("div", "jump");
  sections.forEach((sec, si) => {
    const b = el("button", "chip", md(sec));
    b.onclick = () => go(firstOf(si));
    chips.append(b);
  });
  const deck = el("div", "deck");
  const chevron = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  const prev = el("button", "arrow prev", chevron("M15 6l-6 6 6 6") + `<span class="lbl">Previous</span>`);
  const next = el("button", "arrow next", `<span class="lbl">Next</span>` + chevron("M9 6l6 6-6 6"));
  prev.setAttribute("aria-label", "Previous card");
  next.setAttribute("aria-label", "Next card");
  // Every card has the same height (set in CSS); longer cards scroll inside, with a fade hinting at more below.
  const wrap = el("div", "card-wrap");
  const card = el("article", "info big");
  card.tabIndex = 0;
  const fade = el("div", "fade", "Scroll for more ↓");
  // Read aloud: the title, then every bullet, table row and diagram, highlighting each part as it is read.
  const listen = speakButton(() => {
    const c = data.cards[pos], parts = [{ node: card.querySelector("h2"), text: c.front }];
    card.querySelectorAll(":scope > ul > li").forEach((li, i) => parts.push({ node: li, text: c.back[i] }));
    if (c.table) card.querySelectorAll("tbody tr").forEach((tr, i) => parts.push({ node: tr, text: c.table[i + 1].map((x, j) => `${c.table[0][j]}: ${x}`).join(". ") }));
    if (c.fig) parts.push({ node: card.querySelector("figure"), text: "Diagram: " + c.fig.alt });
    return parts;
  });
  // Clicking the card reads it (or stops); not when selecting text, using a link, scrolling a diagram
  // sideways (phones) or clicking the card's own scrollbar.
  card.addEventListener("click", (e) => {
    if (!Voice.on() || e.target.closest("a, button, .fig") || String(getSelection())) return;
    if (e.target === card && e.offsetX > card.clientWidth) return;
    listen.toggle();
  });
  wrap.append(card, fade, listen);
  deck.append(prev, wrap, next);
  // "more" only when real content (not just the bottom padding) is hidden below
  const updateFade = () => wrap.classList.toggle("more", card.scrollTop + card.clientHeight < card.scrollHeight - parseFloat(getComputedStyle(card).paddingBottom) - 2);
  // tables scroll sideways only when they truly don't fit (phones), not for sub-pixel rounding
  const fitTables = () => card.querySelectorAll(".tbl").forEach((t) => t.classList.toggle("wide", t.querySelector("table").scrollWidth > t.clientWidth + 1));
  card.onscroll = updateFade;
  const dots = el("div", "dots");
  const counter = el("div", "counter");
  root.append(chips, deck, dots, counter);

  function draw() {
    const c = data.cards[pos], si = secOf(pos);
    const reading = listen.classList.contains("on");
    if (reading) Voice.stop();
    [...chips.children].forEach((b, i) => b.classList.toggle("on", i === si));
    const chip = chips.children[si]; // keep the active topic visible when the chips scroll sideways (phones)
    if (chips.scrollWidth > chips.clientWidth) chips.scrollTo({ left: chip.offsetLeft - (chips.clientWidth - chip.offsetWidth) / 2, behavior: "smooth" });
    card.innerHTML = `<div class="tag">${md(c.section)}</div><h2>${md(c.front)}</h2>${c.back.length ? `<ul>${c.back.map((x) => `<li>${md(x)}</li>`).join("")}</ul>` : ""}` +
      (c.table ? `<div class="tbl"><table><thead><tr>${c.table[0].map((h) => `<th>${md(h)}</th>`).join("")}</tr></thead><tbody>` +
        c.table.slice(1).map((r) => `<tr>${r.map((x) => `<td>${md(x)}</td>`).join("")}</tr>`).join("") + `</tbody></table></div>` : "") +
      (c.fig ? `<figure class="fig" role="img" aria-label="${md(c.fig.alt).replace(/"/g, "&quot;")}">${c.fig.svg}</figure>` : "");
    dots.innerHTML = "";
    bySection[si].forEach((cc) => {
      const idx = data.cards.indexOf(cc);
      const d = el("button", "dot" + (idx === pos ? " on" : ""));
      d.title = cc.front.replace(/[*`]/g, "");
      d.setAttribute("aria-label", "Card " + (idx + 1));
      d.onclick = () => go(idx);
      dots.append(d);
    });
    counter.textContent = `Card ${pos + 1} of ${data.cards.length}`;
    const pk = `${PROG}recap-${data.lecture}`, pr = readJSON(pk) || { seen: [], done: false };
    if (!pr.seen.includes(pos) || (pos === data.cards.length - 1 && !pr.done)) {
      writeJSON(pk, { seen: [...new Set([...pr.seen, pos])].filter((i) => i < data.cards.length).sort((a, b) => a - b), total: data.cards.length, done: pr.done || pos === data.cards.length - 1 });
    }
    prev.disabled = pos === 0;
    next.disabled = pos === data.cards.length - 1;
    card.scrollTop = 0;
    fitTables();
    updateFade();
    if (reading) listen.toggle(); // moving to another card while listening reads the new card
  }
  function go(i) {
    i = Math.max(0, Math.min(data.cards.length - 1, i));
    if (i === pos && card.innerHTML) return; // same card (e.g. ← on the first one): keep reading, no redraw
    pos = i;
    draw();
  }
  prev.onclick = () => go(pos - 1);
  next.onclick = () => go(pos + 1);
  // Swipe left/right on the card (touch screens); diagrams scroll sideways on phones, so swipes there are ignored.
  let touch = null;
  card.addEventListener("touchstart", (e) => { touch = e.target.closest(".fig") ? null : { x: e.touches[0].clientX, y: e.touches[0].clientY }; }, { passive: true });
  card.addEventListener("touchend", (e) => {
    if (!touch) return;
    const dx = e.changedTouches[0].clientX - touch.x, dy = e.changedTouches[0].clientY - touch.y;
    touch = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > 1.5 * Math.abs(dy)) go(pos + (dx < 0 ? 1 : -1));
  });
  window.onresize = () => { fitTables(); updateFade(); };
  window.onkeydown = (e) => {
    if (e.target.tagName === "TEXTAREA") return;
    if (e.key === "ArrowRight") go(pos + 1);
    else if (e.key === "ArrowLeft") go(pos - 1);
  };
  draw();
}

/* ---------- Quiz ---------- */
const bestKey = (data, id) => `crypto-${(data.quizzes.find((s) => s.id === id) || {}).src || data.key}-${id}-best`;
const LEVEL_ORDER = ["basics", "mastery", "tutorial", "quiz", "exam", "paper"];

function renderQuiz(data, setId) {
  Voice.stop(); // "Retry this set" re-renders without going through route()
  const root = $("#content");
  root.innerHTML = "";
  const set = data.quizzes.find((s) => s.id === setId);
  if (!set && data.lecture) {
    // Lecture quiz tab: just two cards, Basics and Mastery (the first set of each level)
    root.append(el("h1", "sr-only", `Lecture ${data.lecture} quiz`));
    const duo = el("div", "duo");
    [["basics", "Basics"], ["mastery", "Mastery"]].forEach(([lvl, label]) => {
      const s = data.quizzes.find((x) => x.level === lvl);
      if (!s) return;
      const b = el("button", "level-card " + lvl, `<i class="glyph" aria-hidden="true"><i></i><i></i><i></i><i></i></i><span class="lc-title">${label}</span>`);
      b.onclick = () => (location.hash = `${data.base}/${s.id}`);
      duo.append(b);
    });
    root.append(duo);
    return;
  }
  if (!set && data.key === "exams") {
    // Tests tab: one card per test (name, lectures, questions, time, status)
    root.append(el("h1", "page-title", "Tests"), el("p", "sub meta-line", `${data.quizzes.length} tests · ${data.time} each`));
    const grid = el("div", "tests");
    data.quizzes.forEach((s, i) => {
      const m = testMeta(s), st = Progress.quiz("exams", s.level, s.id);
      const a = el("a", "test-card " + st.state, `<span class="tnum">T${i + 1}</span><h2>${md(m.name)}</h2>` +
        `<p class="meta-line">${[m.range, m.count, data.time].filter(Boolean).join(" · ")}</p><div class="status">${statusChip("Status", st)}</div>`);
      a.href = `${data.base}/${s.id}`;
      grid.append(a);
    });
    root.append(grid);
    return;
  }
  if (!set) {
    root.append(el("p", "eyebrow", data.label), el("h1", "page-title", data.lecture ? "Quiz" : md(data.title)),
      el("p", "sub", data.desc ? md(data.desc) : "Pick a set. Explanations appear after each answer."));
    LEVEL_ORDER.forEach((lvl) => {
      const sets = data.quizzes.filter((s) => s.level === lvl);
      if (!sets.length) return;
      if (data.lecture) root.append(el("h2", "section", sets[0].levelLabel));
      else if (data.sources) root.append(el("h2", "section", { quiz: "Canvas Quizzes", exam: "Mock Exams", paper: "Past Final Exam (AY2025/26 Sem 2)" }[lvl] || sets[0].levelLabel));
      else root.append(el("h2", "section", `${sets.length} ${sets[0].levelLabel.toLowerCase()}${sets.length === 1 ? "" : "s"}`));
      const grid = el("div", "sets");
      sets.forEach((s) => {
        const best = localStorage.getItem(bestKey(data, s.id));
        const kinds = [];
        if (s.questions.some((q) => q.inGroup)) kinds.push("case studies");
        if (s.questions.some((q) => q.type === "open")) kinds.push("open-ended");
        if (s.questions.some((q) => q.type === "multi")) kinds.push("select-all");
        const b = el("button", "set " + s.level, `<h3>${md(s.title)}</h3><p>${md(s.desc)}</p>` +
          `<div class="meta">${s.questions.length} questions${kinds.length ? " · " + kinds.join(" · ") : ""}</div>` +
          (best ? `<div class="best">Best score ${best}/${s.questions.length}</div>` : ""));
        b.onclick = () => (location.hash = `${data.base}/${s.id}`);
        grid.append(b);
      });
      root.append(grid);
    });
    return;
  }

  const total = set.questions.length;
  let answered = 0, correct = 0;
  const score = el("div", "score");
  const back = el("button", "link", data.lecture ? "← All sets" : `← ${data.back}`);
  back.onclick = () => (location.hash = data.base);
  const status = el("span", "", "");
  const row = el("div", "row");
  row.append(back, status);
  const bar = el("div", "bar", "<i></i>");
  score.append(row, bar);
  if (data.key === "exams") { // tests: a short header (name, lectures, count), then the questions
    const m = testMeta(set);
    root.append(el("p", "eyebrow", data.label), el("h1", "page-title", md(m.name)), el("p", "sub meta-line", [m.range, m.count, data.time].filter(Boolean).join(" · ")), score);
  } else root.append(el("p", "eyebrow", data.lecture ? `${data.label} · ${set.levelLabel}` : data.label), el("h1", "page-title", md(set.title)), el("p", "sub", md(set.desc)), score);
  const updateStatus = () => {
    status.textContent = `${answered} of ${total} answered · ${correct} correct`;
    bar.firstChild.style.width = (answered / total) * 100 + "%";
  };
  updateStatus();

  const pkey = `${PROG}quiz-${set.src || data.key}-${set.id}`;
  const mcqTotal = set.questions.filter((q) => q.type !== "open").length;
  let mcqCorrect = 0;
  const record = (ok, q) => {
    if (ok) correct++;
    if (ok && q && q.type !== "open") mcqCorrect++;
    answered++;
    updateStatus();
    // progress: answered so far; the last finished score stays until this attempt is finished
    const prev = readJSON(pkey) || {};
    writeJSON(pkey, { ...prev, level: set.level, total, answered, mcqTotal,
      ...(answered === total ? { done: true, score: correct, mcq: mcqCorrect } : {}) });
    if (answered === total) finish();
  };

  set.questions.forEach((q, qi) => {
    if (q.groupStart) {
      const g = q.groupStart;
      const examLike = data.key === "exams" || set.src === "papers";
      root.append(el("div", "scenario", `<div class="tag">${examLike ? "Test scenario" : "Case study"} · ${g.from === g.to ? "item " + g.from : `items ${g.from}–${g.to}`}</div>${mdBlock(g.scenario)}`));
    }
    const box = el("div", "q" + (q.inGroup ? " grouped" : ""));
    const head = el("div", "qhead", `<span class="qnum">${qi + 1}</span>` +
      // tags: topic/source in lecture quizzes, question + lecture in the tutorials, lecture number in the Canvas quizzes; none in past papers or Mock Exams (hints)
      (q.kind && (data.lecture || data.kinds || set.src === "quizzes") ? `<span class="kind">${md(q.kind)}</span>` : "") +
      (q.type === "multi" ? `<span class="kind multi">Select all that apply</span>` : ""));
    // Mock Exams and past papers hide which lecture a question is from (it is a hint); one tap reveals it
    if (q.lecture && (data.key === "exams" || set.src === "papers")) {
      const reveal = el("button", "kind reveal", "Show lecture");
      reveal.title = "Reveal which lecture this question is from";
      reveal.onclick = () => reveal.replaceWith(el("span", "kind", `Lecture ${q.lecture}`));
      head.append(reveal);
    }
    box.append(head, el("h2", "", mdBlock(q.text)));
    // Read aloud: the question, then each option (or the model answer once it is shown)
    head.append(speakButton(() => {
      const parts = [{ node: box.querySelector("h2"), text: q.text }];
      if (q.options) box.querySelectorAll(".opt").forEach((b, oi) => parts.push({ node: b, text: `Option ${String.fromCharCode(65 + oi)}. ${q.options[oi]}` }));
      const model = box.querySelector(".model");
      if (model && !model.hidden) parts.push({ node: model, text: "Model answer. " + q.modelAnswer + (q.points.length ? " A strong answer mentions: " + q.points.join(". ") : "") });
      return parts;
    }));
    if (q.type === "open") {
      const ta = el("textarea");
      ta.placeholder = "Write your answer here (optional), then reveal the model answer…";
      ta.rows = 4;
      const reveal = el("button", "btn primary", "Show model answer");
      const model = el("div", "model");
      model.hidden = true;
      model.innerHTML = `<div class="tag">Model answer</div><p>${mdBlock(q.modelAnswer)}</p>` +
        (q.points.length ? `<div class="tag">A strong answer mentions</div><ul>${q.points.map((p) => `<li>${md(p)}</li>`).join("")}</ul>` : "");
      const grade = el("div", "grade");
      grade.hidden = true;
      grade.append(el("span", "", "How did you do?"));
      const got = el("button", "btn", "✓ I got it"), missed = el("button", "btn", "✗ I missed it");
      grade.append(got, missed);
      reveal.onclick = () => { model.hidden = false; grade.hidden = false; reveal.disabled = true; };
      const mark = (ok) => { if (box.classList.contains("done")) return; box.classList.add("done", ok ? "self-ok" : "self-bad"); grade.innerHTML = ok ? "<b>Marked as correct</b>" : "<b>Marked for review</b>"; record(ok, q); };
      got.onclick = () => mark(true);
      missed.onclick = () => mark(false);
      box.append(ta, reveal, model, grade);
      root.append(box);
      return;
    }
    if (q.type === "multi") {
      const picked = new Set();
      const check = el("button", "btn primary", "Check answer");
      check.disabled = true;
      const opts = q.options.map((o, oi) => {
        const ok = q.answers.includes(oi);
        const b = el("button", "opt pick", `<span class="ltr">${String.fromCharCode(65 + oi)}</span><span class="body">${md(o)}<div class="why">${ok ? "<b>Correct option.</b> " : "<b>Not correct.</b> "}${md(q.whys[oi])}</div></span>`);
        b.onclick = () => {
          if (box.classList.contains("done")) return;
          picked.has(oi) ? picked.delete(oi) : picked.add(oi);
          b.classList.toggle("picked", picked.has(oi));
          check.disabled = !picked.size;
        };
        return b;
      });
      const verdict = el("div", "verdict");
      check.onclick = () => {
        if (box.classList.contains("done")) return;
        box.classList.add("done");
        check.hidden = true;
        let allRight = true;
        opts.forEach((b, oi) => {
          const ok = q.answers.includes(oi), sel = picked.has(oi);
          if (ok) b.classList.add("correct");
          if (ok && !sel) { b.classList.add("missed"); allRight = false; }
          if (!ok && sel) { b.classList.add("wrong"); allRight = false; }
        });
        verdict.innerHTML = allRight ? "<b>All correct.</b>" : `<b>Not quite.</b> The correct set is ${q.answers.map((i) => String.fromCharCode(65 + i)).join(", ")}.`;
        record(allRight, q);
      };
      box.append(...opts, check, verdict);
      root.append(box);
      return;
    }
    const buttons = q.options.map((o, oi) => {
      const b = el("button", "opt", `<span class="ltr">${String.fromCharCode(65 + oi)}</span><span class="body">${md(o)}<div class="why">${oi === q.answer ? "<b>Correct.</b> " : "<b>Not quite.</b> "}${md(q.whys[oi])}</div></span>`);
      b.onclick = () => {
        if (box.classList.contains("done")) return;
        box.classList.add("done");
        buttons[q.answer].classList.add("correct");
        if (oi !== q.answer) b.classList.add("wrong");
        record(oi === q.answer, q);
      };
      return b;
    });
    box.append(...buttons);
    root.append(box);
  });

  function finish() {
    const key = bestKey(data, set.id);
    if (correct > Number(localStorage.getItem(key) || -1)) localStorage.setItem(key, correct);
    const r = el("div", "result", `<div class="big">${correct}<small> / ${total}</small></div><p>${
      correct === total ? "Perfect score." : correct >= total * 0.7 ? "Solid. Read the explanations for the ones you missed." : "Worth another pass: revisit the recap, then retry."}</p>`);
    const again = el("button", "btn primary", "Retry this set");
    again.onclick = () => renderQuiz(data, set.id);
    const more = el("button", "btn", data.lecture ? "All sets" : data.back);
    more.onclick = () => (location.hash = data.base);
    const actions = el("div", "actions");
    actions.append(again, more);
    r.append(actions);
    root.append(r);
    r.scrollIntoView({ behavior: "smooth" });
  }
}

(async function init() {
  try {
    const LY = jsyaml.load(await fetchText("content/lectures.yaml"));
    LECTURES = LY.lectures;
    PARTS = LY.parts || [];
    await Promise.all(PRACTICE.map((p) => loadPractice(p).then((d) => { PRACTICE_DATA[p.key] = d; }).catch(() => {})));
  } catch (e) {
    $("#content").textContent = e.message + (location.protocol === "file:" ? " — open the site through a local server (see README)." : "");
    return;
  }
  window.addEventListener("hashchange", route);
  $("#menu").onclick = () => $("#menu").setAttribute("aria-expanded", $("#sidebar").classList.toggle("open"));
  // Desktop: hide/show the sidebar; the choice is remembered.
  const setNav = (hidden) => {
    document.body.classList.toggle("nav-hidden", hidden);
    localStorage.setItem("crypto-nav", hidden ? "hidden" : "shown");
  };
  $("#collapse").onclick = () => { setNav(true); $("#reopen").focus(); };
  $("#reopen").onclick = () => { setNav(false); $("#collapse").focus(); };
  $("#theme").onclick = () => {
    const t = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = t;
    localStorage.setItem("crypto-theme", t);
  };
  // The voice is always on by default (no sidebar switch); clear an "off" saved by an older version of the site.
  if (localStorage.getItem("crypto-video-voice") === "off") localStorage.removeItem("crypto-video-voice");
  const paintVoice = () => document.body.classList.toggle("voice-off", !Voice.on());
  document.addEventListener("voicechange", paintVoice);
  paintVoice();
  route();
})();
