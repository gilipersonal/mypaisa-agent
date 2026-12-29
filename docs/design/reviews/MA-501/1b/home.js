/* The home: bought, valued twice, with a mortgage on it. The house is as large as its value, and the brick in it, from the ground up, is the share that is still owed. */
Through(function (F, P) {
	'use strict';
	var S = F.story, R = F.data, here = F.at(S.here), last = S.stops.length - 1;
	function pair(tone) { return here.pairs.filter(function (p) { return p[2] === tone; })[0]; }
	return {
		hid: 'Amounts are hidden, so the house keeps one size at every date, with no brick marked.',
		line: function (q, i) { return 'The house is drawn as large as its value. ' + (i === last ? 'The brick is what is owed.' : 'What was owed then is not on record.'); },
		pairs: function (q, i) { return i ? q.pairs : []; },
		plates: function (q, i) { return i !== last ? [] : [{ part: 'own', text: 'Yours', side: 'right' }, { part: 'owed', text: 'Owed on it', side: 'right' }]; },
		near: function (id) {
			var p = pair(id); if (!p) return null;
			return id === 'owed' ? { name: 'Owed on it', say: p[1], light: 'owed', line: 'The brick, from the ground up: ' + R.equity.loan_pct_of_value + ' of what the home is worth.', pairs: [['Mortgage with', R.loan.whose]], link: P.open('Open the mortgage') }
				: { name: 'Yours', say: p[1], light: 'own', line: 'All that is over the brick: ' + R.equity.pct_of_value + ' of what the home is worth.', pairs: R.each ? [[R.each_word + ' of the home', R.each]] : [] };
		},
		press: { owed: { near: 'owed' }, own: { near: 'own' }, rose: { at: S.stops[0].id }, paid: { at: S.stops[0].id }, half: { near: 'own' } },
		under: function () { return [[F.events(4)], [F.whatif(P.tryIt), F.notes()], [F.details(), F.files()]]; }
	};
});
