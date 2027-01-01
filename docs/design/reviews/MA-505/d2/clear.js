/* The car loan, paid off six months ago: the car on an island that is free. All of its rock is green ground, its chain lies on the grass. Turned back, the chain is fastened again and the courses go dark,
   one for each payment of the two years. */
Held(function (P) {
	'use strict';
	var R = K.data, el = D.el, st = {}, ev = {}, v = R.past.map(function (p) { return p.left; }), B = v[0], END = v.length - 1, M0 = D.month(R.past[0].month), LAST = D.readMonth(K.all.debts.today) - M0, PAY = v[0] - v[1]; R.stats.rows.forEach(function (r) { st[r.id] = r; }); R.events.rows.forEach(function (r) { ev[r.id] = r; });
	if (!(LAST > END)) LAST = END + 6;
	function $(n) { return K.pounds(n); } function month(i) { return D.sayMonth(M0 + i); } function val(i) { return v[Math.min(END, Math.max(0, i))]; } function left(p) { var i = Math.floor(p), f = p - i; return (val(i) + (val(i + 1) - val(i)) * f) / B; }
	var over = R.events.rows.filter(function (r) { return /paid off|last/i.test(r.title); })[0] || R.events.rows[0], day = (over.title.split(' \u00b7 ')[1] || R.sub.replace(/^Paid off on /, ''));
	function name(i) { return i === LAST ? 'Today \u00b7 ' + month(i) : i === 0 ? 'Borrowed \u00b7 ' + month(0) : i === END ? 'The last payment \u00b7 ' + month(i) : month(i); }
	function line(i) { if (i >= END) return 'Paid off on ' + day + '. Nothing holds the car now, and ' + $(PAY) + ' a month stays with you.'; if (i === 0) return 'The whole rock was the lender\u2019s, in ' + END + ' courses: one for each payment.'; return 'Payment ' + i + ' of ' + END + '. Each one turned a course green.'; }
	function payments(e) { var by = {}, ys = []; R.past.slice(1).forEach(function (p, i) { var y = p.month.slice(0, 4); if (!by[y]) { by[y] = { year: y, rows: [] }; ys.unshift(by[y]); } by[y].rows.unshift({ on: '1 ' + D.sayMonth(D.month(p.month)), what: 'Payment', say: $(PAY) }); }); ys.forEach(function (y) { y.said = y.rows.length + ' payments, ' + $(y.rows.length * PAY); }); P.years(END + ' payments', 'All of it came off the loan: the rate was ' + st.rate.say + '.', null, ys, 'c4', e.currentTarget); }
	return {
		tone: 'c4', longest: $(B), month: function (i) { return M0 + i; }, hour: function (p) { return p >= END ? 0.62 : 0.1 + 0.3 * p / END; }, headNote: R.valueNote, fast: 40,
		hold: { thing: 'car', last: LAST, now: LAST, from: END - 5, rise: END, courses: END, depth: 3.3, foot: 3.0, top: 4.5, yaw: -0.16, left: left, hour: function (p) { return p >= END ? 0.26 : 0.04; }, pays: function (m) { return m < 1 || m > END ? null : { off: 1, int: 0 }; }, marks: [{ at: 0, what: 'sign' }, { at: END, what: 'gate' }] },
		range: { from: 0, now: LAST, to: LAST, fold: 4, left: left },
		ruler: { set: { max: LAST, today: LAST, label: 'Turn back to another month', ticks: [{ at: 0, short: month(0), sub: 'borrowed', w: 3 }, { at: 7, short: 'Jan 2025', w: 1 }, { at: 19, short: 'Jan 2026', w: 1 }, { at: END, short: month(END), sub: 'paid off', w: 3 }, { at: LAST, short: '' }], jump: 6 } },
		stops: [0, 7, 19, END, LAST].map(function (i) { return { at: i }; }),
		at: function (i) { return { name: name(i), say: $(val(i)), unit: i === 0 ? 'borrowed' : i >= END ? 'owed' : 'left then', line: line(i), pairs: i >= END ? [['Paid, all of it', $(B), 'own'], ['Interest', $(0)]] : i ? [['Paid off', $(B - val(i)), 'own'], ['Still owed then', $(val(i)), 'owed']] : [] }; },
		plates: function (i, phone) { return i >= END ? [{ part: 'own', text: 'Paid off', sub: $(B), side: 'right', short: true }, { part: 'coil', text: 'The chain', sub: 'let go ' + month(END), side: 'left', label: 'The chain that held it. Turn back to the last payment', go: function () { P.go(END - 1, 560); } }] : [i ? { part: 'own', text: 'Paid off', sub: $(B - val(i)), side: 'right', dy: phone ? -12 : 0 } : null, { part: 'owed', text: 'Still owed', sub: $(val(i)), side: 'right', dy: phone ? 14 : 0 }, phone ? null : { part: 'chain', text: 'Held until ' + month(END), side: 'right', only: true, dy: 20, r: 12, go: function () { P.go(END, 620); } }]; },
		near: {
			thing: function (i) { return { name: 'What it bought', say: 'The car', line: i >= END ? 'Mashu\u2019s, with nothing owed on it.' : 'Held by ' + K.data.title.split(' \u00b7 ')[1] + ' until the last payment.', pairs: [[st.frees.label, st.frees.say + ' ' + st.frees.note]] }; },
			own: function (i) { return i ? { name: 'Paid off \u00b7 ' + month(i), say: $(B - val(i)), line: D.hidden ? 'The green ground is yours.' : 'The green ground. ' + Math.min(i, END) + ' of ' + END + ' courses, one for each payment of ' + $(PAY) + '.', extra: [P.button('list', 'Show all ' + END + ' payments', payments, '', { 'aria-haspopup': 'dialog', 'data-all': '1' })] } : null; },
			owed: function (i) { return val(i) ? { name: 'Still owed \u00b7 ' + month(i), say: $(val(i)), line: D.hidden ? 'The dark stone is the lender\u2019s.' : 'The dark stone. ' + (END - i) + ' of ' + END + ' courses were still the lender\u2019s.' } : null; },
			pay: function (i) { return i > 0 && i <= END ? { months: true, name: 'Payment ' + i + ' of ' + END + ' \u00b7 ' + month(i), say: $(PAY), line: 'All of it came off the loan: the rate was ' + st.rate.say + '.', extra: [P.button('list', 'Show all ' + END + ' payments', payments, '', { 'aria-haspopup': 'dialog', 'data-all': '1' })] } : null; }
		},
		press: function (id) { if (id === 'chain') { P.go(END, 620); return true; } if (id === 'coil') { P.go(END - 1, 560); return true; } },
		ring: function (i, near) { var id = i >= END ? 'ended end' : i === 0 ? 'borrowed start' : i === END - 1 ? 'paid p23' : 'paid'; return id; },
		acts: function () { return [P.button('list', 'All ' + END + ' payments', payments, 'main', { 'aria-haspopup': 'dialog', 'data-pays': '1' }), P.update(), P.ask()]; },
		strip: function () { return P.strip('The loan, from start to end'); },
		cols: function () { var rows = R.events.rows.map(function (r) { var d = D.readMonth(r.title); return Object.assign({ at: d ? Math.max(0, Math.min(LAST, d - M0)) : undefined }, r); }); return [[P.events(rows, function (i) { P.go(i, 620); }, { text: 'Show all ' + END + ' payments', go: payments })], [P.details(R.stats.note)]]; }
	};
});
