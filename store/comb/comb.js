/* Comb — apiary & honey farm dashboard · Kodehelix UI · kodehelix.in
   Plain JavaScript, zero dependencies. Comb.mount(el, options) returns a controller.
   The apiary scene is drawn on <canvas>; the charts are hand-built SVG. */
(() => {
  'use strict';
  const RM = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const W = 720, H = 372;                                        // logical size of the scene
  const T_OUT = .8, T_DW = .26, T_IN = .72, TRIP = T_OUT + T_DW + T_IN;
  const ARR0 = 2.0, ARR1 = 6.0, CAP0 = 6.05, CAP1 = 6.95, SW0 = 6.95, SW1 = 7.7, STAMP = 7.2, END = 8.2;
  const HEX = 12.4, CW = Math.sqrt(3) * HEX, RH = 1.5 * HEX, COLS = 12, ROWS = 14;
  const FR = { x: 22, y: 34, w: 316, h: 296 }, X0 = 56.4, Y0 = 61.1;
  const HV = { x: 418, base: 318, w: 88 }, ENT = { x: 418, y: 307 }, GROUND = 322;
  const FLOWERS = [[484, 334, 150, 1], [518, 328, 204, 1.08], [552, 342, 134, .95], [588, 330, 196, 1.04], [626, 336, 238, 1.12], [662, 344, 160, 1], [700, 332, 212, 1.04]];
  const POLLEN = ['#E8892B', '#F2C230', '#C9572E', '#9A6BD0', '#E8892B'];

  /* ---------- demo data (swap for your own via options.data) ---------- */
  // hive: id, frames of bees, queen year, temperament, supers, varroa /100, weight kg, today kg, fill, capped, last check, status [tone, text]
  const H_ = (id, str, q, tmp, sup, var_, wt, today, fill, cap, chk, st, seed) => ({ id, str, queen: q, temper: tmp, supers: sup, varroa: var_, weight: wt, today, fill, cap, check: chk, status: st, seed });
  const DATA = [
    { key: 'Mustard', name: 'Mustard yard', place: 'Sitapur Road fields', flora: 'Mustard in full bloom', honey: '#F1D27A', style: 'cluster', petal: '#F6D53F', petal2: '#FBE77E',
      season: 612.4, colonies: 16, healthy: 15, gain: 1.84, varroa: 1.1, deltas: [18.6, 6.7, 12.4, -15.2], seed: 7, peak: 1840, fog: [0, 1], flowAt: [9, 27],
      hives: [H_('M-1', 9, 2025, 'Calm', 3, .8, 61.4, 3.6, .93, .8, '6 Dec', ['ok', 'Ready to harvest'], 11), H_('M-2', 8, 2026, 'Calm', 2, 1.2, 52.8, 2.9, .86, .58, '6 Dec', ['cyan', 'Capping'], 12), H_('M-3', 7, 2024, 'Lively', 2, 2.4, 47.1, 2.2, .72, .42, '4 Dec', ['warn', 'Requeen soon'], 13)] },
    { key: 'Ajwain', name: 'Ajwain yard', place: 'Barabanki farm lanes', flora: 'Ajwain umbels', honey: '#C47A22', style: 'umbel', petal: '#F3F0E2', petal2: '#FFFFFF',
      season: 274.8, colonies: 10, healthy: 8, gain: 1.12, varroa: 2.6, deltas: [-4.2, -10.0, -6.1, 21.4], seed: 31, peak: 1210, fog: [0, 1, 2], flowAt: [14, 29],
      hives: [H_('A-1', 8, 2025, 'Calm', 2, 1.9, 50.6, 2.4, .82, .56, '5 Dec', ['cyan', 'Capping'], 21), H_('A-2', 9, 2025, 'Lively', 3, 1.4, 58.2, 3.1, .88, .7, '7 Dec', ['warn', 'Swarm cells'], 22), H_('A-3', 6, 2024, 'Defensive', 1, 3.4, 39.8, 1.3, .56, .24, '3 Dec', ['bad', 'Treat varroa'], 23)] },
    { key: 'Eucalyptus', name: 'Eucalyptus yard', place: 'Kukrail forest edge', flora: 'Eucalyptus blossom', honey: '#DE9A2E', style: 'puff', petal: '#F2ECCB', petal2: '#E9D98B',
      season: 436.1, colonies: 14, healthy: 14, gain: 2.06, varroa: .7, deltas: [24.8, 0, 19.2, -22.0], seed: 19, peak: 2260, fog: [0], flowAt: [4, 22],
      hives: [H_('E-1', 10, 2026, 'Calm', 3, .6, 64.9, 4.1, .96, .86, '7 Dec', ['ok', 'Ready to harvest'], 31), H_('E-2', 9, 2025, 'Calm', 3, .9, 60.2, 3.7, .9, .74, '7 Dec', ['ok', 'Ready to harvest'], 32), H_('E-3', 8, 2025, 'Lively', 2, 1.1, 54.0, 3.0, .84, .6, '5 Dec', ['cyan', 'Capping'], 33)] },
    { key: 'Wildflower', name: 'Wildflower yard', place: 'Malihabad orchards', flora: 'Mixed wildflowers', honey: '#EAAE35', style: 'daisy', petal: '#F28DB2', petal2: '#B98AF0',
      season: 352.6, colonies: 12, healthy: 11, gain: 1.38, varroa: 1.5, deltas: [7.4, 0, 4.1, 3.8], seed: 53, peak: 1560, fog: [], flowAt: [12, 24],
      hives: [H_('W-1', 9, 2025, 'Calm', 2, 1.0, 55.7, 2.8, .88, .66, '6 Dec', ['ok', 'Ready to harvest'], 41), H_('W-2', 7, 2026, 'Calm', 2, 1.6, 48.3, 2.1, .76, .5, '4 Dec', ['cyan', 'Capping'], 42), H_('W-3', 8, 2024, 'Lively', 2, 2.1, 51.2, 2.4, .8, .48, '2 Dec', ['warn', 'Queen 3 yrs old'], 43)] }
  ];
  const MIX = [['Mustard', 38, 'mustard'], ['Eucalyptus', 26, 'honey'], ['Wildflower', 20, 'peri'], ['Ajwain', 16, 'ajwain']];
  const QCOL = { 2026: ['#F4F4F4', 'white'], 2025: ['#3B7BFF', 'blue'], 2024: ['#19C37D', 'green'], 2023: ['#FF5A6E', 'red'] };

  /* ---------- helpers ---------- */
  const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeOut = t => 1 - Math.pow(1 - t, 3);
  const inOut = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const back = t => { const c = 2.2; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
  const fmt = n => Math.round(n).toLocaleString('en-US');
  const NS = 'http://www.w3.org/2000/svg';
  const qb = (a, b, c, k) => { const m = 1 - k; return [m * m * a[0] + 2 * m * k * b[0] + k * k * c[0], m * m * a[1] + 2 * m * k * b[1] + k * k * c[1]]; };
  const clock = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(Math.floor(m % 60)).padStart(2, '0');
  const dayLabel = i => { const d = new Date(2026, 10, 9 + i); return d.getDate() + ' ' + ['Nov', 'Dec'][d.getMonth() - 10]; };

  const VARS = ['honey', 'honey-2', 'wax', 'sky-0', 'sky-1', 'hill', 'ground', 'grass', 'wood', 'wood-hi', 'wood-lo', 'wall', 'cell', 'cell-lo', 'cap', 'brood', 'box', 'box-2', 'roof', 'stem', 'label', 'text', 'panel'];
  function palette(el) { const cs = getComputedStyle(el), p = {}; VARS.forEach(k => { p[k] = cs.getPropertyValue('--comb-' + k).trim(); }); p.dark = el.dataset.theme !== 'light'; return p; }
  function hexPath(c, x, y, r) { c.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 180 * (60 * i - 90); c[i ? 'lineTo' : 'moveTo'](x + r * Math.cos(a), y + r * Math.sin(a)); } c.closePath(); }
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }

  /* ---------- the frame: brood nest, pollen ring, honey arch, bee trips ---------- */
  function layout(hv) {
    const R = rng(hv.seed * 97 + 3), cells = [], bx = X0 + 5.5 * CW, by = Y0 + 9.6 * RH, rx = 50 + hv.str * 3.2, ry = 40 + hv.str * 2;
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const x = X0 + c * CW + (r % 2 ? CW / 2 : 0), y = Y0 + r * RH, d = Math.hypot((x - bx) / rx, (y - by) / ry) + (R() - .5) * .14;
      const type = d < 1 ? (R() < .13 ? 'larva' : 'brood') : d < 1.32 && R() < .66 ? 'pollen' : 'honey';
      cells.push({ x, y, r, c, d, type, pc: POLLEN[R() * POLLEN.length | 0], la: R() * 6.28, ta: 1e9, capT: 1e9, k: R() });
    }
    const honey = cells.filter(c => c.type === 'honey').sort((a, b) => (b.d + b.k * .5) - (a.d + a.k * .5));
    const N = Math.round(honey.length * hv.fill), NC = Math.round(N * hv.cap);
    honey.forEach((c, i) => {
      if (i >= N) return;
      c.ta = ARR0 + (ARR1 - ARR0) * i / Math.max(1, N - 1) + (R() - .5) * .12;
      c.fl = R() * FLOWERS.length | 0; c.o1 = R(); c.o2 = R(); c.ex = (R() - .5) * 22; c.fx = (R() - .5) * 10; c.ph = R() * 6.28;
      if (i < NC) c.capT = CAP0 + (c.y - Y0) / (ROWS * RH) * (CAP1 - CAP0 - .22) + R() * .07;
    });
    const trips = honey.slice(0, N);
    return { cells, honey, trips, N, NC };
  }

  /* ---------- one flower (sways; bees aim for its head) ---------- */
  function flowerHead(i, now) { const f = FLOWERS[i], sw = Math.sin(now / 1000 * 1.15 + i * 1.7) * 3.2 * f[2] / 200; return [f[0] + sw, f[1] - f[2] + Math.abs(sw) * .2]; }
  function drawFlower(c, i, now, v, pal) {
    const f = FLOWERS[i], [hx, hy] = flowerHead(i, now), s = f[3];
    c.strokeStyle = pal.stem; c.lineWidth = 2.4 * s; c.lineCap = 'round';
    c.beginPath(); c.moveTo(f[0], f[1]); c.quadraticCurveTo(f[0] + (hx - f[0]) * .2 - 4, (f[1] + hy) / 2, hx, hy); c.stroke();
    // leaves
    c.fillStyle = pal.stem;
    [[.55, 1], [.32, -1]].forEach(([k, side]) => {
      const lx = lerp(f[0], hx, k), ly = lerp(f[1], hy, k);
      c.save(); c.translate(lx, ly); c.rotate(side * .9 - .2); c.beginPath(); c.ellipse(side * 9 * s, 0, 10 * s, 3.6 * s, 0, 0, 6.29); c.fill(); c.restore();
    });
    c.save(); c.translate(hx, hy);
    if (v.style === 'cluster') {               // mustard raceme: little four-petal flowers up the tip
      for (let k = 0; k < 9; k++) {
        const a = k * 2.4, rr2 = 3 + k * 1.15, px = Math.cos(a) * rr2 * .9, py = -k * 3.1 + Math.sin(a) * 2.5;
        c.fillStyle = k % 3 ? v.petal : v.petal2;
        for (let p = 0; p < 4; p++) { c.beginPath(); c.ellipse(px + Math.cos(p * 1.571 + a) * 2.6 * s, py + Math.sin(p * 1.571 + a) * 2.6 * s, 2.3 * s, 1.6 * s, p * 1.571 + a, 0, 6.29); c.fill(); }
      }
    } else if (v.style === 'umbel') {          // ajwain umbel: rays fanning out to tiny white clusters
      c.strokeStyle = pal.stem; c.lineWidth = 1.2;
      for (let k = 0; k < 7; k++) {
        const a = -Math.PI + .35 + k * (Math.PI - .7) / 6, ex = Math.cos(a) * 17 * s, ey = Math.sin(a) * 12 * s - 2;
        c.beginPath(); c.moveTo(0, 6); c.lineTo(ex, ey); c.stroke();
        c.fillStyle = v.petal; for (let p = 0; p < 5; p++) { c.beginPath(); c.arc(ex + Math.cos(p * 1.26) * 2.6, ey + Math.sin(p * 1.26) * 2.6 - 1, 1.7 * s, 0, 6.29); c.fill(); }
        c.fillStyle = v.petal2; c.beginPath(); c.arc(ex, ey - 1, 1.5, 0, 6.29); c.fill();
      }
    } else if (v.style === 'puff') {           // eucalyptus: round puff of stamens with pale tips
      c.strokeStyle = v.petal; c.lineWidth = 1.1;
      for (let k = 0; k < 28; k++) {
        const a = k / 28 * 6.2832, l = (10 + (k % 3) * 2.2) * s;
        c.beginPath(); c.moveTo(Math.cos(a) * 3, Math.sin(a) * 3); c.lineTo(Math.cos(a) * l, Math.sin(a) * l); c.stroke();
        c.fillStyle = v.petal2; c.beginPath(); c.arc(Math.cos(a) * l, Math.sin(a) * l, 1.3, 0, 6.29); c.fill();
      }
      c.fillStyle = '#9DB36A'; c.beginPath(); c.arc(0, 0, 3.6 * s, 0, 6.29); c.fill();
    } else {                                    // wildflower daisy
      const col = i % 2 ? v.petal : v.petal2;
      c.fillStyle = col;
      for (let p = 0; p < 9; p++) { const a = p / 9 * 6.2832; c.beginPath(); c.ellipse(Math.cos(a) * 7.5 * s, Math.sin(a) * 7.5 * s, 6.2 * s, 2.6 * s, a, 0, 6.29); c.fill(); }
      c.fillStyle = '#F4B63A'; c.beginPath(); c.arc(0, 0, 4.2 * s, 0, 6.29); c.fill();
      c.fillStyle = 'rgba(120,60,10,.35)'; c.beginPath(); c.arc(.8, .8, 2.2 * s, 0, 6.29); c.fill();
    }
    c.restore();
  }

  /* ---------- the static backdrop: sky, hill, hive, frame with brood + pollen ---------- */
  function drawStatic(c, S, pal) {
    const v = S.v, hv = S.hv;
    let g = c.createLinearGradient(0, 0, 0, GROUND); g.addColorStop(0, pal['sky-0']); g.addColorStop(1, pal['sky-1']);
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    g = c.createRadialGradient(650, 54, 4, 650, 54, 170); g.addColorStop(0, pal.dark ? 'rgba(255,196,90,.2)' : 'rgba(255,190,70,.4)'); g.addColorStop(1, 'rgba(255,190,70,0)');
    c.fillStyle = g; c.fillRect(380, 0, 340, 240);
    c.fillStyle = pal.dark ? 'rgba(255,214,140,.9)' : 'rgba(255,200,90,.95)'; c.beginPath(); c.arc(650, 54, 15, 0, 6.29); c.fill();
    c.fillStyle = pal.hill; c.beginPath(); c.moveTo(340, GROUND); c.bezierCurveTo(430, 262, 520, 300, 600, 272); c.bezierCurveTo(660, 254, 700, 268, 720, 262); c.lineTo(720, GROUND); c.closePath(); c.fill();
    c.fillStyle = pal.ground; c.fillRect(0, GROUND, W, H - GROUND);
    c.strokeStyle = pal.grass; c.lineWidth = 1.4; const R = rng(5);
    for (let i = 0; i < 70; i++) { const x = 340 + R() * 380, y = GROUND + 6 + R() * 44; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 2 + R() * 4, y - 5 - R() * 6); c.stroke(); }
    // hive: stand, brood box, supers, lid
    const hx = HV.x - HV.w / 2;
    c.fillStyle = pal['wood-lo']; c.fillRect(hx + 6, HV.base - 4, 6, 14); c.fillRect(hx + HV.w - 12, HV.base - 4, 6, 14); c.fillRect(hx - 2, HV.base - 6, HV.w + 4, 6);
    c.fillStyle = 'rgba(0,0,0,.18)'; c.beginPath(); c.ellipse(HV.x, HV.base + 11, 58, 5, 0, 0, 6.29); c.fill();
    const boxes = [[HV.base - 6 - 52, 52]];
    for (let k = 0; k < hv.supers; k++) boxes.push([boxes[boxes.length - 1][0] - 30, 30]);
    boxes.forEach(([y, h], k) => {
      g = c.createLinearGradient(hx, 0, hx + HV.w, 0); g.addColorStop(0, pal.box); g.addColorStop(1, pal['box-2']);
      c.fillStyle = g; rr(c, hx, y, HV.w, h - 1.5, 3); c.fill();
      c.fillStyle = 'rgba(255,255,255,.14)'; c.fillRect(hx + 2, y + 1, HV.w - 4, 1.5);
      c.fillStyle = 'rgba(0,0,0,.22)'; rr(c, HV.x - 12, y + h / 2 - 4, 24, 5, 2.5); c.fill();
      if (k === 0) { c.fillStyle = 'rgba(255,255,255,.9)'; c.font = '700 11px ' + 'Inter, ui-sans-serif, system-ui, sans-serif'; c.textAlign = 'center'; c.fillText(hv.id, HV.x, y + 20); }
    });
    const top = boxes[boxes.length - 1][0];
    c.fillStyle = pal.roof; rr(c, hx - 6, top - 13, HV.w + 12, 13, 3); c.fill();
    c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(hx - 4, top - 12, HV.w + 8, 2);
    c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(hx - 4, top - 1, HV.w + 8, 1.5);
    c.fillStyle = '#0A0B10'; rr(c, ENT.x - 22, ENT.y - 3, 44, 5, 2); c.fill();
    c.fillStyle = pal['wood-hi']; c.beginPath(); c.moveTo(ENT.x - 26, ENT.y + 3); c.lineTo(ENT.x + 26, ENT.y + 3); c.lineTo(ENT.x + 32, ENT.y + 9); c.lineTo(ENT.x - 32, ENT.y + 9); c.closePath(); c.fill();
    // inspection frame
    c.fillStyle = pal.label; c.font = '600 10.5px Inter, ui-sans-serif, system-ui, sans-serif'; c.textAlign = 'left';
    c.fillText(('HIVE ' + hv.id + ' · FRAME 5 · LIVE SCALE').split('').join(String.fromCharCode(8202)), FR.x, 20);
    c.save(); c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = 18; c.shadowOffsetY = 8;
    c.fillStyle = pal.wood; c.fillRect(FR.x, FR.y, FR.w, FR.h); c.restore();
    g = c.createLinearGradient(0, FR.y - 6, 0, FR.y + 12); g.addColorStop(0, pal['wood-hi']); g.addColorStop(1, pal.wood);
    c.fillStyle = g; rr(c, FR.x - 14, FR.y - 6, FR.w + 28, 16, 3); c.fill();
    c.strokeStyle = 'rgba(0,0,0,.14)'; c.lineWidth = 1;
    for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(FR.x - 10 + i * 6, FR.y + 3 + i % 2); c.bezierCurveTo(FR.x + 90, FR.y + 1 + i % 3, FR.x + 200, FR.y + 6 - i % 2, FR.x + FR.w + 10, FR.y + 3); c.stroke(); }
    c.fillStyle = pal.wall; c.fillRect(FR.x + 10, FR.y + 10, FR.w - 20, FR.h - 20);
    c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(FR.x + 10, FR.y + 10, FR.w - 20, 3); c.fillRect(FR.x + 10, FR.y + 10, 3, FR.h - 20);
    c.save(); c.beginPath(); c.rect(FR.x + 10, FR.y + 10, FR.w - 20, FR.h - 20); c.clip();
    S.L.cells.forEach(cl => {
      hexPath(c, cl.x, cl.y, HEX - 1.3); c.fillStyle = pal.cell; c.fill();
      hexPath(c, cl.x + .6, cl.y + .8, HEX * .6); c.fillStyle = pal['cell-lo']; c.fill();
      if (cl.type === 'brood') {
        hexPath(c, cl.x, cl.y, HEX - 1.8); c.fillStyle = pal.brood; c.fill();
        c.fillStyle = 'rgba(255,240,210,.28)'; c.beginPath(); c.ellipse(cl.x - 2.5, cl.y - 3, 4, 2.2, -.4, 0, 6.29); c.fill();
        c.fillStyle = 'rgba(70,35,10,.28)'; c.beginPath(); c.arc(cl.x + .5, cl.y + .8, 1.6, 0, 6.29); c.fill();
      } else if (cl.type === 'larva') {
        c.strokeStyle = 'rgba(246,238,219,.85)'; c.lineWidth = 2; c.lineCap = 'round'; c.beginPath(); c.arc(cl.x, cl.y + .5, 3, cl.la, cl.la + 3.6); c.stroke();
      } else if (cl.type === 'pollen') {
        c.fillStyle = cl.pc; c.beginPath(); c.arc(cl.x, cl.y + .5, HEX * .56, 0, 6.29); c.fill();
        c.fillStyle = 'rgba(255,255,255,.25)'; c.beginPath(); c.arc(cl.x - 2, cl.y - 2, 2, 0, 6.29); c.fill();
        c.fillStyle = 'rgba(0,0,0,.18)'; c.beginPath(); c.arc(cl.x + 2.4, cl.y + 2, 1.2, 0, 6.29); c.arc(cl.x - 1.6, cl.y + 3, .9, 0, 6.29); c.fill();
      }
    });
    c.restore();
  }

  /* ---------- a bee ---------- */
  function drawBee(c, x, y, ang, now, carry, ph, s) {
    c.save(); c.translate(x, y); c.rotate(ang); c.scale(s, s);
    if (carry > 0) { const g = c.createRadialGradient(0, 0, 0, 0, 0, 11); g.addColorStop(0, `rgba(255,205,90,${.55 * carry})`); g.addColorStop(1, 'rgba(255,205,90,0)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 11, 0, 6.29); c.fill(); }
    const f = .35 + .65 * Math.abs(Math.sin(now * .06 + ph));
    c.fillStyle = 'rgba(225,238,255,.62)';
    c.beginPath(); c.ellipse(-.5, -3.2 * f - .5, 3.4, 2 * f + .4, -.35, 0, 6.29); c.fill();
    c.beginPath(); c.ellipse(-.5, 3.2 * f + .5, 3.4, 2 * f + .4, .35, 0, 6.29); c.fill();
    c.fillStyle = '#F3B634'; c.beginPath(); c.ellipse(0, 0, 4.6, 2.9, 0, 0, 6.29); c.fill();
    c.save(); c.clip(); c.fillStyle = '#2A1C0E'; c.fillRect(-2.6, -3, 1.5, 6); c.fillRect(.2, -3, 1.5, 6); c.fillRect(-5, -3, 1.2, 6); c.restore();
    c.fillStyle = '#2A1C0E'; c.beginPath(); c.arc(4.6, 0, 2, 0, 6.29); c.fill();
    if (carry > .4) { c.fillStyle = '#E8892B'; c.beginPath(); c.arc(-1, 2.8, 1.3, 0, 6.29); c.arc(-1, -2.8, 1.3, 0, 6.29); c.fill(); }
    c.restore();
  }
  function tripPos(cl, t, now) {
    const s = cl.ta - TRIP; if (t < s || t >= cl.ta) return null;
    const u = t - s, fh = flowerHead(cl.fl, now), fp = [fh[0] + cl.fx, fh[1] - 5];
    if (u < T_OUT) {
      const p0 = [ENT.x + cl.ex, ENT.y - 2], p1 = [(p0[0] + fp[0]) / 2, Math.min(p0[1], fp[1]) - 34 - cl.o1 * 70];
      return [qb(p0, p1, fp, inOut(u / T_OUT)), 0];
    }
    if (u < T_OUT + T_DW) { const k = (u - T_OUT) / T_DW; return [[fp[0] + Math.cos(k * 9 + cl.ph) * 3.4, fp[1] + Math.sin(k * 7 + cl.ph) * 2.4], k]; }
    const k = inOut((u - T_OUT - T_DW) / T_IN), p1 = [(fp[0] + cl.x) / 2 + 30, Math.min(fp[1], cl.y) - 46 - cl.o2 * 80];
    return [qb(fp, p1, [cl.x, cl.y], k), 1];
  }

  /* ---------- one frame of the scene ---------- */
  function drawScene(c, S, t, now, pal, staticCanvas) {
    const v = S.v, L = S.L;
    c.drawImage(staticCanvas, 0, 0, W, H);
    // honey + caps
    c.save(); c.beginPath(); c.rect(FR.x + 10, FR.y + 10, FR.w - 20, FR.h - 20); c.clip();
    const ir = HEX - 2.1;
    let arrived = 0, capped = 0;
    for (const cl of L.trips) {
      if (t < cl.ta) continue; arrived++;
      const f = easeOut(clamp((t - cl.ta) / .45)), ck = clamp((t - cl.capT) / .32);
      if (ck < 1) {
        c.save(); hexPath(c, cl.x, cl.y, ir); c.clip();
        const top = cl.y + ir - 2 * ir * f;
        c.fillStyle = v.honey; c.globalAlpha = .93; c.fillRect(cl.x - ir, top, 2 * ir, cl.y + ir - top + 1);
        c.globalAlpha = .3 * f; c.fillStyle = '#FFF6DC'; c.beginPath(); c.ellipse(cl.x - 3, Math.max(top + 2, cl.y - 4.5), 3.6, 1.6, -.3, 0, 6.29); c.fill();
        c.restore(); c.globalAlpha = 1;
      }
      if (ck > 0) {
        capped++;
        hexPath(c, cl.x, cl.y, (HEX - 1.9) * Math.max(.01, back(ck))); c.fillStyle = pal.cap; c.fill();
        c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.ellipse(cl.x - 2.6, cl.y - 3.2, 3.4 * ck, 1.7 * ck, -.4, 0, 6.29); c.fill();
        c.fillStyle = 'rgba(150,100,30,.12)'; c.beginPath(); c.arc(cl.x + 1, cl.y + 1.5, 2.6 * ck, 0, 6.29); c.fill();
        if (ck < 1) { c.globalAlpha = 1 - ck; c.strokeStyle = '#FFF3C4'; c.lineWidth = 2; hexPath(c, cl.x, cl.y, HEX * (1 + ck * .5)); c.stroke(); c.globalAlpha = 1; }
      }
      const sp = (t - cl.ta) / .38;
      if (sp < 1) {
        c.globalAlpha = (1 - sp) * .9; c.strokeStyle = pal['honey-2'] || '#FFD36E'; c.lineWidth = 2.2 * (1 - sp) + .5;
        c.beginPath(); c.arc(cl.x, cl.y, 4 + sp * 15, 0, 6.29); c.stroke();
        c.globalAlpha = (1 - sp) * .55; c.fillStyle = '#FFF1C4'; hexPath(c, cl.x, cl.y, HEX - 2); c.fill(); c.globalAlpha = 1;
      }
    }
    // light sweep across the frame once it's capped
    if (t > SW0 && t < SW1) {
      const k = (t - SW0) / (SW1 - SW0), sx = lerp(FR.x - 120, FR.x + FR.w + 60, inOut(k));
      const g = c.createLinearGradient(sx, 0, sx + 110, 0); g.addColorStop(0, 'rgba(255,240,200,0)'); g.addColorStop(.5, 'rgba(255,240,200,.38)'); g.addColorStop(1, 'rgba(255,240,200,0)');
      c.globalCompositeOperation = 'lighter'; c.fillStyle = g; c.beginPath(); c.moveTo(sx + 40, FR.y); c.lineTo(sx + 150, FR.y); c.lineTo(sx + 70, FR.y + FR.h); c.lineTo(sx - 40, FR.y + FR.h); c.closePath(); c.fill();
      c.globalCompositeOperation = 'source-over';
    }
    c.restore();
    // flowers
    for (let i = 0; i < FLOWERS.length; i++) drawFlower(c, i, now, v, pal);
    // bees: guards at the entrance + every trip in flight (with a light trail)
    let flying = 0;
    if (!RM) for (let i = 0; i < 4; i++) {
      const a = now / 1000 * (1.6 + i * .2) + i * 1.6, x = ENT.x + Math.cos(a) * (20 + i * 3), y = ENT.y - 14 - i * 4 + Math.sin(a * 2) * 7;
      const ang = Math.atan2(Math.cos(a * 2) * 14, -Math.sin(a) * (20 + i * 3));
      drawBee(c, x, y, ang, now, 0, i, .95);
    }
    c.lineCap = 'round';
    for (const cl of L.trips) {
      const p = tripPos(cl, t, now); if (!p) continue; flying++;
      const q = tripPos(cl, t - .035, now) || p, ang = Math.atan2(p[0][1] - q[0][1], p[0][0] - q[0][0]);
      let prev = p[0];
      for (let j = 1; j <= 5; j++) {
        const r = tripPos(cl, t - j * .03, now); if (!r) break;
        c.strokeStyle = p[1] >= 1 ? `rgba(255,200,90,${.42 * (1 - j / 6)})` : `rgba(200,215,255,${.22 * (1 - j / 6)})`;
        c.lineWidth = 2.2 * (1 - j / 7); c.beginPath(); c.moveTo(prev[0], prev[1]); c.lineTo(r[0][0], r[0][1]); c.stroke(); prev = r[0];
      }
      drawBee(c, p[0][0], p[0][1], ang, now, p[1], cl.ph, 1.05);
    }
    return { arrived, capped, flying };
  }

  /* ---------- SVG helpers + series ---------- */
  const el = (tag, attrs, parent) => { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); if (parent) parent.appendChild(n); return n; };
  function weights(v) {
    const R = rng(v.seed + 9); let w = 36 + R() * 4, ly = 34 + R() * 4; const out = [];
    for (let i = 0; i < 30; i++) {
      const flow = Math.exp(-Math.pow((i - (v.flowAt[0] + v.flowAt[1]) / 2) / ((v.flowAt[1] - v.flowAt[0]) / 2.2), 2));
      const g = flow * v.gain * 1.1 + (R() - .5) * .5 - .12; w += g; ly += flow * v.gain * .7 + (R() - .5) * .45 - .1;
      out.push([w, ly, g]);
    }
    return out;
  }
  function sparks(v) {
    const R = rng(v.seed + 5), base = [v.season, v.healthy, v.gain, v.varroa];
    return base.map((b, j) => Array.from({ length: 12 }, (_, i) => b * (1 + (R() - .5) * .1 + (i / 11 - .5) * (v.deltas[j] || 4) / 100)));
  }
  function traffic(v) {
    const R = rng(v.seed + 2);
    return Array.from({ length: 12 }, (_, i) => { const h = 7 + i, base = Math.exp(-Math.pow((h - 12.6) / 3.2, 2)); return Math.round(v.peak * (v.fog.includes(i) ? .14 + R() * .1 : base * (.86 + R() * .18))); });
  }

  let uid = 0;
  function mount(root, opt) {
    opt = Object.assign({ start: 0, duration: 8200, autoplay: true }, opt || {});
    const data = opt.data || DATA, id = 'cb' + (++uid);
    const q = s => root.querySelector(s), qa = s => Array.from(root.querySelectorAll(s));
    const canvas = q('.cb-canvas'), ctx = canvas.getContext('2d'), wrap = q('.cb-scene'), tip = q('.cb-scene .cb-tip'), stamp = q('.cb-stamp');
    const stat = document.createElement('canvas'), sctx = stat.getContext('2d');
    let idx = clamp(opt.start | 0, 0, data.length - 1), hidx = 0, S, pal, t0 = -1e9, raf = 0, last = {}, alive = true, cssW = 0, stamped = false, statKey = '';

    // segmented yard switch
    const seg = q('.cb-seg'), thumb = q('.cb-seg-thumb');
    data.forEach((v, i) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.idx = i; b.textContent = v.key; b.addEventListener('click', () => api.setYard(i)); seg.appendChild(b); });
    const placeThumb = () => { const b = seg.querySelector('[aria-pressed="true"]'); if (b) { thumb.style.width = b.offsetWidth + 'px'; thumb.style.transform = 'translateX(' + b.offsetLeft + 'px)'; } };

    // theme
    const themeBtn = q('[data-cb="theme"]');
    const SUN = '<svg class="cb-ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"/></svg>';
    const MOON = '<svg class="cb-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5Z"/></svg>';
    const setTheme = th => { root.dataset.theme = th; themeBtn.innerHTML = th === 'dark' ? SUN : MOON; themeBtn.setAttribute('aria-label', th === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'); pal = palette(root); statKey = ''; };
    themeBtn.addEventListener('click', () => setTheme(root.dataset.theme === 'dark' ? 'light' : 'dark'));
    setTheme(root.dataset.theme === 'light' ? 'light' : 'dark');

    // drawer (phones)
    const menu = q('[data-cb="menu"]'), scrim = q('.cb-scrim');
    const drawer = open => { root.classList.toggle('is-open', open); menu.setAttribute('aria-expanded', open); };
    menu.addEventListener('click', () => drawer(!root.classList.contains('is-open')));
    scrim.addEventListener('click', () => drawer(false));
    root.addEventListener('keydown', e => { if (e.key === 'Escape') drawer(false); });
    q('[data-cb="play"]').addEventListener('click', () => api.play());

    // canvas sizing
    const size = () => {
      const w = wrap.clientWidth; if (!w || w === cssW) return; cssW = w;
      const dpr = Math.min(2, window.devicePixelRatio || 1), h = w * H / W;
      canvas.width = stat.width = Math.round(w * dpr); canvas.height = stat.height = Math.round(h * dpr); canvas.style.height = h + 'px';
      ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0); statKey = '';
    };
    const ro = window.ResizeObserver ? new ResizeObserver(() => { size(); placeThumb(); if (WL && wsvg.clientWidth && (wsvg.clientWidth < 500) !== WL.narrow) buildWeight(); }) : null;
    if (ro) { ro.observe(wrap); ro.observe(seg); } else window.addEventListener('resize', size);

    const tnow = () => (performance.now() - t0) * END / opt.duration;
    const set = (key, node, val) => { if (node && last[key] !== val) { last[key] = val; node.textContent = val; } };

    // canvas hover tooltip
    canvas.addEventListener('pointermove', e => {
      const r = canvas.getBoundingClientRect(), x = (e.clientX - r.left) * W / r.width, y = (e.clientY - r.top) * H / r.height, t = tnow(), hv = S.hv, v = S.v;
      let html = '';
      if (x > FR.x + 10 && x < FR.x + FR.w - 10 && y > FR.y + 10 && y < FR.y + FR.h - 10) {
        let best = null, bd = 1e9; S.L.cells.forEach(cl => { const d = Math.hypot(cl.x - x, cl.y - y); if (d < bd) { bd = d; best = cl; } });
        const st = best.type === 'brood' ? 'Capped brood · worker pupa' : best.type === 'larva' ? 'Open brood · young larva' : best.type === 'pollen' ? 'Pollen · bee bread' : t >= best.capT + .3 ? 'Capped honey · ' + v.key.toLowerCase() : t >= best.ta ? 'Nectar · ripening, not capped yet' : 'Empty cell, drawn comb';
        html = `<b>Cell ${String.fromCharCode(65 + best.r)}${best.c + 1}</b><span>${st}</span>`;
      } else if (Math.abs(x - HV.x) < HV.w / 2 + 6 && y > 150 && y < HV.base + 8) html = `<b>Hive ${hv.id} · ${hv.supers} super${hv.supers > 1 ? 's' : ''}</b><span>${hv.str} frames of bees · ${hv.weight} kg · ${hv.temper.toLowerCase()}</span>`;
      else if (x > 466 && y < GROUND + 20) html = `<b>${v.flora}</b><span>${v.place} · ${S.L.N} foraging trips replayed</span>`;
      if (!html) { tip.classList.remove('is-on'); return; }
      tip.innerHTML = html; tip.classList.add('is-on');
      const wr = wrap.getBoundingClientRect(), px = e.clientX - wr.left, py = e.clientY - wr.top;
      tip.style.transform = `translate(${Math.max(4, Math.min(px + 12, wrap.clientWidth - tip.offsetWidth - 4))}px, ${Math.max(4, py - tip.offsetHeight - 10)}px)`;
    });
    canvas.addEventListener('pointerleave', () => tip.classList.remove('is-on'));

    /* ----- static-per-yard DOM ----- */
    const kpis = qa('[data-kpi]');
    function build() {
      const v = S.v, hv = S.hv;
      q('[data-cb="title"]').textContent = v.name + ' · hive ' + hv.id;
      q('[data-cb="sub"]').textContent = 'Gulmohar Bee Farm · ' + v.name + ' · ' + v.place + ' · ' + v.colonies + ' colonies';
      q('[data-cb="hive"]').textContent = hv.id + ' · checked ' + hv.check;
      canvas.setAttribute('aria-label', `Apiary scene replaying today's foraging at hive ${hv.id}, ${v.name}: ${S.L.N} bee trips from the ${v.flora.toLowerCase()} fill frame 5 with honey and ${S.L.NC} cells are capped`);
      const q_ = QCOL[hv.queen] || ['#ccc', ''];
      q('[data-cb="facts"]').innerHTML = [['Queen', `<span class="cb-lv"><i style="background:${q_[0]}"></i>${hv.queen} · ${q_[1]}</span>`], ['Colony', hv.str + ' frames of bees'], ['Supers', hv.supers + ' · ' + Math.round(hv.cap * 100) + '% capped'],
        ['Temperament', hv.temper], ['Varroa', hv.varroa.toFixed(1) + ' / 100 bees'], ['Hive weight', hv.weight.toFixed(1) + ' kg']].map(f => `<div><dt>${f[0]}</dt><dd>${f[1]}</dd></div>`).join('');
      stamp.className = 'cb-stamp is-' + hv.status[0];
      stamp.textContent = hv.status[0] === 'ok' ? 'Ready to harvest · ' + (hv.today * 6.2).toFixed(1) + ' kg' : hv.status[0] === 'cyan' ? 'Capping · ' + Math.round(hv.cap * 100) + '% sealed' : hv.status[1];
      qa('.cb-seg button').forEach((b, i) => b.setAttribute('aria-pressed', i === idx));
      placeThumb();
      q('[data-cb="swatch"]').style.background = v.honey;
      q('[data-cb="phasel"]').innerHTML = [['Foraging', '07:00–16:30'], ['Capping', Math.round(hv.cap * 100) + '%'], [hv.status[0] === 'ok' ? 'Harvest' : 'Next check', hv.status[0] === 'ok' ? 'Sat 12 Dec' : 'Fri 11 Dec']].map((n, i) => `<span data-ph="${i}"><b>${n[0]}</b> ${n[1]}</span>`).join('');
      sparks(v).forEach((s, j) => {
        const mn = Math.min(...s), mx = Math.max(...s), pts = s.map((y, i) => [i * 92 / 11, 27 - (y - mn) / (mx - mn || 1) * 22]);
        const d = 'M' + pts.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L');
        q(`[data-spark="${j}"]`).setAttribute('d', d); q(`[data-sparka="${j}"]`).setAttribute('d', d + 'L92 30L0 30Z');
        const dl = v.deltas[j], good = dl > 0 === (j !== 3), dn = q(`[data-delta="${j}"]`);
        dn.textContent = j === 1 ? (v.healthy === v.colonies ? 'All strong' : v.colonies - v.healthy + ' weak') : (dl > 0 ? '+' : '') + dl.toFixed(1) + '%';
        dn.className = 'cb-delta ' + (j === 1 ? (v.healthy === v.colonies ? 'up' : 'down') : good ? 'up' : 'down');
      });
      buildWeight(); buildYards(); buildBars(); buildDonut(); buildTable();
    }

    // hive weight (draws in sync with the replay)
    const wsvg = q('.cb-wchart svg'), wtip = q('.cb-wchart .cb-tip');
    let WL = null;
    if (ro) ro.observe(wsvg);
    function buildWeight() {
      const v = S.v, ws = weights(v), narrow = wsvg.clientWidth > 0 && wsvg.clientWidth < 500, w = narrow ? 420 : 600, h = narrow ? 290 : 280, pl = 34, pr = 14, pt = 18, pb = 26;
      const all = ws.flatMap(d => [d[0], d[1]]), mn = Math.floor(Math.min(...all) / 2) * 2 - 2, mx0 = Math.max(...all) + 2;
      const X = i => pl + i / 29 * (w - pl - pr), Y = kg => pt + (1 - (kg - mn) / (mx - mn)) * (h - pt - pb);
      wsvg.setAttribute('viewBox', `0 0 ${w} ${h}`); wsvg.innerHTML = '';
      const defs = el('defs', {}, wsvg), gr = el('linearGradient', { id: id + 'g', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
      el('stop', { offset: 0, 'stop-color': 'var(--comb-honey)', 'stop-opacity': .3 }, gr); el('stop', { offset: 1, 'stop-color': 'var(--comb-honey)', 'stop-opacity': 0 }, gr);
      const clip = el('rect', { x: 0, y: 0, width: 0, height: h }, el('clipPath', { id: id + 'c' }, defs));
      // nectar-flow bands: runs of days gaining more than 0.6 kg
      const bands = []; let s0 = -1;
      ws.forEach((d, i) => { if (d[2] > .6 && s0 < 0) s0 = i; if ((d[2] <= .6 || i === 29) && s0 >= 0) { const e = d[2] > .6 ? i : i - 1; if (e - s0 >= 2) bands.push([s0, e]); s0 = -1; } });
      const bandEls = bands.map(b => [el('rect', { x: X(b[0]) - 4, y: pt, width: X(b[1]) - X(b[0]) + 8, height: h - pt - pb, rx: 4, class: 'cb-flowband' }, wsvg), b[0]]);
      const step = Math.ceil((mx0 - mn) / 4), mx = mn + step * 4;
      for (let k = 0; k <= 4; k++) { const kg = mn + k * step, y = Y(kg); el('line', { x1: pl, x2: w - pr, y1: y, y2: y, class: 'cb-grid' }, wsvg); el('text', { x: pl - 8, y: y + 4, 'text-anchor': 'end', class: 'cb-axis' }, wsvg).textContent = Math.round(kg); }
      [0, 7, 14, 21, 29].forEach(i => el('text', { x: X(i), y: h - 6, 'text-anchor': i === 0 ? 'start' : i === 29 ? 'end' : 'middle', class: 'cb-axis' }, wsvg).textContent = i === 29 ? 'Today' : dayLabel(i));
      const path = k => ws.map((d, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(d[k]).toFixed(1)).join('');
      const g = el('g', { 'clip-path': `url(#${id}c)` }, wsvg);
      el('path', { d: path(1), class: 'cb-ly' }, g);
      el('path', { d: path(0) + `L${X(29)} ${h - pb}L${pl} ${h - pb}Z`, fill: `url(#${id}g)` }, g);
      el('path', { d: path(0), class: 'cb-wline' }, g);
      const head = el('circle', { r: 4.5, class: 'cb-head' }, wsvg), cross = el('line', { y1: pt, y2: h - pb, class: 'cb-cross' }, wsvg), dot = el('circle', { r: 4, class: 'cb-dot' }, wsvg);
      WL = { clip, head, X, Y, pl, pr, w, h, cross, dot, ws, bandEls, narrow };
      q('[data-cb="wnow"]').textContent = ws[29][0].toFixed(1) + ' kg';
      q('[data-cb="wflow"]').textContent = bands.reduce((a, b) => a + b[1] - b[0] + 1, 0) + ' days';
    }
    wsvg.addEventListener('pointermove', e => {
      if (!WL) return;
      const r = wsvg.getBoundingClientRect(), x = (e.clientX - r.left) * WL.w / r.width, i = Math.round(clamp((x - WL.pl) / (WL.w - WL.pl - WL.pr)) * 29), d = WL.ws[i];
      const px = WL.X(i), py = WL.Y(d[0]);
      WL.cross.setAttribute('x1', px); WL.cross.setAttribute('x2', px); WL.dot.setAttribute('cx', px); WL.dot.setAttribute('cy', py);
      wsvg.classList.add('is-hover'); wtip.innerHTML = `<b>${i === 29 ? 'Today' : dayLabel(i)} · ${d[0].toFixed(1)} kg</b><span>${d[2] >= 0 ? '+' : ''}${d[2].toFixed(2)} kg that day · last season ${d[1].toFixed(1)} kg</span>`; wtip.classList.add('is-on');
      wtip.style.transform = `translate(${clamp(px / WL.w * r.width - wtip.offsetWidth / 2, 0, r.width - wtip.offsetWidth)}px, ${Math.max(0, py / WL.h * r.height - wtip.offsetHeight - 12)}px)`;
    });
    wsvg.addEventListener('pointerleave', () => { wsvg.classList.remove('is-hover'); wtip.classList.remove('is-on'); });

    const yardList = q('[data-cb="yards"]');
    function buildYards() {
      yardList.innerHTML = data.map((v, i) => {
        const cap = v.hives.reduce((a, h) => a + h.cap, 0) / v.hives.length, sup = v.hives.reduce((a, h) => a + h.supers, 0);
        return `<li class="${cap < .5 ? 'is-low' : ''} ${i === idx ? 'is-cur' : ''}"><span><button type="button" class="cb-vlink" data-yard="${i}">${v.name}</button><small>${v.colonies} colonies · ${sup * Math.round(v.colonies / 3)} supers</small></span><b class="cb-num">${Math.round(cap * 100)}% <small>capped</small></b><span class="cb-sbar"><i style="--w:${cap.toFixed(3)};--d:${i * 80}ms"></i></span></li>`;
      }).join('');
      yardList.classList.remove('is-in'); void yardList.offsetWidth; requestAnimationFrame(() => yardList.classList.add('is-in'));
    }
    yardList.addEventListener('click', e => { const b = e.target.closest('[data-yard]'); if (b) api.setYard(+b.dataset.yard); });
    function buildBars() {
      const v = S.v, tr = traffic(v), box = q('[data-cb="bars"]'), mx = 2500;
      box.innerHTML = tr.map((val, i) => `<i class="${i === 7 ? 'is-now' : v.fog.includes(i) ? 'is-rain' : ''}" style="--h:${(Math.max(val, 30) / mx).toFixed(3)};--d:${i * 40}ms" title="${clock((7 + i) * 60)} · ${fmt(val)} bees/min"></i>`).join('');
      box.classList.remove('is-in'); void box.offsetWidth; requestAnimationFrame(() => box.classList.add('is-in'));
      q('[data-cb="barsx"]').innerHTML = ['07:00', '10:00', '13:00', '16:00', '18:00'].map(s => `<span>${s}</span>`).join('');
      const pk = tr.indexOf(Math.max(...tr));
      q('[data-cb="peak"]').textContent = clock((7 + pk) * 60) + ' · ' + fmt(tr[pk]) + '/min';
      q('[data-cb="fog"]').textContent = v.fog.length ? v.fog.length + ' h of fog' : 'Clear all day';
    }
    function buildDonut() {
      const svg = q('.cb-donut svg'), Cc = 2 * Math.PI * 64;
      svg.querySelectorAll('.cb-seg-arc').forEach(n => n.remove());
      let acc = 0;
      MIX.forEach((m, i) => {
        const len = Cc * m[1] / 100, c = el('circle', { cx: 80, cy: 80, r: 64, fill: 'none', 'stroke-width': 15, class: 'cb-seg-arc', stroke: `var(--comb-${m[2]})`, transform: 'rotate(-90 80 80)' }, svg);
        c.style.strokeDasharray = `0 ${Cc}`; c.style.strokeDashoffset = -acc; c.style.transitionDelay = i * 90 + 'ms';
        requestAnimationFrame(() => requestAnimationFrame(() => { c.style.strokeDasharray = `${Math.max(0, len - 3)} ${Cc}`; }));
        acc += len;
      });
      q('[data-cb="mix"]').innerHTML = MIX.map(m => `<li class="${m[0] === S.v.key ? 'is-cur' : ''}"><i style="background:var(--comb-${m[2]})"></i><span>${m[0]}</span><b class="cb-num">${m[1]}%</b></li>`).join('');
    }
    function buildTable() {
      const rows = [];
      data.forEach((v, yi) => v.hives.forEach((h, hi) => rows.push([v, h, yi, hi])));
      q('.cb-table tbody').innerHTML = rows.map(([v, h, yi, hi]) => {
        const qc = QCOL[h.queen] || ['#ccc', ''], vt = h.varroa >= 3 ? 'bad' : h.varroa >= 2 ? 'warn' : 'ok';
        return `<tr class="${yi === idx && hi === hidx ? 'is-current' : ''}"><td><button type="button" class="cb-vlink" data-goto="${yi}:${hi}">${h.id}</button><small>${v.name}</small></td><td><span class="cb-lv"><i style="background:${qc[0]}"></i>${h.queen}</span><small>Marked ${qc[1]}</small></td><td><span class="cb-prog"><i style="width:${h.str * 10}%"></i></span><small>${h.str} / 10 frames</small></td><td><span class="cb-chip is-${vt}">${h.varroa.toFixed(1)}</span><small>mites / 100</small></td><td>${h.weight.toFixed(1)} kg<small>+${h.today.toFixed(1)} kg today</small></td><td>${h.supers} on<small>${Math.round(h.cap * 100)}% capped</small></td><td>${h.check}<small>${h.temper}</small></td><td><span class="cb-chip is-${h.status[0]}">${h.status[1]}</span></td></tr>`;
      }).join('');
    }
    q('.cb-table').addEventListener('click', e => {
      const b = e.target.closest('[data-goto]'); if (!b) return;
      const [y, h] = b.dataset.goto.split(':').map(Number); api.setYard(y, { hive: h });
      const card = q('.cb-yardcard'); if (card.scrollIntoView) card.scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'center' });
    });

    /* ----- per frame: canvas, readouts, chart ----- */
    const rd = n => q(`[data-rd="${n}"]`), phaseI = qa('[data-cb="phase"] i'), live = q('[data-cb="live"]'), swatch = q('[data-cb="swatch"]');
    let lastArr = 0;
    function frame(now) {
      if (!alive) return;
      raf = requestAnimationFrame(frame);
      size(); if (!cssW) return;
      const key = S.hv.id + root.dataset.theme + cssW;
      if (key !== statKey) { statKey = key; sctx.setTransform(stat.width / W, 0, 0, stat.height / H, 0, 0); drawStatic(sctx, S, pal); }
      const t = tnow(), v = S.v, hv = S.hv, L = S.L;
      const st = drawScene(ctx, S, t, now, pal, stat), af = st.arrived / Math.max(1, L.N), pe = easeOut(clamp(t / ARR1));
      set('nectar', rd('nectar').firstChild, (hv.today * af).toFixed(2));
      set('capped', rd('capped'), st.capped + ' / ' + L.honey.length);
      set('fly', rd('fly'), fmt(t < ARR1 + .2 && !RM ? 240 + st.flying * 61 : 180));
      set('fw', rd('fw').firstChild, (.42 + 2.1 * st.arrived / L.honey.length).toFixed(2));
      set('temp', rd('temp').firstChild, (34.6 + Math.sin(now / 2600) * .12).toFixed(1));
      if (st.arrived > lastArr && !RM) { swatch.classList.remove('is-pop'); void swatch.offsetWidth; swatch.classList.add('is-pop'); }
      lastArr = st.arrived;
      const vals = [fmt(v.season * pe) + ' kg', Math.round(v.healthy * pe) + ' / ' + v.colonies, (v.gain * pe).toFixed(2) + ' kg', (v.varroa * pe).toFixed(1)];
      kpis.forEach((n, i) => set('k' + i, n, vals[i]));
      set('pill', q('[data-cb="pill"]'), String(Math.round(7 * pe)));
      set('mirror', q('[data-kpi-mirror]'), fmt(1681 * pe));
      const ph = [clamp((t - .2) / (ARR1 - .2)), clamp((t - CAP0) / (CAP1 - CAP0)), clamp((t - SW0) / (END - SW0 - .3))];
      phaseI.forEach((n, i) => { n.style.transform = `scaleX(${ph[i].toFixed(4)})`; });
      const cur = t < .2 || t >= END ? -1 : t < ARR1 + .05 ? 0 : t < CAP1 ? 1 : 2;
      if (last.ph !== cur) { last.ph = cur; qa('[data-ph]').forEach((n, i) => n.classList.toggle('is-now', i === cur)); }
      if (WL) {
        const k = clamp((t - .2) / (ARR1 - .2)), xi = k * 29, i0 = Math.floor(xi), fr = xi - i0, w0 = WL.ws[i0][0], w1 = WL.ws[Math.min(29, i0 + 1)][0];
        WL.clip.setAttribute('width', (WL.X(xi) + (k >= 1 ? 6 : 0)).toFixed(1));
        WL.head.setAttribute('cx', WL.X(xi)); WL.head.setAttribute('cy', WL.Y(lerp(w0, w1, fr))); WL.head.style.opacity = t > .2 && k < 1 ? 1 : 0;
        WL.bandEls.forEach(b => { const on = xi >= b[1]; if (b[0].classList.contains('is-on') !== on) b[0].classList.toggle('is-on', on); });
      }
      if (t >= STAMP && !stamped) { stamped = true; stamp.classList.add('is-on'); }
      if (t < END) {
        const msg = t < ARR1 + .1 ? 'Foraging · ' + clock(7 * 60 + clamp(t / ARR1) * 570) + ' · ' + st.flying + ' bees out' : t < CAP1 ? 'Capping cells…' : 'Frame checked';
        set('live', live, msg); live.classList.add('is-busy');
      } else { set('live', live, 'Live · ' + hv.status[1]); live.classList.remove('is-busy'); }
    }

    const api = {
      setYard(i, o) {
        idx = ((i % data.length) + data.length) % data.length;
        const v = data[idx]; hidx = clamp((o && o.hive) | 0, 0, v.hives.length - 1);
        const hv = v.hives[hidx]; S = { v, hv, L: layout(hv) }; last = {}; statKey = ''; build();
        if (!o || o.replay !== false) api.play(); else { t0 = -1e9; stamped = false; }
        if (opt.onReplay) opt.onReplay({ index: idx, yard: v.name, hive: hv.id, status: hv.status[1] });
        return api;
      },
      setHive(i) { return api.setYard(idx, { hive: i }); },
      next() { return api.setYard(idx + 1); },
      play() { t0 = RM ? -1e9 : performance.now(); stamped = false; lastArr = 0; stamp.classList.remove('is-on'); return api; },
      theme(th) { setTheme(th); return api; },
      get index() { return idx; },
      destroy() { alive = false; cancelAnimationFrame(raf); if (ro) ro.disconnect(); }
    };
    const v0 = data[idx]; S = { v: v0, hv: v0.hives[0], L: layout(v0.hives[0]) }; build();
    if (opt.autoplay) api.play();
    raf = requestAnimationFrame(frame);
    return api;
  }

  window.Comb = { mount, data: DATA };
  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('[data-comb]:not([data-comb-manual])').forEach(n => mount(n));
  });
})();
