/* Facet: tag input that crystallises every tag into a gem · Kodehelix UI · kodehelix.in
   Facet.mount(el, options) -> controller. Auto-mounts [data-facet] unless data-facet-manual is set. */
(function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';
  // [light, deep, glow] per gem colour
  var GEMS = [
    ['#5b78ff', '#2a3fc0', '#c3cdff'], ['#2bb3d9', '#0d6a87', '#a8ecff'], ['#22b573', '#0b6e45', '#a6f0cb'],
    ['#e89b12', '#955600', '#ffe0a3'], ['#f0566b', '#a3203a', '#ffc2cb'], ['#9a7cff', '#5534c2', '#ddd0ff']
  ];
  var uid = 0;
  var now = function () { return performance.now(); };
  var reduced = function () { return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); };
  var raf = function (f) { return requestAnimationFrame(f); };
  var easeIO = function (t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  var easeOut = function (t) { return 1 - Math.pow(1 - t, 3); };
  function tween(ms, step, done) {
    var t0 = now();
    (function f() { var t = Math.min(1, (now() - t0) / ms); step(t); if (t < 1) raf(f); else if (done) done(); })();
  }
  function svg(tag, attrs, parent) {
    var n = document.createElementNS(NS, tag);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  function h(tag, cls, parent) { var n = document.createElement(tag); if (cls) n.className = cls; if (parent) parent.appendChild(n); return n; }
  function pts(a) { return a.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' '); }
  function hash(s) { var x = 7; for (var i = 0; i < s.length; i++) x = (x * 31 + s.charCodeAt(i)) >>> 0; return x; }
  function list(v) { return v == null ? [] : Array.isArray(v) ? v : String(v).split(',').map(function (s) { return s.trim(); }).filter(Boolean); }
  var ICON_X = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg>';
  var ICON_PLUS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6v12M6 12h12"/></svg>';
  var SPARK = '<svg viewBox="0 0 24 24"><path d="M12 1.5c.8 6.2 4.3 9.7 10.5 10.5-6.2.8-9.7 4.3-10.5 10.5C11.2 16.3 7.7 12.8 1.5 12 7.7 11.2 11.2 7.7 12 1.5z" fill="currentColor"/></svg>';

  function mount(el, opts) {
    if (el._facet) return el._facet;
    var d = el.dataset, o = {};
    for (var k in (opts || {})) o[k] = opts[k];
    if (o.tags == null && d.tags) o.tags = list(d.tags);
    if (o.suggestions == null && d.suggestions) o.suggestions = list(d.suggestions);
    if (o.max == null && d.max) o.max = +d.max;
    if (o.placeholder == null && d.placeholder) o.placeholder = d.placeholder;
    if (o.name == null && d.name) o.name = d.name;
    if (o.label == null && d.label) o.label = d.label;
    var max = o.max || 10, maxLength = o.maxLength || 24, seps = o.separators || [','];
    var hint = o.hint != null ? o.hint : 'Enter or comma to add';
    var id = 'facet-' + (++uid);
    var keyOf = function (s) { return o.caseSensitive ? s : s.toLowerCase(); };
    var colourOf = o.color || function (s) { return hash(keyOf(s)) % GEMS.length; };

    el.classList.add('facet');
    el.innerHTML = '';
    var field = h('div', 'facet__field', el);
    var ul = h('ul', 'facet__list', field);
    ul.setAttribute('aria-label', o.label || 'Tags');
    var input = h('input', 'facet__input', field);
    input.type = 'text';
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.placeholder = o.placeholder || 'Add a tag…';
    input.setAttribute('aria-label', o.inputLabel || 'Add a tag');
    input.setAttribute('role', 'combobox');
    input.setAttribute('aria-autocomplete', 'list');
    input.setAttribute('aria-expanded', 'false');
    input.setAttribute('aria-controls', id + '-tray');
    input.setAttribute('aria-describedby', id + '-note');
    var meta = h('div', 'facet__meta', el);
    var note = h('span', 'facet__note', meta); note.id = id + '-note'; note.textContent = hint;
    var count = h('span', 'facet__count', meta);
    var nBox = h('b', 'facet__n', count);
    var nOf = h('span', '', count); nOf.textContent = '/ ' + max;
    var tray = h('div', 'facet__tray', el); tray.id = id + '-tray';
    tray.setAttribute('role', 'listbox'); tray.setAttribute('aria-label', 'Suggested tags');
    var trayLabel = h('span', 'facet__tray-label', tray); trayLabel.textContent = o.suggestLabel || 'Suggested'; trayLabel.setAttribute('aria-hidden', 'true');
    var fx = h('div', 'facet__fx', el); fx.setAttribute('aria-hidden', 'true');
    var live = h('div', 'facet__sr', el); live.setAttribute('aria-live', 'polite');
    var hidden = null;
    if (o.name) { hidden = h('input', '', el); hidden.type = 'hidden'; hidden.name = o.name; }

    var tags = [], sugs = [], armed = null, active = -1, noteTimer = 0, dead = false, shown = 0;
    var ctx = document.createElement('canvas').getContext('2d');

    // ---- geometry: everything in el-local, unscaled px (works inside transformed parents)
    function frame() { var r = el.getBoundingClientRect(); var k = r.width / (el.offsetWidth || 1) || 1; return { x: r.left, y: r.top, k: k }; }
    function local(r, f) { return { x: (r.left - f.x) / f.k, y: (r.top - f.y) / f.k, w: r.width / f.k, h: r.height / f.k }; }
    function charCentres(node) {
      var f = frame(), out = [], walk = document.createTreeWalker(node, NodeFilter.SHOW_TEXT), t, rg = document.createRange();
      while ((t = walk.nextNode())) for (var i = 0; i < t.data.length; i++) {
        rg.setStart(t, i); rg.setEnd(t, i + 1);
        var r = local(rg.getBoundingClientRect(), f);
        out.push({ ch: t.data[i], x: r.x + r.w / 2, y: r.y + r.h / 2, s: parseFloat(getComputedStyle(t.parentNode).fontSize) || 13 });
      }
      return out;
    }
    function inputCentres(raw) {
      var f = frame(), cs = getComputedStyle(input), r = local(input.getBoundingClientRect(), f);
      ctx.font = cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
      var x0 = r.x + parseFloat(cs.paddingLeft) - input.scrollLeft, out = [], fs = parseFloat(cs.fontSize);
      for (var i = 0; i < raw.length; i++) {
        var a = ctx.measureText(raw.slice(0, i)).width, b = ctx.measureText(raw.slice(0, i + 1)).width;
        out.push({ ch: raw[i], x: Math.min(r.x + r.w, x0 + (a + b) / 2), y: r.y + r.h / 2, s: fs });
      }
      return out;
    }

    // ---- gem shape
    function shape(g) {
      var w = g.el.offsetWidth, hh = g.el.offsetHeight;
      if (!w || !hh) return;
      g.w = w; g.h = hh;
      if (g.svg) g.svg.remove();
      var c = hh * .36, gy = hh * .4, gi = c * .62, sid = id + '-g' + g.n, col = GEMS[g.c];
      var s = svg('svg', { 'class': 'facet__shape', viewBox: '0 0 ' + w + ' ' + hh, preserveAspectRatio: 'none', 'aria-hidden': 'true' });
      var defs = svg('defs', {}, s);
      var lg = svg('linearGradient', { id: sid + 'f', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
      svg('stop', { offset: 0, 'stop-color': col[0] }, lg); svg('stop', { offset: 1, 'stop-color': col[1] }, lg);
      var outer = [[c, 0], [w - c, 0], [w, hh / 2], [w - c, hh], [c, hh], [0, hh / 2]];
      var cp = svg('clipPath', { id: sid + 'c' }, defs); svg('polygon', { points: pts(outer) }, cp);
      var fb = svg('g', { 'class': 'fb' }, s);
      svg('polygon', { points: pts(outer), fill: 'url(#' + sid + 'f)' }, fb);
      svg('polygon', { points: pts([[c, 0], [w - c, 0], [w - gi, gy], [gi, gy]]), fill: 'rgba(255,255,255,.17)' }, fb);
      svg('polygon', { points: pts([[c, 0], [gi, gy], [0, hh / 2]]), fill: 'rgba(255,255,255,.08)' }, fb);
      svg('polygon', { points: pts([[w - c, 0], [w, hh / 2], [w - gi, gy]]), fill: 'rgba(0,0,0,.14)' }, fb);
      svg('polygon', { points: pts([[0, hh / 2], [gi, gy], [c, hh]]), fill: 'rgba(0,0,0,.08)' }, fb);
      svg('path', { d: 'M0 ' + hh / 2 + 'L' + gi + ' ' + gy + 'H' + (w - gi) + 'L' + w + ' ' + hh / 2 + 'M' + gi + ' ' + gy + 'L' + c + ' ' + hh + 'M' + (w - gi) + ' ' + gy + 'L' + (w - c) + ' ' + hh,
        fill: 'none', stroke: 'rgba(255,255,255,.22)', 'stroke-width': .8, 'vector-effect': 'non-scaling-stroke' }, fb);
      svg('path', { d: 'M' + (c + 1) + ' .8H' + (w - c - 1), stroke: 'rgba(255,255,255,.6)', 'stroke-width': 1, 'vector-effect': 'non-scaling-stroke' }, fb);
      var clip = svg('g', { 'clip-path': 'url(#' + sid + 'c)' }, s);
      g.flash = svg('polygon', { points: pts(outer), fill: '#fff', opacity: 0 }, clip);
      g.glint = svg('polygon', { points: pts([[0, 0], [14, 0], [4, hh], [-10, hh]]), fill: 'rgba(255,255,255,.75)', opacity: 0 }, clip);
      g.cracks = svg('g', { fill: 'none', stroke: '#fff', 'stroke-width': 1.3, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'vector-effect': 'non-scaling-stroke' }, clip);
      var per = 2 * (w - 2 * c) + 4 * Math.hypot(c, hh / 2);
      g.per = per;
      g.outline = svg('polygon', { points: pts(outer), fill: 'none', stroke: col[2], 'stroke-opacity': .55, 'stroke-width': 1,
        'vector-effect': 'non-scaling-stroke', 'stroke-dasharray': per + ' ' + per, 'stroke-dashoffset': 0 }, s);
      g.outer = outer;
      g.el.insertBefore(s, g.el.firstChild);
      g.svg = s;
    }

    function makeGem(text) {
      var g = { text: text, key: keyOf(text), n: ++uid, c: colourOf(text) % GEMS.length };
      var col = GEMS[g.c];
      g.el = h('li', 'facet__gem');
      g.el.style.cssText = '--g1:' + col[0] + ';--g2:' + col[1] + ';--gl:' + col[2];
      g.el.dataset.tag = text;
      g.txt = h('span', 'facet__txt', g.el); g.txt.textContent = text;
      g.x = h('button', 'facet__x', g.el); g.x.type = 'button'; g.x.innerHTML = ICON_X;
      g.x.setAttribute('aria-label', 'Remove ' + text);
      g.x.addEventListener('click', function (e) { e.stopPropagation(); removeGem(g, true); input.focus({ preventScroll: true }); });
      return g;
    }

    // ---- crystallise: letters fly from their source into the new gem
    function form(g, src) {
      var el0 = g.el;
      el0.classList.add('is-forming');
      shape(g);
      var targets = charCentres(g.txt).filter(function (t) { return t.ch.trim(); });
      if (!src || !src.length) {
        var f = frame(), r = local(input.getBoundingClientRect(), f);
        src = targets.map(function (t, i) { return { ch: t.ch, x: r.x + 10 + i * 8, y: r.y + r.h / 2, s: 15 }; });
      }
      src = src.filter(function (t) { return t.ch.trim(); });
      var col = GEMS[g.c], longest = 0, done = 0, n = targets.length;
      g.chs = [];
      el0.style.transform = 'scale(.9)';
      targets.forEach(function (tg, i) {
        var sp = src[Math.min(src.length - 1, Math.round(i * (src.length - 1) / Math.max(1, n - 1)))] || tg;
        var ch = h('span', 'facet__ch', fx);
        g.chs.push(ch);
        ch.textContent = tg.ch;
        ch.style.color = col[2];
        ch.style.textShadow = '0 0 10px ' + col[0] + ', 0 0 2px ' + col[2];
        var dx = tg.x - sp.x, dy = tg.y - sp.y, dist = Math.hypot(dx, dy);
        var lift = -(38 + (i % 3) * 10 + dist * .3), side = ((i % 2) ? 1 : -1) * (6 + i % 4 * 3);
        var cx = (sp.x + tg.x) / 2 + side, cy = Math.min(sp.y, tg.y) + lift;
        var s0 = sp.s / 13, dur = 600 + Math.min(260, dist * .45), delay = i * 30, spin = ((i % 2) ? 1 : -1) * (14 + (i * 7) % 12);
        longest = Math.max(longest, delay + dur);
        var place = function (t) {
          var e = easeIO(t), u = 1 - e;
          var x = u * u * sp.x + 2 * u * e * cx + e * e * tg.x, y = u * u * sp.y + 2 * u * e * cy + e * e * tg.y;
          var sc = s0 + (1 - s0) * e + Math.sin(Math.PI * e) * .55;
          ch.style.transform = 'translate(' + x + 'px,' + y + 'px) translate(-50%,-50%) rotate(' + Math.sin(Math.PI * e) * spin + 'deg) scale(' + sc + ')';
        };
        place(0);
        setTimeout(function () {
          tween(dur, place, function () { if (++done === n) settle(g); });
        }, delay);
      });
      if (!n) settle(g);
      // the outline draws itself while the letters travel
      tween(Math.max(300, longest), function (t) {
        if (g.outline) g.outline.setAttribute('stroke-dashoffset', g.per * (1 - easeOut(t)));
        el0.style.transform = 'scale(' + (.9 + .05 * t) + ')';
      });
    }

    function settle(g) {
      (g.chs || []).forEach(function (c) { c.remove(); }); g.chs = [];
      if (!g.el.isConnected) return;
      g.el.classList.remove('is-forming');
      var col = GEMS[g.c];
      g.flash.setAttribute('opacity', .95);
      tween(420, function (t) { g.flash.setAttribute('opacity', (.95 * (1 - easeOut(t))).toFixed(3)); });
      g.glint.setAttribute('opacity', 1);
      tween(620, function (t) { g.glint.setAttribute('transform', 'translate(' + (-20 + (g.w + 40) * easeIO(t)) + ' 0)'); },
        function () { g.glint.setAttribute('opacity', 0); });
      tween(760, function (t) {
        var s = t * .76, k = 1 + .14 * Math.exp(-7 * s) * Math.sin(16 * s + .5) - .05 * Math.exp(-9 * s);
        g.el.style.transform = t < 1 ? 'scale(' + k.toFixed(4) + ')' : '';
      });
      // sparks burst off the corners
      var f = frame(), r = local(g.el.getBoundingClientRect(), f);
      var spots = [[0, .5], [.18, 0], [.5, 0], [.82, 0], [1, .5], [.7, 1], [.3, 1]];
      spots.forEach(function (p, i) {
        var sp = h('span', 'facet__spark', fx); sp.innerHTML = SPARK; sp.style.color = i % 2 ? '#fff' : col[2];
        var x0 = r.x + p[0] * r.w, y0 = r.y + p[1] * r.h, ax = p[0] - .5, ay = p[1] - .5, m = Math.hypot(ax, ay) || 1;
        var dist = 14 + (i * 13) % 20, sz = .55 + (i % 3) * .25;
        tween(560 + i * 20, function (t) {
          var e = easeOut(t);
          sp.style.transform = 'translate(' + (x0 + ax / m * dist * e) + 'px,' + (y0 + ay / m * dist * e * .8) + 'px) rotate(' + (e * 140) + 'deg) scale(' + (sz * Math.sin(Math.PI * Math.min(1, t * 1.15))).toFixed(3) + ')';
        }, function () { sp.remove(); });
      });
    }

    // ---- shatter: cracks run across the gem, it breaks into shards that fall
    function shatter(g, after) {
      var f = frame(), r = local(g.el.getBoundingClientRect(), f), w = g.w || r.w, hh = g.h || r.h, col = GEMS[g.c];
      var c = hh * .36, cx = w * (.42 + Math.random() * .16), cy = hh * (.42 + Math.random() * .16);
      var top = [], bot = [], m = Math.max(2, Math.round((w - 2 * c) / 26));
      for (var i = 0; i <= m; i++) { top.push([c + (w - 2 * c) * i / m, 0]); bot.unshift([c + (w - 2 * c) * i / m, hh]); }
      var ring = top.concat([[w, hh / 2]], bot, [[0, hh / 2]]);
      ring.forEach(function (p, i) {
        if (i % 2) return;
        var mx = (cx + p[0]) / 2 + (i % 4 ? 3 : -3), my = (cy + p[1]) / 2 + (i % 3 ? -2 : 2);
        var pl = svg('polyline', { points: pts([[cx, cy], [mx, my], p]), 'stroke-dasharray': '80 80', 'stroke-dashoffset': 80 }, g.cracks);
        tween(130, function (t) { pl.setAttribute('stroke-dashoffset', 80 * (1 - t)); });
      });
      tween(150, function (t) { g.el.style.transform = 'translateX(' + (Math.sin(t * 40) * 1.6 * (1 - t)) + 'px)'; });
      setTimeout(function () {
        g.el.style.visibility = 'hidden';
        for (var i = 0; i < ring.length; i++) {
          var a = ring[i], b = ring[(i + 1) % ring.length];
          var gx = (cx + a[0] + b[0]) / 3, gy = (cy + a[1] + b[1]) / 3;
          var sh = h('span', 'facet__shard', fx);
          sh.style.width = w + 'px'; sh.style.height = hh + 'px';
          sh.style.background = 'linear-gradient(180deg,' + col[0] + ',' + col[1] + ')';
          sh.style.clipPath = 'polygon(' + [[cx, cy], a, b].map(function (p) { return p[0].toFixed(1) + 'px ' + p[1].toFixed(1) + 'px'; }).join(',') + ')';
          sh.style.transformOrigin = gx + 'px ' + gy + 'px';
          if (i % 3 === 0) sh.style.filter = 'brightness(1.35)';
          (function (sh, gx, gy, i) {
            var dx = gx - cx, dy = gy - cy, dm = Math.hypot(dx, dy) || 1, sp = 70 + (i * 37) % 110;
            var vx = dx / dm * sp, vy = dy / dm * sp * .7 - 150 - (i * 23) % 60, vr = ((i % 2) ? 1 : -1) * (180 + (i * 71) % 300);
            tween(900, function (t) {
              var s = t * .9;
              sh.style.transform = 'translate(' + (r.x + vx * s) + 'px,' + (r.y + vy * s + 600 * s * s) + 'px) rotate(' + (vr * s) + 'deg)';
              sh.style.opacity = t > .5 ? (1 - (t - .5) / .5).toFixed(3) : 1;
            }, function () { sh.remove(); });
          })(sh, gx, gy, i);
        }
        // a few glints fly off the break
        for (var j = 0; j < 4; j++) (function (j) {
          var sp = h('span', 'facet__spark', fx); sp.innerHTML = SPARK; sp.style.color = j % 2 ? '#fff' : col[2];
          var ang = -Math.PI / 2 + (j - 1.5) * .7, dist = 22 + j * 5;
          tween(520, function (t) {
            var e = easeOut(t);
            sp.style.transform = 'translate(' + (r.x + cx + Math.cos(ang) * dist * e) + 'px,' + (r.y + cy + Math.sin(ang) * dist * e) + 'px) scale(' + (.8 * Math.sin(Math.PI * t)).toFixed(3) + ')';
          }, function () { sp.remove(); });
        })(j);
        collapse(g, w, after);
      }, 150);
    }

    function collapse(g, w, after) {
      g.el.classList.add('is-gone');
      var gap = parseFloat(getComputedStyle(field).columnGap) || 7;
      tween(300, function (t) {
        var e = easeIO(t);
        g.el.style.width = (w * (1 - e)) + 'px';
        g.el.style.padding = '0';
        g.el.style.marginRight = (-gap * e) + 'px';
      }, function () { g.el.remove(); if (after) after(); });
    }

    // ---- state
    function problem(text) {
      if (tags.length >= max) return 'Up to ' + max + ' tags';
      if (text.length > maxLength) return 'Keep tags under ' + (maxLength + 1) + ' characters';
      var dup = tags.filter(function (t) { return t.key === keyOf(text); })[0];
      if (dup && !o.allowDuplicates) { ping(dup); return '“' + dup.text + '” is already added'; }
      if (o.validate) { var v = o.validate(text); if (v !== true && v !== undefined && v !== null) return v || 'Not allowed'; }
      return '';
    }
    function ping(g) { g.el.classList.remove('is-ping'); void g.el.offsetWidth; g.el.classList.add('is-ping'); setTimeout(function () { g.el.classList.remove('is-ping'); }, 520); }
    function say(msg, warn) {
      clearTimeout(noteTimer);
      note.textContent = msg; note.classList.toggle('is-warn', !!warn);
      live.textContent = msg;
      if (warn) {
        el.classList.remove('is-shake'); void el.offsetWidth; el.classList.add('is-shake');
        noteTimer = setTimeout(function () { el.classList.remove('is-shake'); note.textContent = hint; note.classList.remove('is-warn'); }, 2200);
      } else noteTimer = setTimeout(function () { note.textContent = hint; }, 1800);
    }
    function clean(raw) { var s = String(raw == null ? '' : raw).replace(/\s+/g, ' ').trim(); return o.transform ? String(o.transform(s) || '').trim() : s; }

    function add(raw, src, quiet) {
      if (dead) return false;
      var text = clean(raw);
      if (!text) return false;
      var err = problem(text);
      if (err) { say(err, true); return false; }
      disarm();
      var g = makeGem(text);
      ul.appendChild(g.el);
      tags.push(g);
      if (quiet || reduced()) { shape(g); if (!quiet) { g.el.style.opacity = 0; tween(220, function (t) { g.el.style.opacity = t; }); } }
      else form(g, src);
      watch(g);
      sync(quiet ? 0 : 1);
      if (!quiet) { say('Added “' + text + '”'); if (o.onAdd) o.onAdd(text, value()); if (o.onChange) o.onChange(value()); }
      return true;
    }
    function removeGem(g, animate) {
      var i = tags.indexOf(g); if (i < 0) return false;
      tags.splice(i, 1);
      if (armed === g) armed = null;
      if (g.chs && g.chs.length) { g.chs.forEach(function (c) { c.remove(); }); g.chs = []; g.el.classList.remove('is-forming'); }
      g.x.disabled = true;
      sync(-1);
      if (animate && !reduced() && g.svg) shatter(g);
      else if (animate) { tween(200, function (t) { g.el.style.opacity = 1 - t; }, function () { collapse(g, g.el.offsetWidth); }); }
      else g.el.remove();
      if (animate) { say('Removed “' + g.text + '”'); if (o.onRemove) o.onRemove(g.text, value()); if (o.onChange) o.onChange(value()); }
      return true;
    }
    function find(text) { var k = keyOf(clean(text)); return tags.filter(function (t) { return t.key === k; })[0]; }
    function watch(g) {
      if (!window.ResizeObserver) return;
      var ro = new ResizeObserver(function () {
        if (!g.el.isConnected) { ro.disconnect(); return; }
        if (g.el.classList.contains('is-forming') || g.el.classList.contains('is-gone')) return;
        if (Math.abs(g.el.offsetWidth - g.w) > .5 || Math.abs(g.el.offsetHeight - g.h) > .5) shape(g);
      });
      ro.observe(g.el);
    }
    function value() { return tags.map(function (t) { return t.text; }); }
    function sync(dir) {
      var n = tags.length;
      if (n !== shown) { if (dir) roll(n, dir); else { nBox.innerHTML = '<i>' + n + '</i>'; shown = n; } }
      el.classList.toggle('is-full', n >= max);
      if (hidden) hidden.value = value().join(',');
      filter();
    }
    function roll(n, dir) {
      var old = nBox.querySelector('i:last-child'), nu = h('i', '', nBox);
      nu.textContent = n; shown = n;
      if (!old || reduced()) { nBox.innerHTML = ''; nBox.appendChild(nu); return; }
      nu.style.transform = 'translateY(' + (dir < 0 ? -100 : 100) + '%)'; nu.style.opacity = 0;
      void nu.offsetWidth;
      nu.style.transform = ''; nu.style.opacity = 1;
      old.style.transform = 'translateY(' + (dir < 0 ? 100 : -100) + '%)'; old.style.opacity = 0;
      setTimeout(function () { old.remove(); }, 400);
    }

    // ---- suggestions
    (o.suggestions || []).forEach(function (s) {
      var b = h('button', 'facet__sug', tray);
      b.type = 'button'; b.id = id + '-s' + sugs.length; b.setAttribute('role', 'option'); b.setAttribute('aria-selected', 'false');
      b.dataset.suggest = s; b.tabIndex = -1;
      b.innerHTML = ICON_PLUS + '<span></span>';
      b.lastChild.textContent = s;
      b.addEventListener('mousedown', function (e) { e.preventDefault(); });
      b.addEventListener('click', function () { pick(b); input.focus({ preventScroll: true }); });
      sugs.push(b);
    });
    function pick(b) {
      if (typeof b === 'string') b = sugs.filter(function (x) { return keyOf(x.dataset.suggest) === keyOf(b); })[0];
      if (!b || b.classList.contains('is-used')) return false;
      var src = charCentres(b.lastChild);
      var okay = add(b.dataset.suggest, src);
      if (okay) { input.value = ''; filter(); }
      return okay;
    }
    function visible() { return sugs.filter(function (b) { return !b.classList.contains('is-used') && b.style.display !== 'none'; }); }
    function filter() {
      var q = keyOf(input.value.trim()), any = false;
      sugs.forEach(function (b) {
        var s = b.dataset.suggest, used = !!find(s), was = b.classList.contains('is-used');
        b.classList.toggle('is-used', used);
        if (was && !used && !reduced()) { b.classList.remove('is-new'); void b.offsetWidth; b.classList.add('is-new'); }
        var at = q ? keyOf(s).indexOf(q) : -1, match = !q || at >= 0;
        b.style.display = match ? '' : 'none';
        var span = b.lastChild;
        if (at >= 0) { span.innerHTML = ''; span.append(s.slice(0, at)); var mk = h('mark', '', span); mk.textContent = s.slice(at, at + q.length); span.append(s.slice(at + q.length)); }
        else if (span.childNodes.length !== 1 || span.textContent !== s) span.textContent = s;
        if (match && !used) any = true;
      });
      tray.hidden = !sugs.length || (!any && !!q);
      trayLabel.style.display = any ? '' : 'none';
      input.setAttribute('aria-expanded', String(any && document.activeElement === input));
      setActive(-1);
    }
    function setActive(i) {
      var v = visible();
      sugs.forEach(function (b) { b.classList.remove('is-active'); b.setAttribute('aria-selected', 'false'); });
      active = v.length ? i : -1;
      if (active >= 0) { v[active].classList.add('is-active'); v[active].setAttribute('aria-selected', 'true'); input.setAttribute('aria-activedescendant', v[active].id); }
      else input.removeAttribute('aria-activedescendant');
    }

    // ---- input
    function commit() {
      var raw = input.value;
      if (!raw.trim()) return false;
      var lead = raw.length - raw.replace(/^\s+/, '').length;
      var src = inputCentres(raw).slice(lead);
      var okay = add(raw, src);
      if (okay) { input.value = ''; filter(); }
      return okay;
    }
    function disarm() { if (armed) { armed.el.classList.remove('is-armed'); armed = null; } }
    input.addEventListener('keydown', function (e) {
      var v = visible();
      if (e.key === 'Enter') {
        if (active >= 0 && v[active]) { e.preventDefault(); pick(v[active]); return; }
        if (input.value.trim()) { e.preventDefault(); commit(); }
        return;
      }
      if (seps.indexOf(e.key) >= 0 && !e.isComposing) { e.preventDefault(); commit(); return; }
      if (e.key === 'Tab' && !e.shiftKey && input.value.trim()) { e.preventDefault(); commit(); return; }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        if (!v.length) return;
        e.preventDefault();
        var n = e.key === 'ArrowDown' ? active + 1 : active - 1;
        setActive((n + v.length) % v.length);
        input.setAttribute('aria-expanded', 'true');
        return;
      }
      if (e.key === 'Escape') { if (active >= 0) setActive(-1); else input.value = '', filter(); disarm(); return; }
      if (e.key === 'Backspace' && !input.value && input.selectionStart === 0 && tags.length) {
        e.preventDefault();
        var last = tags[tags.length - 1];
        if (armed === last) { removeGem(last, true); return; }
        disarm(); armed = last; last.el.classList.add('is-armed');
        say('Press Backspace again to remove “' + last.text + '”');
        return;
      }
      disarm();
    });
    input.addEventListener('input', function () {
      var raw = input.value, parts = null;
      seps.forEach(function (s) { if (s.length === 1 && raw.indexOf(s) >= 0) parts = raw.split(s); });
      if (parts) {
        var rest = parts.pop(), i = 0;
        input.value = rest;
        parts.forEach(function (p) { if (p.trim()) setTimeout(function () { add(p); }, 110 * i++); });
      }
      filter();
    });
    input.addEventListener('focus', function () { filter(); });
    input.addEventListener('blur', function () { input.setAttribute('aria-expanded', 'false'); disarm(); setActive(-1); });
    field.addEventListener('mousedown', function (e) { if (e.target === field) { e.preventDefault(); input.focus(); } });

    // initial tags
    list(o.tags).forEach(function (t) { add(t, null, true); });
    nBox.innerHTML = '<i>' + tags.length + '</i>'; shown = tags.length;
    sync(0);

    var api = {
      add: function (t) { var ok = false; list(Array.isArray(t) ? t : [t]).forEach(function (x, i) { if (i) setTimeout(function () { add(x); }, 110 * i); else ok = add(x); }); return ok; },
      pick: pick,
      remove: function (t) { var g = find(t); return g ? removeGem(g, true) : false; },
      clear: function () { tags.slice().forEach(function (g) { removeGem(g, false); }); sync(-1); if (o.onChange) o.onChange([]); },
      set: function (arr) { tags.slice().forEach(function (g) { removeGem(g, false); }); list(arr).forEach(function (t) { add(t, null, true); }); sync(0); },
      value: value,
      commit: commit,
      type: function (text, done, gap) {
        input.focus({ preventScroll: true }); input.value = '';
        var i = 0;
        (function next() {
          if (dead) return;
          if (i < text.length) { input.value += text[i++]; input.dispatchEvent(new Event('input')); setTimeout(next, gap || 70); }
          else if (done) done();
        })();
      },
      focus: function () { input.focus(); },
      input: input,
      destroy: function () { dead = true; clearTimeout(noteTimer); el.innerHTML = ''; el.classList.remove('facet', 'is-full', 'is-shake'); delete el._facet; }
    };
    el._facet = api;
    return api;
  }

  function auto() { document.querySelectorAll('[data-facet]:not([data-facet-manual])').forEach(function (n) { mount(n); }); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', auto); else auto();
  window.Facet = { mount: mount };
})();
