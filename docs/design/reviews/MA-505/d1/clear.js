/* MA-505, option d1: a loan that is paid. The same land, all of it walked: 24 equal stairs of one payment each, seen from the shore at the end of the day, the chain lying on the sand and the car on dry land.
   He can walk back up over it, and the car goes up to its old height as he does: that is how much was owed. */
(function () {
	'use strict';
	var K = window.K, D = window.D, el = D.el, R = K.data, st = {}, ev = {}, t = R.past.map(function (p) { return D.month(p.month); }), v = R.past.map(function (p) { return p.left; }), first = t[0], last = t[t.length - 1], n = t.length - 1, half = first + Math.round(n / 2), page = null, map = null, pay = R.payment.n, all = R.borrowed.n;
	R.stats.rows.forEach(function (r) { st[r.id] = r; }); R.events.rows.forEach(function (r) { ev[r.id] = r; });
	var STOPS = [first, half, last]; function i(m) { return Math.max(0, Math.min(n, Math.round(m) - first)); } function gone(m) { return all - v[i(m)]; }
	function at(m) {
		var k = i(m), q = { name: m === last ? 'Paid off' : m === first ? 'The start' : D.sayMonth(m), day: m === last ? ev.end.title.split(' · ')[1] : m === first ? D.sayMonth(m) : m === half ? 'halfway' : 'payment ' + k + ' of ' + n, fig: K.pounds(v[k]), note: m === last ? R.valueNote : m === first ? 'borrowed' : 'left in ' + D.sayMonth(m), yours: m === last, keys: m === last ? 'ended paid end' : m === first ? 'borrowed start' : '' };
		q.sub = m === last ? 'The car is yours' : K.pounds(gone(m)) + ' paid'; q.bar = [['a', gone(m)], ['c', v[k]]]; q.pairs = [['Paid', K.pounds(gone(m)), 'a'], ['Left', K.pounds(v[k]), 'c']];
		q.line = m === last ? n + ' payments of ' + K.pounds(pay) + ', no interest. ' + K.pounds(pay) + ' a month has been free since then.' : m === first ? K.pounds(all) + ' borrowed on ' + ev.start.title.split(' · ')[1] + ', ' + ev.start.note + '.' : 'Payment ' + k + ' of ' + n + '. Every step is ' + K.pounds(pay) + ', all of it off the loan.'; if (m === last) q.pairs = [['Paid', K.pounds(all), 'a'], ['Interest', K.pounds(0), 'b'], ['Free each month since', K.pounds(pay), 't']]; return q;
	}
	var again = el('button', 'r-btn', [D.icon('today'), el('span', '', 'Walk it again')], { type: 'button', go: function () { var l = page.land; page.sheet('low'); if (K.reduced()) { l.go(l.at === last ? first : last); return; } l.go(first, l.at === first ? 1 : 520).then(function (ok) { if (l.at === first) l.go(last, 900); }); } });
	page = Debt({
		tone: 'c4', first: last, thing: 'the car', rows: R.stats.rows, acts: [again, Debt.update()], at: at, home: 'The shore', homeward: 'Back to the shore', reads: 'The month the walker is in',
		words: R.line + ' The picture: a stair of ' + n + ' equal steps, as high as what was left to pay, coming down to the shore where the car stands.',
		next: function (m, by) { return by > 0 ? STOPS.filter(function (s) { return s > m; })[0] : STOPS.filter(function (s) { return s < m; }).pop(); }, go: function (land, m) { land.go(m); },
		scene: function (host, q) {
			return window.Way({
				host: host, tone: 'c4', css: q.css, seed: 'clear', hidden: D.hidden, stairs: true, t: t, v: v, now: last, rest: last, stops: STOPS, marks: [{ kind: 'flag', m: first }], day: function (m) { return 0.12 + 0.88 * Math.pow((m - first) / n, 1.4); },
				isle: { what: 'car', country: 'UK', angle: -0.5, door: [0.47, 0.5], dry: 0.17 },
				fit: function (Wd, Ht, big) { var U = q.use(); if (big) return { use: U, ground: 132, tall: Math.min(180, (Ht - 132) * 0.4), left: 60, u: Math.round(U * 0.0265 * 10) / 10, a0: U * 0.34, ar: U * 0.56, a1: U * 0.56, px: Math.round(Math.min(250, (Ht - 132) * 0.56)), far: 1, ashore: 0.5, sunx: Math.round(U * 0.92), sun: 50, noon: 1.7, walker: 0.96, clouds: [[0.05, 0.3, 120], [0.34, 0.12, 92], [0.55, 0.36, 70]], gull: 0.22, hills: [{ f: 0.08, high: 230, wide: 92, cls: 'a', end: U * 0.8 }, { f: 0.2, high: 150, wide: 66, cls: 'b', end: U * 0.7 }], pines: [215, 1160] };
					var g = Ht < 350 ? 122 : 136, room = Ht - g; return { use: Wd, ground: g, tall: Math.max(66, Math.min(176, room * 0.43)), left: 40, u: Math.max(9, Math.round(Wd * 0.3) / 10), a0: Wd * 0.3, ar: Wd * 0.4, a1: Wd * 0.4, px: Math.max(92, Math.min(196, room * 0.52)), far: 1, ashore: 0.52, sunx: Math.round(Wd * 0.88), sun: 30, noon: 1.7, walker: 0.78, clouds: [[0.06, 0.34, 110], [0.4, 0.16, 70]], gull: 0, hills: [{ f: 0.08, high: 160, wide: 64, cls: 'a', end: Wd * 0.8 }, { f: 0.2, high: 108, wide: 46, cls: 'b', end: Wd * 0.66 }], pines: [-120, 700] }; }
			});
		},
		foot: function (host, land, phone) {
			if (map) map.remove(); map = WayMap({ t: t, v: v, now: first, hidden: D.hidden, key: D.hidden ? 'Heights are not drawn to the figures' : 'Height: what was left to pay, from £0', label: 'The whole way, month by month', say: function (m) { return D.sayMonth(m) + ', ' + K.pounds(v[i(m)]) + ' left'; }, seen: function (m) { var b = land.cam || 0, u = land.X(first + 1) - land.X(first); return [(b - land.X(first)) / u + first, (b + (page ? page.use() : 400) - land.X(first)) / u + first]; }, on: function (m) { land.set(m); }, let: function (m, drawn) { land.go(m, drawn ? 200 : null); } });
			host.appendChild(map); map.style.width = ((page ? page.use() : host.clientWidth - (phone ? 0 : 360)) - (phone ? 24 : 32)) + 'px'; map.draw(); map.set(land.pos == null ? last : land.pos);
		},
		wire: function (land) { land.on('frame', function () { if (map && land.pos != null) map.set(land.pos); }); },
		plates: function (land, m, phone) {
			var a = [], I = land.isle, M = land.man, S = phone ? 0.78 : 0.96, U = page ? page.use() : 400; if (!I) return a; if (land.close) return [{ id: 'n1', text: 'Nothing owed on it', sub: 'Yours', x: I.x, y: I.y - I.r * 0.6, r: 2, side: 'up' }];
			if (m !== last) a.push({ id: 'at', text: (m === first ? 'Borrowed' : D.sayMonth(m) + ', left'), sub: K.pounds(v[i(m)]), x: phone ? Math.max(52, Math.min(M.x, I.x - I.r * 0.76 - 48)) : M.x, y: M.y - 69 * S, r: 2, side: 'up' });
			a.push({ id: 'car', text: m === last ? 'The car is yours' : 'Yours in', sub: m === last ? 'Since ' + D.sayMonth(last) : D.sayMonth(last), x: m === last || phone ? I.x + I.r * 0.06 : I.x - I.r * 0.8, y: I.y - I.r * (m === last || phone ? 0.89 : 0.5), r: 2, side: m === last || phone ? 'up' : 'left', go: function () { page.land.go(m === last ? half : last); }, label: m === last ? 'The car is yours since ' + D.sayMonth(last) + '. Walk back to halfway' : 'The car, yours in ' + D.sayMonth(last) + '. Walk there' });
			var x = land.sx(half); if (m !== half && x > 50 && x < U - 40) a.push({ id: 'half', text: 'Halfway', sub: K.pounds(v[i(half)]), x: x + 8, y: land.top(half) - 4, r: 4, side: 'up', go: function () { page.land.go(half); }, label: 'Halfway, ' + D.sayMonth(half) + ', ' + K.pounds(v[i(half)]) + ' left. Walk there' });
			return a;
		},
		cols: function () { return [[Debt.events(4, { text: 'Show all ' + R.events.aside, go: every })], [Debt.details()]]; }
	});
	/* every payment, newest first, by year */
	function every(e) {
		var years = {}, out = [el('div', 'd-pr a', [el('i'), el('span', '', 'Paid, all of it off the loan'), el('b', '', K.pounds(all))])]; for (var k = n; k > 0; k--) { var m = D.sayMonth(t[k]), y = m.split(' ')[1]; (years[y] = years[y] || []).push(el('div', 'd-pay', [el('span', '', m), el('span', 'p-lab', K.pounds(v[k]) + ' left'), el('b', '', K.pounds(v[k - 1] - v[k]))])); }
		Object.keys(years).sort().reverse().forEach(function (y) { out.push(el('section', 'd-year', [el('h3', 'p-gh', y)].concat(years[y]))); }); out.push(el('div', 'd-pay hot', [el('span', '', ev.start.title), el('span', 'p-lab', ev.start.note), el('b', '', ev.start.say)])); D.pop(n + ' payments of ' + K.pounds(pay), 'Jun 2024 to Jun 2026', el('div', 'd-pays', out), e.currentTarget, 'c4');
	}
})();
