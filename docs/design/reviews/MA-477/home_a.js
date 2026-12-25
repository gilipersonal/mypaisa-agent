/* MA-477 option 1a, "Pick a month": the line of what is owed is the page's one control. */
(function () {
  var KIT = window.HM, COL = { Property: 'ka', Pensions: 'kb', Investments: 'kc', Deposits: 'kd', Cash: 'ke' }, CCY = ['GBP', 'INR', 'USD', 'EUR'];
  function ico(d, c) { return '<svg class="lc lc-s' + (c ? ' ' + c : '') + '" view' + 'Box="0 0 24 24" aria-hidden="true"><path d="' + d + '"></path></svg>'; }
  var CHEV = ico('m9 18 6-6-6-6'), PREV = ico('m15 18-6-6 6-6'), TICK = ico('M20 6 9 17l-5-5');
  /* whole percentages that add up to 100 */
  function shares(vs, whole) {
    var raw = vs.map(function (v) { return whole ? v / whole * 100 : 0; }), out = raw.map(Math.floor), left = Math.round(raw.reduce(function (a, b) { return a + b; }, 0)) - out.reduce(function (a, b) { return a + b; }, 0);
    raw.map(function (x, n) { return [x - out[n], n]; }).sort(function (a, b) { return b[0] - a[0]; }).slice(0, left).forEach(function (x) { out[x[1]]++; });
    return out;
  }
  /* one household's page: D is its document (kit/figures.py, SETS), and every figure, word and place on the line is its own */
  function draw(root, frame, D) {
  var H = Object.assign({}, KIT, KIT.bind(D)), BASE = D.ccy || 'GBP', TOP = D.top, Y0 = +D.today.slice(0, 4), M0 = +D.today.slice(5, 7) - 1;
  function index_of(s) { return (+s.slice(0, 4) - Y0) * 12 + +s.slice(5, 7) - 1 - M0; }
  function short(n) { return n.split(',')[0].replace(/ flat$/, ''); }
  var ENDS = D.debts.filter(function (d) { return !d.stays; }).map(function (d) { return { d: d, i: index_of(d.end) }; }).sort(function (a, b) { return a.i - b.i; });
  var STAYS = D.debts.filter(function (d) { return d.stays; }), OPEN = STAYS.reduce(function (s, d) { return s + d.v; }, 0), LAST = ENDS.length ? ENDS[ENDS.length - 1].i : 0;
  var MODE = !D.debts.length ? 'none' : ENDS.length ? 'falls' : 'stays', FLAT_WORDS = STAYS.some(function (d) { return d.end; }) ? 'has no payment that clears it on record' : 'has no end date on record';
  /* the long list rule (MA-465): five loans or fewer stay whole; past five, the first three and Show all */
  var KEPT = D.debts.length > 5 ? 3 : D.debts.length;
  /* whose page it is: the household's, or one member's own */
  var WE = D.me ? 'I' : 'we', OUR = D.me ? 'my' : 'our', OURS = D.me ? 'mine' : 'ours', OWNS = D.me ? 'What I own' : 'What we own';
  var PEOPLE = D.people, LANDS = [['UK', 'United Kingdom'], ['India', 'India']].filter(function (c) { return D.records.some(function (r) { return r.country === c[0]; }); });

  function link(to, label) { return '<button type="button" class="ha-link" data-open="' + to + '"><span>' + (label || to) + '</span>' + CHEV + '</button>'; }
  /* the words "Total wealth" are the way to Assets: the same chevron as Debts, a 44 px target that moves nothing */
  var TITLE = '<a class="ha-title mp-sub mp-w6" href="#assets" data-open="Assets" aria-label="Total wealth, open Assets"><span>Total wealth</span>' + CHEV + '</a>';
  /* a net worth can be below zero; the minus is inside the amount, so Hide amounts covers it too */
  function minus(v) { return Math.round(v * D.rates[BASE]) < 0 ? '−' : ''; }
  function net(v) { return '<span class="m m-' + BASE + '">' + minus(v) + H.full(v) + '</span>'; }
  /* the part of what is owned that is owed: a bar stops at all of it, and ours at 0%, when more is owed than owned */
  function part_of(o) { var pc = Math.round(o / D.own * 100); return { pc: pc, ours: Math.max(0, 100 - pc), bar: Math.min(1, o / D.own) * 100 }; }
  function head(title, key, to, label) { return '<div class="ha-h"><h2 class="mp-hl ttl" data-t="' + key + '">' + title + '</h2>' + link(to, label) + '</div><div class="ha-sub"><span data-s="' + key + '"></span><button type="button" class="ha-all" data-all hidden>Show all</button></div>'; }
  function pill(i, words, off) { return off || i > LAST ? '<span class="ha-date">' + words + '</span>' : '<button type="button" class="ha-pill" data-to="' + i + '" aria-label="' + words + ': see the page in ' + H.month(i) + '">' + words + '</button>'; }

  /* a record's name opens the record (AC8); the pill beside it goes to its month */
  function name(n) { return '<button type="button" class="ha-n ha-name" data-open="' + n + '"><span>' + n + '</span></button>'; }

  function panel(wide) {
    var none = MODE === 'none', pc = Math.round(H.owed(0).all / D.own * 100);
    var stats = [['Ready to spend', 'cash and investments', D.liquid], ['At maturity', 'once every deposit pays out', D.at_maturity], ['Still to come', 'from deposits', D.at_maturity - D.own]];
    var left = '<div class="ha-l"><div class="ha-tot"><div class="ha-tl">' + TITLE + '<span class="ha-kept">kept at today’s value</span></div><div class="ha-big" data-big></div>'
      + '<div class="ha-ccy" role="group" aria-label="Show the total in another currency"></div></div>'
      + (none ? '' : '<div class="ha-split"><div><span data-ours></span><span data-theirs></span></div><span class="ha-two"><i></i></span></div>') + '<dl class="ha-stats">'
      + stats.map(function (s) { return '<div><dt>' + s[0] + '<small>' + s[1] + '</small></dt><dd>' + H.m(s[2]) + '</dd></div>'; }).join('') + '</dl></div>';
    var figs = '<dl class="ha-figs"><div><dt>Owed</dt><dd data-owed></dd></div><div><dt>Net worth</dt><dd data-net></dd></div></dl>';
    if (none) return left + '<div class="ha-r ha-r0">' + figs + '<div class="ha-none"><span class="ha-ok">' + TICK + '</span><p>Nothing is owed, so net worth is the whole of ' + OUR + ' total wealth.</p></div><div class="ha-foot"><span></span>' + link('Debts') + '</div></div>';
    if (MODE === 'stays') return left + '<div class="ha-r ha-r0">' + figs + '<div class="ha-none"><i class="ha-dash"></i><p>None of these loans has an end date on record, so there is no line to follow yet.</p></div><div class="ha-foot"><p><span data-share>' + pc + '% of what ' + WE + ' own is owed</span></p>' + link('Debts') + '</div></div>';
    var pts = [], base = 100 - OPEN / TOP * 100, i;
    for (i = 0; i <= LAST; i++) pts.push([i, 100 - H.owed(i).all / TOP * 100]);
    var line = H.path(pts), yrs = [2030, 2035, 2040, 2045].map(function (y) { return [y, (y - Y0) * 12 - M0]; });
    var svg = '<svg view' + 'Box="0 0 ' + LAST + ' 100" preserve' + 'AspectRatio="none" aria-hidden="true">'
      + yrs.map(function (y) { return '<path class="ha-gv" d="M' + y[1] + ' 0V100"></path>'; }).join('')
      + D.ticks.map(function (v) { return '<path class="ha-gh" d="M0 ' + (100 - v / TOP * 100).toFixed(1) + 'H' + LAST + '"></path>'; }).join('')
      + '<path class="ha-area" d="' + line + 'L' + LAST + ' ' + base.toFixed(1) + 'L0 ' + base.toFixed(1) + 'Z"></path><path class="ha-flat" d="M0 ' + base.toFixed(1) + 'H' + LAST + 'V100H0Z"></path>'
      + '<path class="ha-flatl" d="M0 ' + base.toFixed(1) + 'H' + LAST + '"></path><path class="ha-line" d="' + line + '"></path></svg>';
    var labels = D.ticks.map(function (v) { return '<span class="ha-yl" style="top:' + (100 - v / TOP * 100).toFixed(1) + '%">' + H.mb(v) + '</span>'; }).join('');
    var dots = ENDS.map(function (e) { return '<i class="ha-dot" style="left:' + (e.i / LAST * 100).toFixed(2) + '%;top:' + (100 - H.owed(e.i).all / TOP * 100).toFixed(2) + '%"></i>'; }).join('');
    return left + '<div class="ha-r"><div class="ha-ctl"><button type="button" class="ha-step" data-by="-12" aria-label="A year earlier">' + PREV + '</button><span class="ha-now" data-now></span><button type="button" class="ha-step" data-by="12" aria-label="A year later">' + CHEV + '</button>'
      + '<span class="ha-hint" data-hint></span><button type="button" class="ha-back" data-back hidden>Back to today</button></div>' + figs
      + '<div class="ha-plot" data-plot aria-label="What is owed, month by month"><div class="ha-gone"><i></i></div>' + svg + labels + (!OPEN ? '<span hidden>' : OPEN / TOP < 0.14 ? '<span class="ha-fl low" style="bottom:' + (OPEN / TOP * 100).toFixed(1) + '%">' : '<span class="ha-fl" style="height:' + (OPEN / TOP * 100).toFixed(1) + '%">') + H.m(OPEN) + ' ' + FLAT_WORDS + '</span>' + dots
      + '<div class="ha-cur"><i class="ha-rule" style="bottom:' + (OPEN / TOP * 100).toFixed(1) + '%"></i><div class="ha-cy"><i class="ha-knob"></i></div></div></div>'
      + '<div class="ha-ax" aria-hidden="true"><span style="left:0">Today</span>' + yrs.map(function (y) { return '<span style="left:' + (y[1] / LAST * 100).toFixed(1) + '%"' + (y[0] === 2045 ? ' class="z"' : '') + '>' + y[0] + '</span>'; }).join('') + '</div>'
      + '<div class="ha-ends' + (ENDS.some(function (e) { return short(e.d.name).length > 12; }) ? ' two' : ENDS.length > 4 ? ' more' : '') + '" role="group" aria-label="When each loan is paid off">' + ENDS.map(function (e) { return '<button type="button" data-to="' + e.i + '" aria-label="' + short(e.d.name) + ' paid off in ' + H.month(e.i) + '. See the page then."><b><i class="ha-mk">' + TICK + '</i><em>' + short(e.d.name) + '</em></b><span>' + H.month(e.i) + '</span></button>'; }).join('') + '</div>'
      + '<div class="ha-foot"><p><span data-share></span><span>' + (wide ? 'Loans with an end date are' : 'Loans that end are') + ' clear by ' + H.month(LAST) + '</span></p>' + link('Debts') + '</div></div>';
  }
  function loans() {
    return '<section class="mp-card ha-c ha-loans">' + head('What is left on each loan', 'loans', 'Debts') + '<div class="ha-rows">' + D.debts.slice(0, KEPT).map(function (d, n) {
      var i = d.stays ? -1 : index_of(d.end);
      return '<div class="ha-loan" data-loan="' + n + '">' + name(d.name) + '<span class="ha-v" data-left></span><span class="ha-bar' + (d.stays ? ' flat' : '') + '"><i></i></span><span class="ha-s">' + (d.pay ? H.m(d.pay) + ' a month' : 'Stays as it is') + '</span><span class="ha-e">' + (!d.stays ? pill(i, 'Ends ' + H.month(i)) : d.end ? '<span class="ha-date">Ends ' + H.month(index_of(d.end)) + '</span>' : '<span class="ha-date">No end date on record</span>') + '</span></div>';
    }).join('') + '</div>' + (KEPT < D.debts.length ? '<div class="ha-more"><button type="button" class="mp-btn mp-btn-tinted mp-btn-small" data-open="all ' + D.debts.length + ' loans over the page" aria-haspopup="dialog">Show all ' + D.debts.length + ' loans' + CHEV + '</button></div>' : '') + '</section>';
  }
  function paying(off) {
    return '<section class="mp-card ha-c ha-pay">' + head('Paying out next', 'pay', 'Deposits') + '<div class="ha-rows">' + D.maturing.map(function (x) {
      return '<div class="ha-p" data-due="' + index_of(x.day) + '"><i class="ha-tick">' + TICK + '</i>' + name(x.name) + '<span class="ha-v">' + H.m(x.gets) + '</span><span class="ha-s">' + x.who + '</span><span class="ha-e">' + pill(index_of(x.day), H.day(x.day), off) + '</span></div>';
    }).join('') + '</div></section>';
  }
  function own() {
    return '<section class="mp-card ha-c ha-own">' + head(OWNS, 'own', 'Assets') + '<div class="ha-dn"><div class="ha-ring"><svg view' + 'Box="0 0 120 120" aria-hidden="true"><g transform="rotate(-90 60 60)">'
      + D.kinds.map(function (k, n) { return '<circle class="ha-arc ' + COL[k.k] + '" data-kind="' + n + '" cx="60" cy="60" r="49" path' + 'Length="1000" stroke-dasharray="0 1000"></circle>'; }).join('') + '</g></svg><div class="ha-mid"><span data-mk></span><b data-mv></b></div></div></div><div class="ha-list">'
      + D.kinds.map(function (k, n) { return '<button type="button" class="ha-kr" data-kind="' + n + '" aria-pressed="false"><i class="ha-sw ' + COL[k.k] + '"></i><span class="ha-n">' + k.k + '</span><span class="ha-v" data-kv></span><span class="ha-pc" data-kp></span></button>'; }).join('') + '</div></section>';
  }
  function whose() {
    function bar(type, key, words) { return '<button type="button" class="ha-wr" data-type="' + type + '" data-key="' + key + '" aria-pressed="false"><span class="ha-n">' + words + '</span><span class="ha-v" data-wv></span><span class="ha-bar"><i></i></span><span class="ha-pc" data-wp></span></button>'; }
    return '<section class="mp-card ha-c ha-who' + (PEOPLE.length ? '' : ' solo') + '">' + head(PEOPLE.length ? 'Whose it is' : 'Where it is', 'who', 'Assets') + '<div class="ha-list">' + (PEOPLE.length ? '<h3 class="ha-g">By member</h3>' : '') + PEOPLE.map(function (p) { return bar('who', p, p); }).join('') + '<h3 class="ha-g">By country</h3>' + LANDS.map(function (c) { return bar('country', c[0], c[1]); }).join('') + '</div></section>';
  }
  function largest() { return '<section class="mp-card ha-c ha-top">' + head('Largest', 'top', 'Assets') + '<div class="ha-list" data-top></div></section>'; }

    var none = MODE === 'none', line = MODE === 'falls', wide = root.clientWidth >= 820, picked = 0, now = 0, last = -1, ptr = '', ccy = BASE, sel = null, plot = null, ctl = null;
    var start = Math.max(0, Math.min(LAST, parseInt(root.getAttribute('data-at'), 10) || 0));
    function q(s) { return root.querySelector(s); }
    function all(s, fn) { Array.prototype.forEach.call(root.querySelectorAll(s), fn); }
    function hidden() { return frame.classList.contains('hide'); }
    function owed(i) { return H.owed(i).all; }
    function say(i) { var w = i ? H.month(i) : 'Today'; if (hidden()) return w + '. Amounts are hidden.'; return w + ': owed ' + H.full(owed(i)) + ', net worth ' + minus(D.own - owed(i)) + H.full(D.own - owed(i)); }
    root.innerHTML = '<section class="mp-hero ha-top-panel" aria-label="Total wealth, what is owed and net worth">' + panel(wide) + '</section>'
      + (!line ? '' : '<div class="ha-dock" aria-hidden="true"><div><button type="button" class="ha-step" data-by="-12" tabindex="-1" aria-label="A year earlier">' + PREV + '</button><span class="ha-now" data-now></span><button type="button" class="ha-step" data-by="12" tabindex="-1" aria-label="A year later">' + CHEV + '</button><button type="button" class="ha-back" data-back tabindex="-1">Back to today</button></div></div>')
      + '<div class="ha-grid' + (none ? ' ha-g0' : '') + '">' + (none ? '' : loans()) + paying(!line) + own() + whose() + largest() + '</div><div class="ha-live" role="status"></div><div class="ha-toast" aria-hidden="true"></div>';

    /* the month */
    var shown = { owed: owed(0), net: D.own - owed(0) };
    function figure(el, key, to, direct) {
      var words = key === 'net' ? net : function (v) { return H.m(v); };
      if (direct) { if (el.hm_stop) el.hm_stop(); el.innerHTML = words(to); } else H.roll(el, shown[key], to, words, 300);
      shown[key] = to;
    }
    function show(i, direct) {
      now = i; var o = owed(i), w = i ? H.month(i) : 'Today';
      root.classList.toggle('ha-direct', !!direct); root.classList.toggle('ha-ahead', i > 0);
      figure(q('[data-owed]'), 'owed', o, direct); figure(q('[data-net]'), 'net', D.own - o, direct);
      all('[data-now]', function (e) { e.textContent = w; });
      if (line) {
        q('.ha-cur').style.transform = 'translateX(' + (i / LAST * 100) + '%)'; q('.ha-cy').style.transform = 'translateY(' + (100 - o / TOP * 100) + '%)';
        q('.ha-gone i').style.transform = 'translateX(' + (i / LAST * 100 - 100) + '%)';
        var pc = Math.round(o / D.own * 100); q('[data-share]').textContent = pc + '% of what ' + WE + ' own is owed';
        var back = q('.ha-r [data-back]'), hint = q('[data-hint]');
        back.hidden = !picked; hint.hidden = !!picked; hint.textContent = !i || ptr === 'button' ? 'Slide along the line' : ptr === 'mouse' ? 'Click to keep it' : 'Let go to keep it';
        all('.ha-r .ha-step', function (b) { b.disabled = +b.getAttribute('data-by') < 0 ? i === 0 : i === LAST; });
        all('.ha-ends button', function (b) { var n = +b.getAttribute('data-to'); b.classList.toggle('done', n <= i); b.classList.toggle('on', n === i && i > 0); });
      }
      if (!none) {
        var part_owed = part_of(o); q('[data-ours]').textContent = part_owed.ours + '% ' + OURS; q('[data-theirs]').textContent = part_owed.pc + '% owed'; q('.ha-two i').style.transform = 'translateX(' + -part_owed.bar + '%)';
        all('.ha-loan', function (r) {
          var d = D.debts[+r.getAttribute('data-loan')], v = d.left[i], gone = v === 0;
          r.classList.toggle('done', gone); r.querySelector('[data-left]').innerHTML = gone ? TICK + 'Paid off' : H.m(v);
          r.querySelector('.ha-bar i').style.transform = 'translateX(' + (v / d.v * 100 - 100) + '%)';
        });
        q('[data-s="loans"]').innerHTML = i ? H.m(o) + ' left in ' + w + ', if every payment is made' : H.m(o) + (line ? ' today. A bar empties as its loan is paid.' : ' owed today');
      }
      var got = 0, sum = 0, next = null, total = 0;
      all('.ha-p', function (r, n) {
        var x = D.maturing[n], paid = i > 0 && +r.getAttribute('data-due') <= i; total += x.gets; if (paid) { got++; sum += x.gets; } else if (!next) next = x;
        r.classList.toggle('done', paid); r.classList.toggle('next', next === x);
      });
      q('[data-t="pay"]').textContent = i ? 'Paying out by ' + w : 'Paying out next';
      q('[data-s="pay"]').innerHTML = !i ? H.m(total) + ' from the next ' + (D.maturing.length === 1 ? 'deposit' : D.maturing.length + ' deposits') : !got ? 'Nothing yet. The first is ' + H.day(next.day) : next ? got + ' paid, ' + H.m(sum) + '. Next is ' + H.day(next.day) : 'All ' + got + ' paid, ' + H.m(sum) + '. No others listed yet';
      if (!direct && plot) { plot.setAttribute('aria-valuenow', i); plot.setAttribute('aria-valuetext', say(i)); }
    }
    function pick(i, direct) { picked = Math.max(0, Math.min(LAST, i)); show(picked, direct); q('.ha-live').textContent = say(picked); }

    /* the total in four currencies */
    function money() {
      q('[data-big]').innerHTML = H.m(D.own, ccy); q('[data-big]').classList.toggle('long', ccy === 'INR');
      q('.ha-ccy').innerHTML = CCY.filter(function (c) { return c !== ccy; }).map(function (c) {
        var r = c === 'GBP' ? ccy : c;
        return '<button type="button" data-ccy="' + c + '" aria-label="Show the total in ' + { GBP: 'pounds', INR: 'rupees', USD: 'dollars', EUR: 'euros' }[c] + '"><b>' + (wide && c !== 'INR' ? H.m(D.own, c) : H.mb(D.own, c)) + '</b><span>£1 = ' + { INR: '₹', USD: '$', EUR: '€' }[r] + D.rates[r].toFixed(2) + '</span></button>';
      }).join('');
    }

    /* one pick lights the three cards about what we own */
    function part(r, s) { return !s || s.type === 'kind' ? r.v : s.type === 'who' ? r.v * (r.who[s.key] || 0) : r.country === s.key ? r.v : 0; }
    function total(fn) { return D.records.reduce(function (t, r) { return t + fn(r); }, 0); }
    function of_kind(r) { return !sel || sel.type !== 'kind' || r.kind === D.kinds[sel.key].k; }
    var over = -1;
    function arcs() {
      var t = total(function (r) { return part(r, sel); }), at = 0, ps = shares(D.kinds.map(function (k) { return total(function (r) { return r.kind === k.k ? part(r, sel) : 0; }); }), t), lit = over >= 0 ? over : sel && sel.type === 'kind' ? sel.key : -1, gap = 5, big = 0, best = 0;
      D.kinds.forEach(function (k, n) {
        var v = total(function (r) { return r.kind === k.k ? part(r, sel) : 0; }), f = v / t * 1000, a = root.querySelector('.ha-arc[data-kind="' + n + '"]'), row = root.querySelector('.ha-kr[data-kind="' + n + '"]');
        a.style.strokeDasharray = Math.max(0, f - gap) + ' 1000'; a.style.strokeDashoffset = -(at + gap / 2); a.style.opacity = v ? 1 : 0; at += f; if (v > best) { best = v; big = n; }
        a.classList.toggle('dim', lit >= 0 && lit !== n); row.classList.toggle('dim', !v); row.classList.toggle('on', lit === n);
        row.setAttribute('aria-pressed', !!sel && sel.type === 'kind' && sel.key === n);
        row.querySelector('[data-kv]').innerHTML = H.m(v); row.querySelector('[data-kp]').textContent = ps[n] + '%';
      });
      var n = lit >= 0 ? lit : big; q('[data-mk]').textContent = D.kinds[n].k; q('[data-mv]').textContent = ps[n] + '%';
    }
    function light() {
      var kind = sel && sel.type === 'kind' ? D.kinds[sel.key].k : '', land = sel && sel.type === 'country' ? (sel.key === 'UK' ? 'in the UK' : 'in India') : '', who = sel && sel.type === 'who' ? sel.key : '';
      var t = total(function (r) { return of_kind(r) ? part(r, sel) : 0; });
      q('[data-t="own"]').textContent = who ? 'What ' + who + ' owns' : land ? OWNS + ' ' + land : OWNS;
      q('[data-s="own"]').innerHTML = H.m(total(function (r) { return part(r, sel); })) + ' at today’s values';
      q('[data-s="who"]').innerHTML = kind ? kind + ', ' + H.m(t) : who ? who + ', by country' : land ? 'Members’ shares ' + land : 'Tap a bar to see only that part';
      q('[data-t="top"]').textContent = who ? who + '’s largest' : land ? 'Largest ' + land : kind ? 'Largest: ' + kind.toLowerCase() : 'Largest';
      q('[data-s="top"]').textContent = 'At today’s values';
      all('[data-all]', function (b) { b.hidden = !sel || !!b.closest('.ha-loans, .ha-pay'); });
      q('.ha-own .ha-link span').textContent = kind || 'Assets'; q('.ha-own .ha-link').setAttribute('data-open', kind || 'Assets');
      var parts = { who: [], country: [] }, bases = { who: 0, country: 0 }, nth = { who: 0, country: 0 };
      function bar_of(b) {
        var type = b.getAttribute('data-type'), key = b.getAttribute('data-key'), mine = !!sel && sel.type === type;
        var v = total(function (r) { return !of_kind(r) ? 0 : type === 'who' ? (mine || !land || r.country === sel.key ? r.v * (r.who[key] || 0) : 0) : r.country === key ? (mine || !who ? r.v : r.v * (r.who[who] || 0)) : 0; });
        return { type: type, key: key, mine: mine, v: v, base: mine ? D.own : t };
      }
      all('.ha-wr', function (b) { var x = bar_of(b); parts[x.type].push(x.v); bases[x.type] = x.base; });
      parts.who = shares(parts.who, bases.who); parts.country = shares(parts.country, bases.country);
      all('.ha-wr', function (b) {
        var x = bar_of(b), mine = x.mine, v = x.v, base = x.base, on = mine && sel.key === x.key;
        b.setAttribute('aria-pressed', on); b.classList.toggle('on', on); b.classList.toggle('dim', mine && !on);
        b.querySelector('[data-wv]').innerHTML = H.m(v); b.querySelector('[data-wp]').textContent = parts[x.type][nth[x.type]++] + '%'; b.querySelector('.ha-bar i').style.transform = 'translateX(' + (v / base * 100 - 100) + '%)';
      });
      var rows = D.records.map(function (r, n) { return { r: r, n: n, v: of_kind(r) ? part(r, sel) : 0 }; }).filter(function (x) { return x.v; }).sort(function (a, b) { return b.v - a.v; }).slice(0, wide ? 7 : 5);
      q('[data-top]').innerHTML = rows.map(function (x) { return '<button type="button" class="ha-rec" data-open="' + x.r.name + '"><i class="ha-sw ' + COL[x.r.kind] + '"></i><span class="ha-n">' + x.r.name + '<small>' + (who && x.r.who[who] < 1 ? who + '’s half' : x.r.note) + '</small></span><span class="ha-v">' + H.m(x.v) + '</span>' + CHEV + '</button>'; }).join('');
      arcs();
    }
    function choose(type, key) { sel = sel && sel.type === type && sel.key === key ? null : { type: type, key: key }; over = -1; light(); }

    /* which bar it was, found in the document's own lists: nothing read off the page is drawn again */
    function choose_bar(b) {
      var n = Array.prototype.indexOf.call(root.querySelectorAll('.ha-wr'), b);
      if (n < PEOPLE.length) choose('who', PEOPLE[n]); else choose('country', LANDS[n - PEOPLE.length][0]);
    }

    /* touch, mouse and keys */
    var gone = 0;
    function toast(b) {
      var t = q('.ha-toast'), r = b.getBoundingClientRect(), f = root.getBoundingClientRect(), k = f.width / root.offsetWidth || 1;
      t.textContent = 'Opens ' + b.getAttribute('data-open'); t.style.top = ((r.top - f.top) / k - 40) + 'px'; t.style.left = Math.max(90, Math.min(root.offsetWidth - 90, (r.left + r.width / 2 - f.left) / k)) + 'px'; t.classList.add('on'); clearTimeout(gone); gone = setTimeout(function () { t.classList.remove('on'); }, 1500);
    }
    root.addEventListener('click', function (e) {
      var b = e.target.closest('button, .ha-title, .ha-arc'); if (!b || !root.contains(b)) return; ptr = 'button'; if (b.matches('a')) e.preventDefault();
      if (b.hasAttribute('data-to')) pick(+b.getAttribute('data-to'));
      else if (b.hasAttribute('data-by')) pick(picked + +b.getAttribute('data-by'));
      else if (b.hasAttribute('data-back')) { var focus = document.activeElement === b; pick(0); if (focus && plot) plot.focus({ preventScroll: true }); }
      else if (b.hasAttribute('data-ccy')) { ccy = CCY.filter(function (c) { return b.matches('[data-ccy="' + c + '"]'); })[0]; money(); }
      else if (b.hasAttribute('data-kind')) choose('kind', +b.getAttribute('data-kind'));
      else if (b.hasAttribute('data-type')) choose_bar(b);
      else if (b.hasAttribute('data-all')) { sel = null; light(); }
      else if (b.hasAttribute('data-open')) toast(b);
    });
    all('.ha-arc, .ha-kr', function (e) {
      e.addEventListener('pointerenter', function (v) { if (v.pointerType === 'mouse') { over = +e.getAttribute('data-kind'); arcs(); } });
      e.addEventListener('pointerleave', function (v) { if (v.pointerType === 'mouse') { over = -1; arcs(); } });
    });
    /* a frame drawn with a kind already picked: found in the household's own list, never read off the page */
    var first = D.kinds.findIndex(function (k) { return root.matches('[data-pick="' + k.k + '"]'); }); if (first >= 0) sel = { type: 'kind', key: first };
    money(); light();
    if (line) {
      plot = q('[data-plot]');
      ['pointerdown', 'pointermove'].forEach(function (n) { plot.addEventListener(n, function (e) { ptr = e.pointerType; }, true); });
      plot.addEventListener('keydown', function (e) { ptr = 'key'; if (e.key === 'Escape') picked = 0; else if (ctl.get() < 0 && picked && /^(Arrow|Page)/.test(e.key)) ctl.set(picked); }, true);
      ctl = H.scrub(plot, LAST + 1, function (i, why) {
        if (why === 'read' && ptr === 'key') pick(i, true);
        else if (why === 'read') { last = i; show(i, true); }
        else if (why === 'tap') { last = i; pick(i); }
        else { if (why === 'end' && last >= 0 && (ptr === 'touch' || ptr === 'pen')) pick(last, true); last = -1; show(picked, ptr !== 'mouse'); plot.setAttribute('aria-valuenow', picked); plot.setAttribute('aria-valuetext', say(picked)); }
      }, say, 12);
      var top = q('.ha-top-panel'), dock = q('.ha-dock'), page = root.closest('.scroll');
      if (window.IntersectionObserver) new IntersectionObserver(function (es) { var e = es[es.length - 1], edge = page ? page.getBoundingClientRect().top : 0; dock.classList.toggle('on', !e.isIntersecting && e.boundingClientRect.bottom <= edge + 4); }).observe(top);
    }
    picked = start; show(start, true); if (plot) { plot.setAttribute('aria-valuenow', start); plot.setAttribute('aria-valuetext', say(start)); }
    /* Hide amounts, from the page's own button, covers the spoken words too */
    frame.addEventListener('click', function (e) {
      var b = e.target.closest('[aria-label="Hide amounts"]'); if (!b) return; var on = frame.classList.toggle('hide'); b.setAttribute('aria-pressed', on);
      if (plot) plot.setAttribute('aria-valuetext', say(now)); q('.ha-live').textContent = '';
    });
    var down = parseInt(root.getAttribute('data-down'), 10), pane = root.closest('.scroll'); if (down && pane) pane.scrollTop = down;
    requestAnimationFrame(function () { requestAnimationFrame(function () { root.classList.remove('ha-direct'); }); });
  }
  /* the loading, error and empty boards have no data-set: they are drawn whole by home_a.py */
  KIT.ready('.ha[data-set]', function (root, frame) {
    if (root.closest('x-dc')) return; /* the canvas's own source, before it is drawn: filling it would be drawn twice */
    var set = Object.keys(window.HM_SETS).filter(function (k) { return root.matches('[data-set="' + k + '"]'); })[0];
    root.classList.toggle('inr', window.HM_SETS[set].ccy === 'INR');
    draw(root, frame, window.HM_SETS[set]);
  });
})();
