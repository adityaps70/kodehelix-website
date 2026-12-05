/* Tether: date range picker where a glowing ribbon runs from check-in to check-out,
   wrapping week to week and lighting each night as it passes.
   Kodehelix UI · kodehelix.in · plain JS, zero dependencies.
   Tether.mount(el, options) -> controller. Auto-mounts [data-tether] unless data-tether-manual is set. */
(function () {
  'use strict';
  var uid = 0;
  var mq = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  function reduced() { return !!(mq && mq.matches); }
  function now() { return performance.now(); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function make(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; }
  var inOut = function (t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  var outCubic = function (t) { return 1 - Math.pow(1 - t, 3); };

  /* ---- dates (local, midnight) ---- */
  var DAY = 864e5;
  function day(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  function parse(v) {
    if (v == null || v === '') return null;
    if (v instanceof Date) return day(v);
    if (v === 'today') return day(new Date());
    var m = String(v).match(/^(\d{4})-(\d{1,2})(?:-(\d{1,2}))?/);
    return m ? new Date(+m[1], +m[2] - 1, +(m[3] || 1)) : null;
  }
  function key(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function add(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
  function diff(a, b) { return Math.round((day(b) - day(a)) / DAY); }
  function same(a, b) { return !!a && !!b && diff(a, b) === 0; }

  var ICON = {
    prev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 6l-6 6 6 6"/></svg>',
    next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 6l6 6-6 6"/></svg>',
    link: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="2.2"/><circle cx="19" cy="12" r="2.2"/><path d="M7.2 12h9.6"/></svg>'
  };

  /* ---- rolling digits ---- */
  function Roll(host) {
    var wrap = make('span', 'tether-roll'), sr = make('span', 'tether__sr');
    wrap.setAttribute('aria-hidden', 'true'); host.textContent = ''; host.append(wrap, sr);
    var cols = [];
    function col() {
      var c = make('span', 'tether-roll__col'), s = make('span', 'tether-roll__strip');
      for (var i = 0; i < 10; i++) s.appendChild(make('span', '', String(i)));
      c.appendChild(s); return { el: c, s: s, d: 0 };
    }
    return function (str) {
      str = String(str);
      sr.textContent = str;
      // rebuild layout when the shape changes, keeping digit columns from the right
      var shape = str.replace(/\d/g, '0');
      if (wrap._shape !== shape) {
        var old = cols.filter(function (c) { return c.s; }).reverse(), oi = 0;
        wrap.textContent = ''; cols = [];
        for (var i = str.length - 1; i >= 0; i--) {
          var ch = str[i];
          if (/\d/.test(ch)) { var c = old[oi++] || col(); cols.unshift(c); }
          else cols.unshift({ el: make('span', '', ch) });
        }
        cols.forEach(function (c) { wrap.appendChild(c.el); });
        wrap._shape = shape;
      }
      for (var j = 0; j < str.length; j++) {
        var c2 = cols[j];
        if (c2 && c2.s) { var d = +str[j]; c2.d = d; c2.s.style.transform = 'translateY(' + (-1.15 * d) + 'em)'; }
      }
    };
  }

  function mount(root, opts) {
    if (!root) throw new Error('Tether.mount: element not found');
    if (root._tether) return root._tether;
    opts = opts || {};
    var id = 'tether' + (++uid);
    var locale = opts.locale || undefined;
    var weekStart = opts.weekStart == null ? 1 : +opts.weekStart;
    var min = parse(opts.min), max = parse(opts.max);
    var minNights = opts.minNights || 1, maxNights = opts.maxNights || 0;
    var rate = typeof opts.rate === 'function' ? opts.rate : typeof opts.rate === 'number' ? function () { return opts.rate; } : null;
    var cur = opts.currency == null ? '$' : opts.currency;
    var labels = { start: opts.startLabel || 'Check-in', end: opts.endLabel || 'Check-out', nights: opts.nightsLabel || 'nights', total: opts.totalLabel || 'Total' };
    var disabledFn = typeof opts.disabled === 'function' ? opts.disabled : null;
    var disabledSet = {};
    if (Array.isArray(opts.disabled)) opts.disabled.forEach(function (d) { var p = parse(d); if (p) disabledSet[key(p)] = 1; });

    var start = parse(opts.start), end = parse(opts.end);
    if (start && end && diff(start, end) < 1) end = null;
    var phase = start && !end ? 'end' : 'start';
    var view = parse(opts.month) || start || min || day(new Date());
    view = new Date(view.getFullYear(), view.getMonth(), 1);
    var focusD = start || (min && min > view ? min : view);
    var hoverD = null, editing = null;

    /* ---- DOM ---- */
    root.classList.add('tether');
    root.classList.toggle('no-rate', !rate);
    root.setAttribute('role', 'group');
    root.setAttribute('aria-label', opts.label || 'Choose dates');
    root.innerHTML = '';
    var sum = make('div', 'tether__sum');
    var fS = make('button', 'tether__field', '<small>' + labels.start + '</small><b>Add date</b>');
    var fE = make('button', 'tether__field', '<small>' + labels.end + '</small><b>Add date</b>');
    fS.type = fE.type = 'button';
    var link = make('span', 'tether__link', ICON.link);
    var nights = make('div', 'tether__nights', '<b></b><small>' + labels.nights + '</small>');
    sum.append(fS, link, fE, nights);
    var head = make('div', 'tether__head');
    var monthEl = make('div', 'tether__month');
    monthEl.id = id + '-m';
    var nav = make('div', 'tether__nav');
    var bPrev = make('button', 'tether__navbtn', ICON.prev), bNext = make('button', 'tether__navbtn', ICON.next);
    bPrev.type = bNext.type = 'button';
    bPrev.setAttribute('aria-label', 'Previous month'); bNext.setAttribute('aria-label', 'Next month');
    nav.append(bPrev, bNext);
    head.append(monthEl, nav);
    var dow = make('div', 'tether__dow');
    dow.setAttribute('aria-hidden', 'true');
    var wrap = make('div', 'tether__wrap');
    var cv = make('canvas', 'tether__canvas');
    cv.setAttribute('aria-hidden', 'true');
    var grid = make('div', 'tether__grid');
    grid.setAttribute('role', 'grid');
    grid.setAttribute('aria-labelledby', id + '-m');
    wrap.append(cv, grid);
    var foot = make('div', 'tether__foot');
    var total = make('div', 'tether__total', '<small>' + labels.total + '</small><b></b>');
    var btns = make('div', 'tether__btns');
    var bClear = make('button', 'tether__clear', opts.clearLabel || 'Clear');
    bClear.type = 'button';
    btns.appendChild(bClear);
    var bGo = null;
    if (opts.action) { bGo = make('button', 'tether__go', opts.action); bGo.type = 'button'; btns.appendChild(bGo); }
    foot.append(rate ? total : make('span'), btns);
    var live = make('div', 'tether__sr');
    live.setAttribute('aria-live', 'polite');
    root.append(sum, head, dow, wrap, foot, live);

    var rollN = Roll(nights.querySelector('b'));
    var totalB = total.querySelector('b');
    var rollT = Roll(totalB);
    var perNight = make('em');
    rollN(0);

    var fmtDay = new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric', month: 'short' });
    var fmtLong = new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    var fmtMonth = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' });
    var fmtDow = new Intl.DateTimeFormat(locale, { weekday: 'short' });
    for (var w = 0; w < 7; w++) {
      var dd = new Date(2024, 0, 1 + ((weekStart + w + 6) % 7)); // 2024-01-01 is a Monday
      dow.appendChild(make('span', '', fmtDow.format(dd).slice(0, 2)));
    }

    /* ---- state for cells ---- */
    var cells = [], win0 = null; // 42 cells, win0 = first date shown
    function isDisabled(d) {
      if (min && d < min) return true;
      if (max && d > max) return true;
      if (disabledSet[key(d)]) return true;
      return !!(disabledFn && disabledFn(d));
    }
    function money(n) { return cur + Math.round(n).toLocaleString(locale); }

    function renderGrid(dir) {
      monthEl.innerHTML = '';
      var ms = make('span', dir ? (dir < 0 ? 'is-in-l' : 'is-in-r') : '', fmtMonth.format(view));
      monthEl.appendChild(ms);
      var off = (view.getDay() - weekStart + 7) % 7;
      win0 = add(view, -off);
      grid.innerHTML = '';
      cells = [];
      var today = day(new Date());
      for (var r = 0; r < 6; r++) {
        var row = make('div', 'tether__row'); row.setAttribute('role', 'row');
        for (var c = 0; c < 7; c++) {
          var d = add(win0, r * 7 + c);
          var cell = make('div', 'tether__cell'); cell.setAttribute('role', 'gridcell');
          var b = make('button', 'tether__day');
          b.type = 'button';
          b.tabIndex = -1;
          b.dataset.date = key(d);
          var price = rate ? rate(d) : null;
          b.innerHTML = '<span class="n">' + d.getDate() + '</span>' + (rate ? '<span class="p">' + (price == null ? '&nbsp;' : money(price)) + '</span>' : '');
          if (d.getMonth() !== view.getMonth()) b.classList.add('is-out');
          if (same(d, today)) b.classList.add('is-today');
          var dis = isDisabled(d);
          if (dis) { b.classList.add('is-dis'); b.setAttribute('aria-disabled', 'true'); }
          b.setAttribute('aria-label', fmtLong.format(d) + (price != null && !dis ? ', ' + money(price) + ' per night' : '') + (dis ? ', unavailable' : ''));
          cell.appendChild(b); row.appendChild(cell);
          cells.push({ d: d, b: b, cell: cell });
        }
        grid.appendChild(row);
      }
      setRoving();
      if (dir) { wrap.classList.remove('is-in-l', 'is-in-r'); void wrap.offsetWidth; wrap.classList.add(dir < 0 ? 'is-in-l' : 'is-in-r'); }
      layout();
      paintStatic();
    }
    function idxOf(d) { return d ? diff(win0, d) : -1; }
    function setRoving() {
      var i = clamp(idxOf(focusD), 0, 41);
      cells.forEach(function (c, j) { c.b.tabIndex = j === i ? 0 : -1; });
    }

    /* ---- geometry ---- */
    var W = 0, H = 0, dpr = 1, ctx = cv.getContext('2d'), band = 38, colA = [59, 91, 255], colB = [34, 195, 238];
    function hex(s, fb) {
      s = (s || '').trim(); var m = s.match(/^#([0-9a-f]{6})$/i);
      if (!m) return fb; var n = parseInt(m[1], 16); return [n >> 16 & 255, n >> 8 & 255, n & 255];
    }
    function layout() {
      var cs = getComputedStyle(root);
      colA = hex(cs.getPropertyValue('--tether-a'), colA);
      colB = hex(cs.getPropertyValue('--tether-b'), colB);
      W = wrap.offsetWidth; H = wrap.offsetHeight;
      if (!W || !cells.length) return;
      var sc = wrap.getBoundingClientRect().width / W || 1;
      dpr = clamp((window.devicePixelRatio || 1) * sc, 1, 3);
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      var c0 = cells[0].cell;
      band = Math.min(parseFloat(cs.getPropertyValue('--tether-band')) || 38, c0.offsetHeight - 6, c0.offsetWidth - 4);
      cells.forEach(function (c) {
        var e = c.cell;
        c.x = e.offsetLeft + grid.offsetLeft; c.y = e.offsetTop + grid.offsetTop; c.w = e.offsetWidth; c.h = e.offsetHeight;
        c.cx = c.x + c.w / 2; c.cy = c.y + c.h / 2;
      });
      if (P) { var pv = P.preview; P = pv ? path(start, hoverD) : start && end ? path(start, end) : null; if (P && pv) P.preview = true; }
    }
    // path through the visible part of [a, b] in reading order: one band per week row
    function path(a, b) {
      var ia = idxOf(a), ib = idxOf(b);
      if (ib < 0 || ia > 41) return null;
      var openL = ia < 0, openR = ib > 41;
      ia = clamp(ia, 0, 41); ib = clamp(ib, 0, 41);
      var segs = [], L = 0, pos = {};
      for (var r = Math.floor(ia / 7); r <= Math.floor(ib / 7); r++) {
        var i0 = Math.max(ia, r * 7), i1 = Math.min(ib, r * 7 + 6);
        var capL = i0 === ia && !openL, capR = i1 === ib && !openR;
        var x0 = capL ? cells[i0].cx : 0, x1 = capR ? cells[i1].cx : W;
        var s = { x0: x0, x1: x1, y: cells[i0].cy, capL: capL, capR: capR, len: Math.max(0, x1 - x0), at: L };
        for (var i = i0; i <= i1; i++) pos[i] = L + (cells[i].cx - x0);
        segs.push(s); L += s.len;
      }
      return { segs: segs, L: L, pos: pos, ia: ia, ib: ib, openL: openL, openR: openR };
    }
    function mix(t, a) {
      t = clamp(t, 0, 1);
      return 'rgba(' + Math.round(colA[0] + (colB[0] - colA[0]) * t) + ',' + Math.round(colA[1] + (colB[1] - colA[1]) * t) + ',' +
        Math.round(colA[2] + (colB[2] - colA[2]) * t) + ',' + a + ')';
    }

    /* ---- drawing ---- */
    var P = null, drawn = 0, anim = null, sweep = -1, sweepT = 0, parts = [], rings = [], raf = 0, lit = -1;
    function pill(x0, x1, y, r, capL, capR) {
      ctx.beginPath();
      var a = capL ? x0 : x0, b = capR ? x1 : x1;
      if (capL) ctx.arc(a, y, r, Math.PI / 2, Math.PI * 1.5); else { ctx.moveTo(a, y + r); ctx.lineTo(a, y - r); }
      if (capR) ctx.arc(b, y, r, -Math.PI / 2, Math.PI / 2); else { ctx.lineTo(b, y - r); ctx.lineTo(b, y + r); }
      ctx.closePath();
    }
    function drawBand(p, upto, alpha, preview) {
      var r = band / 2, FADE = 22;
      p.segs.forEach(function (s) {
        if (upto <= s.at && !(s.len === 0 && upto >= s.at)) return;
        var vis = Math.min(s.len, upto - s.at), full = vis >= s.len - .01;
        var xa = s.x0, xb = s.x0 + vis;
        var capR = full ? s.capR : true;
        if (full && !s.capR) xb = s.x1;
        var ex0 = s.capL ? xa - r : xa, ex1 = capR ? xb + r : xb;
        var g = ctx.createLinearGradient(ex0, 0, ex1, 0), span = ex1 - ex0 || 1;
        var t0 = s.at / (p.L || 1), t1 = (s.at + vis) / (p.L || 1);
        var f = Math.min(.45, FADE / span);
        g.addColorStop(0, mix(t0, s.capL ? alpha : 0));
        g.addColorStop(f, mix(t0 + (t1 - t0) * f, alpha));
        g.addColorStop(1 - f, mix(t1 - (t1 - t0) * f, alpha));
        g.addColorStop(1, mix(t1, (!full || s.capR) ? alpha : 0));
        pill(xa, xb, s.y, r, s.capL, capR);
        ctx.fillStyle = g; ctx.fill();
        if (!preview) {
          // thin top highlight
          ctx.save(); ctx.clip();
          ctx.fillStyle = 'rgba(255,255,255,' + (alpha * .28) + ')';
          var hx0 = s.capL ? xa - r : xa + FADE, hx1 = capR ? xb + r : xb - FADE;
          if (hx1 > hx0) ctx.fillRect(hx0, s.y - r, hx1 - hx0, 1.5);
          ctx.restore();
        }
      });
    }
    function at(p, d) {
      for (var i = p.segs.length - 1; i >= 0; i--) { var s = p.segs[i]; if (d >= s.at) return { x: s.x0 + Math.min(s.len, d - s.at), y: s.y, s: s }; }
      return { x: p.segs[0].x0, y: p.segs[0].y, s: p.segs[0] };
    }
    function glowWindow(p, center, width, alpha, sym) {
      var r = band / 2;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      p.segs.forEach(function (s) {
        var a = Math.max(s.at, center - width), b = Math.min(s.at + s.len, center + (sym ? width : 4));
        if (b <= a) return;
        var xa = s.x0 + (a - s.at), xb = s.x0 + (b - s.at);
        var g = ctx.createLinearGradient(s.x0 + (center - width - s.at), 0, s.x0 + (center + (sym ? width : 0) - s.at), 0);
        g.addColorStop(0, 'rgba(160,225,255,0)');
        if (sym) { g.addColorStop(.5, 'rgba(200,240,255,' + alpha + ')'); g.addColorStop(1, 'rgba(160,225,255,0)'); }
        else g.addColorStop(1, 'rgba(190,236,255,' + alpha + ')');
        ctx.fillStyle = g;
        ctx.fillRect(xa, s.y - r + 1, xb - xa, band - 2);
      });
      ctx.restore();
    }
    function frame() {
      raf = 0;
      var t = now();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      var busy = false;
      if (P && P.preview) drawBand(P, P.L, .14, true);
      else if (P) {
        if (anim) {
          var k = clamp((t - anim.t0) / anim.dur, 0, 1);
          drawn = P.L * inOut(k);
          busy = true;
          updateLit(drawn);
          if (k >= 1) { anim = null; arrive(); }
        }
        drawBand(P, drawn, .42, false);
        if (anim || (drawn < P.L)) {
          var h = at(P, drawn);
          glowWindow(P, drawn, 110, .55);
          drawHead(h.x, h.y);
          if (!reduced() && Math.random() < .9) for (var n = 0; n < 2; n++) parts.push({ x: h.x, y: h.y + (Math.random() - .5) * band * .6, vx: -20 - Math.random() * 60, vy: (Math.random() - .5) * 40, t0: t, life: 380 + Math.random() * 380, r: .8 + Math.random() * 1.6 });
        }
        if (sweep >= 0) {
          var sk = clamp((t - sweepT) / 760, 0, 1);
          glowWindow(P, -90 + (P.L + 180) * outCubic(sk), 90, .45 * (1 - sk * .5), true);
          if (sk >= 1) sweep = -1; else busy = true;
        }
      }
      // particles
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      parts = parts.filter(function (q) {
        var a = (t - q.t0) / q.life; if (a >= 1) return false;
        var dt = (t - q.t0) / 1000;
        ctx.fillStyle = 'rgba(170,232,255,' + (1 - a) * .9 + ')';
        ctx.beginPath(); ctx.arc(q.x + q.vx * dt, q.y + q.vy * dt, q.r * (1 - a * .5), 0, 7); ctx.fill();
        return true;
      });
      rings = rings.filter(function (q) {
        var a = (t - q.t0) / 620; if (a >= 1) return false;
        var e = outCubic(a);
        ctx.strokeStyle = 'rgba(120,215,255,' + (1 - a) * .8 + ')';
        ctx.lineWidth = 2.2 * (1 - a) + .4;
        ctx.beginPath(); ctx.arc(q.x, q.y, band / 2 + e * band * .9, 0, 7); ctx.stroke();
        return true;
      });
      ctx.restore();
      if (busy || parts.length || rings.length) raf = requestAnimationFrame(frame);
    }
    function drawHead(x, y) {
      var r = band * .62;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      var g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(255,255,255,.95)');
      g.addColorStop(.25, 'rgba(170,236,255,.75)');
      g.addColorStop(1, 'rgba(34,195,238,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
      ctx.restore();
    }
    function kick() { if (!raf) raf = requestAnimationFrame(frame); }
    function ring(i) { if (i >= 0 && i <= 41 && !reduced()) { rings.push({ x: cells[i].cx, y: cells[i].cy, t0: now() }); kick(); } }

    function updateLit(d) {
      if (!P) return;
      var n = -1;
      for (var i = P.ia; i <= P.ib; i++) {
        var on = P.pos[i] <= d + .5;
        var b = cells[i].b;
        if (on && !b.classList.contains('is-lit')) {
          b.classList.add('is-lit');
          if (anim && i !== idxOf(start)) { b.classList.remove('is-pop'); void b.offsetWidth; b.classList.add('is-pop'); }
        }
        if (on) n = i;
      }
      if (n !== lit) {
        lit = n;
        // nights so far = lit nights from start to the head (not counting the check-out day until arrival)
        var upto = add(win0, n);
        var nn = clamp(diff(start, upto), 0, diff(start, end));
        if (anim) showCount(nn, add(start, nn));
      }
    }
    function arrive() {
      var ie = idxOf(end);
      if (ie >= 0 && ie <= 41) { cells[ie].b.classList.add('is-end'); ring(ie); }
      drawn = P.L;
      showCount(diff(start, end), end);
      root.classList.add('is-linked');
      sweep = 0; sweepT = now();
      if (bGo) bGo.disabled = false;
      if (opts.onSettle) opts.onSettle(value());
    }

    function paintStatic() {
      cells.forEach(function (c) { c.b.classList.remove('is-start', 'is-end', 'is-lit', 'is-pop', 'is-hover'); });
      var is = idxOf(start), ie = idxOf(end);
      if (start && is >= 0 && is <= 41) cells[is].b.classList.add('is-start');
      P = null;
      if (start && end) {
        if (anim) { anim = null; sweep = -1; }
        root.classList.add('is-linked');
        if (bGo) bGo.disabled = false;
        showCount(diff(start, end), end);
        P = path(start, end);
        if (P) {
          drawn = P.L;
          for (var i = P.ia; i <= P.ib; i++) cells[i].b.classList.add('is-lit');
          if (ie >= 0 && ie <= 41) cells[ie].b.classList.add('is-end');
        }
      } else if (start && hoverD && hoverD > start) {
        P = path(start, hoverD);
        if (P) P.preview = true;
        var ih = idxOf(hoverD); if (ih >= 0 && ih <= 41) cells[ih].b.classList.add('is-hover');
      }
      cells.forEach(function (c) { c.cell.setAttribute('aria-selected', String(!!(start && end && c.d >= start && c.d <= end) || same(c.d, start))); });
      kick();
    }

    /* ---- summary ---- */
    function setField(f, d) {
      var b = f.querySelector('b');
      var txt = d ? fmtDay.format(d) : 'Add date';
      if (b.textContent !== txt) { b.textContent = txt; b.classList.remove('is-new'); void b.offsetWidth; if (d) b.classList.add('is-new'); }
      f.classList.toggle('has-val', !!d);
    }
    function sumRate(a, b) { var t = 0; for (var d = a; d < b; d = add(d, 1)) t += +(rate(d) || 0); return t; }
    function showCount(n, upto) {
      rollN(n);
      if (rate) {
        rollT(money(n > 0 ? sumRate(start, upto) : 0));
        if (!perNight.parentNode) totalB.appendChild(perNight);
        perNight.textContent = n > 0 ? n + ' × ' + (opts.nightWord || 'night') + (n > 1 ? 's' : '') : '';
      }
    }
    function summary() {
      setField(fS, start); setField(fE, end);
      fS.classList.toggle('is-active', phase === 'start' && (!end || editing === 'start'));
      fE.classList.toggle('is-active', phase === 'end');
      if (!(start && end)) { root.classList.remove('is-linked'); showCount(0, start); }
      if (bGo) bGo.disabled = !(start && end);
    }

    /* ---- selection ---- */
    function blocked(a, b) { for (var d = add(a, 1); d < b; d = add(d, 1)) if (isDisabled(d)) return true; return false; }
    function say(s) { live.textContent = s; }
    function shake(i) { if (i < 0 || i > 41) return; var b = cells[i].b; b.classList.remove('is-shake'); void b.offsetWidth; b.classList.add('is-shake'); }
    function pick(d) {
      d = parse(d);
      if (!d) return;
      if (isDisabled(d)) { shake(idxOf(d)); say('That date is unavailable.'); return; }
      if (phase === 'start' || !start || d <= start) return setStart(d);
      setRange(start, d);
    }
    function setStart(d) {
      d = parse(d);
      start = d; end = null; phase = 'end'; hoverD = null; editing = null; anim = null; sweep = -1; lit = -1;
      focusD = d;
      ensureVisible(d);
      paintStatic();
      ring(idxOf(d));
      summary();
      say(labels.start + ' ' + fmtLong.format(d) + '. Now choose ' + labels.end.toLowerCase() + '.');
      if (opts.onStart) opts.onStart(d);
      return api;
    }
    function setRange(a, b, o) {
      a = parse(a); b = parse(b);
      if (!a || !b) return api;
      if (b <= a) { var t = a; a = b; b = t; }
      var n = diff(a, b);
      if (n < minNights || (maxNights && n > maxNights) || blocked(a, b) || isDisabled(a)) {
        shake(idxOf(b));
        say(n < minNights ? 'Choose at least ' + minNights + ' night' + (minNights > 1 ? 's' : '') + '.' : maxNights && n > maxNights ? 'Choose up to ' + maxNights + ' nights.' : 'That range includes unavailable dates.');
        return api;
      }
      start = a; end = b; phase = 'start'; hoverD = null; focusD = b; editing = null;
      var animate = !(o && o.animate === false) && !reduced();
      root.classList.remove('is-linked');
      if (bGo) bGo.disabled = true;
      paintStatic();
      if (P && animate) {
        root.classList.remove('is-linked');
        if (bGo) bGo.disabled = true;
        // replay: clear the lit state and draw from check-in
        for (var i = P.ia; i <= P.ib; i++) cells[i].b.classList.remove('is-lit', 'is-end');
        var is = idxOf(start); if (is >= 0) cells[is].b.classList.add('is-lit');
        lit = -1; drawn = 0; sweep = -1;
        anim = { t0: now(), dur: clamp(P.L * 1.15, 520, 1500) };
        fS.classList.remove('is-active'); fE.classList.remove('is-active');
        setField(fS, start); setField(fE, end);
        showCount(0, start);
        kick();
      } else {
        summary();
      }
      setRoving();
      say(labels.start + ' ' + fmtLong.format(start) + ', ' + labels.end.toLowerCase() + ' ' + fmtLong.format(end) + ', ' + n + ' ' + labels.nights + '.');
      if (opts.onChange) opts.onChange(value());
      return api;
    }
    function value() {
      var n = start && end ? diff(start, end) : 0;
      return { start: start, end: end, startKey: start ? key(start) : null, endKey: end ? key(end) : null, nights: n, total: rate && n ? sumRate(start, end) : null };
    }
    function clear() {
      start = end = hoverD = null; phase = 'start'; anim = null; sweep = -1; lit = -1;
      paintStatic(); summary();
      say('Dates cleared.');
      if (opts.onChange) opts.onChange(value());
      return api;
    }
    function preview(d) {
      d = parse(d);
      if (phase !== 'end' || !start) return api;
      var nd = d && d > start ? d : null;
      if (same(nd, hoverD)) return api;
      hoverD = nd;
      paintStatic();
      return api;
    }

    /* ---- months ---- */
    function goTo(m, dir) {
      var d = parse(m); if (!d) return api;
      var nv = new Date(d.getFullYear(), d.getMonth(), 1);
      if (+nv === +view) return api;
      dir = dir || (nv > view ? 1 : -1);
      view = nv;
      if (idxOfIn(focusD) < 0) focusD = clampMinMax(view);
      anim = null; hoverD = null;
      renderGrid(reduced() ? 0 : dir);
      return api;
    }
    function idxOfIn(d) { var i = d ? diff(add(view, 0), d) : -1; return d && d.getMonth() === view.getMonth() && d.getFullYear() === view.getFullYear() ? i : -1; }
    function clampMinMax(d) { if (min && d < min) d = min; if (max && d > max) d = max; return d; }
    function ensureVisible(d) { var i = idxOf(d); if (i < 0 || i > 41) goTo(d); }
    function shift(n) { return goTo(new Date(view.getFullYear(), view.getMonth() + n, 1), n); }

    /* ---- events ---- */
    grid.addEventListener('click', function (e) {
      var b = e.target.closest('.tether__day'); if (!b) return;
      focusD = parse(b.dataset.date); setRoving();
      pick(b.dataset.date);
    });
    grid.addEventListener('pointerover', function (e) {
      var b = e.target.closest('.tether__day'); if (b && e.pointerType !== 'touch') preview(b.dataset.date);
    });
    grid.addEventListener('pointerleave', function () { if (hoverD) { hoverD = null; paintStatic(); } });
    grid.addEventListener('keydown', function (e) {
      var b = e.target.closest('.tether__day'); if (!b) return;
      var d = parse(b.dataset.date), nd = null;
      var dw = (d.getDay() - weekStart + 7) % 7;
      switch (e.key) {
        case 'ArrowLeft': nd = add(d, -1); break;
        case 'ArrowRight': nd = add(d, 1); break;
        case 'ArrowUp': nd = add(d, -7); break;
        case 'ArrowDown': nd = add(d, 7); break;
        case 'Home': nd = add(d, -dw); break;
        case 'End': nd = add(d, 6 - dw); break;
        case 'PageUp': nd = new Date(d.getFullYear() - (e.shiftKey ? 1 : 0), d.getMonth() - (e.shiftKey ? 0 : 1), d.getDate()); break;
        case 'PageDown': nd = new Date(d.getFullYear() + (e.shiftKey ? 1 : 0), d.getMonth() + (e.shiftKey ? 0 : 1), d.getDate()); break;
        case 'Enter': case ' ': e.preventDefault(); pick(d); return;
        case 'Escape': if (phase === 'end' && start && !end) { clear(); } return;
        default: return;
      }
      e.preventDefault();
      focusD = nd;
      if (nd.getMonth() !== view.getMonth() || nd.getFullYear() !== view.getFullYear()) goTo(nd);
      setRoving();
      var i = idxOf(nd); if (i >= 0 && i <= 41) { cells[i].b.focus(); preview(nd); }
    });
    bPrev.addEventListener('click', function () { shift(-1); });
    bNext.addEventListener('click', function () { shift(1); });
    bClear.addEventListener('click', clear);
    if (bGo) bGo.addEventListener('click', function () { if (opts.onAction && start && end) opts.onAction(value()); });
    fS.addEventListener('click', function () { phase = 'start'; editing = 'start'; summary(); focusCell(start || focusD); });
    fE.addEventListener('click', function () { if (!start) return focusCell(focusD); phase = 'end'; summary(); focusCell(end || add(start, 1)); });
    function focusCell(d) { if (!d) return; focusD = d; ensureVisible(d); setRoving(); var i = idxOf(d); if (i >= 0 && i <= 41) cells[i].b.focus(); }

    var ro = window.ResizeObserver ? new ResizeObserver(function () { layout(); if (P && !anim) drawn = P.L; kick(); }) : null;
    if (ro) ro.observe(wrap); else window.addEventListener('resize', function () { layout(); kick(); });

    var api = {
      el: root,
      setRange: setRange, setStart: setStart, pick: pick, clear: clear, preview: preview,
      goTo: function (m) { return goTo(m); }, next: function () { return shift(1); }, prev: function () { return shift(-1); },
      value: value,
      relayout: function () { layout(); paintStatic(); return api; },
      destroy: function () { if (ro) ro.disconnect(); cancelAnimationFrame(raf); root.innerHTML = ''; root.classList.remove('tether', 'is-linked'); delete root._tether; }
    };
    root._tether = api;
    renderGrid(0);
    summary();
    return api;
  }

  function auto() {
    [].forEach.call(document.querySelectorAll('[data-tether]:not([data-tether-manual])'), function (el) {
      var a = function (n) { return el.getAttribute('data-' + n); };
      var r = a('rate');
      mount(el, {
        month: a('month'), start: a('start'), end: a('end'), min: a('min'), max: a('max'),
        weekStart: a('week-start'), currency: a('currency'), rate: r != null ? +r : null,
        minNights: +a('min-nights') || 1, maxNights: +a('max-nights') || 0,
        action: a('action'), startLabel: a('start-label'), endLabel: a('end-label'),
        disabled: (a('disabled') || '').split(/[\s,]+/).filter(Boolean)
      });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', auto); else auto();

  window.Tether = { mount: mount, version: '1.0.0' };
})();
