/* 2b, Slide through time. One slider, one gesture, three pages: Home and Debts take the months their schedules already hold,
   Assets takes each deposit's own day. Nothing is forecast: what has no date says it is kept at today's value. */
(function () {
	'use strict';
	var MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
	var FIRST = 2026 * 12 + 11, events = [], LAST = 226, render, at = 0, before = 0, glide = 0, root = document.documentElement;
	var num = function (f) { return Number(f.amount); }, set = function (n, t) { if (n && n.textContent !== t) n.textContent = t; };
	function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; }
	function name(m, long) { if (!m) return 'Today'; var k = FIRST + m, w = MONTH[k % 12]; return (long ? w : w.slice(0, 3)) + ' ' + Math.floor(k / 12); }
	function icon(d) { var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', d); s.appendChild(p); return s; }
	function hold(n) { return { n: n, was: n ? Array.prototype.slice.call(n.childNodes).map(function (c) { return c.cloneNode(true); }) : [] }; }
	function back(h) { if (h.n) { h.n.textContent = ''; h.was.forEach(function (c) { h.n.appendChild(c.cloneNode(true)); }); h.out = false; } }
	function put(h, m, text, cls) { if (!h.n) return; if (!m) { if (h.out) back(h); return; } h.out = true; if (cls) { if (!h.n.querySelector('.' + cls)) { h.n.textContent = ''; h.n.appendChild(el('span', cls, text)); } } else if (h.n.textContent !== text || h.n.children.length) h.n.textContent = text; }
	function event(m, kind, text) { if (m > 0 && m <= LAST) events.push({ m: m, kind: kind, text: text }); }

	/* Home: what is owed, net worth, the line, each loan's bar and the payouts */
	function home() {
		var p = K.data.page, months = p.months, owed = K.$('[data-testid="mp.home.owed"]'), net = K.$('[data-testid="mp.home.net"]'), now = K.$('[data-testid="mp.home.month"]');
		var cur = K.$('.hm-cur'), up = K.$('.hm-up'), gone = K.$('.hm-gone i'), two = K.$('.hm-two i'), split = K.$$('.hm-split > div span'), share = K.$('.hm-share');
		var sub = hold(K.$('.hm-loans .hm-sub span')), rows = K.$$('.hm-loan').map(function (li, i) { return { li: li, v: hold(K.$('.hm-v', li)), bar: K.$('.hm-bar i', li), loan: p.loans[i], end: p.loans[i].atMonth || 999 }; });
		var days = K.$$('.hm-day'), pays = p.payouts.items, segs = K.$$('.hm-strip u'), fig = K.$('.hm-fig'), say = hold(K.$('.hm-say'));
		rows.forEach(function (r) { event(r.loan.atMonth || 0, 'end', r.loan.name + ' is clear'); });
		pays.forEach(function (x) { event(x.atMonth, 'pay', x.name + ' pays ' + K.pounds(num(x.gets))); });
		return function (m) {
			var x = months[m], done = 0;
			set(owed, K.pounds(num(x.owed))); set(net, K.pounds(num(x.net))); set(now, name(m));
			cur.style.transform = 'translateX(' + m / LAST * 100 + '%)'; up.style.transform = 'translateY(' + (1 - x.up) * 100 + '%)'; gone.style.transform = 'translateX(' + (m / LAST * 100 - 100) + '%)'; two.style.transform = 'translateX(' + -x.owedShare * 100 + '%)';
			set(split[0], x.oursPct + ' ours'); set(split[1], x.owedPct + ' owed'); set(share, x.owedPct + ' of what we own is owed');
			put(sub, m, K.pounds(num(x.owed)) + ' left in ' + name(m) + ', if every payment is made');
			rows.forEach(function (r) {
				var clear = m >= r.end, left = r.loan.left[Math.min(m, r.loan.left.length - 1)];
				r.li.classList.toggle('done', clear); put(r.v, m, clear ? 'Clear' : K.pounds(num(left.fig)), clear ? 'tl-clear' : '');
				r.bar.style.transform = 'translateX(' + (clear ? -101 : (left.share - 1) * 100) + '%)';
				if (clear && before < r.end && m) K.play(r.v.n, [{ transform: 'scale(0.7)' }, { transform: 'scale(1.12)', offset: 0.5 }, { transform: 'none' }], 360);
			});
			pays.forEach(function (q, i) {
				var paid = m >= q.atMonth; if (paid) done += num(q.gets);
				if (days[i]) { if (paid && !days[i].classList.contains('hm-paid')) K.play(K.$('.hm-pad', days[i]), [{ transform: 'perspective(400px) rotateX(-70deg)' }, { transform: 'none' }], 380); days[i].classList.toggle('hm-paid', paid); }
				if (segs[i]) segs[i].classList.toggle('in', paid);
			});
			set(fig, K.pounds(done || num(p.payouts.total))); put(say, done, 'paid by ' + name(m));
		};
	}
	/* Debts: each loan's part empties where it stands, its row says what is left, the total falls */
	function debts() {
		var s = K.data.summary, months = s.runoff.months, parts = s.chart.switches[0].parts, total = num(s.hero.total);
		var lefts = months.map(function (x) { var o = {}; x.loans.forEach(function (l) { o[l.id] = num(l.fig); }); return o; }), big = K.$('.bigr .mp-num-hero'), alt = K.$('.bigr .mp-hl'), over = K.$('.hero .mp-over');
		var chart = K.$('.pc'), line = hold(K.$('.pc-cht p', chart)), segs = K.$$('.pc-bar .pc-seg', chart), labels = K.$$('.pc-barl span', chart).map(hold), altWas = alt && alt.textContent, overWas = over && over.textContent, box = K.$('.mp-chartbox'), cur;
		if (box) { cur = el('div', 'tl-cur'); box.appendChild(cur); }
		var rows = parts.map(function (p, i) {
			var b = K.$$('.pc-lrow', chart).filter(function (r) { return r.dataset.part === p.id; })[0] || K.$$('.pc-lrow', chart)[i], cover = el('b', 'tl-paid'), end = 999;
			if (segs[i]) segs[i].appendChild(cover);
			for (var m = 1; m < lefts.length; m++) if (!lefts[m][p.id]) { end = m; break; }
			event(end, 'end', p.label + ' is clear');
			var list = K.$$('a.rr').filter(function (a) { return a.title === p.label; })[0];
			return { id: p.id, now: num(p.fig), end: end, cover: cover, fig: hold(b && K.$('.pc-lv .mp-sub', b)), alt: hold(b && K.$('.pc-lv small', b)), pct: hold(b && K.$('.pc-ls', b)), list: list && K.$$('.rv span', list).map(hold), prog: list && K.$('.prog', list) };
		});
		var rate = num(s.hero.alt) / total, heads = K.$$('.adp *').filter(function (n) { return !n.children.length && n !== big && n.textContent.trim() === K.pounds(total); }).map(hold), caps = K.$$('.hsp .mp-cap').slice(0, 2).map(hold);
		return function (m) {
			var x = months[m], left = m ? num(x.left) : total;
			set(big, K.pounds(left)); if (alt) set(alt, m ? '\u20b9' + Math.round(num(x.alt || { amount: left * rate })).toLocaleString('en-IN') : altWas); if (over) set(over, m ? 'What we owe in ' + name(m, true) : overWas);
			put(line, m, K.pounds(left) + ' left in ' + name(m) + ', if every payment is made. Each part empties as its loan is paid.');
			heads.forEach(function (h) { put(h, m, K.pounds(left)); }); caps.forEach(function (h) { put(h, m, 'as today'); });
			if (cur) cur.style.transform = 'translateX(' + m / LAST * 100 + '%)';
			rows.forEach(function (r, i) {
				var v = m ? lefts[m][r.id] || 0 : r.now, clear = m >= r.end, pct = Math.max(clear ? 0 : 1, Math.round(v / r.now * 100)) + '%';
				r.cover.style.transform = 'scaleX(' + Math.min(1, Math.max(0, 1 - v / r.now)) + ')';
				put(r.fig, m, clear ? 'Clear' : K.pounds(v), clear ? 'tl-clear' : ''); put(r.alt, m, clear ? 'was ' + K.pounds(r.now) : 'of ' + K.pounds(r.now)); put(r.pct, m, clear ? '0%' : pct);
				if (labels[i] && labels[i].n && labels[i].was.length) put(labels[i], m, clear ? 'Clear' : pct);
				if (r.list) { put(r.list[0], m, clear ? 'Clear' : K.pounds(v), clear ? 'tl-clear' : ''); if (r.list[1]) put(r.list[1], m, 'in ' + name(m)); if (r.prog) r.prog.style.visibility = m ? 'hidden' : ''; }
				if (clear && before < r.end && r.fig.n) K.play(r.fig.n, [{ transform: 'scale(0.7)' }, { transform: 'scale(1.12)', offset: 0.5 }, { transform: 'none' }], 360);
			});
		};
	}
	/* Assets: a deposit reaches its day and its amount, as it stands today, moves from Fixed term to Liquid now */
	function assets() {
		var h = K.data.summary.hero, liquid = num(h.parts[0].fig), fixed = num(h.parts[1].fig), locked = num(h.parts[2].fig), sum = liquid + fixed + locked;
		var group = K.data.groups.filter(function (g) { return g.name === 'Deposits'; })[0], hsp = K.$('.hsp'), cells = K.$$('.hsp > div').map(function (d) { return { fig: K.$('.mp-hl', d), note: hold(K.$('.mp-cap', d)) }; });
		var dated = group.rows.filter(function (r) { return r.when; }).map(function (r) { var p = r.when.split('-').map(Number); return { m: Math.max(0, p[0] * 12 + p[1] - 1 - FIRST), v: num(r.alt && r.alt.currency === 'GBP' ? r.alt : r.fig), name: r.name }; });
		LAST = dated.reduce(function (a, d) { return Math.max(a, d.m); }, 0);
		var by = {}; dated.forEach(function (d) { (by[d.m] = by[d.m] || []).push(d); });
		Object.keys(by).forEach(function (m) { var v = by[m].reduce(function (s, d) { return s + d.v; }, 0); event(Math.max(1, Number(m)), 'pay', (by[m].length > 1 ? by[m].length + ' deposits reach their day, ' : 'A deposit reaches its day, ') + K.pounds(v)); });
		var wrap = el('div', 'tl-three'), bar = el('div', 'tl-bar'), key = el('div', 'tl-key'), lk = el('i', 'lk'), fx = el('i', 'fx'), lq = el('i', 'lq');
		[['Liquid now', '#FFFFFF'], ['Fixed term', 'var(--mp-coral, #FF7A5C)'], ['Locked', '#93A5C4']].forEach(function (k) { var n = el('span', '', k[0]); n.style.setProperty('--c', k[1]); key.appendChild(n); });
		bar.setAttribute('aria-hidden', 'true'); bar.appendChild(fx); bar.appendChild(lk); bar.appendChild(lq); wrap.appendChild(bar); wrap.appendChild(key); hsp.parentNode.insertBefore(wrap, hsp);
		var line = hold(K.$('.hero p')), kind = hold(K.$('.l5-kth[data-kind="deposits"] .l5-ktn .mp-ink2'));
		lk.style.transform = 'translateX(' + (liquid + fixed) / sum * 100 + '%)';
		return function (m) {
			var out = m ? dated.filter(function (d) { return d.m <= m; }) : [], v = out.reduce(function (s, d) { return s + d.v; }, 0), n = dated.length - out.length;
			set(cells[0].fig, K.pounds(liquid + v)); set(cells[1].fig, K.pounds(fixed - v)); fx.style.transform = 'translateX(' + (liquid + v) / sum * 100 + '%)'; lq.style.transform = 'scaleX(' + (liquid + v) / sum + ')';
			put(cells[0].note, m, v ? K.pounds(v) + ' from deposits' : 'as today'); put(cells[1].note, m, n ? n + ' still fixed' : 'all paid out'); put(cells[2].note, m, 'kept at today\u2019s value');
			put(line, m, 'Only deposits have a day, so only they move. Everything is kept at today\u2019s value.'); put(kind, m, out.length + ' of ' + dated.length + ' paid out by ' + name(m));
		};
	}
	render = { home: home, assets: assets, debts: debts }[K.page]();
	events.sort(function (a, b) { return a.m - b.m; });

	/* the slider: the near years get more room, because that is where things happen */
	var where = function (m) { return Math.sqrt(m / LAST); }, month = function (p) { return Math.round(LAST * p * p); };
	var tl = el('section', 'tl'), open = el('button', 'tl-open'), top = el('div', 'tl-top'), now = el('b', 'tl-now'), say = el('span', 'tl-say'), home0 = el('button', 'tl-back', 'Today'), row = el('div', 'tl-line'), prev = el('button', 'tl-step'), next = el('button', 'tl-step'), rail = el('div', 'tl-rail'), range = el('input'), car = el('div', 'tl-car'), fill = el('div', 'tl-done'), live = el('p', 'tl-live');
	tl.setAttribute('aria-label', 'Slide through time'); open.appendChild(icon('M3 12h18M8 8l-5 4 5 4M16 8l5 4-5 4')); open.appendChild(document.createTextNode('Slide through time'));
	prev.appendChild(icon('m15 18-6-6 6-6')); next.appendChild(icon('m9 18 6-6-6-6')); prev.setAttribute('aria-label', 'What happened before'); next.setAttribute('aria-label', 'What happens next'); [open, home0, prev, next].forEach(function (b) { b.type = 'button'; });
	range.type = 'range'; range.min = 0; range.max = 1000; range.step = 1; range.setAttribute('aria-label', 'Month'); live.setAttribute('aria-live', 'polite');
	rail.appendChild(range); rail.appendChild(el('div', 'tl-base')); rail.appendChild(fill);
	events.forEach(function (e) { var i = el('i', 'tl-mark ' + e.kind); i.style.left = where(e.m) * 100 + '%'; e.node = i; rail.appendChild(i); });
	[0].concat((K.device === 'desk' ? [2028, 2030, 2033, 2037, 2041] : [2030, 2036]).map(function (y) { return y * 12 - FIRST; }), [LAST]).forEach(function (m, i, all) { var t = el('span', 'tl-tick', m ? String(Math.floor((FIRST + m) / 12)) : 'Today'); t.style.left = where(m) * 100 + '%'; rail.appendChild(t); });
	car.appendChild(el('i', 'tl-knob')); rail.appendChild(car); [now, say, home0].forEach(function (n) { top.appendChild(n); }); [prev, rail, next].forEach(function (n) { row.appendChild(n); }); [open, top, row, live].forEach(function (n) { tl.appendChild(n); });
	document.body.appendChild(tl);

	function words(m) {
		var here = events.filter(function (e) { return e.m === m; }), ahead = events.filter(function (e) { return e.m > m; })[0];
		if (here.length) return here.length > 2 ? here.length + ' things happen this month' : here.map(function (e) { return e.text; }).join('. ');
		return ahead ? 'Next, in ' + name(ahead.m) + ': ' + ahead.text : 'Nothing after this has a date';
	}
	function show(m) {
		before = at; at = m; var p = where(m), text = words(m);
		car.style.transform = 'translateX(' + p * 100 + '%)'; fill.style.transform = 'scaleX(' + p + ')'; range.value = Math.round(p * 1000); range.setAttribute('aria-valuetext', name(m, true) + '. ' + text);
		set(now, name(m)); set(say, text); prev.setAttribute('aria-disabled', m ? 'false' : 'true'); next.setAttribute('aria-disabled', events.some(function (e) { return e.m > m; }) ? 'false' : 'true'); home0.style.visibility = m || K.device !== 'desk' ? '' : 'hidden'; home0.textContent = m ? 'Today' : 'Close';
		events.forEach(function (e) { if (m >= e.m && before < e.m) K.play(e.node, [{ transform: 'scale(1)' }, { transform: 'scale(1.9)' }, { transform: 'scale(1)' }], 380); });
		render(m);
	}
	/* a step glides there, so the months between are seen to pass */
	function go(m, ms) {
		var id = ++glide, from = where(at), to = where(m), start = performance.now();
		if (K.reduced() || document.hidden) { show(m); live.textContent = name(m, true) + '. ' + words(m); return; }
		(function step(t) {
			if (id !== glide) return; var q = Math.min(1, Math.max(0, (t - start) / ms)), e = q < 0.5 ? 2 * q * q : 1 - Math.pow(-2 * q + 2, 2) / 2;
			show(q === 1 ? m : month(from + (to - from) * e)); if (q < 1) requestAnimationFrame(step); else live.textContent = name(m, true) + '. ' + words(m);
		})(start);
	}
	range.addEventListener('input', function () {
		glide++; var p = range.value / 1000, wide = 7 / Math.max(120, rail.clientWidth), near = events.filter(function (e) { return Math.abs(where(e.m) - p) < wide; })[0];
		show(near ? near.m : p < 0.02 ? 0 : month(p));
	});
	range.addEventListener('keydown', function (e) {
		var by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 12, PageDown: -12 }[e.key], to = e.key === 'Home' ? 0 : e.key === 'End' ? LAST : by ? Math.min(LAST, Math.max(0, at + by)) : null;
		if (to !== null) { e.preventDefault(); glide++; show(to); }
	});
	next.addEventListener('click', function () { var e = events.filter(function (x) { return x.m > at; })[0]; if (e) go(e.m, 620); });
	prev.addEventListener('click', function () { var e = events.filter(function (x) { return x.m < at; }).pop(); go(e ? e.m : 0, 620); });
	function rest(on, focus) { if (K.device === 'desk') return; tl.classList.toggle('rest', on); if (!on) K.play(tl, [{ transform: 'translateY(20px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 260); if (focus) (on ? open : range).focus({ preventScroll: true }); }
	function close(focus) { if (at) go(0, 520); else rest(true, focus); }
	open.addEventListener('click', function () { rest(false, true); look(); });
	home0.addEventListener('click', function () { close(true); });
	document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !tl.classList.contains('rest')) { if (at) { glide++; show(0); } rest(true, tl.contains(document.activeElement)); } });
	/* on a phone, opening it brings what it moves into view */
	function look() {
		var n = K.$({ home: '.hm-loans', assets: '.hero', debts: '.pc' }[K.page]); if (!n) return;
		K.scroller.scrollTop += n.getBoundingClientRect().top - (K.device === 'desk' ? 24 : K.device === 'iphone' ? 150 : 16);
	}
	K.onPlay(function () { glide++; show(0); rest(false); if (K.device !== 'desk' || K.page === 'debts') look(); var stops = events.filter(function (e, i, all) { return !i || e.m !== all[i - 1].m; }), a = stops[Math.min(2, stops.length - 1)], b = stops[Math.min(5, stops.length - 1)]; K.later(function () { go(a.m, 1300); }, 500); K.later(function () { go(b.m, 1500); }, 2900); });
	show(0); rest(true);
})();
