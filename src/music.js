// The score, played live by the browser: no sound files.
// The idea is the game's idea. A tune in D minor is answered by its own reflection: every step
// up becomes the same step down. You play the tune, the AI plays the answer. The more the AI
// knows, the louder its answer, the busier the rhythm and the brighter the sound.
(function (root) {
  const BPM = 92, STEP = 60 / BPM / 4, BAR = 16, PASS = 8; // 16 steps to a bar, 8 bars to a pass
  const SCALE = [0, 2, 3, 5, 7, 8, 10];
  const midi = (deg, base = 62) => base + 12 * Math.floor(deg / 7) + SCALE[((deg % 7) + 7) % 7];
  const hz = m => 440 * 2 ** ((m - 69) / 12);
  const mirror = notes => notes.map(([at, deg, len]) => [at, -deg, len]);

  // [step, scale degree, length]; 0 is D. Two bars each.
  const CALLS = [
    [[0, 0, 6], [6, 2, 2], [8, 4, 8], [16, 5, 4], [20, 4, 4], [24, 2, 8]],
    [[0, 2, 6], [6, 4, 2], [8, 6, 8], [16, 4, 4], [20, 3, 4], [24, 1, 8]]
  ];
  // One chord a bar, as scale degrees: Dm, Bb, Gm, Gm7, F, C, Em7b5, Am7.
  const CHORDS = [[0, 2, 4, 8], [-2, 0, 2, 4], [-4, -2, 0, 4], [-4, -2, 0, 2], [-5, -3, -1, 2], [-1, 1, 3, 4], [1, 3, 5, 7], [-3, -1, 1, 3]];
  const ROOTS = [0, -2, -4, -4, -5, -1, -6, -3];
  // The four passes: which voices play, before the tension adds its own.
  const FORM = [{ tune: 0, arp: 0.5 }, { tune: 1, arp: 0.7 }, { tune: 1, arp: 1, high: 1 }, { tune: 0, arp: 0.35, sparse: 1 }];

  // Every note that starts on one step. tension runs from 0 to 1.
  function notesAt(step, tension = 0) {
    const bar = Math.floor(step / BAR), s = step % BAR, b = bar % PASS, form = FORM[Math.floor(bar / PASS) % FORM.length], out = [];
    const chord = CHORDS[b], add = (voice, note, len, vol) => out.push({ voice, note, len, vol });
    if (s === 0) for (const d of chord) add('pad', midi(d), BAR, 0.05);
    // Bass: long notes at first, a pulse once the AI is getting somewhere.
    const low = midi(ROOTS[b], 38);
    if (tension < 0.3 || form.sparse ? s === 0 || s === 10 : s % 2 === 0) add('bass', s === 14 ? low + 12 : low, tension < 0.3 || form.sparse ? 5 : 1.5, s === 0 ? 0.2 : 0.14);
    // Arpeggio: climbs in the first half of a bar and comes back down in the second.
    if (s % 2 === 0 && (!form.sparse || s % 4 === 0)) { const k = s / 2; add('arp', midi(chord[k < 4 ? k : 7 - k] + 7), 1.6, 0.045 * form.arp * (s % 4 ? 0.7 : 1)); }
    if (form.tune) {
      const call = CALLS[b >> 2], reply = b % 4 > 1, at = (b % 2) * BAR + s;
      for (const [t, d, len] of reply ? mirror(call) : call) if (t === at)
        reply ? add('ghost', midi(d), len, 0.05 + 0.05 * tension) : add('tune', midi(d + (form.high ? 7 : 0)), len, form.high ? 0.065 : 0.085);
    }
    if (tension > 0.15 && !form.sparse && s % 4 === 2) add('hat', 0, 0.3, 0.02 + 0.03 * tension);
    if (tension > 0.45 && s % 2 === 1) add('hat', 0, 0.15, 0.018 * tension);
    if (tension > 0.3 ? s === 0 || s === 8 : s === 0 && b % 2 === 0) add('kick', 0, 1.5, 0.16 + 0.12 * tension);
    if (tension > 0.6 && (s === 4 || s === 12)) add('snap', 0, 0.8, 0.05);
    if (tension > 0.75 && (s === 3 || s === 11)) add('kick', 0, 1.2, 0.16); // a racing heart
    return out;
  }

  class Score {
    constructor(ctx, out) {
      this.ctx = ctx; this.step = 0; this.next = 0; this.tension = 0; this.timer = 0;
      this.level = ctx.createGain(); this.level.gain.value = 0.8;
      this.tone = ctx.createBiquadFilter(); this.tone.type = 'lowpass'; this.tone.frequency.value = 5000;
      this.dry = ctx.createGain(); this.dry.connect(this.tone);
      // An echo that crosses the room, like sound over water.
      const echo = this.echo = ctx.createGain(), a = ctx.createDelay(2), b = ctx.createDelay(2), back = ctx.createGain(), dark = ctx.createBiquadFilter(), left = ctx.createStereoPanner(), right = ctx.createStereoPanner();
      a.delayTime.value = b.delayTime.value = STEP * 3; back.gain.value = 0.42; dark.type = 'lowpass'; dark.frequency.value = 2200; left.pan.value = -0.7; right.pan.value = 0.7;
      echo.connect(dark).connect(a); a.connect(left).connect(this.tone); a.connect(b); b.connect(right).connect(this.tone); b.connect(back).connect(dark);
      this.tone.connect(this.level).connect(out);
      const len = Math.floor(ctx.sampleRate * 0.3), buf = this.noise = ctx.createBuffer(1, len, ctx.sampleRate), data = buf.getChannelData(0);
      for (let i = 0, r = 1; i < len; i++) { r = (r * 16807) % 2147483647; data[i] = r / 1073741824 - 1; }
    }

    // One sound: a source, a filter and a volume curve.
    voice({ voice, note, len, vol }, t) {
      const c = this.ctx, d = len * STEP, amp = c.createGain(), g = amp.gain;
      const osc = (type, f, cents = 0) => { const o = c.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = cents; return o; };
      const filter = (type, f, q = 0.7) => { const n = c.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; return n; };
      const shape = (attack, end) => { g.setValueAtTime(0.0001, t); g.linearRampToValueAtTime(vol, t + attack); g.exponentialRampToValueAtTime(0.0001, t + end); return end; };
      const run = (sources, node, end, pan = 0, wet = 0) => {
        const p = c.createStereoPanner(); p.pan.value = pan;
        for (const s of sources) { s.connect(node); s.start(t); s.stop(t + end + 0.05); }
        node.connect(amp).connect(p).connect(this.dry);
        if (wet) { const w = c.createGain(); w.gain.value = wet; p.connect(w).connect(this.echo); }
      };
      const f = hz(note);
      if (voice === 'pad') {
        const n = filter('lowpass', 500 + 900 * this.tension);
        g.setValueAtTime(0.0001, t); g.linearRampToValueAtTime(vol, t + d * 0.35); g.setValueAtTime(vol, t + d * 0.8); g.linearRampToValueAtTime(0.0001, t + d * 1.25);
        run([osc('sawtooth', f, -7), osc('sawtooth', f, 7)], n, d * 1.25, ((note % 5) - 2) * 0.2, 0.2);
      } else if (voice === 'bass') {
        const n = filter('lowpass', 260 + 700 * this.tension, 3); run([osc('triangle', f), osc('sawtooth', f, 4)], n, shape(0.012, d + 0.1));
      } else if (voice === 'arp') run([osc('triangle', f)], filter('lowpass', 1800 + 2500 * this.tension), shape(0.006, d + 0.15), note % 2 ? 0.35 : -0.35, 0.5);
      else if (voice === 'tune') run([osc('sine', f), osc('triangle', f, 5)], filter('lowpass', 2600), shape(0.03, d + 0.5), -0.25, 0.45);
      else if (voice === 'ghost') run([osc('square', f, -9), osc('sawtooth', f, 9)], filter('bandpass', f * 2.2, 1.4), shape(0.09, d + 0.6), 0.4, 0.7);
      else if (voice === 'kick') { const o = osc('sine', 110); o.frequency.exponentialRampToValueAtTime(42, t + 0.11); run([o], filter('lowpass', 400), shape(0.004, 0.32)); }
      else { const s = c.createBufferSource(); s.buffer = this.noise; run([s], voice === 'hat' ? filter('highpass', 7500) : filter('bandpass', 1700, 1.2), shape(0.002, voice === 'hat' ? 0.05 : 0.16), voice === 'hat' ? 0.2 : 0, voice === 'snap' ? 0.4 : 0); }
    }

    // Writes every note that starts before the given time.
    fill(until) { for (; this.next < until; this.next += STEP, this.step++) for (const n of notesAt(this.step, this.tension)) this.voice(n, this.next); }
    start() {
      if (this.timer) return;
      this.next = this.ctx.currentTime + 0.1;
      this.timer = setInterval(() => {
        const now = this.ctx.currentTime;
        if (this.next < now) this.next = now + 0.05; // the page was asleep: carry on from here
        this.fill(now + 0.35);
      }, 80);
    }
    // aim: how close the AI is, 0 to 1. muffled: a menu or message is open.
    mood(aim, muffled) {
      this.tension += (aim - this.tension) * 0.02;
      if (muffled !== this.muffled) { this.muffled = muffled; this.tone.frequency.setTargetAtTime(muffled ? 900 : 7000, this.ctx.currentTime, 0.25); }
    }
  }

  const api = { Score, notesAt, midi, mirror, CALLS, CHORDS, FORM, STEP, BAR, PASS };
  if (typeof module !== 'undefined') module.exports = api; else root.Music = api;
})(globalThis);
