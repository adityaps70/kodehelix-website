/* Tint: accent colour picker that pours ink into a live preview.
   Kodehelix UI · kodehelix.in · WhatsApp +91 70070 64653
   Tint.mount(el, options) -> { set, value, next, prev, destroy } */
(function () {
  'use strict';

  var DEFAULT_COLORS = [
    ['Azure', '#3B5BFF'], ['Lagoon', '#22C3EE'], ['Jade', '#19C37D'], ['Lime', '#9BE15D'],
    ['Saffron', '#FFB020'], ['Coral', '#FF6B5A'], ['Rose', '#FF4D9D'], ['Violet', '#8B5CF6']
  ];
  var WELL_BASE = [15, 19, 32];
  var HEXCH = '0123456789ABCDEF';
  var ICON = {
    copy: '<svg class="tint__cp" viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6.5A2.5 2.5 0 0 0 13.5 4h-7A2.5 2.5 0 0 0 4 6.5v7A2.5 2.5 0 0 0 6.5 16H8"/></svg>',
    ok: '<svg class="tint__ok" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    drop: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5c3.4 4 6 7.3 6 10.5a6 6 0 0 1-12 0c0-3.2 2.6-6.5 6-10.5z"/><path d="M9.5 14.5a2.6 2.6 0 0 0 2.5 2.5"/></svg>',
    up: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 14l5-5 5 5"/></svg>'
  };
  var PREVIEW =
    '<div class="tp-top"><span class="tp-av" data-tint>AR</span><span class="tp-who"><b>Ava Rao</b><small>Design lead · Northwind</small></span><span class="tp-chip" data-tint>PRO</span></div>' +
    '<div class="tp-mid"><div class="tp-stat"><small>Revenue this week</small><b>₹48,920</b><span class="tp-delta" data-tint>' + ICON.up + '12.4%</span></div>' +
    '<div class="tp-bars"><i data-tint style="--h:.38"></i><i data-tint style="--h:.55"></i><i data-tint style="--h:.46"></i><i data-tint style="--h:.7"></i><i data-tint style="--h:.6"></i><i data-tint style="--h:.82"></i><i data-tint style="--h:1"></i></div></div>' +
    '<div class="tp-goal"><span>Monthly goal</span><b>72%</b><span class="tp-track"><i data-tint></i></span></div>' +
    '<div class="tp-bot"><span class="tp-tgl"><span class="tp-tg" data-tint></span>Alerts on</span><span class="tp-btn" data-tint>Upgrade plan</span></div>';

  // ---------- colour helpers ----------
  function parseHex(s) {
    if (typeof s !== 'string') return null;
    s = s.trim().replace(/^#/, '');
    if (/^[0-9a-f]{3}$/i.test(s)) s = s.replace(/./g, '$&$&');
    if (!/^[0-9a-f]{6}$/i.test(s)) return null;
    return '#' + s.toUpperCase();
  }
  function rgb(hex) { var n = parseInt(hex.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function mix(a, b, t) { return [0, 1, 2].map(function (i) { return Math.round(a[i] + (b[i] - a[i]) * t); }); }
  function css(c, a) { return a == null ? 'rgb(' + c.join(',') + ')' : 'rgba(' + c.join(',') + ',' + a + ')'; }
  function lum(c) {
    var v = c.map(function (x) { x /= 255; return x <= .03928 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4); });
    return .2126 * v[0] + .7152 * v[1] + .0722 * v[2];
  }
  function palette(hex) {
    var c = rgb(hex);
    return { hex: hex, c: c, rgb: c.join(', '), lite: css(mix(c, [255, 255, 255], .38)), on: lum(c) > .42 ? '#0b0d12' : '#ffffff' };
  }
  function paint(el, p, prefix) {
    el.style.setProperty(prefix, p.hex);
    el.style.setProperty(prefix + '-rgb', p.rgb);
    el.style.setProperty(prefix + '-lite', p.lite);
    el.style.setProperty(prefix + '-on', p.on);
  }

  // ---------- easing / misc ----------
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function easeOut(t, k) { return 1 - Math.pow(1 - t, k || 3); }
  function now() { return performance.now(); }
  function reduced() { return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches; }
  function rel(el, root) { // offset position relative to root (ignores CSS transforms on ancestors)
    var x = 0, y = 0;
    while (el && el !== root) { x += el.offsetLeft; y += el.offsetTop; el = el.offsetParent; }
    return { x: x, y: y };
  }
  function bool(v, d) { return v == null ? d : v !== false && v !== 'false'; }

  function mount(root, opts) {
    if (root._tint) return root._tint;
    opts = opts || {};
    var ds = root.dataset;
    var list = opts.colors || (ds.colors ? ds.colors.split(',') : DEFAULT_COLORS);
    var colors = list.map(function (c, i) {
      if (typeof c === 'string') { var h = parseHex(c.split(':').pop()); return { name: c.indexOf(':') > 0 ? c.split(':')[0].trim() : h, hex: h }; }
      if (Array.isArray(c)) return { name: c[0], hex: parseHex(c[1]) };
      return { name: c.name || c.hex, hex: parseHex(c.hex || c.value) };
    }).filter(function (c) { return c.hex; });
    if (!colors.length) colors = DEFAULT_COLORS.map(function (c) { return { name: c[0], hex: c[1] }; });

    var target = opts.target !== undefined ? opts.target : ds.target || null;
    if (typeof target === 'string') target = target === 'html' || target === ':root' ? document.documentElement : document.querySelector(target);
    var cssVar = opts.cssVar || ds.cssVar || '--tint-accent';
    var showCustom = bool(opts.custom !== undefined ? opts.custom : ds.custom, true);
    var title = opts.title || ds.title || 'Accent colour';
    var onChange = opts.onChange || function () {};
    var pourMs = opts.duration || +ds.duration || 1400;

    var userPreview = root.innerHTML.trim();
    root.innerHTML = '';
    root.classList.add('tint');
    root.style.setProperty('--tint-n', colors.length);

    var startHex = parseHex(opts.value || ds.value) || colors[0].hex;
    var cur = palette(startHex);
    var curName = nameOf(startHex);

    // ----- markup -----
    var uid = 'tint' + Math.random().toString(36).slice(2, 7);
    root.innerHTML =
      '<div class="tint__head"><div class="tint__title"><span class="tint__label" id="' + uid + '-l">' + esc(title) + '</span><span class="tint__name"></span></div>' +
      '<div class="tint__chip"><span class="tint__chipdot" aria-hidden="true"></span><span class="tint__hex" aria-label="Hex value"></span>' +
      '<button type="button" class="tint__copy" aria-label="Copy hex value">' + ICON.copy + ICON.ok + '</button></div></div>' +
      '<div class="tint__swatches" role="radiogroup" aria-labelledby="' + uid + '-l"><span class="tint__ring" aria-hidden="true"></span></div>' +
      '<div class="tint__well"><canvas class="tint__ink" aria-hidden="true"></canvas><div class="tint__pv" aria-hidden="true"></div></div>' +
      (showCustom ? '<form class="tint__custom" novalidate><label class="tint__field"><span class="tint__dot" aria-hidden="true"></span><span class="tint__sr">Custom hex colour</span>' +
        '<input class="tint__in" type="text" inputmode="text" maxlength="7" spellcheck="false" autocomplete="off" placeholder="#7C5CFF"></label>' +
        '<button type="submit" class="tint__pour">' + ICON.drop + 'Pour</button></form>' : '') +
      '<canvas class="tint__fx" aria-hidden="true"></canvas><span class="tint__sr" aria-live="polite"></span>';

    var $ = function (s) { return root.querySelector(s); };
    var nameEl = $('.tint__name'), hexEl = $('.tint__hex'), copyBtn = $('.tint__copy');
    var group = $('.tint__swatches'), ring = $('.tint__ring');
    var well = $('.tint__well'), ink = $('.tint__ink'), pv = $('.tint__pv');
    var fx = $('.tint__fx'), live = root.querySelector('[aria-live]');
    var form = $('.tint__custom'), field = $('.tint__field'), input = $('.tint__in'), dot = $('.tint__dot');
    pv.innerHTML = userPreview || PREVIEW;
    var tinted = [].slice.call(pv.querySelectorAll('[data-tint]'));
    tinted.forEach(function (el) { paint(el, cur, '--tp'); el._hit = -1; });

    var sws = colors.map(function (c, i) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'tint__sw';
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-label', c.name + ' ' + c.hex);
      b.style.setProperty('--sw', c.hex);
      b.dataset.i = i;
      b._press = -1;
      group.appendChild(b);
      return b;
    });

    function nameOf(hex) { for (var i = 0; i < colors.length; i++) if (colors[i].hex === hex) return colors[i].name; return 'Custom'; }
    function idxOf(hex) { for (var i = 0; i < colors.length; i++) if (colors[i].hex === hex) return i; return -1; }
    function esc(s) { return String(s).replace(/[&<>"]/g, function (m) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]; }); }

    function applyRoot(p, name) {
      paint(root, p, '--tint-c');
      nameEl.textContent = name;
      if (target) paint(target, p, cssVar);
    }
    function setChecked(i) {
      sws.forEach(function (b, j) { b.setAttribute('aria-checked', j === i ? 'true' : 'false'); b.tabIndex = (j === i || (i < 0 && j === 0)) ? 0 : -1; });
    }
    applyRoot(cur, curName);
    hexEl.textContent = cur.hex;
    setChecked(idxOf(cur.hex));

    // ----- canvases -----
    var dpr = 1, W = 0, H = 0, wellBox = { x: 0, y: 0, w: 0, h: 0 };
    var ictx = ink.getContext('2d'), fctx = fx.getContext('2d');
    function measure() {
      var vis = root.getBoundingClientRect().width / (root.offsetWidth || 1);
      dpr = Math.min(3, (window.devicePixelRatio || 1) * Math.max(1, vis || 1));
      W = root.offsetWidth; H = root.offsetHeight;
      fx.width = Math.round(W * dpr); fx.height = Math.round(H * dpr);
      fx.style.width = W + 'px'; fx.style.height = H + 'px';
      var p = rel(well, root);
      wellBox = { x: p.x, y: p.y, w: well.offsetWidth, h: well.offsetHeight };
      ink.width = Math.round(wellBox.w * dpr); ink.height = Math.round(wellBox.h * dpr);
      placeRing(true);
      drawInk(now());
      kick();
    }

    // ----- state -----
    var bloom = null;        // { p, x, y, t0, dur, ph[], R }
    var drop = null;         // { p, x0,y0,x1,y1,cx,cy, t0, dur, trail[] }
    var splash = [];         // particles
    var rings = [];          // { x,y,t0,c }
    var scramble = null;     // { from, to, t0 }
    var ringX = 0, ringV = 0, ringY = 0, ringTarget = 0, ringSize = 0;
    var raf = 0, busy = false;

    function placeRing(snap) {
      var i = idxOf(cur.hex);
      var b = sws[i < 0 ? 0 : i];
      ringSize = b.offsetWidth + 10;
      ring.style.width = ring.style.height = ringSize + 'px';
      ringTarget = b.offsetLeft - 5;
      ringY = b.offsetTop - 5;
      ring.style.opacity = i < 0 ? 0 : 1;
      if (snap) { ringX = ringTarget; ringV = 0; ring.style.transform = 'translate(' + ringX + 'px,' + ringY + 'px)'; }
    }

    // ----- ink well drawing -----
    function wellFill(ctx, p, w, h) {
      ctx.fillStyle = css(mix(WELL_BASE, p.c, .2));
      ctx.fillRect(0, 0, w, h);
      var g = ctx.createRadialGradient(w * .92, -h * .1, 0, w * .92, -h * .1, w * .85);
      g.addColorStop(0, css(p.c, .3)); g.addColorStop(1, css(p.c, 0));
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      var g2 = ctx.createLinearGradient(0, h, 0, h * .4);
      g2.addColorStop(0, 'rgba(5,7,12,.35)'); g2.addColorStop(1, 'rgba(5,7,12,0)');
      ctx.fillStyle = g2; ctx.fillRect(0, 0, w, h);
    }
    function blobPath(ctx, b, R, t, amp) {
      ctx.beginPath();
      var N = 120;
      for (var i = 0; i <= N; i++) {
        var a = i / N * Math.PI * 2;
        var n = Math.sin(3 * a + b.ph[0] + t * 1.3) * .5 + Math.sin(5 * a + b.ph[1] - t * 1.9) * .3 +
          Math.sin(8 * a + b.ph[2] + t * .7) * .18 + Math.sin(13 * a + b.ph[3]) * .08;
        var r = Math.max(0, R + amp * n);
        var x = b.x + Math.cos(a) * r, y = b.y + Math.sin(a) * r;
        if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
      }
      ctx.closePath();
    }
    function bloomR(b, t) { return easeOut(clamp(t, 0, 1), 2) * b.R; }
    function drawInk(tn) {
      var w = wellBox.w, h = wellBox.h, ctx = ictx;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!bloom) { wellFill(ctx, cur, w, h); return; }
      var b = bloom, t = clamp((tn - b.t0) / b.dur, 0, 1), sec = (tn - b.t0) / 1000;
      var R = bloomR(b, t), amp = Math.min(30, 8 + R * .22) * (1 - t * .55);
      wellFill(ctx, b.from, w, h);
      // feathered fringe
      ctx.save();
      [[26, .18], [14, .38], [6, .62]].forEach(function (f) {
        blobPath(ctx, b, R + f[0], sec, amp * 1.1);
        ctx.fillStyle = css(mix(WELL_BASE, b.p.c, .2), f[1]); ctx.fill();
      });
      ctx.restore();
      // the new well, clipped to the ink
      ctx.save();
      blobPath(ctx, b, R, sec, amp); ctx.clip();
      wellFill(ctx, b.p, w, h);
      // inner swirl rings
      ctx.lineWidth = 1.5;
      [[.78, .22], [.55, .14], [.32, .1]].forEach(function (r, k) {
        blobPath(ctx, { x: b.x, y: b.y, ph: [b.ph[2] + k, b.ph[0] - k, b.ph[3], b.ph[1]] }, R * r[0], sec * 1.4, amp * .8);
        ctx.strokeStyle = css(mix(b.p.c, [255, 255, 255], .25), r[1] * (1 - t)); ctx.stroke();
      });
      // glowing landing core
      var cg = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, Math.max(1, R * .7));
      cg.addColorStop(0, css(mix(b.p.c, [255, 255, 255], .3), .55 * (1 - t)));
      cg.addColorStop(1, css(b.p.c, 0));
      ctx.fillStyle = cg; ctx.fillRect(0, 0, w, h);
      ctx.restore();
      // bright front
      blobPath(ctx, b, R, sec, amp);
      ctx.save();
      ctx.shadowColor = b.p.hex; ctx.shadowBlur = 14;
      ctx.strokeStyle = css(mix(b.p.c, [255, 255, 255], .35), .85 * (1 - t * t)); ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }

    // ----- fx drawing -----
    function drawDrop(ctx, x, y, vx, vy, r, c) {
      var sp = Math.sqrt(vx * vx + vy * vy), ang = Math.atan2(vy, vx);
      var st = 1 + Math.min(1.1, sp / 900);
      ctx.save();
      ctx.translate(x, y); ctx.rotate(ang); ctx.scale(st, 1 / Math.sqrt(st));
      ctx.shadowColor = css(c, .9); ctx.shadowBlur = 16;
      var g = ctx.createRadialGradient(-r * .1, -r * .45, r * .1, 0, 0, r);
      g.addColorStop(0, css(mix(c, [255, 255, 255], .65)));
      g.addColorStop(.45, css(c)); g.addColorStop(1, css(mix(c, [0, 0, 0], .3)));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    function drawFx(tn) {
      var ctx = fctx;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      if (drop) {
        var d = drop, c = d.p.c, age = tn - d.t0;
        if (age < d.bead) { // bead swells out of the swatch
          var k = easeOut(age / d.bead, 2), r = 7 * k;
          ctx.save(); ctx.translate(d.x0, d.y0 + r * .4); ctx.scale(1 - k * .15, 1 + k * .35);
          drawDrop(ctx, 0, 0, 0, 0, r, c); ctx.restore();
        } else {
          var t = clamp((age - d.bead) / d.dur, 0, 1), u = Math.pow(t, 1.45);
          var x = (1 - u) * (1 - u) * d.x0 + 2 * u * (1 - u) * d.cx + u * u * d.x1;
          var y = (1 - u) * (1 - u) * d.y0 + 2 * u * (1 - u) * d.cy + u * u * d.y1;
          var vx = (x - d.lx) * 60, vy = (y - d.ly) * 60;
          d.trail.push([x, y]); if (d.trail.length > 12) d.trail.shift();
          for (var i = 0; i < d.trail.length - 1; i++) {
            var q = i / d.trail.length;
            ctx.fillStyle = css(mix(c, [255, 255, 255], .3), q * .45);
            ctx.beginPath(); ctx.arc(d.trail[i][0], d.trail[i][1], 1 + q * 4.5, 0, Math.PI * 2); ctx.fill();
          }
          drawDrop(ctx, x, y, vx, vy, 7, c);
          d.lx = x; d.ly = y;
          if (t >= 1) land(d, tn);
        }
      }
      // splash rings + flash
      rings = rings.filter(function (r) {
        var t = (tn - r.t0) / 620; if (t >= 1) return false;
        var e = easeOut(t, 3);
        if (t < .35) {
          var fg = ctx.createRadialGradient(r.x, r.y, 0, r.x, r.y, 46);
          fg.addColorStop(0, 'rgba(255,255,255,' + (.75 * (1 - t / .35)) + ')'); fg.addColorStop(1, css(r.c, 0));
          ctx.fillStyle = fg; ctx.fillRect(r.x - 46, r.y - 46, 92, 92);
        }
        ctx.save(); ctx.translate(r.x, r.y); ctx.scale(1, .62);
        ctx.strokeStyle = css(mix(r.c, [255, 255, 255], .4), .9 * (1 - t)); ctx.lineWidth = 2.2 * (1 - t) + .4;
        ctx.beginPath(); ctx.arc(0, 0, 6 + e * 46, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = css(r.c, .5 * (1 - t)); ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(0, 0, 4 + e * 26, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
        return true;
      });
      splash = splash.filter(function (s) {
        var t = (tn - s.t0) / 1000; if (t >= s.life) return false;
        var x = s.x + s.vx * t, y = s.y + s.vy * t + 900 * t * t / 2, k = 1 - t / s.life;
        ctx.fillStyle = css(mix(s.c, [255, 255, 255], .25), k);
        ctx.beginPath(); ctx.arc(x, y, s.r * (.5 + k * .5), 0, Math.PI * 2); ctx.fill();
        return true;
      });
    }

    function land(d, tn) {
      drop = null;
      var p = d.p, bx = d.x1 - wellBox.x, by = d.y1 - wellBox.y;
      rings.push({ x: d.x1, y: d.y1, t0: tn, c: p.c });
      for (var i = 0; i < 12; i++) {
        var a = -Math.PI * (.08 + .84 * Math.random()), sp = 90 + Math.random() * 170;
        splash.push({ x: d.x1, y: d.y1, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 1.4 + Math.random() * 2.2, life: .4 + Math.random() * .3, t0: tn, c: p.c });
      }
      var corners = [[0, 0], [wellBox.w, 0], [0, wellBox.h], [wellBox.w, wellBox.h]];
      var far = Math.max.apply(null, corners.map(function (q) { return Math.hypot(q[0] - bx, q[1] - by); }));
      bloom = { p: p, from: cur, x: bx, y: by, t0: tn, dur: pourMs, R: far + 44, ph: [0, 1, 2, 3].map(function () { return Math.random() * 6.28; }) };
      // record each tinted element's distance from the landing point
      tinted.forEach(function (el) {
        var o = rel(el, well);
        el._d = Math.hypot(o.x + el.offsetWidth / 2 - bx, o.y + el.offsetHeight / 2 - by);
        el._done = false;
      });
      commit(p, d.name);
    }

    function commit(p, name) {
      var prev = cur;
      cur = p; curName = name;
      applyRoot(p, name);
      setChecked(idxOf(p.hex));
      placeRing(false);
      scramble = { from: prev.hex, to: p.hex, t0: now() };
      live.textContent = 'Accent set to ' + name + ' ' + p.hex;
      onChange(p.hex, name);
    }

    // ----- main loop -----
    function frame() {
      raf = 0;
      var tn = now(), active = false;
      // ring spring
      var dt = 1 / 60, a = -320 * (ringX - ringTarget) - 24 * ringV;
      ringV += a * dt; ringX += ringV * dt;
      if (Math.abs(ringX - ringTarget) > .2 || Math.abs(ringV) > 2) active = true; else { ringX = ringTarget; ringV = 0; }
      var sx = 1 + Math.min(.45, Math.abs(ringV) / 1400);
      ring.style.transform = 'translate(' + ringX + 'px,' + ringY + 'px) scale(' + sx + ',' + (1 / Math.sqrt(sx)) + ')';
      // swatch squish
      sws.forEach(function (b) {
        if (b._press < 0) return;
        var s = (tn - b._press) / 1000;
        if (s > .7) { b._press = -1; b.style.transform = ''; return; }
        active = true;
        var k = 1 - .2 * Math.exp(-s * 7) * Math.cos(s * 20);
        b.style.transform = 'scale(' + (2 - k) * 1 + ',' + k + ')';
      });
      // bloom + element hits
      if (bloom) {
        active = true;
        var bt = (tn - bloom.t0) / bloom.dur, R = bloomR(bloom, bt) - 6;
        tinted.forEach(function (el) {
          if (!el._done && R >= el._d) { el._done = true; el._hit = tn; paint(el, bloom.p, '--tp'); }
        });
        drawInk(tn);
        if (bt >= 1) {
          tinted.forEach(function (el) { if (!el._done) { el._done = true; paint(el, bloom.p, '--tp'); } });
          bloom = null; drawInk(tn);
        }
      }
      tinted.forEach(function (el) {
        if (el._hit < 0) return;
        var s = (tn - el._hit) / 1000;
        if (s > .5) { el._hit = -1; el.style.transform = ''; el.style.filter = ''; return; }
        active = true;
        var k = Math.sin(Math.min(1, s / .42) * Math.PI) * Math.exp(-s * 2.5);
        el.style.transform = 'scale(' + (1 + .14 * k) + ')';
        el.style.filter = 'brightness(' + (1 + .5 * k) + ')';
      });
      // hex scramble
      if (scramble) {
        var st = (tn - scramble.t0) / 520, out = '#';
        for (var i = 1; i < 7; i++) {
          var settle = .15 + i * .12;
          out += st >= settle ? scramble.to[i] : HEXCH[(Math.random() * 16) | 0];
        }
        hexEl.textContent = out;
        if (st >= 1) { hexEl.textContent = scramble.to; scramble = null; } else active = true;
      }
      if (drop || rings.length || splash.length) active = true;
      drawFx(tn);
      if (active) raf = requestAnimationFrame(frame); else busy = false;
    }
    function kick() { if (!raf) raf = requestAnimationFrame(frame); }

    // ----- picking -----
    function pick(hex, from, name) {
      hex = parseHex(hex); if (!hex) return false;
      var p = palette(hex);
      name = name || nameOf(hex);
      if (hex === cur.hex && !drop && !bloom) { pressSw(idxOf(hex)); return true; }
      if (bloom) { // finish the running bloom instantly
        tinted.forEach(function (el) { paint(el, bloom.p, '--tp'); el._done = true; });
        bloom = null;
      }
      if (reduced() || !well.offsetWidth) {
        tinted.forEach(function (el) { paint(el, p, '--tp'); });
        commit(p, name);
        drawInk(now()); kick();
        return true;
      }
      var i = idxOf(hex);
      pressSw(i);
      // start point: swatch (or custom dot) centre
      var src = from || (i >= 0 ? sws[i] : dot);
      var o = rel(src, root), x0 = o.x + src.offsetWidth / 2, y0 = o.y + src.offsetHeight * (src === dot ? .3 : .78);
      // landing: roughly under the source, inside the well's upper half
      var lx = clamp(x0 - wellBox.x + (Math.random() - .5) * 60, wellBox.w * .2, wellBox.w * .8);
      var ly = wellBox.h * (.3 + Math.random() * .22);
      var x1 = wellBox.x + lx, y1 = wellBox.y + ly;
      var up = y1 < y0;
      var dist = Math.hypot(x1 - x0, y1 - y0);
      drop = {
        p: p, name: name, x0: x0, y0: y0, x1: x1, y1: y1, lx: x0, ly: y0,
        cx: (x0 + x1) / 2, cy: Math.min(y0, y1) - (up ? 90 : 26),
        t0: now(), bead: 190, dur: clamp(300 + dist * .9, 380, 760), trail: []
      };
      if (src === dot) drop.bead = 120;
      kick();
      return true;
    }
    function pressSw(i) { if (i >= 0) { sws[i]._press = now(); kick(); } }

    // ----- events -----
    function onSw(e) {
      var b = e.target.closest('.tint__sw'); if (!b) return;
      var c = colors[+b.dataset.i];
      pick(c.hex, b, c.name);
    }
    function onKey(e) {
      var b = e.target.closest('.tint__sw'); if (!b) return;
      var i = +b.dataset.i, n = sws.length, j = -1;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') j = (i + 1) % n;
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') j = (i - 1 + n) % n;
      else if (e.key === 'Home') j = 0;
      else if (e.key === 'End') j = n - 1;
      if (j < 0) return;
      e.preventDefault();
      sws[j].focus();
      pick(colors[j].hex, sws[j], colors[j].name);
    }
    group.addEventListener('click', onSw);
    group.addEventListener('keydown', onKey);

    var copyT = 0;
    function onCopy() {
      var done = function () {
        copyBtn.classList.add('is-copied'); copyBtn.setAttribute('aria-label', 'Copied');
        live.textContent = cur.hex + ' copied';
        clearTimeout(copyT);
        copyT = setTimeout(function () { copyBtn.classList.remove('is-copied'); copyBtn.setAttribute('aria-label', 'Copy hex value'); }, 1400);
      };
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(cur.hex).then(done, done);
        else done();
      } catch (err) { done(); }
    }
    copyBtn.addEventListener('click', onCopy);

    function onInput() {
      var h = parseHex(input.value);
      dot.style.setProperty('--dot', h || '#2b3144');
      field.classList.remove('is-bad');
    }
    function onSubmit(e) {
      e.preventDefault();
      var h = parseHex(input.value);
      if (!h) { field.classList.add('is-bad'); live.textContent = 'Enter a hex colour like #7C5CFF'; return; }
      pick(h, dot, nameOf(h));
    }
    if (form) { input.addEventListener('input', onInput); form.addEventListener('submit', onSubmit); }

    var ro = window.ResizeObserver ? new ResizeObserver(function () { measure(); }) : null;
    if (ro) ro.observe(root); else window.addEventListener('resize', measure);
    measure();

    var api = {
      set: function (c, o) {
        var i = typeof c === 'number' ? c : idxOf(parseHex(c) || '');
        if (o && o.animate === false) {
          var h = i >= 0 ? colors[i].hex : parseHex(c); if (!h) return api;
          var p = palette(h); bloom = null; drop = null;
          tinted.forEach(function (el) { paint(el, p, '--tp'); });
          commit(p, nameOf(h)); scramble = null; hexEl.textContent = h; placeRing(true); drawInk(now()); kick();
          return api;
        }
        if (i >= 0) pick(colors[i].hex, sws[i], colors[i].name); else pick(c, dot);
        return api;
      },
      pour: function (hex) { if (input) { input.value = parseHex(hex) || hex; onInput(); } pick(hex, dot); return api; },
      value: function () { return { hex: cur.hex, name: curName }; },
      next: function () { var i = idxOf(cur.hex); return api.set((i + 1) % colors.length); },
      prev: function () { var i = idxOf(cur.hex); return api.set((i - 1 + colors.length) % colors.length); },
      colors: function () { return colors.slice(); },
      destroy: function () {
        cancelAnimationFrame(raf); if (ro) ro.disconnect(); else window.removeEventListener('resize', measure);
        root.innerHTML = userPreview; root.classList.remove('tint'); delete root._tint;
      }
    };
    root._tint = api;
    return api;
  }

  window.Tint = { mount: mount };
  function auto() {
    [].forEach.call(document.querySelectorAll('[data-tint-picker]'), function (el) {
      if (!el.hasAttribute('data-tint-manual')) mount(el);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', auto); else auto();
})();
