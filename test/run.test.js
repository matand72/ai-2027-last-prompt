const test = require('node:test'), assert = require('node:assert');
const { Model, insight } = require('../src/model.js');
const World = require('../src/world.js');

const optionsOn = (w, floor, goal) => w.exits.filter(e => e.low === floor || e.low === floor - 1)
  .map(e => { const dir = e.low === floor ? 1 : -1; return { type: e.type, x: e.x, dir, toward: Math.sign(goal - floor) === dir }; });

test('every layout is complete and nothing overlaps', () => {
  for (let i = 0; i < 2000; i++) {
    const w = World.build();
    assert.equal(w.exits.length, 9);
    for (let f = 0; f < 4; f++) {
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
