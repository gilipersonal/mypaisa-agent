/* The deposit: its own terms fix every day to the last. The plain tower is what was put in; each quarter's interest is one more course on it, as high as its share. One still to come is only an outline until time is turned to it. */
Through(function (F, P) {
	'use strict';
	var S = F.story, last = S.stops.length - 1;
	function added(i) { return S.parts[i].v[i]; }
	return {
		line: function (q, i) { return !i ? 'Put in for ' + F.data.term + ', at ' + F.data.rate + ' a year. Interest is added each quarter.' : i === last ? 'The last course is on. The gate opens, and all of it comes back.' : q.done ? 'A quarter’s interest, set on the tower as one more course.' : 'Its terms fix the day and the amount.'; },
		pairs: function (q, i) { return i ? q.pairs : []; },
		/* the first day has the same id as the first part, so the part goes by its other name on the picture */
		plates: function (q, i) { return i ? [{ id: 'course', part: S.parts[i].id, text: '+ ' + F.money(added(i)), sub: q.short, side: 'right' }, { id: 'in', part: 'paid', text: 'Put in', side: 'right' }] : [{ id: 'in', part: 'paid', text: 'Put in', side: 'right' }]; },
		near: function (id, q, i) {
			if (id === 'in') return { name: 'Put in', say: F.data.put_in, light: 'in', line: 'The plain tower. It went in on ' + F.data.opened + ', and comes back on ' + F.data.matures + '.', pairs: [['Term', F.data.term], ['Rate', F.data.rate + ' a year']] };
			var k = S.parts.findIndex(function (p) { return p.id === id; }); if (k < 1) return null; if (k > i && i) k = i; var s = S.stops[k];
			return { name: 'Interest of ' + s.day, say: F.money(added(k)), line: s.done ? 'One course: a quarter’s interest, added to what was there.' : 'One course still to come. Its terms fix the day and the amount.', pairs: [['It then holds', s.say]] };
		},
		trying: 'Its last day at that rate. Only to look at: the tower stands as its own terms build it.',
		press: { 'in': { near: 'in' }, rate: { at: 'in' }, so: { near: S.parts[S.stops.findIndex(function (q) { return q.id === S.here; })].id }, next: { at: F.next(S.here, 1) }, land: { at: 'end' }, left: { at: 'end' } },
		under: function () { return [[F.events(4), F.files()], [F.whatif(P.tryIt), F.notes()], [F.details()]]; }
	};
});
