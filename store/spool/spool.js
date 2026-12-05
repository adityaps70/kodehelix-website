/* Spool: a select menu that unrolls like tape off a spool.
   Kodehelix UI · kodehelix.in · plain JS, zero dependencies.
   Spool.mount(el, options) -> controller. Auto-mounts [data-spool] unless data-spool-manual is set. */
(function () {
  'use strict';
  var uid = 0;
  var mq = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  function reduced() { return !!(mq && mq.matches); }
  function now() { return performance.now(); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function el(tag, cls) { var e = document.createElement(tag); if (cls) e.className = cls; return e; }
  function txt(s) { return s == null ? '' : String(s); }
  var outBack = function (t) { var s = 1.3; t = Math.pow(t, 1.45) - 1; return t * t * ((s + 1) * t + s) + 1; };
  var inCubic = function (t) { return t * t * t; };
  var outCubic = function (t) { return 1 - Math.pow(1 - t, 3); };

  var REEL = '<svg viewBox="0 0 24 24" aria-hidden="true"><g class="spool__wheel">' +
    '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="2.6"/>' +
    '<path d="M12 9.4V3.5M14.25 13.3l5.1 2.95M9.75 13.3l-5.1 2.95"/></g>' +
    '<path d="M12 20.5h9" opacity=".55"/></svg>';
  var CHECK = '<svg class="spool__ck" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7"/></svg>';

  function fromSelect(sel) {
    return [].map.call(sel.options, function (o) {
      return { value: o.value, label: o.textContent.trim(), sub: o.getAttribute('data-sub'), meta: o.getAttribute('data-meta'),
        tone: o.getAttribute('data-tone'), badge: o.getAttribute('data-badge'), disabled: o.disabled };
    });
  }

  function mount(root, opts) {
    if (!root) throw new Error('Spool.mount: element not found');
    if (root._spool) return root._spool;
    opts = opts || {};
    var id = 'spool' + (++uid);
    var native = root.querySelector('select');
    var items = opts.options ? opts.options.slice() : native ? fromSelect(native) : [];
    var maxVisible = opts.maxVisible || 6;
    var dur = opts.duration || 720;
    var placeholder = opts.placeholder || root.getAttribute('data-placeholder') || 'Choose…';
    var sel = -1, active = -1, isOpen = false, L = 0, H = 0, rowH = 52, PAD = 6;
    var anim = null, raf = 0, last = 0, my = 0, mv = 0, ty = 0, wob = 0, wv = 0, pickT = 0, typed = '', typedT = 0;

    root.classList.add('spool');
    if (native) native.classList.add('spool__native'), native.tabIndex = -1, native.setAttribute('aria-hidden', 'true');

    var label = el('span', 'spool__label');
    label.id = id + '-label';
    label.textContent = opts.label || root.getAttribute('data-label') || '';
    var trig = el('button', 'spool__trigger');
    trig.type = 'button';
    trig.id = id + '-btn';
    trig.setAttribute('role', 'combobox');
    trig.setAttribute('aria-haspopup', 'listbox');
    trig.setAttribute('aria-expanded', 'false');
    trig.setAttribute('aria-controls', id + '-list');
    trig.setAttribute('aria-labelledby', id + '-label ' + id + '-btn');
    trig.innerHTML = '<span class="spool__face"><span class="spool__badge"></span><span class="spool__val">' +
      '<span class="spool__vl"></span><span class="spool__vs"></span></span></span><span class="spool__reel">' + REEL + '</span>';
    var face = trig.firstChild, badge = face.firstChild, vl = face.querySelector('.spool__vl'), vs = face.querySelector('.spool__vs');
    var wheel = trig.querySelector('.spool__wheel');

    var tape = el('div', 'spool__tape'), clip = el('div', 'spool__clip'), list = el('ul', 'spool__list');
    var marker = el('span', 'spool__marker'), roll = el('span', 'spool__roll');
    list.id = id + '-list';
    list.setAttribute('role', 'listbox');
    list.setAttribute('aria-labelledby', id + '-label');
    list.tabIndex = -1;
    marker.setAttribute('aria-hidden', 'true');
    roll.setAttribute('aria-hidden', 'true');
    clip.appendChild(marker); clip.appendChild(list); tape.appendChild(clip); tape.appendChild(roll);
    if (label.textContent) root.appendChild(label); else trig.removeAttribute('aria-labelledby');
    root.appendChild(trig); root.appendChild(tape);

    var hidden = null;
    if (!native && opts.name) { hidden = el('input'); hidden.type = 'hidden'; hidden.name = opts.name; root.appendChild(hidden); }

    var rows = [];
    function build() {
      list.innerHTML = ''; rows = [];
      items.forEach(function (it, i) {
        var li = el('li', 'spool__opt');
        li.id = id + '-o' + i;
        li.setAttribute('role', 'option');
        li.setAttribute('aria-selected', 'false');
        if (it.disabled) li.setAttribute('aria-disabled', 'true');
        li.innerHTML = '<span class="spool__ru" aria-hidden="true"><i></i><b>' + (i < 9 ? '0' : '') + (i + 1) + '</b></span>' +
          '<span class="spool__ob" aria-hidden="true"></span><span class="spool__ot"><span class="spool__ol"></span>' +
          '<span class="spool__os"></span></span><span class="spool__om"></span>' + CHECK;
        li.querySelector('.spool__ob').textContent = txt(it.badge || it.label.slice(0, 2).toUpperCase());
        li.querySelector('.spool__ol').textContent = txt(it.label);
        li.querySelector('.spool__os').textContent = txt(it.sub);
        var m = li.querySelector('.spool__om');
        m.textContent = txt(it.meta);
        if (it.tone) m.setAttribute('data-tone', it.tone);
        li.addEventListener('pointermove', function () { if (isOpen && !it.disabled) setActive(i); });
        li.addEventListener('click', function () { if (isOpen) choose(i); });
        list.appendChild(li); rows.push(li);
      });
    }
    build();

    var init = opts.value != null ? opts.value : native ? native.value : null;
    sel = indexOf(init);
    paint(false);

    function indexOf(v) { for (var i = 0; i < items.length; i++) if (String(items[i].value) === String(v)) return i; return -1; }
    function rowTop(i) { return PAD + i * rowH; }

    function paint(stamp) {
      var it = items[sel];
      root.classList.toggle('is-empty', !it);
      badge.textContent = it ? txt(it.badge || it.label.slice(0, 2).toUpperCase()) : '';
      vl.textContent = it ? txt(it.label) : placeholder;
      vs.textContent = it ? txt([it.sub, it.meta].filter(Boolean).join(' · ')) : '';
      rows.forEach(function (r, i) { r.setAttribute('aria-selected', i === sel ? 'true' : 'false'); });
      if (stamp && !reduced()) { face.classList.remove('is-stamp'); void face.offsetWidth; face.classList.add('is-stamp'); }
    }

    function measure() {
      if (rows[0]) rowH = rows[0].offsetHeight || rowH;
      var vis = Math.min(rows.length, maxVisible);
      H = vis * rowH + PAD * 2;
      list.style.height = H + 'px';
      list.style.overflowY = rows.length > maxVisible ? 'auto' : 'hidden';
    }

    function render() {
      var l = Math.max(0, L), full = H || 1;
      clip.style.height = l + 'px';
      tape.classList.toggle('is-out', l > .5);
      var thick = 7 + 11 * (1 - clamp(l / full, 0, 1));
      roll.style.height = thick + 'px';
      roll.style.transform = 'translateY(' + (l - thick / 2).toFixed(2) + 'px)';
      roll.style.opacity = clamp(l / 14, 0, 1);
      roll.style.backgroundPosition = '0 0,0 ' + (-l * .9).toFixed(1) + 'px,0 0';
      wheel.style.transform = 'rotate(' + (l * 1.7 + wob).toFixed(2) + 'deg)';
      var st = list.scrollTop;
      for (var i = 0; i < rows.length; i++) {
        var p = clamp((l - (rowTop(i) - st)) / rowH, 0, 1);
        if (p >= 1) { rows[i].style.transform = ''; rows[i].style.opacity = ''; }
        else {
          var e = outCubic(p);
          rows[i].style.transform = 'rotateX(' + (-(1 - e) * 84).toFixed(2) + 'deg)';
          rows[i].style.opacity = (.15 + .85 * e).toFixed(3);
        }
      }
      var stretch = 1 + Math.min(Math.abs(mv) / 3200, .2);
      marker.style.transform = 'translateY(' + (my - st).toFixed(2) + 'px) scaleY(' + stretch.toFixed(3) + ')';
    }

    function loop() {
      raf = 0;
      var t = now(), dt = Math.min(.05, (t - last) / 1000), busy = false;
      last = t;
      if (anim) {
        var k = clamp((t - anim.t0) / anim.d, 0, 1);
        L = anim.from + (anim.to - anim.from) * anim.ease(k);
        if (k >= 1) { L = anim.to; var done = anim.done; anim = null; if (done) done(); }
        else busy = true;
      }
      if (reduced()) { my = ty; mv = 0; wob = 0; wv = 0; }
      else {
        var steps = Math.ceil(dt / .008), h = dt / steps;
        for (var s = 0; s < steps; s++) {
          mv += (560 * (ty - my) - 36 * mv) * h; my += mv * h;
          wv += (-300 * wob - 9 * wv) * h; wob += wv * h;
        }
        if (Math.abs(ty - my) > .2 || Math.abs(mv) > 2) busy = true; else { my = ty; mv = 0; }
        if (Math.abs(wob) > .3 || Math.abs(wv) > 3) busy = true; else { wob = 0; wv = 0; }
      }
      render();
      if (busy || anim) raf = requestAnimationFrame(loop);
    }
    function kick() { if (!raf) { last = now(); raf = requestAnimationFrame(loop); } }
    function tween(to, d, ease, done) {
      if (reduced()) d = 1;
      anim = { from: L, to: to, t0: now(), d: d, ease: ease, done: done };
      kick();
    }

    function setActive(i, jump) {
      if (i < 0 || i >= items.length) return;
      if (active >= 0 && rows[active]) rows[active].classList.remove('is-active');
      active = i;
      rows[i].classList.add('is-active');
      if (isOpen) trig.setAttribute('aria-activedescendant', rows[i].id);
      ty = rowTop(i);
      if (jump) { my = ty; mv = 0; }
      marker.classList.add('is-on');
      // keep the active row in view when the list scrolls
      var top = rowTop(i) - PAD, vis = list.clientHeight - PAD * 2;
      if (top < list.scrollTop) list.scrollTop = top;
      else if (top + rowH > list.scrollTop + vis) list.scrollTop = top + rowH - vis;
      kick();
    }
    function step(dir, from) {
      var i = from == null ? active : from, n = items.length;
      for (var c = 0; c < n; c++) { i = clamp(i + dir, 0, n - 1); if (!items[i].disabled) return i; if (i === 0 || i === n - 1) break; }
      return active;
    }
    function firstEnabled(rev) {
      for (var c = 0; c < items.length; c++) { var i = rev ? items.length - 1 - c : c; if (!items[i].disabled) return i; }
      return -1;
    }

    function open() {
      if (isOpen || !items.length) return;
      isOpen = true; pickT++;
      measure();
      root.classList.add('is-open');
      trig.setAttribute('aria-expanded', 'true');
      setActive(sel >= 0 ? sel : firstEnabled(), true);
      document.addEventListener('pointerdown', outside, true);
      tween(H, dur, outBack);
      if (opts.onOpen) opts.onOpen(api);
    }
    function close(after) {
      if (!isOpen) return;
      isOpen = false;
      trig.setAttribute('aria-expanded', 'false');
      trig.removeAttribute('aria-activedescendant');
      document.removeEventListener('pointerdown', outside, true);
      tween(0, dur * .58, inCubic, function () {
        root.classList.remove('is-open');
        marker.classList.remove('is-on');
        if (active >= 0 && rows[active]) rows[active].classList.remove('is-active');
        snap();
        if (after) after();
        if (opts.onClose) opts.onClose(api);
      });
    }
    function snap() {
      if (reduced()) return;
      wv = -720; kick();
      trig.classList.remove('is-snap'); void trig.offsetWidth; trig.classList.add('is-snap');
    }
    function commit(i, stamp) {
      var changed = i !== sel;
      sel = i;
      paint(stamp && changed);
      if (!changed) return;
      var it = items[i];
      if (native) { native.value = it.value; native.dispatchEvent(new Event('change', { bubbles: true })); }
      if (hidden) hidden.value = it.value;
      if (opts.onChange) opts.onChange(it.value, it, api);
      root.dispatchEvent(new CustomEvent('spool:change', { bubbles: true, detail: { value: it.value, item: it } }));
    }
    function choose(i) {
      var it = items[i];
      if (!it || it.disabled || !isOpen) return;
      setActive(i);
      rows.forEach(function (r, j) { r.setAttribute('aria-selected', j === i ? 'true' : 'false'); });
      rows[i].classList.remove('is-picked'); void rows[i].offsetWidth; rows[i].classList.add('is-picked');
      var token = ++pickT;
      setTimeout(function () {
        if (token !== pickT || !isOpen) return;
        close(function () { commit(i, true); });
      }, reduced() ? 0 : 190);
    }
    function outside(e) { if (!root.contains(e.target)) { close(); } }

    trig.addEventListener('click', function () { if (isOpen) close(); else open(); });
    list.addEventListener('mousedown', function (e) { e.preventDefault(); });
    list.addEventListener('scroll', function () { kick(); }, { passive: true });
    trig.addEventListener('blur', function () { setTimeout(function () { if (isOpen && !root.contains(document.activeElement)) close(); }, 0); });
    trig.addEventListener('keydown', function (e) {
      var k = e.key;
      if (!isOpen) {
        if (k === 'ArrowDown' || k === 'ArrowUp' || k === 'Enter' || k === ' ') { e.preventDefault(); open(); if (k === 'ArrowUp') setActive(firstEnabled(true)); return; }
        if (k === 'Home' || k === 'End') { e.preventDefault(); open(); setActive(firstEnabled(k === 'End')); return; }
      } else {
        if (k === 'ArrowDown') { e.preventDefault(); setActive(step(1)); return; }
        if (k === 'ArrowUp') { e.preventDefault(); setActive(step(-1)); return; }
        if (k === 'PageDown') { e.preventDefault(); setActive(step(1, Math.min(items.length - 1, active + 4))); return; }
        if (k === 'PageUp') { e.preventDefault(); setActive(step(-1, Math.max(0, active - 4))); return; }
        if (k === 'Home' || k === 'End') { e.preventDefault(); setActive(firstEnabled(k === 'End')); return; }
        if (k === 'Enter' || k === ' ') { e.preventDefault(); if (k === ' ' && typed && now() - typedT < 600) { typeahead(' '); return; } choose(active); return; }
        if (k === 'Escape') { e.preventDefault(); close(); return; }
        if (k === 'Tab') { close(); return; }
      }
      if (k.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) { typeahead(k); }
    });
    function typeahead(ch) {
      var t = now();
      typed = (t - typedT < 600 ? typed : '') + ch.toLowerCase(); typedT = t;
      var start = typed.length === 1 ? active + 1 : active;
      for (var c = 0; c < items.length; c++) {
        var i = (Math.max(0, start) + c) % items.length;
        if (!items[i].disabled && String(items[i].label).toLowerCase().indexOf(typed) === 0) {
          if (!isOpen) open();
          setActive(i);
          return;
        }
      }
    }

    var api = {
      el: root,
      open: open,
      close: function () { close(); },
      toggle: function () { if (isOpen) close(); else open(); },
      isOpen: function () { return isOpen; },
      value: function () { return sel >= 0 ? items[sel].value : null; },
      item: function () { return sel >= 0 ? items[sel] : null; },
      highlight: function (v) { var i = typeof v === 'number' ? v : indexOf(v); if (isOpen) setActive(i); },
      select: function (v) {
        var i = typeof v === 'number' ? v : indexOf(v);
        if (i < 0 || !items[i] || items[i].disabled) return;
        if (isOpen) choose(i); else { commit(i, true); snap(); }
      },
      setOptions: function (list2, value) {
        items = list2.slice(); build(); sel = indexOf(value != null ? value : api.value()); paint(false);
        if (isOpen) { measure(); L = H; render(); }
      },
      destroy: function () {
        document.removeEventListener('pointerdown', outside, true);
        if (raf) cancelAnimationFrame(raf);
        [label, trig, tape, hidden].forEach(function (n) { if (n && n.parentNode === root) root.removeChild(n); });
        if (native) native.classList.remove('spool__native'), native.removeAttribute('aria-hidden'), native.removeAttribute('tabindex');
        root.classList.remove('spool', 'is-open', 'is-empty');
        delete root._spool;
      }
    };
    root._spool = api;
    render();
    return api;
  }

  window.Spool = { mount: mount };
  function auto() {
    [].forEach.call(document.querySelectorAll('[data-spool]:not([data-spool-manual])'), function (n) { mount(n); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', auto); else auto();
})();
