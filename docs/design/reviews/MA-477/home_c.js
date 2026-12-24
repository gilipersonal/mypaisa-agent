/* MA-477 1c "Three figures, one chart" (hd-). Three figures are the tabs of one big picture; small tiles under it open in
   place. Every amount goes through HM.m or HM.mb, so Hide amounts covers it. Names are lower case (the canvas runtime). */
(function () {
  if (window.HD) return; window.HD = 1;
  var H = window.HM, D = H.d, m = H.m, mb = H.mb, LAST = 226;
  var KC = ['--mp-chart-line', '--mp-chart-2', '--mp-chart-4', '--mp-chart-5', '--mp-chart-3'], PC = ['--mp-chart-2', '--mp-chart-5', '--mp-chart-3'], CC = ['--mp-chart-2', '--mp-chart-4'];
  var KIND = D.kinds.map(function (k) { return k.k; });
  function sum(a, f) { return a.reduce(function (t, x) { return t + f(x); }, 0); }
  function pct(a, b) { return Math.round(100 * a / b) + '%'; }
  function by(a, f) { return a.slice().sort(function (x, y) { return f(y) - f(x); }); }
  function ends(d) { return H.month(d.left.indexOf(0)); }
  function ic(p) { return '<svg class="lc" viewbox="0 0 24 24" aria-hidden="true"><path d="' + p + '"></path></svg>'; }
  var LEFT = ic('m15 18-6-6 6-6'), RIGHT = ic('m9 18 6-6-6-6'), DOWN = ic('m6 9 6 6 6-6'), SHUT = ic('M18 6 6 18M6 6l12 12');
  var GO = '<svg class="lc hd-chev" viewbox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6"></path></svg>';
  function link(t, to) { return '<button type="button" class="hd-link" data-go="' + to + '">' + t + RIGHT + '</button>'; }
  var WHO = Object.keys(D.records.reduce(function (o, r) { Object.keys(r.who).forEach(function (w) { o[w] = 1; }); return o; }, {}));
  function held(w) { return sum(D.records, function (r) { return r.v * (r.who[w] || 0); }); }
  WHO = by(WHO, held);
  /* the three ways to split total wealth: each slice has a name, a worth, a colour and its records, largest first */
  var CUT = {
    kind: KIND.map(function (k, i) { return { n: k, v: D.kinds[i].v, c: KC[i], r: by(D.records.filter(function (r) { return r.kind === k; }), function (r) { return r.v; }).map(function (r) { return { n: r.name, s: r.note, v: r.v }; }) }; }),
    who: WHO.map(function (w, i) { return { n: w, v: held(w), c: PC[i], r: by(D.records.filter(function (r) { return r.who[w]; }), function (r) { return r.v * r.who[w]; }).map(function (r) { return { n: r.name, s: r.who[w] < 1 ? 'half of it' : r.kind, v: r.v * r.who[w] }; }) }; }),
    country: ['UK', 'India'].map(function (c, i) { var a = D.records.filter(function (r) { return r.country === c; }); return { n: c, v: sum(a, function (r) { return r.v; }), c: CC[i], r: by(a, function (r) { return r.v; }).map(function (r) { return { n: r.name, s: r.kind, v: r.v }; }) }; })
  };
  var GLYPH = [
    '<svg viewbox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="17" pathlength="100" stroke-dasharray="60 40" stroke-dashoffset="25"></circle><circle cx="24" cy="24" r="17" pathlength="100" stroke-dasharray="17 83" stroke-dashoffset="-40" class="hd-g2"></circle><circle cx="24" cy="24" r="17" pathlength="100" stroke-dasharray="10 90" stroke-dashoffset="-62" class="hd-g2"></circle></svg>',
    '<svg viewbox="0 0 48 48" aria-hidden="true"><path class="hd-gf" d="M5 11C15 14 32 24 43 37V42H5Z"></path><path d="M5 11C15 14 32 24 43 37"></path></svg>',
    '<svg viewbox="0 0 48 48" aria-hidden="true"><path d="M5 12H43"></path><path class="hd-g2" d="M33 24H43"></path><path d="M5 36H31"></path></svg>'
  ];

  H.ready('.hd', function (root, frame) {
    if (root.closest('x-dc')) { root.hm_on = 0; return; } /* the canvas has not drawn this yet: wait for its own copy */
    var debts = root.hasAttribute('data-none') ? [] : D.debts, own = D.own, owe = sum(debts, function (d) { return d.v; }), net = own - owe;
    var dated = debts.filter(function (d) { return d.end; }), open = debts.filter(function (d) { return !d.end; }), flat = sum(open, function (d) { return d.v; });
    function owed(i) { return sum(debts, function (d) { return d.left[i]; }); }
    var tab = +(root.dataset.tab || 0), cut = root.dataset.cut || 'kind', slice = 0, loan = -1, step = -1, when = 0;
    function q(s) { return root.querySelector(s); } function all(s) { return [].slice.call(root.querySelectorAll(s)); }
    function hidden() { return !!root.closest('.hide'); }
    function spoken(v) { return hidden() ? 'amount hidden' : H.full(v); }

    /* ---------- the headline ---------- */
    var names = ['Total wealth', 'Owed', 'Net worth'];
    var subs = [mb(own, 'INR') + '<span class="hd-rate">£1 = ₹' + D.rates.INR + ' today</span>', owe ? pct(owe, own) + ' of total wealth' : 'Nothing owed', owe ? 'After every loan' : 'All of it, no loans'];
    var tabs = [own, owe, net].map(function (v, i) {
      return '<button type="button" role="tab" class="hd-tab hd-tab' + i + '" data-i="' + i + '"><span class="hd-tl">' + names[i] + '</span><span class="hd-tv">' + m(v) + '</span><span class="hd-ts">' + subs[i] + '</span><span class="hd-gl">' + GLYPH[i] + '</span></button>';
    }).join('');

    /* page 1: what it is made of */
    var arcs = [0, 1, 2, 3, 4].map(function (i) { return '<circle class="hd-arc" data-i="' + i + '" cx="50" cy="50" r="40" pathlength="100"></circle>'; }).join('');
    var p0 = '<div class="hd-ph"><h2 class="hd-h">What it is made of</h2><div class="mp-seg hd-cut" role="group" aria-label="Split it by">' + [['kind', 'Kind'], ['who', 'Person'], ['country', 'Country']].map(function (x) { return '<button type="button" class="mp-seg-i" data-cut="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div></div>'
      + '<div class="hd-pie"><div class="hd-ring"><svg viewbox="0 0 100 100" aria-hidden="true">' + arcs + '</svg><div class="hd-mid"><span class="hd-mn"></span><span class="hd-mv"></span><span class="hd-mp"></span></div></div><div class="hd-leg"></div></div>';

    /* page 2: what is owed, month by month */
    var top = Math.max(owe * 1.04, 1), Y = function (v) { return 100 - 100 * v / top; };
    var ids = []; for (var i = 0; i <= LAST; i++) ids.push(i);
    function shape(hi, lo) { return H.path(ids.map(function (i) { return [i, Y(hi(i))]; }).concat(ids.slice().reverse().map(function (i) { return [i, Y(lo(i))]; }))) + 'Z'; }
    var order = open.concat(by(dated, function (d) { return d.v; })); /* bottom to top: the one with no end, then the longest */
    function under(k, i) { return sum(order.slice(0, k), function (d) { return d.left[i]; }); }
    function read_out(i) {
      var d = loan < 0 ? null : debts[loan], v = d ? d.left[Math.max(0, i)] : owed(Math.max(0, i)), t0 = d ? d.v : owe, nick = d ? d.name.split(',')[0] : '', a, b;
      if (i <= 0) { a = (d ? nick : 'Owed') + ', today'; b = d ? (d.end ? 'Ends ' + ends(d) : 'No end date on record') : pct(owe, own) + ' of total wealth is borrowed'; }
      else { a = (d ? nick + ', ' : 'Owed in ') + H.month(i); b = d && !d.end ? 'No end date, so it stays' : d && !v ? 'Paid off in ' + ends(d) : m(t0 - v) + ' paid off by then'; }
      return [a, v, b];
    }
    var ticks = [2030, 2035, 2040].map(function (y) { return '<span class="hd-x' + y % 100 + '" style="left:' + ((y - 2027) * 12 + 1) / LAST * 100 + '%">' + y + '</span>'; }).join('');
    var p1 = owe ? '<div class="hd-ph hd-rd"><div class="hd-read"><span class="hd-ra"></span><span class="hd-rv"></span><span class="hd-rb"></span></div><div class="hd-yr" role="group" aria-label="Move by a year"><button type="button" class="hd-yb" data-y="-12" aria-label="A year earlier">' + LEFT + '</button><span aria-hidden="true">Year</span><button type="button" class="hd-yb" data-y="12" aria-label="A year later">' + RIGHT + '</button></div></div>'
      + '<div class="hd-plot" aria-label="What is owed, month by month"><i class="hd-grid" style="top:' + Y(300000) + '%"><b>' + mb(300000) + '</b></i><i class="hd-grid" style="top:' + Y(150000) + '%"><b>' + mb(150000) + '</b></i>'
      + '<svg viewbox="0 0 226 100" preserveaspectratio="none" aria-hidden="true"><path class="hd-area" d="' + shape(owed, function () { return flat; }) + '"></path><path class="hd-lit" d=""></path><path class="hd-line" d="' + H.path(ids.map(function (i) { return [i, Y(owed(i))]; })) + '"></path><path class="hd-litl" d=""></path></svg>'
      + '<div class="hd-flat" style="height:' + (100 - Y(flat)) + '%"><span>' + m(flat) + ' has no end date on record</span></div>'
      + dated.map(function (d) { var e = d.left.indexOf(0); return '<i class="hd-end" data-d="' + debts.indexOf(d) + '" style="left:' + e / LAST * 100 + '%;top:' + Y(owed(e)) + '%"></i>'; }).join('')
      + '<i class="hd-tip"></i><i class="hd-cur"></i><i class="hd-dot"></i></div><div class="hd-x" aria-hidden="true"><span class="hd-x0">Today</span>' + ticks + '<span class="hd-x1">Oct 2045</span></div>'
      + '<p class="hd-foot"><i></i>The four with an end date clear by Oct 2045</p>'
      : '<div class="hd-none"><span class="hd-nring">' + ic('M20 6 9 17l-5-5') + '</span><b>Nothing owed</b><span>Everything you own is yours. A loan you record shows here, month by month, to the day it ends.</span></div>';

    /* page 3: own, less each loan, is net worth */
    var line = by(debts, function (d) { return d.v; });
    function bar(k) { return '<span class="hd-bar"><i class="' + k + '"></i></span>'; }
    var stack = '<span class="hd-bar">' + (function () { var at = 0; return CUT.kind.map(function (k) { var s = '<i style="background:var(' + k.c + ');transform:translateX(' + at / own * 100 + '%) scaleX(' + (k.v / own - 0.004) + ')"></i>'; at += k.v; return s; }).join(''); })() + '</span>';
    var p2 = '<div class="hd-ph"><p class="hd-after" role="status"></p></div><div class="hd-steps"><button type="button" class="hd-st" data-i="0"><span class="hd-sn">Total wealth</span><span class="hd-sv">' + m(own) + '</span>' + stack + '</button>'
      + line.map(function (d, i) { return '<button type="button" class="hd-st" data-i="' + (i + 1) + '"><span class="hd-sn">' + d.name + '</span><span class="hd-sv"></span>' + bar('hd-b-owe') + '</button>'; }).join('')
      + '<button type="button" class="hd-st hd-st-net" data-i="' + (line.length + 1) + '"><span class="hd-sn">Net worth</span><span class="hd-sv"></span>' + bar('hd-b-net') + '</button></div>';

    var years = [[0, 'Today'], [60, '2031'], [120, '2036'], [226, '2045']];
    var l1 = debts.length ? '<h3 class="hd-h hd-h3">Loan by loan</h3><div class="hd-loans">' + debts.map(function (d, i) { return '<button type="button" class="hd-loan" aria-pressed="false" data-i="' + i + '"><span class="hd-ln">' + d.name + '</span><span class="hd-lv">' + m(d.v) + '</span><span class="hd-ls">' + (d.end ? 'Ends ' + ends(d) : 'No end date') + '</span></button>'; }).join('') + '</div><div class="hd-links">' + link('Open Debts', 'Debts') + '<span class="hd-lone"></span></div>' : '';
    var l2 = debts.length ? '<h3 class="hd-h hd-h3">As the loans are paid</h3><div class="mp-seg hd-when" role="group" aria-label="Look at">' + years.map(function (y) { return '<button type="button" class="mp-seg-i" data-w="' + y[0] + '">' + y[1] + '</button>'; }).join('') + '</div><div class="hd-then" role="status"><span class="hd-ra hd-wa"></span><span class="hd-rv hd-wv"></span><span class="hd-rb hd-wb"></span></div><ul class="hd-pays">' + dated.slice().sort(function (a, b) { return a.left.indexOf(0) - b.left.indexOf(0); }).map(function (d) { return '<li data-e="' + d.left.indexOf(0) + '"><i></i><span>' + d.name + '</span>' + ends(d) + '</li>'; }).join('') + '</ul><p class="hd-sm">A sum, not a promise: what you own is held at today’s value and every payment is made on time.' + (open.length ? ' The family loan has no end date, so it stays.' : '') + '</p>'
      : '<p class="hd-sm">With nothing owed, net worth is all of your total wealth.</p>';

    /* ---------- the tiles ---------- */
    var liquid = by(D.records.filter(function (r) { return r.liquid; }), function (r) { return r.v; }), grow = by(D.records.filter(function (r) { return r.at; }), function (r) { return r.at - r.v; });
    function bits(a) { return '<span class="hd-split">' + a.map(function (x) { return '<i style="flex:' + x[0] + ' 1 0;background:' + x[1] + '"></i>'; }).join('') + '</span>'; }
    function cols(a) { var t = a[0][0]; return '<span class="hd-cols">' + a.map(function (x) { return '<i style="height:' + Math.max(8, x[0] / t * 100) + '%;background:' + x[1] + '"></i>'; }).join('') + '</span>'; }
    function col_of(r) { return 'var(' + KC[KIND.indexOf(r.kind)] + ')'; }
    function item(n, v, s, b) { return '<li><span class="hd-in">' + n + '</span><span class="hd-iv">' + v + '</span><span class="hd-is">' + s + '</span>' + (b || '') + '</li>'; }
    function gauge(a) { return '<span class="hd-ga">' + a.filter(function (x) { return x[0] > 0; }).map(function (x) { return '<i style="width:' + x[0] * 100 + '%;' + x[1] + '"></i>'; }).join('') + '</span>'; }
    function fill(c) { return 'background:' + c; } var GHOST = 'background:repeating-linear-gradient(135deg,var(--mp-chart-5) 0 2px,transparent 2px 5px);box-shadow:inset 0 0 0 1.5px var(--mp-chart-5)';
    var pays = D.maturing, d0 = Date.parse(D.today), d1 = Date.parse(pays[pays.length - 1].day), big = by(D.records, function (r) { return r.v; }).slice(0, 6), most = Math.max.apply(0, grow.map(function (r) { return r.at; }));
    function own_owe(name, o, w, c) { return item(name, m(o - w), 'Own ' + m(o) + (w ? ', owe ' + m(w) : ', owes nothing'), gauge([[(o - w) / own, fill(c)], [w / own, 'background:color-mix(in srgb,var(--mp-down-quiet) 22%,transparent);box-shadow:inset 0 0 0 1.5px var(--mp-down-quiet)']])); }
    var cash = sum(liquid.filter(function (r) { return r.kind === 'Cash'; }), function (r) { return r.v; });
    var T = [
      { t: 'Ready to spend', v: m(D.liquid), s: 'cash and investments', p: bits([[D.liquid - cash, 'var(--mp-chart-4)'], [cash, 'var(--mp-chart-3)']]), n: 3, lead: pct(D.liquid, own) + ' of total wealth. The rest is in property, pensions and deposits.', go: 'Assets',
        d: liquid.map(function (r) { return item(r.name, m(r.v), r.kind + ', ' + r.country, gauge([[r.v / liquid[0].v, fill(col_of(r))]])); }).join('') },
      { t: 'Still to come', v: m(D.at_maturity - own), s: 'as deposits mature', p: '<span class="hd-split"><i style="flex:' + sum(grow, function (r) { return r.v; }) + ' 1 0;background:var(--mp-chart-5)"></i><i style="flex:' + (D.at_maturity - own) + ' 1 0;' + GHOST + '"></i></span>', n: 3, lead: 'Total wealth at maturity: ' + m(D.at_maturity) + ', with everything else at today’s value.', go: 'Deposits',
        d: grow.map(function (r) { return item(r.name, '+' + m(r.at - r.v), m(r.v) + ' now, ' + m(r.at) + ' at maturity', gauge([[r.v / most, fill('var(--mp-chart-5)')], [(r.at - r.v) / most, GHOST]])); }).join('') },
      { t: 'Paying out next', v: m(pays[0].gets), s: H.day(pays[0].day), p: '<span class="hd-line5">' + pays.map(function (p, i) { return '<i class="' + (i ? '' : 'hd-nx') + '" style="left:' + (Date.parse(p.day) - d0) / (d1 - d0) * 100 + '%"></i>'; }).join('') + '</span>', n: 5, lead: 'Five deposits pay out ' + m(sum(pays, function (p) { return p.gets; })) + ' by ' + H.day(pays[pays.length - 1].day) + '.', go: 'Deposits', c: 'hd-time',
        d: pays.map(function (p) { return item('<b>' + H.day(p.day) + '</b>' + p.name, m(p.gets), p.who + ', +' + m(p.gets - p.now) + ' on today'); }).join('') },
      { t: 'Whose it is', v: pct(CUT.who[0].v, own), s: CUT.who[0].n + ' holds the most', p: bits(CUT.who.map(function (w) { return [w.v, 'var(' + w.c + ')']; })), n: 3, lead: 'What each owns, less what each owes. Shared records count half each.', go: 'Assets',
        d: CUT.who.map(function (w) { return own_owe(w.n, w.v, sum(debts, function (d) { return d.v * (d.who[w.n] || 0); }), 'var(' + w.c + ')'); }).join('') },
      { t: 'By country', v: pct(CUT.country[0].v, own), s: 'in the UK', p: bits(CUT.country.map(function (w) { return [w.v, 'var(' + w.c + ')']; })), n: 2, lead: 'What is owned in each, less what is owed there.', go: 'Assets',
        d: CUT.country.map(function (w) { return own_owe(w.n, w.v, sum(debts, function (d) { return d.country === w.n ? d.v : 0; }), 'var(' + w.c + ')'); }).join('') },
      { t: 'Largest', v: m(big[0].v), s: big[0].name, p: cols(big.map(function (r) { return [r.v, col_of(r)]; })), n: 3, lead: 'The six largest records make up ' + pct(sum(big, function (r) { return r.v; }), own) + ' of total wealth.', go: 'Assets',
        d: big.map(function (r) { return item(r.name, m(r.v), pct(r.v, own) + ' of total wealth', gauge([[r.v / big[0].v, fill(col_of(r))]])); }).join('') }
    ];
    var tiles = T.map(function (t, i) {
      return '<section class="hd-tile' + (t.c ? ' ' + t.c : '') + '" data-i="' + i + '"><button type="button" class="hd-face" aria-expanded="false"><span class="hd-ft">' + t.t + '</span><span class="hd-fv">' + t.v + '</span><span class="hd-fs">' + t.s + '</span><span class="hd-pic" aria-hidden="true">' + t.p + '</span><span class="hd-tog">' + DOWN + SHUT + '</span></button><div class="hd-det" hidden><p class="hd-lead">' + t.lead + '</p><ul class="hd-list" style="--n:' + t.n + '">' + t.d + '</ul><div class="hd-links">' + link('Open ' + t.go, t.go) + '<button type="button" class="hd-link hd-close">Close</button></div></div></section>';
    }).join('');

    /* Hide amounts covers what is read aloud too: while hidden, every amount leaves the spoken page */
    function hush() { all('.m').forEach(function (x) { if (hidden()) x.setAttribute('aria-hidden', 'true'); else x.removeAttribute('aria-hidden'); }); }
    new MutationObserver(hush).observe(root, { childList: true, subtree: true });

    root.innerHTML = '<section class="mp-hero hd-hero" aria-label="Your money today"><div class="hd-in3"><div class="hd-tabs" role="tablist" aria-label="Pick a figure to see its picture">' + tabs + '</div><div class="hd-card"><div class="hd-body"><div class="hd-pager" data-pager>' + [p0, p1, p2].map(function (p, i) { return '<div class="hd-page hd-p' + i + '" role="tabpanel" aria-label="' + names[i] + '">' + p + '</div>'; }).join('') + '</div>'
      + '<div class="hd-dots">' + names.map(function (n, i) { return '<button type="button" class="hd-d" data-i="' + i + '" aria-label="Show ' + n + '"></button>'; }).join('') + '</div><div class="hd-un hd-l0"></div><div class="hd-un hd-l1">' + l1 + '</div><div class="hd-un hd-l2">' + l2 + '</div></div></div></div></section><div class="hd-tiles">' + tiles + '</div><div class="hd-toast" role="status"></div>';

    var pager = q('.hd-pager'), pages = all('.hd-page'), unders = all('.hd-un'), going = false, settle = 0;
    function paged() { return getComputedStyle(pager).display !== 'contents'; }
    function show() {
      all('.hd-tab').forEach(function (b, i) { b.setAttribute('aria-selected', i === tab); b.tabIndex = i === tab ? 0 : -1; });
      all('.hd-d').forEach(function (b, i) { b.classList.toggle('on', i === tab); if (i === tab) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
      pages.concat(unders).forEach(function (p, i) { p.classList.toggle('on', i % 3 === tab); p.inert = i % 3 !== tab; });
    }
    /* a tab or a dot scrolls the pager with snapping off (Safari fights a scripted scroll while it is on); once still, snapping is back */
    function snap(on) { pager.style.scrollSnapType = on ? '' : 'none'; }
    function rest() { if (!paged()) return; if (going) { going = false; pager.scrollLeft = tab * pager.clientWidth; snap(true); } else take(); }
    function wait(t) { clearTimeout(settle); settle = setTimeout(rest, t); }
    function to_page(smooth) { if (!paged()) return; going = true; snap(false); pager.scrollTo({ left: tab * pager.clientWidth, behavior: smooth && !H.calm ? 'smooth' : 'instant' }); wait(smooth ? 260 : 60); }
    function go(i) { i = Math.max(0, Math.min(2, i)); if (i === tab) return; tab = i; show(); to_page(true); }
    function take() { var w = pager.clientWidth, i = w ? Math.round(pager.scrollLeft / w) : tab; if (i !== tab) { tab = i; show(); } }
    pager.addEventListener('scroll', function () { if (!paged()) return; if (!going) take(); wait(130); }, { passive: true });
    pager.addEventListener('touchstart', function () { if (going) { going = false; snap(true); } }, { passive: true });
    new ResizeObserver(function () { to_page(false); }).observe(q('.hd-card'));
    q('.hd-tabs').addEventListener('click', function (e) { var b = e.target.closest('.hd-tab'); if (b) go(+b.dataset.i); });
    q('.hd-tabs').addEventListener('keydown', function (e) { var n = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!n) return; e.preventDefault(); go((tab + n + 3) % 3); all('.hd-tab')[tab].focus(); });
    q('.hd-dots').addEventListener('click', function (e) { var b = e.target.closest('.hd-d'); if (b) go(+b.dataset.i); });
    /* a swipe that starts anywhere on the white card but the plot turns the page; inside the pager a finger scrolls it for real */
    var from = null, swiped = 0, card = q('.hd-card');
    card.addEventListener('pointerdown', function (e) { from = null; if (!paged() || e.target.closest('.hd-plot') || (e.pointerType !== 'mouse' && e.target.closest('.hd-pager'))) return; from = [e.clientX, e.clientY]; });
    window.addEventListener('pointerup', function (e) { if (!from) return; var x = e.clientX - from[0], y = e.clientY - from[1]; from = null; if (Math.abs(x) > 44 && Math.abs(x) > 1.5 * Math.abs(y)) { swiped = performance.now(); go(tab + (x < 0 ? 1 : -1)); } });
    window.addEventListener('pointercancel', function () { from = null; });
    card.addEventListener('click', function (e) { if (performance.now() - swiped < 60) { e.stopPropagation(); e.preventDefault(); } }, true);

    /* ---------- page 1 ---------- */
    var arcs_el = all('.hd-arc'), was = own;
    function mid(i, by_tap) {
      var s = CUT[cut][i], el = q('.hd-mv'); q('.hd-mn').textContent = s.n; q('.hd-mp').textContent = pct(s.v, own);
      if (by_tap) H.roll(el, was, s.v, function (v) { return mb(v); }, 260); else { if (el.hm_stop) el.hm_stop(); el.innerHTML = mb(s.v); } was = s.v;
      arcs_el.forEach(function (a, k) { a.classList.toggle('on', k === i); }); all('.hd-lr').forEach(function (r, k) { r.classList.toggle('on', k === i); });
    }
    function records() {
      var s = CUT[cut][slice], n = s.r.length;
      q('.hd-l0').innerHTML = '<h3 class="hd-h hd-h3"><i style="background:var(' + s.c + ')"></i>' + s.n + '<span>' + n + ' records</span></h3><div class="hd-recs">' + s.r.slice(0, 4).map(function (r) { return '<button type="button" class="hd-rec" data-go="' + r.n + '"><span class="hd-ln">' + r.n + '</span><span class="hd-lv">' + m(r.v) + '</span><span class="hd-ls">' + r.s + '</span>' + GO + '</button>'; }).join('') + '</div><div class="hd-links">' + link(n > 4 ? 'All ' + n + ' in Assets' : 'Open Assets', 'Assets') + '</div>';
      if (!H.calm) q('.hd-recs').animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'ease-out' });
    }
    function pick(i) { slice = i; mid(i, true); all('.hd-lr').forEach(function (r, k) { r.setAttribute('aria-pressed', k === i); }); records(); }
    function split(c) {
      cut = c; var a = CUT[c], at = 0;
      all('[data-cut]').forEach(function (b) { var y = b.dataset.cut === c; b.classList.toggle('on', y); b.setAttribute('aria-pressed', y); });
      arcs_el.forEach(function (el, i) { var s = a[i], p = s ? s.v / own * 100 : 0, w = Math.max(0, p - 1.2); el.style.strokeDasharray = w + ' ' + (100 - w); el.style.strokeDashoffset = -(at + 0.6); el.style.opacity = s ? 1 : 0; el.style.pointerEvents = s ? '' : 'none'; if (s) el.style.stroke = 'var(' + s.c + ')'; at += p; });
      q('.hd-leg').innerHTML = a.map(function (s, i) { return '<button type="button" class="hd-lr" data-i="' + i + '"><i style="background:var(' + s.c + ')"></i><span>' + s.n + '</span>' + mb(s.v) + '</button>'; }).join('');
      pick(0);
    }
    q('.hd-cut').addEventListener('click', function (e) { var b = e.target.closest('[data-cut]'); if (b && b.dataset.cut !== cut) split(b.dataset.cut); });
    var pie = q('.hd-pie');
    pie.addEventListener('click', function (e) { var b = e.target.closest('[data-i]'); if (b) pick(+b.dataset.i); });
    pie.addEventListener('pointerover', function (e) { if (e.pointerType !== 'mouse') return; var b = e.target.closest('[data-i]'); mid(b ? +b.dataset.i : slice); });
    pie.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') mid(slice); });
    split(cut);

    /* ---------- page 2 ---------- */
    var retell = function () { hush(); };
    if (owe) {
      var plot = q('.hd-plot'), cur = q('.hd-cur'), dot = q('.hd-dot'), tip = q('.hd-tip'), big_el = q('.hd-p1 .hd-rv'), held_v = owe, seen = -1, base = -1, by_tap = false, tapped_at = 0;
      function paint(i, slow) {
        var r = read_out(i), k = Math.max(0, i), d = loan < 0 ? null : debts[loan]; seen = i;
        q('.hd-ra').textContent = r[0]; q('.hd-rb').innerHTML = r[2];
        if (slow) H.roll(big_el, held_v, r[1], function (v) { return m(v); }, 240); else { if (big_el.hm_stop) big_el.hm_stop(); big_el.innerHTML = m(r[1]); }
        held_v = r[1]; plot.classList.toggle('on', i >= 0);
        cur.style.left = dot.style.left = k / LAST * 100 + '%'; dot.style.top = (d ? Y(under(order.indexOf(d), k) + d.left[k]) : Y(owed(k))) + '%';
        q('[data-y="-12"]').disabled = i <= 0; q('[data-y="12"]').disabled = i >= LAST;
      }
      /* a finger reading: figures follow with no roll. A plain tap leaves the line where it was put, so nobody has to hold it */
      var sc = H.scrub(plot, LAST + 1, function (i, why) {
        if (why === 'tap') { tapped_at = performance.now(); paint(i, false); return; }
        if (why === 'end' && performance.now() - tapped_at < 30) return;
        paint(i, by_tap);
      }, function (i) { var r = read_out(i); return r[0] + ': ' + spoken(r[1]); }, 12);
      function put(i) { by_tap = true; sc.set(i); by_tap = false; if (seen !== i) paint(i, true); }
      all('.hd-yb').forEach(function (b) {
        b.addEventListener('pointerdown', function () { base = seen; });
        b.addEventListener('click', function () { var to = Math.max(0, base >= 0 ? base : seen) + +b.dataset.y; base = -1; put(to <= 0 ? -1 : Math.min(LAST, to)); });
      });
      function light(i) {
        loan = i === loan ? -1 : i; var d = loan < 0 ? null : debts[loan], k = d ? order.indexOf(d) : 0, e = d && d.end ? d.left.indexOf(0) : LAST;
        if (seen > e) { sc.set(-1); seen = -1; } /* the marker never stands past the end of the loan just picked */
        plot.classList.toggle('lit', !!d); all('.hd-loan').forEach(function (b, j) { b.classList.toggle('on', j === loan); b.setAttribute('aria-pressed', j === loan); });
        all('.hd-end').forEach(function (x) { x.classList.toggle('on', +x.dataset.d === loan); });
        if (d) {
          var some = ids.slice(0, e + 1), up = some.map(function (i) { return [i, Y(under(k, i) + d.left[i])]; });
          q('.hd-lit').setAttribute('d', H.path(up.concat(some.slice().reverse().map(function (i) { return [i, Y(under(k, i))]; }))) + 'Z'); q('.hd-litl').setAttribute('d', H.path(up));
        }
        tip.textContent = d && d.end && e < 60 ? 'Ends ' + ends(d) : ''; tip.style.left = e / LAST * 100 + '%'; tip.style.top = Y(owed(e)) + '%';
        q('.hd-lone').innerHTML = d ? link('Open ' + d.name.split(',')[0].toLowerCase(), d.name) : '';
        paint(seen, true); retell();
      }
      retell = function () { hush(); var r = read_out(seen); plot.setAttribute('aria-valuetext', r[0] + ': ' + spoken(r[1])); };
      q('.hd-loans').addEventListener('click', function (e) { var b = e.target.closest('.hd-loan'); if (b) light(+b.dataset.i); });
      paint(-1); if (root.dataset.loan) light(+root.dataset.loan);
      if (root.dataset.at) sc.set(+root.dataset.at);
    }

    /* ---------- page 3 ---------- */
    var net_was = net;
    function steps() {
      var run = own; all('.hd-st').forEach(function (b, i) {
        var d = line[i - 1], v = i === 0 ? own : d ? d.left[when] : own - owed(when), a = i === 0 || !d ? 0 : run - v, el = b.querySelector('.hd-bar i'); if (d) run -= v;
        if (i) { b.querySelector('.hd-sv').innerHTML = d ? (v ? '−' + m(v) : 'Paid off') : m(v); el.style.transform = 'translateX(' + a / own * 100 + '%) scaleX(' + (v ? Math.max(0.008, v / own) : 0) + ')'; }
        b.classList.toggle('on', i === step); b.setAttribute('aria-pressed', i === step);
      });
      var after = own; line.slice(0, step).forEach(function (d) { after -= d.left[when]; });
      var d = line[step - 1], word = when ? ', ' + H.month(when) : '';
      q('.hd-after').innerHTML = step < 0 ? (debts.length ? 'What you own, less each loan' + word : 'What you own, with no loans') : step === 0 ? 'All you own, at today’s value' : d ? (d.left[when] ? m(after) + ' left after the ' + d.name.split(',')[0].toLowerCase() : d.name.split(',')[0] + ' is paid off by then') : pct(own - owed(when), own) + ' of total wealth is clear of loans';
      if (!debts.length) return;
      all('[data-w]').forEach(function (b) { var y = +b.dataset.w === when; b.classList.toggle('on', y); b.setAttribute('aria-pressed', y); });
      all('[data-e]').forEach(function (l) { l.classList.toggle('on', +l.dataset.e <= when); });
      var n = own - owed(when); q('.hd-wa').textContent = when ? 'Net worth in ' + H.month(when) : 'Net worth today'; H.roll(q('.hd-wv'), net_was, n, function (v) { return m(v); }, 300); net_was = n;
      q('.hd-wb').innerHTML = when ? m(n - net) + ' more than today' : 'Pick a year to see it rise';
    }
    q('.hd-steps').addEventListener('click', function (e) { var b = e.target.closest('.hd-st'); if (b) { step = +b.dataset.i === step ? -1 : +b.dataset.i; steps(); } });
    if (debts.length) q('.hd-when').addEventListener('click', function (e) { var b = e.target.closest('[data-w]'); if (b) { when = +b.dataset.w; steps(); } });
    steps();

    /* ---------- the tiles: one opens in place, over its own row; the rest move down ---------- */
    var grid = q('.hd-tiles'), tl = all('.hd-tile'), which = -1;
    function lay() { var c = getComputedStyle(grid).gridTemplateColumns.split(' ').length; tl.forEach(function (t, i) { t.style.order = i === which ? Math.floor(i / c) * c * 2 - 1 : i * 2; }); }
    function toggle(i, still) {
      var old = tl.map(function (t) { return t.getBoundingClientRect(); }), tapped = tl[i]; which = which === i ? -1 : i;
      tl.forEach(function (t, k) { var y = k === which; t.classList.toggle('open', y); t.querySelector('.hd-det').hidden = !y; t.querySelector('.hd-face').setAttribute('aria-expanded', y); });
      grid.classList.toggle('has-open', which >= 0); lay(); if (still) return;
      /* what was tapped stays under the finger, even when a tile above it has just closed */
      var move = tapped.getBoundingClientRect().top - old[i].top, page = root.closest('.scroll') || document.scrollingElement; if (Math.abs(move) > 1) page.scrollTop += move;
      if (H.calm) return;
      tl.forEach(function (t, k) { var r = t.getBoundingClientRect(), x = old[k].left - r.left, y = old[k].top - r.top; if (k !== which && (x || y)) t.animate([{ transform: 'translate(' + x + 'px,' + y + 'px)' }, { transform: 'none' }], { duration: 300, easing: 'cubic-bezier(0.22,1,0.36,1)' }); });
      if (which >= 0) tl[which].querySelector('.hd-det').animate([{ opacity: 0, transform: 'translateY(-10px)' }, { opacity: 1, transform: 'none' }], { duration: 280, easing: 'cubic-bezier(0.22,1,0.36,1)' });
    }
    grid.addEventListener('click', function (e) { var t = e.target.closest('.hd-tile'); if (!t || !(e.target.closest('.hd-face') || e.target.closest('.hd-close'))) return; toggle(+t.dataset.i); if (e.target.closest('.hd-close')) t.querySelector('.hd-face').focus({ preventScroll: true }); });
    grid.addEventListener('keydown', function (e) { if (e.key === 'Escape' && which >= 0) { var f = tl[which].querySelector('.hd-face'); toggle(which); f.focus({ preventScroll: true }); } });
    new ResizeObserver(lay).observe(grid); if (root.dataset.open) toggle(+root.dataset.open, true); else lay();

    /* on this board an Open button only says where it goes */
    var toast = q('.hd-toast'), gone = 0;
    root.addEventListener('click', function (e) { var b = e.target.closest('[data-go]'); if (!b) return; toast.textContent = 'Opens ' + b.dataset.go; toast.style.top = b.getBoundingClientRect().top - root.getBoundingClientRect().top - 40 + 'px'; toast.classList.add('on'); clearTimeout(gone); gone = setTimeout(function () { toast.classList.remove('on'); }, 1400); });
    var hide = frame.querySelector('[aria-label="Hide amounts"]'); if (hide) hide.addEventListener('click', function () { hide.setAttribute('aria-pressed', frame.classList.toggle('hide')); retell(); });
    show(); to_page(false); retell();
  });
})();
