/* Saffron — restaurant floor & kitchen dashboard · Kodehelix UI · kodehelix.in
   Plain JavaScript, zero dependencies. Saffron.mount(el, options) returns a controller.
   The floor plan is drawn on <canvas>; the charts are hand-built SVG. */
(() => {
  'use strict';
  const RM = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const W = 760, H = 424;                                   // logical size of the floor plan
  const SERVICE = 7.6, SWEEP0 = 7.62, SWEEP1 = 8.35, STAMP = 7.9, END = 8.5;
  const OPEN = 18 * 60, SPAN = 225;                         // replay runs 18:00 → 21:45
  const DOOR = [380, 424], HOST = [380, 392], AISLE = 380;
  const STX = [200, 320, 440, 560], LAMPS = [190, 254, 318, 382, 446, 510, 574];
  const PARTY = ['#FF9F43', '#22C3EE', '#8FA3FF', '#19C37D', '#FF7AA8', '#FFD36E'];
  const KIND = { r2: { seats: 2, min: 1, label: '2-top' }, s4: { seats: 4, min: 2, label: '4-top' }, b6: { seats: 6, min: 3, label: 'Booth for 6' }, bar: { seats: 2, min: 1, label: 'Bar, 2 stools' } };
  const ORDER = { r2: [0, 1], s4: [3, 1, 0, 2], b6: [0, 3, 2, 5, 1, 4], bar: [0, 1] };
  // [id, x, y, kind]
  const TABLES = [
    ['T1', 64, 132, 'r2'], ['T2', 150, 132, 's4'], ['T3', 238, 132, 's4'], ['T4', 322, 132, 'r2'],
    ['T5', 98, 224, 'b6'], ['T6', 216, 224, 's4'], ['T7', 314, 224, 'r2'],
    ['T8', 64, 316, 'r2'], ['T9', 150, 316, 's4'], ['T10', 238, 316, 's4'], ['T11', 322, 316, 'r2'],
    ['T12', 452, 132, 's4'], ['T13', 548, 132, 'r2'], ['T14', 502, 224, 'b6'], ['T15', 452, 316, 's4'], ['T16', 548, 316, 'r2'],
    ['B1', 672, 150, 'bar'], ['B2', 672, 222, 'bar'], ['B3', 672, 294, 'bar']
  ];
  const NAMES = ['Sharma', 'Kapoor', 'Rizvi', 'Iyer', 'Mehra', 'Khan', 'Verma', 'Bose', 'Nair', 'Gupta', 'Siddiqui', 'Joshi', 'Reddy', 'Das', 'Malhotra', 'Qureshi', 'Banerjee', 'Tiwari', 'Pillai', 'Agarwal', 'Chauhan', 'Menon', 'Saxena', 'Fernandes', 'Ansari', 'Rao', 'Kohli', 'Mishra', 'Dutta', 'Shukla', 'Naqvi', 'Bhatt'];
  const INIT = 'AKSRNPMDVTJHZ';
  const SERVERS = ['Imran', 'Neha', 'Rohit', 'Sana', 'Kabir', 'Tara'];
  const SOURCES = ['Walk-in', 'Phone', 'App', 'Website', 'Walk-in', 'App'];
  const COURSES = ['Seated', 'Starters', 'Mains', 'Dessert', 'Paid'];

  /* ---------- demo data (swap for your own via options.data) ---------- */
  // seed reshuffles the evening; perCover = average spend per guest (₹); slow > 1 = a quieter start
  const DATA = [
    {
      key: 'Hazratganj', name: 'Hazratganj', place: 'MG Marg, Hazratganj', seed: 7, parties: 70, perCover: 1180, slow: 1, ticket: 13.6, lw: .87,
      deltas: [12.4, 9.8, -6.2, 8.1],
      mix: [['Mains', 36, 'saffron'], ['Starters', 22, 'cyan'], ['Drinks', 19, 'peri'], ['Breads', 13, 'gold'], ['Desserts', 10, 'pink']],
      stations: [['Tandoor', 12.8, 14], ['Curry', 16.4, 15], ['Grill', 11.2, 12], ['Dessert', 6.4, 8], ['Pass', 2.1, 3]],
      dishes: [['Warqi paratha', 64], ['Galouti kebab', 48], ['Paneer tikka', 39], ['Mutton nihari', 31], ['Shahi tukda', 24]],
      alerts: [['bad', 'T6 waiting 19 min for mains', 'Curry station is 1.4 min over target'], ['warn', 'Galouti mix: 14 portions left', 'Prep another batch before 21:00'], ['ok', 'Mehra party of 8 confirmed', '21:30 · T9 + T10 joined · deposit paid']],
      next: ['Mehra', 8, '21:30', 'T9 + T10 joined'], wait: [3, 15]
    },
    {
      key: 'Gomti Nagar', name: 'Gomti Nagar', place: 'Vibhuti Khand, Gomti Nagar', seed: 23, parties: 62, perCover: 1340, slow: .85, ticket: 14.9, lw: .93,
      deltas: [6.1, 11.6, 3.4, 4.6],
      mix: [['Mains', 33, 'saffron'], ['Drinks', 26, 'peri'], ['Starters', 20, 'cyan'], ['Breads', 11, 'gold'], ['Desserts', 10, 'pink']],
      stations: [['Tandoor', 13.9, 14], ['Curry', 14.2, 15], ['Grill', 13.6, 12], ['Dessert', 7.1, 8], ['Pass', 2.6, 3]],
      dishes: [['Butter naan', 71], ['Murgh malai tikka', 52], ['Dal makhani', 44], ['Seekh kebab', 37], ['Kulfi falooda', 29]],
      alerts: [['warn', 'Grill running 1.6 min over target', 'Move a cook from Dessert until 21:00'], ['bad', 'Bar ice machine: low', 'Ice delivery booked for 21:15'], ['ok', 'Birthday at T14 · 6 guests', 'Cake out after mains · candle ready']],
      next: ['Kohli', 6, '21:45', 'T14 · birthday'], wait: [5, 20]
    },
    {
      key: 'Aminabad', name: 'Aminabad', place: 'Jhandewala Park, Aminabad', seed: 41, parties: 78, perCover: 860, slow: 1.15, ticket: 11.8, lw: .81,
      deltas: [17.9, 14.2, -9.4, 12.3],
      mix: [['Mains', 41, 'saffron'], ['Breads', 21, 'gold'], ['Starters', 18, 'cyan'], ['Desserts', 12, 'pink'], ['Drinks', 8, 'peri']],
      stations: [['Tandoor', 10.6, 14], ['Curry', 12.9, 15], ['Grill', 9.8, 12], ['Dessert', 5.2, 8], ['Pass', 1.8, 3]],
      dishes: [['Sheermal', 88], ['Tunday-style kebab', 66], ['Chicken korma', 47], ['Biryani handi', 41], ['Phirni', 33]],
      alerts: [['ok', 'Kitchen ahead of target all night', 'Avg ticket 11.8 min · target 14'], ['warn', 'Sheermal dough: last tray', 'Next batch proving · ready 21:20'], ['warn', 'Two no-shows since 20:00', 'Released T3 and T12 to walk-ins']],
      next: ['Naqvi', 5, '21:50', 'T5 · booth'], wait: [2, 10]
    }
  ];

  /* ---------- helpers ---------- */
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeOut = t => 1 - Math.pow(1 - t, 3);
  const easeIO = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const back = t => { const c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
  const fmt = n => Math.round(n).toLocaleString('en-IN');
  const rs = n => '₹' + fmt(n);
  const clock = m => { m = Math.round(m); return String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
  const tmin = t => OPEN + clamp(t / SERVICE) * SPAN;
  const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const SVGNS = 'http://www.w3.org/2000/svg';
  const el = (tag, attrs, parent) => { const n = document.createElementNS(SVGNS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); if (parent) parent.appendChild(n); return n; };
  const niceMax = v => { const p = Math.pow(10, Math.floor(Math.log10(Math.max(1, v)))); for (const m of [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (m * p >= v) return m * p; return 10 * p; };
  let uid = 0;

  const VARS = ['floor', 'plank', 'kitchen', 'tile', 'wall', 'steel', 'steel-hi', 'table', 'table-hi', 'chair', 'bench', 'wood', 'wood-hi', 'rug', 'leaf', 'clay', 'label', 'saffron', 'cyan', 'peri', 'gold', 'pink', 'ok', 'warn', 'bad', 'accent', 'text', 'panel', 'font'];
  function palette(root) { const cs = getComputedStyle(root), p = {}; VARS.forEach(k => { p[k] = cs.getPropertyValue('--saffron-' + k).trim(); }); p.dark = root.dataset.theme !== 'light'; p.course = [p.cyan, p.saffron, p.pink, p.gold]; return p; }
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function alpha(col, a) {
    if (col[0] === '#') { const h = col.length === 4 ? col.replace(/#(.)(.)(.)/, '#$1$1$2$2$3$3') : col; return `rgba(${parseInt(h.slice(1, 3), 16)},${parseInt(h.slice(3, 5), 16)},${parseInt(h.slice(5, 7), 16)},${a})`; }
    return col;
  }

  /* ---------- floor geometry ---------- */
  const center = T => T[3] === 'bar' ? [713, T[2]] : [T[1], T[2]];
  function chairs(T) {
    const [, x, y, k] = T;
    if (k === 'r2') return [[x - 24, y], [x + 24, y]];
    if (k === 's4') return [[x, y - 25], [x + 25, y], [x, y + 25], [x - 25, y]];
    if (k === 'b6') return [[x - 24, y - 23], [x, y - 23], [x + 24, y - 23], [x - 24, y + 23], [x, y + 23], [x + 24, y + 23]];
    return [[x, y - 14], [x, y + 14]];
  }
  function route(T) {
    const [, x, y, k] = T;
    if (k === 'bar') return [DOOR, HOST, [AISLE, 270], [630, 270], [630, y], [x - 4, y]];
    const wy = y < 180 ? 178 : y < 270 ? 270 : 362;
    return [DOOR, HOST, [AISLE, wy], [x, wy], [x, y + (wy > y ? 36 : -36)]];
  }
  function prep(pts) {
    const acc = [0];
    for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    return { pts, acc, len: acc[acc.length - 1] };
  }
  function along(P, s) {
    s = clamp(s, 0, P.len);
    let i = 1; while (i < P.acc.length - 1 && P.acc[i] < s) i++;
    const a = P.pts[i - 1], b = P.pts[i], seg = P.acc[i] - P.acc[i - 1] || 1, f = (s - P.acc[i - 1]) / seg;
    return [lerp(a[0], b[0], f), lerp(a[1], b[1], f)];
  }

  /* ---------- the evening: parties, plates, bills (deterministic per outlet) ---------- */
  function simulate(v) {
    const r = rng(v.seed * 7919 + 17), P = [], res = [];
    // a stream of guests arrives (busier as the evening goes on); each party takes the
    // tightest free table that fits, anyone who finds the room full goes on the waitlist
    const free = TABLES.map(() => 0), paths = TABLES.map(T => prep(route(T))), jit = TABLES.map(() => r());
    const SZ = [1, 2, 2, 2, 2, 2, 3, 3, 4, 4, 4, 5, 6], arr = [];
    for (let k = 0; k < (v.parties || 70); k++) arr.push(.1 + Math.pow(Math.sqrt(r()), v.slow || 1) * 6.75);
    arr.sort((x, y) => x - y);
    let n = 0;
    for (const t of arr) {
      const size = SZ[Math.floor(r() * SZ.length)];
      const ti = TABLES.map((T, i) => i).filter(i => { const K = KIND[TABLES[i][3]]; return size <= K.seats && size >= K.min && free[i] <= t; })
        .sort((x, y) => KIND[TABLES[x][3]].seats - KIND[TABLES[y][3]].seats || jit[x] - jit[y])[0];
      if (ti === undefined) continue;                        // room full: waitlist
      const T = TABLES[ti], path = paths[ti];
      const walk = .32 + path.len / 860, seat = t + walk, D = (1.85 + r() * 1.7) * (1 + (size - 2) * .05);
      const p = {
        i: n++, ti, T, size, ta: t, walk, seat, D, path,
        land: [.17, .44, .71].map(f => seat + D * f), bill: seat + D * .9, leave: seat + D, out: seat + D + walk * .7,
        amt: Math.round(size * v.perCover * (.78 + r() * .44) / 10) * 10,
        col: PARTY[Math.floor(r() * PARTY.length)], name: INIT[Math.floor(r() * INIT.length)] + '. ' + NAMES[Math.floor(r() * NAMES.length)],
        src: SOURCES[Math.floor(r() * SOURCES.length)], server: SERVERS[(ti + v.seed) % SERVERS.length]
      };
      p.st = [p.i % 2 ? 2 : 0, p.i % 3 ? 1 : 2, 3];
      p.raw = p.land.slice();
      P.push(p); free[ti] = p.out + .15 + r() * .5;
    }
    TABLES.forEach((T, ti) => {
      if (free[ti] < SERVICE - .3 && r() < .72) { const K = KIND[T[3]]; res.push({ ti, T, at: OPEN + SPAN + 10 + Math.floor(r() * 8) * 5, name: INIT[Math.floor(r() * INIT.length)] + '. ' + NAMES[Math.floor(r() * NAMES.length)], size: K.min + Math.floor(r() * (K.seats - K.min + 1)) }); }
    });
    res.sort((a, b) => a.at - b.at);
    // the replay stops at "now" (21:45): anything that would start later stays pending
    P.forEach(p => {
      p.land = p.land.map(L => L - .5 > SERVICE ? Infinity : L);
      if (p.bill > SERVICE) p.bill = p.leave = p.out = Infinity; else if (p.leave > SERVICE) p.leave = p.out = Infinity;
    });
    P.sort((a, b) => a.ta - b.ta);
    const byTable = TABLES.map(() => []);
    P.forEach(p => byTable[p.ti].push(p));
    const slots = new Array(15).fill(0);
    // guests in the house at the end of each 15-minute slot
    slots.forEach((_, i) => { const te = (i + 1) / 15 * SERVICE; slots[i] = P.reduce((a, p) => a + (p.seat <= te && p.leave > te ? p.size : 0), 0); });
    const curve = [];
    for (let k = 0; k <= 60; k++) curve.push(salesAt(P, k < 60 ? k / 60 * SERVICE : 1e9));
    const r2 = rng(v.seed * 31 + 5);
    const lwc = curve.map((s, k) => s * v.lw * (1 + Math.sin(k / 6 + v.seed) * .05 + (r2() - .5) * .03));
    for (let k = 1; k < lwc.length; k++) lwc[k] = Math.max(lwc[k], lwc[k - 1]);
    const sparks = [0, 1, 2, 3].map(j => { const a = []; let y = .5; for (let i = 0; i < 12; i++) { y = clamp(y + (r2() - .45 + (j === 2 ? -.04 : .03)) * .35, .05, .95); a.push(y); } return a; });
    return { P, res, byTable, slots, curve, lwc, sparks };
  }
  function salesAt(P, t) {
    let s = 0;
    P.forEach(p => { if (t < p.land[0]) return; let k = 0; p.land.forEach(l => { if (t >= l) k++; }); s += p.amt * (k * .3 + (t >= p.bill ? .1 : 0)); });
    return s;
  }

  /* ---------- drawing: the static floor (cached per theme / size) ---------- */
  function drawChair(c, x, y, pal, w = 13, h = 13) { rr(c, x - w / 2, y - h / 2, w, h, 4); c.fillStyle = pal.chair; c.fill(); }
  function topPath(c, T) {
    const [, x, y, k] = T;
    if (k === 'r2') { c.beginPath(); c.arc(x, y, 13, 0, 7); }
    else if (k === 's4') rr(c, x - 16, y - 16, 32, 32, 5);
    else if (k === 'b6') rr(c, x - 36, y - 13, 72, 26, 6);
    else rr(c, 701, y - 22, 24, 44, 6);
  }
  function drawStatic(c, pal) {
    c.clearRect(0, 0, W, H);
    c.fillStyle = pal.floor; c.fillRect(0, 0, W, H);
    // planks
    c.strokeStyle = pal.plank; c.lineWidth = 1;
    for (let y = 98, row = 0; y < 404; y += 14, row++) {
      c.beginPath(); c.moveTo(12, y); c.lineTo(W - 12, y); c.stroke();
      for (let x = 14 + (row % 3) * 47; x < W - 12; x += 141) { c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + 14); c.stroke(); }
    }
    // kitchen
    rr(c, 10, 6, W - 20, 82, 10); c.fillStyle = pal.kitchen; c.fill();
    c.save(); c.clip(); c.strokeStyle = pal.tile; c.lineWidth = 1;
    for (let x = 10; x < W; x += 13) { c.beginPath(); c.moveTo(x, 6); c.lineTo(x, 88); c.stroke(); }
    for (let y = 6; y < 88; y += 13) { c.beginPath(); c.moveTo(10, y); c.lineTo(W - 10, y); c.stroke(); }
    c.restore();
    c.font = `700 8px ${pal.font}`; c.textAlign = 'center';
    ['TANDOOR', 'CURRY', 'GRILL', 'DESSERT'].forEach((n, i) => {
      const x = STX[i];
      rr(c, x - 46, 12, 92, 34, 7); c.fillStyle = pal.steel; c.fill(); c.strokeStyle = pal['steel-hi']; c.lineWidth = 1; c.stroke();
      c.fillStyle = pal.label; c.fillText(n.split('').join(String.fromCharCode(8202)), x, 56);
      if (i === 0) { c.beginPath(); c.arc(x, 29, 12, 0, 7); c.fillStyle = pal.clay; c.fill(); c.beginPath(); c.arc(x, 29, 6.5, 0, 7); c.fillStyle = 'rgba(0,0,0,.55)'; c.fill(); }
      if (i === 1) [-20, 20].forEach(d => { c.beginPath(); c.arc(x + d, 29, 9, 0, 7); c.strokeStyle = pal.label; c.lineWidth = 1.4; c.stroke(); c.beginPath(); c.arc(x + d, 29, 4.5, 0, 7); c.stroke(); });
      if (i === 2) { rr(c, x - 30, 19, 60, 20, 3); c.fillStyle = 'rgba(0,0,0,.45)'; c.fill(); c.strokeStyle = pal.label; c.lineWidth = 1.2; for (let k = -24; k <= 24; k += 8) { c.beginPath(); c.moveTo(x + k - 3, 36); c.lineTo(x + k + 3, 22); c.stroke(); } }
      if (i === 3) [['#F7C8D8', -14], ['#FFE6A8', 0], ['#C8E6C9', 14]].forEach(s => { c.beginPath(); c.arc(x + s[1], 29, 6, 0, 7); c.fillStyle = s[0]; c.globalAlpha = pal.dark ? .55 : .9; c.fill(); c.globalAlpha = 1; });
    });
    // pass + heat lamps
    rr(c, 146, 62, 468, 16, 4); c.fillStyle = pal['steel-hi']; c.fill();
    c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(150, 64, 460, 2);
    LAMPS.forEach(x => { c.beginPath(); c.arc(x, 70, 3, 0, 7); c.fillStyle = pal.steel; c.fill(); });
    c.fillStyle = pal.label; c.font = `700 7.5px ${pal.font}`; c.fillText('PASS', 130, 73); c.fillText('TICKETS', 76, 62);
    c.strokeStyle = pal['steel-hi']; c.lineWidth = 1; c.setLineDash([2, 3]); rr(c, 19, 10, 114, 44, 5); c.stroke(); c.setLineDash([]);
    // aisle runner
    rr(c, 360, 98, 40, 296, 6); c.fillStyle = pal.rug; c.fill();
    // bar
    rr(c, 700, 108, 26, 236, 7); c.fillStyle = pal.wood; c.fill(); c.fillStyle = pal['wood-hi']; c.fillRect(703, 112, 3, 228);
    for (let y = 116, k = 0; y < 336; y += 9, k++) { c.fillStyle = [pal.saffron, pal.ok, pal.peri, pal.gold, pal.cyan][k % 5]; c.globalAlpha = .55; c.fillRect(737, y, 6, 6); c.globalAlpha = 1; }
    c.save(); c.translate(713, 226); c.rotate(-Math.PI / 2); c.fillStyle = 'rgba(0,0,0,.35)'; c.font = `800 8px ${pal.font}`; c.fillText('B A R', 0, 3); c.restore();
    // plants
    [[30, 112], [30, 384], [734, 384]].forEach(([x, y]) => { for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; c.beginPath(); c.ellipse(x + Math.cos(a) * 6, y + Math.sin(a) * 6, 7, 4, a, 0, 7); c.fillStyle = pal.leaf; c.fill(); } c.beginPath(); c.arc(x, y, 4, 0, 7); c.fillStyle = pal.wood; c.fill(); });
    // host stand
    rr(c, 404, 380, 26, 14, 4); c.fillStyle = pal.wood; c.fill();
    c.fillStyle = pal.label; c.font = `700 7px ${pal.font}`; c.fillText('HOST', 417, 375);
    // walls with the door gap
    c.strokeStyle = pal.wall; c.lineWidth = 5; c.lineCap = 'round';
    c.beginPath(); c.moveTo(350, 404); c.lineTo(10, 404); c.lineTo(10, 16); c.arcTo(10, 6, 20, 6, 10); c.lineTo(W - 20, 6); c.arcTo(W - 10, 6, W - 10, 16, 10); c.lineTo(W - 10, 404); c.lineTo(410, 404); c.stroke();
    c.beginPath(); c.moveTo(10, 88); c.lineTo(140, 88); c.moveTo(620, 88); c.lineTo(W - 10, 88); c.stroke();
    c.lineWidth = 1.2; c.setLineDash([3, 3]); c.strokeStyle = pal.label;
    c.beginPath(); c.arc(350, 404, 28, -Math.PI / 2, 0); c.stroke(); c.beginPath(); c.arc(410, 404, 28, Math.PI, Math.PI * 1.5); c.stroke(); c.setLineDash([]);
    // tables and chairs
    TABLES.forEach(T => {
      const [id, x, y, k] = T;
      if (k === 'b6') { [-30, 18].forEach(d => { rr(c, x - 40, y + d, 80, 12, 5); c.fillStyle = pal.bench; c.fill(); }); }
      else if (k === 'bar') chairs(T).forEach(([cx, cy]) => { c.beginPath(); c.arc(cx, cy, 6.5, 0, 7); c.fillStyle = pal.chair; c.fill(); });
      else chairs(T).forEach(([cx, cy]) => drawChair(c, cx, cy, pal));
      if (k !== 'bar') { topPath(c, T); c.fillStyle = pal.table; c.fill(); c.strokeStyle = pal['table-hi']; c.lineWidth = 1; c.stroke(); }
      c.fillStyle = pal.label; c.font = `700 8px ${pal.font}`;
      if (k !== 'bar') c.fillText(id, x, y + 3); else c.fillText(id, 652, y + 3);
    });
  }

  /* ---------- drawing: one frame of the evening ---------- */
  function guest(c, x, y, col, s, a) {
    if (a <= 0) return;
    c.globalAlpha = a; c.fillStyle = col; c.beginPath(); c.arc(x, y, 4.7 * s, 0, 7); c.fill();
    c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.arc(x - 1.4 * s, y - 1.5 * s, 1.6 * s, 0, 7); c.fill(); c.globalAlpha = 1;
  }
  function bez(p0, p1, u) { const cx = (p0[0] + p1[0]) / 2, cy = Math.min(p0[1], p1[1]) - 34; const a = 1 - u; return [a * a * p0[0] + 2 * a * u * cx + u * u * p1[0], a * a * p0[1] + 2 * a * u * cy + u * u * p1[1]]; }

  function drawScene(c, S, t, now, pal, stat, find) {
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(stat, 0, 0); c.restore();
    const st = { tables: 0, guests: 0, plates: 0, pass: 0, open: 0, paid: 0, covers: 0, walking: 0, parties: 0 };
    const fire = [0, 0, 0, 0], lamp = new Array(LAMPS.length).fill(0);
    const flights = [];
    // courses: count tickets, fire, plates in the air
    S.P.forEach(p => {
      p.land.forEach((L, ci) => {
        const dep = L - .5, sx = STX[p.st[ci]];
        const rd = p.raw[ci] - .5, tr = Math.min(t, SERVICE + .6);
        if (tr >= rd - .95 && (tr < rd || L === Infinity)) st.pass++;
        if (t >= L) st.plates++;
        const d = t - dep;
        if (d > -.45 && d < .3) { fire[p.st[ci]] = Math.max(fire[p.st[ci]], 1 - Math.abs(d + .1) / .4); const li = LAMPS.reduce((b, x, i) => Math.abs(x - sx) < Math.abs(LAMPS[b] - sx) ? i : b, 0); lamp[li] = Math.max(lamp[li], 1 - Math.abs(d + .05) / .35); }
        if (t >= dep && t < L + 1.05) flights.push([p, ci, dep, L, sx]);
      });
    });
    // kitchen fire + lamps
    fire.forEach((f, i) => {
      const x = STX[i], base = i === 0 ? .35 + Math.sin(now / 130) * .08 : 0, k = Math.max(base, f * (.85 + Math.sin(now / 45 + i) * .15));
      if (k <= .02) return;
      const g = c.createRadialGradient(x, 29, 0, x, 29, 34); g.addColorStop(0, alpha(pal.saffron, .75 * k)); g.addColorStop(1, alpha(pal.saffron, 0));
      c.fillStyle = g; c.fillRect(x - 46, 0, 92, 62);
    });
    lamp.forEach((k, i) => {
      if (k <= .02) return; const x = LAMPS[i];
      const g = c.createRadialGradient(x, 70, 0, x, 70, 22); g.addColorStop(0, alpha(pal.gold, .8 * k)); g.addColorStop(1, alpha(pal.gold, 0));
      c.fillStyle = g; c.fillRect(x - 22, 50, 44, 40); c.beginPath(); c.arc(x, 70, 3, 0, 7); c.fillStyle = pal.gold; c.globalAlpha = k; c.fill(); c.globalAlpha = 1;
    });
    // tickets on the rail
    const nT = Math.min(st.pass, 15);
    for (let k = 0; k < nT; k++) { const x = 24 + (k % 5) * 22, y = 14 + Math.floor(k / 5) * 14; rr(c, x, y, 16, 11, 2); c.fillStyle = pal.dark ? '#E9E4D6' : '#FFFFFF'; c.globalAlpha = .9; c.fill(); c.globalAlpha = 1; c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(x + 3, y + 3, 10, 1.2); c.fillRect(x + 3, y + 6, 6, 1.2); }

    // reservations later tonight
    S.res.forEach(rv => {
      const busy = S.byTable[rv.ti].some(p => t >= p.ta && t < p.leave + .5);
      if (busy) return;
      const [x, y] = center(rv.T), a = clamp((t - .3) / .4);
      c.globalAlpha = a; c.setLineDash([3, 3]); c.strokeStyle = pal.peri; c.lineWidth = 1.4; topPath(c, rv.T); c.stroke(); c.setLineDash([]);
      const tx = rv.T[3] === 'bar' ? 652 : x, ty = rv.T[3] === 'b6' ? y - 42 : rv.T[3] === 'bar' ? y - 28 : y - 35;
      c.font = `700 8px ${pal.font}`; const lbl = 'R ' + clock(rv.at), tw = c.measureText(lbl).width + 10;
      rr(c, tx - tw / 2, ty - 7, tw, 13, 6.5); c.fillStyle = alpha(pal.peri, pal.dark ? .22 : .18); c.fill(); c.fillStyle = pal.peri; c.fillText(lbl, tx, ty + 3); c.globalAlpha = 1;
    });

    // parties
    S.P.forEach(p => {
      if (t < p.ta || t >= p.out + .05) return;
      const T = p.T, seats = chairs(T), ord = ORDER[T[3]], [cx, cy] = center(T);
      if (t < p.seat) {                                           // walking in
        st.walking++;
        const u = clamp((t - p.ta) / p.walk), s = easeIO(u) * p.path.len;
        // light trail behind the host
        for (let k = 0; k < 7; k++) { const a0 = along(p.path, s - k * 9), a1 = along(p.path, s - (k + 1) * 9); c.strokeStyle = alpha(p.col, .45 * (1 - k / 7)); c.lineWidth = 3.4 - k * .35; c.lineCap = 'round'; c.beginPath(); c.moveTo(a0[0], a0[1]); c.lineTo(a1[0], a1[1]); c.stroke(); }
        for (let g = p.size - 1; g >= 0; g--) {
          let [x, y] = along(p.path, s - g * 10);
          const e = clamp((u - .8) / .2); if (e > 0) { const ch = seats[ord[g]]; x = lerp(x, ch[0], easeOut(e)); y = lerp(y, ch[1], easeOut(e)); }
          if (g === 0) { c.shadowColor = p.col; c.shadowBlur = 12; }
          guest(c, x, y, p.col, 1, clamp(u * 6));
          c.shadowBlur = 0;
        }
        return;
      }
      if (t < p.leave) {                                          // seated
        st.tables++; st.parties++; st.guests += p.size;
        let k = 0; p.land.forEach(L => { if (t >= L) k++; });
        st.open += p.amt * k * .3;
        const pop = clamp((t - p.seat) / .45), flash = 1 - clamp((t - p.seat) / .5);
        topPath(c, T); c.fillStyle = pal.table; c.fill();
        c.fillStyle = alpha(p.col, .2 + .25 * flash); c.fill(); c.strokeStyle = alpha(p.col, .95); c.lineWidth = 1.6; c.stroke();
        if (flash > 0) { c.strokeStyle = alpha(p.col, .6 * flash); c.lineWidth = 2; c.beginPath(); c.arc(cx, cy, 16 + 16 * (1 - flash), 0, 7); c.stroke(); }
        for (let g = 0; g < p.size; g++) { const ch = seats[ord[g]], s = RM ? 1 : back(clamp((t - p.seat - g * .05) / .35)); guest(c, ch[0], ch[1], p.col, Math.max(.01, s), 1); }
        // course pips: starters, mains, dessert, bill
        const paid = t >= p.bill;
        for (let j = 0; j < 4; j++) {
          const on = j < 3 ? t >= p.land[j] : paid, [px, py] = T[3] === 'bar' ? [cx, cy - 13.5 + j * 9] : [cx - 10.5 + j * 7, cy + (T[3] === 'r2' ? 0 : 1)];
          c.beginPath(); c.arc(px, py, on ? 2.6 : 1.8, 0, 7); c.fillStyle = on ? pal.course[j] : (pal.dark ? 'rgba(255,255,255,.22)' : 'rgba(0,0,0,.2)'); c.fill();
        }
        return;
      }
      // leaving
      const u = clamp((t - p.leave) / (p.out - p.leave)), s = (1 - easeIO(u)) * p.path.len;
      for (let g = 0; g < p.size; g++) {
        let [x, y] = along(p.path, s + g * 10);
        const e = clamp(1 - u / .2); if (e > 0) { const ch = seats[ord[g]]; x = lerp(x, ch[0], easeOut(e)); y = lerp(y, ch[1], easeOut(e)); }
        guest(c, x, y, p.col, .9, .55 * (1 - clamp((u - .75) / .25)));
      }
      const cl = clamp((t - p.leave) / .55);                      // table being cleared
      if (cl < 1) { c.setLineDash([3, 3]); c.strokeStyle = alpha(pal.label, 1 - cl); c.lineWidth = 1.4; topPath(c, T); c.stroke(); c.setLineDash([]); }
    });
    S.P.forEach(p => { if (t >= p.bill) { st.paid += p.amt; st.paidCovers = (st.paidCovers || 0) + p.size; } if (t >= p.seat) st.covers += p.size; });

    // plates flying out of the pass
    flights.forEach(([p, ci, dep, L, sx]) => {
      const [tx, ty] = center(p.T), col = pal.course[ci], n = p.size >= 4 ? 2 : 1;
      if (t < L) {
        for (let m = 0; m < n; m++) {
          const u = clamp((t - dep - m * .06) / (L - dep - m * .06)); if (u <= 0) continue;
          const e = easeIO(u), p0 = [sx + m * 6, 70], p1 = [tx + (m ? 7 : 0), ty];
          for (let k = 0; k < 9; k++) { const a = bez(p0, p1, Math.max(0, e - k * .014)), b = bez(p0, p1, Math.max(0, e - (k + 1) * .014)); c.strokeStyle = alpha(col, .75 * (1 - k / 9)); c.lineWidth = 5 - k * .5; c.lineCap = 'round'; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); }
          const h = bez(p0, p1, e);
          c.shadowColor = col; c.shadowBlur = 14; c.beginPath(); c.arc(h[0], h[1], 4.6, 0, 7); c.fillStyle = '#fff'; c.fill(); c.shadowBlur = 0;
          c.beginPath(); c.arc(h[0], h[1], 7.5, 0, 7); c.strokeStyle = alpha(col, .7); c.lineWidth = 1.6; c.stroke();
        }
      } else {
        const d = t - L, ring = clamp(d / .45);
        if (ring < 1) { c.strokeStyle = alpha(col, .85 * (1 - ring)); c.lineWidth = 2.2 * (1 - ring) + .4; c.beginPath(); c.arc(tx, ty, 6 + 16 * easeOut(ring), 0, 7); c.stroke(); }
        if (ci < 2) {                                             // steam
          const a = clamp(d / .15) * (1 - clamp((d - .55) / .5));
          for (let k = -1; k <= 1; k++) {
            c.beginPath();
            for (let j = 0; j <= 8; j++) { const yy = ty - 10 - j * 2.4 - d * 14, xx = tx + k * 6 + Math.sin(j * .8 + now / 160 + k) * 2.2; j ? c.lineTo(xx, yy) : c.moveTo(xx, yy); }
            c.strokeStyle = pal.dark ? `rgba(255,255,255,${.38 * a})` : `rgba(90,96,120,${.35 * a})`; c.lineWidth = 1.4; c.stroke();
          }
        }
      }
    });

    // bills: the amount floats up with a coin burst
    S.P.forEach(p => {
      const d = t - p.bill; if (d < 0 || d > 1.15) return;
      const [x, y] = center(p.T), a = clamp(d / .12) * (1 - clamp((d - .8) / .35));
      const ring = clamp(d / .5);
      if (ring < 1) { c.strokeStyle = alpha(pal.gold, .9 * (1 - ring)); c.lineWidth = 2.4; c.beginPath(); c.arc(x, y, 10 + 26 * easeOut(ring), 0, 7); c.stroke(); }
      for (let k = 0; k < 7; k++) {
        const ang = k / 7 * Math.PI * 2 + p.i, sp = 30 + (k % 3) * 9, px = x + Math.cos(ang) * sp * d, py = y + Math.sin(ang) * sp * d + 40 * d * d;
        c.globalAlpha = 1 - clamp(d / .7); c.fillStyle = pal.gold; c.beginPath(); c.arc(px, py, 1.9, 0, 7); c.fill();
      }
      c.globalAlpha = a; c.font = `800 11px ${pal.font}`; c.textAlign = 'center';
      const ty = y - 22 - 22 * easeOut(clamp(d / 1.1)), lbl = rs(p.amt), tw = c.measureText(lbl).width + 12;
      rr(c, x - tw / 2, ty - 10, tw, 15, 7.5); c.fillStyle = pal.dark ? 'rgba(11,13,18,.82)' : 'rgba(255,255,255,.92)'; c.fill();
      c.fillStyle = pal.gold; c.fillText(lbl, x, ty + 1.5); c.globalAlpha = 1;
    });

    // "find" pulse from the table / bookings list
    if (find) {
      const d = (now - find.at) / 1000;
      if (d < 2.4) { const [x, y] = center(TABLES[find.ti]); for (let k = 0; k < 3; k++) { const u = (d - k * .3) % 1; if (d - k * .3 < 0) continue; c.strokeStyle = alpha(pal.accent, .9 * (1 - u)); c.lineWidth = 2.5; c.beginPath(); c.arc(x, y, 14 + 34 * u, 0, 7); c.stroke(); } }
    }
    // light sweep once the replay reaches "now"
    if (t >= SWEEP0 && t < SWEEP1) {
      const u = easeIO((t - SWEEP0) / (SWEEP1 - SWEEP0)), x = lerp(-120, W + 120, u);
      const g = c.createLinearGradient(x - 90, 0, x + 90, 0);
      g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.5, pal.dark ? 'rgba(255,214,140,.16)' : 'rgba(255,190,90,.2)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g; c.fillRect(12, 90, W - 24, 312);
    }
    return st;
  }

  /* ---------- mount ---------- */
  function mount(root, opt) {
    opt = Object.assign({ start: 0, duration: 9000, autoplay: true }, opt || {});
    const data = opt.data || DATA, id = 'sf' + (++uid);
    const q = s => root.querySelector(s), qa = s => Array.from(root.querySelectorAll(s));
    const canvas = q('.sf-canvas'), ctx = canvas.getContext('2d'), wrap = q('.sf-scene'), tip = q('.sf-scene .sf-tip'), stamp = q('.sf-stamp');
    const stat = document.createElement('canvas'), sctx = stat.getContext('2d');
    let idx = Math.max(0, Math.min(data.length - 1, opt.start | 0)), S, pal, t0 = -1e9, raf = 0, last = {}, alive = true, cssW = 0, stamped = false, statKey = '', find = null;

    // outlet switch
    const seg = q('.sf-seg'), thumb = q('.sf-seg-thumb');
    data.forEach((v, i) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.idx = i; b.textContent = v.key; b.addEventListener('click', () => api.setOutlet(i)); seg.appendChild(b); });
    const placeThumb = () => { const b = seg.querySelector('[aria-pressed="true"]'); if (b) { thumb.style.width = b.offsetWidth + 'px'; thumb.style.transform = 'translateX(' + b.offsetLeft + 'px)'; } };

    // theme
    const themeBtn = q('[data-sf="theme"]');
    const SUN = '<svg class="sf-ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"/></svg>';
    const MOON = '<svg class="sf-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5Z"/></svg>';
    const setTheme = th => { root.dataset.theme = th; themeBtn.innerHTML = th === 'dark' ? SUN : MOON; themeBtn.setAttribute('aria-label', th === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'); pal = palette(root); statKey = ''; };
    themeBtn.addEventListener('click', () => setTheme(root.dataset.theme === 'dark' ? 'light' : 'dark'));
    setTheme(root.dataset.theme === 'light' ? 'light' : 'dark');

    // drawer (phones)
    const menu = q('[data-sf="menu"]'), scrim = q('.sf-scrim');
    const drawer = open => { root.classList.toggle('is-open', open); menu.setAttribute('aria-expanded', open); };
    menu.addEventListener('click', () => drawer(!root.classList.contains('is-open')));
    scrim.addEventListener('click', () => drawer(false));
    root.addEventListener('keydown', e => { if (e.key === 'Escape') drawer(false); });
    q('[data-sf="play"]').addEventListener('click', () => api.play());

    // canvas sizing
    const size = () => {
      const w = wrap.clientWidth; if (!w || w === cssW) return; cssW = w;
      const dpr = Math.min(2, window.devicePixelRatio || 1), h = w * H / W;
      canvas.width = stat.width = Math.round(w * dpr); canvas.height = stat.height = Math.round(h * dpr); canvas.style.height = h + 'px';
      ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0); statKey = '';
    };
    const csvg = q('.sf-cchart svg'), ctip = q('.sf-cchart .sf-tip');
    let CL = null;
    const ro = window.ResizeObserver ? new ResizeObserver(() => { size(); placeThumb(); if (CL && (Math.abs(csvg.clientWidth - CL.w) > 2 || Math.abs(csvg.clientHeight - CL.h) > 2)) buildCovers(); }) : null;
    if (ro) { ro.observe(wrap); ro.observe(seg); ro.observe(csvg); } else window.addEventListener('resize', size);

    const tnow = () => (performance.now() - t0) * END / opt.duration;
    const set = (key, node, val) => { if (node && last[key] !== val) { last[key] = val; node.textContent = val; } };

    // canvas hover tooltip
    function stateAt(p, t) { return t < p.seat ? 'Being seated' : t >= p.bill ? 'Paid · ' + rs(p.amt) : t >= p.land[2] ? 'Dessert out' : t >= p.land[1] ? 'Mains out' : t >= p.land[0] ? 'Starters out' : 'Ordering'; }
    canvas.addEventListener('pointermove', e => {
      const r = canvas.getBoundingClientRect(), x = (e.clientX - r.left) * W / r.width, y = (e.clientY - r.top) * H / r.height, t = Math.min(tnow(), END);
      let html = '';
      if (y < 60) { const i = STX.findIndex(sx => Math.abs(sx - x) < 48); if (i >= 0) { const s = S.v.stations[i]; html = `<b>${s[0]} station</b><span>Avg ticket ${s[1].toFixed(1)} min · target ${s[2]} min</span>`; } }
      else {
        let best = -1, bd = 1e9; TABLES.forEach((T, i) => { const [cx, cy] = T[3] === 'bar' ? [672, T[2]] : center(T), d = Math.hypot(cx - x, cy - y); if (d < bd) { bd = d; best = i; } });
        if (best >= 0 && bd < 40) {
          const T = TABLES[best], now = S.byTable[best].find(p => t >= p.ta && t < p.leave), rv = S.res.find(r => r.ti === best);
          const head = `<b>${T[0]} · ${KIND[T[3]].label}</b>`;
          if (now) html = head + `<span>${now.name} · ${now.size} guest${now.size > 1 ? 's' : ''} · ${stateAt(now, t)} · ${now.server}</span>`;
          else if (rv) html = head + `<span>Free · booked ${clock(rv.at)} for ${rv.name} (${rv.size})</span>`;
          else html = head + `<span>Free · ready to seat</span>`;
        } else if (Math.abs(x - 380) < 40 && y > 370) html = `<b>Host stand</b><span>Waitlist ${S.v.wait[0]} parties · about ${S.v.wait[1]} min</span>`;
      }
      if (!html) { tip.classList.remove('is-on'); return; }
      tip.innerHTML = html; tip.classList.add('is-on');
      const wr = wrap.getBoundingClientRect(), px = e.clientX - wr.left, py = e.clientY - wr.top;
      tip.style.transform = `translate(${Math.max(4, Math.min(px + 12, wrap.clientWidth - tip.offsetWidth - 4))}px, ${Math.max(4, py - tip.offsetHeight - 10)}px)`;
    });
    canvas.addEventListener('pointerleave', () => tip.classList.remove('is-on'));

    /* ----- static-per-outlet DOM ----- */
    const kpis = qa('[data-kpi]');
    function build() {
      const v = S.v, P = S.P;
      S.covers = P.reduce((a, p) => a + p.size, 0);
      S.sales = S.curve[S.curve.length - 1];
      S.turns = P.length / TABLES.length;
      q('[data-sf="title"]').textContent = v.name + ' · dinner service';
      q('[data-sf="sub"]').textContent = 'Neem Tree Kitchen · ' + v.place + ' · 19 tables · 62 seats';
      canvas.setAttribute('aria-label', `Floor plan of the ${v.name} outlet replaying tonight's dinner from 18:00 to 21:45: ${P.length} parties, ${S.covers} guests seated and ${P.length * 3} plates served from the kitchen pass`);
      qa('.sf-seg button').forEach((b, i) => b.setAttribute('aria-pressed', i === idx));
      placeThumb();
      S.sparks.forEach((s, j) => {
        const pts = s.map((y, i) => [i * 92 / 11, 27 - y * 22]);
        const d = 'M' + pts.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L');
        q(`[data-spark="${j}"]`).setAttribute('d', d); q(`[data-sparka="${j}"]`).setAttribute('d', d + 'L92 30L0 30Z');
        const dl = v.deltas[j], good = (dl > 0) === (j !== 2), dn = q(`[data-delta="${j}"]`);
        dn.textContent = (dl > 0 ? '+' : '') + dl.toFixed(1) + '%'; dn.className = 'sf-delta ' + (good ? 'up' : 'down');
      });
      q('[data-sf="next"]').innerHTML = `<b>${v.next[0]} · ${v.next[1]} guests</b><span>${v.next[2]} · ${v.next[3]}</span>`;
      q('[data-sf="wait"]').textContent = v.wait[0] + ' waiting · ~' + v.wait[1] + ' min';
      q('[data-sf="phasel"]').innerHTML = [['Early', '18:00'], ['Rush', '19:15'], ['Late', '21:00']].map((n, i) => `<span data-ph="${i}"><b>${n[0]}</b> ${n[1]}</span>`).join('');
      q('[data-sf="alerts"]').innerHTML = v.alerts.map(a => `<li class="is-${a[0]}">${ICON[a[0]]}<div><b>${a[1]}</b><span>${a[2]}</span></div></li>`).join('');
      buildCovers(); buildStations(); buildDonut(); buildTable();
    }
    const ICON = {
      bad: '<svg class="sf-ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="13" r="7.5"/><path d="M12 9.5V13l2.2 1.6M9.5 3h5"/></svg>',
      warn: '<svg class="sf-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4 21 19.5H3Z"/><path d="M12 10v4M12 17h.01"/></svg>',
      ok: '<svg class="sf-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5 10 17l9-10"/></svg>'
    };

    // covers & sales chart (draws in sync with the replay)
    function buildCovers() {
      const w = Math.max(280, Math.round(csvg.clientWidth || 640)), h = Math.max(220, Math.round(csvg.clientHeight || 236)), narrow = w < 520;
      const L = narrow ? 26 : 34, R = narrow ? 42 : 52, T = 14, B = 28, iw = w - L - R, ih = h - T - B;
      csvg.setAttribute('viewBox', `0 0 ${w} ${h}`); csvg.innerHTML = '';
      const slots = S.slots, mC = niceMax(Math.max(...slots, 4)), mS = niceMax(Math.max(S.curve[60], S.lwc[60]));
      const X = k => L + k * iw, YC = c => T + ih - c / mC * ih, YS = s => T + ih - s / mS * ih;
      for (let g = 0; g <= 4; g++) {
        const y = T + ih * g / 4;
        el('line', { x1: L, x2: L + iw, y1: y, y2: y, class: 'sf-grid' }, csvg);
        el('text', { x: L - 6, y: y + 4, 'text-anchor': 'end', class: 'sf-axis' }, csvg).textContent = Math.round(mC * (1 - g / 4));
        el('text', { x: L + iw + 6, y: y + 4, class: 'sf-axis' }, csvg).textContent = '₹' + Math.round(mS * (1 - g / 4) / 1000) + 'k';
      }
      ['18:00', '19:00', '20:00', '21:00', '21:45'].forEach((s, i) => { if (narrow && i === 4) return; const k = [0, 4, 8, 12, 15][i] / 15; el('text', { x: X(k), y: h - 8, 'text-anchor': i === 0 ? 'start' : i === 4 ? 'end' : 'middle', class: 'sf-axis' }, csvg).textContent = s; });
      const bw = iw / 15, bars = slots.map((c, i) => { const bh = Math.max(1.5, c / mC * ih); const r = el('rect', { x: (X(i / 15) + bw * .19).toFixed(1), y: (T + ih - bh).toFixed(1), width: (bw * .62).toFixed(1), height: bh.toFixed(1), rx: Math.min(4, bw * .18), class: 'sf-cbar' }, csvg); return r; });
      const lw = 'M' + S.lwc.map((s, k) => X(k / 60).toFixed(1) + ' ' + YS(s).toFixed(1)).join('L');
      el('path', { d: lw, class: 'sf-lw' }, csvg);
      const clipId = id + '-clip', cp = el('clipPath', { id: clipId }, el('defs', {}, csvg)), clip = el('rect', { x: 0, y: 0, width: 0, height: h }, cp);
      const d = 'M' + S.curve.map((s, k) => X(k / 60).toFixed(1) + ' ' + YS(s).toFixed(1)).join('L');
      const gid = id + '-g', gr = el('linearGradient', { id: gid, x1: 0, y1: 0, x2: 0, y2: 1 }, csvg.querySelector('defs'));
      el('stop', { offset: 0, 'stop-color': 'var(--saffron-saffron)', 'stop-opacity': .26 }, gr); el('stop', { offset: 1, 'stop-color': 'var(--saffron-saffron)', 'stop-opacity': 0 }, gr);
      el('path', { d: d + `L${X(1)} ${T + ih}L${X(0)} ${T + ih}Z`, fill: `url(#${gid})`, 'clip-path': `url(#${clipId})` }, csvg);
      el('path', { d, class: 'sf-sline', 'clip-path': `url(#${clipId})` }, csvg);
      const now = el('line', { x1: L, x2: L, y1: T, y2: T + ih, class: 'sf-nowline' }, csvg);
      const head = el('circle', { r: 4.5, class: 'sf-head', cx: L, cy: T + ih }, csvg);
      const cross = el('line', { y1: T, y2: T + ih, class: 'sf-cross' }, csvg), dot = el('circle', { r: 4, class: 'sf-dot' }, csvg);
      CL = { w, h, X, YS, YC, clip, head, now, bars, cross, dot, L, iw, T, ih };
      const peak = slots.indexOf(Math.max(...slots));
      q('[data-sf="peak"]').textContent = clock(OPEN + peak * 15 + 15) + ' · ' + slots[peak] + ' guests';
      const vs = (S.curve[60] / S.lwc[60] - 1) * 100;
      q('[data-sf="vslw"]').textContent = (vs >= 0 ? '+' : '') + vs.toFixed(1) + '%';
      last.bars = -1;
    }
    q('.sf-cchart').addEventListener('pointermove', e => {
      if (!CL) return;
      const r = csvg.getBoundingClientRect(), x = (e.clientX - r.left) * CL.w / r.width, k = clamp((x - CL.L) / CL.iw), i = Math.min(14, Math.floor(k * 15));
      const tt = (i + 1) / 15 * SERVICE, s = salesAt(S.P, tt), xx = CL.X((i + .5) / 15);
      CL.cross.setAttribute('x1', xx); CL.cross.setAttribute('x2', xx); CL.dot.setAttribute('cx', CL.X((i + 1) / 15)); CL.dot.setAttribute('cy', CL.YS(s));
      q('.sf-cchart').classList.add('is-hover');
      ctip.innerHTML = `<b>${clock(OPEN + i * 15)}–${clock(OPEN + i * 15 + 15)}</b><span>${S.slots[i]} guests in the house · ${rs(s)} sales by ${clock(OPEN + i * 15 + 15)}</span>`;
      ctip.classList.add('is-on');
      const wr = q('.sf-cchart').getBoundingClientRect(), px = e.clientX - wr.left;
      ctip.style.transform = `translate(${Math.max(0, Math.min(px + 12, wr.width - ctip.offsetWidth))}px, 0px)`;
    });
    q('.sf-cchart').addEventListener('pointerleave', () => { q('.sf-cchart').classList.remove('is-hover'); ctip.classList.remove('is-on'); });

    function buildStations() {
      const v = S.v, mx = Math.max(...v.stations.map(s => Math.max(s[1], s[2]))) * 1.15;
      q('[data-sf="stations"]').innerHTML = v.stations.map((s, i) => {
        const over = s[1] > s[2];
        return `<li class="${over ? 'is-over' : ''}"><span>${s[0]}</span><b class="sf-num">${s[1].toFixed(1)}<small> min</small></b><div class="sf-sbar"><i style="--w:${(s[1] / mx).toFixed(3)};--d:${i * 70}ms"></i><em style="left:${(s[2] / mx * 100).toFixed(1)}%" title="Target ${s[2]} min"></em></div></li>`;
      }).join('');
      const ul = q('[data-sf="stations"]'); ul.classList.remove('is-in'); requestAnimationFrame(() => requestAnimationFrame(() => ul.classList.add('is-in')));
      q('[data-sf="dishes"]').innerHTML = v.dishes.map((d, i) => `<li><span>${d[0]}</span><b class="sf-num" data-dish="${i}">0</b></li>`).join('');
    }
    function buildDonut() {
      const svg = q('.sf-donut svg'), Cc = 2 * Math.PI * 64;
      svg.querySelectorAll('.sf-arc').forEach(n => n.remove());
      let acc = 0;
      S.v.mix.forEach((m, i) => {
        const len = Cc * m[1] / 100, c = el('circle', { cx: 80, cy: 80, r: 64, fill: 'none', 'stroke-width': 15, class: 'sf-arc', stroke: `var(--saffron-${m[2]})`, transform: 'rotate(-90 80 80)' }, svg);
        c.style.strokeDasharray = `0 ${Cc}`; c.style.strokeDashoffset = -acc; c.style.transitionDelay = i * 90 + 'ms';
        requestAnimationFrame(() => requestAnimationFrame(() => { c.style.strokeDasharray = `${Math.max(0, len - 3)} ${Cc}`; }));
        acc += len;
      });
      q('[data-sf="mix"]').innerHTML = S.v.mix.map(m => `<li><i style="background:var(--saffron-${m[2]})"></i><span>${m[0]}</span><b class="sf-num">${m[1]}%</b></li>`).join('');
    }
    let rowNodes = [];
    function buildTable() {
      const rows = S.P.slice(-8).reverse();
      const res = S.res.slice(0, 2).map(rv => `<tr><td><span class="sf-vname">${rv.name}</span><small>Booking · Phone</small></td><td>${rv.size}</td><td>${clock(rv.at)}<small>expected</small></td><td><button type="button" class="sf-vlink" data-find="${rv.ti}">${rv.T[0]}</button><small>${KIND[rv.T[3]].label}</small></td><td><span class="sf-pips"><i></i><i></i><i></i><i></i></span><small>Not arrived</small></td><td>—<small>&nbsp;</small></td><td>${SERVERS[(rv.ti + S.v.seed) % SERVERS.length]}</td><td><span class="sf-chip is-peri">Booked</span></td></tr>`).join('');
      q('.sf-table tbody').innerHTML = res + rows.map(p => `<tr data-p="${p.i}"><td><button type="button" class="sf-vlink" data-find="${p.ti}">${p.name}</button><small>${p.src}</small></td><td>${p.size}</td><td>${clock(tmin(p.ta))}<small data-when>arrived</small></td><td><button type="button" class="sf-vlink is-plain" data-find="${p.ti}">${p.T[0]}</button><small>${KIND[p.T[3]].label}</small></td><td><span class="sf-pips" data-pips><i></i><i></i><i></i><i></i></span><small data-course>—</small></td><td class="sf-num" data-check>—<small>&nbsp;</small></td><td>${p.server}</td><td><span class="sf-chip" data-status>—</span></td></tr>`).join('');
      rowNodes = rows.map(p => { const tr = q(`tr[data-p="${p.i}"]`); return { p, tr, pips: Array.from(tr.querySelectorAll('[data-pips] i')), course: tr.querySelector('[data-course]'), check: tr.querySelector('[data-check]'), status: tr.querySelector('[data-status]'), when: tr.querySelector('[data-when]'), key: '' }; });
    }
    root.addEventListener('click', e => {
      const b = e.target.closest('[data-find]'); if (!b) return;
      api.find(TABLES[+b.dataset.find][0]);
      const card = q('.sf-floorcard'); if (card.scrollIntoView) card.scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'center' });
    });
    function updateRows(t) {
      rowNodes.forEach(n => {
        const p = n.p, k = p.land.filter(L => t >= L).length, paid = t >= p.bill;
        const status = t < p.ta ? ['muted', 'Expected'] : t < p.seat ? ['cyan', 'Seating'] : paid ? (t >= p.leave ? ['muted', 'Left'] : ['ok', 'Paid']) : k === 0 ? ['peri', 'Ordering'] : ['saffron', COURSES[k] + ' out'];
        const key = status[1] + k + paid; if (key === n.key) return; n.key = key;
        n.pips.forEach((pi, j) => pi.className = (j < 3 ? j < k : paid) ? 'is-' + ['cyan', 'saffron', 'pink', 'gold'][j] : '');
        n.when.textContent = t < p.ta ? 'expected' : 'arrived';
        n.course.textContent = t < p.ta ? 'Not arrived' : t < p.seat ? 'Being seated' : paid ? 'Bill settled' : k ? COURSES[k] + ' served' : 'Taking order';
        n.check.innerHTML = t < p.land[0] ? '—<small>&nbsp;</small>' : rs(paid ? p.amt : p.amt * k * .3) + `<small>${paid ? 'paid' : 'open'}</small>`;
        n.status.className = 'sf-chip is-' + status[0]; n.status.textContent = status[1];
      });
    }

    /* ----- per frame: canvas, readouts, chart ----- */
    const rd = n => q(`[data-rd="${n}"]`), phaseI = qa('[data-sf="phase"] i'), live = q('[data-sf="live"]');
    function frame(now) {
      if (!alive) return;
      raf = requestAnimationFrame(frame);
      size(); if (!cssW) return;
      const key = root.dataset.theme + cssW;
      if (key !== statKey) { statKey = key; sctx.setTransform(stat.width / W, 0, 0, stat.height / H, 0, 0); drawStatic(sctx, pal); }
      const t = Math.min(tnow(), END + 4), v = S.v;
      const st = drawScene(ctx, S, t, now, pal, stat, find);
      const pe = easeOut(clamp(t / SERVICE)), sales = salesAt(S.P, t), m = tmin(t);
      set('clock', rd('clock'), clock(m));
      set('tables', rd('tables'), st.tables + ' / ' + TABLES.length);
      set('guests', rd('guests'), String(st.guests));
      set('plates', rd('plates'), String(st.plates));
      set('pass', rd('pass'), String(st.pass));
      set('open', rd('open'), rs(st.open));
      set('avg', rd('avg'), st.paidCovers ? rs(st.paid / st.paidCovers) : '—');
      const vals = [String(st.covers), rs(sales), (v.ticket * (.9 + .1 * pe)).toFixed(1) + ' min', (S.P.filter(p => p.seat <= t).length / TABLES.length).toFixed(2) + '×'];
      kpis.forEach((n, i) => set('k' + i, n, vals[i]));
      set('mirror', q('[data-kpi-mirror]'), rs(sales));
      set('pill', q('[data-sf="pill"]'), String(S.res.length));
      set('rail', q('[data-sf="rail"]'), st.pass + ' on the rail');
      const df = sales / Math.max(1, S.sales);
      v.dishes.forEach((d, i) => set('d' + i, q(`[data-dish="${i}"]`), String(Math.round(d[1] * df))));
      const ph = [clamp(t / (SERVICE * 75 / 225)), clamp((t - SERVICE * 75 / 225) / (SERVICE * 105 / 225)), clamp((t - SERVICE * 180 / 225) / (SERVICE * 45 / 225))];
      phaseI.forEach((n, i) => { n.style.transform = `scaleX(${ph[i].toFixed(4)})`; });
      const cur = m < OPEN + 75 ? 0 : m < OPEN + 180 ? 1 : 2;
      if (last.ph !== cur) { last.ph = cur; qa('[data-ph]').forEach((n, i) => n.classList.toggle('is-now', i === cur)); }
      if (CL) {
        const k = clamp(t / SERVICE), x = CL.X(k);
        CL.clip.setAttribute('width', (x + (k >= 1 ? 6 : 0)).toFixed(1));
        CL.head.setAttribute('cx', x.toFixed(1)); CL.head.setAttribute('cy', CL.YS(sales).toFixed(1)); CL.head.style.opacity = t < SERVICE + .4 ? 1 : 0;
        CL.now.setAttribute('x1', x.toFixed(1)); CL.now.setAttribute('x2', x.toFixed(1));
        const nb = Math.min(15, Math.floor((m - OPEN) / 15 + 1e-6) + (k >= 1 ? 0 : 1));
        const bk = nb + (k >= 1 ? 'e' : ''); if (last.bars !== bk) { last.bars = bk; CL.bars.forEach((b, i) => { b.classList.toggle('is-on', i < nb); b.classList.toggle('is-now', i === nb - 1 && k < 1); }); }
      }
      updateRows(t);
      if (t >= STAMP && !stamped) { stamped = true; stamp.textContent = 'Live · ' + st.tables + ' tables seated'; stamp.classList.remove('is-off'); stamp.classList.add('is-on'); }
      if (stamped && t >= STAMP + 3.4 && !stamp.classList.contains('is-off')) stamp.classList.add('is-off');
      if (t < END) { set('live', live, 'Replaying · ' + clock(m) + ' · ' + st.covers + ' covers'); live.classList.add('is-busy'); }
      else { set('live', live, 'Live · ' + clock(OPEN + SPAN)); live.classList.remove('is-busy'); }
    }

    const api = {
      setOutlet(i, o) {
        idx = ((i % data.length) + data.length) % data.length;
        const v = data[idx]; S = Object.assign({ v }, simulate(v)); last = {}; find = null; build();
        if (!o || o.replay !== false) api.play(); else { t0 = -1e9; stamped = false; stamp.classList.remove('is-on', 'is-off'); }
        if (opt.onReplay) opt.onReplay({ index: idx, outlet: v.name, parties: S.P.length, covers: S.covers });
        return api;
      },
      next() { return api.setOutlet(idx + 1); },
      play() { t0 = RM ? -1e9 : performance.now(); stamped = false; stamp.classList.remove('is-on', 'is-off'); return api; },
      find(tableId) { const ti = TABLES.findIndex(T => T[0] === tableId); if (ti >= 0) find = { ti, at: performance.now() }; return api; },
      theme(th) { setTheme(th); return api; },
      get index() { return idx; },
      destroy() { alive = false; cancelAnimationFrame(raf); if (ro) ro.disconnect(); }
    };
    S = Object.assign({ v: data[idx] }, simulate(data[idx])); build();
    if (opt.autoplay) api.play();
    raf = requestAnimationFrame(frame);
    return api;
  }

  window.Saffron = { mount, data: DATA, tables: TABLES, simulate };
  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('[data-saffron]:not([data-saffron-manual])').forEach(n => mount(n));
  });
})();
