/* MA-477: what every option shares: the money's words, covered amounts, and ONE way to read a chart by finger, mouse or
   key. Each option's own script does the rest. The canvas runtime renames a camel-case word before "=", so names here
   are lower case or snake case. */
(function () {
  if (window.HM) return;
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var calm = (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) || /[?&]static=1\b/.test(location.search);
  var SIGN = { GBP: '£', INR: '₹', USD: '$', EUR: '€' };
  /* the words and sums for one household's document D; an amount with no currency named is in the page's own */
  function bind(D) {
  var base = D.ccy || 'GBP';
  function full(v, c) { c = c || base; return SIGN[c] + Math.round(Math.abs(v) * D.rates[c]).toLocaleString(c === 'INR' ? 'en-IN' : 'en-GB'); }
  function brief(v, c) {
    c = c || base; var x = Math.abs(v) * D.rates[c], t = function (y) { return String(+y.toFixed(y < 100 ? 1 : 0)); };
    if (c === 'INR') return SIGN[c] + (x >= 1e7 ? (x / 1e7).toFixed(2) + ' Cr' : x >= 1e5 ? t(x / 1e5) + ' L' : t(x / 1e3) + 'k');
    return SIGN[c] + (x >= 1e6 ? (x / 1e6).toFixed(2) + 'm' : x >= 1e3 ? t(x / 1e3) + 'k' : Math.round(x));
  }
  /* every amount goes through m() or mb(), so Hide amounts covers it */
  function m(v, c) { return '<span class="m m-' + (c || base) + '">' + full(v, c) + '</span>'; }
  function mb(v, c) { return '<span class="m m-' + (c || base) + '">' + brief(v, c) + '</span>'; }
  /* the month i months from now, as "Aug 2038" */
  function month(i) { var y = +D.today.slice(0, 4), k = +D.today.slice(5, 7) - 1 + i; return MON[((k % 12) + 12) % 12] + ' ' + (y + Math.floor(k / 12)); }
  function day(s) { return +s.slice(8, 10) + ' ' + MON[+s.slice(5, 7) - 1] + ' ' + s.slice(0, 4); }
  /* what is owed i months from now: the loans that end, and apart from them what stays as it is */
  function owed(i) { var ends = 0, open = 0; D.debts.forEach(function (d) { if (d.stays || !d.end) open += d.v; else ends += d.left[i]; }); return { ends: ends, open: open, all: ends + open }; }
  return { d: D, full: full, brief: brief, m: m, mb: mb, month: month, day: day, owed: owed };
  }
  /* a smooth-enough path through points [[x, y], ...] */
  function path(ps) { return ps.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(''); }
  /* read a chart: `el` is the plot. A finger moving sideways reads; a finger moving up or down scrolls the page (touch-action:
     pan-y), and nothing answers until the finger has gone 8 px sideways or rested 140 ms, so a chart never flickers as the page
     scrolls past. A mouse reads on hover. Arrow keys step, Home and End jump, Escape lets go. `say(i)` gives the spoken words.
     `on(i, why)`: why is "read", "tap" (a quick touch, before its "end"), "end" (let go; i is -1) or "cancel" (the page took the
     touch to scroll: go back to what was there before; i is -1). A mouse click is a "tap", and so is a mouse
     dragged and let go. */
  function scrub(el, count, on, say, step) {
    var at = -1, held = false, live = false, x0 = 0, y0 = 0, rest = 0;
    el.style.touchAction = 'pan-y'; el.tabIndex = 0; el.setAttribute('role', 'slider');
    el.setAttribute('aria-valuemin', 0); el.setAttribute('aria-valuemax', count - 1);
    function set(i, why) { i = i < 0 ? -1 : Math.min(count - 1, i); if (i === at && why === 'read') return; at = i; var v = i < 0 ? 0 : i; el.setAttribute('aria-valuenow', v); el.setAttribute('aria-valuetext', say(v)); on(i, why || 'read'); }
    function from(e) { var r = el.getBoundingClientRect(); return Math.max(0, Math.min(count - 1, Math.round((e.clientX - r.left) / r.width * (count - 1)))); }
    function done(why) { clearTimeout(rest); var was = live; held = live = false; if (was || at >= 0) set(-1, why); }
    el.addEventListener('pointerdown', function (e) {
      held = true; x0 = e.clientX; y0 = e.clientY;
      if (e.pointerType === 'mouse') { live = true; try { el.setPointerCapture(e.pointerId); } catch (_) { live = true; } set(from(e), 'read'); return; }
      rest = setTimeout(function () { if (held && !live) { live = true; set(from(e), 'read'); } }, 140);
    });
    el.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'mouse') { set(from(e), 'read'); return; }
      if (!held) return;
      if (!live && Math.abs(e.clientX - x0) >= 8 && Math.abs(e.clientX - x0) > Math.abs(e.clientY - y0)) { live = true; clearTimeout(rest); try { el.setPointerCapture(e.pointerId); } catch (_) { live = true; } }
      if (live) set(from(e), 'read');
    });
    el.addEventListener('pointerup', function (e) {
      var still = Math.abs(e.clientX - x0) < 8 && Math.abs(e.clientY - y0) < 8;
      if (held && (still || e.pointerType === 'mouse')) set(from(e), 'tap');
      if (e.pointerType === 'mouse') held = live = false; else done('end');
    });
    el.addEventListener('pointercancel', function () { done('cancel'); });
    el.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') { held = live = false; set(-1, 'end'); } });
    el.addEventListener('blur', function () { if (at >= 0) set(-1, 'end'); });
    el.addEventListener('keydown', function (e) {
      var n = step || 12, to = { ArrowRight: at + 1, ArrowUp: at + 1, ArrowLeft: at - 1, ArrowDown: at - 1, PageUp: at + n, PageDown: at - n, Home: 0, End: count - 1 }[e.key];
      if (e.key === 'Escape') { set(-1, 'end'); return; }
      if (to === undefined) return; e.preventDefault(); set(Math.max(0, to), 'read');
    });
    el.setAttribute('aria-valuenow', 0); el.setAttribute('aria-valuetext', say(0));
    return { set: function (i) { set(i, 'read'); }, get: function () { return at; } };
  }
  /* roll a figure to a new one; under Reduce Motion it simply changes */
  function roll(el, a, b, draw, ms) {
    if (el.hm_stop) el.hm_stop();
    if (calm || a === b) { el.innerHTML = draw(b); return; }
    var t0 = performance.now(), f = 0, live = true; el.hm_stop = function () { live = false; cancelAnimationFrame(f); };
    (function go(t) { if (!live) return; var k = Math.min(1, Math.max(0, (t - t0) / (ms || 320))), e = 1 - Math.pow(1 - k, 3); el.innerHTML = draw(a + (b - a) * e); if (k < 1) f = requestAnimationFrame(go); })(t0);
  }
  window.HM = Object.assign(bind(window.HM_DATA), { bind: bind, calm: calm, path: path, scrub: scrub, roll: roll,
    /* run once per frame when the canvas is ready: fn(root, frame) for each element matching sel */
    ready: function (sel, fn) { function go() { document.querySelectorAll(sel).forEach(function (el) { if (el.hm_on) return; el.hm_on = 1; fn(el, el.closest('.bf, .dev') || el); }); } go(); document.addEventListener('DOMContentLoaded', go); window.addEventListener('load', go); [120, 500, 1500, 3000].forEach(function (t) { setTimeout(go, t); }); } });
  /* the frames are drawn after the page loads, so a link to one waits for it, then goes there; the reader's own scroll stops it */
  if (typeof document !== 'undefined' && !window.HM_JUMP) (function () {
    window.HM_JUMP = 1; var n = 0, still = 0, mine = false, on = false;
    ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach(function (t) { document.addEventListener(t, function () { mine = true; }, { passive: true }); });
    function go() {
      var id = decodeURIComponent(location.hash.slice(1)), e = id && document.getElementById(id);
      if (!id || mine || n++ > 50 || still > 3) { on = false; return; }
      if (e && e.getClientRects().length) { var y = e.getBoundingClientRect().top; if (Math.abs(y) > 4) { scrollTo(0, scrollY + y); still = 0; } else still++; }
      setTimeout(go, 100);
    }
    function start() { n = still = 0; mine = false; if (!on) { on = true; go(); } }
    window.addEventListener('hashchange', start); start();
  })();
})();
