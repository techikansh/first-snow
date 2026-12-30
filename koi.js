// Koi: a small garden pond with three koi, lotus flowers and a bamboo spout.
// Each koi's body follows the path its head has taken, so it bends through every turn like the real thing.
(() => {
  'use strict';
  const { TAU, clamp, smooth, mix, seeded, some, size, margin, shape, inside, beside, soft, SEND_OFF } = globalThis.firstSnowKit;
  const { sin, cos, min, max, PI, floor, hypot, atan2, abs, sqrt } = Math;

  const A = 152, B = 43, CY = 53;                   // the pond, in units: half its width and height, and how high its middle lies
  const rim = (a, k = 1) => { const r = (1 + 0.05 * sin(a * 2 + 1.1) + 0.035 * sin(a * 3 + 0.4)) * k; return [cos(a) * A * r, sin(a) * B * r]; };
  const LEAP = 940, LONG = 47;
  // half-width of a koi from nose (0) to the root of its tail (1)
  const GIRTH = [[0, 2], [0.05, 4.1], [0.13, 5.9], [0.28, 7.1], [0.42, 6.9], [0.58, 5.5], [0.74, 3.6], [0.88, 2.1], [1, 1.5]];
  const girth = (s) => { let i = 0; while (i < GIRTH.length - 2 && s > GIRTH[i + 1][0]) i++; const [a, b] = [GIRTH[i], GIRTH[i + 1]]; return mix(a[1], b[1], smooth(0, 1, (s - a[0]) / (b[0] - a[0])) * 0.5 + (s - a[0]) / (b[0] - a[0]) * 0.5); };
  const N = 22;

  // at(s) gives the middle of the body at s (0 nose .. 1 tail root .. beyond), already on the page; k scales widths.
  function drawKoi(ctx, at, z, coat, t, alpha, squash) {
    const mid = [], L = [], R = [], side = (i) => { const a = mid[max(0, i - 1)], b = mid[min(N, i + 1)], dx = b[0] - a[0], dy = (b[1] - a[1]) / squash, l = hypot(dx, dy) || 1; return [-dy / l, dx / l * squash]; };
    for (let i = 0; i <= N; i++) mid.push(at(i / N));
    const nor = mid.map((_, i) => side(i));
    for (let i = 0; i <= N; i++) { const w = girth(i / N) * z; L.push([mid[i][0] + nor[i][0] * w, mid[i][1] + nor[i][1] * w]); R.push([mid[i][0] - nor[i][0] * w, mid[i][1] - nor[i][1] * w]); }
    const back = (i) => [mid[min(N, i + 1)][0] - mid[max(0, i - 1)][0], mid[min(N, i + 1)][1] - mid[max(0, i - 1)][1]];
    const unit = (i) => { const [x, y] = back(i), l = hypot(x, y / squash) || 1; return [x / l, y / l]; };
    ctx.lineJoin = ctx.lineCap = 'round';
    // fins first: they spread out from under the body
    const fin = (i, out, long, wide, beat) => { const [bx, by] = unit(i), [nx, ny] = nor[i], w = girth(i / N) * z; for (const m of [1, -1]) {
      const f = 1 + beat * m, x = mid[i][0] + nx * w * 0.8 * m, y = mid[i][1] + ny * w * 0.8 * m, o = out * z * f, l = long * z, P = (b, n) => [x + bx * b + nx * n * m, y + by * b + ny * n * m];
      ctx.globalAlpha = alpha * 0.62; ctx.fillStyle = coat.fin; ctx.beginPath(); ctx.moveTo(...P(-wide * z * 0.3, 0)); ctx.quadraticCurveTo(...P(-wide * z * 0.1, o * 0.75), ...P(l * 0.55, o)); ctx.quadraticCurveTo(...P(l * 1.05, o * 0.8), ...P(l, o * 0.35)); ctx.quadraticCurveTo(...P(l * 0.6, 0), ...P(wide * z * 0.6, 0)); ctx.fill();
      ctx.globalAlpha = alpha * 0.4; ctx.strokeStyle = coat.ray; ctx.lineWidth = 0.35 * z; for (const k of [0.35, 0.6, 0.85]) { ctx.beginPath(); ctx.moveTo(...P(0, 0)); ctx.lineTo(...P(l * mix(1, 0.5, k), o * mix(0.35, 0.95, k))); ctx.stroke(); }
    } };
    fin(6, 8.6, 7.5, 4, 0.13 * sin(t / 520)); fin(12, 4.6, 5, 3, 0.1 * sin(t / 520 + 1));
    // the tail trails behind, so it takes its own points further back
    const tail = [1, 1.09, 1.18, 1.28].map(at), dir = (i) => { const a = tail[max(0, i - 1)], b = tail[min(3, i + 1)], dx = b[0] - a[0], dy = (b[1] - a[1]) / squash, l = hypot(dx, dy) || 1; return [-dy / l, dx / l * squash]; };
    const T = (i, w) => { const n = dir(i); return [tail[i][0] + n[0] * w * z, tail[i][1] + n[1] * w * z]; };
    ctx.globalAlpha = alpha * 0.78; ctx.fillStyle = coat.fin; ctx.beginPath(); ctx.moveTo(...T(0, 1.2)); ctx.quadraticCurveTo(...T(1, 2.6), ...T(3, 5.4)); ctx.quadraticCurveTo(...T(2, 1.8), ...T(2, 0)); ctx.quadraticCurveTo(...T(2, -1.8), ...T(3, -5.4)); ctx.quadraticCurveTo(...T(1, -2.6), ...T(0, -1.2)); ctx.fill();
    ctx.globalAlpha = alpha * 0.4; ctx.strokeStyle = coat.ray; ctx.lineWidth = 0.35 * z; for (const w of [-4, -2.2, 2.2, 4]) { ctx.beginPath(); ctx.moveTo(...T(0, w * 0.2)); ctx.quadraticCurveTo(...T(1, w * 0.5), ...T(2, w * 0.7)); ctx.stroke(); }
    // body
    const outline = () => { ctx.beginPath(); ctx.moveTo(...L[0]); for (let i = 1; i <= N; i++) ctx.lineTo(...L[i]); for (let i = N; i >= 0; i--) ctx.lineTo(...R[i]); const [bx, by] = unit(0); ctx.quadraticCurveTo(mid[0][0] - bx * 1.9 * z, mid[0][1] - by * 1.9 * z, ...L[0]); };
    ctx.globalAlpha = alpha; ctx.fillStyle = coat.body; outline(); ctx.fill();
    ctx.save(); outline(); ctx.clip();
    for (const [from, to, off, wide, color] of coat.marks) { // patches of colour, uneven at the edges
      ctx.fillStyle = color; ctx.beginPath(); const a = [], b = [];
      for (let j = 0; j <= 12; j++) { const s = mix(from, to, j / 12), i = s * N, k = min(N - 1, floor(i)), f = i - k, x = mix(mid[k][0], mid[k + 1][0], f), y = mix(mid[k][1], mid[k + 1][1], f), n = nor[k], e = sqrt(max(0, 1 - (j / 6 - 1) ** 2)) * wide * (1 + 0.2 * sin(j * 2.3 + from * 40)); a.push([x + n[0] * (off + e) * z, y + n[1] * (off + e) * z]); b.push([x + n[0] * (off - e * (1 + 0.18 * sin(j * 3.1 + to * 30))) * z, y + n[1] * (off - e) * z]); }
      [...a, ...b.reverse()].forEach((p) => ctx.lineTo(...p)); ctx.fill();
    }
    // round it off: darker flanks, a soft light along the back, a hint of scales
    ctx.strokeStyle = coat.shade; ctx.globalAlpha = alpha * 0.34; ctx.lineWidth = 2.6 * z; outline(); ctx.stroke(); ctx.globalAlpha = alpha * 0.3; ctx.lineWidth = 1.1 * z; ctx.stroke();
    ctx.strokeStyle = coat.shine; ctx.globalAlpha = alpha * 0.34; ctx.lineWidth = 2 * z; ctx.beginPath(); for (let i = 2; i < N - 1; i++) ctx.lineTo(mid[i][0] + nor[i][0] * 0.9 * z, mid[i][1] + nor[i][1] * 0.9 * z); ctx.stroke();
    ctx.strokeStyle = coat.shade; ctx.globalAlpha = alpha * 0.16; ctx.lineWidth = 0.4 * z; for (let i = 6; i < N - 2; i++) { const w = girth(i / N) * 0.85 * z, q = back(i); ctx.beginPath(); ctx.moveTo(mid[i][0] + nor[i][0] * w, mid[i][1] + nor[i][1] * w); ctx.quadraticCurveTo(mid[i][0] - q[0] * 0.7, mid[i][1] - q[1] * 0.7, mid[i][0] - nor[i][0] * w, mid[i][1] - nor[i][1] * w); ctx.stroke(); }
    ctx.restore();
    // back fin, eyes, whiskers
    ctx.globalAlpha = alpha * 0.8; ctx.strokeStyle = coat.fin; ctx.lineWidth = 1.2 * z; ctx.beginPath(); for (let i = 8; i <= 14; i++) ctx.lineTo(mid[i][0] - nor[i][0] * sin((i - 8) / 6 * PI) * 0.8 * z, mid[i][1] - nor[i][1] * sin((i - 8) / 6 * PI) * 0.8 * z); ctx.stroke();
    ctx.globalAlpha = alpha; ctx.fillStyle = '#10151d'; for (const m of [1, -1]) { ctx.beginPath(); ctx.arc(mid[2][0] + nor[2][0] * 3 * m * z, mid[2][1] + nor[2][1] * 3 * m * z, 0.62 * z, 0, TAU); ctx.fill(); }
    ctx.globalAlpha = alpha * 0.7; ctx.strokeStyle = coat.body; ctx.lineWidth = 0.45 * z; const [bx, by] = unit(0); for (const m of [1, -1]) { ctx.beginPath(); ctx.moveTo(mid[0][0] + nor[0][0] * 1.3 * m * z, mid[0][1] + nor[0][1] * 1.3 * m * z); ctx.lineTo(mid[0][0] + (nor[0][0] * 3 * m - bx * 2.2) * z, mid[0][1] + (nor[0][1] * 3 * m - by * 2.2) * z); ctx.stroke(); }
  }

  globalThis.firstSnowLooks.koi = {
    snow: false, size,
    box(W, H, S) { const u = S / 175, x = W - margin(W) - 150 * u; return { l: x - 166 * u, r: min(W, x + 172 * u), t: H - S * 0.96, b: H - 4 }; },
    create({ W, H, S, dark, reduced, start }) {
      const u = S / 175, top = floor(H - S * 1.12), x0 = W - margin(W) - 150 * u, y0 = H - CY * u, X = (x) => x0 + x * u, Y = (y) => y0 + y * u, box = this.box(W, H, S), d = min(devicePixelRatio || 1, 2);
      const c = dark
        ? { water: ['#122438', '#1b3a54', '#244c67'], rock: ['#1c2a40', '#34496a', '#5d7a9f', '#8ba7c6'], moss: '#2e5a55', pad: ['#17393d', '#245154', '#3a7471'], vein: '#5f9f98', petal: ['#b8708b', '#dd9db2', '#f6d3dd'], heart: '#f1c873', cane: ['#2f5a52', '#4e8473', '#8fbda4'], leaf: ['#24504a', '#3b7466', '#5c9880'], drop: '#cfe2f4', ring: '#9fc4de', moon: '#dfe9f7', fly: '214,244,140', shadow: '#040a12' }
        : { water: ['#a9cadb', '#bfdae6', '#d9ebf2'], rock: ['#90a4bc', '#b0c0d3', '#d0dbe7', '#eef3f8'], moss: '#9cc3b2', pad: ['#7fb3a4', '#9ccab9', '#bfdfd2'], vein: '#6aa391', petal: ['#dd8aa5', '#f0b3c5', '#fde3ea'], heart: '#eeb748', cane: ['#7fae97', '#a3cbb4', '#cfe5d7'], leaf: ['#7db398', '#9ccaaf', '#b9dcc6'], drop: '#7fa9c6', ring: '#ffffff', moon: '#ffffff', fly: '196,190,60', shadow: '#5f8299' };
      const coats = [
        { body: '#f3f5f9', fin: '#e6ecf5', ray: '#9fb1c8', shade: '#6d7f9c', shine: '#ffffff', marks: [[0.03, 0.2, 0, 4, '#e2502e'], [0.32, 0.6, -0.8, 6, '#e2502e'], [0.76, 0.93, 0.3, 3, '#d9472a']] },
        { body: '#f0a932', fin: '#f6c566', ray: '#c07a1c', shade: '#9a560f', shine: '#ffe9ae', marks: [[0.3, 0.72, 0, 3.4, '#f7bf55']] },
        { body: '#eef1f6', fin: '#dde5f0', ray: '#93a5bd', shade: '#66789a', shine: '#ffffff', marks: [[0.16, 0.42, 1.2, 4.6, '#d8452c'], [0.62, 0.86, -0.6, 3.6, '#d8452c'], [0.38, 0.52, -3.4, 2.6, '#1c2230'], [0.05, 0.12, -2, 1.8, '#1c2230'], [0.56, 0.64, 3, 1.8, '#1c2230']] },
      ];
      // three slow rounds of the pond, each on its own loop
      const swim = [{ a: 100, b: 38, p: 0.2, v: 1 / 44000, w: 0.15, z: 1.28 }, { a: 80, b: 27, p: 2.6, v: -1 / 53000, w: 0.2, z: 1.08 }, { a: 106, b: 41, p: 4.5, v: 1 / 61000, w: 0.12, z: 1.18 }];
      const FLAT = 0.62; // how much the pond is foreshortened
      const path = (k, t) => { const a = k.p + t * k.v * TAU + k.w * sin(t * k.v * TAU * 2.3 + k.p); return [cos(a) * k.a + 13 * sin(a * 3 + k.p), sin(a) * k.b + 7 * sin(a * 2 + k.p * 2)]; };
      const place = (k, t) => { // the body lies along the way it came, always at its full length
        const long = LONG * k.z, way = [[...path(k, t), 0]]; let gone = 0;
        for (let i = 1; gone < long * 1.4 && i < 160; i++) { const p = path(k, t - i * 130), q = way.at(-1); gone += hypot(p[0] - q[0], p[1] - q[1]); way.push([...p, gone]); }
        return (s) => {
          const want = s * long; let i = 1; while (i < way.length - 1 && way[i][2] < want) i++;
          const a = way[i - 1], b = way[i], f = (want - a[2]) / (b[2] - a[2] || 1), x = mix(a[0], b[0], f), y = mix(a[1], b[1], f), n = way[max(0, i - 3)], m = way[min(way.length - 1, i + 2)], dx = n[0] - m[0], dy = n[1] - m[1], l = hypot(dx, dy) || 1;
          const w = sin(t / 430 * (0.9 + 0.2 * k.z) - s * 4.6 + k.p) * (0.5 + 4.2 * s * s) * k.z; return [X(x - dy / l * w), Y((y + dx / l * w) * FLAT + 3)];
        };
      };

      const water = new Path2D(); for (let i = 0; i <= 72; i++) { const [x, y] = rim(i / 72 * TAU); i ? water.lineTo(X(x), Y(y)) : water.moveTo(X(x), Y(y)); } water.closePath();
      const flowers = [[-88, 17, 1.05, 0.95], [100, 6, 0.78, 0.8], [-107, 8, 0.6, 0.35]]; // x, y, size, how open
      const pads = [[-112, 12, 15], [-84, 24, 19], [-60, 29, 12], [-66, 14, 10], [-100, 27, 9], [96, 11, 15], [118, 3, 11], [90, 21, 9]];
      const spout = { x: 62, y: -40 }, drip = [44, -14];

      // everything that lies above the fish: pads, flowers and the stones in front
      const over = document.createElement('canvas'), oh = H - top; over.width = W * d; over.height = oh * d;
      const stone = (g, x, y, w, h, seed) => {
        const r = seeded(seed), pts = [], n = 9; for (let i = 0; i < n; i++) { const a = PI + i / (n - 1) * PI, k = 0.86 + r() * 0.22; pts.push([X(x + cos(a) * w * k), Y(y + sin(a) * h * k)]); }
        const round = (P) => { g.beginPath(); g.moveTo(X(x - w * 0.96), Y(y + h * 0.2)); for (let i = 0; i < P.length - 1; i++) g.quadraticCurveTo(...P[i], (P[i][0] + P[i + 1][0]) / 2, (P[i][1] + P[i + 1][1]) / 2); g.quadraticCurveTo(...P.at(-1), X(x + w * 0.96), Y(y + h * 0.2)); g.quadraticCurveTo(X(x), Y(y + h * 0.5), X(x - w * 0.96), Y(y + h * 0.2)); g.closePath(); };
        const f = g.createLinearGradient(X(x - w * 0.5), Y(y - h), X(x + w * 0.5), Y(y + h * 0.4)); f.addColorStop(0, c.rock[2]); f.addColorStop(0.5, c.rock[1]); f.addColorStop(1, c.rock[0]); g.fillStyle = f; round(pts); g.fill();
        g.save(); round(pts); g.clip(); g.fillStyle = c.rock[3]; g.globalAlpha = 0.62; g.beginPath(); g.ellipse(X(x - w * 0.22), Y(y - h * 0.86), w * 0.62 * u, h * 0.32 * u, -0.12, 0, TAU); g.fill();
        if (r() < 0.45) { g.fillStyle = c.moss; g.globalAlpha = 0.7; g.beginPath(); g.ellipse(X(x + w * 0.4), Y(y - h * 0.62), w * 0.5 * u, h * 0.3 * u, 0.3, 0, TAU); g.fill(); }
        g.restore(); g.globalAlpha = 1;
      };
      const lotus = (g, x, y, s, open) => {
        g.save(); g.translate(X(x), Y(y)); g.scale(s * u, s * u);
        const petal = (a, l, w, col) => { g.save(); g.rotate(a); const f = g.createLinearGradient(0, 0, 0, -l); f.addColorStop(0, c.petal[2]); f.addColorStop(0.45, col); f.addColorStop(1, c.petal[0]); g.fillStyle = f; g.beginPath(); g.moveTo(0, 1); g.bezierCurveTo(-w, -l * 0.25, -w * 0.9, -l * 0.72, 0, -l); g.bezierCurveTo(w * 0.9, -l * 0.72, w, -l * 0.25, 0, 1); g.fill(); g.strokeStyle = c.petal[0]; g.globalAlpha = 0.5; g.lineWidth = 0.4; g.stroke(); g.globalAlpha = 1; g.restore(); };
        for (const [n, span, l, w, k] of [[5, 1.32, 14.5, 4.2, 1], [4, 0.86, 16.5, 4.6, 1], [5, 1.5, 11.5, 4.2, 2]]) for (let i = 0; i < n; i++) { const a = (i / (n - 1) * 2 - 1) * span * open; petal(a, l * (1 - abs(a) * 0.12), w, c.petal[k]); }
        if (open > 0.7) { g.fillStyle = c.heart; g.beginPath(); g.ellipse(0, -5.4, 3, 1.5, 0, 0, TAU); g.fill(); for (const a of [-0.55, 0, 0.55]) petal(a, 7.6, 3.6, c.petal[2]); }
        g.restore();
      };
      {
        const g = over.getContext('2d'); g.setTransform(d, 0, 0, d, 0, -top * d);
        some(17, 13, (r, i) => { const a = PI + 0.1 + i / 16 * (PI - 0.2), [x, y] = rim(a, 1.03); stone(g, x + (r() - 0.5) * 5, y + 3, 8 + r() * 6, 5.5 + r() * 4.5, 40 + i); });
        pads.forEach(([x, y, r], i) => {
          const w = r * u, h = r * 0.42 * u, cut = 0.5 + i * 1.9, px = X(x), py = Y(y);
          g.globalAlpha = 0.35; g.fillStyle = c.shadow; g.beginPath(); g.ellipse(px + 1.5 * u, py + 2.4 * u, w, h, 0, 0, TAU); g.fill(); g.globalAlpha = 1;
          const f = g.createLinearGradient(px - w, py - h, px + w, py + h); f.addColorStop(0, c.pad[2]); f.addColorStop(0.55, c.pad[1]); f.addColorStop(1, c.pad[0]); g.fillStyle = f; g.beginPath(); g.moveTo(px, py); g.ellipse(px, py, w, h, 0, cut + 0.16, cut + TAU - 0.16); g.closePath(); g.fill();
          g.strokeStyle = c.vein; g.lineWidth = 0.55 * u; g.globalAlpha = 0.75; g.beginPath(); g.ellipse(px, py, w, h, 0, cut + 0.16, cut + TAU - 0.16); g.stroke(); g.globalAlpha = 0.4; for (let j = 1; j < 9; j++) { const a = cut + j / 9 * TAU; g.beginPath(); g.moveTo(px, py); g.lineTo(px + cos(a) * w * 0.86, py + sin(a) * h * 0.86); g.stroke(); } g.globalAlpha = 1;
        });
        flowers.forEach((f) => lotus(g, ...f));
        some(19, 71, (r, i) => { const a = 0.06 + i / 18 * (PI - 0.12), [x, y] = rim(a, 1.035); stone(g, x + (r() - 0.5) * 5, y + 3 + sin(a) * 2, 9 + r() * 7 + sin(a) * 2.5, 6 + r() * 4 + sin(a) * 1.5, 100 + i); });
      }

      const under = document.createElement('canvas'); under.width = W * d; under.height = oh * d;
      {
        const g = under.getContext('2d'); g.setTransform(d, 0, 0, d, 0, -top * d);
        const f = g.createLinearGradient(0, Y(-B), 0, Y(B)); f.addColorStop(0, c.water[0]); f.addColorStop(0.5, c.water[1]); f.addColorStop(1, c.water[2]); g.fillStyle = f; g.fill(water);
        g.save(); g.clip(water); g.strokeStyle = dark ? '#050c16' : '#8fb4c8'; for (let w = 34; w > 1; w -= 2) { g.globalAlpha = dark ? 0.045 : 0.03; g.lineWidth = w * u; g.stroke(water); } g.restore(); // deeper under the stones
      }

      // bamboo behind the pond: canes in sections, leaves in small fans
      const canes = [[108, -31, 116, -0.07, 2.3], [122, -26, 134, 0.02, 2.7], [137, -19, 100, 0.1, 2.1], [96, -34, 74, -0.13, 1.7]].map(([x, y, h, lean, w], i) => ({ x, y, h, lean, w, p: i * 1.7, fans: some(5, 60 + i, (r, j) => ({ k: 0.42 + j * 0.13 + r() * 0.05, s: j % 2 ? 1 : -1, n: 3 + floor(r() * 2), l: 13 + r() * 7, c: floor(r() * 3), o: 5 + r() * 7 })) }));
      const flies = some(10, 88, (r) => ({ side: r() < 0.5 ? 0 : 1, a: r(), y: 0.12 + r() * 0.72, p: r() * 9, v: 0.7 + r() * 0.6, z: 0.8 + r() * 0.5 }));
      let sent = -1, leapt = -1e9, rings = [], drops = [], spark = [], beat = 0, lastBeat = -1;

      const splash = (t, x, y, n, power) => { const r = seeded((t | 0) + n); for (let i = 0; i < 4; i++) rings.push({ t: t + i * 130, x, y, r: 62 - i * 9, l: 1500, a: 0.95 - i * 0.16 }); for (let i = 0; i < n; i++) drops.push({ t, x: x + (r() - 0.5) * 10, y, vx: (r() - 0.5) * 80 * power, vy: -(50 + r() * 105) * power, z: 0.7 + r() * 1.5, p: r() }); };
      const FROM = [-46, 4], TO = [58, 6], HIGH = 96;
      const leap = (t) => { leapt = t; };
      const arc = (e) => [mix(FROM[0], TO[0], e), mix(FROM[1], TO[1], e) - HIGH * 4 * e * (1 - e)]; // units, y down
      let did = 0;

      return {
        top, box, over: false,
        paint() { return true; }, // drawn live as a whole, so the pond and its stones fade together
        live(ctx, now, dt, { fade, composer, moon }) {
          const t = reduced ? 41000 : now, q = sent < 0 ? -1 : now - sent, leave = q < 0 ? 1 : 1 - smooth(SEND_OFF - 380, SEND_OFF, q), on = fade * leave, jump = (now - leapt) / LEAP, away = now - leapt < LEAP + 700;
          if (away) { // one splash going up, one coming down
            if (did === 0) { did = 1; splash(now, ...FROM, 16, 0.8); }
            if (did === 1 && jump >= 1) { did = 2; splash(now, ...TO, 30, 1.15); for (let i = 0; i < 12; i++) spark.push({ t: now + i * 25, x: TO[0] - 60 + i * 9, y: -6 + (i * 7) % 22, p: i * 1.9, v: 0.7 + (i * 5 % 7) * 0.09 }); }
          }
          if (!reduced && floor(t / 1150) !== lastBeat) { lastBeat = floor(t / 1150); rings.push({ t: now, x: drip[0], y: drip[1], r: 19, l: 2300, a: 0.7 }); if (lastBeat % 4 === 0) { const [x, y] = rim(beat += 2.4, 0.3 + (beat * 7 % 5) * 0.1); rings.push({ t: now, x, y, r: 15, l: 2600, a: 0.4 }); } }

          // bamboo, swaying a little
          for (const k of canes) {
            const bend = (h) => k.lean * h * k.h + sin(t / 2600 + k.p) * 2.6 * h * h + sin(t / 1130 + k.p * 2) * 0.7 * h * h, P = (h, o = 0) => [X(k.x + bend(h) + o), Y(k.y - h * k.h)];
            ctx.lineCap = 'butt'; for (let j = 0; j < 9; j++) { const a = j / 9, b = (j + 0.93) / 9, w = k.w * (1 - a * 0.45) * u; ctx.globalAlpha = on; ctx.lineWidth = w; ctx.strokeStyle = c.cane[1]; ctx.beginPath(); ctx.moveTo(...P(a)); ctx.lineTo(...P(b)); ctx.stroke(); ctx.lineWidth = w * 0.3; ctx.strokeStyle = c.cane[2]; ctx.globalAlpha = on * 0.7; ctx.beginPath(); ctx.moveTo(...P(a, -k.w * 0.22)); ctx.lineTo(...P(b, -k.w * 0.22)); ctx.stroke(); ctx.globalAlpha = on; ctx.lineWidth = 0.9 * u; ctx.strokeStyle = c.cane[0]; ctx.beginPath(); const e = P(b); ctx.moveTo(e[0] - w * 0.62, e[1]); ctx.lineTo(e[0] + w * 0.62, e[1]); ctx.stroke(); }
            for (const f of k.fans) {
              const [x, y] = P(min(1, f.k)), tx = x + f.s * f.o * u, ty = y - 3 * u; ctx.globalAlpha = on; ctx.strokeStyle = c.cane[1]; ctx.lineWidth = 0.6 * u; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(tx, ty); ctx.stroke();
              for (let j = 0; j < f.n; j++) { const a = (f.s > 0 ? 0.42 : PI - 0.42) + f.s * (j - (f.n - 1) / 2) * 0.52 + sin(t / 900 + k.p + j + f.k * 9) * 0.07, l = f.l * u * (1 - j * 0.08), w = 1.9 * u; ctx.save(); ctx.translate(tx, ty); ctx.rotate(a); ctx.fillStyle = c.leaf[(f.c + j) % 3]; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(l * 0.35, -w, l, 0); ctx.quadraticCurveTo(l * 0.35, w, 0, 0); ctx.fill(); ctx.restore(); }
            }
          }
          // the spout
          const sx = X(spout.x), sy = Y(spout.y), pole = (x, y, h, w) => { ctx.fillStyle = c.cane[0]; ctx.fillRect(x - w / 2, y - h, w, h); ctx.fillStyle = c.cane[2]; ctx.globalAlpha = on * 0.6; ctx.fillRect(x - w * 0.3, y - h, w * 0.24, h); ctx.globalAlpha = on; ctx.fillStyle = c.cane[1]; ctx.beginPath(); ctx.ellipse(x, y - h, w / 2, w * 0.2, 0, 0, TAU); ctx.fill(); };
          ctx.globalAlpha = on; pole(sx + 13 * u, sy + 11 * u, 39 * u, 5 * u);
          ctx.save(); ctx.translate(sx + 15 * u, sy - 20 * u); ctx.rotate(-0.3); ctx.globalAlpha = on; ctx.fillStyle = c.cane[1]; ctx.beginPath(); ctx.moveTo(4 * u, -2.3 * u); ctx.lineTo(-31 * u, -2.3 * u); ctx.lineTo(-36 * u, 2.3 * u); ctx.lineTo(4 * u, 2.3 * u); ctx.fill(); ctx.fillStyle = c.cane[2]; ctx.globalAlpha = on * 0.65; ctx.fillRect(-31 * u, -1.7 * u, 35 * u, 1.1 * u); ctx.globalAlpha = on; ctx.fillStyle = c.cane[0]; for (const x of [-20, -5]) ctx.fillRect(x * u, -2.5 * u, 0.9 * u, 5 * u); ctx.beginPath(); ctx.ellipse(-33.5 * u, 0, 1.3 * u, 2.6 * u, 0.75, 0, TAU); ctx.fill(); ctx.restore();

          // in the water
          ctx.globalAlpha = on; ctx.drawImage(under, 0, top, W, oh);
          ctx.save(); ctx.clip(water);
          const mx = moon ? moon.x : 0; if (mx > X(-A) && mx < X(A)) for (let i = 0; i < 9; i++) { const k = (i + 0.5) / 4.5 - 1, w = sqrt(1 - k * k) * 13 * u; ctx.globalAlpha = on * 0.34; ctx.fillStyle = c.moon; ctx.beginPath(); ctx.ellipse(mx + sin(t / 620 + i * 1.1) * 2.6 * u, Y(-10 + k * 8), w * (0.82 + 0.18 * sin(t / 410 + i * 2)), 0.62 * u, 0, 0, TAU); ctx.fill(); }
          swim.forEach((k, i) => {
            const gone = i === 0 && away ? 1 - smooth(LEAP - 60, LEAP + 700, now - leapt) : 0, a = on * (1 - gone); if (a <= 0.01) return;
            const at = place(k, t), deep = 0.5 + 0.5 * sin(t / 9000 + k.p * 3);
            ctx.save(); ctx.translate(2.5 * u, (6 + deep * 3) * u); ctx.globalAlpha = a * (dark ? 0.4 : 0.22); ctx.fillStyle = c.shadow; const lit = [], dim = []; for (let j = 0; j <= 14; j++) { const e = j / 14 * 1.12, m = at(e), w = girth(min(1, e)) * k.z * u * 0.9 * (e > 1 ? 1.6 : 1), n = at(e + 0.02), dx = n[0] - m[0], dy = (n[1] - m[1]) / FLAT, l = hypot(dx, dy) || 1; lit.push([m[0] - dy / l * w, m[1] + dx / l * w * FLAT]); dim.push([m[0] + dy / l * w, m[1] - dx / l * w * FLAT]); } shape(ctx, c.shadow, [...lit, ...dim.reverse()]); ctx.restore();
            drawKoi(ctx, at, u * k.z, coats[i], t + i * 700, a * mix(0.96, 0.8, deep), FLAT);
          });
          rings = rings.filter((r) => now - r.t < r.l);
          for (const r of rings) { const k = (now - r.t) / r.l; if (k < 0) continue; const w = r.r * u * k ** 0.62; ctx.globalAlpha = on * r.a * (1 - k) ** 1.4; ctx.strokeStyle = c.ring; ctx.lineWidth = mix(1.3, 0.5, k) * u; ctx.beginPath(); ctx.ellipse(X(r.x), Y(r.y), w, w * 0.36, 0, 0, TAU); ctx.stroke(); }
          for (let i = 0; i < 7; i++) { const x = -110 + (i * 37) % 215, y = -22 + (i * 17) % 44; ctx.globalAlpha = on * 0.22 * max(0, sin(t / 1700 + i * 2.1)); ctx.fillStyle = c.ring; ctx.fillRect(X(x), Y(y), (9 + i % 3 * 6) * u, 0.8); }
          ctx.restore();
          // the thread of water from the spout
          const wx = sx - 17.5 * u, wy = sy - 9 * u; ctx.globalAlpha = on * 0.62; ctx.strokeStyle = c.drop; ctx.lineWidth = 1.05 * u; ctx.beginPath(); ctx.moveTo(wx, wy); ctx.quadraticCurveTo(X(drip[0]) + sin(t / 300) * 0.4, wy + 6 * u, X(drip[0]), Y(drip[1])); ctx.stroke();
          ctx.globalAlpha = on * 0.9; for (let i = 0; i < 3; i++) { const k = (t / 520 + i / 3) % 1; ctx.fillStyle = c.drop; ctx.beginPath(); ctx.arc(X(drip[0]) + (i - 1) * 2.6 * k * u, Y(drip[1]) - sin(k * PI) * 3 * u, 0.6 * u, 0, TAU); ctx.fill(); }

          ctx.globalAlpha = on; ctx.drawImage(over, 0, top, W, oh);
          // the flowers glow when the rings reach them
          const lift = away ? smooth(150, 700, now - leapt) * (1 - smooth(LEAP + 300, LEAP + 700, now - leapt)) : 0;
          if (lift) for (const [x, y, s] of flowers) { const w = 26 * s * u; ctx.globalAlpha = on * lift * (dark ? 0.55 : 0.5); ctx.drawImage(soft('255,190,206'), X(x) - w, Y(y - 8 * s) - w, w * 2, w * 2); }
          // the leap
          if (jump > 0 && jump < 1.28) {
            const at = (s) => { const e = jump - s * 0.31, [x, y] = arc(clamp(e, -0.12, 1.2)), w = sin(now / 75 - s * 4) * (0.4 + 3 * s * s); return [X(x), Y(y + w * 0.6)]; };
            ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, Y(jump < 0.5 ? FROM[1] + 2 : TO[1] + 2)); ctx.clip(); drawKoi(ctx, at, u * 1.28, coats[0], now, on, 0.92); ctx.restore();
            if (jump < 1) for (let i = 0; i < 9; i++) { const e = jump - 0.36 - i * 0.022; if (e < 0) continue; const [x, y] = arc(e); ctx.globalAlpha = on * 0.7 * (1 - i / 9); ctx.fillStyle = c.drop; ctx.beginPath(); ctx.arc(X(x + sin(i * 7) * 3), Y(y + 4 + i * i * 0.5), (1.1 - i * 0.08) * u, 0, TAU); ctx.fill(); }
          }
          drops = drops.filter((p) => now - p.t < 1100);
          for (const p of drops) { const s = (now - p.t) / 1000, y = p.y + p.vy * s + 190 * s * s; if (y > p.y + 6) continue; ctx.globalAlpha = on * 0.9 * (1 - s); ctx.fillStyle = c.drop; ctx.beginPath(); ctx.ellipse(X(p.x + p.vx * s), Y(y), p.z * 0.8 * u, p.z * 1.15 * u, atan2(p.vx, 190 * s) * -0.5, 0, TAU); ctx.fill(); }
          // fireflies
          const glow = soft(c.fly), fly = (x, y, z, a) => { if (a <= 0) return; const r = 8.5 * z; ctx.globalAlpha = clamp(a * (dark ? 0.6 : 0.75)); ctx.drawImage(glow, x - r, y - r, r * 2, r * 2); ctx.globalAlpha = clamp(a); ctx.fillStyle = dark ? '#f4ffce' : '#c9b72f'; ctx.beginPath(); ctx.arc(x, y, 1.15 * z, 0, TAU); ctx.fill(); };
          for (const f of flies) { const x = beside(composer, W, f.side, f.a); if (x === null) continue; const s = t * f.v; fly(x + sin(s / 5200 + f.p) * 26 + sin(s / 1900 + f.p * 2) * 7, f.y * H + cos(s / 4300 + f.p) * 22, f.z, on * smooth(-0.35, 0.7, sin(s / 1500 + f.p * 3))); }
          spark = spark.filter((p) => now - p.t < 1300);
          for (const p of spark) { const s = now - p.t; if (s < 0) continue; const k = s / 1300; fly(X(p.x + sin(s / 260 + p.p) * 6 + sin(p.p * 5) * 34 * k), Y(p.y - k ** 0.8 * 120 * p.v), 1.05, on * smooth(0, 0.12, k) * (1 - smooth(0.6, 1, k))); }
          ctx.globalAlpha = 1;
        },
        finale(t) { sent = t; this.over = true; did = 0; leap(t); return SEND_OFF; },
        click(x, y, t) { if (!inside(box, x, y)) return null; if (!reduced && t - leapt > LEAP + 900) { did = 0; leap(t); } return {}; },
      };
    },
  };
})();
