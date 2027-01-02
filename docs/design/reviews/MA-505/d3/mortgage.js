/* MA-505, option d3: the mortgage. Twenty-five slices, one for each year. The six that are paid lie folded flat; the nineteen to come stand, and the home waits at the foot of the last one.
   The record gives what is left after every payment and the interest paid by then; ahead, the schedule, with its interest counted at the record's own rate, which comes to the record's own "Interest left". */
(function () {
	'use strict';
	var C = Cake, R = C.R, W = R.worked_out_here, el = D.el, sv = D.sv, scene = D.host('scene'), money = C.money, ev = {}, st = {}, c = null;
	R.events.rows.forEach(function (r) { ev[r.id] = r; }); R.stats.rows.forEach(function (r) { st[r.id] = r; });

	/* ---------- every payment: its month, what was paid, how much of it was interest and how much came off the loan ---------- */
	var made = R.balance_as_paid, ahead = R.ahead_from_the_schedule.slice(1), lent = C.num(W.borrowed), RATE = parseFloat(st.rate.say) / 1200, PAY = C.num(st.payment.say), list = [], left = lent, was = { paid: 0, interest: 0 }, sumP = 0, sumI = 0;
	made.forEach(function (p) { var q = { m: D.month(p.month), pay: p.paid - was.paid, int: p.interest - was.interest, left: p.left, done: true }; q.off = left - p.left; left = p.left; was = p; list.push(q); });
	ahead.forEach(function (p) { var i = left * RATE, q = { m: D.month(p.month), int: i, off: left - p.left, left: p.left, done: false }; q.pay = q.int + q.off; left = p.left; list.push(q); });
	var first = list[0].m - 1, last = list[list.length - 1].m, fix = D.month('2028-06'), planEnd = D.month('2046-06'), years = [];
	list.forEach(function (q) { var y = Math.floor(q.m / 12), r = years[years.length - 1]; if (!r || r.y !== y) { r = { y: y, id: 'y' + y, from: q.m - 1, top: r ? r.left : lent, int: 0, off: 0, pay: 0, pays: [], done: q.done }; years.push(r); } r.pays.push(q); r.int += q.int; r.off += q.off; r.pay += q.pay; r.left = q.left; r.to = q.m; sumP += q.pay; sumI += q.int; r.paidBy = sumP; r.intBy = sumI; });
	/* the years the record adds up itself are said as it says them */
	W.by_year.forEach(function (w) { years.forEach(function (r) { if (r.y === w.year) { r.int = w.interest; r.off = w.off_the_loan; r.pay = w.paid; } }); });
	var NOW = years.findIndex(function (r) { return !r.done; }), LAST = years.length - 1, OVER = years.findIndex(function (r) { return r.y === 2024; }), FIX = years.findIndex(function (r) { return r.y === 2028; });

	/* ---------- the slices: as tall as what was owed; hidden amounts make them all alike ---------- */
	function rows() {
		return years.map(function (r, i) {
			var n = years[i + 1], x0 = (r.from - first) / 12, x1 = (r.to - first) / 12, q = { id: r.id, x0: x0, x1: x1, done: r.done, sure: r.to <= fix + 6 };
			if (D.hidden) { q.top = [1, 1]; q.off = [0.13, 0.13]; q.cost = [0.13, 0.13]; } else { q.top = [r.top, r.left]; q.off = [r.off, n ? n.off : 0]; q.cost = [r.int, n ? n.int : 0]; }
			if (r.y === 2028) q.flag = 0.5; if (r.y === 2031) q.pines = [[0.5, -0.4, 0.8]]; if (r.y === 2034) q.pines = [[0.3, 0.1, 0.55], [0.8, -0.5, 0.75]]; if (r.y === 2037) q.pines = [[0.5, -0.3, 0.8]]; if (r.y === 2040) q.pines = [[0.4, 0.2, 0.5], [0.9, -0.6, 0.7]]; if (r.y === 2042) q.pines = [[0.5, -0.5, 0.6]]; return q;
		});
	}
	function plan(m) { var p = R.original_plan.filter(function (q) { return D.month(q.month) === m; })[0]; return p ? p.left : 0; }
	function picture(host, env) {
		var x = (last - first) / 12, w = (planEnd - last) / 12; c = Slices({ host: host, tone: 'c2', night: env.night, calm: env.calm, flat: env.flat, high: 6.3, each: 0.53, plot: 3.35, laid: 0.14, extra: garden, thing: function (end, yaw) { return { type: 'mortgage', facts: { country: 'UK' }, k: 1.52, face: 1, turn: 0.4 - yaw, box: [2.1, 2, 1.5], wide: 2.3, at: [end + 1.8, 0, -0.05] }; }, gone: { x0: x, x1: x + w, top: [plan(last), 0], off: [0, 0] }, corners: [[15.6, 3.3, 0]] }); return c;
	}

	/* ---------- the lens: one slice's payments, large, tied to the band of the slice they come from ---------- */
	var cols = [], lens = null, fan = null, ghost = null, fig = {};
	function makeLens() {
		var i, grid = el('div', 's-cols'); for (i = 0; i < 12; i++) cols.push(grid.appendChild(el('i'))); function row(k, ink, say) { fig[k] = el('b'); return el('div', '', [el('i', '', null, { css: 'background:' + ink }), el('span', '', say), fig[k]]); }
		fig.y = el('b'); fig.n = el('span'); fig.note = el('p', 's-note'); lens = el('div', 's-lens off', [el('div', 'hd', [fig.y, fig.n]), grid, el('div', 's-rows', [row('int', 'var(--int)', 'Interest'), row('off', 'var(--pay)', 'Off the loan'), row('left', 'var(--lo)', 'Still owed')]), fig.note], { 'aria-hidden': 'true' });
		fan = sv('svg', { 'class': 's-fan off', 'aria-hidden': 'true' }, [sv('path', { 'class': 'f' }), sv('path', { 'class': 'l' })]); ghost = sv('svg', { 'class': 's-fan', 'aria-hidden': 'true' }, [sv('path', { 'class': 'g' })]); scene.appendChild(ghost); scene.appendChild(fan); scene.appendChild(lens);
	}
	var at = null; function call(sel, phone) {
		if (!lens) makeLens(); var on = sel >= 0, r = years[sel]; lens.classList.toggle('off', !on); fan.classList.toggle('off', !on); if (on) {
			D.put(fig.y, String(r.y)); D.put(fig.n, r.pays.length === 12 ? phone ? '12 payments' : '12 payments of ' + st.payment.say : r.pays.length + ' payments'); D.put(fig.int, money(r.int)); D.put(fig.off, money(r.off)); D.put(fig.left, money(r.left)); var by = {}; r.pays.forEach(function (q) { by[q.m % 12] = q; });
			cols.forEach(function (n, i) { var q = by[i]; n.className = !q ? 'no' : D.hidden ? 'like' : q.off > PAY * 1.5 ? 'more' : ''; if (!q) return; var reg = Math.min(q.pay, PAY); n.style.setProperty('--p', D.hidden ? '50%' : (100 * q.int / reg).toFixed(1) + '%'); n.style.transform = D.hidden || reg > PAY * 0.97 ? '' : 'scaleY(' + Math.max(0.06, reg / PAY).toFixed(3) + ')'; });
			D.put(fig.note, r.y === 2024 ? 'March has the ' + ev.overpaid.say + ' overpaid as well.' : !r.done && r.to > fix + 6 && !D.hidden ? 'Interest is counted at ' + st.rate.say + ' here.' : ''); fig.note.hidden = !fig.note.firstChild;
		}
		var p = C.pad(), w = scene.clientWidth, x = w - p.edge - lens.offsetWidth; at = { x: x, y: phone ? 10 : 20, h: lens.offsetHeight }; lens.style.transform = 'translate3d(' + at.x + 'px,' + at.y + 'px,0)'; moved();
	}
	/* on every frame: the two lines from the slice to the lens, and where the mountain stood before what is paid was paid */
	function moved() {
		if (!fan || !c) return; var s = C.sel(), W0 = scene.clientWidth, H0 = scene.clientHeight; [fan, ghost].forEach(function (n) { n.setAttribute('width', W0); n.setAttribute('height', H0); });
		if (s >= 0 && at) { var q = c.at(s).right, a = q.all, b = q.body, x = at.x + 1, y0 = at.y + 14, y1 = at.y + at.h - 14, low = at.y + at.h - 1;
			/* a slice that stands under the lens is tied to its lower edge */
			if (a.x > at.x - 30 && a.y > low + 6) { var wide = lens.offsetWidth, mid = Math.max(at.x + 74, Math.min(at.x + wide - 74, a.x)), xl = mid - 58, xr = mid + 58, by = Math.max(b.y, a.y + 2); fan.firstChild.setAttribute('d', 'M' + xl + ' ' + low + ' L' + a.x + ' ' + a.y + ' V' + by + ' L' + xr + ' ' + low + ' Z'); fan.lastChild.setAttribute('d', 'M' + xl + ' ' + low + ' L' + a.x + ' ' + a.y + ' V' + by + ' L' + xr + ' ' + low); } else { fan.firstChild.setAttribute('d', 'M' + a.x + ' ' + a.y + ' L' + x + ' ' + y0 + ' V' + y1 + ' L' + b.x + ' ' + Math.max(b.y, a.y + 2) + ' Z'); fan.lastChild.setAttribute('d', 'M' + x + ' ' + y0 + ' L' + a.x + ' ' + a.y + ' V' + Math.max(b.y, a.y + 2) + ' L' + x + ' ' + y1); } }
		var d = '', i; if (!D.hidden && !C.arriving()) for (i = 0; i <= NOW; i++) { var r = years[i], g = c.spot((r.from - first) / 12, r.top); d += (i ? ' L' : 'M') + g.x.toFixed(1) + ' ' + g.y.toFixed(1); } ghost.firstChild.setAttribute('d', d || 'M0 0');
	}

	/* ---------- the plates on the picture ---------- */
	/* a bush by the gate */
	function garden(q) { var S = q.S, p = q.s.add(Paper.Part('garden', { order: 130, sort: true })); p.ball(q.end + 3.3, 0.14, 0.78, 0.23, S.c('leaf'), S.c('leaf', 'lit'), 2); }
	function tags(sel, phone) {
		var w = C.arriving(), a = [], q, r; if (sel >= 0) { q = c.at(sel); return [{ id: 'yr', nm: String(years[sel].y), sub: years[sel].done ? 'paid' : 'to come', x: q.foot.x, y: q.foot.y, side: 'down', gap: phone ? 9 : 12, paint: 'var(--c)', due: true, tie: false }]; }
		q = c.at(NOW); a.push({ id: 'left', nm: 'Left to pay', vl: R.value.say, x: q.left.foot.x, y: phone ? q.left.top.y : (q.left.foot.y + q.left.top.y) / 2, br: [q.left.top.y, q.left.foot.y], side: phone ? 'up' : 'left', gap: phone ? 16 : 20, dx: -34, paint: 'var(--c)', wait: w, go: function () { C.go(NOW); }, label: 'Left to pay, ' + R.value.say + '. Open ' + years[NOW].y });
		r = c.spot((fix - first) / 12, years[FIX].top - years[FIX].off / 2, 0.94); r = D.hidden ? c.spot((fix - first) / 12, 1.1, 0.94) : r; a.push({ id: 'fix', nm: 'Fixed rate ends', sub: 'Jun 2028', x: r.x + (phone ? 6 : 20), y: r.y - (phone ? 24 : 42), side: 'right', gap: phone ? 10 : 20, paint: 'var(--c)', due: true, wait: w, go: function () { C.go(FIX); }, label: 'Fixed rate ends, Jun 2028. Open 2028' });
		q = c.place(c.end() + 1.75, 3.0, 0); a.push({ id: 'home', nm: phone ? 'Yours' : 'Home, Northgate', sub: phone ? st.ends.say : 'yours in ' + st.ends.say, x: q.x, y: q.y, side: 'up', gap: phone ? 8 : 12, paint: 'var(--c)', wait: w, go: function () { C.go(LAST); }, label: 'Home, Northgate, yours in ' + st.ends.say + '. Open the last year' });
		q = c.spot(2.6, 0, 1.9); a.push({ id: 'paid', nm: phone ? '66 paid' : '66 payments made', sub: 'folded flat', x: q.x, y: q.y + (phone ? 2 : 4), side: 'down', gap: phone ? 18 : 26, paint: 'var(--c)', wait: w, go: function () { C.go(NOW - 1); }, label: '66 payments made, folded flat. Open 2026' });
		q = c.goneAt(); a.push({ id: 'gone', nm: phone ? '8 months' : '8 months fell away', sub: phone ? 'fell away' : ev.overpaid.say + ' overpaid, Mar 2024', x: q.x, y: q.y, side: 'left', gap: phone ? 12 : 26, dy: phone ? -30 : 0, paint: 'var(--c)', due: true, wait: w, go: function () { C.go(OVER); }, label: '8 months fell away: the first plan said ' + D.sayMonth(planEnd) + '. Open the year of the overpayment' });
		return a;
	}

	/* ---------- the words ---------- */
	function pence(r) { return Math.round(100 * r.int / r.pay) + 'p'; }
	function line(r) {
		if (r.y === 2021) return 'Payments began on ' + ev.first.title.split(' \u00b7 ')[1] + ': ' + ev.first.say + ', ' + ev.first.note + '.'; if (r.y === 2024) return ev.overpaid.say + ' overpaid in March took 8 months off the end, and ' + ev.overpaid.note.split('; ')[1] + '.';
		if (r.y === 2027) return ev.next.title + ', ' + ev.next.say + ' by autopay.'; if (r.y === 2028) return ev.fixed.title.split(' \u00b7 ').join(' on ') + '. The rate after it is not known yet, so the years beyond are counted at ' + st.rate.say + '.'; if (r.y === Math.floor(last / 12)) return 'The last payment is in ' + st.ends.say + ', and Home, Northgate is all yours.';
		return r.done ? 'Paid, and folded flat.' : r.to > fix ? 'Counted at ' + st.rate.say + ': the lender\u2019s variable rate is not known yet.' : 'Still to come.';
	}
	function card(sel) {
		if (sel < 0) return { title: 'Every year of it', line: W.of_it_interest + ' of the ' + W.paid_in_all + ' paid so far was interest.', pairs: [['Off the loan', W.repaid_so_far], ['Interest paid', W.of_it_interest], ['Left to pay', R.value.say], ['Interest to come', st.interest.say]] };
		var r = years[sel]; return { title: String(r.y), big: D.hidden ? null : [pence(r), 'of every \u00a31 ' + (r.done ? 'paid was' : 'you pay is') + ' interest'], raw: true, line: line(r), pairs: [['Paid by then', money(r.paidBy)], ['Interest by then', money(r.intBy)]] };
	}
	function say(sel) { if (sel < 0) return 'All of it put back. ' + R.value.say + ' ' + R.valueNote + '.'; var r = years[sel]; return r.y + '. ' + money(r.pay) + ' ' + (r.done ? 'paid' : 'to pay') + ': ' + money(r.int) + ' interest, ' + money(r.off) + ' off the loan. ' + money(r.left) + ' left after it. ' + line(r); }
	function payments(e) {
		var by = {}, jump, out = [], pop; years.forEach(function (r) { by[r.y] = r; }); jump = el('div', 's-jump', R.payments.years.map(function (y) { return el('button', '', String(y.year), { type: 'button', 'aria-label': 'Go to ' + y.year, go: function () { var b = pop.body, n = K.$('[data-year="' + y.year + '"]', b); if (pop.to) pop.to(1); b.scrollTo({ top: b.scrollTop + n.getBoundingClientRect().top - b.getBoundingClientRect().top, behavior: K.reduced() ? 'auto' : 'smooth' }); } }); })); out.push(jump);
		R.payments.years.forEach(function (y) {
			var r = by[y.year], pays = r.pays.slice().reverse(), k = 0; out.push(el('section', '', [el('h3', 'yr', [el('b', '', String(y.year)), el('span', 'p-lab', y.said), el('span', 'p-lab', money(r.int) + ' interest, ' + money(r.off) + ' off the loan')])].concat(y.rows.map(function (q) {
				var p = q.what === 'Payment' ? pays[k++] : null, i = p && Math.round(p.int), o = p && (p.off > PAY * 1.5 ? PAY - i : Math.round(p.off)); return el('div', 'p', [el('span', '', q.what === 'Payment' ? q.on : q.what + ' \u00b7 ' + q.on), el('b', '', q.say), p ? el('span', 'w', money(i) + ' interest, ' + money(o) + ' off the loan') : el('span', 'w', 'all of it off the loan'), D.hidden ? null : el('i', 'bar', null, { css: '--p:' + (p ? 100 * i / (i + o) : 0).toFixed(1) + '%', 'aria-hidden': 'true' })]);
			})), { 'data-year': y.year }));
		}); pop = D.pop(R.payments.said, 'Worked from ' + R.payments.worked_from, el('div', 's-pays', out, { css: '--hc:var(--mp-chart-line);--lc:var(--mp-chart-2)' }), e.currentTarget, 'c2');
	}

	C.page({
		tone: 'c2', railName: 'Go through the years', key: 'Height: what was owed. Coral: the interest', keyHidden: 'Drawn alike while amounts are hidden',
		sun: function (d) { return d ? { x: 690, y: 190, clouds: [[700, 250, 0.7], [520, 130, 0.6]] } : { x: 612, y: 236, clouds: [[630, 312, 1], [330, 176, 0.8]] }; },
		pad: function (phone, w, h) { return phone && h > 420 ? { bottom: 78 } : {}; },
		scene: picture, items: function () { return years; }, first: function () { return NOW; }, tags: tags, call: call, moved: moved, card: card, say: say,
		face: function (sel) { var r = years[sel]; return r ? { nm: String(r.y), fg: money(r.int), nt: 'interest', sb: 'of ' + money(r.pay) + (r.done ? ' paid' : ' to pay') } : { nm: 'Mortgage', fg: R.value.say, nt: R.valueNote, sb: R.chips[0].text }; },
		rail: function () { return years.map(function (r) { return { w: 1, low: r.done ? 'color-mix(in oklab, var(--c) 42%, var(--mp-surface))' : 'var(--c)', top: r.done ? 'color-mix(in oklab, var(--mp-chart-line) 62%, var(--mp-surface))' : 'var(--mp-chart-line)', cut: D.hidden ? 0.5 : r.int / (r.int + r.off), done: r.done }; }); },
		light: function (sel) { var y = sel < 0 ? 0 : years[sel].y; return { 2021: 'first', 2024: 'overpaid below', 2026: 'last', 2027: 'next payment', 2028: 'fixed rate then', 2045: 'ends' }[y] || ''; },
		press: function (k) { if (k === 'gone') C.go(OVER); else if (k === 'thing') C.go(LAST); }, events: function () { D.events(R, 3, { text: R.payments.open, go: payments }); },
		draw: function (phone) { c.angle(phone ? -0.8 : -0.42, phone ? 0.42 : 0.33); c.lost(D.hidden ? { top: [0.05, 0.05] } : { top: [plan(last), 0] }); c.show(rows(), D.hidden ? 1.9 : lent + 11382, [C.pad(), 5.4, phone ? 11 : 7.4]); },
		arrive: function (ms, fig) { c.set('fold', 0); c.set('fall', 0); if (!D.hidden) K.roll(fig, lent, R.value.n, money, ms * 0.8); return Promise.all([c.move('part', 0, 1, ms * 0.4, Paper.out), c.move('fold', 0, 1, ms * 0.72, Paper.plain, ms * 0.12), c.move('fall', 0, 1, ms * 0.55, Paper.plain, ms * 0.45)]); },
		leave: function (ms) { c.move('part', 1, 0, ms, Paper.soft); c.move('fold', 1, 0, ms, Paper.plain); c.move('fall', 1, 0, ms, Paper.out); }
	});
})();
