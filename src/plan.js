// The floor plan: one floor seen from above, drawn like an architect's plan.
// It is worked out from the building itself, so every door on it is a door you can walk through.
// Up on the plan is what lies behind the doors in the corridor you are looking at.
(function (root) {
  const U = 4.4, HALL = 2.4, SOUTH = 5.6, WINGS = [7.8, 6.8, 8.6]; // sizes in metres. U: one slot of 150 units
  const at = x => x / 150 * U;

  // o: { width, floor, deep, rows: [front, back], passages }
  // A row holds what opens onto a corridor: { exits, lockers, rooms, stations }.
  function layout(o) {
    const n = Math.round(o.width / 150), cells = [], north = o.deep ? 7.4 : 8;
    const wing = p => WINGS[Math.min(2, Math.floor(p / n * 3))];
    const tall = Math.max(...WINGS), y1 = o.deep ? tall + HALL : 0; // the front rooms start here
    const halls = [{ z: 0, x: 0, y: y1 + north, w: n * U, h: HALL }]; if (o.deep) halls.push({ z: 1, x: 0, y: tall, w: n * U, h: HALL });
    const pick = (list, a) => list[Math.abs(Math.floor(a)) % list.length];
    const row = (q, z) => {
      const taken = Array(2 * n).fill(null), out = [], base = z ? tall : y1 + north; // half slots
      const add = (item, x, half = 1) => { const m = Math.round(x / 75), c = { ...item, z, a: m - half, b: m + half, door: at(x) }; for (let k = c.a; k < c.b; k++) taken[k] = c; out.push(c); return c; };
      for (const e of q.exits) add({ kind: 'exit', exit: e }, e.x);
      if (!z) for (const d of o.passages) add({ kind: 'pass' }, d.x);
      const rooms = q.rooms.map(r => add({ kind: 'room', room: r }, r.x));
      for (let grow = 0; grow < 3; grow++) for (const c of rooms) { // rooms take the space around them
        if (c.a > 0 && !taken[c.a - 1]) taken[--c.a] = c;
        if (c.b < 2 * n && !taken[c.b] && c.b - c.a < 5) { taken[c.b] = c; c.b++; }
      }
      for (let k = 0; k < 2 * n;) {
        if (taken[k]) { k++; continue; } let e = k; while (e < 2 * n && !taken[e]) e++;
        const len = e - k, parts = Math.max(1, Math.round(len / 3.5));
        for (let i = 0; i < parts; i++) { const a = k + Math.round(len * i / parts), b = k + Math.round(len * (i + 1) / parts); out.push({ kind: 'fill', look: b - a < 2 ? 'shaft' : pick(b - a > 3 ? ['open', 'meet'] : ['office', 'wc', 'meet'], a * 7 + o.floor * 5 + z * 3), z, a, b }); }
        k = e;
      }
      for (const c of out) {
        const depth = z ? wing((c.a + c.b) / 4) : north, x = c.a * U / 2, w = (c.b - c.a) * U / 2, h = c.kind === 'exit' ? 5 : depth;
        cells.push({ ...c, x, w, y: base - h, h, outer: c.kind !== 'exit' && (z || !o.deep) ? 'top' : '' });
        if (c.kind === 'exit') cells.push({ kind: 'fill', look: 'shaft', name: { stairs: 'Stairs', lift: 'Lift', vent: 'Vent' }[c.exit.type], z, x, w, y: base - depth, h: depth - 5, outer: z || !o.deep ? 'top' : '' });
      }
    };
    row(o.rows[0], 0); if (o.deep) row(o.rows[1], 1);
    // The side towards the street: windows, and doors that stay locked. The way in is at the left end.
    const y = y1 + north + HALL, parts = Math.max(2, Math.round(n / 2.3));
    for (let i = 0; i < parts; i++) { const a = Math.round(2 * n * i / parts), b = Math.round(2 * n * (i + 1) / parts); cells.push({ kind: 'fill', look: !i && !o.floor ? 'lobby' : pick(['open', 'meet', 'canteen', 'office'], i * 3 + o.floor * 5), z: 0, x: a * U / 2, w: (b - a) * U / 2, y, h: SOUTH, outer: 'bottom' }); }
    return { w: n * U, h: y + SOUTH, cells, halls, hallY: z => halls[z || 0].y + HALL / 2 };
  }

  const INK = '#6b7183', WALL = '#262b3a', WOOD = '#e2c79f', SEAT = '#c4ccd9';

  // s: { X, Y, k } where the plan starts and how many pixels a metre is. o: what is going on in the game.
  function draw(c, m, s, o) {
    const { k } = s, X = x => s.X + x * k, Y = y => s.Y + y * k, u = o.u;
    const R = (x, y, w, h, f, q, lw = 0.07, r = 0) => { c.beginPath(); c.roundRect(X(x), Y(y), w * k, h * k, r * k); if (f) { c.fillStyle = f; c.fill(); } if (q) { c.strokeStyle = q; c.lineWidth = lw * k; c.stroke(); } };
    const C = (x, y, r, f, q) => { c.beginPath(); c.arc(X(x), Y(y), r * k, 0, 7); if (f) { c.fillStyle = f; c.fill(); } if (q) { c.strokeStyle = q; c.lineWidth = 0.07 * k; c.stroke(); } };
    const L = (a, b, x, y, q = INK, lw = 0.07) => { c.strokeStyle = q; c.lineWidth = lw * k; c.beginPath(); c.moveTo(X(a), Y(b)); c.lineTo(X(x), Y(y)); c.stroke(); };
    // Names fit their room, or are left out.
    const T = (text, x, y, wide, col = '#1f2430', most = 12.5) => { let px = most * u; c.font = `600 ${px}px Barlow, sans-serif`; const w = c.measureText(text).width; if (w > wide * k) px *= wide * k / w; if (px < 7.5 * u) return false; c.font = `600 ${px}px Barlow, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = col; c.fillText(text, X(x), Y(y)); return true; };
    const chair = (x, y) => R(x - 0.27, y - 0.27, 0.54, 0.54, SEAT, INK, 0.05, 0.15);
    const desk = (x, y) => { R(x - 0.8, y - 0.4, 1.6, 0.8, WOOD, INK, 0.06, 0.06); R(x - 0.35, y - 0.35, 0.7, 0.16, '#39415a'); chair(x, y + 0.8); };
    c.lineCap = 'butt';

    const furnish = q => {
      const { x, y, w, h } = q, mx = x + w / 2, r = q.room, look = r ? r.kind : q.look, n = Math.max(1, Math.floor((w - 0.8) / 2.1)), step = (w - 0.6) / n;
      if (look === 'office' || look === 'open') { for (let i = 0; i < n; i++) desk(x + 0.3 + step * (i + 0.5), y + 1.1); }
      if (look === 'meet') { const l = Math.min(4, w - 2.6); R(mx - l / 2, y + 1.5, l, 1.3, WOOD, INK, 0.07, 0.5); for (let i = 0; i < Math.floor(l); i++) for (const d of [1.05, 3.25]) chair(mx - l / 2 + (i + 0.5) * l / Math.floor(l), y + d); }
      if (look === 'canteen') for (let i = 0; i < Math.floor(w / 3); i++) { const tx = x + (i + 0.5) * w / Math.floor(w / 3); C(tx, y + 2.3, 0.6, WOOD, INK); for (let a = 0; a < 4; a++) chair(tx + Math.cos(a * 1.571 + 0.78) * 1.02, y + 2.3 + Math.sin(a * 1.571 + 0.78) * 1.02); }
      if (look === 'lobby') { c.beginPath(); c.arc(X(mx + 0.6), Y(y + 3), 1.4 * k, Math.PI * 1.08, Math.PI * 1.92); c.strokeStyle = '#b58a55'; c.lineWidth = 0.5 * k; c.stroke(); R(x + w - 1.2, y + 1.2, 0.8, 2.6, '#8fa0c4', INK, 0.06, 0.2); C(x + w - 0.9, y + 4.7, 0.4, '#a9c48c', '#7f9d62'); }
      if (look === 'wc') for (let i = 0; i < Math.min(4, Math.floor(w / 1.25)); i++) { const tx = x + 0.75 + i * 1.2; R(tx - 0.25, y + 0.35, 0.5, 0.28, '#fff', INK, 0.05); c.beginPath(); c.ellipse(X(tx), Y(y + 0.95), 0.24 * k, 0.32 * k, 0, 0, 7); c.fillStyle = '#fff'; c.fill(); c.strokeStyle = INK; c.lineWidth = 0.06 * k; c.stroke(); L(tx + 0.6, y + 0.2, tx + 0.6, y + 1.8, WALL, 0.09); }
      if (!r) return;
      if (['servers', 'core'].includes(look)) for (let a = 0; a < 2; a++) for (let i = 0; i < Math.floor((w - 1.2) / 1.1); i++) { const bx = x + 0.6 + i * 1.1, by = y + 0.8 + a * 1.7; R(bx, by, 1, 0.8, '#3a4663', '#1f2740', 0.05); for (let d = 0; d < 3; d++) C(bx + 0.22 + d * 0.27, by + 0.62, 0.06, d % 2 ? '#4fc3f7' : '#7ee081'); }
      if (look === 'plant') { const f = Math.max(1, Math.floor(w / 2.8)); for (let i = 0; i < f; i++) { const fx = x + (i + 0.5) * w / f, fy = y + 1.8; C(fx, fy, 1, '#cfe6ef', '#5d7f8e'); for (let a = 0; a < 5; a++) L(fx, fy, fx + 0.9 * Math.cos(a * 1.257), fy + 0.9 * Math.sin(a * 1.257), '#5d7f8e', 0.12); } L(x + 0.6, y + 3.3, x + w - 0.6, y + 3.3, '#4fa3c4', 0.18); }
      if (look === 'power') for (let i = 0; i < Math.floor((w - 0.8) / 1.5); i++) { R(x + 0.5 + i * 1.5, y + 0.6, 1.2, 1.6, '#d9b98c', INK); L(x + 1.25 + i * 1.5, y + 0.9, x + 0.95 + i * 1.5, y + 1.45, WALL, 0.12); L(x + 0.95 + i * 1.5, y + 1.45, x + 1.2 + i * 1.5, y + 1.9, WALL, 0.12); }
      if (look === 'lab') { R(x + 0.7, y + 1, w - 1.4, 1, '#d6dde6', INK, 0.07, 0.05); for (let i = 0; i < Math.floor(w - 1.4); i++) C(x + 1.2 + i, y + 1.5, 0.2, ['#8fd3e8', '#f0a6a0', '#a9d8a0'][i % 3], INK); }
      if (['security', 'control', 'notes'].includes(look)) { for (let i = 0; i < n; i++) { desk(x + 0.3 + step * (i + 0.5), y + 1.9); R(x + 0.3 + step * (i + 0.5) - 0.7, y + 0.35, 1.4, 0.2, '#39415a'); } }
      if (['archive', 'supply'].includes(look)) for (let a = 0; a < 2; a++) for (let i = 0; i < Math.floor((w - 1) / 1.2); i++) R(x + 0.6 + i * 1.2, y + 0.7 + a * 1.5, 1.1, 0.7, i % 3 ? WOOD : '#c9a877', INK, 0.05);
      if (look === 'aid') { R(x + 0.6, y + 0.7, 1.1, 2.2, '#fff', INK, 0.07, 0.15); R(x + 0.75, y + 0.85, 0.8, 0.6, SEAT, INK, 0.05, 0.1); const cx = x + w - 1.3; R(cx - 0.6, y + 0.8, 1.2, 1.2, '#fff', INK, 0.06, 0.1); L(cx, y + 1, cx, y + 1.8, '#e0485a', 0.25); L(cx - 0.4, y + 1.4, cx + 0.4, y + 1.4, '#e0485a', 0.25); }
      if (r.lockers) for (let i = 0; i < (look === 'storage' ? Math.floor((w - 0.8) / 1.05) : 2); i++) R(x + 0.4 + i * 1.05, y + (look === 'storage' ? 0.6 : h - 1.1), 0.95, 0.65, '#5fae86', '#2f6b4f', 0.07);
    };
    const symbol = q => {
      const { x, y, w, h, exit } = q, up = exit.low === o.floor, mx = x + w / 2;
      if (exit.type === 'stairs') { R(x + 0.5, y + 0.6, w - 1, h - 2.2, null, INK); for (let i = 1; i < 8; i++) L(x + 0.5, y + 0.6 + (h - 2.2) * i / 8, x + w - 0.5, y + 0.6 + (h - 2.2) * i / 8); }
      if (exit.type === 'lift') { R(x + 0.8, y + 0.6, w - 1.6, h - 2.2, '#fff', INK, 0.09); L(x + 0.8, y + 0.6, x + w - 0.8, y + h - 1.6); L(x + w - 0.8, y + 0.6, x + 0.8, y + h - 1.6); }
      if (exit.type === 'vent') for (let i = 0; i < 6; i++) R(x + 0.8, y + 0.7 + i * 0.46, w - 1.6, 0.2, '#aab1c0');
      // which way it goes
      const ay = y + (h - 1) / 2, r = 0.85, d = up ? 1 : -1; C(mx, ay, r, '#fff', WALL); c.fillStyle = WALL; c.beginPath(); c.moveTo(X(mx), Y(ay - 0.5 * d)); c.lineTo(X(mx + 0.46), Y(ay + 0.32 * d)); c.lineTo(X(mx - 0.46), Y(ay + 0.32 * d)); c.fill();
    };

    const seen = z => o.seen(z), any = seen(0) || seen(1);
    // Garden, then floors.
    for (const [gx, gy, r] of [[-1.7, 4, 1], [-1.8, m.h - 3, 1.2], [m.w + 1.8, 7, 1.2], [m.w + 1.6, m.h - 5, 1], [m.w * 0.3, m.h + 1.7, 1], [m.w * 0.75, m.h + 1.8, 1.1]]) { C(gx, gy, r, '#b9cba3', '#94aa7c'); C(gx, gy, r * 0.2, '#94aa7c'); }
    for (const h of m.halls) { R(h.x, h.y, h.w, h.h, '#e7dfcb'); for (let x = 1.2; x < h.w; x += 1.2) L(x, h.y, x, h.y + h.h, '#d6ccb3', 0.04); L(0, h.y + h.h / 2, h.w, h.y + h.h / 2, '#d6ccb3', 0.04); }
    for (const q of m.cells) {
      const go = q.room && o.wanted(q.room) || q.exit && o.marked(q.exit), found = !q.room || q.room.seen || go;
      R(q.x, q.y, q.w, q.h, go ? '#ffe14a' : q.kind === 'pass' ? '#a9dcf5' : q.room ? !found ? '#b9b3c9' : q.room.lockers > 1 ? '#cfeed8' : '#fffdf6' : q.exit ? '#f6f1e2' : '#ddd6c5');
      if (q.kind === 'exit') symbol(q);
      else if (q.kind === 'pass') for (let y = q.y + 0.8; y < q.y + q.h - 0.5; y += 1.3) { c.strokeStyle = '#3d8fb8'; c.lineWidth = 0.14 * k; c.beginPath(); c.moveTo(X(q.x + q.w / 2 - 0.5), Y(y + 0.45)); c.lineTo(X(q.x + q.w / 2), Y(y)); c.lineTo(X(q.x + q.w / 2 + 0.5), Y(y + 0.45)); c.stroke(); }
      else { c.save(); c.beginPath(); c.rect(X(q.x), Y(q.y), q.w * k, q.h * k); c.clip(); if (q.kind === 'fill') c.globalAlpha = 0.45; if (found) furnish(q); c.restore(); }
    }
    // Walls: thick outside, thin inside.
    const wall = (a, b, x, y, w = 0.2) => { c.lineCap = 'square'; L(a, b, x, y, WALL, w); c.lineCap = 'butt'; };
    for (const q of m.cells) { if (q.look !== 'lobby') { wall(q.x, q.y, q.x + q.w, q.y); } else { wall(q.x, q.y, q.x + 0.5, q.y); wall(q.x + q.w - 0.5, q.y, q.x + q.w, q.y); } wall(q.x + q.w, q.y, q.x + q.w, q.y + q.h); wall(q.x, q.y + q.h, q.x + q.w, q.y + q.h); wall(q.x, q.y, q.x, q.y + q.h); }
    for (const q of m.cells) {
      if (q.outer) { const y = q.outer === 'top' ? q.y : q.y + q.h; wall(q.x, y, q.x + q.w, y, 0.5); if (q.w > 2.5 && q.look !== 'shaft') for (let i = 0, n = Math.max(1, Math.floor(q.w / 3.4)); i < n; i++) { const wx = q.x + (i + 0.5) * q.w / n; L(wx - 1, y, wx + 1, y, '#f4fbff', 0.38); L(wx - 1, y, wx + 1, y, '#6fb7dc', 0.1); } }
      if (q.x === 0) wall(0, q.y, 0, q.y + q.h, 0.5); if (Math.abs(q.x + q.w - m.w) < 0.01) wall(m.w, q.y, m.w, q.y + q.h, 0.5);
    }
    for (const h of m.halls) for (const x of [0, m.w]) { wall(x, h.y, x, h.y + h.h, 0.5); L(x, h.y + 0.5, x, h.y + h.h - 0.5, '#6fb7dc', 0.2); }
    if (!o.floor) { const y = m.halls[0].y; L(0, y + 0.3, 0, y + h0(m) - 0.3, '#e7dfcb', 0.6); T('Way in', -1.2, y - 0.6, 5, '#4a4f5e', 11); }
    // Doors, drawn open with the arc they swing through.
    const hinge = (x, y, dir, w = 1.15) => { L(x - w / 2, y, x + w / 2, y, '#f4efe2', 0.34); L(x - w / 2, y, x - w / 2, y + dir * w, WALL, 0.14); c.strokeStyle = '#7d8292'; c.lineWidth = 0.07 * k; c.beginPath(); if (dir < 0) c.arc(X(x - w / 2), Y(y), w * k, -Math.PI / 2, 0); else c.arc(X(x - w / 2), Y(y), w * k, 0, Math.PI / 2); c.stroke(); };
    for (const q of m.cells) if (q.door !== undefined) { const y = q.y + q.h; if (q.kind === 'pass') { L(q.door - 1.1, y, q.door + 1.1, y, '#a9dcf5', 0.34); L(q.door - 1.1, q.y, q.door + 1.1, q.y, '#a9dcf5', 0.34); } else if (q.exit && q.exit.type === 'lift') L(q.door - 0.8, y, q.door + 0.8, y, '#9fb0cf', 0.34); else hinge(q.door, y, -1); }
    // Things that stand in the corridor.
    for (const z of [0, 1]) for (const l of o.lockers(z)) { const h = m.halls[z]; if (h) for (const d of [-0.9, -0.1]) R(at(l.x) + d, h.y + 0.12, 0.75, 0.6, '#5fae86', '#2f6b4f', 0.07); }
    for (const q of o.stations) { const h = m.halls[q.z || 0]; if (h) R(at(q.x) - 0.7, h.y + 0.12, 1.4, 0.75, q.go ? '#ffe14a' : '#8f96a8', WALL, 0.09, 0.1); }
    // Names.
    for (const q of m.cells) {
      const mx = q.x + q.w / 2, go = q.room && o.wanted(q.room);
      if (q.room) { if (q.room.seen || go) T(q.room.name, mx, q.y + q.h * 0.72, q.w - 0.5); else T('?', mx, q.y + q.h * 0.45, 3, '#fff', 22); }
      else if (q.name) T(q.name, mx, q.y + q.h / 2 + 0.1, q.w - 0.6, '#1f2430', 11.5);
      else if (q.look === 'lobby') T('Reception', mx, q.y + 4.3, q.w - 1, '#6b6f7c', 11);
    }
    // Corridors nobody has walked yet.
    const fog = (y, h) => { c.save(); c.beginPath(); c.rect(X(-0.3), Y(y), (m.w + 0.6) * k, h * k); c.clip(); c.fillStyle = '#8d93a5'; c.fill(); c.strokeStyle = '#ffffff2c'; c.lineWidth = 0.1 * k; for (let i = -h; i < m.w; i += 1.2) L(i, y + h, i + h, y, '#ffffff2c', 0.1); c.restore(); T(o.empty, Math.max(4, Math.min(m.w - 4, (o.mid - s.X) / k)), y + h / 2, 24, '#fff', 15); };
    const split = m.halls[1] ? m.halls[1].y + HALL : 0;
    if (!any) fog(-0.3, m.h + 0.6); else if (m.halls[1]) { if (!seen(1)) fog(-0.3, split + 0.2); if (!seen(0)) fog(split, m.h - split + 0.3); }
    if (m.halls[1]) for (const z of [0, 1]) if (seen(z)) { const h = m.halls[z], x = Math.max(3.2, Math.min(m.w - 3, (o.mid - s.X) / k)); T(z ? 'Back corridor' : 'Front corridor', x, h.y + h.h - 0.55, 9, '#8a7f68', 10.5); }

    // Everyone on the floor.
    for (const d of o.drones) {
      const x = d.room !== undefined ? d.room : at(d.x), y = d.y ?? m.hallY(o.z), g = c.createRadialGradient(X(x), Y(y), 1, X(x), Y(y), 4 * k); g.addColorStop(0, '#ff3d52aa'); g.addColorStop(1, '#ff3d5200');
      c.fillStyle = g; c.beginPath(); c.moveTo(X(x), Y(y)); c.arc(X(x), Y(y), 4 * k, (d.dir > 0 ? 0 : Math.PI) - 0.24, (d.dir > 0 ? 0 : Math.PI) + 0.24); c.fill();
      for (const a of [-1, 1]) for (const b of [-1, 1]) C(x + a * 0.42, y + b * 0.42, 0.28, '#20263a'); C(x, y, 0.36, '#ff3d52');
    }
    for (const x of o.ghosts) { C(at(x), m.hallY(o.z), 0.62, '#ff3d5255'); C(at(x), m.hallY(o.z), 0.42, '#ff3d52'); }
    if (o.you) {
      const cell = o.you.room && m.cells.find(q => q.room === o.you.room), x = cell ? cell.x + cell.w / 2 : at(o.you.x), y = cell ? cell.y + cell.h * 0.3 : m.hallY(o.z), r = Math.max(7 * u, 0.62 * k), px = X(x), py = Y(y);
      c.fillStyle = '#ff9d0040'; Art.dot(c, px, py, r * 2); c.fillStyle = '#fff'; Art.dot(c, px, py, r); c.fillStyle = '#ff8a00'; Art.dot(c, px, py, r * 0.76);
      c.fillStyle = '#ff8a00'; Art.rect(c, px - 14 * u, py + r + 2 * u, 28 * u, 14 * u, 3 * u); c.fill(); c.font = `600 ${10.5 * u}px Barlow, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#1a1000'; c.fillText('You', px, py + r + 9.4 * u);
    }
  }
  const h0 = m => m.halls[0].h;

  const api = { layout, draw, at, U };
  if (typeof module !== 'undefined') module.exports = api; else root.Plan = api;
})(globalThis);
