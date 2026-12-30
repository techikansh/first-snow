// Three quiet looks for any season: Lanterns, Wave and Blossom.
// Like Castle: ChatGPT's own page stays, one small scene stands at the bottom, a few things drift beside the composer.
// No snow falls in these. Everything is painted here in code; there are no image files.
(() => {
  'use strict';
  const looks = (globalThis.firstSnowLooks ||= {});
  const TAU = Math.PI * 2, { sin, cos, min, max, PI } = Math;
  const clamp = (x, a = 0, b = 1) => max(a, min(b, x));
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => a + (b - a) * t;
  const seeded = (n) => () => {
    n = (n + 0x6d2b79f5) | 0;
    let v = Math.imul(n ^ (n >>> 15), 1 | n);
    v = (v + Math.imul(v ^ (v >>> 7), 61 | v)) ^ v;
    return ((v ^ (v >>> 14)) >>> 0) / 4294967296;
  };
  const some = (n, seed, make) => { const r = seeded(seed); return Array.from({ length: n }, (_, i) => make(r, i)); };
  const size = (W, H, room) => min(230, H * 0.22, room - 130); // as tall as Castle
  const margin = (W) => max(20, W * 0.06);
  const shape = (g, color, pts) => { g.fillStyle = color; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
  const inside = (b, x, y) => x > b.l && x < b.r && y > b.t && y < b.b;
  const SEND_OFF = 1800;

  let glow = null;
  function shine(ctx, x, y, r, a) {
    if (!glow) {
      glow = document.createElement('canvas'); glow.width = glow.height = 64;
      const g = glow.getContext('2d'), f = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      f.addColorStop(0, 'rgba(255,176,92,0.8)'); f.addColorStop(0.35, 'rgba(255,150,64,0.22)'); f.addColorStop(1, 'rgba(255,140,50,0)');
      g.fillStyle = f; g.fillRect(0, 0, 64, 64);
    }
    ctx.globalAlpha = clamp(a); ctx.drawImage(glow, x - r, y - r, r * 2, r * 2);
  }
  // Things that drift keep to the empty margins on either side of the composer.
  function beside(composer, W, side, across) {
    if (!composer) return null;
    const [a, b] = side ? [composer.r, W] : [0, composer.l];
    return b - a < 90 ? null : a + 26 + across * (b - a - 52);
  }

  // blackhole.js, temple.js, lighthouse.js and koi.js use these too.
  globalThis.firstSnowKit = { TAU, clamp, smooth, mix, seeded, some, size, margin, shape, inside, beside, shine, SEND_OFF };

  // ---------- Lanterns: a pagoda and a bridge on still water ----------
  looks.lanterns = {
    snow: false, size,
    box(W, H, S) { const u = S / 175, x = W - margin(W) - 150 * u; return { l: x - 150 * u, r: x + 140 * u, t: H - S * 1.02, b: H - 4 }; },
    create({ W, H, S, dark, reduced }) {
      const u = S / 175, top = Math.floor(H - S * 1.15), water = H - S * 0.2, x0 = W - margin(W) - 150 * u;
      const X = (x) => x0 + x * u, Y = (y) => water - y * u;
      const c = dark
        ? { far: '#111c2e', rock: '#1c2c45', wall: '#33476a', roof: '#243552', edge: '#7f9abc', lake: '64,100,150', pine: '#1b2d47', pane: '#ffd694', paper: ['#c4532c', '#f39a4e', '#ffe2a6'] }
        : { far: '#e4ecf5', rock: '#c9d7e7', wall: '#c3cfdf', roof: '#8ea2bc', edge: '#a3b5ca', lake: '130,165,205', pine: '#a9bccd', pane: '#f3a83b', paper: ['#df6f45', '#f5a45f', '#ffdc9c'] };
      const panes = [], box = looks.lanterns.box(W, H, S);
      const sky = [[0, 0.24, 1, 0.1], [0, 0.72, 0.7, 0.62], [0, 0.45, 0.55, 0.85], [1, 0.3, 0.75, 0.4], [1, 0.74, 1, 0.78], [1, 0.52, 0.55, 0.05], [0, 0.88, 0.5, 0.35]];
      const afloat = [[-104, 0.12, 0.85], [-48, 0.5, 1.15], [18, 0.34, 1]];
      let sent = -1, freed = [];

      const paper = (ctx, x, y, s, tilt, a) => { // a sky lantern
        shine(ctx, x, y + 3 * s, 25 * s, a * (dark ? 0.62 : 0.4));
        ctx.save(); ctx.translate(x, y); ctx.rotate(tilt); ctx.scale(s, s); ctx.globalAlpha = a;
        const f = ctx.createLinearGradient(0, -10, 0, 10); f.addColorStop(0, c.paper[0]); f.addColorStop(0.55, c.paper[1]); f.addColorStop(1, c.paper[2]);
        ctx.fillStyle = f; ctx.beginPath(); ctx.moveTo(-4.6, 9.5); ctx.bezierCurveTo(-7.5, 3, -8.6, -5, -6, -8.6); ctx.quadraticCurveTo(0, -12, 6, -8.6); ctx.bezierCurveTo(8.6, -5, 7.5, 3, 4.6, 9.5); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(110,36,14,0.35)'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(0, 9.5); ctx.moveTo(-4.6, 9.5); ctx.lineTo(4.6, 9.5); ctx.stroke();
        ctx.restore();
      };
      const release = (t, n) => { for (let i = 0; i < n; i++) freed.push({ t: t + i * 170, x: X(-92 + i * 34), y: Y(26), s: 1.05 - i * 0.14, p: i * 2.1 }); };

      return {
        top, box, over: false,
        paint(g) {
          g.save(); g.translate(0, -top);
          g.fillStyle = c.far; g.beginPath(); g.moveTo(0, water); for (let x = 0; x <= W; x += 8) g.lineTo(x, water - (7 + 5 * sin(x / 190 + 1) + 2.4 * sin(x / 61)) * u); g.lineTo(W, water); g.fill();
          // bridge
          const arch = (y, h) => { g.beginPath(); g.moveTo(X(-126), Y(y)); g.quadraticCurveTo(X(-62), Y(y + h * 2), X(2), Y(y)); };
          g.strokeStyle = c.wall; g.lineCap = 'round'; g.lineWidth = 4.6 * u; arch(3, 13); g.stroke();
          g.strokeStyle = c.edge; g.globalAlpha = 0.75; g.lineWidth = 0.9 * u; arch(6, 13); g.stroke(); arch(13, 13); g.stroke();
          for (let i = 0; i <= 8; i++) { const k = i / 8, x = -126 + 128 * k, y = 52 * k * (1 - k); g.beginPath(); g.moveTo(X(x), Y(5 + y)); g.lineTo(X(x), Y(14 + y)); g.stroke(); }
          g.globalAlpha = 1;
          // islets
          for (const [a, b, h] of [[-10, 128, 9], [-150, -112, 5]]) { g.fillStyle = c.rock; g.beginPath(); g.moveTo(X(a), water); g.bezierCurveTo(X(a + 10), Y(h), X(b - 26), Y(h * 1.5), X(b), water); g.fill(); }
          const pine = (x, y, h) => { for (let k = 0; k < 3; k++) { const yy = y + h * (1 - k * 0.24), w = h * (0.13 + k * 0.06); shape(g, c.pine, [[X(x), Y(yy)], [X(x + w), Y(yy - h * 0.5)], [X(x - w), Y(yy - h * 0.5)]]); } };
          pine(18, 4, 27); pine(98, 4, 36); pine(112, 1, 23); pine(-137, 2, 22);
          // pagoda: five roofs with turned-up eaves
          let y = 9, w = 50; shape(g, c.wall, [[X(60 - 30), Y(5)], [X(60 + 30), Y(5)], [X(60 + 27), Y(10)], [X(60 - 27), Y(10)]]);
          for (let i = 0; i < 5; i++) {
            const h = 21 - i * 1.4, r = w * 0.66, hh = 10 - i * 0.7;
            g.fillStyle = c.wall; g.fillRect(X(60 - w * 0.33), Y(y + h), w * 0.66 * u, h * u + 1);
            for (const k of i < 3 ? [-1, 0, 1] : [-0.5, 0.5]) panes.push({ x: X(60 + k * w * 0.2), y: Y(y + h * 0.66), w: 3.4 * u, h: 6.4 * u });
            y += h;
            g.fillStyle = c.roof; g.beginPath(); g.moveTo(X(60 - r), Y(y + 3)); g.quadraticCurveTo(X(60 - r * 0.6), Y(y + 1), X(60 - w * 0.27), Y(y + hh)); g.lineTo(X(60 + w * 0.27), Y(y + hh)); g.quadraticCurveTo(X(60 + r * 0.6), Y(y + 1), X(60 + r), Y(y + 3)); g.quadraticCurveTo(X(60 + r * 0.72), Y(y - 3), X(60 + r * 0.5), Y(y - 2.6)); g.lineTo(X(60 - r * 0.5), Y(y - 2.6)); g.quadraticCurveTo(X(60 - r * 0.72), Y(y - 3), X(60 - r), Y(y + 3)); g.fill();
            g.strokeStyle = c.edge; g.globalAlpha = 0.7; g.lineWidth = 0.9 * u; g.beginPath(); g.moveTo(X(60 - r), Y(y + 3)); g.quadraticCurveTo(X(60 - r * 0.72), Y(y - 3), X(60 - r * 0.5), Y(y - 2.6)); g.lineTo(X(60 + r * 0.5), Y(y - 2.6)); g.quadraticCurveTo(X(60 + r * 0.72), Y(y - 3), X(60 + r), Y(y + 3)); g.stroke(); g.globalAlpha = 1;
            y += 3; w *= 0.84;
          }
          g.fillStyle = c.edge; g.fillRect(X(60) - 0.7 * u, Y(y + 22), 1.4 * u, 18 * u); for (const k of [8, 12, 16]) g.fillRect(X(60) - (3.4 - k * 0.12) * u, Y(y + k), (6.8 - k * 0.24) * u, 1.1 * u);
          // water
          const lake = g.createLinearGradient(0, water, 0, H); lake.addColorStop(0, `rgba(${c.lake},0.26)`); lake.addColorStop(1, `rgba(${c.lake},0.05)`);
          g.fillStyle = lake; g.fillRect(0, water, W, H - water); g.fillStyle = `rgba(${c.lake},0.55)`; g.fillRect(0, water, W, 1);
          some(Math.round(W / 24), 12, (r) => g.fillRect(r() * W, water + 4 + r() ** 1.5 * (H - water - 6), 6 + r() * 22, 1));
          g.restore();
          return true;
        },
        live(ctx, t, dt, { fade, composer, typed = 0 }) {
          const T = reduced ? 20000 : t, warm = min(1, typed / 60), leave = sent < 0 ? 1 : 1 - smooth(0, 1500, t - sent) * 0.7;
          panes.forEach((p, i) => {
            const a = fade * (0.86 + 0.14 * sin(T / (560 + i * 41) + i * 2)); shine(ctx, p.x, p.y + p.h / 2, 9 * u, a * (dark ? 0.6 : 0.35));
            ctx.globalAlpha = a; ctx.fillStyle = c.pane; ctx.fillRect(p.x - p.w / 2, p.y, p.w, p.h);
            if (i < 3) { ctx.globalAlpha = a * 0.28; const s = sin(T / 700 + i) * 1.5; ctx.fillRect(p.x - p.w / 2 + s, water + 6 * u, p.w, 1.3); ctx.fillRect(p.x - p.w / 2 - s, water + 11 * u, p.w, 1); }
          });
          afloat.forEach(([x, d, s], i) => { // little lights on the water
            const px = X(x) + sin(T / 9000 + i * 2) * 12, py = water + d * (H - water) * 0.75 + 5 + sin(T / 1100 + i) * 0.7, z = s * u;
            if (px < 20) return;
            shine(ctx, px, py - 4 * z, 17 * z, fade * leave * (dark ? 0.6 : 0.4));
            ctx.globalAlpha = 0.95 * fade * leave; shape(ctx, c.paper[1], [[px - 3.2 * z, py - 8 * z], [px + 3.2 * z, py - 8 * z], [px + 4 * z, py], [px - 4 * z, py]]);
            ctx.fillStyle = c.paper[2]; ctx.fillRect(px - 1.6 * z, py - 6 * z, 3.2 * z, 5 * z);
            ctx.globalAlpha = 0.3 * fade * leave; for (let k = 1; k < 4; k++) { const q = (4 - k) * 1.7 * z; ctx.fillRect(px - q + sin(T / 600 + k + i) * 1.4, py + k * 3 * z, q * 2, 1); }
          });
          const from = water - S * 0.35, to = 70;
          sky.forEach(([side, across, s, p], i) => { // they rise so slowly you hardly notice
            const x = beside(composer, W, side, across); if (x === null) return;
            const k = (p + T / (150000 + i * 13000)) % 1, y = mix(from, to, k);
            paper(ctx, x + sin(T / 5200 + i * 2) * 9, y, s, sin(T / 2600 + i) * 0.07, 0.85 * fade * leave * smooth(0, 0.08, k) * (1 - smooth(0.88, 1, k)) * (0.82 + 0.18 * warm));
          });
          freed = freed.filter((l) => t - l.t < 5200);
          for (const l of freed) { const q = t - l.t; if (q < 0) continue; const k = q / 5200, e = sent < 0 ? k : clamp(q / SEND_OFF); paper(ctx, l.x + sin(q / 600 + l.p) * 8 - e * 50, l.y - (sent < 0 ? k * H * 0.36 : e ** 0.8 * H * 0.42), l.s * u, sin(q / 420 + l.p) * 0.1, smooth(0, 180, q) * (1 - smooth(0.7, 1, e))); }
          ctx.globalAlpha = 1;
        },
        finale(t) { sent = t; this.over = true; release(t, 4); return SEND_OFF; },
        click(x, y, t) { if (!inside(box, x, y)) return null; if (!reduced && freed.length < 6) release(t, 1); return {}; },
      };
    },
  };

  // ---------- Wave: one great wave, a small mountain, a boat ----------
  const BACK = [[-0.75, -0.3], [-0.3, 0.32], [-0.06, 0.56], [0.13, 0.8], [0.31, 0.97], [0.5, 1], [0.67, 0.91], [0.79, 0.75], [0.83, 0.58]];
  const FACE = [[1.25, -0.3], [0.92, -0.1], [0.68, 0.02], [0.52, 0.17], [0.45, 0.36], [0.48, 0.55], [0.58, 0.66], [0.7, 0.67], [0.83, 0.58]];
  const along = (P, u) => {
    const n = P.length - 1, x = clamp(u) * n, i = min(n - 1, Math.floor(x)), f = x - i, a = P[max(0, i - 1)], b = P[i], c = P[i + 1], d = P[min(n, i + 2)];
    return [0, 1].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f ** 3));
  };
  looks.wave = {
    snow: false, size,
    box(W, H, S) { return { l: 0, r: S * 1.25, t: H - S * 1.05, b: H - 4 }; },
    create({ W, H, S, dark, reduced }) {
      const u = S / 175, top = Math.floor(H - S * 1.2), sea = H - S * 0.2, w = S * 1.38, h = S * 0.88, box = looks.wave.box(W, H, S);
      const c = dark
        ? { body: '#2a4266', deep: '#17273f', mid: '#446690', pale: '#7e9cbc', foam: '#c6d6e6', line: '#0f1a2b', hill: ['#33496b', '#17263c'], sea: ['#1d3150', '#152439'], wood: '#8d7a62', bird: '#c6d6e6' }
        : { body: '#a3bcd6', deep: '#7f9fc2', mid: '#bdd0e4', pale: '#dbe6f1', foam: '#fbfdff', line: '#7391b1', hill: ['#a9bfd6', '#e2ebf4'], sea: ['#c3d4e6', '#dfe9f3'], wood: '#b59d7c', bird: '#7f9fc2' };
      const at = (P, k) => { const [x, y] = along(P, k); return [x * w - S * 0.12, sea + S * 0.06 - y * h]; };
      const swell = (x, i, t = 0) => (sin(x / (120 + i * 34) + i * 2 + t / 2600) * 3.4 + sin(x / 47 + i + t / 1900) * 1.1) * u;
      const seaY = [sea, sea + S * 0.075];
      const crest = some(9, 5, (r) => ({ k: 0.52 + r() * 0.48, d: 6 + r() * 26, z: 0.7 + r() * 1.3, p: r() * 9 }));
      const birds = some(15, 23, (r) => ({ k: 0.35 + r() * 0.65, a: -0.35 - r() * 0.75, v: 0.6 + r() * 0.5, z: 0.6 + r() * 0.6, d: r() * 260, p: r() * 9 }));
      let flock = null;

      const claw = (g, [x, y], a, z) => {
        g.save(); g.translate(x, y); g.rotate(a); g.scale(z, z); g.fillStyle = c.foam; g.strokeStyle = c.line; g.lineWidth = 0.9 / z; g.lineJoin = 'round';
        g.beginPath(); g.moveTo(-6, -10); g.bezierCurveTo(8, -14, 20, -11, 27, 2); g.quadraticCurveTo(18, -5, 12, -4); g.bezierCurveTo(19, 1, 22, 8, 20, 14); g.quadraticCurveTo(14, 5, 7, 4); g.bezierCurveTo(11, 9, 11, 15, 7, 20); g.quadraticCurveTo(4, 10, -5, 9); g.closePath(); g.fill(); g.stroke(); g.restore();
      };
      return {
        top, box, over: false,
        paint(g) {
          g.save(); g.translate(0, -top);
          // the mountain, small and far away
          const mx = S * 2.15, mh = S * 0.33, mw = S * 0.62;
          if (mx + mw < W) {
            const side = () => { g.beginPath(); g.moveTo(mx - mw, sea + 4); g.quadraticCurveTo(mx - mw * 0.3, sea - mh * 0.3, mx - mw * 0.08, sea - mh); g.lineTo(mx + mw * 0.07, sea - mh); g.quadraticCurveTo(mx + mw * 0.3, sea - mh * 0.3, mx + mw, sea + 4); g.closePath(); };
            const f = g.createLinearGradient(0, sea - mh, 0, sea); f.addColorStop(0, c.hill[0]); f.addColorStop(1, c.hill[1]); side(); g.fillStyle = f; g.fill();
            g.save(); side(); g.clip(); const cap = [[mx - mw * 0.4, sea - mh - 3]]; for (let i = 0; i <= 8; i++) cap.push([mx - mw * 0.3 + i * mw * 0.075, sea - mh * (i % 2 ? 0.8 : 0.58)]); cap.push([mx + mw * 0.4, sea - mh - 3]); g.globalAlpha = dark ? 0.8 : 1; shape(g, c.foam, cap); if (!dark) { g.strokeStyle = c.line; g.lineWidth = 0.7; g.stroke(); } g.restore(); g.globalAlpha = 1;
          }
          const water = (i) => {
            const f = g.createLinearGradient(0, seaY[i], 0, H); f.addColorStop(0, c.sea[i]); f.addColorStop(1, c.sea[1]);
            const path = (off) => { g.beginPath(); for (let x = -4; x <= W + 6; x += 6) g.lineTo(x, seaY[i] + off + swell(x, i)); };
            path(0); g.lineTo(W + 6, H); g.lineTo(-4, H); g.closePath(); g.fillStyle = f; g.fill();
            path(0); g.strokeStyle = c.pale; g.lineWidth = 1.1 * u; g.stroke(); path(5 * u); g.globalAlpha = 0.45; g.strokeStyle = c.mid; g.lineWidth = 1.5 * u; g.stroke(); g.globalAlpha = 1;
          };
          water(0);
          // the wave: bands that follow its curve
          const N = 44, A = [], B = []; for (let i = 0; i <= N; i++) { A.push(at(BACK, i / N)); B.push(at(FACE, i / N)); }
          const band = (k) => A.map((p, i) => [mix(p[0], B[i][0], k), mix(p[1], B[i][1], k)]);
          shape(g, c.body, [...A, ...[...B].reverse()]); g.strokeStyle = c.line; g.lineWidth = u; g.stroke();
          for (const [a, b, k] of [[0, 0.06, 'foam'], [0.06, 0.15, 'pale'], [0.17, 0.33, 'deep'], [0.4, 0.45, 'pale'], [0.48, 0.6, 'deep'], [0.66, 0.7, 'pale'], [0.74, 0.86, 'deep'], [0.92, 0.96, 'mid']]) shape(g, c[k], [...band(a), ...band(b).reverse()]);
          const z = S / 430;
          for (let i = 0; i < 15; i++) { const k = 0.42 + i / 14 * 0.58, r = seeded(i + 4)(); claw(g, at(BACK, k), mix(-0.3, 1.25, (k - 0.42) / 0.58) + (r - 0.5) * 0.4, z * (0.75 + r * 0.5)); }
          water(1);
          g.restore();
          return true;
        },
        live(ctx, t, dt, { fade }) {
          const T = reduced ? 5000 : t, q = flock === null ? -1 : t - flock;
          for (const d of crest) { // spray at the lip
            const p = at(BACK, d.k), a = 0.5 + 0.5 * sin(T / 1500 + d.p); ctx.globalAlpha = fade * (0.35 + 0.5 * a); ctx.fillStyle = c.foam; ctx.strokeStyle = c.line; ctx.lineWidth = 0.6;
            ctx.beginPath(); ctx.arc(p[0] + d.d * d.k * u, p[1] - (14 * (1 - d.k) + 2 - d.d * 0.4 * d.k) * u + sin(T / 1300 + d.p) * 2, d.z * u, 0, TAU); ctx.fill(); if (!dark) ctx.stroke();
          }
          // a little boat riding the swell
          const bx = S * 1.42 + sin(T / 7000) * 5, by = seaY[1] + swell(bx, 1) - 1.5 * u + sin(T / 1300) * 0.9;
          if (bx + 60 < W) {
            ctx.save(); ctx.translate(bx, by); ctx.rotate(sin(T / 1700) * 0.05); ctx.scale(u, u); ctx.globalAlpha = fade;
            ctx.fillStyle = c.deep; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.ellipse(-9 + i * 6, -3.4, 2.7, 3.6, 0, 0, TAU); ctx.fill(); }
            ctx.fillStyle = dark ? '#c9b79c' : '#dcc6a4'; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(-7.6 + i * 6, -7.4, 1.6, 0, TAU); ctx.fill(); }
            ctx.fillStyle = c.wood; ctx.beginPath(); ctx.moveTo(-25, -5.5); ctx.quadraticCurveTo(-12, 0, 2, 0); ctx.quadraticCurveTo(20, 0, 31, -9.5); ctx.quadraticCurveTo(20, 4.6, 1, 4.6); ctx.quadraticCurveTo(-17, 4.6, -25, -5.5); ctx.fill(); ctx.restore();
          }
          for (let i = 0; i < 9; i++) { const x = ((i * 0.137 + T / 260000) % 1) * W, y = seaY[1] + (9 + (i * 7) % 17) * u; if (x < S * 0.6) continue; ctx.globalAlpha = 0.3 * fade * (0.5 + 0.5 * sin(T / 1400 + i * 2)); ctx.fillStyle = c.pale; ctx.fillRect(x, y, (9 + i % 4 * 5) * u, 1); }
          if (q >= 0) { // the foam takes wing
            const last = q > SEND_OFF - 420 ? 1 - (q - SEND_OFF + 420) / 420 : 1;
            for (const b of birds) {
              const s = q - b.d; if (s < 0) continue; const p = at(BACK, b.k), e = s / 1000, dist = (90 * e + 105 * e * e) * b.v * u * 1.35, x = p[0] + cos(b.a) * dist * 1.25, y = p[1] + sin(b.a) * dist + sin(s / 260 + b.p) * 4, f = sin(s / 62 + b.p), z = b.z * u * 0.62 * smooth(0, 220, s);
              ctx.save(); ctx.translate(x, y); ctx.rotate(-0.2); ctx.scale(z, z); ctx.globalAlpha = clamp(last); ctx.fillStyle = c.bird; ctx.beginPath(); ctx.moveTo(15, 0); ctx.quadraticCurveTo(8, -5, 4, -3); ctx.quadraticCurveTo(0, -f * 15 - 4, -12, -f * 20); ctx.quadraticCurveTo(-6, -f * 6, -5, 0); ctx.lineTo(-17, 3); ctx.quadraticCurveTo(0, 7, 15, 0); ctx.fill(); ctx.restore();
            }
            if (q > SEND_OFF) flock = null;
          }
          ctx.globalAlpha = 1;
        },
        finale(t) { flock = t; this.over = true; return SEND_OFF; },
        click(x, y, t) { if (!inside(box, x, y)) return null; if (!reduced && flock === null) flock = t; return {}; },
      };
    },
  };

  // ---------- Blossom: a small cherry tree and a stone lantern ----------
  looks.blossom = {
    snow: false, size,
    box(W, H, S) { const x = W - margin(W) - S * 0.62; return { l: x - S * 0.72, r: x + S * 0.6, t: H - S * 1.05, b: H - 4 }; },
    create({ W, H, S, dark, reduced }) {
      const u = S / 175, top = Math.floor(H - S * 1.2), box = looks.blossom.box(W, H, S), rx = W - margin(W) - S * 0.62;
      const c = dark
        ? { far: '#141f31', hill: ['#22344c', '#121d2d'], wood: '#4b3d49', bark: '#7d6672', petal: ['#6f4259', '#a0647f', '#cf93aa', '#efc9d6'], stone: '#465a78', stoneLit: '#6b83a3' }
        : { far: '#e6edf5', hill: ['#ccd9e8', '#ecf2f8'], wood: '#a38a90', bark: '#c4aeb1', petal: ['#dd8ba7', '#eba6bd', '#f5c3d2', '#fbdde6'], stone: '#b6c4d6', stoneLit: '#d6e0eb' };
      const ground = (x) => H - S * 0.13 - S * 0.075 * Math.exp(-(((x - rx) / (S * 1.1)) ** 2)) - 1.6 * u * sin(x / 88);
      const r = seeded(63), limbs = [], buds = [];
      const grow = (x, y, a, l, w, d) => {
        const b = a + (r() - 0.5) * 0.36, X = x + cos(b) * l, Y = y + sin(b) * l;
        limbs.push([x, y, x + cos(a) * l * 0.5, y + sin(a) * l * 0.5, X, Y, w]);
        if (d < 4) for (let i = 0; i < 3; i++) { const k = r(); buds.push([mix(x, X, k), mix(y, Y, k)]); }
        if (!d) return;
        const n = r() < 0.4 ? 3 : 2;
        for (let i = 0; i < n; i++) grow(X, Y, clamp(a + (i - (n - 1) / 2) * (0.66 + r() * 0.24) + (r() - 0.5) * 0.24, -PI - 0.06, 0.06), l * (0.7 + r() * 0.13), w * 0.66, d - 1);
      };
      grow(rx, ground(rx) + 2, -PI / 2 - 0.16, S * 0.25, 9.5 * u, 6);
      const puff = (n, seed, make) => { const q = seeded(seed); return buds.flatMap(([x, y]) => (q() < n ? [make(q, x, y)] : [])); };
      const layers = [0, 1, 2, 3].map((i) => puff([1, 0.85, 0.6, 0.3][i], 90 + i, (q, x, y) => { const a = q() * TAU, l = q() * (9 - i) * u; return [x + cos(a) * l - i * 1.1 * u, y + sin(a) * l - i * 1.3 * u, (3.6 - i * 0.5 + q() * 1.6) * u]; }));
      const loose = some(13, 31, (q) => ({ side: q() < 0.5 ? 0 : 1, across: q(), p: q(), s: 0.7 + q() * 0.6, w: q() * 9 }));
      const lx = rx - S * 0.5, ly = ground(lx) + 1;
      let wind = null; const gust = some(54, 44, (q) => ({ b: buds[Math.floor(q() * buds.length)], d: q() * 620, v: 0.6 + q() * 0.7, y: q() - 0.5, p: q() * 9, s: 0.7 + q() * 0.7, c: 1 + Math.floor(q() * 3) }));

      const petal = (ctx, x, y, s, a, turn, color) => {
        ctx.save(); ctx.translate(x, y); ctx.rotate(turn); ctx.scale(s, s * (0.35 + 0.65 * Math.abs(sin(turn * 1.7)))); ctx.globalAlpha = a; ctx.fillStyle = color;
        ctx.beginPath(); ctx.moveTo(0, 4); ctx.bezierCurveTo(-4.4, 1, -2.8, -4.4, -0.7, -3.8); ctx.lineTo(0, -3); ctx.lineTo(0.7, -3.8); ctx.bezierCurveTo(2.8, -4.4, 4.4, 1, 0, 4); ctx.fill(); ctx.restore();
      };
      return {
        top, box, over: false,
        paint(g) {
          g.save(); g.translate(0, -top);
          g.fillStyle = c.far; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W + 8; x += 8) g.lineTo(x, H - S * (0.2 + 0.05 * sin(x / 230 + 2) + 0.018 * sin(x / 77))); g.lineTo(W, H); g.fill();
          const f = g.createLinearGradient(0, H - S * 0.22, 0, H); f.addColorStop(0, c.hill[0]); f.addColorStop(1, c.hill[1]);
          g.fillStyle = f; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W + 6; x += 6) g.lineTo(x, ground(x)); g.lineTo(W, H); g.fill();
          some(90, 8, (q) => { const x = rx + (q() + q() - 1) * S * 0.95; if (x > W) return; g.globalAlpha = 0.35 + q() * 0.4; g.fillStyle = c.petal[1 + Math.floor(q() * 3)]; g.beginPath(); g.ellipse(x, ground(x) + 2 + q() * S * 0.09, 1.7 * u, 0.8 * u, 0, 0, TAU); g.fill(); }); g.globalAlpha = 1;
          // stone lantern
          const L = (x, y) => [lx + x * u, ly - y * u]; const block = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(...L(x - w / 2, y + h), w * u, h * u); };
          block(0, 0, 13, 3, c.stone); block(0, 3, 5, 12, c.stone); block(-1.4, 3, 1.4, 12, c.stoneLit); block(0, 15, 13, 2.6, c.stoneLit); block(0, 17.6, 9, 9, c.stone);
          shape(g, c.stone, [L(-10.5, 26), L(-4, 32), L(4, 32), L(10.5, 26), L(8, 25.4), L(-8, 25.4)]); g.strokeStyle = c.stoneLit; g.lineWidth = u; g.beginPath(); g.moveTo(...L(-10.5, 26)); g.lineTo(...L(-4, 32)); g.lineTo(...L(4, 32)); g.stroke(); block(0, 32, 3, 3, c.stoneLit);
          // the tree
          g.lineCap = 'round';
          for (const [x, y, a, b, X, Y, w] of limbs) { g.strokeStyle = c.wood; g.lineWidth = max(0.7, w); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(a, b, X, Y); g.stroke(); if (w > 2.4 * u) { g.strokeStyle = c.bark; g.lineWidth = w * 0.22; g.beginPath(); g.moveTo(x - w * 0.24, y); g.quadraticCurveTo(a - w * 0.24, b, X - w * 0.2, Y); g.stroke(); } }
          const gy = ground(rx); g.fillStyle = c.wood; g.beginPath(); g.moveTo(rx - 4.6 * u, gy - 10 * u); g.quadraticCurveTo(rx - 5 * u, gy, rx - 13 * u, gy + 3 * u); g.lineTo(rx + 13 * u, gy + 3 * u); g.quadraticCurveTo(rx + 5 * u, gy, rx + 3.4 * u, gy - 10 * u); g.fill();
          layers.forEach((list, i) => { g.fillStyle = c.petal[i]; g.globalAlpha = [0.8, 0.85, 0.9, 0.95][i]; for (const [x, y, s] of list) for (let k = 0; k < 5; k++) { const a = k / 5 * TAU + x; g.beginPath(); g.arc(x + cos(a) * s * 0.5, y + sin(a) * s * 0.5, s * 0.46, 0, TAU); g.fill(); } });
          g.globalAlpha = 1; g.restore();
          return true;
        },
        live(ctx, t, dt, { fade, composer, calm }) {
          const T = reduced ? 30000 : t, a = 0.88 + 0.12 * sin(T / 420) * sin(T / 1130);
          shine(ctx, lx, ly - 22 * u, 22 * u, fade * a * (dark ? 0.65 : 0.4)); ctx.globalAlpha = fade * a; ctx.fillStyle = dark ? '#ffd694' : '#f3a83b'; ctx.beginPath(); ctx.roundRect(lx - 2.6 * u, ly - 25 * u, 5.2 * u, 6 * u, u); ctx.fill();
          loose.forEach((p, i) => { // a few petals in the air
            const x = beside(composer, W, p.side, p.across); if (x === null) return;
            const k = (p.p + T / (34000 + i * 2100)) % 1, y = 64 + k * (H - S * 0.12 - 64), xx = x + sin(T / 2300 + p.w) * 20 - (k - 0.5) * 40;
            petal(ctx, xx, y, p.s * 0.95, 0.75 * fade * smooth(0, 0.1, k) * (1 - smooth(0.92, 1, k)) * (calm ? calm(xx, y) : 1), T / 1500 + p.w, c.petal[1 + i % 3]);
          });
          if (wind !== null) {
            const q = t - wind;
            for (const p of gust) { const s = q - p.d; if (s < 0) continue; const e = s / 1150; if (e > 1) continue; petal(ctx, p.b[0] - e ** 1.3 * W * 0.42 * p.v, p.b[1] - sin(e * PI) * S * 0.28 * p.v + e * S * p.y * 0.7 + sin(s / 190 + p.p) * 5, p.s, smooth(0, 90, s) * (1 - smooth(0.65, 1, e)), s / 170 + p.p, c.petal[p.c]); }
            if (q > SEND_OFF) wind = null;
          }
          ctx.globalAlpha = 1;
        },
        finale(t) { wind = t; this.over = true; return SEND_OFF; },
        click(x, y, t) { if (!inside(box, x, y)) return null; if (!reduced && wind === null) wind = t; return {}; },
      };
    },
  };
})();
