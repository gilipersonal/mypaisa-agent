/* MA-496, 1c: the mortgage. Its balance is an aqueduct coming down to the clouds; the train stands at today and rides to any month. */
(function () {
	'use strict';
	var flag = null, h = TK.h, s = TK.s, P = TK.P, f1 = TK.f1, D = K.data, rec = document.getElementById('rec'), host = {}, W = D.worked_out_here || null, seed = Math.round(D.value.n / 7) + 101;
	K.$$('[data-host]', rec).forEach(function (n) { host[n.dataset.host] = n; });
	/* month 0 is the £265,000 borrowed; month 1 is the first payment; NOW is the last one made */
	var top0 = Number(D.events.rows.filter(function (e) { return e.id === 'first'; })[0].say.replace(/[^\d]/g, '')), paid = [{ i: 0, left: top0 }].concat(D.balance_as_paid.map(function (m, i) { return { i: i + 1, left: m.left }; })), NOW = paid.length - 1;
	var ahead = D.ahead_from_the_schedule.map(function (m, i) { return { i: NOW + i, left: m.left }; }), END = NOW + ahead.length - 1, plan = [{ i: 0, left: top0 }].concat(D.original_plan.map(function (m, i) { return { i: i + 1, left: m.left }; })), ALLM = plan.length - 1;
	var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], ev = {}, at = NOW, on = null, A = null, train = null, box = null, sign = {}, tags = {}, cars = null;
	D.events.rows.forEach(function (e) { ev[e.id] = e; });
	function name(i) { if (i <= 0) return 'Jul 2021'; var m = D.original_plan[Math.min(i, ALLM) - 1].month; return MON[Number(m.slice(5)) - 1] + ' ' + m.slice(0, 4); }
	function index(t) { var m = /(\w{3}) (\d{4})/.exec(t); for (var i = 1; i <= ALLM; i++) if (name(i) === m[1] + ' ' + m[2]) return i; return 0; }
	function pounds(n) { return '£' + Math.round(n).toLocaleString('en-GB'); }
	var AT = { first: 0, overpaid: index(ev.overpaid.title), last: NOW, fixed: index(ev.fixed.title), end: END };

	function top() {
		var n = TK.empty(host.top), nx = ev.next; n.appendChild(TK.head(D)); box = h('div', 'box'); sign = { m: TK.flap(name(NOW)), l: h('b', ''), n: h('span', 'mp-foot', '') };
		var pic = h('div', 'rc-pic mg-pic', [box, h('div', 'mg-sign', [h('div', '', [sign.m, sign.l]), sign.n]), h('p', 'mg-key mp-foot', TK.hidden ? 'Amounts are hidden, so this slope is only a picture.' : rec.clientWidth < 700 ? 'Height is what is left; each arch is a year.' : 'Height is what is left, each arch is a year, each storey £50,000. Broken line: the rate is not known.')]); n.appendChild(pic);
		var st = TK.stub(seed, ['Next payment', nx.title.replace('Next: ', ''), nx.say, nx.note]); n.appendChild(st); st.draw(); draw(pic);
		var held = false; TK.drag(pic, function (x) { if (!held) { K.stop(); held = true; } on = null; mark(); put(month(x)); }, function (moved, x) { held = false; if (!moved) { on = null; mark(); ride(month(x), 420); } });
	}
	function month(x) { var r = box.getBoundingClientRect(), a = A.x(0), b = A.x(ALLM); return Math.max(0, Math.min(END, Math.round((x - r.left - a) / (b - a) * ALLM))); }
	function draw(pic) {
		var small = rec.clientWidth < 700, w = pic.clientWidth, hh = small ? 200 : pic.clientHeight - 29, g = s('svg', { width: w, height: hh, viewBox: '0 0 ' + w + ' ' + hh, role: 'img', 'aria-label': TK.plain('The balance as an aqueduct: £265,000 in Jul 2021, ' + D.value.say + ' today, and nothing in Oct 2045, 8 months before the plan') });
		TK.empty(box); box.style.height = hh + 'px'; box.style.position = 'relative'; box.appendChild(g);
		/* amounts hidden: an even slope from start to end, the same for any loan, so it says the dates and nothing of the money */
		function lvl(a) { return TK.hidden ? a.map(function (p) { return { i: p.i, left: top0 * (1 - p.i / END) }; }) : a; }
		A = TK.aqueduct(g, w, hh, { months: ALLM, at: NOW, paid: lvl(paid), ahead: lvl(ahead), plan: TK.hidden ? null : plan, top: top0, storey: 50000, ends: END, sign: AT.fixed, firstYear: 6, padL: 0, padR: small ? 34 : 52, head: small ? 40 : 46, foot: small ? 34 : 40, seed: seed, moon: small ? [w * 0.8, 44, 21] : [w * 0.515, 62, 28], house: small ? 0.85 : 1.3 });
		/* the marks on the line: where £5,000 went in, and the signal where the fixed rate ends */
		var q = TK.G(g), o = [A.x(AT.overpaid), A.y(A.left(AT.overpaid))], f = [A.x(AT.fixed), A.y(A.left(AT.fixed))]; P(q, 'M' + f1(o[0]) + ' ' + f1(o[1]) + 'v-17', null, 't5', 2.4); P(q, 'M' + f1(o[0]) + ' ' + f1(o[1] - 18) + 'l13 4.500l-13 4.500z', 'lit'); P(q, 'M' + f1(f[0]) + ' ' + f1(f[1]) + 'v-21', null, 't5', 2.4); flag = TK.G(q); TK.R(flag, f[0] - 1, f[1] - 22, 15, 6, 'lit', 1);
		cars = TK.train(g, 0, 0, 1, small ? 1 : 2); cars.style.cssText = '--t0:var(--on);--t5:var(--mp-hero);--t4:var(--mp-coral);--t3:var(--mp-hero)'; tags = {};
		function tag(k, cls, t, x, y, mid) { var n = h('span', 'mg-tag ' + cls, t, { 'aria-hidden': 'true' }); box.appendChild(n); var l = Math.max(4, Math.min(w - n.offsetWidth - 4, x - (mid ? n.offsetWidth / 2 : 0))); n.style.transform = 'translate(' + f1(l) + 'px,' + f1(y) + 'px)'; n.t = n.style.transform; tags[k] = n; return n; }
		tag('new', 'new', D.stats.rows.filter(function (r) { return r.id === 'ends'; })[0].say, w - 8, hh - (small ? 92 : 122)); tag('was', 'was', name(ALLM), w - 5, hh - (small ? 117 : 147));
		if (!small) { tag('fix', '', 'Fixed rate ends', f[0] + 18, f[1] - 32); }
		[2030, 2035, 2040].forEach(function (y) { tag('y' + y, 'yr', String(y), A.x(index('Jan ' + y)), hh - 22, true); });
		train = h('div', 'mg-train', null, { role: 'slider', tabindex: '0', 'aria-label': 'The train: what is left in any month', 'aria-valuemin': 0, 'aria-valuemax': END }); box.appendChild(train);
		train.addEventListener('keydown', function (e) { var d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 12, PageDown: -12 }[e.key], to = e.key === 'Home' ? 0 : e.key === 'End' ? END : d ? Math.round(at) + d : null; if (to == null) return; e.preventDefault(); on = null; mark(); ride(Math.max(0, Math.min(END, to)), 160); });
		put(at);
	}
	function put(i) {
		at = i; var small = rec.clientWidth < 700, k = small ? 0.7 : 1, x = Math.min(A.x(i), A.x(END) - (small ? 12 : 20)), y = A.y(A.left(Math.min(i, END - (small ? 9 : 8)))) - 2.5, n = Math.round(i); cars.setAttribute('transform', 'translate(' + f1(x) + ' ' + f1(y) + ') rotate(' + f1(A.slope(i)) + ') scale(' + k + ')'); train.style.transform = 'translate(' + f1(Math.max(0, x - 70)) + 'px,' + f1(y - 44) + 'px)';
		if (tags.fix) tags.fix.style.opacity = i > AT.fixed - 2 && i < AT.fixed + 75 ? 0 : 1;
		if (put.was === n && put.on === on) return; var gone = put.was; put.was = n; if (gone != null && tags.new && ((gone < END && n === END))) TK.stamp(tags.new, tags.new.t); if (gone != null && flag && (gone < AT.fixed) !== (n < AT.fixed)) K.play(flag, [{ transform: 'none' }, { transform: 'translateY(-6px)', offset: 0.4 }, { transform: 'none' }], 300, { fill: 'none' }); put.on = on; var l = Math.round(n >= NOW ? (ahead[n - NOW] || { left: 0 }).left : paid[n].left), under = n > 0 ? plan[n].left - l : 0; TK.empty(sign.l); TK.words(sign.l, pounds(l) + (n === 0 ? ' borrowed' : ' left')); if (sign.m.dataset.t !== name(n)) TK.turnOver(sign.m, name(n));
		var e = on ? ev[on] : null, t = n === END ? 'The house is yours, 8 months early' : e && e.id !== 'last' ? e.title.split(' · ')[0] + ': ' + e.note : n === NOW ? 'Today · drag the train along the line' : n < NOW ? 'As paid' : 'From its schedule' + (n > AT.fixed ? ', at 4.39% throughout' : ''); if (!e && n !== NOW && n !== END && under >= 1) t += ' · ' + pounds(under) + ' below the plan';
		TK.empty(sign.n); TK.words(sign.n, t); train.setAttribute('aria-valuenow', n); train.setAttribute('aria-valuetext', TK.plain(name(n) + ', ' + pounds(l) + ' left. ' + t));
	}
	function ride(to, ms) { var from = at; TK.ride(function (p) { put(p === 1 ? to : from + (to - from) * p); }, ms || 800); }
	function mark() { K.$$('.mg-stop', rec).forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.id === on); }); }

	function stops() {
		var n = TK.empty(host.stops); ['first', 'overpaid', 'last', 'fixed'].forEach(function (id) { var e = ev[id], p = e.title.split(' · '); n.appendChild(h('button', 'mg-stop', [h('b', '', p[0] === 'Payment' ? 'Last payment' : p[0]), h('b', 'a', e.say), h('span', 'd', rec.clientWidth < 700 ? p[1].replace(/^\w{3} (?=\d)/, '') : p[1]), h('span', 'n', e.note)], { type: 'button', 'data-id': id, 'aria-pressed': 'false', go: function () { on = on === id ? null : id; mark(); ride(on ? AT[id] : NOW, 800); if (id === 'overpaid' && on) stamp(420); } })); });
	}
	/* the £5,000 moved the arrival: the old date is struck out and the new one printed over it */
	function stamp(delay) { K.play(tags.was, [{ transform: tags.was.t, opacity: 1 }, { transform: tags.was.t + ' translateY(-7px)', offset: 0.4 }, { transform: tags.was.t, opacity: 1 }], 420, { delay: delay, fill: 'none' }); K.play(tags.new, [{ transform: tags.new.t }, { transform: tags.new.t + ' scale(1.45) rotate(-7deg)', offset: 0.35 }, { transform: tags.new.t + ' scale(0.96)', offset: 0.75 }, { transform: tags.new.t }], 520, { delay: delay + 120, fill: 'none' }); }

	function punch() {
		var n = TK.empty(host.punch), Y = D.payments.years; n.appendChild(h('button', 'mg-all', [h('b', '', D.payments.said.split(':')[0]), h('span', '', D.payments.said.split(': ')[1]), h('span', 'go', ['Show all', TK.icon('chevron-right', 16)])], { type: 'button', 'aria-haspopup': 'dialog', go: function () { list(); } }));
		Y.slice().reverse().forEach(function (y) {
			var small = rec.clientWidth < 700, across = small ? 3 : 6, g = s('svg', small ? { width: 42, height: 80, viewBox: '0 0 42 80', 'aria-hidden': 'true' } : { width: 118, height: 30, viewBox: '0 0 118 30', 'aria-hidden': 'true' }), d = '', first = Number(y.year) === 2021 ? 6 : 0, extra = y.rows.some(function (r) { return r.what === 'Overpaid'; }), many = y.rows.length - (extra ? 1 : 0);
			/* a month's place is its own: January first, six to a row (three on a phone) */
			for (var i = 0; i < many; i++) { var z = i + first, x = (z % across) * 15.4, yy = Math.floor(z / across) * 16; d += 'M' + f1(x) + ' ' + (yy + 13) + 'v-7.500l5.500 -5l5.500 5v7.500h-3.700v-4h-3.600v4z'; } P(g, d, 'k'); if (extra) P(g, small ? 'M0 80V70.500L21 63L42 70.500V80H25V74H17V80z' : 'M97 29V10L107.500 .5L118 10V29H111V20H104V29z', 'var(--mp-accent)');
			var w = W && W.by_year.filter(function (b) { return String(b.year) === y.year; })[0]; n.appendChild(h('button', 'mg-year', [h('span', 'y', [h('b', '', y.year), h('span', '', y.said)]), g, h('span', 'o', extra ? '£5,000 overpaid' : w ? pounds(w.off_the_loan) + ' off the loan' : '')], { type: 'button', 'aria-haspopup': 'dialog', 'aria-label': TK.plain(y.year + ': ' + many + ' payments, ' + y.said + (extra ? ', and £5,000 overpaid' : '')), go: function () { K.play(g, [{ transform: 'none' }, { transform: 'scale(1.12)' }, { transform: 'none' }], 240, { fill: 'none' }); list(y.year); } }));
		});
	}
	/* a year's payments, or all of them by year, in a pop-up that scrolls */
	function list(year) {
		var Y = D.payments.years.filter(function (y) { return !year || y.year === year; }), kids = []; Y.forEach(function (y) { var w = W && W.by_year.filter(function (b) { return String(b.year) === y.year; })[0]; if (!year) kids.push(h('div', 'yr-h', [h('b', '', y.year), h('span', 'mp-foot', y.said)])); if (w) kids.push(h('p', 'mp-foot mp-ink2', pounds(w.off_the_loan) + ' came off the loan, ' + pounds(w.interest) + ' was interest.')); kids.push(TK.rows(y.rows.map(function (r) { return [r.what, r.on, r.say]; }))); });
		TK.sheet(year ? 'Payments in ' + year : D.payments.said, (year ? Y[0].said + '. ' : '') + 'Worked from ' + D.payments.worked_from, kids);
	}

	function facts() {
		var n = TK.empty(host.facts), d = TK.empty(host.details); D.stats.rows.forEach(function (r) { n.appendChild(TK.fact(r)); });
		D.details_on_record.forEach(function (r) { d.appendChild(TK.fact(r)); }); d.appendChild(TK.missing(D.details_not_on_record, D.details_note)); d.appendChild(TK.files(D.files)); var how = 'How these are worked out'; d.appendChild(rec.clientWidth < 700 ? h('button', 'tk-f', h('span', 'tk-fl', [how, TK.icon('chevron-right', 16)]), { type: 'button', 'aria-haspopup': 'dialog', go: function () { TK.sheet(how, null, h('p', 'mp-sub', D.stats.note)); } }) : h('div', 'tk-f', [h('span', 'tk-fl', how), h('span', 'tk-fn', D.stats.note)]));
	}
	function all() { A = null; put.was = null; top(); stops(); mark(); punch(); facts(); }
	TK.onDraw(all); TK.onWidth(rec, all);
	/* the arrival: the train comes down from where it began to today, then the old end is struck and the new one printed */
	function arrive() { on = null; mark(); if (!TK.hidden) K.roll(K.$('.rc-val b', host.top), top0, D.value.n, pounds, 900); if (K.reduced()) { put(NOW); return; } at = 0; ride(NOW, 900); TK.turnOver(sign.m, null, 0); stamp(700); }
	K.onPlay(arrive); arrive();
})();
