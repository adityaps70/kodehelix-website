/*! Iris — aperture photo carousel · Kodehelix UI · kodehelix.in */
(function () {
  'use strict';

  var STOPS = [1.4, 2, 2.8, 4, 5.6, 8, 11, 16, 22];
  var PI = Math.PI, TAU = PI * 2;
  var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  var uid = 0;

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function inOutCubic(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function outCubic(t) { return 1 - Math.pow(1 - t, 3); }
  function outQuart(t) { return 1 - Math.pow(1 - t, 4); }
  function outBack(t) { var c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function icon(p, cls) {
    return '<svg class="' + (cls || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>';
  }
  // Kodehelix-style aperture glyph: a ring with six blades that pinwheel in
  function apertureGlyph() {
    var d = '', i, a, x1, y1, x2, y2;
    for (i = 0; i < 6; i++) {
      a = i * TAU / 6 - PI / 2;
      x1 = 12 + 8.5 * Math.cos(a); y1 = 12 + 8.5 * Math.sin(a);
      x2 = 12 + 3.6 * Math.cos(a + 2.1); y2 = 12 + 3.6 * Math.sin(a + 2.1);
      d += 'M' + x1.toFixed(2) + ' ' + y1.toFixed(2) + 'L' + x2.toFixed(2) + ' ' + y2.toFixed(2);
    }
    return icon('<circle cx="12" cy="12" r="8.5"/><path d="' + d + '"/>');
  }
  var ICON = {
    prev: icon('<path d="M14.5 6.5 9 12l5.5 5.5"/>'),
    next: icon('<path d="M9.5 6.5 15 12l-5.5 5.5"/>'),
    play: icon('<path d="M9 7.2v9.6l7.6-4.8z"/>'),
    pause: icon('<path d="M9.5 7v10M14.5 7v10"/>'),
    mark: apertureGlyph()
  };

  function readFigures(root) {
    var out = [];
    [].forEach.call(root.children, function (f) {
      if (f.tagName !== 'FIGURE') return;
      var img = f.querySelector('img'), cap = f.querySelector('figcaption'), d = f.dataset;
      if (cap) cap.parentNode.removeChild(cap);
      out.push({
        src: img ? img.getAttribute('src') : null, alt: img ? img.alt : '',
        html: img ? null : f.innerHTML,
        title: d.title || (cap ? cap.textContent.trim() : ''), caption: d.caption || '',
        meta: d.meta || '', fstop: parseFloat(d.fstop) || 0
      });
    });
    return out;
  }

  // clone slide markup for a thumbnail, renaming ids so SVG references stay unique
  function thumbHtml(s, n) {
    if (s.src) return '<img src="' + esc(s.thumb || s.src) + '" alt="" loading="lazy" draggable="false">';
    var h = s.thumb || s.html || '';
    (h.match(/\bid="([^"]+)"/g) || []).forEach(function (m) {
      var id = m.slice(4, -1), nid = id + '-t' + n;
      h = h.split('id="' + id + '"').join('id="' + nid + '"').split('#' + id + ')').join('#' + nid + ')').split('"#' + id + '"').join('"#' + nid + '"');
    });
    return '<div class="iris__html">' + h + '</div>';
  }

  function mount(root, opt) {
    if (!root || root.__iris) return root && root.__iris;
    var ds = root.dataset;
    var o = {
      slides: null, start: 0,
      autoplay: ds.irisAutoplay != null && ds.irisAutoplay !== 'false',
      interval: +ds.irisInterval || 4500, loop: ds.irisLoop !== 'false',
      title: ds.irisTitle || '', subtitle: ds.irisSubtitle || '', label: ds.irisLabel || 'Photo gallery',
      duration: 1150, blades: 7, onChange: null
    };
    for (var k in opt || {}) o[k] = opt[k];
    var slides = o.slides ? o.slides.slice() : readFigures(root);
    var N = slides.length;
    if (!N) return null;
    var id = 'iris' + (++uid);
    var cur = clamp(o.start | 0, 0, N - 1);

    // ---------- markup ----------
    var h = '';
    if (o.title || o.subtitle || o.autoplay !== null) {
      h += '<div class="iris__head"><span class="iris__mark">' + ICON.mark + '</span><div class="iris__titles">' +
        (o.title ? '<b class="iris__title">' + esc(o.title) + '</b>' : '') +
        (o.subtitle ? '<span class="iris__sub">' + esc(o.subtitle) + '</span>' : '') + '</div>' +
        '<button type="button" class="iris__play" aria-pressed="false" aria-label="Play slideshow">' +
        '<svg class="iris__ring" viewBox="0 0 40 40" aria-hidden="true"><circle class="iris__trk" cx="20" cy="20" r="17"/><circle class="iris__bar" cx="20" cy="20" r="17" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100"/></svg>' +
        '<span class="iris__pi">' + ICON.play + '</span></button></div>';
    }
    h += '<div class="iris__frame" tabindex="0" aria-describedby="' + id + '-live">';
    slides.forEach(function (s, i) {
      h += '<div class="iris__slide' + (i === cur ? ' is-on' : '') + '" role="group" aria-roledescription="slide" aria-label="' + (i + 1) + ' of ' + N + (s.title ? ': ' + esc(s.title) : '') + '"' + (i === cur ? '' : ' aria-hidden="true"') + '><div class="iris__media">' +
        (s.src ? '<img src="' + esc(s.src) + '" alt="' + esc(s.alt || s.title) + '" draggable="false">' : '<div class="iris__html">' + (s.html || '') + '</div>') +
        '</div></div>';
    });
    h += '<div class="iris__exp" aria-hidden="true"></div><canvas class="iris__blades" aria-hidden="true"></canvas>' +
      '<div class="iris__hud" aria-hidden="true">' +
      '<span class="iris__pill iris__fs">' + ICON.mark + '<span>f/<b class="iris__fsv">2.8</b></span></span>' +
      '<span class="iris__pill iris__count"><span class="iris__roll"><span>' + pad(cur + 1) + '</span></span><i>/ ' + pad(N) + '</i></span>' +
      '<span class="iris__af"><i class="tl"></i><i class="tr"></i><i class="bl"></i><i class="br"></i></span>' +
      '</div><div class="iris__cap" aria-hidden="true"><div class="iris__ct"><b></b><span></span></div><span class="iris__cm"></span></div></div>' +
      '<div class="iris__foot"><button type="button" class="iris__nav iris__prev" aria-label="Previous photo">' + ICON.prev + '</button>' +
      '<div class="iris__strip" role="group" aria-label="Choose a photo">';
    slides.forEach(function (s, i) {
      h += '<button type="button" class="iris__thumb" aria-label="Photo ' + (i + 1) + (s.title ? ': ' + esc(s.title) : '') + '"' + (i === cur ? ' aria-current="true"' : '') + '>' + thumbHtml(s, uid + '-' + i) + '</button>';
    });
    h += '<span class="iris__marker" aria-hidden="true"></span></div><button type="button" class="iris__nav iris__next" aria-label="Next photo">' + ICON.next + '</button></div>' +
      '<p class="iris__sr" id="' + id + '-live" aria-live="polite"></p>';

    root.classList.add('iris');
    root.setAttribute('role', 'region');
    root.setAttribute('aria-roledescription', 'carousel');
    if (!root.hasAttribute('aria-label')) root.setAttribute('aria-label', o.title || o.label);
    root.innerHTML = h;

    var $ = function (s) { return root.querySelector(s); };
    var frame = $('.iris__frame'), canvas = $('.iris__blades'), ctx = canvas.getContext('2d');
    var slideEls = root.querySelectorAll('.iris__slide'), mediaEls = root.querySelectorAll('.iris__media');
    var thumbs = root.querySelectorAll('.iris__thumb'), strip = $('.iris__strip'), marker = $('.iris__marker');
    var exp = $('.iris__exp'), fsv = $('.iris__fsv'), fsPill = $('.iris__fs'), roll = $('.iris__roll');
    var capEl = $('.iris__cap'), capT = $('.iris__ct b'), capS = $('.iris__ct span'), capM = $('.iris__cm');
    var live = $('.iris__sr'), playBtn = $('.iris__play'), bar = $('.iris__bar'), pi = $('.iris__pi');

    var W = 0, H = 0, dpr = 1;
    var anim = null, queued = null, tweens = [], raf = 0, last = 0;
    var mk = { x: 0, w: 0, vx: 0, vw: 0, tx: 0, tw: 0, init: false };
    var playing = false, held = 0, acc = 0, fsShown = '', fsPop = -1e9;
    var destroyed = false;

    function baseStop(i) { return slides[i].fstop || 2.8; }
    function setStop(v, t) {
      var txt = String(v);
      if (txt !== fsShown) { fsShown = txt; fsv.textContent = txt; fsPop = t; }
    }
    function setCaption(i) {
      var s = slides[i];
      capT.textContent = s.title || ''; capS.textContent = s.caption || ''; capM.textContent = s.meta || '';
      capEl.style.display = (s.title || s.caption || s.meta) ? '' : 'none';
    }
    function announce(i) { live.textContent = 'Photo ' + (i + 1) + ' of ' + N + (slides[i].title ? ': ' + slides[i].title : ''); }

    function size() {
      var r = frame.getBoundingClientRect();
      W = r.width; H = r.height; dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(W * dpr)); canvas.height = Math.max(1, Math.round(H * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!anim) ctx.clearRect(0, 0, W, H);
      mk.init = false; kick();
    }

    // ---------- the aperture ----------
    // open: 1 = fully open (blades outside the frame), 0 = shut
    function drawBlades(open, phi, glint, ring) {
      ctx.clearRect(0, 0, W, H);
      var cx = W / 2, cy = H / 2, B = o.blades, half = Math.hypot(W, H) / 2;
      var Rmax = half / Math.cos(PI / B) * 1.04, r = Rmax * clamp(open, 0, 1.2), L = half * 3.2;
      var st = getComputedStyle(root);
      var c1 = st.getPropertyValue('--iris-blade').trim() || '#1a1f2b', c2 = st.getPropertyValue('--iris-blade-2').trim() || '#090b10';
      var edge = st.getPropertyValue('--iris-edge').trim() || '#8fa3ff';
      if (open < 1.0) {
        for (var j = 0; j <= B; j++) {
          var i = j % B, a = phi + i * TAU / B, mid = a + PI / B;
          var vx = cx + r * Math.cos(a), vy = cy + r * Math.sin(a);
          var dx = Math.cos(mid + PI / 2), dy = Math.sin(mid + PI / 2), nx = Math.cos(mid), ny = Math.sin(mid);
          ctx.save();
          if (j === B) { // re-draw the first blade on top of the last one (but under the second), so the pinwheel overlaps evenly all round
            var a1 = phi + TAU / B, m1 = a1 + PI / B, ux = cx + r * Math.cos(a1), uy = cy + r * Math.sin(a1);
            var ex = Math.cos(m1 + PI / 2), ey = Math.sin(m1 + PI / 2), fx = Math.cos(m1), fy = Math.sin(m1);
            ctx.beginPath(); ctx.rect(-W, -H, W * 3, H * 3);
            ctx.moveTo(ux, uy); ctx.lineTo(ux + ex * L, uy + ey * L); ctx.lineTo(ux + (ex + fx) * L, uy + (ey + fy) * L); ctx.lineTo(ux + fx * L, uy + fy * L); ctx.closePath();
            ctx.clip('evenodd');
          }
          ctx.beginPath();
          ctx.moveTo(vx, vy); ctx.lineTo(vx + dx * L, vy + dy * L);
          ctx.lineTo(vx + (dx + nx) * L, vy + (dy + ny) * L); ctx.lineTo(vx + nx * L, vy + ny * L); ctx.closePath();
          var g = ctx.createLinearGradient(vx, vy, vx + nx * half * .9, vy + ny * half * .9);
          g.addColorStop(0, c1); g.addColorStop(1, c2);
          ctx.fillStyle = g;
          ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = 14; ctx.shadowOffsetX = -nx * 3; ctx.shadowOffsetY = -ny * 3;
          ctx.fill();
          ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0;
          // metal sheen along the blade
          var sh = ctx.createLinearGradient(vx, vy, vx + dx * half, vy + dy * half);
          sh.addColorStop(0, 'rgba(255,255,255,.0)'); sh.addColorStop(.35, 'rgba(255,255,255,' + (i % 2 ? .05 : .085) + ')'); sh.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = sh; ctx.fill();
          // lit inner edge
          ctx.beginPath(); ctx.moveTo(vx, vy); ctx.lineTo(vx + dx * L, vy + dy * L);
          ctx.globalAlpha = .35 + .5 * (1 - open);
          ctx.strokeStyle = edge; ctx.lineWidth = 1.4; ctx.stroke();
          ctx.globalAlpha = 1;
          ctx.restore();
        }
        // engraved ring hint where the housing would be
        ctx.beginPath(); ctx.arc(cx, cy, Math.max(r * Math.cos(PI / B) + 10, 1), 0, TAU);
        ctx.strokeStyle = 'rgba(143,163,255,' + (.12 * (1 - open)) + ')'; ctx.lineWidth = 1; ctx.stroke();
      }
      if (glint > 0) { // the instant of the exposure: a star glint at the centre
        ctx.save(); ctx.translate(cx, cy); ctx.globalCompositeOperation = 'lighter';
        var s = Math.min(W, H) * (.08 + .12 * glint);
        var rg = ctx.createRadialGradient(0, 0, 0, 0, 0, s);
        rg.addColorStop(0, 'rgba(255,255,255,' + glint + ')'); rg.addColorStop(.3, 'rgba(143,214,255,' + .55 * glint + ')'); rg.addColorStop(1, 'rgba(34,195,238,0)');
        ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(0, 0, s, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(220,240,255,' + .9 * glint + ')';
        for (var q = 0; q < 2; q++) { if (q) ctx.rotate(PI / 2); ctx.beginPath(); ctx.ellipse(0, 0, s * (1.7 - q * .5), 1.3, 0, 0, TAU); ctx.fill(); }
        ctx.restore();
      }
      if (ring) { // shockwave as it reopens
        ctx.beginPath(); ctx.arc(cx, cy, ring.r, 0, TAU);
        ctx.strokeStyle = 'rgba(34,195,238,' + ring.a + ')'; ctx.lineWidth = 2 + 3 * ring.a; ctx.stroke();
        ctx.beginPath(); ctx.arc(cx, cy, ring.r * .82, 0, TAU);
        ctx.strokeStyle = 'rgba(143,163,255,' + ring.a * .5 + ')'; ctx.lineWidth = 1; ctx.stroke();
      }
    }

    // ---------- slide swap ----------
    function swap(to, dir, t) {
      slideEls[cur].classList.remove('is-on'); slideEls[cur].setAttribute('aria-hidden', 'true');
      mediaEls[cur].style.filter = ''; mediaEls[cur].style.transform = '';
      thumbs[cur].removeAttribute('aria-current');
      var from = cur; cur = to;
      slideEls[cur].classList.add('is-on'); slideEls[cur].removeAttribute('aria-hidden');
      thumbs[cur].setAttribute('aria-current', 'true');
      rollCount(pad(cur + 1), dir, t);
      setCaption(cur); announce(cur);
      follow(t);
      if (typeof o.onChange === 'function') o.onChange(cur, slides[cur], from);
    }
    function rollCount(txt, dir, t) {
      var old = roll.firstElementChild, nw = document.createElement('span');
      nw.textContent = txt;
      if (mq.matches) { roll.innerHTML = ''; roll.appendChild(nw); return; }
      while (roll.children.length > 1) roll.removeChild(roll.firstElementChild);
      old = roll.firstElementChild;
      nw.style.position = 'absolute'; nw.style.left = '0';
      roll.appendChild(nw);
      tween(t, 420, function (p) {
        var e = outBack(p), y = (1 - e) * 100 * dir;
        nw.style.transform = 'translateY(' + y + '%)';
        if (old) { old.style.transform = 'translateY(' + (-e * 100 * dir) + '%)'; old.style.opacity = String(1 - p); }
      }, function () { if (old && old.parentNode) roll.removeChild(old); nw.style.position = ''; nw.style.transform = ''; });
    }
    function follow(t) { // keep the active thumb in view
      var th = thumbs[cur], from = strip.scrollLeft;
      var target = clamp(th.offsetLeft + th.offsetWidth / 2 - strip.clientWidth / 2, 0, strip.scrollWidth - strip.clientWidth);
      if (Math.abs(target - from) < 1) return;
      tween(t, 500, function (p) { strip.scrollLeft = from + (target - from) * outCubic(p); });
    }

    function tween(t0, d, fn, done) { tweens.push({ t0: t0, d: d, fn: fn, done: done }); kick(); }

    function go(i, dirHint) {
      if (destroyed || !N) return;
      if (o.loop) i = (i % N + N) % N; else i = clamp(i, 0, N - 1);
      if (anim) { queued = [i, dirHint]; return; }
      if (i === cur) return;
      var t = performance.now();
      var dir = dirHint || (i > cur ? 1 : -1);
      acc = 0;
      if (mq.matches) { // calm version: quick cross-fade, no blades
        swap(i, dir, t);
        var el = slideEls[cur];
        tween(t, 260, function (p) { el.style.opacity = String(p); }, function () { el.style.opacity = ''; });
        setStop(baseStop(cur), t);
        return;
      }
      anim = { to: i, dir: dir, t0: t, swapped: false, from: cur };
      kick();
    }

    function frameAnim(t) {
      var D = o.duration, e = t - anim.t0, c1 = .38 * D, c2 = .46 * D;
      var open, closedFor;
      if (e < c1) open = 1 - inOutCubic(e / c1);
      else if (e < c2) open = 0;
      else open = outCubic(clamp((e - c2) / (D - c2), 0, 1));
      if (!anim.swapped && e >= c1) { swap(anim.to, anim.dir, t); anim.swapped = true; }
      var phi = -PI / 2 + (1 - open) * 1.15 * anim.dir;
      var glint = 0, ring = null;
      if (e >= c1 * .8 && e < c2 + 160) { closedFor = (e - c1 * .8) / (c2 + 160 - c1 * .8); glint = Math.sin(PI * clamp(closedFor, 0, 1)); }
      if (e >= c2) {
        var rp = clamp((e - c2) / (D * .55), 0, 1);
        if (rp < 1) ring = { r: outCubic(rp) * Math.hypot(W, H) * .42, a: .7 * (1 - rp) };
      }
      drawBlades(open, phi, glint, ring);

      // old frame darkens and creeps in as the blades close; new frame pulls focus as they open
      var m = mediaEls[cur];
      if (!anim.swapped) {
        var k = clamp(e / c1, 0, 1);
        m.style.transform = 'scale(' + (1 + .045 * k) + ')';
        m.style.filter = 'brightness(' + (1 - .35 * k) + ')';
      } else {
        var f = outCubic(clamp((e - c2) / (D - c2 + 280), 0, 1));
        m.style.transform = 'scale(' + (1.12 - .12 * f) + ')';
        m.style.filter = f >= 1 ? '' : 'blur(' + (10 * (1 - f)).toFixed(2) + 'px) saturate(' + (.55 + .45 * f).toFixed(3) + ') brightness(' + (1.25 - .25 * f).toFixed(3) + ')';
      }
      var bloom = e >= c2 ? Math.pow(1 - clamp((e - c2) / (D * .5), 0, 1), 2) : 0;
      exp.style.opacity = (bloom * .55).toFixed(3);

      // aperture readout follows the blades
      var bi = STOPS.indexOf(anim.swapped ? baseStop(cur) : baseStop(anim.from));
      if (bi < 0) bi = 2;
      setStop(STOPS[Math.round(bi + (STOPS.length - 1 - bi) * (1 - open))], t);

      // autofocus brackets drift out while closing, snap in when the new frame is sharp
      var af;
      if (!anim.swapped) af = inOutCubic(clamp(e / c1, 0, 1));
      else af = 1 - outBack(clamp((e - c2) / (D - c2 + 120), 0, 1));
      root.style.setProperty('--iris-af', af.toFixed(3));
      var lock = e > D - 60 ? Math.max(0, 1 - (e - D + 60) / 700) : 0;
      root.style.setProperty('--iris-lock', lock.toFixed(3));

      // caption leaves before the blades meet, returns once it is open
      var cv = !anim.swapped ? 1 - clamp(e / (c1 * .6), 0, 1) : clamp((e - c2 - 80) / 380, 0, 1);
      var ce = anim.swapped ? outCubic(cv) : cv;
      capEl.style.opacity = ce.toFixed(3); capEl.style.transform = 'translateY(' + ((1 - ce) * 10).toFixed(2) + 'px)';

      if (e >= D + 700) {
        ctx.clearRect(0, 0, W, H);
        m.style.filter = ''; m.style.transform = ''; exp.style.opacity = '0';
        root.style.setProperty('--iris-af', '0'); root.style.setProperty('--iris-lock', '0');
        capEl.style.opacity = ''; capEl.style.transform = '';
        anim = null;
        if (queued) { var q = queued; queued = null; go(q[0], q[1]); }
      }
    }

    function frameMarker(t, dt) {
      var th = thumbs[cur];
      mk.tx = th.offsetLeft - 3; mk.tw = th.offsetWidth + 6;
      if (!mk.init || mq.matches) { mk.x = mk.tx; mk.w = mk.tw; mk.vx = mk.vw = 0; mk.init = true; }
      else {
        var K = 210, C = 19;
        mk.vx += (K * (mk.tx - mk.x) - C * mk.vx) * dt; mk.x += mk.vx * dt;
        // the frame stretches toward where it is going, then settles
        mk.vw += (K * (mk.tw + Math.min(Math.abs(mk.vx) * .045, 28) - mk.w) - C * mk.vw) * dt; mk.w += mk.vw * dt;
      }
      marker.style.transform = 'translateX(' + mk.x.toFixed(2) + 'px)';
      marker.style.width = mk.w.toFixed(2) + 'px';
      return Math.abs(mk.tx - mk.x) > .2 || Math.abs(mk.vx) > .2 || Math.abs(mk.tw - mk.w) > .2 || Math.abs(mk.vw) > .2;
    }

    function tick(t) {
      raf = 0;
      if (destroyed) return;
      var dt = Math.min(.034, Math.max(0, (t - (last || t)) / 1000)); last = t;
      var more = false;
      if (anim) { frameAnim(t); more = true; }
      for (var i = tweens.length - 1; i >= 0; i--) {
        var w = tweens[i], p = clamp((t - w.t0) / w.d, 0, 1);
        if (t < w.t0) { more = true; continue; }
        w.fn(p);
        if (p >= 1) { tweens.splice(i, 1); if (w.done) w.done(); } else more = true;
      }
      if (frameMarker(t, dt)) more = true;
      var pop = clamp((t - fsPop) / 260, 0, 1);
      fsPill.style.transform = pop < 1 ? 'scale(' + (1 + .12 * (1 - outCubic(pop))).toFixed(3) + ')' : '';
      if (pop < 1) more = true;
      if (playing) {
        if (!held && !anim && !document.hidden) acc += dt * 1000;
        var pr = clamp(acc / o.interval, 0, 1);
        bar.setAttribute('stroke-dashoffset', (100 - pr * 100).toFixed(2));
        if (acc >= o.interval) { acc = 0; go(cur + 1, 1); }
        more = true;
      }
      if (more) kick(); else last = 0;
    }
    function kick() { if (!raf && !destroyed) raf = requestAnimationFrame(tick); }

    // ---------- autoplay ----------
    function setPlaying(v) {
      playing = !!v; acc = 0;
      if (playBtn) {
        playBtn.setAttribute('aria-pressed', String(playing));
        playBtn.setAttribute('aria-label', playing ? 'Pause slideshow' : 'Play slideshow');
        pi.innerHTML = playing ? ICON.pause : ICON.play;
        if (!playing) bar.setAttribute('stroke-dashoffset', '100');
      }
      kick();
    }

    // ---------- input ----------
    var on = function (el, ev, fn, opts) { el.addEventListener(ev, fn, opts); };
    on($('.iris__prev'), 'click', function () { go(cur - 1, -1); });
    on($('.iris__next'), 'click', function () { go(cur + 1, 1); });
    [].forEach.call(thumbs, function (b, i) { on(b, 'click', function () { go(i); }); });
    if (playBtn) on(playBtn, 'click', function () { setPlaying(!playing); });
    on(root, 'keydown', function (e) {
      if (e.target === playBtn) return;
      var k = e.key;
      if (k === 'ArrowRight') go(cur + 1, 1); else if (k === 'ArrowLeft') go(cur - 1, -1);
      else if (k === 'Home') go(0, -1); else if (k === 'End') go(N - 1, 1);
      else return;
      e.preventDefault();
      if (e.target.classList.contains('iris__thumb')) setTimeout(function () { thumbs[anim ? anim.to : cur].focus({ preventScroll: true }); }, 0);
    });
    on(root, 'pointerenter', function (e) { if (e.pointerType === 'mouse') held |= 1; });
    on(root, 'pointerleave', function () { held &= ~1; });
    on(root, 'focusin', function () { held |= 2; });
    on(root, 'focusout', function (e) { if (!root.contains(e.relatedTarget)) held &= ~2; });

    var sx = null, sy = 0, sid = null;
    on(frame, 'pointerdown', function (e) { if (e.button) return; sx = e.clientX; sy = e.clientY; sid = e.pointerId; });
    on(frame, 'pointermove', function (e) {
      if (sx === null || e.pointerId !== sid || anim) return;
      var dx = e.clientX - sx;
      if (Math.abs(dx) > 6) mediaEls[cur].style.transform = 'translateX(' + (dx * .18).toFixed(1) + 'px) scale(1.02)';
    });
    function up(e) {
      if (sx === null || e.pointerId !== sid) return;
      var dx = e.clientX - sx, dy = e.clientY - sy; sx = null;
      if (!anim) mediaEls[cur].style.transform = '';
      if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy)) go(cur + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
    }
    on(frame, 'pointerup', up); on(frame, 'pointercancel', up);

    var ro = null;
    if (window.ResizeObserver) { ro = new ResizeObserver(size); ro.observe(frame); } else on(window, 'resize', size);

    // ---------- start ----------
    setCaption(cur); setStop(baseStop(cur), -1e9); size();
    if (o.autoplay) setPlaying(true);

    var api = {
      next: function () { go(cur + 1, 1); },
      prev: function () { go(cur - 1, -1); },
      go: function (i) { go(i); },
      play: function () { setPlaying(true); },
      pause: function () { setPlaying(false); },
      toggle: function () { setPlaying(!playing); },
      index: function () { return cur; },
      isPlaying: function () { return playing; },
      destroy: function () {
        destroyed = true; if (raf) cancelAnimationFrame(raf); if (ro) ro.disconnect();
        root.__iris = null;
      }
    };
    root.__iris = api;
    return api;
  }

  window.Iris = { mount: mount, version: '1.0.0' };
  function auto() {
    [].forEach.call(document.querySelectorAll('[data-iris]:not([data-iris-manual])'), function (el) { mount(el); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', auto); else auto();
})();
