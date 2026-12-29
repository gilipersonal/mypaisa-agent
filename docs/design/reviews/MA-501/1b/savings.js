/* The savings: one balance on record, eight months old. No dial and no ruler: the still island, its share of all the cash, and the one day said plainly. */
Through(function (F) {
	'use strict';
	var c = F.data.context, share = parseFloat(c.this_pct) / 100;
	return {
		line: function () { return 'The one balance on record, from ' + F.data.as_of_age + '. What it holds now is not known.'; }, pairs: function () { return []; }, plates: function () { return []; },
		share: { part: share, mine: ['Of the cash to use now, this is', c.this_pct, 'Of the cash to use now'], rest: ['The other ' + ['', 'one', 'two', 'three', 'four', 'five'][c.accounts - 1] + ' hold', c.rest, 'The rest'] },
		under: function () { return [[F.events(4), F.files()], [F.details()]]; }
	};
});
