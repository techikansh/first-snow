// First Snow: snow + frosted composer on ChatGPT's empty new-chat screen.
// Turns itself off as soon as the conversation has a message. Alt+Shift+S toggles it.
(() => {
  'use strict';
  if (window.__cgwLoaded) return;
  window.__cgwLoaded = true;

  const STORE_KEY = 'cgw-enabled';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const COL = 4;        // px per snow-cap column
  const MAX_ACC = 4;    // max extra cap height from landed flakes (px)
  const ACC_PER_FLAKE = 0.6;
  const MELT = 0.0006;  // px per frame

  let enabled = readEnabled();
  let active = false;
  let rafId = 0, lastT = 0, stopTimer = 0;

  const canvas = document.createElement('canvas');
  canvas.id = 'cgw-snow';
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d');
  let area = { left: 0, top: 0, width: 0, height: 0 };
  let flakes = [];

  let pill = null, pillRadius = 0, restorePos = null;
  let frost = null, frostKey = '';
  let cap = null; // { n, step, base, acc, taper }

  let mouse = null;              // { x, y, t } in canvas coords, for cursor wind
  let shooting = null, nextShooting = 0;
  const TREE_TILT = -12;         // degrees; negative leans toward the page
  let tree = null, treeTimer = 0, wiggleTimer = 0;
  let deco = null;               // aurora + corner fairy lights (DOM/CSS)
  let icicles = null;            // { span, list }
  let sleigh = null, nextSleigh = 0, sparks = [];

  function readEnabled() {
    try { return localStorage.getItem(STORE_KEY) !== '0'; } catch { return true; }
  }
  function writeEnabled(v) {
    try { localStorage.setItem(STORE_KEY, v ? '1' : '0'); } catch {}
  }

  function isDark() {
    const cl = document.documentElement.classList;
    if (cl.contains('dark')) return true;
    if (cl.contains('light')) return false;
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
  const MESSAGE_SEL = [
    '[data-message-author-role]',
    '[data-conversation-transcript] > *',
    'article[data-testid^="conversation-turn"]',
  ].join(',');
  const SEND_SEL = '[data-testid="send-button"], [data-composer-submit], #lightweight-composer-send';

  const isShown = (el) => {
    const r = el.getBoundingClientRect();
    return r.width >= 120 && r.height >= 12; // skip hidden duplicates
  };
  function findInput() {
    for (const el of document.querySelectorAll(INPUT_SEL)) if (isShown(el)) return el;
    for (const el of document.querySelectorAll(COMPOSER_SEL)) if (isShown(el)) return el;
    return null;
  }

  // Active only on a chat that has no messages yet.
  let lastReason = null;
  function shouldBeActive() {
    let reason = '';
    if (!enabled) reason = 'disabled (Alt+Shift+S)';
    else if (/\/c\/[^/]+/.test(location.pathname)) reason = 'inside a conversation (/c/…)';
    else if (document.querySelector(MESSAGE_SEL)) reason = 'chat already has messages';
    else if (!findInput()) reason = 'composer input not found';
    if (reason !== lastReason) {
      console.info('[First Snow]', reason ? 'off: ' + reason : 'on');
      lastReason = reason;
    }
    return !reason;
  }

  // The visible rounded "pill" around the input: nearest ancestor with a big radius.
  function findPill() {
    const input = findInput();
    if (!input) return null;
    const form = input.closest('form');
    let el = input;
    for (let i = 0; el && i < 10; i++, el = el.parentElement) {
      const r = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
      if (r >= 16 && el.getBoundingClientRect().width >= 280) return el;
      if (el === form) break;
    }
    return form || null;
  }

  // ---------- canvas area (the <main> column, not the sidebar) ----------
  function updateArea() {
    const m = document.querySelector('main');
    let r = m ? m.getBoundingClientRect() : null;
    if (r && (r.width < 200 || r.height < 200)) r = null; // e.g. display:contents → use viewport
    const left = r ? Math.max(0, r.left) : 0;
    const top = r ? Math.max(0, r.top) : 0;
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

    const target = Math.max(40, Math.min(260, Math.round((width * height) / (reduced ? 22000 : 9000))));
    for (const f of flakes) f.x *= width / oldW;
    while (flakes.length < target) flakes.push(makeFlake(true));
    flakes.length = target;
  }

  function makeFlake(anywhere) {
    const z = Math.random(); // depth: 0 far, 1 near
    return {
      x: Math.random() * area.width,
      y: anywhere ? Math.random() * area.height : -5 - Math.random() * 40,
      z,
      r: 0.6 + z * 1.9,
      vy: (0.25 + z * 0.85) * (reduced ? 0.4 : 1),
      sway: 0.2 + Math.random() * 0.6,
      freq: 0.6 + Math.random() * 1.2,
      phase: Math.random() * Math.PI * 2,
      a: 0.3 + z * 0.65,
    };
  }

  // ---------- snow cap along the top edge of the composer ----------
  function ensureCap(width) {
    const n = Math.max(2, Math.round(width / COL) + 1);
    if (cap && cap.n === n) return;
    const step = 7;
    const knots = Array.from({ length: Math.ceil(n / step) + 2 }, Math.random);
    const base = new Float32Array(n), taper = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const u = i / step, k = Math.floor(u), fr = u - k, s = fr * fr * (3 - 2 * fr);
      const smooth = knots[k] * (1 - s) + knots[k + 1] * s;
      taper[i] = Math.pow(Math.sin((Math.PI * i) / (n - 1)), 0.4);
      base[i] = (1.4 + smooth * 2.4 + Math.random() * 1.1) * taper[i];
    }
    cap = { n, step: width / (n - 1), base, acc: new Float32Array(n), taper };
  }

  const capIndex = (x) => Math.max(0, Math.min(cap.n - 1, Math.round(x / cap.step)));
  const capHeight = (i) => cap.base[i] + cap.acc[i] * cap.taper[i];

  function addSnow(x, r) {
    const i = capIndex(x);
    for (let k = -2; k <= 2; k++) {
      const j = i + k;
      if (j < 0 || j >= cap.n) continue;
      cap.acc[j] = Math.min(MAX_ACC, cap.acc[j] + r * ACC_PER_FLAKE * (1 - Math.abs(k) / 3));
    }
  }

  function drawCap(x0, top, dark) {
    const { n, step } = cap;
    ctx.beginPath();
    ctx.moveTo(x0, top + 1);
    for (let i = 0; i < n; i++) ctx.lineTo(x0 + i * step, top - capHeight(i));
    ctx.lineTo(x0 + (n - 1) * step, top + 1);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, top - 10, 0, top + 1);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(1, dark ? 'rgba(210,225,245,0.85)' : 'rgba(222,233,246,1)');
    ctx.fillStyle = g;
    ctx.shadowColor = dark ? 'rgba(255,255,255,0.35)' : 'rgba(80,110,140,0.35)';
    ctx.shadowBlur = dark ? 8 : 4;
    ctx.fill();
    ctx.shadowBlur = 0;
    if (!dark) {
      ctx.strokeStyle = 'rgba(120,145,170,0.45)';
      ctx.lineWidth = 0.75;
      ctx.stroke();
    }
  }

  // ---------- animation loop ----------
  function frame(t) {
    rafId = requestAnimationFrame(frame);
    const dt = lastT ? Math.min((t - lastT) / 16.667, 3) : 1;
    lastT = t;
    const W = area.width, H = area.height;
    ctx.clearRect(0, 0, W, H);
    const dark = isDark();

    let pr = pill && pill.isConnected ? pill.getBoundingClientRect() : null;
    if (pr && !pr.width) pr = null;
    let pl = 0, pt = 0, pR = 0, pb = 0, capL = 0, capR = 0;
    if (pr) {
      pl = pr.left - area.left; pR = pr.right - area.left;
      pt = pr.top - area.top; pb = pr.bottom - area.top;
      capL = pl + pillRadius * 0.55; capR = pR - pillRadius * 0.55;
      ensureCap(capR - capL);
    }

    const wind = Math.sin(t / 6000) * 0.35 + Math.sin(t / 2300) * 0.1;
    ctx.fillStyle = dark ? '#ffffff' : '#9db2c9';
    for (const f of flakes) {
      const prevY = f.y;
      f.phase += 0.016 * f.freq * dt;
      f.x += (Math.sin(f.phase) * f.sway + wind * (0.4 + f.z)) * dt * 0.6;
      f.y += f.vy * dt;
      if (mouse && t - mouse.t < 3000) {
        const dx = f.x - mouse.x, dy = f.y - mouse.y, d2 = dx * dx + dy * dy;
        if (d2 < 10000 && d2 > 0.01) {
          const d = Math.sqrt(d2), push = (1 - d / 100) * 2.2 * dt;
          f.x += (dx / d) * push;
          f.y += (dy / d) * push * 0.5;
        }
      }
      if (f.x < -10) f.x += W + 20; else if (f.x > W + 10) f.x -= W + 20;

      if (pr && f.x >= pl && f.x <= pR && f.y >= pt - 12 && f.y <= pb) {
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
      if (f.y > H + 5) { Object.assign(f, makeFlake(false)); continue; }

      ctx.globalAlpha = f.a;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    if (pr && cap) {
      for (let i = 0; i < cap.n; i++) cap.acc[i] = Math.max(0, cap.acc[i] - MELT * dt);
      drawCap(capL, pt, dark);
      const span = pR - pl - 2 * pillRadius;
      if (span > 60) {
        ensureIcicles(span);
        drawIcicles(pl + pillRadius, span, pb, t, dark);
      }
    }
    drawShootingStar(t, dt, W, H, dark);
    drawSleigh(t, dt, W, H, dark);
  }

  // ---------- icicles under the composer ----------
  function ensureIcicles(span) {
    if (icicles && Math.abs(icicles.span - span) < 1) return;
    const count = 5 + Math.floor(Math.random() * 3);
    const list = [];
    for (let i = 0; i < count; i++) {
      list.push({
        u: (i + 0.2 + Math.random() * 0.6) / count,
        len: 6 + Math.random() * 8,
        w: 2.4 + Math.random() * 2.2,
        ph: Math.random() * Math.PI * 2,
      });
    }
    icicles = { span, list };
  }

  function drawIcicles(x0, span, bottom, t, dark) {
    const c = dark ? '225,238,255' : '120,150,185';
    for (const ic of icicles.list) {
      const x = x0 + ic.u * span, tip = bottom + ic.len;
      const g = ctx.createLinearGradient(0, bottom, 0, tip);
      g.addColorStop(0, `rgba(${c},${dark ? 0.55 : 0.6})`);
      g.addColorStop(1, `rgba(${c},0.06)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x - ic.w / 2, bottom - 0.5);
      ctx.quadraticCurveTo(x - ic.w * 0.15, bottom + ic.len * 0.55, x, tip);
      ctx.quadraticCurveTo(x + ic.w * 0.2, bottom + ic.len * 0.5, x + ic.w / 2, bottom - 0.5);
      ctx.closePath();
      ctx.fill();
      if (dark) {
        const gl = 0.5 + 0.5 * Math.sin(t / 900 + ic.ph);
        ctx.globalAlpha = 0.2 + 0.6 * gl * gl;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(x, tip - 1, 0.8, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
  }

  // ---------- rare Santa sleigh ----------
  const SLEIGH_SCALE = 0.85;
  function drawSleigh(t, dt, W, H, dark) {
    if (reduced) return;
    if (!sleigh && t >= nextSleigh && W > 400) {
      sleigh = { x: -110, y: H * (0.08 + Math.random() * 0.08), vx: (W + 230) / 660, phase: 0 };
    }
    const col = dark ? 'rgba(205,218,240,0.42)' : 'rgba(60,80,110,0.32)';

    if (sleigh) {
      const s = sleigh;
      s.x += s.vx * dt;
      s.phase += 0.09 * dt;
      const y = s.y + Math.sin(s.phase * 0.35) * 4 - (s.x / W) * 12;
      if (Math.random() < 0.6 * dt) {
        sparks.push({
          x: s.x + 3 * SLEIGH_SCALE, y: y + 23 * SLEIGH_SCALE,
          vx: -0.25 - Math.random() * 0.4, vy: 0.15 + Math.random() * 0.3,
          life: 0, max: 45 + Math.random() * 35, r: 0.5 + Math.random() * 0.9,
        });
      }
      drawSleighShape(s.x, y, s.phase, col);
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
    const swags = [[0, 1, 104, 3, 11], [104, 3, 190, 0, 7]]; // x1, y1, x2, y2, dip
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
    deco.classList.toggle('cgw-is-light', !isDark());
    deco.classList.toggle('cgw-narrow', area.width < 760); // keep the centre header clear
  }

  function hideDeco() {
    if (deco) deco.classList.remove('cgw-on');
  }

  // ---------- shooting star ----------
  function drawShootingStar(t, dt, W, H, dark) {
    if (reduced || !dark) return;
    if (!shooting) {
      if (t < nextShooting) return;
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
    el.addEventListener('mouseover', (e) => {
      if (!e.target.closest('.cgw-hit, .cgw-star, .cgw-light') || el.classList.contains('cgw-wiggle')) return;
      el.classList.add('cgw-wiggle');
      clearTimeout(wiggleTimer);
      wiggleTimer = setTimeout(() => el.classList.remove('cgw-wiggle'), 750);
    });
    return el;
  }

  function positionTree() {
    if (!tree) return;
    tree.style.right = Math.max(8, innerWidth - (area.left + area.width) + 24) + 'px';
  }

  function showTree() {
    if (!tree) tree = buildTree();
    if (!tree.isConnected) document.body.appendChild(tree);
    positionTree();
    clearTimeout(treeTimer);
    treeTimer = setTimeout(() => tree.classList.add('cgw-up'), 350);
  }

  function hideTree() {
    clearTimeout(treeTimer);
    if (tree) tree.classList.remove('cgw-up');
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
    if (!frost) return;
    const melt = Math.min(1, typedLength() / 60);
    frost.style.setProperty('--cgw-frost', (1 - 0.8 * melt).toFixed(2));
  }

  // ---------- frost on the composer corners ----------
  function crystal(g, x, y, ang, len, depth, rgb, alpha) {
    const x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len;
    g.strokeStyle = `rgba(${rgb},${alpha})`;
    g.lineWidth = Math.max(0.35, 0.9 - depth * 0.18);
    g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke();
    if (depth >= 4 || len < 3) return;
    const kids = 1 + (Math.random() < 0.5 ? 1 : 0);
    for (let k = 0; k < kids; k++) {
      const t = 0.3 + Math.random() * 0.6;
      const side = Math.random() < 0.5 ? -1 : 1;
      crystal(g, x + (x2 - x) * t, y + (y2 - y) * t, ang + side * (0.5 + Math.random() * 0.5),
        len * (0.3 + Math.random() * 0.3), depth + 1, rgb, alpha * 0.8);
    }
    crystal(g, x2, y2, ang + (Math.random() - 0.5) * 0.5, len * 0.6, depth + 1, rgb, alpha * 0.85);
  }

  function paintFrost(c, w, h, dark) {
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
        const dd = s.reach * Math.pow(Math.random(), 1.6);
        const ang = s.dir + (Math.random() - 0.5) * Math.PI * 0.95;
        const fall = 1 - dd / s.reach;
        const r = 0.25 + Math.random() * 0.8;
        g.fillStyle = `rgba(${rgb},${(0.15 + Math.random() * 0.55) * fall * k})`;
        g.fillRect(s.x + Math.cos(ang) * dd, s.y + Math.sin(ang) * dd, r, r);
      }

      const sx = Math.sign(Math.cos(s.dir)), sy = Math.sign(Math.sin(s.dir));
      const arms = 9 + Math.floor(Math.random() * 5);
      for (let i = 0; i < arms; i++) {
        const onTopBottom = Math.random() < 0.5;
        const ox = onTopBottom ? s.x + sx * Math.random() * s.reach * 0.4 : s.x;
        const oy = onTopBottom ? s.y : s.y + sy * Math.random() * h * 0.6;
        crystal(g, ox, oy, s.dir + (Math.random() - 0.5) * 1.3, s.reach * (0.25 + Math.random() * 0.35),
          0, rgb, (0.13 + Math.random() * 0.13) * k);
      }
    }
  }

  function ensureFrost(dark) {
    if (!pill) return;
    const w = Math.round(pill.clientWidth), h = Math.round(pill.clientHeight);
    if (!w || !h) return;
    const key = `${w}x${h}:${dark}`;
    if (frost && frost.parentElement === pill && key === frostKey) return;
    if (!frost) {
      frost = document.createElement('canvas');
      frost.className = 'cgw-frost';
      frost.setAttribute('aria-hidden', 'true');
    }
    if (!restorePos && getComputedStyle(pill).position === 'static') {
      restorePos = { el: pill, value: pill.style.position };
      pill.style.position = 'relative';
    }
    paintFrost(frost, w, h, dark);
    frostKey = key;
    if (frost.parentElement !== pill) {
      frost.classList.remove('cgw-on');
      pill.appendChild(frost);
      void frost.offsetWidth;
      frost.classList.add('cgw-on');
    }
  }

  function detachFrost() {
    if (frost) frost.remove();
    frostKey = '';
    if (restorePos) {
      restorePos.el.style.position = restorePos.value;
      restorePos = null;
    }
  }

  // ---------- lifecycle ----------
  function activate() {
    active = true;
    clearTimeout(stopTimer);
    if (!canvas.isConnected) document.body.appendChild(canvas);
    void canvas.offsetWidth;
    canvas.classList.add('cgw-on');
    nextShooting = performance.now() + 4000 + Math.random() * 5000;
    nextSleigh = performance.now() + 10000 + Math.random() * 8000;
    showTree();
    showDeco();
    if (!rafId) rafId = requestAnimationFrame(frame);
  }

  function deactivate() {
    active = false;
    canvas.classList.remove('cgw-on');
    if (frost) frost.classList.remove('cgw-on');
    hideTree();
    hideDeco();
    clearTimeout(stopTimer);
    stopTimer = setTimeout(() => {
      cancelAnimationFrame(rafId);
      rafId = 0; lastT = 0; shooting = null; sleigh = null; sparks = []; icicles = null;
      ctx.clearRect(0, 0, area.width, area.height);
      detachFrost();
      if (tree) tree.remove();
      if (deco) deco.remove();
      pill = null; cap = null;
    }, 900);
  }

  function check() {
    if (!shouldBeActive()) {
      if (active) deactivate();
      return;
    }
    const p = findPill();
    if (p !== pill) {
      detachFrost();
      pill = p;
      cap = null;
      icicles = null;
    }
    if (pill) {
      const r = pill.getBoundingClientRect();
      pillRadius = Math.min(parseFloat(getComputedStyle(pill).borderTopLeftRadius) || 0, r.height / 2);
    }
    updateArea();
    ensureFrost(isDark());
    updateMelt();
    if (!active) activate();
    else {
      // page re-rendered <body>
      if (!canvas.isConnected) document.body.appendChild(canvas);
      if (tree && !tree.isConnected) showTree();
      if (deco && !deco.isConnected) showDeco();
      positionTree();
      positionDeco();
    }
  }

  document.addEventListener('keydown', (e) => {
    if (e.altKey && e.shiftKey && !e.ctrlKey && !e.metaKey && e.code === 'KeyS') {
      e.preventDefault();
      enabled = !enabled;
      writeEnabled(enabled);
      check();
    }
  }, true);

  // Catch the send immediately instead of waiting for the next poll.
  const soon = () => { setTimeout(check, 60); setTimeout(check, 250); };
  document.addEventListener('click', (e) => {
    if (active && e.target.closest?.(SEND_SEL)) soon();
  }, true);
  document.addEventListener('keydown', (e) => {
    if (active && e.key === 'Enter' && !e.shiftKey && e.target.closest?.(INPUT_SEL)) soon();
  }, true);
  document.addEventListener('submit', () => active && soon(), true);
  document.addEventListener('input', () => active && updateMelt(), true);
  document.addEventListener('mousemove', (e) => {
    if (active) mouse = { x: e.clientX - area.left, y: e.clientY - area.top, t: performance.now() };
  }, { passive: true });
  document.addEventListener('mouseleave', () => { mouse = null; });

  addEventListener('resize', () => active && check());
  setInterval(check, 400);
  check();
})();
