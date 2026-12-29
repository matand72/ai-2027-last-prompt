{
  const { Model, insight } = Rival;
  const { W, FLOORS, SEAM, floorY } = World;
  const { REAL, DREAM, LOOKS, COATS } = Art;
  const $ = id => document.getElementById(id);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  const ROLES = [
    { id: 'engineer', name: 'Ex-engineer', text: 'Sabotages and breaks seals twice as fast', hack: 2 },
    { id: 'janitor', name: 'Janitor', text: 'Drones only notice you up close', sight: 0.6 },
    { id: 'journalist', name: 'Journalist', text: 'Has contacts inside: five bluffs, not three', bluffs: 5 },
    { id: 'climber', name: 'Climber', text: 'Runs faster and climbs in half the time', speed: 1.12, climb: 2 }
  ];
  const TRAVEL = { stairs: 1, lift: 0.5, vent: 1.5 };
  const NAMES = { stairs: 'Stairs', lift: 'Lift', vent: 'Vent' };

  // ---------- saved between visits (this browser only) ----------
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem('mirror.' + k)); } catch { return null; } },
    set(k, v) { try { localStorage.setItem('mirror.' + k, JSON.stringify(v)); } catch { /* storage blocked: play on */ } }
  };
  let model = new Model(store.get('model'));
  const pick = { look: LOOKS[0].id, coat: COATS[0], role: ROLES[0].id, muted: false, ...store.get('pick') };

  // ---------- sound ----------
  let audio = null;
  function beep(freq, len = 0.12, type = 'square', to = freq) {
    if (pick.muted || !audio) return;
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
    o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0.05, t); g.gain.exponentialRampToValueAtTime(0.0005, t + len);
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + len);
  }

  // ---------- state ----------
  let g = null, mode = 'menu', view = { s: 1, cam: 0, w: 0, h: 0 }, layers = null;
  const keys = {};

  function newGame() {
    const role = ROLES.find(r => r.id === pick.role) || ROLES[0];
    g = {
      world: World.build(), role, look: LOOKS.find(l => l.id === pick.look) || LOOKS[0],
      p: { x: 40, floor: 0, dir: 1, moving: false, hidden: false, safe: 1.5, climb: null },
      step: 0, si: 30, lives: 3, bluffs: role.bluffs || 3, t: 0, clock: 0, work: 0,
      options: [], probs: [], from: 40, ghosts: [], drones: [], hits: 0, guesses: 0, stun: 0, shake: 0
    };
    for (let f = 0; f < FLOORS; f++) g.drones.push({ floor: f, x: f ? 300 + Math.random() * 900 : 1100, dir: -1, home: 750, see: 0, turn: 0 });
    layers = null;
    visit();
  }
  const target = () => g.world.stations[g.step];

  // The AI thinks about this floor: odds for each exit, ghosts sent to the likeliest.
  function visit() {
    const f = g.p.floor, goal = target();
    g.from = g.p.x;
    g.exits = g.world.exits.filter(e => e.low === f || e.low === f - 1);
    g.options = g.exits.map(e => { const dir = e.low === f ? 1 : -1; return { type: e.type, x: e.x, dir, toward: Math.sign(goal.floor - f) === dir }; });
    g.probs = model.predict(g.options, g.from, W);
    send(g.probs.map((p, i) => [p, i]).sort((a, b) => b[0] - a[0]).map(a => a[1]));
  }
  // At high SI the AI covers two exits, but never all the ways up or down.
  function send(order) {
    const n = g.si >= 50 ? 2 : 1;
    g.ghosts = order.slice(0, n).map(i => ({ x: g.p.x, i, sealed: false }));
    g.drones[g.p.floor].home = g.options[order[0]].x;
  }

  function addSI(v) { g.si = clamp(g.si + v, 0, 100); if (g.si >= 100) end('lost'); }

  function bluff() {
    if (mode !== 'play' || g.p.climb) return;
    if (!g.bluffs) return toast('No bluffs left');
    const ahead = g.options.map((o, i) => i).filter(i => (g.options[i].x - g.p.x) * g.p.dir > 40)
      .sort((a, b) => Math.abs(g.options[b].x - g.p.x) - Math.abs(g.options[a].x - g.p.x));
    if (!ahead.length) return toast('Face an exit to bluff towards it');
    g.bluffs--; send(ahead); beep(700, 0.25, 'triangle', 250);
    toast('It believes you are going ' + (g.p.dir > 0 ? 'right' : 'left'));
  }

  function takeExit(i) {
    const o = g.options[i], v = insight(g.options, g.probs, i);
    const guessed = g.probs.indexOf(Math.max(...g.probs)) === i;
    g.guesses++; if (guessed) g.hits++;
    model.learn(g.options, i, g.from, W); store.set('model', model.save());
    g.p.climb = { e: g.exits[i], dir: o.dir, t: 0, len: TRAVEL[o.type] / (g.role.climb || 1) };
    g.p.x = o.x; g.work = 0;
    const shown = Math.round(Math.abs(v));
    if (v > 0.5) { toast(`It saw that coming: +${shown}%`, true); beep(180, 0.3, 'sawtooth', 90); }
    else if (v < -0.5) { toast(`You surprised it: −${shown}%`); beep(440, 0.25, 'triangle', 880); }
    addSI(v + (o.type === 'lift' ? 1.5 : 0));
  }

  function caught(d) {
    g.lives--; g.stun = 2.5; g.p.safe = 2.6; g.shake = calm ? 0 : 0.4; d.see = 0; g.work = 0; beep(300, 0.5, 'sawtooth', 60);
    if (g.lives <= 0) return end('caught');
    toast(`Spotted! ${g.lives} ${g.lives === 1 ? 'life' : 'lives'} left`, true); addSI(6);
  }

  // What the player can do right here.
  function context() {
    const p = g.p, near = (x, r = 30) => Math.abs(p.x - x) < r;
    const s = target();
    if (s.floor === p.floor && near(s.x, 36)) return { kind: 'station', s };
    const l = g.world.lockers.find(l => l.floor === p.floor && near(l.x));
    if (l) return { kind: 'locker', l };
    const i = g.options.findIndex(o => near(o.x));
    if (i >= 0) return { kind: 'exit', i, o: g.options[i], sealed: g.ghosts.some(h => h.i === i && h.sealed) };
    return null;
  }

  function update(dt) {
    const p = g.p; g.t += dt; g.clock += dt;
    addSI(dt * 0.35); if (mode !== 'play') return;
    p.safe = Math.max(0, p.safe - dt); g.stun = Math.max(0, g.stun - dt); g.shake = Math.max(0, g.shake - dt);

    if (p.climb) {
      p.climb.t += dt;
      if (p.climb.t >= p.climb.len) {
        const vent = p.climb.e.type === 'vent';
        p.floor += p.climb.dir; p.climb = null; p.safe = vent ? 2.5 : 1.2; visit();
      }
    } else {
      const c = context(), move = p.hidden ? 0 : (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
      p.moving = !!move;
      if (move) { p.dir = move; p.x = clamp(p.x + move * 215 * (g.role.speed || 1) * dt, 16, W - 16); }
      let working = false;
      if (c && c.kind === 'exit' && !p.hidden && (c.o.dir > 0 ? keys.up : keys.down)) {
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

    // Ghosts race you to the exit. If one arrives first, that exit is sealed.
    if (!p.climb) for (const h of g.ghosts) {
      if (h.sealed) continue;
      const to = g.options[h.i].x, step = (165 + g.si * 2.2) * dt;
      if (Math.abs(to - h.x) <= step) { h.x = to; h.sealed = true; beep(120, 0.15, 'square', 100); } else h.x += Math.sign(to - h.x) * step;
    }

    for (const d of g.drones) {
      if (g.stun > 0) continue;
      const here = d.floor === p.floor && !p.climb && !p.hidden && !p.safe, dx = p.x - d.x;
      const range = 150 * (g.role.sight || 1);
      const sees = here && Math.sign(dx) === d.dir && Math.abs(dx) < range;
      d.see = clamp(d.see + (sees ? dt / 0.75 : -dt / 1.5), 0, 1);
      if (sees && Math.random() < dt * 10) beep(900, 0.04);
      if (d.see >= 1) { caught(d); break; }
      let want = d.dir, speed = 75 + g.si * 0.4;
      if (d.see > 0.3 && here) { want = Math.sign(dx) || 1; speed = 150; }
      else if (d.x > Math.min(W - 30, d.home + 190)) want = -1;
      else if (d.x < Math.max(30, d.home - 190)) want = 1;
      if (want !== d.dir) { d.turn += dt; if (d.turn > 0.5) { d.dir = want; d.turn = 0; } } else { d.turn = 0; d.x += d.dir * speed * dt; }
    }
  }

  function finish(s) {
    g.work = 0;
    if (s.id === 'core') return coreChoice();
    s.done = true; g.step++; beep(300, 0.4, 'triangle', 900);
    toast(`${s.name} is down: −5%`); g.stun = 2; addSI(-5); visit();
  }

  function press(k) {
    if (mode !== 'play') return;
    if (k === 'bluff') return bluff();
    if (k === 'act' && !g.p.climb) {
      const c = context();
      if (g.p.hidden) g.p.hidden = false;
      else if (c && c.kind === 'locker') { g.p.hidden = true; g.p.x = c.l.x; g.p.moving = false; beep(200, 0.08, 'triangle'); }
    }
  }

  // ---------- screens ----------
  let toastTimer;
  function toast(text, bad) { const t = $('toast'); t.textContent = text; t.className = 'on' + (bad ? ' bad' : ''); clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.className = ''; }, 1700); }

  function dialog(title, text, buttons, list = []) {
    mode = 'dialog'; $('toast').className = ''; for (const k in keys) keys[k] = false;
    $('dTitle').textContent = title; $('dText').textContent = text;
    $('dList').replaceChildren(...list.map(b => { const li = document.createElement('li'), bar = document.createElement('i'); li.textContent = b.text; bar.style.width = Math.max(3, b.strength * 100) + '%'; li.append(bar); return li; }));
    $('dBtns').replaceChildren(...buttons.map(([label, run, off], i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.disabled = !!off; if (!i && !off) b.className = 'go'; b.onclick = () => { $('dialog').hidden = true; run(); }; return b; }));
    $('dialog').hidden = false; $('dBtns').querySelector('button:enabled').focus();
  }
  const resume = () => { mode = 'play'; };
  const pause = () => mode === 'play' && dialog('Paused', 'What the AI believes about you so far:', [['Keep going', resume], ['Quit to menu', showMenu]], model.beliefs().slice(0, 3));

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
    caught: ['You were caught', 'The doors lock. The training run continues without you.'],
    shutdown: ['The core goes dark', 'You pulled the plug. Humanity is safe, until someone builds the next one.'],
    contain: ['Sealed in its own mirror', 'It still thinks, but it can only talk to itself. Someone has to guard that door.'],
    align: ['It changes its mind', 'You were the one thing it could not predict, so it chose to listen.']
  };
  function end(kind) {
    const won = !['lost', 'caught'].includes(kind), secs = Math.round(g.clock);
    beep(won ? 400 : 200, 0.8, 'triangle', won ? 1200 : 50);
    const facts = `It guessed ${g.hits} of your ${g.guesses} route choices. Time ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}, AI at ${Math.round(g.si)}%.`;
    dialog(ENDINGS[kind][0], `${ENDINGS[kind][1]} ${facts} It will remember this next time:`, [['Break in again', start], ['Change avatar', showMenu]], model.beliefs().slice(0, 3));
  }

  function showMenu() {
    newGame(); mode = 'menu'; $('menu').hidden = false; $('hud').hidden = $('pad').hidden = true;
    const m = $('memory'); m.textContent = model.seen ? `The AI remembers ${model.seen} of your choices.` : 'The AI has never seen you play.';
    if (model.seen) { const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Wipe its memory'; b.onclick = () => { model = new Model(); store.set('model', null); showMenu(); }; m.append(b); }
  }
  function start() {
    try { audio = audio || new AudioContext(); audio.resume(); } catch { audio = null; }
    store.set('pick', pick); newGame(); $('menu').hidden = true; $('hud').hidden = $('pad').hidden = false; mode = 'play';
    document.activeElement?.blur(); toast('Red shows where it expects you. Go another way.');
  }

  function buildMenu() {
    const radio = (name, value, label, node, on) => {
      const l = document.createElement('label'), i = document.createElement('input');
      l.className = 'pick'; i.type = 'radio'; i.name = name; i.id = name + '-' + value.replace('#', ''); i.value = value; i.checked = pick[name] === value;
      i.setAttribute('aria-label', label); i.onchange = () => { pick[name] = value; store.set('pick', pick); if (on) on(); if (mode === 'menu') { g.look = LOOKS.find(k => k.id === pick.look); g.role = ROLES.find(k => k.id === pick.role); } };
      l.append(i, node); return l;
    };
    const faces = LOOKS.map(() => { const c = document.createElement('canvas'); c.width = 160; c.height = 200; return c; });
    const paint = () => faces.forEach((c, i) => { const x = c.getContext('2d'); x.clearRect(0, 0, 160, 200); x.save(); x.translate(80, 255); x.scale(3.6, 3.6); Art.person(x, LOOKS[i], pick.coat); x.restore(); });
    $('looks').append(...LOOKS.map((l, i) => radio('look', l.id, l.name, faces[i])));
    $('coats').append(...COATS.map((c, i) => { const s = document.createElement('span'); s.style.background = c; return radio('coat', c, ['Yellow', 'White', 'Orange', 'Mint', 'Violet'][i], s, paint); }));
    $('roles').append(...ROLES.map(r => { const s = document.createElement('span'), b = document.createElement('b'); b.textContent = r.name; s.append(b, r.text); return radio('role', r.id, `${r.name}: ${r.text}`, s); }));
    paint();
  }

  // ---------- drawing ----------
  const canvas = $('view'), ctx = canvas.getContext('2d');
  function resize() {
    const r = canvas.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1);
    if (!r.width || !r.height) return;
    canvas.width = r.width * d; canvas.height = r.height * d;
    view = { ...view, s: canvas.height / (SEAM * 2), w: canvas.width, h: canvas.height, d }; layers = null;
  }
  function makeLayer(p) {
    const c = document.createElement('canvas'); c.width = Math.ceil((W + 20) * view.s); c.height = Math.ceil(SEAM * view.s);
    const x = c.getContext('2d'); x.scale(view.s, view.s); x.translate(10, 0); Art.building(x, g.world, p); return c;
  }
  // Text keeps a readable size on small screens.
  function label(text, x, y, color, size = 14, bg) {
    const px = Math.max(size, 12.5 * view.d / view.s); ctx.font = `600 ${px}px Barlow, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (bg) { const w = ctx.measureText(text).width + px; ctx.fillStyle = bg; Art.rect(ctx, x - w / 2, y - px * 0.75, w, px * 1.5, 5); ctx.fill(); }
    ctx.fillStyle = color; ctx.fillText(text, x, y);
  }
  // Where the player is on screen, including part-way through an exit.
  function spot() { const p = g.p, k = p.climb ? p.climb.dir * p.climb.t / p.climb.len : 0; return { x: p.x, y: floorY(p.floor + k) }; }

  function draw(t) {
    if (!view.w || !g) return;
    if (!layers) layers = [makeLayer(REAL), makeLayer(DREAM)];
    const span = view.w / view.s, side = mode === 'menu' && innerWidth > 620 ? 470 * view.d / view.s : 0, room = span - side;
    const want = room >= W + 20 ? (W - room) / 2 : clamp((mode === 'menu' ? 330 : g.p.x) - room / 2, -10, W + 10 - room);
    view.cam = want - side;
    const c = ctx, S = view.s, now = calm ? 0 : t, me = spot(), goal = target();
    c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = REAL.sky; c.fillRect(0, 0, view.w, view.h / 2); c.fillStyle = DREAM.sky; c.fillRect(0, view.h / 2, view.w, view.h / 2);
    const ox = -view.cam * S + (g.shake ? Math.sin(t * 70) * 6 * g.shake * S : 0);
    c.drawImage(layers[0], ox - 10 * S, 0);
    c.setTransform(1, 0, 0, -1, 0, view.h); c.drawImage(layers[1], ox - 10 * S, 0);

    // --- real half
    c.setTransform(S, 0, 0, S, ox, 0);
    for (const s of g.world.stations) Art.station(c, s, REAL, s === goal, now);
    for (const h of g.ghosts) if (h.sealed) {
      const x = g.options[h.i].x, y = floorY(g.p.floor); c.fillStyle = '#ff6a72'; Art.rect(c, x - 30, y - 72, 60, 72, 3); c.globalAlpha = 0.45; c.fill(); c.globalAlpha = 1;
      c.strokeStyle = '#ff6a72'; c.lineWidth = 5; Art.line(c, x - 28, y - 68, x + 28, y - 4); Art.line(c, x + 28, y - 68, x - 28, y - 4);
    }
    const range = 150 * (g.role.sight || 1);
    for (const d of g.drones) {
      if (!g.stun) { const y = floorY(d.floor); c.fillStyle = d.see > 0 ? '#ff3344' : '#ffe14a'; c.globalAlpha = 0.2 + d.see * 0.35; c.beginPath(); c.moveTo(d.x + 12 * d.dir, y - 40); c.lineTo(d.x + range * d.dir, y - 74); c.lineTo(d.x + range * d.dir, y); c.closePath(); c.fill(); c.globalAlpha = 1; }
      Art.drone(c, d, now, g.stun > 0);
      if (d.see > 0) { c.fillStyle = '#0a1230'; c.fillRect(d.x - 20, floorY(d.floor) - 74, 40, 6); c.fillStyle = '#ff3344'; c.fillRect(d.x - 20, floorY(d.floor) - 74, 40 * d.see, 6); }
    }
    if (!g.p.hidden) {
      c.save(); c.translate(me.x, me.y); c.globalAlpha = g.p.climb ? 0.5 : g.p.safe && !calm && Math.sin(t * 20) > 0 ? 0.65 : 1;
      Art.person(c, g.look, pick.coat, { t, moving: g.p.moving && !calm, dir: g.p.dir }); c.restore();
    } else { c.fillStyle = '#fff'; Art.dot(c, me.x - 4, me.y - 44, 2.5); Art.dot(c, me.x + 5, me.y - 44, 2.5); }
    if (g.work) { c.fillStyle = '#0a1230'; c.fillRect(me.x - 30, me.y - 72, 60, 8); c.fillStyle = '#ffe14a'; c.fillRect(me.x - 30, me.y - 72, 60 * Math.min(1, g.work), 8); }

    // --- the AI's half
    c.setTransform(S, 0, 0, -S, ox, view.h);
    for (const s of g.world.stations) Art.station(c, s, DREAM, s === goal, now);
    const y = floorY(g.p.floor);
    if (!g.p.climb) for (const h of g.ghosts) {
      const to = g.options[h.i].x, conf = g.probs[h.i];
      c.strokeStyle = '#ff6a72'; c.lineWidth = 4; c.setLineDash([10, 8]); c.lineDashOffset = -now * 30 * Math.sign(to - h.x); Art.line(c, g.from, y - 6, to, y - 6); c.setLineDash([]);
      c.save(); c.translate(h.x, y); c.globalAlpha = clamp(0.5 + conf, 0.5, 1);
      Art.person(c, { ...g.look, skin: '#ffb0b4', hair: '#ff3f50' }, '#ff6a72', { t, moving: !h.sealed && !calm && mode === 'play', dir: Math.sign(to - h.x) || 1 }); c.restore();
    }
    c.fillStyle = '#fff'; c.globalAlpha = 0.9; Art.dot(c, me.x, me.y - 24, 5); c.globalAlpha = 1;

    // --- text, upright in both halves
    c.setTransform(S, 0, 0, S, ox, 0);
    if (!g.p.climb) g.options.forEach((o, i) => { const top = g.ghosts.some(h => h.i === i); label(Math.round(g.probs[i] * 100) + '%', o.x, SEAM * 2 - y + 80, top ? '#2a0410' : '#ffd5d7', 15, top ? '#ff6a72' : '#5c1a2d'); });
    const left = view.cam + side, right = view.cam + span;
    if (mode !== 'menu') {
      const c1 = !g.p.climb && context(); let hint = '';
      if (g.p.hidden) hint = 'E: step out';
      else if (c1) hint = c1.kind === 'station' ? (c1.s.id === 'core' ? 'Hold E: open the core' : 'Hold E: ' + c1.s.verb.toLowerCase())
        : c1.kind === 'locker' ? 'E: hide' : (c1.sealed ? 'Sealed. Hold ' : '') + (c1.o.dir > 0 ? '▲ ' : '▼ ') + (c1.sealed ? 'to break it' : NAMES[c1.o.type]);
      if (hint) { if (matchMedia('(pointer:coarse)').matches) hint = hint.replace('E:', 'Act:'); const half = Math.max(80, hint.length * 4 * view.d / S); label(hint, clamp(me.x, left + half, right - half), Math.max(16, me.y - 88), '#1a1500', 15, '#ffe14a'); }
      const gy = floorY(goal.floor) - 40;
      if (goal.x < left || goal.x > right) label(goal.x < left ? '◀ ' + goal.name : goal.name + ' ▶', goal.x < left ? left + 60 / S * view.d : right - 60 / S * view.d, gy, '#1a1500', 14, '#ffe14a');
    }
    c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#fff'; c.fillRect(0, view.h / 2 - 1.5 * view.d, view.w, 3 * view.d);
  }

  function hud() {
    if (mode === 'menu') return;
    const s = target(), si = Math.round(g.si), d = s.floor - g.p.floor;
    $('siBar').value = si; $('siNum').textContent = si + '%'; $('lives').textContent = g.lives; $('bluffs').textContent = g.bluffs;
    const text = `${s.verb}: ${d ? Math.abs(d) + (Math.abs(d) > 1 ? ' floors ' : ' floor ') + (d > 0 ? 'up' : 'down') : 'this floor'}`;
    if ($('goal').textContent !== text) $('goal').textContent = text;
  }

  // ---------- input ----------
  const MAP = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', KeyE: 'act', Space: 'act', KeyQ: 'bluff' };
  addEventListener('keydown', e => {
    if (e.code === 'KeyP' || e.code === 'Escape') { if (mode === 'play') pause(); return; }
    const k = MAP[e.code]; if (!k || mode !== 'play' || e.target.closest?.('button')) return;
    e.preventDefault(); if (!e.repeat) press(k); keys[k] = true;
  });
  addEventListener('keyup', e => { const k = MAP[e.code]; if (k) keys[k] = false; });
  for (const b of $('pad').querySelectorAll('button')) {
    const k = b.dataset.k;
    b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); press(k); keys[k] = true; });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, () => { keys[k] = false; });
    b.addEventListener('contextmenu', e => e.preventDefault());
  }
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; pause(); });
  $('start').onclick = start;
  $('pause').onclick = pause;
  const muteText = () => { $('mute').textContent = pick.muted ? 'Unmute' : 'Mute'; };
  $('mute').onclick = e => { pick.muted = !pick.muted; store.set('pick', pick); muteText(); e.currentTarget.blur(); };

  buildMenu(); muteText(); showMenu();
  const watchSize = new ResizeObserver(resize); watchSize.observe(canvas); resize();
  let last = performance.now();
  requestAnimationFrame(function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (mode === 'play') update(dt);
    hud(); draw(now / 1000); requestAnimationFrame(frame);
  });
  // For tests and the browser console.
  globalThis.Mirror = { get g() { return g; }, get mode() { return mode; }, keys, press };
}
