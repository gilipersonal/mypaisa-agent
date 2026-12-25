/* MA-481 option 1b, "Rising steps". Each payout is a slab in a pile, and the month Home shows is a ball that climbs it. */
(function () {
  var KIT = window.HM, SETS = window.PB_SETS, MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], calm = KIT.calm;
  var CHEV = '<svg class="lc lc-s" view' + 'Box="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6"></path></svg>', TICK = '<svg class="lc lc-s" view' + 'Box="0 0 24 24" aria-hidden="true"><path d="M20 6 9 17l-5-5"></path></svg>';
  function index_of(words) { var p = words.split(' '); return p.length < 2 ? 0 : (+p[1] - 2026) * 12 + MON.indexOf(p[0]) - 11; }
  function keep(v, a, b) { return Math.max(a, Math.min(b, v)); }

  KIT.ready('.ha-pay', function (card) {
    if (card.closest('x-dc')) return;
    var host = card.closest('.ha'), frame = card.closest('[data-mo-frame-root]'), box = card.closest('.dv-col'), ctl = box && box.querySelector('.pb-ctl');
    var set = SETS[Object.keys(SETS).filter(function (k) { return host.matches('[data-pay="' + k + '"]'); })[0]]; if (!set) return;
    var P = set.items, N = P.length, TOTAL = set.total, page = host.hasAttribute('data-set'), noun = P.some(function (p) { return p.note; }) ? 'payout' : 'deposit';
    var days = []; P.forEach(function (p, i) { var g = days[days.length - 1]; if (g && g.day === p.day) g.n++; else days.push({ day: p.day, at: i, n: 1, month: p.month }); });
    function q(s) { return card.querySelector(s); }
    function each(s, fn) { Array.prototype.forEach.call(card.querySelectorAll(s), fn); }

    /* the hidden part is what MA-477's page script writes to; the build has none of it */
    card.classList.add('pb');
    card.innerHTML = '<div class="ha-h"><h2 class="mp-hl ttl" data-t="pay">Paying out next</h2><button type="button" class="ha-link" data-open="Deposits"><span>Deposits</span>' + CHEV + '</button></div>'
      + '<div hidden><span data-s="pay"></span><button data-all></button>' + P.map(function (p) { return '<i class="ha-p" data-due="' + p.month + '"></i>'; }).join('') + '</div>'
      + '<div class="pb-plot"><p class="pb-say"><b></b><span></span></p><div class="pb-pile" aria-hidden="true">'
      + P.map(function (p, i) { return '<div class="pb-slab" style="--i:' + i + ';z-index:' + (N - i) + '"><i></i></div>'; }).join('') + '</div><i class="pb-ground"></i><div aria-hidden="true">' + P.map(function (p, i) { return '<span class="pb-amt" style="--i:' + i + '"></span>'; }).join('') + '</div><span class="pb-ball" aria-hidden="true"><i></i></span>'
      + (N > 1 ? '<div class="pb-hit" aria-label="What pays out, step by step"></div>' : '') + '</div>'
      + '<div class="pb-feet"><span class="pb-now">Today</span>' + days.map(function (g) { var w = g.day.split(' '); return '<button type="button" class="pb-day" style="--i:' + g.at + '" data-to="' + g.month + '" aria-label="' + g.day + ': see the page in ' + w[1] + ' ' + w[2] + '">' + w[0] + ' ' + w[1] + '<small></small></button>'; }).join('') + '</div>'
      + '<div class="pb-list" data-pager>' + P.map(function (p) { return '<button type="button" class="pb-rec" data-open="' + p.name + '"><span class="pb-soon"></span><span class="pb-gets">' + KIT.m(p.gets) + CHEV + '</span><span class="pb-name">' + p.name + '</span><span class="pb-who">' + p.day + (p.whose ? ' · ' + p.whose : '') + (p.note ? ' · ' + p.note : '') + '</span></button>'; }).join('') + '</div>';
    var plot = q('.pb-plot'), feet = q('.pb-feet'), list = q('.pb-list'), ball = q('.pb-ball'), fig = q('.pb-say b'), words = q('.pb-say span'), hit = q('.pb-hit');
    var slabs = card.querySelectorAll('.pb-slab'), amts = card.querySelectorAll('.pb-amt'), recs = card.querySelectorAll('.pb-rec'), feet_of = card.querySelectorAll('.pb-day');

    /* ---- where everything stands. Steps are as wide as each other, whatever the days between them; their heights are the money's. */
    var st = [], edge = [], cw = 0;
    function layout() {
      var w = plot.clientWidth, h = plot.clientHeight; if (!w || !h) return;
      var room = w < 300 ? 34 : 38, gap = 2, least = 5, say = q('.pb-say'), sw = say.offsetLeft + say.offsetWidth, sh = 56; cw = Math.min(112, (w - room) / N); var w0 = w - cw * N;
      /* the pile's height: what the plot allows, and no step under the figure may reach it */
      function rise(s) { return P.map(function (p) { return Math.max(least, p.gets / TOTAL * s); }); }
      function top_of(r, k) { return r.slice(0, k + 1).reduce(function (a, b) { return a + b + gap; }, -gap); }
      function fits(s) { var r = rise(s); return P.every(function (p, i) { return top_of(r, i) + 38 <= (w0 + cw * i < sw ? h - sh : h); }); }
      var s = h; while (s > 40 && !fits(s)) s -= 2;
      var r = rise(s), y = 3; st = [{ x: Math.min(17, w0 / 2), y: h - 2 }]; edge = [0];
      P.forEach(function (p, i) {
        var x = w0 + cw * i, e = slabs[i].style, a = amts[i]; e.left = x + 'px'; e.bottom = y + 'px'; e.height = r[i] + 'px'; e.borderRadius = Math.min(8, r[i] / 2) + 'px'; e.setProperty('--cw', cw + 'px'); e.setProperty('--rise', (y + r[i] + 6) + 'px');
        y += r[i]; a.style.left = (x + cw / 2) + 'px'; a.style.bottom = (y + 3) + 'px'; y += gap;
        a.innerHTML = KIT.full(p.gets).length * 7.8 <= cw ? KIT.m(p.gets) : KIT.mb(p.gets);
        st.push({ x: x + cw / 2, y: h - y + gap }); edge.push(x);
      });
      days.forEach(function (g, k) { feet_of[k].style.left = (w0 + cw * g.at + 2) + 'px'; feet_of[k].style.width = (cw * g.n - 4) + 'px'; });
      if (hit) { hit.style.left = (w0 + cw / 2) + 'px'; hit.style.width = (cw * (N - 1)) + 'px'; hit.style.setProperty('--half', cw / 2 + 'px'); }
      place(at);
    }
    /* ---- the ball: it walks along a step as the months go by, and hops up when a payout lands */
    var at = 0, going = 0, climbs = false, landed = 0;
    function place(p) {
      if (!st.length) return; at = p; var k = Math.min(N, Math.floor(p + 1e-6)), t = p - k, a = st[k], x = a.x, y = a.y;
      if (k < N && t > 0) {
        var b = st[k + 1], lip = Math.max(a.x, edge[k + 1] - 10);
        if (t <= 0.4) x = a.x + (lip - a.x) * t / 0.4;
        else { var u = (t - 0.4) / 0.6, v = 1 - Math.pow(1 - Math.min(1, u * 1.5), 3); x = lip + (b.x - lip) * u; y = a.y + (b.y - a.y) * v - 15 * Math.sin(Math.PI * u); }
      }
      ball.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
      P.forEach(function (_, i) { slabs[i].classList.toggle('in', p > i + 0.86); amts[i].classList.toggle('here', p > i + 0.5 && p < i + 1.42); });
      /* the figure climbs with the ball: what has been paid by the step it is on */
      var c = P.filter(function (_, i) { return p > i + 0.86; }).length; if (c !== landed) { landed = c; if (climbs && read < 0) figure(c ? P[c - 1].sofar : 0, 190); }
      days.forEach(function (g, i) { var paid = p > g.at + g.n - 0.14, el = feet_of[i]; if (el.pb_paid === paid) return; el.pb_paid = paid; el.classList.toggle('paid', paid); el.querySelector('small').innerHTML = paid ? TICK + 'Paid' : g.day.split(' ')[2]; });
      var low = p < 0.7, now = q('.pb-now'), w = month && low ? KIT.month(month).split(' ') : ['Today']; now.classList.toggle('at', low); now.innerHTML = w.join('<br>'); now.style.top = w.length > 1 ? '5px' : '13px';
    }
    function walk(to, quick) {
      cancelAnimationFrame(going); card.classList.remove('full'); if (calm || quick) { place(to); return; }
      var from = at, t0 = performance.now(), far = Math.abs(to - from), ms = far < 0.02 ? 1 : 260 + Math.min(5, far) * 190;
      (function step(t) { var k = keep((t - t0) / ms, 0, 1), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(2 - 2 * k, 2) / 2; place(from + (to - from) * e); if (k < 1) going = requestAnimationFrame(step); else { climbs = false; if (read < 0) tell(200); if (to === N && far > 0.5) card.classList.add('full'); } })(t0);
    }
    /* ---- what the card says */
    var month = 0, sel = 0, read = -1, shown = 0;
    function paid() { return month ? P.filter(function (p) { return p.month <= month; }).length : 0; }
    function next() { return Math.min(N - 1, paid()); }
    function figure(v, ms) { fig.classList.remove('words'); KIT.roll(fig, shown, v, function (x) { return KIT.m(x); }, ms || 320); shown = v; }
    function say(v, text, ms) {
      if (v === null) { fig.classList.add('words'); if (fig.hm_stop) fig.hm_stop(); fig.textContent = 'Nothing yet'; shown = 0; } else if (climbs) { if (fig.classList.contains('words') || !landed) figure(0, 1); } else figure(v, ms);
      words.textContent = text;
    }
    function tell(ms) {
      var k = paid();
      if (read >= 0) say(P[read].sofar, (read < k ? 'in by ' : 'will be in by ') + P[read].day, 220);
      else if (!month) say(TOTAL, 'from the next ' + (N === 1 ? noun : N + ' ' + noun + 's'), ms);
      else if (!k) say(null, 'The first is ' + P[0].day);
      else if (k < N) say(P[k - 1].sofar, k + ' paid. Next\u00a0is\u00a0' + P[k].day.replace(/ /g, '\u00a0'), ms);
      else say(TOTAL, set.more ? 'These\u00a0' + N + '\u00a0paid. ' + set.more + '\u00a0more\u00a0in\u00a0Assets' : (N === 1 ? 'Paid.' : 'All\u00a0' + N + '\u00a0paid.') + ' No\u00a0others\u00a0listed\u00a0yet', ms);
    }
    function light() {
      P.forEach(function (_, i) {
        var up = read < 0 ? 0 : i === read ? 4 : i > read ? 9 : 0;
        [slabs[i], amts[i]].forEach(function (e) { e.style.setProperty('--up', up + 'px'); e.classList.toggle('after', read >= 0 && i > read); e.classList.toggle('sel', i === sel); });
        recs[i].classList.toggle('sel', i === sel);
      });
      days.forEach(function (g, k) { feet_of[k].classList.toggle('on', read >= g.at && read < g.at + g.n); });
    }
    /* the cards answer the steps, and the steps answer the cards only when a hand moved them */
    var hand = false;
    function bring(i, quick) { sel = i; hand = false; var most = list.scrollWidth - list.clientWidth; list.scrollTo({ left: Math.min(most, recs[i].offsetLeft - recs[0].offsetLeft), behavior: quick || calm ? 'instant' : 'smooth' }); }
    function rest() { read = -1; if (sel !== next()) bring(next()); light(); tell(); }
    function to_month(m, quick) {
      if (m === month && !quick) return; month = m; climbs = !quick && !calm && m > 0 && paid() > 0; read = -1; var k = paid(), last = k ? P[k - 1].month : 0, ahead = k < N ? P[k].month : 0;
      q('[data-t="pay"]').textContent = m ? 'Paying out by ' + KIT.month(m) : 'Paying out next';
      P.forEach(function (p, i) { recs[i].querySelector('.pb-soon').innerHTML = i < k ? TICK + 'Paid out' : i === k ? 'Next, in ' + p.soon : 'In ' + p.soon; });
      var target = k < N && ahead > last ? k + 0.4 * (m - last) / (ahead - last) : k;
      bring(next(), quick); light(); tell(quick ? 1 : 420); walk(target, quick);
      if (ctl) { ctl.querySelector('input').value = m; ctl.querySelector('output').textContent = m ? KIT.month(m) : 'Today'; }
    }
    function go(m) { if (!page) { to_month(m); return; } var b = document.createElement('button'); b.setAttribute('data-to', m); b.hidden = true; host.appendChild(b); b.click(); b.remove(); }

    /* ---- the arrival */
    var timer = 0, steps = [];
    function play() {
      if (calm) return; clearTimeout(timer); card.classList.remove('play', 'full'); card.classList.add('wait'); read = -1; bring(next(), true); light(); shown = 0; void card.offsetWidth;
      card.classList.remove('wait'); card.classList.add('play'); tell(1); if (fig.hm_stop) fig.hm_stop(); shown = 0; fig.innerHTML = KIT.m(0);
      /* the figure climbs as the steps rise */
      var tops = month ? P.slice(0, paid()) : P; steps.forEach(clearTimeout); steps = tops.map(function (p, i) { return setTimeout(function () { if (read < 0) figure(p.sofar, 220); }, 250 + i * 90); });
      if (month && !tops.length) tell(1); timer = setTimeout(function () { card.classList.remove('play'); }, 1500);
    }

    /* ---- finger, mouse and keys */
    var ptr = '', down = 0, near = false;
    if (hit) {
      hit.addEventListener('pointerdown', function (e) { ptr = e.pointerType; down = e.clientX; }, true); hit.addEventListener('pointerup', function (e) { near = Math.abs(e.clientX - down) < 8; }, true); hit.addEventListener('pointermove', function (e) { ptr = e.pointerType; }, true); hit.addEventListener('keydown', function () { ptr = 'key'; }, true);
      KIT.scrub(hit, N, function (i, why) {
        /* a mouse has already read the step it is over, so its click opens the record; a finger's tap reads, and the card opens */
        if (i >= 0) { read = i; bring(i); light(); tell(); if (why === 'tap' && ptr === 'mouse' && near) recs[i].click(); }
        else if (why === 'cancel' || ptr === 'key') rest(); else { read = -1; light(); tell(); }
      }, speak, 1);
      frame.addEventListener('click', function () { hit.setAttribute('aria-valuetext', speak(Math.max(0, read))); });
    }
    function speak(i) { var p = P[i]; return p.day + ', ' + p.name + (frame.classList.contains('hide') ? '. Amounts are hidden.' : ': ' + KIT.full(p.gets) + '. ' + KIT.full(p.sofar) + ' in by then.'); }
    card.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') rest(); });
    var idle = 0;
    ['pointerdown', 'touchstart', 'wheel'].forEach(function (n) { list.addEventListener(n, function () { hand = true; }, { passive: true }); });
    list.addEventListener('scroll', function () {
      if (!hand) return; var most = list.scrollWidth - list.clientWidth, i = most > 0 ? Math.round(keep(list.scrollLeft / most, 0, 1) * (N - 1)) : 0;
      if (i !== read) { sel = read = i; light(); tell(); } clearTimeout(idle); idle = setTimeout(function () { read = -1; light(); tell(); }, 700);
    }, { passive: true });
    Array.prototype.forEach.call(recs, function (r, i) { r.addEventListener('focus', function () { if (r.matches(':focus-visible')) { bring(i); light(); } }); });

    /* ---- Home's own month, or the slider beside a card drawn alone */
    var now = page && host.querySelector('.ha-r [data-now]');
    if (now) new MutationObserver(function () { to_month(index_of(now.textContent)); }).observe(now, { childList: true, characterData: true, subtree: true });
    else card.addEventListener('click', function (e) { var b = e.target.closest('[data-to]'); if (b) to_month(+b.getAttribute('data-to')); });
    if (ctl) { ctl.querySelector('input').addEventListener('input', function (e) { go(+e.target.value); }); ctl.querySelector('button').addEventListener('click', play); }
    layout(); to_month(page ? index_of(now.textContent) : +host.getAttribute('data-at') || 0, true); shown = shown || 0;
    if (window.ResizeObserver) new ResizeObserver(layout).observe(plot);
    var pane = card.closest('.scroll'); if (pane && host.hasAttribute('data-show')) { var r = card.getBoundingClientRect(), b = pane.getBoundingClientRect(); pane.scrollTop += (r.top - b.top) / (b.width / pane.offsetWidth || 1) - 150; }
    if (!calm && window.IntersectionObserver) { card.classList.add('wait'); var io = new IntersectionObserver(function (es) { if (es.some(function (e) { return e.isIntersecting; })) { io.disconnect(); play(); } }, { threshold: 0.45 }); io.observe(card); }
  });
})();
