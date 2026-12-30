// Small landscapes for Temple and Lighthouse: a height map, lit from one side and seen from the front, in a few flat tones like a print.
(() => {
  'use strict';
  const { clamp, smooth, mix } = globalThis.firstSnowKit, { min, max, abs, floor, hypot } = Math;
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

  const hash = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  const noise = (x, y) => { const i = floor(x), j = floor(y), f = x - i, g = y - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g); return mix(mix(hash(i, j), hash(i + 1, j), a), mix(hash(i, j + 1), hash(i + 1, j + 1), a), b); };
  const ridged = (x, y) => { let s = 0, w = 1, a = 0.5; for (let o = 0; o < 5; o++) { const n = (1 - abs(noise(x, y) * 2 - 1)) ** 2; s += n * a * w; w = clamp(n * 1.6); a *= 0.42; [x, y] = [x * 1.62 - y * 1.18 + 7.3, x * 1.18 + y * 1.62 + 3.1]; } return s; };

  // height(x, depth) is in units; u is pixels per unit, d the screen's pixel ratio; the ground's origin sits at x, y on the page.
  function relief(g, { height, left, right, deep, tall, tones, u, x, y, d, fadeX = [1, 1], fadeY = [0, 1], light = 1, bare = 0.45, low = 0.9 }) {
    const dots = u * d, nx = Math.ceil((right - left) * dots), nz = 230, dz = deep / nz, th = Math.ceil(tall * dots), hs = new Float32Array(nx * nz), img = new ImageData(nx, th), c = tones.map(rgb);
    for (let z = 0; z < nz; z++) for (let i = 0; i < nx; i++) hs[z * nx + i] = height(left + i / dots, z * dz);
    for (let i = 0; i < nx; i++) {
      const at = left + i / dots, sides = smooth(left, left + fadeX[0], at) * (1 - smooth(right - fadeX[1], right, at)) * 255; let seen = 0, rest = 1;
      for (let z = 0; z < nz; z++) {
        const o = z * nx + i, h = hs[o]; if (h <= 0) continue;
        const up = (h + z * dz * 0.06) * dots, yy = min(th - 1, floor(up)); if (yy <= seen) continue;
        const l = hs[o - (i > 1 ? 2 : 0)], r = hs[o + (i < nx - 2 ? 2 : 0)], n = hs[o + (z < nz - 1 ? nx : 0)], f = hs[o - (z ? nx : 0)];
        const sx = (r - l) / 4 * dots, sz = (n - f) / (2 * dz), len = hypot(sx, sz, 1);
        const lit = clamp((sx * 0.74 * light + sz * 0.2 + 0.52) / len); // light: 1 from the left, -1 from the right
        const snow = smooth(1.35, 2.6, len) * (1 - smooth(60, 150, h) * bare); // steep walls are bare rock
        const v = clamp(lit * 4.6 - snow * 0.9 - (1 - smooth(20, 95, h)) * low, 0, 3.999), step = floor(v), q = step + smooth(0.3, 0.7, v - step), a = c[floor(q)], b = c[min(4, floor(q) + 1)], k = q - floor(q);
        for (let j = seen; j < yy; j++) { const p = ((th - 1 - j) * nx + i) * 4; for (let m = 0; m < 3; m++) img.data[p + m] = mix(a[m], b[m], k); img.data[p + 3] = sides * smooth(fadeY[0], fadeY[1], j / dots); }
        seen = yy; rest = clamp(up - yy);
      }
      if (seen > 1) img.data[((th - seen) * nx + i) * 4 + 3] *= rest; // soften the skyline
    }
    const t = document.createElement('canvas'); t.width = nx; t.height = th; t.getContext('2d').putImageData(img, 0, 0);
    g.drawImage(t, x + left * u, y - th / d, nx / d, th / d);
  }

  const puffs = {};
  function soft(color) { // a round glow in any colour, 'r,g,b'
    if (puffs[color]) return puffs[color];
    const c = puffs[color] = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'), f = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    for (let i = 0; i <= 6; i++) f.addColorStop(i / 6, `rgba(${color},${(1 - i / 6) ** 2})`);
    g.fillStyle = f; g.fillRect(0, 0, 64, 64);
    return c;
  }
  Object.assign(globalThis.firstSnowKit, { noise, ridged, relief, soft });
})();
