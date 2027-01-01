/* The mortgage: the home on its rock. 292 payments, 66 made; each turns its own share of the lender's stone into green ground, and at the last one the chain lets go.
   Look inside: gone nearer, the post of a month is its payment, green for what came off the loan and gold for what was interest. */
Held(function (P) {
	'use strict';
	var R = K.data, W = R.worked_out_here, el = D.el, ev = {}, st = {}; R.events.rows.forEach(function (r) { ev[r.id] = r; }); R.stats.rows.forEach(function (r) { st[r.id] = r; });
	function num(s) { return +String(s).replace(/[^\d.]/g, ''); }
	/* the months: v what is left after the month's payment, I the interest paid by then, A all paid by then. As paid they are the record's own; ahead they are its schedule, with its interest at the record's own rate */
	var made = R.balance_as_paid, ahead = R.ahead_from_the_schedule.slice(1), B = num(W.borrowed), N = made.length, RATE = parseFloat(st.rate.say) / 1200, M0 = D.month(made[0].month) - 1, v = [B], I = [0], A = [0];
	made.concat(ahead).forEach(function (p, i) { v.push(p.left); I.push(i < N ? made[i].interest : I[i] + v[i] * RATE); A.push(i < N ? made[i].paid : I[i + 1] + B - p.left); });
	var LAST = v.length - 1, plan = R.original_plan.map(function (p) { return [D.month(p.month) - M0, p.left / B]; }), OVER = D.readMonth(ev.overpaid.title) - M0, FIX = D.readMonth(ev.fixed.title) - M0, PAY = num(st.payment.say), STEP = 20000, sooner = R.chips[0].text.split(' ahead')[0], SAVED = (ev.overpaid.note.match(/saves (\S+)/) || [])[1];
	function $(n) { return K.pounds(n); } function month(i) { return D.sayMonth(M0 + i); } function left(p) { var i = Math.floor(p), j = Math.min(LAST, i + 1); i = Math.max(0, Math.min(LAST, i)); return v[i] + (v[j] - v[i]) * (p - i); }
	function name(i) { return (i === 0 ? 'Borrowed' : i < N ? 'Left then' : i === N ? 'Left to pay today' : i === LAST ? 'Nothing left' : 'Left by then') + ' \u00b7 ' + month(Math.max(1, i)); }
	function step(i) { return (i === 0 ? 'the day it was borrowed' : i === OVER ? 'the month it was overpaid' : i === N ? 'today' : i === FIX ? 'the end of the fixed rate' : 'the last payment') + ', ' + month(Math.max(1, i)); }
	var HOW = 'Dark stone is what is still owed, green ground what is paid off. One course is ' + $(STEP) + '.';
	function line(i, phone) {
		if (phone) return i === N ? 'Dark stone is still owed, green ground is yours.' : i === 0 ? 'The whole rock was the lender\u2019s that day.' : i === OVER ? ev.overpaid.say + ' paid on top: ' + sooner + ' sooner.' : i === FIX ? 'The fixed rate ends. The next is not known yet.' : i === LAST ? 'The chain lets go, ' + sooner + ' sooner than planned.' : i < N ? 'Payment ' + i + ' of ' + N + ' made so far.' : 'Still to come, on today\u2019s terms.';
		if (i === N) return HOW; if (i === 0) return 'The whole rock is the lender\u2019s: ' + ev.first.note + ', from ' + ev.first.title.split(' \u00b7 ')[1] + '.';
		if (i === OVER) return ev.overpaid.say + ' paid on top, straight off the loan: ' + sooner + ' sooner, and ' + SAVED + ' less interest.';
		if (i === FIX) return 'The fixed rate ends on ' + ev.fixed.title.split(' \u00b7 ')[1] + '. The rate after it is not known yet, so the way on is worked at ' + st.rate.say + '.';
		if (i === LAST) return 'The chain lets go, ' + sooner + ' sooner than the first plan said. The home is all yours.';
		return i < N ? 'Payment ' + i + ' of ' + N + ' made so far.' : 'Still to come, on today\u2019s terms.';
	}
	function pairs(i) { return i === 0 ? [] : [[i <= N ? 'Paid off' : 'Paid off by then', $(B - v[i]), 'own'], [i <= N ? 'Paid in interest' : 'In interest by then', $(I[i]), 'int']]; }
	function two(title, a, b, of) { return el('div', 'h-p', [el('p', '', [title ? el('b', '', title) : null, el('span', '', [P.sw(a[0]), el('b', '', a[1]), a[2]]), el('span', '', [P.sw(b[0]), el('b', '', b[1]), b[2]])]), P.bar([[a[0], a[3]], [b[0], b[3]]], of)]); }
	function so(i) { var j = Math.min(i, N); return two(i >= N ? 'So far, ' + N + ' payments' : 'By then, ' + i + ' payments', ['own', $(B - v[j]), 'off the loan', B - v[j]], ['int', $(I[j]), 'interest', I[j]], A[LAST]); }
	function due() { return two('Still to pay, in all ' + $(A[LAST] - A[N]), ['owed', $(v[N]), 'of the loan', v[N]], ['inx', $(I[LAST] - I[N]), 'interest', I[LAST] - I[N]], A[LAST]); }
	function payments(e) {
		var by = {}; W.by_year.forEach(function (y) { by[y.year] = y; });
		P.years(R.payments.said, 'Worked from ' + R.payments.worked_from, el('div', 'h-sum', [so(N), due()]), R.payments.years.map(function (y) { var s = by[y.year]; return { year: y.year, said: y.said, rows: y.rows, sub: s ? two(null, ['own', $(s.off_the_loan), 'off the loan', s.off_the_loan], ['int', $(s.interest), 'interest', s.interest], 23000) : null }; }), 'c2', e.currentTarget);
	}
	var goto = { next: N + 1, last: N, overpaid: OVER, fixed: FIX, first: 0 };
	return {
		tone: 'c2', longest: $(B), month: function (i) { return M0 + i; }, hour: function (p) { return p <= N ? 0.4 * p / N : 0.4 + 0.6 * (p - N) / (LAST - N); },
		hold: { thing: 'home', last: LAST, now: N, rise: LAST, courses: B / STEP, depth: 2.9, foot: 3.1, top: 4.72, left: function (p) { return left(p) / B; }, age: function (p) { return Math.pow(p / LAST, 0.45); }, hour: function (p) { return p <= N ? -0.2 + 0.32 * p / N : 0.12 + 0.72 * (p - N) / (LAST - N); },
			pays: function (m) { return m < 1 || m > LAST ? null : { off: (v[m - 1] - v[m]) / PAY, int: (I[m] - I[m - 1]) / PAY, ahead: m > N }; }, marks: [{ at: 0, what: 'sign' }, { at: FIX, what: 'flag' }, { at: LAST, what: 'gate' }] },
		range: { from: 0, now: N, to: LAST, left: function (p) { return left(p) / B; }, ghost: [[0, 1]].concat(plan) },
		ruler: { set: { max: LAST, to: plan[plan.length - 1][0], today: N, label: 'Turn to another month', ticks: [{ at: 0, short: 'Jul 2021', sub: 'borrowed', w: 3 }, { at: OVER, short: '', w: 1 }, { at: N, short: '' }, { at: FIX, short: 'Jun 2028', sub: 'fixed rate ends', w: 2 }, { at: 2035 * 12 - M0, short: '2035', w: 1 }, { at: LAST, short: 'Oct 2045', sub: 'yours', w: 3 }] } },
		stops: [0, OVER, N, FIX, LAST].map(function (i) { return { at: i }; }),
		at: function (i, phone) { return { name: name(i), say: $(v[i]), step: step(i), line: line(i, phone), pairs: pairs(i), hid: i === N ? 'Dark stone is still owed, green ground is paid off. With amounts hidden, the line between them is not drawn.' : null }; },
		plates: function (i, phone) {
			if (i === LAST) return [{ part: 'own', text: 'All yours', sub: st.ends.say, side: 'right', dy: 10, go: function () { P.go(N, 800); }, label: 'All yours, ' + st.ends.say + '. Back to today' }];
			return [i ? { part: 'own', text: 'Paid off', sub: $(B - v[i]), side: 'right', dy: phone ? -12 : 0 } : null, { part: 'owed', text: 'Still owed', sub: $(v[i]), side: 'right', dy: phone ? 14 : 0 }, i ? { part: 'ring', text: 'Look inside', sub: 'a payment', side: 'left', short: true, label: 'Look inside the payment of ' + month(i), go: function () { P.near('pay'); } } : null, phone || v[i] / B < 0.62 ? null : { part: 'chain', text: 'Held until ' + st.ends.say, side: 'right', only: true, dy: 20, r: 12, go: function () { P.go(LAST, 880); }, label: 'Held until ' + st.ends.say + '. Turn to the last payment' }];
		},
		near: {
			pay: function (i, phone) {
				if (i < 1) i = 1; var off = v[i - 1] - v[i], int = i > N && i < LAST ? PAY - off : I[i] - I[i - 1], split = phone ? two(null, ['own', $(off), 'off the loan', off], ['int', $(int), 'interest', int]) : null, all = P.button('list', phone ? 'All payments, paid and to come' : R.payments.open, payments, '', { 'aria-haspopup': 'dialog', 'data-all': '1' });
				return { name: (i <= N ? 'Payment ' + i + ' of ' + N : 'Payment ' + i + ', still to come') + ' \u00b7 ' + month(i), say: $(off + int), line: phone && i !== OVER ? '' : i === OVER ? 'The payment, and ' + ev.overpaid.say + ' on top that all came off the loan.' : i > N ? 'The green comes off the loan. The gold is interest.' : 'The green came off the loan. The gold was interest.', pairs: [['Off the loan', $(off), 'own'], ['Interest', $(int), 'int']], extra: phone ? [split, all] : [so(i), i >= N ? due() : null, all] };
			},
			owed: function (i) { return { name: 'Still owed \u00b7 ' + month(i), say: $(v[i]), line: D.hidden ? 'The dark stone is the lender\u2019s.' : 'The dark stone: ' + Math.round(100 * v[i] / B) + '% of the ' + W.borrowed + ' borrowed. One course is ' + $(STEP) + '.', pairs: i === N ? [['Interest still to come', st.interest.say], ['Ends', st.ends.say]] : [['Ends', st.ends.say]] }; },
			own: function (i) { return i ? { name: 'Paid off \u00b7 ' + month(i), say: $(B - v[i]), line: D.hidden ? 'The green ground is yours.' : 'The green ground: ' + Math.round(100 * (B - v[i]) / B) + '% of what was borrowed' + (i >= OVER ? ', ' + ev.overpaid.say + ' of it overpaid in one go.' : '.'), pairs: [['Sooner than the plan', i >= OVER ? sooner : 'on plan']] } : null; },
			thing: function (i) { return { name: 'What it bought', say: 'Home, Northgate', line: i === LAST ? 'Nothing holds it now.' : 'Akash and Mashu, half each. Yours outright in ' + st.ends.say + '.', pairs: [], extra: [P.button('open', 'Open the home', function () { D.say('The home opens'); }, '')] }; }
		},
		press: function (id) { if (id === 'chain' || id === 'key') { P.go(LAST, 880); return true; } },
		ring: function (i, near) { return near === 'pay' ? 'payment' : near === 'owed' ? 'interest' : i === N ? 'last' : i === OVER ? 'overpaid below' : i === FIX ? 'fixed rate then' : i === LAST ? 'ends' : i === 0 ? 'first' : i === N + 1 ? 'next' : ''; },
		acts: function () { return [P.button('layers', 'Look inside', function () { P.near('pay'); }, 'main', { 'data-look': '1', 'aria-label': 'Look inside: what a payment was made of' }), P.update(), P.ask()]; },
		strip: function () { return P.strip('The mortgage\u2019s figures'); },
		cols: function () { var rows = R.events.rows.map(function (r) { return Object.assign({ at: goto[r.id] }, r); }); return [[P.events(rows, function (i) { P.go(i, 760); }, { text: R.payments.open, go: payments })], [P.details(R.stats.note)]]; }
	};
});
