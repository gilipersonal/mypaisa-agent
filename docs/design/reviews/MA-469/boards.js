/* MA-469: the boards' pictures. One set of drawing functions, each a kind's picture from its own record, used by all
   three options; the what-if sliders call the same functions with one figure changed. Drawn after the board's runtime
   has laid the page out. Nothing here saves, and every figure comes from figures.py. */
(function () {
  if (window.vaReady) return;
  window.vaReady = true;
  var D = window.VA_DATA, by = {}, DAY = 864e5;
  D.recs.concat(D.extra).forEach(function (r) { by[r.id] = r; });
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var calm = reduce || /[?&]static=1\b/.test(location.search);
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], WK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  function n(d) { return Math.round(Date.parse(d + 'T00:00:00Z') / DAY); }
  function dt(k) { return new Date(k * DAY); }
  function day(k) { if (typeof k === 'string') k = n(k); var d = dt(k); return WK[d.getUTCDay()] + ' ' + d.getUTCDate() + ' ' + MON[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); }
  function my(k) { var d = dt(k); return MON[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); }
  var NOW = n(D.today);

  /* ---------- money, marks and words ---------- */
  function txt(v, c, dec) {
    v = Math.abs(v);
    var o = { minimumFractionDigits: dec || 0, maximumFractionDigits: dec || 0 };
    return (c === 'INR' ? '₹' : '£') + v.toLocaleString(c === 'INR' ? 'en-IN' : 'en-GB', o);
  }
  function m(v, c, dec) { return '<span class="m m-' + (c || 'GBP') + '">' + txt(v, c, dec) + '</span>'; }
  function pence(v, c) { return m(v, c, v % 1 ? 2 : 0); }
  function short(v, c) {
    var t = function (x) { return String(+x.toFixed(1)); };
    if (c === 'INR') return v >= 1e7 ? '₹' + t(v / 1e7) + 'cr' : v >= 1e5 ? '₹' + t(v / 1e5) + 'L' : '₹' + t(v / 1e3) + 'k';
    return v >= 1e6 ? '£' + t(v / 1e6) + 'm' : v >= 1e3 ? '£' + t(v / 1e3) + 'k' : '£' + Math.round(v);
  }
  function ms(v, c) { return '<span class="m m-' + (c || 'GBP') + '">' + short(v, c) + '</span>'; }
  function pc(v) { return Math.abs(v).toFixed(1) + '%'; }
  function lc(d, cls) { return '<svg class="lc ' + (cls || 'lc-s') + '" view' + 'Box="0 0 24 24" aria-hidden="true">' + d + '</svg>'; }
  var I = {
    'in': '<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"></path><path d="m10 17 5-5-5-5"></path><path d="M15 12H3"></path>',
    out: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path><path d="m16 17 5-5-5-5"></path><path d="M21 12H9"></path>',
    fee: '<path d="M19 5 5 19"></path><path d="M4 6.5a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0"></path><path d="M15 17.5a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0"></path>',
    up: '<path d="M12 5 20 18H4Z" fill="currentColor"></path>', down: '<path d="M12 19 4 6h16Z" fill="currentColor"></path>',
    back: '<path d="m15 18-6-6 6-6"></path>', go: '<path d="m9 18 6-6-6-6"></path>', x: '<path d="M18 6 6 18"></path><path d="m6 6 12 12"></path>',
    chat: '<path d="M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719"></path>',
    pen: '<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"></path><path d="m15 5 4 4"></path>',
    cal: '<path d="M8 2v4"></path><path d="M16 2v4"></path><path d="M3 10h18"></path><path d="M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2v-14a2 2 0 0 1 2 -2Z"></path>',
    lock: '<path d="M5 11h14a2 2 0 0 1 2 2v7a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2v-7a2 2 0 0 1 2 -2Z"></path><path d="M7 11V7a5 5 0 0 1 10 0v4"></path>',
    play: '<path d="M6 4v16l14-8Z" fill="currentColor"></path>', pause: '<path d="M8 5v14"></path><path d="M16 5v14"></path>',
    q: '<path d="M2 12a10 10 0 1 0 20 0a10 10 0 1 0 -20 0"></path><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"></path><path d="M12 17h.01"></path>',
    file: '<path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"></path><path d="M14 2v5a1 1 0 0 0 1 1h5"></path>',
    umb: '<path d="M12 13v7a2 2 0 0 0 4 0"></path><path d="M12 2v2"></path><path d="M20.992 13a1 1 0 0 0 .97-1.274 10.284 10.284 0 0 0-19.923 0A1 1 0 0 0 3 13z"></path>',
    flag: '<path d="M4 22V4a1 1 0 0 1 .4-.8A6 6 0 0 1 8 2c3 0 5 2 7.333 2q2 0 3.067-.8A1 1 0 0 1 20 4v10a1 1 0 0 1-.4.8A6 6 0 0 1 16 16c-3 0-5-2-8-2a6 6 0 0 0-4 1.528"></path>'
  };
  var WAY = { 'in': 'Put in', out: 'Withdrawn', fee: 'Fee', up: 'Rose', down: 'Fell', got: 'Paid out' };
  function ico(w) { w = w === 'got' ? 'up' : w; return '<span class="wy wy-' + w + '">' + lc(I[w]) + '</span>'; }
  function tri(v) { return v >= 0 ? '▲ ' : '▼ '; }
  function hue(h) { return h.replace(/▲ /g, '<span class="c-up">▲ </span>').replace(/▼ /g, '<span class="c-down">▼ </span>'); }
  function moved(v, c, dec) { return '<span class="' + (v >= 0 ? 'c-up' : 'c-down') + '">' + tri(v) + m(v, c, dec) + '</span>'; }
  function gbpOf(r, v) { return r.ccy === 'INR' ? v / D.rate : v; }
  function box(x, y, w, h, cls, at) { return '<i class="bx ' + (cls || '') + '" style="left:' + x.toFixed(1) + 'px;top:' + y.toFixed(1) + 'px;width:' + Math.max(0, w).toFixed(1) + 'px;height:' + Math.max(0, h).toFixed(1) + 'px"' + (at === undefined ? '' : ' data-i="' + at + '"') + '></i>'; }
  function lab(x, y, h, cls, W) {
    var a = cls && cls.indexOf('la-r') >= 0 ? 'right:' + (W - x).toFixed(1) + 'px' : 'left:' + x.toFixed(1) + 'px';
    return '<span class="lb ' + (cls || '') + '" style="' + a + ';top:' + y.toFixed(1) + 'px">' + h + '</span>';
  }
  function svg(W, H, b) { return '<svg class="pg" width="' + W + '" height="' + H + '" view' + 'Box="0 0 ' + W + ' ' + H + '" aria-hidden="true">' + b + '</svg>'; }
  function nice(max, k) { var s = Math.pow(10, Math.floor(Math.log10(max / k))), q = max / k / s; return (q > 5 ? 10 : q > 2 ? 5 : q > 1 ? 2 : 1) * s; }
  var uid = 0;
  /* an attribute only ever chooses from what the script already holds; its own text is never put on the page */
  function idOf(v) { return by[v] ? by[v].id : ''; }
  function clsOf(v) { return D.cls.map(function (c) { return c[0]; }).filter(function (c) { return c === v; })[0] || ''; }
  function litOf(v) { return ['in', 'out', 'fee', 'up', 'down', 'no'].filter(function (c) { return c === v; })[0] || ''; }
  function optOf(v) { return ['1a', '1b', '1c'].filter(function (c) { return c === v; })[0] || '1a'; }

  /* ---------- a kind's own picture ---------- */
  var PIC = {};

  /* Property: a house for each valuation, as tall as it was worth; the storey it gained or lost is coloured. */
  PIC.house = function (r, W) {
    var H = 256, base = H - 30, k = r.bal.length, max = Math.max.apply(0, r.bal.map(function (b) { return b[1]; }).concat(r.max || 0, r.v)), u = W / (k + 0.7);
    var rh = Math.min(38, u * 0.34), sc = (base - rh - 30) / max, h = '', g = '', mk = [], x = 0;
    r.bal.forEach(function (b, i) {
      var last = i === k - 1, v = last ? r.v : b[1], sl = last ? u * 1.7 : u, bw = sl * 0.74, cx = x + sl / 2, l = cx - bw / 2, ph = v * sc, pv = i ? r.bal[i - 1][1] : v, dl = v - pv, top = base - ph;
      if (dl < 0) h += box(l, base - pv * sc - rh, bw, (pv - v) * sc + rh, 'hx ghost', i);
      g += '<path class="roof' + (last ? ' f1' : ' f2') + '" d="M' + (l - 6) + ' ' + top + 'L' + cx + ' ' + (top - rh) + 'L' + (l + bw + 6) + ' ' + top + 'Z"></path>';
      h += box(l, top, bw, ph, (last ? 'f1' : 'f2') + ' rise', i);
      if (dl > 0) h += box(l, top, bw, dl * sc, 'up', i);
      if (last && r.loan) { h += box(l, base - r.loan * sc, bw, r.loan * sc, 'loan', i); if (bw > 96) h += lab(l + 10, base - r.loan * sc / 2 - 16, 'Mortgage<br>' + ms(r.loan, r.ccy), 'on-loan') + lab(l + 10, base - (r.loan + (v - r.loan) * 0.42) * sc - 16, 'Yours<br>' + ms(v - r.loan, r.ccy), 'on-fig'); }
      h += lab(cx, base + 7, my(n(b[0])).replace(' 20', W < 420 ? ' ’' : ' 20'), 'la-c') + lab(cx, top - rh - 22 - (dl < 0 ? (pv - v) * sc : 0), i ? '<span class="' + (dl >= 0 ? 'c-up' : 'c-down') + '">' + (dl >= 0 ? '▲ ' : '▼ ') + ms(Math.abs(dl), r.ccy) + '</span>' : 'Bought', 'la-c b');
      mk.push({ k: i ? (dl >= 0 ? 'up' : 'down') : 'in', t: (i ? 'Valued ' : 'Bought ') + day(b[0]), f: m(v, r.ccy), n: i ? tri(dl) + m(dl, r.ccy) + ' since ' + day(r.bal[i - 1][0]) : 'the price paid' });
      x += sl;
    });
    return { H: H, h: svg(W, H, '<path class="ax" d="M0 ' + (base + 0.5) + 'H' + W + '"></path>' + g) + h, mk: mk, sel: k - 1, aria: r.name + ', a house for each valuation', key: ['up', 'down'], note: r.loan ? 'As tall as its value, to the eaves. The paler part of today’s house is the mortgage.' : 'As tall as its value, to the eaves. Nothing is owed on it.' };
  };

  /* A flat being built: ten floors for the loan, a tenth each, and the time left to the handover. */
  PIC.build = function (r, W) {
    var H = 292, base = 232, fh = 19, tw = Math.min(190, W * 0.42), share = r.loan / r.sanctioned * 10, h = '', mk = [], i, a = n(r.opened), z = n(r.handover), now = (NOW - a) / (z - a);
    for (i = 0; i < 10; i++) {
      var y = base - (i + 1) * fh, p = Math.max(0, Math.min(1, share - i));
      h += box(8, y, tw, fh - 3, 'todo', i) + (p ? box(8, y, tw * p, fh - 3, 'f1 grow', i) : '');
      mk.push({ k: '', t: 'Tenth ' + (i + 1) + ' of the loan', f: m(r.sanctioned / 10 * p, r.ccy), n: p === 1 ? 'drawn' : p ? 'part drawn, of ' + m(r.sanctioned / 10, r.ccy) : 'not drawn yet, ' + m(r.sanctioned / 10, r.ccy) });
    }
    var L = tw + 34, bw = W - L - 4, mx = r.price, rows = [[W < 420 ? 'Valued' : 'Valued ' + my(n(r.bal[1][0])), r.v, 'f1', 'the owner’s estimate'], [W < 420 ? 'At completion' : 'Price at completion', r.price, 'line', 'with its charges; not its value'], ['Loan drawn', r.loan, 'loan', 'of ' + m(r.sanctioned, r.ccy) + ' sanctioned']];
    rows.forEach(function (q, j) { var y = 50 + j * 62; h += lab(L, y - 22, q[0], 'b') + lab(W - 4, y - 22, ms(q[1], r.ccy), 'la-r b', W) + box(L, y, bw, 16, 'track') + box(L, y, bw * q[1] / mx, 16, q[2] + ' growx', 10 + j); mk.push({ k: '', t: q[0], f: m(q[1], r.ccy), n: q[3] }); });
    h += box(8, 262, W - 16, 6, 'track') + box(8, 262, (W - 16) * now, 6, 'f1 growx', 13) + box(8 + (W - 16) * now - 7, 258, 14, 14, 'knob', 13) + lab(8, 272, my(a)) + lab(W - 8, 272, 'Handover ' + my(z), 'la-r', W) + lab(Math.max(60, 8 + (W - 16) * now), 238, 'Today', 'la-c b');
    mk.push({ k: '', t: 'Handover, ' + my(z), f: 'about 2½ years', n: Math.round(now * 100) + '% of the time from booking to handover has gone' });
    return { H: H, h: h + lab(8, 14, W < 420 ? 'A floor, a tenth' : 'Each floor is a tenth of the loan', 'b'), mk: mk, sel: 6, aria: r.name + ', ten floors for its loan', note: 'The floors show how much of the loan is drawn, not how far the building has got: nothing on record says that.' };
  };

  /* A deposit that matures: what went in, and a step for each time interest is added. */
  function steps(r) {
    var out = [[r.opened, r.put]], v = r.put, i;
    if (r.wi === undefined) return r.bal;
    for (i = 1; i < r.bal.length; i++) { v = r.per === 4 ? v * (1 + r.pct / 400) : v * Math.pow(1 + r.pct / 100, (n(r.bal[i][0]) - n(r.bal[i - 1][0])) / 365.25); out.push([r.bal[i][0], v]); }
    return out;
  }
  PIC.stairs = function (r, W) {
    var H = 250, base = H - 28, st = steps(r), k = st.length, max = Math.max(r.max || 0, st[k - 1][1]), sc = (base - 34) / max, u = W / k, gap = u > 14 ? 3 : 2, h = '', mk = [], at = 0;
    st.forEach(function (s, i) {
      var past = n(s[0]) <= NOW, x = i * u, g = (s[1] - r.put) * sc, add = i ? s[1] - st[i - 1][1] : 0;
      if (past) at = i;
      h += box(x, base - r.put * sc, u - gap, r.put * sc, 'c-in-bg rise' + (past ? '' : ' fut'), i) + (i ? box(x, base - r.put * sc - g - 1, u - gap, g, 'up rise' + (past ? '' : ' fut'), i) : '');
      mk.push({ k: i ? 'up' : 'in', t: i === k - 1 ? 'Matures ' + day(s[0]) : (i ? (past ? 'Interest added ' : 'Interest due ') : 'Put in ') + day(s[0]), f: m(s[1], r.ccy), n: i ? '▲ ' + m(add, r.ccy) + ' this time, ▲ ' + m(s[1] - r.put, r.ccy) + ' in all' : 'the money put in' });
    });
    var nx = (at + 1) * u - gap / 2;
    h += '<i class="nowl" style="left:' + nx.toFixed(1) + 'px;top:16px;height:' + (base - 16) + 'px"></i>' + lab(Math.max(34, nx - 6), 0, 'Now ' + ms(st[at][1], r.ccy), nx > W * 0.6 ? 'la-r b' : 'b', W) + lab(W, nx > W * 0.6 ? 18 : 0, ms(st[k - 1][1], r.ccy), 'la-r b', W);
    h += lab(0, base + 7, my(n(r.opened))) + lab(W, base + 7, my(n(r.matures)), 'la-r', W);
    return { H: H, h: svg(W, H, '<path class="ax" d="M0 ' + (base + 0.5) + 'H' + W + '"></path>') + h, mk: mk, sel: at, aria: r.name + ', a step each time interest is added', key: ['in', 'up'], note: 'Solid steps have happened. Pale ones are what its rate and dates come to.' };
  };

  /* A deposit that pays monthly: every payout it will ever make, a tile each. */
  PIC.months = function (r, W) {
    var L = 46, c = (W - L) / 12, ch = Math.min(38, Math.max(26, c - 3)), top = 58, H = top + 5 * ch + 24, h = '', mk = [], i;
    h += box(0, 0, W, 38, 'c-in-bg growx', 60) + lab(12, 9, m(r.put, r.ccy) + ' stays in, and comes back ' + (W > 420 ? day(r.matures) : my(n(r.matures))), 'on-in b');
    for (i = 0; i < 60; i++) {
      var y = Math.floor(i / 12), x = i % 12, d = r.days[i], done = n(d) <= NOW, nxt = !done && n(r.days[i - 1]) <= NOW;
      h += box(L + x * c, top + y * ch, c - 3, ch - 3, done ? 'up vpop' : nxt ? 'next' : 'todo', i);
      if (!x) h += lab(0, top + y * ch + ch / 2 - 10, 'Year ' + (y + 1));
      mk.push({ k: 'up', t: (done ? 'Paid ' : nxt ? 'Next, ' : 'Due ') + day(d), f: m(r.each, r.ccy), n: done ? 'payout ' + (i + 1) + ' of 60, ' + m(r.each * (i + 1), r.ccy) + ' by then' : 'payout ' + (i + 1) + ' of 60' });
    }
    mk.push({ k: 'in', t: 'Put in ' + day(r.opened), f: m(r.put, r.ccy), n: 'comes back whole on ' + day(r.matures) });
    return { H: H, h: h, mk: mk, sel: r.npaid - 1, aria: r.name + ', sixty monthly payouts', cols: 12, key: ['in', 'up'], note: r.npaid + ' paid, ' + (60 - r.npaid) + ' to come. The outlined tile is the next one.' };
  };

  /* A priced holding: as wide as what is held, as tall as the price, so its area is its value. */
  PIC.block = function (r, W) {
    var H = 262, base = H - 30, L = 58, bw = Math.min(W - L - 96, 420), max = Math.max(r.max || 0, r.price, r.cost) * 1.06, sc = (base - 12) / max, yc = base - r.cost * sc, yp = base - r.price * sc, up = r.price >= r.cost, h = '', g = '', i, q = r.units > 1000 ? 500 : r.units > 120 ? 30 : 8;
    h += box(L, up ? yc : yp, bw, base - (up ? yc : yp), 'c-in-bg rise', 0) + box(L, Math.min(yc, yp), bw, Math.abs(yc - yp) - 2, up ? 'up rise' : 'hx', 1);
    for (i = q; i < r.units; i += q) g += '<path class="cut" d="M' + (L + bw * i / r.units) + ' ' + Math.min(yc, yp) + 'V' + base + '"></path>';
    h += lab(L - 8, yp - 9, m(r.price, r.ccy, 2), 'la-r b', W) + (Math.abs(yp - yc) > 18 ? lab(L - 8, yc - 9, m(r.cost, r.ccy, 2), 'la-r', W) : '');
    h += lab(L + bw + 10, Math.min(yp, yc) + Math.max(0, Math.abs(yp - yc) / 2 - 18), '<span class="' + (up ? 'c-up' : 'c-down') + '">' + (up ? '▲ Gain' : '▼ Loss') + '<br>' + ms(Math.abs(r.v - r.put), r.ccy) + '</span>', 'b') + lab(L + bw + 10, Math.max(yp, yc) + (base - Math.max(yp, yc)) / 2 - 14, 'Put in<br>' + ms(r.put, r.ccy), 'b');
    h += lab(L + bw / 2, base + 7, r.units.toLocaleString('en-GB') + ' ' + r.word + ', a line every ' + q, 'la-c');
    return { H: H, h: h + svg(W, H, '<path class="ax" d="M' + L + ' ' + (base + 0.5) + 'H' + (L + bw) + '"></path>' + g), mk: [
      { k: 'in', t: 'Put in since ' + day(r.opened), f: m(r.put, r.ccy), n: r.units.toLocaleString('en-GB') + ' ' + r.word + ' at ' + m(r.cost, r.ccy, 2) + ' each, on average' },
      { k: up ? 'up' : 'down', t: up ? 'Gain' : 'Loss', f: m(Math.abs(r.v - r.put), r.ccy), n: tri(r.v - r.put) + pc((r.v / r.put - 1) * 100) + ' of what went in' },
      { k: '', t: 'Worth ' + (r.wi === undefined ? 'at the Mon 21 Dec close' : 'at that price'), f: m(r.v, r.ccy), n: r.units.toLocaleString('en-GB') + ' ' + r.word + ' × ' + m(r.price, r.ccy, 2) }], sel: 1, aria: r.name + ', what is held times its price', key: ['in', up ? 'up' : 'down'], note: 'As wide as the ' + r.word + ' held, as tall as the price: the area is the value.' };
  };

  /* A pension: each valuation with what it rose or fell since the last, and the gate it is locked behind. */
  PIC.pension = function (r, W) {
    var H = 254, base = H - 28, R = Math.min(120, W * 0.27), a = n(r.bal[0][0]), z = n(r.bal[r.bal.length - 1][0]), X = function (d) { return 16 + (W - R - 34) * (d - a) / (z - a); }, max = Math.max.apply(0, r.bal.map(function (b) { return b[1]; }).concat(r.put)) * 1.05, Y = function (v) { return base - v / max * (base - 26); }, h = '', p = '', mk = [];
    h += box(0, Y(r.put), W - R, base - Y(r.put), 'wash-in') + '<i class="lnl" style="left:0;top:' + Y(r.put) + 'px;width:' + (W - R) + 'px"></i>' + lab(8, base - 24, 'Put in ' + ms(r.put, r.ccy), 'b');
    r.bal.forEach(function (b, i) {
      var x = X(n(b[0])), y = Y(b[1]), dl = i ? b[1] - r.bal[i - 1][1] : 0, w = 16;
      if (i) h += box(x - w / 2, Math.min(y, Y(r.bal[i - 1][1])), w, Math.max(4, Math.abs(y - Y(r.bal[i - 1][1]))), dl >= 0 ? 'up rise' : 'hx', i);
      p += (i ? 'L' : 'M') + x + ' ' + y; h += '<i class="dot" data-i="' + i + '" style="left:' + x + 'px;top:' + y + 'px"></i>';
      if (!i || i === r.bal.length - 1 || W > 420) h += lab(Math.max(W > 420 ? 28 : 16, x), base + 7, W > 420 ? my(n(b[0])) : String(dt(n(b[0])).getUTCFullYear()), 'la-c');
      if (i) h += lab(x, Math.min(y, Y(r.bal[i - 1][1])) - 28, '<span class="' + (dl >= 0 ? 'c-up' : 'c-down') + '">' + tri(dl) + ms(Math.abs(dl), r.ccy) + '</span>', 'la-c b');
      mk.push({ k: i ? (dl >= 0 ? 'up' : 'down') : '', t: 'Valued ' + day(b[0]), f: m(b[1], r.ccy), n: i ? tri(dl) + m(dl, r.ccy) + ' since ' + day(r.bal[i - 1][0]) : 'the first valuation on record' });
    });
    var gx = W - R + 14, gw = R - 18, gt = 40;
    p = '<path class="ln" d="' + p + '"></path><path class="gate" d="M' + gx + ' ' + base + 'V' + (gt + gw / 2) + 'a' + gw / 2 + ' ' + gw / 2 + ' 0 0 1 ' + gw + ' 0V' + base + 'Z"></path>';
    h += lab(gx + gw / 2, base - 104, lc(I.lock, 'lc-l') + '<br><b class="big">' + r.unlocks + '</b><br>opens at', 'la-c on-fig', W) + box(gx, gt, gw, base - gt, 'clear', r.bal.length);
    mk.push({ k: '', t: 'Locked until ' + r.unlocks, f: 'At ' + r.unlocks, n: 'the age the scheme sets' });
    return { H: H, h: svg(W, H, '<path class="ax" d="M0 ' + (base + 0.5) + 'H' + W + '"></path>' + p) + h, mk: mk, sel: r.bal.length - 1, aria: r.name + ', its dated valuations', key: ['in', 'up', 'down'], note: 'A rise includes what you and the employer paid in between two valuations: those payments have no dates on record.' };
  };

  /* A policy: every premium, paid and to come, under the cover it buys, and what it pays at the end. */
  PIC.policy = function (r, W) {
    var H = 262, base = H - 28, E = Math.min(96, W * 0.22), k = r.years, u = (W - E - 12) / k, max = r.at * 1.04, sc = (base - 22) / max, h = '', mk = [], y0 = +r.opened.slice(0, 4), i, tot = r.premium * k;
    for (i = 0; i < k; i++) {
      var paid = i < r.pays.length, v = r.premium * (i + 1);
      h += box(i * u, base - v * sc, u - 2, v * sc, paid ? 'c-in-bg rise' : 'c-in-bg fut', i);
      mk.push({ k: 'in', t: 'Premium ' + (i + 1) + ' of ' + k + ', ' + day((y0 + i) + r.opened.slice(4)), f: m(r.premium, r.ccy), n: (paid ? 'paid, ' : 'to come, ') + m(v, r.ccy) + ' in all by then' });
    }
    var X = W - E, ya = base - r.assured * sc, now = r.pays.length * u;
    h += box(X, base - tot * sc, E, tot * sc, 'c-in-bg fut', k) + box(X, base - r.at * sc, E, (r.at - tot) * sc - 2, 'up fut', k) + lab(X + E / 2, base - r.at * sc + 8, 'Pays<br>' + ms(r.at, r.ccy), 'la-c b') + lab(W, base + 7, my(n(r.matures)), 'la-r', W);
    mk.push({ k: 'up', t: 'Matures ' + day(r.matures), f: m(r.at, r.ccy), n: '▲ ' + m(r.at - tot, r.ccy) + ' more than the ' + k + ' premiums' });
    h += '<i class="cover" style="left:0;top:' + ya + 'px;width:' + (W - E - 12) + 'px"></i>' + lab(0, ya - 26, lc(I.umb) + ' Life cover ' + ms(r.assured, r.ccy), 'b ic');
    h += '<i class="dot big" data-i="' + (k + 1) + '" style="left:' + (now - u / 2) + 'px;top:' + (base - r.v * sc) + 'px"></i>' + lab(now - u / 2 - 14, base - r.v * sc - 12, 'Worth ' + ms(r.v, r.ccy), 'la-r b', W) + lab(0, base + 7, String(y0)) + lab(now, base + 7, 'Now', 'la-c b');
    mk.push({ k: 'up', t: 'Worth on ' + day(r.bal[r.bal.length - 1][0]), f: m(r.v, r.ccy), n: '▲ ' + m(r.v - r.put, r.ccy) + ' more than the premiums paid' });
    return { H: H, h: svg(W, H, '<path class="ax" d="M0 ' + (base + 0.5) + 'H' + W + '"></path>') + h, mk: mk, sel: k + 1, aria: r.name + ', its premiums under its cover', key: ['in', 'up'], note: 'Solid premiums are paid, pale ones are to come. If the worst happens, the family gets the cover.' };
  };

  /* Cash: the level at each balance on record, and what it rose or fell since the last. */
  PIC.cash = function (r, W) {
    var H = 236, base = H - 28, k = r.bal.length, max = Math.max.apply(0, r.bal.map(function (b) { return b[1]; })) * 1.04, sc = (base - 28) / max, u = W / k, h = '', mk = [];
    r.bal.forEach(function (b, i) {
      var pv = i ? r.bal[i - 1][1] : b[1], dl = b[1] - pv, x = i * u, top = base - b[1] * sc;
      h += box(x, top, u - 4, b[1] * sc, (i === k - 1 ? 'f1' : 'f2') + ' rise', i) + (dl > 0 ? box(x, top, u - 4, dl * sc, 'up', i) : dl < 0 ? box(x, base - pv * sc, u - 4, -dl * sc, 'hx', i) : '');
      h += lab(x + u / 2 - 2, base + 7, my(n(b[0])).replace(' 20', W < 420 ? ' ’' : ' 20'), 'la-c') + lab(x + u / 2 - 2, Math.min(top, base - pv * sc) - 20, i ? '<span class="' + (dl >= 0 ? 'c-up' : 'c-down') + '">' + tri(dl) + ms(Math.abs(dl), r.ccy) + '</span>' : ms(b[1], r.ccy), 'la-c b');
      mk.push({ k: i ? (dl >= 0 ? 'up' : 'down') : '', t: day(b[0]), f: m(b[1], r.ccy), n: i ? tri(dl) + m(dl, r.ccy) + ' since ' + day(r.bal[i - 1][0]) : 'the first balance on record' });
    });
    return { H: H, h: svg(W, H, '<path class="ax" d="M0 ' + (base + 0.5) + 'H' + W + '"></path>') + h, mk: mk, sel: k - 1, aria: r.name + ', its balances', key: ['up', 'down'], note: 'A level for each balance on record. A rise or a fall is the level moving, money paid in or withdrawn included.' };
  };

  /* One figure and nothing else: what it is, and honest gaps for what would fill the picture in. */
  PIC.one = function (r, W) {
    var H = 236, base = H - 28, u = W / 3, w = Math.min(128, u - 14), y = 62, h = '', c = function (i) { return u * i + (u - w) / 2; };
    h += box(c(0), y + 34, w, base - y - 34, 'gap g-in', 0) + box(c(1), y, w, base - y, 'f1 rise', 1) + box(c(2), y - 20, w, base - y + 20, 'gap', 2);
    h += lab(c(0) + w / 2, y + 62, '?', 'la-c b big') + lab(c(2) + w / 2, y + 62, '?', 'la-c b big') + lab(c(1) + w / 2, y - 24, m(r.v, r.ccy), 'la-c b') + lab(c(0) + w / 2, base + 7, 'Put in', 'la-c') + lab(c(1) + w / 2, base + 7, my(n(r.bal[0][0])), 'la-c b') + lab(c(2) + w / 2, base + 7, 'Next one', 'la-c');
    return { H: H, h: svg(W, H, '<path class="ax" d="M0 ' + (base + 0.5) + 'H' + W + '"></path>') + h, mk: [
      { k: 'in', t: 'What was put in', f: 'Not on record', n: 'with it, the gain or loss shows here' }, { k: '', t: 'On ' + day(r.bal[0][0]), f: m(r.v, r.ccy), n: 'the one figure on record' }, { k: '', t: 'A second figure', f: 'Not on record', n: 'with it, the rise or fall shows here' }], sel: 1, aria: r.name + ', one figure on record', one: 1, note: 'Only one figure is on record, so nothing here says whether it rose or fell.' };
  };

  /* ---------- time: a record's value against what went in, day by day ---------- */
  function since(r, a, d) { return r.fam === 'account' || r.fam === 'cash' || r.fam === 'policy' ? r.pays.reduce(function (s, p) { var k = n(p[0]); return k > a && k <= d ? s + (p[2] === 'in' ? p[1] : -p[1]) : s; }, 0) : 0; }
  function valueAt(r, d) { var v = null, a = 0; r.bal.forEach(function (b) { if (n(b[0]) <= d) { v = b[1]; a = n(b[0]); } }); return v === null ? r.pays.length && r.fam !== 'months' && n(r.opened) <= d ? since(r, 0, d) : null : v + since(r, a, d); }
  function flowAt(r, d, w) {
    if (!r.pays.length || r.fam === 'months') return w === 'in' ? (r.put === null ? null : n(r.opened) <= d ? r.put : 0) : w === 'out' && r.fam === 'months' ? r.days.filter(function (x) { return n(x) <= d; }).length * r.each : 0;
    return r.pays.reduce(function (s, p) { return s + (p[2] === w && n(p[0]) <= d ? p[1] : 0); }, 0);
  }
  function timeline(r, W, o) {
    o = o || {};
    var ways = r.fam === 'cash' ? [] : ['in', r.fam === 'months' ? 'got' : 'out', 'fee'].filter(function (w) { return r.fam === 'months' ? w === 'got' : r.pays.some(function (p) { return p[2] === w; }); }), lane = ways.length ? ways.length * 20 + 10 : 0, H = (o.h || 250) + lane, B = (o.h || 250) - 26, line = r.fam === 'account' || r.fam === 'block', ds = {}, a, z, h = '', g = '', mk = [], sel = 0;
    r.bal.forEach(function (b) { ds[n(b[0])] = 1; }); if (r.fam !== 'months') r.pays.forEach(function (p) { ds[n(p[0])] = 1; }); ds[NOW] = 1;
    if (r.days) r.days.forEach(function (d) { ds[n(d)] = 1; });
    if (o.future && r.matures && r.fam !== 'account') ds[n(r.matures)] = 1; if (o.future && r.handover) ds[n(r.handover)] = 1;
    ds = Object.keys(ds).map(Number).sort(function (p, q) { return p - q; });
    if (!o.future) ds = ds.filter(function (d) { return d <= NOW; });
    a = ds[0]; z = ds[ds.length - 1];
    var L = 40, X = function (d) { return L + (W - L - 10) * (d - a) / (z - a || 1); }, net = function (d) { var i = flowAt(r, d, 'in'); return i === null ? null : i - (r.fam === 'months' ? 0 : flowAt(r, d, 'out') + flowAt(r, d, 'fee')); };
    var val = function (d) {
      var p = null, q = null; r.bal.forEach(function (b) { var k = n(b[0]); if (k <= d) p = [k, b[1]]; else if (!q) q = [k, b[1]]; });
      if (!p || !line || r.steps) return valueAt(r, d);
      return q ? p[1] + (q[1] - p[1]) * (d - p[0]) / (q[0] - p[0]) : p[1];
    };
    var max = Math.max.apply(0, ds.map(function (d) { return Math.max(val(d) || 0, net(d) || 0); })) * 1.08, Y = function (v) { return B - v / max * (B - 14); }, st = nice(max, 3), v;
    for (v = 0; v < max; v += st) { g += '<path class="gr" d="M' + L + ' ' + (Y(v) + 0.5) + 'H' + W + '"></path>'; h += lab(L - 6, Y(v) - 9, v ? ms(v, r.ccy) : '0', 'la-r ', W); }
    if (z > NOW) h += box(X(NOW), 10, W - X(NOW), B - 10, 'later') + lab(Math.min(W - 60, X(NOW) + 6), 10, 'to come', '');
    var up = '', dn = '', ln = '', nl = '', all = '', prev = null;
    ds.forEach(function (d, i) {
      var y = val(d), q = net(d), e = ds[i + 1], x = X(d);
      if (q !== null) nl += (nl ? 'H' + x + 'V' + Y(q) : 'M' + x + ' ' + Y(q));
      if (y !== null) {
        ln += ln ? (line && !r.steps ? 'L' + x + ' ' + Y(y) : 'H' + x + 'V' + Y(y)) : 'M' + x + ' ' + Y(y);
        if (e !== undefined) {
          var y2 = line && !r.steps ? val(e) : y, x2 = X(e);
          all += 'M' + x + ' ' + B + 'V' + Y(y) + 'L' + x2 + ' ' + Y(y2) + 'V' + B + 'Z';
          if (q !== null) {
            var p1 = y - q, p2 = y2 - q, xc = p1 * p2 < 0 ? x + (x2 - x) * p1 / (p1 - p2) : null, seg = function (xa, ya, xb, yb) { var s = 'M' + xa + ' ' + Y(q) + 'V' + Y(ya) + 'L' + xb + ' ' + Y(yb) + 'V' + Y(q) + 'Z'; if (ya + yb > 2 * q) up += s; else if (ya + yb < 2 * q) dn += s; };
            if (xc === null) seg(x, y, x2, y2); else { seg(x, y, xc, q); seg(xc, q, x2, y2); }
          }
        }
      }
      var pp = r.fam === 'months' ? (r.days.some(function (t) { return n(t) === d; }) ? [[0, r.each, 'got']] : []) : r.pays.filter(function (p) { return n(p[0]) === d; }), nb = r.bal.filter(function (b) { return n(b[0]) === d; })[0], what = pp.map(function (p) { return WAY[p[2]] + ' ' + pence(p[1], r.ccy); });
      if (nb) what.push(r.fam === 'house' || r.fam === 'build' || r.fam === 'pension' ? (i && prev !== null ? 'valued, ' + tri(nb[1] - prev) + m(nb[1] - prev, r.ccy) : i || r.fam !== 'house' ? 'valued' : 'bought') : r.fam === 'stairs' ? (i ? (d > NOW ? 'interest due ' : 'interest added ') + m(nb[1] - prev, r.ccy) : 'opened') : r.fam === 'block' ? (i ? 'the price at the close' : 'bought') : 'balance recorded');
      if (nb) prev = nb[1];
      if (d === n(r.matures || '1970-01-01') && r.fam === 'months') what.push('the money comes back');
      if (r.handover && d === n(r.handover)) what.push('handover expected');
      if (d === NOW) sel = i;
      mk.push({ x: x, y: y === null ? null : Y(y), d: d, k: pp.length ? pp[pp.length - 1][2] : '', t: day(d), f: y === null ? 'No balance yet' : m(y, r.ccy), n: what.join(', ') || (d === NOW ? 'today' : ''), v: y, q: q });
    });
    if (r.fam === 'house' || r.fam === 'build' || r.fam === 'pension' || r.fam === 'cash') { var lx = -99; r.bal.forEach(function (b, i) { if (!i || n(b[0]) < a) return; var p = r.bal[i - 1][1], x = X(n(b[0])), clear = x - lx > 58; if (clear) lx = x; h += box(x - 6, Y(Math.max(p, b[1])), 12, Math.max(4, Math.abs(Y(p) - Y(b[1]))), b[1] >= p ? 'up' : 'hx') + (clear ? lab(x - 10 < 40 ? 40 : x - 10, Y(Math.max(p, b[1])) - 20, '<span class="' + (b[1] >= p ? 'c-up' : 'c-down') + '">' + tri(b[1] - p) + ms(Math.abs(b[1] - p), r.ccy) + '</span>', x > W - 80 ? 'la-r b' : 'b', W) : ''); }); }
    var id = 'vaclip' + (++uid), hl = '', q;
    if (dn) { for (q = -B; q < W; q += 6) hl += 'M' + q + ' ' + B + 'l' + B + ' ' + -B; dn = '<clipPath id="' + id + '"><path d="' + dn + '"></path></clipPath><path class="a-dn" d="' + dn + '"></path><path class="a-hx" clip-path="url(#' + id + ')" d="' + hl + '"></path>'; }
    if (r.fam === 'account' || r.fam === 'cash' && r.pays.length) r.bal.forEach(function (b) { if (n(b[0]) >= a) g += ''; });
    var body = '<path class="a-all" d="' + all + '"></path><path class="a-up" d="' + up + '"></path>' + dn + g + '<path class="ax" d="M' + L + ' ' + (B + 0.5) + 'H' + W + '"></path>' + (nl ? '<path class="ln-in" d="' + nl + 'H' + X(z) + '"></path>' : '') + '<path class="ln' + (r.fam === 'block' ? ' dash' : '') + '" d="' + ln + '"></path>';
    if (line) r.bal.forEach(function (b) { body += '<circle class="bd" cx="' + X(n(b[0])) + '" cy="' + Y(b[1]) + '" r="3.5"></circle>'; });
    var yr = dt(a).getUTCFullYear() + 1, ye = dt(z).getUTCFullYear(), sp = Math.ceil((ye - yr + 1) / (W < 420 ? 4 : 8));
    h += lab(L, B + 5, my(a));
    for (; yr <= ye; yr += sp) { var x = X(n(yr + '-01-01')); if (x > L + 72 && x < W - 58) h += lab(x, B + 5, String(yr), 'la-c'); }
    h += lab(W, B + 5, z === NOW ? 'Today' : my(z), 'la-r', W);
    if (lane) {
      ways.forEach(function (w, j) {
        var y = B + 34 + j * 20;
        h += '<span class="lb ln-i" style="left:8px;top:' + (y - 11) + 'px">' + ico(w) + '</span>';
        g = r.fam === 'months' ? r.days.map(function (d) { return [d, r.each, 'got']; }).filter(function (p) { return n(p[0]) <= z; }) : r.pays.filter(function (p) { return p[2] === w; });
        g.forEach(function (p) { var fut = n(p[0]) > NOW, big = w === 'out'; h += '<i class="tk t-' + w + (fut ? ' fut' : '') + '" style="left:' + X(n(p[0])).toFixed(1) + 'px;top:' + y + 'px' + (big ? ';width:10px;height:14px' : '') + '"></i>'; });
      });
    }
    return { H: H, h: svg(W, H, body) + h + '<i class="cur" style="height:' + (B - 8) + 'px"></i><i class="cdot"></i>', mk: mk, sel: sel, aria: r.name + ', day by day', time: 1, r: r, key: r.fam === 'account' ? ['in', 'up'].concat(dn ? ['down'] : [], r.pays.some(function (p) { return p[2] === 'out'; }) ? ['out'] : [], r.pays.some(function (p) { return p[2] === 'fee'; }) ? ['fee'] : []) : (r.put === null ? ['up'] : ['in', 'up']).concat(dn || r.fam !== 'stairs' && r.bal.some(function (b, i) { return i && b[1] < r.bal[i - 1][1]; }) ? ['down'] : []), cells: 1 };
  }

  /* An account: what went in equals what is there and what left; then the same, day by day. */
  function twin(r, W) {
    var out = r.out, fee = r.fee, up = r.gain >= 0, tot = up ? r.put + r.gain : r.put, sc = W / tot, h = '', mk = [], H = 134;
    function bar(y, segs) { var x = 0, over = 0; segs.forEach(function (s) { if (s[1]) over += Math.max(0, 9 - s[1] * sc); }); segs.forEach(function (s, i) { if (!s[1]) return; var w = Math.max(9, s[1] * sc) - (i ? 0 : over); h += box(x, y, w - 2, 34, s[2] + ' growx', mk.length); if (w > 92) h += lab(x + 10, y + 8, s[0] + ' ' + ms(s[1], r.ccy), 'b ' + s[3]); mk.push({ k: s[4], t: s[0], f: (s[0] === 'Gain' || s[0] === 'Loss' ? m : pence)(s[1], r.ccy), n: s[5] }); x += w; }); }
    var c = function (w) { return r.pays.filter(function (p) { return p[2] === w; }).length; };
    h += lab(0, 0, up ? 'Went in, and what it grew by' : 'Went in', 'b');
    bar(22, [['Put in', r.put, 'c-in-bg', 'on-in', 'in', c('in') + ' payments']].concat(up ? [['Gain', r.gain, 'up', 'on-up', 'up', '▲ ' + pc(r.gain / r.put * 100) + ' of what went in']] : []));
    h += lab(0, 66, up ? 'Is there now, and what left' : 'Is there now, what left and what was lost', 'b');
    bar(88, [['There now', r.v, 'f1', 'on-fig', '', 'the balance on ' + day(r.bal[r.bal.length - 1][0])], ['Withdrawn to you', out, 'c-out-bg', 'on-out', 'out', c('out') === 1 ? 'once, on ' + day(r.pays.filter(function (p) { return p[2] === 'out'; })[0][0]) : c('out') + ' times'], ['Fees', fee, 'c-fee-bg', 'on-fee', 'fee', c('fee') + ' fees, counted as withdrawn'], ['Loss', up ? 0 : -r.gain, 'hx', '', 'down', '▼ ' + pc(r.gain / r.put * 100) + ' of what went in']]);
    var left = [out + fee ? 'withdrawn ' + ms(out + fee, r.ccy) : '', fee ? ms(fee, r.ccy) + ' of it fees' : '', up ? '' : 'loss ' + ms(-r.gain, r.ccy)].filter(Boolean).join(', ');
    if (left) h += lab(W, 126, left.charAt(0).toUpperCase() + left.slice(1), 'la-r', W);
    return { H: left ? 146 : H - 8, h: h, mk: mk, sel: up ? 1 : mk.length - 1, aria: r.name + ', what went in and where it is', key: ['in', up ? 'up' : 'down'].concat(out ? ['out'] : [], fee ? ['fee'] : []), note: 'Both bars are always the same length: every amount is either there now or shown leaving.' };
  }
  PIC.account = twin;

  /* ---------- the money trail: one picture for every record, and for all of them together ---------- */
  function trailOf(r) {
    var st = r.put === null || r.fam === 'one' ? null : [];
    if (!st) return null;
    var first = r.fam === 'house' ? 'Bought for' : 'Put in', ups = 0, dns = 0, i;
    st.push(['in', first, r.put]);
    if (r.out) st.push(['out', r.fam === 'months' ? 'Paid out' : 'Withdrawn', -r.out]);
    if (r.fee) st.push(['fee', 'Fees', -r.fee]);
    if (r.fam === 'house') { for (i = 1; i < r.bal.length; i++) { var v = i === r.bal.length - 1 ? r.v : r.bal[i][1], d = v - r.bal[i - 1][1]; if (d > 0) ups += d; else dns += d; } } else if (r.gain >= 0) ups = r.gain; else dns = r.gain;
    if (ups) st.push(['up', r.fam === 'stairs' || r.fam === 'months' ? 'Interest' : 'Rose', ups]);
    if (dns) st.push(['down', 'Fell', dns]);
    return st;
  }
  function trail(st, end, c, W, notes, rest) {
    var wide = W > 520, k = st.length + 1 + (rest ? 1 : 0), run = 0, max = 0, h = '', mk = [], seq = st.slice(), H, i;
    if (rest) seq.push(['', 'No gain on record', rest]);
    seq.forEach(function (s) { run += s[2]; max = Math.max(max, run); }); max = Math.max(max, end); run = 0;
    var cls = { 'in': 'c-in-bg', out: 'c-out-bg', fee: 'c-fee-bg', up: 'up', down: 'hx', '': 'f2' };
    function put(i, a, b, w, name, amt) {
      var lo = Math.min(a, b), hi = Math.max(a, b), sg = w === 'out' || w === 'fee' ? '\u2212' : w === 'up' ? '▲ ' : w === 'down' ? '▼ ' : '';
      if (wide) {
        var u = W / k, bw = Math.min(104, u - 16), x = i * u + (u - bw) / 2, base = 216, sc = 174 / max, t = base - hi * sc, hh = Math.max(4, (hi - lo) * sc);
        h += box(x, t, bw, hh, (w === 'now' ? 'f1' : cls[w]) + ' rise', i) + lab(x + bw / 2, t - 22, '<span class="' + (w === 'up' ? 'c-up' : w === 'down' ? 'c-down' : '') + '">' + sg + ms(Math.abs(amt), c) + '</span>', 'la-c b') + '<span class="lb la-c cp" style="left:' + (x + bw / 2) + 'px;top:' + (base + 8) + 'px">' + (WAY[w] && w ? ico(w) : '') + name + '</span>';
        if (i < k - 1) h += '<i class="jn" style="left:' + (x + bw) + 'px;top:' + (base - b * sc) + 'px;width:' + (u - bw) + 'px"></i>';
      } else {
        var y = 6 + i * 52, sw = W / max;
        h += '<span class="lb cp" style="left:0;top:' + y + 'px">' + (WAY[w] && w ? ico(w) : '') + name + '</span>' + lab(W, y + 1, '<span class="' + (w === 'up' ? 'c-up' : w === 'down' ? 'c-down' : '') + '">' + sg + ms(Math.abs(amt), c) + '</span>', 'la-r b', W) + box(0, y + 25, W, 14, 'track') + box(Math.min(lo * sw, W - 4), y + 25, Math.max(4, (hi - lo) * sw), 14, (w === 'now' ? 'f1' : cls[w]) + ' growx', i);
      }
    }
    seq.forEach(function (s, i) { put(i, run, run + s[2], s[0], s[1], s[2]); run += s[2]; mk.push({ k: s[0], t: s[0] === 'out' && (s[1] === 'Withdrawn') ? 'Withdrawn to you' : s[1], f: (s[0] === 'up' || s[0] === 'down' ? m : pence)(Math.abs(s[2]), c), n: (notes && notes[s[0]]) || '', way: s[0] }); });
    put(k - 1, 0, end, 'now', 'Now', end); mk.push({ k: '', t: 'Now', f: m(end, c), n: 'what is left after all of it', way: 'now' });
    H = wide ? 250 : 6 + k * 52;
    return { H: H, h: (wide ? svg(W, H, '<path class="ax" d="M0 216.5H' + W + '"></path>') : '') + h, mk: mk, sel: Math.max(0, seq.length - 1), aria: 'How it got to what it is now', key: [] };
  }

  /* ---------- a kind's small picture, for a tile and a row ---------- */
  function mini(r, s) {
    var b = '', i, p, f = 'f1', c = r.fam;
    function R(x, y, w, h, k) { return '<rect class="' + k + '" x="' + x + '" y="' + y + '" width="' + w + '" height="' + Math.max(0, h) + '"></rect>'; }
    if (c === 'house') { p = r.loan / r.v; b = '<path class="f1" d="M3 23 24 5 45 23Z"></path>' + R(9, 23, 30, 21, f) + R(9, 44 - 21 * p, 30, 21 * p, 'loan'); }
    else if (c === 'build') { p = r.loan / r.sanctioned * 6; for (i = 0; i < 6; i++) b += R(12, 38 - i * 6.6, 24, 5, i + 1 <= p ? f : 'soft'); }
    else if (c === 'stairs') { p = (NOW - n(r.opened)) / (n(r.matures) - n(r.opened)); for (i = 0; i < 6; i++) b += R(4 + i * 7, 26, 5.5, 18, (i + 0.5) / 6 <= p ? 'in' : 'in fut') + (i ? R(4 + i * 7, 25 - i * 3.4, 5.5, i * 3.4, (i + 0.5) / 6 <= p ? 'up' : 'up fut') : ''); }
    else if (c === 'months') { for (i = 0; i < 25; i++) b += R(5 + (i % 5) * 8, 5 + Math.floor(i / 5) * 8, 6, 6, i / 25 < r.npaid / 60 ? 'up' : 'soft'); }
    else if (c === 'block') { p = r.cost / r.price; b = p <= 1 ? R(6, 6, 36, 38 * (1 - p), 'up') + R(6, 6 + 38 * (1 - p), 36, 38 * p, 'in') : R(6, 6, 36, 38 * (1 - 1 / p), 'dn') + R(6, 6 + 38 * (1 - 1 / p), 36, 38 / p, 'in'); }
    else if (c === 'account') { p = r.bal.map(function (q) { return q[1]; }); var mx = Math.max.apply(0, p), pt = p.map(function (q, j) { return (4 + 40 * j / (p.length - 1)) + ' ' + (44 - 36 * q / mx); }); b = '<path class="' + (r.gain >= 0 ? 'up' : 'dn') + '" d="M4 44L' + pt.join('L') + 'V44Z"></path><path class="in" d="M4 44L4 ' + (44 - 36 * p[0] / mx * 0.94) + 'L44 ' + (44 - 36 * Math.min(r.put - r.out - r.fee, mx * 0.99) / mx) + 'V44Z"></path><path class="mln" d="M' + pt.join('L') + '"></path>'; }
    else if (c === 'pension') { b = '<path class="f1" d="M7 45V21a17 17 0 0 1 34 0V45Z"></path><path class="keyh" d="M24 19a4.5 4.5 0 0 1 2.4 8.3L28 36H20l1.6-8.7A4.5 4.5 0 0 1 24 19Z"></path>'; }
    else if (c === 'policy') { b = '<path class="f1" d="M4 24a20 18 0 0 1 40 0Z"></path>' + R(23, 24, 2.4, 6, f); for (i = 0; i < 10; i++) b += R(5 + i * 3.9, 33, 2.7, 11, i < 5 ? 'in' : 'in fut'); }
    else if (c === 'cash') { p = r.v / Math.max.apply(0, r.bal.map(function (q) { return q[1]; })); b = R(8, 6, 32, 38, 'soft') + R(8, 44 - 38 * p, 32, 38 * p, f); }
    else b = '<rect class="gapo" x="6" y="6" width="36" height="38" rx="5"></rect>' + R(17, 18, 14, 26, f);
    return '<svg class="mini" width="' + s + '" height="' + s + '" view' + 'Box="0 0 48 48" aria-hidden="true">' + b + '</svg>';
  }

  /* ---------- a picture on the page: what is read, the picture, its key ---------- */
  function key(ks, extra) {
    if (!ks || !ks.length) return '';
    var w = { 'in': 'Put in', out: 'Withdrawn', fee: 'Fee', up: 'Rise or gain', down: 'Fall or loss' };
    return '<div class="ky">' + (extra || '') + ks.map(function (q) { return '<span>' + ico(q) + w[q] + '</span>'; }).join('') + '</div>';
  }
  function readout(p) { return '<div class="ro' + (p.cells ? ' ro3' : '') + '" aria-live="polite"><span class="ro-k"></span><span class="ro-w"><b class="ro-t"></b><span class="ro-n"></span></span><b class="ro-f"></b></div>' + (p.cells ? '<div class="ro-c"></div>' : ''); }
  function stage(p) { return '<div class="stage" role="slider" tabindex="0" aria-label="' + p.aria + '. Arrow keys read each part." aria-valuemin="0" aria-valuemax="' + (p.mk.length - 1) + '" style="height:' + p.H + 'px">' + p.h + '</div>'; }
  function draw(host, make, first) {
    var W = Math.floor(host.clientWidth); if (!W) return;
    var p = make(W), keep = !first && host.__p ? host.__p.sel : p.sel;
    host.__make = make; host.__w = W; p.def = p.sel; p.sel = Math.min(keep, p.mk.length - 1); host.__p = p;
    host.innerHTML = readout(p) + stage(p) + key(p.key, p.time ? '<span><i class="ln-k"></i>Value</span>' : '') + (p.note ? '<p class="pn">' + p.note + '</p>' : '');
    if (!first || calm) host.classList.add('still'); else host.classList.remove('still');
    show(host, p.sel);
  }
  function hidden(el) { return !!el.closest('.hide'); }
  function show(host, i) {
    var p = host.__p; if (!p) return;
    i = Math.max(0, Math.min(p.mk.length - 1, i)); p.sel = i;
    var q = p.mk[i], s = host.querySelector('.stage');
    host.querySelector('.ro').classList.toggle('nok', !q.k); host.querySelector('.ro-k').innerHTML = q.k ? ico(q.k) : '';
    host.querySelector('.ro-t').innerHTML = q.t; host.querySelector('.ro-n').innerHTML = hue(q.n); host.querySelector('.ro-f').innerHTML = q.f;
    s.querySelectorAll('.on').forEach(function (e) { e.classList.remove('on'); });
    s.querySelectorAll('[data-i="' + i + '"]').forEach(function (e) { e.classList.add('on'); });
    s.classList.toggle('has', !p.time);
    if (p.time) {
      var c = s.querySelector('.cur'), d = s.querySelector('.cdot'), r = p.r; c.style.left = q.x + 'px'; d.style.left = q.x + 'px'; d.style.top = (q.y || 0) + 'px'; d.style.display = q.y === null ? 'none' : '';
      var o = flowAt(r, q.d, 'out') + (r.fam === 'months' ? 0 : flowAt(r, q.d, 'fee')), inn = flowAt(r, q.d, 'in'), g = q.v === null || inn === null ? null : q.v + o - inn;
      host.querySelector('.ro-c').innerHTML = '<span>' + (inn === null ? '<small>Put in</small>Not on record' : ico('in') + '<small>Put in</small>' + m(inn, r.ccy)) + '</span><span>' + (o ? ico(r.fam === 'months' ? 'got' : 'out') : '') + '<small>' + (r.fam === 'months' ? 'Paid to Mani' : (host.__w < 420 ? 'Withdrawn' : 'Withdrawn, with fees')) + '</small>' + (o ? pence(+o.toFixed(2), r.ccy) : 'Nothing') + '</span><span>' + (g === null ? '<small>Gain</small>Not known' : ico(g >= 0 ? 'up' : 'down') + '<small>' + (g >= 0 ? 'Gain' : 'Loss') + '</small>' + m(g, r.ccy)) + '</span>';
    }
    s.setAttribute('aria-valuenow', i);
    var t = document.createElement('i'); t.innerHTML = q.t + ', ' + q.f + (q.n ? ', ' + q.n : '');
    if (hidden(host)) t.querySelectorAll('.m').forEach(function (e) { e.textContent = 'amount hidden'; });
    s.setAttribute('aria-valuetext', t.textContent.replace(/▲ /g, 'up ').replace(/▼ /g, 'down '));
    if (host.__on) host.__on(q, i);
  }
  function at(host, ev) {
    var p = host.__p, s = host.querySelector('.stage'), b = s.getBoundingClientRect(), z = b.width / s.offsetWidth || 1, x = (ev.clientX - b.left) / z, best = 0, e;
    if (p.time) { p.mk.forEach(function (q, i) { if (Math.abs(q.x - x) < Math.abs(p.mk[best].x - x)) best = i; }); return best; }
    e = document.elementFromPoint(ev.clientX, ev.clientY); e = e && e.closest('[data-i]');
    return e && s.contains(e) ? +e.getAttribute('data-i') : -1;
  }

  /* ---------- what if: one figure changed, the same picture drawn again, never saved ---------- */
  function clone(r, o) { var c = {}, k; for (k in r) c[k] = r[k]; for (k in o) c[k] = o[k]; return c; }
  var WI = {
    house: function (r) { var st = r.ccy === 'INR' ? 100000 : 5000; return { l: 'If it were valued at', min: Math.round(r.v * 0.75 / st) * st, max: Math.round(r.v * 1.25 / st) * st, step: st, v: r.v, say: function (v) { return m(v, r.ccy); }, ap: function (v) { return clone(r, { v: v, gain: v - r.put, max: r.v * 1.25, wi: v }); }, out: function (q) { return [['Equity', m(q.v - r.loan, r.ccy)], [q.gain >= 0 ? 'Gain' : 'Loss', moved(q.gain, r.ccy)]]; } }; },
    stairs: function (r) { return { l: 'If the rate were', min: Math.max(1, r.pct - 3), max: r.pct + 3, step: 0.05, v: r.pct, say: function (v) { return (+v).toFixed(2) + '%'; }, ap: function (v) { var q = clone(r, { pct: +v, wi: v, max: r.per === 4 ? r.put * Math.pow(1 + (r.pct + 3) / 400, r.bal.length - 1) : r.put * Math.pow(1 + (r.pct + 3) / 100, (n(r.matures) - n(r.opened)) / 365.25) }); return q; }, out: function (q) { var s = steps(q), e = s[s.length - 1][1]; return [['At maturity', m(e, r.ccy)], ['Interest', moved(e - r.put, r.ccy)]]; } }; },
    block: function (r) { var st = r.price > 60 ? 0.5 : 0.1; return { l: 'If the price were', min: +(r.price * 0.6).toFixed(1), max: +(r.price * 1.5).toFixed(1), step: st, v: r.price, say: function (v) { return m(+v, r.ccy, 2); }, ap: function (v) { return clone(r, { price: +v, v: r.units * v, gain: r.units * v - r.put, max: r.price * 1.5, wi: v }); }, out: function (q) { return [['Worth', m(q.v, r.ccy)], [q.gain >= 0 ? 'Gain' : 'Loss', moved(q.gain, r.ccy)]]; } }; },
    pension: function (r) { return { l: 'If it grew each year by', min: 0, max: 10, step: 0.5, v: 5, words: 1, say: function (v) { return (+v).toFixed(1) + '%'; }, out: function (q, v) { return [['In 10 years', m(r.v * Math.pow(1 + v / 100, 10), r.ccy)], ['Of it, growth', moved(r.v * (Math.pow(1 + v / 100, 10) - 1), r.ccy)]]; } }; },
    cash: function (r) { return r.pct ? { l: 'If the rate were', min: 0, max: 8, step: 0.1, v: r.pct, words: 1, say: function (v) { return (+v).toFixed(1) + '%'; }, out: function (q, v) { return [['Interest in a year', moved(r.v * v / 100, r.ccy)], ['On today’s', m(r.v, r.ccy)]]; } } : null; },
    account: function (r) { return r.id === 'ppf' ? null : { l: 'If the balance were', min: Math.round(r.v * 0.7 / 100) * 100, max: Math.round(r.v * 1.3 / 100) * 100, step: r.v > 10000 ? 20 : 10, v: r.v, say: function (v) { return m(+v, r.ccy); }, ap: function (v) { return clone(r, { v: +v, gain: +v + r.out + r.fee - r.put, wi: v }); }, out: function (q) { return [[q.gain >= 0 ? 'Gain' : 'Loss', moved(q.gain, r.ccy)], ['Of what went in', pc(q.gain / r.put * 100)]]; } }; }
  };
  function whatIf(r) {
    var w = WI[r.fam] && WI[r.fam](r); if (!w) return '';
    return '<div class="wi" data-wi="1"><div class="wi-h"><span class="wi-c">What if</span><span class="wi-l">' + w.l + ' <b class="wi-v"></b></span><button type="button" class="wi-r" data-wi-reset="1" hidden>Back to the record</button></div><input type="range" min="' + w.min + '" max="' + w.max + '" step="' + w.step + '" value="' + w.v + '" aria-label="What if: ' + w.l.toLowerCase() + '"><div class="wi-o"></div><p class="wi-n">Only to look at. It is not a forecast and nothing is saved.</p></div>';
  }
  function wiRun(el, first) {
    var card = el.closest('[data-card]'), r = by[card.getAttribute('data-card')], w = WI[r.fam](r), inp = el.querySelector('input'), v = +inp.value, q = w.ap && v !== w.v ? w.ap(v) : r;
    el.querySelector('.wi-v').innerHTML = w.say(v); inp.setAttribute('aria-valuetext', hidden(el) && /class="m/.test(w.say(v)) ? 'amount hidden' : el.querySelector('.wi-v').textContent);
    el.querySelector('.wi-o').innerHTML = w.out(q, v).map(function (o) { return '<span><small>' + o[0] + '</small><b>' + o[1] + '</b></span>'; }).join('');
    el.querySelector('[data-wi-reset]').hidden = v === w.v; el.classList.toggle('moved', v !== w.v);
    if (!first && w.ap) { var host = card.querySelector('.pic.main'); draw(host, function (W) { return host.__kind(q, W); }, false); host.classList.toggle('iffy', v !== w.v); }
  }

  /* ---------- one record ---------- */
  function moves(r, k) {
    if (!r.pays.length) return '';
    var rows = r.pays.slice().reverse(), total = rows.length, one = r.fam === 'months' ? 'payouts' : r.fam === 'policy' ? 'premiums' : 'payments';
    return '<div class="sec"><div class="ctl"><h3 class="mp-hl ttl">' + (r.fam === 'months' ? 'Payouts' : r.fam === 'policy' ? 'Premiums' : 'Payments') + '</h3><span class="mp-foot mp-ink2">newest first</span></div><div class="mvs">' + rows.slice(0, k || 4).map(function (p) { return mvRow(p, r); }).join('') + '</div>' + (total > 5 ? '<button type="button" class="mp-btn mp-btn-plain mp-btn-small" data-all="1">Show all ' + total + ' ' + one + '</button>' : '') + '</div>';
  }
  function mvRow(p, r) { var out = p[2] === 'out' || p[2] === 'fee'; return '<div class="mv">' + ico(p[2]) + '<span class="mv-t"><b>' + (p[2] === 'fee' ? 'Fee, withdrawn' : r.fam === 'policy' ? 'Premium' : WAY[p[2]]) + '</b><small>' + day(p[0]) + '</small></span><b class="mv-a c-' + (p[2] === 'got' ? 'up' : p[2]) + '">' + (out ? '\u2212' : '+') + m(p[1], r.ccy, p[1] % 1 ? 2 : 0) + '</b></div>'; }
  function facts(r) { return '<div class="fcs">' + r.facts.map(function (f) { return '<div>' + '<span class="fc-l">' + (f[3] ? ico(f[3]) : '') + f[0] + '</span><b class="' + (f[3] === 'up' ? 'c-up' : f[3] === 'down' ? 'c-down' : '') + '">' + (f[3] === 'up' ? '▲ ' : f[3] === 'down' ? '▼ ' : '') + f[1] + '</b><small>' + hue(f[2]) + '</small></div>'; }).join('') + '</div>'; }
  function gainChip(r) { return r.gain === null ? '<span class="gc gc-no">Rise or fall not known yet</span>' : '<span class="gc ' + (r.gain >= 0 ? 'gc-up' : 'gc-down') + '">' + tri(r.gain) + m(r.gain, r.ccy) + ' · ' + pc(r.gain / r.put * 100) + '</span>'; }
  function head(r, back) {
    return '<div class="sec hdr">' + (back ? '<button type="button" class="backl" data-back="1">' + lc(I.back) + back + '</button>' : '') + '<div class="rh"><div class="rh-t"><span class="mp-foot mp-ink2">' + r.owner + ' · ' + r.country + ' · ' + r.kind + '</span><h2 class="mp-t2 ttl">' + r.name + '</h2></div><div class="rh-a"><button type="button" class="mp-btn mp-btn-tinted mp-btn-small" title="Opens the chat">' + lc(I.chat) + 'Ask</button><button type="button" class="mp-btn mp-btn-tinted mp-btn-small" title="Opens the chat">' + lc(I.pen) + 'Update</button></div></div><div class="rh-v"><span class="mp-num-l">' + m(r.v, r.ccy) + '</span>' + (r.ccy === 'INR' ? '<span class="mp-sub mp-ink2">' + m(r.g.v) + '</span>' : '') + gainChip(r) + (r.estimate ? '<span class="gc gc-no">An estimate</span>' : '') + '</div></div>';
  }
  function asks(r) { return '<div class="sec"><h3 class="mp-hl ttl">What would fill this in</h3><div class="ak">' + [['in', 'Say what was put in, and when', 'Then it shows its gain or loss, and its yearly rate.'], ['', 'Send an older statement', 'Then it shows whether it rose or fell since.'], ['', r.cls === 'cash' ? 'Say the rate it pays' : 'Say which plan or account it is', r.cls === 'cash' ? 'Then it shows a year’s interest.' : 'Then it gets its own kind’s picture.']].map(function (a) { return '<button type="button" class="akb" title="Opens the chat">' + (a[0] ? ico(a[0]) : '<span class="wy wy-no">' + lc(I.file) + '</span>') + '<span><b>' + a[1] + '</b><small>' + a[2] + '</small></span>' + lc(I.go) + '</button>'; }).join('') + '</div><p class="pn">Each opens the chat. Nothing is added on this page.</p></div>'; }
  var TITLE = { house: 'What it has been worth', build: 'What is drawn, and how long is left', stairs: 'How it grows', months: 'What it pays each month', account: 'Where the money is', block: 'What you hold, at its price', pension: 'What it has been worth', policy: 'What you pay in, and what it pays', cash: 'The level', one: 'What is on record' };
  function sheet(opt, r, back) {
    var t = opt === '1a' ? TITLE[r.fam] : opt === '1b' ? 'On any day' : 'How it got here', body;
    body = '<div class="sec"><h3 class="mp-hl ttl">' + t + '</h3><div class="pic main" data-pic="' + opt + '"></div>' + (opt !== '1b' ? whatIf(r) : '') + (opt === '1c' ? '<div class="det"></div>' : '') + '</div>';
    if (opt === '1a' && r.fam === 'account') body += '<div class="sec"><h3 class="mp-hl ttl">Day by day</h3><div class="pic second" data-pic="1b"></div></div>';
    return '<article class="rec va-rec" data-card="' + r.id + '" aria-label="' + r.owner + ', ' + r.name + '">' + head(r, back) + body + (r.fam === 'one' ? asks(r) : '') + '<div class="sec">' + facts(r) + '</div>' + (opt === '1c' ? '' : moves(r)) + '</article>';
  }
  function wayNotes(r) { var c = function (w) { return r.pays.filter(function (p) { return p[2] === w; }).length; }; return { 'in': r.pays.length && c('in') ? c('in') + (r.fam === 'policy' ? ' premiums' : ' payments') : 'on ' + day(r.opened), out: r.fam === 'months' ? r.npaid + ' payouts to Mani' : (c('out') === 1 ? 'once' : c('out') + ' times') + (r.fee ? '; ' + pence(+(r.out + r.fee).toFixed(2), r.ccy) + ' with the fees' : ''), fee: c('fee') + ' fees, counted as withdrawn', up: r.fam === 'house' ? 'every rise between two valuations' : r.gain > 0 ? pc(r.gain / r.put * 100) + ' of what went in' : '', down: r.fam === 'house' ? 'every fall between two valuations' : r.gain !== null ? pc(r.gain / r.put * 100) + ' of what went in' : '' }; }
  function makeKind(opt) {
    return function (r, W) {
      if (opt === '1a') return PIC[r.fam](r, W);
      if (opt === '1b') return r.fam === 'one' ? PIC.one(r, W) : timeline(r, W, { future: 1 });
      var st = trailOf(r); return st ? trail(st, r.v, r.ccy, W, wayNotes(r)) : PIC.one(clone(r, { bal: r.bal.slice(-1) }), W);
    };
  }
  function detail(card, q) {
    var r = by[card.getAttribute('data-card')], d = card.querySelector('.det'); if (!d || r.fam === 'one' || r.put === null) return;
    var w = q.way === 'up' && r.fam === 'months' ? 'got' : q.way, rows = r.pays.filter(function (p) { return p[2] === w; }).reverse(), h = '', c = r.ccy;
    if (rows.length) h = rows.slice(0, 3).map(function (p) { return mvRow(p, r); }).join('') + (rows.length > 3 ? '<button type="button" class="mp-btn mp-btn-plain mp-btn-small" data-all="' + w + '">Show all ' + rows.length + '</button>' : '');
    else if ((q.way === 'up' || q.way === 'down') && r.fam === 'house') r.bal.forEach(function (b, i) { var x = i ? b[1] - r.bal[i - 1][1] : 0; if (x && x > 0 === (q.way === 'up')) h = '<div class="mv">' + ico(q.way) + '<span class="mv-t"><b>Valued at ' + m(b[1], c) + '</b><small>' + day(b[0]) + '</small></span><b class="mv-a c-' + q.way + '">' + tri(x) + m(x, c) + '</b></div>' + h; });
    else if (q.way === 'up' && r.fam === 'stairs') h = r.bal.filter(function (b, i) { return i && n(b[0]) <= NOW; }).slice(-3).reverse().map(function (b) { var i = r.bal.indexOf(b); return '<div class="mv">' + ico('up') + '<span class="mv-t"><b>Interest added</b><small>' + day(b[0]) + '</small></span><b class="mv-a c-up">+' + m(b[1] - r.bal[i - 1][1], c) + '</b></div>'; }).join('');
    else if (q.way === 'now' && r.loan) h = '<div class="mv"><span class="wy wy-no"></span><span class="mv-t"><b>' + r.loan_name + ' on it</b><small>the bank’s part</small></span><b class="mv-a">' + m(r.loan, c) + '</b></div><div class="mv"><span class="wy wy-no"></span><span class="mv-t"><b>Equity</b><small>your part</small></span><b class="mv-a">' + m(r.v - r.loan, c) + '</b></div>';
    else h = '<div class="mv">' + (q.k ? ico(q.k) : '<span class="wy wy-no"></span>') + '<span class="mv-t"><b>' + (r.fam === 'block' ? r.units.toLocaleString('en-GB') + ' ' + r.word + ' × ' + m(q.way === 'in' ? r.cost : r.price, c, 2) : r.name) + '</b><small>' + (q.way === 'in' ? 'since ' + day(r.opened) : q.way === 'now' ? 'on ' + day(r.bal[r.bal.length - 1][0] > D.today ? D.today : r.bal[r.bal.length - 1][0]) : (r.fam === 'block' ? 'the price now against what was paid' : 'what is there now and what left, less what went in')) + '</small></span><b class="mv-a">' + q.f + '</b></div>';
    d.innerHTML = '<h4 class="dt-h">' + q.t + ', from the records</h4>' + h;
  }
  function fill(root) {
    root.querySelectorAll('.pic[data-pic]').forEach(function (host) {
      if (host.__p) return;
      var card = host.closest('[data-card]'), r = by[card.getAttribute('data-card')], opt = optOf(host.getAttribute('data-pic')), mk = makeKind(opt);
      host.__kind = mk; if (opt === '1c') host.__on = function (q) { detail(card, q); };
      draw(host, function (W) { return mk(r, W); }, true);
      if (host.classList.contains('main')) { var w = card.querySelector('[data-wi]'); if (w) wiRun(w, true); }
    });
  }

  /* ---------- 1a: the map ---------- */
  function squarify(items, x, y, w, h) {
    var tot = items.reduce(function (s, i) { return s + i.v; }, 0), out = [], row = [], rest = items.slice(), k = w * h / tot;
    function worst(r, s) { var sum = 0, mx = 0, mn = 1e12; r.forEach(function (i) { var a = i.v * k; sum += a; mx = Math.max(mx, a); mn = Math.min(mn, a); }); return Math.max(s * s * mx / (sum * sum), sum * sum / (s * s * mn)); }
    function lay(r) {
      var sum = r.reduce(function (s, i) { return s + i.v * k; }, 0), o = 0;
      if (w >= h) { var cw = sum / h; r.forEach(function (i) { var hh = i.v * k / cw; out.push({ i: i, x: x, y: y + o, w: cw, h: hh }); o += hh; }); x += cw; w -= cw; }
      else { var ch = sum / w; r.forEach(function (i) { var ww = i.v * k / ch; out.push({ i: i, x: x + o, y: y, w: ww, h: ch }); o += ww; }); y += ch; h -= ch; }
    }
    while (rest.length) { var s = Math.min(w, h), nx = rest[0]; if (!row.length || worst(row.concat(nx), s) <= worst(row, s)) { row.push(nx); rest.shift(); } else { lay(row); row = []; } }
    if (row.length) lay(row);
    return out;
  }
  function kindSum(c) { var s = { v: 0, put: 0, out: 0, fee: 0, up: 0, down: 0, n: 0, rest: 0 }; D.recs.forEach(function (r) { if (r.cls !== c) return; s.n++; s.v += r.g.v; if (r.gain === null) { s.rest += r.g.v; return; } s.put += r.g.put; s.out += r.g.out; s.fee += r.g.fee; if (r.g.gain >= 0) s.up += r.g.gain; else s.down -= r.g.gain; }); return s; }
  function has(r, w) { return r.gain === null ? w === 'no' ? r.g.v : 0 : w === 'in' ? r.g.put : w === 'out' ? r.g.out + r.g.fee : w === 'fee' ? r.g.fee : w === 'up' ? Math.max(0, r.g.gain) : w === 'down' ? Math.max(0, -r.g.gain) : 0; }
  function stripH(r, h) { if (r.gain === null) return 0; var g = r.g.gain; return Math.max(4, (g >= 0 ? g / (r.g.v + r.g.out + r.g.fee) : -g / (r.g.v - g)) * h); }
  function strip(r, h) { if (r.gain === null) return ''; var g = r.g.gain; return '<i class="vst ' + (g >= 0 ? 'up' : 'hx') + '" style="height:' + stripH(r, h).toFixed(1) + 'px"></i>'; }
  function tileFace(r, w, h, lit, deep) {
    var a = lit ? has(r, lit) : r.g.v, words = w > 62 && h > 40 ? (deep ? 54 : h > 74 ? 40 : 26) : 0, sh = lit ? 0 : stripH(r, h), room = h - sh - words - 4, big = Math.min(w - 20, room - 14, deep ? 210 : 190);
    return strip(r, h) + (big > 24 ? '<span class="tm" style="top:' + (sh + room / 2).toFixed(1) + 'px">' + mini(r, Math.round(big)) + '</span>' : '') + (w > 62 && h > 40 ? '<span class="tt">' + (deep || h > 74 ? '<span class="tn">' + r.name + '</span>' : '') + '<b>' + (lit ? (a ? (lit === 'up' ? '▲ ' : lit === 'down' ? '▼ ' : '') + ms(a) : '') : ms(r.g.v)) + '</b></span>' : '');
  }
  function map(W, H, s, small) {
    var out = '', ks;
    if (s.kind) {
      squarify(D.recs.filter(function (r) { return r.cls === s.kind; }).map(function (r) { return { v: r.g.v, r: r }; }).sort(function (a, b) { return b.v - a.v; }), 0, 0, W, H).forEach(function (t) {
        var r = t.i.r, on = s.lit && has(r, s.lit);
        out += '<button type="button" class="mt deep' + (s.lit ? on ? ' lit l-' + s.lit : ' dim' : '') + '" data-rec="' + r.id + '" style="left:' + t.x.toFixed(1) + 'px;top:' + t.y.toFixed(1) + 'px;width:' + (t.w - 4).toFixed(1) + 'px;height:' + (t.h - 4).toFixed(1) + 'px" aria-label="' + r.name + '. Open it">' + tileFace(r, t.w, t.h, s.lit, true) + '</button>';
      });
      return out;
    }
    ks = D.cls.map(function (c) { return { id: c[0], name: c[1], v: kindSum(c[0]).v, s: kindSum(c[0]) }; }).sort(function (a, b) { return b.v - a.v; });
    squarify(ks, 0, 0, W, H).forEach(function (t) {
      var k = t.i, hd = small ? 22 : t.w > 90 ? 50 : 42, lit = s.lit ? { 'in': k.s.put, out: k.s.out + k.s.fee, fee: k.s.fee, up: k.s.up, down: k.s.down, no: k.s.rest }[s.lit] : k.v, inn = '';
      squarify(D.recs.filter(function (r) { return r.cls === k.id; }).map(function (r) { return { v: r.g.v, r: r }; }).sort(function (a, b) { return b.v - a.v; }), 4, hd, t.w - 12, t.h - hd - 8).forEach(function (q) {
        var r = q.i.r, on = s.lit && has(r, s.lit);
        inn += '<span class="mt' + (s.lit ? on ? ' lit l-' + s.lit : ' dim' : '') + (s.rec === r.id ? ' cur1' : '') + '" data-hov="' + r.id + '" style="left:' + q.x.toFixed(1) + 'px;top:' + q.y.toFixed(1) + 'px;width:' + Math.max(3, q.w - 3).toFixed(1) + 'px;height:' + Math.max(3, q.h - 3).toFixed(1) + 'px">' + (small ? strip(r, q.h) : tileFace(r, q.w, q.h, s.lit)) + '</span>';
      });
      var nm = k.name === 'Deposits and policies' && t.w < 200 ? 'Deposits' : k.name;
      out += '<button type="button" class="mk" data-kind="' + k.id + '" style="left:' + t.x.toFixed(1) + 'px;top:' + t.y.toFixed(1) + 'px;width:' + (t.w - 4).toFixed(1) + 'px;height:' + (t.h - 4).toFixed(1) + 'px" aria-label="' + k.name + ', ' + k.s.n + ' records. Go in"><span class="mk-h' + (t.w < 72 ? ' nar' : '') + '"><b>' + nm + '</b>' + (small ? '' : '<span>' + (lit ? ms(lit) : 'none') + (s.lit || t.w < 170 ? '' : ' · ' + pc(k.v / D.sum.v * 100)) + '</span>') + '</span>' + inn + '</button>';
    });
    return out;
  }
  function chips(s) {
    var S = D.sum;
    return '<div class="chs" role="group" aria-label="Light up the map by what the money did">' + [['in', 'Put in', S.put], ['out', 'Withdrawn', S.out + S.fee], ['fee', 'Of it, fees', S.fee], ['up', 'Rose', S.up], ['down', 'Fell', S.down], ['no', 'Not known yet', S.rest]].map(function (c) {
      return '<button type="button" class="ch ch-' + c[0] + '" data-lit="' + c[0] + '" aria-pressed="' + (s.lit === c[0]) + '">' + (c[0] === 'no' ? '<span class="wy wy-no">' + lc(I.q) + '</span>' : ico(c[0])) + '<span><small>' + c[1] + '</small><b class="' + (c[0] === 'up' ? 'c-up' : c[0] === 'down' ? 'c-down' : '') + '">' + (c[0] === 'up' ? '▲ ' : c[0] === 'down' ? '▼ ' : c[0] === 'out' || c[0] === 'fee' ? '\u2212' : '') + m(c[2]) + '</b></span></button>';
    }).join('') + '</div>';
  }
  function recRow(r, extra) { return '<button type="button" class="rw" data-rec="' + r.id + '">' + mini(r, 40) + '<span class="rw-t"><b>' + r.name + '</b><small>' + r.owner + ' · ' + r.kind + (extra || '') + '</small></span><span class="rw-v"><b>' + m(r.v, r.ccy) + '</b>' + (r.gain === null ? '<small>not known yet</small>' : '<small class="' + (r.gain >= 0 ? 'c-up' : 'c-down') + '">' + tri(r.gain) + pc(r.gain / r.put * 100) + '</small>') + '</span></button>'; }
  function next() {
    var q = [['saver', '2027-01-09', 'Matures', by.saver.at, 'GBP'], ['mis', '2027-01-10', 'Pays Mani', 5550, 'INR'], ['fd', '2027-03-15', 'Interest added', by.fd.bal[12][1] - by.fd.bal[11][1], 'INR'], ['policy', '2027-08-14', 'Premium due', 48500, 'INR'], ['build', by.build.handover, 'Handover expected', 0, '']];
    return '<section class="mp-card cpad2"><div class="ctl"><h2 class="mp-hl ttl">Coming next</h2><span class="mp-foot mp-ink2">from the records</span></div>' + q.map(function (a) { return '<button type="button" class="rw" data-rec="' + a[0] + '">' + mini(by[a[0]], 40) + '<span class="rw-t"><b>' + by[a[0]].name + '</b><small>' + a[2] + ', ' + day(a[1]) + '</small></span><span class="rw-v"><b class="' + (a[0] === 'policy' ? 'c-in' : 'c-up') + '">' + (a[3] ? (a[0] === 'fd' ? '▲ ' : a[0] === 'policy' ? '' : '+') + m(a[3], a[4]) : '') + '</b></span></button>'; }).join('') + '</section>';
  }
  function grew(s) {
    var L = D.recs.filter(function (r) { return r.gain !== null; }).sort(function (a, b) { return b.g.gain - a.g.gain; }), pick = [L[0], L[1], L[2], L[L.length - 2], L[L.length - 1]], mx = L[0].g.gain;
    return '<section class="mp-card cpad2"><div class="ctl"><h2 class="mp-hl ttl">Rose most, and fell</h2><span class="mp-foot mp-ink2">against what went in</span></div>' + pick.map(function (r) { var g = r.g.gain; return '<button type="button" class="rw" data-rec="' + r.id + '">' + mini(r, 40) + '<span class="rw-t"><b>' + r.name + '</b><span class="gb"><i class="' + (g >= 0 ? 'up' : 'hx') + '" style="width:' + Math.max(2, Math.abs(g) / mx * 100) + '%"></i></span></span><span class="rw-v"><b class="' + (g >= 0 ? 'c-up' : 'c-down') + '">' + tri(g) + m(g) + '</b><small>' + pc(g / r.g.put * 100) + '</small></span></button>'; }).join('') + '</section>';
  }
  function hoverWords(s) {
    var r = s.hov && by[s.hov], k;
    if (r) return mini(r, 36) + '<span class="rw-t"><b>' + r.name + '</b><small>' + r.owner + ' · ' + r.kind + '</small></span><span class="rw-v"><b>' + m(r.v, r.ccy) + '</b><small>' + (r.gain === null ? 'rise or fall not known yet' : moved(r.gain, r.ccy)) + '</small></span>';
    if (s.hovk || s.kind) { k = kindSum(s.hovk || s.kind); return '<span class="rw-t"><b>' + D.cls.filter(function (c) { return c[0] === (s.hovk || s.kind); })[0][1] + '</b><small>' + k.n + ' records · ' + pc(k.v / D.sum.v * 100) + ' of what we own</small></span><span class="rw-v"><b>' + m(k.v) + '</b><small>' + (k.up ? moved(k.up) : '') + (k.down ? ' ' + moved(-k.down) : '') + '</small></span>'; }
    return '<span class="rw-t"><b>Area is value, green is what it grew by, red stripes what it lost</b><small>Point at a part to read it. Tap a kind to go in, then a record to open it.</small></span>';
  }
  function app1a(el, s, from) {
    var W = el.clientWidth, wide = W > 700, S = D.sum, h;
    if (s.rec) {
      h = sheet('1a', by[s.rec], wide ? '' : 'The map');
      if (wide) h = '<div class="o2"><div class="o2l"><button type="button" class="backl" data-back="1">' + lc(I.back) + 'The map</button><div class="map sm" style="height:300px"></div><div class="mp-card lst">' + D.recs.filter(function (r) { return r.cls === by[s.rec].cls; }).sort(function (a, b) { return b.g.v - a.g.v; }).map(function (r) { return recRow(r).replace('class="rw"', 'class="rw' + (r.id === s.rec ? ' here' : '') + '"' + (r.id === s.rec ? ' aria-current="true"' : '')); }).join('') + '</div></div>' + h + '</div>';
    } else {
      h = '<section class="mp-hero own"><div><span class="mp-hero-2 mp-sub">What we own · Household</span><span class="mp-num-hero">' + m(S.v) + '</span></div><p class="mp-hero-2 mp-foot">' + D.recs.length + ' records in the UK and India, £1 = ₹110.18</p></section>' + chips(s)
        + '<section class="mp-card mapc"><div class="maph">' + (s.kind ? '<button type="button" class="backl" data-up="1">' + lc(I.back) + 'All kinds</button>' : '') + '<div class="rdl" aria-live="polite">' + hoverWords(s) + '</div></div><div class="map" style="height:' + (wide ? 520 : s.kind ? 400 : 560) + 'px"></div></section>'
        + (s.kind ? '<section class="mp-card lst">' + D.recs.filter(function (r) { return r.cls === s.kind; }).sort(function (a, b) { return b.g.v - a.g.v; }).map(function (r) { return recRow(r); }).join('') + '</section>' : '<div class="pair">' + grew(s) + next() + '</div>');
    }
    el.innerHTML = '<div class="col4">' + h + '</div>';
    var mp = el.querySelector('.map');
    if (mp) { mp.innerHTML = map(mp.clientWidth, mp.clientHeight, s.rec ? { rec: s.rec } : s, !!s.rec); if (from && !calm && mp.animate) mp.animate([{ transformOrigin: from, transform: 'scale(.35)', opacity: 0 }, { transformOrigin: from, transform: 'none', opacity: 1 }], { duration: 420, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }); }
    if (s.rec && from && !calm) { var a = el.querySelector('.va-rec'); if (a.animate) a.animate([{ transform: 'translateY(16px) scale(.98)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 340, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }); }
    fill(el);
  }

  /* ---------- 1b: the timeline ---------- */
  var MS = D.months.map(function (q) { var y = +q.slice(0, 4), mo = +q.slice(5), e = Math.round(Date.UTC(y, mo, 0) / DAY); return { id: q, d: q === D.today.slice(0, 7) ? NOW : e, s: Math.round(Date.UTC(y, mo - 1, 1) / DAY) }; }), MI = MS.findIndex(function (q) { return q.d === NOW; });
  D.recs.forEach(function (r) { r.ser = MS.map(function (q) { if (n(r.opened) > q.d) return 0; var v = valueAt(r, q.d); if (v === null) v = flowAt(r, q.d, 'in') - flowAt(r, q.d, 'out') - flowAt(r, q.d, 'fee'); return Math.round(gbpOf(r, v || 0)); }); r.ser[MI] = r.g.v; });
  function events(i) {
    var a = MS[i].s, z = Math.round(Date.UTC(+MS[i].id.slice(0, 4), +MS[i].id.slice(5), 0) / DAY), L = [];
    if (MS[i].d === NOW) z = NOW;
    D.recs.forEach(function (r) {
      if (r.fam === 'months') { r.days.forEach(function (d) { if (n(d) >= a && n(d) <= z) L.push([d, r, 'got', r.each]); }); if (n(r.opened) >= a && n(r.opened) <= z) L.push([r.opened, r, 'in', r.put]); return; }
      r.pays.forEach(function (p) { if (n(p[0]) >= a && n(p[0]) <= z) L.push([p[0], r, p[2], p[1]]); });
      if (r.fam === 'stairs' || r.fam === 'house' || r.fam === 'pension' || r.fam === 'build') r.bal.forEach(function (b, j) { if (n(b[0]) < a || n(b[0]) > z) return; if (j) L.push([b[0], r, b[1] >= r.bal[j - 1][1] ? 'up' : 'down', Math.abs(b[1] - r.bal[j - 1][1])]); else if (r.fam === 'stairs') L.push([b[0], r, 'in', b[1]]); });
      if (r.fam === 'block' && n(r.opened) >= a && n(r.opened) <= z) L.push([r.opened, r, 'in', r.put]);
      if (r.fam === 'policy' && z > NOW) { var y = MS[i].id.slice(0, 4) + r.opened.slice(4); if (n(y) >= a && n(y) <= z) L.push([y, r, 'in', r.premium]); }
      if (r.matures && n(r.matures) >= a && n(r.matures) <= z) L.push([r.matures, r, 'mat', r.at]);
    });
    return L.sort(function (p, q) { return p[0] < q[0] ? 1 : -1; });
  }
  function app1b(el, s) {
    var W = el.clientWidth, wide = W > 700, N = MS.length, L = wide ? 292 : 16, Rr = wide ? 132 : 16, top = 14, H = wide ? 250 : 210, B = H - 26, cw = W - L - Rr, X = function (i) { return L + cw * i / (N - 1); }, h = '', order = ['property', 'pensions', 'investments', 'deposits', 'cash'], sums, max, base, k = 0;
    if (s.mi === undefined) s.mi = MI; if (!s.open) s.open = wide ? { property: 1, investments: 1 } : { investments: 1 };
    s.X = X; s.L = L; s.cw = cw;
    sums = MS.map(function (q, i) { return D.recs.reduce(function (t, r) { return t + r.ser[i]; }, 0); }); max = Math.max.apply(0, sums) * 1.06;
    var acc = MS.map(function () { return 0; }), bands = '', Y = function (v) { return B - v / max * (B - top); };
    order.forEach(function (c, j) {
      var lo = acc.slice(); D.recs.forEach(function (r) { if (r.cls === c) r.ser.forEach(function (v, i) { acc[i] += v; }); });
      var p = 'M' + X(0) + ' ' + Y(acc[0]), i; for (i = 1; i < N; i++) p += 'L' + X(i) + ' ' + Y(acc[i]); for (i = N - 1; i >= 0; i--) p += 'L' + X(i) + ' ' + Y(lo[i]);
      bands += '<path class="bn bn' + j + '" d="' + p + 'Z"></path>';
      if (wide) { var my2 = Y((acc[N - 1] + lo[N - 1]) / 2); }
    });
    h += '<section class="mp-hero own tlh"><div><span class="mp-hero-2 mp-sub" data-tl="when"></span><span class="mp-num-hero" data-tl="tot"></span></div><div class="tl-b"><button type="button" data-step="-1" aria-label="A month back">' + lc(I.back) + '</button>' + (reduce ? '' : '<button type="button" class="pl" data-play="1">' + lc(I.play) + '<span>Play</span></button>') + '<button type="button" data-step="1" aria-label="A month on">' + lc(I.go) + '</button><button type="button" class="pl" data-today="1">Today</button></div><p class="mp-hero-2 mp-foot" data-tl="say"></p></section>';
    h += '<section class="mp-card tlc"><div class="stage tl-s" role="slider" tabindex="0" aria-label="The date. Arrow keys move a month, Page Up and Page Down a year." aria-valuemin="0" aria-valuemax="' + (N - 1) + '" style="height:' + H + 'px">' + svg(W, H, bands + '<path class="ax" d="M' + L + ' ' + (B + 0.5) + 'H' + X(N - 1) + '"></path>');
    MS.forEach(function (q, i) { if (q.id.slice(5) === '01') h += lab(X(i), B + 5, q.id.slice(0, 4), i ? 'la-c' : ''); });
    h += box(X(MI), top, X(N - 1) - X(MI) + 1, B - top, 'veil') + lab(X(MI) + 6, 0, 'to come', '') + (wide ? '<div class="bn-k">' + order.slice().reverse().map(function (c) { return '<button type="button" data-tk="' + c + '"><i class="sw2 bn' + order.indexOf(c) + '"></i><span>' + D.cls[order.indexOf(c)][1] + '</span><b data-k="' + c + '"></b></button>'; }).join('') + '</div>' : '') + '<i class="cur tl-cur" style="height:' + (B - 4) + 'px"></i></div>';
    if (!wide) h += '<input class="tl-r" type="range" min="0" max="' + (N - 1) + '" value="' + s.mi + '" aria-label="The date" data-tl-r="1">';
    h += '<div class="tl-e"><div class="ctl"><h2 class="mp-hl ttl" data-tl="ev"></h2><span class="mp-foot mp-ink2" data-tl="evn"></span></div><div class="evs" data-tl="evs"></div></div></section>';
    h += '<section class="mp-card lanes" style="--L:' + L + 'px">' + key(['in', 'out', 'fee', 'up', 'down']) + D.cls.map(function (c) {
      var rs = D.recs.filter(function (r) { return r.cls === c[0]; }), op = !!s.open[c[0]];
      return '<button type="button" class="lk" data-tk="' + c[0] + '" aria-expanded="' + op + '">' + lc(I.go, 'lc-s chv3') + '<i class="sw2 bn' + order.indexOf(c[0]) + '"></i><b>' + c[1] + '</b><span class="mp-foot mp-ink2">' + rs.length + '</span><b class="lv" data-k="' + c[0] + '"></b></button>' + (op ? rs.map(function (r) { return laneRow(r, s, X, wide, N, W); }).join('') : '');
    }).join('') + '<i class="cur lane-cur"></i></section>';
    el.innerHTML = '<div class="col4">' + h + '</div>'; tlUpdate(el, s); fill(el);
  }
  function laneRow(r, s, X, wide, N, W) {
    var pos = function (d) { var i; if (d <= MS[0].d) return X(0); for (i = 1; i < MS.length; i++) if (d <= MS[i].d) return X(i - 1) + (X(i) - X(i - 1)) * (d - MS[i - 1].d) / (MS[i].d - MS[i - 1].d); return X(N - 1); }, a = pos(n(r.opened)), end = r.matures ? pos(n(r.matures)) : pos(NOW), y = wide ? 0 : 40, h = '', seen = {};
    h += box(a, y + 21, pos(Math.min(NOW, r.matures ? n(r.matures) : NOW)) - a, 4, 'll') + (r.matures ? box(pos(NOW), y + 21, end - pos(NOW), 4, 'll fut') : '');
    var ev = []; MS.forEach(function (q, i) { events(i).forEach(function (e) { if (e[1] === r) ev.push(e); }); });
    ev.forEach(function (e) { var x = pos(n(e[0])), fut = n(e[0]) > NOW ? ' fut' : ''; if (e[2] === 'mat') h += '<span class="lm fl" style="left:' + x + 'px;top:' + (y + 13) + 'px">' + lc(I.flag) + '</span>'; else if (e[2] === 'in' || e[2] === 'got' || e[2] === 'fee' || r.fam === 'stairs') h += '<i class="tk t-' + e[2] + fut + '" style="left:' + x + 'px;top:' + (y + (e[2] === 'fee' ? 34 : 14)) + 'px"></i>'; else h += '<span class="lm" style="left:' + x + 'px;top:' + (y + 13) + 'px">' + ico(e[2]) + '</span>'; });
    var op = s.exp === r.id;
    return '<div class="lr' + (op ? ' op' : '') + '"><button type="button" class="lrb" data-exp="' + r.id + '" aria-expanded="' + op + '"><span class="lr-n">' + mini(r, 28) + '<span><b>' + r.name + '</b><small>' + r.kind + '</small></span></span><b class="lv" data-r="' + r.id + '"></b></button><div class="lr-l" aria-hidden="true">' + h + '</div></div>' + (op ? '<div class="lr-x" data-card="' + r.id + '"><div class="pic" data-pic="1b"></div><button type="button" class="mp-btn mp-btn-plain mp-btn-small" data-rec="' + r.id + '">Open ' + r.name + '</button></div>' : '');
  }
  function tlUpdate(el, s) {
    var i = s.mi, q = MS[i], tot = 0, ks = {}, P = Math.max(0, i - 12), was = 0, fut = i > MI, g = function (w) { return el.querySelector('[data-tl="' + w + '"]'); };
    D.recs.forEach(function (r) { tot += r.ser[i]; was += r.ser[P]; ks[r.cls] = (ks[r.cls] || 0) + r.ser[i]; });
    g('when').textContent = 'What we own on ' + day(q.d); g('tot').innerHTML = m(tot);
    g('say').innerHTML = fut ? 'If nothing changes but what is already agreed. Not a forecast.' : i < 12 ? 'From the figures on record by that day.' : '<span class="hv">' + tri(tot - was) + m(tot - was) + '</span> against ' + day(MS[P].d) + ', money paid in included';
    el.querySelectorAll('[data-k]').forEach(function (e) { e.innerHTML = m(ks[e.getAttribute('data-k')]); });
    el.querySelectorAll('[data-r]').forEach(function (e) { var r = by[e.getAttribute('data-r')], v = r.ser[i]; e.innerHTML = v ? m(v) + (r.gain !== null && !fut && valueAt(r, q.d) !== null ? '<small class="' + (gainAt(r, q.d) >= 0 ? 'c-up' : 'c-down') + '">' + tri(gainAt(r, q.d)) + m(i === MI ? r.g.gain : gbpOf(r, gainAt(r, q.d))) + '</small>' : '') : '<small>not yet</small>'; });
    var x = s.X(i); el.querySelector('.tl-cur').style.left = x + 'px'; el.querySelector('.lane-cur').style.left = x + 'px'; el.querySelector('.lane-cur').style.top = el.querySelector('.lk').offsetTop + 'px';
    var L = events(i), rg = el.querySelector('[data-tl-r]'); if (rg) { rg.value = i; rg.setAttribute('aria-valuetext', day(q.d)); }
    g('ev').textContent = (fut ? 'Due in ' : 'In ') + my(q.d); g('evn').textContent = L.length ? L.length + (L.length === 1 ? ' thing' : ' things') : '';
    var big = L.slice().sort(function (a, b) { return gbpOf(b[1], b[3]) - gbpOf(a[1], a[3]); }).slice(0, 4);
    g('evs').innerHTML = big.map(function (e) { var w = e[2] === 'mat' ? 'got' : e[2]; return '<div class="mv">' + ico(w) + '<span class="mv-t"><b>' + e[1].name + '</b><small>' + (e[2] === 'mat' ? 'Matures' : e[1].fam === 'stairs' && e[2] === 'up' ? 'Interest' : WAY[e[2]]) + ', ' + day(e[0]) + '</small></span><b class="mv-a c-' + (w === 'got' ? 'up' : w) + '">' + (w === 'out' || w === 'fee' ? '\u2212' : w === 'down' ? '▼ ' : w === 'up' ? '▲ ' : '+') + (w === 'up' || w === 'down' ? m : pence)(+e[3].toFixed(2), e[1].ccy) + '</b></div>'; }).join('') || '<p class="pn">Nothing on record moved this month.</p>';
    var st = el.querySelector('.tl-s'); st.setAttribute('aria-valuenow', i); st.setAttribute('aria-valuetext', day(q.d) + ', ' + (hidden(el) ? 'amount hidden' : txt(tot, 'GBP')));
  }
  function gainAt(r, d) { return valueAt(r, d) + flowAt(r, d, 'out') + (r.fam === 'months' ? 0 : flowAt(r, d, 'fee')) - flowAt(r, d, 'in'); }
  function play(el, s, btn) {
    if (s.t) { clearInterval(s.t); s.t = 0; btn.querySelector('span').textContent = 'Play'; return; }
    s.mi = s.mi >= MI ? 0 : s.mi; btn.querySelector('span').textContent = 'Pause';
    s.t = setInterval(function () { if (s.mi >= MI || !el.isConnected) { clearInterval(s.t); s.t = 0; btn.querySelector('span').textContent = 'Play'; return; } s.mi++; tlUpdate(el, s); }, 130);
  }

  /* ---------- 1c: the money trail on today's page ---------- */
  function app1c(el, s) {
    var W = el.clientWidth, wide = W > 700, S = D.sum, h, left, right;
    left = '<div class="mp-card kl"><div class="kl-h"><h2 class="mp-hl ttl">By kind</h2><span class="mp-foot mp-ink2">one open at a time</span></div>' + D.cls.map(function (c) {
      var k = kindSum(c[0]), op = s.kind === c[0], mx = kindSum('property').v, rs = D.recs.filter(function (r) { return r.cls === c[0]; }).sort(function (a, b) { return b.g.v - a.g.v; });
      return '<button type="button" class="kr" data-kind="' + c[0] + '" aria-expanded="' + op + '"><span class="kr-t"><b>' + c[1] + ' · ' + k.n + '</b><span class="kb"><i class="c-in-bg" style="width:' + Math.max(0, (k.put - k.out - k.fee) / mx * 100) + '%"></i><i class="up" style="width:' + k.up / mx * 100 + '%"></i><i class="f2" style="width:' + k.rest / mx * 100 + '%"></i></span></span><span class="rw-v"><b>' + m(k.v) + '</b><small>' + (k.up ? '<span class="c-up">▲ ' + ms(k.up) + '</span>' : '') + (k.down ? ' <span class="c-down">▼ ' + ms(k.down) + '</span>' : '') + '</small></span>' + lc(I.go, 'lc-s chv3') + '</button>' + (op ? '<div class="kr-in">' + rs.map(function (r) { return recRow(r).replace('class="rw"', 'class="rw' + (r.id === s.rec ? ' here' : '') + '"'); }).join('') + '</div>' : '');
    }).join('') + '</div>';
    if (s.rec) right = sheet('1c', by[s.rec], wide ? '' : 'Assets');
    else right = '<section class="mp-card cpad2"><div class="ctl"><h2 class="mp-hl ttl">How ' + (s.kind ? D.cls.filter(function (c) { return c[0] === s.kind; })[0][1].toLowerCase() : 'what we own') + ' got to ' + m(s.kind ? kindSum(s.kind).v : S.v) + '</h2>' + (s.kind ? '<button type="button" class="mp-btn mp-btn-plain mp-btn-small" data-up="1">All kinds</button>' : '<span class="mp-foot mp-ink2">since the first record</span>') + '</div><div class="pic all1"></div><div class="det"></div></section>';
    h = wide ? (s.rec ? '' : '') + '<div class="o3' + (s.rec ? ' rec1' : '') + '">' + left + '<div class="col4">' + (s.rec ? '' : hero1c()) + right + '</div></div>' : s.rec ? right : hero1c() + right + left;
    el.innerHTML = '<div class="col4">' + h + '</div>';
    var host = el.querySelector('.pic.all1');
    if (host) {
      host.__on = function (q) {
        var w = q.way || 'no', L = D.recs.filter(function (r) { return !s.kind || r.cls === s.kind; }).map(function (r) { return [r, q.way === 'now' ? r.g.v : w === 'out' ? r.g.out || 0 : has(r, w)]; }).filter(function (a) { return a[1]; }).sort(function (a, b) { return b[1] - a[1]; });
        el.querySelector('.det').innerHTML = '<h4 class="dt-h">' + q.t + ': ' + (L.length > 3 ? 'the largest 3 of ' + L.length : L.length === 1 ? 'one record' : L.length + ' records') + '</h4>' + L.slice(0, 3).map(function (a) { return '<button type="button" class="rw" data-rec="' + a[0].id + '">' + mini(a[0], 40) + '<span class="rw-t"><b>' + a[0].name + '</b><small>' + a[0].owner + ' · ' + a[0].kind + '</small></span><span class="rw-v"><b class="' + (w === 'up' ? 'c-up' : w === 'down' ? 'c-down' : '') + '">' + (w === 'up' ? '▲ ' : w === 'down' ? '▼ ' : '') + m(a[1]) + '</b></span></button>'; }).join('');
      };
      draw(host, function (w) { var k = s.kind ? kindSum(s.kind) : S, st = [['in', 'Put in', k.put]]; if (k.out) st.push(['out', 'Withdrawn', -k.out]); if (k.fee) st.push(['fee', 'Fees', -k.fee]); if (k.up) st.push(['up', 'Rose', k.up]); if (k.down) st.push(['down', 'Fell', -k.down]); var p = trail(st, k.v, 'GBP', w, { 'in': 'every payment, price and premium', out: 'to you, payouts included', fee: 'taken by the accounts', up: 'gains and interest', down: 'losses', '': 'what went in is not on record for these' }, k.rest); p.sel = Math.min(3, p.mk.length - 2); return p; }, true);
    }
    fill(el);
  }
  function hero1c() { return '<section class="mp-hero own"><div><span class="mp-hero-2 mp-sub">What we own · Household</span><span class="mp-num-hero">' + m(D.sum.v) + '</span></div><p class="mp-hero-2 mp-foot">' + D.recs.length + ' records in the UK and India, £1 = ₹110.18</p></section>'; }

  /* ---------- mounting, and one set of listeners ---------- */
  var APP = { '1a': app1a, '1b': app1b, '1c': app1c };
  function render(el, from) { if (el.__s.t) { clearInterval(el.__s.t); el.__s.t = 0; } if (el.__s.rec && el.getAttribute('data-va') === '1b') { el.innerHTML = '<div class="col4 mid">' + sheet('1b', by[el.__s.rec], 'The timeline') + '</div>'; fill(el); return; } APP[el.getAttribute('data-va')](el, el.__s, from); }
  function mount() {
    document.querySelectorAll('[data-va]').forEach(function (el) {
      if (el.childElementCount || !el.clientWidth) return;
      var a = el.getAttribute('data-va');
      if (a === 'sheet') { el.innerHTML = sheet(optOf(el.getAttribute('data-opt')), by[el.getAttribute('data-id')] || by.home, ''); el.__w = el.clientWidth; fill(el); return; }
      if (a === 'mini') { el.innerHTML = mini(by[el.getAttribute('data-id')] || by.home, 44); return; }
      if (!APP[a]) return;
      el.__s = { rec: idOf(el.getAttribute('data-rec0')), kind: clsOf(el.getAttribute('data-kind0')), lit: litOf(el.getAttribute('data-lit0')) };
      if (el.getAttribute('data-exp0')) el.__s.exp = idOf(el.getAttribute('data-exp0'));
      el.__w = el.clientWidth; render(el);
    });
  }
  function T(ev, q) { return ev.target.closest ? ev.target.closest(q) : null; }
  document.addEventListener('pointerover', function (ev) {
    var h = T(ev, '.map:not(.sm) [data-hov], .map:not(.sm) .deep'), k = T(ev, '.map:not(.sm) .mk'), el = T(ev, '[data-va="1a"]'); if (!el || !el.__s || !(h || k)) return;
    el.__s.hov = h ? idOf(h.getAttribute('data-hov') || h.getAttribute('data-rec')) : ''; el.__s.hovk = k ? clsOf(k.getAttribute('data-kind')) : ''; var o = el.querySelector('.rdl'); if (o) o.innerHTML = hoverWords(el.__s);
  });
  document.addEventListener('focusin', function (ev) {
    var h = T(ev, '.map:not(.sm) .deep, .map:not(.sm) .mk'), el = T(ev, '[data-va="1a"]'); if (!h || !el) return;
    el.__s.hov = idOf(h.getAttribute('data-rec')); el.__s.hovk = clsOf(h.getAttribute('data-kind')); var o = el.querySelector('.rdl'); if (o) o.innerHTML = hoverWords(el.__s);
  });
  function read(ev, down) {
    var st = T(ev, '.stage'), l = T(ev, '.lanes'), el, i;
    if ((st && st.classList.contains('tl-s') && !T(ev, 'button')) || (l && T(ev, '.lr-l'))) {
      if (!down && !ev.buttons) return;  // the date moves by a tap or a drag, never by passing over it
      el = T(ev, '[data-va="1b"]'); var b = (st || l).getBoundingClientRect(), z = b.width / (st || l).offsetWidth, x = (ev.clientX - b.left) / z - (st ? 0 : 0);
      if (x < el.__s.L - 8 && !st) return;
      i = Math.max(0, Math.min(MS.length - 1, Math.round((x - el.__s.L) / el.__s.cw * (MS.length - 1)))); if (i !== el.__s.mi) { el.__s.mi = i; tlUpdate(el, el.__s); } return;
    }
    if (!st) return; var host = st.closest('.pic'); if (!host || !host.__p) return;
    i = at(host, ev); if (i >= 0 && i !== host.__p.sel) show(host, i);
  }
  document.addEventListener('pointermove', function (ev) { read(ev); });
  document.addEventListener('pointerdown', function (ev) { read(ev, 1); });
  function closeAll(d) { var b = d.__from; d.remove(); if (b && b.isConnected) b.focus(); }
  document.addEventListener('click', function (ev) {
    var b = T(ev, 'button'), el = T(ev, '[data-va]'), s = el && el.__s, d = T(ev, '.dlg'), bf;
    if (ev.target.classList && ev.target.classList.contains('dlg') || b && b.hasAttribute('data-shut')) { closeAll(d); return; }
    if (!b) return;
    if (b.classList.contains('tog')) { bf = b.closest('.bf'); bf.classList.toggle('hide'); b.setAttribute('aria-pressed', bf.classList.contains('hide')); bf.querySelectorAll('.pic').forEach(function (p) { if (p.__p) show(p, p.__p.sel); }); return; }
    if (b.hasAttribute('data-wi-reset')) { var w = b.closest('[data-wi]'), r = by[b.closest('[data-card]').getAttribute('data-card')]; w.querySelector('input').value = WI[r.fam](r).v; wiRun(w); w.querySelector('input').focus(); return; }
    if (b.hasAttribute('data-all')) { openAll(b); return; }
    if (!s) return;
    var box0 = el.getBoundingClientRect(), from = b.getBoundingClientRect(), org = null, mp = b.closest('.map'); if (mp) { var q = mp.getBoundingClientRect(); org = ((from.left + from.width / 2 - q.left) / q.width * 100).toFixed(0) + '% ' + ((from.top + from.height / 2 - q.top) / q.height * 100).toFixed(0) + '%'; }
    if (b.hasAttribute('data-lit')) { s.lit = s.lit === b.getAttribute('data-lit') ? '' : litOf(b.getAttribute('data-lit')); render(el); foc(el, '[data-lit="' + b.getAttribute('data-lit') + '"]'); return; }
    if (b.hasAttribute('data-rec')) { s.rec = idOf(b.getAttribute('data-rec')); s.was = s.rec; if (el.getAttribute('data-va') === '1c') s.kind = by[s.rec].cls; render(el, org || '50% 0'); foc(el, '[data-back], .here'); if (box0.top < 0 || box0.top > innerHeight) el.closest('.bf').scrollIntoView({ block: 'start' }); return; }
    if (b.hasAttribute('data-back')) { s.rec = ''; s.hov = ''; render(el, '50% 50%'); foc(el, '[data-rec="' + s.was + '"], [data-exp="' + s.was + '"], .mk'); return; }
    if (b.hasAttribute('data-up')) { var kk = s.kind; s.kind = ''; s.hov = s.hovk = ''; render(el, '50% 50%'); foc(el, '[data-kind="' + kk + '"]'); return; }
    if (b.hasAttribute('data-kind')) { var c = clsOf(b.getAttribute('data-kind')), a1 = el.getAttribute('data-va') === '1a'; s.kind = !a1 && s.kind === c ? '' : c; if (!a1) s.rec = ''; else s.rec = ''; s.hov = s.hovk = ''; render(el, org); foc(el, a1 ? '[data-up]' : '[data-kind="' + c + '"]'); return; }
    if (b.hasAttribute('data-tk')) { var t = clsOf(b.getAttribute('data-tk')); s.open[t] = !s.open[t]; render(el); foc(el, '.lk[data-tk="' + t + '"]'); return; }
    if (b.hasAttribute('data-exp')) { var x = idOf(b.getAttribute('data-exp')); s.exp = s.exp === x ? '' : x; s.was = x; render(el); foc(el, '[data-exp="' + x + '"]'); return; }
    if (b.hasAttribute('data-step')) { s.mi = Math.max(0, Math.min(MS.length - 1, s.mi + +b.getAttribute('data-step'))); tlUpdate(el, s); return; }
    if (b.hasAttribute('data-today')) { s.mi = MI; tlUpdate(el, s); return; }
    if (b.hasAttribute('data-play')) play(el, s, b);
  });
  function foc(el, q) { var e = el.querySelector(q); if (e) e.focus({ preventScroll: true }); }
  function openAll(b) {
    var card = b.closest('[data-card]'), r = by[card.getAttribute('data-card')], w = b.getAttribute('data-all'), rows = r.pays.filter(function (p) { return w === '1' || p[2] === w; }).slice().reverse(), root = b.closest('.bf') || card, d = document.createElement('div'), yr = '', bars = '';
    rows.forEach(function (p) { var y = p[0].slice(0, 4); if (y !== yr) { yr = y; bars += '<h4 class="dt-h">' + y + '</h4>'; } bars += mvRow(p, r); });
    d.className = 'dlg'; d.innerHTML = '<div class="dl" role="dialog" aria-modal="true" aria-label="' + r.name + ', all payments"><div class="ctl"><h2 class="mp-hl ttl">' + r.name + ', all ' + rows.length + '</h2><button type="button" class="iconbtn" data-shut="1" aria-label="Close">' + lc(I.x) + '</button></div><div class="dl-s" tabindex="0" role="region" aria-label="Every row">' + bars + '</div></div>';
    if (getComputedStyle(root).position === 'static') root.style.position = 'relative';
    root.appendChild(d); d.__from = b;
    var y0 = b.getBoundingClientRect().top - root.getBoundingClientRect().top, dl = d.firstChild, room = root.offsetHeight; dl.style.top = Math.max(16, Math.min(y0 - 380, room - 580)) + 'px';
    d.querySelector('button').focus({ preventScroll: true });
  }
  document.addEventListener('keydown', function (ev) {
    var d = document.querySelector('.dlg');
    if (ev.key === 'Escape') { if (d) { closeAll(d); return; } var e0 = T(ev, '[data-va]'), bk = e0 && e0.querySelector('[data-back], [data-up]'); if (bk) bk.click(); return; }
    var st = T(ev, '.stage'), step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 12, PageDown: -12, Home: -999, End: 999 }[ev.key]; if (!st || !step || ev.target !== st) return;
    ev.preventDefault();
    if (st.classList.contains('tl-s')) { var el = st.closest('[data-va]'); el.__s.mi = Math.max(0, Math.min(MS.length - 1, el.__s.mi + step)); tlUpdate(el, el.__s); return; }
    var host = st.closest('.pic'); if (host.__p.cols && (ev.key === 'ArrowUp' || ev.key === 'ArrowDown')) step = ev.key === 'ArrowDown' ? 12 : -12; show(host, host.__p.sel + step);
  });
  document.addEventListener('input', function (ev) {
    var w = T(ev, '[data-wi]'); if (w) { wiRun(w); return; }
    if (ev.target.hasAttribute && ev.target.hasAttribute('data-tl-r')) { var el = T(ev, '[data-va]'); el.__s.mi = +ev.target.value; tlUpdate(el, el.__s); }
  });
  var busy; function later() { clearTimeout(busy); busy = setTimeout(mount, 60); }
  function start() { mount(); new MutationObserver(later).observe(document.body, { childList: true, subtree: true }); }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
  addEventListener('resize', function () { document.querySelectorAll('[data-va]').forEach(function (el) { if (el.clientWidth && el.__w !== el.clientWidth && (el.__s || el.getAttribute('data-va') === 'sheet')) { el.__w = el.clientWidth; if (el.__s) render(el); else { el.innerHTML = ''; mount(); } } }); });
})();
