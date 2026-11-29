window.ACM = window.ACM || {};

/**
 * ACM.Music: a simple 8-bit soundtrack, composed in code (no audio files).
 * Each in-game day gets a new tune, built from a seed of the day number, so the same day always sounds the same.
 *   season  sets the key, mode and tempo: Spring bright and bouncy, Summer sunny and quick, Autumn mellow,
 *           Winter slow and minor with bell tones
 *   weather colours it: Rain softer and slower, Breezy adds a shimmering arpeggio, Snow sparse bells
 *   night   drops the drums and slows to a lullaby
 * Voices are classic chip channels: a pulse-wave lead, a pulse arpeggio, a triangle bass and a noise hi-hat.
 * It plays through the game's sound (so the speaker button and the cutscene duck it too), and the 🎵 button
 * turns just the music on or off (remembered on this device).
 */
ACM.Music = (function () {
  let on = true;
  try { on = localStorage.getItem("acm_music") !== "0"; } catch (e) {}
  let ctx = null, bus = null, filt = null, pulse25 = null, pulse12 = null, noiseBuf = null;
  let song = null, songKey = "", step = 0, nextT = 0, timer = null, pending = null;

  /* ---------------------------------------------------------------- theory */
  const MODES = {
    major: [0, 2, 4, 5, 7, 9, 11], lydian: [0, 2, 4, 6, 7, 9, 11], mixo: [0, 2, 4, 5, 7, 9, 10],
    dorian: [0, 2, 3, 5, 7, 9, 10], minor: [0, 2, 3, 5, 7, 8, 10]
  };
  const SEASON = {
    Spring: { root: 60, modes: ["major", "mixo"], bpm: 112, progs: [[0, 4, 5, 3], [0, 5, 3, 4], [0, 3, 4, 4], [0, 2, 3, 4]] },
    Summer: { root: 62, modes: ["major", "lydian"], bpm: 124, progs: [[0, 4, 5, 3], [0, 3, 0, 4], [3, 4, 0, 5], [0, 5, 1, 4]] },
    Autumn: { root: 57, modes: ["dorian", "mixo"], bpm: 96, progs: [[0, 3, 0, 4], [0, 6, 3, 4], [0, 2, 3, 0], [0, 3, 6, 4]] },
    Winter: { root: 55, modes: ["minor", "dorian"], bpm: 78, progs: [[0, 5, 2, 6], [0, 3, 4, 0], [0, 5, 3, 4], [0, 6, 5, 4]] }
  };
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }

  /* A song is 4 bars of chords x 4 sections (A A' B A'), 8 steps (eighth notes) per bar = 128 steps. */
  function compose(day, season, weather, night) {
    const S = SEASON[season] || SEASON.Spring, r = rng(day * 7919 + season.length * 131 + 17);
    const mode = MODES[S.modes[Math.floor(r() * S.modes.length)]];
    const root = S.root + [0, 2, -3, 5][Math.floor(r() * 4)];
    const prog = S.progs[Math.floor(r() * S.progs.length)];
    const progB = S.progs[(S.progs.indexOf(prog) + 1 + Math.floor(r() * (S.progs.length - 1))) % S.progs.length];
    const deg = (d, oct) => root + 12 * (oct || 0) + mode[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7);
    const chordTones = (c) => [c, c + 2, c + 4];
    // the lead: a seeded walk that leans on chord tones on strong beats, with rests and held notes
    function phrase(chords, density) {
      const out = []; let cur = chords[0] + 7;
      chords.forEach((c) => {
        for (let i = 0; i < 8; i++) {
          const strong = i % 4 === 0, roll = r();
          if (!strong && roll > density) { out.push(null); continue; }
          if (strong) { const tones = chordTones(c).map((t) => t + 7); cur = tones.reduce((a, b) => (Math.abs(b - cur) < Math.abs(a - cur) ? b : a)); if (r() < 0.3) cur = tones[Math.floor(r() * 3)]; }
          else cur += [-2, -1, -1, 1, 1, 2, 0][Math.floor(r() * 7)];
          cur = Math.max(5, Math.min(14, cur));
          out.push({ n: deg(cur, 1), len: strong && r() < 0.35 ? 2 : 1 });
        }
      });
      return out;
    }
    let density = { Spring: 0.62, Summer: 0.7, Autumn: 0.5, Winter: 0.36 }[season] || 0.55;
    if (weather === "Rain") density *= 0.75; if (weather === "Snow") density *= 0.7; if (night) density *= 0.65;
    const A = phrase(prog, density), A2 = phrase(prog, density), B = phrase(progB, density * 1.1);
    // A' keeps A's first half and answers it with a new second half that ends on the root
    const Ap = A.slice(0, 16).concat(A2.slice(16)); Ap[31] = null; Ap[24] = { n: deg(7, 1), len: 4 };
    const lead = [].concat(A, Ap, B, Ap);
    const chords = [].concat(prog, prog, progB, prog);
    let bpm = S.bpm;
    if (weather === "Rain") bpm *= 0.88; if (weather === "Breezy") bpm *= 1.05; if (night) bpm *= 0.8;
    return {
      lead, chords, deg, bpm,
      leadWave: season === "Winter" || weather === "Snow" ? "bell" : season === "Autumn" || night ? "tri" : "p25",
      arp: weather === "Breezy" || season === "Summer" || (season === "Spring" && r() < 0.5),
      drums: !night && weather !== "Snow" && season !== "Winter" ? (weather === "Rain" ? 1 : 2) : 0,
      bright: weather === "Rain" || night ? 1400 : season === "Winter" ? 2200 : 3200
    };
  }

  /* ---------------------------------------------------------------- sound */
  function setup() {
    const A = ACM.Audio; if (!A || !A.context) return false;
    const c = A.context(); if (!c) return false;
    if (ctx === c) return true;
    ctx = c;
    const pw = (duty) => { const n = 32, re = new Float32Array(n), im = new Float32Array(n); for (let k = 1; k < n; k++) im[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty); return ctx.createPeriodicWave(re, im); };
    pulse25 = pw(0.25); pulse12 = pw(0.125);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    filt = ctx.createBiquadFilter(); filt.type = "lowpass"; filt.frequency.value = 3000;
    bus = ctx.createGain(); bus.gain.value = 0;
    filt.connect(bus);
    // into the game's master gain if it has one (so mute and the cutscene duck apply); otherwise straight out
    bus.connect(A.output ? A.output() : ctx.destination);
    return true;
  }
  function note(t, freq, dur, wave, vol) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    if (wave === "p25") o.setPeriodicWave(pulse25); else if (wave === "p12") o.setPeriodicWave(pulse12); else o.type = wave === "bell" ? "sine" : "triangle";
    o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.008);
    if (wave === "bell") g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.4, dur * 1.6));
    else { g.gain.setValueAtTime(vol * 0.8, t + dur * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); }
    o.connect(g); g.connect(filt);
    o.start(t); o.stop(t + Math.max(0.45, dur * 1.7));
    if (wave === "bell") { const o2 = ctx.createOscillator(), g2 = ctx.createGain(); o2.type = "sine"; o2.frequency.value = freq * 3.01; g2.gain.setValueAtTime(vol * 0.25, t); g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.3); o2.connect(g2); g2.connect(filt); o2.start(t); o2.stop(t + 0.35); }
  }
  function hat(t, vol, len) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf; f.type = "highpass"; f.frequency.value = 6000;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(f); f.connect(g); g.connect(filt); s.start(t, Math.random() * 0.3); s.stop(t + len + 0.02);
  }
  function kick(t, vol) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    o.connect(g); g.connect(filt); o.start(t); o.stop(t + 0.16);
  }

  function playStep(t) {
    const S = song, e = 60 / S.bpm / 2, bar = Math.floor(step / 8) % 16, i = step % 8;
    const c = S.chords[bar];
    const ld = S.lead[step % S.lead.length];
    if (ld) note(t, mtof(ld.n), e * ld.len * 0.95, S.leadWave, S.leadWave === "bell" ? 0.16 : S.leadWave === "tri" ? 0.2 : 0.075);
    // bass: root on 1, fifth on 5, octave bounce on the off-beats in faster seasons
    if (i === 0) note(t, mtof(S.deg(c, -2)), e * 3.6, "tri", 0.22);
    else if (i === 4) note(t, mtof(S.deg(c + 4, -2)), e * 3.6, "tri", 0.2);
    else if (S.drums === 2 && i % 2 === 0) note(t, mtof(S.deg(c, -1)), e * 0.9, "tri", 0.12);
    // arpeggio: fast chord tones on a thin pulse
    if (S.arp) { const tones = [c, c + 2, c + 4, c + 7]; note(t, mtof(S.deg(tones[i % 4], 0)), e * 0.5, "p12", 0.03); }
    else if (i === 0 || i === 4) [c, c + 2, c + 4].forEach((d) => note(t, mtof(S.deg(d, 0)), e * 3.5, "p12", 0.018));
    if (S.drums) { if (i % 2 === 1 || S.drums === 2) hat(t, i % 2 ? 0.05 : 0.03, 0.04); if (i === 0 || (S.drums === 2 && i === 4)) kick(t, 0.25); }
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
    const target = on && !muted ? 0.55 : 0;
    if (Math.abs(bus.gain.value - target) > 0.01) bus.gain.setTargetAtTime(target, ctx.currentTime, 0.4);
    if (!on || muted) { song = null; songKey = ""; return; }
    const w = wanted(); if (!w) return;
    // a new day, season, weather or nightfall: change songs at the end of the current bar, with a short fade
    if (w.key !== songKey) {
      if (!song) { song = compose(w.day, w.season, w.weather, w.night); songKey = w.key; step = 0; nextT = ctx.currentTime + 0.1; filt.frequency.setValueAtTime(song.bright, ctx.currentTime); }
      else if (!pending) pending = w;
    }
    const ahead = ctx.currentTime + 0.25;
    while (nextT < ahead) {
      if (pending && step % 8 === 0) {
        song = compose(pending.day, pending.season, pending.weather, pending.night); songKey = pending.key; pending = null; step = 0;
        filt.frequency.setTargetAtTime(song.bright, nextT, 0.5);
        bus.gain.setValueAtTime(0.0001, nextT); bus.gain.linearRampToValueAtTime(target, nextT + 1.5);
        nextT += 0.35;                                            // a short breath between songs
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
  return { setOn, isOn: () => on, compose, nowPlaying: () => songKey };
})();
