/* The account: what went in against what it became, at each of the sixteen balances on record; and at the newest, what is inside.
   The market hall is as large as the balance, and the green on it, from the roof down, is the gain. It has a stall for each holding of today. */
Through(function (F, P) {
	'use strict';
	var S = F.story, last = S.stops.length - 1, PCT = /\d+(?:\.\d+)?%/, WORD = ['', 'one holding', 'two holdings', 'three holdings', 'four holdings', 'five holdings', 'six holdings'];
	var holds = F.data.app.sections || F.data.app.record.sections, inside = holds.filter(function (s) { return s.kind === 'inside'; })[0], many = inside && inside.rows ? WORD[inside.rows.length] : '';
	function pct(q) { var m = String(q.line).match(PCT); return m ? m[0] : ''; }
	function after() { var w = S.flows.filter(function (f) { return f.way === 'out'; })[0]; return w ? (S.stops.filter(function (q) { return q.x >= w.x; })[0] || S.stops[last]).id : S.here; }
	function lost(q) { return q.pairs.some(function (p) { return p[2] === 'down'; }); }
	return {
		hid: 'Amounts are hidden, so the hall keeps one size at every date, with no green on it.',
		line: function (q, i) { return lost(q) ? 'The hall is as large as the balance. It was worth less than had gone in, so there is no green on it.' : i === last && many ? 'A stall for each of its ' + many + '. The green, from the roof down, is the gain.' : 'The hall is as large as the balance. The green, from the roof down, is the gain.'; },
		pairs: function (q) { return q.pairs.concat([['Of all that went in', pct(q), '']]); },
		plates: function (q) { return D.hidden ? [] : (lost(q) ? [] : [{ part: 'grew', text: 'Gain', side: 'right', only: true }]).concat([{ part: 'in', text: 'Money in', side: 'right', only: true }]); },
		near: function (id, q) {
			var a = q.pairs[0], b = q.pairs[1]; if (id === 'in') return { name: 'Money in, less what came out', say: a[1], light: 'in', line: (lost(q) ? 'What had gone in by ' : 'All of the hall but the green: what had gone in by ') + q.day + '.', pairs: [['It was worth', q.say]] };
			return id === 'grew' ? { name: b[0] + ' by ' + q.day, say: b[1], light: 'rose', line: (lost(q) ? 'That is ' : 'The green on the hall. It is ') + pct(q) + ' of all that went in.', pairs: [['It was worth', q.say]] } : null;
		},
		press: { 'in': { near: 'in' }, out: { at: after() }, rose: { near: 'grew' }, first: { at: S.stops[0].id }, last: { at: S.here } },
		under: function () { return [[F.inside(), F.returns()], [F.history(3), F.whatif(P.tryIt)], [F.details(), F.files()]]; }
	};
});
