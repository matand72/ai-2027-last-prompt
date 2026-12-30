// Single rooms. A door in a corridor leads into a room that fills the whole row of the screen.
// The corridor carries on outside while you are in there: a room only covers it.
(function (root) {
  // name, colours (wall from top to bottom, dark, light), and what the furniture looks like.
  const KINDS = {
    plant: ['Cooling plant', ['#0f3a44', '#3d8b90'], '#06191e', '#9ff0ff', 'fans'],
    power: ['Power room', ['#3b2a10', '#9a6a26'], '#1a1005', '#ffd27a', 'boxes'],
    servers: ['Server hall', ['#12213d', '#3a6187'], '#0a1322', '#8fd8ff', 'racks'],
    core: ['The core', ['#2b0f3a', '#7a2f7f'], '#12051a', '#ffb0f0', 'racks'],
    security: ['Security', ['#26263f', '#66648f'], '#0e0e1b', '#c9c6ff', 'screens'],
    lab: ['Laboratory', ['#173b3a', '#5f9e90'], '#08191a', '#bdf5dc', 'benches'],
    archive: ['Archive', ['#3a2614', '#94673c'], '#190f06', '#ffd9a0', 'shelves'],
    control: ['Control room', ['#1b2347', '#4c5ea5'], '#0a0e20', '#b8c8ff', 'screens'],
    storage: ['Storage', ['#15382c', '#4f8f6c'], '#07190f', '#b6f0c9', 'shelves'],
    office: ['Office', ['#4a3040', '#a97a78'], '#1d0f18', '#ffd8c4', 'desks'],
    aid: ['First aid', ['#4a1f2b', '#b06a70'], '#1f0a10', '#ffd3d3', 'beds'],
    supply: ['Supplies', ['#33331a', '#8c8a4a'], '#15150a', '#f3efa8', 'shelves'],
    notes: ['Its notes', ['#2a1431', '#7d3d63'], '#13071a', '#ffb7cf', 'screens']
  };
  // What you can pick up in there, once.
  const FINDS = { aid: 'patch yourself up: +1 life', servers: 'pull a cable: AI −5%', supply: 'take one more bluff', notes: 'read what it expects next' };
  const OF = { cooling: 'plant', power: 'power', data: 'servers', core: 'core', card: 'security' };
  const make = (floor, x, kind, more) => ({ floor, x, kind, name: KINDS[kind][0], seen: false, lockers: kind === 'storage' ? 2 : 0, ...more });

  // Puts rooms into a finished building. worlds: the front corridor and, if there is one, the back.
  function place(worlds, level, floors) {
    for (const w of worlds) w.rooms = [];
    if (level && level.id < 4) return;
    // Everything you have to switch off, read or steal is behind a door.
    const screens = ['lab', 'archive', 'control'];
    if (!level || !level.rules) for (const s of worlds[0].stations) {
      const kind = s.id === 'screen' ? screens.shift() : OF[s.id]; if (!kind) continue;
      s.room = make(s.floor, s.x, kind, { station: s, lockers: 1 }); worlds[s.z || 0].rooms.push(s.room);
    }
    for (const [floor, x, kind] of level && level.side || []) worlds[0].rooms.push(make(floor, x, kind, { find: !!FINDS[kind] }));
    // Bigger buildings: some of the lockers move into rooms of their own.
    const more = level ? ['office', 'supply', 'servers'] : ['servers', 'office', 'supply', 'aid', 'office'];
    if (!level || level.roam || level.up) worlds.forEach((w, z) => {
      for (let f = level && level.up ? 1 : 0; f < floors - (level && level.up ? 1 : 0); f++) {
        const mine = w.lockers.filter(l => l.floor === f), into = (l, kind) => { w.lockers = w.lockers.filter(k => k !== l); w.rooms.push(make(f, l.x, kind, { find: !!FINDS[kind] })); };
        if (level && level.up) { if (f % 2 && mine[0]) into(mine[0], ['supply', 'aid', 'supply'][f >> 1]); continue; }
        if (mine[1]) into(mine[1], more[(f + z * 2) % more.length]);
        if (mine[2]) into(mine[2], 'storage');
      }
    });
  }

  // Where things stand in a room that reaches from L to R. The screen decides how wide that is.
  function layout(r, L, R) {
    const a = r.x - L - 30, b = R - r.x - 30, side = b >= a ? 1 : -1, big = Math.max(a, b), small = Math.min(a, b), clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    const far = r.x + side * clamp(big * 0.62, 90, 330), other = small >= 90 ? r.x - side * clamp(small * 0.6, 80, 260) : r.x + side * clamp(big * 0.95, 180, 450);
    const main = r.station || r.find ? far : null, spots = main === null ? [far, other] : [other];
    return { L, R, main, lockers: spots.slice(0, r.lockers).map((x, i) => ({ floor: r.floor, x, id: `${r.floor}/${r.x}/${i}` })) };
  }

  const box = (c, x, y, w, h, color, r = 0) => { c.fillStyle = color; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };

  // ---------- doors ----------
  const mix = (a, b, k) => a + (b - a) * k;
  // The leaf turns on its left hinge, away from you. a: how far open, 0 to 1.36. s: size.
  function leaf(c, x, y, s, a, color) {
    const w = 56 * Math.cos(a), deep = Math.sin(a) * 0.26, hx = x - 28 * s, x2 = hx + w * s, top = y - 82 * s, top2 = y - (82 * (1 - deep * 0.72) + 2 * deep) * s, end = y - 82 * deep * 0.28 * s;
    const at = (u, v) => [mix(hx, x2, u), mix(mix(top, top2, u), mix(y, end, u), v)], panel = (u0, v0, u1, v1, f) => { c.fillStyle = f; c.beginPath(); c.moveTo(...at(u0, v0)); c.lineTo(...at(u1, v0)); c.lineTo(...at(u1, v1)); c.lineTo(...at(u0, v1)); c.fill(); };
    panel(0, 0, 1, 1, color[0]); panel(0.14, 0.08, 0.86, 0.42, color[1]); panel(0.18, 0.1, 0.4, 0.4, '#ffffff40'); panel(0.14, 0.52, 0.86, 0.92, '#00000038'); panel(0.18, 0.54, 0.82, 0.9, color[0]); panel(0.8, 0.46, 0.94, 0.5, '#ffe9b0');
  }
  const HALL = ['#a9d9e8', '#ffffff'];
  const colors = r => r ? [KINDS[r.kind][1][1], KINDS[r.kind][3]] : HALL;
  // A closed door in its frame. room: what is behind it, or nothing for a door to the other corridor.
  function door(c, x, y, p, room, dream) {
    c.fillStyle = p.solid; c.fillRect(x - 34, y - 88, 68, 88); leaf(c, x, y, 1, 0, dream ? [p.back, p.dim] : colors(room));
    if (room) return;
    c.fillStyle = '#8fe6ff'; c.strokeStyle = p.solid; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y - 97); c.lineTo(x + 8, y - 89); c.lineTo(x, y - 81); c.lineTo(x - 8, y - 89); c.closePath(); c.stroke(); c.fill();
  }

  // ---------- the room itself ----------
  function furniture(c, look, x, y, dark, light, t, n) {
    const D = '#00000055';
    if (look === 'racks') for (const d of [-36, 2]) { box(c, x + d, y - 82, 33, 82, dark, 2); for (let a = 0; a < 8; a++) { box(c, x + d + 3, y - 78 + a * 9.4, 27, 7, '#ffffff14', 1); for (let b = 0; b < 4; b++) { c.fillStyle = Math.sin(a * 7 + b * 3 + x + d + t * 5) > 0.1 ? [light, '#7dffb0', '#ffcf5a'][(a + b) % 3] : '#ffffff18'; c.fillRect(x + d + 5 + b * 4, y - 76 + a * 9.4, 2.4, 2.4); } } }
    if (look === 'fans') { box(c, x - 3, y - 98, 6, 40, dark); c.strokeStyle = dark; c.lineWidth = 6; c.beginPath(); c.arc(x, y - 38, 30, 0, 7); c.stroke(); c.fillStyle = light; for (let i = 0; i < 5; i++) { c.save(); c.translate(x, y - 38); c.rotate(i * 1.257 + t * 1.6); c.globalAlpha = 0.6; c.beginPath(); c.ellipse(0, -14, 6, 14, 0.35, 0, 7); c.fill(); c.restore(); } }
    if (look === 'boxes') { box(c, x - 30, y - 72, 60, 72, dark, 3); box(c, x - 25, y - 67, 50, 40, '#ffffff12', 2); for (let i = 0; i < 6; i++) { c.fillStyle = (i + n) % 3 ? light : '#ff6a4a'; c.fillRect(x - 20 + (i % 3) * 15, y - 62 + (i >> 1 & 1) * 16, 9, 9); } c.strokeStyle = dark; c.lineWidth = 4; c.beginPath(); c.moveTo(x, y - 72); c.lineTo(x, y - 99); c.stroke(); }
    if (look === 'screens') { box(c, x - 36, y - 26, 72, 5, dark, 2); box(c, x - 30, y - 22, 5, 22, dark); box(c, x + 25, y - 22, 5, 22, dark); for (const d of [-32, 2]) { box(c, x + d, y - 56, 30, 24, dark, 3); c.globalAlpha = 0.55 + 0.2 * Math.sin(t * 2 + x + d); box(c, x + d + 3, y - 53, 24, 18, light, 1); c.globalAlpha = 1; } box(c, x - 30, y - 88, 60, 22, dark, 2); box(c, x - 27, y - 85, 54, 16, '#ffffff22', 1); }
    if (look === 'benches') { box(c, x - 38, y - 30, 76, 6, dark, 1); box(c, x - 34, y - 24, 68, 24, D); for (let i = 0; i < 4; i++) { const h = 9 + (i * 7 + n * 5) % 11; box(c, x - 30 + i * 17, y - 30 - h, 9, h, [light, '#ffb0a0', '#9fd8ff'][(i + n) % 3], [4, 4, 1, 1]); } box(c, x - 34, y - 78, 68, 4, dark); for (let i = 0; i < 5; i++) box(c, x - 30 + i * 13, y - 88, 8, 10, D, 1); }
    if (look === 'shelves') { box(c, x - 34, y - 84, 4, 84, dark); box(c, x + 30, y - 84, 4, 84, dark); for (let a = 0; a < 4; a++) { const sy = y - 6 - a * 25; box(c, x - 34, sy, 68, 3.5, dark); for (let i = 0; i < 4; i++) { const h = 9 + (i * 5 + a * 7 + n * 3) % 10; if ((i + a + n) % 5) { c.globalAlpha = 0.5; box(c, x - 28 + i * 14.5, sy - h, 11, h, i % 2 ? light : dark, 1); c.globalAlpha = 1; } } } }
    if (look === 'desks') { box(c, x - 34, y - 28, 68, 5, dark, 2); box(c, x - 29, y - 24, 5, 24, dark); box(c, x + 24, y - 24, 5, 24, dark); box(c, x - 15, y - 54, 30, 21, dark, 3); c.globalAlpha = 0.5; box(c, x - 12, y - 51, 24, 15, light, 1); c.globalAlpha = 1; box(c, x - 2, y - 34, 4, 7, dark); box(c, x - 24, y - 90, 48, 24, '#ffffff1c', 2); }
    if (look === 'beds') { box(c, x - 38, y - 24, 76, 9, light, 3); box(c, x - 36, y - 33, 20, 10, '#ffffffb0', 4); box(c, x - 34, y - 15, 4, 15, dark); box(c, x + 30, y - 15, 4, 15, dark); box(c, x + 12, y - 88, 22, 22, '#ffffffd0', 3); box(c, x + 21, y - 84, 4, 14, '#e0485a'); box(c, x + 16, y - 79, 14, 4, '#e0485a'); }
  }

  // o: { t, done, active, wanted, station(x) draws the machine, dream }
  function draw(c, r, at, y, p, o) {
    const [, wall, dark, light, look] = KINDS[r.kind], { L, R } = at, t = o.t;
    c.save(); c.beginPath(); c.rect(L, y - 99, R - L, 99); c.clip();
    let g = c.createLinearGradient(0, y - 99, 0, y); g.addColorStop(0, wall[0]); g.addColorStop(1, wall[1]); c.fillStyle = g; c.fillRect(L, y - 99, R - L, 99);
    for (let x = Math.ceil(L / 130) * 130; x < R; x += 130) { box(c, x - 22, y - 99, 44, 3, light); g = c.createLinearGradient(0, y - 96, 0, y); g.addColorStop(0, light + '3c'); g.addColorStop(1, light + '00'); c.fillStyle = g; c.beginPath(); c.moveTo(x - 22, y - 96); c.lineTo(x + 22, y - 96); c.lineTo(x + 44, y); c.lineTo(x - 44, y); c.fill(); }
    const keep = [[r.x, 82], ...(at.main === null ? [] : [[at.main, 78]]), ...at.lockers.map(l => [l.x, 64])]; let n = 0;
    for (let x = L + 56; x < R - 44; x += 88, n++) if (keep.every(([q, d]) => Math.abs(q - x) > d)) furniture(c, look, x, y, dark, light, t, n);
    box(c, L, y - 99, 9, 99, dark); box(c, R - 9, y - 99, 9, 99, dark); c.fillStyle = dark; c.globalAlpha = 0.35; c.fillRect(L, y - 7, R - L, 7); c.globalAlpha = 1;
    door(c, r.x, y, { solid: dark }, { kind: r.kind });
    for (const l of at.lockers) { box(c, l.x - 24, y - 72, 48, 72, dark, 3); for (const d of [-21, 1]) { box(c, l.x + d, y - 69, 20, 69, '#5fae86', 2); for (const k of [0, 5, 10]) box(c, l.x + d + 5, y - 60 + k, 10, 2, '#1d4632'); } }
    if (at.main !== null) {
      if (o.active) { c.fillStyle = '#ffe14a'; c.globalAlpha = 0.14 + 0.07 * Math.sin(t * 6); c.beginPath(); c.arc(at.main, y - 34, 60, 0, 7); c.fill(); c.globalAlpha = 1; }
      if (r.station) o.station(at.main);
      else { const ink = o.active ? '#ffe14a' : '#8a7f95'; box(c, at.main - 27, y - 56, 54, 56, dark, 4); c.strokeStyle = ink; c.lineWidth = 3.5; c.stroke(); c.lineWidth = 5; c.lineCap = 'round'; const x = at.main, m = y - 31; c.beginPath();
        if (r.kind === 'aid') { c.moveTo(x - 10, m); c.lineTo(x + 10, m); c.moveTo(x, m - 10); c.lineTo(x, m + 10); }
        if (r.kind === 'servers') { c.moveTo(x - 12, m + 8); c.lineTo(x - 2, m + 8); c.lineTo(x - 2, m - 6); c.lineTo(x + 12, m - 6); }
        if (r.kind === 'supply') { c.moveTo(x - 11, m - 5); c.lineTo(x + 11, m - 5); c.lineTo(x + 5, m - 11); c.moveTo(x + 11, m + 6); c.lineTo(x - 11, m + 6); c.lineTo(x - 5, m + 12); }
        if (r.kind === 'notes') for (const k of [-8, 0, 8]) { c.moveTo(x - 11, m + k); c.lineTo(x + (k ? 11 : 4), m + k); }
        c.stroke(); }
    }
    if (o.dream) { c.fillStyle = '#5c1236'; c.globalAlpha = 0.74; c.fillRect(L, y - 99, R - L, 99); }
    c.restore();
  }

  const api = { KINDS, FINDS, place, layout, door, leaf, colors, draw };
  if (typeof module !== 'undefined') module.exports = api; else root.Rooms = api;
})(globalThis);
