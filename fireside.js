// Look "Fireside": a stone fireplace in the corner, a sleeping cat, snow at the window.
// When you send, your message folds into a letter and goes up the chimney.
// Everything is painted here in code; there are no image files.
(() => {
  'use strict';
  const looks = (globalThis.firstSnowLooks ||= {});
  const TAU = Math.PI * 2;
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => a + (b - a) * t;
  const seeded = (n) => () => {
    n = (n + 0x6d2b79f5) | 0;
    let v = Math.imul(n ^ (n >>> 15), 1 | n);
    v = (v + Math.imul(v ^ (v >>> 7), 61 | v)) ^ v;
    return ((v ^ (v >>> 14)) >>> 0) / 4294967296;
  };
  const table = new Float32Array(4096), fill = seeded(5);
  for (let i = 0; i < 4096; i++) table[i] = fill();
  const noise = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
    const u = fx * fx * (3 - 2 * fx), w = fy * fy * (3 - 2 * fy), at = (a, b) => table[(a & 63) + ((b & 63) << 6)];
    return (at(xi, yi) * (1 - u) + at(xi + 1, yi) * u) * (1 - w) + (at(xi, yi + 1) * (1 - u) + at(xi + 1, yi + 1) * u) * w;
  };
  const rgb = ([r, g, b], a = 1) => `rgba(${r | 0},${g | 0},${b | 0},${a})`;
  const blend = (p, q, t) => p.map((v, i) => mix(v, q[i], t));

  const PALETTE = {
    dark: {
      stone: [92, 82, 82], stone2: [70, 63, 67], mortar: [38, 33, 36], wood: [104, 68, 46], woodLit: [150, 102, 68], woodDim: [66, 43, 31],
      box: [18, 12, 13], night: ['#0f1a30', '#26385a'], hill: '#3b4d70', hill2: '#5a6d92', tree: '#1a2740', snow: '#dbe6f5', frame: [120, 86, 62],
      needle: ['#1f4a35', '#2f6b4a', '#46895f'], red: [172, 50, 48], redDim: [118, 32, 36], cream: [238, 228, 210], rug: [122, 46, 50], rug2: [196, 156, 108],
      cat: [205, 134, 74], catDim: [152, 90, 48], catPale: [246, 226, 200], line: [58, 34, 24], floor: [150, 112, 84], light: 1,
    },
    light: {
      stone: [214, 205, 197], stone2: [198, 188, 180], mortar: [168, 157, 148], wood: [158, 109, 73], woodLit: [193, 143, 101], woodDim: [116, 78, 52],
      box: [52, 38, 36], night: ['#8fb0d6', '#cfdff0'], hill: '#e4edf7', hill2: '#f6f9fd', tree: '#7f9bb5', snow: '#ffffff', frame: [176, 130, 94],
      needle: ['#2f6347', '#43805d', '#5f9c76'], red: [190, 58, 54], redDim: [150, 42, 42], cream: [250, 243, 230], rug: [176, 82, 78], rug2: [228, 196, 150],
      cat: [218, 146, 84], catDim: [172, 104, 56], catPale: [252, 238, 218], line: [84, 50, 34], floor: [170, 134, 104], light: 0.55,
    },
  };

  // Units: 1 = S / 200. x = 0 is the middle of the fireplace, y = 0 the floor, up is negative.
  const WINDOW = { x: -252, y: -72, w: 84, h: 104 }, CAT_X = -141, FLOOR = 9;
  const layout = (W, H, S) => {
    const u = S / 200, fx = W - Math.max(8, Math.min(30, W * 0.018)) - 103 * u;
    return { u, fx, fy: H - FLOOR * u, wide: fx - 310 * u > 0 };
  };
  const OPEN = { w: 43, spring: -46, top: -80 }; // the hearth opening: half width, where its arch starts, its top
  const opening = (g, grow = 0) => {
    g.beginPath(); g.moveTo(-OPEN.w - grow, -7);
    g.lineTo(-OPEN.w - grow, OPEN.spring);
    g.bezierCurveTo(-OPEN.w - grow, OPEN.top + 8 - grow, -24, OPEN.top - grow, 0, OPEN.top - grow);
    g.bezierCurveTo(24, OPEN.top - grow, OPEN.w + grow, OPEN.top + 8 - grow, OPEN.w + grow, OPEN.spring);
    g.lineTo(OPEN.w + grow, -7); g.closePath();
  };
  const line = (g, pts) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); };

  function stones(g, c, rand, x0, x1, y0, y1, row, alpha = () => 1) {
    for (let y = y1; y > y0 + 1; ) {
      const h = Math.min(row * (0.8 + rand() * 0.4), y - y0);
      for (let x = x0; x < x1 - 1; ) {
        let w = row * (1.25 + rand() * 1.3);
        if (x1 - x - w < row * 0.8) w = x1 - x;
        const tone = blend(c.stone2, c.stone, rand()), a = alpha(y - h / 2);
        if (a > 0.01) {
          const r = Math.min(2.6, h / 3), px = x + 0.55, py = y - h + 0.55, pw = w - 1.1, ph = h - 1.1;
          g.globalAlpha = a;
          const face = g.createLinearGradient(0, py, 0, py + ph);
          face.addColorStop(0, rgb(blend(tone, [255, 255, 255], 0.09))); face.addColorStop(1, rgb(blend(tone, [0, 0, 0], 0.16)));
          g.fillStyle = face;
          g.beginPath(); g.roundRect(px, py, pw, ph, [r * (0.6 + rand()), r * (0.6 + rand()), r * (0.6 + rand()), r * (0.6 + rand())]); g.fill();
          g.globalAlpha = a * 0.22; // a few chips and stains
          for (let i = 0; i < 4; i++) {
            g.fillStyle = rand() < 0.5 ? '#000' : '#fff';
            g.beginPath(); g.ellipse(px + 1.5 + rand() * (pw - 3), py + 1.2 + rand() * (ph - 2.4), 0.3 + rand() * 1.1, 0.25 + rand() * 0.5, rand() * 3, 0, TAU); g.fill();
          }
        }
        x += w;
      }
      y -= h;
    }
    g.globalAlpha = 1;
  }
  function plank(g, c, x, y, w, h, rand) { // a piece of wood with grain
    const f = g.createLinearGradient(0, y, 0, y + h);
    f.addColorStop(0, rgb(c.woodLit)); f.addColorStop(0.22, rgb(c.wood)); f.addColorStop(1, rgb(c.woodDim));
    g.fillStyle = f; g.beginPath(); g.roundRect(x, y, w, h, 1.2); g.fill();
    g.save(); g.clip(); g.strokeStyle = rgb(c.woodDim, 0.55); g.lineWidth = 0.35;
    for (let i = 0; i < h / 1.6; i++) {
      const gy = y + 1 + rand() * (h - 1.5); let px = x + rand() * w * 0.3;
      g.beginPath(); g.moveTo(px, gy);
      for (let n = 0; n < 5; n++) { px += w * 0.14; g.lineTo(px, gy + (rand() - 0.5) * 0.9); }
      g.stroke();
    }
    g.restore();
  }
  function needles(g, c, x, y, angle, rand, size = 1) { // a sprig of fir
    for (let i = 0; i < 9; i++) {
      const side = i % 2 ? 1 : -1, d = (i / 9) * 7 * size, a = angle + side * (0.5 + rand() * 0.45), l = (4.4 - i * 0.26) * size;
      g.strokeStyle = c.needle[Math.floor(rand() * 3)]; g.lineWidth = 0.75 * size;
      const bx = x + Math.cos(angle) * d, by = y + Math.sin(angle) * d;
      g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + Math.cos(a) * l, by + Math.sin(a) * l); g.stroke();
    }
  }
  function berries(g, c, x, y) {
    for (const [dx, dy] of [[-1.3, 0], [1.2, -0.5], [0.1, 1.6]]) {
      g.fillStyle = rgb(c.red); g.beginPath(); g.arc(x + dx, y + dy, 1.35, 0, TAU); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.65)'; g.beginPath(); g.arc(x + dx - 0.4, y + dy - 0.45, 0.35, 0, TAU); g.fill();
    }
  }
  function bow(g, c, x, y, s) {
    g.save(); g.translate(x, y); g.scale(s, s);
    for (const m of [-1, 1]) {
      g.save(); g.scale(m, 1);
      g.fillStyle = rgb(c.redDim); g.beginPath(); g.moveTo(0.5, 0.5); g.quadraticCurveTo(3, 6, 6, 10.5); g.lineTo(3.2, 10); g.lineTo(1.6, 11.5); g.quadraticCurveTo(0.4, 6, 0, 1); g.fill();
      g.fillStyle = rgb(c.red); g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(3, -5.4, 9, -4.6, 8.6, -0.4); g.bezierCurveTo(8.4, 3.4, 3, 3, 0, 0); g.fill();
      g.fillStyle = rgb(c.redDim, 0.8); g.beginPath(); g.moveTo(1.6, -0.2); g.quadraticCurveTo(5, -2.6, 6.8, -0.6); g.quadraticCurveTo(4.5, 1.2, 1.6, -0.2); g.fill();
      g.restore();
    }
    g.fillStyle = rgb(blend(c.red, [255, 255, 255], 0.14)); g.beginPath(); g.roundRect(-1.5, -1.6, 3, 3.4, 1); g.fill();
    g.restore();
  }
  function stocking(g, c, x, y, flip, main, dim) {
    g.save(); g.translate(x, y); g.scale(flip, 1);
    g.strokeStyle = rgb(c.woodDim); g.lineWidth = 0.7; g.beginPath(); g.arc(0, -0.5, 1.8, 0, TAU); g.stroke();
    const path = () => { g.beginPath(); g.moveTo(-6, 4); g.lineTo(6, 4); g.bezierCurveTo(5.6, 12, 5, 17, 6, 21); g.bezierCurveTo(8, 24.5, 14, 24.5, 16, 28.5); g.bezierCurveTo(17.4, 33, 13, 35.6, 8, 35); g.bezierCurveTo(0, 34.4, -6.4, 32.4, -6.6, 26); g.closePath(); };
    const f = g.createLinearGradient(-7, 0, 14, 0); f.addColorStop(0, rgb(dim)); f.addColorStop(0.45, rgb(main)); f.addColorStop(1, rgb(blend(main, dim, 0.4)));
    path(); g.fillStyle = f; g.fill();
    g.save(); path(); g.clip(); // knitted band, heel and toe
    g.fillStyle = rgb(c.cream, 0.88);
    g.beginPath(); g.arc(-6.6, 28.5, 6.4, 0, TAU); g.fill(); g.beginPath(); g.arc(17, 31, 6.4, 0, TAU); g.fill();
    for (const r of [13, 18.5]) for (let i = -7; i < 9; i += 2.8) { g.beginPath(); g.moveTo(i, r); g.lineTo(i + 1.4, r + 1.5); g.lineTo(i + 2.8, r); g.lineTo(i + 1.4, r - 1.5); g.fill(); }
    g.restore();
    g.fillStyle = rgb(c.cream); // fleece cuff
    for (let i = -6.4; i <= 6.5; i += 1.8) for (const dy of [1.6, 4.2, 6.4]) { g.beginPath(); g.arc(i + (dy > 4 ? 0.8 : 0), dy, 1.75, 0, TAU); g.fill(); }
    g.fillStyle = 'rgba(90,60,50,0.13)'; g.beginPath(); g.roundRect(-7.6, 5.6, 15.6, 2.8, 1.4); g.fill();
    g.restore();
  }
  const garlandY = (x) => -117 + 9.5 * Math.abs(Math.sin(((x + 96) / 64) * Math.PI)) ** 0.9;
  const BULBS = Array.from({ length: 24 }, (_, i) => { const x = -92 + i * 8; return [x + (i % 2) * 1.5, garlandY(x) + (i % 3) * 1.7 - 0.5]; });
  const CANDLES = [[-72, -127, 19], [-61, -127, 13], [-80.5, -127, 10], [WINDOW.x + 24, WINDOW.y - 1, 11]];

  function paintRoom(g, c, wide) {
    const rand = seeded(24);
    // the floor, fading out before it reaches your text
    const from = wide ? -345 : -190, floor = g.createLinearGradient(from, 0, from + 150, 0);
    floor.addColorStop(0, rgb(c.floor, 0)); floor.addColorStop(1, rgb(c.floor, 0.5));
    g.fillStyle = floor; g.fillRect(from, -0.6, 130 - from, 1);
    for (let i = 0; i < 6; i++) { g.globalAlpha = 0.26 * (1 - i / 6); g.fillStyle = floor; g.fillRect(from, i * FLOOR / 6, 130 - from, FLOOR / 6 + 0.05); }
    g.globalAlpha = 1;

    if (wide) {
      const { x, y, w, h } = WINDOW, l = x - w / 2, t = y - h;
      g.save(); g.beginPath(); g.rect(l, t, w, h); g.clip();
      const sky = g.createLinearGradient(0, t, 0, y); sky.addColorStop(0, c.night[0]); sky.addColorStop(1, c.night[1]);
      g.fillStyle = sky; g.fillRect(l, t, w, h);
      for (const [base, amp, tone, f] of [[-26, 9, c.hill, 0.055], [-13, 6, c.hill2, 0.09]]) {
        g.fillStyle = tone; g.beginPath(); g.moveTo(l, y);
        for (let px = 0; px <= w; px += 2) g.lineTo(l + px, y + base - amp * Math.sin(px * f + base));
        g.lineTo(l + w, y); g.fill();
        if (base < -20) for (const [px, s] of [[12, 15], [20, 22], [29, 13], [62, 20], [71, 26], [79, 16]]) { // firs under snow
          const by = y + base - amp * Math.sin(px * f + base) + 3;
          for (let k = 0; k < 3; k++) {
            const ty = by - s + k * s * 0.24, q = s * (0.14 + k * 0.07);
            g.fillStyle = c.tree; line(g, [[l + px, ty], [l + px + q, ty + s * 0.42], [l + px - q, ty + s * 0.42]]); g.fill();
            g.fillStyle = c.snow; g.globalAlpha = 0.75; line(g, [[l + px, ty], [l + px + q * 0.3, ty + s * 0.17], [l + px - q * 0.55, ty + s * 0.24]]); g.fill(); g.globalAlpha = 1;
          }
        }
      }
      g.restore();
    }

    // chimney breast, fading into the page
    const fade = (y) => smooth(-206, -158, y);
    const back = g.createLinearGradient(0, -206, 0, -128); back.addColorStop(0, rgb(c.mortar, 0)); back.addColorStop(0.6, rgb(c.mortar)); back.addColorStop(1, rgb(c.mortar));
    g.fillStyle = back; g.fillRect(-62, -206, 124, 80);
    stones(g, c, rand, -62, 62, -206, -126, 11, fade);
    // surround
    g.fillStyle = rgb(c.mortar); g.fillRect(-82, -120, 164, 120);
    stones(g, c, rand, -82, 82, -119, -6, 12.5);
    // arch stones
    for (let i = 0; i < 13; i++) {
      const p = (q, grow) => { // a point along the arch
        const s = q * 2 - 1, ang = s * 1.5, r = OPEN.w + grow;
        return [Math.sin(ang) * r, OPEN.spring - Math.cos(ang) * (OPEN.spring - OPEN.top + grow)];
      };
      const a = i / 13 + 0.006, b = (i + 1) / 13 - 0.006, key = i === 6, out = key ? 15.5 : 11.5;
      const tone = blend(c.stone2, c.stone, 0.45 + rand() * 0.55);
      g.fillStyle = rgb(c.mortar); line(g, [p(a - 0.006, -1), p(a - 0.006, out + 1), p(b + 0.006, out + 1), p(b + 0.006, -1)]); g.fill();
      g.fillStyle = rgb(blend(tone, [255, 255, 255], 0.05)); g.strokeStyle = g.fillStyle; g.lineWidth = 0.8; g.lineJoin = 'round';
      line(g, [p(a, 0), p(a, out), p(b, out), p(b, 0)]); g.closePath(); g.fill(); g.stroke();
    }
    // hearth opening
    opening(g); g.fillStyle = rgb(c.box); g.fill();
    g.save(); opening(g); g.clip();
    g.globalAlpha = 0.5; stones(g, { ...c, stone: blend(c.box, [120, 60, 40], 0.3), stone2: blend(c.box, [90, 40, 30], 0.2) }, rand, -44, 44, -82, -8, 8); g.globalAlpha = 1;
    const soot = g.createRadialGradient(0, -20, 10, 0, -30, 62); soot.addColorStop(0, rgb(c.box, 0.1)); soot.addColorStop(1, rgb(c.box, 0.96));
    g.fillStyle = soot; g.fillRect(-50, -90, 100, 90);
    g.restore();
    // hearth slab
    const slab = g.createLinearGradient(0, -7, 0, 1); slab.addColorStop(0, rgb(blend(c.stone, [255, 255, 255], 0.14))); slab.addColorStop(0.3, rgb(c.stone)); slab.addColorStop(1, rgb(c.stone2));
    g.fillStyle = slab; g.beginPath(); g.roundRect(-94, -7, 188, 8, 1.5); g.fill();
    // mantel on its corbels
    for (const x of [-80, 68]) { g.fillStyle = rgb(c.woodDim); g.beginPath(); g.moveTo(x, -119); g.lineTo(x + 12, -119); g.lineTo(x + 12, -112); g.quadraticCurveTo(x + 11, -106, x + 6, -104); g.quadraticCurveTo(x + 1, -106, x, -112); g.fill(); }
    plank(g, c, -92, -121, 184, 4, rand); plank(g, c, -98, -127, 196, 7, rand);

    // stockings, then the garland in front of their hooks
    stocking(g, c, -65, -107, 1, c.red, c.redDim);
    stocking(g, c, 63, -107, 1, [70, 112, 88].map((v) => v * (c.light < 1 ? 1.15 : 1)), [44, 78, 62]);
    g.lineCap = 'round';
    for (let pass = 0; pass < 2; pass++) for (let x = -97; x <= 97; x += 1.9) {
      const y = garlandY(x) + (rand() - 0.5) * 2, slope = Math.atan2(garlandY(x + 1) - garlandY(x), 1);
      needles(g, c, x, y, slope + (pass ? 0.25 : Math.PI - 0.25) + (rand() - 0.5) * 1.5, rand, 0.82);
    }
    for (const x of [-96, -32, 32, 96]) { needles(g, c, x, -115, 1.9, rand, 1.3); needles(g, c, x, -115, 1.25, rand, 1.3); berries(g, c, x, -115); }
    for (const x of [-64, 0, 64]) berries(g, c, x + 2, garlandY(x) + 1);
    // snow-frosted wreath on the chimney
    for (let i = 0; i < 74; i++) {
      const a = (i / 74) * TAU + rand() * 0.1, r = 17.5 + (rand() - 0.5) * 5;
      needles(g, c, Math.cos(a) * r, -160 + Math.sin(a) * r, a + Math.PI / 2 + (rand() - 0.5) * 1.6, rand, 0.9);
    }
    for (let i = 0; i < 7; i++) { const a = i * 0.9 + 0.35; if (Math.abs(a - Math.PI / 2) > 0.4) berries(g, c, Math.cos(a) * 17.5, -160 + Math.sin(a) * 17.5); }
    bow(g, c, 0, -143, 1.05);
    // on the mantel: candles left, a little brass clock and books right
    for (const [x, y, h] of wide ? CANDLES : CANDLES.slice(0, 3)) {
      g.fillStyle = rgb([176, 138, 78]); g.beginPath(); g.ellipse(x, y - 0.6, 4.4, 1.3, 0, 0, TAU); g.fill();
      const wax = g.createLinearGradient(x - 2.6, 0, x + 2.6, 0); wax.addColorStop(0, rgb(blend(c.cream, [150, 110, 80], 0.35))); wax.addColorStop(0.5, rgb(c.cream)); wax.addColorStop(1, rgb(blend(c.cream, [150, 110, 80], 0.2)));
      g.fillStyle = wax; g.beginPath(); g.roundRect(x - 2.6, y - h, 5.2, h - 0.6, [1.4, 1.4, 0.4, 0.4]); g.fill();
      g.beginPath(); g.ellipse(x + 2.1, y - h + 3.4, 0.8, 2.8, 0, 0, TAU); g.fill();
      g.strokeStyle = '#3a2a22'; g.lineWidth = 0.6; line(g, [[x, y - h], [x + 0.2, y - h - 2]]); g.stroke();
    }
    let by = -127;
    for (const [w, h, tone, dx] of [[25, 4.4, [96, 58, 52], 0], [22, 3.8, [58, 84, 88], 1.5], [23, 4, [146, 112, 70], -1]]) {
      g.fillStyle = rgb(tone); g.beginPath(); g.roundRect(70 - w / 2 + dx, by - h, w, h, 0.8); g.fill();
      g.fillStyle = rgb(c.cream, 0.75); g.fillRect(70 + w / 2 + dx - 1.4, by - h + 0.8, 1.4, h - 1.6);
      g.fillStyle = 'rgba(255,220,150,0.5)'; g.fillRect(70 - w / 2 + dx + 3, by - h, 0.8, h); by -= h;
    }
    g.fillStyle = rgb([150, 108, 56]); g.beginPath(); g.moveTo(62, by); g.lineTo(62, by - 9); g.arc(70, by - 9, 8, Math.PI, 0); g.lineTo(78, by); g.fill();
    g.fillStyle = rgb([206, 164, 96]); g.beginPath(); g.arc(70, by - 8.6, 6.2, 0, TAU); g.fill();
    g.fillStyle = rgb(c.cream); g.beginPath(); g.arc(70, by - 8.6, 5, 0, TAU); g.fill();
    clockAt = [70, by - 8.6];

    if (wide) { // window frame, sill, and snow gathered in the corners
      const { x, y, w, h } = WINDOW, l = x - w / 2, t = y - h;
      g.fillStyle = c.snow;
      for (const [cx, w2, cy] of [[l, 40, y], [x, 40, y], [l, 40, t + h * 0.46], [x, 40, t + h * 0.46]]) {
        g.globalAlpha = 0.92; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx, cy - 7); g.quadraticCurveTo(cx + 6, cy - 2.6, cx + w2 * 0.55, cy - 2); g.quadraticCurveTo(cx + w2 * 0.9, cy - 2.4, cx + w2 + 2, cy - 4.4); g.lineTo(cx + w2 + 2, cy); g.fill();
      }
      g.globalAlpha = 1;
      const bar = (bx, by2, bw, bh, v) => { const f = v ? g.createLinearGradient(bx, 0, bx + bw, 0) : g.createLinearGradient(0, by2, 0, by2 + bh); f.addColorStop(0, rgb(blend(c.frame, [255, 255, 255], 0.16))); f.addColorStop(1, rgb(blend(c.frame, [0, 0, 0], 0.3))); g.fillStyle = f; g.fillRect(bx, by2, bw, bh); };
      bar(x - 1.4, t, 2.8, h, true); bar(l, t + h * 0.46, w, 2.6);
      bar(l - 5, t - 5, 5, h + 5, true); bar(l + w, t - 5, 5, h + 5, true); bar(l - 7, t - 9, w + 14, 5);
      plank(g, c, l - 11, y, w + 22, 5, rand);
      // curtains, tied back
      for (const m of [-1, 1]) {
        g.save(); g.translate(x + m * (w / 2 + 5), 0); g.scale(-m, 1);
        const cloth = g.createLinearGradient(-9, 0, 15, 0);
        for (let i = 0; i <= 8; i++) cloth.addColorStop(i / 8, rgb(i % 2 ? c.redDim : c.red));
        g.fillStyle = cloth; g.beginPath(); g.moveTo(-9, t - 9); g.lineTo(20, t - 9); g.bezierCurveTo(18, t + 26, 4, t + 48, -1, y - 34);
        g.bezierCurveTo(4, y - 20, 5, y - 4, 5, y + 19); g.lineTo(-10, y + 19); g.bezierCurveTo(-8, y - 6, -9, y - 22, -7, y - 34); g.bezierCurveTo(-9, t + 50, -9, t + 24, -9, t - 9); g.fill();
        g.fillStyle = rgb(c.rug2); g.beginPath(); g.roundRect(-8.5, y - 36, 9, 3.4, 1.5); g.fill();
        g.restore();
      }
      g.fillStyle = rgb(c.woodDim); g.beginPath(); g.roundRect(l - 19, t - 12.5, w + 38, 2.6, 1.3); g.fill();
      g.fillStyle = rgb(c.woodLit); for (const px of [l - 20, l + w + 20]) { g.beginPath(); g.arc(px, t - 11.2, 2.7, 0, TAU); g.fill(); }
    }

    // rug
    g.save(); g.translate(CAT_X, 1.4); g.scale(1, 0.13);
    for (const [r, tone] of [[58, c.rug2], [55.5, c.rug], [45, c.rug2], [43, blend(c.rug, [0, 0, 0], 0.2)], [27, c.rug]]) { g.fillStyle = rgb(tone); g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); }
    g.restore();
    // logs waiting beside the hearth
    for (const [x, y, r] of [[-73, -11.6, 4.8], [-82.6, -11.6, 4.6], [-77.8, -19.4, 4.4]]) {
      g.fillStyle = rgb(c.woodDim); g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
      g.fillStyle = rgb(blend(c.woodLit, c.cream, 0.35)); g.beginPath(); g.arc(x, y, r * 0.8, 0, TAU); g.fill();
      g.strokeStyle = rgb(c.wood, 0.8); g.lineWidth = 0.4; for (const q of [0.55, 0.3]) { g.beginPath(); g.arc(x + 0.2, y, r * q, 0, TAU); g.stroke(); }
    }
  }
  let clockAt = [70, -147];

  // ---------- fire: drifting noise, cut into bands of colour ----------
  const FW = 84, FH = 88;
  const RAMP = [[0.02, [150, 34, 18], 0.75], [0.16, [226, 78, 24], 0.95], [0.36, [250, 142, 38], 1], [0.58, [255, 204, 92], 1], [0.82, [255, 244, 206], 1]];
  function burn(img, t, power) {
    const px = img.data, s = t / 1000;
    for (let y = 0; y < FH; y++) {
      const h = 1 - y / FH, sway = (noise(h * 2.6 - s * 1.7, 7) - 0.5) * 0.42 * h;
      for (let x = 0; x < FW; x++) {
        const nx = (x / FW - 0.5) * 2.08;
        const X = nx + sway + (noise(nx * 2.6 + 9, h * 3.4 - s * 2.6) - 0.5) * 0.6 * h; // each tongue curls on its own
        const env = Math.max(0, 1 - X * X) ** 0.75;
        const tongue = smooth(0.24, 0.78, noise(X * 3.1 + 10, s * 0.95) * 0.58 + noise(X * 6.8 + 50, s * 1.7) * 0.42);
        const top = Math.min(0.97, power * env * (0.24 + (0.36 + 0.34 * (1 - Math.abs(X))) * tongue)) + 0.001;
        const heat = (1 - h / top) * Math.min(1, top * 1.9) + (noise(X * 5 + 30, h * 5.5 - s * 3.9) - 0.52) * 0.5 * Math.min(1, h * 2.4);
        const at = (y * FW + x) * 4;
        let a = 0;
        for (const [from, col, alpha] of RAMP) {
          const k = smooth(from - 0.035, from + 0.035, heat);
          if (!k) break;
          for (let i = 0; i < 3; i++) px[at + i] = a ? mix(px[at + i], col[i], k) : col[i];
          a = Math.max(a, alpha * k);
        }
        px[at + 3] = 255 * a * smooth(0, 0.05, h + 0.02);
      }
    }
  }

  // ---------- the cat (feet at 0,0; the fire is to its right) ----------
  function drawCat(g, c, t, up, look, blink, still) {
    const breath = still ? 0 : Math.sin(t / 1050), ink = rgb(c.line);
    const fur = (x0, y0, x1, y1) => { const f = g.createLinearGradient(x0, y0, x1, y1); f.addColorStop(0, rgb(c.catDim)); f.addColorStop(0.55, rgb(c.cat)); f.addColorStop(1, rgb(blend(c.cat, [255, 214, 150], 0.35))); return f; };
    g.lineCap = g.lineJoin = 'round';
    g.fillStyle = 'rgba(0,0,0,0.28)'; g.beginPath(); g.ellipse(-2, 0.6, 41, 3, 0, 0, TAU); g.fill();
    // body
    g.save(); g.scale(1, 1 + breath * 0.018);
    const torso = () => {
      g.beginPath(); g.moveTo(22, 0); g.lineTo(-24, 0);
      g.bezierCurveTo(-37, 0, -40, -9, -37.5, -16); g.bezierCurveTo(-34, -26, -22, -29.5, -10, -28.5);
      g.bezierCurveTo(2, -27.5, 12, -25, 19, -19 - up * 4); g.bezierCurveTo(25, -13, 27, -5, 22, 0); g.closePath();
    };
    torso(); g.fillStyle = fur(-36, -4, 24, -22); g.fill();
    g.save(); torso(); g.clip();
    g.strokeStyle = rgb(c.catDim, 0.85); g.lineWidth = 2.5;
    for (const [x, l, b] of [[-29, 10, -5], [-21.5, 12, -4], [-14, 12.5, -3], [-6.5, 12, -2], [1, 11, -1], [8, 9, 0]]) { g.beginPath(); g.moveTo(x, -31); g.quadraticCurveTo(x + 1.5, -24, x + b, -30 + l); g.stroke(); }
    const under = g.createLinearGradient(0, -12, 0, 0); under.addColorStop(0, rgb(c.catDim, 0)); under.addColorStop(1, rgb(c.catDim, 0.7));
    g.fillStyle = under; g.fillRect(-42, -12, 70, 12);
    g.restore();
    // haunch
    g.strokeStyle = rgb(c.catDim); g.lineWidth = 0.9; g.beginPath(); g.moveTo(-15, -2.5); g.bezierCurveTo(-11, -9, -14, -17, -23, -18.5); g.stroke();
    g.fillStyle = rgb(c.cat); g.beginPath(); g.ellipse(-13, -2.6, 7.4, 2.9, 0, 0, TAU); g.fill();
    g.restore();
    // tail, wrapped round, its tip never quite asleep
    const flick = still ? 0 : Math.max(0, Math.sin(t / 2300)) ** 6 * Math.sin(t / 190) * 2.4;
    const tail = (w, tone, from) => {
      g.strokeStyle = tone; g.lineWidth = w; g.beginPath();
      if (from) { g.moveTo(-5.5, -3.4 - flick * 0.4); g.quadraticCurveTo(-2.5, -3.6 - flick * 0.7, 0.5, -5 - flick); } else { g.moveTo(-34, -8); g.bezierCurveTo(-38, -1.5, -24, -2.4, -14, -3); g.bezierCurveTo(-8, -3.2, -4, -3.2 - flick * 0.4, 0.5, -5 - flick); }
      g.stroke();
    };
    tail(8, rgb(c.catDim)); tail(6.4, rgb(c.cat)); tail(6.2, rgb(c.catPale), true);
    // front legs
    g.fillStyle = rgb(c.cat); g.beginPath(); g.roundRect(14, -5.6, 22, 5.8, 2.9); g.fill();
    g.fillStyle = rgb(c.catPale); g.beginPath(); g.roundRect(29, -5.6, 8.6, 5.8, 2.9); g.fill();
    g.strokeStyle = rgb(c.catDim, 0.9); g.lineWidth = 0.6; for (const x of [33.4, 35.4]) { g.beginPath(); g.moveTo(x, -2.4); g.lineTo(x + 0.3, -0.6); g.stroke(); }
    // neck and chest when it looks up
    const hx = mix(26.5, 23.5, up), hy = mix(-12.5, -31, up) + breath * 0.35;
    g.strokeStyle = fur(8, -10, 28, -20); g.lineWidth = 17 - up * 2.5; g.beginPath(); g.moveTo(13, -10.5); g.quadraticCurveTo(16, -16, hx - 2, hy + 3); g.stroke();
    if (up > 0.15) { g.fillStyle = rgb(c.catPale, up); g.beginPath(); g.ellipse(20.5, -12.5, 5, 8.5 * up, -0.12, 0, TAU); g.fill(); }
    // head
    g.save(); g.translate(hx, hy); g.rotate(mix(0.16, -0.04, up));
    const twitch = still ? 0 : Math.max(0, Math.sin(t / 1700 + 1)) ** 30 * 0.35;
    for (const [m, tone] of [[-1, c.catDim], [1, c.cat]]) {
      g.save(); g.translate(m * 6.6, -7); g.rotate(m * 0.2 + (m > 0 ? twitch : 0));
      g.fillStyle = rgb(tone); g.beginPath(); g.moveTo(-4.6, 2.4); g.quadraticCurveTo(-2.4, -5.4, m * 1.6, -8.6); g.quadraticCurveTo(4.2, -3.6, 4.6, 2.6); g.fill();
      g.fillStyle = 'rgba(226,142,128,0.8)'; g.beginPath(); g.moveTo(-2, 1.6); g.quadraticCurveTo(-1, -3, m * 1.2, -5.4); g.quadraticCurveTo(2.4, -2, 2.5, 1.6); g.fill();
      g.restore();
    }
    const skull = g.createRadialGradient(5, -3, 1, 0, 0, 14); skull.addColorStop(0, rgb(blend(c.cat, [255, 214, 150], 0.4))); skull.addColorStop(1, rgb(blend(c.cat, c.catDim, 0.35)));
    g.fillStyle = skull; g.beginPath(); g.moveTo(-11.6, 1); g.bezierCurveTo(-11.8, -7, -6.5, -10, 0, -10); g.bezierCurveTo(6.5, -10, 11.8, -7, 11.6, 1); g.bezierCurveTo(11.4, 6.6, 6, 9, 0, 9); g.bezierCurveTo(-6, 9, -11.4, 6.6, -11.6, 1); g.fill();
    g.strokeStyle = rgb(c.catDim); g.lineWidth = 1.5; for (const [x, l] of [[-3.4, 3.4], [0, 4.6], [3.4, 3.4]]) { g.beginPath(); g.moveTo(x, -9.4); g.lineTo(x * 0.85, -9.4 + l); g.stroke(); }
    g.lineWidth = 1.2; for (const m of [-1, 1]) for (const y of [0.4, 3]) { g.beginPath(); g.moveTo(m * 11.2, y); g.lineTo(m * 8.4, y + 0.3); g.stroke(); }
    g.fillStyle = rgb(c.catPale); for (const m of [-1, 1]) { g.beginPath(); g.ellipse(m * 2.5, 4.6, 3.5, 2.9, 0, 0, TAU); g.fill(); }
    g.beginPath(); g.ellipse(0, 6.4, 2.6, 2, 0, 0, TAU); g.fill();
    g.fillStyle = '#c9695f'; g.beginPath(); g.moveTo(-1.5, 2.1); g.quadraticCurveTo(0, 1.6, 1.5, 2.1); g.quadraticCurveTo(0.8, 3.7, 0, 3.8); g.quadraticCurveTo(-0.8, 3.7, -1.5, 2.1); g.fill();
    g.strokeStyle = ink; g.lineWidth = 0.6; g.beginPath(); g.moveTo(0, 3.8); g.lineTo(0, 4.8); g.moveTo(-2.4, 5.3); g.quadraticCurveTo(-1, 6.3, 0, 4.8); g.quadraticCurveTo(1, 6.3, 2.4, 5.3); g.stroke();
    const open = clamp((up - 0.45) * 2.2) * blink;
    for (const m of [-1, 1]) {
      const ex = m * 5, ey = -0.8;
      if (open > 0.12) {
        g.fillStyle = ink; g.beginPath(); g.ellipse(ex, ey, 2.75, 2.75 * open + 0.3, 0, 0, TAU); g.fill();
        g.save(); g.clip(); g.fillStyle = '#a9c36a'; g.beginPath(); g.arc(ex, ey, 2.3, 0, TAU); g.fill();
        g.fillStyle = '#171310'; g.beginPath(); g.ellipse(ex + look * 0.7, ey, 1.15, 1.9, 0, 0, TAU); g.fill();
        g.fillStyle = '#fff'; g.beginPath(); g.arc(ex + 0.7, ey - 0.9, 0.55, 0, TAU); g.fill(); g.restore();
      } else { g.strokeStyle = ink; g.lineWidth = 0.95; g.beginPath(); g.moveTo(ex - 2.5, ey - 0.3); g.quadraticCurveTo(ex, ey + 2, ex + 2.5, ey - 0.3); g.stroke(); }
    }
    g.strokeStyle = 'rgba(255,246,232,0.55)'; g.lineWidth = 0.35;
    for (const m of [-1, 1]) for (const y of [-0.8, 0.7, 2.2]) { g.beginPath(); g.moveTo(m * 4.5, 4.3 + y * 0.3); g.quadraticCurveTo(m * 10, 3 + y, m * 15.5, 3.4 + y * 1.8); g.stroke(); }
    g.restore();
  }

  function drawLetter(g, c, fold) { // 0 a sheet of paper, 1 a sealed envelope (units: 44 wide)
    const h = mix(34, 26, fold);
    g.fillStyle = 'rgba(0,0,0,0.18)'; g.beginPath(); g.roundRect(-21, -h / 2 + 1.6, 44, h, 1.5); g.fill();
    g.fillStyle = '#f7eedb'; g.beginPath(); g.roundRect(-22, -h / 2, 44, h, 1.5); g.fill();
    if (fold < 0.6) {
      g.strokeStyle = `rgba(96,78,62,${0.7 * (1 - fold / 0.6)})`; g.lineWidth = 1.1; g.lineCap = 'round';
      [30, 33, 26, 32, 15].forEach((w, i) => { g.beginPath(); g.moveTo(-17, -11 + i * 5.4); g.lineTo(-17 + w, -11 + i * 5.4); g.stroke(); });
    }
    const flap = smooth(0.4, 1, fold);
    if (flap > 0) {
      g.fillStyle = '#ecdfc4'; line(g, [[-22, -h / 2], [22, -h / 2], [0, -h / 2 + 16 * flap]]); g.fill();
      g.strokeStyle = 'rgba(150,122,92,0.7)'; g.lineWidth = 0.7; line(g, [[-22, -h / 2], [0, -h / 2 + 16 * flap], [22, -h / 2]]); g.stroke();
      g.fillStyle = rgb(c.red); g.globalAlpha *= flap; g.beginPath(); g.arc(0, -h / 2 + 15, 3.6, 0, TAU); g.fill();
    }
  }

  looks.fireside = {
    solid: true, // painted over the page, not blended into it
    size: (W, H, room) => Math.min(250, H * 0.29, room - 112, (W - 20) / 1.75),
    box(W, H, S) {
      const { u, fx, wide } = layout(W, H, S);
      return { l: fx - (wide ? 315 : 185) * u, r: W - 6, t: H - S * 0.98, b: H - 4 };
    },
    create({ W, H, S, dark, reduced, now, lit }) {
      const { u, fx, fy, wide } = layout(W, H, S), c = PALETTE[dark ? 'dark' : 'light'], res = Math.min(devicePixelRatio || 1, 2);
      const flame = document.createElement('canvas'); flame.width = FW; flame.height = FH;
      const fg = flame.getContext('2d'), img = fg.createImageData(FW, FH);
      const glow = document.createElement('canvas'); glow.width = glow.height = 128;
      const gg = glow.getContext('2d'), gr = gg.createRadialGradient(64, 64, 0, 64, 64, 64);
      gr.addColorStop(0, 'rgba(255,176,92,0.62)'); gr.addColorStop(0.35, 'rgba(255,140,62,0.24)'); gr.addColorStop(1, 'rgba(255,120,40,0)');
      gg.fillStyle = gr; gg.fillRect(0, 0, 128, 128);
      const flakes = Array.from({ length: 34 }, () => ({ x: Math.random(), y: Math.random(), v: 0.0009 + Math.random() * 0.0016, r: 0.45 + Math.random() * 0.8, p: Math.random() * TAU }));
      let sparks = [], power = 1, poke = 0, up = 0, wakeUntil = 0, noticed = false, tick = 0, finaleAt = 0, from = null, landed = false;
      const spark = (n, wild) => { for (let i = 0; i < n; i++) sparks.push({ x: (Math.random() - 0.5) * 34, y: -22 - Math.random() * 22, vx: (Math.random() - 0.5) * (wild ? 0.9 : 0.3), vy: -(0.45 + Math.random() * (wild ? 2 : 0.6)), life: 0, max: (wild ? 50 : 36) + Math.random() * 40, r: 0.4 + Math.random() * (wild ? 1 : 0.5), up: wild, p: Math.random() * TAU }); };

      return {
        shelter: (wide ? [[-105, 105, -200, 10], [-200, -100, -48, 10], [WINDOW.x - 58, WINDOW.x + 58, WINDOW.y - 118, WINDOW.y + 22]] : [[-105, 105, -200, 10], [-200, -100, -48, 10]])
          .map(([l, r, t, b]) => ({ l: fx + l * u, r: fx + r * u, t: fy + t * u, b: fy + b * u })),
        top: H - Math.ceil(S * 1.08), box: looks.fireside.box(W, H, S), over: false,
        paint(g) {
          g.save(); g.translate(fx, fy - this.top); g.scale(u, u);
          paintRoom(g, c, wide);
          g.restore();
          return true;
        },
        live(ctx, t, dt, { fade, typed }) {
          const f = finaleAt ? t - finaleAt : -1, still = reduced;
          const aim = 1 + 0.28 * clamp(typed / 240) + poke;
          power += (aim - power) * Math.min(1, 0.06 * dt); poke *= 0.975 ** dt;
          const flick = still ? 1 : 0.9 + 0.1 * noise(t / 95, 3) + 0.14 * (noise(t / 260, 9) - 0.5);
          ctx.save(); ctx.translate(fx, fy); ctx.scale(u, u); ctx.globalAlpha = fade;
          const shine = (x, y, r, a) => { ctx.globalAlpha = clamp(a * fade); ctx.drawImage(glow, x - r, y - r, r * 2, r * 2); };

          if (wide) { // snow outside
            const { x, y, w, h } = WINDOW;
            ctx.save(); ctx.beginPath(); 
            for (const m of [-1, 1]) { // between the curtains, beside the middle bar
              ctx.moveTo(x + m * 1.4, y - h); ctx.lineTo(x + m * (w / 2 - 16), y - h); ctx.quadraticCurveTo(x + m * (w / 2 - 13), y - h + 34, x + m * w / 2, y - h + 60);
              ctx.lineTo(x + m * w / 2, y - 2); ctx.lineTo(x + m * 1.4, y - 2); ctx.closePath();
            }
            ctx.clip();
            ctx.fillStyle = c.snow;
            for (const s of flakes) {
              if (!still) { s.y += s.v * dt; if (s.y > 1) { s.y = 0; s.x = Math.random(); } }
              const sy = y - h + s.y * h;
              if (Math.abs(sy - (y - h * 0.54 + 1.3)) < 2.2) continue; // behind the crossbar
              const sx = x - w / 2 + ((s.x + Math.sin(t / 2100 + s.p) * 0.03 + 1) % 1) * w;
              if (Math.abs(sx - x - 24) < 5 && sy > y - 22) continue; // behind the candle
              ctx.globalAlpha = 0.85 * fade; ctx.beginPath(); ctx.arc(sx, sy, s.r, 0, TAU); ctx.fill();
            }
            ctx.restore();
          }

          // firelight on the room
          ctx.globalCompositeOperation = dark ? 'lighter' : 'source-over';
          shine(0, -34, 122 * (0.94 + 0.06 * power), 0.62 * flick * power * c.light);
          shine(-70, 0, 110, 0.3 * flick * power * c.light);
          ctx.globalCompositeOperation = 'source-over';

          // the fire
          ctx.save(); opening(ctx); ctx.clip();
          shine(0, -14, 58, 0.95 * flick);
          if (!(tick++ % 2) || !this.lit) { burn(img, still ? 4000 : t, power); fg.putImageData(img, 0, 0); this.lit = true; }
          ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
          const log = (x, y, a, l, r) => {
            ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.globalAlpha = fade;
            const bark = ctx.createLinearGradient(0, -r, 0, r); bark.addColorStop(0, '#8a4a26'); bark.addColorStop(0.35, '#4a2a1c'); bark.addColorStop(1, '#20120e');
            ctx.fillStyle = bark; ctx.beginPath(); ctx.roundRect(-l, -r, l * 2, r * 2, r); ctx.fill();
            ctx.strokeStyle = `rgba(255,${120 + 60 * flick | 0},50,${0.55 * flick})`; ctx.lineWidth = 0.7;
            for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(i * l * 0.26 - 2, (i % 2) * r * 0.4); ctx.lineTo(i * l * 0.26 + 3, (i % 2) * r * 0.4 + 0.8); ctx.stroke(); }
            ctx.fillStyle = '#c08a58'; ctx.beginPath(); ctx.ellipse(l - 1, 0, 1.6, r * 0.8, 0, 0, TAU); ctx.fill();
            ctx.restore();
          };
          ctx.globalAlpha = fade; ctx.fillStyle = '#5b1d10'; ctx.beginPath(); ctx.ellipse(0, -8, 31, 4.4, 0, 0, TAU); ctx.fill();
          for (let i = 0; i < 26; i++) { ctx.globalAlpha = fade * (0.45 + 0.55 * noise(i * 3.1, still ? 1 : t / 420)); ctx.fillStyle = i % 3 ? '#ff7a2c' : '#ffc061'; ctx.beginPath(); ctx.ellipse(-27 + (i * 7.7) % 54, -8.4 - (i * 5.3) % 3, 1.7, 1, 0, 0, TAU); ctx.fill(); }
          log(-8, -13.5, -0.1, 23, 4.2); log(9, -13, 0.14, 21, 4);
          ctx.globalAlpha = fade; ctx.drawImage(flame, -35, -76, 70, 66);
          log(1, -18.5, -0.06, 17, 3.7);
          ctx.globalAlpha = 0.8 * fade; ctx.save(); ctx.scale(-1, 1); ctx.drawImage(flame, -23, -40, 46, 30); ctx.restore(); // a little fire in front, mirrored
          // andirons
          ctx.globalAlpha = fade; ctx.strokeStyle = '#0d0a0a'; ctx.lineWidth = 1.8; ctx.lineCap = 'round';
          for (const x of [-27, 27]) { line(ctx, [[x, -7], [x, -22]]); ctx.stroke(); ctx.fillStyle = '#6d5636'; ctx.beginPath(); ctx.arc(x, -23.5, 2.2, 0, TAU); ctx.fill(); }
          ctx.restore();

          // candles and garland lights
          (wide ? CANDLES : CANDLES.slice(0, 3)).forEach(([x, y, h], i) => {
            const k = still ? 1 : 0.86 + 0.14 * noise(t / 130, i * 7), bend = still ? 0 : (noise(t / 420, i * 5 + 2) - 0.5) * 1.6;
            shine(x, y - h - 4, 15, 0.7 * k);
            ctx.globalAlpha = 0.96 * fade; const top = y - h - 1.2;
            for (const [s, tone] of [[1, '#ff9d3c'], [0.62, '#ffe9a8']]) { ctx.fillStyle = tone; ctx.beginPath(); ctx.moveTo(x + bend * s, top - 7.4 * k * s); ctx.quadraticCurveTo(x + 2.7 * s, top - 2, x, top); ctx.quadraticCurveTo(x - 2.7 * s, top - 2, x + bend * s, top - 7.4 * k * s); ctx.fill(); }
          });
          BULBS.forEach(([x, y], i) => {
            const on = i < lit, k = still ? 1 : 0.72 + 0.28 * Math.sin(t / (760 + (i % 5) * 130) + i * 2.1);
            if (on) shine(x, y, 6.5, 0.85 * k);
            ctx.globalAlpha = (on ? 0.75 + 0.25 * k : 0.5) * fade; ctx.fillStyle = on ? '#ffe2a0' : '#6b6152'; ctx.beginPath(); ctx.arc(x, y, on ? 1.35 : 1, 0, TAU); ctx.fill();
          });
          // the clock tells the time
          ctx.globalAlpha = fade; ctx.strokeStyle = '#33241b'; ctx.lineWidth = 0.7;
          const time = new Date(), hr = ((time.getHours() % 12) + time.getMinutes() / 60) / 12 * TAU, mn = time.getMinutes() / 60 * TAU;
          for (const [a, l] of [[hr, 2.5], [mn, 3.8]]) { line(ctx, [clockAt, [clockAt[0] + Math.sin(a) * l, clockAt[1] - Math.cos(a) * l]]); ctx.stroke(); }

          // the cat: looks up once when you write something longer, or when you pet it
          if (typed > 40 && !noticed) { noticed = true; wakeUntil = t + 5200; }
          if (!typed) noticed = false;
          const awake = t < wakeUntil || f >= 0;
          up += ((awake ? 1 : 0) - up) * (still ? 1 : 1 - (1 - (awake ? 0.09 : 0.035)) ** dt);
          const blink = still ? 1 : 1 - Math.max(0, Math.sin(t / 830)) ** 60, gaze = f >= 0 ? 1 : Math.sin(t / 1300) * 0.8;
          ctx.save(); ctx.translate(CAT_X, 0.5); ctx.globalAlpha = fade; drawCat(ctx, c, t, smooth(0, 1, up), gaze, blink, still); ctx.restore();

          // sparks
          if (!still && Math.random() < 0.035 * dt * power) spark(1);
          for (let i = sparks.length - 1; i >= 0; i--) {
            const s = sparks[i];
            s.life += dt; s.x += (s.vx + Math.sin(t / 170 + s.p) * 0.22) * dt; s.y += s.vy * dt;
            if (s.up) s.x *= 0.985 ** dt;
            if (s.life >= s.max || (!s.up && s.y < OPEN.top + 4)) { sparks.splice(i, 1); continue; }
            const m = 1 - s.life / s.max;
            ctx.globalAlpha = fade * Math.min(1, m * 1.8); ctx.fillStyle = m > 0.6 ? '#fff0bd' : m > 0.3 ? '#ffb04e' : '#e8642a';
            ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, TAU); ctx.fill();
          }
          ctx.restore();

          if (f >= 0 && from) { // your message, on its way
            const fold = smooth(60, 330, f), go = clamp((f - 240) / 620), e = go * go * (3 - 2 * go), end = [fx, fy - 30 * u];
            if (go < 1) {
              const mid = [mix(from.x, end[0], 0.62), Math.min(from.y, end[1]) - 36 * u], q = 1 - e;
              const x = q * q * from.x + 2 * q * e * mid[0] + e * e * end[0], y = q * q * from.y + 2 * q * e * mid[1] + e * e * end[1];
              ctx.save(); ctx.globalAlpha = smooth(0, 90, f) * (1 - smooth(0.93, 1, go)); ctx.translate(x, y); ctx.rotate(Math.sin(e * 5.2) * 0.32 + e * 0.35); const s = u * mix(1.15, 0.5, e); ctx.scale(s, s);
              drawLetter(ctx, c, fold); ctx.restore();
            } else if (!landed) { landed = true; poke = 0.75; power += 0.3; spark(70, true); }
          }
          ctx.globalAlpha = 1;
        },
        finale(t, start) { finaleAt = t; from = start || { x: W / 2, y: H * 0.45 }; this.over = true; return 1900; },
        click(x, y, t) {
          const px = (x - fx) / u, py = (y - fy) / u;
          if (Math.abs(px - CAT_X) < 42 && py > -42 && py < 6) { wakeUntil = t + 6000; return {}; }
          if (Math.abs(px) < 98 && py > -180 && py < 8) { // stir the fire
            poke = 0.5; if (!reduced) spark(26, true);
            const left = 24 - now.getDate();
            if (now.getMonth() !== 11) return {};
            return { x: fx, y: fy - 200 * u, text: left > 0 ? `${lit} of 24 lights on the garland. ${left} ${left === 1 ? 'day' : 'days'} to Christmas Eve` : left === 0 ? 'All 24 lights are on. It’s Christmas Eve' : 'All 24 lights are on. Merry Christmas' };
          }
          return null;
        },
      };
    },
  };
})();
