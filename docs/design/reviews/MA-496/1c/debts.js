/* MA-496, 1c: the Debts page. The station's board and its line, the wallet of tickets, the stubs torn next, the members and the card. */
(function () {
	'use strict';
	var h = TK.h, s = TK.s, P = TK.P, R = TK.R, G = TK.G, f1 = TK.f1, D = K.data, S = D.schedule, N = S.length, rec = document.getElementById('rec'), host = {};
	K.$$('[data-host]', rec).forEach(function (n) { host[n.dataset.host] = n; });
	var ALL = TK.debts(), by = {}, LOANS = ALL.filter(function (t) { return t.k !== 'card'; }), CARD = ALL.filter(function (t) { return t.k === 'card'; })[0];
	ALL.forEach(function (t) { by[t.id] = t; });
	/* by departure: the one that ends first, first; of two in one month, the smaller first */
	LOANS.sort(function (a, b) { return (a.endAt == null ? 1e4 : a.endAt) - (b.endAt == null ? 1e4 : b.endAt) || a.n - b.n; });
	var at = 0, sel = LOANS.length ? LOANS[LOANS.length - 1].id : null, who = 'all', picked = null, L = null, W = null, board = {};
	function pounds(n) { return '£' + Math.round(n).toLocaleString('en-GB'); }
	function total(i) { return i <= 0 ? D.total.n : S[Math.min(N, i) - 1].left; }
	function owed(id, i) { return i <= 0 ? by[id].n : S[Math.min(N, i) - 1].loans[id] || 0; }
	function say(i) { return i <= 0 ? 'Today' : S[Math.min(N, i) - 1].say; }

	/* ---------- the station: the board ---------- */
	function station() {
		var n = TK.empty(host.station), few = 9; board = {};
		var top = h('div', 'bd-top', [h('div', 'bd-h', [h('h3', 'mp-over', 'What we owe · Household'), h('span', 'mp-foot', D.debts.length + (D.debts.length === 1 ? ' debt' : ' debts'))]), h('div', 'bd-tot', [h('b', 'bd-big', D.total.say), h('span', '', D.total_alt.say)]), h('p', 'mp-foot', D.line),
			h('div', 'bd-facts', D.facts.map(function (f) { return h('div', '', [h('span', 'mp-foot', f.label), h('b', '', f.say), h('span', 'mp-foot', f.note)]); }))]);
		var ul = h('ul', 'bd-list');
		LOANS.slice(0, few).forEach(function (t) {
			var fl = TK.flap(t.end || 'No end'), am = h('b', '', t.d.in_pounds.say), b = h('button', 'bd-row', [fl, TK.dress(h('span', 'bd-ic', TK.icon(t.ic, 14)), t), h('span', 'bd-n', t.short), am], { type: 'button', 'aria-label': TK.plain(t.end + ', ' + t.name + ', ' + t.d.in_pounds.say), 'aria-pressed': 'false', go: function () { choose(t.id, 'board'); } });
			board[t.id] = { row: b, flap: fl, amt: am }; ul.appendChild(h('li', '', b));
		});
		var bd = h('div', LOANS.length ? 'sta-bd' : 'sta-bd none', [top, h('div', 'bd-dep', [h('div', 'bd-dh', [h('h3', 'mp-over', 'Departures'), h('span', 'mp-foot', 'when each loan ends')]), ul, LOANS.length > few ? h('button', 'bd-all', ['All ' + LOANS.length + ' departures', TK.icon('chevron-right', 16)], { type: 'button', go: every }) : null])]);
		n.appendChild(bd); L = h('div', 'sta-ln'); n.appendChild(L); draw();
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
	function draw() {
		TK.empty(L); if (!LOANS.length) return clear(); var small = rec.clientWidth < 700, w = L.clientWidth, hh = L.clientHeight, C = course(w, hh, small), wide = small ? 48 : 84, scale = wide / Math.max(D.total.n, S[0].left);
		/* amounts hidden: every loan the same width, and the line never narrows, so nothing can be read off it */
		var flat = TK.hidden, order = LOANS.slice().reverse(), each = wide * 0.8 / order.length;
		function wd(id, i) { return flat ? (owed(id, i) > 0 ? each : 0) : owed(id, i) * scale; }
		function lerp(id, i) { var a = Math.floor(i), b = Math.min(N, a + 1), v = wd(id, a), z = wd(id, b); return !z && by[id].whole ? v : v + (z - v) * (i - a); }
		function full(i) { return order.reduce(function (q, t) { return q + lerp(t.id, i); }, 0); }
		way = { C: C, full: full, w: w, h: hh, small: small, lerp: lerp, order: order };
		var g = s('svg', { width: w, height: hh, viewBox: '0 0 ' + w + ' ' + hh, 'aria-hidden': 'true' }), hz = hh * 0.27, sun = C.go(1e9), sr = small ? 27 : 50; sun = [sun.x + (small ? 14 : 28), sun.y - (small ? 6 : 14)];
		var id = 'sk' + (small ? 1 : 0); g.appendChild(s('defs', {}, s('linearGradient', { id: id, x1: 0, y1: 0, x2: 0, y2: 1 }, [s('stop', { offset: 0, 'class': 'ln-s1' }), s('stop', { offset: 1, 'class': 'ln-s2' })])));
		R(g, 0, 0, w, hh, 'url(#' + id + ')');
		P(g, TK.relief(0, w, 3, hz + 30, 5, function (x, y) { var dx = x - sun[0], dy = y - sun[1]; return Math.sin(x / 44 + y * 0.07) * 2 + (dy < 0 ? -1 : 1) * sr * 0.6 * Math.exp(-(dx * dx + dy * dy) / (4 * sr * sr)); }), null, 'var(--ln-r)', 1);
		TK.rosette(g, sun[0], sun[1], sr * 1.75, Math.round(D.total.n / 7), 'var(--ln-sr)', 0.8); P(g, TK.ring(sun[0], sun[1], sr), 'var(--mp-coral)'); var d = ''; for (var y = -sr + 5; y < sr; y += 4) { var c = Math.sqrt(sr * sr - y * y); d += 'M' + f1(sun[0] - c) + ' ' + f1(sun[1] + y) + 'h' + f1(2 * c); } P(g, d, null, 'var(--ln-s)', 1);
		/* everything from the horizon forward is painted far to near: rows of cloud, and the line a year at a time on its arches */
		var jobs = [], r, k; for (y = hz + 6; y < hh + 40; y += r * 0.92) { r = (small ? 6 : 9) + (small ? 13 : 24) * (y - hz) / (hh - hz); jobs.push({ y: y - r * 0.8, r: r, at: y }); }
		function deep(y) { return (small ? 9 : 18) + (small ? 22 : 46) * (y - hz) / (hh - hz); }
		var cut = [0]; for (k = 2; k < N; k += 12) cut.push(k); cut.push(N);
		for (k = 0; k < cut.length - 1; k++) { var lo = 0; for (var i = cut[k]; i <= cut[k + 1]; i++) { var e = edge(i); lo = Math.max(lo, e.low); } jobs.push({ y: lo + deep(lo) * 0.62, a: cut[k], b: cut[k + 1] }); } jobs.push({ y: edge(0).low + deep(edge(0).low) * 0.62, a: -1, b: 0 });
		function pt(i, off) { var q = i < 0 ? C.go(C.home + C.home * i) : C.go(C.u(i)); return [q.x + q.nx * off, q.y + q.ny * off]; }
		function edge(i) { var o = pt(i, 0), f = pt(i, full(Math.max(0, i))); return { low: Math.max(o[1], f[1]), pt: o[1] >= f[1] ? o : f }; }
		way.pt = pt; way.yrs = []; way.flags = {}; jobs.sort(function (a, b) { return a.y - b.y; });
		var line = G(g, { 'class': 'ln-all' }); jobs.forEach(function (J, z) { if (J.r) TK.clouds(line, J.at, -8, w + 8, J.r, 31 + z * 7, { fill: 'color-mix(in oklab, var(--ln-c1) ' + Math.round(100 * Math.max(0, Math.min(1, (J.at - hz) / (hh * 0.8 - hz)))) + '%, var(--ln-c2))', line: 'var(--ln-cl)', to: J.at + J.r * 1.4, w: small ? 0.7 : 0.9 }); else year(line, J.a, J.b); });
		function year(g, a, b) {
			var st = a < 0 ? 0.25 : 1, m = [], i, e; for (i = a; i < b; i += st) m.push(i); m.push(b); var gg = G(g, { 'data-k': 'mortgage' }), E = m.map(function (i) { return edge(i).pt; }), p0 = E[0], p1 = E[E.length - 1], x0 = Math.min(p0[0], p1[0]), x1 = Math.max(p0[0], p1[0]), dx = x1 - x0, ly = Math.max.apply(null, E.map(function (p) { return p[1]; })), ln = deep(ly);
			/* a year's arch: two piers and the curve between them, hung from the line's lower edge; none where the line climbs */
			if (a >= 0 && dx > (small ? 7 : 12) && Math.abs(p1[1] - p0[1]) < dx * 0.75) { var foot = ly + ln * 1.5 + 14, q0 = x0 + dx * 0.11, q1 = x1 - dx * 0.11, lowAt = function (x) { var u = (x - p0[0]) / (p1[0] - p0[0] || 1); return p0[1] + (p1[1] - p0[1]) * u; }, rx = (q1 - q0) / 2, crown = (lowAt(q0) + lowAt(q1)) / 2 + (small ? 6 : 9), ry = Math.min(rx, ln * 0.72); P(gg, TK.line(E.concat([[p1[0], foot], [p0[0], foot]]), true) + 'M' + f1(q0) + ' ' + f1(foot) + 'V' + f1(crown + ry) + 'A' + f1(rx) + ' ' + f1(ry) + ' 0 0 1 ' + f1(q1) + ' ' + f1(crown + ry) + 'V' + f1(foot) + 'Z', 'var(--ln-w)', null, 0, { 'fill-rule': 'evenodd' }); P(gg, 'M' + f1(q0) + ' ' + f1(crown + ry) + 'A' + f1(rx) + ' ' + f1(ry) + ' 0 0 1 ' + f1(q1) + ' ' + f1(crown + ry) + 'V' + f1(foot), null, 'var(--ln-wl)', small ? 0.8 : 1.4); }
			P(gg, TK.line(E.map(function (p) { return [p[0], p[1] + 2.5]; })), null, 't0', small ? 4 : 6);
			var o = m.map(function () { return 0; }); order.forEach(function (t) { var lo = [], up = [], some = false; m.forEach(function (i, z) { var v = lerp(t.id, Math.max(0, i)); if (v > 0) some = true; lo.push(pt(i, o[z])); o[z] += v; up.unshift(pt(i, o[z])); }); if (!some) return; var q = G(g, { 'data-k': t.k, 'data-v': t.v }), last = pt(b + 0.3, 0); P(q, TK.line(lo.concat(up), true), 'k', 'k', 0.35); });
			var d = '', st2 = (flat ? each / 3 : 10000 * scale), z; for (z = 1; z * st2 < full(Math.max(0, a)); z++) { var pts = []; m.forEach(function (i) { if (z * st2 <= full(Math.max(0, i))) pts.push(pt(i, z * st2)); }); if (pts.length > 1) d += TK.line(pts); } P(g, d, null, 'var(--ln-f)', small ? 0.6 : 0.9);
		}
		/* the end: a house at the sun's edge */
		var fin = pt(N, 0), hs = G(g, { 'data-k': 'mortgage' }); TK.house(hs, fin[0] + 2, fin[1] + 3, small ? 0.72 : 1.15);
		way.sun = K.$$('.ln-sun', g)[0]; way.house = hs; var mid = [], z0; for (z0 = 0; z0 <= N; z0 += 2) mid.push(pt(z0, full(z0) / 2)); way.run = P(g, TK.line(mid), null, 'var(--mp-surface)', small ? 3 : 5); way.run.setAttribute('stroke-linecap', 'round'); way.run.setAttribute('pathLength', '1'); way.run.setAttribute('stroke-dasharray', '1 1'); way.run.style.opacity = 0; way.tags = null; way.lit = P(g, '', null, 'var(--mp-ink)', 2.5); way.lit.setAttribute('stroke-linejoin', 'round'); way.gate = P(g, '', null, 'var(--mp-ink)', 2.5); way.gate.setAttribute('stroke-linecap', 'round');
		/* the train, from above, its cars each on their own piece of the bend */
		way.beam = P(g, 'M0 0L46 -17V17z', 'var(--ln-b)'); way.cars = [3, 2, 1, 0].map(function (z) { var c = G(g); if (z) { R(c, -30, -10, 30, 20, 'var(--mp-ink)', 5); R(c, -28.5, -8.5, 27, 17, 'var(--mp-surface)', 4); R(c, -28.5, -2, 27, 4, 'var(--mp-coral)'); P(c, 'M-23 -6h5M-13 -6h5M-23 6h5M-13 6h5', null, 'var(--mp-ink)', 1.6); } else { P(c, 'M-34 -10H-12C-4 -10 3 -5 3 0S-4 10 -12 10H-34z', 'var(--mp-ink)'); P(c, 'M-32.500 -8.500H-13C-6 -8.500 1 -4 1 0S-6 8.500 -13 8.500H-32.500z', 'var(--mp-coral)'); R(c, -28, -5.5, 11, 11, 'var(--mp-surface)', 2); P(c, TK.ring(-7, 0, 2.6), 'var(--mp-ink)'); } return { n: c, z: z }; });
		L.appendChild(g);
		/* words on their own quiet grounds */
		var tags = h('div', 'ln-tags', null, { 'aria-hidden': 'true' }), put = []; L.appendChild(tags);
		function tag(cls, t, x, y) { var n = h('span', 'ln-tag ' + cls, t); tags.appendChild(n); var a = n.offsetWidth, b = n.offsetHeight, l = Math.max(4, Math.min(w - a - 4, x - a / 2)), T = y - b / 2; if (put.some(function (q) { return l < q[2] + 3 && l + a > q[0] - 3 && T < q[3] + 1 && T + b > q[1] - 1; })) { n.remove(); return null; } put.push([l, T, l + a, T + b]); n.style.transform = 'translate(' + f1(l) + 'px,' + f1(T) + 'px)'; return n; }
		var sf = pt(0, full(0)); tag('now', 'Today', sf[0] + (small ? 6 : 0), sf[1] - (small ? 13 : 20)); if (fin) tag('', LOANS[LOANS.length - 1].end, fin[0] - (small ? 8 : 6), fin[1] + (small ? 14 : 20));
		var seen = {}, poles = ''; LOANS.forEach(function (t) { if (t.endAt == null || t.endAt >= N - 1 || seen[t.endAt]) return; seen[t.endAt] = true; var i = t.endAt + 1, p = pt(i, Math.max(full(i - 0.02), full(i))), top = p[1] - (small ? 13 : 20), l = tag('st', t.end, p[0], top) || tag('st', t.end, p[0], top - (small ? 0 : 22)); if (l) way.flags[t.endAt] = { n: l, x: l.style.transform }; poles += 'M' + f1(p[0]) + ' ' + f1(p[1] + 3) + 'V' + f1(p[1] - (l ? (small ? 8 : 12) : 7)); }); P(g, poles, null, 'var(--mp-ink)', 2);
		S.forEach(function (x, z) { if (/^20[34][05]-01/.test(x.month)) { var i = z + 1, f = full(i); if (f > 15) { var p = pt(i, f / 2); var yr = tag('yr', x.month.slice(0, 4), p[0], p[1]); if (yr) { TK.dress(yr, LOANS[LOANS.length - 1]); way.yrs.push({ i: i, n: yr }); } } } });
		way.sign = TK.flap('Today'); way.left = h('b', '', ''); way.note = h('span', 'mp-foot', ''); L.appendChild(h('div', 'ln-sign', [h('div', '', [way.sign, way.left]), way.note]));
		L.appendChild(h('p', 'ln-key mp-foot', small ? 'Drag the train. Along is time; width is what is left.' : 'Drag the train. Along the line is time; its width is what is left. Each fine line is £10,000, each arch a year.'));
		train = h('div', 'ln-train', null, { role: 'slider', tabindex: '0', 'aria-label': 'The train: what is left in any month', 'aria-valuemin': 0, 'aria-valuemax': N }); L.appendChild(train); train.addEventListener('keydown', function (e) { var st = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 12, PageDown: -12 }[e.key], to = e.key === 'Home' ? 0 : e.key === 'End' ? N : st ? Math.round(at) + st : null; if (to == null) return; e.preventDefault(); ride(Math.max(0, Math.min(N, to)), 160); });
		put_(at); light();
	}
	function clear() { L.appendChild(TK.dress(h('div', 'ln-none', TK.scene('train', L.clientWidth, L.clientHeight, 7)), { k: 'mortgage', v: 0 })); L.appendChild(h('div', 'ln-sign', [h('div', '', [h('b', '', 'No tickets out')]), h('span', 'mp-foot', 'Nothing is owed. A loan added in the chat gets its ticket here.')])); }
	/* the train at month i (between two while it moves) */
	function put_(i) {
		at = i; if (!way || !train) return; var C = way.C, f = way.full(Math.min(N, i)), k = Math.max(0.42, Math.min(1, f / (way.small ? 48 : 84) * 1.15)) * (way.small ? 0.66 : 1), u = C.u(i), n = Math.round(i);
		way.cars.forEach(function (c) { var q = C.go(u - (c.z ? (34 + (c.z - 1) * 32) * k : 0) - 2), o = way.full(Math.max(0, Math.min(N, i))) / 2, turn = Math.atan2(q.ty, q.tx) * 57.3; c.n.setAttribute('transform', 'translate(' + f1(q.x + q.nx * o) + ' ' + f1(q.y + q.ny * o) + ') rotate(' + f1(turn) + ') scale(' + k.toFixed(3) + ')'); if (!c.z) way.beam.setAttribute('transform', c.n.getAttribute('transform')); });
		var a = way.pt(i, -5), b = way.pt(i, f + 5), m = way.pt(i, f / 2); way.gate.setAttribute('d', 'M' + f1(a[0]) + ' ' + f1(a[1]) + 'L' + f1(b[0]) + ' ' + f1(b[1])); train.style.transform = 'translate(' + f1(m[0] - 40) + 'px,' + f1(m[1] - 32) + 'px)';
		way.yrs.forEach(function (q) { q.n.style.visibility = i > q.i - 7 && i < q.i + 17 ? 'hidden' : ''; });
		if (way.was === n) return; way.was = n; TK.empty(way.left); TK.words(way.left, pounds(total(n)) + ' left'); var fl = say(n); if (way.sign.dataset.t !== fl) { TK.turnOver(way.sign, fl); }
		var ends = LOANS.filter(function (t) { return t.endAt != null && t.endAt + 1 === n; }), on = LOANS.filter(function (t) { return owed(t.id, n) > 0; }).length, first = LOANS[0], back = function (t) { return /^[£₹][\d,]+ a month$/.test(t.pay || '') ? t.pay : null; }, note = n === 0 ? (first.end && way.small ? 'First to go: ' + first.short + ', ' + first.end : first.end ? first.short + ' ends first, in ' + first.end + (back(first) ? ': ' + back(first) + ' back' : '') : 'No end dates on record') : n === N ? 'Nothing left to pay' : ends.length > 1 && way.small ? ends.length + ' loans are paid off here' : ends.length ? ends.map(function (t) { return t.short; }).join(' and ') + (ends.length > 1 ? ' are paid off' : ' is paid off' + (back(ends[0]) ? ': ' + back(ends[0]) + ' back' : '')) : on + (on === 1 ? ' loan' : ' loans') + ' still running'; TK.empty(way.note); TK.words(way.note, note);
		train.setAttribute('aria-valuenow', n); train.setAttribute('aria-valuetext', TK.plain(fl + ', ' + pounds(total(n)) + ' left. ' + note));
		LOANS.forEach(function (t) { var b = board[t.id]; if (!b) return; var v = owed(t.id, n); b.row.classList.toggle('gone', !v); TK.empty(b.amt); TK.words(b.amt, v ? pounds(v) : 'paid off'); });
		/* a debt that ends as the train goes by: its flag goes up on the line and its ticket is stamped, once */
		LOANS.forEach(function (t) { var off = t.endAt != null && !owed(t.id, n), nd = W && W.nodes[t.id], fl = way.flags[t.endAt]; if (fl) { fl.n.classList.toggle('off', off); } if (nd) { var was = nd.classList.contains('paid'); nd.classList.toggle('paid', off); if (off && !was) { if (!nd.hidden) TK.stamp(K.$('.tkt-sp', nd)); if (fl) K.play(fl.n, [{ transform: fl.x }, { transform: fl.x + ' translateY(-9px) scale(1.16)', offset: 0.4 }, { transform: fl.x }], 340, { fill: 'none' }); } } });
	}
	function ride(to, ms) { var from = at; TK.ride(function (p) { put_(p === 1 ? to : from + (to - from) * p); }, ms || 800); }
	/* the chosen loan's own strand, outlined from today to its end */
	function light() {
		if (!way || !way.lit) return; var t = by[picked], d = ''; if (t && t.endAt != null) { var lo = [], up = [], e = t.endAt + 1; for (var i = -1; i <= e; i += i < 0 ? 0.25 : 1) { var o = 0, j = Math.max(0, i); for (var z = 0; way.order[z].id !== picked; z++) o += way.lerp(way.order[z].id, Math.min(j, e - 0.01)); lo.push(way.pt(i, o - 1)); up.unshift(way.pt(i, o + way.lerp(picked, Math.min(j, e - 0.01)) + 1)); } d = TK.line(lo.concat(up), true); } way.lit.setAttribute('d', d);
		Object.keys(board).forEach(function (k) { board[k].row.setAttribute('aria-pressed', k === picked); });
	}
	/* a finger on the line: the nearest month, but never a jump to another pass while it is dragging */
	function near(x, y, stay) { var r = L.getBoundingClientRect(), best = 1e9, to = at; x -= r.left; y -= r.top; for (var i = 0; i <= N; i++) { var p = way.pt(i, way.full(i) / 2), q = Math.pow(p[0] - x, 2) + Math.pow(p[1] - y, 2) + (stay ? Math.pow(i - at, 2) * 3 : 0); if (q < best) { best = q; to = i; } } return { i: to, far: Math.sqrt(best) }; }
	var held = false; TK.drag(host.station, function (x, y) { if (L.dataset.drag) { if (!held) { K.stop(); held = true; } put_(near(x, y, true).i); } }, function (moved, x, y) { held = false; if (!moved && L.dataset.drag) { var q = near(x, y); if (q.far < 60) ride(q.i, 420); } delete L.dataset.drag; });
	host.station.addEventListener('pointerdown', function (e) { if (LOANS.length && L.contains(e.target)) L.dataset.drag = '1'; else delete L.dataset.drag; }, true);
	/* the wallet is drawn again: tickets already paid at the train's month keep their stamp */
	function marks() { LOANS.forEach(function (t) { if (W.nodes[t.id]) W.nodes[t.id].classList.toggle('paid', at > 0 && t.endAt != null && !owed(t.id, Math.round(at))); }); }

	/* one choice, everywhere: its ticket comes out, its strand is outlined, the train goes to where it ends */
	function choose(id, from) {
		picked = id; light(); var t = by[id]; if (t.endAt != null) ride(t.endAt + 1, 800);
		if (W && W.list.some(function (x) { return x.id === id; })) open(id); else { who = 'all'; sel = id; wallet(); }
		if (from === 'board' && K.device !== 'desk') host.wallet.scrollIntoView({ block: 'nearest', behavior: K.reduced() ? 'auto' : 'smooth' });
		host.status.textContent = t.name + ' ends ' + t.end;
	}
	function every() { var list = h('ul', 'tk-rows', LOANS.map(function (t) { return h('li', '', h('button', 'all-b', [TK.dress(h('span', 'bd-ic', TK.icon(t.ic, 16)), t), h('span', 'tk-rt', [h('span', 'mp-sub', t.name), h('span', 'mp-foot mp-ink2', (t.whole ? 'planned payoff ' : 'ends ') + t.end)]), h('b', 'mp-sub', t.d.in_pounds.say)], { type: 'button', go: function () { sh.close(); choose(t.id); } })); })), sh = TK.sheet('All ' + LOANS.length + ' tickets', 'the soonest to end first', list); }

	/* ---------- the wallet: every ticket's edge shows, one is out ---------- */
	function wallet() {
		var n = TK.empty(host.wallet); if (!LOANS.length) { n.hidden = true; return; } n.hidden = false; var opts = [['all', 'All ' + LOANS.length]]; Object.keys(D.member_debts || {}).forEach(function (w) { opts.push([w, w + ' ' + D.member_debts[w].length]); });
		var seg = opts.length > 2 ? TK.seg('Whose tickets', opts, who, function (w) { who = w; K.stop(); fill(true); }) : null;
		n.appendChild(h('div', 'tk-hd', [h('h3', 'mp-hl', 'The tickets'), seg])); W = { hand: h('div', 'hand', null, { 'data-scrolls': '' }), list: [], nodes: {} }; n.appendChild(W.hand); fill(false);
		TK.drag(W.hand, function (x, y, dx) { var z = way.small ? 70 : 62, k = Math.trunc((dx - (W.base || 0)) / z); if (!k) return; W.base = (W.base || 0) + k * z; var i = W.list.findIndex(function (t) { return t.id === sel; }), to = Math.max(0, Math.min(W.list.length - 1, i + (way.small ? -k : k))); if (to !== i) { K.stop(); open(W.list[to].id); picked = sel; light(); } }, function (moved) { W.base = 0; if (moved) W.moved = performance.now(); });
	}
	function fill(deal) {
		W.list = who === 'all' ? LOANS.slice() : LOANS.filter(function (t) { return t.of.some(function (m) { return m.who === who; }); }); if (!W.list.some(function (t) { return t.id === sel; })) sel = W.list[W.list.length - 1].id;
		TK.empty(W.hand); W.nodes = {}; W.list.forEach(function (t) { var m = who === 'all' ? null : t.of.filter(function (m) { return m.who === who && m.half; })[0], n = TK.ticket(t, { half: m, pick: function (id) { if (performance.now() - (W.moved || -1e4) < 250) return; if (id === sel) W.nodes[id].tk.flip(); else choose(id); } }); W.nodes[t.id] = n; W.hand.appendChild(n); });
		W.more = h('button', 'hand-more', [TK.icon('layers'), h('span', '', '')], { type: 'button', 'aria-haspopup': 'dialog', go: every }); W.hand.appendChild(W.more); W.pos = {}; lay(false); W.list.forEach(function (t) { W.nodes[t.id].tk.draw(); }); marks();
		if (deal) W.show.forEach(function (id, i) { K.play(W.nodes[id], [{ transform: way.small ? 'translateY(' + (W.pos[id] + 40) + 'px)' : 'translateX(' + (W.pos[id] + 90) + 'px)' }, { transform: tr(id) }], 340, { delay: i * 26, easing: K.ease.sheet }); });
	}
	function tr(id) { return way.small ? 'translateY(' + W.pos[id] + 'px)' : 'translateX(' + W.pos[id] + 'px)'; }
	function lay(move) {
		var small = rec.clientWidth < 700, full = W.hand.clientWidth, e = small ? 46 : 62, cap = small ? 4 : 9, was = W.pos, list = W.list.map(function (t) { return t.id; }), show = list.slice(0, cap); if (show.indexOf(sel) < 0) show[cap - 1] = sel; if (list.length === cap + 1) show = list; W.show = show; way.small = small;
		var rest = list.length - show.length, th = 0, wide = small ? full : full - (show.length - 1 + (rest ? 1 : 0)) * e; W.hand.classList.toggle('up', small);
		list.forEach(function (id) { var n = W.nodes[id]; n.hidden = show.indexOf(id) < 0; n.style.width = (small ? full : wide) + 'px'; n.style.height = 'auto'; });
		(small ? [sel] : show).forEach(function (id) { var n = W.nodes[id], f = K.$$('.tkt-face', n); f.forEach(function (x) { var hid = x.hidden; x.hidden = false; th = Math.max(th, x.offsetHeight); x.hidden = hid; }); }); th = Math.max(th + (small ? 46 : 0), small ? 300 : 250);
		var pos = {}, acc = 0; show.forEach(function (id, i) { var n = W.nodes[id]; n.style.height = (small && id !== sel ? e + (i === show.length - 1 ? 0 : 14) : th) + 'px'; n.style.zIndex = i + 1; pos[id] = acc; acc += id === sel ? (small ? th - (i === show.length - 1 && !rest ? 0 : 6) : wide) : e; n.tk.open(id === sel); }); W.pos = pos;
		W.more.hidden = !rest; K.$('span', W.more).textContent = small ? rest + ' more tickets' : '+' + rest; W.more.setAttribute('aria-label', 'All ' + list.length + ' tickets'); W.more.style.transform = small ? 'translateY(' + (acc + 4) + 'px)' : 'translateX(' + acc + 'px)'; if (rest && small) acc += 50;
		W.hand.style.height = (small ? acc : th) + 'px';
		show.forEach(function (id) { var n = W.nodes[id], to = tr(id), from = was[id]; n.style.transform = to; if (!move) return; var a = small ? 'translateY(' + (from == null ? pos[id] + 60 : from) + 'px)' : 'translateX(' + (from == null ? pos[id] + 80 : from) + 'px)'; if (id === sel) K.play(n, [{ transform: a }, { transform: to + (small ? ' translateY(-8px)' : ' translateY(-12px)'), offset: 0.62 }, { transform: to }], 380, { easing: K.ease.sheet }); else if (from !== pos[id]) K.play(n, [{ transform: a }, { transform: to }], 320, { easing: K.ease.sheet }); });
	}
	function open(id) { if (id === sel) return; sel = id; lay(true); W.nodes[id].tk.draw(); }

	/* ---------- coming up: the stubs torn next, in day order ---------- */
	function coming() {
		var n = TK.empty(host.coming), list = D.coming_up; if (!list.length) { n.hidden = true; return; }
		n.appendChild(h('div', 'tk-hd', [h('h3', 'mp-hl', 'Coming up'), h('span', 'mp-foot mp-ink2', 'payments and check-ins'), list.length > 7 ? h('button', 'cup-all', 'All ' + list.length, { type: 'button', go: function () { TK.sheet('Coming up', 'payments and check-ins', TK.rows(list.map(function (c) { return [c.title, c.note, c.say || 'to come']; }))); } }) : null]));
		var row = h('div', 'cup-row', null, { 'data-scrolls': '', role: 'list' }); n.appendChild(row);
		list.slice(0, 7).forEach(function (c) {
			var t = by[c.id], p = c.title.split(' · '), day = p[0].split(' '), asks = /asks/.test(c.note), top = h('span', 'cs-top', [h('b', '', day[1]), h('span', 'mp-foot', [h('span', '', day[0]), h('span', '', day[2])])]);
			var b = h('button', 'cs tk-k', [top, h('span', 'cs-bd', [h('span', 'mp-foot cs-n', p[1]), h('b', 'mp-sub', c.say || 'to come'), h('span', 'mp-foot', asks ? 'MyPaisa asks' : 'autopay')])], { type: 'button', 'aria-label': TK.plain(c.title + ', ' + (c.say || 'to come')), go: function () {
				K.play(b, [{ transform: 'none' }, { transform: 'translateY(-10px) rotate(-3deg)', offset: 0.5 }, { transform: 'none' }], 340, { fill: 'none' });
				var go = h('button', 'mp-btn mp-btn-tinted', t.k === 'card' ? 'See the card' : 'See its ticket', { type: 'button', go: function () { sh.close(); if (t.k === 'card') host.card.scrollIntoView({ block: 'center' }); else { choose(c.id); host.wallet.scrollIntoView({ block: 'nearest' }); } } }), sh = TK.sheet(p[1], p[0], [h('p', 'mp-num-l', c.say || 'To come'), h('p', 'mp-sub', c.note.charAt(0).toUpperCase() + c.note.slice(1) + '.'), h('p', 'mp-foot mp-ink2', t.name)], go);
			} }); row.appendChild(TK.dress(h('div', 'cs-w', b, { role: 'listitem' }), t)); var g = s('svg', { width: 170, height: 52 }); TK.weave(g, -4, 172, 26, 24, t.seed, 't2', 0.8); top.insertBefore(g, top.firstChild);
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
		var pl = TK.plastic(CARD), rows = c.rows.map(function (r) { return [r.title, r.note, r.say]; }); n.appendChild(h('div', 'crd-b', [h('a', 'crd-a', pl, { href: '#', 'aria-label': 'Open ' + c.title }), h('div', 'crd-r', [h('p', 'mp-sub', [h('b', '', c.lead), ' Nothing owed, no interest.']), TK.rows(rows), h('button', 'mb-all', ['The last statement', TK.icon('chevron-right', 16)], { type: 'button', 'aria-haspopup': 'dialog', go: function () { TK.sheet(c.title, c.aside, [h('p', 'mp-sub', c.lead + ' ' + c.text), TK.rows(rows), h('p', 'mp-foot mp-ink2', c.foot)]); } })])])); pl.draw();
	}

	function all() { way = null; station(); wallet(); coming(); member(); card(); }
	TK.onDraw(all); TK.onWidth(rec, all);
	/* the arrival: the letters turn, and the train comes in to the platform. Every figure stands from the first frame */
	function arrive() {
		if (!LOANS.length) return; at = 0; picked = null; put_(0); light(); LOANS.forEach(function (t, i) { if (board[t.id]) TK.turnOver(board[t.id].flap, null, 60 + i * 55); });
		way.cars.forEach(function (c) { K.play(c.n, [{ translate: '-150px 0' }, { translate: '0 0' }], 900); }); K.play(way.beam, [{ translate: '-150px 0' }, { translate: '0 0' }], 900);
		/* the way home: a light runs from today along the whole line, each flag goes up as it passes, and the house answers */
		K.play(way.run, [{ strokeDashoffset: 1, opacity: 0.95 }, { strokeDashoffset: 0, opacity: 0.95, offset: 0.8 }, { strokeDashoffset: 0, opacity: 0 }], 900, { easing: 'cubic-bezier(0.4,0,0.4,1)', fill: 'none' });
		Object.keys(way.flags).forEach(function (k) { var f = way.flags[k]; K.play(f.n, [{ transform: f.x + ' translateY(14px) scale(0.7)', opacity: 0 }, { transform: f.x, opacity: 1 }], 280, { delay: 120 + 700 * k / N, easing: K.ease.spring }); }); K.play(way.house, [{ transform: 'none' }, { transform: 'translateY(-9px)', offset: 0.45 }, { transform: 'none' }], 260, { delay: 640, fill: 'none' });
		if (!TK.hidden) K.roll(K.$('.bd-big', host.station), D.total.n * 0.8, D.total.n, pounds, 750);
		if (W) W.show.forEach(function (id, i) { K.play(W.nodes[id], [{ transform: tr(id) + (way.small ? ' translateY(' + (18 + i * 6) + 'px)' : ' translateX(' + (30 + (W.show.length - i) * 9) + 'px)') }, { transform: tr(id) }], 620, { delay: i * 22 }); });
	}
	K.onPlay(function () { if (who !== 'all') { who = 'all'; } sel = LOANS.length ? LOANS[LOANS.length - 1].id : null; wallet(); arrive(); }); arrive();
})();
