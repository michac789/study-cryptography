/* ---------- Video tab: a narrated, animated slideshow per lecture (content/lectureN/video.yaml) ----------
   The voice is the browser's own speech synthesis (no audio files). Each narration line is spoken and shown
   as a subtitle; scene units (bullets, cards, steps...) fade in as their line starts. Without a usable voice
   (or with the voice switched off) the player times each line from its word count instead. */

// How the bot voice should say terms the subtitles write differently.
const SPEAK = [
  [/\bIaaS\b/g, "I-A-A-S"], [/\bPaaS\b/g, "pass"], [/\bSaaS\b/g, "sass"], [/\bFaaS\b/g, "fass"],
  [/\bXaaS\b/g, "X-A-A-S"], [/\bCaaS\b/g, "C-A-A-S"], [/\bCapex\b/gi, "cap-ex"], [/\bOpex\b/gi, "op-ex"],
  [/\bk-means\b/gi, "K-means"], [/\bVMs\b/g, "V-Ms"], [/\bVM\b/g, "V-M"], [/\bNIST\b/g, "nist"], [/\bNoSQL\b/g, "no sequel"], [/\bSQL\b/g, "sequel"], [/\bRDDs\b/g, "R-D-Ds"], [/\bRDD\b/g, "R-D-D"], [/\bHDFS\b/g, "H-D-F-S"],
  [/```[\s\S]*?```/g, " (code shown on screen) "], [/σ/g, "sigma"],
  [/\b(\d+)U\b/g, "$1 U"], [/→/g, " to "], [/×/g, " times "], [/(\d)–(\d)/g, "$1 to $2"], [/[*`]/g, ""],
];
const speakText = (t) => SPEAK.reduce((s, [re, to]) => s.replace(re, to), t);

const Voice = {
  ok: typeof window !== "undefined" && "speechSynthesis" in window && "SpeechSynthesisUtterance" in window,
  voice: null,
  pick() {
    if (!this.ok) return;
    const en = speechSynthesis.getVoices().filter((v) => /^en([-_]|$)/i.test(v.lang));
    const prefer = [/Samantha/, /Google UK English Female/, /Google US English/, /Microsoft (Aria|Jenny|Libby|Sonia)/, /Serena/, /Karen/, /Daniel/];
    for (const re of prefer) { const v = en.find((x) => re.test(x.name)); if (v) return (this.voice = v); }
    this.voice = en.find((v) => v.localService) || en[0] || null;
  },
};
if (Voice.ok) { Voice.pick(); speechSynthesis.addEventListener("voiceschanged", () => Voice.pick()); }

/* ---------- Read aloud (Recap cards, quiz questions) and the site-wide voice switch ----------
   The voice is on by default (the sidebar switch was removed); this player's voice button can still turn it
   off; a "voicechange" event on document tells open pages to repaint. */
const VOICE_KEY = "crypto-video-voice";
Object.assign(Voice, {
  job: 0, timer: null, node: null, onDone: null,
  on() { return this.ok && localStorage.getItem(VOICE_KEY) !== "off"; },
  setOn(on) {
    localStorage.setItem(VOICE_KEY, on ? "on" : "off");
    if (!on) this.stop();
    document.dispatchEvent(new Event("voicechange"));
  },
  // Reads parts [{ node, text }] one after another; the part being read gets the class "speaking".
  // onDone runs once reading ends or is stopped. Returns false (and reads nothing) while the voice is off.
  read(parts, onDone) {
    this.stop();
    if (!this.on() || !parts.length) return false;
    const my = this.job, rate = Number(localStorage.getItem("crypto-video-speed")) || 1;
    this.onDone = onDone;
    // iOS only allows speech that starts inside a tap; a silent utterance now unlocks the later (timed) ones.
    const unlock = new SpeechSynthesisUtterance(" "); unlock.volume = 0; speechSynthesis.speak(unlock);
    const step = (i) => {
      if (my !== this.job) return;
      clearTimeout(this.timer);
      if (i === parts.length) return this.stop();
      const { node, text } = parts[i];
      this.mark(node);
      const ut = new SpeechSynthesisUtterance(speakText(text));
      ut.rate = rate;
      if (this.voice) { ut.voice = this.voice; ut.lang = this.voice.lang; } else ut.lang = "en-GB";
      let done = false;
      const next = () => { if (!done && my === this.job) { done = true; clearTimeout(this.timer); this.timer = setTimeout(() => step(i + 1), 150); } };
      ut.onend = ut.onerror = next;
      this.timer = setTimeout(() => { // speaking right after cancel() is dropped by some browsers
        if (my !== this.job) return;
        speechSynthesis.speak(ut);
        this.timer = setTimeout(() => { speechSynthesis.cancel(); next(); }, (lineSeconds(text) / rate * 2 + 4) * 1000); // watchdog: some engines never fire "end"
      }, 60);
    };
    step(0);
    return true;
  },
  stop() {
    this.job++;
    clearTimeout(this.timer); this.timer = null;
    this.mark(null);
    // only cancel real speech: cancelling right before read()'s iOS unlock utterance can make the browser drop it
    if (this.ok && (speechSynthesis.speaking || speechSynthesis.pending)) speechSynthesis.cancel();
    const done = this.onDone;
    this.onDone = null;
    if (done) done();
  },
  mark(node) {
    if (this.node) this.node.classList.remove("speaking");
    this.node = node;
    if (node) { node.classList.add("speaking"); node.scrollIntoView({ block: "nearest", behavior: "smooth" }); }
  },
});

const ICON = {
  play: '<path d="M8 5.5v13l11-6.5z" fill="currentColor" stroke="none"/>',
  pause: '<path d="M8 5h3v14H8zM13 5h3v14h-3z" fill="currentColor" stroke="none"/>',
  prev: '<path d="M6 5v14M19 5l-10 7 10 7z"/>',
  next: '<path d="M18 5v14M5 5l10 7-10 7z"/>',
  replay: '<path d="M4 12a8 8 0 1 0 3-6.2M4 4v4.5h4.5"/>',
  cc: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10.5 10.2a2.4 2.4 0 1 0 0 3.6M17 10.2a2.4 2.4 0 1 0 0 3.6"/>',
  voice: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>',
  mute: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/>',
  stop: '<rect x="7" y="7" width="10" height="10" rx="1.5" fill="currentColor" stroke="none"/>',
  full: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  arrow: '<path d="M4 12h15M13 6l6 6-6 6"/>',
};
const icon = (name) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[name]}</svg>`;
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;
const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5];

let videoCleanup = null; // set while the video tab is open; route() calls it when leaving

function renderVideo(data) {
  const v = data.video, root = $("#content");
  root.innerHTML = "";
  const store = (k, d) => localStorage.getItem("crypto-video-" + k) ?? d;
  const save = (k, val) => localStorage.setItem("crypto-video-" + k, val);
  let speed = Number(store("speed", 1)), cc = store("cc", "on") === "on", voiceOn = Voice.on();
  if (!SPEEDS.includes(speed)) speed = 1;

  // Flat timeline of narration lines (estimated seconds at 1x) for the progress bar and clock.
  const lines = [];
  let total = 0;
  v.scenes.forEach((s, si) => s.say.forEach((text, li) => {
    const dur = lineSeconds(text) + (li === s.say.length - 1 ? 0.6 : 0);
    lines.push({ si, li, t0: total, dur });
    total += dur;
  }));
  const lineAt = (si, li) => lines.find((x) => x.si === si && x.li === li);

  root.append(el("p", "eyebrow", `Lecture ${data.lecture} · Video`), el("h1", "page-title", md(data.title)));

  const player = el("div", "player");
  const screen = el("div", "screen"); // stage + subtitles (over the slide on wide screens, below it on phones)
  const stage = el("div", "stage");
  const subs = el("div", "subs");
  const cover = el("button", "cover", `<span class="big-play">${icon("play")}</span><b>Play overview</b><small>${clock(total)} · narrated by your device's voice</small>`);
  cover.setAttribute("aria-label", "Play the video");
  stage.append(cover);
  screen.append(stage, subs);
  const ctrls = el("div", "vctrls");
  const btn = (name, label, cls = "") => { const b = el("button", "vbtn " + cls, icon(name)); b.setAttribute("aria-label", label); b.title = label; return b; };
  const bPrev = btn("prev", "Previous scene (←)"), bPlay = btn("play", "Play (space)", "main"), bNext = btn("next", "Next scene (→)");
  const bar = el("div", "vbar", `<i></i>`);
  bar.setAttribute("role", "slider"); bar.setAttribute("aria-label", "Seek"); bar.setAttribute("aria-valuemin", 0); bar.setAttribute("aria-valuemax", 100); bar.tabIndex = 0;
  v.scenes.forEach((s, si) => { if (si) { const t = el("span", "tick"); t.style.left = (lineAt(si, 0).t0 / total) * 100 + "%"; bar.append(t); } });
  const time = el("span", "vtime");
  const speedSel = el("select", "vspeed", SPEEDS.map((x) => `<option value="${x}">${x}×</option>`).join(""));
  speedSel.value = String(speed); speedSel.setAttribute("aria-label", "Playback speed"); speedSel.title = "Playback speed";
  const bCC = btn("cc", "Subtitles (c)", "toggle"), bVoice = btn(voiceOn ? "voice" : "mute", "Voice (m)", "toggle");
  const bFull = btn("full", "Full screen (f)");
  if (!Voice.ok) { bVoice.disabled = true; bVoice.title = "This browser has no speech voice; subtitles are timed instead"; }
  const canFull = document.fullscreenEnabled || document.webkitFullscreenEnabled;
  ctrls.append(bPrev, bPlay, bNext, bar, time, speedSel, bCC, bVoice);
  if (canFull) ctrls.append(bFull);
  player.append(screen, ctrls);
  const chapters = el("ol", "chapters");
  v.scenes.forEach((s, si) => {
    const li = el("li", "", `<button><span>${md(s.heading || s.title)}</span><small>${clock(lineAt(si, 0).t0)}</small></button>`);
    li.firstChild.onclick = () => { start(); seek(lineAt(si, 0)); };
    chapters.append(li);
  });
  root.append(player, el("h2", "section", "Scenes"), chapters);

  /* ----- scene rendering ----- */
  let sc = -1, ln = 0, slide = null, playing = false, started = false, token = 0, timers = [];
  const u = (cls, html) => el("div", "u " + cls, html);
  function build(s) {
    const box = el("div", "slide " + s.type);
    if (s.type !== "title") box.append(el("div", "vtag", md(`Lecture ${data.lecture} · ${data.title}`)));
    if (s.heading && s.type !== "title") box.append(el("h3", "vh", md(s.heading)));
    const body = el("div", "vbody");
    if (s.type === "title") body.append(u("vtitle", md(s.title)), ...(s.subtitle ? [u("vsubtitle", md(s.subtitle))] : []));
    if (s.type === "bullets") { const ul = el("ul", "vlist"); s.items.forEach((t) => ul.append(el("li", "u", md(t)))); body.append(ul); }
    if (s.type === "cards") { const g = el("div", "vcards n" + s.items.length); s.items.forEach((c) => g.append(u("vcard", `<b>${md(c.title)}</b>${c.text ? `<span>${md(c.text)}</span>` : ""}`))); body.append(g); }
    if (s.type === "flow") {
      const f = el("div", "vflow");
      s.steps.forEach((c, i) => f.append(u("vstep", (i ? `<i class="varrow">${icon("arrow")}</i>` : "") + `<div><b>${md(c.title)}</b>${c.text ? `<span>${md(c.text)}</span>` : ""}</div>`)));
      body.append(f);
    }
    if (s.type === "compare") {
      const c = el("div", "vcompare");
      ["left", "right"].forEach((k) => c.append(u("vcol " + k, `<b>${md(s[k].title)}</b><ul>${s[k].items.map((t) => `<li>${md(t)}</li>`).join("")}</ul>`)));
      body.append(c);
    }
    if (s.type === "formula") body.append(u("vformula", md(s.formula)), ...(s.caption ? [u("vcaption", md(s.caption))] : []));
    if (s.type === "diagram") body.append(u("vfig fig", s.svg || ""));
    box.append(body);
    return box;
  }
  function showScene(i) {
    if (i === sc) return;
    sc = i;
    const next = build(v.scenes[i]);
    next.classList.add("enter");
    stage.insertBefore(next, stage.firstChild);
    const old = slide;
    slide = next;
    setTimeout(() => next.classList.remove("enter"), 30);
    if (old) { old.classList.add("leave"); setTimeout(() => old.remove(), 450); }
    [...chapters.children].forEach((c, k) => c.classList.toggle("on", k === i));
  }
  function showLine() {
    const s = v.scenes[sc];
    const units = slide.querySelectorAll(".u");
    const latest = Math.max(...s.reveal.filter((r) => r <= ln));
    units.forEach((n, k) => { n.classList.toggle("in", s.reveal[k] <= ln); n.classList.toggle("now", s.reveal[k] === latest && units.length > 1); });
    // diagram parts marked data-line="N" appear when narration line N starts
    slide.querySelectorAll(".vfig [data-line]").forEach((n) => n.classList.toggle("later", Number(n.dataset.line) > ln));
    subs.innerHTML = cc ? `<span>${md(s.say[ln])}</span>` : "";
    const at = lineAt(sc, ln);
    bar.firstChild.style.width = (at.t0 / total) * 100 + "%";
    bar.setAttribute("aria-valuenow", Math.round((at.t0 / total) * 100));
    bar.setAttribute("aria-valuetext", clock(at.t0));
    time.textContent = `${clock(at.t0)} / ${clock(total)}`; // always in 1x time, like a normal video player
    bPrev.disabled = sc === 0 && ln === 0;
    bNext.disabled = sc === v.scenes.length - 1;
    player.classList.toggle("last", bNext.disabled); // no click-to-advance on the last scene
  }

  /* ----- playback ----- */
  const later = (fn, ms) => timers.push(setTimeout(fn, ms));
  function silence() {
    token++;
    timers.forEach(clearTimeout); timers = [];
    if (Voice.ok) speechSynthesis.cancel();
  }
  function speak() {
    silence();
    const my = token, text = v.scenes[sc].say[ln];
    const est = lineSeconds(text) / speed;
    const done = () => { if (my === token && playing) { timers.forEach(clearTimeout); timers = []; later(advance, 220 / speed); } };
    if (voiceOn) {
      const ut = new SpeechSynthesisUtterance(speakText(text));
      ut.rate = speed;
      if (Voice.voice) { ut.voice = Voice.voice; ut.lang = Voice.voice.lang; } else ut.lang = "en-GB";
      ut.onend = ut.onerror = done;
      later(() => { if (my === token) speechSynthesis.speak(ut); }, 60); // speaking right after cancel() is dropped by some browsers
      later(done, (est * 2 + 4) * 1000); // watchdog: some engines never fire "end"
    } else later(done, est * 1000);
  }
  function advance() {
    if (ln < v.scenes[sc].say.length - 1) { ln++; showLine(); speak(); }
    else if (sc < v.scenes.length - 1) { ln = 0; showScene(sc + 1); showLine(); silence(); later(speak, 450); }
    else finish();
  }
  function setPlaying(p) {
    playing = p;
    bPlay.innerHTML = icon(p ? "pause" : "play");
    bPlay.setAttribute("aria-label", p ? "Pause (space)" : "Play (space)"); bPlay.title = bPlay.getAttribute("aria-label");
    player.classList.toggle("playing", p);
  }
  function start() {
    if (started) return;
    started = true;
    player.classList.add("started");
    // iOS only allows speech that starts inside a tap; a silent utterance now unlocks the later (timed) ones.
    if (Voice.ok) { const unlock = new SpeechSynthesisUtterance(" "); unlock.volume = 0; speechSynthesis.speak(unlock); }
    cover.remove();
    player.querySelector(".endcard")?.remove();
  }
  function play() { start(); player.querySelector(".endcard")?.remove(); setPlaying(true); speak(); }
  function pause() { setPlaying(false); silence(); }
  const toggle = () => (playing ? pause() : play());
  function seek(at) {
    player.querySelector(".endcard")?.remove();
    silence();
    ln = at.li;
    showScene(at.si);
    showLine();
    if (playing) later(speak, 120);
  }
  function finish() {
    setPlaying(false); silence();
    bar.firstChild.style.width = "100%";
    time.textContent = `${clock(total)} / ${clock(total)}`;
    const end = el("div", "endcard", `<b>That's the overview of Lecture ${data.lecture}.</b>`);
    const again = el("button", "btn", icon("replay") + " Replay");
    again.onclick = () => { seek(lines[0]); play(); };
    end.append(again, Object.assign(el("a", "btn primary", "Read the recap"), { href: `#/lecture/${data.lecture}/recap` }),
      Object.assign(el("a", "btn", "Take a quiz"), { href: `#/lecture/${data.lecture}/quiz` }));
    stage.append(end);
  }

  /* ----- controls ----- */
  cover.onclick = play;
  bPlay.onclick = toggle;
  // Clicking the slide moves on like the → arrow (as in a slideshow); pausing is the play button or space.
  screen.addEventListener("click", (e) => { if (started && e.target.closest(".slide, .subs")) bNext.click(); });
  bPrev.onclick = () => { start(); seek(ln > 0 ? lineAt(sc, 0) : lineAt(Math.max(0, sc - 1), 0)); };
  bNext.onclick = () => { start(); if (sc < v.scenes.length - 1) seek(lineAt(sc + 1, 0)); };
  const seekTo = (frac) => { start(); const t = frac * total; seek([...lines].reverse().find((x) => x.t0 <= t + 0.01) || lines[0]); };
  bar.onclick = (e) => { const r = bar.getBoundingClientRect(); seekTo(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width))); };
  speedSel.onchange = () => { speed = Number(speedSel.value); save("speed", speed); showLine(); if (playing) speak(); };
  const paintToggles = () => {
    bCC.classList.toggle("on", cc); bCC.setAttribute("aria-pressed", cc);
    bVoice.innerHTML = icon(voiceOn ? "voice" : "mute"); bVoice.classList.toggle("on", voiceOn); bVoice.setAttribute("aria-pressed", voiceOn);
  };
  bCC.onclick = () => { cc = !cc; save("cc", cc ? "on" : "off"); paintToggles(); showLine(); };
  bVoice.onclick = () => Voice.setOn(!voiceOn);
  // this setting is shared site-wide (Voice.setOn fires "voicechange")
  const onVoice = () => { voiceOn = Voice.on(); paintToggles(); if (playing) speak(); };
  document.addEventListener("voicechange", onVoice);
  bFull.onclick = () => {
    if (document.fullscreenElement || document.webkitFullscreenElement) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else (player.requestFullscreen || player.webkitRequestFullscreen).call(player);
  };
  window.onkeydown = (e) => {
    if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if ((k === " " || k === "enter") && e.target.tagName === "BUTTON") return; // the focused button handles it
    if (k === " " || k === "k") { e.preventDefault(); started ? toggle() : play(); }
    else if (k === "arrowright") bNext.click();
    else if (k === "arrowleft") bPrev.click();
    else if (k === "c") bCC.click();
    else if (k === "m" && Voice.ok) bVoice.click();
    else if (k === "f" && canFull) bFull.click();
  };
  const onHide = () => { if (document.hidden && playing) pause(); };
  document.addEventListener("visibilitychange", onHide);
  player.seekTo = (si, li) => { start(); seek(lineAt(si, li)); }; // used by tests/tools
  videoCleanup = () => { silence(); playing = false; document.removeEventListener("visibilitychange", onHide); document.removeEventListener("voicechange", onVoice); };

  paintToggles();
  showScene(0);
  showLine();
}
