// All drawing. Everything is vector code, so there are no image files.
(function (root) {
  const { W, FLOOR_H, FLOORS, SEAM, floorY } = root.World;
  // Two times of the same dusk: the real one, and its red reflection.
  const REAL = {
    sky: [[0, '#f7e3c3'], [0.3, '#f2bfa6'], [0.62, '#c9809a'], [1, '#7d4d80']], sun: '#fff6dc', haze: '#e7a5a0',
    hills: ['#d4939a', '#a4668a', '#6b3f70'], windows: '#ffe2a6',
    wall: ['rgba(92,52,104,.62)', 'rgba(238,170,152,.5)'], back: '#7b4c7c', solid: '#2c1838', line: '#4a2b56', rim: '#ffd9b0', glow: ['#fff0c4', '#f6a87c'], hot: '#ffe14a', dim: '#7b4c7c'
  };
  const DREAM = {
    sky: [[0, '#8e2f49'], [1, '#2c0b1f']], sun: '#ff9a8a', haze: '#7a2740', hills: ['#6d2440', '#561b36', '#41142c'], windows: '#ff8b91',
    wall: ['rgba(60,14,36,.7)', 'rgba(170,52,72,.55)'], back: '#6b2140', solid: '#210714', line: '#4d1530', rim: '#ff8b91', glow: ['#ff9d98', '#b5344c'], hot: '#ff6a72', dim: '#6b2140'
  };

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

  function fade(c, x0, y0, x1, y1, a, b) { const g = c.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, a); g.addColorStop(1, b); return g; }
  function seeded(n) { return () => (n = (n * 16807) % 2147483647) / 2147483647; }

  // A rock made of overlapping rounded lobes, lit from above.
  function crag(c, x, base, w, h, color, light, rnd) {
    const rows = 7;
    for (let r = 0; r < rows; r++) {
      const k = (r + 0.6) / rows, half = w / 2 * Math.sqrt(k), y = base - h * (1 - k) + h * 0.1, n = 2 + r;
      for (let i = 0; i < n; i++) {
        const u = n > 1 ? i / (n - 1) * 2 - 1 : 0, lw = w * (0.06 + rnd() * 0.03), lh = h * (0.15 + rnd() * 0.07);
        c.save(); c.translate(x + u * half * (0.9 + rnd() * 0.12), y + Math.abs(u) * h * 0.09); c.rotate(u * 0.5);
        c.fillStyle = fade(c, -lw, -lh, lw * 0.6, lh * 0.5, light, color); c.beginPath(); c.moveTo(-lw, lh); c.bezierCurveTo(-lw * 1.15, -lh * 0.5, -lw * 0.5, -lh, 0, -lh); c.bezierCurveTo(lw * 0.5, -lh, lw * 1.15, -lh * 0.5, lw, lh); c.fill(); c.restore();
      }
    }
    c.fillStyle = color; c.beginPath(); c.ellipse(x, base, w * 0.55, h * 0.3, 0, 0, 7); c.fill();
  }

  // One depth layer of the landscape, w by h pixels. 0 sky, 1 far, 2 middle, 3 near.
  function vista(c, w, h, p, depth) {
    const rnd = seeded(77 + depth * 31);
    if (!depth) {
      const g = c.createLinearGradient(0, 0, 0, h); for (const [at, col] of p.sky) g.addColorStop(at, col); c.fillStyle = g; c.fillRect(0, 0, w, h);
      const x = w * 0.64, y = h * 0.2, r = h * 0.55, s = c.createRadialGradient(x, y, 0, x, y, r); s.addColorStop(0, p.sun); s.addColorStop(0.12, p.sun + 'cc'); s.addColorStop(1, p.sun + '00');
      c.fillStyle = s; c.fillRect(0, 0, w, h); c.fillStyle = p.sun; dot(c, x, y, h * 0.055); return;
    }
    const col = p.hills[depth - 1], light = depth === 1 ? p.haze : p.hills[depth - 2], base = h * 1.02, size = [0, 0.78, 0.55, 0.34][depth] * h;
    const spots = [[0.5, 0.2, 0.84], [0.08, 0.38, 0.95], [0.2, 0.62, 0.83, 1]][depth - 1];
    for (const at of spots) crag(c, w * at, base, size * (1 + rnd() * 0.35), size * (0.8 + rnd() * 0.3), col, light, rnd);
    // Server towers rise between the rocks, with a few lit windows.
    if (depth > 1) for (let i = 0; i < 9; i++) {
      const tw = h * (0.028 + rnd() * 0.03) * (depth === 2 ? 1 : 1.2), th = size * (0.45 + rnd() * 0.75), x = w * (0.03 + i * 0.118 + rnd() * 0.04);
      c.fillStyle = fade(c, 0, base - th, 0, base, light, col); rect(c, x, base - th, tw, th, [tw / 2, tw / 2, 0, 0]); c.fill();
      c.fillStyle = p.windows; for (let k = 0; k < 9; k++) if (rnd() > 0.45) { c.globalAlpha = 0.35 + rnd() * 0.5; c.fillRect(x + tw * 0.28, base - th + tw * 0.8 + k * h * 0.024, tw * 0.44, h * 0.006); } c.globalAlpha = 1;
    }
    // Haze gathers at the foot of every layer: this is what makes it look far away.
    c.save(); c.globalCompositeOperation = 'source-atop'; c.fillStyle = fade(c, 0, h * 0.5, 0, h, p.haze + '00', p.haze + ['', 'c0', '80', '40'][depth]); c.fillRect(0, h * 0.5, w, h * 0.5); c.restore();
    if (depth === 2) { c.strokeStyle = p.hills[2]; c.lineWidth = h * 0.003; for (let i = 0; i < 7; i++) { const x = w * (0.3 + rnd() * 0.3), y = h * (0.12 + rnd() * 0.16), b = h * 0.011; c.beginPath(); c.moveTo(x - b, y - b * 0.4); c.quadraticCurveTo(x - b * 0.3, y - b * 0.5, x, y); c.quadraticCurveTo(x + b * 0.3, y - b * 0.5, x + b, y - b * 0.4); c.stroke(); } }
  }

  // Dark reeds close to the viewer.
  function reeds(c, w, h, color) {
    const rnd = seeded(9); c.strokeStyle = c.fillStyle = color; c.lineCap = 'round';
    for (let g = 0; g < 11; g++) { const x = w * (g + rnd() * 0.7) / 11; for (let i = 0; i < 7; i++) {
      const a = (rnd() - 0.5) * 1.1, l = h * (0.4 + rnd() * 0.6), x0 = x + (i - 3) * h * 0.06, x1 = x0 + Math.sin(a) * l, y1 = h - Math.cos(a) * l;
      c.lineWidth = h * 0.022; c.beginPath(); c.moveTo(x0, h); c.quadraticCurveTo(x0, h - l * 0.6, x1, y1); c.stroke();
      if (i % 3 === 0) { c.save(); c.translate(x1, y1); c.rotate(a); c.beginPath(); c.ellipse(0, 0, h * 0.025, h * 0.085, 0, 0, 7); c.fill(); c.restore(); }
    } }
  }

  // A person standing at (0,0), about 60 units tall, facing right.
  function person(c, look, coat, o = {}) {
    const { t = 0, moving = false, dir = 1 } = o, dark = '#24122f';
    const swing = moving ? Math.sin(t * 12) : 0, bob = moving ? Math.abs(Math.cos(t * 12)) * 1.5 : 0, wind = Math.sin(t * (moving ? 9 : 2)) * (moving ? 3 : 1.5);
    c.save(); c.scale(dir, 1); c.translate(0, -bob); c.lineCap = c.lineJoin = 'round';
    c.strokeStyle = dark; c.lineWidth = 4.2;
    line(c, 0, -26, -swing * 5 - 1, -13, -swing * 10 - 1, -2); line(c, 0, -26, swing * 5 + 1, -13, swing * 10 + 1, -2);
    c.lineWidth = 3; line(c, -swing * 10 - 1, -1.5, -swing * 10 + 4, -1.5); line(c, swing * 10 + 1, -1.5, swing * 10 + 6, -1.5);
    c.strokeStyle = coat; c.lineWidth = 3.6; line(c, -1, -40, swing * 5 - 3, -32, swing * 8 - 2, -25);
    // long coat, darker towards the hem
    const g = c.createLinearGradient(0, -46, 0, -14); g.addColorStop(0, coat); g.addColorStop(0.5, coat); g.addColorStop(1, dark); c.fillStyle = g;
    c.beginPath(); c.moveTo(-4, -45); c.quadraticCurveTo(-8, -32, -10 - (moving ? 3 : 0), -15 + wind * 0.4); c.lineTo(6, -16); c.quadraticCurveTo(7, -32, 4, -45); c.closePath(); c.fill();
    c.fillStyle = '#24122f55'; c.beginPath(); c.moveTo(-4, -45); c.quadraticCurveTo(-8, -32, -10 - (moving ? 3 : 0), -15 + wind * 0.4); c.lineTo(-4, -15); c.quadraticCurveTo(-3, -32, -1, -45); c.closePath(); c.fill();
    c.strokeStyle = coat; line(c, 1, -40, -swing * 5 + 4, -32, -swing * 8 + 6, -25);
    c.fillStyle = look.skin; dot(c, -swing * 8 + 7, -24, 2);
    // head, with the hair styles drawn on a larger grid
    c.save(); c.translate(0.5, -44); c.scale(0.74, 0.74); c.translate(0, 38);
    if (look.style === 'long') { c.fillStyle = look.hair; c.beginPath(); c.moveTo(-6, -54); c.quadraticCurveTo(-15, -42, -14 - wind, -24); c.quadraticCurveTo(-5, -27, 0, -38); c.fill(); }
    c.fillStyle = look.skin; rect(c, -8, -55, 17, 17, 8); c.fill();
    c.fillStyle = dark; dot(c, 5, -47, 1.5); c.fillStyle = look.hair;
    if (look.style === 'short') { rect(c, -9, -58, 18, 8, [8, 8, 2, 2]); c.fill(); rect(c, -9, -54, 6, 10, 3); c.fill(); }
    if (look.style === 'long') { rect(c, -10, -58, 19, 8, [8, 8, 2, 2]); c.fill(); rect(c, -11, -54, 7, 18, 3); c.fill(); }
    if (look.style === 'bun') { rect(c, -9, -58, 18, 7, [8, 8, 2, 2]); c.fill(); rect(c, -9, -54, 5, 9, 3); c.fill(); dot(c, -8, -60, 5.5); }
    if (look.style === 'afro') { dot(c, -2, -55, 12); dot(c, -8, -49, 8); c.fillStyle = look.skin; rect(c, -2, -52, 11, 14, 5); c.fill(); c.fillStyle = dark; dot(c, 5, -47, 1.5); }
    if (look.style === 'scarf') { rect(c, -10, -58, 19, 8, [9, 9, 2, 2]); c.fill(); rect(c, -11, -55, 9, 19, 5); c.fill(); rect(c, -9, -41, 17, 6, 3); c.fill(); }
    if (look.style === 'beard') { rect(c, -3, -44, 12, 8, [1, 1, 6, 6]); c.fill(); }
    c.restore();
    // a scarf that trails in the wind
    c.strokeStyle = coat; c.lineWidth = 3.6; line(c, -4, -43.5, 4, -43.5); c.lineWidth = 3;
    c.beginPath(); c.moveTo(-4, -43); if (moving) c.quadraticCurveTo(-11, -44 + wind, -21, -39 + wind * 1.6); else c.quadraticCurveTo(-9, -42, -10 - wind, -31); c.stroke();
    c.restore();
  }

  // The AI's guess: the same person as a glowing figure.
  function ghost(c, look, o) {
    const g = c.createRadialGradient(0, -30, 4, 0, -30, 46); g.addColorStop(0, '#ff5a66aa'); g.addColorStop(1, '#ff5a6600'); c.fillStyle = g; c.fillRect(-46, -76, 92, 92);
    person(c, { ...look, skin: '#ffd0cc', hair: '#ff3f50' }, '#ff5a66', o);
  }

  function drone(c, d, t, stunned) {
    const fall = d.fall || 0; // 0 flying, 1 wrecked on the floor
    c.save(); c.translate(d.x, floorY(d.floor) - 40 + (d.dead ? fall * fall * 31 : Math.sin(t * 3 + d.floor) * 3));
    if (d.dead) { c.rotate(fall * 0.45); c.globalAlpha = 1 - fall * 0.35; }
    else if (stunned) c.rotate(Math.sin(t * 25) * 0.15);
    c.scale(d.dir, 1);
    c.fillStyle = '#24122f'; c.beginPath(); c.ellipse(-1, 0, 20, 10, 0, 0, 7); c.fill();
    c.fillStyle = '#6b4a78'; c.beginPath(); c.ellipse(-3, -4, 14, 4, 0, 0, 7); c.fill();
    c.fillStyle = stunned || d.dead ? '#a98fb5' : d.see > 0.3 ? '#ff2338' : '#ff6a72'; dot(c, 12, 0, 6);
    c.fillStyle = '#fff'; dot(c, 14, -2, 2);
    c.strokeStyle = '#24122f'; c.lineWidth = 3; line(c, -12, -9, -12, -17); line(c, 6, -9, 6, -17);
    const r = d.dead ? 5 : 9 + Math.sin(t * 60) * 3; line(c, -12 - r, -17, -12 + r, -17); line(c, 6 - r, -17, 6 + r, -17);
    c.restore();
  }

  // Hazy things at the back of a room. theme: 0 plant, 1 offices, 2 cooling, 3 servers.
  function backdrop(c, theme, x, y, p) {
    c.fillStyle = p.back; c.strokeStyle = p.back; c.lineWidth = 3;
    if (theme === 0) { rect(c, x - 17, y - 42, 34, 42, [17, 17, 0, 0]); c.fill(); line(c, x, y - 42, x, y - 84); c.fillStyle = p.windows; c.globalAlpha = 0.5; dot(c, x, y - 24, 4); }
    if (theme === 1) { rect(c, x - 28, y - 21, 56, 4, 2); c.fill(); c.fillRect(x - 23, y - 18, 4, 18); c.fillRect(x + 19, y - 18, 4, 18); rect(c, x - 13, y - 42, 26, 17, 3); c.fill(); c.fillRect(x - 2, y - 26, 4, 6); c.fillStyle = p.windows; c.globalAlpha = 0.45; rect(c, x - 10, y - 39, 20, 11, 2); c.fill(); }
    if (theme === 2) { line(c, x, y - 84, x, y - 50); c.beginPath(); c.arc(x, y - 32, 19, 0, 7); c.stroke(); for (let a = 0; a < 5; a++) { c.save(); c.translate(x, y - 32); c.rotate(a * 1.257); c.beginPath(); c.ellipse(0, -9, 4, 9, 0.3, 0, 7); c.fill(); c.restore(); } }
    if (theme === 3) for (const d of [-22, 2]) { c.globalAlpha = 1; c.fillStyle = p.back; rect(c, x + d, y - 64, 20, 64, [6, 6, 0, 0]); c.fill(); c.fillStyle = p.windows; c.globalAlpha = 0.5; for (let k = 0; k < 6; k++) c.fillRect(x + d + 5, y - 55 + k * 8, 4 + (k * 7 + x) % 8, 2); }
    c.globalAlpha = 1;
  }

  // One building, transparent where the landscape shows through. Drawn once per palette.
  function building(c, w, p, o = {}) {
    const { width = W, floors = FLOORS } = o;
    for (let f = 0; f < floors; f++) {
      const y = floorY(f), top = y - FLOOR_H, theme = [0, 1, 2, 3, 1, 2, 3][f];
      c.fillStyle = fade(c, 0, top, 0, y, ...p.wall); c.fillRect(0, top, width, FLOOR_H);
      for (let x = 75; x < width; x += 150) backdrop(c, theme, x, y, p);
      // cables sag along the ceiling
      c.strokeStyle = p.line; c.lineWidth = 2; for (let x = -40; x < width; x += 190) { const e = Math.min(width, x + 190), a = Math.max(0, x); c.beginPath(); c.moveTo(a, top + 6); c.quadraticCurveTo((a + e) / 2, top + 20 + (x * 7 + f * 40) % 13, e, top + 6); c.stroke(); }
    }
    for (const e of w.exits) for (const f of [e.low, e.low + 1]) if (f < floors && e.x < width) exit(c, e, f, p);
    for (const l of w.lockers) if (l.floor < floors && l.x < width) {
      const y = floorY(l.floor); c.fillStyle = p.solid; rect(c, l.x - 17, y - 66, 34, 66, [5, 5, 0, 0]); c.fill();
      c.fillStyle = p.line; c.fillRect(l.x - 1, y - 62, 2, 62); c.fillStyle = p.rim; c.globalAlpha = 0.7; for (const k of [0, 5, 10]) { c.fillRect(l.x - 12, y - 56 + k, 8, 1.6); c.fillRect(l.x + 4, y - 56 + k, 8, 1.6); } c.globalAlpha = 1;
    }
  }

  // Doors are the lights in the room: whatever glows can be used.
  function exit(c, e, f, p) {
    const y = floorY(f), up = f === e.low, x = e.x, vent = e.type === 'vent', hw = vent ? 23 : 27, h = vent ? 46 : 70, y0 = vent ? y - 6 : y;
    const pool = c.createRadialGradient(x, y, 2, x, y, 62); pool.addColorStop(0, p.glow[0] + '99'); pool.addColorStop(1, p.glow[0] + '00');
    c.save(); c.beginPath(); c.rect(x - 70, y - 74, 140, 74); c.clip(); c.fillStyle = pool; c.fillRect(x - 70, y - 74, 140, 74); c.restore();
    c.fillStyle = p.solid; rect(c, x - hw, y0 - h, hw * 2, h, e.type === 'lift' ? 3 : [14, 14, 0, 0]); c.fill();
    c.fillStyle = fade(c, 0, y0 - h, 0, y0, ...p.glow); rect(c, x - hw + 5, y0 - h + 5, hw * 2 - 10, h - (vent ? 10 : 5), e.type === 'lift' ? 1 : [10, 10, 0, 0]); c.fill();
    c.fillStyle = p.solid;
    if (e.type === 'stairs') { const s = up ? 1 : -1; c.beginPath(); c.moveTo(x - 22 * s, y); for (let i = 0; i < 6; i++) { c.lineTo(x + (-22 + i * 7.3) * s, y - (i + 1) * 8); c.lineTo(x + (-14.7 + i * 7.3) * s, y - (i + 1) * 8); } c.lineTo(x + 22 * s, y); c.fill(); }
    if (e.type === 'lift') { c.fillRect(x - 1.5, y - 65, 3, 65); c.fillRect(x - 22, y - 50, 44, 2); }
    if (vent) for (let i = 0; i < 4; i++) c.fillRect(x - 18, y0 - h + 11 + i * 8, 36, 3.5);
    c.fillStyle = p.hot; c.strokeStyle = p.solid; c.lineWidth = 2; c.beginPath();
    const ay = y - 80; if (up) { c.moveTo(x - 7, ay + 5); c.lineTo(x + 7, ay + 5); c.lineTo(x, ay - 5); } else { c.moveTo(x - 7, ay - 5); c.lineTo(x + 7, ay - 5); c.lineTo(x, ay + 5); }
    c.closePath(); c.stroke(); c.fill();
  }

  // Floors, walls and roof: always visible, also around floors not yet explored.
  function frame(c, p, o = {}) {
    const { width = W, floors = FLOORS } = o, top = floorY(floors);
    for (let f = 0; f <= floors; f++) { const y = floorY(f); c.fillStyle = p.solid; c.fillRect(-8, y, width + 16, f ? 8 : 10); c.fillStyle = p.rim; c.globalAlpha = 0.75; c.fillRect(-8, y, width + 16, 1.6); c.globalAlpha = 1; }
    c.fillStyle = p.solid; c.fillRect(-8, top, 8, SEAM - top); c.fillRect(width, top, 8, SEAM - top);
    for (const x of [130, 520, 1080]) if (x + 110 < width) { rect(c, x, top - 16, 80, 16, [8, 8, 0, 0]); c.fill(); rect(c, x + 88, top - 9, 26, 9, [4, 4, 0, 0]); c.fill(); }
    c.fillRect(width * 0.57, top - 28, 2.5, 28);
  }

  function station(c, s, p, active, t) {
    const y = floorY(s.floor), x = s.x, hot = active ? p.hot : s.done ? p.dim : p.rim;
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

  root.Art = { REAL, DREAM, LOOKS, COATS, person, ghost, vista, reeds, frame, fade, drone, building, station, rect, dot, line };
})(globalThis);
