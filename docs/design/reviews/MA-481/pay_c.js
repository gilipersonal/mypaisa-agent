/* MA-481 option 1c, "Ticket stack". One list of tickets; `order` says which is on top. Every move is transform and opacity,
   starts from wherever the ticket is now, and lands on a place the style already holds, so a move cut short is never wrong. */
(function () {
  var KIT = window.HM, STEP = 44, NARROW = 0.012;
  function ico(d) { return '<svg class="lc lc-s" view' + 'Box="0 0 24 24" aria-hidden="true"><path d="' + d + '"></path></svg>'; }
  var CHEV = ico('m9 18 6-6-6-6'), PREV = ico('m15 18-6-6 6-6');
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function month(i) { var k = 11 + i; return MON[k % 12] + ' ' + (2026 + Math.floor(k / 12)); }
  function gbp(v) { return '<span class="m m-GBP">£' + Math.round(v).toLocaleString('en-GB') + '</span>'; }
  /* days to about three weeks, then weeks to three months, then months, as a person would say it */
  function until(p, at) {
    if (at > 0) { var k = p.month - at; return k === 1 ? '1 month later' : k + ' months later'; }
    if (p.days < 21) return p.days === 0 ? 'Today' : p.days === 1 ? 'Tomorrow' : 'In ' + p.days + ' days';
    if (p.days <= 91) return 'In ' + Math.floor(p.days / 7) + ' weeks';
    return 'In ' + p.month + ' months';
  }
  /* the place it comes from is what a member knows it by; the kind of deposit goes under it */
  function halves(name) { var i = name.indexOf(' · '); return i < 0 ? ['', name] : [name.slice(0, i), name.slice(i + 3)]; }
  /* the last few digits of an account are what tell two deposits at one bank apart, so a cut name keeps them */
  function cut_name(name) { var i = name.lastIndexOf(' ('); return i < 0 ? '<span>' + name + '</span>' : '<span>' + name.slice(0, i) + '</span><em>' + name.slice(i + 1) + '</em>'; }
  /* a guilloche: waves round a circle, each a step on from the last, so they cross like lace */
  function rose(t) {
    var petals = 6 + Math.round(t * 8), rings = 4 + Math.round(t * 5), size = 48 + t * 48, d = '', j, a, r, s = 220;
    for (j = 0; j < rings; j++) for (a = 0; a <= s; a++) { var w = a / s * Math.PI * 2; r = size * (0.64 + 0.18 * Math.sin(petals * w + j / rings * Math.PI * 2) + 0.17 * Math.sin(petals * 2 * w - j / rings * Math.PI * 2)); d += (a ? 'L' : 'M') + (100 + r * Math.cos(w)).toFixed(1) + ' ' + (100 + r * Math.sin(w)).toFixed(1); }
    return '<svg class="pc-rose" view' + 'Box="0 0 200 200" aria-hidden="true"><path d="' + d + '"></path></svg>';
  }

  function stack(sec, D, opt) {
    var P = D.items, n = P.length, calm = KIT.calm, most = Math.max.apply(null, P.map(function (p) { return p.gets; })), noun = P.some(function (p) { return p.note; }) ? 'payout' : 'deposit';
    var at = 0, base = P.map(function (_, i) { return i; }), order = base.slice(), paid = {}, sum = 0, timers = [], waiting = !calm;
    sec.className = 'mp-card ha-c pc' + (n === 1 ? ' pc-one' : ''); sec.setAttribute('data-mo', 'still');
    sec.innerHTML = '<div class="ha-h"><h2 class="mp-hl ttl" data-pt></h2><button type="button" class="ha-link" data-open="Deposits"><span>Deposits</span>' + CHEV + '</button></div><div class="ha-sub"><span data-ps></span></div>'
      + '<div class="pc-box"><ul class="pc-stage" style="--n:' + n + '" aria-label="Payouts, soonest first">' + P.map(function (p, i) {
        var t = Math.sqrt(p.gets / most), h = halves(p.name), d = p.day.split(' '), my = d[1] + ' ' + d[2], who = [p.whose, h[0], p.note].filter(Boolean).join(' · ');
        var words = '<span class="pc-w big"><b>' + d[0] + '</b><span>' + my + CHEV + '</span></span><span class="pc-w sm" data-sm></span>';
        return '<li class="pc-t' + (h[1].length > 34 ? ' pc-lng' : '') + '" data-n="' + i + '" style="--t:' + t.toFixed(3) + '"><button type="button" class="pc-day" data-to="' + p.month + '" aria-label="' + p.day + ': see the page in ' + month(p.month) + '"><span class="pc-gone">' + words + '</span><span class="pc-piece pc-sp"><i></i><i class="pc-pale"></i><i class="pc-shade"></i>' + words + '</span></button>'
          + '<div class="pc-body"><span class="pc-piece pc-bp"><i class="pc-paper">' + rose(t) + rose(0.7) + '</i><i class="pc-shade"></i></span>'
          + '<button type="button" class="pc-open" data-open="' + p.name + '" title="' + p.name + '"><span class="pc-when"><span data-when></span>' + CHEV + '</span><span class="pc-amt">' + gbp(p.gets) + '</span><span class="pc-of"><b>' + h[1] + '</b><small>' + who + '</small></span></button>'
          + '<button type="button" class="pc-lift" title="' + p.name + '"><span><i class="pc-stamp sm" style="font-style:normal">Paid</i><span><span class="ha-live">Bring forward: </span><b>' + cut_name(h[1]) + '</b><small>' + p.whose + '</small></span></span>' + gbp(p.gets) + '</button>'
          + '<button type="button" class="pc-go" data-open="' + p.name + '" aria-label="Open ' + p.name + '">' + CHEV + '</button><span class="pc-stamp tp" aria-hidden="true">Paid</span></div></li>';
      }).join('') + '</ul>' + (n > 1 ? '<div class="pc-foot"><span data-pos></span><span><button type="button" data-turn="-1" aria-label="The one before">' + PREV + '</button><button type="button" data-turn="1" aria-label="The next one">' + CHEV + '</button></span></div>' : '') + '</div><div class="ha-live" role="status"></div>';
    var stage = sec.querySelector('.pc-stage'), T = Array.prototype.slice.call(stage.children), css = getComputedStyle(sec), soft = (css.getPropertyValue('--mo-spring-soft') || '').trim() || 'cubic-bezier(.22,1,.36,1)', bounce = (css.getPropertyValue('--mo-bouncy') || '').trim() || 'ease-out';
    function q(s) { return sec.querySelector(s); }
    function rest(d, dx, turn, lift) { return 'translate3d(' + (dx || 0) + 'px,' + (d * STEP + (lift || 0)) + 'px,0) rotate(' + (turn || 0) + 'deg) scale(' + (1 - d * NARROW) + ')'; }
    function later(fn, ms) { if (calm || !ms) fn(); else timers.push(setTimeout(fn, ms)); }
    function here(el) { var m = getComputedStyle(el).transform; return m === 'none' ? 'translate3d(0,0,0)' : m; }
    function move(el, frames, opts) { opts.fill = 'backwards'; return el.animate(frames, opts); }
    function stop(el) { el.getAnimations().forEach(function (a) { if (!(a instanceof CSSTransition)) a.cancel(); }); }

    /* what each ticket says and may be touched for, once it has its place */
    function face(i, d) {
      var el = T[i], p = P[i], above = d > 0 ? P[order[d - 1]] : null, same = above && above.day === p.day && !paid[i] === !paid[order[d - 1]];
      el.classList.toggle('front', d === 0); el.style.setProperty('--d', d); el.style.zIndex = 20 - d;
      Array.prototype.forEach.call(el.querySelectorAll('[data-sm]'), function (e) { e.textContent = same ? 'Same day' : p.day; });
      el.querySelector('[data-when]').textContent = paid[i] ? 'Paid out' : until(p, at);
      el.querySelector('.pc-day').style.setProperty('--pc-full', el.offsetHeight + 'px');
    }
    function faces() { order.forEach(function (i, d) { face(i, d); }); var pos = q('[data-pos]'); if (pos) pos.textContent = (order[0] + 1) + ' of ' + n + ', soonest first'; }

    /* go to a new order. `movers` leave the pile on one side (dir 1 right, -1 left) and come back at their new depth; the rest slide */
    function arrange(next, movers, dir, quick) {
      var from = T.map(here), z = T.map(function (el) { return +el.style.zIndex || 0; }), wide = stage.clientWidth;
      timers.forEach(clearTimeout); timers = [];
      var top_was = T.map(function (el) { return el.classList.contains('front'); });
      T.forEach(function (el) { stop(el); el.classList.remove('pc-fly'); }); order = next; faces();
      order.forEach(function (i, d) {
        var el = T[i], to = rest(d); el.style.transform = to;
        if (calm) return;
        var k = movers ? movers.indexOf(i) : -1;
        if (k < 0) { if (from[i] !== here(el)) move(el, [{ transform: from[i] }, { transform: to }], { duration: 560, easing: soft, delay: movers ? 60 + d * 28 : 0 }); return; }
        var back = z[i] > 20 - d, wait = k * 45, one = quick ? 170 : 230, side = 'translate3d(' + dir * wide * 0.72 + 'px,' + (back ? 14 : d * STEP + 10) + 'px,0) rotate(' + dir * 7 + 'deg)';
        el.style.zIndex = back ? 30 - k : 1;
        /* on its way out it keeps the face it had; the strip's face is put on at the back, where nobody sees the change */
        if (back) { el.classList.add('pc-fly'); if (top_was[i]) { el.classList.add('front'); el.style.setProperty('--d', 0); } }
        move(el, [{ transform: from[i] }, { transform: side }], { duration: one, easing: 'cubic-bezier(.3,0,.5,1)', delay: wait });
        timers.push(setTimeout(function () { el.classList.remove('pc-fly'); face(i, d); move(el, [{ transform: side }, { transform: to }], { duration: 520, easing: soft }); }, wait + one - 10));
      });
    }
    function turned(k) { k = ((k % n) + n) % n; return order.slice(k).concat(order.slice(0, k)); }
    function tell() { var p = P[order[0]]; q('[role="status"]').textContent = 'On top: ' + halves(p.name)[1] + ', ' + p.day; }
    function next(k, dir, quick) { if (n < 2) return; arrange(turned(k), order.slice(0, k), dir || -1, quick); tell(); }
    function before() { if (n < 2) return; arrange(turned(-1), order.slice(-1), 1); tell(); }
    function top_button() { var b = T[order[0]].querySelector('.pc-open'); b.style.transition = 'none'; b.offsetWidth; b.focus({ preventScroll: true }); b.style.transition = ''; }

    /* the head says what it says today */
    function head(roll, ms) {
      var got = P.filter(function (_, i) { return paid[i]; }), first = P.filter(function (_, i) { return !paid[i]; })[0], s = q('[data-ps]'), was = sum; sum = got.length ? got[got.length - 1].so_far : 0;
      q('[data-pt]').textContent = at ? 'Paying out by ' + month(at) : 'Paying out next';
      if (!at) { s.innerHTML = '<i data-fig style="font-style:normal"></i> from the next ' + (n === 1 ? noun : n + ' ' + noun + 's'); figure(roll ? 0 : D.total, D.total, ms || 750); }
      else if (!got.length) s.textContent = 'Nothing yet. The first is ' + first.day;
      else { s.innerHTML = (first ? got.length + ' paid, ' : (n === 1 ? 'Paid' : D.more ? 'These ' + n + ' paid' : 'All ' + n + ' paid') + ', ') + '<i data-fig style="font-style:normal"></i>. ' + (first ? 'Next is ' + first.day : D.more ? D.more + ' more in Assets' : 'No others listed yet'); figure(was, sum, ms || 600); }
    }
    function figure(a, b, ms) { KIT.roll(q('[data-fig]'), a, b, gbp, ms); }

    /* the month moved. A ticket it has reached: the stub tears, the stamp lands, and it slides away to the bottom of the pile,
       where it can still be opened. Moved back, it comes out again whole */
    function go(i, still) {
      var was = paid; if (i === at && !still) return; at = i; paid = {};
      P.forEach(function (p, k) { if (at > 0 && p.month <= at) paid[k] = true; });
      var tore = order.filter(function (k) { return paid[k] && !was[k]; }), whole = order.filter(function (k) { return !paid[k] && was[k]; });
      var want = base.filter(function (k) { return !paid[k]; }).concat(base.filter(function (k) { return paid[k]; }));
      T.forEach(function (el, k) { el.classList.toggle('paid', !!paid[k]); el.querySelector('.pc-gone').setAttribute('aria-hidden', !paid[k]); el.querySelector('.pc-day').setAttribute('aria-label', (paid[k] ? 'Paid out, ' : '') + P[k].day + ': see the page in ' + month(P[k].month)); });
      head(false);
      if (still || calm || waiting) { arrange(want); return; }
      if (!tore.length && !whole.length) { if (String(want) === String(order)) faces(); else arrange(want, null, 1); return; }
      var order_was = order.slice();
      timers.forEach(clearTimeout); timers = []; faces();
      tore.forEach(function (k, j) {
        var el = T[k], wait = j * 70, sp = el.querySelector('.pc-sp'), front = order_was[0] === k; stop(sp);
        move(sp, [{ visibility: 'visible', opacity: 1, transform: 'none' }, { visibility: 'visible', opacity: 1, transform: 'translate3d(-3px,2px,0) rotate(-6deg)', offset: 0.3 }, { visibility: 'visible', opacity: 0, transform: 'translate3d(-26px,' + (front ? 54 : 26) + 'px,0) rotate(-21deg)' }], { duration: 430, delay: wait, easing: 'cubic-bezier(.4,0,.7,1)' });
        move(el.querySelector('.pc-gone'), [{ opacity: 0 }, { opacity: 0, offset: 0.4 }, { opacity: 1 }], { duration: 430, delay: wait });
        var st = el.querySelector(front ? '.pc-stamp.tp' : '.pc-stamp.sm'), sit = front ? 'translateY(-50%) rotate(-11deg)' : 'rotate(-7deg)', big = front ? 'translateY(-50%) rotate(-2deg) scale(2.2)' : 'rotate(0deg) scale(1.9)';
        move(st, [{ opacity: 0, transform: big }, { opacity: 1, transform: sit }], { duration: 300, delay: wait + 210, easing: bounce });
        if (!front) move(el.querySelector('.pc-lift > span > span'), [{ transform: 'translate3d(-56px,0,0)' }, { transform: 'none' }], { duration: 280, delay: wait + 130, easing: soft });
      });
      whole.forEach(function (k, j) {
        var sp = T[k].querySelector('.pc-sp'); stop(sp);
        move(sp, [{ visibility: 'visible', opacity: 0, transform: 'translate3d(-22px,30px,0) rotate(-16deg)' }, { visibility: 'visible', opacity: 1, transform: 'none' }], { duration: 300, delay: j * 45, easing: soft });
      });
      if (whole.length) { arrange(want, String(want) === String(order) ? null : whole, 1); return; }
      if (String(want) !== String(order)) timers.push(setTimeout(function () { arrange(want, tore, 1); }, 800 + (tore.length - 1) * 70));
    }

    /* the arrival: dealt from the right, the last to pay first and the soonest on top, while the total counts up */
    function arrive() {
      waiting = false; sec.classList.remove('pc-off'); if (calm) return; head(true);
      order.forEach(function (i, d) {
        var el = T[i], to = rest(d); stop(el);
        move(el, [{ opacity: 0, transform: rest(d, stage.clientWidth * 0.5, 9, -20) }, { opacity: 1, offset: 0.16 }, { opacity: 1, transform: to }], { duration: 720, delay: (n - 1 - d) * 90, easing: soft });
      });
    }

    /* a finger or a mouse takes hold of the top one. Up and down stays the page's (touch-action: pan-y) */
    var held = null, eaten = false;
    function pull(dx) {
      var p = Math.min(1, Math.abs(dx) / (stage.clientWidth * 0.45));
      order.forEach(function (i, d) { stop(T[i]); T[i].style.transform = d ? rest(d - p) : rest(0, dx, dx / stage.clientWidth * 9); });
    }
    stage.addEventListener('pointerdown', function (e) { eaten = false; if (n < 2 || (e.button && e.pointerType === 'mouse')) return; held = { x: e.clientX, y: e.clientY, t: e.timeStamp, dx: 0, live: false, v: 0, on: T[order[0]].contains(e.target) }; });
    stage.addEventListener('pointermove', function (e) {
      if (!held || !held.on) return; var dx = e.clientX - held.x, dy = e.clientY - held.y;
      if (!held.live) { if (Math.abs(dx) < 8 || Math.abs(dx) <= Math.abs(dy)) return; held.live = true; eaten = true; timers.forEach(clearTimeout); timers = []; sec.classList.add('pc-grab'); try { stage.setPointerCapture(e.pointerId); } catch (_) { eaten = true; } }
      held.v = (dx - held.dx) / Math.max(1, e.timeStamp - held.t); held.t = e.timeStamp; held.dx = dx; if (!calm) pull(dx);
    });
    function let_go(gone) {
      var h = held; held = null; sec.classList.remove('pc-grab'); if (!h || !h.live) return;
      if (!gone && (Math.abs(h.dx) > stage.clientWidth * 0.26 || (Math.abs(h.v) > 0.45 && h.dx * h.v > 0))) next(1, h.dx < 0 ? -1 : 1, true); else arrange(order.slice());
    }
    stage.addEventListener('pointerup', function () { let_go(false); }); stage.addEventListener('pointercancel', function () { let_go(true); });
    stage.addEventListener('dragstart', function (e) { e.preventDefault(); });
    sec.addEventListener('click', function (e) {
      if (eaten) { eaten = false; e.preventDefault(); e.stopPropagation(); return; }
      var b = e.target.closest('button'); if (!b) return;
      if (b.classList.contains('pc-lift')) { var k = order.indexOf(T.indexOf(b.closest('.pc-t'))), keys = e.detail === 0; if (k > 0) next(k, -1, true); if (keys) top_button(); }
      else if (b.hasAttribute('data-turn')) { if (b.matches('[data-turn="1"]')) next(1, -1); else before(); }
      else if (b.hasAttribute('data-to') && opt.go) opt.go(P[T.indexOf(b.closest('.pc-t'))].month);
      else if (b.hasAttribute('data-open') && opt.open) opt.open(b.getAttribute('data-open'));
    }, true);
    stage.addEventListener('keydown', function (e) {
      if (n < 2) return; var to = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1, Home: 0 }[e.key]; if (to === undefined) return; e.preventDefault();
      if (to === 1) next(1, -1); else if (to === -1) before(); else { var k = order.indexOf(0); if (k > 0) next(k, -1, true); } top_button();
    });
    arrange(order.slice()); head(false);
    if (waiting) sec.classList.add('pc-off');
    return { go: go, arrive: arrive, top: function (k) { arrange(turned(k)); }, at: function () { return at; } };
  }

  KIT.ready('.pc-host', function (host, frame) {
    if (host.closest('x-dc')) return;
    var key = Object.keys(window.PC_SETS).filter(function (k) { return host.matches('[data-pay="' + k + '"]'); })[0], D = window.PC_SETS[key], page = host.querySelector('.ha[data-set]'), old = page && page.querySelector('.ha-pay');
    if (page && !old) { host.hm_on = 0; return; } /* the page is not drawn yet: the next try finds it */
    var sec = document.createElement('section'), start = parseInt(host.getAttribute('data-at'), 10) || 0, up = parseInt(host.getAttribute('data-top'), 10) || 0, S, plot = page && page.querySelector('[data-plot]'), slide, out, toast, gone = 0;
    /* the board's own controls: they stand for Home's line and for opening the page again */
    var ctl = host.closest('.dv-col') && host.closest('.dv-col').querySelector('.pc-ctl');
    function shown(i) { if (slide) { slide.value = Math.min(i, +slide.max); out.textContent = i ? month(i) : 'Today'; } }
    function pick(i) {
      if (!page) { S.go(i); shown(i); return; }
      var b = document.createElement('button'); b.hidden = true; b.setAttribute('data-to', i); page.appendChild(b); b.click(); b.remove();
    }
    if (page) { old.hidden = true; old.parentNode.insertBefore(sec, old); } else { host.innerHTML = '<div class="ha"></div>'; host.firstChild.appendChild(sec); toast = document.createElement('div'); toast.className = 'pc-toast'; }
    S = stack(sec, D, page ? {} : { go: pick, open: function (w) { toast.textContent = 'Opens ' + w; toast.classList.add('on'); clearTimeout(gone); gone = setTimeout(function () { toast.classList.remove('on'); }, 1600); } });
    if (toast) sec.appendChild(toast);
    if (ctl && !ctl.firstChild) {
      ctl.innerHTML = '<button type="button">Play again</button><input type="range" min="0" max="18" step="1" aria-label="The month on Home’s line"><output></output>';
      slide = ctl.querySelector('input'); out = ctl.querySelector('output');
      slide.addEventListener('input', function () { pick(+slide.value); });
      ctl.querySelector('button').addEventListener('click', function () { S.arrive(); });
    }
    if (plot) new MutationObserver(function () { var i = +plot.getAttribute('aria-valuenow'); if (i !== S.at()) { S.go(i); shown(i); } }).observe(plot, { attributes: true, attributeFilter: ['aria-valuenow'] });
    if (start) S.go(start, true); if (up) S.top(up); shown(start);
    var pane = host.closest('.scroll'), down = parseInt(host.getAttribute('data-down'), 10); if (pane && down) pane.scrollTop = down;
    if (KIT.calm) return;
    if (!window.IntersectionObserver) { S.arrive(); return; }
    var seen = new IntersectionObserver(function (es) { if (es[es.length - 1].isIntersecting) { seen.disconnect(); S.arrive(); } }, { threshold: 0.35 }); seen.observe(sec);
    /* inside an iframe motion.js can miss a frame that is already on the screen and leave it hidden: show it, and deal again */
    function show_frame() {
      var r = frame.getBoundingClientRect();
      if (frame.getAttribute('data-mo-frame') !== 'wait' || r.bottom <= 0 || r.top >= innerHeight) return;
      frame.setAttribute('data-mo-seen', 'in'); frame.setAttribute('data-mo-frame', 'go'); seen.disconnect(); S.arrive();
    }
    [700, 1600, 3200, 5000].forEach(function (ms) { setTimeout(show_frame, ms); }); window.addEventListener('scroll', show_frame, { passive: true });
  });
})();
