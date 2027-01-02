// Stillwater: small scenes, snow and a frosted composer on ChatGPT's empty new-chat screen.
// Turns itself off as soon as the conversation has a message. Alt+Shift+S toggles it.
(() => {
  'use strict';
  if (window.__cgwLoaded) return;
  window.__cgwLoaded = true;

  const STORE_KEY = 'cgw-settings';
  const DEFAULTS = { enabled: true, amount: 'normal', extras: true, scene: true, look: 'lanterns' }; // keep in sync with popup.js
  const AMOUNT = { light: 0.5, normal: 1, heavy: 1.7 };
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const COL = 4;        // px per snow-cap column
  const MAX_PILE = 15;  // max extra cap height from landed flakes (px), reached in about two minutes
  const ACC_PER_FLAKE = 0.9;
  const MELT = 0.0002;  // px per frame

  let settings = { ...DEFAULTS };
  let active = false;
  let dark = true;      // refreshed by check()
  let rafId = 0, lastT = 0, stopTimer = 0;

  const canvas = document.createElement('canvas');
  canvas.id = 'cgw-snow';
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d');
  let area = { left: 0, top: 0, width: 0, height: 0 };
  let flakes = [];

  let pill = null, pillRadius = 0;
  let frost = null, frostKey = '';
  let cap = null; // { n, step, base, acc, taper }

  let mouse = null;              // { x, y, t } in canvas coords, for cursor wind
  let shooting = null, nextShooting = 0;
  const TREE_TILT = -12;         // degrees; negative leans toward the page
  let tree = null, treeUp = false, treeTimer = 0, wiggleTimer = 0;
  let deco = null;               // aurora + corner fairy lights (DOM/CSS)
  let icicles = null;            // { span, list }
  let sleigh = null, nextSleigh = 0, sparks = [];
  let typing = false, typedChars = 0, hush = 0;  // hush eases 0 → 1 while there is text in the composer
  let calm = null;               // greeting box in canvas coords; flakes fade out around it
  let pileMax = MAX_PILE;        // less when the greeting sits close to the composer
  let capBox = null, powder = [], capGone = false; // the snow cap puffs away when you send
  let toast = null, toastTimer = 0;

  // chrome.storage in the extension; localStorage on dev/preview.html.
  const store = globalThis.chrome?.storage?.local;
  async function loadSettings() {
    try {
      const saved = store ? await store.get(DEFAULTS) : JSON.parse(localStorage.getItem(STORE_KEY) || '{}');
      settings = { ...DEFAULTS, ...saved };
    } catch {}
  }
  function saveSettings(patch) {
    Object.assign(settings, patch);
    try {
      if (store) store.set(patch).catch(() => {});
      else localStorage.setItem(STORE_KEY, JSON.stringify(settings));
    } catch {} // extension was reloaded under this tab
  }

  // A class on <html> if there is one, else the colour the page really has.
  // (The newer ChatGPT layout has no dark/light class.)
  const probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  let bgSeen = '', bgDark = null;
  function isDark() {
    const cl = document.documentElement.classList;
    if (cl.contains('dark')) return true;
    if (cl.contains('light')) return false;
    for (const el of [document.body, document.documentElement]) {
      const bg = getComputedStyle(el).backgroundColor;
      if (bg !== bgSeen) {
        bgSeen = bg;
        probe.clearRect(0, 0, 1, 1);
        probe.fillStyle = bg;
        probe.fillRect(0, 0, 1, 1);
        const [r, g, b, a] = probe.getImageData(0, 0, 1, 1).data;
        bgDark = a < 128 ? null : 0.299 * r + 0.587 * g + 0.114 * b < 128;
      }
      if (bgDark !== null) return bgDark;
    }
    return matchMedia('(prefers-color-scheme: dark)').matches;
  }

  // ChatGPT ships more than one DOM (classic React app and the newer "octane" shell),
  // so every hook lists both.
  const INPUT_SEL = [
    '#prompt-textarea',
    '#mobile-composer-prompt',
    '[data-octane-lexical-host]',
    '[data-octane-lexical-host] [contenteditable]',
    '[data-composer-editor-host] textarea',
    '[data-composer-editor-host] [contenteditable]',
    'form textarea',
    'form [contenteditable="true"]',
    '[role="textbox"][contenteditable="true"]',
  ].join(',');
  // Composer containers, used when no input element matches.
  const COMPOSER_SEL = 'form[data-landing], form[data-mobile-composer], [data-composer-primary], [data-ds-composer] form';
  // Last resort if ChatGPT renames everything: any wide text box outside menus and sidebars.
  const ANY_INPUT_SEL = 'textarea, [contenteditable]:not([contenteditable="false"]), [role="textbox"]';
  const MESSAGE_SEL = [
    '[data-message-author-role]',
    '[data-message-role]',
    '[data-testid^="conversation-turn"]',
  ].join(',');
  const TRANSCRIPT_SEL = '[data-conversation-transcript] > *';
  const SEND_SEL = '[data-testid="send-button"], [data-composer-submit], #lightweight-composer-send';

  const isShown = (el) => {
    const r = el.getBoundingClientRect();
    return r.width >= 120 && r.height >= 12; // skip hidden duplicates
  };
  function findInput() {
    for (const el of document.querySelectorAll(INPUT_SEL)) if (isShown(el)) return el;
    for (const el of document.querySelectorAll(COMPOSER_SEL)) if (isShown(el)) return el;
    for (const el of document.querySelectorAll(ANY_INPUT_SEL)) {
      if (isShown(el) && el.getBoundingClientRect().width >= 240 &&
        !el.closest('dialog, [role="dialog"], nav, aside')) return el;
    }
    return null;
  }

  // Really on screen, not a hidden leftover. Looks through display:contents wrappers.
  function isRendered(el, depth = 0) {
    if (el.getClientRects().length) {
      return el.getBoundingClientRect().height >= 8 && (el.checkVisibility?.({ visibilityProperty: true }) ?? true);
    }
    return depth < 4 && [...el.children].some((c) => isRendered(c, depth + 1));
  }
  function hasMessages() {
    for (const el of document.querySelectorAll(MESSAGE_SEL)) if (isRendered(el)) return true;
    // The transcript can hold empty placeholders or the greeting, so it needs real content.
    for (const el of document.querySelectorAll(TRANSCRIPT_SEL)) {
      if (isRendered(el) && !el.querySelector('[data-mobile-landing-heading], form') &&
        (el.textContent.trim() || el.querySelector('img, video, canvas'))) return true;
    }
    return false;
  }

  // Active only on a chat that has no messages yet. The popup shows the same reason.
  const REASONS = {
    '': 'on',
    disabled: 'off: turned off (toolbar icon or Alt+Shift+S)',
    chat: 'off: this chat already has messages',
    'no-composer': 'off: message box not found (ChatGPT may have changed its page)',
  };
  let lastReason = null, misses = 0;
  function shouldBeActive() {
    let reason = '';
    if (!settings.enabled) reason = 'disabled';
    else if (/\/c\/[^/]+/.test(location.pathname) || hasMessages()) reason = 'chat';
    else if (!findInput()) reason = 'no-composer';
    // ChatGPT swaps the composer out for a moment while it re-renders; don't flicker for that.
    misses = reason === 'no-composer' ? misses + 1 : 0;
    if (active && misses === 1) return true;
    if (reason !== lastReason) {
      console.info('[Stillwater]', REASONS[reason]);
      lastReason = reason;
    }
    return !reason;
  }

  // The visible rounded "pill" around the input: nearest wide ancestor with a big radius.
  function findPill() {
    const input = findInput();
    if (!input) return null;
    const maxH = Math.max(320, innerHeight * 0.5);
    let wide = null;
    for (let el = input, i = 0; el && el !== document.body && i < 12; i++, el = el.parentElement) {
      const r = el.getBoundingClientRect();
      if (r.height > maxH) break; // past the composer, into the page
      if (r.width < 280) continue;
      if ((parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0) >= 16) return el;
      wide ||= el;
    }
    const form = input.closest('form');
    return form && form.getBoundingClientRect().width >= 280 ? form : wide;
  }

  // Everything here floats above the page, so it has to hide while a dialog ("Create project",
  // settings, search…) covers the composer. It is only hidden: the snow pile is kept.
  const DIALOG_SEL = 'dialog[open], [role="dialog"], [role="alertdialog"]';
  let covered = false;
  function updateCovered() {
    covered = false;
    if (pill?.isConnected && [...document.querySelectorAll(DIALOG_SEL)].some((d) => isRendered(d))) {
      const r = pill.getBoundingClientRect();
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      covered = !!hit && !pill.contains(hit); // a small popup elsewhere leaves the composer on top
    }
    for (const el of [canvas, frost, deco, tree, village]) el?.classList.toggle('cgw-covered', covered);
  }

  // ---------- canvas area (the <main> column, not the sidebar) ----------
  function updateArea() {
    const m = document.querySelector('main');
    let r = m ? m.getBoundingClientRect() : null;
    if (r && (r.width < 200 || r.height < 200)) r = null; // e.g. display:contents → use viewport
    const left = r ? Math.max(0, r.left) : 0;
    // Include a slim header above <main>, otherwise the sky starts with a hard edge.
    const top = r && r.top > 100 ? r.top : 0;
    const right = r ? Math.min(innerWidth, r.right) : innerWidth;
    const bottom = r ? Math.min(innerHeight, r.bottom) : innerHeight;
    const width = Math.max(0, Math.round(right - left));
    const height = Math.max(0, Math.round(bottom - top));
    if (width === area.width && height === area.height && left === area.left && top === area.top) return;

    const oldW = area.width || width;
    area = { left, top, width, height };
    const dpr = Math.min(devicePixelRatio || 1, 2);
    Object.assign(canvas.style, {
      left: left + 'px', top: top + 'px', width: width + 'px', height: height + 'px',
    });
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    for (const f of flakes) f.x *= width / oldW;
    fitFlakes();
  }

  function fitFlakes() {
    const base = (area.width * area.height) / (reduced ? 22000 : 9000);
    const target = Math.round(Math.max(40, Math.min(260, base)) * (AMOUNT[settings.amount] || 1));
    while (flakes.length < target) flakes.push(makeFlake(true));
    flakes.length = target;
  }

  function makeFlake(anywhere) {
    const z = Math.random();   // depth: 0 far, 1 near
    const near = z > 0.92;     // a few real six-armed snowflakes close to the camera
    return {
      x: Math.random() * area.width,
      y: anywhere ? Math.random() * area.height : -14 - Math.random() * 40,
      z, near,
      r: near ? 7 + Math.random() * 5 : 0.6 + z * 1.6,
      spin: Math.random() * Math.PI, turn: (Math.random() - 0.5) * 0.012, kind: Math.floor(Math.random() * 3),
      vy: (0.25 + z * 0.85) * (reduced ? 0.4 : 1),
      sway: 0.2 + Math.random() * 0.6,
      freq: 0.6 + Math.random() * 1.2,
      phase: Math.random() * Math.PI * 2,
      a: near ? 0.55 + Math.random() * 0.3 : 0.25 + z * 0.65,
    };
  }

  // One six-armed crystal. Each arm: [branch position, branch length] pairs along a unit stem.
  const CRYSTALS = [
    { hub: 0.24, arms: [[0.58, 0.32]] },
    { hub: 0, arms: [[0.34, 0.26], [0.64, 0.26]] },
    { hub: 0.36, arms: [[0.7, 0.22]] },
  ];
  function crystalSprite({ hub, arms }, rgb) {
    const c = document.createElement('canvas');
    c.width = c.height = 72;
    const g = c.getContext('2d'), R = 32;
    g.translate(36, 36);
    g.strokeStyle = `rgb(${rgb})`;
    g.lineCap = 'round';
    for (let k = 0; k < 6; k++) {
      g.lineWidth = 4.4;
      g.beginPath(); g.moveTo(0, 0); g.lineTo(R, 0); g.stroke();
      g.lineWidth = 3.6;
      g.beginPath();
      for (const [at, len] of arms) for (const side of [-1, 1]) {
        g.moveTo(R * at, 0);
        g.lineTo(R * (at + len * 0.5), side * R * len * 0.87); // branches leave at 60°
      }
      if (hub) { g.moveTo(R * hub, 0); g.lineTo(R * hub * 0.5, R * hub * 0.87); }
      g.stroke();
      g.rotate(Math.PI / 3);
    }
    return c;
  }

  // Flakes are stamped from small pre-drawn sprites instead of a path each.
  let sprites = null;
  function getSprites() {
    if (sprites && sprites.dark === dark) return sprites;
    const rgb = dark ? '255,255,255' : '150,174,200';
    const crisp = document.createElement('canvas');
    crisp.width = crisp.height = 32;
    const g = crisp.getContext('2d');
    const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    grad.addColorStop(0, `rgba(${rgb},1)`);
    grad.addColorStop(0.6, `rgba(${rgb},1)`);
    grad.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = grad;
    g.fillRect(0, 0, 32, 32);
    sprites = { dark, crisp, crystals: CRYSTALS.map((k) => crystalSprite(k, dark ? '240,247,255' : '126,156,190')) };
    return sprites;
  }

  // Keep the greeting readable: find its text so flakes can fade as they cross it.
  function updateCalm() {
    calm = null;
    pileMax = MAX_PILE;
    const pr = pill && pill.getBoundingClientRect();
    if (!pr) return;
    for (const h of document.querySelectorAll('h1, [data-mobile-landing-heading]')) {
      const range = document.createRange();
      range.selectNodeContents(h);
      const r = range.getBoundingClientRect();
      if (r.width < 80 || r.height < 16 || r.bottom > pr.top + 4 || r.bottom < pr.top - 220) continue;
      pileMax = Math.max(3, Math.min(MAX_PILE, (pr.top - r.bottom) * 0.6 - 7)); // leave air under the text
      calm = { l: r.left - area.left, r: r.right - area.left, t: r.top - area.top, b: r.bottom - area.top };
      return;
    }
  }
  // It does not snow indoors: a look can name places where flakes melt away.
  function shelterAt(x, y) {
    let k = 1;
    for (const b of town?.scene?.shelter || []) {
      const dx = Math.max(b.l - x, 0, x - b.r), dy = Math.max(b.t - y, 0, y - b.b);
      k = Math.min(k, Math.hypot(dx, dy) / 34);
    }
    return k;
  }

  function calmAt(x, y) {
    if (!calm) return 1;
    const dx = Math.max(calm.l - x, 0, x - calm.r), dy = Math.max(calm.t - y, 0, y - calm.b);
    if (dx > 32 || dy > 32) return 1;
    return 0.1 + 0.9 * Math.min(1, Math.hypot(dx, dy) / 32);
  }

  // ---------- snow cap along the top edge of the composer ----------
  function ensureCap(width, inset) {
    const n = Math.max(2, Math.round(width / COL) + 1), R = pillRadius;
    if (cap && cap.n === n && cap.R === R) return;
    const step = 11; // columns between drift peaks
    const knots = Array.from({ length: Math.ceil(n / step) + 2 }, Math.random);
    const base = new Float32Array(n), taper = new Float32Array(n), edge = new Float32Array(n);
    const room = new Float32Array(n), lip = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const u = i / step, k = Math.floor(u), fr = u - k, s = fr * fr * (3 - 2 * fr);
      const smooth = knots[k] * (1 - s) + knots[k + 1] * s;
      const arch = Math.max(0, Math.sin((Math.PI * i) / (n - 1))); // rounding can dip below 0 at the far end
      taper[i] = Math.pow(arch, 0.4);
      base[i] = (2.2 + smooth * 4.6 + Math.random() * 0.3) * taper[i];
      // how high snow may pile here (0..1), and how far it droops over the front edge (px)
      room[i] = Math.pow(arch, 0.6) * (0.6 + 0.4 * knots[Math.floor(i / 23) % knots.length] * (1 - (i % 23) / 23) + 0.4 * knots[(Math.floor(i / 23) + 1) % knots.length] * ((i % 23) / 23));
      lip[i] = Math.pow(arch, 0.5) * (1 + 2.6 * Math.pow(0.5 + 0.5 * Math.sin(i * 0.31 + knots[0] * 6) * Math.sin(i * 0.117 + knots[1] * 6), 2));
      // how far the pill's outline has dropped below its top edge here (rounded corners)
      const x = inset + (i * width) / (n - 1), d = Math.max(0, R - Math.min(x, width + 2 * inset - x));
      edge[i] = R - Math.sqrt(Math.max(0, R * R - d * d));
    }
    cap = { n, R, step: width / (n - 1), base, acc: new Float32Array(n), taper, edge, room, lip };
  }

  const capIndex = (x) => Math.max(0, Math.min(cap.n - 1, Math.round(x / cap.step)));
  const capHeight = (i) => cap.base[i] + cap.acc[i] * cap.taper[i] - cap.edge[i]; // above the pill's top line

  function addSnow(x, r) {
    const i = capIndex(x);
    r = Math.min(r, 2.2); // a big flake is mostly air
    for (let k = -2; k <= 2; k++) {
      const j = i + k;
      if (j < 0 || j >= cap.n) continue;
      cap.acc[j] = Math.min(Math.max(cap.acc[j], pileMax * cap.room[j]), cap.acc[j] + r * ACC_PER_FLAKE * (1 - Math.abs(k) / 3));
    }
  }

  // Fresh snow slumps sideways a little, so landings blend into the drift.
  function settleCap(dt) {
    const a = cap.acc;
    for (let i = 1; i < cap.n - 1; i++) a[i] += ((a[i - 1] + a[i + 1]) / 2 - a[i]) * 0.04 * dt;
    for (let i = 0; i < cap.n; i++) a[i] = Math.max(0, a[i] - MELT * dt);
  }

  // On send, the cap lifts off as a puff of powder while everything fades.
  function puffCap() {
    if (reduced || !cap || !capBox || !snows()) return;
    for (let i = 0; i < 160; i++) {
      const u = Math.random() * capBox.w;
      powder.push({
        x: capBox.x + u, y: capBox.y - Math.random() * Math.max(2, capHeight(capIndex(u))),
        vx: (Math.random() - 0.5) * 1.8, vy: -0.3 - Math.random() * 1.3,
        life: 0, max: 30 + Math.random() * 25, r: 0.7 + Math.random() * 1.6,
      });
    }
    capGone = true;
  }
  function drawPowder(dt) {
    const { crisp } = getSprites();
    for (let i = powder.length - 1; i >= 0; i--) {
      const p = powder[i];
      p.life += dt; p.vy += 0.045 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.life >= p.max) { powder.splice(i, 1); continue; }
      ctx.globalAlpha = 0.9 * (1 - p.life / p.max);
      ctx.drawImage(crisp, p.x - p.r * 1.3, p.y - p.r * 1.3, p.r * 2.6, p.r * 2.6);
    }
    ctx.globalAlpha = 1;
  }

  function drawCap(x0, top, dark) {
    const { n, step } = cap;
    let peak = 0, sum = 0;
    for (let i = 0; i < n; i++) { peak = Math.max(peak, capHeight(i)); sum += cap.acc[i]; }
    const droop = 0.4 + 0.6 * Math.min(1, sum / n / 6); // the overhang grows with the pile
    const under = (i) => top + cap.edge[i] + 1 + cap.lip[i] * droop;
    ctx.beginPath();
    ctx.moveTo(x0, under(0));
    for (let i = 0; i < n - 1; i++) { // curve through the midpoints: soft drifts, no spikes
      const y = top - capHeight(i), y2 = top - capHeight(i + 1);
      ctx.quadraticCurveTo(x0 + i * step, y, x0 + (i + 0.5) * step, (y + y2) / 2);
    }
    for (let i = n - 1; i > 0; i--) {
      const y = under(i), y2 = under(i - 1);
      ctx.quadraticCurveTo(x0 + i * step, y, x0 + (i - 0.5) * step, (y + y2) / 2);
    }
    ctx.closePath();
    const g = ctx.createLinearGradient(0, top - Math.max(8, peak), 0, top + 4);
    g.addColorStop(0, dark ? '#ffffff' : '#f1f6fc'); // tinted on a white page, or it would vanish
    g.addColorStop(0.6, dark ? '#e9f1fb' : '#dbe7f4');
    g.addColorStop(1, dark ? '#b4c8e0' : '#b9cde4');
    ctx.fillStyle = g;
    ctx.shadowColor = dark ? 'rgba(255,255,255,0.35)' : 'rgba(80,110,140,0.35)';
    ctx.shadowBlur = dark ? 8 : 4;
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  // ---------- animation loop ----------
  function frame(t) {
    rafId = requestAnimationFrame(frame);
    const dt = lastT ? Math.min((t - lastT) / 16.667, 3) : 1;
    lastT = t;
    const W = area.width, H = area.height;
    ctx.clearRect(0, 0, W, H);
    hush += ((typing ? 1 : 0) - hush) * Math.min(1, 0.03 * dt);

    let pr = pill && pill.isConnected ? pill.getBoundingClientRect() : null;
    if (pr && !pr.width) pr = null;
    let pl = 0, pt = 0, pR = 0, pb = 0, capL = 0, capR = 0;
    if (pr) {
      pl = pr.left - area.left; pR = pr.right - area.left;
      pt = pr.top - area.top; pb = pr.bottom - area.top;
      capL = pl + pillRadius * 0.4; capR = pR - pillRadius * 0.4;
      ensureCap(capR - capL, pillRadius * 0.4);
      if (active) capBox = { x: capL, w: capR - capL, y: pt };
      placeFrost(pr);
    }

    const wind = Math.sin(t / 6000) * 0.35 + Math.sin(t / 2300) * 0.1;
    const { crisp, crystals } = getSprites();
    const leaving = finaleAt ? Math.max(0, 1 - (t - finaleAt) / 450) : 1; // the rest bows out first
    const pace = 1 - 0.35 * hush, fade = (1 - 0.55 * hush) * leaving;
    drawMoon(W, H, fade, pr && { l: pl, r: pR, t: pt, b: pb });
    drawVillageLife(t, fade, dt, pr && { l: pl, r: pR, t: pt, b: pb });
    if (settings.look === 'castle' && settings.extras) drawCandles(t, W, H, pr && { l: pl, r: pR }, fade);
    if (snows()) for (const f of flakes) {
      const prevY = f.y;
      f.phase += 0.016 * f.freq * dt;
      f.x += (Math.sin(f.phase) * f.sway + wind * (0.4 + f.z)) * dt * 0.6 * pace;
      f.y += f.vy * dt * pace;
      if (f.gx || f.gy) { // blown by a click, easing back to a normal fall
        f.x += f.gx * dt; f.y += f.gy * dt;
        const keep = 0.94 ** dt;
        f.gx *= keep; f.gy *= keep;
        if (Math.abs(f.gx) + Math.abs(f.gy) < 0.02) f.gx = f.gy = 0;
      }
      if (mouse && t - mouse.t < 3000) {
        const dx = f.x - mouse.x, dy = f.y - mouse.y, d2 = dx * dx + dy * dy;
        if (d2 < 10000 && d2 > 0.01) {
          const d = Math.sqrt(d2), push = (1 - d / 100) * 2.2 * dt;
          f.x += (dx / d) * push;
          f.y += (dy / d) * push * 0.5;
        }
      }
      if (f.x < -14) f.x += W + 28; else if (f.x > W + 14) f.x -= W + 28;

      if (pr && !capGone && f.x >= pl && f.x <= pR && f.y >= pt - 32 && f.y <= pb) {
        if (f.x >= capL && f.x <= capR) {
          const surf = pt - capHeight(capIndex(f.x - capL));
          if (f.y + f.r * 0.5 >= surf) {
            if (prevY + f.r * 0.5 < surf + 2) addSnow(f.x - capL, f.r);
            Object.assign(f, makeFlake(false));
            continue;
          }
        } else if (f.y >= pt) {
          Object.assign(f, makeFlake(false));
          continue;
        }
      }
      if (f.y > H + 14) { Object.assign(f, makeFlake(false)); continue; }

      ctx.globalAlpha = f.a * fade * calmAt(f.x, f.y) * shelterAt(f.x, f.y);
      if (f.near) {
        f.spin += f.turn * dt * pace;
        ctx.save();
        ctx.translate(f.x, f.y);
        ctx.rotate(f.spin);
        ctx.drawImage(crystals[f.kind], -f.r, -f.r, f.r * 2, f.r * 2);
        ctx.restore();
        continue;
      }
      const s = f.r * 1.3;
      ctx.drawImage(crisp, f.x - s, f.y - s, s * 2, s * 2);
    }
    ctx.globalAlpha = 1;

    if (pr && cap && !capGone && snows()) {
      settleCap(dt);
      drawCap(capL, pt, dark);
      const span = pR - pl - 2 * pillRadius;
      if (span > 60) {
        ensureIcicles(span);
        drawIcicles(pl + pillRadius, span, pb, t, dark);
      }
    }
    drawPowder(dt);
    if (finaleAt) { behindComposer(); return; }
    drawShootingStar(t, dt, W, H, dark);
    drawSleigh(t, dt, W, H, dark);
  }

  // ---------- icicles under the composer ----------
  function ensureIcicles(span) {
    if (icicles && Math.abs(icicles.span - span) < 1) return;
    const list = [];
    for (const centre of [0.07, 0.36, 0.9]) {
      const n = 3 + Math.floor(Math.random() * 3), main = Math.floor(n / 2);
      let x = (centre + (Math.random() - 0.5) * 0.08) * span;
      for (let i = 0; i < n; i++) {
        const w = 4 + Math.random() * 2.5;
        list.push({
          x, w, lead: i === main, ph: Math.random() * Math.PI * 2,
          len: i === main ? 11 + Math.random() * 4 : 3 + Math.random() * 5,
        });
        x += w * 0.85; // bases overlap, so each cluster reads as one piece of ice
      }
    }
    icicles = { span, list };
  }

  function drawIcicles(x0, span, bottom, t, dark) {
    const c = dark ? '214,230,250' : '120,150,185';
    for (const ic of icicles.list) {
      const x = x0 + ic.x, tip = bottom + ic.len, half = ic.w / 2;
      const g = ctx.createLinearGradient(0, bottom, 0, tip);
      g.addColorStop(0, `rgba(${c},${dark ? 0.5 : 0.55})`);
      g.addColorStop(1, `rgba(${c},0.1)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x - half, bottom);
      ctx.quadraticCurveTo(x - half * 0.3, bottom + ic.len * 0.3, x, tip);
      ctx.quadraticCurveTo(x + half * 0.3, bottom + ic.len * 0.3, x + half, bottom);
      ctx.closePath();
      ctx.fill();
      if (dark && ic.lead) { // a slow glint runs down the longest one
        const k = (t / 5200 + ic.ph) % 1;
        ctx.globalAlpha = 0.7 * Math.sin(Math.PI * k) ** 2;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x - 0.4, bottom + ic.len * 0.7 * k, 0.8, 2.4);
        ctx.globalAlpha = 1;
      }
    }
  }

  // ---------- rare Santa sleigh (an owl over the castle) ----------
  const SLEIGH_SCALE = 0.85;
  function drawSleigh(t, dt, W, H, dark) {
    if (reduced) return;
    if (!sleigh && t >= nextSleigh && W > 400 && settings.extras && settings.look !== 'stars' && !bigLook() && !typing && !shooting) {
      sleigh = { x: -110, y: H * (0.08 + Math.random() * 0.08), vx: (W + 230) / 660, phase: 0 };
    }
    const col = dark ? 'rgba(205,218,240,0.42)' : 'rgba(60,80,110,0.32)';

    if (sleigh) {
      const s = sleigh;
      s.x += s.vx * dt;
      s.phase += 0.09 * dt;
      const y = s.y + Math.sin(s.phase * 0.35) * 4 - (s.x / W) * 12;
      const owl = settings.look === 'castle';
      if (!owl && Math.random() < 0.6 * dt) {
        sparks.push({
          x: s.x + 3 * SLEIGH_SCALE, y: y + 23 * SLEIGH_SCALE,
          vx: -0.25 - Math.random() * 0.4, vy: 0.15 + Math.random() * 0.3,
          life: 0, max: 45 + Math.random() * 35, r: 0.5 + Math.random() * 0.9,
        });
      }
      (owl ? drawOwlShape : drawSleighShape)(s.x, y, s.phase, col);
      if (s.x > W + 120) { sleigh = null; nextSleigh = t + 30000 + Math.random() * 15000; }
    }

    for (let i = sparks.length - 1; i >= 0; i--) {
      const p = sparks[i];
      p.life += dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.life >= p.max) { sparks.splice(i, 1); continue; }
      const a = (1 - p.life / p.max) * (0.5 + 0.5 * Math.random());
      ctx.globalAlpha = a * (dark ? 0.85 : 0.6);
      ctx.fillStyle = dark ? '#ffe3a3' : '#d49a2a';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawSleighShape(ox, oy, phase, col) {
    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(SLEIGH_SCALE, SLEIGH_SCALE);
    ctx.fillStyle = col; ctx.strokeStyle = col;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';

    // sleigh body with curled front
    ctx.beginPath();
    ctx.moveTo(2, 11); ctx.lineTo(27, 12);
    ctx.quadraticCurveTo(31, 12, 31, 7); ctx.lineTo(34, 7);
    ctx.quadraticCurveTo(34, 20, 24, 20); ctx.lineTo(8, 20);
    ctx.quadraticCurveTo(2, 20, 2, 11);
    ctx.fill();
    // runner + struts
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(1, 24); ctx.lineTo(31, 24); ctx.quadraticCurveTo(37, 24, 37, 19);
    ctx.moveTo(9, 20); ctx.lineTo(9, 24); ctx.moveTo(25, 20); ctx.lineTo(25, 24);
    ctx.stroke();
    // sack, Santa, head, hat
    ctx.beginPath(); ctx.arc(8, 8, 4.8, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(19, 8.5, 4, 4.6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(20, 2.4, 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(17.8, 1.2); ctx.lineTo(22.6, 0.8); ctx.lineTo(15.5, -3.2); ctx.fill();

    // reins
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(22, 7); ctx.quadraticCurveTo(42, 13, 60, 4.5); ctx.lineTo(86, 4.5);
    ctx.stroke();

    // two reindeer, galloping
    for (const [x, off] of [[52, 0], [78, 1.4]]) {
      const g = Math.sin(phase + off);
      ctx.beginPath(); ctx.ellipse(x, 12.5, 7, 3.2, -0.08, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(x + 5, 11); ctx.lineTo(x + 8.5, 5.5); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(x + 10.4, 4.6, 2.7, 1.6, 0.25, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(x + 9, 3.4); ctx.lineTo(x + 7.6, -1.2); ctx.lineTo(x + 5.6, -2.4);
      ctx.moveTo(x + 8.1, 0.2); ctx.lineTo(x + 10, -1.4);
      ctx.moveTo(x - 6.6, 11.4); ctx.lineTo(x - 8.6, 10);
      ctx.stroke();
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x + 5, 14.5); ctx.lineTo(x + 7.5 + g * 2.5, 20.5);
      ctx.moveTo(x + 3.6, 14.8); ctx.lineTo(x + 4.6 - g * 2, 20.8);
      ctx.moveTo(x - 4.6, 14.8); ctx.lineTo(x - 7.4 - g * 2.2, 20.2);
      ctx.moveTo(x - 3.4, 15); ctx.lineTo(x - 2.6 + g * 2, 21);
      ctx.stroke();
    }
    // a faint red nose on the lead reindeer
    ctx.fillStyle = 'rgba(255,90,90,0.75)';
    ctx.beginPath(); ctx.arc(78 + 13, 5.2, 0.9, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // ---------- aurora + corner fairy lights ----------
  function lightsSvg(cls) {
    const swags = [[0, 0, 104, 1, 4], [104, 1, 190, 0, 3]]; // x1, y1, x2, y2, dip (shallow: stays off the header)
    let d = '', bulbs = '', i = 0;
    for (const [x1, y1, x2, y2, dip] of swags) {
      const cx = (x1 + x2) / 2, cy = (y1 + y2) / 2 + 2 * dip;
      d += `M${x1} ${y1} Q${cx} ${cy} ${x2} ${y2} `;
      const n = Math.round((x2 - x1) / 15);
      for (let k = 1; k < n; k++) {
        const t = k / n;
        const x = (1 - t) ** 2 * x1 + 2 * (1 - t) * t * cx + t * t * x2;
        const y = (1 - t) ** 2 * y1 + 2 * (1 - t) * t * cy + t * t * y2;
        bulbs += `<g class="cgw-bulb" style="animation-delay:${(-((i * 1.37) % 3.2)).toFixed(2)}s">` +
          `<line x1="${x.toFixed(1)}" y1="${y.toFixed(1)}" x2="${x.toFixed(1)}" y2="${(y + 2.4).toFixed(1)}"/>` +
          `<ellipse cx="${x.toFixed(1)}" cy="${(y + 4.4).toFixed(1)}" rx="1.6" ry="2.2"/></g>`;
        i++;
      }
    }
    return `<svg class="cgw-lights ${cls}" viewBox="0 0 190 30" width="190" height="30" xmlns="http://www.w3.org/2000/svg">` +
      `<path class="cgw-wire" d="${d}"/>${bulbs}</svg>`;
  }

  function showDeco() {
    if (!deco) {
      deco = document.createElement('div');
      deco.id = 'cgw-deco';
      deco.setAttribute('aria-hidden', 'true');
      deco.innerHTML = '<div class="cgw-aurora"><div class="cgw-band cgw-band-a"></div><div class="cgw-band cgw-band-b"></div></div>' +
        lightsSvg('cgw-lights-l') + lightsSvg('cgw-lights-r');
    }
    if (!deco.isConnected) {
      deco.classList.remove('cgw-on');
      document.body.appendChild(deco);
      positionDeco();
      void deco.offsetWidth;
    }
    deco.classList.add('cgw-on');
  }

  function positionDeco() {
    if (!deco) return;
    Object.assign(deco.style, {
      left: area.left + 'px', top: area.top + 'px', width: area.width + 'px', height: area.height + 'px',
    });
    deco.classList.toggle('cgw-is-light', !dark);
    deco.classList.toggle('cgw-plain', !settings.extras || settings.look !== 'village');
    deco.classList.toggle('cgw-quiet', typing);
    deco.classList.toggle('cgw-no-aurora', !!bigLook());
    deco.classList.toggle('cgw-narrow', area.width < 760); // keep the centre header clear
  }

  function hideDeco() {
    if (deco) deco.classList.remove('cgw-on');
  }

  // ---------- winter village along the bottom ----------
  // An advent calendar: one more window lights up each day until Christmas Eve.
  // Painted once on its own canvas and blended into the page, so text in front stays readable.
  const VILLAGE_SEED = 1224; // fixed, so it is the same village every day
  let village = null, villageKey = '', villageUp = false, villageSince = 0, villageS = 0;
  let town = null;           // { top, windows, chimneys, box } in canvas coords

  // Looks with a file of their own (ink.js, fireside.js, quiet.js and the four after it). Each brings size(), box() and create().
  const bigLook = () => globalThis.firstSnowLooks?.[settings.look];
  const snows = () => bigLook()?.snow !== false; // the quiet looks have no snow, cap, icicles or frost
  let sceneSeed = (Math.random() * 2 ** 31) | 0, sceneIntro = true; // the opening plays once per new chat
  let sceneLift = 0;
  // They stand in front of the page, so they stay away from anything you could click or read there.
  function sceneBlocked({ l, r, t, b }) {
    for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) {
      const el = document.elementFromPoint(area.left + l + (r - l) * (0.04 + i * 0.184), area.top + t + (b - t) * (0.04 + j * 0.23));
      if (el?.closest('a, button, input, textarea, select, li, article, form, [role="button"], [role="listitem"], [contenteditable="true"]')) return true;
    }
    return false;
  }
  // Small print along the bottom ("ChatGPT can make mistakes") stays readable: how far to stand above it.
  function smallPrint({ l, r }) {
    const bottom = area.top + area.height, seen = new Set(), range = document.createRange();
    let lift = 0;
    for (const up of [10, 22, 36]) for (let x = area.left + l + 6; x < area.left + r; x += 26) {
      const el = document.elementFromPoint(x, bottom - up);
      if (!el || seen.has(el)) continue;
      seen.add(el);
      for (const n of el.childNodes) {
        if (n.nodeType !== 3 || !n.data.trim()) continue;
        range.selectNodeContents(n);
        const b = range.getBoundingClientRect();
        if (b.height && b.right > area.left + l && b.left < area.left + r && b.top > bottom - 70) lift = Math.max(lift, Math.ceil(bottom - b.top + 5));
      }
    }
    return lift;
  }
  function createScene(W, H, S, now) {
    const scene = bigLook().create({
      W, H, S, dark, reduced, now, seed: sceneSeed, lit: windowsLit(now),
      intro: sceneIntro && !typing && !reduced, start: performance.now(),
    });
    sceneIntro = false;
    const d = Math.min(devicePixelRatio || 1, 2);
    village.width = W * d; village.height = (H - scene.top) * d; // H is where the scene stands
    const g = village.getContext('2d');
    g.setTransform(d, 0, 0, d, 0, 0);
    town = { kind: 'scene', top: scene.top, box: scene.box, scene, g, painted: false };
  }

  function windowsLit(d = new Date()) {
    if (d.getMonth() === 11) return Math.min(24, d.getDate());
    if (d.getMonth() === 0 && d.getDate() <= 6) return 24;
    return 6; // a quiet village the rest of the year
  }

  function horizonGlow(h) {
    if (h >= 16 && h < 18.5) return ['dusk', '198,100,132', 0.3];
    if (h >= 7 && h < 9) return ['dawn', '228,142,158', 0.26];
    if (h >= 9 && h < 16) return ['day', '104,150,190', 0.22];
    return ['night', '46,82,150', 0.28];
  }

  function updateVillage() {
    const pr = pill && pill.getBoundingClientRect();
    const W = area.width, H = area.height;
    // Only uses the empty space well below the composer and its suggestions.
    const room = pr ? area.top + H - pr.bottom : 0;
    const look = bigLook();
    let base = H;
    if (look && !covered) sceneLift = smallPrint(look.box(W, H, look.size(W, H, room)));
    if (look) base = H - sceneLift;
    let S = Math.round(look ? look.size(W, base, room - sceneLift) : Math.min(230, H * 0.22, room - 130));
    // A long prompt makes the composer grow: hold still while typing, step aside if it gets close.
    if (typing && villageUp) S = room - 20 >= villageS ? villageS : 0;
    villageS = S;
    if (look && S >= 105 && !covered && sceneBlocked(look.box(W, base, S))) S = 0;
    if (!settings.scene || S < 105 || W < 480) {
      villageUp = false; town = null;
      if (village) village.classList.remove('cgw-on');
      return;
    }
    const now = new Date(), glow = horizonGlow(now.getHours() + now.getMinutes() / 60);
    const key = `${W}x${H}x${S}:${dark}:${settings.look}:${look ? `${now.getDate()}:${sceneSeed}:${base}` : glow[0]}`;
    if (!village) {
      village = document.createElement('canvas');
      village.id = 'cgw-village';
      village.setAttribute('aria-hidden', 'true');
    }
    if (key !== villageKey || !town) {
      const paint = { castle: paintCastle, stars: paintStars }[settings.look] || paintVillage;
      if (look) createScene(W, base, S, now);
      else paint(W, H, S, glow);
      villageKey = key;
    }
    Object.assign(village.style, {
      left: area.left + 'px', top: area.top + town.top + 'px', width: W + 'px', height: (look ? base : H) - town.top + 'px',
    });
    village.classList.toggle('cgw-is-light', !dark);
    village.classList.toggle('cgw-quiet', typing);
    village.classList.toggle('cgw-solid', !!look?.solid);
    village.classList.toggle('cgw-scene', !!look);
    if (!village.isConnected) { document.body.appendChild(village); void village.offsetWidth; }
    if (!villageUp) { villageUp = true; villageSince = performance.now(); }
    village.classList.add('cgw-on');
  }

  function paintVillage(W, H, S, [, glowRgb, glowA]) {
    const SH = Math.round(S * 1.5), top = H - SH, s = Math.max(0.75, Math.min(1.35, S / 170));
    const d = Math.min(devicePixelRatio || 1, 2), rand = seeded(VILLAGE_SEED);
    village.width = W * d; village.height = SH * d;
    const g = village.getContext('2d');
    g.setTransform(d, 0, 0, d, 0, 0);
    const c = dark
      ? { far: ['#1a2940', '#0b1320'], mid: ['#263a57', '#101b2c'], near: ['#36506f', '#152236'],
          pine: '#0c1726', frosted: '#3b5574', wall: '#42353a', roof: '#7f9cbf', pane: '#1d181c' }
      : { far: ['#dbe6f1', '#eef3f9'], mid: ['#d3e0ed', '#eaf1f8'], near: ['#e2ebf5', '#f3f7fb'],
          pine: '#9fb5c8', frosted: '#dfe9f3', wall: '#cdb9ae', roof: '#a3bbd4', pane: '#a08d84' };
    const p = Array.from({ length: 8 }, () => rand() * 6.28);
    const midY = (x) => SH - S * 0.5 + S * 0.055 * Math.sin(x / 210 + p[0]) + S * 0.025 * Math.sin(x / 83 + p[1]);
    const nearY = (x) => SH - S * 0.2 + S * 0.07 * Math.sin(x / 260 + p[2]) + S * 0.02 * Math.sin(x / 97 + p[3]);

    // glow behind the mountains, by the clock: dusk, night, dawn, day
    const gl = g.createLinearGradient(0, 0, 0, SH * 0.75);
    gl.addColorStop(0, `rgba(${glowRgb},0)`);
    gl.addColorStop(1, `rgba(${glowRgb},${dark ? glowA : glowA * 0.5})`);
    g.fillStyle = gl;
    g.fillRect(0, 0, W, SH);

    const fillLand = (f, [a, b], y0, stepX = 6) => {
      g.beginPath(); g.moveTo(0, SH);
      for (let x = 0; x <= W + stepX; x += stepX) g.lineTo(x, f(x));
      g.lineTo(W, SH); g.closePath();
      const grad = g.createLinearGradient(0, y0, 0, SH);
      grad.addColorStop(0, a); grad.addColorStop(1, b);
      g.fillStyle = grad; g.fill();
    };
    // mountains: uneven ridges with snow on the peaks
    const ridge = [[-40, SH - S * 0.6]];
    while (ridge.at(-1)[0] < W + 40) {
      const high = ridge.length % 2, big = rand() ** 2;
      ridge.push([ridge.at(-1)[0] + (38 + rand() * 62 + big * 40) * s, SH - S * (high ? 0.7 + big * 0.3 : 0.52 + rand() * 0.14)]);
    }
    g.beginPath(); g.moveTo(-40, SH);
    for (const [rx, ry] of ridge) g.lineTo(rx, ry);
    g.lineTo(W + 200, SH); g.closePath();
    const rock = g.createLinearGradient(0, SH - S, 0, SH - S * 0.4);
    rock.addColorStop(0, c.far[0]); rock.addColorStop(1, c.far[1]);
    g.fillStyle = rock; g.fill();
    g.fillStyle = c.frosted;
    for (let i = 1; i < ridge.length - 1; i += 2) {
      const [a, b, e] = [ridge[i - 1], ridge[i], ridge[i + 1]], on = (q, k) => [b[0] + (q[0] - b[0]) * k, b[1] + (q[1] - b[1]) * k];
      const l = on(a, 0.3), r = on(e, 0.42), dip = (l[1] + r[1]) / 2;
      g.globalAlpha = dark ? 0.5 : 0.9;
      g.beginPath(); g.moveTo(...b); g.lineTo(...r);
      g.lineTo(b[0] + (r[0] - b[0]) * 0.45, dip - S * 0.035); g.lineTo(b[0] + (r[0] - b[0]) * 0.1, dip + S * 0.015);
      g.lineTo(b[0] + (l[0] - b[0]) * 0.5, dip - S * 0.03); g.lineTo(...l);
      g.fill();
    }
    g.globalAlpha = 1;

    const pine = (x, y, h) => {
      for (let k = 0; k < 3; k++) {
        const ty = y - h + k * h * 0.24, by = ty + h * 0.46, w = h * (0.15 + k * 0.075);
        g.fillStyle = c.pine;
        g.beginPath(); g.moveTo(x, ty); g.lineTo(x + w, by); g.lineTo(x - w, by); g.fill();
        g.fillStyle = c.frosted; // snow on the side facing the moon
        g.beginPath(); g.moveTo(x, ty); g.lineTo(x + w, by); g.lineTo(x + w * 0.3, by - h * 0.07); g.fill();
      }
    };
    const houses = [2, 3, 2, 3, 0, 2, 3, 3, 3]; // windows per house; 0 is the church, which has 3
    const widths = houses.map((n) => (n ? 10 + n * 4.5 + rand() * 3 : 22) * s);
    const townW = widths.reduce((a, b) => a + b + 9 * s, 0);
    const x0 = Math.max(16, Math.min(W * 0.14, W - townW - 170));

    for (let x = rand() * 20; x < W; x += (14 + rand() * 46) * s) { // forest behind the village
      if (x > x0 - 6 && x < x0 + townW && rand() < 0.6) continue;
      pine(x, midY(x) + 3, (15 + rand() * 15) * s);
    }
    fillLand(midY, c.mid, SH - S * 0.58);

    const windows = [], chimneys = [];
    let x = x0, tower = null;
    houses.forEach((n, i) => {
      const w = widths[i], h = (n ? 13 + rand() * 4 : 17) * s, y = midY(x + w / 2) + (6 + rand() * 7) * s;
      const pane = (px, py, pw = 2.6 * s, ph = 3.4 * s) => {
        g.fillStyle = c.pane; g.fillRect(px, py, pw, ph);
        return { x: px, y: py + top, w: pw, h: ph };
      };
      if (n && i % 3 === 1) {
        g.fillStyle = c.wall; g.fillRect(x + w * 0.68, y - h - 11 * s, 3 * s, 9 * s);
        chimneys.push({ x: x + w * 0.68 + 1.5 * s, y: y - h - 12 * s + top });
      }
      g.fillStyle = c.wall; g.fillRect(x, y - h, w, h + 3);
      const rh = (n ? 10 : 12) * s; // snowy roof
      g.fillStyle = c.roof;
      g.beginPath(); g.moveTo(x - 1.5 * s, y - h + 1); g.lineTo(x + w / 2, y - h - rh); g.lineTo(x + w + 1.5 * s, y - h + 1); g.fill();
      g.beginPath(); g.ellipse(x + w / 2, y + 3, w * 0.62, 2.6 * s, 0, 0, Math.PI * 2); g.fill(); // snow banked against the walls
      if (n) {
        for (let k = 0; k < n; k++) windows.push(pane(x + (w / n) * (k + 0.5) - 1.3 * s, y - h * 0.68));
      } else {
        const tw = 8.5 * s, th = 29 * s, tx = x + w - tw * 0.6;
        g.fillStyle = c.wall; g.fillRect(tx, y - th, tw, th + 3);
        g.fillStyle = c.roof;
        g.beginPath(); g.moveTo(tx - 1.2 * s, y - th); g.lineTo(tx + tw / 2, y - th - 17 * s); g.lineTo(tx + tw + 1.2 * s, y - th); g.fill();
        windows.push(pane(x + w * 0.16, y - h * 0.72, 2.6 * s, 5.5 * s), pane(x + w * 0.46, y - h * 0.72, 2.6 * s, 5.5 * s));
        tower = pane(tx + tw / 2 - 1.7 * s, y - th + 5 * s, 3.4 * s, 5.5 * s);
      }
      x += w + 9 * s;
    });
    for (let i = windows.length - 1; i > 0; i--) { // light them in a scattered order…
      const j = Math.floor(rand() * (i + 1));
      [windows[i], windows[j]] = [windows[j], windows[i]];
    }
    windows.push(tower); // …and the church tower last, on the 24th

    for (let px = rand() * 60; px < W; px += (60 + rand() * 120) * s) pine(px, nearY(px) + 4, (26 + rand() * 20) * s);
    fillLand(nearY, c.near, SH - S * 0.28);

    town = { top, s, windows, chimneys, box: { l: x0 - 10, r: x0 + townW, t: H - S * 0.85, b: H - S * 0.22 } };
  }

  let glowSprite = null;
  function getGlow() {
    if (!glowSprite) {
      glowSprite = document.createElement('canvas');
      glowSprite.width = glowSprite.height = 48;
      const g = glowSprite.getContext('2d'), grad = g.createRadialGradient(24, 24, 0, 24, 24, 24);
      grad.addColorStop(0, 'rgba(255,190,96,0.75)');
      grad.addColorStop(0.35, 'rgba(255,170,70,0.22)');
      grad.addColorStop(1, 'rgba(255,160,60,0)');
      g.fillStyle = grad; g.fillRect(0, 0, 48, 48);
    }
    return glowSprite;
  }

  function drawVillageLife(t, fade, dt, composer) {
    if (!town) return;
    if (town.kind === 'stars') return drawConstellation(t, fade);
    if (town.scene) {
      if (!town.painted) { // only while the opening runs; after that the picture stands still
        town.g.clearRect(0, 0, area.width, area.height - town.top);
        town.painted = town.scene.paint(town.g, t);
      }
      return town.scene.live(ctx, t, dt, { fade: 1 - 0.3 * hush, typed: typedChars, composer, calm: calmAt, moon: moonAt });
    }
    const { s, windows, chimneys, water } = town, { crisp } = getSprites(), glow = getGlow();
    for (const ch of chimneys) for (let i = 0; i < 16; i++) { // smoke
      const k = (t / 11000 + i / 16) % 1;
      const r = (1.3 + k * 5.5) * s;
      ctx.globalAlpha = (dark ? 0.085 : 0.16) * (1 - k) * Math.min(1, k * 8) * fade;
      ctx.drawImage(crisp, ch.x + (k * 14 + Math.sin(k * 7 + ch.x) * 2.5) * s - r, ch.y - k * 38 * s - r, r * 2, r * 2);
    }
    const lit = windowsLit();
    for (let i = 0; i < lit; i++) { // they come on one after another, then flicker a little
      const on = reduced ? 1 : Math.max(0, Math.min(1, (t - villageSince - 900 - i * 150) / 450));
      if (!on) break;
      const w = windows[i], a = on * fade * (0.9 + 0.1 * Math.sin(t / (520 + i * 37) + i * 2));
      const R = town.glow || 11 * s;
      ctx.globalAlpha = a * (dark ? 0.8 : 0.5);
      ctx.drawImage(glow, w.x + w.w / 2 - R, w.y + w.h / 2 - R, R * 2, R * 2);
      ctx.globalAlpha = a;
      ctx.fillStyle = dark ? '#ffd694' : '#f3a83b';
      if (!w.arch) { ctx.fillRect(w.x, w.y, w.w, w.h); continue; }
      ctx.beginPath(); ctx.roundRect(w.x, w.y, w.w, w.h, [w.w / 2, w.w / 2, 0, 0]); ctx.fill();
      // its reflection, wavering on the lake
      const ry = water + (water - w.y - w.h) * 0.22 + 3, sway = reduced ? 0 : Math.sin(t / 700 + i * 1.3) * 1.6;
      ctx.globalAlpha = a * (dark ? 0.3 : 0.25);
      ctx.fillRect(w.x - 1 + sway, ry, w.w + 2, 1.3);
      ctx.fillRect(w.x - sway, ry + 4, w.w, 1);
    }
    ctx.globalAlpha = 1;
  }

  function sceneCanvas(W, H, S) {
    const SH = Math.round(S * 1.5), d = Math.min(devicePixelRatio || 1, 2);
    village.width = W * d; village.height = SH * d;
    const g = village.getContext('2d');
    g.setTransform(d, 0, 0, d, 0, 0);
    return { g, SH, top: H - SH };
  }

  // ---------- look: a school of wizardry on a crag above a lake ----------
  // Same advent calendar: 24 windows, the highest turret last.
  function paintCastle(W, H, S) {
    const { g, SH, top } = sceneCanvas(W, H, S), u = S / 175, rand = seeded(VILLAGE_SEED);
    const water = SH - S * 0.2; // lake surface
    const x0 = Math.round(W - Math.max(20, W * 0.06) - 285 * u);
    const X = (x) => x0 + x * u, Y = (y) => water - y * u; // castle units, measured up from the lake
    const c = dark
      ? { far: '#111c2e', rock: ['#2c415f', '#142136'], wall: '#33476a', lit: '#425a80', roof: '#1d2b45',
          snow: '#8ea8c8', pane: '#131926', lake: '64,100,150', pine: '#152338' }
      : { far: '#e4ecf5', rock: ['#c9d7e7', '#e4ecf6'], wall: '#c3cfdf', lit: '#d3ddea', roof: '#8ea2bc',
          snow: '#f4f8fc', pane: '#7f8da3', lake: '130,165,205', pine: '#a9bccd' };
    const fill = (color, points) => {
      g.fillStyle = color;
      g.beginPath();
      points.forEach(([x, y], i) => (i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y))));
      g.fill();
    };
    const box = (color, x, y, w, h) => { g.fillStyle = color; g.fillRect(X(x), Y(y + h), w * u, h * u); };
    const pine = (x, h) => {
      for (let k = 0; k < 3; k++) {
        const y = water - h * (1 - k * 0.24), w = h * (0.13 + k * 0.06);
        g.fillStyle = c.pine;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y + h * 0.5); g.lineTo(x - w, y + h * 0.5); g.fill();
      }
    };

    // one low, distant shore, and a few pines at its far end
    g.fillStyle = c.far;
    g.beginPath(); g.moveTo(0, water);
    for (let x = 0; x <= W + 8; x += 8) g.lineTo(x, water - (15 + 9 * Math.sin(x / 190 + 1) + 5 * Math.sin(x / 61)) * u);
    g.lineTo(W, water); g.fill();
    for (const [at, h] of [[0.05, 24], [0.068, 34], [0.09, 20], [0.102, 27]]) if (W * at < X(-150)) pine(W * at, h * u);

    // the long bridge to the gatehouse
    g.fillStyle = c.wall;
    g.beginPath();
    g.moveTo(X(-118), Y(38)); g.lineTo(X(20), Y(38)); g.lineTo(X(20), Y(0));
    for (let x = -4; x >= -100; x -= 24) {
      g.lineTo(X(x + 9), Y(0)); g.lineTo(X(x + 9), Y(17));
      g.arc(X(x), Y(17), 9 * u, 0, Math.PI, true);
      g.lineTo(X(x - 9), Y(0));
    }
    g.lineTo(X(-118), Y(0)); g.fill();
    box(c.snow, -118, 38, 138, 1.6);

    const windows = [];
    const pane = (cx, y, w = 3.6, h = 7.5) => {
      const p = { x: X(cx - w / 2), y: Y(y + h), w: w * u, h: h * u };
      g.fillStyle = c.pane;
      g.beginPath(); g.roundRect(p.x, p.y, p.w, p.h, [p.w / 2, p.w / 2, 0, 0]); g.fill();
      windows.push({ ...p, y: p.y + top, arch: true });
    };
    // wall, a ledge, then a steep flared roof with snow on the moonlit side
    const spire = (cx, w, base, wallTop, roof) => {
      box(c.wall, cx - w / 2, base, w, wallTop - base);
      box(c.lit, cx + w * 0.12, base, w * 0.38, wallTop - base);
      box(c.lit, cx - w / 2 - 1.5, wallTop - 3, w + 3, 3);
      const r = w / 2 + 3, tip = wallTop + roof;
      const cone = (color, from) => {
        g.fillStyle = color;
        g.beginPath();
        g.moveTo(X(cx), Y(tip));
        g.quadraticCurveTo(X(cx + r * 0.3), Y(wallTop + roof * 0.3), X(cx + r), Y(wallTop));
        g.lineTo(X(cx + from), Y(wallTop));
        if (from < 0) g.quadraticCurveTo(X(cx - r * 0.3), Y(wallTop + roof * 0.3), X(cx), Y(tip));
        g.fill();
      };
      cone(c.roof, -r);
      g.globalAlpha = 0.55; cone(c.snow, r * 0.3); g.globalAlpha = 1;
      box(c.snow, cx - 0.4, tip - 1, 0.8, 7);
    };

    spire(124, 24, 20, 132, 38);                  // the great tower
    for (const [x, y] of [[119, 114], [129, 114], [124, 96], [119, 74], [129, 74]]) pane(x, y);
    spire(146, 13, 20, 106, 26);
    pane(146, 88); pane(146, 66);
    spire(198, 16, 20, 108, 32);
    for (const y of [92, 72, 52]) pane(198, y);
    spire(222, 14, 8, 68, 22);
    pane(222, 50);

    box(c.wall, 154, 20, 32, 64);                 // square keep with battlements
    for (let x = 154; x < 186; x += 7) { box(c.wall, x, 84, 4, 6); box(c.snow, x, 90, 4, 1.4); }
    for (const [x, y] of [[163, 66], [177, 66], [163, 50], [177, 50]]) pane(x, y);

    box(c.wall, 44, 20, 70, 64);                  // great hall
    fill(c.roof, [[40, 84], [55, 112], [103, 112], [118, 84]]);
    fill(c.snow, [[55, 112], [103, 112], [106, 107], [90, 108.5], [74, 106], [61, 108], [52, 106]]);
    for (const x of [44, 114]) { box(c.lit, x - 3, 20, 6, 70); fill(c.snow, [[x - 3.5, 90], [x, 106], [x + 3.5, 90]]); }
    for (let x = 55; x <= 103; x += 12) pane(x, 54, 4.6, 19);

    spire(32, 18, 20, 94, 30);
    pane(32, 74); pane(32, 55);
    spire(-118, 16, 0, 58, 24);                   // gatehouse
    pane(-118, 40);

    for (let i = windows.length - 1; i > 0; i--) { // light them in a scattered order…
      const j = Math.floor(rand() * (i + 1));
      [windows[i], windows[j]] = [windows[j], windows[i]];
    }
    spire(138, 9, 112, 146, 24);                   // …and the highest turret last, on the 24th
    fill(c.wall, [[133.5, 114], [142.5, 114], [134, 104]]);
    pane(138, 133);

    // the crag, hiding the feet of the towers
    const crag = [[-20, 0], [-4, 16], [14, 38], [34, 45], [76, 42], [112, 47], [142, 42], [188, 39], [204, 28], [220, 16], [244, 14], [266, 5], [290, 0]];
    const rock = g.createLinearGradient(0, Y(48), 0, water);
    rock.addColorStop(0, c.rock[0]); rock.addColorStop(1, c.rock[1]);
    fill(rock, crag);
    g.strokeStyle = c.snow; g.globalAlpha = 0.6; g.lineWidth = 1.5 * u; g.lineJoin = 'round';
    g.beginPath(); crag.forEach(([x, y], i) => (i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y)))); g.stroke();
    g.globalAlpha = 0.28; g.lineWidth = u;
    for (const [x, y] of [[20, 32], [52, 34], [96, 30], [132, 33], [170, 28], [214, 14], [68, 20], [150, 16]]) {
      g.beginPath(); g.moveTo(X(x), Y(y)); g.lineTo(X(x + 7), Y(y - 9)); g.lineTo(X(x + 5), Y(y - 17)); g.stroke();
    }
    g.globalAlpha = 1;
    for (const [x, h] of [[-12, 22], [2, 30], [240, 28], [254, 40], [270, 24]]) pine(X(x), h * u);

    // lake
    const lake = g.createLinearGradient(0, water, 0, SH);
    lake.addColorStop(0, `rgba(${c.lake},0.26)`); lake.addColorStop(1, `rgba(${c.lake},0.05)`);
    g.fillStyle = lake; g.fillRect(0, water, W, SH - water);
    g.fillStyle = `rgba(${c.lake},0.55)`; g.fillRect(0, water, W, 1);
    for (let i = 0; i < W / 18; i++) g.fillRect(rand() * W, water + 4 + rand() ** 1.5 * (SH - water - 6), 6 + rand() * 22, 1);

    town = {
      kind: 'castle', top, s: u, windows, chimneys: [], glow: 8.5 * u, water: water + top,
      box: { l: X(-130), r: X(290), t: top + Y(172), b: H - 4 },
    };
  }

  // ---------- look: a reindeer among the stars ----------
  // One star a day; the lines draw it in, antlers last.
  const DEER = [ // in the order they light: [x, y]
    [18, 76], [30, 86], [58, 94], [74, 116], [70, 144], [72, 172], [44, 122], [50, 148], // head, chest, front legs
    [128, 116], [156, 106], [170, 138], [160, 172], [154, 78], [170, 64], [120, 86], [86, 82], // hind leg, back
    [56, 52], [78, 55], [38, 60], [60, 32], [38, 22], [80, 17], [66, -2], [104, 10], // head, antlers
  ];
  const DEER_LINKS = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [3, 6], [6, 7], [3, 8], [8, 9], [9, 10], [10, 11], [9, 12],
    [12, 13], [12, 14], [14, 15], [15, 16], [16, 17], [16, 18], [0, 18], [16, 19], [19, 20], [19, 21], [21, 22], [21, 23]];

  function paintStars(W, H, S) {
    const { g, SH, top } = sceneCanvas(W, H, S), rand = seeded(VILLAGE_SEED);
    const k = (S * 1.2) / 175;
    const x0 = W - Math.max(36, W * 0.06) - 152 * k, y0 = H - 172 * k - 34;
    g.fillStyle = dark ? '#c9dcff' : '#6d86ad';
    for (let i = 0; i < W / 22; i++) { // a few far stars, so the deer has a sky to stand in
      g.globalAlpha = 0.08 + rand() * 0.22;
      const r = 0.4 + rand() * 0.8;
      g.beginPath(); g.arc(rand() * W, SH * (0.15 + rand() * 0.85), r, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
    const stars = DEER.map(([x, y]) => ({ x: x0 + (x - 18) * k, y: y0 + y * k }));
    town = { kind: 'stars', top, s: k, stars, box: { l: x0 - 14, r: x0 + 152 * k + 14, t: y0 - 16, b: y0 + 172 * k + 14 } };
  }

  function drawConstellation(t, fade) {
    const { s, stars } = town, lit = windowsLit();
    const on = (i) => i >= lit ? 0 : reduced ? 1 : Math.max(0, Math.min(1, (t - villageSince - 900 - i * 150) / 450));
    const [line, core] = dark ? ['170,198,255', '#f2f6ff'] : ['76,108,160', '#4c6ca0'];
    ctx.lineWidth = 1;
    ctx.strokeStyle = `rgb(${line})`;
    ctx.globalAlpha = 0.45 * fade;
    ctx.beginPath();
    for (const [a, b] of DEER_LINKS) { // each line grows from the older star to the newer one
      const k = on(b);
      if (!k || !on(a)) continue;
      const p = stars[a], q = stars[b], dx = q.x - p.x, dy = q.y - p.y;
      const gap = 5 / Math.hypot(dx, dy), end = gap + (1 - 2 * gap) * k;
      ctx.moveTo(p.x + dx * gap, p.y + dy * gap);
      ctx.lineTo(p.x + dx * end, p.y + dy * end);
    }
    ctx.stroke();

    stars.forEach((p, i) => {
      const k = on(i), crown = i === stars.length - 1; // the 24th, at the tip of the antlers
      const twinkle = reduced ? 1 : 0.82 + 0.18 * Math.sin(t / (600 + (i % 7) * 90) + i * 2.4);
      const color = crown && k ? (dark ? '#ffe2a0' : '#d99a2b') : core;
      const r = (crown ? 3 : i % 5 === 0 ? 2.3 : 1.7) * Math.sqrt(s);
      if (k) {
        const R = (crown ? 17 : 8) * s;
        ctx.globalAlpha = k * twinkle * fade * (crown ? 0.9 : 0.3);
        if (crown) ctx.drawImage(getGlow(), p.x - R, p.y - R, R * 2, R * 2);
        else { ctx.fillStyle = `rgb(${line})`; ctx.beginPath(); ctx.arc(p.x, p.y, R * 0.5, 0, Math.PI * 2); ctx.fill(); }
      }
      ctx.beginPath();
      if (!k) { // not yet: a small ring, so the shape to come is just visible
        ctx.globalAlpha = 0.45 * fade;
        ctx.strokeStyle = `rgb(${line})`;
        ctx.arc(p.x, p.y, 2.2, 0, Math.PI * 2); ctx.stroke();
        return;
      }
      ctx.globalAlpha = twinkle * (0.35 + 0.65 * k) * fade;
      ctx.fillStyle = color;
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
      if (crown && k) { // four-point sparkle
        const long = 13 * s * twinkle;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - long); ctx.quadraticCurveTo(p.x, p.y, p.x + long * 0.7, p.y);
        ctx.quadraticCurveTo(p.x, p.y, p.x, p.y + long); ctx.quadraticCurveTo(p.x, p.y, p.x - long * 0.7, p.y);
        ctx.quadraticCurveTo(p.x, p.y, p.x, p.y - long);
        ctx.fill();
      }
    });
    ctx.globalAlpha = 1;
  }

  // ---------- castle look: floating candles in the margins beside the composer ----------
  const CANDLES = [ // side (0 left, 1 right), across the margin, down the sky, length
    [0, 0.12, 0.2, 17], [0, 0.42, 0.62, 12], [0, 0.66, 0.08, 10], [0, 0.86, 0.45, 15], [0, 0.22, 0.98, 11], [0, 0.6, 0.88, 14],
    [1, 0.2, 0.72, 14], [1, 0.55, 0.95, 11], [1, 0.82, 0.55, 17], [1, 0.9, 0.1, 10],
  ];
  function drawCandles(t, W, H, composer, fade) {
    if (!composer) return;
    const margins = [[0, composer.l], [composer.r, W]], glow = getGlow();
    CANDLES.forEach(([side, across, down, len], i) => {
      const [a, b] = margins[side];
      if (b - a < 90) return;
      const x = a + 30 + across * (b - a - 60);
      const y = 84 + down * H * 0.36 + (reduced ? 0 : Math.sin(t / 1400 + i * 1.7) * 5);
      if (moonAt && Math.hypot(x - moonAt.x, y - moonAt.y) < 70) return;
      const flicker = reduced ? 1 : 0.86 + 0.14 * Math.sin(t / 90 + i * 5) * Math.sin(t / 233 + i);
      ctx.globalAlpha = 0.6 * flicker * fade;
      ctx.drawImage(glow, x - 18, y - 22, 36, 36);
      ctx.globalAlpha = 0.6 * fade;
      ctx.fillStyle = dark ? '#e9dfc8' : '#b7a586';
      ctx.beginPath(); ctx.roundRect(x - 1.7, y, 3.4, len, 1.2); ctx.fill();
      ctx.globalAlpha = 0.95 * fade;
      ctx.fillStyle = dark ? '#ffd58a' : '#e8932f';
      ctx.beginPath();
      ctx.moveTo(x, y - 8 * flicker);
      ctx.quadraticCurveTo(x + 3, y - 2.5, x, y - 1);
      ctx.quadraticCurveTo(x - 3, y - 2.5, x, y - 8 * flicker);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
  }

  // ---------- castle look: an owl with a letter, in place of the sleigh ----------
  function drawOwlShape(ox, oy, phase, col) {
    const flap = Math.sin(phase * 2.2);
    ctx.save();
    ctx.translate(ox, oy);
    ctx.fillStyle = col;
    for (const [dx, lift] of [[5, flap * 0.7], [0, flap]]) { // far wing, near wing
      ctx.beginPath();
      ctx.moveTo(dx + 4, -1);
      ctx.quadraticCurveTo(dx, -6 - 14 * lift, dx - 20, -3 - 19 * lift);
      ctx.quadraticCurveTo(dx - 15, -4 - 9 * lift, dx - 12, -1 - 6 * lift);
      ctx.quadraticCurveTo(dx - 9, -2 - 3 * lift, dx - 6, 3);
      ctx.fill();
    }
    ctx.beginPath(); ctx.ellipse(0, 1, 10, 5.5, -0.12, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(10, -2, 5.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(6, -5); ctx.lineTo(6.5, -10); ctx.lineTo(10, -6.5); ctx.lineTo(13.5, -10); ctx.lineTo(14, -5); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(-17, 4); ctx.lineTo(-8, 5); ctx.fill();
    ctx.fillStyle = 'rgba(255,200,110,0.9)';
    ctx.fillRect(9.5, -3.5, 1.6, 1.6); ctx.fillRect(13, -3.5, 1.4, 1.6);
    // the letter, held underneath
    ctx.fillStyle = 'rgba(240,228,198,0.75)';
    ctx.fillRect(-4, 8, 12, 8);
    ctx.strokeStyle = 'rgba(110,90,70,0.7)';
    ctx.lineWidth = 0.7;
    ctx.beginPath(); ctx.moveTo(-4, 8); ctx.lineTo(2, 12.5); ctx.lineTo(8, 8); ctx.stroke();
    ctx.fillStyle = 'rgba(190,60,60,0.85)'; // wax seal
    ctx.beginPath(); ctx.arc(2, 12.6, 1.2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // ---------- the moon, in tonight's real phase (dark mode, 4pm to 8am) ----------
  let moon = null, moonKey = '', moonAt = null;
  function drawMoon(W, H, fade, composer) {
    const now = new Date(), h = now.getHours();
    moonAt = null;
    if (!settings.scene || !dark || W < 760 || (h >= 8 && h < 16) || bigLook()?.moon === false) return;
    let p = ((now - Date.UTC(2000, 0, 6, 18, 14)) / 864e5 / 29.530588853) % 1; // 0 new, 0.5 full
    if (p < 0) p += 1;
    if (moonKey !== p.toFixed(2)) { moonKey = p.toFixed(2); moon = paintMoon(p); }
    let x = W * 0.8;
    const y = H * 0.17, c = composer;
    // A project page has its composer near the top: move into the margin beside it, or stay away.
    if (c && x > c.l - 40 && x < c.r + 40 && y > c.t - 50 && y < c.b + 40) {
      if (W - c.r < 80) return;
      x = (c.r + W) / 2;
    }
    ctx.globalAlpha = fade;
    ctx.drawImage(moon, x - 80, y - 80, 160, 160);
    moonAt = { x, y };
    ctx.globalAlpha = 1;
  }

  function paintMoon(p) {
    const c = document.createElement('canvas'), r = 19;
    c.width = c.height = 320;
    const g = c.getContext('2d');
    g.setTransform(2, 0, 0, 2, 160, 160);
    const k = Math.cos(2 * Math.PI * p), bright = (1 - k) / 2; // lit fraction
    const halo = g.createRadialGradient(0, 0, r * 0.8, 0, 0, 78);
    halo.addColorStop(0, `rgba(190,212,255,${0.06 + 0.16 * bright})`);
    halo.addColorStop(0.35, `rgba(170,198,255,${0.02 + 0.04 * bright})`);
    halo.addColorStop(1, 'rgba(160,190,255,0)');
    g.fillStyle = halo; g.fillRect(-80, -80, 160, 160);
    g.fillStyle = '#10161f'; // the unlit side, faintly visible
    g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill();
    if (p > 0.5) g.scale(-1, 1); // waning: lit from the left
    g.beginPath();
    g.arc(0, 0, r, -Math.PI / 2, Math.PI / 2);
    g.ellipse(0, 0, Math.abs(k) * r, r, 0, Math.PI / 2, -Math.PI / 2, k > 0);
    g.closePath(); g.clip();
    const face = g.createRadialGradient(5, -5, 2, 0, 0, r * 1.2);
    face.addColorStop(0, '#fffdf2'); face.addColorStop(1, '#d5dae3');
    g.fillStyle = face; g.fillRect(-r, -r, r * 2, r * 2);
    g.fillStyle = 'rgba(138,150,172,0.28)';
    for (const [x, y, q] of [[-5, -7, 5], [4, -3, 4], [8, 5, 3], [-3, 6, 4.5], [10, -8, 2.2]]) {
      g.beginPath(); g.arc(x, y, q, 0, Math.PI * 2); g.fill();
    }
    return c;
  }

  // ---------- things you can click ----------
  // Listens only; clicks always reach the page, and buttons and text are left alone.
  function play(e) {
    if (!active || covered || e.button || e.target.closest?.('a, button, input, textarea, select, label, summary, form, dialog, nav, aside, [role="button"], [role="dialog"], [role="menu"], [contenteditable="true"]')) return;
    if (String(getSelection())) return;
    const x = e.clientX - area.left, y = e.clientY - area.top;
    if (x < 0 || y < 0 || x > area.width || y > area.height) return;
    if (treeUp) {
      const r = tree.getBoundingClientRect();
      if (e.clientX > r.left + 10 && e.clientX < r.right - 10 && e.clientY > r.top) return shakeTree(r);
    }
    if (town?.scene) {
      const did = town.scene.click(x, y, performance.now());
      if (did === 'again') { // paint a new one
        sceneSeed = (Math.random() * 2 ** 31) | 0; sceneIntro = true;
        return updateVillage();
      }
      if (did) return did.text && say(did.text, {
        x: Math.max(area.left + 150, Math.min(innerWidth - 170, area.left + did.x)), bottom: innerHeight - area.top - did.y,
      });
    } else if (town && x > town.box.l && x < town.box.r && y > town.box.t && y < town.box.b) {
      const now = new Date(), lit = windowsLit(now), left = 24 - now.getDate();
      villageSince = performance.now() - 700; // light them all again
      if (now.getMonth() !== 11) return;
      const at = { // just above the rooftops
        x: Math.min(innerWidth - 170, area.left + Math.max(180, (town.box.l + town.box.r) / 2)),
        bottom: innerHeight - area.top - town.box.t + 12,
      };
      const what = town.kind === 'stars' ? 'stars' : 'windows';
      return say(left > 0 ? `${lit} of 24 ${what} lit. ${left} ${left === 1 ? 'day' : 'days'} to Christmas Eve`
        : left === 0 ? `All 24 ${what} lit. It’s Christmas Eve` : `All 24 ${what} lit. Merry Christmas`, at);
    }
    gust(x, y);
  }

  function gust(x, y) {
    if (reduced) return;
    for (const f of flakes) {
      const dx = f.x - x, dy = f.y - y, d = Math.hypot(dx, dy) || 1;
      if (d > 360) continue;
      const push = (1 - d / 360) ** 1.5 * 9;
      f.gx = (f.gx || 0) + (dx / d) * push;
      f.gy = (f.gy || 0) + (dy / d) * push;
    }
    scatter(x, y, 26, 2.6);
  }
  function scatter(x, y, n, speed) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = speed * (0.3 + Math.random() * 0.7);
      powder.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.6, life: 0, max: 28 + Math.random() * 24, r: 0.8 + Math.random() * 1.5 });
    }
  }

  const LIGHTS = ['', 'cgw-gold', 'cgw-ice'];
  let lightsNow = 0;
  function shakeTree(r) {
    wiggleTree();
    tree.classList.remove(...LIGHTS.filter(Boolean));
    lightsNow = (lightsNow + 1) % LIGHTS.length;
    if (LIGHTS[lightsNow]) tree.classList.add(LIGHTS[lightsNow]);
    if (reduced) return;
    for (const fy of [0.35, 0.6, 0.85]) {
      scatter(r.left - area.left + r.width * (0.5 - (fy - 0.35) * 0.3), r.top - area.top + r.height * fy, 12, 1.6);
      scatter(r.left - area.left + r.width * (0.5 + (fy - 0.35) * 0.5), r.top - area.top + r.height * fy, 12, 1.6);
    }
  }

  // ---------- shooting star ----------
  function drawShootingStar(t, dt, W, H, dark) {
    if (reduced || !dark) return;
    if (!shooting) {
      if (t < nextShooting || typing || sleigh) return;
      shooting = {
        x: W * (0.35 + Math.random() * 0.6), y: H * (0.04 + Math.random() * 0.18),
        vx: -(9 + Math.random() * 4), vy: 3.2 + Math.random() * 1.5,
        life: 0, max: 38 + Math.random() * 14,
      };
    }
    const s = shooting;
    s.life += dt; s.x += s.vx * dt; s.y += s.vy * dt;
    const k = s.life / s.max;
    if (k >= 1) { shooting = null; nextShooting = t + 15000 + Math.random() * 20000; return; }
    const a = Math.sin(Math.PI * k);
    const tx = s.x - s.vx * 11, ty = s.y - s.vy * 11;
    const g = ctx.createLinearGradient(s.x, s.y, tx, ty);
    g.addColorStop(0, `rgba(255,255,255,${0.9 * a})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.strokeStyle = g;
    ctx.lineWidth = 1.4;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(tx, ty); ctx.stroke();
    ctx.globalAlpha = a;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(s.x, s.y, 1.6, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }

  // ---------- christmas tree in the bottom-right corner ----------
  function buildTree() {
    const tiers = [ // apex y, base y, half width
      [58, 134, 46],
      [34, 100, 34],
      [12, 66, 22],
    ];
    const bez = (x1, x2, y, sag, t) => [
      (1 - t) * (1 - t) * x1 + 2 * (1 - t) * t * 60 + t * t * x2,
      (1 - t) * (1 - t) * y + 2 * (1 - t) * t * (y + sag) + t * t * y,
    ];
    const snowBand = (x1, x2, y, sag, thick) => {
      const N = 16, pts = [];
      for (let i = 0; i <= N; i++) pts.push(bez(x1, x2, y, sag, i / N));
      let d = `M${pts[0][0].toFixed(1)} ${(pts[0][1] + 0.6).toFixed(1)}`;
      for (const [x, y2] of pts) d += ` L${x.toFixed(1)} ${(y2 + 0.6).toFixed(1)}`;
      for (let i = N; i >= 0; i--) {
        const [x, y2] = pts[i];
        const h = thick * (0.55 + 0.45 * Math.abs(Math.sin(i * 1.7))) * Math.sqrt(Math.sin((Math.PI * i) / N));
        d += ` L${x.toFixed(1)} ${(y2 - h).toFixed(1)}`;
      }
      return d + ' Z';
    };
    const star = (cx, cy, ro, ri) => {
      const p = [];
      for (let k = 0; k < 10; k++) {
        const r = k % 2 ? ri : ro, a = -Math.PI / 2 + (k * Math.PI) / 5;
        p.push(`${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}`);
      }
      return p.join(' ');
    };
    const colors = ['#ffd166', '#ef476f', '#7bdff2', '#fff3c4'];
    const lights = [[34, 124], [52, 129], [70, 128], [88, 122], [41, 92], [59, 96], [77, 91], [51, 58], [68, 57]];

    let body = '';
    for (const [ay, by, hw] of tiers) {
      body += `<path class="cgw-hit" fill="url(#cgw-tree-g)" d="M60 ${ay} L${60 + hw} ${by} Q60 ${by + 8} ${60 - hw} ${by} Z"/>`;
      body += `<path fill="#f3f7ff" d="${snowBand(60 - hw, 60 + hw, by, 8, 4.5)}"/>`;
    }
    body += '<path fill="none" stroke="#e9c46a" stroke-opacity=".55" stroke-width="1" d="M31 117 Q60 133 92 116 M40 87 Q60 99 81 86"/>';
    body += lights.map(([x, y], i) =>
      `<circle class="cgw-light" cx="${x}" cy="${y}" r="2.8" fill="${colors[i % colors.length]}" style="animation-delay:${(-i * 0.37).toFixed(2)}s"/>`).join('');
    body += '<path fill="#f3f7ff" d="M60 12 L66 27 Q60 30 54 27 Z"/>';

    const el = document.createElement('div');
    el.id = 'cgw-tree';
    el.setAttribute('aria-hidden', 'true');
    el.style.setProperty('--cgw-tilt', TREE_TILT + 'deg');
    el.innerHTML = `<svg viewBox="0 0 120 160" xmlns="http://www.w3.org/2000/svg">
      <defs><linearGradient id="cgw-tree-g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#2f8a4f"/><stop offset="1" stop-color="#14532d"/></linearGradient></defs>
      <g class="cgw-breeze"><g class="cgw-sway">
        <rect x="53" y="132" width="14" height="30" rx="2" fill="#6b4226"/>
        ${body}
        <polygon class="cgw-star" points="${star(60, 11, 9, 4)}" fill="#ffd166"/>
      </g></g></svg>`;
    return el;
  }

  function positionTree() {
    if (!tree) return;
    tree.style.right = Math.max(8, innerWidth - (area.left + area.width) + 24) + 'px';
  }

  // The tree never sits on top of something you could click, and never blocks clicks itself.
  function treeFits() {
    if (area.width < 620 || innerHeight < 420) return false;
    const right = area.left + area.width - 24, top = innerHeight - 134;
    for (const fx of [0.1, 0.5, 0.9]) for (const fy of [0.1, 0.5, 0.9]) {
      const el = document.elementFromPoint(right - 104 * fx, top + 130 * fy);
      if (el?.closest('a, button, input, textarea, select, [role="button"], [contenteditable="true"], form')) return false;
    }
    return true;
  }

  function updateTree() {
    if (!settings.extras || settings.look !== 'village' || !treeFits()) return hideTree();
    if (!tree) tree = buildTree();
    if (!tree.isConnected) { document.body.appendChild(tree); treeUp = false; }
    positionTree();
    if (treeUp) return;
    treeUp = true;
    clearTimeout(treeTimer);
    treeTimer = setTimeout(() => tree.classList.add('cgw-up'), 350);
  }

  function hideTree() {
    treeUp = false;
    clearTimeout(treeTimer);
    if (tree) tree.classList.remove('cgw-up');
  }

  function maybeWiggle(x, y) {
    if (!treeUp || y < innerHeight - 130 || tree.classList.contains('cgw-wiggle')) return;
    const r = tree.getBoundingClientRect();
    if (x < r.left + 14 || x > r.right - 14 || y < r.top) return;
    wiggleTree();
  }

  function wiggleTree() {
    tree.classList.add('cgw-wiggle');
    clearTimeout(wiggleTimer);
    wiggleTimer = setTimeout(() => tree.classList.remove('cgw-wiggle'), 750);
  }

  // ---------- frost melts while you type ----------
  function typedLength() {
    let el = findInput();
    if (!el) return 0;
    if (!(el.tagName === 'TEXTAREA' || el.isContentEditable)) {
      el = el.querySelector('textarea, [contenteditable="true"]');
      if (!el) return 0;
    }
    return el.tagName === 'TEXTAREA' ? el.value.length : (el.innerText || '').trim().length;
  }

  function updateMelt() {
    const n = typedLength();
    typing = n > 0;
    typedChars = n;
    if (deco) deco.classList.toggle('cgw-quiet', typing);
    if (village) village.classList.toggle('cgw-quiet', typing);
    if (!frost) return;
    const melt = Math.min(1, n / 60);
    frost.style.setProperty('--cgw-frost', (1 - 0.8 * melt).toFixed(2));
  }

  // ---------- frost on the composer corners ----------
  const frostSeed = (Math.random() * 2 ** 31) | 0;
  let rnd = Math.random; // seeded while painting, so a repaint keeps the same pattern
  const seeded = (n) => () => {
    n = (n + 0x6d2b79f5) | 0;
    let v = Math.imul(n ^ (n >>> 15), 1 | n);
    v = (v + Math.imul(v ^ (v >>> 7), 61 | v)) ^ v;
    return ((v ^ (v >>> 14)) >>> 0) / 4294967296;
  };

  function crystal(g, x, y, ang, len, depth, rgb, alpha) {
    const x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len;
    g.strokeStyle = `rgba(${rgb},${alpha})`;
    g.lineWidth = Math.max(0.35, 0.9 - depth * 0.18);
    g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke();
    if (depth >= 4 || len < 3) return;
    const kids = 1 + (rnd() < 0.5 ? 1 : 0);
    for (let k = 0; k < kids; k++) {
      const t = 0.3 + rnd() * 0.6;
      const side = rnd() < 0.5 ? -1 : 1;
      crystal(g, x + (x2 - x) * t, y + (y2 - y) * t, ang + side * (0.5 + rnd() * 0.5),
        len * (0.3 + rnd() * 0.3), depth + 1, rgb, alpha * 0.8);
    }
    crystal(g, x2, y2, ang + (rnd() - 0.5) * 0.5, len * 0.6, depth + 1, rgb, alpha * 0.85);
  }

  function paintFrost(c, w, h, dark, holes) {
    rnd = seeded(frostSeed);
    const d = Math.min(devicePixelRatio || 1, 2);
    c.width = w * d; c.height = h * d;
    const g = c.getContext('2d');
    g.setTransform(d, 0, 0, d, 0, 0);
    g.clearRect(0, 0, w, h);
    const rgb = dark ? '225,238,255' : '70,100,135';
    const k = dark ? 1 : 0.6;
    const R = Math.min(h * 1.6, w * 0.22, 190);
    const seeds = [
      { x: 0, y: h, dir: -Math.PI / 4, reach: R },           // bottom-left
      { x: w, y: 0, dir: (Math.PI * 3) / 4, reach: R * 0.9 }, // top-right
      { x: w, y: h, dir: (-Math.PI * 3) / 4, reach: R * 0.6 },// bottom-right
    ];
    for (const s of seeds) {
      const haze = g.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.reach);
      haze.addColorStop(0, `rgba(${rgb},${0.1 * k})`);
      haze.addColorStop(1, `rgba(${rgb},0)`);
      g.fillStyle = haze;
      g.fillRect(0, 0, w, h);

      const count = Math.round((s.reach * s.reach) / 14);
      for (let i = 0; i < count; i++) {
        const dd = s.reach * Math.pow(rnd(), 1.6);
        const ang = s.dir + (rnd() - 0.5) * Math.PI * 0.95;
        const fall = 1 - dd / s.reach;
        const r = 0.25 + rnd() * 0.8;
        g.fillStyle = `rgba(${rgb},${(0.15 + rnd() * 0.55) * fall * k})`;
        g.fillRect(s.x + Math.cos(ang) * dd, s.y + Math.sin(ang) * dd, r, r);
      }

      const sx = Math.sign(Math.cos(s.dir)), sy = Math.sign(Math.sin(s.dir));
      const arms = 9 + Math.floor(rnd() * 5);
      for (let i = 0; i < arms; i++) {
        const onTopBottom = rnd() < 0.5;
        const ox = onTopBottom ? s.x + sx * rnd() * s.reach * 0.4 : s.x;
        const oy = onTopBottom ? s.y : s.y + sy * rnd() * h * 0.6;
        crystal(g, ox, oy, s.dir + (rnd() - 0.5) * 1.3, s.reach * (0.25 + rnd() * 0.35),
          0, rgb, (0.13 + rnd() * 0.13) * k);
      }
    }

    g.globalCompositeOperation = 'destination-out';
    g.filter = 'blur(3px)';
    for (const [x, y, bw, bh] of holes) {
      g.fillStyle = '#000';
      g.beginPath();
      g.roundRect(x - 3, y - 3, bw + 6, bh + 6, (Math.min(bw, bh) + 6) / 2);
      g.fill();
    }
    g.filter = 'none';
    g.globalCompositeOperation = 'source-over';
  }

  function buttonBoxes(r) {
    const out = [];
    for (const b of pill.querySelectorAll('button, a, [role="button"], label')) {
      const q = b.getBoundingClientRect();
      if (q.width < 12 || q.height < 12 || q.width > r.width * 0.4) continue;
      out.push([q.left - r.left, q.top - r.top, q.width, q.height].map(Math.round));
    }
    return out;
  }

  // The frost floats over the composer instead of being inserted into it, so ChatGPT's own
  // DOM is never touched (it re-renders that box and can choke on foreign nodes).
  function ensureFrost() {
    if (!snows()) return detachFrost();
    if (!pill) return;
    const r = pill.getBoundingClientRect();
    const w = Math.round(r.width), h = Math.round(r.height);
    if (!w || !h) return;
    if (!frost) {
      frost = document.createElement('canvas');
      frost.className = 'cgw-frost';
      frost.setAttribute('aria-hidden', 'true');
    }
    const holes = buttonBoxes(r);
    const key = `${w}x${h}:${dark}:${holes}`;
    if (key !== frostKey) { paintFrost(frost, w, h, dark, holes); frostKey = key; }
    if (!frost.isConnected) {
      document.body.appendChild(frost);
      placeFrost(r);
      void frost.offsetWidth;
    }
    frost.classList.add('cgw-on');
  }

  function placeFrost(r) {
    if (!frost) return;
    Object.assign(frost.style, {
      left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px',
      borderRadius: pillRadius + 'px',
    });
  }

  function detachFrost() {
    if (frost) frost.remove();
    frostKey = '';
  }

  // ---------- one-line message, only after the keyboard shortcut or a click on the village ----------
  function say(text, at) {
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'cgw-toast';
      toast.setAttribute('role', 'status');
    }
    if (!toast.isConnected) document.body.appendChild(toast);
    toast.textContent = text;
    toast.style.left = (at ? at.x : area.width ? area.left + area.width / 2 : innerWidth / 2) + 'px';
    toast.style.bottom = at ? at.bottom + 'px' : '';
    void toast.offsetWidth;
    toast.classList.add('cgw-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('cgw-on'), 2600);
  }

  // ---------- lifecycle ----------
  // After you send, a look may finish with a short scene of its own. Any key, click or scroll ends it.
  let sentAt = -1e9, finaleAt = 0, finaleTimer = 0;
  // ChatGPT moves the composer to the bottom after sending; the scene passes behind it, never over its buttons.
  let sentFrom = null;
  function behindComposer() {
    const r = findPill()?.getBoundingClientRect();
    if (!r || !village || !town || (sentFrom && r.top - area.top < sentFrom.y + 40)) { if (village) village.style.clipPath = ''; return; }
    const x = r.left - area.left - 3, y = r.top - area.top - 3, w = r.width + 6, h = r.height + 6, q = Math.min(h / 2, 28), top = y - town.top;
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.globalAlpha = 1; ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.roundRect(x, y, w, h, q); ctx.fill();
    ctx.restore();
    village.style.clipPath = `path(evenodd, "M0 0H${area.width}V${area.height}H0Z M${x + q} ${top}h${w - 2 * q}a${q} ${q} 0 0 1 ${q} ${q}v${h - 2 * q}a${q} ${q} 0 0 1 ${-q} ${q}h${2 * q - w}a${q} ${q} 0 0 1 ${-q} ${-q}v${2 * q - h}a${q} ${q} 0 0 1 ${q} ${-q}z")`;
  }
  function endFinale() {
    clearTimeout(finaleTimer);
    finaleAt = 0;
    canvas.classList.remove('cgw-on');
    if (village) village.classList.remove('cgw-on', 'cgw-leaving');
  }
  for (const type of ['keydown', 'pointerdown', 'wheel']) {
    document.addEventListener(type, () => { if (finaleAt && performance.now() - finaleAt > 150) endFinale(); }, { capture: true, passive: true });
  }

  function activate() {
    active = true;
    clearTimeout(stopTimer);
    clearTimeout(finaleTimer);
    finaleAt = 0;
    if (village) { village.classList.remove('cgw-leaving'); village.style.clipPath = ''; }
    capGone = false; powder = [];
    if (!canvas.isConnected) document.body.appendChild(canvas);
    void canvas.offsetWidth;
    canvas.classList.add('cgw-on');
    nextShooting = performance.now() + 4000 + Math.random() * 5000;
    nextSleigh = performance.now() + 10000 + Math.random() * 8000;
    updateTree();
    showDeco();
    if (!rafId) rafId = requestAnimationFrame(frame);
  }

  function deactivate() {
    active = false;
    if (lastReason === 'chat') puffCap();
    let hold = 0;
    if (lastReason === 'chat' && town?.scene && canvas.isConnected && !reduced && performance.now() - sentAt < 3000) {
      finaleAt = performance.now();
      hold = town.scene.finale(finaleAt, sentFrom);
      village.classList.add('cgw-leaving');
      finaleTimer = setTimeout(endFinale, hold);
    } else canvas.classList.remove('cgw-on');
    if (frost) frost.classList.remove('cgw-on');
    hideTree();
    hideDeco();
    villageUp = false;
    if (village && !finaleAt) village.classList.remove('cgw-on');
    clearTimeout(stopTimer);
    stopTimer = setTimeout(() => {
      cancelAnimationFrame(rafId);
      rafId = 0; lastT = 0; shooting = null; sleigh = null; sparks = []; icicles = null; powder = [];
      ctx.clearRect(0, 0, area.width, area.height);
      detachFrost();
      if (tree) tree.remove();
      if (deco) deco.remove();
      if (village) village.remove();
      pill = null; cap = null; capBox = null; calm = null; hush = 0;
      town = null; finaleAt = 0; sceneIntro = true;
      sceneSeed = (Math.random() * 2 ** 31) | 0; // a different picture next time
    }, 900 + hold);
  }

  function check() {
    if (!shouldBeActive()) {
      if (active) deactivate();
      return;
    }
    dark = isDark();
    const p = findPill();
    if (p && p !== pill) {
      pill = p;
      cap = null;
      icicles = null;
    }
    if (pill) {
      const r = pill.getBoundingClientRect();
      pillRadius = Math.min(parseFloat(getComputedStyle(pill).borderTopLeftRadius) || 0, r.height / 2);
    }
    updateArea();
    ensureFrost();
    updateMelt();
    updateCalm();
    if (!active && town?.scene?.over) { // its finale has played; start a fresh picture
      town = null; sceneIntro = true;
      sceneSeed = (Math.random() * 2 ** 31) | 0;
    }
    updateVillage();
    if (!active) activate();
    else {
      // page re-rendered <body>
      if (!canvas.isConnected) document.body.appendChild(canvas);
      if (deco && !deco.isConnected) showDeco();
      updateTree();
      positionDeco();
    }
    updateCovered();
  }

  document.addEventListener('keydown', (e) => {
    if (e.altKey && e.shiftKey && !e.ctrlKey && !e.metaKey && e.code === 'KeyS') {
      e.preventDefault();
      saveSettings({ enabled: !settings.enabled });
      check();
      const keys = /Mac/.test(navigator.platform) ? '⌥⇧S' : 'Alt+Shift+S';
      say(settings.enabled ? 'Stillwater is on' : `Stillwater is off. ${keys} brings it back`);
    }
  }, true);

  // Catch the send immediately instead of waiting for the next poll.
  const soon = () => {
    if (typing && performance.now() - sentAt > 500) { // remember where the composer was; it moves away at once
      sentAt = performance.now();
      sentFrom = capBox && { x: capBox.x + capBox.w / 2, y: capBox.y + 20 };
    }
    setTimeout(check, 60); setTimeout(check, 250);
  };
  document.addEventListener('click', (e) => {
    if (active && e.target.closest?.(SEND_SEL)) soon();
  }, true);
  document.addEventListener('keydown', (e) => {
    if (active && e.key === 'Enter' && !e.shiftKey && e.target.closest?.(INPUT_SEL)) soon();
  }, true);
  document.addEventListener('submit', () => active && soon(), true);
  document.addEventListener('input', () => active && updateMelt(), true);
  document.addEventListener('mousemove', (e) => {
    if (!active) return;
    mouse = { x: e.clientX - area.left, y: e.clientY - area.top, t: performance.now() };
    maybeWiggle(e.clientX, e.clientY);
  }, { passive: true });
  document.addEventListener('mouseleave', () => { mouse = null; });
  document.addEventListener('click', play, { passive: true });

  addEventListener('resize', () => active && check());

  // Dialogs are added to <body>; react right away instead of at the next poll.
  new MutationObserver(() => active && updateCovered()).observe(document.body, { childList: true });

  // ---------- toolbar popup ----------
  globalThis.chrome?.storage?.onChanged?.addListener((changes, where) => {
    if (where !== 'local') return;
    for (const k of Object.keys(DEFAULTS)) if (changes[k]) settings[k] = changes[k].newValue ?? DEFAULTS[k];
    if (changes.look) { sleigh = null; sparks = []; villageUp = false; town = null; sceneIntro = true; } // start the new one afresh
    fitFlakes();
    check();
  });
  globalThis.chrome?.runtime?.onMessage?.addListener((msg, _sender, reply) => {
    if (msg?.type === 'first-snow-status') { check(); reply({ reason: lastReason }); }
  });

  loadSettings().then(() => {
    check();
    setInterval(check, 400);
  });
})();
