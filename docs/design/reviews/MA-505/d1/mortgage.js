/* MA-505, option d1: the mortgage. Its ridge from the first payment to Oct 2045, a step for every one of the 66 made, the overpayment's cable car, the gate where the fixed rate ends, and the home it bought,
   which hangs as high as what is left and comes down to the shore on the last day. */
(function () {
	'use strict';
	var K = window.K, D = window.D, el = D.el, R = K.data, W = R.worked_out_here, ev = {}, st = {};
	R.events.rows.forEach(function (r) { ev[r.id] = r; }); R.stats.rows.forEach(function (r) { st[r.id] = r; });
	function num(s) { return +String(s).replace(/[^\d.]/g, ''); } function low1(t) { return t.charAt(0).toLowerCase() + t.slice(1); }

	/* ---------- the figures of every month: t the months, v what is left, P all that was paid by then, I the interest of it. As paid: the record's own. Ahead: its schedule, and its interest at the record's own rate ---------- */
	var made = R.balance_as_paid, ahead = R.ahead_from_the_schedule.slice(1), borrowed = num(W.borrowed), N = made.length, RATE = parseFloat(st.rate.say) / 1200, plan = {};
	var t = [D.month(made[0].month) - 1].concat(made.concat(ahead).map(function (p) { return D.month(p.month); })), v = [borrowed].concat(made.concat(ahead).map(function (p) { return p.left; })), P = [0], I = [0]; R.original_plan.forEach(function (p) { plan[D.month(p.month)] = p.left; });
	t.forEach(function (m, i) { if (!i) return; if (i <= N) { P[i] = made[i - 1].paid; I[i] = made[i - 1].interest; } else { I[i] = I[i - 1] + v[i - 1] * RATE; P[i] = I[i] + borrowed - v[i]; } });
	var first = t[0], now = t[N], last = t[t.length - 1], over = D.readMonth(ev.overpaid.title), fix = D.readMonth(ev.fixed.title), planEnd = D.readMonth(st.ends.note), ON = R.sub.split(' · ')[0].replace('On ', ''), STOPS = [first, over, now, fix, last], sooner = R.chips[0].text.replace(' ahead of plan', '');
	function i(m) { return Math.max(0, Math.min(t.length - 1, Math.round(m) - first)); } function paid(m) { var k = i(m); return k ? P[k] - P[k - 1] : 0; } function cost(m) { var k = i(m); return k ? I[k] - I[k - 1] : 0; }
	var open = false, page = null, map = null, look = Debt.inside(function () { inside(!open); });

	function name(m) { return m === now ? 'Today' : m === first ? 'The start' : D.sayMonth(m); }
	function line(m) {
		if (open) return m === first ? 'No payment yet: the first was ' + low1(ev.first.title.replace('First payment · ', 'on ')) + '.' : m > now ? (m > fix ? 'At ' + st.rate.say + ' throughout, since the rate after ' + D.sayMonth(fix) + ' is not known yet.' : 'Less of each payment goes on interest as the loan comes down.') : m === over ? 'The payment of the 1st, and the ' + ev.overpaid.say + ' overpaid, which all came off the loan.' : 'Less of each payment goes on interest as the loan comes down.';
		if (m === first) return K.pounds(borrowed) + ' borrowed, ' + ev.first.note + '. First payment ' + ev.first.title.split(' · ')[1] + '.'; if (m === over) return ev.overpaid.say + ' overpaid on ' + ev.overpaid.title.split(' · ')[1] + ': it ' + ev.overpaid.note + '.';
		if (m === now) return ev.next.title + ', ' + ev.next.say + ' by autopay. ' + N + ' payments made.'; if (m === fix) return ev.fixed.title.replace(' · ', ' on ') + '. The rate after it is not known yet, so the way on is worked at ' + st.rate.say + '.';
		if (m === last) return 'Debt-free, ' + sooner + ' sooner than the first plan, which said ' + D.sayMonth(planEnd) + '.'; var g = (plan[m] || 0) - v[i(m)]; return (m < now ? 'Payment ' + i(m) + ' of ' + N + '.' : 'Still to come: payment ' + i(m) + '.') + (g > 1 ? ' ' + K.pounds(g) + ' below the first plan.' : '');
	}
	function at(m) {
		var k = i(m), q = { name: name(m), day: m === now ? D.sayMonth(now) : m === last ? 'the last payment' : m === over ? ev.overpaid.say + ' overpaid' : m === fix ? 'the fixed rate ends' : '', fig: K.pounds(v[k]), note: m === now ? R.valueNote : m === first ? 'borrowed' : m === last ? 'left to pay' : 'left in ' + D.sayMonth(m), line: line(m), keys: m === first ? 'first' : m === over ? 'overpaid below' : m === fix ? 'fixed rate then' : m === last ? 'ends' : '', yours: m === last };
		q.sub = m === now ? 'Ends ' + st.ends.say + ' · ' + sooner + ' ahead' : K.pounds(P[k]) + ' paid'; if (m === last) q.sub = ON + ' is yours';
		if (open && k) { q.bar = [['a', paid(m) - cost(m)], ['b', cost(m)]]; q.pairs = [['Off the loan', K.pounds(paid(m) - cost(m)), 'a'], ['Interest', K.pounds(cost(m)), 'b'], [m === now ? 'This month’s payment' : m > now ? 'That month’s payment' : 'Paid that month', K.pounds(paid(m)), 't']]; }
		else if (k) { q.bar = [['a', borrowed - v[k]], ['b', I[k]], ['c', P[P.length - 1] - P[k]]]; q.pairs = [['Off the loan', K.pounds(borrowed - v[k]), 'a'], ['Interest', K.pounds(I[k]), 'b'], [m === now ? 'Paid so far' : m < now ? 'Paid by then' : 'Paid by then, on this plan', K.pounds(P[k]), 't']]; } return q;
	}
	function inside(on) { open = on; look.setAttribute('aria-expanded', on); D.put(K.$('span', look), on ? 'Close it up' : 'Look inside'); if (page) { page.sheet('low'); page.land.inside(on); if (map) D.put(K.$('.d-key', map), key()); page.tell(page.here, true); if (on) D.say('The land is cut open. Each payment stands side by side: the warm part is interest.'); } }
	function key() { return D.hidden ? 'Heights are not drawn to the figures' : open ? 'Full height: each month’s payment. Warm: interest' : 'Height: what is left to pay, from £0'; }

	/* every payment, by year, with a way to jump to one */
	function payments(e) {
		var by = {}, nn = D.hidden ? 1 : W.repaid_n, ii = D.hidden ? 1 : W.interest_n, out = [el('div', 'd-bar', [el('i', 'a', null, { css: 'flex:' + nn + ' 1 0' }), el('i', 'b', null, { css: 'flex:' + ii + ' 1 0' })], { 'aria-hidden': 'true' }), pr('Off the loan, ' + W.repaid_share, W.repaid_so_far, 'a'), pr('Interest', W.of_it_interest, 'b')]; W.by_year.forEach(function (y) { by[y.year] = y; }); function pr(a, b, c) { return el('div', 'd-pr ' + c, [el('i'), el('span', '', a), el('b', '', b)]); }
		out.push(el('div', 'd-jump', R.payments.years.map(function (y) { return el('button', '', y.year, { type: 'button', 'aria-label': 'Go to ' + y.year, go: function () { var b = pop.body, n = K.$('[data-year="' + y.year + '"]', b); if (pop.to) pop.to(1); b.scrollTo({ top: b.scrollTop + n.getBoundingClientRect().top - b.getBoundingClientRect().top, behavior: K.reduced() ? 'auto' : 'smooth' }); } }); })));
		R.payments.years.forEach(function (y) { var s = by[y.year]; out.push(el('section', 'd-year', [el('h3', 'p-gh', [el('span', '', y.year), el('span', 'p-lab', y.said)]), s ? el('p', 'p-lab', K.pounds(s.off_the_loan) + ' off the loan, ' + K.pounds(s.interest) + ' interest') : null].concat(y.rows.map(function (r) { return el('div', 'd-pay' + (r.what === 'Payment' ? '' : ' hot'), [el('span', '', r.on), r.what === 'Payment' ? null : el('span', 'p-lab', r.what), el('b', '', r.say)]); })), { 'data-year': y.year })); });
		out.push(el('h3', 'p-gh', 'Events')); out.push(el('ul', '', R.events.rows.map(function (r) { return D.event(r, D.EVIC[r.id]); }))); var pop = D.pop(R.payments.said, 'Worked from ' + R.payments.worked_from, el('div', 'd-pays', out), e.currentTarget, 'c2');
	}

	page = Debt({
		tone: 'c2', first: now, thing: 'the home', rows: R.stats.rows, acts: [look, Debt.update()], at: at, reads: 'The month the walker is in',
		words: 'The picture: a mountain as high as what is left to pay. It comes down from ' + K.pounds(borrowed) + ' to ' + R.value.say + ' today, and to nothing in ' + st.ends.say + ', where the home hangs over the sea until it is yours.',
		next: function (m, by) { return by > 0 ? STOPS.filter(function (s) { return s > m; })[0] : STOPS.filter(function (s) { return s < m; }).pop(); }, go: function (land, m) { land.go(m).then(function () { if (m === over) land.ride(); }); },
		scene: function (host, q) {
			var land = window.Way({
				host: host, tone: 'c2', css: q.css, seed: 'mortgage', hidden: D.hidden, t: t, v: v, now: now, rest: now, plan: plan, gap: over, fog: [fix + 3, fix + 90], stops: STOPS, band: { all: paid, part: cost }, marks: [{ kind: 'flag', m: first }, { kind: 'car', m: over, n: parseInt(sooner, 10) }, { kind: 'gate', m: fix }],
				isle: { flat: 'house', angle: -0.5, door: [0.545, 0.53], make: function (G) { return Models.debt(G, { what: 'house', tone: 'c2' }); } },
				fit: function (Wd, Ht, big) { var U = q.use(); if (big) return { use: U, ground: 132, tall: Math.min(190, (Ht - 132) * 0.424), left: 60, u: 5.5, a0: 130, ar: Math.round(U * 0.31), a1: Math.round(U * 0.38), px: Math.round(Math.min(276, (Ht - 132) * 0.616)), restx: Math.round(U * 0.735), far: 0.92, ashore: 0.44, sunx: Math.round(U * 0.9), sun: 52, noon: 1.7, walker: 0.92, clouds: [[0.05, 0.3, 120], [0.25, 0.14, 92], [0.47, 0.42, 70]], gull: 0.24, hills: [{ f: 0.08, high: 250, wide: 92, cls: 'a', end: U * 0.66 }, { f: 0.2, high: 176, wide: 66, cls: 'b', end: U * 0.56 }], pines: [-250, 560, 1500] };
					var g = Ht < 350 ? 122 : 136; return { use: Wd, ground: g, tall: Math.round(P_(Ht - g, 0.37, 62, 158)), left: 40, u: 4.6, a0: 84, ar: Math.round(Wd * 0.31), a1: Math.round(Wd * 0.3), px: Math.round(P_(Ht - g, 0.56, 92, 226)), restx: Math.round(Wd * 0.72), far: 0.9, ashore: 0.44, sunx: Math.round(Wd * 0.86), sun: 30, noon: 1.7, walker: 0.74, clouds: [[0.1, 0.34, 110], [0.3, 0.2, 70]], gull: 0, hills: [{ f: 0.08, high: 170, wide: 64, cls: 'a', end: Wd * 0.7 }, { f: 0.2, high: 120, wide: 46, cls: 'b', end: Wd * 0.56 }], pines: [-190, 420, 1000] }; }
			}); if (open) land.inside(true); return land;
		},
		foot: function (host, land, phone) {
			if (map) map.remove(); map = WayMap({ t: t, v: v, now: now, hidden: D.hidden, key: key(), label: 'The whole way, month by month', say: function (m) { return name(m) + ', ' + K.pounds(v[i(m)]) + ' left'; }, seen: function (m) { var b = land.cam || 0, w = page ? page.use() : 400; return [(b - land.X(first)) / (land.X(first + 1) - land.X(first)) + first, (b + w - land.X(first)) / (land.X(first + 1) - land.X(first)) + first]; }, on: function (m) { land.set(m); }, let: function (m, drawn) { land.go(m, drawn ? 200 : null); } });
			host.appendChild(map); map.style.width = ((page ? page.use() : host.clientWidth - (phone ? 0 : 360)) - (phone ? 24 : 32)) + 'px'; map.draw(); map.set(land.pos == null ? now : land.pos);
		},
		wire: function (land) { land.on('frame', function () { if (map && land.pos != null) map.set(land.pos); }); },
		plates: function (land, m, phone) {
			var a = [], I = land.isle, M = land.man, S = phone ? 0.74 : 0.92; if (!I) return a;
			if (land.close) { a.push({ id: 'n1', text: 'Owed on it', sub: R.value.say, x: I.x - I.r * 0.5, y: I.y + I.r * 0.34, r: 2, side: phone ? 'down' : 'left' }, { id: 'n2', text: ON, sub: 'yours in ' + st.ends.say, x: I.x + I.r * 0.1, y: I.y - I.r * 0.84, r: 2, side: 'up' }); return a; }
			if (open) { var b = land.band(); if (b && !D.hidden) { a.push({ id: 'b1', text: 'Interest', sub: K.pounds(b.part), x: b.x, y: Math.min(b.mid - 8, (b.top + b.mid) / 2), r: 6, side: 'right', only: true }, { id: 'b2', text: 'Off the loan', sub: K.pounds(b.all - b.part), x: b.x, y: Math.max(b.mid + 8, (b.mid + b.foot) / 2), r: 6, side: 'left', only: true }); if (phone) a[1].side = 'right', a[1].y = a[1].y + 12, a[0].y -= 12; } }
			if (m !== last) a.push({ id: 'at', text: name(m) + (m === first ? '' : ', left'), sub: K.pounds(v[i(m)]), x: M.x, y: M.y - 58 * S, r: 2, side: 'up' });
			a.push({ id: 'house', text: m === last ? 'The home is yours' : 'Yours in', sub: m === last ? st.ends.say : st.ends.say, x: m === last || phone ? I.x + I.r * 0.06 : I.x - I.r * 0.8, y: m === last || phone ? I.y - I.r * 0.89 : I.y - I.r * 0.5, r: 2, side: m === last || phone ? 'up' : 'left', go: function () { page.land.go(m === last ? now : last); }, label: ON + ', yours in ' + st.ends.say + '. ' + (m === last ? 'Back to today' : 'Walk there') });
			if (open || m === last) return a; var x = land.sx(over), U = page ? page.use() : 400; if (m !== over && x > 20 && x < U - 30) a.push({ id: 'over', text: 'Overpaid', sub: ev.overpaid.say, x: x + 14, y: land.top(over) + 6, r: 4, side: 'down', go: function () { page.land.go(over); page.land.ride(); }, label: ev.overpaid.say + ' overpaid, ' + D.sayMonth(over) + '. Walk there' });
			x = land.sx(fix); if (m !== fix && x > 20 && x < U - 30) a.push({ id: 'fix', text: 'Fixed rate ends', sub: D.sayMonth(fix), x: x, y: land.top(fix) + 6, r: 4, side: 'down', go: function () { page.land.go(fix); }, label: 'Fixed rate ends, ' + D.sayMonth(fix) + '. Walk there' }); return a;
		},
		cols: function () { return [[Debt.events(4, { text: R.payments.open, go: payments })], [Debt.details()]]; }
	});
	function P_(room, share, lo, hi) { return Math.max(lo, Math.min(hi, room * share)); }
})();
