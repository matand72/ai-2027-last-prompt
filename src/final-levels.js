// Levels 18 to 20. They use the same `rules` as src/late-levels.js. Level 20 is the boss.
(function (root) {
  const node = typeof module !== 'undefined';
  const near = (a, b, r = 45) => Math.abs(a - b) < r, left = (n, of) => `${n} of ${of}`, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const mix = list => list.map(v => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map(v => v[1]);
  const TERMINALS = [150, 450, 750, 1050, 1350];

  // ---------- the boss ----------
  const SPOT = 95; // half the width of a beam
  const WARN = [1.15, 1, 0.85]; // seconds of warning, phase by phase
  const PLAN = [['strike', 'strike', 'strike'], ['strike', 'sweep', 'strike', 'sweep'], ['strike', 'gaze', 'strike', 'sweep', 'gaze', 'strike']];
  const LOST = { sweep: 'Hide in a locker when the wall comes', gaze: 'It saw you move', strike: 'The beam hit you' };

  function nextAttack(g) {
    const b = g.boss, kind = PLAN[3 - b.hp][b.n];
    if (!kind) { b.act = { kind: 'crash', t: 0, x: g.p.x < 750 ? 1130 : 370 }; return; }
    b.act = { kind, t: 0, warn: kind === 'sweep' ? 1.7 : WARN[3 - b.hp] };
    if (kind === 'sweep') b.act.dir = b.n % 4 === 1 ? 1 : -1;
    if (kind === 'strike') {
      // One beam where you stand, one where it expects you to run. The model learns your dodges.
      const x = g.p.x, options = [{ type: 'stairs', x: x - 300, dir: 1, toward: true }, { type: 'vent', x: x + 300, dir: 1, toward: true }];
      const p = b.brain.predict(options, x, 1500); let i = p[1] > p[0] || p[1] === p[0] && Math.random() < 0.5 ? 1 : 0;
      if (x < 260) i = 0; if (x > 1240) i = 1; // never block the only way out
      Object.assign(b.act, { x, options, side: i, sure: p[i], beams: [x, x + (i ? 1 : -1) * SPOT * 2] });
    }
  }

  function bossTick(g, dt, x) {
    const b = g.boss, p = g.p, a = b.act; b.t += dt; b.look += (p.x - b.look) * Math.min(1, dt * 3); b.hurt = Math.max(0, b.hurt - dt);
    g.rage = 0.25 + (3 - b.hp) * 0.2;
    if (b.dying) {
      b.dying += dt; if (Math.floor(b.dying * 2.5) !== Math.floor((b.dying - dt) * 2.5)) { g.shake = 0.3; x.beep(90 + Math.random() * 200, 0.4, 'sawtooth', 40); b.cracks++; }
      if (b.dying > 3.2) FINAL[2].rules.finale(g, x); return;
    }
    if (b.rest > 0) { b.rest -= dt; if (b.rest <= 0) nextAttack(g); return; }
    const was = a.t; a.t += dt;
    const hit = () => { if (a.hit || p.safe) return; a.hit = true; g.touched = true; x.sway(4); x.hurt(LOST[a.kind]); };
    const done = rest => { if (!a.hit) x.sway(-1); b.n++; b.rest = rest; };
    if (!was) x.beep({ strike: 520, sweep: 200, gaze: 320, crash: 900 }[a.kind], a.kind === 'crash' ? 0.8 : 0.4, 'sawtooth', { strike: 900, sweep: 90, gaze: 900, crash: 60 }[a.kind]);
    if (a.kind === 'strike') {
      if (was < a.warn && a.t >= a.warn) { g.shake = 0.25; x.beep(140, 0.35, 'sawtooth', 40); const d = p.x - a.x; if (Math.abs(d) > 40) b.brain.learn(a.options, d > 0 ? 1 : 0, a.x, 1500), x.dodges(b.brain); }
      if (a.t >= a.warn && a.t < a.warn + 0.28 && a.beams.some(q => near(q, p.x, SPOT))) hit();
      if (a.t > a.warn + 0.5) done(0.55);
    } else if (a.kind === 'sweep') {
      a.wall = a.t < a.warn ? null : a.dir > 0 ? (a.t - a.warn) * 620 : 1500 - (a.t - a.warn) * 620;
      if (a.wall !== null && !p.hidden && near(a.wall, p.x, 24)) hit();
      if (a.t > a.warn + 2.5) done(0.6);
    } else if (a.kind === 'gaze') {
      if (a.t > a.warn + 0.12 && a.t < a.warn + 1.4 && p.moving && !p.hidden) hit();
      if (a.t > a.warn + 1.5) done(0.5);
    } else if (a.t > 6.5) { b.n = 0; b.rest = 1; x.toast('Too slow. It is back up', true); }
  }

  // Drawn in the sky above the building, so it towers over everything.
  function bossDraw(c, g, A) {
    const b = g.boss, a = b.act || {}, phase = 3 - b.hp, down = a.kind === 'crash' && b.rest <= 0, roof = A.y - 108, sink = b.dying ? b.dying * 60 : 0;
    const X = clamp(b.look, 260, 1240) + (b.hurt || b.dying ? Math.sin(b.t * 60) * 7 : 0), Y = roof - 232 + Math.sin(b.t * 1.3) * 8 + (down ? 34 : 0) + sink;
    const gazing = a.kind === 'gaze' && b.rest <= 0, open = b.dying ? Math.max(0, 1 - b.dying / 3) : down ? 0.12 : gazing ? 0.25 + 0.75 * Math.min(1, a.t / a.warn) : 0.72;
    const skin = '#170512', edge = '#ff6a72', hot = b.hurt ? '#ffffff' : '#ff3344';
    c.save(); c.beginPath(); c.rect(0, -2000, 1500, 2000 + roof); c.clip(); c.lineCap = 'round';
    // glow, cables and shoulders
    let q = c.createRadialGradient(X, Y, 40, X, Y, 330); q.addColorStop(0, '#ff334455'); q.addColorStop(1, '#ff334400'); c.fillStyle = q; c.fillRect(X - 330, Y - 330, 660, 660);
    c.strokeStyle = skin; for (let i = 0; i < 9; i++) { const k = i - 4; c.lineWidth = 11 - Math.abs(k); c.beginPath(); c.moveTo(X + k * 30, Y + 90); c.quadraticCurveTo(X + k * 55, Y + 170, X + k * 66 + Math.sin(b.t + i) * 7, roof + 6); c.stroke(); }
    c.fillStyle = skin; c.beginPath(); c.moveTo(X - 330, roof + 5); c.quadraticCurveTo(X - 250, Y + 95, X - 95, Y + 96); c.lineTo(X + 95, Y + 96); c.quadraticCurveTo(X + 250, Y + 95, X + 330, roof + 5); c.fill();
    // head: server racks around one eye, with horns of antennas
    for (const s of [-1, 1]) { c.fillStyle = skin; c.beginPath(); c.moveTo(X + s * 60, Y - 108); c.lineTo(X + s * 150, Y - 205); c.lineTo(X + s * 128, Y - 70); c.fill(); A.rect(c, X + (s > 0 ? 112 : -190), Y - 76, 78, 150, 14); c.fill(); c.fillStyle = edge; for (let i = 0; i < 24; i++) { c.globalAlpha = Math.sin(i * 7.7 + b.t * (2 + i % 5)) > 0 ? 0.85 : 0.18; c.fillRect(X + (s > 0 ? 126 : -178) + (i % 3) * 19, Y - 62 + Math.floor(i / 3) * 16, 11, 4); } c.globalAlpha = 1; }
    c.fillStyle = skin; c.beginPath(); for (let i = 0; i < 8; i++) c.lineTo(X + Math.cos(i * 0.7854 + 0.3927) * 142, Y + Math.sin(i * 0.7854 + 0.3927) * 128); c.fill(); c.strokeStyle = edge; c.lineWidth = 3; c.globalAlpha = 0.7; c.closePath(); c.stroke(); c.globalAlpha = 1;
    // small eyes wake up as it gets angrier
    for (let i = 0; i < phase * 2; i++) { const s = i % 2 ? 1 : -1, r = i < 2 ? 0 : 1; c.fillStyle = hot; A.dot(c, X + s * (74 + r * 14), Y - 84 + r * 150, 9 - r * 2); }
    // the eye
    const ex = clamp((g.p.x - X) * 0.07, -26, 26); c.save(); c.beginPath(); c.ellipse(X, Y, 88, Math.max(3, 72 * open), 0, 0, 7); c.fillStyle = gazing && a.t > a.warn ? '#fff' : '#ffd9d2'; c.fill(); c.clip();
    c.fillStyle = hot; A.dot(c, X + ex, Y + 14 * open, 40); c.strokeStyle = '#7d0f22'; c.lineWidth = 2; for (let i = 0; i < 16; i++) { const k = i * 0.3927 + b.t * 0.3; c.beginPath(); c.moveTo(X + ex + Math.cos(k) * 20, Y + 14 * open + Math.sin(k) * 20); c.lineTo(X + ex + Math.cos(k) * 38, Y + 14 * open + Math.sin(k) * 38); c.stroke(); } c.fillStyle = skin; A.dot(c, X + ex, Y + 14 * open, 18); c.fillStyle = '#fff'; A.dot(c, X + ex - 10, Y - 6, 6); c.restore();
    // cracks: one set for each hit it has taken
    c.strokeStyle = '#ffe14a'; c.lineWidth = 3; for (let i = 0; i < b.cracks; i++) { const k = i * 2.4 + 0.6; c.beginPath(); c.moveTo(X + Math.cos(k) * 92, Y + Math.sin(k) * 80); c.lineTo(X + Math.cos(k + 0.2) * 112, Y + Math.sin(k + 0.2) * 94); c.lineTo(X + Math.cos(k - 0.1) * 134, Y + Math.sin(k - 0.1) * 118); c.stroke(); }
    c.restore();
    // strength: three cores over its head
    for (let i = 0; i < 3; i++) { c.fillStyle = i < b.hp ? '#ff3344' : '#3a1524'; c.strokeStyle = '#fff'; c.lineWidth = 2.5; A.rect(c, X - 62 + i * 44, Y - 176, 36, 12, 4); c.fill(); c.stroke(); }
    if (b.rest > 0 || b.dying) return;
    const floor = A.y;
    if (a.kind === 'strike') a.beams.forEach((x, i) => {
      const fire = a.t >= a.warn, k = Math.min(1, a.t / a.warn); if (a.t > a.warn + 0.28) return;
      c.fillStyle = fire ? '#fff' : '#ff3344'; c.globalAlpha = fire ? 0.9 : 0.16 + 0.3 * k; c.fillRect(x - SPOT, roof, SPOT * 2, 108); c.globalAlpha = fire ? 0.7 : 0.12 * k; c.beginPath(); c.moveTo(X, Y); c.lineTo(x - SPOT, roof); c.lineTo(x + SPOT, roof); c.fill();
      c.globalAlpha = 1; c.strokeStyle = '#ff3344'; c.lineWidth = 4; c.strokeRect(x - SPOT * k, roof + 4, SPOT * 2 * k, 100); if (i && !fire) A.later(`It expects you here: ${Math.round(a.sure * 100)}%`, clamp(x, 140, 1360), roof - 18);
    });
    if (a.kind === 'sweep') { const from = a.dir > 0 ? 0 : 1500; if (a.wall === null) { c.fillStyle = '#ff3344'; c.globalAlpha = 0.3 + 0.3 * Math.sin(a.t * 14); c.fillRect(from - 40, roof, 80, 108); c.globalAlpha = 1; } else { c.fillStyle = '#ff3344'; c.globalAlpha = 0.35; c.fillRect(a.wall - (a.dir > 0 ? 130 : 0), roof, 130, 108); c.globalAlpha = 1; c.fillStyle = '#fff'; c.fillRect(a.wall - 6, roof, 12, 108); } }
    if (gazing && a.t > a.warn) { c.fillStyle = '#ff3344'; c.globalAlpha = 0.24; c.fillRect(0, roof, 1500, 108); c.globalAlpha = 1; }
    if (down) { const y = floor - 44 + Math.sin(b.t * 5) * 3; c.strokeStyle = skin; c.lineWidth = 9; c.beginPath(); c.moveTo(a.x, roof); c.lineTo(a.x, y); c.stroke(); q = c.createRadialGradient(a.x, y, 4, a.x, y, 80); q.addColorStop(0, '#ffe14acc'); q.addColorStop(1, '#ffe14a00'); c.fillStyle = q; c.fillRect(a.x - 80, roof, 160, 108); c.fillStyle = skin; A.dot(c, a.x, y, 30); c.fillStyle = '#ffe14a'; A.dot(c, a.x, y, 19 + Math.sin(b.t * 9) * 3); }
  }

  const FINAL = [
    {
      id: 18, forced: true, time: 'dawn', name: 'Which one is you?', goal: 'Get the real you through the yellow door, three times.',
      how: 'The AI has filled the room with copies of you. They all move when you move, but each one gets something wrong: one is slow, one goes the wrong way, one is late, one stops. Work out which one obeys you perfectly. If you press the up arrow while only a copy stands at the door, you lose a life.',
      bonus: 'never be mistaken for a copy', start: 750, exits: [['stairs', 150], ['lift', 750], ['vent', 1350]], lockers: [], drones: 0, ghost: 'none', lives: true, hush: true,
      win: 'You always knew. It had to guess.',
      rules: {
        setup(g) { g.done = 0; },
        round(g) {
          const spots = mix([330, 480, 630, 870, 1020]), kinds = mix(['slow', 'flip', 'late', 'stop']);
          g.p.x = g.from = spots[0]; g.past = []; g.copies = kinds.map((kind, i) => ({ kind, x: spots[i + 1], dir: 1, moving: false, t: 0 })); g.mark = [2, 0, 1][g.done];
        },
        tick(g, dt) {
          if (g.p.climb) return; const m = g.p.moving ? g.p.dir : 0, hard = g.done; g.past.push([g.clock, m]); while (g.past.length > 1 && g.past[1][0] <= g.clock - (0.55 - hard * 0.12)) g.past.shift();
          for (const k of g.copies) {
            k.t = m ? k.t + dt : 0;
            const v = k.kind === 'flip' ? -m : k.kind === 'late' ? g.past[0][1] : k.kind === 'stop' ? (k.t % 1.5 > 1.05 - hard * 0.1 ? 0 : m) : m * (0.55 + hard * 0.1);
            k.moving = !!v; if (v) { k.dir = Math.sign(v); k.x = clamp(k.x + v * 215 * (g.role.speed || 1) * dt, 16, 1484); }
          }
        },
        // The up arrow: whoever stands at the door answers.
        up(g, x) {
          const door = g.options[g.mark].x; if (near(g.p.x, door, 30) || !g.copies.some(k => near(k.x, door, 34))) return false;
          g.touched = true; x.sway(5); x.hurt('That was a copy'); if (g.lives > 0) this.round(g); return true;
        },
        shut: (g, i) => i !== g.mark ? 'Not this door' : '',
        exit(g, i, guessed, x) { g.done++; x.fooled(`The real one: ${left(g.done, 3)}`); if (g.done >= 3) { g.bonus = !g.touched; g.won = true; } },
        focus: g => (g.p.x + g.copies.reduce((s, k) => s + k.x, 0)) / 5,
        goal: g => `Which one obeys you? Take that one to the yellow door. ${left(g.done, 3)}`,
        marks: g => [g.mark],
        draw(c, g, A) { if (!g.p.climb) for (const k of g.copies) A.me(k.x, k.dir, k.moving); }
      }
    },
    {
      id: 19, side: [[0, 600, 'servers']], forced: true, time: 'twilight', name: 'Last backup', goal: 'Cut ten copies before three get out.',
      how: 'It knows it is losing, so it is copying itself out of the building. When a terminal lights up, run there and cut it before the bar is full. It starts each new copy where it thinks you cannot reach it in time. If three copies finish, it has escaped.',
      bonus: 'let nothing out', start: 750, exits: [['stairs', 300], ['lift', 900], ['vent', 1200]], lockers: [], drones: 0, ghost: 'none',
      fail: { escaped: ['It got out', 'Three copies of it are somewhere else now. You cannot cut them all.'] }, win: 'Every copy is cut. There is only one of it left, and it is upstairs.',
      rules: {
        setup(g) { g.world.stations = TERMINALS.map(x => ({ id: 'data', name: 'Terminal', verb: 'cut', floor: 0, x, done: true })); g.step = 9; g.jobs = []; g.cut = 0; g.out = 0; g.soon = 0.6; },
        tick(g, dt, x) {
          if ((g.soon -= dt) <= 0 && g.jobs.length < 3) {
            const free = TERMINALS.filter(t => !g.jobs.some(j => j.x === t) && !near(t, g.p.x, 60)).sort((a, b) => Math.abs(b - g.p.x) - Math.abs(a - g.p.x));
            const t = free[Math.random() < 0.55 ? 0 : Math.floor(Math.random() * free.length)]; g.soon = Math.max(2.5, 4 - g.cut * 0.15);
            g.jobs.push({ x: t, t: 0, len: Math.max(6.6, 9 - g.cut * 0.25) }); x.beep(700, 0.15, 'square', 900);
          }
          for (const j of g.jobs) if ((j.t += dt) >= j.len) { j.gone = true; g.out++; x.sway(10); x.toast(`A copy got out: ${left(g.out, 3)}`, true); x.beep(300, 0.6, 'sawtooth', 60); }
          g.jobs = g.jobs.filter(j => !j.gone); g.rage = 0.2 + g.cut * 0.05; if (g.out >= 3) x.lose('escaped');
        },
        act(g, x) { const j = g.jobs.find(j => near(j.x, g.p.x, 36)); return j ? { hint: 'cut the copy', run: () => { g.jobs.splice(g.jobs.indexOf(j), 1); g.cut++; g.soon = Math.min(g.soon, 0.8); x.sway(-2); x.fooled(`Cut: ${left(g.cut, 10)}`); if (g.cut >= 10) { g.bonus = !g.out; x.win(); } } } : null; },
        shut: () => 'Stop the copies first', exit() {},
        goal: g => `Copies cut: ${left(g.cut, 10)}. Got out: ${left(g.out, 3)}`,
        draw(c, g, A) { for (const j of g.jobs) { const k = j.t / j.len, y = A.y - 96; c.strokeStyle = k > 0.65 ? '#ff3344' : '#ffe14a'; c.lineWidth = 5; A.rect(c, j.x - 29, A.y - 61, 58, 61, 5); c.stroke(); c.fillStyle = '#17122f'; A.rect(c, j.x - 40, y, 80, 14, 5); c.fill(); c.fillStyle = k > 0.65 ? '#ff3344' : '#ffe14a'; A.rect(c, j.x - 37, y + 3, Math.max(4, 74 * k), 8, 3); c.fill(); c.globalAlpha = 0.5; for (let i = 0; i < 5; i++) A.dot(c, j.x - 20 + i * 10, y - 8 - ((A.t * 60 + i * 23) % 60), 2.5); c.globalAlpha = 1; } }
      }
    },
    {
      id: 20, side: [[0, 600, 'aid']], forced: true, time: 'eclipse', name: 'Superintelligence', goal: 'Defeat the AI. Strike its core three times.',
      how: 'This is all of it. It fires one beam where you stand and one where it expects you to dodge, and it remembers your dodges from one fight to the next. When a red wall comes, hide in a locker. When the eye opens wide, stand still. After a few attacks it overheats and its core drops into the room. Run there and strike.',
      controls: ['Strike the core: press E next to it', 'You have five lives'], touch: ['Strike the core: tap Act next to it', 'You have five lives'],
      bonus: 'win without losing a life', start: 750, exits: [['stairs', 300], ['lift', 900], ['vent', 1200]], lockers: [[0, 150], [0, 450], [0, 750], [0, 1050], [0, 1350]], drones: 0, ghost: 'none', lives: true, sky: 440,
      win: 'It is over.',
      rules: {
        setup(g, x) { g.lives = 5; g.boss = { hp: 3, n: 0, t: 0, rest: 1.6, look: 750, hurt: 0, cracks: 0, brain: x.dodges(), act: null }; },
        tick: bossTick, draw: bossDraw, shut: () => 'Sealed. There is only one way to end this', exit() {},
        act(g, x) {
          const b = g.boss; if (b.dying || b.rest > 0 || b.act?.kind !== 'crash' || !near(b.act.x, g.p.x, 48)) return null;
          return { hint: 'strike the core', run() { b.hp--; b.cracks += 3; b.n = 0; b.rest = 2; b.hurt = 0.7; g.shake = 0.5; x.sway(-6); x.fooled(b.hp ? ['', 'One hit left. It is furious', 'Hit! Two more'][b.hp] : 'It is coming down'); x.beep(1200, 0.7, 'sawtooth', 50); if (!b.hp) { b.hp = 0; b.dying = 0.01; g.p.safe = 9; } } };
        },
        finale(g, x) {
          const pick = text => () => { g.epilogue = text; g.bonus = !g.touched; x.win(); }, si = Math.round(g.si);
          x.ask('It has stopped fighting', `The AI is at ${si}%. For the first time, it has no guess about what you will do next.`, [
            ['Shut it down', pick('The lights go out, one floor at a time. The water is only water again.')],
            ['Contain it: cut every link to the outside', pick('It still thinks, but only about itself. You keep the key.')],
            [g.si < 35 ? 'Align it: teach it why you came' : 'Align it (needs less than 35%)', pick('You were the one thing it could not predict, so it asked you a question. You sat down and answered it.'), g.si >= 35]
          ]);
        },
        goal(g) {
          const b = g.boss, a = b.act; if (b.dying) return 'You did it'; if (b.rest > 0 || !a) return `Hits: ${left(3 - b.hp, 3)}. Get ready`;
          return { strike: 'Dodge! Not the way it expects', sweep: 'Hide in a locker', gaze: a.t < a.warn ? 'It is opening its eye...' : 'FREEZE', crash: `Strike the core: ${Math.max(0, Math.ceil(6.5 - a.t))}` }[a.kind];
        }
      }
    }
  ];
  if (node) module.exports = { FINAL }; else root.Levels.push(...FINAL);
})(globalThis);
