/* MA-496, 1c: the Debts page. The station's board and its line, the wallet of tickets, the stubs torn next, the members and the card. */
(function () {
	'use strict';
	var h = TK.h, s = TK.s, P = TK.P, R = TK.R, G = TK.G, f1 = TK.f1, D = K.data, S = D.schedule, N = S.length, rec = document.getElementById('rec'), host = {};
	K.$$('[data-host]', rec).forEach(function (n) { host[n.dataset.host] = n; });
	var ALL = TK.debts(), by = {}, LOANS = ALL.filter(function (t) { return t.k !== 'card'; }), CARD = ALL.filter(function (t) { return t.k === 'card'; })[0];
	ALL.forEach(function (t) { by[t.id] = t; });
	/* by departure: the one that ends first, first; of two in one month, the smaller first */
	LOANS.sort(function (a, b) { return (a.endAt == null ? 1e4 : a.endAt) - (b.endAt == null ? 1e4 : b.endAt) || a.n - b.n; });
	var at = 0, sel = LOANS.length ? LOANS[0].id : null, who = 'all', picked = null, L = null, W = null, board = {}, listing = null;
	function pounds(n) { return '£' + Math.round(n).toLocaleString('en-GB'); }
	function total(i) { return i <= 0 ? D.total.n : S[Math.min(N, i) - 1].left; }
	function owed(id, i) { return i <= 0 ? by[id].n : S[Math.min(N, i) - 1].loans[id] || 0; }
	function say(i) { return i <= 0 ? 'Today' : S[Math.min(N, i) - 1].say; }

	/* what one member's part of a loan is: half of a joint one while their tickets are chosen */
	function half(t) { return who === 'all' ? null : t.of.filter(function (m) { return m.who === who && m.half; })[0] || null; }
	function theirs() { return who === 'all' ? LOANS.slice() : LOANS.filter(function (t) { return t.of.some(function (m) { return m.who === who; }); }); }
	function seg() { var opts = [['all', 'All ' + LOANS.length]]; Object.keys(D.member_debts || {}).forEach(function (w) { opts.push([w, w + ' ' + D.member_debts[w].length]); }); return opts.length > 2 ? TK.seg('Whose loans', opts, who, function (w) { K.stop(); who = w; picked = null; rows(); wallet(true); light(); mine(); }) : null; }

	/* ---------- the station: the board. Its big figure is the page's one total: it falls as the train moves ---------- */
	function station() {
		var n = TK.empty(host.station); way = null;
		var big = h('b', 'bd-big', D.total.say), mon = TK.flap('Today', 'bd-mon'), then = h('p', 'bd-then', D.total_alt.say);
		var top = h('div', 'bd-top', [h('div', 'bd-h', [h('h3', 'mp-over', 'What we owe · Household'), h('span', 'mp-foot', D.debts.length + (D.debts.length === 1 ? ' debt' : ' debts'))]), h('div', 'bd-tot', [big, mon]), then,
			h('div', 'bd-facts', D.facts.map(function (f) { return h('div', '', [h('span', 'mp-foot', f.label), h('b', '', f.say), h('span', 'mp-foot', f.note + (/^\d+ loans?$/.test(f.note) ? ' today' : ''))]); })), h('p', 'mp-foot bd-line', D.line)]); top.firstChild.appendChild(h('span', 'bd-i', TK.info('How the total is worked out', 'The total', D.line)));
		listing = h('div', 'bd-dep'); n.appendChild(h('div', LOANS.length ? 'sta-bd' : 'sta-bd none', [top, listing])); L = h('div', 'sta-ln'); n.appendChild(L); rows(); draw({ big: big, mon: mon, then: then });
	}
	/* the list: every loan once, by when it ends. The split by member is here, on the list it splits */
	function rows() {
		var list = theirs(), few = 9, m = who === 'all' ? null : D.by_member.filter(function (x) { return x.who === who; })[0], ul = h('ul', 'bd-list'); board = {}; TK.empty(listing);
		list.slice(0, few).forEach(function (t) {
			var mine = half(t), one = mine ? mine.say : t.d.in_pounds.say, fl = TK.flap(t.end || 'No end'), am = h('b', '', one), nm = h('span', 'bd-n', t.short + (mine ? ', half' : '')), b = h('button', 'bd-row', [fl, TK.dress(h('span', 'bd-ic', TK.icon(t.ic, 14)), t), nm, am], { type: 'button', 'aria-label': TK.plain(t.end + ', ' + t.name + ', ' + one), 'aria-pressed': 'false', go: function () { choose(t.id, 'board'); } });
			board[t.id] = { row: b, flap: fl, amt: am, name: nm, part: mine ? 0.5 : 1, gone: false }; ul.appendChild(h('li', '', b));
		});
		[h('div', 'bd-dh', [h('h3', 'mp-over', m ? m.who + ' owes ' + m.owes.say : 'Departures'), seg()]), ul, list.length > few ? h('button', 'bd-all', ['All ' + list.length + ' departures', TK.icon('chevron-right', 16)], { type: 'button', go: every }) : null].forEach(function (x) { if (x) listing.appendChild(x); });
		if (way) tell(Math.round(at), true);
	}

	/* ---------- the line: along it is time, its width is what is left ---------- */
	var way = null, train = null;
	/* the course in the box: from the platform, along the front, round and away to the sun. A smooth curve through these, then cut to equal months */
	function course(w, hh, small) {
		var p = small ? [[-30, .8], [.16, .815], [.45, .83], [.68, .81], [.86, .75], [.95, .64], [.91, .53], [.77, .46], [.58, .445], [.36, .455], [.17, .41], [.15, .325], [.3, .285], [.52, .3], [.7, .275], [.815, .25]]
			: [[-30, .815], [.13, .83], [.4, .84], [.62, .83], [.8, .79], [.915, .705], [.95, .6], [.905, .505], [.79, .45], [.62, .435], [.42, .45], [.24, .43], [.165, .355], [.24, .3], [.42, .3], [.6, .31], [.76, .285], [.845, .255]];
		p = p.map(function (q) { return [q[0] < -1 ? q[0] : q[0] * w, q[1] * hh]; });
		var out = [], i, j; for (i = 0; i < p.length - 1; i++) { var a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)]; for (j = 0; j < 24; j++) { var t = j / 24, t2 = t * t, t3 = t2 * t; out.push([0, 1].map(function (z) { return 0.5 * (2 * b[z] + (c[z] - a[z]) * t + (2 * a[z] - 5 * b[z] + 4 * c[z] - d[z]) * t2 + (3 * b[z] - a[z] - 3 * c[z] + d[z]) * t3); })); } } out.push(p[p.length - 1]);
		var len = [0]; for (i = 1; i < out.length; i++) len.push(len[i - 1] + Math.hypot(out[i][0] - out[i - 1][0], out[i][1] - out[i - 1][1]));
		var home = len[24], all = len[len.length - 1];
		function go(u) { u = Math.max(0, Math.min(all, u)); var lo = 0, hi = len.length - 1; while (hi - lo > 1) { var m = (lo + hi) >> 1; if (len[m] <= u) lo = m; else hi = m; } var q = (u - len[lo]) / (len[hi] - len[lo] || 1), A = out[lo], B = out[hi], dx = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dx, dy) || 1; return { x: A[0] + dx * q, y: A[1] + dy * q, tx: dx / l, ty: dy / l, nx: dy / l, ny: -dx / l }; }
		return { u: function (i) { return home + (all - home) * i / N; }, go: go, home: home };
	}
	function draw(bd) {
		if (!LOANS.length) return clear(); var small = rec.clientWidth < 700, w = L.clientWidth, hh = L.clientHeight, C = course(w, hh, small), wide = small ? 48 : 84, scale = wide / Math.max(D.total.n, S[0].left);
		/* amounts hidden: every loan the same width, and the line never narrows, so nothing can be read off it */
		var flat = TK.hidden, order = LOANS.slice().reverse(), each = wide * 0.8 / order.length;
		function wd(id, i) { return flat ? (owed(id, i) > 0 ? each : 0) : owed(id, i) * scale; }
		function lerp(id, i) { var a = Math.floor(i), b = Math.min(N, a + 1), v = wd(id, a), z = wd(id, b); return !z && by[id].whole ? v : v + (z - v) * (i - a); }
		function full(i) { return order.reduce(function (q, t) { return q + lerp(t.id, i); }, 0); }
		way = { C: C, full: full, w: w, h: hh, small: small, lerp: lerp, order: order, big: bd.big, mon: bd.mon, then: bd.then, strand: {}, spans: [] };
		var g = s('svg', { width: w, height: hh, viewBox: '0 0 ' + w + ' ' + hh, 'aria-hidden': 'true' }), hz = hh * 0.27, sun = C.go(1e9), sr = small ? 27 : 50; sun = [sun.x + (small ? 14 : 28), sun.y - (small ? 6 : 14)];
		var id = 'sk' + (small ? 1 : 0); g.appendChild(s('defs', {}, s('linearGradient', { id: id, x1: 0, y1: 0, x2: 0, y2: 1 }, [s('stop', { offset: 0, 'class': 'ln-s1' }), s('stop', { offset: 1, 'class': 'ln-s2' })])));
		R(g, 0, 0, w, hh, 'url(#' + id + ')');
		P(g, TK.relief(0, w, 3, hz + 30, small ? 8 : 10, function (x, y) { var dx = x - sun[0], dy = y - sun[1]; return Math.sin(x / 44 + y * 0.07) * 2 + (dy < 0 ? -1 : 1) * sr * 0.6 * Math.exp(-(dx * dx + dy * dy) / (4 * sr * sr)); }), null, 'var(--ln-r)', 0.9);
		TK.rosette(g, sun[0], sun[1], sr * 1.75, Math.round(D.total.n / 7), 'var(--ln-sr)', 0.8); P(g, TK.ring(sun[0], sun[1], sr), 'var(--mp-coral)'); var d = ''; for (var y = -sr + 5; y < sr; y += 4) { var c = Math.sqrt(sr * sr - y * y); d += 'M' + f1(sun[0] - c) + ' ' + f1(sun[1] + y) + 'h' + f1(2 * c); } P(g, d, null, 'var(--ln-s)', 1);
		/* everything from the horizon forward is painted far to near: rows of cloud, and the line a year at a time on its arches */
		var jobs = [], r, k; for (y = hz + 6; y < hh + 40; y += r * 0.92) { r = (small ? 6 : 9) + (small ? 13 : 24) * (y - hz) / (hh - hz); jobs.push({ y: y - r * 0.8, r: r, at: y }); }
		function deep(y) { return (small ? 9 : 18) + (small ? 22 : 46) * (y - hz) / (hh - hz); }
		var cut = [0]; for (k = 2; k < N; k += 12) cut.push(k); cut.push(N);
		for (k = 0; k < cut.length - 1; k++) { var lo = 0; for (var i = cut[k]; i <= cut[k + 1]; i++) { var e = edge(i); lo = Math.max(lo, e.low); } jobs.push({ y: lo + deep(lo) * 0.62, a: cut[k], b: cut[k + 1] }); } jobs.push({ y: edge(0).low + deep(edge(0).low) * 0.62, a: -1, b: 0 });
		function pt(i, off) { var q = i < 0 ? C.go(C.home + C.home * i) : C.go(C.u(i)); return [q.x + q.nx * off, q.y + q.ny * off]; }
		function edge(i) { var o = pt(i, 0), f = pt(i, full(Math.max(0, i))); return { low: Math.max(o[1], f[1]), pt: o[1] >= f[1] ? o : f }; }
		way.pt = pt; way.yrs = []; way.flags = {}; jobs.sort(function (a, b) { return a.y - b.y; });
		var line = G(g, { 'class': 'ln-all' }); jobs.forEach(function (J, z) { if (J.r) TK.clouds(line, J.at, -8, w + 8, J.r, 31 + z * 7, { fill: 'color-mix(in oklab, var(--ln-c1) ' + Math.round(100 * Math.max(0, Math.min(1, (J.at - hz) / (hh * 0.8 - hz)))) + '%, var(--ln-c2))', line: 'var(--ln-cl)', to: J.at + J.r * 1.4, w: 0.7 }); else year(line, J.a, J.b); });
		function year(g, a, b) {
			var st = a < 0 || N < 60 ? 0.25 : N < 120 ? 0.5 : 1, m = [], i; for (i = a; i < b; i += st) m.push(i); m.push(b); var sp = G(g), gg = G(sp, { 'data-k': 'mortgage' }), E = m.map(function (i) { return edge(i).pt; }), p0 = E[0], p1 = E[E.length - 1], x0 = Math.min(p0[0], p1[0]), x1 = Math.max(p0[0], p1[0]), dx = x1 - x0, ly = Math.max.apply(null, E.map(function (p) { return p[1]; })), ln = deep(ly);
			/* a year's arch: two piers and the curve between them, hung from the line's lower edge; none where the line climbs */
			if (a >= 0 && dx > (small ? 7 : 12) && Math.abs(p1[1] - p0[1]) < dx * 0.75) { var foot = ly + ln * 1.5 + 14, q0 = x0 + dx * 0.11, q1 = x1 - dx * 0.11, lowAt = function (x) { var u = (x - p0[0]) / (p1[0] - p0[0] || 1); return p0[1] + (p1[1] - p0[1]) * u; }, rx = (q1 - q0) / 2, crown = (lowAt(q0) + lowAt(q1)) / 2 + (small ? 6 : 9), ry = Math.min(rx, ln * 0.72); P(gg, TK.line(E.concat([[p1[0], foot], [p0[0], foot]]), true) + 'M' + f1(q0) + ' ' + f1(foot) + 'V' + f1(crown + ry) + 'A' + f1(rx) + ' ' + f1(ry) + ' 0 0 1 ' + f1(q1) + ' ' + f1(crown + ry) + 'V' + f1(foot) + 'Z', 'var(--ln-w)', null, 0, { 'fill-rule': 'evenodd' }); P(gg, 'M' + f1(q0) + ' ' + f1(crown + ry) + 'A' + f1(rx) + ' ' + f1(ry) + ' 0 0 1 ' + f1(q1) + ' ' + f1(crown + ry) + 'V' + f1(foot), null, 'var(--ln-wl)', small ? 0.8 : 1.4); }
			P(gg, TK.line(E.map(function (p) { return [p[0], p[1] + 2.5]; })), null, 't0', small ? 4 : 6);
			var o = m.map(function () { return 0; }); order.forEach(function (t) { var lo = [], up = [], some = false; m.forEach(function (i, z) { var v = lerp(t.id, Math.max(0, i)); if (v > 0) some = true; lo.push(pt(i, o[z])); o[z] += v; up.unshift(pt(i, o[z])); }); if (!some) return; var q = G(sp, { 'data-k': t.k, 'data-v': t.v }); P(q, TK.line(lo.concat(up), true), 'var(--s)', 'var(--s)', 0.35); (way.strand[t.id] = way.strand[t.id] || []).push(q); });
			/* the rails lie on the longest loan alone, so none is left in the air when a strand goes */
			var d = '', st2 = flat ? each / 3 : RAIL * scale, z, long = order[0].id; for (z = 1; z * st2 < lerp(long, Math.max(0, a)); z++) { var pts = []; m.forEach(function (i) { if (z * st2 <= lerp(long, Math.max(0, i)) - 1) pts.push(pt(i, z * st2)); }); if (pts.length > 1) d += TK.line(pts); } P(sp, d, null, 'var(--ln-f)', small ? 0.8 : 1.2); way.spans.push({ g: sp, a: a });
		}
		/* the end: a house at the sun's edge */
		var fin = pt(N, 0), hs = G(g, { 'data-k': 'mortgage' }); TK.house(hs, fin[0] + 2, fin[1] + 3, small ? 0.72 : 1.15);
		way.house = hs; way.fly = G(g); way.lit = P(g, '', null, 'var(--mp-ink)', 2.5); way.lit.setAttribute('stroke-linejoin', 'round'); way.gate = P(g, '', null, 'var(--mp-ink)', 2.5); way.gate.setAttribute('stroke-linecap', 'round');
		/* the train, from above, its cars each on their own piece of the bend */
		way.beam = P(g, 'M0 0L46 -17V17z', 'var(--ln-b)'); way.cars = [3, 2, 1, 0].map(function (z) { var c = G(g); if (z) { R(c, -30, -10, 30, 20, 'var(--mp-ink)', 5); R(c, -28.5, -8.5, 27, 17, 'var(--mp-surface)', 4); R(c, -28.5, -2, 27, 4, 'var(--mp-coral)'); P(c, 'M-23 -6h5M-13 -6h5M-23 6h5M-13 6h5', null, 'var(--mp-ink)', 1.6); } else { P(c, 'M-34 -10H-12C-4 -10 3 -5 3 0S-4 10 -12 10H-34z', 'var(--mp-ink)'); P(c, 'M-32.500 -8.500H-13C-6 -8.500 1 -4 1 0S-6 8.500 -13 8.500H-32.500z', 'var(--mp-coral)'); R(c, -28, -5.5, 11, 11, 'var(--mp-surface)', 2); P(c, TK.ring(-7, 0, 2.6), 'var(--mp-ink)'); } return { n: c, z: z }; });
		L.appendChild(g);
		/* words on their own quiet grounds */
		var tags = h('div', 'ln-tags', null, { 'aria-hidden': 'true' }), put = []; L.appendChild(tags);
		function tag(cls, t, x, y) { var n = h('span', 'ln-tag ' + cls, t); tags.appendChild(n); var a = n.offsetWidth, b = n.offsetHeight, l = Math.max(4, Math.min(w - a - 4, x - a / 2)), T = y - b / 2; if (put.some(function (q) { return l < q[2] + 3 && l + a > q[0] - 3 && T < q[3] + 1 && T + b > q[1] - 1; })) { n.remove(); return null; } put.push([l, T, l + a, T + b]); n.style.transform = 'translate(' + f1(l) + 'px,' + f1(T) + 'px)'; return n; }
		var sf = pt(0, full(0)); tag('now', 'Today', sf[0] + (small ? 6 : 0), sf[1] - (small ? 13 : 20)); if (fin) tag('', LOANS[LOANS.length - 1].end, fin[0] - (small ? 8 : 6), fin[1] + (small ? 14 : 20));
		var seen = {}, poles = ''; LOANS.forEach(function (t) { if (t.endAt == null || t.endAt >= N - 1 || seen[t.endAt]) return; seen[t.endAt] = true; var i = t.endAt + 1, p = pt(i, Math.max(full(i - 0.02), full(i))), top = p[1] - (small ? 13 : 20), l = tag('st', t.end, p[0], top) || tag('st', t.end, p[0], top - (small ? 0 : 26)); if (l) way.flags[t.endAt] = { n: l, x: l.style.transform }; poles += 'M' + f1(p[0]) + ' ' + f1(p[1] + 3) + 'V' + f1(p[1] - (l ? (small ? 8 : 12) : 7)); }); P(g, poles, null, 'var(--mp-ink)', 2);
		S.forEach(function (x, z) { if (/^20[34][05]-01/.test(x.month)) { var i = z + 1, f = full(i); if (f > 15) { var p = pt(i, f / 2); var yr = tag('yr', x.month.slice(0, 4), p[0], p[1]); if (yr) { TK.dress(yr, LOANS[LOANS.length - 1]); way.yrs.push({ i: i, n: yr }); } } } });
		/* words only: the next thing to happen. The figure is the board's */
		way.say = TK.say(function () { picked = null; light(); ride(0, 700); }); if (small) host.station.insertBefore(way.say.node, L); else L.appendChild(way.say.node);
		L.appendChild(h('p', 'ln-key mp-foot', TK.hidden ? 'Drag the train. Along is time; amounts are hidden, so every loan is drawn the same width.' : small ? 'Drag the train. Along is time; width is what is left.' : 'Drag the train. Along the line is time, its width is what is left. Each rail is ' + pounds(RAIL) + ', each arch a year.'));
		train = h('div', 'ln-train', null, { role: 'slider', tabindex: '0', 'aria-label': 'The train: what is left in any month', 'aria-valuemin': 0, 'aria-valuemax': N }); L.appendChild(train); train.addEventListener('keydown', function (e) { var st = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 12, PageDown: -12 }[e.key], to = e.key === 'Home' ? 0 : e.key === 'End' ? N : st ? Math.round(at) + st : null; if (to == null) return; e.preventDefault(); ride(Math.max(0, Math.min(N, to)), 160); });
		put_(at, true); light(); mine();
	}
	function clear() { way = null; L.appendChild(TK.dress(h('div', 'ln-none', TK.scene('train', L.clientWidth, L.clientHeight, 7)), { k: 'mortgage', v: 0 })); L.appendChild(h('div', 'tk-say', h('div', '', [h('b', '', 'No tickets out'), h('span', '', 'Nothing is owed. A loan added in the chat gets its ticket here.')]))); }
	/* one rail for every £50,000 of a total like ours: the round step that gives four to eight of them */
	var RAIL = (function (n) { var t = Math.pow(10, Math.floor(Math.log10(Math.max(10, n / 4)))), m = n / 4 / t; return t * (m >= 5 ? 5 : m >= 2 ? 5 : 2); })(LOANS.length ? LOANS[LOANS.length - 1].n : 1000);
	/* the train at month i (between two while it moves) */
	function put_(i, quiet) {
		at = i; if (!way || !train) return; var C = way.C, f = way.full(Math.min(N, i)), k = Math.max(0.42, Math.min(1, f / (way.small ? 48 : 84) * 1.15)) * (way.small ? 0.66 : 1), u = C.u(i), n = Math.round(i);
		way.cars.forEach(function (c) { var q = C.go(u - (c.z ? (34 + (c.z - 1) * 32) * k : 0) - 2), o = way.full(Math.max(0, Math.min(N, i))) / 2, turn = Math.atan2(q.ty, q.tx) * 57.3; c.n.setAttribute('transform', 'translate(' + f1(q.x + q.nx * o) + ' ' + f1(q.y + q.ny * o) + ') rotate(' + f1(turn) + ') scale(' + k.toFixed(3) + ')'); if (!c.z) way.beam.setAttribute('transform', c.n.getAttribute('transform')); });
		var a = way.pt(i, -5), b = way.pt(i, f + 5), m = way.pt(i, f / 2); way.gate.setAttribute('d', 'M' + f1(a[0]) + ' ' + f1(a[1]) + 'L' + f1(b[0]) + ' ' + f1(b[1])); train.style.transform = 'translate(' + f1(m[0] - 40) + 'px,' + f1(m[1] - 32) + 'px)';
		way.yrs.forEach(function (q) { q.n.style.visibility = i > q.i - 7 && i < q.i + 17 ? 'hidden' : ''; });
		if (way.was === n && !quiet) return; var before = quiet ? n : way.was; way.was = n; TK.uncount(); TK.empty(way.big); TK.words(way.big, pounds(total(n))); if (way.mon.dataset.t !== say(n)) { if (quiet) TK.setFlap(way.mon, say(n)); else TK.turnOver(way.mon, say(n)); }
		TK.empty(way.then); TK.words(way.then, n ? 'It is ' + D.total.say + ' today' : D.total_alt.say + ' in rupees'); 
		var w = news(n); way.say.set(w[0], w[1], n > 0); train.setAttribute('aria-valuenow', n); train.setAttribute('aria-valuetext', TK.plain(say(n) + ', ' + pounds(total(n)) + ' left. ' + w[0] + '. ' + w[1])); tell(n, quiet, before);
	}
	function back(t) { return /^[£₹][\d,]+ a month$/.test(t.pay || '') ? t.pay : null; }
	/* what a month is worth saying: what has just ended, or what ends next and what it gives back */
	function news(n) {
		var ends = LOANS.filter(function (t) { return t.endAt != null && t.endAt + 1 === n; }), next = LOANS.filter(function (t) { return t.endAt != null && owed(t.id, n) > 0; })[0], mine = picked && by[picked].endAt != null && owed(picked, n) > 0 ? by[picked] : null, t = mine || next;
		if (n === N) return ['Debt-free', 'Nothing left to pay']; if (ends.length > 1) return [ends.length + ' loans paid off', ends.map(function (t) { return t.short; }).join(' and ')]; if (ends.length) return [ends[0].short + ' is paid off', back(ends[0]) ? back(ends[0]) + ' back to you' : 'All of it, as planned'];
		if (!t) return ['No end dates on record', '']; return [t.short + (mine ? ' goes in ' : ' goes next, in ') + t.end, back(t) ? 'That gives you ' + back(t) + ' back' : t.whole ? 'All ' + pounds(owed(t.id, n)) + ' of it at once' : 'After its last payment'];
	}
	/* the rows, the strands, the flags and the tickets at month n. What ended since `before` goes with weight: its strand drops off the line, its row turns over, its ticket is stamped */
	function tell(n, quiet, before) {
		var now = LOANS.filter(function (t) { return t.endAt != null && !quiet && t.endAt + 1 > before && t.endAt + 1 <= n; });
		Object.keys(board).forEach(function (id) {
			var b = board[id], v = owed(id, n), gone = !v && by[id].endAt != null, text = pounds(v * b.part); if (b.text !== text) { b.text = text; TK.empty(b.amt); TK.words(b.amt, text); }
			if (b.gone === gone) return; b.gone = gone; b.row.classList.toggle('gone', gone); if (quiet) { TK.setFlap(b.flap, gone ? 'Paid off' : by[id].end || 'No end'); return; } TK.turnOver(b.flap, gone ? 'Paid off' : by[id].end); if (gone && (now.length < 3 || id === picked)) TK.spell(b.name, 110);
		});
		if (!way) return;
		LOANS.forEach(function (t) { var off = t.endAt != null && !owed(t.id, n), f = way.flags[t.endAt]; if (f) f.n.classList.toggle('off', off); (way.strand[t.id] || []).forEach(function (q) { q.style.visibility = off ? 'hidden' : ''; }); if (W && W.nodes[t.id] && W.nodes[t.id].classList.contains('paid') !== off) W.nodes[t.id].tk.paid(off); });
		now.forEach(function (t, i) {
			var f = way.flags[t.endAt], e = way.pt(t.endAt + 1, 0), q = G(way.fly, { 'data-k': t.k, 'data-v': t.v }), p; if (f) K.play(f.n, [{ transform: f.x }, { transform: f.x + ' translateY(-12px) scale(1.18)', offset: 0.35 }, { transform: f.x }], 340, { fill: 'none' }); if (K.reduced()) { q.remove(); return; }
			p = P(q, strand(t.id), 'var(--s)', 'var(--mp-surface)', 1.2); p.style.transformOrigin = f1(e[0]) + 'px ' + f1(e[1]) + 'px';
			K.play(p, [{ transform: 'none', easing: 'cubic-bezier(0.2,0.8,0.4,1)' }, { transform: 'translateY(-15px) rotate(1.6deg)', offset: 0.3, easing: 'cubic-bezier(0.6,0,0.9,0.5)' }, { transform: 'translateY(' + (way.small ? 130 : 210) + 'px) rotate(-7deg)' }], 560, { delay: i * 60, easing: 'linear', fill: 'both' }).then(function () { q.remove(); });
		});
		if (picked) light(); if (!quiet) follow(n, now);
	}
	/* the wallet follows the train: a ticket whose loan has just ended is out and stamped; once the train goes on, the next to end comes up */
	function follow(n, now) {
		if (!W || !W.list.length) return; var t0 = performance.now(), in_ = now.filter(function (t) { return W.nodes[t.id]; }), t = in_.filter(function (t) { return t.id === picked; })[0] || in_.filter(function (t) { return t.id === sel; })[0] || in_[in_.length - 1], wait = 0;
		if (t && !(picked && t.id !== picked)) { if (sel !== t.id) { open(t.id); wait = 260; } var k = W.nodes[t.id].tk; if (k.turned) k.flip(false); TK.thud(k.mark, k.inn, { delay: wait }); W.hold = t0 + wait + 900; return; }
		if (picked || t0 < (W.hold || 0)) return; var nx = W.list.filter(function (t) { return t.endAt != null && owed(t.id, n) > 0; })[0]; if (nx && nx.id !== sel) open(nx.id);
	}
	function ride(to, ms) { var from = at; TK.ride(function (p) { put_(p === 1 ? to : from + (to - from) * p); }, ms || 800); }
	/* a loan's own strand, from today to its end */
	function strand(id) { var lo = [], up = [], e = by[id].endAt + 1; for (var i = -1; i <= e; i += i < 0 || N < 60 ? 0.25 : N < 120 ? 0.5 : 1) { var o = 0, j = Math.max(0, i); for (var z = 0; way.order[z].id !== id; z++) o += way.lerp(way.order[z].id, Math.min(j, e - 0.01)); lo.push(way.pt(i, o - 1)); up.unshift(way.pt(i, o + way.lerp(id, Math.min(j, e - 0.01)) + 1)); } return TK.line(lo.concat(up), true); }
	/* the chosen loan's strand is outlined on the line, and its row on the board */
	function light() {
		var t = by[picked]; if (way && way.lit) way.lit.setAttribute('d', t && t.endAt != null && owed(picked, Math.round(at)) ? strand(picked) : '');
		Object.keys(board).forEach(function (k) { board[k].row.setAttribute('aria-pressed', k === picked); });
	}
	/* one member's loans stand out on the line; the others go quiet */
	function mine() { if (!way) return; var l = theirs().map(function (t) { return t.id; }); Object.keys(way.strand).forEach(function (id) { way.strand[id].forEach(function (q) { q.style.opacity = l.indexOf(id) < 0 ? 0.22 : ''; }); }); }
	/* a finger on the line: the nearest month, but never a jump to another pass while it is dragging */
	function near(x, y, stay) { var r = L.getBoundingClientRect(), best = 1e9, to = at; x -= r.left; y -= r.top; for (var i = 0; i <= N; i++) { var p = way.pt(i, way.full(i) / 2), q = Math.pow(p[0] - x, 2) + Math.pow(p[1] - y, 2) + (stay ? Math.pow(i - at, 2) * 3 : 0); if (q < best) { best = q; to = i; } } return { i: to, far: Math.sqrt(best) }; }
	var held = false; TK.drag(host.station, function (x, y) { if (L.dataset.drag) { if (!held) { K.stop(); held = true; if (picked) { picked = null; light(); } } put_(near(x, y, true).i); } }, function (moved, x, y) { held = false; if (!moved && L.dataset.drag) { var q = near(x, y); if (q.far < 60) ride(q.i, 420); } delete L.dataset.drag; });
	host.station.addEventListener('pointerdown', function (e) { if (LOANS.length && L.contains(e.target)) L.dataset.drag = '1'; else delete L.dataset.drag; }, true);
	/* one choice, everywhere: its ticket comes out, its strand is outlined, its row is marked. The train stays until it is asked */
	function choose(id, from) {
		picked = id; if (W && W.list.some(function (x) { return x.id === id; })) open(id); else { who = 'all'; sel = id; rows(); wallet(); mine(); } light(); if (way) { way.was = null; put_(at, true); }
		if (from !== 'board' && K.device !== 'desk') host.wallet.scrollIntoView({ block: 'nearest', behavior: K.reduced() ? 'auto' : 'smooth' });
		host.status.textContent = by[id].name + ' ends ' + by[id].end;
	}
	/* the train goes to where a loan ends; asked again there, it comes back to today */
	function rideTo(id) { var e = by[id].endAt + 1, there = Math.round(at) >= e; picked = id; light(); ride(there ? 0 : e, 650 + 650 * Math.abs(at - (there ? 0 : e)) / N); }
	function every() { var list = h('ul', 'tk-rows', LOANS.map(function (t) { return h('li', '', h('button', 'all-b', [TK.dress(h('span', 'bd-ic', TK.icon(t.ic, 16)), t), h('span', 'tk-rt', [h('span', 'mp-sub', t.name), h('span', 'mp-foot mp-ink2', (t.whole ? 'planned payoff ' : 'ends ') + t.end)]), h('b', 'mp-sub', t.d.in_pounds.say)], { type: 'button', go: function () { sh.close(); choose(t.id); } })); })), sh = TK.sheet('All ' + LOANS.length + ' tickets', 'the soonest to end first', list); }

	/* ---------- the wallet: one ticket is out at full size, the others stand behind it as coloured edges, in the order they end ---------- */
	function wallet(deal) {
		var n = TK.empty(host.wallet); if (!LOANS.length) { n.hidden = true; return; } n.hidden = false;
		n.appendChild(h('div', 'tk-hd', [h('h3', 'mp-hl', 'The tickets'), seg()])); W = { hand: h('div', 'hand', null, { 'data-scrolls': '' }), list: [], nodes: {} }; n.appendChild(W.hand); fill(deal);
		TK.drag(W.hand, function (x, y, dx) { var z = W.small ? 70 : 54, k = Math.trunc((dx - (W.base || 0)) / z); if (!k) return; W.base = (W.base || 0) + k * z; var i = W.list.findIndex(function (t) { return t.id === sel; }), to = Math.max(0, Math.min(W.list.length - 1, i + (W.small ? -k : k))); if (to !== i) { picked = W.list[to].id; open(picked); light(); } }, function (moved) { W.base = 0; if (moved) W.moved = performance.now(); });
	}
	function fill(deal) {
		W.list = theirs(); if (!W.list.some(function (t) { return t.id === sel; })) sel = (W.list.filter(function (t) { return owed(t.id, Math.round(at)) > 0; })[0] || W.list[0]).id;
		W.list.forEach(function (t) { var n = TK.ticket(t, { half: half(t), ride: rideTo, busy: function () { return performance.now() - (W.moved || -1e4) < 250; }, pick: function (id) { if (performance.now() - (W.moved || -1e4) < 250) return; if (id === sel) W.nodes[id].tk.flip(); else choose(id); } }); W.nodes[t.id] = n; W.hand.appendChild(n); if (at > 0 && t.endAt != null && !owed(t.id, Math.round(at))) n.tk.paid(true); });
		W.more = h('button', 'hand-more', [TK.icon('layers'), h('span', '', '')], { type: 'button', 'aria-haspopup': 'dialog', go: every }); W.hand.appendChild(W.more); W.pos = {}; lay(); W.list.forEach(function (t) { W.nodes[t.id].tk.draw(); }); if (deal) fan(380);
	}
	function tr(id) { return W.small ? 'translateY(' + W.pos[id] + 'px)' : 'translateX(' + W.pos[id] + 'px)'; }
	/* the hand is dealt: every ticket starts under the first and slides out to its own place */
	function fan(ms) { W.show.forEach(function (id, i) { K.play(W.nodes[id], [{ transform: W.small ? 'translateY(' + (W.pos[id] * 0.4 + 40) + 'px)' : 'translateX(0px)' }, { transform: tr(id) }], ms, { delay: 40 + i * 22, easing: K.ease.sheet }); }); }
	/* places every ticket. In the hand they lie one behind the other, each a little further on, so only the ends show; `was` is the ticket that was out */
	function lay(was) {
		var small = rec.clientWidth < 700, full = W.hand.clientWidth, e = small ? 46 : full < 740 ? 22 : 30, cap = small ? 4 : 9, old = W.pos, list = W.list.map(function (t) { return t.id; }), show = list.length > cap ? list.slice(0, cap - 1).concat(list[list.length - 1]) : list; if (show.indexOf(sel) < 0) show[cap - 2] = sel; W.show = show; W.small = small;
		var rest = list.length - show.length, th = 0, wide = small ? full : full - (show.length - 1) * e - (rest ? 58 : 0), out = show.indexOf(sel), pos = {}, z = {}, acc = 0; if (W.settle) W.settle(); W.hand.classList.toggle('up', small);
		list.forEach(function (id) { var n = W.nodes[id]; n.hidden = show.indexOf(id) < 0; n.style.width = wide + 'px'; n.style.height = 'auto'; });
		(small ? [sel] : show).forEach(function (id) { K.$$('.tkt-face', W.nodes[id]).forEach(function (x) { var hid = x.hidden; x.hidden = false; th = Math.max(th, x.offsetHeight); x.hidden = hid; }); }); th = Math.max(th + (small ? 46 : 0), small ? 290 : 262);
		show.forEach(function (id, i) { var n = W.nodes[id], last = i === show.length - 1; n.style.height = (small && id !== sel ? e + (last ? 0 : 14) : th) + 'px'; z[id] = small ? i + 1 : i === out ? 50 : i < out ? i + 1 : 40 - i; if (small || !was || id === sel || id === was) n.style.zIndex = z[id]; pos[id] = acc; acc += !small ? e : id === sel ? th - (last && !rest ? 0 : 6) : e; n.tk.open(id === sel, !small && i > out); }); W.pos = pos;
		W.more.hidden = !rest; K.$('span', W.more).textContent = small ? rest + ' more tickets' : '+' + rest; W.more.setAttribute('aria-label', 'All ' + list.length + ' tickets'); W.more.style.transform = small ? 'translateY(' + (acc + 4) + 'px)' : 'translateX(' + (full - 46) + 'px)'; if (rest && small) acc += 50; W.hand.style.height = (small ? acc : th) + 'px';
		show.forEach(function (id) { W.nodes[id].style.transform = tr(id); });
		/* the tickets between change which end they show while the two that move still cover them */
		function order() { clearTimeout(W.tm); W.settle = null; show.forEach(function (id) { if (id !== was || !o || o.style.zIndex !== '45') W.nodes[id].style.zIndex = z[id]; }); }
		if (!was || K.reduced()) { order(); return; }
		var n = W.nodes[sel], T = tr(sel), o = W.nodes[was];
		if (small) { show.forEach(function (id) { if (id === sel) K.play(W.nodes[id], [{ transform: 'translateY(' + (old[id] == null ? pos[id] + 60 : old[id]) + 'px)', clipPath: 'inset(-9px 0 ' + (th - 46) + 'px 0 round 14px)' }, { transform: 'translateY(' + (Math.min(old[id] == null ? 1e4 : old[id], pos[id]) - 12) + 'px)', clipPath: 'inset(-9px 0 ' + (th - 90) + 'px 0 round 14px)', offset: 0.34 }, { transform: T, clipPath: 'inset(-9px 0 0px 0 round 14px)' }], 420, { easing: K.ease.sheet }); else if (old[id] !== pos[id]) K.play(W.nodes[id], [{ transform: 'translateY(' + (old[id] == null ? pos[id] + 60 : old[id]) + 'px)' }, { transform: tr(id) }], 340, { easing: K.ease.sheet }); }); return; }
		/* the edge that was pressed is pulled up, opens into its ticket and comes down on top; the last one drops back to its edge */
		if (!small) { W.settle = order; W.tm = setTimeout(order, 215); } var iw = show.indexOf(was), right = old[sel] != null && list.indexOf(sel) > list.indexOf(was), shut = right ? 'inset(-44px -12px -44px ' + (wide - e) + 'px)' : 'inset(-44px ' + (wide - e) + 'px -44px -12px)', all = 'inset(-44px -12px -44px -12px)';
		K.play(n, [{ transform: T, clipPath: shut }, { transform: T + ' translateY(-34px)', clipPath: shut, offset: 0.24, easing: 'cubic-bezier(0.5,0,0.3,1)' }, { transform: T + ' translateY(-14px)', clipPath: all, offset: 0.74, easing: 'cubic-bezier(0.5,0,0.7,1)' }, { transform: T, clipPath: all }], 460, { easing: 'cubic-bezier(0.2,0.8,0.3,1)' });
		if (o && iw >= 0) { var zi = z[was], back_ = iw < out ? 'inset(-44px ' + (wide - e) + 'px -44px -12px)' : 'inset(-44px -12px -44px ' + (wide - e) + 'px)', X = tr(was); o.style.zIndex = 45; K.play(o, [{ transform: X, clipPath: all }, { transform: X + ' translateY(12px)', clipPath: all, offset: 0.4 }, { transform: X, clipPath: back_ }], 420, { easing: 'cubic-bezier(0.4,0,0.4,1)' }).then(function () { if (o.style.zIndex === '45') o.style.zIndex = zi; }); }
	}
	function open(id) { if (id === sel || !W.nodes[id]) return; var was = sel; sel = id; lay(was); W.nodes[id].tk.draw(); }

	/* ---------- coming up: the stubs torn next, in day order ---------- */
	function coming() {
		var n = TK.empty(host.coming), list = D.coming_up; if (!list.length) { n.hidden = true; return; }
		n.appendChild(h('div', 'tk-hd', [h('h3', 'mp-hl', 'Coming up'), h('span', 'mp-foot mp-ink2', 'payments and check-ins'), list.length > 7 ? h('button', 'cup-all', 'All ' + list.length, { type: 'button', go: function () { TK.sheet('Coming up', 'payments and check-ins', TK.rows(list.map(function (c) { return [c.title, c.note, c.say || 'to come']; }))); } }) : null]));
		var row = h('div', 'cup-row', null, { 'data-scrolls': '', role: 'list' }); n.appendChild(row);
		list.slice(0, 7).forEach(function (c) {
			var t = by[c.id], p = c.title.split(' · '), day = p[0].split(' '), asks = /asks/.test(c.note), top = h('span', 'cs-top', [h('b', '', day[1]), h('span', 'mp-foot', [h('span', '', day[0]), h('span', '', day[2])])]);
			var b = h('button', 'cs', [top, h('span', 'cs-bd', [h('span', 'mp-foot cs-n', p[1]), h('b', 'mp-sub', c.say || 'to come'), h('span', 'mp-foot', asks ? 'MyPaisa asks' : 'autopay')])], { type: 'button', 'aria-label': TK.plain(c.title + ', ' + (c.say || 'to come')), go: function () {
				var go = h('button', 'mp-btn mp-btn-tinted', t.k === 'card' ? 'See the card' : 'See its ticket', { type: 'button', go: function () { sh.close(); if (t.k === 'card') host.card.scrollIntoView({ block: 'center' }); else { choose(c.id); host.wallet.scrollIntoView({ block: 'nearest' }); } } }), sh = TK.sheet(p[1], p[0], [h('p', 'mp-num-l', c.say || 'To come'), h('p', 'mp-sub', c.note.charAt(0).toUpperCase() + c.note.slice(1) + '.'), h('p', 'mp-foot mp-ink2', t.name)], go);
			} }); row.appendChild(TK.dress(h('div', 'cs-w', b, { role: 'listitem' }), t));
		});
	}

	/* ---------- by member: each row's bar is that member's own debts, all on one scale ---------- */
	function member() {
		var n = TK.empty(host.member), M = D.by_member; n.hidden = !LOANS.length && !CARD; if (n.hidden) return; var most = Math.max.apply(null, M.filter(function (m) { return !m.total; }).map(function (m) { return m.owes.n; }).concat(1));
		n.appendChild(h('div', 'tk-hd', [h('h3', 'mp-hl', 'By member'), h('span', 'mp-foot mp-ink2 mb-as', 'the joint mortgage counts half to each'), TK.info('How these add up', 'How these add up', D.by_member_note)]));
		var tb = h('div', 'mb', null, { role: 'table', 'aria-label': 'What each member owes' }); tb.appendChild(h('div', 'mb-r mb-h', [h('span', 'mp-foot', 'Member', { role: 'columnheader' }), h('span', 'mb-bar', null, { 'aria-hidden': 'true' })].concat(['Owes', 'A month', 'Interest left'].map(function (x) { return h('span', 'mp-foot', x, { role: 'columnheader' }); })), { role: 'row' }));
		M.forEach(function (m) {
			var list = (D.member_debts || {})[m.who], bar = null; if (list && !TK.hidden) { bar = h('span', 'mb-bar', list.map(function (x) { var t = ALL.filter(function (t) { return t.name === x.label.replace(' (half)', ''); })[0]; return TK.dress(h('i', '', null, { css: 'width:' + (100 * Number(x.say.replace(/[^\d]/g, '')) / most) + '%' }), t); }), { 'aria-hidden': 'true' }); }
			var r = h('div', 'mb-r' + (m.total ? ' tot' : ''), [h('span', '', m.who, { role: 'rowheader' }), bar || h('span', 'mb-bar', null, { 'aria-hidden': 'true' }), h('span', '', m.owes.say, { role: 'cell' }), h('span', '', m.month.say, { role: 'cell' }), h('span', '', m.interest_left.say, { role: 'cell' })], { role: 'row' }); tb.appendChild(r);
		}); n.appendChild(tb);
		n.appendChild(h('button', 'mb-all', ['A month, and interest left', TK.icon('chevron-right', 16)], { type: 'button', 'aria-haspopup': 'dialog', go: function () { TK.sheet('By member', 'the joint mortgage counts half to each', [h('div', 'mb full', K.$$('.mb-r', tb).map(function (r) { return r.cloneNode(true); })), h('p', 'mp-foot mp-ink2', D.by_member_note)]); } }));
	}

	/* ---------- the credit card, as a card ---------- */
	function card() {
		var n = TK.empty(host.card), c = D.card; if (!c || !CARD) { n.hidden = true; return; } n.appendChild(h('div', 'tk-hd', [h('h3', 'mp-hl', c.title), h('span', 'mp-foot mp-ink2', c.aside), TK.info('About this card', c.title, [c.lead + ' ' + c.text, c.foot])]));
		var pl = TK.plastic(CARD), rows = c.rows.map(function (r) { return [r.title, r.note, r.say]; }); n.appendChild(h('div', 'crd-b', [h('a', 'crd-a', pl, { href: '#', 'aria-label': 'Open ' + c.title }), h('div', 'crd-r', [h('p', 'mp-sub', [h('b', '', c.lead), ' Nothing owed, no interest.']), TK.rows(rows.slice(-1)), h('button', 'mb-all', ['The last statement', TK.icon('chevron-right', 16)], { type: 'button', 'aria-haspopup': 'dialog', go: function () { TK.sheet(c.title, c.aside, [h('p', 'mp-sub', c.lead + ' ' + c.text), TK.rows(rows), h('p', 'mp-foot mp-ink2', c.foot)]); } })])])); pl.draw();
	}

	function all() { station(); wallet(); coming(); member(); card(); }
	TK.onDraw(all); TK.onWidth(rec, all);
	/* the arrival: the train comes in, and the line is laid ahead of it, a year's span at a time, each dropping on to its piers, as far as the house; the tickets are dealt under it.
	   Every figure stands from the first frame */
	function arrive() {
		if (!LOANS.length || !way) return; at = 0; put_(0, true); light(); Object.keys(board).forEach(function (id, i) { TK.turnOver(board[id].flap, null, 60 + i * 45); });
		if (!K.reduced()) { way.cars.forEach(function (c) { K.play(c.n, [{ translate: '-190px 0' }, { translate: '4px 0', offset: 0.86 }, { translate: '0 0' }], 760); }); K.play(way.beam, [{ translate: '-190px 0' }, { translate: '0 0' }], 760);
			var on = way.spans.filter(function (x) { return x.a >= 0; }).sort(function (a, b) { return a.a - b.a; }), gap = Math.min(30, 600 / on.length), drop = way.small ? 34 : 64;
			on.forEach(function (x, i) { K.play(x.g, [{ transform: 'translateY(' + -drop + 'px)', visibility: 'hidden' }, { transform: 'translateY(' + -drop + 'px)', visibility: 'visible', offset: 0.02, easing: 'cubic-bezier(0.5,0,0.9,0.6)' }, { transform: 'translateY(4px)', offset: 0.62, easing: 'ease-out' }, { transform: 'none' }], 280, { delay: 40 + i * gap, easing: 'linear' }); });
			Object.keys(way.flags).forEach(function (k) { var f = way.flags[k]; K.play(f.n, [{ transform: f.x + ' translateY(16px) scale(0.6)', opacity: 0 }, { transform: f.x, opacity: 1 }], 280, { delay: 160 + 600 * k / N, easing: K.ease.spring }); }); K.play(way.house, [{ transform: 'none' }, { transform: 'translateY(-10px)', offset: 0.45 }, { transform: 'none' }], 240, { delay: 660, fill: 'none' }); }
		TK.count(way.big, D.total.n * 0.8, D.total.n, pounds, 750); if (W && W.show) fan(560);
	}
	K.onPlay(function () { who = 'all'; picked = null; at = 0; sel = LOANS.length ? LOANS[0].id : null; station(); wallet(); arrive(); }); arrive();
	/* what the switch between the looks carries to the other one */
	if (window.LOOK) LOOK.page({ get: function () { var n = Math.round(at); return n ? S[n - 1].month.replace('-', '') : ''; }, debt: function () { return picked; }, set: function (m, id) { var n = S.findIndex(function (x) { return x.month.replace('-', '') === m; }) + 1; if (id && LOANS.some(function (t) { return t.id === id; })) { picked = id; if (W && W.nodes[id]) open(id); light(); } if (way) { way.was = null; put_(n, true); } }, parts: function () { var p = { sum: [way && way.big] }; LOANS.forEach(function (t) { p[t.id] = [board[t.id] && K.$('.bd-ic', board[t.id].row), W && W.nodes[t.id]]; }); if (CARD) p[CARD.id] = [K.$('.pl', host.card)]; return p; } });
})();
