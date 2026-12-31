// All drawing. Everything is vector code, so there are no image files.
(function (root) {
  const { W, FLOOR_H, FLOORS, SEAM, floorY } = root.World;
  // The real world changes with the time of day. sunAt: position in the sky, 0 to 1.
  // wall: top and bottom of a room, always lighter at the floor so dark figures stand out.
  // mist: two tints for floors not yet explored. ui: panel and button colours.
  const TIMES = {
    dawn: {
      sky: [[0, '#b9cfe6'], [0.35, '#e6d3dc'], [0.62, '#f6c3b4'], [1, '#a78bb0']], sun: '#fff3e0', sunAt: [0.24, 0.42], haze: '#edc3c0',
      hills: ['#cda9bd', '#9c86ae', '#645a8c'], windows: '#fff0c4', wall: ['rgba(78,72,122,.6)', 'rgba(246,206,196,.55)'], back: '#746a9c', solid: '#231f40', line: '#443c68', rim: '#ffe6d6', glow: ['#fff4d2', '#f7b08e'], mist: ['#6f699b', '#66608f'], ui: ['#5c5688', '#2f2b52']
    },
    morning: {
      sky: [[0, '#8fd0d6'], [0.45, '#cfe8d8'], [0.75, '#f7e7c0'], [1, '#8db4a8']], sun: '#fffbe6', sunAt: [0.36, 0.24], haze: '#cfe3c8',
      hills: ['#9cc7b8', '#6aa39c', '#3d7078'], windows: '#fff6cf', wall: ['rgba(40,88,98,.6)', 'rgba(226,236,204,.55)'], back: '#4f8788', solid: '#12303a', line: '#2b5660', rim: '#f4ffe0', glow: ['#fff6cc', '#f5b878'], mist: ['#5a8f92', '#528588'], ui: ['#33707a', '#163e48']
    },
    noon: {
      sky: [[0, '#5fb2dc'], [0.45, '#a9dcec'], [0.8, '#f3eccb'], [1, '#c3b98f']], sun: '#ffffff', sunAt: [0.52, 0.13], haze: '#e6e2c4',
      hills: ['#b5cfc0', '#87aa9a', '#58807c'], windows: '#ffffff', wall: ['rgba(48,84,112,.55)', 'rgba(244,234,200,.6)'], back: '#64899a', solid: '#1b2f42', line: '#3c5a70', rim: '#fffbe0', glow: ['#fff8d6', '#f3bd74'], mist: ['#6b92a4', '#628899'], ui: ['#3a6886', '#1a3a55']
    },
    golden: {
      sky: [[0, '#f0b45c'], [0.35, '#f8d083'], [0.65, '#f09a5c'], [1, '#96493f']], sun: '#fff7d0', sunAt: [0.7, 0.34], haze: '#f3b878',
      hills: ['#df9a62', '#b56a4c', '#7a3f3c'], windows: '#fff0a8', wall: ['rgba(112,54,40,.6)', 'rgba(255,202,130,.55)'], back: '#96543f', solid: '#35161a', line: '#5f2c2a', rim: '#ffe7a8', glow: ['#fff6c0', '#ffb55e'], mist: ['#a1624c', '#955845'], ui: ['#85453a', '#45201f']
    },
    dusk: {
      sky: [[0, '#f7e3c3'], [0.3, '#f2bfa6'], [0.62, '#c9809a'], [1, '#7d4d80']], sun: '#fff6dc', sunAt: [0.64, 0.2], haze: '#e7a5a0',
      hills: ['#d4939a', '#a4668a', '#6b3f70'], windows: '#ffe2a6', wall: ['rgba(92,52,104,.62)', 'rgba(238,170,152,.5)'], back: '#7b4c7c', solid: '#2c1838', line: '#4a2b56', rim: '#ffd9b0', glow: ['#fff0c4', '#f6a87c'], mist: ['#6d446f', '#643c69'], ui: ['#6a3f74', '#3b2149']
    },
    twilight: {
      sky: [[0, '#2f2f6e'], [0.4, '#6a4f9a'], [0.72, '#c4709c'], [1, '#5a3a78']], sun: '#ffc9b8', sunAt: [0.78, 0.7], stars: 60, haze: '#9a639c',
      hills: ['#7d5296', '#573f80', '#352c62'], windows: '#ffd98a', lit: 1.4, wall: ['rgba(46,38,92,.65)', 'rgba(176,116,170,.55)'], back: '#594688', solid: '#17122f', line: '#352c5c', rim: '#e8b8e0', glow: ['#ffeab0', '#f0906e'], mist: ['#4d3f7c', '#463973'], ui: ['#4f417f', '#261f4c']
    },
    night: {
      sky: [[0, '#0b1233'], [0.5, '#1c2a5c'], [0.85, '#3c4a86'], [1, '#27305f']], sun: '#eaf0ff', sunAt: [0.72, 0.22], moon: true, stars: 150, haze: '#3d4c8a',
      hills: ['#2c3a72', '#202c5c', '#141c42'], windows: '#ffd36e', lit: 2, wall: ['rgba(18,26,66,.6)', 'rgba(98,116,186,.55)'], back: '#3b4a88', solid: '#090d24', line: '#28336a', rim: '#aebcf4', glow: ['#ffe9a4', '#f2a052'], mist: ['#2f3c74', '#29356a'], ui: ['#34427e', '#121a40']
    }
  };
  // Later levels: weather and stranger light, built on the hours above.
  Object.assign(TIMES, {
    frost: { ...TIMES.morning, sky: [[0, '#a8c4e4'], [0.45, '#dbe8f6'], [0.75, '#fbf0f0'], [1, '#a9bdd8']], sunAt: [0.3, 0.3], haze: '#e4ecf6', hills: ['#c3d3e8', '#93abcb', '#5d779f'], wall: ['rgba(52,78,122,.55)', 'rgba(236,242,252,.6)'], back: '#7690b6', solid: '#17264a', line: '#3f5888', rim: '#ffffff', mist: ['#7f98bd', '#758eb4'], ui: ['#48659a', '#1d3260'] },
    storm: { ...TIMES.night, sky: [[0, '#1d2a30'], [0.5, '#3d5258'], [0.85, '#7d8a80'], [1, '#39494c']], sun: '#dfe8dc', sunAt: [0.6, 0.18], moon: false, stars: 0, haze: '#64767a', hills: ['#566a6c', '#3c5054', '#25363b'], wall: ['rgba(22,38,44,.65)', 'rgba(142,160,150,.5)'], back: '#4c6468', solid: '#0d191d', line: '#30474c', rim: '#cfe0d4', mist: ['#445a5e', '#3d5357'], ui: ['#3d5a60', '#152a30'] },
    mirror: { ...TIMES.twilight, sky: [[0, '#2c0b1f'], [0.45, '#7a2340'], [0.75, '#d9566a'], [1, '#5c1b34']], sun: '#ffd0cc', sunAt: [0.5, 0.45], stars: 0, haze: '#a83a55', hills: ['#8e2f49', '#661f3a', '#43122a'], wall: ['rgba(66,14,38,.65)', 'rgba(232,106,122,.5)'], back: '#7d2a46', solid: '#210714', line: '#571a34', rim: '#ffc0bd', mist: ['#6f2440', '#651f3a'], ui: ['#74284a', '#330d24'] },
    aurora: { ...TIMES.night, sky: [[0, '#0a1a34'], [0.35, '#14685f'], [0.6, '#5fd3a0'], [1, '#1d3a5c']], sunAt: [0.8, 0.16], haze: '#2f8a80', hills: ['#2a6f74', '#1c4c5c', '#122f44'], wall: ['rgba(12,38,56,.62)', 'rgba(110,206,176,.45)'], back: '#2f6b74', solid: '#071824', line: '#1f4a58', rim: '#baf5dc', mist: ['#25575f', '#204f58'], ui: ['#2a6a70', '#0d2c3c'] },
    ember: { ...TIMES.golden, sky: [[0, '#1c0a1c'], [0.4, '#5c1730'], [0.72, '#e0552f'], [1, '#3c0f1e']], sun: '#ffd24a', sunAt: [0.5, 0.6], haze: '#a8362c', hills: ['#8c2c30', '#5f1b2a', '#36101f'], wall: ['rgba(48,12,28,.65)', 'rgba(255,140,74,.5)'], back: '#7c2a30', solid: '#18060f', line: '#4c1722', rim: '#ffcf9a', mist: ['#6a2430', '#601f2c'], ui: ['#7c2f34', '#300f1c'] }
  });
  TIMES.eclipse = { ...TIMES.twilight, sky: [[0, '#07030f'], [0.4, '#2b0a2e'], [0.75, '#a02148'], [1, '#22081c']], sun: '#ff5a4a', sunAt: [0.5, 0.35], stars: 110, haze: '#6e1a3a', hills: ['#54173a', '#380f2c', '#1e0819'], windows: '#ff8b91', wall: ['rgba(30,8,28,.7)', 'rgba(206,74,104,.5)'], back: '#5c1b3c', solid: '#10040d', line: '#3a1028', rim: '#ffb0b4', mist: ['#4a1530', '#42122b'], ui: ['#6a1a3a', '#1c0716'] };
  for (const k in TIMES) Object.assign(TIMES[k], { hot: '#ffe14a', dim: TIMES[k].back });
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

  // Colours as numbers, so that shades can be mixed from the few in each palette.
  const rgb = s => s[0] === '#' ? [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)) : s.match(/[\d.]+/g).slice(0, 3).map(Number);
  const blend = (a, b, k, alpha = 1) => { const x = rgb(a), y = rgb(b); return `rgba(${x.map((v, i) => Math.round(v + (y[i] - v) * k)).join()},${alpha})`; };
  const EYE = '#ff5a66'; // the AI's own colour, the same as its ghost
  function glow(c, x, y, r, color, a = 1) { const [i, j, k] = rgb(color), g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${i},${j},${k},${a})`); g.addColorStop(1, `rgba(${i},${j},${k},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }

  // Smoke from a burning city: soft lobes that rise and lean with the wind.
  function plume(c, x, base, w, h, color, light, rnd) {
    for (let i = 33; i >= 0; i--) {
      const k = i / 33, r = w * (0.15 + k * 0.4) * (0.75 + rnd() * 0.45), px = x + w * 1.5 * k ** 1.7 + (rnd() - 0.5) * w * (0.2 + k * 0.9), py = base - h * k + (rnd() - 0.5) * r * 0.5;
      c.fillStyle = fade(c, px - r * 0.4, py - r, px + r * 0.3, py + r * 0.7, light, color); c.beginPath(); c.ellipse(px, py, r, r * 0.84, 0, 0, 7); c.fill();
    }
  }
  // Thins out everything drawn so far towards the top.
  function thin(c, w, h, y0, y1) { c.save(); c.globalCompositeOperation = 'destination-out'; c.fillStyle = fade(c, 0, y0, 0, y1, 'rgba(0,0,0,.92)', 'rgba(0,0,0,.25)'); c.fillRect(0, 0, w, h); c.restore(); }

  // A heap of broken concrete: tilted slabs, lit on their upper edge, with bent steel in between.
  function rubble(c, x, base, w, h, color, light, rnd) {
    const n = 26; c.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const k = i / (n - 1), u = (rnd() * 2 - 1) * (0.35 + k * 0.65), y = base - h * (1 - u * u) * (1 - k) * 0.95, sw = w * (0.05 + rnd() * 0.09), sh = h * (0.12 + rnd() * 0.2);
      if (i % 5 === 1) { c.strokeStyle = color; c.lineWidth = h * 0.018; c.beginPath(); c.moveTo(x + u * w / 2, y); c.quadraticCurveTo(x + u * w / 2, y - h * 0.3, x + u * w / 2 + (rnd() - 0.5) * h * 0.4, y - h * (0.3 + rnd() * 0.2)); c.stroke(); }
      c.save(); c.translate(x + u * w / 2, y); c.rotate(u * 0.55 + (rnd() - 0.5) * 0.9); c.fillStyle = fade(c, 0, -sh, sw * 0.3, sh * 0.8, light, color);
      c.beginPath(); c.moveTo(-sw, -sh * (0.5 + rnd() * 0.5)); c.lineTo(-sw * 0.1, -sh * (0.8 + rnd() * 0.3)); c.lineTo(sw * (0.7 + rnd() * 0.3), -sh * (0.4 + rnd() * 0.5)); c.lineTo(sw, sh * 1.4); c.lineTo(-sw * 0.9, sh * 1.4); c.closePath(); c.fill(); c.restore();
    }
    c.fillStyle = color; c.beginPath(); c.moveTo(x - w * 0.6, base); c.lineTo(x - w * 0.3, base - h * 0.2); c.lineTo(x + w * 0.1, base - h * 0.14); c.lineTo(x + w * 0.33, base - h * 0.22); c.lineTo(x + w * 0.6, base); c.fill();
  }

  // One of the AI's own towers: far too large, no windows for people, one eye.
  function mind(c, x, base, w, h, color, light, p) {
    const top = base - h, side = (s, a, b) => { c.beginPath(); c.moveTo(x + s * w * a, base); c.quadraticCurveTo(x + s * w * a * 0.42, base - h * 0.42, x + s * w * b, top + h * 0.05); c.lineTo(x, top); c.lineTo(x, base); c.fill(); };
    c.fillStyle = light; side(-1, 0.62, 0.17); c.fillStyle = color; side(1, 0.62, 0.17);
    c.strokeStyle = color; c.lineWidth = w * 0.035; for (const s of [-1, 1]) for (const k of [0.95, 1.35]) { c.beginPath(); c.moveTo(x + s * w * 0.14, top + h * (0.2 + k * 0.16)); c.quadraticCurveTo(x + s * w * k * 0.55, base - h * 0.32, x + s * w * k, base); c.stroke(); }
    c.fillStyle = p.windows; c.globalAlpha = 0.6; for (let i = 0; i < 15; i++) { const y = top + h * (0.27 + i * 0.04), l = w * (0.05 + i * 0.006); c.fillRect(x - l / 2, y, l, h * 0.005); } c.globalAlpha = 1;
    // the eye sits in a six-sided frame, like the panels it hangs around the sun
    const ey = top + h * 0.15, r = w * 0.36, hex = (k, col) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 6; i++) c.lineTo(x + r * k * Math.sin(i * Math.PI / 3), ey + r * k * Math.cos(i * Math.PI / 3)); c.closePath(); c.fill(); };
    glow(c, x, ey, r * 2.8, EYE, 0.5); hex(1, light); hex(0.86, color); hex(0.52, EYE); hex(0.2, '#fff1e6');
    c.strokeStyle = light; c.lineWidth = r * 0.07; for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, q = Math.sin(a), k = Math.cos(a); line(c, x + r * 0.6 * q, ey + r * 0.6 * k, x + r * 0.86 * q, ey + r * 0.86 * k); }
  }

  // A skyscraper people left behind: broken top, bare floors, dark windows.
  function ruin(c, x, base, w, h, lean, color, light, p, rnd) {
    const n = 6, cut = Array.from({ length: n + 1 }, (_, i) => h * (0.03 + 0.2 * rnd() + (lean > 0 ? i : n - i) / n * 0.13)), rows = Math.floor(h / (w * 0.17)), step = h / rows, cw = w / 5;
    c.save(); c.translate(x, base); c.rotate(lean); c.beginPath(); c.moveTo(-w / 2, h * 0.1); cut.forEach((d, i) => { c.lineTo(-w / 2 + w * i / n, -h + d); if (i < n) c.lineTo(-w / 2 + w * (i + 0.55) / n, -h + d + w * 0.05); }); c.lineTo(w / 2, h * 0.1); c.closePath();
    c.fillStyle = fade(c, -w / 2, -h, w / 2, 0, light, color); c.fill();
    c.save(); c.clip(); for (let r = 0; r < rows; r++) for (let i = 0; i < 5; i++) { const k = rnd(), hole = r > rows * 0.62 && k > 0.6; c.fillStyle = k < 0.05 ? p.windows : color; c.globalAlpha = k < 0.05 ? 0.85 : hole ? 0.95 : 0.55; c.fillRect(-w / 2 + cw * (i + 0.2), -(r + 0.8) * step, cw * (hole ? 1 : 0.6), step * (hole ? 0.8 : 0.5)); }
    c.fillStyle = color; c.globalAlpha = 0.3; c.fillRect(w * 0.22, -h, w * 0.3, h * 1.1); c.restore();
    // bent steel sticks out where the top broke off
    c.globalAlpha = 1; c.strokeStyle = color; c.lineWidth = Math.max(1, w * 0.022); for (let i = 1; i < n; i++) { const a = -w / 2 + w * i / n, b = -h + cut[i]; c.beginPath(); c.moveTo(a, b + 2); c.quadraticCurveTo(a, b - w * 0.13, a + (rnd() - 0.4) * w * 0.22, b - w * (0.14 + rnd() * 0.16)); c.stroke(); }
    c.restore();
  }

  // A builder: a machine as tall as a house on four thin legs, clearing the ground for more towers.
  function walker(c, x, base, s, color, light) {
    c.strokeStyle = color; c.lineCap = c.lineJoin = 'round'; const y = base - s;
    for (const [hip, knee, foot] of [[-0.2, -0.5, -0.42], [-0.08, -0.24, -0.12], [0.1, 0.3, 0.2], [0.2, 0.56, 0.5]]) { c.lineWidth = s * 0.045; line(c, x + hip * s, y, x + knee * s, y + s * 0.3); c.lineWidth = s * 0.03; line(c, x + knee * s, y + s * 0.3, x + foot * s, base); }
    c.fillStyle = fade(c, x, y - s * 0.2, x, y + s * 0.1, light, color); rect(c, x - s * 0.32, y - s * 0.17, s * 0.64, s * 0.24, [s * 0.14, s * 0.18, s * 0.05, s * 0.05]); c.fill();
    c.lineWidth = s * 0.03; line(c, x - s * 0.18, y - s * 0.16, x - s * 0.24, y - s * 0.36); line(c, x + s * 0.3, y, x + s * 0.52, y + s * 0.06, x + s * 0.56, y + s * 0.24);
    glow(c, x + s * 0.2, y - s * 0.05, s * 0.24, EYE, 0.6); c.fillStyle = EYE; dot(c, x + s * 0.2, y - s * 0.05, s * 0.045);
  }

  // One depth layer of the landscape, w by h pixels. 0 sky, 1 far, 2 middle, 3 near.
  // The day after: the city is in ruins, the AI builds on top of it and has started to fence in the sun.
  function vista(c, w, h, p, depth) {
    const rnd = seeded(77 + depth * 31);
    if (!depth) {
      const g = c.createLinearGradient(0, 0, 0, h); for (const [at, col] of p.sky) g.addColorStop(at, col); c.fillStyle = g; c.fillRect(0, 0, w, h);
      const x = w * (p.sunAt || [0.64])[0], y = h * (p.sunAt || [0, 0.2])[1], r = h * (p.moon ? 0.4 : 0.55), s = c.createRadialGradient(x, y, 0, x, y, r); s.addColorStop(0, p.sun + (p.moon ? '66' : 'ff')); s.addColorStop(0.12, p.sun + (p.moon ? '44' : 'cc')); s.addColorStop(1, p.sun + '00');
      c.fillStyle = p.sun; for (let i = 0; i < (p.stars || 0); i++) { const sy = rnd() ** 1.5 * h * 0.7; c.globalAlpha = (0.3 + rnd() * 0.7) * (1 - sy / h); dot(c, rnd() * w, sy, h * (0.0012 + rnd() * 0.0018)); } c.globalAlpha = 1;
      c.fillStyle = s; c.fillRect(0, 0, w, h); c.fillStyle = p.sun; const m = h * 0.055;
      if (p.moon) { c.beginPath(); c.arc(x, y, m, 0.6, 3.9, false); c.quadraticCurveTo(x + m * 0.1, y + m * 0.25, x + m * Math.cos(0.6), y + m * Math.sin(0.6)); c.fill(); } else dot(c, x, y, m);
      // Panels close around it, plate by plate.
      const q = m * 0.27; c.fillStyle = p.hills[1];
      for (let a = -9; a <= 9; a++) for (let b = -9; b <= 9; b++) {
        const hx = q * 1.74 * (a + b / 2), hy = q * 1.5 * b, d = Math.hypot(hx, hy) / m, turn = Math.cos(Math.atan2(hy, hx) - 0.7); if (d > 2.3 || rnd() > (d < 1 ? 0.12 + turn * 0.75 : (2.35 - d) * (0.3 + turn * 0.5))) continue;
        c.globalAlpha = d < 1 ? 0.85 : 0.6 * (2.5 - d) / 1.5; c.beginPath(); for (let i = 0; i < 6; i++) { const k = i * Math.PI / 3 + Math.PI / 6; c.lineTo(x + hx + q * 0.9 * Math.cos(k), y + hy + q * 0.9 * Math.sin(k)); } c.fill();
      }
      c.strokeStyle = p.hills[1]; c.lineWidth = h * 0.0022; for (const [k, tilt] of [[2.7, -0.3], [3.3, 0.24]]) { c.globalAlpha = 0.45; c.beginPath(); c.ellipse(x, y, m * k, m * k * 0.3, tilt, 0, 7); c.stroke(); } c.globalAlpha = 1;
      // Old satellites burn up on the way down.
      for (const [fx, fy, l] of [[0.1, 0.17, 0.13], [0.42, 0.07, 0.09], [0.9, 0.24, 0.12], [0.8, 0.06, 0.07]]) { const x1 = w * fx, y1 = h * fy, x0 = x1 + h * l, y0 = y1 - h * l * 0.55; c.strokeStyle = fade(c, x0, y0, x1, y1, p.sun + '00', p.sun + 'dd'); c.lineWidth = h * 0.003; c.lineCap = 'round'; line(c, x0, y0, x1, y1); c.fillStyle = p.sun; dot(c, x1, y1, h * 0.0035); }
      return;
    }
    const col = p.hills[depth - 1], light = depth === 1 ? p.haze : p.hills[depth - 2], base = h * 1.02;
    if (depth === 1) {
      for (const [x, s] of [[0.13, 0.9], [0.45, 1.1], [0.72, 1]]) plume(c, w * x, base, h * 0.2 * s, h * 0.72 * s, col, light, rnd);
      thin(c, w, h, h * 0.2, h * 0.85);
      for (let i = 0; i < 34; i++) { const tw = h * (0.03 + rnd() * 0.04), th = h * (0.14 + rnd() * 0.24); ruin(c, w * (i + rnd() * 0.6) / 34, base, tw, th, (rnd() - 0.5) * 0.1, col, light, p, rnd); }
      for (const [x, s] of [[0.39, 0.8], [0.62, 0.94], [0.87, 0.86], [0.04, 0.66]]) mind(c, w * x, base, h * 0.17 * s, h * 0.9 * s, blend(p.hills[0], p.hills[1], 0.45), light, p);
    }
    if (depth === 2) {
      for (const [x, s] of [[0.24, 1], [0.93, 0.9]]) plume(c, w * x, base, h * 0.13 * s, h * 0.5 * s, col, light, rnd);
      thin(c, w, h, h * 0.42, h * 0.9);
      for (const [x, s, lean] of [[0.02, 0.5, 0.05], [0.1, 0.36, -0.13], [0.17, 0.56, 0.03], [0.29, 0.42, -0.05], [0.335, 0.3, 0.16], [0.43, 0.5, 0.04], [0.52, 0.38, -0.15], [0.58, 0.54, -0.03], [0.68, 0.44, 0.08], [0.77, 0.56, -0.04], [0.845, 0.34, -0.2], [0.9, 0.5, 0.04], [0.98, 0.4, -0.08]]) ruin(c, w * x, base, h * (0.075 + rnd() * 0.04), h * s, lean, col, light, p, rnd);
      for (const [x, s] of [[0.5, 0.27], [0.745, 0.23], [0.16, 0.22]]) walker(c, w * x, h * 0.87, h * s, blend(p.hills[1], p.hills[2], 0.6), light);
    }
    // Rubble at the foot, and between it the AI's own server towers, with a few lit windows.
    if (depth > 1) {
      const size = [0, 0, 0.2, 0.2][depth] * h, spots = [[0.06, 0.2, 0.47, 0.64, 0.82], [0.1, 0.3, 0.56, 0.75, 0.97]][depth - 2];
      if (depth === 3) for (let i = 0; i < 9; i++) {
        const tw = h * (0.034 + rnd() * 0.036), th = h * 0.34 * (0.45 + rnd() * 0.75), x = w * (0.03 + i * 0.118 + rnd() * 0.04);
        c.fillStyle = fade(c, 0, base - th, 0, base, light, col); rect(c, x, base - th, tw, th, [tw / 2, tw / 2, 0, 0]); c.fill();
        c.fillStyle = p.windows; for (let k = 0; k < 9; k++) if (rnd() > 0.45) { c.globalAlpha = Math.min(1, (0.35 + rnd() * 0.5) * (p.lit || 1)); c.fillRect(x + tw * 0.28, base - th + tw * 0.8 + k * h * 0.024, tw * 0.44, h * 0.006); } c.globalAlpha = 1;
      }
      for (const at of spots) rubble(c, w * at, base, size * (2.6 + rnd() * 0.9), size * (0.9 + rnd() * 0.5), col, light, rnd);
      if (depth === 3) {
        // A motorway that ends in mid-air, and power lines that carry nothing.
        const road = (a, b, y) => { c.fillStyle = col; c.beginPath(); c.moveTo(w * a, y); c.lineTo(w * b, y); c.lineTo(w * b - h * 0.02, y + h * 0.013); c.lineTo(w * b + h * 0.006, y + h * 0.024); c.lineTo(w * a, y + h * 0.024); c.fill(); c.fillStyle = light; c.fillRect(w * a, y - h * 0.002, w * (b - a), h * 0.004); c.fillStyle = col; for (let x = w * a + h * 0.05; x < w * b - h * 0.03; x += h * 0.17) c.fillRect(x, y + h * 0.02, h * 0.022, h); };
        road(-0.01, 0.17, h * 0.8); road(0.875, 1.01, h * 0.83);
        c.strokeStyle = col; c.lineCap = 'round'; const poles = [[0.33, 0.33, 0], [0.44, 0.3, 0.05], [0.66, 0.31, -0.04], [0.855, 0.32, 0.1]], tips = [];
        for (const [x, s, lean] of poles) { const X = w * x, H = h * s, at = (u, v) => [X + u * H + Math.sin(lean) * v * H, base - v * H]; c.lineWidth = h * 0.0035; line(c, ...at(-0.12, 0), ...at(-0.02, 1)); line(c, ...at(0.12, 0), ...at(0.02, 1)); for (let i = 0; i < 7; i++) { const a = i / 7, b = (i + 1) / 7, k = i % 2 ? 1 : -1; line(c, ...at(k * (0.12 - a * 0.1), a), ...at(-k * (0.12 - b * 0.1), b)); } for (const v of [0.72, 0.88]) line(c, ...at(-0.16, v), ...at(0.16, v)); tips.push([at(-0.16, 0.88), at(0.16, 0.88)]); }
        c.lineWidth = h * 0.0018; for (let i = 0; i + 1 < tips.length; i++) { const [a, b] = [tips[i][1], tips[i + 1][0]]; c.beginPath(); c.moveTo(...a); c.quadraticCurveTo((a[0] + b[0]) / 2, Math.max(a[1], b[1]) + h * 0.07, ...b); c.stroke(); }
      }
    }
    // Haze gathers at the foot of every layer: this is what makes it look far away.
    c.save(); c.globalCompositeOperation = 'source-atop'; c.fillStyle = fade(c, 0, h * 0.5, 0, h, p.haze + '00', p.haze + ['', 'c0', '80', '40'][depth]); c.fillRect(0, h * 0.5, w, h * 0.5); c.restore();
    // No birds any more: drones fly in formation.
    if (depth === 2) { c.fillStyle = c.strokeStyle = p.hills[2]; for (const [fx, fy, s] of [[0.36, 0.14, 1], [0.86, 0.1, 0.8], [0.56, 0.05, 0.7]]) for (let r = 0; r < 4; r++) for (let i = 0; i <= r; i++) { const x = w * fx + (i - r / 2) * h * 0.034 * s, y = h * fy + r * h * 0.016 * s, b = h * 0.006 * s; c.lineWidth = b * 0.35; c.beginPath(); c.ellipse(x, y, b, b * 0.5, 0, 0, 7); c.fill(); line(c, x - b * 1.8, y - b * 0.7, x + b * 1.8, y - b * 0.7); } }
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

  // ---------- floors ----------
  // Shades for walls and furniture, mixed from the palette. Furniture stays in the middle tones:
  // only what can be used is dark with a light in it.
  function shades(p) {
    const [a, b] = p.wall, base = p.inner ? blend(p.solid, p.line, 0.45) : p.back;
    return { top: blend(a, b, 0.12), low: blend(a, b, p.inner ? 1 : 0.9), dark: blend(base, p.solid, 0.38), mid: base, light: blend(base, p.rim, 0.26), pale: blend(base, p.rim, 0.5), screen: p.windows, lamp: p.glow[0], solid: p.solid, rim: p.rim, seam: blend(a, p.solid, 0.3, 0.35), shine: k => blend(p.rim, p.rim, 0, k), shade: k => blend(p.solid, p.solid, 0, k) };
  }
  // A box with light from the left and a bright upper edge.
  function block(c, m, x, y, w, h, r = 1.5, a = m.light, b = m.dark) { c.fillStyle = fade(c, x, 0, x + w, 0, a, b); rect(c, x, y, w, h, r); c.fill(); c.fillStyle = m.shine(0.4); c.fillRect(x + 1, y, w - 2, 1); }
  const shadow = (c, m, x, y, w) => { c.fillStyle = m.shade(0.28); c.beginPath(); c.ellipse(x, y - 1.5, w, 3, 0, 0, 7); c.fill(); };
  // A pipe with a highlight, along a list of points.
  function pipe(c, m, w, ...pts) { c.lineJoin = 'round'; c.lineCap = 'butt'; for (const [k, col] of [[1, m.dark], [0.7, m.mid], [0.22, m.pale]]) { c.lineWidth = w * k; c.strokeStyle = col; line(c, ...pts); } }
  function screen(c, m, x, y, w, h, kind) {
    c.fillStyle = m.dark; rect(c, x, y, w, h, 1.5); c.fill(); c.fillStyle = m.pale; c.globalAlpha = 0.8; c.fillRect(x + 1.5, y + 1.5, w - 3, h - 3); c.strokeStyle = m.dark; c.lineWidth = 1;
    if (kind === 0) for (let i = 0; i * 3 < h - 7; i++) c.fillRect(x + 3.5, y + 4 + i * 3, (w - 8) * (0.35 + (i * 37 % 60) / 100), 1.1);
    if (kind === 1) { c.beginPath(); for (let i = 0; i <= 8; i++) c.lineTo(x + 3 + (w - 6) * i / 8, y + h - 3 - (h - 7) * (i / 8) ** 2.2); c.stroke(); }
    if (kind === 2) for (let i = 0; i < 5; i++) { const k = 0.25 + (i * 53 % 70) / 100; c.fillStyle = m.dark; c.fillRect(x + 3.5 + i * (w - 6) / 5, y + h - 2.5 - (h - 6) * k, (w - 6) / 5 - 1.5, (h - 6) * k); }
    if (kind === 3) { c.fillStyle = EYE; dot(c, x + w / 2, y + h / 2, Math.min(w, h) * 0.17); c.beginPath(); c.ellipse(x + w / 2, y + h / 2, w * 0.32, h * 0.3, 0, 0, 7); c.stroke(); }
    c.globalAlpha = 1;
  }
  function plant(c, m, x, y, s = 1) { c.fillStyle = m.dark; for (let i = 0; i < 7; i++) { c.save(); c.translate(x, y - 11 * s); c.rotate((i - 3) * 0.36); c.beginPath(); c.ellipse(0, -10 * s, 2.4 * s, (11 - Math.abs(i - 3)) * s, 0, 0, 7); c.fill(); c.restore(); } block(c, m, x - 5 * s, y - 12 * s, 10 * s, 12 * s, [1, 1, 3, 3]); }
  function chair(c, m, x, y, dir) { c.strokeStyle = c.fillStyle = m.dark; c.lineWidth = 2; c.lineCap = 'round'; line(c, x, y - 12, x, y - 4); line(c, x - 6, y - 2, x, y - 5, x + 6, y - 2); rect(c, x - 7, y - 15, 14, 4, 2); c.fill(); rect(c, x + (dir > 0 ? -9 : 5.5), y - 33, 3.5, 19, 2); c.fill(); }
  const wheel = (c, m, x, y, r) => { c.strokeStyle = m.dark; c.lineWidth = 1.8; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); line(c, x - r, y, x + r, y); line(c, x, y - r, x, y + r); };
  function gauge(c, m, x, y, r) { c.fillStyle = m.dark; dot(c, x, y, r); c.fillStyle = m.pale; dot(c, x, y, r * 0.72); c.strokeStyle = m.dark; c.lineWidth = 1; line(c, x, y, x + r * 0.45, y - r * 0.35); }
  function fan(c, m, x, y, r) { c.fillStyle = m.dark; dot(c, x, y, r); c.fillStyle = m.light; for (let i = 0; i < 5; i++) { c.save(); c.translate(x, y); c.rotate(i * 1.257 + x); c.beginPath(); c.ellipse(r * 0.12, -r * 0.48, r * 0.2, r * 0.4, 0.45, 0, 7); c.fill(); c.restore(); } c.strokeStyle = m.shade(0.55); c.lineWidth = 0.9; for (const k of [0.4, 0.68, 0.95]) { c.beginPath(); c.arc(x, y, r * k, 0, 7); c.stroke(); } c.fillStyle = m.mid; dot(c, x, y, r * 0.17); }
  function rack(c, m, x, y, w, h, n) {
    block(c, m, x, y - h, w, h, 1.5, m.mid, m.dark); c.fillStyle = m.shade(0.4); c.fillRect(x + 2.5, y - h + 3, w - 5, h - 7);
    for (let i = 0; i * 6 < h - 13; i++) { const u = y - h + 4.5 + i * 6; c.fillStyle = m.mid; c.fillRect(x + 3.5, u, w - 7, 4.6); c.fillStyle = m.shade(0.4); for (let k = 0; k < 4; k++) c.fillRect(x + w - 6 - k * 2.4, u + 1, 1.2, 2.6); const s = (i * 7 + n * 5) % 9; c.fillStyle = s === 4 ? EYE : m.screen; c.globalAlpha = s < 5 ? 0.9 : 0.25; c.fillRect(x + 5, u + 1.5, 1.8, 1.8); c.globalAlpha = s % 3 ? 0.7 : 0.2; c.fillRect(x + 8, u + 1.5, 1.8, 1.8); c.globalAlpha = 1; }
    c.fillStyle = m.pale; c.fillRect(x + w - 2.2, y - h * 0.58, 1, 9);
  }

  // Which kind of floor is where, from the ground up.
  // A level with a single floor starts somewhere else in the list, so that levels differ.
  const KIND = ['plant', 'office', 'cooling', 'servers', 'control', 'cooling', 'hall'];

  // The furniture of one bay, 76 units wide and centred on x. n picks a variant.
  function furnish(c, m, kind, x, y, n) {
    const v = n % 3;
    if (kind === 'plant') {
      shadow(c, m, x, y, 36);
      if (v === 0) { pipe(c, m, 7, x - 17, y - 50, x - 17, y - 98); pipe(c, m, 7, x + 17, y - 50, x + 17, y - 98); for (const d of [-17, 17]) { block(c, m, x + d - 14, y - 58, 28, 53, [12, 12, 4, 4]); c.fillStyle = m.shade(0.3); c.fillRect(x + d - 14, y - 43, 28, 1.5); c.fillRect(x + d - 14, y - 17, 28, 1.5); c.fillStyle = m.dark; c.fillRect(x + d - 11, y - 6, 4, 6); c.fillRect(x + d + 7, y - 6, 4, 6); gauge(c, m, x + d, y - 32, 5); } }
      if (v === 1) { pipe(c, m, 8, x - 38, y - 15, x + 38, y - 15); pipe(c, m, 7, x - 22, y - 15, x - 22, y - 72, x + 22, y - 72, x + 22, y - 15); wheel(c, m, x - 22, y - 46, 7); wheel(c, m, x + 22, y - 46, 7); block(c, m, x - 13, y - 34, 26, 27, 3); c.fillStyle = m.shade(0.35); for (let i = 0; i < 5; i++) c.fillRect(x - 9, y - 30 + i * 4, 18, 1.6); block(c, m, x - 18, y - 7, 36, 7); gauge(c, m, x, y - 72, 6); }
      if (v === 2) { block(c, m, x - 34, y - 64, 30, 64, 2); block(c, m, x - 2, y - 64, 36, 64, 2); c.fillStyle = m.shade(0.3); c.fillRect(x - 20, y - 62, 1.2, 62); for (let i = 0; i < 6; i++) c.fillRect(x + 4, y - 22 + i * 3, 24, 1.3); gauge(c, m, x + 7, y - 53, 5); gauge(c, m, x + 22, y - 53, 5); for (let i = 0; i < 4; i++) { c.fillStyle = i === 2 ? EYE : m.screen; c.globalAlpha = 0.8; dot(c, x + 5 + i * 7, y - 39, 1.8); } c.globalAlpha = 1; c.fillStyle = m.screen; c.globalAlpha = 0.7; c.beginPath(); c.moveTo(x - 27, y - 38); c.lineTo(x - 19 - 0.5, y - 38); c.lineTo(x - 23.2, y - 46); c.fill(); c.globalAlpha = 1; pipe(c, m, 4, x + 16, y - 64, x + 16, y - 98); }
    }
    if (kind === 'office') {
      shadow(c, m, x, y, 36);
      if (v < 2) {
        const s = v ? -1 : 1; chair(c, m, x + s * 14, y, -s);
        block(c, m, x - 34, y - 26, 68, 3.5, 1, m.pale, m.mid); block(c, m, x - s * 22 - 10, y - 22, 20, 22, 1); c.fillStyle = m.shade(0.35); for (const k of [-15, -8]) c.fillRect(x - s * 22 - 7, y + k, 14, 1); c.fillStyle = m.dark; c.fillRect(x + s * 31 - 1.5, y - 22.5, 3, 22.5);
        for (const [d, k] of [[-21, v], [3, v + 1]]) { c.fillStyle = m.dark; c.fillRect(x + d + 7.5, y - 32, 3, 5); c.fillRect(x + d + 4, y - 27.5, 10, 1.5); screen(c, m, x + d, y - 45, 19, 14, k); }
        c.fillStyle = m.pale; c.fillRect(x + s * 25 - 4, y - 28, 9, 2); c.fillRect(x + s * 25 - 3, y - 29.5, 8, 1.5); c.strokeStyle = m.dark; c.lineWidth = 1.5; line(c, x - s * 28, y - 26, x - s * 32, y - 37, x - s * 27, y - 44); c.fillStyle = m.dark; rect(c, x - s * 27 - 4, y - 46, 8, 4, 2); c.fill();
      } else { // a meeting table left in a hurry
        plant(c, m, x + 31, y, 1.25); block(c, m, x - 32, y - 25, 50, 3.5, 1, m.pale, m.mid); c.fillStyle = m.dark; c.fillRect(x - 9, y - 22, 4, 20); rect(c, x - 18, y - 3, 22, 3, 1.5); c.fill(); chair(c, m, x - 28, y, 1); c.save(); c.translate(x + 18, y - 4); c.rotate(1.45); chair(c, m, 0, 5, -1); c.restore(); c.fillStyle = m.pale; c.save(); c.translate(x - 14, y - 26); c.fillRect(0, 0, 10, 1.4); c.rotate(-1.9); c.fillRect(0, 0, 9, 1.2); c.restore(); c.fillStyle = m.light; for (const [d, a] of [[-2, 0.2], [8, -0.3], [-20, 0.1]]) { c.save(); c.translate(x + d, y - 1.6); c.rotate(a * 0.3); c.fillRect(-4, 0, 8, 1.2); c.restore(); } }
    }
    if (kind === 'cooling') {
      shadow(c, m, x, y, 36);
      if (v !== 1) { pipe(c, m, 10, x - 22, y - 60, x - 22, y - 98); pipe(c, m, 6, x + 24, y - 60, x + 24, y - 98); block(c, m, x - 35, y - 64, 70, 60, 2.5); c.fillStyle = m.dark; c.fillRect(x - 32, y - 4, 7, 4); c.fillRect(x + 25, y - 4, 7, 4); for (const d of [-17, 17]) fan(c, m, x + d, y - 41, 14.5); c.fillStyle = m.shade(0.35); for (let i = 0; i < 4; i++) c.fillRect(x - 30, y - 21 + i * 3.6, 38, 1.5); screen(c, m, x + 13, y - 22, 17, 11, v ? 2 : 0); }
      else { for (const [d, w] of [[-24, 9], [-8, 9], [8, 6]]) { pipe(c, m, w, x + d, y, x + d, y - 98); c.fillStyle = m.dark; for (const k of [-10, -34, -80]) rect(c, x + d - w * 0.75, y + k, w * 1.5, 3, 1), c.fill(); } wheel(c, m, x - 24, y - 54, 8); wheel(c, m, x - 8, y - 62, 7); block(c, m, x + 16, y - 48, 20, 48, 2); gauge(c, m, x + 26, y - 38, 6); c.fillStyle = m.shade(0.3); for (let i = 0; i < 6; i++) c.fillRect(x + 19, y - 24 + i * 3.5, 14, 1.4); }
    }
    if (kind === 'servers') {
      shadow(c, m, x, y, 38); for (let i = 0; i < 3; i++) if (v !== 2 || i !== 1) rack(c, m, x - 37 + i * 25, y, 24, 70, n + i * 2);
      if (v === 2) { // one rack is out: loose cables and a trolley
        c.lineWidth = 1.4; for (let i = 0; i < 4; i++) { c.strokeStyle = i % 2 ? m.dark : m.light; c.beginPath(); c.moveTo(x - 8 + i * 5, y - 92); c.bezierCurveTo(x - 9 + i * 6, y - 60, x + 8 - i * 5, y - 60, x - 7 + i * 4.5, y - 34 - i * 5 % 12); c.stroke(); } block(c, m, x - 9, y - 22, 18, 2.5); c.fillStyle = m.dark; c.fillRect(x - 8, y - 20, 2, 17); c.fillRect(x + 6, y - 20, 2, 17); dot(c, x - 7, y - 2, 2); dot(c, x + 7, y - 2, 2); screen(c, m, x - 7, y - 33, 14, 10, 0); }
    }
    if (kind === 'control') {
      shadow(c, m, x, y, 37); if (v === 1) screen(c, m, x - 34, y - 86, 68, 34, 1); else for (let i = 0; i < 4; i++) screen(c, m, x - 34 + (i % 2) * 35, y - 86 + (i >> 1) * 18, 33, 16, (i + n) % 4);
      c.fillStyle = fade(c, 0, y - 28, 0, y, m.light, m.dark); c.beginPath(); c.moveTo(x - 36, y - 26); c.lineTo(x + 36, y - 26); c.lineTo(x + 31, y); c.lineTo(x - 31, y); c.fill(); c.fillStyle = m.pale; c.beginPath(); c.moveTo(x - 32, y - 32); c.lineTo(x + 32, y - 32); c.lineTo(x + 37, y - 25); c.lineTo(x - 37, y - 25); c.fill(); c.fillStyle = m.dark; for (let i = 0; i < 10; i++) c.fillRect(x - 28 + i * 5.8, y - 30, 3.6, 1.6); for (let i = 0; i < 7; i++) c.fillRect(x - 26 + i * 7.8, y - 27.4, 5, 1.4); c.fillStyle = m.shade(0.3); c.fillRect(x - 0.6, y - 24, 1.2, 24); chair(c, m, x + (v ? 16 : -16), y, v ? -1 : 1);
    }
    if (kind === 'hall') { // the machine itself: tall cabinets, cooled with liquid
      shadow(c, m, x, y, 38);
      for (const d of [-37, 1]) { block(c, m, x + d, y - 80, 36, 80, [5, 5, 1, 1], m.mid, m.dark); c.fillStyle = m.shade(0.4); rect(c, x + d + 4, y - 74, 28, 58, 2); c.fill(); for (let i = 0; i < 7; i++) { c.fillStyle = m.mid; c.fillRect(x + d + 6, y - 72 + i * 8, 24, 6); c.fillStyle = m.screen; c.globalAlpha = (i * 5 + n + d + 40) % 4 ? 0.75 : 0.2; c.fillRect(x + d + 8, y - 69.6 + i * 8, 3 + (i * 5 + n) % 9, 1.4); c.globalAlpha = 1; } c.strokeStyle = m.pale; c.lineWidth = 1.6; for (const k of [21, 25]) line(c, x + d + k, y - 72, x + d + k, y - 18); c.fillStyle = EYE; c.globalAlpha = 0.85; c.fillRect(x + d + 6, y - 11, 24, 1.6); c.globalAlpha = 1; pipe(c, m, 5, x + d + 10, y - 80, x + d + 10, y - 98); pipe(c, m, 5, x + d + 26, y - 80, x + d + 26, y - 98); }
    }
  }

  // Something flat on the wall where a stretch of corridor has no door.
  function onWall(c, m, kind, x, y, n) {
    if (kind === 'office') { if (n % 2) { block(c, m, x - 24, y - 74, 48, 30, 1.5, m.pale, m.pale); c.strokeStyle = m.mid; c.lineWidth = 1.3; c.beginPath(); for (let i = 0; i < 8; i++) c.lineTo(x - 19 + i * 5, y - 50 - 18 * (i / 7) ** 2.4); c.stroke(); line(c, x - 19, y - 68, x - 5, y - 68); line(c, x - 19, y - 64, x - 9, y - 64); c.fillStyle = m.mid; c.fillRect(x - 14, y - 43.5, 28, 2); } else { for (const d of [-21, 3]) { block(c, m, x + d, y - 74, 18, 24, 1, m.dark, m.dark); c.fillStyle = fade(c, 0, y - 72, 0, y - 52, m.pale, m.mid); c.fillRect(x + d + 2, y - 72, 14, 20); } plant(c, m, x, y, 1.1); } }
    else if (kind === 'servers' || kind === 'hall') { block(c, m, x - 20, y - 72, 40, 56, 1.5, m.mid, m.mid); c.fillStyle = m.shade(0.3); for (let i = 0; i < 11; i++) c.fillRect(x - 16, y - 67 + i * 4.4, 32, 1.8); }
    else if (kind === 'control') { gauge(c, m, x, y - 72, 9); for (let i = 0; i < 3; i++) { block(c, m, x - 21 + i * 15, y - 54, 12, 16, 1, m.pale, m.light); c.fillStyle = m.shade(0.3); for (let k = 0; k < 4; k++) c.fillRect(x - 19 + i * 15, y - 51 + k * 3, 8, 0.9); } }
    else { block(c, m, x - 17, y - 72, 34, 34, 2, m.light, m.mid); c.fillStyle = m.shade(0.32); c.fillRect(x - 0.6, y - 71, 1.2, 32); c.fillRect(x + 3, y - 56, 1.6, 5); for (let i = 0; i < 3; i++) c.fillRect(x - 13, y - 66 + i * 3, 9, 1.2); pipe(c, m, 3.5, x - 9, y - 72, x - 9, y - 98); pipe(c, m, 3.5, x + 9, y - 72, x + 9, y - 98); }
  }

  // Openings in the outer wall, one per bay: [half width, top, bottom, panes across, panes down].
  const VIEW = { plant: [35, 84, 58, 4, 1], office: [36, 86, 17, 2, 1], cooling: [35, 84, 40, 4, 3], hall: [36, 86, 24, 3, 1] };

  function storey(c, w, p, m, f, width, z, first) {
    const y = floorY(f), top = y - FLOOR_H + 8, kind = KIND[(f + first) % KIND.length], win = !p.inner && VIEW[kind], bays = []; for (let x = 75; x < width; x += 150) bays.push(x);
    const used = [...w.exits.filter(e => e.low === f || e.low + 1 === f), ...[...w.lockers, ...(w.stations || []).filter(q => !q.room && (q.z || 0) === z), ...(w.passages || []), ...(w.rooms || [])].filter(q => q.floor === f)].map(q => q.x);
    // wall, with holes for the windows
    c.beginPath(); c.rect(0, top - 8, width, FLOOR_H); if (win) for (const x of bays) c.rect(x - win[0], y - win[1], win[0] * 2, win[1] - win[2]);
    c.fillStyle = fade(c, 0, top, 0, y, m.top, m.low); c.fill('evenodd');
    // wall panels meet beside the doors
    c.fillStyle = m.seam; for (const x of bays) for (const d of [-39, 38]) c.fillRect(x + d, top, 1.2, FLOOR_H - 8); if (kind === 'plant' || kind === 'cooling') for (const k of [36, 70]) for (let x = 114; x < width; x += 150) c.fillRect(x, y - k, 72, 1);
    if (win) for (const x of bays) {
      const [hw, a, b, nx, ny] = win, wh = a - b; c.fillStyle = fade(c, x - hw, y - a, x + hw, y - b, m.shine(0.2), blend(p.wall[1], p.rim, 0, 0.16)); c.fillRect(x - hw, y - a, hw * 2, wh);
      c.fillStyle = m.shine(0.16); c.beginPath(); c.moveTo(x - hw + 14, y - a); c.lineTo(x - hw + 30, y - a); c.lineTo(x - hw + 30 - wh * 0.45, y - b); c.lineTo(x - hw + 14 - wh * 0.45, y - b); c.save(); c.clip(); c.fillRect(x - hw, y - a, hw * 2, wh); c.restore();
      c.fillStyle = m.dark; for (let i = 0; i <= nx; i++) c.fillRect(x - hw + (hw * 2 - 2) * i / nx, y - a, 2, wh); for (let i = 0; i <= ny; i++) c.fillRect(x - hw, y - a + (wh - 2) * i / ny, hw * 2, 2);
      c.fillStyle = m.light; c.fillRect(x - hw - 2, y - b, hw * 2 + 4, 2.5);
    }
    // ceiling: a cable tray or a duct, and lamps that light the wall below them
    c.fillStyle = m.shade(0.3); c.fillRect(0, top, width, 4);
    if (kind === 'plant' || kind === 'cooling') { c.save(); c.beginPath(); c.rect(0, top, width, 14); c.clip(); pipe(c, m, 8, 0, top + 7, width, top + 7); c.fillStyle = m.dark; for (let x = 36; x < width; x += 75) c.fillRect(x, top + 2, 3, 10); c.restore(); }
    else { c.fillStyle = m.dark; c.fillRect(0, top + 4, width, 1.5); c.fillRect(0, top + 9, width, 1.5); for (let x = 6; x < width; x += 12) c.fillRect(x, top + 4, 1, 6); c.strokeStyle = m.mid; c.lineWidth = 1.6; for (let x = 0; x < width; x += 150) { c.beginPath(); c.moveTo(x, top + 8); c.quadraticCurveTo(x + 75, top + 6, Math.min(width, x + 150), top + 8); c.stroke(); } }
    // floor: skirting, then a polished strip that catches the light
    c.fillStyle = m.dark; c.fillRect(0, y - 9, width, 2); c.fillStyle = fade(c, 0, y - 7, 0, y, m.mid, blend(p.inner ? p.line : p.wall[1], p.rim, 0.25)); c.fillRect(0, y - 7, width, 7);
    c.fillStyle = m.shade(0.16); for (let x = 0; x < width; x += 37.5) { c.beginPath(); c.moveTo(x + 2, y - 7); c.lineTo(x + 3.2, y - 7); c.lineTo(x, y); c.lineTo(x - 1.4, y); c.fill(); }
    const busy = x => used.some(q => Math.abs(q - x) < 60);
    for (let x = 150, i = f; x < width; x += 150, i++) if (!busy(x)) onWall(c, m, kind, x, y, i);
    bays.forEach((x, i) => furnish(c, m, kind, x, y, i * 2 + f));
    // Lamps burn only over what can be used; the rest have gone out.
    for (let x = 150; x < width; x += 150) {
      const g = c.createLinearGradient(0, top + 12, 0, y); g.addColorStop(0, m.shine(p.inner ? 0.22 : 0.36)); g.addColorStop(1, m.shine(0)); c.fillStyle = m.dark; c.fillRect(x - 20, top + 10, 40, 3); if (!busy(x)) continue; c.fillStyle = g; c.beginPath(); c.moveTo(x - 17, top + 13); c.lineTo(x + 17, top + 13); c.lineTo(x + 52, y); c.lineTo(x - 52, y); c.fill(); c.fillStyle = m.lamp; c.fillRect(x - 17, top + 12.4, 34, 1.8);
    }
  }

  // One building, with windows where the landscape shows through. Drawn once per palette.
  function building(c, w, p, o = {}) {
    const { width = W, floors = FLOORS } = o, m = shades(p);
    c.save(); c.beginPath(); c.rect(0, floorY(floors) - 20, width, SEAM); c.clip(); for (let f = 0; f < floors; f++) storey(c, w, p, m, f, width, o.z || 0, o.first || 0); c.restore();
    for (const e of w.exits) for (const f of [e.low, e.low + 1]) if (f < floors && e.x < width) exit(c, e, f, p);
    for (const l of w.lockers) if (l.floor < floors && l.x < width) {
      const y = floorY(l.floor), x = l.x; c.fillStyle = m.shade(0.3); c.beginPath(); c.ellipse(x, y - 1, 24, 3, 0, 0, 7); c.fill();
      c.fillStyle = p.solid; rect(c, x - 18, y - 68, 36, 66, 2); c.fill(); c.fillRect(x - 16, y - 3, 4, 3); c.fillRect(x + 12, y - 3, 4, 3);
      for (const d of [-16, 1]) { c.fillStyle = fade(c, x + d, 0, x + d + 15, 0, blend(p.solid, p.line, 0.9), p.solid); rect(c, x + d, y - 66, 15, 61, 1); c.fill(); c.fillStyle = p.rim; c.globalAlpha = 0.7; for (const k of [0, 4, 8]) c.fillRect(x + d + 3, y - 60 + k, 9, 1.5); c.globalAlpha = 0.9; c.fillRect(x + (d < 0 ? -4.5 : 3), y - 38, 1.6, 7); c.globalAlpha = 0.3; c.fillRect(x + d, y - 66, 15, 1); c.globalAlpha = 1; }
    }
  }

  // Deeper inside there is no view and less light: walls are solid and only the doors glow.
  const inner = p => ({ ...p, inner: true, wall: [p.solid, p.line], back: p.solid, line: p.back, mist: [p.line, p.solid] });

  // Doors are the lights in the room: whatever glows can be used.
  function exit(c, e, f, p) {
    const y = floorY(f), up = f === e.low, x = e.x, vent = e.type === 'vent', hw = vent ? 23 : 27, h = vent ? 46 : 70, y0 = vent ? y - 6 : y;
    const pool = c.createRadialGradient(x, y, 2, x, y, 62); pool.addColorStop(0, p.glow[0] + '99'); pool.addColorStop(1, p.glow[0] + '00');
    c.save(); c.beginPath(); c.rect(x - 70, y - 74, 140, 74); c.clip(); c.fillStyle = pool; c.fillRect(x - 70, y - 74, 140, 74); c.restore();
    c.fillStyle = p.solid; rect(c, x - hw, y0 - h, hw * 2, h, e.type === 'lift' ? 3 : [14, 14, 0, 0]); c.fill();
    c.fillStyle = fade(c, 0, y0 - h, 0, y0, ...p.glow); rect(c, x - hw + 5, y0 - h + 5, hw * 2 - 10, h - (vent ? 10 : 5), e.type === 'lift' ? 1 : [10, 10, 0, 0]); c.fill();
    c.fillStyle = p.solid;
    if (e.type !== 'vent') { c.fillStyle = p.rim; c.globalAlpha = 0.35; c.fillRect(x - hw + 1.5, y0 - h + 14, 1.2, h - 14); c.globalAlpha = 1; c.fillStyle = p.solid; }
    if (e.type === 'stairs') { const s = up ? 1 : -1; c.beginPath(); c.moveTo(x - 22 * s, y); for (let i = 0; i < 6; i++) { c.lineTo(x + (-22 + i * 7.3) * s, y - (i + 1) * 8); c.lineTo(x + (-14.7 + i * 7.3) * s, y - (i + 1) * 8); } c.lineTo(x + 22 * s, y); c.fill();
      // steps catch the light, and a handrail follows them
      c.fillStyle = p.rim; c.globalAlpha = 0.55; for (let i = 0; i < 6; i++) c.fillRect(Math.min(x + (-22 + i * 7.3) * s, x + (-14.7 + i * 7.3) * s), y - (i + 1) * 8, 7.3, 1.2); c.globalAlpha = 1;
      c.save(); rect(c, x - 22, y - 65, 44, 65, [10, 10, 0, 0]); c.clip(); c.strokeStyle = p.solid; c.lineWidth = 1.8; line(c, x - 22 * s, y - 22, x + 22 * s, y - 70); c.lineWidth = 1.1; for (let i = 0; i < 6; i++) { const q = x + (-18.4 + i * 7.3) * s; line(c, q, y - (i + 1) * 8, q, y - 26 - i * 8); } c.restore(); }
    if (e.type === 'lift') {
      c.fillStyle = fade(c, x - 22, 0, x + 22, 0, '#ffffff55', '#ffffff00'); c.fillRect(x - 22, y - 65, 20, 65); c.fillRect(x + 2, y - 65, 20, 65); c.fillStyle = p.solid;
      c.fillRect(x - 1.5, y - 65, 3, 65); c.fillRect(x - 22, y - 50, 44, 2); c.globalAlpha = 0.35; c.fillRect(x - 22, y - 22, 44, 1.2); c.fillRect(x - 22, y - 3, 44, 3); c.globalAlpha = 1;
      rect(c, x + 30, y - 42, 7, 14, 1.5); c.fill(); c.fillStyle = p.hot; dot(c, x + 33.5, y - 38, 1.6); c.fillStyle = p.glow[0]; dot(c, x + 33.5, y - 32.5, 1.6); c.fillStyle = p.solid; }
    if (vent) { for (let i = 0; i < 4; i++) { c.fillRect(x - 18, y0 - h + 11 + i * 8, 36, 3.5); c.fillStyle = p.rim; c.globalAlpha = 0.45; c.fillRect(x - 18, y0 - h + 10.4 + i * 8, 36, 0.9); c.globalAlpha = 1; c.fillStyle = p.solid; } c.fillStyle = p.rim; c.globalAlpha = 0.6; for (const [a, b] of [[-19.5, 14], [19.5, 14], [-20, h - 2.5], [20, h - 2.5]]) dot(c, x + a, y0 - h + b, 1.1); c.globalAlpha = 1; }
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

  root.Art = { TIMES, DREAM, LOOKS, COATS, person, ghost, vista, reeds, frame, fade, drone, building, inner, station, rect, dot, line };
})(globalThis);
