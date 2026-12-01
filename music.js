window.ACM = window.ACM || {};

/**
 * ACM.Music: a cozy, folksy farm-game soundtrack, composed in code (no audio files).
 * The style aims for warm and nostalgic rather than harsh chiptune: a soft flute-like lead, electric piano,
 * plucked guitar and banjo, a round bass, slow synth pads, a light shaker, and a touch of reverb.
 *
 * Each in-game day gets its own tune, seeded by the day number (the same day always sounds the same).
 *   Spring  bright and hopeful: piano broken chords under a flute melody, major key
 *   Summer  lively: banjo boom-chick, shaker and a soft kick, major / lydian
 *   Autumn  reflective: slow guitar arpeggios, a pad, dorian / mixolydian
 *   Winter  quiet and minor: sparse piano, a long pad and music-box bells
 *   Rain softens and slows it, a breeze adds a shimmering arpeggio, snow brings bells, night is a slow lullaby.
 * Melodies are built from short motifs that repeat and answer each other (A A' B A'), so they feel composed.
 * It plays through the game's master volume (mute and the cutscene still apply); the 🎵 button turns it off.
 */
ACM.Music = (function () {
  let on = true;
  try { on = localStorage.getItem("acm_music") !== "0"; } catch (e) {}
  let ctx = null, bus = null, filt = null, dry = null, wet = null, verb = null, noiseBuf = null;
  let song = null, songKey = "", step = 0, nextT = 0, timer = null, pending = null;

  /* ---------------------------------------------------------------- theory */
  const MODES = {
    major: [0, 2, 4, 5, 7, 9, 11], lydian: [0, 2, 4, 6, 7, 9, 11], mixo: [0, 2, 4, 5, 7, 9, 10],
    dorian: [0, 2, 3, 5, 7, 9, 10], minor: [0, 2, 3, 5, 7, 8, 10]
  };
  // chord progressions as scale degrees (0 = I). Folk-pop shapes: I-IV-V, I-vi-IV-V, I-iii-IV, ii-V-I...
  const SEASON = {
    Spring: { root: 60, modes: ["major", "major", "mixo"], bpm: 96, style: "piano", lead: "flute", progs: [[0, 3, 4, 0], [0, 5, 3, 4], [0, 2, 3, 4], [3, 4, 0, 0], [0, 3, 0, 4]] },
    Summer: { root: 62, modes: ["major", "lydian", "major"], bpm: 108, style: "boomchick", lead: "flute", progs: [[0, 3, 4, 3], [0, 4, 5, 3], [0, 0, 3, 4], [0, 3, 1, 4], [3, 0, 4, 0]] },
    Autumn: { root: 57, modes: ["dorian", "mixo", "dorian"], bpm: 84, style: "guitar", lead: "clarinet", progs: [[0, 3, 0, 4], [0, 6, 3, 4], [0, 2, 3, 0], [0, 3, 6, 0], [5, 3, 0, 4]] },
    Winter: { root: 57, modes: ["minor", "minor", "dorian"], bpm: 66, style: "pad", lead: "bell", progs: [[0, 5, 2, 6], [0, 3, 4, 0], [0, 5, 3, 4], [0, 6, 5, 4], [0, 3, 5, 4]] }
  };
  // rhythms for one bar of melody, in eighth notes (each adds up to 8)
  const RHY = [[2, 2, 2, 2], [3, 1, 2, 2], [2, 1, 1, 4], [1, 1, 2, 2, 2], [4, 2, 2], [2, 2, 4], [3, 1, 4], [1, 1, 1, 1, 4], [2, 2, 1, 1, 2], [3, 3, 2]];
  const CAD = [[4, 4], [2, 2, 4], [6, 2], [8]];
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }

  function compose(day, season, weather, night) {
    const S = SEASON[season] || SEASON.Spring, r = rng(day * 7919 + season.length * 131 + 17);
    const pick = (a) => a[Math.floor(r() * a.length)];
    const mode = MODES[pick(S.modes)];
    const root = S.root + pick([0, 2, -2, 5, -3]);
    const prog = pick(S.progs);
    let progB = pick(S.progs); if (progB === prog) progB = S.progs[(S.progs.indexOf(prog) + 1) % S.progs.length];
    const deg = (d, oct) => root + 12 * (oct || 0) + mode[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7);
    const tones = (c) => [c, c + 2, c + 4];
    const nearest = (cands, cur) => cands.reduce((a, b) => (Math.abs(b - cur) < Math.abs(a - cur) ? b : a));

    // one bar of melody over chord c, starting near `cur`; returns { notes: [ {at, len, d} ], end }
    function bar(c, cur, rhythm, cadence) {
      const out = []; let at = 0;
      rhythm.forEach((len, i) => {
        const strong = at === 0 || at === 4 || len >= 3;
        let d;
        if (cadence && i === rhythm.length - 1) d = nearest([c, c + 7, c - 7, 0, 7], cur);
        else if (strong) d = nearest(tones(c).concat(tones(c).map((x) => x + 7)), cur + (r() < 0.5 ? 1 : -1));
        else d = cur + pick([-1, -1, 1, 1, 2, -2, 0]);
        d = Math.max(2, Math.min(13, d));
        out.push({ at, len, d }); cur = d; at += len;
      });
      return { notes: out, end: cur };
    }
    // a four-bar phrase: a motif, the motif moved onto the next chord, something new, a cadence
    function phrase(chords, start, motifRhythm) {
      const res = []; let cur = start;
      const m1 = bar(chords[0], cur, motifRhythm); res.push(m1.notes); cur = m1.end;
      // bar 2 repeats the motif's rhythm and shape, shifted to fit the chord
      const shift = nearest(tones(chords[1]), m1.notes[0].d) - m1.notes[0].d;
      const m2 = m1.notes.map((n) => ({ at: n.at, len: n.len, d: Math.max(2, Math.min(13, n.d + shift)) })); res.push(m2); cur = m2[m2.length - 1].d;
      const m3 = bar(chords[2], cur, pick(RHY)); res.push(m3.notes); cur = m3.end;
      const m4 = bar(chords[3], cur, pick(CAD), true); res.push(m4.notes);
      return res;
    }
    const motif = pick(RHY), motifB = pick(RHY);
    const A = phrase(prog, 7, motif), A2 = phrase(prog, 7, motif), B = phrase(progB, 9, motifB);
    // A' keeps A's opening and lands on the home note at the end
    const Ap = [A[0], A[1], A2[2], [{ at: 0, len: 2, d: A2[3][0] ? A2[3][0].d : 9 }, { at: 2, len: 6, d: 7 }]];
    const bars = [].concat(A, Ap, B, Ap), chords = [].concat(prog, prog, progB, prog);
    // flatten to 8 steps per bar
    const sparse = night || weather === "Rain" ? 0.25 : 0, lead = new Array(128).fill(null);
    bars.forEach((notes, b) => notes.forEach((n) => { if (r() >= sparse || n.at === 0) lead[b * 8 + n.at] = { n: deg(n.d, 0), len: n.len }; }));

    let bpm = S.bpm;
    if (weather === "Rain") bpm *= 0.9; if (weather === "Breezy") bpm *= 1.04; if (night) bpm *= 0.78;
    let style = S.style, leadInst = S.lead;
    if (night) { style = "pad"; leadInst = season === "Winter" ? "bell" : "epiano"; }
    if (weather === "Snow") leadInst = "bell";
    if (weather === "Rain" && style === "boomchick") style = "guitar";
    return {
      lead, chords, deg, bpm, style, leadInst,
      shimmer: weather === "Breezy" || (season === "Summer" && !night),
      shaker: !night && weather !== "Snow" && (season === "Summer" || season === "Spring"),
      kick: !night && season === "Summer" && weather !== "Rain",
      pad: style === "pad" || season === "Autumn" || weather === "Rain",
      bright: weather === "Rain" || night ? 1600 : season === "Winter" ? 2400 : 4200
    };
  }

  /* ---------------------------------------------------------------- instruments */
  function setup() {
    const A = ACM.Audio; if (!A || !A.context) return false;
    const c = A.context(); if (!c) return false;
    if (ctx === c) return true;
    build(c, A.output ? A.output() : c.destination);
    return true;
  }
  function build(c, out) {
    ctx = c;
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // a small room: a generated reverb tail
    verb = ctx.createConvolver();
    const len = Math.floor(ctx.sampleRate * 2.2), ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const x = ir.getChannelData(ch); for (let i = 0; i < len; i++) x[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
    verb.buffer = ir;
    filt = ctx.createBiquadFilter(); filt.type = "lowpass"; filt.frequency.value = 4000; filt.Q.value = 0.4;
    dry = ctx.createGain(); dry.gain.value = 0.82; wet = ctx.createGain(); wet.gain.value = 0.3;
    bus = ctx.createGain(); bus.gain.value = 0;
    filt.connect(dry); filt.connect(verb); verb.connect(wet); dry.connect(bus); wet.connect(bus);
    bus.connect(out);
  }
  const osc = (type, f, t) => { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); return o; };
  function env(g, t, a, peak, hold, rel) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.setValueAtTime(peak, t + a + hold); g.gain.exponentialRampToValueAtTime(0.0001, t + a + hold + rel); return t + a + hold + rel; }
  function play(inst, t, f, dur, vol) {
    const g = ctx.createGain(); g.connect(filt);
    let end;
    if (inst === "flute" || inst === "clarinet") {
      // soft breathy lead: triangle + a little octave sine, with a gentle vibrato that eases in
      const o1 = osc("triangle", f, t), o2 = osc(inst === "clarinet" ? "square" : "sine", f * (inst === "clarinet" ? 1 : 2), t);
      const g2 = ctx.createGain(); g2.gain.value = inst === "clarinet" ? 0.06 : 0.12;
      const lf = osc("sine", 5.2, t), lg = ctx.createGain(); lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * 0.006, t + 0.25);
      lf.connect(lg); lg.connect(o1.frequency); lg.connect(o2.frequency);
      const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = inst === "clarinet" ? 1500 : 2600;
      o1.connect(lp); o2.connect(g2); g2.connect(lp); lp.connect(g);
      end = env(g, t, 0.05, vol, Math.max(0.05, dur - 0.12), 0.18);
      [o1, o2, lf].forEach((o) => { o.start(t); o.stop(end + 0.05); });
    } else if (inst === "epiano") {
      // a mellow electric piano: sine with soft overtones and a bell-ish attack
      const o1 = osc("sine", f, t), o2 = osc("sine", f * 2, t), o3 = osc("sine", f * 3.01, t);
      const g2 = ctx.createGain(), g3 = ctx.createGain(); g2.gain.value = 0.22; g3.gain.setValueAtTime(0.12, t); g3.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      o1.connect(g); o2.connect(g2); g2.connect(g); o3.connect(g3); g3.connect(g);
      end = env(g, t, 0.006, vol, 0.02, Math.max(0.6, dur * 1.4));
      [o1, o2, o3].forEach((o) => { o.start(t); o.stop(end + 0.05); });
    } else if (inst === "pluck" || inst === "banjo") {
      // guitar / banjo: a bright saw whose filter closes fast, like a plucked string
      const o = osc("sawtooth", f, t), lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.Q.value = inst === "banjo" ? 4 : 1;
      lp.frequency.setValueAtTime(inst === "banjo" ? 4200 : 2600, t); lp.frequency.exponentialRampToValueAtTime(inst === "banjo" ? 900 : 500, t + 0.22);
      o.connect(lp); lp.connect(g);
      end = env(g, t, 0.003, vol, 0, inst === "banjo" ? 0.35 : 0.7);
      o.start(t); o.stop(end + 0.05);
    } else if (inst === "bass") {
      const o1 = osc("triangle", f, t), o2 = osc("sine", f, t), lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 600;
      o1.connect(lp); o2.connect(lp); lp.connect(g);
      end = env(g, t, 0.01, vol, Math.max(0.05, dur * 0.6), 0.25);
      [o1, o2].forEach((o) => { o.start(t); o.stop(end + 0.05); });
    } else if (inst === "pad") {
      // a warm, slow synth pad: two detuned saws, filtered dark
      const o1 = osc("sawtooth", f, t), o2 = osc("sawtooth", f, t); o1.detune.value = -7; o2.detune.value = 7;
      const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 900;
      o1.connect(lp); o2.connect(lp); lp.connect(g);
      end = env(g, t, Math.min(0.8, dur * 0.35), vol, Math.max(0.1, dur * 0.5), Math.max(0.6, dur * 0.4));
      [o1, o2].forEach((o) => { o.start(t); o.stop(end + 0.05); });
    } else if (inst === "bell") {
      // music box: pure sine with a high, fast-fading partial
      const o1 = osc("sine", f, t), o2 = osc("sine", f * 4.02, t), g2 = ctx.createGain();
      g2.gain.setValueAtTime(0.25, t); g2.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
      o1.connect(g); o2.connect(g2); g2.connect(g);
      end = env(g, t, 0.004, vol, 0, Math.max(1.2, dur * 1.5));
      [o1, o2].forEach((o) => { o.start(t); o.stop(end + 0.05); });
    }
  }
  function shaker(t, vol) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf; f.type = "bandpass"; f.frequency.value = 7000; f.Q.value = 0.8;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    s.connect(f); f.connect(g); g.connect(filt); s.start(t, Math.random() * 0.3); s.stop(t + 0.12);
  }
  function kick(t, vol) {
    const o = osc("sine", 110, t), g = ctx.createGain();
    o.frequency.exponentialRampToValueAtTime(42, t + 0.14);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    o.connect(g); g.connect(filt); o.start(t); o.stop(t + 0.2);
  }

  /* ---------------------------------------------------------------- the band */
  function playStep(t) {
    const S = song, e = 60 / S.bpm / 2, bar = Math.floor(step / 8) % 16, i = step % 8;
    const c = S.chords[bar], D = S.deg, lead = S.lead[step % 128];
    const chordNotes = [c, c + 2, c + 4];
    // melody
    if (lead) play(S.leadInst, t, mtof(lead.n + (S.leadInst === "bell" ? 12 : 0)), e * lead.len * 0.96, { flute: 0.13, clarinet: 0.12, epiano: 0.16, bell: 0.12 }[S.leadInst] || 0.12);
    // pad under everything that wants one, one chord per bar
    if (S.pad && i === 0) chordNotes.forEach((d) => play("pad", t, mtof(D(d, 0)), e * 8, 0.022));
    // accompaniment
    if (S.style === "piano") {
      // broken chords: low root, then the chord rolling up and back
      if (i === 0) play("bass", t, mtof(D(c, -2)), e * 4, 0.16);
      if (i === 4) play("bass", t, mtof(D(c + 4, -2)), e * 4, 0.12);
      const roll = [c, c + 4, c + 7, c + 4, c + 2, c + 4, c + 7, c + 4][i];
      play("epiano", t, mtof(D(roll, -1)), e, 0.07);
    } else if (S.style === "boomchick") {
      // country boom-chick: bass on 1 and 3, a strummed banjo chord on 2 and 4
      if (i === 0) play("bass", t, mtof(D(c, -2)), e * 2, 0.18);
      if (i === 4) play("bass", t, mtof(D(c + 4, -2)), e * 2, 0.16);
      if (i === 2 || i === 6) chordNotes.forEach((d, k) => play("banjo", t + k * 0.012, mtof(D(d, 0)), e, 0.035));
    } else if (S.style === "guitar") {
      // slow fingerpicked arpeggio
      if (i === 0) play("bass", t, mtof(D(c, -2)), e * 6, 0.15);
      const pat = [c, c + 4, c + 7, c + 9, c + 7, c + 4, c + 2, c + 4][i];
      if (i % 2 === 0 || S.bpm > 80) play("pluck", t, mtof(D(pat, -1)), e * 2, 0.05);
    } else if (S.style === "pad") {
      // sparse piano: a low note and a soft chord, then space
      if (i === 0) { play("bass", t, mtof(D(c, -2)), e * 7, 0.12); chordNotes.forEach((d) => play("epiano", t + 0.02, mtof(D(d, -1)), e * 4, 0.045)); }
      if (i === 5 && bar % 2 === 1) play("epiano", t, mtof(D(c + 4, 0)), e * 2, 0.04);
    }
    // a breeze: a quiet shimmering arpeggio high up
    if (S.shimmer && i % 2 === 1) play("bell", t, mtof(D([c, c + 2, c + 4, c + 7][(i >> 1) % 4], 1)), e, 0.018);
    if (S.shaker && i % 2 === 1) shaker(t, i === 3 || i === 7 ? 0.035 : 0.022);
    if (S.kick && (i === 0 || i === 4)) kick(t, 0.16);
    step++;
  }

  function wanted() {
    const G = ACM.Game, st = G && G.state;
    if (!st || !st.dayCount) return null;
    const hr = ((st.timeMin || 480) / 60) % 24, night = hr >= 20.5 || hr < 6;
    return { key: [st.dayCount, st.season, st.weather, night].join("|"), day: st.dayCount, season: st.season || "Spring", weather: st.weather || "Sunny", night };
  }
  function tick() {
    if (!setup()) return;
    const muted = ACM.Audio.isMuted && ACM.Audio.isMuted();
    const target = on && !muted ? 0.6 : 0;
    if (Math.abs(bus.gain.value - target) > 0.01 && !pending) bus.gain.setTargetAtTime(target, ctx.currentTime, 0.4);
    if (!on || muted) { song = null; songKey = ""; return; }
    const w = wanted(); if (!w) return;
    // a new day, season, weather or nightfall: change songs at the end of a bar, with a fade
    if (w.key !== songKey) {
      if (!song) { song = compose(w.day, w.season, w.weather, w.night); songKey = w.key; step = 0; nextT = ctx.currentTime + 0.15; filt.frequency.setValueAtTime(song.bright, ctx.currentTime); }
      else if (!pending) pending = w;
    }
    // schedule a full second ahead: if a slow Chromebook stalls the page for a moment (felling a tree, a
    // busy frame), the notes are already queued on the audio thread and the music doesn't drop out
    if (ctx.state === "suspended") { try { ctx.resume(); } catch (e) {} }
    const ahead = ctx.currentTime + 1.0;
    while (nextT < ahead) {
      if (pending && step % 8 === 0) {
        song = compose(pending.day, pending.season, pending.weather, pending.night); songKey = pending.key; pending = null; step = 0;
        filt.frequency.setTargetAtTime(song.bright, nextT, 0.5);
        bus.gain.cancelScheduledValues(nextT); bus.gain.setValueAtTime(0.0001, nextT); bus.gain.linearRampToValueAtTime(target, nextT + 2);
        nextT += 0.6;                                            // a short breath between songs
      }
      playStep(nextT);
      nextT += 60 / song.bpm / 2;
    }
  }
  function start() { if (!timer) timer = setInterval(tick, 90); }
  start();

  function setOn(v) {
    on = !!v;
    try { localStorage.setItem("acm_music", on ? "1" : "0"); } catch (e) {}
    if (ACM.Audio && ACM.Audio.init) ACM.Audio.init();
    tick();
  }
  /* renders a stretch of one day's tune offline (for previews and checks); resolves to an AudioBuffer */
  function renderPreview(day, season, weather, night, secs) {
    const saved = { ctx, bus, filt, dry, wet, verb, noiseBuf, song, step };
    const oc = new OfflineAudioContext(2, Math.floor(44100 * secs), 44100);
    build(oc, oc.destination);
    bus.gain.value = 0.6;
    song = compose(day, season, weather, night); step = 0; filt.frequency.value = song.bright;
    for (let t = 0.1; t < secs - 1; t += 60 / song.bpm / 2) playStep(t);
    const restore = () => { ({ ctx, bus, filt, dry, wet, verb, noiseBuf, song, step } = saved); };
    restore();
    return oc.startRendering();
  }
  return { setOn, isOn: () => on, compose, renderPreview, nowPlaying: () => songKey };
})();
