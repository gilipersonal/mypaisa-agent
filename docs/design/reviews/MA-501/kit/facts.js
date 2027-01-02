/* MA-501: the facts round the picture, for every option. window.Facts. Loaded after ../MA-496/1d.js (D) and ../MA-497/kit/sheet.js (Sheet), with facts.css.

   var F = Facts(K.data)          one record, of any of the fifteen kinds; it also dresses #rec in the record's colour (--c its field, --on what reads on it)

   F.story   { kind: 'property' | 'pensions' | 'investments' | 'deposits' | 'cash' (as in Models.*), pic, tone: 'c1' to 'c5', first, now, end (months, D.month; end null when there is none),
               here: the id of the newest stop on record, stops, parts, grew, flows, shape: 'dated' | 'fixed' | 'one' }
     stops   oldest first: { id, iso, m, x, title, day, short, say, n, put, note, line, done, kind, keys }
             id     'in' put in or bought with, 'bought', 'val' the newest value, 'end' the last day, 'key' the keys to a flat; between them 'v1', 'q0', 'p0', 'c0', 'b0', 'm0'...
             m, x   the month as a whole number, and the same with the day as its fraction          say, n   the figure in words and as a number: BOTH EMPTY (n null) where the record has a day but no figure
             put    money in by then, where the record says so (put above n: it was worth less than what went in)      undated   true when the figure has no day on record (it then stands at this month)
             done   false for a day to come      keys   what F.light rings for it      kind   bought, value, opened, interest, payout, premium, credit, balance, price, handover, end
     parts   what the value is made of, from the ground up: { id, say, tone, css, owed, v: [one for each stop] }. At every stop with a figure the parts add up to it exactly. null: not on record
             (what was owed on a home in 2021 is not: there the part 'whole' holds the undivided value). tone: 'owed' 'own' 'whole' 'in' 'grew'; css is its colour, var(--f-owed) and so on
     grew    the same value in two parts, what went in and what it added, where the record allows it; else null      flows   every payment: { iso, m, x, n, way: 'in' | 'out', done, stop }
   F.at(id)        { id, name, say, n, note, line, day, short, done, pairs: [[label, amount, tone, owed]], keys }        F.stop(id), F.next(id, +1 | -1) -> an id or null
   F.lead(o)       node: whose and what, the title, the figure, its second currency, its day, the tags and chips, each owner's part. o.plain: no title (a page that says it elsewhere)
   F.figure(id)    the figure on every lead rolls to that stop, with its day; F.figure(null) goes back to the record. F.figure.to(n, note) rolls to any figure (a What if)
   F.strip()       node: the facts in the record's own colour; F.light('key key') rings those and the events that go with them; F.light(null) puts them out
   F.grown()       node or null (an account, a pension): what the last month, year... added, one at a time; F.on('span', { id, from, to }) says which, so that the picture may frame it
   F.events(few) F.history(few) F.inside() F.returns() F.whatif(go) F.notes() F.details() F.files() F.actions()      nodes; history, inside, returns, whatif and notes are null where there is nothing
     whatif        go(stop | null): { say, n, own, outs: [[label, say, way]], id: the stop it changes, all: [n for each stop], parts: [as story.parts, v only], later: 'In 10 years' or '' }
   F.on(name, fn)  'press' (key) a cell of the strip, 'stop' (id) an event or a payment, 'chat' (words) Update, Ask and Say it (return true to open your own; else the chat's sheet opens)
   F.money(n) F.words(node, text) F.el(tag, cls, kids, at) F.plain(text)      amounts in the record's currency; words that go behind the mask, numbers of shares included; F.redraw() fills every node again:
                   called for you when amounts are hidden or shown, before your own D.draw (a new width is answered in css)     F.data   the record as it came
   Pop-ups wear the record's colour. Every node lays itself out by its own width (container queries): put it anywhere from 280 px up. */
(function () {
	'use strict';
	var K = window.K, D = window.D, TODAY = K.all.today, MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
	var KIND = { home: 'property', flat: 'property', pension: 'pensions', savings: 'cash', deposit: 'deposits', fd3: 'deposits', mis: 'deposits', policy: 'deposits', ppf: 'deposits', matured: 'deposits' }, TONE = { property: 'c1', pensions: 'c2', cash: 'c3', investments: 'c4', deposits: 'c5' };
	var COUNT = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'], NTH = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth'];
	function num(t) { return t == null || t === '' ? null : +String(t).replace(/[^\d.]/g, ''); }
	/* a rate is public: a joiner between its number and its sign keeps it from the mask */
	function rate(t) { return String(t).replace(/(\d)%/g, '$1\u2060%'); }
	function utc(iso) { return new Date(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +(iso.slice(8, 10) || 1))); }
	function sayDay(iso) { var d = utc(iso); return DAY[d.getUTCDay()] + ' ' + d.getUTCDate() + ' ' + MON[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); }
	/* '14 Mar 2024' without the day of the week, for a small place */
	function bare(iso) { return iso ? iso.length < 10 ? D.sayMonth(D.month(iso)) : sayDay(iso).slice(4) : ''; }
	/* 'Thu 14 Mar 2024' and 'the Wed 23 Dec close' (the last one there was) into 2024-03-14 */
	function readDay(t) {
		var p = String(t || '').match(/(\d{1,2}) ([A-Z][a-z]{2})[a-z]*(?: (\d{4}))?/), i = p ? MON.indexOf(p[2]) : -1; if (i < 0) return null;
		function put(y) { return y + '-' + String(i + 101).slice(1) + '-' + String(+p[1] + 100).slice(1); } var iso = put(p[3] || TODAY.slice(0, 4)); return !p[3] && iso > TODAY ? put(+TODAY.slice(0, 4) - 1) : iso;
	}
	function frac(iso) { var m = D.month(iso), d = +(iso.slice(8, 10) || 1); return m + (d - 1) / new Date(Date.UTC(Math.floor(m / 12), m % 12 + 1, 0)).getUTCDate(); }
	function years(iso, k) { return +iso.slice(0, 4) + k + iso.slice(4); }
	function many(n, one, more) { return n + ' ' + (n === 1 ? one : more || one + 's'); }
	function cap(t) { t = String(t); return t.charAt(0).toUpperCase() + t.slice(1); }

	window.Facts = function (R) {
		var A = R.app || null, F = { data: R }, S, lives = [], asked = {}, lit = '', kind = KIND[R.pic] || 'investments', tone = TONE[kind], cur = String(R.value).charAt(0), NOW = D.month(TODAY);
		function cash(n) { return (n < 0 ? '\u2212' : '') + cur + Math.round(Math.abs(n)).toLocaleString(cur === '₹' ? 'en-IN' : 'en-GB'); }
		/* the app's own figure, { amount, currency, pre, post }, and its notes, [{ text } | { fig }] */
		function fig(f) { return f ? (f.pre || '') + { GBP: '£', INR: '₹', USD: '$', EUR: '€' }[f.currency] + Math.abs(+f.amount).toLocaleString(f.currency === 'INR' ? 'en-IN' : 'en-GB', +f.amount % 1 ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : {}) + (f.post || '') : ''; }
		function bits(list) { return [].concat(list || []).map(function (p) { return p.text != null ? p.text : fig(p.fig); }).join(''); }
		function section(k) { return A ? A.sections.filter(function (s) { return s.kind === k; })[0] : null; }

		/* ---------- words: everything of money, every share and every number of shares or units goes behind the mask ---------- */
		var UNITS = /(\d[\d,]*(?:\.\d+)?(?= (?:shares?|units?)\b))/;
		function words(n, t, raw) { String(t).split(UNITS).forEach(function (w, i) { if (i % 2 && D.hidden) { var m = document.createElement('span'); m.className = 'mp-mask'; m.dataset.ccy = 'none'; n.appendChild(m); } else if (w) D.words(n, w, raw); }); return n; }
		function plain(t) { t = String(t); if (D.hidden) t = t.split(UNITS).map(function (w, i) { return i % 2 ? 'hidden' : w; }).join(''); return D.plain(t); }
		function el(tag, cls, kids, at) { var raw = at && at.raw, label = at && at['aria-label']; if (label) at = Object.assign({}, at, { 'aria-label': plain(label) }); return D.el(tag, cls, [].concat(kids == null ? [] : kids).map(function (k) { return typeof k === 'string' ? words(document.createDocumentFragment(), k, raw) : k; }), at); }
		F.words = words; F.plain = plain; F.el = el; F.money = cash; F.num = num; F.tone = tone;

		/* ---------- a node that fills itself again when amounts are hidden or the width changes ---------- */
		function live(cls, fill, at) {
			var n = D.el('div', 'fx ' + cls, null, at); n.fill = function () { D.empty(n); fill(n); };
			lives = lives.filter(function (x) { if (x.isConnected) x.was = true; return x.isConnected || !x.was; }); lives.push(n); n.fill(); ring(n); return n;
		}
		F.redraw = function () { lives.forEach(function (n) { n.fill(); }); ring(); };
		F.on = function (name, fn) { (asked[name] = asked[name] || []).push(fn); return F; };
		function tell(name, a, b) { return (asked[name] || []).map(function (fn) { return fn(a, b); }).some(function (x) { return x === true; }); }

		/* ---------- the story, for each kind ---------- */
		S = F.story = { kind: kind, pic: R.pic, tone: tone, first: null, now: NOW, end: null, here: '', stops: [], parts: [], grew: null, flows: [], shape: 'one' };
		var strip = [], events = [], hist = null, notes = [], chips = (R.chips || []).slice(), loan = R.loan, own = R.equity ? num(R.equity.value) : null;
		function stop(id, iso, title, n, more) {
			var q = Object.assign({ id: id, iso: iso, m: iso ? D.month(iso) : NOW, x: iso ? frac(iso) : frac(TODAY), undated: !iso, title: title, day: iso ? iso.length < 10 ? bare(iso) : sayDay(iso) : '', short: iso ? D.sayMonth(D.month(iso)) : 'Now', n: n == null ? null : n, say: n == null ? '' : cash(n), put: null, note: '', line: '', done: !iso || iso <= TODAY, kind: 'value', keys: '', pairs: [] }, more || {});
			if (!q.note) q.note = q.day; S.stops.push(q); return q;
		}
		function part(id, say, tone, v, owed) { return { id: id, say: say, tone: tone, css: 'var(--f-' + tone + ')', owed: !!owed, v: v }; }
		function each(fn) { return S.stops.map(fn); }
		function cell(key, label, say, note, more) { strip.push(Object.assign({ key: key, label: label, say: say, note: note || '' }, more || {})); }
		/* put in and what it became, at every stop that has both */
		function inAndMore(say, more) { return [part('in', say, 'in', each(function (q) { return q.n == null ? null : Math.min(q.put, q.n); })), part('grew', more, 'grew', each(function (q) { return q.n == null ? null : Math.max(0, q.n - q.put); }))]; }
		function gainPair(q) { var g = q.n - q.put; return g ? [g > 0 ? 'Gain' : 'Loss', cash(Math.abs(g)), g > 0 ? 'up' : 'down', false] : null; }
		function flow(iso, n, way, id) { S.flows.push({ iso: iso, m: D.month(iso), x: frac(iso), n: n, way: way, done: iso <= TODAY, stop: id || '' }); }

		/* who it belongs to: 'Akash and Mashu, half each' */
		var whose = R.whose || (A ? A.over.split(' · ')[0].replace(/(’s)? pension$/, '') : String(R.over).split(' · ').pop()), people = whose.split(/, (?:half|a third|a quarter|all)/)[0].split(/, | and /).map(function (p) { return p.replace(/’s$/, ''); }), share = R.each || R.each_half || R.each_third || '';
		F.whose = { say: whose, people: people, each: share, word: people.length === 3 ? 'Each third' : people.length === 2 ? 'Each half' : 'All of it' };
		function owners(tail) { var p = people.map(function (n) { return n + '’s'; }); return (p.length > 1 ? p.slice(0, -1).join(', ') + ' and ' + p[p.length - 1] : p[0]) + (tail || ''); }

		function house() {
			var V = R.values || [{ iso: readDay(R.valued), n: num(R.value), what: 'Valuation' }], paid = R.bought ? R.bought.n : null, owed = loan ? num(loan.left) : null, word = R.pic === 'flat' ? 'loan' : 'mortgage';
			V.forEach(function (v, i) {
				var last = i === V.length - 1, was = v.what === 'Bought', up = paid != null ? v.n - paid : null, q = stop(was ? 'bought' : last ? 'val' : 'v' + i, v.iso, was ? 'Bought' : 'Valued', v.n, { kind: was ? 'bought' : 'value', put: paid });
				q.keys = was ? 'paid' : last ? (loan ? 'owed own' : 'own') : 'rose';
				q.line = was ? 'Bought for ' + q.say + (people.length > 1 ? ', ' + whose.split(', ').pop() : '') + '.' : 'Valued at ' + q.say + (last && loan ? '. ' + loan.left + ' of it is owed on the ' + word + (R.pic === 'flat' ? ' so far' : '') + ', and ' + R.equity.value + ' is yours.' : up ? ', ' + cash(Math.abs(up)) + (up > 0 ? ' more' : ' less') + ' than was paid.' : '.');
				if (last && loan) q.pairs = [['Yours', R.equity.value, 'own', false], ['Owed on it', loan.left, 'owed', true]]; else if (was || paid == null) q.pairs = [[was ? 'Price paid' : 'Its value', q.say, was ? 'in' : 'own', false]]; else q.pairs = [['Price paid', cash(paid), 'in', false]];
				if (up && !was) q.pairs.push([up > 0 ? 'Rose since it was bought' : 'Fell since it was bought', cash(Math.abs(up)), up > 0 ? 'up' : 'down', false]);
			});
			S.here = 'val'; S.shape = V.length > 1 || R.handover ? 'dated' : 'one';
			if (R.handover) {
				var iso = R.handover.split(' ')[1] + '-' + String(MON.indexOf(R.handover.slice(0, 3)) + 101).slice(1); S.end = D.month(iso);
				stop('key', iso, 'The keys', null, { kind: 'handover', done: false, note: 'expected, in ' + R.handover_in, keys: 'hand done', line: 'The keys are expected in ' + R.handover + '. What it will be worth then is not known.', pairs: [['Price with its charges', R.at_completion.value, 'in', false], ['Loan still to be drawn', loan.not_drawn, 'owed', true]] });
			}
			function only(id, n) { return each(function (q) { return q.n == null ? null : q.id === id ? n : null; }); }
			S.parts = loan ? [part('owed', 'Owed on it', 'owed', only('val', owed), true), part('own', 'Yours', 'own', only('val', own))] : [part('own', people.length > 1 ? 'Yours' : 'All of it ' + owners(), 'own', each(function (q) { return q.n; }))];
			if (loan && V.length > 1) S.parts.push(part('whole', 'Its value; what was owed then is not on record', 'whole', each(function (q) { return q.n == null || q.id === 'val' ? null : q.n; })));
			if (paid != null) S.grew = inAndMore('Price paid', 'Rose since');
			if (loan) { cell('owed', cap(word) + ' on it', loan.left, R.equity.loan_pct_of_value + ' of its value. ' + loan.whose, { link: 'Open the ' + word + '’s own page' }); cell('own', 'Yours', R.equity.value, R.equity.pct_of_value + ' of its value'); }
			if (R.gain) cell('rose', 'Gain on paper', R.gain.pct.charAt(0) + ' ' + R.gain.value, R.gain.pct.slice(2) + ' ' + R.gain.note);
			if (R.bought) cell('paid', 'Price paid', R.bought.value, R.bought.day, { edit: R.bought.edit }); else if (!loan) { cell('own', 'Whose', 'All ' + owners(), 'no loan on it is on record'); cell('paid', 'Price paid', 'Not on record', 'so its gain is not known', { none: 1 }); cell('val', 'Valued', bare(S.stops[0].iso), 'the one valuation on record'); }
			if (share) cell('half', F.whose.word, share, owners());
			if (loan && loan.sanctioned) cell('drawn', 'Drawn so far', loan.drawn_pct, 'of the ' + loan.sanctioned + ' agreed; ' + loan.not_drawn + ' to come');
			if (R.handover) { cell('hand', 'The keys', R.handover, 'expected, in ' + R.handover_in); cell('done', 'Price with charges', R.at_completion.value, 'when it is finished; not its value'); }
			if (R.line) notes.push({ title: 'Where the value came from', say: R.line });
		}

		function deposit() {
			var Q = R.quarters, put = R.put_in_n || num(R.put_in), ones = Q.map(function (q) { return q.added_n; }), done = Q.filter(function (q) { return q.done; }).length, still = num(R.value) === put && done > 0, nx = Q[done];
			S.shape = 'fixed'; stop('in', readDay(R.opened), 'Opened', put, { kind: 'opened', put: put, keys: 'in', line: R.put_in + ' was put in' + (R.term ? ' for ' + R.term : '') + ', at ' + rate(R.rate) + ' a year.', pairs: [['Put in', R.put_in, 'in', false], ['Interest', 'none yet', '', false]] });
			Q.forEach(function (q, i) {
				var last = i === Q.length - 1; stop(last ? 'end' : 'q' + i, q.iso, last ? 'It matures' : q.done ? 'Interest added' : 'Interest to come', q.n, { kind: last ? 'end' : 'interest', put: put, keys: last ? 'land' : q.done ? 'so' : i === done ? 'next' : 'left', added: q.added_n,
					line: last ? R.at_maturity + (q.done ? ' came back: ' : ' comes back: ') + R.put_in + ' and ' + R.earns_in_all + ' of interest.' : q.added + (q.done ? ' of interest was added, which makes ' : ' of interest will be added, to make ') + q.value + '.', pairs: [['Put in', R.put_in, 'in', false], ['Interest by then', cash(q.n - put), 'grew', false]] });
			});
			S.here = done ? done === Q.length ? 'end' : 'q' + (done - 1) : 'in'; S.end = S.stops[S.stops.length - 1].m;
			S.parts = [part('in', 'Put in', 'in', each(function () { return put; }))].concat(ones.map(function (n, i) { return Object.assign(part('i' + i, 'Interest of ' + bare(Q[i].iso), 'grew', each(function (_, k) { return k > i ? n : 0; })), { done: Q[i].done }); })); S.grew = inAndMore('Put in', 'Interest');
			cell('in', 'Put in', R.put_in, 'on ' + R.opened); cell('rate', 'Rate', rate(R.rate), R.rate_note, { edit: R.pic === 'fd3' }); cell('so', 'Interest so far', R.interest_so_far, still ? 'paid when it matures' : 'in its value today');
			if (nx) cell('next', 'Next interest', nx.added, 'on ' + nx.day); cell('land', 'It ends at', R.at_maturity, (R.at_maturity_alt ? R.at_maturity_alt + ' at today’s rate' : '')); if (R.days_left > 0) cell('left', 'Left to run', R.days_left.toLocaleString('en-GB') + ' days', 'to ' + R.matures);
			if (share) cell('half', F.whose.word, share, owners());
			hist = { title: 'Interest', aside: done + ' of ' + Q.length + ' are in', all: 'All ' + Q.length, sub: R.earns_in_all + ' in all, at ' + rate(R.rate) + ' ' + R.rate_note, rows: Q.map(function (q, i) { return { iso: q.iso, title: q.done ? 'Interest added' : 'Interest to come', say: q.added, note: 'makes ' + q.value, done: q.done, stop: i === Q.length - 1 ? 'end' : 'q' + i }; }) }; hist.few = hist.rows.filter(function (r) { return !r.done; });
			if (R.interest_so_far_note) notes.push({ title: 'Its value stays ' + R.value + ' until it matures', say: 'Interest was ' + R.interest_so_far_note.split(';')[0] + '. It is paid with the rest at the end.' });
		}

		function monthly() {
			var one = num(R.a_month), put = num(R.put_in), P = R.payouts, N = P.length; S.shape = 'fixed';
			stop('in', readDay(R.opened), 'Put in', put, { kind: 'opened', put: put, keys: 'back', line: R.put_in + ' was put in, to pay ' + R.a_month + ' a month until ' + D.sayMonth(D.month(readDay(R.matures))) + '.', pairs: [['Put in', R.put_in, 'in', false], ['Each month', R.a_month, 'grew', false]] });
			P.forEach(function (p, i) {
				var last = i === N - 1; flow(p.iso, one, 'out', last ? 'end' : 'p' + i); stop(last ? 'end' : 'p' + i, p.iso, last ? 'It matures' : 'Payout', put, { kind: last ? 'end' : 'payout', put: put, out: one * (i + 1), keys: last ? 'back' : i === R.paid_n ? 'next' : p.done ? 'paid' : 'come', line: last ? 'The last ' + R.a_month + ' is paid, and the ' + R.put_in + ' comes back.' : R.a_month + (p.done ? ' was paid out, ' : ' will be paid out, ') + 'number ' + (i + 1) + ' of ' + N + '.', pairs: [['Paid out by then', cash(one * (i + 1)), 'grew', false], [last ? 'Comes back' : 'Still in it', R.put_in, 'in', false]] });
			});
			S.here = R.paid_n ? 'p' + (R.paid_n - 1) : 'in'; S.end = S.stops[S.stops.length - 1].m; S.parts = [part('in', 'Put in', 'in', each(function () { return put; }))];
			cell('month', 'Each month', R.a_month, 'on the ' + R.on_the + ', ' + R.a_year + ' a year'); cell('paid', 'Paid out', R.paid, R.paid_n + ' of ' + R.of + ' payouts'); cell('next', 'Next payout', bare(readDay(R.next)), 'number ' + R.next_n + ' of ' + R.of); cell('come', 'Still to come', R.to_come, many(R.to_come_n, 'payout')); cell('back', 'Comes back', R.put_in, 'on ' + R.matures); cell('rate', 'Rate', rate(R.rate), 'a year, paid monthly', { edit: 1 });
			hist = { title: 'Payouts', aside: R.paid_n + ' of ' + R.of + ' are paid', all: 'All ' + N, sub: R.paid + ' paid, ' + R.to_come + ' to come: ' + R.in_all + ' in all', rows: P.map(function (p, i) { return { iso: p.iso, title: p.done ? 'Paid out' : 'To come', say: R.a_month, note: 'number ' + (i + 1), done: p.done, stop: i === N - 1 ? 'end' : 'p' + i }; }) }; hist.few = hist.rows.slice(R.paid_n);
		}

		function policy() {
			var one = num(R.premium), N = R.premiums_left || 0, i, left; S.shape = 'fixed'; S.here = 'val';
			stop('val', null, 'Today', num(R.value), { keys: 'worth', note: 'if it were given up today', line: 'It would pay ' + R.value + ' if it were given up today.', pairs: [['Surrender value', R.value, 'whole', false], ['Life cover', R.sum_assured, '', false]] });
			for (i = 0; i < N; i++) { left = one * (N - 1 - i); var iso = years(readDay(R.premium_next), i); flow(iso, one, 'in', 'p' + i); stop('p' + i, iso, 'Premium', null, { kind: 'premium', keys: 'pay left', line: R.premium + ' to pay, the ' + (NTH[i] || i + 1) + ' of ' + N + '. What it is worth then is not known.', pairs: [['To pay', R.premium, 'in', false], ['Left to pay after it', left ? cash(left) : 'nothing', '', false]] }); }
			stop('end', R.matures_iso, 'It matures', R.at_maturity_n, { kind: 'end', keys: 'land', line: 'It pays ' + R.at_maturity + ', and the cover ends.', pairs: [['It pays', R.at_maturity, 'whole', false], ['More than its value today', cash(R.at_maturity_n - num(R.value)), 'up', false]] }); S.end = S.stops[S.stops.length - 1].m;
			S.parts = [part('whole', 'Its value', 'whole', each(function (q) { return q.n; }))];
			cell('land', 'It pays', R.at_maturity, 'on ' + R.matures + ', ' + R.at_maturity_alt + ' at today’s rate'); cell('worth', 'If given up today', R.value, 'on the last statement'); cell('cover', 'Life cover', R.sum_assured, 'until it matures'); cell('pay', 'Premium', R.premium, 'next on ' + R.premium_next); cell('left', 'Still to pay', cash(one * N), many(N, 'premium') + ', one each year'); cell('years', 'Left to run', cap(R.years_left), 'to ' + D.sayMonth(S.end));
			hist = { title: 'Premiums', aside: N + ' still to pay', all: 'All ' + N, sub: cash(one * N) + ' still to pay before it matures', rows: S.flows.map(function (f, k) { return { iso: f.iso, title: 'Premium to pay', say: R.premium, note: 'the ' + (NTH[k] || k + 1) + ' of ' + N, done: false, stop: f.stop }; }) }; hist.few = hist.rows;
			notes.push({ title: 'The premiums already paid', say: 'What was paid before today, and when it began, is not on record. So no return is worked out.' });
		}

		function ppf() {
			var C = R.credits_left; S.shape = 'fixed'; S.here = 'val';
			stop('val', null, 'Today', num(R.value), { keys: 'in rate', note: 'today', line: R.value + ' is in it. What was put in, and when, is not on record.', pairs: [['In it today', R.value, 'whole', false]] });
			C.forEach(function (d, i) { var last = i === C.length - 1; stop(last ? 'end' : 'c' + i, readDay(d), last ? 'It opens' : 'Interest goes in', null, { kind: last ? 'end' : 'credit', keys: last ? 'open' : 'credits', line: (last ? 'The last interest goes in, and it opens.' : 'Interest goes in, the ' + (NTH[i] || i + 1) + ' of ' + C.length + '.') + ' The rate can change, so the amount is not known.', pairs: [['Interest', 'not known yet', '', false]] }); });
			S.end = S.stops[S.stops.length - 1].m; S.parts = [part('whole', 'In it today', 'whole', each(function (q) { return q.n; }))];
			cell('open', 'It opens', bare(R.matures_iso), 'in ' + R.years_left); cell('rate', 'Rate now', rate(R.rate), R.rate_note + '; it can change'); cell('credits', 'Interest goes in', COUNT[C.length] + ' more times', 'next on ' + C[0]); cell('in', 'Put in', 'Not on record', 'so its interest is not split out', { none: 1 });
			hist = { title: 'Interest days', aside: C.length + ' to come', all: 'All ' + C.length, sub: 'The rate can change each year, so no amount is shown', rows: C.map(function (d, i) { return { iso: readDay(d), title: 'Interest goes in', say: '', note: 'amount not known yet', done: false, stop: i === C.length - 1 ? 'end' : 'c' + i }; }) }; hist.few = hist.rows;
		}

		function over() {
			S.here = 'end'; stop('end', R.matures_iso, 'It matured', num(R.value), { kind: 'end', keys: 'since where', line: 'It matured at ' + R.value + '. Nobody has said where the money went.', pairs: [['It paid', R.value, 'whole', false]] }); S.end = S.stops[0].m; S.parts = [part('whole', 'What it came to', 'whole', [num(R.value)])];
			cell('since', 'It matured', bare(R.matures_iso), R.months_since + ' months ago'); cell('where', 'Where it went', 'Not said yet', 'say it, and this can close', { none: 1 }); cell('out', 'In the totals', 'Not counted', 'it matured before today');
			notes.push({ title: 'Not in the totals', say: R.kept_out });
		}

		function traded() {
			var put = R.put_in_n, on = readDay(R.close), n = num(R.value), g = n - put, unit = R.unit; S.shape = 'dated'; S.here = 'val';
			if (R.line) {
				R.line.slice(0, -1).forEach(function (p, i) { var q = stop('m' + i, p.iso, 'Paid in', p.n, { kind: 'balance', put: p.in_n, keys: 'in', line: 'Payment ' + (i + 1) + ' of ' + R.line.length + '. ' + cash(p.in_n) + ' was in, worth ' + cash(p.n) + '.' }); q.pairs = [['Put in', cash(p.in_n), 'in', false], gainPair(q)].filter(Boolean); });
				R.line.forEach(function (p, i) { flow(p.iso, p.in_n - (i ? R.line[i - 1].in_n : 0), 'in', i === R.line.length - 1 ? 'val' : 'm' + i); });
			} else { stop('in', readDay(R.bought), 'Bought', put, { kind: 'bought', put: put, keys: 'in', line: R.units + ' ' + unit + ' at ' + R.put_in_price + ' each on average.', pairs: [['Put in', R.put_in, 'in', false]] }); flow(readDay(R.bought), put, 'in', 'in'); }
			var q = stop('val', on, 'Priced', n, { kind: 'price', put: put, keys: 'units price rose', line: R.units + ' ' + unit + ' at ' + R.price + ' each make ' + R.value + '.' }); q.pairs = [['Put in', R.put_in, 'in', false], gainPair(q)].filter(Boolean); S.parts = S.grew = inAndMore('Put in', 'Gain');
			cell('units', cap(unit), R.units + ' ' + unit, R.account || 'in this fund'); cell('price', R.price_word === 'NAV' ? 'Price of one' : R.price_word, R.price, 'at ' + R.close, { raw: 1 }); cell('in', 'Put in', R.put_in, R.put_in_note || bare(readDay(R.bought)) + ', at ' + R.put_in_price + ' each'); cell('rose', g < 0 ? 'Loss' : 'Gain', R.gain.pct.charAt(0) + ' ' + R.gain.value, R.gain.pct.slice(2) + ' ' + R.gain.note); cell('xirr', 'Return', R.xirr[0].split(' ')[0], 'a year', { opens: 1 });
			if (R.line) { var nx = R.events[0]; cell('next', 'Next payment', nx.fig, 'on ' + nx.day); hist = { title: 'Payments', aside: R.put_in_note, all: 'All ' + R.line.length, sub: R.put_in + ' in, over ' + R.line.length + ' payments', rows: R.events.map(function (e) { var iso = readDay(e.day), f = S.flows.filter(function (x) { return x.iso === iso; })[0]; return { iso: iso, title: f ? 'Monthly payment' : 'Next payment', say: e.fig, note: f ? '' : e.by, done: !!f, stop: f ? f.stop : '' }; }) }; hist.few = hist.rows; }
		}

		function single() {
			var C = R.context, iso = readDay(R.as_of); S.here = 'val'; stop('val', iso, iso ? 'Balance' : 'Its value', num(R.value), { kind: iso ? 'balance' : 'value', keys: iso ? 'age' : 'from', note: iso ? '' : 'from ' + R.alt_note, line: iso ? R.value + ' was the balance on ' + R.as_of + ', ' + R.as_of_age + '. Nothing before or since is on record.' : R.value + ' comes from ' + R.alt_note + '. It is the only figure on record.', pairs: share ? people.map(function (p, i) { return [p + '’s half', share, i ? 'whole' : 'own', false]; }) : [['On record', R.value, 'whole', false]] });
			S.parts = [part('whole', iso ? 'The balance' : 'Its value', 'whole', [num(R.value)])];
			if (R.access) cell('access', 'Access', R.access, 'it can be spent today'); if (iso) cell('age', 'Balance of', bare(iso), R.as_of_age, { edit: R.value_editable, fix: 'Balance', was: R.value });
			if (C) cell('share', 'Its share', C.this_pct, 'of ' + (iso ? 'the cash to use now' : C.what) + ', ' + C.value + ' in ' + C.accounts + (iso ? ' accounts' : ' records')); if (C) notes.push({ title: C.rest + ' is in the other ' + (COUNT[C.accounts - 1] || C.accounts - 1).toString().toLowerCase(), say: 'With the ' + (C.this || R.value) + ' here it makes ' + C.value + ', ' + (iso ? C.what : 'everything in ' + C.what.replace(/^everything in /, '')) + '.' }); if (share) cell('half', F.whose.word, share, owners()); if (!iso) { cell('in', 'Put in', 'Not on record', 'so its gain is not known', { none: 1 }); cell('from', 'Figure from', 'A statement', R.alt_note.replace('the ', 'its ')); }
		}

		function account() {
			var C = section('curve'), T = {}, L = section('ledger'), P = C.points, H = L.payments.history; section('returns').cells.forEach(function (c) { T[c.id] = c; }); S.shape = 'dated'; S.here = 'val';
			P.forEach(function (p, i) { var last = i === P.length - 1, q = stop(last ? 'val' : 'b' + i, p.day, 'Balance', +p.balance.amount, { kind: 'balance', put: +p.moneyIn.amount, keys: last ? 'in rose' : 'in' }), g = p.gain; q.pairs = [[C.putLabel, cash(q.put), 'in', false], gainPair(q)].filter(Boolean); q.line = cash(q.put) + ' was in' + (q.n === q.put ? '.' : ', so it had ' + (g.up ? 'gained ' : 'lost ') + cash(Math.abs(q.n - q.put)) + (g.pct ? ', ' + g.pct.replace(/^[−-]/, '') : '') + '.'); if (last) q.line = q.line.replace('was in', 'is in').replace('had', 'has'); });
			H.years.forEach(function (y) { y.rows.forEach(function (r) { flow(r.edits.day.current, +r.fig.amount, r.way); }); }); S.flows.sort(function (a, b) { return a.iso < b.iso ? -1 : 1; }); S.parts = S.grew = inAndMore('Money in, less what came out', 'Growth');
			S.flows.forEach(function (f) { var q = S.stops.filter(function (s) { return s.iso >= f.iso; })[0]; f.stop = q ? q.id : 'val'; });
			cell('in', 'Put in', fig(T.put_in.fig), 'in ' + bits(T.put_in.note)); cell('out', 'Taken out', T.taken_out.fig ? fig(T.taken_out.fig) : 'Nothing', bits(T.taken_out.note)); cell('rose', T.gain.label, fig(T.gain.fig), T.gain.pct + ' ' + bits(T.gain.note)); cell('xirr', 'Return', T.xirr.text, bits(T.xirr.note), { opens: 1 }); cell('first', 'First payment', bare(readDay(T.first.text)), bits(T.first.note)); cell('last', 'Last payment', bare(readDay(T.last.text)), bits(T.last.note));
			var B = L.balances.rows; events = B.map(function (r, i) { return { iso: r.edits.day.current, title: 'Balance', say: fig(r.fig), note: bits(r.note), gain: r.gain, stop: i ? 'b' + (P.length - 1 - i) : 'val', edit: r.edits.amount.label }; }); events.title = 'Balances'; events.sub = B.length + ' on record, newest first';
			hist = { title: 'Payments', aside: T.put_in.note[0].text + ' in', all: H.open.replace('Show all', 'All').replace(' payments', ''), sub: bits(H.sub), rows: [], runs: L.payments.runs.map(function (r) { return { title: bits(r.title), say: fig(r.fig), note: bits(r.note), way: r.way }; }) };
			H.years.forEach(function (y) { (hist.said = hist.said || {})[y.label] = bits(y.said); y.rows.forEach(function (r) { hist.rows.push({ iso: r.edits.day.current, title: r.what, say: fig(r.fig), note: '', way: r.way, done: true, edit: r.edits.amount.label }); }); }); hist.few = hist.rows; notes.push({ title: 'Between two balances', say: 'Only the ' + P.length + ' balances are on record. What it was worth on the days between them is not known.' });
		}

		function pension() {
			var G = section('grew'), all = G.ranges.slice().sort(function (a, b) { return b.points.length - a.points.length; })[0], P = all.points, first = +P[0].fig.amount, det = {}; section('details').rows.forEach(function (r) { det[r.id] = r; }); S.shape = 'dated'; S.here = 'val';
			P.forEach(function (p, i) { var last = i === P.length - 1, n = +p.fig.amount, up = n - first; stop(last ? 'val' : 'm' + i, p.day, 'Value', n, { kind: 'balance', keys: last ? 'y1 y5' : 'y5', line: last ? 'It was worth ' + cash(n) + '. How much of it was paid in is not on record.' : 'It was worth ' + cash(n) + ', ' + p.note.replace(/^that day, /, '') + '.', pairs: i ? [['More than the first on record', cash(up), 'up', false], ['Paid in', 'not on record', '', false]] : [['The first on record', cash(n), 'whole', false]] }); });
			S.parts = [part('whole', 'Its value; what was paid in is not on record', 'whole', each(function (q) { return q.n; }))]; function r(id) { return G.ranges.filter(function (x) { return x.id === id; })[0]; }
			[['1y', 'y1'], ['5y', 'y5']].forEach(function (k) { var g = r(k[0]); if (g) cell(k[1], g.over, fig(g.change) + ' ' + g.word, 'from ' + fig(g.points[0].fig) + ' in ' + D.sayMonth(D.month(g.points[0].day))); });
			if (det.unlocks_at) cell('open', 'It opens', 'At ' + det.unlocks_at.value, 'nothing can be taken before then'); if (det.projected_income) cell('later', 'It may pay', fig(det.projected_income.fig), det.projected_income.note); cell('in', 'Paid in', 'Not on record', 'so its growth is not split out', { none: 1 });
			events = P.slice().reverse().map(function (p, i) { return { iso: p.day, title: 'Value', say: fig(p.fig), note: p.note.replace(/^that day(, )?/, ''), stop: i ? 'm' + (P.length - 1 - i) : 'val' }; }); events.title = 'Values'; events.sub = P.length + ' on record, newest first'; notes.push({ title: 'Paid in is not on record', say: bits(G.ranges[G.ranges.length - 1].foot.slice(1)).trim() });
		}

		({ home: house, flat: house, deposit: deposit, fd3: deposit, mis: monthly, policy: policy, ppf: ppf, matured: over, shares: traded, fund: traded, savings: single, bare: single, account: account, pension: pension }[R.pic] || single)();
		S.first = Math.min.apply(null, S.stops.concat(S.flows).map(function (q) { return q.m; }));

		/* the events of a record that lists its own. What repeats (a payout, a payment) is one line here; each has its own under F.history */
		if (!events.length) {
			var seen = {}; (R.events || []).forEach(function (e) {
				var iso = readDay(e.day), pay = /^(Payout|SIP)$/.test(e.title), at = e.f && iso <= TODAY && F_has(e.f) ? e.f : S.stops.filter(function (s) { return s.iso === iso; }).map(function (s) { return s.id; })[0] || '', same = pay && seen[e.title];
				if (same) { same.k++; same.from = iso; return; } var row = { iso: iso, title: e.title.replace('Next SIP', 'Next payment').replace('Valuation', 'Valued'), say: e.fig, note: e.by, stop: at, next: iso > TODAY }; if (pay) { seen[e.title] = row; row.k = 1; row.from = iso; row.one = e.fig; } events.push(row);
			});
			if (R.pic === 'mis') events.unshift({ iso: readDay(R.next), title: 'Next payout', say: R.a_month, note: 'number ' + R.next_n + ' of ' + R.of, stop: 'p' + R.paid_n, next: true });
			events.forEach(function (r) { if (!r.k) return; var out = r.title === 'Payout'; if (r.k > 1) { r.title = r.k + (out ? ' payouts' : ' payments'); r.say = cash(num(r.one) * r.k); r.note = bare(r.from) + ' to ' + bare(r.iso) + ', ' + r.one + ' each'; } else r.title = out ? 'Payout' : 'Payment'; }); events.title = 'Events'; events.sub = 'Newest first';
		}
		function F_has(id) { return S.stops.some(function (s) { return s.id === id; }); }
		(R.notes || []).forEach(function (n) { notes.push({ title: n[0], say: n[1] + '. ' + n[2] }); });
		var ASK = (R.asks || []).slice(); if (R.pic === 'savings') ASK.push(['Say today’s balance', 'Then it shows how it has changed.']);

		/* ---------- a stop, and the one after it ---------- */
		F.stop = function (id) { return S.stops.filter(function (q) { return q.id === (id || S.here); })[0] || null; };
		F.at = function (id) { var q = F.stop(id) || F.stop(S.here); return { id: q.id, name: q.title, say: q.say || 'Not known yet', n: q.n, note: q.note, line: q.line, day: q.day, short: q.short, done: q.done, pairs: q.pairs, keys: q.keys }; };
		F.next = function (id, by) { var i = S.stops.findIndex(function (q) { return q.id === (id || S.here); }) + by; return S.stops[i] ? S.stops[i].id : null; };

		/* ---------- the colour: the record's field, and a tone for each part of its value ---------- */
		F.field = function (n) { D.field(n, tone, 0); n.classList.add('fx-tone'); return n; }; F.field(D.rec);
		function pop(title, sub, body, from) { var o = D.pop(title, sub, body, from, tone, 0); o.node.classList.add('fx-tone', 'fx-pop'); return o; }
		F.pop = pop;

		/* ---------- the head ---------- */
		var leads = [], shown = null;
		var FROM = R.valued ? 'valued ' + R.valued : R.as_of ? 'on ' + R.as_of : R.alt_note === undefined ? 'the principal, from the kept slip' : R.alt_note;
		F.from = FROM;
		var TAG = { liquid: ['Liquid', 'Cash now. It can be spent today.', 'drop'], marketable: ['Can be sold', 'Sold on a market, and cash in a few days, at that day’s price.', 'sold'], fixed_term: ['Fixed term', 'Pays on a date already agreed. Taking it early usually costs some of the interest.', 'calendar'], locked_in: ['Locked in', 'Cannot be taken before a date or an age.', 'lock'], illiquid: ['Illiquid', 'No date. It has to be sold, which can take months.', 'stone'], immovable: ['Immovable', 'A building or land. It stays where it is.', 'ground'], movable: ['Movable', 'Not a building or land.', 'box'] };
		var MORE = { drop: ['M12 3c3.600 4.200 6 7.200 6 10.500a6 6 0 0 1-12 0C6 10.200 8.400 7.200 12 3z'], sold: ['M3 9h15l-3-3', 'M21 15H6l3 3'], calendar: ['M8 2v3', 'M16 2v3', 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z', 'M3 9h18'], lock: ['M5 11h14v10H5z', 'M8 11V7a4 4 0 0 1 8 0v4'], stone: ['M5.400 20 5 11.400 8.200 5.600l5.200-2.400 5 4.600.6 12.200z', 'M8.200 5.600l3.200 5.200 7-3'], ground: ['M6 17V4h12v13', 'M2 17h20', 'M10 8h4', 'M10 12h4', 'M6 21h12'], box: ['M4 8l8-5 8 5v9l-8 5-8-5z', 'M4 8l8 5 8-5', 'M12 13v9'], clock: ['M12 6v6l4 2', 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z'], build: ['M3 21h18', 'M6 21V8h9', 'M15 21V3', 'M10 8V4h11', 'M19 4v5'], key: ['M14 10a5 5 0 1 0-3 3l2 0v2h2v2h3v-3z'], coins: ['M12 3v14', 'm6 11 6 6 6-6', 'M5 21h14'], copy: ['M9 9h11v11H9z', 'M5 15H4V4h11v1'], chat: ['M7.900 20A9 9 0 1 0 4 16.100L2 22z'], file: ['M6 2h8l5 5v15H6z', 'M14 2v6h5', 'M9 13h7', 'M9 17h5'] };
		function icon(name, cls) { return MORE[name] ? D.sv('svg', { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', 'class': 'p-ic ' + (cls || '') }, MORE[name].map(function (d) { return D.sv('path', { d: d }); })) : D.icon(name, cls); }
		F.icon = icon;
		function tag(k) { var t = TAG[R.tags[k]], w = R.tags.when, more = k === 'liquidity' && w ? w === 'matured' ? ', matured' : (R.tags[k] === 'locked_in' ? ' until ' : ' to ') + (/^\d+$/.test(w) ? w : D.sayMonth(D.month(readDay(w)))) : ''; if (!t) return null; return el('button', 'fx-tag', [icon(t[2], 's'), el('span', '', t[0] + more)], { type: 'button', 'data-tag': k, 'aria-haspopup': 'dialog', go: function (e) { pop(t[0], null, el('p', 'p-say', t[1] + (w && k === 'liquidity' && /\d{4}/.test(w) ? ' This one is agreed to ' + w + '.' : '')), e.currentTarget); } }); }
		F.lead = function (o) {
			o = o || {}; var n = live('fx-lead', function (n) {
				var second = R.alt || (A && A.alt ? fig(A.alt) : ''), say = el('b', 'fx-fig', R.value), alt = el('span', 'fx-alt', second), note = el('span', 'fx-from', FROM); n.fig = say; n.alt = alt; n.note = note;
				n.appendChild(el('p', 'fx-over', R.over)); if (!o.plain) n.appendChild(el(o.tag || 'h2', 'fx-title', R.title)); var ed = R.value_editable ? 'Balance' : A && A.valueEdit ? A.valueEdit.label : ''; n.appendChild(el('div', 'fx-figs', [say, ed ? D.pencil(ed, R.value) : null, el('span', 'fx-by', [second ? alt : null, note])]));
				n.appendChild(el('div', 'fx-tags', [tag('liquidity'), tag('nature')].concat(chips.map(function (c) { return el('span', 'fx-chip', [c[1] ? icon(c[1], 's') : null, el('span', '', c[0])]); })))); if (share) n.appendChild(el('div', 'fx-who', people.map(function (p) { return el('span', '', [el('i', '', p.charAt(0), { 'aria-hidden': 'true' }), el('span', '', p), el('b', '', share)]); })));
				if (shown) put(n, shown.say, shown.note, true);
			}); leads = leads.filter(function (x) { return x.isConnected || x === n; }).concat(n); return n;
		};
		function put(n, say, note, other) { if (!n.fig) return; words(D.empty(n.fig), say); words(D.empty(n.note), note || ''); n.alt.hidden = !!other; n.classList.toggle('is-other', !!other); }
		/* the figure rolls from what it shows to where it goes; while amounts are hidden nothing rolls */
		var at = num(R.value);
		function roll(n, say, note, other) { var was = at; if (n != null) at = n; shown = other ? { say: say, note: note } : null; leads.forEach(function (x) { put(x, say, note, other); if (n != null && was !== n && !D.hidden && x.fig) K.roll(x.fig, was, n, cash, 420); }); }
		F.figure = function (id) { var q = id && id !== S.here ? F.stop(id) : null; if (!q) roll(num(R.value), R.value, FROM, false); else roll(q.n, q.say || 'Not known yet', (q.done ? '' : 'to come, ') + (q.day ? 'on ' + q.day : q.note), true); };
		F.figure.to = function (n, note) { roll(n, cash(n), note || 'What if', true); };

		/* ---------- the strip, and what is lit ---------- */
		F.cells = strip;
		F.strip = function () {
			return live('fx-strip', function (n) {
				var g = n.appendChild(el('div', 'fx-cells')), N = strip.length; strip.forEach(function (r, i) {
					var up = /^[▲▼] /.test(r.say), say = up ? r.say.slice(2) : r.say, face = el('button', 'fx-cell', [el('span', 'l', r.label), el('b', r.none ? 'none' : '', [up ? el('i', 'fx-ar', r.say.charAt(0) === '▲' ? '▲' : '▼', { 'aria-hidden': 'true' }) : null, say], { raw: r.raw }), r.note ? el('span', 's', r.note) : null], { type: 'button', 'data-key': r.key, 'aria-pressed': 'false', go: function () { tell('press', r.key); } });
					g.appendChild(el('div', 'fx-box' + (r.edit || r.opens || r.link ? ' has' : ''), [face, r.edit ? D.pencil(r.fix || r.label, r.was || r.say) : r.opens ? el('button', 'p-pen', D.icon('info'), { type: 'button', 'aria-label': 'How the yearly return is worked out', 'aria-haspopup': 'dialog', go: function (e) { working(e.currentTarget); } }) : r.link ? el('a', 'p-pen', D.icon('right'), { href: '#', 'aria-label': r.link }) : null], { 'data-keys': r.key, css: '--w:' + span(i, N, 6) + ';--d:' + span(i, N, 4) + ';--s:' + span(i, N, 2) }));
				});
			}, { role: 'group', 'aria-label': 'The figures of ' + R.title });
		};
		/* whole rows: n cells, no more than k in a row; a cell's part of 60, the shorter rows first and their cells wider */
		function span(i, n, k) { var rows = Math.ceil(n / k), low = Math.floor(n / rows), long = n - low * rows, short = (rows - long) * low; return 60 / (i < short ? low : low + 1); }
		function ring(only) { var on = lit ? lit.split(' ') : []; (only ? [only] : lives).forEach(function (n) { K.$$('[data-key]', n).forEach(function (c) { var y = on.indexOf(c.dataset.key) >= 0; c.setAttribute('aria-pressed', y); c.classList.toggle('on', y); }); K.$$('[data-stop]', n).forEach(function (c) { var y = !!c.dataset.stop && on.indexOf(c.dataset.stop) >= 0; c.classList.toggle('on', y); if (c.matches('button')) c.setAttribute('aria-pressed', y); }); }); }
		F.light = function (keys) { lit = keys || ''; ring(); };

		/* ---------- lists: events, payments ---------- */
		function row(r, o) {
			var go = r.stop && !(o && o.still), kids = [r.iso ? D.leaf(MON[+r.iso.slice(5, 7) - 1] + ' ' + +r.iso.slice(8, 10) + ' ' + r.iso.slice(0, 4), null) : el('span', 'fx-way', icon(r.way === 'out' ? 'up' : 'down'))], g = r.gain;
			var leaf = r.iso ? el('span', 'fx-leaf' + (r.done === false || r.next ? ' next' : ''), [el('i', '', MON[+r.iso.slice(5, 7) - 1]), el('b', '', String(+r.iso.slice(8, 10)))], { 'aria-hidden': 'true' }) : kids[0];
			var t = el('span', 'fx-t', [el('span', 'nm', [r.title, r.say ? el('b', '', r.say) : null]), el('span', 'nt', [(r.iso ? sayDay(r.iso) : '') + (r.iso && r.note ? ' · ' : '') + (r.note || ''), g && g.fig ? el('span', 'g ' + (g.up ? 'up' : 'down'), ' · ' + fig(g.fig)) : null])]);
			return el('li', '', el(go ? 'button' : 'div', 'fx-row', [leaf, t], go ? { type: 'button', 'data-stop': r.stop, 'aria-pressed': 'false', go: function () { if (o && o.shut) D.shut(); tell('stop', r.stop); } } : { 'data-stop': r.stop || null }));
		}
		function head(title, aside, all, go) { return el('header', 'fx-hd', [el('h3', '', title), aside ? el('span', 'as', aside) : null, all ? el('button', 'fx-all', [el('span', '', all), D.icon('right')], { type: 'button', 'aria-haspopup': 'dialog', 'aria-label': all + ' ' + title.toLowerCase(), go: go }) : null]); }
		/* every one of them, by year, in the pop-up that scrolls */
		function book(title, sub, rows, said, from) {
			var by = [], box = el('div', 'fx-book'), jump; rows.forEach(function (r) { var y = r.iso.slice(0, 4), g = by.filter(function (b) { return b.y === y; })[0]; if (!g) by.push(g = { y: y, rows: [] }); g.rows.push(r); });
			if (by.length > 1) { jump = el('div', 'fx-jump', by.map(function (g) { return el('button', '', g.y, { type: 'button', go: function () { g.node.scrollIntoView({ block: 'start', behavior: K.reduced() ? 'auto' : 'smooth' }); g.node.focus({ preventScroll: true }); } }); }), { role: 'group', 'aria-label': 'Go to a year' }); box.appendChild(jump); }
			by.forEach(function (g) { g.node = el('section', 'fx-year', [el('h3', '', [g.y, el('span', '', said && said[g.y] || many(g.rows.length, 'entry', 'entries'))]), el('ul', 'fx-list', g.rows.map(function (r) { return row(r, { shut: true }); }))], { tabindex: '-1', 'aria-label': g.y }); box.appendChild(g.node); });
			pop(title, sub, box, from);
		}
		F.events = function (few) {
			return live('fx-events', function (n) {
				var show = events.slice(0, few || 4), rest = events.length > show.length; n.appendChild(head(events.title, null, rest ? 'All ' + events.length : '', function (e) { book(events.title, events.sub, events, null, e.currentTarget); }));
				n.appendChild(show.length ? el('ul', 'fx-list', show.map(function (r) { return row(r); })) : el('p', 'fx-none', 'Nothing has happened on it yet that MyPaisa was told of.'));
			}, { role: 'group', 'aria-label': events.title });
		};
		F.history = function (few) {
			return hist && live('fx-hist', function (n) {
				var show = (hist.runs || hist.few).slice(0, few || 3), rest = hist.rows.length > show.length || hist.runs; n.appendChild(head(hist.title, hist.aside, rest ? hist.all : '', function (e) { book(hist.title, hist.sub, hist.rows, hist.said, e.currentTarget); })); n.appendChild(el('ul', 'fx-list', show.map(function (r) { return row(r); })));
			}, { role: 'group', 'aria-label': hist.title });
		};

		/* ---------- what is inside ---------- */
		F.parts = section('inside') ? section('inside').rows.map(function (r) { return { name: r.name, say: fig(r.fig), n: +r.fig.amount, share: r.share, pct: r.shareText }; }) : [];
		F.inside = function () {
			var I = section('inside'); return I ? live('fx-in', function (n) {
				n.appendChild(head(I.title, I.aside)); n.appendChild(el('div', 'fx-bar', F.parts.map(function (p, i) { return el('i', 'i' + i % 4, null, { css: 'flex:' + (D.hidden ? 1 : p.share.toFixed(4)) + ' 1 0' }); }), { 'aria-hidden': 'true', 'data-drawn': '1' }));
				n.appendChild(el('ul', 'fx-inl', F.parts.map(function (p, i) { return el('li', '', [el('i', 'i' + i % 4, null, { 'aria-hidden': 'true' }), el('span', 'nm', p.name), el('b', '', p.say), el('span', 'nt', p.pct)]); })));
			}, { role: 'group', 'aria-label': I.title }) : null;
		};

		/* ---------- how it grew: one stretch of time at a time ---------- */
		var SP = [], NAME = { '1m': '1 month', '3m': '3 months', '6m': '6 months', '1y': '1 year', '3y': '3 years', '5y': '5 years', tax: 'Tax year' };
		(A ? (section('curve') || section('grew')).ranges : []).forEach(function (g) { if (!g.said) return; var c = g.change || g.said.filter(function (p) { return p.fig; }).pop().fig; SP.push({ id: g.id, name: NAME[g.id] || g.label, say: (g.change ? '▲ ' : '') + fig(c), note: bits(g.said), from: g.from || g.points[0].day, to: g.to || g.points[g.points.length - 1].day }); });
		F.spans = SP; var chosen = SP.length ? SP.filter(function (g) { return g.id === '1y'; })[0] || SP[0] : null;
		F.grown = function () {
			if (!SP.length) return null; return live('fx-grown', function (n) {
				var say = el('p', 'fx-rt', null, { 'aria-live': 'polite' }), tabs = SP.map(function (g) { return el('button', '', g.name, { type: 'button', 'aria-pressed': 'false', go: function () { show(g); tell('span', g); } }); });
				function show(g) { chosen = g; D.empty(say); var up = g.say.charAt(0) === '▲'; say.appendChild(el('b', up ? 'up' : 'down', [el('i', 'fx-ar', up ? '▲' : '▼', { 'aria-hidden': 'true' }), g.say.slice(2)])); say.appendChild(el('span', 'nt', g.note)); SP.forEach(function (x, i) { tabs[i].setAttribute('aria-pressed', x === g); }); }
				n.appendChild(head('How it grew')); n.appendChild(el('div', 'fx-seg', tabs, { role: 'group', 'aria-label': 'Over how long' })); n.appendChild(say); show(chosen);
			}, { role: 'group', 'aria-label': 'How it grew' });
		};

		/* ---------- the yearly return, and its working over the page ---------- */
		var X = A ? A.xirr || (section('returns') && section('returns').cells.filter(function (c) { return c.id === 'xirr'; })[0]) : null, WK = X && (X.working || X.chip && X.chip.working);
		function working(from) {
			var b = el('div', 'fx-work'), wrote = function (t) { return el('p', 'p-say', t); };
			if (!WK) { b.appendChild(wrote(R.xirr[1])); if (S.grew) b.appendChild(sums([['Paid in', R.put_in, S.flows.length > 1 ? many(S.flows.length, 'payment') : 'on ' + sayDay(S.flows[0].iso), 'in'], ['Taken out', 'Nothing', '', ''], ['Worth now', R.value, 'on ' + F.stop('val').day, 'own'], ['The rate that makes them meet', R.xirr[0], '', 'grew']])); return pop(R.xirr[0], 'The yearly return', b, from); }
			if (WK.intro) { b.appendChild(wrote(WK.intro)); if (WK.offer) b.appendChild(el('button', 'fx-ask', [icon('chat'), el('span', '', [el('b', '', WK.offer.label), el('span', '', WK.offer.note)]), D.icon('right')], { type: 'button', go: function (e) { chat(WK.offer.ask, e.currentTarget); } })); return pop(WK.title, null, b, from); }
			b.appendChild(wrote(bits(WK.lead))); var P = WK.payments; b.appendChild(sums([['Paid in', hist ? bits([A.trail.steps[0]]) : '', '', 'in']].slice(1)));
			WK.steps.forEach(function (s, i) {
				var c = el('section', 'fx-step', [el('h3', '', [el('i', '', String(i + 1), { 'aria-hidden': 'true' }), s.title])]); if (s.formula) c.appendChild(el('p', 'fx-eq', [el('b', '', s.formula.worth), ' = payment × (1 + rate)', el('sup', '', 'years')])); if (s.text.length) c.appendChild(wrote(bits(s.text)));
				(s.examples || []).forEach(function (x) { c.appendChild(el('div', 'fx-ex', [el('p', 'h', [el('b', '', x.name), ' · ' + x.on]), el('p', 'fx-eq', [fig(x.paid), ' × ', el('span', '', '(1 + ' + x.rate + ')', { raw: 1 }), el('sup', '', x.years), ' = ', el('b', '', fig(x.worth))]), el('p', 'nt', x.counted + ' = ' + x.years + ' years, in which it grows ' + x.growth + ' times' + (x.change ? ', by ' + fig(x.change) : '')), x.note ? el('p', 'nt', x.note) : null])); });
				if (s.tries) c.appendChild(el('ul', 'fx-tries', s.tries.map(function (t) { return el('li', t.fits ? 'fits' : '', [el('b', '', t.rate), el('span', 'tb', el('i', '', null, { css: 'transform:scaleX(' + (D.hidden ? 1 : parseFloat(t.bar) / 100) + ')' })), el('span', '', [fig(t.fig), el('span', 'nt', ' ' + (D.hidden && t.hidden ? t.hidden : bits(t.note)))])]); }))); b.appendChild(c);
			});
			if (P) { var tab = el('details', 'fx-check', [el('summary', '', [el('span', '', P.label), D.icon('down')]), el('table', '', [el('thead', '', el('tr', '', P.heads.map(function (h) { return el('th', '', h, { scope: 'col' }); }))), el('tbody', '', P.rows.map(function (r) { return el('tr', r.way, [el('td', '', r.day.replace(/^\w{3} /, '')), el('td', '', (r.way === 'out' ? '−' : '') + fig(r.paid)), el('td', '', r.span), el('td', '', fig(r.worth))]); })), el('tfoot', '', el('tr', '', [el('td', '', P.total.label), el('td', '', fig(P.total.paid)), el('td', '', ''), el('td', '', fig(P.total.worth))]))])]); b.appendChild(tab); }
			if (WK.note) b.appendChild(el('p', 'nt', WK.note)); pop(WK.title, null, b, from);
		}
		function sums(rows) { return el('dl', 'fx-sums', rows.filter(function (r) { return r[1]; }).map(function (r) { return el('div', r[3], [el('dt', '', r[0]), el('dd', '', r[1]), r[2] ? el('dd', 'nt', r[2]) : null]); })); }
		F.working = working;
		F.returns = function () {
			var rate_ = R.xirr ? R.xirr[0] : X ? X.text + (X.working ? '' : ' a year') : ''; if (!rate_) return null;
			return live('fx-ret', function (n) { n.appendChild(el('div', 'fx-rt', [el('b', X && X.working ? 'none' : '', R.pic === 'ppf' ? rate(rate_) : rate_), el('p', '', R.xirr ? R.xirr[1] : WK.intro || 'What a year has earned, counting the days each payment was in.')])); if (R.pic !== 'ppf') n.appendChild(el('button', 'fx-btn', [D.icon('sum'), el('span', '', 'How it is worked out')], { type: 'button', 'aria-haspopup': 'dialog', go: function (e) { working(e.currentTarget); } })); }, { role: 'group', 'aria-label': 'The yearly return' });
		};

		/* ---------- What if: over the record's own stops ---------- */
		var W = R.what_if || (A && A.trail && A.trail.whatIf), tried = null;
		if (W) W = { label: W.label, at: W.at, real: W.real, stops: W.stops.map(tryStop) };
		function tryStop(s, i) {
			var say = s.say.fig ? fig(s.say.fig) : s.say.text || s.say, outs = s.outs.map(function (o) { return o.label ? [o.label, o.fig ? fig(o.fig) : o.text, o.up == null ? '' : o.up ? 'up' : 'down'] : [o[0], o[1], o[2] || '']; }), q = { say: /%$/.test(say) ? rate(say) : say, own: i === (R.what_if || A.trail.whatIf).at, outs: outs, id: S.here, later: '', n: null, all: null, parts: null }, base = S.stops.map(function (p) { return p.n; });
			if (s.end_n != null) { var put = R.put_in_n || num(R.put_in), Q = R.quarters.length, end = function (k) { return Math.round(put * Math.pow(1 + s.n / 400, k)); }; q.id = 'end'; q.n = s.end_n; q.all = S.stops.map(function (_, k) { return k === Q ? s.end_n : q.own ? base[k] : end(k); }); q.parts = S.parts.map(function (p, j) { return { id: p.id, v: S.stops.map(function (_, k) { return j ? k >= j ? q.all[j] - q.all[j - 1] : 0 : put; }) }; }); return q; }
			if (s.now) q.n = +s.now.amount; else if (R.pic === 'shares' || R.pic === 'fund') q.n = num(outs[0][1]); else if (A) { q.n = num(outs[0][1]); q.later = outs[0][0]; q.id = ''; return q; } else q.n = s.n;
			q.all = base.map(function (n, k) { return S.stops[k].id === 'val' ? q.n : n; }); q.parts = S.parts.map(function (p) { return { id: p.id, v: p.v.map(function (v, k) { if (S.stops[k].id !== 'val') return v; if (p.id === 'owed') return Math.min(num(loan.left), q.n); if (p.id === 'own') return Math.max(0, q.n - (loan ? num(loan.left) : 0)); if (p.id === 'in') return Math.min(S.stops[k].put, q.n); if (p.id === 'grew') return Math.max(0, q.n - S.stops[k].put); return v == null ? v : q.n; }) }; }); return q;
		}
		F.tries = W || null;
		F.whatif = function (go) {
			if (!W) return null; var here = W.at;
			return live('fx-what', function (n) {
				var say = el('b', ''), outs = el('div', 'fx-outs', null, { 'aria-live': 'polite' }), back = el('button', 'fx-btn small', [D.icon('today'), el('span', '', W.real ? ['Back', el('span', 'wide', ' to the record')] : 'Again')], { type: 'button', 'aria-label': W.real ? 'Back to the record' : 'Start again', go: function () { bar.set(W.at); set(W.at); bar.focus({ preventScroll: true }); } });
				var bar = D.slider({ max: W.stops.length - 1, marks: [{ at: W.at, tone: tone }], label: 'What if: ' + W.label.toLowerCase(), say: function (v) { return W.stops[Math.round(v)].say; }, on: function (v) { set(Math.round(v)); } });
				function set(i, quiet) { here = i; var s = W.stops[i], off = i !== W.at; words(D.empty(say), s.say); D.empty(outs); s.outs.forEach(function (o) { outs.appendChild(el('span', 'o', [el('span', 'l', o[0]), el('b', o[2], [o[2] ? el('i', 'fx-ar', o[2] === 'up' ? '▲' : '▼', { 'aria-hidden': 'true' }) : null, o[1]])])); }); back.classList.toggle('off', !off); back.toggleAttribute('inert', !off); n.classList.toggle('is-off', off); if (!quiet && go) go(off || !W.real ? s : null); }
				n.appendChild(el('p', 'fx-wh', [W.label + ' ', say])); n.appendChild(bar); n.appendChild(outs); n.appendChild(el('div', 'fx-wf', [el('p', 'nt', 'Only to look at. It is not a forecast, and nothing is saved.'), back])); bar.set(here); set(here, true);
			}, { role: 'group', 'aria-label': 'What if' });
		};

		/* ---------- notes, details, files, actions ---------- */
		F.notes = function () {
			if (!notes.length && !ASK.length) return null; return live('fx-notes', function (n) {
				ASK.forEach(function (a) { n.appendChild(el('button', 'fx-ask', [icon('chat'), el('span', '', [el('b', '', a[0]), el('span', '', a[1])]), D.icon('right')], { type: 'button', go: function (e) { chat(a[0], e.currentTarget); } })); });
				notes.forEach(function (a) { n.appendChild(el('div', 'fx-note', [D.icon('info'), el('div', '', [el('b', '', a.title), el('p', '', a.say)])])); });
			}, { role: 'group', 'aria-label': 'Notes' });
		};
		/* the details in one form: { label, say, edit, copy, none } */
		var DET = section('details') ? section('details').rows.map(function (r) { return { label: r.label, say: r.fig ? fig(r.fig) : r.value, note: r.note || '', edit: !!r.edit, copy: !!r.private, none: !!r.blank, rate: r.id === 'charge_pct' }; }) : (R.details_on_record || []).map(function (r) { return { label: r[0], say: r[1], edit: /edit/.test(r[2]), copy: /copy/.test(r[2]), open: /file/.test(r[2]) && r[0] === 'Read from', slip: /1 file/.test(r[2]), rate: r[0] === 'Rate' }; }).concat((R.details_not_on_record || []).map(function (l) { return { label: l, say: '', edit: l !== 'Read from', none: true }; })), HAS = DET.filter(function (r) { return !r.none; }), NOT = DET.filter(function (r) { return r.none; });
		F.details = function () {
			return live('fx-det', function (n) {
				n.appendChild(head('Key details')); var box = el('div', 'fx-dl'); HAS.forEach(function (r) {
					var secret = D.hidden && (r.copy || r.label === 'Shares' || r.label === 'Units'), v = secret ? el('b', '', '0%') : el('b', '', r.rate ? rate(r.say) : r.say);
					box.appendChild(el('div', 'd', [el('span', 'l', [r.label, r.slip ? D.icon('clip', 's') : null]), v, r.note ? el('span', 'l', r.note) : null, r.open ? el('button', 'p-pen', D.icon('right'), { type: 'button', 'aria-label': 'Open the file', 'aria-haspopup': 'dialog', go: function (e) { slip(e.currentTarget); } }) : el('span', 'pens', [r.copy && !secret ? copy(r) : null, r.edit ? D.pencil(r.label, r.say) : null])]));
				}); if (NOT.length) box.appendChild(el('button', 'd go', [el('span', 'l', HAS.length ? 'Other details' : 'Nothing here yet'), el('b', '', NOT.length + ' not on record'), D.icon('right')], { type: 'button', 'aria-haspopup': 'dialog', go: function (e) { missing(e.currentTarget); } })); n.appendChild(box);
			}, { role: 'group', 'aria-label': 'Key details' });
		};
		function copy(r) { var b = el('button', 'p-pen', icon('copy'), { type: 'button', 'aria-label': 'Copy the ' + r.label.toLowerCase(), go: function () { if (navigator.clipboard) navigator.clipboard.writeText(r.say).catch(function () {}); D.empty(b).appendChild(D.icon('check')); D.say(r.label + ' copied'); K.play(b.firstChild, [{ transform: 'scale(0.5)' }, { transform: 'none' }], 240, { easing: K.ease.spring }); setTimeout(function () { D.empty(b).appendChild(icon('copy')); }, 1600); } }); return b; }
		function missing(from) { pop('Not on record', 'Add what you know. Nothing here changes a figure.', el('ul', 'fx-miss', NOT.map(function (r) { return el('li', '', [el('span', '', r.label), r.edit ? el('button', 'fx-btn small', [D.icon('pencil', 's'), el('span', '', 'Add')], { type: 'button', 'aria-label': 'Add ' + r.label.toLowerCase(), go: function (e) { D.edit(r.label, '', e.currentTarget); } }) : el('span', 'nt', 'comes from a file')]); })), from); }
		var FI = (R.files || [])[0], EMPTY = R.files_empty || '';
		function slip(from) { if (!FI) return; pop(FI.name, FI.note, el('div', 'fx-work', [el('div', 'fx-slip', [el('b', '', (HAS.filter(function (r) { return r.label === 'Held with'; })[0] || { say: R.title }).say)].concat([['Amount', R.put_in], ['Opened', R.opened], ['Matures', R.matures]].filter(function (x) { return x[1]; }).map(function (x) { return el('p', '', [el('span', 'l', x[0]), el('b', '', x[1])]); }))), el('p', 'p-say', FI.gave)]), from); }
		F.files = function () {
			return live('fx-files', function (n) {
				var i = EMPTY.indexOf('. '); n.appendChild(FI ? el('button', 'fx-ask', [icon('file'), el('span', '', [el('b', '', FI.name), el('span', '', FI.gave)]), D.icon('right')], { type: 'button', 'aria-haspopup': 'dialog', go: function (e) { slip(e.currentTarget); } }) : el('button', 'fx-ask', [D.icon('clip'), el('span', '', [el('b', '', EMPTY.slice(0, i)), el('span', '', EMPTY.slice(i + 2))]), D.icon('right')], { type: 'button', go: function (e) { chat('Send a file', e.currentTarget); } }));
			}, { role: 'group', 'aria-label': 'Files' });
		};
		/* the chat opens on this record, with words ready to send */
		function chat(t, from) {
			if (tell('chat', t)) return; var i = el('input', 'p-in', null, { type: 'text', 'aria-label': 'Your message', autocomplete: 'off' }); i.value = t;
			var f = el('form', 'p-form', [el('p', 'p-say', 'MyPaisa reads it, shows you what would change, and writes nothing until you say yes.'), i, el('div', 'p-acts', [el('button', 'mp-btn mp-btn-tinted', 'Cancel', { type: 'button', go: function () { D.shut(); } }), el('button', 'mp-btn p-save', 'Send', { type: 'submit' })])]); f.addEventListener('submit', function (e) { e.preventDefault(); D.shut(); }); pop('Chat', 'About ' + R.title, f, from); i.focus();
		}
		F.chat = chat;
		F.actions = function () {
			return live('fx-acts', function (n) {
				n.appendChild(el('button', 'fx-btn main', [D.icon('update'), el('span', '', 'Update')], { type: 'button', 'aria-label': 'Update ' + R.title, 'aria-haspopup': 'dialog', go: function (e) { chat('Update ' + R.title, e.currentTarget); } })); n.appendChild(el('button', 'fx-btn', [icon('chat'), el('span', '', 'Ask')], { type: 'button', 'aria-label': 'Ask about ' + R.title, 'aria-haspopup': 'dialog', go: function (e) { chat('Ask about ' + R.title, e.currentTarget); } }));
			}, { role: 'group', 'aria-label': 'What to do' });
		};
		/* the width needs nothing here: the nodes answer it in css, and keep the focus */
		D.draw(function (first, why) { if (!first && why !== 'width') F.redraw(); });
		return F;
	};
	window.Facts.num = num; window.Facts.day = sayDay; window.Facts.bare = bare; window.Facts.readDay = readDay;
})();
