/* Encore — concert venue box-office dashboard · Kodehelix UI · kodehelix.in
   Plain JS, no dependencies. Encore.mount(el, options) → controller. See README.md */
(function (global) {
  'use strict';
  var reduced = function () { return !!(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches); };
  var SVGNS = 'http://www.w3.org/2000/svg';
  var now = function () { return global.performance && performance.now ? performance.now() : Date.now(); };

  /* ---------- small helpers ---------- */
  function rng(seed) { var s = (seed * 2654435761) >>> 0 || 1; return function () { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
  function c01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function eOut(t) { return 1 - Math.pow(1 - t, 3); }
  function eInOut(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function spring(t) { return t >= 1 ? 1 : 1 - Math.exp(-6.5 * t) * Math.cos(10 * t); }
  function sum(a) { return a.reduce(function (x, y) { return x + y; }, 0); }
  function fmt(n) { return Math.round(n).toLocaleString('en-US'); }
  function h(tag, attrs, parent) {
    var e = document.createElement(tag);
    for (var k in attrs) { if (k === 'text') e.textContent = attrs[k]; else if (k === 'html') e.innerHTML = attrs[k]; else e.setAttribute(k, attrs[k]); }
    if (parent) parent.appendChild(e);
    return e;
  }
  function s(tag, attrs, parent) {
    var e = document.createElementNS(SVGNS, tag);
    for (var k in attrs) { if (k === 'text') e.textContent = attrs[k]; else e.setAttribute(k, attrs[k]); }
    if (parent) parent.appendChild(e);
    return e;
  }
  function ico(d) { return '<svg class="en-ico" viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>'; }
  var SUN = ico('<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"/>');
  var MOON = ico('<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z"/>');

  /* ---------- the hall: 900+ seats on a stage-facing bowl ---------- */
  var VW = 640, VH = 336, CX = 320, CY = 38;
  var TIERS = ['floor', 'lower', 'upper', 'access'];
  var TIER_NAME = { floor: 'Floor', lower: 'Lower bowl', upper: 'Upper bowl', access: 'Accessible' };
  var TIER_SHORT = { floor: 'Floor', lower: 'Lower', upper: 'Upper', access: 'Access' };
  function buildHall() {
    var seats = [], sections = [], runs = {};
    function add(x, y, tier, sec, row, num, extra) {
      var a = Math.atan2(y - CY, x - CX) * 180 / Math.PI;
      var st = { i: seats.length, x: x, y: y, ang: a, tier: tier, sec: sec, row: row, num: num, side: !!extra, front: 0 };
      seats.push(st);
      (runs[sec + '|' + row] = runs[sec + '|' + row] || []).push(st.i);
      return st;
    }
    // floor: two blocks either side of a centre aisle
    for (var r = 0; r < 9; r++) for (var i = 0; i < 18; i++) {
      var left = i < 9, n = left ? i : i - 9;
      add(left ? 236 + n * 8.6 : 335 + n * 8.6, 84 + r * 8.4, 'floor', left ? 'Floor A' : 'Floor B', String.fromCharCode(65 + r), n + 1).front = 1 - r / 8;
    }
    sections.push({ kind: 'rect', x0: 229, y0: 77, x1: 312, y1: 158, name: 'A' }, { kind: 'rect', x0: 328, y0: 77, x1: 411, y1: 158, name: 'B' });
    function bowl(first, count, aFrom, aTo, gap, r0, rows, tierOf) {
      var w = ((aFrom - aTo) - gap * (count - 1)) / count;
      for (var j = 0; j < count; j++) {
        var a1 = aFrom - j * (w + gap), a0 = a1 - w, name = String(first + j);
        sections.push({ kind: 'arc', a0: a0, a1: a1, r0: r0 - 6, r1: r0 + (rows - 1) * 10 + 6, name: name });
        for (var k = 0; k < rows; k++) {
          var rad = r0 + k * 10, len = rad * (w * Math.PI / 180), n = Math.max(3, Math.floor(len / 9) + 1);
          for (var q = 0; q < n; q++) {
            var a = (a1 - (n === 1 ? 0 : q * w / (n - 1))) * Math.PI / 180;
            var st = add(CX + rad * Math.cos(a), CY + rad * Math.sin(a), tierOf(j, k, count, rows), name, String(k + 1), q + 1, first > 200 && (a1 - q * w / (n - 1) > 163 || a1 - q * w / (n - 1) < 17));
            st.front = 1 - k / (rows - 1);
          }
        }
      }
    }
    bowl(101, 5, 166, 14, 4, 158, 6, function (j, k, c, rows) { return k === rows - 1 && (j === 0 || j === c - 1) ? 'access' : 'lower'; });
    bowl(201, 7, 170, 10, 3, 226, 6, function () { return 'upper'; });
    return { seats: seats, sections: sections, runs: runs };
  }

  /* ---------- default shows (fictional) ---------- */
  var DATA = [
    { name: 'Neon Harbor', short: 'Neon Harbor', act: 'Synth-pop · Live tour', wd: 'Sat', dd: 12, mon: 'Dec', time: '8:00 pm', daysOut: 11, onSale: 42, seed: 11,
      sell: .86, prevSell: .74, holdSides: true, prices: { floor: 129, lower: 79, upper: 49, access: 49 },
      demand: { floor: 1.15, lower: .85, upper: .45, access: .7 }, shape: [1, .8, .5], prevShape: [.7, 1, .35], priceDelta: .06,
      channels: [['Web', .46], ['App', .31], ['Box office', .09], ['Partners', .14]],
      cities: [['Portland', .41], ['Seattle', .19], ['Eugene', .14], ['Salem', .11], ['Bend', .07]] },
    { name: 'Saffron Strings Orchestra', short: 'Saffron Strings', act: 'Orchestra · Film scores', wd: 'Sat', dd: 19, mon: 'Dec', time: '7:30 pm', daysOut: 18, onSale: 30, seed: 23,
      sell: .63, prevSell: .69, holdSides: true, prices: { floor: 95, lower: 72, upper: 39, access: 39 },
      demand: { floor: .75, lower: 1.1, upper: .55, access: .8 }, shape: [.45, 1, .25], prevShape: [.6, 1, .4], priceDelta: -.03,
      channels: [['Web', .38], ['App', .19], ['Box office', .29], ['Partners', .14]],
      cities: [['Portland', .52], ['Salem', .16], ['Eugene', .12], ['Vancouver', .09], ['Bend', .05]] },
    { name: 'Late Night Laughs', short: 'Late Laughs', act: 'Stand-up · Four comics', wd: 'Fri', dd: 4, mon: 'Dec', time: '9:00 pm', daysOut: 3, onSale: 24, seed: 5,
      sell: 1, prevSell: .9, holdSides: false, prices: { floor: 59, lower: 45, upper: 29, access: 29 },
      demand: { floor: 1, lower: .9, upper: .6, access: .7 }, shape: [1.4, .5, .9], prevShape: [.8, .8, .6], priceDelta: .04,
      channels: [['Web', .33], ['App', .44], ['Box office', .07], ['Partners', .16]],
      cities: [['Portland', .47], ['Vancouver', .17], ['Seattle', .13], ['Salem', .1], ['Eugene', .06]] }
  ];
  var EXTRA_SHOWS = [
    { name: 'Velvet Comet Trio', act: 'Jazz · Two sets', dd: 27, mon: 'Dec', sold: .41 },
    { name: 'Kite & Copper', act: 'Indie folk', dd: 9, mon: 'Jan', sold: .22 }
  ];
  var FIRST = ['Maya', 'Arjun', 'Lena', 'Theo', 'Priya', 'Owen', 'Sofia', 'Kenji', 'Ava', 'Rahul', 'Nora', 'Diego', 'Zara', 'Felix', 'Ines', 'Marcus', 'Hana', 'Leo', 'Ruth', 'Sami'];
  var LAST = ['Okafor', 'Lindqvist', 'Mehta', 'Castillo', 'Brennan', 'Sato', 'Novak', 'Haddad', 'Iyer', 'Moreau', 'Kowalski', 'Reyes', 'Ahn', 'Fischer', 'Quinn', 'Adeyemi'];
  var AVA = ['#3B5BFF', '#22C3EE', '#19C37D', '#FFB020', '#FF5A6E', '#8FA3FF', '#B26BFF', '#0EA5A0'];

  /* ---------- turn a show into an on-sale: orders, seats, curves ---------- */
  function cdf(shape, t, D) {
    var f = function (x) { return shape[0] * (1 - Math.exp(-x / 2.2)) + shape[1] * (x / D) + shape[2] * Math.pow(x / D, 3); };
    return f(t) / f(D);
  }
  function plan(hall, ev) {
    var R = rng(ev.seed), seats = hall.seats, N = seats.length, D = ev.onSale;
    var held = new Uint8Array(N), sold = new Int32Array(N).fill(-1), sellable = 0;
    seats.forEach(function (st) { if (ev.holdSides && st.side) held[st.i] = 1; else sellable++; });
    var target = ev.sell >= 1 ? sellable : Math.round(sellable * ev.sell);
    var pri = seats.filter(function (st) { return !held[st.i]; }).map(function (st) {
      var cen = 1 - Math.min(1, Math.abs(st.ang - 90) / 80);
      return { i: st.i, sc: ev.demand[st.tier] + .25 * cen + .18 * st.front + (R() - .5) * 1.05 };
    }).sort(function (a, b) { return b.sc - a.sc; }).map(function (o) { return o.i; });
    var orders = [], count = 0, p = 0, GS = [1, 2, 2, 2, 2, 3, 3, 4, 4, 4, 5, 6];
    while (count < target) {
      while (p < pri.length && sold[pri[p]] >= 0) p++;
      if (p >= pri.length) break;
      var cand = [];
      for (var q = p; q < pri.length && cand.length < 28; q++) if (sold[pri[q]] < 0) cand.push(pri[q]);
      var start = seats[cand[Math.floor(R() * cand.length)]], run = hall.runs[start.sec + '|' + start.row];
      var g = Math.min(GS[Math.floor(R() * GS.length)], target - count), pos = run.indexOf(start.i), got = [start.i];
      sold[start.i] = orders.length;
      for (var k = 1; got.length < g && k < 8; k++) {
        var a = pos + k, b = pos - k;
        if (a < run.length && sold[run[a]] < 0 && !held[run[a]] && got.length < g) { got.push(run[a]); sold[run[a]] = orders.length; }
        if (b >= 0 && sold[run[b]] < 0 && !held[run[b]] && got.length < g) { got.unshift(run[b]); sold[run[b]] = orders.length; }
      }
      got.sort(function (x, y) { return seats[x].num - seats[y].num; });
      orders.push({ seats: got });
      count += got.length;
    }
    // when each order happened: quantiles of this show's sales curve
    var chW = ev.channels.map(function (c) { return c[1]; }), chT = sum(chW);
    orders.forEach(function (o, k) {
      var f = (k + .5) / orders.length, lo = 0, hi = D;
      for (var it = 0; it < 24; it++) { var mid = (lo + hi) / 2; if (cdf(ev.shape, mid, D) < f) lo = mid; else hi = mid; }
      o.t = lo;
      var r = R() * chT, c = 0; while (c < chW.length - 1 && (r -= chW[c]) > 0) c++;
      o.ch = c;
      o.amt = sum(o.seats.map(function (i) { return ev.prices[seats[i].tier]; }));
      o.tier = seats[o.seats[0]].tier;
      o.name = FIRST[Math.floor(R() * FIRST.length)] + ' ' + LAST[Math.floor(R() * LAST.length)];
      o.ava = AVA[Math.floor(R() * AVA.length)];
      o.status = k > orders.length - 9 && R() < .18 ? 'pend' : 'paid';
    });
    var perDay = new Array(D).fill(0), cum = [0], gross = 0, tierSold = {}, tierCap = {};
    TIERS.forEach(function (t) { tierSold[t] = 0; tierCap[t] = 0; });
    seats.forEach(function (st) { if (!held[st.i]) tierCap[st.tier]++; });
    orders.forEach(function (o) { perDay[Math.min(D - 1, Math.floor(o.t))] += o.seats.length; gross += o.amt; o.seats.forEach(function (i) { tierSold[seats[i].tier]++; }); });
    perDay.forEach(function (v, d) { cum.push(cum[d] + v); });
    var prevTotal = Math.round(sellable * ev.prevSell), prevCum = [];
    for (var d = 0; d <= D; d++) prevCum.push(Math.round(prevTotal * cdf(ev.prevShape, d, D)));
    var chCount = ev.channels.map(function () { return 0; });
    orders.forEach(function (o) { chCount[o.ch]++; });
    return { held: held, sold: sold, orders: orders, count: count, sellable: sellable, heldCount: N - sellable, gross: gross, perDay: perDay, cum: cum,
      prevCum: prevCum, prevTotal: prevTotal, tierSold: tierSold, tierCap: tierCap, chCount: chCount, D: D, soldOut: count >= sellable };
  }

  /* ---------- mount ---------- */
  function mount(root, opts) {
    opts = opts || {};
    var data = opts.data || DATA, cur = opts.currency || '$', DUR = opts.duration || 3200;
    var money = function (n, dec) { return cur + (n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : n >= 1e4 ? (n / 1000).toFixed(1) + 'k' : fmt(n)).replace(/\.0(?=[kM])/, ''); };
    var hall = buildHall(), seats = hall.seats, plans = [], show = -1, P = null;
    var $ = function (q) { return root.querySelector(q); }, $$ = function (q) { return Array.prototype.slice.call(root.querySelectorAll(q)); };
    var getPlan = function (i) { return plans[i] || (plans[i] = plan(hall, data[i])); };
    var canvas = $('.en-hall'), ctx = canvas.getContext('2d'), hallTip = $('.en-hall-wrap .en-tip');
    var col = {}, W = 0, H = 0, dpr = 1, sc = 1;
    var raf = 0, tweens = [], dirty = true, destroyed = false, timers = [];
    var rp = null;           // the running replay
    var popAt = new Float64Array(seats.length).fill(-1); // when each seat lit up (performance time)
    var wave = null, spot = null, hover = -1, live = $('[data-en="live"]');

    function readColors() {
      var cs = getComputedStyle(root), g = function (n) { return cs.getPropertyValue('--encore-' + n).trim(); };
      col = { floor: g('tier-floor'), lower: g('tier-lower'), upper: g('tier-upper'), access: g('tier-access'), empty: g('empty'), stage: g('stage'),
        beam: g('beam'), bulb: g('bulb'), text: g('text'), muted: g('muted'), faint: g('faint'), line: g('line'), line2: g('line-2'), warn: g('warn'),
        gold: g('gold'), accent: g('accent'), cyan: g('cyan'), hall2: g('hall-2'), panel: g('panel'), dark: root.getAttribute('data-theme') !== 'light', font: g('font') };
      dirty = true;
    }
    function resize() {
      var w = canvas.clientWidth; if (!w) return;
      dpr = Math.min(2, global.devicePixelRatio || 1); W = w; H = w * VH / VW; sc = w / VW;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      dirty = true; kick();
      drawVel(); drawDaily();
    }

    /* ---------- animation loop ---------- */
    function tween(from, to, dur, apply, ease, delay) {
      var tw = { from: from, to: to, dur: reduced() ? 1 : dur, apply: apply, ease: ease || eOut, t0: now() + (reduced() ? 0 : delay || 0) };
      tweens.push(tw); kick(); return tw;
    }
    function kick() { if (!raf && !destroyed) raf = requestAnimationFrame(frame); }
    function frame() {
      raf = 0; var t = now(), busy = false;
      tweens = tweens.filter(function (tw) {
        var k = c01((t - tw.t0) / tw.dur); if (t < tw.t0) return true;
        var e = tw.ease(k); tw.apply(Array.isArray(tw.from) ? tw.from.map(function (f, i) { return lerp(f, tw.to[i], e); }) : lerp(tw.from, tw.to, e), k);
        return k < 1;
      });
      if (tweens.length) busy = true;
      if (rp) { stepReplay(t); busy = true; }
      if (wave && t - wave.t0 > wave.dur + 400) wave = null;
      var anim = rp || wave || spot || popping(t);
      if (dirty || anim) { draw(t); dirty = false; }
      if (busy || anim) kick();
    }
    var lastPop = 0;
    function popping(t) { return t - lastPop < 700; }

    /* ---------- the replay ---------- */
    function play() {
      if (!P) return;
      var t = now(), n = P.orders.length;
      spot = null; $$('.en-table tbody tr').forEach(function (tr) { tr.classList.remove('is-spot'); });
      popAt.fill(-1);
      if (reduced()) { P.orders.forEach(function (o) { o.seats.forEach(function (i) { popAt[i] = t - 2000; }); }); rp = null; finish(t, true); return; }
      rp = { t0: t, k: 0, n: n, live: { sold: 0, gross: 0, orders: 0, tier: { floor: 0, lower: 0, upper: 0, access: 0 }, ch: P.chCount.map(function () { return 0; }) } };
      root.classList.add('is-selling'); live.classList.remove('is-out'); live.textContent = 'On sale · replaying';
      setLive(0, 0, 0, null);
      kick();
    }
    function stepReplay(t) {
      var el = t - rp.t0 - 250, f = c01(el / DUR), upto = Math.floor(eInOut(f) * .15 * rp.n + f * .85 * rp.n);
      if (f >= 1) upto = rp.n;
      var L = rp.live;
      while (rp.k < upto) {
        var o = P.orders[rp.k];
        o.seats.forEach(function (i, j) { popAt[i] = t + j * 45; L.tier[seats[i].tier]++; });
        L.sold += o.seats.length; L.gross += o.amt; L.orders++; L.ch[o.ch]++;
        lastPop = t + o.seats.length * 45; rp.k++;
      }
      var day = rp.k ? P.orders[rp.k - 1].t : 0;
      setLive(L.sold, L.gross, L.orders, L);
      moveHead(f >= 1 ? P.D : day);
      if (f >= 1 && t - rp.t0 > DUR + 600) { rp = null; finish(t, false); }
    }
    function finish(t, calm) {
      root.classList.remove('is-selling');
      setLive(P.count, P.gross, P.orders.length, null);
      moveHead(P.D);
      if (P.soldOut) { live.classList.add('is-out'); live.textContent = 'Sold out'; }
      else live.textContent = Math.round(P.count / P.sellable * 100) + '% sold · on sale';
      if (!calm) wave = { t0: t, dur: 1500 };
      setDeltas();
      if (opts.onReplay) opts.onReplay({ show: show, name: data[show].name, sold: P.count, capacity: P.sellable, gross: P.gross, soldOut: P.soldOut });
      kick();
    }

    /* ---------- canvas drawing ---------- */
    function draw(t) {
      if (!W) return;
      var c = ctx; c.setTransform(dpr * sc, 0, 0, dpr * sc, 0, 0); c.clearRect(0, 0, VW, VH);
      var selling = !!rp, rpk = rp ? c01((t - rp.t0) / (DUR + 600)) : 1;
      // sections
      c.lineWidth = 1; c.strokeStyle = col.line; c.fillStyle = col.dark ? 'rgba(130,150,230,.045)' : 'rgba(40,60,140,.04)';
      hall.sections.forEach(function (sec) {
        c.beginPath();
        if (sec.kind === 'rect') roundRect(c, sec.x0, sec.y0, sec.x1 - sec.x0, sec.y1 - sec.y0, 6);
        else { c.arc(CX, CY, sec.r1, sec.a0 * Math.PI / 180, sec.a1 * Math.PI / 180); c.arc(CX, CY, sec.r0, sec.a1 * Math.PI / 180, sec.a0 * Math.PI / 180, true); c.closePath(); }
        c.fill(); c.stroke();
        if (sec.kind === 'arc') {
          var am = (sec.a0 + sec.a1) / 2 * Math.PI / 180, rr = sec.r1 + 8;
          c.save(); c.fillStyle = col.faint; c.font = '600 8px ' + col.font; c.textAlign = 'center'; c.textBaseline = 'middle';
          var lx = CX + rr * Math.cos(am), ly = CY + rr * Math.sin(am);
          if (ly < VH - 4) c.fillText(sec.name, lx, ly); c.restore();
        }
      });
      // FOH desk
      c.beginPath(); roundRect(c, 300, 164, 40, 16, 4); c.fillStyle = col.dark ? 'rgba(255,255,255,.04)' : 'rgba(20,30,70,.05)'; c.fill(); c.strokeStyle = col.line2; c.stroke();
      c.fillStyle = col.faint; c.font = '700 7px ' + col.font; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('FOH', 320, 172.5);
      // light beams from the stage
      var beamA = selling ? 1 : wave ? 1 - c01((t - wave.t0) / wave.dur) : 0;
      if (beamA > 0) {
        c.save(); c.globalCompositeOperation = col.dark ? 'lighter' : 'source-over';
        [[268, 1], [372, -1]].forEach(function (b, bi) {
          var sw = selling ? Math.sin((t - rp.t0) / 520 + bi * 1.9) : 0, ang = (90 + b[1] * 6 + sw * 52) * Math.PI / 180, L = 330;
          var gr = c.createRadialGradient(b[0], 46, 4, b[0], 46, L); gr.addColorStop(0, col.beam.replace(/[\d.]+\)$/, (col.dark ? .3 : .17) * beamA + ')')); gr.addColorStop(1, 'rgba(0,0,0,0)');
          c.fillStyle = gr;
          [.2, .13, .07].forEach(function (spread) { c.beginPath(); c.moveTo(b[0], 46); c.arc(b[0], 46, L, ang - spread, ang + spread); c.closePath(); c.fill(); });
        });
        c.restore();
      }
      // stage with a marquee of bulbs along its lip
      var sg = c.createLinearGradient(0, 6, 0, 46); sg.addColorStop(0, col.stage); sg.addColorStop(1, shade(col.stage, col.dark ? 18 : 30));
      c.beginPath(); roundRect(c, 200, 6, 240, 40, 8); c.fillStyle = sg; c.fill();
      var ev = data[show] || {};
      var outFlash = P && P.soldOut && !rp ? 1 : 0;
      c.fillStyle = outFlash ? col.bulb : 'rgba(255,255,255,.88)'; c.font = '800 11px ' + col.font; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(outFlash ? 'SOLD OUT' : String(ev.short || 'STAGE').toUpperCase(), 320, 22);
      c.fillStyle = 'rgba(255,255,255,.5)'; c.font = '600 7px ' + col.font; c.fillText('STAGE', 320, 35);
      for (var bI = 0; bI < 25; bI++) {
        var bx = 206 + bI * 9.5, on = selling ? ((bI + Math.floor((t - rp.t0) / 90)) % 4 === 0) : (outFlash || bI % 2 === 0);
        c.beginPath(); c.arc(bx, 46, on ? 1.9 : 1.4, 0, 6.283); c.fillStyle = on ? col.bulb : (col.dark ? 'rgba(255,227,163,.25)' : 'rgba(150,110,30,.3)'); c.fill();
        if (on && col.dark) { c.beginPath(); c.arc(bx, 46, 4.2, 0, 6.283); c.fillStyle = 'rgba(255,220,150,.16)'; c.fill(); }
      }
      if (!P) return;
      // seats: batch the calm ones by colour, draw the animated ones one by one
      var calm = { floor: [], lower: [], upper: [], access: [] }, empty = [], held = [], anim = [];
      var wv = wave ? c01((t - wave.t0) / wave.dur) : -1, wAng = 190 - wv * 200;
      for (var i = 0; i < seats.length; i++) {
        var st = seats[i], pa = popAt[i];
        if (P.held[i]) { held.push(st); continue; }
        if (pa < 0 || pa > t) { empty.push(st); continue; }
        var age = t - pa, lift = 0;
        if (wv >= 0) { var dd = (st.ang - wAng) / 14; lift = Math.exp(-dd * dd); }
        if (age < 650 || lift > .03 || (spot && spot.set[i]) || i === hover) anim.push([st, age, lift]); else calm[st.tier].push(st);
      }
      c.lineWidth = .8; c.strokeStyle = col.empty; c.beginPath();
      empty.forEach(function (st) { c.moveTo(st.x + 2.3, st.y); c.arc(st.x, st.y, 2.3, 0, 6.283); }); c.stroke();
      c.strokeStyle = col.warn; c.globalAlpha = .7; c.setLineDash([1.2, 1.2]); c.beginPath();
      held.forEach(function (st) { c.moveTo(st.x + 2.3, st.y); c.arc(st.x, st.y, 2.3, 0, 6.283); }); c.stroke(); c.setLineDash([]); c.globalAlpha = 1;
      TIERS.forEach(function (tr) {
        var list = calm[tr]; if (!list.length) return;
        if (col.dark) { c.globalAlpha = .17; c.fillStyle = col[tr]; c.beginPath(); list.forEach(function (st) { c.moveTo(st.x + 4.6, st.y); c.arc(st.x, st.y, 4.6, 0, 6.283); }); c.fill(); c.globalAlpha = 1; }
        c.fillStyle = col[tr]; c.beginPath(); list.forEach(function (st) { c.moveTo(st.x + 3, st.y); c.arc(st.x, st.y, 3, 0, 6.283); }); c.fill();
      });
      anim.forEach(function (a) {
        var st = a[0], age = a[1], lift = a[2], k = c01(age / 520), r = 3 * spring(k) * (1 + .32 * lift), y = st.y - 4.5 * lift, cc = col[st.tier];
        if (age < 650) { var rk = c01(age / 650); c.globalAlpha = (1 - rk) * .8; c.strokeStyle = cc; c.lineWidth = 1.1; c.beginPath(); c.arc(st.x, st.y, 3 + rk * 9, 0, 6.283); c.stroke(); }
        c.globalAlpha = col.dark ? .22 + .3 * lift : .15; c.fillStyle = cc; c.beginPath(); c.arc(st.x, y, Math.max(0, r) * 1.6 + 1, 0, 6.283); c.fill();
        c.globalAlpha = 1; c.beginPath(); c.arc(st.x, y, Math.max(0, r), 0, 6.283); c.fill();
        var flash = Math.max(age < 260 ? 1 - age / 260 : 0, lift * .75);
        if (flash > 0) { c.globalAlpha = flash; c.fillStyle = '#fff'; c.beginPath(); c.arc(st.x, y, Math.max(0, r) * .62, 0, 6.283); c.fill(); c.globalAlpha = 1; }
      });
      // spotlit order
      if (spot) {
        var pk = ((t - spot.t0) % 1400) / 1400;
        spot.list.forEach(function (i) {
          var st = seats[i];
          c.strokeStyle = col.text; c.lineWidth = 1.3; c.globalAlpha = 1; c.beginPath(); c.arc(st.x, st.y, 5.2, 0, 6.283); c.stroke();
          c.strokeStyle = col.accent; c.globalAlpha = 1 - pk; c.beginPath(); c.arc(st.x, st.y, 5.5 + pk * 9, 0, 6.283); c.stroke(); c.globalAlpha = 1;
        });
      }
      if (hover >= 0) { var hs = seats[hover]; c.strokeStyle = col.text; c.lineWidth = 1.2; c.beginPath(); c.arc(hs.x, hs.y, 5, 0, 6.283); c.stroke(); }
    }
    function roundRect(c, x, y, w, hh, r) { c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + hh, r); c.arcTo(x + w, y + hh, x, y + hh, r); c.arcTo(x, y + hh, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
    function shade(hex, amt) {
      var m = /^#?([\da-f]{6})$/i.exec(hex); if (!m) return hex; var n = parseInt(m[1], 16);
      var f = function (v) { return Math.max(0, Math.min(255, v - amt)); };
      return 'rgb(' + f(n >> 16) + ',' + f((n >> 8) & 255) + ',' + f(n & 255) + ')';
    }

    /* ---------- seat hover ---------- */
    function seatAt(ev) {
      var r = canvas.getBoundingClientRect(), x = (ev.clientX - r.left) / sc, y = (ev.clientY - r.top) / sc, best = -1, bd = 49;
      for (var i = 0; i < seats.length; i++) { var dx = seats[i].x - x, dy = seats[i].y - y, d = dx * dx + dy * dy; if (d < bd) { bd = d; best = i; } }
      return best;
    }
    function onMove(ev) {
      var i = seatAt(ev); if (i === hover) return; hover = i; dirty = true; kick();
      if (i < 0 || !P) { hallTip.classList.remove('is-on'); return; }
      var st = seats[i], o = P.sold[i] >= 0 && popAt[i] >= 0 && popAt[i] <= now() ? P.orders[P.sold[i]] : null;
      var where = st.tier === 'floor' ? st.sec + ' · Row ' + st.row + ' · Seat ' + st.num : 'Sec ' + st.sec + ' · Row ' + st.row + ' · Seat ' + st.num;
      var state = P.held[i] ? 'Held · side view' : o ? 'Sold to ' + o.name + ' · day ' + (Math.floor(o.t) + 1) : 'Available';
      hallTip.innerHTML = '<b>' + where + '</b><span>' + TIER_NAME[st.tier] + ' · ' + cur + data[show].prices[st.tier] + ' · ' + state + '</span>';
      hallTip.style.left = st.x * sc + 'px'; hallTip.style.top = st.y * sc + 'px'; hallTip.classList.add('is-on');
    }
    function onLeave() { hover = -1; hallTip.classList.remove('is-on'); dirty = true; kick(); }
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerleave', onLeave);
    canvas.addEventListener('pointerdown', onMove);

    /* ---------- KPIs, tiers, stats ---------- */
    var kEls = [0, 1, 2, 3].map(function (i) { return $('[data-kpi="' + i + '"]'); });
    function setLive(sold, gross, orders, L) {
      kEls[0].textContent = fmt(sold);
      kEls[1].textContent = money(gross);
      kEls[2].innerHTML = (P.sellable ? Math.round(sold / P.sellable * 1000) / 10 : 0).toFixed(1) + '<small style="font-size:14px;color:var(--encore-muted);margin-left:2px">%</small>';
      kEls[3].textContent = cur + (sold ? (gross / sold).toFixed(2) : '0.00');
      $('[data-stat="sold"] b').textContent = fmt(sold);
      $('[data-stat="open"] b').textContent = fmt(P.sellable - sold);
      $('[data-stat="orders"] b').textContent = fmt(orders);
      $('[data-en="orders"]').textContent = fmt(orders);
      var tier = L ? L.tier : P.tierSold;
      TIERS.forEach(function (tr) {
        var li = $('[data-tier="' + tr + '"]'); if (!li) return;
        var cap = P.tierCap[tr] || 1, v = tier[tr];
        li.querySelector('.en-tier-c').innerHTML = fmt(v) + '<small> / ' + fmt(cap) + '</small>';
        li.querySelector('.en-tier-bar i').style.width = (v / cap * 100) + '%';
        li.classList.toggle('is-hot', !!L && v < cap && v > 0 && rp && rp.k < rp.n && P.orders[Math.max(0, rp.k - 1)].tier === tr);
      });
    }
    function setDeltas() {
      var ev = data[show], prevNow = P.prevCum[P.D] || 1, d0 = P.count / prevNow - 1;
      var d = [d0, (1 + d0) * (1 + ev.priceDelta) - 1, (P.count - prevNow) / P.sellable * 100, ev.priceDelta];
      d.forEach(function (v, i) {
        var e = $('[data-delta="' + i + '"]'); e.className = 'en-delta ' + (v >= 0 ? 'up' : 'down');
        e.textContent = (v >= 0 ? '+' : '−') + (i === 2 ? Math.abs(v).toFixed(1) + ' pts' : Math.abs(v * 100).toFixed(1) + '%');
      });
      var subs = ['of ' + fmt(P.sellable), 'vs last show', 'vs last show', 'floor ' + cur + ev.prices.floor];
      subs.forEach(function (t, i) { $('[data-kpi-sub="' + i + '"]').textContent = t; });
    }
    function sparks() {
      var series = [P.cum, [], [], []], g = 0, sold = 0, k = 0;
      for (var d = 0; d <= P.D; d++) {
        while (k < P.orders.length && P.orders[k].t <= d) { g += P.orders[k].amt; sold += P.orders[k].seats.length; k++; }
        series[1].push(g); series[2].push(sold / P.sellable); series[3].push(sold ? g / sold : 0);
      }
      series.forEach(function (arr, i) {
        var pts = [], n = 12; for (var j = 0; j <= n; j++) pts.push(arr[Math.round(j / n * (arr.length - 1))]);
        if (i === 3) pts = pts.map(function (v, j) { return j === 0 ? pts[1] : v; });
        var mn = Math.min.apply(null, pts), mx = Math.max.apply(null, pts), sp = mx - mn || 1;
        var xy = pts.map(function (v, j) { return [j / n * 92, 27 - (v - mn) / sp * 23]; });
        var line = 'M' + xy.map(function (p) { return p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(' L');
        var L = $('[data-spark="' + i + '"]'), A = $('[data-sparka="' + i + '"]');
        L.setAttribute('d', line); A.setAttribute('d', line + ' L92 30 L0 30 Z');
        var len = L.getTotalLength ? L.getTotalLength() : 140;
        L.style.strokeDasharray = len; L.style.strokeDashoffset = len;
        tween(len, 0, 1100, function (v) { L.style.strokeDashoffset = v; }, eOut, i * 90);
      });
    }

    /* ---------- donut + cities ---------- */
    var donutSvg = $('.en-donut svg'), arcs = [], CH_COL = ['--encore-accent', '--encore-cyan', '--encore-gold', '--encore-peri'], donutFrom = null;
    function donut() {
      var ev = data[show], tot = sum(P.chCount) || 1, fr = P.chCount.map(function (v) { return v / tot; }), C = 2 * Math.PI * 68;
      while (arcs.length < fr.length) arcs.push(s('circle', { cx: 85, cy: 85, r: 68, fill: 'none', 'stroke-width': 16, 'stroke-linecap': 'butt', stroke: 'var(' + CH_COL[arcs.length % 4] + ')' }, donutSvg));
      var from = donutFrom || fr.map(function () { return 0; }); donutFrom = fr;
      tween(from, fr, 1100, function (v) {
        var acc = 0; v.forEach(function (f, i) { var len = Math.max(0, f * C - 3); arcs[i].setAttribute('stroke-dasharray', len + ' ' + C); arcs[i].setAttribute('stroke-dashoffset', -acc * C); acc += f; });
      }, function (t) { return spring(t); });
      var ul = $('[data-en="dlegend"]'); ul.innerHTML = '';
      ev.channels.forEach(function (c, i) { h('li', { html: '<i style="background:var(' + CH_COL[i % 4] + ')"></i>' + c[0] + '<b>' + Math.round(fr[i] * 100) + '%</b>' }, ul); });
      var cities = $('[data-en="cities"]'); cities.innerHTML = '';
      $('[data-en="citysub"]').textContent = 'share of buyers';
      var mx = Math.max.apply(null, ev.cities.map(function (c) { return c[1]; }));
      ev.cities.forEach(function (c, i) {
        var row = h('div', { class: 'en-city', html: '<span>' + c[0] + '</span><div class="en-city-bar"><i></i></div><b>' + Math.round(c[1] * 100) + '%</b>' }, cities);
        var bar = row.querySelector('i');
        timers.push(setTimeout(function () { bar.style.width = (c[1] / mx * 100) + '%'; }, 60 + i * 70));
      });
    }

    /* ---------- tiers list ---------- */
    function tiers() {
      var ul = $('[data-en="tiers"]'); ul.innerHTML = '';
      TIERS.forEach(function (tr) {
        h('li', { class: 'en-tier', 'data-tier': tr, style: '--en-c:var(--encore-tier-' + tr + ')',
          html: '<span class="en-tier-dot"></span><span class="en-tier-t" title="' + TIER_NAME[tr] + '">' + TIER_SHORT[tr] + '<small>' + cur + data[show].prices[tr] + '</small></span><span class="en-tier-c en-num"></span><span class="en-tier-bar"><i></i></span>' }, ul);
      });
    }

    /* ---------- sales velocity chart ---------- */
    var vSvg = $('.en-vchart svg'), vTip = $('.en-vchart .en-tip'), V = null;
    function drawVel() {
      if (!P) return;
      var w = vSvg.clientWidth, hh = vSvg.clientHeight; if (!w) return;
      vSvg.setAttribute('viewBox', '0 0 ' + w + ' ' + hh); vSvg.innerHTML = '';
      var pad = { l: 38, r: 12, t: 16, b: 24 }, cap = P.sellable, top = Math.ceil(cap * 1.08 / 100) * 100;
      var X = function (d) { return pad.l + d / P.D * (w - pad.l - pad.r); }, Y = function (v) { return hh - pad.b - v / top * (hh - pad.t - pad.b); };
      var defs = s('defs', {}, vSvg), gid = 'en-vg-' + Math.random().toString(36).slice(2, 7);
      var lg = s('linearGradient', { id: gid, x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
      s('stop', { offset: 0, 'stop-color': 'var(--encore-cyan)', 'stop-opacity': .32 }, lg); s('stop', { offset: 1, 'stop-color': 'var(--encore-cyan)', 'stop-opacity': 0 }, lg);
      var lg2 = s('linearGradient', { id: gid + 'l', x1: 0, y1: 0, x2: 1, y2: 0 }, defs);
      s('stop', { offset: 0, 'stop-color': 'var(--encore-accent)' }, lg2); s('stop', { offset: 1, 'stop-color': 'var(--encore-cyan)' }, lg2);
      var clip = s('clipPath', { id: gid + 'c' }, defs), clipR = s('rect', { x: 0, y: 0, width: X(0), height: hh }, clip);
      var grid = s('g', { class: 'en-grid' }, vSvg), axis = s('g', { class: 'en-axis' }, vSvg);
      for (var i = 0; i <= 4; i++) { var v = top / 4 * i; s('line', { x1: pad.l, x2: w - pad.r, y1: Y(v), y2: Y(v) }, grid); s('text', { x: pad.l - 8, y: Y(v) + 3.5, 'text-anchor': 'end', text: v >= 1000 ? (v / 1000).toFixed(1).replace('.0', '') + 'k' : v }, axis); }
      var ticks = [[0, 'On-sale']], wk = 7; for (var d = wk; d < P.D - 3; d += wk) ticks.push([d, 'Wk ' + (d / wk + 1)]); ticks.push([P.D, 'Today']);
      ticks = ticks.filter(function (tk, j) { return j === 0 || j === ticks.length - 1 || (X(tk[0]) - X(0) > 52 && X(P.D) - X(tk[0]) > 40); });
      var keep = [ticks[0]]; ticks.slice(1).forEach(function (tk, j, arr) { if (j === arr.length - 1 || X(tk[0]) - X(keep[keep.length - 1][0]) > 44) keep.push(tk); }); ticks = keep;
      ticks.forEach(function (tk, j) { s('text', { x: X(tk[0]), y: hh - 6, 'text-anchor': j === 0 ? 'start' : j === ticks.length - 1 ? 'end' : 'middle', text: tk[1] }, axis); });
      s('line', { class: 'en-cap', x1: pad.l, x2: w - pad.r, y1: Y(cap), y2: Y(cap) }, vSvg);
      s('text', { class: 'en-cap-tag', x: pad.l + 6, y: Y(cap) - 5, text: 'Capacity ' + fmt(cap) }, vSvg);
      var path = function (arr) { return 'M' + arr.map(function (v, d) { return X(d).toFixed(1) + ' ' + Y(v).toFixed(1); }).join(' L'); };
      s('path', { class: 'en-prev', d: path(P.prevCum) }, vSvg);
      var g = s('g', { 'clip-path': 'url(#' + gid + 'c)' }, vSvg);
      s('path', { d: path(P.cum) + ' L' + X(P.D) + ' ' + Y(0) + ' L' + X(0) + ' ' + Y(0) + ' Z', fill: 'url(#' + gid + ')' }, g);
      s('path', { class: 'en-line', d: path(P.cum), stroke: 'url(#' + gid + 'l)' }, g);
      var head = s('line', { class: 'en-head', y1: pad.t, y2: hh - pad.b }, vSvg);
      var halo = s('circle', { class: 'en-head-halo', r: 9 }, vSvg), dot = s('circle', { class: 'en-head-dot', r: 4.5 }, vSvg);
      var cross = s('line', { class: 'en-cross', y1: pad.t, y2: hh - pad.b }, vSvg), cdot = s('circle', { class: 'en-cross-dot', r: 4 }, vSvg);
      V = { X: X, Y: Y, clipR: clipR, head: head, halo: halo, dot: dot, cross: cross, cdot: cdot, pad: pad, w: w, hh: hh, day: V ? V.day : P.D };
      moveHead(rp ? V.day : P.D);
    }
    function cumAt(day) { var d = Math.floor(day), f = day - d; return d >= P.D ? P.cum[P.D] : lerp(P.cum[d], P.cum[d + 1], f); }
    function moveHead(day) {
      if (!V) return; V.day = day;
      var x = V.X(day), y = V.Y(cumAt(day));
      V.clipR.setAttribute('width', x + 3);
      V.head.setAttribute('x1', x); V.head.setAttribute('x2', x);
      V.dot.setAttribute('cx', x); V.dot.setAttribute('cy', y); V.halo.setAttribute('cx', x); V.halo.setAttribute('cy', y);
    }
    vSvg.addEventListener('pointermove', function (e) {
      if (!V || !P) return;
      var r = vSvg.getBoundingClientRect(), x = e.clientX - r.left, d = Math.round(c01((x - V.pad.l) / (V.w - V.pad.l - V.pad.r)) * P.D);
      var cx = V.X(d), cy = V.Y(P.cum[d]);
      V.cross.setAttribute('x1', cx); V.cross.setAttribute('x2', cx); V.cross.style.opacity = 1;
      V.cdot.setAttribute('cx', cx); V.cdot.setAttribute('cy', cy); V.cdot.style.opacity = 1;
      vTip.innerHTML = '<b>' + (d === 0 ? 'On-sale day' : 'Day ' + (d + 1)) + ' · ' + fmt(P.cum[d]) + ' sold</b><span>Last show: ' + fmt(P.prevCum[d]) + '</span>';
      vTip.style.left = cx + 'px'; vTip.style.top = cy + 'px'; vTip.classList.add('is-on');
    });
    vSvg.addEventListener('pointerleave', function () { if (!V) return; V.cross.style.opacity = 0; V.cdot.style.opacity = 0; vTip.classList.remove('is-on'); });

    /* ---------- daily bars ---------- */
    var dSvg = $('.en-dchart svg'), dLast = null;
    function drawDaily(animate) {
      if (!P) return;
      var w = dSvg.clientWidth, hh = dSvg.clientHeight; if (!w) return;
      dSvg.setAttribute('viewBox', '0 0 ' + w + ' ' + hh); dSvg.innerHTML = '';
      var vals = P.perDay.slice(-14), mx = Math.max.apply(null, vals) || 1, top = Math.ceil(mx * 1.18 / 10) * 10;
      var pad = { l: 30, r: 4, t: 14, b: 22 }, bw = (w - pad.l - pad.r) / 14, Y = function (v) { return hh - pad.b - v / top * (hh - pad.t - pad.b); };
      var grid = s('g', { class: 'en-grid' }, dSvg), axis = s('g', { class: 'en-axis' }, dSvg);
      for (var i = 0; i <= 3; i++) { var v = Math.round(top / 3 * i); s('line', { x1: pad.l, x2: w - pad.r, y1: Y(v), y2: Y(v) }, grid); s('text', { x: pad.l - 7, y: Y(v) + 3.5, 'text-anchor': 'end', text: v }, axis); }
      var DOW = ['M', 'T', 'W', 'T', 'F', 'S', 'S'], defs = s('defs', {}, dSvg), gid = 'en-dg-' + Math.random().toString(36).slice(2, 7);
      var lg = s('linearGradient', { id: gid, x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
      s('stop', { offset: 0, 'stop-color': 'var(--encore-cyan)' }, lg); s('stop', { offset: 1, 'stop-color': 'var(--encore-accent)' }, lg);
      var best = vals.indexOf(mx), bars = [];
      vals.forEach(function (v, j) {
        var x = pad.l + j * bw, dow = (j + 2) % 7, wkend = dow >= 4;
        if (wkend && dow === 4) s('rect', { class: 'en-bar-wk', x: x, y: pad.t, width: bw * 3, height: hh - pad.t - pad.b, rx: 6 }, dSvg);
        s('text', { x: x + bw / 2, y: hh - 6, 'text-anchor': 'middle', text: DOW[dow] }, axis);
        var b = s('rect', { x: x + bw * .2, width: bw * .6, rx: Math.min(4, bw * .2), fill: j === best ? 'var(--encore-gold)' : 'url(#' + gid + ')', y: Y(0), height: 0 }, dSvg);
        bars.push([b, v]);
        if (j === best) s('text', { class: 'en-bar-val', x: x + bw / 2, y: Y(v) - 6, text: v }, dSvg);
      });
      var from = animate === false || !dLast ? null : dLast;
      bars.forEach(function (bv, j) {
        var b = bv[0], v = bv[1], f0 = from && from[j] != null ? from[j] : 0;
        var apply = function (val) { b.setAttribute('y', Y(Math.max(0, val))); b.setAttribute('height', Math.max(0, Y(0) - Y(Math.max(0, val)))); };
        if (animate === false) apply(v); else tween(f0, v, 900, apply, spring, j * 45);
      });
      dLast = vals;
      var dow = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
      $('[data-en="best"]').textContent = dow[(best + 2) % 7] + ' · ' + mx;
      $('[data-en="avg"]').textContent = Math.round(sum(vals) / 14);
    }

    /* ---------- orders table + upcoming shows ---------- */
    function seatLabel(o) {
      var a = seats[o.seats[0]], b = seats[o.seats[o.seats.length - 1]];
      var where = a.tier === 'floor' ? a.sec + ' · Row ' + a.row : 'Sec ' + a.sec + ' · Row ' + a.row;
      return where + '<small>' + (o.seats.length > 1 ? 'Seats ' + a.num + '–' + b.num : 'Seat ' + a.num) + ' · ' + o.seats.length + ' ticket' + (o.seats.length > 1 ? 's' : '') + '</small>';
    }
    function table() {
      var tb = $('.en-table tbody'); tb.innerHTML = '';
      var list = P.orders.slice(-7).reverse(), ev = data[show];
      list.forEach(function (o, j) {
        var ini = o.name.split(' ').map(function (p) { return p[0]; }).join('');
        var ago = Math.max(1, Math.round((P.D - o.t) * 24));
        var tr = h('tr', { style: 'animation-delay:' + (j * 50) + 'ms',
          html: '<td><button class="en-who" type="button"><span class="en-ava" style="background:' + o.ava + '">' + ini + '</span><span><b>' + o.name + '</b><small>' + (ago < 24 ? ago + 'h ago' : Math.round(ago / 24) + 'd ago') + '</small></span></button></td>' +
            '<td class="en-seats">' + seatLabel(o) + '</td><td><span class="en-tag" style="--en-c:var(--encore-tier-' + o.tier + ')">' + TIER_NAME[o.tier] + '</span></td>' +
            '<td>' + ev.channels[o.ch][0] + '</td><td class="en-amt en-num">' + cur + fmt(o.amt) + '</td><td><span class="en-status ' + o.status + '">' + (o.status === 'paid' ? 'Paid' : 'Pending') + '</span></td>' }, tb);
        tr.querySelector('button').addEventListener('click', function () { spotlight(o, tr); });
      });
      $('[data-en="pill"]').textContent = P.orders.filter(function (o) { return o.status === 'pend'; }).length || P.orders.length % 9 + 3;
    }
    function spotlight(o, tr) {
      var on = !(spot && spot.order === o);
      $$('.en-table tbody tr').forEach(function (r) { r.classList.remove('is-spot'); });
      if (!on) { spot = null; dirty = true; kick(); return; }
      var set = {}; o.seats.forEach(function (i) { set[i] = 1; if (popAt[i] < 0) popAt[i] = now() - 2000; });
      spot = { order: o, list: o.seats, set: set, t0: now() }; tr.classList.add('is-spot');
      var wrap = $('.en-hall-wrap'), r = wrap.getBoundingClientRect();
      if (r.top < 0 || r.bottom > (global.innerHeight || 0)) wrap.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'center' });
      live.textContent = o.name + ' · ' + o.seats.length + ' seat' + (o.seats.length > 1 ? 's' : '');
      kick();
    }
    function shows() {
      var ul = $('[data-en="shows"]'); ul.innerHTML = '';
      var list = data.map(function (ev, i) { var p = getPlan(i); return { i: i, name: ev.name, act: ev.act, dd: ev.dd, mon: ev.mon, sold: p.count / p.sellable, n: p.count }; })
        .concat(EXTRA_SHOWS.map(function (x) { return { i: -1, name: x.name, act: x.act, dd: x.dd, mon: x.mon, sold: x.sold, n: Math.round(x.sold * 880) }; }));
      var order = { Dec: 0, Jan: 1, Feb: 2 };
      list.sort(function (a, b) { return (order[a.mon] - order[b.mon]) || a.dd - b.dd; });
      list.forEach(function (x, j) {
        var full = x.sold >= .999;
        var li = h('li', { class: 'en-show' + (x.i === show ? ' is-on' : ''), style: 'animation-delay:' + (j * 60) + 'ms',
          html: '<span class="en-date"><small>' + x.mon + '</small><b>' + x.dd + '</b></span><div class="en-show-t">' + (x.i >= 0 ? '<button type="button">' + x.name + '</button>' : '<b>' + x.name + '</b>') +
            '<small>' + x.act + '</small><div class="en-show-bar"><i class="' + (full ? 'full' : '') + '" style="width:' + (x.sold * 100) + '%"></i></div></div><span class="en-show-n' + (full ? ' full' : '') + '">' + (full ? 'Sold out' : Math.round(x.sold * 100) + '%') + '</span>' }, ul);
        if (x.i >= 0) li.querySelector('button').addEventListener('click', function () { setShow(x.i); });
      });
      $('[data-en="upcoming"]').textContent = fmt(sum(list.map(function (x) { return x.n; })));
    }

    /* ---------- top bar ---------- */
    var seg = $('.en-seg'), thumb = $('.en-seg-thumb'), btns = data.map(function (ev, i) {
      var b = h('button', { type: 'button', 'data-show': i, 'aria-pressed': 'false', text: ev.short }, seg);
      b.addEventListener('click', function () { setShow(i); });
      return b;
    });
    function moveThumb() {
      var b = btns[show]; if (!b) return;
      thumb.style.width = b.offsetWidth + 'px'; thumb.style.transform = 'translateX(' + b.offsetLeft + 'px)';
    }
    var themeBtn = $('[data-en="theme"]');
    function setTheme(t) {
      root.setAttribute('data-theme', t); themeBtn.innerHTML = t === 'light' ? MOON : SUN;
      themeBtn.setAttribute('aria-label', t === 'light' ? 'Switch to dark theme' : 'Switch to light theme');
      timers.push(setTimeout(function () { readColors(); kick(); }, 20));
      readColors(); kick();
    }
    themeBtn.addEventListener('click', function () { setTheme(root.getAttribute('data-theme') === 'light' ? 'dark' : 'light'); });
    $('[data-en="play"]').addEventListener('click', function () { play(); });
    var menu = $('[data-en="menu"]');
    menu.addEventListener('click', function () { var o = root.classList.toggle('nav-open'); menu.setAttribute('aria-expanded', o); });
    $('.en-scrim').addEventListener('click', function () { root.classList.remove('nav-open'); menu.setAttribute('aria-expanded', 'false'); });

    function sidebar() {
      var ev = data[show], b = $('[data-en="bulbs"]'); b.innerHTML = '';
      $('[data-en="doors"]').textContent = ev.daysOut + (ev.daysOut === 1 ? ' day' : ' days');
      for (var i = 0; i < 10; i++) { var bi = h('i', {}, b); if (i < 10 - Math.min(10, Math.round(ev.daysOut / 2))) (function (el, d) { timers.push(setTimeout(function () { el.classList.add('on'); }, d)); })(bi, 80 + i * 70); }
      $('[data-en="doorsub"]').textContent = ev.wd + ' ' + ev.dd + ' ' + ev.mon + ' · ' + ev.time;
    }

    function setShow(i, quiet) {
      i = ((i % data.length) + data.length) % data.length;
      var ev = data[i]; show = i; P = getPlan(i);
      btns.forEach(function (b, j) { b.setAttribute('aria-pressed', j === i ? 'true' : 'false'); });
      moveThumb();
      $('[data-en="sub"]').textContent = ev.name + ' · ' + ev.act + ' · ' + ev.wd + ' ' + ev.dd + ' ' + ev.mon;
      $('[data-en="halltitle"]').textContent = 'The house · ' + ev.short;
      $('[data-en="velsub"]').textContent = 'Tickets sold over ' + P.D + ' days on sale';
      canvas.setAttribute('aria-label', 'Seat map for ' + ev.name + ': ' + P.count + ' of ' + P.sellable + ' seats sold, ' + P.heldCount + ' held');
      $('[data-stat="held"] b').textContent = fmt(P.heldCount);
      tiers(); donut(); drawVel(); drawDaily(); table(); shows(); sidebar(); sparks(); setDeltas();
      if (quiet) { var t = now(); P.orders.forEach(function (o) { o.seats.forEach(function (s2) { popAt[s2] = t - 5000; }); }); finish(t, true); }
      else play();
      dirty = true; kick();
    }

    // build
    setTheme(root.getAttribute('data-theme') || 'dark');
    var ro = global.ResizeObserver ? new ResizeObserver(function () { resize(); moveThumb(); }) : null;
    if (ro) ro.observe(canvas), ro.observe($('.en-vchart')), ro.observe($('.en-dchart')); else global.addEventListener('resize', resize);
    resize();
    setShow(opts.start || 0, opts.autoplay === false);
    timers.push(setTimeout(moveThumb, 60));

    return {
      setShow: function (i) { setShow(i); },
      next: function () { setShow(show + 1); },
      prev: function () { setShow(show - 1); },
      play: play,
      setTheme: setTheme,
      get show() { return show; },
      data: data,
      destroy: function () {
        destroyed = true; cancelAnimationFrame(raf); timers.forEach(clearTimeout); if (ro) ro.disconnect();
        canvas.removeEventListener('pointermove', onMove); canvas.removeEventListener('pointerleave', onLeave);
      }
    };
  }

  function auto() { Array.prototype.forEach.call(document.querySelectorAll('[data-encore]:not([data-encore-manual])'), function (e) { mount(e); }); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', auto); else auto();
  global.Encore = { mount: mount, data: DATA };
})(window);
