/* The account: what went in against what it became, at each of the sixteen balances on record; and at the newest, what is inside.
   Terraces, one for each year, are the money put in; the crowns are the balance, on the same scale, and the green in them is the gain. */
Through(function (F, P) {
	'use strict';
	var S = F.story, last = S.stops.length - 1, PCT = /\d+(?:\.\d+)?%/;
	function pct(q) { var m = String(q.line).match(PCT); return m ? m[0] : ''; }
	function after() { var w = S.flows.filter(function (f) { return f.way === 'out'; })[0]; return w ? (S.stops.filter(function (q) { return q.x >= w.x; })[0] || S.stops[last]).id : S.here; }
	function lost(q) { return q.pairs.some(function (p) { return p[2] === 'down'; }); }
	return {
		hid: 'Amounts are hidden, so every tree is alike and keeps one size at every date.',
		line: function (q) { return 'The terraces are the money in, less what came out. ' + (lost(q) ? 'It was worth less, so no tree has green in it.' : 'The green in the trees is the gain.'); },
		pairs: function (q) { return q.pairs.concat([['Of all that went in', pct(q), '']]); },
		plates: function (q) { return (lost(q) ? [] : [{ part: 'grew', text: 'Gain', side: 'right' }]).concat([{ part: 'in', text: 'Money in', side: 'right' }]); },
		near: function (id, q) {
			var a = q.pairs[0], b = q.pairs[1]; if (id === 'in') return { name: 'Money in, less what came out', say: a[1], light: 'in', line: 'The terraces, one for each year. This is what had gone in by ' + q.day + '.', pairs: [['It was worth', q.say]] };
			return id === 'grew' ? { name: b[0] + ' by ' + q.day, say: b[1], light: 'rose', line: (lost(q) ? 'That is ' : 'The green in the trees: ') + pct(q) + ' of all that went in.', pairs: [['It was worth', q.say]] } : null;
		},
		press: { 'in': { near: 'in' }, out: { at: after() }, rose: { near: 'grew' }, first: { at: S.stops[0].id }, last: { at: S.here } },
		under: function () { return [[F.inside(), F.returns()], [F.history(3), F.whatif(P.tryIt)], [F.details(), F.files()]]; }
	};
});
