// Look "Ink": one sweep of the brush leaves a mountain, a swordsman steps onto it, and a dragon
// comes to life when its eye is dotted. Everything is painted here in code; there are no image files.
//
// The plum branch is a real tradition, the "nine nines" chart: from the winter solstice on, one petal
// is coloured in each day. After 9 blossoms of 9 petals, winter is over.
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
  function makeNoise(rand) { // smooth value noise, 0..1
    const v = new Float32Array(4096);
    for (let i = 0; i < 4096; i++) v[i] = rand();
    return (x, y) => {
      const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
      const u = fx * fx * (3 - 2 * fx), w = fy * fy * (3 - 2 * fy);
      const a = (xi & 63) + ((yi & 63) << 6), b = ((xi + 1) & 63) + ((yi & 63) << 6);
      const c = (xi & 63) + (((yi + 1) & 63) << 6), d = ((xi + 1) & 63) + (((yi + 1) & 63) << 6);
      return (v[a] * (1 - u) + v[b] * u) * (1 - w) + (v[c] * (1 - u) + v[d] * u) * w;
    };
  }
  const layer = (w, h, res) => {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(w * res)); c.height = Math.max(1, Math.ceil(h * res));
    const g = c.getContext('2d');
    g.scale(res, res);
    return [c, g];
  };
  // a smooth curve through points, as a list of samples
  function curve(p, per = 10) {
    const out = [];
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)];
      for (let j = 0; j < per; j++) {
        const t = j / per, t2 = t * t, t3 = t2 * t;
        out.push([0, 1].map((n) => 0.5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t2 + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t3)));
      }
    }
    out.push(p[p.length - 1]);
    return out;
  }
  // one pressed-and-lifted brush mark: width(t) is the pressure along the way
  function stroke(g, points, width, per) {
    const s = curve(points, per), n = s.length - 1, left = [], right = [];
    for (let i = 0; i <= n; i++) {
      const a = s[Math.max(0, i - 1)], b = s[Math.min(n, i + 1)];
      const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, w = width(i / n) / 2;
      left.push([s[i][0] - (dy / l) * w, s[i][1] + (dx / l) * w]);
      right.push([s[i][0] + (dy / l) * w, s[i][1] - (dx / l) * w]);
    }
    g.beginPath();
    left.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    for (let i = n; i >= 0; i--) g.lineTo(right[i][0], right[i][1]);
    g.closePath();
    g.fill();
  }
  const taper = (w, end = 0.05) => (t) => w * mix(1, end, t);
  const belly = (w) => (t) => w * (0.12 + 0.88 * Math.sin(Math.PI * clamp(t * 0.9 + 0.08)) ** 0.8);

  // ---------- the mountain: a palm full of ink, pulled down once ----------
  const MW = 372, MH = 206, SUMMIT = 0.47; // in units of the scene; the summit sits at x = SUMMIT * MW
  function paintMountain(k, res, ink, seed) {
    const rand = seeded(seed), noise = makeNoise(rand);
    const w = Math.ceil(MW * k * res), h = Math.ceil(MH * k * res);
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d'), img = g.createImageData(w, h), px = img.data;
    const u = 1 / (k * res); // one pixel in scene units
    const j = (a) => (rand() - 0.5) * a, C = SUMMIT * MW;
    // The massif, then two nearer spurs. Each crest: [centre, height, half width, how sheer].
    const crests = [
      [[C, 199, 34, 0.62], [C - 38 + j(10), 142 + j(22), 24, 0.6], [C + 42 + j(10), 150 + j(22), 25, 0.6], [C - 76 + j(14), 96 + j(26), 32, 0.5],
        [C + 84 + j(14), 104 + j(28), 32, 0.5], [C - 122 + j(12), 54 + j(18), 36, 0.35], [C + 134 + j(12), 62 + j(18), 38, 0.35]],
      [[C - 62 + j(26), 66 + j(14), 34, 0.45], [C - 100 + j(20), 42 + j(12), 34, 0.3]],
      [[C + 66 + j(26), 74 + j(16), 36, 0.45], [C + 108 + j(20), 46 + j(12), 34, 0.3]],
    ];
    const skyline = (list, x, first) => {
      let top = 0;
      for (const [c0, ch, cw, sheer] of list) {
        const a = Math.abs(x - c0) / cw;
        top = Math.max(top, ch * (sheer * Math.exp(-(a ** 3.2) * 0.55) + (1 - sheer) * Math.exp(-a * 0.62)));
      }
      if (first) top = Math.min(top, 186 + (noise(x * 0.16, 31) - 0.5) * 5); // the summit is broken off flat
      const rough = first ? smooth(14, 26, Math.abs(x - C)) : 1; // a ledge to stand on
      return MH - top - ((noise(x * 0.085, 3 + list.length) - 0.5) * 15 + (noise(x * 0.31, 9) - 0.5) * 8) * rough * clamp(top / 50);
    };
    const mask = new Uint8ClampedArray(w * h); // where it hides the hills behind it
    for (let ix = 0; ix < w; ix++) {
      const x = ix * u, tops = crests.map((l, i) => skyline(l, x, !i)), edge = smooth(0, 46, x) * smooth(0, 46, MW - x);
      for (let iy = 0; iy < h; iy++) {
        const y = iy * u;
        let alpha = 0, solid = 0;
        for (let i = 0; i < 3; i++) {
          const d = y - tops[i];
          if (d < -1) continue;
          const fall = clamp((y - 20) / (MH - 20)), run = d / 150;
          // The bristles start together under the palm and spread a little on the way down.
          const q = (x - C) / (0.62 + 0.62 * fall) + (noise(x * 0.02, y * 0.016 + i * 9) - 0.5) * 9;
          const band = noise(q * 0.085 + i * 13, y * 0.006 + 2);                      // where the palm pressed
          const hair = noise(q * 0.62 + i * 17, y * 0.011 + i * 5), fine = noise(q * 1.9 + i * 29, y * 0.028);
          const dry = 0.1 + 0.62 * smooth(0, 0.95, run) + (0.5 - band) * 0.95;         // where the ink runs out
          let a = smooth(dry - 0.09, dry + 0.13, hair * 0.68 + fine * 0.32) * (0.7 + 0.3 * fine);
          a *= 0.98 - 0.35 * smooth(0.1, 0.9, run);
          a = Math.max(a, 0.96 * Math.exp(-Math.max(0, d - 1.5) / 4.5) * (0.7 + 0.3 * fine)); // the wet crest
          a = Math.max(a, 0.26 * Math.exp(-d / 60) * (0.6 + 0.8 * band));                 // and a wash below it
          const foot = 1 - smooth(0.6 + 0.24 * noise(x * 0.016 + i * 3, 21 + y * 0.01), 0.99, fall); // its feet in mist
          a *= smooth(-1, 0.7, d) * foot * (i ? 0.9 : 1);
          const cover = smooth(-1, 1, d) * (i ? foot * 0.97 : 1); // a near spur covers what is behind it
          // with a little mist caught in between
          const haze = i ? 1 - 0.72 * Math.exp(-Math.max(0, -d) / 13) : 1;
          alpha = Math.max(a, alpha * (1 - cover) * haze);
          solid = Math.max(solid, smooth(-1, 1, d) * smooth(-0.05, 0.3, foot));
        }
        for (let i = 1; i < 3; i++) { const d = tops[i] - y; if (d > 0 && d < 40) alpha *= 1 - 0.7 * Math.exp(-d / 12); }
        const grain = 0.86 + 0.26 * noise(x * 1.9, y * 1.9), at = (iy * w + ix) * 4;
        mask[iy * w + ix] = 255 * solid * edge;
        px[at] = ink[0]; px[at + 1] = ink[1]; px[at + 2] = ink[2];
        px[at + 3] = 255 * clamp(alpha * grain) * edge;
      }
    }
    const behind = document.createElement('canvas');
    behind.width = w; behind.height = h;
    const cover = new ImageData(w, h);
    for (let i = 0; i < mask.length; i++) cover.data[i * 4 + 3] = mask[i];
    behind.getContext('2d').putImageData(cover, 0, 0);
    g.putImageData(img, 0, 0);
    // a few wind-bent pines, in short dabs
    g.scale(k * res, k * res);
    g.fillStyle = `rgb(${ink})`;
    for (const [x, lean] of [[C - 46, -1], [C + 52, 1], [C - 88, -1], [C + 96, 1], [C + 103, 1]]) {
      const y = skyline(crests[0], x, true) + 2, s = 0.6 + rand() * 0.32;
      g.globalAlpha = 0.85;
      stroke(g, [[x, y + 5], [x + lean * 1.5 * s, y - 6 * s], [x + lean * 5 * s, y - 15 * s]], taper(1.7 * s, 0.4), 6);
      for (let b = 0; b < 5; b++) {
        const bx = x + lean * (1 + b * 1.1) * s, by = y - (4 + b * 3.1) * s, r = (8.5 - b * 1.2) * s;
        for (let m = 0; m < 9; m++) {
          g.globalAlpha = 0.45 + rand() * 0.5;
          const mx = bx + (rand() - 0.42 + 0.12 * lean) * r * 1.7, my = by + (rand() - 0.5) * 2 * s;
          g.beginPath(); g.ellipse(mx, my, (1.7 + rand() * 1.6) * s, (0.55 + rand() * 0.35) * s, -0.12 * lean, 0, TAU); g.fill();
        }
      }
    }
    return { picture: c, behind };
  }

  // Far hills: two breaths of pale wash along the bottom.
  function paintHills(W, S, k, ink, seed) {
    const res = 0.5, w = Math.ceil(W * res), h = Math.ceil(S * 0.5 * res), rand = seeded(seed + 5), noise = makeNoise(rand);
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d'), img = g.createImageData(w, h);
    for (let ix = 0; ix < w; ix++) {
      const x = ix / res / k;
      const far = 0.62 * noise(x * 0.0085, 2) + 0.2 * noise(x * 0.03, 5) + 0.05 * noise(x * 0.12, 8);
      const near = 0.36 * noise(x * 0.011 + 40, 3) + 0.14 * noise(x * 0.04, 15) + 0.03 * noise(x * 0.15, 28);
      for (let iy = 0; iy < h; iy++) {
        const y = 1 - iy / h;
        let a = 0;
        for (const [top, tone] of [[far, 0.2], [near, 0.27]]) {
          const d = top - y;
          if (d > -0.012) a = Math.max(a, tone * smooth(-0.012, 0.012, d) * Math.exp(-d * 4.2) * (0.85 + 0.3 * noise(x * 0.05, y * 6)));
        }
        const at = (iy * w + ix) * 4;
        img.data[at] = ink[0]; img.data[at + 1] = ink[1]; img.data[at + 2] = ink[2];
        img.data[at + 3] = 255 * a * smooth(0, 0.16, y);
      }
    }
    g.putImageData(img, 0, 0);
    return c;
  }

  // ---------- plum branch, one petal a day ----------
  const BRANCH = [
    [[[-6, 206], [30, 186], [62, 176], [92, 150], [128, 138], [160, 112], [196, 104]], 8.5],
    [[[62, 176], [84, 180], [112, 172], [136, 178], [158, 170]], 4.2],
    [[[92, 150], [96, 122], [112, 100], [112, 78]], 4.4],
    [[[128, 138], [150, 142], [176, 136], [204, 142]], 3.2],
    [[[30, 186], [38, 160], [32, 140], [44, 118]], 3.6],
    [[[160, 112], [164, 94], [178, 82]], 2.4],
  ];
  const BLOSSOMS = [[44, 118, 1], [112, 77, 1.12], [178, 81, 0.95], [100, 122, 0.9], [198, 104, 1.05], [131, 137, 1.1], [205, 142, 0.9], [159, 169, 1], [72, 176, 0.95]];
  const petalsDue = (now) => { // days since the winter solstice (22 December), 0 to 81
    const start = new Date(now.getFullYear() - (now.getMonth() < 8 ? 1 : 0), 11, 22);
    return clamp(Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()) - start) / 864e5) + 1, 0, 81);
  };
  function paintBranch(k, res, ink, red, petals, dark) {
    const [c, g] = layer(236 * k, 224 * k, res), rand = seeded(81);
    g.scale(k, k);
    g.fillStyle = `rgb(${ink})`;
    for (const [pts, w] of BRANCH) {
      g.globalAlpha = dark ? 0.7 : 0.88;
      stroke(g, pts, (t) => w * (1 - 0.8 * t) * (0.82 + 0.36 * Math.abs(Math.sin(t * 9 + w))), 12);
      // flying white: the brush skips over the paper
      g.globalCompositeOperation = 'destination-out';
      const s = curve(pts, 12);
      for (let i = 2; i < s.length - 6; i += 2) {
        if (rand() < 0.45) continue;
        const t = i / s.length, off = (rand() - 0.5) * w * (1 - 0.8 * t) * 0.7, b = s[Math.min(s.length - 1, i + 4)];
        g.globalAlpha = 0.3 + rand() * 0.5; g.lineWidth = 0.35 + rand() * 0.5;
        g.beginPath(); g.moveTo(s[i][0], s[i][1] + off); g.lineTo(b[0], b[1] + off); g.stroke();
      }
      g.globalCompositeOperation = 'source-over';
      g.globalAlpha = 0.85;
      for (let i = 9; i < s.length - 4; i += 11) { // knots and spurs
        const a = -1.1 + rand() * 0.7, l = 4 + rand() * 6, side = rand() < 0.3 ? -1 : 1;
        stroke(g, [s[i], [s[i][0] + Math.cos(a) * l * 0.5, s[i][1] + Math.sin(a) * l * 0.6 * side], [s[i][0] + Math.cos(a) * l, s[i][1] + Math.sin(a) * l * side]], taper(1.5, 0.3), 4);
      }
    }
    let left = petals;
    BLOSSOMS.forEach(([x, y, s], b) => {
      g.save(); g.translate(x, y); g.scale(s, s); g.rotate(b * 0.7);
      g.globalCompositeOperation = 'destination-out'; g.globalAlpha = 1;
      g.beginPath(); g.arc(0, 0, 10.5, 0, TAU); g.fill();
      g.globalCompositeOperation = 'source-over';
      for (let p = 0; p < 9; p++) {
        const on = left-- > 0;
        g.save(); g.rotate((p / 9) * TAU);
        const petal = () => { g.beginPath(); g.moveTo(0, -2.6); g.bezierCurveTo(4.6, -5, 4.4, -11.8, 0.3, -11.4); g.bezierCurveTo(-4.4, -12, -4.4, -5, 0, -2.6); };
        if (on) {
          const wash = g.createRadialGradient(0, -3, 0.5, 0, -7, 6.5);
          wash.addColorStop(0, `rgba(${red},1)`); wash.addColorStop(0.55, `rgba(${red},0.72)`); wash.addColorStop(1, `rgba(${red},0.95)`);
          g.fillStyle = wash; petal(); g.fill();
        }
        g.strokeStyle = on ? `rgba(${red},0.9)` : `rgba(${ink},0.62)`;
        g.lineWidth = on ? 0.4 : 0.55;
        petal(); g.stroke();
        g.restore();
      }
      const lit = left >= -8 && petals > b * 9;
      g.strokeStyle = g.fillStyle = lit ? (dark ? '#ffe2a6' : '#5b1a12') : `rgba(${ink},0.75)`;
      g.lineWidth = 0.45;
      for (let p = 0; p < 9; p += lit ? 1 : 3) {
        const a = ((p + 0.5) / 9) * TAU, r = lit ? 3.4 + (p % 3) * 0.7 : 2;
        g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * r, Math.sin(a) * r); g.stroke();
        g.beginPath(); g.arc(Math.cos(a) * r, Math.sin(a) * r, 0.62, 0, TAU); g.fill();
      }
      g.restore();
    });
    g.fillStyle = `rgba(${red},0.85)`; // buds
    for (const [x, y] of [[52, 128], [118, 92], [170, 90], [148, 140], [120, 172], [186, 107]]) {
      g.beginPath(); g.arc(x, y - 2, 2.1, 0, TAU); g.fill();
    }
    return c;
  }

  // ---------- the dragon ----------
  // Its skin is painted once, stretched out flat, then laid along a moving spine in thin slices.
  const SPINE = [[118, 74], [134, 70], [152, 50], [180, 30], [212, 34], [232, 60], [222, 94], [192, 116], [170, 142], [184, 172], [220, 180], [252, 162], [278, 134], [304, 118], [326, 92], [330, 66]];
  const SKIN_H = 58; // room for fins above and below the body
  const girth = (t) => 23 * (0.66 + 0.34 * smooth(0, 0.22, t)) * (1 - 0.94 * smooth(0.42, 1, t) ** 1.15);
  function paintSkin(len, res, ink) {
    const [c, g] = layer(len, SKIN_H, res), mid = SKIN_H / 2, rand = seeded(7);
    const rgba = (a) => `rgba(${ink},${a})`;
    const step = 1;
    // fins first, so the back covers their roots
    for (let x = 4; x < len - 6; x += 5.2) {
      const t = x / len, r = girth(t) / 2, h = (4.5 + 5.5 * Math.sin(Math.PI * clamp(t * 1.15)) ** 0.7) * (0.8 + rand() * 0.4);
      g.fillStyle = rgba(0.9);
      g.beginPath(); g.moveTo(x - 2.6, mid - r + 1.5);
      g.quadraticCurveTo(x + 0.5, mid - r - h * 0.5, x + 6.4, mid - r - h);
      g.quadraticCurveTo(x + 3.6, mid - r - h * 0.35, x + 3.6, mid - r + 1.5);
      g.fill();
    }
    for (let x = 0; x < len; x += step) { // back dark, belly pale
      const r = girth(x / len) / 2, grad = g.createLinearGradient(0, mid - r, 0, mid + r);
      grad.addColorStop(0, rgba(0.98)); grad.addColorStop(0.45, rgba(0.86)); grad.addColorStop(0.68, rgba(0.42)); grad.addColorStop(0.8, rgba(0.2)); grad.addColorStop(1, rgba(0.3));
      g.fillStyle = grad; g.fillRect(x, mid - r, step + 0.05, 2 * r);
    }
    // scales, cut out of the ink
    g.globalCompositeOperation = 'destination-out';
    g.strokeStyle = '#000';
    for (let row = 0; row < 5; row++) for (let x = (row % 2) * 2.3; x < len * 0.93; x += 4.6) {
      const t = x / len, r = girth(t) / 2, s = clamp(r / 11), y = mid - r * 0.8 + row * r * 0.29;
      g.globalAlpha = (0.72 - row * 0.05) * s; g.lineWidth = 0.75 * s + 0.1;
      g.beginPath(); g.arc(x, y, 2.75 * s + 0.2, -1.25, 1.25); g.stroke();
    }
    g.globalCompositeOperation = 'source-over';
    for (let x = 3; x < len * 0.95; x += 3.6) { // belly plates
      const r = girth(x / len) / 2;
      g.strokeStyle = rgba(0.7); g.lineWidth = 0.65;
      g.beginPath(); g.moveTo(x - 1.4, mid + r * 0.5); g.quadraticCurveTo(x + 1.4, mid + r * 0.78, x, mid + r); g.stroke();
    }
    for (const side of [-1, 1]) { // a living outline, pressed and lifted
      g.fillStyle = rgba(0.95);
      for (let x = 0; x < len; x += 1) {
        const r = girth(x / len) / 2, w = 0.55 + 0.5 * Math.abs(Math.sin(x * 0.045 + side));
        g.fillRect(x, mid + side * r - w / 2, 1.05, w);
      }
      if (side > 0) { // line where the back meets the belly
        for (let x = 0; x < len * 0.96; x += 1) g.fillRect(x, mid + (girth(x / len) / 2) * 0.46, 1.05, 0.5);
      }
    }
    // tail tuft
    for (let i = 0; i < 7; i++) stroke(g, [[len - 22 + i, mid], [len - 12, mid + (i - 3) * 1.6], [len - 1 - Math.abs(i - 3), mid + (i - 3) * 3.6]], taper(2.2, 0.1), 6);
    return c;
  }

  // Head, facing left. The neck joins at (92, 60).
  const HEAD_W = 124, HEAD_H = 104, NECK = [90, 60];
  function paintHead(res, ink, red) {
    const [c, g] = layer(HEAD_W, HEAD_H, res), rand = seeded(12);
    const rgba = (a) => `rgba(${ink},${a})`;
    const cut = (f) => { g.globalCompositeOperation = 'destination-out'; f(); g.globalCompositeOperation = 'source-over'; };
    // mane, streaming back
    for (let i = 0; i < 26; i++) {
      const a = i / 25, y = 34 + a * 44, l = 20 + 16 * Math.sin(Math.PI * (0.15 + a * 0.8)) + rand() * 7;
      g.fillStyle = rgba(0.5 + rand() * 0.45);
      const lift = mix(-13, 13, a) + (rand() - 0.5) * 5;
      stroke(g, [[70 - Math.abs(a - 0.5) * 8, y], [70 + l * 0.5, y + lift * 0.35 - 2], [70 + l, y + lift]], belly(3.6), 7);
    }
    // antlers
    g.fillStyle = rgba(0.96);
    stroke(g, [[57, 33], [66, 22], [82, 15], [101, 14], [117, 6]], (t) => 5 * (1 - 0.86 * t), 8);
    stroke(g, [[80, 16], [89, 8], [93, 1]], taper(2.8, 0.15), 6);
    stroke(g, [[97, 14], [108, 17], [118, 16]], taper(2.4, 0.15), 6);
    g.fillStyle = rgba(0.6); // the far one
    stroke(g, [[50, 32], [57, 19], [71, 8], [84, 3]], (t) => 3.8 * (1 - 0.86 * t), 8);
    // ear
    g.fillStyle = rgba(0.95);
    g.beginPath(); g.moveTo(66, 40); g.quadraticCurveTo(80, 30, 94, 33); g.quadraticCurveTo(84, 42, 70, 48); g.fill();
    cut(() => { g.globalAlpha = 0.6; stroke(g, [[70, 42], [79, 37], [88, 34.5]], belly(2), 6); g.globalAlpha = 1; });
    // lower jaw, open
    g.fillStyle = rgba(0.93);
    g.beginPath(); g.moveTo(74, 56);
    g.bezierCurveTo(72, 74, 58, 82, 42, 84); g.bezierCurveTo(33, 85, 25, 84, 19, 78);
    g.bezierCurveTo(18, 75, 20, 74, 23, 74.5); g.bezierCurveTo(34, 77, 47, 71, 56, 61);
    g.closePath(); g.fill();
    // tongue
    g.fillStyle = `rgba(${red},0.9)`;
    stroke(g, [[55, 63], [42, 68], [31, 67], [22, 62]], (t) => 4.4 * Math.sin(Math.PI * (0.25 + 0.72 * t)) + 0.3, 8);
    // skull and upper jaw
    g.fillStyle = rgba(0.97);
    g.beginPath(); g.moveTo(80, 40);
    g.bezierCurveTo(74, 30, 60, 26, 50, 30);          // brow
    g.bezierCurveTo(45, 32, 42, 38, 36, 38);          // bridge of the nose
    g.bezierCurveTo(28, 38, 25, 31, 16, 32);          // nose
    g.bezierCurveTo(8, 33, 4, 41, 7, 48);             // nostrils, lip
    g.bezierCurveTo(9, 54, 15, 55, 20, 53);
    g.bezierCurveTo(32, 51, 42, 55, 54, 62);          // mouth
    g.bezierCurveTo(64, 67, 78, 70, 92, 72);
    g.lineTo(94, 48); g.closePath(); g.fill();
    // teeth: pale, with an ink edge
    const tooth = (x, y, dx, dy, w) => {
      const path = () => { g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo(x - w * 0.3 + dx * 0.5, y + dy * 0.6, x + dx, y + dy); g.quadraticCurveTo(x + w * 0.8, y + dy * 0.5, x + w, y); };
      path(); g.fillStyle = rgba(0.95); g.fill();
      cut(() => { g.save(); g.translate(x, y); g.scale(0.62, 0.72); g.translate(-x, -y); path(); g.fill(); g.restore(); });
    };
    tooth(15, 53, 0.5, 11, 2.6); tooth(25, 52, 1, 6.5, 2); tooth(32, 52.4, 1, 5.5, 1.8); tooth(39, 54, 1, 5, 1.7);
    tooth(25, 75, -1, -8.5, 2.2); tooth(35, 75.5, 0, -5, 1.7); tooth(43, 72, 0, -4.5, 1.6);
    // lines cut into the ink: brow, eye socket, nostril, cheek
    cut(() => {
      g.globalAlpha = 0.95;
      g.beginPath(); g.moveTo(44, 43); g.quadraticCurveTo(50, 35.5, 61, 40.5); g.quadraticCurveTo(54, 47.5, 44, 43); g.fill();
      stroke(g, [[41, 41.5], [49, 33.5], [60, 34.5], [69, 41]], belly(1.7), 8);
      g.beginPath(); g.ellipse(13.5, 40.5, 3.3, 2, -0.5, 0, TAU); g.fill();
      stroke(g, [[20, 36], [22, 42], [19, 48]], belly(1.3), 6);
      stroke(g, [[27, 44], [35, 47], [43, 48.5]], belly(1.2), 6);
      stroke(g, [[52, 55], [62, 56], [70, 49]], belly(1.6), 6);
      stroke(g, [[60, 60], [71, 61], [79, 52]], belly(1.4), 6);
      stroke(g, [[70, 65], [80, 64], [87, 56]], belly(1.2), 6);
      stroke(g, [[30, 80], [44, 79], [58, 72]], belly(1.2), 6);
      g.globalAlpha = 1;
    });
    // brow flames and beard
    g.fillStyle = rgba(0.95);
    for (const [x, y, dx, dy] of [[50, 31, 8, -11], [56, 29, 11, -9], [62, 30, 13, -6]]) stroke(g, [[x, y], [x + dx * 0.35, y + dy * 0.7], [x + dx, y + dy]], taper(3, 0.1), 6);
    for (let i = 0; i < 9; i++) {
      g.fillStyle = rgba(0.6 + rand() * 0.35);
      const x = 24 + i * 4.4, l = 9 + rand() * 6 + (i < 4 ? 4 : 0);
      stroke(g, [[x, 83.5 - Math.max(0, i - 5) * 1.6], [x + 3, 83 + l * 0.5], [x + 9, 83 + l]], taper(2, 0.1), 6);
    }
    return c;
  }
  const EYE = [53, 42];

  // A clawed leg, drawn hanging from (30, 8).
  function paintLeg(res, ink) {
    const [c, g] = layer(64, 60, res), rgba = (a) => `rgba(${ink},${a})`;
    for (let i = 0; i < 5; i++) { // tufts at the elbow
      g.fillStyle = rgba(0.75);
      stroke(g, [[37, 23 + i], [45, 21 + i * 2.4], [54, 17 + i * 4]], taper(2, 0.1), 6);
    }
    g.fillStyle = rgba(0.95);
    stroke(g, [[32, 4], [39, 15], [35, 26]], (t) => 11 - 5 * t, 8);
    stroke(g, [[36, 23], [26, 31], [17, 35]], (t) => 6.4 - 1.8 * t, 8);
    for (const [x, y, bx, by] of [[4, 27, 11, 28], [1, 36, 9, 34], [5, 45, 11, 40], [17, 47, 17, 41]]) {
      stroke(g, [[17, 35], [bx, by], [x, y]], (t) => 3.6 * (1 - 0.5 * t), 6);
      stroke(g, [[x + 1, y], [x - 1.5, y + 1.5], [x - 2, y + 5.5]], taper(2.1, 0.05), 5);
    }
    g.globalCompositeOperation = 'destination-out'; g.lineWidth = 0.6;
    for (let i = 0; i < 6; i++) { g.globalAlpha = 0.7; g.beginPath(); g.arc(33 + (i % 2) * 4, 9 + i * 2.6, 2.4, 0.2, 2.4); g.stroke(); }
    return c;
  }

  // ---------- the swordsman (units: about 46 tall, feet at 0,0, facing right) ----------
  function drawSwordsman(g, t, ink, red, still) {
    const wave = (p, a = 1) => (still ? 0 : Math.sin(t / 310 + p) * a);
    g.fillStyle = `rgb(${red})`; // sash, in the wind
    stroke(g, [[-1, -27], [-9, -29 + wave(0, 1)], [-19, -27 + wave(-1, 2)], [-30, -31 + wave(-2, 3)], [-41, -29 + wave(-3, 4)]], (s) => 3.1 * (1 - 0.72 * s), 7);
    stroke(g, [[-1, -26], [-8, -24 + wave(0.6, 1)], [-17, -21 + wave(-0.6, 2)], [-26, -22 + wave(-1.8, 3)]], (s) => 2.4 * (1 - 0.8 * s), 7);
    g.fillStyle = `rgb(${ink})`;
    // legs in a low stance
    stroke(g, [[1, -17], [9, -11], [8, -1]], (s) => 6.4 - 3.2 * s, 6);
    stroke(g, [[-1, -17], [-7, -9], [-14, -0.5]], (s) => 6.4 - 3.4 * s, 6);
    stroke(g, [[6.5, -0.6], [10, -0.5], [13.5, -0.1]], () => 2, 3);
    stroke(g, [[-16.5, -0.3], [-13, -0.6], [-10, -0.2]], () => 2, 3);
    // robe: torso, and skirts pulled back by the wind
    g.beginPath();
    g.moveTo(-3.6, -35); g.quadraticCurveTo(3, -37, 5.6, -33);
    g.quadraticCurveTo(6.4, -27, 4.6, -22.5); g.quadraticCurveTo(9.5, -15, 9, -9.5);
    g.quadraticCurveTo(3, -12.5, 0, -8 + wave(1, 0.5));
    g.quadraticCurveTo(-7, -7 + wave(0.4, 1), -13, -8.5 + wave(0, 1.6)); g.quadraticCurveTo(-17, -10.5 + wave(-0.6, 2.2), -22, -9 + wave(-1, 3));
    g.quadraticCurveTo(-14, -16 + wave(-0.6, 1), -5.6, -22.5); g.quadraticCurveTo(-6.4, -29, -3.6, -35);
    g.fill();
    // back arm drawn away, sleeve hanging
    stroke(g, [[-2, -33], [-9, -34.5], [-14, -39]], (s) => 4.6 - 2 * s, 6);
    g.beginPath(); g.moveTo(-6, -35); g.lineTo(-13.5, -38.5); g.quadraticCurveTo(-15, -31 + wave(1, 1), -18.5, -27.5 + wave(0.3, 1.6)); g.quadraticCurveTo(-10, -28, -6, -32); g.fill();
    // sword arm and sleeve
    stroke(g, [[3, -33], [10, -33.5], [16.5, -36]], (s) => 4.8 - 2.3 * s, 6);
    g.beginPath(); g.moveTo(8, -34); g.lineTo(15, -35.2); g.quadraticCurveTo(12.5, -29 + wave(0.8, 0.8), 9, -25.5 + wave(0.2, 1.4)); g.quadraticCurveTo(7, -29, 5, -31); g.fill();
    // head, hair, wide straw hat
    g.beginPath(); g.ellipse(2.2, -39.6, 2.9, 3.4, 0.1, 0, TAU); g.fill();
    stroke(g, [[-0.5, -39], [-6, -38 + wave(0.5, 0.8)], [-12, -39.5 + wave(-0.5, 1.8)], [-17, -37 + wave(-1.4, 2.6)]], taper(2.2, 0.08), 6);
    g.beginPath(); g.moveTo(-9.5, -40); g.quadraticCurveTo(-1, -43.5, 1.8, -48.6); g.quadraticCurveTo(5, -43.8, 14, -41.2); g.quadraticCurveTo(2.5, -38.6, -9.5, -40); g.fill();
    // sword
    stroke(g, [[13.8, -35], [17, -36.2]], () => 1.5, 2);
    stroke(g, [[16.6, -38], [18.2, -34.4]], () => 1.3, 2);
    stroke(g, [[17.5, -36.4], [32, -42], [47, -47.8]], (s) => (s > 0.93 ? 1.5 * (1 - s) / 0.07 : 1.5), 8);
    g.fillStyle = `rgb(${red})`; // tassel
    stroke(g, [[13.8, -35], [12, -32 + wave(0, 0.6)], [9.6, -30 + wave(-0.8, 1.2)]], taper(1.1, 0.4), 4);
  }

  // ---------- composition ----------
  const layout = (W, H, S) => {
    const k = S / 230, margin = Math.max(6, Math.min(34, W * 0.02));
    return { k, cx: W - margin - 338 * k, y0: H - S }; // cx: under the summit
  };
  const EMPTY = { fade: 1, typed: 0 };

  looks.ink = {
    size: (W, H, room) => Math.min(286, H * 0.32, room - 118, (W - 20) / 2.35),
    box(W, H, S) {
      const { k, cx } = layout(W, H, S);
      return { l: cx - 150 * k, r: W - 8, t: H - S, b: H - 6 };
    },
    create({ W, H, S, dark, reduced, now, seed, intro, start }) {
      const { k, cx, y0 } = layout(W, H, S), res = Math.min(devicePixelRatio || 1, 2);
      const ink = dark ? [216, 226, 240] : [24, 25, 31], red = dark ? [232, 92, 74] : [188, 44, 34];
      const { picture: mountain, behind } = paintMountain(k, Math.min(res, 1.6), ink, seed);
      const mx = cx - SUMMIT * MW * k, my = H - MH * k; // its top left corner
      const perch = [cx, my + (MH - 186 + 2.5) * k];
      const petals = petalsDue(now), hasBranch = cx - 170 * k > 250 * k + 40;
      const hills = paintHills(W, S, k, ink, seed), branch = hasBranch && paintBranch(k, res, ink, red, petals, dark);

      const spine0 = curve(SPINE, 14).map(([x, y]) => [x, y]);
      let length = 0;
      const at = spine0.map((p, i) => (i ? (length += Math.hypot(p[0] - spine0[i - 1][0], p[1] - spine0[i - 1][1])) : 0));
      const skin = paintSkin(length, k * res, ink), head = paintHead(k * res * 1.0, ink, red), leg = paintLeg(k * res, ink);
      const DW = 372, DH = 262, OX = 30, OY = 24; // the dragon's own sheet, in units
      const [sheet, dg] = layer(DW * k, DH * k, res);

      const T = { sweep: 250, swept: 1350, hills: 900, man: 1500, dragon: 1950, drawn: 3450, eye: 3750 };
      const age = (t) => (intro ? t - start : 1e6);
      const rag = makeNoise(seeded(seed + 1));
      let finaleAt = 0, burst = null;

      const scene = {
        top: H - Math.ceil(S * 1.04), box: looks.ink.box(W, H, S), over: false,

        // The still part. Returns true once the picture is finished.
        paint(g, t) {
          const a = age(t), oy = -this.top;
          const wash = smooth(T.hills, T.hills + 1100, a);
          g.globalAlpha = wash;
          g.drawImage(hills, 0, H - S * 0.5 + oy, W, S * 0.5);
          if (branch) g.drawImage(branch, 0, H - 224 * k + oy, 236 * k, 224 * k);
          g.globalAlpha = 1;
          const p = smooth(T.sweep, T.swept, a);
          if (p <= 0) return false;
          if (p < 1) { // only what the hand has passed over so far
            g.save(); g.beginPath();
            g.moveTo(mx, my + oy - 10);
            for (let x = 0; x <= MW; x += 2) {
              const lag = (rag(x * 0.3, 4) - 0.5) * 26 + Math.abs(x / MW - SUMMIT) * -40;
              g.lineTo(mx + x * k, my + oy + (p * (MH + 50) + lag) * k);
            }
            g.lineTo(mx + MW * k, my + oy - 10); g.clip();
          }
          g.globalCompositeOperation = 'destination-out';
          g.drawImage(behind, mx, my + oy, MW * k, MH * k);
          g.globalCompositeOperation = 'source-over';
          g.drawImage(mountain, mx, my + oy, MW * k, MH * k);
          if (p < 1) g.restore();
          // seal, bottom right
          const s = smooth(T.eye + 150, T.eye + 330, a);
          if (s > 0) {
            const q = 15 * k, x = W - q - Math.max(10, W * 0.012), y = H - q - 14 + oy;
            g.save(); g.globalAlpha = 0.92 * s; g.translate(x + q / 2, y + q / 2); g.scale(mix(1.5, 1, s), mix(1.5, 1, s)); g.scale(q / 20, q / 20); g.translate(-10, -10);
            g.fillStyle = `rgb(${red})`; g.beginPath(); g.roundRect(0, 0, 20, 20, 2.4); g.fill();
            g.strokeStyle = dark ? '#20242c' : '#fff'; g.lineWidth = 1.5; g.lineCap = 'round'; g.lineJoin = 'round'; // 冬, winter
            g.beginPath();
            g.moveTo(8.6, 2.8); g.quadraticCurveTo(7, 6, 3.6, 8); g.moveTo(8, 4.6); g.lineTo(13.6, 4.6); g.quadraticCurveTo(10.5, 9.6, 3.4, 12.4);
            g.moveTo(7.6, 6.6); g.quadraticCurveTo(11, 10.4, 16.8, 12.2);
            g.moveTo(8.8, 12.2); g.lineTo(11.4, 13.6); g.moveTo(7.2, 15); g.lineTo(12, 17.2); g.stroke();
            g.restore();
          }
          return a > T.eye + 400;
        },

        spine(t, a) { // where the body lies right now
          const calm = reduced ? 0 : smooth(T.eye, T.eye + 1500, a);
          return spine0.map(([x, y], i) => {
            const s = at[i] / length, amp = calm * (1.6 + 4.6 * s);
            return [x + Math.sin(t / 1150 - s * 9) * amp * 0.55, y + Math.sin(t / 900 - s * 8) * amp + calm * Math.sin(t / 1900) * 1.5 * (1 - s)];
          });
        },

        drawDragon(t, a) {
          const p = smooth(T.dragon, T.drawn, a);
          dg.clearRect(0, 0, DW * k, DH * k);
          if (p <= 0) return false;
          dg.save(); dg.scale(k, k); dg.translate(-OX, OY);
          const sp = this.spine(t, a), n = sp.length, from = (1 - p) * length; // it comes out tail first
          const angle = (i) => { const q = sp[Math.max(0, i - 1)], r = sp[Math.min(n - 1, i + 1)]; return Math.atan2(r[1] - q[1], r[0] - q[0]); };
          const legAt = (s, turn, flip, size, near) => {
            const d = s * length;
            if (d < from) return;
            const i = at.findIndex((v) => v >= d);
            dg.save(); dg.translate(sp[i][0], sp[i][1]); dg.rotate(angle(i) * 0.35 + turn + (reduced ? 0 : Math.sin(t / 1000 + s * 9) * 0.07)); dg.scale(flip * size, size);
            dg.globalAlpha = near ? 1 : 0.62;
            dg.drawImage(leg, -32, -6, 64, 60);
            dg.restore();
          };
          legAt(0.17, 0.2, 1, 0.72, false); legAt(0.63, -0.3, -1, 0.72, false);
          const px = k * res;
          for (let i = n - 2; i >= 0; i--) { // slice by slice, tail to neck
            if (at[i + 1] < from) break;
            const dx = sp[i + 1][0] - sp[i][0], dy = sp[i + 1][1] - sp[i][1], l = Math.hypot(dx, dy);
            const s0 = at[i], w = at[i + 1] - s0;
            dg.save(); dg.translate(sp[i][0], sp[i][1]); dg.rotate(Math.atan2(dy, dx));
            dg.drawImage(skin, s0 * px, 0, Math.max(1, w * px), skin.height, -0.15, -SKIN_H / 2, l + 0.55, SKIN_H);
            dg.restore();
          }
          legAt(0.235, 0.5, 1, 0.86, true); legAt(0.7, 0.15, -1, 0.82, true);

          const h = smooth(0.93, 1, p);
          if (h > 0) {
            const sway = reduced ? 0 : Math.sin(t / 1300) * 0.035 * smooth(T.eye, T.eye + 900, a);
            dg.save(); dg.globalAlpha = h; dg.translate(sp[2][0], sp[2][1]); dg.rotate(0.02 + sway); dg.scale(0.72, 0.72);
            dg.drawImage(head, -NECK[0], -NECK[1], HEAD_W, HEAD_H);
            dg.translate(-NECK[0], -NECK[1]);
            const w = (q, m) => (reduced ? 0 : Math.sin(t / 620 + q) * m);
            dg.fillStyle = `rgb(${ink})`; // whiskers, never quite still
            stroke(dg, [[15, 47], [4, 56 + w(0, 1)], [2, 72 + w(-0.7, 3)], [13, 86 + w(-1.4, 5)], [9, 101 + w(-2.1, 8)]], taper(2.1, 0.12), 8);
            stroke(dg, [[20, 34], [14, 20 + w(0.5, 1)], [0, 13 + w(-0.2, 3)], [-14, 17 + w(-0.9, 5)], [-26, 9 + w(-1.6, 7)]], taper(2, 0.12), 8);
            const eye = smooth(T.eye, T.eye + 120, a); // the last dot wakes it
            if (eye > 0) {
              const flash = 1 + 1.6 * (1 - smooth(T.eye, T.eye + 520, a));
              dg.fillStyle = `rgba(${red},0.28)`; dg.beginPath(); dg.arc(EYE[0], EYE[1], 6 * flash * eye, 0, TAU); dg.fill();
              dg.fillStyle = `rgb(${red})`; dg.beginPath(); dg.arc(EYE[0], EYE[1], 2.6 * eye, 0, TAU); dg.fill();
            }
            dg.restore();
          }
          // drifting mist hides part of the body
          dg.globalCompositeOperation = 'destination-out';
          for (const [x, y, r, m, q] of [[196, 128, 26, 0.75, 0], [168, 150, 24, 0.8, 1.7], [262, 160, 22, 0.55, 3.1], [310, 116, 15, 0.4, 4.4]]) {
            const cxm = x + (reduced ? 0 : Math.sin(t / 4200 + q) * 9), grad = dg.createRadialGradient(cxm, 0, 0, cxm, 0, r);
            grad.addColorStop(0, `rgba(0,0,0,${m})`); grad.addColorStop(0.5, `rgba(0,0,0,${m * 0.6})`); grad.addColorStop(1, 'rgba(0,0,0,0)');
            dg.save(); dg.translate(0, y); dg.scale(1, 0.5); dg.fillStyle = grad; dg.fillRect(cxm - r, -r, r * 2, r * 2); dg.restore();
          }
          dg.globalCompositeOperation = 'source-over';
          dg.restore();
          return true;
        },

        live(ctx, t, dt, { fade } = EMPTY) {
          const a = age(t), f = finaleAt ? t - finaleAt : -1;
          // dragon
          const gone = f < 0 ? 0 : smooth(340, 560, f);
          if (gone < 1 && this.drawDragon(t, a)) {
            ctx.globalAlpha = fade * (1 - gone);
            ctx.drawImage(sheet, cx + OX * k, y0 - OY * k, DW * k, DH * k);
          }
          // swordsman
          const land = smooth(T.man, T.man + 420, a);
          if (land > 0) {
            let [x, y] = perch, turn = 0, alpha = land * fade;
            y -= (1 - land) * 34 * k;
            if (f >= 0) { // one leap, one cut
              const up = smooth(0, 250, f), down = clamp((f - 230) / 190) ** 1.5;
              const px = x, py = y;
              x = px + (mix(0, 104, up) + 92 * down) * k;
              y = py + (-34 * Math.sin((Math.PI / 2) * up) + 128 * down) * k;
              turn = -0.35 * up + 1.45 * smooth(200, 400, f);
              alpha *= 1 - smooth(520, 720, f);
            }
            ctx.save(); ctx.globalAlpha = alpha; ctx.translate(x, y); ctx.rotate(turn); ctx.scale(k, k);
            drawSwordsman(ctx, t, ink, red, reduced);
            ctx.restore();
          }
          if (f >= 0) this.drawCut(ctx, f, dt);
          ctx.globalAlpha = 1;
        },

        drawCut(ctx, f, dt) {
          const cut = smooth(235, 400, f), out = 1 - smooth(440, 720, f);
          if (cut > 0 && out > 0) { // a crescent of dry brush, along the path of the blade
            ctx.save(); ctx.translate(cx + 122 * k, y0 + 104 * k); ctx.scale(k, k); ctx.rotate(0.12);
            const arc = (r, from, to) => Array.from({ length: 9 }, (_, i) => { const w = mix(from, to, i / 8); return [Math.cos(w) * r, Math.sin(w) * r * 0.92]; });
            const end = -2.25 + 2.95 * cut;
            ctx.fillStyle = `rgb(${ink})`; ctx.globalAlpha = 0.95 * out;
            stroke(ctx, arc(86, -2.25, end), (q) => 11 * Math.sin(Math.PI * q ** 1.5) ** 0.8 * out + 0.2, 5);
            for (let i = 0; i < 6; i++) { ctx.globalAlpha = out * (0.65 - i * 0.09); stroke(ctx, arc(94 + i * 2.7, -2 + i * 0.13, end - 0.1 - i * 0.12), belly(1.3), 4); }
            ctx.fillStyle = `rgb(${red})`; ctx.globalAlpha = out;
            stroke(ctx, arc(79.5, -2.15, end), belly(2), 5);
            ctx.restore();
          }
          if (f > 330 && !burst) { // the dragon was only ever ink
            burst = [];
            const sp = this.spine(finaleAt, 1e6);
            for (let n = 0; n < 520; n++) {
              const i = Math.floor(Math.random() * sp.length), r = girth(at[i] / length) / 2, [x, y] = sp[i];
              const v = 0.3 + Math.random() ** 2 * 4.6, w = Math.atan2(y - 60, x - 160) + (Math.random() - 0.5) * 1.8;
              burst.push({
                x: cx + (x + (Math.random() - 0.5) * 2 * r) * k, y: y0 + (y + (Math.random() - 0.5) * 2 * r) * k,
                vx: Math.cos(w) * v * k, vy: Math.sin(w) * v * k - 0.4, r: (0.45 + Math.random() ** 7 * 4.4) * k, life: -Math.hypot(x - 160, y - 60) * 0.045, max: 30 + Math.random() * 32,
              });
            }
          }
          if (burst) {
            ctx.fillStyle = `rgb(${ink})`;
            for (const b of burst) {
              b.life += dt;
              if (b.life < 0) { ctx.globalAlpha = 0.9; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TAU); ctx.fill(); continue; }
              b.vx *= 0.955 ** dt; b.vy = b.vy * 0.955 ** dt + 0.05 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
              const m = 1 - b.life / b.max;
              if (m <= 0) continue;
              ctx.globalAlpha = Math.min(1, 1.6 * m);
              const speed = Math.hypot(b.vx, b.vy), long = 1 + speed * 0.35;
              ctx.beginPath(); ctx.ellipse(b.x, b.y, b.r * long, b.r / Math.sqrt(long), Math.atan2(b.vy, b.vx), 0, TAU); ctx.fill();
            }
          }
        },

        finale(t) { finaleAt = t; this.over = true; return 1350; },

        click(x, y) {
          if (hasBranch && x < 226 * k && y > H - 190 * k) {
            const text = petals === 0 ? 'The first petal opens on 22 December, the winter solstice'
              : petals === 81 ? 'All 81 petals are red. Winter is over'
                : `Day ${petals} of 81 since the solstice. When every petal is red, winter is over`;
            return { text, x: Math.max(212, 120 * k), y: H - 200 * k };
          }
          const b = this.box;
          if (x > b.l && x < b.r && y > b.t) return 'again';
          return null;
        },
      };
      return scene;
    },
  };
})();
