const test = require('node:test'), assert = require('node:assert');
const { Model, insight } = require('../src/model.js');
const World = require('../src/world.js');

const optionsOn = (w, floor, goal) => w.exits.filter(e => e.low === floor || e.low === floor - 1)
  .map(e => { const dir = e.low === floor ? 1 : -1; return { type: e.type, x: e.x, dir, toward: Math.sign(goal - floor) === dir }; });

test('every layout is complete and nothing overlaps', () => {
  for (let i = 0; i < 2000; i++) {
    const w = World.build();
    assert.equal(w.exits.length, 18);
    assert.equal(w.stations[3].floor, World.FLOORS - 1);
    for (let f = 0; f < World.FLOORS; f++) {
      const xs = [...w.exits.filter(e => e.low === f || e.low === f - 1), ...w.stations.filter(s => s.floor === f), ...w.lockers.filter(l => l.floor === f)].map(o => o.x);
      assert.ok(xs.every(Number.isFinite));
      assert.equal(new Set(xs).size, xs.length);
      assert.equal(w.lockers.filter(l => l.floor === f).length, 2);
    }
  }
});

test('it learns a habit and is lost against random play', () => {
  const play = pick => {
    const m = new Model(); let hits = 0; const N = 200;
    for (let i = 0; i < N; i++) {
      const o = optionsOn(World.build(), 0, 3), from = 40 + Math.random() * 1400;
      const p = m.predict(o, from, World.W), c = pick(o);
      if (p.indexOf(Math.max(...p)) === c) hits++;
      m.learn(o, c, from, World.W);
    }
    return hits / N;
  };
  const vents = play(o => o.findIndex(e => e.type === 'vent')), random = play(o => Math.floor(Math.random() * o.length));
  assert.ok(vents > 0.85, 'vent habit ' + vents);
  assert.ok(random < 0.5, 'random ' + random);
});

test('predictable choices help the AI and surprises hurt it', () => {
  const o = [{ dir: 1 }, { dir: 1 }, { dir: 1 }];
  assert.ok(insight(o, [0.8, 0.1, 0.1], 0) > 0);
  assert.ok(insight(o, [0.8, 0.1, 0.1], 1) < 0);
});

const { LATE } = require('../src/late-levels.js'), { FINAL } = require('../src/final-levels.js'), LEVELS = [...require('../src/levels.js').LEVELS, ...LATE, ...FINAL];
test('levels keep their fixed ground-floor exits', () => {
  for (const l of LEVELS) for (let i = 0; i < 300; i++) {
    const w = World.build(Math.random, l.exits);
    assert.deepEqual(w.exits.slice(0, 3).map(e => [e.type, e.x]), l.exits);
    assert.equal(w.exits.length, 18);
    assert.ok(w.exits.every(e => Number.isFinite(e.x)));
  }
});

test('level 2: any exit can become a habit in a fair number of rounds', () => {
  const l = LEVELS[1];
  for (let pick = 0; pick < 3; pick++) {
    const m = new Model(), o = l.exits.map(([type, x]) => ({ type, x, dir: 1, toward: true }));
    const at = {};
    for (let r = 0; r < 12; r++) {
      const p = m.predict(o, l.start, World.W);
      for (const k of [l.sure, l.verySure]) if (p[pick] >= k && !(k in at)) at[k] = r;
      m.learn(o, pick, l.start, World.W);
    }
    console.log(l.exits[pick][0], JSON.stringify(at));
    assert.ok(at[l.sure] >= 2 && at[l.sure] <= 5 && at[l.verySure] <= 7);
  }
});

test('nothing on a level floor stands in the same place', () => {
  for (const l of LEVELS) for (let f = 0; f < (l.floors || 1); f++) {
    if (!l.lockers) continue;
    const xs = [...l.exits.map(e => e[1]), ...l.lockers.filter(k => k[0] === f).map(k => k[1])];
    if (l.power && f === 0) xs.push(l.power);
    if (l.card && f === 1) xs.push(l.card);
    assert.equal(new Set(xs).size, xs.length, l.name);
  }
});

test('level 6: random play has a fair chance, habits do not', () => {
  const l = LEVELS[5], wins = pick => {
    let won = 0; const N = 1500;
    for (let n = 0; n < N; n++) {
      const m = new Model(), o = l.exits.map(([type, x]) => ({ type, x, dir: 1, toward: true })); let hits = 0;
      for (let r = 0; r < l.choices; r++) { const p = m.predict(o, l.start, World.W), c = pick(r); if (p[c] === Math.max(...p)) hits++; m.learn(o, c, l.start, World.W); }
      if (hits <= l.allowed) won++;
    }
    return won / N;
  };
  const random = wins(() => Math.floor(Math.random() * 3)), same = wins(() => 1), cycle = wins(r => r % 3);
  console.log(JSON.stringify({ random, same, cycle }));
  assert.ok(random > 0.3 && random < 0.7); assert.equal(same, 0);
});

const Prompts = require('../src/prompts.js');
test('level 7: the prompt is accepted however it is typed, and near misses are counted', () => {
  for (const a of Prompts.WORDS[0]) for (const b of Prompts.WORDS[1]) for (const c of Prompts.WORDS[2]) {
    const w = [a, b, c], all = t => Prompts.check(t, w).every(Boolean);
    assert.ok(all(Prompts.sentence(w)));
    assert.ok(all(`  ${a.word.toUpperCase()} ${b.word}, ${c.word}. `));
    assert.deepEqual(Prompts.check(`${a.word} behind the banana until ${c.word}`, w), [true, false, true]);
    assert.ok(!all('') && !all(a.word));
    for (const k of w) assert.ok(!k.lead.toLowerCase().includes(k.word), k.word);
  }
});

test('every level has a time of day that exists', () => {
  globalThis.World = World; require('../src/art.js');
  const shape = Object.keys(globalThis.Art.TIMES.dusk).sort();
  for (const [name, t] of Object.entries(globalThis.Art.TIMES)) for (const k of shape) assert.ok(t[k], name + ' ' + k);
  for (const l of LEVELS) assert.ok(globalThis.Art.TIMES[l.time], l.name);
});

const Music = require('../src/music.js');
test('the score stays in D minor, answers itself in reflection and gets busier with tension', () => {
  const steps = Music.BAR * Music.PASS * Music.FORM.length, count = tension => {
    let n = 0;
    for (let i = 0; i < steps; i++) for (const k of Music.notesAt(i, tension)) {
      n++; assert.ok(k.vol > 0 && k.len > 0);
      if (k.note) assert.ok([0, 2, 3, 5, 7, 8, 10].includes((k.note - 62 + 120) % 12), k.voice + ' ' + k.note);
    }
    return n;
  };
  assert.ok(count(0) < count(0.5) && count(0.5) < count(1));
  for (const call of Music.CALLS) assert.deepEqual(Music.mirror(Music.mirror(call)).map(n => n[1]), call.map(n => n[1]));
});

test('later levels are numbered in order and can be played', () => {
  LEVELS.forEach((l, i) => assert.equal(l.id, i + 1));
  for (const l of [...LATE, ...FINAL]) {
    assert.ok(l.name && l.goal && l.how && l.bonus && l.win, l.name);
    assert.ok(l.rules || l.choices, l.name);
    if (l.drones) assert.equal(l.at.length, l.drones, l.name);
    if (l.rules) assert.ok(l.rules.goal && (l.rules.exit || l.rules.floor), l.name);
  }
});

test('what it learned in earlier levels makes it better at guessing you', () => {
  const o = [['stairs', 450], ['lift', 1050], ['vent', 1350]].map(([type, x]) => ({ type, x, dir: 1, toward: true })), ways = [1, 1, 2]; // lift, lift, vent
  const teacher = new Model(); for (let r = 0; r < 40; r++) teacher.learn(o, ways[r % 3], 750, World.W);
  const hits = m => { let n = 0; for (let r = 0; r < 9; r++) { const p = m.predict(o, 750, World.W), c = ways[(r + 1) % 3]; if (p[c] === Math.max(...p)) n++; m.learn(o, c, 750, World.W); } return n; };
  const fresh = hits(new Model()), half = hits(teacher.recall(0.5)), full = hits(teacher.recall(1));
  console.log(JSON.stringify({ fresh, half, full }));
  assert.ok(full > fresh && half >= fresh);
  assert.deepEqual(teacher.recall(0).w, new Model().w);
});

test('the back corridor always connects, and nothing in it overlaps', () => {
  for (const [floors, deep] of [[World.FLOORS, [1, 3]], [3, [1]]]) for (let i = 0; i < 400; i++) {
    const w = World.build(); if (floors === 3) { w.exits = w.exits.filter(e => e.low < 2); w.stations = [0, 1, 2].map(f => { const used = w.exits.filter(e => e.low === f || e.low === f - 1).map(e => e.x); return { id: 'screen', floor: f, x: World.SLOTS.find(x => !used.includes(x) && (f || x > 600)) }; }); }
    const back = World.deepen(w, floors, deep); assert.ok(back);
    assert.ok(back.passages.length >= Math.min(floors, 5));
    [w, back].forEach((s, z) => { for (let f = 0; f < floors; f++) {
      const xs = [...s.exits.filter(e => e.low === f || e.low === f - 1), ...s.passages.filter(d => d.floor === f), ...s.lockers.filter(l => l.floor === f), ...s.stations.filter(q => (q.z || 0) === z && q.floor === f)].map(o => o.x);
      assert.ok(xs.every(Number.isFinite)); assert.equal(new Set(xs).size, xs.length);
    } });
    deep.forEach(k => assert.equal(w.stations[k].z, 1));
  }
});

test('long floors: two far-apart switches for each system, one in each corridor', () => {
  for (let i = 0; i < 300; i++) {
    const w = World.build(Math.random, null, World.WIDE), back = World.deepen(w, World.FLOORS, [1, 3, 5, 6], Math.random, World.WIDE); assert.ok(back);
    assert.deepEqual(w.stations.map(s => s.id), ['cooling', 'cooling', 'power', 'power', 'data', 'data', 'core']);
    for (const k of [0, 2, 4]) { const [a, b] = [w.stations[k], w.stations[k + 1]]; assert.equal(a.floor, b.floor); assert.ok(Math.abs(a.x - b.x) >= 900); assert.equal((a.z || 0) + (b.z || 0), 1); }
    [w, back].forEach((s, z) => { for (let f = 0; f < World.FLOORS; f++) {
      const xs = [...s.exits.filter(e => e.low === f || e.low === f - 1), ...s.passages.filter(d => d.floor === f), ...s.lockers.filter(l => l.floor === f), ...s.stations.filter(q => (q.z || 0) === z && q.floor === f)].map(o => o.x);
      assert.ok(xs.every(x => x >= 150 && x <= World.WIDE - 150)); assert.equal(new Set(xs).size, xs.length);
    } });
  }
});

const Rooms = require('../src/rooms.js'), Plan = require('../src/plan.js');
const building = l => {
  const width = l ? Math.max(World.W, l.width || World.W) : World.WIDE, floors = l ? l.floors || 1 : World.FLOORS, w = World.build(Math.random, l && l.exits, width);
  if (l) { w.exits = w.exits.filter(e => e.low < Math.max(1, floors - 1)); w.stations = []; if (l.lockers) w.lockers = l.lockers.map(([floor, x]) => ({ floor, x })); if (l.power) w.stations = [{ id: 'power', floor: 0, x: l.power }]; if (l.card) w.stations = [{ id: 'card', floor: 1, x: l.card }]; }
  if (l && l.roam) w.stations = [0, 1, 2].map(f => { const used = [...w.exits.filter(e => e.low === f || e.low === f - 1), ...w.lockers.filter(k => k.floor === f)].map(e => e.x); return { id: 'screen', floor: f, x: World.slotsFor(width).find(x => x > 150 && !used.includes(x)) }; });
  const back = (!l || l.deep) && World.deepen(w, floors, l ? l.deep : [1, 3, 5, 6], Math.random, width), worlds = back ? [w, back] : [w];
  Rooms.place(worlds, l, floors); return { worlds, floors, width: l ? l.width || World.W : width };
};
const onFloor = (w, f, z) => [...w.exits.filter(e => e.low === f || e.low === f - 1), ...(w.passages || []).filter(d => d.floor === f), ...w.lockers.filter(k => k.floor === f), ...w.rooms.filter(r => r.floor === f), ...w.stations.filter(s => !s.room && s.floor === f && (s.z || 0) === z)];

test('from level 4 there are rooms, and no two doors share a place', () => {
  for (const l of [...LEVELS, null]) for (let i = 0; i < 60; i++) {
    const { worlds, floors } = building(l), n = worlds.reduce((s, w) => s + w.rooms.length, 0);
    if (l && (l.id < 4 || l.id === 18)) assert.equal(n, 0); else assert.ok(n > 0, 'no rooms in level ' + (l ? l.id : 'heist'));
    worlds.forEach((w, z) => { for (let f = 0; f < floors; f++) { const xs = onFloor(w, f, z).map(o => o.x); assert.equal(new Set(xs).size, xs.length, `level ${l && l.id} floor ${f}`); } });
    if (!l) assert.ok(worlds[0].stations.every(s => s.room && worlds[s.z || 0].rooms.includes(s.room)));
  }
});

test('everything in a room can be reached and told apart on any screen', () => {
  for (const wide of [330, 549, 720, 1500]) for (let x = 150; x <= 2250; x += 150) for (const more of [{ find: true }, { station: {}, lockers: 1 }, { lockers: 2 }, {}]) {
    const L = Math.max(0, Math.min(2400 - wide, x - wide / 2)), q = Rooms.layout({ x, floor: 0, lockers: 0, ...more }, L, L + wide), at = [x, ...(q.main === null ? [] : [q.main]), ...q.lockers.map(k => k.x)].sort((a, b) => a - b);
    assert.ok(at[0] >= L + 24 && at.at(-1) <= L + wide - 24, `${wide} ${x} ${at}`);
    for (let i = 1; i < at.length; i++) assert.ok(at[i] - at[i - 1] >= 60, `${wide} ${x} ${JSON.stringify(more)} ${at}`);
  }
});

test('the floor plan shows every door in the building, and its rooms never overlap', () => {
  for (const l of [...LEVELS.filter(l => l.id > 3), null]) for (let i = 0; i < 25; i++) {
    const { worlds, floors, width } = building(l);
    for (let f = 0; f < floors; f++) {
      const rows = worlds.map(w => ({ exits: w.exits.filter(e => e.low === f || e.low === f - 1), rooms: w.rooms.filter(r => r.floor === f), lockers: [] })), passages = (worlds[0].passages || []).filter(d => d.floor === f);
      const m = Plan.layout({ width, floor: f, deep: worlds.length > 1, rows, passages });
      for (const row of rows) { for (const r of row.rooms) assert.equal(m.cells.filter(q => q.room === r).length, 1); for (const e of row.exits) assert.equal(m.cells.filter(q => q.exit === e).length, 1); }
      assert.equal(m.cells.filter(q => q.kind === 'pass').length, passages.length);
      for (const q of m.cells) { assert.ok(q.x >= -0.01 && q.x + q.w <= m.w + 0.01 && q.w > 0 && q.h > 0); if (q.door !== undefined) assert.ok(q.door > q.x && q.door < q.x + q.w); }
      const box = [...m.cells, ...m.halls]; for (let a = 0; a < box.length; a++) for (let b = a + 1; b < box.length; b++) { const p = box[a], q = box[b]; assert.ok(p.x + p.w <= q.x + 0.01 || q.x + q.w <= p.x + 0.01 || p.y + p.h <= q.y + 0.01 || q.y + q.h <= p.y + 0.01, `floor ${f}`); }
    }
  }
});
