/* Ember — coffee roastery dashboard · Kodehelix UI · kodehelix.in
   Plain JavaScript, zero dependencies. Ember.mount(el, options) returns a controller.
   The roaster is drawn on <canvas>; the charts are hand-built SVG. */
(() => {
  'use strict';
  const RM = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const W = 720, H = 372;                                   // logical size of the roaster scene
  const CH0 = 0.4, D0 = 6.0, END = 7.6, STAMP = 7.05;       // replay timeline (units)
  const N = 170, HB = 60;                                   // beans in the drum / in the hopper
  const C = { x: 262, y: 188, r: 84 };                      // drum face
  const TRAY = { x: 566, y: 290, rx: 122, ry: 30 };
  const DOOR = { x: C.x + 62, y: C.y + 44 };
  const CHUTE = [[396, 238], [470, 274]];

  /* ---------- demo data (swap for your own via options.data) ---------- */
  const DATA = [
    { coffee: 'Guji', name: 'Ethiopia Guji · Hambela', process: 'Natural', profile: 'FLT-2 light', use: 'Filter', batch: 1287, at: '13:05', charge: 12.0,
      chargeT: 205, tpT: 91, tpS: 58, dropS: 612, dropT: 204.2, a: 1.9, level: 'Light', agtron: 68, loss: 12.9, cup: 88.25, status: ['ok', 'Passed QC'], seed: 11,
      week: 148.6, batches: 13, deltas: [8.4, 1.2, -0.6, 1.9] },
    { coffee: 'Huila', name: 'Colombia Huila · La Plata', process: 'Washed', profile: 'OMN-1 medium', use: 'Omni', batch: 1288, at: '13:32', charge: 12.0,
      chargeT: 210, tpT: 94, tpS: 62, dropS: 668, dropT: 208.6, a: 1.5, level: 'Medium', agtron: 58, loss: 14.4, cup: 86.5, status: ['ok', 'Passed QC'], seed: 29,
      week: 212.4, batches: 18, deltas: [12.6, 3.4, 0.8, 0.6] },
    { coffee: 'Cerrado', name: 'Brazil Cerrado · Fazenda Alta', process: 'Pulped natural', profile: 'ESP-3 espresso', use: 'Espresso', batch: 1289, at: '14:01', charge: 13.5,
      chargeT: 214, tpT: 97, tpS: 64, dropS: 742, dropT: 217.4, a: 1.25, level: 'Medium-dark', agtron: 46, loss: 16.1, cup: 84.75, status: ['warn', 'Dropped 9 s late'], seed: 47,
      week: 318.0, batches: 24, deltas: [4.1, 6.8, 2.2, -1.1] },
    { coffee: 'Nyeri', name: 'Kenya Nyeri · Gatomboya AA', process: 'Washed', profile: 'FLT-1 light', use: 'Filter', batch: 1290, at: '14:30', charge: 10.0,
      chargeT: 207, tpT: 92, tpS: 60, dropS: 638, dropT: 205.8, a: 1.7, level: 'Light-medium', agtron: 63, loss: 13.5, cup: 87.5, status: ['cyan', 'Cupping at 16:00'], seed: 63,
      week: 96.0, batches: 9, deltas: [-6.2, -2.1, 0.4, 2.6] }
  ];
  const LOG = [  // batch, time, coffee, process, level, agtron, charge kg, charge->drop, time, dtr, loss, cup, status, tone, replay index
    [1283, '11:20', 'Guatemala Huehuetenango', 'Washed', 'Medium', 57, 12, '209° → 209.8°', '11:02', 19.1, 14.2, 86.25, 'Passed QC', 'ok', -1],
    [1284, '11:48', 'Colombia Huila Decaf', 'Sugarcane EA', 'Medium', 55, 12, '206° → 210.4°', '11:20', 18.4, 14.9, 84.5, 'Passed QC', 'ok', -1],
    [1285, '12:15', 'Sumatra Lintong', 'Wet hulled', 'Medium-dark', 47, 12, '212° → 216.2°', '12:04', 21.6, 15.8, 83.75, 'Re-cup', 'warn', -1],
    [1286, '12:40', 'House blend · Halden', 'Blend', 'Medium', 52, 15, '214° → 213.1°', '11:46', 20.2, 15.1, 85.0, 'Passed QC', 'ok', -1]
  ];
  const STOCK = [['Ethiopia Guji', 'Natural', 186, 360, 11], ['Colombia Huila', 'Washed', 248, 420, 9], ['Brazil Cerrado', 'Pulped natural', 512, 690, 13],
    ['Kenya Nyeri AA', 'Washed', 72, 240, 6], ['Sumatra Lintong', 'Wet hulled', 34, 240, 4], ['Colombia Decaf', 'Sugarcane EA', 0, 180, 0]];
  const DAYS = [162, 188, 174, 0, 196, 205, 183, 171, 192, 0, 214, 198, 176, 190];
  const MIX = [['Wholesale cafés', 44, 'accent'], ['Subscriptions', 23, 'roast'], ['Online shop', 14, 'cyan'], ['Our café', 12, 'ok'], ['Retail', 7, 'peri']];
  const BEAN = [[25, '#7E9B57'], [120, '#8DA55C'], [150, '#BFAE5E'], [166, '#CC9A4C'], [181, '#B4743A'], [195, '#8E532A'], [204, '#71401F'], [212, '#5B331A'], [224, '#3D2314']];

  /* ---------- helpers ---------- */
  const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeOut = t => 1 - Math.pow(1 - t, 3);
  const easeIn = t => t * t;
  const back = t => { const c = 1.7; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
  const fmt = n => Math.round(n).toLocaleString('en-US');
  const mmss = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  const NS = 'http://www.w3.org/2000/svg';
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const BEANRGB = BEAN.map(b => [b[0], hex(b[1])]);
  function beanRGB(T) {
    for (let i = 1; i < BEANRGB.length; i++) if (T <= BEANRGB[i][0] || i === BEANRGB.length - 1) {
      const a = BEANRGB[i - 1], b = BEANRGB[i], f = clamp((T - a[0]) / (b[0] - a[0]));
      return a[1].map((c, k) => Math.round(lerp(c, b[1][k], f)));
    }
  }
  const rgb = (c, m = 1, al = 1) => `rgba(${Math.round(Math.min(255, c[0] * m))},${Math.round(Math.min(255, c[1] * m))},${Math.round(Math.min(255, c[2] * m))},${al})`;
  let uid = 0;

  /* ---------- the roast curve: bean temp, exhaust, rate of rise, gas ---------- */
  function curve(v) {
    const K = .06, span = v.dropS - v.tpS;
    const xe = x => x + K * (Math.exp(-x / K) - 1);              // eases the rise out of the turning point
    const f = x => (1 - Math.exp(-v.a * xe(x))), F1 = f(1);
    const bt = s => s <= v.tpS ? v.tpT + (v.chargeT - v.tpT) * Math.pow(1 - s / v.tpS, 2.2) : v.tpT + (v.dropT - v.tpT) * f(clamp((s - v.tpS) / span, 0, 1.2)) / F1;
    const et = s => bt(s) + 18 + 60 * (s / 70) * Math.exp(1 - s / 70);
    const ror = s => (bt(s + 2) - bt(s - 2)) / 4 * 60;
    const find = T => { let lo = v.tpS, hi = v.dropS; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (bt(m) < T) lo = m; else hi = m; } return (lo + hi) / 2; };
    const fcS = find(196), deS = find(150);
    const gas = s => s < 6 ? 0 : s < fcS - 120 ? 76 : s < fcS ? lerp(76, 54, (s - fcS + 120) / 120) : lerp(54, 40, (s - fcS) / (v.dropS - fcS));
    return { bt, et, ror, fcS, deS, gas, dtr: (v.dropS - fcS) / v.dropS };
  }

  /* ---------- bean particles (positions are pure functions of time) ---------- */
  function makeBeans(v) {
    const R = rng(v.seed), fc = curve(v).fcS;
    const beans = Array.from({ length: N }, (_, i) => ({
      rad: .4 + .52 * Math.sqrt(R()), sp: .3 + .18 * R(), ph: R(), spin: R() * 6.28, sv: (R() - .5) * 5, tone: .86 + R() * .26,
      tIn: CH0 + .02 + (i / N) * .5 + R() * .06, tOut: D0 + .04 + (i / N) * .52 + R() * .05,
      ta: R() * 6.28, tr: Math.sqrt(R()) * .92, pop: fc + R() * Math.min(80, v.dropS - fc - 6)
    }));
    const hop = Array.from({ length: HB }, () => { const y = 20 + R() * 46, w = lerp(44, 12, (y - 20) / 46); return { x: C.x + (R() - .5) * 2 * w, y: y + 2, spin: R() * 6.28, tone: .86 + R() * .26 }; }).sort((a, b) => b.y - a.y);
    return { beans, hop };
  }
  function tumble(b, now) {
    const u = (b.ph + now / 1000 * b.sp) % 1, cut = .74;
    const a0 = (24 + (1 - b.rad) * 40) * Math.PI / 180, a1 = (196 - (1 - b.rad) * 50) * Math.PI / 180, r = C.r * b.rad;
    if (u < cut) { const a = lerp(a0, a1, u / cut); return [C.x + Math.cos(a) * r, C.y + Math.sin(a) * r]; }
    const f = (u - cut) / (1 - cut), p0 = [C.x + Math.cos(a1) * r, C.y + Math.sin(a1) * r], p1 = [C.x + Math.cos(a0) * r, C.y + Math.sin(a0) * r];
    const cx = C.x - 6, cy = C.y + 4, k = 1 - f;
    return [k * k * p0[0] + 2 * k * f * cx + f * f * p1[0], k * k * p0[1] + 2 * k * f * cy + f * f * p1[1]];
  }
  function trayXY(b, now, t) { const a = b.ta + now / 1000 * .35 + (t - D0) * .2; return [TRAY.x + Math.cos(a) * b.tr * TRAY.rx * .9, TRAY.y + Math.sin(a) * b.tr * TRAY.ry * .8]; }
  function chuteXY(f) { return [lerp(CHUTE[0][0], CHUTE[1][0], f), lerp(CHUTE[0][1], CHUTE[1][1], f) - 3]; }

  function palette(el) {
    const cs = getComputedStyle(el), g = n => cs.getPropertyValue('--ember-' + n).trim();
    const o = {}; ['wall', 'wall-2', 'floor', 'metal', 'metal-2', 'metal-hi', 'trim', 'drum', 'tray', 'tray-in', 'label', 'smoke', 'crack', 'roast', 'text', 'muted', 'panel', 'line-c', 'ok', 'warn', 'cyan', 'accent'].forEach(k => { o[k.replace('-', '')] = g(k); });
    o.light = el.dataset.theme === 'light';
    return o;
  }
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function bean(c, x, y, a, col, s = 1, flat = 1) {
    c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s * flat);
    c.fillStyle = col; c.beginPath(); c.ellipse(0, 0, 4.6, 3.2, 0, 0, 6.283); c.fill();
    c.fillStyle = 'rgba(255,255,255,.16)'; c.beginPath(); c.ellipse(-.8, -1.1, 2.6, 1.2, 0, 0, 6.283); c.fill();
    c.strokeStyle = 'rgba(0,0,0,.42)'; c.lineWidth = 1; c.beginPath(); c.moveTo(-3.3, .3); c.quadraticCurveTo(0, -1.2, 3.3, .3); c.stroke();
    c.restore();
  }

  /* ---------- one frame of the roaster ---------- */
  function drawScene(c, S, t, now, pal) {
    const { v, cv, beans, hop } = S, rs = clamp((t - CH0) / (D0 - CH0)) * v.dropS, rsd = Math.min(rs, v.dropS);
    const T = t < CH0 ? 24 : cv.bt(rsd), col = beanRGB(T), gas = t < D0 ? cv.gas(rsd) / 100 : Math.max(0, .4 - (t - D0) * .5);
    const heat = clamp((cv.bt(rsd) - 60) / 160);
    c.clearRect(0, 0, W, H);
    // wall + floor
    let g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, pal.wall2); g.addColorStop(1, pal.wall); c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.strokeStyle = pal.linec; c.lineWidth = 1; c.globalAlpha = .55;
    for (let y = 40; y < 336; y += 36) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); for (let x = (y / 36 % 2) * 36; x < W; x += 72) { c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + 36); c.stroke(); } }
    c.globalAlpha = 1;
    c.fillStyle = pal.floor; c.fillRect(0, 338, W, H - 338);
    g = c.createRadialGradient(C.x, 300, 10, C.x, 300, 260); g.addColorStop(0, `rgba(255,140,50,${.1 + gas * .16})`); g.addColorStop(1, 'rgba(255,140,50,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H);

    // exhaust stack + smoke
    c.fillStyle = pal.metal2; c.fillRect(342, 30, 22, 70); c.fillStyle = pal.metal; c.fillRect(338, 26, 30, 8);
    c.fillStyle = pal.metalhi; c.globalAlpha = .35; c.fillRect(345, 34, 3, 64); c.globalAlpha = 1;
    const fc = cv.fcS, smokeLv = t < CH0 ? .18 : rs < fc ? .25 + .25 * rs / fc : .9;
    for (let k = 0; k < 16; k++) {
      const age = (now / 1000 * .42 + k / 16) % 1, x = 353 + Math.sin(age * 4 + k * 1.7) * 7 + age * 26, y = 24 - age * 30, r = 4 + age * 15;
      c.fillStyle = pal.smoke; c.globalAlpha = (1 - age) * .5 * smokeLv * clamp(age * 6); c.beginPath(); c.arc(x, y, r, 0, 6.283); c.fill();
    }
    c.globalAlpha = 1;

    // hopper (with the green beans waiting)
    c.fillStyle = pal.metal; c.beginPath(); c.moveTo(C.x - 54, 12); c.lineTo(C.x + 54, 12); c.lineTo(C.x + 15, 72); c.lineTo(C.x - 15, 72); c.closePath(); c.fill();
    c.fillStyle = pal.drum; c.beginPath(); c.moveTo(C.x - 48, 17); c.lineTo(C.x + 48, 17); c.lineTo(C.x + 12, 69); c.lineTo(C.x - 12, 69); c.closePath(); c.fill();
    const entered = beans.filter(b => t >= b.tIn).length, left = Math.ceil(HB * (1 - entered / N));
    for (let i = 0; i < left; i++) { const h = hop[i]; bean(c, h.x, h.y, h.spin, rgb(beanRGB(24), h.tone)); }
    c.fillStyle = pal.trim; c.fillRect(C.x - 56, 10, 112, 4);
    c.fillStyle = pal.metal2; c.fillRect(C.x - 10, 72, 20, 26);

    // roaster body + legs
    c.fillStyle = pal.metal2; c.fillRect(150, 300, 10, 38); c.fillRect(364, 300, 10, 38);
    g = c.createLinearGradient(128, 0, 396, 0); g.addColorStop(0, pal.metal2); g.addColorStop(.45, pal.metal); g.addColorStop(1, pal.metal2);
    c.fillStyle = g; rr(c, 128, 94, 268, 218, 20); c.fill();
    c.strokeStyle = pal.metalhi; c.globalAlpha = .5; c.lineWidth = 1.5; rr(c, 129, 95, 266, 216, 19); c.stroke(); c.globalAlpha = 1;
    // control strip: three dials and the gas lamp
    for (let k = 0; k < 3; k++) { c.fillStyle = pal.metal2; c.beginPath(); c.arc(152, 130 + k * 34, 9, 0, 6.283); c.fill(); c.strokeStyle = pal.trim; c.lineWidth = 1.6; c.beginPath(); const a = -2.2 + (k === 0 ? gas * 3.4 : k === 1 ? heat * 3.4 : .8 + Math.sin(now / 900) * .1); c.moveTo(152, 130 + k * 34); c.lineTo(152 + Math.cos(a) * 7, 130 + k * 34 + Math.sin(a) * 7); c.stroke(); }
    c.fillStyle = gas > .02 ? '#FF8A3D' : pal.metalhi; c.shadowColor = '#FF8A3D'; c.shadowBlur = gas > .02 ? 10 : 0; c.beginPath(); c.arc(152, 236, 4, 0, 6.283); c.fill(); c.shadowBlur = 0;

    // burner slot + flames
    c.fillStyle = pal.drum; rr(c, 190, 278, 144, 28, 9); c.fill();
    c.save(); rr(c, 190, 278, 144, 28, 9); c.clip();
    for (let k = 0; k < 10; k++) {
      const x = 199 + k * 14, n = Math.sin(now / 90 + k * 2.1) * .5 + Math.sin(now / 53 + k * 5.3) * .5, h = gas * (16 + 14 * gas) * (.82 + .18 * n);
      if (h < 1) continue;
      const fg = c.createLinearGradient(0, 304, 0, 304 - Math.max(h, 1)); fg.addColorStop(0, 'rgba(70,120,255,.95)'); fg.addColorStop(.35, 'rgba(120,170,255,.8)'); fg.addColorStop(.6, 'rgba(255,170,70,.85)'); fg.addColorStop(1, 'rgba(255,110,40,0)');
      c.fillStyle = fg; c.beginPath(); c.moveTo(x - 5.5, 304); c.quadraticCurveTo(x - 6, 304 - h * .5, x + n * 2, 304 - h); c.quadraticCurveTo(x + 6, 304 - h * .5, x + 5.5, 304); c.fill();
    }
    c.restore();

    // drum
    c.fillStyle = pal.trim; c.beginPath(); c.arc(C.x, C.y, C.r + 12, 0, 6.283); c.fill();
    c.fillStyle = pal.metal2; c.beginPath(); c.arc(C.x, C.y, C.r + 8, 0, 6.283); c.fill();
    c.save(); c.beginPath(); c.arc(C.x, C.y, C.r, 0, 6.283); c.clip();
    c.fillStyle = pal.drum; c.fillRect(C.x - C.r, C.y - C.r, C.r * 2, C.r * 2);
    g = c.createRadialGradient(C.x, C.y + C.r, 6, C.x, C.y + 20, C.r * 1.3); g.addColorStop(0, `rgba(255,120,40,${.12 + heat * .5 * (t < D0 + .5 ? 1 : .4)})`); g.addColorStop(1, 'rgba(255,120,40,0)');
    c.fillStyle = g; c.fillRect(C.x - C.r, C.y - C.r, C.r * 2, C.r * 2);
    const spin = now / 1000 * 2.1;
    c.strokeStyle = 'rgba(160,170,200,.16)'; c.lineWidth = 5; c.lineCap = 'round';
    for (let k = 0; k < 4; k++) { const a = spin + k * Math.PI / 2; c.beginPath(); c.moveTo(C.x + Math.cos(a) * 14, C.y + Math.sin(a) * 14); c.quadraticCurveTo(C.x + Math.cos(a + .5) * 50, C.y + Math.sin(a + .5) * 50, C.x + Math.cos(a + .9) * (C.r - 4), C.y + Math.sin(a + .9) * (C.r - 4)); c.stroke(); }
    c.fillStyle = 'rgba(160,170,200,.25)'; c.beginPath(); c.arc(C.x, C.y, 8, 0, 6.283); c.fill();
    // beans: falling in, tumbling, leaving through the door
    const pops = [];
    for (const b of beans) {
      if (t < b.tIn || t >= b.tOut + .1) continue;
      let p = tumble(b, now);
      const fin = (t - b.tIn) / .3;
      if (fin < 1) { const e = easeIn(fin); p = [lerp(C.x + (b.ph - .5) * 8, p[0], e), lerp(C.y - C.r - 6, p[1], e)]; }
      if (t >= b.tOut) { const f = (t - b.tOut) / .1; p = [lerp(p[0], DOOR.x, f), lerp(p[1], DOOR.y, f)]; }
      bean(c, p[0], p[1], b.spin + now / 1000 * b.sv, rgb(col, b.tone));
      if (rs >= b.pop && rs - b.pop < 9 && t < D0) pops.push([p[0], p[1], (rs - b.pop) / 9]);
    }
    for (const [x, y, f] of pops) {
      c.strokeStyle = `rgba(255,214,140,${(1 - f) * .95})`; c.lineWidth = 1.6; c.beginPath(); c.arc(x, y, 3 + f * 11, 0, 6.283); c.stroke();
      c.fillStyle = `rgba(255,236,190,${(1 - f)})`; c.beginPath(); c.arc(x, y, 2.6 * (1 - f) + .5, 0, 6.283); c.fill();
      for (let k = 0; k < 3; k++) { const a = k * 2.1 + x, d = 4 + f * 16; c.fillStyle = `rgba(230,200,150,${(1 - f) * .8})`; c.fillRect(x + Math.cos(a) * d, y + Math.sin(a) * d - f * 8, 2, 1.4); }
    }
    c.restore();
    // glass highlight + face bolts + door
    c.strokeStyle = 'rgba(255,255,255,.12)'; c.lineWidth = 6; c.beginPath(); c.arc(C.x, C.y, C.r - 10, 3.6, 4.6); c.stroke();
    c.fillStyle = pal.metalhi; for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + .39; c.beginPath(); c.arc(C.x + Math.cos(a) * (C.r + 6), C.y + Math.sin(a) * (C.r + 6), 1.8, 0, 6.283); c.fill(); }
    const dOpen = t >= D0 - .05 && t < D0 + .9 ? clamp((t - D0 + .05) / .12) * clamp((D0 + .9 - t) / .15) : 0;
    c.save(); c.translate(DOOR.x, DOOR.y); c.rotate(.6 - dOpen * 1.1);
    c.fillStyle = pal.metal; rr(c, -2, -14, 16, 28, 4); c.fill(); c.strokeStyle = pal.trim; c.lineWidth = 1.5; c.stroke(); c.restore();

    // chute + cooling tray
    c.strokeStyle = pal.metal; c.lineWidth = 12; c.lineCap = 'round'; c.beginPath(); c.moveTo(DOOR.x + 8, DOOR.y + 4); c.lineTo(CHUTE[0][0], CHUTE[0][1]); c.lineTo(CHUTE[1][0], CHUTE[1][1]); c.stroke();
    c.strokeStyle = pal.drum; c.lineWidth = 6; c.beginPath(); c.moveTo(CHUTE[0][0], CHUTE[0][1] - 2); c.lineTo(CHUTE[1][0], CHUTE[1][1] - 2); c.stroke();
    c.fillStyle = pal.metal2; c.fillRect(TRAY.x - 80, TRAY.y + 14, 9, 34); c.fillRect(TRAY.x + 72, TRAY.y + 14, 9, 34); c.fillRect(TRAY.x - 26, TRAY.y + 22, 52, 22);
    c.fillStyle = pal.metalhi; c.globalAlpha = .4; for (let k = 0; k < 4; k++) c.fillRect(TRAY.x - 20 + k * 12, TRAY.y + 27, 6, 12); c.globalAlpha = 1;
    c.fillStyle = pal.tray; c.beginPath(); c.ellipse(TRAY.x, TRAY.y + 14, TRAY.rx, TRAY.ry, 0, 0, Math.PI); c.lineTo(TRAY.x - TRAY.rx, TRAY.y); c.ellipse(TRAY.x, TRAY.y, TRAY.rx, TRAY.ry, 0, Math.PI, 0, true); c.closePath(); c.fill();
    c.fillStyle = pal.trim; c.beginPath(); c.ellipse(TRAY.x, TRAY.y, TRAY.rx, TRAY.ry, 0, 0, 6.283); c.fill();
    c.fillStyle = pal.trayin; c.beginPath(); c.ellipse(TRAY.x, TRAY.y + 1, TRAY.rx - 5, TRAY.ry - 3.5, 0, 0, 6.283); c.fill();
    c.save(); c.beginPath(); c.ellipse(TRAY.x, TRAY.y + 1, TRAY.rx - 5, TRAY.ry - 3.5, 0, 0, 6.283); c.clip();
    c.strokeStyle = 'rgba(160,170,200,.14)'; c.lineWidth = 1; for (let k = -5; k <= 5; k++) { c.beginPath(); c.moveTo(TRAY.x + k * 22, TRAY.y - 30); c.lineTo(TRAY.x + k * 22, TRAY.y + 30); c.stroke(); }
    const coolCol = beanRGB(Math.min(cv.bt(v.dropS), 230)), cool = t > D0 ? clamp((t - D0 - .6) / 1.6) : 0;
    for (const b of beans) {
      const land = b.tOut + .1 + .3;
      if (t < land) continue;
      const p = trayXY(b, now, t), f = clamp((t - land) / .25), drop = (1 - back(f)) * 14;
      bean(c, p[0], p[1] - drop, b.spin + (t - land) * 2, rgb(coolCol, b.tone * (1 - cool * .08)), .82, .7);
    }
    c.restore();
    // beans sliding down the chute + arcing into the tray
    for (const b of beans) {
      const f = (t - b.tOut - .1) / .3;
      if (f < 0 || f >= 1) continue;
      const p = f < .6 ? chuteXY(f / .6) : (() => { const q = (f - .6) / .4, e = trayXY(b, now, t); return [lerp(CHUTE[1][0], e[0], q), lerp(CHUTE[1][1], e[1], q) - Math.sin(q * Math.PI) * 14]; })();
      bean(c, p[0], p[1], b.spin + f * 9, rgb(col, b.tone));
    }
    // stirring arms
    const arm = now / 1000 * 1.4;
    c.strokeStyle = pal.trim; c.lineWidth = 3; c.lineCap = 'round';
    for (let k = 0; k < 2; k++) { const a = arm + k * Math.PI; c.beginPath(); c.moveTo(TRAY.x, TRAY.y - 6); c.lineTo(TRAY.x + Math.cos(a) * (TRAY.rx - 14), TRAY.y - 2 + Math.sin(a) * (TRAY.ry - 6)); c.stroke(); }
    c.fillStyle = pal.metal; c.fillRect(TRAY.x - 5, TRAY.y - 22, 10, 18); c.fillStyle = pal.trim; c.beginPath(); c.arc(TRAY.x, TRAY.y - 6, 4.5, 0, 6.283); c.fill();
    // steam from fresh beans
    if (t > D0 + .3) {
      const lv = clamp((t - D0 - .3) / .5) * (1 - clamp((t - END - 2) / 3) * .7);
      for (let k = 0; k < 12; k++) {
        const age = (now / 1000 * .5 + k / 12) % 1, x = TRAY.x - 80 + (k * 37 % 160) + Math.sin(age * 5 + k) * 6, y = TRAY.y - 6 - age * 46, r = 3 + age * 10;
        c.fillStyle = pal.smoke; c.globalAlpha = (1 - age) * .45 * lv * clamp(age * 5); c.beginPath(); c.arc(x, y, r, 0, 6.283); c.fill();
      }
      c.globalAlpha = 1;
    }

    // first crack: shockwave ring + label
    if (t < D0 + .9 && rs >= fc) {
      const f = clamp((rs - fc) / 26);
      if (f < 1) { c.strokeStyle = `rgba(255,197,107,${(1 - f) * .9})`; c.lineWidth = 3 * (1 - f) + 1; c.beginPath(); c.arc(C.x, C.y, C.r + 14 + f * 46, 0, 6.283); c.stroke(); }
      const a = clamp((rs - fc) / 10) * (t < D0 ? 1 : clamp((D0 + .9 - t) / .4)), s = back(clamp((rs - fc) / 12));
      c.save(); c.globalAlpha = a; c.translate(414, 150); c.scale(s, s);
      const lab = 'FIRST CRACK ' + mmss(fc); c.font = '700 11px Inter, ui-sans-serif, system-ui, sans-serif'; const lw = c.measureText(lab).width + 20;
      c.fillStyle = pal.crack; c.shadowColor = pal.crack; c.shadowBlur = 14; rr(c, -2, -14, lw, 26, 13); c.fill(); c.shadowBlur = 0;
      c.fillStyle = '#1A1206'; c.textBaseline = 'middle'; c.fillText(lab, 8, -1);
      c.restore();
    }

    // HUD: roast clock + probe
    const phase = t < CH0 ? 'Preheat' : t >= D0 ? (t < D0 + 1 ? 'Drop' : 'Cooling') : rs < cv.deS ? 'Drying' : rs < fc ? 'Maillard' : 'Development';
    c.fillStyle = pal.light ? 'rgba(255,255,255,.86)' : 'rgba(11,13,18,.72)'; rr(c, 14, 14, 112, 66, 12); c.fill();
    c.strokeStyle = pal.linec; c.lineWidth = 1; c.stroke();
    c.font = '600 9.5px Inter, ui-sans-serif, system-ui, sans-serif'; c.fillStyle = pal.muted; c.textBaseline = 'alphabetic'; c.fillText(phase.toUpperCase(), 25, 31);
    c.font = '700 22px Inter, ui-sans-serif, system-ui, sans-serif'; c.fillStyle = pal.text; c.fillText(mmss(t < CH0 ? 0 : rsd), 24, 56);
    c.font = '600 11px Inter, ui-sans-serif, system-ui, sans-serif'; c.fillStyle = pal.roast; c.fillText((t < CH0 ? v.chargeT : cv.bt(rsd)).toFixed(1) + ' °C', 25, 72);
    // bean colour chip
    c.fillStyle = rgb(col); c.beginPath(); c.arc(108, 64, 7, 0, 6.283); c.fill(); c.strokeStyle = pal.linec; c.stroke();
    return { rs: rsd, T, col, phase };
  }

  /* ---------- SVG helpers + series ---------- */
  const el = (tag, attrs, parent) => { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); if (parent) parent.appendChild(n); return n; };
  function sparks(v) {
    const R = rng(v.seed + 5), base = [v.week, curve(v).dtr * 100, v.loss, v.cup];
    return base.map((b, j) => Array.from({ length: 12 }, (_, i) => b * (1 + (R() - .5) * .09 + (i / 11 - .5) * v.deltas[j] / 100)));
  }

  function mount(root, opt) {
    opt = Object.assign({ start: 0, duration: 7600, autoplay: true }, opt || {});
    const data = opt.data || DATA, id = 'em' + (++uid);
    const q = s => root.querySelector(s), qa = s => Array.from(root.querySelectorAll(s));
    const canvas = q('.em-canvas'), ctx = canvas.getContext('2d'), wrap = q('.em-scene'), tip = q('.em-scene .em-tip'), stamp = q('.em-stamp');
    let idx = clamp(opt.start | 0, 0, data.length - 1), S, pal, t0 = -1e9, raf = 0, last = {}, alive = true, cssW = 0, stamped = false;

    // segmented coffee switch
    const seg = q('.em-seg'), thumb = q('.em-seg-thumb');
    data.forEach((v, i) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.idx = i; b.textContent = v.coffee; b.addEventListener('click', () => api.setRoast(i)); seg.appendChild(b); });
    const placeThumb = () => { const b = seg.querySelector('[aria-pressed="true"]'); if (b) { thumb.style.width = b.offsetWidth + 'px'; thumb.style.transform = 'translateX(' + b.offsetLeft + 'px)'; } };

    // theme
    const themeBtn = q('[data-em="theme"]');
    const SUN = '<svg class="em-ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"/></svg>';
    const MOON = '<svg class="em-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5Z"/></svg>';
    const setTheme = th => { root.dataset.theme = th; themeBtn.innerHTML = th === 'dark' ? SUN : MOON; themeBtn.setAttribute('aria-label', th === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'); pal = palette(root); };
    themeBtn.addEventListener('click', () => setTheme(root.dataset.theme === 'dark' ? 'light' : 'dark'));
    setTheme(root.dataset.theme === 'light' ? 'light' : 'dark');

    // drawer (phones)
    const menu = q('[data-em="menu"]'), scrim = q('.em-scrim');
    const drawer = open => { root.classList.toggle('is-open', open); menu.setAttribute('aria-expanded', open); };
    menu.addEventListener('click', () => drawer(!root.classList.contains('is-open')));
    scrim.addEventListener('click', () => drawer(false));
    root.addEventListener('keydown', e => { if (e.key === 'Escape') drawer(false); });
    q('[data-em="play"]').addEventListener('click', () => api.play());

    // canvas sizing
    const size = () => {
      const w = wrap.clientWidth; if (!w || w === cssW) return; cssW = w;
      const dpr = Math.min(2, window.devicePixelRatio || 1), h = w * H / W;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); canvas.style.height = h + 'px';
      ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    };
    const ro = window.ResizeObserver ? new ResizeObserver(() => { size(); placeThumb(); if (L && line.clientWidth && (line.clientWidth < 500) !== L.narrow) buildCurve(); }) : null;
    if (ro) { ro.observe(wrap); ro.observe(seg); } else window.addEventListener('resize', size);

    const tnow = () => (performance.now() - t0) * END / opt.duration;
    const set = (key, node, val) => { if (node && last[key] !== val) { last[key] = val; node.textContent = val; } };

    // canvas hover tooltip
    canvas.addEventListener('pointermove', e => {
      const r = canvas.getBoundingClientRect(), x = (e.clientX - r.left) * W / r.width, y = (e.clientY - r.top) * H / r.height;
      const v = S.v, t = tnow(), rs = clamp((t - CH0) / (D0 - CH0)) * v.dropS, inDrum = t >= CH0 && t < D0 + .7;
      let html = '';
      if (Math.hypot(x - C.x, y - C.y) < C.r + 12) html = `<b>Drum · ${inDrum ? v.charge.toFixed(1) + ' kg ' + v.coffee : 'empty'}</b><span>${(t < CH0 ? v.chargeT : S.cv.bt(rs)).toFixed(1)} °C bean · ${Math.round(S.cv.et(rs))} °C exhaust · 58 rpm</span>`;
      else if (x > C.x - 56 && x < C.x + 56 && y < 74) html = `<b>Hopper</b><span>${t < CH0 + .5 ? v.charge.toFixed(1) + ' kg green ' + v.coffee + ' ready' : 'Empty · next: Cerrado espresso'}</span>`;
      else if (Math.abs(x - TRAY.x) < TRAY.rx && Math.abs(y - TRAY.y) < TRAY.ry + 16) html = `<b>Cooling tray</b><span>${t > D0 + .4 ? (v.charge * (1 - v.loss / 100)).toFixed(1) + ' kg roasted · ' + v.level : 'Waiting for drop'}</span>`;
      else if (y > 280 && y < 306 && x > 196 && x < 328) html = `<b>Burner</b><span>Gas ${Math.round(t < D0 ? S.cv.gas(rs) : 0)}% · airflow 60%</span>`;
      if (!html) { tip.classList.remove('is-on'); return; }
      tip.innerHTML = html; tip.classList.add('is-on');
      const wr = wrap.getBoundingClientRect(), px = e.clientX - wr.left, py = e.clientY - wr.top;
      tip.style.transform = `translate(${Math.max(4, Math.min(px + 12, wrap.clientWidth - tip.offsetWidth - 4))}px, ${Math.max(4, py - tip.offsetHeight - 10)}px)`;
    });
    canvas.addEventListener('pointerleave', () => tip.classList.remove('is-on'));

    /* ----- static-per-roast DOM ----- */
    const kpis = qa('[data-kpi]');
    function build() {
      const v = S.v, cv = S.cv;
      q('[data-em="title"]').textContent = 'Roaster 1 · ' + v.name.split(' · ')[0];
      q('[data-em="sub"]').textContent = 'Halden Street Roasters · Roaster 1 · batch #' + v.batch + ' · ' + v.charge.toFixed(1) + ' kg ' + v.coffee;
      q('[data-em="batch"]').textContent = '#' + v.batch + ' · ' + v.at;
      canvas.setAttribute('aria-label', `Drum roaster replaying batch ${v.batch}, ${v.name}: charged at ${v.chargeT} °C, first crack at ${mmss(cv.fcS)}, dropped at ${mmss(v.dropS)} and ${v.dropT} °C into the cooling tray`);
      q('[data-em="facts"]').innerHTML = [['Lot', v.name.split(' · ')[1]], ['Process', v.process], ['Charge', v.charge.toFixed(1) + ' kg green'], ['Profile', v.profile],
        ['Level', v.level + ' · Agtron ' + v.agtron], ['Yield', (v.charge * (1 - v.loss / 100)).toFixed(1) + ' kg']].map(f => `<div><dt>${f[0]}</dt><dd>${f[1]}</dd></div>`).join('');
      stamp.className = 'em-stamp is-' + v.status[0]; stamp.textContent = v.status[1] + (v.status[0] === 'ok' ? ' · ' + v.cup.toFixed(2) : '');
      qa('.em-seg button').forEach((b, i) => b.setAttribute('aria-pressed', i === idx));
      placeThumb();
      // phases
      const ph = [cv.deS, cv.fcS - cv.deS, v.dropS - cv.fcS];
      qa('[data-em="phase"] > span').forEach((s, i) => { s.style.flex = ph[i].toFixed(1) + ' 1 0'; });
      q('[data-em="phasel"]').innerHTML = ['Drying', 'Maillard', 'Development'].map((n, i) => `<span data-ph="${i}"><b>${n}</b> ${mmss(ph[i])} · ${Math.round(ph[i] / v.dropS * 100)}%</span>`).join('');
      // sparks + deltas
      sparks(v).forEach((s, j) => {
        const mn = Math.min(...s), mx = Math.max(...s), pts = s.map((y, i) => [i * 92 / 11, 27 - (y - mn) / (mx - mn || 1) * 22]);
        const d = 'M' + pts.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L');
        q(`[data-spark="${j}"]`).setAttribute('d', d); q(`[data-sparka="${j}"]`).setAttribute('d', d + 'L92 30L0 30Z');
        const good = v.deltas[j] > 0 === (j !== 2), dn = q(`[data-delta="${j}"]`);
        dn.textContent = (v.deltas[j] > 0 ? '+' : '') + v.deltas[j].toFixed(1) + '%'; dn.className = 'em-delta ' + (good ? 'up' : 'down');
      });
      buildCurve(); buildStock(); buildBars(); buildDonut(); buildTable();
    }

    // roast curve (draws in sync with the replay)
    const line = q('.em-lchart svg'), ltip = q('.em-lchart .em-tip');
    let L = null;
    if (ro) ro.observe(line);
    function buildCurve() {
      const v = S.v, cv = S.cv, narrow = line.clientWidth > 0 && line.clientWidth < 500, w = narrow ? 420 : 600, h = narrow ? 300 : 250, pl = 34, pr = 30, pt = 22, pb = 26, xm = Math.ceil((v.dropS + 50) / 60) * 60;
      const X = s => pl + s / xm * (w - pl - pr), Yt = T => pt + (1 - (T - 40) / 200) * (h - pt - pb), Yr = r => pt + (1 - r / 30) * (h - pt - pb);
      line.setAttribute('viewBox', `0 0 ${w} ${h}`); line.innerHTML = '';
      const defs = el('defs', {}, line), gr = el('linearGradient', { id: id + 'g', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
      el('stop', { offset: 0, 'stop-color': 'var(--ember-roast)', 'stop-opacity': .28 }, gr); el('stop', { offset: 1, 'stop-color': 'var(--ember-roast)', 'stop-opacity': 0 }, gr);
      const clip = el('rect', { x: 0, y: 0, width: 0, height: h }, el('clipPath', { id: id + 'c' }, defs));
      const bands = [[0, cv.deS, 'dry', 'Drying'], [cv.deS, cv.fcS, 'maillard', 'Maillard'], [cv.fcS, v.dropS, 'dev', 'Dev']].map(b => {
        const r = el('rect', { x: X(b[0]), y: pt, width: X(b[1]) - X(b[0]), height: h - pt - pb, fill: `var(--ember-${b[2]})`, class: 'em-band' }, line);
        const tx = el('text', { x: (X(b[0]) + X(b[1])) / 2, y: pt - 8, 'text-anchor': 'middle', class: 'em-band-t' }, line); tx.textContent = b[3];
        return [r, tx, b[0]];
      });
      for (let T = 50; T <= 250; T += 50) { const y = Yt(T); if (y < pt - 1) continue; el('line', { x1: pl, x2: w - pr, y1: y, y2: y, class: 'em-grid' }, line); el('text', { x: pl - 8, y: y + 4, 'text-anchor': 'end', class: 'em-axis' }, line).textContent = T + '°'; }
      for (let r = 0; r <= 30; r += 10) el('text', { x: w - pr + 8, y: Yr(r) + 4, class: 'em-axis' }, line).textContent = r;
      for (let s = 0; s <= xm; s += 120) el('text', { x: X(s), y: h - 6, 'text-anchor': 'middle', class: 'em-axis' }, line).textContent = (s / 60) + ':00';
      const path = (fn, a, b, Y) => { let d = ''; for (let s = a; s <= b; s += 4) d += (d ? 'L' : 'M') + X(s).toFixed(1) + ' ' + Y(fn(s)).toFixed(1); return d; };
      const g = el('g', { 'clip-path': `url(#${id}c)` }, line);
      const btD = path(cv.bt, 0, v.dropS, Yt);
      el('path', { d: btD + `L${X(v.dropS)} ${h - pb}L${pl} ${h - pb}Z`, fill: `url(#${id}g)` }, g);
      el('path', { d: path(cv.et, 0, v.dropS, Yt), class: 'em-et' }, g);
      el('path', { d: path(cv.ror, v.tpS + 24, v.dropS, Yr), class: 'em-ror' }, g);
      el('path', { d: btD, class: 'em-bt' }, g);
      const mk = (s, T, label, color, dx, dy, anchor) => {
        const m = el('g', { class: 'em-mark', style: `color:var(--ember-${color})` }, line);
        el('line', { x1: X(s), x2: X(s), y1: Yt(T), y2: h - pb }, m); el('circle', { cx: X(s), cy: Yt(T), r: 4.5 }, m);
        el('text', { x: X(s) + dx, y: Yt(T) + dy, 'text-anchor': anchor }, m).textContent = label;
        return [m, s];
      };
      const marks = [mk(v.tpS, v.tpT, 'TP ' + mmss(v.tpS) + ' · ' + v.tpT + '°', 'peri', 0, 20, 'middle'), mk(cv.deS, 150, 'Dry end ' + mmss(cv.deS), 'dry', 8, 16, 'start'),
        mk(cv.fcS, 196, '1st crack ' + mmss(cv.fcS), 'crack', -6, -34, 'end'), mk(v.dropS, v.dropT, 'Drop ' + v.dropT + '°', 'roast', 4, -32, 'end')];
      const head = el('circle', { r: 4.5, class: 'em-head' }, line), cross = el('line', { y1: pt, y2: h - pb, class: 'em-cross' }, line), dot = el('circle', { r: 4, class: 'em-dot' }, line);
      L = { clip, head, X, Yt, pl, pr, w, h, cross, dot, xm, bands, marks, narrow };
    }
    line.addEventListener('pointermove', e => {
      if (!L) return;
      const r = line.getBoundingClientRect(), x = (e.clientX - r.left) * L.w / r.width, s = clamp((x - L.pl) / (L.w - L.pl - L.pr) * L.xm, 0, S.v.dropS), cv = S.cv;
      const px = L.X(s), py = L.Yt(cv.bt(s));
      L.cross.setAttribute('x1', px); L.cross.setAttribute('x2', px); L.dot.setAttribute('cx', px); L.dot.setAttribute('cy', py);
      line.classList.add('is-hover'); ltip.innerHTML = `<b>${mmss(s)}</b><span>Bean ${cv.bt(s).toFixed(1)}° · exhaust ${Math.round(cv.et(s))}° · RoR ${s > S.v.tpS + 20 ? cv.ror(s).toFixed(1) : '—'}</span>`; ltip.classList.add('is-on');
      ltip.style.transform = `translate(${clamp(px / L.w * r.width - ltip.offsetWidth / 2, 0, r.width - ltip.offsetWidth)}px, ${Math.max(0, py / L.h * r.height - ltip.offsetHeight - 12)}px)`;
    });
    line.addEventListener('pointerleave', () => { line.classList.remove('is-hover'); ltip.classList.remove('is-on'); });

    const stockList = q('[data-em="stock"]');
    function buildStock() {
      const cur = S.v.name.split(' · ')[0];
      stockList.innerHTML = STOCK.map((s, i) => `<li class="${s[2] === 0 ? 'is-out' : s[4] < 7 ? 'is-low' : ''}" style="${s[0] === cur ? 'font-weight:650' : ''}"><span>${s[0]}<small>${s[1]}</small></span><b class="em-num">${s[2] === 0 ? 'Out · due Thu' : s[2] + ' kg'} <small>${s[2] ? '· ' + s[4] + ' d' : ''}</small></b><span class="em-sbar"><i style="--w:${(s[2] / s[3]).toFixed(3)};--d:${i * 70}ms"></i></span></li>`).join('');
      stockList.classList.remove('is-in'); void stockList.offsetWidth; requestAnimationFrame(() => stockList.classList.add('is-in'));
    }
    function buildBars() {
      const box = q('[data-em="bars"]'), mx = 240, target = 180;
      box.innerHTML = DAYS.map((val, i) => `<i class="${i === DAYS.length - 1 ? 'is-today' : val && val < target ? 'over' : ''}" style="--h:${(Math.max(val, 2) / mx).toFixed(3)};--d:${i * 32}ms${val ? '' : ';opacity:.35'}" title="${val ? val + ' kg' : 'Closed'}"></i>`).join('') + `<span class="em-target" style="bottom:${target / mx * 100}%"><em>Target ${target} kg</em></span>`;
      box.classList.remove('is-in'); void box.offsetWidth; requestAnimationFrame(() => box.classList.add('is-in'));
      q('[data-em="barsx"]').innerHTML = ['23 Nov', '26', '29', '2 Dec', 'Today'].map(s => `<span>${s}</span>`).join('');
      q('[data-em="peak"]').textContent = Math.max(...DAYS) + ' kg'; q('[data-em="over"]').textContent = DAYS.filter(x => x && x < target).length + ' of 12 days';
    }
    function buildDonut() {
      const svg = q('.em-donut svg'), Cc = 2 * Math.PI * 64;
      svg.querySelectorAll('.em-seg-arc').forEach(n => n.remove());
      let acc = 0;
      MIX.forEach((m, i) => {
        const len = Cc * m[1] / 100, c = el('circle', { cx: 80, cy: 80, r: 64, fill: 'none', 'stroke-width': 15, class: 'em-seg-arc', stroke: `var(--ember-${m[2]})`, transform: 'rotate(-90 80 80)' }, svg);
        c.style.strokeDasharray = `0 ${Cc}`; c.style.strokeDashoffset = -acc; c.style.transitionDelay = i * 90 + 'ms';
        requestAnimationFrame(() => requestAnimationFrame(() => { c.style.strokeDasharray = `${Math.max(0, len - 3)} ${Cc}`; }));
        acc += len;
      });
      q('[data-em="mix"]').innerHTML = MIX.map(m => `<li><i style="background:var(--ember-${m[2]})"></i><span>${m[0]}</span><b class="em-num">${m[1]}%</b></li>`).join('');
    }
    function buildTable() {
      const rows = LOG.concat(data.map((v, i) => { const cv = curve(v); return [v.batch, v.at, v.name, v.process, v.level, v.agtron, v.charge, v.chargeT + '° → ' + v.dropT + '°', mmss(v.dropS), cv.dtr * 100, v.loss, v.cup, v.status[1], v.status[0], i]; }));
      q('.em-table tbody').innerHTML = rows.reverse().map(r => `<tr class="${r[14] === idx ? 'is-current' : ''}"><td>${r[14] >= 0 ? `<button type="button" class="em-vlink" data-goto="${r[14]}">#${r[0]}</button>` : `<span class="em-vname">#${r[0]}</span>`}<small>${r[1]}</small></td><td>${r[2]}<small>${r[3]}</small></td><td><span class="em-lv"><i style="background:rgb(${beanRGB(250 - r[5]).join(',')})"></i>${r[4]}</span><small>Agtron ${r[5]}</small></td><td>${r[7]}<small>${(+r[6]).toFixed(1)} kg</small></td><td>${r[8]}<small>DTR ${(+r[9]).toFixed(1)}%</small></td><td>${(+r[10]).toFixed(1)}%</td><td><b>${(+r[11]).toFixed(2)}</b></td><td><span class="em-chip is-${r[13]}">${r[12]}</span></td></tr>`).join('');
    }
    q('.em-table').addEventListener('click', e => { const b = e.target.closest('[data-goto]'); if (b) { api.setRoast(+b.dataset.goto); const card = q('.em-roastcard'); if (card.scrollIntoView) card.scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'center' }); } });

    /* ----- per frame: canvas, readouts, curve ----- */
    const rd = n => q(`[data-rd="${n}"]`), swatch = q('[data-em="swatch"]'), phaseI = qa('[data-em="phase"] i'), live = q('[data-em="live"]');
    function frame(now) {
      if (!alive) return;
      raf = requestAnimationFrame(frame);
      size(); if (!cssW) return;
      const t = tnow(), v = S.v, cv = S.cv;
      const st = drawScene(ctx, S, t, now, pal), rs = st.rs, p = rs / v.dropS, pe = easeOut(clamp(t / (D0 + .4)));
      const bt = t < CH0 ? v.chargeT : cv.bt(rs);
      rd('bt').firstChild.nodeValue = bt.toFixed(1);
      set('ror', rd('ror').firstChild, t < CH0 || rs < v.tpS + 20 ? '—' : cv.ror(rs).toFixed(1));
      set('time', rd('time'), mmss(t < CH0 ? 0 : rs));
      set('et', rd('et').firstChild, String(Math.round(t < CH0 ? v.chargeT + 22 : cv.et(rs))));
      set('gas', rd('gas').firstChild, String(Math.round(t < D0 ? cv.gas(rs) : 0)));
      swatch.style.background = rgb(st.col);
      const vals = [(v.week * pe).toFixed(1) + ' kg', (cv.dtr * 100 * pe).toFixed(1) + '%', (v.loss * pe).toFixed(1) + '%', (v.cup * pe).toFixed(2)];
      kpis.forEach((n, i) => set('k' + i, n, vals[i]));
      set('ks0', q('[data-kpi-sub="0"]'), v.batches + ' batches');
      set('ks1', q('[data-kpi-sub="1"]'), 'target 15–22%');
      set('ks2', q('[data-kpi-sub="2"]'), 'green → roasted');
      set('ks3', q('[data-kpi-sub="3"]'), 'SCA points');
      set('pill', q('[data-em="pill"]'), String(Math.round(37 * pe)));
      set('mirror', q('[data-kpi-mirror]'), fmt(2846 * pe));
      // phase strip
      const bounds = [0, cv.deS, cv.fcS, v.dropS];
      phaseI.forEach((n, i) => { n.style.transform = `scaleX(${t < CH0 ? 0 : clamp((rs - bounds[i]) / (bounds[i + 1] - bounds[i])).toFixed(4)})`; });
      const cur = t < CH0 || t >= D0 ? -1 : rs < cv.deS ? 0 : rs < cv.fcS ? 1 : 2;
      if (last.ph !== cur) { last.ph = cur; qa('[data-ph]').forEach((n, i) => n.classList.toggle('is-now', i === cur)); }
      // curve
      if (L) {
        L.clip.setAttribute('width', (L.pl + (L.X(rs) - L.pl) + (t >= D0 ? 4 : 0)).toFixed(1));
        L.head.setAttribute('cx', L.X(rs)); L.head.setAttribute('cy', L.Yt(cv.bt(rs))); L.head.style.opacity = t >= CH0 && t < D0 ? 1 : 0;
        L.bands.forEach(b => { const on = t >= CH0 && rs > b[2]; b[0].classList.toggle('is-on', on); b[1].classList.toggle('is-on', on); });
        L.marks.forEach(m => { const on = t >= CH0 && rs >= m[1] - .5; if (m[0].classList.contains('is-on') !== on) m[0].classList.toggle('is-on', on); });
      }
      if (t >= STAMP && !stamped) { stamped = true; stamp.classList.add('is-on'); }
      if (t < END) { set('live', live, t < CH0 ? 'Charging ' + v.charge.toFixed(1) + ' kg…' : t < D0 ? 'Roasting · ' + mmss(rs) + ' · ' + st.phase : t < D0 + 1 ? 'Dropping into the cooler…' : 'Cooling…'); live.classList.add('is-busy'); }
      else { set('live', live, 'Live · ' + v.status[1]); live.classList.remove('is-busy'); }
    }

    const api = {
      setRoast(i, o) {
        idx = ((i % data.length) + data.length) % data.length;
        const v = data[idx]; S = Object.assign({ v, cv: curve(v) }, makeBeans(v)); last = {}; build();
        if (!o || o.replay !== false) api.play(); else { t0 = -1e9; stamped = false; }
        if (opt.onReplay) opt.onReplay({ index: idx, coffee: v.name, batch: v.batch, status: v.status[1] });
        return api;
      },
      next() { return api.setRoast(idx + 1); },
      play() { t0 = RM ? -1e9 : performance.now(); stamped = false; stamp.classList.remove('is-on'); return api; },
      theme(th) { setTheme(th); return api; },
      get index() { return idx; },
      destroy() { alive = false; cancelAnimationFrame(raf); if (ro) ro.disconnect(); }
    };
    const v0 = data[idx]; S = Object.assign({ v: v0, cv: curve(v0) }, makeBeans(v0)); build();
    if (opt.autoplay) api.play();
    raf = requestAnimationFrame(frame);
    return api;
  }

  window.Ember = { mount, data: DATA, curve };
  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('[data-ember]:not([data-ember-manual])').forEach(n => mount(n));
  });
})();
