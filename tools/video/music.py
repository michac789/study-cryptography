"""Procedural background music for a lecture video: a warm lo-fi groove at 84 BPM.

render(duration, sections, sr, lecture=n) -> float32 array (n, 2)

Each lecture gets its own key (transposed) and random variation. sections = [{id, style, start, end}];
style picks the arrangement (the build script assigns intro / spark / time / flink / fault / wrap):
  intro  pad + soft electric-piano arpeggio + vinyl, drums come in gently
  spark  full groove: kick, snare, swung hats, bass, arpeggio
  time   the groove plus a bell counter-melody
  flink  brighter, 16th-note shimmer arpeggio
  fault  half-time and spacious (the checkpoint section is dense, so the music steps back)
  wrap   everything, then a final chord that rings out
Each chapter change gets a soft riser that lands on the boundary, plus a low "impact".
Everything is synthesized here (additive pads, FM keys, drum synthesis, convolution reverb),
so the music is original and needs no downloads.
"""
import numpy as np
from scipy.signal import butter, sosfilt, oaconvolve

BPM = 84.0
BEAT = 60.0 / BPM
BAR = 4 * BEAT
RNG = np.random.default_rng(5425)
TRANSPOSE = {1: 0, 2: 3, 3: -2, 4: 5, 5: 1, 6: -3, 7: 4, 8: -1, 9: 0, 10: 2, 11: -4}

# Chords: (bass midi, pad voicing, arpeggio tones)
CHORDS = [
    (43, [59, 62, 66, 69], [67, 71, 74, 78, 81]),       # Gmaj9
    (45, [61, 64, 66, 71], [69, 73, 76, 78, 83]),       # A6/9
    (42, [61, 64, 66, 69], [66, 69, 73, 76, 81]),       # F#m7
    (47, [62, 66, 69, 73], [71, 74, 78, 81, 85]),       # Bm9
]
FINAL = (38, [57, 62, 66, 69, 76], [74, 78, 81, 86])    # D add9, to end on

LAYERS = {
    "intro": dict(pad=1.0, arp="8s", bass=0.6, kick=0.0, snare=0.0, hat=0.0, bell=0.0, vinyl=1.0, bright=0.0),
    "spark": dict(pad=0.9, arp="8", bass=1.0, kick=1.0, snare=1.0, hat=1.0, bell=0.0, vinyl=0.7, bright=0.2),
    "time":  dict(pad=0.9, arp="8", bass=1.0, kick=1.0, snare=1.0, hat=1.0, bell=1.0, vinyl=0.7, bright=0.3),
    "flink": dict(pad=0.85, arp="16", bass=1.0, kick=1.0, snare=1.0, hat=1.1, bell=0.0, vinyl=0.6, bright=0.8),
    "fault": dict(pad=1.0, arp="8s", bass=0.8, kick=0.6, snare=0.0, hat=0.5, bell=0.6, vinyl=0.9, bright=0.1),
    "wrap":  dict(pad=1.0, arp="16", bass=1.0, kick=1.0, snare=1.0, hat=1.1, bell=1.0, vinyl=0.6, bright=0.6),
}


def mtof(m):
    return 440.0 * 2 ** ((m - 69) / 12.0)


class Bus:
    def __init__(self, n):
        self.L = np.zeros(n, np.float32)
        self.R = np.zeros(n, np.float32)
        self.n = n

    def add(self, t0, sig, gain=1.0, pan=0.0, sr=44100):
        i = int(round(t0 * sr))
        if i >= self.n or i + len(sig) <= 0:
            return
        a = max(0, -i)
        sig = sig[a:]
        i = max(0, i)
        m = min(len(sig), self.n - i)
        sig = sig[:m] * gain
        pl = np.cos((pan + 1) * np.pi / 4)
        pr = np.sin((pan + 1) * np.pi / 4)
        self.L[i:i + m] += sig * pl
        self.R[i:i + m] += sig * pr


def env_adsr(n, sr, a, d, s, r, hold):
    t = np.arange(n) / sr
    e = np.ones(n, np.float32) * s
    e[t < a] = t[t < a] / a
    m = (t >= a) & (t < a + d)
    e[m] = 1 - (1 - s) * (t[m] - a) / d
    rel = t >= hold
    e[rel] = s * np.exp(-(t[rel] - hold) / (r / 4))
    return e


def pad_note(f, dur, sr, bright):
    n = int((dur + 1.6) * sr)
    t = np.arange(n) / sr
    out = np.zeros(n, np.float32)
    nh = 6
    for det in (-0.004, 0.0035):
        ff = f * (1 + det)
        ph = RNG.uniform(0, 2 * np.pi)
        for h in range(1, nh + 1):
            amp = (1.0 / h) * np.exp(-h * (0.55 - 0.25 * bright))
            out += (amp * np.sin(2 * np.pi * ff * h * t + ph * h)).astype(np.float32)
    lfo = 1 + 0.08 * np.sin(2 * np.pi * 0.23 * t + RNG.uniform(0, 6))
    return out * env_adsr(n, sr, 0.9, 0.6, 0.8, 1.4, dur) * lfo * 0.11


def epiano(f, sr, vel=1.0, decay=1.4, bright=0.3):
    n = int((decay * 2.2) * sr)
    t = np.arange(n) / sr
    idx = (1.2 + 1.2 * bright) * np.exp(-t / 0.22) * vel
    mod = np.sin(2 * np.pi * f * t)
    car = np.sin(2 * np.pi * f * t + idx * mod)
    tine = 0.12 * np.sin(2 * np.pi * f * 7.0 * t) * np.exp(-t / 0.05)
    amp = np.exp(-t / decay) * (1 - np.exp(-t / 0.004))
    return ((car + tine) * amp * vel * 0.16).astype(np.float32)


def bass_note(f, dur, sr):
    n = int((dur + 0.3) * sr)
    t = np.arange(n) / sr
    s = np.sin(2 * np.pi * f * t) + 0.25 * np.sin(4 * np.pi * f * t) + 0.08 * np.sin(6 * np.pi * f * t)
    return (s * env_adsr(n, sr, 0.012, 0.25, 0.7, 0.25, dur) * 0.30).astype(np.float32)


def kick(sr, vel=1.0):
    n = int(0.55 * sr)
    t = np.arange(n) / sr
    f = 46 + 95 * np.exp(-t / 0.035)
    ph = 2 * np.pi * np.cumsum(f) / sr
    s = np.sin(ph) * np.exp(-t / 0.32) + 0.25 * np.sin(ph * 2) * np.exp(-t / 0.02)
    return (s * vel * 0.55).astype(np.float32)


def _noise(n):
    return RNG.standard_normal(n).astype(np.float32)


SOS_SNARE = butter(2, [900, 6000], btype="band", fs=44100, output="sos")
SOS_HAT = butter(2, 7000, btype="high", fs=44100, output="sos")
SOS_RISE = butter(2, 2500, btype="high", fs=44100, output="sos")
SOS_LP = butter(2, 9000, btype="low", fs=44100, output="sos")


def snare(sr, vel=1.0):
    n = int(0.35 * sr)
    t = np.arange(n) / sr
    nz = sosfilt(SOS_SNARE, _noise(n)) * np.exp(-t / 0.10)
    tone = np.sin(2 * np.pi * 185 * t) * np.exp(-t / 0.06)
    return ((nz * 0.55 + tone * 0.35) * vel * 0.32).astype(np.float32)


def hat(sr, vel=1.0, open_=False):
    n = int((0.35 if open_ else 0.09) * sr)
    t = np.arange(n) / sr
    s = sosfilt(SOS_HAT, _noise(n)) * np.exp(-t / (0.16 if open_ else 0.028))
    return (s * vel * 0.16).astype(np.float32)


def riser(sr, length=2.2):
    n = int(length * sr)
    t = np.arange(n) / sr
    s = sosfilt(SOS_RISE, _noise(n)) * (t / length) ** 2.6
    return (s * 0.10).astype(np.float32)


def impact(sr):
    n = int(2.4 * sr)
    t = np.arange(n) / sr
    f = 38 + 50 * np.exp(-t / 0.08)
    ph = 2 * np.pi * np.cumsum(f) / sr
    s = np.sin(ph) * np.exp(-t / 0.9)
    return (s * 0.28).astype(np.float32)


def reverb_ir(sr, secs=2.8):
    n = int(secs * sr)
    t = np.arange(n) / sr
    irs = []
    for _ in range(2):
        nz = _noise(n) * np.exp(-t / 0.75)
        nz = sosfilt(SOS_LP, nz)
        nz[: int(0.012 * sr)] = 0
        irs.append(nz / np.sqrt(np.sum(nz ** 2)))
    return irs


def render(duration, sections, sr=44100, lecture=9):
    global RNG
    RNG = np.random.default_rng(5425 + lecture)
    tr = TRANSPOSE.get(lecture, 0)
    chords = [(b + tr, [m + tr for m in p], [m + tr for m in a]) for b, p, a in CHORDS]
    final = (FINAL[0] + tr, [m + tr for m in FINAL[1]], [m + tr for m in FINAL[2]])
    n = int(duration * sr)
    dry = Bus(n)
    wet = Bus(n)    # reverb send
    pads = Bus(n)   # pads, ducked by the kick (sidechain pump)

    def section_at(t):
        for s in sections:
            if s["start"] <= t < s["end"]:
                return s
        return sections[-1]

    end_music = duration - 1.0
    last_bar_start = int((end_music - 5.5) // BAR)  # the final chord starts after this bar
    kick_times = []
    nbars = int(np.ceil(duration / BAR))
    for b in range(nbars):
        t0 = b * BAR
        if b > last_bar_start:
            break
        sec = section_at(t0 + 0.01)
        style = sec.get("style", sec["id"])
        L = LAYERS.get(style, LAYERS["spark"])
        bass_m, pad_v, arp_v = chords[b % 4]
        into_sec = t0 - sec["start"]
        bars_in = int(into_sec // BAR)
        intro_drums = style == "intro" and bars_in >= 2  # gentle drums after the title

        # Pad
        for m in pad_v:
            pads.add(t0, pad_note(mtof(m), BAR, sr, L["bright"]), L["pad"], pan=RNG.uniform(-0.5, 0.5))
        # Bass: root on 1, a pickup on the "and" of 3, the fifth on 4 sometimes
        if L["bass"] > 0:
            fb = mtof(bass_m)
            dry.add(t0, bass_note(fb, BEAT * 2.4, sr), L["bass"])
            dry.add(t0 + BEAT * 2.5, bass_note(fb, BEAT * 0.9, sr), L["bass"] * 0.8)
            if b % 2 == 1:
                dry.add(t0 + BEAT * 3.5, bass_note(mtof(bass_m + 7), BEAT * 0.45, sr), L["bass"] * 0.6)
        # Arpeggio
        if L["arp"] == "8s":
            pat = [0, 2, 3, 1, 4, 2, 3, 1]
            for k, i in enumerate(pat):
                if k % 2 == 1 and RNG.random() < 0.4:
                    continue
                v = 0.55 + 0.25 * RNG.random()
                tt = t0 + k * BEAT / 2 + (0.06 if k % 2 else 0)
                s = epiano(mtof(arp_v[i]), sr, v, 1.3, L["bright"])
                pan = -0.35 if k % 2 == 0 else 0.35
                dry.add(tt, s, 0.8, pan)
                wet.add(tt, s, 0.55, pan)
                wet.add(tt + BEAT * 0.75, s, 0.22, -pan)
        else:
            steps = 8 if L["arp"] == "8" else 16
            pat8 = [0, 2, 4, 2, 3, 1, 4, 2]
            pat16 = [0, 2, 4, 3, 1, 3, 4, 2, 0, 3, 4, 2, 1, 2, 4, 3]
            pat = pat8 if steps == 8 else pat16
            for k in range(steps):
                i = pat[k % len(pat)]
                dt = BAR / steps
                swing = (0.055 if (k % 2 and steps == 8) else (0.03 if k % 2 else 0))
                tt = t0 + k * dt + swing
                v = (0.65 if k % 4 == 0 else 0.45) + 0.15 * RNG.random()
                if steps == 16:
                    v *= 0.75
                oct_up = 12 if (steps == 16 and k % 8 >= 4) else 0
                s = epiano(mtof(arp_v[i] + oct_up), sr, v, 1.0 if steps == 16 else 1.2, L["bright"])
                pan = -0.4 + 0.8 * ((k % 4) / 3)
                dry.add(tt, s, 0.75, pan)
                wet.add(tt, s, 0.45, pan)
                wet.add(tt + BEAT * 0.75, s, 0.2, -pan)
        # Bell counter-melody (long notes, every other bar)
        if L["bell"] > 0 and b % 2 == 0:
            motif = [[78, 76], [81, 78], [78, 74], [73, 76]][(b // 2) % 4]
            for j, m in enumerate(motif):
                s = epiano(mtof(m), sr, 0.5, 2.2, 0.9)
                dry.add(t0 + j * BEAT * 2 + BEAT * 0.5, s, 0.55 * L["bell"], 0.2)
                wet.add(t0 + j * BEAT * 2 + BEAT * 0.5, s, 0.7 * L["bell"], 0.2)
        # Drums
        kv = L["kick"] if style != "intro" else (0.55 if intro_drums else 0)
        if kv > 0:
            hits = [0, 2.5] if style != "fault" else [0]
            if style not in ("fault", "intro") and b % 4 == 3:
                hits = [0, 1.75, 2.5]
            for h in hits:
                dry.add(t0 + h * BEAT, kick(sr, kv), 1.0)
                kick_times.append(t0 + h * BEAT)
        if L["snare"] > 0:
            for h in (1, 3):
                s = snare(sr, 0.9 + 0.1 * RNG.random())
                dry.add(t0 + h * BEAT + 0.012, s, L["snare"], 0.05)
                wet.add(t0 + h * BEAT + 0.012, s, 0.35 * L["snare"], 0.05)
        hv = L["hat"] if style != "intro" else (0.5 if intro_drums else 0)
        if hv > 0:
            for k in range(8):
                tt = t0 + k * BEAT / 2 + (0.055 if k % 2 else 0)
                op = (k == 7 and b % 2 == 1)
                dry.add(tt, hat(sr, (0.9 if k % 2 == 0 else 0.55) * hv, op), 1.0, 0.25)

    # Final chord
    tf = (last_bar_start + 1) * BAR
    bass_m, pad_v, arp_v = final
    for m in pad_v:
        pads.add(tf, pad_note(mtof(m), max(1.0, end_music - tf - 1.2), sr, 0.3), 1.0, RNG.uniform(-0.5, 0.5))
    dry.add(tf, bass_note(mtof(bass_m), 2.5, sr), 0.9)
    for j, m in enumerate(arp_v):
        s = epiano(mtof(m), sr, 0.6, 2.4, 0.4)
        dry.add(tf + j * 0.11, s, 0.8, -0.3 + 0.2 * j)
        wet.add(tf + j * 0.11, s, 0.9, -0.3 + 0.2 * j)
    dry.add(tf, kick(sr, 0.5), 1.0)

    # Risers into each chapter, and a soft impact on the boundary
    for s in sections[1:]:
        r = riser(sr)
        wet.add(s["start"] - len(r) / sr, r, 1.0, 0.0)
        dry.add(s["start"] - len(r) / sr, r, 0.6, 0.0)
        dry.add(s["start"], impact(sr), 1.0)
        wet.add(s["start"], impact(sr), 0.3)
    # Title: impact as the title lands
    dry.add(1.25, impact(sr), 0.9)
    wet.add(0.0, riser(sr, 1.25), 1.0)

    # Sidechain pump on pads
    t = np.arange(n) / sr
    pump = np.ones(n, np.float32)
    for kt in kick_times:
        i0 = int(kt * sr)
        i1 = min(n, i0 + int(0.5 * sr))
        if i0 >= n:
            continue
        seg = t[i0:i1] - kt
        pump[i0:i1] = np.minimum(pump[i0:i1], 1 - 0.35 * np.exp(-seg / 0.16))
    pads.L *= pump
    pads.R *= pump
    wet.L += pads.L * 0.7
    wet.R += pads.R * 0.7

    # Reverb
    irL, irR = reverb_ir(sr)
    revL = oaconvolve(wet.L, irL)[:n].astype(np.float32)
    revR = oaconvolve(wet.R, irR)[:n].astype(np.float32)

    L = dry.L + pads.L + revL * 0.55
    R = dry.R + pads.R + revR * 0.55

    # Vinyl: soft noise bed + sparse crackles
    vin = sosfilt(butter(1, [300, 4000], btype="band", fs=sr, output="sos"), _noise(n)) * 0.004
    cr = np.zeros(n, np.float32)
    idx = RNG.integers(0, n, size=int(duration * 6))
    cr[idx] = RNG.uniform(-0.05, 0.05, size=len(idx))
    vin = vin + sosfilt(SOS_HAT, cr)
    L += vin
    R += vin

    # Fades
    fin = np.clip(t / 1.2, 0, 1)
    fout = np.clip((duration - 0.6 - t) / 4.0, 0, 1)
    g = (fin * fout).astype(np.float32)
    out = np.stack([L * g, R * g], axis=1)
    # Soft clip and normalize
    out = np.tanh(out * 1.4) / 1.4
    out *= 0.85 / max(1e-6, np.max(np.abs(out)))
    return out.astype(np.float32)
