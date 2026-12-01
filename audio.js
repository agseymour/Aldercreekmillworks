window.ACM = window.ACM || {};

/**
 * ACM.Audio — every sound in the game is synthesized with the Web Audio API (no audio files).
 * Ambient layers: wind, river, rain, birdsong (day); at night crickets, owls, frogs, a whip-poor-will and a far-off wolf.
 * One-shot effects: footsteps by surface, axe chops, tree falls, planting, UI chimes.
 * Browsers only allow sound after a click, so init() is called from the Start button.
 */
ACM.Audio = (function () {
  let ctx = null, master = null, muted = false;
  let windG = null, windF = null, riverG = null, rainG = null;
  let whiteBuf = null;
  let nextBird = 0, nextCricket = 0, nextOwl = 0, lastStep = 0;
  let nextWolf = 0, nextBarred = 0, nextFrog = 0, nextNightjar = 0;
  let outside = null, outLP = null;   // the bus outdoor sounds run through (muffled indoors)
  let env = { hour: 12, season: "Spring", weather: "Sunny", waterDist: 99, inside: false };

  try { muted = localStorage.getItem("acm_muted") === "1"; } catch (e) {}

  function init() {
    if (ctx) { try { ctx.resume(); } catch (e) {} return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.9;
      master.connect(ctx.destination);
      outLP = ctx.createBiquadFilter(); outLP.type = "lowpass"; outLP.frequency.value = 18000; outLP.Q.value = 0.5;
      outside = ctx.createGain(); outside.gain.value = 1;
      outside.connect(outLP); outLP.connect(master);

      const len = ctx.sampleRate * 2;
      whiteBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = whiteBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      const brownBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const bd = brownBuf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) { last = (last + 0.02 * d[i]) / 1.02; bd[i] = last * 3.5; }

      const loop = (buf) => { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.start(); return s; };

      // wind: brown noise, band-passed, slowly breathing
      const wind = loop(brownBuf);
      windF = ctx.createBiquadFilter(); windF.type = "bandpass"; windF.frequency.value = 420; windF.Q.value = 0.6;
      windG = ctx.createGain(); windG.gain.value = 0.04;
      wind.connect(windF); windF.connect(windG); windG.connect(outside);
      const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07;
      const lfoG = ctx.createGain(); lfoG.gain.value = 0.02;
      lfo.connect(lfoG); lfoG.connect(windG.gain); lfo.start();

      // river: white noise, low-passed
      const river = loop(whiteBuf);
      const rf = ctx.createBiquadFilter(); rf.type = "lowpass"; rf.frequency.value = 900;
      riverG = ctx.createGain(); riverG.gain.value = 0;
      river.connect(rf); rf.connect(riverG); riverG.connect(outside);

      // rain: white noise, high-passed
      const rain = loop(whiteBuf);
      const rnf = ctx.createBiquadFilter(); rnf.type = "highpass"; rnf.frequency.value = 1800;
      rainG = ctx.createGain(); rainG.gain.value = 0;
      rain.connect(rnf); rnf.connect(rainG); rainG.connect(outside);
    } catch (e) { ctx = null; }
  }

  function setMuted(m) {
    muted = !!m;
    try { localStorage.setItem("acm_muted", muted ? "1" : "0"); } catch (e) {}
    if (master) master.gain.setTargetAtTime(muted ? 0 : 0.9, ctx.currentTime, 0.05);
  }
  const isMuted = () => muted;

  function pan() {
    if (!ctx.createStereoPanner) return null;
    const p = ctx.createStereoPanner();
    p.pan.value = Math.random() * 1.6 - 0.8;
    return p;
  }

  function chirp(vol) {
    const t = ctx.currentTime;
    const n = 2 + Math.floor(Math.random() * 4);
    const base = 2100 + Math.random() * 2300;
    const p = pan();
    const out = ctx.createGain();
    out.gain.value = vol;
    if (p) { out.connect(p); p.connect(outside); } else out.connect(outside);
    for (let i = 0; i < n; i++) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = "sine";
      const st = t + i * (0.09 + Math.random() * 0.05);
      o.frequency.setValueAtTime(base * (1 + Math.random() * 0.1), st);
      o.frequency.exponentialRampToValueAtTime(base * (1.2 + Math.random() * 0.4), st + 0.06);
      g.gain.setValueAtTime(0.0001, st);
      g.gain.linearRampToValueAtTime(1, st + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, st + 0.09);
      o.connect(g); g.connect(out);
      o.start(st); o.stop(st + 0.1);
    }
  }

  function cricket() {
    const t = ctx.currentTime;
    const out = ctx.createGain();
    out.gain.value = 0.012;
    const p = pan();
    if (p) { out.connect(p); p.connect(outside); } else out.connect(outside);
    for (let i = 0; i < 4; i++) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = "sine";
      o.frequency.value = 4300 + Math.random() * 300;
      const st = t + i * 0.07;
      g.gain.setValueAtTime(0.0001, st);
      g.gain.linearRampToValueAtTime(1, st + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, st + 0.05);
      o.connect(g); g.connect(out);
      o.start(st); o.stop(st + 0.06);
    }
  }

  function owl() {
    const t = ctx.currentTime;
    [0, 0.45, 0.95].forEach((dt, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = "sine";
      o.frequency.setValueAtTime(i === 2 ? 330 : 400, t + dt);
      o.frequency.linearRampToValueAtTime(i === 2 ? 290 : 360, t + dt + 0.3);
      g.gain.setValueAtTime(0.0001, t + dt);
      g.gain.linearRampToValueAtTime(0.03, t + dt + 0.06);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dt + 0.34);
      o.connect(g); g.connect(outside);
      o.start(t + dt); o.stop(t + dt + 0.4);
    });
  }

  // a lone wolf far off: a long rising-then-falling howl, a little vibrato, muffled by distance
  function wolf() {
    const t = ctx.currentTime, p = pan(), lp = ctx.createBiquadFilter();
    lp.type = "lowpass"; lp.frequency.value = 1400;
    if (p) { lp.connect(p); p.connect(outside); } else lp.connect(outside);
    const dur = 3.2 + Math.random() * 1.2, base = 300 + Math.random() * 60;
    [1, 2].forEach((h) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = "sine";
      o.frequency.setValueAtTime(base * h, t);
      o.frequency.linearRampToValueAtTime(base * 1.7 * h, t + 0.6);
      o.frequency.linearRampToValueAtTime(base * 1.6 * h, t + dur * 0.7);
      o.frequency.linearRampToValueAtTime(base * 1.05 * h, t + dur);
      const vib = ctx.createOscillator(), vg = ctx.createGain(); vib.frequency.value = 5; vg.gain.value = 4 * h;
      vib.connect(vg); vg.connect(o.frequency);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(h === 1 ? 0.03 : 0.008, t + 0.5);
      g.gain.setValueAtTime(h === 1 ? 0.028 : 0.007, t + dur * 0.75);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(lp);
      o.start(t); vib.start(t); o.stop(t + dur + 0.05); vib.stop(t + dur + 0.05);
    });
  }

  // a barred owl: "who cooks for you, who cooks for you-all", the last note sliding down
  function barredOwl() {
    const t = ctx.currentTime, p = pan(), out = ctx.createGain(); out.gain.value = 1;
    if (p) { out.connect(p); p.connect(outside); } else out.connect(outside);
    const notes = [[0, 360, 0.18], [0.28, 380, 0.18], [0.55, 400, 0.2], [0.95, 380, 0.16], [1.2, 360, 0.16], [1.45, 400, 0.22], [1.8, 390, 0.6]];
    notes.forEach(([dt, f, d], i) => {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = "sine";
      o.frequency.setValueAtTime(f, t + dt);
      o.frequency.linearRampToValueAtTime(i === notes.length - 1 ? f * 0.72 : f * 0.94, t + dt + d);
      g.gain.setValueAtTime(0.0001, t + dt); g.gain.linearRampToValueAtTime(0.026, t + dt + 0.04); g.gain.exponentialRampToValueAtTime(0.0001, t + dt + d);
      o.connect(g); g.connect(out); o.start(t + dt); o.stop(t + dt + d + 0.05);
    });
  }

  // spring peepers and tree frogs: a few quick rising peeps or a rolling trill
  function frog() {
    const t = ctx.currentTime, p = pan(), out = ctx.createGain(); out.gain.value = 0.014;
    if (p) { out.connect(p); p.connect(outside); } else out.connect(outside);
    const trill = Math.random() < 0.4, n = trill ? 14 : 2 + Math.floor(Math.random() * 3), base = trill ? 1100 + Math.random() * 300 : 2600 + Math.random() * 400;
    for (let i = 0; i < n; i++) {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = trill ? "triangle" : "sine";
      const st = t + i * (trill ? 0.04 : 0.32), d = trill ? 0.03 : 0.12;
      o.frequency.setValueAtTime(base, st); o.frequency.linearRampToValueAtTime(base * (trill ? 1 : 1.18), st + d);
      g.gain.setValueAtTime(0.0001, st); g.gain.linearRampToValueAtTime(1, st + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, st + d);
      o.connect(g); g.connect(out); o.start(st); o.stop(st + d + 0.02);
    }
  }

  // a whip-poor-will calling its name a few times from the edge of the woods
  function nightjar() {
    const t = ctx.currentTime, p = pan(), out = ctx.createGain(); out.gain.value = 0.018;
    if (p) { out.connect(p); p.connect(outside); } else out.connect(outside);
    const reps = 3 + Math.floor(Math.random() * 4);
    for (let r = 0; r < reps; r++) {
      const s0 = t + r * 0.9;
      [[0, 1400, 1300, 0.08], [0.12, 1250, 1100, 0.07], [0.24, 1500, 2000, 0.2]].forEach(([dt, f0, f1, d]) => {
        const o = ctx.createOscillator(), g = ctx.createGain(); o.type = "sine";
        o.frequency.setValueAtTime(f0, s0 + dt); o.frequency.exponentialRampToValueAtTime(f1, s0 + dt + d);
        g.gain.setValueAtTime(0.0001, s0 + dt); g.gain.linearRampToValueAtTime(1, s0 + dt + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, s0 + dt + d);
        o.connect(g); g.connect(out); o.start(s0 + dt); o.stop(s0 + dt + d + 0.02);
      });
    }
  }

  function noiseBurst(dur, freq, type, vol, q) {
    const s = ctx.createBufferSource(); s.buffer = whiteBuf;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; if (q) f.Q.value = q;
    const g = ctx.createGain();
    const t = ctx.currentTime;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.006);   // a few ms of attack: no click
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(master);
    s.start(t, Math.random()); s.stop(t + dur + 0.02);
  }

  function thump(freq, dur, vol, type) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    const t = ctx.currentTime;
    o.type = type || "sine";
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * 0.5), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.02);
  }

  function tone(freq, dur, vol, delay, type) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    const t = ctx.currentTime + (delay || 0);
    o.type = type || "triangle";
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.02);
  }

  function sfx(name) {
    if (!ctx || muted) return;
    switch (name) {
      // Axe strokes are kept soft and a little rounded: sharp, loud repeated hits make some PCs' built-in audio
      // "enhancements" (automatic volume levelling) pull everything down, so the music seemed to vanish while chopping.
      case "chop": thump(150, 0.12, 0.16, "triangle"); noiseBurst(0.09, 1500, "bandpass", 0.1, 1.2); break;
      case "fell":
        noiseBurst(0.7, 700, "lowpass", 0.2);
        thump(90, 0.5, 0.24, "sine");
        for (let i = 0; i < 4; i++) setTimeout(() => ctx && noiseBurst(0.08, 2400, "bandpass", 0.07, 1), 60 + i * 70);
        break;
      case "plant": thump(120, 0.14, 0.25); noiseBurst(0.12, 500, "lowpass", 0.22); break;
      case "click": tone(700, 0.05, 0.05); break;
      case "good": tone(660, 0.12, 0.08); tone(880, 0.16, 0.08, 0.09); break;
      case "bad": tone(200, 0.2, 0.09, 0, "sawtooth"); break;
      case "coin": tone(1320, 0.08, 0.06, 0, "square"); tone(1760, 0.14, 0.06, 0.07, "square"); break;
      case "door": thump(110, 0.18, 0.25, "triangle"); noiseBurst(0.1, 900, "bandpass", 0.1); break;
      case "talk": tone(520, 0.06, 0.05); tone(620, 0.08, 0.05, 0.06); break;
      case "heart": tone(784, 0.1, 0.07); tone(988, 0.1, 0.07, 0.1); tone(1318, 0.22, 0.07, 0.2); break;
      case "sleep": tone(392, 0.4, 0.07, 0, "sine"); tone(330, 0.6, 0.07, 0.35, "sine"); tone(262, 0.9, 0.07, 0.8, "sine"); break;
      default: break;
    }
  }

  function step(surface) {
    if (!ctx || muted) return;
    const now = ctx.currentTime;
    if (now - lastStep < 0.12) return;
    lastStep = now;
    if (surface === "path") noiseBurst(0.07, 1500, "bandpass", 0.05, 0.9);
    else if (surface === "floor") { thump(150, 0.07, 0.09, "triangle"); noiseBurst(0.05, 900, "bandpass", 0.03); }
    else if (surface === "bridge") { thump(190, 0.09, 0.11, "triangle"); }
    else if (surface === "sand") noiseBurst(0.09, 1100, "lowpass", 0.05);
    else if (surface === "cobble") noiseBurst(0.05, 2200, "bandpass", 0.05, 1.4);
    else noiseBurst(0.08, 600, "lowpass", 0.04);
  }

  function update(e) {
    if (!ctx) return;
    env = Object.assign(env, e);
    const t = ctx.currentTime;
    const hour = env.hour;
    const day = hour >= 5.5 && hour < 20.5;
    const night = !day;
    const rainy = env.weather === "Rain";
    const windy = env.weather === "Breezy" || env.weather === "Snow" || env.season === "Winter";
    const inMul = 1;                                   // indoors is handled by the outside bus below
    // through the walls: quieter and muffled (the change glides over about half a second, like a door closing)
    outside.gain.setTargetAtTime(env.inside ? 0.22 : 1, t, 0.25);
    outLP.frequency.setTargetAtTime(env.inside ? 700 : 18000, t, 0.25);

    windG.gain.setTargetAtTime((windy ? 0.085 : 0.04) * inMul, t, 0.8);
    windF.frequency.setTargetAtTime(windy ? 520 : 380, t, 1);
    riverG.gain.setTargetAtTime(Math.max(0, 1 - env.waterDist / 9) * 0.09 * inMul, t, 0.5);
    rainG.gain.setTargetAtTime((rainy ? 0.045 : 0) * inMul, t, 1.2);

    if (muted) return;
    if (day && !rainy && t >= nextBird) {
      chirp((env.season === "Winter" ? 0.03 : 0.05) * inMul);
      nextBird = t + (env.season === "Winter" ? 8 + Math.random() * 10 : 1.8 + Math.random() * 5.5);
    }
    if (night && !rainy && env.season !== "Winter" && t >= nextCricket) {
      cricket();
      nextCricket = t + 0.35 + Math.random() * 0.5;
    }
    if (night && t >= nextOwl) {
      owl();
      nextOwl = t + 14 + Math.random() * 18;
    }
    if (night && !rainy && t >= nextBarred) {
      if (nextBarred) barredOwl();
      nextBarred = t + 35 + Math.random() * 45;
    }
    if (night && t >= nextWolf) {
      if (nextWolf) wolf();                            // never right at nightfall: the first howl comes a while in
      nextWolf = t + 70 + Math.random() * 80;
    }
    const warm = env.season === "Spring" || env.season === "Summer";
    if (night && warm && t >= nextFrog) {
      frog();
      nextFrog = t + (env.waterDist < 10 ? 1.2 : 3) + Math.random() * 3;
    }
    if (night && warm && !rainy && t >= nextNightjar) {
      if (nextNightjar) nightjar();
      nextNightjar = t + 40 + Math.random() * 50;
    }
    if (day) { nextWolf = t + 25 + Math.random() * 40; nextBarred = t + 10 + Math.random() * 20; nextNightjar = t + 15 + Math.random() * 30; }
  }

  /* the cutscene plays its own music on this context; the ambience ducks underneath it */
  function context() { return ctx; }
  function duck(level, secs) {
    if (!ctx || !master) return;
    const t = ctx.currentTime, target = muted ? 0 : 0.9 * level;
    master.gain.cancelScheduledValues(t); master.gain.setValueAtTime(master.gain.value, t); master.gain.linearRampToValueAtTime(Math.max(0, target), t + (secs || 1));
  }

  const output = () => master;   // the music plays through here, so mute and the cutscene duck apply to it
  return { init, update, sfx, step, setMuted, isMuted, context, duck, output };
})();
