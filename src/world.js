// Facility layout: four floors, three exits between each pair of floors.
(function (root) {
  const W = 1500, FLOOR_H = 92, FLOORS = 4, SEAM = 400;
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

  function build(rnd = Math.random) {
    const free = Array.from({ length: FLOORS }, () => shuffle(SLOTS, rnd));
    const take = (f, x) => { free[f] = free[f].filter(v => v !== x); };
    const exits = [];
    for (let g = 0; g < FLOORS - 1; g++) {
      const both = free[g].filter(x => free[g + 1].includes(x));
      // One exit from each third of the building where possible, so routes really differ.
      const picks = [];
      for (const [lo, hi] of [[0, 500], [500, 1000], [1000, 1500]]) {
        const x = both.find(v => v >= lo && v < hi && !picks.includes(v));
        if (x !== undefined) picks.push(x);
      }
      for (const x of both) if (picks.length < 3 && !picks.includes(x)) picks.push(x);
      shuffle(['stairs', 'lift', 'vent'], rnd).forEach((type, i) => {
        exits.push({ id: exits.length, type, x: picks[i], low: g });
        take(g, picks[i]); take(g + 1, picks[i]);
      });
    }
    // Consecutive targets are always at least two floors apart.
    const route = rnd() < 0.5 ? [2, 0, 3, 1] : [1, 3, 0, 2];
    const stations = SYSTEMS.map((s, i) => ({ ...s, floor: route[i], x: free[route[i]].shift(), done: false }));
    const lockers = free.flatMap((xs, floor) => xs.slice(0, 2).map(x => ({ floor, x })));
    return { exits, stations, lockers };
  }

  const api = { W, FLOOR_H, FLOORS, SEAM, SLOTS, floorY, build };
  if (typeof module !== 'undefined') module.exports = api; else root.World = api;
})(globalThis);
