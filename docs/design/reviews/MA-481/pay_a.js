/* MA-481 option 1a, "Calendar leaves". One card, wherever a .pa-mount or Home's own card stands. The month comes from Home's line
   (MA-477's script, untouched) or from the board's small slider. The canvas renames a camel-case word before "=", so names here
   are lower case or snake case. */
(function () {
  if (window.PA_ON) return; window.PA_ON = 1;
  var H = window.HM, calm = H.calm, MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var SOFT = 'cubic-bezier(0.22, 1, 0.36, 1)', BOUNCE = 'cubic-bezier(0.3, 1.5, 0.5, 1)', SPRING = 'linear(0, 0.0737 5%, 0.2343 10%, 0.418 15%, 0.5891 20%, 0.7311 25%, 0.8394 30%, 0.9161 35%, 0.9664 40%, 0.9966 45%, 1.0125 50%, 1.0189 55%, 1.0197 60%, 1.0175 65%, 1.0141 70%, 1.0104 75%, 1.0072 80%, 1.0046 85%, 1.0026 90%, 1)';
  var STEP = 45, NOW = new Date(Date.UTC(2026, 11, 24));
  function ico(d) { return '<svg class="lc lc-s" view' + 'Box="0 0 24 24" aria-hidden="true"><path d="' + d + '"></path></svg>'; }
  var CHEV = ico('m9 18 6-6-6-6'), TICK = ico('M20 6 9 17l-5-5');
  function wait(n) { return n < 1 ? 'today' : n === 1 ? 'tomorrow' : n < 14 ? 'in ' + n + ' days' : n < 90 ? 'in ' + Math.round(n / 7) + ' weeks' : n < 350 ? 'in ' + Math.round(n / 30.44) + ' months' : n < 396 ? 'in a year' : n < 700 ? 'in ' + Math.round(n / 30.44) + ' months' : 'in ' + Math.round(n / 365.25) + ' years'; }
  function sheet(m, d, y, cls) { return '<span class="pa-sheet ' + cls + '"><em>' + m + '</em><b>' + d + '</b><small>' + y + '</small><u></u></span>'; }
  function move(el, frames, ms, more) { return el.animate(frames, Object.assign({ duration: ms, easing: SOFT, fill: 'backwards' }, more || {})); }

  function build(card, set, on_pick) {
    var items = set.items, n = items.length, max = Math.max.apply(null, items.map(function (p) { return p.gets; })), days = [];
    items.forEach(function (p, i) {
      var last = days[days.length - 1], cut = p.name.indexOf(' · '), row = { p: p, i: i, place: (cut < 0 ? p.name : p.name.slice(cut + 3)).replace(/ \((…\d+)\)$/, ' <small>$1</small>'), sub: [cut < 0 ? '' : p.name.slice(0, cut), p.note, p.whose && '<span class="pa-who">' + p.whose + '</span>'].filter(Boolean).join(' · ') };
      if (last && last.day === p.day) last.rows.push(row); else days.push({ day: p.day, month: p.month, days: p.days, rows: [row] });
    });
    var noun = items.some(function (p) { return p.note; }) ? 'payout' : 'deposit';
    function row_of(d, r, whole) {
      return '<a class="pa-row' + (r.p.gets < max * 0.05 ? ' pa-small' : '') + '" href="#record" data-name="' + r.p.name + '" title="' + r.p.name + '" style="--fs:' + (15 + 8 * r.p.gets / max).toFixed(1) + 'px"><span class="pa-n">' + r.place + '</span><span class="pa-v" data-v="' + r.i + '">' + H.m(r.p.gets) + '</span>'
        + (whole ? '<span class="pa-s">' + r.sub + '</span>' + (d ? '<span class="pa-w"></span>' : '') : '') + '</a>';
    }
    card.innerHTML = '<div class="ha-h"><h2 class="mp-hl ttl"></h2><button type="button" class="ha-link" data-open="Deposits"><span>Deposits</span>' + CHEV + '</button></div>'
      + '<div class="pa-sum"><span class="pa-fig"></span><p class="pa-say"></p></div><div class="pa-strip" aria-hidden="true">' + items.map(function (p) { return '<i style="--v:' + p.gets + '"><u></u></i>'; }).join('') + '</div><ul class="pa-days">'
      + days.map(function (d, k) {
        var t = d.day.split(' '), one = d.rows.length === 1, same = d.rows.every(function (r) { return r.sub === d.rows[0].sub; });
        return '<li class="pa-day' + (one ? '' : ' pa-many') + '" data-k="' + k + '"><button type="button" class="pa-leaf" data-to="' + d.month + '"><span class="pa-pad"><span class="pa-sheet pa-done"><em>' + t[0] + ' ' + t[1] + '</em>' + TICK + '<small>Paid</small></span>' + sheet(t[1], t[0], t[2] === '2026' ? '&nbsp;' : t[2], 'pa-date') + '</span></button><div class="pa-body">'
          + d.rows.map(function (r) { return row_of(one ? d : null, r, one || !same); }).join('') + (one ? '' : '<div class="pa-foot"><span class="pa-s">' + (same ? d.rows[0].sub : '') + '</span><span class="pa-w"></span></div>') + '</div></li>';
      }).join('') + '</ul><div class="pa-toast" aria-hidden="true"></div>';
    function q(s) { return card.querySelector(s); }
    function all(s) { return Array.prototype.slice.call(card.querySelectorAll(s)); }
    var lis = all('.pa-day'), segs = all('.pa-strip i'), amounts = all('.pa-v'), fig = q('.pa-fig'), say = q('.pa-say'), at = -1, shown = 0, kind = '', frame_id = 0, live = [];

    /* the figure in the head: it always ends at what is true, however the month was reached */
    function count(to, ms, delay) {
      cancelAnimationFrame(frame_id); var from = shown, t0 = performance.now() + (delay || 0);
      if (calm || !ms || from === to) { shown = to; fig.innerHTML = H.m(to); return; }
      (function go(t) { var k = Math.min(1, Math.max(0, (t - t0) / ms)); shown = k < 1 ? from + (to - from) * (1 - Math.pow(1 - k, 3)) : to; fig.innerHTML = H.m(shown); if (k < 1) frame_id = requestAnimationFrame(go); })(performance.now());
    }
    function words(i, got, sum) {
      var next = items[got], one;
      if (!i) one = '<span>from the next ' + (n === 1 ? noun : n + ' ' + noun + 's') + '</span>';
      else if (!got) one = '<b>paid so far</b>The first is ' + next.day;
      else if (next) one = '<b>' + got + ' paid</b>Next is ' + next.day;
      else one = '<b>' + (n === 1 ? 'Paid' : (set.more ? 'These ' : 'All ') + n + ' paid') + '</b>' + (set.more ? set.more + ' more in Assets' : 'No others listed yet');
      q('.ttl').textContent = i ? 'Paying out by ' + H.month(i) : 'Paying out next';
      if (say.innerHTML !== one) { say.innerHTML = one; say.classList.toggle('one', !i); if (!calm && at >= 0) move(say, [{ opacity: 0 }, { opacity: 1 }], 180); }
    }
    /* one amount leaves its row, rises over the head and drops onto the total */
    function fly(p, delay) {
      var a = amounts[p], c = card.getBoundingClientRect(), k = c.width / card.offsetWidth || 1, r = a.getBoundingClientRect(), f = fig.getBoundingClientRect();
      var x0 = (r.left - c.left) / k, y0 = (r.top - c.top) / k, x1 = (f.left - c.left) / k + 16, y1 = (f.top - c.top) / k + 6, coin = document.createElement('div');
      coin.className = 'pa-coin'; coin.setAttribute('aria-hidden', 'true'); coin.innerHTML = '<span>' + a.innerHTML + '</span>'; coin.style.setProperty('--fs', a.parentElement.style.getPropertyValue('--fs')); card.appendChild(coin); live.push(coin);
      move(coin, [{ transform: 'translateX(' + x0 + 'px)' }, { transform: 'translateX(' + x1 + 'px)' }], 620, { delay: delay, easing: 'cubic-bezier(0.45, 0, 0.35, 1)', fill: 'both' });
      var up = y1 - 22;
      move(coin.firstChild, [{ transform: 'translateY(' + y0 + 'px) scale(1)', opacity: 0 }, { opacity: 1, offset: 0.08 }, { transform: 'translateY(' + up + 'px) scale(1.12)', opacity: 1, offset: 0.7, easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)' }, { transform: 'translateY(' + y1 + 'px) scale(.8)', opacity: 0 }], 620, { delay: delay, easing: 'cubic-bezier(0.3, 0.1, 0.3, 1)', fill: 'both' }).onfinish = function () { coin.remove(); };
      return delay + 600;
    }
    function tear(li, delay) {
      var s = li.querySelector('.pa-date'), pad = li.querySelector('.pa-leaf'); pad.classList.add('pa-lift');
      s.classList.add('pa-fall');
      s.animate([{ transform: 'none', opacity: 1, easing: 'cubic-bezier(0.3, 0, 0.3, 1)' }, { transform: 'rotateX(38deg) rotate(-2deg)', opacity: 1, offset: 0.3, easing: 'cubic-bezier(0.5, 0, 0.8, 0.5)' }, { transform: 'translate(9px, 26px) rotateX(12deg) rotate(9deg)', opacity: 1, offset: 0.62, easing: 'linear' }, { transform: 'translate(20px, 74px) rotate(21deg)', opacity: 0 }], { duration: 560, delay: delay, fill: 'backwards' }).onfinish = function () { s.classList.remove('pa-fall'); pad.classList.remove('pa-lift'); };
      move(li.querySelector('.pa-done .lc'), [{ transform: 'scale(.2) rotate(-24deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], 380, { delay: delay + 230, easing: BOUNCE });
      move(li.querySelector('.pa-done small'), [{ transform: 'translateY(5px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 300, { delay: delay + 300 });
    }
    function flip_back(li, delay) {
      li.classList.add('pa-back'); flap(li.querySelector('.pa-date'), 380, delay).onfinish = function () { li.classList.remove('pa-back'); };
    }
    function flap(s, ms, delay) {
      move(s.querySelector('u'), [{ opacity: 0.28 }, { opacity: 0 }], ms, { delay: delay });
      return move(s, [{ transform: 'rotateX(89deg)', opacity: 0 }, { transform: 'rotateX(86deg)', opacity: 1, offset: 0.03 }, { transform: 'none', opacity: 1 }], ms, { delay: delay, easing: SPRING });
    }
    function still() {
      live.forEach(function (c) { c.remove(); }); live = []; all('.pa-temp').forEach(function (t) { t.remove(); });
      lis.forEach(function (li) { li.classList.remove('pa-back'); li.querySelector('.pa-date').classList.remove('pa-fall'); });
      all('.pa-sheet, .pa-sheet u, .pa-done *, .pa-body, .pa-leaf, .pa-strip i').forEach(function (e) { if (e.getAnimations) e.getAnimations().forEach(function (a) { if (!(window.CSSTransition && a instanceof CSSTransition)) a.cancel(); }); });
    }
    function show(i, direct) {
      if (i === at) return;
      var quiet = direct || calm, got = 0, sum = 0, was = at, land = 0, nth = 0, changed = [];
      items.forEach(function (p) { if (i > 0 && p.month <= i) { got++; sum += p.gets; } });
      days.forEach(function (d, k) { var paid = i > 0 && d.month <= i; if (paid !== lis[k].classList.contains('pa-paid')) changed.push([k, paid]); });
      if (changed.length) still();
      var next = days.findIndex(function (d) { return !(i > 0 && d.month <= i); });
      words(i, got, sum); at = i;
      changed.forEach(function (c, order) {
        var li = lis[c[0]], d = days[c[0]]; li.classList.toggle('pa-paid', c[1]);
        if (!quiet && c[1]) { tear(li, order * STEP * 2); d.rows.forEach(function (r) { land = fly(r.i, 90 + order * STEP * 2 + nth++ * STEP * 1.5); segs[r.i].firstChild.style.transitionDelay = (land - 60) + 'ms'; }); }
        else { d.rows.forEach(function (r) { segs[r.i].firstChild.style.transitionDelay = '0ms'; }); if (!quiet) flip_back(li, order * STEP); }
        d.rows.forEach(function (r) { segs[r.i].classList.toggle('in', c[1]); });
      });
      lis.forEach(function (li, k) {
        var d = days[k], paid = li.classList.contains('pa-paid'); li.classList.toggle('pa-next', k === next);
        li.querySelector('.pa-w').textContent = paid ? 'paid' : wait(d.days); li.querySelector('.pa-w').setAttribute('data-w', wait(d.days));
        li.querySelector('.pa-leaf').setAttribute('aria-label', d.day + ', ' + (paid ? 'paid by ' + H.month(i) : (k === next ? 'the next to pay out, ' : '') + wait(d.days)) + '. See the page in ' + H.month(d.month));
      });
      var now_kind = i ? 'paid' : 'total';
      if (now_kind !== kind) { if (!quiet && was >= 0) move(fig, [{ opacity: 0 }, { opacity: 1 }], 180); kind = now_kind; shown = i ? 0 : set.total; fig.innerHTML = H.m(shown); }
      var to = i ? sum : set.total;
      if (quiet) count(to, 0);
      else if (to > shown) { var first = 640; count(to, Math.max(300, land - first + 260), land ? first : 0); if (land) fig.animate([{ transform: 'none' }, { transform: 'scale(1.09)', offset: 0.35 }, { transform: 'none' }], { duration: 420, delay: land - 20, easing: SOFT }); }
      else count(to, 300);
    }
    /* the arrival: every pad starts at today and flips to its own day; the further the day, the more leaves */
    function arrive() {
      card.classList.remove('pa-hold'); if (calm) return;
      still(); shown = 0; count(at ? items.reduce(function (t, p) { return t + (p.month <= at ? p.gets : 0); }, 0) : set.total, 750, 120);
      move(say, [{ opacity: 0 }, { opacity: 1 }], 340, { delay: 80 });
      segs.forEach(function (s, k) { move(s, [{ transform: 'scaleX(0)' }, { transform: 'none' }], 520, { delay: 120 + k * STEP }); });
      lis.forEach(function (li, k) {
        var d = days[k], at0 = 60 + k * STEP * 2, pad = li.querySelector('.pa-pad'), flips = Math.min(5, 2 + Math.floor(d.month / 4)), j, final = li.querySelector('.pa-date');
        move(li.querySelector('.pa-leaf'), [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], 340, { delay: at0 });
        for (j = 0; j < flips; j++) {
          var x = new Date(NOW.getTime() + d.days * 864e5 * j / flips), holder = document.createElement('span'); holder.innerHTML = sheet(MON[x.getUTCMonth()], x.getUTCDate(), j && x.getUTCFullYear() > 2026 ? x.getUTCFullYear() : '&nbsp;', 'pa-temp');
          var t = holder.firstChild; pad.insertBefore(t, final); if (j) flap(t, 230, at0 + 120 + j * 95);
        }
        flap(final, 460, at0 + 120 + flips * 95).onfinish = function () { Array.prototype.forEach.call(pad.querySelectorAll('.pa-temp'), function (e) { e.remove(); }); };
        move(li.querySelector('.pa-body'), [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], 340, { delay: at0 + 40 });
        d.rows.forEach(function (r, m) { roll_row(amounts[r.i], r.p.gets, at0 + 80 + m * STEP); });
      });
    }
    function roll_row(el, v, delay) {
      el.style.minWidth = el.offsetWidth + 'px'; var t0 = performance.now() + delay, mine = el.pa_run = (el.pa_run || 0) + 1;
      (function go(t) { if (el.pa_run !== mine) return; var k = Math.min(1, Math.max(0, (t - t0) / 750)); el.innerHTML = H.m(v * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(go); else el.style.minWidth = ''; })(performance.now());
    }
    var gone = 0;
    card.addEventListener('click', function (e) {
      var a = e.target.closest('a.pa-row'), b = e.target.closest('.pa-leaf'), l = e.target.closest('.ha-link');
      if (b && on_pick) on_pick(days[+b.closest('.pa-day').getAttribute('data-k')].month);
      if (a) e.preventDefault(); if (!a && (!l || !on_pick)) return;
      var t = q('.pa-toast'); t.textContent = 'Opens ' + (a ? items[+a.querySelector('.pa-v').getAttribute('data-v')].name : 'Deposits'); t.classList.add('on'); clearTimeout(gone); gone = setTimeout(function () { t.classList.remove('on'); }, 1600);
    });
    var due = 0, seen = false;
    function first_time() { if (!seen) { seen = true; arrive(); } }
    if (!calm) { card.classList.add('pa-hold'); }
    return { show: show, at: function () { return at; },
      replay: function (then) { clearTimeout(due); seen = true; if (calm) return; var home = at; if (home) { show(0, true); arrive(); due = setTimeout(function () { (then || show)(home); }, 1700); } else arrive(); },
      stop: function () { clearTimeout(due); },
      watch: function () {
        if (calm) return; if (!window.IntersectionObserver) { first_time(); return; }
        var io = new IntersectionObserver(function (es) { if (es[es.length - 1].isIntersecting) { io.disconnect(); setTimeout(first_time, 160); } }, { threshold: 0.3 }); io.observe(card);
      } };
  }

  function set_of(el) { return window.PA_SETS[Object.keys(window.PA_SETS).filter(function (k) { return el.matches('[data-pay="' + k + '"]'); })[0]]; }
  function board(el, api, input) {
    var col = el.closest('.dv-col'), b = col && col.querySelector('[data-replay]'); if (b) b.addEventListener('click', function () { api.replay(input); });
  }
  /* Home, as MA-477 draws it: its own card stays in the page, hidden, and this one stands in its place and follows the line */
  function home(root) {
    var old = root.querySelector('.ha-pay'), plot = root.querySelector('[data-plot]'); if (!old || !plot) { setTimeout(function () { home(root); }, 60); return; }
    old.hidden = true; var card = document.createElement('section'); card.className = 'mp-card ha-c ha-pay pa'; card.setAttribute('aria-label', 'Paying out next'); old.after(card);
    /* its buttons are found by Home's own script: a leaf's data-to is a pick on the line */
    var api = build(card, set_of(root.parentElement), null); function read() { return +plot.getAttribute('aria-valuenow') || 0; }
    api.show(read(), true); new MutationObserver(function () { api.stop(); api.show(read()); }).observe(plot, { attributes: true, attributeFilter: ['aria-valuenow'] });
    board(root, api); api.watch();
  }
  /* a card on its own: the board's slider stands in for Home's line */
  function lone(el) {
    var card = document.createElement('section'), col = el.closest('.dv-col'), input = col.querySelector('input'), out = col.querySelector('output'); card.className = 'mp-card ha-c ha-pay pa'; card.setAttribute('aria-label', 'Paying out next'); el.appendChild(card);
    function put(i, direct) { input.value = i; out.textContent = i ? H.month(i) : 'Today'; input.setAttribute('aria-valuetext', out.textContent); api.show(i, direct === true); }
    var api = build(card, set_of(el), function (m) { api.stop(); put(m); });
    put(+input.getAttribute('data-at'), true); input.addEventListener('input', function () { api.stop(); put(+input.value); });
    board(el, api, put); api.watch();
  }
  H.ready('.pa-page', function (el) { if (!el.closest('x-dc')) home(el.querySelector('.ha')); });
  H.ready('.pa-mount', function (el) { if (!el.closest('x-dc')) lone(el); });
  /* with no network the canvas's own runtime cannot load: lift the drawn boards out of its source, and go on */
  window.addEventListener('load', function () { setTimeout(function () {
    var src = document.querySelector('x-dc'); if (window.React || !src || document.querySelector('.dv-turn') && !document.querySelector('.dv-turn').closest('x-dc')) return;
    var out = document.createElement('div'); while (src.firstChild) out.appendChild(src.firstChild); src.after(out); out.querySelectorAll('.ha, .pa-page, .pa-mount').forEach(function (e) { e.hm_on = 0; }); document.dispatchEvent(new Event('DOMContentLoaded'));
  }, 2500); });
})();
