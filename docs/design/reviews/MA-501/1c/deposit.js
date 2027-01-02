/* MA-501, option 1c: a fixed deposit, cut open. What was put in lies at the bottom, the interest already added is on it, and what the terms still owe is the empty room above, up to the roof of the safe. */
(function () {
	'use strict';
	var R = K.data, Q = R.quarters, done = Q.filter(function (q) { return q.done; }), left = Q.length - done.length, lastIn = done[done.length - 1];
	function bed(l) { return l.tone !== 'up'; }
	/* one quarter, or several laid together */
	function one(l) { var i = Q.findIndex(function (q) { return D.month(q.iso) === l.m; }); return i >= 0 && Math.abs(Q[i].added_n - l.v) < 2 ? i : -1; }
	function some(l) { return Q.filter(function (q) { var n = q.n; return n > l.from + 1 && n <= l.to + 1; }); }
	O.page({
		key: 'A layer\u2019s height is its amount; empty room is to come', day: 'to ' + lastIn.day.replace(/^\w+ /, ''), sub: R.alt + ', with interest',
		whatNote: 'at maturity, what if', whatDay: 'at maturity', whatSub: 'it is ' + R.at_maturity + ' on its terms',
		name: function (l, v, phone) { if (bed(l)) return 'Put in'; var q = some(l); if (one(l) >= 0) return (l.done === false ? 'Due ' : 'Added ') + Q[one(l)].day.replace(/^\w+ /, ''); if (q.length && q.length < Q.length && O.layers().length > 3) return 'Interest in ' + q[0].iso.slice(0, 4); return l.done === false ? 'Still to come' : 'Interest so far'; },
		when: function (l) { if (bed(l)) return D.sayMonth(D.readMonth(R.opened)); if (one(l) >= 0 || O.mode() === 'years') return ''; return (l.done === false ? 'by ' : 'to ') + D.sayMonth(l.m); },
		light: function (l) { return bed(l) ? 'in rate' : l.done === false ? 'next land left' : 'so'; },
		press: function (k) { var L = O.layers(), q = k === 'in' || k === 'rate' ? L.filter(bed) : k === 'so' ? L.filter(function (l) { return !bed(l) && l.done !== false; }).slice(-1) : k === 'next' ? L.filter(function (l) { return l.done === false; }) : L.slice(-1); return q[0] && q[0].id; },
		find: function (q) { var L = O.layers(); return q.id === 'in' ? L[0] : L.filter(function (l) { return l.to >= q.n - 1; })[0] || L[L.length - 1]; },
		line: function (l) {
			if (bed(l)) return 'Put in on ' + R.opened + ' for ' + R.term + ', at ' + R.rate.split('%').join('\u2060%') + ' ' + R.rate_note + '.';
			var i = one(l), q = some(l); if (i >= 0) return Q[i].added + (l.done === false ? ' will be added on ' : ' was added on ') + Q[i].day + ', to make ' + Q[i].value + '.';
			if (!q.length) return ''; var z = q[q.length - 1]; return (q.length === 1 ? 'One quarter' : ['', '', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'][q.length] + ' quarters') + (l.done === false ? ' of interest still to add, to make ' : ' of interest added, to make ') + z.value + ' on ' + z.day + (l.done === false ? '. The terms fix it.' : '.');
		},
		pairs: function (l) { return l.done === false ? [['Of all it earns', O.share(l.v, O.num(R.earns_in_all))], ['Days left', String(R.days_left)]] : [['Share of the value', O.share(l.v, O.all)], bed(l) ? ['Days gone', R.days_gone + ' of ' + (+R.days_in_all).toLocaleString('en-GB')] : ['Of all it earns', O.share(l.v, O.num(R.earns_in_all))]]; },
		rows: function (U) { return [[U.history, U.events], [U.notes, U.files], [U.details]]; }, fine: 'Every quarter',
		rest: function () { return { name: 'All of it', line: O.mode() === 'years' ? 'From the ground up: what was put in, then the interest of each ' + (O.fine() ? 'quarter' : 'year') + '.' : 'From the ground up: what was put in, the interest already added, and room for what its terms still owe. It is full on ' + R.matures + '.' }; }
	});
})();
