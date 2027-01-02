/* The deposit: its own terms fix every day to the last. Ten pale coins are what was put in; each quarter's interest is one gold coin more, as thick as its share. One still to come is only an outline until
   time is turned to it. The gold ring on the safe is the term: it has gone as far round as the days have, and on the last day it closes and the door opens. */
Through(function (F, P) {
	'use strict';
	var S = F.story, R = F.data, last = S.stops.length - 1, day = R.quarters.map(function (q) { return Date.parse(q.iso + 'T00:00:00Z') / 864e5; });
	day.unshift(day[last - 1] - R.days_in_all); /* the day it was opened */
	function added(i) { return S.parts[i].v[i]; }
	function days(a, b) { return Math.round(day[b] - day[a]).toLocaleString('en-GB'); }
	return {
		hid: 'Amounts are hidden, so the pile is one plain column. The ring is the term, not an amount.',
		line: function (q, i) { return !i ? 'Put in for ' + R.term + ', at ' + R.rate + ' a year. Interest is added each quarter.' : i === last ? 'The ring has closed and the safe is open. It is the last day of the term.' : q.done ? 'A quarter’s interest, one more gold coin on the pile.' : 'One more gold coin. Its terms fix the day and the amount.'; },
		pairs: function (q, i) { return i ? q.pairs : []; },
		/* the first day has the same id as the first part, so the part goes by its other name on the picture */
		plates: function (q, i) { return D.hidden ? [] : (i ? [{ id: 'course', part: S.parts[i].id, text: '+ ' + F.money(added(i)), sub: q.short, side: 'right', only: true }] : []).concat([{ id: 'in', part: 'paid', text: 'Put in', side: 'right', only: true }]); },
		near: function (id, q, i) {
			if (id === 'gate') return { name: i === last ? 'The term has run' : i ? 'Gone of its term by ' + q.day : 'The first day of its term', say: days(0, i) + ' days', line: 'The gold ring on the safe: ' + days(0, i) + ' of ' + days(0, last) + ' days. When it closes, the door opens.', pairs: [q.id === S.here ? ['Gone by today', R.days_gone + ' days'] : ['Then left to run', days(i, last) + ' days'], ['Last day', R.matures]] };
			if (id === 'in') return { name: 'Put in', say: R.put_in, light: 'in', line: 'The ten pale coins. They went in on ' + R.opened + ', and the term ends on ' + R.matures + '.', pairs: [['Term', R.term], ['Rate', R.rate + ' a year']] };
			var k = S.parts.findIndex(function (p) { return p.id === id; }); if (k < 1) return null; if (k > i && i) k = i; var s = S.stops[k];
			return { name: 'Interest of ' + s.day, say: F.money(added(k)), line: s.done ? 'One gold coin: a quarter’s interest, added to what was there.' : 'One gold coin still to come. Its terms fix the day and the amount.', pairs: [['It then holds', s.say]] };
		},
		trying: 'What it would end with at that rate. Only to look at: the record has not changed.',
		press: { 'in': { near: 'in' }, rate: { at: 'in' }, so: { near: S.parts[S.stops.findIndex(function (q) { return q.id === S.here; })].id }, next: { at: F.next(S.here, 1) }, land: { at: 'end' }, left: { at: 'end' } },
		under: function () { return [[F.events(4), F.files()], [F.whatif(P.tryIt), F.notes()], [F.details()]]; }
	};
});
