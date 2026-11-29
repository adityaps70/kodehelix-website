/* Summit — online course analytics dashboard · Kodehelix UI · kodehelix.in
   Plain JavaScript, no dependencies. Summit.mount(el, options) → controller. See README.md */
(function (global) {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';
  var reduced = function () { return !!(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches); };
  var now = function () { return global.performance ? performance.now() : Date.now(); };
  var uid = 0;

  // ---------- helpers ----------
  function rng(seed) {
    return function () {
      seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function c01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function r1(v) { return Math.round(v * 10) / 10; }
  var ease = {
    out: function (t) { return 1 - Math.pow(1 - t, 3); },
    inOut: function (t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; },
    back: function (t) { var a = 1.55, b = a + 1; return 1 + b * Math.pow(t - 1, 3) + a * Math.pow(t - 1, 2); },
    hike: function (t) { return 1 - Math.pow(1 - t, 2.4); }
  };
  function sum(a) { return a.reduce(function (x, y) { return x + y; }, 0); }
  function fmt(n) { return Math.round(n).toLocaleString('en-US'); }
  function short(n) { return n >= 10000 ? r1(n / 1000).toString().replace(/\.0$/, '') + 'k' : n >= 1000 ? (n / 1000).toFixed(1).replace(/\.0$/, '') + 'k' : String(Math.round(n)); }
  function money(n) { return '$' + (n >= 1000 ? (n / 1000).toFixed(1) + 'k' : Math.round(n)); }
  function el(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }

  // ---------- demo data (Fernhill Academy, fictional) ----------
  var DATA = [
    { name: 'UX Foundations', short: 'UX Design', cohort: 'Autumn cohort · opened Sep 8', enrolled: 1284, seat: 40,
      modules: ['User research', 'Personas & jobs', 'User flows', 'Wireframes', 'Prototyping', 'Usability tests'],
      survival: [.95, .86, .74, .61, .47, .3], stall: .32, seed: 11, avgDays: 24,
      active: 862, deltas: [12.4, 4.1, 2.6, 18.2], quiz: 81,
      weeks: [410, 620, 742, 801, 836, 858, 842, 861, 870, 866, 872, 862],
      prev: [380, 560, 640, 690, 705, 712, 700, 694, 688, 676, 670, 661],
      scores: [6, 9, 14, 31, 58, 96, 182, 264, 231, 118],
      time: [['Video', .42], ['Projects', .27], ['Quizzes', .17], ['Reading', .14]], hours: 9412,
      devices: [['Desktop', .58], ['Mobile', .33], ['Tablet', .09]],
      ends: ['12 days', .86, 'Week 12 of 14 · final crit Dec 11'],
      learners: [['Anika Rao', 'Pune, IN', 6, '2h ago', 94], ['Tomás Ferreira', 'Lisbon, PT', 4.6, 'Today', 86], ['Grace Okafor', 'Lagos, NG', 6, 'Yesterday', 91],
        ['Liam Chen', 'Toronto, CA', 2.4, '19 days ago', 72, 1], ['Sofia Marín', 'Madrid, ES', 5.3, '3h ago', 88], ['Kenji Watanabe', 'Osaka, JP', 3.7, 'Today', 79],
        ['Maya Haddad', 'Beirut, LB', 1.6, '23 days ago', 64, 1], ['Noah Becker', 'Berlin, DE', 4.1, 'Yesterday', 83]],
      queue: [['Wireframe critique', 'Module 4 · due Tue', 38, .42], ['Prototype walkthrough', 'Module 5 · due Thu', 21, .18], ['Persona canvas', 'Module 2 · 3 days late', 9, .7, 1], ['Usability report', 'Module 6 · due Dec 11', 14, .05]] },
    { name: 'Python for Data', short: 'Python', cohort: 'Autumn cohort · opened Sep 1', enrolled: 2140, seat: 36,
      modules: ['Python basics', 'Pandas', 'Cleaning data', 'Charts', 'Statistics', 'Models', 'Capstone'],
      survival: [.93, .82, .7, .58, .46, .34, .22], stall: .4, seed: 23, avgDays: 38,
      active: 1318, deltas: [9.1, 2.2, -1.4, 26.4], quiz: 77,
      weeks: [620, 980, 1150, 1236, 1270, 1302, 1288, 1311, 1296, 1324, 1309, 1318],
      prev: [540, 820, 930, 980, 1001, 1010, 990, 985, 972, 960, 948, 931],
      scores: [12, 18, 27, 46, 88, 142, 231, 276, 190, 84],
      time: [['Projects', .36], ['Video', .31], ['Quizzes', .2], ['Reading', .13]], hours: 21870,
      devices: [['Desktop', .74], ['Mobile', .17], ['Tablet', .09]],
      ends: ['26 days', .76, 'Week 12 of 16 · capstone due Dec 24'],
      learners: [['Daniel Mensah', 'Accra, GH', 7, '1h ago', 92], ['Priya Nair', 'Kochi, IN', 5.5, 'Today', 84], ['Lucas Moreau', 'Lyon, FR', 3.2, '16 days ago', 70, 1],
        ['Hana Kim', 'Seoul, KR', 6.4, '4h ago', 89], ['Omar Farouk', 'Cairo, EG', 4.7, 'Yesterday', 76], ['Ella Svensson', 'Malmö, SE', 7, 'Today', 95],
        ['Mateo Rossi', 'Turin, IT', 1.5, '28 days ago', 58, 1], ['Zara Ahmed', 'Leeds, GB', 2.8, 'Today', 74]],
      queue: [['Cleaning challenge', 'Module 3 · due Mon', 64, .55], ['Charts portfolio', 'Module 4 · due Wed', 47, .3], ['Stats problem set', 'Module 5 · 2 days late', 18, .62, 1], ['Capstone proposal', 'Module 7 · due Dec 24', 29, .08]] },
    { name: 'Product Writing', short: 'Writing', cohort: 'Autumn cohort · opened Sep 15', enrolled: 646, seat: 29,
      modules: ['Voice & tone', 'Microcopy', 'Onboarding', 'Error messages', 'Launch notes'],
      survival: [.97, .9, .8, .66, .44], stall: .26, seed: 37, avgDays: 17,
      active: 492, deltas: [15.8, 6.3, 3.2, 7.5], quiz: 84,
      weeks: [210, 340, 401, 438, 452, 470, 466, 481, 476, 489, 486, 492],
      prev: [190, 300, 342, 360, 371, 368, 362, 359, 350, 344, 340, 336],
      scores: [2, 4, 7, 15, 28, 52, 96, 141, 132, 88],
      time: [['Reading', .38], ['Projects', .29], ['Video', .2], ['Quizzes', .13]], hours: 3960,
      devices: [['Mobile', .46], ['Desktop', .44], ['Tablet', .1]],
      ends: ['5 days', .93, 'Week 12 of 13 · launch notes due Dec 4'],
      learners: [['Chloé Laurent', 'Montréal, CA', 5, '30m ago', 96], ['Arjun Mehta', 'Delhi, IN', 3.6, 'Today', 85], ['Isla Murray', 'Glasgow, GB', 5, 'Yesterday', 90],
        ['Felipe Duarte', 'Bogotá, CO', 2.3, '15 days ago', 71, 1], ['Aya Tanaka', 'Kyoto, JP', 4.4, '2h ago', 88], ['Ben Carter', 'Austin, US', 3.1, 'Today', 80],
        ['Nadia Petrova', 'Sofia, BG', 1.4, '21 days ago', 66, 1], ['Kofi Boateng', 'Kumasi, GH', 4.7, 'Today', 87]],
      queue: [['Error message rewrite', 'Module 4 · due Mon', 26, .48], ['Onboarding flow copy', 'Module 3 · 1 day late', 7, .8, 1], ['Launch notes draft', 'Module 5 · due Dec 4', 19, .12]] }
  ];

  // ---------- mountain geometry (viewBox 640 x 340) ----------
  var TRAIL = [[80, 316], [330, 302], [480, 278], [250, 252], [470, 220], [285, 190], [455, 162], [325, 130], [428, 104], [372, 82], [402, 54]];
  var MTN_L = [[-10, 330], [40, 300], [95, 272], [150, 240], [190, 214], [232, 184], [270, 156], [300, 130], [330, 104], [360, 80], [385, 60]];
  var MTN_R = [[420, 58], [440, 70], [468, 96], [500, 112], [530, 140], [565, 176], [600, 212], [640, 246], [650, 330]];
  var PEAK = [402, 46];
  var N = 56, VB = [58, 14, 500, 322];

  function spline(pts) {
    var d = 'M' + pts[0][0] + ' ' + pts[0][1], lut = [{ x: pts[0][0], y: pts[0][1], l: 0 }], L = 0, px = pts[0][0], py = pts[0][1];
    for (var i = 0; i < pts.length - 1; i++) {
      var p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
      var c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
      d += ' C' + r1(c1[0]) + ' ' + r1(c1[1]) + ' ' + r1(c2[0]) + ' ' + r1(c2[1]) + ' ' + p2[0] + ' ' + p2[1];
      for (var j = 1; j <= 40; j++) {
        var t = j / 40, m = 1 - t;
        var x = m * m * m * p1[0] + 3 * m * m * t * c1[0] + 3 * m * t * t * c2[0] + t * t * t * p2[0];
        var y = m * m * m * p1[1] + 3 * m * m * t * c1[1] + 3 * m * t * t * c2[1] + t * t * t * p2[1];
        L += Math.hypot(x - px, y - py); lut.push({ x: x, y: y, l: L }); px = x; py = y;
      }
    }
    return { d: d, lut: lut, L: L };
  }
  function at(tr, s) {
    var target = c01(s) * tr.L, lut = tr.lut, lo = 1, hi = lut.length - 1;
    while (lo < hi) { var mid = (lo + hi) >> 1; if (lut[mid].l < target) lo = mid + 1; else hi = mid; }
    var a = lut[lo - 1], b = lut[lo], k = b.l === a.l ? 0 : (target - a.l) / (b.l - a.l);
    var dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
    return { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), nx: -dy / len, ny: dx / len };
  }
  function poly(pts) { return 'M' + pts.map(function (p) { return p[0] + ' ' + p[1]; }).join(' L') + ' Z'; }

  // Spread each course over N climbers (seeded, so it is stable). The named learners are the first climbers.
  function climbers(c) {
    var M = c.modules.length, r = rng(c.seed), out = [], i;
    c.learners.forEach(function (l) { out.push({ prog: Math.min(M, l[2]), stalled: !!l[5], who: l }); });
    var rest = N - out.length, us = [];
    for (i = 0; i < rest; i++) us.push((i + .5) / rest);
    for (i = us.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), t = us[i]; us[i] = us[j]; us[j] = t; }
    us.forEach(function (u) {
      var m = c.survival.filter(function (v) { return v > u; }).length;
      var prog = m >= M ? M : m + .12 + r() * .76;
      out.push({ prog: prog, stalled: m < M && r() < c.stall });
    });
    out.forEach(function (d, k) {
      d.off = (r() - .5) * 11;
      d.key = -d.prog / M + r() * 1.1;
      var dy = 5 + r() * 15, dx = (r() - .5) * 2 * (8 + dy * .9);
      d.cx = PEAK[0] + dx; d.cy = PEAK[1] + 12 + dy; d.i = k; d.ph = r() * 6;
    });
    return out;
  }

  // ---------- mount ----------
  function mount(root, opts) {
    opts = opts || {};
    var data = opts.data || DATA, cur = -1, id = 'sm' + (++uid), dur = opts.duration || 2800;
    var $ = function (s) { return root.querySelector(s); }, $$ = function (s) { return Array.prototype.slice.call(root.querySelectorAll(s)); };
    var tr = spline(TRAIL), tasks = [], raf = 0, run = null, destroyed = false;
    var shown = { kpi: [0, 0, 0, 0], spark: [null, null, null, null], weeks: null, prev: null, wmax: 0, scores: null, hmax: 0, time: null };

    function kick() { if (!raf && !destroyed) raf = requestAnimationFrame(loop); }
    function loop() {
      raf = 0; var t = now();
      tasks = tasks.filter(function (k) {
        if (k.fn.length === 1 && k.dur === Infinity) return !k.fn(t);
        var p = k.dur <= 0 ? 1 : c01((t - k.t0) / k.dur); k.fn(p, t);
        if (p >= 1) { if (k.done) k.done(); return false; } return true;
      });
      if (tasks.length) kick();
    }
    function tween(ms, fn, done) { var k = { t0: now(), dur: ms, fn: fn, done: done }; tasks.push(k); if (ms <= 1) { fn(1); if (done) done(); tasks.pop(); return k; } kick(); return k; }
    function untask(k) { tasks = tasks.filter(function (x) { return x !== k; }); }

    // ---------- scene ----------
    var svg = $('.sm-mtn'), wrap = $('.sm-mtn-wrap'), tip = wrap.querySelector('.sm-tip');
    var sr = rng(7), stars = '', trees = '', i;
    for (i = 0; i < 46; i++) stars += '<circle cx="' + r1(sr() * 640) + '" cy="' + r1(sr() * 190) + '" r="' + r1(.4 + sr() * .9) + '" opacity="' + r1(.25 + sr() * .7) + '"/>';
    function inMtn(x, y) {
      var L = MTN_L.concat([PEAK]), R = [PEAK].concat(MTN_R), lx = -99, rx = 999, k;
      for (k = 0; k < L.length - 1; k++) if (y <= L[k][1] && y >= L[k + 1][1]) lx = lerp(L[k][0], L[k + 1][0], (L[k][1] - y) / (L[k][1] - L[k + 1][1]));
      for (k = 0; k < R.length - 1; k++) if (y >= R[k][1] && y <= R[k + 1][1]) rx = lerp(R[k][0], R[k + 1][0], (y - R[k][1]) / (R[k + 1][1] - R[k][1]));
      return x > lx + 8 && x < rx - 8;
    }
    for (i = 0; i < 70; i++) {
      var tx = sr() * 640, ty = 205 + sr() * 95;
      if (!inMtn(tx, ty)) continue;
      var near = TRAIL.some(function (p) { return Math.abs(p[1] - ty) < 9 && Math.abs(p[0] - tx) < 70; });
      if (near) continue;
      var h = 7 + sr() * 7, w = h * .62;
      trees += '<path d="M' + r1(tx) + ' ' + r1(ty - h) + ' L' + r1(tx + w / 2) + ' ' + r1(ty - h * .35) + ' L' + r1(tx + w * .28) + ' ' + r1(ty - h * .35) + ' L' + r1(tx + w * .6) + ' ' + r1(ty) + ' L' + r1(tx - w * .6) + ' ' + r1(ty) + ' L' + r1(tx - w * .28) + ' ' + r1(ty - h * .35) + ' L' + r1(tx - w / 2) + ' ' + r1(ty - h * .35) + ' Z"/>';
    }
    var mtnPts = MTN_L.concat([PEAK], MTN_R);
    svg.setAttribute('viewBox', VB.join(' '));
    svg.innerHTML =
      '<defs><linearGradient id="' + id + '-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="sky-1"/><stop offset=".62" class="sky-2"/><stop offset="1" class="sky-3"/></linearGradient>' +
      '<linearGradient id="' + id + '-mtn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="mtn-1"/><stop offset="1" class="mtn-2"/></linearGradient>' +
      '<linearGradient id="' + id + '-lit" gradientUnits="userSpaceOnUse" x1="80" y1="316" x2="402" y2="54"><stop offset="0" class="lit-a"/><stop offset="1" class="lit-b"/></linearGradient>' +
      '<filter id="' + id + '-blur" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2.4"/></filter></defs>' +
      '<rect width="640" height="340" fill="url(#' + id + '-sky)"/>' +
      '<g class="sm-stars">' + stars + '</g>' +
      '<circle class="sm-orb-glow" cx="508" cy="58" r="28"/><circle class="sm-orb" cx="508" cy="58" r="12"/>' +
      '<g class="sm-cloud-g" data-cloud="0"><ellipse class="sm-cloud" cx="120" cy="96" rx="46" ry="9"/><ellipse class="sm-cloud" cx="146" cy="88" rx="26" ry="9"/></g>' +
      '<path class="sm-far" d="M-10 250 L40 214 L86 232 L140 182 L196 214 L232 198 L560 156 L600 178 L650 150 L650 340 L-10 340 Z"/>' +
      '<path d="' + poly(mtnPts) + '" fill="url(#' + id + '-mtn)"/>' +
      '<path class="sm-shade" d="M402 46 L420 58 L440 70 L468 96 L500 112 L530 140 L565 176 L600 212 L640 246 L650 330 L470 330 L430 240 L442 160 L416 100 Z"/>' +
      '<path class="sm-snow" d="M360 80 L385 60 L402 46 L420 58 L440 70 L462 91 L450 95 L438 87 L426 99 L413 88 L400 101 L388 90 L376 97 L366 88 Z"/>' +
      '<path class="sm-snow-2" d="M402 46 L420 58 L440 70 L462 91 L450 95 L438 87 L426 99 L413 88 L408 94 L416 100 Z"/>' +
      '<path class="sm-ridge" d="M402 46 L416 100 L442 160 L430 240 L470 330"/>' +
      '<g class="sm-trees">' + trees + '</g>' +
      '<g class="sm-cloud-g" data-cloud="1"><ellipse class="sm-cloud" cx="520" cy="150" rx="54" ry="8"/><ellipse class="sm-cloud" cx="548" cy="143" rx="28" ry="8"/></g>' +
      '<path class="sm-hill" d="M-10 302 Q120 286 230 306 T470 312 T650 298 L650 340 L-10 340 Z"/>' +
      '<path class="sm-trail" d="' + tr.d + '"/>' +
      '<path class="sm-trail-glow" filter="url(#' + id + '-blur)" d="' + tr.d + '" stroke-dasharray="' + r1(tr.L) + ' ' + r1(tr.L + 10) + '" stroke-dashoffset="' + r1(tr.L) + '"/>' +
      '<path class="sm-trail-lit" stroke="url(#' + id + '-lit)" d="' + tr.d + '" stroke-dasharray="' + r1(tr.L) + ' ' + r1(tr.L + 10) + '" stroke-dashoffset="' + r1(tr.L) + '"/>' +
      '<path class="sm-sweep" d="' + tr.d + '" stroke-dasharray="44 ' + r1(tr.L + 60) + '" stroke-dashoffset="44" opacity="0"/>' +
      '<g class="sm-camp"><path class="tent" d="M66 320 L80 302 L94 320 Z"/><path d="M80 320 L80 310 M62 320 H98"/><text x="100" y="331">Base camp</text></g>' +
      '<g class="sm-cps"></g>' +
      '<g class="sm-flag"><line class="sm-pole" x1="402" y1="46" x2="402" y2="46"/><path class="sm-cloth" opacity="0"/><text x="426" y="29" opacity="0">Certified</text></g>' +
      '<g class="sm-dots"></g><g class="sm-fx"></g>';
    var gCps = svg.querySelector('.sm-cps'), gDots = svg.querySelector('.sm-dots'), gFx = svg.querySelector('.sm-fx');
    var lit = svg.querySelector('.sm-trail-lit'), glow = svg.querySelector('.sm-trail-glow'), sweep = svg.querySelector('.sm-sweep');
    var pole = svg.querySelector('.sm-pole'), cloth = svg.querySelector('.sm-cloth'), flagTxt = svg.querySelector('.sm-flag text');
    var clouds = $$('.sm-cloud-g');

    // ---------- top bar ----------
    var seg = $('.sm-seg'), thumb = seg.querySelector('.sm-seg-thumb');
    data.forEach(function (c, k) {
      var b = document.createElement('button'); b.type = 'button'; b.textContent = c.short || c.name; b.setAttribute('data-course', k); b.setAttribute('aria-pressed', 'false');
      b.addEventListener('click', function () { setCourse(k); }); seg.appendChild(b);
    });
    function placeThumb() {
      var b = seg.querySelector('[aria-pressed="true"]'); if (!b) return;
      thumb.style.width = b.offsetWidth + 'px'; thumb.style.transform = 'translateX(' + b.offsetLeft + 'px)';
    }
    var themeBtn = $('[data-sm="theme"]');
    var SUN = '<svg class="sm-ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2.8v2M12 19.2v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2.8 12h2M19.2 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
    var MOON = '<svg class="sm-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z"/></svg>';
    function setTheme(t) {
      root.setAttribute('data-theme', t); themeBtn.innerHTML = t === 'dark' ? SUN : MOON;
      themeBtn.setAttribute('aria-label', t === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
    }
    if (opts.theme) root.setAttribute('data-theme', opts.theme);
    setTheme(root.getAttribute('data-theme') === 'light' ? 'light' : 'dark');
    themeBtn.addEventListener('click', function () { setTheme(root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark'); });
    var menu = $('[data-sm="menu"]'), scrim = $('.sm-scrim');
    function nav(open) { root.classList.toggle('nav-open', open); if (menu) menu.setAttribute('aria-expanded', open ? 'true' : 'false'); }
    if (menu) menu.addEventListener('click', function () { nav(!root.classList.contains('nav-open')); });
    if (scrim) scrim.addEventListener('click', function () { nav(false); });
    root.addEventListener('keydown', function (e) { if (e.key === 'Escape') nav(false); });
    var playBtn = $('[data-sm="play"]'); if (playBtn) playBtn.addEventListener('click', function () { play(); });

    // ---------- per-course state ----------
    var C, M, dots, per, final;
    function setText(sel, v) { var e = $(sel); if (e) e.textContent = v; }

    function buildCourse() {
      M = C.modules.length; dots = climbers(C); per = C.enrolled / N;
      var cert = dots.filter(function (d) { return d.prog >= M; }).length, stl = dots.filter(function (d) { return d.stalled; }).length;
      final = { cert: Math.round(per * cert), stalled: Math.round(per * stl) };
      final.climbing = C.enrolled - final.cert - final.stalled;
      final.passed = C.modules.map(function (_, k) { return dots.filter(function (d) { return d.prog >= k + 1 - 1e-9; }).length; });
      // checkpoints
      gCps.innerHTML = '';
      C.modules.forEach(function (name, k) {
        var p = at(tr, (k + 1) / M), g = el('g', { 'class': 'sm-cp', tabindex: '0', role: 'img', 'data-cp': k, transform: 'translate(' + r1(p.x) + ' ' + r1(p.y) + ')' }, gCps);
        el('circle', { 'class': 'sm-cp-ring', r: 8 }, g); el('circle', { 'class': 'sm-cp-dot', r: 7.5 }, g);
        var t = el('text', { y: .5 }, g); t.textContent = k + 1;
        g.setAttribute('aria-label', 'Module ' + (k + 1) + ', ' + name);
        g.addEventListener('focus', function () { tipCp(k); }); g.addEventListener('blur', hideTip);
      });
      // climbers
      gDots.innerHTML = '';
      dots.forEach(function (d) {
        d.el = el('g', { 'class': 'sm-dot', opacity: 0, transform: 'translate(80 316)' }, gDots);
        el('circle', { 'class': 'h', r: 6 }, d.el); el('circle', { 'class': 'r', r: 7 }, d.el); el('circle', { 'class': 'c', r: 3 }, d.el);
        d.x = 80; d.y = 316;
      });
      // module list
      var ol = $('[data-sm="mods"]'); ol.innerHTML = '';
      C.modules.forEach(function (name, k) {
        var li = document.createElement('li'); li.className = 'sm-mod';
        li.innerHTML = '<span class="sm-mod-n">' + (k + 1) + '</span><span class="sm-mod-t">' + name + '</span><span class="sm-mod-c sm-num"><b>0</b><small>0%</small></span><span class="sm-mod-bar"><i></i></span>';
        ol.appendChild(li);
      });
      // static texts
      setText('[data-sm="sub"]', C.name + ' · ' + C.cohort + ' · ' + fmt(C.enrolled) + ' enrolled');
      setText('[data-sm="climbtitle"]', 'The climb · ' + C.name);
      setText('[data-stat="days"] b', C.avgDays + ' days');
      setText('[data-sm="ends"]', C.ends[0]); setText('[data-sm="endssub"]', C.ends[2]);
      var eb = $('[data-sm="endsbar"]'); if (eb) eb.style.width = (C.ends[1] * 100) + '%';
      $$('.sm-seg button').forEach(function (b, k) { b.setAttribute('aria-pressed', k === cur ? 'true' : 'false'); });
      placeThumb();
      table(); queue();
    }

    // ---------- the climb ----------
    function modRow(k) { return $$('.sm-mod')[k]; }
    function setMod(k, passed) {
      var li = modRow(k); if (!li) return;
      li.querySelector('b').textContent = fmt(per * passed);
      li.querySelector('small').textContent = Math.round(passed / N * 100) + '%';
      li.querySelector('.sm-mod-bar i').style.width = (passed / N * 100) + '%';
      li.classList.toggle('is-done', passed > 0);
    }
    function setStats(climbing, top, stalled) {
      setText('[data-stat="climbing"] b', fmt(climbing)); setText('[data-stat="summit"] b', fmt(top)); setText('[data-stat="stalled"] b', fmt(stalled));
    }
    function placeDot(d, s, t, moving) {
      var p = at(tr, s), o = d.off * Math.min(1, s * 9), x = p.x + p.nx * o, y = p.y + p.ny * o;
      if (d.prog >= M && s > .955) { var f = ease.inOut(c01((s - .955) / .045)); x = lerp(x, d.cx, f); y = lerp(y, d.cy, f); }
      if (moving) y -= Math.abs(Math.sin(t / 95 + d.ph)) * 1.5;
      d.x = x; d.y = y; d.el.setAttribute('transform', 'translate(' + r1(x) + ' ' + r1(y) + ')');
    }
    function fx(kind, x, y, delay) {
      var t0 = now() + (delay || 0), g = el('g', { transform: 'translate(' + r1(x) + ' ' + r1(y) + ')' }, gFx), parts = [], k;
      if (kind === 'cp') parts.push(el('circle', { 'class': 'sm-fx-cp', r: 8, opacity: 0 }, g));
      else if (kind === 'spot') parts.push(el('circle', { 'class': 'sm-spot', r: 6, opacity: 0 }, g));
      else {
        parts.push(el('circle', { 'class': 'sm-fx-ring', r: 5, opacity: 0 }, g));
        for (k = 0; k < 7; k++) parts.push(el('line', { 'class': 'sm-fx-spark', opacity: 0, 'data-a': (k / 7) * Math.PI * 2 + .3 }, g));
      }
      var D = kind === 'top' ? 760 : kind === 'spot' ? 900 : 620;
      var task = { t0: t0, dur: Infinity, fn: function (t) {
        var p = (t - t0) / D; if (p < 0) return false;
        if (p >= 1) { g.remove(); return true; }
        var e = ease.out(p);
        if (kind === 'cp') { parts[0].setAttribute('r', r1(8 + 13 * e)); parts[0].setAttribute('opacity', r1(.9 * (1 - p))); parts[0].setAttribute('stroke-width', r1(2.2 - 1.6 * p)); }
        else if (kind === 'spot') { parts[0].setAttribute('r', r1(6 + 18 * e)); parts[0].setAttribute('opacity', r1(1 - p)); }
        else {
          parts[0].setAttribute('r', r1(5 + 22 * e)); parts[0].setAttribute('opacity', r1(.95 * (1 - p))); parts[0].setAttribute('stroke-width', r1(2.4 - 2 * p));
          for (k = 1; k < parts.length; k++) {
            var a = +parts[k].getAttribute('data-a'), ra = 6 + 18 * e, rb = ra + 6 * (1 - p);
            parts[k].setAttribute('x1', r1(Math.cos(a) * ra)); parts[k].setAttribute('y1', r1(Math.sin(a) * ra));
            parts[k].setAttribute('x2', r1(Math.cos(a) * rb)); parts[k].setAttribute('y2', r1(Math.sin(a) * rb));
            parts[k].setAttribute('opacity', r1(1 - p)); parts[k].setAttribute('stroke-width', r1(1.8 * (1 - p) + .3));
          }
        }
        return false;
      } };
      tasks.push(task); kick();
    }
    function flagAt(h, t) {
      var top = 46 - 28 * h, w = Math.sin(t / 150) * 1.7;
      pole.setAttribute('y2', r1(top));
      cloth.setAttribute('d', 'M402 ' + r1(top) + ' C409 ' + r1(top - 2 + w) + ' 414 ' + r1(top + 2 - w) + ' 422 ' + r1(top + 1) + ' L422 ' + r1(top + 11) + ' C414 ' + r1(top + 12 - w) + ' 409 ' + r1(top + 8 + w) + ' 402 ' + r1(top + 10) + ' Z');
      cloth.setAttribute('opacity', h > .15 ? 1 : 0); flagTxt.setAttribute('opacity', r1(c01((h - .5) * 2)));
    }
    function litTo(s) { var off = r1(tr.L * (1 - s)); lit.setAttribute('stroke-dashoffset', off); glow.setAttribute('stroke-dashoffset', off); }

    function resetClimb() {
      if (run && run.task) untask(run.task);
      $$('.sm-fx > g').forEach(function (g) { g.remove(); });
      tasks = tasks.filter(function (k) { return !k.fx; });
      $$('.sm-cp').forEach(function (g) { g.classList.remove('is-lit'); });
      dots.forEach(function (d) { d.el.setAttribute('class', 'sm-dot'); d.el.setAttribute('opacity', 0); d.el.setAttribute('transform', 'translate(80 316)'); d.x = 80; d.y = 316; });
      C.modules.forEach(function (_, k) { setMod(k, 0); });
      setStats(0, 0, 0); litTo(0); flagAt(0, 0); sweep.setAttribute('opacity', 0);
      $$('.sm-mod').forEach(function (li) { li.classList.remove('is-hot'); });
    }
    function finishClimb() {
      dots.forEach(function (d) {
        var s = d.prog / M; placeDot(d, s, 0, false); d.el.setAttribute('opacity', 1);
        if (d.prog >= M) d.el.classList.add('is-top'); else if (d.stalled) d.el.classList.add('is-stall');
      });
      final.passed.forEach(function (p, k) { setMod(k, p); });
      $$('.sm-cp').forEach(function (g, k) { g.classList.toggle('is-lit', final.passed[k] > 0); });
      setStats(final.climbing, final.cert, final.stalled);
      var lead = Math.max.apply(null, dots.map(function (d) { return d.prog / M; })); litTo(lead);
      flagAt(final.cert ? 1 : 0, 0);
      root.classList.remove('is-climbing');
      setText('[data-sm="live"]', Math.round(final.cert / C.enrolled * 100) + '% at the summit');
      if (opts.onClimb) opts.onClimb({ course: cur, name: C.name, enrolled: C.enrolled, certified: final.cert, stalled: final.stalled });
    }

    function play(instant) {
      if (!C) return;
      resetClimb();
      if (instant || reduced()) { finishClimb(); return; }
      root.classList.add('is-climbing'); setText('[data-sm="live"]', 'Climbing…');
      var t0 = now(), order = dots.slice().sort(function (a, b) { return a.key - b.key; });
      order.forEach(function (d, k) {
        d.start = 120 + k * (900 / N); d.dur = 420 + (dur - 420) * Math.pow(d.prog / M, .85);
        d.passed = 0; d.done = false; d.s = 0;
      });
      var cnt = { cert: 0, stall: 0, started: 0, done: 0 }, passed = C.modules.map(function () { return 0; }), lastCp = {}, lastTop = -1e9, flagUp = -1, sweepAt = -1, hot = {};
      run = { task: { t0: t0, dur: Infinity, fn: function (t) {
        var e = t - t0, lead = 0;
        cnt.started = 0;
        dots.forEach(function (d) {
          if (e < d.start) return;
          cnt.started++;
          var p = c01((e - d.start) / d.dur), s = (d.prog / M) * ease.hike(p);
          d.el.setAttribute('opacity', r1(c01((e - d.start) / 180)));
          placeDot(d, s, e, p < 1);
          while (d.passed < M && s >= (d.passed + 1) / M - 1e-6) {
            var k = d.passed++; passed[k]++; setMod(k, passed[k]);
            var g = gCps.children[k]; if (g) g.classList.add('is-lit');
            if (!lastCp[k] || e - lastCp[k] > 170) { lastCp[k] = e; var cp = at(tr, (k + 1) / M); fx('cp', cp.x, cp.y); }
            var li = modRow(k); if (li) { li.classList.add('is-hot'); hot[k] = e; }
          }
          if (p >= 1 && !d.done) {
            d.done = true; cnt.done++;
            if (d.prog >= M) {
              cnt.cert++; d.el.classList.add('is-top');
              if (flagUp < 0) flagUp = e;
              if (e - lastTop > 150) { lastTop = e; fx('top', d.cx, d.cy); }
            } else if (d.stalled) { cnt.stall++; d.el.classList.add('is-stall'); }
          }
          lead = Math.max(lead, s);
        });
        for (var k in hot) if (e - hot[k] > 380) { var li2 = modRow(+k); if (li2) li2.classList.remove('is-hot'); delete hot[k]; }
        litTo(lead);
        setStats(per * (cnt.started - cnt.cert - cnt.stall), per * cnt.cert, per * cnt.stall);
        flagAt(flagUp < 0 ? 0 : ease.back(c01((e - flagUp) / 560)), e);
        clouds.forEach(function (g, k) { g.setAttribute('transform', 'translate(' + r1(Math.sin(e / 2600 + k * 2) * 10) + ' 0)'); });
        if (cnt.done === N && sweepAt < 0) sweepAt = e + 120;
        if (sweepAt >= 0 && e >= sweepAt) {
          var q = c01((e - sweepAt) / 820);
          sweep.setAttribute('opacity', r1(Math.sin(q * Math.PI) * .95));
          sweep.setAttribute('stroke-dashoffset', r1(44 - (tr.L + 44) * ease.inOut(q)));
          if (q >= 1) { sweep.setAttribute('opacity', 0); for (var j in hot) { var l3 = modRow(+j); if (l3) l3.classList.remove('is-hot'); } finishClimb(); return true; }
        }
        return false;
      } } };
      tasks.push(run.task); kick();
    }

    // ---------- tooltip ----------
    function showTip(x, y, html) {
      var r = svg.getBoundingClientRect(), w = wrap.getBoundingClientRect();
      tip.innerHTML = html; tip.style.left = (r.left - w.left + (x - VB[0]) / VB[2] * r.width) + 'px'; tip.style.top = (r.top - w.top + (y - VB[1]) / VB[3] * r.height) + 'px';
      var half = tip.offsetWidth / 2, px = parseFloat(tip.style.left);
      tip.style.left = Math.max(half + 4, Math.min(w.width - half - 4, px)) + 'px';
      tip.classList.add('is-on');
    }
    function hideTip() { tip.classList.remove('is-on'); }
    function tipCp(k) {
      var p = at(tr, (k + 1) / M), n = final.passed[k];
      showTip(p.x, p.y - 6, '<b>Module ' + (k + 1) + ' · ' + C.modules[k] + '</b><span>' + fmt(per * n) + ' passed · ' + Math.round(n / N * 100) + '% of enrolled</span>');
    }
    function where(d) {
      if (d.prog >= M) return 'Certified';
      var m = Math.floor(d.prog);
      return 'On module ' + (m + 1) + ' · ' + C.modules[m] + (d.stalled ? ' · stalled' : '');
    }
    function tipDot(d) {
      var who = d.who ? '<b>' + d.who[0] + '</b>' : '<b>≈' + Math.round(per) + ' learners</b>';
      showTip(d.x, d.y - 4, who + '<span>' + where(d) + '</span>');
    }
    svg.addEventListener('pointermove', function (ev) {
      var r = svg.getBoundingClientRect(), x = VB[0] + (ev.clientX - r.left) / r.width * VB[2], y = VB[1] + (ev.clientY - r.top) / r.height * VB[3], best = null, bd = 9;
      for (var k = 0; k < M; k++) { var p = at(tr, (k + 1) / M); if (Math.hypot(p.x - x, p.y - y) < 10) { tipCp(k); return; } }
      dots.forEach(function (d) { if (+d.el.getAttribute('opacity') < .5) return; var dd = Math.hypot(d.x - x, d.y - y); if (dd < bd) { bd = dd; best = d; } });
      if (best) tipDot(best); else hideTip();
    });
    svg.addEventListener('pointerleave', hideTip);
    gCps.addEventListener('click', function (ev) { var g = ev.target.closest('.sm-cp'); if (g) tipCp(+g.getAttribute('data-cp')); });

    // ---------- learners table + queue ----------
    var AVA = ['#3B5BFF', '#22C3EE', '#8FA3FF', '#19C37D', '#FFB020', '#FF7A59', '#B07CFF', '#FF5A6E'];
    function table() {
      var tb = $('.sm-table tbody'); if (!tb) return; tb.innerHTML = '';
      C.learners.forEach(function (l, k) {
        var d = dots[k], st = d.prog >= M ? ['top', 'Certified'] : d.stalled ? ['stall', 'Stalled'] : ['on', 'On track'];
        var ini = l[0].split(' ').map(function (w) { return w[0]; }).join('').slice(0, 2);
        var tr_ = document.createElement('tr'); tr_.style.animationDelay = (k * 40) + 'ms';
        tr_.innerHTML = '<td><button type="button" class="sm-who" data-who="' + k + '" aria-label="Show ' + l[0] + ' on the mountain"><span class="sm-ava" style="background:' + AVA[k % AVA.length] + '">' + ini + '</span><span><b>' + l[0] + '</b><small>' + l[1] + '</small></span></button></td>' +
          '<td><div class="sm-prog"><div class="sm-prog-bar"><i style="width:' + (d.prog / M * 100) + '%"></i></div><span>' + (d.prog >= M ? 'Done' : (Math.floor(d.prog) + 1) + ' / ' + M) + '</span></div></td>' +
          '<td>' + l[3] + '</td><td class="sm-score sm-num">' + l[4] + '%</td><td><span class="sm-status ' + st[0] + '">' + st[1] + '</span></td>';
        tb.appendChild(tr_);
      });
    }
    $('.sm-table') && $('.sm-table').addEventListener('click', function (ev) { var b = ev.target.closest('[data-who]'); if (b) spotlight(+b.getAttribute('data-who')); });
    var spotT = 0;
    function spotlight(k) {
      var d = dots[k]; if (!d) return;
      dots.forEach(function (x) { x.el.classList.remove('is-spot'); });
      $$('.sm-table tbody tr').forEach(function (r, j) { r.classList.toggle('is-spot', j === k); });
      d.el.classList.add('is-spot'); gDots.appendChild(d.el);
      if (wrap.scrollIntoView && wrap.getBoundingClientRect().top < 0) wrap.scrollIntoView({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' });
      [0, 300, 600].forEach(function (dl) { fx('spot', d.x, d.y, dl); });
      tipDot(d);
      clearTimeout(spotT); spotT = setTimeout(function () { hideTip(); d.el.classList.remove('is-spot'); }, 2600);
    }
    var QI = '<svg class="sm-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4h8l3 3v13H5V4Z"/><path d="M9 11h6M9 15h4"/></svg>';
    function queue() {
      var ul = $('[data-sm="qlist"]'); if (!ul) return; ul.innerHTML = '';
      C.queue.forEach(function (q, k) {
        var li = document.createElement('li'); li.className = 'sm-q'; li.style.animationDelay = (k * 50) + 'ms';
        li.innerHTML = '<span class="sm-q-ico">' + QI + '</span><div class="sm-q-t"><b>' + q[0] + '</b><small>' + q[1] + ' · ' + Math.round(q[3] * 100) + '% graded</small><div class="sm-q-bar"><i style="width:' + (q[3] * 100) + '%"></i></div></div><span class="sm-q-n' + (q[4] ? ' is-late' : '') + '">' + q[2] + ' to grade</span>';
        ul.appendChild(li);
      });
      var tot = sum(C.queue.map(function (q) { return q[2]; })), from = +($('[data-sm="queue"]').textContent.replace(/\D/g, '')) || 0;
      tween(reduced() ? 1 : 900, function (p) { setText('[data-sm="queue"]', fmt(lerp(from, tot, ease.out(p)))); });
    }

    // ---------- KPIs ----------
    function sparkOf(k) {
      var r = rng(C.seed * 7 + k), v = [], i;
      if (k === 0) return C.weeks.slice(-9);
      for (i = 0; i < 9; i++) {
        if (k === 1) v.push((i + 1) / 9 * (.7 + r() * .3));
        else if (k === 2) v.push(C.quiz - 4 + r() * 6 + i * .3);
        else v.push((i + 1) * (.8 + r() * .4));
      }
      return v;
    }
    function sparkPath(v) {
      var mn = Math.min.apply(null, v), mx = Math.max.apply(null, v), rg = mx - mn || 1, n = v.length;
      var pts = v.map(function (y, i) { return [r1(i * 92 / (n - 1)), r1(27 - (y - mn) / rg * 23)]; });
      var l = 'M' + pts.map(function (p) { return p.join(' '); }).join(' L');
      return [l, l + ' L92 30 L0 30 Z'];
    }
    function kpis(instant) {
      var cert = final.cert / C.enrolled * 100;
      var vals = [C.active, cert, C.quiz, C.enrolled * C.seat];
      var subs = ['of ' + fmt(C.enrolled) + ' enrolled', 'certified', 'pass at 70', fmt(C.enrolled) + ' seats'];
      var from = shown.kpi.slice();
      vals.forEach(function (v, k) {
        var d = $('[data-delta="' + k + '"]'), dv = C.deltas[k];
        if (d) { d.textContent = (dv >= 0 ? '+' : '') + dv.toFixed(1) + '%'; d.className = 'sm-delta ' + (dv >= 0 ? 'up' : 'down'); }
        setText('[data-kpi-sub="' + k + '"]', subs[k]);
      });
      var sp = [0, 1, 2, 3].map(sparkOf), sp0 = shown.spark;
      tween(instant || reduced() ? 1 : 1000, function (p) {
        var e = ease.out(p);
        vals.forEach(function (v, k) {
          var x = lerp(from[k], v, e), e2 = $('[data-kpi="' + k + '"]'); shown.kpi[k] = x; if (!e2) return;
          e2.innerHTML = k === 0 ? fmt(x) : k === 1 ? x.toFixed(1) + '<small>%</small>' : k === 2 ? Math.round(x) + '<small>/100</small>' : money(x);
          var a = sp[k], b = sp0[k] && sp0[k].length === a.length ? sp0[k] : a.map(function () { return Math.min.apply(null, a); });
          var mix = a.map(function (y, i) { return lerp(b[i], y, e); }), ps = sparkPath(mix);
          var l = $('[data-spark="' + k + '"]'), ar = $('[data-sparka="' + k + '"]'); if (l) l.setAttribute('d', ps[0]); if (ar) ar.setAttribute('d', ps[1]);
          if (p >= 1) shown.spark[k] = a;
        });
      });
    }

    // ---------- donut + devices ----------
    var DC = ['var(--summit-accent)', 'var(--summit-cyan)', 'var(--summit-peri)', 'var(--summit-gold)'];
    var dsvg = $('.sm-donut svg'), dsegs = [];
    if (dsvg) for (i = 0; i < 4; i++) dsegs.push(el('circle', { cx: 85, cy: 85, r: 68, fill: 'none', 'stroke-width': 16, stroke: DC[i], 'stroke-linecap': 'butt' }, dsvg));
    function donut(instant) {
      var to = C.time.map(function (t) { return t[1]; }), from = shown.time || [0, 0, 0, 0], circ = 2 * Math.PI * 68;
      var ul = $('[data-sm="dlegend"]');
      if (ul) ul.innerHTML = C.time.map(function (t, k) { return '<li><i style="background:' + DC[k] + '"></i>' + t[0] + '<b class="sm-num">' + Math.round(t[1] * 100) + '%</b></li>'; }).join('');
      var hEl = $('[data-sm="hours"]'), h0 = +(hEl.textContent.replace(/\D/g, '')) || 0;
      tween(instant || reduced() ? 1 : 1100, function (p) {
        var e = ease.inOut(p), acc = 0;
        dsegs.forEach(function (s, k) {
          var v = lerp(from[k] || 0, to[k] || 0, e), len = Math.max(0, v * circ - 3);
          s.setAttribute('stroke-dasharray', r1(len) + ' ' + r1(circ)); s.setAttribute('stroke-dashoffset', r1(-acc * circ)); acc += v;
        });
        hEl.textContent = fmt(lerp(h0, C.hours, e));
        if (p >= 1) shown.time = to;
      });
      var dv = $('[data-sm="devs"]');
      if (dv) {
        if (!dv.children.length) dv.innerHTML = C.devices.map(function () { return '<div class="sm-dev"><span></span><div class="sm-dev-bar"><i></i></div><b class="sm-num"></b></div>'; }).join('');
        C.devices.forEach(function (d, k) {
          var row = dv.children[k]; if (!row) return;
          row.querySelector('span').textContent = d[0]; row.querySelector('b').textContent = Math.round(d[1] * 100) + '%';
          var bar = row.querySelector('i'); requestAnimationFrame(function () { bar.style.width = (d[1] * 100) + '%'; });
        });
        setText('[data-sm="devsub"]', 'Most study on ' + C.devices[0][0].toLowerCase());
      }
    }

    // ---------- weekly active chart ----------
    var wsvg = $('.sm-wchart svg'), wtip = $('.sm-wchart .sm-tip'), wg = null;
    function niceMax(v) { var e = Math.pow(10, Math.floor(Math.log10(v))), f = v / e; return (f <= 1.5 ? 1.5 : f <= 2 ? 2 : f <= 3 ? 3 : f <= 4 ? 4 : f <= 5 ? 5 : f <= 6 ? 6 : f <= 8 ? 8 : 10) * e; }
    function wbuild() {
      if (!wsvg) return;
      var W = wsvg.clientWidth || 600, H = wsvg.clientHeight || 230;
      wsvg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); wsvg.innerHTML = '';
      var defs = el('defs', {}, wsvg);
      var ga = el('linearGradient', { id: id + '-area', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
      el('stop', { offset: 0, 'stop-color': '#22C3EE', 'stop-opacity': .32 }, ga); el('stop', { offset: 1, 'stop-color': '#3B5BFF', 'stop-opacity': 0 }, ga);
      var gl = el('linearGradient', { id: id + '-line', x1: 0, y1: 0, x2: 1, y2: 0 }, defs);
      el('stop', { offset: 0, 'stop-color': '#3B5BFF' }, gl); el('stop', { offset: 1, 'stop-color': '#22C3EE' }, gl);
      wg = { W: W, H: H, l: 40, r: 10, t: 12, b: 24 };
      wg.grid = el('g', { 'class': 'sm-grid' }, wsvg); wg.axis = el('g', { 'class': 'sm-axis' }, wsvg);
      wg.area = el('path', { 'class': 'sm-area', fill: 'url(#' + id + '-area)' }, wsvg);
      wg.prev = el('path', { 'class': 'sm-prev' }, wsvg);
      wg.line = el('path', { 'class': 'sm-line', stroke: 'url(#' + id + '-line)' }, wsvg);
      wg.cross = el('line', { 'class': 'sm-cross' }, wsvg); wg.dot = el('circle', { 'class': 'sm-cross-dot', r: 4.5 }, wsvg);
      wg.hit = el('rect', { x: 0, y: 0, width: W, height: H, fill: 'transparent' }, wsvg);
      var step = (W - wg.l - wg.r) / 11, every = W < 420 ? 2 : 1;
      for (var j = 0; j < 12; j++) if (j % every === 0) { var t = el('text', { x: r1(wg.l + j * step), y: H - 6, 'text-anchor': 'middle' }, wg.axis); t.textContent = 'W' + (j + 1); }
      wg.hit.addEventListener('pointermove', function (ev) {
        var r = wsvg.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width * W, j = Math.max(0, Math.min(11, Math.round((x - wg.l) / step)));
        var X = wg.l + j * step, Y = wy(shown.weeks[j]);
        wg.cross.setAttribute('x1', X); wg.cross.setAttribute('x2', X); wg.cross.setAttribute('y1', wg.t); wg.cross.setAttribute('y2', H - wg.b); wg.cross.style.opacity = 1;
        wg.dot.setAttribute('cx', X); wg.dot.setAttribute('cy', Y); wg.dot.style.opacity = 1;
        wtip.innerHTML = '<b>Week ' + (j + 1) + ' · ' + fmt(shown.weeks[j]) + ' active</b><span>Previous cohort ' + fmt(shown.prev[j]) + '</span>';
        wtip.style.left = Math.max(80, Math.min(r.width - 80, X / W * r.width)) + 'px'; wtip.style.top = (Y / H * r.height) + 'px'; wtip.classList.add('is-on');
      });
      wg.hit.addEventListener('pointerleave', function () { wg.cross.style.opacity = 0; wg.dot.style.opacity = 0; wtip.classList.remove('is-on'); });
    }
    function wy(v) { return wg.t + (1 - v / shown.wmax) * (wg.H - wg.t - wg.b); }
    function wdraw(vals, prev, mx) {
      if (!wg) return;
      shown.weeks = vals; shown.prev = prev; shown.wmax = mx;
      var step = (wg.W - wg.l - wg.r) / 11, pts = vals.map(function (v, j) { return [wg.l + j * step, wy(v)]; });
      var smooth = function (p) {
        var d = 'M' + r1(p[0][0]) + ' ' + r1(p[0][1]);
        for (var j = 1; j < p.length; j++) { var a = p[j - 1], b = p[j], cx = (a[0] + b[0]) / 2; d += ' C' + r1(cx) + ' ' + r1(a[1]) + ' ' + r1(cx) + ' ' + r1(b[1]) + ' ' + r1(b[0]) + ' ' + r1(b[1]); }
        return d;
      };
      var ld = smooth(pts); wg.line.setAttribute('d', ld);
      wg.area.setAttribute('d', ld + ' L' + r1(pts[11][0]) + ' ' + (wg.H - wg.b) + ' L' + wg.l + ' ' + (wg.H - wg.b) + ' Z');
      wg.prev.setAttribute('d', smooth(prev.map(function (v, j) { return [wg.l + j * step, wy(v)]; })));
      wg.grid.innerHTML = ''; $$('.sm-wchart .sm-axis .yl').forEach(function (t) { t.remove(); });
      for (var k = 0; k <= 4; k++) {
        var v = mx * k / 4, y = r1(wy(v));
        el('line', { x1: wg.l, x2: wg.W - wg.r, y1: y, y2: y }, wg.grid);
        var t = el('text', { x: wg.l - 8, y: y + 3.5, 'text-anchor': 'end', 'class': 'yl' }, wg.axis); t.textContent = short(v);
      }
    }
    function weekly(instant) {
      if (!wg) wbuild();
      var to = C.weeks, tp = C.prev, from = shown.weeks || to.map(function () { return 0; }), fp = shown.prev || tp.map(function () { return 0; });
      var m0 = shown.wmax || niceMax(Math.max.apply(null, to.concat(tp)) * 1.08), m1 = niceMax(Math.max.apply(null, to.concat(tp)) * 1.08);
      tween(instant || reduced() ? 1 : 1300, function (p) {
        var mx = lerp(m0, m1, ease.inOut(c01(p * 1.6)));
        var f = function (a, b) { return b.map(function (v, j) { var q = ease.inOut(c01((p * 1.3 - j * .028) / .72)); return lerp(a[j], v, q); }); };
        wdraw(f(from, to), f(fp, tp), mx);
      });
    }

    // ---------- quiz histogram ----------
    var hsvg = $('.sm-hchart svg'), hg = null;
    function hbuild() {
      if (!hsvg) return;
      var W = hsvg.clientWidth || 360, H = hsvg.clientHeight || 230;
      hsvg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); hsvg.innerHTML = '';
      var defs = el('defs', {}, hsvg), gb = el('linearGradient', { id: id + '-bar', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
      el('stop', { offset: 0, 'stop-color': '#22C3EE' }, gb); el('stop', { offset: 1, 'stop-color': '#3B5BFF' }, gb);
      hg = { W: W, H: H, l: 8, r: 8, t: 22, b: 22, bars: [], vals: [] };
      hg.grid = el('g', { 'class': 'sm-grid' }, hsvg);
      var bw = (W - hg.l - hg.r) / 10;
      for (var k = 0; k < 10; k++) {
        var b = el('rect', { 'class': 'sm-bar ' + (k >= 7 ? 'is-pass' : 'is-fail'), rx: 4, x: r1(hg.l + k * bw + bw * .14), width: r1(bw * .72), y: H - hg.b, height: 0 }, hsvg);
        if (k >= 7) b.setAttribute('fill', 'url(#' + id + '-bar)');
        hg.bars.push(b);
        hg.vals.push(el('text', { 'class': 'sm-bar-val', x: r1(hg.l + k * bw + bw / 2), y: H - hg.b - 4 }, hsvg));
      }
      var ax = el('g', { 'class': 'sm-axis' }, hsvg);
      for (k = 0; k <= 10; k += 2) { var t = el('text', { x: r1(hg.l + k * bw), y: H - 6, 'text-anchor': k === 0 ? 'start' : k === 10 ? 'end' : 'middle' }, ax); t.textContent = k * 10; }
      var px = r1(hg.l + 7 * bw);
      el('line', { 'class': 'sm-pass-line', x1: px, x2: px, y1: 8, y2: H - hg.b }, hsvg);
      var pt = el('text', { 'class': 'sm-pass-tag', x: px - 6, y: 15, 'text-anchor': 'end' }, hsvg); pt.textContent = 'Pass 70';
      el('line', { x1: hg.l, x2: W - hg.r, y1: H - hg.b, y2: H - hg.b, stroke: 'var(--summit-line-2)' }, hg.grid);
    }
    function hdraw(vals, mx) {
      shown.scores = vals; shown.hmax = mx;
      var inner = hg.H - hg.t - hg.b, showV = (hg.W - hg.l - hg.r) / 10 > 24;
      vals.forEach(function (v, k) {
        var h = Math.max(0, v / mx * inner);
        hg.bars[k].setAttribute('y', r1(hg.H - hg.b - h)); hg.bars[k].setAttribute('height', r1(h));
        hg.vals[k].setAttribute('y', r1(hg.H - hg.b - h - 5)); hg.vals[k].textContent = showV && v > 0.5 ? Math.round(v) : '';
      });
    }
    function hist(instant) {
      if (!hg) hbuild(); if (!hg) return;
      var to = C.scores, from = shown.scores || to.map(function () { return 0; }), m1 = Math.max.apply(null, to) * 1.05, m0 = shown.hmax || m1;
      tween(instant || reduced() ? 1 : 1200, function (p) {
        hdraw(to.map(function (v, k) { var q = c01((p * 1.4 - k * .045) / .8); return lerp(from[k], v, ease.back(q)); }), lerp(m0, m1, ease.inOut(c01(p * 1.5))));
      });
      var tot = sum(to), pass = sum(to.slice(7)) / tot, acc = 0, med = 0;
      for (var k = 0; k < 10; k++) { if (acc + to[k] >= tot / 2) { med = k * 10 + (tot / 2 - acc) / to[k] * 10; break; } acc += to[k]; }
      setText('[data-sm="pass"]', Math.round(pass * 100) + '%'); setText('[data-sm="median"]', Math.round(med) + ' / 100');
    }

    // ---------- switching ----------
    function setCourse(k, instant) {
      k = ((k % data.length) + data.length) % data.length;
      var same = k === cur; cur = k; C = data[k];
      if (!same || !dots) buildCourse();
      kpis(instant); donut(instant); weekly(instant); hist(instant);
      play(instant);
    }
    function next() { setCourse(cur + 1); }

    var ro = global.ResizeObserver ? new ResizeObserver(function () {
      placeThumb();
      if (wsvg && wg && (Math.abs((wsvg.clientWidth || 0) - wg.W) > 1 || Math.abs((wsvg.clientHeight || 0) - wg.H) > 1)) { wbuild(); if (shown.weeks) wdraw(shown.weeks, shown.prev, shown.wmax); }
      if (hsvg && hg && (Math.abs((hsvg.clientWidth || 0) - hg.W) > 1 || Math.abs((hsvg.clientHeight || 0) - hg.H) > 1)) { hbuild(); if (shown.scores) hdraw(shown.scores, shown.hmax); }
    }) : null;
    if (ro) { ro.observe(root); if (wsvg) ro.observe(wsvg); if (hsvg) ro.observe(hsvg); }

    setCourse(opts.start || 0);

    return {
      setCourse: setCourse, next: next, play: function () { play(); }, spotlight: spotlight, setTheme: setTheme,
      get course() { return cur; },
      destroy: function () { destroyed = true; if (raf) cancelAnimationFrame(raf); tasks = []; if (ro) ro.disconnect(); }
    };
  }

  global.Summit = { mount: mount, data: DATA };
  function auto() { Array.prototype.forEach.call(document.querySelectorAll('[data-summit]:not([data-summit-manual])'), function (e) { mount(e); }); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', auto); else auto();
})(window);
