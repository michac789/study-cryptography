// Validates everything in content/ the same way the browser does, plus extra checks.
// Usage: node tools/validate.js        all ready lectures
//        node tools/validate.js 3      only lecture 3 (even if not ready yet)
//        node tools/validate.js tutorials  only the tutorials collection (also: papers, exams)
// Exit code 1 on any error.
const fs = require("fs");
const path = require("path");
const jsyaml = require("../vendor/js-yaml.min.js");
const { parseCards, normalizeQuiz } = require("../lib.js");

const root = path.join(__dirname, "..", "content");
const errors = [], warnings = [];
const seen = new Map(); // normalized question text -> location
const norm = (t) => String(t).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

const lectures = jsyaml.load(fs.readFileSync(path.join(root, "lectures.yaml"), "utf8")).lectures;
let totalQ = 0, totalCards = 0, totalFigs = 0;
const videoInfo = [];
const arg = process.argv[2];
const PRACTICE = ["exams"]; // content/<key>/<key>.yaml practice collections
// The tutorials and past papers reproduce official questions verbatim, so they may repeat lecture questions
// and are exempt from the house-style checks (5 options, letter spread, ...).
const VERBATIM = [];
const only = PRACTICE.includes(arg) ? arg : arg ? Number(arg) : null;
const units = lectures.map((l) => ({ ...l, name: `lecture${l.lecture}` }));
PRACTICE.forEach((k) => units.push({ lecture: k, name: k, ready: true }));
for (const l of units) {
  if (only ? l.lecture !== only : !l.ready) continue;
  const dir = path.join(root, l.name);
  try {
    let meta, cards = [];
    if (PRACTICE.includes(l.lecture)) {
      meta = jsyaml.load(fs.readFileSync(path.join(dir, `${l.name}.yaml`), "utf8"));
    } else {
      meta = jsyaml.load(fs.readFileSync(path.join(dir, "lecture.yaml"), "utf8"));
      if (meta.lecture !== l.lecture) errors.push(`${l.name}/lecture.yaml: lecture number mismatch`);
      cards = parseCards(fs.readFileSync(path.join(dir, "cards.md"), "utf8"), `${l.name}/cards.md`);
      cards.filter((c) => c.fig).forEach((c) => {
        const where = `${l.name}/cards.md "${c.front}"`, file = path.join(dir, c.fig.src);
        if (!c.fig.alt) errors.push(`${where}: diagram needs alt text`);
        if (!fs.existsSync(file)) return errors.push(`${where}: diagram ${c.fig.src} not found`);
        const svg = fs.readFileSync(file, "utf8");
        if (!/^<svg[^>]*viewBox=/.test(svg.trim())) errors.push(`${l.name}/${c.fig.src}: must start with <svg ... viewBox="...">`);
        if (/<script|\son\w+=|<style|\sstyle=/i.test(svg)) errors.push(`${l.name}/${c.fig.src}: no <script>, <style>, style= or on* handlers (style with the classes in style.css)`);
        if (/\sid=/.test(svg)) errors.push(`${l.name}/${c.fig.src}: no id attributes (use the shared #ar/#ara arrowheads)`);
      });
      // Video tab (video/): animated mini-lecture built by tools/video/build_audio.py. Under 8:00.
      const used = new Set(cards.filter((c) => c.fig).map((c) => c.fig.src)); // diagrams shown by a card
      const vdir = path.join(dir, "video");
      const need = ["script.json", "timeline.js", "scenes.js", "narration.m4a", "music.m4a"];
      const missing = need.filter((f) => !fs.existsSync(path.join(vdir, f)));
      if (missing.length) errors.push(`${l.name}/video: missing ${missing.join(", ")} (Video tab; see tools/video/README.md)`);
      else {
        const script = JSON.parse(fs.readFileSync(path.join(vdir, "script.json"), "utf8"));
        const tl = JSON.parse(fs.readFileSync(path.join(vdir, "timeline.js"), "utf8").replace(/^[\s\S]*?\.timelines\[\d+\] = /, "").replace(/;\s*$/, ""));
        const limit = 480;
        if (tl.duration >= limit) errors.push(`${l.name}/video: ${Math.floor(tl.duration / 60)}:${String(Math.round(tl.duration % 60)).padStart(2, "0")} is too long (limit ${limit / 60} min)`);
        const sText = script.scenes.map((sc) => sc.id + ":" + sc.beats.map((b) => b.text + "|" + (b.tts || b.text)).join("/")).join("\n");
        const tText = tl.scenes.map((sc) => sc.id + ":" + sc.beats.map((b) => b.text + "|" + b.tts).join("/")).join("\n");
        if (sText !== tText) errors.push(`${l.name}/video: timeline.js is out of date; run .venv/bin/python tools/video/build_audio.py ${l.lecture}`);
        const scenesJs = fs.readFileSync(path.join(vdir, "scenes.js"), "utf8");
        script.scenes.forEach((sc) => { if (!new RegExp(`SC\\.${sc.id}\\s*=|SC\\[['"]${sc.id}['"]\\]\\s*=`).test(scenesJs)) errors.push(`${l.name}/video/scenes.js: no SC.${sc.id} = {...} for scene "${sc.id}"`); });
        script.scenes.forEach((sc) => sc.beats.forEach((b, j) => { if (b.text.split(/\s+/).length > 40) warnings.push(`${l.name}/video scene ${sc.id} beat ${j + 1}: over 40 words (long subtitle)`); }));
        const words = script.scenes.reduce((n, sc) => n + sc.beats.reduce((m, b) => m + b.text.split(/\s+/).length, 0), 0);
        videoInfo.push(`${l.name} video: ${tl.scenes.length} scenes, ${words} words, ${Math.floor(tl.duration / 60)}:${String(Math.round(tl.duration % 60)).padStart(2, "0")}`);
      }
      if (fs.existsSync(path.join(dir, "diagrams"))) fs.readdirSync(path.join(dir, "diagrams")).filter((f) => !used.has(`diagrams/${f}`)).forEach((f) => warnings.push(`${l.name}: diagrams/${f} is not used by any card`));
    }
    totalCards += cards.length;
    totalFigs += cards.filter((c) => c.fig).length;
    const files = fs.readdirSync(path.join(dir, "quizzes")).filter((f) => f.endsWith(".yaml")).map((f) => f.replace(/\.yaml$/, ""));
    files.filter((f) => !meta.quizzes.includes(f)).forEach((f) => warnings.push(`${l.name}: ${f}.yaml exists but is not listed in lecture.yaml`));
    const stats = [];
    for (const id of meta.quizzes) {
      const raw = jsyaml.load(fs.readFileSync(path.join(dir, "quizzes", `${id}.yaml`), "utf8"));
      const quiz = normalizeQuiz(raw, id);
      // YAML turns unquoted "False", "Key: value" etc. into booleans / maps; they must stay text
      const scan = (qs, w) => (qs || []).forEach((q, i) => {
        if (q.questions) return scan(q.questions, `${w} group ${i + 1}`);
        (q.points || []).forEach((pt, j) => { if (typeof pt !== "string") errors.push(`${l.name}/${id}${w} item ${i + 1}: point ${j + 1} is not text (${JSON.stringify(pt)}); quote it`); });
        for (const k of ["question", "answer"]) if (q[k] !== undefined && typeof q[k] !== "string") errors.push(`${l.name}/${id}${w} item ${i + 1}: ${k} is not text; quote it`);
      });
      scan(raw.questions, "");
      const verbatim = VERBATIM.includes(l.lecture);
      if (typeof l.lecture === "number" && quiz.questions.length !== 10) errors.push(`${l.name}/${id}: has ${quiz.questions.length} questions (lecture sets have exactly 10)`);
      const letters = {};
      let longest = 0;
      quiz.questions.forEach((q, i) => {
        const where = `${l.name}/${id} Q${i + 1}`;
        const key = norm(q.text + " " + (q.options || []).join(" "));
        if (!verbatim) {
          if (seen.has(key)) errors.push(`${where}: duplicate question text (also ${seen.get(key)})`);
          seen.set(key, where);
        }
        if (q.whys && q.whys.some((w) => /^\s*(\*\*)?(correct|wrong|incorrect|not quite)\b/i.test(w))) warnings.push(`${where}: an explanation starts with Correct/Wrong (the UI already says it)`);
        if (q.type === "mcq" && !verbatim) {
          letters[q.answer] = (letters[q.answer] || 0) + 1;
          const lens = q.options.map((o) => o.length);
          if (lens[q.answer] === Math.max(...lens) && lens[q.answer] > 1.3 * [...lens].sort((a, b) => b - a)[1]) longest++;
          if (q.options.length < 4 || q.options.length > 5) warnings.push(`${where}: has ${q.options.length} options (use 4 or 5)`);
        }
        if (q.type === "mcq" && new Set(q.options.map(norm)).size !== q.options.length) errors.push(`${where}: duplicate option text`);
        if (q.type === "multi" && q.answers.length === q.options.length) warnings.push(`${where}: every option is correct`);
      });
      const nm = quiz.questions.filter((q) => q.type === "mcq").length;
      if (nm >= 8 && longest / nm > 0.3) warnings.push(`${l.name}/${id}: the correct option is clearly the longest in ${longest}/${nm} MCQs`);
      stats.push(`${id}:${quiz.questions.length}`);
      totalQ += quiz.questions.length;
      const n = Object.values(letters).reduce((a, b) => a + b, 0);
      const max = Math.max(0, ...Object.values(letters));
      if (n >= 8 && max / n > 0.4) warnings.push(`${l.name}/${id}: answer letters are skewed ${JSON.stringify(letters)}`);
    }
    console.log(`${l.name}: ${cards.length} cards, ${stats.join(" ")}`);
  } catch (e) {
    errors.push(e.message);
  }
}
videoInfo.forEach((v) => console.log(v));
warnings.forEach((w) => console.log("WARN  " + w));
errors.forEach((e) => console.log("ERROR " + e));
console.log(`\n${totalCards} cards (${totalFigs} with diagrams), ${totalQ} questions, ${errors.length} errors, ${warnings.length} warnings`);
process.exit(errors.length ? 1 : 0);
