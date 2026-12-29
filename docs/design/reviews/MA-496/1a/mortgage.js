/* MA-496, option 1a: the mortgage. The face walked down is solid paper with a step for each payment; the way ahead is lighter; the plan is the paler ridge behind. */
(function () {
	'use strict';
	var D = K.data, el = P.el, W0 = D.worked_out_here, land = null, R = null, open = false, stops = null, cut = null, says = null, btn = null;
	var paid = D.balance_as_paid, ahead = D.ahead_from_the_schedule.slice(1), made = paid.length, borrowed = +W0.borrowed.replace(/[^\d.]/g, ''), first = P.month(paid[0].month);
	/* a payment falls on the 1st, so the balance after it stands from that day; before the first is what was borrowed */
	var v = [borrowed].concat(paid.map(function (p) { return p.left; }), ahead.map(function (p) { return p.left; })), t = [first - 1].concat(paid.map(function (p) { return P.month(p.month); }), ahead.map(function (p) { return P.month(p.month); }));
	var plan = {}; D.original_plan.forEach(function (p) { plan[P.month(p.month)] = p.left; });
	var today = made, tNow = t[today], over = t.indexOf(P.month('2024-03')), fix = t.indexOf(P.month('2028-07')), end = t.length - 1, ev = {}, st = {}; D.events.rows.forEach(function (r) { ev[r.id] = r; }); D.stats.rows.forEach(function (r) { st[r.id] = r; });
	var sooner = D.chips[0].text.replace(' ahead of plan', ' sooner'), told = -1;
	var STOPS = [{ i: 0 }, { i: over }, { i: today }, { i: fix }, { i: end }];
	function line(i) {
		var below = plan[t[i]] - v[i], gap = below > 1 ? ' ' + K.pounds(below) + ' below the plan.' : '';
		if (i === 0) return K.pounds(borrowed) + ' borrowed: ' + ev.first.note + '. ' + ev.first.title + '.';
		if (i === over) return ev.overpaid.title + ': ' + ev.overpaid.say + ', which ' + ev.overpaid.note + '.';
		if (i === today) return ev.next.title + ', ' + ev.next.say + ' by autopay. ' + made + ' payments made, and ' + W0.repaid_so_far + ' is already off the loan.'; if (i === fix) return ev.fixed.title + '. The lender’s variable rate is not known yet, so the way on is hatched, at ' + st.rate.say + '.';
		if (i === end) return 'Debt-free in ' + st.ends.say + ', ' + sooner + ' than ' + st.ends.note.replace(' said', ', which said') + '.';
		return i < today ? 'Payment ' + i + ' of ' + made + ', ' + P.sayMonth(t[i]) + '.' + gap : P.sayMonth(t[i]) + ', to come.' + gap;
	}
	function set(n, x, raw) { P.words(P.empty(n), x, raw); }
	function tell(i) { told = i; set(P.host('line'), line(i)); K.play(P.host('line'), [{ transform: 'translateY(5px)' }, { transform: 'none' }], 200); R.light(i === over ? 'overpaid below' : i === fix ? 'fixed rate then' : i === end ? 'ends' : ''); stops.show(); }
	function look0() { return P.phone() ? 'Inside' : 'Look inside'; }
	P.draw(function () {
		R = P.record(D, 'c2', 0); var big = !P.phone(), W = P.host('land').clientWidth, sheet = { id: 'mortgage', name: D.title, tone: 'c2', nth: 0, end: t[end], v: v }, sheets = P.hidden ? P.even([sheet], 100) : [sheet], low = big ? 0 : P.host('plaque').getBoundingClientRect().bottom - P.host('land').getBoundingClientRect().top, H = P.mid() ? 396 : big ? 320 : Math.round(low + 88 + 168 + 42), tall = big ? 200 : 168;
		land = P.land({
			host: P.host('land'), t: t, sheets: sheets, tall: tall, height: H, ground: 42, left: big ? 30 : 12, shore: big ? W - 160 : W - 62, sun: big ? 50 : 30, near: { t: tNow, share: big ? 0.44 : 0.5 }, at: today, label: 'Walk through the mortgage, month by month', keep: [P.host('plaque'), P.host('back')],
			ghost: P.hidden ? null : { t: [first - 1].concat(D.original_plan.map(function (p) { return P.month(p.month); })), v: [borrowed].concat(D.original_plan.map(function (p) { return p.left; })) }, cut: tNow, loose: t[fix], grounds: [{ from: tNow, to: t[fix], cls: 'gr-b' }, { from: t[fix], cls: 'gr-c' }],
			marks: [50, 100, 150].map(function (m) { return { v: m * 1000, say: '£' + m + 'k' }; }), inside: P.hidden ? null : function (svg, m) { notches(m); },
			say: function (i) { return line(i) + ' ' + K.pounds(v[i]) + ' left.'; }, pill: function (i) { return i === today ? 'Today' : P.sayMonth(t[i]); },
			move: function (i, done, n) { if (P.hidden) set(R.fig, D.value.say); else R.fig.textContent = K.pounds(done ? v[i] : n); R.note.textContent = i === today ? D.valueNote : i ? 'left after ' + P.sayMonth(t[i]) : 'borrowed'; if (open) look(false); if (done) tell(i); else if (told !== i) { told = i; set(P.host('line'), line(i)); } },
			flags: [{ t: t[over], v: P.hidden ? null : v[over], month: P.sayMonth(t[over]), names: [{ text: big ? ev.overpaid.say + ' overpaid' : ev.overpaid.say, tone: 'c2' }], say: line(over), go: function () { land.walk(over, 700); } }, { t: t[fix], small: !big, month: P.sayMonth(t[fix] - 1), names: [{ text: 'Fixed rate ends', tone: 'c2', nth: 1 }], say: line(fix), go: function () { land.walk(fix, 700); } }, { t: t[end], pole: big ? 74 : 44, month: st.ends.say, names: [{ text: big ? sooner : 'Debt-free' }], say: line(end), go: function () { land.walk(end, 800); } }]
		});
		stops = P.stops(function () { return land; }, STOPS); P.empty(P.host('stops')).appendChild(stops);
		set(P.host('key'), P.hidden ? 'Heights are not drawn to the figures while amounts are hidden.' : big ? 'Height is what is left; a notch is a payment made; the dashes are the first plan. Drag the walker, or press a flag.' : 'Height is what is left; the dashes are the first plan. Drag the walker.');
		seams(big); P.events(D, 3, { text: D.payments.open, go: payments }); P.side(D); tell(today);
	});
	/* a step for each payment made, cut into the edge */
	function notches(m) { var a = ''; for (var i = 1; i <= today; i++) a += 'M' + m.X(t[i]).toFixed(1) + ' ' + (m.Y(v[i]) + 1).toFixed(1) + ' v5'; m.base.appendChild(P.sv('path', { d: a, 'class': 'mt-st' })); }
	/* the two seams: each year's payments, what was interest over what came off the loan, on a scale of their own */
	function seams(big) {
		open = false; var h = P.empty(P.host('inside')); h.hidden = P.hidden; btn = null; cut = says = null; if (P.hidden) return;
		var x0 = land.X(t[0]), x1 = land.X(tNow), roof = land.Y(v[today]) + (big ? 26 : 22), hh = land.B - roof, top = Math.max.apply(null, W0.by_year.map(function (y) { return y.interest + y.off_the_loan; }));
		cut = el('div', 'm-cut shut', W0.by_year.map(function (y) { var a = Math.max(x0, land.X(y.year * 12)), b = Math.min(x1, land.X(y.year * 12 + 12)), k = (hh - 12) / top, ih = Math.round(y.interest * k), oh = Math.round(y.off_the_loan * k) - 2, fit = b - a > 58; return el('div', 'm-yr', [el('span', 'm-int', fit && ih > 16 ? K.pounds(y.interest) : '', { css: 'height:' + ih + 'px' }), el('span', 'm-off', fit && oh > 16 ? K.pounds(y.off_the_loan) : '', { css: 'height:' + oh + 'px' })], { css: 'left:' + (a - x0) + 'px;width:' + (b - a) + 'px' }); }), { css: 'left:' + x0 + 'px;width:' + (x1 - x0) + 'px;top:' + roof + 'px;height:' + hh + 'px', role: 'img', 'aria-label': 'Paid by year: ' + W0.by_year.map(function (y) { return y.year + ', ' + K.pounds(y.interest) + ' interest and ' + K.pounds(y.off_the_loan) + ' off the loan'; }).join('; ') });
		says = el('div', 'm-say shut', [el('span', '', [el('i', 'a'), el('b', '', W0.of_it_interest), 'was interest']), el('span', '', [el('i', 'b'), el('b', '', W0.repaid_so_far), big ? 'came off the loan' : 'came off'])], { css: 'left:' + (x1 + 10) + 'px;top:' + Math.round(land.B - (big ? 84 : 66)) + 'px' }); land.stage.appendChild(cut); land.stage.appendChild(says);
		btn = el('button', 'r-btn', [P.icon('layers'), el('span', '', look0())], { type: 'button', 'aria-expanded': 'false', go: function () { look(!open); } }); h.appendChild(btn);
	}
	function look(on) {
		if (!cut || on === open) return; if (on && land.at() !== today) land.walk(today, 0); open = on; cut.classList.toggle('shut', !on); says.classList.toggle('shut', !on); land.stage.classList.toggle('looking', on); btn.setAttribute('aria-expanded', on); K.$('span', btn).textContent = on ? (P.phone() ? 'Close' : 'Close it up') : look0();
		if (on) { set(P.host('line'), W0.paid_in_all + ' paid so far: ' + W0.of_it_interest + ' was interest, ' + W0.repaid_so_far + ' came off the loan (' + W0.repaid_share + ').'); K.$$('.m-yr', cut).forEach(function (n, i) { K.play(n, [{ transform: 'translateY(100%)' }, { transform: 'none' }], 380, { delay: 60 + i * 40 }); }); } else tell(land.at());
	}
	/* every payment, by year, and the events that are not on the page */
	function payments(e) {
		var by = {}; W0.by_year.forEach(function (y) { by[y.year] = y; }); var out = [el('h3', 'p-gh', 'Events')].concat(D.events.rows.slice(3).map(function (r) { return P.event(r, P.EVIC[r.id]); }));
		D.payments.years.forEach(function (y) { var s = by[y.year]; out.push(el('h3', 'p-gh', [el('span', '', y.year), el('span', 'mp-foot mp-ink2', y.said)])); if (s) out.push(el('p', 'mp-foot mp-ink2 m-sp', K.pounds(s.interest) + ' interest, ' + K.pounds(s.off_the_loan) + ' off the loan')); y.rows.forEach(function (r) { out.push(el('div', 'p-ev', [el('div', 'p-ev-t', [el('span', 'mp-sub', r.on), r.what === 'Payment' ? null : el('span', 'mp-foot mp-ink2', r.what)]), el('b', 'mp-sub', r.say)])); }); });
		P.pop(D.payments.said, 'Worked from ' + D.payments.worked_from, el('div', '', out), e.currentTarget);
	}
	function play() { if (open) look(false); land.play(); if (!P.hidden) K.roll(R.fig, borrowed, D.value.n, K.pounds, 700); R.note.textContent = D.valueNote; tell(today); }
	K.onPlay(play); play();
})();
