/* MA-477, option 1b "Touch any piece". One state (whose, which piece, lifted out or not) drives the two bars, the figures and
   every card. Names are lower case or snake case: the canvas runtime renames a camel-case word before "=". */
(function () {
  var H = window.HM, D = H.d, R = D.records, L = D.debts, m = H.m;
  var KINDS = D.kinds.map(function (k) { return k.k; }), TONE = ['c1', 'c2', 'c4', 'c5', 'c3'];
  /* which loan belongs to which home: a link the records do not hold yet (see the notes) */
  var TIES = [[0, 0], [1, 1], [2, 4]];
  var RO = R.map(function (_, i) { return i; }).sort(function (a, b) { return KINDS.indexOf(R[a].kind) - KINDS.indexOf(R[b].kind) || R[b].v - R[a].v; });
  var LO = L.map(function (_, i) { return i; }).sort(function (a, b) { return L[b].v - L[a].v; });
  var WHO = ['Akash', 'Mashu', 'Mani'], LAND = ['UK', 'India'], NS = 'http://www.w3.org/2000/svg', serial = 0;
  var ENDS = L.map(function (d) { return d.end ? d.left.indexOf(0) : -1; });
  function sum(a) { return a.reduce(function (x, y) { return x + y; }, 0); }
  function pct(a, b) { var p = b ? a / b * 100 : 0; return p > 0 && p < 1 ? 'under 1%' : Math.round(p) + '%'; }
  function short(n) { return n.split(',')[0]; }
  function sm(v) { return (Math.round(v) < 0 ? '−' : '') + m(v); }
  function list(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
  function upper(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
  function icon(d) { return '<span class="hb-i" aria-hidden="true"><svg width="20" height="20"><g transform="scale(.8333)"><path d="' + d + '"></path></g></svg></span>'; }
  var LEFT = icon('m15 18-6-6 6-6'), RIGHT = icon('m9 18 6-6-6-6'), CLOSE = icon('M18 6 6 18 M6 6l12 12'), BACK = icon('M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8 M3 3v5h5');
  function sw(c) { return '<i class="hb-sw ' + c + '"></i>'; }
  function tone_of(d) { return L[d].end ? 'cq' : 'co'; }

  /* wait for the canvas: it takes its template from the page first, so a frame filled before that is drawn twice */
  function mount() { document.querySelectorAll('.sc-host .hb').forEach(function (e) { if (e.hb_on) return; e.hb_on = 1; home(e, e.closest('.bf, .dev')); }); }
  document.addEventListener('DOMContentLoaded', mount); window.addEventListener('load', mount); [0, 60, 200, 600, 1200, 2400, 4000].forEach(function (t) { setTimeout(mount, t); });
  function home(root, frame) {
    var s = { who: '', land: '', pick: '', out: false }, none = root.hasAttribute('data-clear');
    var q = function (c) { return root.querySelector(c); };
    var hero = q('.hb-hero'), story = q('.hb-story'), years = q('.hb-years'), next = q('.hb-next'), big = q('.hb-big');
    var hatch = 'hb-hatch-' + (++serial), cur = null, frame_id = 0, charts = {}, opened = 0;

    /* ---------- the sums ---------- */
    function part(x) { return s.who ? (x.who[s.who] || 0) : s.land ? (x.country === s.land ? 1 : 0) : 1; }
    function core(p) {
      var i = +p.slice(1), t = p.charAt(0);
      if (t === 'k') return { r: RO.filter(function (r) { return R[r].kind === KINDS[i]; }), d: [] };
      return t === 'r' ? { r: [i], d: [] } : t === 'd' ? { r: [], d: [i] } : { r: [], d: [] };
    }
    function tied(p) {
      var c = core(p), o = { r: [], d: [] };
      TIES.forEach(function (t) { if (c.r.indexOf(t[0]) >= 0) o.d.push(t[1]); if (c.d.indexOf(t[1]) >= 0) o.r.push(t[0]); });
      o.d = o.d.filter(function (d) { return !none && L[d].v * part(L[d]) > 0; }); o.r = o.r.filter(function (r) { return R[r].v * part(R[r]) > 0; });
      return o;
    }
    function lit() { var a = core(s.pick), b = tied(s.pick); return { r: a.r.concat(b.r), d: a.d.concat(b.d), core: a, tied: b }; }
    /* what is held in this view: `whole` leaves the lifted piece in */
    function aim(whole) {
      var l = s.out && !whole ? lit() : { r: [], d: [] };
      return { r: R.map(function (x, i) { return l.r.indexOf(i) >= 0 ? 0 : x.v * part(x); }), d: L.map(function (x, i) { return none || l.d.indexOf(i) >= 0 ? 0 : x.v * part(x); }) };
    }
    function kind_sum(a, k) { return sum(R.map(function (x, i) { return x.kind === KINDS[k] ? a.r[i] : 0; })); }
    function worth(p, a) { var c = core(p); return sum(c.r.map(function (i) { return a.r[i]; })) + sum(c.d.map(function (i) { return a.d[i]; })); }
    function pieces() { /* what the back and forward buttons walk through */
      var a = aim(true);
      if (s.pick.charAt(0) === 'r') return RO.filter(function (i) { return R[i].kind === R[+s.pick.slice(1)].kind && a.r[i] > 0; }).map(function (i) { return 'r' + i; });
      return KINDS.map(function (_, k) { return 'k' + k; }).concat(LO.map(function (d) { return 'd' + d; })).filter(function (p) { return worth(p, a) > 0; });
    }
    function own_words() { return s.who ? 'of ' + s.who + '’s wealth' : s.land ? 'of our wealth in ' + s.land : 'of what we own'; }
    function owe_words() { return s.who ? 'of what ' + s.who + ' owes' : s.land ? 'of what we owe in ' + s.land : 'of what we owe'; }
    function name_of(p) { var i = +p.slice(1), t = p.charAt(0); return t === 'k' ? KINDS[i] : t === 'r' ? R[i].name : t === 'd' ? L[i].name : 'Net worth'; }
    function spoken(v) { return frame.classList.contains('hide') ? 'amount hidden' : H.full(v); }

    /* ---------- the headline ---------- */
    function seg(a, t) { return '<button type="button" class="hb-segi' + (a === 'land:UK' ? ' cut' : '') + '" data-a="' + a + '" aria-pressed="false">' + t + '</button>'; }
    function chip(p) { return '<button type="button" class="hb-chip" data-a="pick:' + p + '" aria-pressed="false">' + sw(p.charAt(0) === 'k' ? TONE[+p.slice(1)] : tone_of(+p.slice(1))) + '<span><b>' + short(name_of(p)) + '</b><span class="hb-cv"></span></span></button>'; }
    hero.innerHTML = '<div class="hb-top"><div class="hb-tot"><span class="mp-over mp-hero-2 hb-lab"></span><span class="hb-own"></span><span class="mp-foot mp-hero-2 hb-inr"></span></div>'
      + '<dl class="hb-small"><div><dt>Ready to spend</dt><dd class="hb-ready"></dd></div><div><dt>Still to come</dt><dd class="hb-still"></dd></div></dl></div>'
      + '<div class="hb-ctl"><div class="hb-seg" role="group" aria-label="Whose, or where">' + seg('who:', 'Everyone') + WHO.map(function (w) { return seg('who:' + w, w); }).join('') + LAND.map(function (w) { return seg('land:' + w, w); }).join('') + '</div>'
      + '<button type="button" class="hb-all" data-a="all">' + BACK + 'Show all</button></div>'
      + '<div class="hb-map t-dark"><div class="hb-leg up"><span class="hb-legn">We own</span>' + KINDS.map(function (_, k) { return chip('k' + k); }).join('') + '</div>'
      + '<div class="hb-bars" role="img"></div>'
      + '<div class="hb-read"><div class="hb-owedw"><i class="hb-tie"></i><span>Owed</span><b class="hb-owed"></b></div><div class="hb-netw"><i class="hb-tie"></i><span>Net worth</span><b class="hb-net"></b></div></div>'
      + '<div class="hb-leg down"><span class="hb-legn">We owe</span>' + LO.map(function (d) { return chip('d' + d); }).join('') + '</div></div>';
    var bars = q('.hb-bars'), svg = document.createElementNS(NS, 'svg'), el = {};
    function put(tag, key, cls, parent) { var e = document.createElementNS(NS, tag); if (cls) e.setAttribute('class', cls); (parent || svg).appendChild(e); if (key) el[key] = e; return e; }
    (function () {
      svg.setAttribute('aria-hidden', 'true'); bars.appendChild(svg);
      var defs = put('defs'), pat = put('pattern', '', '', defs), box = put('rect', '', 'hb-hat0', pat), ln = put('path', '', 'hb-hat1', pat);
      pat.setAttribute('id', hatch); pat.setAttribute('width', 8); pat.setAttribute('height', 8); pat.setAttribute('patternUnits', 'userSpaceOnUse'); pat.setAttribute('patternTransform', 'rotate(45)');
      box.setAttribute('width', 8); box.setAttribute('height', 8); ln.setAttribute('d', 'M2 0V8');
      put('path', 'gap', 'hb-gap'); put('path', 'ghost', 'hb-ghost');
      RO.forEach(function (i) { put('path', 'r' + i, 'hb-p ' + TONE[KINDS.indexOf(R[i].kind)]); });
      LO.forEach(function (i) { var e = put('path', 'd' + i, 'hb-p ' + tone_of(i)); if (!L[i].end) e.style.fill = 'url(#' + hatch + ')'; });
      put('path', 'ring', 'hb-ring'); put('path', 'ring2', 'hb-ring two');
      KINDS.forEach(function (k, i) { put('text', 'tk' + i, 'hb-t').textContent = k; });
      LO.forEach(function (i) { put('text', 'td' + i, 'hb-t').textContent = short(L[i].name); });
      put('text', 'tn', 'hb-t net').textContent = 'Net worth'; put('text', 'tg', 'hb-t out');
    })();
    function box(x, y, w, h, a, b) { /* a: left corners' radius, b: right corners' */
      if (w < 0.3) return ''; a = Math.min(a, w / 2); b = Math.min(b, w / 2);
      return 'M' + (x + a).toFixed(2) + ' ' + y + 'H' + (x + w - b).toFixed(2) + 'q' + b + ' 0 ' + b + ' ' + b + 'V' + (y + h - b) + 'q0 ' + b + ' ' + -b + ' ' + b + 'H' + (x + a).toFixed(2) + 'q' + -a + ' 0 ' + -a + ' ' + -a + 'V' + (y + a) + 'q0 ' + -a + ' ' + a + ' ' + -a + 'Z';
    }
    function write_in(t, x, w, y, words) {
      if (words !== undefined && t.textContent !== words) { t.textContent = words; t.hb_w = 0; }
      if (!t.hb_w) { try { t.hb_w = t.getComputedTextLength(); } catch (_) { t.hb_w = 0; } }
      var fits = t.hb_w && w > t.hb_w + 12; t.style.opacity = fits ? '' : 0; t.setAttribute('x', fits ? x + 8 : 0); t.setAttribute('y', y); return fits;
    }
    /* cur: { r, d, ghost, n } are the amounts being shown now, part way through a slide or not */
    var spans = {}, moving = false;
    function draw() {
      var W = bars.clientWidth, h = root.clientWidth >= 900 ? 60 : 48, g = 6, T = h * 2 + g;
      if (!W) return;
      svg.setAttribute('width', W); svg.setAttribute('height', T); bars.style.height = T + 'px';
      var own = sum(cur.r), owe = sum(cur.d), S = Math.max(own + cur.ghost, owe, 1), x = 0, sp = {}, l = lit(), mid = h / 2 + 5;
      KINDS.forEach(function (_, k) {
        var ids = RO.filter(function (i) { return R[i].kind === KINDS[k] && cur.r[i] > 0.5; }), x0 = x, v = sum(ids.map(function (i) { return cur.r[i]; })), w = v / S * W, last = Math.max(0, w - 2);
        ids.forEach(function (i, j) {
          var a = x - x0, b = Math.min(last, a + cur.r[i] / S * W); x = x0 + a + cur.r[i] / S * W; if (!moving) { a = Math.round(x0 + a) - x0; b = Math.round(x0 + b) - x0; }
          sp['r' + i] = [x0 + a, 0, Math.max(b - a, 1)]; el['r' + i].setAttribute('d', box(x0 + a, 0, Math.max(b - a, 1) + (moving && j < ids.length - 1 ? 0.7 : 0), h, j ? 0 : 5, j === ids.length - 1 ? 5 : 0));
        });
        x = x0 + w; if (v) sp['k' + k] = [x0, 0, Math.max(last, 1)];
        write_in(el['tk' + k], x0, v ? last : 0, mid);
      });
      R.forEach(function (_, i) { if (!sp['r' + i]) el['r' + i].setAttribute('d', ''); });
      var end = x; x = 0; var y = h + g, first = true;
      LO.forEach(function (i) {
        var w = cur.d[i] > 0.5 ? Math.max(3, cur.d[i] / S * W) : 0, solid = Math.max(w > 6 ? w - 2 : w - 1, 0);
        el['d' + i].setAttribute('d', w ? box(x, y, solid, h, Math.min(5, solid / 3), Math.min(5, solid / 3)) : '');
        if (w) sp['d' + i] = [x, y, solid];
        write_in(el['td' + i], x, w ? solid : 0, y + mid, first && w < 74 ? 'Owed' : short(L[i].name)); if (!L[i].end) el['td' + i].style.opacity = 0;
        if (w) first = false; x += w;
      });
      var gap = Math.max(0, end - x - 1); el.gap.setAttribute('d', gap > 3 ? box(x + 0.75, y + 0.75, gap - 1.5, h - 1.5, 5, 5) : ''); if (gap > 3) sp.net = [x, y, gap];
      write_in(el.tn, x + 3, gap, y + mid);
      var gw = cur.ghost / S * W; el.ghost.setAttribute('d', gw > 6 ? box(end + 1, 0.75, gw - 1.75, T - 1.5, 5, 5) : ''); if (gw > 6) sp.ghost = [end, 0, gw];
      var gt = write_in(el.tg, end + 4, gw > 6 ? gw - 4 : 0, T / 2 + 5, 'Lifted out'); if (!gt) write_in(el.tg, end + 4, gw - 4, T / 2 + 5, 'Out');
      /* a white line round what is picked, and a finer one round its own loan or home */
      function around(ids) { ids = ids.filter(function (i) { return sp[i]; }); if (!ids.length || s.out) return ''; var a = sp[ids[0]], b = sp[ids[ids.length - 1]]; return box(a[0] - 2.5, a[1] - 2.5, b[0] + b[2] - a[0] + 5, h + 5, 7, 7); }
      el.ring.setAttribute('d', s.pick === 'net' ? '' : around(l.core.r.map(function (i) { return 'r' + i; }).concat(l.core.d.map(function (i) { return 'd' + i; }))));
      el.gap.classList.toggle('on', s.pick === 'net');
      spans = sp;
      var oww = q('.hb-owedw'), nw = q('.hb-netw'), used = Math.max(0, x - 1);
      oww.firstChild.style.width = used + 'px'; nw.firstChild.style.width = gap + 'px'; nw.firstChild.style.right = Math.max(0, W - end + 1) + 'px';
      q('.hb-own').innerHTML = m(own); q('.hb-inr').innerHTML = m(own, 'INR') + ' <span class="nowrap">· £1 = ₹' + D.rates.INR + ', $' + D.rates.USD + '</span>';
      q('.hb-owed').innerHTML = m(owe); q('.hb-net').innerHTML = sm(own - owe);
      q('.hb-ready').innerHTML = m(sum(cur.r.map(function (v, i) { return R[i].liquid ? v : 0; })));
      q('.hb-still').innerHTML = m(sum(cur.r.map(function (v, i) { return R[i].at ? v * (R[i].at / R[i].v - 1) : 0; })));
    }
    function shade() { /* what is lit, what steps back; no figure moves here */
      var l = lit(), any = s.pick && s.pick !== 'net' && !s.out, a = aim(), w = aim(true);
      R.forEach(function (_, i) { el['r' + i].classList.toggle('dim', !!any && l.r.indexOf(i) < 0); });
      L.forEach(function (_, i) { el['d' + i].classList.toggle('dim', !!any && l.d.indexOf(i) < 0); el['td' + i].classList.toggle('dim', !!any && l.d.indexOf(i) < 0); });
      KINDS.forEach(function (_, k) { el['tk' + k].classList.toggle('dim', !!any && l.r.indexOf(RO.filter(function (i) { return R[i].kind === KINDS[k] && a.r[i] > 0; })[0]) < 0); });
      root.querySelectorAll('[data-a^="who:"], [data-a^="land:"]').forEach(function (b) {
        var t = b.getAttribute('data-a'), on = t === 'who:' ? !s.who && !s.land : t === 'who:' + s.who || t === 'land:' + s.land; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
      });
      root.querySelectorAll('.hb-chip').forEach(function (b) {
        var p = b.getAttribute('data-a').slice(5), v = worth(p, a), c = core(p), on = s.pick === p, near = any && (c.r.concat(c.d).some(function (i) { return (p.charAt(0) === 'd' ? l.d : l.r).indexOf(i) >= 0; }));
        b.classList.toggle('on', on); b.classList.toggle('dim', !!any && !near); b.setAttribute('aria-pressed', on); b.disabled = !worth(p, w);
        b.querySelector('.hb-cv').innerHTML = v ? m(v) : worth(p, w) ? 'Lifted out' : 'None';
      });
      var n = s.out ? name_of(s.pick) : ''; q('.hb-lab').textContent = 'Total wealth' + (n ? ' without ' + (n.length > 21 ? 'it' : n.charAt(0) === 'P' && s.pick.charAt(0) === 'k' ? n.toLowerCase() : n) : '');
      q('.hb-all').classList.toggle('show', !!(s.pick || s.who || s.land));
      var o = sum(a.r), e = sum(a.d); bars.setAttribute('aria-label', 'Two bars on one scale. We own ' + spoken(o) + ', we owe ' + spoken(e) + '; the gap at the end is the net worth, ' + spoken(o - e) + '.');
    }

    /* ---------- a falling line, read by finger, mouse, keys or the two buttons ---------- */
    function chart(key, host, ids, words) {
      var N = Math.max.apply(null, ids.map(function (i) { return ENDS[i]; }).concat([0])); if (N < 1) N = 120;
      var a = aim(), at = -1, kept = -1, f = ids.map(function (i) { return a.d[i] / L[i].v; });
      function total(i) { return sum(ids.map(function (d, j) { return L[d].left[i] * f[j]; })); }
      host.innerHTML = '<div class="hb-ro"><div class="hb-ror"><span class="hb-when mp-sub mp-w6"></span><span class="hb-rov"></span><span class="hb-row2 mp-foot mp-ink2"></span></div><div class="hb-step"><button type="button" class="hb-ib" data-y="-12" aria-label="A year back">' + LEFT + '</button><button type="button" class="hb-ib" data-y="12" aria-label="A year ahead">' + RIGHT + '</button></div></div>'
        + '<div class="hb-plot"><div class="hb-grid"></div><i class="hb-cur"></i></div><div class="hb-ax" aria-hidden="true"></div>';
      var plot = host.querySelector('.hb-plot'), g = document.createElementNS(NS, 'svg'), wash = {}, line, dot = document.createElement('i'), W = 0, HT = 0, top = 1;
      g.setAttribute('aria-hidden', 'true'); plot.insertBefore(g, plot.firstChild);
      var defs = document.createElementNS(NS, 'defs'); defs.innerHTML = '<pattern id="' + hatch + key + '" width="8" height="8"><rect width="8" height="8" class="hb-hat2"></rect><path d="M-2 2L2 -2M0 8L8 0M6 10L10 6" class="hb-hat3"></path></pattern>'; defs.firstChild.setAttribute('patternUnits', 'userSpaceOnUse'); g.appendChild(defs);
      ids.forEach(function (i) { var p = document.createElementNS(NS, 'path'); p.setAttribute('class', 'hb-wash' + (L[i].end ? '' : ' open')); if (!L[i].end) p.style.fill = 'url(#' + hatch + key + ')'; g.appendChild(p); wash[i] = p; });
      line = document.createElementNS(NS, 'path'); line.setAttribute('class', 'hb-line'); g.appendChild(line); dot.className = 'hb-dot'; plot.appendChild(dot);
      function px(i) { return i / N * W; } function py(v) { return HT - v / top * HT; }
      function paint() {
        W = plot.clientWidth; HT = plot.clientHeight; if (!W) return; g.setAttribute('width', W); g.setAttribute('height', HT);
        var max = total(0) || 1; top = max * 1.06; var base = [], l = lit(), one = key === 'y' && s.pick && !s.out && ids.some(function (i) { return l.d.indexOf(i) >= 0; });
        for (var i = 0; i <= N; i++) base.push(0);
        ids.forEach(function (d, j) {
          var up = [], down = []; for (var i = 0; i <= N; i++) { down.unshift([px(i), py(base[i])]); base[i] += L[d].left[i] * f[j]; up.push([px(i), py(base[i])]); }
          wash[d].setAttribute('d', H.path(up.concat(down)) + 'Z'); wash[d].classList.toggle('lit', !!one && l.d.indexOf(d) >= 0); wash[d].classList.toggle('dim', !!one && l.d.indexOf(d) < 0);
        });
        line.setAttribute('d', H.path(base.map(function (v, i) { return [px(i), py(v)]; })));
        var step = [1e6, 5e5, 2e5, 1e5, 5e4, 2e4, 1e4, 5e3, 2e3, 1e3, 500, 200, 100, 50].filter(function (z) { return z * 1.9 < max; })[0] || 25, lines = '', v;
        var clear = total(Math.round(N * Math.max(0, 1 - 52 / W))); for (v = step; v < top * 0.97 && v < step * 3.5; v += step) if (v > clear) lines += '<span style="top:' + py(v).toFixed(1) + 'px"><b>' + H.mb(v) + '</b></span>';
        plot.querySelector('.hb-grid').innerHTML = lines;
        var y0 = +D.today.slice(0, 4), jan = 13 - +D.today.slice(5, 7), yrs = N / 12, gap = [1, 2, 3, 5].filter(function (z) { return yrs / z <= (W > 420 ? 6 : 4.4); })[0] || 5, ax = '<span style="left:0">Today</span>', yr;
        for (yr = 1; yr <= yrs + 1; yr++) { var xx = px(jan + (yr - 1) * 12); if ((y0 + yr) % gap === 0 && xx > 62 && xx <= W) ax += '<span class="c" style="left:' + Math.min(xx, W - 17).toFixed(1) + 'px">' + (y0 + yr) + '</span>'; }
        host.querySelector('.hb-ax').innerHTML = ax; show(at);
      }
      function show(i) {
        at = i; var k = i < 0 ? 0 : i, v = total(k), w = words(k, i < 0, N, total);
        host.querySelector('.hb-when').textContent = i <= 0 ? 'Today' : H.month(i); host.querySelector('.hb-rov').innerHTML = m(v); host.querySelector('.hb-row2').innerHTML = w;
        dot.style.transform = 'translate(' + px(k).toFixed(1) + 'px,' + py(v).toFixed(1) + 'px)'; plot.querySelector('.hb-cur').style.transform = 'translateX(' + px(k).toFixed(1) + 'px)'; plot.classList.toggle('reading', i > 0);
        host.querySelector('[data-y="-12"]').disabled = kept <= 0; host.querySelector('[data-y="12"]').disabled = kept >= N;
      }
      /* a tap or a button keeps the month; letting go of a slide goes back to the month that was kept */
      H.scrub(plot, N + 1, function (i, why) { if (why === 'tap') kept = i; show(i < 0 ? kept : i); }, function (i) { return (i ? H.month(i) : 'Today') + ', ' + spoken(total(i)) + ' owed'; });
      plot.setAttribute('aria-label', key === 'y' ? 'What is owed, month by month' : 'What is left on this loan, month by month');
      host.querySelectorAll('[data-y]').forEach(function (b) { b.addEventListener('click', function () { var n = Math.max(0, kept) + +b.getAttribute('data-y'); kept = n <= 0 ? -1 : Math.min(N, n); show(kept); }); });
      show(-1); paint(); return { paint: paint, keep: function (i) { kept = Math.min(N, i); show(kept); } };
    }

    /* ---------- the piece's story, always in the same place ---------- */
    function fact(t, v, wide) { return '<div' + (wide ? ' class="wide"' : '') + '><dt>' + t + '</dt><dd>' + v + '</dd></div>'; }
    function shares(ids, from) { /* "Akash 53%, Mashu 39%, Mani 8%" and "UK 55%, India 45%" */
      var v = {}, all = 0, src = from === 'd' ? L : R; ids.forEach(function (i) { WHO.forEach(function (w) { var x = src[i].v * (src[i].who[w] || 0) * (s.land && src[i].country !== s.land ? 0 : 1); v[w] = (v[w] || 0) + x; all += x; }); });
      return WHO.filter(function (w) { return v[w]; }).map(function (w) { return Math.round(v[w] / all * 100) === 100 ? w : w + ' ' + Math.round(v[w] / all * 100) + '%'; }).join(', ');
    }
    function lands(ids) { var a = aim(true), all = sum(ids.map(function (i) { return a.r[i]; })); return LAND.map(function (c) { return [c, sum(ids.map(function (i) { return R[i].country === c ? a.r[i] : 0; }))]; }).filter(function (x) { return x[1]; }).map(function (x) { return x[1] === all ? x[0] : x[0] + ' ' + Math.round(x[1] / all * 100) + '%'; }).join(', '); }
    function item(p, name, sub, val, sub2, dim) { return '<button type="button" class="hb-item' + (s.pick === p ? ' on' : '') + (dim ? ' dim' : '') + '" data-a="pick:' + p + '" aria-pressed="' + (s.pick === p) + '">' + sw(p.charAt(0) === 'd' ? tone_of(+p.slice(1)) : TONE[KINDS.indexOf(R[+p.slice(1)].kind)]) + '<span class="hb-in"><b>' + name + '</b><span>' + sub + '</span></span><span class="hb-iv"><b>' + val + '</b>' + (sub2 ? '<span>' + sub2 + '</span>' : '') + '</span></button>'; }
    function people(x) { return list(WHO.filter(function (w) { return x.who[w]; })); }
    function legend() {
      var a = aim(true);
      function cell(p) { var v = worth(p, a); return '<button type="button" class="hb-cell" data-a="pick:' + p + '"' + (v ? '' : ' disabled') + '>' + sw(p.charAt(0) === 'k' ? TONE[+p.slice(1)] : tone_of(+p.slice(1))) + '<span><b>' + short(name_of(p)) + '</b><span>' + (v ? m(v) : 'None') + '</span></span></button>'; }
      return '<div class="hb-legend"><h2 class="mp-hl">Touch any piece</h2><div class="hb-two"><div><span class="mp-over mp-ink2">' + (s.who ? s.who + ' owns' : 'We own') + '</span>' + KINDS.map(function (_, k) { return cell('k' + k); }).join('') + '</div><div><span class="mp-over mp-ink2">' + (s.who ? s.who + ' owes' : 'We owe') + '</span>'
        + (none || !sum(a.d) ? '<p class="hb-calm mp-sub">' + (none || !s.who ? 'Nothing is owed.' : s.who + ' owes nothing.') + '<br>No loan is on record.</p>' : LO.map(function (d) { return cell('d' + d); }).join('')) + '</div></div></div>';
    }
    function whose(head) {
      var hold = { who: s.who, land: s.land }, rows = WHO.map(function (w) { return ['who', w]; }).concat(LAND.map(function (c) { return ['land', c]; })).map(function (x) {
        s.who = x[0] === 'who' ? x[1] : ''; s.land = x[0] === 'land' ? x[1] : ''; var a = aim(); return { t: x[0], n: x[1], own: sum(a.r), owe: sum(a.d), on: hold[x[0]] === x[1] };
      }); s.who = hold.who; s.land = hold.land;
      var top = Math.max.apply(null, rows.map(function (r) { return r.own; }));
      function row(r) { return '<button type="button" class="hb-item hb-wr' + (r.on ? ' on' : '') + '" data-a="' + r.t + ':' + r.n + '" aria-pressed="' + r.on + '"><span class="hb-in"><b>' + r.n + '</b></span><span class="hb-mini" aria-hidden="true"><i style="width:' + (r.own / top * 100).toFixed(1) + '%"><u style="width:' + (r.own ? r.owe / r.own * 100 : 0).toFixed(1) + '%"></u></i></span><span class="hb-iv"><b>' + sm(r.own - r.owe) + '</b><span>' + (r.owe ? m(r.owe) + ' owed' : 'Nothing owed') + '</span></span></button>'; }
      return head + '<div class="hb-list"><span class="mp-over mp-ink2">By person</span>' + rows.slice(0, 3).map(row).join('') + '</div><div class="hb-list"><span class="mp-over mp-ink2">By country</span>' + rows.slice(3).map(row).join('') + '</div>';
    }
    function tell() {
      var p = s.pick, t = p.charAt(0), i = +p.slice(1), a = aim(true), l = lit(), c = l.core, own = sum(a.r), owe = sum(a.d), v = worth(p, a), h = '', loan = -1; charts.s = null;
      if (!p) { fill(story, legend() + whose('<div class="hb-wide"><h2 class="mp-hl">Whose it is, and where</h2><p class="mp-foot mp-ink2">Net worth of each. The solid part of a bar is owed.</p></div>'), 'all'); story.classList.add('rest'); return; }
      story.classList.remove('rest');
      var walk = pieces();
      function head(c) { return '<div class="hb-bar"><h2 class="mp-hl" tabindex="-1">' + (c ? sw(c) : '') + name_of(p) + '</h2><span class="hb-step">' + (t === 'n' || walk.length < 2 ? '' : '<button type="button" class="hb-ib" data-a="step:-1" aria-label="The piece before">' + LEFT + '</button><button type="button" class="hb-ib" data-a="step:1" aria-label="The next piece">' + RIGHT + '</button>') + '<button type="button" class="hb-ib" data-a="close" aria-label="Close ' + name_of(p) + '">' + CLOSE + '</button></span></div>'; }
      if (t === 'n') { fill(story, head('') + whose('<div class="hb-head"><span class="hb-fig">' + sm(sum(aim().r) - sum(aim().d)) + '</span><span class="mp-foot mp-ink2">What we own, less what we owe. The solid part of a bar is owed.</span></div>'), p); return; }
      var shown = t === 'd' ? pct(v, owe) + ' ' + owe_words() : pct(v, own) + ' ' + own_words(), col = t === 'k' ? TONE[i] : t === 'r' ? TONE[KINDS.indexOf(R[i].kind)] : tone_of(i);
      var link = l.tied.d.concat(l.tied.r), hint = t === 'k' ? (l.tied.d.length ? 'Its ' + (l.tied.d.length > 1 ? ['', '', 'two', 'three'][l.tied.d.length] + ' loans go' : 'loan goes') + ' with it' : '') : t === 'r' ? (l.tied.d.length ? 'Its ' + (L[l.tied.d[0]].name.indexOf('Mortgage') === 0 ? 'mortgage' : 'loan') + ' goes with it' : '') : l.tied.r.length ? 'The home goes with it' : '';
      h += head(col) + '<div class="hb-head"><div class="hb-figrow"><span class="hb-fig">' + m(v) + '</span><button type="button" class="hb-without" role="switch" aria-checked="' + s.out + '" aria-label="Without it' + (hint ? '. ' + hint : '') + '" data-a="out"><b>Without it</b><span class="hb-knob" aria-hidden="true"><i></i></span></button></div>'
        + '<div class="hb-figrow"><span class="mp-foot mp-ink2">' + shown + (t === 'd' ? (L[i].end ? '' : ', with no end date on record') : t === 'r' && R[i].note ? '. ' + upper(R[i].note) : '') + '</span><button type="button" class="mp-btn mp-btn-tinted mp-btn-small hb-open" data-a="open">Open in ' + (t === 'd' ? 'Debts' : 'Assets') + RIGHT + '</button></div></div>';
      if (s.out) {
        var goes = sum(l.r.map(function (r) { return a.r[r]; })), clears = sum(l.d.map(function (d) { return a.d[d]; })), gone = goes - clears;
        h += '<p class="hb-said"><b>' + (link.length ? (t === 'd' ? 'The home and its ' + (l.tied.r.length && L[i].name.indexOf('Mortgage') === 0 ? 'mortgage' : 'loan') + ' are out together.' : (t === 'k' ? 'The homes and their loans are out together.' : 'The home and its ' + (L[l.tied.d[0]].name.indexOf('Mortgage') === 0 ? 'mortgage' : 'loan') + ' are out together.')) : t === 'd' ? 'Only the loan is out.' : name_of(p) + (/s$/.test(name_of(p)) ? ' are out.' : ' is out.')) + '</b> '
          + (goes ? m(goes) + ' less owned' : '') + (goes && clears ? ', ' : '') + (clears ? m(clears) + ' less owed' : '') + ', so net worth is ' + m(gone) + (gone < 0 ? ' higher' : ' lower') + '.</p>';
      }
      var facts = '';
      if (t === 'd') {
        facts += fact('Rate', L[i].rate === null ? 'Not on record' : L[i].rate ? L[i].rate + '%' + (L[i].note ? ', ' + L[i].note : '') : 'No interest') + fact('Each month', L[i].pay === null ? 'Not on record' : m(L[i].pay * part(L[i]))) + fact('Last payment', L[i].end ? H.month(ENDS[i]) : 'Not on record') + fact('Whose', people(L[i]) + (s.who && L[i].who[s.who] < 1 ? ', half each' : ''));
        if (L[i].end) loan = i;
      } else {
        var due = sum(l.tied.d.map(function (d) { return a.d[d]; })), at = sum(c.r.map(function (r) { return R[r].at ? a.r[r] * R[r].at / R[r].v : 0; }));
        if (due) facts += fact('Owed on ' + (t === 'k' ? 'them' : 'it'), m(due)) + fact('Worth after ' + (l.tied.d.length > 1 ? 'the loans' : 'the loan'), sm(v - due));
        if (at) facts += fact('At maturity', m(at)) + fact('Still to come', m(at - v));
        if (!at && (t === 'r' ? R[i].kind : KINDS[i]) !== 'Property') facts += fact('Ready to spend', c.r.every(function (r) { return R[r].liquid; }) ? 'All of it' : 'Not yet');
        facts += fact('Whose', t === 'r' ? people(R[i]) + (Object.keys(R[i].who).length > 1 ? ', half each' : '') : shares(c.r, 'r')) + fact('Where', t === 'r' ? R[i].country : lands(c.r));
        if (t === 'r') facts += fact('Part of', '<button type="button" class="hb-link" data-a="pick:k' + KINDS.indexOf(R[i].kind) + '">' + R[i].kind + '</button>');
        if (t === 'r' && l.tied.d.length) { if (L[l.tied.d[0]].end) loan = l.tied.d[0]; }
      }
      if (!s.out) h += '<dl class="hb-facts">' + facts + '</dl>';
      if (loan >= 0 && !s.out) h += '<div class="hb-loan"><span class="mp-over mp-ink2">' + (t === 'r' ? 'What is left on ' + L[loan].name.replace('Mortgage', 'the mortgage').replace('Home loan', 'the home loan') : 'What is left, month by month') + '</span><div class="hb-chart"></div></div>';
      if (t === 'd' && !L[i].end) h += '<div class="hb-flat"><i></i><span class="mp-foot mp-ink2">It stays at ' + m(v) + ' until its terms are on record, so it is drawn flat.</span></div>';
      if (t === 'k') h += '<div class="hb-list"><span class="mp-over mp-ink2">' + c.r.filter(function (r) { return a.r[r] > 0; }).length + ' on record</span>' + c.r.filter(function (r) { return a.r[r] > 0; }).map(function (r) { return item('r' + r, R[r].name, (s.who ? '' : people(R[r]) + ' · ') + R[r].country + (s.who ? (R[r].who[s.who] < 1 ? ' · half' : '') : ''), m(a.r[r]), pct(a.r[r], v)); }).join('') + '</div>';
      else if (link.length) h += '<div class="hb-list"><span class="mp-over mp-ink2">' + (t === 'd' ? 'Borrowed for' : 'Its loan') + '</span>' + (t === 'd' ? l.tied.r.map(function (r) { return item('r' + r, R[r].name, people(R[r]) + ' · ' + R[r].country, m(a.r[r]), ''); }) : l.tied.d.map(function (d) { return item('d' + d, L[d].name, people(L[d]) + (L[d].end ? ' · ends ' + H.month(ENDS[d]) : ' · no end date'), m(a.d[d]), ''); })).join('') + '</div>';
      fill(story, h, p + (s.out ? 'o' : '') + s.who + s.land);
      if (loan >= 0 && !s.out) charts.s = chart('s', story.querySelector('.hb-chart'), [loan], function (k, rest, N, total) { return rest || !k ? 'Paid off in ' + H.month(N) + ', if every payment is made at today’s rate' : k >= N ? 'Paid off' : m(total(0) - total(k)) + ' of it paid by then'; });
    }
    function fill(card, html, key) {
      var had = card.contains(document.activeElement) ? document.activeElement.getAttribute('data-a') : null, moved = card.hb_key !== undefined && card.hb_key !== key;
      card.innerHTML = html; card.hb_key = key;
      if (had !== null) { var same = [].filter.call(card.querySelectorAll('[data-a]'), function (b) { return b.getAttribute('data-a') === had && !b.disabled; })[0] || card.querySelector('[tabindex="-1"]') || card.querySelector('button'); if (same) same.focus({ preventScroll: true }); }
      if (moved && !H.calm && card.animate) [].forEach.call(card.children, function (c) { c.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }); });
    }

    /* ---------- the quieter cards ---------- */
    function debts() {
      var a = aim(), ids = LO.filter(function (i) { return a.d[i] > 0; }).sort(function (x, y) { return (L[x].end ? 1 : 0) - (L[y].end ? 1 : 0) || ENDS[y] - ENDS[x]; });
      var ends = ids.filter(function (i) { return L[i].end; }), open = sum(ids.map(function (i) { return L[i].end ? 0 : a.d[i]; })), last = ends.length ? H.month(Math.max.apply(null, ends.map(function (i) { return ENDS[i]; }))) : '';
      charts.y = null;
      if (!ids.length) { years.innerHTML = '<h2 class="mp-hl">What ' + (s.who ? s.who + ' owes' : 'we owe') + ' over the years</h2><p class="hb-calm mp-sub">' + (s.out && !none ? 'Nothing is left to pay.' : s.who && !none ? s.who + ' owes nothing.' : 'Nothing is owed. The whole of what we own is ours.') + '</p>'; return; }
      years.innerHTML = '<h2 class="mp-hl">What ' + (s.who ? s.who + ' owes' : 'we owe') + ' over the years</h2>' + (ends.length ? '<div class="hb-chart"></div>' : '<div class="hb-flat"><i></i></div>')
        + '<ul class="hb-key">' + (ends.length ? '<li><i class="hb-sw cq"></i><span>' + m(sum(ends.map(function (i) { return a.d[i]; }))) + ' clears by ' + last + '</span></li>' : '') + (open ? '<li><i class="hb-sw co"></i><span>' + m(open) + ' has no end date on record</span></li>' : '') + '</ul>'
        + '<div class="hb-foot"><span class="mp-foot mp-ink2">If every payment is made and rates stay as they are.</span></div>';
      if (ends.length) charts.y = chart('y', years.querySelector('.hb-chart'), ids, function (k, rest) {
        if (rest || !k) return ids.length + (ids.length > 1 ? ' loans' : ' loan') + ' today';
        var gone = ends.filter(function (i) { return ENDS[i] <= k; }), still = ends.length - gone.length;
        return !still ? (open ? 'Every loan with an end date is paid off' : 'All paid off') : gone.length ? upper(list(gone.map(function (i) { return short(L[i].name).toLowerCase(); }).reverse())) + ' paid off' : 'All ' + ids.length + ' still running';
      });
    }
    var OF = { Fixed: 10, Post: 11, Bank: 12 };
    function pays() {
      var l = lit(), a = aim(), rows = D.maturing.map(function (x) { return { x: x, r: OF[x.name.split(/[ -]/)[0]] }; }).filter(function (o) { return a.r[o.r] > 0; }), any = s.pick && !s.out && rows.some(function (o) { return l.r.indexOf(o.r) >= 0; });
      next.innerHTML = '<div class="hb-ch"><h2 class="mp-hl">Paying out next</h2>' + (rows.length ? '<span class="mp-foot mp-ink2">' + m(sum(rows.map(function (o) { return o.x.gets; }))) + ' by ' + H.day(rows[rows.length - 1].x.day).replace(/^\d+ /, '') + '</span>' : '') + '</div>'
        + (rows.length ? '<div class="hb-list">' + rows.map(function (o) { return item('r' + o.r, H.day(o.x.day), o.x.name + (s.who ? '' : ' · ' + o.x.who), m(o.x.gets), m(o.x.gets - o.x.now) + ' more', any && l.r.indexOf(o.r) < 0).replace('aria-pressed', 'data-day="' + o.x.day + '" aria-pressed'); }).join('') + '</div>' : '<p class="hb-calm mp-sub">' + (s.out ? 'No deposit is left to pay out.' : 'No deposit here has a payout date.') + '</p>');
    }
    function largest() {
      var a = aim(), l = lit(), any = s.pick && s.pick !== 'net' && !s.out, own = sum(a.r), top = RO.slice().sort(function (x, y) { return a.r[y] - a.r[x]; }).filter(function (i) { return a.r[i] > 0; }).slice(0, 5), max = a.r[top[0]] || 1, some = any && top.some(function (i) { return l.r.indexOf(i) >= 0; });
      big.innerHTML = '<div class="hb-ch"><h2 class="mp-hl">Largest</h2><span class="mp-foot mp-ink2">' + pct(sum(top.map(function (i) { return a.r[i]; })), own) + ' ' + own_words() + '</span></div><div class="hb-list">' + top.map(function (i) {
        var t = TONE[KINDS.indexOf(R[i].kind)]; return '<button type="button" class="hb-item hb-lr' + (s.pick === 'r' + i ? ' on' : '') + (some && l.r.indexOf(i) < 0 ? ' dim' : '') + '" data-a="pick:r' + i + '" aria-pressed="' + (s.pick === 'r' + i) + '"><span class="hb-in"><b>' + R[i].name + '</b></span><span class="hb-iv"><b>' + m(a.r[i]) + '</b></span><i class="hb-lb" aria-hidden="true"><u class="' + t + '" style="width:' + (a.r[i] / max * 100).toFixed(1) + '%"></u></i></button>';
      }).join('') + '</div>';
    }

    /* ---------- one change, everything follows ---------- */
    function goal() { var a = aim(), w = aim(true); a.ghost = sum(w.r) - sum(a.r); return a; }
    function slide(ms) {
      var to = goal(), from = cur; cancelAnimationFrame(frame_id);
      moving = false; if (!from || H.calm || !ms) { cur = to; draw(); return; }
      if (JSON.stringify(from) === JSON.stringify(to)) { draw(); return; }
      var t0 = performance.now(), mix = function (x, y, e) { return x.map(function (v, i) { return v + (y[i] - v) * e; }); };
      (function go(t) { var k = Math.min(1, Math.max(0, (t - t0) / ms)), e = 1 - Math.pow(1 - k, 3); cur = k < 1 ? { r: mix(from.r, to.r, e), d: mix(from.d, to.d, e), ghost: from.ghost + (to.ghost - from.ghost) * e } : to; moving = k < 1; draw(); if (k < 1) frame_id = requestAnimationFrame(go); })(t0);
    }
    function sync(ms) { shade(); slide(ms); tell(); debts(); pays(); largest(); }
    function pick(p) { if (p && p !== 'net' && !worth(p, aim(true))) return; s.pick = p; s.out = false; }
    function act(a, low) {
      var c = a.indexOf(':'), verb = c < 0 ? a : a.slice(0, c), arg = c < 0 ? '' : a.slice(c + 1), ms = 320;
      if (verb === 'open') { var b = story.querySelector('.hb-open'); if (b) { clearTimeout(opened); b.classList.add('go'); opened = setTimeout(function () { b.classList.remove('go'); }, 700); } return; }
      if (verb === 'all') { s.who = s.land = s.pick = ''; s.out = false; }
      if (verb === 'close') pick('');
      if (verb === 'who' || verb === 'land') { var same = s[verb] === arg && arg; s.who = s.land = ''; if (!same) s[verb] = arg; if (s.pick && s.pick !== 'net' && !worth(s.pick, aim(true))) { s.pick = ''; s.out = false; } }
      if (verb === 'pick') pick(s.pick === arg && !s.out ? '' : arg);
      if (verb === 'step') { var w = pieces(), n = w.indexOf(s.pick) + +arg; pick(w[(n + w.length) % w.length]); }
      if (verb === 'out') s.out = !s.out;
      sync(ms);
      if (low && root.clientWidth < 900) reveal();
    }
    function reveal() { /* picked far down a phone's page: bring the bars and the story back into view */
      var pane = frame.querySelector('.scroll'), way = H.calm ? 'auto' : 'smooth';
      if (pane && frame.classList.contains('dev')) pane.scrollTo({ top: Math.max(0, bars.getBoundingClientRect().top - pane.getBoundingClientRect().top + pane.scrollTop - 24), behavior: way }); else bars.scrollIntoView({ block: 'center', inline: 'nearest', behavior: way });
    }
    root.addEventListener('click', function (e) {
      var b = e.target.closest('[data-a]'); if (!b || b.disabled) return; act(b.getAttribute('data-a'), big.contains(b) || next.contains(b));
    });

    /* the bars: a tap picks; a finger going sideways walks through the pieces; up or down scrolls the page */
    function under(e) {
      var r = bars.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, low = y > r.height / 2, k = root.clientWidth && r.width / bars.clientWidth || 1, best = '', far = 1e9; x /= k;
      if (spans.ghost && x >= spans.ghost[0]) return 'ghost';
      Object.keys(spans).forEach(function (p) {
        if (p === 'ghost' || p.charAt(0) === 'r' || (p.charAt(0) === 'k') === low) return;
        var a = spans[p], off = x < a[0] ? a[0] - x : x > a[0] + a[2] ? x - a[0] - a[2] : 0, score = a[2] < 12 ? Math.abs(x - a[0] - a[2] / 2) - 9 : off + 0.5;
        if (score < far) { far = score; best = p; }
      });
      return best;
    }
    var grip = null; bars.style.touchAction = 'pan-y';
    bars.addEventListener('pointerdown', function (e) { grip = { x: e.clientX, y: e.clientY, was: s.pick, live: false }; });
    bars.addEventListener('pointermove', function (e) {
      if (!grip) return; if (!grip.live) { if (Math.abs(e.clientX - grip.x) < 8 || Math.abs(e.clientX - grip.x) <= Math.abs(e.clientY - grip.y)) return; grip.live = true; try { bars.setPointerCapture(e.pointerId); } catch (_) { grip.live = true; } }
      var p = under(e); if (p && p !== 'ghost' && p !== s.pick) { pick(p); sync(0); }
    });
    bars.addEventListener('pointerup', function (e) {
      if (!grip) return; var g = grip; grip = null; if (g.live || Math.abs(e.clientX - g.x) > 8 || Math.abs(e.clientY - g.y) > 8) return;
      var p = under(e); if (p === 'ghost') { act('out'); return; } if (p) act('pick:' + p);
    });
    bars.addEventListener('pointercancel', function () { if (grip && grip.live) { pick(grip.was); sync(0); } grip = null; });

    /* Hide amounts works here too; what is read aloud is covered with it */
    [].forEach.call(frame.querySelectorAll('button[aria-label="Hide amounts"]'), function (b) { b.addEventListener('click', function () { var on = frame.classList.toggle('hide'); b.setAttribute('aria-pressed', on); sync(0); }); });

    (function () { /* the state a still frame starts in, matched against the records, never written into the page */
      var w = root.getAttribute('data-who'), p = root.getAttribute('data-pick'), at = parseInt(root.getAttribute('data-read') || '', 10);
      if (WHO.indexOf(w) >= 0) s.who = w; if (LAND.indexOf(w) >= 0) s.land = w;
      KINDS.forEach(function (k, i) { if (k === p) s.pick = 'k' + i; }); R.forEach(function (x, i) { if (x.name === p) s.pick = 'r' + i; }); L.forEach(function (x, i) { if (x.name === p) s.pick = 'd' + i; });
      s.out = !!s.pick && root.hasAttribute('data-out'); sync(0);
      if (at > 0) { var c = charts.s || charts.y; if (c) c.keep(at); }
    })();
    var wide = root.clientWidth; if (window.ResizeObserver) new ResizeObserver(function () { if (root.clientWidth === wide) return; wide = root.clientWidth; draw(); if (charts.s) charts.s.paint(); if (charts.y) charts.y.paint(); }).observe(root);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { Object.keys(el).forEach(function (k) { el[k].hb_w = 0; }); draw(); });
  }
})();
