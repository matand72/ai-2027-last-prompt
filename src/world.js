// Facility layout: seven floors, three exits between each pair of floors.
(function (root) {
  const W = 1500, FLOOR_H = 108, FLOORS = 7, SEAM = FLOORS * FLOOR_H + 32; // SEAM: where the building ends and the mirror strip begins
  const SLOTS = [150, 300, 450, 600, 750, 900, 1050, 1200, 1350];
  const floorY = f => SEAM - 10 - f * FLOOR_H;
  const SYSTEMS = [
    { id: 'cooling', name: 'Cooling', verb: 'Shut off the cooling' },
    { id: 'power', name: 'Power', verb: 'Cut the power' },
    { id: 'data', name: 'Data feed', verb: 'Poison the data feed' },
    { id: 'core', name: 'Core', verb: 'Reach the core' }
  ];

  function shuffle(a, rnd) {
    a = a.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  // ground: optional fixed ground-floor exits, [[type, x], ...]
  function build(rnd = Math.random, ground) {
    const free = Array.from({ length: FLOORS }, () => shuffle(SLOTS, rnd));
    const take = (f, x) => { free[f] = free[f].filter(v => v !== x); };
    const exits = [];
    for (let g = 0; g < FLOORS - 1; g++) {
      const both = free[g].filter(x => free[g + 1].includes(x));
      // One exit from each third of the building where possible, so routes really differ.
      const picks = g === 0 && ground ? ground.map(e => e[1]) : [];
      for (const [lo, hi] of [[0, 500], [500, 1000], [1000, 1500]]) {
        const x = picks.length < 3 && both.find(v => v >= lo && v < hi && !picks.includes(v));
        if (x) picks.push(x);
      }
      for (const x of both) if (picks.length < 3 && !picks.includes(x)) picks.push(x);
      (g === 0 && ground ? ground.map(e => e[0]) : shuffle(['stairs', 'lift', 'vent'], rnd)).forEach((type, i) => {
        exits.push({ id: exits.length, type, x: picks[i], low: g });
        take(g, picks[i]); take(g + 1, picks[i]);
      });
    }
    // Each route takes about ten exits and always ends at the core on the top floor.
    const route = [[2, 5, 3, 6], [3, 1, 4, 6], [1, 4, 2, 6]][Math.floor(rnd() * 3)];
    const stations = SYSTEMS.map((s, i) => ({ ...s, floor: route[i], x: free[route[i]].shift(), done: false }));
    const lockers = free.flatMap((xs, floor) => xs.slice(0, 2).map(x => ({ floor, x })));
    return { exits, stations, lockers };
  }

  // Gives the building depth: a second slice behind the front one, with its own exits and lockers,
  // and doors that lead between the two. Stations are shared by both slices; z says which one they are in.
  // floors: how many are used. deep: indexes of the stations that move to the back.
  function deepen(front, floors, deep, rnd = Math.random) {
    const used = (exits, f) => exits.filter(e => e.low === f || e.low === f - 1).map(e => e.x);
    for (let tries = 0; tries < 500; tries++) {
      const exits = build(rnd).exits.filter(e => e.low < floors - 1), stations = front.stations.map((s, i) => ({ s, z: deep.includes(i) ? 1 : 0, x: s.x }));
      const free = [0, 1].map(z => Array.from({ length: floors }, (_, f) => shuffle(SLOTS.filter(x => !used(z ? exits : front.exits, f).includes(x) && !(f === 0 && x === 150)), rnd)));
      let ok = true;
      for (const q of stations) { const list = free[q.z][q.s.floor]; if (!q.z) { free[0][q.s.floor] = list.filter(x => x !== q.x); continue; } q.x = list.pop(); if (q.x === undefined) ok = false; }
      const passages = [];
      for (let f = 0; f < floors; f++) { const x = free[0][f].find(v => free[1][f].includes(v)); if (x === undefined) continue; passages.push({ type: 'door', door: true, x, floor: f }); for (const z of [0, 1]) free[z][f] = free[z][f].filter(v => v !== x); }
      if (!ok || passages.length < Math.min(floors, 5)) continue;
      for (const q of stations) { q.s.z = q.z; q.s.x = q.x; }
      const lockers = z => free[z].flatMap((xs, floor) => xs.slice(0, 2).map(x => ({ floor, x })));
      front.passages = passages; front.lockers = [...lockers(0), ...front.lockers.filter(l => l.floor >= floors)];
      return { exits, passages, lockers: lockers(1), stations: front.stations };
    }
    return null;
  }

  const api = { W, FLOOR_H, FLOORS, SEAM, SLOTS, floorY, build, deepen };
  if (typeof module !== 'undefined') module.exports = api; else root.World = api;
})(globalThis);
