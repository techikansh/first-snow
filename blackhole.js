// Black Hole: a small black hole low in the corner, with a slowly turning disc of light around it.
// The bent light is worked out, not drawn by hand: for every pixel we follow the ray back past the hole
// (Schwarzschild geodesics) and note where it meets the disc. That happens once; each frame only turns the disc.
(() => {
  'use strict';
  const { TAU, clamp, smooth, mix, seeded, some, size, margin, inside, beside, SEND_OFF } = globalThis.firstSnowKit;
  const { sin, cos, min, max, PI, hypot, atan2, exp, sqrt, floor } = Math;

  const R_IN = 3.7, R_OUT = 24, VIEW = 85.2 * PI / 180; // in units of the hole's mass; we look almost along the disc
  const EDGE = 3 * sqrt(3);                               // rays aimed closer than this never come out again
  const HALF_W = 25.5, HALF_H = 13.4;                       // what the picture covers
  const ROWS = 110, TURN = 512;                            // the disc's cloud texture: radius by angle
  const TILT = -0.2;

  // u = 1/r along a ray, for rays that pass at distance b. Same for every size, so it is kept.
  let bend = null;
  const B_STEPS = 1700, B_MAX = 29.5, A_STEPS = 760, A_MAX = PI * 2.9;
  function bending() {
    if (bend) return bend;
    bend = new Float32Array(B_STEPS * A_STEPS).fill(-1);
    const h = A_MAX / A_STEPS;
    for (let i = 0; i < B_STEPS; i++) {
      let u = 0, v = B_STEPS / (B_MAX * (i + 0.5)), a = 0;
      for (let k = 0; k < A_STEPS; k++) {
        bend[i * A_STEPS + k] = u;
        v += a * h / 2; u += v * h; a = 3 * u * u - u; v += a * h / 2;
        if (u < 0 || u > 0.5) break; // gone for good, one way or the other
      }
    }
    return bend;
  }

  let cloud = null;
  function clouds() { // streaky noise that joins up with itself all the way round
    if (cloud) return cloud;
    cloud = new Float32Array((ROWS + 1) * TURN);
    const r = seeded(77);
    for (const [na, nr, w] of [[4, 9, 0.24], [7, 26, 0.3], [15, 52, 0.27], [44, 90, 0.19]]) {
      const g = Array.from({ length: na * (nr + 2) }, r);
      for (let y = 0; y <= ROWS; y++) for (let x = 0; x < TURN; x++) {
        const X = x / TURN * na, Y = y / ROWS * nr, i = floor(X), j = floor(Y), f = smooth(0, 1, X - i), e = smooth(0, 1, Y - j), n = (i + 1) % na;
        cloud[y * TURN + x] += w * mix(mix(g[j * na + i], g[j * na + n], f), mix(g[(j + 1) * na + i], g[(j + 1) * na + n], f), e);
      }
    }
    for (let i = 0; i < cloud.length; i++) cloud[i] = 0.1 + 1.3 * smooth(0.28, 0.74, cloud[i]) ** 1.25;
    return cloud;
  }

  // Where each pixel's ray meets the disc, straight on or bent over the top. Rays that go right round pile up into one thin ring.
  function trace(px) {
    const B = bending(), w = Math.ceil(HALF_W * 2 * px), h = Math.ceil(HALF_H * 2 * px), ci = cos(VIEW), si = sin(VIEW);
    const at = [], from = [0], shade = [], row = [], turn = [], speed = [], gain = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const X = (x + 0.5) / px - HALF_W, Y = HALF_H - (y + 0.5) / px, b = hypot(X, Y), ca = X / b, sa = Y / b;
      const bi = b / B_MAX * B_STEPS - 0.5; let hits = 0;
      if (bi > 0 && bi < B_STEPS - 1) {
        const i = floor(bi), fb = bi - i; let phi = atan2(ci, -sa * si); if (phi < 0) phi += PI;
        for (let n = 0; n < 2; n++, phi += PI) {
          const k = phi / A_MAX * A_STEPS, j = floor(k), fk = k - j; if (j >= A_STEPS - 1) break;
          const p = i * A_STEPS + j, q = p + A_STEPS, c = [B[p], B[p + 1], B[q], B[q + 1]];
          if (min(c[0], c[1]) <= 0) { c[0] = c[2]; c[1] = c[3]; } else if (min(c[2], c[3]) <= 0) { c[2] = c[0]; c[3] = c[1]; } // next to a ray that is swallowed
          if (min(...c) <= 0) break;
          const r = 1 / mix(mix(c[0], c[1], fk), mix(c[2], c[3], fk), fb);
          if (r < R_IN || r > R_OUT) continue;
          const psi = atan2(cos(phi) * si - sin(phi) * sa * ci, sin(phi) * ca);
          const shift = sqrt(1 - 3 / r) / (1 + r ** -1.5 * X * si); // the side turning towards us is brighter
          const e = (r - R_IN) / (R_OUT - R_IN);
          row.push(e * ROWS); turn.push((psi / TAU + 1) * TURN); speed.push((R_IN / r) ** 1.5);
          gain.push((shift / sqrt(1 - 3 / r)) ** 2 * smooth(0, 0.05, e) * (1 - smooth(0.3, 1, e)) * (1.75 * exp(-e * 6.5) + 0.6 * exp(-e * 1.5))); hits++;
        }
      }
      const ring = exp(-(((b - EDGE - 0.1) / max(0.075, 0.55 / px)) ** 2));
      if (ring > 0.02) { // fed by the brightest, innermost part of the disc
        row.push(ROWS * 0.06); turn.push((atan2(Y, X) / TAU + 1) * TURN); speed.push(0.8); gain.push(ring * 1.7 * (1 - 0.42 * X / b)); hits++;
      }
      const hole = 1 - smooth(EDGE - 0.75 / px, EDGE + 0.75 / px, b);
      if (hits || hole > 0) { at.push(y * w + x); from.push(row.length); shade.push(hole); }
    }
    return { w, h, at: Uint32Array.from(at), from: Uint32Array.from(from), shade: Float32Array.from(shade), row: Float32Array.from(row), turn: Float32Array.from(turn), speed: Float32Array.from(speed), gain: Float32Array.from(gain) };
  }

  const RAMP = { // from dim to bright: brightness, r, g, b, opacity
    dark: [[0, 70, 16, 6, 0], [0.1, 118, 34, 12, 0.3], [0.28, 206, 84, 28, 0.74], [0.5, 250, 152, 70, 0.95], [0.72, 255, 212, 150, 1], [0.9, 255, 243, 222, 1], [1, 255, 252, 246, 1]],
    light: [[0, 250, 190, 120, 0], [0.12, 246, 178, 104, 0.4], [0.32, 236, 140, 62, 0.82], [0.58, 220, 102, 36, 0.96], [0.82, 204, 78, 24, 1], [1, 172, 54, 16, 1]],
  };
  function ramp(stops) {
    const out = new Uint8ClampedArray(1024);
    for (let i = 0; i < 256; i++) {
      const v = i / 255; let k = 0; while (k < stops.length - 2 && v > stops[k + 1][0]) k++;
      const a = stops[k], b = stops[k + 1], f = (v - a[0]) / (b[0] - a[0]);
      for (let j = 0; j < 4; j++) out[i * 4 + j] = mix(a[j + 1], b[j + 1], f) * (j === 3 ? 255 : 1);
    }
    return out;
  }
  let glow = {};
  function haze(rgb) {
    if (glow[rgb]) return glow[rgb];
    const c = glow[rgb] = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'), img = g.createImageData(128, 128), [R, G, B] = rgb.split(','), r = seeded(9);
    for (let i = 0; i < 16384; i++) { // a little noise, or such a faint glow shows rings
      const k = max(0, 1 - hypot(i % 128 - 63.5, floor(i / 128) - 63.5) / 64);
      img.data.set([R, G, B, 255 * k * k + (k > 0.02 ? (r() - 0.5) * 16 : 0)], i * 4);
    }
    g.putImageData(img, 0, 0);
    return c;
  }

  const place = (W, H, S) => { const m = S / 26.5; return { m, x: W - margin(W) * 0.7 - m * 25, y: H - S * 0.52 }; };
  globalThis.firstSnowLooks.blackhole = {
    snow: false, moon: false, solid: true, size,
    box(W, H, S) { const { m, x, y } = place(W, H, S); return { l: x - m * 23, r: x + m * 23, t: y - m * 11.5, b: y + m * 11 }; },
    create({ W, H, S, dark, reduced, start }) {
      const { m, x: cx, y: cy } = place(W, H, S), box = this.box(W, H, S), d = 2; // always drawn fine, or the thin ring turns jagged
      const T = trace(m * d), tex = clouds(), lut = ramp(dark ? RAMP.dark : RAMP.light), black = dark ? [4, 4, 7] : [22, 22, 32];
      const pic = document.createElement('canvas'); pic.width = T.w; pic.height = T.h;
      const pg = pic.getContext('2d'), img = pg.createImageData(T.w, T.h), px = img.data, boost = new Float32Array(ROWS + 1);
      const amber = dark ? '255,138,52' : '244,150,70', star = dark ? '#dfe8f7' : '#8595ab', tc = cos(TILT), ts = sin(TILT);
      const halo = [2, 4, 8, 16, 32].map((k) => { const c = document.createElement('canvas'); c.width = Math.ceil(T.w / k) + 8; c.height = Math.ceil(T.h / k) + 8; return { c, k, g: c.getContext('2d') }; });
      let drawn = -1e9, sent = -1, swallowed = [], flares = [];

      const LAP = 15000, CYCLE = 16000; // inner edge once round; the clouds are renewed before they wind up too tight
      function turnDisc(t, warm) {
        for (let i = 0; i <= ROWS; i++) {
          let b = 1 + warm * 0.18;
          for (const f of flares) { const q = (t - f.t) / 1100; if (q > 0 && q < 1) b += f.a * exp(-(((i / ROWS - q * 1.15) / 0.2) ** 2)) * (1 - q) * 1.9 + f.a * 0.75 * sin(q * PI) ** 2; }
          boost[i] = b;
        }
        const p = (t / CYCLE) % 1, q = (p + 0.5) % 1, wp = 1 - Math.abs(p * 2 - 1), a = p * CYCLE / LAP * TURN, b = q * CYCLE / LAP * TURN + 211, n = T.at.length;
        for (let i = 0; i < n; i++) {
          let light = 0, through = 1;
          for (let k = T.from[i]; k < T.from[i + 1]; k++) {
            const r = T.row[k], j = r | 0, f = r - j, s = T.speed[k], u = T.turn[k] + a * s, v = T.turn[k] + b * s, ui = u | 0, vi = v | 0, uf = u - ui, vf = v - vi, o = j * TURN, z = o + TURN;
            const u0 = ui & 511, u1 = (ui + 1) & 511, v0 = vi & 511, v1 = (vi + 1) & 511;
            const A = (tex[o + u0] * (1 - uf) + tex[o + u1] * uf) * (1 - f) + (tex[z + u0] * (1 - uf) + tex[z + u1] * uf) * f;
            const C = (tex[o + v0] * (1 - vf) + tex[o + v1] * vf) * (1 - f) + (tex[z + v0] * (1 - vf) + tex[z + v1] * vf) * f;
            const e = (A * wp + C * (1 - wp)) * T.gain[k] * boost[j];
            light += through * e; through *= 1 - 0.72 * min(1, e * 1.3);
          }
          const l = (255 * (1 - exp(-light * 0.92))) | 0, c = l * 4, la = lut[c + 3] / 255, h = T.shade[i], al = la + h * (1 - la), o = T.at[i] * 4;
          if (al <= 0) { px[o + 3] = 0; continue; }
          for (let j = 0; j < 3; j++) px[o + j] = (lut[c + j] * la + black[j] * h * (1 - la)) / al;
          px[o + 3] = al * 255;
        }
        pg.putImageData(img, 0, 0);
        let from = pic; for (const { c, k, g } of halo) { g.clearRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; if (from === pic) g.drawImage(pic, 4, 4, T.w / k, T.h / k); else g.drawImage(from.c, 4 - 4 * from.k / k, 4 - 4 * from.k / k, from.c.width * from.k / k, from.c.height * from.k / k); from = { c, k }; }
      }

      // Faint stars passing behind the hole: each shows twice, pushed outwards and smeared into arcs.
      const behind = some(64, 5, (r) => ({ x: r(), y: (r() * 2 - 1) * 21, z: 0.3 + r() ** 3 * 1.1, p: r() * 9, warm: r() < 0.25 })), RING = 7.6;
      function lensed(ctx, t, fade) {
        ctx.lineCap = 'round';
        for (const s of behind) {
          ctx.strokeStyle = s.warm ? (dark ? '#ffd9ae' : '#c99a6c') : star;
          const X = (((s.x + t / 420000) % 1) * 2 - 1) * 36, Y = s.y, b = max(0.4, hypot(X, Y)), a = atan2(Y, X), k = sqrt(b * b + 4 * RING * RING);
          const far = (b + k) / 2, near = (k - b) / 2, dim = (1 - smooth(14, 34, hypot(X * 0.8, Y * 1.25))) * (0.75 + 0.25 * sin(t / 900 + s.p));
          for (const [rr, aa, w] of [[far, a, 1], [near, a + PI, near / far]]) {
            if (rr < 5.6 || w < 0.12) continue;
            const arc = 0.6 * exp(-((b / 3.4) ** 2)) * w, X1 = cx + cos(aa) * rr * m, Y1 = cy + sin(aa) * rr * m; // only what passes right behind is smeared
            ctx.globalAlpha = fade * dim * min(1, 0.35 + s.z) * w * 0.9; ctx.beginPath(); if (arc * rr * m > 1.2) { ctx.lineWidth = 0.4 + s.z * 0.6; ctx.arc(cx, cy, rr * m, aa - arc, aa + arc); ctx.stroke(); } else { ctx.fillStyle = ctx.strokeStyle; ctx.arc(X1, Y1, 0.3 + s.z * 0.62, 0, TAU); ctx.fill(); }
          }
        }
      }
      // A small dark planet for scale, lit by the disc; it passes behind the hole and in front of it.
      let orbit = null;
      const where = (t) => { const a = 3.7 + t / 88000 * TAU, X = cos(a) * 21.5, Y = sin(a) * 6.4 - 1.5, k = 1 + 0.16 * sin(a); return { x: cx + (X * tc - Y * ts) * m, y: cy + (X * ts + Y * tc) * m, r: 1.02 * m * k, front: sin(a) > 0 }; };
      function planet(ctx, a) {
        const { x, y, r } = orbit, v = atan2(cy - y, cx - x), far = smooth(4, 7.5, hypot(cx - x, cy - y) / m); if (!orbit.front) a *= far;
        ctx.save(); ctx.translate(x, y); ctx.rotate(v); ctx.globalAlpha = a; ctx.fillStyle = dark ? '#0d0e14' : '#4a5160'; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill(); ctx.clip();
        const f = ctx.createRadialGradient(r * 1.5, 0, r * 0.3, r * 1.5, 0, r * 1.75); f.addColorStop(0, dark ? '#ffe3bd' : '#ffd9a8'); f.addColorStop(0.45, dark ? 'rgba(236,138,66,0.85)' : 'rgba(232,140,66,0.9)'); f.addColorStop(1, 'rgba(120,50,20,0)'); ctx.fillStyle = f; ctx.fillRect(-r, -r, r * 2, r * 2); ctx.restore();
      }
      // The way in: slowly at first, then fast, round the hole and flat into the disc.
      function fall(p, e) {
        const k = e ** 2.1, rho = p.r * (1 - k) + m * 3 * k, a = p.a - p.w * k ** 3.2, flat = mix(1, 0.34, smooth(0.6, 1, k)), X = cos(a) * rho, Y = sin(a) * rho * flat;
        const lean = smooth(0.5, 1, k), c = mix(1, tc, lean), s = mix(0, ts, lean);
        return [cx + X * c - Y * s, cy + X * s + Y * c, rho];
      }
      function trail(ctx, p, e, long, w, a) { // bright at the head, thin and faint at the tail
        let [x, y] = fall(p, e); ctx.lineCap = 'round';
        for (let i = 1; i <= 7; i++) { const b = e - long * i / 7; if (b < 0) break; const [X, Y] = fall(p, b), k = 1 - (i - 1) / 7; ctx.globalAlpha = a * k * k; ctx.lineWidth = max(0.4, w * k); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(X, Y); ctx.stroke(); x = X; y = Y; }
      }
      function throwIn(t, x, y, words, dust, spread) {
        const r = seeded((t | 0) + 3);
        const add = (X, Y, o) => swallowed.push({ t, x: X, y: Y, r: hypot(X - cx, Y - cy), a: atan2(Y - cy, X - cx), w: 2.2 + r() * 1.6, ...o });
        for (let row = 0; row < words; row++) { let X = x - spread; while (X < x + spread * (row === words - 1 ? 0.35 : 1)) { const l = 12 + r() * 34; add(X + l / 2, y + (row - (words - 1) / 2) * 15, { word: l, d: r() * 330, l: 900 + r() * 240, z: 2.6 }); X += l + 9; } }
        for (let i = 0; i < dust; i++) add(x + (r() * 2 - 1) * spread * 1.25, y + (r() * 2 - 1) * 44, { word: 0, d: r() * 560, l: 780 + r() * 340, z: 0.7 + r() * 1.2 });
      }
      const loose = some(24, 19, (r) => ({ side: r() < 0.62 ? 0 : 1, across: r(), y: r(), z: 0.5 + r() * 0.9, p: r() * 9 }));

      return {
        top: floor(H - S * 1.1), box, over: false,
        paint() { return true; }, // it is always turning, so all of it is drawn live
        live(ctx, now, dt, { fade, typed = 0, composer }) {
          const t = reduced ? 9000 : now, q = sent < 0 ? -1 : now - sent, last = q < 0 ? 1 : 1 - smooth(SEND_OFF - 380, SEND_OFF, q);
          const on = fade * last * (reduced ? 1 : smooth(0, 1100, now - start)), warm = min(1, typed / 80);
          for (const [i, s] of loose.entries()) { // stars beside the composer; after sending they are pulled along
            let x = beside(composer, W, s.side, s.across); if (x === null) continue;
            let y = 66 + s.y * (H * 0.7 - 66), a = 0.35 + 0.3 * sin(t / 1500 + s.p);
            if (q >= 0) { s.r ??= hypot(x - cx, y - cy); s.a ??= atan2(y - cy, x - cx); s.w = 2.6; const e = clamp((q - 60 - i * 13) / 1150); if (e >= 1) continue; ctx.strokeStyle = star; trail(ctx, s, e, 0.085, s.z * 1.1, 0.75 * on); continue; }
            ctx.globalAlpha = on * a; ctx.fillStyle = star; ctx.beginPath(); ctx.arc(x, y, s.z, 0, TAU); ctx.fill();
          }
          if (dark) { ctx.globalAlpha = on * 0.8; ctx.drawImage(haze('5,5,9'), cx - m * 38, cy - m * 22, m * 76, m * 44); } // a pocket of deep space
          lensed(ctx, t, on * (dark ? 0.85 : 0.9));
          orbit = where(t); if (!orbit.front) planet(ctx, on);
          let pulse = 0; for (const f of flares) { const k = (now - f.t) / 1100; if (k > 0 && k < 1) pulse += f.a * sin(k * PI) ** 1.5; }
          ctx.save(); ctx.translate(cx, cy); ctx.rotate(TILT);
          ctx.globalAlpha = clamp(on * ((dark ? 0.26 : 0.17) + 0.025 * sin(t / 2600) + pulse * 0.24)); ctx.drawImage(haze(amber), -m * 22, -m * 13.5, m * 44, m * 27);
          ctx.restore();
          if (now - drawn > 30 && !(reduced && drawn > 0)) { turnDisc(t, warm); drawn = now; }
          ctx.save(); ctx.translate(cx, cy); ctx.rotate(TILT); ctx.globalAlpha = on; ctx.drawImage(pic, -HALF_W * m, -HALF_H * m, T.w / d, T.h / d);
          if (dark) { ctx.globalCompositeOperation = 'lighter'; ctx.imageSmoothingQuality = 'high'; halo.slice(2).forEach(({ c, k }, i) => { ctx.globalAlpha = clamp(on * ([0.2, 0.2, 0.26][i] + pulse * 0.2)); ctx.drawImage(c, -HALF_W * m - 4 * k / d, -HALF_H * m - 4 * k / d, c.width * k / d, c.height * k / d); }); ctx.globalCompositeOperation = 'source-over'; }
          if (pulse > 0) { ctx.globalCompositeOperation = dark ? 'lighter' : 'source-over'; ctx.globalAlpha = clamp(on * pulse * 0.3); ctx.drawImage(haze(amber), -m * 30, -m * 3.4, m * 60, m * 6.8); }
          ctx.restore();
          if (orbit.front) planet(ctx, on);
          // what you sent
          swallowed = swallowed.filter((p) => now - p.t < p.d + p.l);
          for (const p of swallowed) {
            const s = now - p.t - p.d, e = clamp(s / p.l), a = smooth(0, 160, now - p.t) * (1 - smooth(0.93, 1, e)) * last, hot = smooth(0.45, 0.95, e);
            ctx.strokeStyle = dark ? `rgb(${mix(226, 255, hot)},${mix(234, 176, hot)},${mix(247, 98, hot)})` : `rgb(${mix(104, 214, hot)},${mix(116, 104, hot)},${mix(138, 40, hot)})`;
            const still = p.word / 2 * (1 - smooth(0.05, 0.4, e)); // a word lies flat before it is stretched out
            if (still > 1) { const [x, y] = fall(p, e); ctx.globalAlpha = a * 0.85; ctx.lineCap = 'round'; ctx.lineWidth = p.z; ctx.beginPath(); ctx.moveTo(x - still, y); ctx.lineTo(x + still, y); ctx.stroke(); }
            trail(ctx, p, e, p.word ? 0.12 : 0.09, p.z * mix(1, 0.6, e), a * 0.85);
          }
          flares = flares.filter((f) => now - f.t < 1100);
          ctx.globalAlpha = 1;
        },
        finale(t, from) {
          sent = t; this.over = true;
          throwIn(t, from ? from.x : W / 2, from ? from.y : H * 0.45, 2, 70, min(300, W * 0.24));
          flares.push({ t: t + 780, a: 1.15 });
          return SEND_OFF;
        },
        click(x, y, t) {
          if (!inside(box, x, y)) return null;
          if (!reduced && swallowed.length < 40) { throwIn(t, cx - m * 30, cy - m * 12, 0, 22, m * 7); flares.push({ t: t + 800, a: 0.8 }); }
          return {};
        },
      };
    },
  };
})();
