/* The home: bought, valued twice, with a mortgage on it. The house is as large as its value, and the gold line round it marks, from the ground up, the share that is still owed. */
Through(function (F, P) {
	'use strict';
	var S = F.story, R = F.data, here = F.at(S.here), last = S.stops.length - 1;
	function pair(tone) { return here.pairs.filter(function (p) { return p[2] === tone; })[0]; }
	return {
		hid: 'Amounts are hidden, so the house keeps one size at every date, with no line on it.',
		line: function (q, i) { return 'The house is as large as its value. ' + (i === last ? 'What is under the gold line is owed, and the rest is yours.' : 'What was owed then is not on record.'); },
		pairs: function (q, i) { return i ? q.pairs : []; },
		plates: function (q, i, phone) { return i !== last || D.hidden ? [] : [{ part: 'own', text: 'Yours', side: 'right', only: true }, { part: 'owed', text: phone ? 'Owed' : 'Owed on it', side: 'right', only: true }]; },
		near: function (id, q) {
			if (id === 'whole') return { name: q.name + ' · ' + q.day, say: q.say, line: 'What was owed on it then is not on record.', pairs: q.pairs }; var p = pair(id); if (!p) return null;
			return id === 'owed' ? { name: 'Owed on it', say: p[1], light: 'owed', line: 'The house up to the gold line: ' + R.equity.loan_pct_of_value + ' of what it is worth.', pairs: [['Mortgage with', R.loan.whose]], link: P.open('Open the mortgage') }
				: { name: 'Yours', say: p[1], light: 'own', line: 'All of the house over the gold line: ' + R.equity.pct_of_value + ' of what it is worth.', pairs: R.each ? [[R.each_word + ' of the home', R.each]] : [] };
		},
		press: { owed: { near: 'owed' }, own: { near: 'own' }, rose: { at: S.stops[0].id }, paid: { at: S.stops[0].id }, half: { near: 'own' } },
		under: function () { return [[F.events(4)], [F.whatif(P.tryIt), F.notes()], [F.details(), F.files()]]; }
	};
});
