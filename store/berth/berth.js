/* Berth — container terminal operations dashboard · Kodehelix UI · kodehelix.in
   Plain JavaScript, zero dependencies. Berth.mount(el, options) returns a controller.
   The berth view is drawn on <canvas>; the charts are hand-built SVG. */
(() => {
  'use strict';
  const RM = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const W = 760, H = 340;                       // logical size of the berth view
  const END = 7.2, ARRIVE = 1.3, WORK = 1.6, STOP = 6.6, TRUCK = 0.9, CYCLES = 8;
  const P = (STOP - WORK) / (CYCLES + 2 / 3);  // one crane cycle, in replay units
  const Y = { ship0: 34, ship1: 114, row0: 40, rh: 13.6, quay: 128, railW: 142, park: 150, laneA: 157, laneB: 170, railL: 184, road1: 206, road2: 222, yard: 248 };
  const BLOCKS = [['A', 'dry', 'Import'], ['B', 'dry', 'Import'], ['C', 'reefer', 'Reefer'], ['D', 'imo', 'IMO'], ['E', 'empty', 'Empties'], ['F', 'export', 'Export']];
  const LABEL = { dry: 'Dry import', reefer: 'Reefer', imo: 'IMO / hazardous', empty: 'Empty', export: 'Export' };
  const STATUS = { ok: 'ok', cyan: 'cyan', warn: 'warn' };

  /* ---------- demo data (swap for your own via options.data) ---------- */
  const DATA = [
    { berth: 'Berth 1', vessel: 'Aurora Tide', voyage: '041W', service: 'NEX · Asia–North Europe', flag: 'Malta', loa: '366 m', bays: 20, seed: 7,
      discharge: 812, load: 764, done: 0.78, status: ['cyan', 'On schedule'], etd: 'ETD 21:30', plan: 92, fill: 0.55,
      cranes: [['QC-04', 32.4], ['QC-05', 30.8], ['QC-06', 31.9]], yardUse: 71, yardTeu: 18640, turn: 38, deltas: [6.2, 3.1, -1.4, -7.8], mix: [38, 14, 6, 22, 20] },
    { berth: 'Berth 2', vessel: 'Kestrel Bay', voyage: '118E', service: 'TPX · Transpacific', flag: 'Singapore', loa: '300 m', bays: 18, seed: 23,
      discharge: 640, load: 702, done: 1, status: ['ok', 'Ready to sail'], etd: 'Sails 15:10', plan: 96, fill: 0.5,
      cranes: [['QC-01', 34.6], ['QC-02', 33.0], ['QC-03', 35.2]], yardUse: 68, yardTeu: 17820, turn: 34, deltas: [11.4, 7.6, -3.2, -12.5], mix: [34, 18, 5, 19, 24] },
    { berth: 'Berth 3', vessel: 'Saffron Reach', voyage: '203N', service: 'IMX · India–Mediterranean', flag: 'Liberia', loa: '260 m', bays: 16, seed: 41,
      discharge: 538, load: 590, done: 0.61, status: ['warn', '2 h behind plan'], etd: 'ETD 04:00 +1', plan: 90, fill: 0.66,
      cranes: [['QC-07', 27.1], ['QC-08', 24.6], ['QC-09', 28.3]], yardUse: 79, yardTeu: 20710, turn: 51, deltas: [-4.8, -9.3, 2.6, 14.1], mix: [41, 11, 9, 25, 14] }
  ];
  const SCHEDULE = [
    ['Aurora Tide', '041W', 'NEX', 'B1', 'Alongside 02:10', 'ETD 21:30', 0.78, 'Working', 'cyan', 0],
    ['Kestrel Bay', '118E', 'TPX', 'B2', 'Alongside Wed 19:40', 'Sails 15:10', 1, 'Ready to sail', 'ok', 1],
    ['Saffron Reach', '203N', 'IMX', 'B3', 'Alongside 06:25', 'ETD 04:00 +1', 0.61, 'Behind plan', 'warn', 2],
    ['Nordic Lark', '077W', 'NEX', '—', 'ETA 23:40', 'At anchorage', 0, 'Anchored', 'muted', -1],
    ['Cobalt Mira', '302S', 'MEX', 'B2', 'ETA Fri 05:30', 'Window 18 h', 0, 'Expected', 'peri', -1],
    ['Juniper Sound', '115E', 'TPX', '—', 'Sailed 09:15', 'Next: Busan', 1, 'Departed', 'muted', -1]
  ];

  /* ---------- helpers ---------- */
  const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const easeOut = t => 1 - Math.pow(1 - t, 3);
  const back = t => { const c = 1.6; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
  const fmt = n => Math.round(n).toLocaleString('en-US');
  const $ = (root, s) => root.querySelector(s);
  const NS = 'http://www.w3.org/2000/svg';
  let uid = 0;

  /* ---------- the replay plan: every crane move, truck run and yard drop ---------- */
  function geo(v) {
    const cw = Math.min(24, 452 / v.bays), sup = 42;
    const L = sup + 6 + v.bays * cw + 10 + 54;
    const x0 = Math.max(18, (W - 40 - L) / 2 - 20);
    return { cw, sup, L, x0, bx0: x0 + sup + 6, bayX: i => x0 + sup + 6 + i * cw + cw / 2, rowY: j => Y.row0 + j * Y.rh + Y.rh / 2 };
  }
  const slotXY = (b, s) => ({ x: 22 + b * 122 + 6 + (s % 10) * 10.4 + 4.6, y: Y.yard + 2 + Math.floor(s / 10) * 27 + 12.5 });

  function makePlan(v) {
    const R = rng(v.seed), g = geo(v);
    const pickCat = () => { const r = R(); return r < .55 ? 'dry' : r < .73 ? 'reefer' : r < .8 ? 'imo' : 'empty'; };
    const stow = [];
    for (let i = 0; i < v.bays; i++) {
      const col = [];
      for (let j = 0; j < 5; j++) { const edge = j === 0 || j === 4; const h = Math.max(1, Math.floor(R() * 4.6) - (edge ? 1 : 0)); col.push(Array.from({ length: h }, pickCat)); }
      stow.push(col);
    }
    const yard = BLOCKS.map((b, bi) => Array.from({ length: 30 }, () => bi === 5 ? 1 + Math.floor(R() * 4) : (R() < v.fill ? 1 + Math.floor(R() * 3.5) : 0)));
    const sim = stow.map(c => c.map(s => s.slice())), ysim = yard.map(b => b.slice());
    const moves = [], byCrane = [[], [], []], ptr = [0, 7, 3, 11, 5, 0];
    let dryTurn = 0;
    for (let k = 0; k < 3; k++) {
      const a = Math.floor(k * v.bays / 3), z = Math.floor((k + 1) * v.bays / 3) - 1, step = Math.max(1, Math.floor((z - a) / 3));
      for (let c = 0; c < CYCLES; c++) {
        const s = WORK + k * P / 3 + c * P, bay = Math.min(z, a + Math.floor(c / 2) * step);
        let kind = c % 2 ? 'l' : 'd', row = -1;
        if (kind === 'd') {
          for (let n = 0; n < 5; n++) { const j = (c + k * 2 + n) % 5, st = sim[bay][j]; if (st.length && st[st.length - 1] !== 'export') { row = j; break; } }
          if (row < 0) kind = 'l';
        }
        if (kind === 'l') for (let n = 0; n < 5; n++) { const j = (c * 3 + k + n) % 5; if (sim[bay][j].length < 4) { row = j; break; } }
        if (row < 0) continue;
        const m = { k, c, s, kind, bay, row, x: g.bayX(bay), y: g.rowY(row) };
        if (kind === 'd') {
          const cat = sim[bay][row].pop();
          const block = cat === 'dry' ? (dryTurn++ % 2) : cat === 'reefer' ? 2 : cat === 'imo' ? 3 : 4;
          let slot = ptr[block]; for (let n = 0; n < 30 && ysim[block][slot] >= 4; n++) slot = (slot + 1) % 30;
          ptr[block] = (slot + 3) % 30; ysim[block][slot]++;
          Object.assign(m, { cat, block, slot, tPick: s + .30 * P, tDrop: s + .67 * P, tYard: s + .70 * P + TRUCK });
        } else {
          let slot = ptr[5]; for (let n = 0; n < 30 && ysim[5][slot] <= 0; n++) slot = (slot + 1) % 30;
          ptr[5] = (slot + 4) % 30; ysim[5][slot]--; sim[bay][row].push('export');
          Object.assign(m, { cat: 'export', block: 5, slot, tLeave: s + .06 * P - TRUCK, tPick: s + .11 * P, tPlace: s + .50 * P, tYard: s + .06 * P - TRUCK });
        }
        moves.push(m); byCrane[k].push(m);
      }
    }
    // the yard cranes (RTGs) travel to each slot just before a box lands or leaves
    const rtg = BLOCKS.map((b, bi) => moves.filter(m => m.block === bi).map(m => ({ t: m.tYard, x: slotXY(bi, m.slot).x })).sort((p, q) => p.t - q.t));
    return { v, g, stow, yard, moves, byCrane, rtg, park: [W - 132, W - 92, W - 52] };
  }

  function stateAt(plan, t) {
    const stow = plan.stow.map(c => c.map(s => s.slice())), yard = plan.yard.map(b => b.slice()), fresh = [];
    for (const m of plan.moves) {
      if (m.kind === 'd') {
        if (t >= m.tPick) { stow[m.bay][m.row].pop(); if (t - m.tPick < .45) fresh.push([m.bay, m.row, t - m.tPick, 0]); }
        if (t >= m.tYard) { yard[m.block][m.slot]++; if (t - m.tYard < .5) fresh.push([m.block, m.slot, t - m.tYard, 2]); }
      } else {
        if (t >= m.tLeave) yard[5][m.slot]--;
        if (t >= m.tPlace) { stow[m.bay][m.row].push('export'); if (t - m.tPlace < .55) fresh.push([m.bay, m.row, t - m.tPlace, 1]); }
      }
    }
    return { stow, yard, fresh };
  }

  // where each quay crane and its trolley are, and what it carries
  function craneAt(plan, k, t) {
    const ms = plan.byCrane[k], park = plan.park[k];
    if (!ms.length) return { x: park, ty: Y.park, carry: null, low: 0 };
    const f = ms[0];
    if (t < f.s) return { x: t < ARRIVE - .3 ? park : lerp(park, f.x, back(clamp((t - ARRIVE + .3) / (f.s - ARRIVE + .3)))), ty: Y.park, carry: null, low: 0 };
    const c = Math.floor((t - f.s) / P);
    if (c >= ms.length) return { x: ms[ms.length - 1].x, ty: Y.park, carry: null, low: 0 };
    const m = ms[c], u = (t - m.s) / P, nx = ms[c + 1];
    let x = m.x, ty = Y.park, carry = null, low = 0;
    if (u > .8 && nx && nx.x !== m.x) x = lerp(m.x, nx.x, ease((u - .8) / .2));
    const hoist = (u0, u1) => { const h = (u - u0) / (u1 - u0); return h < .5 ? h * 2 : 2 - h * 2; };
    if (m.kind === 'd') {
      if (u < .24) ty = lerp(Y.park, m.y, ease(u / .24));
      else if (u < .36) { ty = m.y; low = hoist(.24, .36); carry = u >= .30 ? m.cat : null; }
      else if (u < .62) { ty = lerp(m.y, Y.laneA, ease((u - .36) / .26)); carry = m.cat; }
      else if (u < .72) { ty = Y.laneA; low = hoist(.62, .72); carry = u < .67 ? m.cat : null; }
      else if (u < .8) ty = lerp(Y.laneA, Y.park, ease((u - .72) / .08));
    } else {
      if (u < .06) ty = lerp(Y.park, Y.laneB, ease(u / .06));
      else if (u < .16) { ty = Y.laneB; low = hoist(.06, .16); carry = u >= .11 ? 'export' : null; }
      else if (u < .44) { ty = lerp(Y.laneB, m.y, ease((u - .16) / .28)); carry = 'export'; }
      else if (u < .56) { ty = m.y; low = hoist(.44, .56); carry = u < .5 ? 'export' : null; }
      else if (u < .8) ty = lerp(m.y, Y.park, ease((u - .56) / .24));
    }
    return { x, ty, carry, low };
  }

  // a truck's position along a polyline path, 0..1
  function along(pts, f) {
    let total = 0; const seg = [];
    for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(d); total += d; }
    let d = clamp(f) * total;
    for (let i = 0; i < seg.length; i++) {
      if (d <= seg[i] || i === seg.length - 1) {
        const a = pts[i], b = pts[i + 1], r = seg[i] ? clamp(d / seg[i]) : 0;
        return { x: lerp(a[0], b[0], r), y: lerp(a[1], b[1], r), ang: Math.atan2(b[1] - a[1], b[0] - a[0]) };
      }
      d -= seg[i];
    }
  }
  function trucksAt(plan, t) {
    const out = [];
    for (const m of plan.moves) {
      const bx = 22 + m.block * 122 + 56;
      if (m.kind === 'd') {
        const t0 = m.s + .34 * P, t1 = m.tDrop + .03 * P;
        if (t < t0 || t > m.tYard) continue;
        if (t < t1) { const r = easeOut(clamp((t - t0) / (.18 * P))); out.push({ x: m.x + 46 * (1 - r), y: Y.laneA, ang: Math.PI, carry: t >= m.tDrop ? m.cat : null, a: r }); continue; }
        const f = ease(clamp((t - t1) / (m.tYard - t1)));
        const p = along([[m.x, Y.laneA], [m.x, Y.road1], [bx, Y.road1], [bx, Y.yard - 2]], f);
        out.push(Object.assign(p, { carry: m.cat, a: f > .9 ? (1 - f) * 10 : 1 }));
      } else {
        const t1 = m.tLeave + TRUCK;
        if (t < m.tLeave || t > m.tPick + .7) continue;
        if (t < t1) { const f = ease(clamp((t - m.tLeave) / TRUCK)); const p = along([[bx, Y.yard - 2], [bx, Y.road2], [m.x, Y.road2], [m.x, Y.laneB]], f); out.push(Object.assign(p, { carry: 'export', a: f < .1 ? f * 10 : 1 })); continue; }
        if (t < m.tPick + .02) { out.push({ x: m.x, y: Y.laneB, ang: -Math.PI / 2, carry: 'export', a: 1 }); continue; }
        const f = clamp((t - m.tPick - .02) / .68), q = f * f;
        out.push({ x: m.x + q * 130, y: Y.laneB + (1 - q) * 0, ang: 0, carry: null, a: 1 - f });
      }
    }
    return out;
  }

  /* ---------- canvas drawing ---------- */
  function palette(el) {
    const cs = getComputedStyle(el), v = n => cs.getPropertyValue('--berth-' + n).trim();
    const o = {};
    ['water', 'water-2', 'ripple', 'apron', 'apron-2', 'marking', 'edge', 'hull', 'deck', 'hatch', 'cabin', 'crane', 'crane-2', 'trolley', 'truck', 'slot', 'label', 'lamp', 'dry', 'reefer', 'imo', 'empty', 'export', 'ok', 'warn', 'cyan', 'accent'].forEach(n => { o[n] = v(n); });
    return o;
  }
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function box(c, col, x, y, w, h, tier, vertical) {
    c.fillStyle = col; c.fillRect(x, y, w, h);
    if (tier < 4) { c.fillStyle = 'rgba(0,0,0,' + (4 - tier) * .1 + ')'; c.fillRect(x, y, w, h); }
    c.fillStyle = 'rgba(255,255,255,.22)'; vertical ? c.fillRect(x, y, 1, h) : c.fillRect(x, y, w, 1);
    c.fillStyle = 'rgba(0,0,0,.18)';
    if (vertical) { c.fillRect(x, y + h * .33, w, .7); c.fillRect(x, y + h * .66, w, .7); }
    else { c.fillRect(x + w * .33, y, .7, h); c.fillRect(x + w * .66, y, .7, h); }
  }

  function drawScene(c, plan, t, now, pal, stamp) {
    const { v, g } = plan, st = stateAt(plan, t), amb = RM ? 0 : now / 1000;
    c.clearRect(0, 0, W, H);
    // water
    const wg = c.createLinearGradient(0, 0, 0, Y.quay); wg.addColorStop(0, pal['water-2']); wg.addColorStop(1, pal.water);
    c.fillStyle = wg; c.fillRect(0, 0, W, Y.quay);
    c.strokeStyle = pal.ripple; c.lineWidth = 1;
    for (let i = 0; i < 26; i++) {
      const yy = 6 + (i * 37 % 118), xx = ((i * 131 + amb * (8 + i % 5 * 3)) % (W + 80)) - 40, len = 14 + i % 4 * 8;
      c.globalAlpha = .35 + (i % 3) * .15; c.beginPath(); c.moveTo(xx, yy); c.quadraticCurveTo(xx + len / 2, yy - 2, xx + len, yy); c.stroke();
    }
    c.globalAlpha = 1;
    // ship (sails in from the left)
    const arr = clamp(t / ARRIVE), dx = -(g.L + 160) * (1 - easeOut(arr)), speed = arr < 1 ? 1 - arr : 0;
    c.save(); c.translate(dx, 0);
    const x0 = g.x0, xb = x0 + g.L - 58, cy = (Y.ship0 + Y.ship1) / 2;
    if (speed > .02) {
      c.strokeStyle = pal.ripple; c.lineWidth = 1.5;
      for (let i = 0; i < 6; i++) {
        const back = 20 + i * 34; c.globalAlpha = speed * (1 - i / 6);
        c.beginPath(); c.moveTo(x0 - back, Y.ship0 - 4 - i * 6); c.lineTo(x0 + 4, Y.ship0 + 6); c.moveTo(x0 - back, Y.ship1 + 4 + i * 6); c.lineTo(x0 + 4, Y.ship1 - 6); c.stroke();
      }
      c.globalAlpha = speed; c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 2;
      c.beginPath(); c.arc(x0 + g.L - 4, cy, 14, -1.1, 1.1); c.stroke(); c.globalAlpha = 1;
    }
    c.save(); c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = 14; c.shadowOffsetY = 4;
    c.beginPath(); c.moveTo(x0 + 7, Y.ship0); c.lineTo(xb, Y.ship0);
    c.quadraticCurveTo(x0 + g.L - 12, Y.ship0 + 2, x0 + g.L, cy); c.quadraticCurveTo(x0 + g.L - 12, Y.ship1 - 2, xb, Y.ship1);
    c.lineTo(x0 + 7, Y.ship1); c.quadraticCurveTo(x0, Y.ship1, x0, Y.ship1 - 7); c.lineTo(x0, Y.ship0 + 7); c.quadraticCurveTo(x0, Y.ship0, x0 + 7, Y.ship0);
    c.fillStyle = pal.hull; c.fill(); c.restore();
    c.strokeStyle = 'rgba(255,255,255,.14)'; c.lineWidth = 1; c.stroke();
    c.fillStyle = pal.deck; rr(c, x0 + 4, Y.ship0 + 4, g.L - 40, Y.ship1 - Y.ship0 - 8, 5); c.fill();
    // bridge + funnel
    c.fillStyle = pal.cabin; rr(c, x0 + 8, Y.ship0 + 10, 22, Y.ship1 - Y.ship0 - 20, 3); c.fill();
    c.fillRect(x0 + 26, Y.ship0 + 1, 8, Y.ship1 - Y.ship0 - 2);
    c.fillStyle = 'rgba(0,0,0,.25)'; for (let i = 0; i < 6; i++) c.fillRect(x0 + 12, Y.ship0 + 16 + i * 8.5, 14, 2);
    c.fillStyle = pal.hull; rr(c, x0 + 12, cy - 9, 10, 18, 3); c.fill(); c.fillStyle = pal.accent; c.fillRect(x0 + 12, cy - 2, 10, 4);
    // bow winches
    c.fillStyle = pal.hatch; [[xb + 14, cy - 14], [xb + 14, cy + 14], [xb + 34, cy]].forEach(p => { c.beginPath(); c.arc(p[0], p[1], 3.2, 0, 7); c.fill(); });
    // hatches + container stacks
    for (let i = 0; i < v.bays; i++) {
      const bx = g.bx0 + i * g.cw;
      c.fillStyle = pal.hatch; rr(c, bx + .5, Y.row0 - 2, g.cw - 1, 5 * Y.rh + 4, 2); c.fill();
      for (let j = 0; j < 5; j++) {
        const s = st.stow[i][j]; if (!s.length) continue;
        box(c, pal[s[s.length - 1]], bx + 1.5, Y.row0 + j * Y.rh + 1, g.cw - 3, Y.rh - 2, s.length, false);
      }
    }
    for (const f of st.fresh) if (f[3] < 2) {
      const bx = g.bx0 + f[0] * g.cw, by = Y.row0 + f[1] * Y.rh, a = 1 - f[2] / .5;
      c.strokeStyle = f[3] ? pal.ok : '#fff'; c.globalAlpha = a; c.lineWidth = 2;
      c.strokeRect(bx + 1.5 - f[2] * 8, by + 1 - f[2] * 8, g.cw - 3 + f[2] * 16, Y.rh - 2 + f[2] * 16); c.globalAlpha = 1;
    }
    c.restore();
    // quay + apron
    const ag = c.createLinearGradient(0, Y.quay, 0, H); ag.addColorStop(0, pal['apron-2']); ag.addColorStop(1, pal.apron);
    c.fillStyle = ag; c.fillRect(0, Y.quay, W, H - Y.quay);
    c.fillStyle = pal.edge; c.fillRect(0, Y.quay, W, 3);
    c.fillStyle = '#05070c'; for (let x = 14; x < W; x += 38) c.fillRect(x, Y.quay - 3, 10, 4);
    c.fillStyle = pal.crane; for (let x = 33; x < W; x += 76) { c.beginPath(); c.arc(x, Y.quay + 7, 2.4, 0, 7); c.fill(); }
    c.strokeStyle = pal.marking; c.lineWidth = 1;
    c.setLineDash([]); [Y.railW, Y.railL].forEach(y => { c.beginPath(); c.moveTo(0, y - 1.5); c.lineTo(W, y - 1.5); c.moveTo(0, y + 1.5); c.lineTo(W, y + 1.5); c.stroke(); });
    c.setLineDash([8, 8]); [Y.laneA + 6.5, Y.road1 + 8, Y.road2 + 8].forEach(y => { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }); c.setLineDash([]);
    // mooring lines
    const moor = clamp((t - ARRIVE + .1) / .45);
    if (moor > 0) {
      c.strokeStyle = pal.lamp; c.globalAlpha = .75; c.lineWidth = 1.2;
      [[x0 + 6, Y.ship1 - 2, x0 - 20], [x0 + 36, Y.ship1, x0 + 50], [xb, Y.ship1 - 1, xb - 20], [xb + 26, Y.ship1 - 8, xb + 60]].forEach(m => {
        const tx = lerp(m[0], m[2], moor), ty = lerp(m[1], Y.quay + 7, moor); c.beginPath(); c.moveTo(m[0], m[1]); c.lineTo(tx, ty); c.stroke();
      });
      c.globalAlpha = 1;
    }
    // yard blocks
    c.font = '600 9px Inter, ui-sans-serif, system-ui, sans-serif'; c.textBaseline = 'alphabetic';
    BLOCKS.forEach((b, bi) => {
      const bx = 22 + bi * 122;
      c.fillStyle = pal.slot; rr(c, bx, Y.yard - 2, 112, 84, 6); c.fill();
      if (b[1] === 'imo') { c.strokeStyle = pal.imo; c.setLineDash([4, 3]); c.lineWidth = 1; rr(c, bx + .5, Y.yard - 1.5, 111, 83, 6); c.stroke(); c.setLineDash([]); }
      c.fillStyle = pal.label; c.fillText(b[0] + ' · ' + b[2], bx + 2, Y.yard - 6);
      for (let s = 0; s < 30; s++) {
        const p = slotXY(bi, s), h = st.yard[bi][s];
        if (h > 0) box(c, pal[b[1]], p.x - 4.6, p.y - 12.5, 9.2, 25, h, true);
        else { c.strokeStyle = pal.marking; c.lineWidth = .8; c.strokeRect(p.x - 4.1, p.y - 12, 8.2, 24); }
        if (b[1] === 'reefer' && h > 0 && s % 10 === 9) { c.fillStyle = pal.cyan; c.globalAlpha = .55 + .45 * Math.sin(amb * 3 + s); c.beginPath(); c.arc(p.x + 7.5, p.y, 1.6, 0, 7); c.fill(); c.globalAlpha = 1; }
      }
      // yard crane (RTG)
      const ev = plan.rtg[bi]; let rx = bx + 96;
      for (let i = 0; i < ev.length; i++) {
        const e = ev[i], prev = i ? ev[i - 1].x : bx + 96;
        if (t >= e.t) rx = e.x; else { if (t > e.t - .35) rx = lerp(prev, e.x, ease((t - e.t + .35) / .35)); else rx = prev; break; }
      }
      c.globalAlpha = .75; c.strokeStyle = pal['crane-2']; c.lineWidth = 1.3; c.fillStyle = pal['crane-2'];
      c.fillRect(rx - 7, Y.yard - 4, 14, 3); c.fillRect(rx - 7, Y.yard + 79, 14, 3);
      c.beginPath(); c.moveTo(rx - 6, Y.yard - 3); c.lineTo(rx - 6, Y.yard + 81); c.moveTo(rx + 6, Y.yard - 3); c.lineTo(rx + 6, Y.yard + 81); c.stroke(); c.globalAlpha = 1;
    });
    for (const f of st.fresh) if (f[3] === 2) {
      const p = slotXY(f[0], f[1]), a = 1 - f[2] / .5;
      c.strokeStyle = pal[BLOCKS[f[0]][1]]; c.globalAlpha = a; c.lineWidth = 1.6; c.beginPath(); c.arc(p.x, p.y, 6 + f[2] * 34, 0, 7); c.stroke(); c.globalAlpha = 1;
    }
    // trucks
    for (const k of trucksAt(plan, t)) {
      c.save(); c.globalAlpha = clamp(k.a); c.translate(k.x, k.y); c.rotate(k.ang);
      c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(-15, -4, 26, 10);
      c.fillStyle = pal.truck; rr(c, 4, -5, 9, 10, 2); c.fill();
      c.fillStyle = 'rgba(160,200,255,.6)'; c.fillRect(10, -3.5, 2, 7);
      c.fillStyle = pal.hatch; c.fillRect(-18, -3, 21, 6);
      if (k.carry) box(c, pal[k.carry], -19, -5, 22, 10, 4, false);
      c.fillStyle = pal.lamp; c.globalAlpha *= .9; c.beginPath(); c.arc(13.5, -3, 1.2, 0, 7); c.arc(13.5, 3, 1.2, 0, 7); c.fill();
      const lg = c.createRadialGradient(18, 0, 0, 18, 0, 12); lg.addColorStop(0, 'rgba(255,214,140,.35)'); lg.addColorStop(1, 'rgba(255,214,140,0)');
      c.fillStyle = lg; c.fillRect(13, -10, 16, 20);
      c.restore();
    }
    // quay cranes (STS) with trolley + spreader
    for (let k = 0; k < 3; k++) {
      const q = craneAt(plan, k, t), x = q.x;
      c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(x - 5, 18, 14, 190);
      c.fillStyle = pal['crane-2']; c.fillRect(x - 15, Y.railW - 5, 30, 10); c.fillRect(x - 15, Y.railL - 5, 30, 10);
      c.fillStyle = pal.crane; c.fillRect(x - 6, 12, 12, 194);
      c.strokeStyle = pal['crane-2']; c.lineWidth = .9; c.beginPath();
      for (let y = 16; y < 196; y += 10) { c.moveTo(x - 6, y); c.lineTo(x + 6, y + 10); }
      c.stroke();
      c.fillStyle = pal['crane-2']; rr(c, x - 10, 188, 20, 16, 2); c.fill();
      c.fillStyle = pal.warn; c.globalAlpha = RM ? 1 : .35 + .65 * (Math.sin(amb * 4 + k * 2) > 0); c.beginPath(); c.arc(x, 14, 2, 0, 7); c.fill(); c.globalAlpha = 1;
      c.fillStyle = pal.trolley; rr(c, x - 8, q.ty - 6, 16, 12, 2); c.fill();
      if (q.carry) {
        const s = 1.16 - .16 * q.low, sh = 7 * (1 - q.low), w = (g.cw - 3) * s, h = (Y.rh - 2) * s;
        c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(x - w / 2 + sh, q.ty - h / 2 + sh, w, h);
        box(c, pal[q.carry], x - w / 2, q.ty - h / 2, w, h, 4, false);
        c.strokeStyle = pal.trolley; c.lineWidth = 1; c.strokeRect(x - w / 2, q.ty - h / 2, w, h);
      }
    }
    // end of replay: light sweep along the berth + horn rings
    const sw = (t - (STOP + .1)) / 1.1;
    if (sw > 0 && sw < 1) {
      const sx = lerp(-160, W + 160, ease(sw)), lg = c.createLinearGradient(sx - 120, 0, sx + 120, 0);
      lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(.5, 'rgba(190,220,255,.22)'); lg.addColorStop(1, 'rgba(255,255,255,0)');
      c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = lg; c.fillRect(0, 0, W, H); c.restore();
    }
    if (v.status[0] === 'ok') {
      for (let i = 0; i < 2; i++) {
        const r = (t - (STOP + .3) - i * .35) / 1.3; if (r <= 0 || r >= 1) continue;
        c.strokeStyle = pal.ok; c.globalAlpha = (1 - r) * .9; c.lineWidth = 2; c.beginPath(); c.arc(x0 + 17, cy, 10 + r * 90, 0, 7); c.stroke(); c.globalAlpha = 1;
      }
    }
    if (stamp) stamp.classList.toggle('is-on', t >= STOP + .35);
  }

  /* ---------- SVG chart helpers ---------- */
  const el = (tag, attrs, parent) => { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); if (parent) parent.appendChild(n); return n; };
  function series(v) {
    const R = rng(v.seed * 3 + 1), rate = v.cranes.reduce((a, c) => a + c[1], 0);
    const hourly = Array.from({ length: 16 }, (_, i) => Math.round(rate * (.86 + R() * .24) * (i === 6 ? .58 : i === 7 ? .8 : 1) * (i < 1 ? .7 : 1)));
    const turn = Array.from({ length: 24 }, (_, i) => Math.round(v.turn * (.72 + R() * .38) + 13 * Math.exp(-Math.pow(i - 3.5, 2) / 3) + 15 * Math.exp(-Math.pow(i - 11, 2) / 4)));
    const sparks = v.deltas.map((d, j) => { let y = 50; const R2 = rng(v.seed + j * 17); return Array.from({ length: 12 }, (_, i) => (y += (R2() - .5) * 14 + Math.sign(d) * (j === 3 ? -1 : 1) * 2.2 * (j === 3 ? -1 : 1))); });
    return { hourly, turn, sparks };
  }

  /* ---------- mount ---------- */
  function mount(root, opt) {
    opt = Object.assign({ start: 0, duration: 7000, autoplay: true }, opt || {});
    const data = opt.data || DATA, id = 'bt' + (++uid);
    const q = s => $(root, s), qa = s => Array.from(root.querySelectorAll(s));
    const canvas = q('.bt-map'), ctx = canvas.getContext('2d'), wrap = q('.bt-map-wrap'), tip = q('.bt-map-wrap .bt-tip'), stamp = q('.bt-stamp');
    let idx = clamp(opt.start | 0, 0, data.length - 1), plan, ser, pal, t0 = -1e9, raf = 0, last = {}, alive = true, cssW = 0;

    // segmented berth switch
    const seg = q('.bt-seg'), thumb = q('.bt-seg-thumb');
    data.forEach((v, i) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.idx = i; b.textContent = v.berth; b.addEventListener('click', () => api.setBerth(i)); seg.appendChild(b); });
    const placeThumb = () => { const b = seg.querySelector('[aria-pressed="true"]'); if (b) { thumb.style.width = b.offsetWidth + 'px'; thumb.style.transform = 'translateX(' + b.offsetLeft + 'px)'; } };

    // theme
    const themeBtn = q('[data-bt="theme"]');
    const SUN = '<svg class="bt-ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"/></svg>';
    const MOON = '<svg class="bt-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5Z"/></svg>';
    const setTheme = th => { root.dataset.theme = th; themeBtn.innerHTML = th === 'dark' ? SUN : MOON; themeBtn.setAttribute('aria-label', th === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'); pal = palette(root); };
    themeBtn.addEventListener('click', () => setTheme(root.dataset.theme === 'dark' ? 'light' : 'dark'));
    setTheme(root.dataset.theme === 'light' ? 'light' : 'dark');

    // drawer (phones)
    const menu = q('[data-bt="menu"]'), scrim = q('.bt-scrim');
    const drawer = open => { root.classList.toggle('is-open', open); menu.setAttribute('aria-expanded', open); };
    menu.addEventListener('click', () => drawer(!root.classList.contains('is-open')));
    scrim.addEventListener('click', () => drawer(false));
    root.addEventListener('keydown', e => { if (e.key === 'Escape') drawer(false); });

    q('[data-bt="play"]').addEventListener('click', () => api.play());

    // canvas sizing
    const size = () => {
      const w = wrap.clientWidth; if (!w || w === cssW) return; cssW = w;
      const dpr = Math.min(2, window.devicePixelRatio || 1), h = w * H / W;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); canvas.style.height = h + 'px';
      ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    };
    const ro = window.ResizeObserver ? new ResizeObserver(() => { size(); placeThumb(); }) : null;
    if (ro) { ro.observe(wrap); ro.observe(seg); } else window.addEventListener('resize', size);

    // canvas hover tooltip
    canvas.addEventListener('pointermove', e => {
      const r = canvas.getBoundingClientRect(), x = (e.clientX - r.left) * W / r.width, y = (e.clientY - r.top) * H / r.height;
      const st = stateAt(plan, tnow()), g = plan.g; let html = '';
      const bay = Math.floor((x - g.bx0) / g.cw), row = Math.floor((y - Y.row0) / Y.rh);
      if (bay >= 0 && bay < plan.v.bays && row >= 0 && row < 5) {
        const s = st.stow[bay][row];
        html = `<b>Bay ${String(bay * 2 + 1).padStart(2, '0')} · Row ${row + 1}</b><span>${s.length ? s.length + ' high · top: ' + LABEL[s[s.length - 1]] : 'Empty cell'}</span>`;
      } else if (y > Y.yard - 4 && y < Y.yard + 82) {
        const bi = Math.floor((x - 22) / 122), lx = x - 22 - bi * 122;
        if (bi >= 0 && bi < 6 && lx < 112) {
          const col = clamp(Math.floor((lx - 6) / 10.4), 0, 9), rw = clamp(Math.floor((y - Y.yard - 2) / 27), 0, 2), h = st.yard[bi][rw * 10 + col];
          const used = st.yard[bi].reduce((a, b) => a + b, 0);
          html = `<b>Block ${BLOCKS[bi][0]} · ${LABEL[BLOCKS[bi][1]]}</b><span>Slot ${rw + 1}-${col + 1}: ${h ? h + ' high' : 'empty'} · block ${Math.round(used / 120 * 100)}% full</span>`;
        }
      }
      if (!html) { tip.classList.remove('is-on'); return; }
      tip.innerHTML = html; tip.classList.add('is-on');
      const px = e.clientX - wrap.getBoundingClientRect().left, py = e.clientY - wrap.getBoundingClientRect().top;
      tip.style.transform = `translate(${Math.min(px + 12, wrap.clientWidth - tip.offsetWidth - 4)}px, ${Math.max(4, py - tip.offsetHeight - 10)}px)`;
    });
    canvas.addEventListener('pointerleave', () => tip.classList.remove('is-on'));

    const tnow = () => (performance.now() - t0) * END / opt.duration;
    const set = (key, node, val) => { if (last[key] !== val) { last[key] = val; node.textContent = val; } };

    /* ----- static-per-berth DOM: facts, charts, table ----- */
    const kpis = qa('[data-kpi]');
    function buildBerth() {
      const v = plan.v;
      q('[data-bt="title"]').textContent = v.berth + ' · ' + v.vessel;
      q('[data-bt="sub"]').textContent = 'Calder Quay Terminal · Shift B · ' + v.vessel + ' ' + v.voyage;
      canvas.setAttribute('aria-label', `${v.berth}: ${v.vessel} alongside, ${v.bays} bays, three quay cranes working, six yard blocks`);
      q('[data-bt="facts"]').innerHTML = [['Service', v.service], ['Voyage', v.voyage + ' · ' + v.flag], ['Length', v.loa], ['Departure', v.etd]].map(f => `<div><dt>${f[0]}</dt><dd>${f[1]}</dd></div>`).join('');
      q('[data-bt="cranes"]').innerHTML = v.cranes.map((c, i) => `<li><span class="bt-qc">${c[0]}</span><span class="bt-qbar"><i data-qbar="${i}"></i></span><b class="bt-num" data-qrate="${i}">0</b><small>mph</small></li>`).join('');
      stamp.className = 'bt-stamp is-' + STATUS[v.status[0]]; stamp.textContent = v.status[1];
      qa('.bt-seg button').forEach((b, i) => b.setAttribute('aria-pressed', i === idx));
      placeThumb();
      // spark lines
      ser.sparks.forEach((s, j) => {
        const mn = Math.min(...s), mx = Math.max(...s), pts = s.map((y, i) => [i * 92 / 11, 27 - (y - mn) / (mx - mn || 1) * 22]);
        const d = 'M' + pts.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L');
        q(`[data-spark="${j}"]`).setAttribute('d', d); q(`[data-sparka="${j}"]`).setAttribute('d', d + 'L92 30L0 30Z');
        const good = j === 3 ? v.deltas[j] < 0 : v.deltas[j] > 0, dn = q(`[data-delta="${j}"]`);
        dn.textContent = (v.deltas[j] > 0 ? '+' : '') + v.deltas[j].toFixed(1) + '%'; dn.className = 'bt-delta ' + (good ? 'up' : 'down');
      });
      buildLine(); buildBars(); buildDonut(); buildTable();
    }

    // moves per hour (draws in sync with the replay)
    const line = q('.bt-lchart svg'), ltip = q('.bt-lchart .bt-tip');
    let L = null;
    function buildLine() {
      const v = plan.v, d = ser.hourly, w = 600, h = 220, pl = 34, pr = 12, pt = 14, pb = 26, mx = Math.ceil(Math.max(v.plan, ...d) * 1.18 / 20) * 20;
      const X = i => pl + i * (w - pl - pr) / (d.length - 1), Yv = val => pt + (1 - val / mx) * (h - pt - pb);
      line.setAttribute('viewBox', `0 0 ${w} ${h}`); line.innerHTML = '';
      const defs = el('defs', {}, line), gr = el('linearGradient', { id: id + 'g', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
      el('stop', { offset: 0, 'stop-color': 'var(--berth-cyan)', 'stop-opacity': .32 }, gr); el('stop', { offset: 1, 'stop-color': 'var(--berth-cyan)', 'stop-opacity': 0 }, gr);
      const clip = el('rect', { x: 0, y: 0, width: 0, height: h }, el('clipPath', { id: id + 'c' }, defs));
      for (let i = 0; i <= 4; i++) { const val = mx * i / 4, y = Yv(val); el('line', { x1: pl, x2: w - pr, y1: y, y2: y, class: 'bt-grid' }, line); el('text', { x: pl - 8, y: y + 4, 'text-anchor': 'end', class: 'bt-axis' }, line).textContent = val; }
      d.forEach((_, i) => { if (i % 3 === 0) el('text', { x: X(i), y: h - 6, 'text-anchor': 'middle', class: 'bt-axis' }, line).textContent = String(6 + i).padStart(2, '0') + ':00'; });
      el('line', { x1: pl, x2: w - pr, y1: Yv(v.plan), y2: Yv(v.plan), class: 'bt-plan' }, line);
      el('text', { x: w - pr, y: Yv(v.plan) - 6, 'text-anchor': 'end', class: 'bt-axis bt-plan-t' }, line).textContent = 'Plan ' + v.plan;
      const pts = d.map((val, i) => [X(i), Yv(val)]);
      let path = 'M' + pts[0].join(' ');
      for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], mxp = (a[0] + b[0]) / 2; path += `C${mxp} ${a[1]} ${mxp} ${b[1]} ${b[0]} ${b[1]}`; }
      const g = el('g', { 'clip-path': `url(#${id}c)` }, line);
      el('path', { d: path + `L${X(d.length - 1)} ${h - pb}L${pl} ${h - pb}Z`, fill: `url(#${id}g)` }, g);
      el('path', { d: path, class: 'bt-line' }, g);
      const head = el('circle', { r: 4.5, class: 'bt-head' }, line), cross = el('line', { y1: pt, y2: h - pb, class: 'bt-cross' }, line), dot = el('circle', { r: 4, class: 'bt-dot' }, line);
      L = { clip, head, pts, X, Yv, pl, pr, w, h, cross, dot, d };
    }
    line.addEventListener('pointermove', e => {
      if (!L) return;
      const r = line.getBoundingClientRect(), x = (e.clientX - r.left) * L.w / r.width, i = clamp(Math.round((x - L.pl) / ((L.w - L.pl - L.pr) / (L.d.length - 1))), 0, L.d.length - 1);
      const p = L.pts[i]; L.cross.setAttribute('x1', p[0]); L.cross.setAttribute('x2', p[0]); L.dot.setAttribute('cx', p[0]); L.dot.setAttribute('cy', p[1]);
      line.classList.add('is-hover'); ltip.innerHTML = `<b>${String(6 + i).padStart(2, '0')}:00</b><span>${L.d[i]} moves · plan ${plan.v.plan}</span>`; ltip.classList.add('is-on');
      const px = p[0] / L.w * r.width; ltip.style.transform = `translate(${clamp(px - ltip.offsetWidth / 2, 0, r.width - ltip.offsetWidth)}px, ${p[1] / L.h * r.height - ltip.offsetHeight - 12}px)`;
    });
    line.addEventListener('pointerleave', () => { line.classList.remove('is-hover'); ltip.classList.remove('is-on'); });

    function buildBars() {
      const box = q('[data-bt="bars"]'), d = ser.turn, mx = Math.ceil(Math.max(60, ...d) / 10) * 10;
      box.innerHTML = d.map((val, i) => `<i class="${val > 45 ? 'over' : ''}" style="--h:${(val / mx).toFixed(3)};--d:${i * 28}ms" title="${String((6 + i) % 24).padStart(2, '0')}:00 · ${val} min"></i>`).join('') + `<span class="bt-target" style="bottom:${45 / mx * 100}%"><em>Target 45 min</em></span>`;
      box.classList.remove('is-in'); void box.offsetWidth; requestAnimationFrame(() => box.classList.add('is-in'));
      const over = d.filter(x => x > 45).length;
      q('[data-bt="peak"]').textContent = Math.max(...d) + ' min'; q('[data-bt="over"]').textContent = over + ' of 24 h';
    }
    function buildDonut() {
      const v = plan.v, svg = q('.bt-donut svg'), cats = ['dry', 'reefer', 'imo', 'empty', 'export'], C = 2 * Math.PI * 64;
      svg.querySelectorAll('.bt-seg-arc').forEach(n => n.remove());
      let acc = 0;
      v.mix.forEach((p, i) => {
        const len = C * p / 100, gap = 3, c = el('circle', { cx: 80, cy: 80, r: 64, fill: 'none', 'stroke-width': 15, class: 'bt-seg-arc', stroke: `var(--berth-${cats[i]})`, transform: 'rotate(-90 80 80)' }, svg);
        c.style.strokeDasharray = `0 ${C}`; c.style.strokeDashoffset = -acc; c.style.transitionDelay = i * 90 + 'ms';
        requestAnimationFrame(() => requestAnimationFrame(() => { c.style.strokeDasharray = `${Math.max(0, len - gap)} ${C}`; }));
        acc += len;
      });
      q('[data-kpi-mirror]').textContent = v.yardUse + '%'; q('.bt-donut-c span').textContent = 'yard utilised';
      q('[data-bt="mix"]').innerHTML = v.mix.map((p, i) => `<li><i style="background:var(--berth-${cats[i]})"></i><span>${['Dry', 'Reefer', 'IMO', 'Empty', 'Export'][i]}</span><b class="bt-num">${p}%</b></li>`).join('');
    }
    function buildTable() {
      q('.bt-table tbody').innerHTML = SCHEDULE.map(r => `<tr class="${r[9] === idx ? 'is-current' : ''}"><td>${r[9] >= 0 ? `<button type="button" class="bt-vlink" data-goto="${r[9]}">${r[0]}</button>` : `<span class="bt-vname">${r[0]}</span>`}<small>${r[1]}</small></td><td>${r[2]}</td><td>${r[3]}</td><td>${r[4]}<small>${r[5]}</small></td><td><span class="bt-prog"><i style="width:${r[6] * 100}%"></i></span><small>${Math.round(r[6] * 100)}%</small></td><td><span class="bt-chip is-${r[8]}">${r[7]}</span></td></tr>`).join('');
    }
    q('.bt-table').addEventListener('click', e => { const b = e.target.closest('[data-goto]'); if (b) api.setBerth(+b.dataset.goto); });

    /* ----- per-frame: canvas + counters ----- */
    function frame(now) {
      if (!alive) return;
      raf = requestAnimationFrame(frame);
      size(); if (!cssW) return;
      const t = tnow(), v = plan.v, p = clamp((t - WORK) / (STOP + .4 - WORK)), pe = easeOut(p);
      drawScene(ctx, plan, t, now, pal, stamp);
      const dd = v.discharge * v.done * pe, ld = v.load * v.done * pe;
      const vals = [fmt(dd + ld), (v.cranes.reduce((a, c) => a + c[1], 0) / 3 * pe).toFixed(1), Math.round(v.yardUse * pe) + '%', Math.round(v.turn * pe) + ' min'];
      kpis.forEach((n, i) => set('k' + i, n, vals[i]));
      set('ks0', q('[data-kpi-sub="0"]'), 'of ' + fmt(v.discharge + v.load) + ' planned');
      set('ks1', q('[data-kpi-sub="1"]'), 'moves / crane / h');
      set('ks2', q('[data-kpi-sub="2"]'), fmt(v.yardTeu * pe) + ' TEU on terminal');
      set('ks3', q('[data-kpi-sub="3"]'), 'gate in → gate out');
      set('dv', q('[data-bt="dval"]'), fmt(dd) + ' / ' + fmt(v.discharge)); set('lv', q('[data-bt="lval"]'), fmt(ld) + ' / ' + fmt(v.load));
      q('[data-bt="dbar"]').style.transform = `scaleX(${(v.done * pe).toFixed(4)})`; q('[data-bt="lbar"]').style.transform = `scaleX(${(v.done * pe).toFixed(4)})`;
      v.cranes.forEach((c, i) => { const r = q(`[data-qrate="${i}"]`); if (r) { set('q' + i, r, (c[1] * pe).toFixed(1)); q(`[data-qbar="${i}"]`).style.transform = `scaleX(${(c[1] / 40 * pe).toFixed(3)})`; } });
      set('pill', q('[data-bt="pill"]'), fmt((dd + ld) / 9));
      if (L) {
        const lw = L.pl + (L.w - L.pl - L.pr) * p; L.clip.setAttribute('width', lw.toFixed(1));
        const fi = p * (L.d.length - 1), i0 = Math.floor(fi), i1 = Math.min(L.d.length - 1, i0 + 1), fr = fi - i0;
        L.head.setAttribute('cx', lerp(L.pts[i0][0], L.pts[i1][0], fr)); L.head.setAttribute('cy', lerp(L.pts[i0][1], L.pts[i1][1], fr));
        L.head.style.opacity = p > 0 && p < 1 ? 1 : 0;
      }
      const live = q('[data-bt="live"]');
      if (t < END + .6 && p < 1) { set('live', live, t < WORK ? 'Vessel arriving…' : 'Replaying shift · ' + String(6 + Math.floor(p * 9)).padStart(2, '0') + ':' + String(Math.floor(p * 9 * 60) % 60).padStart(2, '0')); live.classList.add('is-busy'); }
      else { set('live', live, 'Live · ' + v.status[1]); live.classList.remove('is-busy'); }
    }

    const api = {
      setBerth(i, o) {
        idx = ((i % data.length) + data.length) % data.length;
        plan = makePlan(data[idx]); ser = series(data[idx]); last = {}; buildBerth();
        if (!o || o.replay !== false) api.play(); else t0 = -1e9;
        if (opt.onReplay) opt.onReplay({ berth: idx, vessel: data[idx].vessel, status: data[idx].status[1] });
        return api;
      },
      next() { return api.setBerth(idx + 1); },
      play() { t0 = RM ? -1e9 : performance.now(); stamp.classList.remove('is-on'); return api; },
      theme(th) { setTheme(th); return api; },
      get index() { return idx; },
      destroy() { alive = false; cancelAnimationFrame(raf); if (ro) ro.disconnect(); }
    };
    plan = makePlan(data[idx]); ser = series(data[idx]); buildBerth();
    if (opt.autoplay) api.play();
    raf = requestAnimationFrame(frame);
    return api;
  }

  window.Berth = { mount, data: DATA, schedule: SCHEDULE };
  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('[data-berth]:not([data-berth-manual])').forEach(n => mount(n));
  });
})();
