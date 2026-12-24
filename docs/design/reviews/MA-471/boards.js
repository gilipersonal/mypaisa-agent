/* MA-471: a pension's own page. One graph, drawn from the readings on record, in three arrangements. The value is a line;
   under it, what was there at the start, what was paid in since, and what the investments added or lost. Nothing here
   saves, and every figure comes from figures.py. */
(function () {
  if (window.pzready) return;
  window.pzready = true;
  var D = window.PZ_DATA, MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], WK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var calm = (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) || /[?&]static=1\b/.test(location.search);
  var LAST = 60, RANGES = { '3M': 57, '1Y': 48, '3Y': 24, '5Y': 0 }, SPAN = { '3M': '3 months', '1Y': '1 year', '3Y': '3 years', '5Y': '5 years' };
  function dt(s) { return new Date(s + 'T00:00:00Z'); }
  function day(s) { var d = dt(s); return WK[d.getUTCDay()] + ' ' + d.getUTCDate() + ' ' + MON[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); }
  function my(s) { var d = dt(s); return MON[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); }
  function txt(v, c) { return (c === 'INR' ? '₹' : '£') + Math.round(Math.abs(v)).toLocaleString(c === 'INR' ? 'en-IN' : 'en-GB'); }
  function m(v, c) { return '<span class="m m-' + (c || 'GBP') + '">' + txt(v, c) + '</span>'; }
  function short(v, c) { var t = function (x) { return String(+x.toFixed(x < 100 ? 1 : 0)); }; if (c === 'INR') return v >= 1e5 ? '₹' + t(v / 1e5) + 'L' : v ? '₹' + t(v / 1e3) + 'k' : '₹0'; return v >= 1e3 ? '£' + t(v / 1e3) + 'k' : '£' + Math.round(v); }
  function ms(v, c) { return '<span class="m m-' + c + '">' + short(v, c) + '</span>'; }
  function lc(d) { return '<svg class="lc" view' + 'Box="0 0 24 24" aria-hidden="true">' + d + '</svg>'; }
  var I = {
    paid: '<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"></path><path d="m10 17 5-5-5-5"></path><path d="M15 12H3"></path>',
    up: '<path d="M12 5 20 18H4Z" fill="currentColor"></path>', down: '<path d="M12 19 4 6h16Z" fill="currentColor"></path>',
    base: '<path d="M4 20h16"></path><path d="M6 16h12"></path><path d="M8 12h8"></path>'
  };
  function mark(k) { return '<span class="pk pk-' + k + '">' + lc(I[k]) + '</span>'; }
  function lerp(a, b, t) { return a + (b - a) * t; }

  /* a smooth line that never overshoots a reading */
  function curve(vs) {
    var k = vs.length, d = [], s = [], i;
    for (i = 0; i < k - 1; i++) d[i] = vs[i + 1] - vs[i];
    s[0] = d[0]; s[k - 1] = d[k - 2];
    for (i = 1; i < k - 1; i++) s[i] = d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]);
    return function (x) { var j = Math.min(k - 2, Math.max(0, Math.floor(x))), t = x - j, a = t * t, b = a * t; return vs[j] * (2 * b - 3 * a + 1) + s[j] * (b - 2 * a + t) + vs[j + 1] * (3 * a - 2 * b) + s[j + 1] * (b - a); };
  }
  /* the step that leaves the least empty graph above the line, with 3 to 6 lines */
  function scale(lo, hi) {
    var best, p10 = Math.pow(10, Math.floor(Math.log(hi - lo) / Math.LN10) - 1);
    [1, 2, 2.5, 5, 10, 20, 25, 50].forEach(function (f) { var st = f * p10, a = lo ? Math.floor(lo / st) * st : 0, b = Math.ceil(hi * 1.015 / st) * st, k = Math.round((b - a) / st), waste = (b - hi) / (b - a) + (k > 5 ? .2 : 0) + (k < 3 ? .3 : 0); if (k <= 6 && (!best || waste < best.w)) best = { a: a, b: b, st: st, w: waste }; });
    return best;
  }
  function parts(p, a, i) { var base = p.v[a], paid = p.p[i] - p.p[a]; return { base: base, paid: paid, grew: p.v[i] - base - paid, v: p.v[i] }; }

  /* ---------- the graph ---------- */
  var SN = 160;
  function layers(p, a, W, H, top, foot) {
    var f = curve(p.v), hi = 0, lo = 1e15, i, x, out = { base: [], paid: [], val: [], floor: 0 }, base = p.v[a];
    for (i = a; i <= LAST; i++) { hi = Math.max(hi, p.v[i], base + p.p[i] - p.p[a]); lo = Math.min(lo, p.v[i], base); }
    var sc = scale(lo > hi * 0.5 ? lo - (hi - lo) * 0.35 : 0, hi), step = sc.st, floor = sc.a, ceil = sc.b, h = H - top - foot, y = function (v) { return top + h * (1 - (v - floor) / (ceil - floor)); };
    for (i = 0; i <= SN; i++) {
      x = a + (LAST - a) * i / SN;
      var j = Math.min(LAST - 1, Math.floor(x));
      out.base.push(y(base)); out.val.push(y(f(x))); out.paid.push(y(base + lerp(p.p[j], p.p[j + 1], x - j) - p.p[a]));
    }
    out.floor = y(floor); out.cut = floor > 0; out.y = y; out.ticks = [];
    for (var t = floor; t <= ceil + step / 9; t += step) out.ticks.push(t);
    return out;
  }
  function area(tp, bt, W) {
    var s = '', i; for (i = 0; i <= SN; i++) s += (i ? 'L' : 'M') + (W * i / SN).toFixed(1) + ' ' + tp[i].toFixed(1);
    for (i = SN; i >= 0; i--) s += 'L' + (W * i / SN).toFixed(1) + ' ' + bt[i].toFixed(1);
    return s + 'Z';
  }
  function line(a, W, upto) { var s = ''; for (var i = 0; i <= (upto || SN); i++) s += (i ? 'L' : 'M') + (W * i / SN).toFixed(1) + ' ' + a[i].toFixed(1); return s; }
  function paint(g, L, W) {
    var i, fl = [], bs = [], pd = [], up = [], dn = [], bt = [];
    for (i = 0; i <= SN; i++) {   // the screen's y grows downward, so the higher of two is the smaller
      var v = L.val[i], b = L.base[i], q = L.paid[i];
      fl.push(L.floor); bs.push(Math.max(b, v)); pd.push(Math.max(q, Math.min(v, b))); up.push(Math.min(v, q)); bt.push(q); dn.push(Math.max(v, q));
    }
    g.base.setAttribute('d', area(bs, fl, W)); g.paid.setAttribute('d', area(pd, bs, W)); g.up.setAttribute('d', area(up, bt, W)); g.down.setAttribute('d', area(bt, dn, W));
    g.pline.setAttribute('d', line(L.paid, W)); g.bline.setAttribute('d', line(L.base, W)); g.vline.setAttribute('d', line(L.val, W));
  }
  function ticksx(p, a) {
    var out = [], i, d;
    for (i = a; i <= LAST; i++) { d = dt(D.days[i]);
      if (a === 57) out.push([i, MON[d.getUTCMonth()] + ' ' + d.getUTCDate()]);
      else if (a === 48) { if ((i - a) % 3 === 0) out.push([i, MON[d.getUTCMonth()] + (d.getUTCMonth() < 3 ? ' ' + d.getUTCFullYear() : '')]); }
      else if (d.getUTCMonth() === 0) out.push([i - 0.7, String(d.getUTCFullYear())]); }
    return out;
  }
  var uid = 0;
  function graph(host, p, st, onread) {
    var W = host.clientWidth, H = W < 460 ? 252 : 316, pad = 54, top = 16, foot = 28, G = W - pad, id = 'pz' + (++uid);
    host.innerHTML = '<div class="gs" tabindex="0" role="slider" aria-label="The value over the years. Arrow keys read each month." aria-valuemin="0" aria-valuemax="' + LAST + '" style="height:' + H + 'px"><svg class="gv" width="' + W + '" height="' + H + '" aria-hidden="true"><defs><pattern id="' + id + '" width="7" height="7" pattern' + 'Units="userSpaceOnUse" pattern' + 'Transform="rotate(45)"><rect class="hx1" width="7" height="7"></rect><rect class="hx2" width="3" height="7"></rect></pattern><clipPath id="' + id + 'c"><rect class="wipe" x="0" y="0" width="' + (G + 8) + '" height="' + H + '"></rect></clipPath></defs><g class="grid"></g><g clip-path="url(#' + id + 'c)"><path class="a-base"></path><path class="a-paid"></path><path class="a-up"></path><path class="a-down" fill="url(#' + id + ')"></path><path class="l-base"></path><path class="l-paid"></path><path class="l-val"></path></g></svg><div class="axis"></div><span class="cur"></span><span class="cpt"></span><span class="cdot"></span></div>';
    var gs = host.firstChild, q = function (c) { return gs.querySelector(c); };
    var g = { base: q('.a-base'), paid: q('.a-paid'), up: q('.a-up'), down: q('.a-down'), bline: q('.l-base'), pline: q('.l-paid'), vline: q('.l-val') }, now, tick;
    function axes(L, a) {
      var s = '', t = '';
      L.ticks.forEach(function (v, i) { var y = L.y(v).toFixed(1); s += '<line x1="0" x2="' + G + '" y1="' + y + '" y2="' + y + '"' + (i ? '' : ' class="zero"') + '></line>'; t += '<span class="ay m m-' + p.ccy + '" style="top:' + y + 'px;left:' + (G + 16) + 'px">' + short(v, p.ccy) + '</span>'; });
      ticksx(p, a).forEach(function (e) { var x = G * (e[0] - a) / (LAST - a), edge = x > G - 24 ? ' style="right:' + pad + 'px"' : x < 16 ? ' style="left:0"' : ' class="ax c" style="left:' + x.toFixed(1) + 'px"'; t += '<span' + (edge.indexOf('class') < 0 ? ' class="ax"' : '') + edge + '>' + e[1] + '</span>'; });
      var name = function (w, len, tp, bt) {   // over the name's own width: the lowest top and the highest bottom
        var k0 = Math.max(0, Math.floor(SN * (G - 18 - len) / G)), k1 = Math.floor(SN * (G - 14) / G), a1 = -1e9, b1 = 1e9;
        for (var k = k0; k <= k1; k++) { a1 = Math.max(a1, tp(k)); b1 = Math.min(b1, bt(k)); }
        return b1 - a1 >= 19 ? '<span class="bn" style="right:' + (pad + 14) + 'px;top:' + ((a1 + b1) / 2).toFixed(1) + 'px">' + w + '</span>' : '';
      };
      if (!p.known5) t += name('At the start', 70, function (k) { return Math.max(L.base[k], L.val[k]); }, function () { return L.floor; }) + name('Paid in', 42, function (k) { return Math.max(L.paid[k], L.val[k]); }, function (k) { return L.base[k]; }) + name('Growth', 44, function (k) { return L.val[k]; }, function (k) { return L.paid[k]; });
      host.parentNode.querySelector('.cutn').innerHTML = L.cut ? ' This view starts at ' + ms(L.ticks[0], p.ccy) + ', not zero.' : '';
      q('.grid').innerHTML = s; q('.axis').innerHTML = t;
    }
    function set(a, anim) {
      var L = layers(p, a, G, H, top, foot), from = now; axes(L, a); st.a = a; st.i = LAST;
      cancelAnimationFrame(tick);
      if (!anim || !from || calm) { now = L; paint(g, L, G); read(LAST, true); return; }
      var t0 = performance.now(); gs.classList.add('move');
      (function go(t) {
        var k = Math.min(1, (t - t0) / 460), e = 1 - Math.pow(1 - k, 3), M = { floor: lerp(from.floor, L.floor, e) };
        ['base', 'paid', 'val'].forEach(function (x) { M[x] = L[x].map(function (v, i) { return lerp(from[x][i], v, e); }); });
        now = M; paint(g, M, G); if (k < 1) tick = requestAnimationFrame(go); else { now = L; gs.classList.remove('move'); read(LAST, true); }
      })(t0);
    }
    function read(i, rest) {
      i = Math.max(st.a, Math.min(LAST, i)); if (p.known5) i = Math.round(i / p.known5) * p.known5; st.i = i;
      var L = now, x = G * (i - st.a) / (LAST - st.a), pr = parts(p, st.a, i), y = L.y(p.v[i]), yq = L.y(pr.base + pr.paid);
      gs.classList.toggle('rest', !!rest); q('.cur').style.cssText = 'left:' + x + 'px;top:' + top + 'px;height:' + (H - top - foot) + 'px'; q('.cdot').style.cssText = 'left:' + x + 'px;top:' + y + 'px'; q('.cpt').style.cssText = 'left:' + x + 'px;top:' + yq + 'px';
      gs.setAttribute('aria-valuenow', i); gs.setAttribute('aria-valuetext', day(D.days[i]) + ': worth ' + txt(p.v[i], p.ccy) + ', paid in ' + txt(pr.paid, p.ccy) + ', ' + (pr.grew < 0 ? 'fell ' : 'grew ') + txt(pr.grew, p.ccy));
      if (p.known5) gs.setAttribute('aria-valuetext', day(D.days[i]) + ': worth ' + txt(p.v[i], p.ccy));
      onread(pr, i, rest);
    }
    function at(ev) { var r = gs.getBoundingClientRect(), k = r.width / gs.offsetWidth; return Math.round(st.a + (LAST - st.a) * Math.max(0, Math.min(1, (ev.clientX - r.left) / k / G))); }
    if (p.known5) gs.classList.add('lone');
    gs.addEventListener('pointermove', function (ev) { read(at(ev)); });
    gs.addEventListener('pointerdown', function (ev) { read(at(ev)); });
    gs.addEventListener('pointerleave', function () { read(LAST, true); });
    gs.addEventListener('keydown', function (ev) { var k = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -12, PageUp: 12, Home: -99, End: 99 }[ev.key]; if (!k && ev.key !== 'Escape') return; ev.preventDefault(); if (ev.key === 'Escape') read(LAST, true); else read(st.i + k); });
    set(st.a); if (!calm) gs.classList.add('draw');
    return { set: set, read: read };
  }

  /* ---------- the figures over the graph ---------- */
  function sum(pr, c, words) {
    var dn = pr.grew < 0, tot = pr.base + pr.paid + Math.max(0, pr.grew), v0 = pr.base + pr.paid + Math.min(0, pr.grew), b0 = Math.min(pr.base, v0), w = function (v) { return (100 * Math.max(0, v) / tot).toFixed(2) + '%'; };
    return '<div class="sm"><div class="sm-b" aria-hidden="true"><i class="b-base" style="width:' + w(b0) + '"></i><i class="b-paid" style="width:' + w(dn ? v0 - b0 : pr.paid) + '"></i><i class="' + (dn ? 'b-down' : 'b-up') + '" style="width:' + w(Math.abs(pr.grew)) + '"></i></div><div class="sm-r"><div>' + mark('base') + '<span><small>' + words + '</small><b>' + m(pr.base, c) + '</b></span></div><div>' + mark('paid') + '<span><small>Paid in since</small><b>' + m(pr.paid, c) + '</b></span></div><div>' + mark(dn ? 'down' : 'up') + '<span><small>' + (dn ? 'Lost by investing' : 'Grown by investing') + '</small><b class="' + (dn ? 'c-down' : 'c-up') + '">' + (dn ? '▼ ' : '▲ ') + m(pr.grew, c) + '</b></span></div></div></div>';
  }
  function hero(el, p, cap) {
    var st = { a: 0, r: '5Y', i: LAST }, c = p.ccy;
    el.innerHTML = '<div class="hg"><div class="hg-t"><h2 class="mp-hl ttl">How it grew</h2><div class="mp-seg rng" role="group" aria-label="How far back">' + Object.keys(RANGES).map(function (r) { return '<button type="button" class="mp-seg-i' + (r === '5Y' ? ' on' : '') + '" aria-pressed="' + (r === '5Y') + '" data-r="' + r + '">' + r + '</button>'; }).join('') + '</div></div><div class="rd" aria-live="off"><span class="rd-d"></span><span class="rd-v"></span></div><div class="gh"></div><div class="su"></div>' + '<p class="pn"><span class="cutn"></span></p>' + '</div>';
    el.querySelector('.pn').prepend(cap || '');
    var q = function (x) { return el.querySelector(x); };
    var G = graph(q('.gh'), p, st, function (pr, i, rest) {
      q('.rd-d').textContent = rest ? 'In ' + SPAN[st.r] : day(D.days[i]);
      q('.rd-v').innerHTML = rest ? '<b>' + m(pr.v - pr.base, c) + ' ' + (pr.v < pr.base ? 'less' : 'more') + '</b><small>' + m(pr.base, c) + ' then, ' + m(pr.v, c) + ' now</small>' : '<b>' + m(pr.v, c) + '</b><small>that day, read off the picture</small>';
      if (!p.known5) q('.su').innerHTML = sum(pr, c, 'There ' + SPAN[st.r] + ' ago'); else if (rest) q('.su').innerHTML = st.r === '5Y' ? sum(pr, c, 'There 5 years ago') : '';
    });
    el.addEventListener('click', function (ev) { var b = ev.target.closest('[data-r]'); if (!b) return; st.r = b.getAttribute('data-r'); el.querySelectorAll('[data-r]').forEach(function (x) { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); G.set(RANGES[st.r], true); });
    if (el.hasAttribute('data-at')) G.read(+el.getAttribute('data-at'));
  }

  /* ---------- 1b: on to the age it opens ---------- */
  function road(el, p) {
    var c = p.ccy, W = el.clientWidth, H = W < 460 ? 300 : 380, pad = 44, G = W - pad, top = 40, foot = 40, YRS = 17, st = { pay: 260, grow: 5 };
    el.innerHTML = '<div class="hg"><div class="hg-t"><h2 class="mp-hl ttl">The road to 57</h2><span class="tag">What if</span></div><div class="rd"><span class="rd-d"></span><span class="rd-v"></span></div><div class="gh"></div><div class="sl"><label><span>Paid in each month <b data-o="pay"></b></span><input type="range" min="0" max="800" step="20" value="260" data-s="pay"></label><label><span>Grows each year by <b data-o="grow"></b></span><input type="range" min="0" max="8" step="0.5" value="5" data-s="grow"></label></div><p class="pn">Left of the line is what happened. Right of it is only a sum: it is not a forecast, and nothing is saved.</p></div>';
    var q = function (x) { return el.querySelector(x); }, f = curve(p.v);
    function run(r) { var v = p.v[LAST], o = [v]; for (var k = 1; k <= YRS * 12; k++) { v = v * (1 + r / 1200) + st.pay; o.push(v); } return o; }
    function draw() {
      var lo = run(Math.max(0, st.grow - 3)), hi = run(st.grow + 3), mid = run(st.grow), all = LAST + YRS * 12, sc = scale(0, hi[hi.length - 1]), step = sc.st, ceil = sc.b, X = function (i) { return G * i / all; }, Y = function (v) { return top + (H - top - foot) * (1 - v / ceil); };
      var s = '', t = '', i, up = '', dn = '', md = '', a = '', b = '', pl = '', el2 = mid.length - 1;
      for (i = 0; i <= ceil + 1; i += step) { s += '<line x1="0" x2="' + G + '" y1="' + Y(i) + '" y2="' + Y(i) + '"' + (i ? '' : ' class="zero"') + '></line>'; t += '<span class="ay m m-GBP" style="top:' + Y(i) + 'px;left:' + (G + 8) + 'px">' + short(i, c) + '</span>'; }
      for (i = 0; i <= LAST; i++) { a += (i ? 'L' : 'M') + X(i) + ' ' + Y(f(i)); pl += (i ? 'L' : 'M') + X(i) + ' ' + Y(p.v[0] + p.p[i]); }
      for (i = 0; i <= el2; i += 6) { up += (i ? 'L' : 'M') + X(LAST + i) + ' ' + Y(hi[i]); md += (i ? 'L' : 'M') + X(LAST + i) + ' ' + Y(mid[i]); dn = 'L' + X(LAST + i) + ' ' + Y(lo[i]) + dn; }
      [2025, 2030, 2035, 2040].forEach(function (y) { var k = (y - 2021) * 12 - 11.3; t += '<span class="ax c" style="left:' + X(k) + 'px">' + y + '</span>'; });
      t += '<span class="flg" style="left:' + X(LAST) + 'px;height:' + (H - top - foot + 16) + 'px;top:' + (top - 16) + 'px"><em>Today</em></span><span class="flg end" style="left:' + G + 'px;height:' + (H - top - foot + 16) + 'px;top:' + (top - 16) + 'px"><em>Opens at 57</em></span><span class="cdot on" style="left:' + X(LAST) + 'px;top:' + Y(p.v[LAST]) + 'px"></span><span class="cdot on open" style="left:' + G + 'px;top:' + Y(mid[el2]) + 'px"></span>';
      q('.gh').innerHTML = '<div class="gs" style="height:' + H + 'px"><svg class="gv" width="' + W + '" height="' + H + '" role="img" aria-label="Five years of value, then the range to age 57"><g class="grid">' + s + '</g><path class="fan" d="' + up + dn + 'Z"></path><path class="a-paid" d="' + pl + 'L' + X(LAST) + ' ' + Y(0) + 'L0 ' + Y(0) + 'Z"></path><path class="l-paid" d="' + pl + '"></path><path class="l-mid" d="' + md + '"></path><path class="l-val" d="' + a + '"></path></svg><div class="axis">' + t + '</div></div>';
      q('.rd-d').textContent = 'At 57, in Dec 2043'; q('.rd-v').innerHTML = '<b>about ' + m(Math.round(mid[el2] / 100) * 100, c) + '</b><small>' + m(Math.round(lo[el2] / 1000) * 1000, c) + ' to ' + m(Math.round(hi[el2] / 1000) * 1000, c) + '</small>';
      q('[data-o="pay"]').innerHTML = m(st.pay, c); q('[data-o="grow"]').textContent = st.grow + '%';
    }
    el.addEventListener('input', function (ev) { var k = ev.target.getAttribute('data-s'); if (k) { st[k] = +ev.target.value; draw(); } });
    draw();
  }

  /* ---------- 1c: a block for each year ---------- */
  function years(el, p) {
    var c = p.ccy, W = el.clientWidth, sm = W < 460, H = sm ? 252 : 316, pad = 44, G = W - pad, top = 26, foot = 30, Y5 = [], i, sel = 4;
    for (i = 0; i < 5; i++) { var a = i * 12, b = a + 12, pd = p.p[b] - p.p[a]; Y5.push({ y: 'to ' + my(D.days[b]), s: 'Dec ' + dt(D.days[b]).getUTCFullYear(), from: p.v[a], paid: pd, grew: p.v[b] - p.v[a] - pd, to: p.v[b] }); }
    var sc = scale(0, p.v[LAST]), step = sc.st, ceil = sc.b, Y = function (v) { return top + (H - top - foot) * (1 - v / ceil); }, cw = G / 5, bw = cw * 0.72;
    el.innerHTML = '<div class="hg"><div class="hg-t"><h2 class="mp-hl ttl">Year by year</h2></div><div class="rd"><span class="rd-d"></span><span class="rd-v"></span></div><div class="gh"></div><div class="su"></div><p class="pn">Tap a year. Each block starts where the last one ended.</p></div>';
    var q = function (x) { return el.querySelector(x); }, s = '', t = '';
    for (i = 0; i <= ceil + 1; i += step) t += '<span class="gl" style="top:' + Y(i) + 'px;width:' + G + 'px"></span><span class="ay m m-GBP" style="top:' + Y(i) + 'px;left:' + (G + 8) + 'px">' + short(i, c) + '</span>';
    Y5.forEach(function (e, k) {
      var x = cw * k + (cw - bw) / 2, hb = function (cls, hi, lo) { return '<i class="' + cls + '" style="top:' + (Y(hi) - top) + 'px;height:' + Math.max(2, Y(lo) - Y(hi)) + 'px"></i>'; }, pt = e.from + e.paid;
      s += '<button type="button" class="yr" data-y="' + k + '" aria-label="' + e.y + '" style="left:' + x + 'px;width:' + bw + 'px;top:' + top + 'px;height:' + (H - top - foot) + 'px;--k:' + k + '">' + hb('y-base', Math.min(e.from, e.to), 0) + (e.grew >= 0 ? hb('y-paid', pt, e.from) + hb('y-up', e.to, pt) : hb('y-paid', Math.max(e.to, e.from), Math.min(e.from, e.to)) + hb('y-down', pt, Math.max(e.to, e.from))) + '</button><span class="yv m m-GBP" style="left:' + (x + bw / 2) + 'px;top:' + (Y(Math.max(e.to, pt)) - 20) + 'px">' + short(e.to, c) + '</span><span class="ax c" style="left:' + (x + bw / 2) + 'px">' + (sm ? "'" + e.s.slice(6) : e.s) + '</span>';
    });
    q('.gh').innerHTML = '<div class="gs ys" style="height:' + H + 'px"><div class="axis">' + t + '</div>' + s + '</div>';
    function pick(k) { sel = k; var e = Y5[k]; el.querySelectorAll('.yr').forEach(function (b, j) { b.setAttribute('aria-pressed', j === k); }); q('.rd-d').textContent = 'The year ' + e.y; q('.rd-v').innerHTML = '<b>' + m(e.to - e.from, c) + ' ' + (e.to < e.from ? 'less' : 'more') + '</b><small>' + m(e.from, c) + ' then, ' + m(e.to, c) + ' at the end</small>'; q('.su').innerHTML = sum({ base: e.from, paid: e.paid, grew: e.grew }, c, 'There at the start'); }
    el.addEventListener('click', function (ev) { var b = ev.target.closest('[data-y]'); if (b) pick(+b.getAttribute('data-y')); });
    pick(sel);
  }

  var KIND = { grew: function (el, p) { hero(el, p, el.getAttribute('data-cap')); }, road: road, years: years };
  function mount() { document.querySelectorAll('[data-pz]').forEach(function (el) { if (el.firstChild && el.pzw === el.clientWidth || !el.clientWidth) return; el.pzw = el.clientWidth; el.innerHTML = ''; var fresh = el; if (el.pzon) { fresh = el.cloneNode(false); el.parentNode.replaceChild(fresh, el); fresh.pzw = fresh.clientWidth; } fresh.pzon = true; KIND[fresh.getAttribute('data-pz')](fresh, D[fresh.getAttribute('data-p') || 'north']); }); }
  document.addEventListener('click', function (ev) { var t = ev.target.closest && ev.target.closest('.vpill.tog'); if (!t) return; var on = t.getAttribute('aria-pressed') !== 'true', f = t.closest('.bf'); t.setAttribute('aria-pressed', on); f.classList.toggle('hide', on); });
  var busy; function later() { clearTimeout(busy); busy = setTimeout(mount, 60); }
  function start() { mount(); new MutationObserver(later).observe(document.body, { childList: true, subtree: true }); }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
  addEventListener('resize', later);
})();
