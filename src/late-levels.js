// Levels 8 to 17. Each has a rule of its own, kept here instead of in game.js.
// A level can have `rules`, a set of functions the game calls:
//   setup(g)       once, when the level starts        round(g, x)    each time the player is back at the start
//   exit(g, i, guessed, x)  after a door is used      floor(g, x)    after reaching a new floor
//   shut(g, i)     why door i is closed, or ''        act(g, x)      { hint, run } for the action key, or null
//   tick(g, dt, x) every frame                        emp(g, x)      replaces the usual EMP
//   goal(g)        the line at the top                marks(g)       doors to frame in yellow
//   draw(c, g, A)  extra drawing in the building      note(g, h)     the sign above the ghost's door
//   up(g, x)       takes over the up arrow             focus(g)       where the camera looks
// x holds what a rule may do: toast, beep, sway (change the AI's strength), fooled, hurt, win, lose, ask.
// forced: the level decides which door you must use, so the AI learns nothing about you from it.
// ghost: 'none', 'race' (runs to its guess and seals it) or 'own' (moved by the rules).
(function (root) {
  const node = typeof module !== 'undefined', Model = (node ? require('./model.js') : root.Rival).Model;
  const near = (a, b, r = 45) => Math.abs(a - b) < r, left = (n, of) => `${n} of ${of}`;
  const run = (h, to, step) => { if (Math.abs(to - h.x) <= step) { h.x = to; return true; } h.x += Math.sign(to - h.x) * step; return false; };
  const pace = g => 165 + g.si * 2.2; // how fast the ghost runs

  const LATE = [
    {
      id: 8, side: [[0, 750, 'servers']], forced: true, time: 'frost', name: 'Second guess', goal: 'Use the door it is surest of, three times.',
      how: 'It has noticed that you avoid the ghost. Now the ghost stands at the yellow door, and only moves if it believes you are dodging. Walk away from the yellow door to fake a dodge. When the ghost runs to cut you off, turn round and get there first.',
      bonus: 'finish within 20 seconds', start: 600, starts: [600, 900, 600], exits: [['stairs', 300], ['lift', 1200], ['vent', 1350]], lockers: [], drones: 0, ghost: 'own', fresh: true,
      win: 'You did the obvious thing, and it never saw it coming.',
      rules: {
        setup(g) { g.done = 0; },
        round(g) { const i = g.probs.indexOf(g.sure); g.mark = i; g.ghosts = [{ x: g.options[i].x, i, sealed: true }]; g.fake = false; g.back = 0; },
        tick(g, dt, x) {
          const h = g.ghosts[0], door = g.options[g.mark].x, start = g.from, side = Math.sign(start - door), away = (g.p.x - start) * side;
          if (g.p.climb) return;
          if (!g.fake && away > 130) { g.fake = true; g.back = 0; x.toast('It thinks you are dodging. Turn back!'); x.beep(700, 0.25, 'triangle', 250); }
          if (g.fake && away < 0 && (g.back += dt) > 0.9) { g.fake = false; x.toast('It realised. Hurry!', true); }
          const to = g.fake ? g.options.findIndex(o => Math.sign(o.x - start) === side) : g.mark;
          h.i = to; h.sealed = run(h, g.options[to].x, pace(g) * dt);
        },
        shut(g, i) { return i !== g.mark ? 'Too easy. Use the yellow door' : near(g.ghosts[0].x, g.options[i].x, 60) ? 'The ghost is here. Fake a dodge first' : ''; },
        exit(g, i, guessed, x) { g.done++; x.fooled(`Double bluff: ${left(g.done, 3)}`); x.sway(-3); if (g.done >= 3) { g.bonus = g.clock <= 20; g.won = true; } },
        note: (g, h) => h.i === g.mark ? 'It guards this door' : 'It thinks you are dodging',
        goal: g => g.fake ? 'Turn back! Run to the yellow door' : `Walk away from the yellow door. Fooled it ${left(g.done, 3)} times`,
        marks: g => [g.mark]
      }
    },
    {
      id: 9, side: [[0, 1050, 'aid']], forced: true, time: 'dusk', name: 'Poisoned lesson', goal: 'Teach the AI a lie, then leave on the other side.',
      how: 'Every door is watched. At the data terminal you can record six seconds of false routine: walk to a door and stand there until the recording ends. The AI trains on it and rushes to that side of the building. For nine seconds, the doors on the other side are open.',
      bonus: 'get out with your first lie', start: 600, exits: [['stairs', 150], ['vent', 450], ['lift', 1350]], lockers: [[0, 600], [0, 900]], drones: 2, at: [250, 1150], ghost: 'own',
      win: 'It learned exactly what you wanted it to.',
      rules: {
        setup(g) { g.world.stations = [{ id: 'data', name: 'Data terminal', verb: 'record', floor: 0, x: 750 }]; g.lies = 0; },
        act: (g, x) => near(g.p.x, 750, 36) && !g.rec && !g.lie ? { hint: 'record a false routine', run() { g.rec = { t: 0, path: [] }; x.beep(300, 0.3, 'triangle', 700); x.toast('Recording. Go and stand at a door'); } } : null,
        tick(g, dt, x) {
          if (g.rec) {
            g.rec.t += dt; g.rec.path.push([g.rec.t, g.p.x]);
            if (g.rec.t < 6) return;
            const i = g.options.findIndex(o => near(o.x, g.p.x)), path = g.rec.path; g.rec = null;
            if (i < 0) return x.toast('No door, no lesson. Record it again', true);
            // The lie is real training: the model repeats it until it believes it.
            for (let n = 0; n < 200 && g.brain.predict(g.options, 750, 1500)[i] < 0.93; n++) g.brain.learn(g.options, i, 750, 1500);
            g.probs = g.brain.predict(g.options, 750, 1500); g.sure = Math.max(...g.probs); g.lies++; g.step = 1;
            g.lie = { i, t: 0, path }; g.ghosts = [{ x: 750, i, sealed: false }]; for (const d of g.drones) d.home = g.options[i].x;
            x.fooled('It believes you. Run to the other side!');
          } else if (g.lie) {
            g.lie.t += dt; const h = g.ghosts[0]; h.sealed = run(h, g.options[h.i].x, pace(g) * dt);
            if (g.lie.t > 9 && !g.p.climb) { g.lie = null; g.step = 0; g.ghosts = []; g.brain = new Model(); g.drones.forEach((d, i) => { d.home = [250, 1150][i]; }); x.sway(6); x.toast('It saw through the lie. Record another', true); }
          }
        },
        shut: (g, i) => !g.lie ? g.rec ? 'Stand here until the recording ends' : 'Watched. Teach the AI a lie first' : Math.sign(g.options[i].x - 750) === Math.sign(g.options[g.lie.i].x - 750) ? 'This side is guarded' : '',
        exit(g) { g.bonus = g.lies === 1; g.won = true; },
        goal: g => g.rec ? `Recording: ${Math.ceil(6 - g.rec.t)}. Stand at a door when it ends` : g.lie ? `Leave on the other side: ${Math.max(0, Math.ceil(9 - g.lie.t))}` : 'Record a false routine at the data terminal',
        marks: g => g.lie ? g.options.map((o, i) => i).filter(i => Math.sign(g.options[i].x - 750) !== Math.sign(g.options[g.lie.i].x - 750)) : [],
        draw(c, g, A) { const s = g.rec || g.lie; if (!s) return; const at = g.lie && s.path.find(k => k[0] >= s.t); if (at) A.figure(at[1], '#ff6a72', 0.45); if (g.rec) { c.fillStyle = '#ff3344'; A.dot(c, g.p.x, A.y - 84, 6); } }
      }
    },
    {
      id: 10, side: [[0, 900, 'aid']], forced: true, time: 'mirror', name: 'Hall of mirrors', goal: 'Follow your own ghost through four doors, then betray it.',
      how: 'You are inside its prediction now, so left and right are swapped. Doors only open for the ghost. Go through the door it stands at before it closes again. At the fifth door, do the opposite.',
      bonus: 'never miss a door', start: 1000, starts: [1000, 500, 300, 1200, 600], exits: [['stairs', 150], ['lift', 750], ['vent', 1350]], lockers: [], drones: 0, ghost: 'own', fresh: true, mirrored: true, lives: true,
      win: 'You did what it expected for so long that it stopped looking.',
      rules: {
        setup(g) { g.done = 0; g.starts = g.level.starts; },
        round(g) { const i = g.probs.indexOf(g.sure); g.mark = i; g.wait = 0; g.ghosts = [{ x: g.p.x, i, sealed: false }]; },
        tick(g, dt, x) {
          if (g.p.climb) return;
          const h = g.ghosts[0]; if (!run(h, g.options[h.i].x, pace(g) * dt)) return;
          if (g.done === 4) { h.sealed = true; return; }
          if ((g.wait += dt) > 2.4) { g.missed = true; g.wait = 0; h.x = g.from; g.p.x = g.from; x.sway(5); x.hurt('Too late. The door closed'); }
        },
        shut: (g, i) => g.done === 4 ? i === g.mark ? 'It expects you here. Betray it' : '' : i !== g.mark ? 'Only the ghost’s door opens' : '',
        exit(g, i, guessed, x) { g.done++; if (g.done === 5) { x.fooled('Betrayed!'); g.bonus = !g.missed; g.won = true; } else { x.toast(g.done === 4 ? 'Now do the opposite' : `Room ${g.done + 1} of 5`); x.beep(440 + g.done * 90, 0.2, 'triangle'); } },
        note: (g, h) => g.done === 4 ? 'It is sure you will follow' : g.wait ? `Closing: ${Math.max(1, Math.ceil(2.4 - g.wait))}` : 'Follow it',
        goal: g => g.done === 4 ? 'Betray it: use any other door' : `Follow the ghost. Left and right are swapped. Room ${g.done + 1} of 5`,
        marks: g => g.done === 4 ? [0, 1, 2].filter(i => i !== g.mark) : [g.mark]
      }
    },
    {
      id: 11, side: [[0, 450, 'aid']], forced: true, time: 'noon', name: 'Do not blink', goal: 'Reach the yellow door. Never move while the eye is open.',
      how: 'One big camera watches the whole floor. It opens and closes. When it is open, it sees anything that moves, so stand still. A drone is on patrol too: hide in a locker if it comes while you are frozen.',
      bonus: 'do it without losing a life', start: 40, exits: [['vent', 600], ['lift', 1050], ['stairs', 1350]], lockers: [[0, 300], [0, 750], [0, 900]], drones: 1, at: [700], ghost: 'none',
      win: 'It looked straight at you, and saw furniture.',
      rules: {
        setup(g) { g.eye = 0; g.next = 2.4; },
        // eye: seconds into the cycle. It is shut until next, opens for 0.7 seconds, then watches for 1.4.
        tick(g, dt, x) {
          const was = g.eye; g.eye += dt; const shut = g.next, open = shut + 0.7;
          if (was < shut && g.eye >= shut) x.beep(300, 0.6, 'triangle', 900);
          if (was < open && g.eye >= open) x.beep(120, 0.3, 'sawtooth', 100);
          if (g.eye > open + 0.12 && g.p.moving && !g.p.hidden && !g.p.climb && !g.p.safe) { g.touched = true; x.hurt('It saw you move'); }
          if (g.eye > open + 1.4) { g.eye = 0; g.next = 1.3 + Math.random() * 1.5; }
        },
        shut: (g, i) => i !== 2 ? 'Locked. Use the yellow door' : '',
        exit(g) { g.bonus = !g.touched; g.won = true; },
        goal: g => g.eye < g.next ? 'Eye closed: run' : g.eye < g.next + 0.7 ? 'It is opening...' : 'FREEZE',
        marks: () => [2],
        draw(c, g, A) {
          const k = Math.max(0, Math.min(1, (g.eye - g.next) / 0.7)), x = Math.max(120, Math.min(1380, g.p.x)), y = A.y - 178, on = k === 1;
          if (on) { c.fillStyle = '#ff3344'; c.globalAlpha = 0.2; c.fillRect(0, A.y - 108, 1500, 108); c.beginPath(); c.moveTo(x, y); c.lineTo(x - 420, A.y - 108); c.lineTo(x + 420, A.y - 108); c.fill(); c.globalAlpha = 1; }
          c.fillStyle = '#1b2f42'; c.beginPath(); c.ellipse(x, y, 66, 38, 0, 0, 7); c.fill();
          c.save(); c.beginPath(); c.ellipse(x, y, 56, Math.max(1.5, 29 * k), 0, 0, 7); c.fillStyle = '#fff'; c.fill(); c.clip(); c.fillStyle = on ? '#ff3344' : '#ff8a6a'; A.dot(c, x, y, 21); c.fillStyle = '#1b0610'; A.dot(c, x, y, 9); c.restore();
        }
      }
    },
    {
      id: 12, side: [[0, 1050, 'aid']], forced: true, time: 'twilight', name: 'Echoes', goal: 'Cross the floor four times without touching your past.',
      how: 'The AI replays every crossing you make. Your old selves walk the same floor again, a moment behind you or straight at you. If one touches you, you lose a life. Hide in a locker and let it pass.',
      bonus: 'never touch an echo', start: 40, starts: [40, 1460, 40, 1460], exits: [['stairs', 150], ['vent', 750], ['lift', 1350]], lockers: [[0, 300], [0, 600], [0, 900], [0, 1200]], drones: 0, ghost: 'none', lives: true,
      win: 'Four crossings, and not even you could stop you.',
      rules: {
        setup(g) { g.tapes = []; g.done = 0; },
        round(g) { g.tape = []; g.rt = 0; },
        tick(g, dt, x) {
          if (g.p.climb) return; g.rt += dt;
          while (g.tape.length < g.rt * 30) g.tape.push([g.p.x, g.p.hidden, g.p.dir]);
          for (const e of this.echoes(g)) if (!e[1] && !g.p.hidden && !g.p.safe && near(e[0], g.p.x, 26)) { g.touched = true; x.hurt('You ran into yourself'); break; }
        },
        // Where every old self is now. They start 2.5 seconds after you do.
        echoes(g) { const k = Math.floor((g.rt - 2.5) * 30); return k < 0 ? [] : g.tapes.map(t => t[k]).filter(Boolean); },
        shut: (g, i) => i !== (g.done % 2 ? 0 : 2) ? 'Wrong side. Use the yellow door' : '',
        exit(g, i, guessed, x) { g.tapes.push(g.tape); g.done++; x.toast(`Crossed: ${left(g.done, 4)}`); x.beep(400 + g.done * 100, 0.2, 'triangle'); if (g.done >= 4) { g.bonus = !g.touched; g.won = true; } },
        goal: g => `Get to the yellow door. Crossing ${left(Math.min(4, g.done + 1), 4)}`,
        marks: g => [g.done % 2 ? 0 : 2],
        draw(c, g, A) { if (!g.p.climb) for (const e of this.echoes(g)) if (e[1]) { c.fillStyle = '#ff6a72'; A.dot(c, e[0] - 4, A.y - 44, 2.5); A.dot(c, e[0] + 5, A.y - 44, 2.5); } else A.figure(e[0], '#ff6a72', 0.8, e[2], true); }
      }
    },
    {
      id: 13, time: 'storm', name: 'High water', goal: 'Climb to floor 6 before the reflection drowns you.',
      how: 'The red water is rising, floor by floor. The ghost still races you to the exits and seals the one it reaches. Hold the arrow to break a seal, but that costs time. Bluff to send the ghost the wrong way.',
      bonus: 'get there within 24 seconds', start: 750, exits: [['stairs', 300], ['lift', 1050], ['vent', 1350]], floors: 7, drones: 6, at: [150, 1300, 200, 1200, 300, 1100], bluffs: 3, ghost: 'race', up: true,
      fail: { drowned: ['The water caught you', 'You are part of the reflection now.'] }, win: 'Above the water, the sky is still real.',
      rules: {
        setup(g) { g.water = -1; },
        tick(g, dt, x) { g.water += dt / 5; const at = g.p.floor + (g.p.climb ? g.p.climb.dir * g.p.climb.t / g.p.climb.len : 0); if (g.water > at + 0.42) x.lose('drowned'); },
        floor(g, x) { if (g.p.floor === 6) { g.bonus = g.clock <= 24; x.win(); } },
        goal: g => `Floor ${g.p.floor} of 6. ${g.water > g.p.floor - 0.35 ? 'The water is at your feet!' : 'The water is rising'}`,
        draw(c, g, A) {
          const y = A.floorY(0) - g.water * 108; if (g.water < 0) return;
          c.fillStyle = '#8e2f49'; c.globalAlpha = 0.72; c.beginPath(); c.moveTo(0, A.floorY(0) + 20); for (let x = 0; x <= 1500; x += 30) c.lineTo(x, y + Math.sin(x * 0.02 + A.t * 3) * 3); c.lineTo(1500, A.floorY(0) + 20); c.fill();
          c.globalAlpha = 1; c.strokeStyle = '#ffb0b4'; c.lineWidth = 2.5; c.beginPath(); for (let x = 0; x <= 1500; x += 30) c.lineTo(x, y + Math.sin(x * 0.02 + A.t * 3) * 3); c.stroke();
        }
      }
    },
    {
      id: 14, side: [[0, 900, 'aid']], forced: true, time: 'golden', name: 'In character', goal: 'Walk the cleaner’s round from memory.',
      how: 'The AI knows the cleaner’s route by heart. Wear the cleaner’s jacket and use the same doors in the same order, and it will not look twice. Watch the round first, then repeat it. There are three rounds: three doors, then four, then five. A wrong door costs a life.',
      bonus: 'make no mistakes', start: 525, exits: [['stairs', 300], ['lift', 750], ['vent', 1200]], lockers: [], drones: 0, ghost: 'none', coat: '#8fa3c8', lives: true,
      win: 'It wished you a good evening.',
      rules: {
        setup(g) { g.stage = 0; this.deal(g); },
        deal(g) { g.seq = []; while (g.seq.length < g.stage + 3) { const i = Math.floor(Math.random() * 3), n = g.seq.length; if (n < 2 || g.seq[n - 1] !== i || g.seq[n - 2] !== i) g.seq.push(i); } this.replay(g); },
        replay(g) { g.at = 0; g.show = 0; },
        tick(g, dt, x) { if (g.show === null || g.p.climb) return; const k = Math.floor(g.show / 0.95); g.show += dt; if (Math.floor(g.show / 0.95) !== k || !k && g.show === dt) { const i = g.seq[Math.floor(g.show / 0.95)]; if (i !== undefined) x.beep([330, 440, 587][i], 0.35, 'triangle'); } if (g.show >= g.seq.length * 0.95) { g.show = null; x.toast('Your turn. Same doors, same order'); } },
        shut: g => g.show !== null ? 'Watch the whole round first' : '',
        exit(g, i, guessed, x) {
          if (i !== g.seq[g.at]) { g.slipped = true; this.replay(g); x.sway(5); return x.hurt('The cleaner never goes there. Watch again'); }
          x.beep([330, 440, 587][i], 0.35, 'triangle'); g.at++;
          if (g.at < g.seq.length) return x.toast(`Right: ${left(g.at, g.seq.length)}`);
          if (++g.stage === 3) { g.bonus = !g.slipped; g.won = true; } else { x.fooled('Perfect. Now a longer round'); this.deal(g); }
        },
        goal: g => g.show !== null ? `Watch: round ${left(g.stage + 1, 3)}` : `Your turn: door ${left(g.at + 1, g.seq.length)}`,
        marks: g => g.show !== null ? [g.seq[Math.floor(g.show / 0.95)]].filter(i => i !== undefined && g.show % 0.95 < 0.75) : [],
        draw(c, g, A) { if (g.show === null || g.p.climb) return; const n = Math.floor(g.show / 0.95), i = g.seq[n]; if (i !== undefined && g.show % 0.95 < 0.75) { A.friend(g.options[i].x); A.later(String(n + 1), g.options[i].x, A.y - 96); } }
      }
    },
    {
      id: 15, side: [[0, 1200, 'aid']], forced: true, time: 'night', name: 'Pied piper', goal: 'Gather five drones and destroy them all with the EMP.',
      how: 'These drones are blind, but they hear your footsteps and fly to the sound. If one touches you, you lose a life. Your EMP only reaches the ring around you. Make noise, hide in a locker, and wait until they crowd around it. Then step out and fire at once.',
      bonus: 'get all five with one blast', start: 750, exits: [['stairs', 450], ['lift', 1050], ['vent', 1350]], lockers: [[0, 600], [0, 900]], drones: 5, at: [90, 260, 1180, 1300, 1430], ghost: 'none', emps: 2, swarm: true,
      fail: { empty: ['Out of EMPs', 'Some of the drones are still listening.'] }, win: 'Five drones, and they all came when you called.',
      rules: {
        setup(g) { g.shots = 0; for (const d of g.drones) d.calm = 9; },
        tick(g, dt, x) {
          const p = g.p, loud = p.moving && !p.hidden && !p.climb; g.loud = loud;
          if (g.p.hidden) g.was = true; else if (g.was) { g.was = false; p.safe = Math.max(p.safe, 1.1); }
          if (g.over && (g.over -= dt) <= 0) return g.drones.every(d => d.dead) ? (g.bonus = g.shots === 1, x.win()) : x.lose('empty');
          g.drones.forEach((d, i) => {
            if (d.dead) { d.fall = Math.min(1, d.fall + dt * 3); return; }
            if (loud && Math.abs(p.x - d.x) < 560) { d.heard = p.x; d.calm = 0; } else d.calm += dt;
            const to = d.calm < 7 ? d.heard + (i - 2) * 16 : g.level.at[i] + Math.sin(g.t + i) * 30;
            d.see = d.calm < 1 ? 0.4 : 0; if (Math.abs(to - d.x) > 3) { d.dir = Math.sign(to - d.x); d.x += d.dir * (95 + i * 9) * dt; }
            if (!p.hidden && !p.safe && !p.climb && near(d.x, p.x, 24)) { g.touched = true; x.hurt('One of them found you'); }
          });
        },
        emp(g, x) {
          const hit = g.drones.filter(d => !d.dead && near(d.x, g.p.x, 130)); for (const d of hit) { d.dead = true; d.see = 0; g.downed++; }
          g.shots++; const all = g.drones.every(d => d.dead), n = g.drones.filter(d => d.dead).length;
          if (hit.length) x.fooled(`${left(n, 5)} drones down`); else x.toast('Nothing in range', true);
          if (all || !g.emps) g.over = 1;
        },
        shut: () => 'Destroy the drones first',
        exit() {},
        goal: g => { const n = g.drones.filter(d => !d.dead && near(d.x, g.p.x, 130)).length; return `In EMP range: ${n}. Destroyed: ${left(g.drones.filter(d => d.dead).length, 5)}`; },
        draw(c, g, A) { c.strokeStyle = '#ffe14a'; c.lineWidth = 2.5; c.globalAlpha = 0.6; c.setLineDash([6, 8]); A.rect(c, g.p.x - 130, A.y - 92, 260, 90, 30); c.stroke(); c.setLineDash([]); if (g.loud) for (let k = 0; k < 3; k++) { const r = 40 + ((A.t * 220 + k * 90) % 270); c.globalAlpha = 0.35 * (1 - r / 310); c.beginPath(); c.ellipse(g.p.x, A.y - 4, r, 9, 0, 0, 7); c.stroke(); } c.globalAlpha = 1; }
      }
    },
    {
      id: 16, side: [[0, 600, 'notes']], time: 'aurora', name: 'It remembers', goal: 'Make seven route choices. Let it guess no more than two.',
      how: 'The AI has been taking notes since you first walked in. This guess is built on all of it: every route you chose, in every level. It writes the guess down in secret. Pause to read what it believes about you, then be someone else.',
      bonus: 'let it guess only one, or none', start: 750, exits: [['stairs', 450], ['lift', 1050], ['vent', 1350]], choices: 7, allowed: 2, lockers: [], drones: 0, memory: true,
      win: 'Everything it knew about you was true. Yesterday.'
    },
    {
      id: 17, side: [[0, 900, 'servers']], time: 'ember', name: 'The core', goal: 'Surprise it four times in a row to open the core.',
      how: 'Four rings protect the core. Every time you use a door it did not expect, one ring breaks. If it guesses right, all the rings grow back. It remembers everything, and it gets stronger while you think.',
      bonus: 'open the core with the AI below 35%', start: 750, exits: [['stairs', 300], ['lift', 1050], ['vent', 1350]], lockers: [], drones: 0, ghost: 'none', memory: true, secret: true,
      win: 'The core is open, and it is empty. It saw you coming and moved.',
      rules: {
        setup(g) { g.rings = 0; g.world.stations = [{ id: 'core', name: 'Core', verb: 'open', floor: 0, x: 600 }]; },
        exit(g, i, guessed, x) {
          if (guessed) { g.rings = 0; x.sway(10); x.beep(180, 0.3, 'sawtooth', 90); return x.toast('It knew. The rings grow back', true); }
          g.rings++; x.sway(-4); x.fooled(g.rings < 4 ? `Ring broken: ${left(g.rings, 4)}` : 'The core is open'); if (g.rings === 4) { g.bonus = g.si < 35; g.won = true; }
        },
        goal: g => g.rings === 4 ? 'The core is open' : `Rings broken: ${left(g.rings, 4)}. Use a door it does not expect`,
        draw(c, g, A) { c.lineCap = 'round'; for (let k = g.rings; k < 4; k++) { c.strokeStyle = ['#ffffff', '#ffe14a', '#ff8a3c', '#ff4a5c'][k]; c.lineWidth = 5; const a = A.t * (k % 2 ? -0.8 : 0.6) + k; for (const o of [0, 3.14]) { c.beginPath(); c.arc(600, A.y - 46, 28 + k * 8, a + o, a + o + 2.5); c.stroke(); } } }
      }
    }
  ];
  if (node) module.exports = { LATE }; else root.Levels.push(...LATE);
})(globalThis);
