{
  const { Model, insight } = Rival;
  const { W, FLOORS, SEAM, floorY } = World;
  const { TIMES, DREAM, LOOKS, COATS } = Art;
  const $ = id => document.getElementById(id);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  const ROLES = [
    { id: 'engineer', name: 'Ex-engineer', text: 'Sabotages and breaks seals twice as fast', hack: 2 },
    { id: 'janitor', name: 'Janitor', text: 'Drones only notice you up close', sight: 0.6 },
    { id: 'journalist', name: 'Journalist', text: 'Has contacts inside: five bluffs, not three', bluffs: 5 },
    { id: 'climber', name: 'Climber', text: 'Runs faster and climbs in half the time', speed: 1.12, climb: 2 }
  ];
  const TRAVEL = { stairs: 1, lift: 0.5, vent: 1.5, door: 0.6 };
  const NAMES = { stairs: 'Stairs', lift: 'Lift', vent: 'Vent', door: 'Door' };

  // ---------- saved between visits (this browser only) ----------
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem('mirror.' + k)); } catch { return null; } },
    set(k, v) { try { localStorage.setItem('mirror.' + k, JSON.stringify(v)); } catch { /* storage blocked: play on */ } }
  };
  let model = new Model(store.get('model'));
  // One memory for the whole game. It learns from every free choice of route, in every level.
  // The first three levels teach the game, so the AI plays them fresh. After that it brings along
  // more and more of what it knows, until it uses all of it from level 12.
  const share = l => l.id < 4 || l.fresh ? 0 : l.memory ? 1 : Math.min(1, (l.id - 2) / 10);
  const free = l => !l || !l.forced; // some levels decide which door you must use: nothing to learn there
  const progress = store.get('levels') || {}; // level id -> 1 done, 2 done with bonus
  const unlocked = l => l.id === 1 || !!store.get('all') || !!progress[l.id - 1];
  const pick = { level: 1, look: LOOKS[0].id, coat: COATS[0], role: ROLES[0].id, muted: false, ...store.get('pick') };

  // Each level has its own time of day. In the full heist night falls as the systems go down.
  const HEIST = ['golden', 'dusk', 'twilight', 'night'];
  const timeNow = () => g.dawn ? 'dawn' : g.level ? g.level.time : HEIST[(target() || { sys: 3 }).sys] || 'night';
  // How long the floors are: most levels use the standard width, level 7 and the full heist have longer ones.
  const wide = () => g.level ? g.level.width || W : World.WIDE;
  const span = () => Math.max(W, wide());
  let real = TIMES.dusk;

  // ---------- sound ----------
  let audio = null, bus = null, score = null;
  // Browsers only allow sound after a tap or key press, so this runs on the first one.
  function wake() {
    try {
      if (!audio) {
        audio = new AudioContext(); bus = audio.createGain(); bus.gain.value = pick.muted ? 0 : 1;
        const soft = audio.createDynamicsCompressor(); bus.connect(soft).connect(audio.destination);
        score = new Music.Score(audio, bus); score.start();
      }
      if (!document.hidden) audio.resume();
    } catch { audio = bus = score = null; }
  }
  // The music tightens as the AI gets stronger, and when a drone is looking at you.
  function mood() {
    if (!score) return;
    const seen = mode === 'play' ? Math.max(0, ...g.drones.map(d => d.dead ? 0 : d.see)) : 0;
    score.mood(mode === 'menu' ? 0 : clamp((g.si - 20) / 65 + seen * 0.5 + (g.rage || 0), 0, 1), mode !== 'play');
  }
  function beep(freq, len = 0.12, type = 'square', to = freq) {
    if (pick.muted || !audio) return;
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
    o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0.05, t); g.gain.exponentialRampToValueAtTime(0.0005, t + len);
    o.connect(g).connect(bus); o.start(t); o.stop(t + len);
  }

  // ---------- state ----------
  let g = null, mode = 'menu', view = { s: 1, cam: 0, w: 0, h: 0 }, layers = null;
  const keys = {};

  function newGame() {
    const level = Levels.find(l => l.id === pick.level) || null;
    const role = ROLES.find(r => r.id === pick.role) || ROLES[0];
    g = {
      level, brain: !level || level.memory ? model : share(level) ? model.recall(share(level)) : new Model(), round: 0, downed: 0, emps: level ? 1 : 2, wave: null, fooled: 0, seen: false, hold: !!level,
      world: World.build(Math.random, level && level.exits, level ? Math.max(W, level.width || W) : World.WIDE), role, look: LOOKS.find(l => l.id === pick.look) || LOOKS[0],
      p: { x: level ? level.start : 40, floor: 0, dir: 1, moving: false, hidden: false, safe: 1.5, climb: null },
      step: 0, si: 30, lives: 3, bluffs: level && level.bluffs ? level.bluffs + (role.bluffs ? 2 : 0) : role.bluffs || 3, t: 0, clock: 0, work: 0,
      options: [], probs: [], from: 40, ghosts: [], drones: [], room: null, raid: null, hits: 0, guesses: 0, known: { 0: 9 }, stun: 0, shake: 0
    };
    if (level) {
      const w = g.world, floors = level.floors || 1; w.stations = [];
      if (level.power) w.stations = [{ id: 'power', name: 'Power', verb: 'Cut the power', floor: 0, x: level.power }];
      if (level.card) { w.stations = [{ id: 'card', name: 'Keycard', verb: 'Take the keycard', floor: 1, x: level.card }]; w.exits = w.exits.filter(e => e.low === 0); g.npc = { x: level.cleaner, dir: 1, wait: 0 }; }
      if (level.lockers) w.lockers = [...w.lockers.filter(l => l.floor >= floors), ...level.lockers.map(([floor, x]) => ({ floor, x }))];
      if (level.rules && level.floors) w.exits = w.exits.filter(e => e.low < floors - 1);
      if (level.roam) {
        // A screen on every floor, each in a free spot, and the console by the entrance.
        w.exits = w.exits.filter(e => e.low < floors - 1); g.words = Prompts.pick(); g.tries = 0;
        const taken = f => [...w.exits.filter(e => e.low === f || e.low === f - 1), ...w.lockers.filter(l => l.floor === f)].map(o => o.x);
        const con = { id: 'console', name: 'Console', verb: 'Type the prompt', floor: 0, x: 150 };
        w.lockers = w.lockers.filter(l => l.floor || l.x !== 150);
        const floorOf = [0, 1, 2].sort(() => Math.random() - 0.5);
        w.stations = [...g.words.map((word, i) => { const f = floorOf[i], free = World.slotsFor(span()).filter(x => !taken(f).includes(x) && (f || x > 600)); return { id: 'screen', name: 'Screen', verb: 'Read the screen', floor: f, x: free[Math.floor(Math.random() * free.length)], word }; }).sort((a, b) => a.floor - b.floor), con];
      }
      if (level.id > 3 && !level.bluffs) g.bluffs = 0;
      if (level.choices) { g.emps = 0; g.score = []; }
      if (level.emps) g.emps = level.emps;
      g.used = new Set();
    }
    const drones = level ? level.drones ?? (level.sure ? 3 : 1) : FLOORS;
    for (let i = 0; i < drones; i++) { const f = level ? (level.floors ? i : 0) : i; g.drones.push({ floor: f, x: f ? 300 + Math.random() * (span() - 600) : 1100, dir: -1, home: 750, off: 0, dead: false, fall: 0, see: 0, turn: 0 }); }
    g.z = 0; if (!level || level.deep) addDepth(level ? level.floors : FLOORS, level ? level.deep : [1, 3, 5, 6]);
    if (!level) for (const f of [1, 3, 5]) g.drones.push({ floor: f, x: 1700, dir: -1, home: f % 4 === 1 ? 700 : 1700, fixed: true, off: 0, dead: false, fall: 0, see: 0, turn: 0 }); // these keep to their own beat
    layers = null; if (level && level.rules) level.rules.setup?.(g, can);
    Rooms.place(g.slices ? g.slices.map(s => s.world) : [g.world], level, level ? level.floors || 1 : FLOORS);
    if (level) return newRound();
    visit();
  }
  // ---------- depth: a front and a back corridor on every floor ----------
  // Each slice is a world of its own, with its own exits, drones and explored floors. Going through
  // a door swaps the whole slice, so the rest of the game only ever sees one.
  function addDepth(floors, deep) {
    const back = World.deepen(g.world, floors, deep, Math.random, span()); if (!back) return;
    const drones = [];
    for (let f = 0; f < floors; f++) if (f % 2 || f === floors - 1) drones.push({ floor: f, x: 300 + Math.random() * (span() - 600), dir: 1, home: 750, off: 0, dead: false, fall: 0, see: 0, turn: 0 });
    g.slices = [{ world: g.world, drones: g.drones, known: g.known }, { world: back, drones, known: {} }];
  }
  const inSlice = s => (s.z || 0) === g.z; // is this station in the corridor the player is in?
  function cross() {
    if (!calm) g.zoom = { t: 0, x: g.p.x, leaf: Rooms.colors(), all: true, from: snap() };
    g.z = 1 - g.z; Object.assign(g, g.slices[g.z]); g.known[g.p.floor] ??= 9; layers = null;
    beep(g.z ? 420 : 110, 0.8, 'sine', g.z ? 70 : 380); [0.12, 0.3, 0.48].forEach((t, i) => setTimeout(beep, t * 1000, 170 - i * 18, 0.07, 'triangle', 90)); // a rush of air and three steps
  }

  // ---------- single rooms (see rooms.js) ----------
  // g.room is the room the player is in, or null. It reaches from edge to edge of the screen.
  const inRoom = (r = g.room) => { const w = view.s ? view.w / view.s : W, L = Math.max(0, view.cam); return Rooms.layout(r, L, Math.min(wide(), Math.max(L + 300, view.cam + w))); };
  const snap = () => { const c = document.createElement('canvas'); c.width = view.w || 1; c.height = view.h || 1; c.getContext('2d').drawImage(canvas, 0, 0); return c; };
  const steps = low => { beep(low ? 110 : 420, 0.5, 'sine', low ? 300 : 90); [0.1, 0.28, 0.46].forEach((t, i) => setTimeout(beep, t * 1000, 170 - i * 18, 0.07, 'triangle', 90)); };
  function walkIn(r, out) { g.p.climb = { e: { type: 'door', door: true, x: r.x, room: r, out }, dir: 1, t: 0, len: TRAVEL.door / (g.role.climb || 1) }; g.p.x = r.x; g.work = 0; beep(240, 0.09, 'square', 160); }
  function enter(r) {
    if (!calm) g.zoom = { t: 0, x: r.x, leaf: Rooms.colors(r), from: snap() };
    g.room = r; g.raid = { t: 0 }; if (!r.seen && r.kind === 'office') toast('Only an office. A dead end'); r.seen = true; steps();
  }
  function leave() {
    if (!calm) g.zoom = { t: 0, x: g.room.x, leaf: Rooms.colors(g.room), from: snap() };
    g.raid.d && sendBack(g.raid.d); g.room = null; steps(true);
  }
  // A drone goes back to the corridor, well away from the door.
  function sendBack(d) { const x = g.room.x; d.room = false; d.see = 0; d.x = clamp(x + (x > span() / 2 ? -330 : 330), 30, span() - 30); d.dir = Math.sign(d.x - x); }
  function takeFind(r) {
    r.used = true; beep(500, 0.4, 'triangle', 1000);
    if (r.kind === 'aid') { g.lives++; toast('Patched up: +1 life'); }
    if (r.kind === 'servers') { addSI(-5); toast('Cable pulled: AI −5%'); }
    if (r.kind === 'supply') { g.bluffs++; toast('One more bluff'); }
    if (r.kind === 'notes') toast(`It has written down: ${NAMES[g.options[g.probs.indexOf(g.sure)].type].toLowerCase()}`);
  }
  // Stay in a room too long and a drone comes in. There is only one way out.
  function raid(dt) {
    const q = g.raid, p = g.p, hunts = g.level && g.level.power;
    if (g.level && !g.level.roam && !hunts) return;
    q.t += dt; const early = hunts && g.dark && p.hidden && !g.lost && g.inside > g.level.check;
    if (!q.d) {
      if (!q.told && (early || q.t > 9)) { q.told = q.t; toast(hunts ? 'A drone is coming to check. Get out!' : 'A drone is coming in. Hide, or get out!', true); beep(500, 0.4, 'square', 300); }
      if (!q.told || q.t < q.told + 1.4) return;
      const d = g.drones.filter(d => d.floor === p.floor && !d.dead && !d.fixed && !knocked(d)).sort((a, b) => Math.abs(a.x - g.room.x) - Math.abs(b.x - g.room.x))[0];
      if (!d) return void (g.raid = { t: 0 });
      const side = p.x >= g.room.x ? 1 : -1; Object.assign(d, { room: true, x: g.room.x, dir: side, see: 0, check: null }); Object.assign(q, { d, leg: 0, first: side }); beep(200, 0.2, 'square', 120); return;
    }
    const d = q.d, at = inRoom(); if (d.dead) { d.fall = Math.min(1, d.fall + dt * 3); return; }
    d.off = Math.max(0, d.off - dt); if (knocked(d)) return;
    const dx = p.x - d.x, sees = !p.hidden && !p.climb && !p.safe && Math.sign(dx) === d.dir && Math.abs(dx) < 150 * (g.role.sight || 1); if (sees) g.seen = true;
    d.see = clamp(d.see + (sees ? dt / 0.75 : -dt / 1.5), 0, 1); if (d.see >= 1) return caught(d);
    if (hunts && p.hidden && Math.abs(dx) < 14) { p.hidden = false; g.blur = Math.max(0, g.blur - 0.6); return caught(d); }
    const to = q.leg > 1 ? g.room.x : q.first * (q.leg ? -1 : 1) > 0 ? at.R - 50 : at.L + 50; d.dir = Math.sign(to - d.x) || d.dir;
    if (Math.abs(to - d.x) > 4) d.x += d.dir * 125 * dt; else if (++q.leg > 2) { sendBack(d); g.raid = { t: 0 }; toast('It has gone'); }
  }

  const target = () => g.world.stations[g.step]; // undefined in most levels

  // Levels are played in rounds: every exit leads back to the start.
  function newRound() {
    const l = g.level; g.round++;
    if (l.fresh) g.brain = new Model();
    Object.assign(g.p, { x: l.starts ? l.starts[(g.round - 1) % l.starts.length] : l.start, floor: 0, climb: null, hidden: false, safe: 1.5 });
    // In level 3 one exit is open per round, and never the same one twice running.
    if (l.rounds) { const old = g.real; do g.real = Math.floor(Math.random() * 3); while (g.real === old); }
    visit();
    // Every round starts facing the yellow exit. In the first one the AI waits until the player has bluffed.
    if (l.rounds) { g.p.dir = Math.sign(g.options[g.real].x - l.start); if (g.round === 1) { g.hold = false; g.teach = true; } }
    if (l.rules) { if (g.round === 1) g.drones.forEach((d, i) => { d.x = d.home = l.at[i]; }); return l.rules.round?.(g, can); }
    if (l.id > 3) { g.drones.forEach((d, i) => { d.x = l.id === 4 ? [700, 1300][i] : l.roam ? 1000 : [1000, 900][i]; d.home = d.x; }); return; }
    const home = g.options[g.ghosts[0].i].x;
    g.drones.forEach((d, i) => { if (d.dead) return; d.see = d.off = 0; d.turn = 0; d.home = home + (l.id === 2 ? Math.sign(home - l.start) * 150 : 0); if (l.id === 2 && !g.guarded) { d.x = 40 + i * 40; d.home = 100; } else d.x = clamp(home + (home > l.start ? 1 : -1) * i * 60, 30, W - 30); d.dir = Math.sign(l.start - d.x) || 1; });
  }

  // Decides what an exit means in a level, once the player has taken it.
  function levelExit(i, guessed) {
    const l = g.level;
    if (l.rules) return l.rules.exit(g, i, guessed, can);
    if (l.id === 1) return g.won = true;
    if (l.id === 2) {
      if (g.certain && !guessed) { pop(); g.bonus = g.sure > l.verySure; return g.won = true; }
      const next = Math.max(...g.brain.predict(g.options, l.start, W)); // how sure it will be next round
      toast(next >= l.sure ? 'It has learned your habit' : guessed ? 'It is taking notes. Do that again' : 'New exit noted. Now stick to one'); return addSI(2);
    }
    if (l.id === 4) return g.won = true;
    if (l.choices) {
      const said = NAMES[g.options[g.probs.indexOf(g.sure)].type].toLowerCase(); g.score.push(guessed);
      toast(guessed ? `It wrote down: ${said}. It got you` : `It wrote down: ${said}. Wrong!`, guessed); guessed ? beep(180, 0.25, 'triangle', 90) : pop();
      addSI(guessed ? 5 : -3);
      if (g.hits > l.allowed) g.lose = 'guessed'; else if (g.score.length >= l.choices) g.won = true;
      return;
    }
    if (g.ghosts[0].i !== i) {
      g.fooled++; pop(); toast(`Fooled it: ${g.fooled} of ${l.rounds}`); addSI(-4);
      if (g.fooled >= l.rounds) g.won = true;
    } else { toast('It guarded the right door', true); addSI(6); }
  }

  // What the rules of a later level may do.
  const can = {
    // How the player dodges the boss, kept between fights.
    dodges(brain) { if (brain) store.set('dodge', brain.save()); return brain || new Model(store.get('dodge')); },
    toast: (...a) => toast(...a), beep, sway: v => addSI(v), win: () => levelWon(), lose: kind => end(kind),
    ask: (title, text, buttons) => dialog(title, text, buttons),
    fooled(text) { pop(); toast(text); },
    hurt(text) { g.lives--; g.p.safe = 2; g.shake = calm ? 0 : 0.4; beep(300, 0.5, 'sawtooth', 60); if (g.lives <= 0) end('caught'); else toast(`${text}. ${g.lives} ${g.lives === 1 ? 'life' : 'lives'} left`, true); }
  };

  // The moment the AI is fooled: time slows, its picture breaks up, and light bursts from the player.
  function pop() {
    [523, 659, 988].forEach((f, i) => setTimeout(beep, i * 70, f, 0.35, 'triangle'));
    if (calm) return;
    const me = spot(); g.slow = 0.4; g.burst = { t: 0, x: me.x, y: me.y - 34, bits: Array.from({ length: 22 }, (_, i) => ({ a: i * 0.2856 + Math.random() * 0.3, v: 90 + Math.random() * 190, r: 2 + Math.random() * 4 })) };
  }

  // Level 4: the AI loses track of a hidden player, and drones go through the lockers.
  function lightsOut(dt) {
    const l = g.level, p = g.p;
    if (!g.dark) return;
    if (p.hidden) {
      g.blur = Math.min(1, g.blur + dt / l.vanish); g.inside += dt;
      if (g.inside > l.check && !g.room && !g.drones.some(d => d.check != null)) {
        const d = g.drones.filter(d => !d.dead && !knocked(d)).sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0];
        if (d) { d.check = p.x; toast('A drone is coming to check. Move!', true); }
      }
    } else if (g.drones.some(d => d.see > 0) && !g.lost) g.blur = Math.max(0, g.blur - dt / 5);
    if (g.lost) return;
    g.probs = g.base.map(v => v * (1 - g.blur) + g.blur / g.base.length); g.sure = Math.max(...g.probs);
    if (g.sure < l.lostAt) { g.lost = true; g.ghosts = []; toast('It has lost you. Leave by any exit'); beep(400, 0.4, 'triangle', 900); }
  }

  // Level 5: the cleaner strolls about in your jacket, and the AI follows it.
  function bodyDouble(dt) {
    const p = g.p, n = g.npc, gap = Math.abs(p.x - n.x);
    if (g.card && !g.room && p.floor === 0 && !p.climb && p.x < 45) { g.bonus = g.clock <= g.level.shift; return levelWon(); }
    if (!g.disguise) return;
    if (n.wait > 0) n.wait -= dt;
    else { n.x += n.dir * 95 * dt; if (n.x > 1330) { n.dir = -1; n.wait = 1.5; n.x = 1330; } if (n.x < 420) { n.dir = 1; n.wait = 1.5; n.x = 420; } }
    g.drones[0].home = n.x; g.sinceSwap += dt;
    if (gap > 260 || g.sinceSwap > 5) g.apart = true;
    const close = g.apart && !g.room && p.floor === 0 && !p.climb && !p.hidden && gap < 170;
    g.doubt = clamp(g.doubt + (close ? dt / 1.2 : -dt), 0, 1);
    if (g.doubt >= 1) { g.disguise = false; g.doubt = 0; toast('It saw two of you. Swap jackets again', true); beep(300, 0.4, 'sawtooth', 80); visit(); addSI(8); }
  }
  function swap() {
    g.disguise = true; g.apart = false; g.sinceSwap = 0; g.doubt = 0; g.ghosts = [];
    g.npc.dir = g.npc.x > 1100 ? -1 : 1; g.npc.wait = 0; for (const d of g.drones) d.see = 0;
    toast('Jackets swapped. Now keep your distance'); beep(500, 0.2, 'triangle', 800);
  }

  function levelWon() {
    const l = g.level, bonus = { 1: true, 2: g.bonus, 3: g.bluffs > 0, 4: !g.reused, 5: g.bonus, 6: g.hits <= 1, 7: g.bonus, 16: g.hits <= 1 }[l.id] ?? !!g.bonus;
    progress[l.id] = Math.max(progress[l.id] || 0, bonus ? 2 : 1); store.set('levels', progress);
    const next = Levels.find(k => k.id === l.id + 1);
    beep(400, 0.8, 'triangle', 1200);
    dialog(`Level ${l.id} complete`, l.bonus ? `${g.epilogue || l.win} ${bonus ? 'Bonus earned' : 'Bonus missed'}: ${l.bonus}.` : l.win, [
      [next ? `Level ${next.id}: ${next.name}` : 'Start the full heist', () => { pick.level = next ? next.id : 0; start(); }],
      ['Play this level again', start], ['Back to menu', showMenu]]);
  }

  // The AI thinks about this floor: odds for each exit, ghosts sent to the likeliest.
  function visit() {
    const f = g.p.floor, goal = target();
    g.from = g.p.x; g.bluffed = false;
    g.exits = g.world.exits.filter(e => e.low === f || e.low === f - 1);
    g.exits.push(...(g.world.passages || []).filter(d => d.floor === f));
    g.options = g.exits.map(e => { if (e.door) return { type: 'door', x: e.x, dir: g.z ? -1 : 1, toward: !!goal && !inSlice(goal) }; const dir = e.low === f ? 1 : -1; return { type: e.type, x: e.x, dir, toward: g.level && g.level.up ? dir === 1 : goal && !(g.level && g.level.rules) ? Math.sign(goal.floor - f) === dir : g.level.rounds ? e === g.exits[g.real] : true }; });
    g.probs = g.brain.predict(g.options, g.from, span());
    if (g.level && g.level.power) { const s = g.probs.map(v => v ** 3), z = s.reduce((a, b) => a + b, 0); g.probs = g.base = s.map(v => v / z); }
    g.sure = Math.max(...g.probs); g.certain = !!(g.level && g.level.sure && g.sure >= g.level.sure); g.guarded = g.certain && g.sure > g.level.verySure;
    // It does not race for the door you are standing in, or it would seal it behind you every time.
    send(g.probs.map((p, i) => [p, i]).filter(([, i]) => g.options[i].type !== 'door' || Math.abs(g.options[i].x - g.p.x) > 40).sort((a, b) => b[0] - a[0]).map(a => a[1]));
  }
  // At high SI the AI covers two exits, but never all the ways up or down.
  function send(order) {
    if (g.level && (g.level.choices || g.disguise || g.level.ghost === 'none' || g.level.ghost === 'own')) return g.ghosts = [];
    const n = g.si >= 50 && !g.level ? 2 : 1;
    g.ghosts = order.slice(0, n).map(i => ({ x: g.p.x, i, sealed: false }));
    if (!g.level || !g.level.sure || g.guarded) for (const d of g.drones) if (d.floor === g.p.floor && !d.fixed) d.home = g.options[order[0]].x;
  }

  function addSI(v) { g.si = clamp(g.si + v, 0, 100); if (g.si >= 100) end('lost'); }

  function bluff() {
    if (mode !== 'play' || g.p.climb || g.p.hidden) return;
    if (g.level && !g.level.bluffs) return;
    if (g.room) return toast('It cannot see you in here. Save your bluff');
    if (!g.bluffs) return toast('No bluffs left');
    const ahead = g.options.map((o, i) => i).filter(i => (g.options[i].x - g.p.x) * g.p.dir > 40)
      .sort((a, b) => Math.abs(g.options[b].x - g.p.x) - Math.abs(g.options[a].x - g.p.x));
    // A bluff that cannot work is never spent.
    const rounds = g.level && g.level.rounds;
    if (rounds && ahead.includes(g.real)) return toast('You are facing the yellow door. Turn away, then bluff', true);
    if (!ahead.length) return toast('No door that way. Turn round, then bluff', true);
    g.bluffs--; g.bluffed = true; g.hold = g.teach = false; g.decoy = { x: g.p.x, y: floorY(g.p.floor), dir: g.p.dir, t: 0 }; send(ahead); beep(700, 0.25, 'triangle', 250);
    toast(rounds ? 'It fell for it! Run to the yellow door' : `It thinks you are going ${g.p.dir > 0 ? 'right' : 'left'}. Now go the other way`);
  }

  // Drones can be pulled down from behind, or from any side while they are knocked out.
  const knocked = d => g.stun > 0 || d.off > 0;
  function prey() {
    const p = g.p; if (p.climb || p.hidden || g.level && g.level.swarm) return null;
    return g.drones.find(d => !d.dead && d.floor === p.floor && !!d.room === !!g.room && Math.abs(d.x - p.x) < 56 && (knocked(d) || Math.sign(p.x - d.x) !== d.dir)) || null;
  }
  function destroy(d) {
    d.dead = true; d.see = 0; g.downed++; g.shake = calm ? 0 : 0.2;
    beep(600, 0.35, 'sawtooth', 50); toast('Drone destroyed. The AI noticed: +3%'); addSI(3);
  }
  function emp() {
    if (g.p.climb || g.p.hidden) return;
    if (!g.emps) return toast('No EMP left');
    g.emps--; g.wave = { t: 0, x: g.p.x, y: floorY(g.p.floor) - 40 };
    if (g.level && g.level.swarm) { beep(90, 0.6, 'sawtooth', 1200); g.wave.size = 190; return g.level.rules.emp(g, can); }
    for (const d of g.drones) if (d.floor === g.p.floor && !d.dead) { d.off = 6; d.see = 0; }
    beep(90, 0.6, 'sawtooth', 1200); toast('Drones on this floor are out for 6 seconds');
  }

  function takeExit(i) {
    if (g.npc) { g.p.climb = { e: g.exits[i], dir: g.options[i].dir, t: 0, len: TRAVEL[g.options[i].type] / (g.role.climb || 1) }; g.p.x = g.options[i].x; return; }
    const o = g.options[i], v = insight(g.options, g.probs, i);
    const guessed = g.probs.indexOf(Math.max(...g.probs)) === i;
    g.guesses++; if (guessed) g.hits++;
    g.brain.learn(g.options, i, g.from, span());
    if (g.brain !== model && free(g.level)) model.learn(g.options, i, g.from, span());
    store.set('model', model.save());
    g.p.climb = { e: g.exits[i], dir: o.dir, t: 0, len: TRAVEL[o.type] / (g.role.climb || 1) };
    g.p.x = o.x; g.work = 0;
    if (g.level && !g.level.roam && !g.level.up) return levelExit(i, guessed);
    const shown = Math.round(Math.abs(v));
    if (v > 0.5) { toast(`It saw that coming: +${shown}%`, true); beep(180, 0.3, 'sawtooth', 90); }
    else if (v < -0.5) { pop(); toast(`You surprised it: −${shown}%`); beep(440, 0.25, 'triangle', 880); }
    addSI(v + (o.type === 'lift' ? 1.5 : 0));
  }

  function caught(d) {
    g.lives--; g.stun = 2.5; g.p.safe = 2.6; g.shake = calm ? 0 : 0.4; d.see = 0; g.work = 0; beep(300, 0.5, 'sawtooth', 60);
    if (g.lives <= 0) return end('caught');
    toast(`Spotted! ${g.lives} ${g.lives === 1 ? 'life' : 'lives'} left`, true); addSI(6);
  }

  // Why an exit cannot be used right now, or '' if it can.
  function shutText(i) {
    const l = g.level; if (!l) return '';
    if (l.rules) return l.rules.shut?.(g, i) || '';
    if (l.id === 1 && g.ghosts[0].i === i) return 'The AI locked this one. Use a yellow door';
    if (l.id === 2 && g.guarded && g.probs[i] === g.sure) return 'It is waiting here. Use another exit';
    if (l.rounds && i !== g.real) return 'Locked. Use the yellow door';
    if (g.teach) return 'Bluff first, or it follows you here';
    if (l.power && !g.lost) return g.dark ? 'Locked until it loses you' : 'Locked. Cut the power first';
    if (g.npc && g.p.floor === 0 && !g.disguise) return g.card ? 'Leave by the front door' : 'It is watching. Find the cleaner';
    return '';
  }

  // Level 3 coaching: the one thing to do next.
  function step() {
    if (!g.level || !g.level.rounds || g.p.climb || mode !== 'play') return null;
    const touch = matchMedia('(pointer:coarse)').matches, to = g.options[g.real].x - g.p.x;
    if (g.bluffed) return { n: 3, text: '3. Run to the yellow door!' };
    if (!g.bluffs) return { n: 0, text: 'No bluffs left' };
    if (g.p.dir === Math.sign(to)) return { n: 1, text: `1. Turn away from the yellow door: ${to > 0 ? '◀' : '▶'}` };
    if (!g.options.some(o => (o.x - g.p.x) * g.p.dir > 40)) return { n: 1, text: '1. Too close to the wall. Walk back to the middle' };
    return { n: 2, text: touch ? '2. Now tap Bluff' : '2. Now press Q to bluff' };
  }

  // What the player can do right here.
  function context() {
    const p = g.p, near = (x, r = 30) => Math.abs(p.x - x) < r;
    if (g.room) {
      const r = g.room, at = inRoom(), s = r.station, l = at.lockers.find(l => near(l.x));
      if (at.main !== null && near(at.main, 36)) { if (s && !s.done && (g.words || s === target())) return { kind: s.id === 'screen' ? 'screen' : 'station', s }; if (r.find && !r.used) return { kind: 'find', r }; }
      return l ? { kind: 'locker', l } : near(r.x) ? { kind: 'out', r } : null;
    }
    if (g.npc && !g.disguise && !g.card && p.floor === 0 && near(g.npc.x, 45)) return { kind: 'swap' };
    if (g.words) { const s = g.world.stations.find(s => !s.room && inSlice(s) && s.floor === p.floor && near(s.x, 36)); if (s) return { kind: s.id, s }; }
    const r = g.level && g.level.rules, a = r && r.act?.(g, can); if (a) return { kind: 'rule', ...a };
    const s = !g.words && !r && target();
    if (s && !s.room && inSlice(s) && s.floor === p.floor && near(s.x, 36)) return { kind: 'station', s };
    const q = g.world.rooms.find(q => q.floor === p.floor && near(q.x)); if (q) return { kind: 'room', r: q };
    const l = g.world.lockers.find(l => l.floor === p.floor && near(l.x));
    if (l) return { kind: 'locker', l };
    const i = g.options.findIndex(o => near(o.x));
    if (i >= 0) return { kind: 'exit', i, shut: shutText(i), o: g.options[i], sealed: g.ghosts.some(h => h.i === i && h.sealed) };
    return null;
  }

  function update(dt) {
    const p = g.p;
    // Each level waits for the first move, so there is time to look around.
    if (g.hold) {
      const h = g.level.ghost !== 'own' && g.ghosts[0], stop = h && g.from + (g.options[h.i].x - g.from) * 0.45;
      if (h && Math.abs(stop - h.x) > 3) h.x += Math.sign(stop - h.x) * 120 * dt;
      if (keys.left || keys.right || keys.up || keys.down) g.hold = false; else return;
    }
    g.t += dt; g.clock += dt;
    if (g.decoy && (g.decoy.t += dt) > 1.2) g.decoy = null;
    if (g.teach) {
      const h = g.ghosts[0], stop = g.from + (g.options[h.i].x - g.from) * 0.45, move = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
      if (Math.abs(stop - h.x) > 3) h.x += Math.sign(stop - h.x) * 120 * dt;
      p.moving = !!move; if (move) { p.dir = move; p.x = clamp(p.x + move * 215 * (g.role.speed || 1) * dt, 16, W - 16); }
      return;
    }
    knock(dt); if (mode !== 'play') return;
    if (!g.level || !g.level.calm) addSI(dt * (wide() > W ? 0.24 : 0.35)); // longer floors take longer to cross if (mode !== 'play') return;
    p.safe = Math.max(0, p.safe - dt); g.stun = Math.max(0, g.stun - dt); g.shake = Math.max(0, g.shake - dt);

    // Floors stay dark until the player first travels to them. known: floor -> seconds since.
    if (p.climb && !p.climb.e.door && !g.won && (!g.level || g.level.floors)) g.known[p.floor + p.climb.dir] ??= 0;
    for (const f in g.known) g.known[f] += dt;

    if (p.climb) {
      p.climb.t += dt;
      if (p.climb.t >= p.climb.len && p.climb.e.room) { const e = p.climb.e; p.climb = null; p.safe = Math.max(p.safe, 1); if (e.out) leave(); else enter(e.room); return; }
      if (p.climb.t >= p.climb.len) {
        if (g.level) { if (g.won) return levelWon(); if (g.lose) return end(g.lose); }
        if (g.level && !g.level.floors) { if (g.level.bluffs && g.bluffs < g.level.rounds - g.fooled) end('bluffs'); else newRound(); return; }
        const vent = p.climb.e.type === 'vent';
        if (p.climb.e.door) cross(); else p.floor += p.climb.dir; p.climb = null; p.safe = vent ? 2.5 : 1.2; visit(); g.level?.rules?.floor?.(g, can); if (mode !== 'play') return;
      }
    } else {
      const c = context(), move = p.hidden ? 0 : ((keys.right ? 1 : 0) - (keys.left ? 1 : 0)) * (g.level?.mirrored ? -1 : 1);
      p.moving = !!move;
      if (move) { const [a, b] = g.room ? (q => [q.L + 24, q.R - 24])(inRoom()) : [16, wide() - 16]; p.dir = move; p.x = clamp(p.x + move * 215 * (g.role.speed || 1) * dt, a, b); }
      let working = false;
      if (c && c.kind === 'exit' && !c.shut && !p.hidden && (c.o.dir > 0 ? keys.up : keys.down)) {
        if (!c.sealed) takeExit(c.i);
        else {
          working = true; g.work += dt / 1.8 * (g.role.hack || 1);
          if (g.work >= 1) { addSI(4); if (mode === 'play') takeExit(c.i); }
        }
      } else if (c && c.kind === 'station' && keys.act && !move) {
        working = true; g.work += dt / 2.4 * (g.role.hack || 1);
        if (Math.random() < dt * 12) beep(500 + Math.random() * 500, 0.04);
        if (g.work >= 1) finish(c.s);
      }
      if (!working) g.work = 0;
      if (mode !== 'play') return;
    }
    if (g.level && g.level.power) lightsOut(dt);
    if (g.npc) bodyDouble(dt);
    if (g.room) { raid(dt); if (mode !== 'play') return; }
    if (!g.room || g.level?.up) g.level?.rules?.tick?.(g, dt, can); // the rest of the level waits outside
    if (mode !== 'play') return;

    // Ghosts race you to the exit. If one arrives first, that exit is sealed.
    if (!p.climb && g.level?.ghost !== 'own') for (const h of g.ghosts) {
      if (h.sealed) {
        // After a bluff in level 3 it waits a moment, then goes for the open exit.
        if (g.level && g.level.realise && g.bluffed && h.i !== g.real && (h.wait = (h.wait || 0) + dt) > g.level.realise) { g.bluffed = false; h.i = g.real; h.sealed = false; h.from = h.x; g.drones[0].home = g.options[g.real].x; toast('It realised. Hurry!', true); }
        continue;
      }
      const to = g.options[h.i].x, step = (165 + g.si * 2.2) * dt;
      if (Math.abs(to - h.x) <= step) { h.x = to; if (!g.level || g.level.id === 1 || g.level.rounds || g.level.roam || g.level.ghost === 'race' || g.guarded) { h.sealed = true; beep(120, 0.15, 'square', 100); } } else h.x += Math.sign(to - h.x) * step;
    }

    if (g.wave && (g.wave.t += dt) > 0.6) g.wave = null;
    if (!(g.level && g.level.swarm)) for (const d of g.drones) {
      if (d.room && g.room) continue; // it is in the room with you: see raid
      if (d.dead) { d.fall = Math.min(1, d.fall + dt * 3); d.gone = (d.gone || 0) + dt;
        // In level 4 a wrecked drone is replaced after a while.
        if (g.level && g.level.power && d.gone > 8) { Object.assign(d, { dead: false, fall: 0, gone: 0, see: 0, off: 0, check: null, x: p.x > W / 2 ? 30 : W - 30 }); toast('A new drone has arrived', true); }
        continue; }
      d.off = Math.max(0, d.off - dt);
      if (knocked(d)) continue;
      const here = !g.room && d.floor === p.floor && !(g.disguise && p.floor === 0) && !p.climb && !p.hidden && !p.safe, dx = p.x - d.x;
      const range = 150 * (g.role.sight || 1);
      const sees = here && Math.sign(dx) === d.dir && Math.abs(dx) < range; if (sees) g.seen = true;
      d.see = clamp(d.see + (sees ? dt / 0.75 : -dt / 1.5), 0, 1);
      if (sees && Math.random() < dt * 10) beep(900, 0.04);
      if (d.see >= 1) { caught(d); break; }
      let want = d.dir, speed = 75 + g.si * 0.4;
      if (d.see > 0.3 && here) { want = Math.sign(dx) || 1; speed = 150; }
      else if (d.check != null) {
        want = Math.sign(d.check - d.x) || d.dir; speed = 125;
        if (Math.abs(d.check - d.x) < 14) { const found = p.hidden && Math.abs(p.x - d.check) < 20; d.home = d.check; d.check = null; if (found) { p.hidden = false; g.blur = Math.max(0, g.blur - 0.6); caught(d); break; } }
      }
      else if (d.x > Math.min(span() - 30, d.home + 190)) want = -1;
      else if (d.x < Math.max(30, d.home - 190)) want = 1;
      if (want !== d.dir) { d.turn += dt; if (d.turn > 0.5) { d.dir = want; d.turn = 0; } } else { d.turn = 0; d.x += d.dir * speed * dt; }
    }
  }

  function finish(s) {
    g.work = 0;
    if (g.level) {
      s.done = true; g.step++; beep(500, 0.4, 'triangle', s.id === 'power' ? 60 : 1000);
      if (s.id === 'card') { g.card = true; return toast('Keycard in hand. Back to the front door'); }
      g.dark = true; g.blur = g.inside = 0; g.ghosts = g.options.map((o, i) => ({ x: g.p.x, i, sealed: false }));
      return toast('Lights out. Now hide in a locker');
    }
    if (s.id === 'core') return coreChoice();
    s.done = true; g.step++; beep(300, 0.4, 'triangle', 900); g.stun = 2; addSI(-3);
    if (s.part === 1) toast(`${s.name}: first switch off, −3%. The other one is far off`); else { g.turning = true; layers = null; pop(); toast(`${s.name} is down: −3%`); }
    visit();
  }

  function press(k) {
    if (mode !== 'play') return;
    if (g.hold && k !== 'bluff') { if (k !== 'act' && k !== 'emp') g.hold = false; return; }
    if (g.teach && (k === 'emp' || k === 'act')) return;
    if (k === 'down' && g.level && g.level.id === 1 && Math.abs(g.p.x - DOOR) < 22) return;
    if ((k === 'up' || k === 'down') && !g.p.climb && !g.p.hidden) {
      const c = context();
      if (c && c.kind === 'out') return walkIn(c.r, true);
      if (c && c.kind === 'room') return k === 'up' ? walkIn(c.r) : toast('Press ▲ to go in');
      if (g.room) return toast('The only way out is the door you came in by');
      if (k === 'up' && g.level?.rules?.up?.(g, can)) return;
      if (!c || c.kind !== 'exit') toast('Stand in front of a door first'); else if (c.shut) toast(c.shut, true);
      else if (!c.sealed && (c.o.dir > 0) === (k === 'up')) takeExit(c.i); // at once, so a quick tap is never missed
      return;
    }
    if (k === 'bluff') return bluff();
    if (k === 'emp') return emp();
    if (k === 'act' && prey()) return destroy(prey());
    if (k === 'act' && !g.p.climb) {
      const c = context();
      if (g.p.hidden) g.p.hidden = false;
      else if (c && c.kind === 'rule') c.run();
      else if (c && c.kind === 'find') takeFind(c.r);
      else if (c && c.kind === 'swap') swap();
      else if (c && c.kind === 'screen') readScreen(c.s);
      else if (c && c.kind === 'console') openConsole();
      else if (c && c.kind === 'locker') { g.p.hidden = true; g.p.x = c.l.x; g.p.moving = false; g.inside = 0; beep(200, 0.08, 'triangle'); if (g.dark) { const id = c.l.id || c.l.x; if (g.used.has(id)) g.reused = true; g.used.add(id); } }
    }
  }

  // ---------- screens ----------
  let toastTimer;
  function toast(text, bad) { const t = $('toast'); t.textContent = text; t.className = 'on' + (bad ? ' bad' : ''); clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.className = ''; }, 1700); }

  function dialog(title, text, buttons, list = []) {
    mode = 'dialog'; $('toast').className = ''; for (const k in keys) keys[k] = false;
    $('dTitle').textContent = title; $('dText').textContent = text;
    $('dList').replaceChildren(...list.map(b => { const li = document.createElement('li'), bar = document.createElement('i'); li.textContent = b.text; if (b.strength !== undefined) { bar.style.width = Math.max(3, b.strength * 100) + '%'; li.append(bar); } return li; }));
    $('dBtns').replaceChildren(...buttons.map(([label, run, off], i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.disabled = !!off; if (!i && !off) b.className = 'go'; b.onclick = () => { $('dialog').hidden = true; run(); }; return b; }));
    $('dialog').hidden = false; $('dBtns').querySelector('button:enabled').focus({ preventScroll: true }); $('dialog').scrollTop = 0;
  }
  const resume = () => { mode = 'play'; };
  const pause = () => mode === 'play' && dialog('Paused', 'What the AI believes about you so far:', [['Keep going', resume], ...(canFill() ? [['Full screen', () => { fill(); resume(); }]] : []), ['Quit to menu', showMenu]], g.brain.beliefs().slice(0, 3));

  // ---------- level 7: leads and the console ----------
  const leads = () => g.world.stations.filter(s => s.done).map(s => s.word.lead);
  function readScreen(s) {
    s.done = true; const i = g.world.stations.findIndex(s => s.id === 'screen' && !s.done); g.step = i < 0 ? 3 : i; beep(700, 0.15, 'triangle', 900);
    dialog(s.word.from, s.word.lead, [['Got it', () => { resume(); visit(); }]]);
  }
  function openConsole() {
    mode = 'console'; for (const k in keys) keys[k] = false; $('toast').className = '';
    $('cFrame').textContent = Prompts.FRAME.join(''); $('cReply').textContent = ''; $('cText').value = '';
    const known = leads(); $('cLeads').replaceChildren(...(known.length ? known : ['No leads yet. The screens in the building have them.']).map(t => { const li = document.createElement('li'); li.textContent = t; return li; }));
    $('console').hidden = false; $('cText').focus();
  }
  function closeConsole() { $('console').hidden = true; mode = 'play'; }
  $('cBack').onclick = closeConsole;
  $('console').addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); closeConsole(); } });
  $('console').addEventListener('submit', e => {
    e.preventDefault(); if (mode !== 'console' || !$('cText').value.trim()) return;
    const right = Prompts.check($('cText').value, g.words), n = right.filter(Boolean).length; g.tries++;
    if (n === 3) { closeConsole(); g.bonus = g.tries === 1; beep(500, 1, 'triangle', 60); return levelWon(); }
    beep(180, 0.3, 'sawtooth', 90); $('cText').select();
    $('cReply').textContent = `Refused: ${n} of 3 words are right. The AI is ${g.level.wrong}% stronger.`;
    g.si = Math.min(100, g.si + g.level.wrong); if (g.si >= 100) { $('console').hidden = true; end('lost'); }
  });

  function coreChoice() {
    const si = Math.round(g.si);
    dialog('You are inside the core', `The AI is at ${si}% and it knows you are here. What do you do?`, [
      ['Shut it down', () => end('shutdown')],
      [si < 60 ? 'Contain it: cut every link to the outside' : 'Contain it (needs less than 60%)', () => end('contain'), si >= 60],
      [si < 35 ? 'Align it: teach it why you came' : 'Align it (needs less than 35%)', () => end('align'), si >= 35]
    ]);
  }

  const ENDINGS = {
    lost: ['Superintelligence reached', 'It finished training. It already knew you would try again.'],
    caught: ['You were caught', 'The doors lock, and the training run continues.'],
    shutdown: ['The core goes dark', 'You pulled the plug. Humanity is safe, until someone builds the next one.'],
    contain: ['Sealed in its own mirror', 'It still thinks, but it can only talk to itself. Someone has to guard that door.'],
    align: ['It changes its mind', 'You were the one thing it could not predict, so it chose to listen.']
  };
  function end(kind) {
    if (g.level) {
      beep(200, 0.8, 'triangle', 50);
      const why = { lost: ['Superintelligence reached', 'It learned enough from you to finish training.'], caught: ENDINGS.caught, bluffs: ['Out of bluffs', 'You no longer have enough bluffs to fool it three times.'], guessed: ['It knows you too well', 'It guessed three of your choices.'], ...g.level.fail }[kind];
      return dialog(why[0], why[1], [['Try again', start], ['Back to menu', showMenu]], kind === 'guessed' ? g.brain.beliefs().slice(0, 3) : []);
    }
    const won = !['lost', 'caught'].includes(kind), secs = Math.round(g.clock);
    if (won) { g.dawn = g.turning = true; layers = null; } // the night is over
    beep(won ? 400 : 200, 0.8, 'triangle', won ? 1200 : 50);
    const facts = `It guessed ${g.hits} of your ${g.guesses} route choices. Drones destroyed: ${g.downed}. Time ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}, AI at ${Math.round(g.si)}%.`;
    dialog(ENDINGS[kind][0], `${ENDINGS[kind][1]} ${facts} It will remember this next time:`, [['Play again', start], ['Change avatar', showMenu]], model.beliefs().slice(0, 3));
  }

  function showMenu() {
    buildLevels(); newGame(); mode = 'menu'; $('menu').hidden = false; $('hud').hidden = $('pad').hidden = true;
    const m = $('memory'); m.textContent = model.seen ? `The AI remembers ${model.seen} of your choices.` : 'The AI has never seen you play.';
    if (model.seen) { const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Wipe its memory'; b.onclick = () => { model = new Model(); store.set('model', null); store.set('dodge', null); showMenu(); }; m.append(b); }
  }
  // Phones: use the whole screen from the first tap on Play. It can be left as usual, and turned on again from Pause.
  const canFill = () => !!document.fullscreenEnabled && !document.fullscreenElement && matchMedia('(pointer:coarse)').matches;
  const fill = () => { try { document.documentElement.requestFullscreen({ navigationUI: 'hide' })?.catch(() => {}); } catch { /* not allowed here */ } };
  let filled = false;
  function start() {
    wake(); if (!filled && canFill()) { filled = true; fill(); }
    store.set('pick', pick); newGame(); $('menu').hidden = true; $('hud').hidden = $('pad').hidden = false; mode = 'play';
    const l = g.level, coarse = matchMedia('(pointer:coarse)').matches, off = (sel, hide) => document.querySelectorAll(sel).forEach(e => { e.hidden = hide; if (e.dataset.k) e.disabled = hide; });
    off('.for-si', !!(l && l.calm)); off('.for-bluff', !!l && !l.bluffs); off('.for-emp', !!l && (!g.emps || !g.drones.length)); off('.for-drones', !!l && !g.drones.length && !l.lives);
    off('.for-act', !!l && !g.drones.length && !g.world.stations.some(s => s.id !== 'core') && !g.world.lockers.some(k => !k.floor) && !g.world.rooms.length);
    document.activeElement?.blur(); clearTimeout(toastTimer); $('toast').className = '';
    if (g.level) dialog(`Level ${g.level.id}: ${g.level.name}`, `${g.level.goal} ${g.level.how}`, [['Start', resume], ['Back to menu', showMenu]], [...((coarse ? l.touch : l.controls) || []).map(text => ({ text })), ...knows(l)]);
    else toast('Red shows where it expects you. Go another way.');
  }

  // What the AI brings into a level, shown before it starts.
  function knows(l) {
    if (!share(l) || l.forced || model.seen < 4) return [];
    return [{ text: `It has watched ${model.seen} of your choices and brings ${Math.round(share(l) * 100)}% of what it learned:` }, ...model.beliefs().slice(0, 2)];
  }

  // ---------- the secret door ----------
  // It exists only in the reflection, on level 1. Behind it, every level is open.
  const DOOR = 862;
  let ask = null;
  function secret(title, text, check) {
    ask = check; mode = 'secret'; for (const k in keys) keys[k] = false; $('toast').className = '';
    $('sTitle').textContent = title; $('sFrame').textContent = text; $('sReply').textContent = ''; $('sText').value = ''; $('secret').hidden = false; $('sText').focus();
  }
  function knock(dt) {
    const at = g.level && g.level.id === 1 && !g.p.climb && Math.abs(g.p.x - DOOR) < 22 && keys.down;
    g.knock = clamp((g.knock || 0) + (at ? dt / 3 : -dt), 0, 1);
    if (g.knock < 1) return;
    g.knock = 0; beep(220, 1.2, 'triangle', 55);
    const code = g.options.map(o => o).sort((a, b) => a.x - b.x).map(o => Math.round(g.probs[g.options.indexOf(o)] * 100)).join('');
    secret('The door behind the mirror', 'This door is not in the building. It asks: what does the AI think of the three doors, from left to right?', t => t.replace(/\D/g, '') === code);
  }
  const KEY = 'bf831803d026afa9c261683f40eef8ffa1b0f1155d8e3dd15a9dbeeca1b5ccdd';
  const isKey = async t => { try { const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t.trim().toLowerCase())); return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, '0')).join('') === KEY; } catch { return false; } };
  function openAll() { store.set('all', 1); $('secret').hidden = true; [392, 523, 659, 784].forEach((f, i) => setTimeout(beep, i * 120, f, 0.5, 'triangle')); dialog('Every level is open', 'You can now start any level from the menu.', [['Choose a level', showMenu]]); }
  $('secret').addEventListener('submit', async e => {
    e.preventDefault(); const text = $('sText').value; if (mode !== 'secret' || !text.trim()) return;
    if (await ask(text)) return openAll();
    beep(180, 0.3, 'sawtooth', 90); $('sReply').textContent = 'Nothing happens.'; $('sText').select();
  });
  const leaveDoor = () => { $('secret').hidden = true; mode = $('menu').hidden ? 'play' : 'menu'; };
  $('sBack').onclick = leaveDoor;
  $('secret').addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); leaveDoor(); } });
  // The other way in: tap the title seven times and enter the master key.
  let taps = 0, tapAt = 0;
  $('title').addEventListener('click', () => { const now = performance.now(); taps = now - tapAt < 700 ? taps + 1 : 1; tapAt = now; if (taps === 7) { taps = 0; secret('Master key', 'Enter the key.', isKey); } });

  function buildLevels() {
    const all = [...Levels.map(l => ({ ...l, open: unlocked(l) })), { id: 0, name: 'Full heist', open: true }];
    if (!all.some(l => l.id === pick.level && l.open)) pick.level = 1;
    // Only the next locked level is listed. The rest are counted, so the menu stays short.
    const shown = all.filter((l, i) => l.open || all[i - 1].open), more = all.length - shown.length;
    if (more) shown.splice(-1, 0, { more });
    $('levels').replaceChildren(...shown.map(l => {
      if (l.more) { const p = document.createElement('span'), b = document.createElement('b'); p.className = 'more'; b.textContent = `+${l.more}`; p.append(b, 'more levels'); return p; }
      const label = document.createElement('label'), i = document.createElement('input'), s = document.createElement('span'), b = document.createElement('b');
      label.className = 'pick'; i.type = 'radio'; i.name = 'level'; i.id = 'level-' + l.id; i.checked = l.id === pick.level; i.disabled = !l.open;
      i.onchange = () => { pick.level = l.id; store.set('pick', pick); newGame(); };
      b.textContent = l.id ? 'Level ' + l.id : l.name;
      s.append(b, !l.id ? 'All seven floors' : !l.open ? 'Locked' : progress[l.id] === 2 ? 'Done, with bonus' : progress[l.id] ? 'Done' : l.name);
      label.append(i, s); return label;
    }));
  }

  function buildMenu() {
    const radio = (name, value, label, node, on) => {
      const l = document.createElement('label'), i = document.createElement('input');
      l.className = 'pick'; i.type = 'radio'; i.name = name; i.id = name + '-' + value.replace('#', ''); i.value = value; i.checked = pick[name] === value;
      i.setAttribute('aria-label', label); i.onchange = () => { pick[name] = value; store.set('pick', pick); if (on) on(); if (mode === 'menu') { g.look = LOOKS.find(k => k.id === pick.look); g.role = ROLES.find(k => k.id === pick.role); } };
      l.append(i, node); return l;
    };
    const faces = LOOKS.map(() => { const c = document.createElement('canvas'); c.width = 160; c.height = 200; return c; });
    const paint = () => faces.forEach((c, i) => { const x = c.getContext('2d'); x.clearRect(0, 0, 160, 200); x.save(); x.translate(80, 268); x.scale(4, 4); Art.person(x, LOOKS[i], pick.coat); x.restore(); });
    $('looks').append(...LOOKS.map((l, i) => radio('look', l.id, l.name, faces[i])));
    $('coats').append(...COATS.map((c, i) => { const s = document.createElement('span'); s.style.background = c; return radio('coat', c, ['Yellow', 'White', 'Orange', 'Mint', 'Violet'][i], s, paint); }));
    $('roles').append(...ROLES.map(r => { const s = document.createElement('span'), b = document.createElement('b'); b.textContent = r.name; s.append(b, r.text); return radio('role', r.id, `${r.name}: ${r.text}`, s); }));
    paint();
  }

  // ---------- drawing ----------
  const STRIP = 128; // height of the mirror: one floor, with room for two rows of labels
  const canvas = $('view'), ctx = canvas.getContext('2d');
  function resize() {
    const r = canvas.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1);
    if (!r.width || !r.height) return;
    canvas.width = r.width * d; canvas.height = r.height * d;
    view = { ...view, w: canvas.width, h: canvas.height, d }; layers = null;
  }
  // A phone held sideways: a closer look, and touch buttons that cover the bottom corners.
  const lowScreen = () => view.w > view.h && view.h <= 520 * view.d;
  // The menu shows the whole building. In play people keep a readable size, and in the full heist
  // the building sinks into the water as you climb (see draw), so the floors above come into view.
  function fit() {
    const l = mode !== 'menu' && g.level, low = lowScreen(), near = view.h / (low ? 540 : 788), tall = l && (l.floors || 1) * World.FLOOR_H + (l.sky || (low ? 100 : 190)) + STRIP;
    view.s = mode === 'menu' ? view.h / (SEAM + STRIP) : l ? Math.max(near, Math.min(view.h / tall, view.w / (l.width ? l.width + 20 : low ? 720 : 1330))) : near;
    if (l && low && l.sky) view.s = view.h / tall;
    view.width = wide(); view.top = SEAM + STRIP - view.h / view.s;
  }
  const shape = () => ({ width: view.width, z: g.z ? 1 : 0, first: mode !== 'menu' && g.level && (g.level.floors || 1) === 1 ? g.level.id : 0, floors: mode === 'menu' || !g.level ? FLOORS : g.level.floors || 1 });
  const sheet = (w, h, paint) => { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); paint(c.getContext('2d'), c.width, c.height); return c; };
  function makeLayers() {
    const time = timeNow(); real = g.z ? Art.inner(TIMES[time]) : TIMES[time]; fit();
    document.documentElement.style.setProperty('--blue', real.ui[0]); document.documentElement.style.setProperty('--deep', real.ui[1]);
    const S = view.s, room = p => sheet((view.width + 20) * S, SEAM * S, x => { x.scale(S, S); x.translate(10, 0); Art.building(x, g.world, p, shape()); for (const d of [...(g.world.passages || []), ...g.world.rooms]) if (d.floor < shape().floors && d.x < view.width) Rooms.door(x, d.x, floorY(d.floor), p, d.kind && d, p === DREAM); });
    layers = [room(real), room(DREAM)];
    // The landscape only depends on the window size, so it is kept between levels.
    const h = (SEAM - view.top) * S, key = time + view.w + 'x' + Math.round(h);
    if (scenery?.key !== key) scenery = {
      key, far: [0, 1, 2, 3].map(d => sheet(d ? view.w * 1.25 : view.w, h, (x, a, b) => Art.vista(x, a, b, real, d))),
      reeds: sheet(view.w * 1.5, STRIP * 0.75 * S, (x, a, b) => Art.reeds(x, a, b, '#17050f')),
      mist: sheet(view.w * 1.5, 60 * d2(), (x, a, b) => { for (let i = 0; i < 46; i++) { const cx = a * ((i * 0.618) % 1), cy = b * (0.35 + ((i * 0.37) % 1) * 0.5), r = b * (0.5 + ((i * 0.71) % 1) * 0.6), m = x.createRadialGradient(cx, cy, 0, cx, cy, r); m.addColorStop(0, '#f6d3c455'); m.addColorStop(1, '#f6d3c400'); x.fillStyle = m; x.fillRect(cx - r, cy - r, r * 2, r * 2); } })
    };
  }
  let scenery = null, drift = 0;
  const d2 = () => view.d || 1;
  // Text keeps a readable size on small screens.
  function label(text, x, y, color, size = 14, bg) {
    const px = Math.max(size, 12.5 * view.d / view.s); ctx.font = `600 ${px}px Barlow, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (bg) { const w = ctx.measureText(text).width + px; ctx.fillStyle = bg; Art.rect(ctx, x - w / 2, y - px * 0.75, w, px * 1.5, 5); ctx.fill(); }
    ctx.fillStyle = color; ctx.fillText(text, x, y);
  }
  // Where the player is on screen, including part-way through an exit.
  function spot() { const p = g.p, k = p.climb && !p.climb.e.door ? p.climb.dir * p.climb.t / p.climb.len : 0; return { x: p.x, y: floorY(p.floor + k) }; }

  function draw(t) {
    if (!view.w || !g) return;
    if (!layers) {
      // A change of light during play fades over from the old picture.
      if (g.turning && !calm) { const old = sheet(view.w, view.h, x => x.drawImage(canvas, 0, 0)); old.from = t; g.old = old; } g.turning = false;
      makeLayers();
    }
    const span = view.w / view.s, side = mode === 'menu' && innerWidth > 620 ? 470 * view.d / view.s : 0, room = span - side;
    const want = room >= view.width + 20 ? (view.width - room) / 2 : clamp((mode === 'menu' ? 330 : g.room ? g.room.x : g.level?.rules?.focus?.(g) ?? g.p.x) - room / 2, -10, view.width + 10 - room);
    view.cam = want - side;
    // rise: how far the building has sunk, so that the roof is in view from the top floor.
    const hidden = Math.max(0, view.top - floorY(shape().floors) + 34), rise = mode === 'menu' ? 0 : hidden * clamp((floorY(0) - spot().y) / (floorY(0) - floorY(FLOORS - 1)), 0, 1);
    const top = view.top - rise, seam = (SEAM - view.top) * view.s, c = ctx, S = view.s, now = calm ? 0 : t, me = spot(), goal = target();
    const ox = -view.cam * S + (g.shake ? Math.sin(t * 70) * 6 * g.shake * S : 0), form = shape();
    // Landscape: far layers move less than near ones, which gives the depth.
    const aimAt = clamp((g.p.x / view.width - 0.5) * 2, -1, 1); drift += (aimAt - drift) * 0.04; if (calm) drift = 0;
    c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(scenery.far[0], 0, 0);
    for (let d = 1; d < 4; d++) c.drawImage(scenery.far[d], -view.w * 0.125 * (1 + drift * [0, 0.2, 0.5, 1][d]), 0);
    if (g.dark) { c.fillStyle = '#1a0c2ab8'; c.fillRect(0, 0, view.w, seam); }
    // Explored floors show their rooms. The others are filled with mist.
    for (let f = 0; f < form.floors; f++) {
      const y0 = floorY(f + 1), y1 = floorY(f), age = mode === 'menu' ? 9 : g.known[f], hole = age === undefined ? 0 : calm ? view.width * 2 : age * 1500, full = hole > view.width * 1.1;
      const slice = () => { const sy = Math.max(0, y0 * S), sh = (y1 - y0) * S; c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(layers[0], 0, sy, layers[0].width, sh, ox - 10 * S, sy - top * S, layers[0].width, sh); };
      if (full) { slice(); continue; }
      c.save(); c.setTransform(S, 0, 0, S, ox, -top * S); c.beginPath(); c.rect(0, y0, form.width, y1 - y0); c.clip();
      c.fillStyle = real.mist[f % 2] + 'd9'; c.fillRect(0, y0, form.width, y1 - y0);
      c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(scenery.mist, -view.w * (0.25 + 0.2 * Math.sin(now * 0.05 + f * 1.7)), (y0 - top + 8) * S, view.w * 1.5, (y1 - y0) * S);
      if (hole) { c.setTransform(S, 0, 0, S, ox, -top * S); c.beginPath(); c.ellipse(g.p.x, (y0 + y1) / 2, hole, Math.max(60, hole), 0, 0, 7); c.clip(); c.setTransform(1, 0, 0, 1, 0, 0); for (let d = 0; d < 4; d++) c.drawImage(scenery.far[d], d ? -view.w * 0.125 * (1 + drift * [0, 0.2, 0.5, 1][d]) : 0, 0); slice(); }
      c.restore();
    }
    c.setTransform(S, 0, 0, S, ox, -top * S); Art.frame(c, real, form);
    // The mirror is still water: it reflects only the floor the player is on.
    const flip = (SEAM + 10 + me.y - view.top) * S, clip = () => { c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.beginPath(); c.rect(0, seam, view.w, view.h); c.clip(); };
    clip(); c.fillStyle = Art.fade(c, 0, seam, 0, view.h, DREAM.sky[0][1], DREAM.sky[1][1]); c.fillRect(0, seam, view.w, view.h);
    c.setTransform(1, 0, 0, -1, 0, flip); c.drawImage(layers[1], ox - 10 * S, 0); c.setTransform(S, 0, 0, -S, ox, flip); Art.frame(c, DREAM, form); c.restore();
    const visible = f => mode === 'menu' || g.known[f] !== undefined;

    // --- real half, kept above the water
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.beginPath(); c.rect(0, 0, view.w, seam); c.clip();
    c.setTransform(S, 0, 0, S, ox, -top * S);
    if (g.dark) {
      const y0 = floorY(1) + 4, y1 = floorY(0); c.fillStyle = '#12061d'; c.globalAlpha = 0.8; c.beginPath(); c.rect(2, y0, W - 4, y1 - y0);
      if (!g.p.hidden) c.roundRect(me.x - 75, y0, 150, y1 - y0, 40);
      c.fill('evenodd'); c.globalAlpha = 1;
    }
    if (g.card) { const y = floorY(0); c.strokeStyle = '#ffe14a'; c.lineWidth = 6; Art.rect(c, 6, y - 76, 44, 76, 4); c.stroke(); }
    // The AI's guess is shown here too, next to the player, where people look.
    if (!g.p.climb && mode !== 'menu') for (const h of g.ghosts) if (!h.sealed) {
      const y = floorY(g.p.floor), to = g.options[h.i].x, pulse = calm ? 0.8 : 0.6 + 0.3 * Math.sin(t * 6);
      c.globalAlpha = pulse; c.strokeStyle = '#ff6a72'; c.lineWidth = 5; Art.rect(c, to - 33, y - 75, 66, 75, 4); c.stroke();
      c.globalAlpha = 0.9; c.lineWidth = 4; c.setLineDash([10, 8]); c.lineDashOffset = -now * 30 * Math.sign(to - h.x); Art.line(c, h.x, y - 5, to, y - 5); c.setLineDash([]);
      c.save(); c.translate(h.x, y); c.globalAlpha = 0.7;
      Art.ghost(c, g.look, { t, moving: !calm && mode === 'play' && !g.hold, dir: Math.sign(to - h.x) || 1 }); c.restore();
    }
    c.globalAlpha = 1;
    for (const s of g.world.stations) if (!s.room && inSlice(s) && visible(s.floor)) Art.station(c, s, real, g.words ? !s.done : s === goal, now);
    // The door to where you have to go, in yellow.
    if (mode !== 'menu') for (const q of g.world.rooms) if (visible(q.floor) && wantedRoom(q)) { const y = floorY(q.floor); c.strokeStyle = '#ffe14a'; c.lineWidth = 5; Art.rect(c, q.x - 37, y - 91, 74, 91, 3); c.stroke(); }
    for (const h of g.ghosts) if (h.sealed) {
      const x = g.options[h.i].x, y = floorY(g.p.floor); c.fillStyle = '#ff6a72'; Art.rect(c, x - 30, y - 72, 60, 72, 3); c.globalAlpha = 0.45; c.fill(); c.globalAlpha = 1;
      c.strokeStyle = '#ff6a72'; c.lineWidth = 5; Art.line(c, x - 28, y - 68, x + 28, y - 4); Art.line(c, x + 28, y - 68, x - 28, y - 4);
    }
    // Level 1 marks the doors that work.
    if (g.level && g.level.id === 1 && mode !== 'menu') g.options.forEach((o, i) => { if (g.ghosts[0].i === i) return; const y = floorY(0); c.strokeStyle = '#ffe14a'; c.lineWidth = 6; Art.rect(c, o.x - 34, y - 76, 68, 76, 4); c.stroke(); });
    if (g.level && g.level.rounds) { const x = g.options[g.real].x, y = floorY(0); c.strokeStyle = '#ffe14a'; c.lineWidth = 6; Art.rect(c, x - 34, y - 76, 68, 76, 4); c.stroke(); }
    const range = 150 * (g.role.sight || 1);
    const showDrone = d => {
      if (!knocked(d) && !d.dead) { const y = floorY(d.floor); c.fillStyle = Art.fade(c, d.x, 0, d.x + range * d.dir, 0, d.see > 0 ? '#ff3344' : '#fff1b0', d.see > 0 ? '#ff334433' : '#fff1b022'); c.globalAlpha = 0.6 + d.see * 0.3; c.beginPath(); c.moveTo(d.x + 12 * d.dir, y - 40); c.lineTo(d.x + range * d.dir, y - 74); c.lineTo(d.x + range * d.dir, y); c.closePath(); c.fill(); c.globalAlpha = 1; }
      Art.drone(c, d, now, knocked(d));
      if (d.see > 0) { c.fillStyle = '#24122f'; c.fillRect(d.x - 20, floorY(d.floor) - 74, 40, 6); c.fillStyle = '#ff3344'; c.fillRect(d.x - 20, floorY(d.floor) - 74, 40 * d.see, 6); }
    };
    for (const d of g.drones) if (visible(d.floor) && !d.room) showDrone(d);
    // In level 5 the player and the cleaner wear each other's jackets.
    const mine = g.disguise ? '#8fa3c8' : g.level?.coat || pick.coat, friend = LOOKS.find(l => l.id === (g.look.id === 'ben' ? 'kai' : 'ben'));
    if (g.npc) { c.save(); c.translate(g.npc.x, floorY(0)); Art.person(c, friend, g.disguise ? pick.coat : '#8fa3c8', { t, moving: !!g.disguise && g.npc.wait <= 0 && !calm && mode === 'play', dir: g.npc.dir }); c.restore();
      if (g.doubt) { c.fillStyle = '#24122f'; c.fillRect(me.x - 30, me.y - 72, 60, 8); c.fillStyle = '#ff3344'; c.fillRect(me.x - 30, me.y - 72, 60 * g.doubt, 8); } }
    const rules = mode !== 'menu' && g.level && g.level.rules, notes = [], ruleArt = () => {
      if (!rules) return; c.save(); rules.draw?.(c, g, {
        y: floorY(0), t: now, floorY, dot: Art.dot, rect: Art.rect, later: (...a) => notes.push(a),
        figure(x, coat, alpha, dir = 1, moving = false) { c.save(); c.translate(x, floorY(0)); c.globalAlpha = alpha; Art.ghost(c, g.look, { t, moving: moving && !calm && mode === 'play', dir }); c.restore(); },
        me(x, dir, moving) { c.save(); c.translate(x, floorY(0)); Art.person(c, g.look, mine, { t, moving: moving && !calm, dir }); c.restore(); },
        friend(x) { c.save(); c.translate(x, floorY(0)); Art.person(c, friend, '#8fa3c8', { t, moving: false, dir: 1 }); c.restore(); }
      }); c.restore(); if (g.room) notes.length = 0;
    };
    // The room covers its floor from wall to wall. Outside, everything carries on.
    const showRoom = (r, p, dream) => { const s = r.station, on = s ? !s.done && (g.words || s === goal) : r.find && !r.used; Rooms.draw(c, r, inRoom(r), floorY(r.floor), p, { t: now, active: on, dream, station: x => Art.station(c, { ...s, x }, { ...p, solid: '#120c1c' }, on, now) }); };
    if (g.room && !g.level?.up) ruleArt();
    if (g.room) { showRoom(g.room, real); if (g.raid.d) showDrone(g.raid.d); }
    // A door on its way open, with a view of what is behind it.
    const way = g.p.climb && g.p.climb.e.door && g.p.climb;
    if (way) {
      const e = way.e, r = e.room, y = me.y, swing = Math.min(1, way.t / way.len / 0.75); c.save(); c.beginPath(); c.rect(e.x - 28, y - 82, 56, 82); c.clip();
      if (r && !e.out) { c.translate(e.x, y); c.scale(0.7, 0.7); c.translate(-e.x, -y); showRoom(r, real); }
      else { c.fillStyle = Art.fade(c, 0, y - 82, 0, y, ...(r ? real.wall : g.z ? ['#ffe9c4', '#d9a066'] : ['#bff4ff', '#4f9fd0'])); c.fillRect(e.x - 28, y - 82, 56, 82); }
      c.restore(); Rooms.leaf(c, e.x, y, 1, ease(swing) * 1.36, Rooms.colors(r));
    }
    if (g.wave) { c.strokeStyle = '#fff'; c.lineWidth = 5; c.globalAlpha = 1 - g.wave.t / 0.6; c.beginPath(); c.ellipse(g.wave.x, g.wave.y, 40 + g.wave.t * (g.wave.size || 1500), 34, 0, 0, 7); c.stroke(); c.globalAlpha = 1; }
    if (!g.p.hidden) {
      // Seen through a door, the next place starts out smaller. The player does not: see through().
      const big = g.zoom ? 1 / farther(g.zoom) : 1;
      c.save(); c.translate(me.x, me.y); c.scale(big, big); c.globalAlpha = way ? 1 : g.p.climb ? 0.5 : g.p.safe && !g.zoom && !g.boss?.dying && !g.level?.hush && !calm && Math.sin(t * 20) > 0 ? 0.65 : 1;
      Art.person(c, g.look, mine, { t, moving: (g.p.moving || !!way || !!g.zoom) && !calm, dir: g.p.dir }); c.restore();
    } else { c.fillStyle = '#fff'; Art.dot(c, me.x - 4, me.y - 44, 2.5); Art.dot(c, me.x + 5, me.y - 44, 2.5); }
    if (rules && !g.room && !g.p.climb) for (const i of rules.marks?.(g) || []) { const y = floorY(g.p.floor); c.strokeStyle = '#ffe14a'; c.lineWidth = 6; Art.rect(c, g.options[i].x - 34, y - 76, 68, 76, 4); c.stroke(); }
    if (!g.room || g.level?.up) ruleArt();
    if (g.burst) {
      const b = g.burst, k = b.t / 0.7; c.globalAlpha = 1 - k; c.strokeStyle = c.fillStyle = '#ffe14a'; c.lineWidth = 7 * (1 - k); c.beginPath(); c.arc(b.x, b.y, 20 + 170 * Math.sqrt(k), 0, 7); c.stroke();
      for (const q of b.bits) Art.dot(c, b.x + Math.cos(q.a) * q.v * Math.sqrt(k), b.y + Math.sin(q.a) * q.v * Math.sqrt(k) + 60 * k * k, q.r * (1 - k * 0.6)); c.globalAlpha = 1;
    }
    if (g.work) { c.fillStyle = '#24122f'; c.fillRect(me.x - 30, me.y - 72, 60, 8); c.fillStyle = '#ffe14a'; c.fillRect(me.x - 30, me.y - 72, 60 * Math.min(1, g.work), 8); }

    c.restore();

    // --- the AI's half
    clip(); c.setTransform(S, 0, 0, -S, ox, flip);
    for (const s of g.world.stations) if (!s.room && inSlice(s)) Art.station(c, s, DREAM, g.words ? !s.done : s === goal, now);
    const y = floorY(g.p.floor);
    if (g.level && g.level.id === 1 && mode !== 'menu') {
      // A door with nothing above it. Faint until someone knocks.
      const k = g.knock || 0; c.globalAlpha = 0.13 + 0.07 * Math.sin(now * 1.7) + 0.8 * k; c.strokeStyle = '#ffd0cc'; c.lineWidth = 3; Art.rect(c, DOOR - 17, y - 62, 34, 62, [17, 17, 0, 0]); c.stroke();
      c.fillStyle = '#ffd0cc'; Art.dot(c, DOOR + 9, y - 28, 2.5); c.globalAlpha = 0.6 * k; Art.rect(c, DOOR - 17, y - 62, 34, 62, [17, 17, 0, 0]); c.fill(); c.globalAlpha = 1;
    }
    if (g.disguise) { c.save(); c.translate(g.npc.x, floorY(0)); Art.ghost(c, g.look, { t, moving: g.npc.wait <= 0 && !calm && mode === 'play', dir: g.npc.dir }); c.restore(); }
    if (g.room) showRoom(g.room, DREAM, true);
    if (!g.p.climb && !g.room) for (const h of g.ghosts) {
      const to = g.options[h.i].x, conf = g.probs[h.i];
      c.strokeStyle = '#ff6a72'; c.lineWidth = 4; c.setLineDash([10, 8]); c.lineDashOffset = -now * 30 * Math.sign(to - h.x); Art.line(c, h.from ?? g.from, y - 6, to, y - 6); c.setLineDash([]);
      c.save(); c.translate(h.x, y); c.globalAlpha = clamp(0.5 + conf, 0.5, 1);
      Art.ghost(c, g.look, { t, moving: !h.sealed && !calm && mode === 'play', dir: Math.sign(to - h.x) || 1 }); c.restore();
    }

    c.restore();
    // A bluff sends out a pale copy of the player: this is what the AI falls for.
    if (g.decoy) { const q = g.decoy, k = q.t / 1.2; for (let i = 0; i < 3; i++) { c.setTransform(S, 0, 0, S, ox, -top * S); c.translate(q.x + q.dir * (calm ? 60 : 330 * k - i * 26), q.y); c.globalAlpha = (1 - k) * [0.85, 0.4, 0.2][i]; Art.person(c, g.look, '#ffffff', { t, moving: !calm, dir: q.dir }); } c.globalAlpha = 1; }
    clip(); const sh = view.h - seam;
    // Fooled: the AI's picture tears into strips.
    if (g.burst) { const k = 1 - g.burst.t / 0.7; for (let i = 0; i < 7; i++) { const y = seam + sh * i / 7, off = Math.sin(i * 9.7 + Math.floor(g.burst.t * 24) * 3.1) * 70 * k * view.d; c.drawImage(canvas, 0, y, view.w, sh / 7, off, y, view.w, sh / 7); } c.fillStyle = '#ffd0cc'; c.globalAlpha = 0.35 * k * k; c.fillRect(0, seam, view.w, sh); c.globalAlpha = 1; }
    for (let i = 0; i < 16; i++) { const y = seam + sh * (0.06 + i / 17), w = view.w * (0.05 + ((i * 0.37) % 1) * 0.12), x = view.w * ((i * 0.618 + now * 0.004 * (i % 2 ? 1 : -1)) % 1 + 1) % view.w; c.fillStyle = '#ffd9c8'; c.globalAlpha = 0.1 + 0.1 * Math.sin(now * 1.3 + i * 2); c.fillRect(x - w / 2, y, w, 1.5 * view.d); }
    c.globalAlpha = 1; c.drawImage(scenery.reeds, -view.w * 0.25 * (1 + drift), view.h - scenery.reeds.height); c.restore();

    // --- text, upright in both halves
    c.setTransform(S, 0, 0, S, ox, -top * S);
    const mapStrip = maps().strip, mapEnd = mapStrip ? mapStrip.y + mapStrip.h : 0, holdY = Math.max(mapEnd + 20 * view.d, (lowScreen() ? 46 : 70) * view.d); // labels keep clear of the map
    const low = lowScreen() && mode !== 'menu', secret = g.level && (g.level.choices || g.level.secret), blind = g.level && g.level.ghost === 'none' && !secret;
    if ((!g.p.climb || secret) && !g.disguise && !blind) g.options.forEach((o, i) => { const top = secret ? g.p.climb && g.probs[i] === g.sure : g.dark ? g.probs[i] === g.sure : g.ghosts.some(h => h.i === i); label(secret && !g.p.climb ? '?' : Math.round(g.probs[i] * 100) + '%', o.x, SEAM + 84 - rise, top ? '#2a0410' : '#ffd5d7', 15, top ? '#ff6a72' : '#54162f'); });
    const left = view.cam + side, right = view.cam + span;
    if (mode !== 'menu') {
      const fy = floorY(g.p.floor), coral = '#ff6a72', dark = '#2a0410', edge = 78 / S * view.d;
      if (!g.p.climb && !g.hold && !g.room) for (const h of g.ghosts) {
        if (g.teach) { label('The AI’s guess about you', h.x, fy - 118, dark, 14, coral); continue; }
        const x = g.options[h.i].x, note = rules && rules.note ? rules.note(g, h) : h.sealed ? (g.level && g.level.id === 1 ? 'Locked' : 'Sealed') : g.dark ? Math.round(g.probs[h.i] * 100) + '%' : g.bluffed ? 'Fooled! It went here' : `It expects you here: ${Math.round(g.probs[h.i] * 100)}%`;
        if (x < left || x > right) { if (!g.dark) label(x < left ? '◀ Its guess' : 'Its guess ▶', x < left ? left + edge : right - edge, fy - 118, dark, 14, coral); }
        else label(note, g.dark ? x : clamp(x, left + 90 / S * view.d, right - 90 / S * view.d), fy - 118, dark, 14, coral);
      }
      if (g.hold && g.level.id === 1) {
        const h = g.ghosts[0], ex = g.options[h.i].x, tall = Math.max(34, 25 * view.d / S);
        const call = (text, x, row, ink, bg) => { const by = fy - 82 - row * tall; c.strokeStyle = bg; c.lineWidth = 3; Art.line(c, x, by, x, fy - 58); const half = text.length * 3.7 * view.d / S; label(text, clamp(x, left + half, Math.max(left + half, right - half)), by, ink, 15, bg); };
        call('It will lock this door', ex, 2, dark, coral); call('The AI’s guess about you', h.x, 1, dark, coral); call('You', me.x, 0, '#1a1500', '#ffe14a');
      }
      if (g.hold) label(matchMedia('(pointer:coarse)').matches ? 'Press ◀ or ▶ to begin' : 'Press an arrow key to begin', (left + right) / 2, top + holdY / S, '#1a1500', low ? 14 : 18, '#ffe14a');
      label('AI’s guess', right - 46 / S * view.d, SEAM + 113 - rise, '#ffd5d7', 13, '#2c0b1f'); { const { strip } = maps(), under = strip && strip.x < 150 * view.d ? strip.h + 8 * view.d : 0; if (!low) label('The real building', left + 74 / S * view.d, top + (14 * view.d + under) / S, '#fff', 13, real.ui[1]); }
      if (g.npc && !(g.npc.x < left || g.npc.x > right)) label(g.disguise ? 'It thinks this is you' : 'Cleaner', g.npc.x, floorY(0) - (g.disguise ? 118 : 84), g.disguise ? dark : '#1a1500', 14, g.disguise ? coral : '#ffe14a');
      if (g.level && g.level.id === 1 && !g.p.climb) g.options.forEach((o, i) => { if (g.ghosts[0].i !== i && Math.abs(o.x - g.p.x) > 30 && o.x > left && o.x < right) label('Open', o.x, floorY(0) - 92, '#1a1500', 15, '#ffe14a'); });
      if (g.score) for (let i = 0; i < g.level.choices; i++) { const u = view.d / S, r = 10 * u, gap = 28 * u, x = (left + right) / 2 + (i - (g.level.choices - 1) / 2) * gap; c.beginPath(); c.arc(x, top + Math.max(112 * u, (mapEnd + 54 * view.d) / S), r, 0, 7); c.fillStyle = i >= g.score.length ? '#4a2856' : g.score[i] ? coral : '#ffe14a'; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 3; c.stroke(); }
      // Dark floors: say which one holds the target, but not where on it.
      if (!g.level || g.level.floors) for (let f = 1; f < (g.level ? g.level.floors : FLOORS); f++) if (g.known[f] === undefined && !(g.hold && Math.abs((floorY(f) - 64 - top) * S - holdY) < 34 * view.d) && !(mapEnd && (floorY(f) - 64 - top) * S < mapEnd + 10 * view.d)) {
        const here = (g.words ? g.world.stations.some(s => inSlice(s) && s.id === 'screen' && s.floor === f && !s.done) : goal && inSlice(goal) && goal.floor === f) && !(g.npc && !g.disguise); label(here ? `Floor ${f}: ${(g.words ? 'Screen' : goal.name).toLowerCase()} is here` : `Floor ${f}`, (left + right) / 2, floorY(f) - 64, here ? '#1a1500' : '#fff', 15, here ? '#ffe14a' : undefined);
      }
      for (const [text, x, y] of notes) label(text, x, y, '#1a1500', 20, '#ffe14a');
      // Signs: every door says where it leads, and in a room everything says what it is for.
      const by = !g.zoom && !g.p.climb && context(), clear = by ? 46 + 95 / S * view.d : 46, sign = (text, x, y, on) => { if (Math.abs(x - g.p.x) > (Math.abs(y - me.y + 88) < 34 ? clear : 46) && x > left + 20 && x < right - 20) label(text, x, y, on ? '#1a1500' : '#fff', 12.5, on ? '#ffe14a' : '#1c1228'); };
      if (!g.p.climb && !g.zoom && !g.level?.hush) {
        if (g.room) { const r = g.room, q = inRoom(), s = r.station, on = s ? !s.done && (g.words || s === goal) : r.find && !r.used; sign('Way out', r.x, fy - 86); for (const l of q.lockers) sign('Hide', l.x, fy - 84); if (on) sign(s ? s.verb : { aid: '+1 life', servers: 'AI −5%', supply: '+1 bluff', notes: 'Its next guess' }[r.kind], q.main, fy - 84, true); }
        else for (const q of g.world.rooms) if (q.floor === g.p.floor) sign(q.name, q.x, fy - Math.min(97, 118 - 1.6 * Math.max(14, 12.5 * view.d / S)), wantedRoom(q));
      }
      const c1 = !g.p.climb && !g.zoom && !g.hold && context(); let hint = '';
      if (g.p.hidden) hint = 'E: step out';
      else if (!g.hold && prey()) hint = 'E: destroy drone';
      else if (c1) hint = c1.kind === 'station' ? (c1.s.id === 'core' ? 'Hold E: open the core' : 'Hold E: ' + c1.s.verb.toLowerCase())
        : c1.kind === 'room' ? `Press ▲ to go in: ${c1.r.name.toLowerCase()}` : c1.kind === 'out' ? 'Press ▲ for the corridor' : c1.kind === 'find' ? 'E: ' + Rooms.FINDS[c1.r.kind]
        : c1.kind === 'rule' ? 'E: ' + c1.hint : c1.kind === 'locker' ? 'E: hide' : c1.kind === 'screen' ? 'E: read the screen' : c1.kind === 'console' ? 'E: type the prompt' : c1.kind === 'swap' ? 'E: swap jackets' : c1.shut ? c1.shut : c1.o && c1.o.type === 'door' ? (c1.sealed ? 'Sealed. Hold ' : 'Press ') + (g.z ? '▼ for the front corridor' : '▲ for the back corridor') : (c1.sealed ? 'Sealed. Hold ' : 'Press ') + (c1.o.dir > 0 ? '▲ ' : '▼ ') + (c1.sealed ? 'to break it' : 'for the ' + NAMES[c1.o.type].toLowerCase());
      const tip = step(); if (tip && !g.p.hidden && (!hint || tip.n === 2 || (c1 && c1.kind === 'locker' && !prey()))) hint = tip.text;
      if (hint && !g.level?.hush) { if (matchMedia('(pointer:coarse)').matches) hint = hint.replace('E:', 'Act:'); const half = Math.max(80, hint.length * 4 * view.d / S); label(hint, clamp(me.x, left + half, right - half), Math.max(16, me.y - 88), '#1a1500', 15, '#ffe14a'); }
      const aim = g.card ? { floor: 0, x: 28, name: 'Way out' } : g.npc && !g.disguise ? { floor: 0, x: g.npc.x, name: 'Cleaner' } : goal && !inSlice(goal) ? (way => way && { floor: g.p.floor, x: way.x, name: g.z ? 'To the front' : 'To the back' })(g.world.passages.filter(d => d.floor === g.p.floor).sort((a, b) => Math.abs(a.x - g.p.x) - Math.abs(b.x - g.p.x))[0]) : goal || (g.level && g.level.id === 1 && g.options.every((o, i) => i === g.ghosts[0].i || o.x > right) && { floor: 0, x: 600, name: 'Open door' }) || (g.level && g.level.rounds && { floor: 0, x: g.options[g.real].x, name: 'Yellow door' }) || (rules && !g.p.climb && rules.marks?.(g).length && { floor: 0, x: g.options[rules.marks(g)[0]].x, name: 'Yellow door' });
      if (aim && !g.room && g.known[aim.floor] !== undefined && (aim.x < left || aim.x > right)) label(aim.x < left ? '◀ ' + aim.name : aim.name + ' ▶', aim.x < left ? left + 60 / S * view.d : right - 60 / S * view.d, floorY(aim.floor) - 40, '#1a1500', 14, '#ffe14a');
    }
    c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#ffe3cf'; c.fillRect(0, seam - view.d, view.w, 2 * view.d);
    if (g.z && mode !== 'menu') { // pillars of the front wall pass close to the camera
      c.fillStyle = '#05020a'; c.globalAlpha = 0.5; for (let x = -200; x < view.width * 1.5 + 400; x += 420) { const at = (x - view.cam * 1.5 + 200) * S; if (at > -60 * S && at < view.w) { c.fillRect(at, (floorY(g.p.floor + 1) - top) * S, 26 * S, (World.FLOOR_H + 6) * S); } } c.globalAlpha = 1;
    }
    if (g.zoom) through(c, (g.zoom.x - view.cam) * S, (me.y - top) * S);
    if (mode !== 'menu') drawMaps(c);
    if (g.old) { const left = 1 - (t - g.old.from) / 1.5; if (left > 0) { c.globalAlpha = left; c.drawImage(g.old, 0, 0); c.globalAlpha = 1; } else g.old = null; }
  }

  // ---------- going through a door ----------
  // The door has swung open (see draw). Now the view follows the player through it: the wall and the
  // open door rush past, until the next room fills the row. The other floors stay where they are.
  const THROUGH = 0.95, ease = k => k * k * (3 - 2 * k);
  const farther = q => 0.7 + 0.3 * ease(Math.min(1, q.t / THROUGH));
  let next = null;
  function through(c, x, y) {
    const q = g.zoom, S = view.s, w = view.w, h = view.h, go = ease(Math.min(1, q.t / THROUGH)), big = 64 ** (go * go), far = farther(q), y0 = y - 98 * S, mid = y - 41 * S, s = S * big, base = mid + 41 * s;
    next ||= document.createElement('canvas'); if (next.width !== w || next.height !== h) { next.width = w; next.height = h; }
    next.getContext('2d').drawImage(canvas, 0, 0);
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
    if (q.all) { c.globalAlpha = 1 - go; c.drawImage(q.from, 0, 0); c.globalAlpha = 1; } // the other corridor has other floors above and below
    const x0 = Math.max(0, -view.cam * S), x1 = Math.min(w, (view.width - view.cam) * S); // no wider than the building
    c.beginPath(); c.rect(x0, y0, x1 - x0, y - y0); c.clip(); c.fillStyle = '#0a0612'; c.fillRect(0, y0, w, y - y0);
    c.drawImage(next, x - x * far, y - y * far, w * far, h * far);
    c.save(); c.beginPath(); c.rect(0, 0, w, h); c.rect(x - 28 * s, base - 82 * s, 56 * s, 82 * s); c.clip('evenodd');
    if (big < 50) { c.translate(x, mid); c.scale(big, big); c.drawImage(q.from, -x, -mid); }
    c.restore(); Rooms.leaf(c, x, base, s, 1.36, q.leaf); c.restore();
  }

  // ---------- maps ----------
  // At the top: a plan of the floor you are on, seen from above, and a small building with every floor.
  // Tapping them, or pressing M, opens the full floor plan (see plan.js).
  function maps() {
    const l = g.level, floors = l ? l.floors || 1 : FLOORS, u = view.d, low = lowScreen(), deep = !!g.slices, gap = 8 * u, y0 = low ? 31 * u : gap; // held sideways, the goal is written along the top
    if (mode === 'menu' || l && l.hush) return {};
    const cell = (deep ? 31 : 40) * u, tower = floors > 1 && { w: 15 * u + cell * (deep ? 2 : 1) + 10 * u, cell, row: (low ? 10 : 13) * u, floors };
    if (tower) { tower.x = view.w - tower.w - gap; tower.y = y0; tower.h = tower.row * floors + (deep ? 24 : 12) * u; }
    const strip = !(low && l && l.sky) && (floors > 1 || l && l.id > 3 && !l.sky || view.w / view.s < view.width) && { room: (low ? 13 : 18) * u, hall: (low ? 10 : 13) * u };
    if (strip) { const end = tower ? tower.x - 6 * u : view.w - gap; strip.w = Math.min((low ? 300 : 350) * u, end - gap); strip.x = end - strip.w; strip.y = y0; strip.h = (strip.room + strip.hall) * (deep ? 2 : 1) + 27 * u; }
    return { tower, strip, deep, floors, u };
  }
  const write = (c, text, x, y, size, color, align = 'left') => { c.font = `600 ${size}px Barlow, sans-serif`; c.textAlign = align; c.textBaseline = 'middle'; c.fillStyle = color; c.fillText(text, x, y); };
  const sheetOf = (c, m, u) => { c.fillStyle = '#0b0614'; c.globalAlpha = 0.88; Art.rect(c, m.x, m.y, m.w, m.h, 6 * u); c.fill(); c.globalAlpha = 1; };
  const sliceAt = z => g.slices ? g.slices[z] : g;
  const seenAt = (f, z) => (z === g.z ? g.known : sliceAt(z).known)[f] !== undefined;
  // Is this where the player has to go? Yellow on every map.
  const wantedRoom = r => !!r.station && !r.station.done && (g.words || r.station === target());
  const wanted = (q, f, z) => q.floor === f && (q.z || 0) === z && !q.done && (g.words ? q.id === 'screen' || g.step === 3 : q === target());

  function drawMaps(c) {
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
    if (mode === 'map') floorPlan(c);
    else {
      const { tower, strip, deep, u } = maps(), f = g.p.floor; if (tower) buildingMap(c, tower, deep, u);
      if (strip) {
        sheetOf(c, strip, u); const side = (deep ? 36 : 8) * u, y = strip.y + 19 * u, one = strip.room + strip.hall;
        write(c, `Floor ${f}`, strip.x + 8 * u, strip.y + 10.5 * u, 11.5 * u, '#fff');
        write(c, 'Floor plan', strip.x + strip.w - 21 * u, strip.y + 10.5 * u, 10.5 * u, '#a99bc4', 'right');
        const ex = strip.x + strip.w - 12.5 * u, ey = strip.y + 10.5 * u, q = 4 * u; c.strokeStyle = '#a99bc4'; c.lineWidth = 1.5 * u; c.beginPath(); c.moveTo(ex, ey - q); c.lineTo(ex + q, ey - q); c.lineTo(ex + q, ey); c.moveTo(ex, ey + q); c.lineTo(ex - q, ey + q); c.lineTo(ex - q, ey); c.stroke();
        if (deep) for (const z of [0, 1]) write(c, z ? 'Back' : 'Front', strip.x + 8 * u, y + (z ? 0 : one) + strip.room + strip.hall / 2, 10.5 * u, z === g.z ? '#fff' : '#a99bc4');
        plan(c, f, strip.x + side, y, strip.w - side - 8 * u, strip.room, strip.hall, u);
      }
    }
    c.restore();
  }

  // The building from the side: one row for each floor. Orange is you, yellow is where you need to go.
  function buildingMap(c, m, deep, u) {
    sheetOf(c, m, u); const x0 = m.x + 17 * u, y0 = m.y + (deep ? 18 : 6) * u;
    if (deep) ['Front', 'Back'].forEach((t, z) => write(c, t, x0 + m.cell * (z + 0.5), m.y + 10 * u, 10.5 * u, z === g.z ? '#fff' : '#a99bc4', 'center'));
    for (let f = 0; f < m.floors; f++) {
      const y = y0 + (m.floors - 1 - f) * m.row, mine = f === g.p.floor; write(c, f, m.x + 9 * u, y + m.row / 2, 11 * u, mine ? '#ffb340' : '#b9acd2', 'center');
      for (const z of deep ? [0, 1] : [0]) {
        const here = mine && z === g.z, x = x0 + z * m.cell, go = g.level && g.level.up ? f === m.floors - 1 : g.world.stations.some(q => wanted(q, f, z));
        c.fillStyle = here ? '#ff9d00' : seenAt(f, z) ? '#6a58a0' : '#2c2244'; Art.rect(c, x + u, y + u, m.cell - 2 * u, m.row - 2 * u, 2 * u); c.fill();
        if (go) { c.strokeStyle = '#ffe14a'; c.lineWidth = 2 * u; Art.rect(c, x + 1.5 * u, y + 1.5 * u, m.cell - 3 * u, m.row - 3 * u, 2 * u); c.stroke(); }
        if (here) write(c, 'You', x + m.cell / 2, y + m.row / 2 + 0.5 * u, Math.min(10.5 * u, m.row - 1 * u), '#1a1000', 'center');
      }
    }
  }

  // One floor seen from above. A corridor runs from wall to wall with its rooms along the far side,
  // so what you see behind you in the game is above you on the plan. The back corridor lies above the front one.
  function plan(c, f, X, Y, w, room, hall, u) {
    const deep = !!g.slices, long = view.width, px = x => X + w * x / long, one = room + hall, mine = f === g.p.floor;
    const rowY = z => Y + (deep && !z ? one : 0), hallY = z => rowY(z) + room + hall / 2, thin = Math.max(1, 1.1 * u);
    for (const z of deep ? [1, 0] : [0]) {
      const y = rowY(z), here = mine && z === g.z, slice = sliceAt(z), known = seenAt(f, z);
      c.fillStyle = here ? '#7b67bd' : known ? '#4c3f7d' : '#1d162e'; c.fillRect(X, y + room, w, hall);
      c.fillStyle = known ? '#2a2046' : '#161023'; c.fillRect(X, y, w, room);
      if (here && mode !== 'map') { const a = clamp(view.cam, 0, long), b = clamp(view.cam + view.w / view.s, 0, long); if (b - a < long - 20) { c.fillStyle = '#ffffff30'; c.fillRect(px(a), y + room, px(b) - px(a), hall); } }
      if (known) for (const at of World.slotsFor(Math.max(W, long))) {
        if (at > long) continue;
        const l = at === 150 ? X : px(at - 75), r = at + 75 >= long - 80 ? X + w : px(at + 75), cw = r - l, x = px(at), my = y + room / 2;
        const exit = slice.world.exits.find(e => e.x === at && (e.low === f || e.low === f - 1)), pass = !z && (g.world.passages || []).find(d => d.x === at && d.floor === f);
        const spot = g.world.stations.find(q => q.x === at && q.floor === f && (q.z || 0) === z), locker = slice.world.lockers.some(k => k.x === at && k.floor === f), i = here && !g.p.climb ? g.exits.indexOf(exit) : -1;
        const go = spot && wanted(spot, f, z) || i >= 0 && (g.level && g.level.rounds && i === g.real || (g.level?.rules?.marks?.(g) || []).includes(i));
        const paint = (color, inset = 0) => { c.fillStyle = color; c.fillRect(l + inset, y + inset, cw - 2 * inset, room - 2 * inset); };
        if (pass) { paint('#211938'); c.fillStyle = '#5fd4ff'; c.fillRect(x - cw * 0.2, y - (deep ? thin : 0), cw * 0.4, room + thin * 2); }
        else if (go && !exit) { paint('#ffe14a'); c.fillStyle = '#6b5200'; c.fillRect(x - cw * 0.24, my - room * 0.2, cw * 0.48, room * 0.3); }
        else if (exit) {
          paint(go ? '#ffe14a' : here ? '#efe6ff' : '#9d90c4'); const up = exit.low === f, ink = '#2a2046', tight = cw < 21 * u, sx = l + cw * 0.12, sw = cw * 0.36; c.strokeStyle = c.fillStyle = ink; c.lineWidth = thin;
          c.beginPath(); // stairs are steps, a lift is a crossed box, a vent is a grille
          if (tight); // no room for a symbol: the arrow says enough
          else if (exit.type === 'stairs') for (let k = 0; k < 5; k++) { c.moveTo(sx + sw * k / 4, y + room * 0.18); c.lineTo(sx + sw * k / 4, y + room * 0.82); }
          else if (exit.type === 'lift') { c.rect(sx, y + room * 0.2, sw, room * 0.6); c.moveTo(sx, y + room * 0.2); c.lineTo(sx + sw, y + room * 0.8); c.moveTo(sx + sw, y + room * 0.2); c.lineTo(sx, y + room * 0.8); }
          else for (let k = 0; k < 4; k++) { c.moveTo(sx, y + room * (0.22 + k * 0.19)); c.lineTo(sx + sw, y + room * (0.22 + k * 0.19)); }
          c.stroke(); const ax = tight ? x : l + cw * 0.74, aw = cw * (tight ? 0.3 : 0.15), h = room * 0.27 * (up ? 1 : -1); c.beginPath(); c.moveTo(ax, my - h); c.lineTo(ax + aw, my + h); c.lineTo(ax - aw, my + h); c.fill();
        } else if (slice.world.rooms.some(r => r.x === at && r.floor === f)) { paint('#c9b8ef'); c.fillStyle = '#4c3f7d'; c.fillRect(x - cw * 0.17, y + room * 0.3, cw * 0.34, room * 0.7);
        } else if (locker) { paint('#2f5f58'); c.fillStyle = '#7fd0b8'; for (const k of [-1, 0, 1]) c.fillRect(x + k * cw * 0.2 - cw * 0.07, y + room * 0.18, cw * 0.14, room * 0.4); }
        else { // an office or a server room, only for show
          c.fillStyle = '#5d4e90'; const kind = (at / 150 * 7 + f * 3 + z * 5) % 3;
          if (!kind) for (const k of [-1, 0, 1]) c.fillRect(x + k * cw * 0.24 - cw * 0.05, y + room * 0.2, cw * 0.1, room * 0.55);
          else if (kind === 1) { c.fillRect(x - cw * 0.28, y + room * 0.22, cw * 0.56, room * 0.2); Art.dot(c, x, y + room * 0.62, room * 0.1); } else { Art.dot(c, x, my - room * 0.04, room * 0.24); }
        }
        c.strokeStyle = here ? '#e9e0ff' : '#8c7fb8'; c.lineWidth = thin; c.beginPath(); c.moveTo(l, y); c.lineTo(l, y + room); c.moveTo(r, y); c.lineTo(r, y + room); // walls, with a gap for the door
        if (!pass) { c.moveTo(l, y); c.lineTo(r, y); } const gap = cw * (pass ? 0.2 : 0.17); c.moveTo(l, y + room); c.lineTo(x - gap, y + room); c.moveTo(x + gap, y + room); c.lineTo(r, y + room); c.stroke();
      } else if (room > 9 * u) write(c, 'Not explored yet', X + w / 2, y + one / 2, Math.min(11 * u, one * 0.5), '#8c7fb8', 'center');
      c.strokeStyle = known ? '#c9bde8' : '#4a3d6b'; c.lineWidth = thin * 1.3; c.strokeRect(X, y, w, one);
    }
    if (deep) for (const d of g.world.passages) if (d.floor === f && seenAt(f, 0)) { c.fillStyle = '#5fd4ff'; const cw = w * 150 / long; c.fillRect(px(d.x) - cw * 0.2, rowY(0) - 2 * u, cw * 0.4, 5 * u); }
    if (!mine) return;
    if (!g.p.climb) for (const k of g.ghosts) { c.fillStyle = '#ff3d52'; Art.dot(c, px(k.x), hallY(g.z), hall * 0.34); }
    const k = g.p.climb && g.p.climb.e.door ? g.p.climb.t / g.p.climb.len : 0, y = g.room ? rowY(g.z) + room / 2 : hallY(g.z) + (g.p.climb?.e.room ? 0 : (hallY(1 - g.z) - hallY(g.z)) * k), x = px(g.room ? g.room.x : g.p.x), dir = g.p.dir, r = Math.max(hall * 0.5, 5.4 * u);
    c.fillStyle = '#fff'; Art.dot(c, x, y, r); c.fillStyle = '#ff9d00'; Art.dot(c, x, y, r * 0.74); c.fillStyle = '#1a1000'; c.beginPath(); c.moveTo(x + r * 0.5 * dir, y); c.lineTo(x - r * 0.28 * dir, y - r * 0.44); c.lineTo(x - r * 0.28 * dir, y + r * 0.44); c.fill();
  }

  // The full plan of one floor. Buttons on the left choose the floor, and it can be dragged around.
  let chart = null, drag = null; // chart: which floor, how far it has been dragged, and where the buttons are
  const push4 = {};
  function floorPlan(c) {
    const { floors, deep, u } = maps(), w = view.w, h = view.h, q = chart, head = 32 * u, foot = 25 * u, side = floors > 1 ? 42 * u : 0, f = q.f, mine = f === g.p.floor;
    const rows = (deep ? [0, 1] : [0]).map(z => { const o = sliceAt(z).world, on = k => k.floor === f; return { exits: o.exits.filter(e => e.low === f || e.low === f - 1), rooms: o.rooms.filter(on), lockers: o.lockers.filter(on) }; });
    const m = Plan.layout({ width: view.width, floor: f, deep, rows, passages: (g.world.passages || []).filter(d => d.floor === f) });
    const W1 = w - side, H1 = h - head - foot, k = Math.max(Math.min(W1 / (m.w + 4), H1 / (m.h + 2.4)), Math.min(H1 / (m.h + 2.4), 13 * u), 7 * u), px = mine ? Plan.at(g.p.x) : m.w / 2;
    const free = Math.max(0, (m.w + 4) * k - W1), freeY = Math.max(0, (m.h + 2.4) * k - H1); q.x += ((push4.right ? 1 : 0) - (push4.left ? 1 : 0)) * 9 * u;
    const start = clamp((px + 2) * k - W1 / 2, 0, free); q.x = clamp(q.x, -start, free - start); q.y = clamp(q.y, 0, freeY);
    const X = side + (free ? 2 * k - start - q.x : (W1 - m.w * k) / 2), Y = head + (freeY ? 1.2 * k - q.y : (H1 - m.h * k) / 2);
    c.fillStyle = '#e4decd'; c.fillRect(0, 0, w, h); c.save(); c.beginPath(); c.rect(side, head, W1, H1); c.clip();
    Plan.draw(c, m, { X, Y, k }, {
      u, floor: f, z: g.z, mid: side + W1 / 2, empty: 'Not explored yet', seen: z => (!z || deep) && seenAt(f, z), wanted: wantedRoom, lockers: z => rows[z] ? rows[z].lockers : [],
      stations: g.world.stations.filter(s => !s.room && s.floor === f).map(s => ({ x: s.x, z: s.z, go: g.words ? g.step === 3 : s === target() && !s.done })),
      marked: e => { const i = mine && !g.p.climb ? g.exits.indexOf(e) : -1; return i >= 0 && !!(g.level && g.level.rounds && i === g.real || (g.level?.rules?.marks?.(g) || []).includes(i)); },
      drones: mine ? g.drones.filter(d => d.floor === f && !d.dead).map(d => { const cell = d.room && m.cells.find(q => q.room === g.room); return cell ? { room: cell.x + cell.w * 0.8, y: cell.y + cell.h * 0.35, dir: d.dir } : { x: d.x, dir: d.dir }; }) : [],
      ghosts: mine && !g.p.climb ? g.ghosts.map(h => h.x) : [], you: mine && { x: g.p.x, room: g.room }
    }); c.restore();
    c.fillStyle = '#1f2430'; c.fillRect(0, 0, w, head); c.fillRect(0, h - foot, w, foot);
    write(c, floors > 1 ? `Floor ${f}` : 'Floor plan', 12 * u, head / 2, 16 * u, '#fff'); if (free) write(c, 'Drag to look around', w / 2 + 10 * u, head / 2, 12 * u, '#b9c0d0', 'center'); write(c, 'Close', w - 12 * u, head / 2, 14 * u, '#ffe14a', 'right');
    q.tabs = []; const th = H1 / floors;
    if (floors > 1) for (let i = 0; i < floors; i++) {
      const y = head + (floors - 1 - i) * th, on = i === f, me = i === g.p.floor && th > 34 * u, go = (deep ? [0, 1] : [0]).some(z => g.world.stations.some(s => wanted(s, i, z))) || g.level?.up && i === floors - 1; q.tabs.push({ f: i, y, h: th });
      c.fillStyle = on ? '#ff8a00' : '#1f2430'; Art.rect(c, 5 * u, y + 3 * u, 31 * u, th - 6 * u, 5 * u); c.fill(); if (go) { c.strokeStyle = '#ffd400'; c.lineWidth = 3 * u; c.stroke(); }
      write(c, i, 20.5 * u, y + th / 2 - (me ? 5 * u : 0), 14 * u, on ? '#1a1000' : '#fff', 'center'); if (me) write(c, 'You', 20.5 * u, y + th / 2 + 9 * u, 9.5 * u, on ? '#1a1000' : '#ffb340', 'center');
    }
    const keys = [['#ff8a00', 'You'], ['#ffe14a', 'Go here'], ['#5fae86', 'Hide'], ...(deep ? [['#a9dcf5', 'To the back']] : []), ['#b9b3c9', 'Not visited'], ['#ff3d52', 'Danger']], size = Math.min(11.5 * u, w / 36); let x = 9 * u;
    for (const [color, text] of keys) { c.fillStyle = color; Art.rect(c, x, h - foot / 2 - 4 * u, 8 * u, 8 * u, 2 * u); c.fill(); write(c, text, x + 11 * u, h - foot / 2 + 0.5 * u, size, '#fff'); x += 18 * u + c.measureText(text).width; }
  }
  const turnTo = f => { if (f >= 0 && f < maps().floors && f !== chart.f) Object.assign(chart, { f, x: 0, y: 0 }); };
  const openMap = () => { if (mode === 'play' && !g.zoom && maps().strip) { mode = 'map'; chart = { f: g.p.floor, x: 0, y: 0, tabs: [] }; for (const k in keys) keys[k] = false; for (const k in push4) push4[k] = false; $('toast').className = ''; } };
  const closeMap = () => { if (mode === 'map') mode = 'play'; };
  // On the plan the arrows look around and change floor.
  const steerMap = k => { push4.left = k === 'left'; push4.right = k === 'right'; if (k === 'up') turnTo(chart.f + 1); if (k === 'down') turnTo(chart.f - 1); };
  canvas.addEventListener('pointerdown', e => { if (mode === 'map') { drag = { x: e.offsetX, y: e.offsetY, sx: chart.x, sy: chart.y, moved: false }; canvas.setPointerCapture(e.pointerId); } });
  canvas.addEventListener('pointermove', e => { if (!drag || mode !== 'map') return; const dx = e.offsetX - drag.x, dy = e.offsetY - drag.y; if (Math.hypot(dx, dy) > 6) drag.moved = true; if (drag.moved) { chart.x = drag.sx - dx * view.d; chart.y = drag.sy - dy * view.d; } });
  for (const ev of ['pointerup', 'pointercancel']) canvas.addEventListener(ev, () => { if (drag) { dragged = drag.moved; drag = null; } });
  let dragged = false;
  canvas.addEventListener('click', e => {
    const x = e.offsetX * view.d, y = e.offsetY * view.d;
    if (mode === 'map') {
      if (dragged) { dragged = false; return; }
      const tab = x < 42 * view.d && chart.tabs.find(t => y >= t.y && y < t.y + t.h); if (tab) return turnTo(tab.f);
      if (y < 36 * view.d && x > view.w - 90 * view.d) closeMap(); return;
    }
    if (mode !== 'play') return;
    const { tower, strip } = maps(); if ([tower, strip].some(m => m && x > m.x && x < m.x + m.w && y > m.y && y < m.y + m.h)) openMap();
  });

  function hud() {
    document.body.classList.toggle('reading', mode === 'map');
    if (mode === 'menu') return;
    const s = target(), si = Math.round(g.si), d = s ? s.floor - g.p.floor : 0, l = g.level;
    $('siBar').value = si; $('siNum').textContent = si + '%'; $('lives').textContent = g.lives; $('bluffs').textContent = g.bluffs; $('emps').textContent = g.emps;
    $('padBluff').classList.toggle('now', step()?.n === 2);
    const text = l ? (l.rules ? l.rules.goal(g) : l.id === 1 ? (g.hold ? 'The red ghost shows where the AI thinks you will go' : 'Walk to a yellow door, then press ▲') : l.id === 4 ? (g.lost ? 'It has lost you. Leave by any exit' : g.dark ? `Hide: it is ${Math.ceil(g.sure * 100)}% sure, needs under 40%` : 'Cut the power')
      : l.id === 5 ? (g.card ? 'Get back to the front door' : g.disguise ? 'Take the keycard upstairs' : 'Swap jackets with the cleaner') + (g.clock < l.shift ? `. Shift ends in ${Math.ceil(l.shift - g.clock)}` : '')
      : l.id === 7 ? (g.step < 3 ? `Find the leads: ${g.world.stations.filter(s => s.done).length} of 3 screens read` : 'Type the prompt at the console by the entrance')
      : l.choices ? `Choice ${Math.min(l.choices, g.score.length + 1)} of ${l.choices}. It guessed ${g.hits}, limit ${l.allowed}` : l.id === 3 ? g.teach ? 'Trick the red ghost into going the wrong way' : `Times you fooled it: ${g.fooled} of ${l.rounds}`
      : g.certain ? g.guarded ? `It is ${Math.round(g.sure * 100)}% sure, so it locks your door. Leave by another` : `It is ${Math.round(g.sure * 100)}% sure. Leave by another exit, or repeat for the bonus` : `Use the same exit every time: ${Math.floor(g.sure * 100)}% sure, needs 70%`) : `${s.verb}${s.of ? ` (${s.part} of ${s.of})` : ''}: ${d ? Math.abs(d) + (Math.abs(d) > 1 ? ' floors ' : ' floor ') + (d > 0 ? 'up' : 'down') : 'this floor'}${inSlice(s) ? '' : g.z ? ', front corridor' : ', back corridor'}`;
    if ($('goal').textContent !== text) $('goal').textContent = text;
  }

  // ---------- input ----------
  const MAP = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', KeyE: 'act', Space: 'act', KeyQ: 'bluff', KeyF: 'emp' };
  addEventListener('keydown', e => {
    if (mode === 'map') { if (['KeyM', 'Escape', 'KeyP', 'Space', 'Enter'].includes(e.code)) { e.preventDefault(); closeMap(); } else if (['left', 'right', 'up', 'down'].includes(MAP[e.code])) { e.preventDefault(); steerMap(MAP[e.code]); } return; }
    if (e.code === 'KeyM' && mode === 'play') return openMap();
    if (e.code === 'KeyP' || e.code === 'Escape') { if (mode === 'play') pause(); return; }
    const k = MAP[e.code]; if (!k || mode !== 'play' || e.target.closest?.('button')) return;
    e.preventDefault(); if (!e.repeat) press(k); keys[k] = true;
  });
  addEventListener('keyup', e => { const k = MAP[e.code]; if (k) keys[k] = push4[k] = false; });
  const buzz = () => { try { if (!pick.muted) navigator.vibrate?.(10); } catch { /* not allowed here */ } };
  // The cross: a thumb can slide from one direction to another without lifting.
  const cross4 = $('cross'); let thumb = null, dir4 = '';
  const steer = k => { if (k === dir4) return; if (dir4) keys[dir4] = false; dir4 = k; cross4.dataset.dir = k; if (mode === 'map') return steerMap(k); if (k) { buzz(); press(k); keys[k] = true; } };
  const aimed = e => { const r = cross4.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5; return Math.hypot(x, y) < 0.09 ? '' : Math.abs(x) > Math.abs(y) ? x > 0 ? 'right' : 'left' : y > 0 ? 'down' : 'up'; };
  cross4.addEventListener('pointerdown', e => { e.preventDefault(); if (thumb !== null) return; thumb = e.pointerId; cross4.setPointerCapture(thumb); steer(aimed(e)); });
  cross4.addEventListener('pointermove', e => { if (e.pointerId === thumb) steer(aimed(e) || dir4); });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) cross4.addEventListener(ev, e => { if (e.pointerId === thumb) { thumb = null; steer(''); } });
  for (const b of $('face').querySelectorAll('button')) {
    const k = b.dataset.k;
    b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); b.classList.add('down'); if (mode === 'map') return closeMap(); buzz(); press(k); keys[k] = true; });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, () => { keys[k] = false; b.classList.remove('down'); });
  }
  $('pad').addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; pause(); });
  $('start').onclick = start;
  $('pause').onclick = pause;
  const muteText = () => { $('mute').textContent = pick.muted ? 'Unmute' : 'Mute'; };
  $('mute').onclick = e => { pick.muted = !pick.muted; if (bus) bus.gain.setTargetAtTime(pick.muted ? 0 : 1, audio.currentTime, 0.03); store.set('pick', pick); muteText(); e.currentTarget.blur(); };
  for (const ev of ['pointerup', 'keydown']) addEventListener(ev, wake);
  document.addEventListener('visibilitychange', () => { if (audio) document.hidden ? audio.suspend() : audio.resume(); });

  buildMenu(); muteText(); showMenu();
  const watchSize = new ResizeObserver(resize); watchSize.observe(canvas); resize();
  let last = performance.now();
  requestAnimationFrame(function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (g.burst && (g.burst.t += dt) > 0.7) g.burst = null;
    if (g.zoom && mode === 'play' && (g.zoom.t += dt) > THROUGH) g.zoom = null;
    if (g.slow) g.slow = Math.max(0, g.slow - dt);
    if (mode === 'play' && !g.zoom) update(g.slow ? dt * 0.3 : dt);
    mood(); hud(); draw(now / 1000); requestAnimationFrame(frame);
  });
  // For tests and the browser console.
  globalThis.Mirror = { get g() { return g; }, get mode() { return mode; }, inRoom, keys, press };
}
