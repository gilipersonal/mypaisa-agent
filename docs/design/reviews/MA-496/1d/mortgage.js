/* MA-496, option 1d: the mortgage's own page. Its own mountain, from the first day to Oct 2045 at the sea, and the house waiting over the far low end, held by its chain.
   The picture is Ridge's and Sky's; here are the figures of every month, the words, the cut through the mountain (what is loan and what is interest, on one scale) and the sheets. */
(function () {
	'use strict';
	var R = K.data, W = R.worked_out_here, el = D.el, sv = D.sv, H = D.host, ID = 'mortgage', ev = {}, st = {}, hero = H('hero'), scene = H('scene'), side = H('side'), under = H('under');
	R.events.rows.forEach(function (r) { ev[r.id] = r; }); R.stats.rows.forEach(function (r) { st[r.id] = r; });
	function num(s) { return +String(s).replace(/[^\d.]/g, ''); }

	/* ---------- the figures of every month ----------
	   t: the months, from the one before the first payment; v: what is left after that month's payment; I: the interest paid by then; P: all that was paid by then.
	   As paid: from the payments on record. Ahead: the schedule, and its interest at the record's own rate, which comes to the record's own "Interest left" */
	var made = R.balance_as_paid, ahead = R.ahead_from_the_schedule.slice(1), borrowed = num(W.borrowed), N = made.length, RATE = parseFloat(st.rate.say) / 1200, bill = {}, plan = {};
	var t = [D.month(made[0].month) - 1].concat(made.concat(ahead).map(function (p) { return D.month(p.month); })), v = [borrowed].concat(made.concat(ahead).map(function (p) { return p.left; })), P = [0], I = [0];
	R.payments.years.forEach(function (y) { y.rows.forEach(function (r) { var m = D.readMonth(r.on); bill[m] = (bill[m] || 0) + num(r.say); }); }); R.original_plan.forEach(function (p) { plan[D.month(p.month)] = p.left; });
	t.forEach(function (m, i) { if (!i) return; if (i <= N) { P[i] = P[i - 1] + (bill[m] || 0); I[i] = P[i] - (borrowed - v[i]); } else { I[i] = I[i - 1] + v[i - 1] * RATE; P[i] = I[i] + borrowed - v[i]; } });
	var now = t[N], first = t[0], last = t[t.length - 1], over = D.readMonth(ev.overpaid.title), fix = D.readMonth(ev.fixed.title), planEnd = D.readMonth(st.ends.note), ALL = P[P.length - 1], sooner = R.chips[0].text.replace(' ahead of plan', ' sooner');
	function at(m) { var i = Math.max(0, Math.min(t.length - 1, Math.round(m) - first)); return { i: i, m: t[i], left: v[i], paid: P[i], interest: I[i], off: borrowed - v[i], rest: ALL - P[i], due: I[I.length - 1] - I[i], below: (plan[t[i]] || 0) - v[i] }; }
	var STOPS = [first, over, now, fix, last], here = now, open = false, phone = false, r = null, sky = null, L = null, sh = null, cut = null, busy = false;

	/* ---------- the words ---------- */
	function name(m) { return m === now ? 'Today' : m === first ? 'The start' : D.sayMonth(m); }
	function line(q) {
		var m = q.m, gap = q.below > 1 ? ' ' + K.pounds(q.below) + ' below the first plan.' : '';
		if (m === first) return K.pounds(borrowed) + ' borrowed: ' + ev.first.note + '. ' + ev.first.title.replace(' · ', ', ') + '.';
		if (m === over) return ev.overpaid.say + ' overpaid on ' + ev.overpaid.title.split(' · ')[1] + ', which ' + ev.overpaid.note + '.';
		if (m === now) return ev.next.title + ', ' + ev.next.say + ' by autopay. ' + N + ' payments made.';
		if (m === fix) return ev.fixed.title.replace(' · ', ' on ') + '. The rate after it is not known yet, so the way on is worked at ' + st.rate.say + '.';
		if (m === last) return 'Debt-free, ' + sooner + ' than the first plan, which said ' + D.sayMonth(planEnd) + '. The house is all yours.';
		return m < now ? 'Payment ' + q.i + ' of ' + N + '.' + gap : 'Still to come.' + gap;
	}
	function spoken(q) { return name(q.m) + '. ' + K.pounds(q.left) + ' left. ' + K.pounds(q.paid) + ' paid, ' + K.pounds(q.interest) + ' of it interest.'; }

	/* ---------- the standing sheet: its first line, then the month the walker is in ---------- */
	var fig = el('b', 'fg'), note = el('span', 'nt'), sub = el('span', 'sb'), chips = el('span', 'm-chips'), ON = R.sub.split(' · ')[0].replace('On ', ''), WHO = R.over.replace(/^Mortgage · /, ''), head = el('div', 'm-hd', [el('span', 'ov', WHO), el('h2', 'nm', R.title), el('span', 'vl', [fig, note]), sub, chips]), body = el('div', 'm-bd');
	var prev = go('left', 'The stop before', -1), next = go('right', 'The next stop', 1), title = el('b', 'm-mo'), say = el('p', 'm-line'), split = el('div', 'm-split'), key = el('p', 'm-key p-lab'), look = el('button', 'r-btn m-look', [D.icon('layers'), el('span', '', 'Look inside')], { type: 'button', 'aria-expanded': 'false', go: function () { inside(!open); } }), home = el('button', 'm-home', [D.icon('today', 's'), el('span', '', 'Today')], { type: 'button', 'aria-label': 'Back to today', go: function () { walk(now, 700); } });
	var acts = el('div', 'm-acts', [D.update(R)]), read = el('section', 'm-read', [el('div', 'm-step', [prev, el('div', 'm-at', [title, home]), next]), split, say, acts, key], { 'aria-label': 'The month the walker is in' });
	function go(ic, label, by) { return el('button', 'm-go', D.icon(ic), { type: 'button', 'aria-label': label, 'data-stop': by, go: function () { var s = by > 0 ? STOPS.filter(function (m) { return m > here; })[0] : STOPS.filter(function (m) { return m < here; }).pop(); if (s != null) walk(s, 800); } }); }
	var trip = 0; function walk(m, ms) { if (!r) return; var my = ++trip; busy = true; if (phone && sh && sh.height === 'full') sh.to('half'); Promise.resolve(r.go(m, K.reduced() ? 0 : ms || 700)).then(function () { if (my !== trip) return; busy = false; settle(); }); }

	function sw(cls, a, b) { return el('div', 'm-c ' + cls, [el('i', 'sw'), el('b', '', a), el('span', '', b)]); }
	/* two pairs, in the cut's own colours: what was paid by this month, and what is still to pay. One bar, one scale: the whole of it is every payment to the last */
	function pairs(q) {
		D.empty(split); if (D.hidden) { split.appendChild(el('div', 'm-pr', [el('span', 'p-lab', q.m === now ? 'Paid so far' : q.m < now ? 'Paid by then' : 'Paid by then, on this plan'), el('b', 'm-tt', K.pounds(q.paid))])); split.appendChild(el('div', 'm-cs', [sw('a', K.pounds(q.off), 'off the loan'), sw('b', K.pounds(q.interest), 'interest')])); return; }
		var bar = el('div', 'm-bar', [['a', q.off], ['b', q.interest]].map(function (p) { return el('i', p[0], null, { css: 'width:' + 100 * p[1] / ALL + '%' }); }), { 'aria-hidden': 'true' });
		split.appendChild(el('div', 'm-pr', [el('span', 'p-lab', q.m === now ? 'Paid so far' : q.m < now ? 'Paid by then' : 'Paid by then, on this plan'), el('b', 'm-tt', K.pounds(q.paid))])); split.appendChild(bar);
		split.appendChild(el('div', 'm-cs', [sw('a', K.pounds(q.off), 'off the loan'), sw('b', K.pounds(q.interest), 'interest')]));
		if (open) { split.appendChild(el('div', 'm-pr two', [el('span', 'p-lab', 'Still to pay'), el('b', 'm-tt', K.pounds(q.rest))])); split.appendChild(el('div', 'm-cs', [sw('c', K.pounds(q.left), 'the loan'), sw('d', K.pounds(q.due), 'interest')])); }
	}
	/* every step of the way: the figure, the plate and the pair; the sentence and the spoken one only once they have stopped */
	function lead(q) {
		D.put(fig, q.m === last ? K.pounds(0) : K.pounds(q.left)); D.put(note, q.m === now ? R.valueNote : q.m === last ? 'left to pay' : q.m === first ? 'borrowed' : 'left in ' + D.sayMonth(q.m));
		D.put(sub, q.m === now ? 'Ends ' + st.ends.say + ' · ' + R.chips[0].text.replace(' of plan', '') : K.pounds(q.paid) + ' paid · ' + K.pounds(q.interest) + ' interest');
	}
	function tell(m, done) {
		var q = at(m); here = q.m; lead(q); D.put(title, name(q.m)); home.hidden = q.m === now; pairs(q);
		D.put(say, line(q), q.m === fix ? 1 : null); prev.disabled = q.m === first; next.disabled = q.m === last; if (sky) sky.free(ID, q.m === last); if (cut) cut.go(q); head.classList.toggle('yours', q.m === last); hero.classList.toggle('yours', q.m === last); plates();
		var ring = done ? RING[q.m] || '' : ''; if (ring !== rung) { rung = ring; K.$$('[data-stat],[data-ev]').forEach(function (n) { n.classList.toggle('p-on', ring.split(' ').indexOf(n.dataset.stat || n.dataset.ev) >= 0); }); }
		if (done) D.say(spoken(q) + ' ' + line(q));
	}
	/* where the walker stands on a fact of the page, the fact is ringed */
	var rung = '', RING = {}; RING[first] = 'first'; RING[over] = 'overpaid below'; RING[fix] = 'fixed rate then'; RING[last] = 'ends';
	function settle() { tell(r.t, true); }

	/* ---------- the plates on the picture: the walker's month, the last month, and the two flags; each a press ---------- */
	var due = 0; function plates() { if (due) return; due = requestAnimationFrame(function () { due = 0; if (L && r) L.put(list()); }); }
	function list() {
		var q = at(r.t), a = [], big = !phone, up = big ? 32 : 26, h = sky.at(ID), yours = q.m === last; if (open) return a;
		if (!yours) a.push({ id: 'walk', text: name(q.m), sub: D.hidden ? null : K.pounds(q.left) + ' left', x: r.x(r.t), y: r.y(r.t) - up, r: up, side: 'up' });
		if (h) a.push({ id: 'house', text: yours ? 'The house is yours' : ON, sub: yours ? st.ends.say : 'yours in ' + st.ends.say, x: h.x, y: h.y, r: h.r * 0.86, side: 'up', go: function () { walk(yours ? now : last, 1100); }, label: ON + ', yours in ' + st.ends.say + '. ' + (yours ? 'Back to today' : 'Walk there') });
		if (!yours && q.m !== over) a.push({ id: 'over', text: ev.overpaid.say + ' overpaid', sub: D.sayMonth(over), tone: 'c2', x: r.x(over), y: r.y(over) + 8, r: 6, side: 'down', go: function () { walk(over, 700); }, label: ev.overpaid.say + ' overpaid, ' + D.sayMonth(over) + '. Walk there' });
		if (!yours && q.m !== fix) a.push({ id: 'fix', text: 'Fixed rate ends', sub: D.sayMonth(fix), x: r.x(fix), y: r.y(fix) + 8, r: 6, side: 'down', go: function () { walk(fix, 700); }, label: 'Fixed rate ends, ' + D.sayMonth(fix) + '. Walk there' });
		return a;
	}
	function kept() { var b = scene.getBoundingClientRect(), a = []; if (sky) { var s = sky.at(ID); if (s) a.push({ l: s.x - s.r * 0.68, r: s.x + s.r * 0.86, t: s.y - s.r * 0.66, b: s.y + s.r * 0.72 }); } if (r && here !== last) a.push({ l: r.x(r.t) - 14, r: r.x(r.t) + 18, t: r.y(r.t) - (phone ? 42 : 56), b: r.y(r.t) }); [side, H('back')].concat(phone ? look : []).forEach(function (n) { var c = n.getBoundingClientRect(); if (c.width && c.height && c.top < b.bottom) a.push({ l: c.left - b.left, r: c.right - b.left, t: c.top - b.top, b: c.bottom - b.top }); }); return a; }

	/* ---------- look inside: the mountain cut open, on the mountain's own scale ----------
	   At each month, from the ground up: the loan still to pay, the interest still to come, and, once walked, the interest paid and the loan paid off. The four always come to the same: every payment
	   there is, first to last. So the beds slope down as the walk goes on and what is paid grows over them */
	function Cut() {
		var x1 = r.x(last), base = r.y(last), k = (base - r.y(first)) / borrowed, roof = phone ? 22 : 30; if (base - ALL * k < roof) k = (base - roof) / ALL; var W0 = scene.clientWidth, HH = scene.clientHeight, id = 'm-cut', c = {};
		function y(n) { return base - n * k; } function xy(m, n) { return r.x(m).toFixed(1) + ' ' + y(n).toFixed(1); }
		function band(lo, hi) { var a = '', b = ''; a = 'M-6 ' + y(hi(0)).toFixed(1); b = ' L-6 ' + y(lo(0)).toFixed(1); t.forEach(function (m, i) { a += ' L' + xy(m, hi(i)); b = ' L' + xy(m, lo(i)) + b; }); return a + b + ' Z'; } function edge(f) { return 'M-6 ' + y(f(0)).toFixed(1) + ' ' + t.map(function (m, i) { return 'L' + xy(m, f(i)); }).join(' '); }
		var due0 = I[I.length - 1], loan = function (i) { return v[i]; }, both = function (i) { return v[i] + due0 - I[i]; }, paidI = function (i) { return v[i] + due0; }, all = function () { return ALL; }, zero = function () { return 0; }, beds = '', drift = '', n;
		for (n = 50000; n < borrowed; n += 50000) beds += 'M-6 ' + y(n).toFixed(1) + ' H' + x1; [0.33, 0.66].forEach(function (f) { drift += edge(function (i) { return v[i] + (due0 - I[i]) * f; }) + ' '; });
		var wipe = sv('rect', { x: -6, y: 0, width: 10, height: HH }), svg = sv('svg', { 'class': 'm-cut', width: W0, height: HH, viewBox: '0 0 ' + W0 + ' ' + HH, 'aria-hidden': 'true' }, [
			sv('defs', {}, ['a', 'b'].map(function (q) { return sv('pattern', { id: id + 'p' + q, width: 7, height: 7, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, [sv('rect', { width: 7, height: 7, 'class': 'c-' + q }), sv('path', { d: 'M0 0V7', 'class': 'c-h' + q })]); }).concat([sv('clipPath', { id: id + 'l' }, [sv('path', { d: band(zero, loan) })]), sv('clipPath', { id: id + 'w' }, [wipe])])),
			sv('path', { d: edge(all), 'class': 'c-top' }),
			sv('g', { 'clip-path': 'url(#' + id + 'w)' }, [sv('path', { d: band(both, paidI), fill: 'url(#' + id + 'pb)' }), sv('path', { d: band(paidI, all), fill: 'url(#' + id + 'pa)' }), sv('path', { d: edge(paidI), 'class': 'c-e' }), sv('path', { d: edge(all), 'class': 'c-e' })]),
			sv('path', { d: band(zero, loan), 'class': 'c-c' }), sv('path', { d: beds, 'class': 'c-bed', 'clip-path': 'url(#' + id + 'l)' }), sv('path', { d: band(loan, both), 'class': 'c-d' }), sv('path', { d: drift, 'class': 'c-dr' }), sv('path', { d: edge(loan), 'class': 'c-e' }), sv('path', { d: edge(both), 'class': 'c-e' })
		]);
		var post = el('i', 'm-post'), box = el('div', 'm-cutbox', [svg, post]), tags = {}, ties = sv('svg', { 'class': 'm-ties', width: W0, height: HH, 'aria-hidden': 'true' }); box.appendChild(ties); scene.insertBefore(box, L.box);
		['a', 'b', 'd', 'c'].forEach(function (q) { tags[q] = el('span', 'm-tag ' + q); box.appendChild(tags[q]); });
		var WORD = { a: ' off the loan', b: ' interest paid', d: ' interest to come', c: ' loan left' };
		/* the four figures stand beside the post: what is paid on the walked side, what is to come on the other, each tied to its bed */
		c.go = function (q) {
			var x = r.x(q.m), at0 = { c: q.left / 2, d: q.left + q.due / 2, b: q.left + due0 - q.interest / 2, a: ALL - q.off / 2 }, amount = { a: q.off, b: q.interest, c: q.left, d: q.due }, sides = { l: [], r: [] }; wipe.setAttribute('width', Math.max(0, x + 6)); post.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y(ALL).toFixed(1) + 'px)'; post.style.height = ALL * k + 'px'; D.empty(ties);
			Object.keys(tags).forEach(function (z) { var n = tags[z], on = amount[z] >= 1; n.hidden = !on; if (!on) return; var s = K.pounds(amount[z]) + WORD[z]; if (n.dataset.s !== s) { n.dataset.s = s; D.empty(n); n.appendChild(el('b', '', K.pounds(amount[z]))); n.appendChild(document.createTextNode(WORD[z])); } n.w = n.offsetWidth; n.h = n.offsetHeight; });
			var room = W0 - (phone ? 0 : pad().right - 26), wide = Math.max.apply(null, Object.keys(tags).map(function (z) { return tags[z].w || 0; })) + 22;
			['a', 'b', 'd', 'c'].forEach(function (z) { if (tags[z].hidden) return; var s = x + wide < room - 4 || x < room / 2 ? 'r' : 'l'; sides[s].push(z); });
			['l', 'r'].forEach(function (s) { var list = sides[s], low = base - 4, i, ys = list.map(function (z) { return y(at0[z]); }); for (i = 1; i < ys.length; i++) ys[i] = Math.max(ys[i], ys[i - 1] + 32); for (i = ys.length - 1; i >= 0; i--) { ys[i] = Math.min(ys[i], low - 14 - 32 * (ys.length - 1 - i)); } ys = ys.map(function (q) { return Math.max(16, q); });
				list.forEach(function (z, i) { var n = tags[z], tx = Math.max(4, Math.min(room - 4 - n.w, s === 'l' ? x - 18 - n.w : x + 18)); n.style.transform = 'translate(' + tx.toFixed(1) + 'px,' + (ys[i] - n.h / 2).toFixed(1) + 'px)'; ties.appendChild(sv('path', { d: 'M' + x.toFixed(1) + ' ' + y(at0[z]).toFixed(1) + ' L' + (s === 'l' ? x - 18 : x + 18).toFixed(1) + ' ' + ys[i].toFixed(1) })); ties.appendChild(sv('circle', { cx: x.toFixed(1), cy: y(at0[z]).toFixed(1), r: 4 })); }); });
		};
		c.free = function () { box.remove(); }; c.box = box; c.svg = svg; c.from = y(borrowed); return c;
	}
	function inside(on, quiet) {
		if (on === open || (on && D.hidden)) return; open = on; look.setAttribute('aria-expanded', on); D.put(K.$('span', look), on ? 'Close it up' : 'Look inside'); hero.classList.toggle('looking', on);
		if (on) {
			if (phone && sh.height === 'full') sh.to('half'); cut = Cut(); cut.go(at(here)); var x = r.x(here), all = '0% 0% 0% 0%';
			/* the paper parts at the walker's month, both ways, then the four figures come */
			K.play(cut.svg, [{ clipPath: 'inset(0 ' + (scene.clientWidth - x) + 'px 0 ' + x + 'px)' }, { clipPath: 'inset(' + all + ')' }], 620, { easing: K.ease.sheet }); K.$$('.m-tag', cut.box).forEach(function (n, i) { var z = n.style.transform; K.play(n, [{ opacity: 0, transform: z + ' translateY(10px)' }, { opacity: 1, transform: z }], 300, { delay: 260 + i * 60 }); });
		} else if (cut) { var c = cut, w = scene.clientWidth, xx = r.x(here); cut = null; if (quiet || K.reduced()) c.free(); else K.play(c.svg, [{ clipPath: 'inset(0 0 0 0)' }, { clipPath: 'inset(0 ' + (w - xx) + 'px 0 ' + xx + 'px)' }], 300, { easing: K.ease.out, fill: 'both' }).then(c.free); K.$$('.m-tag,.m-post,.m-ties', c.box).forEach(function (n) { n.remove(); }); }
		pairs(at(here)); plates(); if (on) D.say(K.pounds(at(now).rest) + ' still to pay in all: ' + K.pounds(R.value.n) + ' of the loan and ' + st.interest.say + ' of interest.');
	}

	/* ---------- the sheets ---------- */
	function payments(e) {
		var by = {}, out = [el('div', 'm-bar big', [el('i', 'a', null, { css: 'width:' + 100 * W.repaid_n / (W.repaid_n + W.interest_n) + '%' }), el('i', 'b', null, { css: 'width:' + 100 * W.interest_n / (W.repaid_n + W.interest_n) + '%' })], { 'aria-hidden': 'true', hidden: D.hidden ? '' : null }), el('div', 'm-cs', [sw('a', W.repaid_so_far, 'off the loan (' + W.repaid_share + ')'), sw('b', W.of_it_interest, 'was interest')])]; W.by_year.forEach(function (y) { by[y.year] = y; });
		var jump = el('div', 'm-jump', R.payments.years.map(function (y) { return el('button', '', y.year, { type: 'button', 'aria-label': 'Go to ' + y.year, go: function () { var b = pop.body, n = K.$('[data-year="' + y.year + '"]', b); if (pop.to) pop.to(1); b.scrollTo({ top: b.scrollTop + n.getBoundingClientRect().top - b.getBoundingClientRect().top, behavior: K.reduced() ? 'auto' : 'smooth' }); } }); })); out.push(jump);
		R.payments.years.forEach(function (y) { var s = by[y.year]; out.push(el('section', 'm-year', [el('h3', 'p-gh', [el('span', '', y.year), el('span', 'p-lab', y.said)]), s ? el('p', 'p-lab m-sp', K.pounds(s.off_the_loan) + ' off the loan, ' + K.pounds(s.interest) + ' interest') : null].concat(y.rows.map(function (r) { return el('div', 'm-pay' + (r.what === 'Payment' ? '' : ' hot'), [el('span', '', r.on), r.what === 'Payment' ? null : el('span', 'p-lab', r.what), el('b', '', r.say)]); })), { 'data-year': y.year })); });
		out.push(el('h3', 'p-gh', 'Events')); out.push(el('ul', '', R.events.rows.map(function (r) { return D.event(r, D.EVIC[r.id]); })));
		var pop = D.pop(R.payments.said, 'Worked from ' + R.payments.worked_from, el('div', 'm-pays', out), e.currentTarget, 'c2');
	}

	/* ---------- the picture's room ----------
	   A laptop: the whole card's width, the sheet a card at its right. A phone: the picture is the screen, down to the sheet's edge; when the sheet comes up the page's own head goes, so the picture keeps its room */
	var at0 = 0, low = 0, tall = 'low';
	function pad() { return phone ? { top: 64, right: 0, bottom: 30, left: 0 } : { top: 70, right: floats() ? side.offsetWidth + 26 : 0, bottom: 0, left: 0 }; }
	function floats() { return getComputedStyle(side).position === 'absolute'; }
	function size() {
		phone = !Sheet.wide(); var s = K.scroller; hero.style.height = hero.style.marginBottom = scene.style.height = scene.style.transform = ''; if (!phone || !s) return;
		at0 = Math.round(hero.getBoundingClientRect().top - s.getBoundingClientRect().top + s.scrollTop); var view = s.clientHeight, seen = view - at0 - (low = sh ? sh.px('low') : 200) + 34; hero.style.height = view + 'px'; tail = Math.min(0, at0 + hero.offsetHeight - s.scrollHeight); scene.style.height = Math.max(300, seen) + 'px'; room(tall);
	}
	/* with the sheet low the page ends at the sheet, so nothing scrolls to a bare sky; with it up the page is taller by its own head, which goes up under it */
	var tail = 0, later = 0; function room(h) { if (!phone) return; var view = K.scroller.clientHeight; clearTimeout(later); hero.style.height = (h === 'low' || K.device === 'iphone' ? view - at0 : view) + 'px'; hero.style.marginBottom = tail + 'px'; }
	/* the sheet at half: the page goes up under its head by as much, and the picture stands on the sheet's edge as before */
	function lift(h) {
		if (!phone || !K.scroller || h === 'full') return; var s = K.scroller, up = h !== 'low', y = up && K.device !== 'iphone' ? at0 : 0, was = scene.offsetHeight, now = Math.max(300, s.clientHeight - at0 + y - sh.px(h) + 34);
		hero.classList.toggle('tuck', up); clearTimeout(later); if (up) room(h); else later = setTimeout(function () { room('low'); }, K.reduced() ? 0 : 480);
		/* the picture is drawn again for the room it has, and goes with the sheet from where its ground was */
		if (Math.abs(now - was) > 2) { scene.style.height = now + 'px'; refit(); if (r && !K.reduced()) K.play(scene, [{ transform: 'translateY(' + (was - now) + 'px)' }, { transform: 'none' }], 420, { easing: K.ease.sheet }); }
		if (Math.abs(s.scrollTop - y) > 1) s.scrollTo({ top: y, behavior: K.reduced() ? 'auto' : 'smooth' }); }
	function stand() { if (sh) sh.free(); body.appendChild(read); if (phone) { hero.insertBefore(look, scene); body.appendChild(under); } else { acts.insertBefore(look, acts.firstChild); D.rec.insertBefore(under, H('status')); } sh = Sheet.stand({ into: side, head: head, body: body, at: 'low', half: 0.5, label: R.title + ', month by month', onheight: function (h) { tall = h; if (phone && Math.abs(sh.px('low') - low) > 1) { size(); refit(); } lift(h); } }); sh.node.classList.add('m-sht'); sh.node.style.setProperty('--hd', head.offsetHeight + 34 + 'px'); sh.node.dataset.tone = 'c2'; D.field(sh.node, 'c2', 0); }

	function paint() {
		var was = r ? r.t : now, looked = open; if (open) inside(false, true); phone = !Sheet.wide(); D.above(phone); lead(at(was)); if (!sh || sh.wide === phone) stand(); size(); [sky && sky.free_all, r && r.free, L && L.free].forEach(function (f) { if (f) f(); }); r = sky = L = null; D.empty(scene); if (phone) lift(tall);
		var p = pad(), o = { host: scene, t: t, sheets: [{ id: ID, tone: 'c2', nth: 0, v: v }], now: now, near: { t: now, share: 0.42 }, ghost: D.hidden ? null : { t: [first].concat(R.original_plan.map(function (q) { return D.month(q.month); })), v: [borrowed].concat(R.original_plan.map(function (q) { return q.left; })), say: 'The first plan, to ' + D.sayMonth(planEnd) }, end: last, hidden: D.hidden, night: D.dark(), calm: K.reduced(), pad: p,
			label: 'Walk through the mortgage, month by month', say: function (m) { var q = at(m); return spoken(q) + ' ' + line(q); }, marks: [{ t: over, id: 'over', kind: 'flag', tone: 'c2', say: ev.overpaid.say + ' overpaid, ' + D.sayMonth(over) }, { t: fix, id: 'fix', kind: 'lamp', tone: 'c2', say: 'Fixed rate ends, ' + D.sayMonth(fix) }, { t: last, id: ID, kind: 'end', tone: 'c2', say: 'Last payment, ' + st.ends.say }] };
		var wide = scene.clientWidth - p.right; r = Ridge(o); notches(); sky = Sky({ host: scene, ridge: r, isles: [{ id: ID, what: 'house', tone: 'c2', name: ON, say: 'Ends ' + st.ends.say, end: last }], front: ID, tag: false, at: Math.min(r.x(last) / wide, 1 - (phone ? 82 : 124) / wide), size: phone ? 158 : 232, calm: K.reduced(), night: D.dark(), pad: p });
		L = D.labels(scene, [], { avoid: kept });
		r.on('move', function (m) { if (open && !cut) return; tell(m, false); }); r.on('let', function () { if (!busy) settle(); }); r.on('mark', function (id) { walk(id === 'over' ? over : id === 'fix' ? fix : last, 700); }); r.on('press', function (e) { if (e.t !== here) walk(e.t, 500); }); r.on('frame', function () { nick(); plates(); }); sky.on('frame', plates); sky.on('press', function () { walk(here === last ? now : last, 1000); });
		if (was !== now) r.go(was, 0); look.hidden = D.hidden; D.put(key, D.hidden ? 'Heights are not drawn to the figures while amounts are hidden.' : 'Height is what is left. Each notch is a payment. The dashes are the first plan, ' + R.chips[0].text.replace(' ahead of plan', '') + ' longer.'); tell(was, true); if (looked && !D.hidden) inside(true);
	}
	/* a new height for the picture: the mountain, its notches, its ground and the house together, and the cut again if it was open */
	function refit() { if (!r) return; var was = open; if (was) inside(false, true); r.fit(); notches(); sky.fit(); plates(); if (was) inside(true); }
	/* a notch in the ridge for every payment made, the longer one the overpayment's month; and on the ground a few years, and how to read the picture */
	var KEY = [['Height: what is left', 'Notch: a payment'], ['Dashes: the first plan', 'Years drawn closer']], cuts = null, land = null;
	var ridgeY = null; function nick() { if (!r || !cuts) return; var y = r.y(first), d = '', i; if (ridgeY !== null && Math.abs(y - ridgeY) < 0.4) return; ridgeY = y; for (i = 1; i <= N; i++) d += 'M' + r.x(t[i]).toFixed(1) + ' ' + (r.y(t[i]) - 0.5).toFixed(1) + ' v' + (t[i] === over ? 11 : phone ? 4.5 : 6); cuts.firstChild.setAttribute('d', d); }
	function notches() {
		var top = L ? L.box : null, w = scene.clientWidth, h = scene.clientHeight;
		if (!cuts || cuts.parentNode !== scene) { cuts = scene.insertBefore(sv('svg', { 'class': 'm-notch', 'aria-hidden': 'true' }, [sv('path', {})]), top); land = scene.insertBefore(el('div', 'm-ground', null, { 'aria-hidden': 'true' }), top); }
		cuts.setAttribute('width', w); cuts.setAttribute('height', h); ridgeY = null; nick(); land.style.top = r.shore.y + 'px'; D.empty(land);
		(phone ? [2030, 2040] : [2022, 2030, 2040]).forEach(function (y) { land.appendChild(el('span', 'yr', String(y), { css: 'left:' + r.x(y * 12).toFixed(1) + 'px' })); });
		if (!phone) KEY.forEach(function (k, n) { land.appendChild(el('span', 'ky', D.hidden ? (n ? k[1] : 'Heights are not drawn to the figures') : r.x(now) < 262 ? k[0] : k.join(' · '), { css: 'left:' + (n ? r.x(now) + 12 : 16) + 'px' })); });
	}
	function words() { var h = D.empty(H('words')); [el('h2', '', R.title), el('p', '', R.over + '. ' + R.sub + '.'), el('p', '', R.value.say + ' ' + R.valueNote + '. ' + R.chips[0].text + '.'), el('p', '', R.line)].forEach(function (n) { h.appendChild(n); }); }

	/* ---------- the page ---------- */
	D.rec.style.setProperty('--c', D.paint('c2', 0)); D.draw(function () {
		words(); D.empty(H('back')).appendChild(el('a', 'r-back', [D.icon('left'), el('span', '', 'All debts')], { href: D.href('debts') })); D.empty(H('stats')).appendChild(D.stats(R.stats.rows)); D.events(R, 3, { text: R.payments.open, go: payments }); D.side(R); D.empty(chips).appendChild(D.chip(R.chips[0].text, 'add', 'check')); paint();
	});
	/* the arrival: from the first day, down the ridge to today, once */
	function arrive() { if (K.reduced()) return; r.go(first, 0); K.later(function () { walk(now, 900); }, 60); }
	var dark = D.dark(); addEventListener('hashchange', function () { if (D.dark() !== dark) { dark = D.dark(); r.dark(dark); paint(); } }); K.onPlay(function () { if (open) inside(false, true); arrive(); }); arrive();
	document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && open && !Sheet.now()) { e.preventDefault(); inside(false); look.focus({ preventScroll: true }); } });
})();
