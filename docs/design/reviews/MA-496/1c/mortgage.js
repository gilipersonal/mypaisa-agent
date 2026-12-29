/* MA-496, 1c: the mortgage. Its balance is an aqueduct coming down to the clouds; the train stands at today and rides to any month. */
(function () {
	'use strict';
	var flag = null, h = TK.h, s = TK.s, P = TK.P, f1 = TK.f1, D = K.data, rec = document.getElementById('rec'), host = {}, W = D.worked_out_here || null, seed = Math.round(D.value.n / 7) + 101;
	K.$$('[data-host]', rec).forEach(function (n) { host[n.dataset.host] = n; });
	/* month 0 is the £265,000 borrowed; month 1 is the first payment; NOW is the last one made */
	var top0 = Number(D.events.rows.filter(function (e) { return e.id === 'first'; })[0].say.replace(/[^\d]/g, '')), paid = [{ i: 0, left: top0 }].concat(D.balance_as_paid.map(function (m, i) { return { i: i + 1, left: m.left }; })), NOW = paid.length - 1;
	var ahead = D.ahead_from_the_schedule.map(function (m, i) { return { i: NOW + i, left: m.left }; }), END = NOW + ahead.length - 1, plan = [{ i: 0, left: top0 }].concat(D.original_plan.map(function (m, i) { return { i: i + 1, left: m.left }; })), ALLM = plan.length - 1;
	var STAT = {}; D.stats.rows.forEach(function (r) { STAT[r.id] = r; });
	var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], ev = {}, at = NOW, on = null, coming = false, A = null, train = null, box = null, fig = null, plate = null, stamp_ = null, tags = {}, cars = null;
	D.events.rows.forEach(function (e) { ev[e.id] = e; });
	function name(i) { if (i <= 0) return 'Jul 2021'; var m = D.original_plan[Math.min(i, ALLM) - 1].month; return MON[Number(m.slice(5)) - 1] + ' ' + m.slice(0, 4); }
	function index(t) { var m = /(\w{3}) (\d{4})/.exec(t); for (var i = 1; i <= ALLM; i++) if (name(i) === m[1] + ' ' + m[2]) return i; return 0; }
	function pounds(n) { return '£' + Math.round(n).toLocaleString('en-GB'); }
	var AT = { first: 0, overpaid: index(ev.overpaid.title), last: NOW, fixed: index(ev.fixed.title), end: END };

	function top() {
		var n = TK.empty(host.top), nx = ev.next; var head = TK.head(Object.assign({}, D, { today: name(NOW), chips: D.chips.filter(function (c) { return !/^Ends /.test(c.text); }) })); n.appendChild(head); fig = TK.figure(head); box = h('div', 'box'); plate = TK.say(function () { on = null; mark(); ride(NOW, 700); }); stamp_ = TK.mark('PAID OFF', name(END));
		var pic = h('div', 'rc-pic mg-pic', [box, plate.node, stamp_, h('p', 'mg-key mp-foot', TK.hidden ? 'Amounts are hidden, so this slope is only a picture.' : rec.clientWidth < 700 ? 'Drag the train. Height is what is left.' : 'Drag the train. Each arch is a year, each storey £50,000. Broken line: rate not known.')]); n.appendChild(pic);
		var st = TK.stub(seed, ['Next payment', nx.title.replace('Next: ', ''), nx.say, nx.note]); n.appendChild(st); st.draw(); draw(pic);
		var held = false; TK.drag(pic, function (x) { if (!held) { K.stop(); held = true; } on = null; mark(); put(month(x)); }, function (moved, x) { held = false; if (!moved) { on = null; mark(); ride(month(x), 420); } });
	}
	function month(x) { var r = box.getBoundingClientRect(), a = A.x(0), b = A.x(ALLM); return Math.max(0, Math.min(END, Math.round((x - r.left - a) / (b - a) * ALLM))); }
	function draw(pic) {
		var small = rec.clientWidth < 700, w = pic.clientWidth, hh = small ? 200 : TK.room(pic, plate.node), g = s('svg', { width: w, height: hh, viewBox: '0 0 ' + w + ' ' + hh, role: 'img', 'aria-label': TK.plain('The balance as an aqueduct: £265,000 in Jul 2021, ' + D.value.say + ' today, and nothing in Oct 2045, 8 months before the plan') });
		TK.empty(box); box.style.height = hh + 'px'; box.style.position = 'relative'; box.appendChild(g);
		/* amounts hidden: an even slope from start to end, the same for any loan, so it says the dates and nothing of the money */
		function lvl(a) { return TK.hidden ? a.map(function (p) { return { i: p.i, left: top0 * (1 - p.i / END) }; }) : a; }
		A = TK.aqueduct(g, w, hh, { months: ALLM, at: NOW, paid: lvl(paid), ahead: lvl(ahead), plan: TK.hidden ? null : plan, top: top0, storey: 50000, ends: END, sign: AT.fixed, firstYear: 6, padL: 0, padR: small ? 34 : 52, head: small ? 40 : 46, foot: small ? 34 : 40, seed: seed, moon: small ? [w * 0.8, 44, 21] : w < 560 ? [w * 0.72, 48, 22] : [w * 0.78, 138, 24], house: small ? 0.85 : 1.3 });
		/* the marks on the line: where £5,000 went in, and the signal where the fixed rate ends */
		var q = TK.G(g), o = [A.x(AT.overpaid), A.y(A.left(AT.overpaid))], f = [A.x(AT.fixed), A.y(A.left(AT.fixed))]; P(q, 'M' + f1(o[0]) + ' ' + f1(o[1]) + 'v-17', null, 't5', 2.4); P(q, 'M' + f1(o[0]) + ' ' + f1(o[1] - 18) + 'l13 4.500l-13 4.500z', 'lit'); P(q, 'M' + f1(f[0]) + ' ' + f1(f[1]) + 'v-21', null, 't5', 2.4); flag = TK.G(q); TK.R(flag, f[0] - 1, f[1] - 22, 15, 6, 'lit', 1);
		cars = TK.train(g, 0, 0, 1, small ? 1 : 2); cars.style.cssText = '--t0:var(--on);--t5:var(--mp-hero);--t4:var(--mp-coral);--t3:var(--mp-hero)'; tags = {};
		function tag(k, cls, t, x, y, mid) { var n = h('span', 'mg-tag ' + cls, t, { 'aria-hidden': 'true' }); box.appendChild(n); var l = Math.max(4, Math.min(w - n.offsetWidth - 4, x - (mid ? n.offsetWidth / 2 : 0))); n.style.transform = 'translate(' + f1(l) + 'px,' + f1(y) + 'px)'; n.t = n.style.transform; tags[k] = n; return n; }
		tag('new', 'new', D.stats.rows.filter(function (r) { return r.id === 'ends'; })[0].say, w - 8, hh - (small ? 92 : 122)); tag('was', 'was', name(ALLM), w - 5, hh - (small ? 117 : 147));
		if (!small) { tag('fix', '', name(AT.fixed), f[0] + 18, f[1] - 32); }
		[2030, 2035, 2040].forEach(function (y) { tag('y' + y, 'yr', String(y), A.x(index('Jan ' + y)), hh - 22, true); });
		train = h('div', 'mg-train', null, { role: 'slider', tabindex: '0', 'aria-label': 'The train: what is left in any month', 'aria-valuemin': 0, 'aria-valuemax': END }); box.appendChild(train);
		train.addEventListener('keydown', function (e) { var d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 12, PageDown: -12 }[e.key], to = e.key === 'Home' ? 0 : e.key === 'End' ? END : d ? Math.round(at) + d : null; if (to == null) return; e.preventDefault(); on = null; mark(); ride(Math.max(0, Math.min(END, to)), 160); });
		put(at);
	}
	function put(i) {
		at = i; var small = rec.clientWidth < 700, k = small ? 0.7 : 1, x = Math.max(small ? 46 : 72, Math.min(A.x(i), A.x(END) - (small ? 12 : 20))), y = A.y(A.left(Math.min(i, END - (small ? 9 : 8)))) - 2.5, n = Math.round(i); cars.setAttribute('transform', 'translate(' + f1(x) + ' ' + f1(y) + ') rotate(' + f1(A.slope(i)) + ') scale(' + k + ')'); train.style.transform = 'translate(' + f1(Math.max(0, x - 70)) + 'px,' + f1(y - 44) + 'px)';
		if (tags.fix) tags.fix.style.opacity = i > AT.fixed - 2 && i < AT.fixed + 75 ? 0 : 1;
		A.build(i); if (put.was === n && put.on === on) return; var gone = put.was; put.was = n; put.on = on; if (gone != null && flag && (gone < AT.fixed) !== (n < AT.fixed)) K.play(flag, [{ transform: 'none' }, { transform: 'translateY(-6px)', offset: 0.4 }, { transform: 'none' }], 300, { fill: 'none' });
		var l = Math.round(n >= NOW ? (ahead[n - NOW] || { left: 0 }).left : paid[n].left), under = n > 0 ? Math.round(plan[n].left - l) : 0, e = on ? ev[on] : null, w;
		fig.set(pounds(l), name(n), n === NOW ? D.valueNote : n === 0 ? 'borrowed' : 'left; ' + D.value.say + ' today', gone == null);
		if (n === NOW) coming = false; /* as the page arrives the words already say what is next */
		w = coming ? null : n === END ? ['The house is yours', '8 months before the plan'] : e ? [e.title.split(' · ')[0].replace('Payment', 'Last payment') + (/\d/.test(e.say) && on !== 'first' ? ', ' + e.say : ''), e.note.charAt(0).toUpperCase() + e.note.slice(1)] : n === NOW ? ['The fixed rate ends in ' + name(AT.fixed), 'Then ' + STAT.then.note] : [under >= 1 ? pounds(under) + ' below the plan' : 'On the plan', n < NOW ? 'As paid' : 'From its schedule' + (n > AT.fixed ? ', at ' + STAT.rate.say + ' throughout' : '')];
		if (!w) w = ['The fixed rate ends in ' + name(AT.fixed), 'Then ' + STAT.then.note]; plate.set(w[0], w[1], n !== NOW && !coming); train.setAttribute('aria-valuenow', n); train.setAttribute('aria-valuetext', TK.plain(name(n) + ', ' + pounds(l) + ' left. ' + w[0] + '. ' + w[1]));
		/* the last payment: the mark comes down on the whole ticket */
		stamp_.classList.toggle('set', n === END); if (n === END && gone != null && gone !== END) { TK.thud(stamp_, rec.firstElementChild, { soft: true }); TK.empty(host.status).textContent = 'Paid off, ' + name(END); }
	}
	function ride(to, ms) { var from = at; TK.ride(function (p) { put(p === 1 ? to : from + (to - from) * p); }, ms || 800); }
	function mark() { coming = false;  K.$$('.rc-stop', rec).forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.id === on); }); }

	function stops() { TK.stops(host.stops, ['first', 'overpaid', 'last', 'fixed'].map(function (id) { var p = ev[id].title.split(' · '); return [id, p[0] === 'Payment' ? 'Last payment' : p[0], rec.clientWidth < 700 ? p[1].replace(/^\w{3} (?=\d)/, '') : p[1]]; }), function (id) { on = on === id ? null : id; mark(); ride(on ? AT[id] : NOW, 800); if (id === 'overpaid' && on) stamp(420); }); }
	/* the £5,000 moved the arrival: the old date is struck out and the new one printed over it */
	function stamp(delay) { K.play(tags.was, [{ transform: tags.was.t, opacity: 1 }, { transform: tags.was.t + ' translateY(-7px)', offset: 0.4 }, { transform: tags.was.t, opacity: 1 }], 420, { delay: delay, fill: 'none' }); K.play(tags.new, [{ transform: tags.new.t }, { transform: tags.new.t + ' scale(1.45) rotate(-7deg)', offset: 0.35 }, { transform: tags.new.t + ' scale(0.96)', offset: 0.75 }, { transform: tags.new.t }], 520, { delay: delay + 120, fill: 'none' }); }

	/* the payments, a small house for each, by year; what each year took off the loan is worked out from its terms */
	function punch() {
		var n = TK.empty(host.punch), Y = D.payments.years, said = D.payments.said.split(': '), all = W ? [W.repaid_n, W.interest_n] : null; n.className = 'rc-lead mg-lead';
		n.appendChild(h('div', 'rc-all', [h('b', '', said[0]), h('span', '', said[1]), all ? h('div', 'rc-split', all.map(function (v) { return h('i', '', null, { css: 'flex:' + (TK.hidden ? 1 : v) + ' 1 0' }); }), { 'aria-hidden': 'true' }) : null, all ? h('span', 'rc-key', [h('span', '', W.repaid_so_far + ' off the loan'), h('span', '', W.of_it_interest + ' interest')]) : null, h('button', 'rc-more', ['Show all', TK.icon('chevron-right', 16)], { type: 'button', 'aria-haspopup': 'dialog', go: function () { list(); } })]));
		Y.slice().reverse().forEach(function (y) {
			var small = rec.clientWidth < 700, across = small ? 3 : 6, g = s('svg', small ? { width: 42, height: 80, viewBox: '0 0 42 80', 'aria-hidden': 'true' } : { width: 118, height: 30, viewBox: '0 0 118 30', 'aria-hidden': 'true' }), d = '', first = Number(y.year) === 2021 ? 6 : 0, extra = y.rows.some(function (r) { return r.what === 'Overpaid'; }), many = y.rows.length - (extra ? 1 : 0);
			/* a month's place is its own: January first, six to a row (three on a phone) */
			for (var i = 0; i < many; i++) { var z = i + first, x = (z % across) * 15.4, yy = Math.floor(z / across) * 16; d += 'M' + f1(x) + ' ' + (yy + 13) + 'v-7.500l5.500 -5l5.500 5v7.500h-3.700v-4h-3.600v4z'; } P(g, d, 'k'); if (extra) P(g, small ? 'M0 80V70.500L21 63L42 70.500V80H25V74H17V80z' : 'M97 29V10L107.500 .5L118 10V29H111V20H104V29z', 'var(--mp-accent)');
			var w = W && W.by_year.filter(function (b) { return String(b.year) === y.year; })[0]; n.appendChild(h('button', 'rc-yr', [h('span', 'y', y.year), g, w ? h('span', '', [h('b', '', pounds(w.off_the_loan)), ' off it']) : h('span', '', y.said), w ? h('span', '', pounds(w.interest) + ' interest') : null], { type: 'button', 'aria-haspopup': 'dialog', 'aria-label': TK.plain(y.year + ': ' + many + ' payments, ' + y.said + (extra ? ', £5,000 of it overpaid' : '')), go: function () { list(y.year); } }));
		});
	}
	/* a year's payments, or all of them by year, in a pop-up that scrolls */
	function list(year) {
		var Y = D.payments.years.filter(function (y) { return !year || y.year === year; }), kids = []; Y.forEach(function (y) { var w = W && W.by_year.filter(function (b) { return String(b.year) === y.year; })[0]; if (!year) kids.push(h('div', 'yr-h', [h('b', '', y.year), h('span', 'mp-foot', y.said)])); if (w) kids.push(h('p', 'mp-foot mp-ink2', pounds(w.off_the_loan) + ' came off the loan, ' + pounds(w.interest) + ' was interest.')); kids.push(TK.rows(y.rows.map(function (r) { return [r.what, r.on, r.say]; }))); });
		TK.sheet(year ? 'Payments in ' + year : D.payments.said, (year ? Y[0].said + '. ' : '') + 'Worked from ' + D.payments.worked_from, kids);
	}

	function facts() {
		var n = TK.empty(host.facts), how = 'How these are worked out'; D.stats.rows.forEach(function (r) { n.appendChild(TK.fact(r)); });
		TK.small(host.details, TK.smallprint(D).concat([[how, null, null, function () { TK.sheet(how, null, h('p', 'mp-sub', D.stats.note)); }]]));
	}
	function all() { A = null; put.was = null; top(); stops(); mark(); punch(); facts(); }
	TK.onDraw(all); TK.onWidth(rec, all);
	/* the arrival: the train comes down from where it began to today, then the old end is struck and the new one printed */
	function arrive() { on = null; mark(); if (K.reduced()) { put.was = null; put(NOW); return; } at = 0; coming = true; put.was = null; put(0); ride(NOW, 900); stamp(760); }
	K.onPlay(arrive); arrive();
	/* what the switch between the looks carries to the other one */
	if (window.LOOK) LOOK.page({ get: function () { var n = Math.round(at); return n === NOW ? '' : D.original_plan[Math.max(1, n) - 1].month.replace('-', ''); }, set: function (m) { var i = D.original_plan.findIndex(function (x) { return x.month.replace('-', '') === m; }) + 1; if (i && i <= END) { on = Object.keys(AT).filter(function (k) { return ev[k] && AT[k] === i; })[0] || null; mark(); put.was = null; put(i); } }, parts: function () { return { sum: [fig.b] }; } });
})();
