/* MA-501, option 1c: an investment account, cut open. Each layer is the money a year put in, less what came out; what it has gained lies on top. */
(function () {
	'use strict';
	var R = K.data, S = null, F = null;
	function year(l) { return l.m == null ? '' : String(Math.floor(l.m / 12)); }
	function flows(y) { return S.flows.filter(function (f) { return !y || f.iso.slice(0, 4) === y; }); }
	function sum(q, way) { return q.filter(function (f) { return f.way === way; }).reduce(function (a, f) { return a + f.n; }, 0); }
	/* one payment on its own */
	function pay(l) { return /^p\d/.test(l.id); }
	function grew(l) { return l.tone === 'up' || l.tone === 'down'; }
	function single(l) { return O.layers().filter(function (x) { return !grew(x); }).length < 2; }
	function last() { return S.stops[S.stops.length - 1]; }
	O.page({
		ready: function (f, s) { F = f; S = s; },
		key: 'A layer\u2019s height is its amount', day: 'on ' + String(R.app.valueNote && R.app.valueNote.text || '21 Dec 2026'), sub: 'balance', whatNote: 'What if, not a forecast',
		name: function (l, v, phone) { if (grew(l)) return v < 0 ? 'Less than went in' : 'Gained'; if (v < l.v) return 'Left of ' + (single(l) ? 'what went in' : year(l)); if (pay(l)) return 'Put in'; return single(l) ? phone ? 'Put in' : 'Put in, less taken out' : phone ? year(l) : 'Put in, ' + year(l); },
		when: function (l) { return pay(l) ? D.sayMonth(l.m) : grew(l) ? 'to ' + D.sayMonth(last().m) : single(l) ? 'since ' + D.sayMonth(S.flows[0].m) : ''; },
		light: function (l) { return grew(l) ? 'rose xirr' : 'in out'; },
		press: function (k) { var L = O.layers(), q = L.filter(k === 'rose' || k === 'xirr' ? grew : function (l) { return !grew(l); }); q = k === 'last' ? q.slice(-1) : q; return q[0] && q[0].id; },
		find: function (q) { var L = O.layers().filter(function (l) { return !grew(l); }), y = q.iso.slice(0, 4); return single(L[0]) ? L[0] : L.filter(function (l) { return year(l) === y; })[0]; },
		line: function (l) {
			if (grew(l)) return 'The balance of ' + R.value + ' on ' + last().day + ', less the money in it.'; if (pay(l)) { var f = S.flows.filter(function (x) { return x.iso === l.id.slice(1); })[0]; return f ? F.money(f.n) + ' went in on ' + window.Facts.day(f.iso) + (f.n > l.v ? '. ' + F.money(f.n - l.v) + ' of it came out again.' : '.') : ''; } var q = flows(single(l) ? '' : year(l)), a = sum(q, 'in'), b = sum(q, 'out'), k = q.filter(function (f) { return f.way === 'in'; }).length;
			return F.money(a) + ' went in' + (single(l) ? '' : ' in ' + year(l)) + ', in ' + k + ' payment' + (k === 1 ? '' : 's') + (b ? ', and ' + F.money(b) + ' came out.' : '.');
		},
		pairs: function (l) { var q = flows(single(l) ? '' : year(l)); return [['Share of the balance', O.share(l.v, O.all)], grew(l) ? ['Of what went in', O.share(l.v, sum(flows(''), 'in'))] : ['Money in by then', F.money(l.to)]]; },
		rows: function (U) { return [[U.history, U.events], [U.inside, U.details], [U.notes, U.files]]; }, fine: 'Every payment',
		rest: function () { return { name: 'All of it', line: 'From the ground up: ' + (single(O.layers()[0]) ? 'the money in it' : O.fine() ? 'every payment still in it' : 'the money each year put in') + ', and what it has gained.' }; }
	});
})();
