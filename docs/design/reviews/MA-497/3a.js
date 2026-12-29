/* MA-497, option 3a, The turning islands: what both pages share. window.U holds the page's small parts (words, icons, figures, hidden amounts, the lit figure, the
   slider, the tags: from 2b), and what joins the pages to the world: U.kinds(), U.stones(), U.world(o), U.picker(o), U.labels(world, list), U.href(page, more). */
(function () {
	'use strict';
	var NS = 'http://www.w3.org/2000/svg', U = (window.U = { hidden: false }), inside = document.getElementById('device'), hides = [], HERE = document.currentScript.src;
	U.sv = function (name, at, kids) { var n = document.createElementNS(NS, name); Object.keys(at || {}).forEach(function (k) { n.setAttribute(k, at[k]); }); (kids || []).forEach(function (k) { n.appendChild(k); }); return n; };
	var sv = U.sv;
	var IC = {
		right: ['m9 18 6-6-6-6'], left: ['m15 18-6-6 6-6'], down: ['m6 9 6 6 6-6'], x: ['M18 6 6 18', 'm6 6 12 12'], check: ['M20 6 9 17l-5-5'], grip: ['m9 7-5 5 5 5', 'm15 7 5 5-5 5'],
		clock: ['M12 6v6l4 2', 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z'], calendar: ['M8 2v4', 'M16 2v4', 'M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z', 'M3 10h18'],
		today: ['M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.740 2.740L3 8', 'M3 3v5h5'], ccw: ['M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.740 2.740L3 8', 'M3 3v5h5'], cw: ['M21 12a9 9 0 1 1-9-9c2.520 0 4.930 1 6.740 2.740L21 8', 'M21 3v5h-5'],
		above: ['M14.106 5.553a2 2 0 0 0 1.788 0l3.659-1.830A1 1 0 0 1 21 4.619v12.764a1 1 0 0 1-.553.894l-4.553 2.277a2 2 0 0 1-1.788 0l-4.212-2.106a2 2 0 0 0-1.788 0l-3.659 1.830A1 1 0 0 1 3 19.381V6.618a1 1 0 0 1 .553-.894l4.553-2.277a2 2 0 0 1 1.788 0z', 'M15 5.764v15', 'M9 3.236v15'],
		house: ['M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8', 'M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z'], up: ['M12 19V5', 'm5 12 7-7 7 7'], fall: ['M12 5v14', 'm19 12-7 7-7-7'],
		info: ['M12 16v-4', 'M12 8h.01', 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z'], people: ['M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2', 'M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z', 'M22 21v-2a4 4 0 0 0-3-3.870', 'M16 3.130a4 4 0 0 1 0 7.750'], sum: ['M9 17c2 0 2.800-1 2.800-2.800V10c0-2 1-3.300 3.200-3', 'M9 11.200h5.700', 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z'], turn: ['M17 2l4 4-4 4', 'M3 11v-1a4 4 0 0 1 4-4h14', 'M7 22l-4-4 4-4', 'M21 13v1a4 4 0 0 1-4 4H3']
	};
	U.icon = function (name, cls) { return sv('svg', { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', 'class': 'u-ic ' + (cls || '') }, IC[name].map(function (d) { return sv('path', { d: d }); })); };
	var MONEY = /([₹£$€][\d,.]*\d(?:k| Cr)?|\d+(?:\.\d+)?%)/, SIGN = { '₹': 'INR', '£': 'GBP', '$': 'USD', '€': 'EUR' };
	U.dots = function (t) { return String(t).replace(/ · /g, '\u00a0· ').replace(/\b(Mon|Tue|Wed|Thu|Fri|Sat|Sun) (?=\d)/g, '$1\u00a0').replace(/(\d) (?=(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b)/g, '$1\u00a0').replace(/(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) (?=20\d\d)/g, '$1\u00a0'); };
	/* words into a node: while amounts are hidden every amount and share in them goes behind the app's own mask */
	U.words = function (n, t) { U.dots(t).split(MONEY).forEach(function (w, i) { if (i % 2 && U.hidden) { var m = document.createElement('span'); m.className = 'mp-mask'; m.dataset.ccy = SIGN[w[0]] || 'none'; n.appendChild(m); } else if (w) n.appendChild(document.createTextNode(w)); }); return n; };
	U.plain = function (t) { return U.hidden ? String(t).replace(/[₹£$€][\d,.]*\d(?:k| Cr)?|\d+(?:\.\d+)?%/g, 'hidden') : String(t); };
	U.empty = function (n) { while (n && n.firstChild) n.firstChild.remove(); return n; };
	U.put = function (n, t) { return U.words(U.empty(n), t); };
	U.el = function (tag, cls, kids, at) {
		var n = document.createElement(tag); if (cls) n.className = cls;
		[].concat(kids == null ? [] : kids).forEach(function (k) { if (typeof k === 'string') U.words(n, k); else if (k) n.appendChild(k); });
		Object.keys(at || {}).forEach(function (k) { if (k === 'css') n.style.cssText = at.css; else if (k === 'go') n.addEventListener('click', at.go); else if (at[k] != null) n.setAttribute(k, at[k]); });
		return n;
	};
	var el = U.el;
	U.host = function (name) { return document.querySelector('[data-host="' + name + '"]'); };
	U.num = function (f) { return +f.amount; };
	/* a figure as the app writes it: rupees in lakh and crore commas; big adds the short crore */
	U.fig = function (f) { var n = Math.abs(+f.amount), s = { GBP: '£', INR: '₹', USD: '$', EUR: '€' }[f.currency]; return (+f.amount < 0 ? '\u2212' : '') + s + n.toLocaleString(f.currency === 'INR' ? 'en-IN' : 'en-GB') + (f.post || ''); };
	U.crore = function (f) { return f.currency === 'INR' && +f.amount >= 1e7 ? '₹' + (+f.amount / 1e7).toFixed(2) + ' Cr' : U.fig(f); };
	U.note = function (parts) { return parts.map(function (p) { return p.text != null ? p.text : U.fig(p.fig); }).join(''); };
	/* the lit figure (MA-492): what rose or fell, its arrow and its words; pressed, it says of what */
	U.lit = function (c, words) {
		var dir = c.way === 'up' ? 'up' : 'down', say = (words == null ? c.words : words) || '', n = el('button', 'lit-b', el('span', 'lit' + (dir === 'down' ? ' down' : '') + (c.good === false ? ' bad' : ''), [el('span', 'sr-only', dir + ' ' + U.plain(U.fig(c.fig)) + (say ? ', ' + say : '')), sv('svg', { 'class': 'lit-ar', viewBox: '4 2.6 16 18.8', 'aria-hidden': 'true' }, [sv('path', { d: 'M12 19.800V4.600M5.600 11 12 4.600 18.400 11' })]), el('span', 'lit-f', U.fig(c.fig), { 'aria-hidden': 'true' }), say ? el('span', 'lit-t', say, { 'aria-hidden': 'true' }) : null], { 'data-size': c.size || 'small' }), { type: 'button' });
		n.note = c.note; if (c.note) n.addEventListener('click', function (e) { e.stopPropagation(); if (n.note) U.tip(n, U.note(n.note)); }); return n;
	};
	var tip = null; U.tip = function (at, words) { if (tip) { var was = tip.at; tip.remove(); tip = null; if (was === at) return; } var b = at.getBoundingClientRect(); tip = el('p', 'u-tip', words, { role: 'status' }); tip.at = at; document.body.appendChild(tip); var t = tip.getBoundingClientRect(); tip.style.left = Math.max(12, Math.min(innerWidth - t.width - 12, b.left + b.width / 2 - t.width / 2)) + 'px'; tip.style.top = (b.top - t.height - 8 > 8 ? b.top - t.height - 8 : b.bottom + 8) + 'px'; K.play(tip, [{ opacity: 0, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }], 160); };
	document.addEventListener('pointerdown', function (e) { if (tip && !tip.at.contains(e.target)) { tip.remove(); tip = null; } }, true); document.addEventListener('scroll', function () { if (tip) { tip.remove(); tip = null; } }, true); document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && tip) { tip.remove(); tip = null; e.stopPropagation(); } }, true);
	U.eye = function (go) { hides.push(go); };
	var eye = document.querySelector('[data-testid="mp.head.hide"]') || (inside && inside.shadowRoot && inside.shadowRoot.querySelector('[aria-label="Hide amounts"]'));
	if (eye) eye.addEventListener('click', function () { U.hidden = !U.hidden; eye.setAttribute('aria-pressed', U.hidden); document.documentElement.classList.toggle('u-hid', U.hidden); K.stop(); hides.forEach(function (go) { go(); }); });
	function calm() { document.documentElement.classList.toggle('u-calm', K.reduced()); } addEventListener('hashchange', calm); calm();
	U.low = function () { return innerWidth < 760; };
	U.say = function (t) { var s = U.host('status'); if (s) s.textContent = U.plain(t); };
	U.more = function (label, go) { return el('button', 'u-more', [label, U.icon('right')], { type: 'button', go: go }); };
	U.link = function (label, href) { return el('a', 'u-link', [label, U.icon('right', 's')], { href: href || '#' }); };

	/* ---- the pop-up: from the bottom on a phone, in the middle on a laptop; Esc, the cross and the ground close it ---- */
	var dlg = null, from = null, box = null;
	U.sheet = function (title, body, o) {
		o = o || {}; if (!dlg) { dlg = el('dialog', 'u-dlg mp', null, { 'aria-labelledby': 'u-dt' }); box = el('div', 'box'); dlg.appendChild(box); document.body.appendChild(dlg); dlg.addEventListener('cancel', function (e) { e.preventDefault(); U.shut(); }); dlg.addEventListener('click', function (e) { if (e.target === dlg) U.shut(); }); dlg.addEventListener('close', function () { var f = from; from = null; if (dlg.over) { var go = dlg.over; dlg.over = null; go(); } if (f && f.isConnected) f.focus({ preventScroll: true }); }); }
		var first = !dlg.open; if (first) from = document.activeElement; dlg.over = o.over || null;
		U.empty(box).appendChild(el('div', 'dl-h' + (o.tone ? ' i-field i-k ' + o.tone : ''), [el('div', 'tt', [el('h2', 'mp-hl', title, { id: 'u-dt' }), o.big ? el('p', 'dl-n', o.big) : null, o.sub ? el('p', 'mp-foot', o.sub) : null]), el('button', 'u-icb', U.icon('x'), { type: 'button', 'aria-label': 'Close', go: function () { U.shut(); } })])); if (o.top) box.appendChild(el('div', 'dl-t', o.top)); box.appendChild(el('div', 'dl-b', body, { tabindex: '-1' }));
		if (first) { dlg.showModal(); K.play(box, U.low() ? [{ transform: 'translateY(100%)' }, { transform: 'none' }] : [{ transform: 'translateY(18px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 320, { easing: K.ease.sheet }); }
		K.$('.u-icb', dlg).focus({ preventScroll: true }); return dlg;
	};
	U.shut = function () { if (!dlg || !dlg.open) return; K.play(box, U.low() ? [{ transform: 'none' }, { transform: 'translateY(100%)' }] : [{ opacity: 1 }, { opacity: 0 }], 200, { easing: K.ease.out, fill: 'forwards' }).then(function () { if (dlg.open) dlg.close(); box.getAnimations().forEach(function (a) { a.cancel(); }); }); };
	U.open = function () { return !!(dlg && dlg.open); };
	/* a slider that answers a finger, a mouse and the arrow keys. o: {max, marks: [{at, cls}], label, say(v), on(v, how)} -> node with .set(v) */
	U.slider = function (o) {
		var knob = el('i', 'knob', U.icon('grip')), fill = el('i', 'fill'), rail = el('div', 'rail', [fill].concat((o.marks || []).map(function (m) { return el('i', 'mk ' + m.cls, null, { css: 'left:' + 100 * m.at / o.max + '%' }); })).concat(knob)), n = el('div', 'u-slider', rail, { role: 'slider', tabindex: '0', 'aria-label': o.label, 'aria-valuemin': 0, 'aria-valuemax': o.max }), v = 0, down = false;
		n.set = function (x) { v = Math.max(0, Math.min(o.max, x)); fill.style.transform = 'scaleX(' + v / o.max + ')'; knob.style.left = 100 * v / o.max + '%'; n.setAttribute('aria-valuenow', v); n.setAttribute('aria-valuetext', U.plain(o.say(v))); };
		function to(x) { x = Math.max(0, Math.min(o.max, x)); if (x === v) return; n.set(x); o.on(x, 'drag'); }
		function at(e) { var r = rail.getBoundingClientRect(); to(Math.round(o.max * (e.clientX - r.left) / r.width)); }
		n.addEventListener('pointerdown', function (e) { down = true; try { n.setPointerCapture(e.pointerId); } catch (x) { /* a made-up pointer */ } at(e); }); n.addEventListener('pointermove', function (e) { if (down) at(e); }); ['pointerup', 'pointercancel'].forEach(function (k) { n.addEventListener(k, function () { down = false; }); });
		n.addEventListener('keydown', function (e) { var s = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 12, PageDown: -12 }[e.key]; if (s) { e.preventDefault(); to(v + s); } else if (e.key === 'Home') { e.preventDefault(); to(0); } else if (e.key === 'End') { e.preventDefault(); to(o.max); } });
		n.set(0); return n;
	};
	/* clouds, a moon and its stars: the family's own (1b) */
	var CL = ['M4 40 Q-4 26 14 24 Q14 8 34 10 Q44 -6 64 4 Q84 -4 92 14 Q112 12 112 28 Q126 30 120 40Z', 'M2 30 Q0 16 18 17 Q22 2 42 7 Q58 -2 68 10 Q88 6 90 20 Q104 20 100 30Z', 'M2 22 Q2 10 18 12 Q28 0 44 7 Q60 2 64 13 Q78 12 76 22Z'], SH = ['M4 40 Q0 32 8 28 Q20 34 34 29 Q50 36 66 28 Q86 35 100 28 Q114 32 120 40Z', 'M2 30 Q1 23 9 21 Q22 27 38 21 Q56 28 70 21 Q86 27 101 26 L100 30Z', 'M2 22 Q3 16 12 17 Q28 21 42 16 Q58 21 76 18Z'];
	U.cloud = function (i, w) { var a = [122, 104, 80][i % 3], h = [41, 31, 23][i % 3]; return sv('svg', { 'class': 'u-cloud', viewBox: '-2 -4 ' + a + ' ' + (h + 4), width: w, height: w * (h + 4) / a, 'aria-hidden': 'true' }, [sv('path', { 'class': 'cl', d: CL[i % 3] }), sv('path', { 'class': 'cs', d: SH[i % 3] })]); };
	U.rnd = function (seed) { var s = seed * 9301 + 49297; return function (a, b) { s = (s * 9301 + 49297) % 233280; return a + (b - a) * s / 233280; }; };
	U.night = function (w, h, mx, my) { var r = U.rnd(11), k = [sv('path', { d: 'M' + mx + ' ' + my + 'a19 19 0 1 0 17 27a15 15 0 0 1 -17 -27Z' })]; for (var i = 0; i < Math.round(w / 30); i++) k.push(sv('circle', { cx: r(8, w - 8), cy: r(6, h * 0.55), r: r(0.7, 1.5) })); return sv('svg', { 'class': 'u-night', width: w, height: h, 'aria-hidden': 'true' }, k); };
	/* a tag's drawing (MA-491, 2a, states of matter): still water, a tap, a sealed jar with its date, ice behind a clasp, a stone */
	var JAR = 'M4.500 7.500V18a3 3 0 0 0 3 3h9a3 3 0 0 0 3-3V7.500';
	var ART = {
		liquid: [['f', 'M4.500 12.500h15V18a3 3 0 0 1-3 3h-9a3 3 0 0 1-3-3z'], ['s', JAR]], marketable: [['f', 'M2 10.500h11V18a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3z'], ['s', 'M2 4.500V18a3 3 0 0 0 3 3h5a3 3 0 0 0 3-3V4.500'], ['s', 'M13 12h7v2.200M16.800 12V8.600M14.800 8.600h4'], ['f', 'M20 16.800c1.300 1.500 2 2.400 2 3.300a2 2 0 0 1-4 0c0-.9.7-1.800 2-3.300z']],
		fixed_term: [['s', JAR], ['f', 'M8.400 11h7.200v6.400H8.400z'], ['f', 'M2.400 3.600h19.200v4.400H2.400z']], locked_in: [['s', 'M8 10V6.600a4 4 0 0 1 8 0V10'], ['s', 'M4.500 10h15v8a3 3 0 0 1-3 3h-9a3 3 0 0 1-3-3z'], ['s', 'M12 12.600v5.800M9.500 14.050l5 2.900M14.500 14.050l-5 2.900']], illiquid: [['f', 'M5.400 20 5 11.400 8.200 5.600l5.200-2.400 5 4.600.6 12.200z'], ['s', 'M3 21h18']]
	};
	U.TAGS = { liquid: ['Liquid', 'Cash now. You can spend it today.', 'water'], marketable: ['Marketable', 'Sold on a market, and cash in a few days, at that day’s price.', 'goods to market'], fixed_term: ['Fixed term', 'Pays on a date already agreed. Taking it early usually costs some of the interest.', 'ice'], locked_in: ['Locked in', 'Cannot be taken before a date or an age.', 'a locked case'], illiquid: ['Illiquid', 'No date. It has to be sold, which can take months.', 'rooted stone'] };
	U.tagArt = function (id) { return sv('svg', { 'class': 'u-tag-a', viewBox: '0 0 24 24', width: 20, height: 20, 'aria-hidden': 'true' }, ART[id].map(function (p) { return sv('path', { 'class': p[0], d: p[1] }); })); };
	U.HERE = HERE;
})();
/* ================= the household as the world wants it (kit/blend.md) ================= */
(function () {
	'use strict';
	var U = window.U, el = U.el, sv = U.sv, A = K.all.assets, H = K.all.home.page, D = K.all.debts, root = document.documentElement;
	/* a record's worth in pounds, as the document says it: its own figure, or the one beside it */
	U.worth = function (r) { return +(r.fig.currency === A.currency ? r.fig.amount : r.alt ? r.alt.amount : r.fig.amount); };
	U.group = function (id) { return A.groups.filter(function (g) { return g.id === id; })[0] || null; };
	U.find = function (id) { var out = null; A.groups.forEach(function (g) { g.rows.forEach(function (r) { if (r.id === id) out = { g: g, r: r }; }); }); return out; };
	U.tone = function (id) { var g = U.group(id); return 'k-' + (g ? g.tone : 'stone'); };
	function moved(r, way) { var m = (r.moved || []).filter(function (x) { return x.way === way; })[0]; return m ? +m.fig.amount : 0; }
	/* one record, for a model: how big, how much of it rose, how far through its term. While amounts are hidden every one is the same and no share is told */
	U.rec = function (r, most) {
		var n = U.worth(r), c = r.change || null, p = r.pic || {}, up = moved(r, 'up') || (c && c.way === 'up' && c.fig.currency === A.currency ? +c.fig.amount : 0), down = moved(r, 'down') || (c && c.way === 'down' && c.fig.currency === A.currency ? +c.fig.amount : 0), known = !!(c || r.gain || up || down), h = U.hidden;
		return { id: r.id, name: r.name, size: h ? 1 : Math.sqrt(Math.max(0, n) / (most || n || 1)), up: h || !known ? null : Math.min(1, up / (n || 1)), down: h || !known ? null : Math.min(1, down / (n || 1)), built: p.kind !== 'floors', when: r.when || null, full: (p.kind === 'steps' || p.kind === 'months') && p.share != null ? p.share : null, lock: r.tags.liquidity === 'locked_in', tag: r.tags.liquidity, pic: h ? { kind: p.kind } : p };
	};
	U.kinds = function () {
		return A.groups.filter(function (g) { return g.rows.length && +g.total.amount > 0; }).map(function (g) {
			var rows = g.rows.slice().sort(function (a, b) { return U.worth(b) - U.worth(a); }), most = rows.length ? U.worth(rows[0]) : 1;
			return { id: g.id, tone: g.tone, label: g.name, total: U.hidden ? 1 : +g.total.amount, count: g.count, recs: rows.map(function (r) { return U.rec(r, most); }) };
		});
	};
	/* what is owed against a home hangs under Property; the rest is owed against nothing here, and lies on the ground */
	U.held = function (l) { return /mortgage|home loan/i.test(l.name); };
	U.short = function (l) { if (/^mortgage/i.test(l.name)) return 'Mortgage'; var m = l.name.match(/\(([^,)]+)/); if (m) return m[1]; var p = l.name.split(' \u00b7 '); return /car/i.test(p[0]) || p.length < 2 ? p[0] : p[p.length - 1]; };
	U.left = function (l, m) { var x = l.left[m || 0]; return m >= l.atMonth || !x ? 0 : +x.fig.amount; };
	U.stones = function (month) {
		var home = U.group('property'), rows = {}; D.groups.forEach(function (g) { g.rows.forEach(function (r) { rows[r.id] = r; }); });
		return H.loans.map(function (l) { return { id: l.id, amount: U.hidden ? (U.left(l, month || 0) ? 1 : 0) : U.left(l, month || 0), on: home && home.rows.length && U.held(l) ? 'property' : null, name: l.name, short: U.short(l), links: Math.max(1, Math.ceil(l.atMonth / 60)), months: l.atMonth, loan: l, debt: rows[l.id] || null }; }).filter(function (s) { return s.amount > 0 || month; }).sort(function (a, b) { return b.amount - a.amount; });
	};
	/* the world: in three.js where there is depth to be had, drawn flat where there is none, or where the real one cannot start. What comes back answers World's contract whichever it is */
	U.world = function (o) {
		var held = {}, inner = null, face = {}, first = null, gone = false;
		function on(k, f) { (held[k] = held[k] || []).push(f); if (inner) inner.on(k, f); return face; }
		function start(make) { inner = make(o); Object.keys(held).forEach(function (k) { held[k].forEach(function (f) { inner.on(k, f); }); }); inner.on('fail', flat); return inner; }
		function flat() { if (gone || !window.WorldFlat || (inner && inner.isFlat)) return; var was = inner && { front: inner.front }; try { if (inner) inner.free(); } catch (e) { /* it never came up */ } K.$$('canvas', o.host).forEach(function (c) { c.remove(); }); start(window.WorldFlat); inner.isFlat = true; if (was && was.front) inner.go(was.front, { ms: 0 }); }
		['go', 'near', 'month', 'part', 'light', 'above', 'hide', 'pad', 'at', 'fit'].forEach(function (k) { face[k] = function (a, b) { return inner && inner[k] ? inner[k](a, b) : undefined; }; });
		['front', 'level', 'thing', 'real', 'drawn'].forEach(function (k) { Object.defineProperty(face, k, { get: function () { return inner ? inner[k] : null; } }); });
		face.on = on; face.free = function () { gone = true; if (inner) inner.free(); };
		o = Object.assign({ night: root.classList.contains('t-dark'), calm: K.reduced(), hidden: U.hidden }, o); face.o = o;
		if (K.flat() && window.WorldFlat) { start(window.WorldFlat); inner.isFlat = true; } else { try { start(window.World); } catch (e) { first = e; flat(); if (!inner) throw first; } }
		return face;
	};

	/* ---- the picker: the five islands side by side on one line, in one plane and to one scale. Tabs: arrows move, the front one is marked ----
	   U.picker({ kinds, go(id), label, figs: { id: words }, most }) -> node with set(id), parted({ id: { fig, share } } or null) and draw(kinds) */
	var PIC = { /* each kind in a few strokes, on a ground 100 wide whose top is y = 0; a front, a shaded side and a lit edge, as in the big picture */
		property: [['p2', 'M-37 -27a11 12 0 1 0 .1 0z'], ['p1', 'M-37 -27a11 12 0 0 1 0 24a16 15 0 0 0 0 -24z'], ['p0', 'M-38.500 -6h3v9h-3z'], ['p4', 'M13 1V-23L28 -28V-4z'], ['p3', 'M-22 3V-23H13V3z'], ['p1', 'M-9 -47 28 -51 34 -26 17 -21z'], ['p0', 'M17 -21 34 -26 33 -23.500 17 -18z'], ['p0', 'M14 -59h7v14l-7 1z'], ['p3', 'M-26 3V-24L-9 -47 6 -24V3z'], ['p1', 'M-9 -53 11 -23 6 -20 -9 -43 -26 -20 -31 -23z'], ['p1', 'M-14 3v-14h9v14z'], ['w', 'M-14 -31h9v9h-9zM10 -14h9v9h-9z'], ['p2', 'M37 -13a8 9 0 1 0 .1 0z'], ['p0', 'M36 3h2.500v4h-2.500z']],
		pensions: [['p4', 'M28 4 30 -20h8L41 4z'], ['p1', 'M29.500 -12 30 -17.500h8.300l.8 5.500zM28.500 -20h12v-3h-12zM30 -23 34 -31 39 -23z'], ['p3', 'M-9 4 -5 -50H7L12 4z'], ['p4', 'M2 -50H7L12 4H4z'], ['p1', 'M-8 -10 -7 -24H9.500L11 -10zM-6 -37 -5.200 -47H7.300L8.200 -37z'], ['p0', 'M-9 -50H11v-4H-9z'], ['w', 'M-4 -54h10v-9h-10z'], ['p1', 'M-7 -63 1 -73 9 -63z'], ['p3', 'M-36 5 -33.500 -20h8L-23 5z'], ['p1', 'M-35 -5 -34.200 -12h9.700l.8 7zM-35 -20h12v-3h-12zM-33.500 -23 -29 -31 -24.500 -23z']],
		investments: [['p0', 'M-3 -14h6V6h-6z'], ['p1', 'M-16 -48a15 15 0 0 1 32 0c7 6 8 25 -3 34a27 27 0 0 1 -26 0c-11 -9 -10 -28 -3 -34z'], ['p2', 'M-16 -48a15 15 0 0 1 27 -8c-10 0 -13 10 -21 12 -6 2 -9 10 -9 20 -5 -9 -3 -20 3 -24z'], ['leaf', 'M-13 -54a14 14 0 0 1 27 1c-5 4 -8 -2 -13 1s-9 3 -14 -2z'], ['p0', 'M-32 -10h4V6h-4z'], ['p1', 'M-30 -34a12 13 0 1 0 .1 0z'], ['leaf', 'M-40 -26a12 10 0 0 1 21 0c-6 4 -14 5 -21 0z'], ['p0', 'M29 -9h4V7h-4z'], ['p2', 'M31 -30a11 12 0 1 0 .1 0z'], ['leaf', 'M22 -23a11 9 0 0 1 19 0c-6 4 -13 4 -19 0z']],
		deposits: [['p0', 'M-39 5v-7q39 9 78 0v7q-39 11 -78 0z'], ['p2', 'M-39 -2q39 -9 78 0 -39 9 -78 0z'], ['p1', 'M-29 -4v-15q29 7 58 0v15q-29 8 -58 0z'], ['p2', 'M-29 -19q29 -7 58 0 -29 7 -58 0z'], ['p1', 'M-18 -21v-14q18 5 36 0v14q-18 6 -36 0z'], ['p2', 'M-18 -35q18 -5 36 0 -18 5 -36 0z'], ['p3', 'M-9 -37v-15q9 -3 18 0v15q-9 4 -18 0z'], ['p0', 'M-10.500 -51v-6q10.500 -4 21 0v6q-10.500 4 -21 0z'], ['p3', 'M-24 -4v-9h8v10zM16 -3v-10h8v9zM-4 -1v-10h8v10z'], ['p0', 'M-25 -12.500v-3h10v3zM15 -12.500v-3h10v3zM-5 -11v-3h10v3z']],
		cash: [['p2', 'M-34 1c4 -11 64 -11 68 0 -8 8 -60 8 -68 0z'], ['water', 'M-28 0c5 -7 51 -7 56 0 -8 5 -48 5 -56 0z'], ['p1', 'M-3.500 1v-30h7v30z'], ['p2', 'M-19 -29c3 10 35 10 38 0z'], ['water', 'M-1 -50c-13 2 -17 13 -15 21h4c0 -8 4 -14 12 -15 7 1 12 7 12 15h4c2 -8 -2 -19 -15 -21z']]
	};
	U.isle = function (id, w, tone) {
		var ground = [['r1', 'M-50 0 -44 13 -30 20 -21 35 -7 33 3 47 13 36 25 33 33 19 45 12 50 0 0 10z'], ['r0', 'M3 47 13 36 25 33 33 19 45 12 50 0 22 8 14 22z'], ['r2', 'M-50 0 -44 13 -30 20 -21 35 -14 21 -22 8z'], ['r3', 'M-14 21 -21 35 -7 33 3 47 14 22 4 28z'], ['g0', 'M-50 0 -46 6 -30 11 -8 14 20 12 42 7 50 0 0 4z'], ['g1', 'M-50 0 -43 -7 -24 -12 4 -14 30 -11 46 -5 50 0 40 5 18 9 -10 10 -36 7z']];
		return sv('svg', { 'class': 'u-isle i-k ' + (tone || U.tone(id)), viewBox: '-51 -74 102 122', width: w * 1.02, height: w * 1.22, 'aria-hidden': 'true' }, ground.concat(PIC[id] || PIC.property).map(function (p) { return sv('path', { 'class': p[0], d: p[1] }); }));
	};
	U.k = function (f) { var n = +f.amount, a = Math.abs(n), s = { GBP: '\u00a3', INR: '\u20b9', USD: '$', EUR: '\u20ac' }[f.currency]; return a < 1000 ? U.fig(f) : (n < 0 ? '\u2212' : '') + s + (a < 9950 ? (a / 1000).toFixed(1) : Math.round(a / 1000)) + 'k'; };
	U.picker = function (o) {
		var box = el('div', 'u-pick', null, { role: 'tablist', 'aria-label': o.label || 'The islands' }), tabs = {}, now = null, kinds = o.kinds;
		box.draw = function (k) {
			kinds = k || kinds; U.empty(box); tabs = {}; var most = Math.max.apply(null, kinds.map(function (x) { return x.total; })), W = o.most || 62;
			kinds.forEach(function (x) {
				var g = U.group(x.id), w = Math.max(7, W * Math.sqrt(x.total / most)), amt = el('b', '', o.figs && o.figs[x.id] || U.k(g.total)), pic = el('span', 'pic', U.isle(x.id, w)), t = el('button', 'tab i-k k-' + x.tone, [pic, el('span', 'nm', x.label), amt], { type: 'button', role: 'tab', 'data-kind': x.id, 'aria-selected': 'false', tabindex: '-1', go: function () { o.go(x.id); } });
				t.amt = amt; t.pic = pic; tabs[x.id] = t; box.appendChild(t); name(x.id, U.fig(g.total));
			}); if (now) box.set(now, true); return box;
		};
		function name(id, words) { tabs[id].setAttribute('aria-label', U.group(id).name + ', ' + U.plain(words)); }
		box.set = function (id) { now = id; Object.keys(tabs).forEach(function (k) { var on = k === id; tabs[k].setAttribute('aria-selected', on); tabs[k].tabIndex = on ? 0 : -1; }); };
		/* another part of the household: the same five, each at the size of that part */
		box.parted = function (list) { /* not named part: an element has a part of its own */ kinds.forEach(function (x) { var p = list && list[x.id], t = tabs[x.id], f = U.group(x.id).total; if (!t) return; U.put(t.amt, U.k(p ? p.fig : f)); name(x.id, U.fig(p ? p.fig : f)); t.pic.firstChild.style.transform = 'scale(' + (list && !U.hidden ? Math.max(0.001, Math.sqrt(p ? p.share : 0)) : 1).toFixed(3) + ')'; t.classList.toggle('nil', !!list && !(p && p.share)); }); };
		box.addEventListener('keydown', function (e) { var ids = kinds.map(function (x) { return x.id; }), i = ids.indexOf(now), to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: ids.length - 1 }[e.key]; if (to == null) return; e.preventDefault(); to = ids[(to + ids.length) % ids.length]; o.go(to); if (tabs[to]) tabs[to].focus({ preventScroll: true }); });
		box.draw(); return box;
	};

	/* ---- the plates over the picture ----
	   U.labels(world, list, { box: () => [left, top, right, bottom], avoid: () => [[x, y, w, h]] }) -> { set(list), place(), hide(on), size(), free() }
	   an item is { id (for world.at), name, fig, note, tone ('k-c1'..., 'k-stone'), go, say, up (how far over it), where ('over', 'side', 'under', 'on': the place it would like best), on, small }.
	   o.solid() is a box that hides what stands behind it: a plate is never tied to a foot nobody can see. o.off() names other things no plate may lie on. o.lead() is the island in front, which the plates keep off as far as they can. At most five, in the order given. Each stands close to what it names, on a thin pole that ends there; one that finds no
	   good place is left out, since a plate beside the wrong thing is worse than none. They step aside while the picture moves, and come back when it is still. They live in the world's own box, so a
	   finger that starts on one still turns the ring */
	U.labels = function (w, list, o) {
		o = o || {}; var host = w.o.host, layer = el('div', 'u-labels off'), got = [], off = false, live = false, calmly = 0, timer = 0, last = {}, held = false; host.appendChild(layer); if (!host.hasAttribute('tabindex')) host.tabIndex = -1;
		/* the keyboard's place is kept: while the plates are away the picture holds it, and the first plate back takes it again, so an arrow can be pressed again and again */
		function hold() { if (layer.contains(document.activeElement)) { held = true; host.focus({ preventScroll: true }); } }
		function give() { if (!held || off) return; if (document.activeElement !== host) { held = false; return; } var g = got.filter(function (x) { return x.p; })[0]; if (g) { held = false; g.n.focus({ preventScroll: true }); } }
		function set(next) {
			var ids = got.map(function (g) { return g.f.id; }).join(); hold(); U.empty(layer); got = (next || []).slice(0, 5).map(function (f) {
				var pole = el('i', 'pole'), n = el('button', 'plate i-k ' + (f.tone || 'k-stone') + (f.small ? ' small' : '') + (f.on ? ' is-on' : ''), [el('span', 'nm', f.name), f.fig ? el('b', '', f.fig) : null, f.note ? el('span', 'no', f.note) : null], { type: 'button', 'data-plate': f.id, go: f.go });
				if (f.say) n.setAttribute('aria-label', U.plain(f.say)); layer.appendChild(pole); layer.appendChild(n); return { f: f, n: n, pole: pole, w: 0, h: 0 };
			}); size(); if (live && ids === got.map(function (g) { return g.f.id; }).join()) { solve(); give(); } else aside(); return me;
		}
		function size() { got.forEach(function (g) { g.w = g.n.offsetWidth; g.h = g.n.offsetHeight; }); }
		function aside() { hold(); live = false; calmly = 0; layer.classList.add('off'); soon(110); }
		function soon(ms) { clearTimeout(timer); timer = setTimeout(show, ms); }
		function show() { if (live) { solve(); return; } live = true; solve(); layer.classList.toggle('off', off); give(); if (!off) got.forEach(function (g, i) { if (g.p) K.play(g.n, [{ opacity: 0, translate: '0 7px' }, { opacity: 1, translate: '0 0' }], 240, { delay: i * 40 }); }); }
		/* after each drawn frame: how far have the things gone since the one before? */
		function frame() {
			if (!got.length) return; var far = 0; got.forEach(function (g) { var a = w.at(g.f.id), b = last[g.f.id]; if (a && b) far = Math.max(far, Math.hypot(a.x - b[0], a.y - b[1])); if (a) last[g.f.id] = [a.x, a.y]; else if (b) far = 99; });
			if (live) { if (far > 3.2) aside(); else { got.forEach(follow); soon(90); } } else { calmly = far < 0.5 ? calmly + 1 : 0; if (calmly > 2) { clearTimeout(timer); show(); } else soon(110); }
		}
		function meet(p, b, by) { return p.l < b.r + by && p.r > b.l - by && p.t < b.b + by && p.b > b.t - by; }
		function runs(q, z, by) { if (!q) return false; for (var i = 0; i <= 14; i++) { var x = q[0] + (q[2] - q[0]) * i / 14, y = q[1] + (q[3] - q[1]) * i / 14; if (x > z.l - by && x < z.r + by && y > z.t - by && y < z.b + by) return true; } return false; }
		function shared(p, b) { return Math.max(0, Math.min(p.r, b.r) - Math.max(p.l, b.l)) * Math.max(0, Math.min(p.b, b.b) - Math.max(p.t, b.t)); }
		/* the pole: from the plate's nearest edge to the near edge of what it names; none where the two all but touch */
		function way(p, b, on) {
			if (on) return null; var tx, ty; if (p.b <= b.t) { tx = Math.max(b.l + 2, Math.min(b.r - 2, (p.l + p.r) / 2)); if (b.ax != null && b.ax > p.l + 10 && b.ax < p.r - 10) tx = b.ax; ty = b.t + Math.min(12, (b.b - b.t) * 0.12); } else if (p.t >= b.b) { tx = Math.max(b.l + 2, Math.min(b.r - 2, (p.l + p.r) / 2)); ty = b.b - 2; } else { var in2 = (b.r - b.l) * 0.26, md = b.ax == null ? (b.l + b.r) / 2 : b.ax; tx = p.r <= b.l + 1 ? Math.max(b.l + 2, Math.min(md - 4, b.l + in2)) : Math.min(b.r - 2, Math.max(md + 4, b.r - in2)); ty = Math.max(b.t + 6, Math.min(b.b - 6, (p.t + p.b) / 2)); }
			var sx = Math.max(p.l + 12, Math.min(p.r - 12, tx)), sy = Math.max(p.t + 10, Math.min(p.b - 10, ty)), ex = Math.max(p.l, Math.min(p.r, tx)), ey = Math.max(p.t, Math.min(p.b, ty)); return Math.hypot(tx - ex, ty - ey) < 4 ? null : [sx, sy, tx, ty, Math.hypot(tx - ex, ty - ey)];
		}
		/* every place each could stand, what it costs, and the set of places that costs least together */
		function solve() {
			var W = host.clientWidth, H = host.clientHeight, box = o.box ? o.box() : [8, 8, W - 8, H - 8], keep = (o.avoid ? o.avoid() : []).map(function (r) { return { l: r[0], t: r[1], r: r[0] + r[2], b: r[1] + r[3] }; }), lead = o.lead ? w.at(o.lead()) : null, own = [], wall = o.solid ? o.solid() : [], not = (o.off ? o.off() : []).map(function (id) { var a = w.at(id); return a && a.box ? Object.assign({ id: id }, a.box) : null; }).filter(Boolean); lead = lead && lead.box;
			got.forEach(function (g) { var a = w.at(g.f.id); g.a = a; g.b = null; if (!a || a.seen === false || !isFinite(a.x) || !isFinite(a.y) || a.x < box[0] - 6 || a.x > box[2] + 6 || a.y > box[3] + 40) return; g.b = Object.assign({ ax: a.x, big: g.f.where === 'rock' }, a.box || { l: a.x - 14, r: a.x + 14, t: a.y, b: a.y + 24 }); own.push(g.b); });
			got.forEach(function (g, i) {
				g.can = []; if (!g.b) return; var b = g.b, bw = b.r - b.l, bh = b.b - b.t, up = g.f.up == null ? 12 : g.f.up, like = g.f.where || 'over', cx = g.a.x, mid = (b.l + b.r) / 2, all = [];
				function add(kind, x, y, c) { var x1 = Math.max(box[0], Math.min(box[2] - g.w, x)); all.push([kind, x1, y, c + Math.abs(x1 - x) * 0.4 + (kind === like ? -14 : 0)]); }
				[0, -12, -28, -46, -70].forEach(function (dy) { [0, -0.3, 0.3, -0.55, 0.55].forEach(function (dx) { add('over', cx - g.w / 2 + dx * g.w, b.t - up - g.h + dy, Math.abs(dx) * 16); }); });
				[0.12, 0.35, 0.6, 0.85].forEach(function (f, n) { var y = b.t + bh * f - g.h / 2; [9, 20, 38].forEach(function (dx) { add('side', b.r + dx, y, 8 + n * 2); add('side', b.l - dx - g.w, y, 8 + n * 2); }); });
				[8, 20].forEach(function (dy) { [0, -0.3, 0.3].forEach(function (dx) { add('under', mid - g.w / 2 + dx * g.w, b.b + dy, 13 + Math.abs(dx) * 16); }); });
				if (like === 'rock' && bw > g.w * 1.15) add('rock', mid - g.w / 2, b.t + bh * 0.655 - g.h / 2, 0);
				if (bw > g.w * 1.04 && bh > g.h * 1.5) add('on', mid - g.w / 2, Math.min(b.b, box[3]) - g.h - Math.min(14, bh * 0.08), 10);
				all.forEach(function (q) {
					var p = { l: q[1], t: q[2], r: q[1] + g.w, b: q[2] + g.h, on: q[0] === 'on' || q[0] === 'rock' }, c = q[3]; if (p.t < box[1] || p.b > box[3] || keep.some(function (z) { return meet(p, z, 6); }) || (!p.on && meet(p, b, 2) && shared(p, b) > 30)) return;
					if (i && wall.some(function (z) { var x = q[0] === 'under' ? mid : p.r <= b.l + 1 ? b.l + 4 : b.r - 4, y = q[0] === 'over' ? b.t : q[0] === 'under' ? b.b : (p.t + p.b) / 2; return b.b < z.b - (z.b - z.t) * 0.06 && x > z.l && x < z.r && y > z.t + (z.b - z.t) * 0.12 && y < z.b; })) return; var line = way(p, b, p.on); if (line) { c += line[4] * 0.8; keep.forEach(function (z) { if (runs(line, z, 2)) c += 90; }); } not.forEach(function (z) { if (z.id === g.f.id) return; if (q[0] !== 'rock') c += shared(p, z) / 9; if (runs(line, z, -3)) c += 70; }); own.forEach(function (z) { if (z === b || z.big || b.big) return; c += Math.min(90, shared(p, z) / 26); if (runs(line, z, -3)) c += 70; }); if (lead && !p.on) c += shared(p, lead) / 70; if (g.p && g.rel && Math.hypot(p.l - g.a.x - g.rel[0], p.t - g.a.y - g.rel[1]) < 12) c -= 12; g.can.push({ c: c, p: p, line: line });
				});
				g.can.sort(function (x, y) { return x.c - y.c; }); var few = []; g.can.forEach(function (x) { if (few.length < 9 && !few.some(function (y) { return Math.hypot(x.p.l - y.p.l, x.p.t - y.p.t) < 7; })) few.push(x); }); g.can = few.concat({ c: [320, 190, 120, 95, 80][i] });
			});
			var best = { c: 1e9 }, pick = []; (function go(i, c) {
				if (c >= best.c) return; if (i === got.length) { best = { c: c, pick: pick.slice() }; return; } var g = got[i]; if (!g.can.length) { pick[i] = null; go(i + 1, c); return; }
				g.can.forEach(function (x) { var d = c + x.c, k; if (x.p) for (k = 0; k < i; k++) { var y = pick[k]; if (!y || !y.p) continue; if (meet(x.p, y.p, 7)) return; if (runs(x.line, y.p, 3) || runs(y.line, x.p, 3)) d += 160; } pick[i] = x; go(i + 1, d); });
			})(0, 0);
			got.forEach(function (g, i) { var x = best.pick && best.pick[i]; g.p = x && x.p || null; g.rel = g.p ? [g.p.l - g.a.x, g.p.t - g.a.y] : null; g.line = g.p && x.line; g.n.classList.toggle('gone', !g.p); g.pole.classList.toggle('gone', !g.line); g.n.tabIndex = g.p ? 0 : -1; if (g.p) draw(g, 0, 0); });
		}
		function draw(g, dx, dy) { g.n.style.transform = 'translate(' + (g.p.l + dx).toFixed(1) + 'px,' + (g.p.t + dy).toFixed(1) + 'px)'; if (!g.line) return; var q = g.line, x = q[2] - q[0], y = q[3] - q[1]; g.pole.style.transform = 'translate(' + (q[0] + dx - 1).toFixed(1) + 'px,' + (q[1] + dy).toFixed(1) + 'px) rotate(' + (-Math.atan2(x, y)).toFixed(4) + 'rad) scaleY(' + (Math.hypot(x, y) / 100).toFixed(3) + ')'; }
		function follow(g) { if (!g.p) return; var a = w.at(g.f.id); if (a && isFinite(a.x)) draw(g, a.x - g.a.x, a.y - g.a.y); }
		var me = { set: set, place: function () { if (live) solve(); }, size: function () { size(); if (live) solve(); }, hide: function (h) { off = h; layer.classList.toggle('off', h || !live); if (!h && !live) soon(110); }, free: function () { clearTimeout(timer); layer.remove(); got = []; }, node: layer };
		w.on('frame', frame); set(list); if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { me.size(); }); return me;
	};
	/* a household with nothing in it yet: the sky, one bare rock, and what to do */
	U.none = function () { return el('div', 'u-none', [U.isle('cash', 96, 'k-stone'), el('h3', '', 'Nothing here yet'), el('p', '', 'Tell Chat what you own, or send it a statement. Each kind of thing becomes an island in this sky.')]); };
	/* the second sheet (kit/sheet.js): U.sheet(title, body, { big, sub, tone, foot }) -> what Sheet.open gives back; only while Sheet is not there does the old window stand in */
	var old = U.sheet, oldShut = U.shut, up = null;
	U.sheet = function (title, body, o) {
		o = o || {}; if (!window.Sheet) return old(title, body, o); var kids = [].concat(body); if (o.big) kids.unshift(el('p', 'u-big', o.big));
		up = window.Sheet.open({ title: title, sub: o.sub ? U.plain(o.sub) : '', tone: String(o.tone || '').replace(/^k-/, ''), body: el('div', 'u-body', kids), foot: o.foot || null, from: o.from || document.activeElement, onclose: function () { up = null; if (o.over) o.over(); } }); return up;
	};
	var oldOpen = U.open; U.shut = function () { if (!window.Sheet) return oldShut(); if (up) up.close(); }; U.open = function () { return window.Sheet ? !!(window.Sheet.now && window.Sheet.now()) : oldOpen(); };
	/* on a phone the sky goes on up behind the page's own heading and the clock: the app's ground takes the colour the sky has at its top */
	U.above = function (css) { var at = inside2 ? inside2.getElementById('dev') : document.getElementById('main'); root.style.setProperty('--sky-top', css || 'var(--mp-bg)'); if (at) at.style.background = css ? 'var(--sky-top)' : ''; };
	var dev2 = document.getElementById('device'), inside2 = dev2 && dev2.shadowRoot;
	/* the theme, and what else the hash says, go with a link to the other page */
	U.href = function (page, more) { var h = location.hash; return root.dataset.option + '-' + page + '-' + K.device + '.html#' + (root.classList.contains('t-dark') ? 'dark' : 'light') + (h.indexOf('calm') > 0 ? '-calm' : '') + (h.indexOf('flat') > 0 ? '-flat' : '') + (more ? '&' + more : ''); };
	U.arg = function (k) { var m = location.hash.match(new RegExp('(?:^#|[&,])' + k + '[-=]([^&,]+)')); return m ? decodeURIComponent(m[1]) : null; };
})();
