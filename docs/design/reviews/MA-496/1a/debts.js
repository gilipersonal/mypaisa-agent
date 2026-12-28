/* MA-496, option 1a: the Debts page. What is owed is a range of paper; a walker with a lantern goes down it to the sea. */
(function () {
	'use strict';
	var D = K.data, el = P.el, rec = P.rec, mode = 'loan', land = null, plq = null, rows = {}, split = null, calm = null;
	function clone(o) { return JSON.parse(JSON.stringify(o)); }
	/* the same page for another household (#few, #many, #none): made from the record's own debts, to show that the page fills itself */
	if (P.trial) (function () {
		D = clone(D); var some = D.debts.filter(function (d) { return d.last_month_owed; }), i, use = P.trial === 'few' ? some.filter(function (d) { return d.id === 'home_loan_2' || d.id === 'car'; }) : P.trial === 'none' ? [] : some.slice();
		if (P.trial === 'many') for (i = 0; use.length < 24; i++) { var c = clone(some[1 + i % 8]); c.id += '_' + i; c.name += ' ' + (i + 2); use.push(c); }
		D.schedule = D.schedule.map(function (m) { var l = {}, all = 0; use.forEach(function (d) { var v = m.loans[d.id.replace(/_\d+$/, function (x) { return D.schedule[0].loans[d.id] ? x : ''; })]; if (v) { l[d.id] = v; all += v; } }); return { month: m.month, say: m.say, left: all, loans: l }; });
		var n = 0; use.forEach(function (d) { n += d.in_pounds.n; }); use.forEach(function (d) { d.share = (100 * d.in_pounds.n / n).toFixed(1) + '%'; });
		while (D.schedule.length > 2 && !D.schedule[D.schedule.length - 2].left) D.schedule.pop();
		D.total = { say: K.pounds(n), n: n }; D.total_alt = null; D.debts = P.trial === 'none' ? [] : use.concat(P.trial === 'many' ? D.debts.slice(-1) : []); D.line = 'A trial household.'; D.facts = P.trial === 'none' ? [] : D.facts.slice(0, 2).concat([{ label: 'Debt-free', say: D.schedule[D.schedule.length - 1].say, note: 'the last one ends' }]);
		if (P.trial !== 'many') D.card = null; D.coming_up = P.trial === 'none' ? [] : P.trial === 'few' ? D.coming_up.filter(function (c) { return c.id === 'home_loan_2' || c.id === 'car'; }) : D.coming_up;
	})();
	var loans = D.debts.filter(function (d) { return d.last_month_owed; }), byId = {}, seen = {}; D.debts.forEach(function (d) { byId[d.id] = d; if (d.tone) { P.nth[d.id] = seen[d.tone] = seen[d.tone] == null ? 0 : seen[d.tone] + 1; } });
	/* the points: today, then what is left after each month's payments */
	var now = { say: 'today', left: D.total.n, loans: {} }; loans.forEach(function (d) { now.loans[d.id] = d.in_pounds.n; });
	var pts = [now].concat(D.schedule), t = pts.map(function (p, i) { return i ? P.month(p.month) + 1 : P.month(D.schedule[0].month) + 0.06; });
	var ends = {}, stops = []; loans.forEach(function (d) { var m = P.month(d.last_month_owed) + 1; (ends[m] = ends[m] || []).push(d); });
	Object.keys(ends).map(Number).sort(function (a, b) { return a - b; }).forEach(function (m) { var i = t.indexOf(m + 1); if (i < 0) i = t.length - 1; stops.push({ i: i, t: t[i], month: pts[i].say, who: ends[m] }); });
	function names(list) { var n = list.map(function (d) { return d.tone === 'c2' ? 'the mortgage' : P.short(d.name); }); if (n.length > 3) n = n.slice(0, 2).concat([(n.length - 2) + ' more']); return n.length > 1 ? n.slice(0, -1).join(', ') + ' and ' + n[n.length - 1] : n[0]; }
	function ended(i) { return stops.filter(function (s) { return s.i === i; })[0]; }
	function told(i) { var s = ended(i), left = i ? pts[i].left : D.total.n; if (!i) return 'Today: ' + D.total.say + ' owed.'; return pts[i].say + ': ' + (s ? names(s.who) + (s.who.length > 1 ? ' are' : ' is') + ' paid off. ' : '') + (left ? K.pounds(left) + ' left.' : 'Debt-free.'); }

	P.draw(function () {
		var W = rec.clientWidth, big = W >= 700, wideW = P.host('land').clientWidth, all = P.sheets(loans, pts), sheets = P.hidden ? P.even(all, 100) : all, last = stops[stops.length - 1], before = stops[stops.length - 2];
		plaque(); facts(); list(); coming(); card();
		split = before && last && last.t - t[0] > 1.8 * (before.t - t[0]) ? { t: before.t + 1, share: big ? 0.55 : 0.58 } : null;
		if (!loans.length) return none(wideW, big);
		var many = stops.length > 9;
		land = P.land({
			host: P.host('land'), t: t, sheets: sheets, tall: big ? 254 : 160, height: big ? 412 : wideW < 345 ? 410 : 392, ground: 42, left: big ? 26 : 20, shore: big ? wideW - 164 : wideW - 58, tagLow: !big, sun: big ? 58 : 32, marks: [50, 100, 150].map(function (v) { return { v: v * 1000, say: '£' + v + 'k' }; }).filter(function (m) { return m.v < D.total.n * 0.75; }), near: split, label: 'Walk through the months to debt-free', roof: big ? 8 : 100, keep: [P.host('plaque')],
			say: told, pill: function (i) { return i ? pts[i].say : 'Today'; }, move: move, pick: pick, tag: tag,
			flags: stops.map(function (s) { var free = s === last; return { t: s.t, small: !big && !free, month: free ? 'Debt-free' : s.month, pole: free ? (big ? 78 : 44) : 14, say: s.month + ': ' + names(s.who) + ' paid off. Walk there', names: free ? [{ text: s.month }] : s.who.slice(0, many ? 1 : 3).map(function (d) { return { text: P.short(d.name), tone: d.tone, nth: P.nth[d.id] }; }), go: function () { land.walk(s.i, 700); } }; })
		});
		line.key = false; line.says = ''; var st = P.empty(P.host('stops')); calm = P.stops(function () { return land; }, [{ i: 0 }].concat(stops)); st.appendChild(calm); line(0);
	});
	function none(w, big) { var y = P.month(D.schedule[0].month); land = P.land({ host: P.host('land'), t: [y, y + 36], sheets: [], tall: 10, height: big ? 300 : 300, shore: Math.round(w * 0.42), left: 0, sun: big ? 60 : 44, at: 1, pill: function () { return 'Today'; }, say: function () { return 'Nothing is owed.'; } }); P.host('line').textContent = 'Nothing is owed. A loan or a card you add starts the range.'; P.empty(P.host('key')); }

	/* ---- the plaque in the sky: the figure rolls as the walker goes ---- */
	function plaque() {
		plq = { over: el('p', 'mp-over mp-ink2', 'What we owe'), fig: el('span', 'fig', D.total.say), alt: el('span', 'fig2', D.total_alt ? D.total_alt.say : ''), why: el('p', 'mp-foot mp-ink2 why', D.line) };
		var h = P.empty(P.host('plaque')); h.appendChild(plq.over); h.appendChild(el('div', 'figs', [plq.fig, plq.alt])); h.appendChild(plq.why);
	}
	function set(n, text) { P.words(P.empty(n), text); }
	/* told on every step, with the month the walker is in: the figure, the words and the cards all go with that month */
	function move(i, done, v) {
		if (P.hidden) { set(plq.fig, i && !pts[i].left ? '£0' : D.total.say); } else plq.fig.textContent = done ? (i ? K.pounds(pts[i].left) : D.total.say) : K.pounds(v);
		if (move.at === i) return; var was = move.at || 0; move.at = i;
		set(plq.over, i ? 'Left after ' + pts[i].say : 'What we owe'); set(plq.alt, i ? '' : D.total_alt ? D.total_alt.say : ''); plq.alt.hidden = !!i;
		var gone = loans.filter(function (d) { return i && t[i] > P.month(d.last_month_owed) + 1; }).length; set(plq.why, i ? (P.hidden ? '' : K.pounds(D.total.n - pts[i].left) + ' less than today. ') + (gone ? gone + ' of ' + loans.length + ' loans paid off.' : 'All ' + loans.length + ' loans still running.') : D.line);
		if (stops.some(function (s) { return s.i > was && s.i <= i; })) K.play(plq.fig, [{ transform: 'none' }, { transform: 'translateY(5px) scale(0.97)', offset: 0.35 }, { transform: 'none' }], 320);
		line(i, was);
	}
	function gives(who) { var f = P.frees(who); return !f ? '' : who.length > 1 ? '. Together they ' + f.replace('frees', 'free') : '. It ' + f; }
	function line(i, was) {
		/* the end just passed is said until the walker is a month or two on; then the next one to come */
		var last = stops[stops.length - 1], s = ended(i) || stops.filter(function (q) { return q.i <= i && t[i] - q.t <= 2 && i < last.i && was != null && was < i; }).pop(), next = stops.filter(function (q) { return q.i > i; })[0], n = P.host('line'); move.at = i;
		var says = s ? (s === last ? 'Debt-free in ' + s.month + ': ' + names(s.who) + ' is the last to end' : s.month + ': ' + names(s.who) + (s.who.length > 1 ? ' are' : ' is') + ' paid off' + gives(s.who)) : 'Next to end: ' + names(next.who) + ', ' + next.month + gives(next.who);
		if (line.says !== says) { line.says = says; set(n, says + (/[.)]$/.test(says) ? '' : '.')); K.play(n, [{ transform: 'translateY(5px)' }, { transform: 'none' }], 200); }
		if (!line.key) { line.key = true; var wide = split ? stops[stops.length - 2].month.split(' ')[1] : ''; set(P.host('key'), P.hidden ? 'Heights are even while amounts are hidden; only the dates are true.' : P.phone() ? 'Height is what is owed after each month. Drag the walker.' : 'Height is what is owed' + (wide ? '; the years to ' + wide + ' are drawn wider' : '') + '. Drag the walker.'); }
		loans.forEach(function (d) { var r = rows[d.id]; if (!r) return; var over = i > 0 && t[i] >= P.month(d.last_month_owed) + 2; r.classList.toggle('over', over); r.classList.toggle('p-on', !!s && s.who.indexOf(d) >= 0); }); calm && calm.show();
	}
	/* ---- a sheet touched: it lifts, its tag stands over it, its row lights ---- */
	function pick(id) { Object.keys(rows).forEach(function (k) { rows[k].classList.toggle('p-on', k === id); }); }
	function tag(id) { var d = byId[id]; return [el('span', 't', d.name), el('b', '', d.in_pounds.say), el('span', 'mp-foot mp-ink2', d.share + ' of all'), el('a', '', [el('span', '', 'Open'), P.icon('right')], { href: '#', 'aria-label': 'Open ' + d.name })]; }

	function facts() { var h = P.empty(P.host('facts')); D.facts.forEach(function (f) { h.appendChild(P.stat(f)); }); }

	/* ---- the debts: one scene each. A debt's own hill runs along its card's foot and falls to its end; the words stand on the clear field over it ---- */
	function hill(d, w, h, foot) { return P.hill(P.sheets([d], pts), t, { was: h > 60 && d.repaid ? d.in_pounds.n / (1 - d.repaid.share) : 0, w: w, h: h, foot: foot }); }
	function ground(d) { return P.paint(d.tone, P.nth[d.id]); }
	/* pressed, the card grows into its pop-up and goes back where it was */
	function row(d, w) {
		var a = d.name.split(' · '), n = el('li', 'd-row', el('button', 'd-card p-fld', [el('span', 'd-nm', [el('span', a[1] ? 'k two' : 'k', a[1] ? a[0] : d.kind), el('b', '', a[1] || a[0])]), el('b', 'd-fig', d.in_pounds.say), el('span', 'd-note', [P.parts(d.note, 'd-n'), el('span', 'd-over', 'Paid off by then')]), hill(d, w, P.phone() ? 28 : 44, true)], { type: 'button', 'aria-haspopup': 'dialog', css: '--c:' + ground(d), go: function (e) { open(d, e.currentTarget); } }), { 'data-row': d.id });
		return n;
	}
	function open(d, from) {
		var owed = d.last_month_owed, card = !owed, m = /(?:ends|paid off) (\w+ \d{4})/.exec(d.note), free = owed ? 'You’ll be free of this in ' + (m ? m[1] : P.sayMonth(P.month(owed) + 1)) + '.' : 'Nothing is owed on this today.', back = P.frees([d]);
		var facts = [['In rupees', d.in_rupees && d.in_rupees.say], ['Share of all we owe', d.share], ['Paid back so far', d.repaid && d.repaid.text.replace(' repaid', '')], ['Each month', P.monthly(d)]].filter(function (q) { return q[1]; });
		P.pop(d.name, d.note, [el('div', 'd-big p-fld', [el('b', 'd-fig', d.in_pounds.say), el('p', '', free + (back ? ' It ' + back + '.' : '')), card ? null : el('div', 'd-pic', hill(d, P.phone() ? 390 : 520, 150, true))]), el('div', 'd-facts2', facts.map(function (q) { return el('div', '', [el('span', 'mp-foot mp-ink2', q[0]), el('b', '', q[1])]); })),
			el('div', 'p-acts', [owed ? el('button', 'mp-btn mp-btn-tinted d-lift', 'Lift it out', { type: 'button', go: function () { P.close(); show(d.id); } }) : null, el('a', 'mp-btn p-save', 'Open its page', { href: '#' })])], from, ground(d));
	}
	function show(id) { var s = land.stage.getBoundingClientRect(); if (s.top < 0 || s.top > innerHeight * 0.5) land.stage.scrollIntoView({ block: 'start', behavior: K.reduced() ? 'auto' : 'smooth' }); land.lift(land.lifted() === id ? null : id); }
	function list() {
		var h = P.empty(P.host('list')), big = !P.phone(), all = loans.slice(), sum = all.length; rows = {};
		var seg = el('div', 'mp-seg', [['loan', 'By loan'], ['member', 'By member']].map(function (q) { return el('button', 'mp-seg-i' + (mode === q[0] ? ' on' : ''), q[1], { type: 'button', 'aria-pressed': mode === q[0], go: function () { if (mode === q[0]) return; mode = q[0]; list(); land && loans.length && land.quiet(null); var b = K.$('.mp-seg-i.on', h); b.focus(); K.play(K.$('.d-rows,.d-mem', h), [{ transform: 'translateY(10px)' }, { transform: 'none' }], 220); } }); }), { role: 'group', 'aria-label': 'Split what we owe by' });
		h.appendChild(P.head(sum ? sum + (sum === 1 ? ' loan' : ' loans') : D.card ? 'No loans' : 'No debts', sum && D.by_member && !P.trial ? seg : '', 'd-h1')); if (!sum) { h.appendChild(el('p', 'p-note', 'Nothing is owed by this member.')); return; }
		if (mode === 'member') return members(h);
		/* the largest leads at double width; the cards always fill their rows */
		var w = rec.clientWidth, cols = big ? Math.max(3, Math.min(5, Math.floor((w + 10) / 212))) : 1, max = big ? cols * 2 - 1 : 3, some = all.slice(0, sum > max ? max : sum), cell = (w - 10 * (cols - 1)) / cols, box = el('ul', 'd-rows', null, { css: '--n:' + cols }), spare = big ? (cols - (some.length + 1) % cols) % cols : 0, lead = big ? Math.min(cols, 2 + spare) : 1, tail = big ? 1 + Math.max(0, 2 + spare - cols) : 1;
		some.forEach(function (d, i) { var span = i ? (i === some.length - 1 ? tail : 1) : some.length === 1 ? cols : lead, n = rows[d.id] = row(d, Math.round(cell * span + 10 * (span - 1))); n.style.setProperty('--sp', span); if (span > 1) n.classList.add('wide'); box.appendChild(n); }); h.appendChild(box);
		if (sum > some.length) { var rest = all.slice(some.length), n = rest.reduce(function (a, d) { return a + d.in_pounds.n; }, 0); h.appendChild(P.more('Show all ' + sum + '. The other ' + rest.length + ' come to ' + K.pounds(n), function (e) { P.pop(sum + ' loans', K.pounds(all.reduce(function (a, d) { return a + d.in_pounds.n; }, 0)) + ' in all', el('ul', 'd-rows one', all.map(function (d) { return row(d, P.phone() ? 350 : 480); })), e.currentTarget); })); }
	}
	function members(h) {
		var box = el('div', 'd-mem'); D.by_member.filter(function (m) { return !m.total; }).forEach(function (m) {
			var mine = D.member_debts[m.who] || [], part = {}; mine.forEach(function (q) { var half = / \(half\)$/.test(q.label), d = loans.filter(function (x) { return x.name === q.label.replace(/ \(half\)$/, ''); })[0]; if (d) part[d.id] = half ? 0.5 : 1; });
			var sh = P.sheets(loans, pts, part);
			box.appendChild(el('section', 'd-m', [el('header', '', [el('h3', '', m.who), el('b', '', m.owes.say)]), sh.length ? P.hill(sh, t, { w: Math.round(P.phone() ? rec.clientWidth : rec.clientWidth / 3), h: 96 }) : calmSea(), el('dl', '', [['Each month', m.month.say], ['Interest left', m.interest_left.say]].map(function (q) { return el('div', '', [el('dt', 'mp-foot mp-ink2', q[0]), el('dd', '', q[1])]); })),
				mine.length ? P.more(mine.length + (mine.length === 1 ? ' debt' : ' debts') + ', one by one', function (e) { land.quiet(Object.keys(part)); P.pop(m.who + ' owes ' + m.owes.say, 'Each month ' + m.month.say + ' · interest left ' + m.interest_left.say, el('ul', 'p-list', mine.map(function (q) { return el('li', 'p-ev', [el('div', 'p-ev-t', [el('b', 'mp-sub', q.label), el('span', 'mp-foot mp-ink2', q.note)]), el('b', 'mp-sub', q.say)]); })), e.currentTarget); }) : el('p', 'mp-foot mp-ink2 d-nil', 'No debts: calm water.')], { 'aria-label': m.who }));
		}); h.appendChild(box);
		var tot = D.by_member.filter(function (m) { return m.total; })[0]; h.appendChild(P.more(tot.who + ' ' + tot.owes.say + ' · how the shares are worked out', function (e) { P.pop('How the shares are worked out', 'The joint mortgage counts half to each', el('p', 'd-how', D.by_member_note), e.currentTarget); }));
	}
	function calmSea() { var s = P.sv('svg', { 'class': 'p-hill calm', viewBox: '0 0 330 92', preserveAspectRatio: 'none', 'aria-hidden': 'true' }); [['rect', { width: 330, height: 92, 'class': 'hl-sky', style: '--c:var(--mp-coral)' }], ['circle', { cx: 165, cy: 58, r: 20, 'class': 'sun-a' }], ['rect', { y: 58, width: 330, height: 34, 'class': 'w0' }], ['path', { d: 'M0 70 q15 -6 30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 V92 H0 Z', 'class': 'w2' }]].forEach(function (q) { s.appendChild(P.sv(q[0], q[1])); }); return s; }

	/* ---- coming up: a calendar leaf for each day ---- */
	function up(c) { var a = c.title.split(' · '); return el('li', 'd-cr', [P.leaf(a[0], byId[c.id] && byId[c.id].last_month_owed ? P.paint(byId[c.id].tone, 0) : null), el('div', 'd-ct', [el('b', '', a[1]), el('span', 'mp-foot mp-ink2', c.note)]), c.say ? el('b', '', c.say) : null]); }
	function coming() {
		var two = P.host('coming').parentNode; two.classList.toggle('one', !D.card || !D.coming_up.length); two.hidden = !D.card && !D.coming_up.length;
		var h = P.empty(P.host('coming')), all = D.coming_up; h.hidden = !all.length; if (!all.length) return; h.appendChild(P.head('Coming up', 'payments and check-ins', 'd-h2')); h.appendChild(el('ul', 'd-cu', all.slice(0, P.phone() ? 2 : 3).map(up)));
		if (all.length > 3) h.appendChild(el('div', 'p-ft', P.more('Show all ' + all.length + ' payments and check-ins', function (e) { var out = [], was = ''; all.forEach(function (c) { if (c.under !== was) { was = c.under; out.push(el('h3', 'p-gh', was)); } out.push(up(c)); }); P.pop('Coming up', all.length + ' payments and check-ins', el('ul', '', out), e.currentTarget); })));
	}
	/* ---- the card, as a card ---- */
	function card() {
		var h = P.empty(P.host('card')), C = D.card; h.hidden = !C; if (!C) return; var i = C.text.indexOf(', so '), d = byId.card;
		h.appendChild(P.head(C.title, el('button', 'd-open', [el('span', '', 'Open'), P.icon('right')], { type: 'button', 'aria-label': 'Open ' + C.title, 'aria-haspopup': 'dialog', go: function (e) { open(d, K.$('.p-cc', h) || e.currentTarget); } }), 'd-h3')); h.appendChild(el('div', 'd-cb', [P.creditCard({ name: C.title, who: d.note.split(' · ')[0] }), el('div', '', [el('div', 'zz', [el('b', 'z', d.owes.say), P.chip(C.lead.replace('.', ''), 'add', 'check'), el('span', 'mp-foot mp-ink2', C.aside)]), el('p', 'mp-foot mp-ink2', 'N' + C.text.slice(i + 6)), el('p', 'mp-foot mp-ink2', C.foot)])]));
		h.appendChild(el('ol', 'd-st', C.rows.map(function (r) { var a = r.title.split(' · '); return el('li', '', [el('span', 'mp-foot', [el('b', 'n', a[0]), el('span', 'mp-ink2', a[1])]), el('b', '', r.say), el('span', 'mp-foot mp-ink2', r.note)]); })));
	}

	function play() { if (!loans.length) return; land.play(); move.at = 0; set(plq.over, 'What we owe'); line(0); set(plq.why, D.line); if (!P.hidden) { K.roll(plq.fig, D.total.n * 0.9, D.total.n, K.pounds, 620); } plq.alt.hidden = false; set(plq.alt, D.total_alt ? D.total_alt.say : ''); }
	K.onPlay(play); play();
})();
