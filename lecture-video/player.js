/* ---------- Video tab: an animated, narrated mini-lecture per lecture ----------
   Files per lecture (content/lectureN/video/): timeline.js + scenes.js (drawn by lecture-video/engine.js on a canvas),
   narration.m4a and music.m4a. The canvas follows the narration's clock; the music follows it and ducks under the voice.
   Built with tools/video/ (see tools/video/README.md). */

// Loads the lecture's timeline + scenes (fetched like the other content, so edits show up without a hard refresh).
const lvLoaded = {};
function loadLectureVideo(n) {
  if (!lvLoaded[n]) {
    lvLoaded[n] = (async () => {
      const dir = `content/lecture${n}/video`;
      const r = await fetch(`${dir}/timeline.js`, { cache: "no-cache" });
      if (!r.ok) return null;
      (0, eval)(await r.text());
      (0, eval)(await fetchText(`${dir}/scenes.js`));
      return { L: window.LV.timelines[n], scenes: window.LV.scenes[n] || {}, dir };
    })().catch((e) => { delete lvLoaded[n]; throw e; });
  }
  return lvLoaded[n];
}

function renderLectureVideo(data, vid) {
  const { L, scenes, dir } = vid, root = $("#content");
  const store = (k, d) => localStorage.getItem("cs5425-lv-" + k) ?? d;
  const save = (k, v) => localStorage.setItem("cs5425-lv-" + k, v);
  const fmt = (s) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, "0")}`;
  root.innerHTML = "";
  root.append(el("p", "eyebrow", `Lecture ${data.lecture} · Video · ${fmt(L.duration)}`), el("h1", "page-title", md(data.title)));
  const wrap = el("div", "lv");
  wrap.innerHTML = `
    <div class="lv-screen paused ctrls-on">
      <canvas width="1920" height="1080" aria-label="Animated lecture video"></canvas>
      <button class="lv-big" aria-label="Play"><span>▶</span><b>Play · ${fmt(L.duration)}</b></button>
      <div class="lv-ctrls">
        <div class="lv-scrub"><div class="lv-segs"></div><div class="lv-fill"></div><div class="lv-knob"></div><div class="lv-tip"></div></div>
        <div class="lv-row">
          <button data-k="play" title="Play / pause (Space)">▶</button>
          <button data-k="prev" title="Previous scene (Shift+←)">⏮</button>
          <button data-k="next" title="Next scene (Shift+→)">⏭</button>
          <span class="lv-time">0:00 / ${fmt(L.duration)}</span>
          <span class="lv-chap"></span>
          <span class="lv-sp"></span>
          <label title="Voice volume">🗣️<input type="range" data-k="vvol" min="0" max="1" step="0.05"></label>
          <label title="Music volume (B: music on/off)">🎵<input type="range" data-k="mvol" min="0" max="1" step="0.05"></label>
          <select data-k="rate" title="Speed">${[0.75, 0.9, 1, 1.15, 1.3, 1.5].map((r) => `<option value="${r}">${r}×</option>`).join("")}</select>
          <button data-k="cc" title="Subtitles (C)">CC</button>
          <button data-k="fs" title="Full screen (F)">⛶</button>
        </div>
      </div>
    </div>
    <ol class="lv-chapters"></ol>
    <details class="lv-script"><summary>Transcript</summary><div class="lv-lines"></div></details>
    <p class="lv-hint">Tap the video to show or hide the controls · Space play/pause · ←/→ line · Shift+←/→ scene · C subtitles · B music · F full screen. Click a chapter or a transcript line to jump there.</p>`;
  root.append(wrap);
  const q = (s) => wrap.querySelector(s), btn = (k) => wrap.querySelector(`[data-k="${k}"]`);
  const screen = q(".lv-screen"), canvas = q("canvas"), ctx = canvas.getContext("2d");

  const narr = new Audio(`${dir}/narration.m4a`), music = new Audio(`${dir}/music.m4a`);
  narr.preload = music.preload = "auto";
  let audioOK = true;
  narr.addEventListener("error", () => { audioOK = false; });
  const st = {
    playing: false, t: 0, t0: 0, start: 0, rate: Number(store("rate", 1)), subs: store("cc", "on") === "on",
    voice: Number(store("vvol", 1)), musicVol: Number(store("mvol4", 0.2)), musicOn: store("music", "on") === "on",
  };
  if (!(st.rate > 0)) st.rate = 1;
  // Volume goes through Web Audio gain nodes: iOS Safari ignores <audio>.volume (always 100%), so the sliders and the
  // quiet music bed only work on iPhone/iPad this way. Built on the first tap (iOS needs a user gesture). The narration is
  // routed too only where iOS can be told this is media playback (navigator.audioSession), so the silent switch never
  // mutes the voice on older iOS; elsewhere it falls back to <audio>.volume, which desktop browsers honour.
  let actx = null, gNarr = null, gMusic = null, mLevel = 0;
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const setVoice = (v) => { if (gNarr) { narr.volume = 1; gNarr.gain.value = v; } else narr.volume = v; };
  const setMusic = (v) => { mLevel = v; if (gMusic) { music.volume = 1; gMusic.gain.value = v; } else music.volume = v; };
  const initAudio = () => {
    if (actx) { if (actx.state === "suspended") actx.resume().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      if (navigator.audioSession) navigator.audioSession.type = "playback";
      actx = new AC();
      gMusic = actx.createGain();
      actx.createMediaElementSource(music).connect(gMusic).connect(actx.destination);
      if (!isIOS || navigator.audioSession) {
        gNarr = actx.createGain();
        actx.createMediaElementSource(narr).connect(gNarr).connect(actx.destination);
      }
      if (actx.state === "suspended") actx.resume().catch(() => {});
    } catch (e) { console.warn("Web Audio unavailable, using <audio>.volume", e); }
    setVoice(st.voice); setMusic(mLevel);
  };
  setVoice(st.voice); setMusic(0);
  btn("vvol").value = st.voice; btn("mvol").value = st.musicVol; btn("rate").value = String(st.rate);
  btn("cc").classList.toggle("on", st.subs);

  const clock = () => {
    if (!st.playing) return st.t;
    if (audioOK && !narr.paused && narr.readyState >= 2 && narr.currentTime > 0) return narr.currentTime;
    return st.t0 + ((performance.now() - st.start) / 1000) * st.rate;
  };
  const play = () => {
    if (st.t >= L.duration - 0.05) st.t = 0;
    initAudio();
    st.playing = true; st.t0 = st.t; st.start = performance.now();
    narr.currentTime = st.t; music.currentTime = st.t;
    narr.playbackRate = music.playbackRate = st.rate;
    narr.play().catch(() => { audioOK = false; });
    if (st.musicOn) music.play().catch(() => {});
    q(".lv-big").classList.add("hidden"); screen.classList.remove("paused"); btn("play").textContent = "❚❚";
    showCtrls();
  };
  const pause = () => {
    st.t = clock(); st.playing = false; narr.pause(); music.pause();
    screen.classList.add("paused"); btn("play").textContent = "▶";
    showCtrls();
  };
  const seek = (t) => {
    t = Math.max(0, Math.min(L.duration, t));
    st.t = st.t0 = t; st.start = performance.now();
    narr.currentTime = t; music.currentTime = t;
  };
  const toggle = () => (st.playing ? pause() : play());
  // Controls overlay: tapping the video shows/hides it (it doesn't pause), so it never has to cover the subtitles.
  // While playing it hides itself 3 s after the last interaction; while paused it stays until tapped away.
  let hideTimer = 0;
  const hideCtrls = () => { clearTimeout(hideTimer); screen.classList.remove("ctrls-on"); };
  const showCtrls = () => {
    clearTimeout(hideTimer); screen.classList.add("ctrls-on");
    if (st.playing) hideTimer = setTimeout(hideCtrls, 3000);
  };

  const beats = [];
  L.scenes.forEach((s) => s.beats.forEach((b) => beats.push(b)));
  const speaking = (t) => beats.reduce((v, b) => Math.max(v, Math.max(0, Math.min(1, (t - b.start + 0.3) / 0.3, (b.start + b.dur + 0.4 - t) / 0.4))), 0);
  const sceneJump = (d) => {
    const t = clock(), si = ENGINE.findScene(L, t);
    let k = si + d;
    if (d < 0 && t - L.scenes[si].start > 1.5) k = si;
    seek(L.scenes[Math.max(0, Math.min(L.scenes.length - 1, k))].start + 0.01);
  };
  const beatJump = (d) => {
    const t = clock();
    let i = beats.findIndex((b) => b.start > t + 0.05) - 1;
    if (i < -1) i = beats.length - 1;
    let k = i + d;
    if (d < 0 && i >= 0 && t - beats[i].start > 1.2) k = i;
    seek(beats[Math.max(0, Math.min(beats.length - 1, k))].start - 0.15);
  };
  const toggleMusic = () => {
    st.musicOn = !st.musicOn; save("music", st.musicOn ? "on" : "off");
    if (!st.musicOn) music.pause(); else if (st.playing) { music.currentTime = clock(); music.play().catch(() => {}); }
  };

  // chapters, scrubber segments, transcript
  const segs = q(".lv-segs"), chapList = q(".lv-chapters"), lines = q(".lv-lines");
  L.chapters.forEach((ch, i) => {
    const s = document.createElement("span");
    s.style.left = (ch.start / L.duration) * 100 + "%";
    s.style.width = ((ch.end - ch.start) / L.duration) * 100 - 0.3 + "%";
    s.style.background = ch.color;
    segs.append(s);
    const li = el("li", "", `<b style="color:${ch.color}">${String(i + 1).padStart(2, "0")}</b><span>${ch.title}</span><small>${fmt(ch.start)}</small><i style="background:${ch.color}"></i>`);
    li.onclick = () => { seek(ch.start + 0.01); if (!st.playing) play(); };
    chapList.append(li);
  });
  const pEls = [];
  L.scenes.forEach((s) => {
    lines.append(el("h4", "", s.title));
    s.beats.forEach((b) => {
      const p = el("p", "", `<span>${fmt(b.start)}</span>`);
      p.append(document.createTextNode(b.text));
      p.onclick = () => { seek(b.start - 0.15); if (!st.playing) play(); };
      lines.append(p);
      pEls.push({ p, b });
    });
  });

  q(".lv-big").onclick = play;
  canvas.onclick = () => (screen.classList.contains("ctrls-on") ? hideCtrls() : showCtrls());
  canvas.onpointermove = (e) => { if (e.pointerType === "mouse") showCtrls(); };
  q(".lv-ctrls").addEventListener("pointerdown", showCtrls);
  q(".lv-ctrls").addEventListener("pointermove", showCtrls);
  q(".lv-ctrls").addEventListener("input", showCtrls);
  btn("play").onclick = toggle;
  btn("prev").onclick = () => sceneJump(-1);
  btn("next").onclick = () => sceneJump(1);
  btn("cc").onclick = () => { st.subs = !st.subs; save("cc", st.subs ? "on" : "off"); btn("cc").classList.toggle("on", st.subs); };
  // Full screen: the Fullscreen API (standard or webkit-prefixed, for older iPadOS Safari). Where it's missing or refused
  // (iPhone, Home Screen web apps, some iPads), fall back to a CSS "full window" mode that covers the viewport.
  const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
  const setFake = (on) => { screen.classList.toggle("lv-fake-fs", on); document.documentElement.classList.toggle("lv-noscroll", on); };
  btn("fs").onclick = async () => {
    if (screen.classList.contains("lv-fake-fs")) return setFake(false);
    if (fsEl()) return (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    const req = screen.requestFullscreen || screen.webkitRequestFullscreen;
    if (req) {
      try { await req.call(screen); } catch (e) { /* refused: fall back below */ }
      await new Promise((r) => setTimeout(r, 350));
      if (fsEl()) return;
    }
    setFake(true);
  };
  btn("vvol").oninput = (e) => { st.voice = +e.target.value; setVoice(st.voice); save("vvol", st.voice); };
  btn("mvol").oninput = (e) => { st.musicVol = +e.target.value; save("mvol4", st.musicVol); };
  btn("rate").onchange = (e) => { const t = clock(); st.rate = +e.target.value; save("rate", st.rate); narr.playbackRate = music.playbackRate = st.rate; seek(t); };
  const scrub = q(".lv-scrub");
  const scrubT = (e) => { const r = scrub.getBoundingClientRect(); return Math.max(0, Math.min(L.duration, ((e.clientX - r.left) / r.width) * L.duration)); };
  let dragging = false;
  scrub.onpointerdown = (e) => { dragging = true; scrub.setPointerCapture(e.pointerId); seek(scrubT(e)); };
  scrub.onpointermove = (e) => {
    const t = scrubT(e), tip = q(".lv-tip");
    tip.textContent = `${fmt(t)} · ${L.scenes[ENGINE.findScene(L, t)].title}`;
    tip.style.left = (t / L.duration) * 100 + "%";
    if (dragging) seek(t);
  };
  scrub.onpointerup = () => { dragging = false; };
  window.onkeydown = (e) => {
    if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key;
    if (k === " ") { e.preventDefault(); toggle(); }
    else if (k === "ArrowRight") { e.preventDefault(); e.shiftKey ? sceneJump(1) : beatJump(1); }
    else if (k === "ArrowLeft") { e.preventDefault(); e.shiftKey ? sceneJump(-1) : beatJump(-1); }
    else if (k === "c" || k === "C") btn("cc").click();
    else if (k === "b" || k === "B") toggleMusic();
    else if (k === "f" || k === "F") btn("fs").click();
    else if (k === "Escape" && screen.classList.contains("lv-fake-fs")) setFake(false);
  };
  const onHide = () => { if (document.hidden && st.playing) pause(); };
  document.addEventListener("visibilitychange", onHide);

  let raf = 0, last = null;
  const frame = () => {
    let t = clock();
    if (st.playing && t >= L.duration) { pause(); seek(L.duration); t = L.duration; }
    if (st.playing) st.t = t;
    ENGINE.draw(ctx, t, { L, scenes, subs: st.subs });
    if (st.playing && st.musicOn) {
      if (Math.abs(music.currentTime - t) > 0.3 && music.readyState >= 2) music.currentTime = t;
      const target = st.musicVol * (1 - 0.7 * speaking(t)); // quiet bed: ducks to 30% under the voice
      setMusic(Math.max(0, Math.min(1, mLevel + (target - mLevel) * 0.15)));
    }
    const f = t / L.duration;
    q(".lv-fill").style.width = f * 100 + "%";
    q(".lv-knob").style.left = f * 100 + "%";
    q(".lv-time").textContent = `${fmt(t)} / ${fmt(L.duration)}`;
    const si = ENGINE.findScene(L, t), ch = L.chapters.find((c) => c.id === L.scenes[si].chapter);
    const chap = q(".lv-chap");
    chap.textContent = `${ch.title} · ${L.scenes[si].title}`;
    chap.style.color = ch.color;
    [...chapList.children].forEach((li, i) => {
      const c = L.chapters[i];
      li.classList.toggle("on", t >= c.start && t < c.end);
      li.querySelector("i").style.width = Math.max(0, Math.min(1, (t - c.start) / (c.end - c.start))) * 100 + "%";
    });
    let cur = null;
    pEls.forEach((x) => { if (t >= x.b.start - 0.05) cur = x; });
    if (cur !== last) {
      pEls.forEach((x) => x.p.classList.toggle("on", x === cur));
      if (cur && st.playing && q(".lv-script").open) cur.p.scrollIntoView({ block: "nearest", behavior: "smooth" });
      last = cur;
    }
    raf = requestAnimationFrame(frame);
  };
  const ready = document.fonts ? document.fonts.ready : Promise.resolve();
  ready.then(() => { raf = requestAnimationFrame(frame); });
  videoCleanup = () => {
    clearTimeout(hideTimer); cancelAnimationFrame(raf); narr.pause(); music.pause(); narr.src = ""; music.src = ""; if (actx) actx.close().catch(() => {});
    document.removeEventListener("visibilitychange", onHide);
    document.documentElement.classList.remove("lv-noscroll");
  };
}
