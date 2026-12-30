// Lighthouse: a white tower on a headland, a slow beam over a dark sea and a small ship far out.
(() => {
  'use strict';
  const { TAU, clamp, smooth, mix, some, size, shape, inside, beside, soft, noise, ridged, relief, SEND_OFF } = globalThis.firstSnowKit;
  const { sin, cos, min, max, PI, abs, floor, atan2, hypot } = Math;

  // The headland, in units: a flat top that breaks off into the sea on the right, and a few rocks beyond it.
  const land = (x, d) => {
    const w = x + (noise(x / 13, d / 13) - 0.5) * 13 + (noise(x / 5, d / 5) - 0.5) * 4, front = 7 + 6 * noise(x / 17, 3) + (x > 118 ? (x - 118) * 0.35 : 0);
    let h = 33 * (1 - smooth(118, 150, w)) * smooth(front - 8, front + 5 + 8 * noise(x / 9, 8), d) + 9 * (1 - smooth(20, 105, x)) * smooth(18, 60, d);
    for (const [rx, rd, rh, rr] of [[158, 16, 15, 15], [176, 22, 8, 10], [196, 13, 5.5, 8], [143, 8, 10, 11]]) { const k = 1 - hypot(w - rx, d - rd) / rr; if (k > 0) h = max(h, rh * k ** 0.7); }
    return h <= 0.2 ? 0 : h + (ridged(x / 21, d / 21) - 0.45) * min(9, h * 0.36) * (1 - 0.75 * smooth(26, 46, d) * (1 - smooth(110, 126, x)));
  };
  const TX = 96, FOOT = 37.5, TALL = 74, LAMP = FOOT + TALL + 9; // the tower

  globalThis.firstSnowLooks.lighthouse = {
    snow: false, size,
    box(W, H, S) { const u = S / 175; return { l: 0, r: 205 * u, t: H - S * 0.95, b: H - 4 }; },
    create({ W, H, S, dark, reduced, start }) {
      const u = S / 175, top = floor(H - S * 1.12), sea = H - S * 0.2, box = this.box(W, H, S), X = (x) => (x - 6) * u, Y = (y) => H - S * 0.125 - y * u;
      const c = dark
        ? { rock: ['#0d1727', '#1a2a42', '#2c425f', '#4b688c', '#86a2c2'], sea: ['#152741', '#0a1220'], line: '#7f9fc4', wall: ['#51658a', '#8ba1c0', '#c3d2e4'], band: ['#5c2a33', '#93434a', '#c0655f'], iron: '#1b2840', edge: '#8fa9ca', roof: ['#33466a', '#556f97'], pane: '#ffd694', beam: '255,226,164', foam: '#b9cde2', hull: '#6d83a5', glint: '#dbe7f6' }
        : { rock: ['#8ea5c0', '#a9bcd2', '#c3d2e2', '#dae4ee', '#f3f7fb'], sea: ['#c9d9e9', '#e6eef6'], line: '#8faccb', wall: ['#c3cfde', '#e3eaf2', '#ffffff'], band: ['#b4584f', '#d0746a', '#e59a8e'], iron: '#6d82a0', edge: '#93a9c3', roof: ['#8b9fba', '#a9bacf'], pane: '#f3a83b', beam: '255,196,84', foam: '#ffffff', hull: '#7f94b0', glint: '#ffffff' };
      const lx = X(TX), ly = Y(LAMP), glow = soft(c.beam), warmGlow = soft('255,176,92');
      const halfAt = (k) => 9.2 - 3.4 * max(0, k) ** 0.8;
      const windows = [[41.5, FOOT + 6.5, 3.4, 4.4], [51.5, FOOT + 6.5, 3.4, 4.4], [TX + 1.5, FOOT + 24, 2, 4.4], [TX + 1.5, FOOT + 50, 1.8, 4]];
      const stars = some(16, 27, (r) => ({ side: r() < 0.5 ? 0 : 1, a: r(), y: r(), z: 0.5 + r() * 0.8, p: r() * 9 }));
      const ripples = some(Math.round(W / 15), 33, (r) => ({ x: r(), d: r() ** 1.4, w: 7 + r() * 26, p: r() * TAU, v: 0.6 + r() * 0.8 }));
      const sparkle = some(110, 51, (r) => ({ x: r() * 2 - 1, d: r() ** 1.25, w: 3 + r() * 9, p: r() * TAU, v: 0.7 + r() * 1.2 }));
      const gulls = [[0.42, 0.16, 1, 0], [0.55, 0.22, 0.75, 2], [0.2, 0.05, 0.6, 4]];
      let edge = W * 0.72; // right side of the composer; the ship keeps clear of it, so it can still be seen when the composer moves down
      const shipAt = (t) => { const free = W - edge > 100, x = free ? mix(edge + 34, W - 34, 0.5 + 0.42 * sin(t / 240000 + 0.4)) : W * 0.7; return x > 320 * u ? [x, sea + 1.5 * u + sin(t / 1700) * 0.5] : null; };
      const TURN = 15000; let sent = -1, wink = -1e9, was = 0;

      // one arm of the light; along: how far it points sideways (-1..1), near: towards us (1) or away (-1)
      function arm(ctx, angle, reach, open, a) {
        if (a <= 0.003 || reach < 8) return;
        const f = ctx.createRadialGradient(lx, ly, 3 * u, lx, ly, reach);
        f.addColorStop(0, `rgba(${c.beam},1)`); f.addColorStop(0.12, `rgba(${c.beam},0.62)`); f.addColorStop(0.45, `rgba(${c.beam},0.24)`); f.addColorStop(1, `rgba(${c.beam},0)`);
        ctx.fillStyle = f;
        for (let i = 0; i < 10; i++) { const k = (1 - i / 10) ** 1.4; // narrow cones inside wider ones, so its edges stay soft
          ctx.globalAlpha = clamp(a * 0.17); const w = open * k, s = 1.6 * u * k, nx = -sin(angle), ny = cos(angle), ex = lx + cos(angle) * reach, ey = ly + sin(angle) * reach, e = Math.tan(w) * reach;
          ctx.beginPath(); ctx.moveTo(lx + nx * s, ly + ny * s); ctx.lineTo(ex + nx * e, ey + ny * e); ctx.lineTo(ex - nx * e, ey - ny * e); ctx.lineTo(lx - nx * s, ly - ny * s); ctx.fill();
        }
      }
      return {
        top, box, over: false,
        paint(g) {
          const d = min(devicePixelRatio || 1, 2);
          g.save(); g.translate(0, -top); g.lineJoin = 'round';
          const f = g.createLinearGradient(0, sea, 0, H); f.addColorStop(0, c.sea[0]); f.addColorStop(1, c.sea[1]); g.fillStyle = f; g.fillRect(0, sea, W, H - sea);
          const line = g.createLinearGradient(0, 0, W, 0); line.addColorStop(0, c.line); line.addColorStop(1, c.line + '55'); g.fillStyle = line; g.globalAlpha = 0.6; g.fillRect(0, sea, W, 1); g.globalAlpha = 1;
          relief(g, { height: land, left: 0, right: 208, deep: 74, tall: 62, tones: c.rock, u, x: X(0), y: Y(0), d, light: -1, low: 0.25, bare: 1 });

          const P = (x, y) => [X(x), Y(y)], quad = (x0, x1, y0, y1, col) => shape(g, col, [P(x0, y0), P(x0, y1), P(x1, y1), P(x1, y0)]);
          const round = (x, w) => { const q = g.createLinearGradient(X(x - w), 0, X(x + w), 0); return q; };
          // keeper's cottage
          quad(35, 63, FOOT - 4, FOOT + 12, c.wall[1]); quad(63, 70, FOOT - 4, FOOT + 12, c.wall[2]);
          quad(40, 43.4, FOOT + 18, FOOT + 27, c.wall[0]); quad(39.4, 44, FOOT + 26.4, FOOT + 28, c.edge);
          shape(g, c.roof[0], [P(32.5, FOOT + 11.4), P(38, FOOT + 22.5), P(66.5, FOOT + 22.5), P(63.6, FOOT + 11.4)]); shape(g, c.wall[2], [P(63, FOOT + 11.6), P(66.5, FOOT + 22), P(70, FOOT + 11.6)]); shape(g, c.roof[1], [P(65.8, FOOT + 22.9), P(67.2, FOOT + 22.9), P(71.4, FOOT + 11), P(69.8, FOOT + 11)]);
          g.strokeStyle = c.roof[1]; g.globalAlpha = 0.6; g.lineWidth = 0.6 * u; for (const k of [0.25, 0.5, 0.75]) { g.beginPath(); g.moveTo(...P(mix(32.5, 38, k), FOOT + 11.4 + 11 * k)); g.lineTo(...P(mix(63.6, 66.5, k), FOOT + 11.4 + 11 * k)); g.stroke(); } g.globalAlpha = 1;
          quad(45.6, 49, FOOT - 4, FOOT + 6.6, c.iron); for (const [x, y, w, h] of windows.slice(0, 2)) quad(x - 0.7, x + w + 0.7, y - 0.7, y + h + 0.7, c.wall[0]);
          // a low wall between the house and the tower
          quad(70, 88, FOOT - 3, FOOT + 3, c.wall[0]); quad(70, 88, FOOT + 2.4, FOOT + 3.4, c.edge);
          // tower, banded, with the moon on its right side
          const seg = (a, b, col, grow = 0) => { const wa = halfAt(a) + grow, wb = halfAt(b) + grow, q = round(TX, wa); q.addColorStop(0, col[0]); q.addColorStop(0.42, col[1]); q.addColorStop(0.78, col[2]); q.addColorStop(1, col[1]); g.fillStyle = q; g.beginPath(); g.moveTo(...P(TX - wa, FOOT + a * TALL)); g.lineTo(...P(TX - wb, FOOT + b * TALL)); g.lineTo(...P(TX + wb, FOOT + b * TALL)); g.lineTo(...P(TX + wa, FOOT + a * TALL)); g.quadraticCurveTo(X(TX), Y(FOOT + a * TALL - 1.6), ...P(TX - wa, FOOT + a * TALL)); g.fill(); };
          seg(-0.06, 0.05, c.wall, 1.6); seg(0.04, 1, c.wall); seg(0.2, 0.38, c.band); seg(0.6, 0.78, c.band);
          for (const [x, y, w, h] of windows.slice(2)) quad(x - 0.6, x + w + 0.6, y - 0.6, y + h + 0.6, c.iron);
          g.fillStyle = c.iron; g.beginPath(); g.moveTo(...P(TX - 2.4, FOOT - 1)); g.lineTo(...P(TX - 2.4, FOOT + 6)); g.quadraticCurveTo(X(TX), Y(FOOT + 9), ...P(TX + 2.4, FOOT + 6)); g.lineTo(...P(TX + 2.4, FOOT - 1)); g.fill();
          // gallery
          const deck = FOOT + TALL; shape(g, c.wall[0], [P(TX - 5.6, deck - 4), P(TX - 9.4, deck), P(TX + 9.4, deck), P(TX + 5.6, deck - 4)]); quad(TX - 10, TX + 10, deck, deck + 1.5, c.edge);
          g.strokeStyle = c.edge; g.lineWidth = 0.55 * u; for (let i = 0; i <= 10; i++) { const x = TX - 9.6 + i * 1.92; g.beginPath(); g.moveTo(...P(x, deck + 1)); g.lineTo(...P(x, deck + 6)); g.stroke(); } for (const y of [6, 3.8]) { g.beginPath(); g.moveTo(...P(TX - 9.8, deck + y)); g.lineTo(...P(TX + 9.8, deck + y)); g.stroke(); }
          // roof over the lamp
          const dome = deck + 15.4, q = round(TX, 7); q.addColorStop(0, c.band[0]); q.addColorStop(0.6, c.band[1]); q.addColorStop(0.85, c.band[2]); q.addColorStop(1, c.band[1]);
          g.fillStyle = q; g.beginPath(); g.moveTo(...P(TX - 7, dome)); g.quadraticCurveTo(X(TX - 5.6), Y(dome + 6), X(TX), Y(dome + 8)); g.quadraticCurveTo(X(TX + 5.6), Y(dome + 6), ...P(TX + 7, dome)); g.fill(); quad(TX - 7.4, TX + 7.4, dome - 0.8, dome + 0.8, c.edge);
          g.fillStyle = c.edge; g.beginPath(); g.arc(X(TX), Y(dome + 8.8), 1.3 * u, 0, TAU); g.fill(); g.fillRect(X(TX) - 0.35 * u, Y(dome + 15), 0.7 * u, 6 * u);
          g.restore();
          return true;
        },
        live(ctx, now, dt, { fade, composer, moon, calm, typed = 0 }) {
          const t = reduced ? 1700 : now, q = sent < 0 ? -1 : now - sent, leave = q < 0 ? 1 : 1 - smooth(SEND_OFF - 380, SEND_OFF, q), on = fade * leave, first = reduced ? 1 : smooth(300, 1500, now - start);
          if (dark) for (const s of stars) { const x = beside(composer, W, s.side, s.a); if (x === null) continue; ctx.globalAlpha = on * (0.3 + 0.25 * sin(t / 1400 + s.p)); ctx.fillStyle = c.glint; ctx.beginPath(); ctx.arc(x, 66 + s.y * (H * 0.62 - 66), s.z, 0, TAU); ctx.fill(); }
          // water
          for (const r of ripples) { const x = ((r.x + t * r.v / 900000) % 1) * W, y = sea + 3 * u + r.d * (H - sea - 5 * u), w = r.w * (0.35 + r.d) * u; if (x < 150 * u && y < Y(-4)) continue; ctx.globalAlpha = on * (0.12 + 0.3 * max(0, sin(t / 1500 * r.v + r.p))); ctx.fillStyle = c.line; ctx.fillRect(x - w / 2, y, w, 0.7 + r.d * 0.8); }
          const mx = moon ? moon.x : dark ? 0 : W * 0.8;
          if (mx) for (const s of sparkle) { const a = max(0, sin(t / 620 * s.v + s.p)) ** 2, y = sea + 2 * u + s.d * (H - sea - 4 * u), w = s.w * (0.4 + s.d) * u; ctx.globalAlpha = on * a * (dark ? 0.75 : 0.95) * (1 - abs(s.x) * 0.6); ctx.fillStyle = c.glint; ctx.fillRect(mx + s.x * (7 + 34 * s.d) * u - w / 2, y, w, 0.8 + s.d * 0.9); }
          // surf along the rocks
          for (let i = 0; i < 9; i++) { const x = 6 + i * 23.5, k = (t / 5200 + i * 0.37) % 1, w = (10 + (i * 7) % 9) * (0.8 + k * 0.5); ctx.globalAlpha = on * 0.5 * sin(k * PI); ctx.strokeStyle = c.foam; ctx.lineWidth = 1.1 * u; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(X(x - w), Y(-1.6 - k * 4 + sin(i) * 1.2)); ctx.quadraticCurveTo(X(x), Y(-3.4 - k * 5), X(x + w), Y(-1.8 - k * 4)); ctx.stroke(); }

          // the ship
          if (composer && q < 0) edge = composer.r;
          const ship = shipAt(t), z = u * 0.9; let seen = 0;
          const target = ship && atan2(ship[1] - 7 * z - ly, ship[0] - lx);
          // the light goes round once in 15 seconds
          const turn = t / TURN * TAU + 0.5, side = cos(turn), near = sin(turn), calmDown = q >= 0 ? 1 - smooth(0, 220, q) : now - wink < 2300 ? smooth(1900, 2300, now - wink) : 1;
          for (const m of [1, -1]) { const s = side * m, n = near * m; arm(ctx, (s > 0 ? 0 : PI) + n * 0.035 * (s > 0 ? 1 : -1) - (s > 0 ? 0.02 : -0.02), W * 0.86 * abs(s) ** 0.8, 0.028 + 0.05 * max(0, n), on * first * calmDown * (dark ? 0.5 : 0.62) * smooth(0.02, 0.4, abs(s)) * (0.62 + 0.38 * max(0, n))); }
          let facing = (smooth(0.86, 1, abs(near))) * calmDown;
          // after you send: it finds your message, swings down and points at the ship; the ship answers
          const s = q >= 0 ? q : now - wink;
          if (s < (q >= 0 ? SEND_OFF : 2300) && ship) {
            const swing = smooth(180, 880, s), from = -0.98, a = mix(from, target, swing), e = smooth(60, 260, s) * (1 - smooth(1450, 1800, s)), far = hypot(ship[0] - lx, ship[1] - ly);
            arm(ctx, a, mix(H * 0.95, far * 1.25, swing), mix(0.085, 0.03, swing), on * e * (dark ? 0.85 : 0.95)); facing = max(facing, e);
            seen = smooth(760, 900, s) * (1 - smooth(1500, 1800, s));
          } else if (ship && side !== 0) { const hit = max(abs(side) > 0.9 ? 1 - abs(near) / 0.42 : 0, 0); seen = hit * 0.45 * calmDown * first; }
          if (ship) {
            const [sx, sy] = ship; ctx.save(); ctx.translate(sx, sy); ctx.rotate(sin(t / 2100) * 0.02); ctx.scale(z, z);
            if (seen) { ctx.globalAlpha = on * seen * 0.5; ctx.drawImage(glow, -34, -28, 68, 44); }
            ctx.globalAlpha = on * (0.72 + 0.28 * seen); ctx.fillStyle = seen > 0.3 && dark ? '#a9bcd6' : c.hull;
            ctx.beginPath(); ctx.moveTo(-17, -4.4); ctx.lineTo(-15, 0.6); ctx.lineTo(13, 0.6); ctx.lineTo(18, -5.6); ctx.lineTo(11, -4.4); ctx.closePath(); ctx.fill();
            ctx.fillRect(-12, -9.4, 9, 5.2); ctx.fillRect(-10, -12, 5.4, 3); ctx.fillRect(-7.4, -16, 0.7, 5); ctx.fillRect(6.6, -13, 0.6, 9); ctx.fillStyle = c.band[1]; ctx.fillRect(-4.4 - 7.4, -13.8, 2.4, 3.4);
            ctx.fillStyle = c.pane; for (const x of [-11, -8.6, -6.2]) ctx.fillRect(x, -7.8, 1.3, 1.3); ctx.globalAlpha *= 0.4; ctx.fillRect(-10, 3 + sin(t / 500), 5, 0.8);
            ctx.globalAlpha = on * 0.9; ctx.drawImage(warmGlow, -7.05 - 6, -16 - 6, 12, 12);
            const blink = [900, 1130, 1360].reduce((v, b) => max(v, smooth(b, b + 45, s) * (1 - smooth(b + 90, b + 210, s))), 0); // three short flashes
            if (blink && s < 2300) { ctx.globalAlpha = on * blink; ctx.drawImage(glow, -7 - 34, -16 - 34, 68, 68); ctx.fillStyle = '#fff6dd'; if (!dark) ctx.fillStyle = '#ffb43c'; ctx.beginPath(); ctx.arc(-7, -16, 2.4, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.ellipse(-7, -16, 24, 0.6, 0, 0, TAU); ctx.fill(); }
            ctx.restore();
          }

          // windows, lamp
          windows.forEach(([x, y, w, h], i) => { const a = on * first * (0.9 + 0.1 * sin(t / (700 + i * 90) + i * 2)); ctx.globalAlpha = a * (dark ? 0.55 : 0.35); ctx.drawImage(warmGlow, X(x + w / 2) - 9 * u, Y(y + h / 2) - 9 * u, 18 * u, 18 * u); ctx.globalAlpha = a; ctx.fillStyle = c.pane; ctx.fillRect(X(x), Y(y + h), w * u, h * u); if (i < 2) { ctx.fillStyle = c.wall[0]; ctx.globalAlpha = on * 0.9; ctx.fillRect(X(x + w / 2) - 0.25 * u, Y(y + h), 0.5 * u, h * u); ctx.fillRect(X(x), Y(y + h / 2), w * u, 0.5 * u); } });
          const deck = FOOT + TALL, gx = X(TX - 5.4), gw = 10.8 * u, gy = Y(deck + 14.8), gh = 9 * u;
          ctx.globalAlpha = on * first * (0.62 + 0.3 * facing); ctx.fillStyle = dark ? '#ffcf86' : '#ffc564'; ctx.fillRect(gx, gy, gw, gh);
          ctx.globalAlpha = on * first; ctx.fillStyle = '#fff7df'; ctx.beginPath(); ctx.ellipse(lx, gy + gh / 2, (2 + facing) * u, 3.4 * u, 0, 0, TAU); ctx.fill();
          ctx.globalAlpha = on; ctx.fillStyle = c.iron; for (let i = 0; i <= 4; i++) ctx.fillRect(gx + (gw - 0.6 * u) * i / 4, gy, 0.6 * u, gh);
          const r = (24 + 30 * facing) * u; ctx.globalAlpha = on * first * ((dark ? 0.5 : 0.45) + 0.45 * facing); ctx.drawImage(glow, lx - r, ly - r, r * 2, r * 2);
          // smoke from the chimney
          for (let i = 0; i < 9; i++) { const k = (t / 9000 + i / 9) % 1, w = (2 + k * 8) * u; ctx.globalAlpha = on * (dark ? 0.13 : 0.2) * (1 - k) * min(1, k * 7); ctx.drawImage(soft(dark ? '190,208,232' : '140,160,186'), X(41.7) + (k * 15 + sin(k * 6 + t / 3000) * 2) * u - w, Y(FOOT + 28 + k * 34) - w, w * 2, w * 2); }
          // gulls
          for (const [gX, gY, s, p] of gulls) { const x = X(150) + sin(t / 9000 + p) * 60 * u + gX * 90 * u, y = Y(96 + gY * 90) + cos(t / 6300 + p) * 13 * u, f = sin(t / 260 + p) * smooth(-0.2, 0.5, sin(t / 2400 + p * 2)) * 0.8 + 0.35, v = cos(t / 9000 + p) > 0 ? 1 : -1; ctx.save(); ctx.translate(x, y); ctx.scale(v * s * u * 0.8, s * u * 0.8); ctx.globalAlpha = on * 0.8; ctx.strokeStyle = dark ? c.foam : '#6f87a5'; ctx.lineWidth = 1.1; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-8, -3 * f - 0.6); ctx.quadraticCurveTo(-4, -5.4 * f, 0, 0); ctx.quadraticCurveTo(4, -5.4 * f, 8, -3 * f - 0.6); ctx.stroke(); ctx.restore(); }
          ctx.globalAlpha = 1;
        },
        finale(t) { sent = t; this.over = true; return SEND_OFF; },
        click(x, y, t) { if (!inside(box, x, y)) return null; if (!reduced && t - wink > 2300) wink = t; return {}; },
      };
    },
  };
})();
