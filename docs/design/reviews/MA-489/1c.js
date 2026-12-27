/* MA-489, option 1c: its line in time. The words and figures come from kit/records.json; this file adds only the days
   between two dates it is given. One number, `cur`, says where the marker stands; everything on the line follows it. */
(function () {
	'use strict';
	var D = K.data, page = K.page, DAY = 864e5, MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
	var rec = document.getElementById('rec'), box = K.$('.c', rec), tl = K.$('#c-tl'), rds = K.$('.rds', rec), dayBox = K.$('.c-day', rec), say = K.$('#c-say');
	rec.setAttribute('aria-labelledby', 'c-t');
	document.documentElement.classList.toggle('c-calm', K.reduced());
	var utc = function (y, m, d) { return Date.UTC(y, m, d) / DAY; };
	var dayOf = function (text) { var p = text.split(' ').slice(-3); return utc(+p[2], MON.indexOf(p[1]), +p[0]); };
	var TODAY = utc(2026, 11, 27), TODAYS = 'Sun 27 Dec 2026', inr = function (n) { return '\u20b9' + Math.round(n).toLocaleString('en-IN'); };
	var ICON = {
		in: ['M12 17V3', 'm6 11 6 6 6-6', 'M19 21H5'], lock: ['M5 11h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2z', 'M7 11V7a5 5 0 0 1 10 0v4'], open: ['M5 11h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2z', 'M7 11V7a5 5 0 0 1 9.9-1'],
		house: ['M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8', 'M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z'],
		key: ['M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z', 'M16.5 7.5h.01'],
		wallet: ['M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1', 'M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4'], check: ['M20 6 9 17l-5-5'], x: ['M18 6 6 18', 'm6 6 12 12'], pen: ['M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z', 'm15 5 4 4']
	};
	function svg(tag, at, into) { var n = document.createElementNS('http://www.w3.org/2000/svg', tag); Object.keys(at).forEach(function (k) { n.setAttribute(k, at[k]); }); if (into) into.appendChild(n); return n; }
	function icon(name) { var s = svg('svg', { viewBox: '0 0 24 24', class: 'lc lc-s', 'aria-hidden': 'true' }); ICON[name].forEach(function (d) { svg('path', { d: d }, s); }); return s; }
	function el(tag, cls, kids, into) { var n = document.createElement(tag); if (cls) n.className = cls; [].concat(kids || []).forEach(function (k) { n.append(k); }); if (into) into.appendChild(n); return n; }
	/* words with every amount in its own span, so Hide amounts can cover it wherever it stands */
	function words(node, text) { text.split(/([\u20b9\u00a3][\d,]+)/).forEach(function (p, i) { if (i % 2) amount(el('span', 'am', p, node)); else if (p) node.append(p); }); return node; }

	/* ---- Hide amounts ---- */
	var hidden = false;
	function amount(n, text) {
		if (text !== undefined) n.dataset.amt = text; else if (!n.dataset.amt) n.dataset.amt = n.textContent;
		n.classList.toggle('hid', hidden); n.textContent = hidden ? '' : n.dataset.amt;
		if (hidden) { n.setAttribute('role', 'img'); n.setAttribute('aria-label', 'hidden amount'); } else { n.removeAttribute('role'); n.removeAttribute('aria-label'); }
	}
	function hide(on) { K.stop(); hidden = on; K.$$('.am', rec).forEach(function (n) { amount(n); }); box.classList.toggle('hidden-amounts', on); draw(true); }
	var shadow = document.getElementById('device'), eye = shadow && shadow.shadowRoot ? shadow.shadowRoot.querySelector('[aria-label="Hide amounts"]') : K.$('[data-testid="mp.head.hide"]');
	if (eye) eye.addEventListener('click', function () { hide(!hidden); eye.setAttribute('aria-pressed', String(hidden)); });

	/* ---- each record's days ---- */
	var S, ticks = [], dims = [], t0, t1, quarters = [];
	function months(from, to, name) { var a = new Date(from * DAY), y = a.getUTCFullYear(), m = a.getUTCMonth() + 1; for (;;) { var t = utc(y, m, 1); if (t > to) break; ticks.push({ t: t, text: name(new Date(t * DAY)), long: page === 'flat' && new Date(t * DAY).getUTCMonth() === 0 }); m++; } }
	if (page === 'deposit') {
		var q = D.quarters, a0 = dayOf(D.opened);
		quarters = q.map(function (x) { return { t: dayOf(x.day), n: x.n - 400000 }; });
		S = [
			{ t: a0, day: D.opened, fig: D.put_in, n: 400000, kind: 'put in', text: 'One year at ' + D.rate + ' ' + D.rate_note + '.', lab: '14 Apr', sub: 'put in', icon: 'in' },
			{ t: quarters[0].t, day: q[0].day, fig: q[0].value, n: q[0].n, kind: 'with interest by then', text: q[0].added + ' of interest added, the first of four.', lab: '14 Jul', sub: '+' + q[0].added },
			{ t: quarters[1].t, day: q[1].day, fig: q[1].value, n: q[1].n, kind: 'with interest by then', text: q[1].added + ' added: a little more, because the first interest earns too.', lab: '14 Oct', sub: '+' + q[1].added },
			{ t: TODAY, now: true, day: TODAYS, fig: q[1].value, n: q[1].n, kind: 'with interest so far', text: 'Interest is paid at maturity, in ' + D.days_left + ' days. Until then the record\u2019s value stays ' + D.put_in + '.', lab: 'Today', sub: '27 Dec' },
			{ t: quarters[2].t, day: q[2].day, fig: q[2].value, n: q[2].n, kind: 'with interest by then', text: q[2].added + ' is due to be added, at the rate agreed.', lab: '14 Jan', sub: '+' + q[2].added },
			{ t: quarters[3].t, day: D.matures, fig: D.at_maturity, n: D.at_maturity_n, kind: 'with all its interest', text: 'It unlocks, and all of it is paid: ' + D.earns_in_all + ' more than was put in.', lab: '14 Apr 2027', short: 'Apr 2027', sub: 'matures', icon: 'lock', lit: 'open' }
		];
		t0 = a0; t1 = S[5].t; months(t0, t1, function () { return ''; });
		dims = [{ a: t0, b: TODAY, text: D.days_gone + ' days gone', slim: D.days_gone + ' gone' }, { a: TODAY, b: t1, text: D.days_left + ' days to go', slim: D.days_left + ' to go' }];
	} else if (page === 'flat') {
		S = [
			{ t: dayOf(D.valued), day: D.valued, fig: D.value, kind: 'its value', text: 'Akash\u2019s valuation, given in the chat. It is the only one on record.', lab: '25 Nov 2026', sub: 'valued', icon: 'house' },
			{ t: TODAY, now: true, day: TODAYS, fig: D.equity.value, kind: 'their equity', text: 'The valuation less the ' + D.loan.left + ' drawn on the loan. The handover is ' + D.handover_in + ' away.', lab: 'Today', sub: '27 Dec' },
			{ t: utc(2029, 4, 15), day: D.handover, fig: D.at_completion.value, kind: 'price at completion', text: 'The price with its charges, not its value. What it will be worth then is not on record.', lab: D.handover, sub: 'handover', icon: 'key', turns: true }
		];
		t0 = S[0].t; t1 = utc(2029, 4, 31); months(t0, t1, function (d) { return d.getUTCMonth() === 0 ? String(d.getUTCFullYear()) : ''; });
		dims = [{ a: TODAY, b: S[2].t, text: D.handover_in + ' to go', slim: D.handover_in }];
	} else {
		S = [
			{ t: dayOf(D.as_of), day: D.as_of, fig: D.value, kind: 'in the account', text: 'The passbook\u2019s balance. It is the only one on record.', lab: '16 Apr', sub: 'balance', icon: 'wallet' },
			{ t: TODAY, now: true, day: TODAYS, fig: D.as_of_age.replace(' ago', ''), plain: true, kind: 'since that balance', text: 'Nothing newer is on record.', act: true, lab: 'Today', sub: '27 Dec' }
		];
		t0 = S[0].t; t1 = TODAY; months(t0, t1, function (d) { return MON[d.getUTCMonth()]; });
		dims = [{ a: t0, b: t1, text: D.as_of_age.replace(' ago', ' old') }];
	}
	var nowI = S.findIndex(function (s) { return s.now; }), at = nowI, cur = S[nowI].t;
	tl.setAttribute('aria-valuemax', S.length - 1);

	/* ---- the words of each day ---- */
	function reading(s, i) {
		var n = el('div', 'rd', [], null), h = el('p', 'rd-h', [], n);
		if (s.now) h.append(el('b', '', 'Today'), ' \u00b7 ' + s.day); else el('b', '', s.day, h);
		var f = el('p', 'rd-f', [], n); s.node = el('span', 'mp-num-l' + (s.plain ? '' : ' am'), s.fig, f); if (!s.plain) amount(s.node, s.fig);
		el('span', 'mp-sub', s.kind, f); words(el('p', 'rd-w', [], n), s.text);
		if (s.act) { var line = el('div', 'rd-a', n.lastChild, n), b = el('button', 'mp-btn mp-btn-tinted', [icon('pen'), 'Correct it', el('span', 'sr-only', ': the balance')], line); b.type = 'button'; b.addEventListener('click', function () { balance(b); }); }
		s.rd = n; return n;
	}
	S.forEach(function (s, i) { rds.appendChild(reading(s, i)); });

	/* ---- the line, drawn to the width there is ---- */
	var W = 0, P = 28, base, rise, LEAF = 50, PIN = 18, leaf, pin, face, bm, bd, goneG, w = {};
	function x(t) { return P + ((t - t0) / (t1 - t0)) * (W - 2 * P); }
	function made(t) { var n = 0; quarters.forEach(function (k) { if (t >= k.t) n = k.n; }); return n; }
	function y(t) { return base - (rise ? (made(t) / 28322) * rise : 0); }
	/* the marker climbs a step over a few pixels either side of it, not in one frame */
	function climb(t) { if (!rise) return base; var r = (6 / (W - 2 * P)) * (t1 - t0), u = 0; for (var i = -2; i <= 2; i++) u += y(t + (r * i) / 2); return u / 5; }
	function path(a, b, close) { var d = 'M' + x(a) + ' ' + y(a); quarters.forEach(function (k) { if (rise && k.t > a && k.t <= b) d += 'H' + x(k.t) + 'V' + y(k.t); }); d += 'H' + x(b); return close ? d + 'V' + base + 'H' + x(a) + 'Z' : d; }
	function draw(force) {
		var wide = tl.clientWidth; if (!wide || (!force && wide === W)) return; W = wide;
		var narrow = W < 540; P = narrow ? 26 : 40; rise = quarters.length && !hidden ? (narrow ? 30 : 44) : 0; base = 24 + LEAF + PIN + rise; /* 24: the spans' own line, above the leaf's top wherever it stands, so it never covers their words */
		tl.textContent = ''; tl.style.height = base + 54 + 'px';
		var s = svg('svg', { width: W, height: base + 22, 'aria-hidden': 'true' }, tl);
		dims.forEach(function (d) {
			var a = x(d.a), b = x(d.b), h = 9, t = el('span', 'dimt', d.text, tl); if (d.slim && t.offsetWidth + 16 > b - a) t.textContent = d.slim; if (t.offsetWidth + 16 > b - a) { t.remove(); return; }
			svg('path', { class: 'l-dim', d: 'M' + a + ' ' + (h - 5) + 'v10M' + a + ' ' + h + 'H' + b + 'M' + b + ' ' + (h - 5) + 'v10' }, s);
			t.style.transform = 'translate(' + ((a + b) / 2 - t.offsetWidth / 2) + 'px,' + (h - 9) + 'px)';
		});
		if (rise) svg('path', { class: 'l-base', d: 'M' + x(t0) + ' ' + base + 'H' + x(t1) }, s);
		ticks.forEach(function (k) { svg('path', { class: 'l-tick', d: 'M' + x(k.t) + ' ' + base + 'v' + (k.long ? 12 : 6) }, s); });
		svg('path', { class: 'l-ahead', d: path(TODAY, S[S.length - 1].t) }, s);
		goneG = svg('g', {}, s); if (rise) svg('path', { class: 'l-fill', d: path(t0, TODAY, true) }, goneG);
		svg('path', { class: 'l-gone', d: path(t0, TODAY) }, goneG);
		if (rise) quarters.forEach(function (k) { if (k.t <= TODAY) svg('path', { class: 'l-rise', d: 'M' + x(k.t) + ' ' + y(k.t - 1) + 'V' + y(k.t) }, goneG); });
		svg('path', { class: 'l-now', d: 'M' + x(TODAY) + ' ' + (y(TODAY) - 7) + 'v14' }, s);
		S.forEach(function (k) {
			k.tile = null; if (!k.icon) return;
			k.tile = el('span', 'stn' + (k.t > TODAY ? ' ahead' : '') + (k.turns ? ' turns' : ''), icon(k.icon), tl);
			k.tile.style.transform = 'translate(' + (x(k.t) - 14) + 'px,' + (y(k.t) - 14) + 'px)';
		});
		label(narrow);
		leaf = el('div', 'leaf', [], tl); face = el('div', 'face', [bm = el('b'), bd = el('i')], leaf); pin = el('i', 'pin'); leaf.prepend(pin);
		place(cur); mark();
	}
	/* the ledger in as many columns as there is width for: the rows keep their order, the cuts are where the tallest column is
	   shortest, and each column's rows share out what is left, so every column ends on the same line whatever the record holds */
	var cols = 0;
	function fit(force) {
		var led = K.$('.led', rec), wide = rec.clientWidth, n = wide < 560 ? 1 : wide < 900 ? 2 : 3; if (n === cols && !force) return; cols = n;
		var rows = K.$$('.row', led), one = K.$('dl', led); while (led.children.length > n) led.lastChild.remove(); while (led.children.length < n) led.appendChild(document.createElement('dl'));
		var dl = K.$$('dl', led); rows.forEach(function (r) { one.appendChild(r); });
		/* on a phone two short facts share a line; one left without a partner takes the whole line */
		var pair = 0; rows.forEach(function (r, i) { if (r.classList.contains('half')) r.dataset.half = ''; if (r.dataset.half === undefined) { pair = 0; return; } pair++; var next = rows[i + 1], more = next && (next.dataset.half !== undefined || next.classList.contains('half')); r.classList.toggle('half', n > 1 || pair % 2 === 0 || !!more); });
		if (n === 1) return;
		var h = rows.map(function (r) { return r.scrollHeight; }), best = null, m = rows.length;
		var cut = function (from, left, at) { if (left === 1) { var c = at.concat(m).map(function (v, i, a) { return sum(i ? a[i - 1] : 0, v); }), s = Math.max.apply(0, c) * 1e6 + c.reduce(function (x, y) { return x + y * y; }, 0); if (!best || s < best.s) best = { s: s, at: at }; return; } for (var i = from + 1; i <= m - left + 1; i++) cut(i, left - 1, at.concat(i)); };
		var sum = function (a, b) { return h.slice(a, b).reduce(function (x, y) { return x + y; }, 0); };
		cut(0, n, []); rows.forEach(function (r, i) { dl[best.at.filter(function (c) { return i >= c; }).length].appendChild(r); });
	}
	/* the words under the line: the ends first, then today, then the rest wherever there is room */
	function label(narrow) {
		var put = [], all = S.map(function (k, i) { return { t: k.t, rank: i === 0 || i === S.length - 1 ? 0 : k.now ? 1 : 2, a: narrow && k.short ? k.short : k.lab, b: hidden && k.sub.indexOf('+') === 0 ? 'interest' : k.sub, up: k.sub.indexOf('+') === 0 }; });
		ticks.forEach(function (k) { if (k.text) all.push({ t: k.t, rank: 3, a: k.text }); });
		all.sort(function (a, b) { return a.rank - b.rank; }).forEach(function (k) {
			var n = el('span', 'lab' + (k.rank === 3 ? ' quiet' : ''), k.a, tl); if (k.b) el('small', k.up ? 'up' : '', k.b, n);
			var ww = n.offsetWidth, l = Math.max(2, Math.min(W - ww - 2, x(k.t) - ww / 2)), gap = 8;
			var hit = function (v) { return put.filter(function (o) { return v < o.r + gap && v + ww + gap > o.l; })[0]; }, o = hit(l);
			if (o && k.rank < 3) { var side = k.t >= o.t ? o.r + gap + 4 : o.l - gap - 4 - ww; if (Math.abs(side - l) <= 72 && side >= 0 && side + ww <= W && !hit(side)) { l = side; o = null; } }
			if (o) { n.remove(); return; }
			put.push({ l: l, r: l + ww, t: k.t }); n.style.transform = 'translate(' + l + 'px,' + (base + 16) + 'px)';
		});
	}
	/* puts the marker on a day: its place, its height on the steps, and what the leaf reads */
	var drawing = false, aim = null, month = -1, turning = false;
	function place(t) {
		cur = t; var d = new Date(Math.round(t) * DAY), only = page === 'flat' && t > utc(2029, 3, 30), m = d.getUTCFullYear() * 12 + d.getUTCMonth(), px = x(t), py = climb(t);
		var text = only ? '2029' : String(d.getUTCDate());
		if (m !== month && month >= 0 && !turning && (aim === null || Math.abs(t - aim) < 40) && !K.reduced() && bm.textContent) turn();
		month = m; bm.textContent = MON[d.getUTCMonth()].toUpperCase(); bd.textContent = text; face.classList.toggle('mo', only);
		var lx = Math.max(0, Math.min(W - 46, px - 23)); leaf.style.transform = 'translate(' + lx + 'px,' + (py - PIN - LEAF) + 'px)';
		pin.style.transform = 'translateX(' + (px - lx) + 'px) scaleY(' + (S.some(function (s) { return s.tile && Math.abs(x(s.t) - px) < 13; }) ? 0.28 : 1) + ')';
		if (drawing) { drawing = t < TODAY - 0.01; goneG.style.clipPath = drawing ? 'inset(-60px ' + (x(TODAY) + 4 - px) + 'px -60px -60px)' : ''; }
		return text;
	}
	/* the old leaf turns up and over its binding; the new day is already under it */
	function turn() {
		turning = true; var old = face.cloneNode(true); old.classList.add('k-over'); leaf.appendChild(old);
		K.play(old, [{ transform: 'rotateX(0deg)' }, { transform: 'rotateX(96deg)' }], 220, { easing: 'cubic-bezier(0.4, 0, 0.8, 0.6)', fill: 'both' }).then(function () { old.remove(); turning = false; });
	}
	function mark() {
		S.forEach(function (s, i) {
			var on = i === at; s.rd.classList.toggle('on', on);
			if (s.tile) { s.tile.classList.toggle('on', on); if (s.lit) s.tile.replaceChildren(icon(on ? s.lit : s.icon)); }
		});
		K.$$('.row', rec).forEach(function (r) { r.classList.toggle('on', (r.dataset.at || '').split(' ').indexOf(String(at)) >= 0); });
		K.$$('.c-step .ib', rec).forEach(function (b) { b.setAttribute('aria-disabled', String(!S[at + +b.dataset.by])); });
		var s = S[at]; tl.setAttribute('aria-valuenow', at);
		tl.setAttribute('aria-valuetext', (s.now ? 'Today, ' : '') + s.day + ': ' + (hidden && !s.plain ? 'amount hidden' : s.fig) + ' ' + s.kind);
	}
	/* a new day's words arrive from the way the marker went; money that grew rolls, a different kind of figure only slides in */
	function swap(from, to) {
		at = to; mark(); var a = S[from], b = S[to], dir = to > from ? 1 : -1;
		K.play(b.rd, [{ transform: 'translateX(' + 14 * dir + 'px)' }, { transform: 'none' }], 260);
		if (!hidden && a.n && b.n && a.n !== b.n) K.roll(b.node, a.n, b.n, function (n) { return n === b.n ? b.fig : inr(n); }, 420);
		if (b.tile && b.t === t1 || b.turns) K.play(b.tile.firstChild, [{ transform: 'scale(0.7)' }, { transform: b.turns ? 'rotate(90deg)' : 'none' }], 340, { easing: K.ease.snappy });
	}
	function go(i, spoken) {
		i = Math.max(0, Math.min(S.length - 1, i)); var from = cur, was = at; K.stop(); turning = false; place(from); if (i !== was) swap(was, i);
		glide(from, S[i].t); if (spoken) say.textContent = tl.getAttribute('aria-valuetext');
	}
	function glide(from, to, ms) { aim = to; if (Math.abs(from - to) < 0.01) { place(to); return; } K.roll(bd, from, to, place, ms || Math.max(260, Math.min(560, 240 + Math.abs(x(to) - x(from)) * 0.4))); }

	/* ---- the finger, the keys and the two arrows ---- */
	function nearest(t) { var b = 0; S.forEach(function (s, i) { if (Math.abs(s.t - t) < Math.abs(S[b].t - t)) b = i; }); return b; }
	var down = null;
	function dayAt(e) { return t0 + ((e.clientX - down.left - P) / (W - 2 * P)) * (t1 - t0); }
	tl.addEventListener('pointerdown', function (e) { if (e.button) return; var r = tl.getBoundingClientRect(), g = e.clientX - r.left - x(cur); down = { x: e.clientX, left: r.left, id: e.pointerId, grip: Math.abs(g) < 30 ? g : 0, moved: false }; });
	tl.addEventListener('pointermove', function (e) {
		if (!down || e.pointerId !== down.id) return;
		if (!down.moved) { if (Math.abs(e.clientX - down.x) < 5) return; down.moved = true; tl.setPointerCapture(e.pointerId); tl.classList.add('drag'); var c = cur; K.stop(); aim = null; turning = false; place(c); down.left += down.grip; }
		var t = Math.max(t0, Math.min(S[S.length - 1].t, dayAt(e))), n = nearest(t); if (n !== at) { K.stop(); turning = false; swap(at, n); } place(t);
	});
	function up(e) { if (!down || e.pointerId !== down.id) return; var d = down; tl.classList.remove('drag'); if (d.moved) go(at); else if (e.type === 'pointerup') go(nearest(dayAt(e))); down = null; }
	tl.addEventListener('pointerup', up); tl.addEventListener('pointercancel', up);
	dayBox.addEventListener('keydown', keys); tl.addEventListener('keydown', keys);
	function keys(e) { var i = { ArrowRight: at + 1, ArrowUp: at + 1, ArrowLeft: at - 1, ArrowDown: at - 1, Home: 0, End: S.length - 1 }[e.key]; if (i === undefined) return; e.preventDefault(); go(i, this === dayBox); }
	K.$$('.c-step .ib', rec).forEach(function (b) { b.addEventListener('click', function () { if (b.getAttribute('aria-disabled') !== 'true') go(at + +b.dataset.by, true); }); });

	/* ---- the pop-up, a sheet on a phone ---- */
	function open(from, title, fill) {
		var d = el('dialog', 'mp c-dlg', [], document.body), box = el('div', 'in', [], d), h = el('h2', 'mp-hl', title), cross = el('button', 'x', icon('x')), shut = false;
		h.id = 'c-dt'; d.setAttribute('aria-labelledby', 'c-dt'); cross.type = 'button'; cross.setAttribute('aria-label', 'Close'); el('div', 'dh', [h, cross], box);
		function close(then) { if (shut) return; shut = true; var low = K.device !== 'desk'; K.play(d, [{ transform: 'none' }, { transform: low ? 'translateY(100%)' : 'translateY(10px)', opacity: low ? 1 : 0 }], 180, { easing: K.ease.out, fill: 'forwards' }).then(function () { d.close(); d.remove(); if (from && from.isConnected) from.focus(); if (typeof then === 'function') then(); }); }
		cross.addEventListener('click', close); d.addEventListener('cancel', function (e) { e.preventDefault(); close(); }); d.addEventListener('click', function (e) { if (e.target === d) close(); });
		fill(box, close); K.stop(); turning = false; d.showModal(); var first = K.$('input', d); if (first) { first.focus(); first.select(); }
		K.play(d, K.device === 'desk' ? [{ transform: 'translateY(12px) scale(0.98)', opacity: 0 }, { transform: 'none', opacity: 1 }] : [{ transform: 'translateY(100%)' }, { transform: 'none' }], K.device === 'desk' ? 220 : 340, { easing: K.ease.sheet });
	}
	function form(box, close, label, value, save, money) {
		var f = el('form', 'frm', [], box), l = el('label', '', label, f), i = el('input', '', [], l), err = el('p', 'err', [], f), b = el('div', 'bts', [], f), no = el('button', 'mp-btn mp-btn-tinted', 'Cancel', b), yes = el('button', 'mp-btn mp-btn-primary', 'Save', b);
		f.noValidate = true; i.value = value; i.autocomplete = 'off'; if (money) i.inputMode = 'numeric'; no.type = 'button'; err.hidden = true; err.setAttribute('role', 'alert');
		no.addEventListener('click', close);
		f.addEventListener('submit', function (e) { e.preventDefault(); var v = i.value.trim(), n = Number(v.replace(/[^\d.]/g, '')); if (!v || (money && !(n > 0))) { err.hidden = false; err.textContent = money ? 'Type the balance as a number.' : 'Type it first, or cancel.'; i.focus(); return; } close(function () { save(money ? Math.round(n) : v); }); });
		return f;
	}
	var edited = false;
	function lightUp(row) { K.play(row, [{ transform: 'translateX(8px)' }, { transform: 'none' }], 260); }
	rec.addEventListener('click', function (e) {
		var b = e.target.closest('button'); if (!b) return; var row = b.closest('.row');
		if (b.hasAttribute('data-edit')) { var v = K.$('.v', row), name = K.$('dt', row).textContent; open(b, 'Correct ' + name.charAt(0).toLowerCase() + name.slice(1), function (box, close) { form(box, close, name, v.textContent, function (t) { edited = true; v.textContent = t; var c = K.$('[data-copy]', row); if (c) c.dataset.copy = t; lightUp(row); }); }); }
		else if (b.hasAttribute('data-balance')) balance(b);
		else if (b.dataset.copy) { if (navigator.clipboard) navigator.clipboard.writeText(b.dataset.copy).catch(function () {}); var was = b.firstElementChild; if (b.classList.contains('done')) return; b.classList.add('done'); b.replaceChildren(icon('check')); say.textContent = 'Copied'; K.play(b.firstChild, [{ transform: 'scale(0.5)' }, { transform: 'none' }], 180, { easing: K.ease.snappy }); setTimeout(function () { b.classList.remove('done'); b.replaceChildren(was); }, 1600); }
		else if (b.dataset.file !== undefined) file(b, b.dataset.file);
		else if (b.dataset.add) open(b, 'Add ' + b.dataset.add.charAt(0).toLowerCase() + b.dataset.add.slice(1), function (box, close) { form(box, close, b.dataset.add, '', function (t) { add(b, t); }); });
		else if (b.classList.contains('foldb')) { var on = b.getAttribute('aria-expanded') !== 'true', m = K.$('#c-more', rec); b.setAttribute('aria-expanded', String(on)); m.hidden = !on; if (on) { K.play(m, [{ clipPath: 'inset(0 0 100% 0)', transform: 'translateY(-6px)' }, { clipPath: 'inset(0 0 0% 0)', transform: 'none' }], 260); var s = K.scroller, r = m.getBoundingClientRect(), low = (K.device === 'iphone' ? 764 : innerHeight - (K.device === 'phone' ? 84 : 16)); if (s && r.bottom > low) s.scrollBy({ top: r.bottom - low, behavior: K.reduced() ? 'auto' : 'smooth' }); } }
	});
	/* a detail that is filled in leaves the fold and takes its row in the ledger */
	function add(b, text) {
		edited = true; var name = b.dataset.add, led = K.$$('.led dl', rec).pop(), pen = el('button', 'ib', icon('pen')), v = el('span', 'v', text); pen.type = 'button'; pen.setAttribute('data-edit', ''); pen.setAttribute('aria-label', 'Correct ' + name);
		var row = el('div', 'row', [el('dt', '', name), el('dd', '', [el('span', 'vv', v), el('span', 'as', pen)])], led); b.closest('li').remove();
		var left = K.$$('#c-more li', rec); K.$('.cnt', rec).textContent = left.length; K.$('.names', rec).textContent = left.map(function (l) { return (l.querySelector('[data-add]') || { dataset: { add: 'Read from' } }).dataset.add; }).join(', ');
		fit(true); lightUp(row); pen.focus();
	}
	/* the kept slip, with the line a figure came from drawn under */
	function file(b, lit) {
		var f = D.files[0]; open(b, f.name, function (box) {
			var p = el('div', 'slip', el('b', '', 'Banyan Post, Park Road'), box), map = { Amount: D.put_in, Opened: D.opened, 'Matures or ends': D.matures };
			Object.keys(map).forEach(function (k) { words(el('span', '', []), ''); var r = el('p', !lit || lit === k ? 'lit' : '', [], p); el('span', '', { Amount: 'Amount', Opened: 'Opening date', 'Matures or ends': 'Maturity date' }[k], r); words(el('span', '', [], r), map[k]); });
			el('p', 'mp-foot mp-ink2', f.note + ', sent Mon 14 Dec 2026. ' + f.gave, box);
		});
	}
	/* the one thing to do about an old balance: today's end of the line becomes a balance too */
	function balance(b) { open(b, 'Correct the balance', function (box, close) { form(box, close, 'Balance today, in rupees', hidden ? '' : inr(bal), saved, true); }); }
	var bal = 64250, rest = 150000;
	function saved(n) {
		edited = true; var old = bal, s = S[1], v = K.$('#c-v .am', rec), f = inr(n); bal = n; K.stop(); turning = false;
		amount(v, f); if (!hidden && old !== n) K.roll(v, old, n, inr);
		K.$('#c-alt', rec).textContent = ''; words(K.$('#c-alt', rec), '\u00a3' + Math.round(n / 121).toLocaleString('en-GB') + ' \u00b7 on ' + TODAYS);
		var set = function (key, val, note) { var r = K.$('[data-key="' + key + '"]', rec), o = K.$('.v', r); o.textContent = ''; words(o, val); if (note) { o = K.$('.n', r); o.textContent = ''; words(o, note); } };
		set('read', TODAYS, 'the one before it was ' + D.as_of); set('half', inr(n / 2)); set('cash', inr(n + rest)); var pc = Math.round((100 * n) / (n + rest)) + '%'; K.$('[data-key="cash"] .bar i', rec).style.width = pc; var sh = K.$('[data-key="cash"] .n', rec); sh.textContent = ''; words(sh, 'in 4 accounts; the other three hold ' + inr(rest)); el('span', 'share', '. This one is ' + pc, sh);
		s.plain = false; s.act = false; s.fig = f; s.kind = 'in the account'; s.icon = 'check'; s.text = 'Read today. The balance before it was from ' + D.as_of + '.'; s.rd.replaceWith(reading(s)); K.$('[data-key="read"]', rec).dataset.at = '0 1'; dims[0].text = D.as_of_age.replace(' ago', ' between the two');
		at = 1; cur = TODAY; draw(true); S[1].tile.animate && K.play(S[1].tile.firstChild, [{ transform: 'scale(0.2)' }, { transform: 'none' }], 340, { easing: K.ease.snappy }); say.textContent = 'Saved. ' + tl.getAttribute('aria-valuetext');
	}

	/* ---- the arrival: the line is drawn from the first day to today, and the marker comes to rest there ---- */
	function arrive() {
		if (K.reduced()) return; turning = false; drawing = true;
		glide(t0, TODAY, 900); /* the line and the marker are one movement: place() draws both */
		K.$$('.bar i', rec).forEach(function (b) { b.style.transformOrigin = '0 50%'; K.play(b, [{ transform: 'scaleX(0)' }, { transform: 'none' }], 520, { delay: 120 }); });
	}
	fit(); draw(true); mark();
	new ResizeObserver(function () { if (tl.clientWidth !== W) { var c = cur; K.stop(); cur = c; fit(); draw(); go(at); } }).observe(tl);
	if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (!K.$('.k-over', tl)) label2(); });
	function label2() { K.$$('.lab', tl).forEach(function (n) { n.remove(); }); label(W < 540); tl.append(leaf); }
	K.seen(tl, arrive);
	K.onPlay(function () { if (edited) { location.reload(); return; } K.stop(); turning = false; at = nowI; cur = TODAY; place(TODAY); mark(); arrive(); });
})();
