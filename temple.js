// Temple: a stone temple on a spur below a Himalayan peak, with oil lamps on its steps and a few adrift beside the composer.
// The mountain is a small landscape of its own, lit from the left and seen from the front, so its ridges and snow fall into place.
(() => {
  'use strict';
  const { TAU, clamp, smooth, mix, seeded, some, size, margin, shape, inside, beside, soft, noise, ridged, relief, SEND_OFF } = globalThis.firstSnowKit;
  const { sin, cos, min, max, PI, hypot, floor, abs } = Math;
  const PEAKS = [[-72, 105, 184, 168], [36, 126, 104, 112], [-186, 118, 92, 116], [122, 104, 84, 100], [-128, 70, 66, 74]]; // x, depth, height, reach
  const peaks = (x, d) => {
    let h = 0; const wx = x + (noise(x / 26, d / 26) - 0.5) * 20, wd = d + (noise(x / 24 + 40, d / 24) - 0.5) * 20;
    for (const [px, pz, ph, pr] of PEAKS) { const k = 1 - hypot(wx - px, (wd - pz) * 1.15) / pr; if (k > 0) h = max(h, ph * k ** 1.22) + min(h, ph * k ** 1.22) * 0.12; }
    return h <= 0 ? 0 : h * (0.7 + 0.5 * ridged(x / 62 + 3, d / 62)) + (ridged(x / 27, d / 27) - 0.4) * min(9, h * 0.11);
  };

  // The tower's outline: nearly straight at first, then curving in to the crown. k runs from 0 to 1.
  const BASE = 20, TOWER = 63, wide = (k) => 15.5 * (0.35 + 0.65 * (1 - k ** 2.3) ** 0.82), TX = 14, MX = -19; // tower and hall
  const STEPS = 9, step = (i) => [-47 - i * 7.2, 13.5 - i * 2.1];

  globalThis.firstSnowLooks.temple = {
    snow: false, size,
    box(W, H, S) { const u = S / 175, x = W - margin(W) - 105 * u; return { l: x - 120 * u, r: x + 95 * u, t: H - S * 0.98, b: H - 4 }; },
    create({ W, H, S, dark, reduced, start }) {
      const far = S / 175, u = far * 1.17, top = floor(H - S * 1.16), x0 = W - margin(W) - 105 * far, y0 = H - S * 0.095, X = (x) => x0 + x * u, Y = (y) => y0 - y * u, box = this.box(W, H, S);
      const c = dark
        ? { peak: ['#0b1422', '#14223a', '#243a59', '#46638a', '#8fabc9'], far: '#142136', spur: ['#22334d', '#0f1928'], ledge: '#48658a', stone: ['#22304a', '#33476a', '#4b6388', '#6d88ad', '#93abc9'], dark: '#101a2b', gold: '#e8b45c', pine: '#16253b', step: '#5a769b', mist: '150,182,222', flame: '#ffe2a4', clay: '#a5593a', rim: '#d98a58', flag: ['#e8762c', '#b9501c'] }
        : { peak: ['#c0d0e2', '#d0dcea', '#e0e9f2', '#f0f5fa', '#ffffff'], far: '#e3ebf4', spur: ['#c3d1e1', '#e9eff6'], ledge: '#a5b8ce', stone: ['#93a6bf', '#a9bad0', '#bfcddf', '#d2ddea', '#e6edf5'], dark: '#7f93ad', gold: '#dda23e', pine: '#a7bacd', step: '#dbe5ef', mist: '255,255,255', flame: '#f59f34', clay: '#b9694a', rim: '#de9a6c', flag: ['#f08a3c', '#d36a26'] };
      const flameGlow = soft(dark ? '255,170,80' : '250,170,80'), goldGlow = soft(dark ? '255,196,104' : '252,196,96'), mistPuff = soft(c.mist);
      const lamps = []; for (let i = 0; i < STEPS; i++) { const [x, y] = step(i); lamps.push([x + 2.6, y + 1.4, i]); }
      const doors = [[-31.5, 3.6], [-24, 4.6], [-15, 4.6], [-7, 3.4]].map(([x, w]) => ({ x: X(x), w: w * u, y: Y(BASE + 12.6), h: 12 * u }));
      // lights that climb the tower and the hall's roof after you send
      const climb = []; for (let i = 0; i <= 9; i++) { const k = i / 9.6, w = wide(k); for (const s of [-1, -0.34, 0.34, 1]) climb.push([TX + s * w, BASE + k * TOWER, k]); }
      for (let i = 0; i < 5; i++) for (const s of [-1, 1]) climb.push([MX + s * (19 - i * 3.3), BASE + 15.5 + i * 3, i * 0.09]);
      const dust = some(16, 7, (r) => ({ x: -52 + r() * 96, p: r(), w: r() * 9, z: 0.5 + r() * 0.8 }));
      const adrift = [[0, 0.2, 0.95, 0.12], [0, 0.68, 0.7, 0.55], [0, 0.42, 0.6, 0.82], [1, 0.3, 0.8, 0.33], [1, 0.74, 0.95, 0.7], [1, 0.5, 0.6, 0.02]];
      let sent = -1, freed = [], lit = -1e9;

      const flame = (ctx, x, y, s, a, t, p) => { // foot at x, y
        const w = 1 + 0.12 * sin(t / 90 + p * 3) + 0.1 * sin(t / 147 + p), lean = sin(t / 310 + p) * 0.8;
        ctx.globalAlpha = clamp(a * (dark ? 0.62 : 0.42) * (0.85 + 0.15 * w)); ctx.drawImage(flameGlow, x - 15 * s, y - 18 * s, 30 * s, 30 * s);
        ctx.globalAlpha = clamp(a); ctx.fillStyle = dark ? '#ff9d3e' : '#ee7f22'; ctx.beginPath(); ctx.moveTo(x - 1.7 * s, y - 1.4 * s); ctx.quadraticCurveTo(x - 1.6 * s, y - 4 * s, x + lean * s, y - 7.4 * w * s); ctx.quadraticCurveTo(x + 1.8 * s, y - 3.6 * s, x + 1.7 * s, y - 1.4 * s); ctx.quadraticCurveTo(x, y + 0.6 * s, x - 1.7 * s, y - 1.4 * s); ctx.fill();
        ctx.fillStyle = dark ? '#fff0c4' : '#ffd37a'; ctx.beginPath(); ctx.ellipse(x + lean * 0.2 * s, y - 2.3 * s, 0.85 * s, 1.9 * s * w, 0, 0, TAU); ctx.fill();
      };
      const diya = (ctx, x, y, s, tilt, a, t, p) => { // a small clay lamp
        flame(ctx, x + sin(tilt) * 5 * s, y - 2.6 * s, s * 1.12, a, t, p);
        ctx.save(); ctx.translate(x, y); ctx.rotate(tilt); ctx.scale(s, s); ctx.globalAlpha = a;
        const f = ctx.createLinearGradient(0, -3, 0, 5); f.addColorStop(0, c.rim); f.addColorStop(0.4, c.clay); f.addColorStop(1, dark ? '#5b2c20' : '#8f4a34');
        ctx.fillStyle = f; ctx.beginPath(); ctx.moveTo(-8, -2.6); ctx.quadraticCurveTo(-6.4, 4.8, 0, 4.8); ctx.quadraticCurveTo(6.4, 4.8, 8, -2.6); ctx.quadraticCurveTo(0, -0.4, -8, -2.6); ctx.fill();
        ctx.fillStyle = c.flame; ctx.globalAlpha = a * 0.75; ctx.beginPath(); ctx.moveTo(-8, -2.6); ctx.quadraticCurveTo(0, -0.5, 8, -2.6); ctx.quadraticCurveTo(0, -4, -8, -2.6); ctx.fill();
        ctx.restore();
      };
      const release = (t, n) => { for (let i = 0; i < n; i++) { const [x, y] = lamps[(i * 5 + 2) % lamps.length]; freed.push({ t: t + 160 + i * 75, x: X(x), y: Y(y + 2), s: 0.62 + (i * 7 % 5) * 0.09, v: 0.75 + (i * 3 % 7) * 0.07, p: i * 1.7 }); } };

      return {
        top, box, over: false,
        paint(g) {
          const d = min(devicePixelRatio || 1, 2);
          g.save(); g.translate(0, -top); g.lineJoin = 'round';
          relief(g, { height: peaks, left: -330, right: 250, deep: 190, tall: 190, tones: c.peak, u: far, x: x0, y: y0, d, fadeX: [110, 70], fadeY: [26, 84] });
          // foothills right across the page
          const hill = (x) => H - S * (0.075 + 0.03 * sin(x / 210 + 0.6) + 0.014 * sin(x / 71)) ;
          g.fillStyle = c.far; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W + 8; x += 8) g.lineTo(x, hill(x)); g.lineTo(W, H); g.fill();
          const tree = (x, y, h) => { for (let k = 0; k < 4; k++) { const yy = y + h * (1 - k * 0.2), w = h * (0.09 + k * 0.045); shape(g, c.pine, [[X(x), Y(yy)], [X(x + w), Y(yy - h * 0.36)], [X(x), Y(yy - h * 0.3)], [X(x - w), Y(yy - h * 0.36)]]); } };
          some(17, 21, (r) => { const x = -190 + r() * 110, h = 11 + r() * 13; tree(x, (y0 - hill(X(x))) / u - 2, h); });
          // the spur
          const f = g.createLinearGradient(0, Y(BASE), 0, H); f.addColorStop(0, c.spur[0]); f.addColorStop(1, c.spur[1]);
          const edge = [[-128, -14], [-112, -7], [-104, -5.5], [-60, 9], [-46, 12.5], [-43, 15], [52, 15], [58, 11], [66, 9.5], [72, 3], [84, 0], [92, -8], [110, -14]];
          shape(g, f, [...edge.map(([x, y]) => [X(x), Y(y)]), [X(118), H], [X(-140), H]]);
          g.save(); g.beginPath(); edge.forEach(([x, y]) => g.lineTo(X(x), Y(y))); g.lineTo(X(118), H); g.lineTo(X(-140), H); g.clip();
          g.lineCap = 'round'; g.strokeStyle = c.ledge; // strata, steeper towards the ends
          some(46, 15, (r) => { const x = -104 + r() * 196, y = 12 - r() * 25, w = 5 + r() * 16, k = x / 100; g.globalAlpha = 0.1 + r() * 0.2; g.lineWidth = (0.5 + r() * 0.6) * u; g.beginPath(); g.moveTo(X(x), Y(y)); g.quadraticCurveTo(X(x + w / 2), Y(y - k * w * 0.2 + 0.8), X(x + w), Y(y - k * w * 0.5)); g.stroke(); });
          g.restore(); g.globalAlpha = 1; g.strokeStyle = c.ledge; g.lineWidth = 0.9 * u; g.beginPath(); edge.slice(1, -1).forEach(([x, y]) => g.lineTo(X(x), Y(y))); g.stroke();
          tree(62, 8, 21); tree(71, 3, 27); tree(82, -2, 19);

          const [s0, s1, s2, s3, s4] = c.stone, slab = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(X(x), Y(y + h), w * u, h * u + 0.4); };
          const course = (x, y, w, h, col = s2) => { slab(x - w, y, w * 2, h, col); slab(x - w, y, w * 0.5, h, s3); slab(x - w, y + h - 0.7, w * 2, 0.7, s4); slab(x + w * 0.62, y, w * 0.38, h, s1); };
          // steps
          for (let i = STEPS - 1; i >= 0; i--) { const [x, y] = step(i); slab(x, y - 3.4, 8.4, 3.4, s1); slab(x, y - 0.7, 8.4, 0.9, c.step); }
          // plinth
          course(-4, 13, 42, 2.6, s1); course(-4, 15.6, 39.5, 2.2); course(-4, 17.8, 37.5, 2.2, s1);
          // the tower: upright bands that follow its curve
          const at = (k, s) => [X(TX + s * wide(k)), Y(BASE + k * TOWER)], up = Array.from({ length: 33 }, (_, i) => i / 32);
          for (const [a, b, col] of [[-1, -0.66, s2], [-0.66, -0.34, s3], [-0.34, 0.34, s4], [0.34, 0.66, s1], [0.66, 1, s0]]) shape(g, col, [...up.map((k) => at(k, a)), ...[...up].reverse().map((k) => at(k, b))]);
          g.strokeStyle = c.dark; g.globalAlpha = dark ? 0.5 : 0.3; g.lineWidth = 0.7 * u; for (const s of [-0.66, -0.34, 0.34, 0.66]) { g.beginPath(); up.forEach((k) => g.lineTo(...at(k, s))); g.stroke(); }
          for (let i = 1; i < 24; i++) { const k = i / 24; g.globalAlpha = (dark ? 0.42 : 0.26) * (i % 4 ? 0.6 : 1.5); g.lineWidth = (i % 4 ? 0.55 : 1.1) * u; g.beginPath(); g.moveTo(...at(k, -1)); g.lineTo(...at(k, 1)); g.stroke(); }
          g.globalAlpha = 1; // ribbed cushions at the corners, small arches up the middle
          for (let i = 4; i < 24; i += 4) for (const s of [-0.94, 0.94]) { const [x, y] = at(i / 24, s); g.fillStyle = s < 0 ? s4 : s1; g.beginPath(); g.ellipse(x, y, 2.1 * u, 1.1 * u, 0, 0, TAU); g.fill(); }
          for (let i = 0; i < 6; i++) { const k = 0.085 + i * 0.145, w = wide(k) * 0.17 * u, [x, y] = at(k, 0), h = w * 1.9; for (const [q, col] of [[1.45, s2], [1, c.dark]]) { g.fillStyle = col; g.beginPath(); g.moveTo(x - w * q, y); g.lineTo(x - w * q, y - h * 0.5 * q); g.quadraticCurveTo(x - w * q, y - h * 0.9 * q, x, y - h * 1.2 * q); g.quadraticCurveTo(x + w * q, y - h * 0.9 * q, x + w * q, y - h * 0.5 * q); g.lineTo(x + w * q, y); g.fill(); } }
          // neck, crown and golden pot
          const cap = BASE + TOWER; slab(TX - 4.4, cap - 0.4, 8.8, 2.4, s1);
          const cushion = (x, y, w, h) => { const q = g.createLinearGradient(X(x - w), 0, X(x + w), 0); q.addColorStop(0, s3); q.addColorStop(0.35, s4); q.addColorStop(1, s0); g.fillStyle = q; g.beginPath(); g.ellipse(X(x), Y(y), w * u, h * u, 0, 0, TAU); g.fill(); g.strokeStyle = c.dark; g.globalAlpha = 0.45; g.lineWidth = 0.55 * u; for (let i = -3; i <= 3; i++) { g.beginPath(); g.ellipse(X(x), Y(y), abs(i) / 3.6 * w * u + 0.01, h * u, 0, i < 0 ? PI / 2 : -PI / 2, i < 0 ? PI * 1.5 : PI / 2); g.stroke(); } g.globalAlpha = 1; };
          const pot = (x, y, s) => { g.fillStyle = c.gold; g.beginPath(); g.ellipse(X(x), Y(y + 2 * s), 2.2 * s * u, 2 * s * u, 0, 0, TAU); g.fill(); shape(g, c.gold, [[X(x - 1.1 * s), Y(y + 3.4 * s)], [X(x + 1.1 * s), Y(y + 3.4 * s)], [X(x + 0.3 * s), Y(y + 8 * s)], [X(x - 0.3 * s), Y(y + 8 * s)]]); g.fillRect(X(x - 1.7 * s), Y(y + 4.4 * s), 3.4 * s * u, 0.8 * s * u); };
          cushion(TX, cap + 4, 8.2, 2.9); pot(TX, cap + 6.4, 1);
          g.strokeStyle = s3; g.lineWidth = 0.8 * u; g.beginPath(); g.moveTo(X(TX + 5), Y(cap + 1)); g.lineTo(X(TX + 5), Y(cap + 21)); g.stroke();
          // the hall in front: pillars, eaves and a stepped roof
          slab(MX - 18, BASE, 33, 14.5, c.dark);
          for (const x of [-35.5, -29.2, -20.6, -11.6, -4.6]) { slab(x, BASE, 2.6, 14.5, s2); slab(x, BASE, 1, 14.5, s4); slab(x - 0.7, BASE, 4, 1.6, s3); slab(x - 0.9, BASE + 12.4, 4.4, 2, s3); }
          for (let i = 0; i < 5; i++) { const w = 20 - i * 3.4, y = BASE + 14.4 + i * 3; course(MX, y, w, 3, i % 2 ? s1 : s2); shape(g, s3, [[X(MX - w - 1.2), Y(y + 0.2)], [X(MX - w), Y(y + 1.5)], [X(MX + w), Y(y + 1.5)], [X(MX + w + 1.2), Y(y + 0.2)]]); }
          cushion(MX, BASE + 31, 4.6, 1.8); pot(MX, BASE + 32.2, 0.7);
          g.restore();
          return true;
        },
        live(ctx, now, dt, { fade, composer, typed = 0 }) {
          const t = reduced ? 26000 : now, q = sent < 0 ? -1 : now - sent, leave = q < 0 ? 1 : 1 - smooth(SEND_OFF - 420, SEND_OFF, q), warm = min(1, typed / 80);
          const show = q >= 0 ? q : now - lit, blaze = show < 2600 ? smooth(300, 1000, show) * (q >= 0 ? 1 : 1 - smooth(1700, 2600, show)) : 0;
          for (let i = 0; i < 7; i++) { // mist below the peak
            const x = -230 + ((i * 61 + t / 900) % 430), y = 24 + (i * 13) % 22, w = 95 + (i % 3) * 34;
            ctx.globalAlpha = fade * leave * (dark ? 0.1 : 0.42) * sin(clamp((x + 230) / 430) * PI); ctx.drawImage(mistPuff, X(x) - w * u / 2, Y(y) - 12 * u, w * u, 24 * u);
          }
          if (blaze) { ctx.globalAlpha = blaze * leave * (dark ? 0.42 : 0.5); ctx.drawImage(goldGlow, X(TX) - 88 * u, Y(58) - 88 * u, 176 * u, 176 * u); }
          // light between the pillars
          doors.forEach((p, i) => {
            const a = fade * leave * (0.84 + 0.1 * sin(t / 430 + i * 2) + 0.06 * sin(t / 170 + i)) * (1 + 0.12 * warm);
            ctx.globalAlpha = clamp(a * (dark ? 0.5 : 0.3) * (1 + blaze)); ctx.drawImage(flameGlow, p.x - 15 * u, p.y - 9 * u, 30 * u + p.w, 30 * u);
            const f = ctx.createLinearGradient(0, p.y, 0, p.y + p.h); f.addColorStop(0, dark ? '#a8541f' : '#e79a4d'); f.addColorStop(0.6, dark ? '#f2a247' : '#f7b45c'); f.addColorStop(1, dark ? '#ffdf9e' : '#ffd88e');
            ctx.globalAlpha = clamp(a); ctx.fillStyle = f; ctx.beginPath(); ctx.roundRect(p.x, p.y, p.w, p.h, [p.w * 0.45, p.w * 0.45, 0, 0]); ctx.fill();
          });
          // the flag
          const fx = X(TX + 5), fy = Y(BASE + TOWER + 21), n = 12, wave = (k) => sin(t / 260 - k * 5.2) * 2.3 * k + sin(t / 610 - k * 3) * 1.2 * k;
          ctx.globalAlpha = fade * leave; ctx.fillStyle = c.flag[0]; ctx.beginPath(); ctx.moveTo(fx, fy);
          for (let i = 0; i <= n; i++) { const k = i / n; ctx.lineTo(fx + k * 21 * u, fy + (k * 5.2 + wave(k)) * u); } for (let i = n; i >= 0; i--) { const k = i / n; ctx.lineTo(fx + k * 21 * u, fy + (10.4 - k * 5.2 + wave(k)) * u); } ctx.fill();
          ctx.globalAlpha *= 0.55; ctx.fillStyle = c.flag[1]; for (let i = 0; i < n; i++) { const k = i / n, m = sin(t / 260 - k * 5.2 + 1.4); if (m < 0.25 || k > 0.8) continue; ctx.fillRect(fx + k * 21 * u, fy + (k * 5.2 + wave(k)) * u, 21 / n * u + 0.4, (10.4 - k * 10.4) * u); }
          // lamps on the steps
          lamps.forEach(([x, y, i], j) => flame(ctx, X(x), Y(y), 0.46 * u * (1 + blaze * 0.25), fade * leave * (reduced ? 1 : smooth(0, 500, now - start - 300 - i * 90)), t, j * 1.9));
          // golden dust in the air around it
          for (const p of dust) { const k = (p.p + t / 21000) % 1; ctx.globalAlpha = fade * leave * (0.55 + 0.45 * blaze) * sin(k * PI) * (0.6 + 0.4 * sin(t / 500 + p.w)); ctx.fillStyle = c.gold; ctx.beginPath(); ctx.arc(X(p.x + sin(t / 2700 + p.w) * 7), Y(14 + k * 92), p.z * u, 0, TAU); ctx.fill(); }
          adrift.forEach(([side, across, s, p], i) => {
            const x = beside(composer, W, side, across); if (x === null) return;
            const k = (p + t / (170000 + i * 15000)) % 1, y = mix(H - S * 0.62, 76, k);
            diya(ctx, x + sin(t / 6100 + i * 2) * 8, y + sin(t / 2300 + i) * 3, s, sin(t / 3100 + i * 1.4) * 0.09, 0.9 * fade * leave * smooth(0, 0.07, k) * (1 - smooth(0.9, 1, k)), t, i * 2.3);
          });
          if (blaze || show < 1400) { // the lights climb, then the golden pot shines
            for (const [i, [x, y, k]] of climb.entries()) { const a = smooth(0, 160, show - 120 - k * 760) * (q >= 0 ? 1 : 1 - smooth(1700, 2500, show)) * leave; if (a > 0) flame(ctx, X(x), Y(y), 0.3 * u, a, t, i); }
            const a = smooth(820, 1100, show) * (q >= 0 ? 1 : 1 - smooth(1700, 2500, show)) * leave, px = X(TX), py = Y(BASE + TOWER + 9);
            if (a > 0) { const r = (22 + 5 * sin(show / 160)) * u; ctx.globalAlpha = a; ctx.drawImage(goldGlow, px - r, py - r, r * 2, r * 2); ctx.fillStyle = dark ? '#fff3cf' : '#ffe09a'; for (let i = 0; i < 12; i++) { const v = (i + 0.5) / 12 * TAU, l = (i % 2 ? 7.5 : 11) * u * (0.9 + 0.1 * sin(show / 90 + i * 2)); shape(ctx, ctx.fillStyle, [[px + cos(v) * l, py + sin(v) * l], [px - sin(v) * 0.7 * u, py + cos(v) * 0.7 * u], [px + sin(v) * 0.7 * u, py - cos(v) * 0.7 * u]]); } }
          }
          freed = freed.filter((l) => now - l.t < 4600);
          for (const l of freed) { const s = now - l.t; if (s < 0) continue; const e = q >= 0 ? clamp(s / (SEND_OFF - 160)) : s / 4600, r = q >= 0 ? e ** 0.85 * H * 0.46 : e * H * 0.3; diya(ctx, l.x + sin(s / 520 + l.p) * 7 + sin(l.p * 3) * 42 * u * e, l.y - r * l.v, l.s * u * mix(0.7, 1.25, smooth(0, 0.35, e)), sin(s / 380 + l.p) * 0.12, smooth(0, 160, s) * (1 - smooth(0.72, 1, e)), t, l.p); }
          ctx.globalAlpha = 1;
        },
        finale(t) { sent = t; this.over = true; release(t, 13); return SEND_OFF; },
        click(x, y, t) { if (!inside(box, x, y)) return null; if (!reduced && t - lit > 2600) { lit = t; release(t, 3); } return {}; },
      };
    },
  };
})();
