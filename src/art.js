// All drawing. Everything is vector code, so there are no image files.
(function (root) {
  const { W, FLOOR_H, FLOORS, SEAM, floorY } = root.World;
  const REAL = { sky: '#0d2f86', wall: '#1546b8', wall2: '#1b50c9', line: '#c9dcff', dim: '#6f97ee', solid: '#0f3799', hot: '#ffe14a' };
  const DREAM = { sky: '#24060f', wall: '#3a0b1c', wall2: '#450e22', line: '#ff8b91', dim: '#a33a50', solid: '#2b0713', hot: '#ff6a72' };

  const LOOKS = [
    { id: 'ada', name: 'Long dark hair', skin: '#8d5a3b', hair: '#1c1420', style: 'long' },
    { id: 'kai', name: 'Short black hair', skin: '#e9b98f', hair: '#191a22', style: 'short' },
    { id: 'rue', name: 'Red bun', skin: '#f6d3bb', hair: '#c2482a', style: 'bun' },
    { id: 'sam', name: 'Afro', skin: '#5d3a28', hair: '#20130f', style: 'afro' },
    { id: 'noor', name: 'Headscarf', skin: '#c98f66', hair: '#18a0a0', style: 'scarf' },
    { id: 'ben', name: 'Bald with beard', skin: '#eac2a0', hair: '#8a8f99', style: 'beard' }
  ];
  const COATS = ['#ffe14a', '#ffffff', '#ff8a3c', '#5fe0c0', '#d59bff'];

  const rect = (c, x, y, w, h, r = 0) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
  const dot = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
  const line = (c, ...p) => { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };

  // A person standing at (0,0), about 56 units tall, facing right.
  function person(c, look, coat, o = {}) {
    const { t = 0, moving = false, dir = 1, crouch = false } = o;
    const swing = moving ? Math.sin(t * 13) : 0, bob = moving ? Math.abs(Math.cos(t * 13)) * 1.5 : 0;
    c.save(); c.scale(dir, crouch ? 0.82 : 1); c.translate(0, -bob); c.lineCap = 'round';
    c.strokeStyle = '#0a1230'; c.lineWidth = 6;
    line(c, 0, -22, -swing * 8, -3); line(c, 0, -22, swing * 8, -3);
    c.lineWidth = 4; line(c, -swing * 8, -2, -swing * 8 + 5, -2); line(c, swing * 8, -2, swing * 8 + 5, -2);
    c.strokeStyle = coat; c.lineWidth = 5; line(c, -2, -35, swing * 7 - 3, -22);
    if (look.style === 'long') { c.fillStyle = look.hair; rect(c, -11, -53, 13, 24, 6); c.fill(); }
    c.fillStyle = coat; rect(c, -8, -40, 16, 21, 5); c.fill();
    c.fillStyle = '#0003'; rect(c, -8, -40, 6, 21, 4); c.fill();
    c.fillStyle = '#0a1230'; rect(c, -8, -24, 16, 3); c.fill();
    c.strokeStyle = coat; line(c, 2, -35, -swing * 7 + 5, -23);
    c.fillStyle = look.skin; dot(c, -swing * 7 + 6, -21, 2.6); rect(c, -8, -55, 17, 17, 7); c.fill();
    c.fillStyle = '#0a1230'; dot(c, 5, -47, 1.5);
    c.fillStyle = look.hair;
    if (look.style === 'short') { rect(c, -9, -58, 18, 8, [7, 7, 2, 2]); c.fill(); rect(c, -9, -54, 6, 10, 3); c.fill(); }
    if (look.style === 'long') { rect(c, -10, -58, 19, 8, [8, 8, 2, 2]); c.fill(); rect(c, -11, -54, 7, 20, 3); c.fill(); }
    if (look.style === 'bun') { rect(c, -9, -58, 18, 7, [7, 7, 2, 2]); c.fill(); rect(c, -9, -54, 5, 9, 3); c.fill(); dot(c, -7, -60, 5); }
    if (look.style === 'afro') { dot(c, -2, -55, 11); dot(c, -8, -49, 7); c.fillStyle = look.skin; rect(c, -2, -52, 11, 14, 5); c.fill(); c.fillStyle = '#0a1230'; dot(c, 5, -47, 1.5); }
    if (look.style === 'scarf') { rect(c, -10, -58, 19, 8, [9, 9, 2, 2]); c.fill(); rect(c, -11, -55, 9, 19, 5); c.fill(); rect(c, -9, -41, 17, 6, 3); c.fill(); }
    if (look.style === 'beard') { rect(c, -3, -44, 12, 7, [1, 1, 5, 5]); c.fill(); }
    c.restore();
  }

  function drone(c, d, t, stunned) {
    const fall = d.fall || 0; // 0 flying, 1 wrecked on the floor
    c.save(); c.translate(d.x, floorY(d.floor) - 40 + (d.dead ? fall * fall * 31 : Math.sin(t * 3 + d.floor) * 3));
    if (d.dead) { c.rotate(fall * 0.45); c.globalAlpha = 1 - fall * 0.35; }
    else if (stunned) c.rotate(Math.sin(t * 25) * 0.15);
    c.scale(d.dir, 1);
    c.fillStyle = '#0a1230'; rect(c, -20, -10, 38, 20, 9); c.fill();
    c.fillStyle = '#e8eefc'; rect(c, -18, -9, 30, 11, 6); c.fill();
    c.fillStyle = stunned || d.dead ? '#6f97ee' : d.see > 0.3 ? '#ff3344' : '#ff6a72'; dot(c, 12, 0, 6);
    c.fillStyle = '#fff'; dot(c, 14, -2, 2);
    c.strokeStyle = '#e8eefc'; c.lineWidth = 3; line(c, -12, -11, -12, -17); line(c, 4, -11, 4, -17);
    const r = d.dead ? 5 : 9 + Math.sin(t * 60) * 3; line(c, -12 - r, -17, -12 + r, -17); line(c, 4 - r, -17, 4 + r, -17);
    c.restore();
  }

  // The building without anything that moves. Drawn once per palette.
  function building(c, w, p) {
    c.fillStyle = p.sky; c.fillRect(-400, -40, W + 800, SEAM + 40);
    c.fillStyle = p.wall; c.fillRect(0, floorY(FLOORS), W, FLOORS * FLOOR_H + 10);
    // roof units and mast
    c.strokeStyle = p.dim; c.lineWidth = 2;
    for (const x of [180, 560, 1080]) { rect(c, x, 8, 90, 14, 3); c.stroke(); line(c, x + 30, 8, x + 30, 22); line(c, x + 60, 8, x + 60, 22); }
    line(c, 860, 22, 860, 0);
    for (let f = 0; f < FLOORS; f++) {
      const y = floorY(f), top = y - FLOOR_H, theme = [0, 1, 2, 3, 1, 2, 3][f];
      if (f % 2) { c.fillStyle = p.wall2; c.fillRect(0, top, W, FLOOR_H); }
      c.strokeStyle = p.dim; c.lineWidth = 1.5; c.fillStyle = p.solid;
      if (theme === 0) for (let x = 75; x < W; x += 150) { rect(c, x - 16, y - 40, 32, 40, 3); c.fill(); c.stroke(); line(c, x - 10, y - 30, x + 10, y - 30); line(c, x - 10, y - 24, x + 10, y - 24); c.beginPath(); c.arc(x, y - 11, 6, 0, 7); c.stroke(); }
      if (theme === 1) for (let x = 75; x < W; x += 150) { line(c, x - 26, y, x - 26, y - 20, x + 26, y - 20, x + 26, y); rect(c, x - 12, y - 40, 24, 15, 2); c.fill(); c.stroke(); line(c, x, y - 25, x, y - 20); }
      if (theme === 2) { line(c, 0, top + 14, W, top + 14); line(c, 0, top + 21, W, top + 21); for (let x = 75; x < W; x += 150) { c.beginPath(); c.arc(x, y - 32, 19, 0, 7); c.fill(); c.stroke(); for (let a = 0; a < 3; a++) line(c, x, y - 32, x + 17 * Math.cos(a * 2.1), y - 32 + 17 * Math.sin(a * 2.1)); line(c, x, y - 51, x, top + 21); } }
      if (theme === 3) for (let x = 75; x < W; x += 150) for (const d of [-20, 2]) { rect(c, x + d, y - 58, 19, 58, 2); c.fill(); c.stroke(); for (let k = 0; k < 6; k++) line(c, x + d + 4, y - 51 + k * 9, x + d + 15, y - 51 + k * 9); }
      c.fillStyle = p.line; c.fillRect(0, y, W, 4);
    }
    c.fillRect(-2, floorY(FLOORS), 4, FLOORS * FLOOR_H + 4); c.fillRect(W - 2, floorY(FLOORS), 4, FLOORS * FLOOR_H + 4); c.fillRect(-2, floorY(FLOORS) - 2, W + 4, 4);
    for (const e of w.exits) for (const f of [e.low, e.low + 1]) exit(c, e, f, p);
    for (const l of w.lockers) {
      const y = floorY(l.floor); c.fillStyle = p.solid; c.strokeStyle = p.line; c.lineWidth = 2;
      rect(c, l.x - 17, y - 66, 34, 66, 2); c.fill(); c.stroke(); line(c, l.x, y - 66, l.x, y);
      for (const k of [0, 5, 10]) { line(c, l.x - 12, y - 56 + k, l.x - 5, y - 56 + k); line(c, l.x + 5, y - 56 + k, l.x + 12, y - 56 + k); }
    }
  }

  function exit(c, e, f, p) {
    const y = floorY(f), up = f === e.low, x = e.x;
    c.fillStyle = p.solid; c.strokeStyle = p.line; c.lineWidth = 2.5;
    if (e.type === 'stairs') {
      rect(c, x - 28, y - 70, 56, 70); c.fill(); c.stroke();
      c.beginPath(); const s = up ? 1 : -1; c.moveTo(x - 24 * s, y - 3);
      for (let i = 0; i < 6; i++) { c.lineTo(x + (-24 + i * 8) * s, y - 3 - (i + 1) * 9); c.lineTo(x + (-16 + i * 8) * s, y - 3 - (i + 1) * 9); }
      c.stroke();
    } else if (e.type === 'lift') {
      rect(c, x - 25, y - 70, 50, 70, 3); c.fill(); c.stroke(); line(c, x, y - 64, x, y); rect(c, x - 19, y - 64, 38, 64); c.stroke();
    } else {
      rect(c, x - 22, y - 44, 44, 38, 5); c.fill(); c.stroke();
      for (let i = 0; i < 4; i++) line(c, x - 15, y - 36 + i * 8, x + 15, y - 36 + i * 8);
    }
    c.fillStyle = p.hot; c.beginPath();
    const ay = y - 80; if (up) { c.moveTo(x - 7, ay + 5); c.lineTo(x + 7, ay + 5); c.lineTo(x, ay - 5); } else { c.moveTo(x - 7, ay - 5); c.lineTo(x + 7, ay - 5); c.lineTo(x, ay + 5); }
    c.fill();
  }

  function station(c, s, p, active, t) {
    const y = floorY(s.floor), x = s.x, hot = active ? p.hot : s.done ? p.dim : p.line;
    c.fillStyle = p.solid; c.strokeStyle = hot; c.lineWidth = 3;
    if (s.id === 'core') {
      rect(c, x - 34, y - 76, 68, 76, 6); c.fill(); c.stroke();
      const r = 20 + (active ? Math.sin(t * 4) * 2 : 0);
      c.beginPath(); c.arc(x, y - 40, r, 0, 7); c.stroke();
      c.fillStyle = hot; dot(c, x, y - 40, r * 0.45);
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + t * 0.4; line(c, x + r * 0.6 * Math.cos(a), y - 40 + r * 0.6 * Math.sin(a), x + r * Math.cos(a), y - 40 + r * Math.sin(a)); }
    } else {
      rect(c, x - 24, y - 56, 48, 56, 4); c.fill(); c.stroke();
      c.fillStyle = hot; rect(c, x - 17, y - 49, 34, 22, 2); c.fill();
      c.strokeStyle = p.solid; c.lineWidth = 2.5; const m = y - 38;
      if (s.id === 'power') line(c, x + 3, m - 8, x - 4, m + 1, x + 4, m + 1, x - 3, m + 8);
      if (s.id === 'cooling') for (let a = 0; a < 3; a++) { const k = a * Math.PI / 3; line(c, x - 8 * Math.cos(k), m - 8 * Math.sin(k), x + 8 * Math.cos(k), m + 8 * Math.sin(k)); }
      if (s.id === 'console') line(c, x - 11, m - 6, x - 4, m, x - 11, m + 6, x - 4, m, x - 4, m, x - 11, m + 6);
      if (s.id === 'console') line(c, x + 1, m + 6, x + 11, m + 6);
      if (s.id === 'screen') { line(c, x - 11, m - 5, x + 11, m - 5); line(c, x - 11, m + 1, x + 5, m + 1); line(c, x - 11, m + 7, x + 8, m + 7); }
      if (s.id === 'card') { rect(c, x - 11, m - 7, 22, 14, 2); c.stroke(); line(c, x - 6, m + 2, x + 6, m + 2); }
      if (s.id === 'data') for (const k of [-6, 0, 6]) line(c, x - 11, m + k, x + 11, m + k);
      c.fillStyle = hot; for (const k of [-12, 0, 12]) dot(c, x + k, y - 14, 3);
    }
  }

  root.Art = { REAL, DREAM, LOOKS, COATS, person, drone, building, station, rect, dot, line };
})(globalThis);
